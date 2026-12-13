// ============================================================================
// ONETORIA MyWorld — Dragon's Lair Hardcore Procedural Escape Puzzle Engine
// 11종 랜덤 퍼즐 풀 (제1구역 4종 / 제2구역 4종 / 제3구역 3종)
// + 3티어 고대 힌트 문서 해독 + 알 희생 딜레마 + 탐욕의 시험
// ============================================================================

import { EXTRA_PUZZLE_IDS, EXTRA_PUZZLE_TITLES, generateExtraPuzzleInstance, renderExtraPuzzleModal } from "./dragon-puzzles-extra.js?v=0.398";

export const ZONE_PUZZLE_POOLS = {
  1: ["CAULDRON_THERMAL", "LIAR_STATUES", "PRIME_GEARS", "ORE_BALANCE"],
  2: ["PH_TITRATION", "PRISM_REFRACTION", "KNIGHTS_TOUR_5X5", "PIPE_PRESSURE_GRID"],
  3: ["DRACONIC_BASE_N", "HEARTBEAT_MORSE", "MAGIC_SQUARE_3X3"]
};

export const PUZZLE_TITLES = {
  DRAGON_SUDOKU:      "드래곤 에그 스도쿠",
  DRAGON_MINESWEEPER: "드래곤 지뢰찾기 (6×6)",
  DRAGON_NONOGRAM:    "드래곤 네모네모 로직",
  CAULDRON_THERMAL:   "열전도 가마솥 평형",
  LIAR_STATUES:       "거짓말쟁이 용 석상 & 방위각",
  PRIME_GEARS:        "소수(Prime) 톱니바퀴 방정식",
  ORE_BALANCE:        "무게 천칭 역산 퍼즐",
  PH_TITRATION:       "산성 용액 pH 중화 적정",
  PRISM_REFRACTION:   "스펙트럼 분광기와 거울 미로",
  KNIGHTS_TOUR_5X5:   "체스 나이트 투어 용암 발판",
  PIPE_PRESSURE_GRID: "4원소 연금술 파이프 회로",
  DRACONIC_BASE_N:    "고대 용언 N진법 변환 암호",
  HEARTBEAT_MORSE:    "용의 심장 역순 모스부호",
  MAGIC_SQUARE_3X3:   "4원소 3×3 마방진 봉인"
};

const SPRITE_BASE = "../assets/images/monsters/dragon/sprites/";
// 스도쿠 심볼 9종: 7색 용의 알 + 고대 룬 문자 2종
const SUDOKU_SYMBOLS = [
  { id: 1, name: "보라", color: "#a855f7", img: `${SPRITE_BASE}egg_purple.png` },
  { id: 2, name: "남색", color: "#6366f1", img: `${SPRITE_BASE}egg_indigo.png` },
  { id: 3, name: "파랑", color: "#38bdf8", img: `${SPRITE_BASE}egg_blue.png` },
  { id: 4, name: "초록", color: "#22c55e", img: `${SPRITE_BASE}egg_green.png` },
  { id: 5, name: "노랑", color: "#eab308", img: `${SPRITE_BASE}egg_yellow.png` },
  { id: 6, name: "주황", color: "#f97316", img: `${SPRITE_BASE}egg_orange.png` },
  { id: 7, name: "빨강", color: "#ef4444", img: `${SPRITE_BASE}egg_red.png` },
  { id: 8, name: "화염룬", color: "#fde047", text: "ᚺ" },
  { id: 9, name: "용언룬", color: "#fca5a5", text: "ᛟ" }
];

// 4x4 (2x2), 6x6 (2x3), 9x9 (3x3) 랜덤 유효 스도쿠 생성기
function generateSudokuBoard(size, boxR, boxC, blanksCount) {
  // 패턴 기반 유효 스도쿠 생성 후 행/열 그룹 셔플 + 심볼 순열
  const base = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ((boxC * (r % boxR) + Math.floor(r / boxR) + c) % size) + 1)
  );
  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
  const rowBands = shuffle(Array.from({ length: size / boxR }, (_, i) => i));
  const rows = [];
  for (const b of rowBands) {
    for (const r of shuffle(Array.from({ length: boxR }, (_, i) => b * boxR + i))) rows.push(r);
  }
  const colStacks = shuffle(Array.from({ length: size / boxC }, (_, i) => i));
  const cols = [];
  for (const s of colStacks) {
    for (const c of shuffle(Array.from({ length: boxC }, (_, i) => s * boxC + i))) cols.push(c);
  }
  const symMap = shuffle(Array.from({ length: size }, (_, i) => i + 1));
  const solution = rows.map((r) => cols.map((c) => symMap[base[r][c] - 1]));

  // 빈칸 뚫기
  const puzzle = solution.map((row) => [...row]);
  const allCells = shuffle(Array.from({ length: size * size }, (_, idx) => [Math.floor(idx / size), idx % size]));
  const blanks = [];
  for (let i = 0; i < Math.min(blanksCount, allCells.length); i++) {
    const [r, c] = allCells[i];
    puzzle[r][c] = 0;
    blanks.push([r, c]);
  }
  return { size, boxR, boxC, solution, puzzle, blanks };
}

// 5x5 네모네모 로직 패턴 풀 (용의 알 / 용의 눈 / 화염 / 왕관 / 방패)
const NONOGRAM_PATTERNS = [
  { name: "용의 알",   grid: [[0,1,1,1,0],[1,1,0,1,1],[1,0,1,0,1],[1,1,1,1,1],[0,1,1,1,0]] },
  { name: "화염 불꽃", grid: [[0,0,1,0,0],[0,1,1,1,0],[1,1,0,1,1],[1,1,1,1,1],[0,1,1,1,0]] },
  { name: "용왕의 관", grid: [[1,0,1,0,1],[1,1,1,1,1],[1,1,0,1,1],[1,1,1,1,1],[0,1,1,1,0]] },
  { name: "용의 눈동자", grid: [[0,1,1,1,0],[1,0,1,0,1],[1,1,1,1,1],[1,0,1,0,1],[0,1,1,1,0]] },
  { name: "드래곤 날개", grid: [[1,1,0,1,1],[1,1,1,1,1],[0,1,1,1,0],[0,0,1,0,0],[0,1,1,1,0]] }
];

function calcNonogramClues(line) {
  const res = [];
  let run = 0;
  for (const v of line) {
    if (v) run++;
    else if (run > 0) { res.push(run); run = 0; }
  }
  if (run > 0) res.push(run);
  return res.length ? res : [0];
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildValid5x5Tour() {
  // Warnsdorff 알고리즘으로 매판 5x5 실제 해밀턴 경로 생성 (100% 검증 보장)
  const dirs = [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]];
  const starts = [[0,0],[0,2],[0,4],[2,0],[2,2],[2,4],[4,0],[4,2],[4,4]];
  for (let attempt = 0; attempt < 60; attempt++) {
    const [sr, sc] = pick(starts);
    const vis = Array.from({ length: 5 }, () => Array(5).fill(false));
    const path = [[sr, sc]];
    vis[sr][sc] = true;
    let r = sr, c = sc;
    while (path.length < 25) {
      const cands = [];
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5 && !vis[nr][nc]) {
          let deg = 0;
          for (const [dr2, dc2] of dirs) {
            const rr = nr + dr2, cc = nc + dc2;
            if (rr >= 0 && rr < 5 && cc >= 0 && cc < 5 && !vis[rr][cc]) deg++;
          }
          cands.push({ nr, nc, deg, jitter: Math.random() });
        }
      }
      if (!cands.length) break;
      cands.sort((a, b) => a.deg - b.deg || a.jitter - b.jitter);
      r = cands[0].nr; c = cands[0].nc;
      vis[r][c] = true;
      path.push([r, c]);
    }
    if (path.length === 25) return path;
  }
  // 수학적으로 검증된 완벽한 25칸 5x5 나이트 투어 Fallback
  return [
    [0,0],[2,1],[4,0],[3,2],[4,4],[2,3],[0,4],[1,2],[2,0],[4,1],
    [3,3],[1,4],[0,2],[1,0],[3,1],[4,3],[2,4],[0,3],[1,1],[3,0],
    [4,2],[3,4],[1,3],[0,1],[2,2]
  ];
}

