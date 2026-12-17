// 🏝️ 마이 아일랜드 · 해상 개인 영지 (v0.524)
//  - 범선을 타고 먼 바다(깊은 바다)에서 💎 마정석 10,000개로 건설 · 계정당 1개
//  - 기본 '나만 보기' · 방문 허용 시 같은 길드원 지도에만 표시(방문 워프 가능)
//  - 🏠 휴양의 집 클릭 → 휴식 모드(캐릭터가 집에 들어가 보이지 않음): 1시간당 스탯 +1 (하루 8 · 평생 100)
//    + 쉰 시간만큼 '🌊 바다의 축복'(필드 경험치·드랍 2배) 충전
//  - ⚡ 풍력발전소(집 오른쪽 3D 풍차, 날개 회전): 시간당 1,500골드, 최대 12시간분 저장 → 섬에서 직접 수확
//  - 🦞 바다목장(섬 앞바다): 시간당 해산물 2상자, 최대 24상자 → 범선을 몰고 가서 선적 → 무역항에서 판매
//  - 모든 시간·재화 계산은 서버(myworld_island_*)가 결정

import { TRADE_GOODS } from "./ocean-trade-parts.js?v=0.507";
import { startIslandFx } from "./island-fx.js?v=0.529";

const IMG = "../assets/images/worldmap/island/my_island.webp?v=0.524";
const RANCH_IMG = "../assets/images/worldmap/island/sea_ranch.webp?v=0.529";
const RANCH_AR = 756 / 1100;            // 바다목장 그림 세로/가로
const WINDMILL_GLB = "/assets/models/myworld/windmill/windmill.glb?v=0.524";
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";
const ISLAND_W = 420;                       // 섬 가로 실제 크기(m)
const ISLAND_H = ISLAND_W * 737 / 1400;     // 그림 비율
const LAND = { fx: 0.493, fy: 0.516, rx: 0.43, ry: 0.31 };   // 걸을 수 있는 땅(타원, 그림 비율 좌표)
const BEACH = [0.40, 0.76];                 // 상륙 지점
const HOUSE = { l: 0.371, t: 0.136, w: 0.165, h: 0.27 };      // 휴양의 집 클릭 영역
const WINDMILL = { fx: 0.632, fy: 0.40, w: 0.23, h: 0.46 };  // 풍차 바닥 위치·캔버스 크기(섬 그림 비율)
const RANCH_OFFSET = { east: 320, south: 70, size: 160 };      // 바다목장(섬 중심 기준 m · 그림 가로 160m · v0.529)
const RANCH_LOAD_RANGE_M = 140;
const BUILD_MIN_FROM_TREASURE_M = 4000;
const SEAFOOD_ID = "island_seafood";

// 무역소 상품 목록에 바다목장 해산물 등록 (같은 모듈 인스턴스에 런타임 추가 → 무역항 매각가 계산에 그대로 사용)
if (!TRADE_GOODS[SEAFOOD_ID]) TRADE_GOODS[SEAFOOD_ID] = { id: SEAFOOD_ID, icon: "🦞", name: "바다목장 해산물", basePrice: 1200 };

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString();
function mPerLat() { return 111320; }
function mPerLng(lat) { return 111320 * Math.cos((lat * Math.PI) / 180); }
function hms(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
}

