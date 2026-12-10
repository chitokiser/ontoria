# 몬스터 스프라이트 생성기 (적용자: Claude, v0.349)

`assets/images/worldmap/monsters/q3d/<key>/` 의 티어별 신규 몬스터 36종을 만드는 도구.
외부 모델 없이 Blender 기본 도형으로 모델을 조립하고, 관절(빈 오브젝트)을 돌려 애니메이션을 만든 뒤 Cycles로 렌더한다.

## 준비
`pip install bpy` (Blender 5.x 파이썬 모듈 · Python 3.13) + Pillow

## 사용
- 미리보기(5프레임): `python3 run.py /tmp/pv preview mushling dire_wolf`
- T2 홉고블린 투사(v0.351): `python3 run.py /tmp/full full hobgoblin` (36종 외 추가 키)
- 전체(27프레임): `python3 run.py /tmp/full full` (키 생략 시 36종 전부, 종당 약 35초 · CPU 4코어)
- 팔레트 압축 후 복사: `python3 quantize.py /tmp/full ../../assets/images/worldmap/monsters/q3d`
- 확인용 시트: `python3 sheet.py out.png /tmp/full/mushling /tmp/full/dew_slime`
- 스탯 표(JS) 생성: `python3 gen_js.py` → `templates.js.txt` (territory-engine.js `MONSTER_TEMPLATES`에 반영)

## 구조
- `rig.py`: 리그 4종 — `Biped`(이족), `Quad`(사족·육족·팔족), `Blob`(슬라임), `Floater`(비행·부유) + 무기(곤봉·창·도끼·검·지팡이·방패), 카메라·조명·렌더
- `monsters.py`: 몬스터별 조립 함수 (`MONSTERS` 사전)
- 카메라: 직교, 고도 22°, 방위 -38°(오른쪽을 보는 3/4 시점), 바닥 그림자는 shadow catcher
