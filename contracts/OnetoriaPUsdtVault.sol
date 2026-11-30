// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title OnetoriaPUsdtVault
 * @notice ONETORIA P <-> USDT Exchange & 3-of-5 Multi-Sig Treasury Vault on opBNB.
 *
 * Key Security & Business Guarantees:
 * 1. 3-of-5 Multi-Sig Treasury Control:
 *    - Deployer sets 5 unique Guardian addresses at deployment.
 *    - Any contract fund withdrawal (USDT or native BNB), guardian rotation,
 *      or voucher signer rotation strictly requires >= 3 of 5 Guardian approvals.
 * 2. User-Pays-Gas P -> USDT Withdrawal (EIP-712 Voucher):
 *    - User deducts/locks P in ONETORIA Supabase ledger and receives a signed EIP-712 voucher.
 *    - User calls `claimWithdrawal(...)` directly on opBNB and pays their own gas fee.
 *    - Protected against replay (`usedOrders` + per-user `nonces`), expiry (`deadline`),
 *      cross-chain replay (EIP-712 domain with opBNB chainId), and reentrancy.
 * 3. Reverse USDT -> P Deposit:
 *    - Users can deposit USDT into the vault via `depositUsdtForP(...)` (emitting an auditable event).
 * 4. Admin-Configurable Risk Controls & Circuit Breakers:
 *    - Per-user daily withdrawal cap (`userDailyLimitUsdt`, UTC day bucket)
 *    - Global daily vault cap (`globalDailyLimitUsdt`)
 *    - Min / Max single-transaction bounds
 *    - Optional platform fee (`feeBps`, hard-capped at 500 bps = 5%)
 *    - Emergency `pause()` (callable by Admin or any Guardian) & wallet blacklist.
 */
