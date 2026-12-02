import { ethers } from "ethers";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_5Cgaw-H7k7yM6FDTr4bujQ_4rI8k8dS";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const ONUT_BURN_ADDRESS = "0x33EC71284dc3735A891A960F2d311f58c29D646B".toLowerCase();
const TOURNAMENT_CREATION = 1n;

const BURN_IFACE = new ethers.Interface([
  "event OnutBurned(address indexed user, uint8 indexed actionType, bytes32 indexed actionId, bytes32 resourceId, uint256 amount)"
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

async function rpc(name, args) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
    },
    body: JSON.stringify(args)
  });
  const data = await res.json();
  return { httpOk: res.ok, data };
}

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    return json(500, { ok: false, error: "서버 환경변수(SUPABASE_SERVICE_ROLE_KEY)가 설정되지 않았습니다." });
  }

  try {
    const user = await getAuthUser(req.headers.get("authorization"));
    if (!user?.id) return json(401, { ok: false, error: "로그인 후 이용해 주세요." });

    const body = await req.json();
    const order = {
      p_title: String(body?.title || "").trim(),
      p_weekly_prize_pool_gp: Math.floor(Number(body?.weeklyPrize) || 0),
      p_weeks: Math.floor(Number(body?.weeks) || 0)
    };

    // 1) ONUT 소각 전 사전 검사
    if (body?.preflight) {
      const { httpOk, data } = await rpc("onut_tournament_preflight", { p_user_id: user.id, ...order });
      if (!httpOk) {
        return json(503, { ok: false, error: "대회 개설 서버가 아직 준비되지 않았습니다. 결제는 진행되지 않았습니다." });
      }
      return json(200, data);
    }

    // 2) 소각 트랜잭션 확인 후 개설
    const txHash = String(body?.txHash || "").trim().toLowerCase();
    if (!/^0x[0-9a-f]{64}$/.test(txHash)) return json(400, { ok: false, error: "유효한 트랜잭션 해시가 아닙니다." });

    const provider = new ethers.JsonRpcProvider(OPBNB_RPC);
    const receipt = await provider.getTransactionReceipt(txHash);
    if (!receipt) return json(409, { ok: false, error: "아직 블록에 확정되지 않았습니다. 잠시 후 다시 눌러 주세요." });
    if (receipt.status !== 1) return json(400, { ok: false, code: "TX_FAILED", error: "실패한 결제 트랜잭션입니다. 다시 결제해 주세요." });

    // resourceId = keccak256(계정 id) 이므로 남의 결제는 사용할 수 없음
    const expectedResource = ethers.id(user.id);
    let paid = null;
    for (const log of receipt.logs) {
      if (String(log.address).toLowerCase() !== ONUT_BURN_ADDRESS) continue;
      const parsed = BURN_IFACE.parseLog(log);
      if (parsed && parsed.args.actionType === TOURNAMENT_CREATION && parsed.args.resourceId === expectedResource) {
        paid = parsed.args;
        break;
      }
    }
    if (!paid) return json(400, { ok: false, error: "본인 계정의 대회 개설 소각 결제를 찾을 수 없습니다." });

    const { httpOk, data } = await rpc("create_tournament_with_onut", {
      p_user_id: user.id,
      p_tx_hash: txHash,
      p_payer_wallet: paid.user,
      p_onut_amount: Number(paid.amount),
      p_game_id: String(body?.gameId || ""),
      ...order
    });
    if (!httpOk) return json(500, { ok: false, error: data?.message || "대회 개설 처리 실패" });
    return json(200, data);
  } catch (err) {
    return json(500, { ok: false, error: err?.message || "대회 개설 처리 오류" });
  }
};
