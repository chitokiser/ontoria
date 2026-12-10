import math, random
from rig import *
from rig import _set_obj_mat

def horn(e, loc, length=0.3, r=0.07, ty=0.0, tx=0.0, c="#efe3c4", m=None, kind="cone"):
    return part(kind, e, loc, (r, r, length * 0.5), rot=(tx, ty, 0), m=m or mat(c, rough=0.45))

def pair(fn, *a, **k):
    """call fn(side) for near(-1)/far(+1)"""
    return [fn(s, *a, **k) for s in (-1, 1)]

def spots(e, center, rad, n, color, emit=None, size=0.07, seed=1, zmin=0.25):
    rnd = random.Random(seed)
    cx, cy, cz = center
    rx, ry, rz = rad
    for i in range(n):
        th = rnd.uniform(0, 2 * math.pi)
        ph = rnd.uniform(zmin, 1.3)
        x, y, z = math.cos(th) * math.cos(ph), math.sin(th) * math.cos(ph), math.sin(ph)
        part("sphere", e, (cx + rx * x, cy + ry * y, cz + rz * z), (size, size, size * 0.55),
             rot=(-math.atan2(y, z), math.atan2(x, z), 0), m=mat(color, emit=emit, estr=4) if emit else mat(color))

def mushroom_cap(e, z, rx, rz, color, spot, emit=None, seed=3):
    part("sphere", e, (0, 0, z), (rx, rx, rz), m=mat(color, rough=0.5))
    part("cyl", e, (0, 0, z - rz * 0.05), (rx * 0.95, rx * 0.95, rz * 0.08), m=mat("#f3e7cf"))
    spots(e, (0, 0, z), (rx * 0.98, rx * 0.98, rz * 0.98), 7, spot, emit=emit, size=rx * 0.16, seed=seed)

def wing(e, side, loc, span=0.7, chord=0.38, c="#3a2c4a", bone=None, feather=False, m=None, sweep=0.35):
    s = side
    we = empty("wing", e, loc)
    mm = m or mat(c, rough=0.55)
    if feather:
        for i in range(4):
            part("sphere", we, (-0.05 - i * 0.07, s * (span * (0.35 + i * 0.17)), 0.08 - i * 0.04),
                 (chord * (0.55 - i * 0.07), span * 0.32, 0.06), rot=(0, 0, -s * (0.15 + i * 0.12)), m=mm)
    else:
        part("sphere", we, (-0.05, s * span * 0.5, 0.05), (chord, span * 0.55, 0.03), rot=(0, 0, -s * sweep), m=mm)
        if bone:
            part("cyl", we, (0.06, s * span * 0.5, 0.1), (0.025, 0.025, span * 0.5), rot=(s * 1.57, 0, -s * 0.1), m=mat(bone))
    return we

def flap_wings(rig, wings, amp=0.5, base=0.25, speed=2):
    def ep(anim, p, f, prev=getattr(rig, "extra_pose", None)):
        if prev:
            prev(anim, p, f)
        k = math.sin(p * 2 * math.pi * speed)
        if anim == "attack":
            k = [0, 1, 1, -1, -0.5, 0][f]
        if anim == "death":
            k = -0.8
        for we, s in wings:
            we.rotation_euler.x = s * (base + amp * k)
    rig.extra_pose = ep

def tail_chain(e, n=5, r0=0.12, step=0.14, c="#777777", tip=None, curl=-0.25, m=None):
    """tail toward -X, segments get smaller; returns list of empties"""
    seg = []
    cur = e
    for i in range(n):
        se = empty("tseg", cur, (-step if i else 0, 0, 0))
        se.rotation_euler.y = curl
        rr = r0 * (1 - i / (n + 1))
        part("sphere", se, (-step * 0.5, 0, 0), (step * 0.75, rr, rr), m=m or mat(c))
        seg.append(se)
        cur = se
    if tip:
        part("cone", cur, (-step * 1.1, 0, 0), (r0 * 0.6, r0 * 0.25, r0 * 1.2), rot=(0, -1.57, 0), m=mat(tip, rough=0.3))
    return seg

def sway_tail(rig, seg, amp=0.15):
    base = [s.rotation_euler.y for s in seg]
    def ep(anim, p, f, prev=getattr(rig, "extra_pose", None)):
        if prev:
            prev(anim, p, f)
        for i, s in enumerate(seg):
            s.rotation_euler.z = amp * math.sin(p * 2 * math.pi + i * 0.7)
            s.rotation_euler.y = base[i]
    rig.extra_pose = ep

def float_hand(rig, side, loc, r=0.1, c="#ffffff", m=None):
    he = empty("hand" + side, rig.bodyE, loc)
    part("sphere", he, (0, 0, 0), r, m=m or mat(c))
    rig.handE[side] = he
    return he

def spinner(rig, e, speed=1.0, axis=2):
    def ep(anim, p, f, prev=getattr(rig, "extra_pose", None)):
        if prev:
            prev(anim, p, f)
        r = list(e.rotation_euler)
        r[axis] = p * 2 * math.pi * speed / 3
        e.rotation_euler = r
    rig.extra_pose = ep

# ====================================================================== T1
def mushling():
    r = Biped(leg=0.32, legR=0.13, torso=(0.3, 0.32, 0.42), headR=0.36, skin="#f2dfbd", cloth="#c79a6b", arm=0.4, armR=0.1)
    hr = r.headR
    mushroom_cap(r.head, hr * 0.62, hr * 1.7, hr * 0.85, "#d8443a", "#fff6ea", seed=2)
    eyes(r.head, hr, hr * 0.84, hr * 0.36, -hr * 0.2, size=0.28)
    part("sphere", r.head, (hr * 0.9, 0, -hr * 0.45), (0.04, 0.12, 0.04), m=mat("#9a4d3a"))
    r.H += hr * 1.2
    r.attackStyle = "chop"
    return r

def dew_slime():
    r = Blob(r=0.62, skin="#58d68d", squash=0.82)
    hr = r.r
    part("sphere", r.inner, (hr * 0.2, 0, hr * 0.55), (hr * 0.55, hr * 0.5, hr * 0.3), m=mat("#9ff2bf", rough=0.1))
    eyes(r.inner, hr, hr * 0.88, hr * 0.32, hr * 0.12, size=0.28)
    part("sphere", r.inner, (hr * 1.0, 0, -hr * 0.25), (0.03, 0.12, 0.05), m=mat("#1d4d33"))
    lf = empty("leaf", r.inner, (0, 0, hr * 0.8))
    part("cyl", lf, (0, 0, 0.08), (0.02, 0.02, 0.1), m=mat("#5b8a3a"))
    part("sphere", lf, (0.1, 0, 0.18), (0.16, 0.06, 0.02), rot=(0, -0.4, 0), m=mat("#4caf50"))
    r.H += 0.25
    return r

def horn_rabbit():
    r = Quad(body=(0.48, 0.36, 0.36), leg=0.2, legR=0.1, headR=0.36, headScale=(1, 0.95, 0.95), skin="#f1ebe1",
             belly="#fbf7f0", headOff=(0.5, 0, 0.3), tail=False)
    hr = r.headR
    part("sphere", r.tailE, (-0.05, 0, 0.05), 0.14, m=mat("#ffffff"))
    for s in (-1, 1):
        ee = empty("ear", r.head, (-hr * 0.15, s * hr * 0.42, hr * 0.7))
        ee.rotation_euler = (-s * 0.25, -0.35, 0)
        part("sphere", ee, (0, 0, 0.32), (0.1, 0.06, 0.36), m=mat("#f1ebe1"))
        part("sphere", ee, (0.03, 0, 0.32), (0.06, 0.04, 0.28), m=mat("#f2a7b8"))
    horn(r.head, (hr * 0.55, 0, hr * 0.72), 0.42, 0.07, ty=0.5, c="#e9b949", m=mat("#e9b949", rough=0.3, metal=0.4))
    eyes(r.head, hr, hr * 0.72, hr * 0.46, hr * 0.1, size=0.3, pupil="#c2304a")
    part("sphere", r.head, (hr * 0.98, 0, -hr * 0.15), 0.05, m=mat("#e57a92"))
    r.H += 0.45
    return r

# ====================================================================== T2
def bog_frog():
    r = Biped(leg=0.38, legR=0.13, legSep=0.25, torso=(0.4, 0.4, 0.5), headR=0.42, headScale=(1.05, 1.15, 0.72),
              skin="#5f9e4c", cloth="#8a6a3a", arm=0.5, armR=0.1, hand="#77b35f")
    hr = r.headR
    part("sphere", r.chest, (0.12, 0, 0.25), (0.28, 0.34, 0.3), m=mat("#d8d69a"))
    for s in (-1, 1):
        part("sphere", r.head, (hr * 0.35, s * hr * 0.55, hr * 0.55), 0.17, m=mat("#5f9e4c"))
    eyes(r.head, hr, hr * 0.52, hr * 0.55, hr * 0.6, size=0.32, color="#f4e36b")
    part("sphere", r.head, (hr * 0.92, 0, -hr * 0.28), (0.04, hr * 0.75, 0.035), m=mat("#2f5a28"))
    spots(r.head, (0, 0, 0), (hr * 1.05, hr * 1.15, hr * 0.72), 6, "#3f7a35", size=0.06, seed=4)
    spear(r.handE["R"], L=1.25, c="#6b4d2a", tip="#a8b4a0")
    r.attackStyle = "thrust"
    return r

def cave_bat():
    r = Floater(hover=0.95)
    B = r.bodyE
    part("sphere", B, (0, 0, 0), (0.36, 0.34, 0.38), m=mat("#5a4672"))
    part("sphere", B, (0.12, 0, -0.08), (0.26, 0.26, 0.26), m=mat("#8e7aa6"))
    for s in (-1, 1):
        horn(B, (0, s * 0.2, 0.36), 0.32, 0.11, tx=-s * 0.3, m=mat("#5a4672"))
        horn(B, (0.03, s * 0.2, 0.34), 0.22, 0.06, tx=-s * 0.3, m=mat("#e7a0c0"))
        horn(B, (0.33, s * 0.07, -0.12), 0.1, 0.025, ty=math.pi, m=mat("#ffffff", rough=0.3))
        r.wings.append((wing(B, s, (-0.05, s * 0.25, 0.05), span=0.8, chord=0.32, c="#3a2c4a", bone="#2a1f36"), s))
    eyes(B, 0.38, 0.3, 0.14, 0.1, style="glow", glow="#ff4a4a", size=0.3)
    for s in (-1, 1):
        part("sphere", B, (0, s * 0.12, -0.45), (0.06, 0.05, 0.08), m=mat("#3a2c4a"))
    r.H = 1.6
    r.L = 2.0
    return r

