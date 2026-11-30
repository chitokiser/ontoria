# ONETORIA 개발 가이드 (Development Guide)

> **경로 변경 안내 (2026.11.29)**  
> Google Drive 상위 폴더명이 `G:\내 드라이브\공유문서` → **`G:\내 드라이브\project`**로 변경되었습니다.  
> 모든 로컬 개발·Git 작업·스크립트 실행 시 반드시 아래 최신 경로를 사용하세요.

---

## 1. 로컬 프로젝트 경로

| 구분 | 현재 경로 | 비고 |
| --- | --- | --- |
| **ONETORIA 웹/DAO 프로젝트** | `G:\내 드라이브\project\onetoria` | 구 `G:\내 드라이브\공유문서\onetoria`에서 변경 |
| **OpenMMO 배포 설정 폴더** | `G:\내 드라이브\project\onetoria\openmmo-deploy` | Docker Compose, Nginx, UGP Bridge |
| **OpenMMO 로컬 실행 스택** | `C:\Users\Asus\Desktop\project\onetoria-mmo\OpenMMO` | Docker Desktop 컨테이너 (`localhost:8888`) |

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

> **보안 주의**: `SUPABASE_SERVICE_ROLE_KEY`, OAuth Client Secret, DB 비밀번호, `.env` 파일은 절대 Git에 커밋하지 않습니다 (`.gitignore` 제외 대상).

---

## 3. Supabase SQL 스키마 적용 순서

Supabase SQL Editor에서 아래 순서대로 실행합니다.

1. `supabase/schema.sql` — 기본 테이블, RLS, 게임/DAO 시드
2. `supabase/game_service.sql` — 게임 점수 저장(`onetoria_game_scores`) 및 랭킹 RPC
3. `supabase/referral_mypage.sql` — 추천인 코드/가입 확정/마이페이지 RPC
4. `supabase/economy_v1.sql` — ONETORIA Economy & DAO v1.0 원장, 교환, 대회, 잭팟, DAO 투표, 관리자 RPC
5. (기존 추가 SQL들 적용 후) `supabase/rate_update_1000p.sql` — 충전 1 USDT = 1,000 P / 출금 1,000 P = 0.95 USDT
6. `supabase/daily_missions_push.sql` — 일일 미션(보상 GP·EXP) + 웹 푸시 구독 테이블

---

## 4. ONETORIA Game Economy & DAO v1.0 핵심 정책

- **통합 경제 흐름**: `게임 참여 → GP 획득 → EXP 레벨 성장 → P 교환 → USDT 정산 / DAO 참여`
- **초기 가입 보상**: `Lv.1`, `5,000 GP`, `0 EXP` (최소 보유 의무 `5,000 GP`)
- **GP → P 교환**: `P = floor(max(0, GP - 5,000) * (Level / 2000))`
- **USDT → P 충전**: `1 USDT = 1,000 P` (+100 EXP, `usdt_to_p_rate`)
- **P → USDT 출금**: `USDT = P / 1,000 × 0.95` → `1,000 P = 0.95 USDT` (출금 수수료 5%, `p_to_usdt_divisor` · `p_withdraw_fee_bps`, 관리자 페이지에서 조정 가능)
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

### OpenMMO 로컬 실행 (Docker Desktop)
자세한 실행 및 Cloudflare Tunnel 연결 방법은 [openmmo-deploy/README.md](./openmmo-deploy/README.md)를 참고하세요.

---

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
    - `SUPABASE_SERVICE_ROLE_KEY` — 기존 출금 함수와 동일
  - 테스트: 마이페이지에서 "🔔 미션 알림 켜기" → 즉시 확인 알림 수신 / Netlify 대시보드 Functions → `daily-mission-push` → Run now
