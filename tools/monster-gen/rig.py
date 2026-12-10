# Procedural chibi monster builder + renderer for ONETORIA My World (bpy)
# Each monster: idle 6 · walk 6 · attack 6 · hit 3 · death 6 frames, 224x224 PNG, 3/4 view facing right.
import math, os, sys
import bpy, bmesh
from mathutils import Vector, Euler, Matrix

ANIMS = [("idle", 6), ("walk", 6), ("attack", 6), ("hit", 3), ("death", 6)]
RES = 224

# ---------------------------------------------------------------- scene / meshes
_MESH = {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MESH.clear()
    _MAT.clear()

def base_mesh(kind):
    if kind in _MESH:
        return _MESH[kind]
    me = bpy.data.meshes.new(kind)
    bm = bmesh.new()
    if kind == "sphere":
        bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=1.0)
    elif kind == "lowsphere":
        bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=1.0)
    elif kind == "cube":
        bmesh.ops.create_cube(bm, size=2.0)
    elif kind == "cone":
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=14, radius1=1.0, radius2=0.0, depth=2.0)
    elif kind == "cone4":
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=4, radius1=1.0, radius2=0.0, depth=2.0)
    elif kind == "cyl":
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=14, radius1=1.0, radius2=1.0, depth=2.0)
    elif kind == "ico":
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    elif kind == "crystal":
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=1.0, radius2=0.0, depth=2.0)
    elif kind == "torus":
        bm.free()
        bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.22, major_segments=20, minor_segments=8)
        ob = bpy.context.active_object
        me = ob.data
        bpy.data.objects.remove(ob)
        _MESH[kind] = me
        return me
    bm.to_mesh(me)
    bm.free()
    smooth = kind in ("sphere", "cone", "cyl", "torus")
    for p in me.polygons:
        p.use_smooth = smooth
    _MESH[kind] = me
    return me

_MAT = {}

def mat(color, rough=0.62, emit=None, estr=3.0, metal=0.0, alpha=1.0, name=None):
    key = name or f"{color}-{rough}-{emit}-{estr}-{metal}-{alpha}"
    if key in _MAT:
        return _MAT[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    c = hexc(color)
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*hexc(emit), 1)
        b.inputs["Emission Strength"].default_value = estr
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            pass
    _MAT[key] = m
    return m

def hexc(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92) if v <= 0.04045 else (((v + 0.055) / 1.055) ** 2.4) for v in srgb)

def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.parent = parent
    e.location = loc
    e.rotation_mode = "XYZ"
    return e

def part(kind, parent, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), m=None, sub=1):
    if isinstance(scale, (int, float)):
        scale = (scale, scale, scale)
    ob = bpy.data.objects.new(kind, base_mesh(kind))
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = parent
    ob.location = loc
    ob.scale = scale
    ob.rotation_euler = rot
    if m is not None:
        _set_obj_mat(ob, m)
    if sub and kind in ("sphere", "torus"):
        md = ob.modifiers.new("sub", "SUBSURF")
        md.levels = sub
        md.render_levels = sub
    if kind == "cube":
        md = ob.modifiers.new("bev", "BEVEL")
        md.width = 0.22
        md.segments = 3
        md.limit_method = "NONE"
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob

def _set_obj_mat(ob, m):
    # mesh data is shared; force a material slot linked to the object
    if len(ob.data.materials) == 0:
        ob.data.materials.append(None)
    ob.material_slots[0].link = "OBJECT"
    ob.material_slots[0].material = m

