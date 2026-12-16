// 🌊 마이 아일랜드 생동감 FX (v0.529)
//  - 섬 해안으로 밀려오는 파도 포말(두 줄 파도열 · 해안선을 따라 부드럽게 흐름) + 거품 방울
//  - 바다 물결 반짝임(글린트), 섬 위로 떠오르는 싱그러운 연두빛 꽃가루·반딧불, 바람에 날리는 야자잎
//  - 바다목장: 물 반짝임 + 물고기 점프 물보라 + 잔물결 링
//  - 화면에 보이는 캔버스(.mi-fx)만 그림 · 백버퍼 최대 1400px · 탭 숨김 시 정지

// 섬 그림(my_island.webp 1400×737) 바깥 해안선 160점 (그림 비율 좌표)
const COAST = [[0.5214,0.0041],[0.5219,0.0271],[0.5114,0.0421],[0.5003,0.0536],[0.4757,0.0665],[0.455,0.0728],[0.446,0.0611],[0.4506,0.0771],[0.4349,0.0841],[0.4197,0.0766],[0.4069,0.0773],[0.3951,0.0802],[0.3699,0.0706],[0.3453,0.0957],[0.3293,0.1158],[0.3143,0.1294],[0.2974,0.1664],[0.282,0.2105],[0.2772,0.1967],[0.2682,0.1805],[0.2474,0.1809],[0.2384,0.1872],[0.2318,0.1688],[0.2112,0.1737],[0.21,0.1927],[0.2046,0.2042],[0.2031,0.2289],[0.2121,0.2428],[0.2243,0.2457],[0.22,0.2779],[0.1928,0.2836],[0.1721,0.3069],[0.1464,0.2859],[0.1432,0.2775],[0.1342,0.2675],[0.1114,0.2783],[0.1057,0.3048],[0.1141,0.3179],[0.1251,0.3133],[0.1277,0.3525],[0.1357,0.3188],[0.1395,0.37],[0.1318,0.3739],[0.1096,0.3894],[0.0914,0.4286],[0.066,0.4478],[0.0381,0.4568],[0.0223,0.4925],[0.0352,0.5302],[0.045,0.5519],[0.0611,0.5704],[0.0568,0.5909],[0.0481,0.6255],[0.0719,0.6459],[0.0969,0.6418],[0.1048,0.6753],[0.1304,0.6893],[0.1579,0.7083],[0.184,0.73],[0.2074,0.7577],[0.2179,0.8085],[0.2113,0.8482],[0.2213,0.8725],[0.2364,0.897],[0.253,0.9199],[0.2786,0.9307],[0.3031,0.943],[0.3303,0.945],[0.3567,0.9512],[0.3847,0.9471],[0.4117,0.952],[0.4399,0.9579],[0.466,0.9607],[0.493,0.9509],[0.5161,0.9356],[0.5354,0.9308],[0.5625,0.9335],[0.5767,0.9417],[0.6053,0.9356],[0.6186,0.905],[0.6315,0.8736],[0.656,0.8462],[0.6842,0.8304],[0.7112,0.8323],[0.7335,0.8182],[0.7593,0.8277],[0.7836,0.8237],[0.807,0.8168],[0.8338,0.8182],[0.8599,0.8019],[0.8835,0.7843],[0.8907,0.7463],[0.8821,0.7071],[0.9036,0.7111],[0.9069,0.678],[0.89,0.6367],[0.8996,0.6018],[0.9241,0.5726],[0.9504,0.5612],[0.9596,0.536],[0.9744,0.5085],[0.9801,0.4765],[0.9671,0.4342],[0.9486,0.4034],[0.9252,0.3763],[0.8988,0.3541],[0.8786,0.3279],[0.8886,0.3202],[0.8812,0.2917],[0.8722,0.2834],[0.8558,0.2471],[0.8715,0.2389],[0.8587,0.2147],[0.8388,0.2062],[0.829,0.2225],[0.8278,0.2388],[0.8323,0.2487],[0.8114,0.2732],[0.805,0.2621],[0.7829,0.2584],[0.7824,0.2809],[0.7779,0.2342],[0.7856,0.2346],[0.7962,0.237],[0.7897,0.2027],[0.7856,0.1954],[0.7842,0.1696],[0.7642,0.1885],[0.7629,0.1999],[0.742,0.1967],[0.7178,0.1721],[0.6907,0.1656],[0.6666,0.1547],[0.6401,0.1628],[0.6331,0.147],[0.6214,0.1343],[0.6148,0.1306],[0.6002,0.128],[0.5891,0.152],[0.5795,0.1542],[0.5692,0.1436],[0.5729,0.1084],[0.5836,0.1043],[0.5857,0.0855],[0.5867,0.0714],[0.577,0.0653],[0.5667,0.0611],[0.5621,0.0733],[0.5547,0.0923],[0.5623,0.1099],[0.5657,0.1267],[0.5574,0.1108],[0.5464,0.097],[0.5374,0.1118],[0.5314,0.0756],[0.5393,0.0652],[0.538,0.0464],[0.5519,0.0512],[0.5525,0.0244],[0.5406,0.0097]];
const IMG_AR = 1400 / 737;
const PAD = 0.12;                 // 캔버스가 그림보다 사방 12% 더 큼
const SEA_FROM_Y = 0.40;          // 윗쪽(야자수 실루엣) 가장자리는 파도 제외

