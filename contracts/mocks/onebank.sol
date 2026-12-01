// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/* ===================== Interfaces ===================== */

interface IERC20 {
    function decimals() external view returns (uint8);
    function balanceOf(address) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
    function transfer(address recipient, uint256 amount) external returns (bool);
    function transferFrom(address sender, address recipient, uint256 amount) external returns (bool);
}

/**
 * @dev 표준이 아닌 USDT(반환값이 없는 transfer 등) 대응을 위한 안전한 전송 라이브러리
 */
library SafeERC20 {
    function safeTransfer(IERC20 token, address to, uint256 value) internal {
        (bool success, bytes memory data) = address(token).call(
            abi.encodeWithSelector(token.transfer.selector, to, value)
        );
        require(success && (data.length == 0 || abi.decode(data, (bool))), "SafeERC20: transfer failed");
    }

    function safeTransferFrom(IERC20 token, address from, address to, uint256 value) internal {
        (bool success, bytes memory data) = address(token).call(
            abi.encodeWithSelector(token.transferFrom.selector, from, to, value)
        );
        require(success && (data.length == 0 || abi.decode(data, (bool))), "SafeERC20: transferFrom failed");
    }
}

contract LegacyOnutbankMock {
    using SafeERC20 for IERC20;

    /* ========== Tokens ========== */

    IERC20 public immutable Onut;
    uint256 public immutable onutUnit; // Onut 1토큰의 최소 단위 (예: 18 decimals -> 1e18)

    // USDT 공식 주소 (EIP-55 체크섬 적용: opBNB/BSC 계열 USDT 주소)
    IERC20 public immutable usdt = IERC20(0x9e5AAC1Ba1a2e6aEd6b32689DFcF62A509Ca96f3);

    /* ========== Admin & Security ========== */

    address public admin;
    address public pendingAdmin; // 2단계 관리자 이전용

    uint256 private _locked = 1; // ReentrancyGuard 상태 변수

    /* ========== State ========== */

    // 0 stop, 1 buy, 2 buy+div, 3 buy+div+sell
    uint8 public act;

    // UI용 allow (호환)
    uint256 public allow;

    // token 1개 가격 (USDT wei per 1 full Onut token)
    uint256 public price;

    // 누적 수수료(onut 토큰 매도시 발생)
    uint256 public totalfee;

    // 전체 스테이킹 합계 (Onut 최소 단위 기준) - 실제 유저 스테이킹만
    uint256 public totalStaked;

    // 가상 스테이킹(초기 안정화용, Onut 최소 단위 기준)
    uint256 public virtualStaked;

    // 배당 divisor
    uint256 public divisor = 500;

    // 매도 수수료율(%) - 최대 50% 제한 권장
    uint8 public rate;

    uint256 public constant DIV_INTERVAL = 7 days;
    uint256 public  STAKE_LOCK;

    // 가격 기본값: 0.01 USDT (18 decimals 기준 1e16 wei)
    uint256 public BASE_PRICE;

    // 자동 스테이킹 비율 (BPS: 10000 = 100%, 기본 10% = 1000 bps)
    uint16 public autoStakeBps = 1000;

    uint256[] private chart;

    /* ========== User ========== */

    struct UserInfo {
        uint256 totalAllow;   // 누적 배당 수령(USDT wei)
        uint256 totalBuy;     // 누적 구매 기록(Onut 최소 단위)
        uint256 depo;         // 스테이킹 수량(Onut 최소 단위)
        uint256 stakingTime;  // 마지막 스테이킹 시간
        uint256 lastClaim;    // 마지막 배당 청구 시간

        // 평균 매수가/손익 추적 (BANK 경로 기준)
        uint256 netQty;       // buy/sell로 추적되는 수량(Onut 최소 단위)
        uint256 avgBuyPrice;  // 평균 매수가(USDT wei per 1 full token)
        uint256 totalPayHex;  // 총 매수 지불액 누적(USDT wei)
        uint256 totalSellHex; // 총 환매 수령액 누적(USDT wei)
    }

    mapping(address => UserInfo) private userInfo;

    /* ========== Events ========== */

    event Bought(address indexed who, uint256 amount, uint256 payUsdtWei, uint256 autoStaked, uint256 received);
    event Sold(address indexed who, uint256 amount, uint256 recvUsdtWei, uint256 feeUsdtWei);
    event Staked(address indexed who, uint256 amount);
    event Withdrawn(address indexed who, uint256 amount);
    event DividendClaimed(address indexed who, uint256 payUsdtWei);
    event PriceUpdated(uint256 priceUsdtWeiPerToken);
    event AutoStakeBpsChanged(uint16 prevBps, uint16 nextBps);
    event AdminTransferStarted(address indexed currentAdmin, address indexed pendingAdmin);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);
    event BasePriceChanged(uint256 prevBasePrice, uint256 nextBasePrice);
    event StakeLockChanged(uint256 prevLock, uint256 nextLock);
    /* ========== Modifiers ========== */

    modifier onlyAdmin() {
        require(msg.sender == admin, "no admin");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 1, "reentrancy");
        _locked = 2;
        _;
        _locked = 1;
    }

    /* ========== Constructor ========== */

    constructor(address _Onut, uint8 _act) {
        require(_Onut != address(0), "Onut zero");

        Onut = IERC20(_Onut);
        uint8 dec = Onut.decimals();
        onutUnit = 10 ** uint256(dec);
        BASE_PRICE = 1e16;
        STAKE_LOCK = 120 days;
        admin = msg.sender;
        act = _act;

        rate = 3; // 기본 3%
        virtualStaked = 1000 * onutUnit; // 토큰 소수점 단위에 맞춘 초기 안정화 물량

        price = 1e16;
        allow = 1e16;

        chart.push(price);
        emit PriceUpdated(price);
    }

    /* ===================== View Getters (USDT & Inventory) ===================== */

    /**
     * @notice 이 컨트랙트가 보유한 USDT 잔고 조회 (wei 단위)
     */
    function usdtBalance() public view returns (uint256) {
        return usdt.balanceOf(address(this));
    }
