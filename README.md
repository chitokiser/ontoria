# ONETORIA

**PLAY · EARN · WITH ONE TOKEN** — opBNB Chain 기반 글로벌 멀티게임 P2E 플랫폼 & DAO 웹 서비스.

## 로컬 작업 경로 (폴더명 변경 반영)
- **웹 프로젝트 루트**: `G:\내 드라이브\project\onetoria` *(구 `G:\내 드라이브\공유문서\onetoria`에서 변경됨)*
- **OpenMMO 로컬 Docker 경로**: `C:\Users\Asus\Desktop\project\onetoria-mmo\OpenMMO`

자세한 아키텍처, Supabase SQL 적용 순서, Economy v1.0 정책, Git/Netlify 배포 절차는 [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md)를 참고하세요.

## Stack
- Static HTML / CSS / Vanilla ES Modules (`index.html`, `games.html`, `tournaments.html`, `mypage.html`, `admin.html`)
- **Supabase** (PostgreSQL + Auth + RLS) — `supabase/schema.sql`, `game_service.sql`, `referral_mypage.sql`, `economy_v1.sql`
- **Netlify** Auto-Deploy (`https://onetoria.netlify.app/`)
- **OpenMMO** (`openmmo-deploy/README.md`)
