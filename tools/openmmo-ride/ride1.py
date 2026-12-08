import json, base64, sys, io
from playwright.sync_api import sync_playwright
from PIL import Image

def run(jobs, out_prefix, cam=None, size=(400, 340)):
    cam = cam or {"y": 3.3, "d": 6.6, "look": 1.25, "fov": 30}
    res = {}
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = b.new_page(viewport={"width": size[0], "height": size[1]})
        logs = []
        pg.on("console", lambda m: logs.append(m.type + " " + m.text))
        pg.on("pageerror", lambda e: logs.append("PE " + str(e)))
        pg.goto(f"http://127.0.0.1:5199/ride-render.html?w={size[0]}&h={size[1]}")
        pg.wait_for_function("document.getElementById('status')?.textContent==='ready'", timeout=120000)
        for name, opts, shots in jobs:
            r = pg.evaluate("async (o)=>await window.__ride.setup(o)", opts)
            for key, yaw, speed, phase in shots:
                url = pg.evaluate("async (a)=>await window.__ride.shot(a[0],a[1],a[2],a[3])", [yaw, speed, phase, cam])
                img = Image.open(io.BytesIO(base64.b64decode(url.split(",")[1]))).convert("RGBA")
                res[(name, key)] = img
        b.close()
    return res, logs
