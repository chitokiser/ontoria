// ============================================================================
// ONETORIA MyWorld — Dragon's Lair Extra 6 Classic Logic Puzzles
// 1. HASHI_BRIDGES (하시: 용암 징검다리 연결)
// 2. FLOW_FREE (넘버링크: 화염 마력관 연결)
// 3. KAKURO_CROSS (카쿠로: 용의 비늘 천칭 합산)
// 4. KENKEN_RUNE (켄켄: 연금술 룬 구역 스도쿠)
// 5. SKYSCRAPER_TOWER (스카이스크래퍼: 용의 둥지 첨탑 시야)
// 6. UNBLOCK_RUSH (러시아워: 용의 알 탈출 통로 열기 + 실시간 BFS 최단경로 힌트)
// ============================================================================

export const EXTRA_PUZZLE_IDS = [
  "HASHI_BRIDGES",
  "FLOW_FREE",
  "KAKURO_CROSS",
  "KENKEN_RUNE",
  "SKYSCRAPER_TOWER",
  "UNBLOCK_RUSH"
];

export const EXTRA_PUZZLE_TITLES = {
  HASHI_BRIDGES:    "용암 징검다리 연결 (하시)",
  FLOW_FREE:        "화염 마력관 연결 (파이프)",
  KAKURO_CROSS:     "용의 비늘 천칭 합산 (카쿠로)",
  KENKEN_RUNE:      "연금술 룬 구역 스도쿠 (켄켄)",
  SKYSCRAPER_TOWER: "용의 둥지 첨탑 시야 (스카이스크래퍼)",
  UNBLOCK_RUSH:     "용의 알 탈출 통로 열기 (슬라이딩)"
};

const SPRITE_BASE = "../assets/images/monsters/dragon/sprites/";
const EGG_COLORS = [
  { id: 1, name: "보라", color: "#a855f7", img: `${SPRITE_BASE}egg_purple.png` },
  { id: 2, name: "남색", color: "#6366f1", img: `${SPRITE_BASE}egg_indigo.png` },
  { id: 3, name: "파랑", color: "#38bdf8", img: `${SPRITE_BASE}egg_blue.png` },
  { id: 4, name: "초록", color: "#22c55e", img: `${SPRITE_BASE}egg_green.png` },
  { id: 5, name: "노랑", color: "#eab308", img: `${SPRITE_BASE}egg_yellow.png` },
  { id: 6, name: "주황", color: "#f97316", img: `${SPRITE_BASE}egg_orange.png` },
  { id: 7, name: "빨강", color: "#ef4444", img: `${SPRITE_BASE}egg_red.png` }
];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function shuffle(arr) { return [...arr].sort(() => Math.random() - 0.5); }

// 4x4 랜덤 라틴 방진 생성 (1..4)
function genLatin4() {
  const base = [
    [1, 2, 3, 4],
    [2, 1, 4, 3],
    [3, 4, 1, 2],
    [4, 3, 2, 1]
  ];
  const rOrd = shuffle([0, 1, 2, 3]);
  const cOrd = shuffle([0, 1, 2, 3]);
  const sym = shuffle([1, 2, 3, 4]);
  return rOrd.map((r) => cOrd.map((c) => sym[base[r][c] - 1]));
}

// 시야(Skyscrapers) 보이는 개수 계산
function countVisible(line) {
  let max = 0, vis = 0;
  for (const h of line) { if (h > max) { max = h; vis++; } }
  return vis;
}

// 검증된 5x5 Flow Free 전체 칸 채움 패턴 (4쌍, 모든 25칸 사용, 겹침 없음!)
const FLOW_TEMPLATES = [
  // 각 숫자 1..4가 연속 경로를 이룸, endpoints는 경로의 양 끝
  {
    paths: {
      1: [[0,0],[0,1],[0,2],[1,2],[2,2]],
      2: [[1,0],[2,0],[3,0],[4,0],[4,1],[3,1],[2,1],[1,1]],
      3: [[0,3],[0,4],[1,4],[1,3],[2,3],[2,4]],
      4: [[3,2],[4,2],[4,3],[3,3],[3,4],[4,4]]
    }
  },
  {
    paths: {
      1: [[0,0],[1,0],[2,0],[2,1],[1,1],[0,1]],
      2: [[0,2],[0,3],[0,4],[1,4],[1,3],[1,2]],
      3: [[3,0],[4,0],[4,1],[3,1],[3,2],[2,2],[2,3],[3,3]],
      4: [[4,2],[4,3],[4,4],[3,4],[2,4]]
    }
  },
  {
    paths: {
      1: [[0,0],[0,1],[1,1],[1,0],[2,0],[3,0]],
      2: [[0,2],[1,2],[2,2],[2,1],[3,1],[4,1],[4,0]],
      3: [[0,3],[0,4],[1,4],[1,3],[2,3],[2,4]],
      4: [[3,2],[4,2],[4,3],[3,3],[3,4],[4,4]]
    }
  }
];

// 검증된 Hashi(다리 잇기) 5x5 퍼즐 3종 (교차 없음, 모든 섬 1개 컴포넌트로 연결)
const HASHI_TEMPLATES = [
  {
    islands: [
      { id: 0, r: 0, c: 0 }, { id: 1, r: 0, c: 2 }, { id: 2, r: 0, c: 4 },
      { id: 3, r: 2, c: 0 }, { id: 4, r: 2, c: 2 }, { id: 5, r: 2, c: 4 },
      { id: 6, r: 4, c: 1 }, { id: 7, r: 4, c: 4 }
    ],
    // [a, b, count (1 or 2)]
    edges: [[0,1,2],[1,2,1],[0,3,1],[1,4,2],[2,5,2],[3,4,1],[4,5,1],[5,7,1],[6,7,2]]
  },
  {
    islands: [
      { id: 0, r: 0, c: 0 }, { id: 1, r: 0, c: 3 },
      { id: 2, r: 2, c: 0 }, { id: 3, r: 2, c: 2 }, { id: 4, r: 2, c: 4 },
      { id: 5, r: 4, c: 0 }, { id: 6, r: 4, c: 2 }, { id: 7, r: 4, c: 4 }
    ],
    edges: [[0,1,2],[0,2,1],[2,3,2],[3,4,1],[2,5,1],[5,6,2],[3,6,1],[4,7,2],[6,7,1]]
  },
  {
    islands: [
      { id: 0, r: 0, c: 1 }, { id: 1, r: 0, c: 4 },
      { id: 2, r: 2, c: 1 }, { id: 3, r: 2, c: 3 }, { id: 4, r: 2, c: 4 },
      { id: 5, r: 4, c: 0 }, { id: 6, r: 4, c: 3 }
    ],
    edges: [[0,1,1],[0,2,2],[1,4,2],[2,3,1],[3,4,1],[3,6,2],[5,6,2]]
  }
];

