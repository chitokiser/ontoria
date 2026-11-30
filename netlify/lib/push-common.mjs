// 공통: Supabase 서비스 롤 REST 호출 · 사용자 인증 · web-push 설정
import webpush from "web-push";

export const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
export const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_5Cgaw-H7k7yM6FDTr4bujQ_4rI8k8dS";
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
export const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "";
export const SITE_URL = process.env.URL || "https://onetoria.netlify.app";
// VAPID subject: 운영자 연락처(mailto:) 또는 사이트 URL. Netlify 환경변수 VAPID_SUBJECT 로 지정 가능
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || SITE_URL;

export function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export function pushConfigured() {
  return Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && SUPABASE_SERVICE_ROLE_KEY);
}

let vapidSet = false;
export function getWebPush() {
  if (!vapidSet) {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    vapidSet = true;
  }
  return webpush;
}

export async function getAuthUser(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: authHeader, apikey: SUPABASE_ANON_KEY }
  });
  if (!res.ok) return null;
  return res.json();
}

export async function sb(path, { method = "GET", body, prefer } = {}) {
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json"
  };
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = data?.message || data?.error || text || `HTTP ${res.status}`;
    throw new Error(`Supabase ${res.status}: ${msg}`);
  }
  return data;
}

// 구독 1건에 알림 전송. 만료(404/410)된 구독은 호출 측에서 삭제.
export async function sendPush(sub, payload) {
  const wp = getWebPush();
  try {
    await wp.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 6, urgency: "normal" }
    );
    return { ok: true };
  } catch (err) {
    const gone = err?.statusCode === 404 || err?.statusCode === 410;
    return { ok: false, gone, status: err?.statusCode || 0, error: String(err?.body || err?.message || err) };
  }
}
