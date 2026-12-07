# 마이월드 (My World) — ONETORIA GPS 영지 전략 RPG 개발 가이드

> **대상 URL:** `https://onetoria.netlify.app/games/worldmap` (`games/worldmap.html`)  
> **장르:** 위치 기반(LBS) 실시간 전략 시뮬레이션 + 타워 디펜스 + 방치형 자원 관리 + OpenMMO RPG  
> **핵심 재화:** `GP (Game Point)`

이 문서는 다른 개발자들이 **마이월드(My World)** 의 아키텍처, 좌표/타일 수학 공식, 수역(바다·강·호수) 판별, 영지 점령 및 자원 이전 규칙, 돈나무 가치 상승 알고리즘, OpenMMO RPG/인챈트 시스템, 에셋 경로, Supabase 스키마를 빠르게 이해하고 확장할 수 있도록 작성된 공식 개발 가이드입니다.

---

## 1. 아키텍처 및 파일 구조

```text
onetoria/
├── games/
│   └── worldmap.html                     # 마이월드 메인 진입점 (UI, HUD, 모달, 스타일)
├── assets/js/myworld/
│   ├── tile-math.js                      # Zoom 15 타일 좌표/크기 공식, 인접 판정, 바다·강·호수 분류기
│   ├── rpg-system.js                     # OpenMMO 기반 캐릭터 생성, 레벨업/스탯, 인벤토리, +15 인챈트
│   ├── territory-engine.js               # 영지 점령, 몬스터 티어, 돈나무 가치 진화, 금광/광부, 항구/무역선, 타워/경비대
│   └── myworld-app.js                    # Google Maps(Leaflet) 통합, 발키리 조작, HUD/모달 바인딩, 저장/동기화
├── supabase/
│   └── myworld_renewal.sql               # Supabase PostgreSQL 테이블, RLS, RPC (영지/시설/RPG/GP 연동)
└── docs/
    └── MYWORLD_DEV_GUIDE.md              # 본 개발 가이드
```

---

## 2. Zoom Level 15 영지 타일 수학 공식

마이월드의 모든 영지는 **Web Mercator Slippy Map Zoom Level 15** 타일 1칸을 1개 영지 블록(적도 기준 약 `1.22 km × 1.22 km`)으로 정의합니다.

### 2.1 타일 한 변 길이 계산 공식

특정 위도($\phi$)와 줌 레벨($z = 15$)에서 타일 1개의 실제 한 변 길이(m):

$$\text{타일 길이(m)} = \frac{40,075,016.686 \times \cos(\phi \cdot \frac{\pi}{180})}{2^{z}}$$

- `assets/js/myworld/tile-math.js` → `getTileLengthMeters(lat, zoom = 15)`
- 예: 서울(위도 37.5665°, z=15) → 약 **969.6 m × 969.6 m**
- 예: 하노이(위도 20.9808°, z=15) → 약 **1,141.7 m × 1,141.7 m**
- 예: 적도(위도 0°, z=15) → 약 **1,222.99 m × 1,222.99 m**

### 2.2 위경도 ↔ 타일 좌표 변환

```js
// (lat, lng) -> { z: 15, x, y, key: "15:x:y" }
const n = Math.pow(2, z);
const x = Math.floor(((lng + 180) / 360) * n);
const latRad = (lat * Math.PI) / 180;
const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
```

### 2.3 인접 영지 이동 및 정복 규칙

- 플레이어 캐릭터(발키리)는 **내가 소유한 영지**, **내 영지와 8방향으로 인접한 영지**(`|dx| <= 1 && |dy| <= 1`), 그리고 **내 현재 실제 GPS 위치 영지(`gpsTileKey`)** 로만 이동할 수 있습니다.
- 인접 영지 및 현재 GPS 위치 영지가 **AI 영지**이든 **다른 유저의 영지**이든 이동, 사냥, 실시간 PvP 교전, 성 공략(점령)이 가능합니다.

### 2.4 필수 GPS 권한 게이트 & 현장 접속 전투력 2배 버프

- **필수 위치 허용 게이트 (`#gpsGateModal`):** 게임 접속 시 브라우저 위치 권한(`navigator.geolocation`)을 허용해 실제 GPS 좌표를 수신해야만 게임이 시작됩니다.
- 수신된 실제 GPS 좌표가 속한 타일(`gpsTileKey`)과 현재 플레이어가 전투 중인 타일이 일치할 경우:
  - **해당 영지 내에서만 전투력(ATK) 2배 (`× 2.0`) 적용**
  - HUD에 `📍 현장 GPS 전투력 2배` 배지가 활성화됩니다.

### 2.5 🚶 도보 원정 모드 (Walk Mode) — v0.148, 적용자: Claude

유저가 **실제 위치를 계속 송신하며 직접 걸어서** 몬스터를 잡는 모드입니다. 하단 퀵슬롯 `🚶`(`#slotWalk`) 버튼으로 켜고 끕니다.

| 항목 | 규칙 | 코드 상수 (`myworld-app.js`) |
| --- | --- | --- |
| 위치 송신 | 켜는 순간 `navigator.geolocation.watchPosition` 시작, 첫 수신 시 캐릭터를 실제 위치로 이동. 이후 캐릭터가 실제 위치를 따라 걸어감(150m 이상 차이 나면 순간 이동) | — |
| 공격력·방어력 버프 | **×2.0으로 시작 → 이번 원정 누적 2km에서 ×4.0** (선형 증가, 0.1 단위). ATK·DEF 모두 적용. GPS 현장 2배와 **중복되지 않고 큰 쪽** 적용 | `WALK_BUFF_MIN = 2`, `WALK_BUFF_MAX = 4`, `WALK_BUFF_FULL_M = 2000` |
| 골드 보상 | 인정된 이동 거리 **100m마다 100 골드** (`creditGp`, 사유 `myworld_walk_reward`) | `WALK_STEP_M = 100`, `WALK_GOLD_PER_STEP = 100` |
| 하루 한도 | **하루 최대 10km(=10,000 골드)**까지만 골드 보상. 한도 이후에도 버프는 유지. 날짜·누적은 `player.walkDay` / `player.walkDayM` (서버 `extra_state` 저장) | `WALK_DAILY_CAP_M = 10000` |
| 말 탑승 | **불가** — 켤 때 자동 하차, 모드 중 🐴 버튼은 거부, 말고삐 구매 시에도 탑승하지 않음 | — |
| 이동·공격 제한 | 지도 클릭 이동 불가. 몬스터·성·타워·PvP 추격은 **실제 위치 60m 이내 목표만** 허용(`walkBlocksTarget`), 60m 밖으로 끌려가면 추격 취소 후 복귀(`walkLeashTick`) | `WALK_LEASH_M = 60` |
| 어뷰징 방지 ① 속도 | 두 측정값 사이 속도가 **시속 20km 초과**면 그 구간 거리·골드 무효 + **1분간 버프 중지**(차량·순간이동 의심) | `WALK_MAX_SPEED_KMH = 20`, `WALK_OVERSPEED_PAUSE_MS = 60000` |
| 어뷰징 방지 ② 정확도 | GPS 정확도(`coords.accuracy`) **50m 초과** 측정값은 무시, 8m 미만 움직임은 GPS 흔들림으로 보고 누적하지 않음 | `WALK_MAX_ACC_M = 50`, `WALK_MIN_SEG_M = 8` |
| 어뷰징 방지 ③ 송신 끊김 | 위치 수신이 **45초 이상 끊기면** 버프 일시 중지(×1) | `WALK_STALE_MS = 45000` |
| 화면 | 하단 `#walkHud` 패널: 현재 배율·이번 원정 거리·속도·오늘 보상(km/골드) 진행바. 좌상단 HUD에 `⚔️ATK (x배) 🛡️DEF (x배)` 표시 | — |

- 전투 계산: `calcDerivedStats(player, isGpsLocalBuff, walkMult)` (`rpg-system.js`) — `atk = baseAtk × max(GPS?2:1, walkMult)`, `def = baseDef × walkMult`. 신규 전투 코드에서도 반드시 `getWalkBuffMult()`를 세 번째 인자로 넘기세요.
- 한계: 거리·한도 판정은 클라이언트에서 이루어집니다. 서버 검증(RPC)이 필요해지면 `myworld_walk_reward` 사유의 골드 저널을 기준으로 일일 합계를 서버에서 다시 제한하세요.

### 2.6 🐉 드래곤 고삐 (Dragon Mount) — v0.151, 적용자: Claude

| 항목 | 규칙 | 코드 상수 (`myworld-app.js`) |
| --- | --- | --- |
| 구매 조건 | **영지 10개 이상** 보유한 영주만, 🧙‍♂️ 희귀 아이템 상인(`openRareMerchantModal`, 레이드 1시간 전~후 1시간 개장) 맨 위 `🐉 드래곤 고삐` 행에서 **💎 마정석 500개**로 구매 (`buyDragonReins`). 1회 구매로 영구 보유 | `DRAGON_MIN_TERRITORIES = 10`, `DRAGON_REINS_STONE_COST = 500` |
| 탑승 | 하단 `🐉`(`#slotDragon`) 버튼으로 탑승/하차 (`setDragonMounted`). 말과 동시 탑승 불가(서로 자동 해제), 🚶 도보 원정 모드 중 탑승 불가, 사망 시 자동 하차 | — |
| 속도 | **시속 100 km/h** (도보 20 × 5). 하늘을 날아 **깊은 물·얕은 물 영향 없음**(배 불필요), 초록 물약 배율은 적용하지 않음 | `DRAGON_SPEED_MULT = 5` |
| 비용 | 비행 **10m당 10 골드** (사유 `myworld_dragon_ride`). 골드 부족 시 자동 하차 | `DRAGON_GOLD_PER_10M = 10` |
| 화염 공격 | 탑승 중 몬스터·PvP·적 타워/경비대·캐슬·월드 보스 공격이 모두 **🔥 화염 브레스**(불덩이 투사체 + 폭발 연출, `dragonFireMult`) — **피해 ×1.5**, 사거리 **최소 20m**, 활 장착 시에도 **화살 소모 없음** | `DRAGON_FIRE_MULT = 1.5`, `DRAGON_FIRE_RANGE_M = 20` |
| 공성 | 탑승한 채로 선전 포고·캐슬 공격·수비대 공격 모두 가능 | — |
| 저장 | `player.hasDragonReins`, `player.dragonMounted` (서버 `extra_state`) | — |
| 표시 | 내 캐릭터는 검은 드래곤(`monsters/dragon_black` 프레임) 위에 기수가 탄 모습, 공격 시 드래곤 공격 프레임. 다른 유저 화면에서는 아직 도보로 보임(실시간 위치 테이블에 탈것 종류 컬럼 없음) | — |

- 💎 마정석 500개는 희귀 자원 정책(6.1)상 큰 소모처입니다. 가격·조건을 바꿀 때는 6.1 표와 9.1 변경 이력을 함께 갱신하세요.
- 드래곤 스프라이트 원본(Sketchfab Black Dragon)의 라이선스·제작자 확인이 아직 필요합니다(`assets/images/worldmap/monsters/dragon_black/CREDITS.md`).

### 2.7 🎁 바닥 드롭 아이템 · 줍기 · 사망/부활 · 전투 연출 — v0.152, 적용자: Claude

| 항목 | 규칙 | 코드 (`myworld-app.js`) |
| --- | --- | --- |
| 몬스터 드롭 | 처치 시 물약·마정석·무기/갑옷 마법서·보호 주문서·장비가 **바닥에 흩어져 떨어짐**(2~6m 반경, 떨어지는 연출). 골드·경험치·토큰·세금은 기존처럼 즉시 처리. 몬스터 드롭은 **2분** 뒤 사라짐(마지막 15초 깜빡임) | `spawnGroundLoot`, `GROUND_LOOT_TTL_MS = 120000` |
| 유저 사망 드롭 | 쓰러지면 **물약·정령탄·화살 15%** + **미장착 장비 1개**를 그 자리에 떨어뜨림(장착 장비는 안전). **10분** 보관, 부활 후 돌아가서 줍기 | `dropPlayerLootOnDeath`, `GROUND_LOOT_DEATH_TTL_MS = 600000` |
| 직접 버리기 | 가방 장비 상세의 `⬇️ 바닥에 버리기` (장착 중 불가, 10분 보관) | `[data-drop-ground]` |
| 줍기 | **F 키**(한글 자판 `ㄹ`도 동작) · 주울 게 있으면 뜨는 `🖐️ 줍기 F` 버튼 · 바닥 아이템 클릭(멀면 걸어가서 자동 줍기). 반경 **20m** 안 아이템을 한 번에 줍고 캐릭터 쪽으로 빨려드는 연출. 가방 24칸이 차면 장비는 남겨 둠 | `pickupNearbyLoot`, `GROUND_LOOT_PICK_RANGE_M = 20`, `#lootPickBtn` |
| 표시 | 아이템 아이콘 + 등급색 발광(일반 흰색·희귀 파랑·영웅 보라·전설 금색), 장비는 빛기둥과 이름 표시, 소모품은 수량 배지. 바닥 아이템은 **내 화면 전용(로컬)** — 다른 유저에게는 보이지 않음 | `.ground-loot` CSS |
| 신규 에셋 | `assets/images/openmmo/items/loot_bag.webp`(돈주머니, Blender 렌더) · `protect_scroll.webp`(황금빛 보호 주문서 — 기존 갑옷 마법서 아이콘을 재채색·발광 처리) | — |
| 사망·부활 버그 수정 | 사망 처리 중 효과음 함수 오류(`soundEnabled` 미정의, v0.151에서 수정) 등으로 부활 창이 안 뜨면 새로고침해야 했던 문제 → **부활 창을 가장 먼저 띄우고**(`showDeathModal`), 사망 중인데 창이 닫혀 있으면 게임 틱마다 다시 띄움. 부활 창 `z-index: 3000` | `showDeathModal` |
| 공성 틱 오류 수정 | 선전포고 준비/진행 중 정의되지 않은 `castleMarkers` 참조로 매 틱 오류 → 이동·몬스터 처리까지 멈추던 문제를 `tileLayers.get(tk).castleMarker`로 수정 | — |
| 전투 연출 | `assets/js/myworld/combat-fx.js`: 피해 숫자 팝업(치명타 `CRITICAL!` 확대·흔들림), 타격 스파크·충격파, 맞은 대상 번쩍임·넉백, 몬스터 공격 시 돌진 + 할퀴기 자국, 유저 피격 시 붉은 화면 테두리 + 캐릭터 흔들림(피해 비율만큼 강하게), 스킬 시전 마법진·화면 색 번쩍임·스킬별 잔상(번개 다중 낙뢰·빙결 파편·화염 잔불·메테오 균열·베기 궤적), 처치 시 금화 튐·영혼 상승. 요소 수 상한 140, `prefers-reduced-motion` 존중 | `fxDamageNumber`, `fxImpact`, `fxKnockback`, `fxLunge`, `fxPlayerHurt`, `fxSkillCast`, `fxKill` |
| T1~T9 몬스터 애니메이션 | 2D·저해상도 13종을 **3D 골격 애니메이션 렌더**로 교체(대기 6 · 걷기 6 · 공격 6 · 피격 3 · 사망 6프레임, 224px, 3/4 우측 시점). Quaternius Ultimate Monsters(CC0) 9종 + KayKit Skeletons(CC0) 4종. 이름 일부를 모델에 맞게 변경(7.1 표). 스탯·키는 그대로 | `assets/images/worldmap/monsters/q3d/<key>/`, `CREDITS.md` |

---

## 3. Google Maps 기반 수역 구분 (바다 · 강 · 호수 · 해안)

- 기본 지도는 Google Maps 타일(`mt{s}.google.com/vt/lyrs=m` 일반지도, `lyrs=y` 하이브리드 위성지도, `lyrs=p` 지형도)을 Leaflet으로 렌더링합니다.
- `tile-math.js`의 `classifyTileTerrain(tile)`은 OpenStreetMap Overpass API를 비동기 조회(타일별 `localStorage` 캐시 적용)하여 각 타일의 수역 타입을 5종으로 구분합니다:
  1. `COASTAL` (🏖️ 해안 / 바다 인접) — **항구(Harbor) 건설 가능**, 해상 무역선 운항
  2. `SEA` (🌊 바다) — 해상 무역 항로 구역
  3. `RIVER` (🏞️ 강) — 내륙 수로 표시 및 내륙 항구/수변 보너스
  4. `LAKE` (💧 호수) — 호수 수변 표시
  5. `LAND` (⛰️ 육지) — 일반 영지 (돈나무/금광/타워/경비대/상점 건설)
- **무역항 수변 밀착 & 무역선 100% 수면 운항 규칙:**
  - 무역항(`HARBOR`) 배치 시 Overpass `out geom`으로 조회한 실제 해안선·강·운하 수로 좌표로부터 **70m 이내(물과 직접 인접)** 에서만 설치가 허용됩니다.
  - 무역선은 원형 궤도로 육지를 넘지 않고, 추출된 **실제 수로 폴리라인(`waterRoute`) 위에서만 100% 물에 접해 왕복 운항**합니다.
- 네트워크 지연이나 API 한도 초과 시에도 게임이 멈추지 않도록 즉시 동작하는 결정론적 폴백 분류기를 내장하고 있습니다.

---

## 4. 영지 점령 · 몬스터 티어 · 소유권 이전

### 4.1 최초 접속 및 본진(수도) 점령

- 플레이어가 접속한 GPS 위치의 타일에는 **성(Castle)** 이 배치되어 있습니다.
- 플레이어가 보유한 영지가 0개일 때 첫 영지는 **1티어(T1) 몬스터**가 지키고 있어 누구나 쉽게 점령할 수 있습니다.
- 성 HP를 0으로 만들어 점령하면:
  1. 해당 영지가 플레이어 소유로 각인되며 첫 영지는 **본진(수도)**으로 지정됩니다.
  2. **기본 돈나무 5그루 + 금광 1개**가 즉시 자동 설치되어 수익을 생산합니다.

### 4.2 점령 수에 따른 몬스터 티어 · AI 성 체력 · 기본 수비대

주인이 없는 AI 성에도 티어별로 **기본 수비 타워(아처/캐논)와 성 수비 경비병(Knight)** 이 배치되어 있으며, 플레이어가 접근하면 실제로 반격 사격을 가합니다.

| 내 보유 영지 수 | 다음 AI 영지 티어 | AI 성 체력 (HP) | 기본 성 수비대 | 대표 몬스터 (HP / ATK) |
|---|---|---|---|---|
| 0개 (첫 영지) | **Tier 1** | **12,000 HP** | 아처 타워 2 · 경비병 3 | 고블린(1,400/115), 코볼트(1,750/135) |
| 1 ~ 2개 | **Tier 2** | **28,000 HP** | 아처 2 · 캐논 1 · 경비병 4 | 오크 전사(3,600/220), 해적(4,200/245) |
| 3 ~ 4개 | **Tier 3** | **55,000 HP** | 아처 3 · 캐논 1 · 경비병 5 | 오크 대장(7,800/350) |
| 5 ~ 6개 | **Tier 4** | **95,000 HP** | 아처 3 · 캐논 2 · 경비병 6 | 테라클래시(14,500/520), 드래곤(18,500/600) |
| 7개 이상 | **Tier 5 (RAID)** | **160,000 HP** | 아처 4 · 캐논 3 · 경비병 7 | 바르칸 군주(32,000/820) |

- **공성 전체 어그로 & 아군 가드 합동 참전 & 수비대 방어막:** 플레이어가 적 성(Castle)을 공격하면 해당 영지 내 **모든 경비병과 몬스터가 합심하여 어그로 상태**로 플레이어를 추격·공격하며, 동시에 **내가 보유한 가드(경비대)들도 공성전에 자동 출동**해 함께 적 성을 공격합니다. 수비대 생존 시 성은 피해 50% 방어막을 유지합니다.
- **현실 거리 기반 정밀 속도 · 100m 이탈 복귀 · 밀착 근접 전투:**
  - 몬스터 이동 속도: **평균 시속 17 km/h** (`4.72 m/s`, 160ms 틱당 `0.76m`), 일반 어그로 반경 **`100m`** (**유저가 100m 반경을 벗어나 도망가면 추격을 중단하고 원래 위치로 복귀**, 단 캐슬 공성 중에는 합심 방어).
  - 아군 가드 시각 식별: 내 경비대는 **에메랄드/시안 발광 링 + `⚔️ [아군] 가드 Lv.N` 배지**, 적 경비병은 **`🔴 적 경비병`** 으로 명확히 구분.
  - 밀착 근접 교전 사거리: 칼을 든 모든 근접 유닛(플레이어·경비병·근접 몬스터) 사정거리 **`2m`** 통일 (자동 추격 후 2m 밀착 시 검격 이펙트 `slash-arc`)
- **가드 개별 업그레이드 (`Lv.1 → Lv.10`):** 내 가드 클릭 시 개별 업그레이드 가능 (공격력/체력 대폭 상승 + `Lv.4+` `2_KNIGHT`, `Lv.7+` `3_KNIGHT` 외형 진화).
- **전투 HP/MP 밸런스:** 전투 중(피격/공격 후 6.5초)에는 **HP 자연 회복이 중단**되며, 비전투 시 초당 `+12 HP`, MP는 초당 `+5 MP`만 회복됩니다. 스킬 사용 시 `35 ~ 95 MP`가 즉시 소모되며, HP가 0이 되면 영지 외곽으로 강제 후퇴합니다.

- 타 유저 영지 성 체력: `12,000 + Tier × 8,000 HP`
- AI 성 수비 타워/경비병은 클릭 또는 광역 스킬로 개별 격파할 수 있으며 처치 시 GP와 EXP를 획득합니다.
- **내 점령 영지 몬스터 리스폰 & 타워 규칙:** 내가 점령한 영지 내부에서도 10초 주기로 몬스터가 리스폰되며, 리스폰 몬스터의 티어는 **내 총 점령 영지 수(영지 크기)에 비례**해 상승합니다(`1개: T1`, `2~3개: T2`, `4~5개: T3`, `6~8개: T4`, `9개 이상: T5`). **내 공격 타워(아처·캐논)는 내 영지의 몬스터를 공격하지 않으며** 침입 적/타 유저 방어 전용으로 동작합니다.
- **내 점령지 깃발 & 통합 국경선:** 점령한 영지의 성에는 영주 깃발(`🚩 닉네임`)이 게양되며, 인접한 내 영지들을 하나로 묶는 **외곽 통합 황금 국경선(Empire Border)** 이 자동 렌더링됩니다.
- **광부 채굴·성 납품 루프:** 금광의 광부(`villager`)는 금광에서 채굴 후 금화(`🪙`)를 들고 영지 중앙의 **성(Castle)까지 직접 운반하여 GP/골드를 납품**한 뒤 다시 금광으로 복귀합니다.

### 4.3 타 유저 영지 점령 시 자원 귀속

- 내 영지와 인접한 **다른 유저의 영지**로 이동해 경비대/타워/성을 격파하고 점령에 성공하면:
  - 영지 소유권이 새로운 영주(공격자)로 즉시 이전됩니다.
  - 해당 영지에 설치되어 있던 **모든 돈나무, 금광, 항구, 타워, 경비대, 상점 자원 역시 새로운 영주의 소유**가 됩니다.

### 4.4 미점령 영지 리소스 최적화 (전장의 안개 · Lazy Loading 정책)

- **첫 본진 점령 전 (보유 영지 0개):** 현재 접속한 GPS 시작 영지 **1칸**만 렌더링 및 몬스터 스폰 (주변 미점령 타일 비표시).
- **영지 점령 후 (보유 영지 1개 이상):** **내 영지**와 **8방향 인접 정복 가능 영지**의 경계선·성(Castle)만 렌더링하며, 도달 불가능한 외곽 타일은 지도에서 자동 언로드(Culling)합니다.
- **몬스터·타 유저 시설 지연 로드 (Lazy Load):** 미점령 인접 영지의 몬스터와 타 유저 영지 내부 시설은 **플레이어가 해당 영지에 직접 진입했을 때만** 스폰·렌더링하여 DOM/CPU/네트워크 리소스를 최소화합니다.
- **성(Castle) 에셋 투명 배경:** `중세 판타지 성채 게임 아이콘.png`는 외곽 흰색 배경을 투명(Alpha) 처리 및 여백 크롭하여 Google Maps 위에서 이질감 없이 표시됩니다.

---

## 5. 영지 경제 · 돈나무 가치 진화 · 시설 한도

### 5.1 영지당 최대 시설 한도

| 시설 | 영지당 최대 수량 | 기본 지급 | 건설 비용 (GP) | 주요 역할 |
|---|---|---|---|---|
| 🌳 돈나무 묘목 (Money Tree) | **50그루** | 첫 본진 점령 시 5그루 (미성장) | **1,000 GP** | 상점 1,000 GP 묘목 구매 시 기존 모든 돈나무 **+100 GP씩** 성장 (`1.png`~`11.png`) |
| ⛏️ 금광 (Gold Mine) | **4개** | 첫 본진 점령 시 1개 | 500 GP | 광부(Villager) 자동 채굴 (최대 20명), 매장량 `5,000~500,000 GP` |
| ⚓ 항구 (Harbor) | **2개** (바다/해안/강 수변 70m 이내) | - | 800 GP | 분당 무조건 수익 제거 · 신규 항구(800 GP) 개설 또는 선박(무역선 300 GP / 고깃배 180 GP, 최대 20대) 생성 시 **비용의 1/10 GP씩 무역 배당 누적** (`💰 무역 배당 수령`) |
| 🏹 아처 타워 | **6개** | - | 300 GP | 빠른 연사 방어 (**사거리 30m**), 타 유저 화면에 실시간 동기화 |
| 💣 캐논 타워 | **4개** | - | 450 GP | 강력한 광역 포격 방어 (**사거리 30m**), 타 유저 화면에 실시간 동기화 |
| 🛡️ 경비대 (Knight) / 공성병기 | **6명** (+ 본진 대포·투석기) | - | 350 GP~ | 영지 순찰, 침입자 요격, 본진 이동식 대포/공성 투석기 생산 |