contract OnetoriaPUsdtVault is ReentrancyGuard, Pausable, EIP712 {
    using SafeERC20 for IERC20;

    // =========================================================================
    // CONSTANTS
    // =========================================================================
    uint8 public constant GUARDIAN_COUNT = 5;
    uint8 public constant REQUIRED_APPROVALS = 3;
    uint256 public constant MAX_FEE_BPS = 500; // Hard cap: 5.00%
    uint256 public constant PROPOSAL_TTL = 7 days;

    bytes32 public constant WITHDRAW_TYPEHASH = keccak256(
        "WithdrawVoucher(bytes32 orderId,address recipient,uint256 pAmount,uint256 usdtAmount,uint256 nonce,uint256 deadline)"
    );

    // =========================================================================
    // STATE VARIABLES
    // =========================================================================
    IERC20 public immutable usdt;

    // Operational admin (can adjust daily limits, fees, blacklist, pause — CANNOT withdraw treasury funds alone)
    address public admin;

    // Backend EIP-712 voucher signer (rotatable via 3-of-5 Multi-Sig)
    address public voucherSigner;

    // 5 Multi-Sig Guardians
    address[GUARDIAN_COUNT] public guardians;
    mapping(address => bool) public isGuardian;

    // Risk & Limit Parameters (all USDT values use USDT's 18 decimals on opBNB)
    uint256 public userDailyLimitUsdt;      // Max USDT a single user can withdraw per UTC day
    uint256 public globalDailyLimitUsdt;    // Max USDT entire vault can pay out per UTC day
    uint256 public minWithdrawalUsdt;       // Min USDT per withdrawal tx
    uint256 public maxWithdrawalUsdt;       // Max USDT per withdrawal tx
    uint256 public feeBps;                  // Optional withdrawal fee in basis points (0..500)

    // Replay & Daily Limit Accounting
    mapping(bytes32 => bool) public usedOrders;
    mapping(address => uint256) public nonces;
    mapping(address => mapping(uint256 => uint256)) public userDailyWithdrawn; // user => utcDay => usdtAmount
    mapping(uint256 => uint256) public globalDailyWithdrawn;                   // utcDay => usdtAmount
    mapping(address => bool) public blacklisted;

    // Multi-Sig Proposals (3-of-5)
    enum ProposalType {
        WITHDRAW_USDT,
        WITHDRAW_NATIVE,
        SET_VOUCHER_SIGNER,
        SET_ADMIN,
        REPLACE_GUARDIAN
    }

    struct Proposal {
        ProposalType pType;
        address target;       // recipient, newSigner, newAdmin, or newGuardian
        address oldGuardian;  // only used for REPLACE_GUARDIAN
        uint256 amount;       // only used for WITHDRAW_USDT / WITHDRAW_NATIVE
        uint64 createdAt;
        uint64 expiresAt;
        uint8 approvals;
        bool executed;
        bool cancelled;
        string memo;
    }

    uint256 public proposalCount;
    mapping(uint256 => Proposal) public proposals;
    mapping(uint256 => mapping(address => bool)) public hasApproved;

    // =========================================================================
    // EVENTS
    // =========================================================================
    event WithdrawalClaimed(
        bytes32 indexed orderId,
        address indexed recipient,
        uint256 pAmount,
        uint256 grossUsdt,
        uint256 feeUsdt,
        uint256 netUsdt,
        uint256 nonce
    );
    event UsdtDepositedForP(
        address indexed sender,
        bytes32 indexed onetoriaUserId,
        uint256 usdtAmount
    );
    event LimitsUpdated(
        uint256 userDailyLimitUsdt,
        uint256 globalDailyLimitUsdt,
        uint256 minWithdrawalUsdt,
        uint256 maxWithdrawalUsdt,
        uint256 feeBps
    );
    event BlacklistUpdated(address indexed account, bool blocked);
    event ProposalCreated(
        uint256 indexed proposalId,
        address indexed proposer,
        ProposalType pType,
        address target,
        uint256 amount,
        string memo
    );
    event ProposalApproved(uint256 indexed proposalId, address indexed guardian, uint8 totalApprovals);
    event ProposalApprovalRevoked(uint256 indexed proposalId, address indexed guardian, uint8 totalApprovals);
    event ProposalExecuted(uint256 indexed proposalId, address indexed executor, ProposalType pType, address target, uint256 amount);
    event GuardianReplaced(address indexed oldGuardian, address indexed newGuardian);
    event VoucherSignerUpdated(address indexed oldSigner, address indexed newSigner);
    event AdminUpdated(address indexed oldAdmin, address indexed newAdmin);

    // =========================================================================
    // ERRORS
    // =========================================================================
    error Unauthorized();
    error ZeroAddress();
    error DuplicateGuardian();
    error InvalidAmount();
    error InvalidLimits();
    error FeeTooHigh();
    error AccountBlacklisted();
    error VoucherExpired();
    error OrderAlreadyUsed();
    error InvalidNonce();
    error InvalidSignature();
    error UserDailyLimitExceeded(uint256 remaining);
    error GlobalDailyLimitExceeded(uint256 remaining);
    error InsufficientVaultBalance();
    error ProposalNotFound();
    error ProposalAlreadyExecuted();
    error ProposalExpiredError();
    error AlreadyApproved();
    error NotApproved();
    error InsufficientApprovals(uint8 current, uint8 required);
    error NativeTransferFailed();

    // =========================================================================
    // MODIFIERS
    // =========================================================================
    modifier onlyAdmin() {
        if (msg.sender != admin) revert Unauthorized();
        _;
    }

    modifier onlyGuardian() {
        if (!isGuardian[msg.sender]) revert Unauthorized();
        _;
    }

    modifier onlyAdminOrGuardian() {
        if (msg.sender != admin && !isGuardian[msg.sender]) revert Unauthorized();
        _;
    }

    // =========================================================================
    // CONSTRUCTOR
    // =========================================================================
    /**
     * @param _usdt                 opBNB USDT token address (Mainnet: 0x9e5AAC1Ba1a2e6aEd6b32689DFcF62A509Ca96f3)
     * @param _admin                Operational admin address (sets daily limits, pause, blacklist)
     * @param _voucherSigner        Backend EIP-712 signer address that authorizes P -> USDT claims
     * @param _guardians            5 unique Guardian addresses (3 of 5 required to withdraw vault funds)
     * @param _userDailyLimitUsdt   Initial per-user daily USDT withdrawal cap
     * @param _globalDailyLimitUsdt Initial global daily USDT vault cap
     * @param _minWithdrawalUsdt    Initial minimum USDT per withdrawal
     * @param _maxWithdrawalUsdt    Initial maximum USDT per withdrawal
     */
    constructor(
        address _usdt,
        address _admin,
        address _voucherSigner,
        address[GUARDIAN_COUNT] memory _guardians,
        uint256 _userDailyLimitUsdt,
        uint256 _globalDailyLimitUsdt,
        uint256 _minWithdrawalUsdt,
        uint256 _maxWithdrawalUsdt
    ) EIP712("OnetoriaPUsdtVault", "1") {
        if (_usdt == address(0) || _admin == address(0) || _voucherSigner == address(0)) {
            revert ZeroAddress();
        }
        if (
            _minWithdrawalUsdt == 0 ||
            _maxWithdrawalUsdt < _minWithdrawalUsdt ||
            _userDailyLimitUsdt < _minWithdrawalUsdt ||
            _globalDailyLimitUsdt < _userDailyLimitUsdt
        ) {
            revert InvalidLimits();
        }

        usdt = IERC20(_usdt);
        admin = _admin;
        voucherSigner = _voucherSigner;

        for (uint8 i = 0; i < GUARDIAN_COUNT; i++) {
            address g = _guardians[i];
            if (g == address(0)) revert ZeroAddress();
            if (isGuardian[g]) revert DuplicateGuardian();
            isGuardian[g] = true;
            guardians[i] = g;
        }

        userDailyLimitUsdt = _userDailyLimitUsdt;
        globalDailyLimitUsdt = _globalDailyLimitUsdt;
        minWithdrawalUsdt = _minWithdrawalUsdt;
        maxWithdrawalUsdt = _maxWithdrawalUsdt;
        feeBps = 0;
    }

    receive() external payable {}

    // =========================================================================
    // 1. USER P -> USDT WITHDRAWAL (USER PAYS opBNB GAS)
    // =========================================================================
    /**
     * @notice User submits their ONETORIA-signed EIP-712 voucher to claim USDT on opBNB.
     *         Caller (`msg.sender`) MUST be `recipient` and pays the opBNB gas fee.
     * @param orderId     Unique order ID from Supabase `exchange_orders` (keccak256 / uuid bytes32)
     * @param pAmount     Amount of ONETORIA P deducted in off-chain ledger (for on-chain audit)
     * @param usdtAmount  Gross USDT amount to withdraw (in token smallest units, 18 decimals on opBNB)
     * @param deadline    Unix timestamp after which this voucher expires
     * @param signature   65-byte EIP-712 signature from `voucherSigner`
     */
    function claimWithdrawal(
        bytes32 orderId,
        uint256 pAmount,
        uint256 usdtAmount,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant whenNotPaused {
        address recipient = msg.sender;
        if (blacklisted[recipient]) revert AccountBlacklisted();
        if (block.timestamp > deadline) revert VoucherExpired();
        if (usedOrders[orderId]) revert OrderAlreadyUsed();
        if (pAmount == 0 || usdtAmount < minWithdrawalUsdt || usdtAmount > maxWithdrawalUsdt) {
            revert InvalidAmount();
        }

        // Check per-user daily limit (UTC day bucket)
        uint256 today = block.timestamp / 1 days;
        uint256 userUsed = userDailyWithdrawn[recipient][today];
        if (userUsed + usdtAmount > userDailyLimitUsdt) {
            revert UserDailyLimitExceeded(userDailyLimitUsdt > userUsed ? userDailyLimitUsdt - userUsed : 0);
        }

        // Check global daily circuit breaker
        uint256 globalUsed = globalDailyWithdrawn[today];
        if (globalUsed + usdtAmount > globalDailyLimitUsdt) {
            revert GlobalDailyLimitExceeded(globalDailyLimitUsdt > globalUsed ? globalDailyLimitUsdt - globalUsed : 0);
        }

        // Verify EIP-712 signature bound to (chainId, contract, orderId, recipient, pAmount, usdtAmount, nonce, deadline)
        uint256 currentNonce = nonces[recipient];
        bytes32 structHash = keccak256(
            abi.encode(
                WITHDRAW_TYPEHASH,
                orderId,
                recipient,
                pAmount,
                usdtAmount,
                currentNonce,
                deadline
            )
        );
        bytes32 digest = _hashTypedDataV4(structHash);
        address recovered = ECDSA.recover(digest, signature);
        if (recovered != voucherSigner) revert InvalidSignature();

        // Compute optional platform fee (stays in vault)
        uint256 feeUsdt = (usdtAmount * feeBps) / 10_000;
        uint256 netUsdt = usdtAmount - feeUsdt;

        if (usdt.balanceOf(address(this)) < netUsdt) revert InsufficientVaultBalance();

        // Effects (CEI pattern)
        usedOrders[orderId] = true;
        nonces[recipient] = currentNonce + 1;
        userDailyWithdrawn[recipient][today] = userUsed + usdtAmount;
        globalDailyWithdrawn[today] = globalUsed + usdtAmount;

        // Interaction
        usdt.safeTransfer(recipient, netUsdt);

        emit WithdrawalClaimed(orderId, recipient, pAmount, usdtAmount, feeUsdt, netUsdt, currentNonce);
    }

    // =========================================================================
    // 2. USER USDT -> P DEPOSIT (REVERSE BRIDGE)
    // =========================================================================
    /**
     * @notice User deposits USDT into the vault to credit P in ONETORIA.
     *         Backend indexer listens for `UsdtDepositedForP` and credits P to `onetoriaUserId`.
     * @param usdtAmount     USDT amount to deposit (must be approved first)
     * @param onetoriaUserId Hashed/bytes32 ONETORIA user UUID
     */
    function depositUsdtForP(uint256 usdtAmount, bytes32 onetoriaUserId)
        external
        nonReentrant
        whenNotPaused
    {
        if (blacklisted[msg.sender]) revert AccountBlacklisted();
        if (usdtAmount == 0 || onetoriaUserId == bytes32(0)) revert InvalidAmount();

        usdt.safeTransferFrom(msg.sender, address(this), usdtAmount);
        emit UsdtDepositedForP(msg.sender, onetoriaUserId, usdtAmount);
    }

    // =========================================================================
    // 3. 3-OF-5 MULTI-SIG TREASURY & CRITICAL GOVERNANCE
    // =========================================================================
    /**
     * @notice Any of the 5 Guardians can create a proposal (automatically counts as 1st approval).
     *         Treasury withdrawals (USDT / BNB) can ONLY be executed via this 3-of-5 Multi-Sig.
     */
    function createProposal(
        ProposalType pType,
        address target,
        address oldGuardian,
        uint256 amount,
        string calldata memo
    ) external onlyGuardian returns (uint256 proposalId) {
        if (target == address(0)) revert ZeroAddress();
        if (pType == ProposalType.WITHDRAW_USDT || pType == ProposalType.WITHDRAW_NATIVE) {
            if (amount == 0) revert InvalidAmount();
        } else if (pType == ProposalType.REPLACE_GUARDIAN) {
            if (!isGuardian[oldGuardian] || isGuardian[target]) revert DuplicateGuardian();
        }

        proposalId = ++proposalCount;
        proposals[proposalId] = Proposal({
            pType: pType,
            target: target,
            oldGuardian: oldGuardian,
            amount: amount,
            createdAt: uint64(block.timestamp),
            expiresAt: uint64(block.timestamp + PROPOSAL_TTL),
            approvals: 1,
            executed: false,
            cancelled: false,
            memo: memo
        });
        hasApproved[proposalId][msg.sender] = true;

        emit ProposalCreated(proposalId, msg.sender, pType, target, amount, memo);
        emit ProposalApproved(proposalId, msg.sender, 1);
    }

    /**
     * @notice Approve an active Multi-Sig proposal.
     */
    function approveProposal(uint256 proposalId) external onlyGuardian {
        Proposal storage p = proposals[proposalId];
        if (p.createdAt == 0) revert ProposalNotFound();
        if (p.executed || p.cancelled) revert ProposalAlreadyExecuted();
        if (block.timestamp > p.expiresAt) revert ProposalExpiredError();
        if (hasApproved[proposalId][msg.sender]) revert AlreadyApproved();

        hasApproved[proposalId][msg.sender] = true;
        p.approvals += 1;

        emit ProposalApproved(proposalId, msg.sender, p.approvals);
    }

    /**
     * @notice Revoke a previously cast approval before execution.
     */
    function revokeApproval(uint256 proposalId) external onlyGuardian {
        Proposal storage p = proposals[proposalId];
        if (p.createdAt == 0) revert ProposalNotFound();
        if (p.executed || p.cancelled) revert ProposalAlreadyExecuted();
        if (!hasApproved[proposalId][msg.sender]) revert NotApproved();

        hasApproved[proposalId][msg.sender] = false;
        p.approvals -= 1;

        emit ProposalApprovalRevoked(proposalId, msg.sender, p.approvals);
    }

    /**
     * @notice Execute a proposal once >= 3 of 5 Guardians have approved.
     */
    function executeProposal(uint256 proposalId) external onlyGuardian nonReentrant {
        Proposal storage p = proposals[proposalId];
        if (p.createdAt == 0) revert ProposalNotFound();
        if (p.executed || p.cancelled) revert ProposalAlreadyExecuted();
        if (block.timestamp > p.expiresAt) revert ProposalExpiredError();
        if (p.approvals < REQUIRED_APPROVALS) {
            revert InsufficientApprovals(p.approvals, REQUIRED_APPROVALS);
        }

        // Effects first
        p.executed = true;

        if (p.pType == ProposalType.WITHDRAW_USDT) {
            if (usdt.balanceOf(address(this)) < p.amount) revert InsufficientVaultBalance();
            usdt.safeTransfer(p.target, p.amount);
        } else if (p.pType == ProposalType.WITHDRAW_NATIVE) {
            if (address(this).balance < p.amount) revert InsufficientVaultBalance();
            (bool ok, ) = p.target.call{value: p.amount}("");
            if (!ok) revert NativeTransferFailed();
        } else if (p.pType == ProposalType.SET_VOUCHER_SIGNER) {
            address prev = voucherSigner;
            voucherSigner = p.target;
            emit VoucherSignerUpdated(prev, p.target);
        } else if (p.pType == ProposalType.SET_ADMIN) {
            address prev = admin;
            admin = p.target;
            emit AdminUpdated(prev, p.target);
        } else if (p.pType == ProposalType.REPLACE_GUARDIAN) {
            if (!isGuardian[p.oldGuardian] || isGuardian[p.target]) revert DuplicateGuardian();
            isGuardian[p.oldGuardian] = false;
            isGuardian[p.target] = true;
            for (uint8 i = 0; i < GUARDIAN_COUNT; i++) {
                if (guardians[i] == p.oldGuardian) {
                    guardians[i] = p.target;
                    break;
                }
            }
            emit GuardianReplaced(p.oldGuardian, p.target);
        }

        emit ProposalExecuted(proposalId, msg.sender, p.pType, p.target, p.amount);
    }

    // =========================================================================
    // 4. ADMIN OPERATIONAL CONTROLS (NO TREASURY WITHDRAWAL POWER)
    // =========================================================================
    /**
     * @notice Admin can update daily user limit, global daily cap, min/max tx limits, and fee bps.
     */
    function updateLimits(
        uint256 _userDailyLimitUsdt,
        uint256 _globalDailyLimitUsdt,
        uint256 _minWithdrawalUsdt,
        uint256 _maxWithdrawalUsdt,
        uint256 _feeBps
    ) external onlyAdmin {
        if (_feeBps > MAX_FEE_BPS) revert FeeTooHigh();
        if (
            _minWithdrawalUsdt == 0 ||
            _maxWithdrawalUsdt < _minWithdrawalUsdt ||
            _userDailyLimitUsdt < _minWithdrawalUsdt ||
            _globalDailyLimitUsdt < _userDailyLimitUsdt
        ) {
            revert InvalidLimits();
        }

        userDailyLimitUsdt = _userDailyLimitUsdt;
        globalDailyLimitUsdt = _globalDailyLimitUsdt;
        minWithdrawalUsdt = _minWithdrawalUsdt;
        maxWithdrawalUsdt = _maxWithdrawalUsdt;
        feeBps = _feeBps;

        emit LimitsUpdated(_userDailyLimitUsdt, _globalDailyLimitUsdt, _minWithdrawalUsdt, _maxWithdrawalUsdt, _feeBps);
    }

    function setBlacklist(address account, bool blocked) external onlyAdmin {
        if (account == address(0)) revert ZeroAddress();
        blacklisted[account] = blocked;
        emit BlacklistUpdated(account, blocked);
    }

    /**
     * @notice Emergency pause: callable by Admin OR any of the 5 Guardians for instant incident response.
     */
    function pause() external onlyAdminOrGuardian {
        _pause();
    }

    /**
     * @notice Unpause: only Admin can resume operations after incident review.
     */
    function unpause() external onlyAdmin {
        _unpause();
    }

    // =========================================================================
    // 5. VIEW HELPERS (FRONTEND / BACKEND INTEGRATION)
    // =========================================================================
    function getGuardians() external view returns (address[GUARDIAN_COUNT] memory) {
        return guardians;
    }

    function getUserRemainingDailyLimit(address user) external view returns (uint256) {
        uint256 today = block.timestamp / 1 days;
        uint256 used = userDailyWithdrawn[user][today];
        return userDailyLimitUsdt > used ? userDailyLimitUsdt - used : 0;
    }

    function getGlobalRemainingDailyLimit() external view returns (uint256) {
        uint256 today = block.timestamp / 1 days;
        uint256 used = globalDailyWithdrawn[today];
        return globalDailyLimitUsdt > used ? globalDailyLimitUsdt - used : 0;
    }

    function getVaultUsdtBalance() external view returns (uint256) {
        return usdt.balanceOf(address(this));
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
