# ONETORIA ONUT 참여자 백서

**버전:** 0.1  
**작성 기준:** 2026-12-02 (UTC+7)  
**네트워크:** opBNB Mainnet (Chain ID 204)

1. 개요ONETORIA는 게임 플레이, 사용자 주도 대회, 플랫폼 경제 및 커뮤니티 활동을 유기적으로 연결하는 멀티게임 플랫폼입니다.플랫폼 내 인게임 재화인 GP, P(Point)와 별도로 발행된 온체인 토큰 ONUT은 현재 ONUTBank.sol 컨트랙트를 통해 기준 가격 기반의 매매, 스테이킹 및 조건부 USDT 배당 기능을 지원합니다.   
2. 토큰 배분 및 핵심 컨트랙트 구조ONUTToken.sol에서 최초 발행된 100,000,000 ONUT(소수점 0)은 생태계 초기 운영 및 유동성 공급을 위해 다음과 같이 배분되어 각 스마트 컨트랙트와 연동됩니다.   
구분 / 컨트랙트명초기 배분 및 주요 역할ONUTToken.sol• 총 발행량: 100,000,000 ONUT (Decimals: 0)• 초기 발행 물량을 ONUTBank.sol(90%)과 거버넌스(10%)로 분배 || ONUTBank.sol | • 초기 배분: 90,000,000 ONUT (9천만 개 입금)• 유저 대상 USDT ↔ ONUT 기준가 매매 및 스테이킹·배당 기능 수행 || 거버넌스 (Governance) | • 초기 배분: 10,000,000 ONUT (1천만 개 입금)• Bank 및 Vault와 연동하여 유동성 확보, DEX(PancakeSwap) 유동성 공급 및 바이백 수행 || USDT Vault.sol | • 유저의 플랫폼 재화 충전 및 환전(USDT ↔ Point) 자금 보관• 거버넌스 의결에 따라 생태계 유동성 및 바이백 재원으로 활용 |
| ONUTBurn.sol | • 유저가 아이템 구매 및 게임 대회 개설 시 소모한 ONUT을 영구 소각하여 토큰 희소성 유지 |   
3. ONUT 참여 전 핵심 유의사항기준 가격 안내: ONUTBank.sol의 매수·매도 가격은 관리자가 설정한 기준값이며, 외부 시장 거래가나 원금 상환을 보장하지 않습니다.스테이킹 및 배당: 스테이킹 컨트랙트에는 최소 잠금(Lock-up) 기간이 적용됩니다. USDT 배당 청구 기능을 제공하나, 배당 지급은 자동화되어 있지 않으며 수익이 확정·보장되지 않습니다.웹사이트 지원 기능: 공식 웹사이트를 통해 스테이킹 현황 조회는 물론, 스테이킹·출금·배당 청구 트랜잭션을 직접 실행할 수 있습니다.
토큰의 권리 및 유틸리티: ONUT은 프로젝트 지분적 성격을 지니며, 향후 의결권, 배당권, 희귀 아이템 구매권, 게임 대회 개설 권한 등으로 활용됩니다. 
4. DEX(PancakeSwap V2) 상장 및 유동성 로드맵① 1차 상장 조건 및 초기 유동성 공급상장 트리거: ONUTBank.sol 컨트랙트의 잔고가 10,000 USDT를 초과하면 PancakeSwap(V2) 상장을 진행합니다.자금 확보 및 풀 생성: 거버넌스가 보유 물량 중 일부를 ONUTBank.sol에 매도하고 USDT Vault.sol에서 USDT를 인출하여 필요한 유동성 자금을 확보합니다. 확보된 USDT와 ONUT을 유동성 풀(LP) 페어로 공급하여 상장합니다.최초 상장 예상 가격: 1 ONUT = 0.01 USDT② 상장 후 ONUT Bank 운영 변경PancakeSwap 상장 직후 ONUTBank.sol을 통한 일반 유저의 매수·매도 거래는 중지되며, 기존 스테이킹 참여자를 위한 배당 기능만 유지됩니다.③ 상장 이후 지속적 유동성 공급 및 소각 체계USDT 
Vault.sol 자금 활용: 거버넌스는 DAO 의결을 거쳐 구체적인 인출 금액을 확정한 뒤, 초기 상장과 동일한 방식으로 PancakeSwap 유동성 공급에 순차적으로 투입합니다.플랫폼 실사용 ONUT 소각 (ONUTBurn.sol): 게임 대회 개설, 아이템 구매 등 플랫폼 내 서비스 이용 과정에서 유저가 소모한 ONUT은 ONUTBurn.sol 컨트랙트로 전송되어 전량 소각됨으로써 토큰의 지속적인 희소성을 보장합니다.   
지속적 유동성 결합: 거버넌스는 ONUTBank.sol에서 확보한 ONUT과 USDT Vault.sol의 USDT를 결합하여 PancakeSwap 유동성을 지속적으로 공급합니다.   
④ 바이백(Buyback) 자동화거버넌스는 ONUTBank.sol과 USDT Vault.sol에 확보된 자금을 기반으로 자동 매수(Buyback) 시스템을 구축하여 시장 가격 방어 및 생태계 유동성 안정화에 적극 참여합니다.


