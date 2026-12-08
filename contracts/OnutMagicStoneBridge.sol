// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title OnutMagicStoneBridge
 * @notice Open-source 1:1 ONUT Token <-> MyWorld Magic Stone (마정석) Bridge Vault on opBNB.
 *
 *   - 1 ONUT (0 decimals, integer) == 1 Magic Stone (💎 마정석)
 *   - Buy Magic Stone: User calls `buyMagicStone(onutAmount, onetoriaUserId)` -> ONUT locked in vault,
 *     emits `MagicStonePurchased`, backend verifies receipt and credits 1:1 Magic Stone in Supabase.
 *   - Swap Magic Stone -> ONUT: User deducts Magic Stone in Supabase, receives EIP-712 voucher signed
 *     by `voucherSigner`, and calls `claimOnutFromMagicStone(...)` (user pays opBNB gas) to receive 1:1 ONUT.
 */
contract OnutMagicStoneBridge is ReentrancyGuard, Pausable, EIP712 {
    using SafeERC20 for IERC20;

    bytes32 public constant CLAIM_TYPEHASH = keccak256(
        "ClaimOnutVoucher(bytes32 orderId,address recipient,uint256 amount,uint256 nonce,uint256 deadline)"
    );

    IERC20 public immutable onut;
    address public admin;
    address public pendingAdmin;
    address public voucherSigner;

    uint256 public userDailyClaimLimit;
    uint256 public globalDailyClaimLimit;
    uint256 public totalOnutDeposited;
    uint256 public totalOnutClaimed;

    mapping(bytes32 => bool) public usedOrders;
    mapping(address => uint256) public nonces;
    mapping(address => mapping(uint256 => uint256)) public userDailyClaimed;
    mapping(uint256 => uint256) public globalDailyClaimed;

    event MagicStonePurchased(
        address indexed buyer,
        bytes32 indexed onetoriaUserId,
        uint256 onutAmount,
        uint256 magicStoneAmount
    );
    event OnutClaimedFromMagicStone(
        bytes32 indexed orderId,
        address indexed recipient,
        uint256 onutAmount,
        uint256 nonce
    );
    event VaultFunded(address indexed sender, uint256 amount);
    event VaultWithdrawn(address indexed to, uint256 amount);
    event LimitsUpdated(uint256 userDailyClaimLimit, uint256 globalDailyClaimLimit);
    event VoucherSignerUpdated(address indexed oldSigner, address indexed newSigner);
    event AdminTransferStarted(address indexed currentAdmin, address indexed pendingAdmin);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    error OnlyAdmin();
    error ZeroAddress();
    error InvalidAmount();
    error VoucherExpired();
    error OrderAlreadyUsed();
    error InvalidSignature();
    error DailyLimitExceeded();
    error InsufficientVaultBalance();

    modifier onlyAdmin() {
        if (msg.sender != admin) revert OnlyAdmin();
        _;
    }

    constructor(
        address _onut,
        address _admin,
        address _voucherSigner,
        uint256 _userDailyClaimLimit,
        uint256 _globalDailyClaimLimit
    ) EIP712("OnutMagicStoneBridge", "1") {
        if (_onut == address(0) || _admin == address(0) || _voucherSigner == address(0)) {
            revert ZeroAddress();
        }
        onut = IERC20(_onut);
        admin = _admin;
        voucherSigner = _voucherSigner;
        userDailyClaimLimit = _userDailyClaimLimit;
        globalDailyClaimLimit = _globalDailyClaimLimit;
    }

    function vaultOnutBalance() external view returns (uint256) {
        return onut.balanceOf(address(this));
    }

    /**
     * @notice 1:1 ONUT -> Magic Stone purchase. User must approve ONUT first.
     * @param onutAmount     Integer ONUT amount (= Magic Stone amount credited 1:1)
     * @param onetoriaUserId keccak256(utf8(supabaseUserId))
     */
    function buyMagicStone(uint256 onutAmount, bytes32 onetoriaUserId)
        external
        nonReentrant
        whenNotPaused
    {
        if (onutAmount == 0 || onetoriaUserId == bytes32(0)) revert InvalidAmount();

        onut.safeTransferFrom(msg.sender, address(this), onutAmount);
        totalOnutDeposited += onutAmount;

        emit MagicStonePurchased(msg.sender, onetoriaUserId, onutAmount, onutAmount);
    }

    /**
     * @notice 1:1 Magic Stone -> ONUT claim using backend-signed EIP-712 voucher.
     *         Caller (`msg.sender`) must equal `recipient` and pays opBNB gas.
     */
    function claimOnutFromMagicStone(
        bytes32 orderId,
        uint256 amount,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant whenNotPaused {
        address recipient = msg.sender;
        if (amount == 0 || orderId == bytes32(0)) revert InvalidAmount();
        if (block.timestamp > deadline) revert VoucherExpired();
        if (usedOrders[orderId]) revert OrderAlreadyUsed();

        uint256 today = block.timestamp / 1 days;
        if (userDailyClaimLimit > 0 && userDailyClaimed[recipient][today] + amount > userDailyClaimLimit) {
            revert DailyLimitExceeded();
        }
        if (globalDailyClaimLimit > 0 && globalDailyClaimed[today] + amount > globalDailyClaimLimit) {
            revert DailyLimitExceeded();
        }

        uint256 currentNonce = nonces[recipient];
        bytes32 structHash = keccak256(
            abi.encode(CLAIM_TYPEHASH, orderId, recipient, amount, currentNonce, deadline)
        );
        address recovered = ECDSA.recover(_hashTypedDataV4(structHash), signature);
        if (recovered != voucherSigner) revert InvalidSignature();

        if (onut.balanceOf(address(this)) < amount) revert InsufficientVaultBalance();

        usedOrders[orderId] = true;
        nonces[recipient] = currentNonce + 1;
        userDailyClaimed[recipient][today] += amount;
        globalDailyClaimed[today] += amount;
        totalOnutClaimed += amount;

        onut.safeTransfer(recipient, amount);

        emit OnutClaimedFromMagicStone(orderId, recipient, amount, currentNonce);
    }

    function fundVault(uint256 amount) external onlyAdmin nonReentrant {
        if (amount == 0) revert InvalidAmount();
        onut.safeTransferFrom(msg.sender, address(this), amount);
        emit VaultFunded(msg.sender, amount);
    }

    function withdrawVault(address to, uint256 amount) external onlyAdmin nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0 || onut.balanceOf(address(this)) < amount) revert InvalidAmount();
        onut.safeTransfer(to, amount);
        emit VaultWithdrawn(to, amount);
    }

    function setLimits(uint256 _userDailyClaimLimit, uint256 _globalDailyClaimLimit) external onlyAdmin {
        userDailyClaimLimit = _userDailyClaimLimit;
        globalDailyClaimLimit = _globalDailyClaimLimit;
        emit LimitsUpdated(_userDailyClaimLimit, _globalDailyClaimLimit);
    }

    function setVoucherSigner(address newSigner) external onlyAdmin {
        if (newSigner == address(0)) revert ZeroAddress();
        address old = voucherSigner;
        voucherSigner = newSigner;
        emit VoucherSignerUpdated(old, newSigner);
    }

    function pause() external onlyAdmin {
        _pause();
    }

    function unpause() external onlyAdmin {
        _unpause();
    }

    function transferAdmin(address newAdmin) external onlyAdmin {
        if (newAdmin == address(0)) revert ZeroAddress();
        pendingAdmin = newAdmin;
        emit AdminTransferStarted(admin, newAdmin);
    }

    function acceptAdmin() external {
        if (msg.sender != pendingAdmin) revert OnlyAdmin();
        address prev = admin;
        admin = pendingAdmin;
        pendingAdmin = address(0);
        emit AdminTransferred(prev, admin);
    }
}
