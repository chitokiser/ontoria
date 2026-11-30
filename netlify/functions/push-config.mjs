// GET → 브라우저 구독에 필요한 VAPID 공개키
import { json, VAPID_PUBLIC_KEY, pushConfigured } from "../lib/push-common.mjs";

export default async () => {
  if (!pushConfigured()) {
    return json(503, {
      ok: false,
      error: "서버에 푸시 환경변수(VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_SERVICE_ROLE_KEY)가 설정되지 않았습니다."
    });
  }
  return json(200, { ok: true, publicKey: VAPID_PUBLIC_KEY });
};
