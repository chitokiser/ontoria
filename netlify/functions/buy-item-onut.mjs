import { ethers } from "ethers";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_5Cgaw-H7k7yM6FDTr4bujQ_4rI8k8dS";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const ONUT_BURN_ADDRESS = "0x33EC71284dc3735A891A960F2d311f58c29D646B".toLowerCase();
const ITEMS = new Set(["billiards_power_50", "suika_item_x2"]); // 가격은 컨트랙트 itemFees가 강제
const ITEM_PURCHASE = 0n;

const BURN_IFACE = new ethers.Interface([
  "event OnutBurned(address indexed user, uint8 indexed actionType, bytes32 indexed actionId, bytes32 resourceId, uint256 amount)"
]);

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

const db = (path, init = {}) =>
  fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` }
  });

async function ownedItem(userId, itemId) {
  const res = await db(`user_items?user_id=eq.${userId}&item_id=eq.${itemId}&select=item_id`);
  if (!res.ok) return null; // 테이블 미생성 등
  return (await res.json()).length > 0;
}

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  if (!SERVICE_KEY) return json(500, { ok: false, error: "서버 환경변수가 설정되지 않았습니다." });

  try {
    const auth = req.headers.get("authorization") || "";
    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: SUPABASE_ANON_KEY } });
    const user = userRes.ok ? await userRes.json() : null;
    if (!user?.id) return json(401, { ok: false, error: "로그인 후 이용해 주세요." });

    const body = await req.json();
    const itemId = String(body?.itemId || "");
    if (!ITEMS.has(itemId)) return json(400, { ok: false, error: "판매하지 않는 상품입니다." });

    const owned = await ownedItem(user.id, itemId);
    if (owned === null) return json(503, { ok: false, error: "상점 서버가 아직 준비되지 않았습니다. 결제는 진행되지 않았습니다." });
    if (body?.preflight) {
      return owned ? json(200, { ok: false, error: "이미 보유한 아이템입니다." }) : json(200, { ok: true });
    }
    if (owned) return json(200, { ok: true, alreadyOwned: true });

    const txHash = String(body?.txHash || "").toLowerCase();
    const nonce = String(body?.nonce || "");
    if (!/^0x[0-9a-f]{64}$/.test(txHash) || !nonce) return json(400, { ok: false, error: "결제 정보가 올바르지 않습니다." });

    const receipt = await new ethers.JsonRpcProvider(OPBNB_RPC).getTransactionReceipt(txHash);
    if (!receipt) return json(409, { ok: false, error: "아직 블록에 확정되지 않았습니다. 잠시 후 다시 눌러 주세요." });
    if (receipt.status !== 1) return json(400, { ok: false, code: "TX_FAILED", error: "실패한 결제입니다. 다시 결제해 주세요." });

    // actionId = keccak256("계정id:nonce") 이므로 남의 결제는 사용할 수 없음
    const actionId = ethers.id(`${user.id}:${nonce}`);
    const paid = receipt.logs
      .filter((log) => String(log.address).toLowerCase() === ONUT_BURN_ADDRESS)
      .map((log) => BURN_IFACE.parseLog(log))
      .find((p) => p && p.args.actionType === ITEM_PURCHASE && p.args.actionId === actionId && p.args.resourceId === ethers.id(itemId));
    if (!paid) return json(400, { ok: false, error: "본인 계정의 아이템 결제를 찾을 수 없습니다." });

    const res = await db("user_items", {
      method: "POST",
      body: JSON.stringify({
        user_id: user.id,
        item_id: itemId,
        tx_hash: txHash,
        payer_wallet: paid.args.user,
        onut_amount: Number(paid.args.amount)
      })
    });
    if (!res.ok && !(await ownedItem(user.id, itemId))) return json(500, { ok: false, error: "아이템 지급에 실패했습니다. 다시 눌러 주세요." });
    return json(200, { ok: true });
  } catch (err) {
    return json(500, { ok: false, error: err?.message || "상점 처리 오류" });
  }
};