// 검증된 Unblock Me (6x6 슬라이딩 블록) 스테이지 3종 — 빨간 알(id:0, row:2, len:2, dir:'h')을 col=4까지 탈출!
const UNBLOCK_TEMPLATES = [
  {
    blocks: [
      { id: 0, r: 2, c: 1, len: 2, dir: "h", isTarget: true },
      { id: 1, r: 1, c: 3, len: 3, dir: "v" },
      { id: 2, r: 0, c: 2, len: 2, dir: "h" },
      { id: 3, r: 4, c: 2, len: 2, dir: "h" },
      { id: 4, r: 1, c: 5, len: 3, dir: "v" },
      { id: 5, r: 5, c: 0, len: 2, dir: "h" },
      { id: 6, r: 0, c: 0, len: 2, dir: "v" }
    ]
  },
  {
    blocks: [
      { id: 0, r: 2, c: 0, len: 2, dir: "h", isTarget: true },
      { id: 1, r: 1, c: 2, len: 2, dir: "v" },
      { id: 2, r: 3, c: 1, len: 3, dir: "h" },
      { id: 3, r: 1, c: 4, len: 2, dir: "v" },
      { id: 4, r: 0, c: 3, len: 2, dir: "h" },
      { id: 5, r: 5, c: 3, len: 2, dir: "h" },
      { id: 6, r: 4, c: 0, len: 2, dir: "v" }
    ]
  },
  {
    blocks: [
      { id: 0, r: 2, c: 1, len: 2, dir: "h", isTarget: true },
      { id: 1, r: 1, c: 3, len: 2, dir: "v" },
      { id: 2, r: 0, c: 3, len: 3, dir: "h" },
      { id: 3, r: 3, c: 2, len: 3, dir: "h" },
      { id: 4, r: 0, c: 0, len: 3, dir: "v" },
      { id: 5, r: 1, c: 5, len: 3, dir: "v" },
      { id: 6, r: 4, c: 4, len: 2, dir: "v" }
    ]
  }
];

// 실시간 BFS 최단경로 솔버 (Unblock Me 힌트 & 검증용)
export function solveUnblockBfs(blocks) {
  const keyOf = (bs) => bs.map((b) => (b.dir === "h" ? b.c : b.r)).join(",");
  const startKey = keyOf(blocks);
  const visited = new Set([startKey]);
  const q = [{ bs: blocks.map((b) => ({ ...b })), moves: [] }];
  let guard = 0;
  while (q.length && guard++ < 4000) {
    const { bs, moves } = q.shift();
    if (bs[0].c === 4) return moves;
    const grid = Array.from({ length: 6 }, () => Array(6).fill(-1));
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      for (let k = 0; k < b.len; k++) {
        grid[b.dir === "v" ? b.r + k : b.r][b.dir === "h" ? b.c + k : b.c] = i;
      }
    }
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      for (const delta of [-1, 1]) {
        const nr = b.dir === "v" ? b.r + delta : b.r;
        const nc = b.dir === "h" ? b.c + delta : b.c;
        if (nr < 0 || nc < 0 || (b.dir === "v" && nr + b.len > 6) || (b.dir === "h" && nc + b.len > 6)) continue;
        const checkR = b.dir === "v" ? (delta > 0 ? b.r + b.len : nr) : b.r;
        const checkC = b.dir === "h" ? (delta > 0 ? b.c + b.len : nc) : b.c;
        if (grid[checkR][checkC] !== -1) continue;
        const nextBs = bs.map((x, idx) => (idx === i ? { ...x, r: nr, c: nc } : x));
        const k = keyOf(nextBs);
        if (!visited.has(k)) {
          visited.add(k);
          const arrow = b.dir === "h" ? (delta > 0 ? "→" : "←") : (delta > 0 ? "↓" : "↑");
          q.push({ bs: nextBs, moves: [...moves, { id: b.id, arrow, isTarget: Boolean(b.isTarget) }] });
        }
      }
    }
  }
  return null;
}