# ---------------------------------------------------------------- common features
def eyes(head, r, x, y, z, style="cute", color="#ffffff", glow="#fff36b", size=0.22, pupil="#1a1420"):
    """two eyes on a head of radius-ish r. style cute|glow|angry"""
    out = []
    for s in (-1, 1):
        if style == "glow":
            out.append(part("sphere", head, (x, s * y, z), (size * r * 0.7, size * r, size * r * 1.1), m=mat(glow, emit=glow, estr=2.6)))
        else:
            out.append(part("sphere", head, (x, s * y, z), (size * r * 0.55, size * r, size * r * 1.15), m=mat(color, rough=0.3)))
            out.append(part("sphere", head, (x + size * r * 0.42, s * y, z - size * r * 0.1), (size * r * 0.25, size * r * 0.55, size * r * 0.7), m=mat(pupil, rough=0.2)))
            out.append(part("sphere", head, (x + size * r * 0.62, s * y - size * r * 0.15, z + size * r * 0.25), size * r * 0.16, m=mat("#ffffff", emit="#ffffff", estr=2)))
            if style == "angry":
                part("cube", head, (x + size * r * 0.2, s * y, z + size * r * 1.05), (size * r * 0.25, size * r * 1.1, size * r * 0.18), rot=(s * 0.35, 0, 0), m=mat(pupil))
    return out

# ---------------------------------------------------------------- rigs
class Rig:
    kind = "biped"
    def __init__(self):
        self.root = empty("root")
        self.H = 2.0
        self.state = {}
    def bounds_height(self):
        return self.H

def ease(t):
    return t * t * (3 - 2 * t)

def lerp(a, b, t):
    return a + (b - a) * t

def seq(vals, p):
    """sample a list of keyframe values at phase p in [0,1] (inclusive ends)."""
    n = len(vals) - 1
    f = min(n - 1e-6, max(0, p * n))
    i = int(f)
    return lerp(vals[i], vals[i + 1], ease(f - i))


