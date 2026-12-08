// ============================================================
// 🗳️ ONUT 스테이커 DAO — 안건 발의 · 찬반 투표 (지갑 서명 검증)
//  POST { action: "propose", address, title, body, issuedAt, signature }
//  POST { action: "vote", address, proposalId, choice: "FOR"|"AGAINST", issuedAt, signature }
//  - 서명 메시지는 서버가 같은 규칙으로 다시 만들어 비교 (assets/js/dao-staking.js의 buildMessage와 동일해야 함)
//  - 스테이킹 수량은 opBNB OnutBank.stakingInfo(address)를 공식 RPC로 직접 조회
//  - 발의: 100,000 ONUT 이상 · 진행 중 안건은 지갑당 1개
//  - 투표: 안건 등록 시각 이전부터 스테이킹 중(stakedAt ≤ created_at) · 1 ONUT = 1표 · 지갑당 1표
// ============================================================
import { ethers } from "ethers";
import { createHash } from "node:crypto";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://uxnrwmaxkatdfpxloirq.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const OPBNB_RPC = process.env.OPBNB_MAINNET_RPC || "https://opbnb-mainnet-rpc.bnbchain.org";
const ONUT_BANK = process.env.ONUT_BANK_ADDRESS || "0x81A0C88bDA7644138C1D84Ca9F2648364220bB02";

export const PROPOSE_MIN_STAKE = 100000n; // ONUT decimals = 0
export const VOTING_DAYS = 7;
const SIGN_WINDOW_MS = 10 * 60 * 1000; // 서명 유효 시간 ±10분
const STAKING_INFO_SELECTOR = "0x94eecb50"; // stakingInfo(address)

export function buildMessage(kind, f) {
  if (kind === "propose") {
    return [
      "ONETORIA DAO 안건 발의",
      `지갑: ${String(f.address).toLowerCase()}`,
      `제목: ${f.title}`,
      `내용 해시(SHA-256): ${createHash("sha256").update(f.body, "utf8").digest("hex")}`,
      `발급 시각: ${f.issuedAt}`
    ].join("\n");
  }
  return [
    "ONETORIA DAO 투표",
    `지갑: ${String(f.address).toLowerCase()}`,
    `안건: ${f.proposalId}`,
    `선택: ${f.choice === "FOR" ? "찬성(FOR)" : "반대(AGAINST)"}`,
    `발급 시각: ${f.issuedAt}`
  ].join("\n");
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}

function sbHeaders(extra = {}) {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
    ...extra
  };
}

async function readStake(address) {
  const data = STAKING_INFO_SELECTOR + address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const res = await fetch(OPBNB_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "eth_call", params: [{ to: ONUT_BANK, data }, "latest"] })
  });
  if (!res.ok) throw new Error("RPC_HTTP_" + res.status);
  const payload = await res.json();
  const hex = payload?.result;
  if (payload?.error || typeof hex !== "string" || hex.length < 2 + 64 * 2) throw new Error("RPC_BAD_RESULT");
  const word = (i) => BigInt("0x" + hex.slice(2 + i * 64, 2 + (i + 1) * 64));
  return { amount: word(0), stakedAt: word(1) };
}

function checkSignature(message, signature, address) {
  try {
    const recovered = ethers.verifyMessage(message, signature);
    return recovered.toLowerCase() === address.toLowerCase();
  } catch {
    return false;
  }
}

