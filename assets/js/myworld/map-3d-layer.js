// 마이월드 (My World) — OpenFreeMap 3D Vector Building & Road Layer (v0.347)
// 100% 무료 · API 키/가입/카드 불필요 (OpenFreeMap + MapLibre GL + Leaflet Bridge)
// 기본값: "dark" (🌃 3D 다크 RPG 고정 · v0.353) — 건물이 입체로 보이고 건물 충돌이 항상 적용됨
//   (예전 기본값 "auto"는 현지 경도 기반 낮=3D 주간 / 밤(19:00~06:00)=3D 다크 RPG 자동 연동)

const MAPLIBRE_CSS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
const MAPLIBRE_JS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
const LEAFLET_BRIDGE_JS = "https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js";
const OPENFREEMAP_LIBERTY_URL = "https://tiles.openfreemap.org/styles/liberty";
const STORAGE_KEY = "onetoria_myworld_map3d_v3"; // "auto" | "day" | "dark" | "off"
// v0.353: 키를 v3로 올려 예전 저장값(v2: 구글맵 "off" 등)을 버리고 모든 유저를 새 기본값(3D 다크 RPG)으로 한 번 맞춤
const LEGACY_STORAGE_KEYS = ["onetoria_myworld_map3d_v2"];
const DEFAULT_MODE = "dark";

let libsPromise = null;
let libertyJsonCache = null;

function isLocalNightAtLng(lng) {
  const safeLng = Number.isFinite(lng) ? lng : 127;
  const now = new Date();
  const utcH = now.getUTCHours() + now.getUTCMinutes() / 60;
  const localH = ((utcH + safeLng / 15) % 24 + 24) % 24;
  return localH >= 19 || localH < 6;
}

function loadCssOnce(href) {
  if (document.querySelector(`link[href="${href}"]`)) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

function loadScriptOnce(src) {
  const existing = document.querySelector(`script[src="${src}"]`);
  if (existing && existing.dataset.loaded === "1") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = () => {
      s.dataset.loaded = "1";
      resolve();
    };
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

async function ensureMapLibreLibs() {
  if (window.maplibregl && window.L && typeof window.L.maplibreGL === "function") return;
  if (!libsPromise) {
    libsPromise = (async () => {
      await loadCssOnce(MAPLIBRE_CSS);
      if (!window.maplibregl) await loadScriptOnce(MAPLIBRE_JS);
      if (!window.L || typeof window.L.maplibreGL !== "function") {
        await loadScriptOnce(LEAFLET_BRIDGE_JS);
      }
      if (!window.maplibregl || typeof window.L?.maplibreGL !== "function") {
        throw new Error("MapLibre GL Leaflet bridge unavailable");
      }
    })().catch((err) => {
      libsPromise = null;
      throw err;
    });
  }
  return libsPromise;
}

async function getLibertyStyleJson() {
  if (libertyJsonCache) return libertyJsonCache;
  const res = await fetch(OPENFREEMAP_LIBERTY_URL);
  if (!res.ok) throw new Error(`OpenFreeMap style HTTP ${res.status}`);
  libertyJsonCache = await res.json();
  return libertyJsonCache;
}

function buildDarkRpgStyle(baseJson) {
  const style = JSON.parse(JSON.stringify(baseJson));
  for (const layer of style.layers || []) {
    const id = (layer.id || "").toLowerCase();
    const type = layer.type;
    layer.paint = layer.paint || {};

    if (type === "background") {
      layer.paint["background-color"] = "#0b1120";
    } else if (id.includes("water")) {
      if (type === "fill") layer.paint["fill-color"] = "#0c2240";
      if (type === "line") layer.paint["line-color"] = "#163b6b";
    } else if (id.includes("park") || id.includes("forest") || id.includes("wood") || id.includes("grass") || id.includes("green")) {
      if (type === "fill") layer.paint["fill-color"] = "#102a24";
    } else if (id.includes("landcover") || id.includes("landuse") || id.includes("residential") || id.includes("industrial")) {
      if (type === "fill") layer.paint["fill-color"] = "#111827";
    } else if (id === "building-3d" || type === "fill-extrusion") {
      layer.paint["fill-extrusion-color"] = [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "render_height"], 10],
        0, "#1e293b",
        20, "#273554",
        50, "#3730a3",
        120, "#4c1d95"
      ];
      layer.paint["fill-extrusion-opacity"] = 0.92;
      layer.minzoom = 13;
    } else if (id.includes("building") && type === "fill") {
      layer.paint["fill-color"] = "#1b253b";
      layer.paint["fill-outline-color"] = "#38bdf8";
    } else if (id.includes("motorway") || id.includes("trunk") || id.includes("highway")) {
      if (type === "line") {
        layer.paint["line-color"] = id.includes("casing") ? "#1e1b4b" : "#38bdf8";
      }
    } else if (id.includes("primary") || id.includes("secondary") || id.includes("tertiary") || id.includes("road") || id.includes("street") || id.includes("path") || id.includes("tunnel") || id.includes("bridge")) {
      if (type === "line") {
        layer.paint["line-color"] = id.includes("casing") ? "#0f172a" : "#334155";
      }
    } else if (type === "symbol") {
      layer.paint["text-color"] = "#cbd5e1";
      layer.paint["text-halo-color"] = "#0b1120";
      layer.paint["text-halo-width"] = 1.4;
    }
  }
  return style;
}

