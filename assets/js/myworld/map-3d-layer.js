// 마이월드 (My World) — OpenFreeMap 3D Vector Building & Road Layer (v0.315)
// 100% 무료 · API 키/가입/카드 불필요 (OpenFreeMap + MapLibre GL + Leaflet Bridge)
// Lazy-loaded on demand so default Google Maps boot speed is unaffected.

const MAPLIBRE_CSS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
const MAPLIBRE_JS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
const LEAFLET_BRIDGE_JS = "https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js";
const OPENFREEMAP_LIBERTY_URL = "https://tiles.openfreemap.org/styles/liberty";
const STORAGE_KEY = "onetoria_myworld_map3d_mode"; // "off" | "day" | "dark"

let libsPromise = null;
let libertyJsonCache = null;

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
  let mode = "off"; // "off" | "day" | "dark"
  let glLayer = null;
  let busy = false;

  function updateButtonUI() {
    if (!buttonEl) return;
    const badge = buttonEl.querySelector(".slot-badge");
    if (mode === "off") {
      buttonEl.style.borderColor = "rgba(56,189,248,0.65)";
      buttonEl.style.boxShadow = "";
      buttonEl.title = "🏙️ OpenFreeMap 3D 건물·도로 게임 맵 전환 (무료 · 라이트 / 다크 RPG / 끄기)";
      if (badge) { badge.style.display = "none"; badge.textContent = ""; }
    } else if (mode === "day") {
      buttonEl.style.borderColor = "#38bdf8";
      buttonEl.style.boxShadow = "0 0 12px rgba(56,189,248,0.75)";
      buttonEl.title = "🏙️ 3D 게임 맵 (주간) 적용 중 — 클릭하면 🌃 3D 다크 RPG 맵으로 전환";
      if (badge) { badge.style.display = "flex"; badge.textContent = "3D"; }
    } else {
      buttonEl.style.borderColor = "#c084fc";
      buttonEl.style.boxShadow = "0 0 14px rgba(192,132,252,0.85)";
      buttonEl.title = "🌃 3D 다크 RPG 맵 적용 중 — 클릭하면 기본 구글맵으로 복귀";
      if (badge) { badge.style.display = "flex"; badge.textContent = "밤"; }
    }
  }

  function removeGlLayer() {
    if (glLayer) {
      try { map.removeLayer(glLayer); } catch (_) {}
      glLayer = null;
    }
  }

  async function setMode(nextMode, { silent = false } = {}) {
    if (busy) return;
    if (nextMode === "off") {
      removeGlLayer();
      mode = "off";
      try { localStorage.setItem(STORAGE_KEY, "off"); } catch (_) {}
      restoreCurrentBaseLayer();
      updateButtonUI();
      if (!silent) showBanner("🗺️ 기본 구글맵으로 복귀했습니다.");
      return;
    }

    busy = true;
    try {
      if (!silent) showBanner("🏙️ 3D 건물·도로 게임 맵 로딩 중...", 2500);
      await ensureMapLibreLibs();
      const baseJson = await getLibertyStyleJson();
      const styleObj = nextMode === "dark" ? buildDarkRpgStyle(baseJson) : buildDay3dStyle(baseJson);

      removeCurrentBaseLayer();
      removeGlLayer();

      glLayer = window.L.maplibreGL({
        style: styleObj,
        pane: "tilePane",
        interactive: false
      });
      glLayer.addTo(map);

      // Ensure WebGL canvas never blocks Leaflet clicks
      const glContainer = glLayer.getContainer?.();
      if (glContainer) {
        glContainer.style.pointerEvents = "none";
        glContainer.style.zIndex = "1";
      }

      mode = nextMode;
      try { localStorage.setItem(STORAGE_KEY, mode); } catch (_) {}
      updateButtonUI();
      if (!silent) {
        showBanner(
          mode === "dark"
            ? "🌃 3D 다크 RPG 맵 적용! (OpenFreeMap 무료 3D 건물·도로)"
            : "🏙️ 3D 게임 맵 적용! (OpenFreeMap 무료 3D 건물·도로 · 한 번 더 누르면 다크 모드)"
        );
      }
    } catch (err) {
      console.warn("[Map3D] Failed to enable 3D map:", err);
      removeGlLayer();
      mode = "off";
      try { localStorage.setItem(STORAGE_KEY, "off"); } catch (_) {}
      restoreCurrentBaseLayer();
      updateButtonUI();
      if (!silent) showBanner("⚠️ 3D 맵을 불러오지 못해 기본 구글맵을 유지합니다.");
    } finally {
      busy = false;
    }
  }

  async function cycle() {
    const next = mode === "off" ? "day" : mode === "day" ? "dark" : "off";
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
  updateButtonUI();

  // Restore user preference if they previously selected 3D mode
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "day" || saved === "dark") {
      setTimeout(() => setMode(saved, { silent: true }), 400);
    }
  } catch (_) {}

  return {
    getMode: () => mode,
    setMode,
    cycle,
    disableForBaseLayerSwitch
  };
}
