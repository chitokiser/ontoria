// ONETORIA community board: wallet signature + live OnutBank staking verification
import { ethers } from "ethers";
import { createHash } from "node:crypto";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const ONUT_BANK = process.env.ONUT_BANK_ADDRESS || "0x81A0C88bDA7644138C1D84Ca9F2648364220bB02";
const MIN_STAKE = 1000n;
const SIGN_WINDOW_MS = 10 * 60 * 1000;
const STAKING_INFO_SELECTOR = "0x94eecb50";

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
}
function sbHeaders(extra = {}) {
  return { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json", ...extra };
}
async function readStake(address) {
  const data = STAKING_INFO_SELECTOR + address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const res = await fetch(OPBNB_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "eth_call", params: [{ to: ONUT_BANK, data }, "latest"] }) });
  if (!res.ok) throw new Error("RPC_HTTP_" + res.status);
  const payload = await res.json();
  const hex = payload?.result;
  if (payload?.error || typeof hex !== "string" || hex.length < 66) throw new Error("RPC_BAD_RESULT");
  return { amount: BigInt("0x" + hex.slice(2, 66)) };
}
function sha(body) { return createHash("sha256").update(body, "utf8").digest("hex"); }
function buildMessage(kind, f) {
  if (kind === "post") return ["ONETORIA 커뮤니티 글 작성", `지갑: ${f.address.toLowerCase()}`, `머릿말: ${f.category}`, `제목: ${f.title}`, `내용 해시(SHA-256): ${sha(f.body)}`, `발급 시각: ${f.issuedAt}`].join("\n");
  if (kind === "comment") return ["ONETORIA 커뮤니티 댓글", `지갑: ${f.address.toLowerCase()}`, `글: ${f.postId}`, `내용 해시(SHA-256): ${sha(f.body)}`, `발급 시각: ${f.issuedAt}`].join("\n");
  return ["ONETORIA 커뮤니티 좋아요", `지갑: ${f.address.toLowerCase()}`, `글: ${f.postId}`, `발급 시각: ${f.issuedAt}`].join("\n");
}
function checkSignature(message, signature, address) { try { return ethers.verifyMessage(message, signature).toLowerCase() === address.toLowerCase(); } catch { return false; } }
function checkIssuedAt(value) { const t = Date.parse(value); return Number.isFinite(t) && Math.abs(Date.now() - t) <= SIGN_WINDOW_MS; }

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  if (!SUPABASE_SERVICE_ROLE_KEY) return json(500, { ok: false, error: "서버 환경변수가 설정되지 않았습니다." });
  let b; try { b = await req.json(); } catch { return json(400, { ok: false, error: "INVALID_JSON" }); }
  const action = String(b?.action || "");
  const rawAddress = String(b?.address || "");
  if (!ethers.isAddress(rawAddress)) return json(400, { ok: false, error: "유효한 지갑 주소가 아닙니다." });
  const address = ethers.getAddress(rawAddress);
  const issuedAt = String(b?.issuedAt || "");
  const signature = String(b?.signature || "");
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) return json(400, { ok: false, error: "서명 형식이 올바르지 않습니다." });
  if (!checkIssuedAt(issuedAt)) return json(400, { ok: false, error: "서명이 만료되었습니다. 다시 시도해 주세요." });
  let stake = null;
  if (action === "post" || action === "comment") {
    try { stake = await readStake(address); } catch { return json(502, { ok: false, error: "ONUT 스테이킹 정보를 확인하지 못했습니다." }); }
    if (stake.amount < MIN_STAKE) return json(403, { ok: false, error: `글과 댓글은 ${MIN_STAKE.toLocaleString()} ONUT 이상 스테이킹한 지갑만 작성할 수 있습니다. (현재 ${stake.amount.toLocaleString()} ONUT)` });
  }

  if (action === "post") {
    const category = String(b.category || "");
    const title = String(b.title || "").trim();
    const body = String(b.body || "").trim();
    if (!["게임요구사항", "시스템개선사항", "ONUT", "문의"].includes(category)) return json(400, { ok: false, error: "올바른 머릿말을 선택해 주세요." });
    if (title.length < 2 || title.length > 120 || body.length < 2 || body.length > 8000) return json(400, { ok: false, error: "제목 또는 내용 길이가 올바르지 않습니다." });
    const message = buildMessage("post", { address, category, title, body, issuedAt });
    if (!checkSignature(message, signature, address)) return json(401, { ok: false, error: "지갑 서명이 일치하지 않습니다." });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/community_posts`, { method: "POST", headers: sbHeaders({ Prefer: "return=representation" }), body: JSON.stringify({ author_address: address, category, title, body, message, signature }) });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("community post insert failed", { status: res.status, detail });
      if (res.status === 409) return json(409, { ok: false, error: "이미 등록된 서명입니다." });
      return json(500, { ok: false, error: "글 저장에 실패했습니다.", code: `SUPABASE_${res.status}` });
    }
    const [row] = await res.json(); return json(200, { ok: true, post: row });
  }

  if (action === "comment") {
    const postId = String(b.postId || ""); const body = String(b.body || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(postId) || body.length < 1 || body.length > 2000) return json(400, { ok: false, error: "댓글 내용을 확인해 주세요." });
    const message = buildMessage("comment", { address, postId, body, issuedAt });
    if (!checkSignature(message, signature, address)) return json(401, { ok: false, error: "지갑 서명이 일치하지 않습니다." });
    const pq = await fetch(`${SUPABASE_URL}/rest/v1/community_posts?id=eq.${postId}&select=id`, { headers: sbHeaders() });
    if (!pq.ok || !(await pq.json()).length) return json(404, { ok: false, error: "게시글을 찾을 수 없습니다." });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/community_comments`, { method: "POST", headers: sbHeaders({ Prefer: "return=representation" }), body: JSON.stringify({ post_id: postId, author_address: address, body, message, signature }) });
    if (!res.ok) { if (res.status === 409) return json(409, { ok: false, error: "이미 등록된 서명입니다." }); return json(500, { ok: false, error: "댓글 저장에 실패했습니다." }); }
    const [row] = await res.json(); return json(200, { ok: true, comment: row });
  }

  if (action === "like") {
    const postId = String(b.postId || "");
    if (!/^[0-9a-f-]{36}$/i.test(postId)) return json(400, { ok: false, error: "글 번호가 올바르지 않습니다." });
    const message = buildMessage("like", { address, postId, issuedAt });
    if (!checkSignature(message, signature, address)) return json(401, { ok: false, error: "지갑 서명이 일치하지 않습니다." });
    const pq = await fetch(`${SUPABASE_URL}/rest/v1/community_posts?id=eq.${postId}&select=id`, { headers: sbHeaders() });
    if (!pq.ok || !(await pq.json()).length) return json(404, { ok: false, error: "게시글을 찾을 수 없습니다." });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/community_likes`, { method: "POST", headers: sbHeaders({ Prefer: "return=representation" }), body: JSON.stringify({ post_id: postId, voter_address: address, message, signature }) });
    if (!res.ok) { if (res.status === 409) return json(409, { ok: false, error: "이미 좋아요를 누른 글입니다." }); return json(500, { ok: false, error: "좋아요 저장에 실패했습니다." }); }
    const [row] = await res.json(); return json(200, { ok: true, like: row });
  }

  return json(400, { ok: false, error: "UNKNOWN_ACTION" });
};
