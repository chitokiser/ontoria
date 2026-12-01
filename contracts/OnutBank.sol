// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract OnutBank is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant DIVIDEND_INTERVAL = 7 days;
    uint256 private constant REWARD_PRECISION = 1e18;
    uint256 public constant MAX_STAKING_PERIOD = 365 days;

    IERC20 public immutable onut;
    IERC20 public immutable usdt;
    uint8 public immutable onutDecimals;
    uint8 public immutable usdtDecimals;
    uint256 public immutable onutUnit;
    uint256 public immutable usdtUnit;

    address public admin;
    address public pendingAdmin;

    uint256 public BASE_PRICE;
    uint256 public minimumStakingPeriod;
    uint256 public totalStaked;
    uint256 public sellFeeBps = 300;

    bool public buyEnabled;
    bool public sellEnabled;
    bool public dividendDistributionEnabled;

    uint256 public dividendPool;
    uint256 public outstandingDividends;
    uint256 public accumulatedDividendPerToken;
    uint256 public lastDividendDistribution;

    struct StakeInfo {
        uint256 amount;
        uint256 stakedAt;
        uint256 rewardDebt;
        uint256 accruedDividend;
    }

    mapping(address => StakeInfo) public stakes;

    event AdminTransferStarted(address indexed currentAdmin, address indexed pendingAdmin);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);
    event BuyStatusChanged(bool enabled);
    event SellStatusChanged(bool enabled);
    event DividendDistributionStatusChanged(bool enabled);
    event BasePriceChanged(uint256 previousPrice, uint256 newPrice);
    event MinimumStakingPeriodChanged(uint256 previousPeriod, uint256 newPeriod);
    event SellFeeChanged(uint256 previousFeeBps, uint256 newFeeBps);
    event OnutInventoryFunded(address indexed from, uint256 amount);
    event TradingLiquidityFunded(address indexed from, uint256 amount);
    event DividendPoolFunded(address indexed from, uint256 amount);
    event OnutBought(address indexed buyer, uint256 onutAmount, uint256 usdtPaid);
    event OnutSold(address indexed seller, uint256 onutAmount, uint256 usdtReceived, uint256 fee);
    event Staked(address indexed staker, uint256 amount, uint256 totalStaked);
    event Withdrawn(address indexed staker, uint256 amount);
    event WeeklyDividendDistributed(uint256 indexed distributionId, uint256 amount, uint256 totalStaked);
    event DividendClaimed(address indexed staker, uint256 amount);

    modifier onlyAdmin() {
        require(msg.sender == admin, "ADMIN");
        _;
    }

    constructor(
        address onutToken,
        address usdtToken,
        uint256 initialMinimumStakingPeriod,
        bool initialBuyEnabled,
        bool initialSellEnabled,
        bool initialDividendDistributionEnabled
    ) {
        require(onutToken != address(0) && usdtToken != address(0), "ZERO_TOKEN");
        require(initialMinimumStakingPeriod <= MAX_STAKING_PERIOD, "STAKE_PERIOD_TOO_LONG");

        onut = IERC20(onutToken);
        usdt = IERC20(usdtToken);
        onutDecimals = IERC20Metadata(onutToken).decimals();
        usdtDecimals = IERC20Metadata(usdtToken).decimals();
        require(onutDecimals <= 18 && usdtDecimals <= 18, "UNSUPPORTED_DECIMALS");

        onutUnit = 10 ** uint256(onutDecimals);
        usdtUnit = 10 ** uint256(usdtDecimals);
        require(usdtUnit >= 100, "USDT_DECIMALS_TOO_LOW");

        admin = msg.sender;
        minimumStakingPeriod = initialMinimumStakingPeriod;
        BASE_PRICE = usdtUnit / 100;
        buyEnabled = initialBuyEnabled;
        sellEnabled = initialSellEnabled;
        dividendDistributionEnabled = initialDividendDistributionEnabled;
        lastDividendDistribution = block.timestamp;
    }

    function price() external view returns (uint256) {
        return BASE_PRICE;
    }

    function onutBalance() external view returns (uint256) {
        return onut.balanceOf(address(this));
    }

    function usdtBalance() public view returns (uint256) {
        return usdt.balanceOf(address(this));
    }

    function availableOnutForSale() public view returns (uint256) {
        uint256 inventory = onut.balanceOf(address(this));
        return inventory > totalStaked ? inventory - totalStaked : 0;
    }

    function tradingUsdtLiquidity() public view returns (uint256) {
        uint256 protectedFunds = dividendPool + outstandingDividends;
        uint256 balance = usdtBalance();
        return balance > protectedFunds ? balance - protectedFunds : 0;
    }

    function fundOnutInventory(uint256 amount) external onlyAdmin nonReentrant {
        require(amount > 0, "ZERO_AMOUNT");
        onut.safeTransferFrom(msg.sender, address(this), amount);
        emit OnutInventoryFunded(msg.sender, amount);
    }

    function fundTradingLiquidity(uint256 amount) external onlyAdmin nonReentrant {
        require(amount > 0, "ZERO_AMOUNT");
        usdt.safeTransferFrom(msg.sender, address(this), amount);
        emit TradingLiquidityFunded(msg.sender, amount);
    }

    function fundDividendPool(uint256 amount) external onlyAdmin nonReentrant {
        require(amount > 0, "ZERO_AMOUNT");
        usdt.safeTransferFrom(msg.sender, address(this), amount);
        dividendPool += amount;
        emit DividendPoolFunded(msg.sender, amount);
    }

    function buy(uint256 onutAmount, uint256 maxUsdtPayment) external nonReentrant returns (bool) {
        require(buyEnabled, "BUY_PAUSED");
        require(onutAmount > 0, "ZERO_AMOUNT");
        require(availableOnutForSale() >= onutAmount, "INSUFFICIENT_ONUT_INVENTORY");

        uint256 payment = (onutAmount * BASE_PRICE) / onutUnit;
        require(payment > 0, "PAYMENT_TOO_SMALL");
        require(maxUsdtPayment == 0 || payment <= maxUsdtPayment, "SLIPPAGE");

        usdt.safeTransferFrom(msg.sender, address(this), payment);
        onut.safeTransfer(msg.sender, onutAmount);
        emit OnutBought(msg.sender, onutAmount, payment);
        return true;
    }

    function sell(uint256 onutAmount, uint256 minUsdtReceived) external nonReentrant returns (bool) {
        require(sellEnabled, "SELL_PAUSED");
        require(onutAmount > 0, "ZERO_AMOUNT");

        uint256 grossPayment = (onutAmount * BASE_PRICE) / onutUnit;
        uint256 fee = (grossPayment * sellFeeBps) / 10_000;
        uint256 payment = grossPayment - fee;
        require(payment > 0 && payment >= minUsdtReceived, "SLIPPAGE");
        require(tradingUsdtLiquidity() >= payment, "INSUFFICIENT_USDT_LIQUIDITY");

        onut.safeTransferFrom(msg.sender, address(this), onutAmount);
        usdt.safeTransfer(msg.sender, payment);
        emit OnutSold(msg.sender, onutAmount, payment, fee);
        return true;
    }

    function stake(uint256 amount) external nonReentrant {
        require(amount > 0, "ZERO_AMOUNT");
        _settle(msg.sender);

        StakeInfo storage stakeInfo = stakes[msg.sender];
        onut.safeTransferFrom(msg.sender, address(this), amount);
        stakeInfo.amount += amount;
        stakeInfo.stakedAt = block.timestamp;
        totalStaked += amount;
        stakeInfo.rewardDebt = (stakeInfo.amount * accumulatedDividendPerToken) / REWARD_PRECISION;

        emit Staked(msg.sender, amount, stakeInfo.amount);
    }

    function withdraw() external nonReentrant returns (uint256 amount) {
        StakeInfo storage stakeInfo = stakes[msg.sender];
        amount = stakeInfo.amount;
        require(amount > 0, "NO_STAKE");
        require(block.timestamp >= stakeInfo.stakedAt + minimumStakingPeriod, "STAKE_LOCKED");

        _settle(msg.sender);
        stakeInfo.amount = 0;
        stakeInfo.stakedAt = 0;
        stakeInfo.rewardDebt = 0;
        totalStaked -= amount;

        onut.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    function distributeWeeklyDividend(uint256 amount) external onlyAdmin {
        require(dividendDistributionEnabled, "DIVIDENDS_PAUSED");
        require(block.timestamp >= lastDividendDistribution + DIVIDEND_INTERVAL, "WEEK_NOT_COMPLETE");
        require(totalStaked > 0, "NO_STAKERS");
        require(amount > 0 && amount <= dividendPool, "INSUFFICIENT_DIVIDEND_POOL");

        uint256 rewardPerToken = (amount * REWARD_PRECISION) / totalStaked;
        require(rewardPerToken > 0, "DIVIDEND_TOO_SMALL");

        accumulatedDividendPerToken += rewardPerToken;
        dividendPool -= amount;
        outstandingDividends += amount;
        lastDividendDistribution = block.timestamp;

        emit WeeklyDividendDistributed(lastDividendDistribution, amount, totalStaked);
    }

    function pendingDividend(address account) public view returns (uint256) {
        StakeInfo storage stakeInfo = stakes[account];
        uint256 accumulated = (stakeInfo.amount * accumulatedDividendPerToken) / REWARD_PRECISION;
        return stakeInfo.accruedDividend + accumulated - stakeInfo.rewardDebt;
    }

    function claimDividend() external nonReentrant returns (uint256 amount) {
        _settle(msg.sender);
        StakeInfo storage stakeInfo = stakes[msg.sender];
        amount = stakeInfo.accruedDividend;
        require(amount > 0, "NO_DIVIDEND");
        require(outstandingDividends >= amount, "DIVIDEND_ACCOUNTING");

        stakeInfo.accruedDividend = 0;
        outstandingDividends -= amount;
        usdt.safeTransfer(msg.sender, amount);
        emit DividendClaimed(msg.sender, amount);
    }

    function stakingInfo(address account)
        external
        view
        returns (
            uint256 amount,
            uint256 stakedAt,
            uint256 elapsedDuration,
            uint256 withdrawableAt,
            bool canWithdraw,
            uint256 claimableDividend
        )
    {
        StakeInfo storage stakeInfo = stakes[account];
        amount = stakeInfo.amount;
        stakedAt = stakeInfo.stakedAt;
        if (stakedAt != 0) {
            elapsedDuration = block.timestamp - stakedAt;
            withdrawableAt = stakedAt + minimumStakingPeriod;
            canWithdraw = block.timestamp >= withdrawableAt;
        }
        claimableDividend = pendingDividend(account);
    }

    function setBuyEnabled(bool enabled) external onlyAdmin {
        buyEnabled = enabled;
        emit BuyStatusChanged(enabled);
    }

    function setSellEnabled(bool enabled) external onlyAdmin {
        sellEnabled = enabled;
        emit SellStatusChanged(enabled);
    }

    function setDividendDistributionEnabled(bool enabled) external onlyAdmin {
        dividendDistributionEnabled = enabled;
        emit DividendDistributionStatusChanged(enabled);
    }

    function setMinimumStakingPeriod(uint256 newPeriod) external onlyAdmin {
        require(newPeriod <= MAX_STAKING_PERIOD, "STAKE_PERIOD_TOO_LONG");
        uint256 previousPeriod = minimumStakingPeriod;
        minimumStakingPeriod = newPeriod;
        emit MinimumStakingPeriodChanged(previousPeriod, newPeriod);
    }

    function setBasePrice(uint256 newPrice) external onlyAdmin {
        require(newPrice > 0, "ZERO_PRICE");
        uint256 previousPrice = BASE_PRICE;
        BASE_PRICE = newPrice;
        emit BasePriceChanged(previousPrice, newPrice);
    }

    function setSellFeeBps(uint256 newFeeBps) external onlyAdmin {
        require(newFeeBps <= 5_000, "FEE_TOO_HIGH");
        uint256 previousFeeBps = sellFeeBps;
        sellFeeBps = newFeeBps;
        emit SellFeeChanged(previousFeeBps, newFeeBps);
    }

    function transferAdmin(address newAdmin) external onlyAdmin {
        require(newAdmin != address(0), "ZERO_ADMIN");
        pendingAdmin = newAdmin;
        emit AdminTransferStarted(admin, newAdmin);
    }

    function acceptAdmin() external {
        require(msg.sender == pendingAdmin, "NOT_PENDING_ADMIN");
        address previousAdmin = admin;
        admin = pendingAdmin;
        pendingAdmin = address(0);
        emit AdminTransferred(previousAdmin, admin);
    }

    function _settle(address account) internal {
        StakeInfo storage stakeInfo = stakes[account];
        uint256 accumulated = (stakeInfo.amount * accumulatedDividendPerToken) / REWARD_PRECISION;
        stakeInfo.accruedDividend += accumulated - stakeInfo.rewardDebt;
        stakeInfo.rewardDebt = accumulated;
    }
}
