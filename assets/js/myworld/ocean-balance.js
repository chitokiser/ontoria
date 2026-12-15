// ============================================================
// ⚖️ 해양 콘텐츠 통합 밸런스 & 경제 인플레이션 방어 설정 (Ocean Balance · v0.442)
//  - 마정석(💎)은 ONUT 토큰과 1:1 브릿지되므로 해양 일일 획득 상한(DAILY_OCEAN_STONE_CAP)을 중앙 관리
//  - 모든 해양 모듈(ocean-nav, ocean-trade-parts, ocean-events, ocean-pvp-toll)이 이 파일의 수치를 참조
// ============================================================

export const OCEAN_BALANCE = Object.freeze({
  // 💎 일일 해양 마정석 획득 상한 (1/10 하향 · ONUT 토큰 가치 보호)
  DAILY_OCEAN_STONE_CAP: 3,

  // 🚢 대항해 해상 무역 밸런스 (연료비 100m당 100G 고려 · 과도한 골드 인플레이션 방지)
  TRADE_MAX_DIST_MULT: 3.0,        // 원거리 최대 배율 3.0배 (기존 5.0배 하향)
  TRADE_SAME_PORT_REFUND: 0.85,    // 5km 미만 같은 항구 되팔기 환불률
  TRADE_DIST_SLOPE_PER_60KM: 0.65, // 60km당 +0.65배 (185km+에서 최대 3.0배 도달)
  TRADE_SELL_COOLDOWN_MS: 3 * 60 * 1000, // 항구당 매각 쿨다운 3분

  // 🏆 글로벌 해상 돌발 보스 (1시간 주기 · 20분 출현 / 40분 휴식 · 마정석 1/10 하향)
  EVENT_CYCLE_MS: 60 * 60 * 1000,
  EVENT_ACTIVE_MS: 20 * 60 * 1000,
  EVENT_REWARDS: {
    ghost_ship:  { gold: 45000, stones: 1, stoneChance: 0.60, mats: { pirateDoubloon: 5, whaleAmbergris: 3, krakenTentacle: 1 } },
    kraken_lord: { gold: 65000, stones: 1, stoneChance: 0.80, mats: { krakenTentacle: 6, whaleAmbergris: 4, pirateDoubloon: 2 } }
  },

  // 💀 현상수배 NPC 해적선장 (15분 토벌 쿨다운 · 마정석 1/10 하향)
  WANTED_KILL_COOLDOWN_MS: 15 * 60 * 1000,
  WANTED_REWARDS: {
    blackbeard: { gold: 18000, stones: 1, stoneChance: 0.20 },
    red_anne:   { gold: 24000, stones: 1, stoneChance: 0.30 },
    davy_jones: { gold: 32000, stones: 1, stoneChance: 0.40 }
  },

  // 🔊 심연 소나(Lv.20+) 숨겨진 오브젝트 인양 보상 (마정석 1/10 하향)
  SONAR_REWARDS: {
    wreckage: { gold: 3800, stones: 1, stoneChance: 0.10 },
    crate:    { gold: 2500, stones: 1, stoneChance: 0.10 },
    merchant: { gold: 5500, stones: 1, stoneChance: 0.20 }
  },

  // ⚓ 해협 항구 통행세
  TOLL_RADIUS_M: 3000,
  TOLL_AMOUNT_GP: 500,
  TOLL_COOLDOWN_MS: 15 * 60 * 1000
});

/**
 * 일일 해양 마정석 상한(DAILY_OCEAN_STONE_CAP) 내에서 안전하게 마정석을 지급합니다.
 * @returns {{ granted: number, capped: boolean, dailyTotal: number, dailyCap: number }}
 */
