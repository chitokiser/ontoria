// ============================================================
// 🌍 지형·기후·OSM 바이옴 기반 몬스터 출현 엔진 (Biome Spawn · v0.376)
//  - Supabase DB 테이블(`public.myworld_biomes`, `public.myworld_monster_spawn_rules`)에서
//    실시간 출현 규칙을 로드하므로, 다른 개발자들이 DB에 행만 추가해도 즉시 반영됨!
//  - 호수·강(WATER_EDGE): 개구리·두꺼비·이슬슬라임
//  - 공동묘지(GRAVEYARD): 망자·망령·해골
//  - 아이슬란드·고위도 설원(ARCTIC): 설원 예티·서리 정령·서리 거인
//  - 몽골 고비·사하라 사막(DESERT): 강철 전갈·맹독 거미·딱정벌레
//  - 숲(FOREST) · 화산(VOLCANIC) 지원
// ============================================================

const OSM_BIOME_CACHE_KEY = "onetoria_osm_biome_cache_v1";

const FALLBACK_BIOMES = [
  { code: "GRAVEYARD",  name_ko: "공동묘지·묘지", priority: 100, geo_boxes: [] },
  { code: "WATER_EDGE", name_ko: "호수·강 수변",  priority: 85,  geo_boxes: [] },
  { code: "ARCTIC",     name_ko: "설원·극지방",   priority: 80,  geo_boxes: [
    { name: "Iceland", s: 63.0, n: 67.0, w: -25.0, e: -13.0 },
    { name: "Greenland", s: 59.0, n: 84.0, w: -74.0, e: -10.0 },
    { name: "ArcticNorth", s: 60.0, n: 90.0, w: -180.0, e: 180.0 },
    { name: "Antarctica", s: -90.0, n: -60.0, w: -180.0, e: 180.0 }
  ]},
  { code: "DESERT",     name_ko: "사막·건조 지대", priority: 75, geo_boxes: [
    { name: "Mongolia_Gobi", s: 39.5, n: 48.5, w: 90.0, e: 116.5 },
    { name: "Sahara", s: 14.0, n: 33.0, w: -17.0, e: 35.0 },
    { name: "Arabia", s: 15.0, n: 32.0, w: 35.0, e: 60.0 },
    { name: "CentralAsia_Desert", s: 36.0, n: 46.0, w: 52.0, e: 88.0 },
    { name: "Australia_Outback", s: -31.0, n: -18.0, w: 118.0, e: 142.0 }
  ]},
  { code: "VOLCANIC",   name_ko: "화산·용암 지대", priority: 70, geo_boxes: [] },
  { code: "WINTER_ZONE", name_ko: "겨울 기후대 · 중/고위도", priority: 55, geo_boxes: [] },
  { code: "FOREST",     name_ko: "숲·산림",        priority: 40, geo_boxes: [] },
  { code: "COASTAL",    name_ko: "해안",           priority: 30, geo_boxes: [] },
  { code: "URBAN",      name_ko: "일반 육지",      priority: 10, geo_boxes: [] }
];

