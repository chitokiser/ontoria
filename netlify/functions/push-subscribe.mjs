// POST   → 로그인 사용자의 푸시 구독 저장 (+ 확인 알림 1건 발송)
// DELETE → 구독 해제
import { json, getAuthUser, sb, sendPush, pushConfigured } from "../lib/push-common.mjs";

// 주요 브라우저 푸시 서비스만 허용 (임의 URL 로 서버가 요청을 보내지 않도록)
const ALLOWED_PUSH_HOSTS = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com"
];

function validEndpoint(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && ALLOWED_PUSH_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith("." + h));
  } catch {
    return false;
  }
}

export default async (req) => {
  if (!["POST", "DELETE"].includes(req.method)) return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  if (!pushConfigured()) return json(503, { ok: false, error: "푸시 서버 환경변수가 설정되지 않았습니다." });

  const user = await getAuthUser(req.headers.get("authorization"));
  if (!user?.id) return json(401, { ok: false, error: "로그인이 필요합니다." });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { ok: false, error: "INVALID_JSON" });
  }

  try {
    if (req.method === "DELETE") {
      const endpoint = String(body?.endpoint || "");
      if (!endpoint) return json(400, { ok: false, error: "ENDPOINT_REQUIRED" });
      await sb(`push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}&user_id=eq.${user.id}`, { method: "DELETE" });
      return json(200, { ok: true });
    }

    const sub = body?.subscription || {};
    const endpoint = String(sub.endpoint || "");
    const p256dh = String(sub.keys?.p256dh || "");
    const auth = String(sub.keys?.auth || "");
    if (!validEndpoint(endpoint) || !p256dh || !auth) {
      return json(400, { ok: false, error: "유효하지 않은 푸시 구독 정보입니다." });
    }

    const profile = await sb(`onetoria_users?id=eq.${user.id}&select=id,nickname,registration_completed`);
    if (!Array.isArray(profile) || !profile[0] || profile[0].registration_completed === false) {
      return json(403, { ok: false, error: "가입 완료(추천인 확인) 후 알림을 켤 수 있습니다." });
    }

    // endpoint 기준 upsert (같은 기기에서 계정을 바꾼 경우 새 계정으로 이전)
    const rows = await sb("push_subscriptions?on_conflict=endpoint", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=representation",
      body: {
        user_id: user.id,
        endpoint,
        p256dh,
        auth,
        user_agent: (req.headers.get("user-agent") || "").slice(0, 300),
        enabled: true,
        fail_count: 0,
        updated_at: new Date().toISOString()
      }
    });
    const row = Array.isArray(rows) ? rows[0] : rows;

    if (body?.welcome) {
      const r = await sendPush(row, {
        title: "🔔 ONETORIA 미션 알림 켜짐",
        body: `${profile[0].nickname || "플레이어"}님, 매일 아침·저녁에 오늘의 미션을 알려드릴게요!`,
        url: "/mypage.html#dailyMissionCard",
        tag: "onetoria-welcome"
      });
      if (!r.ok) return json(502, { ok: false, error: `확인 알림 전송 실패 (${r.status || "?"}): ${r.error}` });
    }
    return json(200, { ok: true, subscriptionId: row?.id });
  } catch (err) {
    return json(500, { ok: false, error: String(err.message || err) });
  }
};
