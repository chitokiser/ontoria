# 👑 내 위치 1km가 왕국이 된다! — ONETORIA 마이월드

**지금 당신이 서 있는 1km, 접속하는 순간 영원한 당신의 왕국이 됩니다.** 👑

<p align="left">
  <a href="https://onetoria.netlify.app/games/worldmap" target="_blank">
    <img src="https://img.shields.io/badge/%E2%96%B6_%EC%A7%80%EA%B8%88_%EB%B0%94%EB%A1%9C_%ED%94%8C%EB%A0%88%EC%9D%B4-F59E0B?style=for-the-badge&logoColor=white" alt="지금 바로 플레이" />
  </a>
  <a href="https://onetoria.netlify.app/" target="_blank">
    <img src="https://img.shields.io/badge/%F0%9F%8C%90_ONETORIA_%EA%B3%B5%EC%8B%9D_%EC%82%AC%EC%9D%B4%ED%8A%B8-0EA5E9?style=for-the-badge&logoColor=white" alt="ONETORIA 공식 사이트" />
  </a>
  <a href="https://web.facebook.com/share/r/1DsvZn5aM1/" target="_blank">
    <img src="https://img.shields.io/badge/%F0%9F%8E%AC_%ED%99%8D%EB%B3%B4_%EC%98%81%EC%83%81_%EB%B3%B4%EA%B8%B0-1877F2?style=for-the-badge&logo=facebook&logoColor=white" alt="홍보 영상 보기" />
  </a>
</p>

> ▶ 설치 없이 바로 플레이 (PC/모바일 무료): https://onetoria.netlify.app/  
> 🎬 공식 홍보 영상 보기: https://web.facebook.com/share/r/1DsvZn5aM1/

---

## ⚔️ 게임 소개

- ⚔️ **절대 함락되지 않는 1km 수도에서 시작** *(이미 다른 유저가 있으면 바로 옆 위치의 영주로 시작)*
- 🏰 **주변엔 AI 영주와 실제 유저 영주들**
- 💣 **대포·투석기로 공성전, 선전포고하고 이웃 영지 정복**
- 💰 **돈나무와 금광으로 골드를 모으고 군대 소환**
- ⚽ **이어달리기, 사커리그, 나이트클럽까지 전쟁 말고도 즐길 거리 가득**

**지금 이 순간에도 영토 전쟁은 계속되고 있습니다.**

---

## 🎮 핵심 플레이 흐름

1. **내 위치가 곧 내 수도 (1km × 1km)** — 접속하면 내 실제 위치 중심 1km × 1km가 내 영지(수도)가 됩니다.
2. **절대 빼앗기지 않는 본진** — 처음 점령한 내 수도는 다른 유저가 절대 정복할 수 없습니다.
3. **사냥 → 장비 → 공성 병기** — 몬스터를 사냥해 레벨과 장비를 키우고, 경비병·이동식 대포·투석기를 장만합니다.
4. **약한 영지부터 영토 확장** — 주변의 약한 영지부터 차례대로 점령하며 현실 지도 위에서 나만의 왕국을 넓혀갑니다.

---

## 🛠️ Stack & Docs
- **Frontend:** Static HTML / CSS / Vanilla ES Modules (`index.html`, `myworld.html`, `games/worldmap.html`, `games.html`, `mypage.html`, `admin.html`)
- **Map:** Leaflet + OpenFreeMap 3D Vector Buildings/Roads (현지 낮/밤·날씨·지형 버프 연동)
- **Backend:** **Supabase** (PostgreSQL + Auth + RLS + Realtime)
- **Hosting:** **Netlify** Auto-Deploy (`https://onetoria.netlify.app/`)
- **버전 관리 규칙 (필수 준수):**
  - **ONETORIA 웹 (`v0.05`~, `+0.01` 단위)** 과 **마이월드 게임 (`v0.101`~, `+0.001` 단위)** 은 별도 버전으로 관리합니다.
  - 웹 배포 시 `assets/js/app-shell.js`의 `WEB_VERSION`을 올리면 모든 웹 페이지 **탑 메뉴 왼쪽(`ONETORIA` 옆)** 배지에 자동 반영되며, 커밋은 `web v0.xx: ...` 형식으로 작성하고 `DEVELOPMENT_GUIDE.md` 변경 이력에 기록합니다.
- 개발 문서: [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md)

`#ONETORIA` `#원토리아` `#땅따먹기` `#전략게임` `#위치기반게임` `#브라우저게임` `#shorts`
