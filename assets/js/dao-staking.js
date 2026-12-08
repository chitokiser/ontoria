// ============================================================
// 🗳️ ONUT 스테이커 DAO — 안건 발의 · 찬반 투표 화면 (index.html #dao)
//  - 발의: OnutBank에 100,000 ONUT 이상 스테이킹한 지갑
//  - 투표: 안건 등록 전부터 스테이킹 중인 지갑 · 1 ONUT = 1표 · 지갑당 1표 · 7일
//  - 가스비 0원: 지갑 서명(personal_sign) → Netlify 함수 dao-stake가 서명·온체인 스테이킹 검증 후 기록
//  - 서명 문구는 netlify/functions/dao-stake.mjs의 buildMessage와 글자 하나까지 같아야 한다
// ============================================================
import { supabaseConfig } from "./supabase-config.js";

const OPBNB_RPC = "https://opbnb-mainnet-rpc.bnbchain.org";
const ONUT_BANK = "0x81A0C88bDA7644138C1D84Ca9F2648364220bB02";
const SEL_STAKING_INFO = "0x94eecb50";
const SEL_TOTAL_STAKED = "0x817b1cd2";
const PROPOSE_MIN = 100000n;
const API = "/.netlify/functions/dao-stake";

const root = document.getElementById("daoStakeBoard");

const st = {
  proposals: [],
  myVotes: new Map(),
  stake: null,           // { amount, stakedAt }
  totalStaked: null,
  tab: "active",
  busy: false,
  loaded: false
};

const $ = (sel) => root.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (typeof n === "bigint" ? n : BigInt(Math.floor(Number(n || 0)))).toLocaleString("ko-KR");
const short = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
const wallet = () => window.OnetoriaWallet;
const myAddr = () => String(wallet()?.address || "").toLowerCase();

function utf8Hex(str) {
  return "0x" + Array.from(new TextEncoder().encode(str), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function buildMessage(kind, f) {
  if (kind === "propose") {
    return [
      "ONETORIA DAO 안건 발의",
      `지갑: ${f.address.toLowerCase()}`,
      `제목: ${f.title}`,
      `내용 해시(SHA-256): ${await sha256Hex(f.body)}`,
      `발급 시각: ${f.issuedAt}`
    ].join("\n");
  }
  return [
    "ONETORIA DAO 투표",
    `지갑: ${f.address.toLowerCase()}`,
    `안건: ${f.proposalId}`,
    `선택: ${f.choice === "FOR" ? "찬성(FOR)" : "반대(AGAINST)"}`,
    `발급 시각: ${f.issuedAt}`
  ].join("\n");
}

async function rpcCall(data) {
  const res = await fetch(OPBNB_RPC, {
    method: "POST",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "eth_call", params: [{ to: ONUT_BANK, data }, "latest"] })
  });
  const p = await res.json();
  if (p.error || typeof p.result !== "string" || p.result === "0x") throw new Error("RPC");
  return p.result;
}
const word = (hex, i) => BigInt("0x" + hex.slice(2 + i * 64, 2 + (i + 1) * 64));

async function loadStake() {
  const a = myAddr();
  if (!a) { st.stake = null; return; }
  try {
    const hex = await rpcCall(SEL_STAKING_INFO + a.replace(/^0x/, "").padStart(64, "0"));
    st.stake = { amount: word(hex, 0), stakedAt: word(hex, 1) };
  } catch (_) { st.stake = { amount: null, stakedAt: 0n }; }
}
async function loadTotalStaked() {
  try { st.totalStaked = word(await rpcCall(SEL_TOTAL_STAKED), 0); } catch (_) { st.totalStaked = null; }
}

async function sbGet(path) {
  const res = await fetch(`${supabaseConfig.url}/rest/v1/${path}`, {
    headers: { apikey: supabaseConfig.anonKey, Authorization: `Bearer ${supabaseConfig.anonKey}` },
    cache: "no-store"
  });
  if (!res.ok) throw new Error("DB " + res.status);
  return res.json();
}
async function loadProposals() {
  st.proposals = await sbGet("dao_stake_proposals?select=*&status=eq.ACTIVE&order=created_at.desc&limit=40");
  st.myVotes = new Map();
  const a = myAddr();
  if (a && st.proposals.length) {
    const votes = await sbGet(`dao_stake_votes?voter=ilike.${a}&select=proposal_id,choice,weight`);
    votes.forEach((v) => st.myVotes.set(v.proposal_id, v));
  }
}

