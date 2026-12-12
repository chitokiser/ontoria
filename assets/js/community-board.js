import { supabaseConfig } from "./supabase-config.js";

const root = document.getElementById("communityBoard");
if (root) {
  const API = "/.netlify/functions/community-board";
  const MIN_STAKE = 1000n;
  const ONUT_BANK = "0x81A0C88bDA7644138C1D84Ca9F2648364220bB02";
  const STAKING_INFO_SELECTOR = "0x94eecb50";
  const OPBNB_RPC = "https://opbnb-mainnet-rpc.bnbchain.org";
  const state = { posts: [], comments: new Map(), myLikes: new Set(), category: "전체", stake: null, openPost: null, busy: false, locale: localStorage.getItem("onetoria-community-lang") === "en" ? "en" : "ko" };
  const categoryEn = { "전체": "All", "게임요구사항": "Game Requirements", "시스템개선사항": "System Improvements", "ONUT": "ONUT", "문의": "Inquiries" };
  const categoryKo = { All: "전체", "Game Requirements": "게임요구사항", "System Improvements": "시스템개선사항", ONUT: "ONUT", Inquiries: "문의" };
  const text = {
    ko: { loadError:"커뮤니티를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.", disconnected:"지갑 미연결", walletHint:"글·댓글은 1,000 ONUT 이상 스테이킹한 지갑만 가능합니다.", connect:"지갑 연결", checking:"조회 중", eligible:"✅ 글·댓글 작성 가능", needStake:"🔒 1,000 ONUT 이상 필요", newPost:"＋ 새 글", author:"작성자", comments:"댓글 보기", rewardPaid:"지급 완료", rewardPending:"관리자 승인 대기", noComments:"아직 댓글이 없습니다.", noPosts:"등록된 글이 없습니다.", walletSign:"지갑 서명을 확인해 주세요…", posted:"글이 등록되었습니다.", postError:"글 등록에 실패했습니다.", commentError:"댓글 등록에 실패했습니다.", likeError:"좋아요 처리에 실패했습니다.", needPostStake:"1,000 ONUT 이상 스테이킹한 지갑만 글을 작성할 수 있습니다.", needCommentStake:"1,000 ONUT 이상 스테이킹한 지갑만 댓글을 작성할 수 있습니다.", lengthError:"제목 또는 내용 길이를 확인해 주세요." },
    en: { loadError:"Could not load the community. Please try again.", disconnected:"Wallet not connected", walletHint:"Only wallets staking at least 1,000 ONUT can post or comment.", connect:"Connect Wallet", checking:"Checking", eligible:"✅ Posting/comments available", needStake:"🔒 1,000 ONUT required", newPost:"＋ New Post", author:"Author", comments:"View Comments", rewardPaid:"Reward Paid", rewardPending:"Pending Admin Approval", noComments:"No comments yet.", noPosts:"No posts yet.", walletSign:"Please confirm the wallet signature…", posted:"Your post was published.", postError:"Failed to publish the post.", commentError:"Failed to add the comment.", likeError:"Failed to add the like.", needPostStake:"Only wallets staking at least 1,000 ONUT can create posts.", needCommentStake:"Only wallets staking at least 1,000 ONUT can add comments.", lengthError:"Check the title and content length." }
  };
  const t = (key) => text[state.locale][key];
  const $ = (s) => root.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const short = (a) => a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "";
  const wallet = () => window.OnetoriaWallet;
  const addr = () => String(wallet()?.address || "").toLowerCase();

  async function sbGet(path) {
    const res = await fetch(`${supabaseConfig.url}/rest/v1/${path}`, { headers: { apikey: supabaseConfig.anonKey, Authorization: `Bearer ${supabaseConfig.anonKey}` }, cache: "no-store" });
    if (!res.ok) throw new Error("DB_" + res.status);
    return res.json();
  }
  async function rpcCall(data) {
    const res = await fetch(OPBNB_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "eth_call", params: [{ to: ONUT_BANK, data }, "latest"] }) });
    const p = await res.json(); if (p.error || !p.result) throw new Error("RPC"); return p.result;
  }
  async function loadStake() {
    const a = addr(); if (!a) { state.stake = null; return; }
    try {
      const hex = await rpcCall(STAKING_INFO_SELECTOR + a.replace(/^0x/, "").padStart(64, "0"));
      state.stake = BigInt("0x" + hex.slice(2, 66));
    } catch { state.stake = null; }
  }
  async function load() {
    try {
      await loadStake();
      state.posts = await sbGet("community_posts?select=*&order=created_at.desc&limit=100");
      state.myLikes = new Set();
      if (addr()) {
        const likes = await sbGet(`community_likes?voter_address=ilike.${addr()}&select=post_id`);
        likes.forEach((l) => state.myLikes.add(l.post_id));
      }
      render();
    } catch (e) {
      root.innerHTML = `<div class="cb-empty">${esc(t("loadError"))}</div>`;
    }
  }
  async function loadComments(postId) {
    state.comments.set(postId, await sbGet(`community_comments?post_id=eq.${postId}&select=*&order=created_at.asc&limit=200`));
  }
  function eligible() { return Boolean(addr()) && state.stake !== null && state.stake >= MIN_STAKE; }
  function utf8Hex(str) { return "0x" + Array.from(new TextEncoder().encode(str), (b) => b.toString(16).padStart(2, "0")).join(""); }
  async function sha256Hex(str) { const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)); return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join(""); }
  async function sign(kind, postId = "", extra = {}) {
    const issuedAt = new Date().toISOString(); let message;
    if (kind === "post") message = ["ONETORIA 커뮤니티 글 작성", `지갑: ${addr()}`, `머릿말: ${extra.category}`, `제목: ${extra.title}`, `내용 해시(SHA-256): ${await sha256Hex(extra.body)}`, `발급 시각: ${issuedAt}`].join("\n");
    if (kind === "comment") message = ["ONETORIA 커뮤니티 댓글", `지갑: ${addr()}`, `글: ${postId}`, `내용 해시(SHA-256): ${await sha256Hex(extra.body)}`, `발급 시각: ${issuedAt}`].join("\n");
    if (kind === "like") message = ["ONETORIA 커뮤니티 좋아요", `지갑: ${addr()}`, `글: ${postId}`, `발급 시각: ${issuedAt}`].join("\n");
    const signature = await wallet().provider.request({ method: "personal_sign", params: [utf8Hex(message), addr()] });
    return { issuedAt, signature, message };
  }
  async function post(payload) {
    const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({})); if (!res.ok || !data.ok) throw new Error(data.error || "요청 실패"); return data;
  }
  function status(msg, kind = "") { const el = $("#cbStatus"); if (el) { el.textContent = msg; el.dataset.kind = kind; } }

  function walletCard() {
    const a = addr(), s = state.stake;
    if (!a) return `<div class="cb-wallet"><div><b>${t("disconnected")}</b><small>${t("walletHint")}</small></div><button class="btn btn-primary btn-sm" data-cb="connect">${t("connect")}</button></div>`;
    const ok = s !== null && s >= MIN_STAKE;
    return `<div class="cb-wallet"><div><b>${esc(short(a))}</b><small>${state.locale === "ko" ? "스테이킹" : "Staked"} <strong>${s === null ? t("checking") : s.toLocaleString(state.locale === "ko" ? "ko-KR" : "en-US") + " ONUT"}</strong></small><span class="cb-pill ${ok ? "on" : ""}">${ok ? t("eligible") : t("needStake")}</span></div><button class="btn btn-primary btn-sm" data-cb="open-form" ${ok ? "" : "disabled"}>${t("newPost")}</button></div>`;
  }

  function postCard(p) {
    const liked = state.myLikes.has(p.id);
    const reward = p.reward_units || 0;
    return `<article class="cb-post">
      <header><span class="cb-category">${esc(state.locale === "en" ? categoryEn[p.category] || p.category : p.category)}</span><span class="cb-no">#${esc(p.post_no)}</span><time>${new Date(p.created_at).toLocaleString(state.locale === "ko" ? "ko-KR" : "en-US")}</time></header>
      <button class="cb-title" data-cb="open-post" data-id="${esc(p.id)}">${esc(p.title)}</button>
      <p class="cb-body">${esc(p.body)}</p>
      <footer><span>${t("author")} ${esc(short(p.author_address))}</span><button class="cb-like ${liked ? "on" : ""}" data-cb="like" data-id="${esc(p.id)}" ${liked ? "disabled" : ""}>♥ ${Number(p.likes_count || 0).toLocaleString(state.locale === "ko" ? "ko-KR" : "en-US")}</button><button class="cb-comments" data-cb="open-post" data-id="${esc(p.id)}">${t("comments")}</button></footer>
      ${reward > 0 ? `<div class="cb-reward ${p.reward_status === "PAID" ? "paid" : ""}">${p.reward_status === "PAID" ? t("rewardPaid") : t("rewardPending")} · ${reward.toLocaleString(state.locale === "ko" ? "ko-KR" : "en-US")} ONUT</div>` : ""}
    </article>`;
  }

  function renderModal() {
    const el = $("#cbModal"); if (!el) return;
    const p = state.posts.find((x) => x.id === state.openPost);
    if (!p) { el.hidden = true; return; }
    const comments = state.comments.get(p.id) || [];
    el.hidden = false;
    $("#cbModalPost").innerHTML = `<span class="cb-category">${esc(state.locale === "en" ? categoryEn[p.category] || p.category : p.category)}</span><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p><small>${t("author")} ${esc(short(p.author_address))} · ${new Date(p.created_at).toLocaleString(state.locale === "ko" ? "ko-KR" : "en-US")}</small>`;
    $("#cbCommentList").innerHTML = comments.length ? comments.map((c) => `<div class="cb-comment"><div><b>${esc(short(c.author_address))}</b><time>${new Date(c.created_at).toLocaleString(state.locale === "ko" ? "ko-KR" : "en-US")}</time></div><p>${esc(c.body)}</p></div>`).join("") : `<div class="cb-empty">${t("noComments")}</div>`;
  }

  function applyLanguage() {
    root.querySelectorAll("[data-cb-category]").forEach((b) => {
      b.textContent = state.locale === "en" ? categoryEn[b.dataset.cbCategory] : b.dataset.cbCategory;
    });
    const categorySelect = $("#cbCategory");
    if (categorySelect) {
      [...categorySelect.options].forEach((option) => { option.textContent = state.locale === "en" ? categoryEn[option.value] : option.value; });
      categorySelect.setAttribute("aria-label", state.locale === "en" ? "Category" : "머릿말");
    }
    $("#cbTitle").placeholder = state.locale === "en" ? "Title" : "제목";
    $("#cbBody").placeholder = state.locale === "en" ? "Write your post" : "내용을 입력하세요";
    $("#cbCommentBody").placeholder = state.locale === "en" ? "Write a comment" : "댓글을 입력하세요";
    root.querySelector('[data-cb="close-form"]').textContent = state.locale === "en" ? "Cancel" : "취소";
    $("#cbSubmit").textContent = state.locale === "en" ? "Sign & Publish" : "지갑 서명 후 등록";
    root.querySelector('[data-cb="close-modal"]').textContent = state.locale === "en" ? "Close" : "닫기";
    $("#cbCommentSubmit").textContent = state.locale === "en" ? "Post Comment" : "댓글 등록";
    root.querySelectorAll("[data-cb-language]").forEach((b) => b.classList.toggle("on", b.dataset.cbLanguage === state.locale));
    const sectionTitle = document.getElementById("cbSectionTitle");
    if (sectionTitle) sectionTitle.innerHTML = state.locale === "en" ? `User <span class="gradient-text-cyan">Community Board</span>` : `유저 <span class="gradient-text-cyan">커뮤니티 게시판</span>`;
    const sectionDesc = document.getElementById("cbSectionDesc");
    if (sectionDesc) sectionDesc.innerHTML = state.locale === "en" ? `Categories: <b>Game Requirements · System Improvements · ONUT · Inquiries</b>. Only wallets staking at least <b>1,000 ONUT</b> in OnutBank can create posts or comments.` : `머릿말은 <b>게임요구사항 · 시스템개선사항 · ONUT · 문의</b>로 나뉩니다. 글과 댓글은 OnutBank에 <b>1,000 ONUT 이상 스테이킹</b>한 지갑만 작성할 수 있습니다.`;
    const sectionHeading = document.getElementById("cbSectionHeading");
    if (sectionHeading) sectionHeading.textContent = state.locale === "en" ? "💬 ONUT Staker Community" : "💬 ONUT 스테이커 커뮤니티";
    const sectionReward = document.getElementById("cbSectionReward");
    if (sectionReward) sectionReward.textContent = state.locale === "en" ? "Every 100 likes automatically creates 1 ONUT of reward eligibility. Rewards are paid after admin approval." : "좋아요 100개마다 1 ONUT 보상 대상을 자동 집계하고, 관리자 승인 후 지갑으로 지급합니다.";
    render();
  }

  function render() {
    $("#cbWallet").innerHTML = walletCard();
    const filtered = state.category === "전체" ? state.posts : state.posts.filter((p) => p.category === state.category);
    $("#cbList").innerHTML = filtered.length ? filtered.map(postCard).join("") : `<div class="cb-empty">${t("noPosts")}</div>`;
    renderModal();
  }

  root.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cb]"); if (!b) return;
    const action = b.dataset.cb;
    if (action === "connect") { await wallet()?.connect(); await load(); return; }
    if (action === "open-form") { $("#cbForm").hidden = false; $("#cbTitle").focus(); return; }
    if (action === "close-form") { $("#cbForm").hidden = true; return; }
    if (action === "open-post") { state.openPost = b.dataset.id; await loadComments(state.openPost); renderModal(); return; }
    if (action === "close-modal") { state.openPost = null; renderModal(); return; }
    if (action === "like") {
      if (!addr()) { await wallet()?.connect(); }
      if (!addr()) return;
      if (state.busy) return; state.busy = true;
      try { const sig = await sign("like", b.dataset.id); await post({ action: "like", address: addr(), postId: b.dataset.id, issuedAt: sig.issuedAt, signature: sig.signature }); state.myLikes.add(b.dataset.id); await load(); }
      catch (err) { alert(err.message || "좋아요 처리에 실패했습니다."); } finally { state.busy = false; }
    }
  });

  root.querySelectorAll("[data-cb-language]").forEach((b) => b.addEventListener("click", () => {
    state.locale = b.dataset.cbLanguage;
    localStorage.setItem("onetoria-community-lang", state.locale);
    root.querySelectorAll("[data-cb-language]").forEach((x) => x.classList.toggle("on", x === b));
    applyLanguage();
  }));

  root.querySelectorAll("[data-cb-category]").forEach((b) => b.addEventListener("click", () => {
    state.category = b.dataset.cbCategory;
    root.querySelectorAll("[data-cb-category]").forEach((x) => x.classList.toggle("on", x === b));
    render();
  }));

  $("#cbSubmit")?.addEventListener("click", async () => {
    if (state.busy) return;
    const category = $("#cbCategory").value, title = $("#cbTitle").value.trim(), body = $("#cbBody").value.trim();
    if (!eligible()) return status(t("needPostStake"), "err");
    if (title.length < 2 || title.length > 120 || body.length < 2 || body.length > 8000) return status(t("lengthError"), "err");
    state.busy = true; status(t("walletSign"));
    try { const sig = await sign("post", "", { category, title, body }); await post({ action: "post", address: addr(), category, title, body, issuedAt: sig.issuedAt, signature: sig.signature }); $("#cbForm").hidden = true; $("#cbTitle").value = ""; $("#cbBody").value = ""; status(t("posted"), "ok"); await load(); }
    catch (err) { status(err.message || t("postError"), "err"); } finally { state.busy = false; }
  });

  $("#cbCommentSubmit")?.addEventListener("click", async () => {
    if (!state.openPost || state.busy) return;
    if (!eligible()) return alert(t("needCommentStake"));
    const body = $("#cbCommentBody").value.trim(); if (!body || body.length > 2000) return;
    state.busy = true;
    try { const sig = await sign("comment", state.openPost, { body }); await post({ action: "comment", address: addr(), postId: state.openPost, body, issuedAt: sig.issuedAt, signature: sig.signature }); $("#cbCommentBody").value = ""; await loadComments(state.openPost); renderModal(); }
    catch (err) { alert(err.message || "댓글 등록에 실패했습니다."); } finally { state.busy = false; }
  });

  window.addEventListener("onetoria:wallet", load);
  applyLanguage();
  load();
}