function buildDay3dStyle(baseJson) {
  const style = JSON.parse(JSON.stringify(baseJson));
  for (const layer of style.layers || []) {
    if (layer.id === "building-3d" || layer.type === "fill-extrusion") {
      layer.minzoom = 13;
      layer.paint = layer.paint || {};
      layer.paint["fill-extrusion-opacity"] = 0.88;
    }
  }
  return style;
}

export function initMap3dController({ map, getCurrentBaseLayer, removeCurrentBaseLayer, restoreCurrentBaseLayer, showBanner, buttonEl }) {
  let mode = DEFAULT_MODE; // "auto" | "day" | "dark" | "off"
  let activeTheme = null; // "day" | "dark" | null
  let glLayer = null;
  let busy = false;

  function resolveTheme(targetMode) {
    if (targetMode === "day") return "day";
    if (targetMode === "dark") return "dark";
    if (targetMode === "auto") {
      const center = map.getCenter?.();
      return isLocalNightAtLng(center?.lng) ? "dark" : "day";
    }
    return null;
  }

  function updateButtonUI() {
    if (!buttonEl) return;
    const badge = buttonEl.querySelector(".slot-badge");
    if (mode === "off") {
      buttonEl.style.borderColor = "rgba(56,189,248,0.65)";
      buttonEl.style.boxShadow = "";
      buttonEl.title = "🏙️ 3D 게임 맵 (자동 낮/밤 · 주간 · 다크 RPG 전환)";
      if (badge) { badge.style.display = "none"; badge.textContent = ""; }
    } else if (mode === "auto") {
      const isNight = activeTheme === "dark";
      buttonEl.style.borderColor = isNight ? "#c084fc" : "#38bdf8";
      buttonEl.style.boxShadow = isNight
        ? "0 0 14px rgba(192,132,252,0.8)"
        : "0 0 12px rgba(56,189,248,0.75)";
      buttonEl.title = `🏙️ 3D 게임 맵 [자동 낮/밤: 현재 ${isNight ? "밤" : "낮"}] — 클릭하면 주간 3D 고정`;
      if (badge) { badge.style.display = "flex"; badge.textContent = "자동"; }
    } else if (mode === "day") {
      buttonEl.style.borderColor = "#38bdf8";
      buttonEl.style.boxShadow = "0 0 12px rgba(56,189,248,0.75)";
      buttonEl.title = "🏙️ 3D 게임 맵 (주간 고정) — 클릭하면 🌃 3D 다크 RPG 고정";
      if (badge) { badge.style.display = "flex"; badge.textContent = "낮3D"; }
    } else {
      buttonEl.style.borderColor = "#c084fc";
      buttonEl.style.boxShadow = "0 0 14px rgba(192,132,252,0.85)";
      buttonEl.title = "🌃 3D 다크 RPG 맵 (야간 고정) — 클릭하면 기본 구글맵으로 전환";
      if (badge) { badge.style.display = "flex"; badge.textContent = "밤3D"; }
    }
  }

  function removeGlLayer() {
    if (glLayer) {
      try { map.removeLayer(glLayer); } catch (_) {}
      glLayer = null;
    }
    activeTheme = null;
  }

  async function setMode(nextMode, { silent = false, forceReload = false } = {}) {
    if (busy) return;
    if (nextMode === "off") {
      removeGlLayer();
      mode = "off";
      try { localStorage.setItem(STORAGE_KEY, "off"); } catch (_) {}
      restoreCurrentBaseLayer();
      updateButtonUI();
      if (!silent) showBanner("🗺️ 기본 구글맵으로 전환했습니다.");
      return;
    }

    const desiredTheme = resolveTheme(nextMode);
    if (!forceReload && glLayer && activeTheme === desiredTheme) {
      mode = nextMode;
      try { localStorage.setItem(STORAGE_KEY, mode); } catch (_) {}
      updateButtonUI();
      if (!silent) {
        const msg = mode === "auto"
          ? `🏙️ 3D 게임 맵 [현지 낮/밤 자동 연동] (현재: ${desiredTheme === "dark" ? "🌃 밤" : "☀️ 낮"})`
          : mode === "dark"
            ? "🌃 3D 다크 RPG 맵 (야간 고정)"
            : "🏙️ 3D 게임 맵 (주간 고정)";
        showBanner(msg);
      }
      return;
    }

    busy = true;
    try {
      if (!silent) showBanner("🏙️ 3D 건물·도로 게임 맵 로딩 중...", 2500);
      await ensureMapLibreLibs();
      const baseJson = await getLibertyStyleJson();
      const styleObj = desiredTheme === "dark" ? buildDarkRpgStyle(baseJson) : buildDay3dStyle(baseJson);

      removeCurrentBaseLayer();
      removeGlLayer();

      glLayer = window.L.maplibreGL({
        style: styleObj,
        pane: "tilePane",
        interactive: false
      });
      glLayer.addTo(map);

      const glContainer = glLayer.getContainer?.();
      if (glContainer) {
        glContainer.style.pointerEvents = "none";
        glContainer.style.zIndex = "1";
      }

      mode = nextMode;
      activeTheme = desiredTheme;
      try { localStorage.setItem(STORAGE_KEY, mode); } catch (_) {}
      updateButtonUI();
      if (!silent) {
        const msg = mode === "auto"
          ? `🏙️ 3D 게임 맵 [현지 낮/밤 자동 연동] (현재: ${desiredTheme === "dark" ? "🌃 밤" : "☀️ 낮"})`
          : mode === "dark"
            ? "🌃 3D 다크 RPG 맵 (야간 고정)"
            : "🏙️ 3D 게임 맵 (주간 고정)";
        showBanner(msg);
      }
    } catch (err) {
      console.warn("[Map3D] Failed to enable 3D map:", err);
      removeGlLayer();
      mode = "off";
      restoreCurrentBaseLayer();
      updateButtonUI();
      if (!silent) showBanner("⚠️ 3D 맵을 불러오지 못해 기본 구글맵을 유지합니다.");
    } finally {
      busy = false;
    }
  }

  async function syncAutoTheme() {
    if (mode !== "auto" || busy) return;
    const desired = resolveTheme("auto");
    if (desired && desired !== activeTheme) {
      await setMode("auto", { silent: true, forceReload: true });
    }
  }

  async function cycle() {
    const next = mode === "auto" ? "day" : mode === "day" ? "dark" : mode === "dark" ? "off" : "auto";
    await setMode(next);
  }

  function disableForBaseLayerSwitch() {
    if (mode !== "off") {
      removeGlLayer();
      mode = "off";
      try { localStorage.setItem(STORAGE_KEY, "off"); } catch (_) {}
      updateButtonUI();
    }
  }

  if (buttonEl) {
    buttonEl.onclick = () => { cycle(); };
  }

  // Re-evaluate local day/night when moving to another timezone or as time passes
  map.on("moveend", () => {
    if (mode === "auto") syncAutoTheme();
  });
  setInterval(() => {
    if (mode === "auto") syncAutoTheme();
  }, 60 * 1000);

  // 기본값: 🌃 3D 다크 RPG 맵 (건물 충돌 항상 적용). v3 키에 직접 고른 값이 있으면 그 값을 따름
  let initialMode = DEFAULT_MODE;
  try {
    for (const k of LEGACY_STORAGE_KEYS) localStorage.removeItem(k);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "auto" || saved === "day" || saved === "dark" || saved === "off") {
      initialMode = saved;
    }
  } catch (_) {}

  mode = initialMode;
  updateButtonUI();
  if (initialMode !== "off") {
    setTimeout(() => setMode(initialMode, { silent: true }), 150);
  }


  const PLAIN_FX = Object.freeze({ kind: "plain", label: "", speedMult: 1.0, regenMult: 1.0, goldMult: 1.0 });
  const ROAD_FX  = Object.freeze({ kind: "road",  label: "🛣️ 도로 · 이속 +25%", speedMult: 1.25, regenMult: 1.0, goldMult: 1.0 });
  const PARK_FX  = Object.freeze({ kind: "park",  label: "🌳 공원 · 회복 ×2",   speedMult: 1.0,  regenMult: 2.0, goldMult: 1.0 });
  const URBAN_FX = Object.freeze({ kind: "urban", label: "🏙️ 도심 · 골드 +15%", speedMult: 1.0,  regenMult: 1.0, goldMult: 1.15 });
  let lastFxKey = "";
  let lastFxAt = 0;
  let lastFxVal = PLAIN_FX;

  function getTerrainFeatureAt(lat, lng) {
    if (!glLayer || mode === "off" || !Number.isFinite(lat) || !Number.isFinite(lng)) return PLAIN_FX;
    const now = Date.now();
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (key === lastFxKey && now - lastFxAt < 250) return lastFxVal;
    try {
      const glMap = glLayer.getMaplibreMap?.();
      if (!glMap || !glMap.isStyleLoaded?.()) return PLAIN_FX;
      const pt = glMap.project([lng, lat]);
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return PLAIN_FX;
      const feats = glMap.queryRenderedFeatures([
        [pt.x - 5, pt.y - 5],
        [pt.x + 5, pt.y + 5]
      ]);
      let hasRoad = false;
      let hasPark = false;
      let hasUrban = false;
      for (const f of feats || []) {
        const lid = (f.layer?.id || "").toLowerCase();
        const sl = (f.sourceLayer || "").toLowerCase();
        if (
          sl === "transportation" ||
          lid.includes("road") || lid.includes("street") || lid.includes("highway") ||
          lid.includes("motorway") || lid.includes("trunk") || lid.includes("primary") ||
          lid.includes("secondary") || lid.includes("tertiary") || lid.includes("bridge") || lid.includes("path")
        ) {
          hasRoad = true;
          break;
        }
        if (
          sl === "park" ||
          lid.includes("park") || lid.includes("forest") || lid.includes("wood") ||
          lid.includes("grass") || lid.includes("green") || lid.includes("garden")
        ) {
          hasPark = true;
        } else if (sl === "building" || lid.includes("building")) {
          hasUrban = true;
        }
      }
      lastFxKey = key;
      lastFxAt = now;
      lastFxVal = hasRoad ? ROAD_FX : hasPark ? PARK_FX : hasUrban ? URBAN_FX : PLAIN_FX;
      return lastFxVal;
    } catch (_) {
      return PLAIN_FX;
    }
  }

  /**
   * 🏝️ 3D 벡터 타일 기반 픽셀 정밀 수역/섬 판별 (v0.422)
   *  - true: 바다·호수·강 수면 위
   *  - false: 섬·대륙 육지 위
   *  - null: 3D 맵 비활성 또는 화면 밖 (기존 Overpass 수심으로 폴백)
   */
  function isPointOnWater(lat, lng) {
    if (!glLayer || mode === "off" || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    try {
      const glMap = glLayer.getMaplibreMap?.();
      if (!glMap || !glMap.isStyleLoaded?.()) return null;
      const canvas = glMap.getCanvas?.();
      const pt = glMap.project([lng, lat]);
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return null;
      const w = canvas ? canvas.clientWidth : window.innerWidth;
      const h = canvas ? canvas.clientHeight : window.innerHeight;
      if (pt.x < 4 || pt.y < 4 || pt.x > w - 4 || pt.y > h - 4) return null;
      const feats = glMap.queryRenderedFeatures([[pt.x - 3, pt.y - 3], [pt.x + 3, pt.y + 3]]) || [];
      let hasWater = false;
      let hasLandSolid = false;
      for (const f of feats) {
        const sl = (f.sourceLayer || "").toLowerCase();
        const lid = (f.layer?.id || "").toLowerCase();
        const ftype = (f.layer?.type || "").toLowerCase();
        if (sl === "building" || lid.includes("building") || sl === "landuse" || sl === "park" || sl === "landcover" || sl === "poi") {
          hasLandSolid = true;
        }
        if ((sl === "water" || (ftype === "fill" && (lid.includes("water") || lid.includes("ocean") || lid.includes("sea") || lid.includes("lake")))) && !lid.includes("label")) {
          hasWater = true;
        }
      }
      if (hasLandSolid) return false;
      return hasWater;
    } catch (_) {
      return null;
    }
  }

  return {
    getMode: () => mode,
    getTerrainFeatureAt,
    isPointOnWater,
    // 🏢 건물 충돌(building-collision.js)용: 3D 맵이 켜져 있을 때만 MapLibre 지도 반환 (v0.347)
    getGlMap: () => (glLayer && mode !== "off" ? (glLayer.getMaplibreMap?.() || null) : null),
    isActive: () => Boolean(glLayer && mode !== "off"),
    getActiveTheme: () => activeTheme,
    setMode,
    cycle,
    disableForBaseLayerSwitch
  };
}
