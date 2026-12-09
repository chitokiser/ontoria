// 금고 USDT 입금 검증 → GP + EXP 적립 (정책 21: P 폐쇄 · GP → USDT 출금 없음)
// 온체인 컨트랙트 이벤트 이름(UsdtDepositedForP)은 배포된 금고 그대로 사용하지만, 서버는 GP로 적립합니다.
import { ethers } from "ethers";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_5Cgaw-H7k7yM6FDTr4bujQ_4rI8k8dS";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const VAULT_ADDRESS = (process.env.VAULT_ADDRESS || "0x50b15285c20595DF6fE256FBEd55b4634AC3e54A").toLowerCase();

const VAULT_IFACE = new ethers.Interface([
  "event UsdtDepositedForP(address indexed sender, bytes32 indexed onetoriaUserId, uint256 usdtAmount)"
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

  const txHash = String(body?.txHash || "").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    return json(400, { ok: false, error: "유효한 opBNB 트랜잭션 해시(0x...)가 아닙니다." });
  }

  try {
    const provider = new ethers.JsonRpcProvider(OPBNB_RPC);
    const receipt = await provider.getTransactionReceipt(txHash);
    if (!receipt) {
      return json(400, { ok: false, error: "아직 블록에 확정되지 않은 트랜잭션입니다. 잠시 후 다시 시도해 주세요." });
    }
    if (receipt.status !== 1) {
      return json(400, { ok: false, error: "실패한 온체인 트랜잭션입니다." });
    }

    const expectedUserBytes32 = ethers.id(user.id).toLowerCase();
    let matched = null;

    for (const log of receipt.logs) {
      if (String(log.address || "").toLowerCase() !== VAULT_ADDRESS) continue;
      try {
        const parsed = VAULT_IFACE.parseLog(log);
        if (parsed?.name === "UsdtDepositedForP") {
          const onetoriaUserId = String(parsed.args.onetoriaUserId || "").toLowerCase();
          if (onetoriaUserId === expectedUserBytes32) {
            matched = {
              sender: parsed.args.sender,
              usdtAmountWei: parsed.args.usdtAmount
            };
            break;
          }
        }
      } catch {
        // Ignore unrelated logs
      }
    }

    if (!matched) {
      return json(400, {
        ok: false,
        error: "해당 트랜잭션에서 본인 계정의 UsdtDepositedForP 입금 이벤트를 찾을 수 없습니다."
      });
    }

    const usdtAmountNum = Number(ethers.formatUnits(matched.usdtAmountWei, 18));
    if (!Number.isFinite(usdtAmountNum) || usdtAmountNum <= 0) {
      return json(400, { ok: false, error: "유효하지 않은 USDT 입금 수량입니다." });
    }

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/credit_usdt_deposit_to_gp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
      },
      body: JSON.stringify({
        p_user_id: user.id,
        p_tx_hash: txHash.toLowerCase(),
        p_usdt_amount: usdtAmountNum,
        p_sender_wallet: matched.sender
      })
    });

    const rpcData = await rpcRes.json();
    if (!rpcRes.ok || !rpcData?.ok) {
      return json(500, { ok: false, error: rpcData?.error || rpcData?.message || "GP 적립 RPC 처리 실패" });
    }

    return json(200, {
      ok: true,
      txHash: txHash.toLowerCase(),
      usdtAmount: usdtAmountNum,
      gpCredited: Number(rpcData.gpCredited || 0),
      expCredited: Number(rpcData.expCredited || 0),
      expNote: rpcData.expNote || "OK",
      rate: rpcData.rate,
      gpBalance: rpcData.gpBalance,
      alreadyCredited: Boolean(rpcData.alreadyCredited)
    });
  } catch (err) {
    return json(500, { ok: false, error: err?.message || "온체인 검증 오류" });
  }
};