/**
     * @notice 최소 스테이킹 락업 기간(STAKE_LOCK) 변경
     * @param _lockSeconds 새로운 락업 기간 (초 단위, 예: 30일 = 2592000 또는 30 days)
     */
    function setStakeLock(uint256 _lockSeconds) external onlyAdmin {
        require(_lockSeconds <= 365 days, "lock too long"); // 최대 1년 제한 (영구 잠금 방지)
        uint256 prev = STAKE_LOCK;
        STAKE_LOCK = _lockSeconds;
        emit StakeLockChanged(prev, _lockSeconds);
    }
    /**
     * @notice 이 컨트랙트의 USDT 잔고(wei)와 소수점 자릿수(decimals)를 함께 반환 (프론트엔드 연동용)
     */
    function getContractUsdtInfo() external view returns (uint256 balanceWei, uint8 decimals_) {
        balanceWei = usdt.balanceOf(address(this));
        decimals_ = usdt.decimals();
    }

    /**
     * @notice 이 컨트랙트가 보유한 Onut 토큰 잔고 조회
     */
    function tokenInventory() public view returns (uint256) {
        return Onut.balanceOf(address(this));
    }

    /**
     * @notice 컨트랙트 내 실제 판매 가능한 Onut 잉여 재고 (전체 잔고 - 유저 스테이킹 예치분)
     */
    function availableOnutForSale() public view returns (uint256) {
        uint256 inv = tokenInventory();
        return inv > totalStaked ? inv - totalStaked : 0;
    }

    function chartLength() external view returns (uint256) {
        return chart.length;
    }

    function chartAt(uint256 idx) external view returns (uint256) {
        require(idx < chart.length, "idx");
        return chart[idx];
    }

    function effectiveStaked() public view returns (uint256) {
        return totalStaked + virtualStaked;
    }

    function circulatingSupply() public view returns (uint256) {
        return tokenInventory() + totalStaked;
    }

    function user(address who)
        external
        view
        returns (
            uint256 totalAllow_,
            uint256 totalBuy_,
            uint256 depo_,
            uint256 stakingTime_,
            uint256 lastClaim_
        )
    {
        UserInfo storage u = userInfo[who];
        return (u.totalAllow, u.totalBuy, u.depo, u.stakingTime, u.lastClaim);
    }

    function userStatsBase(address who)
        external
        view
        returns (
            uint256 netQty_,
            uint256 avgBuyPriceWei_,
            uint256 totalPayHexWei_,
            uint256 totalSellHexWei_
        )
    {
        UserInfo storage u = userInfo[who];
        return (u.netQty, u.avgBuyPrice, u.totalPayHex, u.totalSellHex);
    }

    function myDashboard(address who)
        public
        view
        returns (
            uint256 myActualQty,
            uint256 currentPriceWei,
            uint256 myMarketCapWei,
            uint256 myAvgBuyPriceWei,
            int256  myPnlWei,
            int256  myRoiBps_
        )
    {
        UserInfo storage u = userInfo[who];

        myActualQty = Onut.balanceOf(who) + u.depo;
        currentPriceWei = price;

        uint256 trackedQty = u.netQty;
        // onutUnit으로 나누어 실제 토큰 개수 기준 가치 산출
        myMarketCapWei = (trackedQty * currentPriceWei) / onutUnit;
        myAvgBuyPriceWei = u.avgBuyPrice;

        uint256 costWei = (trackedQty * myAvgBuyPriceWei) / onutUnit;

        if (myMarketCapWei >= costWei) {
            myPnlWei = int256(myMarketCapWei - costWei);
        } else {
            myPnlWei = -int256(costWei - myMarketCapWei);
        }

        if (costWei == 0) {
            myRoiBps_ = 0;
        } else {
            myRoiBps_ = (myPnlWei * 10000) / int256(costWei);
        }
    }
  /**
     * @notice 기본 가격(BASE_PRICE) 변경 및 현재 가격 즉시 재계산
     * @param _bp 새로운 기본 가격 (USDT wei 단위, 예: 0.01 USDT = 1e16)
     */
    function setBasePrice(uint256 _bp) external onlyAdmin {
        require(_bp > 0, "bp zero");
        uint256 prev = BASE_PRICE;
        BASE_PRICE = _bp;
        emit BasePriceChanged(prev, _bp);

        // 변경된 BASE_PRICE를 현재 가격(price) 및 차트에 즉시 반영
        priceUp();
    }
    function myDashboardSelf()
        external
        view
        returns (
            uint256 myActualQty,
            uint256 currentPriceWei,
            uint256 myMarketCapWei,
            uint256 myAvgBuyPriceWei,
            int256  myPnlWei,
            int256  myRoiBps_
        )
    {
        return myDashboard(msg.sender);
    }

    function myAvgBuyPrice(address who) external view returns (uint256) {
        return userInfo[who].avgBuyPrice;
    }

    function myMarketCap(address who) external view returns (uint256) {
        return (userInfo[who].netQty * price) / onutUnit;
    }

    function myPnl(address who) external view returns (int256 pnlWei) {
        UserInfo storage u = userInfo[who];
        uint256 mcap = (u.netQty * price) / onutUnit;
        uint256 cost = (u.netQty * u.avgBuyPrice) / onutUnit;

        if (mcap >= cost) pnlWei = int256(mcap - cost);
        else pnlWei = -int256(cost - mcap);
    }

    function myRoiBps(address who) external view returns (int256 roiBps) {
        UserInfo storage u = userInfo[who];
        uint256 mcap = (u.netQty * price) / onutUnit;
        uint256 cost = (u.netQty * u.avgBuyPrice) / onutUnit;

        if (cost == 0) return 0;

        int256 pnl = mcap >= cost ? int256(mcap - cost) : -int256(cost - mcap);
        roiBps = (pnl * 10000) / int256(cost);
    }

    /* ===================== Price Logic ===================== */

    function priceUp() public returns (uint256) {
        uint256 p;
        uint256 es = effectiveStaked();

        if (es == 0) {
            p = BASE_PRICE;
        } else {
            // usdtBalance(wei) * onutUnit / es(wei) -> 1 full token당 가격(wei) 보정
            uint256 dynamicPart = (usdtBalance() * onutUnit) / es;
            p = BASE_PRICE + dynamicPart;
        }

        if (p < BASE_PRICE) p = BASE_PRICE;

        price = p;
        allow = p;

        chart.push(p);
        emit PriceUpdated(p);
        return p;
    }

    /* ===================== Internal: Avg Buy Update ===================== */

    function _updateAvgOnBuy(address who, uint256 buyQty, uint256 payWei) internal {
        UserInfo storage u = userInfo[who];

        uint256 oldQty = u.netQty;
        uint256 newQty = oldQty + buyQty;

        if (newQty == 0) {
            u.avgBuyPrice = 0;
            u.netQty = 0;
            return;
        }

        uint256 oldCost = (oldQty * u.avgBuyPrice) / onutUnit;
        uint256 newCost = oldCost + payWei;

        u.avgBuyPrice = (newCost * onutUnit) / newQty;
        u.netQty = newQty;
        u.totalPayHex += payWei;
    }

    function _reduceQtyOnSell(address who, uint256 sellQty, uint256 recvWei) internal {
        UserInfo storage u = userInfo[who];

        if (sellQty >= u.netQty) {
            u.netQty = 0;
            u.avgBuyPrice = 0;
        } else {
            u.netQty -= sellQty;
        }

        u.totalSellHex += recvWei;
    }

    /* ===================== Buy ===================== */

    /**
     * @param amount 구매할 Onut 수량 (Onut의 최소 단위 wei 기준)
     * @param maxPay 슬리피지 보호용 최대 지불 USDT (0이면 제한 없음)
     */
    function buy(uint256 amount, uint256 maxPay) external nonReentrant returns (bool) {
        require(act >= 1, "not for sale");

        // 대량 매수 방지 캡 (effectiveStaked의 10%)
        uint256 cap = effectiveStaked() / 10;
        require(amount > 0 && amount <= cap, "buy cap");

        uint256 pay = (amount * price) / onutUnit;
        require(pay > 0, "pay too small");

        if (maxPay != 0) {
            require(pay <= maxPay, "slippage");
        }

        // 유저 스테이킹 예치 물량을 침범하지 않도록 판매 가능 재고만 체크
        require(availableOnutForSale() >= amount, "sold out");
        require(usdt.allowance(msg.sender, address(this)) >= pay, "allowance low");

        usdt.safeTransferFrom(msg.sender, address(this), pay);

        _updateAvgOnBuy(msg.sender, amount, pay);

        // 자동 스테이킹(BPS)
        uint256 autoStake = (amount * uint256(autoStakeBps)) / 10000;
        if (autoStake >= amount && amount > 1) {
            autoStake = amount - 1;
        }

        uint256 userReceive = amount - autoStake;

        if (userReceive > 0) {
            Onut.safeTransfer(msg.sender, userReceive);
        }

        UserInfo storage u = userInfo[msg.sender];

        if (autoStake > 0) {
            u.depo += autoStake;
            u.stakingTime = block.timestamp;
            totalStaked += autoStake;
        }

        if (u.lastClaim == 0) u.lastClaim = block.timestamp;
        u.totalBuy += amount;

        emit Bought(msg.sender, amount, pay, autoStake, userReceive);

        priceUp();
        return true;
    }

    /* ===================== Sell ===================== */

    /**
     * @param amount 매도할 Onut 수량 (Onut의 최소 단위 wei 기준)
     */
    function sell(uint256 amount) external nonReentrant returns (bool) {
        require(act >= 3, "cant sell");
        require(amount > 0, "min amount");

        uint256 gross = (amount * price) / onutUnit;
        require(gross > 0, "gross too small");

        uint256 fee = (gross * uint256(rate)) / 100;
        uint256 recvPay = gross - fee;

        // 실제 출금될 금액(recvPay) 기준으로 잔고 확인
        require(usdtBalance() >= recvPay, "usdt low");
        require(Onut.allowance(msg.sender, address(this)) >= amount, "allowance low");

        Onut.safeTransferFrom(msg.sender, address(this), amount);
        usdt.safeTransfer(msg.sender, recvPay);

        totalfee += fee; // 누락되어 있던 누적 수수료 기록 추가
        _reduceQtyOnSell(msg.sender, amount, recvPay);

        emit Sold(msg.sender, amount, recvPay, fee);

        priceUp();
        return true;
    }

    /* ===================== Stake / Withdraw ===================== */

    function stake(uint256 amount) external nonReentrant returns (bool) {
        require(amount > 0, "min amount");
        require(Onut.allowance(msg.sender, address(this)) >= amount, "allowance low");

        Onut.safeTransferFrom(msg.sender, address(this), amount);

        UserInfo storage u = userInfo[msg.sender];
        u.depo += amount;
        u.stakingTime = block.timestamp;
        totalStaked += amount;

        if (u.lastClaim == 0) u.lastClaim = block.timestamp;

        emit Staked(msg.sender, amount);
        return true;
    }

    function withdraw() external nonReentrant returns (bool) {
        UserInfo storage u = userInfo[msg.sender];
        uint256 amount = u.depo;

        require(amount > 0, "no staking");
        require(block.timestamp >= u.stakingTime + STAKE_LOCK, "locked");
        require(totalStaked >= amount, "stake accounting");

        u.depo = 0;
        totalStaked -= amount;

        Onut.safeTransfer(msg.sender, amount);

        emit Withdrawn(msg.sender, amount);
        return true;
    }

    /* ===================== Dividend ===================== */

    function pendingDividend(address who) public view returns (uint256) {
        UserInfo storage u = userInfo[who];
        if (u.depo == 0) return 0;

        uint256 es = effectiveStaked();
        if (es == 0) return 0;

        uint256 d = divisor;
        if (d == 0) return 0;

        // 정밀도 손실(0으로 절삭) 방지를 위해 곱셈을 먼저 수행
        return (u.depo * usdtBalance()) / (es * d);
    }

    function claimDividend() external nonReentrant returns (bool) {
        require(act >= 2, "no dividend");

        UserInfo storage u = userInfo[msg.sender];
        require(u.depo > 0, "no staking");
        require(block.timestamp >= u.lastClaim + DIV_INTERVAL, "not time");

        uint256 pay = pendingDividend(msg.sender);
        require(pay > 0, "zero");
        require(usdtBalance() >= pay, "usdt low");

        u.lastClaim = block.timestamp;
        u.totalAllow += pay;

        usdt.safeTransfer(msg.sender, pay);

        emit DividendClaimed(msg.sender, pay);

        priceUp();
        return true;
    }

    /* ===================== Admin ===================== */

    function setAct(uint8 a) external onlyAdmin {
        require(a <= 3, "invalid act");
        act = a;
    }

    function rateup(uint8 _rate) external onlyAdmin {
        require(_rate <= 50, "rate too high"); // 악의적 100% 수수료 방지 상한선
        rate = _rate;
    }

    function setDivisor(uint256 d) external onlyAdmin {
        require(d > 0, "div 0");
        divisor = d;
    }

    function setAutoStakeBps(uint16 nextBps) external onlyAdmin {
        require(nextBps <= 10000, "bps");
        uint16 prev = autoStakeBps;
        autoStakeBps = nextBps;
        emit AutoStakeBpsChanged(prev, nextBps);
    }

    // 2단계 관리자 권한 이전 (오타로 인한 영구 잠금 방지)
    function transferAdmin(address next) external onlyAdmin {
        require(next != address(0), "zero");
        pendingAdmin = next;
        emit AdminTransferStarted(admin, next);
    }

    function acceptAdmin() external {
        require(msg.sender == pendingAdmin, "not pending admin");
        emit AdminTransferred(admin, pendingAdmin);
        admin = pendingAdmin;
        pendingAdmin = address(0);
    }
}