class Biped(Rig):
    """Chibi biped. Faces +X. Near side (camera) is -Y. Right hand = near hand (-Y)."""
    kind = "biped"
    def __init__(self, leg=0.55, legR=0.17, legSep=0.22, torso=(0.42, 0.48, 0.6), headR=0.55, headScale=(1, 1, 0.95),
                 arm=0.6, armR=0.13, skin="#7bbf4a", cloth="#7a4a2a", foot=None, hand=None, neck=0.0, armSpread=0.12,
                 bulk=1.0):
        super().__init__()
        self.skin, self.cloth = skin, cloth
        tw, td, th = torso
        self.leg, self.torsoH = leg, th
        self.hips = empty("hips", self.root, (0, 0, leg))
        self.chest = empty("chest", self.hips, (0, 0, 0))
        self.torso = part("sphere", self.chest, (0, 0, th * 0.5), (td, tw, th * 0.55), m=mat(cloth))
        self.neck = empty("neck", self.chest, (0, 0, th * 0.95 + neck))
        self.head = empty("head", self.neck, (0, 0, headR * 0.85))
        hs = headScale
        self.headMesh = part("sphere", self.head, (0, 0, 0), (headR * hs[0], headR * hs[1], headR * hs[2]), m=mat(skin))
        self.headR = headR
        # arms
        self.sh = {}
        self.handE = {}
        for side, s in (("R", -1), ("L", 1)):
            sh = empty("sh" + side, self.chest, (0, s * (tw * 0.95), th * 0.78))
            sh.rotation_euler.x = -s * armSpread
            part("sphere", sh, (0, 0, -arm * 0.45), (armR * bulk, armR * bulk, arm * 0.55), m=mat(skin))
            he = empty("hand" + side, sh, (0, 0, -arm * 0.95))
            part("sphere", he, (0.02, 0, 0), armR * 1.35 * bulk, m=mat(hand or skin))
            self.sh[side] = sh
            self.handE[side] = he
        # legs
        self.hip = {}
        for side, s in (("R", -1), ("L", 1)):
            hp = empty("hip" + side, self.hips, (0, s * legSep, 0.05))
            part("sphere", hp, (0, 0, -leg * 0.45), (legR * bulk, legR * bulk, leg * 0.55), m=mat(skin if foot is None else cloth))
            part("sphere", hp, (legR * 0.6, 0, -leg + legR * 0.55), (legR * 1.55 * bulk, legR * 1.1 * bulk, legR * 0.75), m=mat(foot or skin))
            self.hip[side] = hp
        self.H = leg + th + headR * 1.8 + neck
        self.attackStyle = "chop"

    def pose(self, anim, p, f, n):
        R = self.root
        R.location = (0, 0, 0); R.rotation_euler = (0, 0, 0)
        self.hips.location = (0, 0, self.leg)
        self.chest.rotation_euler = (0, 0, 0)
        self.head.rotation_euler = (0, 0, 0)
        self.torso.scale.z = self.torsoH * 0.55
        for s in ("R", "L"):
            self.sh[s].rotation_euler.y = 0
            self.hip[s].rotation_euler.y = 0
        sh, hp = self.sh, self.hip
        tau = 2 * math.pi
        if anim == "idle":
            b = math.sin(p * tau)
            self.hips.location.z = self.leg - 0.015 + 0.015 * b
            self.chest.rotation_euler.y = 0.03 * b
            sh["R"].rotation_euler.y = -0.1 - 0.06 * b
            sh["L"].rotation_euler.y = 0.08 + 0.06 * b
            self.head.rotation_euler.y = -0.04 * b
            self.torso.scale.z = self.torsoH * 0.55 * (1 + 0.025 * b)
        elif anim == "walk":
            a = math.sin(p * tau)
            hp["R"].rotation_euler.y = -0.55 * a
            hp["L"].rotation_euler.y = 0.55 * a
            sh["R"].rotation_euler.y = 0.45 * a
            sh["L"].rotation_euler.y = -0.45 * a
            self.hips.location.z = self.leg + 0.05 * abs(math.cos(p * tau)) - 0.03
            self.chest.rotation_euler.y = 0.1
        elif anim == "attack":
            if self.attackStyle == "thrust":
                arm = [-20, -60, -80, 95, 85, 20][f]
                lean = [0, -0.12, -0.18, 0.3, 0.22, 0.05][f]
                dx = [0, -0.04, -0.06, 0.18, 0.12, 0.03][f]
            elif self.attackStyle == "cast":
                arm = [20, 80, 120, 100, 70, 25][f]
                lean = [0, -0.08, -0.14, 0.18, 0.12, 0.03][f]
                dx = [0, 0, -0.02, 0.06, 0.04, 0][f]
                sh["L"].rotation_euler.y = -math.radians([10, 60, 100, 90, 60, 15][f])
            else:  # chop
                arm = [30, 120, 165, 60, 35, 15][f]
                lean = [0, -0.12, -0.2, 0.3, 0.22, 0.05][f]
                dx = [0, -0.03, -0.06, 0.15, 0.1, 0.02][f]
            sh["R"].rotation_euler.y = -math.radians(arm)
            if self.attackStyle != "cast":
                sh["L"].rotation_euler.y = 0.3 + 0.4 * lean
            self.chest.rotation_euler.y = lean
            R.location.x = dx
            hp["R"].rotation_euler.y = -0.35 * max(0, lean) * 2
            hp["L"].rotation_euler.y = 0.3 * max(0, lean) * 2
        elif anim == "hit":
            k = [0.6, 1.0, 0.45][f]
            self.chest.rotation_euler.y = -0.35 * k
            self.head.rotation_euler.y = -0.25 * k
            R.location.x = -0.12 * k
            sh["R"].rotation_euler.y = -0.6 * k
            sh["L"].rotation_euler.y = -0.6 * k
        elif anim == "death":
            t = [0.0, 0.2, 0.45, 0.75, 0.95, 1.0][f]
            R.rotation_euler.y = -math.radians(84) * t
            R.location.x = 0.35 * self.H * t
            R.location.z = 0.12 * math.sin(t * math.pi)
            self.chest.rotation_euler.y = 0.15 * t
            sh["R"].rotation_euler.y = -math.radians(140) * t
            sh["L"].rotation_euler.y = -math.radians(110) * t
            hp["R"].rotation_euler.y = -0.6 * t
            hp["L"].rotation_euler.y = -0.2 * t
            self.head.rotation_euler.y = -0.3 * t
        if hasattr(self, "extra_pose"):
            self.extra_pose(anim, p, f)