- **상점(`SHOP`) 시설 제거 (`v2.3.0`):** 영지 내 상점 건물은 당장 불필요하여 건설 목록에서 제거되었습니다.
- **말 탑승 유지비 (`v2.3.0`):** 말 탑승 중 **분당 `10 GP`** 가 자동 차감되며, 보유 GP가 `10 GP` 미만이면 탑승 불가 및 자동 하차됩니다.
- **자유 위치 배치 정책:** 아처 타워, 캐논 타워, 금광, 기사 경비대, 돈나무, 항구 등 모든 시설물은 건설 버튼 선택 후 **배치 모드(Crosshair)**로 전환되며, **내가 점령한 영지 내부의 원하는 좌표(클릭 위치)**에 정확히 배치할 수 있습니다. (내 영지 바깥 클릭 시 배치 차단)

### 5.2 돈나무 성장 정책 & 이미지 단계 변화 (`1.png` ~ `11.png`)

- **신규 영지 점령 시 미성장:** 유저가 신규 영지를 점령해 자동 설치되는 기본 돈나무 5그루는 글로벌 구매 순번(`globalTreeCount`)을 증가시키지 않으므로, 영지 점령만으로는 기존 돈나무가 성장하지 않습니다.
- **상점 묘목 구매 시 `+100 GP` 성장:** 나를 포함한 **누군가가 상점에서 `1,000 GP`를 지불하고 새 돈나무 묘목을 구매·식재할 때마다**, 그 이전에 심어진 모든 기존 돈나무의 가치가 **`+100 GP`씩** 성장합니다.
- 단계(`stage`, 1~11) 및 성장 가치 공식:
  ```js
  // afterCount = globalPurchasedTreeCount - tree.plantOrder
  // growthGp   = afterCount * 100   (신규 묘목 1,000 GP 구매 1회당 +100 GP 성장)
  const TREE_STAGE_GROWTH_GP = [0, 100, 300, 600, 1000, 1500, 2100, 2800, 3600, 4500, 5500];
  // stage = 1..11 -> 이미지: assets/images/worldmap/tree/{stage}.png
  // 수익 배율: 1 + growthGp / 1000
  ```

### 5.3 금광 매장량 · 광부 추가 고용 · 시설물 삭제

- **금광 랜덤 매장량:** 금광을 개설할 때 매장량(`reserve_max_gp`)이 **`5,000 ~ 500,000 GP`** 사이에서 랜덤으로 결정됩니다.
- **광부 고용 (최대 20명):** 기본 광부 1명이 배치되며, 금광 클릭 시 열리는 시설 관리 모달에서 **최대 20명까지 추가 고용(`250 GP / 명`)** 할 수 있습니다.
- **채굴 공식:** 광부 1명은 하루에 해당 금광 **초기 매장량의 `1 / 2000`** (`reserve_max_gp / 2000 GP/일`)을 채굴하여 영지 중앙의 성으로 운반합니다. 매장량이 `0`이 되면 고갈되어 채굴이 중단됩니다.
- **영주 시설물 삭제(철거):** 내 영지의 모든 시설물(돈나무, 금광, 항구, 타워, 경비대, 상점)은 클릭 시 열리는 시설 관리 모달에서 **삭제(철거)** 할 수 있습니다.

---

## 6. OpenMMO 기반 RPG 시스템 (`rpg-system.js`)

`https://github.com/Julian-adv/OpenMMO` 구조를 참고하여 다음 4가지 핵심 RPG 시스템을 내장합니다:

1. **캐릭터 생성 (Character Creation):** 닉네임 + 발키리 클래스 선택
   - `valkyrie_knight` (성기사 발키리): 높은 HP/DEF, 근접/공성 특화
   - `valkyrie_ranger` (레인저 발키리): 높은 치명타/공속, 사냥 특화
   - `valkyrie_mage` (마법사 발키리): 높은 MP/스킬 위력, 광역 제압 특화
2. **레벨업 & 스탯 배분:** 레벨업당 자유 스탯 포인트 `+5` 지급 (`STR`, `DEX`, `VIT`, `INT`)
3. **인벤토리 & 장비 슬롯:** 무기(`weapon`), 갑옷(`armor`), 투구(`helmet`), 반지(`ring`), 소모품(HP 포션, 강화석, 보호 주문서)
4. **무기 마법서 · 갑옷 마법서 분리 인챈트 (`+0` → `+15`) & 안전 강화/파괴 규칙:**
   - **무기(`weapon`):** **📜 무기 마법서** 사용 · **안전 인챈트 `+5`까지 100% 성공** · `+6`부터 확률 점차 하락(`65% → 4%`), **실패 시 무기 파괴(증발)**!
   - **갑옷/방어구(`armor`, `helmet`, `ring`):** **🛡️ 갑옷 마법서** 사용 · **안전 인챈트 `+3`까지 100% 성공** · `+4`부터 확률 점차 하락(`65% → 3%`), **실패 시 장비 파괴(증발)**!
   - **✨ 보호 주문서**를 체크하고 인챈트하면, 안전 구간을 넘긴 강화가 실패해도 **장비가 파괴되지 않고 현재 강화 수치를 그대로 유지**합니다(주문서 1장 소모, 성공해도 소모). 안전 구간 이내 강화에는 소모되지 않습니다. 희귀 자원이므로 **6.1 희귀 자원 정책**을 반드시 따를 것. 장착 중이 아닌 불필요한 장비는 인벤토리에서 **상점 매각(`GP` 환급)** 할 수 있습니다.
5. **사망 패널티 & 마정석 10개 즉시 부활:**
   - 유저 사망(HP 0) 시 **레벨에 비례하여 경험치가 하락**합니다(`5% + Lv × 1.5%`, 최대 `35%`).
   - 사망 모달에서 **💎 마정석 10개**를 소모해 제자리 즉시 부활(HP/MP 100%)하거나, 무료로 영지 외곽 귀환 부활(HP 50%)을 선택할 수 있습니다.
6. **레벨 성장 보너스 & 커스텀 깃발 & 게임 리셋:**
   - 레벨업 시 기본 능력치가 자동 상승합니다(`ATK +22/Lv`, `DEF +8/Lv`, `HP +130/Lv`, `MP +40/Lv`) + 자유 스탯 `+5`.
   - `⚔️ RPG 모달 → 🚩 깃발/리셋` 탭에서 **성 깃발 이미지 직접 업로드(64×64 최적화) 또는 프리셋 6종 교체**와 **게임 전체 리셋** 기능을 제공합니다.
7. **몬스터 처치 드롭 테이블:**
   - 💚 HP 포션 (`38%`), 🪙 GP 토큰 보너스 (`34%`), 💎 마정석 (`35%`), 📜 무기 마법서 (`22%`), 🛡️ 갑옷 마법서 (`22%`), ✨ 보호 주문서 (`T5+ 1~6%`, 6.1 정책), ⚔️ 티어별 장비 아이템 (`12~27%`)


### 6.1 💎✨ 희귀 자원 정책 (Rare Resource Policy) — 모든 개발자 필수 준수

> 2026-12-04 운영자 지시로 확정 (정리: Claude). **💎 마정석**과 **✨ 보호 주문서**는 게임 경제의 핵심 희소 자원이다.
> 새 퀘스트·이벤트·상점·보상을 추가할 때 이 두 자원을 함부로 넣지 말 것. 넣어야 한다면 아래 한도를 지키고, 이 표와 변경 이력에 기록할 것.

| 자원 | 용도 (가치) | 허용 획득처 · 한도 | 금지 |
|---|---|---|---|
| 💎 **마정석** | 즉시 부활(10개) · 공성 병기 제작 비용 | ① 필드 몬스터 드롭(`territory-engine.js` `rollMonsterDrop` 3번) ② 황금 고블린 처치 1~2개(몬스터) ③ 월드 보스 레이드 순위 보상(`stoneReward`, 서버 RPC) | 퀘스트·출석·보급 상자·업적·주간 도전·시즌 랭킹 보상, 상점 판매, 무료 선물 |
| ✨ **보호 주문서** | 인챈트 실패 시 장비 파괴 방지 (고강화의 생명줄) | ① 시작 1장 ② 몬스터 드롭 **T5 이상, 1%→T12 약 6%, 항상 1장** ③ 상점 **20,000 골드 · 하루 1장 한정**(`protectBuyDay`) ④ 대형 마일스톤만: 7일 연속 출석 7일차 1장 · 주간 올클리어 상자 1장 · 황금 고블린 15/30마리 1/2장 · 평생 업적 상위 단계 1~3장 · 황금 고블린 처치 5% 확률 1장 · 주간 시즌 랭킹 1/2/3위 2/1/1장 | 일일 미션(올클리어 포함)·4시간 보급 상자·주간 개별 도전 보상, 반복 가능한 저가 상점 판매, 확률 25% 이상 드롭 |
| ❤️ 빨간 물약 · ⚡ 정탄 · 📜 무기서 · 🛡️ 갑옷서 | 일반 소모품 | 넉넉히 지급해도 됨 (퀘스트 보상의 기본 재료) | — |
| 🪙 골드 | 경제 화폐 (인플레이션 주의) | 퀘스트 보상은 소량 위주 | 대량 무상 지급 |

**체크리스트 (보상 추가 시):**
- [ ] 보상 목록에 `magicStone`이 들어가 있지 않은가? (사냥·보스 외 금지)
- [ ] `protectScroll`은 위 허용처의 "대형 마일스톤"에 해당하는가? 1회 지급량 1~3장 이내인가?
- [ ] 반복 보상(일일·4시간·주간 개별)에 보호 주문서를 넣지 않았는가?
- [ ] 변경 시 이 표와 **9.1 변경 이력**을 함께 갱신했는가?

---

## 7. 에셋 매핑표 (Assets Directory)

모든 경로는 `games/worldmap.html` 기준 상대경로 `../assets/images/...` 를 사용합니다.

| 오브젝트 | 경로 | 비고 |
|---|---|---|
| 유저 캐릭터 (발키리) | `../assets/images/worldmap/valkyrie/` | `valkyrie_idle_000~005.png`, `walk`, `run`, `attack`, `hurt`, `die` |
| 광부 (Miner) | `../assets/images/worldmap/villager/Zombie_Villager_1/PNG/PNG Sequences/` | `Idle/`, `Walking/`, `Slashing/` |
| 금광 (Gold Mine) | `../assets/images/worldmap/shops/gold.png` | 정적 아이콘 + 광부 애니메이션 |
| 돈나무 (Money Tree) | `../assets/images/worldmap/tree/{1..11}.png` | 가치 단계별 자동 변화 (`1.png`~`11.png`) |
| 상점 (Shop) | `../assets/images/shops/shop2.png` | 영지 상점 |
| 성당 (Cathedral) | `../assets/images/worldmap/shops/cathedral.png` | 영지당 1개 (`50,000 골드`) · 💀 바르칸 군주 레이드 소환 조건 |
| 희귀 상인 NPC | `../assets/images/worldmap/shops/rare_merchant.png` | 레이드 시작 1시간 전~후 1시간 보스 옆 출현 · 💎 마정석 전용 희귀 16종 상점 |
| 아처 타워 | `../assets/images/towers/tower.png` | 화살 발사 이펙트 |
| 캐논 타워 | `../assets/images/towers/tower2.png` | 포탄 및 폭발 이펙트 |
| 성 (Castle) | `../assets/images/towers/중세 판타지 성채 게임 아이콘.png` | 영지 중앙 캐슬 |
| 경비대 (Guard) | `../assets/images/knight/_PNG/1_KNIGHT/` | `Knight_01__IDLE/WALK/ATTACK_000~009.png` |
| 항구 & 무역선 | `../assets/images/worldmap/shops/dock.png`, `ship/1~4.png` | 해안 영지 무역 |
| 몬스터 (T1~T12 · 23종) | `../assets/images/worldmap/monsters/{goblin,kobold,orc,orc2,orc3,pirate,pirate2,pirate3,skeleton,zombie1,Zombie3,terraclash,dragon_black,shadow_master,barkan,openmmo/*}/`, `../assets/images/worldmap/troll/PNG/Animation/Troll{1,2,3}/` | 12티어 전 몬스터 스프라이트 (아래 7.1 도감 참조) |

### 7.1 📖 12티어(T1~T12) 몬스터 도감 · 전투 스탯 · 드롭 사양서 (개발자 공유용)

> **기준 소스:** `assets/js/myworld/territory-engine.js` (`MONSTER_TEMPLATES`, `TIER_MONSTERS`, `DROP_GEAR_BY_TIER`, `rollMonsterDrop`, `AI_CASTLE_HP_BY_TIER`, `AI_CASTLE_DEFENSE_BY_TIER`)  
> **참고 원천:** `https://github.com/Julian-adv/OpenMMO` (`data-src/monsters.csv` & 공식 몬스터 렌더)  
> **스폰 규칙:**
> - **캐슬 100m 안전지대 (`CASTLE_SAFE_RADIUS_M = 100`):** 모든 캐슬 중심 반경 100m 이내 몬스터 스폰·추격·접근·공격 전면 차단.
> - **레이드급 보스 정시 전용 (`isBoss: true`):** T10~T12 보스 5종(`troll_warlord`, `terraclash`, `dragon`, `shadow_master`, `barkan`)은 **일반 필드에 상시 스폰하지 않으며, 매일 12:00 · 20:00 · 22:00 정시 월드 보스 레이드(`WORLD_BOSS_ROSTER`)로만 출현**합니다. (T10~T12 영지 일반 필드는 최상위 일반 몬스터인 T9 트롤 계열이 순찰)

| 티어 | 코드 ID | 몬스터명 | 권장 레벨 | HP | ATK | DEF | EXP | 처치 골드 | 보너스 토큰 | 에셋 경로 (`../assets/images/`) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **T1** | `goblin` | T1 고블린 척후병 | Lv.1~5 | 4,500 | 280 | 70 | 140 | 12 | ~20 | `worldmap/monsters/q3d/goblin/` (3D 애니메이션 · Quaternius Tribal) |
| **T1** | `kobold` | T1 코볼트 약탈자 | Lv.1~5 | 5,800 | 330 | 90 | 170 | 15 | ~20 | `worldmap/monsters/q3d/kobold/` (3D 애니메이션 · Quaternius Monkroose) |
| **T2** | `hobgoblin` | T2 홉고블린 투사 | Lv.6~10 | 9,500 | 460 | 140 | 230 | 20 | ~34 | `worldmap/monsters/openmmo/hobgoblin/` (OpenMMO) |
| **T2** | `skeleton` | T2 해골 병사 | Lv.6~10 | 11,500 | 520 | 165 | 260 | 24 | ~34 | `worldmap/monsters/q3d/skeleton/` (3D 애니메이션 · KayKit Skeleton Minion) |
| **T3** | `orc` | T3 오크 전사 | Lv.11~15 | 18,000 | 720 | 250 | 340 | 30 | ~52 | `worldmap/monsters/q3d/orc/` (3D 애니메이션 · Quaternius Orc) |
| **T3** | `gnoll` | T3 놀 추적자 | Lv.11~15 | 21,000 | 810 | 285 | 380 | 35 | ~52 | `worldmap/monsters/openmmo/gnoll/` (OpenMMO) |
| **T4** | `floating_eye` | T4 부유 눈 | Lv.16~20 | 30,000 | 1,050 | 390 | 480 | 42 | ~74 | `worldmap/monsters/openmmo/floating_eye/` (OpenMMO) |
| **T4** | `pirate` | T4 해골 도적 | Lv.16~20 | 34,000 | 1,150 | 430 | 530 | 48 | ~74 | `worldmap/monsters/q3d/pirate/` (3D 애니메이션 · KayKit Skeleton Rogue) |
| **T5** | `forgotten_dead` | T5 망자 주술사 | Lv.21~25 | 48,000 | 1,480 | 560 | 650 | 58 | ~102 | `worldmap/monsters/q3d/forgotten_dead/` (3D 애니메이션 · KayKit Skeleton Mage) |
| **T5** | `bugbear` | T5 버그베어 집행자 | Lv.21~25 | 54,000 | 1,620 | 620 | 720 | 66 | ~102 | `worldmap/monsters/openmmo/bugbear/` (OpenMMO) |
| **T6** | `pirate2` | T6 푸른 악마 | Lv.26~30 | 74,000 | 2,050 | 790 | 860 | 78 | ~138 | `worldmap/monsters/q3d/pirate2/` (3D 애니메이션 · Quaternius BlueDemon) |
| **T6** | `orc2` | T6 오크 대장 | Lv.26~30 | 82,000 | 2,220 | 860 | 940 | 88 | ~138 | `worldmap/monsters/q3d/orc2/` (3D 애니메이션 · Quaternius Orc_Skull) |
| **T7** | `thief_king` | T7 그림자 도적왕 | Lv.31~35 | 112,000 | 2,750 | 1,080 | 1,120 | 105 | ~185 | `worldmap/monsters/q3d/thief_king/` (3D 애니메이션 · Quaternius Ninja) |
| **T7** | `cursed_miner` | T7 저주받은 해골 기사 | Lv.31~35 | 124,000 | 2,950 | 1,160 | 1,220 | 118 | ~185 | `worldmap/monsters/q3d/cursed_miner/` (3D 애니메이션 · KayKit Skeleton Warrior) |
| **T8** | `ogre` | T8 오우거 군주 | Lv.36~40 | 165,000 | 3,600 | 1,450 | 1,450 | 140 | ~245 | `worldmap/monsters/openmmo/ogre/` (OpenMMO) |
| **T8** | `orc3` | T8 붉은 악마 군주 | Lv.36~40 | 182,000 | 3,880 | 1,560 | 1,580 | 156 | ~245 | `worldmap/monsters/q3d/orc3/` (3D 애니메이션 · Quaternius Demon) |
| **T9** | `troll_warrior` | T9 설원 예티 | Lv.41~45 | 240,000 | 4,650 | 1,900 | 1,850 | 185 | ~325 | `worldmap/monsters/q3d/troll_warrior/` (3D 애니메이션 · Quaternius Yeti) |
| **T9** | `troll` | T9 고대 공룡수 | Lv.41~45 | 265,000 | 4,980 | 2,050 | 2,020 | 205 | ~325 | `worldmap/monsters/q3d/troll/` (3D 애니메이션 · Quaternius Dino) |
| **T5** | `zombie_walker` | T5 잊혀진 망자 (v0.153 복원) | Lv.21~25 | 48,000 | 1,480 | 560 | 650 | 58 | ~102 | `worldmap/monsters/zombie1/animation/` (2D 4~8f) |
| **T7** | `zombie_miner` | T7 저주받은 광부 망령 (v0.153 복원) | Lv.31~35 | 124,000 | 2,950 | 1,160 | 1,220 | 118 | ~185 | `worldmap/monsters/Zombie3/animation/` (2D 4~8f) |
| **T9** | `troll_brute` | T9 전투 트롤 (v0.153 복원) | Lv.41~45 | 240,000 | 4,650 | 1,900 | 1,850 | 185 | ~325 | `worldmap/troll/PNG/Animation/Troll2/` (2D 10f) |
| **T9** | `troll_giant` | T9 거대 트롤 (v0.153 복원) | Lv.41~45 | 265,000 | 4,980 | 2,050 | 2,020 | 205 | ~325 | `worldmap/troll/PNG/Animation/Troll1/` (2D 10f) |
| **T10 (레이드)** | `troll_warlord` | T10 빙결 트롤 군주 | 정시 레이드 | 350,000 | 5,950 | 2,480 | 2,400 | 245 | ~430 | `worldmap/troll/PNG/Animation/Troll3/` (10f, walk=`Run_`) |
| **T10 (레이드)** | `terraclash` | T10 테라클래시 | 정시 레이드 | 390,000 | 6,400 | 2,680 | 2,650 | 275 | ~430 | `worldmap/monsters/terraclash/` (6f) |
| **T11 (레이드)** | `dragon` | T11 고대 드래곤 | 정시 레이드 | 520,000 | 7,600 | 3,200 | 3,200 | 330 | ~580 | `worldmap/monsters/dragon_black/` (8f 3D) |
| **T11 (레이드)** | `shadow_master` | T11 그림자 군주 | 정시 레이드 | 600,000 | 8,300 | 3,520 | 3,600 | 380 | ~580 | `worldmap/monsters/shadow_master/` (6f) |
| **T12 (레이드)** | `barkan` | T12 바르칸 군주 | 정시 레이드 | 850,000 | 10,500 | 4,400 | 4,800 | 500 | ~850 | `worldmap/monsters/barkan/` (6f) |

- **장비 드롭 풀 (`DROP_GEAR_BY_TIER`):** T1~T3 일반 → T4~T6 희귀 → T7~T8 정예 희귀 → T9~T10 영웅 → T11~T12 전설(보스 희귀 16종 별도 확률 6%/9%/14%). 💎 마정석·✨ 보호 주문서 한도는 **섹션 6.1 희귀 자원 정책**을 엄격히 준수합니다.
- **영지 해금 및 AI 성 스탯:** 보유 영지 `N`개 기준 다음 AI 티어 `min(12, N + 1)`, 내 영지 리스폰 `min(12, max(1, N))`, AI 성 기본 체력 T1 `120,000` ~ T12 `2,800,000` (`(N+1)²` 제곱 스케일링).

### 7.2 🤝 협업 개발자 필수 참고 규칙 (아키텍처 · 정책 체크리스트)

다른 개발자가 마이월드 기능을 추가·수정할 때 반드시 준수해야 하는 공통 규칙입니다:

1. **우측 도구 버튼 그룹 구조 (`assets/js/myworld/dock-groups.js`):**
   - 우측 독은 4대 대표 그룹(`🏰 영지/목록/소환`, `⚔️ 캐릭터/거래소`, `🎯 미션/보스/시즌`, `🤝 길드/현상수배/전투기록`) + `📍 내 위치` + `⚙️ 설정(GPS/지도/소리/가이드)` + `✕ 나가기`로 정리되어 있습니다.
   - 신규 모달·기능 추가 시 우측 독에 단독 버튼을 계속 늘리지 말고 반드시 `dock-groups.js`의 `GROUPS` 또는 `SETTINGS` 안에 통합하세요.
2. **선착순 독점 선전포고 & 길드 합동 공성권 (`myworld_war_declarations`):**
   - 선전포고 시 **준비 10분 + 공성 30분(총 40분)** 서버 독점 잠금이 걸리며, 타 유저/타 길드의 중복 선전포고·캐슬 공격·공성 병기 소환은 차단됩니다.
   - 단, **선전포고자와 같은 길드(연맹)원**은 동일 타이머를 공유해 합동 공성에 참여할 수 있습니다.
3. **길드(연맹) 아군 판정 (`myworld_guilds`, `myworld_guild_members`, `myworld_guild_alerts`):**
   - 길드원 영지는 무료 자유 이동이 허용되며, 동맹 성·타워·경비대·길드원 캐릭터 간 공격/PvP/광역 스킬 오사는 전면 차단됩니다.
   - 동맹 성이 선전포고·침입·공격 경보를 받으면 길드원도 동맹 영지 안에서 방어 지원군(`🪖`)을 소환할 수 있습니다.
4. **인게임 화폐 표기 & 경제 수치:**
   - 마이월드 게임 화면 내 모든 화폐 표기는 **`골드`**로 통일합니다 (`GP`는 마이페이지 1:1 환전 안내에서만 사용).
   - 돈나무는 묘목 `1,000 골드` 식재 시 기존 모든 돈나무 **`+50 골드` 고정 성장 · 최대 `10,000 골드` 수확** 상한을 유지합니다.
5. **신규 몬스터·에셋 추가 전 필수 검증:**
   - 모든 프레임 파일이 실제 경로에 존재하는지 `node` 스크립트로 검증(`Missing: 0`)하고, 배포 시 `games/worldmap.html`의 `#appVersionTag` 및 `?v=`를 `+0.001` 올린 뒤 **섹션 7.1과 9.1 변경 이력**을 함께 갱신하세요.
6. **영주 소환 레이드 보스 5종(A~E) · 입장료 · 희귀 상인 NPC (`myworld_summon_lord_raid_boss`, `myworld_pay_raid_entry`):**
   - **A. 빙결 트롤 군주:** 영지 돈나무 50개 / 1일 1회 / 💎50 소환 / 입장료 `1,000 골드`
   - **B. 테라클래시:** 잔여 매장량 100만+ 금광 1개+(채굴로 감소 시 불가, `MINE_RESERVE_MAX_GP = 1,500,000`) / 2일 1회 / 💎100 / 입장료 `2,000 골드`
   - **C. 고대 드래곤:** Lv.10 아처 타워 10개+ / 3일 1회 / 💎200 / 입장료 `4,000 골드`
   - **D. 그림자 군주:** Lv.10 캐논 타워 10개+ / 4일 1회 / 💎400 / 입장료 `8,000 골드`
   - **E. 바르칸 군주:** ⛪ 성당(`CATHEDRAL`) 1개 소유 / 5일 1회 / 💎800 / 입장료 `16,000 골드`
   - 모든 입장료는 서버 RPC로 소환 영주 `gold_balance`에 즉시 지급되며, 참여자는 기여도 순위에 따라 **💎 마정석**을 보상받아 레이드 시작 **1시간 전 ~ 시작 후 1시간** 보스 옆에 출현하는 **🧙‍♂️ 희귀 상인 NPC**에게 마정석 전용 희귀 16종 장비를 구매할 수 있습니다.
