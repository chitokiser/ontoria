// PRISON ABYSS — Exact 5-card Poker Hand Evaluator (Best 5 of 6 vs Best 5 of 7)

export const SUITS = [
  { id: "S", sym: "♠", color: "#e2e8f0" },
  { id: "H", sym: "♥", color: "#fb7185" },
  { id: "D", sym: "♦", color: "#fb7185" },
  { id: "C", sym: "♣", color: "#e2e8f0" }
];

export const RANKS = [
  { v: 2, lbl: "2" }, { v: 3, lbl: "3" }, { v: 4, lbl: "4" }, { v: 5, lbl: "5" },
  { v: 6, lbl: "6" }, { v: 7, lbl: "7" }, { v: 8, lbl: "8" }, { v: 9, lbl: "9" },
  { v: 10, lbl: "10" }, { v: 11, lbl: "J" }, { v: 12, lbl: "Q" }, { v: 13, lbl: "K" }, { v: 14, lbl: "A" }
];

export const HAND_NAMES = [
  "하이 카드",
  "원 페어",
  "투 페어",
  "트리플",
  "스트레이트",
  "플러시",
  "풀 하우스",
  "포카드",
  "스트레이트 플러시",
  "로열 플러시"
];

export function createShuffledDeck() {
  const deck = [];
  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({ rank: r.v, label: r.lbl, suit: s.id, sym: s.sym, color: s.color });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function evalFive(cards) {
  const vals = cards.map((c) => c.rank).sort((a, b) => b - a);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);

  // Straight check (including A-2-3-4-5 wheel)
  const uniq = [...new Set(vals)];
  let isStraight = false;
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[0] - uniq[4] === 4) {
      isStraight = true;
      straightHigh = uniq[0];
    } else if (uniq[0] === 14 && uniq[1] === 5 && uniq[4] === 2) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  // Frequency groups sorted by (count desc, rank desc)
  const freq = new Map();
  for (const v of vals) freq.set(v, (freq.get(v) || 0) + 1);
  const groups = [...freq.entries()].sort((a, b) => (b[1] - a[1]) || (b[0] - a[0]));

  let cat = 0;
  let tie = vals;

  if (isFlush && isStraight) {
    cat = straightHigh === 14 ? 9 : 8;
    tie = [straightHigh];
  } else if (groups[0][1] === 4) {
    cat = 7;
    tie = [groups[0][0], groups[1][0]];
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    cat = 6;
    tie = [groups[0][0], groups[1][0]];
  } else if (isFlush) {
    cat = 5;
    tie = vals;
  } else if (isStraight) {
    cat = 4;
    tie = [straightHigh];
  } else if (groups[0][1] === 3) {
    cat = 3;
    tie = [groups[0][0], ...groups.slice(1).map((g) => g[0])];
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    cat = 2;
    tie = [groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2) {
    cat = 1;
    tie = [groups[0][0], ...groups.slice(1).map((g) => g[0])];
  } else {
    cat = 0;
    tie = vals;
  }

  return { cat, name: HAND_NAMES[cat], tie, cards };
}

export function compareHands(a, b) {
  if (a.cat !== b.cat) return a.cat - b.cat;
  const len = Math.max(a.tie.length, b.tie.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tie[i] || 0) - (b.tie[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * N장(5~7장) 중 최선의 5장 포커 족보를 계산
 */
export function evaluateBestHand(cards) {
  if (!Array.isArray(cards) || cards.length < 5) {
    return { cat: -1, name: "카드 부족", tie: [], cards: [] };
  }
  let best = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const h = evalFive([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || compareHands(h, best) > 0) best = h;
          }
        }
      }
    }
  }
  return best;
}

export function cardHtml(card, hidden = false) {
  if (hidden || !card) {
    return `<div class="fa-pcard back"><span>?</span></div>`;
  }
  const isRed = card.suit === "H" || card.suit === "D";
  return `<div class="fa-pcard ${isRed ? "red" : "blk"}"><b>${card.label}</b><span>${card.sym}</span></div>`;
}
