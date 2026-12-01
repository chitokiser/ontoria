# ONETORIA P ↔ USDT Smart Contract (opBNB · 3-of-5 Multi-Sig)

`OnetoriaPUsdtVault.sol`는 **opBNB** 네트워크에서 ONETORIA `P ↔ USDT` 교환과 **5명 중 3명(3-of-5) 다중서명 금고 출금**을 안전하게 처리하는 스마트 컨트랙트입니다.

## 핵심 기능 및 보안 설계

1. **3-of-5 다중서명 금고 인출 (Multi-Sig)**
   - 최초 배포 시 지정한 **5명의 가디언(`guardians[0..4]`)** 중 **최소 3명이 찬성(`approveProposal`)**해야만 컨트랙트 자금(USDT / BNB) 인출, `voucherSigner` 교체, `admin` 교체, 가디언 교체가 실행됩니다.
   - 운영 관리자(`admin`) 단독으로는 컨트랙트 자금을 절대 인출할 수 없습니다.
2. **유저 P 삭감 → USDT 인출 (가스비 유저 부담)**
   - 유저가 ONETORIA 마이페이지에서 `P`를 삭감/잠금(`exchange_orders`)하면 백엔드 서명자(`voucherSigner`)가 **1회용 EIP-712 출금 바우처**를 발급합니다.
   - 유저가 본인 지갑으로 opBNB에서 직접 `claimWithdrawal(...)`을 호출하므로 **opBNB 가스비는 유저가 직접 부담**합니다.
3. **관리자 설정 가능 항목 (`updateLimits`)**
   - `userDailyLimitUsdt`: **유저 1일 최대 인출 가능 금액** (UTC 자정 기준 자동 초기화)
   - `globalDailyLimitUsdt`: 컨트랙트 전체 1일 최대 인출 한도 (서킷 브레이커)
   - `minWithdrawalUsdt` / `maxWithdrawalUsdt`: 1회 최소·최대 인출 한도
   - `feeBps`: 선택적 플랫폼 수수료 (최대 `500 bps = 5%` 하드 상한)
   - `setBlacklist`: 악성 지갑 차단 / 해제
   - `pause()` / `unpause()`: 긴급 정지 (관리자 또는 가디언 5명 중 누구든 즉시 정지 가능)
4. **보안 방어 요소**
   - Solidity `0.8.24` + OpenZeppelin v5 (`ReentrancyGuard`, `Pausable`, `SafeERC20`, `EIP712`, `ECDSA`)
   - **리플레이 공격 차단**: `usedOrders[orderId]` + 유저별 `nonces[user]` + `deadline` 만료시간 + opBNB `chainId(204)` 바인딩
   - **양방향 교환 지원**: `depositUsdtForP(usdtAmount, onetoriaUserId)`로 USDT → P 입금 이벤트 지원

---

## 설치 · 테스트 · opBNB 배포

```powershell
cd "G:\내 드라이브\project\onetoria\contracts"
npm install
npm test

# .env 파일 생성 (.env.example 복사 후 개인키 & 가디언 5명 주소 입력)
copy .env.example .env

# opBNB 테스트넷 배포 (Chain ID: 5611)
npm run deploy:testnet

# opBNB 메인넷 배포 (Chain ID: 204 · 공식 USDT: 0x9e5AAC1Ba1a2e6aEd6b32689DFcF62A509Ca96f3)
npm run deploy:mainnet
```

## ONUT Token and Staking Bank

`Onut.sol` mints a fixed supply of 100,000,000 whole ONUT to the deploying wallet. `OnutBank.sol` provides ONUT buy/sell, configurable staking lock and base price, public staking records, and weekly USDT dividends allocated in proportion to active stake.

The bank deploys with buying, selling, and dividend distribution enabled, but it is not funded by the deployment script. Before enabling real trading or dividends, the admin must transfer ONUT inventory to the bank and approve/fund its trading and dividend USDT reserves separately. Dividend distributions are weekly admin-triggered transactions; they are not automatic. `ONUT_MIN_STAKING_PERIOD_SECONDS` defaults to 120 days.

```powershell
# opBNB testnet (Chain ID: 5611)
npm run deploy:onut:testnet

# opBNB mainnet (Chain ID: 204)
npm run deploy:onut:mainnet
```

The script deploys the ONUT token first and then the bank, using `USDT_ADDRESS` (or the configured opBNB USDT default). It does not move tokens or USDT into the bank.
