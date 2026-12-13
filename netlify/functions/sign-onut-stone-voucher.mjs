import { ethers } from "ethers";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_5Cgaw-H7k7yM6FDTr4bujQ_4rI8k8dS";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const VOUCHER_SIGNER_PRIVATE_KEY = process.env.VOUCHER_SIGNER_PRIVATE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const BRIDGE_ADDRESS = process.env.ONUT_STONE_BRIDGE_ADDRESS || "0x16Ee0f5e258e2CbE79d1A79d2d4EA50F5c63F21A";
const CHAIN_ID = 204;

const BRIDGE_ABI = [
  "function nonces(address user) view returns (uint256)",
  "function usedOrders(bytes32 orderId) view returns (bool)"
];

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
  if (!SUPABASE_SERVICE_ROLE_KEY || !VOUCHER_SIGNER_PRIVATE_KEY) {
    return json(500, { ok: false, error: "서버 환경변수(SUPABASE_SERVICE_ROLE_KEY, VOUCHER_SIGNER_PRIVATE_KEY)가 설정되지 않았습니다." });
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
    const ordRes = await fetch(
      `${SUPABASE_URL}/rest/v1/magic_stone_onut_orders?id=eq.${encodeURIComponent(orderId)}&user_id=eq.${encodeURIComponent(user.id)}&select=*`,
      {
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
        }
      }
    );
    const orders = await ordRes.json();
    const order = Array.isArray(orders) ? orders[0] : null;
    if (!order) return json(404, { ok: false, error: "본인의 ONUT 교환 주문을 찾을 수 없습니다." });
    if (order.status !== "APPROVED" && order.status !== "PENDING") {
      return json(400, { ok: false, error: `이미 처리되었거나 승인 대기 중인 주문입니다. (${order.status})` });
    }
    if (!ethers.isAddress(order.wallet_address)) return json(400, { ok: false, error: "유효한 지갑 주소가 아닙니다." });

    const recipient = ethers.getAddress(order.wallet_address);
    const orderIdBytes32 = ethers.id(order.id);
    const amount = BigInt(order.onut_amount);

    const provider = new ethers.JsonRpcProvider(OPBNB_RPC);
    const bridge = new ethers.Contract(BRIDGE_ADDRESS, BRIDGE_ABI, provider);
    if (await bridge.usedOrders(orderIdBytes32)) {
      return json(400, { ok: false, error: "이미 온체인에서 수령 완료된 주문입니다." });
    }

    const nonce = await bridge.nonces(recipient);
    const deadline = Math.floor(Date.now() / 1000) + 15 * 60;

    const signer = new ethers.Wallet(VOUCHER_SIGNER_PRIVATE_KEY);
    const signature = await signer.signTypedData(
      { name: "OnutMagicStoneBridge", version: "1", chainId: CHAIN_ID, verifyingContract: BRIDGE_ADDRESS },
      {
        ClaimOnutVoucher: [
          { name: "orderId", type: "bytes32" },
          { name: "recipient", type: "address" },
          { name: "amount", type: "uint256" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" }
        ]
      },
      { orderId: orderIdBytes32, recipient, amount, nonce, deadline }
    );

    return json(200, {
      ok: true,
      bridgeAddress: BRIDGE_ADDRESS,
      chainId: CHAIN_ID,
      orderId: order.id,
      orderIdBytes32,
      recipient,
      amount: amount.toString(),
      nonce: nonce.toString(),
      deadline,
      signature
    });
  } catch (err) {
    return json(500, { ok: false, error: err?.message || "바우처 서명 오류" });
  }
};