def stumpling():
    r = Biped(leg=0.3, legR=0.14, torso=(0.36, 0.36, 0.45), headR=0.42, headScale=(0.95, 0.95, 0.95),
              skin="#7a5636", cloth="#6a4a2e", arm=0.48, armR=0.08, foot="#5a3f26")
    hr = r.headR
    r.headMesh.hide_render = True
    part("cyl", r.head, (0, 0, 0), (hr * 0.95, hr * 0.95, hr * 0.85), m=mat("#7a5636"))
    part("cyl", r.head, (0, 0, hr * 0.86), (hr * 0.85, hr * 0.85, 0.02), m=mat("#d6b47c"))
    part("torus", r.head, (0, 0, hr * 0.87), (hr * 0.5, hr * 0.5, 0.4), m=mat("#b58c56"))
    for i, (x, y) in enumerate([(-0.1, 0.15), (0.1, -0.2), (-0.15, -0.1)]):
        le = empty("sprout", r.head, (x, y, hr * 0.9))
        part("cyl", le, (0, 0, 0.1), (0.02, 0.02, 0.1), m=mat("#4f7a2f"))
        part("sphere", le, (0.06, 0, 0.22), (0.13, 0.05, 0.03), rot=(0, -0.5, i), m=mat("#6cc04a"))
    eyes(r.head, hr, hr * 0.9, hr * 0.38, hr * 0.15, style="glow", glow="#c8ff6b", size=0.22)
    part("sphere", r.head, (hr * 0.92, 0, -hr * 0.35), (0.05, 0.16, 0.06), m=mat("#2a1a10"))
    for s in (-1, 1):
        part("sphere", r.handE["R" if s < 0 else "L"], (0, 0, -0.08), (0.03, 0.03, 0.12), rot=(0, 0.6, 0), m=mat("#5a3f26"))
    part("sphere", r.chest, (0.25, -0.15, 0.35), (0.12, 0.06, 0.06), m=mat("#6cc04a"))
    return r

# ====================================================================== T3
def boar_brute():
    r = Biped(leg=0.42, legR=0.17, legSep=0.25, torso=(0.5, 0.48, 0.62), headR=0.44, skin="#8b5c4a", cloth="#5a4434",
              arm=0.6, armR=0.15, bulk=1.1, foot="#3a2c22")
    hr = r.headR
    part("cyl", r.head, (hr * 0.95, 0, -hr * 0.2), (hr * 0.4, hr * 0.42, hr * 0.32), rot=(0, 1.57, 0), m=mat("#c98a7a"))
    for s in (-1, 1):
        part("sphere", r.head, (hr * 1.28, s * hr * 0.15, -hr * 0.2), 0.05, m=mat("#4a2a22"))
        horn(r.head, (hr * 1.0, s * hr * 0.32, -hr * 0.4), 0.34, 0.06, ty=0.3, tx=-s * 0.3, c="#f5ecd6")
        horn(r.head, (-hr * 0.1, s * hr * 0.6, hr * 0.55), 0.28, 0.12, ty=-0.4, tx=-s * 0.6, m=mat("#7a4a3a"))
    for i in range(5):
        horn(r.head, (hr * (0.3 - i * 0.28), 0, hr * (0.9 - i * 0.08)), 0.28, 0.07, ty=-0.3 - i * 0.12, c="#2f2420", m=mat("#2f2420"))
    eyes(r.head, hr, hr * 0.78, hr * 0.42, hr * 0.25, style="angry", size=0.2, pupil="#2a0f0f")
    part("sphere", r.chest, (0.08, 0, 0.5), (0.44, 0.5, 0.08), rot=(0.5, 0, 0), m=mat("#3a2c22"))
    axe(r.handE["R"], L=0.95, blade="#a9b2b8")
    return r

def horn_beetle():
    r = Quad(body=(0.62, 0.46, 0.38), leg=0.28, legR=0.06, headR=0.3, headScale=(1.0, 1.1, 0.85), skin="#2b5a6e", belly="#1a1a22",
             legXY=[(0.35, -0.42), (0.35, 0.42), (0.0, -0.46), (0.0, 0.46), (-0.35, -0.42), (-0.35, 0.42)], tail=False,
             headOff=(0.58, 0, 0.0), legColor="#1d1d24")
    r.splay = [0.35, -0.35] * 3
    r.bodyMesh.data.materials  # noqa
    _set_obj_mat(r.bodyMesh, mat("#2b5a6e", rough=0.18, metal=0.5))
    part("cube", r.bodyE, (-0.02, 0, 0.3), (0.55, 0.012, 0.08), m=mat("#173544", rough=0.2))
    hr = r.headR
    _set_obj_mat(r.headMesh, mat("#1f3c4a", rough=0.2, metal=0.4))
    he = empty("horn", r.head, (hr * 0.5, 0, hr * 0.3))
    he.rotation_euler.y = 0.6
    part("cone", he, (0, 0, 0.3), (0.09, 0.07, 0.34), m=mat("#d9a441", rough=0.25, metal=0.6))
    part("cone", he, (0.1, 0, 0.42), (0.04, 0.04, 0.12), rot=(0, 1.0, 0), m=mat("#d9a441", rough=0.25, metal=0.6))
    eyes(r.head, hr, hr * 0.75, hr * 0.6, 0.0, style="glow", glow="#ffb347", size=0.28)
    r.H += 0.45
    return r

def magma_slime():
    r = Blob(r=0.66, skin="#ff6a1f", emit="#ff3d00", squash=0.78)
    hr = r.r
    for i, (x, y, z, s) in enumerate([(-0.15, 0.1, 0.7, 0.22), (0.1, -0.25, 0.6, 0.16), (-0.3, -0.2, 0.45, 0.18), (0.25, 0.3, 0.5, 0.14)]):
        part("ico", r.inner, (x * hr * 1.5, y * hr * 1.5, z * hr), s, rot=(i, i * 2, 0), m=mat("#3a2420", rough=0.8))
    eyes(r.inner, hr, hr * 0.9, hr * 0.3, hr * 0.12, style="glow", glow="#fff25a", size=0.26)
    part("sphere", r.inner, (hr * 1.0, 0, -hr * 0.22), (0.04, 0.18, 0.06), m=mat("#5a1a08"))
    r.H += 0.2
    return r

# ====================================================================== T4
def dire_wolf():
    r = Quad(body=(0.72, 0.36, 0.38), leg=0.42, legR=0.1, headR=0.34, headScale=(1.05, 0.9, 0.9), skin="#4a5062", belly="#8a90a2",
             headOff=(0.78, 0, 0.32), tailC="#4a5062", paw="#2a2e38")
    hr = r.headR
    part("sphere", r.head, (hr * 0.95, 0, -hr * 0.22), (hr * 0.7, hr * 0.42, hr * 0.36), m=mat("#4a5062"))
    part("sphere", r.head, (hr * 1.6, 0, -hr * 0.12), 0.06, m=mat("#15161c"))
    for s in (-1, 1):
        horn(r.head, (-hr * 0.1, s * hr * 0.5, hr * 0.7), 0.3, 0.11, ty=-0.25, tx=-s * 0.25, m=mat("#3a3f4e"))
        horn(r.head, (hr * 0.9, s * hr * 0.2, -hr * 0.45), 0.1, 0.03, ty=math.pi, c="#ffffff")
    eyes(r.head, hr, hr * 0.68, hr * 0.42, hr * 0.2, style="glow", glow="#5ff5ff", size=0.22)
    for i in range(6):
        horn(r.bodyE, (0.5 - i * 0.17, 0, 0.33 - abs(i - 1) * 0.02), 0.28 - i * 0.02, 0.09, ty=-0.6, m=mat("#2e3240"))
    part("sphere", r.tailE, (-0.3, 0, 0.12), (0.34, 0.12, 0.12), rot=(0, 0.4, 0), m=mat("#4a5062"))
    part("sphere", r.tailE, (-0.58, 0, 0.24), (0.14, 0.09, 0.09), m=mat("#8a90a2"))
    return r

def spore_shaman():
    r = Biped(leg=0.36, legR=0.12, torso=(0.34, 0.36, 0.55), headR=0.34, skin="#d8c9e8", cloth="#4a2a63", arm=0.48, armR=0.09)
    hr = r.headR
    mushroom_cap(r.head, hr * 0.6, hr * 1.9, hr * 1.1, "#7a3fa0", "#6bf7ff", emit="#3ff0ff", seed=7)
    eyes(r.head, hr, hr * 0.82, hr * 0.36, -hr * 0.05, style="glow", glow="#a9ff5a", size=0.24)
    part("cone", r.chest, (0, 0, 0.05), (0.42, 0.42, 0.35), m=mat("#4a2a63"))
    part("torus", r.neck, (0, 0, -0.04), (0.3, 0.3, 0.5), m=mat("#a07a3a"))
    staff(r.handE["R"], L=1.2, c="#4a3524", orb="#8aff5a")
    r.H += hr * 1.2
    r.attackStyle = "cast"
    return r

def crystal_golem():
    r = Biped(leg=0.4, legR=0.19, legSep=0.26, torso=(0.52, 0.48, 0.6), headR=0.3, skin="#7f8794", cloth="#6b7380",
              arm=0.62, armR=0.18, bulk=1.15)
    hr = r.headR
    stone = mat("#7f8794", rough=0.85)
    cr = mat("#7fd4ff", rough=0.08, emit="#3fb6ff", estr=2.5)
    for ob in list(bpy.data.objects):
        pass
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        part("ico", r.sh[side], (0, s * 0.05, 0.05), 0.26, rot=(0.4, 0.2, 0.3), m=stone)
        part("ico", r.handE[side], (0.02, 0, 0), 0.22, rot=(0.2, 0.5, 0.1), m=stone)
        part("crystal", r.sh[side], (-0.05, s * 0.05, 0.3), (0.07, 0.07, 0.2), rot=(-s * 0.4, -0.3, 0), m=cr)
    part("ico", r.chest, (0.0, 0, 0.45), (0.5, 0.52, 0.42), rot=(0.1, 0.2, 0.0), m=stone)
    for i, (x, y, z, l, ry, rx) in enumerate([(-0.25, 0.0, 0.75, 0.32, -0.4, 0), (-0.3, -0.2, 0.6, 0.24, -0.7, 0.5), (-0.3, 0.22, 0.62, 0.26, -0.6, -0.5), (0.15, -0.3, 0.7, 0.16, 0.2, 0.6)]):
        part("crystal", r.chest, (x, y, z), (0.09, 0.09, l), rot=(rx, ry, 0), m=cr)
    part("ico", r.head, (0, 0, 0), (hr, hr * 1.1, hr), m=stone)
    eyes(r.head, hr, hr * 0.85, hr * 0.38, hr * 0.1, style="glow", glow="#7ff3ff", size=0.32)
    r.H += 0.2
    return r