class Quad(Rig):
    """Four (or more) legged creature along X. legs: list of (x, y) attach points."""
    kind = "quad"
    def __init__(self, body=(0.75, 0.42, 0.4), leg=0.42, legR=0.12, headR=0.38, headScale=(1.1, 0.95, 0.9), skin="#888888",
                 belly=None, legXY=None, headOff=(0.7, 0, 0.22), paw=None, tail=True, tailC=None, legColor=None):
        super().__init__()
        bx, by, bz = body
        self.leg = leg
        self.bodyE = empty("body", self.root, (0, 0, leg + bz * 0.6))
        self.bodyMesh = part("sphere", self.bodyE, (0, 0, 0), (bx, by, bz), m=mat(skin))
        if belly:
            part("sphere", self.bodyE, (0.05, 0, -bz * 0.28), (bx * 0.82, by * 0.85, bz * 0.72), m=mat(belly))
        self.neck = empty("neck", self.bodyE, (bx * 0.75, 0, bz * 0.25))
        self.head = empty("head", self.neck, (headOff[0] - bx * 0.75 + headR * 0.4, 0, headOff[2]))
        self.headMesh = part("sphere", self.head, (0, 0, 0), (headR * headScale[0], headR * headScale[1], headR * headScale[2]), m=mat(skin))
        self.headR = headR
        self.legs = []
        legXY = legXY or [(bx * 0.55, -by * 0.6), (bx * 0.55, by * 0.6), (-bx * 0.55, -by * 0.6), (-bx * 0.55, by * 0.6)]
        for i, (lx, ly) in enumerate(legXY):
            le = empty(f"leg{i}", self.bodyE, (lx, ly, -bz * 0.35))
            part("sphere", le, (0, 0, -leg * 0.5), (legR, legR, leg * 0.6), m=mat(legColor or skin))
            part("sphere", le, (legR * 0.5, 0, -leg - bz * 0.25 + legR * 0.5 + 0.02), (legR * 1.4, legR * 1.15, legR * 0.7), m=mat(paw or legColor or skin))
            self.legs.append(le)
        self.tailE = empty("tail", self.bodyE, (-bx * 0.92, 0, bz * 0.2))
        if tail:
            part("cone", self.tailE, (-0.22, 0, 0.08), (0.1, 0.1, 0.3), rot=(0, -1.9, 0), m=mat(tailC or skin))
        self.bz = bz
        self.splay = []
        self.H = leg + bz * 1.6 + headR + headOff[2]
        self.L = bx * 2 + headR * 2

    def pose(self, anim, p, f, n):
        R = self.root
        R.location = (0, 0, 0); R.rotation_euler = (0, 0, 0)
        B = self.bodyE
        B.location.z = self.leg + self.bz * 0.6
        B.location.x = 0
        B.rotation_euler = (0, 0, 0)
        self.neck.rotation_euler = (0, 0, 0)
        self.tailE.rotation_euler = (0, 0, 0)
        for le in self.legs:
            le.rotation_euler = (0, 0, 0)
        tau = 2 * math.pi
        if anim == "idle":
            b = math.sin(p * tau)
            B.location.z += 0.015 * b
            self.neck.rotation_euler.y = 0.05 * b
            self.tailE.rotation_euler.z = 0.3 * b
        elif anim == "walk":
            a = math.sin(p * tau)
            for i, le in enumerate(self.legs):
                ph = 1 if (i % 4 in (0, 3)) else -1
                if len(self.legs) > 4:
                    ph = 1 if (i % 2 == 0) ^ ((i // 2) % 2 == 1) else -1
                le.rotation_euler.y = 0.5 * a * ph
            B.location.z += 0.04 * abs(math.cos(p * tau))
            self.neck.rotation_euler.y = 0.08 * math.sin(p * tau * 2)
            self.tailE.rotation_euler.z = 0.4 * a
        elif anim == "attack":
            pitch = [0, -0.25, -0.35, 0.25, 0.15, 0.03][f]
            dx = [0, -0.06, -0.1, 0.28, 0.18, 0.04][f]
            neck = [0, -0.3, -0.45, 0.45, 0.25, 0.05][f]
            B.rotation_euler.y = pitch
            B.location.x = dx
            self.neck.rotation_euler.y = neck
            self.legs[0].rotation_euler.y = -0.8 * max(0, -pitch) * 2
            self.legs[1].rotation_euler.y = -0.6 * max(0, -pitch) * 2
            self.tailE.rotation_euler.y = -pitch
        elif anim == "hit":
            k = [0.6, 1.0, 0.45][f]
            B.rotation_euler.y = -0.2 * k
            B.location.x = -0.14 * k
            self.neck.rotation_euler.y = -0.3 * k
        elif anim == "death":
            t = [0.0, 0.2, 0.45, 0.75, 0.95, 1.0][f]
            R.rotation_euler.x = -math.radians(80) * t
            R.location.z = 0.1 * math.sin(t * math.pi)
            self.neck.rotation_euler.y = 0.4 * t
            for i, le in enumerate(self.legs):
                le.rotation_euler.y = (0.4 if i % 2 else -0.3) * t
        for i, le in enumerate(self.legs):
            le.rotation_euler.x = self.splay[i] if i < len(self.splay) else 0
        if hasattr(self, "extra_pose"):
            self.extra_pose(anim, p, f)


class Blob(Rig):
    kind = "blob"
    def __init__(self, r=0.7, skin="#5fd36b", alpha=1.0, emit=None, squash=0.8):
        super().__init__()
        self.r = r
        self.bodyE = empty("body", self.root, (0, 0, 0))
        self.inner = empty("inner", self.bodyE, (0, 0, r * squash))
        self.bodyMesh = part("sphere", self.inner, (0, 0, 0), (r * 1.05, r, r * squash), m=mat(skin, rough=0.15, emit=emit, estr=1.2, alpha=alpha))
        self.head = self.inner
        self.headR = r
        self.sq = squash
        self.H = r * 2 * squash + 0.2
        self.L = r * 2.4

    def pose(self, anim, p, f, n):
        R = self.root
        R.location = (0, 0, 0); R.rotation_euler = (0, 0, 0)
        B = self.bodyE
        B.scale = (1, 1, 1); B.location = (0, 0, 0); B.rotation_euler = (0, 0, 0)
        tau = 2 * math.pi
        if anim == "idle":
            b = math.sin(p * tau)
            B.scale = (1 + 0.04 * b, 1 + 0.04 * b, 1 - 0.06 * b)
        elif anim == "walk":
            h = abs(math.sin(p * math.pi * 2))
            sq = math.cos(p * tau * 2)
            B.location.z = 0.3 * self.r * h
            B.scale = (1 - 0.08 * sq, 1 - 0.08 * sq, 1 + 0.12 * sq)
            B.rotation_euler.y = 0.12 * math.sin(p * tau)
        elif anim == "attack":
            sx = [1, 1.15, 1.25, 0.8, 0.9, 1][f]
            sz = [1, 0.8, 0.7, 1.25, 1.1, 1][f]
            dx = [0, -0.05, -0.1, 0.35, 0.2, 0.05][f]
            dz = [0, 0, 0, 0.25, 0.1, 0][f]
            B.scale = (sz, sx, sx) if False else (1.0 / sz * 1.0, sx, sz)
            B.location.x = dx * self.r * 1.5
            B.location.z = dz * self.r
            B.rotation_euler.y = [0, -0.1, -0.15, 0.25, 0.1, 0][f]
        elif anim == "hit":
            k = [0.6, 1.0, 0.45][f]
            B.scale = (1 + 0.25 * k, 1 + 0.2 * k, 1 - 0.3 * k)
            B.location.x = -0.12 * k
        elif anim == "death":
            t = [0.0, 0.2, 0.45, 0.75, 0.95, 1.0][f]
            B.scale = (1 + 0.6 * t, 1 + 0.6 * t, max(0.12, 1 - 0.88 * t))
            B.location.z = 0.15 * math.sin(t * math.pi) * (1 - t)
        if hasattr(self, "extra_pose"):
            self.extra_pose(anim, p, f)


class Floater(Rig):
    kind = "floater"
    def __init__(self, hover=0.9, H=None):
        super().__init__()
        self.hover = hover
        self.bodyE = empty("body", self.root, (0, 0, hover))
        self.head = self.bodyE
        self.wings = []
        self.dangles = []
        self.handE = {}
        self.H = H or hover + 1.0
        self.L = 2.0

    def add_wing(self, side, loc, shape=(0.5, 0.05, 0.25), m=None, rotz=0.0, kind="sphere"):
        we = empty("wing", self.bodyE, loc)
        s = -1 if side == "R" else 1
        part(kind, we, (0, s * shape[0] * 0.9, 0.05), (shape[2], shape[0], shape[1]), rot=(0, 0, rotz), m=m)
        self.wings.append((we, s))
        return we

    def pose(self, anim, p, f, n):
        R = self.root
        R.location = (0, 0, 0); R.rotation_euler = (0, 0, 0)
        B = self.bodyE
        B.location = (0, 0, self.hover); B.rotation_euler = (0, 0, 0); B.scale = (1, 1, 1)
        tau = 2 * math.pi
        flap = 0.0
        if anim == "idle":
            B.location.z += 0.08 * math.sin(p * tau)
            flap = math.sin(p * tau * 2)
        elif anim == "walk":
            B.location.z += 0.1 * math.sin(p * tau * 2)
            B.rotation_euler.y = 0.18
            flap = math.sin(p * tau * 2)
        elif anim == "attack":
            B.location.x = [0, -0.1, -0.18, 0.4, 0.25, 0.05][f]
            B.location.z += [0, 0.12, 0.2, -0.1, -0.05, 0][f]
            B.rotation_euler.y = [0, -0.25, -0.35, 0.4, 0.2, 0.05][f]
            flap = [0, 1, 1, -1, -0.5, 0][f]
        elif anim == "hit":
            k = [0.6, 1.0, 0.45][f]
            B.location.x = -0.15 * k
            B.rotation_euler.y = -0.35 * k
            flap = -0.6 * k
        elif anim == "death":
            t = [0.0, 0.2, 0.45, 0.75, 0.95, 1.0][f]
            B.location.z = lerp(self.hover, self.groundZ(), t)
            B.rotation_euler.y = -math.radians(70) * t
            B.rotation_euler.x = 0.25 * t
            flap = lerp(0.5, -0.9, t)
        for we, s in self.wings:
            we.rotation_euler.x = s * (0.35 + 0.5 * flap)
        for i, (de, amp) in enumerate(self.dangles):
            de.rotation_euler.y = amp * math.sin(p * tau + i * 0.9) + (0.25 if anim == "walk" else 0)
        if hasattr(self, "extra_pose"):
            self.extra_pose(anim, p, f)

    def groundZ(self):
        return 0.35

# ---------------------------------------------------------------- weapons
def club(hand, L=0.75, c="#8a5a33", spikes=None):
    w = empty("weapon", hand, (0.05, 0, -0.02))
    w.rotation_euler.y = -1.3
    part("cyl", w, (0, 0, -L * 0.45), (0.05, 0.05, L * 0.45), m=mat(c))
    part("sphere", w, (0, 0, -L * 0.95), (0.14, 0.14, 0.22), m=mat(c))
    if spikes:
        for a in range(5):
            ang = a * 2 * math.pi / 5
            part("cone", w, (0.12 * math.cos(ang), 0.12 * math.sin(ang), -L * 0.95), (0.03, 0.03, 0.08), rot=(math.sin(ang) * -1.57, math.cos(ang) * 1.57, 0), m=mat(spikes, rough=0.3))
    return w

def spear(hand, L=1.3, c="#7a5531", tip="#c8d0d8"):
    w = empty("weapon", hand, (0.03, 0, 0))
    w.rotation_euler.y = -1.57
    part("cyl", w, (0, 0, -L * 0.3), (0.035, 0.035, L * 0.6), m=mat(c))
    part("cone4", w, (0, 0, -L * 0.95), (0.07, 0.03, 0.16), rot=(math.pi, 0, 0), m=mat(tip, rough=0.25, metal=0.8))
    return w

def axe(hand, L=0.85, c="#6b4528", blade="#b9c0c8"):
    w = empty("weapon", hand, (0.05, 0, 0))
    w.rotation_euler.y = -1.3
    part("cyl", w, (0, 0, -L * 0.45), (0.045, 0.045, L * 0.5), m=mat(c))
    part("cube", w, (0.13, 0, -L * 0.88), (0.16, 0.025, 0.16), m=mat(blade, rough=0.25, metal=0.8))
    return w

def sword(hand, L=0.9, blade="#d4dbe3", hilt="#3a2a1e", guard="#c9a23a", emit=None):
    w = empty("weapon", hand, (0.04, 0, 0))
    w.rotation_euler.y = -1.35
    part("cube", w, (0, 0, -0.05), (0.03, 0.18, 0.03), m=mat(guard, metal=0.7, rough=0.3))
    part("cube", w, (0, 0, -L * 0.55), (0.025, 0.07, L * 0.48), m=mat(blade, rough=0.2, metal=0.9, emit=emit, estr=2))
    part("cyl", w, (0, 0, 0.08), (0.03, 0.03, 0.09), m=mat(hilt))
    return w

def staff(hand, L=1.3, c="#4a3524", orb="#a86bff"):
    w = empty("weapon", hand, (0.0, 0, 0))
    w.rotation_euler.y = 0.0
    part("cyl", w, (0, 0, 0.15), (0.035, 0.035, L * 0.55), m=mat(c))
    part("sphere", w, (0, 0, 0.15 + L * 0.58), 0.12, m=mat(orb, emit=orb, estr=5))
    return w

def shield(hand, r=0.32, c="#6b4a2a", rim="#9aa3ad", boss="#c9a23a"):
    w = empty("shield", hand, (0.02, 0.1, 0.05))
    part("cyl", w, (0, 0, 0), (r, r, 0.04), rot=(1.57, 0, 0), m=mat(c))
    part("torus", w, (0, 0.01, 0), (r, r, r * 0.6), rot=(1.57, 0, 0), m=mat(rim, metal=0.7, rough=0.35))
    part("sphere", w, (0, 0.05, 0), (0.08, 0.05, 0.08), m=mat(boss, metal=0.8, rough=0.3))
    return w

# ---------------------------------------------------------------- render
def setup_render(rig, out_dir, samples=28, elev=22, azim=-38, fill=1.0):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.render.resolution_x = RES
    sc.render.resolution_y = RES
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    # world
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.62, 0.66, 0.72, 1)
    bg.inputs[1].default_value = 0.85
    # lights
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 3.2
    sun.angle = math.radians(8)
    so = bpy.data.objects.new("sun", sun)
    sc.collection.objects.link(so)
    so.rotation_euler = Euler((math.radians(18), math.radians(0), math.radians(-150)))
    rim = bpy.data.lights.new("rim", "SUN")
    rim.energy = 1.6
    ro = bpy.data.objects.new("rim", rim)
    sc.collection.objects.link(ro)
    ro.rotation_euler = Euler((math.radians(-55), math.radians(-20), math.radians(150)))
    # shadow catcher
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
    pl = bpy.context.active_object
    pl.is_shadow_catcher = True
    # camera
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    H = rig.H
    L = getattr(rig, "L", H)
    size = max(H * 1.45, L * 1.2) * fill
    cam.ortho_scale = size
    co = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(co)
    sc.camera = co
    e, a = math.radians(elev), math.radians(azim)
    d = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    # aim so that ground (z=0) maps ~13% above bottom edge
    tgt = Vector((0, 0, 0))
    co.location = tgt + d * 30
    look = (tgt - co.location).normalized()
    co.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
    # shift so ground at 12% from bottom: ground currently at center -> shift up by 0.38 * size (screen up)
    cam.shift_y = 0.33
    rig.cam = cam
    os.makedirs(out_dir, exist_ok=True)

def render_all(rig, out_dir, only=None):
    sc = bpy.context.scene
    for name, n in ANIMS:
        if only and name not in only:
            continue
        for f in range(n):
            p = f / n
            rig.pose(name, p, f, n)
            bpy.context.view_layer.update()
            sc.render.filepath = os.path.join(out_dir, f"{name}_{f:03d}.png")
            bpy.ops.render.render(write_still=True)