// 해안선 바깥 법선 (그림 픽셀 공간 기준)
const NORMALS = COAST.map((p, i) => {
  const a = COAST[(i + COAST.length - 1) % COAST.length], b = COAST[(i + 1) % COAST.length];
  const tx = (b[0] - a[0]) * IMG_AR, ty = b[1] - a[1];
  let nx = ty, ny = -tx;
  const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
  const ox = (p[0] - 0.5) * IMG_AR, oy = p[1] - 0.55;
  if (nx * ox + ny * oy < 0) { nx = -nx; ny = -ny; }
  return [nx / IMG_AR, ny]; // 다시 그림 비율 좌표로
});
const SEA_IDX = COAST.map((p, i) => i).filter((i) => COAST[i][1] > SEA_FROM_Y);

function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function makeIsleParticles() {
  const r = rand(7);
  const glints = Array.from({ length: 46 }, () => {
    // 해안선 바깥 바다 위 임의 지점
    const i = SEA_IDX[Math.floor(r() * SEA_IDX.length)], n = NORMALS[i], d = 0.02 + r() * 0.1;
    return { x: COAST[i][0] + n[0] * d + (r() - 0.5) * 0.04, y: COAST[i][1] + n[1] * d * 1.4, ph: r() * 6.28, sp: 1.2 + r() * 2.2, s: 0.6 + r() * 0.9 };
  });
  const motes = Array.from({ length: 34 }, () => ({ x: 0.14 + r() * 0.72, y: 0.25 + r() * 0.5, ph: r() * 6.28, sp: 0.4 + r() * 0.7, s: 0.6 + r() * 1.1, hue: 70 + r() * 50 }));
  const leaves = Array.from({ length: 7 }, () => ({ x0: 0.2 + r() * 0.6, y0: 0.08 + r() * 0.3, ph: r(), sp: 0.035 + r() * 0.04, rot: r() * 6.28, s: 0.7 + r() * 0.6 }));
  const bubbles = Array.from({ length: 150 }, () => ({ i: SEA_IDX[Math.floor(r() * SEA_IDX.length)], ph: r(), sp: 0.25 + r() * 0.45, d: r() * 0.018, s: 0.5 + r() * 0.9 }));
  return { glints, motes, leaves, bubbles };
}
function makeRanchParticles() {
  const r = rand(11);
  return {
    glints: Array.from({ length: 22 }, () => ({ x: 0.08 + r() * 0.84, y: 0.35 + r() * 0.58, ph: r() * 6.28, sp: 1.4 + r() * 2, s: 0.6 + r() * 0.8 })),
    jumps: Array.from({ length: 4 }, (_, k) => ({ x: [0.42, 0.5, 0.82, 0.27][k], y: [0.55, 0.47, 0.6, 0.68][k], period: 5 + r() * 4, off: r() * 9 })),
    rings: Array.from({ length: 5 }, () => ({ x: 0.15 + r() * 0.7, y: 0.45 + r() * 0.45, period: 3 + r() * 3, off: r() * 6 }))
  };
}
const ISLE_P = makeIsleParticles();
const RANCH_P = makeRanchParticles();

function star(g, x, y, R, a) {
  g.globalAlpha = a;
  g.beginPath();
  g.moveTo(x - R, y); g.lineTo(x + R, y); g.moveTo(x, y - R); g.lineTo(x, y + R);
  g.stroke();
  g.beginPath(); g.arc(x, y, R * 0.28, 0, 6.283); g.fill();
}

