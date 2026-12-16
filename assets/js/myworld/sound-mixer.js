// ============================================================
// 🎚️ 마이월드 사운드 믹서 (v0.534 · 적용자: Claude)
//  - 모든 Web Audio 컨텍스트의 출력을 카테고리 버스(sfx / amb / bgm)로 묶어 볼륨 조절
//  - 장면별 BGM (월드 · 바다 · 내 섬 · 카지노 · 용의 둥지 · 프리즌 어비스 · 보스전) 크로스페이드
//  - 던전·카지노 등 실내에 들어가면 비·천둥·기차 같은 바깥 환경음(amb)을 자동 음소거
// ============================================================

const VOL_KEY = "onetoria_myworld_volume_v1";
const MASTER_KEY = "onetoria_myworld_sound"; // 기존 효과음 ON/OFF 키 = 전체 소리 ON/OFF
const AUDIO_BASE = new URL("../../audio/myworld/", import.meta.url).href;

// 장면 → 재생 목록 (같은 장면이 이어지면 다음 곡으로 넘어감)
const PLAYLISTS = {
  world:  ["world_kingdom", "world_quest", "world_throne", "world_choral"],
  sea:    ["sea_tsushima", "sea_hakikjin"],
  island: ["island_growth"],
  casino: ["casino_baroque"],
  lair:   ["dungeon_ashes"],
  tower:  ["dungeon_cathedral"],
  boss:   ["boss_breakbeat"]
};
const TRACK_TITLES = {
  world_kingdom: "Medieval Kingdom",
  world_quest: "Ultimate Game Quest",
  world_throne: "Iron Throne Legacy",
  world_choral: "Medieval Kingdom (Choral)",
  sea_tsushima: "Tsushima Conquest",
  sea_hakikjin: "학익진의 출정",
  island_growth: "Island Growth",
  casino_baroque: "Polyphonic Baroque Suite",
  dungeon_ashes: "Realm of Ashes",
  dungeon_cathedral: "March of the Dark Cathedral",
  boss_breakbeat: "심포닉 브레이크비트 보스전"
};
const SCENE_LABELS = {
  world: "월드맵", sea: "항해", island: "내 섬", casino: "해적 카지노",
  lair: "용의 둥지", tower: "프리즌 어비스", boss: "보스전", silent: "BGM 쉼 (클럽 음악 재생 중이거나 소리 꺼짐)"
};
const INDOOR_SCENES = new Set(["casino", "lair", "tower", "boss"]);
const BGM_BASE_GAIN = 0.55; // 음원 마스터링이 커서 효과음 대비 한 단계 낮춤

// ---------- 볼륨 설정 ----------
function loadVol() {
  try {
    const v = JSON.parse(localStorage.getItem(VOL_KEY) || "{}");
    return {
      bgm: Number.isFinite(v.bgm) ? clamp01(v.bgm) : 0.6,
      sfx: Number.isFinite(v.sfx) ? clamp01(v.sfx) : 0.85
    };
  } catch (_) { return { bgm: 0.6, sfx: 0.85 }; }
}
function clamp01(x) { return Math.max(0, Math.min(1, Number(x) || 0)); }
const vol = loadVol();
const curve = (x) => x * x; // 슬라이더를 귀에 자연스러운 곡선으로
const masterOn = () => { try { return localStorage.getItem(MASTER_KEY) !== "off"; } catch (_) { return true; } };

let indoor = false;
let currentScene = "silent";
const externalMusic = new Set(); // 나이트클럽 DJ처럼 자체 음악이 나오는 동안 BGM 양보

// ---------- AudioContext 패치: ctx.destination → 카테고리 버스 ----------
const contexts = new Set();
const NativeAC = window.AudioContext || window.webkitAudioContext;
const destDesc = (() => {
  try {
    return Object.getOwnPropertyDescriptor(window.BaseAudioContext?.prototype || {}, "destination")
      || Object.getOwnPropertyDescriptor(NativeAC?.prototype || {}, "destination");
  } catch (_) { return null; }
})();

function busTarget(cat) {
  if (cat === "bgm") return curve(vol.bgm);
  if (cat === "amb") return indoor ? 0 : curve(vol.sfx);
  return curve(vol.sfx);
}
function applyRec(rec, instant = false) {
  try {
    const g = rec.bus.gain;
    const target = busTarget(rec.cat);
    if (instant) { g.cancelScheduledValues(0); g.value = target; return; }
    const t = rec.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(target, t, rec.cat === "amb" ? 0.25 : 0.08);
  } catch (_) {}
}
function applyAll(instant = false) { contexts.forEach((rec) => applyRec(rec, instant)); }