function proposalState(p) {
  const ended = Date.parse(p.ends_at) <= Date.now();
  const f = BigInt(Math.floor(Number(p.for_weight || 0)));
  const ag = BigInt(Math.floor(Number(p.against_weight || 0)));
  if (!ended) return { key: "active", label: "투표 중", ended };
  if (f === 0n && ag === 0n) return { key: "rejected", label: "부결 (투표 없음)", ended };
  return f > ag ? { key: "passed", label: "가결", ended } : { key: "rejected", label: "부결", ended };
}
function remainText(endsAt) {
  const ms = Date.parse(endsAt) - Date.now();
  if (ms <= 0) return "마감";
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return d > 0 ? `${d}일 ${h}시간 남음` : h > 0 ? `${h}시간 ${m}분 남음` : `${m}분 남음`;
}
function canVoteOn(p) {
  const s = st.stake;
  if (!myAddr()) return { ok: false, why: "지갑을 연결하면 투표할 수 있어요." };
  if (!s || s.amount === null) return { ok: false, why: "스테이킹 정보를 확인 중이에요." };
  if (s.amount <= 0n) return { ok: false, why: "ONUT을 스테이킹한 지갑만 투표할 수 있어요." };
  const created = BigInt(Math.floor(Date.parse(p.created_at) / 1000));
  if (s.stakedAt === 0n || s.stakedAt > created) return { ok: false, why: "이 안건이 등록된 뒤 스테이킹(추가 포함)해서 이 안건에는 투표할 수 없어요." };
  return { ok: true, why: "" };
}

function setStatus(msg, kind = "") {
  const el = $("#dsStatus");
  if (!el) return;
  el.textContent = msg || "";
  el.dataset.kind = kind;
}

function renderWallet() {
  const a = myAddr();
  const s = st.stake;
  const box = $("#dsWallet");
  if (!a) {
    box.innerHTML = `
      <div class="ds-w-main"><b>지갑 미연결</b><small>지갑을 연결하면 내 스테이킹 수량과 발의·투표 자격을 확인합니다.</small></div>
      <button class="btn btn-primary btn-sm" type="button" data-ds="connect">지갑 연결</button>`;
    return;
  }
  const amt = s?.amount;
  const canPropose = amt !== null && amt !== undefined && amt >= PROPOSE_MIN;
  const share = amt && st.totalStaked ? ` · 전체의 ${(Number(amt * 1000000n / (st.totalStaked || 1n)) / 10000).toFixed(2)}%` : "";
  box.innerHTML = `
    <div class="ds-w-main">
      <b>${esc(short(a))} · 스테이킹 <span class="ds-gold">${amt === null || amt === undefined ? "조회 중…" : fmt(amt) + " ONUT"}</span>${share}</b>
      <small>
        <span class="ds-pill ${canPropose ? "on" : ""}">${canPropose ? "✅ 안건 발의 가능" : `🔒 발의는 ${fmt(PROPOSE_MIN)} ONUT 이상`}</span>
        <span class="ds-pill ${amt > 0n ? "on" : ""}">${amt > 0n ? `✅ 투표권 ${fmt(amt)}표` : "🔒 스테이킹하면 투표 가능"}</span>
      </small>
    </div>
    <button class="btn btn-primary btn-sm" type="button" data-ds="open-propose" ${canPropose ? "" : "disabled"}>＋ 안건 발의</button>`;
}

