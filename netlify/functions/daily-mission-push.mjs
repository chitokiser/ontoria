// 예약 함수: 매일 09:05 / 20:05 (UTC+7) 일일 미션 알림 발송
//   - 아침: 오늘의 미션 오픈 알림 (남은 미션이 있는 모든 구독자)
//   - 저녁: 아직 받지 않은 보상이 남은 유저에게 자정 리셋 전 리마인드
// (Netlify 예약 함수는 운영 URL 로 직접 호출할 수 없음 — Netlify 대시보드 Functions 탭에서 'Run now' 로 테스트)
import { json, sb, sendPush, pushConfigured } from "../lib/push-common.mjs";

export const config = {
  // UTC 02:05 / 13:05 = UTC+7 09:05 / 20:05
  schedule: "5 2,13 * * *"
};

function slotNow() {
  const h = (new Date().getUTCHours() + 7) % 24;
  return h < 15 ? "morning" : "evening";
}

function buildPayload(t, slot) {
  const name = t.nickname || "플레이어";
  if (slot === "morning") {
    return {
      title: "☀️ 오늘의 미션이 열렸어요!",
      body: t.checked_in
        ? `${name}님, 남은 미션 ${t.remaining}개 · GP·EXP 보상을 받아 가세요.`
        : `${name}님, 출석 체크하고 미션 6개 보상(GP·EXP)을 받아 가세요!`,
      url: "/mypage.html#dailyMissionCard",
      tag: "onetoria-daily-mission"
    };
  }
  return {
    title: "⏰ 미션 리셋까지 4시간!",
    body: t.ready > 0
      ? `${name}님, 지금 받을 수 있는 보상이 ${t.ready}개 있어요. 자정(00:00)에 사라집니다!`
      : `${name}님, 아직 미션 ${t.remaining}개가 남았어요. 게임 한 판으로 보상을 챙기세요!`,
    url: t.ready > 0 ? "/mypage.html#dailyMissionCard" : "/games.html",
    tag: "onetoria-daily-mission"
  };
}

async function runPool(items, size, worker) {
  let i = 0;
  const runners = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await worker(items[idx]);
    }
  });
  await Promise.all(runners);
}

export default async () => {
  if (!pushConfigured()) return json(503, { ok: false, error: "PUSH_NOT_CONFIGURED" });

  const slot = slotNow();

  const targets = await sb("rpc/get_mission_push_targets", { method: "POST", body: {} });
  const list = (Array.isArray(targets) ? targets : []).filter((t) => Number(t.remaining) > 0);

  let sent = 0;
  let failed = 0;
  let removed = 0;
  await runPool(list, 20, async (t) => {
    const r = await sendPush(t, buildPayload(t, slot));
    const where = `push_subscriptions?id=eq.${t.subscription_id}`;
    if (r.ok) {
      sent++;
      await sb(where, { method: "PATCH", body: { last_sent_at: new Date().toISOString(), fail_count: 0 } }).catch(() => {});
    } else if (r.gone) {
      removed++;
      await sb(where, { method: "DELETE" }).catch(() => {});
    } else {
      failed++;
      await sb(where, { method: "PATCH", body: { fail_count: Number(t.fail_count || 0) + 1 } }).catch(() => {});
    }
  });

  const summary = { ok: true, slot, targets: list.length, sent, failed, removed };
  console.log("[daily-mission-push]", JSON.stringify(summary));
  return json(200, summary);
};
