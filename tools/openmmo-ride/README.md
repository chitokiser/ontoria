# OpenMMO 기마 시트 렌더 도구 (적용자: Claude, v0.311)

`assets/images/openmmo/ride/*.webp`(79장)와 `assets/images/openmmo/held/ride/*.webp`(18장)을 만드는 도구.
시트: 9열(대기, 질주 0~7) × 5행(오른쪽 E, 오른쪽아래 SE, 오른쪽위 NE, 아래 S, 위 N), 칸 196×200. 왼쪽 3방향은 게임에서 반전.

## 준비
1. OpenMMO(https://github.com/Julian-adv/OpenMMO) 저장소의 `client`에서 `npm install`, 모델 GLB(`client/public/models`)와 `data/*.json`(tools/convert.mjs) 준비.
2. 이 폴더 파일 복사: `rideRender.ts` → `client/src/`, `ride-render.html`·`vite.ride.config.mjs` → `client/`,
   `wasm-stub.js` → `client/src/lib/wasm/onlinerpg_shared.js` (wasm 미빌드용 대체 모듈).
3. `npx vite --config vite.ride.config.mjs` (127.0.0.1:5199).

## 렌더
- `python3 render_all.py <시트이름...> HELD` → `/tmp/rcr/ride5/raw/` 프레임 PNG (Playwright + SwiftShader, 시트당 약 6초)
- `python3 assemble.py <출력폴더>` → 시트 webp + `held/` 레이어
- 카메라: (0, 3.3, 6.6) → (0, 1.25, 0), 세로 시야 30°, 기준 캔버스 400×300(아래로 340까지 확장), 자르기 (77,16)-(363,308) → 196×200.
- 말: `HorseMount.update(dt, 8)`(질주) / `(dt, 0)`(대기), 기수: `riding.glb`의 `ride` + `RiderMotion`.
- 외형 규칙(`variants.py`): 직업 기본 장비, 머리 장비는 음유시인·남자 성직자만, 투구 시트(h-crown/h-winged/knighthelm)는 해당 투구.
  성직자 메이스·도적 단검 기본 무기, 발키리 날개 반쯤 펼침(wing 0.5). 창 레이어는 앞으로 기울여(65°) 들고, 아래(S) 행만 40°.