// 해안선 바깥으로 dist만큼 띄운 부드러운 곡선 경로 (keep(i)=false 구간은 끊김)
function drawCoastPath(g, X, Y, dist, keep, wobble = null) {
  g.beginPath();
  let open = false, prev = null;
  for (let k = 0; k < SEA_IDX.length; k++) {
    const i = SEA_IDX[k];
    const contiguous = k > 0 && SEA_IDX[k - 1] === i - 1;
    if (!keep(i)) { open = false; continue; }
    const d = dist + (wobble ? wobble(i) : 0);
    const n = NORMALS[i], p = COAST[i];
    const pt = [X(p[0] + n[0] * d), Y(p[1] + n[1] * d * IMG_AR)];
    if (!open || !contiguous) { g.moveTo(pt[0], pt[1]); open = true; }
    else g.quadraticCurveTo(prev[0], prev[1], (prev[0] + pt[0]) / 2, (prev[1] + pt[1]) / 2);
    prev = pt;
  }
}

function drawIsle(g, W, H, t) {
  const X = (fx) => ((fx + PAD) / (1 + 2 * PAD)) * W;
  const Y = (fy) => ((fy + PAD) / (1 + 2 * PAD)) * H;
  const unit = W / (1 + 2 * PAD) / 1400; // 그림 1px 당 캔버스 px
  g.lineCap = "round"; g.lineJoin = "round";

  // 1) 해안 가장자리 은은한 포말 띠 (부드럽게 번진 흰 물거품)
  g.strokeStyle = "#ffffff";
  g.shadowColor = "rgba(255,255,255,0.9)";
  g.shadowBlur = Math.max(2, 10 * unit);
  g.lineWidth = Math.max(1, 3 * unit);
  g.globalAlpha = 0.22 + 0.06 * Math.sin(t * 1.1);
  drawCoastPath(g, X, Y, 0.004, () => true);
  g.stroke();

  // 2) 밀려오는 파도: 해안선과 나란한 곡선 물결이 띄엄띄엄 다가와 부서짐 (두 파도열이 번갈아)
  for (let wave = 0; wave < 3; wave++) {
    const ph = (t * 0.12 + wave / 3) % 1;
    const dist = 0.004 + (1 - ph) * 0.05;
    const near = ph > 0.8 ? (1 - ph) / 0.2 : 1;
    const alpha = Math.min(1, ph * 2.5) * near * 0.5;
    if (alpha < 0.03) continue;
    const cycle = Math.floor(t * 0.12 + wave / 3); // 파도마다 끊기는 위치가 달라짐
    g.globalAlpha = alpha;
    g.lineWidth = Math.max(1, (1.5 + 4.5 * ph) * unit);
    g.shadowBlur = Math.max(2, (4 + 8 * ph) * unit);
    drawCoastPath(g, X, Y, dist, (i) => Math.sin(i * 0.23 + cycle * 2.7 + wave * 1.3) + Math.sin(i * 0.57 + cycle) * 0.6 > -0.35, (i) => Math.sin(i * 0.31 + cycle * 1.9) * 0.008);
    g.stroke();
  }
  g.shadowBlur = 0;

  // 3) 거품 방울 (해안에서 바깥으로 흩어짐)
  g.fillStyle = "#ffffff";
  for (const b of ISLE_P.bubbles) {
    const ph = (t * b.sp + b.ph) % 1, n = NORMALS[b.i], p = COAST[b.i], d = b.d + ph * 0.02;
    g.globalAlpha = (1 - ph) * 0.55;
    g.beginPath(); g.arc(X(p[0] + n[0] * d), Y(p[1] + n[1] * d * IMG_AR), Math.max(0.7, b.s * 2.4 * unit), 0, 6.283); g.fill();
  }

  // 4) 물결 반짝임
  g.strokeStyle = "#ffffff"; g.fillStyle = "#ffffff"; g.lineWidth = Math.max(0.8, 1.6 * unit);
  for (const s of ISLE_P.glints) {
    const a = Math.max(0, Math.sin(t * s.sp + s.ph)) ** 6;
    if (a < 0.05) continue;
    star(g, X(s.x), Y(s.y), Math.max(2, 9 * unit * s.s), a * 0.9);
  }

  // 5) 싱그러운 연두빛 꽃가루·반딧불 (섬 위에서 천천히 떠오름)
  for (const m of ISLE_P.motes) {
    const ph = (t * m.sp * 0.12 + m.ph / 6.28) % 1;
    const x = X(m.x + Math.sin(t * 0.7 + m.ph) * 0.015), y = Y(m.y - ph * 0.18);
    const a = Math.sin(ph * Math.PI) * (0.55 + 0.45 * Math.sin(t * 3 + m.ph));
    const R = Math.max(1.6, 6 * unit * m.s);
    const grd = g.createRadialGradient(x, y, 0, x, y, R * 3);
    grd.addColorStop(0, `hsla(${m.hue},95%,75%,1)`); grd.addColorStop(1, `hsla(${m.hue},95%,60%,0)`);
    g.globalAlpha = Math.max(0, a) * 0.85; g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, R * 3, 0, 6.283); g.fill();
  }

  // 6) 바람에 날리는 야자잎
  for (const l of ISLE_P.leaves) {
    const ph = (t * l.sp + l.ph) % 1;
    const x = X(l.x0 + ph * 0.35), y = Y(l.y0 + ph * 0.35 + Math.sin(ph * 12 + l.rot) * 0.02);
    const a = Math.sin(ph * Math.PI) * 0.9;
    g.save(); g.translate(x, y); g.rotate(l.rot + t * 2.2 * (l.s > 1 ? 1 : -1));
    g.globalAlpha = a; g.fillStyle = "#65a30d";
    const R = Math.max(2, 9 * unit * l.s);
    g.beginPath(); g.ellipse(0, 0, R, R * 0.38, 0, 0, 6.283); g.fill();
    g.strokeStyle = "#bef264"; g.lineWidth = Math.max(0.6, R * 0.12); g.globalAlpha = a * 0.8;
    g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.stroke();
    g.restore();
  }
  g.globalAlpha = 1;
}