7. **⚡ Supabase 트래픽(Egress) 절감 필수 원칙 (`v0.177`):**
   - `myworld_territories` 주기 조회에 대용량 Base64 `flag_image` 컬럼을 절대 포함하지 마세요. 상대 영주 깃발 이미지는 반드시 `ownerFlagCache`(영주 `user_id`당 1회 조회 · TTL **10분**)를 통해 조회합니다.
   - `economyTick`(10초 주기)에서 모든 Supabase 조회를 매 틱 호출하지 마세요: 영지·보스·선전포고·세션 하트비트 **`30초`**, 거래소·시즌·현상수배 **`60초`**, 정지 상태 presence **`10초`** 분산 폴링을 유지합니다.
   - `document.hidden === true`(백그라운드 탭)일 때는 비필수 폴링과 presence 전송을 반드시 일시 중지합니다.
   - 전체 영지 조회가 `limit(250)` 미만일 때는 중복 `localRes` 조회를 실행하지 않습니다.
8. **🔒 1계정 1캐릭터 서버 단일 원본 & 이중 접속 차단 (`v0.145`, `v0.146`, `v0.163`):**
   - 웹(`BroadcastChannel` + `localStorage` 2초 하트비트) + 서버(`myworld_active_sessions`) 2중 단일 세션 락을 유지합니다.
   - `trySupabaseAuth()`에서 로컬 캐시 캐릭터 이름(`charName`)이 서버 `cloudRow.char_name`과 다르면 로컬 캐시를 즉시 폐기하고 서버 캐릭터로 통일합니다. 타 계정·게스트 로컬 캐시로 서버 캐릭터를 덮어쓰는 로직을 추가하지 마세요.
9. **🛡️ 경비병·AI 병력 상태 분리 (`aiRole: "guard" | "siege"`, `isSiegeMode`, `v0.155`, `v0.164`):**
   - **평시 방어(`guard`):** 소속 영지(`tileKey`) 내부에 침입한 적만 인식하고, 적이 영지 경계를 넘으면 즉시 추격 중단(`aggro = false`) 후 초소(`homeLat/homeLng`)로 복귀합니다. 영지 소속 몬스터도 `m.tileKey` 밖 추격 금지.
   - **공성전 출격(`siege`):** `summonUnitToPlayer()`로 적 영지에 소환 시 `state.activeSiegeTileKey` 및 `unit.siegeTargetTileKey`를 즉시 설정하고 학익진 진형·`360m` 탐지 반경으로 교전합니다.
   - **AI 수비 타워 배치·사거리 일치:** 아처타워 성 중심 `38m` 링(사거리 `70m`), 캐논타워 `50m` 링(사거리 `95m`), 수비 경비대 `30m` 링 기준을 유지합니다.
10. **🏰 캐슬·타워 업그레이드 실시간 동기화 & 최초 접속 동일 월드 (`v0.158`, `v0.159`):**
    - 인게임 골드 화폐 분리 이후 구 `economy_accounts.gp_balance`를 검사하는 구 RPC 대신 `myworld_sync_castle_state` / `myworld_sync_structure_state`를 사용합니다.
    - 최초 접속·비로그인 유저도 `startWorldAfterChar()`에서 `syncPublicTerritoriesAndAlerts()`를 먼저 실행해 기존 영주의 영지·캐슬 레벨·시설을 100% 동일하게 표시하며, 실제 소유 영지의 임시 `isAiDefense`는 즉시 제거합니다.
11. **🗺️ 초보자(영지 0개) 주변 8방향 타일 개방 & T1 AI 영지 보장 (`v0.161`):**
    - 보유 영지 0개인 초보자도 GPS 시작 타일 + 주변 8방향(3×3) 타일을 보고 자유 이동할 수 있으며, 미점령 AI 영지는 모두 `tier = 1`(×1 난이도)로 생성합니다.
12. **❤️ 빨간 물약(`hpPotion`) 수급 밸런스 정책 (`v0.156`):**
    - 무료 긴급 보급 및 대량 접속 선물 금지. 상점가 개당 `50 골드`, 신규 시작 `10개`, 레벨업 `+3개`, 몬스터 드롭 `T1 18% 1개 → T12 40% 1~2개` 기준을 유지합니다.
13. **📱 하단 스킬독 그룹화 · 모바일 UI · 도움말 챗봇 (`v0.150`, `v0.162`, `v0.165`):**
    - 하단 스킬독은 전투 필수 6개(스킬 5종 + HP 포션) + 2개 팝오버 그룹(`🎒 버프·이동`, `🏗️ 빠른 건설`) 구조를 유지하며 기존 버튼 DOM ID를 보존합니다.
    - 신규 시스템이나 규칙을 추가할 때는 `assets/js/myworld/help-chatbot.js`의 `HELP_FAQ_LIST`에도 예상 질문·답변을 함께 추가해 유저 도우미 채팅이 최신 상태를 유지하도록 하세요.

---

## 8. Supabase 배포 및 데이터베이스 적용

1. Supabase SQL Editor에서 `supabase/myworld_renewal.sql`을 실행합니다.
2. 로그인된 유저는 `myworld_players`, `myworld_territories`, `myworld_structures` 테이블과 `economy_accounts.gp_balance`가 실시간 동기화됩니다.
3. 비로그인 상태이거나 SQL 적용 전에는 `localStorage` (`onetoria_myworld_v2`)에 자동 저장되어 로컬에서 즉시 테스트 및 플레이가 가능합니다.

### 8.1 DB GP 반영 최적화 설계 (배치 플러시 아키텍처)

몬스터 사냥, 광부 성 납품, 돈나무·항구 수익 등 초당 빈번하게 발생하는 GP 변동마다 DB `UPDATE`를 호출하면 커넥션 풀 고갈과 `economy_accounts` 행 락(Row Lock) 경합이 발생합니다. 이를 방지하기 위해 3단계 최적화 구조를 적용합니다:

1. **클라이언트 델타 버퍼링 (`pendingGpDelta`):** 모든 GP 획득은 즉시 UI/로컬 잔액에 반영하되, DB 반영분은 메모리 버퍼 `pendingGpDelta`에 누적합니다.
2. **60초 주기 + 페이지 이탈 배치 플러시 (`flushGpDeltaToDb`):** 60초마다(또는 누적 `≥ 150 GP`, 또는 `visibilitychange`/`pagehide` 시) 단 **1회의 경량 RPC(`myworld_flush_gp_delta`)** 로 일괄 반영하여 DB Write QPS를 **98% 이상 절감**합니다.
3. **서버측 원자적 상한 검증 (`myworld_flush_gp_delta`):** 1회 최대치(`5,000 GP`)와 일일 상한을 RPC 내부에서 `for update`로 검증하여 동시성 경합과 비정상 요청을 동시에 차단합니다.

---

## 9. 기획 · 정책 변경 시 문서화 필수 규칙 (누락 방지)

> **원칙:** 마이월드(`games/worldmap.html`, `assets/js/myworld/*`, `supabase/myworld_renewal.sql`)의 **기획, 경제 수치, 전투/영지 정책, 에셋 경로, DB 스키마**를 변경할 때는 **코드 수정과 동일한 커밋/작업에서 본 문서(`docs/MYWORLD_DEV_GUIDE.md`)의 해당 섹션과 아래 변경 이력(Changelog)을 반드시 함께 갱신**합니다.

### 변경 시 필수 점검 체크리스트

- [ ] **타일 · 이동 · GPS 버프 정책:** Zoom 레벨, 타일 크기 공식, 인접 이동 범위, 현장 GPS 전투력 배수 변경 시 → **섹션 2** 갱신
- [ ] **지형 · 수역 구분 정책:** 바다/해안/강/호수 판별 기준 또는 항구 건설 조건 변경 시 → **섹션 3** 갱신
- [ ] **영지 점령 · 몬스터 티어 · PvP 규칙:** 첫 점령 지급 자원, 티어 상승 기준, 타 유저 영지 점령 시 자원 귀속 규칙 변경 시 → **섹션 4** 갱신
- [ ] **시설 한도 · GP 비용 · 돈나무 진화 공식:** 영지당 최대 수량, 건설 GP, 분당 수익, 돈나무 1~11단계 임계값/배율 변경 시 → **섹션 5** 갱신
- [ ] **OpenMMO RPG · 인챈트 정책:** 클래스, 레벨업 스탯 포인트, 장비 카탈로그, 인챈트 성공 확률/비용/하락 규칙 변경 시 → **섹션 6** 갱신
- [ ] **희귀 자원(💎 마정석 · ✨ 보호 주문서) 획득처 추가/변경 시:** → **섹션 6.1 희귀 자원 정책** 한도 확인 및 표 갱신
- [ ] **에셋 · DB 스키마:** 이미지/스프라이트 경로 변경 또는 Supabase 테이블/RPC 변경 시 → **섹션 7, 8** 갱신
- [ ] **변경 이력 기록:** 아래 **9.1 변경 이력(Changelog)** 표에 날짜, 버전, 변경 항목, 변경 전/후 요약, 수정 파일 기록

### 9.1 기획 · 정책 변경 이력 (Changelog)