function proposalCard(p) {
  const ps = proposalState(p);
  const f = Number(p.for_weight || 0), ag = Number(p.against_weight || 0), tot = f + ag;
  const fp = tot > 0 ? (f / tot) * 100 : 0, ap = tot > 0 ? 100 - fp : 0;
  const mine = st.myVotes.get(p.id);
  const elig = canVoteOn(p);
  const part = st.totalStaked && st.totalStaked > 0n ? ` · 전체 스테이킹 대비 참여 ${((tot / Number(st.totalStaked)) * 100).toFixed(2)}%` : "";
  const isLong = String(p.body || "").length > 180;
  let action = "";
  if (ps.ended) action = `<div class="ds-result ${ps.key}">${ps.key === "passed" ? "🎉 가결되었습니다" : "🙅 부결되었습니다"}${mine ? `<small>내 투표: ${mine.choice === "FOR" ? "👍 찬성" : "👎 반대"} · ${fmt(mine.weight)}표</small>` : ""}</div>`;
  else if (mine) action = `<div class="ds-myvote ${mine.choice === "FOR" ? "for" : "against"}">내 투표: ${mine.choice === "FOR" ? "👍 찬성" : "👎 반대"} · ${fmt(mine.weight)}표</div>`;
  else action = `
    <div class="ds-vote-btns">
      <button class="ds-btn for" type="button" data-ds="vote" data-id="${esc(p.id)}" data-choice="FOR" ${elig.ok ? "" : "disabled"}>👍 찬성</button>
      <button class="ds-btn against" type="button" data-ds="vote" data-id="${esc(p.id)}" data-choice="AGAINST" ${elig.ok ? "" : "disabled"}>👎 반대</button>
    </div>
    ${elig.ok ? `<small class="ds-hint">투표권 ${fmt(st.stake.amount)}표 · 한 번 투표하면 바꿀 수 없어요</small>` : `<small class="ds-hint">${esc(elig.why)}</small>`}`;
  return `
    <article class="ds-card ${ps.key}">
      <header>
        <span class="ds-no">#${esc(p.proposal_no)}</span>
        <span class="ds-badge ${ps.key}">● ${ps.label}</span>
        <span class="ds-time">${ps.ended ? new Date(p.ends_at).toLocaleDateString("ko-KR") + " 마감" : remainText(p.ends_at)}</span>
      </header>
      <h4>${esc(p.title)}</h4>
      <p class="ds-body${isLong ? " clamp" : ""}">${esc(p.body)}</p>
      ${isLong ? `<button class="ds-more" type="button" data-ds="more">더 보기</button>` : ""}
      <div class="ds-meta">발의 ${esc(short(p.proposer))} · 발의 당시 스테이킹 ${fmt(p.proposer_stake)} ONUT</div>
      <div class="ds-bar"><i class="for" style="width:${fp.toFixed(2)}%"></i><i class="against" style="width:${ap.toFixed(2)}%"></i></div>
      <div class="ds-tally">
        <span class="for">찬성 ${fmt(f)}표 (${fp.toFixed(1)}%)</span>
        <span class="against">반대 ${fmt(ag)}표 (${ap.toFixed(1)}%)</span>
      </div>
      <div class="ds-meta">${fmt(p.voter_count)}개 지갑 참여${part}</div>
      ${action}
    </article>`;
}

function renderList() {
  const list = $("#dsList");
  const active = st.proposals.filter((p) => Date.parse(p.ends_at) > Date.now());
  const ended = st.proposals.filter((p) => Date.parse(p.ends_at) <= Date.now());
  $("#dsTabActive").textContent = `투표 중 (${active.length})`;
  $("#dsTabEnded").textContent = `종료 (${ended.length})`;
  root.querySelectorAll("[data-ds-tab]").forEach((b) => b.classList.toggle("on", b.dataset.dsTab === st.tab));
  const rows = st.tab === "active" ? active : ended;
  if (!st.loaded) { list.innerHTML = `<div class="ds-empty">안건을 불러오는 중…</div>`; return; }
  list.innerHTML = rows.length
    ? rows.map(proposalCard).join("")
    : `<div class="ds-empty">${st.tab === "active" ? "진행 중인 안건이 없어요. 100,000 ONUT 이상 스테이킹한 지갑이라면 첫 안건을 올려 보세요!" : "아직 종료된 안건이 없어요."}</div>`;
}

function render() { renderWallet(); renderList(); }

async function refresh() {
  try {
    await Promise.all([loadStake(), loadTotalStaked(), loadProposals()]);
    st.loaded = true;
    if ($("#dsStatus")?.dataset.kind === "err") setStatus("");
  } catch (e) {
    st.loaded = true;
    console.warn("[DAO] 불러오기 실패", e);
    st.proposals = [];
    setStatus(/DB 40[04]/.test(String(e?.message)) ? "거버넌스 게시판을 준비 중이에요. 곧 열립니다!" : "안건을 불러오지 못했어요. 잠시 후 새로고침해 주세요.", "err");
  }
  render();
}

async function sign(message) {
  const w = wallet();
  if (!w?.provider?.request || !myAddr()) throw new Error("지갑을 먼저 연결해 주세요.");
  return w.provider.request({ method: "personal_sign", params: [utf8Hex(message), w.address] });
}
async function post(payload) {
  const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
  return data;
}
function friendly(e) {
  if (e?.code === 4001 || /reject|denied|cancel/i.test(String(e?.message))) return "지갑에서 서명을 취소했어요.";
  return e?.message || "처리하지 못했어요.";
}

async function submitProposal() {
  if (st.busy) return;
  const title = $("#dsTitle").value.trim();
  const body = $("#dsBodyIn").value.trim();
  if (title.length < 4 || title.length > 120) return setStatus("제목은 4~120자로 입력해 주세요.", "err");
  if (body.length < 10 || body.length > 4000) return setStatus("내용은 10~4,000자로 입력해 주세요.", "err");
  st.busy = true; setStatus("지갑에서 서명을 확인해 주세요… (가스비 없음)");
  try {
    const issuedAt = new Date().toISOString();
    const address = myAddr();
    const message = await buildMessage("propose", { address, title, body, issuedAt });
    const signature = await sign(message);
    setStatus("서명과 스테이킹 수량을 확인하는 중…");
    await post({ action: "propose", address, title, body, issuedAt, signature });
    $("#dsForm").hidden = true; $("#dsTitle").value = ""; $("#dsBodyIn").value = "";
    st.tab = "active";
    setStatus("✅ 안건이 등록되었어요! 7일 동안 투표가 진행됩니다.", "ok");
    await refresh();
  } catch (e) { setStatus(friendly(e), "err"); }
  st.busy = false;
}