let styleDone = false;
function injectStyle() {
  if (styleDone) return;
  styleDone = true;
  const css = document.createElement("style");
  css.textContent = `
  #realMap .leaflet-marker-pane .leaflet-marker-icon.mi-wrap > *, #realMap .leaflet-marker-pane .leaflet-marker-icon.mi-ranch-wrap > * { scale: 1 !important; }
  .mi-wrap, .mi-ranch-wrap { background: none !important; border: none !important; pointer-events: none !important; }
  .mi-isle { position: relative; width: 100%; height: 100%; pointer-events: none; }
  .mi-isle > canvas.mi-fx { position: absolute; left: -12%; top: -12%; width: 124%; height: 124%; pointer-events: none; }
  .mi-ranch > img { position: absolute; inset: 0; width: 100%; height: 100%; filter: drop-shadow(0 6px 10px rgba(0,30,60,0.4)); user-select: none; animation: miBob 5s ease-in-out infinite; }
  .mi-ranch > canvas.mi-fx { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  @keyframes miBob { 50% { transform: translateY(-1.5%); } }
  .mi-isle > img { position: absolute; inset: 0; width: 100%; height: 100%; filter: drop-shadow(0 10px 18px rgba(0,30,60,0.45)); user-select: none; }
  .mi-house { position: absolute; pointer-events: auto; cursor: pointer; border-radius: 10px; transition: box-shadow .2s, background .2s; }
  .mi-house:hover { background: radial-gradient(ellipse, rgba(253,224,71,0.22), rgba(253,224,71,0) 70%); box-shadow: inset 0 0 0 2px rgba(253,224,71,0.55); }
  .mi-house.resting::after { content: "💤"; position: absolute; right: 8%; top: -6%; font-size: clamp(12px, 18%, 34px); animation: miZ 2.2s ease-in-out infinite; }
  @keyframes miZ { 0% { transform: translateY(6px); opacity: 0; } 30% { opacity: 1; } 100% { transform: translateY(-18px); opacity: 0; } }
  .mi-wm { position: absolute; pointer-events: none; }
  .mi-wm canvas { width: 100%; height: 100%; display: block; }
  .mi-chip { position: absolute; transform: translate(-50%, -100%); pointer-events: auto; cursor: pointer; white-space: nowrap; padding: 2px 8px; border-radius: 999px;
    font: 900 11px 'Noto Sans KR', sans-serif; color: #fde68a; background: rgba(15,10,4,0.86); border: 1px solid rgba(250,204,21,0.7); text-shadow: 0 1px 2px #000; }
  .mi-chip.full { animation: miFull 1.2s ease-in-out infinite; border-color: #4ade80; color: #bbf7d0; }
  @keyframes miFull { 50% { box-shadow: 0 0 14px rgba(74,222,128,0.8); } }
  .mi-plate { position: absolute; left: 50%; bottom: -4px; transform: translateX(-50%); pointer-events: auto; cursor: pointer; white-space: nowrap; padding: 3px 10px; border-radius: 999px;
    font: 900 12px 'Noto Sans KR', sans-serif; color: #e0f2fe; background: rgba(8,47,73,0.88); border: 1px solid rgba(125,211,252,0.8); }
  .mi-ranch { position: relative; width: 100%; height: 100%; }
  .mi-ranch svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .mi-ranch .fish { animation: miFish 3.2s ease-in-out infinite; transform-origin: center; }
  @keyframes miFish { 0%,70%,100% { opacity: 0; transform: translateY(6px); } 80% { opacity: 1; transform: translateY(-8px) rotate(-20deg); } 90% { opacity: 1; transform: translateY(2px) rotate(20deg); } }
  /* 패널 */
  #miPanel { position: fixed; inset: 0; z-index: 9400; display: none; align-items: center; justify-content: center; background: rgba(2,6,23,0.6); font-family: 'Noto Sans KR', sans-serif; color: #e2e8f0; }
  #miPanel.open { display: flex; }
  #miPanel .mi-card { width: min(460px, 94vw); max-height: 90vh; overflow: auto; border-radius: 16px; padding: 14px; background: linear-gradient(160deg, #0c4a6e, #082f49 55%, #0f172a); border: 1px solid rgba(125,211,252,0.6); box-shadow: 0 0 40px rgba(0,0,0,0.6); }
  #miPanel h3 { margin: 0 0 4px; color: #7dd3fc; font-size: 17px; }
  .mi-sec { margin-top: 10px; padding: 9px 10px; border-radius: 12px; background: rgba(15,23,42,0.6); border: 1px solid rgba(148,163,184,0.25); font-size: 12.5px; line-height: 1.6; }
  .mi-sec b.t { color: #fde68a; }
  .mi-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-top: 6px; }
  .mi-btn { min-height: 36px; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(125,211,252,0.6); background: linear-gradient(135deg, #0369a1, #0ea5e9); color: #f0f9ff; font-weight: 900; cursor: pointer; font-size: 12.5px; }
  .mi-btn.gold { background: linear-gradient(135deg, #a16207, #eab308); border-color: #fde047; color: #1c1006; }
  .mi-btn.gray { background: rgba(30,41,59,0.9); border-color: #475569; color: #e2e8f0; }
  .mi-btn.green { background: linear-gradient(135deg, #047857, #10b981); border-color: #34d399; }
  .mi-btn:disabled { opacity: 0.45; cursor: default; }
  .mi-bar { height: 8px; border-radius: 999px; background: rgba(148,163,184,0.25); overflow: hidden; margin-top: 4px; }
  .mi-bar i { display: block; height: 100%; background: linear-gradient(90deg, #22d3ee, #4ade80); }
  .mi-switch { position: relative; width: 46px; height: 24px; border-radius: 999px; background: #475569; cursor: pointer; transition: background .2s; border: none; }
  .mi-switch::after { content: ""; position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: left .2s; }
  .mi-switch.on { background: #22c55e; } .mi-switch.on::after { left: 25px; }
  #miRest { position: fixed; left: 50%; top: 70px; transform: translateX(-50%); z-index: 9300; display: none; padding: 10px 14px; border-radius: 14px; background: rgba(8,47,73,0.94); border: 1px solid #7dd3fc;
    font: 800 13px 'Noto Sans KR', sans-serif; color: #e0f2fe; box-shadow: 0 6px 24px rgba(0,0,0,0.5); text-align: center; }
  #miRest.open { display: block; }
  #miBless { position: fixed; left: 12px; bottom: 132px; z-index: 900; display: none; padding: 5px 10px; border-radius: 999px; background: linear-gradient(135deg, rgba(8,145,178,0.92), rgba(30,64,175,0.92));
    border: 1px solid #67e8f9; font: 900 12px 'Noto Sans KR', sans-serif; color: #ecfeff; box-shadow: 0 0 14px rgba(34,211,238,0.5); pointer-events: none; }
  #miBless.on { display: block; }
  `;
  document.head.appendChild(css);
}