## 2. 플랫폼 경제와 ONUT의 관계



## 3. ONUT 토큰



## 4. ONUT Bank 매수·매도

Bank는 AMM이나 가격 오라클이 아닙니다. 생태계 초기에 계약의 `BASE_PRICE`로 거래하며, 이 가격은 관리자가 변경할 수 있습니다.

- **매수:** 구매자가 USDT 사용 승인을 한 뒤, Bank의 판매 가능 ONUT 재고 한도 내에서 매수합니다.
- **매도:** 판매자가 ONUT 사용 승인을 한 뒤, 설정된 수수료를 제외한 USDT를 받습니다. 거래 가능 USDT가 부족하면 매도 트랜잭션은 처리되지 않습니다.
- **수수료:** 작성 기준일 현재 3%입니다. 컨트랙트 관리자 설정으로 변경될 수 있습니다.
- **유동성:** 배당풀과 미청구 배당으로 보호되는 금액은 거래 유동성에서 제외됩니다. 배당용 USDT와 매매용 USDT는 구분해서 확인해야 합니다.



## 5. 스테이킹과 USDT 배당

### 컨트랙트에 구현된 규칙

`OnutBank.sol`은 다음 기능을 제공합니다.

1. 사용자는 ONUT을 컨트랙트에 예치해 스테이킹합니다. 예치 전 ONUT 사용 승인이 필요합니다.
2. 스테이킹 수량은 지갑별로 기록되며, 작성 기준일 현재 최소 잠금 기간은 **120일**입니다.
3. 잠금 기간이 끝나면 컨트랙트의 `withdraw()`로 스테이킹 수량 전부를 출금할 수 있습니다. 부분 출금 기능은 없습니다.
4. 추가 예치 시 기존 스테이킹 수량과 합산되며, 잠금 시작 시각이 갱신됩니다. 따라서 **추가 예치는 기존 잔액을 포함한 전체 포지션의 잠금 기간을 다시 시작시킵니다.**
5. 관리자가 USDT를 배당풀에 넣고, 마지막 분배 이후 최소 7일이 지난 뒤 분배 트랜잭션을 실행해야 배당이 기록됩니다.
6. 분배된 배당은 해당 시점의 활성 스테이킹량에 비례해 계산되며, 사용자가 `claimDividend()`를 실행해 청구해야 합니다.

배당은 플랫폼 매출이나 고정 이율에 대한 약속이 아닙니다. 배당풀에 USDT가 공급되지 않거나 분배가 실행되지 않으면 받을 배당이 없습니다. 스테이킹 보상률·연환산 수익률(APY)은 정해져 있지 않습니다.


## 6. 거버넌스와 스테이킹 혜택
스테이킹하면 누구나 DAO 투표에 참여 할 수 있습니다. 스테이킹한 ONUT만큼 의결에 차여할 수 있고 스테이킹 총량의 50%찬성일때 안건이 통과 됩니다.
안건상정 자격: 전체스테이킹의 1% 이상 
의결:스테이킹 기간이 남아 있으면 누구나
의결사항 시행 : 거버넌스(멀티시그)


## 7. MMO 희귀 아이템 구매와 ONUT 소각 계획 (제안)


## 8. 관리자 설정과 참여자 유의사항

컨트랙트 소스상 관리자 권한은 거래 활성화 상태, 기준 가격, 최소 스테이킹 기간, 
## 9. 컨트랙트와 검증 링크

| 항목 | 주소 / 링크 |
| --- | --- |
| 네트워크 | opBNB Mainnet · Chain ID `204` (`0xcc`) |
| ONUT Token | [`0x35F5…e07B` · opBNBScan 코드](https://opbnbscan.com/address/0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B#code) |
| ONUT Bank | [`0x81A0…bB02` · opBNBScan 코드](https://opbnbscan.com/address/0x81A0C88bDA7644138C1D84Ca9F2648364220bB02#code) |
| opBNB USDT | [`0x9e5A…96f3` · opBNBScan](https://opbnbscan.com/address/0x9e5AAC1Ba1a2e6aEd6b32689DFcF62A509Ca96f3) |
| ONUT 소스 | [GitHub · `contracts/Onut.sol`](https://github.com/chitokiser/ontoria/blob/main/contracts/Onut.sol) |
| ONUT Bank 소스 | [GitHub · `contracts/OnutBank.sol`](https://github.com/chitokiser/ontoria/blob/main/contracts/OnutBank.sol) |
| 플랫폼의 ONUT Bank 화면 | [onetoria.netlify.app/#onut-bank](https://onetoria.netlify.app/#onut-bank) |

컨트랙트와 잔고는 직접 탐색기에서 확인할 수 있습니다. 공개 소스나 AI 분석은 참고 자료이며, 실제 거래 전에는 배포 주소가 일치하는지 확인하고 스스로 위험을 검토하세요.