const FALLBACK_RULES = [
  { monster_key: "bog_frog",       biome_code: "WATER_EDGE", min_tier: 1, max_tier: 12, spawn_weight: 160 },
  { monster_key: "bog_toad_king",  biome_code: "WATER_EDGE", min_tier: 1, max_tier: 12, spawn_weight: 130 },
  { monster_key: "dew_slime",      biome_code: "WATER_EDGE", min_tier: 1, max_tier: 12, spawn_weight: 100 },
  { monster_key: "lizard_guard",   biome_code: "WATER_EDGE", min_tier: 1, max_tier: 12, spawn_weight: 80  },
  { monster_key: "skeleton",       biome_code: "GRAVEYARD",  min_tier: 1, max_tier: 12, spawn_weight: 130 },
  { monster_key: "forgotten_dead", biome_code: "GRAVEYARD",  min_tier: 1, max_tier: 12, spawn_weight: 150 },
  { monster_key: "zombie_walker",  biome_code: "GRAVEYARD",  min_tier: 1, max_tier: 12, spawn_weight: 150 },
  { monster_key: "wraith_knight",  biome_code: "GRAVEYARD",  min_tier: 1, max_tier: 12, spawn_weight: 140 },
  { monster_key: "zombie_miner",   biome_code: "GRAVEYARD",  min_tier: 1, max_tier: 12, spawn_weight: 120 },
  { monster_key: "cursed_miner",   biome_code: "GRAVEYARD",  min_tier: 1, max_tier: 12, spawn_weight: 110 },
  { monster_key: "troll_warrior",  biome_code: "ARCTIC",     min_tier: 1, max_tier: 12, spawn_weight: 180 },
  { monster_key: "frost_wisp",     biome_code: "ARCTIC",     min_tier: 1, max_tier: 12, spawn_weight: 150 },
  { monster_key: "frost_giant",    biome_code: "ARCTIC",     min_tier: 1, max_tier: 12, spawn_weight: 140 },
  { monster_key: "crystal_golem",  biome_code: "ARCTIC",     min_tier: 1, max_tier: 12, spawn_weight: 100 },
  { monster_key: "dire_wolf",      biome_code: "ARCTIC",     min_tier: 1, max_tier: 12, spawn_weight: 110 },
  { monster_key: "iron_scorpion",  biome_code: "DESERT",     min_tier: 1, max_tier: 12, spawn_weight: 190 },
  { monster_key: "venom_spider",   biome_code: "DESERT",     min_tier: 1, max_tier: 12, spawn_weight: 130 },
  { monster_key: "horn_beetle",    biome_code: "DESERT",     min_tier: 1, max_tier: 12, spawn_weight: 120 },
  { monster_key: "ancient_colossus", biome_code: "DESERT",   min_tier: 4, max_tier: 12, spawn_weight: 90  },
  { monster_key: "magma_slime",    biome_code: "VOLCANIC",   min_tier: 1, max_tier: 12, spawn_weight: 150 },
  { monster_key: "lava_golem",     biome_code: "VOLCANIC",   min_tier: 1, max_tier: 12, spawn_weight: 150 },
  { monster_key: "mushling",       biome_code: "FOREST",     min_tier: 1, max_tier: 12, spawn_weight: 130 },
  { monster_key: "stumpling",      biome_code: "FOREST",     min_tier: 1, max_tier: 12, spawn_weight: 130 },
  { monster_key: "boar_brute",     biome_code: "FOREST",     min_tier: 1, max_tier: 12, spawn_weight: 120 },
  { monster_key: "elder_treant",   biome_code: "FOREST",     min_tier: 5, max_tier: 12, spawn_weight: 100 }
];

// ❄️ 겨울이 있는 모든 위도 지역(|lat| >= 33°) 및 극지방(ARCTIC) 전용 3D 빙결 몬스터 5종 (DB 규칙과 무관하게 항상 병합 보장!)
const WINTER_LATITUDE_MIN = 33.0;
const WINTER_3D_RULES = [
  { monster_key: "frostbear",     min_tier: 3, max_tier: 12, spawn_weight: 210, tier_bonus: 3 }, // v0.557 설호 검희: 영지보다 3티어 높게 (최대 T12)
  { monster_key: "ice_golem",     min_tier: 4, max_tier: 12, spawn_weight: 190 },
  { monster_key: "ice_elemental", min_tier: 7, max_tier: 12, spawn_weight: 175 },
  { monster_key: "icy_dragon",    min_tier: 8, max_tier: 12, spawn_weight: 165 },
  { monster_key: "ice_king",      min_tier: 10, max_tier: 12, spawn_weight: 145 }
];

