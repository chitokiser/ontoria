// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract OnutBurn is Ownable2Step, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20Metadata;

    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;

    enum ActionType {
        ItemPurchase,
        TournamentCreation
    }

    IERC20Metadata public immutable onut;
    uint256 public tournamentCreationFee;

    /// Total ONUT sent to the sink; the token's totalSupply is unchanged.
    uint256 public totalBurned;

    mapping(bytes32 itemId => uint256 fee) public itemFees;
    mapping(bytes32 actionId => bool processed) public processedActionIds;
    mapping(ActionType actionType => uint256 amount) public totalBurnedByAction;
    mapping(address account => uint256 amount) public totalBurnedByUser;
    mapping(ActionType actionType => uint256 count) public actionCount;

    error ZeroAddress();
    error UnsupportedTokenDecimals();
    error InvalidId();
    error InvalidAmount();
    error ItemUnavailable();
    error ActionAlreadyProcessed();
    error FeeChanged(uint256 expectedFee, uint256 currentFee);

    event ItemFeeUpdated(bytes32 indexed itemId, uint256 previousFee, uint256 newFee);
    event TournamentCreationFeeUpdated(uint256 previousFee, uint256 newFee);
    event OnutBurned(
        address indexed user,
        ActionType indexed actionType,
        bytes32 indexed actionId,
        bytes32 resourceId,
        uint256 amount
    );

    constructor(address onutToken, address initialOwner, uint256 initialTournamentCreationFee)
        Ownable(initialOwner)
    {
        if (onutToken == address(0)) revert ZeroAddress();
        if (IERC20Metadata(onutToken).decimals() != 0) revert UnsupportedTokenDecimals();
        if (initialTournamentCreationFee == 0) revert InvalidAmount();

        onut = IERC20Metadata(onutToken);
        tournamentCreationFee = initialTournamentCreationFee;
    }

    function setItemFee(bytes32 itemId, uint256 fee) external onlyOwner {
        if (itemId == bytes32(0)) revert InvalidId();
        uint256 previousFee = itemFees[itemId];
        itemFees[itemId] = fee;
        emit ItemFeeUpdated(itemId, previousFee, fee);
    }

    function setTournamentCreationFee(uint256 fee) external onlyOwner {
        if (fee == 0) revert InvalidAmount();
        uint256 previousFee = tournamentCreationFee;
        tournamentCreationFee = fee;
        emit TournamentCreationFeeUpdated(previousFee, fee);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    /// @dev The game backend must confirm this payment before fulfilling the off-chain action.
    function payForItemPurchase(bytes32 itemId, bytes32 actionId, uint256 expectedFee)
        external
        whenNotPaused
        nonReentrant
    {
        if (itemId == bytes32(0)) revert InvalidId();
        uint256 fee = itemFees[itemId];
        if (fee == 0) revert ItemUnavailable();
        if (expectedFee != fee) revert FeeChanged(expectedFee, fee);

        _recordBurn(ActionType.ItemPurchase, actionId, itemId, fee);
    }

    /// @dev The game backend must confirm this payment before fulfilling the off-chain action.
    function payForTournamentCreation(bytes32 tournamentId, bytes32 actionId, uint256 expectedFee)
        external
        whenNotPaused
        nonReentrant
    {
        if (tournamentId == bytes32(0)) revert InvalidId();
        uint256 fee = tournamentCreationFee;
        if (expectedFee != fee) revert FeeChanged(expectedFee, fee);

        _recordBurn(ActionType.TournamentCreation, actionId, tournamentId, fee);
    }

    function _recordBurn(ActionType actionType, bytes32 actionId, bytes32 resourceId, uint256 fee)
        private
    {
        if (actionId == bytes32(0)) revert InvalidId();
        if (processedActionIds[actionId]) revert ActionAlreadyProcessed();

        processedActionIds[actionId] = true;
        totalBurned += fee;
        totalBurnedByAction[actionType] += fee;
        totalBurnedByUser[msg.sender] += fee;
        actionCount[actionType] += 1;

        onut.safeTransferFrom(msg.sender, BURN_ADDRESS, fee);
        emit OnutBurned(msg.sender, actionType, actionId, resourceId, fee);
    }
}
