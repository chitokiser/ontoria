import { ethers } from "ethers";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_5Cgaw-H7k7yM6FDTr4bujQ_4rI8k8dS";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const BRIDGE_ADDRESS = process.env.ONUT_STONE_BRIDGE_ADDRESS || "0x16Ee0f5e258e2CbE79d1A79d2d4EA50F5c63F21A";

const BRIDGE_ABI = ["function usedOrders(bytes32 orderId) view returns (bool)"];

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}

async function getAuthUser(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: authHeader, apikey: SUPABASE_ANON_KEY }
  });
  if (!res.ok) return null;
  return res.json();
}

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    return json(500, { ok: false, error: "서버 환경변수(SUPABASE_SERVICE_ROLE_KEY)가 설정되지 않았습니다." });
  }

  const user = await getAuthUser(req.headers.get("authorization"));
  if (!user?.id) return json(401, { ok: false, error: "AUTH_REQUIRED" });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { ok: false, error: "INVALID_JSON" });
  }

  const orderId = String(body?.orderId || "").trim();
  if (!orderId) return json(400, { ok: false, error: "ORDER_ID_REQUIRED" });

  try {
    // Verify on-chain that this order has NOT been claimed yet (prevents double-spend refund)
    const provider = new ethers.JsonRpcProvider(OPBNB_RPC);
    const bridge = new ethers.Contract(BRIDGE_ADDRESS, BRIDGE_ABI, provider);
    const alreadyUsed = await bridge.usedOrders(ethers.id(orderId));
    if (alreadyUsed) {
      return json(400, { ok: false, error: "이미 온체인에서 ONUT를 수령한 주문이라 취소할 수 없습니다." });
    }

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/cancel_unclaimed_magic_stone_order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
      },
      body: JSON.stringify({ p_order_id: orderId, p_user_id: user.id })
    });

    const rpcData = await rpcRes.json();
    if (!rpcRes.ok || !rpcData?.ok) {
      return json(400, { ok: false, error: rpcData?.error || rpcData?.message || "주문 취소 실패" });
    }

    return json(200, {
      ok: true,
      refundedAsset: rpcData.refundedAsset || "MAGIC_STONE",
      refundedAmount: rpcData.refundedAmount ?? rpcData.refundedStones,
      refundedStones: rpcData.refundedStones,
      stoneBalance: rpcData.stoneBalance,
      onutPoints: rpcData.onutPoints
    });
  } catch (err) {
    return json(500, { ok: false, error: err?.message || "취소 검증 오류" });
  }
};