function attachContext(ctx, cat = "sfx") {
  if (!ctx || ctx.__mwRec) return ctx?.__mwRec || null;
  const realDest = destDesc?.get ? destDesc.get.call(ctx) : ctx.destination;
  const bus = ctx.createGain();
  bus.connect(realDest);
  Object.defineProperty(ctx, "destination", { value: bus, configurable: true });
  const rec = { ctx, cat, bus };
  ctx.__mwRec = rec;
  contexts.add(rec);
  applyRec(rec, true);
  return rec;
}

if (NativeAC && !NativeAC.__mwPatched) {
  try {
    class MwAudioContext extends NativeAC {
      constructor(...args) {
        super(...args);
        try { attachContext(this, "sfx"); } catch (_) {}
      }
    }
    MwAudioContext.__mwPatched = true;
    window.AudioContext = MwAudioContext;
    if (window.webkitAudioContext) window.webkitAudioContext = MwAudioContext;
  } catch (e) { console.warn("sound mixer patch failed", e); }
}

/** 컨텍스트 분류 지정: "sfx"(기본) · "amb"(비·천둥 등 바깥 환경음, 실내에서 꺼짐) · "bgm" */
export function tagAudioContext(ctx, cat) {
  if (!ctx) return;
  const rec = ctx.__mwRec || attachContext(ctx, cat);
  if (!rec) return;
  rec.cat = cat;
  applyRec(rec);
}

/** 다른 모듈이 자체 음악을 틀 때 BGM을 잠시 내림 (예: 나이트클럽 DJ) */
export function setExternalMusic(key, on) {
  if (on) externalMusic.add(key); else externalMusic.delete(key);
  refresh();
}

export function isIndoor() { return indoor; }

// ---------- BGM 플레이어 (HTMLAudio → Web Audio 게인: iOS에서도 볼륨 적용) ----------
let bgmCtx = null;
let bgmBus = null;
let unlocked = false;
let active = null;          // { el, gain, key, scene }
const plIndex = {};         // 장면별 다음 곡 위치
let getOutdoorScene = () => "world";
let started = false;
let lastFailAt = 0;

function ensureBgmCtx() {
  if (bgmCtx) return bgmCtx;
  try {
    bgmCtx = new (window.AudioContext || window.webkitAudioContext)();
    tagAudioContext(bgmCtx, "bgm");
    bgmBus = bgmCtx.createGain();
    bgmBus.gain.value = BGM_BASE_GAIN;
    bgmBus.connect(bgmCtx.destination);
  } catch (_) { bgmCtx = null; }
  return bgmCtx;
}

function nextTrackKey(scene) {
  const list = PLAYLISTS[scene];
  if (!list || !list.length) return null;
  if (plIndex[scene] === undefined) plIndex[scene] = Math.floor(Math.random() * list.length);
  const key = list[plIndex[scene] % list.length];
  plIndex[scene] = (plIndex[scene] + 1) % list.length;
  return key;
}

function fadeOutAndDrop(entry, sec = 1.4) {
  if (!entry) return;
  try {
    const t = bgmCtx.currentTime;
    entry.gain.gain.cancelScheduledValues(t);
    entry.gain.gain.setValueAtTime(entry.gain.gain.value, t);
    entry.gain.gain.linearRampToValueAtTime(0.0001, t + sec);
  } catch (_) {}
  setTimeout(() => {
    try { entry.el.pause(); entry.el.removeAttribute("src"); entry.el.load(); } catch (_) {}
    try { entry.src.disconnect(); entry.gain.disconnect(); } catch (_) {}
  }, sec * 1000 + 120);
}

function startTrack(scene) {
  const ctx = ensureBgmCtx();
  if (!ctx) return;
  const key = nextTrackKey(scene);
  if (!key) return;
  const el = new Audio();
  el.preload = "auto";
  el.loop = (PLAYLISTS[scene] || []).length <= 1;
  el.src = `${AUDIO_BASE}${key}.mp3`;
  let src;
  try { src = ctx.createMediaElementSource(el); } catch (_) { return; }
  const gain = ctx.createGain();
  gain.gain.value = 0.0001;
  src.connect(gain);
  gain.connect(bgmBus);
  const entry = { el, gain, src, key, scene };
  el.onended = () => {
    // 같은 장면이면 다음 곡으로 자연스럽게 이어짐
    if (active === entry) { active = null; fadeOutAndDrop(entry, 0.2); refresh(true); }
  };
  const old = active;
  active = entry;
  fadeOutAndDrop(old, 1.4);
  el.play().then(() => {
    try {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(1, t + (old ? 1.6 : 2.2));
    } catch (_) {}
  }).catch(() => {
    // 자동재생 차단·로드 실패: 잠시 뒤 재시도 (매 틱마다 새로 만들지 않도록 8초 대기)
    lastFailAt = Date.now();
    if (active === entry) { active = null; try { src.disconnect(); gain.disconnect(); } catch (_) {} }
  });
  updatePanel();
}

