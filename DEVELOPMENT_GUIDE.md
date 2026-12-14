# ONETORIA 개발 가이드 (Development Guide)

> **경로 변경 안내 (2026.11.29)**  
> Google Drive 상위 폴더명이 `G:\내 드라이브\공유문서` → **`G:\내 드라이브\project`**로 변경되었습니다.  
> 모든 로컬 개발·Git 작업·스크립트 실행 시 반드시 아래 최신 경로를 사용하세요.

---

## 1. 로컬 프로젝트 경로

| 구분 | 현재 경로 | 비고 |
| --- | --- | --- |
| **ONETORIA 웹/DAO 프로젝트** | `G:\내 드라이브\project\onetoria` | 구 `G:\내 드라이브\공유문서\onetoria`에서 변경 |

---

## 2. 인프라 & 배포 정보

- **GitHub 저장소**: `https://github.com/chitokiser/ontoria.git` (기본 브랜치: `main`)
- **Netlify 운영 URL**: `https://onetoria.netlify.app/` (`main` 브랜치 푸시 시 자동 배포)
- **주요 라우트 (`netlify.toml`)**: `/`, `/games`, `/tournaments`, `/mypage`, `/admin`
- **Supabase 프로젝트**: `onetoria` (Project Ref: `uxnrwmaxkatdfpxloirq`, Region: `ap-southeast-1`)
  - URL: `https://uxnrwmaxkatdfpxloirq.supabase.co`
  - 클라이언트 설정 파일: `assets/js/supabase-config.js`
- **Google OAuth**: Google Cloud 프로젝트 `aim119` (`ONETORIA Web`)
  - Redirect URL: `https://onetoria.netlify.app/**`
- **운영자 / 기본 추천인**:
  - 운영자(Admin): `daguri75@gmail.com`
  - 기본 자동 추천인: `bestwinner167@gmail.com`

- **Google Search Console**: `https://onetoria.netlify.app/` (URL 접두어 속성, 운영자 계정 daguri75@gmail.com)
  - 소유권 확인 파일 `googled28314da59a433c9.html`(루트)과 `index.html`의 `google-site-verification` 메타 태그는 **절대 삭제 금지** (지우면 확인이 풀림)
  - 사이트맵 `sitemap.xml` 제출 완료 — 새 페이지를 추가하면 sitemap.xml에 `<url>`을 추가하고 `lastmod`를 갱신

> **보안 주의**: `SUPABASE_SERVICE_ROLE_KEY`, OAuth Client Secret, DB 비밀번호, `.env` 파일은 절대 Git에 커밋하지 않습니다 (`.gitignore` 제외 대상).

---

## 2.5. 버전 관리 정책 (웹 vs. 마이월드 분리 관리 — 모든 개발자 필수 준수)

ONETORIA는 **웹 플랫폼(Web)**과 **마이월드 게임(My World)**의 릴리스 주기가 다르므로, **두 버전을 반드시 별도로 관리**합니다.

| 구분 | 버전 체계 | 기준 시작 버전 | 증가 규칙 | 적용 범위 |
| --- | --- | --- | --- | --- |
| **ONETORIA 웹 (Web)** | `v0.05` ~ | **`v0.05`** (2026-12-13부터 분리 관리 · 현재 **`v0.11`**) | 웹 배포마다 `+0.01` 증가 (`v0.05` → `v0.06` → …) | `index.html`, `mypage.html`, `games.html`, `shop.html`, `tournaments.html`, `admin.html`, `assets/js/*` (`myworld/` 제외), `netlify/functions/*` |
| **마이월드 (My World)** | `v0.101` ~ | `v0.101` (현재 **`v0.414`**) | 게임 배포마다 `+0.001` 증가 (`v0.414` → `v0.415` → …) | `games/worldmap.html`, `assets/js/myworld/*`, `supabase/myworld_renewal.sql` |

### 웹 버전 관리 필수 규칙 (모든 개발자·AI 에이전트 필독)
1. **버전 분리 준수**: 웹 수정 시 마이월드 게임 버전(`v0.4xx`)을 절대 사용하지 말고, 반드시 **웹 전용 버전(`v0.05`부터 `+0.01` 단위)**을 올립니다.
2. **탑 메뉴 왼쪽 버전 표시 (`assets/js/app-shell.js` 중앙 관리)**:
   - 모든 웹 페이지의 **탑 메뉴 왼쪽(`ONETORIA` 로고 옆 `.web-ver-pill`)**에 현재 웹 버전을 표시합니다.
   - `assets/js/app-shell.js` 상단의 `const WEB_VERSION = "v0.xx"` (`window.ONETORIA_WEB_VERSION`)를 올리면 `app-shell.js`가 로드되는 모든 웹 페이지(`index.html`, `mypage.html`, `games.html`, `shop.html`, `tournaments.html`, `myworld.html`, `admin.html`)의 상단 좌측 배지가 자동 동기화됩니다.
   - 초기 렌더링 깜빡임 방지를 위해 `index.html`, `mypage.html`의 정적 `#webVersionTag` 텍스트도 동일 버전으로 함께 갱신합니다.
   - 새 웹 HTML 페이지를 추가할 때는 반드시 `<script src="./assets/js/app-shell.js?v=0.xx" defer></script>`를 포함해 버전 배지가 노출되도록 합니다.
3. **캐시 버스터 및 커밋 메시지 통일**:
   - 수정한 웹 스크립트/스타일의 쿼리 파라미터를 현재 웹 버전으로 맞춥니다 (예: `assets/js/web-tutorial.js?v=0.11`, `assets/js/app-shell.js?v=0.11`).
   - Git 커밋 메시지에 웹 버전을 명시합니다 (예: `web v0.11: ...`, 마이월드는 `myworld v0.414: ...`).
4. **변경 이력 기록**: 웹 버전을 올릴 때마다 아래 **웹 버전 변경 이력** 표에 날짜, 버전, 주요 변경 요약, 관련 파일을 1줄 추가합니다.

### 웹 버전 변경 이력 (Web Changelog)