# ====================================================================== T5
def wraith_knight():
    r = Floater(hover=0.55)
    B = r.bodyE
    robe = mat("#3a7a86", rough=0.35, emit="#1f6f7f", estr=0.8)
    part("cone", B, (0, 0, 0.35), (0.42, 0.42, 0.62), m=robe)
    part("sphere", B, (0, 0, 0.98), (0.36, 0.34, 0.36), m=mat("#20303a"))
    part("sphere", B, (0.06, 0, 0.98), (0.32, 0.3, 0.32), m=mat("#0a0f14"))
    eyes(B, 0.36, 0.3, 0.12, 1.0, style="glow", glow="#9ffcff", size=0.3)
    part("cube", B, (0.0, 0, 0.62), (0.34, 0.44, 0.12), m=mat("#5a6670", metal=0.7, rough=0.35))
    tl = empty("tail", B, (-0.1, 0, -0.25))
    part("cone", tl, (-0.12, 0, -0.1), (0.25, 0.25, 0.3), rot=(0, 2.6, 0), m=robe)
    r.dangles.append((tl, 0.25))
    he = float_hand(r, "R", (0.3, -0.42, 0.55), r=0.09, m=mat("#9ffcff", emit="#5ff0ff", estr=2))
    spear(he, L=1.5, c="#2a2a30", tip="#9ffcff")
    float_hand(r, "L", (0.25, 0.42, 0.5), r=0.09, m=mat("#9ffcff", emit="#5ff0ff", estr=2))
    def ep(anim, p, f):
        he.rotation_euler.y = 0.0
        he.location.x = 0.3 + ([0, -0.15, -0.25, 0.35, 0.25, 0.05][f] if anim == "attack" else 0)
    r.extra_pose = ep
    r.H = 1.95
    r.L = 2.2
    return r

def lizard_guard():
    r = Biped(leg=0.42, legR=0.14, torso=(0.4, 0.42, 0.58), headR=0.36, headScale=(1.25, 0.9, 0.85), skin="#3f8f6a",
              cloth="#6b5a45", arm=0.55, armR=0.11, foot="#2f6f50")
    hr = r.headR
    part("sphere", r.head, (hr * 0.65, 0, -hr * 0.2), (hr * 0.8, hr * 0.62, hr * 0.45), m=mat("#3f8f6a"))
    part("sphere", r.chest, (0.14, 0, 0.3), (0.28, 0.32, 0.32), m=mat("#e0d07a"))
    eyes(r.head, hr, hr * 0.42, hr * 0.62, hr * 0.32, size=0.24, color="#ffd23f", pupil="#1a1a10")
    for i in range(4):
        horn(r.head, (-hr * (0.3 + i * 0.18) + 0.2, 0, hr * (0.85 - i * 0.15)), 0.2, 0.06, ty=-0.8, c="#d9643a", m=mat("#d9643a"))
    part("sphere", r.chest, (0.06, 0, 0.62), (0.36, 0.46, 0.14), m=mat("#8a7a5a", metal=0.4, rough=0.4))
    tl = empty("tailroot", r.hips, (-0.25, 0, 0.1))
    seg = tail_chain(tl, n=5, r0=0.13, step=0.15, c="#3f8f6a", curl=0.18)
    sword(r.handE["R"], L=0.8)
    shield(r.handE["L"], r=0.3, c="#7a3a2a", rim="#c9a23a")
    sway_tail(r, seg, 0.15)
    return r

def venom_spider():
    legs = []
    for i, x in enumerate([0.3, 0.1, -0.1, -0.28]):
        legs += [(x, -0.25), (x, 0.25)]
    r = Quad(body=(0.36, 0.32, 0.26), leg=0.38, legR=0.045, headR=0.22, headScale=(1, 1, 0.9), skin="#2a1f2e", legXY=legs,
             tail=False, headOff=(0.38, 0, 0.02), legColor="#1a141d")
    r.splay = [0.9, -0.9] * 4
    ab = part("sphere", r.bodyE, (-0.6, 0, 0.18), (0.5, 0.44, 0.4), m=mat("#5a2f6e", rough=0.35))
    part("sphere", r.bodyE, (-0.62, 0, 0.42), (0.36, 0.08, 0.16), m=mat("#7dff4a", emit="#4aff2a", estr=2.5))
    part("sphere", r.bodyE, (-0.95, 0, 0.18), (0.08, 0.2, 0.2), m=mat("#7dff4a", emit="#4aff2a", estr=2.5))
    hr = r.headR
    for s in (-1, 1):
        horn(r.head, (hr * 0.8, s * hr * 0.3, -hr * 0.5), 0.2, 0.05, ty=2.6, c="#e0e0e0")
    for (y, z, sz) in [(0.25, 0.25, 0.22), (0.5, 0.2, 0.16)]:
        for s in (-1, 1):
            part("sphere", r.head, (hr * 0.85, s * hr * y, hr * z), hr * sz, m=mat("#ff3030", emit="#ff2020", estr=4))
    r.H += 0.3
    r.L = 2.0
    return r

# ====================================================================== T6
def bull_brute():
    r = Biped(leg=0.46, legR=0.19, legSep=0.27, torso=(0.56, 0.5, 0.68), headR=0.4, skin="#6b3f2a", cloth="#3a2a20",
              arm=0.66, armR=0.17, bulk=1.15, foot="#2a1a12", hand="#5a3322")
    hr = r.headR
    part("sphere", r.head, (hr * 0.75, 0, -hr * 0.25), (hr * 0.55, hr * 0.6, hr * 0.45), m=mat("#c4977a"))
    part("torus", r.head, (hr * 1.18, 0, -hr * 0.5), (0.1, 0.1, 0.1), rot=(1.57, 0, 0), m=mat("#e5c04a", metal=0.9, rough=0.2))
    for s in (-1, 1):
        he = empty("horn", r.head, (0, s * hr * 0.7, hr * 0.5))
        he.rotation_euler = (-s * 1.2, -0.2, 0)
        part("cone", he, (0, 0, 0.22), (0.1, 0.1, 0.28), m=mat("#efe3c4", rough=0.4))
        part("cone", he, (0.1, 0, 0.5), (0.05, 0.05, 0.14), rot=(0, 0.8, 0), m=mat("#efe3c4", rough=0.4))
        part("sphere", r.head, (hr * 1.18, s * hr * 0.18, -hr * 0.3), 0.04, m=mat("#2a1a12"))
    eyes(r.head, hr, hr * 0.62, hr * 0.5, hr * 0.25, style="glow", glow="#ff5a2a", size=0.18)
    part("sphere", r.chest, (0.06, 0, 0.42), (0.47, 0.53, 0.07), rot=(-0.5, 0, 0), m=mat("#5a4030"))
    w = club(r.handE["R"], L=1.0, c="#4a3524")
    part("cube", w, (0, 0, -1.0), (0.2, 0.26, 0.2), m=mat("#5c6570", metal=0.8, rough=0.35))
    return r

def storm_raven():
    r = Floater(hover=0.95)
    B = r.bodyE
    fe = mat("#2b2f4a", rough=0.5)
    part("sphere", B, (0, 0, 0), (0.42, 0.34, 0.36), m=fe)
    part("sphere", B, (0.36, 0, 0.3), (0.28, 0.25, 0.26), m=fe)
    part("cone", B, (0.72, 0, 0.26), (0.1, 0.08, 0.16), rot=(0, 1.75, 0), m=mat("#f2c23a", rough=0.35))
    eyes(B, 0.3, 0.52, 0.16, 0.36, style="glow", glow="#7fe4ff", size=0.3)
    for i in range(3):
        horn(B, (0.3 - i * 0.12, 0, 0.55 - i * 0.03), 0.22, 0.04, ty=-0.6, m=mat("#6fe0ff", emit="#4fd0ff", estr=3))
    for s in (-1, 1):
        r.wings.append((wing(B, s, (0, s * 0.28, 0.12), span=0.95, chord=0.36, feather=True, m=fe), s))
    tl = empty("tail", B, (-0.4, 0, 0))
    for i in (-1, 0, 1):
        part("sphere", tl, (-0.2, i * 0.08, -0.02), (0.26, 0.06, 0.03), rot=(0, 0.2, i * 0.3), m=fe)
    for s in (-1, 1):
        part("cone", B, (0.05, s * 0.12, -0.38), (0.03, 0.03, 0.1), rot=(0, math.pi, 0), m=mat("#f2c23a"))
    r.dangles.append((tl, 0.12))
    r.H = 1.75
    r.L = 2.2
    return r

def frost_wisp():
    r = Floater(hover=0.85)
    B = r.bodyE
    part("sphere", B, (0, 0, 0.1), 0.4, m=mat("#bff4ff", rough=0.05, emit="#6fe0ff", estr=1.6))
    part("sphere", B, (0, 0, 0.1), 0.24, m=mat("#ffffff", emit="#e0fbff", estr=5))
    eyes(B, 0.4, 0.34, 0.14, 0.15, style="glow", glow="#1f5aa0", size=0.26)
    ring = empty("ring", B, (0, 0, 0.1))
    ring.rotation_euler.x = 0.3
    cr = mat("#d8fbff", rough=0.05, emit="#7fe6ff", estr=1.5)
    for i in range(6):
        a = i * math.pi / 3
        part("crystal", ring, (0.62 * math.cos(a), 0.62 * math.sin(a), 0), (0.07, 0.07, 0.2), rot=(0.3 * math.sin(a), 0.3 * math.cos(a), 0), m=cr)
    for i, (x, y, z, l) in enumerate([(0, 0, 0.5, 0.3), (-0.1, 0.18, 0.42, 0.22), (-0.1, -0.18, 0.42, 0.22)]):
        part("crystal", B, (x, y, z), (0.07, 0.07, l), rot=(-y * 2, -0.2, 0), m=cr)
    tl = empty("tail", B, (-0.1, 0, -0.25))
    part("cone", tl, (-0.05, 0, -0.2), (0.2, 0.2, 0.35), rot=(0, 2.8, 0), m=mat("#bff4ff", rough=0.05, emit="#6fe0ff", estr=1.2))
    r.dangles.append((tl, 0.2))
    spinner(r, ring, speed=1)
    r.H = 1.75
    return r

# ====================================================================== T7
def lava_golem():
    r = Biped(leg=0.42, legR=0.2, legSep=0.28, torso=(0.56, 0.5, 0.62), headR=0.3, skin="#3a302e", cloth="#3a302e",
              arm=0.66, armR=0.19, bulk=1.15)
    hr = r.headR
    rock = mat("#3a302e", rough=0.9)
    lava = mat("#ff7a1a", emit="#ff4a00", estr=5)
    part("ico", r.chest, (0, 0, 0.45), (0.55, 0.56, 0.45), rot=(0.2, 0.1, 0.4), m=rock)
    part("sphere", r.chest, (0.36, -0.05, 0.45), (0.14, 0.2, 0.2), m=lava)
    for i, (x, y, z) in enumerate([(0.3, 0.25, 0.25), (0.33, -0.3, 0.65), (0.2, 0.3, 0.75)]):
        part("cube", r.chest, (x, y, z), (0.03, 0.12, 0.02), rot=(i, 0.3, 0.5 * i), m=lava)
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        part("ico", r.sh[side], (0, s * 0.05, 0.02), 0.28, rot=(0.4, 0.2, 0.3), m=rock)
        part("ico", r.handE[side], (0.02, 0, -0.02), 0.26, rot=(0.2, 0.5, 0.1), m=rock)
        part("sphere", r.handE[side], (0.18, 0, -0.05), 0.07, m=lava)
    part("ico", r.head, (0, 0, 0), (hr * 1.1, hr * 1.2, hr), m=rock)
    eyes(r.head, hr, hr * 0.95, hr * 0.38, hr * 0.1, style="glow", glow="#ffd04a", size=0.32)
    part("cube", r.head, (hr * 0.98, 0, -hr * 0.35), (0.03, 0.12, 0.03), m=lava)
    r.H += 0.2
    return r