// ---------- 1. Procedural Puzzle Instance Generator ----------
export function generateFloorPuzzleInstance(floor, zone) {
  const pool = ZONE_PUZZLE_POOLS[zone] || ZONE_PUZZLE_POOLS[1];
  const seed = randInt(10000, 99999);
  // 18층(최종 보스방)은 용의 심장 모스부호(탐욕의 시험 포함) 또는 9x9 스도쿠,
  // 1~17층은 신규 6종 명작 로직 퍼즐(50%) · 스도쿠/지뢰/네모로직(35%) · 하드코어 추리(15%) 로테이션!
  let puzzleId;
  if (floor >= 18) {
    puzzleId = Math.random() < 0.65 ? "HEARTBEAT_MORSE" : "DRAGON_SUDOKU";
  } else {
    const roll = Math.random();
    if (roll < 0.50) {
      puzzleId = pick(EXTRA_PUZZLE_IDS);
      return generateExtraPuzzleInstance(puzzleId, floor, zone, seed);
    } else if (roll < 0.72) puzzleId = "DRAGON_SUDOKU";
    else if (roll < 0.80) puzzleId = "DRAGON_MINESWEEPER";
    else if (roll < 0.88) puzzleId = "DRAGON_NONOGRAM";
    else puzzleId = pick(pool);
  }

  if (puzzleId === "DRAGON_SUDOKU") {
    const isEasy = floor <= 6;
    const isMid = floor >= 7 && floor <= 12;
    const size = isEasy ? 4 : isMid ? 6 : 9;
    const boxR = isEasy ? 2 : isMid ? 2 : 3;
    const boxC = isEasy ? 2 : isMid ? 3 : 3;
    const blanksCount = isEasy ? (5 + Math.min(4, floor)) : isMid ? (12 + Math.min(8, (floor - 6) * 2)) : (28 + Math.min(16, (floor - 12) * 3));
    const board = generateSudokuBoard(size, boxR, boxC, blanksCount);
    // 1티어(빈칸 1칸), 2티어(가장 빈칸 많은 가로줄), 3티어(가장 빈칸 많은 박스) 미리 계산
    const firstBlank = board.blanks[0] || [0, 0];
    const fbSym = SUDOKU_SYMBOLS[board.solution[firstBlank[0]][firstBlank[1]] - 1];
    let bestRow = 0, bestRowCnt = -1;
    for (let r = 0; r < size; r++) {
      const cnt = board.puzzle[r].filter((v) => v === 0).length;
      if (cnt > bestRowCnt) { bestRowCnt = cnt; bestRow = r; }
    }
    let bestBox = [0, 0], bestBoxCnt = -1;
    for (let br = 0; br < size / boxR; br++) {
      for (let bc = 0; bc < size / boxC; bc++) {
        let cnt = 0;
        for (let r = br * boxR; r < (br + 1) * boxR; r++) {
          for (let c = bc * boxC; c < (bc + 1) * boxC; c++) if (board.puzzle[r][c] === 0) cnt++;
        }
        if (cnt > bestBoxCnt) { bestBoxCnt = cnt; bestBox = [br, bc]; }
      }
    }
    return {
      floor, zone, puzzleId, seed,
      title: `드래곤 에그 스도쿠 (${size}×${size})`,
      data: { ...board, firstBlank, bestRow, bestBox },
      hints: {
        tier1: `(${firstBlank[0] + 1}행 ${firstBlank[1] + 1}열)에는 [${fbSym?.name}] 알이 들어갑니다! (보드에 자동 채움)`,
        tier2: `${bestRow + 1}번째 가로줄 전체 정답 해독 완료! (보드에 자동 채움)`,
        tier3: `(${bestBox[0] + 1}, ${bestBox[1] + 1}) 박스 구역 전체 정답 해독 완료! (보드에 자동 채움)`
      }
    };
  }

  if (puzzleId === "DRAGON_MINESWEEPER") {
    const size = 6;
    const mineCount = floor <= 4 ? 6 : floor <= 8 ? 7 : 8;
    const mines = new Set();
    while (mines.size < mineCount) mines.add(`${randInt(0, size - 1)},${randInt(0, size - 1)}`);
    const mineList = [...mines].map((k) => k.split(",").map(Number));
    const counts = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => {
        if (mines.has(`${r},${c}`)) return -1;
        let cnt = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (mines.has(`${r + dr},${c + dc}`)) cnt++;
        }
        return cnt;
      })
    );
    return {
      floor, zone, puzzleId, seed,
      title: `드래곤 지뢰찾기 (6×6 · 화염 알 ${mineCount}개)`,
      data: { size, mineCount, mineList, counts },
      hints: {
        tier1: `화염 지뢰 1곳 위치 탐지 완료! (🚩 자동 표시)`,
        tier2: `화염 지뢰 2곳 위치 탐지 완료! (🚩 자동 표시)`,
        tier3: `화염 지뢰 3곳 위치 탐지 완료! (🚩 자동 표시)`
      }
    };
  }

  if (puzzleId === "DRAGON_NONOGRAM") {
    const pat = pick(NONOGRAM_PATTERNS);
    const rowClues = pat.grid.map((row) => calcNonogramClues(row));
    const colClues = Array.from({ length: 5 }, (_, c) => calcNonogramClues(pat.grid.map((row) => row[c])));
    return {
      floor, zone, puzzleId, seed,
      title: `드래곤 네모네모 로직 (5×5)`,
      data: { patternName: pat.name, grid: pat.grid, rowClues, colClues },
      hints: {
        tier1: `1번째 가로줄 정답 배열 자동 해독 완료!`,
        tier2: `1~2번째 가로줄 정답 배열 자동 해독 완료!`,
        tier3: `1~3번째 가로줄 정답 배열 자동 해독 완료!`
      }
    };
  }

  if (puzzleId === "CAULDRON_THERMAL") {
    // 역산: 목표 온도에서 3~4회 알 투입 효과를 역으로 빼서 초기 온도 생성 (100% 해 존재!)
    const target = pick([95, 100, 105, 110, 115, 120]);
    const eggs = [
      { id: "purple", name: "보라 알", delta: 10, scaleVal: 1 },
      { id: "indigo", name: "남색 알", delta: 25, scaleVal: 2 },
      { id: "blue",   name: "파란 알", delta: 40, scaleVal: 3 }
    ];
    let temps = [target, target, target];
    const solution = [];
    const steps = randInt(3, 4);
    for (let i = 0; i < steps; i++) {
      const pot = randInt(0, 2);
      const egg = pick(eggs);
      const half = Math.floor(egg.delta / 2);
      const next = [...temps];
      next[pot] -= egg.delta;
      if (pot > 0) next[pot - 1] -= half;
      if (pot < 2) next[pot + 1] -= half;
      if (next.every((v) => v >= 5)) {
        temps = next;
        solution.push({ pot, eggId: egg.id, eggName: egg.name, delta: egg.delta });
      }
    }
    const potNames = ["A(물)", "B(기름)", "C(수은)"];
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { initTemps: temps, target, solution },
      hints: {
        tier1: `규칙: 한 가마솥에 알을 넣으면 양옆 인접 가마솥에 절반(소수점 버림) 열기가 전도됩니다. 목표는 정확히 ${target}°C입니다.`,
        tier2: `첫 번째 투입 추천: [${potNames[solution[0]?.pot ?? 0]}] 가마솥에 [${solution[0]?.eggName || "파란 알"}] 투입!`,
        tier3: `해독된 정답 경로: ${solution.map((s) => `${potNames[s.pot]}←${s.eggName}`).join(" → ")}`
      }
    };
  }

  if (puzzleId === "LIAR_STATUES") {
    // 4마리 석상(동·서·남·북), 정확히 2진실 2거짓 · 수학적 유일해 보장 (자기참조 0건!)
    // T2("L1은 거짓") -> T2와 L1은 항상 반대 편 -> L2("T2와 L1은 같은 편")는 무조건 거짓 확정!
    // 남은 3명 중 T2/L1이 1진실+1거짓이므로 T1은 무조건 진실 확정 -> answerDir 유일해!
    const dirs = ["동쪽", "서쪽", "남쪽", "북쪽"];
    const answerDir = pick(dirs);
    const indices = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    const [t1Idx, t2Idx, l1Idx, l2Idx] = indices;
    const fakeDir = pick(dirs.filter((x) => x !== answerDir));
    const statements = dirs.map((d, i) => {
      if (i === t1Idx) return { dir: d, isTruth: true,  text: `"진짜 출구는 반드시 [${answerDir}] 용의 등 뒤에 있다."` };
      if (i === t2Idx) return { dir: d, isTruth: true,  text: `"${dirs[l1Idx]} 용은 명백한 거짓말쟁이다."` };
      if (i === l1Idx) return { dir: d, isTruth: false, text: `"진짜 출구는 [${fakeDir}] 방향에 숨겨져 있다."` };
      return { dir: d, isTruth: false, text: `"${dirs[t2Idx]} 용과 ${dirs[l1Idx]} 용은 둘 다 같은 편(둘 다 진실이거나 둘 다 거짓)이다."` };
    });
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { answerDir, statements, liarDir: dirs[l1Idx] },
      hints: {
        tier1: `규칙: 4마리 중 정확히 2마리는 진실, 2마리는 거짓입니다. "같은 편" 발언의 모순부터 찾으세요.`,
        tier2: `거짓말쟁이 지목: [${dirs[l2Idx]} 용]과 [${dirs[l1Idx]} 용]은 거짓말을 하고 있습니다!`,
        tier3: `해독된 진실: [${dirs[t1Idx]} 용]이 진실을 말하며, 진짜 출구는 [${answerDir}]입니다!`
      }
    };
  }

  if (puzzleId === "PRIME_GEARS") {
    // 보라(+3), 남(+7), 파랑(+13) 조합으로 목표 회전수 (해가 2개 이상 존재)
    const targets = [37, 40, 41, 43, 44, 46, 47, 50, 53];
    const target = pick(targets);
    // 천재의 길(파란 알 0개, 남+보라 조합)과 쉬운 길(파란 알 포함) 탐색
    let genius = null, easy = null;
    for (let b = 0; b <= 4; b++) {
      for (let ind = 0; ind <= 8; ind++) {
        const rem = target - b * 13 - ind * 7;
        if (rem >= 0 && rem % 3 === 0) {
          const p = rem / 3;
          const sol = { purple: p, indigo: ind, blue: b, scaleLoss: p * 1 + ind * 2 + b * 3 };
          if (b === 0 && (!genius || sol.scaleLoss < genius.scaleLoss)) genius = sol;
          if (b > 0 && (!easy || (p + ind + b) < (easy.purple + easy.indigo + easy.blue))) easy = sol;
        }
      }
    }
    const best = genius || easy;
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { target, genius, easy },
      hints: {
        tier1: `규칙: 보라(+3), 남색(+7), 파란(+13) 회전수를 합쳐 정확히 ${target}회전을 맞추세요. 파란 알을 아낄수록 비늘 손실이 적습니다.`,
        tier2: `중간 단서: 파란 알을 쓰지 않는 '천재의 길'에서는 남색 알을 ${best.indigo}개 사용합니다.`,
        tier3: `해독된 최적해(천재의 길): 보라 ${best.purple}개 + 남색 ${best.indigo}개 + 파란 ${best.blue}개 = ${target}회전!`
      }
    };
  }

  if (puzzleId === "ORE_BALANCE") {
    // 보라(2kg), 남(5kg), 파랑(9kg) 조합으로 미지의 광석 무게 맞추기
    const b = randInt(0, 2), ind = randInt(1, 3), p = randInt(1, 3);
    const targetKg = p * 2 + ind * 5 + b * 9;
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { targetKg, sol: { purple: p, indigo: ind, blue: b } },
      hints: {
        tier1: `규칙: 보라(2kg), 남색(5kg), 파란(9kg) 알의 무게 합으로 미지의 광석(${targetKg}kg)과 수평을 맞추세요.`,
        tier2: `중간 단서: 파란 알(9kg)은 정확히 ${b}개만 올려두면 됩니다.`,
        tier3: `해독된 해법: 보라 ${p}개(${p * 2}kg) + 남색 ${ind}개(${ind * 5}kg) + 파란 ${b}개(${b * 9}kg) = ${targetKg}kg!`
      }
    };
  }

  if (puzzleId === "PH_TITRATION") {
    // 역산/정방향 검증된 pH 적정 (초록 +2.5, 파랑 ÷2, 남색 직전 변화량 ×2 추가)
    const patterns = [
      { init: 2.0, target: 7.0, seq: ["green", "indigo"] },                     // 2.0 -> 4.5 -> 7.0
      { init: 3.0, target: 6.5, seq: ["blue", "green", "indigo"] },             // 3.0 -> 1.5 -> 4.0 -> 6.5
      { init: 2.0, target: 8.5, seq: ["blue", "green", "indigo", "green"] },    // 2.0 -> 1.0 -> 3.5 -> 6.0 -> 8.5 (wait: 1+2.5=3.5, +2.5=6.0, +2.5=8.5)
      { init: 3.5, target: 8.5, seq: ["green", "indigo"] },                     // 3.5 -> 6.0 -> 8.5
      { init: 2.5, target: 7.5, seq: ["green", "indigo"] },                     // 2.5 -> 5.0 -> 7.5
      { init: 4.0, target: 7.0, seq: ["blue", "green", "indigo"] }              // 4.0 -> 2.0 -> 4.5 -> 7.0
    ];
    const pat = pick(patterns);
    const nm = { green: "초록 알(+2.5)", blue: "파란 알(÷2)", indigo: "남색 촉매(직전효과 2배)" };
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { initPh: pat.init, targetPh: pat.target, solution: pat.seq },
      hints: {
        tier1: `규칙: 남색 촉매는 직전에 넣은 알의 수치 변화량만 한 번 더 적용(총 2배)합니다. 목표는 pH ${pat.target.toFixed(1)}입니다.`,
        tier2: `첫 번째 투입: 반드시 [${nm[pat.seq[0]]}]을(를) 먼저 투입하세요!`,
        tier3: `해독된 순서: ${pat.seq.map((k) => nm[k]).join(" → ")}`
      }
    };
  }

  if (puzzleId === "PRISM_REFRACTION") {
    // 6개 회전 거울 (30, 45, 60, 90) + RGB/CMY 필터 조합
    const angleChoices = [30, 45, 60, 90];
    const targetAngles = Array.from({ length: 6 }, () => pick(angleChoices));
    const initAngles = targetAngles.map((a) => pick(angleChoices.filter((x) => x !== a)));
    const targetFilter = pick([
      { id: "yellow_blue", label: "노랑 알(빨강+초록 분리) + 파랑 알(보라 합성)", desc: "보라·파랑·초록·노랑 4수정구 동시 점등" },
      { id: "blue_yellow", label: "파랑 알(청색 분리) + 노랑 알(황금 굴절)", desc: "4수정구 전파장 공명" }
    ]);
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { targetAngles, initAngles, targetFilter },
      hints: {
        tier1: `규칙: 분광 필터를 [노랑+파랑]으로 겹친 뒤, 6개 거울을 입사각=반사각 목표 각도로 정렬하세요.`,
        tier2: `거울 1~3번 목표 각도: ${targetAngles.slice(0, 3).map((a) => `${a}°`).join(" / ")}`,
        tier3: `거울 1~6번 전체 정답: ${targetAngles.map((a, i) => `M${i + 1}:${a}°`).join(", ")}`
      }
    };
  }

  if (puzzleId === "KNIGHTS_TOUR_5X5") {
    const path = buildValid5x5Tour();
    // 5종 알(보라->남->파랑->초록->노랑)을 경로의 4, 9, 14, 19, 23번째 칸에 순서대로 배치!
    const eggSteps = [4, 9, 14, 19, 23];
    const eggNames = ["보라", "남색", "파랑", "초록", "노랑"];
    const eggPositions = eggSteps.map((st, idx) => ({
      step: st,
      r: path[st][0],
      c: path[st][1],
      order: idx,
      name: eggNames[idx]
    }));
    const exitCell = path[24];
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { path, start: path[0], exitCell, eggPositions },
      hints: {
        tier1: `규칙: 체스 나이트(日자) 이동으로 보라→남→파랑→초록→노랑 알을 순서대로 회수하며 25칸을 모두 1번씩 밟아 출구(${exitCell[0] + 1}행 ${exitCell[1] + 1}열)에 도달하세요.`,
        tier2: `초반 3수 경로: ${path.slice(0, 4).map(([r, c]) => `(${r + 1},${c + 1})`).join(" → ")}`,
        tier3: `초반 10수 해독(행,열): ${path.slice(0, 10).map(([r, c]) => `(${r + 1},${c + 1})`).join(" → ")}`
      }
    };
  }

  if (puzzleId === "PIPE_PRESSURE_GRID") {
    // 4원소 밸브(물·불·바람·유황) 각도(0/90/180/270) + 총 압력 한계치 이하 유지
    const vals = [0, 90, 180, 270];
    const target = [pick(vals), pick(vals), pick(vals), pick(vals)];
    const init = target.map((v) => (v + 90) % 360);
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { target, init, elements: ["💧 물 밸브", "🔥 불 밸브", "🌪️ 바람 밸브", "🧪 유황 밸브"] },
      hints: {
        tier1: `규칙: 4원소 파이프의 각도를 맞춰 모든 관을 연결하되 교차 압력이 한계(100 PSI)를 넘지 않게 맞추세요.`,
        tier2: `물·불 밸브 정답 각도: 물 ${target[0]}° / 불 ${target[1]}°`,
        tier3: `전체 밸브 해독: 물 ${target[0]}° · 불 ${target[1]}° · 바람 ${target[2]}° · 유황 ${target[3]}°`
      }
    };
  }

  if (puzzleId === "DRACONIC_BASE_N") {
    // 5, 6, 7, 8진법 중 랜덤 출제!
    const base = pick([5, 6, 7, 8]);
    const syms = ["🌑", "🔥", "⚡", "🐉", "🌋", "☄️", "👑", "⭐"]; // 0..7
    const dragonVal = 3; // 🐉 = 3
    const orangeEggScale = 15; // 주황 알 비늘 가치 = 15
    const bonusAdd = pick([0, 3, 6, 9]);
    const decTotal = dragonVal + orangeEggScale + bonusAdd;
    // base진법 변환
    let tmp = decTotal;
    const digits = [];
    while (tmp > 0) { digits.unshift(tmp % base); tmp = Math.floor(tmp / base); }
    while (digits.length < 3) digits.unshift(0);
    const ansSyms = digits.map((d) => syms[d]);
    // 석판 2 예시: base를 추론할 수 있는 곱셈/덧셈식 (예: 1 + (base-1) = 🔥🌑)
    const hintA = Math.floor(base / 2);
    const hintB = base - hintA;
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { base, syms: syms.slice(0, base), decTotal, bonusAdd, ansDigits: digits, ansSyms, hintA, hintB },
      hints: {
        tier1: `핵심 전제 공개: 오늘의 고대 용언 석판은 [${base}진법]을 사용합니다! (기호 0~${base - 1})`,
        tier2: `중간 계산: 10진수 합계는 ${decTotal}이며, 첫째 자리 기호는 [${ansSyms[0]}]입니다.`,
        tier3: `해독된 3자리 다이얼: ${ansSyms.join(" ")} (${base}진법 ${digits.join("")})`
      }
    };
  }

  if (puzzleId === "MAGIC_SQUARE_3X3") {
    // 3x3 마방진 (기본 1..9에 랜덤 오프셋 +0..+4 적용, 가로/세로/대각선 합 = 15 + 3*offset)
    const offset = randInt(0, 4);
    const baseSq = [8, 1, 6, 3, 5, 7, 4, 9, 2].map((n) => n + offset);
    const magicSum = 15 + 3 * offset;
    // 4칸은 고정 힌트로 공개, 5칸은 유저가 채움
    const fixedIdx = new Set([0, 4, 8, 2]);
    return {
      floor, zone, puzzleId, seed,
      title: PUZZLE_TITLES[puzzleId],
      data: { solution: baseSq, magicSum, fixedIdx: [...fixedIdx], minVal: 1 + offset, maxVal: 9 + offset },
      hints: {
        tier1: `규칙: ${1 + offset}~${9 + offset} 숫자를 중복 없이 배치해 가로·세로·대각선 합이 모두 [${magicSum}]이 되게 하세요.`,
        tier2: `중간 단서: 윗줄 가운데는 [${baseSq[1]}], 왼쪽 가운데는 [${baseSq[3]}]입니다.`,
        tier3: `해독된 마방진: [${baseSq.slice(0, 3).join(", ")}] / [${baseSq.slice(3, 6).join(", ")}] / [${baseSq.slice(6, 9).join(", ")}]`
      }
    };
  }

  // HEARTBEAT_MORSE (12층 최종 보스방 또는 제3구역 랜덤)
  const dirMode = pick(["역순(거꾸로)", "정순(그대로)"]);
  const mkSeq = (len) => Array.from({ length: len }, () => (Math.random() < 0.5 ? "·" : "—"));
  const stages = [mkSeq(3), mkSeq(5), mkSeq(7)];
  const expected = stages.map((st) => (dirMode.startsWith("역순") ? [...st].reverse() : [...st]));
  return {
    floor, zone, puzzleId: "HEARTBEAT_MORSE", seed,
    title: PUZZLE_TITLES.HEARTBEAT_MORSE,
    data: { dirMode, stages, expected, timeLimitSec: 60, hasGreedTrap: floor >= 18 },
    hints: {
      tier1: `규칙: 60초 안에 3단계 모스부호(· 단음 / — 장음)를 [${dirMode}]으로 입력하세요. 봉인 해제 후 '황금 알'은 함정입니다!`,
      tier2: `1단계 정답: ${expected[0].join(" ")} · 2단계 시작 3음: ${expected[1].slice(0, 3).join(" ")}`,
      tier3: `3단계 전체 해독(${dirMode}): ${expected[2].join(" ")}`
    }
  };
}

