import json
# tier: (low, high) of hp, atk, def, exp, gold, gp
T = {
    1: ((4500, 280, 70, 140, 90, 12), (5800, 330, 90, 170, 110, 15)),
    2: ((9500, 460, 140, 230, 155, 20), (11500, 520, 165, 260, 180, 24)),
    3: ((18000, 720, 250, 340, 240, 30), (21000, 810, 285, 380, 270, 35)),
    4: ((30000, 1050, 390, 480, 340, 42), (34000, 1150, 430, 530, 380, 48)),
    5: ((48000, 1480, 560, 650, 460, 58), (54000, 1620, 620, 720, 520, 66)),
    6: ((74000, 2050, 790, 860, 620, 78), (82000, 2220, 860, 940, 690, 88)),
    7: ((112000, 2750, 1080, 1120, 840, 105), (124000, 2950, 1160, 1220, 930, 118)),
    8: ((165000, 3600, 1450, 1450, 1120, 140), (182000, 3880, 1560, 1580, 1250, 156)),
    9: ((240000, 4650, 1900, 1850, 1480, 185), (265000, 4980, 2050, 2020, 1640, 205)),
    # field elites: kept below the same tier's raid bosses
    10: ((295000, 5250, 2180, 2100, 1720, 215), (325000, 5600, 2330, 2250, 1850, 230)),
    11: ((400000, 6400, 2700, 2650, 2200, 275), (440000, 6900, 2900, 2850, 2400, 300)),
    12: ((540000, 7900, 3350, 3400, 2850, 355), (600000, 8500, 3600, 3650, 3100, 385)),
}
# role A = 날렵(체력↓ 공격↑) · B = 균형 · C = 탱커(체력·방어↑ 공격↓)
M = [
    ("mushling", 1, "버섯 꼬마", "A", 42), ("dew_slime", 1, "이슬 슬라임", "C", 42), ("horn_rabbit", 1, "뿔토끼", "B", 42),
    ("bog_frog", 2, "늪개구리 창병", "B", 48), ("cave_bat", 2, "동굴 박쥐", "A", 46), ("stumpling", 2, "그루터기 정령", "C", 46),
    ("boar_brute", 3, "멧돼지 투사", "C", 54), ("horn_beetle", 3, "투구 딱정벌레", "B", 50), ("magma_slime", 3, "용암 슬라임", "A", 48),
    ("dire_wolf", 4, "그림자 늑대", "A", 54), ("spore_shaman", 4, "포자 주술사", "B", 52), ("crystal_golem", 4, "수정 골렘", "C", 56),
    ("wraith_knight", 5, "망령 창기사", "A", 56), ("lizard_guard", 5, "도마뱀 방패병", "C", 54), ("venom_spider", 5, "맹독 거미", "B", 54),
    ("bull_brute", 6, "황소 투사", "C", 62), ("storm_raven", 6, "폭풍 까마귀", "A", 56), ("frost_wisp", 6, "서리 정령", "B", 54),
    ("lava_golem", 7, "용암 골렘", "C", 64), ("gargoyle", 7, "석상 가고일", "A", 60), ("bog_toad_king", 7, "늪지 왕두꺼비", "B", 62),
    ("black_knight", 8, "흑철 기사", "B", 64), ("fire_wyvern", 8, "화염 와이번", "A", 68), ("abyss_jelly", 8, "심연 해파리", "C", 60),
    ("ancient_colossus", 9, "고대 수호 석상", "C", 72), ("hellhound", 9, "지옥 사냥개", "A", 66), ("void_sorcerer", 9, "공허 마도사", "B", 66),
    ("storm_giant", 10, "뇌운 거인", "C", 74), ("bone_drake", 10, "뼈 비룡", "A", 72), ("iron_scorpion", 10, "강철 전갈", "B", 70),
    ("flame_phoenix", 11, "화염 불사조", "A", 72), ("frost_giant", 11, "서리 거인 검사", "C", 76), ("chimera", 11, "키메라", "B", 74),
    ("abyss_knight", 12, "심연 기사단장", "B", 76), ("elder_treant", 12, "고대 수목왕", "C", 80), ("nebula_seraph", 12, "성운 수호령", "A", 74),
]

def rnd(v):
    if v >= 100000: return int(round(v / 1000) * 1000)
    if v >= 10000: return int(round(v / 500) * 500)
    if v >= 1000: return int(round(v / 10) * 10)
    return int(round(v / 5) * 5) if v >= 50 else int(round(v))

def stats(t, role):
    lo, hi = T[t]
    mid = [(a + b) / 2 for a, b in zip(lo, hi)]
    if role == "A":
        hp, atk, df = lo[0] * 0.92, hi[1] * 1.03, lo[2] * 0.9
        rew = lo[3:]
    elif role == "B":
        hp, atk, df = mid[0], mid[1], mid[2]
        rew = mid[3:]
    else:
        hp, atk, df = hi[0] * 1.05, lo[1] * 0.97, hi[2] * 1.08
        rew = [v * 1.03 for v in hi[3:]]
    return [rnd(hp), rnd(atk), rnd(df), rnd(rew[0]), rnd(rew[1]), rnd(rew[2])]

ANIM = 'anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }'
ROLE = {"A": "날렵", "B": "균형", "C": "탱커"}
lines = ["  // === v0.348 신규 몬스터 36종 (티어별 3종 · Claude가 Blender로 직접 모델링·렌더 · assets/images/worldmap/monsters/q3d/CREDITS.md) ===",
         "  // role: 날렵(체력↓ 공격↑) · 균형 · 탱커(체력·방어↑ 공격↓) — 드롭은 기존과 동일하게 티어별 rollMonsterDrop(tier)",
         "  // T10~T12는 레이드 보스가 아닌 필드 정예(isBoss 없음): 해당 티어 레이드 보스보다 약하게 설정"]
cur = 0
for key, t, name, role, size in M:
    if t != cur:
        cur = t
        lines.append(f"  // T{t}")
    hp, atk, df, exp, gold, gp = stats(t, role)
    lines.append(f'  {key}: {{\n    tier: {t}, name: "T{t} {name}", hp: {hp}, atk: {atk}, def: {df}, exp: {exp}, gold: {gold}, gp: {gp}, size: {size},\n'
                 f'    path: `${{IMG_ROOT}}worldmap/monsters/q3d/{key}/`, pad: 3, start: 0,\n    {ANIM}\n  }},')
open("templates.js.txt", "w").write("\n".join(lines) + "\n")
json.dump([dict(key=k, tier=t, name=f"T{t} {n}", role=ROLE[r], size=s, stats=stats(t, r)) for k, t, n, r, s in M],
          open("monsters.json", "w"), ensure_ascii=False, indent=1)
for k, t, n, r, s in M:
    print(t, k, n, ROLE[r], stats(t, r))