| 날짜 | 웹 버전 | 주요 변경 요약 | 관련 파일 |
| --- | --- | --- | --- |
| 2026-12-13 | `v0.05` | 웹 버전 별도 관리 시작(`v0.05`~), 웹3 지갑 없이 회원가입·게임 가능 안내 추가, 마이페이지 마정석→ONUT 포인트(1:1·게임종료 필수)→ONUT 토큰(수수료 3%·게임중 가능) 2단계 안전 교환 도입 | `index.html`, `mypage.html`, `assets/js/onut-stone-bridge.js`, `netlify/functions/sign-onut-stone-voucher.mjs`, `netlify/functions/cancel-onut-stone-order.mjs`, `DEVELOPMENT_GUIDE.md` |
| 2026-12-13 | `v0.06` | 마이페이지 마정석/ONUT 포인트 잔액 즉시 병렬 로딩 및 세션 복구 자동 갱신 (`onAuthStateChange`), 마이월드(`v0.366`) 인게임 드롭 마정석 서버 동기화 RPC(`myworld_earn_magic_stone`) 연동 | `assets/js/onut-stone-bridge.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `mypage.html`, `index.html` |
| 2026-12-14 | `v0.07` | 인터랙티브 웹 튜토리얼(웹3 지갑 설치·opBNB 연결·양방향 브리지·스테이킹·DAO·커뮤니티) 추가, 양방향 2단계 안전 브리지(`ONUT→마정석 포인트→마정석` RPC 및 UI) 완성 | `assets/js/web-tutorial.js`, `assets/js/onut-stone-bridge.js`, `netlify/functions/verify-onut-stone-buy.mjs`, `mypage.html`, `index.html` |
| 2026-12-14 | `v0.08` | 웹 중앙 버전 관리(`app-shell.js` `WEB_VERSION`) 도입 및 전 웹 페이지 탑 메뉴 왼쪽(`ONETORIA` 옆) 버전 배지 자동 표시 | `assets/js/app-shell.js`, `index.html`, `mypage.html` |
| 2026-12-14 | `v0.09` | 관리자 페이지 `admin_list_users` RPC에 `myworld_players` 조인 추가(영지골드·캐릭골드·마정석·마정석 포인트·MW 레벨·보유 영지 수 표시 복구) 및 관리자 페이지 버전 배지 연동 | `admin.html`, `assets/js/app-shell.js`, `index.html`, `mypage.html` |
| 2026-12-14 | `v0.10` | ONUT 토큰(`0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B`) 지갑 1클릭 추가(`wallet_watchAsset`) 미션을 시작 가이드·웹 튜토리얼·마이페이지 지갑 카드에 추가 | `assets/js/missions.js`, `assets/js/web-tutorial.js`, `mypage.html`, `index.html`, `admin.html`, `assets/js/app-shell.js` |
| 2026-12-14 | `v0.11` | 지갑 연결·opBNB 전환·ONUT 토큰 추가·양방향 브리지 전 과정의 단계별 상태 및 성공/취소/오류 결과를 색상별 결과 박스 + 하단 토스트로 명확히 안내 | `assets/js/web-tutorial.js`, `assets/js/missions.js`, `assets/js/onut-stone-bridge.js`, `assets/js/app-shell.js`, `index.html`, `mypage.html`, `admin.html` |

---

## 3. Supabase SQL 스키마 적용 순서

Supabase SQL Editor에서 아래 순서대로 실행합니다.

1. `supabase/schema.sql` — 기본 테이블, RLS, 게임/DAO 시드
2. `supabase/game_service.sql` — 게임 점수 저장(`onetoria_game_scores`) 및 랭킹 RPC
3. `supabase/referral_mypage.sql` — 추천인 코드/가입 확정/마이페이지 RPC
4. `supabase/economy_v1.sql` — ONETORIA Economy & DAO v1.0 원장, 교환, 대회, 잭팟, DAO 투표, 관리자 RPC
5. ~~`supabase/rate_update_1000p.sql`~~ — **폐기 (정책 21)**. P 관련 SQL(`economy_v1.sql`의 P 부분, `rate_update_1000p.sql`, `p_to_gp_exchange.sql`, `onchain_usdt_p_bridge.sql`, `apply_2026-11-30_bridge_p2gp.sql`)은 다시 실행하지 마세요. 실행하면 삭제한 P 함수가 되살아납니다.
6. `supabase/daily_missions_push.sql` — 일일 미션(보상 GP·EXP) + 웹 푸시 구독 테이블
7. `supabase/myworld_renewal.sql` — 마이월드(My World) Zoom-15 영지, 시설, 돈나무 전역 순번, OpenMMO RPG 프로필 테이블 및 RPC
8. **`supabase/p_policy_shutdown_2026_12_09.sql` — 정책 21: P 완전 폐쇄 + 금고 USDT → GP 충전 전용 (가장 마지막에 실행)**

> **마이월드(My World) 문서화 필수 규칙:** `games/worldmap.html`, `assets/js/myworld/*`, `supabase/myworld_renewal.sql`의 개발 기획·정책·밸런스를 변경할 때는 누락 방지를 위해 반드시 [`docs/MYWORLD_DEV_GUIDE.md`](./docs/MYWORLD_DEV_GUIDE.md)의 해당 섹션과 **변경 이력(Changelog)**을 함께 업데이트해야 합니다.

---

## 4. ONETORIA Game Economy & DAO 핵심 정책

> ### 🚫 정책 21 — P 정책 폐쇄 (2026-12-09 · 적용자: Claude) — 모든 개발자 필독
> - **P(교환 포인트)는 완전히 삭제되었습니다.** GP → P → USDT 환전, P → GP 전환, P → USDT 출금 기능·DB(함수·테이블·컬럼)를 모두 제거했습니다. 기존 유저의 P 잔액은 운영 결정에 따라 소멸했습니다.
> - **금고(opBNB Vault `0x50b1…e54A`)는 USDT → GP 단방향 충전 전용**입니다. GP → USDT 출금은 존재하지 않습니다. 새 출금 경로를 만들지 마세요.
>   - 충전 비율: `usdt_to_gp_rate` (기본 `1 USDT = 1,000,000 GP`, 관리자 페이지에서 조정)
>   - 충전 EXP: `usdt_deposit_exp_rate` (기본 `1 USDT = 100 EXP`) · 일일 상한 `daily_deposit_exp_cap` (기본 2,000 EXP)
>   - 처리 경로: 마이페이지 `#usdtDepositCard` → 컨트랙트 `depositUsdtForP`(배포된 함수명 그대로) → Netlify `verify-usdt-deposit` → RPC `credit_usdt_deposit_to_gp` (service_role 전용)
>   - 출금 바우처 함수 `sign-withdrawal-voucher` · `confirm-withdrawal-claim` 은 삭제됨 (바우처 유효기간 15분이므로 기존 미수령 바우처도 자동 만료)
> - **마이월드 연동**: 골드 ↔ GP 1:1 (`myworld_exchange_gold_to_gp` / `myworld_exchange_gp_to_gold`), 💎 마정석 ↔ ONUT 1:1 (`onut_magic_stone_bridge.sql`, 마정석 → ONUT 수수료 3%)
> - 일일 미션 `EXCHANGE`는 "마이월드 골드 ↔ GP 전환 1회"로 바뀌었습니다 (코드명은 호환 위해 유지).
> - DB 적용: `supabase/p_policy_shutdown_2026_12_09.sql` (한 트랜잭션 · 재실행 안전)

- **통합 경제 흐름**: `게임 참여 → GP 획득 → EXP 레벨 성장 → 게임·대회·마이월드 / DAO 참여` · `USDT → (금고) → GP` 단방향
- **초기 가입 보상**: `Lv.1`, `5,000 GP`, `0 EXP`
- **USDT → GP 충전 (금고)**: `1 USDT = 1,000,000 GP + 100 EXP` (`usdt_to_gp_rate`, `usdt_deposit_exp_rate`)
- **GP → USDT 출금**: 없음
- **레벨업 필요 EXP**: `EXP_required = 2^Level * 10,000` (초과분 이월)
- **EXP 획득**: 신규 추천 `5,000 EXP`, 게임 참여 `입장료(GP) * (Level / 2000)`
- **유저 주도 게임 대회**:
  - 최소 예치금: `1,000,000 GP`, 참가비: `총상금 / 1000`
  - 참가비 배분: 개설자 수익 `70%` / 잭팟 적립 `30%`
  - 주말 랭킹 상금 배분 (매주 일요일 24:00 마감): 상위 10명 `74%` / 잭팟 `26%`
- **DAO 참여 자격**: `Lv.5` 이상 (네트워크: `opBNB Chain`)

---

## 5. 게임 등록 및 서비스 품질 원칙

> **핵심 원칙: 어설픈 게임은 서비스하지 않는다.**

- **완성도 기준**: 검증된 실제 그래픽·사운드 에셋과 안정적인 게임플레이가 보장되는 게임만 ONETORIA에 등록·서비스한다.
- **에셋 없는 모방/임시 제작 금지**: 외부 저장소에 실제 게임 데이터(스프라이트·3D 모델·오디오 등)가 포함되어 있지 않거나 웹 구동이 불가능한 경우, 퀄리티가 떨어지는 어설픈 대체작·프로토타입을 임의로 만들어 올리지 않는다.
- **배포 전 필수 검증**: 조작감, 라운드/스테이지 진행, 충돌 판정, 모바일·PC 반응형 조작, ONETORIA SDK(GP 보상·랭킹·대회) 연동을 확인한 뒤에만 배포한다.

---

## 6. 로컬 개발 & Git 배포 명령어 (PowerShell)

```powershell
# 1) 새 프로젝트 경로로 이동
cd "G:\내 드라이브\project\onetoria"

# 2) 변경사항 확인 및 GitHub 푸시 (Netlify 자동 배포)
git status
git add .
git commit -m "docs: update guide"
git push origin main
```

### 로컬 정적 서버 미리보기 (ES Module MIME 지원)
Windows 기본 Python `http.server`는 `.js` MIME 타입 이슈가 있을 수 있으므로 Node.js 서버 실행을 권장합니다.

```powershell
cd "G:\내 드라이브\project\onetoria"
npx serve -l 8766 .
```

## 7. PWA 설치 · 일일 미션 · 웹 푸시

- **PWA**: `manifest.webmanifest`, `sw.js`(서비스워커), `offline.html`, `assets/icons/*`, `assets/js/pwa.js` (모든 페이지 하단에서 로드)
  - 안드로이드·PC(Chrome/Edge): 설치 배너/버튼 → 브라우저 설치 창
  - iPhone(Safari): 공유 → 홈 화면에 추가 안내 시트 (iOS 웹 푸시는 홈 화면 설치 후에만 동작, iOS 16.4+)
- **일일 미션**: `assets/js/missions.js` → 메인 `#start-guide`(6단계 시작 가이드 + 오늘의 미션), 마이페이지 `#dailyMissionCard`
  - 보상 수치: `economy_settings` 의 `mission_*` 키 (관리자 페이지 설정에서 조정, `mission_enabled = 0` 이면 보상 중지)
- **웹 푸시 (Netlify Functions)**: `push-config`, `push-subscribe`, `daily-mission-push`(예약: 매일 09:05 · 20:05 UTC+7)
  - Netlify 환경변수 (Site configuration → Environment variables):
    - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` — `npx web-push generate-vapid-keys` 로 1회 생성
    - `VAPID_SUBJECT` — `mailto:운영자메일` (선택, 미설정 시 사이트 URL)
    - `SUPABASE_SERVICE_ROLE_KEY` — 금고 충전 검증 함수(`verify-usdt-deposit`)와 동일
  - 테스트: 마이페이지에서 "🔔 미션 알림 켜기" → 즉시 확인 알림 수신 / Netlify 대시보드 Functions → `daily-mission-push` → Run now

---

## 8. 모바일 최적화 · 앱형 UI 원칙 (필수)

> **핵심 원칙: 모바일에서는 웹사이트가 아니라 "앱"처럼 보이고 동작해야 한다.**
> 새 페이지·섹션·기능을 추가할 때는 **반드시 휴대폰 폭(360·390·414px)에서 먼저 확인**한 뒤 배포한다.

### 8-1. 앱 셸 (모든 메인 페이지 공통)
- **하단 탭바**: `assets/js/app-shell.js` — 홈 · 게임 · 대회 · Bank · 마이 (≤900px에서만 표시)
  - 새 최상위 페이지를 만들면 `</body>` 앞에 `<script src="./assets/js/app-shell.js" defer></script>` 추가
  - 게임 플레이 화면(`/games/…`)에는 붙지 않음 (조작 방해 방지)
  - 홈에서는 ONUT Bank 섹션을 보는 동안 Bank 탭이 자동 활성화
- **viewport**: `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />` (노치·홈바 안전영역 사용)
- **상단 바**: 모바일에서는 로고 · 지갑 · 로그인 · 메뉴(☰)만. 페이지 이동 버튼은 하단 탭바가 담당하므로 상단에 추가하지 않는다.
- **하단 고정 요소**: 토스트·설치 배너·알림 등 화면 하단 고정 요소는 탭바 위로 올린다 (`body.has-tabbar` 기준, `env(safe-area-inset-bottom)` 포함).

### 8-1b. 모바일 지갑 연결 (WalletConnect / Reown AppKit)
- 휴대폰 일반 브라우저(크롬·사파리)에는 지갑 확장이 없으므로, `assets/js/wallet.js`가 **WalletConnect**로 설치된 지갑 앱(MetaMask·Trust·OKX·Bitget 등)과 연결한다.
- 설정: `wallet.js` 상단 `WALLETCONNECT_PROJECT_ID` — https://dashboard.reown.com 에서 만든 Project ID (공개 값, 비밀키 아님). Reown 대시보드 **Domain allowlist**에 `onetoria.netlify.app` 필수.
- Project ID가 비어 있으면 자동으로 "지갑 앱 안에서 열기" 딥링크 방식(MetaMask·Trust·OKX·Bitget·imToken)으로 동작.
- AppKit 번들은 `assets/js/vendor/appkit/`(자체 호스팅, 연결 버튼을 누를 때만 로드). 업데이트 시: `npm i @reown/appkit @reown/appkit-adapter-ethers ethers esbuild` 후 `export { createAppKit } from "@reown/appkit"; export { EthersAdapter } from "@reown/appkit-adapter-ethers"; export { opBNB } from "@reown/appkit/networks";` 를 esbuild로 `--bundle --format=esm --splitting --minify` 빌드해 폴더 통째로 교체.
- 지갑 앱 안 브라우저(인앱)에서 열린 경우에는 기존처럼 주입된 지갑으로 바로 연결된다.

### 8-2. 레이아웃 규칙
- **가로 스크롤 금지**: 어떤 화면 폭에서도 페이지가 좌우로 밀리면 안 된다.
  - 상단 메뉴는 1,280px 이하에서 햄버거(☰)로 전환, 1,600px 이하에서 보조 요소 숨김 — 메뉴 항목을 늘릴 때 이 기준을 다시 확인
  - `html, body { overflow-x: clip }` 적용됨 — 그래도 넘치는 요소는 원인을 고친다 (숨기기로 덮지 않기)
  - 표·코드 블록처럼 넓은 콘텐츠는 자체 `overflow-x: auto` 컨테이너 안에 둔다
- **긴 보조 콘텐츠는 접기**: 모바일에서 보조 정보(컨트랙트 목록, 코드 예제, 정책 표 등)가 길면 `app.js`의 `MOBILE_FOLDS` 목록에 `[선택자, 높이]`를 추가해 "더 보기"로 접는다. 신청 폼·결제·핵심 버튼은 접지 않는다.
- **FAQ 등 아코디언**: 모바일에서는 기본으로 모두 접힌 상태로 시작.
- **그리드**: 짧은 카드(지표·모듈)는 모바일에서도 2열, 긴 카드는 1열. 한 열에 카드 하나씩 길게 늘어놓지 않는다.
- **섹션 간격**: 모바일 섹션 상하 여백 44px (`section { padding: 44px 0 }`).

### 8-3. 터치 · 글자 기준
| 항목 | 기준 |
| --- | --- |
| 터치 영역 | 버튼·링크 높이 **최소 40px** (주요 버튼 44~46px) |
| 글자 크기 | 본문 15px 이상, 보조 라벨 **최소 11px** (0.72rem) |
| 숫자 입력 | `inputmode="numeric"` + 높이 46px, 글자 16px (iOS 확대 방지) |
| 눌림 피드백 | 터치 기기에서 버튼 `:active` 시 `scale(0.97)` |
| 탭 하이라이트 | `-webkit-tap-highlight-color: transparent` (파란 번쩍임 제거) |
| 앵커 이동 | `scroll-padding-top: 76px` (고정 상단 바에 제목 가려짐 방지) |
| 모션 | `prefers-reduced-motion` 존중 |

### 8-4. 배포 전 모바일 체크리스트
1. 360 · 390 · 414px에서 가로 스크롤 없음 (지갑 연결 + 로그인 상태 포함)
2. 상단 바가 한 줄, 하단 탭바가 콘텐츠·버튼을 가리지 않음
3. 11px 미만 글자, 40px 미만 터치 영역 없음
4. 새로 추가한 긴 블록은 접기 대상인지 판단
5. 태블릿(768·1024px)과 노트북(1280·1366·1440px)에서 상단 메뉴가 화면 안에 들어옴
6. Chrome DevTools → 기기 툴바에서 **iPhone 12 Pro(390px)** 등 휴대폰 프리셋으로 확인 ("반응형 2000px"처럼 넓은 폭은 데스크톱 화면임)

---

## 9. 마이월드(worldmap) OpenMMO 에셋 적용 (2026-12-03 · 적용자: Claude)

> 적용자: **Claude** (Anthropic AI) · 요청자: 프로젝트 운영자 · 대상 페이지: `games/worldmap.html`
> OpenMMO 에셋 출처: https://github.com/Julian-adv/OpenMMO (바이너리 에셋은 Hugging Face `jake-song-openmmo/onlinerpg-assets`, revision `782d1dbf`)


### 💰 시설 배치: 서버 확인 후 골드 차감 (v0.343 · 2026-12-10 · 적용자: Claude)
- 증상: 수도 영지에 금광을 지으면 골드만 빠지고 금광이 사라짐.
- 원인: v0.331 부터 서버 `myworld_sync_structure_state` 가 LIMIT·NOT_OWNER 로 거절하면 클라이언트가 시설을 로컬에서 지우는데, 골드는 이미 빠진 뒤였고 돌려주지 않았음. 수도는 첫 점령 때 서버(`myworld_conquer_territory`)와 클라이언트가 각자 starter 금광을 만들고(좌표 약 50m 차이), 서버 쪽 행은 내 소유라 화면 불러오기(`neq owner_id`)에서 빠져 안 보임 → 화면엔 금광 3개, 서버엔 4개 → 4번째 금광이 LIMIT 로 거절.
- 수정: `placeStructureAt` 이 골드를 빼기 전에 서버 저장을 먼저 기다림. 거절(LIMIT·NOT_OWNER·deleted, 또는 INSERT 트리거가 조용히 버려 id 가 null)이면 시설·골드·마정석·배당 풀을 원상복구하고 이유를 알려줌. LIMIT 이면 `loadServerStructuresOnTile()` 로 화면에 안 보이던 그 종류 시설을 불러와 실제 개수를 보여줌.
- 통신 오류로 확인을 못 하면 일단 배치하고 `pendingCostGp` 를 남겨 둠 → 나중 동기화에서 거절되면 그 금액을 환불.

### 🏝️ 육지 수도에 생기던 인공 섬·몬스터 겹침 (v0.343 · 2026-12-10 · 적용자: Claude)
- 원인: 접속 섬 판정이 `isPointInWater(..., 45)` — 수면 폴리곤 꼭짓점 45m 안이면 물로 봐서, 연못·호수 옆 육지에서 접속해도 반경 115m 인공 섬이 생기고 성이 섬으로 옮겨짐. 섬으로 끌어온 몬스터는 반지름 고정·각도 5개 자리에만 놓여 여러 마리가 겹침. `boot` 섬은 지워지지도 않았음.
- 수정: `tile-math.js` `isPointOnWaterSurface()` (닫힌 수면 폴리곤 내부 또는 강 중심선 선분 12m 안만 물) 로 판정. 접속 때 물 위가 아니면 예전 접속 섬을 치우고 성 좌표도 원래대로. 섬 위 몬스터·시설은 황금각 나선으로 흩뿌림. 물 위 몬스터를 육지로 옮길 때도 같은 격자점에 모이지 않게 주변으로 분산.

### 🧹 영지 시설 정상화 (v0.331 · 2026-12-09 · 적용자: Claude)
- 원인: 브라우저에 남은 시설이 `myworld_sync_structure_state` 로 다시 올라올 때 서버에서 못 찾으면 새로 INSERT → 같은 자리 중복·영지 한도 초과(금광 10개 등). INSERT 때 영지 소유·한도 검사 없음.
- 서버 `supabase/myworld_structures_normalize_20261209.sql`: 백업 테이블 → 같은 종류 4m 안 중복 정리 → 종류별 한도 초과 정리(금광은 매장량 많은 것 유지, 타워 합산 20) → 영지 밖·6m 안 겹침 재배치 → 동기화 RPC가 지워진 시설은 `deleted`, 남의 영지는 `NOT_OWNER`, 한도 초과는 `LIMIT` 로 거절 → INSERT 한도 트리거. 모두 `is_deleted` 소프트 삭제.
- 클라이언트 `normalizeMyStructures()`(접속 2.2초 뒤 1회): 같은 규칙으로 내 시설 정리·재배치 후 서버 동기화. 서버가 deleted/LIMIT/NOT_OWNER 를 돌려주면 로컬에서도 제거.

### 🐟⛵ 물가 생동감 (v0.330 · 2026-12-09 · 적용자: Claude)
- `assets/js/myworld/ambient-water.js` — 유저 반경 약 420m 강·운하·호수·바다에 물고기가 2.6~7초마다 튀어 오름(물보라·물방울), 650m 안 큰 물(강·운하·140m 이상 호수·바다)에 작은 배 최대 3척이 물길을 따라 지나감(`worldmap/boat` 4프레임).
- 물 판정은 캐시된 OSM 수역(`getCachedWaterPaths`, 주변 3×3 타일) + `getDepthAtPoint` — 육지 위에는 나오지 않음. 개울은 물고기만, 배 없음. 줌 15 미만·탭 숨김 시 멈춤. 순수 장식(판정·보상 없음).

### 👑 왕의 진상품 수레 레이드 (v0.310 · 2026-12-08 · 적용자: Claude)
- **v0.320 (2026-12-09) 행렬 길 고정 — 육조거리**: 매일 같은 길 🚩숭례문 → 세종대로(육조거리) → 서울시청 → 광화문 광장(세종대로 서쪽) → 광화문 → 흥례문 → 근정문 → 🏰경복궁 근정전 (약 2.1km, 검문소 = 시청 앞·광화문 광장). 1위 영주 본진으로 가던 방식 폐지.
  서버 `supabase/myworld_royal_convoy_yukjo.sql`(`rc_yukjo_route` 고정 좌표 · `rc_apply_route` · `rc_ensure` 교체, castle_tile = `gyeongbokgung`). 클라이언트는 castle.tile 로 "숭례문/경복궁" 표기.
- 1일 1회 협동 습격. 매일 **20:00 한국 시간(KST, v0.320부터 · 이전 20:00 UTC+7)** 출발 · 30분 전 공지 · 10분 전 검문소 2곳 공개 + 행렬 300m 안 참가 등록 + 참가자 1인 1개 바리케이드(경로 30m 이내, 8초 정차).
- 행렬: 마차(2,500,000) + 말 6(50,000, 1마리당 속도 −12%, 4마리 = 정지) + 창기병 4 · 도끼 광전사 4 · 궁수 4 · 성기사 4 + 호위대장(800,000, 마차 50% 이하 등장, 12초마다 2초 예고 반경 15m 6,000 광역). 시속 8km, 검문소 20초 정차, 출발 25분 뒤 시간 초과 = 실패.
- 역할: 돌격(공격력 3,000↑) · 방패(방어력 1,200↑) · 지원(사제·음유시인), Lv.10↑, 최소 3명 · 최대 30명, 등록 시점 공격력·방어력 고정. 즉시 부활 하루 1번(💎10), 두 번째 사망부터 관전.
- 서버 판정 `supabase/myworld_royal_convoy.sql`: `rc_traveled`(위치 = 출발 시각 + 경로 + 정차 + 말 사망 시각) · `myworld_royal_convoy_hit`(2.5초 묶음, 등록 공격력×8/초 상한, 행렬 120m 밖 무시) · `rc_settle`(행 잠금 1회 정산, 같은 IP 해시 다중 계정은 첫 계정만 보상) · `myworld_royal_convoy_claim`(골드는 서버 잔액, 💎·✨·🔱인장·EXP는 응답으로 지급).
- 보상: 마차를 때릴 때마다 금화 40~100이 길에 흩뿌려짐(0.9초 1번, 줍기, 1인 하루 40,000 한도 · 브라우저) · 정산 골드 없음 · 마차 파괴 시 💎 마정석 500개를 기여도(1% 이상) 비율로 분배(최대잉여법) · ✨ 1위 3% · 왕실 인장 전원 1(막타 +1, 7개 = 칭호 "진상품 약탈자" + 6두 마차 탈것 스킨) · EXP 최대 12,000. 실패 시 기여 1% 이상 2,000 골드 + EXP 최대 3,000.
- 왕성 = 영지 최다 영주의 수도(없으면 서울 시청 부근). 경로는 첫 브라우저가 OSRM 도로 경로를 받아 제출(먼저 온 1개 채택, 실패 시 직선).
- 브라우저 `assets/js/myworld/royal-convoy.js`: 유닛은 `state.monsters`에 `royalConvoy` 플래그로 들어가 기존 평타·스킬·추격 사용.
- v0.310 비주얼: 말은 원본 3D 모델을 Blender로 다시 렌더한 8방향(`events/royal_convoy/horse/`, 5방향 렌더 + 좌우 반전) × 질주 8프레임, 마차는 Blender로 만든 닫집 진상품 마차 8방향 × 바퀴 4프레임(`wagon/`). 대열 간격은 화면 픽셀(`SLOT_PX`)을 현재 줌의 m/px 로 환산해 길을 따라 배치. 기사 스프라이트 2배. 클릭이 겹친 기사에게 가지 않도록 마차 > 말 > 호위대장 > 경비병 순 z-order (내 캐릭터 900 이 항상 위).
- v0.310 전투: 한 유저를 동시에 노리는 경비병은 근접 3 + 궁수 2 (+호위대장), 피격 = max(공격×15%, 공격 − 등록 방어×65%). 두 번째 사망 후 관전 모드는 화면 중앙에 안내. 호위대장은 처음부터 행렬 옆에서 대기(마차 50% 이하에서 출전). 마차 피격 금화는 마차 뒤쪽 길 위에 2~3무더기.

### 🗳️ ONUT 스테이커 DAO 거버넌스 (index.html #dao · 2026-12-08 · 적용자: Claude)
- 규칙: **100,000 ONUT 이상 스테이킹한 지갑이 안건 발의**, 스테이킹한 지갑이 **찬성/반대** 투표. 투표권 = 스테이킹 수량(1 ONUT = 1표, ONUT decimals 0). 기간 7일, 찬성 > 반대면 가결. 지갑당 1표(변경 불가), 진행 중 안건은 지갑당 1개.
- 방식: Snapshot형 **지갑 서명(personal_sign) · 가스비 0**. `netlify/functions/dao-stake.mjs`가 서명 복원 → opBNB `OnutBank.stakingInfo(address)`를 공식 RPC로 조회 → Supabase에 service role로 기록.
- 이중 투표 방지: 안건 `created_at` **이전부터** 스테이킹 중인 지갑만 투표(`stakedAt ≤ created_at`). OnutBank는 추가 스테이킹 시 stakedAt이 갱신되고 출금은 전액·락업이라, 토큰을 옮겨 다른 지갑으로 다시 투표하는 길이 막힌다(대신 안건 등록 후 추가 스테이킹한 지갑은 그 안건에 투표 불가).
- 서명 문구: 서버 `buildMessage`와 `assets/js/dao-staking.js`의 `buildMessage`가 **글자 하나까지 같아야** 함(주소는 소문자, 본문은 SHA-256 해시). 발급 시각 ±10분만 유효, 서명은 DB unique.
- DB: `supabase/dao_stake_governance.sql` — `dao_stake_proposals`, `dao_stake_votes`(+ 집계 트리거). anon은 읽기만. 기존 Lv.2 `dao_proposals`는 그대로 두고 화면만 교체(app.js의 renderDaoProposals는 요소가 없으면 건너뜀).
- 화면: `assets/js/dao-staking.js` + `assets/css/dao-staking.css`. `window.OnetoriaWallet`(wallet.js) 연결 상태를 따라감.

### 💃 나이트클럽 고정 손님: 여성 캐릭터 6명이 비트에 맞춰 춤 (v0.304 · 2026-12-08 · 적용자: Claude)
- 요청: 몬스터 댄서 외에 발키리·아크메이지 등 여성 캐릭터를 클럽 고정 손님으로 추가하고, 비트에 맞춰 춤추게.
- 손님(`nightclub.js`의 `CLUB_GIRLS`): 발키리 · 아크메이지(OpenMMO rogue 외형, 캐릭터 생성 매핑과 동일) · 사제 · 음유시인 · 레인저 · 기사.
  이미지는 `assets/images/openmmo/map/female_<외형>_<머리>.webp` 8열×4행 시트(0 대기 · 1 달리기 · 2 공격 · 3 쓰러짐)를 그대로 쓴다. 새 이미지 없음.
- 지도: 클럽 영업 중 `syncMapDjMarker()`가 몬스터 댄서 바깥 링(BAR·DJ·스피커를 피한 6곳)에 `.nc-map-girl` 마커를 만든다.
  기존 60ms 비트 인터벌이 `background-position`(시트 프레임)과 `transform`(점프·기울기·좌우 반전·스쿼시)을 갱신. 몬스터 댄서 이미지도 킥에 맞춰 통통 튄다.
- 박자 시계 `getBeatClock()`: 신스 EDM은 실제 신스 틱(`synthStep`·`synthTickMs`)에 고정(setInterval 반올림 누적 오차 방지),
  업로드 곡은 `audioEl.currentTime × BPM`(곡에 bpm이 없으면 124), 음악 정지·모달 닫힘 중엔 124BPM 자유 시계 → 지도에선 항상 춤춘다.
  스피커 진동(`getBeatLevel` 폴백)도 같은 시계를 쓴다.
- 안무 `clubDancePose(beat, idx)`: 8박(2마디)마다 바운스 · 킥스텝 · 암웨이브 · 스핀 · 사이드 스웨이 중 손님별로 다른 동작, 4번째 프레이즈마다 전원 같은 '드롭 점프'.
- `startClubCanvas()`에도 같은 댄서를 그려 두었지만 현재 이 캔버스는 호출되지 않는 코드다(라이브 화면은 지도).
- 캐시 버스트: `myworld-app.js`의 nightclub import `?v=0.304`.

### ⚽ 사커리그 애니메이션: 감독(디렉터)+물리 엔진으로 재작성 (v0.303 · 2026-12-08 · 적용자: Claude)
- 운영자: "경기장 몬스터 축구 애니메이션 실감나고 재미나게 구현해줘".
- 기존 문제(`buildSoccerSim`): 장면(play)마다 선수 위치를 처음부터 다시 계산 → 장면이 바뀔 때 선수가 순간이동 · 패스가 실제 동료 위치와 무관 · 장면 5종, 골은 항상 같은 패턴.
- 새 엔진(`soccer-bet.js` buildSoccerSim, 0.05초 프레임 사전 계산 → `sample(t)` 보간, 완전 결정적 · 지도/패널 동일):
  - 선수: 가속 제한·최고속도(구단 레이팅)·충돌 회피 물리 이동 → 순간이동 없음(최대 0.54m/0.05초). 공·공수에 따라 대형 이동, 최근접 수비 압박·2번째 길목 차단, 공격수 빈 공간 침투.
  - 공: 패스는 동료가 도착할 지점으로(가로채기·빗나가 스로인), 드리블은 발밑 터치, 슛은 커브·로브. 속도 대부분 10~30m/s.
  - 장면: 캐치·펀칭→코너킥(헤더/클리어) · 골대 강타→세컨볼 · 몸 날린 블록 · 슬라이딩 태클 · 파울→옐로카드→프리킥(수비벽 2명) · 스로인 · 골킥 · 개인기(알까기·마르세유 턴 등).
  - 골 6종: 개인 돌파·스루패스·크로스 헤더(측면 돌파 후)·중거리·칩슛·리바운드. 최종 스코어는 서버(`computeSoccerMatch`)와 동일(200경기 검증 일치). 골 "초"는 연출에 맞춰 몇 초 밀릴 수 있으며 실제 골 순간을 `g.t`로 기록(스코어보드·해설·배너가 따름), 반드시 해당 하프 안.
  - 세리머니: 득점자 코너 플래그로 질주→무릎 슬라이딩·점프, 동료 몰려듦, 실점 팀 걸어서 복귀 → 킥오프. 하프타임 퇴장/입장, 종료 후 환호.
- 렌더: 실제 속도에 맞춘 달리기 프레임(멈추면 서 있음) · 슬라이딩/넘어짐/다이빙 회전 · 세리머니 점프 · 옐로카드 표시(패널·지도) · 패널 골 순간 TV 줌인(피치 밖 안 보이게 고정) · 킥 사운드는 실제 킥 순간(`kickSeq`) · 골대 "땡" + 탄식, 파울·코너 휘슬 · 해설 종류별 색.
- 함께 고침: relay-bet.js `HIGH_ODDS_THRESHOLD` 미정의(v0.233~ ReferenceError) → 5로 정의 → 이어달리기 ×5 이상 고배당 알림이 실제로 동작.

### 9-1. 말 타기 4방향 애니메이션 (v0.103)
- 기존: 옆모습 이미지 2장을 CSS로 늘이고 기울여 상·하 방향을 흉내 냄 → 엉성함.
- 변경: OpenMMO `horse.blend`(말 모델 "Horse" by MAXDESIGN-3D, **CC BY 4.0**)의 `run` 동작(20프레임 보폭)을 Blender로
  **우 / 하(정면 3/4) / 상(뒷모습 3/4) × 질주 8프레임 + 대기 1프레임** 렌더 → 기존 발키리 기수 이미지를 안장(RideSeat) 위치에 합성.
- 파일: `assets/images/worldmap/mounts/openmmo/ride_{right|down|up}_{run_0~7|idle}.webp` (27장, 약 220KB), 출처 `CREDITS.md`.
- 코드: `myworld-app.js`의 `getRideFrameUrl / isRideFlipped / getRideClass`.
  왼쪽은 오른쪽 반전, 상·하는 마지막 좌우 방향(`state.pos.flip`)에 맞춰 반전. 게임 틱(90ms)마다 1프레임 진행.
  다른 플레이어(`renderOtherPlayers`)도 이동 방향으로 같은 스프라이트 사용.
- CSS: `worldmap.html`의 `.mounted-sprite / .ride-flip / .ride-idle` (기존 `dir-*`·`gallop*` 변형 제거).
- CC BY 4.0이므로 출처 표기(CREDITS.md)를 지우지 말 것.

### 9-2. 캐릭터 생성 화면 (v0.105)
- OpenMMO 캐릭터 생성 화면 형태로 교체: 왼쪽 직업 목록, 가운데 큰 캐릭터 + 받침대, 오른쪽 외형(얼굴 3 · 머리 4~6), 아래 성별·이름·**주사위 굴리기**·생성.
- 주사위: 힘/민첩/체질/지능 각각 4d6 중 최솟값 제외 → 12 이상 +1, 16 이상 +2 보너스(직업 기본 능력치에 더함). 무제한 재굴림.
- 저장: `player.appearance = { face, hair }` 추가 (기존 저장 데이터에 없으면 직업 기본 외형 사용).
- 직업 → OpenMMO 외형 매핑 (`openmmo-ui.js`의 `CLASS_VISUAL`):

| 온토리아 직업 | 여성 | 남성 |
| --- | --- | --- |
| 발키리 `valkyrie_knight` | valkyrie(날개) | knight + 투구 (OpenMMO 발키리는 여성 전용) |
| 기사 `paladin_knight` | knight | knight |
| 사제 `cleric_priest` | priest | priest |
| 음유시인 `bard_minstrel` | bard | bard |
| 레인저 `valkyrie_ranger` | ranger | ranger |
| 아크메이지 `valkyrie_mage` | rogue(검은 가죽) | rogue |

- 직업 id·능력치·서버 저장(`p_char_class`)은 **변경하지 않음** (외형만 교체). 야만용사·원시 전사 등 OpenMMO 추가 직업은 서버 검증 영향 때문에 넣지 않음.

### 9-3. 캐릭터 상태창 · 가방 (⚔️ 버튼 → 스탯 / 장비 탭)
- 스탯 탭: 레벨 배지, 체력·마나·공격·방어·치명타·스킬 위력·4대 능력치(+ 분배 버튼), 경험치 바,
  **장비 인형**(캐릭터 이미지 주위에 투구·갑옷·무기·반지 칸, 강화 수치·등급 테두리). 칸을 누르면 가방에서 해당 장비 선택.
- 장비 탭: **격자 가방**(6열, 등급 테두리 · `+N` 강화 · `E` 장착 표시 · 소모품 수량), 정렬(종류/등급/강화순),
  아이템을 누르면 아래 상세 패널(능력치 + 장착·인챈트·매각 버튼). 상점 영역은 기존 그대로.
- 기존 이벤트 속성(`data-alloc`, `data-equip`, `data-go-ench`, `data-sell`)을 그대로 쓰므로 게임 로직 변경 없음.
- 아이템 아이콘 매핑: `openmmo-ui.js`의 `ITEM_ICON`(장비) / `CONSUMABLES`(소모품). `ITEM_CATALOG`에 새 장비를 추가하면 여기에도 아이콘을 지정할 것.

### 9-4. 그 밖에 (Claude 판단으로 추가)
- HUD ⚔️(캐릭터) 버튼 → 내 캐릭터 얼굴 아바타로 표시 (`updateHUD`).
- 퀵슬롯 HP 포션 · 초록 물약 · 정탄 아이콘을 OpenMMO 아이템 아이콘으로 교체.
- 모바일(≤820px)에서 생성 화면은 세로 배치(캐릭터 → 직업 가로 스크롤 → 외형 → 입력), 가로 스크롤 없음.

### 9-5. 파일 목록
| 파일 | 내용 |
| --- | --- |
| `assets/js/myworld/openmmo-ui.js` | 생성 화면 · 상태창 · 가방 렌더 함수, 외형/아이콘 매핑 (신규) |
| `assets/css/openmmo-ui.css` | 위 UI 스타일 (신규, `worldmap.html`에서 링크) |
| `assets/images/openmmo/portraits/` | 캐릭터 렌더 171장 `{성별}_{외형}_{얼굴}_{머리}.webp` (약 2.6MB, 선택한 것만 로드) |
| `assets/images/openmmo/appearance/` | 얼굴·머리 썸네일 15장 |
| `assets/images/openmmo/items/` | 아이템 아이콘 32장 |
| `assets/images/openmmo/CREDITS.md` | 출처·라이선스 |
| `assets/js/myworld/myworld-app.js` | `openCharCreateModal`, 스탯/장비 탭, `updateHUD`, 말 스프라이트 부분 수정 |
| `games/worldmap.html` | CSS 링크, 말 CSS, 퀵슬롯 아이콘, 스크립트 버전 |

### 9-6. 캐릭터 이미지 다시 만들기 (렌더 절차)
1. OpenMMO 저장소 클론 → `bash tools/fetch-assets.sh client/public/models` (허용 도메인: `huggingface.co`, `us.aws.cdn.hf.co`)
2. `client/`에서 `npm ci` → 포트레이트 전용 페이지(`portrait.html`, `src/portrait/*`: `CharacterCreateScene` 기반, 투명 배경·바닥 제거)를
   `npx vite`로 띄우고, Playwright로 `?class=&gender=&face=&hair=&rot=0.35` 조합을 480×720으로 캡처 (WebGL 강제: `forceWebGL: true`).
   WASM 빌드가 없으면 `src/lib/wasm/onlinerpg_shared.js` 임시 스텁 필요.
3. 발 기준으로 440×660 크롭 → WebP(q82)로 저장.

### 9-8. 지도 위 캐릭터도 OpenMMO 모델로 (2026-12-03 · 적용자: Claude)
- 문제: 생성 화면은 OpenMMO 모델인데 지도 위 내 캐릭터는 예전 2D 스프라이트(발키리/기사/영웅)라 다른 캐릭터처럼 보였음.
- 변경: 외형(직업·성별·머리)별 OpenMMO 모델을 3/4 오른쪽 방향으로 렌더한 **스프라이트 시트 57장** 추가
  `assets/images/openmmo/map/{성별}_{외형}_{머리}.webp` (남성 발키리는 `male_knighthelm.webp`).
  시트 = 8열×4행, 칸 128px: 0행 대기 4 · 1행 달리기 8 · 2행 공격 6 · 3행 쓰러짐 6.
- 코드: `openmmo-ui.js`의 `getMapFrameUrl(player, anim, tick)`가 시트를 한 번 받아 프레임별 blob URL로 잘라 캐시.
  `myworld-app.js`의 `getPlayerClassSpriteUrl`이 이를 먼저 쓰고, 시트가 아직 없으면 예전 스프라이트로 대체.
  OpenMMO 프레임일 때 크기 58px, 사망 시 회전 없음(`.dead-lying.omo-dead`).
- 말 탄 모습: 말만 렌더한 프레임 `assets/images/worldmap/mounts/openmmo/horse_{right|down|up}_{run_0~7|idle}.webp` 위에
  내 캐릭터 시트의 대기 프레임 상반신(엉덩이 위)을 1.35배로 안장 좌표(`HORSE_SEATS`)에 합성 (`getRiderFrameUrl`). 준비 전에는 기존 발키리 기마 이미지.
- 아직 그대로인 것: 다른 유저 캐릭터(서버 `myworld_players`에 직업·외형 컬럼이 없어 구분 불가 — 컬럼 추가 시 같은 함수로 확장 가능).

### 9-9. 장비칸 확장 — OpenMMO처럼 14칸 (2026-12-03 · 적용자: Claude)
- 장착 칸: 무기 · 투구 · 갑옷 · **목걸이 · 귀걸이 2 · 장갑 · 망토 · 방패 · 허리띠 · 각반 · 신발 · 반지 2**
  (`rpg-system.js`의 `EQUIP_SLOTS`). 아이템 `slot` 값 `ring`/`earring`은 2칸 중 빈 칸에 장착(둘 다 차면 첫 칸 교체, 상태창에서 누른 칸 우선).
- 함수: `equipItem / unequipItem / isEquipped / normalizeEquipment`. 기존 저장 데이터의 `equipment.ring`은 자동으로 `ring1`로 옮김.
  장비 능력치 합산(`calcDerivedStats`)은 14칸 전체.
- 새 장비 16종(상점에 자동 노출): 은빛 수호 목걸이·대지의 부적 / 달빛·룬 마력 귀걸이 / 가죽 장갑·판금 건틀릿 / 모직·그림자 망토 /
  나무·까마귀 문장·거울 방패 / 십자 장식 허리띠 / 강철·판금 각반 / 가죽·발키리 강철 장화. 인챈트는 갑옷 마법서 사용.
- 상태창 장비 인형: 가운데 열(투구·목걸이·갑옷·허리띠·각반·신발), 왼쪽(귀걸이·장갑·무기·반지), 오른쪽(귀걸이·망토·방패·반지).
- 가방 상세 패널에 **해제** 버튼 추가. 아이콘은 OpenMMO 아이템 아이콘(`openmmo-ui.js`의 `ITEM_ICON`).
- 지도/기마 스프라이트에는 새 장비 모습이 반영되지 않음(능력치만).

### 9-10. 공성 병기(투석기·이동식 대포) 리디자인 · 초록 물약 아이콘 (2026-12-03 · 적용자: Claude)
- 출처: Kenney **Castle Kit** `siege-catapult` / **Pirate Kit** `cannon-mobile` (CC0, 무료·상업 가능). 출처 `assets/images/worldmap/siege/CREDITS.md`.
- Blender 렌더: 우/하(정면 3/4)/상(뒷모습 3/4) × 이동 4프레임(바퀴 회전·흔들림) + 발사 3프레임(투석기 팔 젖힘, 대포 반동). 160px WebP 42장.
- 코드: `myworld-app.js`의 `getSiegeFrameUrl(type, dir, anim, tick, fireUntil, now)` — 발사(`fireUntil`, 440ms) 중엔 발사 프레임, 이동 중엔 이동 프레임.
  CSS `.siege-img`는 58px, 좌측 반전과 발사 반동만 담당(기존 늘이기·기울이기 제거). 기존 `catapult.png`/`mobile_cannon.png`는 미사용.
- 초록 물약: OpenMMO 물약 아이콘을 초록색으로 바꾼 `assets/images/openmmo/items/green_potion.webp` — 퀵슬롯과 가방에 사용.

### 9-11. 공성 병기 색 보정 · 캐릭터 버튼 얼굴 · 투구 외형 · 고대 드래곤 교체 (2026-12-03 · 적용자: Claude)
- 투석기·대포: Kenney 팔레트 텍스처를 게임 톤으로 재색(나무 짙은 갈색, 철 어두운 회색, 깃발 진홍) 후 다시 렌더(파일명 동일).
- 캐릭터 버튼(⚔️): `openmmo-ui.js`의 `getAvatarStyle(p, size)` — 포트레이트(440×660)의 얼굴 중심(여 219,140 / 남 224,122)을 버튼 가운데에 맞춤.
- 투구 외형: 투구를 장착하면 포트레이트·지도 스프라이트·말 탄 모습·버튼 얼굴이 투구 쓴 모습으로 바뀜(`getHelmLook`).
  날개 투구 계열 → `_h-winged`(여: 발키리 투구, 남: 판금 투구), 발할라 왕관 → `_h-crown`(브릴리언스 투구).
  파일: `portraits/{성별}_{외형}_{얼굴}_h-{winged|crown}.webp` 66장, `map/{성별}_{외형}_h-{winged|crown}.webp` 22장.
- 고대 드래곤: Sketchfab "Black Dragon with idle animation"(운영자 제공) 3D 렌더로 교체 — `assets/images/worldmap/monsters/dragon_black/`
  (대기 8 · 공격 6(돌진 절차 생성) · 사망 6(낙하 절차 생성), 160px). `territory-engine.js`의 `MONSTER_TEMPLATES.dragon` 경로·크기(84px) 변경.
  **라이선스 확인 필요**: Sketchfab 페이지의 라이선스가 CC BY면 제작자·링크를 `CREDITS.md`와 게임 크레딧에 표기.


### 9-12. 수심 시스템: 얕은 물은 도보, 깊은 물은 배 전용 (2026-12-03 · 적용자: Claude)
- **판정 방식**: OSM에는 실제 수심 데이터가 거의 없으므로 "물가로부터의 거리"로 게임식 수심을 정의 (`tile-math.js` → `getWaterDepthAt`, 상수 `WATER_DEPTH`).
  - 얕은 물(`shallow`): 해안선 바다쪽 38m 이내, 호수·강 수면 폴리곤의 물가 38m 띠, 개울·운하 중심선 9m, 수면 폴리곤 없는 강 중심선 22m.
  - 깊은 물(`deep`): 해안선 바다쪽 38m 초과(OSM 규칙: 해안선 진행방향 오른쪽 = 바다), 큰 호수·강 수면의 안쪽, 수로 데이터 없는 SEA 타일.
  - 잘린 해안선 끝점 바깥은 방향을 신뢰할 수 없으므로 육지로 처리. 인공 섬(`waterIsland`) 반경 안은 항상 육지.
  - Overpass 수로 캐시 키를 `onetoria_myworld_water_geom_v2`로 올리고, 각 수로 좌표열 첫 점에 종류 `k`(coast/river/canal/stream/water) 저장.
- **이동 규칙** (`myworld-app.js` 이동 루프):
  - 얕은 물: 도보·기마 모두 통과, 속도 ×0.6, 캐릭터 하반신 물결 효과(`.wm-marker.in-water`).
  - 깊은 물: 내 무역항에 배(무역선·고깃배)가 1척 이상 있어야 진입. 진입 시 자동 승선(말에서 하차), 속도 ×2.2, 배 스프라이트로 표시. 물 밖으로 나오면 자동 하선.
  - 배가 없으면 물가에서 정지하고 안내 메시지. 이미 깊은 물에 있는 경우(재접속 등)는 갇히지 않도록 이동 허용(수영 ×0.5).
- **지도 표시**: 플레이어 타일의 물가 얕은 띠는 밝은 청록, 깊은 수면은 짙은 남색으로 오버레이(`renderDepthOverlay`, 줌에 맞춰 띠 폭을 미터 단위로 유지).
- **배 스프라이트**: Kenney Pirate Kit `ship-small`(CC0)을 Blender로 렌더 → `assets/images/worldmap/boat/ship_{right|down|up}_{0-3}.webp` (왼쪽은 좌우 반전).
- 한계: 대형 호수가 OSM relation(멀티폴리곤)으로만 있는 경우 현재 수로 조회에 포함되지 않아 육지로 취급됨. 다른 플레이어의 승선 모습은 아직 동기화하지 않음.
### 9-13. 공성 병기 크기 조정 · 말 탄 캐릭터 다리 표현 (2026-12-03 · 적용자: Claude)
- 이동식 대포는 기존(58px)의 1/3인 20px, 투석기는 2배인 116px. 구조물 이미지에 `siege-cannon` / `siege-catapult` 클래스를 붙이고 `worldmap.html` CSS에서 크기 지정.
- 말 탄 모습: 지도 시트 대기 프레임의 하반신(골반~발)을 따로 잘라 `drawRiderLegs`(openmmo-ui.js)로 합성.
  - 옆모습: 골반 기준으로 다리를 앞으로 기울이고 세로를 줄여 안장에 앉아 무릎을 굽힌 자세.
  - 비스듬한 앞/뒤 모습: 다리를 가로로 벌려 말 몸통 양옆에 걸친 자세. 질주 중에는 프레임마다 다리가 살짝 흔들림.
  - 다리를 먼저 그리고 상반신을 위에 덮어 골반 이음매를 가림.

### 9-14. 말 탄 모습을 실제 기마 자세 3D 렌더로 교체 (2026-12-03 · 적용자: Claude)
- 9-13의 다리 합성은 서 있는 다리를 붙인 것이라 걸터앉은 듯 어색했음 → 폐기하고, OpenMMO 게임 안의 기마 방식 그대로
  말(`horse.glb`) 위 RideSeat에 캐릭터를 태우고 `ride` 애니메이션 + RiderMotion(골반·팔·다리 보정)을 적용해 3D로 함께 렌더.
- 결과: `assets/images/openmmo/ride/<지도 시트 이름>.webp` 79장 (지도 시트 57 + 투구 22와 1:1).
  9열(대기, 질주 0~7) × 3행(오른쪽, 아래, 위), 칸 196×180 — 예전 말 프레임과 같은 크기라 CSS(`.mounted-sprite`)는 그대로.
  - **v0.311 (2026-12-08 · 적용자: Claude) 8방향 기마**: 시트를 5행(오른쪽 E, 오른쪽아래 SE, 오른쪽위 NE, 아래 S, 위 N) × 칸 196×200으로 다시 렌더(기마 79장 + 무기·방패 레이어 18장).
    왼쪽 3방향(W·NW·SW)은 반전. 질주 8프레임이 실제 보폭으로 바뀜. 렌더 도구는 `tools/openmmo-ride/`(README 참고).
    - `myworld-app.js`: `getMoveDir8`(이동 방향 8구간) → `state.pos.dir8`, 다른 유저 `op.rideDir8`. `getRideClass8` → `mounted-sprite ride8-<방향>`.
    - `openmmo-ui.js` `getRiderFrameUrl(p, dir8, …)`: 5행 시트는 8방향, 예전 3행 시트(캐시)는 대각선 행으로 대체.
    - CSS `.mounted-sprite[class*="ride8-"]`: 높이 65.3px + 아래 여백 −6.3px (칸이 20px 길어진 만큼, 말 크기·발 위치는 그대로).
- `openmmo-ui.js` `getRiderFrameUrl`: 기마 시트를 먼저 쓰고, 시트가 없을 때만 예전 합성 방식으로 대체.
- 렌더 도구: OpenMMO 클라이언트 portrait 페이지에 `mode=ride` 추가(`CharacterPreview.setupRide / ridePoseAt / setRideYaw`),
  카메라 `camY=3.3&camD=6.6&lookY=1.25`, 방향 yaw: 오른쪽 π/2, 아래 π/4, 위 3π/4. 자르기 상자 (42,8)-(352,293) → 196×180.

### 9-15. 손에 든 무기·방패 표시 (2026-12-03 · 적용자: Claude)
- 장착한 무기(`equipment.weapon`)와 방패(`equipment.shield`)를 지도 캐릭터와 말 탄 모습에 그대로 그린다.
  - 창 계열(발키리 창·은빛 할버드·화염 룬 랜스) → 창, 활 계열(장궁·명궁·신궁) → 활, 그 밖의 근접 무기(드래곤 슬레이어 등) → 장검.
  - 방패: 나무 방패·까마귀 문장 방패·거울 방패 → OpenMMO의 같은 이름 3D 방패. 활은 양손 무기라 방패는 그리지 않음.
- 방식: 몸(갑옷·날개 포함)과 말은 깊이만 남기고(colorWrite=false) 무기/방패만 보이게 렌더한 **투명 레이어**를 만들고,
  지도/기마 시트의 같은 칸 위에 겹친다(`openmmo-ui.js` `getHeldLayers` · `withHeld`). 몸 뒤로 가는 부분은 렌더 단계에서 가려짐.
  - 레이어: `assets/images/openmmo/held/map/{m|f|v}_{spear|sword|bow|wooden|raven|mirror}.webp` (지도 시트와 같은 8×4 칸),
    `assets/images/openmmo/held/ride/...` (기마 시트와 같은 9×3 칸). m=남성, f=여성(발키리 외), v=발키리.
  - 지도용 애니메이션은 기존 시트와 같은 대기/달리기/공격/사망이라 손 위치가 정확히 맞는다. 창은 세워 든 모습이 되도록 손잡이 기준으로 돌려 짧게(×0.7), 장검·활은 지도에서 잘 보이게 1.3배.
- 렌더 도구: OpenMMO portrait 페이지 `main=<아이템>&off=<방패>&mask=1` (+ `window.__propAdj`, `__noGrip`).
- 참고: 성직자(메이스)·도적(단검)은 시트에 기본 무기가 그려져 있어, 다른 무기를 들면 두 개가 함께 보일 수 있음.

### 9-16. 주간 시즌 랭킹 · 현상수배 (2026-12-03 · 적용자: Claude)
- 🏆 주간 시즌 랭킹 & 패권 칭호: `supabase/myworld_season_ranking.sql` (테이블 `myworld_season_awards`, RPC `myworld_season_board` · `myworld_claim_season_reward` · `myworld_settle_season`, pg_cron 일 17:01 UTC).
- 💀 현상수배 & 복수전: `supabase/myworld_bounty.sql` (테이블 `myworld_bounties` · `myworld_bounty_log`, RPC `myworld_bounty_board` · `myworld_bounty_event` · `myworld_post_bounty` · `myworld_claim_bounty`).
- **두 SQL 파일을 Supabase SQL Editor에서 실행해야 기능이 켜진다.** 실행 전에는 모달이 "불러오는 중"으로 남고 게임은 그대로 동작.
- 상세 규칙·수치는 `docs/MYWORLD_DEV_GUIDE.md` 변경 이력 `v0.133` 참고.

### 9-17. 오른쪽 도구 버튼 묶기 (2026-12-04 · 적용자: Claude)
- `assets/js/myworld/dock-groups.js`: 버튼 18개 → 7개 (✕ · 🏰 영지 · ⚔️ 캐릭터 · 🎯 퀘스트 · 🤝 대인 · 📍 · ⚙️ 설정).
  - 묶음 정의는 파일 맨 위 `GROUPS`(대표 버튼 id + 탭 목록) · `SETTINGS`(설정 메뉴)만 고치면 된다.
  - 새 기능 버튼을 추가할 때는 `.tool-dock`에 버튼을 넣고 `GROUPS`의 알맞은 묶음 탭에 id를 추가 → 자동으로 숨겨지고 탭으로 나온다.
  - 창 상단 탭 줄(`.dock-tabs`)은 처음 열릴 때 어떤 `.modal-bg`가 열렸는지 감지해 붙는다.

### 9-18. 황금 고블린 이벤트 & 신규 퀘스트 (2026-12-04 · 적용자: Claude)
- `myworld-app.js`의 `maybeSpawnGoldGoblin` · `tickGoldGoblin` · `onGoldGoblinCaught` · `renderGoldGoblinQuestTab`.
- 수치 조정: `GOLD_GOBLIN_CHANCE`(0.05) · `GOLD_GOBLIN_COOLDOWN_MS`(3분) · `GOLD_GOBLIN_LIFE_MS`(20초), 보상은 `onGoldGoblinCaught`, 퀘스트 단계는 `getGoldGoblinQuestDefs`.
- 시험용: 로컬(127.0.0.1/localhost) 또는 관리자 계정에서 브라우저 콘솔 `window.__spawnGoldGoblin()`으로 즉시 출현.

### 9-19. 빨간 물약 대방출 · 재접속 유도 퀘스트 (2026-12-04 · 적용자: Claude)
- 빨간 물약(hpPotion): 드롭 `territory-engine.js` `rollMonsterDrop` 1번, 시작 수량 `rpg-system.js` 100개, 레벨업 +20(`gainExp`), 상점 개당 5골드, 바닥 시 무료 30개, 1회 선물 200개(`redPotionGift1`).
- 재접속 퀘스트: `myworld-app.js`의 `STREAK_REWARDS`(7일 출석) · `SUPPLY_COOLDOWN_MS`(4시간 상자) · `getWeeklyDefs`(주간 도전) · `getAchievementDefs`(업적) 숫자만 고치면 조정된다.

### 9-20. 💎✨ 희귀 자원 정책 (2026-12-04 · 적용자: Claude) — 다른 개발자 필독
- **💎 마정석**(부활·공성 병기)과 **✨ 보호 주문서**(인챈트 실패 시 장비 파괴 방지)는 희귀 자원이다.
- 퀘스트·출석·보급 상자·업적·이벤트 보상에 함부로 넣지 말 것. 허용 획득처와 한도는 `docs/MYWORLD_DEV_GUIDE.md` **섹션 6.1 희귀 자원 정책** 표를 따른다.
- 요약: 마정석은 사냥·월드 보스에서만. 보호 주문서는 몬스터 드롭 T5+ 1~6%, 상점 20,000골드·하루 1장, 대형 마일스톤에서만 1~3장.

### 9-62. 🔴 응원판 LIVE: 경기 중엔 지금 경기 선수단 표시 (v0.232 · 2026-12-06 · 적용자: Claude)
- 운영자: "경기가 시작되면 바로 다음경기 선수단을 보여줘서 현재 우승팀이랑 매칭이 안되니까 헷갈려 하는거다".
- 응원판(`renderModal`)이 출발 즉시 다음 경기 팀 카드로 바뀌어, 지도에서 달리는 팀·우승팀과 화면 팀이 달랐음.
- 수정: 출발~95초(`RACE_RUN_LOCK`)는 **지금 경기**(`showRace = cur`)의 팀 카드·응원·참가자 표시 + "🔴 LIVE 제 N경기" 상자(실시간 순위·거리, 1초마다 `updateLivePanel`, 지도와 같은 시뮬레이션). 우승 시 "🏆 팀 우승!" · 우승 카드 강조(`rt-winner`)·나머지 흐리게 · 각 카드에 순위 배지. "⏭️ 다음 경기 #N 선수단과 응원은 결승·정산 후 m:ss 뒤 공개". 95초 뒤 다음 경기 선수단·응원 화면으로 자동 전환.

### 9-61. 🐞 경기 애니메이션 우승팀 ≠ 정산 우승팀 (v0.231 · 2026-12-06 · 적용자: Claude)
- 운영자: "경기 애니메이션결과하고 정산결과하고 다르다".
- 진단(라이브 서버 최근 12경기): 서버 결과 공개(`myworld_relay_reveal`) 우승팀 = 정산 우승팀 12/12, 공개값으로 그린 애니메이션도 12/12 일치. 예전 공식(공개 없음)으로 그리면 10/12 불일치. 9/12 경기에 함성 버프 있음.
- 원인: 함성 마감(출발 -4초)과 결과 공개(-4초)가 같은 순간 → 브라우저의 마지막 함성 저장이 끝나기 전에 공개가 계산되면 그 함성이 빠진 우승팀으로 애니메이션, 정산은 모든 함성 반영 → 어긋남.
- 수정:
  - 서버(`supabase/myworld_relay_reveal_fix.sql`): 함성 반영 = -4초까지 저장분(마감과 동일) · 결과 공개·우승 계산은 -2초부터(2초 여유) · 정산된 경기는 결과표 우승팀을 그대로 반환.
  - 브라우저: 공개 요청 -2초부터 + 출발 3초 뒤 한 번 더 확인해 서버 우승팀이 다르면 애니메이션 교체(`confirmed`).
- 테스트: 공개 우승팀이 예전 공식과 다를 때 애니메이션 = 공개 우승팀 · 경기 중 서버 결과가 바뀌면 3초 뒤 재확인으로 따라감.

### 9-60. 🐞 이어달리기 경기 중 응원되던 버그 (v0.229 · 2026-12-06 · 적용자: Claude)
- 운영자: "경기중에도 배팅이 된다. 이건 버그".
- 원인: 응원 대상은 항상 "다음 경기"라, 경기가 시작되자마자 다음 경기 응원이 열려 지금 달리는 경기에 거는 것처럼 보였음.
- 수정: 직전 경기 출발 후 95초(`RACE_RUN_LOCK`, 경기 진행 + 정산) 동안 응원 금지. 화면은 "🏁 제 N경기 진행 중 — 결승 후 m:ss 뒤 응원 시작" 표시, 서버 `myworld_relay_bet_stone`도 'race_running'으로 거부(`supabase/myworld_relay_run_lock.sql`).
- 결과적으로 응원 가능 시간 = 직전 경기 출발 +95초 ~ 다음 경기 출발 60초 전 (약 7분 25초).
- **📺 정산 중계**(운영자: "경기 결과 정산등 과정을 쉽게 이해할 수 있게 중계 해줘"):
  - 🎙️ 캐스터 한 줄 해설(`castLine`, 지도 경기 HUD): 함성 타임 남은 초 → 3·2·1 → 출발 → "선두 팀·몇 번 주자·2위와 몇 m" → 마지막 100m → 우승 → "출발 90초 뒤 정산 발표".
  - 정산 카드(`#relaySettle`): 지도에서 보던 경기 + 내가 응원한 경기. 출발 91초 뒤 `myworld_relay_result` 조회(정산 전이면 `settle` 호출 후 재조회). ① 팀별 응원 ② 영주 세금 10%(유저 응원만) ③ 이월 상금 → 4팀 균등 시스템 응원 ④ 우승 상금 = 응원 90% + 시스템 ⑤ 우승팀 나누기(상금 ÷ (유저+시스템) = 💎1당 ×배율, 맞힌 인원·지급액) ⑥ 다음 경기 이월 + 👤 내 결과(받은 💎 / 실패). 45초 뒤 자동 닫힘.
  - 서버 `myworld_relay_result`(같은 SQL 파일): 결과표 + 팀별 응원 + 내 응원·보상 + 영주 이름, 계산식은 settle과 동일.

### 9-59. 💎 이어달리기 응원 마정석 전환 · 희귀 상인 가격 ×10 · 🛒 화살/정령탄 바로 구매 (v0.228 · 2026-12-06 · 적용자: Claude)
- **이어달리기 응원 = 💎 마정석**(이전 골드). 1회 1~1,000개 · 경기당 1인 3,000개 · 빠른 선택 💎50/200/1000. 응원 전에 프로필을 서버에 저장(`ctx.syncProfile`)하고, 서버가 `myworld_players.consumables.magicStone`으로 보유량 확인 → 성공 시 클라이언트에서 차감·저장. 보상·영주 세금·환불은 💎로 지급.
  - 새 RPC `myworld_relay_bet_stone`(예전 `myworld_relay_bet`은 'stone_only'로 막음). RPC가 없으면(SQL 전) "서버 준비 중" — 골드·마정석이 섞이지 않음.
  - `myworld_relay_payouts.currency` 추가: 전환 전 기록 'gold', 이후 'stone'. 수령 시 화폐별로 지급(골드는 creditGp).
  - 전환(SQL `supabase/myworld_relay_stone.sql`): 끝난 경기는 골드로 정산 → 정산 못 한 경기의 골드 응원은 골드 환불 → 이월 상금 100골드 = 💎1 환산.
- **희귀 아이템 판매 상인**(`RARE_MERCHANT_STONE_PRICES`) 장비 16종 가격 ×10 (양털 망토 40→400 … 발할라 신궁 460→4,600). 🐉 드래곤 고삐(500)는 그대로.
- **🛒 화살·정령탄 바로 구매**: 화살(활 장착 중) 또는 정령탄(자동 사용 ON)이 0개가 되면 화면 오른쪽(`#ammoQuickBuy`, bottom 292px)에 빨간 버튼 → 한 번 눌러 100개 1,000골드(상점과 같은 가격·영주 수수료). 화살이 없어 공격 실패 시 버튼이 깜빡임. 상점 구매와 같은 함수 `buyAmmo` 사용.
- 로컬 테스트 전용 훅 `window.__mwState`(127.0.0.1/localhost에서만).

### 9-58. ☣️ 역병 쥐 출몰 빈도 완화 (v0.226 · 2026-12-05 · 적용자: Claude)
- 운영자: "역병쥐가 너무 자주 출몰한다".
- 역병 구역 확률(6시간 슬롯 · 줌 TILE_ZOOM-2 구역) 25% → 10%.
- 쥐 등장: 4초마다 1마리씩 최대 7마리 끝없이 → **습격 웨이브**: 구역 진입 20초 뒤 첫 웨이브, 이후 2분마다 4마리(1.5초 간격). 이번 웨이브를 다 처리해야 다음 웨이브. 150m 넘게 떨어진 쥐는 흩어짐(제거).
- 정화 목표 40 → 24마리(쥐가 줄어든 만큼). 보상·수입 -30% 규칙은 그대로.

### 9-57. 📉 Supabase Egress(전송량) 초과 대응 (v0.225 · 2026-12-05 · 적용자: Claude)
- 상황(사용량 화면): 무료 플랜 결제 주기(12/3~1/3) 3일 만에 Egress 8.06/5GB(161%) · 로그 2.15/1GB(215%) · Realtime 메시지 258,753건 · 활성 유저 5명 · DB 35MB. 지난 주기도 초과 → 2027-01-04부터 제한(402) 예정 경고.
- 주원인: `myworld_players` Realtime 구독(`event: "*"`) — 위치 저장(최대 1.5초마다)마다 깃발 이미지·인벤토리·장비가 든 전체 행(평균 압축 4.9KB, 최대 13KB · JSON으론 수십 KB)이 모든 접속자에게 전송. 8GB ÷ 25.9만 메시지 ≈ 31KB/건으로 일치.
- 수정(클라이언트):
  - `myworld_players` 실시간 구독 제거(주변 유저는 위치 동기화 조회로 갱신).
  - `myworld_structures` 변경 → 전 영지 재조회를 15초에 최대 1번으로 묶음(`scheduleTerritorySync`).
  - 위치 동기화: 4m 이상 이동 시(GPS 흔들림 1m 무시) · 최소 3초(강제 1초) · 혼자 정지 20초. 주변 유저 조회 3초(유저 있음)/15초(없음). PvP 로그 보조 확인 15초(실시간 구독이 주 경로).
  - 이어달리기 결과 공개 RPC 재시도 상한 6번 + 점점 늦게(이전엔 실패 시 1.5초마다 계속).
  - 측정(로컬, 1인 정지 60초): API 요청 110 → 49건(−55%). Realtime 전체 행 전송은 0.
- 서버(`supabase/myworld_egress_fix.sql`, 운영자 승인 후 실행): `supabase_realtime` 게시에서 `myworld_players` 제거 → 예전 버전 캐시 브라우저도 전송받지 않음.

### 9-56. 🔇 경기 사운드 잡소리 정리 + 🛡️ 경기장 안 적 경비병 공격 차단 (v0.224 · 2026-12-05 · 적용자: Claude)
- 사운드(운영자: "잡소리가 많다"): 계속 깔리던 노이즈 관중 함성 루프 제거(출발·우승 때만 저역 위주 짧은 환호) · 반칙 "우우~"(톱니파) 제거 · 효과음은 1.5초에 1번(호루라기 > 팀파니 > 골인 종 > 바통 종 순) · 북은 마지막 100m만 부드러운 킥 · 팀파니 노이즈 성분 제거 · 총성/심벌 작고 둥글게 · 리버브 0.32→0.2. 팡파르·팀파니는 유지.
- 경비병(운영자: "경기장 가운데 경비병이 들어와 공격한다"): 적 경비병 AI는 영지 칸 경계만 보고 경기장 안전지대는 안 봤음.
  - `findNearestHostileToEnemy`: 경기장 안의 플레이어·아군 유닛은 적(경비병·타워·몬스터)의 표적에서 제외.
  - 적 경비병 추격 이동이 경기장 안으로 들어가려 하면 추격 중단 · 초소가 경기장 안이면 경기장 밖으로 옮김.
  - `hurtPlayer`: 경기장 안에서는 어떤 피해도 받지 않음(최종 안전장치).

### 9-55. 📣 "배팅" → "응원" 용어 변경 (v0.223 · 2026-12-05 · 적용자: Claude)
- 운영자 요청: 화면에서 "배팅"을 쓰지 말고 모두 "응원"으로. 패널 이름도 "응원하기".
- 골드 걸기 = **응원**: 이 팀 응원하기 · 응원 금액 · 응원 마감 · 응원금(←판돈) · 보상 ×(←배당) · 응원 성공(←적중) · 시스템 균등 응원 · 알림 버튼 "📣 응원하기" · 패널 제목 "🏟️ 몬스터 이어달리기 · 📣 응원하기".
- 이름이 겹치지 않게 연타 기능(v0.218)은 **📣 함성 타임 / 함성판**으로 변경.
- 서버 RPC·테이블 이름(`myworld_relay_bet` 등)과 골드 장부 사유 코드(`myworld_relay_bet`)는 그대로(화면 문구만 변경).

### 9-54. 🐞 경기장이 안 보이고 경기장 안에서 몬스터에게 맞던 문제 (v0.221 · 2026-12-05 · 적용자: Claude)
- 증상: 경기장 영지와 떨어진 유저는 경기장 마커가 안 보이고, 경기장(안전지대) 안에서도 몬스터에게 맞음.
- 원인: 경기장 목록을 시작 6초 뒤 **한 번** 읽는데 그때 로그인 완료 전이면(`state.authenticated` false) 건너뛰고, 다음 시도는 2분 뒤. 목록이 비면 마커도 없고 `isInStadiumZone`(몬스터 스폰·추적 금지)도 꺼짐. 영주처럼 🏟️ 버튼을 누른 유저만 그때 다시 읽혀서 보였음.
- 수정(`relay-bet.js` loadStadiums): 공개 테이블이라 로그인 대기 없이 읽음 · 실패 시 8초마다 재시도 · 성공 후 1분마다 갱신 · 300m 넘게 이동(워프)하거나 탭 복귀 시 즉시 · 마지막 목록을 localStorage(`onetoria_relay_stadiums_v1`, 7일)에 저장해 접속 즉시 마커·안전지대 적용 · 읽기 실패해도 이전 목록 유지.

### 9-53. 🏟️ 경기장 트랙 리디자인 + 🎺 웅장한 경기 사운드 (v0.220 · 2026-12-05 · 적용자: Claude)
- 지도 경기장(`buildTrackLayers`): 관중석 링(콘크리트 + 좌석 줄 + 팀색 관중 점 — 경기 중 물결이 빨라짐) · 붉은 우레탄 트랙 + 흰 레인 · 줄무늬 잔디 + 필드 라인·센터 서클·ONETORIA 로고 · 노란 바통 구역 · 흑백 체크 결승선 · 레인 번호 · 조명탑 4개(경기 중 밝게) · 팀 깃발 12개(펄럭임) · 북쪽 전광판(카운트다운 → 1위·거리 → 🏆 우승팀) · 우승 순간 결승선 꽃가루.
- 줌 16 미만이면 전광판·조명·깃발·로고 숨김(`.relay-far`).
- 사운드(`RA` 엔진, WebAudio 합성 · 게임 🔊/🔇 설정 `onetoria_myworld_sound` 따름): 경기장 리버브 + 컴프레서. 3·2·1 팀파니 카운트다운 → 출발 총성 + 금관 팡파르 + 심벌 · 경기 중 응원 북(마지막 100m 빨라지고 스네어·팀파니 추가) · 관중 함성 루프(선두 거리에 따라 커짐) · 반칙 "우우~" · 심판 호루라기 · 바통 종 · 우승 팀파니 롤 + C-F-G-C 팡파르.
- 소리는 화면 중심/내 위치에서 가장 가까운 경기 하나만, 멀수록 작게(최소 30%). 첫 터치 전에는 브라우저 정책상 소리 대기.

### 9-52. 📣 응원 연타 버프 + 🔒 우승 결과 비밀값 (v0.218 · 2026-12-05 · 적용자: Claude)
- 운영자 요청: 응원하는 팀을 연타/탭하면 게이지가 오르고, 실제로 최대 10% 버프(수치 비공개).
- 응원 타임 = 배팅 마감(출발 60초 전) ~ 출발 5초 전. 활성 경기장 400m 안이거나 그 경기장 배팅판을 연 유저에게 오른쪽 아래 응원판(`#relayCheer`).
  - 경기당 1팀만(첫 연타 때 고정, 서버도 고정). 연타 1회 +8×(1−g/125), 초당 14씩 식음 → 초당 6~7회 이상 꾸준히 눌러야 90+.
  - 최고 게이지(0~100)를 2.5초마다·마감 직전에 `myworld_relay_cheer`로 저장(서버는 최고값만 유지, 출발 4초 전 이후 거부).
- 서버(`supabase/myworld_relay_cheer.sql`): 팀 버프 b = min(100, 그 팀 응원 게이지 합) → 전력 ×(1+b/1000). 우승 가중치 = 전력²×(1000+b)² (정수, JS와 동일 · 2,000경기 대조 일치). 응원 0이면 예전 결과와 같음.
- 🔒 기존 문제: 우승팀이 경기장 id·경기 번호만으로 정해져 누구나 배팅 전에 계산 가능(`__relayWinner`) → 배팅 악용 가능했음.
  - 수정: 추첨값 r = md5(서버 비밀값:h:win) 앞 8자리. 비밀값은 `myworld_relay_config`(RLS·정책 없음). SQL 실행 시점 +2경기(cutover)부터 적용, 그 전 경기는 예전 공식.
  - `myworld_relay_winner`는 출발 4초 전까지 null. 브라우저는 출발 4초 전부터 `myworld_relay_reveal`(버프·r·우승팀)을 받아 같은 경기를 그림. RPC가 없으면(SQL 적용 전) 예전 공식으로 대체.
- 배포 순서: 사이트 먼저, 그다음 SQL (SQL만 먼저 돌리면 cutover 이후 몇 경기 화면 결과가 정산과 다를 수 있음).
- 지도 HUD: 모두 골인한 뒤 순위가 400m 동률로 섞이던 표시 → 골인 순서대로.

### 9-51. 🏦 이월 상금 시스템 균등 배팅 (v0.217 · 2026-12-05 · 적용자: Claude)
- 운영자 요청: 이월 상금을 시스템이 4팀에 나눠 배팅해 배당을 맞추고, 시스템은 이익도 손해도 가져가지 않으며, 이 자금엔 영주 세금 없음.
- 정산(`supabase/myworld_relay_seed.sql`로 `myworld_relay_settle` 교체): 이월 상금 J → 팀당 s=floor(J/4) 시스템 배팅(나머지는 이월 유지). 세금 = 유저 판돈 P의 10%만. 상금 풀 = 0.9P + 4s. 우승팀 금액(유저 w + 시스템 s) 비율로 분배 → 유저 몫 지급, 시스템 몫은 전액 다음 경기 이월(시스템은 돈을 가져가지 않음). 우승팀에 유저가 없으면 전액 이월.
- 이전 미정산 경기(배팅 있는 것)를 먼저 정산하도록 재귀 처리 → 이월 순서 보장.
- 화면: 팀 배당 = 상금 풀 ÷ (팀 판돈 + s), 팀 카드에 "+🏦s" 표시, 다음 경기 상자에 시스템 균등 배팅 안내.

### 9-50. 🐞 휴업한 내 경기장에 다시 못 들어가던 문제 (v0.216 · 2026-12-05 · 적용자: Claude)
- 🏟️ 버튼은 "가장 가까운 활성 경기장"만 열어서, 주인이 ⏸️휴업하면 목록에도 안 나오고 관리 화면([📍 여기로 이전]·[▶️ 활성화])에 들어갈 수 없었음.
- 수정: 🏟️ 버튼은 내 경기장이 있으면(휴업 중이어도) 내 경기장부터 열고, 목록에도 내 경기장은 "👑 관리 (휴업 중)"으로 항상 표시. (지도 경기장 마커 클릭은 원래 휴업 중에도 열림)

### 9-49. 📢 경기 시작 전체 알림 · 경기장 워프 · 경기장 안전지대 (v0.214 · 2026-12-05 · 적용자: Claude)
- 접속 중인 모든 유저에게 가장 가까운 활성 경기장의 경기 알림 카드(`#relayAlert`): 출발 1분 전(배팅 마감) 12초 · 출발 순간 20초. 경기 시간표가 10분 고정이라 서버 푸시 없이 모든 브라우저에서 동시에 뜸.
- [📺 경기 보러가기 (워프)] → `teleportPlayerTo`로 경기장 트랙 안쪽 잔디밭(가로 ±45m·세로 ±18m 임의 지점)에 워프 후 줌 17. 250m 안이면 [📺 지금 보기](이동 없이 화면만). 배팅 패널 버튼도 멀면 워프.
- 경기장 구역 = 안전지대: 사냥 몬스터 금지(9-48) + **PvP 금지**(공격자나 대상 중 한쪽이라도 구역 안이면 `attackOtherPlayer`·`onOtherPlayerClick` 차단) + 역병 쥐떼가 몰려오지 않고 이벤트 몬스터도 구역 안 플레이어를 쫓지 않음.

### 9-48. 🏟️ 경기장 이전 · 경기장 주변 사냥 몬스터 금지 (v0.212 · 2026-12-05 · 적용자: Claude)
- 경기장 이전: 패널의 주인 전용 [📍 여기로 이전] → 지금 서 있는 **내 영지 칸**으로 무료 이전. 경기 중(시작~95초)·출발 1분 전 불가, 10분에 1번. 서버 `myworld_relay_move` (`supabase/myworld_relay_move.sql`, moved_at 컬럼 추가) — 운영자 승인 후 실행.
- 사냥 몬스터 금지 구역: 경기장 중심 기준 타원(가로 ±161m · 세로 ±76m = 트랙 크기) + 여유 20m. `isInStadiumZone()` / `pushOutsideStadiumZone()`(myworld-app.js)이 relay 모듈의 경기장 목록(`relayApi.getStadiums()`)을 사용.
  - 스폰: `ensureTileMonsters`에서 구역 안 좌표 제외(마지막엔 밖으로 밀어냄). AI: 집·현재 위치가 구역 안이면 밖으로 밀어냄, 구역 안 대상은 추격 안 함, 다음 걸음이 구역 안이면 추격 중단.
  - 황금 고블린·보물 수레·영지 위기 몬스터(도적·골렘·역병 쥐)는 이벤트 몬스터라 이 규칙에서 제외.

### 9-47. 🏟️ 이어달리기를 지도 위에서 (v0.210 · 2026-12-05 · 적용자: Claude)
- 운영자 피드백 "모달로 띄우니까 재미없다" → 경기를 **지도 위 실제 트랙**에서 진행. 경기장 마커 둘레에 타원 트랙(직선 170m×2 + 반지름 52~76m 곡선 · 4레인 · 결승선 · 바통 구역)을 Leaflet 선으로 깔고, 각 팀 현재 주자(56px 스프라이트·팀 번호·바통)와 다음 주자(바통 구역 대기)를 마커로 120ms마다 이동.
- 출발 30초 전 선수 입장 → 경기 → 골인 후 8초 뒤 정리. 화면(줌 14 이상)에 보이는 활성 경기장만 그림. 반칙·사건은 해당 몬스터 머리 위 말풍선 + 효과음, 상단 중계 HUD(`#relayHud`: 경기 번호·순위·최근 해설 2줄, 누르면 배팅 패널).
- 배팅 화면은 화면을 덮는 모달 대신 **왼쪽 아래 패널**(배경 없음 · 지도 조작 가능). 패널의 "📺 지도에서 보기"는 경기장으로 줌 17 이동. 기존 캔버스 중계는 제거.

### 9-46. 🏟️ 몬스터 이어달리기 배팅 경기장 (v0.208 · 2026-12-05 · 적용자: Claude)
- 운영자 결정: 배팅 화폐는 **마이월드 골드(GP)** 그대로. (GP→P→USDT 출금이 가능하므로 실제 돈이 오가는 배팅임을 운영자에게 안내했고, 운영자가 GP로 진행을 선택)
- 개최: 영주가 자기 영지 칸에서 💎마정석 500개(브라우저 차감)로 경기장 1개 개최 → `myworld_relay_open`(서버가 영주 여부 확인). 주인은 ⏸️휴업/▶️활성화 토글.
- 경기: 활성 경기장은 10분마다(경기 번호 = floor(epoch초/600)) 몬스터 4마리×4팀(16종 몬스터 셔플) 400m 이어달리기. 반칙: 바나나·다리 걸기·지름길(심판 적발)·도핑(적발)·깨물기·돌멩이·유니폼 잡기·관중석 쥐 난입·바통 떨어뜨림/쳐내기·부정 출발·결승선 앞 사고.
- 공정성: 우승팀은 서버 SQL `myworld_relay_winner`와 `relay-bet.js`의 `relayWinner()`가 같은 공식(md5 시드 → 팀 전력 50~100 → 전력² 가중 추첨)으로 계산(Python으로 40경기 교차 검증 일치). 브라우저 경기 화면은 그 결과로 끝나도록 연출(우승팀 막판 스퍼트 · 앞선 팀 결승선 앞 사고).
- 배팅: 다음 경기만, 시작 60초 전 마감, 1회 100~200,000 · 경기당 1인 최대 500,000. 브라우저가 잔액 저장 후 `myworld_relay_bet`(서버 gold_balance 확인) → 성공 시 로컬 차감.
- 정산(`myworld_relay_settle`, 경기 시작 90초 후 누구나 호출·1회): 판돈 10% → 경기장 영지 **현재 영주** 세금, 나머지 90% + 이월 상금 → 우승팀 배팅자에게 건 금액 비율대로. 적중자 없으면 이월. 지급은 `myworld_relay_payouts`에 기록 → 브라우저가 `myworld_relay_claim`(1회성)으로 받아 골드 지급(마이월드 골드는 브라우저가 잔액을 저장하는 구조라 서버가 직접 잔액을 바꾸지 않음).
- UI: 오른쪽 🏟️ 버튼 · 지도 경기장 마커 → 모달(생중계 캔버스 트랙·해설·팀 카드·실시간 배당·이월 상금·최근 결과).
- 파일: `assets/js/myworld/relay-bet.js`, `supabase/myworld_relay.sql`(운영자 승인 후 실행), `assets/images/worldmap/relay/stadium.png`(Claude Blender 렌더).

### 9-45. 🛡️ 영지 위기 이벤트: 돈나무 도둑 · 금광 붕괴 · 역병 쥐떼 (v0.205 · 2026-12-05 · 적용자: Claude)
- 공통: `missionState.crisis`(서버 extra_state)에 마지막 접속 시각 `lastActiveAt` 저장 → 접속 시 비운 시간으로 정산, 결과는 "🌙 자리 비운 동안의 영지 소식" 모달. 우하단 🛡️ `#crisisBtn`(영지 위기 🦥🪨☣️) → `#crisisModal`(진행 중 위기·위치 보기·통계).
- 🦥 돈나무 도둑(나무늘보 도적단): 비운 6시간마다 1번(최대 4) 오프라인 습격 → 그 영지 칸 내 경비병·타워 수로 방어 판정(승률 20%+18%/기, 최대 90%), 실패 시 그 나무 가치 -6%. 3시간 이상 비우고 접속하면 실제 도적 3마리가 나무 옆에서 캐는 중(10분) → 1분마다 -2%, 시간 초과 시 추가 -4%. 나무 가치 하락은 누적 최대 -40%(`treeLoss[dbId||id]` → `s.thiefLossPct`, territory-engine `getTreeHarvestValueGp`가 수확 가치에 반영). 처치 보상 900~1,800골드 + 남은 시간(초)만큼 보너스 + 물약.
- 🪨 금광 붕괴: 8시간 이상 비우면 금광 1곳 붕괴(24시간) → `s.collapsed`: 분당 수입(calcIncomePerMinute)·광부 납품 중지, 광부 숨김, 잔해 이미지. 금광 250m 안에 가면 바위 골렘 3마리 → 모두 처치 시 광부 구출 + 하루치 채굴량 보너스(800~25,000골드).
- ☣️ 역병 쥐떼: 4×4 영지 구역(z13) × 6시간 슬롯마다 25% 확률(해시 시드 고정 → 같은 구역 영주는 같은 역병). 내 영지가 역병 구역이면 영지 수입 -30%. 역병 구역 안에서는 쥐가 최대 7마리 계속 몰려옴. 40마리 처치 시 정화(+2,500골드). 근처 300m에 다른 영주(3분 내 갱신)가 있으면 1명당 처치 효율 +50%. 남의 구역 쥐는 마리당 40골드(내 구역 15골드).
  - 한계: 처치 수는 각자 로컬 집계(서버 공유 아님). 진짜 공동 진행도가 필요하면 Supabase 테이블(예: myworld_plague_progress)과 RPC를 추가해야 함 — 운영자 SQL 승인 필요.
- 이벤트 몬스터(`m.crisisKind`)는 자체 AI(`tickCrisisMonster`): 성 안전지대 무시, 나무·금광·플레이어 주변에서 활동, 주변 75m 내 내 타워·경비병이 2.5초마다 지원 사격(최대 HP 4%×기수, 최대 4기).
- 에셋: `monsters/q3d/sloth_thief`, `rock_golem`, `plague_rat`, `worldmap/crisis/rubble.png` (CREDITS.md).
- 테스트: 관리자/로컬 `__crisisTest("thief"|"collapse"|"plague"|"offline", 시간)`.

### 9-44. 🛒 보물 수레 "조금씩 흘리기" 방식 · 🗺️ 지도 다시 펼치기 안내 (v0.200 · 2026-12-05 · 적용자: Claude)
- 운영자 요청: 수레는 웬만하면 못 잡고, 돈과 아이템이 조금씩 바닥에 떨어지게. → HP **공격력×150(최소 120,000)**. 피격 시 0.35초에 1번까지 금화 30~80 + 18% 아이템, 도주 중(플레이어 70m 안) 3.5초마다 금화 15~35 + 6% 아이템. 금화 총량 3,000~4,200에서 소진. 아이템: 물약 1~2(50%)·정령탄 20·화살 20·무기/갑옷 마법서 1·드물게 지도 조각(2%). 💎·✨는 수레를 끝까지 부쉈을 때만.
- 보물 지도를 닫으면 "오른쪽 아래 [🗺️ 보물지도] 버튼 · M 키 · 미션 > 🗺️ 보물찾기로 다시 펼치기" 안내(1회). 버튼 문구를 "보물지도 · 온도"로 명확히. M 키(ㅡ)로 지도 열기/닫기.

### 9-43. 🗺️ 보물 지도 조각 (v0.196 코드 · v0.199 에셋·가방 표시 배포 · 2026-12-05 · 적용자: Claude)
- 사냥 처치 시 3%(황금 고블린 25%, 보물 수레 40%) 확률로 **보물 지도 조각**이 바닥에 떨어짐 → F로 주우면 진행 중인 찾기가 없을 때 바로 지도를 펼침. 조각+진행 중 지도 합계 최대 5.
- 지도를 펼치면 내 위치 반경 250m~1km 임의 지점에 보물 매장(깊은 물 회피, OSRM `nearest`로 걸을 수 있는 길 위로 보정 · 실패 시 원좌표).
- 온도: 22m 🌋바로 여기 / 60m 🔥🔥🔥 / 120m 🔥🔥 뜨거워 / 250m 🔥 따뜻해 / 450m 🌤️ 미지근 / 750m 🌬️ 차가워 / 그 밖 ❄️ 얼음장. 8m 이상 움직이면 "점점 뜨거워진다/식어간다" 추세 표시, 단계가 오르면 머리 위 외침·진동, 따뜻해부터 가까울수록 빨라지는 탐지음.
- 우하단 🗺️ 버튼(`#tmapBtn`)과 보물 지도 모달(`#tmapModal`, 양피지 그림 위 온도 표시·게이지). 22m 안에서 ⛏️ 땅 파기(G 키/ㅎ · 버튼) 2.8초 → 흙더미에서 보물상자가 솟아 열리는 8프레임 연출. 엉뚱한 곳은 허탕(4초 쿨다운, 그 자리 온도 알려줌).
- 보상: 골드 3,000~7,000 + 시작 거리×2(최대 +2,000) 즉시 · 물약 5~10, 무기/갑옷 마법서 1~2 바닥 드롭 · 💎마정석 45% 1개 · ✨보호 주문서 3% · 8% "전설의 보물" 골드 ×2.5.
- 상태는 `missionState.treasureMap`(서버 extra_state)에 저장 → 다른 기기에서도 이어서 찾기. 미션 > 🗺️ 보물찾기 탭: 1·5·15개 단계 보상(15개만 ✨1). 가방 소모품 목록에 지도 조각 표시(openmmo-ui.js).
- 관리자/로컬 테스트: `__giveTreasureMap()` (반경 1km), `__giveTreasureMap(40)` (40m 앞에 매장).
- 에셋: `assets/images/worldmap/treasure/` (CREDITS.md 참고).

### 9-42. 🛒 보물 수레 밸런스·크기 조정 (v0.195 · 2026-12-05 · 적용자: Claude)
- 너무 빨리 털려 재미없다는 피드백 → HP를 공격력×9(최소 6,000)에서 **공격력×30(최소 20,000)**으로 상향, 제한 시간 60→**90초**, 피격 휘청 0.45→0.3초, 흘리는 금화 총량 1,800~2,700→**2,400~3,400**.
- 표시 크기 96px → **70px** (수레를 끄는 고블린이 일반 T1 고블린과 비슷한 크기가 되도록).

### 9-41. 🛒 보물 수레 즉시 등장 · supabase `.rpc().catch` 오류 수정 (v0.194 · 2026-12-05 · 적용자: Claude)
- 보물 수레가 길찾기(OSRM) 응답을 최대 8초 기다린 뒤 등장하던 것을 **즉시 등장 → 등장 후 도로 경로를 받아 합류**로 변경. 강변에서는 물가 조건을 완화, 성 안전지대 안이면 안전지대 바로 바깥(114m)에 등장(v0.193 방식 유지).
- `__spawnTreasureCart()`가 결과 문구를 반환(콘솔·배너): 관리자 아님 / 이미 도주 중 / 등장 자리 없음 / 소환 완료(거리).
- **중요:** supabase-js v2의 `supabase.rpc(...)` 반환값(PostgrestBuilder)에는 `.catch`가 없다 → `.rpc(...).catch(...)`는 즉시 TypeError. v0.192 신규 캐릭터 시작 영지 자동 등극(`completeConquest`)에서 이 오류로 월드 시작 흐름이 중단됨(게임 루프 미가동). 선전포고·공성 보고·영주 상납·시설 소유권 귀속 등 7곳 모두 `.then(null, () => {})`로 교체. **앞으로 rpc에 `.catch` 직접 금지** (`await`+try/catch 또는 `.then(null, fn)` 사용).

### 9-40. 🛒 보물 고블린 수레 (v0.189 · 2026-12-05 · 적용자: Claude)
- 황금 고블린의 동료가 금화 수레를 끌고 **실제 도로**를 따라 도망치는 추격 이벤트. 코드: `myworld-app.js`의 `maybeSpawnTreasureCart` · `tickTreasureCart` · `spillTreasureCoins` · `onTreasureCartLooted`.
- 출현: 일반 몬스터 처치 시 2.5%(6분 쿨다운), 황금 고블린 포획 시 30% 확률로 동료 수레 등장. 테스트: 관리자/localhost 콘솔에서 `__spawnTreasureCart()`.
- 도로 추적: OSRM 공개 서버(`routing.openstreetmap.de` 도보 → `router.project-osrm.org` 차도)로 플레이어 반대편 400~520m 경로를 받아 그 선을 따라 이동, 경로 끝에서 다음 경로를 다시 요청. 경로를 못 받으면 들판 도주(물·성 안전지대 회피).
- 속도: 플레이어 70m 안 시속 12km(도보로 따라잡힘), 70~140m 시속 6km, 140m 밖이면 멈춰서 놀림. 맞으면 0.45초 휘청.
- 금화: 입힌 피해 비율만큼 바닥에 금화(`groundLoot` 새 종류 `kind:"gold"`) 1~3더미로 쏟아짐 → F 키로 주우면 `creditGp`. 모든 피해 경로(평타·스킬·소환 유닛)를 HP 감소로 감지. 3분 보관.
- 수레 파괴(수레째 털기): 3,500~6,000골드 중 60% 즉시 + 40%는 금화 더미 4개로 바닥에, 💎마정석 1~2, 물약 5, ✨보호 주문서 4%. 60초 안에 못 털면 사라짐.
- 퀘스트: 미션 > 🌟 황금 고블린 탭 아래 "보물 고블린 수레" 1·5·12대 단계 보상 (`missionState.treasureCart`). 12대 단계만 ✨보호서 1장.
- 스프라이트: `assets/images/worldmap/monsters/q3d/treasure_cart/` (walk 8 · idle 6 · hit 3 · death 6, 224×224). Quaternius Tribal 고블린 + KayKit 수레(덮개 제거·나무색 보정) + KayKit 금화 더미·황금 보물상자를 Blender로 합성 렌더. 모두 CC0.

### 9-39. ✅ "PC에서 만든 캐릭터가 모바일에서 사라짐"의 진짜 원인 (v0.182 · 2026-12-05 · 적용자: Claude)
- v0.180에서 추가한 오류 표시로 휴대폰에서 **`createCharacter is not defined`** 확인. `hydratePlayerFromCloudRow()`가 존재하지 않는 `createCharacter()`를 호출 → 서버 캐릭터를 처음 불러오는 기기(새 폰·새 브라우저)마다 예외 → 예전엔 `trySupabaseAuth()`의 빈 catch가 삼켜 "캐릭터 없음"으로 보고 생성 화면을 띄웠음. 이미 그 캐릭터가 로컬에 있는 PC는 이 함수를 타지 않아 문제가 안 보였음.
- 수정: `createNewCharacter()`(rpg-system.js의 실제 함수)로 교체.

### 9-38. 휴대폰 접속 시 새 캐릭터 생성 화면이 뜨는 문제 대응 (v0.180 · 2026-12-05 · 적용자: Claude)
- 서버 확인: 원토리 계정(구글 로그인)은 캐릭터가 정상 존재하고 오늘 로그인 기록도 있음. 코드상 로그인 + 서버 캐릭터가 있으면 생성 화면이 뜨지 않으므로, 남은 경로는 (1) 휴대폰이 **다른 계정**으로 로그인했거나 (2) 계정 동기화 중 예외가 나서 `trySupabaseAuth()`의 빈 catch가 조용히 삼킨 경우.
- 수정: ① 동기화 예외를 `state.authSyncError`로 기록하고 캐릭터 미로드면 생성 화면 대신 "다시 시도" 안내(오류 문구 표시). ② 서버에 캐릭터가 없는 계정이면 생성 전에 **"로그인 계정: 이메일 · 이 계정에는 캐릭터가 없습니다"** 확인 화면 + [다른 계정으로 로그인] / [이 계정으로 새 캐릭터 만들기].

### 9-37. 새로 지은 시설이 서버에 저장되지 않던 버그 (v0.179 · 2026-12-05 · 적용자: Claude)
- 서버 확인: sasin의 최근 시설 저장 시각이 전날 저녁에 멈춰 있었음(오늘 심은 묘목 0건).
- 원인: 건설 완료 후 서버 저장 조건이 `res?.struct`(존재하지 않는 필드)를 검사 → 새 시설은 즉시 저장되지 않고, 다음 접속 2.2초 후 `syncMyOwnedUpgradesToCloud()` 일괄 저장 때만 올라감. 그래서 "예전에 심은 나무는 보이는데 방금 심은 나무는 안 보임".
- 수정: `res.structure`로 즉시 `syncStructureStateToDb()` 호출(받은 서버 id를 `dbId`로 보관). 수확·철거 시 `myworld_delete_structure`에 로컬 id 대신 서버 id(`dbId`) 전달 — 남의 화면에 수확한 나무가 계속 남던 문제도 함께 수정.

### 9-36. 관리자 계정 화면에 다른 유저 시설이 안 보이던 문제 (v0.178 · 2026-12-05 · 적용자: Claude)
- 원인: 관리자는 `getActiveTileKeys()`가 불러온 모든 영지를 돌려주므로, 다른 유저 시설 조회의 `tile_key in (...)` 목록이 수백 칸이 되어 요청 URL이 너무 길어 실패 → 관리자(Henry5) 화면에는 sasin의 돈나무 등이 하나도 안 보였음(일반 유저 화면은 정상).
- 수정: 관리자는 내 위치 칸 + 화면 칸만 조회. 모든 경우 60칸씩 나눠 조회하고, 하나라도 실패하면 기존 표시를 지우지 않음.

### 9-35. 다른 유저의 돈나무·시설이 보이지 않던 문제 (v0.176 · 2026-12-05 · 적용자: Claude)
- 서버 확인: 시설 저장은 정상(Henry5 돈나무 65 · 금광 9 · 아처 13 · 캐논 5, sasin 돈나무 40 · 금광 20 등).
- 원인(클라이언트): 리소스 절약용으로 다른 유저 시설은 **내가 그 영지 칸 안에 서 있을 때만** 그렸고, 불러오는 범위도 내 주변 활성 칸뿐이었음.
- 수정: 화면에 보이는 영지(최대 49칸)의 시설까지 불러오고(`structTileSet`), 화면 범위(15% 여유) 안이면 최대 400개까지 표시. 지도 이동·확대 시 다시 그림(`moveend zoomend` 250ms 디바운스). 줌 14 미만에서는 예전처럼 내 시설·현재 칸만.

### 9-34. 다른 유저를 그 사람의 직업 외형으로 표시 (v0.175 · 2026-12-05 · 적용자: Claude)
- 다른 유저 마커가 직업과 무관하게 발키리 스프라이트로 그려지던 문제. `getClassSpriteUrlFor(look, anim, tick)`(내 캐릭터와 같은 직업·성별 지도 시트, 미로딩 시 직업별 대체 스프라이트)로 도보 모습을, `getRiderFrameUrl(look, …)`로 말 탄 모습을 그림. 외형 세부(appearance)는 서버에 저장되지 않아 직업·성별 기본 외형으로 표시.

### 9-33. 기사·사제·음유시인 캐릭터 서버 저장 거부 수정 (DB · 2026-12-05 · 적용자: Claude)
- 원인: `myworld_players_char_class_check` 제약이 `valkyrie_knight/ranger/mage` 3개만 허용 → 나머지 3개 직업은 `myworld_save_player_state`가 실패해 행이 생기지 않았고 다른 유저 화면에 보이지 않았음(9-32의 'sasin' 사례).
- 조치: 운영자 승인 후 프로덕션에서 제약을 6개 직업 모두 허용하도록 교체(`supabase/myworld_char_class_all6.sql`). 적용 직후 sasin(기사) 저장 확인. 새 직업을 추가할 때는 이 제약도 함께 바꿀 것.

### 9-32. 한쪽에서만 상대가 보이는 현상 조사 (v0.174 · 2026-12-04 · 적용자: Claude)
- 사례: Henry5 화면에 'sasin'이 안 보이고 sasin 화면에는 Henry5가 보임. 서버 조회 결과 `myworld_players`에 'sasin' 행이 없음(최근 로그인한 계정 중 `hexdao722`도 행이 없음). 다른 유저 표시는 `myworld_players` 행(위치·updated_at 90초 이내) 기준이므로, 행이 없는 캐릭터는 남에게 보이지 않지만 본인은 남을 볼 수 있음.
- 추정 원인: 신규 캐릭터의 서버 저장(`myworld_save_player_state`)이 실패하는데 클라이언트가 오류를 조용히 무시하고 있었음. 서버 함수 정의는 저장소에 없어 확인하지 못함.
- 수정: 저장 실패 시 콘솔 경고 + 화면 안내 배너(세션당 1회, 서버 오류 메시지 포함)로 원인을 드러내도록 변경.

### 9-31. 보호 주문서가 있어도 인챈트 실패 시 장비가 증발하던 문제 (v0.173 · 2026-12-04 · 적용자: Claude)
- 원인: 인챈트 탭의 "보호 주문서 사용" 체크박스가 기본 해제였고, 강화할 때마다 화면을 다시 그리며 체크가 풀림 → 첫 강화 후 연속 강화는 보호 없이 진행되어 실패 시 파괴.
- 수정: 체크 상태를 `state.useProtectPref`로 기억하고 기본값을 **켜짐**으로. 위험 구간(무기 +6~, 방어구 +4~)에서 보호 없이 강화하려 하면 확인창, 보호 체크인데 보호서가 0장이면 강화를 막고 안내. 안전 구간에서는 보호서를 소모하지 않음(기존과 동일).

### 9-30. 레이드에 공성 병기·경비대 소환 (v0.172 · 2026-12-04 · 적용자: Claude)
- `canSummonArmyHere()`에 레이드 모드 추가(`getRaidSummonState`): 진행 중인 레이드 보스 300m 이내 + 개전 후 + 입장료 결제(또는 소환 영주·무료 레이드)면 소환 허용. 보스를 향해 학익진으로 배치하고 `unit.raidBossId` 기록.
- 유닛 AI: `raidBossId`가 현재 보스와 같으면 보스로 진군 후 공격(투석기 ×2.5 · 이동식 대포 ×1.8 · 경비대 ×1.0, 공성전과 같은 배율). 피해는 모아서 2.5초마다 `myworld_hit_world_boss`로 내 이름으로 반영(기여도 집계). 보스가 사라지면 일반 소환 상태로 돌아감.

### 9-29. 빨간 물약 단축키 · 레이드 보스 애니메이션 복원 (v0.171 · 2026-12-04 · 적용자: Claude)
- ❤️ 빨간 물약: 키보드 **6 / Q**(한글 자판 상태에서도 동작, `e.code` 기준). 누르고 있으면 0.35초 간격으로 연속 사용. 물약 슬롯에 "6" 표시.
- 🐉 레이드(월드) 보스: 지도에 대기 0번 프레임 한 장만 그려 정지 이미지처럼 보였음 → 필드 몬스터와 같은 프레임 애니메이션 복원(`tickWorldBossSprite`, 매 게임 틱). 대기(idle) 반복, 내가 때리면 피격(hit), 반격 시·근처(70m)에 있으면 2.6~4.8초마다 공격(attack) 모션, 플레이어 쪽을 바라봄. 실제 피해 규칙은 변경 없음.

### 9-28. 마이월드 로그인 필수화 (v0.170 · 2026-12-04 · 적용자: Claude)
- 운영자 결정: **로그인하지 않으면 게임에 참여할 수 없음.** 게스트(비로그인) 캐릭터 생성·플레이 경로를 제거. 비로그인 상태로 들어오면 GPS 확인 후 "🔑 로그인 후 플레이할 수 있습니다" 화면에서 멈추고 [Google로 로그인] / [이메일로 로그인 · 회원가입]만 제공(로그인 후 게임으로 자동 복귀). 기기에 남아 있던 예전 게스트 캐릭터도 로그인 전에는 시작되지 않음.
- 랜딩 페이지 안내 배지: "🔑 로그인 · 📍 GPS 허용 필요".

### 9-27. 모바일 로그인 안내 강화 (v0.169 · 2026-12-04 · 적용자: Claude)
- 사례: 구글로 가입한 계정(캐릭터 '원토리', 서버에 정상 존재)이 모바일에서 로그인되지 않아 계속 새 캐릭터 생성 안내가 뜸. 서버 기록상 해당 계정의 마지막 로그인이 전날이라 모바일 로그인이 완료되지 않은 상태였음.
- 게임 로그인 안내에 **Google로 로그인** 버튼 추가(로그인 후 메인 페이지를 거쳐 게임으로 자동 복귀). 카카오톡·인스타 등 앱 안 브라우저를 감지하면 "크롬으로 열기"(안드로이드) / "Safari로 열기"(iOS) 안내.
- 메인 로그인 창: 구글 가입 계정을 이메일·비밀번호로 로그인하려다 실패하면 "Google로 로그인 버튼을 쓰라"는 안내 표시.

### 9-26. 다른 유저 화면에 드래곤 탑승·깃발 변경이 안 보이던 문제 (v0.168 · 2026-12-04 · 적용자: Claude)
- 드래곤: 위치 동기화(`myworld_update_presence`)에는 말 탑승 여부만 있어서 드래곤 탑승이 전달되지 않았음. 다른 유저 조회에 `char_class, gender, dragon_mounted:extra_state->dragonMounted`를 추가하고(실패 시 예전 컬럼으로 재조회), 실시간 행의 `extra_state.dragonMounted`도 반영. 상대가 드래곤 탑승 중이면 드래곤 + 직업별 기수로 표시. 탑승/하차 시 `syncProfileToSupabase()` + 위치 즉시 동기화.
- 깃발: 다른 유저 영지의 깃발을 영지 행(`myworld_territories.flag_*`) 대신 **영주 프로필(`myworld_players.flag_*`) 기준**으로 표시(`refreshOwnerFlagCache`, 30초 캐시). 깃발 변경 시 프로필을 즉시 저장. 커스텀 이미지 깃발만 바뀐 경우에도 다시 그리도록 변경 감지에 `flagImage` 추가.
- 확인 못 한 것: DB 함수 `myworld_update_flag`가 영지 행까지 갱신하는지는 저장소에 정의가 없어 확인하지 못함.

### 9-25. 로그인 안 된 기기에서 새 캐릭터 생성 화면이 뜨는 문제 (v0.167 · 2026-12-04 · 적용자: Claude)
- 증상: PC에 캐릭터가 있는 계정인데 모바일로 접속하면 캐릭터 생성 화면이 뜸.
- 원인(추정): 모바일 브라우저(특히 카카오톡·유튜브 인앱 브라우저)는 로그인 정보가 따로 저장되어 **로그인 안 된 게스트 상태**로 게임에 들어옴 → 게스트는 서버 캐릭터를 조회하지 않으므로 생성 화면이 열림.
- 수정: 게스트이고 로컬 캐릭터도 없으면 생성 화면 대신 "🔑 로그인하고 내 캐릭터 불러오기 / 처음이에요 · 새 캐릭터로 시작" 선택지를 표시. 로그인 버튼은 `index.html?login=1&next=/games/worldmap.html`로 이동하고, 로그인(이메일·구글) 후 자동으로 게임에 돌아옴(`app.js`의 로그인 후 이동 허용 경로에 `/games/worldmap`, `/myworld` 추가). 게스트 캐릭터로 시작하면 로그인 안내 배너를 표시.

### 9-24. 직업별 스킬 · MP 소모 상향 · 빨간 물약 고정 회복 (v0.166 · 2026-12-04 · 적용자: Claude)
- `rpg-system.js`: `SKILLS`를 직업별 30종으로 교체하고 `CLASS_SKILLS`(직업 → 5슬롯), `getClassSkills()`, `skillMpCost()` 추가. 하단 스킬칸은 `applyClassSkillDock()`이 내 직업 스킬로 채우며 키보드 1~5 단축키 지원.
- MP 소모: 고정값(0~95) → **최대 MP 대비 %** (기본기 0%, 2~4번 12~18%, 궁극기 35~40%). 예) 최대 MP 619 캐릭터: 천둥 창격 35 → 74, 메테오 95 → 235. 자연 회복(초당 5)은 그대로.
- 스킬 종류: 공격(`fx`로 기존 slash·lightning·ice·fire·meteor 연출 재사용, `freezeMs` 기절·묶기, `siegeMult` 성채·방어시설 추가 피해) / `heal`(최대 HP %) / `buff`(`player._skillBuff` — `calcDerivedStats`에서 공격·방어 배율 적용).
- ❤️ 빨간 물약: 최대 HP 45% → **레벨 무관 고정 2,500** (`HP_POTION_HEAL`). 상점·도움말·랜딩 문구 갱신.

### 9-23. 다른 기기 접속 시 캐릭터 생성 화면 버그 수정 (v0.155 배포에 포함 · 2026-12-04 · 적용자: Claude)
- 증상: 같은 계정으로 다른 PC에서 접속하면 기존 캐릭터 대신 새 캐릭터 생성 화면이 뜸(서버 데이터는 정상). 그대로 만들면 서버 캐릭터가 덮어써질 위험.
- 원인: 이중 접속 차단(`myworld_claim_session` duplicate) 또는 캐릭터 조회 실패 시 `trySupabaseAuth()`가 캐릭터를 불러오지 않고 끝나는데, 부팅 코드는 `state.player`가 없으면 무조건 생성 화면을 열었음. 또 "강제 종료 후 접속"은 새로고침 후의 새 탭 ID가 아닌 이전 탭 ID로 세션을 가져와 다시 차단될 수 있었음.
- 수정: 이중 접속 차단 중이면 생성 화면을 열지 않음 / `myworld_players` 조회를 4회 재시도, 실패하면 "다시 시도" 안내만 표시 / 서버에 캐릭터가 있는 계정은 생성 확정 시 새로고침으로 기존 캐릭터를 불러옴 / 강제 접속은 새로고침 후 첫 진입에서 `p_force: true`로 세션을 가져옴.

### 9-22. ONETORIA OpenMMO 서비스 종료 · 마이월드 대표 게임 (2026-12-04 · 적용자: Claude)
- 운영자 결정: **ONETORIA OpenMMO 서비스는 운영하지 않음.** `mmo.html`, `openmmo-deploy/`, 게임 허브의 OpenMMO 카드, 마이페이지·관리자의 "원토리상인 좌판 거래 → GP" 기능, SDK `getOpenMMOCharacter()`를 삭제했다. `/mmo`, `/mmo.html`은 마이월드 랜딩(`/myworld.html`)으로 301 이동.
- Supabase의 좌판 거래 테이블·RPC(`claim_openmmo_gold_deposit` 등)는 데이터 보존을 위해 DB에 남겨 두었다(화면에서 호출하지 않음).
- 마이월드가 쓰는 OpenMMO 원작 **아트 에셋**(캐릭터 렌더·말·아이템 아이콘, `assets/images/openmmo/`, `openmmo-ui.js`)은 게임 화면 구성 요소라 그대로 유지한다(서비스와 무관).
- 마이월드를 사이트 대표 게임으로: 인덱스 히어로가 마이월드를 소개하고, 게임 실행 전 랜딩 `myworld.html`(골드→GP 환전, 초보자 가이드, 홍보영상, 게임 방법, 레이드 보스, 바로가기)을 거친다.

### 9-21. 🚶 도보 원정 모드 (2026-12-04 · v0.148 · 적용자: Claude)
- 하단 `🚶` 버튼(`#slotWalk`)으로 켜면 실제 GPS 위치를 계속 송신하며 걸어서 사냥합니다. 캐릭터는 실제 위치를 따라 움직이고, 지도 클릭 이동은 막힙니다(실제 위치 60m 안 목표만 공격).
- 공격력·방어력 ×2 → 이번 원정 2km 걸으면 ×4 (`calcDerivedStats`의 3번째 인자 `walkMult`, GPS 2배와 중복 X).
- 100m당 100 골드, 하루 최대 10km(10,000 골드). 말 탑승 불가.
- 어뷰징 방지: 시속 20km 초과 구간 무효 + 1분 버프 중지, GPS 정확도 50m 초과 측정값 무시, 송신 45초 끊기면 버프 중지.
- 상세 규칙·상수표: `docs/MYWORLD_DEV_GUIDE.md` 2.5절.

### 9-7. 라이선스 주의
- OpenMMO 저장소는 **PolyForm Noncommercial 1.0.0**. 온토리아 적용은 운영자가 저작권자/허락 보유를 확인(2026-12-03)한 것을 전제로 함.
- 말 모델은 별도 **CC BY 4.0** — 출처 표기 유지 필수.