// ---------- 1. Extra 6 Puzzle Instance Generator ----------
export function generateExtraPuzzleInstance(puzzleId, floor, zone, seed) {
  if (puzzleId === "HASHI_BRIDGES") {
    const tpl = pick(HASHI_TEMPLATES);
    const degrees = {};
    tpl.islands.forEach((isl) => { degrees[isl.id] = 0; });
    tpl.edges.forEach(([a, b, cnt]) => { degrees[a] += cnt; degrees[b] += cnt; });
    const islands = tpl.islands.map((isl) => ({ ...isl, need: degrees[isl.id] }));
    return {
      floor, zone, puzzleId, seed,
      title: EXTRA_PUZZLE_TITLES[puzzleId],
      data: { islands, solutionEdges: tpl.edges },
      hints: {
        tier1: `확정 돌다리 1개 자동 건설 완료!`,
        tier2: `확정 돌다리 2개 자동 건설 완료!`,
        tier3: `확정 돌다리 3개 자동 건설 완료!`
      }
    };
  }

  if (puzzleId === "FLOW_FREE") {
    const tpl = pick(FLOW_TEMPLATES);
    const rot = Math.floor(Math.random() * 4);
    const rotPt = ([r, c]) => {
      let nr = r, nc = c;
      for (let i = 0; i < rot; i++) { const t = nr; nr = nc; nc = 4 - t; }
      return [nr, nc];
    };
    const paths = {};
    const endpoints = {};
    for (const k of [1, 2, 3, 4]) {
      const rp = tpl.paths[k].map(rotPt);
      paths[k] = rp;
      endpoints[k] = [rp[0], rp[rp.length - 1]];
    }
    return {
      floor, zone, puzzleId, seed,
      title: EXTRA_PUZZLE_TITLES[puzzleId],
      data: { paths, endpoints },
      hints: {
        tier1: `1번(보라) 마력관 정답 경로 자동 연결 완료!`,
        tier2: `1~2번(보라·파랑) 마력관 정답 경로 자동 연결 완료!`,
        tier3: `1~3번(보라·파랑·초록) 마력관 정답 경로 자동 연결 완료!`
      }
    };
  }

  if (puzzleId === "KAKURO_CROSS") {
    // 3x3 비대칭 카쿠로 정답 보드 (행·열 모두 1..7 중복 없음 + 가로/세로 합계가 다양함)
    const p = shuffle([1, 2, 3, 4, 5, 6, 7]);
    const g = [
      [p[0], p[1], p[2]],
      [p[3], p[4], p[5]],
      [p[6], p[2], p[0]]
    ];
    // 각 행(0,1,2 / 3,4,5 / 6,2,0) 및 각 열(0,3,6 / 1,4,2 / 2,5,0) 모두 중복 0건 보장!
    const rowSums = g.map((r) => r.reduce((a, b) => a + b, 0));
    const colSums = [0, 1, 2].map((c) => g[0][c] + g[1][c] + g[2][c]);
    const revealOrder = shuffle([[0,0],[1,1],[2,2],[0,2],[2,0]]);
    return {
      floor, zone, puzzleId, seed,
      title: EXTRA_PUZZLE_TITLES[puzzleId],
      data: { solution: g, rowSums, colSums, revealOrder },
      hints: {
        tier1: `교차점 빈칸 1곳 정답 알 자동 배치 완료!`,
        tier2: `교차점 빈칸 2곳 정답 알 자동 배치 완료!`,
        tier3: `교차점 빈칸 3곳 정답 알 자동 배치 완료!`
      }
    };
  }

  if (puzzleId === "KENKEN_RUNE") {
    const sol = genLatin4();
    // 4x4를 7개 연산 구역으로 분할 (100% 모든 칸 커버)
    const cageDefs = [
      { cells: [[0,0],[0,1]] },
      { cells: [[0,2],[1,2]] },
      { cells: [[0,3],[1,3]] },
      { cells: [[1,0],[2,0]] },
      { cells: [[1,1],[2,1]] },
      { cells: [[2,2],[2,3],[3,3]] },
      { cells: [[3,0],[3,1],[3,2]] }
    ];
    const cages = cageDefs.map((cd, idx) => {
      const vals = cd.cells.map(([r, c]) => sol[r][c]);
      let op, target;
      if (vals.length === 2) {
        op = pick(["+", "-", "×"]);
        if (op === "+") target = vals[0] + vals[1];
        else if (op === "-") target = Math.abs(vals[0] - vals[1]);
        else target = vals[0] * vals[1];
      } else {
        op = pick(["+", "×"]);
        target = op === "+" ? vals.reduce((a, b) => a + b, 0) : vals.reduce((a, b) => a * b, 1);
      }
      return { id: idx, cells: cd.cells, op, target, label: `${target}${op}` };
    });
    return {
      floor, zone, puzzleId, seed,
      title: EXTRA_PUZZLE_TITLES[puzzleId],
      data: { solution: sol, cages },
      hints: {
        tier1: `1번 연산 구역 알 배치 자동 공개!`,
        tier2: `1~2번 연산 구역 알 배치 자동 공개!`,
        tier3: `1~3번 연산 구역 알 배치 자동 공개!`
      }
    };
  }

  if (puzzleId === "SKYSCRAPER_TOWER") {
    const sol = genLatin4();
    const top = [0,1,2,3].map((c) => countVisible([0,1,2,3].map((r) => sol[r][c])));
    const bottom = [0,1,2,3].map((c) => countVisible([3,2,1,0].map((r) => sol[r][c])));
    const left = [0,1,2,3].map((r) => countVisible(sol[r]));
    const right = [0,1,2,3].map((r) => countVisible([...sol[r]].reverse()));
    const firstCells = [[0,0],[0,3],[3,0]];
    return {
      floor, zone, puzzleId, seed,
      title: EXTRA_PUZZLE_TITLES[puzzleId],
      data: { solution: sol, top, bottom, left, right, firstCells },
      hints: {
        tier1: `시야 첫 칸 1곳 자동 확정 완료!`,
        tier2: `시야 첫 칸 2곳 자동 확정 완료!`,
        tier3: `시야 첫 칸 3곳 자동 확정 완료!`
      }
    };
  }

  // UNBLOCK_RUSH
  const tpl = pick(UNBLOCK_TEMPLATES);
  const blocks = tpl.blocks.map((b) => ({ ...b }));
  const initMoves = solveUnblockBfs(blocks) || [];
  return {
    floor, zone, puzzleId: "UNBLOCK_RUSH", seed,
    title: EXTRA_PUZZLE_TITLES.UNBLOCK_RUSH,
    data: { initBlocks: blocks, minMoves: initMoves.length },
    hints: {
      tier1: `최단 탈출 경로 기준 다음 1수 화살표 안내 활성화!`,
      tier2: `최단 탈출 경로 기준 다음 2수 화살표 안내 활성화!`,
      tier3: `최단 탈출 경로 기준 다음 3수 화살표 안내 활성화!`
    }
  };
}