export function initBiomeSpawn(ctx) {
  const { supabase, MONSTER_TEMPLATES } = ctx;

  let biomes = [...FALLBACK_BIOMES];
  let rulesByBiome = new Map();
  const osmBiomeCache = new Map();
  const osmPending = new Set();

  function indexRules(ruleRows) {
    const map = new Map();
    for (const r of ruleRows || []) {
      if (!r || !r.biome_code || !r.monster_key) continue;
      if (r.enabled === false) continue;
      if (!map.has(r.biome_code)) map.set(r.biome_code, []);
      map.get(r.biome_code).push(r);
    }
    // ARCTIC & WINTER_ZONE에 3D 빙결 몬스터 5종(frostbear/ice_golem/ice_elemental/icy_dragon/ice_king) 항상 병합
    for (const bCode of ["ARCTIC", "WINTER_ZONE"]) {
      if (!map.has(bCode)) map.set(bCode, []);
      const list = map.get(bCode);
      const existing = new Set(list.map((x) => x.monster_key));
      for (const wr of WINTER_3D_RULES) {
        if (!existing.has(wr.monster_key)) {
          list.push({ ...wr, biome_code: bCode });
        }
      }
      // WINTER_ZONE에는 기본 설원 몹(서리 늑대·서리 정령 등)도 소량 혼합
      if (bCode === "WINTER_ZONE") {
        for (const extra of [
          { monster_key: "dire_wolf", min_tier: 1, max_tier: 12, spawn_weight: 90 },
          { monster_key: "frost_wisp", min_tier: 1, max_tier: 12, spawn_weight: 90 },
          { monster_key: "frost_giant", min_tier: 1, max_tier: 12, spawn_weight: 85 }
        ]) {
          if (!existing.has(extra.monster_key)) list.push({ ...extra, biome_code: bCode });
        }
      }
    }
    rulesByBiome = map;
  }
  indexRules(FALLBACK_RULES);

  // Restore local OSM biome cache (graveyard / forest / desert / volcano)
  try {
    const raw = JSON.parse(localStorage.getItem(OSM_BIOME_CACHE_KEY) || "{}");
    for (const [k, v] of Object.entries(raw)) osmBiomeCache.set(k, v);
  } catch (_) {}

  function saveOsmCache() {
    try {
      const obj = {};
      let cnt = 0;
      for (const [k, v] of osmBiomeCache.entries()) {
        obj[k] = v;
        if (++cnt >= 400) break;
      }
      localStorage.setItem(OSM_BIOME_CACHE_KEY, JSON.stringify(obj));
    } catch (_) {}
  }

  // Load live biome & spawn rules from Supabase DB
  async function loadFromDb() {
    if (!supabase) return;
    try {
      const [bRes, rRes] = await Promise.all([
        supabase.from("myworld_biomes").select("code, name_ko, osm_tags, geo_boxes, priority").order("priority", { ascending: false }),
        supabase.from("myworld_monster_spawn_rules").select("monster_key, biome_code, min_tier, max_tier, spawn_weight, exclusive, enabled").eq("enabled", true)
      ]);
      if (!bRes.error && Array.isArray(bRes.data) && bRes.data.length > 0) {
        biomes = bRes.data;
      }
      if (!rRes.error && Array.isArray(rRes.data) && rRes.data.length > 0) {
        indexRules(rRes.data);
      }
    } catch (_) {}
  }

  // Lightweight async OSM biome probe for graveyard / desert / volcano / forest
  async function probeOsmBiome(tileKey, bounds, onDetected) {
    if (!bounds || osmBiomeCache.has(tileKey) || osmPending.has(tileKey)) return;
    osmPending.add(tileKey);
    try {
      const bbox = `${bounds.south.toFixed(4)},${bounds.west.toFixed(4)},${bounds.north.toFixed(4)},${bounds.east.toFixed(4)}`;
      const q = `[out:json][timeout:6];(way["landuse"="cemetery"](${bbox});way["amenity"="grave_yard"](${bbox});node["natural"="volcano"](${bbox});way["natural"~"sand|desert"](${bbox});way["natural"="wood"](${bbox});way["landuse"="forest"](${bbox}););out tags 8;`;
      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(q)}`
      });
      if (res.ok) {
        const json = await res.json();
        const els = Array.isArray(json?.elements) ? json.elements : [];
        let found = "";
        for (const el of els) {
          const t = el.tags || {};
          if (t.landuse === "cemetery" || t.amenity === "grave_yard") { found = "GRAVEYARD"; break; }
          if (t.natural === "volcano") { found = "VOLCANIC"; break; }
          if (t.natural === "sand" || t.natural === "desert") { found = "DESERT"; }
          else if (!found && (t.natural === "wood" || t.landuse === "forest")) { found = "FOREST"; }
        }
        osmBiomeCache.set(tileKey, found);
        saveOsmCache();
        if (found && typeof onDetected === "function") onDetected(found);
      }
    } catch (_) {
    } finally {
      osmPending.delete(tileKey);
    }
  }

  function detectTileBiome(terr, onAsyncDetected = null) {
    if (!terr) return "URBAN";
    const tk = terr.tileKey;
    const lat = Number(terr.bounds?.centerLat ?? terr.castleLat ?? 0);
    const lng = Number(terr.bounds?.centerLng ?? terr.castleLng ?? 0);

    // 1) Cached OSM special biome (공동묘지 / 화산 / 사막 / 숲)
    const osmHit = osmBiomeCache.get(tk);
    if (osmHit === "GRAVEYARD" || osmHit === "VOLCANIC") return osmHit;

    // 2) 호수·강 수변 영지 → WATER_EDGE (개구리·두꺼비)
    if (terr.terrainType === "RIVER" || terr.terrainType === "LAKE") return "WATER_EDGE";

    // 3) DB geo_boxes 매칭 (아이슬란드·극지방 ARCTIC / 몽골 고비·사하라 DESERT 등)
    for (const b of biomes) {
      const boxes = Array.isArray(b.geo_boxes) ? b.geo_boxes : [];
      for (const bx of boxes) {
        if (lat >= Number(bx.s) && lat <= Number(bx.n) && lng >= Number(bx.w) && lng <= Number(bx.e)) {
          return b.code;
        }
      }
    }

    if (osmHit) return osmHit;

    // 4) 겨울이 있는 모든 중·고위도 지역(|lat| >= 33°: 한국·일본·유럽·북미·러시아·남반구 33°S 이하 등) → WINTER_ZONE!
    if (Number.isFinite(lat) && Math.abs(lat) >= WINTER_LATITUDE_MIN) {
      return "WINTER_ZONE";
    }

    // 5) Trigger async OSM check (non-blocking) for graveyard/volcano/desert/forest
    if (terr.bounds && !osmBiomeCache.has(tk)) {
      probeOsmBiome(tk, terr.bounds, onAsyncDetected);
    }

    if (terr.terrainType === "COASTAL") return "COASTAL";
    return "URBAN";
  }

  function getTierBaseline(tier) {
    const t = Math.min(12, Math.max(1, Math.round(Number(tier) || 1)));
    const list = Object.values(MONSTER_TEMPLATES || {}).filter((m) => m && Number(m.tier) === t && !m.isBoss && !m.coastalPirate);
    if (list.length) {
      const avg = (k) => Math.round(list.reduce((s, x) => s + (Number(x[k]) || 0), 0) / list.length);
      return { hp: avg("hp"), atk: avg("atk"), def: avg("def"), exp: avg("exp"), gold: avg("gold"), gp: avg("gp") };
    }
    return { hp: 5136, atk: 305, def: 80, exp: 155, gold: 100, gp: 14 };
  }

  function adaptTemplateToTier(tpl, targetTier) {
    const t = Math.min(12, Math.max(1, Math.round(Number(targetTier) || 1)));
    if (!tpl || Number(tpl.tier) === t) return tpl;
    const base = getTierBaseline(t);
    const cleanName = String(tpl.name || "").replace(/^T\d+\s+/, "");
    return {
      ...tpl,
      tier: t,
      name: `T${t} ${cleanName}`,
      hp: base.hp,
      atk: base.atk,
      def: base.def,
      exp: base.exp,
      gold: base.gold,
      gp: base.gp
    };
  }

  /**
   * 영지의 바이옴에 맞는 몬스터 선택 (75% 확률로 바이옴 전용 풀에서 가중치 추첨, 티어 자동 적응)
   * 반환: { tplKey, tpl, biomeCode } 또는 null (일반 풀 사용)
   */
  function pickForTerritory(terr, spawnTier, onAsyncDetected = null) {
    const biomeCode = detectTileBiome(terr, onAsyncDetected);
    if (biomeCode === "URBAN" || biomeCode === "COASTAL") return null;
    const pool = (rulesByBiome.get(biomeCode) || []).filter((r) => {
      const tpl = MONSTER_TEMPLATES?.[r.monster_key];
      return tpl && !tpl.seaOnly
        && spawnTier >= Number(r.min_tier || 1)
        && spawnTier <= Number(r.max_tier || 12);
    });
    if (!pool.length) return null;
    if (Math.random() > 0.78) return null; // 78% 바이옴 특화 몬스터 + 22% 일반 지역 다양성

    const totalW = pool.reduce((s, r) => s + Math.max(1, Number(r.spawn_weight || 100)), 0);
    let roll = Math.random() * totalW;
    let chosen = pool[0];
    for (const r of pool) {
      roll -= Math.max(1, Number(r.spawn_weight || 100));
      if (roll <= 0) { chosen = r; break; }
    }
    const rawTpl = MONSTER_TEMPLATES[chosen.monster_key];
    if (!rawTpl) return null;
    return {
      tplKey: chosen.monster_key,
      tpl: adaptTemplateToTier(rawTpl, Math.min(12, spawnTier + (Number(chosen.tier_bonus) || 0))),
      biomeCode
    };
  }

  loadFromDb();

  return {
    detectTileBiome,
    pickForTerritory,
    reloadRules: loadFromDb
  };
}
