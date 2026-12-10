# T1–T9 monster animation sprites (q3d)

Rendered by Claude for onetoria (v0.152) with Blender Cycles from free 3D models with built-in skeletal animations.
Each monster: idle 6 · walk 6 · attack 6 · hit 3 · death 6 frames, 224×224 PNG, 3/4 view facing right (left = horizontal flip in game).

| Game key | Source model | Pack / Author | License |
| --- | --- | --- | --- |
| goblin | Tribal | Ultimate Monsters — Quaternius (quaternius.com) | CC0 1.0 |
| kobold | Monkroose | Ultimate Monsters — Quaternius | CC0 1.0 |
| orc | Orc | Ultimate Monsters — Quaternius | CC0 1.0 |
| pirate2 | BlueDemon | Ultimate Monsters — Quaternius | CC0 1.0 |
| orc2 | Orc_Skull | Ultimate Monsters — Quaternius | CC0 1.0 |
| thief_king | Ninja | Ultimate Monsters — Quaternius | CC0 1.0 |
| orc3 | Demon | Ultimate Monsters — Quaternius | CC0 1.0 |
| troll_warrior | Yeti | Ultimate Monsters — Quaternius | CC0 1.0 |
| troll | Dino | Ultimate Monsters — Quaternius | CC0 1.0 |
| skeleton | Skeleton_Minion | KayKit Skeletons — Kay Lousberg (kaylousberg.com) | CC0 1.0 |
| pirate | Skeleton_Rogue | KayKit Skeletons — Kay Lousberg | CC0 1.0 |
| forgotten_dead | Skeleton_Mage | KayKit Skeletons — Kay Lousberg | CC0 1.0 |
| cursed_miner | Skeleton_Warrior | KayKit Skeletons — Kay Lousberg | CC0 1.0 |

## treasure_cart (v0.184 · 보물 고블린 수레)

Composite rendered by Claude in Blender Cycles: walk 8 · idle 6 · hit 3 · death 6 frames, 224×224 PNG, 3/4 view facing right.

| Part | Source model | Pack / Author | License |
| --- | --- | --- | --- |
| Goblin puller | Tribal | Ultimate Monsters — Quaternius (quaternius.com) | CC0 1.0 |
| Cart (canopy removed, wood tinted) | cart | KayKit Medieval Hexagon Pack — Kay Lousberg (kaylousberg.com) | CC0 1.0 |
| Coin stacks | coin_stack_large, coin_stack_medium | KayKit Dungeon Pack — Kay Lousberg | CC0 1.0 |
| Treasure chest | chest_gold | KayKit Dungeon Pack — Kay Lousberg | CC0 1.0 |

## 영지 위기 이벤트 (v0.205)

| Game key | Source | License |
| --- | --- | --- |
| sloth_thief (🦥 나무늘보 도적) | Monkroose — Ultimate Monsters, Quaternius · 갈색 재채색 + 도둑 보따리·눈가리개는 Claude가 Blender로 추가 | CC0 1.0 |
| rock_golem (🪨 바위 골렘) | Claude가 Blender 기본 도형(바위 덩어리·금 광맥·빛나는 눈)으로 직접 만든 절차적 모델·애니메이션 | 프로젝트 자유 사용 |
| plague_rat (☣️ 역병 쥐) | Claude가 Blender 기본 도형으로 직접 만든 절차적 모델·애니메이션 (초록 역병 기운) | 프로젝트 자유 사용 |

`assets/images/worldmap/crisis/rubble.png` (붕괴 잔해) — Claude가 Blender로 직접 렌더.

## 티어별 신규 몬스터 36종 (v0.349)

Claude가 Blender(bpy 5.3, Cycles)로 기본 도형만 써서 직접 모델링하고 절차적으로 애니메이션을 만든 오리지널 몬스터입니다 (외부 모델·텍스처 없음 · 프로젝트 자유 사용).
기존 q3d와 같은 규격: idle 6 · walk 6 · attack 6 · hit 3 · death 6 프레임, 224×224 PNG(256색 팔레트), 3/4 시점 오른쪽 방향.
제작 스크립트: `tools/monster-gen/` (`python3 tools/monster-gen/run.py <출력폴더> full <키...>`).

| Game key | 이름 | 형태 |
| --- | --- | --- |
| mushling | T1 버섯 꼬마 | 이족 |
| dew_slime | T1 이슬 슬라임 | 슬라임 |
| horn_rabbit | T1 뿔토끼 | 사족 |
| bog_frog | T2 늪개구리 창병 | 이족 |
| cave_bat | T2 동굴 박쥐 | 비행 |
| stumpling | T2 그루터기 정령 | 이족 |
| boar_brute | T3 멧돼지 투사 | 이족 |
| horn_beetle | T3 투구 딱정벌레 | 육족 |
| magma_slime | T3 용암 슬라임 | 슬라임 |
| dire_wolf | T4 그림자 늑대 | 사족 |
| spore_shaman | T4 포자 주술사 | 이족 |
| crystal_golem | T4 수정 골렘 | 골렘 |
| wraith_knight | T5 망령 창기사 | 부유 |
| lizard_guard | T5 도마뱀 방패병 | 이족 |
| venom_spider | T5 맹독 거미 | 팔족 |
| bull_brute | T6 황소 투사 | 이족 |
| storm_raven | T6 폭풍 까마귀 | 비행 |
| frost_wisp | T6 서리 정령 | 부유 |
| lava_golem | T7 용암 골렘 | 골렘 |
| gargoyle | T7 석상 가고일 | 이족(날개) |
| bog_toad_king | T7 늪지 왕두꺼비 | 슬라임형 |
| black_knight | T8 흑철 기사 | 이족 |
| fire_wyvern | T8 화염 와이번 | 사족(날개) |
| abyss_jelly | T8 심연 해파리 | 부유 |
| ancient_colossus | T9 고대 수호 석상 | 골렘 |
| hellhound | T9 지옥 사냥개 | 사족 |
| void_sorcerer | T9 공허 마도사 | 부유 |
| storm_giant | T10 뇌운 거인 | 이족 |
| bone_drake | T10 뼈 비룡 | 사족(날개) |
| iron_scorpion | T10 강철 전갈 | 팔족 |
| flame_phoenix | T11 화염 불사조 | 비행 |
| frost_giant | T11 서리 거인 검사 | 이족 |
| chimera | T11 키메라 | 사족(날개) |
| abyss_knight | T12 심연 기사단장 | 이족 |
| elder_treant | T12 고대 수목왕 | 이족 |
| harpy_chief | T12 하피 족장 | 이족(깃털 날개) · v0.351에서 성운 수호령 대체 |

## hobgoblin (v0.351 · T2 홉고블린 투사)

| Game key | Source | License |
| --- | --- | --- |
| hobgoblin (⚔️ 홉고블린 투사) | Claude가 Blender 기본 도형으로 직접 만든 절차적 모델·애니메이션 (`tools/monster-gen/monsters.py` `hobgoblin()`, 이 빠진 철검 내려찍기 + 칼바람 궤적). 이전 `openmmo/hobgoblin/` 렌더를 대체 | 프로젝트 자유 사용 |
