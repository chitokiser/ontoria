import { ethers } from "ethers";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_5Cgaw-H7k7yM6FDTr4bujQ_4rI8k8dS";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const BRIDGE_ADDRESS = (process.env.ONUT_STONE_BRIDGE_ADDRESS || "0x16Ee0f5e258e2CbE79d1A79d2d4EA50F5c63F21A").toLowerCase();

const BRIDGE_IFACE = new ethers.Interface([
  "event MagicStonePurchased(address indexed buyer, bytes32 indexed onetoriaUserId, uint256 onutAmount, uint256 magicStoneAmount)"
]);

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

  const txHash = String(body?.txHash || "").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    return json(400, { ok: false, error: "유효한 opBNB 트랜잭션 해시가 아닙니다." });
  }

  try {
    const provider = new ethers.JsonRpcProvider(OPBNB_RPC);
    const receipt = await provider.getTransactionReceipt(txHash);
    if (!receipt || receipt.status !== 1) {
      return json(400, { ok: false, error: "온체인 트랜잭션이 아직 확정되지 않았거나 실패했습니다." });
    }

    const expectedUserHash = ethers.id(user.id).toLowerCase();
    let matched = null;
    for (const log of receipt.logs) {
      if (String(log.address || "").toLowerCase() !== BRIDGE_ADDRESS) continue;
      try {
        const parsed = BRIDGE_IFACE.parseLog(log);
        if (parsed?.name === "MagicStonePurchased" && String(parsed.args.onetoriaUserId || "").toLowerCase() === expectedUserHash) {
          matched = {
            buyer: parsed.args.buyer,
            amount: Number(parsed.args.magicStoneAmount)
          };
          break;
        }
      } catch {
        // ignore unrelated logs
      }
    }

    if (!matched || !Number.isSafeInteger(matched.amount) || matched.amount < 1) {
      return json(400, { ok: false, error: "트랜잭션에서 본인 계정의 마정석 구매 이벤트를 확인할 수 없습니다." });
    }

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/credit_onut_point_from_onut`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
      },
      body: JSON.stringify({
        p_user_id: user.id,
        p_tx_hash: txHash.toLowerCase(),
        p_amount: matched.amount,
        p_buyer_wallet: matched.buyer
      })
    });

    const rpcData = await rpcRes.json();
    if (!rpcRes.ok || !rpcData?.ok) {
      return json(500, { ok: false, error: rpcData?.error || rpcData?.message || "마정석 포인트 지급 RPC 오류" });
    }

    return json(200, {
      ok: true,
      txHash: txHash.toLowerCase(),
      pointCredited: rpcData.pointCredited ?? rpcData.stoneCredited,
      stoneCredited: rpcData.pointCredited ?? rpcData.stoneCredited,
      onutPoints: rpcData.onutPoints,
      alreadyCredited: Boolean(rpcData.alreadyCredited)
    });
  } catch (err) {
    return json(500, { ok: false, error: err?.message || "온체인 검증 오류" });
  }
};