def gargoyle():
    r = Biped(leg=0.38, legR=0.14, torso=(0.42, 0.42, 0.56), headR=0.38, skin="#858b93", cloth="#6f757d", arm=0.56, armR=0.12,
              foot="#5f656d")
    hr = r.headR
    for ob in bpy.data.objects:
        if ob.type == "MESH" and ob.active_material and ob.active_material.name.startswith("#858b93"):
            pass
    eyes(r.head, hr, hr * 0.8, hr * 0.38, hr * 0.15, style="glow", glow="#ff3b3b", size=0.22)
    part("cube", r.head, (hr * 0.75, 0, hr * 0.42), (0.06, hr * 0.7, 0.04), rot=(0, -0.3, 0), m=mat("#5f656d"))
    for s in (-1, 1):
        he = empty("horn", r.head, (-hr * 0.1, s * hr * 0.45, hr * 0.7))
        he.rotation_euler = (-s * 0.4, -0.9, 0)
        part("cone", he, (0, 0, 0.18), (0.08, 0.08, 0.22), m=mat("#3a3e44"))
        horn(r.head, (hr * 0.9, s * hr * 0.25, -hr * 0.45), 0.12, 0.035, ty=math.pi, c="#e8e8e8")
        part("cone", r.handE["R" if s < 0 else "L"], (0.14, 0, -0.06), (0.035, 0.035, 0.08), rot=(0, 2.2, 0), m=mat("#3a3e44"))
    wings = []
    for s in (-1, 1):
        wings.append((wing(r.chest, s, (-0.35, s * 0.18, 0.55), span=1.05, chord=0.45, c="#6a7078", bone="#4a5058", sweep=0.6), s))
    flap_wings(r, wings, amp=0.2, base=0.15, speed=1)
    tl = empty("tailroot", r.hips, (-0.25, 0, 0.1))
    seg = tail_chain(tl, n=5, r0=0.07, step=0.13, c="#858b93", tip="#3a3e44", curl=-0.2)
    sway_tail(r, seg, 0.2)
    r.L = 2.2
    return r

def bog_toad_king():
    r = Blob(r=0.78, skin="#6f7d3a", squash=0.7)
    hr = r.r
    _set_obj_mat(r.bodyMesh, mat("#6f7d3a", rough=0.55))
    part("sphere", r.inner, (hr * 0.3, 0, -hr * 0.2), (hr * 0.8, hr * 0.85, hr * 0.48), m=mat("#d9cf8a"))
    spots(r.inner, (0, 0, 0), (hr * 1.03, hr, hr * 0.7), 12, "#4f5a28", size=0.09, seed=11, zmin=0.0)
    for s in (-1, 1):
        part("sphere", r.inner, (hr * 0.5, s * hr * 0.45, hr * 0.55), 0.2, m=mat("#6f7d3a", rough=0.55))
    eyes(r.inner, hr, hr * 0.62, hr * 0.45, hr * 0.62, size=0.28, color="#ffb83a", pupil="#120a04")
    part("torus", r.inner, (hr * 0.85, 0, -hr * 0.05), (0.18, 0.62, 0.15), rot=(0, 1.35, 0), m=mat("#3a3a1a"))
    cw = empty("crown", r.inner, (-hr * 0.05, 0, hr * 0.68))
    cw.rotation_euler.y = -0.15
    gold = mat("#f2c23a", metal=0.9, rough=0.25)
    part("cyl", cw, (0, 0, 0.05), (0.2, 0.2, 0.06), m=gold)
    for i in range(5):
        a = i * 2 * math.pi / 5
        part("cone4", cw, (0.18 * math.cos(a), 0.18 * math.sin(a), 0.15), (0.05, 0.05, 0.08), m=gold)
    part("sphere", cw, (0.2, 0, 0.06), 0.04, m=mat("#e0283a", emit="#ff2040", estr=1))
    for s in (-1, 1):
        part("sphere", r.bodyE, (hr * 0.6, s * hr * 0.7, 0.06), (0.22, 0.12, 0.06), m=mat("#5f6d2a"))
    r.H += 0.4
    return r

# ====================================================================== T8
def black_knight():
    steel = mat("#2e3138", metal=0.75, rough=0.3)
    r = Biped(leg=0.48, legR=0.15, torso=(0.46, 0.44, 0.62), headR=0.36, skin="#2e3138", cloth="#2e3138", arm=0.6, armR=0.13,
              bulk=1.05)
    hr = r.headR
    for ob in bpy.data.objects:
        if ob.type == "MESH":
            _set_obj_mat(ob, steel)
    part("cube", r.head, (hr * 0.85, 0, hr * 0.05), (0.04, hr * 0.7, 0.035), m=mat("#ff2a2a", emit="#ff1a1a", estr=6))
    part("cube", r.head, (hr * 0.2, 0, hr * 0.85), (hr * 0.8, 0.04, 0.12), m=mat("#8a1a1a"))
    for s in (-1, 1):
        he = empty("horn", r.head, (0, s * hr * 0.75, hr * 0.35))
        he.rotation_euler = (-s * 1.0, -0.4, 0)
        part("cone", he, (0, 0, 0.2), (0.07, 0.07, 0.26), m=mat("#c9a23a", metal=0.8, rough=0.3))
        side = "R" if s < 0 else "L"
        part("sphere", r.sh[side], (0, s * 0.05, 0.06), (0.22, 0.22, 0.16), m=steel)
        for k in range(3):
            horn(r.sh[side], (-0.05 + k * 0.08, s * 0.08, 0.2), 0.14, 0.035, tx=-s * 0.5, m=mat("#1a1c20", metal=0.8))
    cape = empty("cape", r.chest, (-0.32, 0, 0.75))
    part("cube", cape, (-0.04, 0, -0.45), (0.03, 0.38, 0.5), rot=(0, 0.15, 0), m=mat("#6b0f1a"))
    sword(r.handE["R"], L=1.1, blade="#3a3f48", guard="#c9a23a", emit="#ff2a2a")
    shield(r.handE["L"], r=0.34, c="#1a1c20", rim="#c9a23a", boss="#ff2a2a")
    def ep(anim, p, f):
        cape.rotation_euler.y = -0.15 - (0.25 if anim == "walk" else 0.05 * math.sin(p * 6.28))
    r.extra_pose = ep
    return r

def fire_wyvern():
    r = Quad(body=(0.62, 0.36, 0.4), leg=0.38, legR=0.11, headR=0.3, headScale=(1.3, 0.85, 0.8), skin="#b0342a", belly="#f0c050",
             headOff=(0.95, 0, 0.55), tail=False, paw="#3a1a12")
    hr = r.headR
    nk = part("sphere", r.neck, (0.18, 0, 0.22), (0.16, 0.16, 0.34), rot=(0, 0.6, 0), m=mat("#b0342a"))
    for s in (-1, 1):
        horn(r.head, (-hr * 0.4, s * hr * 0.3, hr * 0.45), 0.36, 0.06, ty=-1.1, tx=-s * 0.2, c="#2a1a12", m=mat("#2a1a12"))
        horn(r.head, (hr * 1.0, s * hr * 0.2, -hr * 0.35), 0.1, 0.03, ty=math.pi, c="#ffffff")
    eyes(r.head, hr, hr * 0.55, hr * 0.45, hr * 0.2, style="glow", glow="#ffe04a", size=0.26)
    for i in range(4):
        horn(r.bodyE, (0.4 - i * 0.25, 0, 0.36), 0.2, 0.06, ty=-0.5, m=mat("#2a1a12"))
    wm = mat("#e0702a", rough=0.5)
    wings = []
    for s in (-1, 1):
        wings.append((wing(r.bodyE, s, (0.1, s * 0.25, 0.3), span=1.0, chord=0.45, m=wm, bone="#6a1a12", sweep=0.25), s))
    flap_wings(r, wings, amp=0.45, base=0.55, speed=1)
    seg = tail_chain(r.tailE, n=6, r0=0.14, step=0.16, c="#b0342a", tip="#2a1a12", curl=0.08)
    sway_tail(r, seg, 0.18)
    r.H += 0.3
    r.L = 2.6
    return r

def abyss_jelly():
    r = Floater(hover=1.0)
    B = r.bodyE
    part("sphere", B, (0, 0, 0.2), (0.5, 0.5, 0.42), m=mat("#8a4ad8", rough=0.1, emit="#6a2ad0", estr=1.2, alpha=0.85))
    part("sphere", B, (0, 0, 0.2), (0.28, 0.28, 0.24), m=mat("#ff7ae0", emit="#ff4ad0", estr=3))
    part("torus", B, (0, 0, -0.08), (0.5, 0.5, 0.4), m=mat("#b07af0", rough=0.2))
    eyes(B, 0.5, 0.42, 0.18, 0.15, style="glow", glow="#fffa9a", size=0.22)
    tm = mat("#b07af0", rough=0.2, emit="#8a4ad8", estr=1)
    for i in range(7):
        a = i * 2 * math.pi / 7
        te = empty("t", B, (0.32 * math.cos(a), 0.32 * math.sin(a), -0.1))
        cur = te
        for k in range(4):
            se = empty("s", cur, (0, 0, -0.16 if k else 0))
            part("sphere", se, (0, 0, -0.08), (0.06 - k * 0.01, 0.06 - k * 0.01, 0.11), m=tm)
            r.dangles.append((se, 0.18))
            cur = se
    r.H = 1.9
    return r

# ====================================================================== T9
def ancient_colossus():
    sand = mat("#b8a37a", rough=0.8)
    gold = mat("#e0b440", metal=0.85, rough=0.3)
    rune = mat("#5ad8ff", emit="#3ac0ff", estr=4)
    r = Biped(leg=0.5, legR=0.2, legSep=0.28, torso=(0.56, 0.5, 0.7), headR=0.34, skin="#b8a37a", cloth="#a8936a", arm=0.68,
              armR=0.18, bulk=1.1)
    hr = r.headR
    part("cube", r.chest, (0, 0, 0.45), (0.45, 0.55, 0.42), m=sand)
    part("cube", r.chest, (0.46, 0, 0.5), (0.02, 0.2, 0.2), rot=(0.785, 0, 0), m=rune)
    part("cube", r.chest, (0, 0, 0.88), (0.48, 0.6, 0.06), m=gold)
    part("cube", r.head, (0, 0, 0), (hr * 0.9, hr * 0.85, hr), m=sand)
    r.headMesh.hide_render = True
    part("cube", r.head, (hr * 0.92, 0, hr * 0.2), (0.02, hr * 0.6, 0.04), m=rune)
    part("cone4", r.head, (0, 0, hr * 1.25), (hr * 0.3, hr * 0.9, hr * 0.4), m=gold)
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        part("cube", r.sh[side], (0, s * 0.06, 0.05), (0.24, 0.22, 0.12), rot=(-s * 0.3, 0, 0), m=gold)
        part("cyl", r.handE[side], (0, 0, 0.18), (0.2, 0.2, 0.06), m=gold)
    w = spear(r.handE["R"], L=1.7, c="#8a6a3a", tip="#e0b440")
    part("cube", w, (0.12, 0, -1.45), (0.16, 0.03, 0.18), m=gold)
    r.attackStyle = "thrust"
    return r