function checkIssuedAt(issuedAt) {
  const t = Date.parse(issuedAt);
  return Number.isFinite(t) && Math.abs(Date.now() - t) <= SIGN_WINDOW_MS;
}

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  if (!SUPABASE_SERVICE_ROLE_KEY) return json(500, { ok: false, error: "서버 환경변수(SUPABASE_SERVICE_ROLE_KEY)가 설정되지 않았습니다." });

  let b;
  try { b = await req.json(); } catch { return json(400, { ok: false, error: "INVALID_JSON" }); }

  const action = String(b?.action || "");
  const rawAddress = String(b?.address || "");
  if (!ethers.isAddress(rawAddress)) return json(400, { ok: false, error: "유효한 지갑 주소가 아닙니다." });
  const address = ethers.getAddress(rawAddress);
  const issuedAt = String(b?.issuedAt || "");
  const signature = String(b?.signature || "");
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) return json(400, { ok: false, error: "서명 형식이 올바르지 않습니다." });
  if (!checkIssuedAt(issuedAt)) return json(400, { ok: false, error: "서명이 만료되었습니다. 다시 시도해 주세요." });

  let stake;
  try { stake = await readStake(address); } catch (e) {
    return json(502, { ok: false, error: "opBNB 스테이킹 정보를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요." });
  }

  if (action === "propose") {
    const title = String(b?.title || "").trim();
    const body = String(b?.body || "").trim();
    if (title.length < 4 || title.length > 120) return json(400, { ok: false, error: "제목은 4~120자로 입력해 주세요." });
    if (body.length < 10 || body.length > 4000) return json(400, { ok: false, error: "내용은 10~4,000자로 입력해 주세요." });
    const message = buildMessage("propose", { address, title, body, issuedAt });
    if (!checkSignature(message, signature, address)) return json(401, { ok: false, error: "지갑 서명이 일치하지 않습니다." });
    if (stake.amount < PROPOSE_MIN_STAKE) {
      return json(403, { ok: false, error: `안건 발의는 ${PROPOSE_MIN_STAKE.toLocaleString()} ONUT 이상 스테이킹한 지갑만 가능합니다. (현재 ${stake.amount.toLocaleString()} ONUT)` });
    }
    // 진행 중 안건은 지갑당 1개
    const nowIso = new Date().toISOString();
    const q = await fetch(`${SUPABASE_URL}/rest/v1/dao_stake_proposals?proposer=eq.${address}&status=eq.ACTIVE&ends_at=gt.${encodeURIComponent(nowIso)}&select=id`, { headers: sbHeaders() });
    const open = q.ok ? await q.json() : [];
    if (Array.isArray(open) && open.length > 0) return json(409, { ok: false, error: "이미 진행 중인 안건이 있습니다. 투표가 끝난 뒤 새 안건을 올릴 수 있어요." });

    const endsAt = new Date(Date.now() + VOTING_DAYS * 86400 * 1000).toISOString();
    const ins = await fetch(`${SUPABASE_URL}/rest/v1/dao_stake_proposals`, {
      method: "POST",
      headers: sbHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify({ proposer: address, proposer_stake: stake.amount.toString(), title, body, ends_at: endsAt, message, signature })
    });
    if (!ins.ok) {
      const t = await ins.text();
      if (ins.status === 409 || /duplicate/i.test(t)) return json(409, { ok: false, error: "이미 등록된 서명입니다." });
      return json(500, { ok: false, error: "안건 저장에 실패했습니다." });
    }
    const [row] = await ins.json();
    return json(200, { ok: true, proposal: row });
  }

  if (action === "vote") {
    const proposalId = String(b?.proposalId || "");
    const choice = String(b?.choice || "");
    if (!/^[0-9a-f-]{36}$/i.test(proposalId)) return json(400, { ok: false, error: "안건 번호가 올바르지 않습니다." });
    if (choice !== "FOR" && choice !== "AGAINST") return json(400, { ok: false, error: "찬성 또는 반대를 선택해 주세요." });
    const message = buildMessage("vote", { address, proposalId, choice, issuedAt });
    if (!checkSignature(message, signature, address)) return json(401, { ok: false, error: "지갑 서명이 일치하지 않습니다." });

    const pq = await fetch(`${SUPABASE_URL}/rest/v1/dao_stake_proposals?id=eq.${proposalId}&select=id,created_at,ends_at,status`, { headers: sbHeaders() });
    const [p] = pq.ok ? await pq.json() : [];
    if (!p) return json(404, { ok: false, error: "안건을 찾을 수 없습니다." });
    if (p.status !== "ACTIVE" || Date.parse(p.ends_at) <= Date.now()) return json(400, { ok: false, error: "투표가 마감된 안건입니다." });
    if (stake.amount <= 0n) return json(403, { ok: false, error: "ONUT을 스테이킹한 지갑만 투표할 수 있습니다." });
    const createdSec = BigInt(Math.floor(Date.parse(p.created_at) / 1000));
    if (stake.stakedAt === 0n || stake.stakedAt > createdSec) {
      return json(403, { ok: false, error: "이 안건이 등록되기 전부터 스테이킹 중인 지갑만 투표할 수 있습니다. (안건 등록 후 새로 스테이킹·추가 스테이킹한 경우 이 안건에는 투표 불가)" });
    }

    const ins = await fetch(`${SUPABASE_URL}/rest/v1/dao_stake_votes`, {
      method: "POST",
      headers: sbHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify({ proposal_id: proposalId, voter: address, choice, weight: stake.amount.toString(), message, signature })
    });
    if (!ins.ok) {
      const t = await ins.text();
      if (ins.status === 409 || /duplicate/i.test(t)) return json(409, { ok: false, error: "이미 이 안건에 투표했습니다." });
      return json(500, { ok: false, error: "투표 저장에 실패했습니다." });
    }
    const [row] = await ins.json();
    return json(200, { ok: true, vote: row });
  }

  return json(400, { ok: false, error: "UNKNOWN_ACTION" });
};