function stopBgm() {
  if (!active) return;
  const old = active;
  active = null;
  fadeOutAndDrop(old, 1.2);
  updatePanel();
}

function computeScene() {
  if (!masterOn() || document.hidden || externalMusic.size) return "silent";
  const has = (sel) => !!document.querySelector(sel);
  const bossOn = (id) => {
    const el = document.getElementById(id);
    return !!el && el.style.display !== "none" && el.offsetParent !== null;
  };
  if (has("#pcStage.open")) return "casino";
  if (has("#dragonLairStage.active")) return bossOn("dlBossBar") ? "boss" : "lair";
  if (has("#towerStage.open")) return bossOn("faBossBar") ? "boss" : "tower";
  let s = "world";
  try { s = getOutdoorScene() || "world"; } catch (_) {}
  return PLAYLISTS[s] ? s : "world";
}

function refresh(forceNext = false) {
  const scene = computeScene();
  const nowIndoor = INDOOR_SCENES.has(scene);
  if (nowIndoor !== indoor) { indoor = nowIndoor; applyAll(); }
  if (!unlocked) { currentScene = scene; updatePanel(); return; }
  if (bgmCtx && bgmCtx.state === "suspended" && scene !== "silent") bgmCtx.resume().catch(() => {});
  if (scene === "silent") { currentScene = scene; stopBgm(); return; }
  if (forceNext || scene !== currentScene || !active) {
    if (!active && !forceNext && scene === currentScene && Date.now() - lastFailAt < 8000) return;
    currentScene = scene;
    if (!forceNext && active && active.scene === scene) return;
    startTrack(scene);
  }
}

function unlock() {
  if (unlocked) return;
  unlocked = true;
  ensureBgmCtx();
  if (bgmCtx?.state === "suspended") bgmCtx.resume().catch(() => {});
  refresh();
}

/** myworld-app에서 1회 호출: 바깥 장면 판별 함수 연결 + BGM 시작 */
export function initSoundMixer({ getScene } = {}) {
  if (typeof getScene === "function") getOutdoorScene = getScene;
  if (started) return api;
  started = true;
  const onInput = () => {
    unlock();
    if (unlocked) {
      window.removeEventListener("pointerdown", onInput, true);
      window.removeEventListener("keydown", onInput, true);
      window.removeEventListener("touchend", onInput, true);
    }
  };
  window.addEventListener("pointerdown", onInput, true);
  window.addEventListener("keydown", onInput, true);
  window.addEventListener("touchend", onInput, true);
  document.addEventListener("visibilitychange", () => refresh());
  setInterval(() => refresh(), 700);
  refresh();
  return api;
}

// ---------- 볼륨 패널 UI ----------
let panelEl = null;
function injectStyle() {
  if (document.getElementById("mwVolStyle")) return;
  const st = document.createElement("style");
  st.id = "mwVolStyle";
  st.textContent = `
    #mwVolPanel { position: fixed; z-index: 99990; right: 70px; top: 50%; transform: translateY(-50%); width: 260px; display: none;
      background: rgba(10,15,28,0.97); border: 1px solid rgba(56,189,248,0.55); border-radius: 16px; padding: 14px 14px 12px;
      box-shadow: 0 14px 36px rgba(0,0,0,0.6); backdrop-filter: blur(10px); color: #e2e8f0; font-family: 'Noto Sans KR', sans-serif; }
    #mwVolPanel.open { display: block; animation: mwVolIn .14s ease-out; }
    @keyframes mwVolIn { from { opacity: 0; transform: translateY(-50%) scale(.94); } to { opacity: 1; transform: translateY(-50%) scale(1); } }
    #mwVolPanel h4 { margin: 0 0 10px; font-size: .92rem; font-weight: 900; color: #7dd3fc; display: flex; justify-content: space-between; align-items: center; }
    #mwVolPanel h4 button { background: none; border: 0; color: #94a3b8; font-size: 1.1rem; cursor: pointer; padding: 0 2px; }
    .mw-vol-row { margin: 8px 0 12px; }
    .mw-vol-row label { display: flex; justify-content: space-between; font-size: .8rem; font-weight: 800; margin-bottom: 6px; }
    .mw-vol-row label b { color: #facc15; font-family: 'JetBrains Mono', monospace; }
    .mw-vol-row input[type=range] { width: 100%; accent-color: #38bdf8; height: 22px; }
    .mw-vol-np { font-size: .72rem; color: #94a3b8; border-top: 1px solid rgba(148,163,184,.2); padding-top: 8px; line-height: 1.5; }
    .mw-vol-np b { color: #e2e8f0; }
    .mw-vol-off { font-size: .74rem; color: #fca5a5; font-weight: 800; margin-bottom: 6px; display: none; }
    @media (max-width: 520px) { #mwVolPanel { right: 62px; width: min(250px, calc(100vw - 80px)); } }
  `;
  document.head.appendChild(st);
}