def hellhound():
    r = Quad(body=(0.72, 0.38, 0.42), leg=0.44, legR=0.12, headR=0.36, headScale=(1.1, 0.95, 0.9), skin="#231b1b", belly="#3a2a26",
             headOff=(0.8, 0, 0.36), tail=False, paw="#120c0c")
    hr = r.headR
    fire = mat("#ff7a1a", emit="#ff4000", estr=6)
    part("sphere", r.head, (hr * 0.95, 0, -hr * 0.22), (hr * 0.72, hr * 0.45, hr * 0.38), m=mat("#231b1b"))
    part("cube", r.head, (hr * 1.2, 0, -hr * 0.42), (hr * 0.4, hr * 0.35, 0.02), m=fire)
    for s in (-1, 1):
        horn(r.head, (-hr * 0.1, s * hr * 0.45, hr * 0.7), 0.36, 0.08, ty=-0.9, tx=-s * 0.3, c="#5a4a40")
        horn(r.head, (hr * 1.0, s * hr * 0.22, -hr * 0.45), 0.12, 0.03, ty=math.pi, c="#ffffff")
    eyes(r.head, hr, hr * 0.68, hr * 0.42, hr * 0.2, style="glow", glow="#ffea4a", size=0.24)
    for i in range(7):
        horn(r.bodyE, (0.55 - i * 0.18, 0, 0.36), 0.35 - i * 0.03, 0.08, ty=-0.5, m=fire)
    for i, (x, y, z) in enumerate([(0.3, -0.37, 0.05), (-0.2, -0.38, -0.05), (0.0, -0.39, 0.15)]):
        part("cube", r.bodyE, (x, y, z), (0.12, 0.01, 0.02), rot=(0, 0.5 * i - 0.4, 0), m=fire)
    seg = tail_chain(r.tailE, n=4, r0=0.08, step=0.15, c="#231b1b", curl=-0.35)
    part("cone", seg[-1], (-0.22, 0, 0.05), (0.12, 0.12, 0.2), rot=(0, -1.9, 0), m=fire)
    sway_tail(r, seg, 0.25)
    r.H += 0.2
    return r

def void_sorcerer():
    r = Floater(hover=0.5)
    B = r.bodyE
    robe = mat("#2a1840", rough=0.6)
    part("cone", B, (0, 0, 0.42), (0.46, 0.46, 0.7), m=robe)
    part("torus", B, (0, 0, -0.25), (0.46, 0.46, 0.4), m=mat("#c9a23a", metal=0.8, rough=0.3))
    part("sphere", B, (0, 0, 1.1), (0.36, 0.34, 0.38), m=robe)
    part("sphere", B, (0.08, 0, 1.06), (0.3, 0.28, 0.3), m=mat("#07040c"))
    part("cone", B, (-0.12, 0, 1.42), (0.18, 0.18, 0.25), rot=(0, -0.6, 0), m=robe)
    eyes(B, 0.36, 0.34, 0.12, 1.08, style="glow", glow="#d07aff", size=0.3)
    part("cube", B, (0.32, 0, 0.6), (0.04, 0.06, 0.3), m=mat("#c9a23a", metal=0.8))
    ring = empty("orbs", B, (0, 0, 0.6))
    om = mat("#b05aff", emit="#9a3aff", estr=6)
    for i in range(3):
        a = i * 2 * math.pi / 3
        part("sphere", ring, (0.75 * math.cos(a), 0.75 * math.sin(a), 0.1 * math.sin(a * 2)), 0.1, m=om)
    he = float_hand(r, "R", (0.35, -0.42, 0.62), r=0.08, m=mat("#cfc0e0"))
    staff(he, L=1.4, c="#1a1024", orb="#b05aff")
    spinner(r, ring, speed=1)
    r.H = 2.1
    return r

# ====================================================================== T10 (field elites)
def storm_giant():
    r = Biped(leg=0.5, legR=0.19, legSep=0.27, torso=(0.56, 0.5, 0.72), headR=0.38, skin="#4a6fb8", cloth="#2a2f4a", arm=0.7,
              armR=0.17, bulk=1.12, foot="#1a1e30")
    hr = r.headR
    bolt = mat("#9ff0ff", emit="#5fd8ff", estr=6)
    for i, (x, y, z, rz) in enumerate([(0.38, -0.2, 0.5, 0.5), (0.4, 0.15, 0.7, -0.6), (0.35, -0.05, 0.25, 0.9)]):
        part("cube", r.chest, (x, y, z), (0.02, 0.16, 0.025), rot=(rz, 0, 0), m=bolt)
    part("sphere", r.head, (hr * 0.2, 0, -hr * 0.55), (hr * 0.75, hr * 0.85, hr * 0.5), m=mat("#e8f4ff"))
    for s in (-1, 1):
        horn(r.head, (0, s * hr * 0.7, hr * 0.45), 0.4, 0.08, tx=-s * 0.9, ty=-0.2, m=mat("#e8f4ff", rough=0.3))
    part("sphere", r.head, (-hr * 0.1, 0, hr * 0.7), (hr * 0.7, hr * 0.7, hr * 0.35), m=mat("#e8f4ff"))
    eyes(r.head, hr, hr * 0.82, hr * 0.38, hr * 0.2, style="glow", glow="#9ff0ff", size=0.22)
    w = axe(r.handE["R"], L=1.1, c="#2a2f4a", blade="#9ff0ff")
    for side in ("R", "L"):
        part("torus", r.handE[side], (0, 0, 0.14), (0.17, 0.17, 0.2), m=mat("#c9a23a", metal=0.8, rough=0.3))
    return r

def bone_drake():
    bone = mat("#e8e0c8", rough=0.55)
    r = Quad(body=(0.6, 0.34, 0.38), leg=0.42, legR=0.08, headR=0.3, headScale=(1.4, 0.8, 0.75), skin="#e8e0c8",
             headOff=(0.95, 0, 0.55), tail=False, paw="#c8c0a8")
    hr = r.headR
    _set_obj_mat(r.bodyMesh, mat("#3a3a30", rough=0.7))
    for i in range(6):
        part("torus", r.bodyE, (0.45 - i * 0.17, 0, 0.02), (0.32, 0.3, 0.35), rot=(0, 1.57, 0), m=bone)
    part("cyl", r.bodyE, (0, 0, 0.36), (0.05, 0.05, 0.6), rot=(0, 1.57, 0), m=bone)
    part("sphere", r.neck, (0.18, 0, 0.22), (0.1, 0.1, 0.34), rot=(0, 0.6, 0), m=bone)
    part("sphere", r.head, (hr * 0.4, 0, -hr * 0.1), (hr * 0.25, hr * 0.5, hr * 0.15), m=mat("#1a1a14"))
    eyes(r.head, hr, hr * 0.3, hr * 0.42, hr * 0.25, style="glow", glow="#7dff6a", size=0.3)
    for s in (-1, 1):
        horn(r.head, (-hr * 0.5, s * hr * 0.3, hr * 0.4), 0.42, 0.06, ty=-1.2, tx=-s * 0.3, m=bone)
    wm = mat("#4a5a3a", rough=0.6, alpha=0.8)
    wings = []
    for s in (-1, 1):
        wings.append((wing(r.bodyE, s, (0.1, s * 0.25, 0.3), span=1.05, chord=0.45, m=wm, bone="#e8e0c8", sweep=0.3), s))
    flap_wings(r, wings, amp=0.4, base=0.55, speed=1)
    seg = tail_chain(r.tailE, n=7, r0=0.08, step=0.14, c="#e8e0c8", tip="#e8e0c8", curl=0.06, m=bone)
    sway_tail(r, seg, 0.16)
    r.H += 0.3
    r.L = 2.6
    return r

def iron_scorpion():
    steel = mat("#5a6068", metal=0.75, rough=0.3)
    dark = mat("#2a2e34", metal=0.6, rough=0.35)
    r = Quad(body=(0.55, 0.42, 0.26), leg=0.26, legR=0.05, headR=0.26, headScale=(1, 1.1, 0.7), skin="#5a6068",
             legXY=[(0.25, -0.38), (0.25, 0.38), (0.05, -0.42), (0.05, 0.42), (-0.15, -0.42), (-0.15, 0.42), (-0.35, -0.38), (-0.35, 0.38)],
             tail=False, headOff=(0.55, 0, 0.0), legColor="#2a2e34")
    r.splay = [0.9, -0.9] * 4
    _set_obj_mat(r.bodyMesh, steel)
    _set_obj_mat(r.headMesh, steel)
    hr = r.headR
    for i in range(3):
        part("cube", r.bodyE, (0.25 - i * 0.25, 0, 0.2), (0.1, 0.38, 0.06), m=dark)
    eyes(r.head, hr, hr * 0.7, hr * 0.35, hr * 0.3, style="glow", glow="#ff3a3a", size=0.26)
    claws = []
    for s in (-1, 1):
        ce = empty("claw", r.bodyE, (0.45, s * 0.35, 0.05))
        ce.rotation_euler.z = s * 0.4
        part("sphere", ce, (0.22, 0, 0), (0.24, 0.06, 0.06), m=dark)
        ke = empty("pin", ce, (0.45, 0, 0))
        part("sphere", ke, (0.12, 0, 0), (0.2, 0.12, 0.08), m=steel)
        part("cone", ke, (0.32, s * 0.05, 0), (0.05, 0.05, 0.14), rot=(0, 1.57, 0), m=steel)
        part("cone", ke, (0.3, -s * 0.06, 0), (0.04, 0.04, 0.11), rot=(0, 1.57, 0), m=dark)
        claws.append((ce, s))
    te = empty("tail", r.bodyE, (-0.5, 0, 0.1))
    cur = te
    segs = []
    for k in range(6):
        se = empty("s", cur, (-0.17 if k else 0, 0, 0))
        se.rotation_euler.y = 0.55 if k else 0.2
        part("sphere", se, (-0.09, 0, 0), (0.12, 0.11 - k * 0.008, 0.1 - k * 0.008), m=steel if k % 2 == 0 else dark)
        segs.append(se)
        cur = se
    part("cone", cur, (-0.22, 0, -0.05), (0.06, 0.06, 0.16), rot=(0, -2.4, 0), m=mat("#7dff4a", emit="#4aff2a", estr=3))
    def ep(anim, p, f):
        k = math.sin(p * 6.283)
        for ce, s in claws:
            ce.rotation_euler.y = -0.1 * k
        for i, se in enumerate(segs):
            se.rotation_euler.y = (0.55 if i else 0.2) + (0.06 * k if anim != "attack" else [0, -0.15, -0.2, 0.3, 0.15, 0][f] if i == len(segs) - 1 else 0)
    r.extra_pose = ep
    r.H += 0.55
    r.L = 2.4
    return r

