import os
HEAD_MODE = os.environ.get("HEAD", "bard")  # which non-helm sheets keep class head item

STARTER = {
    "knight":   {"head": "worn_plate_helmet", "chest": "worn_breastplate", "pants": "worn_plate_greaves", "boots": "worn_plate_boots", "hands": "worn_plate_gauntlets"},
    "valkyrie": {"head": "worn_valkyrie_helmet", "chest": "worn_valkyrie_top", "pants": "worn_valkyrie_pants", "hands": "worn_valkyrie_gloves", "boots": "worn_valkyrie_boots"},
    "rogue":    {"chest": "worn_rogue_top", "pants": "worn_rogue_pants", "hands": "worn_rogue_gloves", "boots": "worn_rogue_boots"},
    "ranger":   {"chest": "worn_ranger_top", "pants": "worn_ranger_pants", "hands": "worn_ranger_gloves", "boots": "worn_ranger_boots"},
    "priest":   {"head": "worn_priest_helmet", "chest": "worn_priest_top", "pants": "worn_priest_pants", "boots": "worn_priest_boots"},
    "bard":     {"head": "worn_bard_helmet", "chest": "worn_bard_top", "pants": "worn_bard_pants", "boots": "worn_bard_boots"},
}
FEMALE_GLOVES = {"priest": "worn_priest_gloves", "bard": "worn_bard_gloves"}
DEFAULT_MAIN = {"priest": ("worn_mace", "weapons/mace.glb"), "rogue": ("worn_dagger", "weapons/dagger.glb")}
DEFAULT_HAIR = {"valkyrie": "long", "ranger": "ponytail"}


def opts_for(name, keep_head=None):
    g, rest = name.split("_", 1)
    if rest == "knighthelm":
        vis, hair = "knight", "crop"
        helm = "knight"
    else:
        vis, hair = rest.split("_", 1)
        helm = None
    if hair.startswith("h-"):
        helm = hair[2:]
        hair = "crop" if g == "male" else DEFAULT_HAIR.get(vis, "bob")
    a = dict(STARTER[vis])
    if g == "female" and vis in FEMALE_GLOVES:
        a["hands"] = FEMALE_GLOVES[vis]
    head = a.pop("head", None)
    if helm == "crown":
        a["head"] = "helm_of_brilliance"
    elif helm == "winged":
        a["head"] = "worn_valkyrie_helmet" if g == "female" else "worn_plate_helmet"
    elif helm == "knight":
        a["head"] = "worn_plate_helmet"
    else:
        kh = keep_head if keep_head is not None else (vis == "bard" or (g == "male" and vis == "priest"))
        if kh and head:
            a["head"] = head
    o = {"cls": vis, "gender": g, "hair": hair, "armor": a, "wing": 0.5}
    if vis in DEFAULT_MAIN:
        it, m = DEFAULT_MAIN[vis]
        o["main"] = {"item": it, "model": m}
    return o
