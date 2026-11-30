import { ethers } from "ethers";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_5Cgaw-H7k7yM6FDTr4bujQ_4rI8k8dS";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const VAULT_ADDRESS = (process.env.VAULT_ADDRESS || "0x50b15285c20595DF6fE256FBEd55b4634AC3e54A").toLowerCase();

const VAULT_IFACE = new ethers.Interface([
  "event WithdrawalClaimed(bytes32 indexed orderId, address indexed recipient, uint256 pAmount, uint256 grossUsdt, uint256 feeUsdt, uint256 netUsdt, uint256 nonce)"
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
    headers: {
      Authorization: authHeader,
      apikey: SUPABASE_ANON_KEY
    }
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
  const txHash = String(body?.txHash || "").trim();
  if (!orderId || !/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    return json(400, { ok: false, error: "유효한 주문 ID 또는 트랜잭션 해시가 아닙니다." });
  }

  try {
    const provider = new ethers.JsonRpcProvider(OPBNB_RPC);
    const receipt = await provider.getTransactionReceipt(txHash);
    if (!receipt || receipt.status !== 1) {
      return json(400, { ok: false, error: "온체인 클레임 트랜잭션이 아직 확정되지 않았습니다." });
    }

    const expectedOrderBytes32 = ethers.id(orderId).toLowerCase();
    let matched = false;
    for (const log of receipt.logs) {
      if (String(log.address || "").toLowerCase() !== VAULT_ADDRESS) continue;
      try {
        const parsed = VAULT_IFACE.parseLog(log);
        if (parsed?.name === "WithdrawalClaimed" && String(parsed.args.orderId || "").toLowerCase() === expectedOrderBytes32) {
          matched = true;
          break;
        }
      } catch {
        // Ignore unrelated logs
      }
    }

    if (!matched) {
      return json(400, { ok: false, error: "해당 트랜잭션에서 출금 클레임 이벤트를 확인할 수 없습니다." });
    }

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/confirm_onchain_usdt_withdrawal`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
      },
      body: JSON.stringify({
        p_order_id: orderId,
        p_tx_hash: txHash.toLowerCase()
      })
    });

    const rpcData = await rpcRes.json();
    if (!rpcRes.ok || !rpcData?.ok) {
      return json(500, { ok: false, error: rpcData?.error || rpcData?.message || "출금 완료 반영 실패" });
    }

    return json(200, { ok: true, status: "PAID", txHash: txHash.toLowerCase() });
  } catch (err) {
    return json(500, { ok: false, error: err?.message || "온체인 확인 오류" });
  }
};
