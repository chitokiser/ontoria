import sys, os
from PIL import Image
# usage: sheet.py out.png dir1 [dir2...]  -> rows: dirs, cols: all frames present (or subset via env FR)
out = sys.argv[1]
dirs = sys.argv[2:]
fr = os.environ.get("FR")
W = 224
rows = []
for d in dirs:
    fs = sorted(f for f in os.listdir(d) if f.endswith(".png"))
    if fr:
        fs = [f for f in fs if f[:-4] in fr.split(",")]
    rows.append((d, fs))
cols = max(len(r[1]) for r in rows)
sc = float(os.environ.get("SC", "1"))
w = int(W * sc)
img = Image.new("RGBA", (w * cols, w * len(rows)), (88, 108, 78, 255))
for y, (d, fs) in enumerate(rows):
    for x, f in enumerate(fs):
        im = Image.open(os.path.join(d, f)).convert("RGBA").resize((w, w))
        img.alpha_composite(im, (x * w, y * w))
img.save(out)