| 날짜 | 버전 | 구분 | 변경 내용 (Before → After) | 관련 파일 |
|---|---|---|---|---|
| 2026-12-03 | `v2.0.0` | 전면 리뉴얼 | GPS 보물찾기 월드맵 → **마이월드(My World)** 전면 개편: Google Maps Zoom-15 영지 그리드, 바다·강·호수 구분, 첫 영지 수도 지정 + 돈나무 5·금광 1 자동 설치, 영지당 MAX 돈나무 50/금광 4, 돈나무 후속 식재 기반 1~11단계 가치/이미지 진화, GPS 현장 전투력 2배, 인접 영지 이동/타 유저 영지 자원 귀속 점령, 발키리·광부·경비대·타워·상점·성 에셋 연동, OpenMMO 기반 캐릭터 생성/인벤토리/+15 인챈트 적용 | `games/worldmap.html`, `assets/js/myworld/*`, `supabase/myworld_renewal.sql`, `games.html` |
| 2026-12-03 | `v2.0.1` | 문서 정책 | 기획·정책 변경 시 `docs/MYWORLD_DEV_GUIDE.md` 필수 동기화 규칙, 체크리스트, Changelog 및 에이전트 룰(`.agents/rules/myworld-doc-sync.md`) 도입 | `docs/MYWORLD_DEV_GUIDE.md`, `DEVELOPMENT_GUIDE.md`, `.agents/rules/myworld-doc-sync.md` |
| 2026-12-03 | `v2.0.2` | 최적화/비주얼 | 미점령 영지 리소스 최적화(전장의 안개: 첫 점령 전 시작 1칸만 로드, 이후 내 영지+8방향 인접 타일만 표시, 미점령 타일 몬스터/타 유저 시설은 진입 시 지연 로드) + 성(Castle) PNG 외곽 배경 투명 처리 | `assets/js/myworld/myworld-app.js`, `assets/js/myworld/territory-engine.js`, `assets/images/towers/중세 판타지 성채 게임 아이콘.png`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.0.3` | 공성 밸런스 | 캐슬 체력 대폭 상향(AI T1 6,000 ~ T5 95,000 HP / 타 유저 12,000+8,000×T) + 주인 없는 AI 성에도 티어별 기본 수비 타워(아처/캐논)와 경비병(Knight) 자동 배치 및 플레이어 반격 전투 구현 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.0.4` | 돈나무 정책 | 신규 영지 점령만으로 돈나무가 성장하지 않도록 변경(임의 자동 성장 시뮬레이션도 제거). 상점 묘목 가격 `200 → 1,000 GP` 상향 및 나를 포함한 누군가가 1,000 GP로 새 묘목 구매 시 기존 모든 돈나무가 `+100 GP`씩 성장하도록 공식·RPC·DB 동기화 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `supabase/myworld_renewal.sql`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.0.5` | 리스폰 정책 | 내가 점령한 영지에서도 10초 주기로 몬스터가 리스폰되며, 내 총 점령 영지 수에 비례해 몬스터 티어 상승(1개 T1 → 2~3개 T2 → 4~5개 T3 → 6~8개 T4 → 9개+ T5) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.0.6` | 배치 UX | 아처/캐논 타워, 금광, 경비대, 돈나무, 항구, 상점 등 모든 시설물을 **내 영지 내부의 원하는 위치(지도 클릭 좌표)**에 직접 배치할 수 있는 인터랙티브 배치 모드 도입 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.0.7` | RPG 전투 강화 | 캐슬 공격 시 영지 내 모든 경비병·몬스터 전체 어그로 추격·공격, 수비대 생존 시 캐슬 피해 50% 방어막, 몬스터·성 HP/공격력 대폭 상향(T1 성 12,000 ~ T5 160,000 HP), 전투 중 HP 자연회복 중단 및 스킬 MP 소모(35~95 MP) 정상화 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.0.8` | 영지/광부/타워 | 내 점령지 성에 영주 깃발(`🚩`) 게양, 점령지 전체를 감싸는 외곽 통합 국경선(Empire Border) 렌더링, 내 공격 타워(아처·캐논)는 내 영지 몬스터를 공격하지 않도록 변경, 광부가 금광에서 채굴한 금화를 성까지 직접 운반·납품하는 루프 구현 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.0.9` | 금광/드롭/DB최적화 | 금광 개설 시 랜덤 매장량(`5,000~500,000 GP`), 광부 최대 20명 추가 고용(1인 일일 매장량의 `1/2000` 채굴), 영주 시설물 삭제(철거) 모달, 몬스터 처치 시 물약·GP토큰·강화석·장비 드롭, **DB GP 60초 배치 플러시(`myworld_flush_gp_delta`)** 최적화 설계 및 Supabase RPC 반영 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `supabase/myworld_renewal.sql`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.1.0` | OpenMMO RPG 완성 | 사망 시 레벨 비례 경험치 하락 + **마정석 10개 즉시 부활 모달**, 레벨업 ATK(+22)/DEF(+8) 강화, **무기 마법서·갑옷 마법서 분리 강화**, 불필요한 장비 상점 매각, **성 깃발 커스텀 이미지 업로드/프리셋 교체**, **게임 전체 리셋** 기능 추가 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.1.1` | 전투 정밀 튜닝 | 근접 사거리 밀착 축소(`34m`/`24m`)+검격 이펙트(`slash-arc`), 몬스터 속도 **평균 시속 17 km/h** & 어그로 반경 **`100m`** 정밀 튜닝, 캐슬 공성 시 **내 가드 자동 출동 참전**, 가드 개별 업그레이드(`Lv.1~10`, `1/2/3_KNIGHT` 외형 진화), 캐릭터 생성 시 자유 이름 입력 필수화 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.1.2` | 인챈트파괴/아군식별/리쉬 | **무기 안전 +5 / 갑옷 안전 +3** 초과 시 실패하면 **장비 영구 파괴(증발)** 규칙 적용, 몬스터 반경 `100m` 이탈 시 추격 중단·원위치 복귀(리쉬), 공성 합동 참전 아군 가드 전용 **에메랄드/시안 아우라 링 & `⚔️ [아군] 가드` 배지** 강화 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.1.3` | 수변 항구/항로 | Overpass 실제 수로·해안선 폴리라인(`out geom`) 기반 검증: **무역항은 물과 70m 이내 접한 수변에만 설치 가능**, **무역선은 실제 수로 좌표열(`waterRoute`) 위에서만 100% 물에 접해 왕복 운항**하도록 개선 | `assets/js/myworld/tile-math.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.1.4` | 탈것/속도/항구/공성 | **무역항 돈나무형 성장 수익(+150 GP/후속 개설)** 전환, **타 유저 화면 영주 깃발 동기화(`myworld_update_flag`)**, **유저 기본 속도 시속 20 km/h + 🧪 초록 물약(×1.8, 60초) + 🐴 OpenMMO 말고삐(×3, 60 km/h) & 군마 스프라이트**, **광부 속도 시속 17 km/h** 정밀 튜닝, **적 경비병·타워·몬스터가 원정 온 내 아군 가드를 실제 공격·교전**하도록 공성 전투 완성 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `assets/images/worldmap/mounts/*`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.1.5` | 수역/캐슬 버그수정 | 수면 폴리곤(Ray-Casting) + 수로 거리 검사(`isPointInWater`, `findSafeLandPoint`)로 **물 위 성·타워·경비병·몬스터 스폰 원천 차단 및 육지 자동 보정**, 플레이어 현재 타일 캐슬 언로드 버그 수정 및 캐슬 `zIndexOffset: 680` 최상단 노출 | `assets/js/myworld/tile-math.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.2.0` | 사운드/항구선박/섬/성강화 | GP 인출·부족 안내 및 세밀한 Web Audio 사운드(`buy`/`build`/`error`/`ship`/`flag`/`mount`/`death`/`drop`) 보강, **항구 선박 최대 20대 건조**(무역선: 호수 불가 / 고깃배: 호수·강·바다 가능), **내 캐슬 GP 업그레이드(`Lv.1~10`, HP +6,000/Lv)**, **깃발 이미지 사이즈 검증(32px 미만 차단 / 1024px 초과 축소 안내 / 완료 알림)**, **강·호수 위 접속 시 인공 섬 자동 생성(캐슬·몬스터 배치)**, **이미 영지 보유 유저의 추가 AI 영지 점령 시 무료 돈나무·금광 미지급** | `assets/js/myworld/tile-math.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.2.1` | GPS 탈출/이동 수정 | 초기 GPS 불일치로 영지 미보유 캐릭터가 갇히던 버그 수정: 현재 타일+GPS 타일 모두 이동 허용, 우측 `📡` 버튼 클릭 시 실제 GPS(권한 거부 시 현재 지도 중앙)로 캐릭터 즉시 텔레포트 탈출 및 저장 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.2.2` | 기마/병종/공성병기 | **자연스러운 착석 기마 발키리 2프레임 질주 애니메이션**(`mounted_valkyrie_1/2.png`) 개선, **기사 경비대 3종**(창기병/도끼광전사/성기사근위대) 확장, **본진(수도) 전용 공성 병기 생산(이동식 대포 `mobile_cannon.png`, 공성용 투석기 `catapult.png`)** 및 공성 자동 출동·포탄/거석 투척 구현 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `assets/images/worldmap/mounts/*`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.2.3` | 실시간 침공경보/깃발 | 내 영지가 공격받거나 점령당할 때 **실시간 경보(`myworld_alerts` + Realtime + 사이렌 + 긴급 모달 + 영지 바로이동)** 알림 구현, 정복·깃발 교체 시 `myworld_players` 및 `myworld_territories`에 커스텀 깃발 동시 저장 및 성 상단(`top:-26px, z-index:15`) 노출로 상대 깃발 가림 해소 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.2.4` | 수도 자동 천도 | 본진(수도)을 다른 유저에게 빼앗겼을 때 남은 영지가 있으면 **자동으로 새 본진(수도)으로 천도**되어 대포·투석기 생산이 끊기지 않도록 클라이언트·Supabase RPC 동시 보강 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.3.0` | 실시간PvP/GPS게이트/경제 | **타워 사거리 `30m`** 축소, **접속 시 GPS 위치 허용 필수 게이트(`gpsGateModal`)**, **말 탑승 유지비 분당 `10 GP`**(GP 부족 시 탑승 불가/자동 하차), **무역항 분당 고정수익 완전 제거 + 신규 항구/선박 건조 금액의 `1/10 GP` 누적 배당**, **영지 내 상점 제거**, **상대 방어 타워·시설 실시간 동기화(Realtime) & 침입 유저 실시간 위치 표시 및 직접 PvP 공격(`myworld_pvp_attack`)** 구현 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.3.1` | PvP 밀착교전/실시간동기화 | PvP 교전 시 캐릭터가 멀리 떨어져 보이던 원인 4종 해결: ① `supabase_realtime` 퍼블리케이션에 `myworld_players/structures/alerts/territories` 등록 및 `myworld_players` 실시간 구독 ② `renderOtherPlayers` 클릭 클로저 구좌표 버그 수정 ③ PvP 추격 중 이동하는 상대를 실시간 추적(`stopDist 24m`) + 일반 공격 `42m` 초과 시 원거리 타격 차단 및 자동 추격 ④ `myworld_pvp_attack` 호출 시 공격자 최신 좌표 즉시 동기화 + 서버 `130m` 초과 유령 타격 차단 + 타 유저 160ms 부드러운 위치 보간 및 `1.5s` 고속 동기화 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.3.2` | 근접 사거리 2m 통일 | 칼을 든 모든 근접 캐릭터(플레이어 PvP·몬스터·수비대·성 공성, 적/아군 기사 경비대, 근접 몬스터)의 근접 공격 사정거리(`MELEE_RANGE_M`)를 **`2m`**로 통일하고, PvP 및 몬스터 추격 시 대상이 이동해도 `2m` 이내로 완전히 붙을 때까지 실시간 추격하도록 개선 (원거리 이동식 대포 `140m`·투석기 `195m`·타워 `30m` 유지) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.3.3` | 2단계파괴·수리/전병기강화/하차전투수정 | ① **2단계 파괴·수리 시스템:** 타워·이동식 대포·공성 투석기·경비대가 HP 0이 되면 즉시 소멸하지 않고 **1차 파손(반파 `isWreck`)** 상태로 전환되어 완파(`wreckHp 0`) 전에 GP로 **🔧 수리**하면 다시 사용 가능 ② **모든 생산 병기·타워 업그레이드 (`Lv.1~10`):** 아처/캐논 타워, 기사 경비대 3종, 이동식 대포, 공성 투석기 전부 클릭 모달에서 업그레이드·수리 지원 ③ **말 하차 후 몬스터 공격 불가 버그 수정:** 플레이어 마커(`zIndexOffset: 900`)에 `interactive: false`·`pointer-events: none`을 적용해 `2m` 밀착 시 몬스터 클릭이 가려지던 문제 해결 + 현재 타일 허용(`curTile.key`) 및 몬스터 처치까지 연속 자동 타격 적용 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.3.4` | 개발가이드 전면 준수 보완 | `DEVELOPMENT_GUIDE.md` 기준 점검·보완: ① **모바일 앱형 UI(섹션 8):** `viewport-fit=cover`, 노치/홈바 `env(safe-area-inset-*)`, 버튼 최소 `44px`·눌림 피드백(`scale(0.97)`), 입력창 `16px`(iOS 확대 방지), `prefers-reduced-motion` 적용 ② **PWA·SEO(섹션 2·7):** `pwa.js` 연동 및 `sitemap.xml` `lastmod` 갱신 ③ **인게임 가이드 모달 & 시설현황 정리:** 최신 `v2.3.x` 규칙 반영, 제거된 `SHOP` 표기 삭제 및 대포·투석기·경비대 3종 합산 표시, 업그레이드 타워 공격력(`getCombatStructureStats`) 사격 반영 누락 수정 ④ **마스터 SQL 동기화(섹션 3):** `supabase/myworld_renewal.sql`에 `v2.0.9~v2.3.4` 스키마·RPC·Realtime 퍼블리케이션 통합 | `games/worldmap.html`, `assets/js/myworld/myworld-app.js`, `supabase/myworld_renewal.sql`, `sitemap.xml`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.3.5` | 부활 무한사망 버그 수정/안전지대 부활 | ① **부활 직후 무한 사망 버그 해결:** PvP 사망 후 서버 DB의 `hp = 0`이 `myworld_update_presence`에서 부활 HP를 다시 `0`으로 덮어쓰던 버그 수정 (`p_force_hp` 파라미터 추가 및 `v_cur_hp > 0` 조건 적용) ② **안전지대(본진/외곽) 부활 & 5초 무적:** 무료 부활 시 내 본진(수도) 성 안전지대(영지 미보유 시 적·몬스터에서 가장 먼 타일 외곽 모서리)로 즉시 이동 + 모든 몬스터/경비대 어그로·공성 상태 초기화 + 부활 직후 **5초 보호 무적(`reviveShieldUntil`)** 적용 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `supabase/myworld_renewal.sql`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.4.0` | 군단소환/투석기100m/스킬50m/사망연출/4방향애니 | ① **군단 지휘 모달(`🪖 #armyModal`):** 경비병·이동식 대포·공성 투석기를 내 위치로 **개별/전체 즉시 소환**, 공성 시작 시 합동 공격, **개별/전체 본진 귀환** 구현 ② **공성용 투석기 사정거리 `100m`** 조정 (`210m/195m → 100m`) ③ **모든 스킬 적용 범위 반경 `50m` 이내** 통일 (`25m~50m`) ④ **사망 시 비명 사운드(`SFX.death`) + 자동 낙마 & 누운 상태(`.dead-lying`) 유지** ⑤ **기마 발키리 & 공성 투석기 상하좌우 4방향 이동·질주·굴림·발사 반동 애니메이션** 구현 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.4.1` | 아군 병력 적 몬스터·수비대 자동 교전 | 아군 기사 경비대 3종·이동식 대포·공성 투석기가 공성 시에만 움직이고 적 몬스터에게 일방적으로 맞던 문제 해결: 반경 `130m`(대포 `140m`) 내 **적 몬스터·적 경비병·적 타워를 자동 탐지·추격·포격/근접 반격**하여 처치 시 GP·EXP·드롭 보상 획득 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.4.2` | 군단 모달 원클릭 수리 | `🪖 군단 지휘` 모달(`#armyModal`)에 파손/손상된 공성 병기·경비병 **개별 수리(`🔧 XXX GP`)** 및 **일괄 전체 수리(`🔧 파손/손상 병기 전체 수리`)** 버튼 추가 (지도에서 겹친 병기도 즉시 수리 가능) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.5.0` | 애니메이션·에셋 엔진 전면 고도화 | ① **제로 플리커 인플레이스 DOM 애니메이션 엔진:** 매 틱 `marker.setIcon()`으로 DOM을 파괴해 CSS `@keyframes`가 끊기던 근본 원인 제거 → `img.src`·클래스·HP바만 직접 패치 + 부팅 시 핵심 스프라이트 프리로딩(`preloadCoreSprites`) ② **게임 틱 `160ms → 90ms`(11.1 FPS) 2배 부드러운 프레임** (현실 속도 `km/h` 정밀 유지) ③ **미사용 고프레임 몬스터 에셋 해금:** 10프레임 `거대 트롤(Troll1)`, `해적 선장(pirate2)`, `강철 오크 군주(orc3)`, `그림자 군주(shadow_master)` 추가 ④ **살아있는 월드 연출:** 돈나무 바람 흔들림(`treeSway`), 선박 파도 일렁임(`shipBob`), 대기 호흡(`aliveBreathe`), 기마/투석기 흙먼지 파티클(`dust-puff`), 몬스터 좌우 자동 방향 전환 및 사망 쓰러짐 애니메이션(`monsterCollapse`) 적용 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.5.1` | 유령 피격 버그 해결 · 실시간 전투 히스토리 | ① **보이지 않는 유령 공격(`⚔️적유저`) 버그 완전 해결:** 자연 회복·포션 사용으로 HP가 올라갈 때 구버전 `myworld_update_presence`가 이전 낮은 DB HP를 반환하며 가짜 PvP 피격을 유발하던 로직 제거 → 전용 `myworld_combat_logs` 테이블 + Realtime `INSERT` 구독으로 **실제 타 유저 PvP 타격만 정확히 수신** ② **실시간 전투 히스토리 모달(`📜 #combatLogModal`):** 전체·피격·공격/처치·PvP 필터, 정확한 공격자 이름(몬스터명·적 타워·적 경비병·상대 유저명), 피해량, 시각, **`📍 위치` 지도 즉시 이동** 지원 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.5.2` | 돈나무 수확·삭제 경제 전환 | 돈나무 자동 분당 수익 제거 → 돈나무 클릭 모달에 **`🌾 돈나무 수확하기`** 버튼 추가: 수확 시 누적 GP(구매 묘목 `1,000 + 성장 GP`, 무료 기본 나무 `성장 GP`)를 즉시 지급하고 **수확한 돈나무는 지도 및 DB에서 삭제**되도록 변경 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.6.0` | 관리자 전지구 자유 시야·접근 모드 | 운영자 계정(`daguri75@gmail.com`) 접속 시 **전지구 ADMIN 모드** 자동 활성화: ① 지구 전체 줌아웃(`minZoom 3`) 및 전장의 안개 완전 해제(전지구 모든 점령 영지·시설 실시간 표시) ② `canMoveToTile` 인접 제한 해제(지구상 어디든 자유 이동·공격·점령) ③ `👑 내 제국` 모달에 **전지구 전체 점령 영지 목록 & 즉시 워프 + 현재 지도 중앙 즉시 워프** 기능 추가 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.6.1` | 트롤 경로 수정 · 수리비 10배 · 소환비 1/10 | ① **T3 거대 트롤(`Troll1`) 에셋 경로 수정:** `worldmap/monsters/troll/...` → `worldmap/troll/PNG/Animation/Troll1/`로 수정해 10프레임 애니메이션 정상 노출 ② **공성장비·경비병 수리비 10배 상향** (`repairMult = 10`) ③ **병력·공성병기 내 위치 소환 비용 추가:** 1회 소환 시 해당 장비 생산 가격의 **`1/10 GP`** 차감 (개별/전체 소환 버튼에 비용 표시 및 GP 부족 차단) | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.6.2` | 관리자 전지구 영지 즉시 생성 | 관리자(`daguri75@gmail.com`)가 세계 어느 곳이든 영지를 즉시 생성할 수 있도록 `adminClaimTileAt(lat, lng)` 구현: ① `👑 내 제국` 모달의 **`🏗️ 지도 중앙에 영지 생성`** 버튼(지도를 세계 어디로든 드래그 후 즉시 영지 생성·DB 동기화) ② `🏰 영지 관리` 모달의 **`👑 [ADMIN] 이 위치에 내 영지 즉시 생성`** 버튼 추가 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.6.3` | 인챈트 성공 팡파르·폭죽 연출 | 장비 인챈트 성공 시 **황금 팡파르 아르페지오 + 폭죽 발사·3연발 터짐 사운드(`SFX.enchantOk`)**와 함께 화면 전체 **60 FPS 7연발 컬러 캔버스 축하 폭죽(`launchEnchantFireworks`) + 황금 축하 배너(`🎆 +N 인챈트 대성공!! 🎆`)** 애니메이션 추가 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.7.0` | 신규직업/성별/정탄/활30m/도시이름 | ① **신규 직업 3종(기사·사제·음유시인) & 성별(♂남/♀여) 선택** 추가 (기사 70프레임 Knight 에셋, 사제·음유시인 `hero/` 에셋 적용) ② **⚡ 정탄(개당 1 GP) 상점 판매 & 자동사용(`#slotSoulshot`):** 공격 시 1개 소비, 피해 ×1.5, 폭발 사운드(`SFX.soulshot`) 및 번쩍임 이펙트(`.soulshot-burst`) 구현 ③ **🏹 활 무기 3종(사냥꾼의 장궁/엘프의 명궁/발할라 신궁 · 사정거리 `30m`) & 화살(발당 1 GP) 판매**, 활 사격 시 화살 1발 소비 + 비행 화살 투사체(`.arrow-proj`)·활시위 사운드(`SFX.arrow`) 구현 ④ **내 영지별 도시 이름 설정(`myworld_set_city_name` RPC):** 성 이름표·영지 모달·DB 동기화 지원 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.7.1` | 바다 캐슬 제거 · 해안 무역항 건설 개선 | ① **순수 공해(`SEA`) 타일 판별 강화 & 바다 위 AI 캐슬 제거:** Overpass 조회에 도로·건물·토지(`highway/building/landuse`) 유무를 포함해 육지 지물이 전혀 없는 공해 타일을 `SEA`로 정확히 분류하고, 미점령 `SEA` 타일에는 AI 캐슬을 띄우지 않도록 수정 ② **해안·바다 무역항 건설 안정화:** 수변 허용 거리를 `70m → 160m`로 완화하고, 해안(`COASTAL`)·바다(`SEA`)·강(`RIVER`)·호수(`LAKE`) 영지에서 Overpass 응답 지연이나 해상 클릭 시에도 항구 건설이 막히지 않고 즉시 건설·항로 바인딩되도록 개선 | `assets/js/myworld/tile-math.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v2.7.2` | 바다 점령 성 인공 섬 자동 생성 | 미점령 순수 바다(`SEA`) 타일의 AI 캐슬은 제거하고, 점령된 바다(`SEA`) 타일(관리자 해상 영지 생성 등)에는 성 아래에 **인공 섬(`waterIsland`, 반경 175m 모래 해변 + 녹색 초원)**을 자동 생성해 바다 위 맨물에 성이 뜨지 않도록 보강 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.101` | 배포 버전 HUD 표시 도입 | 배포 반영 여부를 화면에서 즉시 확인할 수 있도록 좌상단 HUD에 **`v0.101`** 버전 표시(`#appVersionTag`) 및 스크립트 캐시 버스터(`?v=0.101`) 통일 도입 (이후 매 배포마다 `+0.001`씩 증가) | `games/worldmap.html`, `.agents/rules/myworld-doc-sync.md`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.102` | 몬스터 2배 강화 · 바닥 드랍 줍기 · 초보자 수도 성장 경로 | ① **전체 몬스터 HP·공격력 2배 강화** (`T1 2,800~3,500 HP` ~ `T5 56,000~64,000 HP`) ② **바닥 전리품 드랍·줍기 시스템:** 몬스터 처치 시 GP·골드·물약·마정석·강화서·장비가 바닥에 드랍(`.loot-drop-pill`)되며 클릭(`18m`) 또는 접근(`14m`)하여 주워야 획득 ③ **타 유저 영지 시작 초보자 성장 경로:** 영지 0개 유저가 타 유저 영지에서 시작하면 해당 영주의 모든 영지(수도 포함)로 자유 이동 허용 + 상단 **🧭 수도(T1 약한 몬스터 사냥터) 안내 및 바로이동 배너(`#beginnerGuideBar`)** 제공 + 초보자 진입 시 해당 영주 수도에 T1 몬스터 스폰 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.103` | 공성장비 소환 · 정탄/화살 구매 오류 수정 | `summonUnitToPlayer` 및 정탄/화살 구매 시 미정의 함수 `queueGpDelta` 호출로 발생하던 `ReferenceError` 수정 (`queueGpDelta` 정의 및 `flushGpDeltaToDb` 양방향 델타 플러시 지원) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.104` | 초보자 6단계 가이드 · 일일 미션 시스템 | 우측 툴독 **`🎯` 버튼 (미수령 보상 레드 배지 `#missionBadge`)** & **`#missionModal`** 추가: ① **일일 미션 5종**(매일 00:00 자동 리셋 — 출석·몬스터 5처치·바닥 전리품 5줍기·인챈트/업그레이드·공성/PvP 3회 + **올클리어 보너스 `+500 GP · 마정석×10 · 보호서×1`**) ② **초보자 6단계 시작 가이드**(첫 영지 점령·사냥/줍기·인챈트·건설·도시이름/깃발·병력 생산/소환 + 핵심 조작 팁) 구현 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.105` | 오크 계열 몬스터 크기 확대 | PNG 투명 여백으로 작게 보이던 오크 계열 스프라이트 크기 확대: `T2 오크 전사` `40→58px`, `T3 오크 대장` `44→64px`, `T3 강철 오크 군주` `46→68px` (해적 이상 체격 비율 적용) | `assets/js/myworld/territory-engine.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.106` | 스킬창·OpenMMO 에셋 누락 배포 수정 | Git 미추적 상태로 Netlify 404가 발생하던 `assets/images/openmmo/`(HP포션·초록물약·정탄 아이콘 32종 + 초상화 171종 + 외형 15종) 및 `assets/images/worldmap/mounts/openmmo/`(3D 기마 8프레임 스프라이트) 전체 커밋·배포 | `assets/images/openmmo/**`, `assets/images/worldmap/mounts/openmmo/**`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.107` | 초보자 가이드 순차 잠금 · 실제 행동 검증 | 초보자 6단계 가이드가 과거 누적 기록으로 자동 완료되던 문제 수정: **STEP 1 → STEP 6 순차 잠금(`🔒 잠김`)** 적용 및 실제 영지 점령·사냥·인챈트·건설·도시이름·병력 생산/소환을 직접 수행했을 때만 단계가 달성되도록 엄격 검증 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.108` | 초보자 GPS 공격력 2배 안내 강화 | 접속 GPS 게이트 모달, 게임 시작 배너(6.5초), 초보자 가이드 최상단 황금 박스에 **내 실제 GPS 위치 영지 내 공격력 2배(`×2.0`) 버프** 안내 강조 추가 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.109` | 영주 세금 10% · 밸런스 전면 개편 · 점령 축포 | ① **무영지 유저 타 영지 사냥/상점 10% 자동 상납(`myworld_pay_lord_tax` RPC):** 보유 영지 0개 유저가 타 유저 영지에서 사냥·상점 이용 시 수익/결제액의 10%를 해당 영주에게 자동 지급 ② **수도 몬스터 생성량 2배** (`isCapital` 타일 8~10마리) ③ **초록 물약 1회 복용 `-1` 차감 정상화** (자동충전 제거·잔여수량 명확 표시) ④ **AI 영지 제곱(`n²`) 난이도 상승:** 1번째 AI 영지는 쉬움(`×1`), 2번째부터 `(보유수+1)²` (`×4, ×9, ×16...`) 스케일링 ⑤ **돈나무 성장 상한선 `10,000 GP` 설정** (`TREE_MAX_GROWTH_GP`) ⑥ **말 이동비 10m당 `-1 GP` 거리 비례 차감** (분당 10 GP 대체, GP 부족 시 자동 하차) ⑦ **타워·캐슬 기본 체력 10배 상향** (캐슬 `120,000~1,600,000 HP`, 아처 `12,000+`, 캐논 `16,000+`) ⑧ **캐슬 점령 성공 시 불꽃놀이 축포 애니메이션(`launchEnchantFireworks`) + 팡파레 추가** | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_lord_tax_rpc` |
| 2026-12-03 | `v0.110` | 공성 장비 마정석 필수 · 마정석 사냥 전용화 | 고자본 유저의 공성 독식을 방지하기 위해 ① **공성 장비 제작에 마정석 필수화:** 이동식 대포(`900 GP + 💎마정석 30개`), 공성용 투석기(`1,200 GP + 💎마정석 50개`) ② **마정석 획득 경로 사냥 전용화:** 상점 마정석 GP 구매 버튼(`#buyMStoneBtn`), 신규 캐릭터 기본 지급(`20→0`), 미션/가이드 마정석 보상을 제거하여 **오직 몬스터 사냥 드롭**으로만 마정석을 획득하도록 변경 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `assets/js/myworld/rpg-system.js`, `assets/js/myworld/openmmo-ui.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.111` | 글로벌 장비 거래소 · 실시간 글로벌 판매 광고 | 유저 간 강화(`+N`) 장비 자유 매매 및 글로벌 광고 시스템 도입: ① Supabase `myworld_gear_market` 테이블 + Realtime + 원자적 RPC 3종(`myworld_list_gear_for_sale`, `myworld_buy_gear_listing`, `myworld_cancel_gear_listing`) 구축 ② 우측 독 **`🏪` 글로벌 장비 거래소(`#marketModal`)** 및 RPG 인벤토리 내 **`📢 글로벌 광고·매각`** 바로가기 추가 ③ 장비 등록 시 전 세계 접속 유저 화면 상단에 **보라색 실시간 글로벌 광고 배너(`#globalAdBar`)** 자동 송출, 클릭 시 즉시 거래소로 이동해 GP로 구매(판매자 GP 자동 입금·구매자 인벤토리 즉시 지급) 및 판매 완료 실시간 알림 지원 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_gear_market` |
| 2026-12-03 | `v0.112` | 영지당 방어 타워 20개 상한 | 자기 영지마다 방어 타워(아처+캐논 합산)를 **최대 20개 이하(`MAX_TOWERS_PER_TILE = 20`)**까지 자유 조합으로 설치할 수 있도록 상한 조정 및 영지 관리 UI에 합산 현황(`타워 N/20`) 표시 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.113` | 모바일 말고삐 가림 수정 · PC/모바일 단일 캐릭터 동기화 | ① **모바일 전체화면 버튼 겹침 해결:** `.onetoria-fs-float`를 하단 스킬독 위(`bottom: 74px` / 모바일 `64px`)로 이동하고 모바일 슬롯을 컴팩트하게 조정해 말고삐(`#slotHorse`) 버튼이 가려지지 않도록 수정 ② **PC↔모바일 단일 캐릭터 클라우드 동기화:** Supabase `myworld_players`에 `has_horse_reins`, `extra_state` 컬럼 및 `myworld_save_player_state` RPC 추가, 부팅 시 `trySupabaseAuth()`를 먼저 `await`하여 동일 구글 계정이면 PC·모바일 어디서 접속해도 **단 1개의 캐릭터(레벨·장비·인벤토리·소모품·말고삐·미션)가 그대로 동기화**되도록 수정 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_player_cloud_sync` |
| 2026-12-03 | `v0.114` | 전체 인게임 물가 10배 상향 | 게임 경제 밸런스를 위해 모든 상점·건설·강화·업그레이드 GP 물가를 일괄 **10배 상향** — ① 장비 상점(`1,400 ~ 23,000 GP`) · 인챈트 비용(`300 + Lv×250 GP`) ② 소모품·탈것(초록물약 3개 `800 GP`, 말고삐 `12,000 GP`, 정탄/화살 개당 `10 GP`, 마법서 3장 `900 GP`, 보호서 `1,500 GP`) ③ 시설·병력·공성병기 건설(돈나무 `10,000 GP`, 금광 `5,000 GP`, 항구 `8,000 GP`, 타워 `3,000~4,500 GP`, 경비대 `3,500~6,500 GP`, 대포/투석기 `9,000~12,000 GP`) · 광부 고용(`2,500 GP`) · 선박 건조(`1,800~3,000 GP`) · 캐슬/타워/병력 업그레이드 및 수리/소환비 일괄 ×10 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.115` | 공성병기·경비병 아군 오사 차단 · 보스 레이드 전용 16종 장비 | ① **공성 무기·경비병·타워 아군 공격 버그 수정:** `isOwnUnit`/`isMyTower` 소유권 판별 강화 및 로그인 시 내 영지 시설 소유권 자동 정규화로 아군 플레이어·경비병·타워 오인 공격을 원천 차단 ② **보스 레이드 전용 희귀 16종 장비 상점 제외:** 화염의 룬 랜스·엘프의 명궁·드래곤 슬레이어·발할라 신궁·이지스 갑주·발할라 왕관·대지의 부적·룬 마력 귀걸이·판금 건틀릿·모직 망토·그림자 망토·거울 방패·십자 장식 허리띠·발키리 강철 장화·루비 힘의 반지·제국 영주의 인장을 상점에서 제외하고 **보스급 레이드 몬스터(T4~T5 `isBoss`) 사냥 시 낮은 확률(T4 5% / T5 8%)**로만 획득 + 축포 연출 추가 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.116` | 인벤토리 더블클릭(더블탭) 즉시 장착·해제 | 가방(인벤토리) 아이템 칸을 **더블클릭(모바일 더블탭)**하면 즉시 장착되고, 장착된 아이템을 한 번 더 더블클릭하면 즉시 해제되는 토글 UX(`bindBag` `onToggleEquip`) 추가 | `assets/js/myworld/openmmo-ui.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.117` | 레벨 중심 데미지 대폭 상향 (장비 독식 방지) | 장비만 좋은 저레벨 유저의 독식을 방지하기 위해 `calcDerivedStats`의 레벨 기여도를 대폭 상향: **레벨 기본 ATK `Lv×140 + Lv²×18`**, **레벨 데미지 배율 `1 + (Lv-1)×8%`**, **레벨 DEF `Lv×35 + Lv²×4`**, **레벨 HP `Lv×450 + Lv²×35`** 적용 | `assets/js/myworld/rpg-system.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.118` | 공성 병기 무거운 무쇠(Cast-Iron) 스타일 색상 변경 | 이동식 대포·공성 투석기(`.siege-img`)의 밝은 주황색 톤을 제거하고 묵직한 **무쇠(다크 건메탈 스틸)** 메탈릭 톤과 깊은 그림자로 변경 | `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.119` | PC↔모바일 동기화 시 고레벨 캐릭터 우선 보존 | 동일 계정으로 모바일 저레벨 캐릭터(예: Lv.1)가 먼저 클라우드에 올라간 상태에서도 PC의 고레벨 캐릭터(예: Lv.6)가 덮어쓰이지 않고 **더 높은 레벨/경험치 캐릭터를 최우선 보존·클라우드 동기화**하도록 보강 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.120` | 상점에 HP 회복 빨간 물약 판매 추가 | RPG 상점(`🎒 장비/매각` 탭)에 **❤️ HP 회복 빨간 물약**(`10개 500 GP` / `50개 2,500 GP`, 개당 50 GP · 무영지 10% 영주 수수료 연동) 구매 상품 추가 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.121` | 모달 앞단 최상위 성공/실패 토스트 알림 | 모달이 열려 있을 때 알림 배너가 모달 뒤에 가려지던 문제 해결: 최상위 레이어(`z-index: 99999`) **`#frontToast`**를 추가해 모든 성공(초록)·실패(빨강) 사유 메시지를 모달 앞단에 즉시 표시 | `games/worldmap.html`, `assets/js/myworld/myworld-app.js`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.122` | 선전 포고 10분 공성 대기 · AI 몬스터 성 방어 집결 · 사냥 병기 소환 금지 | ① **선전 포고 후 10분 준비 시간(`WAR_PREP_MS`):** 적 캐슬(AI/타 유저)은 즉시 공격 불가, 선전 포고 후 **10분 카운트다운**(`📯 선전포고 MM:SS`) 경과 뒤부터 공성 가능(타 유저에게는 선전 포고 긴급 경보 자동 전송) ② **AI 몬스터 성 방어 집결:** AI 영지에 선전 포고 시 해당 영지의 모든 몬스터가 성 주변으로 집결(`rallyToCastle`)해 방어에 참여 ③ **경비대·공성 병기 사냥 사용 금지:** 경비대·이동식 대포·투석기는 필드 사냥에 소환/참전 불가하며, **선전 포고 10분 후 공성전** 또는 **내 영지가 공격·침입받을 때 영주의 방어용**으로만 소환 가능 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.123` | 돈나무 묘목 1,000 GP 복구 · 90% ÷ N 배당 풀 균등분배 | 인플레이션 및 자전거래 무한 복사를 원천 차단하기 위해 ① 돈나무 묘목 가격을 **`1,000 GP`**로 복구 ② 새 묘목 구매 시 **90%(`900 GP`)를 기존 모든 살아있는 돈나무 수(`N`)로 균등 배당(`900 ÷ N`, 10% 소각)**하고 나무당 최대 **`10,000 GP` 상한**까지 수확 가능하도록 `globalTreePoolPerTree` 누적 배당 알고리즘으로 개편 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.124` | GP 거래기록·세션 정산·강제종료 자동복구(4중 안전망) | ① Supabase `myworld_gp_sessions` (입장/퇴장 잔액·순손익)·`myworld_gp_tx_applied` (`tx_id` 멱등키) + `myworld_open_gp_session` / `myworld_settle_gp_batch` RPC 구축 및 `economy_transactions` 상세 원장 기록 ② 모든 GP 증감 경로를 로컬 영구 저널(`onetoria_myworld_gp_journal_v1`)로 통합 ③ 20초 주기 체크포인트 + `✕` 나가기 시 완료 대기 정산 + 정산 없이 강제 종료/백그라운드 전환 시 `fetch(..., { keepalive: true })` 전송 ④ 재접속 시 미정산 저널 최우선 멱등 복구 후 DB 잔액 동기화 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_gp_ledger_sessions` |
| 2026-12-03 | `v0.125` | 내 캐릭터 위치 확인 & 바로가기 버튼(`📍`) 추가 | 모바일에서 내 캐릭터 위치를 한눈에 찾고 바로 이동할 수 있도록 우측 독 황금 **`📍` 버튼(`#findMeBtn`)** 및 좌상단 캐릭터 상태창 탭 시 즉시 줌인 + 황금빛 위치 핑(`📍 내 캐릭터!`) 연출 추가 | `games/worldmap.html`, `assets/js/myworld/myworld-app.js`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.126` | 레벨 구간별 몬스터 전투 밸런싱 재조정 | 유저 과도한 화력을 하향 조정하고 몬스터 티어별 스탯을 재설계해 **Lv.1~10 → T1 (`HP 5.5K~7.2K`), Lv.11~20 → T2 (`HP 24K~32K`), Lv.21~30 → T3 (`HP 75K~102K`), Lv.31~40 → T4 보스 (`HP 240K~310K`), Lv.41+ → T5 보스 (`HP 580K~720K`)** 적정 사냥 밸런스 적용 + `docs/myworld_monsters_drops.xlsx` 최신 갱신 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, `docs/myworld_monsters_drops.xlsx` |
| 2026-12-03 | `v0.127` | 마이월드 인게임 화폐 `골드` 분리 (0골드 시작) · 마이페이지 `골드 ↔ GP` 환전 | ① 마이월드 게임 중에는 `economy_accounts` GP를 직접 건드리지 않고 전용 **`골드(myworld_players.gold_balance)`**로 분리(최초 접속 **`0 골드`** 시작) ② 게임 종료 후 **[마이페이지(`mypage.html`)](mypage.html)**의 `🗺️ 마이월드 골드 ↔ ONETORIA GP 환전` 패널에서 `myworld_exchange_gold_to_gp` / `myworld_exchange_gp_to_gold` 원자적 RPC로 1:1 환전 및 `economy_transactions` 100% 정확 기록 | `mypage.html`, `games/worldmap.html`, `assets/js/myworld/myworld-app.js`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_gold_currency_and_exchange` |
| 2026-12-03 | `v0.128` | 🐉 정시 월드 보스 레이드 (실시간 협동 · 기여도 순위 보상) | ① Supabase `myworld_world_bosses` + `myworld_boss_damage` + Realtime + 원자적 RPC 3종(`myworld_spawn_world_boss`, `myworld_hit_world_boss`, `myworld_claim_boss_reward`) 구축 ② 매일 **12:00 · 20:00 · 22:00** 정시 전 서버 출현(관리자 즉시 소환 지원) + 상단 **🔥 레이드 실시간 배너(`#worldBossBar`) & 무료 즉시 워프(`⚡ 레이드 참전`)** ③ 우측 독 **`🐉` 레이드 모달(`#bossRaidModal`)**에 실시간 딜량 TOP 10 · 기여도 순위 보상(1위 `20,000 골드 + 💎15 + 보스 16종 장비 35%`, 막타 `+5,000 골드 + 💎5`) 구현 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_world_boss_raid` |
| 2026-12-03 | `v0.129` | 인게임 전체 화폐 표기 `골드` 일괄 통일 | 마이월드 내 모든 UI·상점·거래소·영지·시설·업그레이드·인챈트·미션·토스트 안내 문구의 `GP` 표기를 **`골드`**로 일괄 통일(160개 문구 일괄 교체, 마이페이지 환전 안내 제외) | `games/worldmap.html`, `assets/js/myworld/myworld-app.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/rpg-system.js`, `assets/js/myworld/openmmo-ui.js`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.130` | 🤝 길드(연맹) & 10분 선전포고 합동 공성전 | ① Supabase `myworld_guilds` · `myworld_guild_members` · `myworld_guild_alerts` + Realtime + RPC 4종(`myworld_create_guild`, `myworld_join_guild`, `myworld_leave_guild`, `myworld_broadcast_guild_war_alert`) 구축 ② **길드원 영지 무료 자유 이동**(`canMoveToTile` 동맹 허용 + 우측 독 `🤝` 길드 모달 내 `⚡ 무료 이동` 워프) & 동맹 영지 에메랄드(`#10b981`) 시각 표시(`[🤝 동맹]` 배지) ③ **아군 판정(오사 원천 차단):** 동맹 성·타워·경비대·유저 간 공격 차단 ④ **동맹 영지 방어 지원군 소환(`canSummonArmyHere`):** 동맹 성이 선전포고·침입·공격 경보 시 길드원이 자신의 경비대·공성 병기를 동맹 영지에 즉시 소환해 합동 방어 ⑤ **길드 전용 선전포고 긴급 경보:** 타 유저가 길드원 성에 선전포고 시 전 길드원에게 실시간 긴급 경보 모달 + `🛡️ 방어 출동` 1클릭 합류 지원 | `games/worldmap.html`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_guild_alliance` |
| 2026-12-03 | `v0.131` | OpenMMO 기반 T2·T3 몬스터 11종 대폭 확장 | `Julian-adv/OpenMMO` 몬스터 도감·렌더 및 보유 풀프레임 애니메이션 에셋을 결합해 **T2 몬스터 6종 추가(총 9종):** `홉고블린 투사`, `해골 병사`, `놀 추적자`, `부유 눈`, `잊혀진 망자`, `버그베어 집행자` / **T3 몬스터 5종 추가(총 8종):** `도적왕`, `저주받은 광부 망령`, `오우거 군주`, `전투 트롤`, `빙결 트롤 군주` 구현 (전 몬스터 PNG 투명화·프레임 경로 100% 검증) | `assets/js/myworld/territory-engine.js`, `assets/images/worldmap/monsters/openmmo/**`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-03 | `v0.133` | 🏆 주간 시즌 랭킹 & 패권 칭호 (적용자: Claude) | ① 3개 부문 주간 랭킹(🏰 최다 영지 제국왕 · ⚔️ 최고 레벨 최강자 · 🐉 주간 보스 딜량왕) 실시간 TOP 10 — 우측 독 `🏆` 모달(`#seasonModal`) ② 매주 **일요일 24:00(UTC+7)** 결산: 부문별 Top 3 → `myworld_season_awards` (pg_cron `myworld_weekly_season_settle` + 보드 조회 시 미결산 주 자동 결산 이중 안전장치) ③ 챔피언(직전 결산 주 Top 3): 머리 위 왕관(금·은·동)·오라, 이름표 칭호, 성 위 전용 깃발 — 다음 결산까지 유지 ④ 보상: 1위 50,000 골드 + 보호주문서 5 / 2위 30,000 + 3 / 3위 15,000 + 2 (`myworld_claim_season_reward`, 골드는 서버 `gold_balance` 지급) | `supabase/myworld_season_ranking.sql`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html` |
| 2026-12-03 | `v0.133` | 💀 현상수배(Bounty) & 복수전 (적용자: Claude) | ① 악명: 타 유저 영지 침공 +15 · PvP 처치 +10, 행위마다 시스템 현상금 자동 적립(3,000 / 2,000 골드) — `myworld_bounty_event` ② 악명 30 이상 = **🔴 현상수배 영주**: 캐릭터 발밑 붉은 고리·이름표 `💀현상금`, 성 위 `🔴 현상수배` 태그 ③ 현상수배자 PvP 처치 시 누적 현상금 전액 획득(서버가 대상 hp 0 · 60m 이내 확인, 악명·현상금 초기화) — `myworld_claim_bounty` ④ 복수: 악명 있는 유저에게 내 골드로 현상금 추가(최소 1,000, 서버 차감) — `myworld_post_bounty` ⑤ 우측 독 `💀` 게시판(`#bountyModal`): 수배 목록·마지막 목격 위치 추적·최근 현상금 소식, PvP 사망 시 복수 안내 | `supabase/myworld_bounty.sql`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html` |
| 2026-12-04 | `v0.134` | 캐슬 중심 반경 100m 몬스터 접근 금지 안전지대 | 안전지대 부활 후 몬스터에게 재차 사망하는 문제 해결: **캐슬 중심 반경 100m(`CASTLE_SAFE_RADIUS_M = 100`)** 이내 몬스터 스폰·추격·접근·공격 전면 차단 + 내/동맹 캐슬 100m 에메랄드 안전지대 원형 표시 + 부활 시 주변 몬스터 즉시 120m 밖 밀어내기 적용 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.136` | 전 몬스터 23종 12티어(T1~T12) 체계 전면 개편 | 기존 5티어 체계를 **12티어(T1~T12)**로 세분화하여 23종 전 몬스터 재배치(T1~T11 각 2종 + T12 최종 보스 `바르칸 군주`) · 티어별 HP(`4.5K→850K`), ATK(`280→10,500`), DEF(`70→4,400`), EXP(`140→4,800`), 처치 골드(`12→500`), 보너스 골드 토큰(`20→850`), 마정석·강화서·보호서·단계별 장비 드롭 풀(`DROP_GEAR_BY_TIER` 1~12) 및 AI 캐슬 HP/수비대/이름표 색상(`t1~t12`) 전면 연동 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.137` | 선착순 독점 선전포고 & 길드 합동 공성권 (안 A) | ① Supabase `myworld_war_declarations` + Realtime + `myworld_declare_war` / `myworld_clear_war_declaration` RPC 구축 ② **선착순 독점 공성권(준비 10분 + 공성 30분):** 이미 선전포고·공성 중인 성에는 타 유저/타 길드의 중복 선전포고·공격·병기 소환 차단(`🔒 공성중 MM:SS` 표시) ③ **같은 길드원 합동 공성 공유:** 선전포고자와 같은 길드원은 동일 타이머를 공유해 함께 공성 및 병기 소환 가능 ④ 30분 만료 또는 점령 완료 시 잠금 자동 해제 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_war_declarations` |
| 2026-12-04 | `v0.153` | 👹 에셋 풍부한 기존 몬스터 4종 복원 (적용자: Claude) | 운영자 지시: v0.152 3D 몬스터는 그대로 두고, 프레임·해상도가 풍부했던 기존 2D 몬스터 4종을 **새 키로 추가 복원** — `zombie_walker`(T5 잊혀진 망자, zombie1 46장) · `zombie_miner`(T7 저주받은 광부 망령, Zombie3 46장) · `troll_brute`(T9 전투 트롤, Troll2 70장) · `troll_giant`(T9 거대 트롤, Troll1 70장). 스탯은 예전 값 그대로, `TIER_MONSTERS` 5·7·9티어 스폰 풀에 함께 등장. 저해상도였던 고블린·코볼트·오크·해적(40~128px)은 복원하지 않음 | `assets/js/myworld/territory-engine.js`, `myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.152` | 🎁 바닥 드롭·줍기(F) · 부활 창 버그 · 전투 연출 · T1~T9 3D 애니메이션 (적용자: Claude) | ① 몬스터·유저 사망 시 아이템이 바닥에 떨어지고 F 키/🖐️ 줍기 버튼/클릭으로 줍기, 가방에서 바닥에 버리기, 신규 아이콘 2종(돈주머니·보호 주문서) ② 사망 시 부활 창이 새로고침 전까지 안 뜨던 문제 수정(창 우선 표시 + 매 틱 재표시) ③ 공성 중 `castleMarkers` 미정의 오류로 게임 틱이 멈추던 문제 수정 ④ `combat-fx.js` 전투·스킬 연출(피해 숫자·치명타·넉백·돌진·피격 화면·스킬 잔상·처치 연출) ⑤ T1~T9 몬스터 13종을 Quaternius·KayKit(CC0) 3D 골격 애니메이션 렌더로 교체(일부 이름 변경). 상세 **2.7절** | `assets/js/myworld/myworld-app.js`, `combat-fx.js`, `openmmo-ui.js`, `territory-engine.js`, `games/worldmap.html`, `assets/images/worldmap/monsters/q3d/*`, `assets/images/openmmo/items/{loot_bag,protect_scroll}.webp` |
| 2026-12-04 | `v0.151` | 🐉 드래곤 고삐 (적용자: Claude) | 영지 10개 이상 영주 전용, 🧙‍♂️ 희귀 아이템 상인에게 💎 마정석 500개로 구매. 하단 🎒 버프 그룹 안 🐉 버튼 탑승 — 기수는 말 탈 때와 같은 3D 기마 자세(말만 숨긴 렌더, `assets/images/openmmo/dragonride/*.webp` 79종)로 드래곤 등에 앉음 — 시속 100km 비행(물 위 통과), 10m당 10 골드(부족 시 자동 하차), 탑승 중 모든 공격이 🔥 화염 브레스(피해 ×1.5 · 사거리 20m · 화살 소모 없음), 공성 가능, 말·도보 원정 모드와 동시 사용 불가. 상세 **2.6절** · 플레이 가이드 7번 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.148` | 🚶 도보 원정 모드 (적용자: Claude) | 하단 `🚶` 버튼으로 켜는 실제 걷기 모드 — 실시간 GPS 송신(`watchPosition`)으로 캐릭터가 실제 위치를 따라 이동, **공격력·방어력 ×2 → 원정 2km에 ×4**, **100m당 100 골드 · 하루 최대 10km(10,000 골드)**, 말 탑승 불가, 지도 클릭 이동 불가(실제 위치 60m 안 목표만 공격), **시속 20km 초과 구간 무효 + 1분 버프 중지**, 정확도 50m 초과 측정값 무시, 송신 45초 끊기면 버프 중지. 상세 규칙 **2.5절**, 초보자 가이드(🎯 미션 > 🌱 초보자 가이드)·플레이 가이드 6번 항목에 안내 | `assets/js/myworld/myworld-app.js`, `rpg-system.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.141` | 🏰 캐슬·아처타워·캐논타워 레벨별 이미지 (적용자: Claude) | Lv1~10 레벨업마다 지도 아이콘 교체 — Kenney Castle Kit(CC0) 부품을 레벨마다 더 높고 크게 조립해 Blender로 렌더, 포인트 색은 Lv1~3 목재 → 4~6 파랑 → 7~9 빨강 → 10 황금. 아이콘 크기도 레벨 따라 커짐(캐슬 78→104px, 타워 50→66px). 이미지 경로 `assets/images/worldmap/levels/{castle\|archer\|cannon}_lv{N}.webp`, 헬퍼 `getLevelBuildingImage(kind, level)` · `getLevelBuildingScale(level, max)` (`territory-engine.js`). 파손(wreck) 상태는 기존처럼 회색 필터 | `assets/js/myworld/myworld-app.js`, `territory-engine.js`, `assets/images/worldmap/levels/*` |
| 2026-12-04 | `v0.141` | 🌊 수로 데이터 Supabase 공유 캐시 (적용자: Claude) | Overpass에서 한 번 받은 타일(z15)의 지형 분류(`terrain`)와 물 좌표열(`paths`)을 `myworld_tile_water` 테이블에 저장해 모든 플레이어가 공유. 조회 순서 메모리/localStorage → Supabase(`myworld_tile_water_get`, 40ms 묶음 조회) → Overpass(성공 시 `myworld_tile_water_put`으로 저장, 로그인 유저만). 먼저 저장된 값 유지(first-write-wins), 180일 지난 값만 갱신. Overpass 실패·부분 실패 응답은 저장 안 함. SQL 미배포 시 자동으로 기존 Overpass 방식 유지 | `supabase/myworld_tile_water.sql`, `assets/js/myworld/tile-math.js`, `myworld-app.js` |
| 2026-12-04 | `v0.139` | 레이드급 보스 5종(T10~T12) 일반 필드 상시 스폰 제외 · 정시 레이드 전용화 | `ensureTileMonsters()`에서 `isBoss: true` 레이드 보스 5종(`빙결 트롤 군주`, `테라클래시`, `고대 드래곤`, `그림자 군주`, `바르칸 군주`)의 일반 필드 상시 스폰을 차단하고, **매일 12:00 · 20:00 · 22:00 정시 월드 보스 레이드(`WORLD_BOSS_ROSTER`)**로만 출현하도록 통합 (T10~T12 일반 필드는 최상위 일반 몬스터인 T9 전투/거대 트롤이 순찰) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.140` | 👑 영주 소환 레이드 보스 5종(A~E) · 입장료 경제 · ⛪ 성당 · 🧙‍♂️ 희귀 상인 NPC | ① 신규 투명 PNG 에셋 2종 제작(`cathedral.png`, `rare_merchant.png`) 및 `CATHEDRAL`(성당, 영지당 1개) 시설·금광 최대 매장량 `1,500,000 골드` 상향 ② Supabase `myworld_boss_entries`, `myworld_lord_raid_cooldowns` + RPC `myworld_summon_lord_raid_boss` / `myworld_pay_raid_entry` / `myworld_claim_boss_reward` 확장 ③ 영지 조건별 5종 소환(돈나무50→빙결트롤 1일/💎50/1,000골드, 100만+금광→테라클래시 2일/💎100/2,000골드, Lv10아처10→드래곤 3일/💎200/4,000골드, Lv10캐논10→그림자군주 4일/💎400/8,000골드, 성당→바르칸 5일/💎800/16,000골드) + 글로벌 알림 + 입장료 소환 영주 즉시 정산 ④ 참여자 기여도 순위 💎 마정석 보상 + 레이드 시작 1시간 전~후 1시간 보스 옆 **🧙‍♂️ 희귀 상인 NPC(마정석 전용 16종 상점)** 구현 | `assets/images/worldmap/shops/cathedral.png`, `assets/images/worldmap/shops/rare_merchant.png`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_lord_raid_system` |
| 2026-12-04 | `v0.142` | 👑 관리자 테스트용 골드·마정석 즉시 지급 버튼 | 운영자(`daguri75@gmail.com`) 전용 `👑 내 영지 목록` 모달에 **테스트용 `+10,000,000 골드 · 💎마정석 +5,000개` 즉시 지급 및 DB 동기화 버튼** 추가 (성당·Lv.10 타워·5종 영주 레이드 소환·희귀 상인 테스트 편의성 확보) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.143` | 👑 관리자 전용 희귀 16종 장비 전체 지급 · 희귀 상인 상시 열기 | 운영자(`daguri75@gmail.com`) 전용 `👑 내 영지 목록` 모달에 **보스 전용 희귀 16종 장비 전체 지급 버튼** 및 **🧙‍♂️ 희귀 상인 NPC 상점 상시 열기 버튼** 추가 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.144` | 사망 눕기 수정 · 전투/피격/사망/채굴 사운드 강화 · 성향 왕관 · 전 몬스터 애니메이션 완성 | ① **사망 시 캐릭터 눕기 수정:** `openmmo-ui.css`의 `.omo-dead { transform: none }` 버그를 제거해 OpenMMO 캐릭터도 사망 시 `-88도` 쓰러짐(`playerFallDown`) 적용 ② **사운드 전면 고도화:** 묵직·시원한 검격/치명타(`SFX.slash`/`SFX.crit`), 피격 비명(`SFX.hurt`), 사망 비명+쓰러짐(`SFX.death`), 금광 클릭 채굴음(`SFX.mine`) 구현 ③ **성향 왕관(`.align-crown`):** 유저 머리 위 왕관이 PvP를 많이 하면 점점 **빨간색**, 몬스터를 많이 잡으면 점점 **파란색**으로 실시간 변화 ④ **정지 몬스터 5종 풀 애니메이션 제작:** OpenMMO 5종(`hobgoblin`, `gnoll`, `floating_eye`, `bugbear`, `ogre`)에 27프레임(`idle/walk/attack/hit/death`) 투명 PNG 총 135장 생성·적용 (전 몬스터 23종 100% 애니메이션 완료) | `assets/css/openmmo-ui.css`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `assets/images/worldmap/monsters/openmmo/**`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.145` | 사망 중 이동·기립 버그 완전 수정 · 웹 단계 이중 접속 원천 차단 | ① **사망 중 서서 돌아다니는 버그 완전 차단:** `moveValkyrieTo`, `map.on("click")`, `castSkill`, `onOtherPlayerClick`, `gameTick` 이동 루프에 `state.isDead || hp <= 0` 전면 가드 적용 + HP 0 복원 시에도 즉시 사망 눕기 상태 및 부활 모달 강제 유지 ② **웹 단계 이중 접속 차단(`#dupSessionModal`):** `BroadcastChannel` + `localStorage` 2초 하트비트 락(`onetoria_myworld_tab_lock_v1`)으로 동일 브라우저에서 두 번째 탭/창으로 접속 시 웹 진입 단계에서 즉시 차단·게임 루프 정지 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.146` | 서버(Supabase) 단일 세션 락 — 타 브라우저·PC↔모바일 최초 이중 접속 원천 차단 | ① Supabase `myworld_active_sessions` + Realtime + RPC 3종(`myworld_claim_session`, `myworld_heartbeat_session`, `myworld_release_session`) 구축 ② 동일 계정으로 다른 브라우저·시크릿창·PC↔모바일에서 접속 시도 시 **로그인 직후 최초 진입 단계에서 즉시 차단(`#dupSessionModal`)** ③ 비정상 종료 복구용 **`🔥 기존 접속 강제 종료 후 여기서 접속`** 버튼 제공 (기존 세션은 Realtime으로 0.1초 내 자동 잠금·저장 중단되어 골드 덮어쓰기 원천 방지) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_single_active_session` |
| 2026-12-04 | `v0.147` | HP 소진 후 미사망 버그 수정 (사망 자동회복 차단 · HP바 빈바 착시 해결 · 좀비 몬스터 정리) | ① **사망 후 6.5초 뒤 HP 자동회복 버그 수정:** `gameTick` 자연회복에 `!state.isDead && state.player.hp > 0` 조건 추가로 HP 0 사망 상태가 되살아나지 않도록 차단 ② **HP바 빈 바 착시 해결:** 유저/몬스터가 살아있을 때(`hp > 0`) 최소 `3~4%` 너비를 보장해 1% 미만 잔여 체력이 0처럼 보이는 문제 해결 ③ **몬스터 HP 0 즉시 처치 안전망:** `gameTick`에서 `hp <= 0` 또는 `NaN` 몬스터 즉시 `killMonster()` 처리 및 사망/처치 로직 예외 안전화 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.135` | 🧭 오른쪽 도구 버튼 18개 → 7개로 묶기 (적용자: Claude) | 비슷한 기능끼리 버튼 하나로 묶고 열린 창 위에 탭 줄 표시 — 🏰 영지(영지 관리·내 영지 목록·소환/귀환) · ⚔️ 캐릭터(캐릭터·거래소) · 🎯 퀘스트(미션·보스 레이드·시즌 랭킹) · 🤝 대인(길드·현상수배·전투 기록) · ⚙️ 설정 메뉴(GPS·지도·효과음·가이드). ✕ 나가기 · 📍 내 위치는 그대로. 숨긴 버튼은 DOM에 남겨 기존 로직 무변경, 숨긴 버튼 알림은 대표 버튼의 주황 점 배지로 표시 | `assets/js/myworld/dock-groups.js`, `games/worldmap.html` |
| 2026-12-04 | `v0.138` | 💰 황금 고블린 & 신규 퀘스트 (적용자: Claude) | ① 필드 일반 몬스터 처치 시 **5%** 확률(3분 쿨다운)로 내 근처 18~28m에 `✨ 황금 고블린` 출현 — 금빛 스프라이트·남은 시간 이름표(⏱20s, 6초 이하 빨간 깜빡임) ② 플레이어가 45m 안에 오면 반대쪽으로 지그재그 도주(11 km/h, 도보 20 km/h보다 느림), 맞으면 0.7초 비틀 ③ **20초 안에 처치** 시 2,000~4,000 골드 + 💎마정석 1~2 (+5% 보호 주문서 1) · 놓치면 연기와 함께 사라짐 ④ 신규 퀘스트 `🎯 미션 > 🌟 황금 고블린`: 누적 포획 1·5·15·30마리 단계 보상(최대 20,000 골드 · 📜8 · 🛡️8 · ✨5, 마정석 없음), 미션 배지 연동 (`missionState.goldGoblin`) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html` |
| 2026-12-04 | `v0.138` | ❤️ 빨간 물약(HP 회복) 대방출 (적용자: Claude) | 인플레이션과 무관한 소모품이라 넉넉히 지급 — ① 몬스터 드롭: T1 75% 2~4개 → T12 95% 6~8개 ② 신규 캐릭터 시작 100개 ③ 레벨업마다 +20 ④ 일일 출석 +50 · 전리품 미션 +30 · 초보자 STEP2 +50 ⑤ 황금 고블린 포획 +30 ⑥ 바닥나면 무료 긴급 보급 30개(기존: 40골드에 5개) ⑦ 상점가 개당 50 → 5 골드(100개 500골드 / 500개 2,500골드) ⑧ 기존 유저 포함 1회 선물 200개(`redPotionGift1`, 서버 extra_state 저장) | `assets/js/myworld/myworld-app.js`, `territory-engine.js`, `rpg-system.js` |
| 2026-12-04 | `v0.138` | 🔁 재접속 유도 퀘스트 4종 (적용자: Claude) | `🎯 미션 & 퀘스트` 창 탭 6개로 확장 — ① **🔥 7일 연속 출석**: 날마다 커지는 보상, 하루라도 빠지면 1일차 리셋, 7일차 개근 대박(✨×3 · 📜×3 · 🛡️×3 · ❤️×100 · 1,500골드), 접속 시 "연속 N일째" 안내 ② **⏳ 4시간마다 무료 보급 상자**: 물약·정탄 + 랜덤 주문서(8% 보호서 대박), 남은 시간 표시 ③ **📅 주간 도전 6종**(5일 접속·몬스터 200·전리품 120·영지 3·인챈트 10·황금 고블린 2, 매주 월요일 초기화) + 주간 올클리어 상자 ④ **🏅 평생 업적 21단계**(몬스터 학살자 Ⅰ~Ⅴ · 정복왕 · 성장의 길 · 장인의 손길 · 황금 수집가 · 개근왕) — 다음 단계만 보여 줘 늘 다음 목표가 보이게 ⑤ 받을 보상은 🎯 배지 숫자에 합산(1분마다 갱신). 인플레이션 방지를 위해 보상은 소모품 위주 · 골드 소량 · 💎마정석은 퀘스트 보상에서 제외(사냥 전용 희소 자원). 상태는 `missionState.retention`(서버 extra_state 동기화) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html` |
| 2026-12-04 | `v0.138` | 💎✨ 희귀 자원 정책 확정 · 보호 주문서 하향 (적용자: Claude) | 운영자 지시: 마정석·보호 주문서는 희귀템 — **섹션 6.1 희귀 자원 정책** 신설. 마정석: 퀘스트·출석·보급·업적·시즌 보상에서 전면 제외(사냥·보스 전용), 황금 고블린 3~6 → 1~2. 보호 주문서: 몬스터 드롭 T3+ 최대 45%·2장 → **T5+ 1~6%·1장**, 상점 1,500골드 무제한 → **20,000골드·하루 1장**, 시작 3 → 1장, 일일 올클리어·보급 상자·주간 개별 도전에서 제외, 출석 7일차/주간 올클리어 각 1장, 업적·고블린 단계 상위만 1~3장, 고블린 처치 25% → 5%, 시즌 랭킹 5/3/2 → 2/1/1(SQL) | `docs/MYWORLD_DEV_GUIDE.md`, `assets/js/myworld/myworld-app.js`, `territory-engine.js`, `rpg-system.js`, `supabase/myworld_season_ranking.sql` |
| 2026-12-04 | `v0.149` | ⚔️ 공성전 대규모 업그레이드(길드원 소환·실시간 성 위 타이머·학익진·대형 캐슬 HP·정탄·폭죽·전 스킬 적중&애니메이션) | ① **길드원 공성 소환 신청(`requestGuildSiegeRally`):** 선전포고한 적 성 공성 시 대형 공성 HUD의 `📯 길드원 공성 소환` 버튼으로 전 길드원에게 실시간 집결 경보 발송 ② **성 위 공지 & 개전/공성 실시간 타이머:** 선전포고 시 해당 성 마커 위 리본에 `📯 [공격자] 선전포고! 개전 MM:SS` / `🔥 [공격자] 공성전! MM:SS` 표시 및 1초 단위 라이브 카운트다운·개전 자동 알림 ③ **소환 AI 병력 학익진(鶴翼陣) 진형 공격:** `summonUnitToPlayer()`에서 적 성 방향을 기준으로 중앙 선봉 근접 경비대 + 좌우 외곽 양익 대포·투석기 반달형 포위 진형 전개 ④ **공성 대형 캐슬 HP 바(`#siegeHpBar`):** 공성 진행 중 화면 상단 중앙에 대형 HP 바·남은 시간·수비대 방어막 상태·길드 소환 버튼 상시 표시 ⑤ **공성 정탄(Soulshot) & 화살 적용:** `attackCastle()`에 `consumeAttackAmmoAndSoulshot` 연동(×1.5 정탄 폭발·이펙트·사운드 정상 발동) ⑥ **공성 성공 2연속 폭죽:** `completeConquest()` 점령 완료 시 2웨이브 축하 폭죽(`launchEnchantFireworks`) 발사 ⑦ **전 스킬 캐슬 적중 & 스킬별 VFX 애니메이션:** `slash`·`lightning`·`ice`·`fire`·`meteor` 5종 스킬 전부 캐슬에 적중(`Math.max(sk.radiusM, 65)`) + 전용 스킬 애니메이션(`spawnSkillVfx`) 구현 | `games/worldmap.html`, `assets/js/myworld/myworld-app.js`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.150` | ⚡ 레이드 보스 정령탄(기승 포함)·스킬 적중 수정 & 하단 버튼 그룹화 단순화 | ① **레이드 보스 정령탄 폭발·사운드·화살 정상화:** `attackWorldBoss()`에서 단순 수량 차감 대신 `consumeAttackAmmoAndSoulshot()`를 호출하도록 수정해 도보/말 탑승 상태 모두 정령탄 폭발(`spawnSoulshotBurst`)·사운드(`SFX.soulshot`)·`⚡` 피해 표시·화살 투사체 정상 발동 ② **전 스킬 레이드 보스 적중:** `castSkill()`에 `activeWorldBoss` 판정(`Math.max(sk.radiusM, 65)`m) 추가 ③ **하단 스킬독 12개 → 8개 단순화·그룹화:** 급하게 쓰는 전투 스킬 5종(`⚔️⚡❄️🔥☄️`) + HP 포션(`💚`)만 상시 노출하고, 보조 버튼은 2개 팝오버 그룹(`🎒 버프·이동`: 정탄·초록물약·말고삐·도보원정 + 활성 개수 배지 / `🏗️ 빠른 건설`: 돈나무·금광)으로 정리 (기존 버튼 DOM ID 유지로 로직 100% 호환) | `games/worldmap.html`, `assets/js/myworld/myworld-app.js`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.155` | 🛡️ 경비병·AI 병력 '평시 방어(guard)' vs '공성전 출격(siege)' 상태 분리 · 영지 경계 추격 차단 | 적 경비대가 타 영지(내 영지)까지 끝없이 추적해 오던 운영 문제 해결: 모든 경비대·공성병기 유닛에 `isSiegeMode` / `aiRole` (`"guard"` \| `"siege"`) 플래그 도입 — ① **평시 방어(`aiRole="guard"`, `isSiegeMode=false`):** 소속 영지(`tileKey`) 내부에 침입한 적만 인식, 적이 영지 경계를 벗어나거나 이동 위치가 경계를 넘으면 **즉시 추격 중단(`aggro=false`) 후 스폰 초소(`homeLat/homeLng`)로 복귀**(`↩️ 적 경비병 [복귀]` 표시) ② **공성전 출격(`aiRole="siege"`, `isSiegeMode=true`):** 적 영지 공성 소환 시 영지 경계 제한 해제, 적 수비대·적 성채 웨이포인트를 향해 진격·공격 (`returnUnitToCapital` 시 `guard` 복원) ③ **영지 소속 몬스터(성 방어 집결 포함):** 타 영지(`m.tileKey` 밖)로 도주한 유저 추격 금지 및 원위치 복귀 강제 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.156` | ❤️ 빨간 물약(HP 포션) 과잉 공급 대폭 하향 · 소모품 경제 정상화 | 운영자 피드백(빨간 물약 과도한 배포 방지): ① **몬스터 드롭 하향:** `T1 75% 2~4개 → T12 95% 6~8개`에서 **`T1 18% 1개 → T12 40% 1~2개`**로 대폭 축소 ② **무료 무한 리필·200개 선물 폐지:** `#slotHeal` 바닥 시 무료 30개 긴급 보급 및 접속 시 200개 선물(`redPotionGift1`) 전면 제거(부족 시 상점 구매 안내) ③ **시작/레벨업 축소:** 신규 시작 `100 → 10개`, 레벨업 `+20 → +3개` ④ **상점가 복원:** 개당 `5 → 50 골드` (`10개 500골드` / `50개 2,500골드`) ⑤ **미션·출석·보급·업적·고블린 축소:** 황금 고블린 `30 → 5개`, 4시간 보급 `30~60 → 3~6개`, 일일 출석/전리품 `50/30 → 5/5개`, 초보자 STEP2 `50 → 10개`, 7일 출석 `30/50/100 → 5/8/15개`, 주간·업적 `80~150 → 10~20개` (타 개발자 주의: 빨간 물약 무료 대량 지급 금지) | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.157` | 👑 캐릭터 머리 위 왕관·이름표 세련된 리디자인 (중복 왕관 제거) | ① **이중 왕관 겹침 해소:** 시즌 챔피언 이모지(`👑`)와 성향 왕관(`.align-crown`)이 2단으로 겹치던 문제 해결(`.wm-marker.champ:has(.align-crown)::after` 숨김, 챔피언은 통합 왕관에 금·은·동 빛 오라 적용) ② **3단 메탈릭 보석 왕관 리디자인:** 두꺼운 검은 외곽선 단색 SVG를 **슬림한 3단 메탈릭 그라데이션(중립 로열 골드 · PvE 사파이어 블루 · PvP 루비 레드) + 중앙 다이아몬드 젬 + 부드러운 부유 애니메이션**으로 전면 개선 ③ **유리 필 이름표(`.wm-name-plate.player`):** 둥근 글래스모피즘 캡슐·은은한 골드 헤어라인 테두리로 세련되게 정리 | `games/worldmap.html`, `assets/js/myworld/myworld-app.js`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.158` | 🏰 업그레이드한 캐슬·캐논타워·아처타워 타 유저 실시간 동기화 수정 | 업그레이드한 성·타워 레벨이 상대방에게 안 보이던 3중 원인 해결 — ① **Supabase RPC 2종 신설(`myworld_sync_castle_state`, `myworld_sync_structure_state`):** 기존 `myworld_upgrade_castle`/`myworld_build_structure`가 구 GP(`economy_accounts.gp_balance`)를 검사해 골드 유저 업그레이드가 서버에 저장되지 않던 문제 및 타워 업그레이드 서버 미동기화 문제 해결 ② **공개 영지 조회에 `castle_level` 추가 & 실시간 리렌더:** `syncPublicWorldAndAlerts()`가 `myworld_territories.castle_level`을 수신해 `castleLevel`·레벨별 성 이미지를 즉시 갱신 ③ **기존 업그레이드 자동 백필(`syncMyOwnedUpgradesToCloud`):** 로그인 직후 이미 업그레이드해 둔 성·타워·시설 레벨을 서버에 자동 동기화해 상대방 화면에 즉시 반영 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_sync_castle_and_structure_upgrades` |
| 2026-12-04 | `v0.159` | 🌍 최초 접속·비로그인 유저도 기존 영주 영지·성·시설 100% 동일 표시 | 최초 접속 유저가 기존 영주의 영지에 입장했을 때 `AI T1 영지`와 가짜 AI 수비 타워로 보이던 버그 완전 수정 — ① **비로그인/신규 유저 공개 월드 동기화 개방:** `syncPublicTerritoriesAndAlerts()`의 `!state.authenticated` 차단 제거 및 `local_player` UUID 필터 오류 방지 ② **월드 첫 렌더 전 서버 영지·시설 선조회:** `startWorldAfterChar()`에서 `await syncPublicTerritoriesAndAlerts()`를 먼저 실행해 주변 9타일의 실제 영주 성(`castle_level` 포함)·모든 시설(`limit 500`)을 우선 로드 ③ **임시 AI 수비대 즉시 제거:** 서버에 실제 소유자가 있는 영지에서는 임시 `isAiDefense` 타워/경비병을 즉시 삭제하고 상단 배너·HUD를 실제 영주 정보로 동기화 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.160` | ⛏️ 금광 광부 채굴 위치 보정 (금광 바로 앞 밀착 채굴) | 금광 광부가 금광에서 약 32m 떨어진 허공에서 곡괭이질하던 오프셋(`-0.00018, +0.00024`) 및 복귀 판정(`18m`)을 수정해 **금광 입구 바로 옆(`-0.00003, -0.00005`, 약 5m)에 밀착해 금광을 바라보며 채굴**하고 이동 방향에 맞춰 좌우 반전·실제 성 좌표(`castleLat/castleLng`)로 납품하도록 개선 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.161` | 🗺️ 최초 접속 초보자 주변 8방향 타일 개방 & AI 영지 1티어(T1) 고정 | ① **초보자 기본 시야 3×3(주변 8타일) 개방:** 보유 영지가 0개인 최초 접속 유저도 시작 GPS 타일 + 주변 8방향 타일이 모두 표시(`getActiveTileKeys`, `ensureSurroundingTerritories`)되어 기존 영주 영지를 피해 AI 영지를 직접 선택 가능 ② **초보자 주변 8방향 자유 이동 허용:** `canMoveToTile()`에서 영지 0개 유저도 시작 GPS 타일 인접 8방향 타일 진입 허용 ③ **초보자 AI 영지 1티어(T1) 보장:** `ownedCount === 0`일 때 주변 미점령 AI 영지는 모두 `tier = 1`(×1 난이도)으로 생성 | `assets/js/myworld/myworld-app.js`, `assets/js/myworld/territory-engine.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.162` | 📱 모바일 전용 UI 전면 최적화 (바텀시트 모달 · 겹침 제로 · 초소형·가로모드 대응) | ① **상단 HUD 콤팩트화(`<=640px`):** 좌상단 RPG HUD(`154px`)·우상단 골드 필·우측 독(`36px`) 축소로 360px대 스마트폰에서도 간격·지도 시야 확보 ② **하단 스킬독 무스크롤 최적화:** 8개 슬롯이 360px(`39px`)·320px(`35px`) 폰에서도 한 줄에 깔끔하게 배치 ③ **겹침 완전 해소:** 배너(`bottom:60px`)·팝오버 트레이(`bottom:92px`)·도보 HUD(`bottom:94px`)·공성 대형 캐슬 HP 바(`top:104px`) 높이 계층화 ④ **원핸드 바텀시트 모달 & 터치 UX:** 일반 모달을 모바일 하단 바텀시트(`border-radius:20px 20px 0 0`, `82dvh`, 터치 영역 확대)로 전환 + `touch-action: manipulation`·`overscroll-behavior: none`·가로모드(`max-height:500px`) 레이아웃 지원 | `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.163` | 🔒 1계정 1캐릭터 서버 단일 원본 강제 (PC↔모바일 캐릭터 불일치 원천 차단) | 같은 계정으로 PC와 모바일에 접속했을 때 서로 다른 캐릭터(예: `원토리` vs `Mari`)가 보이던 동기화 버그 해결 — `trySupabaseAuth()`에서 ① `sameLocalUser` 판정을 엄격화(`local_player`/빈 ID 혼입 차단) ② 로컬 캐시 캐릭터 이름(`charName`)이 서버 `cloudRow.char_name`과 다르면 **로컬 캐시를 즉시 폐기하고 서버 캐릭터로 강제 통일** ③ 동일 이름 캐릭터가 오프라인 레벨업한 경우에만 로컬 우선 반영, 서버 캐릭터 없는 계정은 타 계정 로컬 캐시 자동 업로드 차단 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.164` | ⚔️ 공성 AI 경비대 즉시 교전 수정 & 수비 아처·캐논타워 성채 밀착 배치·사거리 일치 | ① **공성 AI 경비대·공성병기 미공격 버그 수정:** `summonUnitToPlayer()`로 적 영지에 소환 시 `state.activeSiegeTileKey` 및 `unit.siegeTargetTileKey`를 즉시 설정하고, `gameTick`에서 유닛이 서 있는 적 영지까지 자동 판별·탐지 반경 `360m` 확장으로 적 경비대·타워·몬스터·성채를 즉시 공격하도록 수정 ② **수비 아처탑·캐논탑 성채 밀착 배치 및 사거리 일치:** 기존 성에서 ~116m 떨어져 사거리 30m로 성을 못 지키던 배치를 **아처타워 38m 링(사거리 70m) · 캐논타워 50m 링(사거리 95m) · 수비 경비대 30m 링**으로 재정비 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-04 | `v0.165` | 💬 인터랙티브 도움말 챗봇 서비스 (`help-chatbot.js`) 구축 | ① **전용 도움말 챗봇 모듈(`assets/js/myworld/help-chatbot.js`) 신설:** 인챈트·무기/상점·공성전·레이드 보스(영주 소환 5종 포함)·돈나무/금광·정령탄/물약·말/드래곤·길드·도보 원정·사망/부활·바닥 줍기(F)·골드↔GP 환전·초보자 가이드·시즌 랭킹/현상수배 등 **14개 핵심 주제 예상 질문 칩 + 자연어 키워드 자동 매칭 답변** 구축 ② **답변 내 즉시 이동 버튼:** 각 답변 하단에 관련 메뉴(인챈트·레이드·군단 지휘·길드·영지 관리 등) 1클릭 바로가기 제공 ③ **1탭 접근성:** 좌상단 HUD 버전 옆 `?` 버튼(`#hudHelpBtn`) 및 `⚙️ → 📘 가이드`에서 즉시 도우미 채팅 열기 (기존 전체 규칙 탭 보존) | `assets/js/myworld/help-chatbot.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.177` | ⚡ Supabase 트래픽(Egress) 95%+ 절감 최적화 (무료 플랜 한도 초과 해결) | Free 플랜 월 5GB Egress 초과 경고 원인 제거 — ① **대용량 Base64 `flag_image` 반복 다운로드 제거:** `myworld_territories` 주기 조회에서 `flag_image` 컬럼 제외, `ownerFlagCache`(유저당 1회 조회·TTL `30초 → 10분`)로 대체 ② **중복 영지 조회 제거:** 전체 영지 조회가 250건 미만일 때 `localRes` 중복 쿼리 생략 ③ **백그라운드 탭 폴링 중지 & 분산 주기화:** `document.hidden`일 때 비필수 동기화·presence 중지, `economyTick` 내 동기화 주기를 영지/보스/선전포고/하트비트 `30초` · 거래소/시즌/현상수배 `60초` · 정지 presence `10초`로 최적화 (Realtime 이벤트·모달 오픈 시 즉시 갱신 유지) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.181` | 🌳 타 유저 돈나무 식재 시 내 돈나무 글로벌 가치 성장 동기화 수정 | 그동안 내가 심은 돈나무만 로컬 `globalTreeCount`를 올려 다른 유저가 심어도 내 돈나무가 성장하지 않던 버그 수정 — ① **Supabase 초경량 RPC `myworld_get_global_tree_count()` 신설(~40B) 및 `myworld_sync_structure_state` `plant_order` 시퀀스 자동 부여:** 전 서버 누적 돈나무 수 실시간 추적 ② **글로벌 성장 자동 반영(`applyServerGlobalTreeCount`):** 타 유저가 돈나무를 심어 서버 누적치가 증가(`delta`)하면 내 `globalTreeCount` 및 `globalTreePoolPerTree`가 즉시 `+delta × 50 골드` 증가하고 나무 단계·수확 가치가 자동 갱신 + 알림 표시 ③ **DB 로드 돈나무 성장 계산 보정:** `getTreeEvolution()`에서 `startPoolPerTree` 없는 타 유저/DB 돈나무도 `globalTreeCount - plantOrder` 기준으로 정확히 성장 표시 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_global_tree_growth_sync` |
| 2026-12-05 | `v0.183` | 📱 모바일 모달 상단 고정 `✕` 닫기 · 바깥 탭 닫기 · 뒤로가기 이탈 방지 | 모바일에서 긴 모달 하단의 닫기 버튼이 안 보여 휴대폰 뒤로가기를 눌러 게임이 재시작되던 UX 문제 해결 — ① **전 모달 우상단 sticky `✕` 버튼(`.modal-x-btn`) 자동 주입:** 스크롤을 내려도 항상 상단 우측에 떠 있어 1탭으로 즉시 닫기(필수 게이트 4종 제외) ② **모달 바깥 어두운 배경 탭 시 즉시 닫기** ③ **휴대폰 뒤로가기(`popstate`) 가드:** 뒤로가기 버튼/제스처를 누르면 게임에서 나가지 않고 **열린 모달/메뉴/트레이만 안전하게 닫으며**, 열린 창이 없을 때도 실수 이탈 방지 안내 토스트 표시 | `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.185` | 👑 관리자 영지 생성 T1 고정 · 영지 티어(T1~T12) 수정 및 삭제 기능 | ① **관리자 영지 생성 시 기본 T1 고정:** `adminClaimTileAt()`에서 기존 고티어(T12) 타일이었더라도 신규 유저 진입 장벽 완화를 위해 항상 **T1**으로 생성 및 몬스터 T1 리스폰 ② **관리자 영지 티어(T1~T12) 수정 & 삭제 UI (`openTerritoryModal`):** 관리자 계정으로 영지 관리 창을 열면 `T1~T12` 드롭다운 + `⚙️ 티어 변경` + `🗑️ 영지 삭제` 버튼 제공 ③ **Supabase 관리자 전용 RPC 2종 (`myworld_admin_territory_controls`):** `myworld_admin_update_territory_tier`, `myworld_admin_reset_territory` 배포로 서버 DB·타 유저 화면까지 즉시 반영 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_admin_territory_controls` |
| 2026-12-05 | `v0.186` | 🏰 관리자 영지 삭제 시 깨끗한 T1 AI 영지로 즉시 복원 (재점령 보장) | 관리자 `🗑️ 영지 삭제` 실행 시 지도에서 타일이 비어 보이지 않도록, 기존 소유권·시설물을 모두 제거한 즉시 **누구나 다시 공성·점령할 수 있는 깨끗한 `T1 AI 영지`**로 재생성·렌더링하도록 보완 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.187` | 👑 관리자 '완전 삭제' vs 'AI T1 복원·생성' 기능 분리 | ① **영지 관리(`openTerritoryModal`):** `🗑️ 완전 삭제`(바다 위 실수 영지 등을 지도·DB에서 완전 제거)와 `♻️ AI T1 복원`(소유권·시설만 초기화해 깨끗한 T1 AI 영지로 복원) 버튼 분리 ② **내 영지 목록(`openEmpireModal`):** `♻️ 지도 중앙에 T1 AI 영지 복원 · 생성` 버튼 추가(육지에서 실수로 삭제한 타일 즉시 복구 가능) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.188` | 🔍 관리자 전지구 지명·도시·영지 검색 & 즉시 워프/T1 생성 (Nominatim 연동) | ① **전지구 지명·영지 통합 검색(`#adminPlaceSearchInput`):** `👑 내 영지 목록` 관리자 패널에서 `"미국 시카고"`, `"서울 강남"`, `"S1"` 등 한글·영문 지명 또는 기존 영지 이름을 검색해 즉시 **`⚡ 워프`** 또는 **`🏗️ T1생성`**(도시 이름 자동 설정) 가능 ② **영지 목록 도시명·티어 표시:** 전체 점령 영지 목록에 `🏙️ 도시이름` 및 `[T1~T12]` 등급 배지 함께 표시 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.190` | ⚡ 관리자 지정 장소 즉시 워프 (지도 우클릭·롱프레스 / 즐겨찾기 / 좌표 직접 입력) | 영지 이름을 일일이 찾지 않고도 관리자가 원하는 지점으로 즉시 이동할 수 있도록 3가지 워프 수단 추가 — ① **지도 우클릭(모바일 길게 누르기) 즉시 워프(`map.on("contextmenu")`):** 지구본에서 원하는 곳을 찍어 우클릭하면 0.1초 즉시 순간이동 ② **📌 지정 장소 즐겨찾기(`onetoria_myworld_admin_bookmarks_v1`):** 현재 위치를 이름으로 저장해 1클릭 워프·삭제 ③ **위도/경도 좌표 직접 입력 워프:** 검색창에 `41.8781, -87.6298` 형태 입력 시 즉시 워프 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.191` | 👑 관리자 원격 AI 캐슬 클릭 시 이동 없이 즉시 티어 수정·관리 모달 오픈 | `onCastleClick()`에서 관리자가 공성 중이 아닌 AI 캐슬을 클릭하면 캐릭터가 이동하지 않고 즉시 `openTerritoryModal(tileKey)`가 열려 **원격으로 `T1~T12` 티어 수정 · AI T1 복원 · 완전 삭제 · 즉시 생성**을 바로 수행할 수 있도록 개선 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.192` | 👑 신규 캐릭터 생성 시 미점령 시작 영지 즉시 자동 영주(수도) 등극 | 처음 접속한 GPS 영지에 기존 주인이 없는 경우(`owner_id IS NULL`, 서버 DB 이중 확인), 캐릭터 생성 완료 직후 `completeConquest(startKey)`를 자동 실행해 **즉시 해당 영지의 첫 영주(수도)가 되고 기본 돈나무 5그루·금광 1개가 자동 설치**되도록 개선 (기존 영주가 이미 점령한 땅에서는 탈취하지 않고 주변 8방향 T1 AI 영지 선택 유지) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.193` | 🌳 내 영지 내 모든 시설(이전 영주 돈나무·금광 등) 자동 내 소유 귀속 + 보물 수레 안전지대 밖 스폰 | ① **내 영지 내 타 유저 시설 자동 소유권 귀속:** Supabase 마이그레이션(`myworld_claim_territory_structures`)으로 기존 영지 소유주와 어긋난 시설 `owner_id`를 일괄 귀속 정규화하고, 클라이언트(`pubStructs` 동기화·`onStructureClick`·`harvestMoneyTreeById`·`hireMinerOnMine`·`deleteStructureById`)에서도 내 영지 안의 이전 영주 시설은 즉시 내 소유로 인정·수확/관리 가능 ② **보물 고블린 수레 캐슬 안전지대 스폰 보정:** 캐슬 반경 100m 안에서 `__spawnTreasureCart()` 호출 시 안전지대 바깥(114m)으로 밀어내어 정상 출현하도록 수정 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_claim_territory_structures` |
| 2026-12-05 | `v0.197` | 🐉 레이드 워프 후 이동 불가 수정 & 타 유저 공성 병기 레이드 공격 실시간 표시 | ① **레이드 현장 자유 이동 허용:** `canMoveToTile(..., raidTileKey)`·`moveValkyrieTo()`(레이드 보스 반경 650m 이내)·`getActiveTileKeys()`·`warpToWorldBoss()`를 보완해 원거리 월드/영주 레이드 현장으로 워프한 뒤에도 이동·접근 공격·시야가 막히지 않도록 수정 ② **타 유저 소환 공성 병기·경비대 실시간 동기화 (DB Egress 0):** Supabase Realtime Broadcast 전용 채널(`myworld_siege_live`)을 신설해 다른 유저가 레이드/공성에 소환한 투석기·이동식 대포·경비대 위치와 레이드 보스 포격(투사체·폭발·대미지 플로팅 텍스트)을 실시간으로 모든 참전자 화면에 표시 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.198` | 🔥 레이드 보스 공성 병기·경비대 직접 반격 & 광역 브레스 피격 추가 | 레이드 보스가 유저만 때리고 공성 장비는 무시하던 문제 해결 — ① **주기적 공성 병기 화염 반격(`tickRaidBossAttackSiegeUnits`):** 보스 반경 `95m` 내 교전 중인 투석기·이동식 대포·경비대를 2.6초마다 화염 포격(35% 확률 인접 2기 동시 타격, `hurtAllyGuard` 적용·1차 파손 시 수리 가능) ② **광역 브레스 동시 피격:** 보스 반격 브레스 시 반경 `75m` 내 소환 병기도 함께 피해 ③ **보스 반격 이펙트 실시간 공유(`boss_fire` Broadcast):** 타 유저 화면에서도 레이드 보스가 공성 병기를 반격하는 화염 투사체·폭발 연출 표시 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.201` | ✨ 보호 주문서 인챈트 실패 규칙 변경 (장비 유지 · 강화 수치 +0 초기화) | `attemptEnchant()`에서 보호 주문서를 사용해 안전 구간 초과 강화에 실패했을 때 **장비는 파괴(증발)되지 않고 보존되지만 강화 수치는 `+0`으로 초기화**되도록 변경하고, 인챈트 UI·가방 툴팁(`openmmo-ui.js`)·도움말 챗봇(`help-chatbot.js`) 안내 문구를 일치시킴 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/myworld-app.js`, `assets/js/myworld/openmmo-ui.js`, `assets/js/myworld/help-chatbot.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.202` | ⚔️ 길드 공성 소환 수락 시 즉시 워프 & 원거리 합동 공성 이동·공격 허용 | ① **길드 공성 소환 수락 즉시 워프(`handleIncomingGuildAlert`·`alertJumpBtn`):** 공성 중 `길드원 소환` 발송 시 길드원에게 `⚡ 수락 · 공성 현장 즉시 워프` 팝업이 뜨며, 수락 시 카메라만 옮기지 않고 **캐릭터가 공성 현장 외곽으로 즉시 워프**되도록 개선 (길드 모달 `⚡ 수락·워프` 버튼도 동일 지원) ② **기존 길드 워프 오류 수정(`warpToGuildTerritory`):** 존재하지 않던 `updatePlayerMarker()`/`ensureSurroundingTiles()` 호출을 `ensurePlayerMarker()`/`ensureSurroundingTerritories()`로 수정 ③ **소환 합류 영지 자유 이동·공성 허용(`canMoveToTile(..., rallyTileKey)`):** 소환 수락 후 45분간 원거리 적 성 타일에서도 자유 이동·성 공략·스킬·병기 소환이 막히지 않도록 허용 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.203` | 💎 마정석 MP 100% 즉시 충전 기능 추가 (트레이 버튼 · MP 바 클릭 · E 단축키) | `useMagicStoneForMp()`를 신설해 **💎 마정석 1개로 MP를 100% 즉시 충전**할 수 있도록 구현 — ① 하단 `🎒` 트레이 `#slotMpStone`(MP충전) 버튼 + 보유 수량 배지(`#cntMagicStone`) ② 좌상단 HUD `MP` 바(`#hudMpRow`) 클릭/탭 즉시 충전 ③ 키보드 `E` 단축키 지원 (MP가 이미 100%일 때는 소모 방지) | `assets/js/myworld/myworld-app.js`, `assets/js/myworld/openmmo-ui.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.204` | 📦 길드원 간 골드·소모품·장비 무료 택배 발송/수령/회수 기능 신설 | ① **Supabase `myworld_guild_parcels` 테이블 & 원자적 RPC 3종 (`myworld_send_guild_parcel`, `myworld_claim_guild_parcel`, `myworld_cancel_guild_parcel`):** 서버 측 동일 길드 소속 검증·중복 수령 원천 차단·RLS 및 Realtime 알림 지원 ② **길드 창(`🤝`) 📦 길드 택배함 UI:** 같은 길드원에게 **골드 + 소모품(빨간/초록물약·정탄·화살·마정석·무기서·갑옷서·보호서) 또는 미장착 강화 장비**와 메모를 무료 택배 발송, 도착 시 실시간 배너·배지 알림 후 1클릭 수령 및 미수령 보낸 택배 회수 지원 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_guild_parcels` |
| 2026-12-05 | `v0.206` | ⚡ 영주 내 성 클릭 시 즉시 워프 이동 버튼 활성화 (`#lordWarpToOwnCastleBtn`) | 영주가 지도에서 본인 소유의 성(본진·확장 영지)을 클릭해 영지 관리 창(`openTerritoryModal`)을 열면 **`⚡ 내 성으로 즉시 워프 이동`** 버튼이 활성화되어 1클릭으로 해당 성 앞 안전지대로 즉시 순간이동·시야/위치 동기화되도록 추가 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.207` | 🌳 돈나무 신규 식재 배당 공식 변경 (`1,000 ÷ 전체 나무 수` · 소수점 누적 · 수확 시 소수점 이하 삭감) | 기존 고정 `+50 골드` 대신 신규 돈나무 1그루(1,000 골드) 식재 시 **기존 모든 돈나무에 `1,000 ÷ 기존 전체 나무 수` 골드를 균등 분배**(`calcTreePoolRangeGp`)하도록 변경 — 1,000그루 초과 시 소수점(`0.xxx`)을 그대로 누적 보존하며, 수확 시(`getTreeHarvestValueGp`·`harvestMoneyTreeById`)에는 `Math.floor`로 소수점 이하를 삭감해 정수로 지급 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.209` | 👑 신규 유저 시작 영지 자동 배정 개선 (기존 영주 보호 · 주변 미점령 AI T1 나선 탐색 자동 점령) | 신규 캐릭터 생성 시 접속 위치에 이미 영주가 있는 경우 기존 영주의 땅을 절대 건드리지 않고, **접속 위치 기준 바깥쪽(1칸 → 2칸 → ... 최대 6칸)으로 나선 탐색**해 서버 DB(`myworld_territories`) 기준으로 주인이 없는 가장 가까운 육지 AI T1 영지를 자동으로 수도 점령하고 캐릭터를 해당 수도 앞으로 이동하도록 수정 (DB 조회 오류 시 자동 점령 중단 안전장치 포함) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.211` | 🗑️ 유저 본인 캐릭터 삭제 · 보유 영지 전체 초기화 후 재생성 기능 신설 | ① **Supabase `myworld_reset_my_character()` RPC (`myworld_delete_my_character` 마이그레이션):** 호출자 본인의 모든 보유 영지를 깨끗한 AI T1으로 초기화·시설물 비활성화·길드 탈퇴·미수령 택배 정리·캐릭터 레코드 초기화(`char_name = ''`, `extra_state.charDeleted = true`) ② **캐릭터 → 🚩 깃발/설정 탭 `#deleteMyCharBtn`:** 2단계 안전 확인(`confirm` + `'삭제'` 입력) 후 서버·로컬 캐시를 완전 초기화하고 새 캐릭터 생성 화면으로 즉시 이동 (타 기기 접속 시에도 삭제 상태 동기화) | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_delete_my_character` |
| 2026-12-05 | `v0.213` | 🐛 캐릭터 삭제 후 이전 캐릭터가 되살아나던 백그라운드 동기화 경합 버그 수정 | 캐릭터 삭제 실행 중 1.5초 주기의 `syncLiveMultiplayerPresence`·`syncProfileToSupabase`가 이전 `char_name`을 DB에 덮어쓰던 경합 원인 제거 — ① `syncLiveMultiplayerPresence`·`syncProfileToSupabase` 상단에 `dupSessionBlocked` 차단 가드 추가 ② `deleteMyCharBtn`에서 서버 삭제 RPC 호출 전에 `dupSessionBlocked = true` 및 `state.player = null` 선차단 ③ `trySupabaseAuth()`에서 `extra_state.charDeleted === true`이면 이전 `char_name` 유무와 관계없이 무조건 신규 캐릭터 생성 화면으로 진입하도록 보강 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.215` | 🛡️ 신규 유저 시작 영지 DB 원자적 AI 전용 점령 RPC(`myworld_claim_starter_ai_tile`) & 가짜 NPC 영주 시드 제거 | ① **서버 DB 레벨 타 유저 영지 침범 원천 차단(`myworld_claim_starter_ai_tile`):** Postgres `FOR UPDATE` + `WHERE owner_id IS NULL` 원자적 검증으로 오직 주인이 없는 순수 AI T1 영지만 나선 순서로 배정(중복 기본 시설 생성도 동시 해소) ② **구형 가짜 라이벌 영주(`로드 아서`, `여제 셀레나`) 시드 제거:** 미점령 AI 영지가 타 유저 영지처럼 보이던 혼동 원인 제거 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_claim_starter_ai_tile` |
| 2026-12-05 | `v0.219` | 👑 신규 유저 첫 수도 영지 생성 축하 팝업 & 초보자 안내 강화 | 신규 캐릭터가 첫 AI T1 영지를 자동 점령했을 때 작은 토스트가 GPS 버프 배너에 바로 덮여 초보자가 자기 영지가 생긴 줄 모르던 UX 개선 — ① **축하 폭죽 + 전용 환영 팝업(`isStarterWelcome`):** 내 수도 성·기본 돈나무 5그루·금광 1개 위치 및 성 클릭 워프·초보자 첫 걸음을 한눈에 안내 ② **`🏰 내 수도 성 확인하고 모험 시작!`** 클릭 시 내 수도 성(Zoom 17)으로 줌인·황금 파동 연출 ③ GPS 꿀팁 배너가 신규 영주 배너를 덮어쓰지 않도록 보호 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-05 | `v0.222` | 👹 T1 영지 몬스터 스폰 3배 증원 & 리스폰 시간 1/2(5초) 단축 | 초보자 사냥 효율 강화를 위해 `ensureTileMonsters()`에서 **T1 영지 몬스터 개체 수를 기존 대비 3배(일반 T1: 4→12마리 · 수도 T1: 8→24마리)**로 상향하고, T1 몬스터 처치 후 및 주기적 리스폰 주기를 기존 **10초 → 5초(1/2)**로 단축 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-06 | `v0.227` | 🏪 글로벌 거래소 소모품·재료 원하는 개수·골드 지정 광고 판매 및 인게임 골드 정산 전환 | ① **Supabase `myworld_market_qty_and_gold` 마이그레이션:** `myworld_gear_market.item_qty` 컬럼 추가 및 `myworld_list_gear_for_sale`/`myworld_buy_gear_listing`/`myworld_cancel_gear_listing` RPC를 수량(`1~999,999개`)·자유 가격(`1~1억 골드`)·**인게임 골드(`myworld_players.gold_balance`) 정산**으로 업그레이드 ② **거래소 광고·판매 UI 확장:** 마정석·보호서·강화서·물약·정탄·화살 등 소모품 8종을 원하는 개수(`+10`/`+50`/`전체` 단축 버튼 포함)와 원하는 골드로 글로벌 상단 배너 광고와 함께 등록·구매·취소 회수 가능 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_market_qty_and_gold` |
| 2026-12-06 | `v0.228` | ⚖️ 핵심 자원 필드 드롭 전용화 · 길드 창설 조건 강화 · 💙 파란 물약(200 MP) 상점 신설 | ① **강화서·보호서 상점 판매 중단 & 필드 티어 비례 드롭(`rollMonsterDrop`):** 💎 마정석 `T3↑`(T3~5 5% · T6~8 10% · T9~12 15%), 📜 무기/🛡️ 갑옷 마법서 `T5↑`(T5~6 5% · T7~9 10% · T10~12 15%), ✨ 보호 주문서 `T8↑`(T8 5% · T9~10 10% · T11~12 15%) 오직 필드 사냥으로만 드롭 ② **길드 창설 조건 강화(`myworld_create_guild` + 클라이언트):** **레벨 10 이상 + 점령 영지 5개 이상 + 💎 마정석 500개** 필요 ③ **💙 파란 물약(`mpPotion`, +200 MP) 상점 판매:** 마정석 MP 충전을 파란 물약(개당 50 골드 · 1회 200 MP 보충 · 트레이/MP 바/E키)으로 전환 | `assets/js/myworld/rpg-system.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/openmmo-ui.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_guild_create_requirements` |
| 2026-12-06 | `v0.230` | 🛡️ 각 유저 최초 수도(본진) 영구 불가침 보호 (서버 DB + 클라이언트 이중 차단) | ① **Supabase `myworld_capital_inviolable` 마이그레이션:** `myworld_declare_war` 및 `myworld_conquer_territory` RPC에서 `owner_id IS NOT NULL AND is_capital = true`인 타 유저 최초 수도에 대한 선전포고·점령을 서버 DB 레벨에서 영구 차단 ② **클라이언트 보호 & 표시:** `onCastleClick`·`declareWarOnTile`·`attackCastle`·`castSkill`에서 타 유저 수도 공격·선전포고 차단 및 지도 성 이름표에 `🛡️불가침 수도` 배지 표시 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_capital_inviolable` |
| 2026-12-07 | `v0.233` | 🏟️ 이어달리기 팀별 직관 응원바 · 실시간 배당률 변동 · 경기 시작 확정 배당 발표 · 5배↑ 고배당 글로벌 알림 링크 | ① **팀 섹션마다 바로 응원바(`.rt-cheer-bar`) 배치:** 상단 수량 선택 후 스크롤하던 번거로움을 없애고 각 팀 카드 하단에 `💎50`·`💎200`·`💎1,000`·직접 입력 + `응원` 버튼을 직접 설치 ② **경기 시작 전 4초 자동 실시간 배당률 변동 표시(`updateModalOddsInPlace`):** 모달 깜빡임 없이 `실시간 ×N.NN` 및 직전 대비 등락(`▲/▼`) 실시간 갱신 ③ **경기 시작·마감 시 확정 배당률 발표:** 응원판 LIVE 박스(`.relay-confirmed-odds`) + 글로벌 출발 알림(`#relayAlert #raConfirmedOdds`) + 상단 배너에 `🔒 확정 배당률` 자동 발표 ④ **5배 이상 고배당 글로벌 알림 링크(`showHighOddsGlobalAlert` + 20초 백그라운드 감시):** 어느 팀이든 `×5.00` 이상 고배당 발생 시 응원판을 닫고 있어도 클릭 가능한 글로벌 알림(`📣 바로 응원하러 가기` · `📺 경기장 워프`) 즉시 표시 | `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.234` | ⛪ 성당 설치비용 💎마정석 50,000개 · 5,000골드 기부 5분 공/방 ×1.2 축복(애니메이션) · 영주 10% 세금 수익 | ① **성당 설치비용 변경(`STRUCTURE_SPECS.CATHEDRAL`):** 기존 50,000 골드에서 **💎 마정석 50,000개** 전용 설치로 변경 ② **성당 5,000 골드 기부 & 5분 축복(`donateAtCathedral`, `calcDerivedStats`):** 내 성당·타 유저 성당 누구나 클릭해 **5,000 골드 기부 시 5분간 공격력·방어력 ×1.2 증가** 및 HUD 실시간 카운트다운(`#hudBlessBadge`) 표시 ③ **축복 애니메이션 연출(`spawnCathedralBlessingVfx` + `.blessed-aura`):** 기부 시 하늘에서 내려오는 신성한 황금 빛기둥·2연속 황금 후광 파동·상승 별빛/십자가 파티클 14개 발동 + 5분간 캐릭터 주변 황금 축복 오라 유지 ④ **영주 10% 세금 자동 정산(`myworld_cathedral_blessing_donate` 마이그레이션):** `myworld_cathedral_donate` / `myworld_claim_cathedral_tax` RPC로 기부 수익의 **10%(500 골드)**를 성당 영주에게 안전하게 귀속 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/rpg-system.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_cathedral_blessing_donate` |
| 2026-12-07 | `v0.235` | ⚽ 마이월드 사커리그 (캐릭터 축구 응원·5v5 애니메이션) & 공용 스타디움 업그레이드 (신규 개설 💎500,000) | ① **공용 스타디움 중앙 정규 축구장 업그레이드 & 개설가 인상:** 이어달리기 경기장 중앙 잔디에 페널티 박스·골 에어리어·골대·센터 스폿을 추가해 공용 구장으로 업그레이드하고, 신규 경기장 개설 비용을 **💎 마정석 500,000개**로 인상 ② **매 1시간 정각 킥오프 · 전반 1분 / 휴식 15초 / 후반 1분(총 135초):** 이어달리기(10분)와 별개로 사커리그 탭에서 매시 정각 5v5 경기 진행 ③ **8개 구단 사커리그 & 성적·홈 기반 배당률:** 발키리 FC·다크에이지 FC·성기사단·골렘·레인저스·저주광부·고블린·도적단 8개 구단 실전 스프라이트 + **성적이 좋은 팀이 홈일수록 승률이 높아 배당률이 낮아지는 공식** 적용 ④ **승무패 마정석 제로섬 & 영주 10% 세금(`myworld_soccer_league_system` 마이그레이션):** `myworld_soccer_teams/bets/matches/payouts` 테이블 및 RPC 5종 배포, 라이브 2D 캔버스 + 월드맵 잔디 위 5v5 실시간 애니메이션 구현 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_soccer_league_system` |
| 2026-12-07 | `v0.236` | 🐛 성당 클릭 시 모달 미오픈 버그 수정 (`escapeHtml` 미정의 ReferenceError 해결) | `openStructureDetailModal()` 내 `CATHEDRAL` 분기에서 `myworld-app.js`에 미정의된 `escapeHtml()` 호출로 인해 성당 클릭 시 모달이 열리지 않던 오류를 인라인 HTML 이스케이프(`safeOwnerName`)로 수정해 성당 기부·축복·바르칸 소환 창이 정상 작동하도록 해결 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.237` | 🎬 마이월드 사커리그 애니메이션 미리보기 (시범 경기 · 1×/3× 배속 · 지도 잔디 연동) | 정각 킥오프를 기다리지 않고 언제든 축구 경기를 시연할 수 있도록 사커리그 탭에 **`🎬 축구 애니메이션 미리보기 (시범 경기)`** 버튼 추가 — 2D 캔버스 5v5 시범 경기 즉시 재생 + **`⏩ 1×/3× 배속 전환`** + **`🗺️ 지도 잔디에서 보기`**(월드맵 경기장 중앙 잔디 위 5v5 캐릭터·공 실시간 애니메이션) 지원 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.238` | 🔒 사커리그 애니메이션 미리보기 관리자 전용 제한 (`state.isAdmin`) | 일반 유저 화면에서는 시범 경기 미리보기 버튼을 숨기고 **관리자 계정(`state.isAdmin`)에게만** `🎬 [관리자] 축구 애니메이션 미리보기 (시범 경기)` 버튼이 표시되도록 제한 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.239` | 🎬 마이월드 사커리그 고퀄리티 HiDPI 60fps TV 중계 애니메이션 엔진 대폭 업그레이드 | ① **실제 패스·드리블·태클·스루패스·파워슛·GK 다이빙 물리 시뮬레이션(`buildSoccerSim`):** 공 소유자 드리블·동료 패스 궤적·골키퍼 다이빙 세이브·화염 파워슛 및 골망 출렁임·카메라 셰이크 구현 ② **고해상도 Retina HiDPI 브로드캐스트 스타디움(`640×340`):** 160명 관중 물결+카메라 플래시·스크롤 LED 전광판·4코너 조명탑 빛줄기·3D 입체 그물망 골대·TV 스코어버그·회전 벡터 축구공+혜성 트레일·64개 골 폭죽 컨페티·구단별 5인 개별 스프라이트/6프레임 걷기 애니메이션 적용 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.240` | 🏟️ 이어달리기·축구 경기 시작 시 경기장 내부 유저 전원 관중석 바깥 강제 이동 | ① **`evictPlayerFromStadium()` 신설 (`relay-bet.js` · `soccer-bet.js`):** 이어달리기(95초) 또는 사커리그(135초)가 시작되거나 진행 중일 때 트랙·축구 잔디 내부(`±174m × ±92m` 타원)에 있는 모든 유저를 관중석 바깥 관람 구역(`±196m × ±118m` 외곽)으로 자동 강제 이동 및 이동 목표 취소 ② **진행 중 워프 보정(`warpToStadium`):** 경기 진행 중 경기장으로 워프 시 잔디 내부가 아닌 관중석 바깥 관람 구역으로 바로 이동 | `assets/js/myworld/relay-bet.js`, `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.241` | 🎨 배당판 세련된 스포츠북 리디자인 & 사커 5배↑ 고배당 글로벌 알림 + 바로가기 링크 | ① **배당판 UI 전면 리디자인(`games/worldmap.html`, `soccer-bet.js`):** `💎50 · 💎200 · 💎1,000 · [입력] · 응원` 버튼을 1줄 CSS Grid로 정렬(줄바꿈·흰색 입력창 제거)하고, **풀 점유율 프로그레스 바(`.odds-share-bar`) · 스탯 필 배지(`.odds-stat-pills`) · 상단 3열 요약 바(`.soccer-summary-bar`) · 고배당 펄스 글로우** 적용 ② **사커 5배↑ 고배당 글로벌 알림 + 1클릭 링크(`showSoccerHighOddsAlert` + 20초 백그라운드 감시):** 어느 항목이든 실시간 배당 `×5.00` 이상 발생 시 모달을 닫고 있어도 글로벌 알림(`#relayAlert.high-odds`)이 뜨며 **`⚽ 사커 바로 응원하기`** 클릭 시 사커 탭으로 즉시 이동 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.242` | 🏟️ 영지 시설 건설 목록(돈나무·금광·성당 섹션)에 종합 스타디움 개설 버튼(💎500,000) 추가 | 일반 유저가 자기 영지 관리 창(`openTerritoryModal`)의 시설 건설 목록에서 바로 **🏟️ 종합 스타디움 (이어달리기 · 사커리그 공용 · `💎 500,000 마정석`)**을 개설하거나 이미 보유 중인 경기장을 관리할 수 있도록 버튼(`#buildStadiumFromTerrBtn` / `#manageStadiumFromTerrBtn`) 및 `relayApi.hostStadium(tileKey)` 연동 추가 | `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.243` | 🛡️ 경기장 바깥 관람 구역 안전지대 확장 (관람객 경비병·타워·몬스터 피격 완전 차단) | 경기 시작 시 관중석 바깥 관람 구역(`±196m × ±118m`)으로 이동한 유저가 기존 안전지대(`±181m × ±96m`)를 벗어나 적 경비병·타워에 공격받던 문제를 해결하기 위해 `stadiumZoneHit()` 안전지대를 **`±215m × ±140m` (+여유 20m)**로 확장해 관람객 보호 완료 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.244` | ⚽ 정각 축구 타임 이어달리기 1타임 휴식 · 잔디구장 상시 표시 · 경기 중 중앙 아이콘 숨김 | ① **정각(:00) 사커 전용 타임 (`isSoccerHourSlot`):** 매시 정각 축구 경기 시 이어달리기는 1타임 휴식하고 축구 경기만 단독 중계(이어달리기는 `:10, :20, :30, :40, :50` 진행) ② **잔디구장·트랙 상시 유지 (`stadiumFields` 분리):** 경기 유무와 무관하게 활성 경기장의 잔디구장·골대·트랙·관중석이 지도 위에서 사라지지 않고 계속 표시 ③ **경기 중 중앙 아이콘·로고 숨김:** 이어달리기·축구 진행 중에는 가운데 `stadium.png` 아이콘 및 중앙 로고를 자동 숨김 처리해 시야 확보(상단 전광판 클릭으로 모달 진입 가능) | `assets/js/myworld/relay-bet.js`, `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.245` | 🌦️ 실시간 지역 날씨 & 낮/노을/밤 월드 효과 적용 (`weather-fx.js` · 서버 부하 0) | ① **무료 공개 Open-Meteo API 브라우저 직접 연동:** Supabase/Netlify 트래픽 0, 좌표 `0.1°`(~11km) 단위 `localStorage` 30분 캐시(장애 시 로컬 시각 기반 낮/밤 자동 폴백) ② **낮/새벽/노을/밤 + 비/눈/안개/뇌우(번개) 연출:** `#weatherTintOverlay` + 모바일 36/PC 72 입자 초경량 `#weatherCanvas` 구현 ③ **좌상단 HUD 날씨 배지(`#hudWeatherPill`):** 현재 기온·날씨·시간대 표시 및 1클릭 ON/OFF 토글(관리자 `Shift+클릭`으로 맑음·노을·밤·비·눈·뇌우 즉시 미리보기) | `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.246` | 🎛️ 관리자 패널(`👑 내 영지 목록`) 밤낮 · 날씨 9종 즉시 테스트 버튼 추가 | PC/모바일 어디서든 관리자가 `👑 내 영지 목록` 관리자 섹션에서 **`☀️ 낮 · 🌅 새벽 · 🌇 노을 · 🌙 밤 · 🌧️ 비 · ❄️ 눈 · 🌫️ 안개 · ⛈️ 뇌우 · 🔄 실제 날씨`** 버튼을 1클릭해 모든 시간대·날씨 효과를 즉시 테스트할 수 있도록 추가 | `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.247` | ⚽ 축구장 좌/우 팀명 + HOME·AWAY 배지 명시 & Web Audio 축구 사운드 엔진 추가 | ① **월드맵 잔디구장 & 2D 캔버스 좌/우 진영 팀명 + `🏠 HOME` / `✈️ AWAY` 배지 명시:** 양 골대 뒤(`.soccer-side-tag`) 및 캔버스 양쪽 사이드라인에 팀명·홈/어웨이 표기(후반전 진영 교체 시 좌/우 자동 스왑) ② **Web Audio 축구 사운드(`SoccerAudio`):** 심판 호루라기(킥오프·하프타임·경기종료), 패스/강슛 킥 타격음, GK 선방 탄성, 득점 시 관중 환호성+팡파르를 캔버스·지도 관람 모두에 실시간 적용 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.248` | 💰 이어달리기+사커 통합 이월 자금 풀 합산 표시 & 최근 경기 결과 상세 표(`.hist-table`) 신설 | ① **통합 이월 자금 풀 합산 표시:** 지도 경기장 이름표·이어달리기 탭·사커리그 탭 상단에 `💰 통합 이월 풀 💎(이어달리기+사커 합산)`과 세부 내역(`🏃 + ⚽`)을 함께 표시 ② **최근 경기 결과 상세 표(`.hist-table`):** 기존 1줄 요약 칩을 대체해 이어달리기(`경기 · 우승팀 · 총 풀 · 정산/이월`)와 사커리그(`라운드 · 매치업 · 스코어 · 홈승/무승부/원정승 배지 · 풀/적중`) 상세 표로 업그레이드 | `assets/js/myworld/relay-bet.js`, `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.249` | 🌍 마이월드 입장 시 현재 도시 · 현지 실시간 시각(HH:MM) · 날씨 명시 (`weather-fx.js`) | ① **도시명 & 현지 타임존 자동 조회:** 무료 공개 BigDataCloud 역지오코딩(한국어 도시명) + Open-Meteo `timezone`을 30분 캐시해 워프한 도시의 실제 현지 시각(`HH:MM`)을 15초마다 자동 갱신 ② **입장 시 환영 배너 & HUD 상시 표시:** 입장 직후 `🌍 📍 도시명 · 현지 시각 HH:MM · ☀️ 30°C 맑음` 배너 안내 및 좌상단 `#hudWeatherPill` 상시 표시 | `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.250` | ⚖️ 사커리그 배당 이어달리기 동일 제로섬 + 시스템 자금풀 균등 시드(3분할) 적용 | ① **Supabase `myworld_soccer_zerosum_system_seed` 마이그레이션:** 유저 배팅금의 10%만 영주 세금, 90% + 시스템 자금풀(`soccer_jackpot`) 3분할 시드(`seed = floor(jackpot/3)`)를 우승 상금 풀로 구성 — 적중자 없으면 전액 시스템 자금풀 적립, **단독 배팅 유저도 시스템 시드 덕분에 높은 배당 지급**되며 시스템 몫은 다시 이월 ② **사커 배당판(`soccer-bet.js`) 동기화:** `prize ÷ (유저풀 + 🏦시드)` 실시간 배당률 및 `+🏦시드` 표기 일치 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_soccer_zerosum_system_seed` |
| 2026-12-07 | `v0.251` | 🐛 전투 중 지도 클릭 후퇴 불가 버그 수정 (`pendingTarget` 즉시 해제) | 몬스터·PvP 공격 후 자동 추격 대상(`state.pendingTarget`)이 유지된 상태에서 지도를 클릭해 뒤로 후퇴해도 90ms 뒤 `gameTick()`이 이동 좌표를 몬스터·적 위치로 다시 덮어쓰던 버그 수정 — 지도 클릭(`map.on("click")`), 관리자 워프(`adminInstantWarpTo`), 월드 보스 접근(`attackWorldBoss`) 시 `state.pendingTarget`·`state.pendingLootPick`을 즉시 해제해 언제든 후퇴 가능 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.252` | ⚖️ T9~T12 상위 몬스터 희귀·영웅·전설 장비 과잉 드롭 확률 대폭 하향 조정 | 기존 `Math.min(0.32, 0.10 + t * 0.018)` 공식이 티어가 오를수록 오히려 드롭률을 높여 T9 영웅 장비가 26.2%(4마리당 1개)로 쏟아지던 문제를 티어별 역비례 테이블(`GEAR_DROP_CHANCE_BY_TIER`)로 교체 — T1~T3 일반 `8%/8%/7%`, T4~T8 희귀 `6%~3.5%`, **T9 영웅 `2.0%`**, **T10 영웅 `1.5%`**, **T11 전설 `1.0%`**, **T12 전설 `0.8%`**, 보스 희귀 드롭 `3%/4.5%/6%`로 희소성 정상화 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.253` | ⚽ 사커리그 8개 구단 전원 실사 애니메이션 스프라이트 교체 · 30fps 월드맵 피치 업그레이드 · 골 폭발 사운드 강화 | ① **캐릭터 미표시 원인 해결(`SOCCER_CLUBS`):** 발키리·성기사단·레인저스가 대형 멀티 시트 `.webp`를 축소 렌더해 빈 원처럼 보이던 문제를 **8개 구단 전원 단일 프레임 6장 달리기(`run/walk`) + 6장 킥(`attack`) PNG 시퀀스**로 교체 ② **월드맵 잔디구장 30fps 부드러운 애니메이션 & 연출:** 기존 5.5fps(180ms) 정지 원형 마커를 제거하고 발밑 팀 글로우 링·등번호·좌우 반전·달리기/킥 프레임 전환·회전 축구공·중앙 `⚽ GOOOAL!!` 팝업+폭발 버스트로 전면 업그레이드(2D 캔버스도 46×46 스프라이트+잔디 먼지/킥 스파크 보강) ③ **골 사운드 대폭 강조(`SoccerAudio.goal`):** 골망 서브베이스 붐 + 유럽 축구장 2연발 대형 에어혼 + 2단 레이어 관중 폭발 함성 + 심판 골 휘슬 + 브라스 팡파르 적용 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.254` | ⚽ 축구 선수 발밑 평면 접지 링(FIFA 스타일) & 볼 소유자 펄스 링 정밀 보정 | 선수 전체를 감싸던 원형 테두리를 완전히 없애고 **발밑에만 깔리는 평면 타원 접지 링(`.smp-ring` `24×8px`) + 볼 소유자 황금 펄스 애니메이션(`smpCarrierPulse`) + 바닥 정렬 대형 캐릭터(`44×44px`)**로 월드맵 피치·2D 캔버스 동시 정밀 보정 | `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/relay-bet.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.255` | 🌙 밤 모드 유저 반경 100m 밝은 시야(주변 암전) & 🌧️⚡ 비·천둥번개 Web Audio 사운드 구현 | ① **밤 100m 스포트라이트(`updateNightSpotlight`):** 밤(`phase === "night"`)에는 지도 전체를 깊게 어둡게(`rgba(2,6,23,0.84~0.90)`) 처리하고, 현재 줌 배율 기준 **내 캐릭터 실제 좌표 반경 100m만 환하게 비추는 횃불 시야**를 이동·팬·줌에 맞춰 실시간 추적 ② **비 & 천둥번개 Web Audio 사운드(`WeatherAudio`):** 비/뇌우 시 2단 필터 핑크노이즈 빗소리 연속 재생 + 번개 섬광 타이밍에 맞춰 **번개 크랙 + 2.8초 천둥 럼블 + 서브베이스** 동기화 재생(사운드 OFF·탭 숨김 시 자동 페이드아웃, 서버 부하 0) | `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.256` | 🏟️ 야간 경기장 4코너 서치라이트 조명 & 전체 피치 밝은 시야 적용 (`drawNightLighting`) | 밤 모드(`phase === "night"`)를 Canvas 다중 조명 컷아웃(`destination-out`) 엔진으로 업그레이드해 **유저 반경 100m 횃불 시야**와 동시에 **활성 종합 스타디움 전체(트랙·잔디구장·관중석 `±225m × ±145m`)**를 환하게 밝히고, 경기장 4코너 조명탑에서 중앙을 비추는 대각선 서치라이트 빛줄기 및 광원 연출 추가 | `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.257` | 🏮 내 영지 가로등 설치 시설 추가 (💎마정석 50개 · 밤 반경 10m 조명) | ① **`STREETLIGHT` 시설 신설(`territory-engine.js`, `myworld-app.js`):** 내 영지 관리 창에서 **💎 마정석 50개**(영지당 최대 30개)로 원하는 위치에 가로등 설치 가능 ② **야간 반경 10m 조명(`weather-fx.js`):** 밤 모드에서 설치된 모든 가로등 주변 **반경 10m**를 따뜻한 황금 불빛으로 환하게 밝혀줌 ③ **Supabase `myworld_structures_allow_streetlight_and_all_types` 마이그레이션:** `myworld_structures.struct_type` 체크 제약에 `STREETLIGHT`·`CATHEDRAL` 등 확장 타입 허용 반영 | `assets/js/myworld/territory-engine.js`, `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_structures_allow_streetlight_and_all_types` |
| 2026-12-07 | `v0.258` | 🪩 콜로세움 나이트클럽 (💎500,000 · 22~06시 · 레이저/사이킥/쥬피터 · 공정 PvP · 술 · 몬스터 DJ) & 💎 관리자 마정석 100만 생성기 | ① **관리자 마정석 대량 생성기(`openEmpireModal`):** 1회 최대 **1,000,000개**까지 자유 입력 및 `+10만/+50만/+100만` 원클릭 생성 ② **콜로세움 나이트클럽(`nightclub.js`, `NIGHTCLUB`, 💎500,000개):** 웅장한 로마 콜로세움 네온 아이콘 + 매일 **22:00~06:00** 영업(관리자 24시간 테스트 오픈 지원) + 60fps 레이저·사이킥·쥬피터 조명 쇼 및 월드맵 야간 95m 네온 레이저 조명 ③ **공정 동일 스탯 PvP & 술 시스템(`myworld_colosseum_nightclub_system`):** 입장료 **💎50**(45 자금풀·5 영주 세금), 입장객 전원 기본 공/방 1,000 동일, **🍸 술 1잔(1,000골드)** 마실 때마다 공+15%·방-10%(최대 10잔), **PvP 승리 시 자금풀의 5% × 연승 수(최대 50%)** 상금 지급 ④ **영주 노래 리스트 자동 최적화 압축 & 몬스터 DJ 순차 재생:** 영주가 음원을 올리면 클라이언트 최적화 압축 후 Supabase Storage(`nightclub-music`)에 저장하고 몬스터 DJ가 차례대로 재생(기본 EDM 3곡 내장) | `assets/js/myworld/nightclub.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `assets/images/worldmap/shops/colosseum_nightclub.jpg`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_colosseum_nightclub_system` |
| 2026-12-07 | `v0.259` | 🏟️ 콜로세움 나이트클럽 경기장 사이즈(`±185m×±104m`) 항시 배치 · 아트워크 좌표 정밀 조명 매칭 · 입장객 전용 음악/PvP 잠금 | ① **경기장 스케일 항시 배치(`L.imageOverlay`):** 작은 원형 아이콘 대신 전용 콜로세움 아트워크(`colosseum_club_arena.jpg`)를 **370m × 208m 경기장 크기**로 지도에 항시 배치(모서리 타원 페더 마스킹으로 자연스럽게 융합) ② **아트워크 좌표 정밀 조명 매칭(`weather-fx.js`, `nightclub.js`):** 우상단 DJ 트러스 6줄 레이저·외벽 6개 쥬피터 스포트라이트·중앙 다이아몬드 플로어 사이킥 펄스·좌측 BAR 글로우·DJ 부스 몬스터 DJ를 아트워크 실제 위치에 정밀 정렬 ③ **음악·PvP 입장객 전용 엄격 잠금:** 미입장 유저(`!me`)는 DJ 음악 재생과 PvP 대결이 잠겨 있으며, **💎50 입장 완료 시에만** 몬스터 DJ 음악·칵테일 바·동일 스탯 PvP가 해제됨 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/weather-fx.js`, `assets/js/myworld/territory-engine.js`, `assets/js/myworld/myworld-app.js`, `assets/images/worldmap/shops/colosseum_club_arena.jpg`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.260` | 🛡️ 콜로세움 나이트클럽 내부 몬스터 진입·스폰 완전 차단 안전지대 적용 | `stadiumZoneHit()` 안전지대에 모든 `NIGHTCLUB`(`±188m × ±108m`)을 통합해 클럽 내부 몬스터 스폰·추격·진입 및 경비병·타워 공격을 원천 차단하고, 클럽 설치 즉시 기존 내부 몬스터를 외벽 바깥으로 자동 퇴거 처리 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.261` | 🪩 콜로세움 나이트클럽 게임 화면(지도) 직접 연출 전환 · 좌측 플로팅 HUD · 지도 위 몬스터 DJ & 실시간 조명 쇼 | ① **팝업 모달 제거 → 게임 화면(지도) 직접 연출:** 중앙을 가리던 어두운 모달 배경과 중복 캔버스를 제거하고, 이어달리기 패널과 동일한 **좌측 하단 투명 플로팅 HUD(`.nc-side-card`)**로 전환해 지도의 콜로세움 아레나가 100% 생동감 있게 보이도록 개선 ② **지도 콜로세움 직접 연출:** 입장(`💎50`) 시 내 캐릭터가 지도 콜로세움 중앙 다이아몬드 플로어로 직접 이동하고, 우상단 DJ 부스에 **몬스터 DJ 마커(`.nc-map-dj`)**가 춤추며, **`drawMapNightclubShow()`**가 낮/밤 영업 중 레이저·사이킥·쥬피터 조명을 지도 위에 실시간 투사 + PvP 클래시 이펙트도 지도 플로어 위에서 직접 폭발 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.262` | 🕺 콜로세움 나이트클럽 입장 시 무대 중앙 즉시 진입 & 실시간 위치 동기화 + `🕺 무대 중앙` 복귀 버튼 추가 | `🎟️ 입장하기` 클릭 시 콜로세움 중앙 다이아몬드 댄스플로어로 즉시 이동함과 동시에 멀티플레이어 위치(`syncLiveMultiplayerPresence`)를 실시간 브로드캐스트하고, 이미 입장한 유저도 언제든 무대 중앙으로 복귀할 수 있는 `🕺 무대 중앙` 버튼 추가 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.263` | 🌍 나이트클럽 오픈 글로벌 알림 & 1클릭 글로벌 워프 링크 추가 (`myworld_nightclub_global_open_rpc`) | ① **Supabase `myworld_nightclub_global_open_rpc` 마이그레이션:** `myworld_nightclub_set_open` / `myworld_nightclubs_global_list` RPC 추가 ② **글로벌 오픈 알림 & 1클릭 워프 링크(`showNightclubGlobalAlert`, `warpToGlobalClub`):** 밤 22:00 정기 오픈 또는 강제 오픈 시 전 세계 모든 접속 유저에게 네온 글로벌 알림(`🪩 클럽 바로 가기`)을 표시하고, 클릭 시 어느 지역에 있든 즉시 해당 콜로세움 나이트클럽 앞으로 글로벌 워프 및 클럽 HUD 오픈 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_nightclub_global_open_rpc` |
| 2026-12-07 | `v0.264` | 🌍 관리자 글로벌 테스트 오픈 시 타 영지 유저도 클럽 내부 자유 이동·입장·PvP 테스트 허용 | ① **`moveValkyrieTo()` 나이트클럽 230m 자유 이동 허용(`nearNightclub`):** 원거리 글로벌 워프로 클럽에 입장한 다른 유저가 타인 영지 제한에 막히지 않고 클럽 내부 무대·바를 자유롭게 걸어다니며 테스트할 수 있도록 허용 ② **관리자 `force_open` DB 동기화 보강:** 새로고침 후에도 DB의 `force_open` 상태를 인식해 테스트 종료 버튼 및 전 세계 유저 동시 입장 테스트가 안정적으로 유지되도록 개선 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.265` | 🪩 나이트클럽 내부 돈나무·시설 겹침 제거 및 말·드래곤 탑승 금지(자동 하차) 적용 | ① **클럽 내부 돈나무·타 시설 숨김 & 배치 차단(`isInNightclubZone`):** 콜로세움 나이트클럽 바닥(`±185m × ±104m`) 안에 겹치는 돈나무·기타 시설 마커를 지도에서 숨기고 내부 신규 배치 차단 ② **말·드래곤 탑승 금지 & 자동 하차(`dismountInNightclubIfNeeded`):** 클럽 내부 진입·입장 시 타고 있던 말·드래곤에서 즉시 자동 하차하며, 클럽 안에서는 말·드래곤 탑승 버튼을 차단 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.266` | ⚔️ 콜로세움 나이트클럽 실전 실시간 PvP 전환 (직접 공격 · 1~5번 직업 스킬 사용 · 동일 스탯+술 버프 · 처치 시 자금풀 5%×연승 상금) | ① **실전 맵 PvP 허용(`onOtherPlayerClick`, `attackOtherPlayer`):** 이어달리기 경기장은 안전지대 유지, 콜로세움 나이트클럽 내부 입장객끼리는 **실제 지도 무대 위에서 직접 공격 및 1~5번 직업 스킬(`castSkill`)** 사용 가능 ② **동일 스탯 + 🍸 술 버프 + 스킬 배율 계산:** 클럽 내부 PvP 피해는 기본 공/방 1,000 동일 + 술 1잔당 공+15%/방-10% × 스킬 배율로 공정 계산 ③ **실전 처치 연승 상금(`myworld_nightclub_record_kill`):** 상대를 실제 처치하면 연승 +1 및 **자금풀의 5% × 연승 수(최대 50%)** 💎 마정석 즉시 지급 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_nightclub_live_pvp_kill_rpc` |
| 2026-12-07 | `v0.267` | 🐛 콜로세움 나이트클럽 바닥 오버레이 클릭 가로채기 수정 (클럽 내부 자유 도보 진입·이동 해결) | 경기장 사이즈 `L.imageOverlay`(`.nc-arena-overlay`)가 `interactive: true`로 설정되어 클럽 바닥 클릭 이동을 모두 가로채던 버그 수정 — 오버레이를 `interactive: false` / `pointer-events: none`으로 변경해 관리자·유저 모두 클럽 안 무대·바를 클릭해 자유롭게 걸어 들어가고 싸울 수 있도록 해결(입장 HUD는 상단 간판 클릭으로 오픈) + 입장 시 캐릭터명(`charName`) 정상 기록 | `assets/js/myworld/myworld-app.js`, `assets/js/myworld/nightclub.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.268` | 🌍 우측 상단 `🪩` 글로벌 나이트클럽 목록 & 외부 유저 상시 1클릭 워프 버튼 추가 | 글로벌 알림을 놓친 외부 유저도 언제든 우측 도구 독의 **`🪩` 버튼(`#openNightclubListBtn`)**을 눌러 전 세계 콜로세움 나이트클럽 목록(영업 상태 · PvP 자금풀 · 누적 입장)을 확인하고 **`🪩 바로 워프`**로 즉시 글로벌 이동·입장할 수 있도록 구현 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.269` | 🎵 모든 유저 상시 노출 상단 `⚡ 클럽 워프` 네온 배지(`#nightclubLivePill`) & 호환 아이콘 개선 | 일반·외부 유저 화면에서 이어달리기 알림에 덮이거나 미지원 이모지로 안 보이던 문제를 해결 — 클럽 오픈 시 **전 세계 모든 유저 상단 중앙에 전용 `🎵 클럽 OPEN · ⚡ 클럽 워프` 배지**가 2.5초 내 상시 노출되며, 우측 독 버튼도 전 기기 호환 `🎵` 아이콘으로 개선 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.270` | 💥 콜로세움 나이트클럽 PvP 패배 시 강제 퇴장 & 재입장(💎50) 필수 규칙 적용 | ① **Supabase `myworld_nightclub_evict_loser_rpc` 마이그레이션:** `myworld_nightclub_record_kill`에서 패배 유저의 입장 자격을 즉시 만료(연승·음주 초기화)하고 재입장 시 💎50을 다시 결제하도록 변경 ② **클라이언트 강제 퇴장(`evictOnDefeat`):** 클럽 내부 PvP 패배 시 캐릭터를 클럽 외벽 바깥으로 즉시 강제 이동하고 DJ 음악을 중지하며 재입장 잠금 상태로 전환 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_nightclub_evict_loser_rpc` |
| 2026-12-07 | `v0.271` | 🔇 경기장(이어달리기·사커) & 콜로세움 나이트클럽 사운드 참여자 전용 제한 | ① **이어달리기(`relay-bet.js`) · 사커리그(`soccer-bet.js`):** 해당 경기에 마정석으로 응원(참여)한 유저(`participatedRaces` / `participatedMatches`)에게만 경기장 관중 함성·출발 총성·호루라기·킥·골 에어혼 사운드가 들리도록 제한 ② **나이트클럽(`nightclub.js`):** 입장 완료한 참여자가 클럽 내부에 있을 때만 몬스터 DJ 음악이 재생되며, 클럽 바깥으로 나가면 1.5초 이내에 자동 정지 | `assets/js/myworld/relay-bet.js`, `assets/js/myworld/soccer-bet.js`, `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.272` | 🪩 나이트클럽 PvP 작동 수정 · 비트 반응 스피커/DJ LED · 발키리 바텐더 · 몬스터 댄서 · 입장 자동 음악 · 여성 파티 댄스복 | ① **클럽 PvP 미작동 수정:** 클럽 근처 진입 시 `clubData`·입장 상태 자동 동기화 + 클럽 내부 근접 공격 사거리 `18m` 확장 + 상대 `max_hp` 비례 동일 피해 스케일링으로 실전 스킬 PvP 즉시 작동 ② **음악 반응 오브젝트(`nightclub.js`, `weather-fx.js`):** 좌·우 대형 스피커(`.nc-map-speaker`) 비트 진동·음파 링 + DJ 박스 14밴드 LED 이퀄라이저·트러스 스트로브 실시간 연동 ③ **바텐더·댄서·자동 음악·파티 댄스:** 좌측 BAR 여자 발키리 바텐더 2명 + 무대 몬스터 댄서 4마리 배치, 입장 완료 손님 음악 자동 재생, 클럽 내부 여성 캐릭터 무장 해제 파티 댄스복 + 리듬 댄스 애니메이션 적용 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.273` | 🎟️ 클럽 PvP 전사 시 본인 즉시 DB 퇴장(`myworld_nightclub_evict_self`) & 미입장 도보 재진입 차단 게이트 | ① **Supabase `myworld_nightclub_evict_self` RPC:** 클럽 내 PvP 전사 시 패배자 클라이언트에서도 서버 입장 자격을 즉시 만료시켜 재입장(💎50)을 100% 강제 ② **`moveValkyrieTo()` 클럽 입장권 게이트:** 전사·퇴장 후 💎50 재입장 없이 클럽 무대 안으로 걸어 들어가려 하면 즉시 차단하고 입장 HUD를 띄움 | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_nightclub_evict_self_rpc` |
| 2026-12-07 | `v0.274` | ⚡ 클럽 워프 1클릭 마정석(💎50) 자동 결제 & 콜로세움 무대 가운데 직행(`warpAndEnterClub`) | 상단 `⚡ 클럽 워프` 배지·글로벌 알림·우측 `🎵` 목록에서 클럽 워프를 누르면 **💎50 마정석 결제 후 곧바로 콜로세움 무대 가운데로 직행**하고 몬스터 DJ 음악이 즉시 자동 재생되도록 통합(이미 입장권이 있으면 추가 결제 없이 바로 무대 가운데로 이동) | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.275` | ❤️ 클럽 PvP 5패 시 자동 퇴장 규칙(`session_losses` 5회 기회) 적용 | ① **Supabase `myworld_nightclub_5_losses_evict` 마이그레이션:** `myworld_nightclub_guests.session_losses` 추가 — 1회 입장(💎50)당 5번의 기회를 부여해 1~4패까지는 연승만 초기화되고 클럽 내 재도전 가능, **5패 달성 시 자동 퇴장 & 입장권 만료(재입장 💎50 필수)** ② **클럽 HUD 남은 기회(`❤️ 남은 기회 N/5`) 표시** | `assets/js/myworld/nightclub.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_nightclub_5_losses_evict` |
| 2026-12-07 | `v0.276` | 🔒 나이트클럽 내부 원형 무대(`±82m×±46m`) 이동 경계 고정 & `🚪 퇴장` 버튼 추가 | 클럽에 입장한 유저는 **`🚪 퇴장` 버튼을 누르거나 5패 자동 퇴장 전까지** 콜로세움 계단이나 외벽 밖으로 이탈할 수 없도록 `moveValkyrieTo()`에서 내부 원형 무대(`±82m × ±46m`) 안으로 이동 좌표를 자동 클램핑 처리 | `assets/js/myworld/myworld-app.js`, `assets/js/myworld/nightclub.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.277` | 🛠️ 나이트클럽 PvP 무적·퇴장 마정석·댄서 스프라이트·워프 배너 4대 버그 일괄 수정 | ① **`hurtPlayer()` 클럽 PvP 피해 예외 허용:** 경기장 안전지대 체크가 클럽 PvP 피격까지 막아 무적이 되던 치명 버그 수정 및 사망 시 5패 자동 퇴장(`evictOnDefeat`) 즉시 연동 ② **Supabase `myworld_nightclub_leave` RPC:** `🚪 퇴장` 시 DB 세션 즉시 만료로 재입장 시 💎50 마정석 정상 차감 보장 ③ **발키리 클럽 댄서 투명 PNG(`club_dancer.png`):** 어색한 인라인 SVG 대신 고품질 MMORPG 파티 댄서 스프라이트 적용(본인·타 여성 유저 공통) ④ **입장 중 상단 워프 배너 자동 숨김:** 이미 입장한 상태면 `#nightclubLivePill`을 숨기고, 미입장 시 `🏆 상금풀 💎N · 입장 💎50`으로 명확 표기 | `assets/js/myworld/myworld-app.js`, `assets/js/myworld/nightclub.js`, `assets/images/worldmap/characters/valkyrie/club_dancer.png`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_nightclub_leave_rpc` |
| 2026-12-07 | `v0.278` | 🛡️ PvP 전사자(시체) 연타 킬·연승·마정석 파밍 차단 (`myworld_pvp_block_corpse_farming`) | ① **Supabase `myworld_pvp_attack` & `myworld_nightclub_record_kill` 서버 차단:** 이미 `HP <= 0`인 대상 공격 시 `already_dead` 반환(`killed: false`) 및 동일 피해자 4초 내 중복 킬 보상 차단 ② **클라이언트 시체 공격 차단 & 전사 외형 표시:** `attackOtherPlayer()`에서 `op.hp <= 0` 즉시 차단하고, `renderOtherPlayers()`에서 전사한 유저를 `💀 전사` 눕힘 상태로 표시 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_pvp_block_corpse_farming` |
| 2026-12-07 | `v0.279` | 🧹 나이트클럽·PvP 안정화 일괄 수정 | ① **전사 즉시 DB 동기화:** `hurtPlayer()` 사망 시 `syncProfileToSupabase()`·`syncLiveMultiplayerPresence(true, true)` 즉시 호출로 HP 0 상태 지연 방지 ② **PvP 공격 버그 4건 수정:** 전사 상태(`state.isDead`)에서 공격 불가, 클럽 PvP 탄약 미소모, 치명타(`isCrit`) 판정 순서 수정, `totalPvpKills`를 실제 처치(`data.killed`) 시에만 증가 ③ **클럽 HUD·알림 정리:** 이미 입장 중이면 상단 워프 알림 미노출, HUD 창 `✕` 닫기 시 입장 중 DJ 음악 유지 | `assets/js/myworld/myworld-app.js`, `assets/js/myworld/nightclub.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.280` | 🛡️ 나이트클럽 내부 사망 시 아이템 드랍 완전 차단 | `hurtPlayer()`와 `dropPlayerLootOnDeath()` 양쪽에 나이트클럽 구역 보호 가드를 추가해 클럽 PvP에서 전사해도 소모품·장비 아이템이 바닥에 드랍되지 않도록 수정 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.281` | 🌙 클럽 종료 시 전원 수도 자동 워프 · 관리자 기본곡 자동 상속 · PvP 칼라 스포트라이트 | ① **테스트/영업 종료 시 전원 수도 자동 워프:** 관리자 `테스트 종료`(또는 영업 종료) 시 `myworld_nightclub_set_open(false)`가 입장 세션을 만료하고, 클럽 안 모든 유저가 6초 내 자기 영지 수도로 자동 워프 ② **관리자 업로드 곡 전 클럽 기본곡 상속:** `myworld_nightclub_state`가 관리자 마스터 클럽 음원을 `[👑기본]`으로 자동 포함하고, 타 유저가 올린 곡은 그 뒤에 추가 재생 ③ **PvP 칼라 스포트라이트:** 클럽 내 PvP 교전 시 6개 외벽 쥬피터 조명과 6줄 DJ 레이저가 모두 칼라 스포트라이트로 전환되어 교전 위치에 집중 조명 + 바닥 네온 링 연출 ④ **클럽 사망 모달 아이템 드랍 보호 안내 문구 표시** | `assets/js/myworld/nightclub.js`, `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md`, Supabase `myworld_nightclub_close_and_admin_default_tracks` |
| 2026-12-07 | `v0.282` | ✨ 클럽 PvP 칼라 스포트라이트 밝기·시인성 최적화 | `lighter` 합성 중첩으로 캐릭터가 하얗게 날아가던 문제를 해결 — 쥬피터·레이저 투명도를 대폭 낮추고 바닥 스포트라이트 링 중심부를 완전 투명하게 비워 교전 중인 캐릭터가 선명하게 보이도록 개선 | `assets/js/myworld/weather-fx.js`, `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.283` | 🚧 클럽 BAR·무대·스피커 겹침 차단 + 클럽 사냥 몬스터(해골·홉고블린·광부) 무한 리스폰 & 골드 샤워 | ① **BAR·DJ 무대·스피커 충돌 회피(`clampToNightclubDanceFloor`):** 캐릭터와 몬스터가 바 카운터·DJ 부스·스피커 오브젝트와 겹치지 않도록 이동 경로 및 좌표 보정 ② **클럽 파티 몬스터 상시 입장 & 무한 리스폰(`ensureNightclubMonsters`):** 해골 병사·홉고블린 무사·광부·고블린 6마리가 클럽 댄스플로어에 상시 스폰·3.5초 자동 리스폰되어 유저가 없어도 사냥 가능 ③ **처치 시 바닥 골드 샤워:** 클럽 몬스터 처치 시 바닥 사방(4~16m)에 골드 10더미가 쫙 깔리며 황금 폭죽 연출 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |
| 2026-12-07 | `v0.284` | ⚔️ 클럽 몬스터 체력·반격 강화 & 골드 1~5개 댄스플로어 내부 제한 드랍 | ① **타격감·교전 강화:** 클럽 몬스터 HP를 공격력 ×7.5(최소 12,000)로 상향해 연속 타격으로 처치하도록 조정하고, 22m 내 근접 시 선공·1.35초 주기 돌진 반격 추가 ② **골드 드랍량 & 위치 정밀 보정:** 1~5골드씩 3~5더미로 적정화하고, `spawnGroundLoot`에 `clampClub` 경계 보정을 적용해 모든 골드가 댄스플로어 안쪽에만 떨어지도록 수정 | `assets/js/myworld/myworld-app.js`, `games/worldmap.html`, `docs/MYWORLD_DEV_GUIDE.md` |