# ====================================================================== T11
def flame_phoenix():
    r = Floater(hover=1.0)
    B = r.bodyE
    fe = mat("#ff6a1a", rough=0.4, emit="#ff4a00", estr=1.5)
    fe2 = mat("#ffd23a", rough=0.4, emit="#ffb000", estr=2.5)
    part("sphere", B, (0, 0, 0), (0.42, 0.32, 0.36), m=fe)
    part("sphere", B, (0.1, 0, -0.1), (0.28, 0.24, 0.24), m=fe2)
    part("sphere", B, (0.38, 0, 0.32), (0.26, 0.23, 0.24), m=fe)
    part("cone", B, (0.7, 0, 0.28), (0.08, 0.06, 0.14), rot=(0, 1.75, 0), m=mat("#5a2a10"))
    eyes(B, 0.3, 0.55, 0.14, 0.38, style="glow", glow="#ffffff", size=0.28)
    for i in range(3):
        horn(B, (0.32 - i * 0.1, 0, 0.58 - i * 0.02), 0.32 - i * 0.05, 0.05, ty=-0.5 - i * 0.2, m=fe2)
    for s in (-1, 1):
        r.wings.append((wing(B, s, (0, s * 0.26, 0.12), span=1.15, chord=0.4, feather=True, m=fe2 if s < 0 else fe), s))
    tl = empty("tail", B, (-0.4, 0, 0))
    for i in (-1, 0, 1):
        part("sphere", tl, (-0.35, i * 0.1, -0.05 - abs(i) * 0.05), (0.42, 0.06, 0.04), rot=(0, 0.25, i * 0.3), m=fe2)
    r.dangles.append((tl, 0.15))
    r.H = 1.85
    r.L = 2.5
    return r

def frost_giant():
    ice = mat("#bfe9ff", rough=0.08, emit="#5fc8ff", estr=1.2)
    r = Biped(leg=0.52, legR=0.19, legSep=0.27, torso=(0.56, 0.5, 0.72), headR=0.38, skin="#9fb8cc", cloth="#3a4f6a", arm=0.7,
              armR=0.17, bulk=1.12, foot="#2a3a50")
    hr = r.headR
    part("sphere", r.chest, (0.08, 0, 0.5), (0.44, 0.53, 0.4), m=mat("#6a8aa8", metal=0.6, rough=0.3))
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        part("sphere", r.sh[side], (0, s * 0.05, 0.06), (0.24, 0.24, 0.16), m=mat("#6a8aa8", metal=0.6, rough=0.3))
        for k in range(3):
            part("crystal", r.sh[side], (-0.05 + k * 0.08, s * 0.1, 0.22), (0.05, 0.05, 0.16 + k * 0.03), rot=(-s * 0.4, -0.2, 0), m=ice)
    part("sphere", r.head, (hr * 0.25, 0, -hr * 0.55), (hr * 0.7, hr * 0.8, hr * 0.55), m=mat("#e8f8ff"))
    for k in range(5):
        part("crystal", r.head, (-hr * 0.1 + (k - 2) * 0.02, (k - 2) * hr * 0.3, hr * 0.85), (0.05, 0.05, 0.18 - abs(k - 2) * 0.03), rot=((k - 2) * -0.35, -0.2, 0), m=ice)
    eyes(r.head, hr, hr * 0.82, hr * 0.38, hr * 0.2, style="glow", glow="#5ff5ff", size=0.22)
    sword(r.handE["R"], L=1.3, blade="#bfe9ff", guard="#6a8aa8", emit="#5fc8ff")
    return r

def chimera():
    r = Quad(body=(0.72, 0.4, 0.44), leg=0.42, legR=0.13, headR=0.4, headScale=(1.05, 1.0, 0.95), skin="#c08a3a", belly="#e8c27a",
             headOff=(0.82, 0, 0.36), tail=False, paw="#8a5a22")
    hr = r.headR
    mane = mat("#7a3a1a", rough=0.8)
    for i in range(10):
        a = i * 2 * math.pi / 10
        part("sphere", r.head, (-hr * 0.25, hr * 0.85 * math.cos(a), hr * 0.85 * math.sin(a)), (0.18, 0.16, 0.16), m=mane)
    part("sphere", r.head, (hr * 0.8, 0, -hr * 0.22), (hr * 0.4, hr * 0.48, hr * 0.32), m=mat("#e8c27a"))
    part("sphere", r.head, (hr * 1.15, 0, -hr * 0.05), 0.06, m=mat("#3a1a10"))
    for s in (-1, 1):
        he = empty("horn", r.head, (-hr * 0.1, s * hr * 0.45, hr * 0.75))
        he.rotation_euler = (-s * 0.3, -1.4, 0)
        part("torus", he, (0, 0, 0.12), (0.2, 0.2, 0.35), rot=(1.57, 0, 0), m=mat("#4a4038"))
        horn(r.head, (hr * 0.95, s * hr * 0.22, -hr * 0.45), 0.12, 0.03, ty=math.pi, c="#ffffff")
    eyes(r.head, hr, hr * 0.72, hr * 0.42, hr * 0.15, style="glow", glow="#ff6a2a", size=0.22)
    wings = []
    for s in (-1, 1):
        wings.append((wing(r.bodyE, s, (0.05, s * 0.28, 0.32), span=0.9, chord=0.38, feather=True, m=mat("#6a4a8a")), s))
    flap_wings(r, wings, amp=0.3, base=0.6, speed=1)
    seg = tail_chain(r.tailE, n=6, r0=0.08, step=0.15, c="#3a7a3a", curl=-0.3, m=mat("#3a7a3a", rough=0.4))
    sh = part("sphere", seg[-1], (-0.22, 0, 0), (0.14, 0.11, 0.1), m=mat("#3a7a3a", rough=0.4))
    part("sphere", seg[-1], (-0.3, -0.06, 0.05), 0.03, m=mat("#ffe04a", emit="#ffe04a", estr=4))
    part("sphere", seg[-1], (-0.3, 0.06, 0.05), 0.03, m=mat("#ffe04a", emit="#ffe04a", estr=4))
    sway_tail(r, seg, 0.22)
    r.H += 0.25
    r.L = 2.5
    return r

# ====================================================================== T12
def abyss_knight():
    arm = mat("#241a36", metal=0.8, rough=0.28)
    glow = mat("#b06aff", emit="#9a3aff", estr=6)
    r = Biped(leg=0.52, legR=0.16, torso=(0.5, 0.46, 0.68), headR=0.36, skin="#241a36", cloth="#241a36", arm=0.66, armR=0.14,
              bulk=1.08)
    hr = r.headR
    for ob in bpy.data.objects:
        if ob.type == "MESH":
            _set_obj_mat(ob, arm)
    part("cube", r.head, (hr * 0.86, 0, hr * 0.05), (0.035, hr * 0.65, 0.03), m=glow)
    part("cube", r.head, (hr * 0.86, 0, -hr * 0.1), (0.035, 0.03, hr * 0.35), m=glow)
    gold = mat("#e0b440", metal=0.9, rough=0.25)
    for k in range(5):
        part("cone4", r.head, (0, (k - 2) * hr * 0.32, hr * (0.95 - abs(k - 2) * 0.1)), (0.05, 0.05, 0.16 + (2 - abs(k - 2)) * 0.06), rot=((k - 2) * -0.3, 0, 0), m=gold)
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        part("sphere", r.sh[side], (0, s * 0.05, 0.06), (0.26, 0.24, 0.17), m=arm)
        for k in range(3):
            horn(r.sh[side], (-0.06 + k * 0.08, s * 0.1, 0.22), 0.2, 0.04, tx=-s * 0.6, m=glow)
    part("sphere", r.chest, (0.4, 0, 0.5), (0.06, 0.16, 0.16), m=glow)
    cape = empty("cape", r.chest, (-0.34, 0, 0.8))
    part("cube", cape, (-0.05, 0, -0.5), (0.03, 0.42, 0.58), rot=(0, 0.15, 0), m=mat("#3a0f5a"))
    w = spear(r.handE["R"], L=1.6, c="#1a1224", tip="#d090ff")
    part("cube", w, (0.0, 0, -1.4), (0.2, 0.025, 0.1), rot=(0, 0.6, 0), m=glow)
    def ep(anim, p, f):
        cape.rotation_euler.y = -0.15 - (0.25 if anim == "walk" else 0.05 * math.sin(p * 6.28))
    r.extra_pose = ep
    r.attackStyle = "thrust"
    return r

def elder_treant():
    bark = mat("#5a4030", rough=0.9)
    r = Biped(leg=0.5, legR=0.2, legSep=0.28, torso=(0.52, 0.5, 0.75), headR=0.36, skin="#5a4030", cloth="#5a4030", arm=0.72,
              armR=0.15, bulk=1.1, foot="#4a3020")
    hr = r.headR
    for ob in bpy.data.objects:
        if ob.type == "MESH":
            _set_obj_mat(ob, bark)
    for i, (x, y, z) in enumerate([(0.3, -0.2, 0.3), (0.34, 0.15, 0.6), (0.2, -0.3, 0.8)]):
        part("cube", r.chest, (x, y, z), (0.03, 0.03, 0.2), rot=(0.3 * i, 0.2, 0), m=mat("#3a2a1a"))
    moss = mat("#5a8a3a", rough=0.9)
    for i in range(6):
        part("sphere", r.chest, (0.1 * math.cos(i), 0.4 * math.sin(i * 1.7), 0.9 + 0.05 * i % 2), 0.14, m=moss)
    leaf = [mat("#3f8a3a", rough=0.7), mat("#5fae3f", rough=0.7), mat("#2f6f2f", rough=0.7)]
    rnd = random.Random(5)
    for i in range(14):
        a = rnd.uniform(0, 2 * math.pi)
        rr = rnd.uniform(0.15, 0.55)
        part("sphere", r.head, (rr * math.cos(a) - 0.1, rr * math.sin(a), hr * 0.9 + rnd.uniform(0, 0.4) + (0.55 - rr) * 0.5), rnd.uniform(0.2, 0.3), m=leaf[i % 3])
    for k in range(5):
        part("sphere", r.head, (-0.15 + 0.05 * k, (k - 2) * 0.12, hr * 1.2 + 0.3), 0.06, m=mat("#ff8aa8", emit="#ff6a90", estr=1))
    eyes(r.head, hr, hr * 0.88, hr * 0.38, hr * 0.15, style="glow", glow="#ffc84a", size=0.24)
    part("cube", r.head, (hr * 0.9, 0, -hr * 0.4), (0.03, hr * 0.4, 0.04), m=mat("#1a1008"))
    for side in ("R", "L"):
        for k in range(3):
            part("cone", r.handE[side], (0.05 + 0.05 * k, (k - 1) * 0.08, -0.12), (0.035, 0.035, 0.12), rot=(0, 2.6, 0), m=bark)
    r.H += 0.5
    return r