// ---------- 2. Extra 6 Interactive Puzzle Modal Renderer ----------
export function renderExtraPuzzleModal({
  inst, unlockedTier, openModal, showBanner, playTone, onSolved, onPenaltyHp
}) {
  const { puzzleId, data, hints, floor, title } = inst;
  const hintBannerHtml = `
    <div class="dl-tip-list" style="margin-bottom:10px;">
      <b>📜 해독된 고대 힌트 문서 (${unlockedTier}/3단계)</b><br/>
      ${unlockedTier >= 1 ? `<div>📄 <b>[찢어진 룬 쪽지]</b> ${hints.tier1}</div>` : `<div style="opacity:0.55;">🔒 [찢어진 룬 쪽지] 2~3킬 해금</div>`}
      ${unlockedTier >= 2 ? `<div>📘 <b>[불탄 정찰 일지]</b> ${hints.tier2}</div>` : `<div style="opacity:0.55;">🔒 [불탄 정찰 일지] 7킬 해금</div>`}
      ${unlockedTier >= 3 ? `<div>📕 <b>[용언 해독 석판]</b> ${hints.tier3}</div>` : `<div style="opacity:0.55;">🔒 [용언 해독 석판] 15킬/보스 해금</div>`}
    </div>
  `;

  // 1. HASHI_BRIDGES (용암 징검다리 연결)
  if (puzzleId === "HASHI_BRIDGES") {
    const { islands, solutionEdges } = data;
    const islMap = new Map(islands.map((i) => [i.id, i]));
    const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
    const bridges = new Map(); // edgeKey -> 1 | 2
    for (let i = 0; i < Math.min(unlockedTier, solutionEdges.length); i++) {
      const [a, b, cnt] = solutionEdges[i];
      bridges.set(edgeKey(a, b), cnt);
    }
    let selectedId = null;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🌉 ${floor}F · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
          바위 섬 2개를 차례로 클릭해 돌다리(1줄→2줄→해제)를 놓으세요! 모든 섬이 하나의 길로 연결되고 숫자가 일치하면 개방!
        </p>
        <canvas id="dlHashiCv" width="330" height="330" style="background:rgba(15,6,6,0.9);border:1px solid rgba(251,146,60,0.4);border-radius:12px;cursor:pointer;"></canvas>
        <div id="dlHashiMsg" style="min-height:20px;font-size:12px;font-weight:800;color:#fca5a5;margin:8px 0;"></div>
        <button type="button" class="dl-btn dl-btn-gold" id="dlHashiSubmit">🔓 징검다리 연결 검증</button>
      </div>
    `);
    const cv = box.querySelector("#dlHashiCv");
    const cellPt = (r, c) => [45 + c * 60, 45 + r * 60];
    const getDeg = (id) => {
      let s = 0;
      for (const [k, cnt] of bridges.entries()) {
        const [a, b] = k.split("-").map(Number);
        if (a === id || b === id) s += cnt;
      }
      return s;
    };
    const isClearBetween = (a, b) => {
      if (a.r !== b.r && a.c !== b.c) return false;
      for (const isl of islands) {
        if (isl.id === a.id || isl.id === b.id) continue;
        if (a.r === b.r && isl.r === a.r && isl.c > Math.min(a.c, b.c) && isl.c < Math.max(a.c, b.c)) return false;
        if (a.c === b.c && isl.c === a.c && isl.r > Math.min(a.r, b.r) && isl.r < Math.max(a.r, b.r)) return false;
      }
      // 교차 검사
      for (const [k] of bridges.entries()) {
        const [uId, vId] = k.split("-").map(Number);
        if (uId === a.id || uId === b.id || vId === a.id || vId === b.id) continue;
        const u = islMap.get(uId), v = islMap.get(vId);
        if (a.r === b.r && u.c === v.c) {
          if (u.c > Math.min(a.c, b.c) && u.c < Math.max(a.c, b.c) && a.r > Math.min(u.r, v.r) && a.r < Math.max(u.r, v.r)) return false;
        }
        if (a.c === b.c && u.r === v.r) {
          if (u.r > Math.min(a.r, b.r) && u.r < Math.max(a.r, b.r) && a.c > Math.min(u.c, v.c) && a.c < Math.max(u.c, v.c)) return false;
        }
      }
      return true;
    };
    const drawHashi = () => {
      const g = cv.getContext("2d");
      g.clearRect(0, 0, 330, 330);
      // Bridges
      for (const [k, cnt] of bridges.entries()) {
        const [aId, bId] = k.split("-").map(Number);
        const a = islMap.get(aId), b = islMap.get(bId);
        const [x1, y1] = cellPt(a.r, a.c), [x2, y2] = cellPt(b.r, b.c);
        g.strokeStyle = "#fb923c"; g.lineWidth = 4;
        if (cnt === 1) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
        else {
          const dx = a.r === b.r ? 0 : 5, dy = a.r === b.r ? 5 : 0;
          g.beginPath(); g.moveTo(x1 - dx, y1 - dy); g.lineTo(x2 - dx, y2 - dy); g.stroke();
          g.beginPath(); g.moveTo(x1 + dx, y1 + dy); g.lineTo(x2 + dx, y2 + dy); g.stroke();
        }
      }
      // Islands
      for (const isl of islands) {
        const [x, y] = cellPt(isl.r, isl.c);
        const deg = getDeg(isl.id);
        const ok = deg === isl.need;
        g.beginPath(); g.arc(x, y, 21, 0, Math.PI * 2);
        g.fillStyle = selectedId === isl.id ? "#ea580c" : ok ? "#166534" : deg > isl.need ? "#991b1b" : "#292524";
        g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = selectedId === isl.id ? "#fde047" : ok ? "#4ade80" : "#fb923c";
        g.stroke();
        g.fillStyle = "#fff7ed"; g.font = "900 16px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(String(isl.need), x, y);
      }
    };
    cv.addEventListener("click", (e) => {
      const rect = cv.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * 330;
      const my = ((e.clientY - rect.top) / rect.height) * 330;
      const hit = islands.find((isl) => {
        const [x, y] = cellPt(isl.r, isl.c);
        return Math.hypot(mx - x, my - y) <= 24;
      });
      if (!hit) { selectedId = null; drawHashi(); return; }
      if (selectedId === null) { selectedId = hit.id; drawHashi(); return; }
      if (selectedId === hit.id) { selectedId = null; drawHashi(); return; }
      const a = islMap.get(selectedId);
      const k = edgeKey(a.id, hit.id);
      if (bridges.has(k) || isClearBetween(a, hit)) {
        const next = ((bridges.get(k) || 0) + 1) % 3;
        if (next === 0) bridges.delete(k); else bridges.set(k, next);
        playTone?.(460 + next * 80, 0.06, "triangle", 0.08);
      } else {
        box.querySelector("#dlHashiMsg").textContent = "⚠️ 같은 가로/세로 줄의 인접 섬만 교차 없이 연결할 수 있습니다.";
      }
      selectedId = null;
      drawHashi();
    });
    box.querySelector("#dlHashiSubmit").addEventListener("click", () => {
      const allDegOk = islands.every((isl) => getDeg(isl.id) === isl.need);
      // 연결성 BFS 검사
      const vis = new Set([islands[0].id]);
      const q = [islands[0].id];
      while (q.length) {
        const u = q.shift();
        for (const [k] of bridges.entries()) {
          const [a, b] = k.split("-").map(Number);
          if (a === u && !vis.has(b)) { vis.add(b); q.push(b); }
          if (b === u && !vis.has(a)) { vis.add(a); q.push(a); }
        }
      }
      if (allDegOk && vis.size === islands.length) {
        onSolved(floor, "🌉 용암 징검다리(하시) 완벽 연결!");
      } else {
        const msg = !allDegOk ? "⚠️ 숫자가 일치하지 않는 섬이 있습니다!" : "⚠️ 모든 섬이 하나의 길로 연결되지 않았습니다!";
        box.querySelector("#dlHashiMsg").textContent = msg;
        onPenaltyHp?.(0.15, msg);
      }
    });
    drawHashi();
    return;
  }

  // 2. FLOW_FREE (화염 마력관 연결)
  if (puzzleId === "FLOW_FREE") {
    const { paths, endpoints } = data;
    const colors = { 1: "#a855f7", 2: "#38bdf8", 3: "#22c55e", 4: "#ef4444" };
    const names = { 1: "보라", 2: "파랑", 3: "초록", 4: "빨강" };
    const grid = Array.from({ length: 5 }, () => Array(5).fill(0));
    const fixed = Array.from({ length: 5 }, () => Array(5).fill(false));
    for (const k of [1, 2, 3, 4]) {
      for (const [r, c] of endpoints[k]) { grid[r][c] = k; fixed[r][c] = true; }
    }
    for (let k = 1; k <= Math.min(unlockedTier, 3); k++) {
      for (const [r, c] of paths[k]) { grid[r][c] = k; fixed[r][c] = true; }
    }
    let activeColor = 1;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🔌 ${floor}F · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
          색상을 선택한 뒤 빈칸을 클릭해 <b>같은 색 용의 알 한 쌍씩</b>을 끊김 없이 연결하세요! (25칸 모두 채우기)
        </p>
        <div id="dlFlowPal" style="display:flex;gap:6px;justify-content:center;margin-bottom:10px;"></div>
        <div id="dlFlowGrid" style="display:grid;grid-template-columns:repeat(5,54px);gap:4px;justify-content:center;margin-bottom:8px;"></div>
        <div id="dlFlowMsg" style="min-height:20px;font-size:12px;font-weight:800;color:#fca5a5;margin-bottom:8px;"></div>
        <button type="button" class="dl-btn dl-btn-gold" id="dlFlowSubmit">🔓 마력관 연결 검증</button>
      </div>
    `);
    const renderPal = () => {
      const pal = box.querySelector("#dlFlowPal");
      pal.innerHTML = [1, 2, 3, 4].map((k) =>
        `<button type="button" class="dl-btn ${activeColor === k ? "dl-btn-gold" : ""}" data-fc="${k}" style="border-color:${colors[k]};">● ${names[k]}</button>`
      ).join("") + `<button type="button" class="dl-btn ${activeColor === 0 ? "dl-btn-gold" : ""}" data-fc="0">지우기</button>`;
      pal.querySelectorAll("[data-fc]").forEach((b) => b.addEventListener("click", () => { activeColor = Number(b.dataset.fc); renderPal(); }));
    };
    const renderGrid = () => {
      const el = box.querySelector("#dlFlowGrid");
      el.innerHTML = "";
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const v = grid[r][c];
          const isEp = [1,2,3,4].some((k) => endpoints[k].some(([er, ec]) => er === r && ec === c));
          const b = document.createElement("button");
          b.type = "button";
          b.style.cssText = `width:54px;height:54px;border-radius:10px;border:2px solid ${v ? colors[v] : "rgba(255,255,255,0.18)"};background:${v ? colors[v] + "55" : "rgba(18,8,8,0.85)"};color:#fff;font-weight:900;font-size:18px;cursor:${fixed[r][c] ? "default" : "pointer"};`;
          b.textContent = isEp ? "🥚" : v ? "●" : "";
          if (!fixed[r][c]) {
            b.addEventListener("click", () => {
              grid[r][c] = activeColor;
              playTone?.(420 + activeColor * 50, 0.04, "sine", 0.07);
              renderGrid();
            });
          }
          el.appendChild(b);
        }
      }
    };
    renderPal(); renderGrid();
    box.querySelector("#dlFlowSubmit").addEventListener("click", () => {
      // 모든 칸 채움 + 각 색깔 쌍이 상하좌우로 연결되어 있는지 BFS 검사
      const hasEmpty = grid.some((row) => row.includes(0));
      let allConnected = !hasEmpty;
      if (allConnected) {
        for (const k of [1, 2, 3, 4]) {
          const [s, e] = endpoints[k];
          const vis = new Set([`${s[0]},${s[1]}`]);
          const q = [s];
          while (q.length) {
            const [r, c] = q.shift();
            for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5 && grid[nr][nc] === k && !vis.has(`${nr},${nc}`)) {
                vis.add(`${nr},${nc}`); q.push([nr, nc]);
              }
            }
          }
          if (!vis.has(`${e[0]},${e[1]}`)) allConnected = false;
        }
      }
      if (allConnected) onSolved(floor, "🔌 화염 마력관(Flow Free) 완벽 연결!");
      else {
        const msg = hasEmpty ? "⚠️ 빈칸 없이 25칸을 모두 채워야 합니다!" : "⚠️ 끊어진 색깔 마력관이 있습니다!";
        box.querySelector("#dlFlowMsg").textContent = msg;
        onPenaltyHp?.(0.15, msg);
      }
    });
    return;
  }

  // 3. KAKURO_CROSS (카쿠로 십자 합산)
  if (puzzleId === "KAKURO_CROSS") {
    const { solution, rowSums, colSums, revealOrder } = data;
    const cur = Array.from({ length: 3 }, () => [0, 0, 0]);
    const fixed = Array.from({ length: 3 }, () => [false, false, false]);
    for (let i = 0; i < Math.min(unlockedTier, revealOrder.length); i++) {
      const [r, c] = revealOrder[i];
      cur[r][c] = solution[r][c]; fixed[r][c] = true;
    }
    let selNum = 1;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>➕ ${floor}F · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
          가로·세로 목표 합계가 되도록 알 등급 숫자(<b>1~7</b>)를 각 줄에 중복 없이 채워 넣으세요!
        </p>
        <div id="dlKakPal" style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap;margin-bottom:10px;"></div>
        <div id="dlKakGrid" style="display:inline-grid;grid-template-columns:repeat(4,62px);gap:4px;margin-bottom:8px;"></div>
        <div id="dlKakMsg" style="min-height:20px;font-size:12px;font-weight:800;color:#fca5a5;margin-bottom:8px;"></div>
        <div><button type="button" class="dl-btn dl-btn-gold" id="dlKakSubmit">🔓 천칭 합산 검증</button></div>
      </div>
    `);
    const renderPal = () => {
      const p = box.querySelector("#dlKakPal");
      p.innerHTML = [1,2,3,4,5,6,7].map((n) => `<button type="button" class="dl-rune-btn ${selNum === n ? "active" : ""}" data-kn="${n}" style="min-width:40px;height:40px;font-size:16px;">${n}</button>`).join("")
        + `<button type="button" class="dl-rune-btn ${selNum === 0 ? "active" : ""}" data-kn="0" style="min-width:46px;height:40px;font-size:12px;">지우기</button>`;
      p.querySelectorAll("[data-kn]").forEach((b) => b.addEventListener("click", () => { selNum = Number(b.dataset.kn); renderPal(); }));
    };
    const mkHeader = (txt, matched = false) => {
      const d = document.createElement("div");
      d.style.cssText = `background:${matched ? "#14532d" : "#431407"};border:1px solid ${matched ? "#4ade80" : "#f97316"};border-radius:8px;display:grid;place-items:center;font-weight:900;color:${matched ? "#86efac" : "#fde047"};min-height:46px;`;
      d.textContent = txt;
      return d;
    };
    const renderG = () => {
      const g = box.querySelector("#dlKakGrid");
      g.innerHTML = "";
      const corner = document.createElement("div");
      corner.style.cssText = "background:#1c1917;border-radius:8px;display:grid;place-items:center;font-size:11px;color:#fdba74;min-height:46px;";
      corner.textContent = "합계";
      g.appendChild(corner);
      colSums.forEach((s, c) => {
        const col = [cur[0][c], cur[1][c], cur[2][c]];
        const ok = !col.includes(0) && new Set(col).size === 3 && col.reduce((a, b) => a + b, 0) === s;
        g.appendChild(mkHeader(`↓${s}`, ok));
      });
      for (let r = 0; r < 3; r++) {
        const ok = !cur[r].includes(0) && new Set(cur[r]).size === 3 && cur[r].reduce((a, b) => a + b, 0) === rowSums[r];
        g.appendChild(mkHeader(`${rowSums[r]}→`, ok));
        for (let c = 0; c < 3; c++) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.style.cssText = `width:62px;height:56px;border-radius:8px;font-size:20px;font-weight:900;border:1px solid rgba(255,255,255,0.22);background:${fixed[r][c] ? "rgba(251,146,60,0.25)" : "rgba(18,8,8,0.85)"};color:#fff;cursor:${fixed[r][c] ? "default" : "pointer"};`;
          btn.textContent = cur[r][c] || "";
          if (!fixed[r][c]) {
            btn.addEventListener("click", () => {
              cur[r][c] = selNum;
              box.querySelector("#dlKakMsg").textContent = "";
              playTone?.(420 + selNum * 35, 0.05, "sine", 0.07);
              renderG();
            });
          }
          g.appendChild(btn);
        }
      }
    };
    renderPal(); renderG();
    box.querySelector("#dlKakSubmit").addEventListener("click", () => {
      let ok = true;
      for (let r = 0; r < 3; r++) {
        if (cur[r].includes(0) || new Set(cur[r]).size !== 3 || cur[r].reduce((a, b) => a + b, 0) !== rowSums[r]) ok = false;
      }
      for (let c = 0; c < 3; c++) {
        const col = [cur[0][c], cur[1][c], cur[2][c]];
        if (new Set(col).size !== 3 || col.reduce((a, b) => a + b, 0) !== colSums[c]) ok = false;
      }
      if (ok) onSolved(floor, "➕ 용의 비늘 천칭 합산(카쿠로) 완벽 해독!");
      else {
        const msg = "⚠️ 가로·세로 합계가 맞지 않거나 같은 줄에 중복 숫자가 있습니다! (체력 -18%)";
        box.querySelector("#dlKakMsg").textContent = msg;
        onPenaltyHp?.(0.18, msg);
      }
    });
    return;
  }

  // 4. KENKEN_RUNE (연금술 룬 구역 스도쿠)
  if (puzzleId === "KENKEN_RUNE") {
    const { solution, cages } = data;
    const cageColors = ["#a855f744", "#38bdf844", "#22c55e44", "#eab30844", "#f9731644", "#ef444444", "#ec489944"];
    const cellCage = Array.from({ length: 4 }, () => Array(4).fill(0));
    const cageHead = new Map();
    cages.forEach((cg, idx) => {
      cg.cells.forEach(([r, c], ci) => {
        cellCage[r][c] = idx;
        if (ci === 0) cageHead.set(`${r},${c}`, cg.label);
      });
    });
    const cur = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    const fixed = Array.from({ length: 4 }, () => [false, false, false, false]);
    for (let i = 0; i < Math.min(unlockedTier, cages.length); i++) {
      for (const [r, c] of cages[i].cells) { cur[r][c] = solution[r][c]; fixed[r][c] = true; }
    }
    let selNum = 1;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🧮 ${floor}F · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
          가로·세로에 <b>1~4</b>를 중복 없이 채우면서, 같은 색 구역의 목표 연산(<code>+</code>, <code>-</code>, <code>×</code>)을 만족시키세요!
        </p>
        <div id="dlKkPal" style="display:flex;gap:6px;justify-content:center;margin-bottom:10px;"></div>
        <div id="dlKkGrid" style="display:grid;grid-template-columns:repeat(4,66px);gap:4px;justify-content:center;margin-bottom:8px;"></div>
        <div id="dlKkMsg" style="min-height:20px;font-size:12px;font-weight:800;color:#fca5a5;margin-bottom:8px;"></div>
        <button type="button" class="dl-btn dl-btn-gold" id="dlKkSubmit">🔓 켄켄 구역 검증</button>
      </div>
    `);
    const renderPal = () => {
      const p = box.querySelector("#dlKkPal");
      p.innerHTML = [1,2,3,4].map((n) => `<button type="button" class="dl-rune-btn ${selNum === n ? "active" : ""}" data-n="${n}" style="min-width:44px;height:44px;font-size:18px;">${n}</button>`).join("");
      p.querySelectorAll("[data-n]").forEach((b) => b.addEventListener("click", () => { selNum = Number(b.dataset.n); renderPal(); }));
    };
    const renderG = () => {
      const g = box.querySelector("#dlKkGrid");
      g.innerHTML = "";
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const ci = cellCage[r][c];
          const lbl = cageHead.get(`${r},${c}`) || "";
          const b = document.createElement("button");
          b.type = "button";
          b.style.cssText = `position:relative;width:66px;height:64px;border-radius:8px;border:2px solid rgba(255,255,255,0.28);background:${cageColors[ci % cageColors.length]};color:#fff;font-size:22px;font-weight:900;cursor:${fixed[r][c] ? "default" : "pointer"};`;
          b.innerHTML = `${lbl ? `<span style="position:absolute;top:2px;left:4px;font-size:10px;color:#fde047;">${lbl}</span>` : ""}${cur[r][c] || ""}`;
          if (!fixed[r][c]) {
            b.addEventListener("click", () => { cur[r][c] = selNum; playTone?.(420 + selNum * 50, 0.05, "sine", 0.07); renderG(); });
          }
          g.appendChild(b);
        }
      }
    };
    renderPal(); renderG();
    box.querySelector("#dlKkSubmit").addEventListener("click", () => {
      let ok = true;
      for (let i = 0; i < 4; i++) {
        if (cur[i].includes(0) || new Set(cur[i]).size !== 4) ok = false;
        if (new Set(cur.map((row) => row[i])).size !== 4) ok = false;
      }
      if (ok) {
        for (const cg of cages) {
          const vals = cg.cells.map(([r, c]) => cur[r][c]);
          const res = cg.op === "+" ? vals.reduce((a, b) => a + b, 0)
            : cg.op === "-" ? Math.abs(vals[0] - vals[1])
            : vals.reduce((a, b) => a * b, 1);
          if (res !== cg.target) ok = false;
        }
      }
      if (ok) onSolved(floor, "🧮 연금술 룬 구역 스도쿠(켄켄) 완벽 해독!");
      else {
        const msg = "⚠️ 가로·세로 중복이 있거나 연산 구역 목표와 일치하지 않습니다! (체력 -18%)";
        box.querySelector("#dlKkMsg").textContent = msg;
        onPenaltyHp?.(0.18, msg);
      }
    });
    return;
  }

  // 5. SKYSCRAPER_TOWER (스카이스크래퍼 첨탑 시야)
  if (puzzleId === "SKYSCRAPER_TOWER") {
    const { solution, top, bottom, left, right, firstCells } = data;
    const cur = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    const fixed = Array.from({ length: 4 }, () => [false, false, false, false]);
    for (let i = 0; i < Math.min(unlockedTier, firstCells.length); i++) {
      const [r, c] = firstCells[i];
      cur[r][c] = solution[r][c]; fixed[r][c] = true;
    }
    let selH = 1;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🏰 ${floor}F · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
          가로·세로에 높이 <b>1~4</b> 알을 중복 없이 놓되, 바깥쪽 숫자는 <b>그 방향에서 가려지지 않고 보이는 알의 개수</b>입니다!
        </p>
        <div id="dlSkyPal" style="display:flex;gap:6px;justify-content:center;margin-bottom:10px;"></div>
        <div id="dlSkyGrid" style="display:inline-grid;grid-template-columns:34px repeat(4,54px) 34px;gap:4px;align-items:center;justify-items:center;margin-bottom:8px;"></div>
        <div id="dlSkyMsg" style="min-height:20px;font-size:12px;font-weight:800;color:#fca5a5;margin-bottom:8px;"></div>
        <div><button type="button" class="dl-btn dl-btn-gold" id="dlSkySubmit">🔓 첨탑 시야 검증</button></div>
      </div>
    `);
    const renderPal = () => {
      const p = box.querySelector("#dlSkyPal");
      p.innerHTML = [1,2,3,4].map((n) => `<button type="button" class="dl-rune-btn ${selH === n ? "active" : ""}" data-h="${n}" style="min-width:44px;height:44px;font-size:17px;">${n}층</button>`).join("")
        + `<button type="button" class="dl-rune-btn ${selH === 0 ? "active" : ""}" data-h="0" style="min-width:48px;height:44px;font-size:12px;">지우기</button>`;
      p.querySelectorAll("[data-h]").forEach((b) => b.addEventListener("click", () => { selH = Number(b.dataset.h); renderPal(); }));
    };
    const mkClue = (v) => {
      const el = document.createElement("b");
      el.style.color = "#fde047";
      el.textContent = String(v);
      return el;
    };
    const renderG = () => {
      const g = box.querySelector("#dlSkyGrid");
      g.innerHTML = "";
      g.appendChild(document.createElement("div"));
      top.forEach((v) => g.appendChild(mkClue(v)));
      g.appendChild(document.createElement("div"));
      for (let r = 0; r < 4; r++) {
        g.appendChild(mkClue(left[r]));
        for (let c = 0; c < 4; c++) {
          const b = document.createElement("button");
          b.type = "button";
          b.style.cssText = `width:54px;height:52px;border-radius:8px;font-size:19px;font-weight:900;border:1px solid rgba(255,255,255,0.22);background:${fixed[r][c] ? "rgba(251,146,60,0.28)" : "rgba(18,8,8,0.85)"};color:#fff;cursor:${fixed[r][c] ? "default" : "pointer"};`;
          b.textContent = cur[r][c] || "";
          if (!fixed[r][c]) {
            b.addEventListener("click", () => {
              cur[r][c] = selH;
              box.querySelector("#dlSkyMsg").textContent = "";
              playTone?.(420 + selH * 55, 0.05, "sine", 0.07);
              renderG();
            });
          }
          g.appendChild(b);
        }
        g.appendChild(mkClue(right[r]));
      }
      g.appendChild(document.createElement("div"));
      bottom.forEach((v) => g.appendChild(mkClue(v)));
      g.appendChild(document.createElement("div"));
    };
    renderPal(); renderG();
    box.querySelector("#dlSkySubmit").addEventListener("click", () => {
      let ok = true;
      for (let i = 0; i < 4; i++) {
        if (cur[i].includes(0) || new Set(cur[i]).size !== 4) ok = false;
        const col = cur.map((row) => row[i]);
        if (new Set(col).size !== 4) ok = false;
        if (countVisible(cur[i]) !== left[i] || countVisible([...cur[i]].reverse()) !== right[i]) ok = false;
        if (countVisible(col) !== top[i] || countVisible([...col].reverse()) !== bottom[i]) ok = false;
      }
      if (ok) onSolved(floor, "🏰 용의 둥지 첨탑 시야(스카이스크래퍼) 완벽 해독!");
      else {
        const msg = "⚠️ 높이 중복이 있거나 바깥쪽 시야 개수와 일치하지 않습니다! (체력 -18%)";
        box.querySelector("#dlSkyMsg").textContent = msg;
        onPenaltyHp?.(0.18, msg);
      }
    });
    return;
  }

  // 6. UNBLOCK_RUSH (용의 알 탈출 통로 열기 — 슬라이딩 블록)
  let blocks = data.initBlocks.map((b) => ({ ...b }));
  let selId = 0;
  let movesCnt = 0;
  const box = openModal(`
    <div class="dl-modal-head">
      <h3>🧱 ${floor}F · ${title}</h3>
      <button type="button" class="dl-close-btn" data-dl-close>✕</button>
    </div>
    ${hintBannerHtml}
    <div class="dl-puzzle-box" style="text-align:center;">
      <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
        바위 블록을 클릭해 선택한 뒤 앞뒤로 밀어서, 중앙의 <b style="color:#ef4444;">빨간 용의 알(🔴)</b>을 오른쪽 출구(🚪)로 빼내세요!
      </p>
      <div id="dlUbHint" style="font-size:12px;font-weight:800;color:#86efac;margin-bottom:8px;"></div>
      <div id="dlUbBoard" style="position:relative;width:300px;height:300px;margin:0 auto 10px;background:#140908;border:2px solid #f97316;border-radius:10px;"></div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
        <button type="button" class="dl-btn" id="dlUbPrev">◀ / ▲ 뒤로 밀기</button>
        <button type="button" class="dl-btn dl-btn-gold" id="dlUbNext">▶ / ▼ 앞으로 밀기</button>
        <button type="button" class="dl-btn dl-btn-exit" id="dlUbReset">초기화</button>
      </div>
    </div>
  `);
  const tryMove = (delta) => {
    const b = blocks.find((x) => x.id === selId);
    if (!b) return;
    const nr = b.dir === "v" ? b.r + delta : b.r;
    const nc = b.dir === "h" ? b.c + delta : b.c;
    if (nr < 0 || nc < 0 || (b.dir === "v" && nr + b.len > 6) || (b.dir === "h" && nc + b.len > 6)) return;
    // 충돌 검사
    for (const o of blocks) {
      if (o.id === b.id) continue;
      for (let k1 = 0; k1 < b.len; k1++) {
        const r1 = b.dir === "v" ? nr + k1 : nr, c1 = b.dir === "h" ? nc + k1 : nc;
        for (let k2 = 0; k2 < o.len; k2++) {
          const r2 = o.dir === "v" ? o.r + k2 : o.r, c2 = o.dir === "h" ? o.c + k2 : o.c;
          if (r1 === r2 && c1 === c2) return;
        }
      }
    }
    b.r = nr; b.c = nc; movesCnt++;
    playTone?.(420, 0.05, "triangle", 0.08);
    if (b.isTarget && b.c === 4) {
      onSolved(floor, `🧱 빨간 용의 알 탈출 통로 개방! (${movesCnt}수 완료)`);
      return;
    }
    renderBoard();
  };
  const renderBoard = () => {
    const bd = box.querySelector("#dlUbBoard");
    bd.innerHTML = `<div style="position:absolute;right:-14px;top:100px;width:14px;height:50px;background:#ef4444;border-radius:0 6px 6px 0;display:grid;place-items:center;font-size:10px;">🚪</div>`;
    for (const b of blocks) {
      const el = document.createElement("button");
      el.type = "button";
      const w = (b.dir === "h" ? b.len : 1) * 50 - 6;
      const h = (b.dir === "v" ? b.len : 1) * 50 - 6;
      el.style.cssText = `position:absolute;left:${b.c * 50 + 3}px;top:${b.r * 50 + 3}px;width:${w}px;height:${h}px;border-radius:8px;border:2px solid ${selId === b.id ? "#fde047" : "rgba(255,255,255,0.25)"};background:${b.isTarget ? "linear-gradient(135deg,#dc2626,#f97316)" : "linear-gradient(135deg,#57534e,#292524)"};color:#fff;font-weight:900;font-size:13px;cursor:pointer;`;
      el.textContent = b.isTarget ? "🔴 알" : `#${b.id}`;
      el.addEventListener("click", () => { selId = b.id; renderBoard(); });
      bd.appendChild(el);
    }
    const hintEl = box.querySelector("#dlUbHint");
    if (unlockedTier >= 1) {
      const sol = solveUnblockBfs(blocks);
      if (sol && sol.length) {
        const steps = sol.slice(0, unlockedTier).map((m) => `${m.isTarget ? "🔴알" : `#${m.id}`}(${m.arrow})`).join(" → ");
        hintEl.textContent = `🧭 최단 경로 힌트(남은 ${sol.length}수): ${steps}`;
      }
    } else {
      hintEl.textContent = `이동 횟수: ${movesCnt}회 (2~3킬 시 최단 화살표 힌트 해금)`;
    }
  };
  box.querySelector("#dlUbPrev").addEventListener("click", () => tryMove(-1));
  box.querySelector("#dlUbNext").addEventListener("click", () => tryMove(1));
  box.querySelector("#dlUbReset").addEventListener("click", () => {
    blocks = data.initBlocks.map((b) => ({ ...b })); movesCnt = 0; selId = 0; renderBoard();
  });
  renderBoard();
}