export function initMyIsland(ctx) {
  const { state, map, L, showBanner, notifyError, distMeters } = ctx;
  if (!map || !L) return null;
  injectStyle();
  startIslandFx(); // 🌊 파도 포말·반짝임·꽃가루 (v0.529)
  const sb = () => ctx.getSupabase?.();

  let island = null;           // 서버 상태(내 섬)
  let srvOffset = 0;           // 서버시각 - 로컬시각
  let guildIslands = [];
  let marker = null, ranchMarker = null;
  const guildMarkers = new Map();
  let busy = false;
  const now = () => Date.now() + srvOffset;

  // ---------- 좌표 ----------
  const center = () => (island ? { lat: island.lat, lng: island.lng } : null);
  function imgToLatLng(c, fx, fy) {
    const dx = (fx - 0.5) * ISLAND_W, dy = -(fy - 0.5) * ISLAND_H;
    return { lat: c.lat + dy / mPerLat(), lng: c.lng + dx / mPerLng(c.lat) };
  }
  function latLngToImg(c, lat, lng) {
    const dx = (lng - c.lng) * mPerLng(c.lat), dy = (lat - c.lat) * mPerLat();
    return { fx: 0.5 + dx / ISLAND_W, fy: 0.5 - dy / ISLAND_H };
  }
  function onLandOf(c, lat, lng) {
    const p = latLngToImg(c, lat, lng);
    const a = (p.fx - LAND.fx) / LAND.rx, b = (p.fy - LAND.fy) / LAND.ry;
    return a * a + b * b <= 1;
  }
  function ranchLatLng(c) {
    return { lat: c.lat - RANCH_OFFSET.south / mPerLat(), lng: c.lng + RANCH_OFFSET.east / mPerLng(c.lat) };
  }
  function metersPerPixel() {
    const z = map.getZoom(), lat = map.getCenter().lat;
    return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, z);
  }

  // ---------- 서버 ----------
  function errText(error, data) {
    if (error?.code === "PGRST202" || /Could not find the function/i.test(error?.message || "")) return "마이 아일랜드 서버 기능이 아직 설치되지 않았습니다.";
    const e = data?.error || error?.message || "오류";
    return ({
      AUTH_REQUIRED: "로그인 후 이용할 수 있습니다.", ISLAND_EXISTS: "이미 내 섬이 있습니다. (계정당 1개)", INSUFFICIENT_STONES: `💎 마정석이 부족합니다. (필요 10,000개 · 보유 ${fmt(data?.stoneBalance)}개)`,
      NO_ISLAND: "아직 내 섬이 없습니다.", NOT_RESTING: "휴식 중이 아닙니다.", ALREADY_BUILT: "이미 건설된 시설입니다.",
      NOT_ENOUGH_GOLD: `골드가 부족합니다. (필요 ${fmt(data?.need)}골드)`, NO_FACILITY: "시설이 없습니다.", NOTHING_TO_HARVEST: "아직 수확할 것이 없습니다.",
      CARGO_FULL: "범선 화물칸이 가득 찼습니다.", PROFILE_MISSING: "캐릭터 정보가 없습니다.", INVALID_REQUEST: "잘못된 요청입니다."
    })[e] || e;
  }
  async function rpc(fn, args) {
    const c = sb(); if (!c || !state.authenticated) { notifyError?.("로그인 후 이용할 수 있습니다."); return null; }
    const { data, error } = await c.rpc(fn, args || {});
    if (error || !data?.ok) { notifyError?.(errText(error, data)); return null; }
    if (data.island) applyIsland(data.island);
    else if (data.serverNow) srvOffset = Number(data.serverNow) - Date.now();
    return data;
  }
  function applyIsland(i) {
    const moved = !island || island.lat !== i.lat || island.lng !== i.lng || island.windmill !== i.windmill || island.ranch !== i.ranch;
    island = i;
    srvOffset = Number(i.serverNow || Date.now()) - Date.now();
    if (moved) rebuildMarkers(); else refreshChips();
    syncRestingMode();
    renderPanel();
    renderBless();
  }
  async function load() {
    const c = sb(); if (!c || !state.authenticated) return;
    try {
      const { data } = await c.rpc("myworld_island_state");
      if (data?.ok && data.has) applyIsland(data.island);
      else if (data?.ok) { island = null; srvOffset = Number(data.serverNow || Date.now()) - Date.now(); rebuildMarkers(); syncRestingMode(); renderBless(); }
    } catch (_) {}
    loadGuildIslands();
  }
  async function loadGuildIslands() {
    const c = sb(); if (!c || !state.authenticated) return;
    try {
      const { data } = await c.rpc("myworld_island_guild_list");
      guildIslands = data?.ok && Array.isArray(data.islands) ? data.islands : [];
      renderGuildMarkers();
    } catch (_) {}
  }

  // ---------- 🌬️ 풍차 3D (집 오른쪽 · 날개 회전 애니메이션) ----------
  const wm = { THREE: null, renderer: null, scene: null, camera: null, mixer: null, canvas: null, ready: false, loading: false, raf: 0, last: 0 };
  async function ensureWindmill() {
    if (wm.ready || wm.loading) return;
    wm.loading = true;
    try {
      const [THREE, gltfMod, dracoMod] = await Promise.all([
        import("https://esm.sh/three@0.169.0"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/DRACOLoader.js")
      ]);
      wm.THREE = THREE;
      wm.canvas = document.createElement("canvas");
      wm.renderer = new THREE.WebGLRenderer({ canvas: wm.canvas, alpha: true, antialias: true });
      wm.renderer.setClearColor(0x000000, 0);
      wm.renderer.outputColorSpace = THREE.SRGBColorSpace;
      wm.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      wm.renderer.toneMappingExposure = 1.9;
      wm.scene = new THREE.Scene();
      wm.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a8a4a, 2.4));
      const sun = new THREE.DirectionalLight(0xfff1d6, 2.6); sun.position.set(-6, 12, 8); wm.scene.add(sun);
      const draco = new dracoMod.DRACOLoader(); draco.setDecoderPath(DRACO_DECODER_URL);
      const loader = new gltfMod.GLTFLoader(); loader.setDRACOLoader(draco);
      const gltf = await loader.loadAsync(WINDMILL_GLB);
      const root = gltf.scene;
      let box = new THREE.Box3().setFromObject(root);
      const s0 = 7 / Math.max(1e-6, box.getSize(new THREE.Vector3()).y);
      root.scale.multiplyScalar(s0); root.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(root);
      const c = box.getCenter(new THREE.Vector3());
      root.position.x -= c.x; root.position.z -= c.z; root.position.y -= box.min.y; // 바닥 중심을 원점으로
      root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      wm.scene.add(root);
      if (gltf.animations?.length) { wm.mixer = new THREE.AnimationMixer(root); wm.mixer.clipAction(gltf.animations[0]).play(); }
      // 섬 그림과 같은 비스듬한 시점(약 30°) · 날개가 보이는 방향
      const yaw = 1.25, el = (30 * Math.PI) / 180, D = 40;
      wm.camera = new THREE.OrthographicCamera(-4.1, 4.1, 4.1, -4.1, 0.1, 200);
      wm.camera.position.set(Math.sin(yaw) * Math.cos(el) * D, 3.5 + Math.sin(el) * D, Math.cos(yaw) * Math.cos(el) * D);
      wm.camera.lookAt(0, 3.5, 0);
      wm.ready = true;
      attachWindmill();
      if (!wm.raf) wm.raf = requestAnimationFrame(wmLoop);
    } catch (e) {
      console.warn("[my-island] 풍차 3D 로드 실패:", e);
    } finally { wm.loading = false; }
  }
  function attachWindmill() {
    if (!wm.ready) return;
    const slot = marker?.getElement()?.querySelector(".mi-wm");
    if (!slot) return;
    if (wm.canvas.parentElement !== slot) slot.appendChild(wm.canvas);
    const w = slot.clientWidth || 100, h = slot.clientHeight || 100;
    wm.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    wm.renderer.setSize(Math.max(1, w), Math.max(1, h), false);
    const asp = w / Math.max(1, h);
    wm.camera.left = -4.1 * asp; wm.camera.right = 4.1 * asp; wm.camera.top = 4.6; wm.camera.bottom = -3.6;
    wm.camera.updateProjectionMatrix();
  }
  function wmLoop(ts) {
    wm.raf = requestAnimationFrame(wmLoop);
    if (!wm.ready || document.hidden || !island?.windmill || !marker || map.getZoom() < 14) { wm.last = ts; return; }
    if (ts - wm.last < 33) return; // ~30fps
    const dt = Math.min(0.1, (ts - (wm.last || ts)) / 1000); wm.last = ts;
    const el = marker.getElement();
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return;
    wm.mixer?.update(dt * (island.windmillFull ? 0.25 : 1)); // 창고가 차면 날개가 거의 멈춤
    wm.renderer.render(wm.scene, wm.camera);
  }

  // ---------- 지도 마커 ----------
  function islandIconHtml(owner = null) {
    const own = !owner;
    return `<div class="mi-isle">
      <img src="${IMG}" alt="마이 아일랜드" draggable="false" />
      <canvas class="mi-fx" data-kind="isle"></canvas>
      ${own ? `<div class="mi-house" style="left:${HOUSE.l * 100}%;top:${HOUSE.t * 100}%;width:${HOUSE.w * 100}%;height:${HOUSE.h * 100}%;" title="🏠 휴양의 집 (휴식 모드)"></div>` : ""}
      ${own && island?.windmill ? `<div class="mi-wm" style="left:${(WINDMILL.fx - WINDMILL.w / 2) * 100}%;top:${(WINDMILL.fy - WINDMILL.h * 0.93) * 100}%;width:${WINDMILL.w * 100}%;height:${WINDMILL.h * 100}%;"></div>
        <div class="mi-chip mi-wm-chip" style="left:${WINDMILL.fx * 100}%;top:${(WINDMILL.fy - WINDMILL.h * 0.9) * 100}%;"></div>` : ""}
      <div class="mi-plate">${own ? "🏝️ 마이 아일랜드" : `🏝️ ${owner} 님의 섬 · 방문`}</div>
    </div>`;
  }
  function sizePx() {
    const w = Math.max(70, Math.min(9000, ISLAND_W / metersPerPixel()));
    return [Math.round(w), Math.round(w * ISLAND_H / ISLAND_W)];
  }
  function rebuildMarkers() {
    const c = center();
    if (!c) {
      if (marker) { map.removeLayer(marker); marker = null; }
      if (ranchMarker) { map.removeLayer(ranchMarker); ranchMarker = null; }
      return;
    }
    const [w, h] = sizePx();
    const icon = L.divIcon({ className: "mi-wrap", html: islandIconHtml(), iconSize: [w, h], iconAnchor: [w / 2, h / 2] });
    if (!marker) marker = L.marker([c.lat, c.lng], { icon, interactive: false, keyboard: false, zIndexOffset: -500 }).addTo(map);
    else { marker.setLatLng([c.lat, c.lng]); marker.setIcon(icon); }
    const el = marker.getElement();
    if (el) {
      L.DomEvent.disableClickPropagation(el);
      el.querySelector(".mi-house")?.addEventListener("click", (e) => { e.stopPropagation(); onHouseClick(); });
      el.querySelector(".mi-plate")?.addEventListener("click", (e) => { e.stopPropagation(); openPanel(); });
      el.querySelector(".mi-wm-chip")?.addEventListener("click", (e) => { e.stopPropagation(); harvestWindmill(); });
    }
    if (island.windmill) { ensureWindmill(); attachWindmill(); }
    // 바다목장
    if (island.ranch) {
      const rp = ranchLatLng(c);
      const rs = Math.max(60, Math.min(6000, Math.round(RANCH_OFFSET.size / metersPerPixel())));
      const rh = Math.round(rs * RANCH_AR);
      const ricon = L.divIcon({
        className: "mi-ranch-wrap",
        html: `<div class="mi-ranch" style="width:${rs}px;height:${rh}px;">
          <img src="${RANCH_IMG}" alt="바다목장" draggable="false" />
          <canvas class="mi-fx" data-kind="ranch"></canvas>
          <div class="mi-chip mi-ranch-chip" style="left:50%;top:6%;"></div>
        </div>`,
        iconSize: [rs, rh], iconAnchor: [rs / 2, rh / 2]
      });
      if (!ranchMarker) ranchMarker = L.marker([rp.lat, rp.lng], { icon: ricon, interactive: false, keyboard: false, zIndexOffset: -400 }).addTo(map);
      else { ranchMarker.setLatLng([rp.lat, rp.lng]); ranchMarker.setIcon(ricon); }
      const rel = ranchMarker.getElement();
      if (rel) { L.DomEvent.disableClickPropagation(rel); rel.querySelector(".mi-ranch-chip")?.addEventListener("click", (e) => { e.stopPropagation(); loadRanch(); }); }
    } else if (ranchMarker) { map.removeLayer(ranchMarker); ranchMarker = null; }
    refreshChips();
    syncRestingMode();
    updateVis();
  }
  function refreshChips() {
    if (!island) return;
    const el = marker?.getElement();
    const wc = el?.querySelector(".mi-wm-chip");
    if (wc) { wc.textContent = `⚡ ${fmt(liveWindmillGold())}G${island.windmillFull ? " · 가득!" : ""}`; wc.classList.toggle("full", liveWindmillGold() >= 18000); }
    const rc = ranchMarker?.getElement()?.querySelector(".mi-ranch-chip");
    if (rc) { const n = liveRanchCrates(); rc.textContent = `🦞 ${n}상자${n >= 24 ? " · 가득!" : ""}`; rc.classList.toggle("full", n >= 24); }
    el?.querySelector(".mi-house")?.classList.toggle("resting", Boolean(island.restingSince));
  }
  // 서버 응답 이후 경과 시간을 반영한 실시간 표시값
  function liveWindmillGold() {
    if (!island?.windmill) return 0;
    const base = Number(island.windmillGold || 0);
    const elapsedH = Math.max(0, (Date.now() + srvOffset - Number(island.serverNow)) / 3600000);
    return Math.min(18000, Math.floor(base + elapsedH * 1500));
  }
  function liveRanchCrates() {
    if (!island?.ranch) return 0;
    const elapsedH = Math.max(0, (Date.now() + srvOffset - Number(island.serverNow)) / 3600000);
    return Math.min(24, Math.floor(Number(island.ranchCrates || 0) + elapsedH * 2));
  }
  function updateVis() {
    const z = map.getZoom();
    for (const mk of [marker, ranchMarker, ...guildMarkers.values()]) {
      const el = mk?.getElement(); if (el) el.style.display = z >= 12 ? "" : "none";
    }
  }
  map.on("zoomend", () => { if (island) rebuildMarkers(); renderGuildMarkers(true); updateVis(); });

  function renderGuildMarkers(force = false) {
    const keep = new Set();
    const [w, h] = sizePx();
    for (const gi of guildIslands) {
      keep.add(gi.userId);
      let mk = guildMarkers.get(gi.userId);
      const icon = L.divIcon({ className: "mi-wrap", html: islandIconHtml(gi.owner), iconSize: [w, h], iconAnchor: [w / 2, h / 2] });
      if (!mk) { mk = L.marker([gi.lat, gi.lng], { icon, interactive: false, keyboard: false, zIndexOffset: -600 }).addTo(map); guildMarkers.set(gi.userId, mk); }
      else if (force) mk.setIcon(icon);
      const el = mk.getElement();
      if (el && !el._miBound) {
        el._miBound = true;
        L.DomEvent.disableClickPropagation(el);
        el.querySelector(".mi-plate")?.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!window.confirm(`🏝️ ${gi.owner} 님의 섬 해변으로 워프할까요? (범선은 지금 자리에 정박합니다)`)) return;
          const p = imgToLatLng(gi, BEACH[0], BEACH[1]);
          ctx.warpTo?.(p.lat, p.lng, `${gi.owner} 님의 섬`);
        });
      }
    }
    for (const [id, mk] of guildMarkers) if (!keep.has(id)) { map.removeLayer(mk); guildMarkers.delete(id); }
    updateVis();
  }

  // ---------- 🛌 휴식 모드 ----------
  const restEl = document.createElement("div");
  restEl.id = "miRest";
  document.body.appendChild(restEl);
  const blessEl = document.createElement("div");
  blessEl.id = "miBless";
  document.body.appendChild(blessEl);
  let lastHidden = null;
  function isResting() { return Boolean(island?.restingSince); }
  function syncRestingMode() {
    const r = isResting();
    if (r !== lastHidden) { lastHidden = r; ctx.setPlayerHidden?.(r); }
    restEl.classList.toggle("open", r);
    if (r) renderRest();
  }
  function renderRest() {
    if (!isResting()) return;
    const ms = now() - Number(island.restingSince);
    const h = Math.floor(ms / 3600000);
    const dayLeft = Math.max(0, 8 - Number(island.restToday || 0));
    const totalLeft = Math.max(0, 100 - Number(island.restTotal || 0));
    const gain = Math.max(0, Math.min(h, dayLeft, totalLeft));
    const blessMin = Math.min(h, dayLeft) * 20;
    restEl.innerHTML = `🛌 <b>휴양의 집에서 휴식 중</b> · ${hms(ms)}<br/>
      <span style="font-size:12px;color:#bae6fd;">지금 나오면 스탯 <b style="color:#fde047;">+${gain}</b> · 🌊 바다의 축복 <b style="color:#67e8f9;">+${blessMin}분</b>
      · 오늘 ${island.restToday || 0}/8 · 평생 ${island.restTotal || 0}/100 · 다음 포인트까지 ${hms(3600000 - (ms % 3600000))}</span><br/>
      <button class="mi-btn gold" id="miRestEnd" type="button" style="margin-top:6px;">🚪 휴식 끝내기 (집에서 나오기)</button>`;
    restEl.querySelector("#miRestEnd").onclick = endRest;
  }
  function nearMyIsland(rM = 260) {
    const c = center(); if (!c) return false;
    return distMeters(state.pos.lat, state.pos.lng, c.lat, c.lng) <= rM;
  }
  async function onHouseClick() {
    if (isResting()) return renderRest();
    if (!nearMyIsland()) return showBanner?.("🏝️ 섬에 상륙한 뒤 휴양의 집에 들어갈 수 있습니다. (마이 아일랜드 패널 → 섬으로 워프)", 4200);
    if (ctx.isSailing?.()) return showBanner?.("⛵ 범선에서 내려 섬에 상륙한 뒤 집에 들어가세요.", 3600);
    if (!window.confirm("🏠 휴양의 집에 들어가 휴식할까요?\n\n· 1시간마다 스탯 포인트 +1 (하루 최대 8 · 평생 최대 100)\n· 쉰 시간만큼 🌊 바다의 축복(필드 경험치·드랍 2배) 충전\n· 휴식 중에는 캐릭터가 보이지 않고 이동할 수 없습니다 (게임을 꺼도 계속 쉽니다)")) return;
    await startRest();
  }
  async function startRest() {
    if (busy) return; busy = true;
    try {
      const d = await rpc("myworld_island_rest_start");
      if (d) { ctx.stopAuto?.(); ctx.onRestChanged?.(true); showBanner?.("🛌 휴양의 집에 들어갔습니다. 푹 쉬세요! (게임을 꺼도 시간이 흐릅니다)", 4200, "ok"); }
    } finally { busy = false; }
  }
  async function endRest() {
    if (busy) return; busy = true;
    try {
      const d = await rpc("myworld_island_rest_end");
      if (!d) return;
      const gain = Number(d.statGain || 0);
      if (gain > 0 && state.player) state.player.statPoints = Number(state.player.statPoints || 0) + gain;
      ctx.onRestChanged?.(false);
      ctx.afterRewards?.();
      const parts = [`${d.hours}시간 휴식`];
      if (gain > 0) parts.push(`스탯 포인트 +${gain}`);
      if (d.blessMin > 0) parts.push(`🌊 바다의 축복 +${d.blessMin}분`);
      if (!gain && !d.blessMin) parts.push(Number(d.hours) < 1 ? "1시간이 안 되어 보상 없음" : "오늘 휴식 상한(8시간) 도달");
      showBanner?.(`🏝️ 휴식 종료 — ${parts.join(" · ")}`, 5200, gain > 0 ? "ok" : null);
    } finally { busy = false; }
  }

  // ---------- 🌊 바다의 축복 ----------
  function blessLeftMs() { return Math.max(0, Number(island?.blessingUntil || 0) - now()); }
  function blessMult() { return !isResting() && blessLeftMs() > 0 ? 2 : 1; }
  function renderBless() {
    const left = blessLeftMs();
    const on = left > 0 && !isResting();
    blessEl.classList.toggle("on", on);
    if (on) blessEl.textContent = `🌊 바다의 축복 · 경험치·드랍 2배 · ${hms(left)}`;
  }

  // ---------- 시설 ----------
  async function buildFacility(kind) {
    if (busy) return;
    const cost = kind === "windmill" ? 200000 : 300000;
    if (Number(state.gpBalance || 0) < cost) return notifyError?.(`골드가 부족합니다. (필요 ${fmt(cost)}골드)`);
    if (!window.confirm(`${kind === "windmill" ? "⚡ 풍력발전소" : "🦞 바다목장"}을 ${fmt(cost)}골드에 건설할까요?`)) return;
    busy = true;
    try {
      try { await ctx.flushGpDeltaToDb?.(true); } catch (_) {}
      const d = await rpc("myworld_island_build_facility", { p_kind: kind });
      if (d) {
        ctx.onGoldSynced?.(Number(d.goldBalance));
        showBanner?.(kind === "windmill" ? "⚡ 풍력발전소 완공! 집 오른쪽 풍차가 돌기 시작합니다. (시간당 1,500골드 · 최대 12시간분 저장)" : "🦞 바다목장 완공! 섬 앞바다에서 해산물이 자랍니다. (시간당 2상자 · 범선으로 실어 무역항에 판매)", 5200, "ok");
        try { ctx.SFX?.conquer?.(); } catch (_) {}
      }
    } finally { busy = false; }
  }
  async function harvestWindmill() {
    if (busy || !island?.windmill) return;
    if (!nearMyIsland(320)) return showBanner?.(`⚡ 풍력발전소 창고 ${fmt(liveWindmillGold())}골드 — 섬에 직접 가야 수확할 수 있습니다. (마이 아일랜드 패널 → 섬으로 워프)`, 4600);
    busy = true;
    try {
      try { await ctx.flushGpDeltaToDb?.(true); } catch (_) {}
      const d = await rpc("myworld_island_harvest_windmill");
      if (d) {
        ctx.onGoldSynced?.(Number(d.goldBalance));
        try { ctx.SFX?.coin?.(); } catch (_) {}
        showBanner?.(`⚡ 풍력발전소 수확! +${fmt(d.gain)}골드`, 3600, "ok");
      }
    } finally { busy = false; }
  }
  async function loadRanch() {
    if (busy || !island?.ranch) return;
    const c = center(); const rp = ranchLatLng(c);
    const d0 = distMeters(state.pos.lat, state.pos.lng, rp.lat, rp.lng);
    if (!ctx.isSailing?.() || d0 > RANCH_LOAD_RANGE_M) {
      return showBanner?.(`🦞 바다목장 ${liveRanchCrates()}상자 — 내 범선을 몰고 목장 가까이(${RANCH_LOAD_RANGE_M}m) 가야 실을 수 있습니다. (현재 ${Math.round(d0)}m${ctx.isSailing?.() ? "" : " · 범선 미탑승"})`, 5200);
    }
    const space = ctx.getCargoSpace?.() ?? 0;
    if (space <= 0) return notifyError?.("범선 화물칸이 가득 찼습니다. 무역항에서 먼저 팔아 주세요.");
    busy = true;
    try {
      const d = await rpc("myworld_island_ranch_load", { p_space: space });
      if (d) {
        ctx.addCargo?.(SEAFOOD_ID, Number(d.crates), { lat: rp.lat, lng: rp.lng, name: "마이 아일랜드 바다목장" });
        try { ctx.SFX?.coin?.(); } catch (_) {}
        showBanner?.(`🦞 해산물 ${d.crates}상자를 범선에 실었습니다! 무역항으로 가져가 팔면 골드가 됩니다. (먼 항구일수록 비싸게 팔림)`, 5200, "ok");
      }
    } finally { busy = false; }
  }

  // ---------- 건설 ----------
  function buildCheck() {
    if (!state.player?.created) return "캐릭터 생성 후 건설할 수 있습니다.";
    if (!ctx.isSailing?.()) return "⛵ 범선을 타고 바다 한가운데로 나가야 건설할 수 있습니다.";
    // v0.526: 원양(해안선 데이터 없는 먼 바다)은 기본 지형 "LAND"로 나와 건설이 막히던 버그 수정
    const pLat = state.pos.lat, pLng = state.pos.lng;
    const dep = ctx.getDepthAtPoint?.(pLat, pLng);
    const hasCoastData = Boolean(ctx.hasWaterDataAt?.(pLat, pLng));
    const openOcean = !hasCoastData && ctx.isPointOnWater?.(pLat, pLng) !== false;
    if (dep === "shallow" || (dep && dep !== "deep" && !openOcean)) return "🌊 해안에서 더 멀리, 깊은 바다로 나가야 합니다.";
    const tc = ctx.treasureIsleCenter?.();
    if (tc && distMeters(state.pos.lat, state.pos.lng, tc.lat, tc.lng) < BUILD_MIN_FROM_TREASURE_M) return "🏴‍☠️ 해골섬과 너무 가깝습니다. (4km 이상 떨어진 곳)";
    return null;
  }
  async function build() {
    if (busy) return;
    const why = buildCheck();
    if (why) return notifyError?.(why);
    const have = Number(state.player?.consumables?.magicStone || 0);
    if (have < 10000) return notifyError?.(`💎 마정석이 부족합니다. (필요 10,000개 · 보유 ${fmt(have)}개)`);
    if (!window.confirm(`🏝️ 지금 범선이 있는 바다(${state.pos.lat.toFixed(4)}, ${state.pos.lng.toFixed(4)})에 마이 아일랜드를 건설할까요?\n\n💎 마정석 10,000개 · 계정당 1개 · 위치는 바꿀 수 없습니다.`)) return;
    busy = true;
    try {
      try { await ctx.syncStonesFirst?.(); } catch (_) {}
      const lat = state.pos.lat, lng = state.pos.lng;
      const d = await rpc("myworld_island_build", { p_lat: lat, p_lng: lng });
      if (d) {
        ctx.onStonesSynced?.(Number(d.stoneBalance));
        try { ctx.SFX?.conquer?.(); } catch (_) {}
        ctx.spawnBurst?.(lat, lng, "#38bdf8", 120);
        showBanner?.("🏝️ 마이 아일랜드가 바다 위에 솟아올랐습니다! 해변에 상륙해 휴양의 집에서 쉬거나, 패널에서 풍력발전소·바다목장을 지어 보세요.", 6500, "ok");
        try { map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true }); } catch (_) {}
      }
    } finally { busy = false; }
  }
  async function setVisit(open) {
    if (busy) return; busy = true;
    try {
      const d = await rpc("myworld_island_set_visit", { p_open: open });
      if (d) showBanner?.(open ? "🤝 방문 허용: 같은 길드원 지도에 내 섬이 보이고 방문할 수 있습니다." : "🔒 나만 보기: 내 섬은 나에게만 보입니다.", 3600, "ok");
    } finally { busy = false; }
  }
  function warpHome() {
    const c = center(); if (!c) return;
    if (isResting()) return;
    const p = imgToLatLng(c, BEACH[0], BEACH[1]);
    ctx.warpTo?.(p.lat, p.lng, "마이 아일랜드");
  }

  // ---------- 패널 ----------
  const panel = document.createElement("div");
  panel.id = "miPanel";
  panel.innerHTML = `<div class="mi-card"><div id="miBody"></div><div class="mi-row" style="justify-content:flex-end;"><button class="mi-btn gray" id="miClose" type="button">닫기</button></div></div>`;
  document.body.appendChild(panel);
  panel.addEventListener("click", (e) => { if (e.target === panel) panel.classList.remove("open"); });
  panel.querySelector("#miClose").onclick = () => panel.classList.remove("open");
  function openPanel() { panel.classList.add("open"); renderPanel(); load(); }
  function renderPanel() {
    if (!panel.classList.contains("open")) return;
    const body = panel.querySelector("#miBody");
    if (!island) {
      const why = buildCheck();
      body.innerHTML = `<h3>🏝️ 마이 아일랜드 · 해상 개인 영지</h3>
        <div style="font-size:12.5px;color:#bae6fd;">바다 한가운데 나만의 섬을 세우세요. 쉬면서 스탯을 키우고, 풍력발전소·바다목장으로 수익을 얻습니다.</div>
        <div class="mi-sec"><b class="t">건설 조건</b><br/>⛵ 범선을 타고 깊은 바다로 나간 상태 · 💎 마정석 <b>10,000개</b> · 계정당 1개(위치 변경 불가)<br/>
          보유 💎 <b style="color:#67e8f9;">${fmt(state.player?.consumables?.magicStone || 0)}</b>개</div>
        <div class="mi-sec"><b class="t">섬에서 할 수 있는 것</b><br/>🏠 휴양의 집 휴식: 1시간당 스탯 +1 (하루 8 · 평생 100) + 🌊 바다의 축복(필드 경험치·드랍 2배)<br/>
          ⚡ 풍력발전소 20만골드: 시간당 1,500골드 (최대 12시간분 저장 → 섬에서 수확)<br/>🦞 바다목장 30만골드: 시간당 해산물 2상자 (범선으로 실어 무역항에 판매)</div>
        <div class="mi-row"><button class="mi-btn gold" id="miBuild" type="button" ${why ? "disabled" : ""}>🏝️ 지금 위치에 건설 (💎10,000)</button></div>
        ${why ? `<div style="font-size:11.5px;color:#fca5a5;margin-top:6px;">${why}</div>` : ""}`;
      body.querySelector("#miBuild").onclick = build;
      return;
    }
    const wg = liveWindmillGold(), rc = liveRanchCrates();
    const c = center();
    const dKm = distMeters(state.pos.lat, state.pos.lng, c.lat, c.lng) / 1000;
    const bl = blessLeftMs();
    body.innerHTML = `<h3>🏝️ 마이 아일랜드</h3>
      <div style="font-size:12px;color:#bae6fd;">위치 ${c.lat.toFixed(4)}, ${c.lng.toFixed(4)} · 여기서 ${dKm < 1 ? `${Math.round(dKm * 1000)}m` : `${dKm.toFixed(1)}km`}</div>
      <div class="mi-row">
        <button class="mi-btn" id="miWarp" type="button" ${isResting() ? "disabled" : ""}>🏝️ 섬으로 워프 (해변 상륙)</button>
        <button class="mi-btn gray" id="miFocus" type="button">🗺️ 지도에서 보기</button>
      </div>
      <div class="mi-sec"><div style="display:flex;justify-content:space-between;align-items:center;"><span><b class="t">👁️ 방문 허용</b><br/><small style="color:#94a3b8;">끄면 나만 보기 · 켜면 같은 길드원에게만 보이고 방문 가능</small></span>
        <button class="mi-switch ${island.visitOpen ? "on" : ""}" id="miVisit" type="button" aria-label="방문 허용"></button></div></div>
      <div class="mi-sec"><b class="t">🏠 휴양의 집</b> ${isResting() ? `<span style="color:#67e8f9;">· 휴식 중</span>` : ""}<br/>
        오늘 ${island.restToday || 0}/8시간 · 평생 스탯 ${island.restTotal || 0}/100
        <div class="mi-bar"><i style="width:${Math.min(100, (island.restTotal || 0))}%;"></i></div>
        🌊 바다의 축복 ${bl > 0 ? `<b style="color:#67e8f9;">${hms(bl)} 남음</b>` : "없음"} <small style="color:#94a3b8;">(쉰 1시간마다 20분, 최대 3시간)</small>
        <div class="mi-row">${isResting()
          ? `<button class="mi-btn gold" id="miRestEndP" type="button">🚪 휴식 끝내기</button>`
          : `<button class="mi-btn green" id="miRestP" type="button">🛌 휴식하기 (섬에서)</button>`}</div></div>
      <div class="mi-sec"><b class="t">⚡ 풍력발전소</b> ${island.windmill ? `· 창고 <b style="color:#fde047;">${fmt(wg)}</b> / 18,000골드` : "· 미건설"}
        ${island.windmill ? `<div class="mi-bar"><i style="width:${Math.min(100, wg / 180)}%;"></i></div>${wg >= 18000 ? `<small style="color:#4ade80;">창고가 가득 차 생산이 멈췄습니다. 수확해 주세요!</small>` : ""}` : `<br/><small style="color:#94a3b8;">20만골드 · 시간당 1,500골드 · 최대 12시간분</small>`}
        <div class="mi-row">${island.windmill
          ? `<button class="mi-btn gold" id="miHarvest" type="button" ${wg < 1 ? "disabled" : ""}>⚡ 수확 (섬에서)</button>`
          : `<button class="mi-btn gold" id="miBuildW" type="button">⚡ 건설 (200,000골드)</button>`}</div></div>
      <div class="mi-sec"><b class="t">🦞 바다목장</b> ${island.ranch ? `· 해산물 <b style="color:#fde047;">${rc}</b> / 24상자` : "· 미건설"}
        ${island.ranch ? `<div class="mi-bar"><i style="width:${Math.min(100, rc / 0.24)}%;"></i></div><small style="color:#94a3b8;">범선을 목장 ${RANCH_LOAD_RANGE_M}m 안으로 몰고 가서 선적 → 무역항에서 판매 (기준가 1,200G/상자, 먼 항구일수록 비쌈)</small>` : `<br/><small style="color:#94a3b8;">30만골드 · 시간당 2상자 · 최대 24상자</small>`}
        <div class="mi-row">${island.ranch
          ? `<button class="mi-btn gold" id="miLoad" type="button">🚢 범선에 싣기</button>`
          : `<button class="mi-btn gold" id="miBuildR" type="button">🦞 건설 (300,000골드)</button>`}</div></div>`;
    const on = (id, fn) => { const b = body.querySelector(id); if (b) b.onclick = fn; };
    on("#miWarp", () => { panel.classList.remove("open"); warpHome(); });
    on("#miFocus", () => { panel.classList.remove("open"); map.setView([c.lat, c.lng], 16, { animate: true }); });
    on("#miVisit", () => setVisit(!island.visitOpen));
    on("#miRestP", async () => { if (!nearMyIsland() || ctx.isSailing?.()) return notifyError?.("섬에 상륙한 뒤 휴식할 수 있습니다. (🏝️ 섬으로 워프)"); await startRest(); });
    on("#miRestEndP", endRest);
    on("#miHarvest", harvestWindmill);
    on("#miBuildW", () => buildFacility("windmill"));
    on("#miBuildR", () => buildFacility("ranch"));
    on("#miLoad", loadRanch);
  }

  // ---------- 주기 갱신 ----------
  setInterval(() => {
    refreshChips(); renderBless();
    if (isResting()) renderRest();
    if (panel.classList.contains("open")) renderPanel();
  }, 1000);
  setInterval(() => { if (state.authenticated && !document.hidden) loadGuildIslands(); }, 300000);
  setTimeout(load, 2500);

  return {
    openPanel,
    reload: load,
    hasIsland: () => Boolean(island),
    getIsland: () => island,
    isResting,
    blessMult,
    notifyResting: () => { showBanner?.("🛌 휴식 중에는 움직일 수 없습니다. 위쪽 [휴식 끝내기]를 눌러 집에서 나오세요.", 3200); renderRest(); },
    // 내 섬/길드원 섬 땅 위인지 (getDepthAtPoint 연동 → 상륙·걷기 가능)
    isIslandLand(lat, lng) {
      if (island && onLandOf(island, lat, lng)) return true;
      return guildIslands.some((g) => onLandOf(g, lat, lng));
    },
    // v0.528: 섬 주변 바다에는 AI 영지(성)를 만들지 않도록 — 내 섬·길드원 섬 r미터 이내인지
    isNearAnyIsland(lat, lng, r = 2500) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
      if (island && distMeters(lat, lng, island.lat, island.lng) < r) return true;
      return guildIslands.some((g) => Number.isFinite(Number(g.lat)) && distMeters(lat, lng, Number(g.lat), Number(g.lng)) < r);
    },
    // 다른 유저 숨김: 내 섬이 '나만 보기'면 섬 주변(400m)의 다른 유저를 그리지 않음 (차원 분리)
    hidesOtherAt(lat, lng) {
      if (!island || island.visitOpen) return false;
      return distMeters(lat, lng, island.lat, island.lng) < 400;
    }
  };
}