def nebula_seraph():
    r = Floater(hover=0.85)
    B = r.bodyE
    body = mat("#1a2060", rough=0.3, emit="#2a3aa0", estr=0.8)
    part("sphere", B, (0, 0, 0.3), (0.34, 0.32, 0.5), m=body)
    part("cone", B, (0, 0, -0.25), (0.32, 0.3, 0.45), rot=(math.pi, 0, 0), m=body)
    part("sphere", B, (0, 0, 0.95), 0.3, m=mat("#f4e9ff", emit="#c8b0ff", estr=1.2))
    eyes(B, 0.3, 0.26, 0.11, 0.97, style="glow", glow="#5a2aff", size=0.28)
    part("torus", B, (-0.05, 0, 1.35), (0.24, 0.24, 0.3), rot=(0, -0.3, 0), m=mat("#ffd84a", emit="#ffc020", estr=5))
    rnd = random.Random(9)
    star = mat("#ffffff", emit="#ffffff", estr=8)
    for i in range(14):
        a, z = rnd.uniform(0, 6.28), rnd.uniform(-0.5, 0.7)
        part("lowsphere", B, (0.33 * math.cos(a), 0.31 * math.sin(a), z), 0.025, m=star)
    wm = [mat("#d8c8ff", rough=0.4, emit="#a890ff", estr=1.2), mat("#ffffff", rough=0.4, emit="#c8b8ff", estr=0.8)]
    for s in (-1, 1):
        r.wings.append((wing(B, s, (-0.12, s * 0.22, 0.6), span=1.0, chord=0.42, m=wm[0], sweep=0.5), s))
        r.wings.append((wing(B, s, (-0.14, s * 0.2, 0.2), span=0.7, chord=0.32, m=wm[1], sweep=0.7), s))
    he = float_hand(r, "R", (0.3, -0.36, 0.45), r=0.08, m=mat("#f4e9ff"))
    sword(he, L=1.1, blade="#ffffff", guard="#ffd84a", emit="#c8b0ff")
    r.H = 2.25
    return r

# ====================================================================== T2 (v0.351 · 홉고블린 투사 교체)
def notched_sword(hand, L=1.0):
    """홉고블린의 이 빠진 철검 — 검은 쇠 날, 날 끝 쪽 톱니 홈, 가죽 손잡이."""
    w = empty("weapon", hand, (0.04, 0, 0))
    w.rotation_euler.y = -1.35
    iron = mat("#8d949c", rough=0.38, metal=0.85)
    part("cube", w, (0, 0, -0.05), (0.035, 0.2, 0.035), m=mat("#4a3a2a", metal=0.5, rough=0.5))
    part("cube", w, (0, 0, -L * 0.55), (0.025, 0.085, L * 0.48), m=iron)
    part("cube", w, (0.0, 0, -L * 0.55), (0.03, 0.02, L * 0.44), m=mat("#5c636b", rough=0.45, metal=0.8))
    for k, z in enumerate((0.42, 0.62, 0.8)):
        part("cone4", w, (0, 0.085, -L * z), (0.03, 0.035, 0.045), rot=(1.57, 0, 0.78), m=mat("#2a2420", rough=0.8))
    part("cyl", w, (0, 0, 0.08), (0.032, 0.032, 0.1), m=mat("#3b2416"))
    part("sphere", w, (0, 0, 0.19), 0.045, m=mat("#4a3a2a", metal=0.5, rough=0.5))
    return w

