---
description: ONETORIA 웹 플랫폼(Web) 버전 별도 관리 규칙 (v0.05부터 마이월드 게임 버전과 분리)
globs:
  - "index.html"
  - "mypage.html"
  - "games.html"
  - "tournaments.html"
  - "admin.html"
  - "assets/js/*.js"
  - "netlify/functions/**"
---

# ONETORIA 웹 버전 별도 관리 필수 규칙 (`v0.05`~)

1. **웹 버전은 `v0.05`부터 별도로 관리**합니다 (`v0.05`, `v0.06`, `v0.07`… 배포마다 `+0.01` 증가).
2. 마이월드 게임 버전(`v0.365` 등 `v0.101+`, `+0.001` 증가)과 **절대 혼용하지 않습니다**.
3. 웹 코드 수정·배포 시:
   - 수정된 웹 에셋 캐시 버스터(`?v=0.05` 등)를 최신 웹 버전으로 맞춥니다.
   - Git 커밋 메시지에 `web v0.0x:` 형식으로 버전을 명시합니다.
   - `DEVELOPMENT_GUIDE.md`의 **2.5. 웹 버전 변경 이력 (Web Changelog)** 표에 변경 내용을 기록합니다.