function drawRanch(g, W, H, t) {
  const unit = W / 1100;
  g.lineCap = "round";
  // 잔물결 링
  g.strokeStyle = "#e0f2fe";
  for (const r of RANCH_P.rings) {
    const ph = ((t + r.off) % r.period) / r.period;
    g.globalAlpha = (1 - ph) * 0.55; g.lineWidth = Math.max(0.8, 2 * unit);
    g.beginPath(); g.ellipse(r.x * W, r.y * H, (6 + 40 * ph) * unit, (3 + 18 * ph) * unit, 0, 0, 6.283); g.stroke();
  }
  // 반짝임
  g.strokeStyle = "#ffffff"; g.fillStyle = "#ffffff"; g.lineWidth = Math.max(0.8, 1.6 * unit);
  for (const s of RANCH_P.glints) {
    const a = Math.max(0, Math.sin(t * s.sp + s.ph)) ** 6;
    if (a < 0.05) continue;
    star(g, s.x * W, s.y * H, Math.max(2, 9 * unit * s.s), a * 0.9);
  }
  // 물고기 점프 + 물보라
  for (const j of RANCH_P.jumps) {
    const ph = ((t + j.off) % j.period) / j.period;
    if (ph > 0.16) continue;
    const q = ph / 0.16, x = j.x * W + (q - 0.5) * 40 * unit, y = j.y * H - Math.sin(q * Math.PI) * 34 * unit;
    g.save(); g.translate(x, y); g.rotate((q - 0.5) * 1.8);
    g.globalAlpha = 1; g.fillStyle = "#cbd5e1";
    g.beginPath(); g.ellipse(0, 0, 11 * unit, 4.2 * unit, 0, 0, 6.283); g.fill();
    g.beginPath(); g.moveTo(-10 * unit, 0); g.lineTo(-17 * unit, -5 * unit); g.lineTo(-17 * unit, 5 * unit); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = "#ffffff";
    for (let k = 0; k < 6; k++) {
      const ang = Math.PI * (0.15 + 0.7 * k / 5), rr = (6 + 22 * q) * unit;
      g.globalAlpha = (1 - q) * 0.85;
      g.beginPath(); g.arc(j.x * W + Math.cos(ang) * rr * (k % 2 ? 1 : -1), j.y * H - Math.sin(ang) * rr * 0.6, Math.max(0.8, 2.2 * unit), 0, 6.283); g.fill();
    }
  }
  g.globalAlpha = 1;
}

let running = false;
export function startIslandFx() {
  if (running) return;
  running = true;
  let last = 0;
  const loop = (ts) => {
    requestAnimationFrame(loop);
    if (document.hidden || ts - last < 33) return; // 약 30fps
    last = ts;
    const t = ts / 1000;
    const vw = window.innerWidth, vh = window.innerHeight;
    document.querySelectorAll("canvas.mi-fx").forEach((cv) => {
      const rc = cv.getBoundingClientRect();
      if (rc.width < 60 || rc.right < 0 || rc.bottom < 0 || rc.left > vw || rc.top > vh) return;
      const bw = Math.round(Math.min(1400, rc.width)), bh = Math.round(bw * rc.height / rc.width);
      if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
      const g = cv.getContext("2d");
      g.clearRect(0, 0, bw, bh);
      if (cv.dataset.kind === "ranch") drawRanch(g, bw, bh, t); else drawIsle(g, bw, bh, t);
    });
  };
  requestAnimationFrame(loop);
}