// ---------- 2. Interactive Hardcore Puzzle Modal Renderer ----------
export function renderHardcorePuzzleModal({
  inst, unlockedTier, dlState,
  openModal, closeModal, showBanner, playTone,
  onSolved, onPenaltyHp, onGreedTrapFail, onSudokuWrongRespawn
}) {
  const { puzzleId, data, hints, floor, title } = inst;
  if (EXTRA_PUZZLE_IDS.includes(puzzleId)) {
    return renderExtraPuzzleModal({ inst, unlockedTier, openModal, showBanner, playTone, onSolved, onPenaltyHp });
  }

  const hintBannerHtml = `
    <div class="dl-tip-list" style="margin-bottom:12px;">
      <b>📜 해독된 고대 힌트 문서 (현재 해금: ${unlockedTier}/3단계)</b><br/>
      ${unlockedTier >= 1 ? `<div>📄 <b>[찢어진 룬 쪽지]</b> ${hints.tier1}</div>` : `<div style="opacity:0.55;">🔒 [찢어진 룬 쪽지] 이 층 몬스터 2~3마리 처치 시 해금</div>`}
      ${unlockedTier >= 2 ? `<div>📘 <b>[불탄 정찰 일지]</b> ${hints.tier2}</div>` : `<div style="opacity:0.55;">🔒 [불탄 정찰 일지] 이 층 몬스터 7마리 누적 처치 시 해금</div>`}
      ${unlockedTier >= 3 ? `<div>📕 <b>[용언 해독 석판]</b> ${hints.tier3}</div>` : `<div style="opacity:0.55;">🔒 [용언 해독 석판] 보스 처치 또는 15마리 누적 처치 시 해금</div>`}
    </div>
  `;

  // 0A. 드래곤 에그 스도쿠 (4x4 / 6x6 / 9x9)
  if (puzzleId === "DRAGON_SUDOKU") {
    const { size, boxR, boxC, solution, puzzle, firstBlank, bestRow, bestBox } = data;
    // 현재 보드 (힌트 문서 자동 채움 반영!)
    const cur = puzzle.map((row) => [...row]);
    const fixed = puzzle.map((row) => row.map((v) => v !== 0));
    if (unlockedTier >= 1 && firstBlank) {
      cur[firstBlank[0]][firstBlank[1]] = solution[firstBlank[0]][firstBlank[1]];
      fixed[firstBlank[0]][firstBlank[1]] = true;
    }
    if (unlockedTier >= 2) {
      for (let c = 0; c < size; c++) { cur[bestRow][c] = solution[bestRow][c]; fixed[bestRow][c] = true; }
    }
    if (unlockedTier >= 3 && bestBox) {
      const [br, bc] = bestBox;
      for (let r = br * boxR; r < (br + 1) * boxR; r++) {
        for (let c = bc * boxC; c < (bc + 1) * boxC; c++) {
          cur[r][c] = solution[r][c]; fixed[r][c] = true;
        }
      }
    }
    let selectedSym = 1;
    const cellPx = size === 9 ? 42 : size === 6 ? 54 : 66;
    const symHtml = (val) => {
      if (!val) return "";
      const s = SUDOKU_SYMBOLS[val - 1];
      if (!s) return String(val);
      if (s.img) return `<img src="${s.img}" alt="${s.name}" style="width:${Math.round(cellPx * 0.68)}px;height:${Math.round(cellPx * 0.68)}px;object-fit:contain;pointer-events:none;" />`;
      return `<span style="font-size:${Math.round(cellPx * 0.5)}px;color:${s.color};font-weight:900;">${s.text}</span>`;
    };

    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🥚 ${floor}F · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
          가로줄·세로줄·<b>${boxR}×${boxC} 구역</b>에 같은 용의 알이 겹치지 않게 봉인석 마킹으로 배치하세요! (인벤토리 알 소모 없음 · 오답 시 함정 발동)
        </p>
        <div id="dlSdkPalette" style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-bottom:10px;"></div>
        <div id="dlSdkGrid" style="display:grid;grid-template-columns:repeat(${size},${cellPx}px);gap:2px;justify-content:center;margin-bottom:10px;"></div>
        <div id="dlSdkMsg" style="min-height:20px;font-size:12.5px;font-weight:800;color:#fca5a5;margin-bottom:8px;"></div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button type="button" class="dl-btn dl-btn-gold" id="dlSdkSubmit">🔓 스도쿠 봉인 해제 검증</button>
        </div>
      </div>
    `);

    const conflictCells = new Set();

    const renderPalette = () => {
      const pal = box.querySelector("#dlSdkPalette");
      pal.innerHTML = Array.from({ length: size }, (_, i) => i + 1).map((id) => {
        const s = SUDOKU_SYMBOLS[id - 1];
        return `<button type="button" class="dl-rune-btn ${selectedSym === id ? "active" : ""}" data-sym="${id}" style="min-width:46px;height:46px;padding:2px;display:grid;place-items:center;" title="${s.name}">${symHtml(id)}</button>`;
      }).join("") + `<button type="button" class="dl-rune-btn ${selectedSym === 0 ? "active" : ""}" data-sym="0" style="min-width:46px;height:46px;font-size:12px;">지우기</button>`;
      pal.querySelectorAll("[data-sym]").forEach((b) => {
        b.addEventListener("click", () => { selectedSym = Number(b.dataset.sym); renderPalette(); });
      });
    };

    const renderGrid = () => {
      const grid = box.querySelector("#dlSdkGrid");
      grid.innerHTML = "";
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const isFix = fixed[r][c];
          const isConflict = conflictCells.has(`${r},${c}`);
          const bRight = (c + 1) % boxC === 0 && c < size - 1 ? "3px solid #f97316" : "1px solid rgba(255,255,255,0.16)";
          const bBottom = (r + 1) % boxR === 0 && r < size - 1 ? "3px solid #f97316" : "1px solid rgba(255,255,255,0.16)";
          const b = document.createElement("button");
          b.type = "button";
          b.style.cssText = `width:${cellPx}px;height:${cellPx}px;padding:0;display:grid;place-items:center;border:${isConflict ? "2px solid #ef4444" : "1px solid rgba(255,255,255,0.16)"};border-right:${bRight};border-bottom:${bBottom};border-radius:6px;background:${isConflict ? "rgba(239,68,68,0.32)" : isFix ? "rgba(251,146,60,0.2)" : "rgba(18,8,8,0.85)"};cursor:${isFix ? "default" : "pointer"};`;
          b.innerHTML = symHtml(cur[r][c]);
          if (!isFix) {
            b.addEventListener("click", () => {
              cur[r][c] = selectedSym;
              conflictCells.clear();
              const msgEl = box.querySelector("#dlSdkMsg");
              if (msgEl) msgEl.textContent = "";
              playTone?.(420 + selectedSym * 35, 0.05, "sine", 0.07);
              renderGrid();
            });
          }
          grid.appendChild(b);
        }
      }
    };
    renderPalette();
    renderGrid();

    box.querySelector("#dlSdkSubmit").addEventListener("click", () => {
      conflictCells.clear();
      const reasons = [];
      let emptyCnt = 0;
      for (let r = 0; r < size; r++) {
        const seen = new Map();
        for (let c = 0; c < size; c++) {
          const v = cur[r][c];
          if (!v) { emptyCnt++; conflictCells.add(`${r},${c}`); continue; }
          if (seen.has(v)) {
            conflictCells.add(`${r},${c}`);
            conflictCells.add(`${r},${seen.get(v)}`);
            reasons.push(`${r + 1}행 중복`);
          } else seen.set(v, c);
        }
      }
      for (let c = 0; c < size; c++) {
        const seen = new Map();
        for (let r = 0; r < size; r++) {
          const v = cur[r][c];
          if (!v) continue;
          if (seen.has(v)) {
            conflictCells.add(`${r},${c}`);
            conflictCells.add(`${seen.get(v)},${c}`);
            reasons.push(`${c + 1}열 중복`);
          } else seen.set(v, r);
        }
      }
      for (let br = 0; br < size / boxR; br++) {
        for (let bc = 0; bc < size / boxC; bc++) {
          const seen = new Map();
          for (let r = br * boxR; r < (br + 1) * boxR; r++) {
            for (let c = bc * boxC; c < (bc + 1) * boxC; c++) {
              const v = cur[r][c];
              if (!v) continue;
              if (seen.has(v)) {
                conflictCells.add(`${r},${c}`);
                conflictCells.add(seen.get(v));
                reasons.push(`(${br + 1},${bc + 1}) 구역 중복`);
              } else seen.set(v, `${r},${c}`);
            }
          }
        }
      }
      if (emptyCnt === 0 && conflictCells.size === 0) {
        onSolved(floor, `🥚 ${size}×${size} 드래곤 에그 스도쿠 완벽 해독!`);
      } else {
        const uniqReasons = [...new Set(reasons)].slice(0, 3);
        const detail = emptyCnt > 0 ? `빈칸 ${emptyCnt}개가 남아 있습니다.` : `중복 발견: ${uniqReasons.join(", ")} (빨간 칸을 수정하세요!)`;
        const msgEl = box.querySelector("#dlSdkMsg");
        if (msgEl) msgEl.textContent = `💥 오답! ${detail} (체력 -20% & 몬스터 리젠)`;
        renderGrid();
        onPenaltyHp?.(0.2, `💥 스도쿠 오답! ${detail}`);
        onSudokuWrongRespawn?.();
      }
    });
    return;
  }

  // 0B. 드래곤 지뢰찾기 (6x6)
  if (puzzleId === "DRAGON_MINESWEEPER") {
    const { size, mineCount, mineList, counts } = data;
    const revealed = Array.from({ length: size }, () => Array(size).fill(false));
    const flagged = Array.from({ length: size }, () => Array(size).fill(false));
    const autoFlagged = new Set();
    // 사냥 힌트 티어만큼 지뢰 1~3곳 자동 깃발 표시!
    for (let i = 0; i < Math.min(unlockedTier, mineList.length); i++) {
      flagged[mineList[i][0]][mineList[i][1]] = true;
      autoFlagged.add(`${mineList[i][0]},${mineList[i][1]}`);
    }
    const floodOpen = (r, c) => {
      if (r < 0 || r >= size || c < 0 || c >= size || revealed[r][c] || flagged[r][c]) return;
      revealed[r][c] = true;
      if (counts[r][c] === 0) {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) floodOpen(r + dr, c + dc);
      }
    };
    // 시작 시 안전 구역(0칸 우선, 없으면 첫 안전칸) 1곳을 자동 개방해 바로 숫자 추리 가능!
    let startOpened = false;
    for (let r = 0; r < size && !startOpened; r++) {
      for (let c = 0; c < size && !startOpened; c++) {
        if (counts[r][c] === 0) { floodOpen(r, c); startOpened = true; }
      }
    }
    if (!startOpened) {
      for (let r = 0; r < size && !startOpened; r++) {
        for (let c = 0; c < size && !startOpened; c++) {
          if (counts[r][c] > 0) { floodOpen(r, c); startOpened = true; }
        }
      }
    }

    let flagMode = false;
    const safeTotal = size * size - mineCount;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>💣 ${floor}F · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
          숫자 주변 8칸의 폭발 화염 알(<b>지뢰 ${mineCount}개</b>)을 피해 안전한 <b>${safeTotal}칸</b>을 모두 여세요!<br/>
          💡 <b>[🔍 칸 열기]</b>로 안전 칸을 클릭해 열고, 지뢰로 의심되는 칸만 우클릭 또는 <b>[🚩 깃발 표시]</b>로 표시하세요.
        </p>
        <div style="display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
          <button type="button" class="dl-btn dl-btn-gold" id="dlMsOpenTab">🔍 칸 열기 (선택됨)</button>
          <button type="button" class="dl-btn" id="dlMsFlagTab">🚩 깃발 꽂기</button>
          <button type="button" class="dl-btn dl-btn-exit" id="dlMsClearFlags">깃발 초기화</button>
          <span id="dlMsProg" style="font-size:12px;font-weight:800;color:#fde047;">열린 칸: 0 / ${safeTotal}</span>
        </div>
        <div id="dlMineGrid" style="display:grid;grid-template-columns:repeat(6,50px);gap:4px;justify-content:center;"></div>
      </div>
    `);
    const syncTabs = () => {
      const openTab = box.querySelector("#dlMsOpenTab");
      const flagTab = box.querySelector("#dlMsFlagTab");
      openTab.className = `dl-btn ${!flagMode ? "dl-btn-gold" : ""}`;
      openTab.textContent = !flagMode ? "🔍 칸 열기 (선택됨)" : "🔍 칸 열기";
      flagTab.className = `dl-btn ${flagMode ? "dl-btn-gold" : ""}`;
      flagTab.textContent = flagMode ? "🚩 깃발 꽂기 (선택됨)" : "🚩 깃발 꽂기";
    };
    const renderMine = () => {
      let opened = 0;
      const grid = box.querySelector("#dlMineGrid");
      grid.innerHTML = "";
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (revealed[r][c]) opened++;
          const b = document.createElement("button");
          b.type = "button";
          const rev = revealed[r][c];
          const flg = flagged[r][c];
          b.style.cssText = `width:50px;height:48px;border-radius:8px;font-size:16px;font-weight:900;border:1px solid ${rev ? "rgba(74,222,128,0.5)" : "rgba(251,146,60,0.45)"};background:${rev ? "rgba(34,197,94,0.22)" : flg ? "rgba(239,68,68,0.28)" : "rgba(68,24,14,0.72)"};color:${rev ? "#fef08a" : "#fff"};cursor:pointer;`;
          b.textContent = rev ? (counts[r][c] === 0 ? "·" : String(counts[r][c])) : flg ? "🚩" : "";
          b.addEventListener("contextmenu", (e) => { e.preventDefault(); if (!rev) { flagged[r][c] = !flagged[r][c]; renderMine(); } });
          b.addEventListener("click", () => {
            if (rev) return;
            if (flagMode) { flagged[r][c] = !flagged[r][c]; renderMine(); return; }
            if (flg) { showBanner("🚩 깃발이 꽂힌 칸입니다. 열려면 먼저 우클릭 또는 [깃발 초기화]로 깃발을 해제하세요.", 2200); return; }
            if (counts[r][c] === -1) {
              onPenaltyHp?.(0.25, "💥 폭발 화염 알을 밟았습니다! (체력 25% 피해 & 보드 초기화)");
              for (let rr = 0; rr < size; rr++) for (let cc = 0; cc < size; cc++) revealed[rr][cc] = false;
              let reopened = false;
              for (let rr = 0; rr < size && !reopened; rr++) {
                for (let cc = 0; cc < size && !reopened; cc++) {
                  if (counts[rr][cc] === 0) { floodOpen(rr, cc); reopened = true; }
                }
              }
              if (!reopened) {
                for (let rr = 0; rr < size && !reopened; rr++) {
                  for (let cc = 0; cc < size && !reopened; cc++) {
                    if (counts[rr][cc] > 0) { floodOpen(rr, cc); reopened = true; }
                  }
                }
              }
              renderMine();
              return;
            }
            floodOpen(r, c);
            playTone?.(520, 0.05, "sine", 0.08);
            renderMine();
          });
          grid.appendChild(b);
        }
      }
      box.querySelector("#dlMsProg").textContent = `열린 칸: ${opened} / ${safeTotal}`;
      if (opened >= safeTotal) onSolved(floor, "💣 드래곤 지뢰찾기 완벽 돌파!");
    };
    box.querySelector("#dlMsOpenTab").addEventListener("click", () => { flagMode = false; syncTabs(); });
    box.querySelector("#dlMsFlagTab").addEventListener("click", () => { flagMode = true; syncTabs(); });
    box.querySelector("#dlMsClearFlags").addEventListener("click", () => {
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        if (!autoFlagged.has(`${r},${c}`)) flagged[r][c] = false;
      }
      flagMode = false;
      syncTabs();
      renderMine();
    });
    renderMine();
    return;
  }

  // 0C. 드래곤 네모네모 로직 (5x5 Nonogram)
  if (puzzleId === "DRAGON_NONOGRAM") {
    const { patternName, grid: ans, rowClues, colClues } = data;
    const cur = Array.from({ length: 5 }, (_, r) =>
      r < unlockedTier ? [...ans[r]] : [0, 0, 0, 0, 0]
    );
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🖼️ ${floor}F · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 10px;font-size:12px;color:#fed7aa;">
          가로·세로 숫자 힌트에 맞춰 용의 알을 배치해 숨겨진 고대 문양을 완성하세요! (힌트 문서 티어만큼 윗줄 자동 완성)
        </p>
        <div id="dlNonoWrap" style="display:inline-grid;grid-template-columns:68px repeat(5,48px);gap:4px;align-items:center;justify-items:center;margin-bottom:10px;"></div>
        <div id="dlNonoMsg" style="min-height:20px;font-size:12.5px;font-weight:800;color:#fca5a5;margin-bottom:8px;"></div>
        <div><button type="button" class="dl-btn dl-btn-gold" id="dlNonoSubmit">🔓 문양 완성 검증</button></div>
      </div>
    `);
    const renderNono = () => {
      const wrap = box.querySelector("#dlNonoWrap");
      wrap.innerHTML = "";
      wrap.appendChild(document.createElement("div"));
      for (let c = 0; c < 5; c++) {
        const ch = document.createElement("div");
        ch.style.cssText = "font-size:12px;font-weight:900;color:#fde047;line-height:1.25;";
        ch.innerHTML = colClues[c].join("<br/>");
        wrap.appendChild(ch);
      }
      for (let r = 0; r < 5; r++) {
        const rh = document.createElement("div");
        rh.style.cssText = "font-size:12px;font-weight:900;color:#fdba74;text-align:right;width:100%;padding-right:6px;";
        rh.textContent = rowClues[r].join(" ");
        wrap.appendChild(rh);
        for (let c = 0; c < 5; c++) {
          const on = cur[r][c] === 1;
          const b = document.createElement("button");
          b.type = "button";
          b.style.cssText = `width:48px;height:48px;border-radius:8px;border:1px solid ${on ? "#fde047" : "rgba(255,255,255,0.2)"};background:${on ? "rgba(249,115,22,0.55)" : "rgba(18,8,8,0.8)"};cursor:pointer;display:grid;place-items:center;`;
          b.innerHTML = on ? `<img src="${SPRITE_BASE}egg_red.png" style="width:32px;height:32px;object-fit:contain;" />` : "";
          b.addEventListener("click", () => {
            cur[r][c] = on ? 0 : 1;
            playTone?.(on ? 320 : 520, 0.05, "sine", 0.07);
            renderNono();
          });
          wrap.appendChild(b);
        }
      }
    };
    renderNono();
    box.querySelector("#dlNonoSubmit").addEventListener("click", () => {
      const ok = cur.every((row, r) => row.every((v, c) => v === ans[r][c]));
      if (ok) onSolved(floor, `🖼️ 네모네모 로직 [${patternName}] 문양 완성!`);
      else {
        const wrongRows = cur.map((row, r) => (row.every((v, c) => v === ans[r][c]) ? null : `${r + 1}행`)).filter(Boolean);
        const msg = `⚠️ 배열 불일치 (${wrongRows.slice(0, 3).join(", ")}) — 숫자 힌트를 다시 확인하세요! (체력 -18%)`;
        const mEl = box.querySelector("#dlNonoMsg");
        if (mEl) mEl.textContent = msg;
        onPenaltyHp?.(0.18, msg);
      }
    });
    return;
  }

  // 1. 열전도 가마솥 평형
  if (puzzleId === "CAULDRON_THERMAL") {
    let temps = [...data.initTemps];
    const potNames = ["A 가마솥 (물)", "B 가마솥 (기름)", "C 가마솥 (수은)"];
    let selectedPot = 0;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🔥 ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box">
        <p style="margin:0 0 10px;font-size:12.5px;color:#fed7aa;">
          세 가마솥의 온도를 모두 정확히 <b style="color:#fde047;">${data.target}°C</b>로 맞추세요!<br/>
          ⚠️ 한 가마솥에 알을 넣으면 <b>양옆 인접 가마솥에도 절반(소수점 버림) 열기</b>가 전도됩니다. 초과 시 증기 폭발(HP -30%)!
        </p>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;" id="dlPotRow"></div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="dl-btn" data-egg-d="10">🟣 보라 알 (+10°C / 인접 +5)</button>
          <button type="button" class="dl-btn" data-egg-d="25">🔵 남색 알 (+25°C / 인접 +12)</button>
          <button type="button" class="dl-btn dl-btn-cyan" data-egg-d="40">💧 파란 알 (+40°C / 인접 +20)</button>
          <button type="button" class="dl-btn dl-btn-exit" id="dlPotReset">초기화</button>
        </div>
      </div>
    `);
    const renderPots = () => {
      const row = box.querySelector("#dlPotRow");
      row.innerHTML = temps.map((t, i) => `
        <button type="button" class="dl-rune-btn ${selectedPot === i ? "active" : ""}" data-pot="${i}" style="width:100%;height:78px;font-size:13px;">
          ${potNames[i]}<br/><b style="font-size:20px;color:${t === data.target ? "#86efac" : t > data.target ? "#f87171" : "#fde047"};">${t}°C</b>
        </button>
      `).join("");
      row.querySelectorAll("[data-pot]").forEach((b) => {
        b.addEventListener("click", () => { selectedPot = Number(b.dataset.pot); renderPots(); });
      });
    };
    renderPots();
    box.querySelectorAll("[data-egg-d]").forEach((b) => {
      b.addEventListener("click", () => {
        const d = Number(b.dataset.eggD);
        const half = Math.floor(d / 2);
        temps[selectedPot] += d;
        if (selectedPot > 0) temps[selectedPot - 1] += half;
        if (selectedPot < 2) temps[selectedPot + 1] += half;
        playTone?.(420 + d * 4, 0.08, "triangle", 0.09);
        if (temps.every((v) => v === data.target)) {
          onSolved(floor, "열역학 평형 완벽 달성!");
        } else if (temps.some((v) => v > data.target)) {
          onPenaltyHp?.(0.3, "💥 가마솥 증기 폭발! 온도가 초과되어 체력 30% 피해 & 초기화!");
          temps = [...data.initTemps];
          renderPots();
        } else {
          renderPots();
        }
      });
    });
    box.querySelector("#dlPotReset").addEventListener("click", () => { temps = [...data.initTemps]; renderPots(); });
    return;
  }

  // 2. 거짓말쟁이 용 석상 & 방위각 5초 전진
  if (puzzleId === "LIAR_STATUES") {
    let chosenDir = null;
    let walkSec = 0;
    let walkTimer = null;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🗿 ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box">
        <p style="margin:0 0 10px;font-size:12.5px;color:#fed7aa;">
          4마리 용 석상 중 <b>정확히 2마리는 진실, 2마리는 거짓</b>만 말합니다.<br/>
          논리 추리로 진짜 출구 방향을 찾은 뒤, 해당 방위각으로 <b>5초간 전진(GPS/나침반 또는 방향 유지)</b>하세요!
        </p>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:12px;">
          ${data.statements.map((s) => `
            <div class="dl-mission-box" style="font-size:12px;">
              <b>🐉 ${s.dir} 용</b><br/>${s.text}
            </div>
          `).join("")}
        </div>
        <div class="dl-rune-row" id="dlDirBtns">
          ${["동쪽", "서쪽", "남쪽", "북쪽"].map((d) => `<button type="button" class="dl-rune-btn" data-dir="${d}" style="width:94px;font-size:15px;">🧭 ${d}</button>`).join("")}
        </div>
        <div id="dlCompassStep" style="display:none;text-align:center;margin-top:10px;">
          <div style="font-size:13px;color:#86efac;margin-bottom:8px;" id="dlCompassTxt">🧭 선택 방향 전진: 0 / 5초</div>
          <button type="button" class="dl-btn dl-btn-gold" id="dlHoldWalkBtn">🚶 선택한 방위각으로 5초간 전진 (누르고 있기)</button>
        </div>
      </div>
    `);
    box.querySelectorAll("[data-dir]").forEach((b) => {
      b.addEventListener("click", () => {
        const d = b.dataset.dir;
        if (d !== data.answerDir) {
          onPenaltyHp?.(0.2, `⚠️ [${d}]은(는) 거짓말쟁이의 함정입니다! (체력 20% 피해)`);
          return;
        }
        chosenDir = d;
        playTone?.(620, 0.12, "triangle", 0.1);
        box.querySelector("#dlCompassStep").style.display = "block";
        box.querySelector("#dlCompassTxt").textContent = `✅ 논리 추리 성공! 이제 [${d}] 방위각으로 5초간 전진하세요 (0 / 5초)`;
      });
    });
    const holdBtn = box.querySelector("#dlHoldWalkBtn");
    const stopWalk = () => { if (walkTimer) { clearInterval(walkTimer); walkTimer = null; } };
    holdBtn.addEventListener("pointerdown", () => {
      if (!chosenDir || walkTimer) return;
      walkTimer = setInterval(() => {
        const bd = document.getElementById("dlModalBackdrop");
        if (!bd?.classList.contains("open")) { stopWalk(); return; }
        walkSec += 0.25;
        box.querySelector("#dlCompassTxt").textContent = `🧭 [${chosenDir}] 방위각 전진 중... ${Math.min(5, walkSec).toFixed(1)} / 5.0초`;
        if (walkSec >= 5) {
          stopWalk();
          onSolved(floor, `거짓말 석상 추리 + ${chosenDir} 방위각 5초 돌파!`);
        }
      }, 250);
    });
    holdBtn.addEventListener("pointerup", stopWalk);
    holdBtn.addEventListener("pointerleave", stopWalk);
    return;
  }

  // 3. 소수 톱니바퀴 방정식 (알 희생 딜레마)
  if (puzzleId === "PRIME_GEARS") {
    let counts = { purple: 0, indigo: 0, blue: 0 };
    const totalRot = () => counts.purple * 3 + counts.indigo * 7 + counts.blue * 13;
    const scaleLoss = () => counts.purple * 1 + counts.indigo * 2 + counts.blue * 3;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>⚙️ ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box">
        <p style="margin:0 0 10px;font-size:12.5px;color:#fed7aa;">
          목표 회전수 <b style="color:#fde047;font-size:15px;">${data.target}회전</b>을 정확히 맞추세요!<br/>
          💡 <b>알 희생 딜레마:</b> 파란 알(+13)을 쓰면 쉽지만 비늘 가치가 높고, <b>파란 알 0개(천재의 길)</b>로 풀면 비늘 +5 보너스!
        </p>
        <div style="text-align:center;font-size:20px;font-weight:900;color:#fde047;margin-bottom:10px;" id="dlGearTxt">
          현재 회전수: 0 / ${data.target} (예상 비늘 가치: 0)
        </div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="dl-btn" data-g="purple">🟣 보라 알 (+3회전 · 비늘1)</button>
          <button type="button" class="dl-btn" data-g="indigo">🔵 남색 알 (+7회전 · 비늘2)</button>
          <button type="button" class="dl-btn dl-btn-cyan" data-g="blue">💧 파란 알 (+13회전 · 비늘3)</button>
          <button type="button" class="dl-btn dl-btn-exit" id="dlGearReset">초기화</button>
        </div>
      </div>
    `);
    const sync = () => {
      const r = totalRot();
      box.querySelector("#dlGearTxt").textContent = `현재 회전수: ${r} / ${data.target} (보라 ${counts.purple} · 남 ${counts.indigo} · 파랑 ${counts.blue} | 비늘가치 ${scaleLoss()})`;
      if (r === data.target) {
        const isGenius = counts.blue === 0;
        if (isGenius && dlState) dlState.scales += 5;
        onSolved(floor, isGenius ? "🌟 천재의 길 달성! 파란 알 보존 보너스 [용의 비늘 +5]!" : "톱니바퀴 방정식 해제!");
      } else if (r > data.target) {
        onPenaltyHp?.(0.15, "💥 톱니 과회전! 기어가 역회전하며 초기화되었습니다.");
        counts = { purple: 0, indigo: 0, blue: 0 };
        sync();
      }
    };
    box.querySelectorAll("[data-g]").forEach((b) => {
      b.addEventListener("click", () => { counts[b.dataset.g]++; playTone?.(480, 0.07, "triangle", 0.08); sync(); });
    });
    box.querySelector("#dlGearReset").addEventListener("click", () => { counts = { purple: 0, indigo: 0, blue: 0 }; sync(); });
    return;
  }

  // 4. 무게 천칭 역산
  if (puzzleId === "ORE_BALANCE") {
    let kg = 0;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>⚖️ ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 10px;font-size:13px;color:#fed7aa;">미지의 용암 광석 무게 <b style="color:#fde047;">${data.targetKg} kg</b>과 양팔 저울을 정확히 수평으로 맞추세요!</p>
        <div style="font-size:20px;font-weight:900;color:#86efac;margin-bottom:12px;" id="dlOreTxt">현재 무게: 0 kg / 목표: ${data.targetKg} kg</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="dl-btn" data-kg="2">🟣 보라 알 (+2kg)</button>
          <button type="button" class="dl-btn" data-kg="5">🔵 남색 알 (+5kg)</button>
          <button type="button" class="dl-btn dl-btn-cyan" data-kg="9">💧 파란 알 (+9kg)</button>
          <button type="button" class="dl-btn dl-btn-exit" id="dlOreReset">초기화</button>
        </div>
      </div>
    `);
    box.querySelectorAll("[data-kg]").forEach((b) => {
      b.addEventListener("click", () => {
        kg += Number(b.dataset.kg);
        box.querySelector("#dlOreTxt").textContent = `현재 무게: ${kg} kg / 목표: ${data.targetKg} kg`;
        if (kg === data.targetKg) onSolved(floor, "천칭 역산 수평 달성!");
        else if (kg > data.targetKg) { kg = 0; playTone?.(160, 0.12, "sawtooth", 0.08); box.querySelector("#dlOreTxt").textContent = `⚠️ 무게 초과 초기화! (목표 ${data.targetKg} kg)`; }
      });
    });
    box.querySelector("#dlOreReset").addEventListener("click", () => { kg = 0; box.querySelector("#dlOreTxt").textContent = `현재 무게: 0 kg / 목표: ${data.targetKg} kg`; });
    return;
  }

  // 5. 산성 용액 pH 중화 적정
  if (puzzleId === "PH_TITRATION") {
    let ph = data.initPh;
    let lastDelta = 0;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🧪 ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 10px;font-size:12.5px;color:#fed7aa;">
          현재 산성 용액 <b>pH ${data.initPh.toFixed(1)}</b>을 정확히 <b style="color:#86efac;">pH ${data.targetPh.toFixed(1)}</b>으로 중화하세요!<br/>
          pH 12 이상(강염기) 또는 0.5 이하가 되면 용액이 끓어오릅니다(HP -25% + 초기화).
        </p>
        <div style="font-size:24px;font-weight:900;color:#fde047;margin-bottom:12px;" id="dlPhTxt">현재 pH: ${ph.toFixed(1)} / 목표: ${data.targetPh.toFixed(1)}</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="dl-btn" id="dlPhGreen">🟢 초록 알 (pH +2.5)</button>
          <button type="button" class="dl-btn dl-btn-cyan" id="dlPhBlue">💧 파란 알 (현재 pH ÷ 2)</button>
          <button type="button" class="dl-btn dl-btn-gold" id="dlPhIndigo">🔵 남색 촉매 (직전 변화량 ×2)</button>
          <button type="button" class="dl-btn dl-btn-exit" id="dlPhReset">초기화</button>
        </div>
      </div>
    `);
    const checkPh = () => {
      ph = Math.round(ph * 100) / 100;
      box.querySelector("#dlPhTxt").textContent = `현재 pH: ${ph.toFixed(1)} / 목표: ${data.targetPh.toFixed(1)}`;
      if (Math.abs(ph - data.targetPh) < 0.05) {
        onSolved(floor, `pH ${data.targetPh.toFixed(1)} 완벽 중화 성공!`);
      } else if (ph >= 12 || ph <= 0.5) {
        onPenaltyHp?.(0.25, "☣️ 강염기/강산 폭주! 용액이 끓어올라 체력 25% 피해 & 초기화!");
        ph = data.initPh; lastDelta = 0;
        box.querySelector("#dlPhTxt").textContent = `현재 pH: ${ph.toFixed(1)} / 목표: ${data.targetPh.toFixed(1)}`;
      }
    };
    box.querySelector("#dlPhGreen").addEventListener("click", () => { lastDelta = 2.5; ph += 2.5; playTone?.(480, 0.08, "sine", 0.09); checkPh(); });
    box.querySelector("#dlPhBlue").addEventListener("click", () => { lastDelta = -(ph / 2); ph = ph / 2; playTone?.(360, 0.08, "sine", 0.09); checkPh(); });
    box.querySelector("#dlPhIndigo").addEventListener("click", () => {
      if (!lastDelta) { showBanner("먼저 초록 또는 파란 알을 1개 투입해야 촉매가 작동합니다!", 2000); return; }
      ph += lastDelta; playTone?.(640, 0.08, "triangle", 0.09); checkPh();
    });
    box.querySelector("#dlPhReset").addEventListener("click", () => { ph = data.initPh; lastDelta = 0; checkPh(); });
    return;
  }

  // 6. 스펙트럼 분광기 & 6거울 미로
  if (puzzleId === "PRISM_REFRACTION") {
    const angles = [...data.initAngles];
    const choices = [30, 45, 60, 90];
    let filterOn = false;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>✨ ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box">
        <p style="margin:0 0 10px;font-size:12.5px;color:#fed7aa;">
          1단계: <b>노란 알(빨강+초록 분리) + 파란 알(보라 합성)</b>을 분광기에 겹쳐 넣으세요.<br/>
          2단계: 6개의 회전 거울(30°/45°/60°/90°)을 목표 각도로 정렬해 4개 수정구를 동시 점등하세요!
        </p>
        <div style="text-align:center;margin-bottom:10px;">
          <button type="button" class="dl-btn dl-btn-gold" id="dlFilterBtn">🌈 분광기에 노랑+파랑 알 결합</button>
        </div>
        <div class="dl-rune-row" id="dlMirror6Row" style="opacity:0.4;pointer-events:none;"></div>
      </div>
    `);
    const renderM = () => {
      const row = box.querySelector("#dlMirror6Row");
      let okCnt = 0;
      row.innerHTML = angles.map((a, i) => {
        const ok = a === data.targetAngles[i];
        if (ok) okCnt++;
        return `<button type="button" class="dl-rune-btn ${ok ? "active" : ""}" data-m="${i}" style="width:94px;font-size:13px;">거울 ${i + 1}<br/><b>${a}°</b>${ok ? " ✨" : ""}</button>`;
      }).join("");
      row.querySelectorAll("[data-m]").forEach((b) => {
        b.addEventListener("click", () => {
          const idx = Number(b.dataset.m);
          angles[idx] = choices[(choices.indexOf(angles[idx]) + 1) % choices.length];
          playTone?.(520 + idx * 45, 0.06, "sine", 0.08);
          renderM();
        });
      });
      if (filterOn && okCnt === 6) onSolved(floor, "스펙트럼 4수정구 동시 공명 성공!");
    };
    renderM();
    box.querySelector("#dlFilterBtn").addEventListener("click", (e) => {
      filterOn = true;
      e.target.textContent = "✅ RGB/CMY 분광 필터 결합 완료!";
      e.target.disabled = true;
      const row = box.querySelector("#dlMirror6Row");
      row.style.opacity = "1"; row.style.pointerEvents = "auto";
    });
    return;
  }

  // 7. 체스 나이트 투어 5x5 용암 발판
  if (puzzleId === "KNIGHTS_TOUR_5X5") {
    let trail = [[data.start[0], data.start[1]]];
    let collectedOrder = 0;
    const eggMap = new Map(data.eggPositions.map((e) => [`${e.r},${e.c}`, e]));
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>♞ ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;color:#fed7aa;">
          나이트(日자) 이동으로 <b>보라→남→파랑→초록→노랑</b> 순서대로 알을 회수하며 <b>25칸 모두</b> 밟아 🚪출구에 도달하세요!
        </p>
        <div id="dlKtStatus" style="font-size:13px;font-weight:800;color:#fde047;margin-bottom:8px;">방문: 1 / 25칸 · 회수 알: 0 / 5</div>
        <div id="dlKtGrid" style="display:grid;grid-template-columns:repeat(5,56px);gap:5px;justify-content:center;margin-bottom:10px;"></div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button type="button" class="dl-btn" id="dlKtUndo">↩️ 한 수 무르기</button>
          <button type="button" class="dl-btn dl-btn-exit" id="dlKtReset">초기화</button>
        </div>
      </div>
    `);
    const isKnightMove = (r1, c1, r2, c2) => {
      const dr = Math.abs(r1 - r2), dc = Math.abs(c1 - c2);
      return (dr === 2 && dc === 1) || (dr === 1 && dc === 2);
    };
    const renderGrid = () => {
      const [cr, cc] = trail[trail.length - 1];
      const visited = new Set(trail.map(([r, c]) => `${r},${c}`));
      const grid = box.querySelector("#dlKtGrid");
      grid.innerHTML = "";
      box.querySelector("#dlKtStatus").textContent = `방문: ${trail.length} / 25칸 · 회수 알: ${collectedOrder} / 5 ${collectedOrder < 5 ? `(다음 목표: ${collectedOrder + 1}번 ${data.eggPositions[collectedOrder]?.name})` : "(이제 🚪출구로!)"}`;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const key = `${r},${c}`;
          const isCur = r === cr && c === cc;
          const isVis = visited.has(key);
          const canMove = !isVis && isKnightMove(cr, cc, r, c);
          const egg = eggMap.get(key);
          const isExit = r === data.exitCell[0] && c === data.exitCell[1];
          const b = document.createElement("button");
          b.type = "button";
          b.style.cssText = `width:56px;height:52px;border-radius:9px;font-size:11px;font-weight:900;cursor:${canMove ? "pointer" : "default"};border:2px solid ${isCur ? "#fde047" : canMove ? "#4ade80" : "rgba(255,255,255,0.14)"};background:${isCur ? "#ea580c" : isVis ? "#1c1917" : canMove ? "rgba(34,197,94,0.22)" : "rgba(124,45,18,0.35)"};color:#fff;`;
          b.innerHTML = isCur ? "♞" : isVis ? "🔥" : egg ? `🥚${egg.order + 1}<br/>${egg.name}` : isExit ? "🚪출구" : `${r + 1},${c + 1}`;
          if (canMove) {
            b.addEventListener("click", () => {
              if (egg && egg.order !== collectedOrder) {
                showBanner(`⚠️ 알 회수 순서가 틀렸습니다! (${egg.order + 1}번 ${egg.name} 알보다 이전 알을 먼저 회수하세요)`, 2200);
                return;
              }
              if (egg) collectedOrder++;
              trail.push([r, c]);
              playTone?.(420 + trail.length * 14, 0.05, "triangle", 0.08);
              if (trail.length === 25 && isExit && collectedOrder === 5) {
                onSolved(floor, "♞ 5×5 나이트 투어 해밀턴 경로 완벽 제패!");
              } else {
                renderGrid();
              }
            });
          }
          grid.appendChild(b);
        }
      }
    };
    renderGrid();
    box.querySelector("#dlKtUndo").addEventListener("click", () => {
      if (trail.length <= 1) return;
      const [lr, lc] = trail.pop();
      const egg = eggMap.get(`${lr},${lc}`);
      if (egg && collectedOrder > 0) collectedOrder--;
      renderGrid();
    });
    box.querySelector("#dlKtReset").addEventListener("click", () => {
      trail = [[data.start[0], data.start[1]]];
      collectedOrder = 0;
      renderGrid();
    });
    return;
  }

  // 8. 4원소 연금술 파이프 회로
  if (puzzleId === "PIPE_PRESSURE_GRID") {
    const cur = [...data.init];
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🔧 ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 10px;font-size:12.5px;color:#fed7aa;">물·불·바람·유황 4개 밸브를 회전시켜 모든 원소 파이프를 녹색 압력 공명 상태로 연결하세요!</p>
        <div class="dl-rune-row" id="dlPipeRow"></div>
      </div>
    `);
    const renderP = () => {
      const row = box.querySelector("#dlPipeRow");
      let ok = 0;
      row.innerHTML = cur.map((ang, i) => {
        const match = ang === data.target[i];
        if (match) ok++;
        return `<button type="button" class="dl-rune-btn ${match ? "active" : ""}" data-p="${i}" style="width:130px;font-size:13px;">${data.elements[i]}<br/><b>${ang}°</b>${match ? " ✅" : ""}</button>`;
      }).join("");
      row.querySelectorAll("[data-p]").forEach((b) => {
        b.addEventListener("click", () => {
          const i = Number(b.dataset.p);
          cur[i] = (cur[i] + 90) % 360;
          playTone?.(440 + i * 70, 0.06, "triangle", 0.08);
          renderP();
        });
      });
      if (ok === 4) onSolved(floor, "4원소 연금술 파이프 회로 연결 완료!");
    };
    renderP();
    return;
  }

  // 9. 고대 용언 N진법 변환 암호
  if (puzzleId === "DRACONIC_BASE_N") {
    const dial = [0, 0, 0];
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>📜 ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box">
        <div class="dl-mission-box" style="margin-bottom:10px;font-size:13px;">
          <b>🗿 고대 용족 석판 단서</b><br/>
          • 석판 1: <code>🔥 + 🔥 = ⚡</code> (1 + 1 = 2 · 기호순서: ${data.syms.map((s, i) => `${s}=${i}`).join(", ")})<br/>
          • 석판 2: <code>${data.syms[data.hintA]} + ${data.syms[data.hintB]} = 🔥🌑</code> (두 자릿수 올림 → 몇 진법인지 추론!)<br/>
          • 석판 3: <code>🐉(3) + 🥚(주황 알 비늘 가치 15)${data.bonusAdd ? ` + ${data.bonusAdd}` : ""} = ?</code> (추론한 진법 3자리로 입력!)
        </div>
        <div class="dl-rune-row" id="dlDialRow"></div>
        <div style="text-align:center;">
          <button type="button" class="dl-btn dl-btn-gold" id="dlDialSubmit">🔓 룬 다이얼 해독 제출</button>
        </div>
      </div>
    `);
    const renderD = () => {
      const row = box.querySelector("#dlDialRow");
      row.innerHTML = dial.map((v, i) => `<button type="button" class="dl-rune-btn" data-d="${i}">${data.syms[v]}<br/><small style="font-size:11px;">(${v})</small></button>`).join("");
      row.querySelectorAll("[data-d]").forEach((b) => {
        b.addEventListener("click", () => {
          const i = Number(b.dataset.d);
          dial[i] = (dial[i] + 1) % data.base;
          playTone?.(420 + dial[i] * 55, 0.06, "triangle", 0.08);
          renderD();
        });
      });
    };
    renderD();
    box.querySelector("#dlDialSubmit").addEventListener("click", () => {
      if (dial.every((v, i) => v === data.ansDigits[i])) {
        onSolved(floor, `${data.base}진법 고대 용언 해독 완벽 성공!`);
      } else {
        onPenaltyHp?.(0.2, "⚠️ 용언 진법 암호 오답! 화염 함정 발동 (체력 20% 피해)");
      }
    });
    return;
  }

  // 10. 3x3 마방진 봉인
  if (puzzleId === "MAGIC_SQUARE_3X3") {
    const fixed = new Set(data.fixedIdx);
    const gridVals = data.solution.map((v, i) => (fixed.has(i) ? v : data.minVal));
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🔢 ${floor}F 하드코어 퍼즐 · ${title}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      ${hintBannerHtml}
      <div class="dl-puzzle-box" style="text-align:center;">
        <p style="margin:0 0 10px;font-size:12.5px;color:#fed7aa;">
          ${data.minVal}~${data.maxVal} 숫자를 중복 없이 채워 모든 가로·세로·대각선 합을 <b style="color:#fde047;">${data.magicSum}</b>으로 맞추세요! (빈칸 클릭으로 숫자 증가)
        </p>
        <div id="dlMsGrid" style="display:grid;grid-template-columns:repeat(3,74px);gap:8px;justify-content:center;margin-bottom:12px;"></div>
        <button type="button" class="dl-btn dl-btn-gold" id="dlMsSubmit">🔓 마방진 봉인 검증</button>
      </div>
    `);
    const renderMs = () => {
      const el = box.querySelector("#dlMsGrid");
      el.innerHTML = gridVals.map((v, i) => {
        const isFix = fixed.has(i);
        return `<button type="button" class="dl-rune-btn ${isFix ? "active" : ""}" data-ms="${i}" ${isFix ? "disabled" : ""} style="width:74px;height:66px;">${v}</button>`;
      }).join("");
      el.querySelectorAll("[data-ms]").forEach((b) => {
        b.addEventListener("click", () => {
          const i = Number(b.dataset.ms);
          gridVals[i] = gridVals[i] >= data.maxVal ? data.minVal : gridVals[i] + 1;
          playTone?.(440 + gridVals[i] * 30, 0.05, "sine", 0.08);
          renderMs();
        });
      });
    };
    renderMs();
    box.querySelector("#dlMsSubmit").addEventListener("click", () => {
      const uniq = new Set(gridVals).size === 9;
      const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      const allOk = uniq && lines.every((ln) => ln.reduce((s, idx) => s + gridVals[idx], 0) === data.magicSum);
      if (allOk) onSolved(floor, `3×3 마방진(합 ${data.magicSum}) 완벽 봉인 해제!`);
      else onPenaltyHp?.(0.2, "⚠️ 마방진의 합이 일치하지 않거나 중복 숫자가 있습니다! (체력 20% 피해)");
    });
    return;
  }

  // 11. 용의 심장 역순 모스부호 + 60초 타이머 + 12층 탐욕의 시험
  let stageIdx = 0;
  let userIn = [];
  let leftSec = data.timeLimitSec || 60;
  let timerId = null;

  const box = openModal(`
    <div class="dl-modal-head">
      <h3>💓 ${floor}F 최종 퍼즐 · ${title} (<span id="dlMorseTimer">${leftSec}초</span>)</h3>
      <button type="button" class="dl-close-btn" data-dl-close>✕</button>
    </div>
    ${hintBannerHtml}
    <div class="dl-puzzle-box" style="text-align:center;" id="dlMorseArea">
      <p style="margin:0 0 8px;font-size:13px;color:#fed7aa;">
        빨간 알이 울리는 3단계 모스부호를 <b style="color:#fde047;">[${data.dirMode}]</b>으로 입력하세요! (60초 제한)
      </p>
      <div style="font-size:13px;color:#fca5a5;margin-bottom:6px;" id="dlMorseStageLbl">1단계 / 3단계 (3음)</div>
      <div style="font-size:28px;letter-spacing:10px;color:#fde047;background:rgba(239,68,68,0.16);padding:10px;border-radius:10px;margin-bottom:10px;" id="dlMorseSignal">
        ${data.stages[0].join(" ")}
      </div>
      <div style="font-size:16px;color:#86efac;min-height:24px;margin-bottom:10px;" id="dlMorseInput">입력: (대기 중)</div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button type="button" class="dl-btn dl-btn-cyan" id="dlMorsePlay">🔊 신호 다시 듣기</button>
        <button type="button" class="dl-btn" id="dlMorseDot">· 단음 입력</button>
        <button type="button" class="dl-btn dl-btn-gold" id="dlMorseDash">— 장음 입력</button>
      </div>
    </div>
  `);

  const stopTimer = () => { if (timerId) { clearInterval(timerId); timerId = null; } };
  timerId = setInterval(() => {
    const bd = document.getElementById("dlModalBackdrop");
    const tEl = document.getElementById("dlMorseTimer");
    if (!bd?.classList.contains("open") || !tEl) { stopTimer(); return; }
    leftSec--;
    tEl.textContent = `${leftSec}초`;
    if (leftSec <= 0) {
      stopTimer();
      closeModal();
      onPenaltyHp?.(0.3, "💥 60초 초과! 빨간 알이 폭주해 체력 30% 피해!");
    }
  }, 1000);

  const playStageAudio = () => {
    const sig = data.stages[stageIdx];
    sig.forEach((sym, i) => {
      setTimeout(() => playTone?.(sym === "·" ? 660 : 340, sym === "·" ? 0.09 : 0.24, "sine", 0.12), i * 320);
    });
  };
  box.querySelector("#dlMorsePlay").addEventListener("click", playStageAudio);

  const pushSym = (sym) => {
    const exp = data.expected[stageIdx];
    if (sym === exp[userIn.length]) {
      userIn.push(sym);
      playTone?.(sym === "·" ? 660 : 380, 0.08, "triangle", 0.1);
      box.querySelector("#dlMorseInput").textContent = `입력: ${userIn.join(" ")} (${userIn.length}/${exp.length})`;
      if (userIn.length === exp.length) {
        stageIdx++;
        userIn = [];
        if (stageIdx < 3) {
          box.querySelector("#dlMorseStageLbl").textContent = `${stageIdx + 1}단계 / 3단계 (${data.stages[stageIdx].length}음)`;
          box.querySelector("#dlMorseSignal").textContent = data.stages[stageIdx].join(" ");
          box.querySelector("#dlMorseInput").textContent = `✅ ${stageIdx}단계 통과! 다음 신호를 [${data.dirMode}]으로 입력하세요.`;
        } else {
          stopTimer();
          if (data.hasGreedTrap) {
            // 최후의 함정: 탐욕의 시험!
            box.querySelector("#dlMorseArea").innerHTML = `
              <h4 style="margin:0 0 8px;color:#fde047;">⚠️ 최후의 시험: 봉인이 풀린 순간 제단에 알 2개가 나타났습니다!</h4>
              <p style="font-size:13px;color:#fed7aa;margin-bottom:14px;">
                눈부신 <b>'미확인 황금 알'</b>이 유혹하듯 빛나고 있습니다. 어느 쪽을 선택하시겠습니까?
              </p>
              <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
                <button type="button" class="dl-btn dl-btn-gold" id="dlTakeGoldTrap">✨ 미확인 황금 알도 함께 집어든다</button>
                <button type="button" class="dl-btn dl-btn-cyan" id="dlTakeRedOnly">🔴 오직 빨간색 알만 챙겨 귀환 포탈로!</button>
              </div>
            `;
            box.querySelector("#dlTakeGoldTrap").addEventListener("click", () => {
              closeModal();
              onGreedTrapFail?.();
            });
            box.querySelector("#dlTakeRedOnly").addEventListener("click", () => {
              onSolved(floor, "👑 탐욕의 시험 통과! 12층 최상층 완벽 봉인 해제!");
            });
          } else {
            onSolved(floor, "용의 심장 3단계 모스부호 완벽 동기화!");
          }
        }
      }
    } else {
      userIn = [];
      playTone?.(150, 0.16, "sawtooth", 0.1);
      box.querySelector("#dlMorseInput").textContent = `⚠️ 신호 불일치! ${stageIdx + 1}단계 처음부터 다시 입력하세요.`;
    }
  };
  box.querySelector("#dlMorseDot").addEventListener("click", () => pushSym("·"));
  box.querySelector("#dlMorseDash").addEventListener("click", () => pushSym("—"));
}
