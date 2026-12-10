import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *
import monsters
# usage: run.py OUTROOT [only=idle_000-style frames: "preview"] key1 key2 ...
out_root = sys.argv[1]
mode = sys.argv[2]
keys = sys.argv[3:] or list(monsters.MONSTERS)
for k in keys:
    t = time.time()
    reset()
    r = monsters.MONSTERS[k]()
    d = os.path.join(out_root, k)
    setup_render(r, d, samples=16 if mode == "preview" else 28)
    if mode == "preview":
        sc = bpy.context.scene
        for name, f in (("idle", 0), ("walk", 1), ("attack", 2), ("attack", 3), ("death", 5)):
            r.pose(name, f / 6, f, 6)
            bpy.context.view_layer.update()
            sc.render.filepath = os.path.join(d, f"{name}_{f:03d}.png")
            bpy.ops.render.render(write_still=True)
    else:
        render_all(r, d)
    print("DONE", k, round(time.time() - t, 1), flush=True)