def slash_arc(parent, r=0.95, w=0.16, a0=-0.3, a1=2.2, c="#fff4d6"):
    """공격 순간에만 보이는 칼바람 궤적(초승달 띠)."""
    me = bpy.data.meshes.new("arc")
    bm = bmesh.new()
    n = 18
    verts = []
    for i in range(n + 1):
        t = i / n
        a = a0 + (a1 - a0) * t
        th = w * math.sin(math.pi * t)
        for rr in (r - th, r + th * 0.3):
            verts.append(bm.verts.new((rr * math.cos(a), 0, rr * math.sin(a))))
    for i in range(n):
        v = verts[i * 2:i * 2 + 4]
        bm.faces.new((v[0], v[1], v[3], v[2]))
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("arc", me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = parent
    me.materials.append(mat(c, emit=c, estr=4.0, alpha=0.85, name="slasharc"))
    sol = ob.modifiers.new("sol", "SOLIDIFY"); sol.thickness = 0.02
    return ob

def hobgoblin():
    skin = "#80492e"
    plate = mat("#34302e", metal=0.6, rough=0.42)
    leather = mat("#4a3426", rough=0.75)
    red = mat("#7c2620", rough=0.6)
    rivet = mat("#a7a09a", metal=0.85, rough=0.3)
    r = Biped(leg=0.5, legR=0.15, legSep=0.21, torso=(0.4, 0.38, 0.62), headR=0.38, headScale=(0.95, 0.9, 1.05),
              skin=skin, cloth="#34302e", arm=0.62, armR=0.12, foot="#3a2a1e", hand=skin, bulk=1.05)
    _set_obj_mat(r.torso, plate)
    hr = r.headR
    # 얼굴: 민머리 · 찌푸린 눈 · 매부리코 · 아래 엄니 · 수염
    eyes(r.head, hr, hr * 0.72, hr * 0.34, hr * 0.12, style="angry", size=0.2, color="#f3d27a", pupil="#1a1008")
    part("cone", r.head, (hr * 0.98, 0, -hr * 0.05), (0.07, 0.06, 0.12), rot=(0, 1.9, 0), m=mat(skin))
    part("sphere", r.head, (hr * 0.75, 0, -hr * 0.45), (hr * 0.32, hr * 0.5, hr * 0.22), m=mat("#9c5533"))
    for s in (-1, 1):
        horn(r.head, (hr * 0.88, s * hr * 0.24, -hr * 0.42), 0.1, 0.03, ty=-0.2, c="#efe3c4")
        # 길고 뾰족한 귀 (옆·뒤로)
        ee = empty("ear", r.head, (-hr * 0.05, s * hr * 0.9, hr * 0.15))
        ee.rotation_euler = (-s * 1.25, -0.55, 0)
        part("cone", ee, (0, 0, 0.17), (0.085, 0.04, 0.24), m=mat(skin))
        part("cone", ee, (0.012, 0, 0.15), (0.05, 0.02, 0.17), m=mat("#8f4a2c"))
    part("torus", r.head, (-hr * 0.05, -hr * 0.93, hr * 0.0), 0.05, rot=(1.57, 0, 0), m=rivet)
    part("sphere", r.head, (hr * 0.6, 0, -hr * 0.82), (hr * 0.16, hr * 0.14, hr * 0.12), m=mat("#2a1c14"))
    # 높은 깃 · 가슴판의 붉은 문장 · 리벳
    part("cyl", r.chest, (0.0, 0, r.torsoH * 0.95), (0.22, 0.24, 0.08), m=red)
    part("sphere", r.chest, (0.2, 0, r.torsoH * 0.55), (0.22, 0.3, 0.3), m=plate)
    part("cube", r.chest, (0.4, 0, r.torsoH * 0.5), (0.02, 0.09, 0.18), m=red)
    for z in (0.75, 0.55, 0.35):
        for s in (-1, 1):
            part("sphere", r.chest, (0.36, s * 0.2, r.torsoH * z), 0.025, m=rivet)
    # 허리띠 · 버클 · 가죽 앞치마(태바드) · 옆 판금 치마
    part("cyl", r.chest, (0, 0, 0.06), (0.42, 0.4, 0.07), m=leather)
    part("cube", r.chest, (0.41, 0, 0.06), (0.03, 0.09, 0.07), m=rivet)
    tab = empty("tabard", r.hips, (0.3, 0, 0.0))
    part("cube", tab, (0, 0, -0.2), (0.03, 0.15, 0.22), m=plate)
    part("cube", tab, (0.02, 0, -0.2), (0.02, 0.06, 0.17), m=red)
    for s in (-1, 1):
        part("cube", r.hips, (0.05, s * 0.3, -0.12), (0.22, 0.05, 0.16), rot=(s * 0.25, 0, 0), m=plate)
    # 어깨 판금(겹친 3장) · 팔뚝 가죽 보호대 · 무릎 보호대 · 정강이 장화
    for side, s in (("R", -1), ("L", 1)):
        for k in range(3):
            part("sphere", r.sh[side], (0, s * (0.04 + k * 0.035), 0.08 - k * 0.09), (0.2 - k * 0.02, 0.17, 0.09), m=plate if k != 1 else red)
        part("cyl", r.handE[side], (0, 0, 0.17), (0.13, 0.13, 0.13), m=leather)
        part("torus", r.handE[side], (0, 0, 0.12), (0.13, 0.13, 0.12), m=rivet)
        part("cube", r.hip[side], (0.16, 0, -r.leg * 0.5), (0.05, 0.12, 0.11), rot=(0, 0, 0.0), m=red)
        part("cyl", r.hip[side], (0.02, 0, -r.leg * 0.8), (0.17, 0.17, 0.12), m=leather)
    blade = notched_sword(r.handE["R"], L=1.0)
    # 공격 궤적(오른쪽 어깨 높이, 몸 앞쪽 평면)
    arcE = empty("arcE", r.root, (0.3, -0.35, r.leg + r.torsoH * 0.8))
    arcE.rotation_euler.z = math.radians(40)  # 궤적 면을 카메라 쪽으로 틀어 작은 화면에서도 보이게
    arc = slash_arc(arcE, r=1.45, w=0.2, a0=-0.75, a1=1.9)
    arc2 = slash_arc(arcE, r=1.25, w=0.1, a0=-0.6, a1=1.3, c="#ffc46b")
    r.attackStyle = "chop"

    def ep(anim, p, f):
        show = 0
        if anim == "attack":
            # 크게 들어 올렸다가 한 걸음 내디디며 내려찍기
            r.root.location.x = [0, -0.05, -0.08, 0.24, 0.18, 0.04][f]
            r.hip["R"].rotation_euler.y = [0, 0.1, 0.15, -0.55, -0.45, -0.1][f]
            r.hip["L"].rotation_euler.y = [0, -0.05, -0.1, 0.4, 0.3, 0.05][f]
            r.head.rotation_euler.y = [0, -0.12, -0.18, 0.2, 0.12, 0][f]
            show = f in (3, 4)
            arc.scale = (1, 1, 1) if f == 3 else (0.92, 1, 0.92)
            arc.rotation_euler.y = 0.0 if f == 3 else 0.45
            arc2.hide_render = f != 3
        else:
            arc2.hide_render = True
        arc.hide_render = not show
    r.extra_pose = ep
    r.H += 0.25
def feather_wing(e, side, loc, span=1.15, n=10, rise=0.35):
    """layered bird wing in the Y-Z plane: coverts (light brown) / secondaries (brown) / primaries (blue-gray)."""
    s = side
    we = empty("wing", e, loc)
    bone = mat("#4a3322", rough=0.7)
    cov = mat("#7a5a3c", rough=0.75)
    mid = mat("#4e3626", rough=0.7)
    prim = mat("#3d4c63", rough=0.55)
    tipc = mat("#2a2f3c", rough=0.55)
    part("sphere", we, (0, s * span * 0.5, rise * 0.5 + 0.04), (0.06, span * 0.52, 0.07), rot=(s * -math.atan2(rise, span), 0, 0), m=bone)
    for i in range(n):
        t = i / (n - 1)
        y, z = s * span * t, rise * t + 0.02
        L = 0.38 + 0.62 * t ** 1.2
        a = s * (0.05 + 0.75 * t ** 1.6)  # fan outward toward the tip
        for layer, (lf, wd, mm, dx) in enumerate([(1.0, 0.085, prim, -0.02), (0.68, 0.09, mid, 0.0), (0.36, 0.1, cov, 0.02)]):
            fe = empty("f", we, (dx, y, z))
            fe.rotation_euler = (a, -0.12, 0)
            ll = L * lf
            part("sphere", fe, (0, 0, -ll * 0.5), (0.018, wd, ll * 0.5), m=mm)
            if layer == 0:
                part("sphere", fe, (-0.004, 0, -ll * 0.86), (0.016, wd * 0.8, ll * 0.16), m=tipc)
    # wrist claw
    ce = empty("claw", we, (0.02, s * span * 0.42, rise * 0.42 + 0.08))
    ce.rotation_euler = (-s * 0.6, 0.3, 0)
    part("cone", ce, (0, 0, 0.06), (0.025, 0.025, 0.08), m=mat("#15110e", rough=0.3))
    return we

def harpy_chief():
    skin = "#c48f68"
    leather = mat("#5a3a24", rough=0.6)
    leather2 = mat("#3e2818", rough=0.65)
    gold = mat("#c9a24a", metal=0.85, rough=0.3)
    fur = mat("#d8cbb4", rough=0.95)
    plume = mat("#4e3626", rough=0.8)
    r = Biped(leg=0.66, legR=0.1, legSep=0.14, torso=(0.19, 0.16, 0.58), headR=0.25, headScale=(1.0, 0.9, 1.08),
              skin=skin, cloth=skin, arm=0.56, armR=0.07, neck=0.04, armSpread=0.38)
    hr = r.headR
    # legs: feathered thighs, yellow scaly shins, talons
    for side in ("R", "L"):
        hp = r.hip[side]
        for ob in list(hp.children):
            if ob.type == "MESH":
                ob.hide_render = True
        part("sphere", hp, (0, 0, -0.17), (0.095, 0.09, 0.2), m=plume)
        for k in range(4):
            part("sphere", hp, (0.02 - 0.03 * k, 0, -0.3 - 0.03 * k), (0.05, 0.08, 0.08), rot=(0, 0.3, 0), m=mat("#3d4c63", rough=0.6) if k % 2 else plume)
        part("sphere", hp, (0, 0, -0.45), (0.055, 0.055, 0.14), m=mat("#c8a640", rough=0.45))
        for k in range(4):
            part("torus", hp, (0, 0, -0.38 - k * 0.05), (0.055, 0.055, 0.1), m=mat("#a8862e", rough=0.5))
        ft = empty("foot", hp, (0.02, 0, -0.6))
        for k, ang in enumerate((-0.45, 0.0, 0.45)):
            te = empty("toe", ft, (0, 0, 0))
            te.rotation_euler.z = ang
            part("sphere", te, (0.1, 0, 0), (0.1, 0.03, 0.028), m=mat("#c8a640", rough=0.45))
            part("cone", te, (0.21, 0, -0.01), (0.022, 0.022, 0.05), rot=(0, 2.0, 0), m=mat("#15110e", rough=0.3))
        part("sphere", ft, (-0.07, 0, 0), (0.06, 0.025, 0.025), m=mat("#c8a640", rough=0.45))
        part("cone", ft, (-0.13, 0, -0.01), (0.02, 0.02, 0.045), rot=(0, -2.0, 0), m=mat("#15110e", rough=0.3))
    # torso: leather top, bare midriff, belt with gold buckle, tattered skirt
    part("sphere", r.chest, (0.03, 0, 0.4), (0.17, 0.2, 0.1), m=leather)
    part("sphere", r.chest, (0.07, 0, 0.33), (0.13, 0.17, 0.04), m=fur)
    part("torus", r.chest, (0, 0, 0.06), (0.18, 0.21, 0.3), m=leather2)
    part("cyl", r.chest, (0.19, 0, 0.06), (0.06, 0.06, 0.015), rot=(0, 1.57, 0), m=gold)
    sk = empty("skirt", r.chest, (0, 0, 0.0))
    part("cone", sk, (0, 0, -0.08), (0.21, 0.23, 0.12), rot=(math.pi, 0, 0), m=leather)
    for k in range(7):
        a = -1.4 + k * 0.47
        part("sphere", sk, (0.2 * math.cos(a) + 0.02, 0.21 * math.sin(a), -0.2), (0.04, 0.04, 0.1), m=leather2 if k % 2 else mat("#6b5a44"))
    part("sphere", sk, (0.21, 0, -0.2), (0.025, 0.08, 0.16), m=leather2)
    # bone necklace
    for k in range(5):
        a = -0.8 + k * 0.4
        horn(r.neck, (0.17 * math.cos(a) + 0.02, 0.17 * math.sin(a), -0.06), 0.07, 0.015, ty=math.pi, c="#efe3c4")
    # shoulders / bracers
    part("sphere", r.sh["R"], (0, -0.03, 0.03), (0.12, 0.11, 0.08), rot=(0.4, 0, 0), m=gold)
    part("sphere", r.sh["R"], (0, -0.03, -0.02), (0.11, 0.1, 0.06), rot=(0.4, 0, 0), m=leather)
    for side in ("R", "L"):
        part("cyl", r.sh[side], (0, 0, -0.42), (0.075, 0.075, 0.08), m=leather)
        part("torus", r.sh[side], (0, 0, -0.36), (0.075, 0.075, 0.15), m=gold)
        for k in range(3):
            part("cone", r.handE[side], (0.05, (k - 1) * 0.03, -0.07), (0.012, 0.012, 0.045), rot=(0, 2.8, 0), m=mat("#15110e", rough=0.3))
    # head: dark wild hair, pointed ears, amber eyes, feathers
    hair = mat("#1e1a1c", rough=0.6)
    part("sphere", r.head, (-0.1, 0, 0.1), (hr * 0.95, hr * 1.0, hr * 0.98), m=hair)
    for k in range(7):
        a = -1.6 + k * 0.53
        st = empty("strand", r.head, (-hr * 0.45, hr * 0.85 * math.sin(a), hr * 0.3))
        st.rotation_euler = (math.sin(a) * -0.3, 0.25, 0)
        part("sphere", st, (0, 0, -0.26), (0.06, 0.075, 0.32), m=hair)
    for k in range(4):
        horn(r.head, (hr * (0.55 - k * 0.15), (k - 1.5) * 0.06, hr * 0.95), 0.18, 0.05, ty=-0.9, m=hair)
    for s in (-1, 1):
        ee = empty("ear", r.head, (0, s * hr * 0.9, hr * 0.05))
        ee.rotation_euler = (-s * 1.2, -0.5, 0)
        part("cone", ee, (0, 0, 0.08), (0.035, 0.02, 0.11), m=mat(skin))
    fh = empty("feathers", r.head, (-hr * 0.1, -hr * 0.75, hr * 0.5))
    fh.rotation_euler = (0.5, -0.5, 0)
    for k in range(2):
        part("sphere", fh, (0, k * 0.03, 0.14 + k * 0.02), (0.02, 0.035, 0.16), m=mat("#e8dcc4") if k else plume)
    eyes(r.head, hr, hr * 0.86, hr * 0.32, hr * 0.06, style="angry", size=0.17, color="#e8a030", pupil="#2a1408")
    part("sphere", r.head, (hr * 0.95, 0, -hr * 0.42), (0.02, 0.07, 0.015), m=mat("#8a4a3a"))
    for s in (-1, 1):
        part("cube", r.head, (hr * 0.92, s * hr * 0.42, -hr * 0.1), (0.005, 0.02, 0.05), rot=(0.4 * s, 0, 0), m=mat("#3a2a2a"))
    # wings from upper back
    wings = []
    for s in (-1, 1):
        wings.append((feather_wing(r.chest, s, (-0.16, s * 0.1, 0.48), span=1.05, n=10, rise=0.4), s))
    def ep(anim, p, f):
        k = math.sin(p * 2 * math.pi * (2 if anim == "walk" else 1))
        if anim == "attack":
            k = [0, 0.8, 1, -0.8, -0.4, 0][f]
        elif anim == "hit":
            k = [-0.3, -0.6, -0.2][f]
        elif anim == "death":
            k = -0.6
        for we, s in wings:
            we.rotation_euler.x = s * (0.55 + 0.32 * k)
            we.rotation_euler.z = -s * 0.25
    r.extra_pose = ep
    r.attackStyle = "chop"
    r.H += 0.1
    r.L = 2.0
    return r

MONSTERS = {
    # key: (builder, tier, folder)
    "mushling": mushling, "dew_slime": dew_slime, "horn_rabbit": horn_rabbit,
    "bog_frog": bog_frog, "cave_bat": cave_bat, "stumpling": stumpling,
    "boar_brute": boar_brute, "horn_beetle": horn_beetle, "magma_slime": magma_slime,
    "dire_wolf": dire_wolf, "spore_shaman": spore_shaman, "crystal_golem": crystal_golem,
    "wraith_knight": wraith_knight, "lizard_guard": lizard_guard, "venom_spider": venom_spider,
    "bull_brute": bull_brute, "storm_raven": storm_raven, "frost_wisp": frost_wisp,
    "lava_golem": lava_golem, "gargoyle": gargoyle, "bog_toad_king": bog_toad_king,
    "black_knight": black_knight, "fire_wyvern": fire_wyvern, "abyss_jelly": abyss_jelly,
    "ancient_colossus": ancient_colossus, "hellhound": hellhound, "void_sorcerer": void_sorcerer,
    "storm_giant": storm_giant, "bone_drake": bone_drake, "iron_scorpion": iron_scorpion,
    "flame_phoenix": flame_phoenix, "frost_giant": frost_giant, "chimera": chimera,
    "hobgoblin": hobgoblin,
    "abyss_knight": abyss_knight, "elder_treant": elder_treant, "nebula_seraph": nebula_seraph, "harpy_chief": harpy_chief,
}