function buildPanel() {
  if (panelEl) return panelEl;
  injectStyle();
  panelEl = document.createElement("div");
  panelEl.id = "mwVolPanel";
  panelEl.innerHTML = `
    <h4>🎚️ 사운드 설정 <button type="button" id="mwVolClose" aria-label="닫기">✕</button></h4>
    <div class="mw-vol-off" id="mwVolOff">🔇 소리가 꺼져 있습니다 (설정 → 소리 버튼으로 켜기)</div>
    <div class="mw-vol-row">
      <label for="mwVolBgm">🎵 배경음악 (BGM) <b id="mwVolBgmVal"></b></label>
      <input type="range" id="mwVolBgm" min="0" max="100" step="1" />
    </div>
    <div class="mw-vol-row">
      <label for="mwVolSfx">🔊 효과음 <b id="mwVolSfxVal"></b></label>
      <input type="range" id="mwVolSfx" min="0" max="100" step="1" />
    </div>
    <div class="mw-vol-np" id="mwVolNp"></div>
  `;
  document.body.appendChild(panelEl);
  const bgmIn = panelEl.querySelector("#mwVolBgm");
  const sfxIn = panelEl.querySelector("#mwVolSfx");
  bgmIn.value = Math.round(vol.bgm * 100);
  sfxIn.value = Math.round(vol.sfx * 100);
  const save = () => { try { localStorage.setItem(VOL_KEY, JSON.stringify(vol)); } catch (_) {} };
  bgmIn.addEventListener("input", () => { vol.bgm = clamp01(bgmIn.value / 100); applyAll(); updatePanel(); save(); });
  let lastPing = 0;
  sfxIn.addEventListener("input", () => {
    vol.sfx = clamp01(sfxIn.value / 100); applyAll(); updatePanel(); save();
    const now = Date.now();
    if (now - lastPing > 180) { lastPing = now; previewSfx(); }
  });
  panelEl.querySelector("#mwVolClose").onclick = () => closeVolumePanel();
  panelEl.addEventListener("pointerdown", (e) => e.stopPropagation());
  document.addEventListener("pointerdown", (e) => {
    if (!panelEl.classList.contains("open")) return;
    if (e.target.closest?.("#mwVolPanel, #volumeBtn")) return;
    closeVolumePanel();
  });
  return panelEl;
}

let previewCtx = null;
function previewSfx() {
  if (!masterOn()) return;
  try {
    if (!previewCtx) previewCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (previewCtx.state === "suspended") previewCtx.resume().catch(() => {});
    const t = previewCtx.currentTime;
    const o = previewCtx.createOscillator();
    const g = previewCtx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1320, t + 0.06);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g); g.connect(previewCtx.destination);
    o.start(t); o.stop(t + 0.14);
  } catch (_) {}
}

function updatePanel() {
  if (!panelEl) return;
  panelEl.querySelector("#mwVolBgmVal").textContent = `${Math.round(vol.bgm * 100)}%`;
  panelEl.querySelector("#mwVolSfxVal").textContent = `${Math.round(vol.sfx * 100)}%`;
  panelEl.querySelector("#mwVolOff").style.display = masterOn() ? "none" : "block";
  const np = panelEl.querySelector("#mwVolNp");
  const sceneLbl = SCENE_LABELS[currentScene] || currentScene;
  const title = active ? (TRACK_TITLES[active.key] || active.key) : (unlocked ? "재생 대기" : "화면을 한 번 터치하면 재생");
  np.innerHTML = `📍 장면: <b>${sceneLbl}</b>${indoor ? " · 실내 (바깥 비·바람 소리 꺼짐)" : ""}<br>🎶 재생 중: <b>${title}</b>`;
}

export function openVolumePanel() {
  buildPanel();
  unlock();
  updatePanel();
  panelEl.classList.add("open");
}
export function closeVolumePanel() { panelEl?.classList.remove("open"); }
export function toggleVolumePanel() {
  if (panelEl?.classList.contains("open")) closeVolumePanel(); else openVolumePanel();
}

/** 전체 소리 ON/OFF가 바뀌었을 때 호출 */
export function notifyMasterChanged() { applyAll(); refresh(); updatePanel(); }

const api = { tagAudioContext, setExternalMusic, isIndoor, openVolumePanel, closeVolumePanel, toggleVolumePanel, notifyMasterChanged };
try { window.__mwSound = api; } catch (_) {}
