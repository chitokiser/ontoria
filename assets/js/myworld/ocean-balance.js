// ============================================================
// ⚖️ 해양 콘텐츠 통합 밸런스 & 경제 인플레이션 방어 설정 (Ocean Balance · v0.442)
//  - 마정석(💎)은 ONUT 토큰과 1:1 브릿지되므로 해양 일일 획득 상한(DAILY_OCEAN_STONE_CAP)을 중앙 관리
//  - 모든 해양 모듈(ocean-nav, ocean-trade-parts, ocean-events, ocean-pvp-toll)이 이 파일의 수치를 참조
// ============================================================

export const OCEAN_BALANCE = Object.freeze({
  // 💎 일일 해양 마정석 획득 상한 (소나 인양 + 돌발 보스 + 현상수배 NPC 합산 · ONUT 가치 보호)
  DAILY_OCEAN_STONE_CAP: 30,

  // 🚢 대항해 해상 무역 밸런스 (연료비 100m당 100G 고려 · 과도한 골드 인플레이션 방지)
  TRADE_MAX_DIST_MULT: 3.0,        // 원거리 최대 배율 3.0배 (기존 5.0배 하향)
  TRADE_SAME_PORT_REFUND: 0.85,    // 5km 미만 같은 항구 되팔기 환불률
  TRADE_DIST_SLOPE_PER_60KM: 0.65, // 60km당 +0.65배 (185km+에서 최대 3.0배 도달)
  TRADE_SELL_COOLDOWN_MS: 3 * 60 * 1000, // 항구당 매각 쿨다운 3분

  // 🏆 글로벌 해상 돌발 보스 (1시간 주기 · 20분 출현 / 40분 휴식)
  EVENT_CYCLE_MS: 60 * 60 * 1000,
  EVENT_ACTIVE_MS: 20 * 60 * 1000,
  EVENT_REWARDS: {
    ghost_ship:  { gold: 45000, stones: 6, mats: { pirateDoubloon: 5, whaleAmbergris: 3, krakenTentacle: 1 } },
    kraken_lord: { gold: 65000, stones: 8, mats: { krakenTentacle: 6, whaleAmbergris: 4, pirateDoubloon: 2 } }
  },

  // 💀 현상수배 NPC 해적선장 (15분 토벌 쿨다운)
  WANTED_KILL_COOLDOWN_MS: 15 * 60 * 1000,
  WANTED_REWARDS: {
    blackbeard: { gold: 18000, stones: 2 },
    red_anne:   { gold: 24000, stones: 3 },
    davy_jones: { gold: 32000, stones: 4 }
  },

  // 🔊 심연 소나(Lv.20+) 숨겨진 오브젝트 인양 보상
  SONAR_REWARDS: {
    wreckage: { gold: 3800, stones: 1 },
    crate:    { gold: 2500, stones: 1 },
    merchant: { gold: 5500, stones: 2 }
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
