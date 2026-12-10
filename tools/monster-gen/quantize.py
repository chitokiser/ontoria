import os, sys
from PIL import Image
# usage: quantize.py SRC_ROOT DST_ROOT  — RGBA PNG -> 256색 팔레트 PNG(투명 유지), 기존 q3d 스프라이트와 같은 형식
src, dst = sys.argv[1], sys.argv[2]
for key in sorted(os.listdir(src)):
    d = os.path.join(src, key)
    if not os.path.isdir(d):
        continue
    os.makedirs(os.path.join(dst, key), exist_ok=True)
    for f in sorted(os.listdir(d)):
        if not f.endswith(".png"):
            continue
        im = Image.open(os.path.join(d, f)).convert("RGBA")
        q = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        q.save(os.path.join(dst, key, f), optimize=True)
    print("ok", key)