async function castVote(proposalId, choice) {
  if (st.busy) return;
  st.busy = true; setStatus("지갑에서 서명을 확인해 주세요… (가스비 없음)");
  try {
    const issuedAt = new Date().toISOString();
    const address = myAddr();
    const message = await buildMessage("vote", { address, proposalId, choice, issuedAt });
    const signature = await sign(message);
    setStatus("서명과 스테이킹 수량을 확인하는 중…");
    await post({ action: "vote", address, proposalId, choice, issuedAt, signature });
    setStatus(`✅ ${choice === "FOR" ? "찬성" : "반대"} 투표가 반영되었어요!`, "ok");
    await refresh();
  } catch (e) { setStatus(friendly(e), "err"); }
  st.busy = false;
}

function init() {
  root.innerHTML = `
    <div class="ds-rules">
      <div><b>📝 발의</b><span>${fmt(PROPOSE_MIN)} ONUT 이상 스테이킹한 지갑</span></div>
      <div><b>🗳️ 투표</b><span>안건 등록 전부터 스테이킹 중인 지갑 · 1 ONUT = 1표</span></div>
      <div><b>⏳ 기간</b><span>7일 · 찬성 &gt; 반대면 가결</span></div>
      <div><b>⛽ 가스비</b><span>0원 · 지갑 서명만으로 참여</span></div>
    </div>
    <div class="ds-wallet" id="dsWallet"></div>
    <form class="ds-form" id="dsForm" hidden>
      <label>안건 제목 <small id="dsTitleCnt">0/120</small></label>
      <input id="dsTitle" maxlength="120" placeholder="예) 다음 시즌 잭팟 풀의 30%를 신규 게임 이벤트에 배정" />
      <label>제안 내용 <small id="dsBodyCnt">0/4000</small></label>
      <textarea id="dsBodyIn" maxlength="4000" rows="6" placeholder="무엇을, 왜, 어떻게 바꾸자는 안건인지 구체적으로 적어 주세요."></textarea>
      <div class="ds-form-btns">
        <button class="btn btn-ghost btn-sm" type="button" data-ds="close-propose">취소</button>
        <button class="btn btn-primary btn-sm" type="submit">✍️ 서명하고 발의하기</button>
      </div>
      <small class="ds-hint">발의 후에는 수정·삭제할 수 없어요. 진행 중인 안건은 지갑당 1개까지 올릴 수 있어요.</small>
    </form>
    <div class="ds-status" id="dsStatus" role="status" aria-live="polite"></div>
    <div class="ds-tabs">
      <button type="button" data-ds-tab="active" id="dsTabActive" class="on">투표 중</button>
      <button type="button" data-ds-tab="ended" id="dsTabEnded">종료</button>
    </div>
    <div class="ds-list" id="dsList"></div>`;

  root.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-ds],[data-ds-tab]");
    if (!t) return;
    if (t.dataset.dsTab) { st.tab = t.dataset.dsTab; renderList(); return; }
    const a = t.dataset.ds;
    if (a === "connect") wallet()?.connect?.().catch(() => {});
    else if (a === "open-propose") { $("#dsForm").hidden = false; $("#dsTitle").focus(); }
    else if (a === "close-propose") $("#dsForm").hidden = true;
    else if (a === "vote") castVote(t.dataset.id, t.dataset.choice);
    else if (a === "more") { const p = t.previousElementSibling; p.classList.toggle("clamp"); t.textContent = p.classList.contains("clamp") ? "더 보기" : "접기"; }
  });
  $("#dsForm").addEventListener("submit", (ev) => { ev.preventDefault(); submitProposal(); });
  $("#dsTitle").addEventListener("input", (e) => { $("#dsTitleCnt").textContent = `${e.target.value.length}/120`; });
  $("#dsBodyIn").addEventListener("input", (e) => { $("#dsBodyCnt").textContent = `${e.target.value.length}/4000`; });
  document.getElementById("refreshDaoBtn")?.addEventListener("click", refresh);
  window.addEventListener("onetoria:wallet", () => refresh());
  setInterval(() => { if (!document.hidden) renderList(); }, 60000); // 남은 시간 갱신
  render();
  refresh();
}

if (root) init();
