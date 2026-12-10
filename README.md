# 🏰 ONETORIA — 마이월드 (My World)

**내 발밑 1km × 1km에서 시작해, 몬스터 사냥과 공성전으로 현실 세계의 영토를 넓혀가는 리얼월드 전략 RPG**

<p align="left">
  <a href="https://onetoria.netlify.app/games/worldmap" target="_blank">
    <img src="https://img.shields.io/badge/%E2%96%B6_%EB%A7%88%EC%9D%B4%EC%9B%94%EB%93%9C_%EB%B0%94%EB%A1%9C_%ED%94%8C%EB%A0%88%EC%9D%B4-F59E0B?style=for-the-badge&logoColor=white" alt="마이월드 바로 플레이" />
  </a>
  <a href="https://onetoria.netlify.app/" target="_blank">
    <img src="https://img.shields.io/badge/%F0%9F%8C%90_ONETORIA_%EA%B3%B5%EC%8B%9D_%EC%82%AC%EC%9D%B4%ED%8A%B8-0EA5E9?style=for-the-badge&logoColor=white" alt="ONETORIA 공식 사이트" />
  </a>
</p>

> 설치 없이 **PC · 모바일 웹 브라우저**에서 무료로 바로 플레이할 수 있습니다.

---

## 🎮 게임 특징

1. **내 위치가 곧 내 수도 (1km × 1km)**
   - 처음 시작하면 유저의 실제 위치를 중심으로 **1km × 1km**가 내 영지(수도)가 됩니다.
   - 만약 그 자리에 이미 다른 유저가 있다면, 바로 옆 위치의 중심으로 영주가 됩니다.
2. **절대 빼앗기지 않는 안전한 본진**
   - 처음 점령한 **내 수도는 다른 유저가 절대 정복할 수 없어** 초보자도 안심하고 성장할 수 있습니다.
3. **주변은 AI 영주와 실제 유저 영주들의 전장**
   - 내 수도 바깥에는 AI 영지(T1~T12)와 실제 다른 유저 영주들이 자리 잡고 있습니다.
4. **사냥 → 장비 → 공성 병기 육성**
   - 몬스터를 사냥해 레벨을 키우면서 장비를 구입·강화하고, **경비병 · 이동식 대포 · 공성용 투석기** 같은 공성장비를 장만합니다.
5. **약한 영지부터 차례대로 영토 확장**
   - 전력을 갖춘 뒤 주변의 약한 영지부터 차례대로 점령해 나가며 현실 지도 위에서 나만의 제국을 확장합니다.

---

## 🛠️ Stack & Docs
- **Frontend:** Static HTML / CSS / Vanilla ES Modules (`index.html`, `myworld.html`, `games/worldmap.html`, `games.html`, `mypage.html`, `admin.html`)
- **Map:** Leaflet + OpenFreeMap 3D Vector Buildings/Roads (현지 낮/밤·날씨·지형 버프 연동)
- **Backend:** **Supabase** (PostgreSQL + Auth + RLS + Realtime)
- **Hosting:** **Netlify** Auto-Deploy (`https://onetoria.netlify.app/`)
- 자세한 개발 아키텍처, Supabase SQL 적용 순서, Economy 정책, 배포 절차는 [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md)를 참고하세요.