export function grantOceanMagicStonesCapped(player, requestedAmount) {
  const cap = OCEAN_BALANCE.DAILY_OCEAN_STONE_CAP;
  const req = Math.max(0, Math.floor(Number(requestedAmount) || 0));
  if (!player || req <= 0) return { granted: 0, capped: false, dailyTotal: 0, dailyCap: cap };
  if (!player.oceanState || typeof player.oceanState !== "object") player.oceanState = {};
  const os = player.oceanState;
  const today = new Date().toISOString().slice(0, 10);
  if (os.dailyStoneDate !== today) {
    os.dailyStoneDate = today;
    os.dailyStoneEarned = 0;
  }
  const used = Math.max(0, Math.floor(Number(os.dailyStoneEarned) || 0));
  const remain = Math.max(0, cap - used);
  const granted = Math.min(req, remain);
  if (granted > 0) {
    os.dailyStoneEarned = used + granted;
    if (!player.consumables) player.consumables = {};
    player.consumables.magicStone = (Number(player.consumables.magicStone) || 0) + granted;
  }
  return {
    granted,
    capped: granted < req,
    dailyTotal: os.dailyStoneEarned || 0,
    dailyCap: cap
  };
}

/**
 * 🌊 MONSTER_TEMPLATES의 최고 티어(현재 T12, 향후 T13·T15 추가 시 자동 반영)를 동적으로 탐색
 */
export function getDynamicMaxFieldTier(MONSTER_TEMPLATES) {
  let maxTier = 12;
  if (MONSTER_TEMPLATES && typeof MONSTER_TEMPLATES === "object") {
    for (const m of Object.values(MONSTER_TEMPLATES)) {
      const t = Number(m?.tier || 0);
      if (Number.isFinite(t) && t > maxTier) maxTier = t;
    }
  }
  return maxTier;
}

/**
 * 🌊 하드코딩 없는 동적 티어 스탯 산출기 (T12급 이상 자동 업그레이드)
 *  - MONSTER_TEMPLATES의 최고 티어(maxTier) 몬스터 평균 HP/ATK/DEF를 실시간 기준으로 삼고,
 *    tierOffset(+0, +1, +2...) 및 종족/보스 배율을 곱해 자동 스케일링합니다.
 *  - 향후 개발자가 필드 몬스터 티어를 T13·T15 등으로 확장하면 모든 해양 몬스터·유령선·해적선·크라켄·대왕고래가 자동 강화됩니다!
 */
export function getDynamicOceanTierStats(MONSTER_TEMPLATES, tierOffset = 0, mults = {}) {
  const maxTier = getDynamicMaxFieldTier(MONSTER_TEMPLATES);
  const off = Math.max(0, Number(tierOffset) || 0);
  const effectiveTier = maxTier + off;

  let baseHp = 620000;
  let baseAtk = 8800;
  let baseDef = 3700;
  let baseExp = 3700;
  let baseGold = 3200;

  if (MONSTER_TEMPLATES && typeof MONSTER_TEMPLATES === "object") {
    const topList = Object.values(MONSTER_TEMPLATES).filter((m) => m && Number(m.tier) === maxTier);
    if (topList.length > 0) {
      const avg = (k) => topList.reduce((s, x) => s + (Number(x[k]) || 0), 0) / topList.length;
      baseHp = Math.max(1000, avg("hp"));
      baseAtk = Math.max(100, avg("atk"));
      baseDef = Math.max(50, avg("def"));
      baseExp = Math.max(100, avg("exp"));
      baseGold = Math.max(100, avg("gold"));
    }
  }

  // 최고 티어 이상(offset > 0) 구간 자동 성장 계수 + 합산 범선(캐릭터+범선) 기준 균형 해상전 보정
  // (T15 추가 시 과도한 4.2x HP / 2.6x ATK 폭주를 정상화해 Lv.50+범선 Lv.22 체감 성능 보장)
  const OCEAN_HP_MULT = 1.35;
  const OCEAN_ATK_MULT = 1.15;
  const OCEAN_DEF_MULT = 1.10;
  const hpGrow = Math.pow(1.38, off) * OCEAN_HP_MULT;
  const atkGrow = Math.pow(1.24, off) * OCEAN_ATK_MULT;
  const defGrow = Math.pow(1.24, off) * OCEAN_DEF_MULT;
  const rewGrow = Math.pow(1.25, off);

  return {
    tier: effectiveTier,
    baseMaxTier: maxTier,
    hp: Math.round(baseHp * hpGrow * (mults.hpMult ?? 1.0)),
    atk: Math.round(baseAtk * atkGrow * (mults.atkMult ?? 1.0)),
    def: Math.round(baseDef * defGrow * (mults.defMult ?? 1.0)),
    exp: Math.round(baseExp * rewGrow),
    gold: Math.round(baseGold * rewGrow)
  };
}
