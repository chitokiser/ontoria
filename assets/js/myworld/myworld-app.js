// 마이월드 (My World) — Main Application Orchestrator
// Google Maps (Leaflet) + Zoom 15 Territory Grid + Valkyrie + OpenMMO RPG + Defense & Economy
// 🎚️ 사운드 믹서는 다른 모듈보다 먼저 로드 (AudioContext 출력 버스 연결 · v0.534)
import { initSoundMixer, notifyMasterChanged as notifySoundMaster, toggleVolumePanel } from "./sound-mixer.js?v=0.540";
import { supabase, isConfigured } from "../supabase-init.js";
import { supabaseConfig } from "../supabase-config.js";
import { initRelayStadium } from "./relay-bet.js?v=0.525";
import { initWeatherFx } from "./weather-fx.js?v=0.540";
import { initColosseumNightclub } from "./nightclub.js?v=0.534";
import { initRoyalConvoy } from "./royal-convoy.js?v=0.511";
import { initAutoPlay } from "./auto-play.js?v=0.486";
import { initAmbientWater } from "./ambient-water.js?v=0.330";
import { initMap3dController } from "./map-3d-layer.js?v=0.422";
import { createBuildingCollider } from "./building-collision.js?v=0.415";
import { initCombatFx, fxDamageNumber, fxImpact, fxKnockback, fxLunge, fxPlayerHurt, fxSkillCast, fxKill, fxHitstop, fxSwordQi, fxBowArrow, fxMountedAttack, fxSkillHit, fxSlashMark, fxCastPose, fxCannonShot, CANNON_FLIGHT_MS } from "./combat-fx.js?v=0.482";
import { playCastleUpgradeCinematic, prefetchCastleUpgradeModels } from "./castle-upgrade-fx.js?v=0.485";
import { applyHudIcons, getHudIconSvg, getSkillIconMeta } from "./hud-icons.js?v=0.358";
import { initFrozenAbyss } from "./frozen-abyss.js?v=0.542";
import { initTradePlaza, getTradePlazaWarpPoint, TRADE_PLAZA } from "./trade-plaza.js?v=0.553";
import { initCityForms } from "./city-forms.js?v=0.554";
import { initTreasureIsle, isTreasureIsleLand, getTreasureIsleWarpPoint, getTreasureIsleLights, getTreasureIsleCaveLatLng, TREASURE_ISLE } from "./treasure-isle.js?v=0.540";
import { initPirateCasino } from "./pirate-casino.js?v=0.541";
import { initDragonLair } from "./dragon-lair.js?v=0.542";
import { initCastleWarehouse, ensureCastleWarehouse, getWarehouseCapacity, getWarehouseUsedSlots } from "./castle-warehouse.js?v=0.370";
import { initOceanVoyage, ensureOceanState, calcShipStats, getShipCondition, getShipStageMeta, getShipSpriteUrl, OCEAN_CONFIG } from "./ocean-voyage.js?v=0.508";
import { initOceanNav } from "./ocean-nav.js?v=0.502";
import { initOceanTradeAndParts, getShipPartBonuses } from "./ocean-trade-parts.js?v=0.507";
import { initMyIsland } from "./my-island.js?v=0.544";
import { startCornFarmFx, startFarmWindmillFx } from "./corn-farm-fx.js?v=0.551";
import { initOceanEvents } from "./ocean-events.js?v=0.502";
import { initOceanPvpAndToll } from "./ocean-pvp-toll.js?v=0.502";
import { initGlobalNotify } from "./global-notify.js?v=0.448";
import { initModel3dLayer } from "./model-3d-layer.js?v=0.553";
import { initBiomeSpawn } from "./biome-spawn.js?v=0.499";
import { initSteamTrainEvent } from "./steam-train.js?v=0.553";
import { initMainStationEvent } from "./main-station-event.js?v=0.534";
import { fetchTileDensity, stationCandidates, perpFromRailM } from "./station-foothold.js?v=0.532";
import { openOpenmmoCharCreate, renderCharacterPanelHTML, renderBagHTML, bindBag, getPlayerPortraitUrl, getMapFrameUrl, getRiderFrameUrl, getAvatarStyle, getDragonRiderUrl, getItemIconUrl } from "./openmmo-ui.js?v=16";
import {
  TILE_ZOOM,
  getTileLengthMeters,
  latLngToTile,
  tileToBounds,
  parseTileKey,
  getSurroundingTiles,
  distMeters,
  randomPointInTile,
  TERRAIN_META,
  getCachedOrDefaultTerrain,
  hasCachedTerrain,
  classifyTileTerrain,
  fetchTileWaterPaths,
  getCachedWaterPaths,
  findNearestWaterRoute,
  isPointInWater,
  isPointOnWaterSurface,
  findSafeLandPoint,
  setTileTerrainOverride,
  getWaterDepthAt,
  WATER_DEPTH,
  setWaterDataStore
} from "./tile-math.js?v=0.414";
import {
  VALKYRIE_CLASSES,
  ITEM_CATALOG,
  SKILLS,
  CLASS_SKILLS,
  getClassSkills,
  skillMpCost,
  SKILL_BASE_LEVEL,
  SKILL_MAX_LEVEL,
  getSkillLevel,
  getSkillLevelUpCost,
  getSkillPowerScale,
  HP_POTION_HEAL,
  MP_POTION_HEAL,
  expForLevel,
  migrateExpCurve,
  createNewCharacter,
  calcDerivedStats,
  getEquippedWeaponMeta,
  getItemEffectiveStats,
  gainExp,
  allocateStat,
  applyDeathPenalty,
  getSellPriceGp,
  sellInventoryItem,
  getEnchantInfo,
  attemptEnchant,
  equipItem,
  unequipItem,
  isEquipped,
  normalizeEquipment
} from "./rpg-system.js?v=0.415";
import {
  ASSETS,
  MONSTER_TEMPLATES,
  TIER_MONSTERS,
  getPlayerLevelMonsterTier,
  getCastleLevelMonsterTier,
  pickFieldMonsterKey,
  STRUCTURE_SPECS,
  MAX_TOWERS_PER_TILE,
  MAX_MINERS_PER_MINE,
  MINER_HIRE_COST_GP,
  MAX_GUARD_LEVEL,
  MAX_SHIPS_PER_HARBOR,
  TRADE_SHIP_COST_GP,
  FISHING_BOAT_COST_GP,
  MAX_CASTLE_LEVEL,
  getLevelBuildingImage,
  getLevelBuildingScale,
  getCastleUpgradeCostGp,
  upgradeCastleOnTile,
  buildBoatAtHarbor,
  isAllyCombatUnit,
  isUpgradeableCombatStructure,
  getCombatStructureStats,
  upgradeCombatStructureById,
  repairCombatStructureById,
  getGuardStats,
  getGuardFrameUrl,
  upgradeGuardById,
  rollMineReserveGp,
  calcMineRates,
  hireMinerOnMine,
  deleteStructureById,
  rollMonsterDrop,
  BOSS_RAID_DROP_GEAR,
  LORD_RAID_BOSS_SPECS,
  RARE_MERCHANT_STONE_PRICES,
  calcTreePoolRangeGp,
  getTreeEvolution,
  getTreeHarvestValueGp,
  harvestMoneyTreeById,
  TREE_MAX_GROWTH_GP,
  getHarborEvolution,
  getSpriteFrameUrl,
  getMinerFrameUrl,
  getNextAiTier,
  canMoveToTile,
  AI_CASTLE_HP_BY_TIER,
  getAiDifficultyScale,
  createTerritoryData,
  seedAiCastleDefenses,
  applyConquest,
  MAX_TERRITORIES_PER_USER,
  getOwnedTerritoryCount,
  isTerritoryLimitReached,
  buildStructureOnTile,
  isSeaAdjacentTerritory,
  calcIncomePerMinute,
  seedRivalTerritory,
  CATHEDRAL_DONATE_GOLD,
  CATHEDRAL_TAX_RATE,
  CATHEDRAL_BLESS_DURATION_MS,
  CATHEDRAL_BLESS_MULT
} from "./territory-engine.js?v=0.551";

const SAVE_KEY = "onetoria_myworld_v2";

// ============================================================
// Web Audio Combat & UI SFX
// ============================================================
let audioCtx = null;
let soundOn = localStorage.getItem("onetoria_myworld_sound") !== "off";

function playTone(freq, dur = 0.08, type = "sine", vol = 0.12, delay = 0, slideTo = null) {
  if (!soundOn) return;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  const t = audioCtx.currentTime + delay;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(28, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function playNoiseBurst(dur = 0.09, filterFreq = 2200, q = 1.2, vol = 0.14, delay = 0, filterType = "bandpass") {
  if (!soundOn) return;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  const sr = audioCtx.sampleRate;
  const frames = Math.max(64, Math.floor(sr * dur));
  const buf = audioCtx.createBuffer(1, frames, sr);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const flt = audioCtx.createBiquadFilter();
  flt.type = filterType;
  flt.frequency.setValueAtTime(filterFreq, audioCtx.currentTime + delay);
  flt.Q.setValueAtTime(q, audioCtx.currentTime + delay);
  const g = audioCtx.createGain();
  const t = audioCtx.currentTime + delay;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(flt);
  flt.connect(g);
  g.connect(audioCtx.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

let _lastKiaiAt = 0;
const SFX = {
  // 묵직하고 시원한 검격 + 검기 가르는 바람음 + 강철 울림
  slash:     () => {
    playTone(138, 0.12, "sine",     0.24, 0.00, 38);
    playTone(280, 0.10, "triangle", 0.18, 0.008, 72);
    playNoiseBurst(0.13, 2900, 1.0, 0.20, 0.00, "bandpass");
    playNoiseBurst(0.08, 4600, 1.4, 0.12, 0.015, "highpass");
    playTone(1080, 0.08, "sawtooth", 0.10, 0.015, 310);
  },
  // 🏹 활 시위 튕김 + 화살 가르는 피융음 + 착탄 꽂힘음
  arrow:     () => {
    playTone(210, 0.06, "triangle", 0.15, 0.00, 120);          // 시위 튕김
    playNoiseBurst(0.09, 3600, 1.8, 0.15, 0.01, "bandpass");   // 화살 풍절음
    playTone(1380, 0.11, "sine",    0.11, 0.015, 420);         // 피융~ 하강음
    playTone(160, 0.07, "sine",     0.14, 0.10, 58);           // 착탄 타격음
  },
  // 🗣️ 전투 기합소리 ("하압!" / "이야압!") — 포만트 필터 합성 (연타 과다 방지 900ms 쿨타임)
  kiai:      (strong = false) => {
    const now = Date.now();
    if (!strong && now - _lastKiaiAt < 900) return;
    if (strong && now - _lastKiaiAt < 450) return;
    _lastKiaiAt = now;
    try {
      const ctx = ensureAudio();
      if (!ctx) return;
      const t = ctx.currentTime;
      const dur = strong ? 0.24 : 0.16;
      const osc = ctx.createOscillator();
      const f1 = ctx.createBiquadFilter();
      const f2 = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      const basePitch = (strong ? 235 : 205) + (Math.random() - 0.5) * 28;
      osc.frequency.setValueAtTime(basePitch * 1.18, t);
      osc.frequency.exponentialRampToValueAtTime(basePitch * 0.72, t + dur);
      f1.type = "bandpass"; f1.frequency.setValueAtTime(760, t); f1.frequency.linearRampToValueAtTime(520, t + dur); f1.Q.value = 3.2;
      f2.type = "bandpass"; f2.frequency.setValueAtTime(1520, t); f2.frequency.linearRampToValueAtTime(1080, t + dur); f2.Q.value = 4.0;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(strong ? 0.17 : 0.11, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(f1); f1.connect(gain);
      osc.connect(f2); f2.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + dur + 0.02);
      // 호흡 파열음
      playNoiseBurst(0.09, 1800, 1.4, strong ? 0.11 : 0.07, 0.0, "bandpass");
    } catch (_) {}
  },
  // ⚡ 정령탄 터지는 시원하고 짜릿한 폭발음 (서브펀치 + 크리스탈 파열 노이즈 + 상승 스파크 차임)
  soulshot:  () => {
    playTone(185,  0.14, "sine",     0.26, 0.00, 48);
    playNoiseBurst(0.14, 3800, 0.9,  0.24, 0.00, "highpass");
    playNoiseBurst(0.18, 1600, 1.2,  0.20, 0.01, "bandpass");
    playTone(620,  0.11, "sawtooth", 0.14, 0.00, 2400);
    playTone(1568, 0.18, "triangle", 0.16, 0.02, 2637);
    playTone(2349, 0.20, "sine",     0.13, 0.045, 3520);
    playTone(3136, 0.16, "sine",     0.10, 0.075, 4186);
  },
  // 초강력 묵직·시원한 치명타!
  crit:      () => {
    playTone(112, 0.16, "sine",     0.26, 0.00, 32);
    playTone(320, 0.12, "sawtooth", 0.18, 0.01, 68);
    playNoiseBurst(0.14, 3200, 1.0, 0.20, 0.00, "bandpass");
    playTone(1380, 0.11, "triangle", 0.14, 0.02, 520);
  },
  // 피격 시 비명 + 둔탁한 피격음
  hurt:      () => {
    playTone(125, 0.10, "sine",     0.18, 0.00, 48);
    playTone(720, 0.15, "sawtooth", 0.13, 0.01, 410);
    playTone(1180, 0.13, "triangle", 0.10, 0.02, 690);
    playNoiseBurst(0.08, 1500, 2.2, 0.09, 0.01, "bandpass");
  },
  // 금광 클릭 채굴 사운드 (곡괭이 금속 깡! 깡! + 암석 부서짐)
  mine:      () => {
    playTone(2150, 0.09, "triangle", 0.14, 0.00, 1680);
    playTone(3240, 0.07, "sine",     0.10, 0.00, 2600);
    playNoiseBurst(0.09, 1400, 1.5, 0.11, 0.02, "bandpass");
    playTone(2320, 0.10, "triangle", 0.14, 0.14, 1790);
    playTone(3480, 0.08, "sine",     0.10, 0.14, 2740);
    playNoiseBurst(0.11, 1200, 1.3, 0.12, 0.16, "bandpass");
  },
  lightning: () => { playTone(1150, 0.07, "sawtooth", 0.15, 0, 220); playTone(180, 0.16, "square", 0.14, 0.04, 48); },
  ice:       () => { playTone(1320, 0.12, "sine", 0.13, 0, 880); playTone(1760, 0.14, "triangle", 0.1, 0.05, 1100); },
  fire:      () => { playTone(220, 0.22, "sawtooth", 0.17, 0, 62); playTone(380, 0.16, "triangle", 0.12, 0.04, 110); },
  meteor:    () => { playTone(160, 0.34, "sawtooth", 0.2, 0, 36); playTone(95, 0.4, "square", 0.16, 0.05, 28); },
  tower:     () => { playTone(860, 0.04, "square", 0.09, 0, 520); },
  cannon:    () => { playTone(95, 0.35, "sine", 0.24, 0, 30); playTone(150, 0.2, "sawtooth", 0.14, 0, 42); },
  // 🏰 캐슬 업그레이드 시네마틱 (v0.485)
  castleStart: () => {
    playTone(196, 0.5, "triangle", 0.12, 0.00, 196);
    playTone(294, 0.5, "triangle", 0.10, 0.10, 294);
    playTone(392, 0.7, "triangle", 0.11, 0.20, 392);
  },
  // 옛 성이 무너져 가라앉는 땅울림
  castleRumble: () => {
    playNoiseBurst(1.2, 160, 0.7, 0.32, 0.00, "lowpass");
    playTone(48, 1.1, "sine", 0.30, 0.00, 30);
    playNoiseBurst(0.5, 900, 0.8, 0.12, 0.10, "bandpass");
    playNoiseBurst(0.35, 600, 1.0, 0.10, 0.45, "bandpass");
  },
  // 새 성 건설: 망치질 깡·깡 + 돌 쌓는 둔탁음 + 상승 화음
  castleBuild: () => {
    for (let i = 0; i < 9; i++) {
      const d = i * 0.21;
      playTone(1650 + (i % 3) * 140, 0.07, "triangle", 0.10, d, 1250);
      playNoiseBurst(0.06, 2400, 1.6, 0.07, d, "bandpass");
      if (i % 2 === 0) playTone(120, 0.12, "sine", 0.14, d + 0.03, 70);
    }
    [262, 330, 392, 523].forEach((f, i) => playTone(f, 0.5, "sine", 0.05, 0.4 + i * 0.4, f * 1.01));
  },
  // 완공: 축포 쾅 + 황금 팡파르
  castleComplete: () => {
    playTone(70, 0.6, "sine", 0.30, 0.00, 32);
    playNoiseBurst(0.5, 400, 0.7, 0.22, 0.00, "lowpass");
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.55, "triangle", 0.13, 0.08 + i * 0.09));
    [1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => playTone(f, 0.7, "sine", 0.07, 0.48 + i * 0.07));
    [0.55, 0.8, 1.05, 1.3].forEach((d, i) => {
      playNoiseBurst(0.25, 3000, 0.8, 0.10, d, "highpass");
      playTone(1500 + i * 260, 0.25, "sine", 0.06, d + 0.02, 2600);
    });
  },
  // 💣 범선 대포 발사 (v0.482): 포구 파열음 + 초저역 붐 + 폭연 럼블 + 원거리 메아리 + 포탄 비행 휘파람
  cannonFire: (o = {}) => {
    const v = o.hostile ? 0.6 : 1;
    playNoiseBurst(0.05, 5200, 0.7, 0.26 * v, 0.000, "highpass");
    playTone(70, 0.55, "sine", 0.34 * v, 0.000, 26);
    playTone(130, 0.28, "triangle", 0.20 * v, 0.004, 44);
    playNoiseBurst(0.55, 380, 0.7, 0.30 * v, 0.010, "lowpass");
    playNoiseBurst(0.9, 220, 0.6, 0.12 * v, 0.16, "lowpass");
    playTone(920, 0.38, "sine", 0.035 * v, 0.06, 420);
  },
  // 💦 포탄 착탄: 물기둥 '촤악' + 물보라 + 둔탁한 쿵 (치명타는 폭발음 추가)
  cannonHit: (o = {}) => {
    const v = o.hostile ? 1 : 0.85;
    playNoiseBurst(0.42, 900, 0.9, 0.22 * v, 0.000, "bandpass");
    playNoiseBurst(0.6, 2600, 0.6, 0.08 * v, 0.050, "highpass");
    playTone(95, 0.3, "sine", 0.22 * v, 0.000, 38);
    if (o.crit) {
      playNoiseBurst(0.5, 300, 0.8, 0.26, 0.000, "lowpass");
      playTone(60, 0.45, "sine", 0.24, 0.020, 28);
    }
  },
  kill:      () => { [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.1, "triangle", 0.12, i * 0.05)); },
  conquer:   () => { [392, 523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.16, "triangle", 0.15, i * 0.08)); },
  enchantOk: () => {
    // 화려한 황금 팡파르 아르페지오 + 하이 스파클 + 폭죽 발사/터짐 사운드!
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => {
      playTone(f, 0.22, "triangle", 0.14, i * 0.055);
      playTone(f * 1.5, 0.14, "sine", 0.06, i * 0.055 + 0.02);
    });
    // 폭죽 휘파람 상승음 + 3연발 폭죽 터짐 팡! 팡! 팡!
    playTone(420, 0.18, "sine", 0.08, 0.18, 1680);
    [0.36, 0.58, 0.82].forEach((delay, idx) => {
      playTone(180 - idx * 20, 0.16, "sawtooth", 0.13, delay, 55);
      playTone(1480 + idx * 220, 0.18, "sine", 0.09, delay + 0.03, 2400);
      playTone(1960 + idx * 180, 0.15, "triangle", 0.07, delay + 0.06, 2800);
    });
  },
  enchantNo: () => { playTone(220, 0.18, "sawtooth", 0.13, 0, 95); },
  coin:      () => { playTone(980, 0.06, "sine", 0.1, 0, 1480); },
  buy:       () => { playTone(880, 0.06, "sine", 0.12, 0, 1320); playTone(1320, 0.09, "triangle", 0.12, 0.06, 1760); },
  build:     () => { playTone(190, 0.08, "square", 0.14, 0, 110); playTone(260, 0.1, "triangle", 0.14, 0.09, 390); },
  error:     () => { playTone(240, 0.1, "sawtooth", 0.14, 0, 140); playTone(150, 0.14, "sawtooth", 0.14, 0.09, 95); },
  click:     () => { playTone(680, 0.03, "sine", 0.06, 0, 820); },
  mount:     () => { [330, 440, 587].forEach((f, i) => playTone(f, 0.07, "triangle", 0.11, i * 0.045)); },
  ship:      () => { playTone(185, 0.28, "sawtooth", 0.12, 0, 165); playTone(220, 0.22, "triangle", 0.1, 0.06, 200); },
  flag:      () => { [523, 659, 784].forEach((f, i) => playTone(f, 0.1, "triangle", 0.12, i * 0.06)); },
  death:     () => {
    // 비명(고음→저음 슬라이드 + 포먼트 떨림) + 바닥에 묵직하게 쓰러지는 소리
    playTone(1080, 0.42, "sawtooth", 0.18, 0.00, 320);
    playTone(860,  0.38, "triangle", 0.15, 0.04, 240);
    playTone(580,  0.34, "sine",     0.14, 0.16, 150);
    playNoiseBurst(0.22, 1800, 2.0, 0.12, 0.02, "bandpass");
    playTone(95,   0.26, "sine",     0.24, 0.36, 36);
    playNoiseBurst(0.18, 420,  0.8, 0.18, 0.36, "lowpass");
  },
  alarm:     () => { [740, 520, 740, 520, 880].forEach((f, i) => playTone(f, 0.14, "sawtooth", 0.16, i * 0.12)); },
  drop:      () => { [784, 1046, 1318, 1568].forEach((f, i) => playTone(f, 0.09, "sine", 0.12, i * 0.045)); },
  heal:      () => { playTone(440, 0.1, "sine", 0.11, 0, 660); playTone(660, 0.12, "sine", 0.11, 0.07, 880); }
};

export function initMyWorld() {
  const $ = (id) => document.getElementById(id);
  applyHudIcons();

  // ============================================================
  // ⛔ 웹 진입 즉시 이중 접속(중복 탭/창) 원천 차단 (v0.145)
  // ============================================================
  const TAB_LOCK_KEY = "onetoria_myworld_tab_lock_v1";
  const MY_TAB_ID = `mwtab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let dupSessionBlocked = false;
  let tabHeartbeatTimer = null;
  let dupChannel = null;

  function activateDuplicateBlock(reasonMsg) {
    if (dupSessionBlocked) return;
    dupSessionBlocked = true;
    clearInterval(tabHeartbeatTimer);
    tabHeartbeatTimer = null;
    try {
      const lock = JSON.parse(localStorage.getItem(TAB_LOCK_KEY) || "null");
      if (lock && lock.tabId === MY_TAB_ID) localStorage.removeItem(TAB_LOCK_KEY);
    } catch (_) {}
    $("gpsGateModal")?.classList.remove("open");
    if (reasonMsg && $("dupSessionMsg")) $("dupSessionMsg").innerHTML = reasonMsg;
    $("dupSessionModal")?.classList.add("open");
  }

  function writeTabLock(uid = null) {
    if (dupSessionBlocked) return;
    try {
      localStorage.setItem(TAB_LOCK_KEY, JSON.stringify({
        tabId: MY_TAB_ID,
        userId: uid || "guest",
        at: Date.now()
      }));
    } catch (_) {}
  }

  function releaseTabLock() {
    try {
      const lock = JSON.parse(localStorage.getItem(TAB_LOCK_KEY) || "null");
      if (lock && lock.tabId === MY_TAB_ID) localStorage.removeItem(TAB_LOCK_KEY);
    } catch (_) {}
    if (!dupSessionBlocked && typeof state !== "undefined" && state.authenticated && state.accessToken && supabaseConfig?.url && supabaseConfig?.anonKey) {
      try {
        fetch(`${supabaseConfig.url}/rest/v1/rpc/myworld_release_session`, {
          method: "POST",
          keepalive: true,
          headers: {
            "Content-Type": "application/json",
            "apikey": supabaseConfig.anonKey,
            "Authorization": `Bearer ${state.accessToken}`
          },
          body: JSON.stringify({ p_session_token: MY_TAB_ID })
        }).catch(() => {});
      } catch (_) {}
    }
  }

  $("dupRetryBtn")?.addEventListener("click", () => location.reload());
  $("dupForceTakeoverBtn")?.addEventListener("click", async () => {
    try {
      localStorage.removeItem(TAB_LOCK_KEY);
      try { sessionStorage.setItem("mw_force_claim", "1"); } catch (_) {}
      if (dupChannel) dupChannel.postMessage({ type: "FORCE_KICK", tabId: MY_TAB_ID });
      if (supabase) {
        const devLbl = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "모바일" : "PC 웹";
        await supabase.rpc("myworld_claim_session", {
          p_session_token: MY_TAB_ID,
          p_device_label: devLbl,
          p_force: true
        });
      }
    } catch (_) {}
    location.reload();
  });

  // 1) localStorage 활성 하트비트(5.5초 이내) 즉시 검사
  try {
    const existingLock = JSON.parse(localStorage.getItem(TAB_LOCK_KEY) || "null");
    if (existingLock && existingLock.tabId && existingLock.tabId !== MY_TAB_ID && (Date.now() - Number(existingLock.at || 0)) < 5500) {
      activateDuplicateBlock(
        "이미 이 브라우저의 다른 탭(창)에서 마이월드에 접속 중입니다.<br><br>" +
        "동일 브라우저/계정의 이중 접속은 웹 진입 단계에서 즉시 차단됩니다.<br>" +
        "기존 창을 닫은 뒤 아래 <strong>다시 접속</strong> 버튼을 눌러주세요."
      );
      return;
    }
  } catch (_) {}

  // 2) BroadcastChannel 실시간 이중 탭 감지 (동시 클릭/신규 탭 즉시 차단)
  if (typeof BroadcastChannel !== "undefined") {
    try {
      dupChannel = new BroadcastChannel("onetoria_myworld_single_tab_v1");
      dupChannel.onmessage = (ev) => {
        const msg = ev?.data;
        if (!msg || msg.tabId === MY_TAB_ID) return;
        if (msg.type === "PING" && !dupSessionBlocked) {
          dupChannel.postMessage({ type: "PONG", tabId: MY_TAB_ID });
        } else if (msg.type === "PONG") {
          activateDuplicateBlock(
            "이미 이 브라우저의 다른 탭(창)에서 마이월드가 실행 중입니다.<br><br>" +
            "이중 접속은 허용되지 않습니다. 기존 창을 닫은 뒤 다시 접속해 주세요."
          );
        } else if (msg.type === "FORCE_KICK") {
          activateDuplicateBlock(
            "다른 창에서 기존 접속을 강제 종료하고 새로 접속했습니다.<br><br>" +
            "데이터 보호를 위해 이 창은 자동 종료되었습니다."
          );
        }
      };
      dupChannel.postMessage({ type: "PING", tabId: MY_TAB_ID });
    } catch (_) {}
  }

  // 3) 락 점유 & 2초 하트비트 + 창 닫힐 때 즉시 해제
  writeTabLock();
  tabHeartbeatTimer = setInterval(() => {
    if (dupSessionBlocked) return;
    try {
      const cur = JSON.parse(localStorage.getItem(TAB_LOCK_KEY) || "null");
      if (cur && cur.tabId && cur.tabId !== MY_TAB_ID && (Date.now() - Number(cur.at || 0)) < 5500) {
        activateDuplicateBlock("다른 탭에서 마이월드 접속이 감지되어 현재 탭이 보호 잠금되었습니다.");
        return;
      }
    } catch (_) {}
    writeTabLock(typeof state !== "undefined" ? state.userId : null);
  }, 2000);
  window.addEventListener("beforeunload", releaseTabLock);
  window.addEventListener("pagehide", releaseTabLock);

  // Default starting coordinates (Seoul City Hall dry inland area; overridden by real GPS immediately)
  let initLat = 37.5663;
  let initLng = 126.9779;

  const map = L.map("realMap", {
    zoomControl: false,
    attributionControl: false,
    minZoom: 13,
    maxZoom: 19
  }).setView([initLat, initLng], 15);
  initCombatFx(map); // ⚔️ 전투 연출 레이어 (v0.152)
  // 🔍 지도 줌 연동 오브젝트 비례 축소/확대 (v0.317)
  const updateMapZoomScale = () => {
    const z = map.getZoom();
    const s = z <= 15
      ? Math.max(0.32, Math.pow(2, (z - 15) * 0.85))
      : Math.min(1.55, 1 + (z - 15) * 0.18);
    const el = map.getContainer?.();
    if (el) el.style.setProperty("--wm-zoom-scale", s.toFixed(3));
    // v0.514: 건물·시설·랜드마크는 지도와 완전 동기화 (줌 17에서 원래 크기, 한 단계마다 2배)
    const ms = Math.max(0.0625, Math.min(4, Math.pow(2, z - 17)));
    if (el) {
      el.style.setProperty("--wm-map-scale", ms.toFixed(4));
      // v0.542: 성 이름표·HP바·배지는 확대해도 화면 기준 0.85~1.15배로 고정 (축소 때는 건물과 같이 작아짐)
      el.style.setProperty("--wm-zsync-ui", (Math.min(1, Math.max(0.85, Math.min(1.15, s)) / ms)).toFixed(4));
      el.classList.toggle("wm-zs-far", ms < 0.36); // 너무 작아지면 건물 이름표 숨김
    }
  };
  map.on("zoom", updateMapZoomScale);
  map.on("zoomend", () => {
    updateMapZoomScale();
    if (state.structures?.some((s) => s.type === "CORN_FARM" || s.type === "WINDMILL")) renderAllStructures();
  });
  updateMapZoomScale();
  // v0.176: 지도를 옮기거나 확대/축소하면 화면 안 다른 유저 시설 표시를 갱신
  let structViewTimer = null;
  map.on("moveend zoomend", () => {
    clearTimeout(structViewTimer);
    structViewTimer = setTimeout(() => { try { if (state.player?.created) renderAllStructures(); } catch (_) {} }, 250);
  });

  const mapLayers = {
    street:  L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", { subdomains: "0123", maxZoom: 20 }),
    sat:     L.tileLayer("https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", { subdomains: "0123", maxZoom: 20 }),
    terrain: L.tileLayer("https://mt{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}", { subdomains: "0123", maxZoom: 20 })
  };
  let currentLayerKey = "street";
  let map3dCtrl = null;
  mapLayers.street.addTo(map);

  // 🏢 3D 건물 충돌 (v0.347): 3D 게임 맵에 높이로 그려진 실제 건물 = 벽.
  //   시설·돈나무 배치 차단, 내 캐릭터·몬스터는 건물을 가로지르거나 건물 위에 설 수 없음.
  //   기본 구글맵(3D 끔)일 때는 건물 데이터가 없으므로 아무것도 막지 않음.
  const bldg = createBuildingCollider({
    getGlMap: () => map3dCtrl?.getGlMap?.() || null,
    isActive: () => Boolean(map3dCtrl?.isActive?.()),
    getFocus: () => state?.pos || null
  });
  const playerSteerMemo = {};
  try { window.__bldg = bldg; } catch (_) {}
  // 🏙️ 도시형 영지(실제 건물 = 본진·방어탑) / 개척형 영지 판정 · 시설 공터 표시 (v0.554 · 화면 표시만)
  var cityFormsApi = null;
  try {
    cityFormsApi = initCityForms({
      map, L,
      onTileReady: () => {
        try { Object.keys(state.territories).forEach((k) => { if (tileLayers.has(k)) renderTerritoryTile(k); }); } catch (e) { console.warn("[city-forms] territory refresh", e); }
        try { renderAllStructures(); } catch (e) { console.warn("[city-forms] structure refresh", e); }
      }
    });
    window.__cityForms = cityFormsApi;
  } catch (e) { console.warn("[city-forms] init failed", e); }

  // 수로 데이터 공유 캐시 (Supabase myworld_tile_water) — Overpass 의존 감소 · 적용자: Claude (v0.141)
  if (isConfigured && supabase) {
    let waterStoreOff = false;
    setWaterDataStore({
      getMany: async (keys) => {
        if (waterStoreOff) return [];
        const { data, error } = await supabase.rpc("myworld_tile_water_get", { p_keys: keys });
        if (error) {
          if (error.code === "PGRST202" || error.code === "42883") waterStoreOff = true; // SQL 미배포
          throw error;
        }
        return data || [];
      },
      put: async (key, patch) => {
        if (waterStoreOff || !state.authenticated) return;
        const { error } = await supabase.rpc("myworld_tile_water_put", {
          p_key: key,
          p_terrain: patch.terrain ?? null,
          p_paths: patch.paths ?? null
        });
        if (error && (error.code === "PGRST202" || error.code === "42883")) waterStoreOff = true;
      }
    });
  }

  // Runtime state
  const ADMIN_EMAILS = ["daguri75@gmail.com"];
  const state = {
    authenticated: false,
    isAdmin: false,
    userId: "local_player",
    gpBalance: 0, // 마이월드 인게임 화폐 = 골드(최초 접속 0 골드 · 게임 종료 후 마이페이지에서 GP로 환전)
    globalTreeCount: 12,
    globalTreePoolPerTree: 0,
    globalHarborPoolGp: 0,
    player: null,
    pos: { lat: initLat, lng: initLng, targetLat: null, targetLng: null, anim: "idle", animUntil: 0, flip: false },
    gps: { lat: initLat, lng: initLng, tileKey: latLngToTile(initLat, initLng, TILE_ZOOM).key, active: false },
    territories: {}, // tileKey -> TerritoryData
    structures: [],  // Array of structures across territories
    monsters: [],    // Active field monsters
    otherPlayers: [], // 실시간 접속 중인 다른 유저 목록 (PvP 직접 공격 대상)
    combatHistory: [], // 실시간 전투 히스토리 (피격/공격/처치/PvP 로그)
    processedCombatLogIds: new Set(),
    missionState: null, // 초보자 6단계 가이드 + 일일 미션 진행/수령 상태
    skillCooldowns: {},
    selectedTileKey: null,
    activeRpgTab: "stats",
    placementMode: null,
    pendingTarget: null,
    activeSiegeTileKey: null,
    pendingGpDelta: 0,
    lastGpFlushAt: Date.now(),
    gpSessionId: `mw_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    gpJournal: [],
    accessToken: null,
    lastHorseUpkeepAt: Date.now(),
    horseDistAccM: 0,
    inCombatUntil: 0,
    lastRegenAt: Date.now(),
    lastIncomeTick: Date.now(),
    myGuild: null,
    guildMembers: [],
    guildAllyIds: new Set(),
    guildAlerts: [],
    guildParcels: [],
    guildAllList: []
  };

  if (typeof BroadcastChannel === "function") {
    const goldDemoChannel = new BroadcastChannel("onetoria_gold_demo_magicstone");
    goldDemoChannel.addEventListener("message", (event) => {
      const message = event.data;
      // v0.525: 금 모의투자 충전이 골드로 바뀜 → 다른 탭에서 서버 골드가 차감되면 내 골드 표시를 맞춤 (아직 서버에 안 올린 변동분은 유지)
      if (message?.type === "gold-debited" && state.authenticated && message.userId === state.userId &&
          Number.isSafeInteger(message.goldBalance) && message.goldBalance >= 0) {
        state.gpBalance = message.goldBalance + Math.round(Number(state.pendingGpDelta || 0));
        saveLocal();
        updateHUD();
        return;
      }
      if (message?.type !== "magicstone-debited" || !state.authenticated ||
          message.userId !== state.userId || !state.player ||
          !Number.isSafeInteger(message.stoneBalance) || message.stoneBalance < 0) return;
      state.player.consumables = { ...(state.player.consumables || {}), magicStone: message.stoneBalance };
      if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
      cloudSaveTimer = null;
      saveLocal();
      updateHUD();
      renderRpgModalBody();
    });
  }

  function isGuildAllyOwner(ownerId) {
    return Boolean(ownerId && ownerId !== state.userId && state.guildAllyIds && state.guildAllyIds.has(ownerId));
  }

  /**
   * 골드 획득 공통 헬퍼: 로컬 잔액 즉시 반영 + DB 반영은 pendingGpDelta에 버퍼링
   */
  // ============================================================
  // Crash-Proof 골드 Settlement Journal (입장·퇴장·강제종료 100% 정확 정산)
  // ============================================================
  const GP_JOURNAL_KEY = "onetoria_myworld_gp_journal_v1";
  let gpFlushInFlight = false;

  function loadGpJournalFromStorage() {
    try {
      const arr = JSON.parse(localStorage.getItem(GP_JOURNAL_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveGpJournalToStorage() {
    try {
      localStorage.setItem(GP_JOURNAL_KEY, JSON.stringify(state.gpJournal || []));
    } catch (_) {}
  }

  state.gpJournal = loadGpJournalFromStorage();

  function recordGpTx(delta, reason = "myworld_tx", memo = "") {
    const val = Math.trunc(Number(delta || 0));
    if (!Number.isFinite(val) || val === 0) return;
    state.pendingGpDelta += val;
    state.gpJournal.push({
      tx_id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      user_id: state.userId || "local_player",
      session_id: state.gpSessionId,
      delta: val,
      reason: String(reason || "myworld_tx").slice(0, 48),
      memo: String(memo || reason || "myworld_tx").slice(0, 120),
      at: Date.now()
    });
    saveGpJournalToStorage();
  }

  function creditGp(amount, reason = "myworld_earn", memo = "") {
    const val = Number(amount || 0);
    if (val <= 0) return;
    state.gpBalance += val;
    recordGpTx(Math.round(val), reason, memo || reason);
  }

  function queueGpDelta(delta, reason = "myworld_spend", memo = "") {
    const val = Math.round(Number(delta || 0));
    if (!Number.isFinite(val) || val === 0) return;
    recordGpTx(val, reason, memo || reason);
  }

  function getMyPendingJournalEntries() {
    return (state.gpJournal || []).filter(
      (e) => e && e.tx_id && e.delta !== 0 && (!e.user_id || e.user_id === "local_player" || e.user_id === state.userId)
    );
  }

  /**
   * 마이월드 인게임 골드(myworld_players.gold_balance) 동기화
   * - 게임 중에는 economy_accounts.gp_balance를 직접 건드리지 않으며,
   * - 게임 종료 후 마이페이지에서 마이월드 골드 ↔ ONETORIA 골드를 정확히 환전합니다!
   */
  async function flushGpDeltaToDb(force = false, closeSession = false) {
    if (dupSessionBlocked || !state.authenticated || !supabase) return;
    if (gpFlushInFlight && !force) return;
    const now = Date.now();
    const myEntries = getMyPendingJournalEntries();
    if (myEntries.length === 0 && !force && !closeSession) return;
    if (!force && !closeSession && now - state.lastGpFlushAt < 15000) return;

    gpFlushInFlight = true;
    state.lastGpFlushAt = now;
    const curGold = Math.max(0, Math.floor(Number(state.gpBalance || 0)));
    try {
      const { data, error } = await supabase.rpc("myworld_save_gold_balance", {
        p_gold_balance: curGold
      });
      if (!error && data?.ok) {
        state.gpJournal = [];
        state.pendingGpDelta = 0;
        saveGpJournalToStorage();
      }
    } catch (_) {
    } finally {
      gpFlushInFlight = false;
    }
  }

  /**
   * 정산 없이 바로 탭 닫기 / 모바일 백그라운드 전환 시 골드 잔액 끝까지 저장 (keepalive fetch)
   */
  function keepaliveFlushGpExit(closeSession = true) {
    if (dupSessionBlocked || !state.authenticated || !state.accessToken || !supabaseConfig?.url || !supabaseConfig?.anonKey) return;
    const curGold = Math.max(0, Math.floor(Number(state.gpBalance || 0)));
    try {
      fetch(`${supabaseConfig.url}/rest/v1/rpc/myworld_save_gold_balance`, {
        method: "POST",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          "apikey": supabaseConfig.anonKey,
          "Authorization": `Bearer ${state.accessToken}`
        },
        body: JSON.stringify({ p_gold_balance: curGold })
      }).catch(() => {});
    } catch (_) {}
  }

  // Leaflet layer registries
  const tileLayers = new Map();       // tileKey -> { rect, castleMarker, islandLayers }
  let empireBorderLines = [];         // 전체 점령지 외곽 통합 국경선 (L.polyline[])
  const structMarkers = new Map();    // structId -> { marker, extraMarker, lastShotAt, angle, minerState, shipState }
  const monsterMarkers = new Map();   // monsterId -> L.Marker
  const otherPlayerMarkers = new Map(); // otherUserId -> L.Marker
  let playerMarker = null;
  let animTick = 0;

  // ============================================================
  // Persistence (LocalStorage + Cloud Single-Character Sync)
  // ============================================================
  let cloudSaveTimer = null;
  function scheduleCloudPlayerSave() {
    if (!state.authenticated || !supabase || !state.player?.created) return;
    if (cloudSaveTimer) return;
    cloudSaveTimer = setTimeout(() => {
      cloudSaveTimer = null;
      syncProfileToSupabase();
    }, 2200);
  }

  // v0.356: 레벨업 곡선 변경(350×Lv^1.45 → 35×Lv^2.7)에 맞춰 기존 캐릭터 레벨을 누적 EXP 기준으로 1회 재계산
  function applyExpCurveMigration() {
    let r = null;
    try { r = migrateExpCurve(state.player); } catch (err) { console.warn("[MyWorld] EXP 곡선 마이그레이션 오류:", err); }
    if (!r?.changed) return false;
    const msg = r.newLevel < r.oldLevel
      ? `📘 레벨업 곡선 개편: 누적 경험치 기준으로 Lv.${r.oldLevel} → Lv.${r.newLevel} 재계산 · 스탯 포인트 ${state.player.statPoints}개 반환(다시 분배해 주세요)`
      : `📘 레벨업 곡선 개편: 누적 경험치 기준으로 Lv.${r.oldLevel} → Lv.${r.newLevel} 재계산`;
    setTimeout(() => { try { showBanner(msg, 9000); } catch (_) {} }, 2500);
    return true;
  }

  function saveLocal(skipCloud = false) {
    try {
      const payload = {
        userId: state.userId,
        savedAt: Date.now(),
        gpBalance: state.gpBalance,
        globalTreeCount: state.globalTreeCount,
        globalTreePoolPerTree: state.globalTreePoolPerTree,
        globalHarborPoolGp: state.globalHarborPoolGp,
        player: state.player,
        pos: { lat: state.pos.lat, lng: state.pos.lng },
        territories: state.territories,
        structures: state.structures,
        missionState: state.missionState
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      if (!skipCloud) scheduleCloudPlayerSave();
    } catch (_) {}
  }

  function loadLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (!raw || !raw.player) return false;
      state.localSavedUserId = raw.userId || null;
      state.localSavedAt = Number(raw.savedAt || 0);
      state.gpBalance = Math.max(0, Number(raw.gpBalance ?? 0));
      state.globalTreeCount = Number(raw.globalTreeCount ?? 12);
      state.globalTreePoolPerTree = Number(raw.globalTreePoolPerTree ?? 0);
      state.globalHarborPoolGp = Number(raw.globalHarborPoolGp ?? 0);
      state.player = raw.player;
      // 구버전 세이브 소모품·깃발·탈것 필드 자동 마이그레이션
      const c = state.player.consumables || (state.player.consumables = {});
      if (c.magicStone === undefined) c.magicStone = 0;
      if (c.greenPotion === undefined) c.greenPotion = 3;
      if (c.bravePotion === undefined) c.bravePotion = 0;
      if (c.weaponScroll === undefined) c.weaponScroll = Math.max(5, Math.floor((c.enchantStone || 10) / 2));
      if (c.armorScroll === undefined) c.armorScroll = Math.max(5, Math.floor((c.enchantStone || 10) / 2));
      if (!state.player.flagPreset) state.player.flagPreset = "🚩";
      if (state.player.hasHorseReins === undefined) state.player.hasHorseReins = false;
      if (state.player.mounted === undefined) state.player.mounted = false;
      state.player.sailing = false; // 수심 시스템: 재접속 시 첫 이동에서 수심을 다시 판정
      if (state.player.greenBuffUntil === undefined) state.player.greenBuffUntil = 0;
      if (state.player.braveBuffUntil === undefined) state.player.braveBuffUntil = 0;
      applyExpCurveMigration();
      if (raw.missionState) state.missionState = raw.missionState;
      if (raw.pos?.lat && raw.pos?.lng) {
        state.pos.lat = raw.pos.lat;
        state.pos.lng = raw.pos.lng;
      }
      if (raw.territories) {
        Object.values(raw.territories).forEach((t) => {
          t.bounds = tileToBounds(t.x, t.y, t.z || TILE_ZOOM);
          // 기존 로컬 저장 캐슬 체력 자동 보정 (T1 AI 캐슬 1/5 하향 포함)
          if (t.ownerId === null && (t.tier || 1) === 1) {
            const t1Hp = AI_CASTLE_HP_BY_TIER[1] || 24000;
            t.aiDifficultyScale = 1;
            if ((t.castleMaxHp || 0) !== t1Hp) {
              const ratio = t.castleMaxHp > 0 && t.castleHp !== undefined ? Math.min(1, t.castleHp / t.castleMaxHp) : 1;
              t.castleMaxHp = t1Hp;
              t.castleHp = Math.max(1, Math.round(t1Hp * ratio));
            }
          } else {
            const minHp = t.ownerId === null
              ? Math.round((AI_CASTLE_HP_BY_TIER[t.tier] || 120000) * (t.aiDifficultyScale || 1))
              : 120000;
            if ((t.castleMaxHp || 0) < minHp) {
              t.castleMaxHp = minHp;
              t.castleHp = minHp;
            }
          }
          state.territories[t.tileKey] = t;
        });
      }
      if (Array.isArray(raw.structures)) {
        raw.structures.forEach((s) => {
          if (isUpgradeableCombatStructure(s.type)) {
            const st = getCombatStructureStats(s);
            if ((s.maxHp || 0) < st.maxHp) {
              const ratio = s.maxHp > 0 && s.hp !== undefined ? Math.min(1, s.hp / s.maxHp) : 1;
              s.maxHp = st.maxHp;
              s.hp = s.isWreck ? 0 : Math.round(st.maxHp * ratio);
            }
          }
        });
        state.structures = raw.structures;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  let lastAttackReportAt = {};
  let alertModalTileKey = null;
  let alertModalWarpOpts = null;

  function showTerritoryAlertModal(title, htmlMsg, tileKey, opts = null) {
    alertModalTileKey = tileKey || null;
    alertModalWarpOpts = opts || null;
    $("alertModalTitle").textContent = title;
    $("alertModalBody").innerHTML = htmlMsg;
    const jumpBtn = $("alertJumpBtn");
    if (jumpBtn) {
      jumpBtn.style.display = tileKey ? "block" : "none";
      jumpBtn.textContent = opts?.btnLabel || "📍 해당 영지로 즉시 이동";
    }
    $("alertModal").classList.add("open");
    SFX.alarm();
  }

  const ownerFlagCache = new Map(); // owner_id → { preset, image, at }
  const OWNER_FLAG_CACHE_TTL_MS = 10 * 60 * 1000; // 10분 캐시 (Supabase Egress 절감)
  async function refreshOwnerFlagCache(ownerIds) {
    if (!supabase) return;
    const now = Date.now();
    const need = Array.from(new Set((ownerIds || []).filter((id) => id && id !== state.userId && /^[0-9a-f-]{36}$/i.test(String(id)))))
      .filter((id) => !ownerFlagCache.has(id) || now - ownerFlagCache.get(id).at > OWNER_FLAG_CACHE_TTL_MS);
    if (need.length === 0) return;
    try {
      for (let i = 0; i < need.length; i += 80) {
        const { data } = await supabase.from("myworld_players").select("user_id, flag_preset, flag_image").in("user_id", need.slice(i, i + 80));
        (data || []).forEach((r) => ownerFlagCache.set(r.user_id, { preset: r.flag_preset || null, image: r.flag_image || null, at: now }));
      }
      need.forEach((id) => { if (!ownerFlagCache.has(id)) ownerFlagCache.set(id, { preset: null, image: null, at: now, none: true }); });
    } catch (_) {}
  }

  let globalTreeSyncedOnce = false;
  function applyServerGlobalTreeCount(serverCount, silent = false) {
    const sc = Number(serverCount || 0);
    if (!Number.isFinite(sc) || sc <= 0) return;
    const prev = Number(state.globalTreeCount || 0);
    if (sc > prev) {
      const delta = sc - prev;
      const addedGp = calcTreePoolRangeGp(prev, sc);
      state.globalTreeCount = sc;
      state.globalTreePoolPerTree = Number(state.globalTreePoolPerTree || 0) + addedGp;
      const myTreeCnt = state.structures.filter((x) => x.type === "TREE" && x.ownerId === state.userId).length;
      if (myTreeCnt > 0) {
        renderAllStructures();
        saveLocal();
        if (!silent && globalTreeSyncedOnce) {
          const addedTxt = addedGp < 10 ? addedGp.toFixed(2) : addedGp.toLocaleString(undefined, { maximumFractionDigits: 2 });
          showBanner(`🌳 다른 유저가 돈나무 ${delta}그루를 식재해 내 돈나무 ${myTreeCnt}그루가 각각 +${addedTxt} 골드 성장했습니다! (1,000÷전체 나무 수)`, 4800, "ok");
        }
      }
    }
    globalTreeSyncedOnce = true;
  }

  async function syncPublicTerritoriesAndAlerts() {
    if (!supabase) return;
    try {
      // 0. 전 세계 누적 돈나무 수 동기화 (다른 유저가 돈나무를 심어도 내 돈나무가 +50 골드씩 실시간 성장! · ~40B 초경량)
      try {
        const { data: gtData } = await supabase.rpc("myworld_get_global_tree_count");
        if (gtData?.ok && gtData.global_tree_count != null) {
          applyServerGlobalTreeCount(gtData.global_tree_count, false);
        }
      } catch (_) {}
      // 1. 공개 영지 및 상대 영주 깃발·캐슬 레벨 동기화
      // ⚡ Supabase Egress 95%+ 절감 (v0.177):
      //    - 대용량 Base64 `flag_image`를 영지 행마다 반복 다운로드하지 않고 `ownerFlagCache`(유저당 1회·10분 캐시)로 대체!
      //    - 전체 조회가 250건 미만이면 이미 전 영지가 포함되므로 중복 `localRes` 조회 생략!
      const TERR_SELECT_COLS = "tile_key, x, y, z, owner_id, owner_name, city_name, is_capital, terrain_type, tier, castle_level, castle_hp, castle_max_hp, flag_preset";
      const activeTileArr = Array.from(getActiveTileKeys());
      const globalRes = await supabase
        .from("myworld_territories")
        .select(TERR_SELECT_COLS)
        .not("owner_id", "is", null)
        .limit(250);
      let localRes = { data: [] };
      if ((globalRes?.data?.length || 0) >= 250 && activeTileArr.length > 0) {
        localRes = await supabase
          .from("myworld_territories")
          .select(TERR_SELECT_COLS)
          .in("tile_key", activeTileArr)
          .not("owner_id", "is", null);
      }
      const pubTerrMap = new Map();
      (globalRes?.data || []).forEach((r) => pubTerrMap.set(r.tile_key, r));
      (localRes?.data || []).forEach((r) => pubTerrMap.set(r.tile_key, r));
      const pubTerrs = Array.from(pubTerrMap.values());
      // 🚩 상대 영주 깃발: 영주 본인 프로필(myworld_players) 10분 캐시 우선 적용
      await refreshOwnerFlagCache(pubTerrs.map((r) => r.owner_id));
      pubTerrs.forEach((r) => {
        if (r.owner_id === state.userId) {
          r.flag_image = state.player?.flagImage || null;
        } else {
          const of = ownerFlagCache.get(r.owner_id);
          if (of && !of.none) {
            r.flag_preset = of.preset || r.flag_preset;
            r.flag_image = of.image || null;
          } else {
            r.flag_image = state.territories[r.tile_key]?.flagImage || null;
          }
        }
      });

      let lostTileAlert = null;
      const changedTerrKeys = [];
      const realOwnedTileKeys = new Set();
      if (pubTerrs.length > 0) {
        pubTerrs.forEach((row) => {
          realOwnedTileKeys.add(row.tile_key);
          const b = tileToBounds(row.x, row.y, row.z || TILE_ZOOM);
          const existing = state.territories[row.tile_key];
          // 이전에 내 영지였는데 다른 유저 소유로 바뀐 경우 즉시 감지!
          if (state.authenticated && existing && existing.ownerId === state.userId && row.owner_id !== state.userId) {
            lostTileAlert = { tileKey: row.tile_key, attacker: row.owner_name || "적 영주" };
          }
          if (!existing || row.owner_id !== state.userId) {
            const nextLv = Number(row.castle_level) || existing?.castleLevel || 1;
            const nextHp = Number(row.castle_hp) || 12000;
            const nextMaxHp = Number(row.castle_max_hp) || Math.max(12000, 12000 + (nextLv - 1) * 6000);
            const changed = !existing
              || existing.ownerId !== row.owner_id
              || (existing.castleLevel || 1) !== nextLv
              || existing.castleHp !== nextHp
              || existing.castleMaxHp !== nextMaxHp
              || existing.cityName !== (row.city_name || existing?.cityName || "")
              || existing.flagPreset !== (row.flag_preset || "🚩")
              || (existing.flagImage || null) !== (row.flag_image || null);
            state.territories[row.tile_key] = {
              ...(existing || {}),
              tileKey: row.tile_key,
              z: row.z || TILE_ZOOM,
              x: row.x,
              y: row.y,
              bounds: b,
              ownerId: row.owner_id,
              ownerName: row.owner_name || "영주",
              cityName: row.city_name || existing?.cityName || "",
              isCapital: Boolean(row.is_capital),
              isRivalPlayer: row.owner_id !== state.userId,
              terrainType: row.terrain_type || "LAND",
              tier: row.tier || 1,
              castleLevel: nextLv,
              castleHp: nextHp,
              castleMaxHp: nextMaxHp,
              flagPreset: row.flag_preset || "🚩",
              flagImage: row.flag_image || null
            };
            if (changed) changedTerrKeys.push(row.tile_key);
          } else if (existing && row.owner_id === state.userId) {
            const wasNotMine = existing.ownerId !== state.userId;
            const capChanged = Boolean(existing.isCapital) !== Boolean(row.is_capital);
            const cityChanged = Boolean(row.city_name) && existing.cityName !== row.city_name;
            const terrChanged = Boolean(row.terrain_type) && existing.terrainType !== row.terrain_type;
            existing.ownerId = row.owner_id;
            existing.ownerName = row.owner_name || state.player?.charName || existing.ownerName || "영주";
            existing.isRivalPlayer = false;
            existing.isCapital = Boolean(row.is_capital);
            if (row.city_name) existing.cityName = row.city_name;
            if (row.terrain_type) existing.terrainType = row.terrain_type;
            existing.flagPreset = row.flag_preset || existing.flagPreset;
            existing.flagImage = row.flag_image || existing.flagImage;
            if (Number(row.castle_level) > (existing.castleLevel || 1)) {
              existing.castleLevel = Number(row.castle_level);
              existing.castleMaxHp = Math.max(existing.castleMaxHp || 12000, Number(row.castle_max_hp) || 12000);
              changedTerrKeys.push(row.tile_key);
            } else if (wasNotMine || capChanged || cityChanged || terrChanged) {
              changedTerrKeys.push(row.tile_key);
            }
          }
        });
        // 실제 유저가 점령 중인 영지에 남아있던 임시 AI 수비 타워/경비병 즉시 제거!
        if (realOwnedTileKeys.size > 0) {
          state.structures = state.structures.filter((s) => !(s.isAiDefense && realOwnedTileKeys.has(s.tileKey)));
        }
        // 수도(본진) 함락 시 남은 내 영지가 있으면 자동으로 새 수도(천도) 지정!
        const myOwned = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
        if (myOwned.length > 0 && !myOwned.some((t) => t.isCapital)) {
          const nextCap = myOwned.sort((a, b) => (a.conqueredAt || 0) - (b.conqueredAt || 0))[0];
          nextCap.isCapital = true;
          saveLocal();
          showBanner(`👑 기존 수도가 함락되어 영지 [${nextCap.tileKey}]로 자동 천도(새 본진 지정)되었습니다!`, 6000);
        }
        ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
        changedTerrKeys.forEach((tk) => {
          if (tileLayers.has(tk)) renderTerritoryTile(tk);
        });
        if (changedTerrKeys.length > 0) {
          updateHUD();
          updateBannerDefault();
        }
      }

      // 1.5. 타 유저가 설치한 실시간 시설(타워/가드/돈나무/금광/항구/성당) 동기화
      // v0.176: 내 주변 활성 영지 + 지금 화면에 보이는 영지(최대 49칸)의 다른 유저 시설까지 불러옴
      // v0.178: 관리자는 activeTileArr가 "불러온 모든 영지"라 수백 칸이 한 요청에 들어가 URL이 너무 길어져
      //         요청이 실패 → 관리자(Henry5) 화면에 다른 유저 시설이 하나도 안 보였음. 관리자는 내 위치 칸 + 화면 칸만,
      //         그리고 모든 경우 60칸씩 나눠서 조회.
      const structTileSet = new Set(state.isAdmin ? [latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key] : activeTileArr);
      const structBase = structTileSet.size;
      try {
        if (map.getZoom() >= 14) {
          const bb = map.getBounds();
          const a = latLngToTile(bb.getNorth(), bb.getWest(), TILE_ZOOM);
          const c = latLngToTile(bb.getSouth(), bb.getEast(), TILE_ZOOM);
          for (let x = Math.min(a.x, c.x); x <= Math.max(a.x, c.x) && structTileSet.size < structBase + 49; x++) {
            for (let y = Math.min(a.y, c.y); y <= Math.max(a.y, c.y) && structTileSet.size < structBase + 49; y++) {
              structTileSet.add(`${TILE_ZOOM}:${x}:${y}`);
            }
          }
        }
      } catch (_) {}
      const structTileArr = Array.from(structTileSet);
      if (structTileArr.length > 0) {
        let pubStructs = [];
        let structFailed = false;
        for (let i = 0; i < structTileArr.length; i += 60) {
          // v0.549: 거래소로 구매했거나 다른 기기에서 설치한 '내 소유(owner_id = state.userId)' 시설도 함께 불러와 누락 방지!
          const { data: part, error: partErr } = await supabase
            .from("myworld_structures")
            .select("id, tile_key, owner_id, struct_type, lat, lng, level, hp, max_hp, plant_order, reserve_max_gp, reserve_remain_gp, miners, is_deleted")
            .in("tile_key", structTileArr.slice(i, i + 60))
            .eq("is_deleted", false)
            .limit(600);
          if (partErr || !Array.isArray(part)) { structFailed = true; break; }
          pubStructs = pubStructs.concat(part);
        }
        if (structFailed) pubStructs = null;
        if (Array.isArray(pubStructs)) {
          // 기존 DB 동기화 타 유저 시설 갱신 (내 영지 안의 이전 영주 시설 + 거래소 구매 내 소유 시설 모두 즉시 반영!)
          state.structures = state.structures.filter((s) => !s.fromDbRemote);
          const tilesToClaim = new Set();
          pubStructs.forEach((row) => {
            const inMyTerr = Boolean(state.territories[row.tile_key]?.ownerId === state.userId);
            const isMineRow = row.owner_id === state.userId || inMyTerr;
            const dup = state.structures.find((x) =>
              x.id === row.id
              || x.dbId === row.id
              || (isMineRow && x.tileKey === row.tile_key && x.type === row.struct_type && Math.abs((x.lat || 0) - (row.lat || 0)) < 0.00004 && Math.abs((x.lng || 0) - (row.lng || 0)) < 0.00004)
            );
            if (dup) {
              if (!dup.dbId) dup.dbId = row.id;
            } else {
              const rLv = row.level || 1;
              let rHp = row.hp || 1200;
              let rMaxHp = row.max_hp || 1200;
              if (isUpgradeableCombatStructure(row.struct_type)) {
                const st = getCombatStructureStats({ type: row.struct_type, level: rLv });
                if (rMaxHp < st.maxHp) {
                  const ratio = rMaxHp > 0 ? Math.min(1, rHp / rMaxHp) : 1;
                  rMaxHp = st.maxHp;
                  rHp = Math.round(st.maxHp * ratio);
                }
              }
              state.structures.push({
                id: row.id,
                dbId: row.id,
                tileKey: row.tile_key,
                ownerId: isMineRow ? state.userId : row.owner_id,
                type: row.struct_type,
                lat: row.lat,
                lng: row.lng,
                level: rLv,
                hp: rHp,
                maxHp: rMaxHp,
                plantOrder: row.plant_order,
                reserveMaxGp: row.reserve_max_gp,
                reserveRemainGp: row.reserve_remain_gp,
                miners: row.miners || 1,
                fromDbRemote: !isMineRow
              });
            }
            if (inMyTerr && row.owner_id !== state.userId) {
              tilesToClaim.add(row.tile_key);
            }
          });
          if (state.authenticated && supabase && tilesToClaim.size > 0) {
            tilesToClaim.forEach((tk) => {
              supabase.rpc("myworld_claim_territory_structures", { p_tile_key: tk }).then(null, () => {});
            });
          }
          renderAllStructures();
          // 🛢️ 시추선 · 🌽 옥수수 농장이 동기화된 영지는 즉시 성 마커와 몬스터를 제거
          const specialTiles = new Set(
            state.structures
              .filter((s) => s && (s.type === "OIL_RIG" || s.type === "CORN_FARM") && s.tileKey)
              .map((s) => s.tileKey)
          );
          specialTiles.forEach((tk) => {
            purgeMonstersOnTile(tk);
            if (state.territories[tk]) renderTerritoryTile(tk);
          });
        }
      }

      if (!state.authenticated) return;

      // 1.6. 실시간 멀티플레이어 위치 송신 & 주변 타 유저(침입자 포함) 표시 및 직접 PvP 공격 지원
      await syncLiveMultiplayerPresence();

      // 2. 미확인 공격/점령 경보 조회 (myworld_alerts)
      const { data: alerts } = await supabase
        .from("myworld_alerts")
        .select("id, alert_type, tile_key, attacker_name, message, created_at")
        .eq("user_id", state.userId)
        .eq("is_read", false)
        .order("created_at", { ascending: false })
        .limit(10);

      if (Array.isArray(alerts) && alerts.length > 0) {
        const latest = alerts[0];
        alerts.forEach((a) => {
          if (a.tile_key && state.territories[a.tile_key]) {
            state.territories[a.tile_key].underAttackUntil = Date.now() + 20 * 60 * 1000;
          }
        });
        const html = alerts.map((a) => `<div style="margin-bottom:6px;">${a.message}</div>`).join("");
        const title = latest.alert_type === "CONQUERED" ? "🚨 내 영지가 점령당했습니다!" : "⚔️ 내 영지가 공격(선전포고)받고 있습니다!";
        showTerritoryAlertModal(title, html, latest.tile_key);
        const ids = alerts.map((a) => a.id);
        await supabase.from("myworld_alerts").update({ is_read: true }).in("id", ids);
      } else if (lostTileAlert) {
        showTerritoryAlertModal(
          "🚨 내 영지가 점령당했습니다!",
          `<div><strong>[${lostTileAlert.attacker}]</strong>님이 당신의 영지(<code>${lostTileAlert.tileKey}</code>)를 점령했습니다!</div>`,
          lostTileAlert.tileKey
        );
      }
      updateHUD();
    } catch (_) {}
  }

  // v0.225: 실시간 시설 변경 → 영지 전체 동기화는 15초에 최대 1번 (마지막 변경 후 반영 보장)
  let terrSyncLastAt = 0, terrSyncTimer = null;
  function scheduleTerritorySync() {
    if (terrSyncTimer) return;
    const wait = Math.max(0, 15000 - (Date.now() - terrSyncLastAt));
    terrSyncTimer = setTimeout(() => {
      terrSyncTimer = null;
      terrSyncLastAt = Date.now();
      syncPublicTerritoriesAndAlerts();
    }, wait);
  }

  function mergeOtherPlayersList(rows) {
    const prevMap = new Map(state.otherPlayers.map((p) => [p.user_id, p]));
    state.otherPlayers = rows.map((row) => {
      const prev = prevMap.get(row.user_id);
      const displayLat = prev?.displayLat ?? row.last_lat;
      const displayLng = prev?.displayLng ?? row.last_lng;
      return { ...row, displayLat, displayLng, flip: prev?.flip || false };
    });
    renderOtherPlayers();
  }

  function handleRealtimePlayerRow(row) {
    if (!row || !row.user_id || !state.player?.created) return;
    if (row.user_id === state.userId) return; // PvP 피격은 myworld_combat_logs 실시간 이벤트로 정확히 수신!
    if (row.last_lat == null || row.last_lng == null) return;
    if (row.extra_state && typeof row.extra_state === "object") {
      row = { ...row, dragon_mounted: row.extra_state.dragonMounted === true, island_hidden: row.extra_state.islandHidden === true };
      delete row.extra_state; // 실시간 행의 큰 확장 데이터는 보관하지 않음
    }
    const idx = state.otherPlayers.findIndex((p) => p.user_id === row.user_id);
    if (idx >= 0) {
      const prev = state.otherPlayers[idx];
      const flip = row.last_lng < (prev.displayLng ?? prev.last_lng ?? row.last_lng);
      state.otherPlayers[idx] = {
        ...prev,
        ...row,
        displayLat: prev.displayLat ?? row.last_lat,
        displayLng: prev.displayLng ?? row.last_lng,
        flip
      };
    } else {
      state.otherPlayers.push({
        ...row,
        displayLat: row.last_lat,
        displayLng: row.last_lng,
        flip: false
      });
    }
    renderOtherPlayers();
  }

  function handleIncomingPvpCombatLog(row) {
    if (!row || !row.id || row.target_user_id !== state.userId) return;
    if (state.processedCombatLogIds.has(row.id)) return;
    state.processedCombatLogIds.add(row.id);
    const atkName = row.attacker_name || "적 영주";
    const dmg = Number(row.damage || 0);
    if (dmg > 0) {
      if (isInNightclubZone(state.pos.lat, state.pos.lng, 12)) {
        nightclubApi?.triggerPvpSpotlight?.(state.pos.lat, state.pos.lng, row.attacker_lat, row.attacker_lng);
      }
      hurtPlayer(dmg, `⚔️${atkName}`, {
        category: "pvp",
        lat: row.attacker_lat,
        lng: row.attacker_lng,
        rawDirect: true
      });
      if (state.isDead) {
        state.revengeName = atkName;
        setTimeout(() => showBanner(`💀 [${atkName}]에게 쓰러졌습니다! 💀 현상수배 게시판에서 복수 현상금을 걸 수 있습니다.`, 6500), 1800);
      }
    }
    if (supabase) {
      supabase.from("myworld_combat_logs").update({ is_processed: true }).eq("id", row.id).then(() => {}).catch(() => {});
    }
    syncLiveMultiplayerPresence(true);
  }

  function addCombatLog({ category = "hit", icon = "⚔️", title = "", detail = "", lat = null, lng = null, isDanger = false }) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    state.combatHistory.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      time: `${hh}:${mm}:${ss}`,
      category,
      icon,
      title,
      detail,
      lat,
      lng,
      isDanger
    });
    if (state.combatHistory.length > 80) state.combatHistory.length = 80;
    if ($("combatLogModal")?.classList.contains("open")) {
      renderCombatLogList(activeCombatLogFilter);
    }
  }

  let activeCombatLogFilter = "all";
  function renderCombatLogList(filter = "all") {
    activeCombatLogFilter = filter;
    const list = state.combatHistory.filter((item) => {
      if (filter === "all") return true;
      if (filter === "hit") return item.category === "hit" || item.category === "pvp";
      if (filter === "atk") return item.category === "atk" || item.category === "kill";
      if (filter === "pvp") return item.category === "pvp";
      return true;
    });
    const el = $("combatLogList");
    if (!el) return;
    el.innerHTML = list.length === 0
      ? `<div class="info-box">아직 기록된 전투 히스토리가 없습니다.<br><small>피격·공격·몬스터 처치·PvP 교전이 발생하면 공격자 이름·피해량·위치가 실시간으로 기록됩니다.</small></div>`
      : list.map((it, idx) => `
          <div class="gear-row" style="${it.isDanger ? "border-color:rgba(244,63,94,0.45);background:rgba(127,29,29,0.22);" : ""}">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-family:'JetBrains Mono',monospace;font-size:10px;color:#94a3b8;">[${it.time}]</span>
                <strong style="color:${it.isDanger ? "#fda4af" : "#fde047"};">${it.icon} ${it.title}</strong>
              </div>
              <small style="color:#cbd5e1;">${it.detail}</small>
            </div>
            ${it.lat != null && it.lng != null ? `<button class="m-mini" data-clog-jump="${idx}">📍 위치</button>` : ""}
          </div>
        `).join("");

    el.querySelectorAll("[data-clog-jump]").forEach((btn) => {
      btn.onclick = () => {
        const it = list[Number(btn.dataset.clogJump)];
        if (!it || it.lat == null || it.lng == null) return;
        map.setView([it.lat, it.lng], 17, { animate: true });
        spawnBurst(it.lat, it.lng, "#f43f5e", 90);
        $("combatLogModal").classList.remove("open");
        showBanner(`📍 [${it.title}] 발생 위치로 지도를 이동했습니다!`);
      };
    });
  }

  function openCombatLogModal(filter = "all") {
    $("combatLogTabs")?.querySelectorAll("[data-clog]").forEach((b) => {
      b.classList.toggle("active", b.dataset.clog === filter);
    });
    renderCombatLogList(filter);
    $("combatLogModal").classList.add("open");
  }

  async function syncCastleStateToDb(tileKey) {
    if (!state.authenticated || !supabase || !tileKey) return;
    const t = state.territories[tileKey];
    if (!t || t.ownerId !== state.userId) return;
    try {
      await supabase.rpc("myworld_sync_castle_state", {
        p_tile_key: tileKey,
        p_castle_level: Math.max(1, Math.round(t.castleLevel || 1)),
        p_castle_hp: Math.max(0, Math.round(t.castleHp || t.castleMaxHp || 12000)),
        p_castle_max_hp: Math.max(12000, Math.round(t.castleMaxHp || 12000))
      });
    } catch (_) {}
  }

  // v0.343: 결과를 돌려준다 — { ok, rejected, reason, networkError, data }
  //   opts.isNew = true 이면 방금 지은 시설 확인용: 거절돼도 여기서 지우지 않고, 호출한 쪽이 되돌린다(골드 환불 포함).
  async function syncStructureStateToDb(s, opts = {}) {
    if (!state.authenticated || !supabase || !s || s.fromDbRemote || s.isAiDefense) return null;
    if (s.ownerId !== state.userId && state.territories[s.tileKey]?.ownerId !== state.userId) return null;
    try {
      const cs = getCombatStructureStats(s);
      const { data, error } = await supabase.rpc("myworld_sync_structure_state", {
        p_tile_key: s.tileKey,
        p_struct_type: s.type,
        p_lat: Number(s.lat),
        p_lng: Number(s.lng),
        p_level: Math.max(1, Math.round(s.level || 1)),
        p_hp: Math.max(1, Math.round(s.hp || cs?.maxHp || 1200)),
        p_max_hp: Math.max(100, Math.round(s.maxHp || cs?.maxHp || 1200)),
        p_struct_id: s.dbId || s.id || null
      });
      if (error) return { ok: false, networkError: true, error };
      // v0.331: 서버에서 정리(삭제)된 시설이거나 영지당 한도 초과·남의 영지면 로컬에서도 제거 (다시 만들지 않음)
      // v0.343: 새 시설인데 ok 이면서 id 가 없으면 INSERT 트리거(한도·중복)가 조용히 버린 것 → 거절로 본다
      const rejected = Boolean(data && data.ok === false && (data.deleted || data.error === "LIMIT" || data.error === "NOT_OWNER"));
      const dropped = Boolean(opts.isNew && data?.ok && Object.prototype.hasOwnProperty.call(data, "id") && !data.id);
      if (rejected || dropped) {
        const reason = data?.deleted ? "DELETED" : (data?.error || "DROPPED");
        if (!opts.isNew) {
          state.structures = state.structures.filter((x) => x !== s);
          renderAllStructures();
          // v0.343: 서버 확인 전에 골드가 빠졌던 시설이면 돌려준다
          const refund = Math.round(Number(s.pendingCostGp || 0));
          if (refund > 0) {
            const nm = STRUCTURE_SPECS[s.type]?.name || s.type;
            creditGp(refund, "myworld_build_refund", `${nm} 건설 실패 환불`);
            showBanner(`↩️ ${nm} 배치가 서버에서 거절되어 ${refund.toLocaleString()} 골드를 돌려드렸습니다.`, 5000);
            updateHUD();
          }
          saveLocal(true);
        }
        return { ok: false, rejected: true, reason, data };
      }
      if (data?.ok) {
        if (data.id) {
          s.dbId = data.id;
          delete s.pendingCostGp;
        }
        if (s.type === "TREE") {
          if (data.plant_order) s.plantOrder = Number(data.plant_order);
          if (data.global_tree_count) applyServerGlobalTreeCount(data.global_tree_count, true);
        }
      }
      return { ok: Boolean(data?.ok), data };
    } catch (e) {
      return { ok: false, networkError: true, error: e };
    }
  }

  // v0.343: 서버에는 있는데 이 기기 화면에는 없는 그 영지 시설을 불러온다
  //   (다른 기기·이전 영주가 지은 시설은 서버 한도에는 잡히지만 화면에는 안 보여서 "자리 남음"으로 보였음)
  async function loadServerStructuresOnTile(tileKey, structType = null) {
    if (!state.authenticated || !supabase || !tileKey) return 0;
    try {
      let q = supabase
        .from("myworld_structures")
        .select("id, tile_key, owner_id, struct_type, lat, lng, level, hp, max_hp, plant_order, reserve_max_gp, reserve_remain_gp, miners, is_deleted")
        .eq("tile_key", tileKey)
        .eq("is_deleted", false);
      if (structType) q = structType === "ARCHER" || structType === "CANNON" ? q.in("struct_type", ["ARCHER", "CANNON"]) : q.eq("struct_type", structType);
      const { data: rows, error } = await q.limit(400);
      if (error || !Array.isArray(rows)) return 0;
      const inMyTerr = state.territories[tileKey]?.ownerId === state.userId;
      let added = 0;
      let claim = false;
      rows.forEach((row) => {
        const have = state.structures.find((x) => x.id === row.id || x.dbId === row.id);
        if (have && !have.fromDbRemote) return;
        if (have) state.structures = state.structures.filter((x) => x !== have);
        state.structures.push({
          id: row.id,
          dbId: row.id,
          tileKey: row.tile_key,
          ownerId: inMyTerr ? state.userId : row.owner_id,
          type: row.struct_type,
          lat: row.lat,
          lng: row.lng,
          level: row.level || 1,
          hp: row.hp || 1200,
          maxHp: row.max_hp || 1200,
          plantOrder: row.plant_order,
          reserveMaxGp: row.reserve_max_gp,
          reserveRemainGp: row.reserve_remain_gp,
          miners: row.miners || 1,
          fromDbRemote: !inMyTerr
        });
        if (inMyTerr && row.owner_id !== state.userId) claim = true;
        if (!have) added++;
      });
      if (claim) supabase.rpc("myworld_claim_territory_structures", { p_tile_key: tileKey }).then(null, () => {});
      renderAllStructures();
      if (added) saveLocal(true);
      return added;
    } catch (_) {
      return 0;
    }
  }

  // ============================================================
  // 🧹 내 영지 시설 정상화 (v0.331 · 적용자: Claude)
  //  같은 자리 중복 제거 · 종류별 영지 한도 초과분 제거(타워는 아처+캐논 합산 20) ·
  //  다른 시설과 겹친 시설은 근처 빈자리로 · 영지 밖으로 나간 시설은 영지 안으로
  // ============================================================
  function normalizeMyStructures() {
    const mine = (s) => !s.fromDbRemote && !s.isAiDefense && !s.isWreck
      && (s.ownerId === state.userId || state.territories[s.tileKey]?.ownerId === state.userId);
    const byTile = new Map();
    state.structures.forEach((s) => {
      if (!mine(s) || !s.tileKey) return;
      if (!byTile.has(s.tileKey)) byTile.set(s.tileKey, []);
      byTile.get(s.tileKey).push(s);
    });
    const removed = new Set();
    let moved = 0;
    byTile.forEach((list, tileKey) => {
      const t = state.territories[tileKey];
      const b = t?.bounds || (() => { const p = parseTileKey(tileKey); return p ? tileToBounds(p.x, p.y, p.z || TILE_ZOOM) : null; })();
      // 1) 같은 종류가 4m 안에 겹친 중복 → 먼저 지은 것만
      const kept = [];
      list.forEach((s) => {
        if (kept.some((k) => k.type === s.type && distMeters(k.lat, k.lng, s.lat, s.lng) < 4)) removed.add(s);
        else kept.push(s);
      });
      // 2) 종류별 한도 (금광 = 매장량 많이 남은 것부터 유지)
      const cnt = {};
      let towers = 0;
      kept.slice().sort((a, c) => (a.type === "MINE" && c.type === "MINE" ? Number(c.reserveRemainGp || 0) - Number(a.reserveRemainGp || 0) : 0)).forEach((s) => {
        if (removed.has(s)) return;
        const max = STRUCTURE_SPECS[s.type]?.maxPerTile;
        cnt[s.type] = (cnt[s.type] || 0) + 1;
        if (s.type === "ARCHER" || s.type === "CANNON") { towers++; if (towers > MAX_TOWERS_PER_TILE) { removed.add(s); return; } }
        if (max && cnt[s.type] > max) removed.add(s);
      });
      if (!b) return;
      const alive = kept.filter((s) => !removed.has(s));
      const inside = (p) => p.lat < b.north - (b.north - b.south) * 0.04 && p.lat > b.south + (b.north - b.south) * 0.04
        && p.lng > b.west + (b.east - b.west) * 0.04 && p.lng < b.east - (b.east - b.west) * 0.04;
      const placed = [];
      alive.forEach((s, idx) => {
        let p = { lat: s.lat, lng: s.lng };
        if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng) || !inside(p)) p = randomPointInTile(b, 0.18);
        const clash = (q) => placed.some((o) => distMeters(o.lat, o.lng, q.lat, q.lng) < 6);
        if (clash(p)) {
          // 3) 겹치면 원래 자리 주변 나선형으로 빈자리 찾기 (8m 간격)
          const kx = 111320 * Math.cos((p.lat * Math.PI) / 180);
          let found = null;
          for (let k = 1; k <= 60 && !found; k++) {
            const r = 8 * Math.ceil(k / 8), ang = k * 2.39996 + idx;
            const q = { lat: p.lat + (Math.sin(ang) * r) / 111320, lng: p.lng + (Math.cos(ang) * r) / kx };
            if (inside(q) && !clash(q)) found = q;
          }
          if (found) p = found;
        }
        if (p.lat !== s.lat || p.lng !== s.lng) {
          s.lat = p.lat; s.lng = p.lng;
          if (s.homeLat !== undefined) { s.homeLat = p.lat; s.homeLng = p.lng; }
          moved++;
        }
        placed.push(p);
      });
    });
    if (removed.size || moved) {
      state.structures = state.structures.filter((s) => !removed.has(s));
      renderAllStructures();
      saveLocal(true);
      console.info(`[시설 정상화] 중복·한도 초과 ${removed.size}개 정리, 겹침·영지 밖 ${moved}개 재배치`);
    }
    return { removed: removed.size, moved };
  }

  async function syncMyOwnedUpgradesToCloud() {
    if (!state.authenticated || !supabase || dupSessionBlocked) return;
    const myTerrs = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
    for (const t of myTerrs) {
      if ((t.castleLevel || 1) > 1 || (t.castleMaxHp || 12000) > 12000) {
        await syncCastleStateToDb(t.tileKey);
      }
    }
    const myStructs = state.structures.filter((s) => !s.fromDbRemote && !s.isAiDefense && (s.ownerId === state.userId || state.territories[s.tileKey]?.ownerId === state.userId));
    for (const s of myStructs) {
      await syncStructureStateToDb(s);
    }
  }

  let lastPresencePushAt = 0;
  let lastPresenceLat = null;
  let lastPresenceLng = null;
  let lastPresenceHp = null;
  let lastPvpPollAt = 0, lastOthersFetchAt = 0; // v0.225

  async function syncLiveMultiplayerPresence(force = false, forceHp = false) {
    if (dupSessionBlocked || !state.authenticated || !supabase || !state.player?.created) return;
    if (document.hidden && !force && !forceHp) return; // 백그라운드 탭 트래픽(Egress) 절감
    const now = Date.now();
    // v0.225 Egress 절감: GPS 흔들림(1m)마다 보내던 것을 4m 이상 이동 시로 · 최소 간격 3초(교전 즉시 동기화는 1초)
    //   · 혼자 정지 중이면 20초 · 주변 유저 조회는 유저가 있으면 3초, 없으면 15초 · PvP 로그는 실시간으로 받고 15초마다 보조 확인
    const moved = lastPresenceLat === null || distMeters(state.pos.lat, state.pos.lng, lastPresenceLat, lastPresenceLng) > 4;
    const hpChanged = lastPresenceHp === null || Math.abs(Math.round(state.player.hp) - lastPresenceHp) > 2;
    const hasOthers = state.otherPlayers.length > 0;
    const sincePush = now - lastPresencePushAt;
    if (forceHp || force) { if (sincePush < 1000) return; }
    else if (moved || hpChanged || hasOthers) { if (sincePush < 3000) return; }
    else if (sincePush < 20000) return;

    lastPresencePushAt = now;
    lastPresenceLat = state.pos.lat;
    lastPresenceLng = state.pos.lng;
    lastPresenceHp = Math.round(state.player.hp);

    try {
      const d = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
      await supabase.rpc("myworld_update_presence", {
        p_lat: state.pos.lat,
        p_lng: state.pos.lng,
        p_hp: Math.round(state.player.hp),
        p_max_hp: d.maxHp,
        p_level: state.player.level,
        p_char_name: state.player.charName,
        p_is_mounted: Boolean(state.player.mounted),
        p_force_hp: Boolean(forceHp)
      });

      // 미처리 실시간 PvP 피격 로그 확인 (실시간 구독이 주 경로 · 여기서는 15초마다 놓친 것만 보조 확인)
      if (now - lastPvpPollAt >= 15000) {
      lastPvpPollAt = now;
      const { data: pvpLogs } = await supabase
        .from("myworld_combat_logs")
        .select("id, target_user_id, attacker_name, event_type, damage, attacker_lat, attacker_lng, created_at")
        .eq("target_user_id", state.userId)
        .eq("is_processed", false)
        .order("created_at", { ascending: true })
        .limit(10);
      if (Array.isArray(pvpLogs)) {
        pvpLogs.forEach((row) => handleIncomingPvpCombatLog(row));
      }
      }

      // 최근 90초 이내 활동 중인 다른 실제 유저 조회 (주변에 유저가 있으면 3초, 없으면 15초마다)
      if (now - lastOthersFetchAt < (hasOthers ? 3000 : 15000)) return;
      lastOthersFetchAt = now;
      const cutoff = new Date(Date.now() - 90000).toISOString();
      const othersQuery = (cols) => supabase
        .from("myworld_players")
        .select(cols)
        .neq("user_id", state.userId)
        .gte("updated_at", cutoff)
        .not("last_lat", "is", null)
        .limit(40);
      let { data: others, error: othersErr } = await othersQuery("user_id, char_name, char_class, gender, level, hp, max_hp, last_lat, last_lng, is_mounted, dragon_mounted:extra_state->dragonMounted, island_hidden:extra_state->islandHidden, ocean_state:extra_state->oceanState, updated_at");
      if (othersErr) ({ data: others } = await othersQuery("user_id, char_name, level, hp, max_hp, last_lat, last_lng, is_mounted, updated_at"));

      if (Array.isArray(others)) mergeOtherPlayersList(others);
    } catch (_) {}
  }

  function renderOtherPlayers() {
    const activeIds = new Set(state.otherPlayers.map((p) => p.user_id));
    for (const [uid, mk] of otherPlayerMarkers) {
      if (!activeIds.has(uid)) {
        map.removeLayer(mk);
        otherPlayerMarkers.delete(uid);
      }
    }

    state.otherPlayers.forEach((op) => {
      const lat = op.displayLat ?? op.last_lat;
      const lng = op.displayLng ?? op.last_lng;
      if (lat == null || lng == null) return;
      // 🏝️ 마이 아일랜드: 휴양의 집 안에 있는 유저 · 내 '나만 보기' 섬 주변 유저는 그리지 않음 (v0.524)
      if (op.island_hidden === true || op.island_hidden === "true" || myIslandApi?.hidesOtherAt?.(lat, lng)) {
        const ex = otherPlayerMarkers.get(op.user_id);
        if (ex) { map.removeLayer(ex); otherPlayerMarkers.delete(op.user_id); }
        return;
      }
      const pct = Math.max(0, Math.min(100, ((op.hp || 100) / (op.max_hp || 1000)) * 100));
      const isMoving = distMeters(lat, lng, op.last_lat, op.last_lng) > 3;
      if (isMoving) {
        op.rideDir = getMoveDirection(op.last_lat - lat, op.last_lng - lng);
        op.rideDir8 = getMoveDir8(op.last_lat - lat, op.last_lng - lng) || op.rideDir8;
      }
      const opDir = op.rideDir || (op.flip ? "left" : "right");
      const opLook = { charClass: op.char_class || "valkyrie_knight", gender: op.gender || "female" };
      const opDragon = op.dragon_mounted === true || op.dragon_mounted === "true";
      const opOcean = (op.ocean_state && typeof op.ocean_state === "object") ? op.ocean_state : null;
      const opSailing = !opDragon && Boolean(
        (opOcean?.hasShip && opOcean?.sailing)
        || (opOcean?.hasShip && map3dCtrl?.isPointOnWater?.(lat, lng) === true)
      );
      const opShipLv = Math.max(1, Number(opOcean?.shipLevel || 1));
      const opShipMeta = opSailing ? getShipStageMeta(opShipLv) : null;
      const opShipUrl = opSailing ? getShipSpriteUrl(opDir, animTick, opShipLv) : null;
      const opShipFlip = opSailing && (opDir === "left" || op.flip) && opDir !== "up" && opDir !== "down" ? "transform:scaleX(-1);" : "";
      // v0.175: 상대 캐릭터를 그 사람의 직업·성별 외형으로 표시 (예전에는 모두 발키리 스프라이트)
      const opDir8 = rideDir8(op.rideDir8, opDir, op.flip);
      const riderUrl = op.is_mounted ? getRiderFrameUrl(opLook, opDir8, isMoving, animTick) : null;
      const footUrl = op.is_mounted ? null : getClassSpriteUrlFor(opLook, isMoving ? "run" : "idle", animTick);
      const imgUrl = op.is_mounted ? (riderUrl || getRideFrameUrl(opDir, isMoving, animTick)) : footUrl;
      const isOmoFoot = !op.is_mounted && /^(blob|data):/.test(footUrl || "");
      const sz = op.is_mounted ? 60 : isOmoFoot ? 58 : 42;
      const flipStyle = riderUrl ? "" : (op.is_mounted ? isRideFlipped(opDir, op.flip) : op.flip) ? "transform:scaleX(-1);" : "";
      const imgCls = riderUrl ? getRideClass8(opDir8, isMoving, "") : "wm-sprite-img";
      const imgExtra = isOmoFoot ? "margin-top:-14px;" : "";
      const opChamp = getSeasonChampion(op.user_id);
      // 🐉 상대가 드래곤 탑승 중이면 드래곤 + 기수로 표시 (v0.168)
      const dragonHtml = opDragon ? `
        <div class="wm-marker dragon-mount-marker">
          <div class="wm-hp-bar" style="width:56px;"><div class="wm-hp-fill" style="width:${pct}%"></div></div>
          <div class="dragon-mount${op.flip ? " flip" : ""}">
            <img class="dragon-body" src="${getDragonMountFrameUrl(animTick)}" alt="드래곤" />
            <img class="dragon-rider" src="${getDragonRiderUrl(opLook) || getSpriteFrameUrl(ASSETS.valkyrie, "idle", animTick)}" alt="기수" onerror="this.onerror=null;this.classList.add('fallback');" />
          </div>
          <div class="wm-name-plate boss">🐉 ${opChamp ? opChamp.title + " " : ""}${op.char_name} LV.${op.level || 1}</div>
        </div>` : "";
      const opDead = Number(op.hp ?? 1) <= 0;
      const shipHtml = (!opDead && opSailing) ? `
        <div class="wm-marker${opChamp ? ` champ champ-r${opChamp.rank}` : ""}${getBounty(op.user_id)?.wanted ? " wanted" : ""}">
          <div class="wm-hp-bar" style="width:54px;"><div class="wm-hp-fill" style="width:${pct}%"></div></div>
          <img class="wm-sprite-img" src="${opShipUrl}" style="width:72px;height:68px;${opShipFlip}opacity:${window.__mwIsShip3dActive?.() ? "0" : "1"};filter:drop-shadow(0 0 12px ${opShipMeta.aura});" alt="${op.char_name} 범선" />
          <div class="wm-name-plate boss" style="border-color:#38bdf8;color:#e0f2fe;">${opShipMeta.icon} Lv.${opShipLv} ${getBounty(op.user_id)?.wanted ? `💀${Number(getBounty(op.user_id).bounty_gold).toLocaleString()}G ` : ""}${opChamp ? opChamp.title + " " : ""}${op.char_name}</div>
        </div>` : "";
      const opInClubDance = !opDead && !opDragon && !opSailing && isInNightclubZone(lat, lng, 8) && (op.gender || "female") === "female";
      const html = opDead ? `
        <div class="wm-marker" style="opacity:0.58;pointer-events:none;">
          <img class="wm-sprite-img" src="${footUrl || imgUrl}" style="width:42px;height:42px;transform:rotate(90deg);filter:grayscale(0.85) drop-shadow(0 0 6px #94a3b8);" alt="${op.char_name}" />
          <div class="wm-name-plate" style="border-color:#64748b;color:#cbd5e1;">💀 ${op.char_name} (전사)</div>
        </div>
      ` : (dragonHtml || shipHtml || (opInClubDance ? `
        <div class="wm-marker nc-club-dance${opChamp ? ` champ champ-r${opChamp.rank}` : ""}">
          <div class="wm-hp-bar" style="width:48px;"><div class="wm-hp-fill" style="width:${pct}%"></div></div>
          <img class="wm-sprite-img" src="/assets/images/worldmap/characters/valkyrie/club_dancer.png" style="width:52px;height:52px;object-fit:contain;${op.flip ? "transform:scaleX(-1);" : ""}filter:drop-shadow(0 0 8px rgba(232,121,249,0.9));" alt="${op.char_name}" />
          <div class="wm-name-plate boss" style="border-color:#e879f9;color:#f5d0fe;">💃 ${opChamp ? opChamp.title + " " : ""}${op.char_name} LV.${op.level || 1}</div>
        </div>
      ` : `
        <div class="wm-marker${opChamp ? ` champ champ-r${opChamp.rank}` : ""}${getBounty(op.user_id)?.wanted ? " wanted" : ""}">
          <div class="wm-hp-bar" style="width:48px;"><div class="wm-hp-fill" style="width:${pct}%"></div></div>
          <img class="${imgCls}" src="${imgUrl}" style="${riderUrl ? "" : `width:${sz}px;height:${sz}px;`}${imgExtra}${flipStyle}${opChamp ? "" : "filter:drop-shadow(0 0 8px #f43f5e);"}" alt="${op.char_name}" />
          <div class="wm-name-plate boss">${getBounty(op.user_id)?.wanted ? `💀${Number(getBounty(op.user_id).bounty_gold).toLocaleString()}G ` : ""}${opChamp ? opChamp.title + " " : "⚔️ "}${op.char_name} LV.${op.level || 1}</div>
        </div>
      `));
      const icon = opDragon
        ? L.divIcon({ className: "", html, iconSize: [104, 92], iconAnchor: [52, 72] })
        : (!opDead && opSailing)
          ? L.divIcon({ className: "", html, iconSize: [88, 86], iconAnchor: [44, 62] })
          : L.divIcon({ className: "", html, iconSize: [76, 66], iconAnchor: [38, 50] });
      const existing = otherPlayerMarkers.get(op.user_id);
      if (existing) {
        existing.setLatLng([lat, lng]);
        existing.setIcon(icon);
      } else {
        const targetUid = op.user_id;
        const mk = L.marker([lat, lng], { icon, zIndexOffset: 850 }).addTo(map);
        mk.on("click", (ev) => {
          L.DomEvent.stopPropagation(ev);
          const latestOp = state.otherPlayers.find((x) => x.user_id === targetUid);
          if (latestOp) onOtherPlayerClick(latestOp);
        });
        otherPlayerMarkers.set(op.user_id, mk);
      }
    });
  }

  // ============================================================
  // ⚔️ 실시간 멀티플레이어 소환 공성 병기·경비대 동기화 (Supabase Realtime Broadcast · Egress 0)
  // 다른 유저가 레이드 보스/공성전에 소환한 투석기·이동식 대포·경비대 및 포격 장면 실시간 표시
  // ============================================================
  let siegeLiveChannel = null;
  let siegeBroadcastDebounce = null;
  const remoteSummonedUnits = new Map(); // key: `${uid}_${unitId}` -> { ...u, uid, ownerName, seenAt, fireUntil, marker }

  function getActiveRaidTileKey() {
    if (!activeWorldBoss || activeWorldBoss.status !== "active" || activeWorldBoss.lat == null || activeWorldBoss.lng == null) {
      return null;
    }
    return latLngToTile(activeWorldBoss.lat, activeWorldBoss.lng, TILE_ZOOM).key;
  }

  function getActiveGuildSiegeRallyTileKey() {
    if (!state.guildSiegeRallyTileKey || Date.now() >= (state.guildSiegeRallyUntil || 0)) {
      return null;
    }
    return state.guildSiegeRallyTileKey;
  }

  function scheduleBroadcastMySummonedUnits(forceEmpty = false) {
    if (siegeBroadcastDebounce) clearTimeout(siegeBroadcastDebounce);
    siegeBroadcastDebounce = setTimeout(() => {
      siegeBroadcastDebounce = null;
      broadcastMySummonedUnits(forceEmpty);
    }, 120);
  }

  function broadcastMySummonedUnits(forceEmpty = false) {
    if (!siegeLiveChannel || !state.authenticated || !state.userId) return;
    if (document.hidden && !forceEmpty) return;
    const list = state.structures.filter((s) =>
      s.summoned && !s.isWreck && !s.isAiDefense
      && (s.ownerId === state.userId || state.territories[s.tileKey]?.ownerId === state.userId)
      && Number.isFinite(s.lat) && Number.isFinite(s.lng)
    );
    if (list.length === 0 && !forceEmpty) return;
    try {
      siegeLiveChannel.send({
        type: "broadcast",
        event: "summoned_units",
        payload: {
          uid: state.userId,
          ownerName: state.player?.charName || "영주",
          ts: Date.now(),
          units: list.slice(0, 24).map((u) => ({
            id: u.id,
            type: u.type,
            level: u.level || 1,
            lat: Number(u.lat),
            lng: Number(u.lng),
            hp: Math.round(u.hp || 100),
            maxHp: Math.round(u.maxHp || 100),
            dir: u.dir || "right",
            raidBossId: u.raidBossId || null
          }))
        }
      });
    } catch (_) {}
  }

  function broadcastRaidUnitFire(unit, toLat, toLng, dmg) {
    if (!siegeLiveChannel || !state.authenticated || !state.userId || !unit) return;
    try {
      siegeLiveChannel.send({
        type: "broadcast",
        event: "unit_fire",
        payload: {
          uid: state.userId,
          ownerName: state.player?.charName || "영주",
          unitId: unit.id,
          type: unit.type,
          level: unit.level || 1,
          fromLat: Number(unit.lat),
          fromLng: Number(unit.lng),
          toLat: Number(toLat),
          toLng: Number(toLng),
          dmg: Math.round(dmg || 0),
          dir: unit.dir || "right"
        }
      });
    } catch (_) {}
  }

  function renderRemoteSummonedUnit(entry) {
    if (!entry || !Number.isFinite(entry.lat) || !Number.isFinite(entry.lng)) return;
    const now = Date.now();
    const isSiegeEngine = entry.type === "MOBILE_CANNON" || entry.type === "CATAPULT";
    const isFiring = now < (entry.fireUntil || 0);
    const gAnim = isFiring ? "attack" : (entry.isMoving ? "walk" : "idle");
    const gUrl = isSiegeEngine
      ? getSiegeFrameUrl(entry.type, entry.dir || "right", gAnim, animTick, entry.fireUntil || 0, now)
      : getGuardFrameUrl(entry.level || 1, gAnim, animTick, entry.type);
    const hpPct = Math.max(0, Math.min(100, ((entry.hp || 100) / Math.max(1, entry.maxHp || 100)) * 100));
    const siegeDirCls = isSiegeEngine ? `dir-${entry.dir || "right"} ${gAnim === "walk" ? "siege-roll" : ""} ${isFiring ? "siege-fire" : ""}` : "";
    const spec = STRUCTURE_SPECS[entry.type] || { icon: "⚔️", name: "공성병기" };
    const label = `${spec.icon} [${entry.ownerName || "유저"}] ${spec.name.split(" ")[0]} Lv.${entry.level || 1}`;
    const imgCls = `struct-img ${isSiegeEngine ? `siege-img ${entry.type === "CATAPULT" ? "siege-catapult" : "siege-cannon"}` : "guard-img"} ${siegeDirCls} ally-aura`.trim();

    if (entry.marker) {
      entry.marker.setLatLng([entry.lat, entry.lng]);
      const el = entry.marker.getElement();
      const img = el?.querySelector("img.struct-img");
      const hpEl = el?.querySelector(".wm-hp-fill");
      const plate = el?.querySelector(".wm-name-plate");
      if (img && hpEl && plate) {
        if (img.getAttribute("src") !== gUrl) img.src = gUrl;
        if (img.className !== imgCls) img.className = imgCls;
        hpEl.style.width = `${hpPct}%`;
        if (plate.textContent !== label) plate.textContent = label;
        return;
      }
    }
    const icon = L.divIcon({
      className: "",
      html: `<div class="wm-marker"><div class="wm-hp-bar"><div class="wm-hp-fill ally" style="width:${hpPct}%;"></div></div><div class="ally-ring"></div><img class="${imgCls}" src="${gUrl}" alt="${spec.name}" /><div class="wm-name-plate ally-guard">${label}</div></div>`,
      iconSize: [58, 64],
      iconAnchor: [29, 54]
    });
    if (entry.marker) {
      entry.marker.setIcon(icon);
    } else {
      entry.marker = L.marker([entry.lat, entry.lng], { icon, interactive: false, zIndexOffset: 760 }).addTo(map);
    }
  }

  function handleRemoteSummonedUnits(payload) {
    if (!payload || !payload.uid || payload.uid === state.userId) return;
    const now = Date.now();
    const incomingIds = new Set();
    const units = Array.isArray(payload.units) ? payload.units : [];
    units.forEach((u) => {
      if (!u || !u.id || !Number.isFinite(u.lat) || !Number.isFinite(u.lng)) return;
      const key = `${payload.uid}_${u.id}`;
      incomingIds.add(key);
      const prev = remoteSummonedUnits.get(key);
      const moved = prev ? distMeters(prev.lat, prev.lng, u.lat, u.lng) > 1.5 : false;
      const entry = prev ? {
        ...prev,
        ...u,
        ownerName: payload.ownerName || prev.ownerName || "유저",
        seenAt: now,
        isMoving: moved
      } : {
        ...u,
        uid: payload.uid,
        ownerName: payload.ownerName || "유저",
        seenAt: now,
        fireUntil: 0,
        isMoving: false,
        marker: null
      };
      remoteSummonedUnits.set(key, entry);
      renderRemoteSummonedUnit(entry);
    });
    // 해당 유저가 복귀시킨 유닛 마커 즉시 제거
    for (const [key, entry] of remoteSummonedUnits) {
      if (entry.uid === payload.uid && !incomingIds.has(key)) {
        if (entry.marker) map.removeLayer(entry.marker);
        remoteSummonedUnits.delete(key);
      }
    }
  }

  function handleRemoteUnitFire(payload) {
    if (!payload || !payload.uid || payload.uid === state.userId) return;
    if (!Number.isFinite(payload.fromLat) || !Number.isFinite(payload.toLat)) return;
    const now = Date.now();
    const key = `${payload.uid}_${payload.unitId}`;
    let entry = remoteSummonedUnits.get(key);
    if (!entry) {
      entry = {
        id: payload.unitId,
        uid: payload.uid,
        ownerName: payload.ownerName || "유저",
        type: payload.type || "CATAPULT",
        level: payload.level || 1,
        lat: payload.fromLat,
        lng: payload.fromLng,
        hp: 100,
        maxHp: 100,
        dir: payload.dir || getMoveDirection(payload.toLat - payload.fromLat, payload.toLng - payload.fromLng),
        seenAt: now,
        fireUntil: now + 460,
        isMoving: false,
        marker: null
      };
      remoteSummonedUnits.set(key, entry);
    } else {
      entry.lat = payload.fromLat;
      entry.lng = payload.fromLng;
      entry.dir = payload.dir || getMoveDirection(payload.toLat - payload.fromLat, payload.toLng - payload.fromLng);
      entry.seenAt = now;
      entry.fireUntil = now + 460;
    }
    renderRemoteSummonedUnit(entry);

    // 현재 보고 있는 지도 중심에서 900m 이내일 때만 투사체·폭발 이펙트 표시
    const center = map.getCenter();
    if (distMeters(center.lat, center.lng, payload.toLat, payload.toLng) > 900) return;
    const isSiegeEngine = payload.type === "CATAPULT" || payload.type === "MOBILE_CANNON";
    const spec = STRUCTURE_SPECS[payload.type] || { icon: "⚔️", name: "공성병기" };
    const landVfx = () => {
      spawnBurst(payload.toLat, payload.toLng, payload.type === "CATAPULT" ? "#f97316" : "#fde047", isSiegeEngine ? 105 : 65);
      if (payload.dmg > 0) {
        floatText(payload.toLat, payload.toLng, `${spec.icon}${payload.ownerName || "아군"} -${Number(payload.dmg).toLocaleString()}`, "#fde047");
      }
      if (activeWorldBoss && activeWorldBoss.status === "active" && distMeters(payload.toLat, payload.toLng, activeWorldBoss.lat, activeWorldBoss.lng) <= 50) {
        setWorldBossAnim("hit", 260);
      }
    };
    if (isSiegeEngine) {
      const a = map.latLngToContainerPoint([payload.fromLat, payload.fromLng]);
      const b2 = map.latLngToContainerPoint([payload.toLat, payload.toLng]);
      const proj = document.createElement("div");
      proj.className = payload.type === "CATAPULT" ? "boulder-proj" : "cannon-proj";
      proj.style.cssText = `left:${a.x}px;top:${a.y}px;`;
      map.getContainer().appendChild(proj);
      requestAnimationFrame(() => requestAnimationFrame(() => { proj.style.left = `${b2.x}px`; proj.style.top = `${b2.y}px`; }));
      setTimeout(() => { proj.remove(); landVfx(); }, payload.type === "CATAPULT" ? 520 : 440);
    } else {
      spawnSlashArc(payload.toLat, payload.toLng);
      landVfx();
    }
  }

  function broadcastRaidBossStrike(toLat, toLng, dmg) {
    if (!siegeLiveChannel || !state.authenticated || !state.userId || !activeWorldBoss) return;
    try {
      siegeLiveChannel.send({
        type: "broadcast",
        event: "boss_fire",
        payload: {
          uid: state.userId,
          fromLat: Number(activeWorldBoss.lat),
          fromLng: Number(activeWorldBoss.lng),
          toLat: Number(toLat),
          toLng: Number(toLng),
          dmg: Math.round(dmg || 0)
        }
      });
    } catch (_) {}
  }

  function handleRemoteBossFire(payload) {
    if (!payload || payload.uid === state.userId) return;
    if (!Number.isFinite(payload.fromLat) || !Number.isFinite(payload.toLat)) return;
    const center = map.getCenter();
    if (distMeters(center.lat, center.lng, payload.toLat, payload.toLng) > 900) return;
    setWorldBossAnim("attack", 650);
    const a = map.latLngToContainerPoint([payload.fromLat, payload.fromLng]);
    const b2 = map.latLngToContainerPoint([payload.toLat, payload.toLng]);
    const proj = document.createElement("div");
    proj.className = "cannon-proj";
    proj.style.cssText = `left:${a.x}px;top:${a.y}px;background:radial-gradient(circle,#fef08a,#ef4444 65%,#7f1d1d);box-shadow:0 0 14px #ef4444;`;
    map.getContainer().appendChild(proj);
    requestAnimationFrame(() => requestAnimationFrame(() => { proj.style.left = `${b2.x}px`; proj.style.top = `${b2.y}px`; }));
    setTimeout(() => {
      proj.remove();
      spawnBurst(payload.toLat, payload.toLng, "#ef4444", 95);
      if (payload.dmg > 0) floatText(payload.toLat, payload.toLng, `🐉보스 -${Number(payload.dmg).toLocaleString()}`, "#fb7185");
    }, 420);
  }

  let lastRaidBossSiegeAtkAt = 0;
  function tickRaidBossAttackSiegeUnits() {
    if (!activeWorldBoss || activeWorldBoss.status !== "active" || activeWorldBoss.lat == null || activeWorldBoss.lng == null) return;
    const now = Date.now();
    if (now - lastRaidBossSiegeAtkAt < 2600) return;
    const startMs = activeWorldBoss.raid_starts_at ? new Date(activeWorldBoss.raid_starts_at).getTime() : 0;
    if (startMs > now) return;

    // 보스 반경 95m 이내에서 교전 중인 내 소환 공성 병기·경비대(생존 상태) 탐색
    const targets = state.structures
      .filter((s) =>
        s.summoned && !s.isWreck && !s.isAiDefense
        && (s.type === "CATAPULT" || s.type === "MOBILE_CANNON" || s.type === "GUARD")
        && (s.ownerId === state.userId || state.territories[s.tileKey]?.ownerId === state.userId)
        && Number.isFinite(s.lat) && Number.isFinite(s.lng)
        && distMeters(s.lat, s.lng, activeWorldBoss.lat, activeWorldBoss.lng) <= 95
      )
      .sort((a, b) => distMeters(a.lat, a.lng, activeWorldBoss.lat, activeWorldBoss.lng) - distMeters(b.lat, b.lng, activeWorldBoss.lat, activeWorldBoss.lng));
    if (targets.length === 0) return;

    lastRaidBossSiegeAtkAt = now;
    // 주 타겟 1기 + 35% 확률로 인접 공성 병기 1기 추가 광역 화염 포격
    const hitList = targets.length > 1 && Math.random() < 0.35 ? targets.slice(0, 2) : targets.slice(0, 1);
    const bossRawDmg = Math.round((activeWorldBoss.atk || 3200) * 0.35);
    setWorldBossAnim("attack", 680);

    hitList.forEach((u) => {
      const uLat = u.lat, uLng = u.lng;
      broadcastRaidBossStrike(uLat, uLng, Math.round(bossRawDmg * 0.85));
      const a = map.latLngToContainerPoint([activeWorldBoss.lat, activeWorldBoss.lng]);
      const b2 = map.latLngToContainerPoint([uLat, uLng]);
      const proj = document.createElement("div");
      proj.className = "cannon-proj";
      proj.style.cssText = `left:${a.x}px;top:${a.y}px;background:radial-gradient(circle,#fef08a,#ef4444 65%,#7f1d1d);box-shadow:0 0 14px #ef4444;`;
      map.getContainer().appendChild(proj);
      requestAnimationFrame(() => requestAnimationFrame(() => { proj.style.left = `${b2.x}px`; proj.style.top = `${b2.y}px`; }));
      SFX.cannon();
      setTimeout(() => {
        proj.remove();
        spawnBurst(uLat, uLng, "#ef4444", 95);
        if (!u.isWreck) hurtAllyGuard(u, bossRawDmg, "🐉보스");
      }, 420);
    });
  }

  function tickRemoteSummonedUnits() {
    const now = Date.now();
    for (const [key, entry] of remoteSummonedUnits) {
      if (now - entry.seenAt > 12000) {
        if (entry.marker) map.removeLayer(entry.marker);
        remoteSummonedUnits.delete(key);
      } else {
        entry.isMoving = false;
        renderRemoteSummonedUnit(entry);
      }
    }
  }

  const MELEE_RANGE_M = 2; // 칼을 든 근접 캐릭터 사정거리 2m

  function getPlayerAttackRangeM() {
    const w = getEquippedWeaponMeta(state.player);
    const base = (w && w.weaponKind === "bow") ? (w.rangeM || 30) : MELEE_RANGE_M;
    // 🐉 드래곤 탑승 중: 화염 브레스 사거리 최소 20m
    if (state.player?.dragonMounted) return Math.max(base, DRAGON_FIRE_RANGE_M);
    return base;
  }

  function spawnSoulshotBurst(lat, lng) {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const el = document.createElement("div");
    el.className = "soulshot-burst";
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 440);
  }

  function spawnArrowProjectile(fromLat, fromLng, toLat, toLng) {
    const a = map.latLngToContainerPoint([fromLat, fromLng]);
    const b = map.latLngToContainerPoint([toLat, toLng]);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const proj = document.createElement("div");
    proj.className = "arrow-proj";
    proj.style.cssText = `left:${a.x}px;top:${a.y}px;transform:translate(-50%,-50%) rotate(${angle}deg);`;
    map.getContainer().appendChild(proj);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      proj.style.left = `${b.x}px`;
      proj.style.top = `${b.y}px`;
    }));
    setTimeout(() => proj.remove(), 260);
  }

  /**
   * 공격 시 활(화살 1발 소모 + 화살 투사체) 및 정탄(1개 소모 + 피해 ×1.5 + 폭발 연출) 처리
   */
  function consumeAttackAmmoAndSoulshot(targetLat, targetLng, isMagic = false) {
    const p = state.player;
    if (!p) return { ok: true, mult: 1.0, usedBow: false, usedSoulshot: false };
    if (!p.consumables) p.consumables = {};
    const w = getEquippedWeaponMeta(p);
    const isBow = Boolean(w && w.weaponKind === "bow") && !p.dragonMounted; // 🐉 드래곤 화염 공격은 화살 소모 없음

    if (isBow && !isMagic) {
      const arrows = p.consumables.arrow || 0;
      if (arrows <= 0) {
        if (Date.now() - (state.__arrowWarnAt || 0) > 4000) { state.__arrowWarnAt = Date.now(); notifyError("🏹 화살이 떨어졌습니다! 오른쪽 🛒 화살 바로 구매 버튼을 눌러 주세요"); }
        updateAmmoQuickBuy(true);
        return { ok: false, mult: 1.0, usedBow: true, usedSoulshot: false };
      }
      p.consumables.arrow = arrows - 1;
      SFX.arrow();
      spawnArrowProjectile(state.pos.lat, state.pos.lng, targetLat, targetLng);
    }

    let mult = 1.0;
    let usedSoulshot = false;
    if (p.soulshotEnabled !== false && (p.consumables.soulshot || 0) > 0) {
      p.consumables.soulshot -= 1;
      mult = 1.5;
      usedSoulshot = true;
      SFX.soulshot();
      spawnSoulshotBurst(targetLat, targetLng);
    }

    if ((isBow && !isMagic && (p.consumables.arrow || 0) <= 0) || (usedSoulshot && (p.consumables.soulshot || 0) <= 0)) updateAmmoQuickBuy(true);
    return { ok: true, mult, usedBow: isBow && !isMagic, usedSoulshot };
  }

  // ============================================================
  // 🛒 화살·정령탄 바로 구매 (v0.227) — 떨어지면 오른쪽에 구매 버튼 (상점과 같은 가격: 개당 10 골드 + 영지 없는 유저는 영주 수수료)
  // ============================================================
  const AMMO_SPEC = {
    arrow: { icon: "🏹", name: "화살", unit: "발", price: 10 },
    soulshot: { icon: "⚡", name: "정령탄", unit: "개", price: 10 }
  };
  function buyAmmo(kind, qty, auto = false) {
    const p = state.player;
    const sp = AMMO_SPEC[kind];
    if (!p || !sp) return false;
    if (!p.consumables) p.consumables = {};
    const cost = qty * sp.price;
    if (state.gpBalance < cost) { if (auto) return false; notifyError(`골드가 부족합니다! (필요: ${cost.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`); return false; }
    state.gpBalance -= cost;
    queueGpDelta(-cost);
    const tax = payLordTaxIfLandless(cost, "shop_tax");
    p.consumables[kind] = (p.consumables[kind] || 0) + qty;
    if (kind === "soulshot") p.soulshotEnabled = true;
    updateHUD(); saveLocal();
    notifySpend(`${auto ? "🤖 [자동 구매] " : ""}${sp.icon} ${sp.name} +${qty.toLocaleString()}${sp.unit} 구매 완료 (보유 ${p.consumables[kind].toLocaleString()}${sp.unit})${tax.taxGp ? ` · 🏛️영주수수료 ${tax.taxGp}골드` : ""}`, cost, "buy");
    return true;
  }
  // 🛒 상점 물약 구매 (빨간·파란 물약 개당 50 골드 · 초록 물약 3개 묶음 800 골드) — 상점 버튼과 🤖 자동 구매가 함께 사용 (v0.345)
  //   qty: 빨간·파란 물약은 개수, 초록 물약은 묶음 수(1묶음 = 3개)
  const SHOP_POTION_SPEC = {
    hpPotion: { label: "❤️ HP 회복 빨간 물약", perUnit: 1, price: 50 },
    mpPotion: { label: "💙 MP 보충 파란 물약", perUnit: 1, price: 50 },
    greenPotion: { label: "🧪 초록 물약", perUnit: 3, price: 800 }
  };
  function buyShopPotion(key, qty, auto = false) {
    const p = state.player;
    const sp = SHOP_POTION_SPEC[key];
    qty = Math.floor(Number(qty) || 0);
    if (!p || !sp || qty <= 0) return false;
    if (!p.consumables) p.consumables = {};
    const cost = qty * sp.price;
    if (state.gpBalance < cost) {
      if (!auto) notifyError(`골드가 부족합니다! (필요: ${cost.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
      return false;
    }
    state.gpBalance -= cost;
    queueGpDelta(-cost);
    const tax = payLordTaxIfLandless(cost, "shop_tax");
    const got = qty * sp.perUnit;
    p.consumables[key] = (p.consumables[key] || 0) + got;
    updateHUD(); saveLocal();
    notifySpend(`${auto ? "🤖 [자동 구매] " : ""}${sp.label} +${got.toLocaleString()}개 구매 완료 (보유 ${p.consumables[key].toLocaleString()}개)${tax.taxGp ? ` · 🏛️영주수수료 ${tax.taxGp}골드` : ""}`, cost, "buy");
    return true;
  }

  function updateAmmoQuickBuy(flash = false) {
    const box = $("ammoQuickBuy");
    const p = state.player;
    if (!box || !p) return;
    const c = p.consumables || {};
    const w = getEquippedWeaponMeta(p);
    const needArrow = Boolean(w && w.weaponKind === "bow") && !p.dragonMounted && (c.arrow || 0) <= 0;
    const needSs = p.soulshotEnabled !== false && (c.soulshot || 0) <= 0;
    const want = `${needArrow ? "a" : ""}${needSs ? "s" : ""}`;
    if (box.dataset.want !== want) {
      box.dataset.want = want;
      box.innerHTML = [
        needArrow ? `<button type="button" class="ammo-qb" data-qb="arrow" data-qty="100"><b>🏹</b><span>화살 바로 구매<br><small>100발 · 1,000골드</small></span></button>` : "",
        needSs ? `<button type="button" class="ammo-qb" data-qb="soulshot" data-qty="100"><b>⚡</b><span>정령탄 바로 구매<br><small>100개 · 1,000골드</small></span></button>` : ""
      ].join("");
      box.querySelectorAll("[data-qb]").forEach((b) => {
        b.onclick = (e) => { e.stopPropagation(); if (buyAmmo(b.dataset.qb, Number(b.dataset.qty) || 100)) { SFX.coin?.(); updateAmmoQuickBuy(); } };
      });
    }
    box.style.display = want ? "flex" : "none";
    if (flash && want) { box.classList.remove("flash"); void box.offsetWidth; box.classList.add("flash"); }
  }

  function onOtherPlayerClick(op) {
    if (dupSessionBlocked || state.isDead || (state.player && state.player.hp <= 0)) return;
    const tLat = op.displayLat ?? op.last_lat;
    const tLng = op.displayLng ?? op.last_lng;
    const meClub = getNightclubAt(state.pos.lat, state.pos.lng, 12);
    const tgtClub = getNightclubAt(tLat, tLng, 12);
    const inSameClub = Boolean(meClub && tgtClub && meClub.tileKey === tgtClub.tileKey);
    if (inSameClub) {
      if (!nightclubApi?.isEntered?.(meClub.tileKey)) {
        state.pendingTarget = null;
        notifyError("🪩 클럽에 입장(💎50)한 유저만 클럽 안에서 PvP를 할 수 있습니다!");
        return;
      }
    } else {
      if (isGuildAllyOwner(op?.user_id)) {
        showBanner(`🤝 [${op.char_name}]님은 같은 길드(연맹) 동맹입니다! 함께 공성·방어전을 펼쳐보세요!`, 3600, "ok");
        return;
      }
      // 🏟️ 이어달리기 경기장 안은 안전지대: 공격하는 쪽·맞는 쪽 어느 한쪽이라도 경기장/클럽 경계 밖이면 PvP 불가
      if (isInStadiumZone(state.pos.lat, state.pos.lng, 0) || isInStadiumZone(tLat, tLng, 0)) {
        state.pendingTarget = null;
        notifyError("🏟️ 경기장 안은 안전지대입니다. 여기서는 다른 영주를 공격할 수 없어요!");
        return;
      }
    }
    const d = distMeters(state.pos.lat, state.pos.lng, tLat, tLng);
    const atkRange = inSameClub ? Math.max(18, getPlayerAttackRangeM()) : getPlayerAttackRangeM();
    if (d > atkRange) {
      state.pendingTarget = { kind: "pvp", id: op.user_id };
      moveValkyrieTo(tLat, tLng);
      showBanner(`⚔️ [${op.char_name}]님을 향해 ${inSameClub ? "🪩 콜로세움 " : ""}PvP 공격(${atkRange}m) 돌격합니다!`);
      return;
    }
    attackOtherPlayer(op, 1.0);
  }

  async function attackOtherPlayer(op, skillMult = 1.0) {
    if (!op || state.isDead) return;
    if (Number(op.hp ?? 1) <= 0) {
      state.pendingTarget = null;
      notifyError(`💀 [${op.char_name}]님은 이미 전사한 상태입니다. 부활 후 다시 공격할 수 있습니다.`);
      return;
    }
    const tLat = op.displayLat ?? op.last_lat;
    const tLng = op.displayLng ?? op.last_lng;
    const meClub = getNightclubAt(state.pos.lat, state.pos.lng, 12);
    const tgtClub = getNightclubAt(tLat, tLng, 12);
    const inSameClub = Boolean(meClub && tgtClub && meClub.tileKey === tgtClub.tileKey);
    if (inSameClub) {
      if (!nightclubApi?.isEntered?.(meClub.tileKey)) {
        state.pendingTarget = null;
        notifyError("🪩 클럽에 입장(💎50)한 유저만 클럽 안에서 PvP를 할 수 있습니다!");
        return;
      }
    } else {
      if (isGuildAllyOwner(op.user_id)) {
        notifyError("🤝 같은 길드(연맹) 동맹은 공격할 수 없습니다!");
        return;
      }
      // 🏟️ 이어달리기 경기장 안은 안전지대: 공격하는 쪽·맞는 쪽 어느 한쪽이라도 경기장 안이면 PvP 불가
      if (isInStadiumZone(state.pos.lat, state.pos.lng, 0) || isInStadiumZone(tLat, tLng, 0)) {
        state.pendingTarget = null;
        notifyError("🏟️ 경기장 안은 안전지대입니다. 여기서는 다른 영주를 공격할 수 없어요!");
        return;
      }
    }
    const d = distMeters(state.pos.lat, state.pos.lng, tLat, tLng);
    const atkRange = inSameClub ? Math.max(18, getPlayerAttackRangeM()) : getPlayerAttackRangeM();
    // 일반 공격은 무기 사거리(클럽 내부 18m / 야외 칼 2m·활 30m) 이내여야 타격 (떨어져 있으면 자동 추격!)
    if (skillMult === 1.0 && d > atkRange) {
      state.pendingTarget = { kind: "pvp", id: op.user_id };
      moveValkyrieTo(tLat, tLng);
      showBanner(`⚔️ [${op.char_name}]님이 떨어져 있어 ${atkRange}m 사거리로 추격합니다!`);
      return;
    }

    const ammo = inSameClub ? { ok: true, mult: 1.0 } : consumeAttackAmmoAndSoulshot(tLat, tLng, skillMult !== 1.0);
    if (!ammo.ok) return;

    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    let isCrit = Math.random() < derived.critChance;
    let dmg = 0;
    if (inSameClub) {
      // 🪩 콜로세움 나이트클럽 실전 PvP: 기본 공/방 1,000 + 상대 최대 HP 비례 스케일링(레벨 무관 완전 동일!) + 🍸 술 버프 + 실제 스킬 배율
      const myDrk = nightclubApi?.getMyDrinks?.() || 0;
      const tgtDrk = nightclubApi?.getGuestDrinks?.(op.user_id) || 0;
      const clubAtk = 1000 * (1 + myDrk * 0.15);
      const clubDef = Math.max(100, 1000 * (1 - tgtDrk * 0.10));
      isCrit = Math.random() < (0.14 + myDrk * 0.02);
      const baseDmg = Math.max(180, (clubAtk - clubDef * 0.42) * skillMult * (isCrit ? 1.55 : 1.0) * (0.90 + Math.random() * 0.20));
      const tgtMaxHp = Math.max(1000, Number(op.max_hp || 5000));
      dmg = Math.min(4800, Math.max(150, Math.round(baseDmg * (tgtMaxHp / 5000))));
    } else {
      dmg = Math.round(derived.atk * skillMult * dragonFireMult(tLat, tLng) * ammo.mult * (isCrit ? 1.6 : 1.0) * (0.92 + Math.random() * 0.16));
    }

    state.pos.anim = "attack";
    state.pos.animUntil = Date.now() + 450;
    state.pos.flip = tLng < state.pos.lng;
    SFX[isCrit ? "crit" : "slash"]();
    spawnSlashArc(tLat, tLng);
    if (inSameClub) {
      nightclubApi?.triggerPvpSpotlight?.(tLat, tLng, state.pos.lat, state.pos.lng);
    }
    floatText(tLat, tLng, `${inSameClub ? "🪩 " : "PvP "}${isCrit ? "CRIT " : ""}-${dmg}`, inSameClub ? "#e879f9" : "#f43f5e");
    addCombatLog({
      category: "pvp",
      icon: inSameClub ? "🪩" : "⚔️",
      title: `[${op.char_name}] ${inSameClub ? "콜로세움 " : ""}PvP 공격`,
      detail: `${isCrit ? "치명타 " : ""}-${dmg.toLocaleString()} 피해`,
      lat: tLat,
      lng: tLng
    });
    trackMissionProgress("siege_pvp", 1);

    if (state.authenticated && supabase) {
      try {
        const { data } = await supabase.rpc("myworld_pvp_attack", {
          p_target_user_id: op.user_id,
          p_damage: dmg,
          p_attacker_name: state.player.charName,
          p_attacker_lat: state.pos.lat,
          p_attacker_lng: state.pos.lng
        });
        if (data?.ok) {
          op.hp = data.targetHp;
          renderOtherPlayers();
          if (data.killed) {
            if (state.player) {
              state.player.totalPvpKills = (state.player.totalPvpKills || 0) + 1;
            }
            if (inSameClub) {
              nightclubApi?.recordLiveKill?.(meClub.tileKey, op.user_id, op.char_name);
            } else {
              onBountyPvpKill(op);
              creditGp(150);
              gainExp(state.player, 350);
              SFX.conquer();
              showBanner(`🏆 PvP 승리! [${op.char_name}]님을 처치했습니다! (+150 골드 · +350 EXP)`, 5000);
              updateHUD();
            }
          }
        } else if (data?.reason === "already_dead") {
          op.hp = 0;
          state.pendingTarget = null;
          renderOtherPlayers();
          notifyError(`💀 [${op.char_name}]님은 이미 전사한 상태입니다.`);
        } else if (data?.reason === "too_far") {
          // 상대 실제 좌표가 멀어졌다면 최신 좌표 동기화 후 추격
          syncLiveMultiplayerPresence(true);
          state.pendingTarget = { kind: "pvp", id: op.user_id };
          moveValkyrieTo(op.last_lat, op.last_lng);
          showBanner(`⚔️ [${op.char_name}]님과의 거리가 멀어 밀착 추격합니다! (${data.distanceM || ""}m)`);
        }
      } catch (_) {}
    }
  }

  function makeClientUuid() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  let _stoneSyncInFlight = false;
  async function syncEarnedMagicStonesToCloud() {
    if (_stoneSyncInFlight || dupSessionBlocked || !state.authenticated || !supabase || !state.player?.created) return;
    const localStones = Math.max(0, Math.floor(Number(state.player?.consumables?.magicStone || 0)));
    const knownCloud = Math.max(0, Math.floor(Number(state.cloudMagicStone ?? localStones)));
    const delta = localStones - knownCloud;
    if (delta === 0) return;
    _stoneSyncInFlight = true;
    try {
      const reqId = makeClientUuid();
      if (delta > 0) {
        const batch = Math.min(200, delta);
        const { data, error } = await supabase.rpc("myworld_earn_magic_stone", {
          p_amount: batch,
          p_reason: "ingame_drop",
          p_request_id: reqId
        });
        if (!error && data?.ok && Number.isFinite(Number(data.stoneBalance))) {
          state.cloudMagicStone = Number(data.stoneBalance);
        }
      } else {
        // 클라이언트에서 차감된 마정석(건물 건설·부활·보스 소환·클럽 입장 등)을 서버 원장에 안전하게 동기화
        const spendAmt = Math.min(1000000, Math.abs(delta));
        const { data, error } = await supabase.rpc("myworld_spend_magic_stone", {
          p_amount: spendAmt,
          p_reason: "structure_build",
          p_request_id: reqId
        });
        if (!error && data?.ok && Number.isFinite(Number(data.stoneBalance))) {
          state.cloudMagicStone = Number(data.stoneBalance);
        }
      }
    } catch (_) {
    } finally {
      _stoneSyncInFlight = false;
    }
  }

  async function spendMagicStoneViaCloud(amount, reason = "rare_item_purchase") {
    const cost = Math.max(0, Math.floor(Number(amount) || 0));
    if (cost <= 0) return { ok: true };
    const curStones = Math.max(0, Math.floor(Number(state.player?.consumables?.magicStone || 0)));
    if (curStones < cost) {
      return { ok: false, error: `💎 마정석이 부족합니다! (필요: ${cost.toLocaleString()}개 / 보유: ${curStones.toLocaleString()}개)` };
    }
    if (dupSessionBlocked) {
      return { ok: false, error: "⚠️ 다른 창/기기에서 중복 접속 중이라 마정석을 사용할 수 없습니다. 새로고침 후 다시 시도해 주세요." };
    }
    if (supabase && (state.authenticated || state.userId)) {
      // 직전에 사냥 등으로 획득한 마정석이 있으면 먼저 서버에 반영
      await syncEarnedMagicStonesToCloud();
      try {
        const { data, error } = await supabase.rpc("myworld_spend_magic_stone", {
          p_amount: cost,
          p_reason: reason,
          p_request_id: makeClientUuid()
        });
        if (error || !data?.ok) {
          const code = data?.error || error?.message || "SERVER_ERROR";
          if (code === "INSUFFICIENT_STONES") {
            const srvBal = Number(data?.stoneBalance ?? 0);
            state.cloudMagicStone = srvBal;
            state.player.consumables.magicStone = srvBal;
            updateHUD();
            saveLocal();
            return { ok: false, error: `💎 서버 보유 마정석이 부족합니다! (필요: ${cost.toLocaleString()}개 / 서버 보유: ${srvBal.toLocaleString()}개)` };
          }
          return { ok: false, error: `💎 마정석 차감 실패: ${code}` };
        }
        const afterBal = Number.isFinite(Number(data.stoneBalance)) ? Number(data.stoneBalance) : Math.max(0, curStones - cost);
        state.player.consumables.magicStone = afterBal;
        state.cloudMagicStone = afterBal;
        updateHUD();
        saveLocal();
        return { ok: true, stoneBalance: afterBal };
      } catch (err) {
        return { ok: false, error: `💎 마정석 차감 오류: ${err?.message || "네트워크 오류"}` };
      }
    }
    // 비로그인 로컬 모드 폴백 (로그인 기록이 전혀 없는 순수 게스트 전용)
    state.player.consumables.magicStone = Math.max(0, curStones - cost);
    updateHUD();
    saveLocal();
    return { ok: true, stoneBalance: state.player.consumables.magicStone };
  }

  async function syncProfileToSupabase() {
    if (dupSessionBlocked || !state.authenticated || !supabase || !state.player?.created) return;
    await syncEarnedMagicStonesToCloud();
    try {
      const p = state.player;
      const d = calcDerivedStats(p, isInGpsLocalBuff(), getWalkBuffMult());
      const saveRes = await supabase.rpc("myworld_save_player_state", {
        p_state: {
          charName: p.charName,
          charClass: p.charClass || "valkyrie_knight",
          gender: p.gender || "female",
          level: p.level || 1,
          exp: p.exp || 0,
          statPoints: p.statPoints || 0,
          stats: p.stats || { str: 10, vit: 10, agi: 10, int: 10 },
          hp: Math.round(p.hp ?? d.maxHp),
          maxHp: Math.round(d.maxHp),
          mp: Math.round(p.mp ?? d.maxMp),
          maxMp: Math.round(d.maxMp),
          gold: Math.round(p.gold || 0),
          equipment: p.equipment || { weapon: null, armor: null, helmet: null, ring: null },
          inventory: Array.isArray(p.inventory) ? p.inventory : [],
          consumables: p.consumables || {},
          totalKills: p.totalKills || 0,
          totalConquests: p.totalConquests || 0,
          flagPreset: p.flagPreset || "🚩",
          flagImage: p.flagImage || null,
          mounted: Boolean(p.mounted),
          hasHorseReins: Boolean(p.hasHorseReins),
          extraState: {
            hairStyle: p.hairStyle || null,
            soulshotEnabled: p.soulshotEnabled !== false,
            greenBuffUntil: p.greenBuffUntil || 0,
            braveBuffUntil: p.braveBuffUntil || 0,
            redPotionGift1: Boolean(p.redPotionGift1),
            protectBuyDay: p.protectBuyDay || null,
            walkDay: p.walkDay || null,
            walkDayM: Math.round(p.walkDayM || 0),
            hasDragonReins: Boolean(p.hasDragonReins),
            dragonMounted: Boolean(p.dragonMounted),
            islandHidden: Boolean(p.islandHidden), // 🏝️ 휴양의 집 휴식 중 (다른 유저에게 안 보임)
            expCurveV: Number(p.expCurveV || 0),
            missionState: state.missionState || null,
            castleWarehouse: ensureCastleWarehouse(p),
            abyssMaterials: p.abyssMaterials || { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 },
            oceanState: ensureOceanState(p),
            coastalFootholdClaimed: Boolean(p.coastalFootholdClaimed),
            cornKg: Math.max(0, Math.floor(Number(p.cornKg || 0))),
            dubaiOilBbl: Math.max(0, Math.floor(Number(p.dubaiOilBbl || 0)))
          },
          lastLat: state.pos?.lat || null,
          lastLng: state.pos?.lng || null
        }
      });
      // v0.174: 서버 저장 실패를 숨기지 않고 알림 — 저장이 안 되면 다른 유저에게 내 캐릭터가 보이지 않음
      const failMsg = saveRes?.error?.message || (saveRes?.data && saveRes.data.ok === false ? (saveRes.data.error || "서버가 저장을 거부했습니다") : null);
      if (failMsg) {
        console.warn("[MyWorld] 캐릭터 서버 저장 실패:", failMsg, saveRes);
        if (!state.profileSaveWarned) {
          state.profileSaveWarned = true;
          showBanner(`⚠️ 캐릭터가 서버에 저장되지 않았습니다 (${failMsg}). 이 상태에서는 다른 유저에게 내 캐릭터가 보이지 않습니다. 운영자에게 이 메시지를 알려 주세요.`, 12000);
        }
      } else {
        state.profileSaveWarned = false;
      }
    } catch (err) {
      console.warn("[MyWorld] 캐릭터 서버 저장 오류:", err);
    }
  }

  function hydratePlayerFromCloudRow(row) {
    // v0.182: 존재하지 않는 createCharacter()를 호출해 새 기기에서 서버 캐릭터를 불러올 때마다 오류
    //         → (예전엔 오류를 조용히 삼켜) 캐릭터 생성 화면이 뜨던 "PC↔모바일 캐릭터 실종"의 진짜 원인
    const base = createNewCharacter(row.char_name || "발키리", row.char_class || "valkyrie_knight", row.gender || "female");
    const extra = (row.extra_state && typeof row.extra_state === "object") ? row.extra_state : {};
    const hasCloudInv = Array.isArray(row.inventory) && row.inventory.length > 0;
    const hasCloudEquip = row.equipment && typeof row.equipment === "object" && Object.keys(row.equipment).length > 0;
    const hasCloudStats = row.stats && typeof row.stats === "object" && Object.keys(row.stats).length > 0;
    const hasCloudCons = row.consumables && typeof row.consumables === "object" && Object.keys(row.consumables).length > 0;
    state.cloudMagicStone = Math.max(0, Math.floor(Number((hasCloudCons ? row.consumables?.magicStone : 0) || 0)));

    return {
      ...base,
      created: true,
      charName: row.char_name || base.charName,
      charClass: row.char_class || base.charClass,
      gender: row.gender || base.gender,
      hairStyle: extra.hairStyle || base.hairStyle || null,
      level: Math.max(1, Number(row.level || 1)),
      exp: Math.max(0, Number(row.exp || 0)),
      statPoints: Math.max(0, Number(row.stat_points ?? 0)),
      stats: hasCloudStats ? row.stats : base.stats,
      hp: Math.max(1, Number(row.hp || base.hp)),
      mp: Math.max(0, Number(row.mp ?? base.mp)),
      gold: Math.max(0, Number(row.gold || 0)),
      equipment: hasCloudEquip ? row.equipment : base.equipment,
      inventory: hasCloudInv ? row.inventory : base.inventory,
      consumables: hasCloudCons ? row.consumables : base.consumables,
      totalKills: Math.max(0, Number(row.total_kills || 0)),
      totalConquests: Math.max(0, Number(row.total_conquests || 0)),
      flagPreset: row.flag_preset || "🚩",
      flagImage: row.flag_image || null,
      mounted: Boolean(row.is_mounted),
      hasHorseReins: Boolean(row.has_horse_reins),
      soulshotEnabled: extra.soulshotEnabled !== false,
      greenBuffUntil: Number(extra.greenBuffUntil || 0),
      braveBuffUntil: Number(extra.braveBuffUntil || 0),
      redPotionGift1: Boolean(extra.redPotionGift1 || base.redPotionGift1),
      protectBuyDay: extra.protectBuyDay || base.protectBuyDay || null,
      walkDay: extra.walkDay || null,
      walkDayM: Math.max(0, Number(extra.walkDayM || 0)),
      hasDragonReins: Boolean(extra.hasDragonReins),
      dragonMounted: Boolean(extra.hasDragonReins && extra.dragonMounted),
      expCurveV: Number(extra.expCurveV || 0),
      castleWarehouse: (extra.castleWarehouse && typeof extra.castleWarehouse === "object")
        ? {
            gears: Array.isArray(extra.castleWarehouse.gears) ? extra.castleWarehouse.gears : [],
            consumables: (extra.castleWarehouse.consumables && typeof extra.castleWarehouse.consumables === "object") ? extra.castleWarehouse.consumables : {}
          }
        : { gears: [], consumables: {} },
      abyssMaterials: (extra.abyssMaterials && typeof extra.abyssMaterials === "object")
        ? {
            iceCrystal: Math.max(0, Math.floor(Number(extra.abyssMaterials.iceCrystal || 0))),
            frozenSoul: Math.max(0, Math.floor(Number(extra.abyssMaterials.frozenSoul || 0))),
            abyssHeart: Math.max(0, Math.floor(Number(extra.abyssMaterials.abyssHeart || 0)))
          }
        : { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 },
      oceanState: (extra.oceanState && typeof extra.oceanState === "object") ? extra.oceanState : null,
      coastalFootholdClaimed: Boolean(extra.coastalFootholdClaimed),
      cornKg: Math.max(0, Math.floor(Number(extra.cornKg || 0))),
      dubaiOilBbl: Math.max(0, Math.floor(Number(extra.dubaiOilBbl || 0)))
    };
  }

  async function trySupabaseAuth() {
    if (!isConfigured || !supabase) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;
      state.authenticated = true;
      state.userId = session.user.id;
      state.accessToken = session.access_token || null;
      supabase.auth.onAuthStateChange((_ev, s) => {
        if (s?.access_token) state.accessToken = s.access_token;
      });
      const userEmail = (session.user.email || "").toLowerCase();
      state.isAdmin = ADMIN_EMAILS.includes(userEmail);

      // ⛔ 서버(Supabase) 단일 세션 락 검증 — 다른 브라우저·시크릿창·PC↔모바일 이중 접속 최초 진입 즉시 차단!
      const devLabel = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "모바일" : "PC 웹";
      // "강제 종료 후 접속"을 누르고 새로고침한 탭은 이번 진입에서 바로 세션을 가져옵니다.
      let forceClaim = false;
      try { forceClaim = sessionStorage.getItem("mw_force_claim") === "1"; sessionStorage.removeItem("mw_force_claim"); } catch (_) {}
      const { data: claimRes } = await supabase.rpc("myworld_claim_session", {
        p_session_token: MY_TAB_ID,
        p_device_label: devLabel,
        p_force: forceClaim
      });
      if (claimRes && !claimRes.ok && claimRes.duplicate) {
        activateDuplicateBlock(
          `${claimRes.error || "⛔ 이미 다른 창/기기에서 이 계정으로 접속 중입니다!"}<br><br>` +
          "골드·아이템 데이터 보호를 위해 동일 계정의 이중 접속은 최초 진입 시 차단됩니다.<br>" +
          "기존 창/기기를 닫은 뒤 다시 접속하거나, 비정상 종료된 경우 아래 <strong>강제 종료 후 접속</strong> 버튼을 눌러 주세요."
        );
        return;
      }

      if (state.isAdmin) {
        map.setMinZoom(3); // 관리자는 지구 전체 줌아웃 가능!
        showBanner("👑 ADMIN 전지구 모드 활성화! 지구상 모든 영지 시야 개방 · 무제한 이동 · 전지구 워프 가능", 5500);
      }

      // PC ↔ 모바일 단일 캐릭터 + 인게임 골드(gold_balance, 최초 0 골드) 클라우드 동기화
      // (게임 중에는 economy_accounts 골드를 건드리지 않고, 마이페이지에서 골드 ↔ 골드 환전!)
      // 🛡️ 캐릭터 조회가 일시적으로 실패하면(네트워크·토큰 갱신 지연) 새 캐릭터 생성으로 넘어가 기존 캐릭터를
      //    덮어쓰는 일이 없도록 재시도하고, 끝내 실패하면 생성 화면을 막습니다.
      let cloudRow = null;
      let cloudErr = null;
      for (let attempt = 0; attempt < 4; attempt++) {
        const res = await supabase.from("myworld_players").select("*").eq("user_id", state.userId).maybeSingle();
        cloudRow = res.data || null;
        cloudErr = res.error || null;
        if (!cloudErr) break;
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
      if (cloudErr) {
        state.cloudLoadFailed = true;
        return;
      }
      const isCloudDeleted = Boolean(cloudRow?.extra_state?.charDeleted === true);
      state.cloudHasChar = Boolean(cloudRow?.char_name && !isCloudDeleted);
      state.authEmail = userEmail;

      if (cloudRow && !isCloudDeleted && typeof cloudRow.gold_balance === "number") {
        state.gpBalance = Math.max(0, Number(cloudRow.gold_balance));
      } else {
        state.gpBalance = 0; // 최초 접속 또는 캐릭터 삭제 후 0 골드 시작!
      }

      const sameLocalUser = Boolean(state.localSavedUserId && state.localSavedUserId === state.userId);
      if (cloudRow && cloudRow.char_name && !isCloudDeleted) {
        // 🔒 1계정 1캐릭터 원칙 (서버 단일 원본):
        // 다른 기기/브라우저 로컬 캐시에 엉뚱한 이름의 캐릭터(예: Mari vs 원토리)가 남아있어도
        // 절대로 로컬 캐릭터로 서버를 덮어쓰지 않고, 무조건 서버 캐릭터를 최우선 로드!
        const cloudUpdatedMs = cloudRow.updated_at ? new Date(cloudRow.updated_at).getTime() : 0;
        const cloudHasFullInv = Array.isArray(cloudRow.inventory) && cloudRow.inventory.length > 0;
        const sameCharName = Boolean(
          state.player?.created
          && state.player?.charName
          && String(state.player.charName).trim() === String(cloudRow.char_name).trim()
        );
        const localHasSameChar = sameLocalUser && sameCharName;
        const localLv = Number(state.player?.level || 1);
        const cloudLv = Number(cloudRow.level || 1);
        const localExp = Number(state.player?.exp || 0);
        const cloudExp = Number(cloudRow.exp || 0);
        const localIsStronger = localHasSameChar && (localLv > cloudLv || (localLv === cloudLv && localExp > cloudExp));

        if (localIsStronger || (localHasSameChar && (!cloudHasFullInv || (state.localSavedAt > cloudUpdatedMs + 5000 && localLv >= cloudLv)))) {
          await syncProfileToSupabase();
        } else {
          // 로컬에 다른 계정 또는 다른 이름의 옛날 캐릭터가 남아있으면 즉시 폐기하고 서버 캐릭터로 통일!
          state.player = hydratePlayerFromCloudRow(cloudRow);
          if (applyExpCurveMigration()) scheduleCloudPlayerSave();
          if (cloudRow.extra_state?.missionState) {
            state.missionState = cloudRow.extra_state.missionState;
          }
          if (cloudRow.last_lat && cloudRow.last_lng && !localHasSameChar) {
            state.pos.lat = Number(cloudRow.last_lat);
            state.pos.lng = Number(cloudRow.last_lng);
          }
          saveLocal(true);
        }
        $("charCreateModal")?.classList.remove("open");
      } else {
        // 서버에 캐릭터가 없는 신규/삭제·초기화 계정: 다른 기기·게스트 로컬 캐시로 자동 복구/생성 금지!
        if (!sameLocalUser || cloudRow?.extra_state?.charDeleted === true) {
          state.player = null;
          state.territories = {};
          state.structures = [];
          try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
        } else if (state.player?.created) {
          await syncProfileToSupabase();
        }
      }

      // Migrate local territories owned by "local_player" to authenticated userId
      Object.values(state.territories).forEach((t) => {
        if (t.ownerId === "local_player") t.ownerId = state.userId;
      });
      state.structures.forEach((s) => {
        if (s.ownerId === "local_player") s.ownerId = state.userId;
        const t = state.territories[s.tileKey];
        if (t && t.ownerId === state.userId && !s.isAiDefense && !s.fromDbRemote && !String(s.ownerId || "").startsWith("rival_")) {
          s.ownerId = state.userId;
        }
      });

      await syncPublicTerritoriesAndAlerts();
      if (state.isAdmin) {
        ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
        updateHUD();
      }

      // Supabase Realtime: 내 영지 경보 + 상대방 시설(타워 등) + 실시간 유저 위치/PvP HP 동기화!
      supabase
        .channel(`myworld_live_${state.userId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "myworld_alerts", filter: `user_id=eq.${state.userId}` }, () => {
          syncPublicTerritoriesAndAlerts();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "myworld_structures" }, () => {
          // v0.225 Egress 절감: 시설 변경마다 전 영지를 다시 받지 않고 15초에 최대 1번으로 묶음
          scheduleTerritorySync();
        })
        // v0.225 Egress 절감: myworld_players 실시간 구독 제거 — 위치 저장(1.5초마다)마다 깃발 이미지·인벤토리까지 든
        //   전체 행이 모든 접속자에게 전송되어 전송량 대부분을 차지했음. 주변 유저는 위치 동기화 조회로 충분히 갱신됨.
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "myworld_combat_logs", filter: `target_user_id=eq.${state.userId}` }, (payload) => {
          handleIncomingPvpCombatLog(payload.new);
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "myworld_gear_market" }, (payload) => {
          if (payload.eventType === "INSERT" && payload.new?.status === "open") {
            seenMarketIds.add(payload.new.id);
            showGlobalTradeAd(payload.new);
          }
          fetchGlobalMarketListings(false);
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "myworld_world_bosses" }, (payload) => {
          syncWorldBossState(payload.eventType === "INSERT");
        })
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "myworld_guild_alerts" }, (payload) => {
          handleIncomingGuildAlert(payload.new);
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "myworld_guild_members" }, () => {
          syncMyGuildState(false);
        })
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "myworld_guild_parcels", filter: `recipient_id=eq.${state.userId}` }, (payload) => {
          handleIncomingGuildParcel(payload.new);
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "myworld_war_declarations" }, (payload) => {
          if (payload.new) applyServerWarRow(payload.new);
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "myworld_active_sessions", filter: `user_id=eq.${state.userId}` }, (payload) => {
          if (payload.new?.session_token && payload.new.session_token !== MY_TAB_ID) {
            activateDuplicateBlock(
              `⛔ 다른 창/기기(${payload.new.device_label || "외부 기기"})에서 이 계정으로 접속하여 현재 창이 자동 종료되었습니다!<br><br>` +
              "골드·아이템 보호를 위해 이 창의 모든 저장이 즉시 중단되었습니다."
            );
          }
        })
        .subscribe();

      // ⚔️ 실시간 공성 병기·경비대 소환 및 레이드 포격 공유 Broadcast 채널 (DB Egress 0)
      if (!siegeLiveChannel) {
        siegeLiveChannel = supabase
          .channel("myworld_siege_live", { config: { broadcast: { self: false } } })
          .on("broadcast", { event: "summoned_units" }, ({ payload }) => handleRemoteSummonedUnits(payload))
          .on("broadcast", { event: "unit_fire" }, ({ payload }) => handleRemoteUnitFire(payload))
          .on("broadcast", { event: "boss_fire" }, ({ payload }) => handleRemoteBossFire(payload))
          .subscribe();
      }
      fetchGlobalMarketListings(false);
      syncWorldBossState(false);
      syncMyGuildState(false);
      syncActiveWarDeclarations();
    } catch (err) {
      // v0.180: 계정 동기화 도중 오류가 나면 조용히 넘어가 "캐릭터 없음"으로 오인 → 생성 화면이 뜨던 경로 차단
      console.warn("[MyWorld] 계정 캐릭터 동기화 오류:", err);
      state.authSyncError = String(err?.message || err || "알 수 없는 오류");
      if (state.authenticated && !state.player?.created) state.cloudLoadFailed = true;
    }
  }

  // ============================================================
  // UI Helpers (Single-Slot Global Notify Queue, Floating Damage, VFX, Screen Shake)
  // ============================================================
  const globalNotify = initGlobalNotify();

  function showFrontToast(msg, kind = "info", duration = 3600) {
    if (!msg) return;
    globalNotify.push(msg, kind, duration);
  }

  function inferToastKind(msg) {
    const s = String(msg || "");
    if (/[⛔❌]/.test(s) || /(연결 끊김|오류|실패|불가|거부|차단)/.test(s)) return "error";
    if (/[⚠️🔒⏳]/.test(s) || /(부족|주의|경보|위험|필요|대기|없습니다)/.test(s)) return "warning";
    if (/[✅🎉🎁💰💸👑🛒📢⬆️🔧🎆🏆]/.test(s) || /(완료|성공|획득|구매|수령|저장|장착|복용|탑승|점령|승선)/.test(s)) return "success";
    return "info";
  }

  function showBanner(msg, duration = 3800, toastKind = null) {
    if (!msg) return;
    // 단일 슬롯 우선순위 큐 기반 통합 글로벌 알림 배너로 일원화 (중복·다중 스택 금지)
    globalNotify.push(msg, toastKind || inferToastKind(msg), duration);
  }

  function notifyError(msg) {
    SFX.error();
    globalNotify.push(msg, "error", 4400);
  }

  function notifySpend(actionLabel, costGp, sfxKey = "buy") {
    if (SFX[sfxKey]) SFX[sfxKey]();
    showBanner(`💸 ${actionLabel} (-${Number(costGp).toLocaleString()} 골드 인출 · 잔여 ${Math.floor(state.gpBalance).toLocaleString()} 골드)`, 4500, "ok");
  }

  function updateBannerDefault() {
    const el = $("topBanner");
    if (!el) return;
    const curTile = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
    const terr = state.territories[curTile.key];
    const isLocalBuff = curTile.key === state.gps.tileKey;
    const tMeta = TERRAIN_META[terr?.terrainType || "LAND"];
    const lenKm = (getTileLengthMeters(state.pos.lat, TILE_ZOOM) / 1000).toFixed(2);
    const ownerTag = terr?.ownerId === state.userId
      ? (terr.isCapital ? "👑 내 본진(수도)" : "🏰 내 영지")
      : (terr?.isRivalPlayer ? `⚔️ ${terr.ownerName} 영지` : `👹 AI T${terr?.tier || 1} 영지`);
    el.textContent = `${ownerTag} · ${tMeta.icon} ${tMeta.label} (${lenKm}km)${isLocalBuff ? " · 📍GPS 2배 버프!" : ""}`;
  }

  function floatText(lat, lng, text, color = "#fde047") {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const el = document.createElement("div");
    el.className = "float-txt";
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y - 18}px`;
    el.style.color = color;
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  function spawnBurst(lat, lng, color, size = 110) {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const el = document.createElement("div");
    el.className = "vfx-burst";
    el.style.cssText = `left:${pt.x}px;top:${pt.y}px;width:${size}px;height:${size}px;background:radial-gradient(circle, ${color}cc 0%, ${color}33 55%, transparent 72%);`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 380);
  }

  // v0.480: 구형 DOM 원호 → HD 캔버스 검기 (combat-fx.js)
  function spawnSlashArc(lat, lng, color = "#fde68a") {
    try { fxSlashMark(lat, lng, color); } catch (_) {}
  }

  function shakeMap(big = false) {
    const cls = big ? "shake-lg" : "shake-sm";
    document.body.classList.remove("shake-sm", "shake-lg");
    void document.body.offsetWidth;
    document.body.classList.add(cls);
    setTimeout(() => document.body.classList.remove(cls), 300);
  }

  function isInGpsLocalBuff() {
    const cur = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
    return cur.key === state.gps.tileKey;
  }

  // ============================================================
  // 🚶 도보 원정 모드 (Walk Mode) — 적용자: Claude (v0.145)
  //  - 실제 GPS 위치를 계속 송신(watchPosition)하며 직접 걸어서 사냥하는 모드
  //  - 공격력·방어력 ×2.0 → 이번 원정에서 걸은 거리 2km에 ×4.0 도달 (GPS 2배와 중복 X, 큰 쪽 적용)
  //  - 말 탑승 불가 · 캐릭터는 실제 위치 반경 60m 안에서만 움직임(몬스터 추격 포함)
  //  - 이동 거리 100m마다 100 골드 (하루 최대 10km = 10,000 골드)
  //  - 어뷰징 방지: 시속 20km 초과 구간은 거리·골드 무효 + 1분간 버프 중지, GPS 정확도 50m 초과 측정값 무시,
  //    45초 이상 위치 송신이 끊기면 버프 일시 중지
  // ============================================================
  var WALK_MAX_SPEED_KMH = 20;
  var WALK_DAILY_CAP_M = 10000;
  var WALK_GOLD_PER_STEP = 100;   // 100m당 골드
  var WALK_STEP_M = 100;
  var WALK_BUFF_MIN = 2;
  var WALK_BUFF_MAX = 4;
  var WALK_BUFF_FULL_M = 2000;    // 이번 원정 누적 2km에 ×4.0
  var WALK_LEASH_M = 60;          // 실제 위치에서 캐릭터가 벗어날 수 있는 거리
  var WALK_STALE_MS = 45000;
  var WALK_MAX_ACC_M = 50;
  var WALK_MIN_SEG_M = 8;         // GPS 흔들림 무시
  var WALK_OVERSPEED_PAUSE_MS = 60000;
  var walkState = null;

  function getWalkBuffMult() {
    const w = walkState;
    if (!w || !w.on || !w.lastFixAt) return 1;
    const now = Date.now();
    if (now - w.lastFixAt > WALK_STALE_MS) return 1;
    if (now < (w.overSpeedUntil || 0)) return 1;
    const r = Math.min(1, (w.sessionM || 0) / WALK_BUFF_FULL_M);
    return Math.round((WALK_BUFF_MIN + (WALK_BUFF_MAX - WALK_BUFF_MIN) * r) * 10) / 10;
  }

  function isWalkModeOn() {
    return Boolean(walkState && walkState.on);
  }

  function getWalkTodayM() {
    const p = state.player;
    if (!p) return 0;
    const today = getTodayDateKey();
    if (p.walkDay !== today) { p.walkDay = today; p.walkDayM = 0; }
    return Math.max(0, Number(p.walkDayM || 0));
  }

  function renderWalkHud() {
    const el = $("walkHud");
    const badge = $("walkBadge");
    const on = isWalkModeOn();
    if (badge) { badge.textContent = on ? "ON" : "OFF"; badge.className = `slot-badge ${on ? "green" : "blue"}`; }
    document.body.classList.toggle("walk-mode", on);
    if (!el) return;
    if (!on) { el.classList.remove("open"); return; }
    const w = walkState;
    const mult = getWalkBuffMult();
    const todayKm = (getWalkTodayM() / 1000).toFixed(2);
    const now = Date.now();
    let status = `⚔️🛡️ ×${mult.toFixed(1)}`;
    if (!w.lastFixAt) status = "📡 위치 수신 대기 중...";
    else if (now < (w.overSpeedUntil || 0)) status = `🚗 시속 ${WALK_MAX_SPEED_KMH}km 초과 — 버프 중지 ${Math.ceil(((w.overSpeedUntil || 0) - now) / 1000)}초`;
    else if (now - w.lastFixAt > WALK_STALE_MS) status = "📡 위치 송신 끊김 — 버프 일시 중지";
    el.innerHTML = `
      <div class="walk-hud-title">🚶 도보 원정 모드 <span>${status}</span></div>
      <div class="walk-hud-row">이번 원정 ${(w.sessionM / 1000).toFixed(2)}km · 시속 ${w.speedKmh.toFixed(1)}km</div>
      <div class="walk-hud-bar"><div style="width:${Math.min(100, (getWalkTodayM() / WALK_DAILY_CAP_M) * 100)}%"></div></div>
      <div class="walk-hud-row">오늘 보상 ${todayKm} / ${WALK_DAILY_CAP_M / 1000}km · 🪙 +${(Math.floor(getWalkTodayM() / WALK_STEP_M) * WALK_GOLD_PER_STEP).toLocaleString()}</div>`;
    el.classList.add("open");
  }

  function startWalkMode() {
    if (!state.player?.created) return;
    if (!navigator.geolocation) return notifyError("이 기기는 GPS 위치 송신을 지원하지 않아 도보 원정 모드를 켤 수 없습니다.");
    if (state.player.mounted) {
      state.player.mounted = false;
      state.horseDistAccM = 0;
      if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
    }
    if (state.player.dragonMounted) setDragonMounted(false);
    walkState = { on: true, watchId: null, anchor: null, sessionM: 0, payAccM: 0, lastFixAt: 0, speedKmh: 0, overSpeedUntil: 0, lastWarnAt: 0, first: true };
    walkState.watchId = navigator.geolocation.watchPosition(onWalkFix, onWalkFixError, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
    SFX.mount();
    showBanner(`🚶 도보 원정 모드 ON! 실제로 걸으면 공격력·방어력 ×${WALK_BUFF_MIN} → 2km 걸으면 ×${WALK_BUFF_MAX} · 100m당 ${WALK_GOLD_PER_STEP} 골드 (하루 ${WALK_DAILY_CAP_M / 1000}km까지 · 말 탑승 불가)`, 7000, "ok");
    renderWalkHud();
    updateHUD();
  }

  function stopWalkMode(reason) {
    if (!walkState) return;
    if (walkState.watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(walkState.watchId);
    const km = (walkState.sessionM / 1000).toFixed(2);
    walkState = null;
    renderWalkHud();
    updateHUD();
    saveLocal();
    showBanner(reason || `🚶 도보 원정 모드 OFF (이번 원정 ${km}km)`, 4500);
  }

  function onWalkFixError(err) {
    if (!isWalkModeOn()) return;
    if (err && err.code === 1) {
      stopWalkMode("⛔ 위치 권한이 거부되어 도보 원정 모드를 종료했습니다.");
    }
  }

  function onWalkFix(pos) {
    const w = walkState;
    if (!w || !w.on || !state.player) return;
    const c = pos.coords || {};
    const lat = c.latitude, lng = c.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (Number(c.accuracy || 0) > WALK_MAX_ACC_M) {
      // 정확도 낮은 측정값은 거리·버프 계산에서 제외
      renderWalkHud();
      return;
    }
    const ts = Number(pos.timestamp || Date.now());
    const prevTile = state.gps.tileKey;
    state.gps.lat = lat;
    state.gps.lng = lng;
    state.gps.tileKey = latLngToTile(lat, lng, TILE_ZOOM).key;
    state.gps.active = true;

    if (w.first) {
      // 첫 수신: 캐릭터를 실제 위치로 이동
      w.first = false;
      w.anchor = { lat, lng, ts };
      w.lastFixAt = Date.now();
      if (distMeters(state.pos.lat, state.pos.lng, lat, lng) > WALK_LEASH_M) {
        teleportPlayerTo(lat, lng, null);
      }
      renderWalkHud();
      updateHUD();
      return;
    }

    const a = w.anchor;
    const segM = distMeters(a.lat, a.lng, lat, lng);
    const dt = Math.max(0.001, (ts - a.ts) / 1000);
    w.lastFixAt = Date.now();
    if (segM >= WALK_MIN_SEG_M) {
      const kmh = (segM / dt) * 3.6;
      w.speedKmh = kmh;
      if (kmh > WALK_MAX_SPEED_KMH) {
        // 차량·순간이동 의심 구간: 거리·골드 무효, 1분간 버프 중지
        w.overSpeedUntil = Date.now() + WALK_OVERSPEED_PAUSE_MS;
        if (Date.now() - w.lastWarnAt > 15000) {
          w.lastWarnAt = Date.now();
          notifyError(`🚗 시속 ${kmh.toFixed(0)}km 이동이 감지되었습니다! 도보 원정은 시속 ${WALK_MAX_SPEED_KMH}km 이내만 인정됩니다. (이 구간 거리·골드 무효 · 1분간 버프 중지)`);
        }
      } else {
        w.sessionM += segM;
        const todayM = getWalkTodayM();
        const add = Math.max(0, Math.min(segM, WALK_DAILY_CAP_M - todayM));
        if (add > 0) {
          state.player.walkDayM = todayM + add;
          w.payAccM += add;
          if (w.payAccM >= WALK_STEP_M) {
            const steps = Math.floor(w.payAccM / WALK_STEP_M);
            w.payAccM -= steps * WALK_STEP_M;
            const gold = steps * WALK_GOLD_PER_STEP;
            creditGp(gold, "myworld_walk_reward", `도보 원정 ${steps * WALK_STEP_M}m`);
            SFX.coin();
            floatText(state.pos.lat, state.pos.lng, `🚶 +${gold} 골드`, "#86efac");
            if (state.player.walkDayM >= WALK_DAILY_CAP_M) {
              showBanner(`🏁 오늘 도보 원정 보상 한도(${WALK_DAILY_CAP_M / 1000}km · ${(WALK_DAILY_CAP_M / WALK_STEP_M * WALK_GOLD_PER_STEP).toLocaleString()} 골드)를 모두 받았습니다! 버프는 계속 유지됩니다.`, 6000, "ok");
            }
            saveLocal();
          }
        }
      }
      w.anchor = { lat, lng, ts };
    } else {
      w.speedKmh = Math.min(w.speedKmh, (segM / dt) * 3.6);
    }

    // 캐릭터를 실제 위치로 걸어가게 (추격 중이 아니면)
    const farM = distMeters(state.pos.lat, state.pos.lng, lat, lng);
    if (farM > 150) {
      teleportPlayerTo(lat, lng, null);
    } else if (!state.pendingTarget && farM > 3) {
      state.pos.targetLat = lat;
      state.pos.targetLng = lng;
    }
    if (prevTile !== state.gps.tileKey) ensureSurroundingTerritories(lat, lng);
    renderWalkHud();
    updateHUD();
  }

  // 도보 모드: 실제 위치 반경 밖으로 끌려가면 추격 취소 후 복귀
  function walkLeashTick() {
    if (!isWalkModeOn() || !walkState.lastFixAt) return;
    const d = distMeters(state.pos.lat, state.pos.lng, state.gps.lat, state.gps.lng);
    if (d > WALK_LEASH_M + 5) {
      state.pendingTarget = null;
      state.pos.targetLat = state.gps.lat;
      state.pos.targetLng = state.gps.lng;
    }
  }

  // ============================================================
  // 🐉 드래곤 고삐 (Dragon Mount) — 적용자: Claude (v0.149)
  //  - 구매: 영지 10개 이상 보유 영주만, 🧙‍♂️ 희귀 아이템 상인에게 💎 마정석 500개
  //  - 비행: 시속 100 km/h (도보 20 × 5), 물 위도 날아서 통과, 10m당 10 골드 소모(부족 시 자동 하차)
  //  - 화염 공격: 탑승 중 모든 일반·스킬 공격이 화염 브레스(피해 ×1.5, 사거리 최소 20m)
  //  - 공성 가능 (캐슬·타워·경비대 공격 모두 허용) · 말과 동시 탑승 불가 · 도보 원정 모드에서 탑승 불가
  // ============================================================
  var DRAGON_REINS_STONE_COST = 500;
  var DRAGON_MIN_TERRITORIES = 10;
  var DRAGON_SPEED_MULT = 5;          // 20 km/h × 5 = 100 km/h
  var DRAGON_GOLD_PER_10M = 10;
  var DRAGON_FIRE_MULT = 1.5;
  var DRAGON_FIRE_RANGE_M = 20;
  var DRAGON_FRAME_ROOT = "../assets/images/worldmap/monsters/dragon_black/";

  function getDragonMountFrameUrl(tick) {
    const attacking = state.pos.anim === "attack" && Date.now() < (state.pos.animUntil || 0);
    if (attacking) return `${DRAGON_FRAME_ROOT}attack_${String(Math.floor(tick / 2) % 6).padStart(3, "0")}.png`;
    return `${DRAGON_FRAME_ROOT}idle_${String(Math.floor(tick / 2) % 8).padStart(3, "0")}.png`;
  }

  function countMyTerritories() {
    return Object.values(state.territories || {}).filter((t) => t && t.ownerId === state.userId).length;
  }

  function setDragonMounted(on) {
    const p = state.player;
    if (!p) return;
    const clubUnder = on ? getNightclubAt(state.pos.lat, state.pos.lng, 8) : null;
    if (on && !state.isAdmin && clubUnder && nightclubApi?.isEntered?.(clubUnder.tileKey)) {
      notifyError("🪩 나이트클럽 안에서는 드래곤에 탑승할 수 없습니다!");
      return;
    }
    p.dragonMounted = Boolean(on);
    resetDragonHeading();
    if (p.dragonMounted) {
      p.mounted = false;
      p.sailing = false;
      state.horseDistAccM = 0;
    }
    state.dragonDistAccM = 0;
    if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
    lastPlayerVisualMode = null;
    updateHUD();
    saveLocal();
    // 다른 유저 화면에도 드래곤 탑승/하차가 바로 보이도록 서버에 즉시 반영 (v0.168)
    syncProfileToSupabase().then(() => syncLiveMultiplayerPresence(true)).catch(() => {});
  }

  // 드래곤 탑승 중 공격 = 화염 브레스 (연출 + 피해 배율 반환)
  function dragonFireMult(toLat, toLng) {
    if (!state.player?.dragonMounted || state.isDead) return 1;
    if (Number.isFinite(toLat) && Number.isFinite(toLng)) spawnDragonFire(state.pos.lat, state.pos.lng, toLat, toLng);
    return DRAGON_FIRE_MULT;
  }

  function spawnDragonFire(fromLat, fromLng, toLat, toLng) {
    try {
      const a = map.latLngToContainerPoint([fromLat, fromLng]);
      const b = map.latLngToContainerPoint([toLat, toLng]);
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const proj = document.createElement("div");
      proj.className = "dragon-fireball";
      proj.style.cssText = `left:${a.x}px;top:${a.y - 18}px;transform:translate(-50%,-50%) rotate(${angle}deg);`;
      map.getContainer().appendChild(proj);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        proj.style.left = `${b.x}px`;
        proj.style.top = `${b.y}px`;
      }));
      setTimeout(() => {
        proj.remove();
        spawnBurst(toLat, toLng, "#f97316", 70);
      }, 280);
      if (SFX.fire) SFX.fire();
    } catch (_) {}
  }

  async function buyDragonReins() {
    const p = state.player;
    if (!p) return;
    if (p.hasDragonReins) return showBanner("🐉 이미 드래곤 고삐를 보유하고 있습니다! 하단 🐉 버튼으로 탑승하세요.");
    const owned = countMyTerritories();
    if (owned < DRAGON_MIN_TERRITORIES) {
      return notifyError(`🐉 드래곤 고삐는 영지 ${DRAGON_MIN_TERRITORIES}개 이상을 보유한 영주만 구매할 수 있습니다! (현재 ${owned}개)`);
    }
    const spent = await spendMagicStoneViaCloud(DRAGON_REINS_STONE_COST, "dragon_reins");
    if (!spent.ok) return notifyError(spent.error);
    p.hasDragonReins = true;
    SFX.enchantOk();
    showBanner(`🐉 드래곤 고삐 구매 완료! (💎 마정석 -${DRAGON_REINS_STONE_COST}개) 하단 🐉 버튼으로 탑승하세요 — 시속 100km · 화염 공격 · 공성 가능 · 10m당 ${DRAGON_GOLD_PER_10M} 골드`, 7000, "ok");
    updateHUD();
    saveLocal();
    syncProfileToSupabase();
  }

  function walkBlocksTarget(lat, lng) {
    if (!isWalkModeOn()) return false;
    if (!walkState.lastFixAt) {
      notifyError("📡 도보 원정 모드: 실제 위치를 수신하는 중입니다. 잠시만 기다려 주세요.");
      return true;
    }
    if (distMeters(state.gps.lat, state.gps.lng, lat, lng) > WALK_LEASH_M) {
      notifyError(`🚶 도보 원정 모드: 실제 내 위치 ${WALK_LEASH_M}m 안의 목표만 공격·이동할 수 있습니다. 직접 걸어서 더 가까이 가세요!`);
      return true;
    }
    return false;
  }

  // ============================================================
  // Territory Grid Initialization & Fog-of-War Resource Optimization
  // ============================================================
  function getActiveTileKeys() {
    const active = new Set();
    if (state.isAdmin) {
      Object.keys(state.territories).forEach((k) => active.add(k));
      return active;
    }
    const playerTileKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    active.add(playerTileKey); // 플레이어가 서 있는 타일은 절대 언로드하지 않음!
    const raidTileKey = getActiveRaidTileKey();
    if (raidTileKey) {
      active.add(raidTileKey);
      if (activeWorldBoss && distMeters(state.pos.lat, state.pos.lng, activeWorldBoss.lat, activeWorldBoss.lng) <= 900) {
        const rt = parseTileKey(raidTileKey);
        if (rt) getSurroundingTiles(rt.x, rt.y, 1, TILE_ZOOM).forEach((nb) => active.add(nb.key));
      }
    }
    const rallyTileKey = getActiveGuildSiegeRallyTileKey();
    if (rallyTileKey) {
      active.add(rallyTileKey);
      const gt = parseTileKey(rallyTileKey);
      const pt = parseTileKey(playerTileKey);
      if (gt && pt && Math.abs(gt.x - pt.x) <= 1 && Math.abs(gt.y - pt.y) <= 1) {
        getSurroundingTiles(gt.x, gt.y, 1, TILE_ZOOM).forEach((nb) => active.add(nb.key));
      }
    }
    // 🎫 기차 해외 진출 거점(아직 미점령)은 항상 표시 (v0.526)
    Object.values(state.territories).forEach((t) => { if (t && t.isTrainFoothold && !t.ownerId) active.add(t.tileKey); });
    const myTiles = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
    if (myTiles.length === 0) {
      // 처음 접속한 초보자도 시작 GPS 영지 + 주변 8방향 타일이 모두 보여 AI T1 영지를 골라 점령 가능!
      const gpsT = parseTileKey(state.gps.tileKey);
      if (gpsT) {
        getSurroundingTiles(gpsT.x, gpsT.y, 1, TILE_ZOOM).forEach((nb) => active.add(nb.key));
      } else {
        active.add(state.gps.tileKey);
      }
      return active;
    }
    // 점령 후에는 내 영지 + 바로 인접한 8방향 정복 가능 영지만 활성화
    myTiles.forEach((mt) => {
      active.add(mt.tileKey);
      getSurroundingTiles(mt.x, mt.y, 1, TILE_ZOOM).forEach((nb) => active.add(nb.key));
    });
    return active;
  }

  function cullInactiveMapEntities(activeKeys, playerTileKey) {
    // 1. 비활성 타일의 경계선 및 성 마커 제거
    for (const [k, layer] of tileLayers) {
      if (!activeKeys.has(k)) {
        map.removeLayer(layer.rect);
        if (layer.castleMarker) map.removeLayer(layer.castleMarker);
        tileLayers.delete(k);
      }
    }

    // 2. 플레이어가 진입하지 않은 미점령 타일의 몬스터는 제거하여 DOM/CPU 리소스 절약
    state.monsters = state.monsters.filter((m) => {
      // 도주형 이벤트 몬스터(황금 고블린·보물 수레)는 타일 경계를 넘나들어도 유지
      const keep = m.tileKey === playerTileKey || m.treasureCart || m.goldGoblin || m.crisisKind || m.royalConvoy;
      if (!keep) {
        const mk = monsterMarkers.get(m.id);
        if (mk) map.removeLayer(mk);
        monsterMarkers.delete(m.id);
      }
      return keep;
    });
  }

  function purgeSeaAiTerritory(tileKey) {
    const terr = state.territories[tileKey];
    if (!terr) return;
    // 바다 타일의 AI 수비 타워/경비병 및 육상 몬스터 전부 삭제
    state.structures = state.structures.filter((s) => {
      if (s.tileKey !== tileKey) return true;
      if (terr.ownerId === null || s.isAiDefense) {
        const ent = structMarkers.get(s.id);
        if (ent) {
          try { map.removeLayer(ent.marker); } catch (_) {}
          if (ent.extraMarker) try { map.removeLayer(ent.extraMarker); } catch (_) {}
          structMarkers.delete(s.id);
        }
        return false;
      }
      return true;
    });
    state.monsters = state.monsters.filter((m) => {
      if (m.tileKey !== tileKey) return true;
      const mk = monsterMarkers.get(m.id);
      if (mk) try { map.removeLayer(mk); } catch (_) {}
      monsterMarkers.delete(m.id);
      return false;
    });
    // 미점령(AI) 바다 영지는 캐슬·영지 자체를 완전히 삭제!
    if (terr.ownerId === null) {
      const layer = tileLayers.get(tileKey);
      if (layer) {
        try { map.removeLayer(layer.rect); } catch (_) {}
        if (layer.castleMarker) try { map.removeLayer(layer.castleMarker); } catch (_) {}
        tileLayers.delete(tileKey);
      }
      delete state.territories[tileKey];
    } else {
      renderTerritoryTile(tileKey);
    }
  }

  function purgeAllSeaAiTerritories() {
    // 소유된 영지(유저 영지) 8방향 인접 집합 계산 — 바다에 둥둥 떠있는 고아 AI 영지(예전 항해 중 생성된 캐시) 일괄 삭제!
    const ownedTiles = Object.values(state.territories).filter((t) => t && t.ownerId !== null);
    const keepAiKeys = new Set();
    for (const ot of ownedTiles) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          keepAiKeys.add(`${ot.z || TILE_ZOOM}:${ot.x + dx}:${ot.y + dy}`);
        }
      }
    }
    if (ownedTiles.length === 0 && state.gps?.tileKey) {
      const gp = parseTileKey(state.gps.tileKey);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          keepAiKeys.add(`${TILE_ZOOM}:${gp.x + dx}:${gp.y + dy}`);
        }
      }
    }

    // 🏝️ 신규 섬/대륙에 하선해 서 있는 현재 타일도 고아 AI 정리 대상에서 보호!
    if (!oceanVoyageApi?.isSailing?.() && Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng)) {
      const curDry = map3dCtrl?.isPointOnWater?.(state.pos.lat, state.pos.lng) !== true;
      if (curDry) {
        const curT = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
        keepAiKeys.add(curT.key);
      }
    }

    for (const tk of Object.keys(state.territories)) {
      const t = state.territories[tk];
      if (!t) continue;
      if (t.isTrainFoothold && !t.ownerId) continue; // 🎫 기차 해외 진출 거점 보호 (v0.526)
      const cLat = t.castleLat ?? t.bounds?.centerLat;
      const cLng = t.castleLng ?? t.bounds?.centerLng;
      // 🏝️ 마이 아일랜드 주변 바다의 미점령 AI 영지(성)는 신대륙 판정이어도 제거 (v0.528)
      if (t.ownerId === null && Number.isFinite(cLat) && myIslandApi?.isNearAnyIsland?.(cLat, cLng)) {
        purgeSeaAiTerritory(tk);
        continue;
      }
      if (t.isOceanNewContinent) continue;
      const castleOn3dWater = t.ownerId === null && Number.isFinite(cLat) && Number.isFinite(cLng)
        && map3dCtrl?.isPointOnWater?.(cLat, cLng) === true;
      const isDetachedAi = t.ownerId === null && !t.fromDbRemote && !keepAiKeys.has(tk);
      if ((t.terrainType === "SEA" && t.ownerId === null) || castleOn3dWater || isDetachedAi) {
        purgeSeaAiTerritory(tk);
      }
    }
    // 고아 AI 수비 타워(영지가 이미 삭제됐거나 바다/물 위에 있는 AI 타워) 전부 즉시 제거!
    for (let i = state.structures.length - 1; i >= 0; i--) {
      const s = state.structures[i];
      if (!s || !s.isAiDefense) continue;
      const t = state.territories[s.tileKey];
      const onWater = (t && t.terrainType === "SEA") || !t
        || map3dCtrl?.isPointOnWater?.(s.lat, s.lng) === true
        || (getCachedWaterPaths(s.tileKey).length > 0 && getDepthAtPoint(s.lat, s.lng) !== "land");
      if (onWater) {
        const ent = structMarkers.get(s.id);
        if (ent) {
          try { map.removeLayer(ent.marker); } catch (_) {}
          if (ent.extraMarker) try { map.removeLayer(ent.extraMarker); } catch (_) {}
          structMarkers.delete(s.id);
        }
        state.structures.splice(i, 1);
      }
    }
    // 고아 육상 몬스터(영지가 삭제됐거나 바다/물 위에 있는 육상 몬스터) 전부 즉시 제거!
    for (let i = state.monsters.length - 1; i >= 0; i--) {
      const m = state.monsters[i];
      if (!m || m.royalConvoy) continue;
      const t = state.territories[m.tileKey];
      const wPaths = getCachedWaterPaths(m.tileKey);
      const onWater = !t || t.terrainType === "SEA"
        || map3dCtrl?.isPointOnWater?.(m.lat, m.lng) === true
        || (wPaths.length > 0 && !isStrictDryLandForMob(m.lat, m.lng, wPaths, t));
      if (onWater) {
        const mk = monsterMarkers.get(m.id);
        if (mk) try { map.removeLayer(mk); } catch (_) {}
        monsterMarkers.delete(m.id);
        state.monsters.splice(i, 1);
      }
    }
  }

  function ensureSurroundingTerritories(centerLat, centerLng) {
    // 기존에 바다(SEA)에 잘못 생성돼 남아있던 AI 캐슬·영지 즉시 일괄 삭제!
    purgeAllSeaAiTerritories();
    // ⛵ 범선 항해 중에는 바다에 AI 캐슬·영지를 절대 자동 생성하지 않음! (해양 몬스터만 스폰)
    if (oceanVoyageApi?.isSailing?.()) {
      try { oceanVoyageApi.spawnOceanMobsAround(centerLat, centerLng); } catch (_) {}
      return;
    }
    // 🏝️ 마이 아일랜드(내 섬·길드원 섬) 위·주변 바다에서는 섬만 존재 — AI 영지 자동 생성 안 함 (v0.528)
    if (myIslandApi?.isNearAnyIsland?.(centerLat, centerLng)) return;
    const playerTile = latLngToTile(centerLat, centerLng, TILE_ZOOM);
    const ownedList = state.userId
      ? Object.values(state.territories).filter((t) => t && t.ownerId && t.ownerId === state.userId)
      : [];
    const ownedCount = ownedList.length;
    const expectedAiTier = ownedCount === 0 ? 1 : Math.min(13, getNextAiTier(ownedCount));

    // 관리자: 지구상 모든 기존 영지 + 현재 위치 주변 3x3 타일 모두 시야 개방!
    // 일반 유저: 0개 보유 시 시작 타일 1개, 1개 이상 보유 시 내 영지 + 8방향 인접 타일만 생성
    const candidateBounds = [];
    if (state.isAdmin) {
      const seen = new Set();
      getSurroundingTiles(playerTile.x, playerTile.y, 1, TILE_ZOOM).forEach((b) => {
        seen.add(b.key);
        candidateBounds.push(b);
      });
      Object.values(state.territories).forEach((t) => {
        if (!seen.has(t.tileKey) && t.bounds) {
          seen.add(t.tileKey);
          candidateBounds.push(t.bounds);
        }
      });
    } else if (ownedCount === 0) {
      // 처음 접속(보유 영지 0개)해도 시작 타일 + 주변 8개 타일(3×3) 모두 표시!
      const seen = new Set();
      const gpsT = parseTileKey(state.gps.tileKey);
      getSurroundingTiles(gpsT.x, gpsT.y, 1, TILE_ZOOM).forEach((b) => {
        seen.add(b.key);
        candidateBounds.push(b);
      });
      if (!seen.has(playerTile.key)) {
        seen.add(playerTile.key);
        candidateBounds.push(tileToBounds(playerTile.x, playerTile.y, TILE_ZOOM));
      }
    } else {
      const seen = new Set();
      ownedList.forEach((mt) => {
        getSurroundingTiles(mt.x, mt.y, 1, TILE_ZOOM).forEach((b) => {
          if (!seen.has(b.key)) {
            seen.add(b.key);
            candidateBounds.push(b);
          }
        });
      });
    }

    const capTile = ownedList.find((t) => t.isCapital) || ownedList[0];

    candidateBounds.forEach((b) => {
      if (!state.territories[b.key]) {
        const isStartTile = b.key === state.gps.tileKey && ownedCount === 0;
        const dx = capTile ? b.x - capTile.x : 0;
        const dy = capTile ? b.y - capTile.y : 0;

        // 미점령 타일은 가짜 NPC 영주(로드 아서/여제 셀레나)를 시드하지 않고 항상 순수 AI 영지로 생성!
        // 초보자(보유 영지 0개) 및 관리자가 새로 생성하는 AI 영지는 T1, 일반 유저는 보유 영지 수+1 티어로 생성!
        const tier = state.isAdmin ? 1 : expectedAiTier;
        const cachedTerrain = getCachedOrDefaultTerrain(b.key);
        // 🌊 이미 바다(SEA)로 판정되었거나 3D 벡터 맵에서 수면(바다)인 타일에는 AI 영지/캐슬 생성 원천 차단!
        if (cachedTerrain === "SEA" || map3dCtrl?.isPointOnWater?.(b.centerLat, b.centerLng) === true) {
          purgeSeaAiTerritory(b.key);
          return;
        }
        // 🌊 아직 지형이 판별되지 않은 미점령 주변 타일은 먼저 지형 판별(DB/OSM) 후 육지일 때만 AI 성 생성!
        if (!hasCachedTerrain(b.key) && b.key !== state.gps?.tileKey) {
          classifyTileTerrain(b, (detected) => {
            if (!detected || detected === "SEA" || map3dCtrl?.isPointOnWater?.(b.centerLat, b.centerLng) === true) {
              purgeSeaAiTerritory(b.key);
              return;
            }
            if (!state.territories[b.key]) {
              state.territories[b.key] = createTerritoryData(b, {
                ownerId: null,
                ownerName: `AI T${tier} 수비군`,
                terrainType: detected,
                tier,
                ownedCount: ownedCount === 0 ? 0 : ownedCount
              });
              renderTerritoryTile(b.key);
              renderEmpireBorder();
            }
          });
          return;
        }
        state.territories[b.key] = createTerritoryData(b, {
          ownerId: null,
          ownerName: `AI T${tier} 수비군`,
          terrainType: cachedTerrain,
          tier,
          ownedCount: ownedCount === 0 ? 0 : ownedCount
        });
      } else if (
        state.territories[b.key].ownerId === null
        && !state.territories[b.key].adminCustomTier
        && !state.territories[b.key].isTrainFoothold
        && (
          (
            !state.isAdmin
            && (state.territories[b.key].tier || 1) !== expectedAiTier
            && ((state.territories[b.key].castleHp ?? state.territories[b.key].castleMaxHp ?? 1) >= (state.territories[b.key].castleMaxHp || 1))
          )
          || (state.isAdmin && !state.territories[b.key].fromDbRemote && (state.territories[b.key].tier || 1) > 1)
        )
      ) {
        // 일반 유저: 수도(1개)=T1, 2개=T2, 3개=T3... 차례대로 주변 미점령 AI 성 티어 동기화!
        // 관리자: 수동 설정 외 예전 캐시 T12 타일을 T1로 정리!
        const targetTier = state.isAdmin ? 1 : expectedAiTier;
        const oldT = state.territories[b.key];
        const freshAi = createTerritoryData(oldT.bounds || b, {
          ownerId: null,
          ownerName: `AI T${targetTier} 수비군`,
          terrainType: oldT.terrainType || getCachedOrDefaultTerrain(b.key),
          tier: targetTier,
          ownedCount: state.isAdmin ? 0 : (ownedCount === 0 ? 0 : ownedCount)
        });
        state.territories[b.key] = freshAi;
        state.structures = state.structures.filter((s) => !(s.tileKey === b.key && s.isAiDefense));
        state.monsters = state.monsters.filter((m) => {
          if (m.tileKey !== b.key) return true;
          const mk = monsterMarkers.get(m.id);
          if (mk) map.removeLayer(mk);
          monsterMarkers.delete(m.id);
          return false;
        });
        seedAiCastleDefenses(state, freshAi, [], 0);
        renderTerritoryTile(b.key);
      }

      // Overpass API 수역 판별 + 실제 물 위 스폰 방지(성·타워·경비병·몬스터를 안전한 육지로 자동 보정)
      const terr = state.territories[b.key];
      if (!terr) return;
      classifyTileTerrain(b, (detected) => {
        if (detected === "SEA") {
          const castleOnDryIsland = Boolean(
            terr && (
              terr.isOceanNewContinent
              || map3dCtrl?.isPointOnWater?.(terr.castleLat ?? b.centerLat, terr.castleLng ?? b.centerLng) === false
            )
          );
          if (castleOnDryIsland) {
            if (terr.terrainType === "SEA") {
              terr.terrainType = "COASTAL";
              renderTerritoryTile(b.key);
              updateBannerDefault();
            }
            return;
          }
          if (terr) terr.terrainType = "SEA";
          if (terr && terr.ownerId === null) {
            // 바다로 판명된 AI 영지/캐슬/타워/육상 몬스터 즉시 완전 삭제!
            purgeSeaAiTerritory(b.key);
            saveLocal();
            return;
          }
        }
        // 구버전 인공 섬(waterIsland) 데이터는 즉시 정리
        if (terr && terr.waterIsland) {
          delete terr.waterIsland;
          if (terr.terrainType === detected) renderTerritoryTile(b.key);
        }
        if (terr && detected !== "SEA") {
          try { oceanVoyageApi?.purgeOceanMobsForTile?.(b.key); } catch (_) {}
        }
        if (terr && terr.terrainType !== detected) {
          terr.terrainType = detected;
          renderTerritoryTile(b.key);
          updateBannerDefault();
        }
      });
      if (b.key === playerTile.key) {
        const bootCheck = !waterIslandBootDone;
        waterIslandBootDone = true;
        fetchTileWaterPaths(b).then((paths) => {
          renderDepthOverlay(b.key, paths || []);
          if (!paths || paths.length === 0) return;
          relocateWaterEntitiesToDryLand(b.key, paths, bootCheck);
          purgeAllSeaAiTerritories();
          ensureTileMonsters(b.key);
        });
      }

      renderTerritoryTile(b.key);
    });

    const activeKeys = getActiveTileKeys();
    cullInactiveMapEntities(activeKeys, playerTile.key);

    // 현재 진입한 미점령 AI 영지에는 기본 수비 타워/경비병 및 몬스터를 지연 스폰 (Lazy Spawn · 바다 제외!)
    const curTerr = state.territories[playerTile.key];
    if (curTerr && curTerr.ownerId === null && curTerr.terrainType !== "SEA") {
      seedAiCastleDefenses(state, curTerr, [], ownedCount);
    }
    ensureTileMonsters(playerTile.key);
    renderEmpireBorder();
    renderAllStructures();
  }

  /**
   * 물(강/호수) 위 오브젝트를 안전한 육지로 보정 (구버전 인공 섬 생성 코드 제거)
   */
  var waterIslandBootDone = false; // var: 선언 전에 호출돼도 TDZ 오류 없이 false
  function relocateWaterEntitiesToDryLand(tileKey, paths, bootCheck = false) {
    const terr = state.territories[tileKey];
    if (!terr || !paths || paths.length === 0) return;
    const b = terr.bounds || tileToBounds(terr.x, terr.y, terr.z || TILE_ZOOM);

    // 구버전 인공 섬(waterIsland) 잔여 데이터가 남아있으면 깔끔히 제거
    if (terr.waterIsland) {
      delete terr.waterIsland;
      renderTerritoryTile(tileKey);
    }

    // 1. 성이 물 위라면 안전한 육지로 이동
    const cLat = terr.castleLat ?? b.centerLat;
    const cLng = terr.castleLng ?? b.centerLng;
    if (isPointInWater(paths, cLat, cLng, 65)) {
      const safe = findSafeLandPoint(b, paths, state.pos.lat, state.pos.lng, 70);
      terr.castleLat = safe.lat;
      terr.castleLng = safe.lng;
      renderTerritoryTile(tileKey);
    }

    // 2. 해당 타일의 육상 시설(무역항 제외)이 물 위라면 안전한 육지로 이동
    let movedStruct = false;
    state.structures.forEach((s) => {
      if (s.tileKey !== tileKey || s.type === "HARBOR" || s.type === "OIL_RIG") return;
      if (isPointInWater(paths, s.lat, s.lng, 55)) {
        const safe = findSafeLandPoint(b, paths, terr.castleLat ?? b.centerLat, terr.castleLng ?? b.centerLng, 65);
        s.lat = safe.lat + (Math.random() - 0.5) * 0.0005;
        s.lng = safe.lng + (Math.random() - 0.5) * 0.0005;
        if (s.homeLat !== undefined) { s.homeLat = s.lat; s.homeLng = s.lng; }
        movedStruct = true;
      }
    });
    if (movedStruct) renderAllStructures();

    // 3. 물 위에 스폰된 몬스터를 육지로 이동
    state.monsters.forEach((m) => {
      if (m.tileKey !== tileKey || m.dead) return;
      if (isPointInWater(paths, m.lat, m.lng, 55)) {
        const safe = findSafeLandPoint(b, paths, m.lat, m.lng, 65);
        // v0.343: 같은 육지 격자점으로 여러 마리가 모여 겹치지 않게 주변으로 살짝 흩뿌림 (물이 아닌 자리만)
        for (let t = 0; t < 6; t++) {
          const q = { lat: safe.lat + (Math.random() - 0.5) * 0.0005, lng: safe.lng + (Math.random() - 0.5) * 0.0006 };
          if (!isPointInWater(paths, q.lat, q.lng, 55)) { safe.lat = q.lat; safe.lng = q.lng; break; }
        }
        m.lat = safe.lat; m.lng = safe.lng;
        m.homeLat = safe.lat; m.homeLng = safe.lng;
        const mk = monsterMarkers.get(m.id);
        if (mk) mk.setLatLng([m.lat, m.lng]);
      }
    });
  }

  /**
   * 내 점령지 전체의 외곽 통합 국경선(Empire Border) 렌더링
   * 인접한 내 영지끼리의 내부 경계선은 숨기고, 바깥쪽 외곽 국경선만 굵은 황금색으로 표시
   */
  function renderEmpireBorder() {
    empireBorderLines.forEach((line) => map.removeLayer(line));
    empireBorderLines = [];

    const myTiles = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
    if (myTiles.length === 0) return;

    const mySet = new Set(myTiles.map((t) => `${t.x}:${t.y}`));
    const addBorderEdge = (p1, p2) => {
      // 외곽 글로우 + 진한 황금 국경선
      const glow = L.polyline([p1, p2], { color: "#facc15", weight: 8, opacity: 0.28, interactive: false }).addTo(map);
      const line = L.polyline([p1, p2], { color: "#fde047", weight: 3.4, opacity: 0.95, interactive: false }).addTo(map);
      empireBorderLines.push(glow, line);
    };

    myTiles.forEach((t) => {
      const b = t.bounds || tileToBounds(t.x, t.y, t.z || TILE_ZOOM);
      if (!mySet.has(`${t.x}:${t.y - 1}`)) addBorderEdge([b.north, b.west], [b.north, b.east]); // 북쪽 국경
      if (!mySet.has(`${t.x}:${t.y + 1}`)) addBorderEdge([b.south, b.west], [b.south, b.east]); // 남쪽 국경
      if (!mySet.has(`${t.x - 1}:${t.y}`)) addBorderEdge([b.north, b.west], [b.south, b.west]); // 서쪽 국경
      if (!mySet.has(`${t.x + 1}:${t.y}`)) addBorderEdge([b.north, b.east], [b.south, b.east]); // 동쪽 국경
    });
  }

  function renderTerritoryTile(tileKey) {
    const terr = state.territories[tileKey];
    if (!terr) return;
    const b = terr.bounds || tileToBounds(terr.x, terr.y, terr.z || TILE_ZOOM);
    terr.bounds = b;

    const existing = tileLayers.get(tileKey);
    if (existing) {
      map.removeLayer(existing.rect);
      if (existing.castleMarker) map.removeLayer(existing.castleMarker);
      (existing.islandLayers || []).forEach((l) => map.removeLayer(l));
    }

    const isMine = terr.ownerId === state.userId;
    const isGuildAlly = isGuildAllyOwner(terr.ownerId);
    const isRival = Boolean(terr.ownerId && !isMine && !isGuildAlly);
    const movable = canMoveToTile(tileKey, state.territories, state.userId, state.gps.tileKey, null, state.isAdmin, state.guildAllyIds, getActiveRaidTileKey(), getActiveGuildSiegeRallyTileKey());
    const isGpsTile = tileKey === state.gps.tileKey;
    const tMeta = TERRAIN_META[terr.terrainType || "LAND"];

    let color = "#475569";
    let fillColor = "#1e293b";
    let fillOpacity = 0.08;
    let dashArray = "6, 6";
    let weight = 1.5;

    if (isMine) {
      // 내부 타일 경계선은 얇고 은은하게, 외곽 통합 국경선은 renderEmpireBorder()가 굵은 황금선으로 표시
      color = "rgba(250, 204, 21, 0.25)";
      fillColor = terr.isCapital ? "#facc15" : "#10b981";
      fillOpacity = 0.13;
      dashArray = "3, 5";
      weight = 1.0;
    } else if (isGuildAlly) {
      color = "#10b981";
      fillColor = "#10b981";
      fillOpacity = 0.14;
      dashArray = "4, 4";
      weight = 2.4;
    } else if (isRival) {
      color = movable ? "#f43f5e" : "#9f1239";
      fillColor = "#f43f5e";
      fillOpacity = movable ? 0.14 : 0.06;
      dashArray = movable ? "4, 4" : "6, 8";
      weight = movable ? 2.4 : 1.5;
    } else if (movable) {
      color = "#38bdf8";
      fillColor = tMeta.id === "LAND" ? "#38bdf8" : tMeta.color;
      fillOpacity = 0.11;
      dashArray = "5, 5";
      weight = 2.2;
    }

    const rect = L.rectangle(b.leafletBounds, {
      color,
      weight,
      dashArray,
      fillColor,
      fillOpacity,
      interactive: false
    }).addTo(map);

    // Castle Marker at Center of Territory
    const hpPct = Math.max(0, Math.min(100, (terr.castleHp / terr.castleMaxHp) * 100));
    const plateClass = (isMine || isGuildAlly) ? "player" : isRival ? "boss" : `t${terr.tier}`;
    const badgeText = isMine
      ? `${terr.isCapital ? "👑 수도" : "🏰 내 성"} · ${tMeta.icon}`
      : isGuildAlly
        ? `🤝 ${terr.ownerName} · ❤️${terr.castleHp.toLocaleString()}`
        : isRival
          ? `⚔️ ${terr.ownerName} · ❤️${terr.castleHp.toLocaleString()}`
          : `🏰 T${terr.tier} 성 · ❤️${terr.castleHp.toLocaleString()}`;

    const gpsRibbon = isGpsTile ? `<div class="gps-2x-tag">📍 GPS 2배</div>` : "";
    const warSt = !isMine ? getTerritoryWarStatus(terr) : { state: "none", remainMs: 0 };
    const warLockedByOther = warSt.state !== "none" && !isMyOrGuildWarDeclaration(terr);
    const warWho = terr.warAttackerName || "공성군";
    const warRibbon = warLockedByOther
      ? `<div class="gps-2x-tag" style="background:linear-gradient(135deg,#475569,#334155);color:#e2e8f0;">🔒 ${warWho} 공성중 ${formatCountdownMmSs(warSt.remainMs)}</div>`
      : warSt.state === "prep"
        ? `<div class="gps-2x-tag" style="background:linear-gradient(135deg,#dc2626,#f97316);color:#fff;">📯 ${warWho} 선전포고! 개전 ${formatCountdownMmSs(warSt.remainMs)}</div>`
        : warSt.state === "active"
          ? `<div class="gps-2x-tag" style="background:linear-gradient(135deg,#ef4444,#991b1b);color:#fef08a;">🔥 ${warWho} 공성전! ${formatCountdownMmSs(warSt.remainMs)}</div>`
          : "";
    let flagBadge = "";
    if (isMine) {
      const flagContent = state.player?.flagImage
        ? `<img src="${state.player.flagImage}" style="width:16px;height:16px;border-radius:3px;object-fit:cover;" alt="깃발" />`
        : (state.player?.flagPreset || "🚩");
      flagBadge = `<div class="lord-flag">${flagContent} ${state.player?.charName || "내 영지"}</div>`;
    } else if (isGuildAlly) {
      flagBadge = `<div class="lord-flag" style="background:linear-gradient(135deg,#059669,#0d9488);border-color:#6ee7b7;">🤝 동맹 · ${terr.ownerName}</div>`;
    } else if (isRival) {
      const rFlag = terr.flagImage
        ? `<img src="${terr.flagImage}" style="width:16px;height:16px;border-radius:3px;object-fit:cover;" alt="깃발" />`
        : (terr.flagPreset || (terr.ownerId === "rival_arthur" ? "🦁" : "👑"));
      flagBadge = `<div class="lord-flag" style="background:linear-gradient(135deg,#7c3aed,#db2777);">${rFlag} ${terr.ownerName}</div>`;
    }
    const isProtectedOtherCapital = Boolean(terr.ownerId && !isMine && terr.isCapital);
    const castleLabelText = terr.cityName
      ? `${terr.isCapital ? "👑 " : "🏙️ "}${terr.cityName} · Lv.${terr.castleLevel || 1}${isProtectedOtherCapital ? " 🛡️불가침" : ""}`
      : `${badgeText}${isProtectedOtherCapital ? " · 🛡️불가침 수도" : ""}`;
    const castleLvImg = Math.max(1, Math.min(MAX_CASTLE_LEVEL, terr.castleLevel || 1));
    const castleHtml = `
      <div class="wm-marker castle-marker">
        ${seasonCastleFlag(terr.ownerId)}
        ${bountyCastleTag(terr.ownerId)}
        ${flagBadge}
        ${warRibbon || gpsRibbon}
        <div class="wm-hp-bar" style="width:56px;height:5px;"><div class="wm-hp-fill ${(isMine || isGuildAlly) ? "ally" : ""}" style="width:${hpPct}%"></div></div>
        <div class="wm-struct-ground" style="--sz:${Math.round(78 * getLevelBuildingScale(castleLvImg, 1.33))}px;">
          <span class="wm-contact" aria-hidden="true"></span>
          <img class="castle-img castle-lv${castleLvImg}" src="${getLevelBuildingImage("castle", castleLvImg)}" style="width:${Math.round(78 * getLevelBuildingScale(castleLvImg, 1.33))}px;height:${Math.round(78 * getLevelBuildingScale(castleLvImg, 1.33))}px;" alt="Castle Lv.${castleLvImg}" />
        </div>
        <div class="wm-name-plate ${plateClass}">${castleLabelText}</div>
      </div>
    `;
    const castleLat = terr.castleLat ?? b.centerLat;
    const castleLng = terr.castleLng ?? b.centerLng;
    const hasOilRig = (state.structures || []).some((s) => s && s.tileKey === tileKey && s.type === "OIL_RIG");
    const hasCornFarm = (state.structures || []).some((s) => s && s.tileKey === tileKey && s.type === "CORN_FARM");
    const isSpecialAsset = hasOilRig || hasCornFarm;
    // 저장된 영지 데이터의 "SEA"가 캐시/고정 육지 판정과 다르면 즉시 보정 (단, 해상 시추선 타일은 SEA 유지!)
    const seaVerified = getCachedOrDefaultTerrain(tileKey) === "SEA";
    if (terr.terrainType === "SEA" && !seaVerified && !hasOilRig) {
      terr.terrainType = getCachedOrDefaultTerrain(tileKey);
      try { oceanVoyageApi?.purgeOceanMobsForTile?.(tileKey); } catch (_) {}
    }
    if (terr.waterIsland) {
      delete terr.waterIsland;
    }

    // 내 영지 / 동맹 영지 캐슬 중심 반경 100m 몬스터 접근 금지 안전지대 표시 (시추선·옥수수 농장 전용 타일은 생략)
    const islandLayers = [];
    if ((isMine || isGuildAlly) && !(terr.terrainType === "SEA" && !terr.ownerId) && !isSpecialAsset) {
      islandLayers.push(
        L.circle([castleLat, castleLng], {
          radius: 100,
          color: "#34d399",
          weight: 1.4,
          dashArray: "5, 6",
          fillColor: "#10b981",
          fillOpacity: 0.06,
          interactive: false
        }).addTo(map)
      );
    }

    // 순수 바다(SEA) 미점령 타일 또는 3D 벡터 맵 수면 위에는 AI 캐슬을 절대 띄우지 않음!
    if (!terr.ownerId && !terr.isOceanNewContinent && !hasOilRig && map3dCtrl?.isPointOnWater?.(castleLat, castleLng) === true) {
      purgeSeaAiTerritory(tileKey);
      return;
    }
    let castleMarker = null;
    // 🛢️ 시추선 · 🌽 옥수수 농장 전용 영지에는 성(Castle) 마커를 생성하지 않음!
    if (!(terr.terrainType === "SEA" && !terr.ownerId) && !isSpecialAsset) {
      const castleIcon = L.divIcon({ className: "", html: `<div class="wm-zsync" style="transform-origin:52px 68px;">${castleHtml}</div>`, iconSize: [104, 114], iconAnchor: [52, 68] });
      castleMarker = L.marker([castleLat, castleLng], { icon: castleIcon, zIndexOffset: 680 }).addTo(map);
      castleMarker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        onCastleClick(tileKey);
      });
    }

    // 🏙️ v0.554: 건물이 있는 영지는 성 그림 대신 실제 건물(본진·방어탑)을 영주 색으로 칠함 (표시만)
    try {
      if (castleMarker && cityFormsApi) {
        const cfRole = isMine ? (terr.isCapital ? "capital" : "mine") : isGuildAlly ? "ally" : isRival ? "rival" : "ai";
        islandLayers.push(...cityFormsApi.decorateTerritory({ tileKey, bounds: b, castleLat, castleLng, castleMarker, role: cfRole }));
      }
    } catch (e) { console.warn("[city-forms] decorate", e); }
    tileLayers.set(tileKey, { rect, castleMarker, islandLayers });
  }

  function onCastleClick(tileKey) {
    const terr = state.territories[tileKey];
    if (!terr) return;

    if (terr.ownerId === state.userId) {
      openTerritoryModal(tileKey);
      return;
    }

    // 👑 관리자: 캐릭터를 이동하지 않고도 AI 캐슬을 클릭하면 즉시 영지 관리(T1~T12 티어 수정·삭제·즉시 생성) 모달 오픈! (활성 공성 중에는 정상 공격)
    if (state.isAdmin && terr.ownerId === null && getTerritoryWarStatus(terr).state !== "active") {
      openTerritoryModal(tileKey);
      return;
    }

    if (isGuildAllyOwner(terr.ownerId)) {
      showBanner(`🤝 [${terr.ownerName}]님의 동맹 영지입니다! 무료 이동 및 선전포고 시 방어 지원군(🪖)을 소환할 수 있습니다!`, 4500, "ok");
      return;
    }

    if (terr.ownerId && terr.isCapital) {
      notifyError(`🛡️ [${terr.ownerName || "영주"}]님의 최초 수도(본진)는 영구 불가침 구역으로 공격·점령할 수 없습니다!`);
      return;
    }
    setPlayerFocusTarget("castle", tileKey, tileKey);

    const curTileForCastle = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
    const isSailingNow = Boolean(oceanVoyageApi?.isSailing?.());
    if (!isSailingNow && tileKey !== curTileForCastle.key && !canMoveToTile(tileKey, state.territories, state.userId, state.gps.tileKey, curTileForCastle.key, state.isAdmin, state.guildAllyIds, null, getActiveGuildSiegeRallyTileKey())) {
      showBanner("⛔ 내 영지와 인접한 영지의 성만 공격·점령할 수 있습니다!");
      return;
    }

    const b = terr.bounds;
    const cLat = terr.castleLat ?? b.centerLat;
    const cLng = terr.castleLng ?? b.centerLng;
    const dist = distMeters(state.pos.lat, state.pos.lng, cLat, cLng);
    const atkRange = getPlayerAttackRangeM();
    if (dist > atkRange) {
      state.pendingTarget = { kind: "castle", id: tileKey };
      moveValkyrieTo(cLat, cLng);
      showBanner(`⚔️ ${terr.ownerName}의 성 앞으로 돌격합니다! (${atkRange}m 사거리 도달 시 공성 개시)`);
      return;
    }

    attackCastle(tileKey);
  }

  function triggerTerritoryAggro(tileKey) {
    let alerted = 0;
    state.monsters.forEach((m) => {
      if (m.tileKey === tileKey && !m.dead && !m.siegeAggro) {
        m.aggro = true;
        m.siegeAggro = true;
        alerted++;
      }
    });
    state.structures.forEach((s) => {
      if (s.tileKey === tileKey && s.ownerId !== state.userId && s.type === "GUARD" && !s.aggro) {
        s.aggro = true;
        alerted++;
      }
    });
    if (alerted > 0) {
      showBanner(`🚨 공성 경보! 영지 내 모든 경비병과 몬스터(${alerted}기)가 합심해 당신을 공격합니다!`, 4500);
    }
  }

  // ============================================================
  // War Declaration (선전 포고 후 10분 뒤 공성 개시 + AI 몬스터 성 방어 집결)
  // ============================================================
  const WAR_PREP_MS = 10 * 60 * 1000;   // 선전 포고 후 10분 준비 시간
  const WAR_WINDOW_MS = 30 * 60 * 1000; // 개전 후 30분 공성 가능 시간

  function formatCountdownMmSs(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function getTerritoryWarStatus(terr) {
    if (!terr || !terr.warStartAt) return { state: "none", remainMs: 0 };
    const now = Date.now();
    const expAt = terr.warExpiresAt || (terr.warStartAt + WAR_WINDOW_MS);
    if (now < terr.warStartAt) {
      return { state: "prep", remainMs: terr.warStartAt - now };
    }
    if (now <= expAt) {
      return { state: "active", remainMs: expAt - now };
    }
    return { state: "none", remainMs: 0 };
  }

  function rallyAiMonstersToCastle(tileKey) {
    const terr = state.territories[tileKey];
    if (!terr || terr.ownerId !== null) return 0;
    ensureTileMonsters(tileKey);
    const b = terr.bounds || tileToBounds(terr.x, terr.y, terr.z || TILE_ZOOM);
    const cLat = terr.castleLat ?? b.centerLat;
    const cLng = terr.castleLng ?? b.centerLng;
    let count = 0;
    state.monsters.forEach((m, idx) => {
      if (m.tileKey !== tileKey || m.dead) return;
      const ang = (idx * 1.25) + 0.4;
      const rad = 0.00105 + (idx % 3) * 0.00016; // 캐슬 중심 반경 100m 안전지대 바깥(115~150m) 포위 집결
      m.rallyToCastle = true;
      m.homeLat = cLat + Math.cos(ang) * rad;
      m.homeLng = cLng + Math.sin(ang) * rad;
      count++;
    });
    return count;
  }

  function isMyOrGuildWarDeclaration(terr) {
    if (!terr || !terr.warAttackerId) return true;
    if (terr.warAttackerId === state.userId) return true;
    if (terr.warAttackerGuildId && state.myGuild && terr.warAttackerGuildId === state.myGuild.id) return true;
    if (isGuildAllyOwner(terr.warAttackerId)) return true;
    return false;
  }

  function applyServerWarRow(row) {
    if (!row || !row.tile_key) return;
    const terr = state.territories[row.tile_key];
    if (!terr) return;
    if (row.status !== "active" || new Date(row.war_expires_at).getTime() <= Date.now()) {
      terr.warDeclaredAt = null;
      terr.warStartAt = null;
      terr.warExpiresAt = null;
      terr.warAttackerId = null;
      terr.warAttackerName = null;
      terr.warAttackerGuildId = null;
    } else {
      terr.warDeclaredAt = new Date(row.declared_at || Date.now()).getTime();
      terr.warStartAt = new Date(row.war_start_at).getTime();
      terr.warExpiresAt = new Date(row.war_expires_at).getTime();
      terr.warAttackerId = row.attacker_user_id;
      terr.warAttackerName = row.attacker_name || "적 영주";
      terr.warAttackerGuildId = row.attacker_guild_id || null;
      if (terr.ownerId === state.userId || isGuildAllyOwner(terr.ownerId)) {
        terr.underAttackUntil = Math.max(terr.underAttackUntil || 0, terr.warExpiresAt);
      }
    }
    renderTerritoryTile(row.tile_key);
  }

  async function syncActiveWarDeclarations() {
    if (!state.authenticated || !supabase) return;
    try {
      const { data } = await supabase
        .from("myworld_war_declarations")
        .select("*")
        .eq("status", "active")
        .gt("war_expires_at", new Date().toISOString())
        .limit(100);
      if (Array.isArray(data)) {
        data.forEach((row) => applyServerWarRow(row));
      }
    } catch (_) {}
  }

  async function declareWarOnTile(tileKey) {
    const terr = state.territories[tileKey];
    if (!terr || terr.ownerId === state.userId) return;
    if (isTerritoryLimitReached(state.territories, state.userId, state.isAdmin, myIslandApi?.hasIsland?.() ? 1 : 0)) {
      const cnt = getOwnedTerritoryCount(state.territories, state.userId);
      notifyError(`⛔ 일반 유저는 최대 ${MAX_TERRITORIES_PER_USER}개까지만 영지를 보유할 수 있습니다! (현재 ${cnt}/${MAX_TERRITORIES_PER_USER}개)`);
      return;
    }
    if (isGuildAllyOwner(terr.ownerId)) {
      notifyError("🤝 같은 길드(연맹) 동맹의 영지에는 선전 포고할 수 없습니다!");
      return;
    }
    if (terr.ownerId && terr.isCapital) {
      notifyError(`🛡️ [${terr.ownerName || "영주"}]님의 최초 수도(본진)는 영구 불가침 구역으로 선전 포고할 수 없습니다!`);
      return;
    }

    // 1) 로컬 선착순 독점 잠금 확인
    const curWs = getTerritoryWarStatus(terr);
    if (curWs.state !== "none" && !isMyOrGuildWarDeclaration(terr)) {
      notifyError(`⛔ [${terr.warAttackerName || "타 세력"}]님이 이미 선전포고·공성 진행 중입니다! (${formatCountdownMmSs(curWs.remainMs)} 후 만료)`);
      return;
    }

    const now = Date.now();
    let warStartMs = now + WAR_PREP_MS;
    let warExpiresMs = now + WAR_PREP_MS + WAR_WINDOW_MS;
    let attackerId = state.userId;
    let attackerName = state.player?.charName || "적 영주";
    let attackerGuildId = state.myGuild?.id || null;

    // 2) 서버(Supabase) 선착순 독점 선전포고 잠금 검증 및 등록 (안 A)
    if (state.authenticated && supabase) {
      const defUid = (terr.ownerId && /^[0-9a-f-]{36}$/i.test(String(terr.ownerId))) ? terr.ownerId : null;
      const { data, error } = await supabase.rpc("myworld_declare_war", {
        p_tile_key: tileKey,
        p_attacker_name: attackerName,
        p_defender_user_id: defUid
      });
      if (error) {
        notifyError(`선전 포고 서버 오류: ${error.message}`);
        return;
      }
      if (data && !data.ok) {
        if (data.locked && data.war_start_at && data.war_expires_at) {
          terr.warStartAt = new Date(data.war_start_at).getTime();
          terr.warExpiresAt = new Date(data.war_expires_at).getTime();
          terr.warAttackerId = data.attacker_user_id;
          terr.warAttackerName = data.attacker_name || "타 세력";
          terr.warAttackerGuildId = data.attacker_guild_id || null;
          renderTerritoryTile(tileKey);
        }
        notifyError(data.error || "이미 다른 세력이 선전포고·공성 진행 중입니다!");
        return;
      }
      if (data?.war_start_at) warStartMs = new Date(data.war_start_at).getTime();
      if (data?.war_expires_at) warExpiresMs = new Date(data.war_expires_at).getTime();
      if (data?.attacker_user_id) attackerId = data.attacker_user_id;
      if (data?.attacker_name) attackerName = data.attacker_name;
      attackerGuildId = data?.attacker_guild_id || attackerGuildId;

      if (data?.already_ours) {
        terr.warStartAt = warStartMs;
        terr.warExpiresAt = warExpiresMs;
        terr.warAttackerId = attackerId;
        terr.warAttackerName = attackerName;
        terr.warAttackerGuildId = attackerGuildId;
        renderTerritoryTile(tileKey);
        updateSiegeHudBar();
        const st = getTerritoryWarStatus(terr);
        showBanner(
          st.state === "prep"
            ? `🤝 우리 길드 [${attackerName}]님의 선전포고가 진행 중입니다! ${formatCountdownMmSs(st.remainMs)} 후 합동 공성 개시!`
            : `🔥 우리 길드 합동 공성 진행 중! (남은 공성 시간 ${formatCountdownMmSs(st.remainMs)})`,
          5000,
          "ok"
        );
        return;
      }
    }

    terr.warDeclaredAt = now;
    terr.warStartAt = warStartMs;
    terr.warExpiresAt = warExpiresMs;
    terr.warAttackerId = attackerId;
    terr.warAttackerName = attackerName;
    terr.warAttackerGuildId = attackerGuildId;
    terr.warOpenNotified = false;
    SFX.alarm();

    if (terr.ownerId === null) {
      const rallied = rallyAiMonstersToCastle(tileKey);
      showBanner(`📯 [선착순 독점 선전포고 완료!] 10분 후부터 30분간 공성 개시! AI 몬스터 ${rallied}마리가 성 주변(100m 외곽)으로 집결합니다!`, 6500, "ok");
    } else {
      showBanner(`📯 [${terr.ownerName}] 영지에 독점 선전포고 완료! 10분 준비 후 30분간 공성 가능합니다! (같은 길드원 합동 공성 가능)`, 6500, "ok");
      if (state.authenticated && supabase && !String(terr.ownerId).startsWith("rival_")) {
        supabase.rpc("myworld_report_attack", {
          p_tile_key: tileKey,
          p_attacker_name: `📯 [선전포고 · 10분후 개전] ${state.player?.charName || "적 영주"}`,
          p_castle_hp: Math.round(terr.castleHp)
        }).then(null, () => {}); // supabase 빌더엔 .catch 없음 → then(null, fn)
        const cLat = terr.castleLat ?? terr.bounds?.centerLat ?? state.pos.lat;
        const cLng = terr.castleLng ?? terr.bounds?.centerLng ?? state.pos.lng;
        supabase.rpc("myworld_broadcast_guild_war_alert", {
          p_target_owner_id: terr.ownerId,
          p_tile_key: tileKey,
          p_lat: cLat,
          p_lng: cLng,
          p_defender_name: terr.ownerName || "동맹 영주",
          p_attacker_name: state.player?.charName || "적 영주",
          p_message: `📯 [${state.player?.charName || "적 영주"}]님이 동맹 [${terr.ownerName || "영주"}]님의 성에 선전포고! 10분 안에 집결해 합동 방어하세요!`
        }).then(null, () => {});
      }
    }
    renderTerritoryTile(tileKey);
    updateSiegeHudBar();
    saveLocal();
  }

  async function requestGuildSiegeRally(tileKey) {
    if (!state.authenticated || !supabase) return notifyError("로그인 후 길드원 공성 소환을 신청할 수 있습니다!");
    if (!state.myGuild) return notifyError("🤝 길드(연맹)에 가입해야 길드원 공성 소환을 신청할 수 있습니다!");
    const terr = state.territories[tileKey];
    if (!terr) return notifyError("대상 영지를 찾을 수 없습니다.");
    const cLat = terr.castleLat ?? terr.bounds?.centerLat ?? state.pos.lat;
    const cLng = terr.castleLng ?? terr.bounds?.centerLng ?? state.pos.lng;
    const targetName = terr.cityName || terr.ownerName || `T${terr.tier || 1} AI 성`;
    const ws = getTerritoryWarStatus(terr);
    const timeNote = ws.state === "prep"
      ? `개전까지 ${formatCountdownMmSs(ws.remainMs)}`
      : ws.state === "active"
        ? `공성 진행 중 (남은 ${formatCountdownMmSs(ws.remainMs)})`
        : "공성 집결";
    const { data, error } = await supabase.rpc("myworld_broadcast_guild_war_alert", {
      p_target_owner_id: state.userId,
      p_tile_key: tileKey,
      p_lat: cLat,
      p_lng: cLng,
      p_defender_name: targetName,
      p_attacker_name: state.player?.charName || "길드원",
      p_message: `⚔️ [길드 공성 소환 요청!] [${state.player?.charName || "영주"}]님이 [${targetName}] 공성전에 길드원 합류를 요청했습니다! (${timeNote})`
    });
    if (error || !data?.ok) return notifyError(data?.error || error?.message || "길드 공성 소환 전송 실패");
    SFX.alarm();
    showBanner(`📯 [${state.myGuild.name}] 전 길드원에게 [${targetName}] 공성 소환 신청을 전송했습니다!`, 5500, "ok");
  }

  let currentSiegeHudTileKey = null;
  function updateSiegeHudBar() {
    const wrap = $("siegeHpBar");
    if (!wrap) return;
    let targetTerr = null;
    if (state.activeSiegeTileKey && state.territories[state.activeSiegeTileKey]) {
      const t = state.territories[state.activeSiegeTileKey];
      if (t.ownerId !== state.userId && getTerritoryWarStatus(t).state !== "none") {
        targetTerr = t;
      }
    }
    if (!targetTerr) {
      // 현재 위치 반경 750m 이내에 선전포고/공성 중인 적 성이 있으면 자동 표시!
      let bestDist = 750;
      Object.values(state.territories).forEach((t) => {
        if (t.ownerId === state.userId || isGuildAllyOwner(t.ownerId)) return;
        const ws = getTerritoryWarStatus(t);
        if (ws.state === "none") return;
        const cLat = t.castleLat ?? t.bounds?.centerLat;
        const cLng = t.castleLng ?? t.bounds?.centerLng;
        if (cLat == null || cLng == null) return;
        const d = distMeters(state.pos.lat, state.pos.lng, cLat, cLng);
        if (d <= bestDist) { bestDist = d; targetTerr = t; }
      });
    }
    if (!targetTerr) {
      currentSiegeHudTileKey = null;
      wrap.classList.remove("open");
      return;
    }
    currentSiegeHudTileKey = targetTerr.tileKey;
    const ws = getTerritoryWarStatus(targetTerr);
    const maxHp = Math.max(1, Math.round(targetTerr.castleMaxHp || 120000));
    const curHp = Math.max(0, Math.round(targetTerr.castleHp || 0));
    const pct = curHp > 0 ? Math.max(2, Math.min(100, (curHp / maxHp) * 100)) : 0;
    const titleName = targetTerr.cityName || targetTerr.ownerName || `T${targetTerr.tier || 1} AI 성`;
    const aliveDef = state.structures.filter(
      (s) => s.tileKey === targetTerr.tileKey && s.ownerId !== state.userId && !isGuildAllyOwner(s.ownerId) && !s.isWreck && (s.type === "GUARD" || s.type === "ARCHER" || s.type === "CANNON")
    ).length;

    if ($("siegeHpTitle")) {
      $("siegeHpTitle").textContent = ws.state === "prep"
        ? `📯 [${titleName}] 선전포고 대기 중`
        : `🔥 [${titleName}] 공성전 진행 중!`;
    }
    if ($("siegeHpTimer")) {
      $("siegeHpTimer").textContent = ws.state === "prep"
        ? `⏳ 개전 ${formatCountdownMmSs(ws.remainMs)}`
        : `⏱️ 남은 ${formatCountdownMmSs(ws.remainMs)}`;
    }
    if ($("siegeHpFill")) $("siegeHpFill").style.width = `${pct}%`;
    if ($("siegeHpTxt")) $("siegeHpTxt").textContent = `❤️ ${curHp.toLocaleString()} / ${maxHp.toLocaleString()} (${((curHp / maxHp) * 100).toFixed(1)}%)`;
    if ($("siegeHpStatus")) {
      $("siegeHpStatus").textContent = aliveDef > 0
        ? `🛡️ 수비대 ${aliveDef}기 생존 (성 피해 50% 방어막)`
        : `🦅 학익진 집중 포화 · 정탄 & 전 스킬 100% 적중!`;
    }
    const rallyBtn = $("siegeRallyGuildBtn");
    if (rallyBtn) {
      rallyBtn.style.display = state.myGuild ? "" : "none";
    }
    wrap.classList.add("open");
  }

  $("siegeRallyGuildBtn")?.addEventListener("click", () => {
    if (currentSiegeHudTileKey) requestGuildSiegeRally(currentSiegeHudTileKey);
  });

  // 🔥 유저 화력 집중 타겟 기록: 공성장비(대포·투석기) 및 소환 병력이 유저가 치는 대상을 함께 집중 공격 (10초 유지)
  function setPlayerFocusTarget(kind, id, tileKey = null) {
    if (!kind || !id) return;
    state.playerFocusTarget = { kind, id, tileKey: tileKey || null, until: Date.now() + 10000 };
  }

  function attackCastle(tileKey, skillMult = 1.0) {
    const terr = state.territories[tileKey];
    if (!terr || terr.ownerId === state.userId) return;
    if (isGuildAllyOwner(terr.ownerId)) {
      notifyError("🤝 같은 길드(연맹) 동맹의 성은 공격할 수 없습니다!");
      return;
    }
    if (terr.ownerId && terr.isCapital) {
      notifyError(`🛡️ [${terr.ownerName || "영주"}]님의 최초 수도(본진)는 영구 불가침 구역으로 공격·점령할 수 없습니다!`);
      return;
    }

    const ws = getTerritoryWarStatus(terr);
    if (ws.state !== "none" && !isMyOrGuildWarDeclaration(terr)) {
      notifyError(`⛔ [${terr.warAttackerName || "타 세력"}]님이 선착순 독점 공성 진행 중입니다! (${formatCountdownMmSs(ws.remainMs)} 후 만료)`);
      return;
    }
    if (ws.state === "none") {
      declareWarOnTile(tileKey);
      return;
    }
    if (ws.state === "prep") {
      updateSiegeHudBar();
      notifyError(`선전 포고 준비 중입니다! ${formatCountdownMmSs(ws.remainMs)} 후에 캐슬 공격이 가능합니다!`);
      return;
    }

    const cLat = terr.castleLat ?? terr.bounds.centerLat;
    const cLng = terr.castleLng ?? terr.bounds.centerLng;
    // 공성 시에도 정탄(⚡ ×1.5 폭발) & 활 화살 정상 발동!
    const ammo = consumeAttackAmmoAndSoulshot(cLat, cLng, skillMult !== 1.0);
    if (!ammo.ok) return;

    state.inCombatUntil = Date.now() + 6500;
    state.activeSiegeTileKey = tileKey;
    // 캐슬 공격 시 해당 영지 내 모든 가드와 몬스터가 플레이어를 추격·공격 + 내 가드들도 공성 합류!
    triggerTerritoryAggro(tileKey);
    const myGuardCount = state.structures.filter((s) => s.type === "GUARD" && s.ownerId === state.userId).length;
    if (myGuardCount > 0 && !terr._guardsRallied) {
      terr._guardsRallied = true;
      showBanner(`🦅 내 경비대 ${myGuardCount}명이 학익진 공성전에 함께 출동합니다!`, 3500);
    }

    const aliveDefenders = state.structures.filter(
      (s) => s.tileKey === tileKey && s.ownerId !== state.userId && !isGuildAllyOwner(s.ownerId) && !s.isWreck && (s.type === "GUARD" || s.type === "ARCHER" || s.type === "CANNON")
    ).length;

    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const isCrit = Math.random() < derived.critChance;
    // 수비대 생존 시 캐슬 피해 50% 감소 × 🐉 드래곤 화염 브레스(탑승 시 ×1.5)
    const shieldMult = (aliveDefenders > 0 ? 0.5 : 1.0) * dragonFireMult(terr.castleLat ?? terr.bounds?.centerLat, terr.castleLng ?? terr.bounds?.centerLng);
    const dmg = Math.max(10, Math.round(derived.atk * skillMult * ammo.mult * shieldMult * (isCrit ? 1.65 : 1.0) * (0.92 + Math.random() * 0.16)));

    terr.castleHp = Math.max(0, terr.castleHp - dmg);
    trackMissionProgress("siege_pvp", 1);
    state.pos.anim = "attack";
    state.pos.animUntil = Date.now() + 450;
    state.pos.flip = cLng < state.pos.lng;

    SFX[isCrit ? "crit" : "slash"]();
    shakeMap(isCrit);
    spawnSlashArc(cLat, cLng);
    spawnBurst(cLat, cLng, ammo.usedSoulshot ? "#38bdf8" : (isCrit ? "#facc15" : "#f43f5e"), isCrit ? 115 : 80);
    const shieldTag = aliveDefenders > 0 ? " 🛡️방어막" : "";
    const ssTag = ammo.usedSoulshot ? " ⚡정탄" : "";
    floatText(cLat, cLng, `${isCrit ? "CRIT! " : ""}-${dmg.toLocaleString()}${ssTag}${shieldTag}`, isCrit ? "#fde047" : "#fb7185");
    updateSiegeHudBar();

    if (terr.castleHp <= 0) {
      completeConquest(tileKey);
    } else {
      renderTerritoryTile(tileKey);
      // 다른 실제 유저의 영지를 공격 중이라면 15초 주기로 상대방에게 침공 경보 전송!
      if (state.authenticated && supabase && terr.ownerId && terr.ownerId !== state.userId && !String(terr.ownerId).startsWith("rival_")) {
        const now = Date.now();
        if (now - (lastAttackReportAt[tileKey] || 0) >= 15000) {
          lastAttackReportAt[tileKey] = now;
          supabase.rpc("myworld_report_attack", {
            p_tile_key: tileKey,
            p_attacker_name: state.player?.charName || "적 영주",
            p_castle_hp: Math.round(terr.castleHp)
          }).then(null, () => {});
        }
      }
    }
  }

  async function completeConquest(tileKey) {
    if (state.activeSiegeTileKey === tileKey) state.activeSiegeTileKey = null;
    state.pendingTarget = null;
    const prevOwnerId = state.territories[tileKey]?.ownerId || null;
    if (prevOwnerId !== state.userId && isTerritoryLimitReached(state.territories, state.userId, state.isAdmin, myIslandApi?.hasIsland?.() ? 1 : 0)) {
      const cnt = getOwnedTerritoryCount(state.territories, state.userId);
      const tGuard = state.territories[tileKey];
      if (tGuard) tGuard.castleHp = Math.max(1, tGuard.castleHp || 1);
      notifyError(`⛔ 영지 보유 한도(${MAX_TERRITORIES_PER_USER}개)에 도달하여 더 이상 점령할 수 없습니다! (현재 ${cnt}/${MAX_TERRITORIES_PER_USER}개)`);
      return;
    }
    const res = applyConquest(state, tileKey, state.userId, state.player.charName);
    if (!res) return;
    if (prevOwnerId && prevOwnerId !== state.userId && /^[0-9a-f-]{36}$/i.test(prevOwnerId)) recordBountyEvent("invade", prevOwnerId);
    res.territory.warDeclaredAt = null;
    res.territory.warStartAt = null;
    res.territory.warExpiresAt = null;
    res.territory.warAttackerId = null;
    res.territory.warAttackerName = null;
    res.territory.warAttackerGuildId = null;
    res.territory.underAttackUntil = null;
    if (state.authenticated && supabase) {
      supabase.rpc("myworld_clear_war_declaration", { p_tile_key: tileKey }).then(null, () => {});
    }
    trackMissionProgress("conquer", 1);

    // Clear hostile monsters on conquered tile
    state.monsters = state.monsters.filter((m) => {
      if (m.tileKey === tileKey) {
        const mk = monsterMarkers.get(m.id);
        if (mk) map.removeLayer(mk);
        monsterMarkers.delete(m.id);
        return false;
      }
      return true;
    });

    const bonusGp = res.wasOtherPlayer ? 250 : 120 + res.territory.tier * 60;
    const bonusExp = res.wasOtherPlayer ? 500 : 240 + res.territory.tier * 120;
    creditGp(bonusGp, "myworld_conquest", `영지 점령 보너스 (${tileKey})`);
    state.player.totalConquests = (state.player.totalConquests || 0) + 1;
    const lvUp = gainExp(state.player, bonusExp);

    SFX.conquer();
    SFX.enchantOk();
    shakeMap(true);
    spawnBurst(res.territory.bounds.centerLat, res.territory.bounds.centerLng, "#facc15", 190);
    const celebTitle = res.territory.cityName || (res.isFirst ? "내 수도" : "새 영지");
    launchEnchantFireworks(`🎆 ${celebTitle} 캐슬 점령 대성공!! 👑`);
    setTimeout(() => launchEnchantFireworks(`👑 ${celebTitle} 승리 축포!! 🎆`), 1100);
    updateSiegeHudBar();

    if (res.isFirst) {
      showBanner(`👑 수도(본진) 점령 성공! 기본 돈나무 5그루 + 금광 1개 자동 설치 · +${bonusGp} 골드!`, 6500);
    } else if (res.wasOtherPlayer) {
      showBanner(`⚔️ 타 유저 영지 점령! 기존 시설 ${res.transferredCount}개가 모두 내 소유로 귀속되었습니다! (+${bonusGp} 골드)`, 6500);
    } else {
      showBanner(`🏰 추가 AI 영지 정복 완료! (+${bonusGp} 골드${lvUp ? " · 🎉 레벨업!" : ""} · 이미 영지 보유 중이므로 무료 돈나무·금광은 미지급)`, 6000);
    }

    // Re-render grid so newly adjacent territories unlock
    ensureSurroundingTerritories(res.territory.bounds.centerLat, res.territory.bounds.centerLng);
    renderAllStructures();
    updateHUD();
    saveLocal();

    // Sync to Supabase if authenticated (내 깃발 정보 함께 저장 + 이전 영주에게 점령 경보 자동 발송)
    if (state.authenticated && supabase) {
      try {
        await supabase.rpc("myworld_conquer_territory", {
          p_tile_key: tileKey,
          p_x: res.territory.x,
          p_y: res.territory.y,
          p_terrain: res.territory.terrainType || "LAND",
          p_center_lat: res.territory.bounds.centerLat,
          p_center_lng: res.territory.bounds.centerLng,
          p_flag_preset: state.player?.flagPreset || "🚩",
          p_flag_image: state.player?.flagImage || null,
          p_owner_name: state.player?.charName || null
        });
      } catch (_) {}
    }
  }

  // ============================================================
  // Structures Rendering (Trees 1..11, Gold Mine + Miner, Towers, Guards, Shop, Harbor + Ships)
  // 리소스 최적화: 내 소유 시설 + 플레이어가 현재 진입한 타 유저 영지 시설만 렌더링
  // ============================================================
  function renderAllStructures() {
    const playerTileKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    // v0.176: 다른 유저 시설(돈나무·금광·타워 등)도 화면에 보이는 범위면 표시
    //   (예전에는 그 영지 칸 안에 들어가야만 보여서, 옆에서는 남이 심은 돈나무가 안 보였음)
    let viewBounds = null;
    try { if (map.getZoom() >= 14) viewBounds = map.getBounds().pad(0.15); } catch (_) {}
    let remoteShown = 0;
    const visibleStructs = state.isAdmin
      ? state.structures
      : state.structures.filter((s) => {
        if (s.ownerId === state.userId || s.tileKey === playerTileKey) return true;
        if (!viewBounds || s.lat == null || s.lng == null || remoteShown >= 400) return false;
        if (!viewBounds.contains([s.lat, s.lng])) return false;
        remoteShown++;
        return true;
      });
    const validIds = new Set(visibleStructs.map((s) => s.id));
    for (const [id, entry] of structMarkers) {
      if (!validIds.has(id)) {
        map.removeLayer(entry.marker);
        if (entry.extraMarker) map.removeLayer(entry.extraMarker);
        structMarkers.delete(id);
      }
    }

    visibleStructs.forEach((s) => renderSingleStructure(s));
  }

  function renderSingleStructure(s) {
    const isMine = s.ownerId === state.userId;
    const existing = structMarkers.get(s.id);

    // 🪩 콜로세움 나이트클럽 바닥 아래에 겹치는 돈나무·기타 시설은 지도에서 숨김 (v0.265)
    if (s.type !== "NIGHTCLUB" && isInNightclubZone(s.lat, s.lng, 4)) {
      if (existing) {
        try { map.removeLayer(existing.marker); } catch (_) {}
        if (existing.extraMarker) try { map.removeLayer(existing.extraMarker); } catch (_) {}
        structMarkers.delete(s.id);
      }
      return;
    }

    let html = "";
    let size = [44, 52];

    if (s.type === "TREE") {
      const th = getTreeHarvestValueGp(s, state.globalTreeCount, state.globalTreePoolPerTree || 0);
      html = `
        <div class="wm-marker">
          <img class="struct-img tree-img" src="${th.evo.img}" alt="돈나무" />
          <div class="wm-name-plate ${isMine ? "player" : "boss"}">🌳 Lv.${th.evo.stage} (수확 ${th.harvestGp.toLocaleString()}골드)${s.thiefLossPct ? ` <span style="color:#fca5a5;">🪓-${s.thiefLossPct}%</span>` : ""}</div>
        </div>
      `;
    } else if (s.type === "MINE") {
      if (!s.reserveMaxGp) {
        const r = rollMineReserveGp();
        s.reserveMaxGp = r;
        s.reserveRemainGp = r;
        s.miners = s.miners || 1;
      }
      const mr = calcMineRates(s);
      const mineLabel = s.collapsed
        ? "⚠️ 갱도 붕괴! 광부 갇힘"
        : mr.remRes <= 0
          ? "⛏️ 고갈 (삭제 가능)"
          : `⛏️ 광부${mr.miners} · ${Math.round(mr.remRes).toLocaleString()}골드`;
      html = `
        <div class="wm-marker${s.collapsed ? " mine-collapsed" : ""}">
          ${s.collapsed ? `<img class="mine-rubble" src="../assets/images/worldmap/crisis/rubble.png" alt="" />` : ""}
          <img class="struct-img" src="${ASSETS.goldMine}" alt="금광" />
          <div class="wm-name-plate ${isMine ? "player" : "boss"}">${mineLabel}</div>
        </div>
      `;
    } else if (s.type === "CATHEDRAL") {
      html = `
        <div class="wm-marker">
          <img class="struct-img ov-cathedral3d-2d-img" src="${ASSETS.cathedral}" style="width:62px;height:62px;filter:drop-shadow(0 0 12px rgba(250,204,21,0.85));opacity:${window.__mwIsCathedral3dActive?.() ? 0 : 1};" alt="성당" />
          <div class="wm-name-plate ${isMine ? "player" : "boss"}">⛪ 성당 (축복 · 바르칸)</div>
        </div>
      `;
      size = [68, 76];
    } else if (s.type === "CORN_FARM") {
      startCornFarmFx();
      const cfSeed = Math.abs(String(s.id || "1").split("").reduce((a, c) => ((a * 31) + c.charCodeAt(0)) | 0, 7)) % 997 + 1;
      const mPerPx = (156543.03392 * Math.cos(((s.lat || 0) * Math.PI) / 180)) / Math.pow(2, map.getZoom());
      const fxPx = Math.max(120, Math.min(900, Math.round(480 / Math.max(0.2, mPerPx))));
      html = `
        <div class="wm-marker" style="pointer-events:none;position:relative;width:${fxPx}px;height:${fxPx}px;display:flex;align-items:flex-start;justify-content:center;">
          <canvas class="cf-fx-canvas" data-seed="${cfSeed}" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;"></canvas>
          <div class="wm-name-plate ${isMine ? "player" : "boss"}" style="pointer-events:auto;cursor:pointer;position:relative;z-index:2;margin-top:-10px;border-color:#facc15;color:#fef08a;padding:3px 10px;font-size:11px;box-shadow:0 3px 10px rgba(0,0,0,0.65);">🌽 옥수수 농장 (1일 500~1,000kg)</div>
        </div>
      `;
      size = [fxPx, fxPx];
    } else if (s.type === "WINDMILL") {
      startFarmWindmillFx();
      const mPerPx = (156543.03392 * Math.cos(((s.lat || 0) * Math.PI) / 180)) / Math.pow(2, map.getZoom());
      const wmPx = Math.max(64, Math.min(220, Math.round(115 / Math.max(0.2, mPerPx))));
      html = `
        <div class="wm-marker">
          <canvas class="farm-wm-canvas" style="width:${wmPx}px;height:${wmPx}px;display:block;filter:drop-shadow(0 6px 10px rgba(0,0,0,0.45));"></canvas>
          <div class="wm-name-plate ${isMine ? "player" : "boss"}" style="border-color:#4ade80;color:#bbf7d0;">🌬️ 풍차 (+25골드/분)</div>
        </div>
      `;
      size = [wmPx + 8, wmPx + 20];
    } else if (s.type === "OIL_RIG") {
      html = `
        <div class="wm-marker">
          <div class="wm-name-plate ${isMine ? "player" : "boss"}" style="border-color:#38bdf8;color:#e0f2fe;background:rgba(15,23,42,0.92);padding:3px 10px;font-size:11px;box-shadow:0 3px 10px rgba(0,0,0,0.65);">🛢️ 두바이유 시추선 (1일 3~7만 배럴)</div>
        </div>
      `;
      size = [210, 28];
    } else if (s.type === "STREETLIGHT") {
      html = `
        <div class="wm-marker" title="🏮 가로등 (야간 반경 10m 조명)">
          <svg width="26" height="36" viewBox="0 0 26 36" style="filter:drop-shadow(0 0 8px rgba(254,240,138,0.95)) drop-shadow(0 2px 3px rgba(0,0,0,0.75));">
            <ellipse cx="13" cy="33" rx="6" ry="2.2" fill="rgba(0,0,0,0.45)"/>
            <rect x="11.5" y="13" width="3" height="20" rx="1.2" fill="#334155" stroke="#94a3b8" stroke-width="0.6"/>
            <rect x="8.5" y="31" width="9" height="2.6" rx="1.2" fill="#1e293b"/>
            <path d="M7 11 L13 4 L19 11 Z" fill="#1e293b" stroke="#facc15" stroke-width="0.9"/>
            <circle cx="13" cy="12" r="4.6" fill="#fef08a" stroke="#f59e0b" stroke-width="1.2"/>
            <circle cx="13" cy="12" r="2.2" fill="#ffffff"/>
          </svg>
        </div>
      `;
      size = [28, 38];
    } else if (s.type === "NIGHTCLUB") {
      html = `
        <div class="wm-marker">
          <div class="wm-name-plate player" style="border-color:#e879f9;background:linear-gradient(135deg,rgba(88,28,135,0.92),rgba(15,23,42,0.92));color:#f5d0fe;padding:3px 10px;font-size:11px;box-shadow:0 0 14px rgba(232,121,249,0.75);">🪩 콜로세움 나이트클럽 · 입장 💎50 (22~06시)</div>
        </div>
      `;
      size = [210, 28];
    } else if (s.type === "HARBOR") {
      const hEvo = getHarborEvolution(s.harborStartPoolGp || 0, state.globalHarborPoolGp, s.harborClaimedGp || 0);
      const tShips = s.tradeShips || 0;
      const fBoats = s.fishingBoats || 0;
      const boatTag = (tShips + fBoats > 0) ? ` · ⛵${tShips} 🎣${fBoats}` : "";
      const harborPx = 280;
      size = [harborPx, harborPx + 14];
      html = `
        <div class="wm-marker">
          <img class="struct-img" src="${ASSETS.harbor}" style="width:${harborPx}px;height:${harborPx}px;max-width:none;max-height:none;filter:drop-shadow(0 8px 16px rgba(0,0,0,0.65));" alt="항구" />
          <div class="wm-name-plate ${isMine ? "player" : "boss"}">⚓ 항구 (+${hEvo.claimableGp.toLocaleString()}골드${boatTag})</div>
        </div>
      `;
    } else if (s.type === "ARCHER") {
      const cs = getCombatStructureStats(s);
      const isWreck = Boolean(s.isWreck);
      const barPct = isWreck
        ? Math.max(0, Math.min(100, ((s.wreckHp || 0) / (s.wreckMaxHp || 1)) * 100))
        : Math.max(0, Math.min(100, ((s.hp ?? cs.maxHp) / (s.maxHp || cs.maxHp)) * 100));
      const hpBar = `<div class="wm-hp-bar"><div class="wm-hp-fill ${isMine && !isWreck ? "ally" : ""}" style="width:${barPct}%;${isWreck ? "background:#f97316;" : ""}"></div></div>`;
      const wreckStyle = isWreck ? "filter:grayscale(1) brightness(0.58);" : "";
      const lbl = isWreck ? "🔧 아처 파손(수리)" : (isMine ? `🏹 아처 Lv.${cs.level}` : `🏹 수비 아처 Lv.${cs.level}`);
      const towerPx = Math.round(50 * getLevelBuildingScale(cs.level, 1.32));
      size = [towerPx - 6, towerPx + 2];
      html = `
        <div class="wm-marker">
          ${hpBar}
          <img class="struct-img tower-img" src="${getLevelBuildingImage("archer", cs.level)}" style="${wreckStyle}width:${towerPx}px;height:${towerPx}px;" alt="아처타워 Lv.${cs.level}" />
          <div class="wm-name-plate ${isMine ? "player" : "boss"}">${lbl}</div>
        </div>
      `;
    } else if (s.type === "CANNON") {
      const cs = getCombatStructureStats(s);
      const isWreck = Boolean(s.isWreck);
      const barPct = isWreck
        ? Math.max(0, Math.min(100, ((s.wreckHp || 0) / (s.wreckMaxHp || 1)) * 100))
        : Math.max(0, Math.min(100, ((s.hp ?? cs.maxHp) / (s.maxHp || cs.maxHp)) * 100));
      const hpBar = `<div class="wm-hp-bar"><div class="wm-hp-fill ${isMine && !isWreck ? "ally" : ""}" style="width:${barPct}%;${isWreck ? "background:#f97316;" : ""}"></div></div>`;
      const wreckStyle = isWreck ? "filter:grayscale(1) brightness(0.58);" : "";
      const lbl = isWreck ? "🔧 캐논 파손(수리)" : (isMine ? `💣 캐논 Lv.${cs.level}` : `💣 수비 캐논 Lv.${cs.level}`);
      const towerPx = Math.round(50 * getLevelBuildingScale(cs.level, 1.32));
      size = [towerPx - 6, towerPx + 2];
      html = `
        <div class="wm-marker">
          ${hpBar}
          <img class="struct-img tower-img" src="${getLevelBuildingImage("cannon", cs.level)}" style="${wreckStyle}width:${towerPx}px;height:${towerPx}px;" alt="캐논타워 Lv.${cs.level}" />
          <div class="wm-name-plate ${isMine ? "player" : "boss"}">${lbl}</div>
        </div>
      `;
    } else if (s.type === "SHOP") {
      html = `
        <div class="wm-marker">
          <img class="struct-img" src="${ASSETS.shop}" alt="상점" />
          <div class="wm-name-plate ${isMine ? "player" : "boss"}">🏪 상점</div>
        </div>
      `;
    } else if (isAllyCombatUnit(s.type)) {
      const isSiegeEngine = s.type === "MOBILE_CANNON" || s.type === "CATAPULT";
      const frame = isSiegeEngine
        ? getSiegeFrameUrl(s.type, s.dir, "idle", 0, 0, 0)
        : getGuardFrameUrl(s.level || 1, "idle", animTick, s.type);
      const hpPct = s.maxHp ? Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100)) : 100;
      const hpBar = `<div class="wm-hp-bar"><div class="wm-hp-fill ${isMine ? "ally" : ""}" style="width:${hpPct}%"></div></div>`;
      const allyRing = isMine ? `<div class="ally-ring"></div>` : "";
      const spec = STRUCTURE_SPECS[s.type] || { icon: "🛡️", name: "가드" };
      const lbl = isMine ? `💚 ${spec.icon}${spec.name.split(" ")[0]} Lv.${s.level || 1}` : "🔴 적 경비병";
      html = `
        <div class="wm-marker">
          ${hpBar}
          ${allyRing}
          <img class="struct-img ${isSiegeEngine ? `siege-img ${s.type === "CATAPULT" ? "siege-catapult" : "siege-cannon"}` : "guard-img"} ${isMine ? "ally-aura" : ""}" src="${frame}" alt="${spec.name}" />
          <div class="wm-name-plate ${isMine ? "ally-guard" : "boss"}">${lbl}</div>
        </div>
      `;
    }

    // v0.514: 경비병·공성병기(이동 유닛) 외 건물·시설은 지도 줌과 완전 동기화 (앵커 기준으로 확대·축소)
    const zsHtml = isAllyCombatUnit(s.type) ? html : `<div class="wm-zsync" style="transform-origin:${size[0] / 2}px ${size[1] - 8}px;">${html}</div>`;
    const icon = L.divIcon({ className: "", html: zsHtml, iconSize: size, iconAnchor: [size[0] / 2, size[1] - 8] });

    const markerPos = s.type === "NIGHTCLUB"
      ? [s.lat + (104 / 111320) * 0.96, s.lng]
      : s.type === "OIL_RIG"
        ? [s.lat + (105 / 111320) * 0.96, s.lng]
        : ((!isAllyCombatUnit(s.type) && !["CATHEDRAL", "CORN_FARM"].includes(s.type) && cityFormsApi?.displayPos?.(s.lat, s.lng)) || [s.lat, s.lng]); // v0.554: 건물·물·길 위면 가까운 공터에 표시
    if (existing) {
      existing.marker.setIcon(icon);
      existing.marker.setLatLng(markerPos);
      if (s.type === "CORN_FARM") {
        const el = existing.marker.getElement?.();
        if (el) el.style.pointerEvents = "none";
      }
      return;
    }

    const marker = L.marker(markerPos, {
      icon,
      zIndexOffset: s.type === "NIGHTCLUB" ? 455 : s.type === "CORN_FARM" ? 360 : s.type === "OIL_RIG" ? 450 : 420
    }).addTo(map);
    if (s.type === "CORN_FARM") {
      const el = marker.getElement?.();
      if (el) el.style.pointerEvents = "none";
    }
    marker.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      onStructureClick(s);
    });

    // Extra animated companion: Miner (villager) for Gold Mine, Trade Ship for Harbor, Stadium-sized Arena for Nightclub, World-scale Overlay for Corn Farm & Oil Rig
    let extraMarker = null;
    let minerState = null;
    let shipState = null;
    if (s.type === "CORN_FARM") {
      // 실제 지형 비율 대농장 (±240m × ±240m = 480m×480m · 캐릭터와 1:1 비율 · 바닥 클릭 통과로 농장 내부 자유 보행!)
      const dLat = 240 / 111320;
      const dLng = 240 / (111320 * Math.cos((s.lat * Math.PI) / 180));
      extraMarker = L.imageOverlay(
        ASSETS.cornFarm,
        [[s.lat - dLat, s.lng - dLng], [s.lat + dLat, s.lng + dLng]],
        { interactive: false, className: "cf-farm-overlay", zIndex: 312 }
      ).addTo(map);
    } else if (s.type === "OIL_RIG") {
      // 실제 해상 플랫폼 비율 시추선 (±105m × ±105m = 210m×210m · 캐릭터·범선과 자연스러운 비율)
      const dLat = 105 / 111320;
      const dLng = 105 / (111320 * Math.cos((s.lat * Math.PI) / 180));
      extraMarker = L.imageOverlay(
        ASSETS.oilRig,
        [[s.lat - dLat, s.lng - dLng], [s.lat + dLat, s.lng + dLng]],
        { interactive: false, className: "oil-rig-overlay", zIndex: 314 }
      ).addTo(map);
    } else if (s.type === "NIGHTCLUB") {
      // 경기장 사이즈(±185m × ±104m · 370m×208m 16:9) 콜로세움 나이트클럽 항시 설치!
      // interactive: false → 바닥 클릭을 가로채지 않아 캐릭터가 클럽 내부·무대·바를 자유롭게 걸어다닐 수 있음 (v0.267)
      const dLat = 104 / 111320;
      const dLng = 185 / (111320 * Math.cos((s.lat * Math.PI) / 180));
      extraMarker = L.imageOverlay(
        ASSETS.nightclub,
        [[s.lat - dLat, s.lng - dLng], [s.lat + dLat, s.lng + dLng]],
        { interactive: false, className: "nc-arena-overlay", zIndex: 315 }
      ).addTo(map);
      // 이미 클럽 바닥 안에 렌더되어 있던 돈나무·기타 시설 마커 즉시 숨김 (v0.265)
      for (const [sid, entry] of [...structMarkers.entries()]) {
        const other = (state.structures || []).find((x) => x.id === sid);
        if (!other || other.type === "NIGHTCLUB") continue;
        if (isInNightclubZone(other.lat, other.lng, 4)) {
          try { map.removeLayer(entry.marker); } catch (_) {}
          if (entry.extraMarker) try { map.removeLayer(entry.extraMarker); } catch (_) {}
          structMarkers.delete(sid);
        }
      }
    } else if (s.type === "MINE") {
      const mIcon = L.divIcon({
        className: "",
        html: `<div class="wm-marker"><img class="miner-img" src="${getMinerFrameUrl("mine", 0)}" alt="광부" /></div>`,
        iconSize: [38, 44],
        iconAnchor: [19, 34]
      });
      const startLat = s.lat - 0.00003;
      const startLng = s.lng - 0.00005;
      extraMarker = L.marker([startLat, startLng], { icon: mIcon, interactive: false, zIndexOffset: 430 }).addTo(map);
      minerState = { lat: startLat, lng: startLng, flip: false, phase: "MINING", phaseUntil: Date.now() + 3000 + Math.random() * 1500 };
    } else if (s.type === "HARBOR") {
      // ⛵ 항구 정박 3D 범선(model-3d-layer.js)이 물 위 정박 좌표를 쓰도록 수로 좌표만 1회 확보 (2D 왕복 이동선 제거)
      const route = Array.isArray(s.waterRoute) && s.waterRoute.length >= 2 ? s.waterRoute : null;
      if (!route) {
        const terr = state.territories[s.tileKey];
        if (terr?.bounds) {
          fetchTileWaterPaths(terr.bounds).then((paths) => {
            const match = findNearestWaterRoute(paths, s.lat, s.lng);
            if (match.route.length >= 2 && match.distM <= 180) {
              s.waterRoute = match.route;
              saveLocal();
            }
          });
        }
      }
    }

    structMarkers.set(s.id, { marker, extraMarker, lastShotAt: 0, angle: Math.random() * Math.PI * 2, minerState, shipState });
  }

  function onStructureClick(s) {
    // 내 영지 안에 있는 모든 시설(이전 영주가 심은 돈나무·금광·타워 포함)은 전부 내 소유!
    const inMyTerr = Boolean(s.tileKey && state.territories[s.tileKey]?.ownerId === state.userId && !s.isAiDefense);
    if (inMyTerr && s.ownerId !== state.userId) {
      s.ownerId = state.userId;
      s.fromDbRemote = false;
      if (state.authenticated && supabase) {
        supabase.rpc("myworld_claim_territory_structures", { p_tile_key: s.tileKey }).then(null, () => {});
      }
    }

    const isEnemyDefense = s.ownerId !== state.userId && !inMyTerr && (s.type === "ARCHER" || s.type === "CANNON" || s.type === "GUARD");
    if (isEnemyDefense) {
      const d = distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng);
      const atkRange = getPlayerAttackRangeM();
      if (d > atkRange) {
        state.pendingTarget = { kind: "defense", id: s.id };
        moveValkyrieTo(s.lat, s.lng);
        showBanner(`⚔️ 적 성 수비대로 ${atkRange}m 사거리 접근 중!`);
        return;
      }
      damageEnemyDefense(s, 1.0);
      return;
    }

    if (s.type === "NIGHTCLUB") {
      nightclubApi?.openNightclubModal?.(s);
      return;
    }

    if (s.ownerId === state.userId || inMyTerr || s.type === "CATHEDRAL") {
      openStructureDetailModal(s);
      return;
    }

    const spec = STRUCTURE_SPECS[s.type];
    showBanner(`${spec.icon} ${spec.name} (타 유저 시설)`);
  }

  // ⛪ 성당 축복 신성한 빛기둥·황금 후광·입자 애니메이션 (v0.234)
  function spawnCathedralBlessingVfx(lat, lng) {
    try {
      const pt = map.latLngToContainerPoint([lat, lng]);
      const host = document.body;
      // 1) 하늘에서 내려오는 신성한 황금 빛기둥
      const beam = document.createElement("div");
      beam.className = "vfx-cathedral-beam";
      beam.style.left = `${pt.x}px`;
      beam.style.top = `${pt.y}px`;
      host.appendChild(beam);
      setTimeout(() => beam.remove(), 1450);

      // 2) 2연속 황금 축복 후광 파동
      for (let i = 0; i < 2; i++) {
        const halo = document.createElement("div");
        halo.className = "vfx-cathedral-halo";
        halo.style.left = `${pt.x}px`;
        halo.style.top = `${pt.y}px`;
        halo.style.animationDelay = `${i * 0.22}s`;
        host.appendChild(halo);
        setTimeout(() => halo.remove(), 1400 + i * 220);
      }

      // 3) 상승하는 성스러운 황금 십자가·별빛 파티클 14개
      const icons = ["✦", "✧", "✨", "✟", "⭐"];
      for (let i = 0; i < 14; i++) {
        const sp = document.createElement("div");
        sp.className = "vfx-cathedral-spark";
        sp.textContent = icons[i % icons.length];
        const dx = (Math.random() - 0.5) * 96;
        const dy = -48 - Math.random() * 88;
        sp.style.left = `${pt.x + (Math.random() - 0.5) * 44}px`;
        sp.style.top = `${pt.y + (Math.random() - 0.5) * 20}px`;
        sp.style.setProperty("--dx", `${dx.toFixed(0)}px`);
        sp.style.setProperty("--dy", `${dy.toFixed(0)}px`);
        sp.style.animationDelay = `${(i * 0.055).toFixed(2)}s`;
        host.appendChild(sp);
        setTimeout(() => sp.remove(), 1550);
      }
    } catch (_) {}
    spawnBurst(lat, lng, "#fde047", 120);
    floatText(lat, lng, "⛪ 성당의 축복! 5분간 공/방 ×1.2 ✨", "#fef08a");
  }

  let cathedralTaxClaiming = false;
  async function claimCathedralTaxRevenue() {
    if (!state.authenticated || !supabase || !state.player?.created || cathedralTaxClaiming) return;
    cathedralTaxClaiming = true;
    try {
      const { data, error } = await supabase.rpc("myworld_claim_cathedral_tax");
      if (!error && data?.ok && Number(data.total_tax || 0) > 0) {
        const tax = Number(data.total_tax);
        const cnt = Number(data.count || 1);
        creditGp(tax);
        SFX.coin();
        showBanner(`⛪ 성당 기부 영지 세금(10%) +${tax.toLocaleString()} 골드 수령! (${cnt}건)`, 5000, "ok");
        updateHUD();
        saveLocal();
      }
    } catch (_) {
    } finally {
      cathedralTaxClaiming = false;
    }
  }

  let cornHarvestBusy = false;
  async function syncCornFarmHarvest(manual = false) {
    if (cornHarvestBusy || !state.authenticated || !supabase || !state.player?.created) return null;
    cornHarvestBusy = true;
    try {
      const { data, error } = await supabase.rpc("myworld_corn_harvest");
      if (error || !data?.ok) {
        if (manual) notifyError(data?.error || error?.message || "옥수수 농장 생산 정산에 실패했습니다.");
        return null;
      }
      const harvested = Math.max(0, Math.floor(Number(data.harvestedKg || 0)));
      const totalCorn = Math.max(0, Math.floor(Number(data.totalCornKg || 0)));
      state.player.cornKg = totalCorn;
      saveLocal();
      if (harvested > 0) {
        SFX.enchantOk();
        showBanner(`🌽 옥수수 농장 자동 생산 수확! +${harvested.toLocaleString()} kg (총 보유: ${totalCorn.toLocaleString()} kg · 추후 농산물 거래소 판매 가능)`, 6500, "ok");
      } else if (manual) {
        const remSec = Math.max(0, Number(data.nextReadyInSec || 0));
        const h = Math.floor(remSec / 3600);
        const m = Math.floor((remSec % 3600) / 60);
        showBanner(`🌽 현재 보유 옥수수: ${totalCorn.toLocaleString()} kg · 다음 자동 생산까지 약 ${h}시간 ${m}분`, 4500, "ok");
      }
      return data;
    } catch (_) {
      return null;
    } finally {
      cornHarvestBusy = false;
    }
  }

  let oilHarvestBusy = false;
  async function syncOilRigHarvest(manual = false) {
    if (oilHarvestBusy || !state.authenticated || !supabase || !state.player?.created) return null;
    oilHarvestBusy = true;
    try {
      const { data, error } = await supabase.rpc("myworld_oil_harvest");
      if (error || !data?.ok) {
        if (manual) notifyError(data?.error || error?.message || "두바이유 시추선 생산 정산에 실패했습니다.");
        return null;
      }
      const harvested = Math.max(0, Math.floor(Number(data.harvestedBbl || 0)));
      const totalOil = Math.max(0, Math.floor(Number(data.totalOilBbl || 0)));
      state.player.dubaiOilBbl = totalOil;
      saveLocal();
      if (harvested > 0) {
        SFX.enchantOk();
        showBanner(`🛢️ 두바이유 시추선 자동 생산 수확! +${harvested.toLocaleString()} 배럴 (총 보유: ${totalOil.toLocaleString()} 배럴 · 추후 원자재 거래소 판매 가능)`, 6500, "ok");
      } else if (manual) {
        const remSec = Math.max(0, Number(data.nextReadyInSec || 0));
        const h = Math.floor(remSec / 3600);
        const m = Math.floor((remSec % 3600) / 60);
        showBanner(`🛢️ 현재 보유 두바이유: ${totalOil.toLocaleString()} 배럴 · 다음 자동 생산까지 약 ${h}시간 ${m}분`, 4500, "ok");
      }
      return data;
    } catch (_) {
      return null;
    } finally {
      oilHarvestBusy = false;
    }
  }

  async function donateAtCathedral(s) {
    if (!state.player?.created) return;
    if (state.gpBalance < CATHEDRAL_DONATE_GOLD) {
      notifyError(`골드가 부족합니다! (기부금: ${CATHEDRAL_DONATE_GOLD.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
      return;
    }
    const taxGold = Math.floor(CATHEDRAL_DONATE_GOLD * CATHEDRAL_TAX_RATE);
    state.gpBalance -= CATHEDRAL_DONATE_GOLD;
    queueGpDelta(-CATHEDRAL_DONATE_GOLD, "myworld_cathedral_donate", "성당 축복 기부 (5분 공/방 ×1.2)");
    state.player.cathedralBlessingUntil = Date.now() + CATHEDRAL_BLESS_DURATION_MS;

    $("structDetailModal")?.classList.remove("open");
    SFX.enchantOk();
    spawnCathedralBlessingVfx(state.pos.lat, state.pos.lng);
    updatePlayerMarkerInPlace();
    updateHUD();
    saveLocal();

    const terr = state.territories[s.tileKey];
    const ownerId = terr?.ownerId || s.ownerId;
    const ownerName = terr?.ownerName || "영주";
    showBanner(`⛪ 성당에 ${CATHEDRAL_DONATE_GOLD.toLocaleString()} 골드 기부 완료! 5분간 공격력·방어력 ×${CATHEDRAL_BLESS_MULT} 축복 발동 (영지 세금 ${taxGold.toLocaleString()} 골드 → ${ownerName})`, 5500, "ok");

    if (state.authenticated && supabase && ownerId && /^[0-9a-f-]{36}$/i.test(String(ownerId))) {
      try {
        await supabase.rpc("myworld_cathedral_donate", {
          p_tile_key: s.tileKey,
          p_owner_id: ownerId,
          p_amount: CATHEDRAL_DONATE_GOLD,
          p_donor_name: state.player.charName || ""
        });
        if (ownerId === state.userId) {
          await claimCathedralTaxRevenue();
        }
      } catch (_) {}
    } else if (ownerId === state.userId) {
      // 오프라인/로컬 테스트 시에도 내 성당이면 세금 10% 즉시 귀속
      creditGp(taxGold);
      updateHUD();
      saveLocal();
      syncProfileToSupabase();
      syncLiveMultiplayerPresence(true, true);
    }
  }

  // 🌾 돈나무 수확 (수확 후 나무 삭제) — 시설 창 버튼과 🤖 자동 플레이가 함께 사용 (v0.344)
  function harvestTreeStruct(s) {
    const res = harvestMoneyTreeById(state, s.id, state.userId);
    if (!res.ok) { notifyError(res.error); return false; }
    creditGp(res.harvestGp);
    const entry = structMarkers.get(s.id);
    if (entry) {
      map.removeLayer(entry.marker);
      if (entry.extraMarker) map.removeLayer(entry.extraMarker);
      structMarkers.delete(s.id);
    }
    SFX.buy();
    spawnBurst(s.lat, s.lng, "#fde047", 110);
    floatText(s.lat, s.lng, `🌾 수확 +${res.harvestGp.toLocaleString()} 골드!`, "#fde047");
    showBanner(`🌾 돈나무(Lv.${res.evo.stage}) 수확 완료! +${res.harvestGp.toLocaleString()} 골드 획득 (수확된 돈나무 삭제됨)`, 4500);
    updateHUD();
    saveLocal();
    if (state.authenticated && supabase) {
      // v0.179: 서버 행 id(dbId)로 삭제 — 로컬 id로 보내면 서버에서 지워지지 않아 남의 화면에 수확한 나무가 계속 남았음
      supabase.rpc("myworld_delete_structure", { p_struct_id: s.dbId || s.id }).then(null, () => {});
    }
    return true;
  }

  // ⚓ 무역항 배당 수령 — 시설 창 버튼과 🤖 자동 플레이가 함께 사용 (v0.344)
  function claimHarborDividend(s) {
    const hEvo = getHarborEvolution(s.harborStartPoolGp || 0, state.globalHarborPoolGp, s.harborClaimedGp || 0);
    if (hEvo.claimableGp <= 0) return false;
    s.harborClaimedGp = (s.harborClaimedGp || 0) + hEvo.claimableGp;
    creditGp(hEvo.claimableGp);
    SFX.buy();
    showBanner(`⚓ 무역항 배당 수익 +${hEvo.claimableGp.toLocaleString()} 골드 수령 완료!`);
    renderSingleStructure(s);
    updateHUD();
    saveLocal();
    return true;
  }

  function openStructureDetailModal(s) {
    const spec = STRUCTURE_SPECS[s.type];
    $("structDetailTitle").textContent = `${spec.icon} ${spec.name} 관리`;
    let infoHtml = "";
    let actionsHtml = "";

    if (s.type === "MINE") {
      SFX.mine(); // 금광 클릭 시 곡괭이 채굴 사운드!
      const mr = calcMineRates(s);
      infoHtml = `
        <div>총 매장량: <strong style="color:#fde047;">${mr.maxRes.toLocaleString()} 골드</strong> (랜덤 5,000~1,500,000 골드)</div>
        <div>잔여 매장량: <strong style="color:${mr.remRes > 0 ? "#6ee7b7" : "#fb7185"};">${Math.round(mr.remRes).toLocaleString()} 골드</strong></div>
        <div>배치 광부: <strong style="color:#38bdf8;">${mr.miners} / ${MAX_MINERS_PER_MINE}명</strong></div>
        <div>광부 1인 일일 채굴량(매장량의 1/2000): <strong>${mr.perMinerDailyGp.toFixed(1)} 골드/일</strong></div>
        <div>현재 총 채굴 속도: <strong style="color:#fde047;">${mr.totalDailyGp.toFixed(1)} 골드/일</strong> (${mr.gpPerMin.toFixed(2)} 골드/분)</div>
      `;
      actionsHtml += `
        <button class="m-btn gold" id="hireMinerBtn" type="button" ${mr.miners >= MAX_MINERS_PER_MINE ? "disabled" : ""}>
          ⛏️ 광부 추가 고용 (+1명 · ${MINER_HIRE_COST_GP} 골드) [${mr.miners}/${MAX_MINERS_PER_MINE}]
        </button>
      `;
    } else if (s.type === "TREE") {
      const th = getTreeHarvestValueGp(s, state.globalTreeCount, state.globalTreePoolPerTree || 0);
      const curPerNew = (1000 / Math.max(1, Number(state.globalTreeCount || 1)));
      const perNewTxt = curPerNew < 10 ? curPerNew.toFixed(2) : curPerNew.toLocaleString(undefined, { maximumFractionDigits: 2 });
      const growthTxt = th.growthGp.toLocaleString(undefined, { maximumFractionDigits: 2 });
      infoHtml = `
        <div>현재 단계: <strong style="color:#fde047;">🌳 Lv.${th.evo.stage} / 11</strong> (월드 전체 ${Number(state.globalTreeCount || 0).toLocaleString()}그루)</div>
        <div>누적 성장: <strong style="color:#6ee7b7;">+${growthTxt} 골드</strong> <small style="color:#94a3b8;">(후속 식재 ${th.evo.afterCount.toLocaleString()}회 · 신규 1그루당 현재 +${perNewTxt} 골드)</small></div>
        <div style="margin-top:4px;font-size:13px;">수확 획득 골드: <strong style="color:#fde047;">💰 ${th.harvestGp.toLocaleString()} 골드</strong> <small style="color:#cbd5e1;">(수확 시 소수점 이하 삭감)</small></div>
        <div style="color:#fca5a5;margin-top:4px;"><small>※ 신규 돈나무 1그루(1,000 골드) 식재 시 기존 모든 나무에 (1,000 ÷ 전체 나무 수) 골드가 소수점까지 누적되며, 수확 시 소수점 이하는 삭감되고 나무는 삭제됩니다.</small></div>
      `;
      actionsHtml += `
        <button class="m-btn gold" id="harvestTreeBtn" type="button" ${th.harvestGp <= 0 ? "disabled" : ""}>
          ${th.harvestGp > 0 ? `🌾 돈나무 수확하기 (+${th.harvestGp.toLocaleString()} 골드 · 수확 후 삭제)` : `🌱 성장 대기 중 (현재 ${growthTxt} 골드 · 1 골드 이상부터 수확 가능)`}
        </button>
      `;
    } else if (s.type === "CATHEDRAL") {
      const terr = state.territories[s.tileKey];
      const isMineCath = s.ownerId === state.userId || terr?.ownerId === state.userId;
      const blessLeftSec = Math.max(0, Math.ceil((Number(state.player?.cathedralBlessingUntil || 0) - Date.now()) / 1000));
      const blessTimerTxt = blessLeftSec > 0
        ? `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:rgba(250,204,21,0.16);border:1px solid rgba(250,204,21,0.55);color:#fef08a;font-weight:800;">✨ 성당의 축복 적용 중! 남은 시간 ${Math.floor(blessLeftSec / 60)}분 ${String(blessLeftSec % 60).padStart(2, "0")}초 (공격력·방어력 ×1.2)</div>`
        : "";
      const taxGold = Math.floor(CATHEDRAL_DONATE_GOLD * CATHEDRAL_TAX_RATE);
      const safeOwnerName = String(terr?.ownerName || "영주").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      infoHtml = `
        <div><strong>⛪ 대성당 (${safeOwnerName} 영지 성소)</strong></div>
        <div style="margin-top:4px;">• <strong>🙏 성당 축복 기부:</strong> <strong style="color:#fde047;">${CATHEDRAL_DONATE_GOLD.toLocaleString()} 골드</strong> 기부 시 <strong>5분간 공격력 · 방어력 ×1.2 증가</strong> + 황금 축복 오라 발동!</div>
        <div>• <strong>🏛️ 영지 세금(10%):</strong> 기부 수익의 10%(<strong style="color:#6ee7b7;">${taxGold.toLocaleString()} 골드</strong>)를 성당 영주가 획득합니다.</div>
        ${isMineCath ? `<div>• <strong>💀 바르칸 군주 소환:</strong> 5일에 1회 소환 가능 (💎800 · 입장료 16,000 골드)</div>` : ""}
        ${blessTimerTxt}
      `;
      actionsHtml += `
        <button class="m-btn gold" id="donateCathedralBtn" type="button" ${state.gpBalance < CATHEDRAL_DONATE_GOLD ? "disabled" : ""}>
          🙏 ${CATHEDRAL_DONATE_GOLD.toLocaleString()} 골드 기부 · 5분 축복 받기 (공/방 ×1.2)
        </button>
        ${isMineCath ? `<button class="m-btn" id="openRaidFromCathedralBtn" type="button" style="background:rgba(139,92,246,0.22);border:1px solid #a78bfa;color:#ddd6fe;">💀 바르칸 군주 레이드 소환 열기</button>` : ""}
      `;
    } else if (s.type === "STREETLIGHT") {
      infoHtml = `
        <div><strong>🏮 영지 가로등</strong></div>
        <div style="margin-top:4px;">• <strong>설치 비용:</strong> 💎 마정석 50개 (영지당 최대 30개)</div>
        <div>• <strong>야간 조명 효과:</strong> 밤이 되면 가로등 주변 <strong style="color:#fde047;">반경 10m</strong>를 따뜻한 불빛으로 환하게 밝혀줍니다!</div>
      `;
    } else if (s.type === "HARBOR") {
      const hEvo = getHarborEvolution(s.harborStartPoolGp || 0, state.globalHarborPoolGp, s.harborClaimedGp || 0);
      const terr = state.territories[s.tileKey];
      const isLake = terr?.terrainType === "LAKE";
      const tShips = s.tradeShips || 0;
      const fBoats = s.fishingBoats || 0;
      const totalBoats = tShips + fBoats;
      const os = state.player ? ensureOceanState(state.player) : null;
      const pSt = state.player ? calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()) : null;
      let oceanShipCardHtml = "";
      if (os?.hasShip) {
        const sst = calcShipStats(os.shipLevel, pSt);
        const sCond = getShipCondition(os.shipHp, sst.maxHp);
        const sImg = getShipSpriteUrl("right", 0, sst.level);
        oceanShipCardHtml = `
          <div style="margin-top:6px;padding:8px 10px;border-radius:10px;background:rgba(12,74,110,0.34);border:1px solid rgba(56,189,248,0.45);display:flex;align-items:center;gap:10px;">
            <img src="${sImg}" alt="${sst.stage.name}" style="width:52px;height:48px;filter:drop-shadow(0 0 6px ${sst.stage.aura});flex-shrink:0;" />
            <div style="flex:1;min-width:0;font-size:11.5px;line-height:1.45;">
              <div><strong style="color:#fde047;">${sst.stage.icon} 내 대양 범선 (${sst.stage.name}) · Lv.${sst.level}</strong> <span style="color:${sCond.color};font-weight:800;">${sCond.icon} 컨디션 ${sCond.label} (${sCond.pct}%)</span></div>
              <div style="color:#bae6fd;">HP ${Math.round(os.shipHp).toLocaleString()} / ${sst.maxHp.toLocaleString()} · 속도 <b style="color:#6ee7b7;">${sst.speedMps}m/s</b> · 반경 <b style="color:#fde047;">${sst.maxRangeKm}km</b> · 100m당 100G</div>
              <div style="color:#cbd5e1;">동기화 전투력: ⚔️ <b style="color:#fb923c;">${sst.atk.toLocaleString()}</b> · 🛡️ <b style="color:#60a5fa;">${sst.def.toLocaleString()}</b> · ⚡ 스킬 1~5 연동</div>
            </div>
          </div>
        `;
      } else {
        oceanShipCardHtml = `<div style="margin-top:4px;font-size:11.5px;color:#94a3b8;">⛵ 대양 범선: <b>미보유</b> (아래 조선소에서 💎 5,000 마정석으로 건조 가능)</div>`;
      }
      infoHtml = `
        <div>무역항은 분당 자동 수익이 없으며, 누군가 <strong>새 무역항(800 골드) 개설 또는 선박 건조 시 금액의 1/10 골드</strong>가 기존 항구 배당으로 누적 성장합니다!</div>
        <div>보유 선박: <strong style="color:#38bdf8;">⛵ 무역선 ${tShips}대 · 🎣 고깃배 ${fBoats}대 (${totalBoats}/${MAX_SHIPS_PER_HARBOR})</strong></div>
        ${oceanShipCardHtml}
        <div>누적 무역 성장: <strong style="color:#fde047;">+${hEvo.totalGrowthGp.toLocaleString()} 골드</strong> · 수령 가능: <strong style="color:#6ee7b7;">+${hEvo.claimableGp.toLocaleString()} 골드</strong></div>
        ${isLake ? `<div style="color:#fca5a5;margin-top:4px;">💧 막혀있는 호수 지형: 무역선 건조 불가 (고깃배만 가능)</div>` : ""}
      `;
      actionsHtml += `
        ${os?.hasShip && !os.sailing ? `
        <button class="m-btn" id="harborBoardMyShipBtn" type="button" style="margin-bottom:6px;background:linear-gradient(135deg,#059669,#0d9488);border:1px solid #34d399;color:#ecfdf5;font-weight:900;">
          ⛵ 내 범선 타기 (정박 위치로 승선 · 워프 불가)
        </button>` : ""}
        <button class="m-btn" id="openOceanShipyardFromHarborBtn" type="button" style="margin-bottom:6px;background:linear-gradient(135deg,#0284c7,#0369a1);border:1px solid #38bdf8;color:#f0f9ff;">
          ⛵ 대양 탐험 범선 조선소 (제작 💎5,000 · 출항 · 대포 강화)
        </button>
        <button class="m-btn" id="openOceanTradeFromHarborBtn" type="button" style="margin-bottom:6px;background:linear-gradient(135deg,#7c3aed,#4f46e5);border:1px solid #c084fc;color:#f5f3ff;">
          🚢 대항해 해상 무역소 &amp; 🔧 범선 파츠 공방 (최대 3배 시세 차익)
        </button>
        <button class="m-btn gold" id="claimHarborBtn" type="button" ${hEvo.claimableGp <= 0 ? "disabled" : ""}>
          💰 무역 배당 수령 (+${hEvo.claimableGp.toLocaleString()} 골드)
        </button>
        <div style="display:flex;gap:6px;margin-top:6px;">
          <button class="m-btn" id="buildTradeShipBtn" type="button" style="flex:1;background:rgba(14,165,233,0.22);border:1px solid #38bdf8;color:#7dd3fc;" ${totalBoats >= MAX_SHIPS_PER_HARBOR ? "disabled" : ""}>
            ⛵ 무역선 (${TRADE_SHIP_COST_GP} 골드)
          </button>
          <button class="m-btn" id="buildFishBoatBtn" type="button" style="flex:1;background:rgba(16,185,129,0.22);border:1px solid #10b981;color:#6ee7b7;" ${totalBoats >= MAX_SHIPS_PER_HARBOR ? "disabled" : ""}>
            🎣 고깃배 (${FISHING_BOAT_COST_GP} 골드)
          </button>
        </div>
      `;
    } else if (isUpgradeableCombatStructure(s.type)) {
      const cs = getCombatStructureStats(s);
      const spec = STRUCTURE_SPECS[s.type];
      const curHp = s.isWreck ? 0 : (s.hp ?? cs.maxHp);
      const statusHtml = s.isWreck
        ? `<div style="color:#fb923c;margin-top:4px;">🔧 <strong>1차 파손(반파) 상태</strong> — 완파 전 수리하면 다시 사용할 수 있습니다! (잔해 내구도: ${Math.round(s.wreckHp || 0)}/${Math.round(s.wreckMaxHp || 1)})</div>`
        : curHp < cs.maxHp
          ? `<div style="color:#fde047;margin-top:4px;">⚠️ 내구도 손상: ${Math.round(curHp).toLocaleString()} / ${cs.maxHp.toLocaleString()}</div>`
          : "";
      infoHtml = `
        <div>현재 등급: <strong style="color:#fde047;">${spec.icon} ${spec.name} Lv.${cs.level} / ${MAX_GUARD_LEVEL}</strong></div>
        <div>공격력: <strong style="color:#fb923c;">⚔️ ${cs.dmg}</strong> · 체력: <strong style="color:#6ee7b7;">❤️ ${Math.round(curHp).toLocaleString()} / ${cs.maxHp.toLocaleString()}</strong></div>
        ${statusHtml}
        <div style="margin-top:4px;"><small>${spec.desc}</small></div>
      `;
      if (cs.repairCostGp > 0) {
        actionsHtml += `
          <button class="m-btn" id="repairStructBtn" type="button" style="background:rgba(16,185,129,0.22);border:1px solid #10b981;color:#6ee7b7;margin-bottom:6px;">
            🔧 ${s.isWreck ? "파손 복구 수리" : "내구도 수리"} (${cs.repairCostGp.toLocaleString()} 골드)
          </button>
        `;
      }
      actionsHtml += `
        <button class="m-btn gold" id="upgradeGuardBtn" type="button" ${cs.level >= MAX_GUARD_LEVEL || s.isWreck ? "disabled" : ""}>
          ${s.isWreck ? "🔧 수리 후 업그레이드 가능" : cs.level >= MAX_GUARD_LEVEL ? "👑 최대 업그레이드 완료 (Lv.10)" : `⬆️ ${spec.name} 업그레이드 (Lv.${cs.level} → Lv.${cs.level + 1} · ${cs.upgradeCostGp.toLocaleString()} 골드)`}
        </button>
      `;
    } else if (s.type === "CORN_FARM") {
      const myCornKg = Math.max(0, Math.floor(Number(state.player?.cornKg || 0)));
      const myFarms = state.structures.filter((x) => x.ownerId === state.userId && x.type === "CORN_FARM").length;
      infoHtml = `
        <div style="text-align:center;margin-bottom:8px;">
          <img src="${ASSETS.cornFarm}" alt="옥수수 농장" style="width:120px;height:120px;object-fit:contain;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.55));" />
        </div>
        <div>생산량: <strong style="color:#fde047;">농장 1개당 1일 500 ~ 1,000 kg 랜덤 자동 생산</strong></div>
        <div>내 보유 옥수수 농장: <strong style="color:#6ee7b7;">${myFarms}개</strong> · 내 보유 옥수수: <strong style="color:#fef08a;">🌽 ${myCornKg.toLocaleString()} kg</strong></div>
        <div style="margin-top:6px;padding:7px 9px;border-radius:8px;background:rgba(250,204,21,0.12);border:1px solid rgba(250,204,21,0.35);font-size:11.5px;color:#fde68a;">
          🏪 생산된 옥수수는 추후 <strong>농산물 거래소(구축 예정)</strong>에서 골드를 받고 판매할 수 있습니다.<br>
          🔒 신규 설치는 관리자 전용이며, 영지 거래소 매매 시 소유권이 구매자에게 함께 이전됩니다.
        </div>
      `;
      if (s.ownerId === state.userId || (s.tileKey && state.territories[s.tileKey]?.ownerId === state.userId)) {
        const wmCnt = state.structures.filter((x) => x.tileKey === s.tileKey && x.type === "WINDMILL").length;
        actionsHtml += `<button class="m-btn gold" id="harvestCornFarmBtn" type="button" style="margin-bottom:6px;">🌽 옥수수 자동 생산 정산 · 수확 확인</button>`;
        actionsHtml += `<button class="m-btn" id="buildFarmWindmillBtn" type="button" ${wmCnt >= 2 ? "disabled" : ""} style="margin-bottom:6px;background:rgba(16,185,129,0.22);border:1px solid #10b981;color:#a7f3d0;">${wmCnt >= 2 ? "🌬️ 농장 풍차 최대 설치 완료 (2/2기)" : `🌬️ 농장 풍차(풍력발전소) 설치 (${wmCnt}/2기 · 200,000 골드 · 시간당 +1,500G)`}</button>`;
      }
    } else if (s.type === "WINDMILL") {
      infoHtml = `
        <div>시설: <strong style="color:#86efac;">🌬️ 농장 풍차 (3D 회전 풍력발전소)</strong></div>
        <div>자동 수익: <strong style="color:#fde047;">시간당 +1,500 골드 (분당 +25 골드)</strong></div>
        <div style="margin-top:6px;font-size:11.5px;color:#cbd5e1;">
          내 섬(마이 아일랜드)과 동일한 3D 회전 풍차로, 옥수수 농장 영지에 최대 2기까지 설치해 골드를 자동 생산합니다.
        </div>
      `;
    } else if (s.type === "OIL_RIG") {
      const myOilBbl = Math.max(0, Math.floor(Number(state.player?.dubaiOilBbl || 0)));
      const myRigs = state.structures.filter((x) => x.ownerId === state.userId && x.type === "OIL_RIG").length;
      infoHtml = `
        <div style="text-align:center;margin-bottom:8px;">
          <img src="${ASSETS.oilRig}" alt="두바이유 시추선" style="width:130px;height:130px;object-fit:contain;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.65));" />
        </div>
        <div>유종 · 생산량: <strong style="color:#7dd3fc;">두바이유 · 시추선 1개당 1일 30,000 ~ 70,000 배럴 랜덤 자동 생산</strong></div>
        <div>내 보유 시추선: <strong style="color:#6ee7b7;">${myRigs}기</strong> · 내 보유 두바이유: <strong style="color:#fde047;">🛢️ ${myOilBbl.toLocaleString()} 배럴</strong></div>
        <div style="margin-top:6px;padding:7px 9px;border-radius:8px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.4);font-size:11.5px;color:#bae6fd;">
          🏪 생산된 두바이유는 추후 <strong>원자재 거래소(구축 예정)</strong>에서 골드를 받고 판매할 수 있습니다.<br>
          🔒 신규 설치는 관리자 전용이며, 영지 거래소 매매 시 소유권이 구매자에게 함께 이전됩니다.
        </div>
      `;
      if (s.ownerId === state.userId || (s.tileKey && state.territories[s.tileKey]?.ownerId === state.userId)) {
        actionsHtml += `<button class="m-btn gold" id="harvestOilRigBtn" type="button" style="margin-bottom:6px;">🛢️ 두바이유 자동 생산 정산 · 수확 확인</button>`;
      }
    } else {
      infoHtml = `<div>${spec.desc}</div><div>분당 수익: <strong>${spec.gpPerMin} 골드/분</strong></div>`;
    }

    const isOwnerStruct = s.ownerId === state.userId || Boolean(s.tileKey && state.territories[s.tileKey]?.ownerId === state.userId);
    if (isOwnerStruct) {
      actionsHtml += `<button class="m-btn" id="deleteStructBtn" type="button" style="background:rgba(239,68,68,0.22);border:1px solid #ef4444;color:#fca5a5;">🗑️ 시설물 삭제 (철거)</button>`;
    }

    $("structDetailInfo").innerHTML = infoHtml;
    $("structDetailActions").innerHTML = actionsHtml;
    $("structDetailModal").classList.add("open");

    const donateCathedralBtn = $("donateCathedralBtn");
    if (donateCathedralBtn) {
      donateCathedralBtn.onclick = () => donateAtCathedral(s);
    }
    const harvestCornFarmBtn = $("harvestCornFarmBtn");
    if (harvestCornFarmBtn) {
      harvestCornFarmBtn.onclick = async () => {
        harvestCornFarmBtn.disabled = true;
        await syncCornFarmHarvest(true);
        openStructureDetailModal(s);
      };
    }
    const buildFarmWindmillBtn = $("buildFarmWindmillBtn");
    if (buildFarmWindmillBtn) {
      buildFarmWindmillBtn.onclick = () => {
        $("structDetailModal")?.classList.remove("open");
        enterPlacementMode("WINDMILL");
      };
    }
    const harvestOilRigBtn = $("harvestOilRigBtn");
    if (harvestOilRigBtn) {
      harvestOilRigBtn.onclick = async () => {
        harvestOilRigBtn.disabled = true;
        await syncOilRigHarvest(true);
        openStructureDetailModal(s);
      };
    }
    const harborBoardMyShipBtn = $("harborBoardMyShipBtn");
    if (harborBoardMyShipBtn) {
      harborBoardMyShipBtn.onclick = () => {
        $("structDetailModal")?.classList.remove("open");
        oceanVoyageApi?.boardMyShip?.();
      };
    }
    const openShipyardBtn = $("openOceanShipyardFromHarborBtn");
    if (openShipyardBtn) {
      openShipyardBtn.onclick = () => {
        $("structDetailModal")?.classList.remove("open");
        oceanVoyageApi?.openShipyardModal?.(s);
      };
    }
    const openTradeBtn = $("openOceanTradeFromHarborBtn");
    if (openTradeBtn) {
      openTradeBtn.onclick = () => {
        $("structDetailModal")?.classList.remove("open");
        oceanTradePartsApi?.openModal?.("trade");
      };
    }
    const openRaidFromCathedralBtn = $("openRaidFromCathedralBtn");
    if (openRaidFromCathedralBtn) {
      openRaidFromCathedralBtn.onclick = () => {
        $("structDetailModal")?.classList.remove("open");
        openBossRaidModal();
      };
    }

    const harvestTreeBtn = $("harvestTreeBtn");
    if (harvestTreeBtn) {
      harvestTreeBtn.onclick = () => {
        $("structDetailModal").classList.remove("open");
        harvestTreeStruct(s);
      };
    }

    const hireBtn = $("hireMinerBtn");
    if (hireBtn) {
      hireBtn.onclick = async () => {
        const res = hireMinerOnMine(state, s.id, state.userId);
        if (!res.ok) return showBanner(`⚠️ ${res.error}`);
        queueGpDelta(-res.costGp, "myworld_mine_hire", `광부 고용 (${res.miners}명)`);
        SFX.coin();
        renderSingleStructure(s);
        openStructureDetailModal(s);
        updateHUD();
        saveLocal();
        showBanner(`⛏️ 광부 고용 완료! 현재 ${res.miners}/${MAX_MINERS_PER_MINE}명 (-${res.costGp} 골드)`);
        if (state.authenticated && supabase) {
          try { await supabase.rpc("myworld_hire_miner", { p_struct_id: s.id }); } catch (_) {}
        }
      };
    }

    const claimHarborBtn = $("claimHarborBtn");
    if (claimHarborBtn) {
      claimHarborBtn.onclick = () => {
        if (claimHarborDividend(s)) openStructureDetailModal(s);
      };
    }

    const buildTradeShipBtn = $("buildTradeShipBtn");
    if (buildTradeShipBtn) {
      buildTradeShipBtn.onclick = () => {
        const res = buildBoatAtHarbor(state, s.id, "trade", state.userId);
        if (!res.ok) return notifyError(res.error);
        queueGpDelta(-res.costGp, "myworld_ship", "무역선 건조");
        notifySpend(`⛵ 무역선 건조 완료 (${res.tradeShips + res.fishingBoats}/${MAX_SHIPS_PER_HARBOR}대)`, res.costGp, "ship");
        renderSingleStructure(s);
        openStructureDetailModal(s);
        updateHUD();
        saveLocal();
      };
    }

    const buildFishBoatBtn = $("buildFishBoatBtn");
    if (buildFishBoatBtn) {
      buildFishBoatBtn.onclick = () => {
        const res = buildBoatAtHarbor(state, s.id, "fishing", state.userId);
        if (!res.ok) return notifyError(res.error);
        queueGpDelta(-res.costGp, "myworld_ship", "고깃배 건조");
        notifySpend(`🎣 고깃배 건조 완료 (${res.tradeShips + res.fishingBoats}/${MAX_SHIPS_PER_HARBOR}대)`, res.costGp, "ship");
        renderSingleStructure(s);
        openStructureDetailModal(s);
        updateHUD();
        saveLocal();
      };
    }

    const repairBtn = $("repairStructBtn");
    if (repairBtn) {
      repairBtn.onclick = () => {
        const res = repairCombatStructureById(state, s.id, state.userId);
        if (!res.ok) return notifyError(res.error);
        queueGpDelta(-res.costGp, "myworld_repair", `${spec.name} 수리`);
        notifySpend(`🔧 ${spec.name} 수리 완료! 다시 전투에 투입됩니다`, res.costGp, "build");
        renderSingleStructure(s);
        openStructureDetailModal(s);
        updateHUD();
        saveLocal();
      };
    }

    const upgGuardBtn = $("upgradeGuardBtn");
    if (upgGuardBtn) {
      upgGuardBtn.onclick = async () => {
        const res = upgradeCombatStructureById(state, s.id, state.userId);
        if (!res.ok) return notifyError(res.error);
        queueGpDelta(-res.costGp, "myworld_upgrade", `${spec.name} Lv.${res.newLevel} 업그레이드`);
        notifySpend(`⬆️ ${spec.name} Lv.${res.newLevel} 업그레이드 완료! (공격력 ${res.stats.dmg})`, res.costGp, "enchantOk");
        renderSingleStructure(s);
        openStructureDetailModal(s);
        updateHUD();
        saveLocal();
        syncStructureStateToDb(s);
      };
    }

    $("deleteStructBtn").onclick = async () => {
      const res = deleteStructureById(state, s.id, state.userId);
      if (!res.ok) return showBanner(`⚠️ ${res.error}`);
      const entry = structMarkers.get(s.id);
      if (entry) {
        map.removeLayer(entry.marker);
        if (entry.extraMarker) map.removeLayer(entry.extraMarker);
        structMarkers.delete(s.id);
      }
      $("structDetailModal").classList.remove("open");
      updateHUD();
      saveLocal();
      showBanner(`🗑️ ${spec.icon} ${spec.name} 철거가 완료되었습니다.`);
      if (state.authenticated && supabase) {
        try { await supabase.rpc("myworld_delete_structure", { p_struct_id: s.dbId || s.id }); } catch (_) {}
      }
    };
  }

  function damageEnemyDefense(s, skillMult = 1.0) {
    if (!s || s.ownerId === state.userId || isGuildAllyOwner(s.ownerId)) return;
    setPlayerFocusTarget("defense", s.id, s.tileKey);
    const ammo = consumeAttackAmmoAndSoulshot(s.lat, s.lng, skillMult !== 1.0);
    if (!ammo.ok) return;
    const cs = getCombatStructureStats(s);
    if (!s.maxHp) { s.maxHp = cs.maxHp; s.hp = s.maxHp; }
    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const isCrit = Math.random() < derived.critChance;
    const dmg = Math.round(derived.atk * skillMult * dragonFireMult(s.lat, s.lng) * ammo.mult * (isCrit ? 1.6 : 1.0) * (0.92 + Math.random() * 0.16));

    state.pos.anim = "attack";
    state.pos.animUntil = Date.now() + 420;
    state.pos.flip = s.lng < state.pos.lng;
    SFX[isCrit ? "crit" : "slash"]();
    spawnSlashArc(s.lat, s.lng);
    spawnBurst(s.lat, s.lng, isCrit ? "#fde047" : "#fb7185", 64);
    floatText(s.lat, s.lng, `${isCrit ? "CRIT " : ""}-${dmg}`, isCrit ? "#fde047" : "#f87171");

    // 2단계 파괴 규칙: 1차 파괴(반파/수리 가능) → 추가 타격 시 완파(영구 제거)
    if (!s.isWreck) {
      s.hp = Math.max(0, s.hp - dmg);
      if (s.hp <= 0) {
        s.isWreck = true;
        s.wreckMaxHp = Math.max(400, Math.round((s.maxHp || 1200) * 0.6));
        s.wreckHp = s.wreckMaxHp;
        const rewardGp = s.type === "CANNON" ? 30 : s.type === "ARCHER" ? 20 : 15;
        creditGp(rewardGp);
        SFX.kill();
        floatText(s.lat, s.lng, `🔧 1차 파손! (완파 가능) +${rewardGp} 골드`, "#fb923c");
        renderSingleStructure(s);
        updateHUD();
        saveLocal();
      } else {
        renderSingleStructure(s);
      }
      return;
    }

    // 이미 반파(isWreck)된 시설을 추가 타격하여 완파!
    s.wreckHp = Math.max(0, (s.wreckHp ?? 400) - dmg);
    if (s.wreckHp <= 0) {
      const entry = structMarkers.get(s.id);
      if (entry) {
        map.removeLayer(entry.marker);
        if (entry.extraMarker) map.removeLayer(entry.extraMarker);
        structMarkers.delete(s.id);
      }
      state.structures = state.structures.filter((x) => x.id !== s.id);
      const rewardGp = s.type === "CANNON" ? 45 : s.type === "ARCHER" ? 30 : 22;
      const rewardExp = s.type === "CANNON" ? 220 : 140;
      creditGp(rewardGp);
      const lvUp = gainExp(state.player, rewardExp);
      SFX.kill();
      floatText(s.lat, s.lng, `💥 완파! +${rewardGp} 골드`, "#6ee7b7");
      if (lvUp > 0) showBanner(`🎉 레벨업! LV.${state.player.level} 달성!`, 4000);
      updateHUD();
      saveLocal();
    } else {
      renderSingleStructure(s);
    }
  }

  function hurtPlayer(rawDmg, sourceLabel, meta = null) {
    if (frozenAbyssApi?.isActive() || dragonLairApi?.isActive()) return;
    if (!state.player || state.isDead) return;
    if (Date.now() < (state.reviveShieldUntil || 0)) return; // 부활 직후 5초 무적 보호막!
    const isNightclubPvpHit = (meta?.category === "pvp" || meta?.isClubMonster) && isInNightclubZone(state.pos.lat, state.pos.lng, 12);
    if (!isNightclubPvpHit && isInStadiumZone(state.pos.lat, state.pos.lng, 0)) return; // 🏟️ 경기장 안전지대 (콜로세움 클럽 PvP·클럽 몬스터는 정상 피해 적용! v0.283)
    state.inCombatUntil = Date.now() + 6500;
    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const dmg = meta?.rawDirect ? Math.max(1, Math.round(rawDmg)) : Math.max(15, Math.round(rawDmg - derived.def * 0.3));
    state.player.hp = Math.max(0, state.player.hp - dmg);
    state.pos.anim = "hit";
    state.pos.animUntil = Date.now() + 280;
    if (state.player.hp > 0) SFX.hurt(); // 피격 시 비명 + 타격음!
    shakeMap(dmg > derived.maxHp * 0.18);
    try {
      fxDamageNumber(state.pos.lat, state.pos.lng, dmg, { taken: true, label: sourceLabel });
      fxImpact(state.pos.lat, state.pos.lng, "#ef4444", dmg > derived.maxHp * 0.18);
      fxPlayerHurt(playerMarker?.getElement(), dmg, derived.maxHp);
    } catch (_) { floatText(state.pos.lat, state.pos.lng, `${sourceLabel} -${dmg}`, "#fb7185"); }
    addCombatLog({
      category: meta?.category || "hit",
      icon: meta?.category === "pvp" ? "🔥" : "🩸",
      title: `${sourceLabel}에게 피격`,
      detail: `-${dmg.toLocaleString()} 피해 (남은 HP ${Math.round(state.player.hp).toLocaleString()}/${derived.maxHp.toLocaleString()})`,
      lat: meta?.lat ?? state.pos.lat,
      lng: meta?.lng ?? state.pos.lng,
      isDanger: true
    });
    updateHUD();

    if (state.player.hp <= 0) {
      state.isDead = true;
      state.player.mounted = false; // 사망 시 낙마하여 누운 상태로 전환
      state.player.dragonMounted = false;
      state.player.sailing = false;
      state.pos.anim = "die";
      state.pos.targetLat = null;
      state.pos.targetLng = null;
      state.pendingTarget = null;
      state.monsters.forEach((m) => { m.aggro = false; m.siegeAggro = false; });
      state.structures.forEach((s) => { s.aggro = false; });
      // 🪩 콜로세움 나이트클럽 내부 PvP 패배: 5패 누적 시 자동 퇴장 카운트 (v0.277)
      const clubHere = getNightclubAt(state.pos.lat, state.pos.lng, 12);
      if (clubHere) {
        nightclubApi?.evictOnDefeat?.(clubHere.tileKey, () => {
          const outLat = clubHere.lat - (104 / 111320) * 1.32;
          const outLng = clubHere.lng;
          state.pos.lat = outLat;
          state.pos.lng = outLng;
          try { if (playerMarker) playerMarker.setLatLng([outLat, outLng]); } catch (_) {}
          syncLiveMultiplayerPresence(true);
        });
      }
      // 레벨에 비례한 경험치 하락 적용 → 사망 모달을 가장 먼저 표시 (효과음·연출 오류가 나도 부활 버튼은 반드시 뜸)
      let pen = { ratioPct: 0, loss: 0 };
      try { pen = applyDeathPenalty(state.player) || pen; } catch (_) {}
      showDeathModal(pen);
      try {
        SFX.death(); // 비명과 함께 쓰러짐!
        floatText(state.pos.lat, state.pos.lng, "💀 꺄악!! 전투 불능!", "#ef4444");
        lastPlayerVisualMode = "dead";
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        if (!clubHere) dropPlayerLootOnDeath();
      } catch (e) { console.warn("death fx", e); }
      updateHUD();
      saveLocal();
      syncProfileToSupabase();
      syncLiveMultiplayerPresence(true, true);
    }
  }

  // 💀 사망 모달 표시 (v0.152: 사망 처리 중 오류가 나도, 새로고침 없이 항상 부활 버튼이 뜨도록 분리)
  function showDeathModal(pen = null) {
    try { oceanVoyageApi?.forceDisembark?.(true); } catch (_) {}
    try {
      const stones = state.player?.consumables?.magicStone || 0;
      if ($("deathInfo")) {
        const inClubNow = isInNightclubZone(state.pos.lat, state.pos.lng, 20);
        $("deathInfo").innerHTML = `
          <div><strong>발키리가 전투 불능 상태가 되었습니다!</strong></div>
          ${inClubNow ? `<div style="color:#6ee7b7;margin-top:4px;font-weight:800;">🪩 클럽 PvP 사망 보호: 보유 아이템·장비는 드랍되지 않습니다!</div>` : ""}
          ${pen ? `<div style="color:#fca5a5;margin-top:4px;">📉 사망 패널티 (LV.${state.player.level} 비례 ${pen.ratioPct}%): 경험치 <strong>-${Number(pen.loss || 0).toLocaleString()} EXP</strong> 하락</div>` : ""}
          <div style="margin-top:6px;">보유 마정석: <strong style="color:#38bdf8;">💎 ${stones}개</strong> (즉시 부활 필요: 10개)</div>
        `;
      }
      if ($("reviveStoneBtn")) {
        $("reviveStoneBtn").disabled = stones < 10;
        $("reviveStoneBtn").textContent = stones >= 10
          ? "💎 마정석 10개로 제자리 즉시 부활 (HP/MP 100%)"
          : `💎 마정석 부족 (${stones}/10개)`;
      }
    } catch (_) {}
    $("deathModal")?.classList.add("open");
  }

  function hurtAllyGuard(guard, rawDmg, sourceLabel) {
    if (!guard) return;
    const gs = getCombatStructureStats(guard);
    const spec = STRUCTURE_SPECS[guard.type] || { name: "병기" };
    if (!guard.maxHp) { guard.maxHp = gs.maxHp; guard.hp = gs.maxHp; }
    const dmg = Math.max(12, Math.round(rawDmg * 0.85));
    floatText(guard.lat, guard.lng, `${sourceLabel} -${dmg}`, "#fb7185");

    // 1차 파괴(반파): 완파 전까지 수리하면 다시 사용 가능!
    if (!guard.isWreck) {
      guard.hp = Math.max(0, guard.hp - dmg);
      if (guard.hp <= 0) {
        guard.isWreck = true;
        guard.wreckMaxHp = Math.max(400, Math.round(guard.maxHp * 0.6));
        guard.wreckHp = guard.wreckMaxHp;
        floatText(guard.lat, guard.lng, `🔧 ${spec.name} 파손! (수리 가능)`, "#fb923c");
        showBanner(`🔧 [${spec.name} Lv.${gs.level}]이(가) 1차 파손되었습니다! 완파 전에 클릭해서 수리하면 다시 사용할 수 있습니다.`, 5000);
        renderSingleStructure(guard);
        saveLocal();
        scheduleBroadcastMySummonedUnits(true);
      }
      return;
    }

    // 2차 파괴(완파): 영구 소멸
    guard.wreckHp = Math.max(0, (guard.wreckHp ?? 400) - dmg);
    if (guard.wreckHp <= 0) {
      const entry = structMarkers.get(guard.id);
      if (entry) {
        map.removeLayer(entry.marker);
        structMarkers.delete(guard.id);
      }
      state.structures = state.structures.filter((x) => x.id !== guard.id);
      floatText(guard.lat, guard.lng, `💥 ${spec.name} 완파!`, "#ef4444");
      showBanner(`💥 [${spec.name} Lv.${gs.level}]이(가) 완파되어 영구 손실되었습니다!`, 4500);
      saveLocal();
    }
  }

  /**
   * 적(경비병/타워/몬스터)이 가장 가까운 아군 타겟(플레이어 OR 원정 온 아군 가드) 탐색
   */
  function findNearestHostileToEnemy(lat, lng, maxRangeM) {
    let best = null;
    let bestD = maxRangeM;
    // 🏟️ 경기장 안전지대 안의 플레이어·아군은 적(경비병·타워·몬스터)의 표적이 되지 않음 (v0.224)
    if (!state.isDead && !isInStadiumZone(state.pos.lat, state.pos.lng, 0)) {
      const dp = distMeters(lat, lng, state.pos.lat, state.pos.lng);
      if (dp <= bestD) { bestD = dp; best = { kind: "player", lat: state.pos.lat, lng: state.pos.lng }; }
    }
    state.structures.forEach((g) => {
      if (isAllyCombatUnit(g.type) && g.ownerId === state.userId && !g.isWreck && (g.hp === undefined || g.hp > 0) && !isInStadiumZone(g.lat, g.lng, 0)) {
        const dg = distMeters(lat, lng, g.lat, g.lng);
        if (dg <= bestD) { bestD = dg; best = { kind: "guard", guard: g, lat: g.lat, lng: g.lng }; }
      }
    });
    return best ? { ...best, dist: bestD } : null;
  }

  function fireEnemyTowerAtTarget(struct, target) {
    const isCannon = struct.type === "CANNON";
    const a = map.latLngToContainerPoint([struct.lat, struct.lng]);
    const b = map.latLngToContainerPoint([target.lat, target.lng]);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

    const proj = document.createElement("div");
    proj.className = isCannon ? "cannon-proj" : "tower-proj";
    proj.style.cssText = `left:${a.x}px;top:${a.y}px;${isCannon ? "" : `transform:translate(-50%,-50%) rotate(${angle}deg);`}`;
    map.getContainer().appendChild(proj);

    requestAnimationFrame(() => requestAnimationFrame(() => {
      proj.style.left = `${b.x}px`;
      proj.style.top = `${b.y}px`;
    }));

    SFX[isCannon ? "cannon" : "tower"]();
    setTimeout(() => {
      proj.remove();
      const dmg = getCombatStructureStats(struct).dmg || struct.dmg || (isCannon ? 130 : 75);
      if (target.kind === "guard") hurtAllyGuard(target.guard, dmg, isCannon ? "💣" : "🏹");
      else hurtPlayer(dmg, isCannon ? "💣적 캐논타워" : "🏹적 아처타워", { category: "hit", lat: struct.lat, lng: struct.lng });
    }, isCannon ? 480 : 300);
  }

  function fireEnemyTowerAtPlayer(struct) {
    fireEnemyTowerAtTarget(struct, { kind: "player", lat: state.pos.lat, lng: state.pos.lng });
  }

  // ============================================================
  // Field Monsters Spawning & Respawn (내 점령 영지에서도 점령 수에 비례한 티어로 리스폰)
  // ============================================================
  function getOwnedTerritoryMonsterTier(ownedCount) {
    return Math.min(13, Math.max(1, ownedCount || 1));
  }

  const CASTLE_SAFE_RADIUS_M = 100; // 캐슬 중심 반경 100m 이내 몬스터 접근·스폰 전면 금지 안전지대

  function getCastleCenterOfTile(tileKey) {
    const terr = state.territories[tileKey];
    if (!terr) return null;
    if (terr.terrainType === "SEA" && !terr.ownerId) return null;
    const b = terr.bounds || tileToBounds(terr.x, terr.y, terr.z || TILE_ZOOM);
    return { lat: terr.castleLat ?? b.centerLat, lng: terr.castleLng ?? b.centerLng };
  }

  function pushOutsideCastleSafeZone(lat, lng, tileKey, minRadiusM = CASTLE_SAFE_RADIUS_M + 10) {
    const c = getCastleCenterOfTile(tileKey);
    if (!c) return { lat, lng, pushed: false };
    const d = distMeters(c.lat, c.lng, lat, lng);
    if (d >= minRadiusM) return { lat, lng, pushed: false };
    const mPerDegLat = 111320;
    const mPerDegLng = Math.max(1000, 111320 * Math.cos((c.lat * Math.PI) / 180));
    let dx = (lng - c.lng) * mPerDegLng;
    let dy = (lat - c.lat) * mPerDegLat;
    const len = Math.hypot(dx, dy);
    if (len < 0.5) {
      const ang = Math.random() * Math.PI * 2;
      dx = Math.cos(ang);
      dy = Math.sin(ang);
    } else {
      dx /= len;
      dy /= len;
    }
    return {
      lat: c.lat + (dy * minRadiusM) / mPerDegLat,
      lng: c.lng + (dx * minRadiusM) / mPerDegLng,
      pushed: true
    };
  }

  function isInsideCastleSafeZone(lat, lng, radiusM = CASTLE_SAFE_RADIUS_M) {
    const tk = latLngToTile(lat, lng, TILE_ZOOM).key;
    const c = getCastleCenterOfTile(tk);
    if (c && distMeters(c.lat, c.lng, lat, lng) < radiusM) return true;
    return false;
  }

  function getForbiddenObjectZone(lat, lng, radiusM = 0, tileKey = null, allowHarborWater = false) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return "invalid";
    const bReason = bldg?.getNoObjectZoneReason?.(lat, lng, radiusM);
    if (bReason) return bReason; // "building" | "rail" | "road"
    if (!allowHarborWater) {
      const tk = tileKey || latLngToTile(lat, lng, TILE_ZOOM).key;
      const terr = state.territories[tk];
      if (terr?.terrainType === "SEA") return "water";
      const wPaths = getCachedWaterPaths(tk);
      if (getWaterDepthAt(wPaths, lat, lng, terr?.terrainType || "LAND") !== "land") return "water";
      if (wPaths.length > 0 && isPointInWater(wPaths, lat, lng, Math.max(24, radiusM))) return "water";
    }
    return null;
  }

  function isStrictDryLandForMob(lat, lng, waterPaths, terr) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    if (terr?.terrainType === "SEA") return false;
    if (bldg?.getNoObjectZoneReason?.(lat, lng, 3)) return false;
    const depth = getWaterDepthAt(waterPaths, lat, lng, terr?.terrainType || "LAND");
    if (depth !== "land") return false;
    if (waterPaths.length > 0 && isPointInWater(waterPaths, lat, lng, 32)) return false;
    return true;
  }

  function purgeWaterStrandedLandMonsters(tileKey) {
    const terr = state.territories[tileKey];
    const wPaths = getCachedWaterPaths(tileKey);
    // AI 수비 타워가 물 위에 있거나 영지가 사라졌으면 함께 제거!
    for (let i = state.structures.length - 1; i >= 0; i--) {
      const s = state.structures[i];
      if (!s || !s.isAiDefense || s.tileKey !== tileKey) continue;
      if (!terr || terr.terrainType === "SEA" || (wPaths && wPaths.length > 0 && getDepthAtPoint(s.lat, s.lng) !== "land")) {
        const ent = structMarkers.get(s.id);
        if (ent) {
          try { map.removeLayer(ent.marker); } catch (_) {}
          if (ent.extraMarker) try { map.removeLayer(ent.extraMarker); } catch (_) {}
          structMarkers.delete(s.id);
        }
        state.structures.splice(i, 1);
      }
    }
    if (terr && terr.terrainType !== "SEA" && (!wPaths || wPaths.length === 0)) return;
    for (let i = state.monsters.length - 1; i >= 0; i--) {
      const m = state.monsters[i];
      if (!m || m.dead || m.tileKey !== tileKey || m.royalConvoy) continue;
      if (!terr || !isStrictDryLandForMob(m.lat, m.lng, wPaths, terr)) {
        const mk = monsterMarkers.get(m.id);
        if (mk) { try { map.removeLayer(mk); } catch (_) {} monsterMarkers.delete(m.id); }
        state.monsters.splice(i, 1);
      }
    }
  }

  function isSpecialAssetTile(tileKey) {
    return (state.structures || []).some((s) => s && s.tileKey === tileKey && (s.type === "OIL_RIG" || s.type === "CORN_FARM"));
  }

  function purgeMonstersOnTile(tileKey) {
    state.monsters = (state.monsters || []).filter((m) => {
      if (m.tileKey !== tileKey) return true;
      const mk = monsterMarkers.get(m.id);
      if (mk) {
        try { map.removeLayer(mk); } catch (_) {}
        monsterMarkers.delete(m.id);
      }
      return false;
    });
    try { oceanVoyageApi?.purgeOceanMobsForTile?.(tileKey); } catch (_) {}
  }

  function ensureTileMonsters(tileKey) {
    const terr = state.territories[tileKey];
    if (!terr) return;
    // 🛢️ 두바이유 시추선 · 🌽 옥수수 농장 전용 영지에는 몬스터 생성 원천 차단!
    if (isSpecialAssetTile(tileKey)) {
      purgeMonstersOnTile(tileKey);
      return;
    }
    // 🌊 바다 타일에는 육상 몬스터 생성 원천 차단! (해양 몬스터는 ocean-voyage.js가 바다 전용으로 스폰)
    purgeWaterStrandedLandMonsters(tileKey);
    if (terr.terrainType === "SEA") {
      try { oceanVoyageApi?.spawnOceanMobsAround?.(terr.bounds?.centerLat, terr.bounds?.centerLng); } catch (_) {}
      return;
    }
    const isMine = terr.ownerId === state.userId;
    const existing = state.monsters.filter((m) => m.tileKey === tileKey && !m.dead);
    const waterPaths = getCachedWaterPaths(tileKey);
    // 🌊 해안(COASTAL) 타일은 해안선 수심 데이터가 로드되기 전에는 육지/바다 경계를 모르므로 스폰을 보류하고 먼저 수심 로드!
    if (terr.terrainType === "COASTAL" && (!waterPaths || waterPaths.length === 0)) {
      if (terr.bounds && !terr._waterFetchQueued) {
        terr._waterFetchQueued = true;
        fetchTileWaterPaths(terr.bounds).then(() => {
          terr._waterFetchQueued = false;
          purgeAllSeaAiTerritories();
          ensureTileMonsters(tileKey);
        }).catch(() => { terr._waterFetchQueued = false; });
      }
      return;
    }
    // 🏴‍☠️ 해안 인접 영지(COASTAL) 전용 카리브 해적 (pirate1 T7 · pirate2 T8 · pirate3 T9) 출몰! (반드시 육지 위에서만!)
    if (isSeaAdjacentTerritory(terr, state.territories)) {
      const existingPirates = existing.filter((m) => m.tpl?.coastalPirate);
      const wantPirates = OCEAN_CONFIG.COASTAL_PIRATE_SPAWN_COUNT || 2;
      if (existingPirates.length < wantPirates) {
        const bP = terr.bounds || tileToBounds(terr.x, terr.y, terr.z || TILE_ZOOM);
        const cCenterP = getCastleCenterOfTile(tileKey);
        for (let pi = existingPirates.length; pi < wantPirates; pi++) {
          const r = Math.random();
          const pKey = r < 0.55 ? "coastal_pirate1" : r < 0.85 ? "coastal_pirate2" : "coastal_pirate3";
          const pTpl = MONSTER_TEMPLATES[pKey];
          if (!pTpl) continue;
          let foundPt = null;
          for (let tries = 0; tries < 40; tries++) {
            const cand = randomPointInTile(bP, 0.05);
            if (!isStrictDryLandForMob(cand.lat, cand.lng, waterPaths, terr)) continue;
            const inS = cCenterP && distMeters(cCenterP.lat, cCenterP.lng, cand.lat, cand.lng) < CASTLE_SAFE_RADIUS_M + 15;
            if (inS) continue;
            foundPt = cand;
            break;
          }
          if (!foundPt) continue; // 육지 좌표 못 찾으면 바다에 절대 스폰하지 않음!
          const pm = {
            id: `pir_${tileKey}_${Date.now()}_${pi}_${Math.random().toString(36).slice(2, 5)}`,
            tileKey, tplKey: pKey, tpl: pTpl,
            lat: foundPt.lat, lng: foundPt.lng, homeLat: foundPt.lat, homeLng: foundPt.lng,
            speedMult: 0.95 + Math.random() * 0.14,
            hp: pTpl.hp, maxHp: pTpl.hp,
            anim: "idle", animUntil: 0, frozenUntil: 0, lastAtkAt: 0,
            aggro: false, siegeAggro: false, dead: false
          };
          state.monsters.push(pm);
          createMonsterMarker(pm);
        }
      }
    }
    const hasLord = Boolean(terr.ownerId);
    const castleTierInfo = getCastleLevelMonsterTier(terr.castleLevel || 1);
    // 유저 영지(내 영지·타 영주 영지): 해당 영지의 성(캐슬) 레벨(Lv.1~10)에 맞춰 몬스터 티어 밴드 결정!
    // 미점령 AI 영지: AI 티어(terr.tier) 기준 유지
    const spawnTier = hasLord ? castleTierInfo.centerTier : (terr.tier || 1);
    const maxBandTier = hasLord ? castleTierInfo.maxBandTier : Math.min(13, spawnTier + 1);
    const isT1Tile = spawnTier === 1;
    const baseCount = isMine ? 4 : (terr.tier === 1 ? 4 : 5);
    // 수도 영지는 2배 + T1 영지는 초보자 사냥 원활화를 위해 몬스터 3배 리스폰 (일반 T1: 12마리 · 수도 T1: 24마리)
    const targetCount = (terr.isCapital ? baseCount * 2 : baseCount) * (isT1Tile ? 3 : 1);
    if (existing.length >= targetCount) return;

    // 레이드급 보스(isBoss: true — T10~T12 5종)는 일반 필드에 상시 스폰하지 않고 정시 월드 보스 레이드(12시·20시·22시)에만 출현!
    // v0.464: 유저 레벨 적정 티어 밴드([t-1, t, t+1] + 고레벨 정예)에서 영지 내 미출현 종을 우선 균등 스폰
    const b = terr.bounds || tileToBounds(terr.x, terr.y, terr.z || TILE_ZOOM);
    const cCenter = getCastleCenterOfTile(tileKey);
    const tileExistingKeys = existing.map((em) => em.tplKey).filter(Boolean);

    for (let i = existing.length; i < targetCount; i++) {
      // 🌍 바이옴(호수·강/공동묘지/아이슬란드 설원/몽골 사막/숲/화산) DB 출현 규칙 (중복 편중 방지: 40% 확률로 바이옴 전용 적용)
      const biomePick = (Math.random() < 0.4) ? biomeSpawnApi?.pickForTerritory?.(terr, spawnTier) : null;
      const tplKey = (biomePick && !tileExistingKeys.includes(biomePick.tplKey))
        ? biomePick.tplKey
        : pickFieldMonsterKey(spawnTier, tileExistingKeys, maxBandTier);
      const tpl = (biomePick && tplKey === biomePick.tplKey) ? biomePick.tpl : MONSTER_TEMPLATES[tplKey];
      tileExistingKeys.push(tplKey);
      let pt = null;
      for (let tries = 0; tries < 45; tries++) {
        const cand = randomPointInTile(b, 0.05);
        if (!isStrictDryLandForMob(cand.lat, cand.lng, waterPaths, terr)) continue;
        const inSafe = cCenter && distMeters(cCenter.lat, cCenter.lng, cand.lat, cand.lng) < CASTLE_SAFE_RADIUS_M + 15;
        const inStadium = isInStadiumZone(cand.lat, cand.lng, 20); // 🏟️ 이어달리기 경기장 주변에는 사냥 몬스터 스폰 금지
        const tooCloseMonster = state.monsters.some((om) => om && !om.dead && om.tileKey === tileKey && distMeters(om.lat, om.lng, cand.lat, cand.lng) < 24);
        if (!inSafe && !inStadium && !tooCloseMonster) { pt = cand; break; }
      }
      if (!pt) continue; // 유효한 육지 좌표를 찾지 못하면 물 위에 절대 스폰하지 않음!
      const safeOut = pushOutsideCastleSafeZone(pt.lat, pt.lng, tileKey, CASTLE_SAFE_RADIUS_M + 15);
      pt = { lat: safeOut.lat, lng: safeOut.lng };
      if (!isStrictDryLandForMob(pt.lat, pt.lng, waterPaths, terr)) continue;
      if (isInStadiumZone(pt.lat, pt.lng, 20)) {
        const po = pushOutsideStadiumZone(pt.lat, pt.lng, 25);
        pt = { lat: po.lat, lng: po.lng };
        if (!isStrictDryLandForMob(pt.lat, pt.lng, waterPaths, terr)) continue;
      }
      const m = {
        id: `m_${tileKey}_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        tileKey,
        tplKey,
        tpl,
        lat: pt.lat,
        lng: pt.lng,
        homeLat: pt.lat,
        homeLng: pt.lng,
        speedMult: 0.92 + Math.random() * 0.16,
        hp: tpl.hp,
        maxHp: tpl.hp,
        anim: "idle",
        animUntil: 0,
        frozenUntil: 0,
        lastAtkAt: 0,
        aggro: false,
        siegeAggro: false,
        dead: false
      };
      state.monsters.push(m);
      createMonsterMarker(m);
    }
  }

  function createMonsterMarker(m) {
    const oldMk = monsterMarkers.get(m.id);
    if (oldMk) { try { map.removeLayer(oldMk); } catch (_) {} monsterMarkers.delete(m.id); }
    const icon = buildMonsterIcon(m);
    const mk = L.marker([m.lat, m.lng], { icon, zIndexOffset: 460 }).addTo(map);
    mk.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      onMonsterClick(m);
    });
    monsterMarkers.set(m.id, mk);
  }

  function updateMonsterMarkerInPlace(m, mk) {
    if (!mk) return;
    if (m.royalConvoy && royalConvoyApi) return royalConvoyApi.updateMarker(m, mk);
    const el = mk.getElement();
    if (!el) return mk.setIcon(buildMonsterIcon(m));
    const img = el.querySelector("img.wm-sprite-img");
    const hpFill = el.querySelector(".wm-hp-fill");
    if (!img || !hpFill) return mk.setIcon(buildMonsterIcon(m));

    const rawPct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
    const pct = m.hp > 0 ? Math.max(4, rawPct) : 0; // 살아있으면 최소 4% 표시(빈 바 착시 방지)
    const url = getSpriteFrameUrl(m.tpl, m.anim, animTick);
    const frozenCls = Date.now() < m.frozenUntil ? "frozen" : "";
    const hitCls = m.anim === "hit" ? "hit-flash" : "";
    const breatheCls = m.anim === "idle" ? "alive-breathe" : "";
    const hideFor3d = (m.tplKey === "abyss_knight" && window.__mwIsAbyssKnight3dActive?.())
      || (m.tplKey === "bone_drake" && window.__mwIsPhoenix3dActive?.())
      || (m.tplKey === "chimera" && window.__mwIsChimera3dActive?.())
      || (m.tplKey === "storm_giant" && window.__mwIsStormGiant3dActive?.())
      || m.tplKey === "ogre"
      || m.tplKey === "bugbear"
      || m.tplKey === "light_monster"
      || m.tplKey === "alkonost"
      || m.tplKey === "gnoll"
      || m.tplKey === "frostbear"
      || m.tplKey === "ice_golem"
      || m.tplKey === "ice_elemental"
      || m.tplKey === "icy_dragon"
      || m.tplKey === "ice_king";
    if (!hideFor3d && img.getAttribute("src") !== url) img.src = url;
    const cls3d = m.tplKey === "abyss_knight" ? " ov-abyss3d-2d-img"
      : (m.tplKey === "bone_drake" ? " ov-phoenix3d-2d-img"
        : (m.tplKey === "chimera" ? " ov-chimera3d-2d-img"
          : (m.tplKey === "storm_giant" ? " ov-storm3d-2d-img"
            : (m.tplKey === "ogre" ? " ov-ogre3d-2d-img"
              : (m.tplKey === "bugbear" ? " ov-lava3d-2d-img"
                : (m.tplKey === "light_monster" ? " ov-light3d-2d-img"
                  : (m.tplKey === "gnoll" ? " ov-gnoll3d-2d-img" : "")))))));
    img.className = `wm-sprite-img ${frozenCls} ${hitCls} ${breatheCls}${m.goldGoblin ? " gold-goblin" : ""}${m.treasureCart ? " treasure-cart" : ""}${cls3d}`;
    img.style.opacity = hideFor3d ? "0" : "1";
    img.style.transform = m.flip ? "scaleX(-1)" : "";
    hpFill.style.width = `${pct}%`;
  }

  // 🌑 다크 판타지 몬스터 비주얼 (v0.346): 접지 그림자 · 티어 오라/균열 데칼 · 속성 파티클 · 엠블럼 네임플레이트
  const MONSTER_EMBLEM_SVG = {
    shield: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 14 3.4V8c0 3.4-2.7 5.9-6 7-3.3-1.1-6-3.6-6-7V3.4z"/><path class="em-cut" d="M8 3.2v9.6"/></svg>`,
    skull: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5C4.4 1.5 2 4 2 7.2c0 1.9.9 3.2 2.2 4v2.3h1.6v-1.4h1.4v1.4h1.6v-1.4h1.4v1.4h1.6v-2.3c1.3-.8 2.2-2.1 2.2-4C14 4 11.6 1.5 8 1.5z"/><circle class="em-cut" cx="5.6" cy="7.4" r="1.45"/><circle class="em-cut" cx="10.4" cy="7.4" r="1.45"/></svg>`,
    crown: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.2 4.6 4.6 7.4 8 2.2l3.4 5.2 3.4-2.8-1.1 7.2H2.3z"/><rect x="2.3" y="12.8" width="11.4" height="1.9" rx=".4"/></svg>`
  };
  function getMonsterElement(name, tier) {
    const n = String(name || "");
    if (/설원|빙결|냉기|얼음|서리|예티|프로스트/.test(n)) return "frost";
    if (/하피|깃털|그리폰|날개|harpy/i.test(n)) return "feather";
    if (/심연|그림자|어둠|망자|망령|해골|저주|리치|유령/.test(n)) return "shadow";
    if (/악마|화염|불꽃|드래곤|바르칸|용암|공룡|오우거/.test(n)) return "ember";
    return tier >= 11 ? "shadow" : "ember";
  }
  function getMonsterVisual(m) {
    const tier = Number(m.tpl?.tier) || 1;
    const special = Boolean(m.goldGoblin || m.treasureCart || m.crisisKind);
    const band = (m.tpl?.isBoss || tier >= 10) ? "crimson" : tier >= 6 ? "gold" : "silver";
    const emblem = band === "crimson" ? "crown" : band === "gold" ? "skull" : "shield";
    const ground = tier >= 12 ? "rune" : tier >= 9 ? "crack" : tier >= 4 ? "ring" : "none";
    const elem = (!special && tier >= 9) ? getMonsterElement(m.tpl?.name, tier) : "";
    const displayName = String(m.tpl?.name || "").replace(/^T\d+\s+/, "");
    return { tier, band, emblem, ground, elem, special, displayName };
  }
  // 몬스터마다 호흡·부유 위상을 어긋나게 해서 필드 전체가 같은 박자로 움직이지 않도록 함
  function monsterAnimPhase(id) {
    const s = String(id ?? "");
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return ((h % 3000) / 1000).toFixed(2);
  }
  function buildMonsterVfxHtml(elem) {
    if (!elem) return "";
    let dots = "";
    for (let i = 0; i < 7; i++) dots += `<i style="--i:${i}"></i>`;
    return `<div class="wm-vfx vfx-${elem}" aria-hidden="true">${dots}</div>`;
  }

  function buildMonsterIcon(m) {
    if (m.royalConvoy && royalConvoyApi) return royalConvoyApi.buildIcon(m);
    const rawPct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
    const pct = m.hp > 0 ? Math.max(4, rawPct) : 0; // 살아있으면 최소 4% 표시(빈 바 착시 방지)
    const url = getSpriteFrameUrl(m.tpl, m.anim, animTick);
    const frozenCls = Date.now() < m.frozenUntil ? "frozen" : "";
    const hitCls = m.anim === "hit" ? "hit-flash" : "";
    const breatheCls = m.anim === "idle" ? "alive-breathe" : "";
    const flipStyle = m.flip ? "transform:scaleX(-1);" : "";
    const v = getMonsterVisual(m);
    const rawSz = Number(m.tpl.size) || 46;
    // 보스급(isBoss) 외 일반 필드 몬스터는 유저 캐릭터(42~58px) 비율에 맞춰 42~56px로 정규화
    const sz = m.tpl.isBoss ? rawSz : Math.round(Math.max(42, Math.min(56, 42 + Math.max(0, rawSz - 42) * 0.34)));
    const plateHtml = v.special
      ? `<div class="wm-name-plate mon band-gold t${m.tpl.tier}${(m.goldGoblin || m.treasureCart) ? " gold-goblin-plate" : ""}">${m.tpl.name}</div>`
      : `<div class="wm-name-plate mon band-${v.band} t${m.tpl.tier}"><span class="wm-tier-emblem em-${v.emblem}">${MONSTER_EMBLEM_SVG[v.emblem]}<b>${v.tier}</b></span><span class="wm-np-name">${v.displayName}</span></div>`;
    return L.divIcon({
      className: "",
      html: `
        <div class="wm-marker mon-marker">
          <div class="wm-hp-bar"><div class="wm-hp-fill" style="width:${pct}%"></div></div>
          <div class="wm-unit band-${v.band} ground-${v.ground}${v.elem ? ` elem-${v.elem}` : ""}" style="--sz:${sz}px;--ph:-${monsterAnimPhase(m.id)}s;">
            <div class="wm-ground" aria-hidden="true"><span class="wm-decal"></span><span class="wm-contact"></span></div>
            <div class="wm-unit-body">
              <img class="wm-sprite-img ${frozenCls} ${hitCls} ${breatheCls}${m.goldGoblin ? " gold-goblin" : ""}${m.treasureCart ? " treasure-cart" : ""}${m.tplKey === "abyss_knight" ? " ov-abyss3d-2d-img" : (m.tplKey === "bone_drake" ? " ov-phoenix3d-2d-img" : (m.tplKey === "chimera" ? " ov-chimera3d-2d-img" : (m.tplKey === "storm_giant" ? " ov-storm3d-2d-img" : (m.tplKey === "ogre" ? " ov-ogre3d-2d-img" : (m.tplKey === "bugbear" ? " ov-lava3d-2d-img" : (m.tplKey === "light_monster" ? " ov-light3d-2d-img" : (m.tplKey === "gnoll" ? " ov-gnoll3d-2d-img" : "")))))))}" src="${(m.tplKey === "ogre" || m.tplKey === "bugbear" || m.tplKey === "light_monster" || m.tplKey === "alkonost" || m.tplKey === "gnoll" || m.tplKey === "frostbear" || m.tplKey === "ice_golem" || m.tplKey === "ice_elemental" || m.tplKey === "icy_dragon" || m.tplKey === "ice_king") ? "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" : url}" style="width:${sz}px;height:${sz}px;opacity:${(m.tplKey === "abyss_knight" && window.__mwIsAbyssKnight3dActive?.()) || (m.tplKey === "bone_drake" && window.__mwIsPhoenix3dActive?.()) || (m.tplKey === "chimera" && window.__mwIsChimera3dActive?.()) || (m.tplKey === "storm_giant" && window.__mwIsStormGiant3dActive?.()) || m.tplKey === "ogre" || m.tplKey === "bugbear" || m.tplKey === "light_monster" || m.tplKey === "alkonost" || m.tplKey === "gnoll" || m.tplKey === "frostbear" || m.tplKey === "ice_golem" || m.tplKey === "ice_elemental" || m.tplKey === "icy_dragon" || m.tplKey === "ice_king" ? "0" : "1"};${flipStyle}" alt="${m.tpl.name}" />
            </div>
            ${buildMonsterVfxHtml(v.elem)}
          </div>
          ${plateHtml}
        </div>
      `,
      iconSize: [sz + 24, sz + 26],
      iconAnchor: [(sz + 24) / 2, sz + 8]
    });
  }

  function onMonsterClick(m) {
    if (dupSessionBlocked || m.dead || state.isDead || (state.player && state.player.hp <= 0)) return;
    const curTile = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
    const isSailingMob = Boolean(oceanVoyageApi?.isSailing?.());
    if (!m.royalConvoy && !isSailingMob && m.tileKey !== curTile.key && !canMoveToTile(m.tileKey, state.territories, state.userId, state.gps.tileKey, curTile.key, state.isAdmin, state.guildAllyIds, getActiveRaidTileKey(), getActiveGuildSiegeRallyTileKey())) {
      showBanner("⛔ 인접한 영지의 몬스터만 공격할 수 있습니다!");
      return;
    }
    const d = distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng);
    const atkRange = getPlayerAttackRangeM();
    if (d > atkRange) {
      state.pendingTarget = { kind: "monster", id: m.id };
      moveValkyrieTo(m.lat, m.lng);
      return;
    }
    state.pendingTarget = { kind: "monster", id: m.id };
    damageMonster(m, 1.0, false);
  }

  function damageMonster(m, skillMult = 1.0, isMagic = false, freezeMs = 0) {
    if (m.dead) return;
    setPlayerFocusTarget("monster", m.id, m.tileKey);
    // 👑 진상품 행렬 유닛: 참가자만 공격 · 등록 시점 공격력으로 고정 · 사망은 서버가 판정
    const isRoyal = Boolean(m.royalConvoy && royalConvoyApi);
    if (isRoyal && !royalConvoyApi.canHit(m)) { state.pendingTarget = null; return; }
    const ammo = consumeAttackAmmoAndSoulshot(m.lat, m.lng, isMagic);
    if (!ammo.ok) { state.pendingTarget = null; return; }
    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const isCrit = Math.random() < derived.critChance;
    const atkBase = isRoyal ? royalConvoyApi.fixedAtk(derived.atk) : derived.atk;
    const raw = atkBase * skillMult * dragonFireMult(m.lat, m.lng) * ammo.mult * (isMagic ? derived.spellPower : 1.0) * (isCrit ? 1.65 : 1.0);
    const dmg = Math.max(15, Math.round((raw - m.tpl.def * 0.45) * (0.92 + Math.random() * 0.16)));

    state.inCombatUntil = Date.now() + 6500;
    m.aggro = true;
    m.hp -= dmg;
    m.anim = "hit";
    m.animUntil = Date.now() + 300;
    if (freezeMs > 0 && !isRoyal) m.frozenUntil = Date.now() + freezeMs;
    if (isRoyal) royalConvoyApi.onPlayerHit(m, dmg);

    state.pos.anim = "attack";
    state.pos.animUntil = Date.now() + 420;
    state.pos.flip = m.lng < state.pos.lng;

    const eqW = getEquippedWeaponMeta(state.player);
    const isBowAtk = Boolean(eqW && eqW.weaponKind === "bow") && !state.player?.dragonMounted;
    const playerEl = playerMarker?.getElement?.();
    const mobEl = monsterMarkers.get(m.id)?.getElement?.();

    if (!isMagic) {
      if (isBowAtk) {
        SFX.arrow();
        if (isCrit || Math.random() < 0.35) SFX.kiai(isCrit);
        try { fxBowArrow(state.pos.lat, state.pos.lng, m.lat, m.lng, isCrit ? "#fde047" : "#67e8f9", isCrit); } catch (_) {}
        if (state.player?.mounted) {
          try { fxMountedAttack(playerEl, true, Boolean(state.pos.flip), isCrit); } catch (_) {}
        }
        try { fxHitstop(isCrit ? 62 : 34, [mobEl]); } catch (_) {}
      } else {
        SFX[isCrit ? "crit" : "slash"]();
        if (isCrit || Math.random() < 0.42) SFX.kiai(isCrit);
        try {
          fxLunge(playerEl, state.pos.lat, state.pos.lng, m.lat, m.lng, isCrit ? "#fde047" : "#7dd3fc");
          if (state.player?.mounted) {
            fxMountedAttack(playerEl, false, Boolean(state.pos.flip), isCrit);
          }
          fxSwordQi(state.pos.lat, state.pos.lng, m.lat, m.lng, isCrit ? "#fde047" : "#7dd3fc", isCrit);
          fxHitstop(isCrit ? 74 : 46, [playerEl, mobEl]);
        } catch (_) {}
      }
    }
    // ⚔️ 피해 숫자 팝업 + 타격 스파크 + 넉백 (치명타는 크게·화면 흔들림)
    try {
      fxDamageNumber(m.lat, m.lng, dmg, { crit: isCrit });
      fxImpact(m.lat, m.lng, isMagic ? "#a5b4fc" : (isCrit ? "#fde047" : (isBowAtk ? "#67e8f9" : "#fecaca")), isCrit);
      fxKnockback(mobEl, state.pos.lat, state.pos.lng, m.lat, m.lng, isCrit ? 12 : 6);
      if (isCrit) shakeMap(false);
    } catch (_) { floatText(m.lat, m.lng, `${isCrit ? "CRIT " : ""}-${dmg}`, isCrit ? "#fde047" : "#f87171"); }

    if (m.hp <= 0 && !isRoyal) {
      killMonster(m);
    } else {
      if (isRoyal && m.hp < 1) m.hp = 1;
      const mk = monsterMarkers.get(m.id);
      if (mk) updateMonsterMarkerInPlace(m, mk);
    }
  }

  // 영지가 없는 유저(보유 영지 0개)가 타 유저 영지에서 사냥·상점 이용 시 10% 자동 영주 상납
  function payLordTaxIfLandless(amountGp, reason = "hunt_tax", tileKeyOverride = null) {
    if (!amountGp || amountGp <= 0) return { taxGp: 0, lordName: null };
    const myOwnedCount = Object.values(state.territories).filter((t) => t.ownerId === state.userId).length;
    if (myOwnedCount > 0) return { taxGp: 0, lordName: null };
    const tKey = tileKeyOverride || latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    const terr = state.territories[tKey];
    if (!terr || !terr.ownerId || terr.ownerId === state.userId) return { taxGp: 0, lordName: null };
    const taxGp = Math.max(1, Math.round(amountGp * 0.1));
    const isRealLord = !String(terr.ownerId).startsWith("rival_") && terr.ownerId !== "local_player";
    if (state.authenticated && supabase && isRealLord) {
      supabase.rpc("myworld_pay_lord_tax", {
        p_lord_user_id: terr.ownerId,
        p_tax_gp: taxGp,
        p_reason: reason
      }).then(null, () => {});
    }
    return { taxGp, lordName: terr.ownerName || "영주" };
  }

  // ============================================================
  // 💰 황금 고블린 (적용자: Claude): 필드 사냥 중 낮은 확률로 도망치는 황금 고블린 출현
  //  - 일반 몬스터 처치 시 5% (3분 쿨다운) → 내 근처 18~28m에 출현, 20초 안에 잡아야 함
  //  - 플레이어가 45m 안에 오면 반대 방향으로 지그재그 도주(도보보다 느림), 맞으면 0.7초 비틀거림
  //  - 처치: 2,000~4,000 골드 + 💎마정석 1~2 (+5% 보호 주문서) · 놓치면 연기와 함께 사라짐
  //  - 🌟 황금 고블린 사냥꾼 퀘스트: 누적 1·5·15·30마리 단계 보상 (missionState.goldGoblin)
  // ============================================================
  const GOLD_GOBLIN_CHANCE = 0.05;
  const GOLD_GOBLIN_COOLDOWN_MS = 3 * 60 * 1000;
  const GOLD_GOBLIN_LIFE_MS = 20 * 1000;
  let lastGoldGoblinAt = 0;

  function ensureGoldGoblinQuest() {
    const ms = ensureMissionState();
    if (!ms.goldGoblin) ms.goldGoblin = { caught: 0, escaped: 0, best: null, claimed: {} };
    if (!ms.goldGoblin.claimed) ms.goldGoblin.claimed = {};
    return ms.goldGoblin;
  }

  function getGoldGoblinQuestDefs() {
    return [
      { id: "gg_1", goal: 1, title: "첫 황금 고블린 포획", rewardTxt: "+1,000 골드 · 📜×1 · 🛡️×1", gp: 1000, exp: 300, items: { weaponScroll: 1, armorScroll: 1 } },
      { id: "gg_5", goal: 5, title: "황금 고블린 사냥꾼", rewardTxt: "+3,000 골드 · 📜×3 · 🛡️×3", gp: 3000, exp: 800, items: { weaponScroll: 3, armorScroll: 3 } },
      { id: "gg_15", goal: 15, title: "황금 고블린 추적 전문가", rewardTxt: "+8,000 골드 · 📜×6 · 🛡️×6 · ✨보호서×1", gp: 8000, exp: 2000, items: { weaponScroll: 6, armorScroll: 6, protectScroll: 1 } },
      { id: "gg_30", goal: 30, title: "전설의 황금 사냥꾼", rewardTxt: "+20,000 골드 · 📜×10 · 🛡️×10 · ✨보호서×2", gp: 20000, exp: 5000, items: { weaponScroll: 10, armorScroll: 10, protectScroll: 2 } }
    ];
  }

  function renderGoldGoblinQuestTab(body) {
    const gg = ensureGoldGoblinQuest();
    const defs = getGoldGoblinQuestDefs();
    const live = state.monsters.find((x) => x.goldGoblin && !x.dead);
    body.innerHTML = `
      <div class="info-box" style="border-color:#facc15;background:linear-gradient(135deg,rgba(250,204,21,0.18),rgba(234,88,12,0.12));">
        <strong style="color:#fde047;">💰 황금 고블린 출현 규칙</strong><br>
        <span style="color:#fef9c3;">필드 몬스터를 사냥하면 <strong>낮은 확률</strong>로 근처에 <strong>✨ 황금 고블린</strong>이 나타납니다.
        <strong>20초 안에</strong> 쫓아가 잡으면 <strong>골드 2,000~4,000 · 💎마정석 1~2개</strong> 대박 드롭!
        가까이 가면 도망치니 활(30m)이나 말을 타고 추격하면 유리합니다.</span>
        ${live ? `<div style="margin-top:6px;color:#fca5a5;font-weight:900;">⏱️ 지금 황금 고블린 출현 중! 남은 시간 ${Math.max(0, Math.ceil((live.expiresAt - Date.now()) / 1000))}초</div>` : ""}
      </div>
      <div class="info-box" style="text-align:center;">
        🌟 누적 포획 <strong style="color:#fde047;">${gg.caught}</strong>마리 · 놓친 고블린 ${gg.escaped}마리${gg.best ? ` · 최고 대박 ${Number(gg.best).toLocaleString()} 골드` : ""}
      </div>
      ${defs.map((q) => {
        const done = gg.caught >= q.goal;
        const claimed = Boolean(gg.claimed[q.id]);
        const pct = Math.min(100, Math.round((gg.caught / q.goal) * 100));
        return `
          <div class="gear-row" style="${done && !claimed ? "border-color:#facc15;background:rgba(250,204,21,0.14);" : ""}">
            <div style="flex:1;min-width:0;">
              <strong>💰 ${q.title} (${Math.min(gg.caught, q.goal)}/${q.goal})</strong><br>
              <small style="color:#fde047;">보상: ${q.rewardTxt}</small>
              <div style="height:4px;background:rgba(255,255,255,0.1);border-radius:4px;margin-top:4px;"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#facc15,#f97316);border-radius:4px;"></div></div>
            </div>
            <button class="m-mini ${claimed ? "eq" : ""}" data-claim-gg="${q.id}" ${(!done || claimed) ? "disabled" : ""}>${claimed ? "완료" : done ? "🎁 수령" : `${pct}%`}</button>
          </div>`;
      }).join("")}
      ${renderTreasureCartQuestHtml()}
    `;
    bindTreasureCartQuestButtons(body);
    body.querySelectorAll("[data-claim-gg]").forEach((btn) => {
      btn.onclick = () => {
        const q = defs.find((x) => x.id === btn.dataset.claimGg);
        if (!q || gg.caught < q.goal || gg.claimed[q.id]) return;
        gg.claimed[q.id] = true;
        grantMissionReward(q.gp, q.exp, q.items, q.title);
        openMissionModal("goblin");
      };
    });
  }

  function maybeSpawnGoldGoblin(killed, force = false) {
    const now = Date.now();
    if (!force) {
      if (killed?.tpl?.isBoss || killed?.goldGoblin) return;
      if (now - lastGoldGoblinAt < GOLD_GOBLIN_COOLDOWN_MS) return;
      if (state.monsters.some((x) => x.goldGoblin && !x.dead)) return;
      if (Math.random() >= GOLD_GOBLIN_CHANCE) return;
    }
    const tileKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    const waterPaths = getCachedWaterPaths(tileKey);
    let pt = null;
    for (let i = 0; i < 14 && !pt; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 10;
      const lat = state.pos.lat + (Math.sin(ang) * dist) / 111320;
      const lng = state.pos.lng + (Math.cos(ang) * dist) / (111320 * Math.cos((state.pos.lat * Math.PI) / 180));
      if (waterPaths.length && isPointInWater(waterPaths, lat, lng, 25)) continue;
      if (isInsideCastleSafeZone(lat, lng, CASTLE_SAFE_RADIUS_M)) continue;
      pt = { lat, lng };
    }
    if (!pt) return;
    lastGoldGoblinAt = now;
    const base = MONSTER_TEMPLATES.goblin;
    const atk = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()).atk;
    const hp = Math.max(2500, Math.round(atk * 4.5));
    const tpl = { ...base, name: "✨ 황금 고블린", tier: 1, hp, atk: 0, def: 0, exp: 600, gold: 0, gp: 0, size: 54 };
    const m = {
      id: `gg_${now}_${Math.random().toString(36).slice(2, 6)}`,
      tileKey, tplKey: "goblin", tpl, goldGoblin: true,
      lat: pt.lat, lng: pt.lng, homeLat: pt.lat, homeLng: pt.lng,
      speedMult: 1, hp, maxHp: hp, anim: "walk", animUntil: 0, frozenUntil: 0, lastAtkAt: 0,
      aggro: false, siegeAggro: false, dead: false,
      expiresAt: now + GOLD_GOBLIN_LIFE_MS, zig: Math.random() < 0.5 ? 1 : -1, zigAt: now
    };
    state.monsters.push(m);
    createMonsterMarker(m);
    SFX.enchantOk();
    spawnBurst(m.lat, m.lng, "#facc15", 60);
    showBanner("💰 ✨ 황금 고블린 출현!! 20초 안에 잡으면 골드·마정석 대박! (가까이 가면 도망칩니다)", 5000, "ok");
    addCombatLog({ category: "kill", icon: "💰", title: "황금 고블린 출현!", detail: "20초 안에 처치하세요", lat: m.lat, lng: m.lng });
  }

  function tickGoldGoblin(m, mk, now) {
    const remain = m.expiresAt - now;
    if (remain <= 0) {
      m.dead = true;
      state.monsters = state.monsters.filter((x) => x.id !== m.id);
      monsterMarkers.delete(m.id);
      if (mk) {
        const el = mk.getElement();
        if (el) el.classList.add("gold-goblin-poof");
        setTimeout(() => { try { map.removeLayer(mk); } catch (_) {} }, 520);
      }
      spawnBurst(m.lat, m.lng, "#e5e7eb", 40);
      const gg = ensureGoldGoblinQuest();
      gg.escaped += 1;
      if (state.pendingTarget?.id === m.id) state.pendingTarget = null;
      showBanner("💨 황금 고블린이 연기와 함께 도망쳤습니다... 다음엔 더 빨리!", 4000);
      saveLocal();
      return;
    }
    const plate = mk?.getElement()?.querySelector(".wm-name-plate");
    if (plate) {
      const txt = `✨ 황금 고블린 ⏱${Math.ceil(remain / 1000)}s`;
      if (plate.textContent !== txt) plate.textContent = txt;
      plate.classList.toggle("hurry", remain < 6000);
    }
    if (now >= m.frozenUntil) {
      const d = distMeters(m.lat, m.lng, state.pos.lat, state.pos.lng);
      let tLat = 0, tLng = 0;
      if (d < 45) {
        // 플레이어 반대 방향 + 지그재그
        if (now - m.zigAt > 900) { m.zig = -m.zig; m.zigAt = now; }
        const kx = 111320 * Math.cos((m.lat * Math.PI) / 180);
        let ax = (m.lng - state.pos.lng) * kx, ay = (m.lat - state.pos.lat) * 111320;
        const len = Math.hypot(ax, ay) || 1;
        ax /= len; ay /= len;
        const zx = -ay * m.zig * 0.6, zy = ax * m.zig * 0.6;
        const step = (11000 / 3600) * 0.09; // 11 km/h: 도보(20 km/h)로 따라잡을 수 있음
        tLng = ((ax + zx) * step) / kx;
        tLat = ((ay + zy) * step) / 111320;
      } else if (Math.random() < 0.05) {
        tLat = (Math.random() - 0.5) * 2 / 111320;
        tLng = (Math.random() - 0.5) * 2 / 111320;
      }
      if (tLat || tLng) {
        const nLat = m.lat + tLat, nLng = m.lng + tLng;
        if (!isInsideCastleSafeZone(nLat, nLng, CASTLE_SAFE_RADIUS_M)) {
          m.flip = tLng < 0;
          m.lat = nLat;
          m.lng = nLng;
          if (mk) mk.setLatLng([m.lat, m.lng]);
        }
        if (now > m.animUntil) m.anim = "walk";
      } else if (now > m.animUntil) {
        m.anim = "idle";
      }
    }
    if (m.anim === "hit" && now < m.animUntil && m.frozenUntil < now + 400) m.frozenUntil = now + 700; // 맞으면 비틀
    if (mk) updateMonsterMarkerInPlace(m, mk);
  }

  function onGoldGoblinCaught(m) {
    const gold = 2000 + Math.floor(Math.random() * 2001);
    const stones = 1 + (Math.random() < 0.35 ? 1 : 0); // 💎 마정석은 귀하게: 1~2개
    const bonusScroll = Math.random() < 0.005 ? 1 : 0; // ✨보호 주문서는 초희귀: 0.5% (v0.288 1/10 조정)
    creditGp(gold, "myworld_gold_goblin", "황금 고블린 처치");
    if (!state.player.consumables) state.player.consumables = {};
    state.player.consumables.magicStone = (state.player.consumables.magicStone || 0) + stones;
    state.player.consumables.hpPotion = (state.player.consumables.hpPotion || 0) + 5;
    if (bonusScroll) state.player.consumables.protectScroll = (state.player.consumables.protectScroll || 0) + 1;
    const gg = ensureGoldGoblinQuest();
    gg.caught += 1;
    trackRetentionProgress("goblin", 1);
    gg.best = Math.max(gg.best || 0, gold);
    updateMissionBadge();
    SFX.enchantOk();
    spawnBurst(m.lat, m.lng, "#facc15", 160);
    launchEnchantFireworks(`💰 황금 고블린 포획!! +${gold.toLocaleString()} 골드 💰`);
    floatText(m.lat, m.lng, `💰+${gold.toLocaleString()} 💎+${stones}`, "#fde047");
    showBanner(`💰 황금 고블린 포획! +${gold.toLocaleString()} 골드 · 💎마정석 +${stones} · ❤️물약 +30${bonusScroll ? " · ✨보호 주문서 +1" : ""} (누적 ${gg.caught}마리 · 🎯 미션 > 🌟 황금 고블린)`, 6500, "ok");
    addCombatLog({ category: "kill", icon: "💰", title: "황금 고블린 포획!", detail: `+${gold.toLocaleString()} 골드 · 💎+${stones}`, lat: m.lat, lng: m.lng });
    // 🛒 동료가 금화 수레를 끌고 도망! (쿨다운 안이면 등장하지 않음)
    if (Date.now() - lastTreasureCartAt >= TREASURE_CART_COOLDOWN_MS && Math.random() < TREASURE_CART_AFTER_GOBLIN_CHANCE) {
      setTimeout(() => maybeSpawnTreasureCart(null, true, "황금 고블린의 동료가 금화 수레를 끌고"), 2600);
    }
  }
  if (typeof window !== "undefined") {
    window.__spawnGoldGoblin = () => { if (state.isAdmin || location.hostname === "127.0.0.1" || location.hostname === "localhost") maybeSpawnGoldGoblin(null, true); };
  }

  // ============================================================
  // 🛒 보물 고블린 수레 (적용자: Claude · v0.189)
  //  - 황금 고블린의 동료가 금화 수레를 끌고 "실제 도로"를 따라 도망침 (OSRM 도보/차도 경로 → 실패 시 들판 도주)
  //  - 출현: 일반 몬스터 처치 시 2.5% (6분 쿨다운) · 황금 고블린을 잡으면 30% 확률로 동료 수레가 등장
  //  - 플레이어 70m 안: 시속 12km로 도주(도보로 따라잡을 수 있음) · 140m 밖: 멈춰서 놀림(쫓아오라고)
  //  - 때릴 때마다 입힌 피해 비율만큼 금화가 바닥에 쏟아짐 → F 키(🖐️ 줍기)로 주워야 골드 획득 (3분 보관)
  //  - 수레 파괴 = "수레째 털기": 골드 대박 + 금화 더미 + 💎마정석 1~2 (+4% ✨보호 주문서)
  //  - 90초 안에 못 털면 골목으로 사라짐 (v0.195: HP = 공격력×30·최소 20,000, 크기 70px) (이미 흘린 금화는 그대로 남음)
  //  - 스프라이트: Quaternius Tribal 고블린 + KayKit 수레·금화·보물상자 (CC0) Blender 렌더
  // ============================================================
  const TREASURE_CART_CHANCE = 0.025;
  const TREASURE_CART_AFTER_GOBLIN_CHANCE = 0.3;
  const TREASURE_CART_COOLDOWN_MS = 6 * 60 * 1000;
  const TREASURE_CART_LIFE_MS = 90 * 1000; // v0.195: HP 상향에 맞춰 60→90초
  const TREASURE_CART_COIN_TTL_MS = 3 * 60 * 1000;
  const TREASURE_CART_TPL = {
    tier: 1, name: "💰 보물 고블린 수레", hp: 3000, atk: 0, def: 0, exp: 900, gold: 0, gp: 0, size: 70,
    path: "../assets/images/worldmap/monsters/q3d/treasure_cart/", pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 8 }, attack: { prefix: "idle_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  };
  let lastTreasureCartAt = 0;
  let treasureCartSpawning = false;

  function ensureTreasureCartQuest() {
    const ms = ensureMissionState();
    if (!ms.treasureCart) ms.treasureCart = { looted: 0, escaped: 0, coins: 0, best: null, claimed: {} };
    if (!ms.treasureCart.claimed) ms.treasureCart.claimed = {};
    return ms.treasureCart;
  }

  function getTreasureCartQuestDefs() {
    return [
      { id: "tc_1", goal: 1, title: "첫 보물 수레 털기", rewardTxt: "+1,500 골드 · 📜×2 · 🛡️×2", gp: 1500, exp: 400, items: { weaponScroll: 2, armorScroll: 2 } },
      { id: "tc_5", goal: 5, title: "수레 강도", rewardTxt: "+5,000 골드 · 📜×4 · 🛡️×4", gp: 5000, exp: 1200, items: { weaponScroll: 4, armorScroll: 4 } },
      { id: "tc_12", goal: 12, title: "고블린 상단의 악몽", rewardTxt: "+12,000 골드 · 📜×8 · 🛡️×8 · ✨보호서×1", gp: 12000, exp: 3000, items: { weaponScroll: 8, armorScroll: 8, protectScroll: 1 } }
    ];
  }

  function renderTreasureCartQuestHtml() {
    const tc = ensureTreasureCartQuest();
    const live = state.monsters.find((x) => x.treasureCart && !x.dead);
    return `
      <div class="info-box" style="margin-top:12px;border-color:#f59e0b;background:linear-gradient(135deg,rgba(245,158,11,0.18),rgba(120,53,15,0.18));">
        <strong style="color:#fdba74;">🛒 보물 고블린 수레</strong><br>
        <span style="color:#ffedd5;">황금 고블린의 동료가 <strong>금화 수레</strong>를 끌고 <strong>근처 실제 도로</strong>를 따라 도망칩니다.
        <strong>때릴 때마다 금화가 바닥에 쏟아지니 F 키(🖐️ 줍기)로 주우세요.</strong> 끝까지 쫓아가 수레를 부수면 <strong>수레째 털기</strong> 대박!
        멀리 떨어지면 수레가 멈춰서 놀리니, 걸어서(또는 말 타고) 쫓아가세요. 황금 고블린을 잡으면 동료 수레가 나타나기도 합니다.</span>
        ${live ? `<div style="margin-top:6px;color:#fca5a5;font-weight:900;">⏱️ 지금 보물 수레 도주 중! 남은 시간 ${Math.max(0, Math.ceil((live.expiresAt - Date.now()) / 1000))}초</div>` : ""}
      </div>
      <div class="info-box" style="text-align:center;">
        🛒 털어낸 수레 <strong style="color:#fdba74;">${tc.looted}</strong>대 · 놓친 수레 ${tc.escaped}대 · 주운 금화 ${Number(tc.coins || 0).toLocaleString()}${tc.best ? ` · 최고 대박 ${Number(tc.best).toLocaleString()} 골드` : ""}
      </div>
      ${getTreasureCartQuestDefs().map((q) => {
        const done = tc.looted >= q.goal;
        const claimed = Boolean(tc.claimed[q.id]);
        const pct = Math.min(100, Math.round((tc.looted / q.goal) * 100));
        return `
          <div class="gear-row" style="${done && !claimed ? "border-color:#f59e0b;background:rgba(245,158,11,0.14);" : ""}">
            <div style="flex:1;min-width:0;">
              <strong>🛒 ${q.title} (${Math.min(tc.looted, q.goal)}/${q.goal})</strong><br>
              <small style="color:#fdba74;">보상: ${q.rewardTxt}</small>
              <div style="height:4px;background:rgba(255,255,255,0.1);border-radius:4px;margin-top:4px;"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#f59e0b,#b45309);border-radius:4px;"></div></div>
            </div>
            <button class="m-mini ${claimed ? "eq" : ""}" data-claim-tc="${q.id}" ${(!done || claimed) ? "disabled" : ""}>${claimed ? "완료" : done ? "🎁 수령" : `${pct}%`}</button>
          </div>`;
      }).join("")}
    `;
  }

  function bindTreasureCartQuestButtons(body) {
    const tc = ensureTreasureCartQuest();
    const defs = getTreasureCartQuestDefs();
    body.querySelectorAll("[data-claim-tc]").forEach((btn) => {
      btn.onclick = () => {
        const q = defs.find((x) => x.id === btn.dataset.claimTc);
        if (!q || tc.looted < q.goal || tc.claimed[q.id]) return;
        tc.claimed[q.id] = true;
        grantMissionReward(q.gp, q.exp, q.items, q.title);
        openMissionModal("goblin");
      };
    });
  }

  function offsetLatLng(lat, lng, angRad, distM) {
    return {
      lat: lat + (Math.sin(angRad) * distM) / 111320,
      lng: lng + (Math.cos(angRad) * distM) / (111320 * Math.cos((lat * Math.PI) / 180))
    };
  }

  // 실제 도로 경로 (OSRM 공개 서버: 도보 → 차도 순) · 실패 시 null
  async function fetchRoadRoute(fromLat, fromLng, toLat, toLng) {
    const q = `${fromLng.toFixed(6)},${fromLat.toFixed(6)};${toLng.toFixed(6)},${toLat.toFixed(6)}?overview=full&geometries=geojson`;
    const urls = [
      `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${q}`,
      `https://router.project-osrm.org/route/v1/driving/${q}`
    ];
    for (const u of urls) {
      try {
        const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const to = ctl ? setTimeout(() => ctl.abort(), 4000) : null;
        const r = await fetch(u, ctl ? { signal: ctl.signal } : undefined);
        if (to) clearTimeout(to);
        if (!r.ok) continue;
        const j = await r.json();
        const c = j?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(c) && c.length >= 2) return c.map(([lng, lat]) => ({ lat, lng }));
      } catch (_) {}
    }
    return null;
  }

  // 플레이어 반대쪽 400~500m 지점까지의 도로 경로를 (재)계산
  async function planTreasureCartRoute(m) {
    if (m.routing) return;
    m.routing = true;
    try {
      const away = Math.atan2(m.lat - state.pos.lat, (m.lng - state.pos.lng) * Math.cos((m.lat * Math.PI) / 180));
      const tgt = offsetLatLng(m.lat, m.lng, away + (Math.random() - 0.5) * 1.0, 400 + Math.random() * 120);
      const route = await fetchRoadRoute(m.lat, m.lng, tgt.lat, tgt.lng);
      if (m.dead) return;
      if (route && distMeters(m.lat, m.lng, route[0].lat, route[0].lng) < 60) {
        route.unshift({ lat: m.lat, lng: m.lng });
        m.path = route;
        m.pathIdx = 0;
        m.onRoad = true;
      } else if (!m.path) {
        m.onRoad = false;
      }
    } finally {
      m.routing = false;
    }
  }

  async function maybeSpawnTreasureCart(killed, force = false, reason = "") {
    const now = Date.now();
    if (!force) {
      if (killed?.tpl?.isBoss || killed?.treasureCart || killed?.goldGoblin) return;
      if (now - lastTreasureCartAt < TREASURE_CART_COOLDOWN_MS) return;
      if (state.monsters.some((x) => (x.goldGoblin || x.treasureCart) && !x.dead)) return;
      if (Math.random() >= TREASURE_CART_CHANCE) return;
    } else if (state.monsters.some((x) => x.treasureCart && !x.dead)) {
      return "이미 보물 수레가 도주 중입니다";
    }
    if (treasureCartSpawning) return "소환 처리 중";
    if (!state.player?.created) return "캐릭터가 없습니다";
    if (state.isDead) return "사망 중에는 소환되지 않습니다";
    treasureCartSpawning = true;
    lastTreasureCartAt = now;
    try {
      // v0.193: 길찾기 응답을 기다리지 않고 즉시 등장 → 도로 경로는 등장 후 받아서 도로로 합류
      const p0 = { lat: state.pos.lat, lng: state.pos.lng };
      const tileKey = latLngToTile(p0.lat, p0.lng, TILE_ZOOM).key;
      const waterPaths = getCachedWaterPaths(tileKey);
      let start = null;
      // 1차: 물가·성 안전지대를 넉넉히 피함 → 2차: 물가 조건 완화(강변에서도 등장)
      for (let i = 0; i < 40 && !start; i++) {
        const strict = i < 16;
        const ang = Math.random() * Math.PI * 2;
        const c = offsetLatLng(p0.lat, p0.lng, ang, (strict ? 26 : 18) + Math.random() * (strict ? 10 : 25));
        if (waterPaths.length && isPointInWater(waterPaths, c.lat, c.lng, strict ? 25 : 6)) continue;
        if (isInsideCastleSafeZone(c.lat, c.lng, CASTLE_SAFE_RADIUS_M)) continue;
        start = c;
      }
      // 캐슬 안전지대(100m) 안에서 강제 소환(또는 테스트) 시 안전지대 바로 바깥(114m)에 스폰!
      if (!start && force) {
        const rawC = offsetLatLng(p0.lat, p0.lng, Math.random() * Math.PI * 2, 30);
        const pushed = pushOutsideCastleSafeZone(rawC.lat, rawC.lng, tileKey, CASTLE_SAFE_RADIUS_M + 14);
        start = { lat: pushed.lat, lng: pushed.lng };
      }
      if (!start) return "주변에 등장할 자리가 없습니다 (물·성 안전지대)";
      const path = null;
      const atk = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()).atk;
      // v0.200: 웬만해선 못 부숨(평타 약 150대 분량) → 맞을 때마다·달릴 때마다 금화·아이템이 조금씩 떨어지는 게 핵심 재미
      const hp = Math.max(120000, Math.round(atk * 150));
      const tpl = { ...TREASURE_CART_TPL, hp };
      const t = Date.now();
      const m = {
        id: `tc_${t}_${Math.random().toString(36).slice(2, 6)}`,
        tileKey: latLngToTile(start.lat, start.lng, TILE_ZOOM).key, tplKey: "treasure_cart", tpl, treasureCart: true,
        lat: start.lat, lng: start.lng, homeLat: start.lat, homeLng: start.lng,
        speedMult: 1, hp, maxHp: hp, lastHp: hp, anim: "walk", animUntil: 0, frozenUntil: 0, lastAtkAt: 0,
        aggro: false, siegeAggro: false, dead: false,
        expiresAt: t + TREASURE_CART_LIFE_MS, lastTick: t, lastTauntAt: t,
        path, pathIdx: 0, onRoad: Boolean(path), routing: false,
        coinPool: 3000 + Math.floor(Math.random() * 1200), lastTrickleAt: t, lastSpillAt: 0, spilled: 0, spillCount: 0
      };
      state.monsters.push(m);
      createMonsterMarker(m);
      SFX.coin();
      spawnBurst(m.lat, m.lng, "#f59e0b", 70);
      floatText(m.lat, m.lng, "끼햐햐! 금화는 내 거다~!", "#fdba74");
      showBanner(`🛒💰 ${reason || "보물 고블린 수레 출현!!"} 근처 도로로 도망칩니다 — 때리면 금화가 쏟아지고, 부수면 수레째 털 수 있어요! (90초)`, 6000, "ok");
      addCombatLog({ category: "kill", icon: "🛒", title: "보물 고블린 수레 출현!", detail: "90초 안에 쫓아가서 털어버리세요", lat: m.lat, lng: m.lng });
      planTreasureCartRoute(m); // 실제 도로 경로를 받아 도로로 합류
      return `보물 수레 소환 완료 (내 위치에서 ${Math.round(distMeters(p0.lat, p0.lng, m.lat, m.lng))}m)`;
    } finally {
      treasureCartSpawning = false;
    }
  }

  // 경로를 따라 stepM 만큼 전진 (경로 끝 근처에서 다음 경로 미리 요청)
  function advanceTreasureCart(m, stepM) {
    const prevLng = m.lng;
    if (m.path && m.onRoad) {
      let left = stepM;
      while (left > 0 && m.pathIdx < m.path.length - 1) {
        const b = m.path[m.pathIdx + 1];
        const seg = distMeters(m.lat, m.lng, b.lat, b.lng);
        if (seg <= left || seg < 0.05) {
          m.lat = b.lat; m.lng = b.lng; m.pathIdx += 1; left -= seg;
        } else {
          const k = left / seg;
          m.lat += (b.lat - m.lat) * k;
          m.lng += (b.lng - m.lng) * k;
          left = 0;
        }
      }
      if (m.path.length - 1 - m.pathIdx <= 3 && !m.routing) planTreasureCartRoute(m);
      if (m.pathIdx >= m.path.length - 1 && !m.routing) { m.path = null; m.onRoad = false; }
    } else {
      // 도로 데이터가 없을 때: 플레이어 반대 방향으로 완만하게 휘며 도주
      const kx = 111320 * Math.cos((m.lat * Math.PI) / 180);
      let ax = (m.lng - state.pos.lng) * kx, ay = (m.lat - state.pos.lat) * 111320;
      const len = Math.hypot(ax, ay) || 1;
      ax /= len; ay /= len;
      const w = Math.sin(Date.now() / 1400) * 0.35;
      const nLat = m.lat + ((ay + -ax * w) * stepM) / 111320;
      const nLng = m.lng + ((ax + ay * w) * stepM) / kx;
      const waterPaths = getCachedWaterPaths(m.tileKey);
      if (!isInsideCastleSafeZone(nLat, nLng, CASTLE_SAFE_RADIUS_M) && !(waterPaths.length && isPointInWater(waterPaths, nLat, nLng, 15))) {
        m.lat = nLat; m.lng = nLng;
      }
      if (!m.routing && !m.noRouteUntil) {
        m.noRouteUntil = Date.now() + 8000;
        planTreasureCartRoute(m);
      } else if (m.noRouteUntil && Date.now() > m.noRouteUntil) {
        m.noRouteUntil = 0;
      }
    }
    if (Math.abs(m.lng - prevLng) > 1e-9) m.flip = m.lng < prevLng;
    m.tileKey = latLngToTile(m.lat, m.lng, TILE_ZOOM).key;
  }

  // v0.200: 수레는 웬만해선 못 부수는 대신, 맞을 때마다·달리는 동안 금화와 아이템을 "조금씩" 흘림
  //  - 피격(0.35초에 1번까지): 금화 30~80 + 18% 확률 아이템 / 도주 중(플레이어 70m 안): 3.5초마다 금화 15~35 + 6% 아이템
  function rollTreasureCartItem() {
    const r = Math.random();
    if (r < 0.5) return { kind: "cons", key: "hpPotion", qty: 1 + (Math.random() < 0.4 ? 1 : 0) };
    if (r < 0.68) return { kind: "cons", key: "soulshot", qty: 20 };
    if (r < 0.8) return { kind: "cons", key: "arrow", qty: 20 };
    if (r < 0.9) return { kind: "cons", key: "weaponScroll", qty: 1 };
    if (r < 0.998) return { kind: "cons", key: "armorScroll", qty: 1 };
    return { kind: "cons", key: "mapFragment", qty: 1 };
  }

  function spillTreasureCoins(m, lost, trickle = false) {
    const remainPool = m.coinPool - m.spilled;
    const coins = remainPool > 0 ? Math.min(remainPool, trickle ? 15 + Math.floor(Math.random() * 21) : 30 + Math.floor(Math.random() * 51)) : 0;
    const entries = [];
    if (coins > 0) entries.push({ kind: "gold", key: "gold", qty: coins });
    const item = Math.random() < (trickle ? 0.06 : 0.18) ? rollTreasureCartItem() : null;
    if (item) {
      // 지도 조각은 보유 한도를 넘지 않게
      if (item.key === "mapFragment" && Math.floor(state.player?.consumables?.mapFragment || 0) >= TMAP_MAX_HOLD) item.key = "hpPotion";
      entries.push(item);
    }
    if (!entries.length) return;
    m.spilled += coins;
    m.spillCount += 1;
    spawnGroundLoot(m.lat, m.lng, entries, { ttlMs: TREASURE_CART_COIN_TTL_MS, from: "보물 수레" });
    SFX.coin();
    if (!trickle) spawnBurst(m.lat, m.lng, "#facc15", 14);
    floatText(m.lat, m.lng, `🪙${coins ? ` ${coins}` : ""}${item ? " 🎁" : ""}${trickle ? " 짤랑~" : " 와르르!"}`, "#fde047");
    if (m.spillCount === 1) showBanner("🪙 수레에서 금화와 물건이 조금씩 떨어집니다! 계속 때리고 쫓아가며 F 키(🖐️ 줍기)로 주우세요!", 4200, "ok");
  }

  function tickTreasureCart(m, mk, now) {
    m.lastTick = now;
    const remain = m.expiresAt - now;
    if (remain <= 0) {
      m.dead = true;
      state.monsters = state.monsters.filter((x) => x.id !== m.id);
      monsterMarkers.delete(m.id);
      if (mk) {
        const el = mk.getElement();
        if (el) el.classList.add("gold-goblin-poof");
        setTimeout(() => { try { map.removeLayer(mk); } catch (_) {} }, 520);
      }
      spawnBurst(m.lat, m.lng, "#d6d3d1", 40);
      const tc = ensureTreasureCartQuest();
      tc.escaped += 1;
      if (state.pendingTarget?.id === m.id) state.pendingTarget = null;
      showBanner(`💨 보물 수레가 골목으로 사라졌습니다...${m.spilled ? " 흘린 금화는 아직 바닥에 있어요! (F 키)" : " 다음엔 꼭 털어보세요!"}`, 4200);
      saveLocal();
      return;
    }
    // 피해를 입은 만큼 금화를 흘림 (평타·스킬·소환 유닛 등 모든 피해 경로 감지) + 잠깐 휘청
    if (m.hp < m.lastHp) {
      if (now - (m.lastSpillAt || 0) >= 350) { // 소환 유닛·광역 스킬 연타에도 0.35초에 1번만 흘림
        m.lastSpillAt = now;
        spillTreasureCoins(m, m.lastHp - m.hp);
      }
      m.lastHp = m.hp;
      m.frozenUntil = Math.max(m.frozenUntil, now + 250);
    }
    const plate = mk?.getElement()?.querySelector(".wm-name-plate");
    if (plate) {
      const txt = `🛒 보물 수레 ⏱${Math.ceil(remain / 1000)}s`;
      if (plate.textContent !== txt) plate.textContent = txt;
      plate.classList.toggle("hurry", remain < 10000);
    }
    const d = distMeters(m.lat, m.lng, state.pos.lat, state.pos.lng);
    if (now >= m.frozenUntil) {
      const kmh = d < 70 ? 12 : d < 140 ? 6 : 0; // 도보(약 20km/h)로 따라잡을 수 있는 속도
      if (kmh > 0) {
        // 플레이어 이동과 같은 90ms 틱 기준 보폭 (틱이 느려지는 기기에서도 추격 난이도 동일)
        advanceTreasureCart(m, ((kmh * 1000) / 3600) * 0.09);
        if (mk) mk.setLatLng([m.lat, m.lng]);
        if (now > m.animUntil) m.anim = "walk";
        // 쫓기는 동안 덜컹거리며 금화가 조금씩 흘러내림
        if (d < 70 && now - (m.lastTrickleAt || 0) >= 3500) {
          m.lastTrickleAt = now;
          spillTreasureCoins(m, 0, true);
        }
      } else {
        if (now > m.animUntil) m.anim = "idle";
        if (now - m.lastTauntAt > 6000) {
          m.lastTauntAt = now;
          const lines = ["헤헤~ 못 잡지?", "느림보 인간!", "금화는 내 거야~", "여기야 여기!"];
          floatText(m.lat, m.lng, lines[Math.floor(Math.random() * lines.length)], "#fdba74");
        }
      }
    }
    if (mk) updateMonsterMarkerInPlace(m, mk);
  }

  function onTreasureCartLooted(m) {
    const jackpot = 3500 + Math.floor(Math.random() * 2501);
    const instant = Math.round(jackpot * 0.6);
    const pile = jackpot - instant;
    const stones = 1 + (Math.random() < 0.35 ? 1 : 0); // 💎 마정석은 귀하게
    const bonusScroll = Math.random() < 0.004 ? 1 : 0; // ✨ 보호 주문서는 초희귀: 0.4% (v0.288 1/10 조정)
    creditGp(instant, "myworld_treasure_cart", "보물 수레 털기");
    const drops = [];
    const n = 4;
    for (let i = 0; i < n; i++) drops.push({ kind: "gold", key: "gold", qty: i === n - 1 ? pile - Math.round(pile / n) * (n - 1) : Math.round(pile / n) });
    drops.push({ kind: "cons", key: "magicStone", qty: stones });
    drops.push({ kind: "cons", key: "hpPotion", qty: 5 });
    if (bonusScroll) drops.push({ kind: "cons", key: "protectScroll", qty: 1 });
    spawnGroundLoot(m.lat, m.lng, drops, { ttlMs: TREASURE_CART_COIN_TTL_MS, from: "보물 수레" });
    const tc = ensureTreasureCartQuest();
    tc.looted += 1;
    tc.best = Math.max(tc.best || 0, jackpot + (m.spilled || 0));
    updateMissionBadge();
    SFX.enchantOk();
    spawnBurst(m.lat, m.lng, "#facc15", 180);
    launchEnchantFireworks(`🛒 보물 수레째 털었다!! +${instant.toLocaleString()} 골드 + 금화 더미 💰`);
    floatText(m.lat, m.lng, `🛒💰 +${instant.toLocaleString()} · 🪙${pile.toLocaleString()} 바닥에!`, "#fde047");
    showBanner(`🛒 보물 수레 털기 성공! +${instant.toLocaleString()} 골드 즉시 · 🪙금화 ${pile.toLocaleString()} · 💎마정석 ${stones} · ❤️물약 5${bonusScroll ? " · ✨보호 주문서 1" : ""}이 바닥에 쏟아졌습니다 — F 키로 주우세요! (🎯 미션 > 🌟 황금 고블린)`, 7000, "ok");
    addCombatLog({ category: "kill", icon: "🛒", title: "보물 수레 털기 성공!", detail: `+${instant.toLocaleString()} 골드 · 바닥 금화 ${pile.toLocaleString()} · 💎+${stones}`, lat: m.lat, lng: m.lng });
  }
  if (typeof window !== "undefined") {
    window.__spawnTreasureCart = async () => {
      if (!(state.isAdmin || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
        const msg = "⛔ 관리자 계정만 보물 수레를 소환할 수 있습니다";
        console.warn(msg);
        return msg;
      }
      let msg;
      try { msg = (await maybeSpawnTreasureCart(null, true)) || "소환 안 됨"; } catch (e) { msg = `소환 오류: ${e?.message || e}`; }
      console.info(`🛒 ${msg}`);
      if (!msg.startsWith("보물 수레 소환 완료")) showBanner(`🛒 [ADMIN] ${msg}`, 3500);
      return msg;
    };
  }

  // ============================================================
  // 🗺️ 보물 지도 조각 (적용자: Claude · v0.196)
  //  - 사냥 중 3% 확률로 "보물 지도 조각" 드롭(바닥 → F 줍기) · 황금 고블린 25% · 보물 수레 40%
  //  - 줍는 순간 보물 찾기 시작: 내 위치 반경 250m~1km 어딘가(가능하면 실제 걷는 길 위)에 보물 매장
  //  - 지도는 거리만큼 "온도"로 반응: ❄️얼음장 → 🌬️차가워 → 🌤️미지근 → 🔥따뜻해 → 🔥🔥뜨거워! → 🌋바로 여기!
  //    + 점점 뜨거워진다/식어간다 추세 · 가까울수록 빨라지는 탐지음 · 휴대폰 진동
  //  - 22m 안에서 ⛏️ 땅 파기(G 키 · 버튼) → 2.8초 파고 보물상자 등장 · 엉뚱한 곳을 파면 허탕
  //  - 보상: 골드 3,000~7,000(+멀리서 시작할수록 보너스) · 물약·마법서 · 💎45% 1개 · ✨3% · 8% 전설의 보물(골드 ×2.5)
  //  - 진행 상태는 missionState.treasureMap(서버 extra_state)에 저장 → 다른 기기에서도 이어서 찾기
  // ============================================================
  const TMAP_DROP_CHANCE = 0.003;
  const TMAP_MAX_HOLD = 5;
  const TMAP_DIG_RADIUS_M = 22;
  const TMAP_DIG_MS = 2800;
  const TMAP_IMG = "../assets/images/worldmap/treasure/";
  const TMAP_BANDS = [
    { max: 22, lv: 6, txt: "🌋 바로 여기다!! 땅을 파라!" },
    { max: 60, lv: 5, txt: "🔥🔥🔥 엄청 뜨거워!!" },
    { max: 120, lv: 4, txt: "🔥🔥 뜨거워!" },
    { max: 250, lv: 3, txt: "🔥 따뜻해" },
    { max: 450, lv: 2, txt: "🌤️ 미지근해" },
    { max: 750, lv: 1, txt: "🌬️ 차가워" },
    { max: Infinity, lv: 0, txt: "❄️ 얼음장" }
  ];
  let tmapDigging = false;
  let tmapLastDigAt = 0;
  let tmapLastPingAt = 0;
  let tmapLastTrendAt = 0;

  function ensureTreasureMapState() {
    const ms = ensureMissionState();
    if (!ms.treasureMap) ms.treasureMap = { found: 0, failedDigs: 0, abandoned: 0, best: null, claimed: {}, hunt: null };
    if (!ms.treasureMap.claimed) ms.treasureMap.claimed = {};
    return ms.treasureMap;
  }

  function getTreasureBand(d) {
    return TMAP_BANDS.find((b) => d <= b.max) || TMAP_BANDS[TMAP_BANDS.length - 1];
  }

  function getTreasureMapQuestDefs() {
    return [
      { id: "tm_1", goal: 1, title: "첫 보물 발굴", rewardTxt: "+2,000 골드 · 📜×2 · 🛡️×2", gp: 2000, exp: 500, items: { weaponScroll: 2, armorScroll: 2 } },
      { id: "tm_5", goal: 5, title: "보물 사냥꾼", rewardTxt: "+6,000 골드 · 📜×5 · 🛡️×5", gp: 6000, exp: 1500, items: { weaponScroll: 5, armorScroll: 5 } },
      { id: "tm_15", goal: 15, title: "전설의 탐험가", rewardTxt: "+15,000 골드 · 📜×8 · 🛡️×8 · ✨보호서×1", gp: 15000, exp: 4000, items: { weaponScroll: 8, armorScroll: 8, protectScroll: 1 } }
    ];
  }

  // 사냥 처치 시 지도 조각 드롭 (바닥에 떨어짐 → F 키로 줍기)
  function maybeDropTreasureMap(m, chance = TMAP_DROP_CHANCE) {
    if (!state.player?.created || m?.tpl?.isBoss) return;
    const held = Math.floor(state.player.consumables?.mapFragment || 0);
    const tm = ensureTreasureMapState();
    if (held + (tm.hunt ? 1 : 0) >= TMAP_MAX_HOLD) return;
    if (Math.random() >= chance) return;
    spawnGroundLoot(m.lat, m.lng, [{ kind: "cons", key: "mapFragment", qty: 1 }], { ttlMs: GROUND_LOOT_TTL_MS, from: m.tpl?.name || "" });
    floatText(m.lat, m.lng, "🗺️ 낡은 지도 조각이 떨어졌다!", "#fdba74");
  }

  // OSRM nearest: 보물 위치를 실제로 걸어갈 수 있는 길 위로 옮김 (실패 시 원래 좌표)
  async function snapToWalkable(lat, lng) {
    const q = `${lng.toFixed(6)},${lat.toFixed(6)}`;
    const urls = [
      `https://routing.openstreetmap.de/routed-foot/nearest/v1/foot/${q}`,
      `https://router.project-osrm.org/nearest/v1/driving/${q}`
    ];
    for (const u of urls) {
      try {
        const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const to = ctl ? setTimeout(() => ctl.abort(), 4000) : null;
        const r = await fetch(u, ctl ? { signal: ctl.signal } : undefined);
        if (to) clearTimeout(to);
        if (!r.ok) continue;
        const j = await r.json();
        const loc = j?.waypoints?.[0]?.location;
        if (Array.isArray(loc) && distMeters(lat, lng, loc[1], loc[0]) < 150) return { lat: loc[1], lng: loc[0], snapped: true };
      } catch (_) {}
    }
    return { lat, lng, snapped: false };
  }

  function startTreasureHunt(fromPickup = true) {
    const tm = ensureTreasureMapState();
    if (tm.hunt) { openTreasureMapModal(); return false; }
    const p = state.player;
    if (!p?.consumables || (p.consumables.mapFragment || 0) < 1) { notifyError("🗺️ 보물 지도 조각이 없습니다. 사냥하다 보면 가끔 떨어집니다."); return false; }
    const p0 = { lat: state.pos.lat, lng: state.pos.lng };
    let pt = null;
    for (let i = 0; i < 16 && !pt; i++) {
      const c = offsetLatLng(p0.lat, p0.lng, Math.random() * Math.PI * 2, 250 + Math.random() * 720);
      const depth = (() => { try { return getDepthAtPoint(c.lat, c.lng); } catch (_) { return "land"; } })();
      if (depth === "deep" && i < 15) continue;
      pt = c;
    }
    p.consumables.mapFragment = Math.max(0, (p.consumables.mapFragment || 0) - 1);
    const hunt = { lat: pt.lat, lng: pt.lng, startLat: p0.lat, startLng: p0.lng, startDist: Math.round(distMeters(p0.lat, p0.lng, pt.lat, pt.lng)), startedAt: Date.now(), lastDist: null, lastLv: null, digs: 0 };
    tm.hunt = hunt;
    // 걸어갈 수 있는 길 위로 위치 보정 (비동기 · 보정 전에도 바로 찾기 시작 가능)
    snapToWalkable(pt.lat, pt.lng).then((s) => {
      if (tm.hunt === hunt && s.snapped && !hunt.testPlaced) { hunt.lat = s.lat; hunt.lng = s.lng; hunt.onPath = true; saveLocal(); }
    });
    SFX.enchantOk();
    showBanner("🗺️ 낡은 보물 지도를 펼쳤다! \"반경 1km 안 어딘가\"에 보물이 묻혀 있다 — 걸어 다니며 지도의 온도를 느껴보세요!", 6500, "ok");
    addCombatLog({ category: "kill", icon: "🗺️", title: "보물 찾기 시작", detail: "반경 1km 안 어딘가 · 가까워질수록 지도가 뜨거워집니다" });
    updateTreasureMapUI(true);
    saveLocal();
    if (fromPickup) setTimeout(() => openTreasureMapModal(), 600);
    return true;
  }

  function renderTreasureMapModalBody() {
    const tm = ensureTreasureMapState();
    const body = $("tmapBody");
    const heat = $("tmapHeat");
    if (!body) return;
    const held = Math.floor(state.player?.consumables?.mapFragment || 0);
    const h = tm.hunt;
    if (!h) {
      if (heat) { heat.className = "tmap-heat"; heat.textContent = held > 0 ? "📜 지도 조각을 펼쳐보세요" : "🗺️ 지도 조각 없음"; }
      body.innerHTML = `
        <div class="info-box">보유한 <strong>보물 지도 조각 ${held}장</strong> (최대 ${TMAP_MAX_HOLD}장)<br>
        <small>사냥하다 보면 가끔 지도 조각이 떨어집니다 (황금 고블린·보물 수레는 더 자주!). 조각을 펼치면 <strong>반경 1km 안 어딘가</strong>에 보물이 묻힙니다.</small></div>
        <button class="m-btn" id="tmapStartBtn" type="button" ${held > 0 ? "" : "disabled"}>📜 지도 조각 펼치기 (보물 찾기 시작)</button>`;
      const sb = $("tmapStartBtn");
      if (sb) sb.onclick = () => { if (startTreasureHunt(false)) renderTreasureMapModalBody(); };
      return;
    }
    const d = distMeters(state.pos.lat, state.pos.lng, h.lat, h.lng);
    const band = getTreasureBand(d);
    if (heat) { heat.className = `tmap-heat lv${band.lv}`; heat.textContent = band.txt; }
    const pct = Math.max(2, Math.min(98, Math.round((1 - Math.min(d, 1000) / 1000) * 100)));
    const trend = h.trend === "hot" ? "🔺 점점 뜨거워진다!" : h.trend === "cold" ? "🔻 식어간다… 반대쪽인가?" : "🧭 걸어 다니며 온도 변화를 느껴보세요";
    body.innerHTML = `
      <div class="info-box" style="text-align:center;">
        <div style="font-weight:900;color:#fde68a;">${trend}</div>
        <div class="tmap-gauge"><i style="left:${pct}%"></i></div>
        <small style="color:#cbd5e1;">❄️ 차가움 ←────→ 뜨거움 🔥 · 힌트: 처음 지도를 편 곳에서 반경 1km 안${h.onPath ? " · 걸어갈 수 있는 길 근처" : ""}</small>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="m-btn" id="tmapDigBtn" type="button" style="flex:2;${band.lv >= 6 ? "background:linear-gradient(135deg,#dc2626,#f97316);" : ""}">⛏️ 여기 땅 파기 (G)</button>
        <button class="m-btn ghost" id="tmapGiveUpBtn" type="button" style="flex:1;">포기</button>
      </div>
      <small style="color:#94a3b8;display:block;margin-top:6px;">보유 지도 조각 ${held}장 · 판 횟수 ${h.digs || 0}번 · 엉뚱한 곳을 파면 허탕(4초 쉬기)</small>`;
    const db = $("tmapDigBtn");
    if (db) db.onclick = () => { $("tmapModal")?.classList.remove("open"); digForTreasure(); };
    const gb = $("tmapGiveUpBtn");
    if (gb) gb.onclick = () => {
      if (!window.confirm("보물 찾기를 포기할까요? 사용한 지도 조각은 돌아오지 않습니다.")) return;
      tm.hunt = null;
      tm.abandoned = (tm.abandoned || 0) + 1;
      saveLocal();
      updateTreasureMapUI(true);
      renderTreasureMapModalBody();
    };
  }

  function openTreasureMapModal() {
    renderTreasureMapModalBody();
    $("tmapModal")?.classList.add("open");
  }

  // 주기 갱신: 버튼 온도 표시 · 추세 · 탐지음 · 진동
  function updateTreasureMapUI(force = false) {
    const btn = $("tmapBtn");
    if (!btn || !state.player?.created) return;
    const tm = ensureTreasureMapState();
    const held = Math.floor(state.player.consumables?.mapFragment || 0);
    const h = tm.hunt;
    btn.classList.toggle("show", Boolean(h) || held > 0);
    const txt = btn.querySelector(".tmap-txt");
    if (!h) {
      btn.className = btn.className.replace(/\blv\d\b/g, "").trim();
      if (txt) txt.textContent = `보물지도 조각 ×${held} · 펼치기`;
      return;
    }
    const now = Date.now();
    const d = distMeters(state.pos.lat, state.pos.lng, h.lat, h.lng);
    const band = getTreasureBand(d);
    btn.className = `${btn.className.replace(/\blv\d\b/g, "").trim()} lv${band.lv}`;
    if (txt) txt.textContent = band.lv >= 6 ? "🌋 바로 여기! ⛏️ 파기" : `보물지도 · ${band.txt}`;
    // 추세: 8m 이상 움직였을 때만 판정
    if (h.lastDist == null) h.lastDist = d;
    if (Math.abs(d - h.lastDist) >= 8 && now - tmapLastTrendAt > 1500) {
      h.trend = d < h.lastDist ? "hot" : "cold";
      h.lastDist = d;
      tmapLastTrendAt = now;
    }
    // 온도 단계가 바뀌면 캐릭터 머리 위에 외침 + 진동
    if (h.lastLv !== band.lv) {
      const up = h.lastLv != null && band.lv > h.lastLv;
      if (h.lastLv != null) {
        floatText(state.pos.lat, state.pos.lng, `🗺️ ${band.txt}`, up ? "#f97316" : "#7dd3fc");
        if (up) { SFX.coin(); try { navigator.vibrate?.(band.lv >= 5 ? [80, 60, 80, 60, 160] : [60, 40, 60]); } catch (_) {} }
        if (band.lv >= 6) showBanner("🌋 지도가 불타오른다! 바로 이 근처다 — ⛏️ 땅 파기(G 키 / 🗺️ 버튼)!", 5000, "ok");
      }
      h.lastLv = band.lv;
      saveLocal();
    }
    // 탐지음: 따뜻해(3) 이상부터, 가까울수록 빠르게
    if (band.lv >= 3 && !tmapDigging) {
      const gap = band.lv >= 6 ? 380 : band.lv === 5 ? 700 : band.lv === 4 ? 1300 : 2400;
      if (now - tmapLastPingAt > gap) {
        tmapLastPingAt = now;
        try { playTone(500 + band.lv * 110, 0.06, "sine", 0.06); } catch (_) {}
      }
    }
    if (force && $("tmapModal")?.classList.contains("open")) renderTreasureMapModalBody();
  }

  function digForTreasure() {
    const tm = ensureTreasureMapState();
    const h = tm.hunt;
    if (!h) { openTreasureMapModal(); return; }
    if (tmapDigging) return;
    if (state.isDead) { notifyError("사망 중에는 땅을 팔 수 없습니다."); return; }
    const now = Date.now();
    if (now - tmapLastDigAt < 4000) { showBanner("⛏️ 숨 좀 돌리고… 잠시 후 다시 파세요.", 1800); return; }
    tmapDigging = true;
    tmapLastDigAt = now;
    h.digs = (h.digs || 0) + 1;
    const digLat = state.pos.lat, digLng = state.pos.lng;
    state.pos.targetLat = null; state.pos.targetLng = null; state.pendingTarget = null;
    const icon = L.divIcon({
      className: "",
      html: `<div class="tmap-dig digging"><img src="${TMAP_IMG}chest_mound.png" alt="" />${[0, 1, 2, 3, 4].map((i) => `<span class="tmap-dirt" style="--dx:${[-22, -10, 4, 14, 24][i]}px;animation-delay:${i * 0.12}s"></span>`).join("")}<div class="tmap-bar"><b></b></div></div>`,
      iconSize: [74, 74],
      iconAnchor: [37, 52]
    });
    const mk = L.marker([digLat, digLng], { icon, zIndexOffset: 250, interactive: false }).addTo(map);
    const el = mk.getElement()?.querySelector(".tmap-dig");
    const bar = el?.querySelector(".tmap-bar b");
    const t0 = Date.now();
    SFX.mine?.();
    const tick = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / TMAP_DIG_MS);
      if (bar) bar.style.width = `${Math.round(k * 100)}%`;
      state.pos.anim = "attack";
      state.pos.animUntil = Date.now() + 300;
      if (k >= 1) clearInterval(tick);
    }, 120);
    setTimeout(() => {
      clearInterval(tick);
      tmapDigging = false;
      const d = distMeters(digLat, digLng, h.lat, h.lng);
      if (tm.hunt !== h) { try { map.removeLayer(mk); } catch (_) {} return; }
      if (d <= TMAP_DIG_RADIUS_M) {
        onTreasureDugUp(h, mk, el);
      } else {
        tm.failedDigs = (tm.failedDigs || 0) + 1;
        if (el) { el.classList.remove("digging"); el.classList.add("done"); }
        const band = getTreasureBand(d);
        SFX.error?.();
        showBanner(`⛏️ 흙만 잔뜩… 여긴 아무것도 없다. 지도는 "${band.txt}"라고 말한다.`, 3500);
        floatText(digLat, digLng, "💨 허탕!", "#d6d3d1");
        setTimeout(() => { if (el) el.classList.add("fade"); }, 2200);
        setTimeout(() => { try { map.removeLayer(mk); } catch (_) {} }, 3100);
        saveLocal();
      }
    }, TMAP_DIG_MS);
  }

  function onTreasureDugUp(h, mk, el) {
    const tm = ensureTreasureMapState();
    tm.hunt = null;
    try { const spot = mk.getLatLng(); h = { ...h, lat: spot.lat, lng: spot.lng }; } catch (_) {} // 보상은 판 자리에 쏟아짐
    const img = el?.querySelector("img");
    if (el) { el.classList.remove("digging"); el.classList.add("done"); }
    let f = 0;
    const anim = setInterval(() => {
      if (img) img.src = `${TMAP_IMG}chest_${String(f).padStart(3, "0")}.png`;
      f += 1;
      if (f > 7) clearInterval(anim);
    }, 150);
    const legendary = Math.random() < 0.08;
    const distBonus = Math.round(Math.min(1000, h.startDist || 500) * 2);
    let gold = 3000 + Math.floor(Math.random() * 4001) + distBonus;
    if (legendary) gold = Math.round(gold * 2.5);
    const stones = Math.random() < 0.45 ? 1 : 0; // 💎 마정석은 귀하게
    const scroll = Math.random() < 0.003 ? 1 : 0; // ✨ 보호 주문서는 초희귀: 0.3% (v0.288 1/10 조정)
    setTimeout(() => {
      creditGp(gold, "myworld_treasure_map", legendary ? "전설의 보물 발굴" : "보물 지도 발굴");
      const drops = [
        { kind: "cons", key: "hpPotion", qty: 5 + Math.floor(Math.random() * 6) },
        { kind: "cons", key: "weaponScroll", qty: 1 + (Math.random() < 0.4 ? 1 : 0) },
        { kind: "cons", key: "armorScroll", qty: 1 + (Math.random() < 0.4 ? 1 : 0) }
      ];
      if (stones) drops.push({ kind: "cons", key: "magicStone", qty: stones });
      if (scroll) drops.push({ kind: "cons", key: "protectScroll", qty: 1 });
      spawnGroundLoot(h.lat, h.lng, drops, { ttlMs: GROUND_LOOT_TTL_MS, from: "보물상자" });
      tm.found = (tm.found || 0) + 1;
      tm.best = Math.max(tm.best || 0, gold);
      updateMissionBadge();
      SFX.enchantOk();
      spawnBurst(h.lat, h.lng, "#facc15", 170);
      try { navigator.vibrate?.([120, 80, 220]); } catch (_) {}
      launchEnchantFireworks(legendary ? `👑 전설의 보물 발견!!! +${gold.toLocaleString()} 골드 👑` : `🗺️ 보물상자 발굴! +${gold.toLocaleString()} 골드 💰`);
      floatText(h.lat, h.lng, `💰+${gold.toLocaleString()}${stones ? " 💎+1" : ""}`, "#fde047");
      showBanner(`🗺️ ${legendary ? "👑 전설의 보물!! " : ""}보물상자 발굴 성공! +${gold.toLocaleString()} 골드 (멀리서 찾아온 보너스 +${distBonus.toLocaleString()}) · 물약·마법서${stones ? "·💎마정석" : ""}${scroll ? "·✨보호 주문서" : ""}이 바닥에 — F 키로 주우세요! (🎯 미션 > 🗺️ 보물찾기)`, 7000, "ok");
      addCombatLog({ category: "kill", icon: "🗺️", title: legendary ? "전설의 보물 발굴!" : "보물상자 발굴!", detail: `+${gold.toLocaleString()} 골드${stones ? " · 💎+1" : ""}`, lat: h.lat, lng: h.lng });
      updateTreasureMapUI(true);
      updateHUD();
      saveLocal();
    }, 900);
    setTimeout(() => { if (el) el.classList.add("fade"); }, 7000);
    setTimeout(() => { try { map.removeLayer(mk); } catch (_) {} }, 8000);
  }

  function renderTreasureMapQuestTab(body) {
    const tm = ensureTreasureMapState();
    const defs = getTreasureMapQuestDefs();
    const held = Math.floor(state.player?.consumables?.mapFragment || 0);
    body.innerHTML = `
      <div class="info-box" style="border-color:#d97706;background:linear-gradient(135deg,rgba(217,119,6,0.18),rgba(68,40,12,0.25));">
        <img src="${TMAP_IMG}map_fragment.webp" alt="" style="float:right;width:64px;height:64px;margin:-4px 0 0 8px;" />
        <strong style="color:#fdba74;">🗺️ 보물 지도 조각</strong><br>
        <span style="color:#ffedd5;">사냥하다 보면 가끔 <strong>낡은 지도 조각</strong>이 떨어집니다. 주우면 <strong>반경 1km 안 어딘가</strong>에 보물이 묻힙니다.
        걸어 다니면 지도가 <strong>❄️차가워 → 🔥뜨거워!</strong> 하고 반응하고, 바로 그 자리에서 <strong>⛏️ 땅을 파면(G 키)</strong> 보물상자가 나옵니다. 도보 원정과 함께 즐기세요!</span>
        <div style="clear:both;"></div>
      </div>
      <div class="info-box" style="text-align:center;">
        🗺️ 발굴한 보물 <strong style="color:#fdba74;">${tm.found || 0}</strong>개 · 허탕 ${tm.failedDigs || 0}번 · 보유 조각 ${held}장${tm.best ? ` · 최고 대박 ${Number(tm.best).toLocaleString()} 골드` : ""}
        ${tm.hunt ? `<div style="margin-top:6px;"><button class="m-mini" id="tmapOpenFromQuest" type="button">🔥 지금 찾는 중 — 지도 펼치기</button></div>` : ""}
      </div>
      ${defs.map((q) => {
        const done = (tm.found || 0) >= q.goal;
        const claimed = Boolean(tm.claimed[q.id]);
        const pct = Math.min(100, Math.round(((tm.found || 0) / q.goal) * 100));
        return `
          <div class="gear-row" style="${done && !claimed ? "border-color:#d97706;background:rgba(217,119,6,0.14);" : ""}">
            <div style="flex:1;min-width:0;">
              <strong>🗺️ ${q.title} (${Math.min(tm.found || 0, q.goal)}/${q.goal})</strong><br>
              <small style="color:#fdba74;">보상: ${q.rewardTxt}</small>
              <div style="height:4px;background:rgba(255,255,255,0.1);border-radius:4px;margin-top:4px;"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#d97706,#92400e);border-radius:4px;"></div></div>
            </div>
            <button class="m-mini ${claimed ? "eq" : ""}" data-claim-tm="${q.id}" ${(!done || claimed) ? "disabled" : ""}>${claimed ? "완료" : done ? "🎁 수령" : `${pct}%`}</button>
          </div>`;
      }).join("")}
    `;
    const ob = $("tmapOpenFromQuest");
    if (ob) ob.onclick = () => { $("missionModal")?.classList.remove("open"); openTreasureMapModal(); };
    body.querySelectorAll("[data-claim-tm]").forEach((btn) => {
      btn.onclick = () => {
        const q = defs.find((x) => x.id === btn.dataset.claimTm);
        if (!q || (tm.found || 0) < q.goal || tm.claimed[q.id]) return;
        tm.claimed[q.id] = true;
        grantMissionReward(q.gp, q.exp, q.items, q.title);
        openMissionModal("treasure");
      };
    });
  }

  if ($("tmapBtn")) $("tmapBtn").onclick = () => {
    const tm = ensureTreasureMapState();
    if (tm.hunt && getTreasureBand(distMeters(state.pos.lat, state.pos.lng, tm.hunt.lat, tm.hunt.lng)).lv >= 6) { digForTreasure(); return; }
    openTreasureMapModal();
  };
  if ($("tmapCloseBtn")) $("tmapCloseBtn").onclick = () => {
    $("tmapModal")?.classList.remove("open");
    if (ensureTreasureMapState().hunt && !state.tmapCloseHintShown) {
      state.tmapCloseHintShown = true;
      showBanner("🗺️ 지도는 화면 오른쪽 아래 [🗺️ 보물지도] 버튼(또는 M 키 · 🎯 미션 > 🗺️ 보물찾기)으로 언제든 다시 펼칠 수 있어요!", 5000, "ok");
    }
  };
  window.addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) return;
    if (e.key === "m" || e.key === "M" || e.key === "ㅡ" || e.code === "KeyM") {
      const tmS = ensureTreasureMapState();
      if (!tmS.hunt && !(state.player?.consumables?.mapFragment > 0)) return;
      e.preventDefault();
      if ($("tmapModal")?.classList.contains("open")) $("tmapModal").classList.remove("open");
      else openTreasureMapModal();
      return;
    }
    if (e.key === "g" || e.key === "G" || e.key === "ㅎ" || e.code === "KeyG") {
      if (!ensureTreasureMapState().hunt) return;
      e.preventDefault();
      digForTreasure();
    }
  });
  setInterval(() => { try { updateTreasureMapUI(); } catch (_) {} }, 1000);
  if (typeof window !== "undefined") {
    window.__giveTreasureMap = (testDistM = 0) => {
      if (!(state.isAdmin || location.hostname === "127.0.0.1" || location.hostname === "localhost")) return "⛔ 관리자 계정만";
      if (!state.player.consumables) state.player.consumables = {};
      state.player.consumables.mapFragment = (state.player.consumables.mapFragment || 0) + 1;
      updateTreasureMapUI(true);
      const ok = startTreasureHunt(true);
      // 관리자 테스트: __giveTreasureMap(40) → 보물을 40m 앞에 묻음
      const h = ensureTreasureMapState().hunt;
      if (ok && h && Number(testDistM) > 0) {
        const p = offsetLatLng(state.pos.lat, state.pos.lng, Math.random() * Math.PI * 2, Number(testDistM));
        h.lat = p.lat; h.lng = p.lng; h.startDist = Math.round(Number(testDistM)); h.testPlaced = true;
      }
      return ok ? `보물 찾기 시작${h?.testPlaced ? ` (테스트: ${testDistM}m 앞)` : ""}` : "이미 찾는 중 (지도 열림)";
    };
  }

  // ============================================================
  // 🛡️ 영지 위기 이벤트 (적용자: Claude · v0.205) — "자는 동안에도 일하는 영지"에 긴장감
  //  공통: 마지막 접속 시각(missionState.crisis.lastActiveAt)으로 "얼마나 자리를 비웠나"를 계산
  //  🦥 돈나무 도둑(나무늘보 도적단)
  //   - 비운 시간 6시간마다 1번(최대 4번) 습격 → 그 영지 칸의 내 경비병·타워 수로 방어 판정(대신 싸움)
  //     실패하면 그 돈나무 가치 -6%(누적 최대 -40%) · 결과는 접속 시 "자리 비운 동안 영지 소식"으로 보고
  //   - 3시간 이상 비우고 접속하면 실제 도적 3마리가 돈나무 옆에서 나무를 캐는 중 → 10분 안에 처치!
  //     못 막으면 1분마다 그 나무 가치 -2% · 주변 내 타워·경비병도 함께 공격 · 처치 보상 골드
  //  🪨 금광 붕괴 경보
  //   - 8시간 이상 비우면 금광 1곳이 붕괴 → 광부 갇힘(그 금광 채굴·납품 중지) + 바위 골렘 3마리
  //   - 골렘을 모두 부수면 광부 구출 + 그날 채굴량(하루치) 보너스 · 24시간 지나면 광부가 겨우 탈출(보너스 없음)
  //  ☣️ 역병 쥐떼
  //   - 4×4 영지 구역 단위로 6시간마다 25% 확률 발생(시드 고정 → 같은 구역 영주 모두 같은 역병을 봄)
  //   - 역병 구역에 내 영지가 있으면 수입 -30% · 그 구역에 들어가면 쥐떼가 몰려옴
  //   - 쥐 40마리 처치 시 내 구역 정화 · 근처(300m)에 다른 영주가 함께 있으면 1명당 처치 효율 +50%(협동)
  //   - 남의 구역 쥐를 잡아줘도 마리당 골드 보상
  //  상태: missionState.crisis (서버 extra_state에 저장)
  // ============================================================
  const CRISIS_IMG = "../assets/images/worldmap/crisis/";
  const Q3D = "../assets/images/worldmap/monsters/q3d/";
  const crisisAnims = { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } };
  const CRISIS_TPL = {
    thief: { tier: 1, name: "🦥 나무늘보 도적", size: 50, path: `${Q3D}sloth_thief/`, pad: 3, start: 0, anims: crisisAnims, exp: 260, gold: 0, gp: 0, def: 0 },
    golem: { tier: 2, name: "🪨 바위 골렘", size: 60, path: `${Q3D}rock_golem/`, pad: 3, start: 0, anims: crisisAnims, exp: 420, gold: 0, gp: 0, def: 0 },
    rat: { tier: 1, name: "☣️ 역병 쥐", size: 36, path: `${Q3D}plague_rat/`, pad: 3, start: 0, anims: crisisAnims, exp: 60, gold: 0, gp: 0, def: 0 }
  };
  const THIEF_RAID_MS = 10 * 60 * 1000;
  const COLLAPSE_LIFE_MS = 24 * 60 * 60 * 1000;
  const PLAGUE_SLOT_MS = 6 * 60 * 60 * 1000;
  const PLAGUE_GOAL = 24; // v0.226: 쥐 웨이브가 줄어든 만큼 정화 목표 40 → 24
  const PLAGUE_REGION_ZOOM = TILE_ZOOM - 2;
  let crisisBooted = false;

  function ensureCrisisState() {
    const ms = ensureMissionState();
    if (!ms.crisis) ms.crisis = { lastActiveAt: 0, treeLoss: {}, thiefRaid: null, collapse: null, plague: {}, stats: { thiefWins: 0, thiefLosses: 0, raidsCleared: 0, miners: 0, rats: 0, plagues: 0 }, claimed: {}, report: [] };
    const c = ms.crisis;
    c.treeLoss = c.treeLoss || {}; c.plague = c.plague || {}; c.claimed = c.claimed || {}; c.report = c.report || [];
    c.stats = Object.assign({ thiefWins: 0, thiefLosses: 0, raidsCleared: 0, miners: 0, rats: 0, plagues: 0 }, c.stats || {});
    return c;
  }
  const structKey = (s) => String(s?.dbId || s?.id || "");
  function myStructs(type) { return state.structures.filter((s) => s.type === type && s.ownerId === state.userId && !s.isAiDefense); }
  function myDefenseNear(lat, lng, radiusM, tileKey = null) {
    return state.structures.filter((s) => s.ownerId === state.userId && !s.isWreck && !s.isAiDefense
      && (s.type === "ARCHER" || s.type === "CANNON" || isAllyCombatUnit(s.type))
      && (tileKey ? s.tileKey === tileKey : distMeters(lat, lng, s.lat, s.lng) <= radiusM));
  }
  function crisisAtkStats() {
    const d = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    return { atk: d.atk, maxHp: d.maxHp, def: d.def };
  }

  // 시설에 위기 상태 반영 (돈나무 가치 하락 % · 붕괴 금광)
  function applyCrisisToStructures() {
    const c = ensureCrisisState();
    const liveKeys = new Set();
    state.structures.forEach((s) => {
      if (s.ownerId !== state.userId) return;
      const k = structKey(s);
      if (s.type === "TREE") {
        liveKeys.add(k);
        const pct = Math.min(40, Number(c.treeLoss[k] || 0));
        if ((s.thiefLossPct || 0) !== pct) { s.thiefLossPct = pct; if (structMarkers.has(s.id)) renderSingleStructure(s); }
      } else if (s.type === "MINE") {
        const col = Boolean(c.collapse && !c.collapse.done && c.collapse.mineKey === k);
        if (Boolean(s.collapsed) !== col) { s.collapsed = col; if (structMarkers.has(s.id)) renderSingleStructure(s); }
      }
    });
    // 수확(삭제)된 나무 기록 정리
    if (state.structures.length) Object.keys(c.treeLoss).forEach((k) => { if (!liveKeys.has(k)) delete c.treeLoss[k]; });
  }

  function addTreeLoss(tree, pct) {
    const c = ensureCrisisState();
    const k = structKey(tree);
    c.treeLoss[k] = Math.min(40, Number(c.treeLoss[k] || 0) + pct);
    applyCrisisToStructures();
    return c.treeLoss[k];
  }

  function spawnCrisisMonster(kind, lat, lng, extra = {}) {
    const st = crisisAtkStats();
    const base = CRISIS_TPL[kind];
    const hpMul = kind === "golem" ? 9 : kind === "thief" ? 5 : 1.4;
    const hp = Math.max(kind === "rat" ? 600 : 3000, Math.round(st.atk * hpMul));
    const atk = Math.round(st.def * 0.3 + st.maxHp * (kind === "golem" ? 0.07 : kind === "thief" ? 0.035 : 0.025));
    const tpl = { ...base, hp, atk };
    const t = Date.now();
    const m = {
      id: `cr_${kind}_${t}_${Math.random().toString(36).slice(2, 6)}`,
      tileKey: latLngToTile(lat, lng, TILE_ZOOM).key, tplKey: `crisis_${kind}`, tpl, crisisKind: kind,
      lat, lng, homeLat: lat, homeLng: lng, speedMult: 1, hp, maxHp: hp, anim: kind === "thief" ? "attack" : "idle", animUntil: 0, frozenUntil: 0, lastAtkAt: 0,
      aggro: false, siegeAggro: false, dead: false, lastTowerHitAt: t, ...extra
    };
    state.monsters.push(m);
    createMonsterMarker(m);
    return m;
  }

  // 이벤트 몬스터 공통 AI: 집(나무·금광·플레이어 주변)에서 너무 멀리 가지 않고, 가까운 플레이어를 공격
  function tickCrisisMonster(m, mk, now) {
    const c = ensureCrisisState();
    const d = distMeters(m.lat, m.lng, state.pos.lat, state.pos.lng);
    const cfg = m.crisisKind === "rat" ? { aggro: 45, leash: 70, kmh: 15, cd: 1100 }
      : m.crisisKind === "golem" ? { aggro: 30, leash: 40, kmh: 8, cd: 1900 }
        : { aggro: 8, leash: 12, kmh: 6, cd: 1500 };
    // 도적: 시간 초과 시 나무를 들고 도주
    if (m.crisisKind === "thief") {
      const raid = c.thiefRaid;
      if (!raid || raid.id !== m.raidId) { removeCrisisMonster(m, true); return; }
      const plate = mk?.getElement()?.querySelector(".wm-name-plate");
      const remain = raid.until - now;
      if (plate) {
        const txt = `🦥 도적 · 🪓 ${Math.max(0, Math.ceil(remain / 60000))}분`;
        if (plate.textContent !== txt) plate.textContent = txt;
        plate.classList.toggle("hurry", remain < 120000);
      }
    }
    if (now >= m.frozenUntil && !state.isDead) {
      const dHome = distMeters(m.lat, m.lng, m.homeLat, m.homeLng);
      // 🏟️ 플레이어가 경기장(안전지대) 안에 있으면 이벤트 몬스터도 쫓아오지 않음 (역병 쥐는 경기장 밖에서 대기)
      const inStadium = isInStadiumZone(state.pos.lat, state.pos.lng, 0);
      if (inStadium && m.crisisKind === "rat") { m.homeLat = m.lat; m.homeLng = m.lng; }
      const chase = !inStadium && d <= cfg.aggro && distMeters(m.homeLat, m.homeLng, state.pos.lat, state.pos.lng) <= cfg.leash;
      const tLat = chase ? state.pos.lat : m.homeLat;
      const tLng = chase ? state.pos.lng : m.homeLng;
      const gap = chase ? d : dHome;
      if (chase && d <= MELEE_RANGE_M + 1) {
        if (now - m.lastAtkAt >= cfg.cd) {
          m.lastAtkAt = now; m.anim = "attack"; m.animUntil = now + 450;
          spawnSlashArc(state.pos.lat, state.pos.lng);
          hurtPlayer(m.tpl.atk, m.tpl.name, { category: "hit", lat: m.lat, lng: m.lng });
        }
      } else if (gap > 1.2) {
        const step = ((cfg.kmh * 1000) / 3600) * 0.09;
        const k = Math.min(1, step / gap);
        m.flip = tLng < m.lng;
        m.lat += (tLat - m.lat) * k; m.lng += (tLng - m.lng) * k;
        if (mk) mk.setLatLng([m.lat, m.lng]);
        if (now > m.animUntil) m.anim = "walk";
      } else if (now > m.animUntil) {
        m.anim = m.crisisKind === "thief" ? "attack" : "idle"; // 도적은 제자리에서 계속 나무를 캠
        if (m.crisisKind === "thief") m.animUntil = now + 500;
      }
    }
    // 주변 내 타워·경비병이 함께 공격 (2.5초마다)
    if (now - (m.lastTowerHitAt || 0) >= 2500) {
      m.lastTowerHitAt = now;
      const defs = myDefenseNear(m.lat, m.lng, 75);
      if (defs.length) {
        const dmg = Math.round(m.maxHp * 0.04 * Math.min(4, defs.length));
        m.hp -= dmg;
        m.anim = "hit"; m.animUntil = now + 250;
        try { fxDamageNumber(m.lat, m.lng, dmg, { crit: false }); fxImpact(m.lat, m.lng, "#93c5fd", false); } catch (_) {}
        if (Math.random() < 0.3) floatText(m.lat, m.lng, `🏹 우리 수비대 지원 사격! (${defs.length})`, "#93c5fd");
        if (m.hp <= 0) { killMonster(m); return; }
      }
    }
    if (mk) updateMonsterMarkerInPlace(m, mk);
  }

  function removeCrisisMonster(m, poof = false) {
    m.dead = true;
    state.monsters = state.monsters.filter((x) => x.id !== m.id);
    const mk = monsterMarkers.get(m.id);
    monsterMarkers.delete(m.id);
    if (mk) {
      if (poof) { const el = mk.getElement(); if (el) el.classList.add("gold-goblin-poof"); setTimeout(() => { try { map.removeLayer(mk); } catch (_) {} }, 520); }
      else { try { map.removeLayer(mk); } catch (_) {} }
    }
    if (state.pendingTarget?.id === m.id) state.pendingTarget = null;
  }

  // ---------- 🦥 돈나무 도둑 ----------
  function startThiefRaid(reasonTxt = "") {
    const c = ensureCrisisState();
    const trees = myStructs("TREE");
    if (!trees.length || (c.thiefRaid && Date.now() < c.thiefRaid.until)) return false;
    const tree = trees.sort((a, b) => getTreeHarvestValueGp(b, state.globalTreeCount, state.globalTreePoolPerTree || 0).harvestGp - getTreeHarvestValueGp(a, state.globalTreeCount, state.globalTreePoolPerTree || 0).harvestGp)[Math.floor(Math.random() * Math.min(3, trees.length))];
    const now = Date.now();
    const raid = { id: `raid_${now}`, treeKey: structKey(tree), lat: tree.lat, lng: tree.lng, startedAt: now, until: now + THIEF_RAID_MS, lastTickAt: now, lostPct: 0 };
    c.thiefRaid = raid;
    spawnThieves(raid);
    SFX.alarm?.();
    showBanner(`🦥🪓 ${reasonTxt}나무늘보 도적단이 내 돈나무를 캐 가려고 합니다! 10분 안에 막지 못하면 나무 가치가 계속 떨어져요! (🛡️ 버튼 → 위치 보기)`, 7000);
    addCombatLog({ category: "hit", icon: "🦥", title: "돈나무 도둑 출현!", detail: "10분 안에 도적 3마리를 처치하세요", lat: raid.lat, lng: raid.lng, isDanger: true });
    try { navigator.vibrate?.([200, 100, 200]); } catch (_) {}
    saveLocal();
    return true;
  }

  function spawnThieves(raid) {
    if (state.monsters.some((m) => m.crisisKind === "thief" && !m.dead && m.raidId === raid.id)) return;
    const n = raid.remaining ?? 3;
    for (let i = 0; i < n; i++) {
      const p = offsetLatLng(raid.lat, raid.lng, (i / n) * Math.PI * 2 + Math.random(), 5 + Math.random() * 3);
      spawnCrisisMonster("thief", p.lat, p.lng, { raidId: raid.id, homeLat: p.lat, homeLng: p.lng });
    }
  }

  function tickThiefRaid(now) {
    const c = ensureCrisisState();
    const raid = c.thiefRaid;
    if (!raid) return;
    const tree = state.structures.find((s) => s.type === "TREE" && structKey(s) === raid.treeKey);
    if (!tree) { c.thiefRaid = null; state.monsters.filter((m) => m.crisisKind === "thief").forEach((m) => removeCrisisMonster(m, true)); return; }
    if (state.structures.length && !state.monsters.some((m) => m.crisisKind === "thief" && !m.dead)) spawnThieves(raid);
    // 1분마다 가치 하락
    if (now - raid.lastTickAt >= 60000 && now < raid.until + 1000) {
      raid.lastTickAt = now;
      const tot = addTreeLoss(tree, 2);
      raid.lostPct += 2;
      floatText(tree.lat, tree.lng, `🪓 나무를 캐는 중… 가치 -2% (누적 -${tot}%)`, "#fca5a5");
      saveLocal();
    }
    if (now >= raid.until) {
      c.thiefRaid = null;
      c.stats.thiefLosses += 1;
      state.monsters.filter((m) => m.crisisKind === "thief").forEach((m) => removeCrisisMonster(m, true));
      const tot = addTreeLoss(tree, 4);
      showBanner(`💨 나무늘보 도적단이 돈나무 뿌리를 캐서 달아났습니다… 그 나무 가치 누적 -${tot}%. 경비병·타워를 돈나무 근처에 두면 대신 막아줍니다!`, 6500);
      addCombatLog({ category: "hit", icon: "🦥", title: "돈나무 도둑에게 당함", detail: `나무 가치 누적 -${tot}%`, lat: tree.lat, lng: tree.lng, isDanger: true });
      saveLocal();
    }
  }

  function onThiefKilled(m) {
    const c = ensureCrisisState();
    const raid = c.thiefRaid;
    if (!raid || raid.id !== m.raidId) return;
    const left = state.monsters.filter((x) => x.crisisKind === "thief" && !x.dead && x.raidId === raid.id).length;
    raid.remaining = left;
    if (left > 0) { floatText(m.lat, m.lng, `🦥 도적 처치! 남은 도적 ${left}`, "#fde047"); return; }
    c.thiefRaid = null;
    c.stats.raidsCleared += 1;
    const gold = 900 + Math.floor(Math.random() * 900) + Math.round((Date.now() < raid.until ? (raid.until - Date.now()) / 1000 : 0)); // 빨리 막을수록 보너스
    creditGp(gold, "myworld_crisis_thief", "나무늘보 도적단 격퇴");
    spawnGroundLoot(m.lat, m.lng, [{ kind: "cons", key: "hpPotion", qty: 3 }, ...(Math.random() < 0.15 ? [{ kind: "cons", key: "mapFragment", qty: 1 }] : [])], { from: "도적단 보따리" });
    SFX.enchantOk();
    launchEnchantFireworks(`🛡️ 나무늘보 도적단 격퇴! 돈나무를 지켰다! +${gold.toLocaleString()} 골드`);
    showBanner(`🛡️ 도적단 격퇴! 돈나무를 지켜냈습니다 +${gold.toLocaleString()} 골드 (빨리 막을수록 보너스) · 도적 보따리가 바닥에!`, 6000, "ok");
    addCombatLog({ category: "kill", icon: "🛡️", title: "돈나무 도둑 격퇴", detail: `+${gold.toLocaleString()} 골드`, lat: m.lat, lng: m.lng });
    updateMissionBadge();
    saveLocal();
  }

  // ---------- 🪨 금광 붕괴 ----------
  function startMineCollapse(reasonTxt = "") {
    const c = ensureCrisisState();
    if (c.collapse && !c.collapse.done) return false;
    const mines = myStructs("MINE").filter((s) => calcMineRates(s).remRes > 0);
    if (!mines.length) return false;
    const mine = mines[Math.floor(Math.random() * mines.length)];
    const now = Date.now();
    c.collapse = { id: `col_${now}`, mineKey: structKey(mine), lat: mine.lat, lng: mine.lng, startedAt: now, until: now + COLLAPSE_LIFE_MS, golemsLeft: 3, done: false };
    applyCrisisToStructures();
    spawnGolems(c.collapse);
    SFX.alarm?.();
    showBanner(`🪨⚠️ ${reasonTxt}금광 갱도가 무너져 광부가 갇혔습니다! 바위 골렘을 부수고 광부를 구하면 하루치 채굴량 보너스! (그동안 이 금광은 채굴 중지)`, 7500);
    addCombatLog({ category: "hit", icon: "🪨", title: "금광 붕괴 경보!", detail: "바위 골렘 3마리를 처치해 광부를 구하세요", lat: mine.lat, lng: mine.lng, isDanger: true });
    try { navigator.vibrate?.([300, 120, 300]); } catch (_) {}
    saveLocal();
    return true;
  }

  function spawnGolems(col) {
    if (state.monsters.some((m) => m.crisisKind === "golem" && !m.dead && m.collapseId === col.id)) return;
    for (let i = 0; i < (col.golemsLeft || 3); i++) {
      const p = offsetLatLng(col.lat, col.lng, (i / 3) * Math.PI * 2 + 0.4, 9 + Math.random() * 4);
      spawnCrisisMonster("golem", p.lat, p.lng, { collapseId: col.id });
    }
  }

  function tickMineCollapse(now) {
    const c = ensureCrisisState();
    const col = c.collapse;
    if (!col || col.done) return;
    const mine = state.structures.find((s) => s.type === "MINE" && structKey(s) === col.mineKey);
    if (state.structures.length && !mine) { col.done = true; applyCrisisToStructures(); return; }
    if (now >= col.until) {
      col.done = true;
      state.monsters.filter((m) => m.crisisKind === "golem").forEach((m) => removeCrisisMonster(m, true));
      applyCrisisToStructures();
      showBanner("⛏️ 갇혔던 광부가 하루 만에 겨우 빠져나왔습니다… (구출 보너스 없음) 다음엔 직접 가서 구해주세요!", 5500);
      saveLocal();
      return;
    }
    // 금광 근처(250m)에 가면 골렘 등장
    if (mine && distMeters(state.pos.lat, state.pos.lng, col.lat, col.lng) < 250) spawnGolems(col);
  }

  function onGolemKilled(m) {
    const c = ensureCrisisState();
    const col = c.collapse;
    if (!col || col.done || col.id !== m.collapseId) return;
    col.golemsLeft = state.monsters.filter((x) => x.crisisKind === "golem" && !x.dead && x.collapseId === col.id).length;
    if (col.golemsLeft > 0) { floatText(m.lat, m.lng, `🪨 바위 골렘 처치! 남은 골렘 ${col.golemsLeft}`, "#fde047"); saveLocal(); return; }
    col.done = true;
    c.stats.miners += 1;
    const mine = state.structures.find((s) => s.type === "MINE" && structKey(s) === col.mineKey);
    const mr = mine ? calcMineRates({ ...mine, collapsed: false }) : null;
    const bonus = Math.round(Math.max(800, Math.min(25000, (mr?.totalDailyGp || 800) * 1.0)));
    creditGp(bonus, "myworld_crisis_mine", "갇힌 광부 구출 보너스");
    applyCrisisToStructures();
    SFX.enchantOk();
    launchEnchantFireworks(`⛏️ 광부 구출 성공! 오늘 채굴량 보너스 +${bonus.toLocaleString()} 골드`);
    showBanner(`⛏️ 광부를 구했습니다! 고마움의 표시로 오늘 채굴량 보너스 +${bonus.toLocaleString()} 골드 · 금광 채굴 재개!`, 6500, "ok");
    addCombatLog({ category: "kill", icon: "⛏️", title: "광부 구출", detail: `+${bonus.toLocaleString()} 골드`, lat: col.lat, lng: col.lng });
    updateMissionBadge();
    saveLocal();
  }

  // ---------- ☣️ 역병 쥐떼 ----------
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function plagueRegionKey(lat, lng) { return latLngToTile(lat, lng, PLAGUE_REGION_ZOOM).key; }
  function plagueSlot(now = Date.now()) { return Math.floor(now / PLAGUE_SLOT_MS); }
  function isPlagueRegion(regionKey, slot = plagueSlot()) {
    if (state.__forcePlague === regionKey && slot === plagueSlot()) return true; // 관리자 테스트
    return (hashStr(`${regionKey}|${slot}|plague`) % 100) < 10; // v0.226: 25% → 10% (너무 자주 출몰)
  }
  function plagueId(regionKey, slot = plagueSlot()) { return `${regionKey}@${slot}`; }
  function plagueKills(regionKey) { return Number(ensureCrisisState().plague[plagueId(regionKey)] || 0); }
  function myPlagueRegions() {
    const set = new Set();
    Object.values(state.territories).forEach((t) => {
      if (t.ownerId !== state.userId) return;
      const b = t.bounds || null;
      const lat = t.castleLat ?? b?.centerLat; const lng = t.castleLng ?? b?.centerLng;
      if (lat == null || lng == null) return;
      const rk = plagueRegionKey(lat, lng);
      if (isPlagueRegion(rk) && plagueKills(rk) < PLAGUE_GOAL) set.add(rk);
    });
    return [...set];
  }
  function plagueIncomeMult() { return myPlagueRegions().length ? 0.7 : 1; }
  function nearbyAlliesForPlague() {
    const now = Date.now();
    return (state.otherPlayers || []).filter((op) => op.last_lat != null && distMeters(state.pos.lat, state.pos.lng, op.last_lat, op.last_lng) <= 300
      && (!op.updated_at || now - new Date(op.updated_at).getTime() < 3 * 60 * 1000)).length;
  }

  function tickPlague(now) {
    const c = ensureCrisisState();
    // 오래된 슬롯 기록 정리
    const cur = plagueSlot(now);
    Object.keys(c.plague).forEach((k) => { if (Number(k.split("@")[1]) < cur - 1) delete c.plague[k]; });
    const rk = plagueRegionKey(state.pos.lat, state.pos.lng);
    const active = isPlagueRegion(rk) && plagueKills(rk) < PLAGUE_GOAL;
    const rats = state.monsters.filter((m) => m.crisisKind === "rat" && !m.dead);
    if (!active) {
      rats.filter((m) => m.plagueId !== plagueId(rk)).forEach((m) => removeCrisisMonster(m, true));
      return;
    }
    if (state.isDead) return;
    if (isInStadiumZone(state.pos.lat, state.pos.lng, 0)) return; // 🏟️ 경기장 안전지대에서는 쥐떼가 몰려오지 않음
    // v0.226: 쥐떼는 "습격 웨이브"로 — 구역에 들어오고 20초 뒤 첫 웨이브, 이후 2분마다 4마리 (1.5초 간격으로 몰려옴)
    //   (이전: 4초마다 1마리씩 최대 7마리 끝없이 → 너무 잦음) · 이번 웨이브를 다 처리해야 다음 웨이브
    if (c.ratRegion !== plagueId(rk)) { c.ratRegion = plagueId(rk); c.ratWaveAt = now + 20000; c.ratQueue = 0; }
    if (!c.ratQueue && rats.length === 0 && now >= (c.ratWaveAt || 0)) { c.ratQueue = 4; c.ratWaveAt = now + 120000; }
    if (c.ratQueue > 0 && now - (c.lastRatSpawnAt || 0) > 1500) {
      c.lastRatSpawnAt = now;
      c.ratQueue -= 1;
      const p = offsetLatLng(state.pos.lat, state.pos.lng, Math.random() * Math.PI * 2, 28 + Math.random() * 14);
      spawnCrisisMonster("rat", p.lat, p.lng, { plagueId: plagueId(rk), homeLat: state.pos.lat, homeLng: state.pos.lng });
    }
    // 쥐의 집(배회 중심)을 플레이어 근처로 갱신 → 따라오지만, 150m 넘게 떨어지면 흩어짐
    rats.forEach((m) => {
      if (distMeters(m.lat, m.lng, state.pos.lat, state.pos.lng) > 150) { removeCrisisMonster(m, true); return; }
      m.homeLat = state.pos.lat; m.homeLng = state.pos.lng;
    });
  }

  function onRatKilled(m) {
    const c = ensureCrisisState();
    const [rk, slot] = String(m.plagueId || "").split("@");
    if (!rk || Number(slot) !== plagueSlot()) return;
    const allies = nearbyAlliesForPlague();
    const add = 1 + allies * 0.5;
    const id = plagueId(rk);
    const before = Number(c.plague[id] || 0);
    c.plague[id] = Math.min(PLAGUE_GOAL, before + add);
    c.stats.rats += 1;
    const mine = myPlagueRegions().includes(rk) || Object.values(state.territories).some((t) => t.ownerId === state.userId && t.castleLat != null && plagueRegionKey(t.castleLat, t.castleLng) === rk);
    const g = mine ? 15 : 40; // 남의 구역 쥐를 잡아주면 더 많이 받음 (협동 유도)
    creditGp(g, "myworld_crisis_rat", "역병 쥐 처치");
    floatText(m.lat, m.lng, `☣️ ${Math.floor(c.plague[id])}/${PLAGUE_GOAL}${allies ? ` · 협동 ×${add}` : ""} +${g}골드`, "#86efac");
    if (before < PLAGUE_GOAL && c.plague[id] >= PLAGUE_GOAL) {
      c.stats.plagues += 1;
      const bonus = 2500;
      creditGp(bonus, "myworld_crisis_plague", "역병 구역 정화");
      state.monsters.filter((x) => x.crisisKind === "rat").forEach((x) => removeCrisisMonster(x, true));
      SFX.enchantOk();
      launchEnchantFireworks(`☣️ 역병 구역 정화 완료! +${bonus.toLocaleString()} 골드`);
      showBanner(`🧹 이 구역의 역병 쥐떼를 몰아냈습니다! +${bonus.toLocaleString()} 골드${mine ? " · 내 영지 수입 정상화" : " · 이웃 영주들이 고마워합니다"}`, 6500, "ok");
      addCombatLog({ category: "kill", icon: "🧹", title: "역병 구역 정화", detail: `+${bonus.toLocaleString()} 골드${allies ? ` · 협동 영주 ${allies}명` : ""}` });
      updateMissionBadge();
    }
    saveLocal();
  }

  function onCrisisMonsterKilled(m) {
    if (m.crisisKind === "thief") onThiefKilled(m);
    else if (m.crisisKind === "golem") onGolemKilled(m);
    else if (m.crisisKind === "rat") onRatKilled(m);
  }

  // ---------- 자리 비운 동안 (오프라인 정산) ----------
  function resolveOfflineCrisis(offMs) {
    const c = ensureCrisisState();
    const report = [];
    const offH = offMs / 3600000;
    // 도적 습격: 6시간마다 1번, 최대 4번 → 경비병·타워가 대신 싸움
    const raids = Math.min(4, Math.floor(offH / 6));
    const trees = myStructs("TREE");
    for (let i = 0; i < raids && trees.length; i++) {
      const tree = trees[Math.floor(Math.random() * trees.length)];
      const defs = myDefenseNear(tree.lat, tree.lng, 0, tree.tileKey).length;
      const win = Math.random() < Math.min(0.9, 0.2 + defs * 0.18);
      if (win) { c.stats.thiefWins += 1; report.push(defs ? `🛡️ 도적 습격 #${i + 1}: 경비병·타워 ${defs}기가 나무늘보 도적단을 물리쳤습니다!` : `🍀 도적 습격 #${i + 1}: 도적단이 길을 잃고 헛걸음했습니다. (다음엔 운이 없을지도… 경비병·타워를 두세요)`); }
      else { c.stats.thiefLosses += 1; const tot = addTreeLoss(tree, 6); report.push(`🦥 도적 습격 #${i + 1}: ${defs ? `수비대 ${defs}기가 버텼지만` : "지키는 수비대가 없어"} 돈나무 한 그루 가치 -6% (누적 -${tot}%)`); }
    }
    if (offH >= 3 && trees.length && startThiefRaid("자리를 비운 사이 ")) report.push("🪓 지금도 도적단이 돈나무를 캐는 중! 10분 안에 가서 막으세요.");
    if (offH >= 8 && startMineCollapse("자리를 비운 사이 ")) report.push("🪨 금광 갱도 붕괴! 광부가 갇혀 채굴이 멈췄습니다. 바위 골렘을 부수고 구출하세요.");
    const pr = myPlagueRegions();
    if (pr.length) report.push(`☣️ 내 영지 구역 ${pr.length}곳에 역병 쥐떼가 퍼졌습니다. 영지 수입 -30% (쥐 ${PLAGUE_GOAL}마리 처치로 정화 · 이웃 영주와 함께하면 더 빨라요)`);
    if (report.length) {
      c.report = [{ at: Date.now(), offH: Math.round(offH * 10) / 10, lines: report }, ...(c.report || [])].slice(0, 5);
      setTimeout(() => openCrisisModal(true), 2500);
    }
    saveLocal();
  }

  // ---------- UI ----------
  function getActiveCrises() {
    const c = ensureCrisisState();
    const out = [];
    const now = Date.now();
    if (c.thiefRaid && now < c.thiefRaid.until) out.push({ kind: "thief", icon: "🦥", txt: `돈나무 도둑 · ${Math.ceil((c.thiefRaid.until - now) / 60000)}분 남음`, lat: c.thiefRaid.lat, lng: c.thiefRaid.lng });
    if (c.collapse && !c.collapse.done) out.push({ kind: "collapse", icon: "🪨", txt: `금광 붕괴 · 광부 갇힘 · 골렘 ${c.collapse.golemsLeft ?? 3}`, lat: c.collapse.lat, lng: c.collapse.lng });
    myPlagueRegions().forEach((rk) => out.push({ kind: "plague", icon: "☣️", txt: `역병 쥐떼 · 정화 ${Math.floor(plagueKills(rk))}/${PLAGUE_GOAL} · 수입 -30%`, rk }));
    const here = plagueRegionKey(state.pos.lat, state.pos.lng);
    if (isPlagueRegion(here) && plagueKills(here) < PLAGUE_GOAL && !out.some((x) => x.rk === here)) out.push({ kind: "plague", icon: "☣️", txt: `이웃 구역 역병 · 정화 ${Math.floor(plagueKills(here))}/${PLAGUE_GOAL} (도와주면 마리당 40골드)`, rk: here });
    return out;
  }

  function updateCrisisUI() {
    const btn = $("crisisBtn");
    if (!btn || !state.player?.created) return;
    const list = getActiveCrises();
    btn.classList.toggle("show", list.length > 0);
    const t = btn.querySelector(".crisis-txt");
    if (t) t.textContent = list.length ? `영지 위기 ${list.map((x) => x.icon).join("")}` : "";
    const inc = $("incomeRateVal");
    if (inc && plagueIncomeMult() < 1 && !inc.textContent.includes("☣️")) inc.textContent += " · ☣️역병 -30%";
  }

  function openCrisisModal(withReport = false) {
    const c = ensureCrisisState();
    const body = $("crisisBody");
    if (!body) return;
    const list = getActiveCrises();
    const rep = withReport && c.report?.[0] && Date.now() - c.report[0].at < 120000 ? c.report[0] : null;
    body.innerHTML = `
      ${rep ? `<div class="info-box" style="border-color:#f59e0b;background:rgba(120,53,15,0.35);"><strong style="color:#fdba74;">🌙 자리 비운 ${rep.offH}시간 동안의 영지 소식</strong><br>${rep.lines.map((l) => `<div style="margin-top:4px;">${l}</div>`).join("")}</div>` : ""}
      ${list.length ? list.map((x, i) => `
        <div class="gear-row">
          <div style="flex:1;min-width:0;"><strong>${x.icon} ${x.txt}</strong></div>
          ${x.lat != null ? `<button class="m-mini" data-crisis-go="${i}" type="button">📍 위치 보기</button>` : ""}
        </div>`).join("") : `<div class="info-box" style="text-align:center;">🕊️ 지금은 영지가 평화롭습니다.</div>`}
      <div class="info-box" style="font-size:12px;color:#cbd5e1;">
        🦥 <strong>돈나무 도둑</strong>: 오래 비우면 도적단이 돈나무를 캐 갑니다. 돈나무 근처에 <strong>경비병·타워</strong>를 두면 자리를 비워도 대신 싸워요.<br>
        🪨 <strong>금광 붕괴</strong>: 8시간 넘게 비우면 갱도가 무너집니다. 골렘을 부수고 광부를 구하면 하루치 채굴 보너스!<br>
        ☣️ <strong>역병 쥐떼</strong>: 구역 전체에 퍼지는 재해. 근처 영주와 함께 잡으면 1명당 처치 효율 +50%, 남의 구역을 도와도 보상!
      </div>
      <div class="info-box" style="text-align:center;font-size:12px;">🛡️ 격퇴 ${c.stats.raidsCleared + c.stats.thiefWins} · 당함 ${c.stats.thiefLosses} · ⛏️ 구출 ${c.stats.miners} · ☣️ 쥐 ${c.stats.rats}마리 · 정화 ${c.stats.plagues}회</div>`;
    body.querySelectorAll("[data-crisis-go]").forEach((b) => {
      b.onclick = () => {
        const x = list[Number(b.dataset.crisisGo)];
        $("crisisModal")?.classList.remove("open");
        try { map.setView([x.lat, x.lng], Math.max(map.getZoom(), 17)); } catch (_) {}
      };
    });
    $("crisisModal")?.classList.add("open");
  }

  function crisisTick() {
    if (!state.player?.created || dupSessionBlocked) return;
    const c = ensureCrisisState();
    const now = Date.now();
    if (!crisisBooted) {
      // 접속 직후: 서버 시설 목록이 들어올 시간을 준 뒤 오프라인 정산
      if (!state.structures.length && now - (state.crisisBootWaitStart || (state.crisisBootWaitStart = now)) < 15000) return;
      crisisBooted = true;
      const last = Number(c.lastActiveAt || 0);
      c.lastActiveAt = now;
      if (last > 0 && now - last >= 3 * 3600000) resolveOfflineCrisis(now - last);
      if (c.thiefRaid && now < c.thiefRaid.until) spawnThieves(c.thiefRaid);
    }
    if (now - (c.lastActiveAt || 0) > 60000 && !document.hidden) c.lastActiveAt = now;
    applyCrisisToStructures();
    tickThiefRaid(now);
    tickMineCollapse(now);
    tickPlague(now);
    updateCrisisUI();
  }
  setInterval(() => { try { crisisTick(); } catch (e) { console.warn("crisisTick", e); } }, 2000);

  // 🏟️ 경기장 · 🪩 콜로세움 나이트클럽 주변 안전지대 (v0.260): 몬스터 스폰·진입·공격·경비병/타워 피격 완전 차단!
  var relayApi = null; // var: 다른 함수가 초기화 전에 불러도 오류가 나지 않도록
  function stadiumZoneHit(lat, lng, marginM) {
    const STADIUM_HALF_X = 215, STADIUM_HALF_Y = 140;
    const list = relayApi?.getStadiums?.() || [];
    for (const st of list) {
      if (Math.abs(st.lat - lat) > 0.005 || Math.abs(st.lng - lng) > 0.005) continue;
      const kx = 111320 * Math.cos((st.lat * Math.PI) / 180);
      const dx = (lng - st.lng) * kx, dy = (lat - st.lat) * 111320;
      const ax = STADIUM_HALF_X + marginM, ay = STADIUM_HALF_Y + marginM;
      const e = (dx / ax) ** 2 + (dy / ay) ** 2;
      if (e <= 1) return { st, dx, dy, ax, ay, e, kx };
    }
    const CLUB_HALF_X = 188, CLUB_HALF_Y = 108;
    const structs = state?.structures || [];
    for (const nc of structs) {
      if (!nc || nc.type !== "NIGHTCLUB" || !Number.isFinite(nc.lat) || !Number.isFinite(nc.lng)) continue;
      if (Math.abs(nc.lat - lat) > 0.005 || Math.abs(nc.lng - lng) > 0.005) continue;
      const kx = 111320 * Math.cos((nc.lat * Math.PI) / 180);
      const dx = (lng - nc.lng) * kx, dy = (lat - nc.lat) * 111320;
      const ax = CLUB_HALF_X + marginM, ay = CLUB_HALF_Y + marginM;
      const e = (dx / ax) ** 2 + (dy / ay) ** 2;
      if (e <= 1) return { st: nc, dx, dy, ax, ay, e, kx };
    }
    return null;
  }
  function getNightclubAt(lat, lng, marginM = 8) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const CLUB_HALF_X = 185 + marginM, CLUB_HALF_Y = 104 + marginM;
    const structs = state?.structures || [];
    for (const nc of structs) {
      if (!nc || nc.type !== "NIGHTCLUB" || !Number.isFinite(nc.lat) || !Number.isFinite(nc.lng)) continue;
      if (Math.abs(nc.lat - lat) > 0.004 || Math.abs(nc.lng - lng) > 0.004) continue;
      const kx = 111320 * Math.cos((nc.lat * Math.PI) / 180);
      const dx = (lng - nc.lng) * kx, dy = (lat - nc.lat) * 111320;
      if ((dx / CLUB_HALF_X) ** 2 + (dy / CLUB_HALF_Y) ** 2 <= 1) return nc;
    }
    return null;
  }
  function isInNightclubZone(lat, lng, marginM = 8) { return Boolean(getNightclubAt(lat, lng, marginM)); }
  function dismountInNightclubIfNeeded(silent = false) {
    const p = state?.player;
    if (!p || (!p.mounted && !p.dragonMounted)) return false;
    if (!isInNightclubZone(state.pos?.lat, state.pos?.lng, 8)) return false;
    p.mounted = false;
    p.dragonMounted = false;
    state.horseDistAccM = 0;
    state.dragonDistAccM = 0;
    lastPlayerVisualMode = null;
    if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
    updateHUD();
    saveLocal();
    syncProfileToSupabase().then(() => syncLiveMultiplayerPresence(true)).catch(() => {});
    if (!silent) showBanner("🪩 나이트클럽 안에서는 말·드래곤 탑승이 금지되어 자동 하차했습니다!", 3500);
    return true;
  }
  function isInStadiumZone(lat, lng, marginM = 20) { return Boolean(stadiumZoneHit(lat, lng, marginM + 20)); }
  function pushOutsideStadiumZone(lat, lng, extraM = 10) {
    const h = stadiumZoneHit(lat, lng, 40 + extraM);
    if (!h) return { lat, lng, pushed: false };
    let dx = h.dx, dy = h.dy;
    if (Math.abs(dx) + Math.abs(dy) < 1) { dx = 0; dy = -1; }
    const e = (dx / h.ax) ** 2 + (dy / h.ay) ** 2;
    const k = 1 / Math.sqrt(Math.max(e, 1e-9)); // 타원 경계까지 늘리는 배율
    return { lat: h.st.lat + (dy * k * 1.02) / 111320, lng: h.st.lng + (dx * k * 1.02) / h.kx, pushed: true };
  }

  // 🪩 콜로세움 나이트클럽 내부 댄스플로어 경계 + BAR·무대·스피커 충돌 회피 보정 (v0.283)
  function clampToNightclubDanceFloor(club, lat, lng) {
    if (!club) return { lat, lng };
    const dLat = 104 / 111320;
    const kx = Math.max(1000, 111320 * Math.cos((club.lat * Math.PI) / 180));
    const dLng = 185 / kx;
    const fLat = club.lat - dLat * 0.14;
    const fLng = club.lng;
    const toGeo = (ux, uy) => [club.lat + (0.5 - uy) * 2 * dLat, club.lng + (ux - 0.5) * 2 * dLng];

    // 1) 좌측 BAR·발키리 바텐더, 우상단 DJ 무대, 좌·우 대형 스피커 겹침 차단 구역
    const obstacles = [
      { pt: toGeo(0.39, 0.45), rx: 28, ry: 20 }, // BAR 카운터 & 바텐더
      { pt: toGeo(0.61, 0.36), rx: 34, ry: 22 }, // 우상단 DJ 무대 & DJ 부스
      { pt: toGeo(0.51, 0.31), rx: 18, ry: 15 }, // 좌측 대형 스피커
      { pt: toGeo(0.69, 0.47), rx: 18, ry: 15 }  // 우측 대형 스피커
    ];
    let outLat = lat, outLng = lng;
    for (let pass = 0; pass < 2; pass++) {
      for (const ob of obstacles) {
        let odx = (outLng - ob.pt[1]) * kx;
        let ody = (outLat - ob.pt[0]) * 111320;
        const oe = (odx / ob.rx) ** 2 + (ody / ob.ry) ** 2;
        if (oe < 1) {
          if (Math.abs(odx) + Math.abs(ody) < 0.5) {
            odx = (fLng - ob.pt[1]) * kx;
            ody = (fLat - ob.pt[0]) * 111320;
          }
          const scale = 1.04 / Math.sqrt(Math.max((odx / ob.rx) ** 2 + (ody / ob.ry) ** 2, 1e-6));
          outLat = ob.pt[0] + (ody * scale) / 111320;
          outLng = ob.pt[1] + (odx * scale) / kx;
        }
      }
      // 2) 콜로세움 중앙 다이아몬드 댄스플로어 실제 내부 경계(±50m × ±21m) 정밀 클램핑 — 계단·관중석·외벽 완전 차단! (v0.286)
      const dx = (outLng - fLng) * kx;
      const dy = (outLat - fLat) * 111320;
      const RX = 50, RY = 21;
      const e = (dx / RX) ** 2 + (dy / RY) ** 2;
      if (e > 1) {
        const k = 0.95 / Math.sqrt(e);
        outLat = fLat + (dy * k) / 111320;
        outLng = fLng + (dx * k) / kx;
      }
    }
    return { lat: outLat, lng: outLng };
  }

  // 🪩 콜로세움 나이트클럽 내부 사냥용 파티 몬스터 (해골 병사 · 홉고블린 무사 · 광부 · 고블린 · 자동 무한 리스폰! v0.283)
  const CLUB_MONSTER_POOL = [
    { key: "skeleton",     label: "🪩 클럽 해골 병사" },
    { key: "hobgoblin",    label: "🪩 클럽 홉고블린 무사" },
    { key: "zombie_miner", label: "🪩 클럽 광부" },
    { key: "goblin",       label: "🪩 클럽 고블린" }
  ];
  const CLUB_MONSTER_MAX = 6;
  let lastClubMonsterCheckAt = 0;
  let lastClubCarriageSlot = Math.floor(Date.now() / (30 * 60 * 1000));

  function spawnClubGoldenCarriage(club) {
    if (!club || !state.player?.created || state.isDead) return false;
    if (state.monsters.some((x) => x.isClubCarriage && !x.dead)) return false;
    const dLat = 104 / 111320;
    const kx = Math.max(1000, 111320 * Math.cos((club.lat * Math.PI) / 180));
    const fLat = club.lat - dLat * 0.14;
    const fLng = club.lng;
    const startPt = clampToNightclubDanceFloor(club, fLat, fLng - 44 / kx);
    const endPt = clampToNightclubDanceFloor(club, fLat, fLng + 44 / kx);
    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const hp = Math.max(45000, Math.round(derived.atk * 45));
    const tpl = { ...TREASURE_CART_TPL, name: "🪩 클럽 황금 보물마차", hp, gold: 5, gp: 20, exp: 350 };
    const t = Date.now();
    const m = {
      id: `club_tc_${t}_${Math.random().toString(36).slice(2, 6)}`,
      tileKey: club.tileKey,
      clubTileKey: club.tileKey,
      isClubMonster: true,
      isClubCarriage: true,
      treasureCart: true,
      tplKey: "treasure_cart",
      tpl,
      lat: startPt.lat,
      lng: startPt.lng,
      homeLat: startPt.lat,
      homeLng: startPt.lng,
      paradeEndLat: endPt.lat,
      paradeEndLng: endPt.lng,
      speedMult: 0.72,
      hp,
      maxHp: hp,
      lastHp: hp,
      anim: "walk",
      animUntil: 0,
      frozenUntil: 0,
      lastAtkAt: 0,
      aggro: false,
      siegeAggro: false,
      dead: false,
      expiresAt: t + 32000,
      lastSpillAt: 0,
      spilled: 0
    };
    state.monsters.push(m);
    createMonsterMarker(m);
    SFX.alarm?.();
    spawnBurst(startPt.lat, startPt.lng, "#facc15", 110);
    showBanner("🪩🛒 [30분 클럽 특별 이벤트] 황금 보물마차가 콜로세움 무대를 가로지릅니다! 공격할 때마다 금화가 쏟아집니다!", 6500, "ok");
    return true;
  }
  if (typeof window !== "undefined") {
    window.__spawnClubCarriage = () => {
      if (!state.isAdmin) return "⛔ 관리자 전용";
      const c = getNightclubAt(state.pos.lat, state.pos.lng, 25);
      if (!c) return "클럽 안에서 실행하세요";
      return spawnClubGoldenCarriage(c) ? "클럽 황금마차 등장!" : "이미 마차가 지나가는 중";
    };
  }

  function clearNightclubMonsters() {
    const toRemove = state.monsters.filter((m) => m.isClubMonster);
    if (!toRemove.length) return;
    toRemove.forEach((m) => {
      const mk = monsterMarkers.get(m.id);
      if (mk) { try { map.removeLayer(mk); } catch (_) {} monsterMarkers.delete(m.id); }
    });
    state.monsters = state.monsters.filter((m) => !m.isClubMonster);
  }

  function ensureNightclubMonsters(club) {
    if (!club || !state.player?.created) return;
    if (!nightclubApi?.isEntered?.(club.tileKey)) return;
    const alive = state.monsters.filter((m) => m.isClubMonster && !m.dead && m.clubTileKey === club.tileKey);
    const need = CLUB_MONSTER_MAX - alive.length;
    if (need <= 0) return;

    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const dLat = 104 / 111320;
    const kx = Math.max(1000, 111320 * Math.cos((club.lat * Math.PI) / 180));
    const fLat = club.lat - dLat * 0.14;
    const fLng = club.lng;

    for (let i = 0; i < need; i++) {
      const pick = CLUB_MONSTER_POOL[(alive.length + i + Math.floor(Math.random() * CLUB_MONSTER_POOL.length)) % CLUB_MONSTER_POOL.length];
      const baseTpl = MONSTER_TEMPLATES[pick.key] || MONSTER_TEMPLATES.skeleton || MONSTER_TEMPLATES.goblin;
      if (!baseTpl) continue;
      const clubHp = Math.max(12000, Math.round(Math.max(derived.atk * 7.5, derived.maxHp * 1.15)));
      const clubAtk = Math.max(180, Math.min(1200, Math.round(derived.maxHp * 0.048)));
      const tpl = {
        ...baseTpl,
        name: pick.label,
        hp: clubHp,
        atk: clubAtk,
        def: 120,
        gold: 5,
        gp: 5,
        exp: 220,
        isBoss: false
      };
      // 중앙 다이아몬드 댄스플로어 내부에 무작위 배치 후 BAR·무대·스피커 회피 보정
      const ang = Math.random() * Math.PI * 2;
      const rad = 6 + Math.random() * 26;
      const rawLat = fLat + (Math.sin(ang) * rad * 0.42) / 111320;
      const rawLng = fLng + (Math.cos(ang) * rad) / kx;
      const pt = clampToNightclubDanceFloor(club, rawLat, rawLng);
      const m = {
        id: `cm_${club.tileKey}_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        tileKey: club.tileKey,
        clubTileKey: club.tileKey,
        isClubMonster: true,
        tplKey: pick.key,
        tpl,
        lat: pt.lat,
        lng: pt.lng,
        homeLat: pt.lat,
        homeLng: pt.lng,
        speedMult: 0.78 + Math.random() * 0.18,
        hp: clubHp,
        maxHp: clubHp,
        anim: "idle",
        animUntil: 0,
        frozenUntil: 0,
        lastAtkAt: 0,
        aggro: false,
        siegeAggro: false,
        dead: false
      };
      state.monsters.push(m);
      createMonsterMarker(m);
    }
  }

  // 🪩 콜로세움 나이트클럽 (nightclub.js · v0.261 · 게임 화면 직접 연출)
  let nightclubApi = null;
  try {
    nightclubApi = initColosseumNightclub({
      state,
      map,
      L,
      getSupabase: () => supabase,
      showBanner,
      notifyError,
      SFX,
      updateHUD,
      saveLocal,
      queueGpDelta,
      syncProfileToSupabase,
      launchEnchantFireworks,
      spawnBurst,
      spawnSlashArc,
      floatText,
      attackLiveGuest: (userId) => {
        const op = (state.otherPlayers || []).find((x) => x.user_id === userId);
        if (!op) return notifyError("상대 유저가 현재 무대 화면에 없습니다. 잠시 후 다시 시도하거나 지도에서 직접 클릭하세요!");
        onOtherPlayerClick(op);
      },
      movePlayerToClubFloor: (lat, lng) => {
        state.pos.lat = lat;
        state.pos.lng = lng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        dismountInNightclubIfNeeded(true);
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([lat, lng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        syncLiveMultiplayerPresence?.(true);
        const enteredClub = getNightclubAt(lat, lng, 20);
        if (enteredClub) setTimeout(() => ensureNightclubMonsters(enteredClub), 300);
        try { map.setView([lat, lng], Math.max(map.getZoom(), 17), { animate: true }); } catch (_) {}
      },
      exitPlayerFromClub: (club) => {
        if (!club) return;
        clearNightclubMonsters();
        const outLat = Number(club.lat) - (104 / 111320) * 1.32;
        const outLng = Number(club.lng);
        state.pos.lat = outLat;
        state.pos.lng = outLng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([outLat, outLng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        syncLiveMultiplayerPresence?.(true);
        spawnBurst(outLat, outLng, "#38bdf8", 85);
      },
      isPlayerInsideAnyClub: () => isInNightclubZone(state.pos.lat, state.pos.lng, 20),
      warpPlayerToCapital: (msg = "🌙 나이트클럽 영업이 종료되어 내 영지 수도로 자동 워프되었습니다!") => {
        clearNightclubMonsters();
        const safePt = findSafeRevivePoint();
        state.pos.lat = safePt.lat;
        state.pos.lng = safePt.lng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([safePt.lat, safePt.lng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        ensureSurroundingTerritories(safePt.lat, safePt.lng);
        syncLiveMultiplayerPresence?.(true, true);
        try { map.setView([safePt.lat, safePt.lng], Math.max(map.getZoom(), 16), { animate: true }); } catch (_) {}
        showBanner(msg, 5500);
      },
      warpToGlobalClub: (club, toCenter = false) => {
        if (!club || !Number.isFinite(Number(club.lat)) || !Number.isFinite(Number(club.lng))) return;
        const cLat = Number(club.lat);
        const cLng = Number(club.lng);
        const dstLat = toCenter ? (cLat - (104 / 111320) * 0.14) : (cLat - (104 / 111320) * 0.92);
        state.pos.lat = dstLat;
        state.pos.lng = cLng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        // 아직 로컬 구조물에 로드되지 않은 원거리 클럽이면 즉시 경기장 사이즈 콜로세움 오버레이 생성
        const exists = (state.structures || []).some((s) => s.type === "NIGHTCLUB" && s.tileKey === club.tile_key);
        if (!exists) {
          const remoteClub = {
            id: `nc_remote_${club.id}`,
            tileKey: club.tile_key,
            ownerId: club.owner_id,
            type: "NIGHTCLUB",
            lat: cLat,
            lng: cLng,
            fromDbRemote: true
          };
          state.structures.push(remoteClub);
          renderSingleStructure(remoteClub);
        }
        dismountInNightclubIfNeeded(true);
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([dstLat, cLng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        ensureSurroundingTerritories(cLat, cLng);
        syncLiveMultiplayerPresence?.(true);
        try { map.setView([cLat, cLng], 17, { animate: true }); } catch (_) {}
        spawnBurst(dstLat, cLng, "#e879f9", 120);
        showBanner(toCenter ? `🪩 [${club.name || "콜로세움 나이트클럽"}] 무대 가운데로 입장 워프했습니다!` : `🪩 [${club.name || "콜로세움 나이트클럽"}] 앞으로 글로벌 워프했습니다!`, 4500, "ok");
      },
      refreshLighting: () => weatherFx?.refresh?.()
    });
  } catch (e) { console.warn("nightclub init failed", e); }

  // 🐟⛵ 물가 생동감: 근처 강·호수·바다에 물고기 점프·지나가는 배 (ambient-water.js · v0.330 · 적용자: Claude)
  try {
    initAmbientWater({
      map, L, state,
      getCachedWaterPaths, latLngToTile, tileZoom: TILE_ZOOM, distMeters,
      getDepthAtPoint: (lat, lng) => getDepthAtPoint(lat, lng),
      getTerrainType: (k) => state.territories[k]?.terrainType || getCachedOrDefaultTerrain(k),
      boatImgRoot: "../assets/images/worldmap/boat/"
    });
  } catch (e) { console.warn("ambient water init failed", e); }

  // 👑 왕의 진상품 수레 레이드 (royal-convoy.js · v0.305 · 1일 1회 협동 습격)
  var royalConvoyApi = null;
  try {
    royalConvoyApi = initRoyalConvoy({
      state,
      map,
      L,
      getSupabase: () => supabase,
      showBanner,
      notifyError,
      SFX,
      playTone,
      playNoiseBurst,
      updateHUD,
      saveLocal,
      syncProfileToSupabase,
      launchEnchantFireworks,
      spawnBurst,
      spawnSlashArc,
      floatText,
      shakeMap,
      distMeters,
      offsetLatLng,
      fetchRoadRoute,
      getGuardFrameUrl,
      getAnimTick: () => animTick,
      calcStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      gainExp: (amt) => gainExp(state.player, amt),
      hurtPlayer,
      spawnGroundLoot: (lat, lng, entries, opts) => spawnGroundLoot(lat, lng, entries, { ttlMs: TREASURE_CART_COIN_TTL_MS, ...(opts || {}) }),
      addMonster: (m) => { state.monsters.push(m); createMonsterMarker(m); },
      removeMonster: (m) => {
        m.dead = true;
        if (state.pendingTarget?.kind === "monster" && state.pendingTarget?.id === m.id) state.pendingTarget = null;
        const mk = monsterMarkers.get(m.id);
        monsterMarkers.delete(m.id);
        state.monsters = state.monsters.filter((x) => x.id !== m.id);
        if (mk) { try { map.removeLayer(mk); } catch (_) {} }
      },
      knockPlayer: (fromLat, fromLng, meters) => {
        if (state.isDead) return;
        const kx = 111320 * Math.cos((state.pos.lat * Math.PI) / 180);
        let ex = (state.pos.lng - fromLng) * kx, ny = (state.pos.lat - fromLat) * 111320;
        const n = Math.hypot(ex, ny) || 1;
        state.pos.lat += ((ny / n) * meters) / 111320;
        state.pos.lng += ((ex / n) * meters) / kx;
        playerMarker?.setLatLng?.([state.pos.lat, state.pos.lng]);
      },
      warpTo: (lat, lng, lookAt) => {
        state.pos.lat = lat;
        state.pos.lng = lng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([lat, lng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        ensureSurroundingTerritories(lat, lng);
        syncLiveMultiplayerPresence?.(true);
        SFX.conquer();
        spawnBurst(lat, lng, "#facc15", 110);
        try { map.setView([lookAt?.lat ?? lat, lookAt?.lng ?? lng], 19, { animate: true }); } catch (_) {}
      },
      refreshPlayerIcon: () => { if (playerMarker) playerMarker.setIcon(buildPlayerIcon()); }
    });
  } catch (e) { console.warn("royal convoy init failed", e); }

  // ❄️ Frozen Abyss (프리즌 어비스) 독립 실내 던전 모드 (mode: "tower_interior" · v0.368 필드 완전 동기화)
  // 🏴‍☠️ 제주도 ↔ 대마도 사이 해골 보물섬 랜드마크 (v0.509)
  try { initTreasureIsle({ map, L, showBanner, distMeters, state }); } catch (e) { console.warn("[treasure-isle] init failed:", e); }
  // 🏛️ 리스본 코메르시우 거래소 광장 (v0.552)
  var tradePlazaApi = null;
  try { tradePlazaApi = initTradePlaza({ map, L, openMarketModal: (tab) => openMarketModal(tab), showBanner }); } catch (e) { console.warn("[trade-plaza] init failed:", e); }
  // 📢 업데이트 공지 (v0.516): 접속 후 1회 (공지 ID별 localStorage)
  const UPDATE_NOTICE_ID = "mw_notice_20261215_goldcap";
  function showUpdateNoticeOnce() {
    try { if (localStorage.getItem(UPDATE_NOTICE_ID) === "1") return; } catch (_) {}
    if (!state.player?.created) return;
    const gn = window.__mwGlobalNotify;
    if (!gn?.openStepGuideModal) return;
    try { localStorage.setItem(UPDATE_NOTICE_ID, "1"); } catch (_) {}
    gn.openStepGuideModal({
      steps: [
        { title: "📢 업데이트 공지 · 골드 획득 상한 상향", html: `<div style="line-height:1.7;font-size:13.5px;">
          <b style="color:#fde047;">하루 골드 획득 상한이 크게 올랐습니다!</b><br/>
          • 하루 최대 획득 골드: <b>50,000 → 1억(100,000,000)</b><br/>
          • 한 번에 저장되는 골드: <b>5,000 → 1,000만</b><br/>
          <span style="color:#94a3b8;font-size:12px;">그동안 무역·진상품 수레 등 큰 보상이 다시 접속하면 줄어들던 문제가 해결되었습니다. (하루 기준: 태국/베트남 시간 자정)</span></div>` },
        { title: "🆕 새 콘텐츠", html: `<div style="line-height:1.7;font-size:13.5px;">
          • 🏴‍☠️ <b>해골섬 · 망자의 보물섬</b> — 제주도와 대마도 사이 (이벤트 메뉴 → 보물섬 워프)<br/>
          • 🏴‍☠️ <b>해적놀이터</b> — 해골 아래 검은 동굴 입장 · 환전상에게 칩 구매(1칩=10,000골드) · 3D 룰렛·바카라·해골 보드게임·해적 당구장<br/>
          • ⛵ <b>범선 외형 진화</b> — Lv.5 · 10 · 15 마다 새 3D 범선<br/>
          • 🐋 <b>새 대왕고래</b> · ❄️ <b>프리즌 어비스 난이도 상향(권장 Lv.40+) · 피격 경고·사망 원인 분석</b></div>`, confirmLabel: "확인" }
      ]
    });
  }
  setTimeout(showUpdateNoticeOnce, 6000);
  setTimeout(showUpdateNoticeOnce, 20000); // 캐릭터 로딩이 늦은 경우 재시도
  // 🏝️ 마이 아일랜드 · 해상 개인 영지 (v0.524)
  function warpToPoint(lat, lng, label) {
    if (!state.player?.created) { showBanner("캐릭터 생성 후 워프할 수 있습니다."); return; }
    if (state.isDead || Number(state.player?.hp || 0) <= 0) { notifyError("사망 상태에서는 워프할 수 없습니다. 먼저 부활하세요!"); return; }
    if (frozenAbyssApi?.isActive?.() || dragonLairApi?.isActive?.()) { notifyError("던전 안에서는 워프할 수 없습니다. 먼저 던전에서 나오세요!"); return; }
    try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
    state.player.sailing = false;
    state.pos.lat = lat; state.pos.lng = lng;
    state.pos.depth = "land"; state.pos.depthLat = lat; state.pos.depthLng = lng;
    state.pos.targetLat = null; state.pos.targetLng = null;
    state.pendingTarget = null;
    ensurePlayerMarker();
    playerMarker?.setLatLng?.([lat, lng]);
    if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
    ensureSurroundingTerritories(lat, lng);
    try { map.setView([lat + 0.0006, lng], 17, { animate: true }); } catch (_) {}
    try { SFX?.warp?.(); } catch (_) {}
    saveLocal?.();
    showBanner(`🏝️ [${label}] 해변에 상륙했습니다! (범선은 원래 자리에 정박 · ⛵ 내 범선 타기로 다시 승선)`, 5200, "ok");
  }
  var myIslandApi = null;
  try {
    myIslandApi = initMyIsland({
      state, map, L, showBanner, notifyError, SFX, distMeters, spawnBurst,
      getSupabase: () => supabase,
      isSailing: () => Boolean(oceanVoyageApi?.isSailing?.()),
      getDepthAtPoint: (lat, lng) => getDepthAtPoint(lat, lng),
      // v0.526: 원양(해안선 데이터 없음) 판정용
      hasWaterDataAt: (lat, lng) => getCachedWaterPaths(latLngToTile(lat, lng, TILE_ZOOM).key).length > 0,
      isPointOnWater: (lat, lng) => map3dCtrl?.isPointOnWater?.(lat, lng),
      treasureIsleCenter: () => ({ lat: TREASURE_ISLE.lat, lng: TREASURE_ISLE.lng }),
      warpTo: (lat, lng, label) => warpToPoint(lat, lng, label),
      flushGpDeltaToDb: (force) => flushGpDeltaToDb(force),
      onGoldSynced: (gold) => {
        state.gpBalance = gold; state.gpJournal = []; state.pendingGpDelta = 0;
        try { saveGpJournalToStorage(); } catch (_) {}
        updateHUD?.(); saveLocal?.();
      },
      syncStonesFirst: () => syncEarnedMagicStonesToCloud(),
      onStonesSynced: (bal) => {
        if (!Number.isFinite(bal) || !state.player) return;
        if (!state.player.consumables) state.player.consumables = {};
        state.player.consumables.magicStone = bal; state.cloudMagicStone = bal;
        updateHUD?.(); saveLocal?.();
      },
      getCargoSpace: () => {
        const os = ensureOceanState(state.player);
        const cap = Number(getShipPartBonuses(os)?.cargoCap || 30);
        const used = (os.cargo || []).reduce((s, c) => s + (Number(c.qty) || 0), 0);
        return Math.max(0, cap - used);
      },
      addCargo: (goodId, qty, origin) => {
        const os = ensureOceanState(state.player);
        if (!Array.isArray(os.cargo)) os.cargo = [];
        const ex = os.cargo.find((c) => c.goodId === goodId && c.originName === origin.name);
        if (ex) ex.qty += qty;
        else os.cargo.push({ goodId, qty, buyPrice: 0, originLat: origin.lat, originLng: origin.lng, originName: origin.name });
        try { oceanVoyageApi?.updateOceanHudBar?.(); } catch (_) {}
        saveLocal?.(); syncProfileToSupabase?.();
      },
      setPlayerHidden: (hidden) => {
        if (!state.player) return;
        state.player.islandHidden = Boolean(hidden);
        ensurePlayerMarker();
        try { playerMarker?.setOpacity?.(hidden ? 0 : 1); } catch (_) {}
        saveLocal?.(); syncProfileToSupabase?.();
      },
      stopAuto: () => { try { if (autoPlayApi?.isOn?.()) autoPlayApi.setOn(false); } catch (_) {} },
      afterRewards: () => { updateHUD?.(); saveLocal?.(); syncProfileToSupabase?.(); }
    });
    const miBtn = $("openMyIslandBtn");
    if (miBtn) {
      miBtn.addEventListener("click", () => {
        document.querySelectorAll(".tool-tray.open").forEach((t) => t.classList.remove("open"));
        document.querySelectorAll(".tool-group-btn.group-open").forEach((b) => b.classList.remove("group-open"));
        myIslandApi?.openPanel();
      });
    }
  } catch (e) { console.warn("[my-island] init failed:", e); }
  // 🏝️ 섬 정보 로드 후 섬 주변 바다에 남아 있던 AI 성 정리 (v0.528)
  setTimeout(() => { try { purgeAllSeaAiTerritories(); } catch (_) {} }, 6000);
  // 🏴‍☠️ 해골섬 해적놀이터 (v0.515 · v0.540 이름 변경): 해골 아래 동굴 입구 클릭 → 환전상(골드↔칩) · 3D 룰렛 (칩·결과·지급은 서버 결정)
  //   v0.521: 입구 문지기 애꾸눈 바르톨로 클릭 → 💎마정석 50개 통행료 후 입장
  try {
    initPirateCasino({
      state, map, L, showBanner, notifyError, SFX, playTone, distMeters,
      getSupabase: () => supabase,
      getCaveLatLng: getTreasureIsleCaveLatLng,
      spendMagicStone: (n, reason) => spendMagicStoneViaCloud(n, reason), // 💎 입장료 (v0.521)
      getShipMarkerUrl: () => getShipSpriteUrl("right", 0, state.player?.oceanState?.shipLevel || 1), // 🎲 보드게임 말 = 내 해적선 (v0.522)
      flushGpDeltaToDb: (force) => flushGpDeltaToDb(force),
      onGoldSynced: (gold) => {
        state.gpBalance = gold;
        state.gpJournal = [];
        state.pendingGpDelta = 0;
        try { saveGpJournalToStorage(); } catch (_) {}
        updateHUD?.();
        saveLocal?.();
      }
    });
  } catch (e) { console.warn("[pirate-casino] init failed:", e); }
  var frozenAbyssApi = null;
  try {
    frozenAbyssApi = initFrozenAbyss({
      state,
      supabase,
      map,
      L,
      SKILLS,
      CLASS_SKILLS,
      skillMpCost,
  SKILL_BASE_LEVEL,
  SKILL_MAX_LEVEL,
  getSkillLevel,
  getSkillLevelUpCost,
  getSkillPowerScale,
      ITEM_CATALOG,
      MONSTER_TEMPLATES,
      rollMonsterDrop,
      getEquippedWeaponMeta,
      calcStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      gainExp: (amt) => gainExp(state.player, amt),
      creditGp: (amt, reason, memo) => creditGp(amt, reason, memo),
      spendMagicStoneViaCloud,
      flushGpDeltaToDb: (force) => flushGpDeltaToDb(force), // v0.525: 🪙 포커 배팅 골드 일원화
      onGoldSynced: (gold) => {
        if (!Number.isFinite(gold)) return;
        state.gpBalance = gold; state.gpJournal = []; state.pendingGpDelta = 0;
        try { saveGpJournalToStorage(); } catch (_) {}
        updateHUD?.(); saveLocal?.();
      },
      syncProfileToSupabase: () => syncProfileToSupabase(),
      trackMissionProgress: (kind, cnt) => { try { trackMissionProgress(kind, cnt); } catch (_) {} },
      addCombatLog: (entry) => { try { addCombatLog(entry); } catch (_) {} },
      updateHUD,
      saveLocal,
      showBanner,
      SFX,
      playTone,
      distMeters,
      getPlayerSpriteUrl: () => getPlayerPortraitUrl(state.player),
      getPlayerAnimUrl: (anim, tick) => getPlayerClassSpriteUrl(anim, tick), // v0.491: 필드와 동일한 직업 스프라이트
      onWarpToGate: (lat, lng, lookLat, lookLng) => {
        try {
          const ms = ensureMissionState();
          if (!ms.beginner.dungeonEntered) {
            ms.beginner.dungeonEntered = 1;
            updateMissionBadge();
          }
        } catch (_) {}
        try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
        state.pos.lat = lat;
        state.pos.lng = lng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([lat, lng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        ensureSurroundingTerritories(lat, lng);
        try { map.setView([lookLat ?? lat, lookLng ?? lng], 17, { animate: true }); } catch (_) {}
      }
    });
    const tiBtn = $("openTreasureIsleBtn");
    if (tiBtn) {
      tiBtn.addEventListener("click", () => {
        document.querySelectorAll(".tool-tray.open").forEach((t) => t.classList.remove("open"));
        document.querySelectorAll(".tool-group-btn.group-open").forEach((b) => b.classList.remove("group-open"));
        warpToTreasureIsle();
      });
    }
    const faBtn = $("openFrozenAbyssBtn");
    if (faBtn) {
      faBtn.addEventListener("click", () => {
        document.querySelectorAll(".tool-tray.open").forEach((t) => t.classList.remove("open"));
        document.querySelectorAll(".tool-group-btn.group-open").forEach((b) => b.classList.remove("group-open"));
        frozenAbyssApi?.openEntryModal();
      });
    }
  } catch (e) { console.warn("frozen abyss init failed", e); }

  // 🏴‍☠️ 이벤트 그룹 → 해골 보물섬 즉시 워프 (v0.510)
  function warpToTreasureIsle() {
    if (!state.player?.created) { showBanner("캐릭터 생성 후 워프할 수 있습니다."); return; }
    if (state.isDead || Number(state.player?.hp || 0) <= 0) { notifyError("사망 상태에서는 워프할 수 없습니다. 먼저 부활하세요!"); return; }
    if (frozenAbyssApi?.isActive?.() || dragonLairApi?.isActive?.()) { notifyError("던전 안에서는 보물섬으로 워프할 수 없습니다. 먼저 던전에서 나오세요!"); return; }
    const pt = getTreasureIsleWarpPoint();
    try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
    state.player.sailing = false;
    state.pos.lat = pt.lat;
    state.pos.lng = pt.lng;
    state.pos.depth = "land";
    state.pos.depthLat = pt.lat;
    state.pos.depthLng = pt.lng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    state.pendingTarget = null;
    ensurePlayerMarker();
    playerMarker?.setLatLng?.([pt.lat, pt.lng]);
    if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
    ensureSurroundingTerritories(pt.lat, pt.lng);
    try { map.setView([pt.lat + 0.0012, pt.lng + 0.0004], 16, { animate: true }); } catch (_) {}
    try { SFX?.warp?.(); } catch (_) {}
    saveLocal?.();
    showBanner(`🏴‍☠️ [${TREASURE_ISLE.name}] 난파선 해변에 상륙했습니다! (섬 밖 바다는 범선으로만 항해 가능)`, 5200, "ok");
  }
  // 🏛️ 이벤트 > 거래소 → 리스본 코메르시우 거래소 광장 워프 (v0.552)
  function warpToTradePlaza() {
    if (!state.player?.created) { showBanner("캐릭터 생성 후 워프할 수 있습니다."); return; }
    if (state.isDead || Number(state.player?.hp || 0) <= 0) { notifyError("사망 상태에서는 워프할 수 없습니다. 먼저 부활하세요!"); return; }
    if (frozenAbyssApi?.isActive?.() || dragonLairApi?.isActive?.()) { notifyError("던전 안에서는 거래소 광장으로 워프할 수 없습니다. 먼저 던전에서 나오세요!"); return; }
    const pt = getTradePlazaWarpPoint();
    try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
    state.player.sailing = false;
    state.pos.lat = pt.lat;
    state.pos.lng = pt.lng;
    state.pos.depth = "land";
    state.pos.depthLat = pt.lat;
    state.pos.depthLng = pt.lng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    state.pendingTarget = null;
    ensurePlayerMarker();
    playerMarker?.setLatLng?.([pt.lat, pt.lng]);
    if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
    ensureSurroundingTerritories(pt.lat, pt.lng);
    const z = window.innerWidth >= 700 ? 18 : 17;
    try { map.setView(TRADE_PLAZA.statue, z, { animate: true }); } catch (_) {}
    try { SFX?.warp?.(); } catch (_) {}
    saveLocal?.();
    showBanner(`🏛️ [${TRADE_PLAZA.name}] 도착! 건물을 눌러 장비물품거래소 · 영지·섬매매거래소에 입장하세요.`, 5200, "ok");
  }
  // 🌋 Dragon's Lair & Flame Forge (브로모 화산 12F 방탈출 화염 던전 · v0.388)
  var dragonLairApi = null;
  try {
    dragonLairApi = initDragonLair({
      state,
      map,
      L,
      SKILLS,
      CLASS_SKILLS,
      skillMpCost,
  SKILL_BASE_LEVEL,
  SKILL_MAX_LEVEL,
  getSkillLevel,
  getSkillLevelUpCost,
  getSkillPowerScale,
      ITEM_CATALOG,
      MONSTER_TEMPLATES,
      getEquippedWeaponMeta,
      calcStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      gainExp: (amt) => gainExp(state.player, amt),
      creditGp: (amt, reason, memo) => creditGp(amt, reason, memo),
      spendMagicStoneViaCloud,
      syncProfileToSupabase: () => syncProfileToSupabase(),
      trackMissionProgress: (kind, cnt) => { try { trackMissionProgress(kind, cnt); } catch (_) {} },
      addCombatLog: (entry) => { try { addCombatLog(entry); } catch (_) {} },
      updateHUD,
      saveLocal,
      showBanner,
      SFX,
      playTone,
      distMeters,
      getPlayerSpriteUrl: () => getPlayerPortraitUrl(state.player),
      getPlayerAnimUrl: (anim, tick) => getPlayerClassSpriteUrl(anim, tick), // v0.491: 필드와 동일한 직업 스프라이트
      onWarpToGate: (lat, lng, lookLat, lookLng) => {
        try {
          const ms = ensureMissionState();
          if (!ms.beginner.dungeonEntered) {
            ms.beginner.dungeonEntered = 1;
            updateMissionBadge();
          }
        } catch (_) {}
        frozenAbyssApi?.clearGateLeash?.();
        try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
        state.pos.lat = lat;
        state.pos.lng = lng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([lat, lng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        ensureSurroundingTerritories(lat, lng);
        try { map.setView([lookLat ?? lat, lookLng ?? lng], 16, { animate: true }); } catch (_) {}
      }
    });
    const dlBtn = $("openDragonLairBtn");
    if (dlBtn) {
      dlBtn.addEventListener("click", () => {
        document.querySelectorAll(".tool-tray.open").forEach((t) => t.classList.remove("open"));
        document.querySelectorAll(".tool-group-btn.group-open").forEach((b) => b.classList.remove("group-open"));
        dragonLairApi?.openEntryModal();
      });
    }
  } catch (e) { console.warn("dragon lair init failed", e); }

  // 🚂 중세 복고풍 증기 기관차 정기 이벤트 (steam-train.js · v0.482)
  var steamTrainApi = null;
  try {
    steamTrainApi = initSteamTrainEvent({
      state,
      map,
      L,
      latLngToTile,
      tileToBounds,
      TILE_ZOOM,
      distMeters,
      calcStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      creditGp,
      updateHUD,
      saveLocal,
      showBanner,
      floatText,
      spawnBurst,
      hurtPlayer,
      isSoundOn: () => soundOn,
      isIndoorActive: () => Boolean(frozenAbyssApi?.isActive?.() || dragonLairApi?.isActive?.())
    });
  } catch (e) { console.warn("steam train init failed", e); }

  // 🎫 기차 이벤트 해외 진출 (v0.526): 목적지 메인역 근처 AI T1 영지 확보(없으면 생성)
  //  - dryRun: 후보만 고르고 아무것도 바꾸지 않음 (마정석 차감 전 확인용)
  //  - 확보한 영지는 isTrainFoothold 표시 → 내 영지와 떨어져 있어도 이동·공성 가능, 고아 AI 정리 대상에서 제외
  async function prepareTrainFoothold(st, opts = {}) {
    if (!st || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) return { ok: false, error: "역 정보가 없습니다." };
    // v0.532: 역(철길) 한가운데가 아니라 역 반경 5km 안에서 "건물이 가장 적은" 육지 타일부터 공략
    const cands = stationCandidates(st, { latLngToTile, tileToBounds, distMeters, zoom: TILE_ZOOM });
    // 다른 유저가 서버에 보유한 타일은 제외 (로컬에 아직 안 불러온 영지 포함)
    const remoteOwned = new Set();
    if (supabase) {
      try {
        const { data } = await supabase.from("myworld_territories").select("tile_key, owner_id")
          .in("tile_key", cands.map((b) => b.key)).not("owner_id", "is", null);
        (data || []).forEach((r) => remoteOwned.add(r.tile_key));
      } catch (_) {}
    }
    const free = (b) => {
      const t = state.territories[b.key];
      if (remoteOwned.has(b.key) || (t && t.ownerId)) return false;
      if (map3dCtrl?.isPointOnWater?.(b.centerLat, b.centerLng) === true) return false;
      return true;
    };
    let density = null;
    try { density = await fetchTileDensity(st.id, cands); } catch (_) { density = null; }
    let ranked;
    if (density) {
      // 육지(도로 3개 이상) · 성 자리 150m 안에 물/철로 없음 → 건물 수 적은 순 (같으면 역에서 가까운 순)
      ranked = cands
        .filter((b) => free(b) && density[b.key] && density[b.key].r >= 3 && density[b.key].wr === 0)
        .sort((x, y) => (density[x.key].b - density[y.key].b) || (x.dist - y.dist));
    } else {
      // 조회 실패 대체: 철로 축에서 수직으로 800m 이상 떨어진 육지 타일, 가까운 순
      ranked = cands
        .filter((b) => free(b) && getCachedOrDefaultTerrain(b.key) !== "SEA" && perpFromRailM(st, b.centerLat, b.centerLng) >= 800)
        .sort((x, y) => x.dist - y.dist);
    }
    let pick = null;
    if (opts.tileKey) pick = ranked.find((b) => b.key === opts.tileKey) || null;
    if (!pick) pick = ranked[0] || null;
    if (!pick) return { ok: false, error: `${st.name} 근처 5km 안에 진출 가능한 빈 영지가 없습니다. (모두 다른 영주 소유이거나 물·철로 위)` };
    if (opts.dryRun) return { ok: true, tileKey: pick.key };

    // 이전에 확보했던(아직 점령 못한) 해외 거점 표시 해제
    Object.values(state.territories).forEach((t) => {
      if (t && t.isTrainFoothold && !t.ownerId && t.tileKey !== pick.key) t.isTrainFoothold = false;
    });
    let terr = state.territories[pick.key];
    if (!terr || (terr.tier || 1) !== 1) {
      let terrain = getCachedOrDefaultTerrain(pick.key);
      if (terrain === "SEA") terrain = "LAND";
      terr = createTerritoryData(pick, {
        ownerId: null,
        ownerName: "AI T1 수비군",
        terrainType: terrain,
        tier: 1,
        ownedCount: 0
      });
      state.territories[pick.key] = terr;
      state.structures = state.structures.filter((s) => !(s.tileKey === pick.key && s.isAiDefense));
      state.monsters = state.monsters.filter((m) => {
        if (m.tileKey !== pick.key) return true;
        const mk = monsterMarkers.get(m.id);
        if (mk) map.removeLayer(mk);
        monsterMarkers.delete(m.id);
        return false;
      });
      try { seedAiCastleDefenses(state, terr, [], 0); } catch (_) {}
    }
    terr.isTrainFoothold = true;
    terr.trainStationId = st.id;
    terr.cityName = terr.cityName || `${st.name} 해외 거점`;
    try { renderTerritoryTile(pick.key); } catch (_) {}
    try { renderAllStructures(); } catch (_) {}
    try { ensureTileMonsters(pick.key); } catch (_) {}
    saveLocal();
    const cLat = terr.castleLat ?? terr.bounds.centerLat;
    const cLng = terr.castleLng ?? terr.bounds.centerLng;
    // 성 바로 앞(남쪽 30m)에 도착 — 같은 타일 안일 때만, 아니면 성 위치
    let wLat = cLat - 30 / 111320;
    if (latLngToTile(wLat, cLng, TILE_ZOOM).key !== pick.key) wLat = cLat;
    return { ok: true, tileKey: pick.key, lat: wLat, lng: cLng };
  }

  // 🚂 글로벌 메인역 황금 특급열차 정차 이벤트 (main-station-event.js · v0.482)
  var mainStationApi = null;
  try {
    mainStationApi = initMainStationEvent({
      state,
      map,
      L,
      distMeters,
      calcStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      creditGp,
      queueGpDelta,
      updateHUD,
      saveLocal,
      showBanner,
      floatText,
      spawnBurst,
      isSoundOn: () => soundOn,
      isIndoorActive: () => Boolean(frozenAbyssApi?.isActive?.() || dragonLairApi?.isActive?.()),
      spendMagicStone: (n, reason) => spendMagicStoneViaCloud(n, reason), // 🎫 해외 진출 탑승권 (v0.526)
      prepareTrainFoothold: (st, opts) => prepareTrainFoothold(st, opts),
      openTerritoryModal: (k) => openTerritoryModal(k),
      warpPlayerTo: (lat, lng, msg) => {
        try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
        state.pos.lat = lat;
        state.pos.lng = lng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([lat, lng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
        ensureSurroundingTerritories(lat, lng);
        syncLiveMultiplayerPresence?.(true);
        map.setView([lat, lng], Math.max(16, map.getZoom() || 16), { animate: true });
        spawnBurst(lat, lng, "#facc15", 110);
        if (msg) showBanner(msg, 3600, "ok");
        saveLocal();
      }
    });
    const msBtn = document.getElementById("openMainStationBtn");
    if (msBtn) msBtn.addEventListener("click", () => mainStationApi?.openStationModal?.());
  } catch (e) { console.warn("main station event init failed", e); }

  // 🏦 수도 영지 캐슬 창고 시스템 (castle-warehouse.js · v0.370)
  var castleWarehouseApi = null;
  try {
    castleWarehouseApi = initCastleWarehouse({
      state,
      ITEM_CATALOG,
      isEquipped,
      getBagLimit: () => GROUND_LOOT_BAG_LIMIT,
      latLngToTile,
      TILE_ZOOM,
      updateHUD,
      saveLocal,
      syncProfileToSupabase,
      showBanner,
      notifyError,
      SFX,
      warpToCapital: (cap) => {
        if (!cap) return;
        const cLat = cap.castleLat ?? cap.bounds?.centerLat;
        const cLng = cap.castleLng ?? cap.bounds?.centerLng;
        if (!Number.isFinite(cLat) || !Number.isFinite(cLng)) return;
        const dstLat = cLat - 0.00018;
        const dstLng = cLng;
        try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
        state.pos.lat = dstLat;
        state.pos.lng = dstLng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        dismountInNightclubIfNeeded(false);
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([dstLat, dstLng]);
        ensureSurroundingTerritories(dstLat, dstLng);
        try { map.setView([dstLat, dstLng], Math.max(map.getZoom(), 16), { animate: true }); } catch (_) {}
        updateBannerDefault();
        syncLiveMultiplayerPresence(true);
        SFX.conquer();
        spawnBurst(dstLat, dstLng, "#facc15", 105);
        showBanner(`⚡ [수도 캐슬 워프] ${cap.cityName || "본진(수도)"} 창고 앞으로 이동했습니다!`, 3600, "ok");
        saveLocal();
        setTimeout(() => castleWarehouseApi?.open?.(), 260);
      }
    });
  } catch (e) { console.warn("castle warehouse init failed", e); }

  // ⛵ 항구 및 해양 탐험 · 범선 · 해양 몬스터 · 해적선 · 보물섬 (ocean-voyage.js · v0.374)
  var oceanVoyageApi = null;
  try {
    oceanVoyageApi = initOceanVoyage({
      state,
      map,
      L,
      TILE_ZOOM,
      latLngToTile,
      tileToBounds,
      parseTileKey,
      distMeters,
      randomPointInTile,
      MONSTER_TEMPLATES,
      ITEM_CATALOG,
      createTerritoryData,
      seedAiCastleDefenses,
      ensureTileMonsters,
      renderTerritoryTile,
      ensureSurroundingTerritories,
      syncTerritoryToDb: () => scheduleTerritorySync(),
      isSeaAdjacentTerritory,
      isMap3dWaterAt: (lat, lng) => map3dCtrl?.isPointOnWater?.(lat, lng) ?? null,
      calcPlayerStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      getCachedWaterPaths,
      isPointInWater,
      getDepthAtPoint,
      purgeWaterStrandedLandMonsters,
      creditGp,
      spendMagicStoneViaCloud,
      syncProfileToSupabase,
      updateHUD,
      saveLocal,
      showBanner,
      notifyError,
      floatText,
      spawnBurst,
      SFX,
      refreshPlayerMarker: () => {
        ensurePlayerMarker();
        playerMarker?.setLatLng?.([state.pos.lat, state.pos.lng]);
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
      }
    });
  } catch (e) { console.warn("ocean voyage init failed", e); }

  // 🧭 요트 내비게이션 HUD · 풍향/풍속 · 항로선 · 심연 소나 · 오토파일럿 (ocean-nav.js · v0.437)
  var oceanNavApi = null;
  try {
    oceanNavApi = initOceanNav({
      state,
      map,
      L,
      distMeters,
      ensureOceanState,
      calcShipStats,
      oceanVoyageApi,
      isMap3dWaterAt: (lat, lng) => map3dCtrl?.isPointOnWater?.(lat, lng) ?? null,
      creditGp,
      updateHUD,
      saveLocal,
      showBanner,
      notifyError,
      floatText,
      spawnBurst,
      SFX
    });
    window.__mwToggleSeaChart = () => oceanNavApi?.toggleLargeChart?.();
  } catch (e) { console.warn("ocean nav init failed", e); }

  // 🚢 대항해 해상 무역 & 🔧 범선 4부위 파츠 공방 (ocean-trade-parts.js · v0.439)
  var oceanTradePartsApi = null;
  try {
    oceanTradePartsApi = initOceanTradeAndParts({
      state,
      map,
      L,
      distMeters,
      ensureOceanState,
      creditGp,
      queueGpDelta,
      updateHUD,
      saveLocal,
      syncProfileToSupabase,
      showBanner,
      notifyError,
      floatText,
      spawnBurst,
      SFX,
      oceanVoyageApi,
      oceanNavApi
    });
    window.__mwOpenOceanTradeParts = (tab) => oceanTradePartsApi?.openModal?.(tab);
  } catch (e) { console.warn("ocean trade parts init failed", e); }

  // 🏆 글로벌 해상 돌발 이벤트: 황금 유령선 & 심연의 대왕 크라켄 (ocean-events.js · v0.440)
  var oceanEventsApi = null;
  try {
    oceanEventsApi = initOceanEvents({
      state,
      map,
      L,
      MONSTER_TEMPLATES,
      distMeters,
      ensureOceanState,
      calcShipStats,
      oceanVoyageApi,
      oceanNavApi,
      isMap3dWaterAt: (lat, lng) => map3dCtrl?.isPointOnWater?.(lat, lng) ?? null,
      calcPlayerStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      creditGp,
      updateHUD,
      saveLocal,
      syncProfileToSupabase,
      showBanner,
      floatText,
      spawnBurst,
      SFX
    });
    window.__mwGetActiveSeaEvent = () => oceanEventsApi?.getActiveEvent?.() || null;
    window.__mwAttackSeaEventBoss = (mult, skName) => oceanEventsApi?.attackEventBoss?.(mult, skName) || false;
  } catch (e) { console.warn("ocean events init failed", e); }

  // ⚓ 해협 항구 통행세 & 🏴‍☠️ 해적왕 현상수배 vs 해군 사냥꾼 (ocean-pvp-toll.js · v0.441)
  var oceanPvpTollApi = null;
  try {
    oceanPvpTollApi = initOceanPvpAndToll({
      state,
      map,
      L,
      MONSTER_TEMPLATES,
      distMeters,
      ensureOceanState,
      calcShipStats,
      oceanVoyageApi,
      oceanNavApi,
      isMap3dWaterAt: (lat, lng) => map3dCtrl?.isPointOnWater?.(lat, lng) ?? null,
      calcPlayerStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      isGuildAllyOwner,
      creditGp,
      queueGpDelta,
      updateHUD,
      saveLocal,
      syncProfileToSupabase,
      showBanner,
      floatText,
      spawnBurst,
      SFX
    });
    window.__mwOpenOceanBounty = () => oceanPvpTollApi?.openModal?.();
    window.__mwAttackWantedSeaTarget = (mult, skName) => oceanPvpTollApi?.attackWantedTarget?.(mult, skName) || false;
    window.__mwGetWantedSeaPings = () => oceanPvpTollApi?.getWantedRadarPings?.() || [];
    window.__mwGetWantedNpcShip = () => oceanPvpTollApi?.getWantedNpcShip?.() || null;
  } catch (e) { console.warn("ocean pvp toll init failed", e); }

  // ⛵ 실시간 3D glTF/GLB 범선 + 🐋 플리오사우루스 + 🏴‍☠️ 해적선/유령선 렌더러 (model-3d-layer.js · v0.453)
  var model3dApi = null;
  try {
    model3dApi = initModel3dLayer({ state, map, map3dCtrl, oceanVoyageApi, distMeters });
    window.__mwIsShip3dActive = () => Boolean(model3dApi?.isShip3dActive?.());
    window.__mwIsPliosaur3dActive = () => Boolean(model3dApi?.isPliosaur3dActive?.());
    window.__mwIsPirate3dActive = () => Boolean(model3dApi?.isPirate3dActive?.());
    window.__mwIsKraken3dActive = () => Boolean(model3dApi?.isKraken3dActive?.());
    window.__mwIsAbyssKnight3dActive = () => Boolean(model3dApi?.isAbyssKnight3dActive?.());
    window.__mwIsPhoenix3dActive = () => Boolean(model3dApi?.isPhoenix3dActive?.());
    window.__mwIsOgre3dActive = () => Boolean(model3dApi?.isOgre3dActive?.());
    window.__mwIsChimera3dActive = () => Boolean(model3dApi?.isChimera3dActive?.());
    window.__mwIsStormGiant3dActive = () => Boolean(model3dApi?.isStormGiant3dActive?.());
    window.__mwIsLavaMonster3dActive = () => Boolean(model3dApi?.isLavaMonster3dActive?.());
    window.__mwIsLightMonster3dActive = () => Boolean(model3dApi?.isLightMonster3dActive?.());
    window.__mwIsCathedral3dActive = () => Boolean(model3dApi?.isCathedral3dActive?.());
    window.__mwIsAlkonost3dActive = () => Boolean(model3dApi?.isAlkonost3dActive?.());
    window.__mwIsGnoll3dActive = () => Boolean(model3dApi?.isGnoll3dActive?.());
    // 💣 대포 발사 통합 (v0.482): 3D 선체 반동 + HD 포격 연출(포구 섬광·포연·포물선 포탄·물기둥) + 포성/착탄음
    window.__mwTrigger3dCannonFire = (fLat, fLng, tLat, tLng, col, key) => {
      const hostile = key != null && key !== "me";
      const crit = String(col || "").toLowerCase() === "#fde047";
      try { model3dApi?.triggerCannonFire?.(fLat, fLng, tLat, tLng, col, key, { recoilOnly: true }); } catch (_) {}
      try { fxCannonShot(fLat, fLng, tLat, tLng, { crit, hostile, color: col }); } catch (_) {}
      try { SFX.cannonFire({ hostile, crit }); } catch (_) {}
      setTimeout(() => {
        try { SFX.cannonHit({ hostile, crit }); } catch (_) {}
        if (hostile || crit) shakeMap(false);
      }, CANNON_FLIGHT_MS);
    };
    window.__mwTriggerKrakenWrap = (durMs) => model3dApi?.triggerKrakenWrap?.(durMs);
    // ⚓ v0.488: 항해 중 범선 피격 시 캐릭터도 피해 → 붉은 화면 테두리 + 피격음
    window.__mwOnSeaPlayerHurt = (dmg, maxHp) => {
      try { fxPlayerHurt(playerMarker?.getElement?.(), dmg, maxHp); } catch (_) {}
      try { SFX.hurt?.(); } catch (_) {}
    };
  } catch (e) { console.warn("model 3d layer init failed", e); }

  // 🌍 지형·기후·OSM 바이옴 기반 몬스터 출현 엔진 (biome-spawn.js · Supabase DB 연동 · v0.376)
  var biomeSpawnApi = null;
  try {
    biomeSpawnApi = initBiomeSpawn({ supabase, MONSTER_TEMPLATES });
  } catch (e) { console.warn("biome spawn init failed", e); }

  // 🤖 AI 자동 플레이 모드 (auto-play.js · v0.344) — 자동 사냥·줍기·안전 강화·영지 경영 + 오프라인 보상 + 신규 유저 시범 플레이
  //   다른 유저 공격·성 공격·마정석/보호 주문서 사용은 절대 자동으로 하지 않는다.
  var autoPlayApi = null;
  try {
    const myCapitalTerr = () => Object.values(state.territories).find((t) => t && t.ownerId === state.userId && t.isCapital)
      || Object.values(state.territories).find((t) => t && t.ownerId === state.userId) || null;
    const canReachTile = (tileKey) => {
      const curTile = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
      if (oceanVoyageApi?.isSailing?.() || tileKey === curTile.key) return true;
      return canMoveToTile(tileKey, state.territories, state.userId, state.gps.tileKey, curTile.key, state.isAdmin, state.guildAllyIds, getActiveRaidTileKey(), getActiveGuildSiegeRallyTileKey());
    };
    const isDryPoint = (tileKey, lat, lng, bufM = 45) => {
      const paths = getCachedWaterPaths(tileKey);
      return !(paths.length > 0 && isPointInWater(paths, lat, lng, bufM));
    };
    autoPlayApi = initAutoPlay({
      state,
      map,
      SFX,
      isReady: () => Boolean(gameStarted && state.player?.created && !dupSessionBlocked && !frozenAbyssApi?.isActive() && !dragonLairApi?.isActive()),
      distMeters,
      calcStats: () => calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult()),
      showBanner,
      updateHUD,
      saveLocal,
      ensureMissionState,
      todayKey: () => getTodayDateKey(),
      isWalkModeOn: () => isWalkModeOn(),
      moveTo: (lat, lng) => {
        try {
          const ms = ensureMissionState();
          if (!ms.beginner.autoUsed) { ms.beginner.autoUsed = 1; updateMissionBadge(); }
        } catch (_) {}
        return moveValkyrieTo(lat, lng);
      },
      // 사냥: 이동 가능한 영지의 일반 몬스터만 (진상품 행렬·클럽 내부 제외)
      canHuntMonster: (m) => !m.royalConvoy && !isInNightclubZone(m.lat, m.lng, 6) && canReachTile(m.tileKey),
      attackMonster: (m) => onMonsterClick(m),
      otherPlayerNear: (radiusM) => (state.otherPlayers || []).some((op) => op.last_lat != null && op.last_lng != null
        && distMeters(state.pos.lat, state.pos.lng, op.displayLat ?? op.last_lat, op.displayLng ?? op.last_lng) <= radiusM + 8),
      getClassSkillIds: () => CLASS_SKILLS[state.player?.charClass] || CLASS_SKILLS.valkyrie_knight,
      getSkill: (id) => SKILLS[id],
      skillMpCost,
  SKILL_BASE_LEVEL,
  SKILL_MAX_LEVEL,
  getSkillLevel,
  getSkillLevelUpCost,
  getSkillPowerScale,
      castSkill: (id) => {
        try {
          const ms = ensureMissionState();
          if (!ms.beginner.autoUsed) { ms.beginner.autoUsed = 1; updateMissionBadge(); }
        } catch (_) {}
        return castSkill(id);
      },
      getCurrentTileKey: () => latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key,
      getTileKeyAt: (lat, lng) => latLngToTile(lat, lng, TILE_ZOOM).key,
      usePotion: () => $("slotHeal")?.click(),
      // v0.345: 자동 구매 · 초록 물약 · 파란 물약 · 말 탑승
      buyPotion: (key, qty) => buyShopPotion(key, qty, true),
      buyAmmo: (kind, qty) => buyAmmo(kind, qty, true),
      usesBow: () => {
        const w = getEquippedWeaponMeta(state.player);
        return Boolean(w && w.weaponKind === "bow") && !state.player?.dragonMounted;
      },
      useGreenPotion: () => $("slotGreen")?.click(),
      useMpPotion: () => useMpPotion(),
      canMountHorse: () => Boolean(state.player?.hasHorseReins && !state.player.mounted && !state.player.dragonMounted
        && !state.player.sailing && !oceanVoyageApi?.isSailing?.() && !isWalkModeOn() && !isInNightclubZone(state.pos.lat, state.pos.lng, 8)),
      mountHorse: () => $("slotHorse")?.click(),
      randomHuntPoint: (forcedTileKey = null) => {
        const curKey = forcedTileKey || latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
        const terr = state.territories[curKey] && (forcedTileKey || canReachTile(curKey)) ? state.territories[curKey] : myCapitalTerr();
        if (!terr?.bounds) return null;
        for (let i = 0; i < 12; i++) {
          const pt = randomPointInTile(terr.bounds, 0.2);
          if (!isDryPoint(terr.tileKey, pt.lat, pt.lng, 40)) continue;
          if (isInNightclubZone(pt.lat, pt.lng, 10) || isInStadiumZone(pt.lat, pt.lng, 10)) continue;
          if (bldg.isAreaBlocked(pt.lat, pt.lng, 4)) continue; // 🏢 건물 안 지점 제외
          if (distMeters(state.pos.lat, state.pos.lng, pt.lat, pt.lng) > 320) continue;
          const out = pushOutsideCastleSafeZone(pt.lat, pt.lng, terr.tileKey, CASTLE_SAFE_RADIUS_M + 15);
          return { lat: out.lat, lng: out.lng };
        }
        return null;
      },
      getCapitalCastle: () => {
        const t = myCapitalTerr();
        if (!t) return null;
        return { lat: t.castleLat ?? t.bounds?.centerLat, lng: t.castleLng ?? t.bounds?.centerLng };
      },
      getCapitalTile: () => myCapitalTerr(),
      getGroundLoot: () => groundLoot,
      getNearbyLoot: () => getNearbyGroundLoot(),
      pickupLoot: () => pickupNearbyLoot(false),
      allocateStat: (k) => allocateStat(state.player, k),
      getItemMeta: (itemId) => ITEM_CATALOG[itemId],
      getEnchantInfo,
      // ✨ 안전 구간(100% 성공) 인챈트만 — 실패·파괴 가능 구간은 절대 시도하지 않음
      enchantSafe: (uid) => {
        const p = state.player;
        const it = (p.inventory || []).find((x) => x.uid === uid);
        if (!it) return null;
        const risk = getEnchantInfo(it.enchant || 0, ITEM_CATALOG[it.itemId]?.slot || "weapon");
        if (!risk || risk.max || !risk.safe || risk.rate < 1) return null;
        const res = attemptEnchant(p, uid, state.gpBalance, false);
        if (!res.ok) return res;
        state.gpBalance -= res.gpSpent;
        queueGpDelta(-res.gpSpent, "myworld_enchant", "장비 인챈트 (자동)");
        trackMissionProgress("enchant", 1);
        SFX[res.success ? "enchantOk" : "enchantNo"]();
        showBanner(`🤖 [자동] ${res.msg}`, 3200, res.success ? "ok" : null);
        updateHUD();
        saveLocal();
        return res;
      },
      getMyStructures: () => state.structures.filter((s) => s && s.ownerId === state.userId && !s.isAiDefense),
      isTreeFullyGrown: (s) => getTreeHarvestValueGp(s, state.globalTreeCount, state.globalTreePoolPerTree || 0).harvestGp >= TREE_MAX_GROWTH_GP,
      harvestTree: (s) => harvestTreeStruct(s),
      claimHarbor: (s) => claimHarborDividend(s),
      getStructureSpec: (type) => STRUCTURE_SPECS[type],
      findBuildSpot: (tileKey, type) => {
        const terr = state.territories[tileKey];
        if (!terr?.bounds) return null;
        const c = getCastleCenterOfTile(tileKey) || { lat: terr.bounds.centerLat, lng: terr.bounds.centerLng };
        for (let i = 0; i < 30; i++) {
          const ang = Math.random() * Math.PI * 2;
          const pt = offsetLatLng(c.lat, c.lng, ang, 40 + Math.random() * 150);
          if (latLngToTile(pt.lat, pt.lng, TILE_ZOOM).key !== tileKey) continue;
          if (!isDryPoint(tileKey, pt.lat, pt.lng, 50)) continue;
          if (isInNightclubZone(pt.lat, pt.lng, 12) || isInStadiumZone(pt.lat, pt.lng, 12)) continue;
          if (bldg.isAreaBlocked(pt.lat, pt.lng, getBuildingClearanceM(type) + 1)) continue; // 🏢 건물과 겹치는 자리 제외
          const crowded = state.structures.some((s) => s && Number.isFinite(s.lat) && distMeters(s.lat, s.lng, pt.lat, pt.lng) < (type === "TREE" ? 9 : 16));
          if (crowded) continue;
          return pt;
        }
        return null;
      },
      // 🏗️ 수동 배치와 똑같은 경로(placeStructureAt)로 짓는다 — 서버 확인·롤백 등 기존 규칙 그대로 적용
      buildAt: async (type, lat, lng) => {
        if (state.placementMode) return false;
        const before = state.structures.length;
        state.placementMode = { type, auto: true };
        try { await placeStructureAt(lat, lng); } catch (e) { console.warn("[autoPlay] build", e); }
        if (state.placementMode?.auto) exitPlacementMode();
        return state.structures.length > before;
      },
      getHuntTier: () => getOwnedTerritoryMonsterTier(countMyTerritories()),
      getMonsterTemplatesOfTier: (tier) => Object.values(MONSTER_TEMPLATES).filter((t) => t && Number(t.tier) === tier && !t.isBoss),
      grantReward: (gold, exp) => {
        if (gold > 0) creditGp(gold, "myworld_offline_reward", "자리 비움 자동 사냥 보상");
        const lv = exp > 0 ? gainExp(state.player, exp) : 0;
        if (lv > 0) showBanner(`🎉 레벨업! LV.${state.player.level} 달성! (자유 스탯 포인트 +${lv * 5})`, 4500);
        updateHUD();
        return lv;
      }
    });
    window.__autoPlay = autoPlayApi;
  } catch (e) { console.warn("auto play init failed", e); }

  // 🌦️ 실시간 지역 날씨 & 낮/노을/밤 효과 (weather-fx.js · v0.261 · 서버 부하 0)
  let weatherFx = null;
  try {
    weatherFx = initWeatherFx({
      state,
      map,
      showBanner,
      getStadiums: () => relayApi?.getStadiums?.() || [],
      getStreetlights: () => (state.structures || []).filter((s) => s && s.type === "STREETLIGHT" && Number.isFinite(s.lat) && Number.isFinite(s.lng)),
      // 🏴‍☠️ 보물섬 해변 횃불 광원 (밤에도 모래사장이 환하게)
      getExtraLights: () => (map.getZoom() >= 12 ? getTreasureIsleLights() : []),
      getNightclubs: () => (state.structures || []).filter((s) => s && s.type === "NIGHTCLUB" && Number.isFinite(s.lat) && Number.isFinite(s.lng)),
      getNightclubLighting: () => ({
        mode: nightclubApi?.getLightMode?.() || "all",
        open: Boolean(nightclubApi?.isOpenNow?.()),
        isClubOpenAt: (tk, lng) => Boolean(nightclubApi?.isClubOpenAt?.(tk, lng)),
        beat: nightclubApi?.getBeatLevel?.() || 0,
        freq: nightclubApi?.getFreqData?.() || null,
        pvpSpot: nightclubApi?.getPvpSpotlight?.() || null
      })
    });
    setTimeout(() => {
      if (Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng)) {
        weatherFx?.updatePosition(state.pos.lat, state.pos.lng);
      }
    }, 2000);
    setInterval(() => {
      if (!document.hidden && Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng)) {
        weatherFx?.updatePosition(state.pos.lat, state.pos.lng);
      }
    }, 30000);
  } catch (e) { console.warn("weather-fx init failed", e); }

  // 🏟️ 몬스터 이어달리기 배팅 경기장 (relay-bet.js · v0.208)
  try {
    relayApi = initRelayStadium({
      $, state, map, L, getSupabase: () => supabase, distMeters, latLngToTile, TILE_ZOOM,
      creditGp, queueGpDelta, flushGpDeltaToDb, showBanner, notifyError, saveLocal, updateHUD, SFX, launchEnchantFireworks, floatText, teleportPlayerTo,
      syncProfile: () => syncProfileToSupabase(), // v0.227: 💎 마정석 응원 전 서버 보유량 맞춤
      // v0.525: 🪙 응원(배팅) 골드 일원화 — 서버가 gold_balance를 직접 증감하므로 응답 잔액으로 맞춤
      onGoldSynced: (gold) => {
        if (!Number.isFinite(gold)) return;
        state.gpBalance = gold; state.gpJournal = []; state.pendingGpDelta = 0;
        try { saveGpJournalToStorage(); } catch (_) {}
        updateHUD?.(); saveLocal?.();
      }
    });
  } catch (e) { console.warn("relay init", e); }
  if ($("crisisBtn")) $("crisisBtn").onclick = () => openCrisisModal(false);
  if ($("crisisCloseBtn")) $("crisisCloseBtn").onclick = () => $("crisisModal")?.classList.remove("open");
  if (typeof window !== "undefined" && (location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
    window.__mwState = () => state; // 로컬 테스트 전용 (배포 사이트에서는 없음)
  }
  if (typeof window !== "undefined") {
    // 관리자/로컬 테스트: __crisisTest("thief"|"collapse"|"plague"|"offline", 시간)
    window.__crisisTest = (kind = "thief", hours = 10) => {
      if (!(state.isAdmin || location.hostname === "127.0.0.1" || location.hostname === "localhost")) return "⛔ 관리자 계정만";
      const c = ensureCrisisState();
      if (kind === "thief") { c.thiefRaid = null; return startThiefRaid("[테스트] ") ? "도적단 출현" : "내 돈나무가 없습니다"; }
      if (kind === "collapse") { c.collapse = null; return startMineCollapse("[테스트] ") ? "금광 붕괴" : "내 금광이 없습니다"; }
      if (kind === "plague") {
        // 지금 구역에 역병이 없으면, 역병이 걸린 가장 가까운 시간대를 찾지 않고 테스트용으로 강제 표시
        const rk = plagueRegionKey(state.pos.lat, state.pos.lng);
        state.__forcePlague = rk;
        return `역병 강제 발생 (구역 ${rk})`;
      }
      if (kind === "offline") { c.thiefRaid = null; c.collapse = null; resolveOfflineCrisis(hours * 3600000); return `자리 비움 ${hours}시간 정산`; }
      return "kind: thief | collapse | plague | offline";
    };
  }

  // ============================================================
  // 🎁 바닥 드롭 아이템 (Ground Loot) — 적용자: Claude (v0.152)
  //  - 몬스터 처치 시 물약·마정석·주문서·장비가 바닥에 흩어져 떨어짐 (골드·경험치는 즉시 지급)
  //  - 유저 사망 시 소지품 일부(물약·정령탄·화살 15%, 미장착 장비 1개)를 쓰러진 자리에 떨어뜨림 (10분 보관)
  //  - 가방에서 [⬇️ 바닥에 버리기]로 장비를 직접 내려놓을 수 있음
  //  - 줍기: F 키(한글 자판 ㄹ) · 화면 🖐️ 줍기 버튼 · 아이템 클릭 — 반경 20m 안 아이템을 한 번에 줍기
  //  - 바닥 아이템은 내 화면 전용(로컬), 몬스터 드롭은 2분 뒤 사라짐
  // ============================================================
  var GROUND_LOOT_PICK_RANGE_M = 20;
  var GROUND_LOOT_TTL_MS = 120000;
  var GROUND_LOOT_DEATH_TTL_MS = 600000;
  var GROUND_LOOT_MAX = 150;
  var GROUND_LOOT_BAG_LIMIT = 24;
  var LOOT_ITEM_ROOT = "../assets/images/openmmo/items/";
  var LOOT_CONS_META = {
    hpPotion:      { name: "체력 물약",   icon: "healing_potion" },
    greenPotion:   { name: "초록 물약",   icon: "green_potion" },
    bravePotion:   { name: "용기의 물약", icon: "healing_potion" },
    magicStone:    { name: "마정석",      icon: "blackvein_crystal_shard", glow: "#38bdf8" },
    weaponScroll:  { name: "무기 마법서", icon: "scroll_of_enchant_weapon" },
    armorScroll:   { name: "갑옷 마법서", icon: "scroll_of_enchant_armor" },
    protectScroll: { name: "보호 주문서", icon: "protect_scroll", glow: "#facc15" },
    soulshot:      { name: "정령탄",      icon: "terraclash_token" },
    arrow:         { name: "화살",        icon: "iron_arrow" },
    mapFragment:   { name: "보물 지도 조각", icon: "map_fragment", glow: "#f59e0b" }
  };
  var GRADE_GLOW = { common: "#e5e7eb", rare: "#60a5fa", epic: "#c084fc", legend: "#fbbf24" };
  var groundLoot = [];
  var groundLootMarkers = new Map();

  function groundLootLabel(g) {
    if (g.kind === "gold") return `금화 ×${Number(g.qty || 0).toLocaleString()}`;
    if (g.kind === "gear") {
      const meta = ITEM_CATALOG[g.itemId];
      return `${meta?.name || "장비"}${g.enchant ? ` +${g.enchant}` : ""}`;
    }
    return `${LOOT_CONS_META[g.key]?.name || g.key} ×${g.qty}`;
  }

  function groundLootIcon(g) {
    if (g.kind === "gold") return `${LOOT_ITEM_ROOT}coin_pile.webp`;
    if (g.kind === "gear") return getItemIconUrl(g.itemId) || `${LOOT_ITEM_ROOT}loot_bag.webp`;
    return `${LOOT_ITEM_ROOT}${LOOT_CONS_META[g.key]?.icon || "loot_bag"}.webp`;
  }

  function groundLootGlow(g) {
    if (g.kind === "gold") return "#facc15";
    if (g.kind === "gear") return GRADE_GLOW[ITEM_CATALOG[g.itemId]?.grade] || "#e5e7eb";
    return LOOT_CONS_META[g.key]?.glow || "#fde68a";
  }

  function spawnGroundLoot(lat, lng, entries, opts = {}) {
    if (!entries || !entries.length) return;
    const now = Date.now();
    const n = entries.length;
    entries.forEach((e, i) => {
      // 떨어진 자리 주변 원형으로 흩뿌림 (opts.spreadMinM / spreadMaxM 지원)
      const sMin = Number.isFinite(opts.spreadMinM) ? opts.spreadMinM : 2;
      const sMax = Number.isFinite(opts.spreadMaxM) ? opts.spreadMaxM : 6;
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.8;
      const r = sMin + Math.random() * Math.max(1, sMax - sMin);
      const dLat = (r * Math.cos(ang)) / 111320;
      const dLng = (r * Math.sin(ang)) / (111320 * Math.cos((lat * Math.PI) / 180));
      let gLat = lat + dLat;
      let gLng = lng + dLng;
      if (opts.clampClub) {
        const clamped = clampToNightclubDanceFloor(opts.clampClub, gLat, gLng);
        gLat = clamped.lat;
        gLng = clamped.lng;
      }
      const g = {
        id: `gl_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        kind: e.kind, key: e.key, qty: Math.max(1, Math.round(e.qty || 1)), itemId: e.itemId, enchant: e.enchant || 0, uid: e.uid || null,
        lat: gLat, lng: gLng,
        expiresAt: now + (opts.ttlMs || GROUND_LOOT_TTL_MS),
        note: opts.note || "", from: opts.from || "",
        z: Number.isFinite(opts.zIndexOffset) ? opts.zIndexOffset : 300
      };
      groundLoot.push(g);
      setTimeout(() => renderGroundLootMarker(g, true), 60 + i * 90);
    });
    while (groundLoot.length > GROUND_LOOT_MAX) removeGroundLoot(groundLoot[0].id);
    updateLootPickButton();
  }

  function renderGroundLootMarker(g, fresh = false) {
    if (!groundLoot.some((x) => x.id === g.id) || groundLootMarkers.has(g.id)) return;
    const glow = groundLootGlow(g);
    const qty = (g.kind === "cons" || g.kind === "gold") && g.qty > 1 ? `<span class="gl-qty">${g.qty}</span>` : "";
    const enc = g.kind === "gear" && g.enchant ? `<span class="gl-qty">+${g.enchant}</span>` : "";
    const icon = L.divIcon({
      className: "",
      html: `<div class="ground-loot${fresh ? " gl-drop" : ""}${g.kind === "gear" ? " gl-gear" : ""}" style="--gl-glow:${glow};" title="${groundLootLabel(g)}">
               <div class="gl-beam"></div>
               <img src="${groundLootIcon(g)}" alt="" onerror="this.onerror=null;this.src='${LOOT_ITEM_ROOT}loot_bag.webp';" />${qty}${enc}
               <div class="gl-name">${groundLootLabel(g)}</div>
             </div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 26]
    });
    const mk = L.marker([g.lat, g.lng], { icon, zIndexOffset: g.z ?? 300 }).addTo(map);
    mk.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      const d = distMeters(state.pos.lat, state.pos.lng, g.lat, g.lng);
      if (d <= GROUND_LOOT_PICK_RANGE_M) pickupNearbyLoot(true);
      else {
        state.pendingTarget = null; // 몬스터 추격 중이면 취소하고 아이템 쪽으로 이동
        state.pendingLootPick = g.id;
        moveValkyrieTo(g.lat, g.lng);
        if (state.pendingLootPick && state.pos.targetLat == null) state.pendingLootPick = null;
      }
    });
    groundLootMarkers.set(g.id, mk);
  }

  function removeGroundLoot(id) {
    groundLoot = groundLoot.filter((x) => x.id !== id);
    const mk = groundLootMarkers.get(id);
    if (mk) { try { map.removeLayer(mk); } catch (_) {} }
    groundLootMarkers.delete(id);
  }

  function getNearbyGroundLoot() {
    return groundLoot.filter((g) => distMeters(state.pos.lat, state.pos.lng, g.lat, g.lng) <= GROUND_LOOT_PICK_RANGE_M);
  }

  function pickupNearbyLoot(manual = true) {
    const p = state.player;
    if (!p?.created) return 0;
    if (state.isDead) { if (manual) notifyError("사망 중에는 아이템을 주울 수 없습니다."); return 0; }
    const near = getNearbyGroundLoot();
    if (!near.length) {
      if (manual) showBanner(`🖐️ 주변 ${GROUND_LOOT_PICK_RANGE_M}m 안에 주울 아이템이 없습니다.`, 2200);
      return 0;
    }
    if (!p.consumables) p.consumables = {};
    if (!Array.isArray(p.inventory)) p.inventory = [];
    const got = [];
    let bagFull = false;
    let goldSum = 0;
    near.forEach((g, i) => {
      if (g.kind === "gear") {
        if (p.inventory.length >= GROUND_LOOT_BAG_LIMIT) { bagFull = true; return; }
        // v0.335: 주운 장비의 uid 가 이미 내 가방/장착 장비와 겹치면 새 uid 발급 (uid 중복으로 장착 장비가 함께 처리되는 문제 방지)
        const usedUids = new Set([...p.inventory.map((x) => x?.uid), ...Object.values(p.equipment || {})].filter(Boolean));
        const pickUid = g.uid && !usedUids.has(g.uid) ? g.uid : `drop_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        p.inventory.push({ uid: pickUid, itemId: g.itemId, enchant: g.enchant || 0 });
      } else if (g.kind === "gold") {
        goldSum += g.qty; // 금화 더미는 합산해서 한 번에 지급
      } else {
        p.consumables[g.key] = (p.consumables[g.key] || 0) + g.qty;
      }
      if (g.kind !== "gold") got.push(groundLootLabel(g));
      spawnLootPickupFx(g, i);
      removeGroundLoot(g.id);
    });
    if (goldSum > 0) {
      creditGp(goldSum, "myworld_treasure_cart", "보물 수레 금화 줍기");
      const tcq = ensureTreasureCartQuest();
      tcq.coins = (tcq.coins || 0) + goldSum;
      SFX.coin();
      got.unshift(`🪙금화 ${goldSum.toLocaleString()}골드`);
    }
    if (got.length) {
      SFX.drop();
      floatText(state.pos.lat, state.pos.lng, `🖐️ ${got.slice(0, 3).join(" · ")}${got.length > 3 ? ` 외 ${got.length - 3}` : ""}`, "#fde68a");
      showBanner(`🖐️ 획득: ${got.join(", ")}`, 3200, "ok");
    }
    if (bagFull) notifyError(`🎒 가방이 가득 찼습니다 (${GROUND_LOOT_BAG_LIMIT}칸)! 장비를 정리한 뒤 다시 주우세요.`);
    // 🗺️ 보물 지도 조각을 주우면 (진행 중인 보물 찾기가 없을 때) 바로 지도를 펼침
    if (near.some((g) => g.kind === "cons" && g.key === "mapFragment")) {
      if (!ensureTreasureMapState().hunt) setTimeout(() => startTreasureHunt(true), 700);
      else { showBanner("🗺️ 보물 지도 조각을 챙겼습니다! 지금 찾는 보물을 캐면 다음 지도를 펼칠 수 있어요.", 4000, "ok"); updateTreasureMapUI(true); }
    }
    updateLootPickButton();
    updateHUD();
    saveLocal();
    return got.length;
  }

  // 줍기 연출: 아이템이 캐릭터 쪽으로 빨려 들어감
  function spawnLootPickupFx(g, i = 0) {
    try {
      const a = map.latLngToContainerPoint([g.lat, g.lng]);
      const b = map.latLngToContainerPoint([state.pos.lat, state.pos.lng]);
      const el = document.createElement("img");
      el.className = "gl-fly";
      el.src = groundLootIcon(g);
      el.style.cssText = `left:${a.x}px;top:${a.y - 10}px;transition-delay:${i * 40}ms;`;
      map.getContainer().appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.left = `${b.x}px`;
        el.style.top = `${b.y - 24}px`;
        el.style.transform = "translate(-50%,-50%) scale(0.35)";
        el.style.opacity = "0.2";
      }));
      setTimeout(() => el.remove(), 520 + i * 40);
    } catch (_) {}
  }

  function dropPlayerLootOnDeath() {
    const p = state.player;
    if (!p) return;
    // 🪩 콜로세움 나이트클럽 내부 사망 시 아이템 드랍 절대 금지! (v0.280)
    if (isInNightclubZone(state.pos.lat, state.pos.lng, 20)) return;
    const drops = [];
    ["hpPotion", "soulshot", "arrow"].forEach((k) => {
      const have = Math.floor(p.consumables?.[k] || 0);
      const lose = Math.floor(have * 0.15);
      if (lose > 0) { p.consumables[k] = have - lose; drops.push({ kind: "cons", key: k, qty: lose }); }
    });
    // v0.335: 장착 중인 장비는 사망해도 절대 떨어뜨리지 않음.
    //  - uid 가 없거나 장착 장비와 uid 가 겹치는 아이템은 후보에서 제외 (uid 중복 시 장착 장비가 함께 사라지던 문제 방지)
    //  - 고른 아이템 1개만 객체 기준으로 제거 (uid 필터로 같은 uid 를 모두 지우지 않음)
    const equippedRefs = new Set(Object.values(p.equipment || {}).filter(Boolean));
    const inv = Array.isArray(p.inventory) ? p.inventory : [];
    const loose = inv.filter((it) => it && it.uid && !equippedRefs.has(it.uid) && !equippedRefs.has(it.itemId));
    if (loose.length) {
      const it = loose[Math.floor(Math.random() * loose.length)];
      const idx = inv.indexOf(it);
      if (idx >= 0 && !equippedRefs.has(inv[idx].uid)) {
        inv.splice(idx, 1);
        drops.push({ kind: "gear", itemId: it.itemId, enchant: it.enchant || 0, uid: it.uid });
      }
    }
    if (!drops.length) return;
    spawnGroundLoot(state.pos.lat, state.pos.lng, drops, { ttlMs: GROUND_LOOT_DEATH_TTL_MS, note: "유품" });
    addCombatLog({ category: "hit", icon: "🎒", title: "사망 · 소지품 일부를 떨어뜨림", detail: `${drops.map(groundLootLabel).join(", ")} — 쓰러진 자리에서 10분 안에 주우세요`, lat: state.pos.lat, lng: state.pos.lng, isDanger: true });
  }

  function updateLootPickButton() {
    const btn = $("lootPickBtn");
    if (!btn) return;
    const n = state.player?.created ? getNearbyGroundLoot().length : 0;
    btn.classList.toggle("show", n > 0);
    const c = btn.querySelector(".gl-count");
    if (c) c.textContent = n;
  }

  function groundLootTick() {
    const now = Date.now();
    groundLoot.filter((g) => g.expiresAt <= now).forEach((g) => removeGroundLoot(g.id));
    // 곧 사라질 아이템 깜빡임
    groundLoot.forEach((g) => {
      const el = groundLootMarkers.get(g.id)?.getElement()?.querySelector(".ground-loot");
      if (el) el.classList.toggle("gl-expiring", g.expiresAt - now < 15000);
    });
    // 아이템을 클릭해 걸어간 경우 도착하면 자동 줍기
    if (state.pendingLootPick) {
      const g = groundLoot.find((x) => x.id === state.pendingLootPick);
      if (!g) state.pendingLootPick = null;
      else if (distMeters(state.pos.lat, state.pos.lng, g.lat, g.lng) <= GROUND_LOOT_PICK_RANGE_M) {
        state.pendingLootPick = null;
        pickupNearbyLoot(true);
      }
    }
    updateLootPickButton();
  }

  if ($("lootPickBtn")) $("lootPickBtn").onclick = () => pickupNearbyLoot(true);

  window.addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) return;
    if (e.key === "f" || e.key === "F" || e.key === "ㄹ" || e.code === "KeyF") {
      e.preventDefault();
      pickupNearbyLoot(true);
    }
  });

  function killMonster(m) {
    if (!m || m.dead) return;
    if (m.royalConvoy) { if (m.hp <= 0) m.hp = 1; return; } // 👑 진상품 행렬 유닛의 사망은 서버가 판정
    m.hp = 0;
    m.dead = true;
    if (state.pendingTarget?.kind === "monster" && state.pendingTarget?.id === m.id) {
      state.pendingTarget = null;
    }
    const mk = monsterMarkers.get(m.id);
    monsterMarkers.delete(m.id);
    state.monsters = state.monsters.filter((x) => x.id !== m.id);
    // 몬스터 쓰러짐(사망) 애니메이션 재생 후 부드럽게 소멸!
    if (mk) {
      const el = mk.getElement();
      const img = el?.querySelector("img.wm-sprite-img");
      if (img) {
        try {
          const dieUrl = getSpriteFrameUrl(m.tpl, "death", 4);
          img.src = dieUrl;
          img.classList.add("monster-dying");
          const hpBar = el.querySelector(".wm-hp-bar");
          if (hpBar) hpBar.style.display = "none";
          setTimeout(() => { try { map.removeLayer(mk); } catch (_) {} }, 540);
        } catch (_) {
          try { map.removeLayer(mk); } catch (__) {}
        }
      } else {
        try { map.removeLayer(mk); } catch (_) {}
      }
    }

    // 몬스터 드롭 테이블 (물약 · 골드 토큰 · 마정석 · 강화서 · 보호 주문서 · 일반/보스 레이드 전용 장비)
    const drops = rollMonsterDrop(m.tpl.tier || 1, Boolean(m.tpl?.isBoss));
    if ((myIslandApi?.blessMult?.() || 1) > 1) { // 🌊 바다의 축복: 아이템 드랍 2배 (v0.524)
      for (const k of ["potions", "magicStones", "weaponScrolls", "armorScrolls", "protectScrolls"]) if (drops[k] > 0) drops[k] *= 2;
    }
    const urbanFx = map3dCtrl?.getTerrainFeatureAt?.(m.lat, m.lng);
    const urbanGoldMult = urbanFx?.goldMult || 1.0;
    const totalRawGp = Math.round(((m.tpl.gp || 0) + (drops.bonusGpToken || 0)) * urbanGoldMult);
    const huntTax = payLordTaxIfLandless(totalRawGp, "hunt_tax", m.tileKey);
    const netEarnedGp = Math.max(0, totalRawGp - huntTax.taxGp);
    creditGp(netEarnedGp);
    state.player.gold = (state.player.gold || 0) + m.tpl.gold;
    state.player.totalKills = (state.player.totalKills || 0) + 1;
    // T1 영지 몬스터는 기존 10초 리스폰의 1/2(5초)로 빠르게 리스폰!
    const killTerr = state.territories[m.tileKey];
    if (killTerr && ((killTerr.tier || 1) === 1 || (m.tpl?.tier || 1) === 1)) {
      const respawnKey = m.tileKey;
      setTimeout(() => {
        if (!document.hidden && state.player?.created) ensureTileMonsters(respawnKey);
      }, 5000);
    }
    trackMissionProgress("kill", 1);
    trackMissionProgress("loot", 1);
    addCombatLog({
      category: "kill",
      icon: "🏆",
      title: `${m.tpl.name} 처치`,
      detail: `+${netEarnedGp} 골드${huntTax.taxGp > 0 ? ` (영주상납 -${huntTax.taxGp} 골드)` : ""} · +${m.tpl.exp} EXP`,
      lat: m.lat,
      lng: m.lng
    });

    // 🎁 v0.152: 드롭 아이템은 바닥에 떨어짐 → 걸어가서 줍기(F 키 · 🖐️ 줍기 버튼 · 아이템 클릭)
    const dropParts = [];
    const groundDrops = [];
    if (drops.bonusGpToken > 0) {
      dropParts.push(`🪙토큰+${drops.bonusGpToken}골드`);
    }
    if (huntTax.taxGp > 0) {
      dropParts.push(`🏛️세금-${huntTax.taxGp}골드(${huntTax.lordName})`);
    }
    if (drops.potions > 0) groundDrops.push({ kind: "cons", key: "hpPotion", qty: drops.potions });
    if (drops.magicStones > 0) groundDrops.push({ kind: "cons", key: "magicStone", qty: drops.magicStones });
    if (drops.weaponScrolls > 0) groundDrops.push({ kind: "cons", key: "weaponScroll", qty: drops.weaponScrolls });
    if (drops.armorScrolls > 0) groundDrops.push({ kind: "cons", key: "armorScroll", qty: drops.armorScrolls });
    if (drops.protectScrolls > 0) groundDrops.push({ kind: "cons", key: "protectScroll", qty: drops.protectScrolls });
    if (drops.gearId && ITEM_CATALOG[drops.gearId]) {
      const meta = ITEM_CATALOG[drops.gearId];
      groundDrops.push({ kind: "gear", itemId: meta.id, enchant: 0 });
      if (drops.isBossRare) {
        SFX.enchantOk();
        launchEnchantFireworks(`👑 보스 레이드 희귀 드롭! [${meta.icon} ${meta.name}] 바닥에 떨어졌습니다!! 👑`);
        showBanner(`👑 [보스 레이드 전설 드롭!] ${m.tpl.name}이(가) [${meta.icon} ${meta.name}]을(를) 떨어뜨렸습니다! F 키(또는 🖐️ 줍기)로 주우세요!`, 6500);
      } else {
        showBanner(`🎁 레어 아이템 드롭! [${meta.icon} ${meta.name}]이(가) 바닥에 떨어졌습니다! F 키(또는 🖐️ 줍기)로 주우세요!`, 5000);
      }
    }
    if (groundDrops.length) {
      spawnGroundLoot(m.lat, m.lng, groundDrops, { ttlMs: GROUND_LOOT_TTL_MS, from: m.tpl.name });
      dropParts.push(`🎁 아이템 ${groundDrops.length}종 드롭`);
    }
    // 🪙 콜로세움 나이트클럽 파티 몬스터 처치 시: 댄스플로어 안쪽에만 골드 1~5개씩 소량 분산 드랍 + 3.5초 후 자동 무한 리스폰! (v0.284)
    if (m.isClubMonster) {
      const clubObj = (state.structures || []).find((s) => s && s.type === "NIGHTCLUB" && s.tileKey === m.clubTileKey) || getNightclubAt(m.lat, m.lng, 25);
      const pileCount = 3 + Math.floor(Math.random() * 3); // 3~5더미
      const goldShower = [];
      for (let gi = 0; gi < pileCount; gi++) {
        goldShower.push({ kind: "gold", key: "gold", qty: 1 + Math.floor(Math.random() * 5) }); // 1~5골드씩
      }
      spawnGroundLoot(m.lat, m.lng, goldShower, { ttlMs: GROUND_LOOT_TTL_MS, from: m.tpl.name, spreadMinM: 1.5, spreadMaxM: 5, clampClub: clubObj });
      spawnBurst(m.lat, m.lng, "#facc15", 85);
      SFX.coin?.();
      dropParts.push(`🪙 골드 ${pileCount}더미(1~5G)`);
      const cTk = m.clubTileKey;
      setTimeout(() => {
        if (document.hidden || !state.player?.created) return;
        const cNow = getNightclubAt(state.pos.lat, state.pos.lng, 20);
        if (cNow && cNow.tileKey === cTk && nightclubApi?.isEntered?.(cTk)) {
          ensureNightclubMonsters(cNow);
        }
      }, 3500);
    }

    if (m.crisisKind) { onCrisisMonsterKilled(m); if (m.crisisKind !== "rat") maybeDropTreasureMap(m, 0.006); }
    else if (m.goldGoblin) { onGoldGoblinCaught(m); maybeDropTreasureMap(m, 0.025); }
    else if (m.isClubCarriage) {
      const clubObj = (state.structures || []).find((s) => s && s.type === "NIGHTCLUB" && s.tileKey === m.clubTileKey) || getNightclubAt(m.lat, m.lng, 25);
      const bonusDrops = [];
      for (let i = 0; i < 6; i++) bonusDrops.push({ kind: "gold", key: "gold", qty: 1 + Math.floor(Math.random() * 5) });
      bonusDrops.push({ kind: "cons", key: "magicStone", qty: 1 + (Math.random() < 0.4 ? 1 : 0) });
      spawnGroundLoot(m.lat, m.lng, bonusDrops, { ttlMs: GROUND_LOOT_TTL_MS, from: "클럽 황금마차", spreadMinM: 2, spreadMaxM: 7, clampClub: clubObj });
      SFX.enchantOk();
      launchEnchantFireworks("🪩🛒 클럽 황금 보물마차 격파!! 무대 바닥에 보물이 쏟아졌습니다!! ✨");
    }
    else if (m.treasureCart) { onTreasureCartLooted(m); maybeDropTreasureMap(m, 0.04); }
    else if (!m.isClubMonster) { maybeSpawnGoldGoblin(m); maybeSpawnTreasureCart(m); maybeDropTreasureMap(m); }
    try { oceanVoyageApi?.onPirateKilled?.(m); } catch (_) {}
    const lvUp = gainExp(state.player, m.tpl.exp * (myIslandApi?.blessMult?.() || 1)); // 🌊 바다의 축복 2배 (v0.524)
    SFX.kill();
    spawnBurst(m.lat, m.lng, "#fde047", 75);
    try { fxKill(m.lat, m.lng, m.tpl.isBoss ? "#f97316" : "#fde047", m.tpl.isBoss ? 12 : 5); } catch (_) {}
    const dropTxt = dropParts.length ? ` · ${dropParts.join(" ")}` : "";
    floatText(m.lat, m.lng, `+${m.tpl.gp} 골드${dropTxt}`, "#6ee7b7");
    if (lvUp > 0) {
      showBanner(`🎉 레벨업! LV.${state.player.level} 달성! (자유 스탯 포인트 +${lvUp * 5})`, 4500);
    }
    updateHUD();
    saveLocal();
  }

  // ============================================================
  // Valkyrie Player Rendering & Movement (4방향 애니메이션 + 사망 누운 자세)
  // ============================================================
  // 기마 스프라이트: OpenMMO 3D 말(MAXDESIGN-3D "Horse", CC BY 4.0)을 우/하/상 3방향 × 질주 8프레임으로 렌더.
  // 좌측은 우측을 좌우반전, 상/하는 마지막 좌우 방향(flip)에 맞춰 반전한다.
  const RIDE_IMG_ROOT = "../assets/images/worldmap/mounts/openmmo/";
  const RIDE_RUN_FRAMES = 8;
  function getRideView(dir) {
    return dir === "up" || dir === "down" ? dir : "right";
  }
  function getRideFrameUrl(dir, moving, tick) {
    const view = getRideView(dir);
    return moving
      ? `${RIDE_IMG_ROOT}ride_${view}_run_${((tick % RIDE_RUN_FRAMES) + RIDE_RUN_FRAMES) % RIDE_RUN_FRAMES}.webp`
      : `${RIDE_IMG_ROOT}ride_${view}_idle.webp`;
  }
  function isRideFlipped(dir, flip) {
    return dir === "left" || ((dir === "up" || dir === "down") && !!flip);
  }
  function getRideClass(dir, flip, moving, extra = "") {
    return `mounted-sprite ride-${getRideView(dir)}${isRideFlipped(dir, flip) ? " ride-flip" : ""}${moving ? " galloping" : " ride-idle"}${extra ? " " + extra : ""}`;
  }
  // 🐎 8방향 기마 (적용자: Claude, v0.311): e·ne·n·nw·w·sw·s·se. 왼쪽 3방향은 오른쪽 시트를 반전.
  function getMoveDir8(dLat, dLng) {
    const dx = dLng * Math.cos(((state.pos?.lat || 37) * Math.PI) / 180);
    if (!dx && !dLat) return null;
    const a = (Math.atan2(dLat, dx) * 180) / Math.PI; // 0 = 동, 90 = 북
    return ["e", "ne", "n", "nw", "w", "sw", "s", "se"][((Math.round(a / 45) % 8) + 8) % 8];
  }
  function rideDir8(dir8, dir, flip) {
    if (dir8) return dir8;
    if (dir === "left") return "w";
    if (dir === "up") return flip ? "nw" : "ne";
    if (dir === "down") return flip ? "sw" : "se";
    return "e";
  }
  function getRideClass8(d8, moving, extra = "") {
    const fl = d8 === "w" || d8 === "nw" || d8 === "sw";
    return `mounted-sprite ride8-${d8}${fl ? " ride-flip" : ""}${moving ? " galloping" : " ride-idle"}${extra ? " " + extra : ""}`;
  }

  // 공성 병기: Kenney Castle/Pirate Kit(CC0) 3D 모델 렌더 — 우/하/상 × 이동 4 + 발사 3 프레임, 좌는 우 반전
  const SIEGE_IMG_ROOT = "../assets/images/worldmap/siege/";
  function getSiegeFrameUrl(type, dir, anim, tick, fireUntil, now) {
    const kind = type === "CATAPULT" ? "catapult" : "cannon";
    const view = dir === "up" || dir === "down" ? dir : "right";
    if (now < (fireUntil || 0)) {
      const i = Math.min(2, Math.max(0, Math.floor((1 - (fireUntil - now) / 440) * 3)));
      return `${SIEGE_IMG_ROOT}${kind}_${view}_fire_${i}.webp`;
    }
    const i = anim === "walk" ? ((tick % 4) + 4) % 4 : 0;
    return `${SIEGE_IMG_ROOT}${kind}_${view}_roll_${i}.webp`;
  }

  // ============================================================
  // 수심 시스템 (얕은 물=도보·기마 통과 / 깊은 물=배 전용) — 적용자: Claude
  // ============================================================
  function getDepthAtPoint(lat, lng) {
    // 🏴‍☠️ 해골 보물섬은 바다 한가운데지만 상륙 가능한 땅으로 취급
    if (isTreasureIsleLand(lat, lng)) return "land";
    // 🏝️ 마이 아일랜드(내 섬·방문 허용한 길드원 섬)도 상륙 가능한 땅 (v0.524)
    if (myIslandApi?.isIslandLand?.(lat, lng)) return "land";
    const key = latLngToTile(lat, lng, TILE_ZOOM).key;
    const terr = state.territories[key];
    return getWaterDepthAt(getCachedWaterPaths(key), lat, lng, terr?.terrainType || "LAND");
  }

  function playerHasBoat() {
    // ⛵ 오직 조선소에서 제작한 대양 범선(oceanState.hasShip) 보유 유저만 바다 항해 가능! (무역선·고깃배는 항구 배당 전용)
    return Boolean(state.player?.oceanState?.hasShip);
  }

  function getBoatFrameUrl(dir, tick) {
    // ⛵ 관리자·일반 유저 모두 동일한 4단계 진화 범선 에셋(getShipSpriteUrl)으로 완전 통일!
    return getShipSpriteUrl(dir, tick, state.player?.oceanState?.shipLevel || 1);
  }

  // 지도 수심 표시: 물가 얕은 띠(밝은 청록) + 깊은 수면(짙은 남색)
  let depthLayer = null;
  const depthStyled = []; // { layer, widthM }
  function metersPerPixel() {
    return (156543.03392 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / Math.pow(2, map.getZoom());
  }
  function offsetPathM(path, offM) {
    // 진행 방향 오른쪽(+)/왼쪽(-)으로 offM 미터 평행 이동한 좌표열
    const out = [];
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      const kx = 111320 * Math.cos((path[i].lat * Math.PI) / 180);
      const dx = (b.lng - a.lng) * kx, dy = (b.lat - a.lat) * 111320;
      const len = Math.hypot(dx, dy) || 1;
      const nx = dy / len, ny = -dx / len; // 오른쪽 법선
      out.push([path[i].lat + (ny * offM) / 111320, path[i].lng + (nx * offM) / kx]);
    }
    return out;
  }
  function signedAreaM(path) {
    let a = 0;
    for (let i = 0; i < path.length - 1; i++) a += path[i].lng * path[i + 1].lat - path[i + 1].lng * path[i].lat;
    return a; // > 0 : 반시계(왼쪽이 안쪽)
  }
  function restyleDepthOverlay() {
    const mpp = metersPerPixel();
    depthStyled.forEach(({ layer, widthM }) => layer.setStyle({ weight: Math.max(2, widthM / mpp) }));
  }
  function renderDepthOverlay(tileKey, paths) {
    if (!depthLayer) {
      depthLayer = L.layerGroup().addTo(map);
      map.on("zoomend", restyleDepthOverlay);
    }
    depthLayer.clearLayers();
    depthStyled.length = 0;
    const W = WATER_DEPTH;
    const SHALLOW_COLOR = "#5eead4";
    const DEEP_COLOR = "#0b2a5b";
    for (const path of paths) {
      if (!path || path.length < 2) continue;
      const kind = path[0].k || null;
      const first = path[0], last = path[path.length - 1];
      const closed = path.length >= 4 && distMeters(first.lat, first.lng, last.lat, last.lng) < 40;
      const ll = path.map((pt) => [pt.lat, pt.lng]);
      if (kind === "coast") {
        const band = L.polyline(offsetPathM(path, W.SHALLOW_EDGE_M / 2), { color: SHALLOW_COLOR, opacity: 0.38, lineCap: "butt", lineJoin: "round", interactive: false });
        depthLayer.addLayer(band); depthStyled.push({ layer: band, widthM: W.SHALLOW_EDGE_M });
        const deep = L.polyline(offsetPathM(path, W.SHALLOW_EDGE_M + 60), { color: DEEP_COLOR, opacity: 0.32, lineCap: "butt", lineJoin: "round", interactive: false });
        depthLayer.addLayer(deep); depthStyled.push({ layer: deep, widthM: 120 });
      } else if (closed && (kind === "water" || kind === null)) {
        depthLayer.addLayer(L.polygon(ll, { stroke: false, fillColor: DEEP_COLOR, fillOpacity: 0.3, interactive: false }));
        const inward = signedAreaM(path) > 0 ? -1 : 1; // 반시계면 왼쪽(-)이 안쪽
        const band = L.polyline(offsetPathM(path, inward * W.SHALLOW_EDGE_M / 2), { color: SHALLOW_COLOR, opacity: 0.42, lineCap: "butt", lineJoin: "round", interactive: false });
        depthLayer.addLayer(band); depthStyled.push({ layer: band, widthM: W.SHALLOW_EDGE_M });
      } else {
        const lim = kind === "river" ? W.RIVER_LINE_M : W.STREAM_M;
        const band = L.polyline(ll, { color: SHALLOW_COLOR, opacity: 0.35, lineCap: "round", lineJoin: "round", interactive: false });
        depthLayer.addLayer(band); depthStyled.push({ layer: band, widthM: lim * 2 });
      }
    }
    restyleDepthOverlay();
  }
  function getMoveDirection(dLat, dLng) {
    if (Math.abs(dLat) > Math.abs(dLng) * 1.15) {
      return dLat >= 0 ? "up" : "down";
    }
    return dLng < 0 ? "left" : "right";
  }

  // 임의 캐릭터(다른 유저 등)의 직업·성별 지도 스프라이트
  function getClassSpriteUrlFor(look, animName, tick) {
    const omo = getMapFrameUrl(look, animName, tick);
    if (omo) return omo;
    const cls = VALKYRIE_CLASSES[look?.charClass] || VALKYRIE_CLASSES.valkyrie_knight;
    const isMale = look?.gender === "male";
    if (cls.spriteKind === "knight") return getGuardFrameUrl(isMale ? 7 : 1, animName === "run" ? "walk" : animName, tick, isMale ? "GUARD_PALADIN" : "GUARD");
    if (cls.spriteKind === "hero") return isMale ? cls.maleImg : cls.femaleImg;
    if (isMale && cls.maleImg) return cls.maleImg;
    return getSpriteFrameUrl(ASSETS.valkyrie, animName, tick);
  }

  function getPlayerClassSpriteUrl(animName, tick) {
    const p = state.player;
    const omoFrame = getMapFrameUrl(p, animName, tick);
    if (omoFrame) return omoFrame;
    const cls = VALKYRIE_CLASSES[p?.charClass] || VALKYRIE_CLASSES.valkyrie_knight;
    const isMale = p?.gender === "male";
    if (cls.spriteKind === "knight") {
      return getGuardFrameUrl(isMale ? 7 : 1, animName === "run" ? "walk" : animName, tick, isMale ? "GUARD_PALADIN" : "GUARD");
    }
    if (cls.spriteKind === "hero") {
      return isMale ? cls.maleImg : cls.femaleImg;
    }
    if (isMale && cls.maleImg) return cls.maleImg;
    return getSpriteFrameUrl(ASSETS.valkyrie, animName, tick);
  }

  // 성향 왕관 색상 계산: PvP 많이 할수록 빨간색(#ef4444), 몬스터 사냥 많이 할수록 파란색(#2563eb)
  function getAlignmentCrownStyle() {
    const pveKills = Number(state.player?.totalKills || 0);
    const pvpHits = Number(state.player?.totalPvpKills || 0);
    const notoriety = Number(getBounty(state.userId)?.notoriety || 0);
    const pvpScore = pvpHits * 8 + notoriety * 2;
    const net = pvpScore - pveKills; // > 0 빨간색(PvP), < 0 파란색(PvE)

    const lerpRgb = (a, b, t) => `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
    // 중립: 로열 골드 (3단 메탈릭 그라데이션)
    const goldL = [254, 249, 195], goldM = [245, 158, 11], goldD = [180, 83, 9];
    const redL  = [254, 202, 202], redM  = [239, 68, 68],  redD  = [153, 27, 27];
    const blueL = [224, 242, 254], blueM = [56, 189, 248], blueD = [29, 78, 216];

    let light = lerpRgb(goldL, goldL, 0);
    let mid = lerpRgb(goldM, goldM, 0);
    let dark = lerpRgb(goldD, goldD, 0);
    let gem = "#ffffff";
    let glow = "rgba(250,204,21,0.72)";

    if (net > 0) {
      const t = Math.min(1, net / 50);
      light = lerpRgb(goldL, redL, t);
      mid = lerpRgb(goldM, redM, t);
      dark = lerpRgb(goldD, redD, t);
      gem = t > 0.3 ? "#fecdd3" : "#ffffff";
      glow = `rgba(239,68,68,${(0.55 + t * 0.4).toFixed(2)})`;
    } else if (net < 0) {
      const t = Math.min(1, (-net) / 50);
      light = lerpRgb(goldL, blueL, t);
      mid = lerpRgb(goldM, blueM, t);
      dark = lerpRgb(goldD, blueD, t);
      gem = t > 0.3 ? "#e0f2fe" : "#ffffff";
      glow = `rgba(56,189,248,${(0.55 + t * 0.4).toFixed(2)})`;
    }
    return { color: mid, light, mid, dark, gem, glow };
  }

  function buildAlignmentCrownHtml() {
    const st = getAlignmentCrownStyle();
    return `<svg class="align-crown" viewBox="0 0 32 22" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.55)) drop-shadow(0 0 7px ${st.glow});" aria-hidden="true"><defs><linearGradient id="alignCrownGrad" x1="0" y1="0" x2="0" y2="1"><stop class="ac-s1" offset="0%" stop-color="${st.light}"/><stop class="ac-s2" offset="55%" stop-color="${st.mid}"/><stop class="ac-s3" offset="100%" stop-color="${st.dark}"/></linearGradient></defs><path d="M5 17.5 L3.2 8.2 C3.1 7.6 3.8 7.3 4.3 7.7 L10.2 12.2 L15.4 3.4 C15.7 2.9 16.3 2.9 16.6 3.4 L21.8 12.2 L27.7 7.7 C28.2 7.3 28.9 7.6 28.8 8.2 L27 17.5 C26.9 18.1 26.4 18.5 25.8 18.5 L6.2 18.5 C5.6 18.5 5.1 18.1 5 17.5 Z" fill="url(#alignCrownGrad)" stroke="rgba(255,255,255,0.68)" stroke-width="0.65" stroke-linejoin="round"/><rect x="6.5" y="18.6" width="19" height="1.9" rx="0.95" fill="url(#alignCrownGrad)" stroke="rgba(255,255,255,0.5)" stroke-width="0.45"/><polygon class="ac-gem" points="16,9.8 18.1,13 16,15.6 13.9,13" fill="${st.gem}" opacity="0.95"/><circle cx="16" cy="2.6" r="1.25" fill="${st.light}"/><circle cx="3.6" cy="7.2" r="0.95" fill="${st.light}"/><circle cx="28.4" cy="7.2" r="0.95" fill="${st.light}"/></svg>`;
  }

  function buildPlayerIcon() {
    // 사망 시 완전히 누운 상태(마지막 die 프레임 + 88도 누움) 유지!
    if (state.isDead) {
      const deadUrl = getPlayerClassSpriteUrl("die", 5);
      return L.divIcon({
        className: "",
        html: `
          <div class="wm-marker" style="pointer-events:none;">
            <img class="wm-sprite-img dead-lying${/^(blob|data):/.test(deadUrl) ? " omo-dead" : ""}" src="${deadUrl}" style="width:48px;height:48px;" alt="사망한 캐릭터" />
            <div class="wm-name-plate boss">💀 ${state.player?.charName || "발키리"} (사망)</div>
          </div>
        `,
        iconSize: [72, 62],
        iconAnchor: [36, 46]
      });
    }

    if (oceanVoyageApi?.isSailing?.()) {
      const os = ensureOceanState(state.player);
      const stMeta = getShipStageMeta(os?.shipLevel || 1);
      const shipUrl = getShipSpriteUrl(state.pos.dir || "right", animTick, os?.shipLevel || 1);
      const flipShip = (state.pos.dir === "left" || state.pos.flip) && state.pos.dir !== "up" && state.pos.dir !== "down" ? "transform:scaleX(-1);" : "";
      return L.divIcon({
        className: "",
        html: `
          <div class="wm-marker" style="pointer-events:none;">
            <img class="wm-sprite-img" src="${shipUrl}" style="width:118px;height:112px;${flipShip}filter:drop-shadow(0 0 12px ${stMeta.aura});" alt="${stMeta.name}" />
            <div class="wm-name-plate" style="border-color:${stMeta.trim};color:#bae6fd;">${stMeta.icon} Lv.${os?.shipLevel || 1} ${state.player?.charName || "영주"}</div>
          </div>
        `,
        iconSize: [132, 126],
        iconAnchor: [66, 88]
      });
    }

    const url = getPlayerClassSpriteUrl(state.pos.anim, animTick);
    const flipStyle = state.pos.flip ? "transform:scaleX(-1);" : "";
    const dirCls = `dir-${state.pos.dir || (state.pos.flip ? "left" : "right")}`;
    const hasGreen = Date.now() < (state.player?.greenBuffUntil || 0);
    const buffGlow = hasGreen
      ? "filter:drop-shadow(0 0 10px #22c55e);"
      : isInGpsLocalBuff() ? "filter:drop-shadow(0 0 10px #facc15);" : "";
    const isMoving = state.pos.targetLat !== null;
    const crownHtml = buildAlignmentCrownHtml();

    // 💃 콜로세움 나이트클럽 내부 여성 캐릭터: 무장·장비 해제 → 파티 댄스복 발키리 스프라이트로 리듬 댄스! (v0.277)
    if (!state.isDead && isInNightclubZone(state.pos.lat, state.pos.lng, 8) && (state.player?.gender || "female") === "female") {
      return L.divIcon({
        className: "",
        html: `
          <div class="wm-marker nc-club-dance" style="pointer-events:none;">
            ${crownHtml}
            <img class="wm-sprite-img" src="/assets/images/worldmap/characters/valkyrie/club_dancer.png" style="width:54px;height:54px;object-fit:contain;filter:drop-shadow(0 0 10px rgba(232,121,249,0.92)) drop-shadow(0 3px 3px rgba(0,0,0,0.7));${flipStyle}" alt="클럽 댄서" />
            <div class="wm-name-plate player" style="border-color:#e879f9;color:#f5d0fe;">💃 ${state.player?.charName || "발키리"} (클럽 댄스)</div>
          </div>
        `,
        iconSize: [78, 72],
        iconAnchor: [39, 56]
      });
    }

    if (state.player?.sailing) {
      return L.divIcon({
        className: "",
        html: `
          <div class="wm-marker" style="pointer-events:none;">
            ${crownHtml}
            <img class="boat-sprite" src="${getBoatFrameUrl(state.pos.dir, animTick)}" style="${flipStyle}" alt="배" />
            <div class="wm-name-plate player">⛵ ${state.player?.charName || "발키리"} LV.${state.player?.level || 1}</div>
          </div>
        `,
        iconSize: [80, 76],
        iconAnchor: [40, 56]
      });
    }

    if (state.player?.dragonMounted && !state.isDead) {
      return L.divIcon({
        className: "",
        html: `
          <div class="wm-marker dragon-mount-marker" style="pointer-events:none;">
            ${crownHtml}
            <div class="dragon-mount" style="--dh-rot:${dragonHeading.rot}deg;--dh-sx:${dragonHeading.lastLat == null ? (state.pos.flip ? -1 : 1) : dragonHeading.sx};">
              <img class="dragon-body" src="${getDragonMountFrameUrl(animTick)}" alt="드래곤" />
              <img class="dragon-rider" src="${getDragonRiderUrl(state.player) || getPlayerClassSpriteUrl("idle", animTick)}" alt="기수" onerror="this.onerror=null;this.classList.add('fallback');" />
            </div>
            <div class="wm-name-plate player">🐉 ${state.player?.charName || "발키리"} LV.${state.player?.level || 1}</div>
          </div>
        `,
        iconSize: [104, 92],
        iconAnchor: [52, 72]
      });
    }

    if (state.player?.mounted && royalConvoyApi?.mountSkinOn?.()) {
      const rDir = state.pos.dir || (state.pos.flip ? "left" : "right");
      return L.divIcon({
        className: "",
        html: `${crownHtml}${royalConvoyApi.buildMountHtml(rDir, state.pos.flip, isMoving, `🐎 ${state.player?.charName || "발키리"} LV.${state.player?.level || 1}${royalConvoyApi.titleTag()}`)}`,
        iconSize: [120, 86],
        iconAnchor: [60, 66]
      });
    }

    if (state.player?.mounted) {
      const mDir = state.pos.dir || (state.pos.flip ? "left" : "right");
      const mDir8 = rideDir8(state.pos.dir8, mDir, state.pos.flip);
      const rUrl = getRiderFrameUrl(state.player, mDir8, isMoving, animTick);
      const mUrl = rUrl || getRideFrameUrl(mDir, isMoving, animTick);
      const mCls = rUrl ? getRideClass8(mDir8, isMoving, hasGreen ? "green-aura" : "") : getRideClass(mDir, state.pos.flip, isMoving, hasGreen ? "green-aura" : "");
      const hasBless = Boolean(state.player?.cathedralBlessingUntil && state.player.cathedralBlessingUntil > Date.now());
      return L.divIcon({
        className: "",
        html: `
          <div class="wm-marker${hasBless ? " blessed-aura" : ""}" style="pointer-events:none;">
            ${crownHtml}
            <img class="${mCls}" src="${mUrl}" alt="기마 발키리" />
            <div class="wm-name-plate player">🐴 ${state.player?.charName || "발키리"} LV.${state.player?.level || 1}${royalConvoyApi?.titleTag?.() || ""}${hasGreen ? " 🧪" : ""}${hasBless ? " ⛪" : ""}</div>
          </div>
        `,
        iconSize: [72, 68],
        iconAnchor: [36, 52]
      });
    }

    const hasBless = Boolean(state.player?.cathedralBlessingUntil && state.player.cathedralBlessingUntil > Date.now());
    return L.divIcon({
      className: "",
      html: `
        <div class="wm-marker${hasBless ? " blessed-aura" : ""}" style="pointer-events:none;">
          ${crownHtml}
          <img class="wm-sprite-img" src="${url}" style="${/^(blob|data):/.test(url) ? "width:58px;height:58px;margin-top:-14px;" : "width:42px;height:42px;"}${flipStyle}${buffGlow}" alt="발키리" />
          <div class="wm-name-plate player">${state.player?.charName || "발키리"} LV.${state.player?.level || 1}${royalConvoyApi?.titleTag?.() || ""}${hasGreen ? " 🧪" : ""}${hasBless ? " ⛪" : ""}</div>
        </div>
      `,
      iconSize: [72, 62],
      iconAnchor: [36, 46]
    });
  }

  // 🐉 드래곤 진행 방향 추적 (v0.481): 머리가 항상 날아가는 방향을 향하도록
  //  - 실제 이동량(없으면 이동 목표)으로 화면상 진행 각도를 구해 부드럽게 보간
  //  - 좌우 반전은 히스테리시스로 처리해 수직 비행 중 깜빡이지 않게, 기울기는 ±55°로 제한
  //  - 정지·공격 중에는 공격 대상 쪽(state.pos.flip)을 보며 수평으로 천천히 복귀
  const dragonHeading = { vx: 1, vy: 0, lastLat: null, lastLng: null, rot: 0, sx: 1 };
  function resetDragonHeading() {
    dragonHeading.lastLat = null;
    dragonHeading.lastLng = null;
  }
  function updateDragonHeading() {
    const h = dragonHeading;
    const lat = state.pos.lat, lng = state.pos.lng;
    const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
    if (h.lastLat == null) {
      h.lastLat = lat; h.lastLng = lng;
      h.sx = state.pos.flip ? -1 : 1;
      h.vx = h.sx; h.vy = 0; h.rot = 0;
      return h;
    }
    let mx = (lng - h.lastLng) * cosLat;
    let my = -(lat - h.lastLat);
    h.lastLat = lat; h.lastLng = lng;
    let moving = Math.hypot(mx, my) > 2e-8;
    if (!moving && state.pos.targetLat != null && state.pos.targetLng != null) {
      mx = (state.pos.targetLng - lng) * cosLat;
      my = -(state.pos.targetLat - lat);
      moving = Math.hypot(mx, my) > 2e-8;
    }
    if (moving) {
      const len = Math.hypot(mx, my);
      h.vx = h.vx * 0.7 + (mx / len) * 0.3;
      h.vy = h.vy * 0.7 + (my / len) * 0.3;
    } else {
      const want = state.pos.flip ? -1 : 1;
      h.vx = h.vx * 0.88 + want * 0.12;
      h.vy *= 0.88;
    }
    const ang = Math.atan2(h.vy, h.vx);
    const c = Math.cos(ang);
    if (c > 0.22) h.sx = 1;
    else if (c < -0.22) h.sx = -1;
    let rot = h.sx > 0 ? ang : ang - Math.PI;
    while (rot > Math.PI) rot -= Math.PI * 2;
    while (rot < -Math.PI) rot += Math.PI * 2;
    const MAX = (55 * Math.PI) / 180;
    rot = Math.max(-MAX, Math.min(MAX, rot));
    h.rot = Math.round((rot * 180) / Math.PI);
    return h;
  }
  function applyDragonHeading(wrap) {
    if (!wrap) return;
    const h = updateDragonHeading();
    const rotV = `${h.rot}deg`;
    const sxV = String(h.sx);
    if (wrap.style.getPropertyValue("--dh-rot") !== rotV) wrap.style.setProperty("--dh-rot", rotV);
    if (wrap.style.getPropertyValue("--dh-sx") !== sxV) wrap.style.setProperty("--dh-sx", sxV);
    if (wrap.classList.contains("flip")) wrap.classList.remove("flip");
  }

  let lastPlayerVisualMode = null;
  function updatePlayerMarkerInPlace() {
    if (!playerMarker) return;
    if (!state.player?.oceanState?.hasShip && state.player?.sailing) {
      state.player.sailing = false;
    }
    const isOceanShip = Boolean(oceanVoyageApi?.isSailing?.());
    const mode = state.isDead ? "dead"
      : state.player?.dragonMounted ? "dragon"
      : isOceanShip ? "ocean_ship"
      : (state.player?.sailing && state.player?.oceanState?.hasShip) ? "boat"
      : (state.player?.mounted ? "mounted" : "foot");
    const el = playerMarker.getElement();
    if (!el || mode !== lastPlayerVisualMode) {
      lastPlayerVisualMode = mode;
      playerMarker.setIcon(buildPlayerIcon());
      return;
    }
    if (mode === "dragon") {
      const body = el.querySelector(".dragon-body");
      const rider = el.querySelector(".dragon-rider");
      const wrap = el.querySelector(".dragon-mount");
      if (!body || !rider || !wrap) { playerMarker.setIcon(buildPlayerIcon()); return; }
      const bUrl = getDragonMountFrameUrl(animTick);
      if (body.getAttribute("src") !== bUrl) body.src = bUrl;
      if (rider.classList.contains("fallback")) {
        // 기수 렌더 이미지가 없는 외형: 기존 도보 스프라이트로 대체
        const rUrl = getPlayerClassSpriteUrl("idle", animTick);
        if (rider.getAttribute("src") !== rUrl) rider.src = rUrl;
      }
      applyDragonHeading(wrap);
      wrap.classList.toggle("flying", state.pos.targetLat !== null);
      return;
    }
    const img = el.querySelector("img");
    const plate = el.querySelector(".wm-name-plate");
    if (!img) {
      playerMarker.setIcon(buildPlayerIcon());
      return;
    }
    if (mode === "dead") return; // 누운 사망 상태 유지
    // 성향 왕관 색상 실시간 업데이트 (3단 메탈릭 그라데이션: PvP 많을수록 루비 레드 · 몬스터 처치 많을수록 사파이어 블루)
    const crownSvg = el.querySelector(".align-crown");
    if (crownSvg) {
      const cs = getAlignmentCrownStyle();
      crownSvg.style.filter = `drop-shadow(0 2px 4px rgba(0,0,0,0.55)) drop-shadow(0 0 7px ${cs.glow})`;
      const s1 = crownSvg.querySelector(".ac-s1");
      const s2 = crownSvg.querySelector(".ac-s2");
      const s3 = crownSvg.querySelector(".ac-s3");
      const gem = crownSvg.querySelector(".ac-gem");
      if (s1 && s1.getAttribute("stop-color") !== cs.light) s1.setAttribute("stop-color", cs.light);
      if (s2 && s2.getAttribute("stop-color") !== cs.mid) s2.setAttribute("stop-color", cs.mid);
      if (s3 && s3.getAttribute("stop-color") !== cs.dark) s3.setAttribute("stop-color", cs.dark);
      if (gem && gem.getAttribute("fill") !== cs.gem) gem.setAttribute("fill", cs.gem);
      crownSvg.querySelectorAll("circle").forEach((c) => {
        if (c.getAttribute("fill") !== cs.light) c.setAttribute("fill", cs.light);
      });
    }
    const myChamp = getSeasonChampion(state.userId);
    const wmEl = el.querySelector(".wm-marker");
    if (wmEl) {
      wmEl.classList.toggle("champ", Boolean(myChamp));
      [1, 2, 3].forEach((r) => wmEl.classList.toggle(`champ-r${r}`, myChamp?.rank === r));
    }
    if (wmEl) wmEl.classList.toggle("wanted", Boolean(getBounty(state.userId)?.wanted) && mode !== "boat");
    const champPrefix = `${getBounty(state.userId)?.wanted ? "💀 " : ""}${myChamp ? `${myChamp.title} ` : ""}`;
    const wm = el.querySelector(".wm-marker");
    if (wm) {
      const wade = mode !== "boat" && (state.pos.depth === "shallow" || state.pos.depth === "deep");
      wm.classList.toggle("in-water", wade);
      wm.classList.toggle("in-water-ride", wade && mode === "mounted");
      wm.classList.toggle("in-water-deep", wade && state.pos.depth === "deep");
      wm.classList.toggle("blessed-aura", Boolean(state.player?.cathedralBlessingUntil && state.player.cathedralBlessingUntil > Date.now()));
    }
    if (mode === "ocean_ship") {
      const os = ensureOceanState(state.player);
      const stMeta = getShipStageMeta(os?.shipLevel || 1);
      const shipUrl = getShipSpriteUrl(state.pos.dir || "right", animTick, os?.shipLevel || 1);
      const is3d = Boolean(window.__mwIsShip3dActive?.());
      if (img.getAttribute("src") !== shipUrl) img.src = shipUrl;
      img.style.width = "72px";
      img.style.height = "68px";
      img.style.opacity = is3d ? "0" : "1";
      img.style.filter = `drop-shadow(0 0 12px ${stMeta.aura})`;
      img.style.transform = (state.pos.dir === "left" || state.pos.flip) && state.pos.dir !== "up" && state.pos.dir !== "down" ? "scaleX(-1)" : "";
      if (plate) {
        const txt = `${stMeta.icon} Lv.${os?.shipLevel || 1} ${champPrefix}${state.player?.charName || "영주"}`;
        if (plate.textContent !== txt) plate.textContent = txt;
      }
      return;
    }
    if (mode === "boat") {
      const bUrl = getBoatFrameUrl(state.pos.dir, animTick);
      if (img.getAttribute("src") !== bUrl) img.src = bUrl;
      img.style.transform = state.pos.flip ? "scaleX(-1)" : "";
      if (plate) {
        const txt = `⛵ ${champPrefix}${state.player?.charName || "발키리"} LV.${state.player?.level || 1}`;
        if (plate.textContent !== txt) plate.textContent = txt;
      }
      return;
    }

    const hasGreen = Date.now() < (state.player?.greenBuffUntil || 0);
    const isMoving = state.pos.targetLat !== null;
    if (mode === "mounted") {
      const mDir = state.pos.dir || (state.pos.flip ? "left" : "right");
      const mDir8 = rideDir8(state.pos.dir8, mDir, state.pos.flip);
      const isMountAttacking = state.pos.anim === "attack" && Date.now() < (state.pos.animUntil || 0);
      const rideActive = isMoving || isMountAttacking;
      const rUrl = getRiderFrameUrl(state.player, mDir8, rideActive, animTick);
      const mUrl = rUrl || getRideFrameUrl(mDir, rideActive, animTick);
      if (img.getAttribute("src") !== mUrl) img.src = mUrl;
      const nextCls = rUrl ? getRideClass8(mDir8, rideActive, hasGreen ? "green-aura" : "") : getRideClass(mDir, state.pos.flip, rideActive, hasGreen ? "green-aura" : "");
      if (img.className !== nextCls) img.className = nextCls;
    } else {
      if (oceanVoyageApi?.isSailing?.()) {
        const shipUrl = getShipSpriteUrl(state.pos.dir || "right", animTick);
        if (img.getAttribute("src") !== shipUrl) img.src = shipUrl;
        img.style.width = "68px";
        img.style.height = "68px";
        img.style.transform = (state.pos.dir === "left" || state.pos.flip) && state.pos.dir !== "up" && state.pos.dir !== "down" ? "scaleX(-1)" : "";
      } else {
        const url = getPlayerClassSpriteUrl(state.pos.anim, animTick);
        if (img.getAttribute("src") !== url) img.src = url;
        const omoBig = /^(blob|data):/.test(url); // omo-big
        const sz = omoBig ? "58px" : "42px";
        if (img.style.width !== sz) { img.style.width = sz; img.style.height = sz; img.style.marginTop = omoBig ? "-14px" : ""; }
        const breatheCls = state.pos.anim === "idle" ? "alive-breathe" : "";
        const nextCls = `wm-sprite-img ${breatheCls}`.trim();
        if (img.className !== nextCls) img.className = nextCls;
        img.style.transform = state.pos.flip ? "scaleX(-1)" : "";
      }
    }
    if (plate) {
      const prefix = mode === "mounted" ? "🐴 " : "";
      const txt = `${prefix}${champPrefix}${state.player?.charName || "발키리"} LV.${state.player?.level || 1}${hasGreen ? " 🧪" : ""}`;
      if (plate.textContent !== txt) plate.textContent = txt;
    }
  }

  function launchEnchantFireworks(bannerText = "✨ 인챈트 강화 대성공!! ✨") {
    const banner = document.createElement("div");
    banner.className = "enchant-celeb-banner";
    banner.textContent = bannerText;
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 1950);

    const canvas = document.createElement("canvas");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:9999;pointer-events:none;";
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) { canvas.remove(); return; }
    ctx.scale(dpr, dpr);

    const palette = ["#fde047", "#f97316", "#38bdf8", "#f472b6", "#34d399", "#c084fc", "#ffffff"];
    const particles = [];
    const spawnBurstAt = (cx, cy, count = 56) => {
      const baseColor = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
        const spd = 2.2 + Math.random() * 5.8;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          life: 1.0,
          decay: 0.015 + Math.random() * 0.014,
          size: 2.2 + Math.random() * 3.0,
          color: Math.random() < 0.35 ? "#ffffff" : (Math.random() < 0.6 ? baseColor : palette[Math.floor(Math.random() * palette.length)])
        });
      }
    };

    // 7연발 화려한 축하 폭죽 시퀀스
    const bursts = [
      [0,    W * 0.50, H * 0.32, 70],
      [160,  W * 0.28, H * 0.38, 54],
      [260,  W * 0.72, H * 0.36, 54],
      [440,  W * 0.40, H * 0.24, 60],
      [560,  W * 0.62, H * 0.26, 60],
      [780,  W * 0.32, H * 0.52, 50],
      [900,  W * 0.68, H * 0.50, 50]
    ];
    bursts.forEach(([delay, bx, by, cnt]) => {
      setTimeout(() => spawnBurstAt(bx, by, cnt), delay);
    });

    const startAt = performance.now();
    function step(ts) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= 0.975;
        p.vy = p.vy * 0.975 + 0.095;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (ts - startAt < 2350 || particles.length > 0) {
        requestAnimationFrame(step);
      } else {
        canvas.remove();
      }
    }
    requestAnimationFrame(step);
  }

  function spawnDustPuff(lat, lng) {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const el = document.createElement("div");
    el.className = "dust-puff";
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y + 8}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 480);
  }

  function preloadCoreSprites() {
    const urls = [...["right", "down", "up"].flatMap((v) => [getRideFrameUrl(v, false, 0), ...Array.from({ length: RIDE_RUN_FRAMES }, (_, i) => getRideFrameUrl(v, true, i)), ...["MOBILE_CANNON", "CATAPULT"].flatMap((t) => [0, 1, 2, 3].map((i) => getSiegeFrameUrl(t, v, "walk", i, 0, 0)))]), ...ASSETS.ships];
    ["idle", "walk", "run", "attack", "die"].forEach((a) => {
      const cfg = ASSETS.valkyrie.anims[a];
      if (!cfg) return;
      for (let i = 0; i < cfg.frames; i++) urls.push(getSpriteFrameUrl(ASSETS.valkyrie, a, i));
    });
    ["GUARD", "GUARD_AXE", "GUARD_PALADIN"].forEach((gt) => {
      ["idle", "walk", "attack"].forEach((a) => {
        for (let i = 0; i < 10; i++) urls.push(getGuardFrameUrl(1, a, i, gt));
      });
    });
    urls.forEach((u) => { const im = new Image(); im.src = u; });
  }

  function ensurePlayerMarker() {
    if (!playerMarker) {
      playerMarker = L.marker([state.pos.lat, state.pos.lng], {
        icon: buildPlayerIcon(),
        interactive: false,
        zIndexOffset: 900
      }).addTo(map);
    }
  }

  function moveValkyrieTo(lat, lng) {
    if (walkBlocksTarget(lat, lng)) {
      state.pendingTarget = null;
      return;
    }
    if (dupSessionBlocked || state.isDead || (state.player && state.player.hp <= 0)) {
      state.pos.targetLat = null;
      state.pos.targetLng = null;
      state.pendingTarget = null;
      return;
    }
    const curTile = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
    const targetTile = latLngToTile(lat, lng, TILE_ZOOM);
    const nearActiveRaid = Boolean(
      activeWorldBoss && activeWorldBoss.status === "active"
      && activeWorldBoss.lat != null && activeWorldBoss.lng != null
      && distMeters(lat, lng, activeWorldBoss.lat, activeWorldBoss.lng) <= 650
    );
    // 🪩 입장 중인 나이트클럽 내부 원형 무대 + BAR·무대·스피커 충돌 회피 경계 고정 (v0.283)
    const curClub = getNightclubAt(state.pos.lat, state.pos.lng, 12);
    if (curClub && nightclubApi?.isEntered?.(curClub.tileKey)) {
      const clamped = clampToNightclubDanceFloor(curClub, lat, lng);
      lat = clamped.lat;
      lng = clamped.lng;
      state.pos.targetLat = lat;
      state.pos.targetLng = lng;
      state.pos.flip = lng < state.pos.lng;
      state.pos.dir = getMoveDirection(lat - state.pos.lat, lng - state.pos.lng);
      state.pos.dir8 = getMoveDir8(lat - state.pos.lat, lng - state.pos.lng) || state.pos.dir8;
      spawnBurst(lat, lng, "#e879f9", 36);
      return;
    }

    const nearNightclub = (state.structures || []).some(
      (s) => s && s.type === "NIGHTCLUB" && Number.isFinite(s.lat) && Number.isFinite(s.lng) && distMeters(lat, lng, s.lat, s.lng) <= 230
    );
    // 🎟️ 나이트클럽 무대 내부 진입은 입장 완료(💎50) 유저만 허용! (전사·퇴장 후 무단 도보 진입 차단, v0.273)
    const dstClub = getNightclubAt(lat, lng, -6);
    if (dstClub && !nightclubApi?.isEntered?.(dstClub.tileKey)) {
      state.pos.targetLat = null;
      state.pos.targetLng = null;
      state.pendingTarget = null;
      notifyError("🎟️ 클럽에 입장(💎50 마정석)해야 무대 안으로 들어갈 수 있습니다!");
      nightclubApi?.openNightclubModal?.(dstClub);
      return;
    }
    const nearRoyalConvoy = Boolean(royalConvoyApi?.isNear?.(lat, lng, 650));
    const isOceanSailing = Boolean(oceanVoyageApi?.isSailing?.());
    const osMove = state.player?.oceanState;
    const nearAnchoredShip = Boolean(
      osMove?.hasShip
      && Number.isFinite(Number(osMove.shipLat)) && Number.isFinite(Number(osMove.shipLng))
      && distMeters(lat, lng, Number(osMove.shipLat), Number(osMove.shipLng)) <= 2500
    );
    const onMyDeclaredWarTile = Boolean(
      (state.territories[targetTile.key] && isMyOrGuildWarDeclaration(state.territories[targetTile.key]))
      || (state.territories[curTile.key] && isMyOrGuildWarDeclaration(state.territories[curTile.key]))
    );
    const sameLandedTile = Boolean(
      (osMove?.hasShip && targetTile.key === curTile.key)
      || nearAnchoredShip
      || onMyDeclaredWarTile
    );
    const nearMainStation = Boolean(window.__mwIsNearMainStation?.(lat, lng));
    if (!isOceanSailing && !sameLandedTile && !nearActiveRaid && !nearNightclub && !nearRoyalConvoy && !nearMainStation && !canMoveToTile(targetTile.key, state.territories, state.userId, state.gps.tileKey, curTile.key, state.isAdmin, state.guildAllyIds, getActiveRaidTileKey(), getActiveGuildSiegeRallyTileKey())) {
      notifyError("내 영지·동맹 영지 또는 인접한 영지로만 이동할 수 있습니다! (내 위치로 이동하려면 우측 📡 GPS 버튼을 누르세요)");
      return;
    }
    state.pos.targetLat = lat;
    state.pos.targetLng = lng;
    state.pos.flip = lng < state.pos.lng;
    state.pos.dir = getMoveDirection(lat - state.pos.lat, lng - state.pos.lng);
    state.pos.dir8 = getMoveDir8(lat - state.pos.lat, lng - state.pos.lng) || state.pos.dir8;
    spawnBurst(lat, lng, "#38bdf8", 44);
  }

  function enterPlacementMode(structType) {
    const spec = STRUCTURE_SPECS[structType];
    if (!spec) return;
    if (state.gpBalance < spec.costGp) {
      notifyError(`골드가 부족합니다! (필요: ${spec.costGp.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
      return;
    }
    const needStones = Number(spec.magicStoneCost || 0);
    if (needStones > 0) {
      const curStones = Number(state.player?.consumables?.magicStone || 0);
      if (curStones < needStones) {
        notifyError(`💎 마정석이 부족합니다! (필요: ${needStones}개 / 보유: ${curStones}개 · 몬스터 사냥으로만 획득 가능)`);
        return;
      }
    }
    const myTiles = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
    if (myTiles.length === 0) {
      notifyError("먼저 성을 점령하여 내 영지를 확보해야 시설을 배치할 수 있습니다!");
      return;
    }
    SFX.click();
    state.placementMode = { type: structType };
    document.body.classList.add("placing-mode");
    $("terrModal").classList.remove("open");
    const costLabel = spec.costGp > 0
      ? `${spec.costGp.toLocaleString()} 골드${needStones > 0 ? ` + 💎마정석 ${needStones.toLocaleString()}개` : ""}`
      : `💎마정석 ${needStones.toLocaleString()}개`;
    $("placeBarTxt").textContent = `📍 [${spec.icon} ${spec.name} · ${costLabel}] 내 영지 안 원하는 위치를 클릭하세요!`;
    $("placeBar").classList.add("open");
  }

  // 🏢 시설 종류별 건물과의 최소 간격(m) — 지도 아이콘 크기 기준 (v0.347)
  function getBuildingClearanceM(type) {
    if (type === "NIGHTCLUB") return 60;
    if (type === "TREE" || type === "STREETLIGHT") return 3;
    if (type === "GUARD" || type === "GUARD_AXE" || type === "GUARD_PALADIN") return 3;
    return 6;
  }

  function exitPlacementMode() {
    state.placementMode = null;
    document.body.classList.remove("placing-mode");
    $("placeBar").classList.remove("open");
  }

  async function placeStructureAt(lat, lng) {
    if (!state.placementMode) return;
    const type = state.placementMode.type;
    const clickedTile = latLngToTile(lat, lng, TILE_ZOOM);
    const terr = state.territories[clickedTile.key];

    if (!terr || terr.ownerId !== state.userId) {
      showBanner("⛔ 내가 점령한 영지 내부에만 시설을 배치할 수 있습니다!");
      return;
    }
    if (type !== "NIGHTCLUB" && isInNightclubZone(lat, lng, 4)) {
      notifyError("🪩 콜로세움 나이트클럽 내부에는 다른 시설을 배치할 수 없습니다!");
      return;
    }
    // 🏢 건물 · 🚆 기차길 · 🛣️ 도로 · 🌊 호수·강·바다에는 경기장·나이트클럽·캐슬·돈나무·타워 등 오브젝트 설치 원천 금지 (v0.415)
    const forb = getForbiddenObjectZone(lat, lng, getBuildingClearanceM(type), clickedTile.key, type === "HARBOR");
    if (forb) {
      const zoneLabel = forb === "building" ? "🏢 건물"
        : forb === "rail" ? "🚆 기차길(철도)"
        : forb === "road" ? "🛣️ 도로"
        : "🌊 호수·강·바다(수역)";
      notifyError(`${zoneLabel} 위에는 ${type === "TREE" ? "돈나무를 심을" : "오브젝트(시설·타워·경기장·클럽 등)를 설치할"} 수 없습니다! 빈 육지 공간을 선택해 주세요.`);
      return;
    }

    if (state.placementMode.busy) return; // v0.343: 서버 확인 중 연타 방지
    const poolBefore = {
      treePool: Number(state.globalTreePoolPerTree || 0),
      treeCount: Number(state.globalTreeCount || 0),
      harborPool: Number(state.globalHarborPoolGp || 0)
    };
    const res = buildStructureOnTile(state, clickedTile.key, type, lat, lng, state.userId);
    if (!res.ok) {
      showBanner(`⚠️ ${res.error}`);
      return;
    }

    // v0.343: 배치를 없던 일로 — 시설 제거 + 골드·마정석·배당 풀 원상복구 (서버에는 아직 아무것도 빠지지 않은 상태)
    const rollbackBuild = () => {
      state.structures = state.structures.filter((x) => x !== res.structure);
      state.gpBalance += res.costGp;
      if (res.magicStoneCost > 0 && state.player?.consumables) {
        state.player.consumables.magicStone = (state.player.consumables.magicStone || 0) + res.magicStoneCost;
      }
      if (type === "TREE") {
        state.globalTreePoolPerTree = Math.max(0, Number(state.globalTreePoolPerTree || 0) - (Number(res.structure.startPoolPerTree || 0) - poolBefore.treePool));
        state.globalTreeCount = Math.max(0, Number(state.globalTreeCount || 0) - 1);
      } else if (type === "HARBOR") {
        state.globalHarborPoolGp = Math.max(0, Number(state.globalHarborPoolGp || 0) - (Number(res.structure.harborStartPoolGp || 0) - poolBefore.harborPool));
      }
      try { renderAllStructures(); } catch (_) {}
      updateHUD();
    };

    // 육상 시설(무역항·해상 시추선 제외)은 물 위에 배치 차단!
    if (type !== "HARBOR" && type !== "OIL_RIG") {
      const paths = getCachedWaterPaths(clickedTile.key);
      if (paths.length > 0 && isPointInWater(paths, lat, lng, 45)) {
        rollbackBuild();
        showBanner("⛔ 물(강·바다·호수) 위에는 무역항 외의 육상 시설을 배치할 수 없습니다!", 4500);
        return;
      }
    }

    // 무역항(HARBOR): 해안/바다/강/호수 타일에서는 바다·수변 160m 이내(또는 해상)에 자유 배치 + 실제 수로/해상 항로 바인딩!
    if (type === "HARBOR") {
      showBanner("🌊 수변(바다·강) 인접 여부와 항로를 확인하는 중...");
      const paths = await fetchTileWaterPaths(terr.bounds);
      const match = findNearestWaterRoute(paths, lat, lng);
      const isWaterTerr = terr.terrainType === "COASTAL" || terr.terrainType === "SEA" || terr.terrainType === "RIVER" || terr.terrainType === "LAKE";
      if (match.nearestPt && match.distM <= 160 && match.route.length >= 2) {
        res.structure.waterRoute = match.route;
      } else if (isWaterTerr) {
        // 해안/바다/강/호수 영지에서 Overpass 지연·해상 클릭 시에도 즉시 무역항 건설 허용 + 로컬 해상 항로 생성
        res.structure.waterRoute = [
          { lat: lat + 0.00025, lng: lng + 0.00035 },
          { lat: lat - 0.00015, lng: lng + 0.00095 },
          { lat: lat - 0.00045, lng: lng + 0.00035 },
          { lat: lat + 0.00025, lng: lng + 0.00035 }
        ];
      } else {
        // 순수 내륙(LAND) 타일이고 수변 160m 이내에도 물이 없을 때만 차단
        rollbackBuild();
        notifyError("무역항은 바다(해안)·강·호수 영지 또는 수변 160m 이내에만 배치할 수 있습니다!");
        return;
      }
    }

    // v0.343: 골드를 빼기 전에 서버가 이 배치를 받아주는지 먼저 확인한다.
    //   예전(v0.331~)에는 골드를 먼저 빼고 서버 저장은 나중에 했는데, 서버가 LIMIT(영지당 한도)·NOT_OWNER 로 거절하면
    //   시설만 로컬에서 지워지고 골드는 돌려주지 않아 "돈만 나가고 설치가 안 되는" 문제가 생겼음.
    const builtStruct = res?.structure || res?.struct;
    if (state.authenticated && supabase && builtStruct) {
      if (state.placementMode) state.placementMode.busy = true;
      $("placeBarTxt").textContent = `⏳ ${STRUCTURE_SPECS[type]?.icon || ""} ${STRUCTURE_SPECS[type]?.name || type} 배치를 서버에 확인하는 중...`;
      const sv = await syncStructureStateToDb(builtStruct, { isNew: true });
      if (state.placementMode) state.placementMode.busy = false;
      if (sv?.rejected) {
        rollbackBuild();
        const nm = STRUCTURE_SPECS[type]?.name || type;
        if (sv.reason === "LIMIT" || sv.reason === "DROPPED") {
          const added = await loadServerStructuresOnTile(clickedTile.key, type);
          const max = Number(sv.data?.max || STRUCTURE_SPECS[type]?.maxPerTile || 0);
          notifyError(`⚠️ 서버 기준 이 영지에는 ${nm}이(가) 이미 한도${max ? `(${max}개)` : ""}만큼 있어 배치하지 못했습니다.${added > 0 ? ` 화면에 안 보이던 시설 ${added}개를 불러왔습니다.` : ""} 골드는 빠지지 않았습니다.`);
        } else if (sv.reason === "NOT_OWNER") {
          notifyError(`⚠️ 서버에 이 영지의 소유 기록이 없어 ${nm}을(를) 배치하지 못했습니다. 골드는 빠지지 않았습니다. (새로고침 후 다시 시도해 주세요)`);
        } else {
          notifyError(`⚠️ 서버가 ${nm} 배치를 거절했습니다. 골드는 빠지지 않았습니다.`);
        }
        exitPlacementMode();
        return;
      }
      if (!sv?.ok) {
        // 통신 오류: 일단 배치하고, 나중 동기화에서 거절되면 그때 돌려줄 금액을 표시해 둔다
        builtStruct.pendingCostGp = res.costGp;
      }
    }
    if (type === "OIL_RIG" || type === "CORN_FARM") {
      purgeMonstersOnTile(clickedTile.key);
      renderTerritoryTile(clickedTile.key);
    }

    if (res.costGp > 0) {
      queueGpDelta(-res.costGp, type === "TREE" ? "myworld_tree" : "myworld_build", `${STRUCTURE_SPECS[type]?.name || type} 건설`);
    }
    if (res.magicStoneCost > 0) {
      try { syncProfileToSupabase(); } catch (_) {}
    }
    SFX.build();
    trackMissionProgress("build", 1);
    if (isAllyCombatUnit(type)) trackMissionProgress("army", 1);
    spawnBurst(lat, lng, "#facc15", 90);
    if (type === "TREE") {
      state.structures.filter((s) => s.type === "TREE").forEach((s) => renderSingleStructure(s));
      notifySpend("🌳 돈나무 묘목 식재 완료! (기존 모든 돈나무 +50 골드 성장 · 최대 10,000 골드 수확)", res.costGp, "buy");
    } else {
      renderSingleStructure(res.structure);
      notifySpend(`${STRUCTURE_SPECS[type].icon} ${STRUCTURE_SPECS[type].name} 건설 완료`, res.costGp, "build");
    }

    exitPlacementMode();
    updateHUD();
    saveLocal();

    // v0.179: 새 시설을 즉시 서버에 저장 — 예전 코드는 res.struct(존재하지 않는 필드)를 검사해서
    //         새로 지은 돈나무·타워 등이 서버에 올라가지 않았고, 다음 접속 때 일괄 저장될 때까지 남에게 안 보였음
    //  v0.343: 서버 저장은 위에서 골드를 빼기 전에 이미 끝냄
    if (state.authenticated && supabase && builtStruct) {
      if (type === "NIGHTCLUB") {
        // 클럽 내부에 이미 스폰돼 있던 몬스터는 즉시 외벽 바깥으로 밀어내기
        (state.monsters || []).forEach((m) => {
          if (!m || m.dead) return;
          const out = pushOutsideStadiumZone(m.lat, m.lng, 12);
          if (out.pushed) {
            m.lat = out.lat; m.lng = out.lng;
            m.homeLat = out.lat; m.homeLng = out.lng;
            m.aggro = false;
            monsterMarkers.get(m.id)?.setLatLng?.([m.lat, m.lng]);
          }
        });
        supabase.rpc("myworld_nightclub_create", {
          p_tile_key: clickedTile.key,
          p_lat: Number(lat),
          p_lng: Number(lng),
          p_name: `${terr?.cityName || "콜로세움"} 나이트클럽`
        }).then(null, () => {});
      }
    }
  }

  map.on("click", (e) => {
    if (frozenAbyssApi?.isActive() || dragonLairApi?.isActive()) return;
    if (myIslandApi?.isResting?.()) { myIslandApi.notifyResting(); return; } // 🛌 휴양의 집 휴식 중 (v0.524)
    if (dupSessionBlocked || !state.player?.created || state.isDead || state.player.hp <= 0) return;
    if (frozenAbyssApi && !frozenAbyssApi.checkOutdoorMoveAllowed(e.latlng.lat, e.latlng.lng)) return;
    if (dragonLairApi && !dragonLairApi.checkOutdoorMoveAllowed(e.latlng.lat, e.latlng.lng)) return;
    if (state.placementMode) {
      placeStructureAt(e.latlng.lat, e.latlng.lng);
      return;
    }
    if (isWalkModeOn()) {
      // 도보 원정 모드: 지도 클릭 이동 불가 (실제로 걸어서 이동)
      if (Date.now() - (state.lastWalkClickWarnAt || 0) > 4000) {
        state.lastWalkClickWarnAt = Date.now();
        showBanner("🚶 도보 원정 모드에서는 지도를 눌러 이동할 수 없습니다. 실제로 걸으면 캐릭터가 따라옵니다! (몬스터는 눌러서 공격)", 3500);
      }
      return;
    }
    // v0.251: 지도 클릭 이동(후퇴/이탈) 시 기존 전투 추격(pendingTarget) 및 루팅 예약 즉시 해제
    state.pendingTarget = null;
    state.pendingLootPick = null;
    moveValkyrieTo(e.latlng.lat, e.latlng.lng);
  });

  // 👑 관리자 전용: 지도 아무 곳이나 우클릭(모바일 길게 누르기)하면 해당 지점으로 즉시 순간이동(워프)!
  function adminInstantWarpTo(lat, lng, label = "") {
    if (!state.isAdmin || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
    state.pos.lat = lat;
    state.pos.lng = lng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    state.pendingTarget = null;
    state.pendingLootPick = null;
    map.setView([lat, lng], Math.max(map.getZoom(), 15));
    ensurePlayerMarker();
    playerMarker.setLatLng([lat, lng]);
    ensureSurroundingTerritories(lat, lng);
    updateBannerDefault();
    SFX.conquer();
    spawnBurst(lat, lng, "#facc15", 95);
    showBanner(`⚡ [ADMIN 워프] ${label ? `[${label}] ` : ""}(${lat.toFixed(4)}, ${lng.toFixed(4)}) 위치로 즉시 이동했습니다!`, 4200, "ok");
  }

  map.on("contextmenu", (e) => {
    if (!state.isAdmin || dupSessionBlocked || !state.player?.created) return;
    if (e.originalEvent) e.originalEvent.preventDefault();
    adminInstantWarpTo(e.latlng.lat, e.latlng.lng, "지정 위치");
  });

  // ============================================================
  // Skills & Quick Attack
  // ============================================================
  // v0.480: 스킬 피격 연출을 HD 캔버스 엔진으로 일원화 (대상마다 가벼운 피격 이펙트)
  function spawnSkillVfx(skillId, lat, lng, color) {
    try { fxSkillHit(skillId, lat, lng, color); } catch (_) {}
  }

  // ⚔️ 직업별 스킬 슬롯 (v0.166): 하단 5칸을 내 직업 스킬로 채움 · 키보드 1~5 단축키
  let skillDockClass = null;
  const SKILL_THEME_CLASSES = ["sk-gold", "sk-cyan", "sk-frost", "sk-fire", "sk-crimson", "sk-emerald", "sk-violet", "sk-holy", "sk-steel"];
  function applyClassSkillDock(force = false) {
    const cls = state.player?.charClass || "valkyrie_knight";
    if (!force && skillDockClass === cls) return;
    skillDockClass = cls;
    const skills = getClassSkills(cls);
    const btns = document.querySelectorAll(".skill-dock [data-skill]");
    btns.forEach((btn, i) => {
      const sk = skills[i];
      if (!sk) { btn.style.display = "none"; return; }
      btn.style.display = "";
      btn.dataset.skill = sk.id;
      const meta = getSkillIconMeta(sk.id);
      btn.classList.remove(...SKILL_THEME_CLASSES);
      btn.classList.add(meta.theme);
      btn.innerHTML = `${meta.svg}<span class="slot-cd-txt"></span><span class="slot-key">${i + 1}</span>`;
      const cost = sk.mpPct ? `MP ${sk.mpPct}%` : "MP 0";
      const sLv = getSkillLevel(state.player, sk.id);
      const sPct = Math.round(getSkillPowerScale(sLv) * 100);
      btn.title = `${sk.name} Lv.${sLv} (위력 ${sPct}% · ${cost} · 재사용 ${(sk.cd / 1000).toFixed(sk.cd < 1000 ? 1 : 0)}초)${sk.desc ? " — " + sk.desc : ""} [${i + 1}]`;
    });
  }

  function castSkill(skillId) {
    if (frozenAbyssApi?.isActive()) {
      frozenAbyssApi.castSkill(skillId);
      return;
    }
    if (dragonLairApi?.isActive()) {
      dragonLairApi.castSkill(skillId);
      return;
    }
    const sk = SKILLS[skillId];
    if (dupSessionBlocked || !sk || !state.player?.created || state.isDead || state.player.hp <= 0) return;
    // 다른 직업의 스킬은 사용 불가
    if (!(CLASS_SKILLS[state.player.charClass] || CLASS_SKILLS.valkyrie_knight).includes(skillId)) return;
    const now = Date.now();
    if ((state.skillCooldowns[skillId] || 0) > now) return;
    const dNow = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const mpCost = skillMpCost(sk, dNow.maxMp);
    if (state.player.mp < mpCost) {
      showBanner(`💧 MP가 부족합니다! (${sk.name}: MP ${mpCost.toLocaleString()} 필요) 잠시 후 자동 회복됩니다.`);
      return;
    }

    const sLv = getSkillLevel(state.player, skillId);
    const sScale = getSkillPowerScale(sLv);
    const effMult = (sk.mult || 1.0) * sScale;

    state.player.mp -= mpCost;
    const braveAtkSpdMult = now < (state.player.braveBuffUntil || 0) ? 0.5 : 1.0;
    state.skillCooldowns[skillId] = now + Math.round(sk.cd * braveAtkSpdMult);
    state.pos.anim = "attack";
    state.pos.animUntil = now + Math.round(480 * braveAtkSpdMult);
    const fx = sk.fx || "slash";
    if (sk.kind !== "heal" && sk.kind !== "buff") {
      try { steamTrainApi?.attackIfInRange?.(effMult); } catch (_) {}
    }

    // 💖 회복 / 📯 버프 스킬: 적에게 피해 없이 나에게 효과 (Lv.6 = 100% 기준 스케일링)
    if (sk.kind === "heal" || sk.kind === "buff") {
      if (SFX.heal) SFX.heal();
      try { fxSkillCast(sk.kind, state.pos.lat, state.pos.lng, sk.color, 115, sLv); } catch (_) {}
      if (!state.player?.mounted && !oceanVoyageApi?.isSailing?.()) {
        try { fxCastPose(playerMarker?.getElement?.(), sk.kind, sk.color, Boolean(state.pos.flip)); } catch (_) {}
      }
      if (sk.kind === "heal") {
        const amt = Math.round(dNow.maxHp * (sk.healPct || 0.25) * sScale);
        const hpBeforeHeal = state.player.hp;
        state.player.hp = Math.min(dNow.maxHp, state.player.hp + amt);
        royalConvoyApi?.onHeal?.(Math.max(0, state.player.hp - hpBeforeHeal));
        floatText(state.pos.lat, state.pos.lng, `+${amt.toLocaleString()} HP (Lv.${sLv})`, "#4ade80");
        if (oceanVoyageApi?.isSailing?.()) { try { oceanVoyageApi.castOceanSkill(sk, effMult, sScale, sLv); } catch (_) {} }
      } else {
        const atkB = sk.buff?.atk ? Number((1 + (sk.buff.atk - 1) * sScale).toFixed(3)) : 1;
        const defB = sk.buff?.def ? Number((1 + (sk.buff.def - 1) * sScale).toFixed(3)) : 1;
        state.player._skillBuff = { id: sk.id, atk: atkB, def: defB, until: now + (sk.buff?.ms || 8000) };
        floatText(state.pos.lat, state.pos.lng, `${sk.icon} ${sk.name} Lv.${sLv}!`, sk.color);
        showBanner(`${sk.icon} ${sk.name} Lv.${sLv} (위력 ${Math.round(sScale * 100)}%) — ${sk.desc || "버프 발동"}`, 2600, "ok");
        if (oceanVoyageApi?.isSailing?.()) { try { oceanVoyageApi.castOceanSkill(sk, effMult, sScale, sLv); } catch (_) {} }
      }
      updateHUD();
      return;
    }

    if (SFX[fx]) SFX[fx]();
    if (state.player?.mounted) {
      try {
        const w = getEquippedWeaponMeta(state.player);
        fxMountedAttack(playerMarker?.getElement?.(), Boolean(w && w.weaponKind === "bow"), Boolean(state.pos.flip), fx === "meteor" || fx === "fire");
      } catch (_) {}
    }
    try {
      const pxPerM = Math.abs(map.latLngToContainerPoint([state.pos.lat, state.pos.lng]).y - map.latLngToContainerPoint([state.pos.lat + 1 / 111320, state.pos.lng]).y) || 0.2;
      fxSkillCast(fx, state.pos.lat, state.pos.lng, sk.color, Math.max(68, sk.radiusM * pxPerM), sLv);
    } catch (_) {}
    if (!state.player?.mounted && !oceanVoyageApi?.isSailing?.()) {
      try { fxCastPose(playerMarker?.getElement?.(), fx, sk.color, Boolean(state.pos.flip)); } catch (_) {}
    }
    // 메테오는 운석이 떨어지는 순간(0.42초 후)에 화면 흔들림
    if (fx === "meteor") setTimeout(() => shakeMap(true), 420);
    else if (fx === "fire") shakeMap(true);
    const isMagicSkill = sk.magic || sk.mpPct > 0;
    const siegeMult = effMult * (sk.siegeMult || 1);
    let hits = 0;

    // ⛵ 대양 범선 항해 중에도 1~5번 스킬을 해양 몬스터·해적선에 완전 동기화 적용!
    if (oceanVoyageApi?.isSailing?.()) {
      try {
        if (oceanVoyageApi.castOceanSkill(sk, effMult, sScale, sLv)) hits++;
      } catch (_) {}
    }

    // Hit monsters within radius
    const targets = state.monsters.filter((m) => !m.dead && distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng) <= sk.radiusM);
    targets.forEach((m) => {
      spawnSkillVfx(fx, m.lat, m.lng, sk.color);
      damageMonster(m, effMult, isMagicSkill, sk.freezeMs || 0);
      hits++;
    });

    // Also hit nearby other live players (PvP) within skill radius
    state.otherPlayers
      .filter((op) => op.last_lat && op.last_lng && distMeters(state.pos.lat, state.pos.lng, op.last_lat, op.last_lng) <= sk.radiusM)
      .forEach((op) => {
        spawnSkillVfx(fx, op.displayLat ?? op.last_lat, op.displayLng ?? op.last_lng, sk.color);
        attackOtherPlayer(op, effMult);
        hits++;
      });

    // Also hit nearby hostile castle & enemy towers/guards within radius (모든 스킬 캐슬 65m 적중!)
    state.structures
      .filter((s) => s.ownerId !== state.userId && !isGuildAllyOwner(s.ownerId) && (s.type === "ARCHER" || s.type === "CANNON" || s.type === "GUARD") && distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng) <= Math.max(sk.radiusM, 55))
      .slice()
      .forEach((s) => {
        spawnSkillVfx(fx, s.lat, s.lng, sk.color);
        damageEnemyDefense(s, siegeMult);
        hits++;
      });

    Object.values(state.territories).forEach((t) => {
      if (t.ownerId === state.userId || isGuildAllyOwner(t.ownerId) || (t.ownerId && t.isCapital)) return;
      const curTile = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
      if (t.tileKey !== curTile.key && !canMoveToTile(t.tileKey, state.territories, state.userId, state.gps.tileKey, curTile.key, state.isAdmin, state.guildAllyIds, null, getActiveGuildSiegeRallyTileKey())) return;
      const cLat = t.castleLat ?? t.bounds.centerLat;
      const cLng = t.castleLng ?? t.bounds.centerLng;
      if (distMeters(state.pos.lat, state.pos.lng, cLat, cLng) <= Math.max(sk.radiusM, 65)) {
        spawnSkillVfx(fx, cLat, cLng, sk.color);
        attackCastle(t.tileKey, siegeMult);
        hits++;
      }
    });

    // Also hit active World / Raid Boss within skill radius (말 탑승 여부 무관 + 정령탄 정상 발동!)
    if (activeWorldBoss && activeWorldBoss.status === "active" && activeWorldBoss.lat != null && activeWorldBoss.lng != null) {
      if (distMeters(state.pos.lat, state.pos.lng, activeWorldBoss.lat, activeWorldBoss.lng) <= Math.max(sk.radiusM, 65)) {
        spawnSkillVfx(fx, activeWorldBoss.lat, activeWorldBoss.lng, sk.color);
        attackWorldBoss(effMult);
        hits++;
      }
    }

    if (hits === 0) {
      showBanner(`${sk.icon} ${sk.name} 발동! (사거리 내 적을 향해 가까이 이동하세요)`);
    }
    updateHUD();
  }

  // ============================================================
  // Tower Projectile Visuals
  // ============================================================
  function fireTowerProjectile(struct, target) {
    const isCannon = struct.type === "CANNON";
    const a = map.latLngToContainerPoint([struct.lat, struct.lng]);
    const b = map.latLngToContainerPoint([target.lat, target.lng]);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

    const proj = document.createElement("div");
    proj.className = isCannon ? "cannon-proj" : "tower-proj";
    proj.style.cssText = `left:${a.x}px;top:${a.y}px;${isCannon ? "" : `transform:translate(-50%,-50%) rotate(${angle}deg);`}`;
    map.getContainer().appendChild(proj);

    requestAnimationFrame(() => requestAnimationFrame(() => {
      proj.style.left = `${b.x}px`;
      proj.style.top = `${b.y}px`;
    }));

    SFX[isCannon ? "cannon" : "tower"]();
    setTimeout(() => {
      proj.remove();
      if (!target.dead) {
        const dmg = getCombatStructureStats(struct).dmg || STRUCTURE_SPECS[struct.type].dmg;
        target.hp -= dmg;
        floatText(target.lat, target.lng, `-${dmg}`, isCannon ? "#f97316" : "#c084fc");
        if (target.hp <= 0) killMonster(target);
      }
    }, isCannon ? 480 : 300);
  }

  // ============================================================
  // Main Game Loops (Movement, Animation, Towers, Guards, Income, Tree Evolution)
  // ============================================================
  function gameTick() {
    if (state.player?.created && (groundLoot.length || state.pendingLootPick) && (Date.now() % 450) < 95) {
      try { groundLootTick(); } catch (_) {}
    }
    if (state.player?.created && !frozenAbyssApi?.isActive?.() && !dragonLairApi?.isActive?.()) {
      try { oceanVoyageApi?.tick?.(0.09); } catch (_) {}
      try { oceanNavApi?.tick?.(Date.now()); } catch (_) {}
      try { oceanEventsApi?.tick?.(Date.now()); } catch (_) {}
      try { mainStationApi?.tick?.(); } catch (_) {}
      try { oceanPvpTollApi?.tick?.(Date.now()); } catch (_) {}
      try { model3dApi?.tick?.(); } catch (_) {}
      // 🌊 3D 바다 타일이 로드될 때마다 수면 위에 잘못 남아있는 미점령 AI 성·타워·육상 몬스터 즉시 청소 (2.5초 주기)
      if (oceanVoyageApi?.isSailing?.() && (Date.now() % 2500) < 95) {
        try { purgeAllSeaAiTerritories(); } catch (_) {}
      }
    }
    if (walkState && state.player?.created) {
      walkLeashTick();
      if (Date.now() % 1000 < 95) renderWalkHud();
    }
    if (dupSessionBlocked || !state.player?.created) return;
    const now = Date.now();
    animTick += 1;

    // 0.1. 나이트클럽 내부 진입 시 말·드래곤 자동 하차 (v0.265)
    if (!state.isDead && (state.player.mounted || state.player.dragonMounted)) {
      dismountInNightclubIfNeeded(false);
    }

    // 0.2. 공성전 대형 캐슬 HP HUD & 성 위 개전/공성 타이머 1초 실시간 갱신
    if (animTick % 10 === 0) {
      updateSiegeHudBar();
      Object.keys(state.territories).forEach((tk) => {
        const t = state.territories[tk];
        if (!t || !t.warStartAt) return;
        const ws = getTerritoryWarStatus(t);
        if (ws.state === "prep" || ws.state === "active") {
          const prevState = t._lastWarTimerState;
          t._lastWarTimerState = ws.state;
          if (ws.state === "active" && !t.warOpenNotified) {
            t.warOpenNotified = true;
            renderTerritoryTile(tk);
            if (isMyOrGuildWarDeclaration(t)) {
              SFX.alarm();
              showBanner(`🔥 [${t.cityName || t.ownerName || "적 성"}] 공성전 개시! 30분간 성채 공격이 가능합니다!`, 6000, "ok");
            }
          } else if (prevState && prevState !== ws.state) {
            renderTerritoryTile(tk);
          } else {
            const cEl = tileLayers.get(tk)?.castleMarker?.getElement?.(); // v0.152: 정의되지 않은 castleMarkers 참조로 공성 중 매 틱 오류 나던 문제 수정
            const tagEl = cEl?.querySelector?.(".gps-2x-tag");
            if (tagEl) {
              const warWho = t.warAttackerName ? `[${t.warAttackerName}]` : "";
              tagEl.textContent = ws.state === "prep"
                ? `📯 ${warWho} 선전포고! 개전 ${formatCountdownMmSs(ws.remainMs)}`
                : `🔥 ${warWho} 공성전! ${formatCountdownMmSs(ws.remainMs)}`;
            }
          }
        } else if (t._lastWarTimerState === "prep" || t._lastWarTimerState === "active") {
          t._lastWarTimerState = "none";
          renderTerritoryTile(tk);
        }
      });
    }

    // 🪩 입장 중인 나이트클럽 내부 몬스터 상시 보충 (4초마다 확인) + 30분마다 황금마차 퍼레이드! (v0.285)
    if (now - lastClubMonsterCheckAt > 4000) {
      lastClubMonsterCheckAt = now;
      const clubNow = getNightclubAt(state.pos.lat, state.pos.lng, 20);
      if (clubNow && nightclubApi?.isEntered?.(clubNow.tileKey)) {
        ensureNightclubMonsters(clubNow);
        const curSlot = Math.floor(now / (30 * 60 * 1000));
        if (curSlot !== lastClubCarriageSlot) {
          lastClubCarriageSlot = curSlot;
          spawnClubGoldenCarriage(clubNow);
        }
      }
    }

    // 사망 상태(HP <= 0) 강제 동기화: 절대 서서 걸어다니지 않고 바닥에 누운 상태 유지!
    if (state.player.hp <= 0 || state.isDead) {
      if (!state.isDead) {
        state.isDead = true;
        state.player.mounted = false;
        state.player.dragonMounted = false;
        state.player.sailing = false;
        state.pos.anim = "die";
        lastPlayerVisualMode = "dead";
        // 🪩 콜로세움 나이트클럽 내부 PvP 패배: 5패 누적 시에만 클럽 바깥으로 자동 퇴장 (v0.275)
        const clubHere = getNightclubAt(state.pos.lat, state.pos.lng, 12);
        if (clubHere) {
          nightclubApi?.evictOnDefeat?.(clubHere.tileKey, () => {
            const outLat = clubHere.lat - (104 / 111320) * 1.32;
            const outLng = clubHere.lng;
            state.pos.lat = outLat;
            state.pos.lng = outLng;
            try { if (playerMarker) playerMarker.setLatLng([outLat, outLng]); } catch (_) {}
            syncLiveMultiplayerPresence(true);
          });
        }
        try { if (playerMarker) playerMarker.setIcon(buildPlayerIcon()); } catch (_) {}
      }
      // 사망 중인데 부활 창이 닫혀 있으면(오류·다른 창에 의해 닫힘) 즉시 다시 띄움 — 새로고침 불필요
      if (!$("deathModal")?.classList.contains("open")) showDeathModal(null);
      state.pos.targetLat = null;
      state.pos.targetLng = null;
      state.pendingTarget = null;
    }

    // 0.5. 타 유저 실시간 부드러운 위치 보간 (텔레포트 방지 + PvP 밀착 이동 표현)
    if (state.otherPlayers.length > 0) {
      let otherMoved = false;
      state.otherPlayers.forEach((op) => {
        if (op.last_lat == null || op.last_lng == null) return;
        if (op.displayLat == null) op.displayLat = op.last_lat;
        if (op.displayLng == null) op.displayLng = op.last_lng;
        const gap = distMeters(op.displayLat, op.displayLng, op.last_lat, op.last_lng);
        if (gap > 1.5) {
          op.flip = op.last_lng < op.displayLng;
          // 180m 이상 원거리 점프(로그인/순간이동)는 즉시 스냅, 일반 이동은 부드럽게 추적
          const lerp = gap > 180 ? 1.0 : 0.35;
          op.displayLat += (op.last_lat - op.displayLat) * lerp;
          op.displayLng += (op.last_lng - op.displayLng) * lerp;
          otherMoved = true;
        }
      });
      if (otherMoved || animTick % 3 === 0) renderOtherPlayers();
    }

    // PvP / 몬스터 추격 중 대상이 움직이면 목표 좌표를 실시간으로 따라감
    if (state.pendingTarget?.kind === "pvp") {
      const pvpOp = state.otherPlayers.find((x) => x.user_id === state.pendingTarget.id);
      if (pvpOp) {
        state.pos.targetLat = pvpOp.displayLat ?? pvpOp.last_lat;
        state.pos.targetLng = pvpOp.displayLng ?? pvpOp.last_lng;
      }
    } else if (state.pendingTarget?.kind === "monster") {
      const tm = state.monsters.find((x) => x.id === state.pendingTarget.id && !x.dead);
      if (tm) {
        state.pos.targetLat = tm.lat;
        state.pos.targetLng = tm.lng;
      }
    }

    // 1. Valkyrie smooth movement + pending target auto-strike (칼 2m / 활 30m) — 사망 시 이동 완전 차단!
    if (!state.isDead && state.pos.targetLat !== null && state.pos.targetLng !== null) {
      const d = distMeters(state.pos.lat, state.pos.lng, state.pos.targetLat, state.pos.targetLng);
      const stopDist = state.pendingTarget ? getPlayerAttackRangeM() : MELEE_RANGE_M;
      if (d <= stopDist) {
        if (!state.pendingTarget) {
          state.pos.lat = state.pos.targetLat;
          state.pos.lng = state.pos.targetLng;
        }
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        if (now > state.pos.animUntil) state.pos.anim = "idle";
        // 수도(본진) 함락 시 남은 내 영지가 있으면 자동으로 새 수도(천도) 지정!
        const myOwned = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
        if (myOwned.length > 0 && !myOwned.some((t) => t.isCapital)) {
          const nextCap = myOwned.sort((a, b) => (a.conqueredAt || 0) - (b.conqueredAt || 0))[0];
          nextCap.isCapital = true;
          saveLocal();
          showBanner(`👑 기존 수도가 함락되어 영지 [${nextCap.tileKey}]로 자동 천도(새 본진 지정)되었습니다!`, 6000);
        }
        ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
        updateBannerDefault();

        // 목표 도달 시 즉시 근접 공격 실행 (몬스터는 처치될 때까지 자동 연속 타격)
        if (state.pendingTarget) {
          const pt = state.pendingTarget;
          if (pt.kind === "monster") {
            const tm = state.monsters.find((x) => x.id === pt.id && !x.dead);
            if (!tm) {
              state.pendingTarget = null;
            } else if (now - (state.lastMeleeAutoAt || 0) >= (now < (state.player.braveBuffUntil || 0) ? 310 : 620)) {
              state.lastMeleeAutoAt = now;
              damageMonster(tm, 1.0, false);
              if (tm.dead) state.pendingTarget = null;
            }
          } else {
            state.pendingTarget = null;
            if (pt.kind === "defense") {
              const ts = state.structures.find((x) => x.id === pt.id);
              if (ts) damageEnemyDefense(ts, 1.0);
            } else if (pt.kind === "castle") {
              attackCastle(pt.id, 1.0);
            } else if (pt.kind === "pvp") {
              const op = state.otherPlayers.find((x) => x.user_id === pt.id);
              if (op) attackOtherPlayer(op, 1.0);
            }
          }
        }
      } else {
        // 플레이어 기본 속도 시속 20 km/h (0.50 m/90ms tick) × 초록물약(1.8) × 말고삐 탑승(3.0)
        const baseStepM = (20000 / 3600) * 0.09;
        const greenMult = now < (state.player.greenBuffUntil || 0) ? 1.8 : 1.0;
        // 수심: 얕은 물 ×0.6 (도보·기마 공통) / 깊은 물: 배 ×2.2, 배 없이 갇힌 경우 수영 ×0.5
        const curDepth = (state.pos.depthLat === state.pos.lat && state.pos.depthLng === state.pos.lng && state.pos.depth)
          || getDepthAtPoint(state.pos.lat, state.pos.lng);
        const flyingDragon = Boolean(state.player.dragonMounted);
        const oceanSailing = Boolean(oceanVoyageApi?.isSailing?.());
        const sailingNow = oceanSailing || (!flyingDragon && curDepth === "deep" && state.player.sailing);
        // 🐉 드래곤: 시속 100 km/h (기본 20 × 5), 하늘을 날아 물·수심 영향 없음 · ⛵ 대양 범선: 전 해양 고속 항해
        const horseMult = flyingDragon ? DRAGON_SPEED_MULT : (state.player.mounted && !sailingNow ? 3.0 : 1.0);
        const waterMult = (flyingDragon || oceanSailing) ? 1.0 : curDepth === "shallow" ? 0.6 : curDepth === "deep" ? (sailingNow ? 2.2 : 0.5) : 1.0;
        const terrainFx = (!flyingDragon && !sailingNow && curDepth === "land") ? map3dCtrl?.getTerrainFeatureAt?.(state.pos.lat, state.pos.lng) : null;
        const roadMult = terrainFx?.speedMult || 1.0;
        const windMult = oceanSailing ? (oceanNavApi?.getWindSpeedMult?.() || 1.0) : 1.0;
        const stepM = oceanSailing
          ? (calcShipStats(state.player?.oceanState?.shipLevel || 1, null, state.player?.oceanState).speedMps * windMult * greenMult * 0.09)
          : (baseStepM * (flyingDragon ? 1.0 : greenMult) * horseMult * waterMult * roadMult);
        const ratio = Math.min(1, stepM / d);
        let dLatStep = (state.pos.targetLat - state.pos.lat) * ratio;
        let dLngStep = (state.pos.targetLng - state.pos.lng) * ratio;
        // 🏢 3D 건물 충돌 (v0.347): 드래곤 비행·항해 중이 아니면 건물을 가로지르지 못하고 외벽을 따라 돌아감
        let blockedBldg = false;
        if (!flyingDragon && !sailingNow) {
          // 목적지를 건물 안에 찍었으면 가장 가까운 외벽 바깥으로 목적지 보정
          if (bldg.isBlocked(state.pos.targetLat, state.pos.targetLng)) {
            const tp = bldg.pushOut(state.pos.targetLat, state.pos.targetLng, 1.5);
            if (tp.pushed) { state.pos.targetLat = tp.lat; state.pos.targetLng = tp.lng; }
          }
          const st = bldg.steer(state.pos.lat, state.pos.lng, dLatStep, dLngStep, playerSteerMemo);
          if (!st) {
            blockedBldg = true;
          } else {
            dLatStep = st.dLat;
            dLngStep = st.dLng;
            if (st.steered) {
              // 건물을 돌아가는 중: 6초 동안 목적지에 더 가까워지지 못하면 포기하고 멈춤 (막다른 골목·안뜰)
              if (!playerSteerMemo.bestAt || d < (playerSteerMemo.bestD ?? Infinity) - 1) {
                playerSteerMemo.bestD = d;
                playerSteerMemo.bestAt = now;
              } else if (now - playerSteerMemo.bestAt > 6000) {
                blockedBldg = true;
              }
            } else {
              playerSteerMemo.bestAt = 0;
              playerSteerMemo.bestD = Infinity;
            }
          }
          if (blockedBldg) {
            playerSteerMemo.bestAt = 0;
            playerSteerMemo.bestD = Infinity;
            state.pos.targetLat = null;
            state.pos.targetLng = null;
            state.pendingTarget = null;
            state.pos.anim = "idle";
            if (now - (state.lastBldgWarnAt || 0) > 4000) {
              state.lastBldgWarnAt = now;
              showBanner("🏢 건물에 막혀 더 갈 수 없습니다. 건물 바깥 길로 돌아가세요!", 2600);
            }
          }
        }
        state.pos.dir = getMoveDirection(dLatStep, dLngStep);
        state.pos.dir8 = getMoveDir8(dLatStep, dLngStep) || state.pos.dir8;
        state.pos.flip = dLngStep < 0;
        const nextDepth = getDepthAtPoint(state.pos.lat + dLatStep, state.pos.lng + dLngStep);
        if (!blockedBldg && !flyingDragon && !oceanSailing && nextDepth === "deep" && curDepth !== "deep" && !playerHasBoat()) {
          // 깊은 물 진입 차단 (배 필요)
          state.pos.targetLat = null;
          state.pos.targetLng = null;
          state.pendingTarget = null;
          state.pos.anim = "idle";
          if (now - (state.lastDeepWarnAt || 0) > 3500) {
            state.lastDeepWarnAt = now;
            notifyError("🌊 수심이 깊어 걸어서는 들어갈 수 없습니다! 무역항에서 배(무역선·고깃배)를 건조하면 항해할 수 있습니다.");
          }
        }
        let blockedDeep = state.pos.targetLat === null;
        if (!blockedDeep && oceanSailing) {
          // 🧭 범선 항해 거리 제한 (Lv.1 = 10km, Lv.2 = 20km, Lv.3 = 30km ... 가장 가까운 내 항구 기준)
          const rngCheck = oceanVoyageApi?.checkRangeAllowed?.(state.pos.lat + dLatStep, state.pos.lng + dLngStep);
          if (rngCheck && !rngCheck.ok) {
            state.pos.targetLat = null;
            state.pos.targetLng = null;
            blockedDeep = true;
            if (now - (state.lastRangeWarnAt || 0) > 3500) {
              state.lastRangeWarnAt = now;
              showBanner(`🧭 범선 Lv.${rngCheck.shipLevel} 최대 항해 거리(${rngCheck.maxKm}km) 도달! 가장 가까운 내 항구에서 더 멀리 가려면 조선소에서 범선을 레벨업하세요.`, 4600);
            }
          }
        }
        if (!blockedDeep && oceanSailing) {
          // 🏝️ 범선 항해 중 섬/육지 내륙(도로·건물 등)으로 깊이 들어가지 못하도록 해안선에서 정지 & 하선 안내!
          // 단, 목표 지점이 바다(targetW === true)라면 해안에서 다시 바다로 빠져나가는 탈출 이동은 항상 허용!
          const curW = map3dCtrl?.isPointOnWater?.(state.pos.lat, state.pos.lng);
          const nxtW = map3dCtrl?.isPointOnWater?.(state.pos.lat + dLatStep, state.pos.lng + dLngStep);
          const targetW = map3dCtrl?.isPointOnWater?.(state.pos.targetLat, state.pos.targetLng);
          const hitLandObj = Boolean(bldg?.getNoObjectZoneReason?.(state.pos.lat + dLatStep, state.pos.lng + dLngStep, 4));
          if (curW === false && targetW !== true && (nxtW === false || hitLandObj)) {
            state.pos.targetLat = null;
            state.pos.targetLng = null;
            blockedDeep = true;
            oceanVoyageApi?.updateOceanHudBar?.();
            if (now - (state.lastShoreWarnAt || 0) > 3500) {
              state.lastShoreWarnAt = now;
              showBanner("🏝️ 섬/육지 해안에 도착했습니다! 하단 [🏝️ 하선] 버튼으로 상륙하거나 바다를 클릭해 다시 출항하세요.", 4200, "ok");
            }
          }
        }
        if (!blockedDeep) {
          let nLat = state.pos.lat + dLatStep;
          let nLng = state.pos.lng + dLngStep;
          const stepClub = getNightclubAt(state.pos.lat, state.pos.lng, 12);
          if (stepClub && nightclubApi?.isEntered?.(stepClub.tileKey)) {
            const safeStep = clampToNightclubDanceFloor(stepClub, nLat, nLng);
            nLat = safeStep.lat;
            nLng = safeStep.lng;
          }
          state.pos.lat = nLat;
          state.pos.lng = nLng;
          state.pos.depth = nextDepth;
          state.pos.depthLat = state.pos.lat;
          state.pos.depthLng = state.pos.lng;
        }
        if (blockedDeep || flyingDragon || oceanSailing) {
          // 이동 취소 (깊은 물 앞에서 정지) / 드래곤 비행·대양 범선 항해 중에는 기존 소형 배 자동 승선·하선 처리 없음
        } else if (nextDepth === "deep" && !state.player.sailing && playerHasBoat()) {
          if (state.player?.oceanState?.hasShip && oceanVoyageApi?.boardMyShip) {
            // 범선은 워프되지 않음: 바다에 들어가면 범선이 원래 정박해 있던 위치로 자동 승선!
            if (state.player.mounted) { state.player.mounted = false; state.horseDistAccM = 0; }
            oceanVoyageApi.boardMyShip();
          } else {
            state.player.sailing = true;
            if (state.player.mounted) { state.player.mounted = false; state.horseDistAccM = 0; }
            showBanner("⛵ 배에 승선했습니다! 깊은 물을 항해합니다. (이동 속도 ×2.2)", 3500);
          }
        } else if (nextDepth !== "deep" && state.player.sailing) {
          // 인접 영지 경계를 넘을 때 수심 데이터가 아직 미로드 상태이면 임시 "land" 오판으로 하선시키지 않음!
          const curTk = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
          const curTerr = state.territories[curTk];
          const curPaths = getCachedWaterPaths(curTk);
          const waterLoaded = curTerr?.terrainType === "SEA" ? false : (curPaths && curPaths.length > 0);
          if (!waterLoaded && curTerr?.bounds && !curTerr._waterFetchQueued) {
            curTerr._waterFetchQueued = true;
            fetchTileWaterPaths(curTerr.bounds).catch(() => {});
          }
          if (waterLoaded) {
            state.player.sailing = false;
            showBanner(nextDepth === "shallow" ? "⚓ 얕은 물에 하선했습니다. (얕은 물: 이동 속도 감소)" : "⚓ 육지에 상륙했습니다!", 3000);
          }
        } else if (nextDepth === "shallow" && curDepth === "land" && now - (state.lastShallowInfoAt || 0) > 20000) {
          state.lastShallowInfoAt = now;
          showBanner("🌊 얕은 물에 들어섰습니다. 걸어서 건널 수 있지만 이동 속도가 느려집니다.", 3000);
        }
        // ⛵ 대양 범선 항해 연료비: 100m당 100골드 소비!
        if (oceanSailing && !blockedDeep) {
          const movedShipM = Math.min(d, stepM);
          state.shipDistAccM = (state.shipDistAccM || 0) + movedShipM;
          if (state.shipDistAccM >= 100) {
            const units100m = Math.floor(state.shipDistAccM / 100);
            const costG = units100m * 100;
            if (state.gpBalance < costG) {
              state.shipDistAccM = 0;
              state.pos.targetLat = null;
              state.pos.targetLng = null;
              if (now - (state.lastShipGoldWarnAt || 0) > 4000) {
                state.lastShipGoldWarnAt = now;
                showBanner("🪙 범선 항해 골드가 부족합니다! (100m당 100골드 필요 · 골드를 확보한 뒤 다시 항해하세요)", 4500);
              }
            } else {
              state.shipDistAccM -= units100m * 100;
              state.gpBalance -= costG;
              floatText(state.pos.lat, state.pos.lng, `-${costG.toLocaleString()}G ⛵`, "#fde047");
              updateHUD();
            }
          }
        }
        // 말 탑승 중 이동 거리 10m당 -1 골드 차감 (골드 부족 시 자동 하차!)
        if (state.player.mounted && !blockedDeep) {
          const movedM = Math.min(d, stepM);
          state.horseDistAccM = (state.horseDistAccM || 0) + movedM;
          if (state.horseDistAccM >= 10) {
            const steps10m = Math.floor(state.horseDistAccM / 10);
            state.horseDistAccM -= steps10m * 10;
            if (state.gpBalance < steps10m) {
              const paid = Math.max(0, Math.floor(state.gpBalance));
              if (paid > 0) {
                state.gpBalance -= paid;
                queueGpDelta(-paid);
              }
              state.player.mounted = false;
              state.horseDistAccM = 0;
              if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
              notifyError("골드가 부족하여 말에서 자동 하차했습니다! (말 이동비: 10m당 1 골드)");
            } else {
              state.gpBalance -= steps10m;
              queueGpDelta(-steps10m);
              if (animTick % 6 === 0) floatText(state.pos.lat, state.pos.lng, `🐴 -${steps10m} 골드`, "#fbbf24");
            }
          }
          if (animTick % 3 === 0) spawnDustPuff(state.pos.lat, state.pos.lng);
        }
        // 🐉 드래곤 비행 중 이동 거리 10m당 -10 골드 (골드 부족 시 자동 하강·하차)
        if (flyingDragon && !blockedDeep) {
          const movedM = Math.min(d, stepM);
          state.dragonDistAccM = (state.dragonDistAccM || 0) + movedM;
          if (state.dragonDistAccM >= 10) {
            const steps10m = Math.floor(state.dragonDistAccM / 10);
            state.dragonDistAccM -= steps10m * 10;
            const cost = steps10m * DRAGON_GOLD_PER_10M;
            if (state.gpBalance < cost) {
              const paid = Math.max(0, Math.floor(state.gpBalance));
              if (paid > 0) {
                state.gpBalance -= paid;
                queueGpDelta(-paid, "myworld_dragon_ride", "드래곤 비행비");
              }
              setDragonMounted(false);
              notifyError(`골드가 부족하여 드래곤에서 내렸습니다! (드래곤 비행비: 10m당 ${DRAGON_GOLD_PER_10M} 골드)`);
            } else {
              state.gpBalance -= cost;
              queueGpDelta(-cost, "myworld_dragon_ride", "드래곤 비행비");
              if (animTick % 6 === 0) floatText(state.pos.lat, state.pos.lng, `🐉 -${cost} 골드`, "#fb923c");
            }
          }
        }
        if (blockedDeep) state.pos.anim = "idle";
        else if (now > state.pos.animUntil) state.pos.anim = (horseMult > 1 || greenMult > 1 || d > 70) ? "run" : "walk";
      }
      ensurePlayerMarker();
      playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
    } else if (now > state.pos.animUntil && state.pos.anim !== "idle" && !state.isDead) {
      state.pos.anim = "idle";
    }

    if (playerMarker) {
      updatePlayerMarkerInPlace();
    }

    // 2. Passive HP/MP regen (1초 주기: 사망 중·전투 중 HP 자연회복 절대 금지, MP 소량 회복)
    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    if (now - state.lastRegenAt >= 1000) {
      state.lastRegenAt = now;
      const regenFx = map3dCtrl?.getTerrainFeatureAt?.(state.pos.lat, state.pos.lng);
      const parkRegenMult = regenFx?.regenMult || 1.0;
      const tBadge = $("hudTerrainFxBadge");
      if (tBadge) {
        if (regenFx?.label) {
          tBadge.textContent = regenFx.label;
          tBadge.style.display = "inline-flex";
        } else {
          tBadge.style.display = "none";
        }
      }
      if (!state.isDead && state.player.hp > 0 && now > state.inCombatUntil && state.player.hp < derived.maxHp) {
        state.player.hp = Math.min(derived.maxHp, state.player.hp + Math.round(12 * parkRegenMult));
      }
      if (!state.isDead && state.player.mp < derived.maxMp) {
        state.player.mp = Math.min(derived.maxMp, state.player.mp + Math.round(5 * parkRegenMult));
      }
      const bRemLive = Math.max(0, Math.ceil(((state.player.braveBuffUntil || 0) - now) / 1000));
      const gRemLive = Math.max(0, Math.ceil(((state.player.greenBuffUntil || 0) - now) / 1000));
      if ($("cntBrave")) $("cntBrave").textContent = bRemLive > 0 ? `${state.player.consumables?.bravePotion || 0}(${bRemLive}s)` : (state.player.consumables?.bravePotion || 0);
      $("slotBrave")?.classList.toggle("brave-on", bRemLive > 0);
      if ($("cntGreen")) $("cntGreen").textContent = gRemLive > 0 ? `${state.player.consumables?.greenPotion || 0}(${gRemLive}s)` : (state.player.consumables?.greenPotion || 0);
      $("slotGreen")?.classList.toggle("green-on", gRemLive > 0);
    }

    // 3. Animate Miners, Guards, Trade Ships & Tower Auto-Defense
    state.structures.forEach((s) => {
      const entry = structMarkers.get(s.id);
      if (!entry) return;

      if (s.type === "MINE" && entry.extraMarker && entry.minerState) {
        // 광부 루프: 금광 바로 앞 채굴(MINING) -> 금화 들고 성으로 이동(TO_CASTLE) -> 성에 납품(+골드/+G) -> 금광 복귀(TO_MINE)
        const ms = entry.minerState;
        // 🪨 갱도 붕괴: 광부가 갇혀 보이지 않음 (구출 전까지 납품 중지)
        const mel = entry.extraMarker.getElement?.();
        if (mel) mel.style.opacity = s.collapsed ? "0" : "";
        if (s.collapsed) { ms.phase = "MINING"; ms.phaseUntil = Date.now() + 3000; return; }
        const terr = state.territories[s.tileKey];
        const castleLat = terr?.castleLat ?? terr?.bounds?.centerLat ?? s.lat;
        const castleLng = terr?.castleLng ?? terr?.bounds?.centerLng ?? s.lng;
        // 금광 입구 바로 옆(약 5m)에 밀착해 실제 금광을 향해 곡괭이질!
        const mineLat = s.lat - 0.00003;
        const mineLng = s.lng - 0.00005;
        let animName = "mine";
        let carryHtml = "";

        // 광부 이동 속도: 시속 17 km/h 정밀 튜닝
        const MINER_STEP_M = (17000 / 3600) * 0.09;
        if (ms.phase === "MINING") {
          animName = "mine";
          ms.lat = mineLat;
          ms.lng = mineLng;
          ms.flip = false; // 광산(오른쪽)을 바라보며 채굴
          if (now >= ms.phaseUntil) {
            ms.phase = "TO_CASTLE";
          }
        } else if (ms.phase === "TO_CASTLE") {
          animName = "walk";
          carryHtml = `<div class="miner-carry">🪙</div>`;
          const d = distMeters(ms.lat, ms.lng, castleLat, castleLng);
          if (d <= 20) {
            if (s.collapsed) {
              if (Math.random() < 0.3) floatText(castleLat, castleLng, "🪨 갱도가 무너져 광부가 갇혀 있어요!", "#fca5a5");
            } else if (s.ownerId === state.userId) {
              const mr = calcMineRates(s);
              const deliverGp = Math.min(mr.remRes, Math.max(0.5, mr.gpPerMin * 0.25));
              if (deliverGp > 0) {
                s.reserveRemainGp = Math.max(0, mr.remRes - deliverGp);
                creditGp(deliverGp);
                state.player.gold = (state.player.gold || 0) + Math.round(deliverGp * 20);
                floatText(castleLat, castleLng, `⛏️ 광부${mr.miners} 납품 +${deliverGp.toFixed(1)} 골드`, "#fde047");
                renderSingleStructure(s);
              }
            }
            ms.phase = "TO_MINE";
          } else {
            const ratio = Math.min(1, MINER_STEP_M / d);
            ms.flip = castleLng < ms.lng;
            ms.lat += (castleLat - ms.lat) * ratio;
            ms.lng += (castleLng - ms.lng) * ratio;
          }
        } else if (ms.phase === "TO_MINE") {
          animName = "walk";
          const d = distMeters(ms.lat, ms.lng, mineLat, mineLng);
          if (d <= 5) {
            ms.lat = mineLat;
            ms.lng = mineLng;
            ms.flip = false;
            ms.phase = "MINING";
            ms.phaseUntil = now + 3200;
          } else {
            const ratio = Math.min(1, MINER_STEP_M / d);
            ms.flip = mineLng < ms.lng;
            ms.lat += (mineLat - ms.lat) * ratio;
            ms.lng += (mineLng - ms.lng) * ratio;
          }
        }

        entry.extraMarker.setLatLng([ms.lat, ms.lng]);
        const mUrl = getMinerFrameUrl(animName, animTick);
        const mEl = entry.extraMarker.getElement();
        const mImg = mEl?.querySelector("img.miner-img");
        if (mImg) {
          if (mImg.getAttribute("src") !== mUrl) mImg.src = mUrl;
          mImg.style.transform = ms.flip ? "scaleX(-1)" : "";
          let carryEl = mEl.querySelector(".miner-carry");
          if (carryHtml && !carryEl) {
            carryEl = document.createElement("div");
            carryEl.className = "miner-carry";
            carryEl.textContent = "🪙";
            mImg.parentElement?.insertBefore(carryEl, mImg);
          } else if (!carryHtml && carryEl) {
            carryEl.remove();
          }
        } else {
          entry.extraMarker.setIcon(L.divIcon({
            className: "",
            html: `<div class="wm-marker">${carryHtml}<img class="miner-img" src="${mUrl}" alt="광부" /></div>`,
            iconSize: [38, 44],
            iconAnchor: [19, 34]
          }));
        }
      } else if (isAllyCombatUnit(s.type)) {
        const isOwnUnit = (u) => {
          if (!u || u.isAiDefense || u.fromDbRemote) return false;
          if (u.ownerId === state.userId || u.ownerId === "local_player") return true;
          const ot = state.territories[u.tileKey];
          return Boolean(ot && ot.ownerId === state.userId && !String(u.ownerId || "").startsWith("rival_"));
        };
        const isFriendlyUnit = (u) => isOwnUnit(u) || isGuildAllyOwner(u?.ownerId);
        const isMine = isOwnUnit(s);
        const isGuildAllyUnit = !isMine && isGuildAllyOwner(s.ownerId);
        if (isMine && s.ownerId !== state.userId) s.ownerId = state.userId;
        const isSiegeEngine = s.type === "MOBILE_CANNON" || s.type === "CATAPULT";
        let gAnim = "idle";
        const GUARD_STEP_M = (20000 / 3600) * 0.09; // 약 20 km/h (0.50 m/90ms tick)

        if (s.isWreck || isGuildAllyUnit) {
          // 1차 파손(반파) 상태 또는 길드 동맹 유닛: 오사 방지
          gAnim = "idle";
        } else if (!isMine) {
          // 경비병 상태 분리: 평시 방어(aiRole="guard", isSiegeMode=false) vs 공성 출격(aiRole="siege", isSiegeMode=true)
          if (s.homeLat === undefined) { s.homeLat = s.lat; s.homeLng = s.lng; }
          // 🏟️ 초소가 경기장 안이면 경기장 밖으로 옮김 (v0.224)
          if (isInStadiumZone(s.homeLat, s.homeLng, 10)) { const ph = pushOutsideStadiumZone(s.homeLat, s.homeLng, 20); s.homeLat = ph.lat; s.homeLng = ph.lng; }
          const enemySiegeMode = Boolean(s.isSiegeMode);
          s.aiRole = enemySiegeMode ? "siege" : "guard";
          s.returningHome = false;

          const curGuardTileKey = latLngToTile(s.lat, s.lng, TILE_ZOOM).key;
          const ownTileKey = s.tileKey || latLngToTile(s.homeLat, s.homeLng, TILE_ZOOM).key;

          let foe = null;
          if (!enemySiegeMode && curGuardTileKey !== ownTileKey) {
            // 평시 방어 경비병이 영지 경계를 벗어난 상태면 즉시 추격 중단 & 본진 초소로 복귀!
            s.aggro = false;
          } else {
            const scanRange = enemySiegeMode ? 1500 : (s.aggro ? 320 : 100);
            const cand = findNearestHostileToEnemy(s.lat, s.lng, scanRange);
            if (cand) {
              const foeTileKey = latLngToTile(cand.lat, cand.lng, TILE_ZOOM).key;
              if (enemySiegeMode || foeTileKey === ownTileKey) {
                foe = cand;
                if (foe.dist <= 100 || enemySiegeMode) s.aggro = true;
              } else {
                // 적이 내 영지 경계(ownTileKey) 밖으로 도주 시 즉시 추격 중단!
                s.aggro = false;
              }
            } else {
              s.aggro = false;
            }
          }

          if (foe && s.aggro) {
            if (foe.dist > MELEE_RANGE_M) {
              const ratio = Math.min(1, GUARD_STEP_M / foe.dist);
              const nextLat = s.lat + (foe.lat - s.lat) * ratio;
              const nextLng = s.lng + (foe.lng - s.lng) * ratio;
              const nextTileKey = latLngToTile(nextLat, nextLng, TILE_ZOOM).key;
              if ((!enemySiegeMode && nextTileKey !== ownTileKey) || isInStadiumZone(nextLat, nextLng, 0)) {
                // 영지 경계선 도달 시 즉시 추격 중단 및 초소 복귀 · 🏟️ 경기장 안으로는 들어가지 않음 (v0.224)
                s.aggro = false;
              } else {
                s.dir = getMoveDirection(foe.lat - s.lat, foe.lng - s.lng);
                s.lat = nextLat;
                s.lng = nextLng;
                entry.marker.setLatLng([s.lat, s.lng]);
                gAnim = "walk";
              }
            } else {
              gAnim = "attack";
              if (now - entry.lastShotAt >= 1500) {
                entry.lastShotAt = now;
                spawnSlashArc(foe.lat, foe.lng);
                if (foe.kind === "guard") hurtAllyGuard(foe.guard, s.dmg || 120, "🔴적경비");
                else hurtPlayer(s.dmg || 120, "🛡️적 경비병", { category: "hit", lat: s.lat, lng: s.lng });
              }
            }
          }

          // 평시 방어 모드에서 적이 없거나 경계를 넘어 추격 중단 시: 스폰 초소(homeLat/homeLng)로 복귀 후 대기
          if ((!foe || !s.aggro) && !enemySiegeMode) {
            const dHome = distMeters(s.lat, s.lng, s.homeLat, s.homeLng);
            if (dHome > 6) {
              const returnStep = Math.min(dHome, GUARD_STEP_M * 1.45);
              const ratio = returnStep / dHome;
              s.dir = getMoveDirection(s.homeLat - s.lat, s.homeLng - s.lng);
              s.lat += (s.homeLat - s.lat) * ratio;
              s.lng += (s.homeLng - s.lng) * ratio;
              entry.marker.setLatLng([s.lat, s.lng]);
              gAnim = "walk";
              s.returningHome = true;
            } else {
              gAnim = "idle";
            }
          }
        } else {
          // 내 경비대(창기병/도끼광전사/성기사) & 본진 공성병기(이동식 대포/투석기):
          // 1순위: 주변 적 몬스터·적 경비병·적 타워 자동 요격 및 반격!
          // 2순위: 공성 중(siegeTerr)이면 적 성(Castle) 합동 공격!
          // 3순위: 소환 대기 또는 본진 귀환
          const gs = getCombatStructureStats(s);
          const spec = STRUCTURE_SPECS[s.type];
          if (!s.maxHp) { s.maxHp = gs.maxHp; s.hp = gs.maxHp; }
          if (s.homeLat === undefined) { s.homeLat = s.lat; s.homeLng = s.lng; }

          const atkRange = s.type === "CATAPULT" ? 100 : s.type === "MOBILE_CANNON" ? 140 : MELEE_RANGE_M;
          const marchStep = isSiegeEngine ? 1.45 : 2.2;

          // 공성 대상 영지 자동 판별: activeSiegeTileKey → 유닛의 siegeTargetTileKey → 유닛이 현재 서 있는 적 영지
          const unitCurTileKey = latLngToTile(s.lat, s.lng, TILE_ZOOM).key;
          const standingTerr = state.territories[unitCurTileKey];
          const siegeTerr = (state.activeSiegeTileKey && state.territories[state.activeSiegeTileKey])
            || (s.siegeTargetTileKey && state.territories[s.siegeTargetTileKey])
            || ((s.summoned || s.isSiegeMode) && standingTerr && standingTerr.ownerId !== state.userId && !isGuildAllyOwner(standingTerr.ownerId) ? standingTerr : null);
          const siegeActive = Boolean(siegeTerr && siegeTerr.ownerId !== state.userId && !isGuildAllyOwner(siegeTerr.ownerId) && getTerritoryWarStatus(siegeTerr).state === "active");
          // 아군 경비대/공성병기 상태 분리: 공성전 출격(aiRole="siege") vs 평시 방어(aiRole="guard")
          const unitSiegeMode = Boolean(siegeActive && (s.summoned || s.isSiegeMode || unitCurTileKey === siegeTerr.tileKey));
          s.isSiegeMode = unitSiegeMode;
          s.aiRole = unitSiegeMode ? "siege" : "guard";
          const unitHomeTileKey = s.tileKey || latLngToTile(s.homeLat, s.homeLng, TILE_ZOOM).key;

          // 공성 출격 시 넓은 탐지 반경(360m)으로 적 수비대·타워·집결 몬스터를 적극 교전!
          const detectRange = unitSiegeMode ? Math.max(360, atkRange) : Math.max(150, atkRange);
          let nearEnemy = null;
          let bestEnemyDist = detectRange;

          if (unitSiegeMode && siegeActive) {
            state.monsters.forEach((m) => {
              if (m.dead || m.tileKey !== siegeTerr.tileKey) return;
              const dm = distMeters(s.lat, s.lng, m.lat, m.lng);
              if (dm <= bestEnemyDist) {
                bestEnemyDist = dm;
                nearEnemy = { kind: "monster", target: m, lat: m.lat, lng: m.lng, dist: dm };
              }
            });
          }
          if (!unitSiegeMode) {
            // 🛡️ 평시 방어: 내 영지(또는 소환되어 서 있는 자리)에서 공격 태세(aggro)인 몬스터를 요격
            state.monsters.forEach((m) => {
              if (m.dead || !m.aggro || m.royalConvoy) return;
              const mTileKey = latLngToTile(m.lat, m.lng, TILE_ZOOM).key;
              if (mTileKey !== unitHomeTileKey && !(s.summoned && mTileKey === unitCurTileKey)) return;
              const dm = distMeters(s.lat, s.lng, m.lat, m.lng);
              if (dm <= bestEnemyDist) {
                bestEnemyDist = dm;
                nearEnemy = { kind: "monster", target: m, lat: m.lat, lng: m.lng, dist: dm };
              }
            });
          }
          state.structures.forEach((es) => {
            if (es.id === s.id || isFriendlyUnit(es) || es.isWreck) return;
            if (!(es.type === "GUARD" || es.type === "ARCHER" || es.type === "CANNON" || isAllyCombatUnit(es.type))) return;
            const esTerr = state.territories[es.tileKey];
            const esCurTileKey = latLngToTile(es.lat, es.lng, TILE_ZOOM).key;
            // 공성전 출격 모드: 영지 제한 없이 모든 적 수비대·타워 공격
            // 소환된 상태에서 적 영지에 진입해 교전 중이면 적 수비대/타워에 반격
            // 평시 방어 모드: 내 영지(unitHomeTileKey) 내부에 침입한 적만 인식
            const canEngageEs = unitSiegeMode
              ? true
              : (s.summoned && esCurTileKey === unitCurTileKey && standingTerr && standingTerr.ownerId !== state.userId && !isGuildAllyOwner(standingTerr.ownerId))
                ? true
                : (esCurTileKey === unitHomeTileKey && esTerr && esTerr.ownerId === state.userId && (esTerr.underAttackUntil > now || esTerr.castleHp < esTerr.castleMaxHp));
            if (!canEngageEs) return;
            const de = distMeters(s.lat, s.lng, es.lat, es.lng);
            if (de <= bestEnemyDist) {
              bestEnemyDist = de;
              nearEnemy = { kind: "defense", target: es, lat: es.lat, lng: es.lng, dist: de };
            }
          });
          // ⚔️ 반격: 최근 10초 내 나를 때린 몬스터는 영지 경계와 상관없이 최우선 반격 (맞고만 있지 않음)
          if (s.lastMonsterAttackerId && now - (s.lastMonsterHitAt || 0) < 10000) {
            const am = state.monsters.find((m) => m && !m.dead && m.id === s.lastMonsterAttackerId);
            const da = am ? distMeters(s.lat, s.lng, am.lat, am.lng) : Infinity;
            if (am && da <= Math.max(200, detectRange)) {
              nearEnemy = { kind: "monster", target: am, lat: am.lat, lng: am.lng, dist: da, isRetaliation: true };
            } else {
              s.lastMonsterAttackerId = null;
            }
          }
          // 🔥 화력 집중: 공성장비(이동식 대포·투석기) 및 소환 병력은 유저가 현재 공격 중인 대상을 최우선으로 함께 타격!
          let focusCastleTerr = null;
          const pFocus = (isSiegeEngine || s.summoned) && state.playerFocusTarget && now < state.playerFocusTarget.until
            ? state.playerFocusTarget
            : null;
          if (pFocus) {
            const focusRange = 380;
            if (pFocus.kind === "monster") {
              const fm = state.monsters.find((m) => m && !m.dead && m.id === pFocus.id);
              if (fm) {
                const df = distMeters(s.lat, s.lng, fm.lat, fm.lng);
                if (df <= focusRange) {
                  nearEnemy = { kind: "monster", target: fm, lat: fm.lat, lng: fm.lng, dist: df, isPlayerFocus: true };
                }
              }
            } else if (pFocus.kind === "defense") {
              const fe = state.structures.find((es) => es && es.id === pFocus.id && !es.isWreck && !isFriendlyUnit(es));
              if (fe) {
                const df = distMeters(s.lat, s.lng, fe.lat, fe.lng);
                if (df <= focusRange) {
                  nearEnemy = { kind: "defense", target: fe, lat: fe.lat, lng: fe.lng, dist: df, isPlayerFocus: true };
                }
              }
            } else if (pFocus.kind === "castle") {
              const ft = pFocus.tileKey ? state.territories[pFocus.tileKey] : null;
              if (ft && ft.ownerId !== state.userId && !isGuildAllyOwner(ft.ownerId) && !(ft.ownerId && ft.isCapital) && (ft.castleHp ?? 0) > 0) {
                const fcLat = ft.castleLat ?? ft.bounds.centerLat;
                const fcLng = ft.castleLng ?? ft.bounds.centerLng;
                if (distMeters(s.lat, s.lng, fcLat, fcLng) <= focusRange) {
                  nearEnemy = null;
                  focusCastleTerr = ft;
                }
              }
            }
          }
          // 🐉 레이드 출격 유닛: 레이드 보스를 향해 진군·공격 (v0.172)
          const raidBoss = (s.summoned && s.raidBossId && activeWorldBoss && activeWorldBoss.id === s.raidBossId
            && activeWorldBoss.status === "active" && activeWorldBoss.lat != null) ? activeWorldBoss : null;
          if (raidBoss) {
            const dBoss = distMeters(s.lat, s.lng, raidBoss.lat, raidBoss.lng);
            const stopRange = isSiegeEngine ? Math.min(atkRange, 60) : 14;
            s.dir = getMoveDirection(raidBoss.lat - s.lat, raidBoss.lng - s.lng);
            if (dBoss > stopRange) {
              const ratio = Math.min(1, (marchStep * 1.6) / dBoss);
              s.lat += (raidBoss.lat - s.lat) * ratio;
              s.lng += (raidBoss.lng - s.lng) * ratio;
              entry.marker.setLatLng([s.lat, s.lng]);
              gAnim = "walk";
            } else {
              gAnim = "attack";
              const cd = spec?.cooldownMs || 1450;
              if (now - entry.lastShotAt >= cd) {
                entry.lastShotAt = now;
                s.fireUntil = now + 440;
                const raidMult = s.type === "CATAPULT" ? 2.5 : s.type === "MOBILE_CANNON" ? 1.8 : 1.0;
                const raidDmg = Math.max(1, Math.round(gs.dmg * raidMult));
                const bLat = raidBoss.lat, bLng = raidBoss.lng;
                broadcastRaidUnitFire(s, bLat, bLng, raidDmg);
                const landHit = () => {
                  spawnBurst(bLat, bLng, s.type === "CATAPULT" ? "#f97316" : "#fde047", isSiegeEngine ? 110 : 70);
                  floatText(bLat, bLng, `${spec.icon}아군 -${raidDmg.toLocaleString()}`, "#67e8f9");
                  setWorldBossAnim("hit", 260);
                  queueRaidUnitDamage(raidBoss.id, raidDmg);
                };
                if (isSiegeEngine) {
                  const a = map.latLngToContainerPoint([s.lat, s.lng]);
                  const b2 = map.latLngToContainerPoint([bLat, bLng]);
                  const proj = document.createElement("div");
                  proj.className = s.type === "CATAPULT" ? "boulder-proj" : "cannon-proj";
                  proj.style.cssText = `left:${a.x}px;top:${a.y}px;`;
                  map.getContainer().appendChild(proj);
                  requestAnimationFrame(() => requestAnimationFrame(() => { proj.style.left = `${b2.x}px`; proj.style.top = `${b2.y}px`; }));
                  SFX.cannon();
                  setTimeout(() => { proj.remove(); landHit(); }, s.type === "CATAPULT" ? 520 : 440);
                } else {
                  spawnSlashArc(bLat, bLng);
                  SFX.slash();
                  landHit();
                }
              }
            }
          } else if (nearEnemy) {
            s.dir = getMoveDirection(nearEnemy.lat - s.lat, nearEnemy.lng - s.lng);
            if (nearEnemy.dist > atkRange) {
              const ratio = Math.min(1, marchStep / nearEnemy.dist);
              const nextLat = s.lat + (nearEnemy.lat - s.lat) * ratio;
              const nextLng = s.lng + (nearEnemy.lng - s.lng) * ratio;
              if (!unitSiegeMode && !nearEnemy.isPlayerFocus && !nearEnemy.isRetaliation && latLngToTile(nextLat, nextLng, TILE_ZOOM).key !== unitHomeTileKey) {
                // 평시 방어 모드에서는 내 영지 경계 밖으로 추격하지 않음
                gAnim = "idle";
              } else {
                s.lat = nextLat;
                s.lng = nextLng;
                entry.marker.setLatLng([s.lat, s.lng]);
                gAnim = "walk";
              }
            } else {
              gAnim = "attack";
              const cd = spec?.cooldownMs || 1450;
              if (now - entry.lastShotAt >= cd) {
                entry.lastShotAt = now;
                s.fireUntil = now + 440;
                const hitDmg = gs.dmg;
                const applyAllyHit = () => {
                  if (nearEnemy.kind === "monster") {
                    const m = nearEnemy.target;
                    if (m.dead) return;
                    m.aggro = true;
                    m.hp -= hitDmg;
                    m.anim = "hit";
                    m.animUntil = Date.now() + 260;
                    floatText(m.lat, m.lng, `${spec.icon}아군 -${hitDmg}`, "#67e8f9");
                    if (m.hp <= 0) killMonster(m);
                    else {
                      const mk = monsterMarkers.get(m.id);
                      if (mk) updateMonsterMarkerInPlace(m, mk);
                    }
                  } else {
                    const es = nearEnemy.target;
                    if (!es || es.isWreck || isFriendlyUnit(es)) return;
                    if (!es.maxHp) { es.maxHp = getCombatStructureStats(es).maxHp; es.hp = es.maxHp; }
                    es.hp = Math.max(0, es.hp - hitDmg);
                    floatText(es.lat, es.lng, `${spec.icon}아군 -${hitDmg}`, "#67e8f9");
                    if (es.hp <= 0) {
                      es.isWreck = true;
                      es.wreckMaxHp = Math.max(400, Math.round(es.maxHp * 0.6));
                      es.wreckHp = es.wreckMaxHp;
                      floatText(es.lat, es.lng, "🔧 적 수비대 파손!", "#fb923c");
                    }
                    renderSingleStructure(es);
                  }
                };
                if (isSiegeEngine) {
                  const a = map.latLngToContainerPoint([s.lat, s.lng]);
                  const b = map.latLngToContainerPoint([nearEnemy.lat, nearEnemy.lng]);
                  const proj = document.createElement("div");
                  proj.className = s.type === "CATAPULT" ? "boulder-proj" : "cannon-proj";
                  proj.style.cssText = `left:${a.x}px;top:${a.y}px;`;
                  map.getContainer().appendChild(proj);
                  requestAnimationFrame(() => requestAnimationFrame(() => { proj.style.left = `${b.x}px`; proj.style.top = `${b.y}px`; }));
                  SFX.cannon();
                  setTimeout(() => {
                    proj.remove();
                    spawnBurst(nearEnemy.lat, nearEnemy.lng, s.type === "CATAPULT" ? "#f97316" : "#fde047", s.type === "CATAPULT" ? 110 : 85);
                    applyAllyHit();
                  }, s.type === "CATAPULT" ? 520 : 440);
                } else {
                  spawnSlashArc(nearEnemy.lat, nearEnemy.lng);
                  SFX.slash();
                  applyAllyHit();
                }
              }
            }
          } else if (focusCastleTerr || (siegeActive && siegeTerr && siegeTerr.ownerId !== state.userId)) {
            const targetCastle = focusCastleTerr || siegeTerr;
            const cLat = targetCastle.castleLat ?? targetCastle.bounds.centerLat;
            const cLng = targetCastle.castleLng ?? targetCastle.bounds.centerLng;
            const dCastle = distMeters(s.lat, s.lng, cLat, cLng);
            const stopRange = atkRange;
            s.dir = getMoveDirection(cLat - s.lat, cLng - s.lng);
            if (dCastle > stopRange) {
              const ratio = Math.min(1, marchStep / dCastle);
              s.lat += (cLat - s.lat) * ratio;
              s.lng += (cLng - s.lng) * ratio;
              entry.marker.setLatLng([s.lat, s.lng]);
              gAnim = "walk";
            } else {
              gAnim = "attack";
              const cd = spec?.cooldownMs || 1450;
              if (now - entry.lastShotAt >= cd) {
                entry.lastShotAt = now;
                s.fireUntil = now + 440;
                const siegeMult = s.type === "CATAPULT" ? 2.5 : s.type === "MOBILE_CANNON" ? 1.8 : 1.0;
                const finalDmg = Math.round(gs.dmg * siegeMult);
                if (isSiegeEngine) {
                  // 대포 포탄 / 투석기 불타는 거석 발사 연출!
                  const a = map.latLngToContainerPoint([s.lat, s.lng]);
                  const b = map.latLngToContainerPoint([cLat, cLng]);
                  const proj = document.createElement("div");
                  proj.className = s.type === "CATAPULT" ? "boulder-proj" : "cannon-proj";
                  proj.style.cssText = `left:${a.x}px;top:${a.y}px;`;
                  map.getContainer().appendChild(proj);
                  requestAnimationFrame(() => requestAnimationFrame(() => { proj.style.left = `${b.x}px`; proj.style.top = `${b.y}px`; }));
                  SFX.cannon();
                  setTimeout(() => {
                    proj.remove();
                    spawnBurst(cLat, cLng, s.type === "CATAPULT" ? "#f97316" : "#fde047", s.type === "CATAPULT" ? 140 : 100);
                    targetCastle.castleHp = Math.max(0, targetCastle.castleHp - finalDmg);
                    floatText(cLat, cLng, `${spec.icon}${spec.name} -${finalDmg}`, "#fde047");
                    if (targetCastle.castleHp <= 0) completeConquest(targetCastle.tileKey);
                    else renderTerritoryTile(targetCastle.tileKey);
                  }, s.type === "CATAPULT" ? 560 : 480);
                } else {
                  targetCastle.castleHp = Math.max(0, targetCastle.castleHp - finalDmg);
                  spawnSlashArc(cLat, cLng);
                  floatText(cLat, cLng, `${spec.icon}아군Lv.${gs.level} -${finalDmg}`, "#67e8f9");
                  if (targetCastle.castleHp <= 0) completeConquest(targetCastle.tileKey);
                  else renderTerritoryTile(targetCastle.tileKey);
                }
              }
            }
          } else {
            // 소환된 병력은 소환 진형에서 대기, 귀환 명령 시 본진(homeLat/Lng)으로 복귀!
            const waitLat = s.summoned && s.summonLat != null ? s.summonLat : s.homeLat;
            const waitLng = s.summoned && s.summonLng != null ? s.summonLng : s.homeLng;
            const dHome = distMeters(s.lat, s.lng, waitLat, waitLng);
            if (dHome > 8) {
              const ratio = Math.min(1, 2.0 / dHome);
              s.dir = getMoveDirection(waitLat - s.lat, waitLng - s.lng);
              s.lat += (waitLat - s.lat) * ratio;
              s.lng += (waitLng - s.lng) * ratio;
              entry.marker.setLatLng([s.lat, s.lng]);
              gAnim = "walk";
            } else {
              gAnim = "idle";
            }
          }
        }
        const gUrl = isSiegeEngine
          ? getSiegeFrameUrl(s.type, s.dir, gAnim, animTick, s.fireUntil, now)
          : getGuardFrameUrl(s.level || 1, gAnim, animTick, s.type);
        const hpPct = s.isWreck
          ? Math.max(0, Math.min(100, ((s.wreckHp || 0) / (s.wreckMaxHp || 1)) * 100))
          : (s.maxHp ? Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100)) : 100);
        const hpBar = `<div class="wm-hp-bar"><div class="wm-hp-fill ${isMine && !s.isWreck ? "ally" : ""}" style="width:${hpPct}%;${s.isWreck ? "background:#f97316;" : ""}"></div></div>`;
        const allyRing = isMine && !s.isWreck ? `<div class="ally-ring"></div>` : "";
        const wreckStyle = s.isWreck ? "filter:grayscale(1) brightness(0.58);" : "";
        const siegeDirCls = isSiegeEngine ? `dir-${s.dir || "right"} ${gAnim === "walk" ? "siege-roll" : ""} ${now < (s.fireUntil || 0) ? "siege-fire" : ""}` : "";
        const spec = STRUCTURE_SPECS[s.type] || { icon: "🛡️", name: "가드" };
        const guardLabel = s.isWreck
          ? `🔧 ${spec.name.split(" ")[0]} 파손(수리)`
          : isMine
            ? (s.aiRole === "siege" ? `⚔️ [공성] ${spec.name.split(" ")[0]} Lv.${s.level || 1}` : s.summoned ? `🛡️ [방어소환] ${spec.icon}${spec.name.split(" ")[0]} Lv.${s.level || 1}` : `💚 [방어] ${spec.icon}${spec.name.split(" ")[0]} Lv.${s.level || 1}`)
            : (s.returningHome ? "↩️ 적 경비병 [복귀]" : (s.aiRole === "siege" ? "⚔️ 적 공성병" : "🔴 적 경비병 [방어]"));
        const gEl = entry.marker.getElement();
        const gImg = gEl?.querySelector("img.struct-img");
        const gHp = gEl?.querySelector(".wm-hp-fill");
        const gPlate = gEl?.querySelector(".wm-name-plate");
        if (gImg && gHp && gPlate) {
          if (gImg.getAttribute("src") !== gUrl) gImg.src = gUrl;
          const nextImgCls = `struct-img ${isSiegeEngine ? `siege-img ${s.type === "CATAPULT" ? "siege-catapult" : "siege-cannon"}` : "guard-img"} ${siegeDirCls} ${isMine && !s.isWreck ? "ally-aura" : ""} ${gAnim === "idle" && !s.isWreck ? "alive-breathe" : ""}`.trim();
          if (gImg.className !== nextImgCls) gImg.className = nextImgCls;
          gImg.style.filter = s.isWreck ? "grayscale(1) brightness(0.58)" : "";
          gHp.style.width = `${hpPct}%`;
          gHp.style.background = s.isWreck ? "#f97316" : "";
          if (gPlate.textContent !== guardLabel) gPlate.textContent = guardLabel;
          if (isSiegeEngine && gAnim === "walk" && animTick % 4 === 0) spawnDustPuff(s.lat, s.lng);
        } else {
          entry.marker.setIcon(L.divIcon({
            className: "",
            html: `<div class="wm-marker">${hpBar}${allyRing}<img class="struct-img ${isSiegeEngine ? `siege-img ${s.type === "CATAPULT" ? "siege-catapult" : "siege-cannon"}` : "guard-img"} ${siegeDirCls} ${isMine && !s.isWreck ? "ally-aura" : ""}" src="${gUrl}" style="${wreckStyle}" alt="${spec.name}" /><div class="wm-name-plate ${isMine ? "ally-guard" : "boss"}">${guardLabel}</div></div>`,
            iconSize: [58, 64],
            iconAnchor: [29, 54]
          }));
        }
      }

      // 2) AI / 타 유저 수비 타워(아처/캐논): 배치 반경(38m/50m)에 맞춘 실전 사거리(아처 70m · 캐논 95m)로 성채 접근 적 자동 사격!
      const isMyTower = isGuildAllyOwner(s.ownerId) || (!s.isAiDefense && !s.fromDbRemote && (s.ownerId === state.userId || s.ownerId === "local_player" || (state.territories[s.tileKey]?.ownerId === state.userId && !String(s.ownerId || "").startsWith("rival_"))));
      if ((s.type === "ARCHER" || s.type === "CANNON") && !isMyTower && !s.isWreck) {
        const cd = s.type === "CANNON" ? 3200 : 1900;
        const range = s.type === "CANNON" ? 95 : 70;
        if (now - entry.lastShotAt >= cd) {
          const target = findNearestHostileToEnemy(s.lat, s.lng, range);
          if (target) {
            entry.lastShotAt = now;
            fireEnemyTowerAtTarget(s, target);
          }
        }
      }
    });

    // 4. Monster AI: 평균 시속 17 km/h (0.76 m/tick) 정밀 튜닝!
    // - 캐슬 중심 반경 100m 이내는 안전지대: 몬스터 스폰·접근·공격 전면 차단!
    // - 반경 100m 이내 접근 시 공격, 반경 100m 밖으로 도망가면 추격 중단 & 원위치 복귀!
    const MONSTER_STEP_M = (17000 / 3600) * 0.09; // 17 km/h -> 0.425 m per 90ms tick
    if (royalConvoyApi) { try { royalConvoyApi.gameTick(now); } catch (_) {} }
    state.monsters.forEach((m) => {
      if (m.dead) return;
      if (m.royalConvoy) { if (royalConvoyApi) { try { royalConvoyApi.tickUnit(m, monsterMarkers.get(m.id), now); } catch (_) {} } return; }
      if (!Number.isFinite(m.hp) || m.hp <= 0) {
        killMonster(m);
        return;
      }
      const mk = monsterMarkers.get(m.id);
      if (m.goldGoblin) { tickGoldGoblin(m, mk, now); return; }
      if (m.treasureCart) { tickTreasureCart(m, mk, now); return; }
      if (m.crisisKind) { tickCrisisMonster(m, mk, now); return; }
      if (m.homeLat === undefined) { m.homeLat = m.lat; m.homeLng = m.lng; }

      // 캐슬 중심 반경 100m 이내 침범 금지 강제 보정
      const homeClamp = pushOutsideCastleSafeZone(m.homeLat, m.homeLng, m.tileKey, CASTLE_SAFE_RADIUS_M + 12);
      if (homeClamp.pushed) { m.homeLat = homeClamp.lat; m.homeLng = homeClamp.lng; }
      // 🪩 클럽 파티 몬스터 & 30분 황금마차 전용 루프 (v0.285)
      if (m.isClubMonster) {
        const clubObj = (state.structures || []).find((s) => s && s.type === "NIGHTCLUB" && s.tileKey === m.clubTileKey) || getNightclubAt(m.lat, m.lng, 25);
        // 🛒 30분 클럽 황금 보물마차: 무대 좌→우로 행진하며 피격 시 금화 1~5골드 흩뿌리기!
        if (m.isClubCarriage) {
          if (now >= (m.expiresAt || 0) || !clubObj) {
            m.dead = true;
            if (mk) { try { map.removeLayer(mk); } catch (_) {} monsterMarkers.delete(m.id); }
            state.monsters = state.monsters.filter((x) => x.id !== m.id);
            showBanner("🪩🛒 클럽 황금 보물마차가 무대를 지나 퇴장했습니다! (30분 뒤 재등장)", 3800);
            return;
          }
          // 피격 시 바닥에 1~5골드 흩뿌리기 (0.9초 쿨타임)
          if (m.hp < (m.lastHp ?? m.hp) && now - (m.lastSpillAt || 0) > 900) {
            m.lastSpillAt = now;
            spawnGroundLoot(m.lat, m.lng, [{ kind: "gold", key: "gold", qty: 1 + Math.floor(Math.random() * 5) }], { ttlMs: GROUND_LOOT_TTL_MS, from: "클럽 황금마차", spreadMinM: 2, spreadMaxM: 6, clampClub: clubObj });
            SFX.coin?.();
          }
          m.lastHp = m.hp;
          const distEnd = distMeters(m.lat, m.lng, m.paradeEndLat, m.paradeEndLng);
          if (distEnd <= 3) {
            m.expiresAt = 0;
          } else {
            const spd = MONSTER_STEP_M * 0.72;
            const ratio = Math.min(1, spd / Math.max(1, distEnd));
            const nextPt = clampToNightclubDanceFloor(clubObj, m.lat + (m.paradeEndLat - m.lat) * ratio, m.lng + (m.paradeEndLng - m.lng) * ratio);
            m.flip = false;
            m.lat = nextPt.lat; m.lng = nextPt.lng;
            m.anim = "walk";
            if (mk) mk.setLatLng([m.lat, m.lng]);
          }
          updateMonsterMarkerInPlace(m, mk);
          return;
        }
        if (clubObj) {
          const clp = clampToNightclubDanceFloor(clubObj, m.lat, m.lng);
          m.lat = clp.lat; m.lng = clp.lng;
          if (mk) mk.setLatLng([m.lat, m.lng]);
        }
        if (now >= m.frozenUntil && !state.isDead && clubObj) {
          const dp = distMeters(m.lat, m.lng, state.pos.lat, state.pos.lng);
          const inClubNow = isInNightclubZone(state.pos.lat, state.pos.lng, 12);
          if (inClubNow && dp <= 22) m.aggro = true;
          if (m.aggro && dp <= 65 && inClubNow) {
            if (dp > MELEE_RANGE_M) {
              const spd = MONSTER_STEP_M * (m.speedMult || 0.92);
              const ratio = Math.min(1, spd / Math.max(1, dp));
              const nextPt = clampToNightclubDanceFloor(clubObj, m.lat + (state.pos.lat - m.lat) * ratio, m.lng + (state.pos.lng - m.lng) * ratio);
              m.flip = state.pos.lng < m.lng;
              m.lat = nextPt.lat; m.lng = nextPt.lng;
              if (mk) mk.setLatLng([m.lat, m.lng]);
              if (now > m.animUntil) m.anim = "walk";
            } else if (now - m.lastAtkAt >= 1350) {
              m.lastAtkAt = now;
              m.anim = "attack";
              m.animUntil = now + 450;
              spawnSlashArc(state.pos.lat, state.pos.lng);
              try { fxLunge(mk?.getElement(), m.lat, m.lng, state.pos.lat, state.pos.lng, "#e879f9"); } catch (_) {}
              hurtPlayer(m.tpl.atk, m.tpl.name, { category: "hit", isClubMonster: true, lat: m.lat, lng: m.lng });
            }
          } else {
            m.aggro = false;
            if (now > m.animUntil) m.anim = "idle";
          }
        }
        updateMonsterMarkerInPlace(m, mk);
        return;
      }

      const curClamp = pushOutsideCastleSafeZone(m.lat, m.lng, m.tileKey, CASTLE_SAFE_RADIUS_M + 6);
      if (curClamp.pushed) {
        m.lat = curClamp.lat;
        m.lng = curClamp.lng;
        m.aggro = false;
        if (mk) mk.setLatLng([m.lat, m.lng]);
      }
      // 🏟️ 이어달리기 경기장 주변(트랙 + 여유 20m)에는 사냥 몬스터 출입 금지
      if (isInStadiumZone(m.homeLat, m.homeLng, 25)) { const ph = pushOutsideStadiumZone(m.homeLat, m.homeLng, 30); m.homeLat = ph.lat; m.homeLng = ph.lng; }
      if (isInStadiumZone(m.lat, m.lng, 0)) {
        const pc = pushOutsideStadiumZone(m.lat, m.lng, 6);
        m.lat = pc.lat; m.lng = pc.lng; m.aggro = false;
        if (mk) mk.setLatLng([m.lat, m.lng]);
      }
      // 🏢 집(스폰 지점)이 건물 안이면 외벽 바깥으로 옮김 (v0.347)
      if (bldg.isBlocked(m.homeLat, m.homeLng)) { const hb = bldg.pushOut(m.homeLat, m.homeLng, 4); m.homeLat = hb.lat; m.homeLng = hb.lng; }

      if (now >= m.frozenUntil && !state.isDead) {
        let foe = findNearestHostileToEnemy(m.lat, m.lng, m.siegeAggro ? 1500 : 100);
        // 대상이 캐슬 중심 반경 100m 안전지대 안에 있거나, 해당 몬스터의 소속 영지(m.tileKey) 밖으로 도망가면 즉시 추격 중단 & 복귀!
        if (foe) {
          const foeTileKey = latLngToTile(foe.lat, foe.lng, TILE_ZOOM).key;
          if (isInsideCastleSafeZone(foe.lat, foe.lng, CASTLE_SAFE_RADIUS_M) || isInStadiumZone(foe.lat, foe.lng, 0) || (m.tileKey && foeTileKey !== m.tileKey)) {
            foe = null;
            m.aggro = false;
          }
        }
        const dFromHome = foe ? distMeters(m.homeLat, m.homeLng, foe.lat, foe.lng) : Infinity;

        if (foe && (dFromHome <= 100 || foe.dist <= 100 || m.siegeAggro)) {
          m.aggro = true;
        } else {
          m.aggro = false;
        }

        const mAtkRange = Number(m.tpl?.attackRangeM) || MELEE_RANGE_M;
        if (m.aggro && foe) {
          if (foe.dist > mAtkRange) {
            if (m.tpl?.stationary) {
              // ✨ 고정형 필드 몬스터(T15 광휘의 수호자): 제자리 고정, 사거리 밖이면 추격하지 않고 대기
              m.flip = foe.lng < m.lng;
              if (now > m.animUntil) m.anim = "idle";
            } else {
              const spd = MONSTER_STEP_M * (m.speedMult || 1.0);
              const ratio = Math.min(1, spd / foe.dist);
              // 🏢 건물은 가로지르지 않고 외벽을 따라 돌아서 추격 (v0.347)
              const mst = bldg.steer(m.lat, m.lng, (foe.lat - m.lat) * ratio, (foe.lng - m.lng) * ratio, m._bldgMemo || (m._bldgMemo = {}));
              const nextLat = m.lat + (mst ? mst.dLat : 0);
              const nextLng = m.lng + (mst ? mst.dLng : 0);
              const nextTileKey = latLngToTile(nextLat, nextLng, TILE_ZOOM).key;
              if (!mst || isInsideCastleSafeZone(nextLat, nextLng, CASTLE_SAFE_RADIUS_M) || isInStadiumZone(nextLat, nextLng, 0) || (m.tileKey && nextTileKey !== m.tileKey)) {
                // 100m 캐슬 안전지대 · 경기장 · 소속 영지 경계선에서 추격 중단!
                m.aggro = false;
                if (now > m.animUntil) m.anim = "idle";
              } else {
                m.flip = foe.lng < m.lng;
                m.lat = nextLat;
                m.lng = nextLng;
                if (mk) mk.setLatLng([m.lat, m.lng]);
                if (now > m.animUntil) m.anim = "walk";
              }
            }
          } else if (now - m.lastAtkAt >= 1650) {
            m.lastAtkAt = now;
            m.anim = "attack";
            m.animUntil = now + 450;
            if (m.tpl?.stationary) {
              spawnBurst(foe.lat, foe.lng, "#fef08a", 65);
            } else {
              spawnSlashArc(foe.lat, foe.lng);
              try { fxLunge(mk?.getElement(), m.lat, m.lng, foe.lat, foe.lng, m.tpl.isBoss ? "#f97316" : "#ef4444"); } catch (_) {}
            }
            if (foe.kind === "guard") {
              // 🛡️ 맞은 경비대가 공격한 몬스터를 기억 → 경비대 AI가 즉시 반격
              foe.guard.lastMonsterAttackerId = m.id;
              foe.guard.lastMonsterHitAt = now;
              hurtAllyGuard(foe.guard, m.tpl.atk, "👹");
            }
            else hurtPlayer(m.tpl.atk, `👹${m.tpl.name}`, { category: "hit", lat: m.lat, lng: m.lng });
          }
        } else if (!m.tpl?.stationary) {
          // 도망간 유저를 쫓지 않고 원래 위치로 천천히 복귀
          const dHome = distMeters(m.lat, m.lng, m.homeLat, m.homeLng);
          if (dHome > 6) {
            const ratio = Math.min(1, MONSTER_STEP_M / dHome);
            const hst = bldg.steer(m.lat, m.lng, (m.homeLat - m.lat) * ratio, (m.homeLng - m.lng) * ratio, m._bldgMemo || (m._bldgMemo = {}));
            const rLat = m.lat + (hst ? hst.dLat : 0);
            const rLng = m.lng + (hst ? hst.dLng : 0);
            const safeR = pushOutsideCastleSafeZone(rLat, rLng, m.tileKey, CASTLE_SAFE_RADIUS_M + 4);
            m.lat = safeR.lat;
            m.lng = safeR.lng;
            if (mk) mk.setLatLng([m.lat, m.lng]);
            if (now > m.animUntil) m.anim = "walk";
          } else if (now > m.animUntil && m.anim !== "idle") {
            m.anim = "idle";
          }
        }
      } else if (now > m.animUntil && m.anim !== "idle") {
        m.anim = "idle";
      }
      if (mk) updateMonsterMarkerInPlace(m, mk);
    });


    // 🛡️ 몬스터·NPC 2중/3중 겹침 방지 자동 분산 (Boids soft repulsion · v0.321)
    if (animTick % 3 === 0) {
      const M_TO_LAT = 1 / 111320;
      const cosLat = Math.max(0.2, Math.cos((state.pos.lat * Math.PI) / 180));
      const M_TO_LNG = 1 / (111320 * cosLat);

      // 1) 살아있는 몬스터 간 최소 거리 유지 (필드 16m · 클럽 내부 9m)
      const activeMonsters = state.monsters.filter((m) => m && !m.dead && !m.isClubCarriage && !m.royalConvoy);
      for (let i = 0; i < activeMonsters.length; i++) {
        const a = activeMonsters[i];
        for (let j = i + 1; j < activeMonsters.length; j++) {
          const b = activeMonsters[j];
          if (a.tileKey && b.tileKey && a.tileKey !== b.tileKey) continue;
          const minDist = (a.isClubMonster || b.isClubMonster) ? 9 : 16;
          const d = distMeters(a.lat, a.lng, b.lat, b.lng);
          if (d >= minDist) continue;
          const pushM = Math.min(2.6, (minDist - d) * 0.35 + 0.4);
          let dx = (a.lng - b.lng) / M_TO_LNG;
          let dy = (a.lat - b.lat) / M_TO_LAT;
          const len = Math.hypot(dx, dy);
          if (len < 0.01) {
            const ang = ((i * 7 + j * 13) % 12) * (Math.PI / 6);
            dx = Math.cos(ang);
            dy = Math.sin(ang);
          } else {
            dx /= len;
            dy /= len;
          }
          const dLat = dy * pushM * M_TO_LAT;
          const dLng = dx * pushM * M_TO_LNG;
          if (a.isClubMonster) {
            const cObj = getNightclubAt(a.lat, a.lng, 25);
            if (cObj) {
              const pa = clampToNightclubDanceFloor(cObj, a.lat + dLat, a.lng + dLng);
              const pb = clampToNightclubDanceFloor(cObj, b.lat - dLat, b.lng - dLng);
              a.lat = pa.lat; a.lng = pa.lng;
              b.lat = pb.lat; b.lng = pb.lng;
            }
          } else {
            const pa = pushOutsideCastleSafeZone(a.lat + dLat, a.lng + dLng, a.tileKey, CASTLE_SAFE_RADIUS_M + 4);
            const pb = pushOutsideCastleSafeZone(b.lat - dLat, b.lng - dLng, b.tileKey, CASTLE_SAFE_RADIUS_M + 4);
            a.lat = pa.lat; a.lng = pa.lng;
            b.lat = pb.lat; b.lng = pb.lng;
          }
          const mka = monsterMarkers.get(a.id);
          const mkb = monsterMarkers.get(b.id);
          if (mka) mka.setLatLng([a.lat, a.lng]);
          if (mkb) mkb.setLatLng([b.lat, b.lng]);
        }
      }

      // 2) 경비병·공성장비·NPC(상점/희귀상인) 간 최소 거리 유지 (14m)
      const movableNpcs = state.structures.filter((s) =>
        s && !s.isWreck && (s.type === "GUARD" || s.type === "MOBILE_CANNON" || s.type === "CATAPULT" || s.type === "RARE_MERCHANT" || s.type === "SHOP")
        && structMarkers.has(s.id)
      );
      for (let i = 0; i < movableNpcs.length; i++) {
        const a = movableNpcs[i];
        const aStatic = a.type === "SHOP" || a.type === "RARE_MERCHANT";
        for (let j = i + 1; j < movableNpcs.length; j++) {
          const b = movableNpcs[j];
          const bStatic = b.type === "SHOP" || b.type === "RARE_MERCHANT";
          const minDist = (aStatic && bStatic) ? 18 : 14;
          const d = distMeters(a.lat, a.lng, b.lat, b.lng);
          if (d >= minDist) continue;
          const pushM = Math.min(2.8, (minDist - d) * 0.4 + 0.5);
          let dx = (a.lng - b.lng) / M_TO_LNG;
          let dy = (a.lat - b.lat) / M_TO_LAT;
          const len = Math.hypot(dx, dy);
          if (len < 0.01) {
            const ang = ((i * 5 + j * 11) % 12) * (Math.PI / 6);
            dx = Math.cos(ang);
            dy = Math.sin(ang);
          } else {
            dx /= len;
            dy /= len;
          }
          const dLat = dy * pushM * M_TO_LAT;
          const dLng = dx * pushM * M_TO_LNG;
          if (!aStatic || bStatic) {
            a.lat += dLat; a.lng += dLng;
            structMarkers.get(a.id)?.marker?.setLatLng([a.lat, a.lng]);
          }
          if (!bStatic || aStatic) {
            b.lat -= dLat; b.lng -= dLng;
            structMarkers.get(b.id)?.marker?.setLatLng([b.lat, b.lng]);
          }
        }
      }
    }

    // 🏢 3D 건물 겹침 최종 보정 (v0.347): 어떤 이동 로직(분산·특수 몬스터 등)으로든 건물 안에 들어간 몬스터는
    //    직전의 건물 밖 위치로 되돌리고, 처음부터 건물 안에 스폰됐다면 가장 가까운 외벽 바깥으로 밀어냄
    if (animTick % 2 === 0) {
      for (const m of state.monsters) {
        if (!m || m.dead || m.isClubMonster) continue;
        if (!bldg.isBlocked(m.lat, m.lng)) { m._freeLat = m.lat; m._freeLng = m.lng; continue; }
        let np;
        if (Number.isFinite(m._freeLat) && !bldg.isBlocked(m._freeLat, m._freeLng) && distMeters(m.lat, m.lng, m._freeLat, m._freeLng) < 25) {
          np = { lat: m._freeLat, lng: m._freeLng };
        } else {
          np = bldg.pushOut(m.lat, m.lng, 2);
        }
        m.lat = np.lat; m.lng = np.lng;
        monsterMarkers.get(m.id)?.setLatLng([m.lat, m.lng]);
      }
    }

    // 5. Skill cooldown badges
    try { tickWorldBossSprite(now); } catch (_) {}

    applyClassSkillDock();
    document.querySelectorAll(".skill-dock [data-skill]").forEach((btn) => {
      const id = btn.dataset.skill;
      const rem = Math.max(0, (state.skillCooldowns[id] || 0) - now);
      const cdEl = btn.querySelector(".slot-cd-txt");
      if (rem > 0) {
        btn.classList.add("cd");
        if (cdEl) cdEl.textContent = (rem / 1000).toFixed(1);
      } else {
        btn.classList.remove("cd");
      }
    });

    updateHUD();
  }

  // Economy Income & Monster Respawn Tick (every 10 seconds)
  let economyTickCount = 0;
  function economyTick() {
    if (dupSessionBlocked || !state.player?.created) return;
    economyTickCount += 1;
    const inc = calcIncomePerMinute(state, state.userId);
    if (inc.gpPerMin > 0 || inc.goldPerMin > 0) {
      const gpAdd = Math.max(1, Math.round((inc.gpPerMin / 6) * plagueIncomeMult())); // ☣️ 역병 구역이면 수입 -30%
      const goldAdd = Math.round(inc.goldPerMin / 6);
      creditGp(gpAdd);
      state.player.gold = (state.player.gold || 0) + goldAdd;
      floatText(state.pos.lat, state.pos.lng, `+${gpAdd} 골드`, "#fde047");
    }

    // 60초 주기 DB 골드 저장 + 분산 폴링(Egress 95%+ 절감 · 백그라운드 탭 일시중지)
    flushGpDeltaToDb(false);
    const isHidden = Boolean(document.hidden);
    if (!isHidden) {
      if (economyTickCount % 3 === 0) {
        syncPublicTerritoriesAndAlerts(); // 30초 주기 (변경 시 Realtime 즉시 반영)
        claimCathedralTaxRevenue(); // ⛪ 성당 기부 10% 영지 세금 자동 수령
      }
      if (economyTickCount % 3 === 1) {
        syncWorldBossState(true);
        syncActiveWarDeclarations();
      }
      if (economyTickCount % 6 === 2) { // 60초 주기 (모달 열 때도 즉시 갱신)
        fetchGlobalMarketListings(true);
        syncSeasonBoard(false);
        syncBountyBoard(false);
      }
      checkScheduledWorldBossSpawn();
    }
    if (economyTickCount % 3 === 0 && state.authenticated && supabase) {
      supabase.rpc("myworld_heartbeat_session", { p_session_token: MY_TAB_ID }).then(({ data }) => {
        if (data && data.kicked) {
          activateDuplicateBlock("⛔ 다른 기기/창에서 동일 계정으로 접속하여 현재 창이 자동 종료되었습니다!");
        }
      }).catch(() => {});
    }

    // 선전 포고 10분 카운트다운 갱신 & 개전 알림
    Object.values(state.territories).forEach((t) => {
      if (!t.warStartAt) return;
      const ws = getTerritoryWarStatus(t);
      if (ws.state === "prep") {
        if (t.ownerId === null) rallyAiMonstersToCastle(t.tileKey);
        renderTerritoryTile(t.tileKey);
      } else if (ws.state === "active" && !t.warOpenNotified) {
        t.warOpenNotified = true;
        SFX.alarm();
        showBanner(`🔥 [${t.cityName || t.ownerName || t.tileKey}] 선전 포고 10분 경과! 지금부터 캐슬 공성 및 병기 소환이 가능합니다!`, 6500, "ok");
        renderTerritoryTile(t.tileKey);
      }
    });

    // 현재 위치한 영지(내 점령 영지 포함)에서 몬스터 자동 리스폰
    const curTileKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    ensureTileMonsters(curTileKey);

    updateHUD();
    saveLocal();
  }

  // ============================================================
  // HUD Rendering
  // ============================================================
  function updateHUD() {
    try {
      const rb = document.getElementById("openRpgBtn");
      if (rb && state.player?.created) {
        const size = rb.clientWidth || 40;
        const key = `${getPlayerPortraitUrl(state.player)}|${size}`;
        if (rb.dataset.portrait !== key) {
          rb.dataset.portrait = key;
          rb.classList.add("omo-avatar");
          Object.assign(rb.style, getAvatarStyle(state.player, size));
          rb.textContent = "";
        }
      }
    } catch (_) {}
    if (!state.player) return;
    const buff = isInGpsLocalBuff();
    const d = calcDerivedStats(state.player, buff, getWalkBuffMult());
    const needExp = expForLevel(state.player.level);
    const inc = calcIncomePerMinute(state, state.userId);
    const ownedCount = Object.values(state.territories).filter((t) => t.ownerId === state.userId).length;

    $("hudName").textContent = `${state.player.charName} · LV.${state.player.level}`;
    $("hudGold").textContent = `🪙 ${(state.player.gold || 0).toLocaleString()}`;
    $("hudStone").textContent = `💎 ${state.player.consumables?.magicStone || 0}`;
    try { updateAmmoQuickBuy(); } catch (_) {}

    const hpPct = state.player.hp > 0 ? Math.max(3, Math.min(100, (state.player.hp / d.maxHp) * 100)) : 0;
    $("hpBar").style.width = `${hpPct}%`;
    $("hpTxt").textContent = `${Math.max(0, Math.round(state.player.hp))}/${d.maxHp}`;
    $("mpBar").style.width = `${Math.min(100, (state.player.mp / d.maxMp) * 100)}%`;
    $("mpTxt").textContent = `${Math.round(state.player.mp)}/${d.maxMp}`;
    $("expBar").style.width = `${Math.min(100, (state.player.exp / needExp) * 100)}%`;
    $("expTxt").textContent = `${state.player.exp}/${needExp}`;

    $("hudAtk").textContent = `⚔️${d.atk}${d.atkMult > 1 ? ` (${d.atkMult.toFixed(1).replace(/\.0$/, "")}x)` : ""} 🛡️${d.def}${d.walkMult > 1 ? ` (${d.walkMult.toFixed(1).replace(/\.0$/, "")}x)` : ""}`;
    $("hudTerrCount").textContent = `🏰 영지 ${ownedCount}개`;
    const blessBadge = $("hudBlessBadge");
    if (blessBadge) {
      if (d.cathedralBlessActive) {
        const sec = Math.max(1, Math.ceil((d.cathedralBlessLeftMs || 0) / 1000));
        blessBadge.textContent = `⛪ 축복 ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} · 공/방×1.2`;
        blessBadge.style.display = "inline-flex";
      } else {
        blessBadge.style.display = "none";
      }
    }

    $("myGpVal").textContent = Math.floor(state.gpBalance).toLocaleString();
    $("incomeRateVal").textContent = `+${inc.gpPerMin} 골드/분 · 🌳${inc.treeCount} ⛏️${inc.mineCount} ⚓${inc.harborCount}`;
    $("cntPotion").textContent = state.player.consumables?.hpPotion || 0;
    const mpBadge = $("cntMpPotion");
    if (mpBadge) mpBadge.textContent = state.player.consumables?.mpPotion || 0;
    const gRem = Math.max(0, Math.ceil(((state.player.greenBuffUntil || 0) - Date.now()) / 1000));
    const gCnt = state.player.consumables?.greenPotion || 0;
    if ($("cntGreen")) $("cntGreen").textContent = gRem > 0 ? `${gCnt}(${gRem}s)` : gCnt;
    $("slotGreen")?.classList.toggle("green-on", gRem > 0);
    const bRem = Math.max(0, Math.ceil(((state.player.braveBuffUntil || 0) - Date.now()) / 1000));
    const bCnt = state.player.consumables?.bravePotion || 0;
    if ($("cntBrave")) $("cntBrave").textContent = bRem > 0 ? `${bCnt}(${bRem}s)` : bCnt;
    $("slotBrave")?.classList.toggle("brave-on", bRem > 0);
    const ssCnt = state.player.consumables?.soulshot || 0;
    const ssBadge = $("cntSoulshot");
    if (ssBadge) {
      ssBadge.textContent = state.player.soulshotEnabled === false ? "OFF" : ssCnt;
      ssBadge.style.background = (state.player.soulshotEnabled !== false && ssCnt > 0) ? "#0284c7" : "#475569";
    }
    $("horseBadge").textContent = state.player.hasHorseReins ? (state.player.mounted ? "ON" : "OFF") : "구매";
    if ($("dragonBadge")) {
      $("dragonBadge").textContent = state.player.hasDragonReins ? (state.player.dragonMounted ? "ON" : "OFF") : "잠금";
      $("dragonBadge").className = `slot-badge ${state.player.dragonMounted ? "green" : "blue"}`;
    }
    const buffGrpBadge = $("buffGroupBadge");
    if (buffGrpBadge) {
      const ssOn = state.player.soulshotEnabled !== false && ssCnt > 0;
      const activeCnt = (ssOn ? 1 : 0) + (gRem > 0 ? 1 : 0) + (state.player.mounted ? 1 : 0) + (isWalkModeOn() ? 1 : 0) + (state.player.dragonMounted ? 1 : 0);
      if (activeCnt > 0) {
        buffGrpBadge.style.display = "grid";
        buffGrpBadge.textContent = activeCnt === 1 && ssOn ? "ON" : `${activeCnt}`;
      } else {
        buffGrpBadge.style.display = "none";
      }
    }
    updateMissionBadge();
  }

  // ============================================================
  // Daily Missions (매일 00:00 리셋) & Beginner 6-Step Guide
  // ============================================================
  function getTodayDateKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function ensureMissionState() {
    const today = getTodayDateKey();
    if (!state.missionState) {
      state.missionState = {
        beginner: { kills: 0, loots: 0, enchants: 0, builds: 0, customs: 0, army: 0, claimed: {} },
        dailyDate: today,
        daily: { login: 1, kills: 0, loots: 0, upgrades: 0, siegePvp: 0, claimed: {}, allClearClaimed: false }
      };
    }
    if (!state.missionState.beginner) {
      state.missionState.beginner = { kills: 0, loots: 0, enchants: 0, builds: 0, customs: 0, army: 0, claimed: {} };
    }
    if (state.missionState.dailyDate !== today || !state.missionState.daily) {
      state.missionState.dailyDate = today;
      state.missionState.daily = { login: 1, kills: 0, loots: 0, upgrades: 0, siegePvp: 0, claimed: {}, allClearClaimed: false };
    }
    return state.missionState;
  }

  function trackMissionProgress(eventType, amount = 1) {
    const ms = ensureMissionState();
    trackRetentionProgress(eventType, amount);
    const b = ms.beginner;
    const claimed = b.claimed || {};
    // v0.341 첫 10분 가이드 순서: 1 사냥 → 2 성 점령 → 3 시설 건설 → 4 인챈트 → 5 도시 꾸미기 → 6 병력
    //  (이전 단계 보상을 받은 뒤의 행동만 다음 단계로 인정 · 1단계 사냥은 접속 즉시 집계)
    if (eventType === "conquer") {
      if (claimed.b_step1) b.conquers = (b.conquers || 0) + amount;
    } else if (eventType === "kill") {
      b.kills = (b.kills || 0) + amount;
      ms.daily.kills = (ms.daily.kills || 0) + amount;
    } else if (eventType === "loot") {
      b.loots = (b.loots || 0) + amount;
      ms.daily.loots = (ms.daily.loots || 0) + amount;
    } else if (eventType === "enchant") {
      if (claimed.b_step3) b.enchants = (b.enchants || 0) + amount;
      ms.daily.upgrades = (ms.daily.upgrades || 0) + amount;
    } else if (eventType === "upgrade") {
      ms.daily.upgrades = (ms.daily.upgrades || 0) + amount;
    } else if (eventType === "build") {
      if (claimed.b_step2) b.builds = (b.builds || 0) + amount;
    } else if (eventType === "custom") {
      if (claimed.b_step4) b.customs = (b.customs || 0) + amount;
    } else if (eventType === "army") {
      if (claimed.b_step5) b.army = (b.army || 0) + amount;
    } else if (eventType === "siege_pvp") {
      ms.daily.siegePvp = (ms.daily.siegePvp || 0) + amount;
    }
    updateMissionBadge();
  }

  // ============================================================
  // 🔁 재접속 유도 퀘스트 (적용자: Claude · 2026-12-04)
  //  🔥 7일 연속 출석 (하루라도 빠지면 1일차로 리셋, 7일차 대박) · ⏳ 4시간마다 무료 보급 상자
  //  📅 주간 도전 (매주 월요일 초기화, 6개 + 올클리어 상자) · 🏅 평생 업적 (단계별 칭호·보상)
  //  상태: state.missionState.retention (서버 extra_state.missionState에 함께 저장)
  //  인플레이션 방지: 보상은 소모품(물약·정탄·주문서) 위주, 골드는 소량 · 💎마정석은 퀘스트 보상에서 제외(사냥 전용)
  // ============================================================
  const SUPPLY_COOLDOWN_MS = 4 * 60 * 60 * 1000;
  const STREAK_REWARDS = [
    { day: 1, txt: "❤️물약×5 · ⚡정탄×50", gp: 100, items: { hpPotion: 5, soulshot: 50 } },
    { day: 2, txt: "🧪신속물약×2 · 📜×1 · 🛡️×1", gp: 150, items: { greenPotion: 2, weaponScroll: 1, armorScroll: 1 } },
    { day: 3, txt: "📜무기서×2 · 🛡️갑옷서×2", gp: 200, items: { weaponScroll: 2, armorScroll: 2 } },
    { day: 4, txt: "📜×1 · 🛡️×1 · ❤️물약×8", gp: 250, items: { weaponScroll: 1, armorScroll: 1, hpPotion: 8 } },
    { day: 5, txt: "📜×2 · 🛡️×2 · ⚡정탄×150", gp: 300, items: { weaponScroll: 2, armorScroll: 2, soulshot: 150 } },
    { day: 6, txt: "📜×4 · 🛡️×4 · 🧪×3", gp: 400, items: { weaponScroll: 4, armorScroll: 4, greenPotion: 3 } },
    { day: 7, txt: "🎁 7일 개근 대박: ✨보호서×1 · 📜×5 · 🛡️×5 · ❤️×15", gp: 1500, items: { protectScroll: 1, weaponScroll: 5, armorScroll: 5, hpPotion: 15 } }
  ];

  function weekKeyOf(d = new Date()) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dow = (x.getDay() + 6) % 7; // 월=0
    x.setDate(x.getDate() - dow);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  }
  function dayKeyOffset(offset) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function ensureRetention() {
    const ms = ensureMissionState();
    if (!ms.retention) ms.retention = {};
    const r = ms.retention;
    const today = getTodayDateKey();
    if (!r.streak) r.streak = { lastDay: null, count: 0, claimedDay: null, best: 0 };
    if (r.streak.lastDay !== today) {
      r.streak.count = r.streak.lastDay === dayKeyOffset(-1) ? (r.streak.count % 7) + 1 : 1;
      r.streak.lastDay = today;
      r.streak.best = Math.max(r.streak.best || 0, r.streak.count);
      r.streak.isNewDay = true;
    }
    if (!r.supply) r.supply = { lastClaimAt: 0, opened: 0 };
    const wk = weekKeyOf();
    if (!r.weekly || r.weekly.weekKey !== wk) {
      r.weekly = { weekKey: wk, kills: 0, conquers: 0, goblins: 0, enchants: 0, pvp: 0, loots: 0, activeDays: [], claimed: {}, allClaimed: false };
    }
    if (!r.weekly.activeDays.includes(today)) r.weekly.activeDays.push(today);
    if (!r.life) r.life = { enchants: 0, pvp: 0 };
    if (!r.ach) r.ach = {};
    return r;
  }

  function trackRetentionProgress(eventType, amount = 1) {
    const r = ensureRetention();
    const w = r.weekly;
    if (eventType === "kill") w.kills += amount;
    else if (eventType === "loot") w.loots += amount;
    else if (eventType === "conquer") w.conquers += amount;
    else if (eventType === "goblin") w.goblins += amount;
    else if (eventType === "enchant" || eventType === "upgrade") { w.enchants += amount; r.life.enchants += amount; }
    else if (eventType === "siege_pvp") { w.pvp += amount; r.life.pvp += amount; }
  }

  function getWeeklyDefs() {
    const w = ensureRetention().weekly;
    return [
      { id: "w_days", icon: "📆", title: "이번 주 5일 접속", cur: w.activeDays.length, goal: 5, txt: "⚡정탄×200 · ❤️물약×15", gp: 300, items: { soulshot: 200, hpPotion: 15 } },
      { id: "w_kill", icon: "👹", title: "몬스터 200마리 처치", cur: w.kills, goal: 200, txt: "📜무기서×5 · 🛡️갑옷서×5", gp: 500, items: { weaponScroll: 5, armorScroll: 5 } },
      { id: "w_loot", icon: "🎁", title: "전리품 120회 획득", cur: w.loots, goal: 120, txt: "📜×2 · 🛡️×2 · 🧪신속물약×3", gp: 300, items: { weaponScroll: 2, armorScroll: 2, greenPotion: 3 } },
      { id: "w_conq", icon: "🏰", title: "영지 3곳 점령", cur: w.conquers, goal: 3, txt: "📜×4 · 🛡️×4", gp: 800, items: { weaponScroll: 4, armorScroll: 4 } },
      { id: "w_ench", icon: "✨", title: "인챈트·업그레이드 10회", cur: w.enchants, goal: 10, txt: "📜×5 · 🛡️×5", gp: 400, items: { weaponScroll: 5, armorScroll: 5 } },
      { id: "w_gob", icon: "💰", title: "황금 고블린 2마리 포획", cur: w.goblins, goal: 2, txt: "📜×3 · 🛡️×3 · ❤️물약×10", gp: 600, items: { weaponScroll: 3, armorScroll: 3, hpPotion: 10 } }
    ];
  }

  function getAchievementDefs() {
    const p = state.player || {};
    const r = ensureRetention();
    const gg = ensureGoldGoblinQuest();
    const tiers = (key, icon, name, cur, goals, rewards) => goals.map((g, i) => ({
      id: `a_${key}_${i}`, icon, title: `${name} ${["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ"][i]}`, cur, goal: g, ...rewards[i]
    }));
    return [
      ...tiers("kill", "⚔️", "몬스터 학살자", p.totalKills || 0, [100, 500, 2000, 5000, 10000], [
        { txt: "📜×3 · 🛡️×3", gp: 300, items: { weaponScroll: 3, armorScroll: 3 } },
        { txt: "📜×4 · 🛡️×4", gp: 800, items: { weaponScroll: 4, armorScroll: 4 } },
        { txt: "📜×5 · 🛡️×5", gp: 2000, items: { weaponScroll: 5, armorScroll: 5 } },
        { txt: "✨×1 · 📜×10 · 🛡️×10", gp: 4000, items: { protectScroll: 1, weaponScroll: 10, armorScroll: 10 } },
        { txt: "✨×2 · 📜×20 · 🛡️×20", gp: 8000, items: { protectScroll: 2, weaponScroll: 20, armorScroll: 20 } }]),
      ...tiers("conq", "🏰", "정복왕", p.totalConquests || 0, [3, 10, 30, 80], [
        { txt: "📜×1 · 🛡️×1 · ❤️×15", gp: 500, items: { weaponScroll: 1, armorScroll: 1, hpPotion: 15 } },
        { txt: "📜×3 · 🛡️×3", gp: 1500, items: { weaponScroll: 3, armorScroll: 3 } },
        { txt: "✨×1 · 📜×8 · 🛡️×8", gp: 4000, items: { protectScroll: 1, weaponScroll: 8, armorScroll: 8 } },
        { txt: "✨×2 · 📜×16 · 🛡️×16", gp: 10000, items: { protectScroll: 2, weaponScroll: 16, armorScroll: 16 } }]),
      ...tiers("lv", "⭐", "성장의 길", p.level || 1, [10, 20, 30, 50], [
        { txt: "🧪×5 · ❤️×20", gp: 500, items: { greenPotion: 5, hpPotion: 20 } },
        { txt: "📜×5 · 🛡️×5", gp: 1500, items: { weaponScroll: 5, armorScroll: 5 } },
        { txt: "✨×1 · 📜×8 · 🛡️×8", gp: 4000, items: { protectScroll: 1, weaponScroll: 8, armorScroll: 8 } },
        { txt: "✨×3 · 📜×20 · 🛡️×20", gp: 10000, items: { protectScroll: 3, weaponScroll: 20, armorScroll: 20 } }]),
      ...tiers("ench", "🔨", "장인의 손길", r.life.enchants || 0, [10, 50, 200], [
        { txt: "📜×2 · 🛡️×2", gp: 300, items: { weaponScroll: 2, armorScroll: 2 } },
        { txt: "✨×1 · 📜×5 · 🛡️×5", gp: 1000, items: { protectScroll: 1, weaponScroll: 5, armorScroll: 5 } },
        { txt: "✨×3", gp: 3000, items: { protectScroll: 3 } }]),
      ...tiers("gob", "💰", "황금 수집가", gg.caught || 0, [3, 10, 25], [
        { txt: "📜×2 · 🛡️×2", gp: 500, items: { weaponScroll: 2, armorScroll: 2 } },
        { txt: "📜×6 · 🛡️×6", gp: 2000, items: { weaponScroll: 6, armorScroll: 6 } },
        { txt: "📜×16 · 🛡️×16 · ✨×2", gp: 6000, items: { weaponScroll: 16, armorScroll: 16, protectScroll: 2 } }]),
      ...tiers("streak", "🔥", "개근왕", r.streak.best || 0, [3, 7], [
        { txt: "❤️×15 · ⚡×200", gp: 300, items: { hpPotion: 15, soulshot: 200 } },
        { txt: "📜×4 · 🛡️×4", gp: 1500, items: { weaponScroll: 4, armorScroll: 4 } }])
    ];
  }

  function supplyReadyIn() {
    const r = ensureRetention();
    return Math.max(0, (r.supply.lastClaimAt || 0) + SUPPLY_COOLDOWN_MS - Date.now());
  }

  function countRetentionClaimable() {
    if (!state.player?.created) return 0;
    const r = ensureRetention();
    let n = 0;
    if (r.streak.claimedDay !== getTodayDateKey()) n++;
    if (supplyReadyIn() === 0) n++;
    const wd = getWeeklyDefs();
    wd.forEach((q) => { if (q.cur >= q.goal && !r.weekly.claimed[q.id]) n++; });
    if (!r.weekly.allClaimed && wd.every((q) => r.weekly.claimed[q.id])) n++;
    getAchievementDefs().forEach((q) => { if (q.cur >= q.goal && !r.ach[q.id]) n++; });
    return n;
  }

  function announceRetentionOnLogin() {
    if (!state.player?.created) return;
    const r = ensureRetention();
    if (!r.streak.isNewDay) return;
    r.streak.isNewDay = false;
    const day = r.streak.count;
    const today = STREAK_REWARDS[day - 1];
    showBanner(`🔥 연속 출석 ${day}일째! 오늘의 출석 보상 [${today.txt}]이 기다립니다 → 🎯 미션 > 🔥 출석·보급${day < 7 ? ` (7일차 개근 대박까지 ${7 - day}일!)` : " · 오늘은 7일차 대박!"}`, 7000, "ok");
    updateMissionBadge();
  }

  function renderRetentionTab(tab, body) {
    const r = ensureRetention();
    const today = getTodayDateKey();
    const btn = (attr, id, ok, claimed, lbl) =>
      `<button class="m-mini ${claimed ? "eq" : ""}" ${attr}="${id}" ${(!ok || claimed) ? "disabled" : ""}>${claimed ? "완료" : ok ? "🎁 수령" : lbl}</button>`;
    const row = (q, claimed, attr) => {
      const done = q.cur >= q.goal;
      const pct = Math.min(100, Math.round((q.cur / q.goal) * 100));
      return `
        <div class="gear-row" style="${done && !claimed ? "border-color:#facc15;background:rgba(250,204,21,0.14);" : ""}">
          <div style="flex:1;min-width:0;">
            <strong>${q.icon} ${q.title} (${Math.min(q.cur, q.goal).toLocaleString()}/${q.goal.toLocaleString()})</strong><br>
            <small style="color:#fde047;">보상: ${q.gp ? `+${q.gp.toLocaleString()} 골드 · ` : ""}${q.txt}</small>
            <div style="height:4px;background:rgba(255,255,255,0.1);border-radius:4px;margin-top:4px;"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#38bdf8,#facc15);border-radius:4px;"></div></div>
          </div>
          ${btn(attr, q.id, done, claimed, `${pct}%`)}
        </div>`;
    };

    if (tab === "streak") {
      const sDay = r.streak.count;
      const claimedToday = r.streak.claimedDay === today;
      const readyIn = supplyReadyIn();
      const hh = Math.floor(readyIn / 3600000), mm = Math.floor((readyIn % 3600000) / 60000);
      body.innerHTML = `
        <div class="info-box" style="border-color:#f97316;background:linear-gradient(135deg,rgba(249,115,22,0.18),rgba(250,204,21,0.1));text-align:center;">
          <div style="font-size:1.05rem;font-weight:900;color:#fdba74;">🔥 연속 출석 ${sDay}일째</div>
          <small style="color:#fed7aa;">하루라도 빠지면 1일차로 돌아갑니다! 7일 개근 시 대박 보상 · 최고 기록 ${r.streak.best}일</small>
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:8px 0;">
          ${STREAK_REWARDS.map((s) => {
            const past = s.day < sDay || (s.day === sDay && claimedToday);
            const cur = s.day === sDay && !claimedToday;
            return `<div style="border-radius:10px;padding:6px 2px;text-align:center;font-size:0.68rem;line-height:1.25;border:1px solid ${cur ? "#facc15" : "rgba(148,163,184,0.3)"};background:${past ? "rgba(34,197,94,0.18)" : cur ? "rgba(250,204,21,0.2)" : "rgba(15,23,42,0.6)"};${s.day === 7 ? "box-shadow:0 0 10px rgba(250,204,21,0.5);" : ""}">
              <div style="font-weight:900;color:${cur ? "#fde047" : "#e2e8f0"};">${s.day}일</div>
              <div style="font-size:1rem;">${past ? "✅" : s.day === 7 ? "🎁" : "📦"}</div>
            </div>`;
          }).join("")}
        </div>
        <div class="gear-row" style="${!claimedToday ? "border-color:#facc15;background:rgba(250,204,21,0.14);" : ""}">
          <div style="flex:1;"><strong>📅 오늘(${sDay}일차) 출석 보상</strong><br><small style="color:#fde047;">+${STREAK_REWARDS[sDay - 1].gp.toLocaleString()} 골드 · ${STREAK_REWARDS[sDay - 1].txt}</small></div>
          ${btn("data-ret-streak", "today", true, claimedToday, "")}
        </div>
        <div class="gear-row" style="${readyIn === 0 ? "border-color:#38bdf8;background:rgba(56,189,248,0.14);" : ""}">
          <div style="flex:1;"><strong>⏳ 4시간마다 무료 보급 상자</strong><br><small style="color:#bae6fd;">${readyIn === 0 ? "지금 열 수 있습니다! (물약·정탄·주문서 랜덤)" : `다음 상자까지 ${hh}시간 ${mm}분 — 잊지 말고 다시 오세요!`}</small></div>
          ${btn("data-ret-supply", "box", readyIn === 0, false, "⏳")}
        </div>
        <div class="info-box" style="font-size:0.78rem;color:#cbd5e1;">💡 출석·보급 상자·주간 도전·업적 보상은 🎯 버튼 배지 숫자로 알려 드립니다.</div>
      `;
    } else if (tab === "weekly") {
      const defs = getWeeklyDefs();
      const allDone = defs.every((q) => r.weekly.claimed[q.id]);
      const now = new Date();
      const daysLeft = 7 - ((now.getDay() + 6) % 7);
      body.innerHTML = `
        <div class="info-box" style="border-color:#38bdf8;">
          <strong>📅 주간 도전 (${r.weekly.weekKey} 주)</strong> — 매주 월요일 00:00 초기화 · <strong style="color:#fde047;">${daysLeft}일 남음</strong><br>
          <small>6개를 모두 수령하면 🎁 주간 올클리어 상자(✨보호서×1 · 📜×5 · 🛡️×5 · +3,000 골드)!</small>
        </div>
        ${defs.map((q) => row(q, Boolean(r.weekly.claimed[q.id]), "data-ret-week")).join("")}
        <button class="m-btn gold" type="button" id="retWeekAllBtn" ${(!allDone || r.weekly.allClaimed) ? "disabled" : ""} style="margin-top:8px;">
          ${r.weekly.allClaimed ? "✅ 이번 주 올클리어 상자 수령 완료" : allDone ? "🎁 주간 올클리어 상자 열기!" : `🎁 6개 모두 수령 시 주간 올클리어 상자 (${defs.filter((q) => r.weekly.claimed[q.id]).length}/6)`}
        </button>
      `;
    } else {
      const defs = getAchievementDefs();
      const doneCnt = defs.filter((q) => r.ach[q.id]).length;
      // 업적은 단계별로: 각 계열에서 다음 미수령 단계 + 이미 받은 단계 개수만 보여 깔끔하게
      const groups = {};
      defs.forEach((q) => { const g = q.id.split("_")[1]; (groups[g] = groups[g] || []).push(q); });
      body.innerHTML = `
        <div class="info-box" style="border-color:#a855f7;text-align:center;">
          <strong style="color:#e9d5ff;">🏅 평생 업적 ${doneCnt} / ${defs.length} 달성</strong><br>
          <small>단계를 깰수록 보상이 커집니다. 다음 단계가 바로 다음 목표!</small>
        </div>
        ${Object.values(groups).map((list) => {
          const next = list.find((q) => !r.ach[q.id]);
          const got = list.filter((q) => r.ach[q.id]).length;
          if (!next) return `<div class="gear-row" style="opacity:0.7;"><div><strong>${list[0].icon} ${list[list.length - 1].title} 완료 👑</strong><br><small>모든 단계 달성 (${got}/${list.length})</small></div></div>`;
          return row({ ...next, title: `${next.title} · ${got}/${list.length}단계` }, false, "data-ret-ach");
        }).join("")}
      `;
    }

    const grant = (gp, items, title) => grantMissionReward(gp, 0, items, title);
    body.querySelectorAll("[data-ret-streak]").forEach((b) => {
      b.onclick = () => {
        if (r.streak.claimedDay === today) return;
        r.streak.claimedDay = today;
        const s = STREAK_REWARDS[r.streak.count - 1];
        if (s.day === 7) launchEnchantFireworks("🔥 7일 연속 출석 개근 대박!! 🎁");
        grant(s.gp, s.items, `${s.day}일차 출석 보상`);
        openMissionModal("streak");
      };
    });
    body.querySelectorAll("[data-ret-supply]").forEach((b) => {
      b.onclick = () => {
        if (supplyReadyIn() > 0) return;
        r.supply.lastClaimAt = Date.now();
        r.supply.opened = (r.supply.opened || 0) + 1;
        const roll = Math.random();
        const items = { hpPotion: 3 + Math.floor(Math.random() * 4), soulshot: 50 + Math.floor(Math.random() * 51) };
        if (roll < 0.25) items.weaponScroll = 1;
        if (roll < 0.25) items.armorScroll = 1;
        const gp = 100 + Math.floor(Math.random() * 201);
        if (roll < 0.08) { items.weaponScroll = 3; items.armorScroll = 3; launchEnchantFireworks("📦 보급 상자 대박! 주문서 묶음 획득!"); }
        grant(gp, items, "4시간 보급 상자");
        showBanner(`📦 보급 상자 개봉! +${gp} 골드 · ❤️${items.hpPotion} · ⚡${items.soulshot}${items.weaponScroll ? ` · 📜${items.weaponScroll} · 🛡️${items.armorScroll}` : ""} — 4시간 뒤 또 오세요!`, 6000, "ok");
        openMissionModal("streak");
      };
    });
    body.querySelectorAll("[data-ret-week]").forEach((b) => {
      b.onclick = () => {
        const q = getWeeklyDefs().find((x) => x.id === b.dataset.retWeek);
        if (!q || q.cur < q.goal || r.weekly.claimed[q.id]) return;
        r.weekly.claimed[q.id] = true;
        grant(q.gp, q.items, q.title);
        openMissionModal("weekly");
      };
    });
    const allBtn = body.querySelector("#retWeekAllBtn");
    if (allBtn) allBtn.onclick = () => {
      if (r.weekly.allClaimed || !getWeeklyDefs().every((q) => r.weekly.claimed[q.id])) return;
      r.weekly.allClaimed = true;
      launchEnchantFireworks("🎁 주간 도전 올클리어!! 🎁");
      grant(3000, { protectScroll: 1, weaponScroll: 5, armorScroll: 5 }, "주간 올클리어 상자");
      openMissionModal("weekly");
    };
    body.querySelectorAll("[data-ret-ach]").forEach((b) => {
      b.onclick = () => {
        const q = getAchievementDefs().find((x) => x.id === b.dataset.retAch);
        if (!q || q.cur < q.goal || r.ach[q.id]) return;
        r.ach[q.id] = true;
        launchEnchantFireworks(`🏅 업적 달성! [${q.title}]`);
        grant(q.gp, q.items, `업적: ${q.title}`);
        openMissionModal("ach");
      };
    });
  }

  function getDailyMissionDefs() {
    const ms = ensureMissionState();
    const d = ms.daily;
    return [
      { id: "d_login",  icon: "📅", title: "오늘의 출석 체크",               cur: d.login || 1,    goal: 1, rewardTxt: "+100 골드 · ⚡정탄×30 · ❤️빨간물약×5", gp: 100, exp: 0,   items: { soulshot: 30, hpPotion: 5 } },
      { id: "d_kill5",  icon: "👹", title: "필드 몬스터 5마리 처치",          cur: d.kills || 0,    goal: 5, rewardTxt: "+250 골드 · +350 EXP",              gp: 250, exp: 350, items: {} },
      { id: "d_loot5",  icon: "🎁", title: "전투 보상 / 전리품 5회 획득",     cur: d.loots || 0,    goal: 5, rewardTxt: "+150 골드 · ❤️빨간물약×5",         gp: 150, exp: 0,   items: { hpPotion: 5 } },
      { id: "d_upg1",   icon: "✨", title: "장비 인챈트 또는 병기 업그레이드", cur: d.upgrades || 0, goal: 1, rewardTxt: "+200 골드 · 📜무기서×1 🛡️갑옷서×1", gp: 200, exp: 0,   items: { weaponScroll: 1, armorScroll: 1 } },
      { id: "d_siege3", icon: "⚔️", title: "적 성 공성 또는 PvP 공격 3회",    cur: d.siegePvp || 0, goal: 3, rewardTxt: "+300 골드 · +500 EXP",              gp: 300, exp: 500, items: {} }
    ];
  }

  function getBeginnerStepDefs() {
    const ms = ensureMissionState();
    const b = ms.beginner;
    const c = b.claimed || {};
    // 순차 잠금 + 실제 행동 검증: 이전 단계를 완료·수령해야 다음 단계가 열리고, 과거 기록으로 자동 완료되지 않음!
    return [
      // v0.341: 첫 30초 안에 첫 보상이 나오도록 쉬운 사냥을 1단계로 (기존: 성 점령이 1단계라 초보자가 막힘)
      //  short/hint/act = 화면 왼쪽 "첫 목표" 가이드 카드용 (act: 👉 방법 보기 버튼이 하는 일)
      { id: "b_step1", icon: "👹", title: "STEP 1. 몬스터 3마리 처치하기",       short: "몬스터 3마리 처치",   hint: "가까운 몬스터를 눌러 공격하세요", act: "monster", desc: "지도 위 몬스터를 눌러 공격하세요. 3마리를 잡으면 첫 보상!", cur: b.kills || 0,    goal: 3, unlocked: true,              rewardTxt: "+200 골드 · ❤️물약×10 · +150 EXP", gp: 200, exp: 150, items: { hpPotion: 10 } },
      { id: "b_step2", icon: "🏰", title: "STEP 2. AI 점령 영지 함락 · 몬스터 등급↑", short: "AI 영지 함락 (몬스터 등급↑)", hint: "AI 성을 함락해야 더 높은 등급 몬스터가 등장해요!", act: "castle", desc: "몬스터 등급(T1→T2→T3…)을 올리려면 주변 AI가 점령하고 있는 영지(성)를 함락해 내 영지를 늘려야 합니다!", cur: b.conquers || 0, goal: 1, unlocked: Boolean(c.b_step1), rewardTxt: "+300 골드 · +400 EXP", gp: 300, exp: 400, items: {} },
      { id: "b_step3", icon: "🌳", title: "STEP 3. 내 영지에 시설 1개 건설",     short: "돈나무 등 시설 1개 건설", hint: "돈나무는 자리를 비워도 골드가 쌓여요", act: "build", desc: "🏰 영지 관리에서 돈나무·금광·타워·항구 중 1개를 직접 배치하세요.", cur: b.builds || 0,   goal: 1, unlocked: Boolean(c.b_step2), rewardTxt: "+250 골드 · ⚡정탄×50", gp: 250, exp: 0, items: { soulshot: 50 } },
      { id: "b_step4", icon: "✨", title: "STEP 4. 장비 인챈트 1회 시도",        short: "장비 강화 1회",       hint: "인챈트 탭에서 무기나 갑옷을 강화", act: "enchant", desc: "⚔️ RPG → 📜 인챈트 탭에서 무기 또는 갑옷을 1회 강화하세요.", cur: b.enchants || 0, goal: 1, unlocked: Boolean(c.b_step3), rewardTxt: "+200 골드 · 📜무기서×2 🛡️갑옷서×2", gp: 200, exp: 0, items: { weaponScroll: 2, armorScroll: 2 } },
      { id: "b_step5", icon: "🏙️", title: "STEP 5. 도시 이름 또는 깃발 설정",   short: "내 도시 이름·깃발 정하기", hint: "영지 관리에서 이름이나 🚩 깃발 저장", act: "build", desc: "🏰 영지 관리에서 도시 이름을 저장하거나 🚩 깃발을 교체하세요.",   cur: b.customs || 0,  goal: 1, unlocked: Boolean(c.b_step4), rewardTxt: "+150 골드 · 📜무기서×2", gp: 150, exp: 0, items: { weaponScroll: 2 } },
      { id: "b_step6", icon: "🪖", title: "STEP 6. 경비병·공성병기 생산/소환",   short: "경비병·공성병기 1기",  hint: "군단 지휘에서 병력을 생산·소환", act: "army", desc: "병력/공성병기를 1기 생산하거나 🪖 군단 지휘에서 소환하세요.",     cur: b.army || 0,     goal: 1, unlocked: Boolean(c.b_step5), rewardTxt: "+350 골드 · +500 EXP", gp: 350, exp: 500, items: {} },
      { id: "b_step7", icon: "🤖", title: "STEP 7. AUTO 자동 플레이 실행하기",   short: "AUTO 자동 사냥 켜기",  hint: "좌측 하단 🤖 AUTO 버튼으로 자동 사냥을 시작하세요", act: "auto", desc: "좌측 하단 🤖 AUTO 버튼을 눌러 자동 사냥·스킬·물약 모드를 1회 켜보세요.", cur: b.autoUsed || 0, goal: 1, unlocked: Boolean(c.b_step6), rewardTxt: "+400 골드 · ❤️물약×15 · 💙마나×15", gp: 400, exp: 300, items: { hpPotion: 15, mpPotion: 15 } },
      { id: "b_step8", icon: "❄️", title: "STEP 8. 프리즌 어비스 또는 용의 둥지 워프·참여", short: "던전 워프 & 참여", hint: "프리즌 어비스(아이슬란드) 또는 용의 둥지(브로모 화산)로 워프!", act: "dungeon", desc: "❄️ 프리즌 어비스 또는 🐉 용의 둥지로 워프하고 던전에 참여해 보세요!", cur: b.dungeonEntered || 0, goal: 1, unlocked: Boolean(c.b_step7), rewardTxt: "+1,000 골드 · +800 EXP · 💎마정석×10", gp: 1000, exp: 800, items: { magicStone: 10 } }
    ];
  }

  function countClaimableMissions() {
    if (!state.player?.created) return 0;
    const ms = ensureMissionState();
    let cnt = 0;
    const dailies = getDailyMissionDefs();
    dailies.forEach((m) => { if (m.cur >= m.goal && !ms.daily.claimed[m.id]) cnt++; });
    if (dailies.every((m) => ms.daily.claimed[m.id]) && !ms.daily.allClearClaimed) cnt++;
    getBeginnerStepDefs().forEach((m) => { if (m.unlocked && m.cur >= m.goal && !ms.beginner.claimed[m.id]) cnt++; });
    const gg = ensureGoldGoblinQuest();
    getGoldGoblinQuestDefs().forEach((q) => { if (gg.caught >= q.goal && !gg.claimed[q.id]) cnt++; });
    cnt += countRetentionClaimable();
    return cnt;
  }

  function updateMissionBadge() {
    const badge = $("missionBadge");
    if (!badge) return;
    const cnt = countClaimableMissions();
    badge.textContent = cnt;
    badge.style.display = cnt > 0 ? "grid" : "none";
    try { renderBeginnerGuideCard(); } catch (_) {}
  }

  // ============================================================
  // 🎯 첫 10분 가이드 카드 (v0.341 · 적용자: Claude)
  //  초보자 6단계를 미션 창 안에 숨겨 두지 않고 화면 왼쪽(캐릭터 상태창 아래)에 항상 1개씩 보여 줌.
  //  👉 방법 보기: 해당 목표로 바로 안내 (가장 가까운 몬스터·AI 성으로 시점 이동, 영지/인챈트/군단 창 열기)
  //  🎁 보상 받기: 미션 창을 열지 않고 카드에서 바로 수령 · 접기(–)는 작은 알약 버튼으로 남김
  // ============================================================
  function nextBeginnerStep() {
    const ms = ensureMissionState();
    const steps = getBeginnerStepDefs();
    const idx = steps.findIndex((s) => !ms.beginner.claimed[s.id]);
    return { ms, steps, idx, step: idx >= 0 ? steps[idx] : null };
  }

  function claimBeginnerStep(id) {
    const { ms, steps } = nextBeginnerStep();
    if (!ms.beginner.claimed) ms.beginner.claimed = {};
    const m = steps.find((x) => x.id === id);
    if (!m || !m.unlocked || m.cur < m.goal || ms.beginner.claimed[m.id]) return;
    ms.beginner.claimed[m.id] = true;
    grantMissionReward(m.gp, m.exp, m.items, m.title);
    try { spawnBurst(state.pos.lat, state.pos.lng, "#facc15", 120); } catch (_) {}
    const nx = nextBeginnerStep().step;
    if (nx) setTimeout(() => showBanner(`🎯 다음 목표: ${nx.icon} ${nx.short} — ${nx.hint}`, 4500), 1200);
    else setTimeout(() => showBanner("🎉 초보자 가이드 완료! 매일 저녁 👑 진상품 수레 습격에도 도전해 보세요!", 6000, "ok"), 1200);
    updateMissionBadge();
    renderBeginnerGuideCard();
  }

  function beginnerGuideAction(act) {
    const here = { lat: state.pos.lat, lng: state.pos.lng };
    if (act === "monster") {
      let best = null, bestD = Infinity;
      (state.monsters || []).forEach((m) => {
        if (!m || m.dead || !Number.isFinite(m.lat) || m.isBoss) return;
        const d = distMeters(here.lat, here.lng, m.lat, m.lng);
        if (d < bestD) { bestD = d; best = m; }
      });
      if (!best) return showBanner("👹 주변에 몬스터가 아직 없어요. 지도를 조금 움직여 보거나 잠시 기다리세요.", 3500);
      try { map.setView([best.lat, best.lng], Math.max(map.getZoom(), 17), { animate: true }); } catch (_) {}
      spawnBurst(best.lat, best.lng, "#ef4444", 70);
      return showBanner(`👹 가장 가까운 몬스터(${Math.round(bestD)}m)! 몬스터를 눌러 공격하세요.`, 4000);
    }
    if (act === "castle") {
      let best = null, bestD = Infinity;
      Object.values(state.territories).forEach((t) => {
        if (!t || t.ownerId !== null || !t.bounds) return;
        const lat = t.castleLat ?? t.bounds.centerLat;
        const lng = t.castleLng ?? t.bounds.centerLng;
        const d = distMeters(here.lat, here.lng, lat, lng);
        if (d < bestD) { bestD = d; best = { t, lat, lng }; }
      });
      if (!best) return showBanner("🏰 주변에 공략할 AI 성이 없어요. 📍 내 위치 주변 지도를 확인하세요.", 3500);
      try { map.setView([best.lat, best.lng], Math.max(map.getZoom(), 16), { animate: true }); } catch (_) {}
      spawnBurst(best.lat, best.lng, "#facc15", 110);
      return showBanner(`🏰 가장 가까운 AI 성 (T${best.t.tier || 1}, ${Math.round(bestD)}m)! 성으로 이동해 공격하면 내 영지가 됩니다.`, 4500);
    }
    if (act === "build") {
      const mine = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
      const home = mine.find((t) => t.isCapital) || mine[0];
      return openTerritoryModal(home?.tileKey);
    }
    if (act === "enchant") return openRpgModal("enchant");
    if (act === "army") return openArmyModal();
    if (act === "auto") {
      const fab = document.querySelector(".ap-fab, #autoPlayBtn");
      if (fab) fab.click();
      else showBanner("🤖 좌측 하단의 AUTO 버튼을 눌러 자동 플레이를 시작해 보세요!", 4200);
      return;
    }
    if (act === "dungeon") {
      if (frozenAbyssApi?.openEntryModal) {
        frozenAbyssApi.openEntryModal();
        showBanner("❄️ 프리즌 어비스 또는 🐉 용의 둥지(우측 던전 메뉴)로 워프해 입장하면 튜토리얼이 완료됩니다!", 4800, "ok");
      } else if (dragonLairApi?.openEntryModal) {
        dragonLairApi.openEntryModal();
      }
      return;
    }
  }

  function renderBeginnerGuideCard() {
    let el = document.getElementById("begGuideCard");
    const { ms, steps, idx, step } = nextBeginnerStep();
    const show = Boolean(state.player?.created) && !state.isDead && step;
    if (!show) { if (el) el.style.display = "none"; return; }
    if (!el) {
      el = document.createElement("div");
      el.id = "begGuideCard";
      el.className = "beg-guide";
      document.body.appendChild(el);
      ["mousedown", "pointerdown", "touchstart", "dblclick"].forEach((ev) => {
        el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
      });
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-bg]");
        if (!b) return;
        e.preventDefault();
        e.stopPropagation();
        const k = b.dataset.bg;
        const s = nextBeginnerStep().step;
        if (k === "min") { ensureMissionState().beginner.guideMin = true; saveLocal(); renderBeginnerGuideCard(); }
        else if (k === "max") { ensureMissionState().beginner.guideMin = false; saveLocal(); renderBeginnerGuideCard(); }
        else if (k === "act" && s) beginnerGuideAction(s.act);
        else if (k === "claim" && s) claimBeginnerStep(s.id);
        else if (k === "all") openMissionModal("beginner");
      });
    }
    // 캐릭터 상태창(.hud-tl) 바로 아래에 붙임
    const tl = document.querySelector(".hud-tl")?.getBoundingClientRect();
    el.style.top = `${Math.round((tl?.bottom || 180) + 8)}px`;
    el.style.display = "block";
    const done = step.cur >= step.goal;
    const pct = Math.round((Math.min(step.cur, step.goal) / step.goal) * 100);
    const sig = `${ms.beginner.guideMin ? 1 : 0}|${idx}|${steps.length}|${step.id}|${Math.min(step.cur, step.goal)}|${step.goal}|${done ? 1 : 0}`;
    if (el.dataset.renderSig === sig) return;
    el.dataset.renderSig = sig;
    if (ms.beginner.guideMin) {
      el.classList.add("min");
      el.innerHTML = `<button type="button" class="beg-pill${done ? " ready" : ""}" data-bg="max">🎯 첫 목표 ${idx + 1}/${steps.length}${done ? " 🎁" : ""}</button>`;
      return;
    }
    el.classList.remove("min");
    el.innerHTML = `
      <div class="beg-head"><span>🎯 첫 목표 <b>${idx + 1}</b>/${steps.length}</span>
        <span class="beg-dots">${steps.map((s, i) => `<i class="${i < idx ? "on" : i === idx ? "cur" : ""}"></i>`).join("")}</span>
        <button type="button" class="beg-x" data-bg="min" title="접기">–</button></div>
      <div class="beg-title">${step.icon} ${step.short}</div>
      <div class="beg-hint">${done ? "✅ 완료! 보상을 받으세요" : step.hint}</div>
      <div class="beg-bar"><div style="width:${pct}%"></div><span>${Math.min(step.cur, step.goal)}/${step.goal}</span></div>
      <div class="beg-reward">🎁 ${step.rewardTxt}</div>
      <div class="beg-btns">
        ${done
          ? `<button type="button" class="beg-claim" data-bg="claim">🎁 보상 받기</button>`
          : `<button type="button" class="beg-act" data-bg="act">👉 방법 보기</button>`}
        <button type="button" class="beg-all" data-bg="all" title="전체 단계 보기">📋</button>
      </div>`;
  }
  window.addEventListener("resize", () => { try { renderBeginnerGuideCard(); } catch (_) {} });

  function grantMissionReward(gp, exp, items = {}, title = "미션 보상") {
    if (gp > 0) creditGp(gp);
    if (exp > 0) gainExp(state.player, exp);
    if (!state.player.consumables) state.player.consumables = {};
    Object.entries(items || {}).forEach(([k, v]) => {
      state.player.consumables[k] = (state.player.consumables[k] || 0) + v;
    });
    SFX.enchantOk();
    showBanner(`🎁 [${title}] 보상 수령 완료!`, 4000);
    updateHUD();
    saveLocal();
  }

  let activeMissionTab = "daily";
  function openMissionModal(tab = activeMissionTab) {
    activeMissionTab = tab;
    $("missionTabs")?.querySelectorAll("[data-mtab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.mtab === tab);
    });
    const body = $("missionModalBody");
    const ms = ensureMissionState();

    if (tab === "treasure") {
      renderTreasureMapQuestTab(body);
      $("missionModal").classList.add("open");
      return;
    }
    if (tab === "goblin") {
      renderGoldGoblinQuestTab(body);
      $("missionModal").classList.add("open");
      return;
    }
    if (tab === "streak" || tab === "weekly" || tab === "ach") {
      renderRetentionTab(tab, body);
      $("missionModal").classList.add("open");
      return;
    }

    if (tab === "daily") {
      const dailies = getDailyMissionDefs();
      const claimedCnt = dailies.filter((m) => ms.daily.claimed[m.id]).length;
      const allReady = claimedCnt === dailies.length && !ms.daily.allClearClaimed;
      body.innerHTML = `
        <div class="info-box">
          <strong>📅 오늘의 일일 미션 (${ms.dailyDate})</strong> — 매일 00:00 자동 초기화<br>
          진행 현황: <strong style="color:#fde047;">${claimedCnt} / ${dailies.length} 완료</strong>
        </div>
        ${dailies.map((m) => {
          const done = m.cur >= m.goal;
          const claimed = Boolean(ms.daily.claimed[m.id]);
          const pct = Math.min(100, Math.round((m.cur / m.goal) * 100));
          return `
            <div class="gear-row" style="${done && !claimed ? "border-color:#facc15;background:rgba(250,204,21,0.12);" : ""}">
              <div style="flex:1;min-width:0;">
                <strong>${m.icon} ${m.title} (${Math.min(m.cur, m.goal)}/${m.goal})</strong><br>
                <small style="color:#6ee7b7;">보상: ${m.rewardTxt}</small>
                <div class="wm-hp-bar" style="width:100%;height:5px;margin-top:4px;"><div class="wm-hp-fill ally" style="width:${pct}%"></div></div>
              </div>
              <button class="m-mini ${claimed ? "eq" : ""}" data-claim-daily="${m.id}" ${(!done || claimed) ? "disabled" : ""}>${claimed ? "완료" : done ? "🎁 수령" : `${pct}%`}</button>
            </div>
          `;
        }).join("")}
        <button class="m-btn gold" id="claimDailyAllClearBtn" type="button" style="margin-top:10px;" ${(!allReady) ? "disabled" : ""}>
          ${ms.daily.allClearClaimed ? "✅ 일일 미션 올클리어 보너스 수령 완료!" : allReady ? "🏆 올클리어 보너스 수령 (+500 골드 · 📜무기서×3 · 🛡️갑옷서×3 · ✨보호서×1)" : `🏆 5개 모두 수령 시 올클리어 보너스 (+500 골드 · 📜×3 · 🛡️×3 · ✨×1)`}
        </button>
      `;

      body.querySelectorAll("[data-claim-daily]").forEach((btn) => {
        btn.onclick = () => {
          const m = dailies.find((x) => x.id === btn.dataset.claimDaily);
          if (!m || m.cur < m.goal || ms.daily.claimed[m.id]) return;
          ms.daily.claimed[m.id] = true;
          grantMissionReward(m.gp, m.exp, m.items, m.title);
          openMissionModal("daily");
        };
      });
      const allBtn = $("claimDailyAllClearBtn");
      if (allBtn) {
        allBtn.onclick = () => {
          if (!allReady) return;
          ms.daily.allClearClaimed = true;
          launchEnchantFireworks("🏆 일일 미션 올클리어 달성!! 🏆");
          grantMissionReward(500, 300, { weaponScroll: 3, armorScroll: 3 }, "일일 미션 올클리어");
          openMissionModal("daily");
        };
      }
    } else {
      const steps = getBeginnerStepDefs();
      const doneCnt = steps.filter((s) => ms.beginner.claimed[s.id]).length;
      body.innerHTML = `
        <div class="info-box" style="border-color:#facc15;background:rgba(250,204,21,0.14);">
          <strong style="color:#fde047;font-size:0.88rem;">⚡ [초보자 필수 꿀팁] 내 GPS 위치 영지 = 공격력 2배 (×2.0)!</strong><br>
          <span style="color:#fef9c3;">지금 내가 실제로 서 있는 GPS 위치의 영지 안에서는 <strong>캐릭터 공격력이 2배</strong>로 강화됩니다!</span><br>
          <small style="color:#fde68a;">좌상단 상태창에 <strong>⚔️공격력 (2x)</strong>와 상단 <strong>📍 GPS 2배 버프!</strong>가 표시될 때 사냥·성 공략을 시작하면 훨씬 쉽게 성장할 수 있습니다.</small>
        </div>
        <div class="info-box" style="border-color:#22c55e;background:rgba(34,197,94,0.13);">
          <strong style="color:#86efac;font-size:0.88rem;">🚶 [도보 원정 모드] 직접 걸으면 공격력·방어력 최대 4배 + 골드!</strong><br>
          <span style="color:#dcfce7;">하단 <strong>🚶 버튼</strong>을 켜고 휴대폰을 들고 실제로 걸어 보세요. 캐릭터가 내 실제 위치를 따라 움직입니다.</span><br>
          <small style="color:#bbf7d0;">
            • 공격력·방어력 <strong>×2</strong>로 시작 → 이번 원정에서 <strong>2km</strong> 걸으면 <strong>×4</strong><br>
            • 걸은 거리 <strong>100m마다 100 골드</strong> (하루 최대 <strong>10km = 10,000 골드</strong>)<br>
            • 말은 탈 수 없고, 지도를 눌러 이동할 수 없어요. 실제 위치 <strong>60m 안</strong>의 몬스터를 눌러 공격하세요.<br>
            • <strong>시속 20km를 넘으면</strong>(차·오토바이) 그 구간은 거리·골드가 인정되지 않고 1분간 버프가 멈춰요.
          </small>
        </div>
        <div class="info-box" style="border-color:rgba(56,189,248,0.45);line-height:1.6;">
          <strong style="color:#7dd3fc;font-size:0.86rem;">🌱 마이월드 초보자 핵심 튜토리얼 (완료 ${doneCnt}/${steps.length})</strong><br>
          • <strong>🏰 몬스터 등급(티어) 올리기:</strong> 더 강한 몬스터와 높은 보상·장비를 얻으려면 <strong>AI가 점령하고 있는 영지(성)를 함락</strong>해 내 영지 수를 늘려야 합니다!<br>
          • <strong>🎒 내 인벤토리 보기 &amp; 바닥에 버리기:</strong> 우측 <strong>⚔️ RPG → 🎒 장비/매각</strong> 탭에서 보유 장비·물약을 확인하고 장착·매각하거나 <strong>⬇️ 바닥에 버리기</strong>로 내려놓을 수 있습니다. 바닥 아이템은 <strong>F 키</strong> 또는 <strong>🖐️ 줍기</strong>로 20m 안을 한 번에 줍습니다.<br>
          • <strong>🐎 말 구매 &amp; 탑승 (12,000 골드 이상):</strong> <strong>12,000 골드</strong>를 모으면 <strong>🏪 상점</strong>에서 <strong>🐎 말고삐</strong>를 구매한 뒤, 하단 <strong>버프(탈것) → 🐎 말 타기</strong>로 탑승하세요! (이동 속도 대폭 상승 · 분당 10 골드)<br>
          • <strong>⚡ 자기 영지 워프(순간이동):</strong> 우측 <strong>🏰 영지 관리</strong>를 열어 내 영지 목록에서 원하는 영지의 <strong>⚡ 워프</strong> 버튼을 누르면 즉시 이동합니다.<br>
          • <strong>⚔️ 무기 사거리 &amp; 버프:</strong> 칼·창 <strong>2m</strong> 근접 / 활 <strong>30m</strong> 원거리 · 하단 퀵슬롯에서 ❤️빨간물약·⚡정탄·💚초록물약(공속/이속 버프)을 적극 활용하세요.<br>
          • <strong>🤖 AUTO 자동 플레이:</strong> 좌측 하단 <strong>🤖 AUTO</strong> 버튼을 누르면 자동 사냥·스킬·물약·말 탑승·영지 관리까지 알아서 진행합니다! (직접 조작 시 잠시 대기 후 자동 재개)<br>
          • <strong>❄️ 프리즌 어비스 &amp; 🐉 용의 둥지 던전 참여:</strong>
            <button type="button" class="m-mini" id="tutWarpAbyssBtn" style="margin:2px 4px;border-color:#38bdf8;color:#7dd3fc;">❄️ 프리즌 어비스 워프</button>
            <button type="button" class="m-mini" id="tutWarpDragonBtn" style="margin:2px 4px;border-color:#f97316;color:#fdba74;">🐉 용의 둥지 워프</button><br>
            아이슬란드 <strong>프리즌 어비스</strong>(7카드 수집 → 보스 포커·잭팟)와 인도네시아 브로모 화산 <strong>용의 둥지</strong>(18층 방탈출 퍼즐 · 용의 알/비늘 파밍), 철도 <strong>증기기관차</strong> 이벤트에도 도전해 보세요!
        </div>
        <div class="info-box" style="border-color:rgba(167,139,250,0.48);background:rgba(139,92,246,0.11);line-height:1.6;">
          <strong style="color:#ddd6fe;font-size:0.86rem;">🪙 마정석 → ONUT 토큰 · 스테이킹 · 커뮤니티 · USDT 교환 안내</strong><br>
          • <strong>💎 마정석 → ONUT 토큰 교환 (안전 2단계):</strong> 먼저 <strong>게임을 완전히 종료</strong>한 뒤 <a href="https://onetoria.netlify.app/mypage.html#onutStoneBridgePanel" target="_blank" rel="noopener" style="color:#38bdf8;text-decoration:underline;font-weight:700;">마이페이지 ↗</a>에서 <strong>1단계: 마정석 → ONUT 포인트(1:1, 지갑 불필요)</strong> 전환 → <strong>2단계: ONUT 포인트 → ONUT 토큰 온체인 교환(수수료 3%, 게임 중에도 가능 · 웹3 지갑 필요)</strong>.<br>
          • <strong>🏦 ONUT 스테이킹 &amp; 커뮤니티 참여:</strong> <a href="https://onetoria.netlify.app/#onutStakePanel" target="_blank" rel="noopener" style="color:#fde047;text-decoration:underline;font-weight:700;">ONUT 스테이킹 ↗</a>으로 주간 USDT 배당과 DAO 투표권을 얻고, <a href="https://onetoria.netlify.app/#community" target="_blank" rel="noopener" style="color:#6ee7b7;text-decoration:underline;font-weight:700;">커뮤니티 게시판 ↗</a> · <a href="https://onetoria.netlify.app/#dao" target="_blank" rel="noopener" style="color:#c4b5fd;text-decoration:underline;font-weight:700;">DAO 거버넌스 ↗</a>에 참여하세요.<br>
          • <strong>💵 ONUT → USDT 교환:</strong> 보유한 ONUT 토큰은 <a href="https://onetoria.netlify.app/#onut-bank" target="_blank" rel="noopener" style="color:#38bdf8;text-decoration:underline;font-weight:700;">ONUT Bank ↗</a>에서 웹3 지갑 연결 후 USDT로 교환할 수 있습니다.<br>
          • <strong>💰 골드 ↔ GP 환전:</strong> 게임 종료 후 <a href="https://onetoria.netlify.app/mypage.html#myworldGoldCard" target="_blank" rel="noopener" style="color:#fde68a;text-decoration:underline;font-weight:700;">마이페이지 골드 환전 ↗</a>에서 1:1 전환 가능합니다.
        </div>
        ${steps.map((m) => {
          const done = m.unlocked && m.cur >= m.goal;
          const claimed = Boolean(ms.beginner.claimed[m.id]);
          const btnLbl = claimed ? "완료" : !m.unlocked ? "🔒 잠김" : done ? "🎁 수령" : "진행중";
          return `
            <div class="gear-row" style="${!m.unlocked ? "opacity:0.55;" : done && !claimed ? "border-color:#38bdf8;background:rgba(56,189,248,0.12);" : ""}">
              <div style="flex:1;min-width:0;">
                <strong>${m.icon} ${m.title} (${Math.min(m.cur, m.goal)}/${m.goal})</strong><br>
                <small style="color:#cbd5e1;">${m.desc}</small><br>
                <small style="color:#fde047;">보상: ${m.rewardTxt}</small>
              </div>
              <button class="m-mini ${claimed ? "eq" : ""}" data-claim-beg="${m.id}" ${(!done || claimed) ? "disabled" : ""}>${btnLbl}</button>
            </div>
          `;
        }).join("")}
      `;

      body.querySelectorAll("[data-claim-beg]").forEach((btn) => {
        btn.onclick = () => {
          const m = steps.find((x) => x.id === btn.dataset.claimBeg);
          if (!m || !m.unlocked || m.cur < m.goal || ms.beginner.claimed[m.id]) return;
          ms.beginner.claimed[m.id] = true;
          grantMissionReward(m.gp, m.exp, m.items, m.title);
          openMissionModal("beginner");
        };
      });
      const twAbyss = $("tutWarpAbyssBtn");
      if (twAbyss) twAbyss.onclick = () => { $("missionModal")?.classList.remove("open"); frozenAbyssApi?.openEntryModal?.(); };
      const twDragon = $("tutWarpDragonBtn");
      if (twDragon) twDragon.onclick = () => { $("missionModal")?.classList.remove("open"); dragonLairApi?.openEntryModal?.(); };
    }

    $("missionModal").classList.add("open");
  }

  // ============================================================
  // Modals: Character Creation, RPG/Inventory/Enchant, Territory & Build, My Empires
  // ============================================================
  function openCharCreateModal() {
    // OpenMMO 스타일 캐릭터 생성 (직업 · 성별 · 얼굴 · 머리 · 능력치 굴리기)
    $("charCreateModal")?.classList.remove("open");
    openOpenmmoCharCreate({
      classes: VALKYRIE_CLASSES,
      initialClass: "valkyrie_knight",
      initialGender: "female",
      onConfirm: ({ name, classId, gender, appearance, bonus }) => {
        const nick = (name || "").trim();
        if (nick.length < 2) return false;
        // 🛡️ 로그인 계정에 이미 서버 캐릭터가 있으면 새로 만들지 않고 새로고침으로 기존 캐릭터를 불러옴
        if (state.authenticated && state.cloudHasChar) {
          showBanner("☁️ 이 계정에는 이미 캐릭터가 있습니다. 기존 캐릭터를 불러옵니다...", 3000, "ok");
          setTimeout(() => location.reload(), 900);
          return false;
        }
        const p = createNewCharacter(nick, classId, gender);
        p.appearance = appearance;
        for (const k of ["str", "dex", "vit", "int"]) p.stats[k] += bonus?.[k] || 0;
        const dd = calcDerivedStats(p, false);
        p.hp = dd.maxHp;
        p.mp = dd.maxMp;
        state.player = p;
        saveLocal();
        syncProfileToSupabase();
        startWorldAfterChar(true);
        return true;
      }
    });
  }

  function openRpgModal(tab = state.activeRpgTab) {
    state.activeRpgTab = tab;
    document.querySelectorAll(".rpg-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    renderRpgModalBody();
    $("rpgModal").classList.add("open");
  }

  function renderRpgModalBody() {
    const body = $("rpgModalBody");
    const p = state.player;
    const d = calcDerivedStats(p, isInGpsLocalBuff(), getWalkBuffMult());

    if (state.activeRpgTab === "stats") {
      const cls = VALKYRIE_CLASSES[p.charClass] || VALKYRIE_CLASSES.valkyrie_knight;
      body.innerHTML = renderCharacterPanelHTML({
        p, d, cls,
        expNeeded: expForLevel(p.level),
        catalog: ITEM_CATALOG,
        gpsBuff: d.isGpsLocalBuff
      });
      body.querySelectorAll("[data-slot-open]").forEach((btn) => {
        btn.onclick = () => {
          normalizeEquipment(p);
          state.bagSel = p.equipment?.[btn.dataset.slotOpen] || null;
          state.bagSlotKey = btn.dataset.slotOpen;
          SFX.click();
          openRpgModal("inventory");
        };
      });
      body.querySelectorAll("[data-alloc]").forEach((btn) => {
        btn.onclick = () => {
          if (allocateStat(p, btn.dataset.alloc)) {
            SFX.coin();
            renderRpgModalBody();
            updateHUD();
            saveLocal();
          }
        };
      });
    } else if (state.activeRpgTab === "skills") {
      if (!p.skillLevels) p.skillLevels = {};
      const mySkills = getClassSkills(p.charClass);
      const stones = Number(p.consumables?.magicStone || 0);
      body.innerHTML = `
        <div class="info-box" style="border-color:rgba(56,189,248,0.45);background:rgba(56,189,248,0.1);margin-bottom:10px;line-height:1.55;">
          <strong style="color:#7dd3fc;">⚡ 유저 스킬 레벨업 (PixelFX 강화 · 보유 마정석: <span style="color:#fde047;">${stones.toLocaleString()} 💎</span>)</strong><br/>
          <small style="color:#cbd5e1;">
            • 시작 레벨: <b>Lv.1 (50%)</b> · 기존 스킬 강도 기준: <b>Lv.${SKILL_BASE_LEVEL} (100%)</b> · 최대 <b>Lv.${SKILL_MAX_LEVEL} (160%)</b><br/>
            • 레벨업 비용 공식: <b>기존 스킬 레벨 × 100 마정석</b> (Lv.1→2: 100 💎, Lv.2→3: 200 💎, …)<br/>
            • 레벨이 오를수록 피해·회복·버프 위력과 <b>PixelFX 스킬 연출</b>이 함께 강화됩니다!
          </small>
        </div>
        ${mySkills.map((sk, idx) => {
          const lv = getSkillLevel(p, sk.id);
          const pct = Math.round(getSkillPowerScale(lv) * 100);
          const isMax = lv >= SKILL_MAX_LEVEL;
          const nextPct = isMax ? pct : Math.round(getSkillPowerScale(lv + 1) * 100);
          const cost = getSkillLevelUpCost(lv);
          const canAfford = !isMax && stones >= cost;
          return `
            <div class="gear-row" style="align-items:center;gap:10px;">
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="color:#f8fafc;">${sk.icon} ${sk.name}</strong>
                  <span style="padding:1px 7px;border-radius:999px;font-size:11px;font-weight:800;background:rgba(250,204,21,0.16);border:1px solid rgba(250,204,21,0.45);color:#fde047;">Lv.${lv} / ${SKILL_MAX_LEVEL}</span>
                  <span style="font-size:11px;color:#7dd3fc;font-weight:700;">위력 ${pct}%${isMax ? " (MAX)" : ` → ${nextPct}%`}</span>
                </div>
                <small style="color:#94a3b8;">슬롯 [${idx + 1}] · ${sk.mpPct ? `MP ${sk.mpPct}%` : "MP 0"} · 쿨타임 ${(sk.cd / 1000).toFixed(sk.cd < 1000 ? 1 : 0)}초${sk.desc ? ` · ${sk.desc}` : ""}</small>
              </div>
              <button type="button" class="m-mini js-skill-lvup" data-sk="${sk.id}" ${isMax ? "disabled" : ""} style="min-width:118px;border-color:${canAfford ? "#38bdf8" : "rgba(148,163,184,0.35)"};color:${isMax ? "#6ee7b7" : canAfford ? "#e0f2fe" : "#94a3b8"};">
                ${isMax ? "👑 MAX" : `💎 Lv.${lv + 1} (${cost.toLocaleString()})`}
              </button>
            </div>
          `;
        }).join("")}
      `;
      body.querySelectorAll(".js-skill-lvup").forEach((btn) => {
        btn.onclick = async () => {
          const sid = btn.dataset.sk;
          const sk = SKILLS[sid];
          if (!sk) return;
          const curLv = getSkillLevel(p, sid);
          if (curLv >= SKILL_MAX_LEVEL) return;
          const cost = getSkillLevelUpCost(curLv);
          if ((p.consumables?.magicStone || 0) < cost) {
            showBanner(`💎 마정석이 부족합니다! (필요: ${cost.toLocaleString()} 💎 · 보유: ${(p.consumables?.magicStone || 0).toLocaleString()} 💎)`, 3600);
            return;
          }
          btn.disabled = true;
          btn.textContent = "강화 중…";
          const spent = await spendMagicStoneViaCloud(cost, "skill_level_up");
          if (!spent?.ok) {
            notifyError(spent?.error || "💎 마정석 차감에 실패했습니다.");
            renderRpgModalBody();
            return;
          }
          if (!p.skillLevels) p.skillLevels = {};
          p.skillLevels[sid] = curLv + 1;
          saveLocal();
          try { syncProfileToSupabase(); } catch (_) {}
          try { syncSkillButtonsForClass(); } catch (_) {}
          try { fxSkillCast(sk.fx || "slash", state.pos.lat, state.pos.lng, sk.color, 130, curLv + 1); } catch (_) {}
          if (SFX.heal) SFX.heal();
          showBanner(`⚡ [${sk.name}] Lv.${curLv} → Lv.${curLv + 1} 스킬 레벨업 완료! (위력 ${Math.round(getSkillPowerScale(curLv + 1) * 100)}% · -${cost.toLocaleString()} 💎)`, 4200, "ok");
          updateHUD();
          renderRpgModalBody();
        };
      });
    } else if (state.activeRpgTab === "inventory") {
      const ownedHtml = p.inventory.map((item) => {
        const meta = ITEM_CATALOG[item.itemId];
        if (!meta) return "";
        const st = getItemEffectiveStats(item);
        const equipped = isEquipped(p, item.uid);
        const sellGp = getSellPriceGp(item);
        return `
          <div class="gear-row">
            <div>
              <strong>${meta.icon} ${meta.name} ${item.enchant > 0 ? `<span style="color:#fde047;">+${item.enchant}</span>` : ""}</strong><br>
              <small>ATK +${st.atk} · DEF +${st.def} · HP +${st.hp}</small>
            </div>
            <div style="display:flex;gap:4px;">
              <button class="m-mini ${equipped ? "eq" : ""}" data-equip="${item.uid}">${equipped ? "장착중" : "장착"}</button>
              <button class="m-mini" data-go-ench="${item.uid}" style="border-color:#c084fc;color:#d8b4fe;">✨인챈트</button>
              ${equipped ? "" : `<button class="m-mini" data-sell="${item.uid}" style="border-color:#ef4444;color:#fca5a5;">매각 ${sellGp}골드</button>`}
            </div>
          </div>
        `;
      }).join("");

      const shopItemsHtml = Object.values(ITEM_CATALOG).filter((x) => x.costGp > 0 && !x.bossDropOnly).map((meta) => `
        <div class="gear-row">
          <div>
            <strong>${meta.icon} ${meta.name}</strong> <small>[${meta.slot.toUpperCase()}]</small><br>
            <small>ATK +${meta.atk} · DEF +${meta.def} · HP +${meta.hp}</small>
          </div>
          <button class="m-mini" data-buy-gear="${meta.id}">${meta.costGp.toLocaleString()} 골드</button>
        </div>
      `).join("");

      body.innerHTML = `
        <button class="m-btn gold" id="goGlobalMarketSellBtn" type="button" style="margin-top:0;margin-bottom:10px;">📢 내 장비를 글로벌에 광고하고 매각하기 (거래소 →)</button>
        ${renderBagHTML({ p, catalog: ITEM_CATALOG, getStats: getItemEffectiveStats, getSellPrice: getSellPriceGp, sort: state.bagSort || "slot", selectedUid: state.bagSel || null })}
        <div class="sec-lbl" style="margin-top:12px;">❤️ 회복 물약 · 🧪 신속 물약 · 🐴 탈것 상점</div>
        <div class="gear-row">
          <div style="display:flex;align-items:center;gap:8px;">
            <img src="../assets/images/openmmo/items/healing_potion.webp" style="width:28px;height:28px;object-fit:contain;" alt="HP 회복 빨간 물약" />
            <div>
              <strong>❤️ HP 회복 빨간 물약 — 보유: ${(p.consumables?.hpPotion || 0).toLocaleString()}개</strong><br>
              <small>사용 시 HP ${HP_POTION_HEAL.toLocaleString()} 즉시 회복 (레벨 무관 고정량 · 개당 50 골드 · 사냥 드롭 및 상점 구매)</small>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="m-mini" data-buy-hp="10">10개(500골드)</button>
            <button class="m-mini" data-buy-hp="50">50개(2,500골드)</button>
          </div>
        </div>
        <div class="gear-row">
          <div style="display:flex;align-items:center;gap:8px;">
            <img src="../assets/images/openmmo/items/healing_potion.webp" style="width:28px;height:28px;object-fit:contain;filter:hue-rotate(210deg) saturate(1.45);" alt="MP 보충 파란 물약" />
            <div>
              <strong>💙 MP 보충 파란 물약 — 보유: ${(p.consumables?.mpPotion || 0).toLocaleString()}개</strong><br>
              <small>사용 시 MP ${MP_POTION_HEAL.toLocaleString()} 즉시 보충 (개당 50 골드 · 단축키 E 또는 MP 바 클릭)</small>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="m-mini" data-buy-mp="10">10개(500골드)</button>
            <button class="m-mini" data-buy-mp="50">50개(2,500골드)</button>
          </div>
        </div>
        <div class="gear-row">
          <div><strong>🧪 신속의 초록 물약 (+3개)</strong><br><small>60초 동안 이동 속도 ×1.8 상승 (36 km/h)</small></div>
          <button class="m-mini" id="buyGreenPotBtn">800 골드</button>
        </div>
        <div class="gear-row">
          <div style="display:flex;align-items:center;gap:8px;">
            <img src="${ASSETS.horseReins}" style="width:28px;height:28px;object-fit:contain;" alt="말고삐" />
            <div><strong>🐴 OpenMMO 말고삐</strong><br><small>말 탑승/하차 영구 해금 (이동 속도 ×3 · 60 km/h!)</small></div>
          </div>
          <button class="m-mini ${p.hasHorseReins ? "eq" : ""}" id="buyHorseReinsBtn" ${p.hasHorseReins ? "disabled" : ""}>${p.hasHorseReins ? "보유중" : "12,000 골드"}</button>
        </div>
        <div class="sec-lbl" style="margin-top:12px;">⚡ 정탄(개당 10 골드) &amp; 🏹 화살(발당 10 골드) 상점</div>
        <div class="gear-row">
          <div>
            <strong>⚡ 정령탄 (정탄) — 보유: ${(p.consumables?.soulshot || 0).toLocaleString()}개</strong><br>
            <small>공격 시 1개 자동 소비 · 피해 ×1.5 + 폭발 사운드·이펙트! (개당 10 골드)</small>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="m-mini" data-buy-ss="100">100개(1,000골드)</button>
            <button class="m-mini" data-buy-ss="500">500개(5,000골드)</button>
          </div>
        </div>
        <div class="gear-row">
          <div>
            <strong>🏹 화살 — 보유: ${(p.consumables?.arrow || 0).toLocaleString()}발</strong><br>
            <small>활 무기(사거리 30m) 장착 시 1발씩 소비 (발당 10 골드)</small>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="m-mini" data-buy-arrow="100">100발(1,000골드)</button>
            <button class="m-mini" data-buy-arrow="500">500발(5,000골드)</button>
          </div>
        </div>
        <div class="sec-lbl" style="margin-top:12px;">🛒 OpenMMO 장비 · 활 상점 (골드 구매)</div>
        <div class="info-box" style="margin-bottom:8px;border-color:rgba(250,204,21,0.4);background:rgba(250,204,21,0.08);font-size:0.74rem;color:#fef08a;">
          👑 <strong>보스 레이드 전용 희귀 16종 장비</strong>(드래곤 슬레이어·발할라 신궁·이지스 갑주·발할라 왕관·거울 방패·제국 영주의 인장 등)는 상점 판매 불가 · <strong>보스급 레이드 몬스터(T4~T5)</strong> 사냥 시 낮은 확률로만 획득 가능합니다!
        </div>
        ${shopItemsHtml}
      `;

      bindBag(body, {
        onUnequip: (uid) => { unequipItem(p, uid); SFX.click(); renderRpgModalBody(); updateHUD(); saveLocal(); },
        onToggleEquip: (uid, isEquipped) => {
          if (isEquipped) {
            unequipItem(p, uid);
            SFX.click();
          } else {
            equipItem(p, uid, state.bagSlotKey);
            SFX.coin();
          }
          state.bagSel = uid;
          renderRpgModalBody();
          updateHUD();
          saveLocal();
        },
        onSort: (v) => { state.bagSort = v; renderRpgModalBody(); },
        onSelect: (uid) => { state.bagSel = uid; }
      });
      const goMktSellBtn = $("goGlobalMarketSellBtn");
      if (goMktSellBtn) {
        goMktSellBtn.onclick = () => {
          $("rpgModal").classList.remove("open");
          openMarketModal("sell");
        };
      }
      body.querySelectorAll("[data-buy-hp]").forEach((btn) => {
        btn.onclick = () => { if (buyShopPotion("hpPotion", Number(btn.dataset.buyHp))) renderRpgModalBody(); };
      });
      body.querySelectorAll("[data-buy-mp]").forEach((btn) => {
        btn.onclick = () => { if (buyShopPotion("mpPotion", Number(btn.dataset.buyMp))) renderRpgModalBody(); };
      });
      body.querySelectorAll("[data-buy-ss]").forEach((btn) => {
        btn.onclick = () => { if (buyAmmo("soulshot", Number(btn.dataset.buySs))) renderRpgModalBody(); }; // 정탄 개당 10 골드 (v0.227 공용 함수)
      });
      body.querySelectorAll("[data-buy-arrow]").forEach((btn) => {
        btn.onclick = () => { if (buyAmmo("arrow", Number(btn.dataset.buyArrow))) renderRpgModalBody(); }; // 화살 발당 10 골드
      });

      $("buyGreenPotBtn").onclick = () => { if (buyShopPotion("greenPotion", 1)) renderRpgModalBody(); };
      $("buyHorseReinsBtn").onclick = () => {
        if (p.hasHorseReins) return;
        if (state.gpBalance < 12000) return notifyError(`골드가 부족합니다! (필요: 12,000 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
        state.gpBalance -= 12000;
        queueGpDelta(-12000);
        const tax = payLordTaxIfLandless(12000, "shop_tax");
        p.hasHorseReins = true;
        p.mounted = !isWalkModeOn();
        state.horseDistAccM = 0;
        renderRpgModalBody(); updateHUD(); saveLocal();
        notifySpend(`🐴 OpenMMO 말고삐 구매 & 말 탑승 완료 (속도 ×3 · 10m당 1 골드)${tax.taxGp ? ` · 🏛️영주수수료 ${tax.taxGp}골드` : ""}`, 12000, "mount");
      };

      body.querySelectorAll("[data-equip]").forEach((btn) => {
        btn.onclick = () => {
          const item = p.inventory.find((x) => x.uid === btn.dataset.equip);
          if (!item) return;
          const meta = ITEM_CATALOG[item.itemId];
          equipItem(p, item.uid, state.bagSlotKey);
          SFX.coin();
          renderRpgModalBody();
          updateHUD();
          saveLocal();
        };
      });

      body.querySelectorAll("[data-go-ench]").forEach((btn) => {
        btn.onclick = () => {
          SFX.click();
          openRpgModal("enchant");
        };
      });

      body.querySelectorAll("[data-drop-ground]").forEach((btn) => {
        btn.onclick = () => {
          const uid = btn.dataset.dropGround;
          const idx = (p.inventory || []).findIndex((x) => x.uid === uid);
          if (idx < 0) return;
          if (Object.values(p.equipment || {}).includes(uid)) return notifyError("장착 중인 장비는 버릴 수 없습니다. 먼저 해제하세요.");
          const it = p.inventory[idx];
          p.inventory.splice(idx, 1);
          spawnGroundLoot(state.pos.lat, state.pos.lng, [{ kind: "gear", itemId: it.itemId, enchant: it.enchant || 0, uid: it.uid }], { ttlMs: GROUND_LOOT_DEATH_TTL_MS, note: "내려놓음" });
          SFX.drop();
          showBanner(`⬇️ [${ITEM_CATALOG[it.itemId]?.name || "장비"}] 바닥에 내려놓았습니다. (10분 뒤 사라짐 · F 키/🖐️ 줍기 버튼으로 다시 줍기)`, 4500);
          renderRpgModalBody();
          updateHUD();
          saveLocal();
        };
      });

      body.querySelectorAll("[data-sell]").forEach((btn) => {
        btn.onclick = () => {
          const res = sellInventoryItem(p, btn.dataset.sell);
          if (!res.ok) return showBanner(`⚠️ ${res.error}`);
          creditGp(res.gp);
          SFX.coin();
          showBanner(`💰 [${res.itemName}] 상점 매각 완료! (+${res.gp} 골드)`);
          renderRpgModalBody();
          updateHUD();
          saveLocal();
        };
      });

      body.querySelectorAll("[data-buy-gear]").forEach((btn) => {
        btn.onclick = () => {
          const meta = ITEM_CATALOG[btn.dataset.buyGear];
          if (!meta || meta.bossDropOnly) {
            return notifyError("👑 이 장비는 상점에서 구매할 수 없습니다! 보스급 레이드 몬스터 사냥으로만 획득 가능합니다.");
          }
          if (state.gpBalance < meta.costGp) {
            notifyError(`골드가 부족합니다! (필요: ${meta.costGp.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
            return;
          }
          state.gpBalance -= meta.costGp;
          queueGpDelta(-meta.costGp);
          const tax = payLordTaxIfLandless(meta.costGp, "shop_tax");
          const newItem = { uid: `eq_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, itemId: meta.id, enchant: 0 };
          p.inventory.push(newItem);
          equipItem(p, newItem.uid);
          notifySpend(`⚔️ ${meta.name} 구매 및 장착 완료${tax.taxGp ? ` · 🏛️영주수수료 ${tax.taxGp}골드` : ""}`, meta.costGp, "buy");
          renderRpgModalBody();
          updateHUD();
          saveLocal();
        };
      });
    } else if (state.activeRpgTab === "enchant") {
      body.innerHTML = `
        <div class="info-box">
          <div>📜 무기 마법서: <strong style="color:#f97316;">${p.consumables.weaponScroll || 0}장</strong> · 🛡️ 갑옷 마법서: <strong style="color:#38bdf8;">${p.consumables.armorScroll || 0}장</strong></div>
          <div>💎 마정석: <strong style="color:#67e8f9;">${p.consumables.magicStone || 0}개</strong> · ✨ 보호 주문서: <strong style="color:#c084fc;">${p.consumables.protectScroll || 0}장</strong></div>
          <div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);font-size:0.73rem;color:#bae6fd;line-height:1.45;">
            ⚔️ <strong>필드 사냥 전용 희귀 드롭 (상점 판매 불가 · 유저 거래소 거래 가능):</strong><br>
            • 💎 마정석: <strong>T3 이상</strong> (5% / 10% / 15%) · 📜 무기/갑옷 마법서: <strong>T5 이상</strong> (5% / 10% / 15%) · ✨ 보호 주문서: <strong>T8 이상</strong> (0.5% / 1% / 1.5%)
          </div>
          <label style="display:flex;align-items:center;gap:6px;margin-top:8px;font-size:0.78rem;cursor:pointer;">
            <input type="checkbox" id="useProtectChk" ${(state.useProtectPref ?? true) ? "checked" : ""} /> 실패 시 <strong>장비 파괴(증발)</strong> 방지 — <strong>강화는 +0으로 초기화</strong> (보호서 1장 소모 · 안전 구간 미소모)
          </label>
          <div style="font-size:0.72rem;color:#fca5a5;margin-top:4px;">⚠️ 안전 인챈트: <strong>무기 +5 / 갑옷 +3</strong>까지 100% 성공 · 초과 시 실패하면 장비 영구 파괴 (보호서 사용 시 장비 유지 · +0 초기화)</div>
        </div>
        <div id="enchantResultMsg" class="enchant-msg"></div>
        ${p.inventory.map((item) => {
          const meta = ITEM_CATALOG[item.itemId];
          const isW = meta?.slot === "weapon";
          const info = getEnchantInfo(item.enchant || 0, meta?.slot || "weapon");
          const riskTag = info.max ? "" : info.safe ? '<span style="color:#6ee7b7;">[안전 100%]</span>' : '<span style="color:#fb7185;">[실패시 파괴]</span>';
          return `
            <div class="gear-row">
              <div>
                <strong>${meta.icon} ${meta.name} <span style="color:#fde047;">+${item.enchant || 0}</span></strong> ${riskTag}<br>
                <small>${info.max ? "MAX 강화 달성!" : `성공률 ${Math.round(info.rate * 100)}% · ${isW ? "📜무기서" : "🛡️갑옷서"}${info.stoneCost} + ${info.gpCost} 골드`}</small>
              </div>
              <button class="m-mini" data-ench="${item.uid}" ${info.max ? "disabled" : ""}>${info.max ? "MAX" : "강화"}</button>
            </div>
          `;
        }).join("")}
      `;

      // v0.173: 보호 주문서 체크 상태를 기억 (예전에는 강화할 때마다 화면이 다시 그려지며 체크가 풀려서
      //         두 번째 강화부터 보호 없이 진행 → 보호서가 있어도 장비가 증발하던 문제)
      const protectChk = $("useProtectChk");
      if (protectChk) protectChk.onchange = () => { state.useProtectPref = protectChk.checked; };

      body.querySelectorAll("[data-ench]").forEach((btn) => {
        btn.onclick = () => {
          const useProtect = Boolean($("useProtectChk")?.checked);
          const it = p.inventory.find((x) => x.uid === btn.dataset.ench);
          const itMeta = it ? ITEM_CATALOG[it.itemId] : null;
          const risk = it ? getEnchantInfo(it.enchant || 0, itMeta?.slot || "weapon") : null;
          const haveProtect = p.consumables?.protectScroll || 0;
          if (risk && !risk.safe && !risk.max) {
            if (useProtect && haveProtect < 1) {
              showBanner("✨ 보호 주문서가 없습니다! 실패하면 장비가 증발합니다. 보호서를 구하거나 체크를 해제한 뒤 진행하세요.", 5000);
              return;
            }
            if (!useProtect && !confirm(`⚠️ 보호 주문서 사용이 꺼져 있습니다!\n\n[${itMeta?.name || "장비"} +${it.enchant || 0}] 강화에 실패하면 장비가 영구히 증발합니다. (성공률 ${Math.round(risk.rate * 100)}%)\n\n보호 없이 그대로 강화할까요?`)) {
              return;
            }
          }
          const res = attemptEnchant(p, btn.dataset.ench, state.gpBalance, useProtect);
          if (!res.ok) {
            showBanner(res.error);
            return;
          }
          state.gpBalance -= res.gpSpent;
          queueGpDelta(-res.gpSpent, "myworld_enchant", "장비 인챈트");
          trackMissionProgress("enchant", 1);
          SFX[res.success ? "enchantOk" : "enchantNo"]();
          if (res.success) {
            launchEnchantFireworks(`🎆 +${res.newLevel} 인챈트 대성공!! 🎆`);
          }
          renderRpgModalBody();
          const msgEl = $("enchantResultMsg");
          if (msgEl) {
            msgEl.textContent = res.msg;
            msgEl.style.color = res.success ? "#6ee7b7" : "#fca5a5";
          }
          updateHUD();
          saveLocal();
        };
      });
    } else if (state.activeRpgTab === "flag") {
      const presets = ["🚩", "🦁", "🐉", "🦅", "⚔️", "👑"];
      body.innerHTML = `
        <div class="info-box">
          <strong>🚩 내 영지 성 깃발 커스터마이징</strong><br>
          원하는 깃발 아이콘을 선택하거나, 내 이미지를 직접 업로드해 점령한 모든 성에 꽂을 수 있습니다.
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
          ${presets.map((ic) => `<button class="m-mini ${!p.flagImage && p.flagPreset === ic ? "eq" : ""}" data-flag-preset="${ic}" style="font-size:1rem;padding:6px 12px;">${ic}</button>`).join("")}
        </div>
        <div class="gear-row">
          <div><strong>🖼️ 내 이미지로 깃발 교체</strong><br><small>권장 64~512px PNG/JPG (32px 미만 불가 · 초과 시 자동 축소)</small></div>
          <label class="m-mini" style="cursor:pointer;">업로드<input type="file" id="flagFileInput" accept="image/*" style="display:none;" /></label>
        </div>
        <div id="flagStatusMsg" class="enchant-msg"></div>
        <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:12px 0;" />
        <div class="info-box">
          <strong>🎭 캐릭터 직업 &amp; 성별 변경</strong><br>
          <small>발키리 · 기사 · 사제 · 음유시인 · 레인저 · 아크메이지 및 ♀/♂ 성별을 즉시 교체할 수 있습니다.</small>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button class="m-mini ${p.gender !== "male" ? "eq" : ""}" data-chg-gender="female" style="flex:1;">♀ 여성</button>
          <button class="m-mini ${p.gender === "male" ? "eq" : ""}" data-chg-gender="male" style="flex:1;">♂ 남성</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;">
          ${Object.values(VALKYRIE_CLASSES).map((c) => `<button class="m-mini ${p.charClass === c.id ? "eq" : ""}" data-chg-cls="${c.id}">${c.icon} ${c.name}</button>`).join("")}
        </div>
        <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:14px 0;" />
        <div class="info-box" style="border-color:rgba(239,68,68,0.55);background:rgba(127,29,29,0.2);">
          <strong style="color:#fca5a5;">🗑️ 캐릭터 삭제 &amp; 보유 영지 전체 초기화</strong><br>
          <small style="color:#fecaca;">캐릭터·골드·장비·길드 및 <strong>보유한 모든 영지·시설물이 서버 DB에서 초기화(AI T1 복원)</strong>되며, 즉시 새 캐릭터를 다시 생성할 수 있습니다.</small>
        </div>
        <button class="m-btn" id="deleteMyCharBtn" type="button" style="background:rgba(220,38,38,0.28);border:1px solid #ef4444;color:#fecaca;font-weight:900;">🗑️ 캐릭터 삭제 후 새로 만들기 (영지 전체 초기화)</button>
      `;

      body.querySelectorAll("[data-flag-preset]").forEach((btn) => {
        btn.onclick = async () => {
          p.flagPreset = btn.dataset.flagPreset;
          p.flagImage = null;
          Object.values(state.territories).filter((t) => t.ownerId === state.userId).forEach((t) => {
            t.flagPreset = p.flagPreset; t.flagImage = null;
            renderTerritoryTile(t.tileKey);
          });
          saveLocal();
          renderRpgModalBody();
          showBanner(`${p.flagPreset} 영주 깃발이 모든 내 성에 교체되었습니다!`);
          if (state.authenticated && supabase) {
            try { await supabase.rpc("myworld_update_flag", { p_flag_preset: p.flagPreset, p_flag_image: null }); } catch (_) {}
            syncProfileToSupabase(); // 다른 유저는 영주 프로필의 깃발을 우선 표시하므로 즉시 저장
          }
        };
      });

      $("flagFileInput").onchange = (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const statusEl = $("flagStatusMsg");
        const setFlagMsg = (txt, color) => {
          if (statusEl) { statusEl.textContent = txt; statusEl.style.color = color; }
        };

        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = async () => {
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            if (w < 32 || h < 32) {
              const msg = `⚠️ 이미지 사이즈가 너무 작습니다 (${w}×${h}px). 최소 32×32px 이상 이미지를 선택해 주세요!`;
              setFlagMsg(msg, "#fca5a5");
              notifyError(msg);
              return;
            }
            const isLarge = w > 1024 || h > 1024 || file.size > 2 * 1024 * 1024;
            const cv = document.createElement("canvas");
            cv.width = 64; cv.height = 64;
            const ctx = cv.getContext("2d");
            ctx.drawImage(img, 0, 0, 64, 64);
            p.flagImage = cv.toDataURL("image/png", 0.85);
            Object.values(state.territories).filter((t) => t.ownerId === state.userId).forEach((t) => {
              t.flagImage = p.flagImage;
              renderTerritoryTile(t.tileKey);
            });
            saveLocal();
            SFX.flag();
            const okMsg = isLarge
              ? `📐 이미지 사이즈가 큽니다 (${w}×${h}px) → 64×64px로 자동 축소 최적화하여 적용 완료했습니다!`
              : `✅ 이미지 사이즈 적정 (${w}×${h}px) — 커스텀 깃발 이미지 적용이 완료되었습니다!`;
            setFlagMsg(okMsg, "#6ee7b7");
            showBanner(okMsg, 5500);
            if (state.authenticated && supabase) {
              try { await supabase.rpc("myworld_update_flag", { p_flag_preset: p.flagPreset || "🚩", p_flag_image: p.flagImage }); } catch (_) {}
              syncProfileToSupabase();
            }
          };
          img.onerror = () => {
            const msg = "⚠️ 올바른 이미지 파일이 아닙니다. PNG/JPG 파일을 선택해 주세요.";
            setFlagMsg(msg, "#fca5a5");
            notifyError(msg);
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      };

      body.querySelectorAll("[data-chg-gender]").forEach((btn) => {
        btn.onclick = () => {
          p.gender = btn.dataset.chgGender;
          lastPlayerVisualMode = null;
          updatePlayerMarkerInPlace();
          SFX.flag();
          renderRpgModalBody(); updateHUD(); saveLocal(); syncProfileToSupabase();
          showBanner(`🎭 성별이 ${p.gender === "male" ? "♂ 남성" : "♀ 여성"}으로 변경되었습니다!`);
        };
      });
      body.querySelectorAll("[data-chg-cls]").forEach((btn) => {
        btn.onclick = () => {
          p.charClass = btn.dataset.chgCls;
          lastPlayerVisualMode = null;
          updatePlayerMarkerInPlace();
          SFX.flag();
          const c = VALKYRIE_CLASSES[p.charClass];
          renderRpgModalBody(); updateHUD(); saveLocal(); syncProfileToSupabase();
          showBanner(`🎭 직업이 [${c?.icon || ""} ${c?.name || p.charClass}]으로 변경되었습니다!`);
        };
      });

      $("deleteMyCharBtn").onclick = async () => {
        const myTerrCnt = Object.values(state.territories).filter((t) => t.ownerId === state.userId).length;
        if (!confirm(
          `⚠️ 정말로 캐릭터 [${p.charName || "영주"}]을(를) 삭제하시겠습니까?\n\n` +
          `• 보유 중인 영지 ${myTerrCnt}개와 모든 시설물이 AI T1 영지로 초기화됩니다.\n` +
          `• 골드·장비·소모품·길드 소속이 모두 초기화되며 복구할 수 없습니다.`
        )) return;
        const typed = prompt("삭제를 최종 확정하려면 아래에 '삭제'라고 입력해 주세요:");
        if (String(typed || "").trim() !== "삭제") {
          showBanner("캐릭터 삭제가 취소되었습니다.", 3000);
          return;
        }
        // 🔒 백그라운드 presence/프로필 자동 저장이 삭제된 캐릭터 이름을 되살리지 못하도록 먼저 차단!
        const prevPlayer = state.player;
        dupSessionBlocked = true;
        state.player = null;
        await new Promise((r) => setTimeout(r, 200));

        let resetTerrCount = myTerrCnt;
        if (state.authenticated && supabase) {
          const { data, error } = await supabase.rpc("myworld_reset_my_character");
          if (error || !data?.ok) {
            state.player = prevPlayer;
            dupSessionBlocked = false;
            return notifyError(data?.error || error?.message || "서버 캐릭터 삭제 실패 — 잠시 후 다시 시도해 주세요.");
          }
          resetTerrCount = Number(data.reset_territories ?? myTerrCnt);
        }
        state.territories = {};
        state.structures = [];
        try {
          localStorage.removeItem(SAVE_KEY);
          localStorage.removeItem(GP_JOURNAL_KEY);
          localStorage.removeItem("onetoria_myworld_terrain_cache_v1");
        } catch (_) {}
        alert(`✅ 캐릭터 및 보유 영지(${resetTerrCount}개)가 모두 초기화되었습니다.\n확인 버튼을 누르면 새 캐릭터 생성 화면으로 이동합니다.`);
        location.reload();
      };
    }
  }

  async function adminClaimTileAt(lat, lng) {
    if (!state.isAdmin) return;
    const t = latLngToTile(lat, lng, TILE_ZOOM);
    const b = tileToBounds(t.x, t.y, TILE_ZOOM);
    const clickIsDry = map3dCtrl?.isPointOnWater?.(lat, lng) !== true;
    const centerIsWater = map3dCtrl?.isPointOnWater?.(b.centerLat, b.centerLng) === true;
    if (!state.territories[t.key]) {
      const cachedT = getCachedOrDefaultTerrain(b.key);
      state.territories[t.key] = createTerritoryData(b, {
        ownerId: null,
        ownerName: "AI T1 수비군",
        terrainType: (cachedT === "SEA" && clickIsDry) ? "COASTAL" : cachedT,
        tier: 1
      });
    }
    const terr = state.territories[t.key];
    if (clickIsDry) {
      if (terr.terrainType === "SEA") terr.terrainType = "COASTAL";
      terr.isOceanNewContinent = true;
      if (centerIsWater || map3dCtrl?.isPointOnWater?.(terr.castleLat ?? b.centerLat, terr.castleLng ?? b.centerLng) === true) {
        terr.castleLat = lat;
        terr.castleLng = lng;
      }
    }
    // 관리자 영지 생성 시 신규 유저 배려를 위해 항상 기본 T1으로 생성! (추후 영지 관리에서 T1~T12 수정 가능)
    terr.tier = 1;
    state.pos.lat = terr.castleLat ?? terr.bounds.centerLat;
    state.pos.lng = terr.castleLng ?? terr.bounds.centerLng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    map.setView([state.pos.lat, state.pos.lng], Math.max(map.getZoom(), 15));
    ensurePlayerMarker();
    playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
    if (terr.ownerId !== state.userId) {
      await completeConquest(t.key);
    }
    terr.tier = 1;
    // 기존 고티어 몬스터 정리 후 T1 몬스터로 갱신
    state.monsters = state.monsters.filter((m) => {
      if (m.tileKey !== t.key) return true;
      const mk = monsterMarkers.get(m.id);
      if (mk) map.removeLayer(mk);
      monsterMarkers.delete(m.id);
      return false;
    });
    ensureTileMonsters(t.key);
    renderTerritoryTile(t.key);
    ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
    updateBannerDefault();
    saveLocal();
    if (state.authenticated && supabase) {
      try { await supabase.rpc("myworld_admin_update_territory_tier", { p_tile_key: t.key, p_tier: 1 }); } catch (_) {}
    }
    showBanner(`👑 [ADMIN] 세계 좌표 (${lat.toFixed(4)}, ${lng.toFixed(4)})에 T1 영지 [${t.key}]를 생성했습니다! (영지 관리에서 티어 수정·삭제 가능)`, 5000, "ok");
  }

  function openTerritoryModal(tileKey) {
    const curKey = tileKey || latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    state.selectedTileKey = curKey;
    let terr = state.territories[curKey];
    if (!terr && !myIslandApi?.isNearAnyIsland?.(state.pos.lat, state.pos.lng) && (state.isAdmin || (!oceanVoyageApi?.isSailing?.() && map3dCtrl?.isPointOnWater?.(state.pos.lat, state.pos.lng) !== true))) {
      const p = parseTileKey(curKey);
      const b = tileToBounds(p.x, p.y, TILE_ZOOM);
      const cachedT = getCachedOrDefaultTerrain(b.key);
      const playerDry = map3dCtrl?.isPointOnWater?.(state.pos.lat, state.pos.lng) !== true;
      const ownedCnt = Object.values(state.territories).filter((t) => t && t.ownerId === state.userId).length;
      const newTier = state.isAdmin ? 1 : Math.min(13, Math.max(1, ownedCnt + 1));
      terr = createTerritoryData(b, {
        ownerId: null,
        ownerName: state.isAdmin ? "미개척 지역" : `신대륙 AI T${newTier} 수비군`,
        terrainType: (cachedT === "SEA" && playerDry) ? "COASTAL" : cachedT,
        tier: newTier,
        cityName: playerDry ? `신대륙 해안 (${p.x % 100}-${p.y % 100})` : undefined
      });
      if (playerDry) {
        terr.isOceanNewContinent = true;
        if (map3dCtrl?.isPointOnWater?.(b.centerLat, b.centerLng) === true) {
          terr.castleLat = state.pos.lat;
          terr.castleLng = state.pos.lng;
        }
      }
      state.territories[curKey] = terr;
      try { seedAiCastleDefenses(state, terr, [], 0); } catch (_) {}
      try { renderTerritoryTile(curKey); } catch (_) {}
    }
    if (!terr) return;

    const isMine = terr.ownerId === state.userId;
    const tMeta = TERRAIN_META[terr.terrainType || "LAND"];
    const lenM = Math.round(terr.bounds.lengthM);

    const counts = { TREE: 0, MINE: 0, HARBOR: 0, CATHEDRAL: 0, STREETLIGHT: 0, NIGHTCLUB: 0, CORN_FARM: 0, WINDMILL: 0, OIL_RIG: 0, ARCHER: 0, CANNON: 0, GUARD: 0, GUARD_AXE: 0, GUARD_PALADIN: 0, MOBILE_CANNON: 0, CATAPULT: 0 };
    state.structures.filter((s) => s.tileKey === curKey).forEach((s) => {
      if (counts[s.type] !== undefined) counts[s.type]++;
    });

    const guardTotal = counts.GUARD + counts.GUARD_AXE + counts.GUARD_PALADIN;
    const towerTotal = counts.ARCHER + counts.CANNON;
    const cityDisplay = terr.cityName ? ` · 🏙️ ${terr.cityName}` : "";
    $("terrModalTitle").textContent = `${terr.isCapital ? "👑 본진(수도)" : "🏰 영지 관리"}${cityDisplay} [${curKey}]`;
    $("terrModalInfo").innerHTML = `
      <div>소유 영주: <strong style="color:${isMine ? "#fde047" : "#fb7185"};">${terr.ownerName}</strong> · 타일 크기: <strong>${(lenM / 1000).toFixed(2)} km × ${(lenM / 1000).toFixed(2)} km</strong> (${lenM}m)</div>
      <div>지형 구분: <strong>${tMeta.icon} ${tMeta.label}</strong> — <small>${tMeta.desc}</small></div>
      <div style="margin-top:4px;">시설 현황: 🌳돈나무 <strong>${counts.TREE}/50</strong> · ⛏️금광 <strong>${counts.MINE}/4</strong> · ⚓항구 <strong>${counts.HARBOR}/2</strong> · 🏮가로등 <strong>${counts.STREETLIGHT}/30</strong> · 🗼타워 <strong>${towerTotal}/${MAX_TOWERS_PER_TILE}</strong>(🏹${counts.ARCHER}·💣${counts.CANNON}) · 🛡️${guardTotal} · 💥${counts.MOBILE_CANNON} · 🪨${counts.CATAPULT}</div>
      ${isMine ? `
        <div style="display:flex;gap:6px;margin-top:8px;align-items:center;">
          <input type="text" id="cityNameInput" class="input-box" maxlength="18" value="${(terr.cityName || "").replace(/"/g, "&quot;")}" placeholder="이 영지의 도시 이름 입력 (예: 아발론, 서울성)" style="margin-bottom:0;flex:1;min-height:40px;padding:6px 10px;" />
          <button class="m-mini" id="saveCityNameBtn" type="button" style="min-height:40px;padding:0 12px;">🏙️ 저장</button>
        </div>
        <button class="m-btn gold" id="lordWarpToOwnCastleBtn" type="button" style="margin-top:8px;">⚡ 내 성으로 즉시 워프 이동</button>
        ${terr.isCapital ? `
          <button class="m-btn" id="openCastleWarehouseBtn" type="button" style="margin-top:6px;background:linear-gradient(135deg,#0284c7,#1d4ed8);border-color:#38bdf8;color:#f0f9ff;">
            🏦 수도 캐슬 창고 열기 (${getWarehouseUsedSlots(ensureCastleWarehouse(state.player))} / ${getWarehouseCapacity(terr.castleLevel || 1)}칸 · Lv.${terr.castleLevel || 1})
          </button>
        ` : ""}
      ` : ""}
      ${state.isAdmin ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;padding-top:8px;border-top:1px dashed rgba(250,204,21,0.35);align-items:center;">
          <span style="font-size:11px;font-weight:800;color:#fde047;">👑 ADMIN</span>
          <select id="adminTierSelect" style="min-height:34px;padding:4px 8px;border-radius:8px;background:#0f172a;color:#fef08a;border:1px solid rgba(250,204,21,0.55);font-weight:800;font-size:12px;">
            ${Array.from({ length: 12 }, (_, idx) => {
              const lv = idx + 1;
              return `<option value="${lv}" ${(terr.tier || 1) === lv ? "selected" : ""}>T${lv} 등급</option>`;
            }).join("")}
          </select>
          <button class="m-mini" id="adminSetTierBtn" type="button" style="min-height:34px;">⚙️ 티어 변경</button>
          <button class="m-mini" id="adminResetToAiBtn" type="button" style="min-height:34px;background:rgba(16,185,129,0.22);border-color:#10b981;color:#6ee7b7;">♻️ AI T1 복원</button>
          <button class="m-mini" id="adminDeleteTerrBtn" type="button" style="min-height:34px;background:rgba(239,68,68,0.22);border-color:#ef4444;color:#fca5a5;">🗑️ 완전 삭제</button>
        </div>
        <div style="margin-top:8px;padding:8px;border-radius:10px;background:rgba(15,23,42,0.75);border:1px solid rgba(250,204,21,0.35);">
          <div style="font-size:11px;font-weight:800;color:#fde047;margin-bottom:6px;">👑 [ADMIN] 특정 유저에게 이 영지 영주(수도) 부여</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px;">
            <input type="text" id="adminLordSearchInput" class="input-box" placeholder="유저 닉네임·이메일 검색" style="margin:0;flex:1;min-width:120px;min-height:32px;padding:4px 8px;font-size:11.5px;" />
            <button class="m-mini" id="adminLordSearchBtn" type="button" style="min-height:32px;padding:0 10px;">🔍 검색</button>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
            <select id="adminLordSelect" style="flex:1;min-width:150px;min-height:34px;padding:4px 8px;border-radius:8px;background:#0f172a;color:#e2e8f0;border:1px solid rgba(148,163,184,0.45);font-size:11.5px;">
              <option value="">유저 목록 불러오는 중...</option>
            </select>
            <input type="text" id="adminLordCityInput" class="input-box" maxlength="18" value="${(terr.cityName || "").replace(/"/g, "&quot;")}" placeholder="수도명(선택)" style="margin:0;width:110px;min-height:34px;padding:4px 8px;font-size:11.5px;" />
            <button class="m-mini" id="adminAssignCapitalBtn" type="button" style="min-height:34px;background:rgba(250,204,21,0.25);border-color:#facc15;color:#fef08a;font-weight:800;">👑 수도 부여</button>
          </div>
          ${terr.ownerId ? `
            <div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(148,163,184,0.25);display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
              <span style="font-size:11px;font-weight:800;color:#7dd3fc;">🏗️ 수도 시설 개설 / 이동:</span>
              <button class="m-mini admin-open-fac-btn" data-fac="STADIUM" type="button" style="min-height:32px;border-color:#38bdf8;color:#bae6fd;">🏟️ 경기장</button>
              <button class="m-mini admin-open-fac-btn" data-fac="NIGHTCLUB" type="button" style="min-height:32px;border-color:#e879f9;color:#f5d0fe;">🪩 나이트클럽</button>
              <button class="m-mini admin-open-fac-btn" data-fac="CATHEDRAL" type="button" style="min-height:32px;border-color:#facc15;color:#fef08a;">⛪ 성당</button>
            </div>
            <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
              <span style="font-size:11px;font-weight:800;color:#6ee7b7;">📍 내 위치로 이동:</span>
              <button class="m-mini admin-open-fac-btn" data-fac="STADIUM" data-here="1" type="button" style="min-height:30px;background:rgba(16,185,129,0.18);border-color:#10b981;color:#a7f3d0;">📍 경기장 여기로</button>
              <button class="m-mini admin-open-fac-btn" data-fac="NIGHTCLUB" data-here="1" type="button" style="min-height:30px;background:rgba(16,185,129,0.18);border-color:#10b981;color:#a7f3d0;">📍 클럽 여기로</button>
              <button class="m-mini admin-open-fac-btn" data-fac="CATHEDRAL" data-here="1" type="button" style="min-height:30px;background:rgba(16,185,129,0.18);border-color:#10b981;color:#a7f3d0;">📍 성당 여기로</button>
            </div>
            <div style="margin-top:6px;padding-top:6px;border-top:1px dashed rgba(239,68,68,0.25);display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
              <span style="font-size:11px;font-weight:800;color:#fca5a5;">🗑️ 유저 시설 삭제:</span>
              <button class="m-mini admin-del-fac-btn" data-fac="STADIUM" type="button" style="min-height:30px;background:rgba(239,68,68,0.16);border-color:#ef4444;color:#fca5a5;">🏟️ 경기장 삭제</button>
              <button class="m-mini admin-del-fac-btn" data-fac="NIGHTCLUB" type="button" style="min-height:30px;background:rgba(239,68,68,0.16);border-color:#ef4444;color:#fca5a5;">🪩 클럽 삭제</button>
              <button class="m-mini admin-del-fac-btn" data-fac="CATHEDRAL" type="button" style="min-height:30px;background:rgba(239,68,68,0.16);border-color:#ef4444;color:#fca5a5;">⛪ 성당 삭제</button>
              <button class="m-mini admin-del-fac-btn" data-fac="ALL_STRUCTURES" type="button" style="min-height:30px;background:rgba(185,28,28,0.3);border-color:#ef4444;color:#fecaca;">💥 영지 시설 전체 삭제</button>
            </div>
          ` : ""}
        </div>
      ` : ""}
    `;
    const lordWarpBtn = $("lordWarpToOwnCastleBtn");
    if (lordWarpBtn && isMine) {
      lordWarpBtn.onclick = () => {
        if (dupSessionBlocked || state.isDead || (state.player && state.player.hp <= 0)) {
          return notifyError("사망 상태에서는 워프할 수 없습니다. 먼저 부활하세요!");
        }
        const cLat = terr.castleLat ?? terr.bounds?.centerLat;
        const cLng = terr.castleLng ?? terr.bounds?.centerLng;
        if (!Number.isFinite(cLat) || !Number.isFinite(cLng)) return;
        const dstLat = cLat - 0.00018;
        const dstLng = cLng;
        try { oceanVoyageApi?.anchorShipBeforeWarp?.(false); } catch (_) {}
        state.pos.lat = dstLat;
        state.pos.lng = dstLng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        state.pendingTarget = null;
        dismountInNightclubIfNeeded(false);
        ensurePlayerMarker();
        playerMarker.setLatLng([dstLat, dstLng]);
        ensureSurroundingTerritories(dstLat, dstLng);
        map.setView([dstLat, dstLng], Math.max(map.getZoom(), 16), { animate: true });
        $("terrModal").classList.remove("open");
        updateBannerDefault();
        syncLiveMultiplayerPresence(true);
        SFX.conquer();
        spawnBurst(dstLat, dstLng, "#facc15", 105);
        showBanner(`⚡ [내 성 워프] ${terr.cityName || (terr.isCapital ? "본진(수도)" : curKey)} 앞으로 즉시 이동했습니다!`, 4200, "ok");
        saveLocal();
      };
    }
    const openWhBtn = $("openCastleWarehouseBtn");
    if (openWhBtn && isMine && terr.isCapital) {
      openWhBtn.onclick = () => {
        $("terrModal").classList.remove("open");
        castleWarehouseApi?.open?.();
      };
    }

    const adminSetTierBtn = $("adminSetTierBtn");
    if (adminSetTierBtn && state.isAdmin) {
      adminSetTierBtn.onclick = async () => {
        const nextTier = Math.max(1, Math.min(13, Number($("adminTierSelect")?.value || 1)));
        terr.tier = nextTier;
        terr.adminCustomTier = true;
        if (terr.ownerId === null) {
          terr.ownerName = `AI T${nextTier} 수비군`;
          const hpByTier = [24000, 190000, 280000, 390000, 520000, 680000, 880000, 1120000, 1420000, 1780000, 2200000, 2800000];
          terr.castleMaxHp = hpByTier[nextTier - 1] || 24000;
          terr.castleHp = terr.castleMaxHp;
          state.structures = state.structures.filter((s) => !(s.tileKey === curKey && s.isAiDefense));
          seedAiCastleDefenses(state, terr, [], 0);
        }
        // 해당 영지 몬스터를 새 티어에 맞게 즉시 리스폰
        state.monsters = state.monsters.filter((m) => {
          if (m.tileKey !== curKey) return true;
          const mk = monsterMarkers.get(m.id);
          if (mk) map.removeLayer(mk);
          monsterMarkers.delete(m.id);
          return false;
        });
        ensureTileMonsters(curKey);
        renderTerritoryTile(curKey);
        renderAllStructures();
        updateBannerDefault();
        saveLocal();
        if (state.authenticated && supabase) {
          try { await supabase.rpc("myworld_admin_update_territory_tier", { p_tile_key: curKey, p_tier: nextTier }); } catch (_) {}
        }
        SFX.enchantOk();
        showBanner(`👑 [ADMIN] 영지 [${curKey}] 티어를 T${nextTier}로 변경했습니다!`, 4000, "ok");
        openTerritoryModal(curKey);
      };
    }
    const clearTileLocalEntities = (tk) => {
      state.structures = state.structures.filter((s) => {
        if (s.tileKey !== tk) return true;
        const ent = structMarkers.get(s.id);
        if (ent) {
          map.removeLayer(ent.marker);
          if (ent.extraMarker) map.removeLayer(ent.extraMarker);
          structMarkers.delete(s.id);
        }
        return false;
      });
      state.monsters = state.monsters.filter((m) => {
        if (m.tileKey !== tk) return true;
        const mk = monsterMarkers.get(m.id);
        if (mk) map.removeLayer(mk);
        monsterMarkers.delete(m.id);
        return false;
      });
      const layer = tileLayers.get(tk);
      if (layer) {
        map.removeLayer(layer.rect);
        if (layer.castleMarker) map.removeLayer(layer.castleMarker);
        tileLayers.delete(tk);
      }
    };

    const adminResetToAiBtn = $("adminResetToAiBtn");
    if (adminResetToAiBtn && state.isAdmin) {
      adminResetToAiBtn.onclick = async () => {
        if (!confirm(`♻️ [ADMIN] 영지 [${curKey}]의 소유권·시설을 비우고 깨끗한 T1 AI 영지로 복원할까요?`)) return;
        if (state.authenticated && supabase) {
          try { await supabase.rpc("myworld_admin_reset_territory", { p_tile_key: curKey }); } catch (_) {}
        }
        const oldBounds = terr.bounds || tileToBounds(terr.x, terr.y, terr.z || TILE_ZOOM);
        const oldTerrain = terr.terrainType || getCachedOrDefaultTerrain(curKey);
        clearTileLocalEntities(curKey);
        const freshAi = createTerritoryData(oldBounds, {
          ownerId: null,
          ownerName: "AI T1 수비군",
          terrainType: oldTerrain,
          tier: 1,
          ownedCount: 0
        });
        state.territories[curKey] = freshAi;
        seedAiCastleDefenses(state, freshAi, [], 0);
        renderTerritoryTile(curKey);
        renderAllStructures();
        ensureTileMonsters(curKey);
        $("terrModal").classList.remove("open");
        updateHUD();
        updateBannerDefault();
        saveLocal();
        SFX.enchantOk();
        showBanner(`♻️ [ADMIN] 영지 [${curKey}]를 깨끗한 T1 AI 영지로 복원했습니다!`, 4500, "ok");
      };
    }

    const adminDeleteTerrBtn = $("adminDeleteTerrBtn");
    if (adminDeleteTerrBtn && state.isAdmin) {
      adminDeleteTerrBtn.onclick = async () => {
        if (!confirm(`🗑️ [ADMIN] 영지 [${curKey}]를 지도와 서버에서 완전히 삭제하고 바다(SEA)로 영구 차단할까요?\n(바다 위 실수 영지 제거용 · 육지에서 실수로 삭제했다면 '지도 중앙 T1 AI 영지 복원'으로 되살릴 수 있습니다)`)) return;
        if (state.authenticated && supabase) {
          try { await supabase.rpc("myworld_admin_delete_territory", { p_tile_key: curKey }); } catch (_) {}
        }
        setTileTerrainOverride(curKey, "SEA");
        purgeSeaAiTerritory(curKey);
        clearTileLocalEntities(curKey);
        delete state.territories[curKey];
        renderEmpireBorder();
        $("terrModal").classList.remove("open");
        updateHUD();
        updateBannerDefault();
        saveLocal();
        SFX.click();
        showBanner(`🗑️ [ADMIN] 영지 [${curKey}]를 완전 삭제하고 바다(SEA)로 영구 차단했습니다! (재생성 방지 완료)`, 5000, "ok");
      };
    }
    if (state.isAdmin && state.authenticated && supabase) {
      const lordSel = $("adminLordSelect");
      const lordSearchIn = $("adminLordSearchInput");
      const lordSearchBtn = $("adminLordSearchBtn");
      const assignCapBtn = $("adminAssignCapitalBtn");

      const loadLordOptions = async (q = "") => {
        if (!lordSel) return;
        lordSel.innerHTML = `<option value="">불러오는 중...</option>`;
        try {
          const { data, error } = await supabase.rpc("myworld_admin_list_lords", { p_search: q, p_limit: 80 });
          if (error || !data?.ok) {
            lordSel.innerHTML = `<option value="">목록 로드 실패</option>`;
            return;
          }
          const lords = data.lords || [];
          if (!lords.length) {
            lordSel.innerHTML = `<option value="">검색 결과 없음</option>`;
            return;
          }
          lordSel.innerHTML = lords.map((u) => {
            const label = `${u.display_name || "Player"} (${u.email || "-"})${u.capital_tile_key ? ` · 수도:${u.capital_tile_key}` : ""}`;
            const sel = terr.ownerId && u.user_id === terr.ownerId ? "selected" : "";
            return `<option value="${u.user_id}" ${sel}>${label.replace(/</g, "&lt;")}</option>`;
          }).join("");
        } catch (_) {
          lordSel.innerHTML = `<option value="">오류</option>`;
        }
      };

      loadLordOptions("");
      if (lordSearchBtn) lordSearchBtn.onclick = () => loadLordOptions(lordSearchIn?.value?.trim() || "");
      if (lordSearchIn) {
        lordSearchIn.onkeydown = (e) => {
          if (e.key === "Enter") { e.preventDefault(); loadLordOptions(lordSearchIn.value.trim()); }
        };
      }
      if (assignCapBtn) {
        assignCapBtn.onclick = async () => {
          const targetUid = lordSel?.value || "";
          if (!targetUid) return notifyError("수도를 부여할 유저를 선택하세요.");
          const targetTxt = lordSel.options[lordSel.selectedIndex]?.textContent || targetUid;
          if (!confirm(`👑 [ADMIN] [${targetTxt}] 유저에게 영지 [${curKey}]의 영주(수도) 자격을 부여할까요?`)) return;
          assignCapBtn.disabled = true;
          const { data: r, error: e } = await supabase.rpc("myworld_admin_assign_capital", {
            p_target_user_id: targetUid,
            p_tile_key: curKey,
            p_city_name: ($("adminLordCityInput")?.value || "").trim() || null,
            p_terrain_type: terr.terrainType || "LAND"
          });
          assignCapBtn.disabled = false;
          if (e || !r?.ok) return notifyError(`수도 부여 실패: ${e?.message || r?.error || "오류"}`);
          Object.values(state.territories).forEach((t) => {
            if (t.ownerId === targetUid && t.tileKey !== curKey) t.isCapital = false;
          });
          terr.ownerId = r.owner_id;
          terr.ownerName = r.owner_name;
          terr.isCapital = true;
          terr.cityName = ($("adminLordCityInput")?.value || "").trim() || terr.cityName || `${r.owner_name} 수도`;
          terr.castleMaxHp = Math.max(120000, terr.castleMaxHp || 120000);
          terr.castleHp = terr.castleMaxHp;
          renderTerritoryTile(curKey);
          updateHUD();
          updateBannerDefault();
          saveLocal();
          SFX.conquer();
          showBanner(`👑 [ADMIN] [${r.owner_name}]님에게 영지 [${curKey}] 수도 영주 자격을 부여했습니다!`, 5000, "ok");
          openTerritoryModal(curKey);
        };
      }

      document.querySelectorAll(".admin-open-fac-btn").forEach((btn) => {
        btn.onclick = async () => {
          const fac = btn.dataset.fac;
          const useHere = btn.dataset.here === "1";
          const facLbl = fac === "STADIUM" ? "🏟️ 경기장" : fac === "NIGHTCLUB" ? "🪩 나이트클럽" : "⛪ 성당";
          if (!terr.ownerId) return notifyError("먼저 이 영지에 영주를 부여해 주세요.");
          const verb = useHere ? "현재 내 위치로 이동(또는 개설)" : "즉시 개설";
          if (!confirm(`🏗️ [ADMIN] [${terr.ownerName || curKey}] 영지의 ${facLbl}을(를) ${verb}할까요?`)) return;
          btn.disabled = true;
          const payload = {
            p_target_user_id: terr.ownerId,
            p_facility_type: fac,
            p_tile_key: curKey
          };
          if (useHere && Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng)) {
            payload.p_lat = state.pos.lat;
            payload.p_lng = state.pos.lng;
          }
          const { data: r, error: e } = await supabase.rpc("myworld_admin_open_capital_facility", payload);
          btn.disabled = false;
          if (e || !r?.ok) return notifyError(`${facLbl} 처리 실패: ${e?.message || r?.error || "오류"}`);
          if (useHere && (fac === "NIGHTCLUB" || fac === "CATHEDRAL")) {
            state.structures.forEach((s) => {
              if (s.tileKey === curKey && s.type === fac) {
                s.lat = Number(r.lat ?? state.pos.lat);
                s.lng = Number(r.lng ?? state.pos.lng);
              }
            });
          }
          try { await syncRemoteTerritories(); } catch (_) {}
          try { if (fac === "STADIUM") await relayStadium?.loadStadiums?.(); } catch (_) {}
          renderAllStructures();
          SFX.conquer();
          showBanner(`🏗️ [ADMIN] [${r.owner_name}] 영지 [${curKey}] ${facLbl} ${useHere ? "내 위치로 이동" : "개설"} 완료!`, 5000, "ok");
          openTerritoryModal(curKey);
        };
      });

      document.querySelectorAll(".admin-del-fac-btn").forEach((btn) => {
        btn.onclick = async () => {
          const fac = btn.dataset.fac;
          const facLbl = fac === "STADIUM" ? "🏟️ 경기장" : fac === "NIGHTCLUB" ? "🪩 나이트클럽" : fac === "CATHEDRAL" ? "⛪ 성당" : "💥 영지 내 모든 시설";
          if (!confirm(`⚠️ [ADMIN] [${terr.ownerName || curKey}] 영지 [${curKey}]의 ${facLbl}을(를) 삭제할까요?`)) return;
          btn.disabled = true;
          const { data: r, error: e } = await supabase.rpc("myworld_admin_delete_facility", {
            p_facility_type: fac,
            p_tile_key: curKey,
            p_target_user_id: terr.ownerId || null
          });
          btn.disabled = false;
          if (e || !r?.ok) return notifyError(`${facLbl} 삭제 실패: ${e?.message || r?.error || "오류"}`);
          if (fac === "NIGHTCLUB" || fac === "CATHEDRAL" || fac === "ALL_STRUCTURES") {
            state.structures = state.structures.filter((s) => {
              if (s.tileKey !== curKey) return true;
              const drop = fac === "ALL_STRUCTURES" || s.type === fac;
              if (drop) {
                const ent = structMarkers.get(s.id);
                if (ent) {
                  map.removeLayer(ent.marker);
                  if (ent.extraMarker) map.removeLayer(ent.extraMarker);
                  structMarkers.delete(s.id);
                }
              }
              return !drop;
            });
          }
          try { if (fac === "STADIUM" || fac === "ALL_STRUCTURES") await relayStadium?.loadStadiums?.(); } catch (_) {}
          try { await syncRemoteTerritories(); } catch (_) {}
          renderAllStructures();
          saveLocal();
          SFX.click();
          showBanner(`🗑️ [ADMIN] 영지 [${curKey}]의 ${facLbl} 삭제 완료 (${r.deleted_count || 0}건)`, 4500, "ok");
          openTerritoryModal(curKey);
        };
      });
    }

    const saveCityBtn = $("saveCityNameBtn");
    if (saveCityBtn) {
      saveCityBtn.onclick = async () => {
        const val = ($("cityNameInput")?.value || "").trim().slice(0, 18);
        terr.cityName = val;
        if (val) trackMissionProgress("custom", 1);
        SFX.flag();
        renderTerritoryTile(curKey);
        updateBannerDefault();
        saveLocal();
        openTerritoryModal(curKey);
        showBanner(val ? `🏙️ 영지 도시 이름이 [${val}]로 설정되었습니다!` : "🏙️ 도시 이름이 초기화되었습니다.");
        if (state.authenticated && supabase) {
          try { await supabase.rpc("myworld_set_city_name", { p_tile_key: curKey, p_city_name: val }); } catch (_) {}
        }
      };
    }

    const cLv = terr.castleLevel || 1;
    const cCost = getCastleUpgradeCostGp(cLv);
    const castleUpgHtml = isMine
      ? `<button class="m-btn gold" id="upgradeCastleBtn" type="button" style="margin-bottom:10px;" ${cLv >= MAX_CASTLE_LEVEL ? "disabled" : ""}>
           ${cLv >= MAX_CASTLE_LEVEL ? `👑 캐슬 최대 레벨 달성 (Lv.${MAX_CASTLE_LEVEL} · ❤️${terr.castleMaxHp.toLocaleString()})` : `⬆️ 캐슬 업그레이드 (Lv.${cLv} → Lv.${cLv + 1} · ${cCost.toLocaleString()} 골드 · ❤️+60,000 HP)`}
         </button>`
      : "";

    const buildList = $("terrBuildList");
    if (!isMine) {
      const ws = getTerritoryWarStatus(terr);
      const limitHit = isTerritoryLimitReached(state.territories, state.userId, state.isAdmin, myIslandApi?.hasIsland?.() ? 1 : 0);
      const ownedCntNow = getOwnedTerritoryCount(state.territories, state.userId);
      const warBtnHtml = limitHit
        ? `<button class="m-btn" type="button" disabled style="margin-top:8px;background:rgba(239,68,68,0.18);border:1px solid #ef4444;color:#fecaca;">⛔ 영지 보유 한도 도달 (${ownedCntNow}/${MAX_TERRITORIES_PER_USER}개) · 추가 점령 불가</button>`
        : ws.state === "prep"
          ? `<button class="m-btn" type="button" disabled style="margin-top:8px;background:rgba(249,115,22,0.22);border:1px solid #f97316;color:#fed7aa;">📯 선전 포고 준비 중 · ${formatCountdownMmSs(ws.remainMs)} 후 공성 개시</button>`
          : ws.state === "active"
            ? `<div class="info-box" style="margin-top:8px;border-color:#ef4444;color:#fecaca;">🔥 <strong>공성 개시 상태!</strong> 지금 캐슬을 공격하고 공성 병기·경비대를 소환할 수 있습니다!</div>`
            : `<button class="m-btn gold" id="declareWarTileBtn" type="button" style="margin-top:8px;">📯 선전 포고하기 (10분 준비 후 공성 개시)</button>`;
      buildList.innerHTML = `
        <div class="info-box">⚔️ 아직 내가 점령하지 않은 영지입니다. <strong>선전 포고 후 10분 뒤</strong>부터 캐슬을 공성해 점령할 수 있습니다! (AI 영지는 선전 포고 시 모든 몬스터가 성으로 집결해 방어합니다)</div>
        ${warBtnHtml}
        ${state.isAdmin ? `<button class="m-btn gold" id="adminClaimHereBtn" type="button" style="margin-top:8px;">👑 [ADMIN] 이 위치에 내 영지 즉시 생성</button>` : ""}
      `;
      const dwBtn = $("declareWarTileBtn");
      if (dwBtn) {
        dwBtn.onclick = () => {
          declareWarOnTile(curKey);
          openTerritoryModal(curKey);
        };
      }
      const adminClaimBtn = $("adminClaimHereBtn");
      if (adminClaimBtn) {
        adminClaimBtn.onclick = async () => {
          const curPlayerKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
          const claimLat = curPlayerKey === curKey ? state.pos.lat : (terr.castleLat ?? terr.bounds.centerLat);
          const claimLng = curPlayerKey === curKey ? state.pos.lng : (terr.castleLng ?? terr.bounds.centerLng);
          await adminClaimTileAt(claimLat, claimLng);
          openTerritoryModal(curKey);
        };
      }
    } else {
      const myStadium = relayApi?.getStadiums?.()?.find((st) => st.owner_id === state.userId) || null;
      const stadiumRowHtml = `
        <div class="gear-row">
          <div>
            <strong>🏟️ 종합 스타디움 (${myStadium ? "1/1" : "0/1"})</strong><br>
            <small>[1인 1개 · 💎마정석 500,000개] 내 영지에 이어달리기(10분) · 사커리그(1시간) 공용 경기장 개설! 응원 마정석의 10%가 영주 세금 수익</small>
          </div>
          ${myStadium
            ? `<button class="m-mini" id="manageStadiumFromTerrBtn" type="button" style="background:rgba(56,189,248,0.22);border:1px solid #38bdf8;color:#7dd3fc;">🏟️ 내 경기장 관리</button>`
            : `<button class="m-mini" id="buildStadiumFromTerrBtn" type="button">💎500,000</button>`}
        </div>
      `;
      buildList.innerHTML = castleUpgHtml + Object.values(STRUCTURE_SPECS).filter((sp) => !sp.adminOnly || state.isAdmin).map((sp) => {
        const curCnt = counts[sp.type] || 0;
        const isTower = sp.type === "ARCHER" || sp.type === "CANNON";
        const isSeaTile = terr.terrainType === "SEA";
        const blockedBySea = isSeaTile && !sp.seaAllowed;
        const disabledHarbor = sp.type === "HARBOR" && !isSeaAdjacentTerritory(terr, state.territories);
        const disabledCapital = Boolean(sp.capitalOnly && !terr.isCapital);
        const disabledFarmOnly = Boolean(sp.farmOnly && (counts.CORN_FARM || 0) <= 0);
        const isMax = isTower ? (towerTotal >= MAX_TOWERS_PER_TILE) : (curCnt >= sp.maxPerTile);
        const cntLabel = isTower ? `${curCnt} · 타워 ${towerTotal}/${MAX_TOWERS_PER_TILE}` : `${curCnt}/${sp.maxPerTile}`;
        const priceLabel = isMax
          ? "MAX"
          : sp.adminOnly && !sp.costGp && !sp.magicStoneCost
            ? "👑 관리자 설치"
            : (sp.costGp > 0 ? `${sp.costGp.toLocaleString()} 골드${sp.magicStoneCost ? ` + 💎${sp.magicStoneCost.toLocaleString()}` : ""}` : `💎${(sp.magicStoneCost || 0).toLocaleString()}`);
        return `
          <div class="gear-row">
            <div>
              <strong>${sp.icon} ${sp.name} (${cntLabel})</strong><br>
              <small>${blockedBySea ? "🌊 바다 타일에는 육상 시설물 설치 불가" : disabledCapital ? "👑 내 본진(수도) 영지 전용 생산" : disabledFarmOnly ? "🌽 옥수수 농장이 있는 내 영지 전용 시설" : disabledHarbor ? "⚓ 바다 인접 해안 영지 전용 (강·하천·내륙 불가)" : sp.desc}</small>
            </div>
            <button class="m-mini" data-build="${sp.type}" ${(isMax || blockedBySea || disabledHarbor || disabledCapital || disabledFarmOnly) ? "disabled" : ""}>${priceLabel}</button>
          </div>
        `;
      }).join("") + stadiumRowHtml;

      const buildStadiumBtn = $("buildStadiumFromTerrBtn");
      if (buildStadiumBtn) {
        buildStadiumBtn.onclick = async () => {
          $("terrModal")?.classList.remove("open");
          await relayApi?.hostStadium?.(curKey, null, null);
        };
      }
      const manageStadiumBtn = $("manageStadiumFromTerrBtn");
      if (manageStadiumBtn && myStadium) {
        manageStadiumBtn.onclick = () => {
          $("terrModal")?.classList.remove("open");
          relayApi?.openRelayModal?.(myStadium.id);
        };
      }

      const upgCastleBtn = $("upgradeCastleBtn");
      if (upgCastleBtn) {
        try { prefetchCastleUpgradeModels(state.territories[curKey]?.castleLevel || 1); } catch (_) {}
        upgCastleBtn.onclick = async () => {
          const res = upgradeCastleOnTile(state, curKey, state.userId);
          if (!res.ok) return notifyError(res.error);
          queueGpDelta(-res.costGp, "myworld_castle_upgrade", `캐슬 Lv.${res.newLevel} 업그레이드`);
          notifySpend(`🏰 캐슬 Lv.${res.newLevel} 업그레이드 완료 (최대 체력 ❤️${res.newMaxHp.toLocaleString()})`, res.costGp, "build");
          renderTerritoryTile(curKey);
          openTerritoryModal(curKey);
          updateHUD();
          saveLocal();
          if (state.authenticated && supabase) {
            syncCastleStateToDb(curKey);
          }
          // 🏰 업그레이드 시네마틱 (v0.485): 옛 성 해체 → 새 성 건설 → 완공 각인 → 지도 위 캐슬 팝
          try {
            const upTerr = state.territories[curKey];
            playCastleUpgradeCinematic({
              fromLevel: res.newLevel - 1,
              toLevel: res.newLevel,
              castleName: upTerr?.cityName || (upTerr?.isCapital ? "나의 수도" : "나의 캐슬"),
              maxHp: res.newMaxHp,
              sfx: { start: SFX.castleStart, rumble: SFX.castleRumble, build: SFX.castleBuild, complete: SFX.castleComplete },
              onDone: () => {
                const el = tileLayers.get(curKey)?.castleMarker?.getElement?.()?.querySelector?.(".castle-marker");
                if (!el) return;
                el.classList.remove("cu-pop"); void el.offsetWidth; el.classList.add("cu-pop");
                setTimeout(() => el.classList.remove("cu-pop"), 1200);
              }
            });
          } catch (_) {}
        };
      }

      buildList.querySelectorAll("[data-build]").forEach((btn) => {
        btn.onclick = () => {
          enterPlacementMode(btn.dataset.build);
        };
      });
    }

    // Coastal terrain quick-selector for testing sea/river/lake harbors
    $("terrainTestRow").innerHTML = `
      <small style="color:#94a3b8;">지형 판별 확인/테스트:</small>
      ${["LAND", "COASTAL", "RIVER", "LAKE"].map((k) => `
        <button class="m-mini ${terr.terrainType === k ? "eq" : ""}" data-set-terrain="${k}">${TERRAIN_META[k].icon}${TERRAIN_META[k].label.split(" ")[0]}</button>
      `).join("")}
    `;
    $("terrainTestRow").querySelectorAll("[data-set-terrain]").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.setTerrain;
        terr.terrainType = k;
        setTileTerrainOverride(curKey, k);
        renderTerritoryTile(curKey);
        openTerritoryModal(curKey);
        updateBannerDefault();
        saveLocal();
      };
    });

    $("terrModal").classList.add("open");
  }

  function openEmpireModal() {
    const myTiles = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
    const hasIsl = Boolean(myIslandApi?.hasIsland?.());
    const totalOwnedTerr = myTiles.length + (hasIsl ? 1 : 0);
    const myCornKg = Math.max(0, Math.floor(Number(state.player?.cornKg || 0)));
    const myOilBbl = Math.max(0, Math.floor(Number(state.player?.dubaiOilBbl || 0)));
    const inc = calcIncomePerMinute(state, state.userId);
    $("empireSummary").innerHTML = `
      보유 영지: <strong style="color:#fde047;">${totalOwnedTerr}개${hasIsl ? " (🏝️섬 포함)" : ""}${state.isAdmin ? " (👑 무제한)" : ` / 최대 ${MAX_TERRITORIES_PER_USER}개`}</strong> · 분당 총 수익: <strong style="color:#6ee7b7;">+${inc.gpPerMin} 골드 / +${inc.goldPerMin} G</strong><br>
      월드 누적 돈나무: <strong>${state.globalTreeCount}그루</strong> · 🌽 옥수수: <strong style="color:#fef08a;">${myCornKg.toLocaleString()} kg</strong> · 🛢️ 두바이유: <strong style="color:#7dd3fc;">${myOilBbl.toLocaleString()} 배럴</strong>
    `;
    const adminSectionHtml = state.isAdmin
      ? (() => {
          const allOwned = Object.values(state.territories).filter((t) => t.ownerId);
          return `
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(250,204,21,0.35);">
              <div style="margin-bottom:10px;padding:8px;border-radius:12px;background:rgba(30,27,75,0.55);border:1px solid rgba(167,139,250,0.55);">
                <div style="font-weight:900;color:#ddd6fe;margin-bottom:6px;">⏱️ [ADMIN] 시간 이벤트 · 아무 때나 시작/이동</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <button class="m-mini" id="admEvTrainBtn" type="button" style="min-height:40px;border-color:#facc15;color:#fde68a;">🚂 메인역 특급 정차 (5분)</button>
                  <button class="m-mini" id="admEvConvoyBtn" type="button" style="min-height:40px;border-color:#f59e0b;color:#fde68a;">${royalConvoyApi?.isAdminTest?.() ? "🛑 진상품 테스트 종료" : "👑 진상품 수레 테스트 출발"}</button>
                  <button class="m-mini" id="admEvBossBtn" type="button" style="min-height:40px;border-color:#ef4444;color:#fecaca;">🐉 월드 보스 즉시 소환</button>
                  <button class="m-mini" id="admEvClubBtn" type="button" style="min-height:40px;border-color:#a855f7;color:#e9d5ff;">🪩 나이트클럽 (강제 오픈)</button>
                  <button class="m-mini" id="admEvRelayBtn" type="button" style="min-height:40px;border-color:#38bdf8;color:#bae6fd;">🏟️ 경기장 이어달리기</button>
                  <button class="m-mini" id="admEvIsleBtn" type="button" style="min-height:40px;border-color:#fde047;color:#fef08a;">🏴‍☠️ 해골 보물섬 워프</button>
                </div>
                <div style="font-size:10.5px;color:#a5b4fc;margin-top:6px;line-height:1.5;">• 진상품 테스트는 내 위치에서 출발 · 내 화면에만 보이고 보상·정산 없음<br/>• 메인역 정차·월드 보스·클럽 강제 오픈은 다른 유저에게도 보이는 실제 이벤트</div>
              </div>
              <div style="font-weight:900;color:#fde047;margin-bottom:4px;">🌍 [ADMIN] 전지구 자유 접근 · 전체 점령 영지 (${allOwned.length}개)</div>
              <div style="font-size:11px;color:#7dd3fc;margin-bottom:6px;">💡 <strong>지정 장소 즉시 워프:</strong> 지도 아무 곳이나 <strong>우클릭(모바일 길게 누르기)</strong> 또는 아래 검색·좌표·즐겨찾기 클릭!</div>
              <div style="display:flex;gap:6px;margin-bottom:6px;">
                <input type="text" id="adminPlaceSearchInput" class="input-box" placeholder="🔍 도시·영지·좌표 (예: 미국 시카고, 41.878,-87.629)" autocomplete="off" style="margin-bottom:0;flex:1;min-height:38px;padding:6px 10px;font-size:13px;" />
                <button class="m-mini" id="adminPlaceSearchBtn" type="button" style="min-height:38px;padding:0 12px;background:rgba(56,189,248,0.22);border-color:#38bdf8;color:#bae6fd;">🔍 검색</button>
              </div>
              <div id="adminPlaceSearchResults" style="display:none;margin-bottom:8px;"></div>
              <div style="margin-bottom:8px;padding:7px 8px;border-radius:10px;background:rgba(15,23,42,0.72);border:1px solid rgba(250,204,21,0.28);">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px;">
                  <span style="font-size:11px;font-weight:800;color:#fde047;">📌 지정 장소 즐겨찾기 워프</span>
                  <button class="m-mini" id="adminSaveBookmarkBtn" type="button" style="padding:3px 8px;font-size:11px;">+ 현재 위치 저장</button>
                </div>
                <div id="adminBookmarksWrap" style="display:flex;flex-wrap:wrap;gap:5px;"></div>
              </div>
              <div style="display:flex;gap:6px;margin-bottom:6px;">
                <button class="m-btn gold" id="adminWarpMapCenterBtn" type="button" style="flex:1;margin-top:0;">⚡ 지도 중앙 워프</button>
                <button class="m-btn" id="adminCreateAtMapCenterBtn" type="button" style="flex:1;margin-top:0;background:rgba(16,185,129,0.25);border:1px solid #10b981;color:#6ee7b7;">🏗️ 지도 중앙 내 영지 생성(T1)</button>
              </div>
              <button class="m-btn" id="adminCreateOilRigAtCenterBtn" type="button" style="margin-top:0;margin-bottom:6px;background:rgba(14,165,233,0.25);border:1px solid #38bdf8;color:#e0f2fe;font-weight:900;">🛢️ [ADMIN] 지도 중앙 바다에 두바이유 시추선 설치 (1일 3~7만 배럴)</button>
              <button class="m-btn" id="adminRestoreAiAtMapCenterBtn" type="button" style="margin-top:0;margin-bottom:6px;background:rgba(56,189,248,0.2);border:1px solid #38bdf8;color:#bae6fd;">♻️ 지도 중앙에 T1 AI 영지 복원 · 생성 (삭제된 육지 복구)</button>
              <button class="m-btn" id="adminGrantTestGoldBtn" type="button" style="margin-top:0;margin-bottom:6px;background:rgba(250,204,21,0.2);border:1px solid #facc15;color:#fef08a;">🪙 [ADMIN] 테스트용 +1,000만 골드 · 💎+5,000 마정석 지급</button>
              <div style="margin-bottom:6px;padding:7px 8px;border-radius:10px;background:rgba(15,23,42,0.82);border:1px solid rgba(56,189,248,0.45);">
                <div style="font-size:11px;font-weight:800;color:#7dd3fc;margin-bottom:5px;">💎 [ADMIN] 마정석 대량 생성 (1회 최대 1,000,000개)</div>
                <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
                  <input type="number" id="adminStoneAmtInput" class="input-box" min="1" max="1000000" value="500000" style="margin:0;flex:1;min-width:110px;min-height:34px;padding:4px 8px;font-size:13px;" />
                  <button class="m-mini" data-admin-stone-preset="100000" type="button">+10만</button>
                  <button class="m-mini" data-admin-stone-preset="500000" type="button">+50만</button>
                  <button class="m-mini" data-admin-stone-preset="1000000" type="button">+100만</button>
                  <button class="m-mini" id="adminGrantCustomStoneBtn" type="button" style="background:rgba(56,189,248,0.28);border-color:#38bdf8;color:#e0f2fe;font-weight:900;">💎 생성</button>
                </div>
              </div>
              <div style="display:flex;gap:6px;margin-bottom:8px;">
                <button class="m-btn" id="adminGrantRareGearBtn" type="button" style="flex:1;margin-top:0;background:rgba(168,85,247,0.25);border:1px solid #c084fc;color:#f3e8ff;">👑 희귀 16종 장비 전체 지급</button>
                <button class="m-btn" id="adminOpenRareNpcBtn" type="button" style="flex:1;margin-top:0;background:rgba(219,39,119,0.22);border:1px solid #f472b6;color:#fce7f3;">🧙‍♂️ 희귀 상인 상점 열기</button>
              </div>
              <div style="margin-bottom:8px;padding:7px 8px;border-radius:10px;background:rgba(15,23,42,0.78);border:1px solid rgba(56,189,248,0.35);">
                <div style="font-size:11px;font-weight:800;color:#7dd3fc;margin-bottom:5px;">🌦️ [ADMIN] 밤낮 · 날씨 즉시 테스트</div>
                <div style="display:flex;flex-wrap:wrap;gap:5px;">
                  <button class="m-mini" data-admin-weather="day" type="button">☀️ 낮</button>
                  <button class="m-mini" data-admin-weather="dawn" type="button">🌅 새벽</button>
                  <button class="m-mini" data-admin-weather="dusk" type="button">🌇 노을</button>
                  <button class="m-mini" data-admin-weather="night" type="button">🌙 밤</button>
                  <button class="m-mini" data-admin-weather="rain" type="button">🌧️ 비</button>
                  <button class="m-mini" data-admin-weather="snow" type="button">❄️ 눈</button>
                  <button class="m-mini" data-admin-weather="fog" type="button">🌫️ 안개</button>
                  <button class="m-mini" data-admin-weather="storm" type="button">⛈️ 뇌우</button>
                  <button class="m-mini" data-admin-weather="reset" type="button" style="border-color:#4ade80;color:#86efac;">🔄 실제 날씨</button>
                </div>
              </div>
              ${allOwned.map((t) => {
                const tMeta = TERRAIN_META[t.terrainType || "LAND"];
                return `
                  <div class="gear-row">
                    <div>
                      <strong>${t.isCapital ? "👑" : "🏰"} ${t.cityName ? `🏙️ ${t.cityName} · ` : ""}${t.ownerName || "영주"}</strong> <small style="color:#38bdf8;font-weight:800;">[T${t.tier || 1}]</small> ${tMeta.icon}<br>
                      <small>Lv.${t.castleLevel || 1} 성 · HP ${Math.round(t.castleHp || 0).toLocaleString()} · ${t.tileKey}</small>
                    </div>
                    <button class="m-mini" data-jump="${t.tileKey}">⚡ 워프</button>
                  </div>
                `;
              }).join("")}
            </div>
          `;
        })()
      : "";

    $("empireList").innerHTML = (myTiles.length === 0
      ? `<div class="info-box">아직 점령한 영지가 없습니다. 현재 GPS 위치의 <strong>T1 성(Castle)</strong>을 공격해 첫 본진(수도)을 점령하세요!</div>`
      : myTiles.map((t) => {
          const tMeta = TERRAIN_META[t.terrainType || "LAND"];
          const trees = state.structures.filter((s) => s.tileKey === t.tileKey && s.type === "TREE").length;
          const mines = state.structures.filter((s) => s.tileKey === t.tileKey && s.type === "MINE").length;
          const safeCity = String(t.cityName || "").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const titleHtml = safeCity
            ? `<strong>${t.isCapital ? "👑 수도" : "🏰 영지"} · ${safeCity}</strong> ${tMeta.icon} <small style="color:#94a3b8;">[${t.tileKey}]</small>`
            : `<strong>${t.isCapital ? "👑 수도" : "🏰 영지"} [${t.tileKey}]</strong> ${tMeta.icon}`;
          return `
            <div class="gear-row">
              <div>
                ${titleHtml}<br>
                <small>🌳 ${trees}/50 · ⛏️ ${mines}/4 · 크기 ${(t.bounds.lengthM / 1000).toFixed(2)}km</small>
              </div>
              <button class="m-mini" data-jump="${t.tileKey}">이동</button>
            </div>
          `;
        }).join("")) + adminSectionHtml;

    const adminGrantBtn = $("adminGrantTestGoldBtn");
    if (adminGrantBtn && state.isAdmin) {
      adminGrantBtn.onclick = async () => {
        // v0.515: 골드는 서버에서 직접 가산 (일반 저장은 1회 +5,000·하루 +50,000 상한이라 화면에서만 늘리면 재접속 시 사라짐)
        if (state.authenticated && supabase) {
          await flushGpDeltaToDb(true); // 지금까지의 잔액 먼저 저장
          const { data: gr, error: ge } = await supabase.rpc("myworld_admin_grant_gold", { p_amount: 10000000, p_reason: "admin_test_grant" });
          if (ge || !gr?.ok) {
            return notifyError(`골드 서버 지급 실패: ${ge?.message || gr?.error || "오류"} (서버에 myworld_admin_grant_gold 함수가 필요합니다)`);
          }
          state.gpBalance = Number(gr.goldBalance);
          state.gpJournal = [];
          state.pendingGpDelta = 0;
          try { saveGpJournalToStorage(); } catch (_) {}
        } else {
          creditGp(10000000, "admin_test_grant", "관리자 테스트용 골드 지급");
        }
        if (!state.player.consumables) state.player.consumables = {};
        if (state.authenticated && supabase) {
          const { data: sr } = await supabase.rpc("myworld_admin_grant_magic_stone", { p_amount: 5000, p_reason: "admin_test_grant" });
          if (sr?.ok && Number.isFinite(Number(sr.stoneBalance))) {
            state.player.consumables.magicStone = Number(sr.stoneBalance);
            state.cloudMagicStone = Number(sr.stoneBalance);
          } else {
            state.player.consumables.magicStone = Number(state.player.consumables.magicStone || 0) + 5000;
          }
        } else {
          state.player.consumables.magicStone = Number(state.player.consumables.magicStone || 0) + 5000;
        }
        SFX.enchantOk();
        showBanner("👑 [ADMIN] 테스트용 +10,000,000 골드 · 💎마정석 +5,000개 서버 즉시 지급 완료!", 5500, "ok");
        updateHUD();
        saveLocal();
        await flushGpDeltaToDb(true);
        await syncProfileToSupabase();
      };
    }

    const adminStoneBtn = $("adminGrantCustomStoneBtn");
    if (adminStoneBtn && state.isAdmin) {
      $("empireList").querySelectorAll("[data-admin-stone-preset]").forEach((b) => {
        b.onclick = () => {
          const inp = $("adminStoneAmtInput");
          if (inp) inp.value = b.dataset.adminStonePreset;
        };
      });
      adminStoneBtn.onclick = async () => {
        const raw = Math.floor(Number($("adminStoneAmtInput")?.value || 0));
        if (!Number.isFinite(raw) || raw < 1 || raw > 1000000) {
          return notifyError("마정석은 1 ~ 1,000,000개 사이로 입력하세요.");
        }
        if (state.player) {
          if (!state.player.consumables) state.player.consumables = {};
          if (state.authenticated && supabase) {
            const { data: sr, error: se } = await supabase.rpc("myworld_admin_grant_magic_stone", { p_amount: raw, p_reason: "admin_custom_grant" });
            if (se || !sr?.ok) return notifyError(`마정석 서버 지급 실패: ${se?.message || sr?.error || "오류"}`);
            state.player.consumables.magicStone = Number(sr.stoneBalance);
            state.cloudMagicStone = Number(sr.stoneBalance);
          } else {
            state.player.consumables.magicStone = Number(state.player.consumables.magicStone || 0) + raw;
          }
        }
        SFX.enchantOk();
        showBanner(`💎 [ADMIN] 마정석 +${raw.toLocaleString()}개 서버 지급 완료! (총 보유: 💎${Number(state.player?.consumables?.magicStone || 0).toLocaleString()}개)`, 4500, "ok");
        updateHUD();
        saveLocal();
        await syncProfileToSupabase();
      };
    }

    const adminRareBtn = $("adminGrantRareGearBtn");
    if (adminRareBtn && state.isAdmin) {
      adminRareBtn.onclick = async () => {
        if (!state.player) return;
        if (!Array.isArray(state.player.inventory)) state.player.inventory = [];
        let added = 0;
        BOSS_RAID_DROP_GEAR.forEach((gid) => {
          const meta = ITEM_CATALOG[gid];
          if (!meta) return;
          state.player.inventory.push({
            uid: `adm_${Date.now()}_${added}_${Math.random().toString(36).slice(2, 5)}`,
            itemId: meta.id,
            enchant: 0
          });
          added++;
        });
        SFX.enchantOk();
        showBanner(`👑 [ADMIN] 보스 전용 희귀 장비 ${added}종 전체 인벤토리 지급 완료! (⚔️ 캐릭터 → 장비 탭 확인)`, 5500, "ok");
        updateHUD();
        saveLocal();
        await syncProfileToSupabase();
      };
    }

    const adminNpcBtn = $("adminOpenRareNpcBtn");
    if (adminNpcBtn && state.isAdmin) {
      adminNpcBtn.onclick = () => {
        $("empireModal")?.classList.remove("open");
        openRareMerchantModal(true);
      };
    }

    const ADMIN_BM_KEY = "onetoria_myworld_admin_bookmarks_v1";
    const loadAdminBookmarks = () => {
      try {
        const arr = JSON.parse(localStorage.getItem(ADMIN_BM_KEY) || "[]");
        return Array.isArray(arr) ? arr : [];
      } catch (_) { return []; }
    };
    const saveAdminBookmarks = (arr) => {
      try { localStorage.setItem(ADMIN_BM_KEY, JSON.stringify(arr.slice(0, 24))); } catch (_) {}
    };
    const renderAdminBookmarks = () => {
      const wrap = $("adminBookmarksWrap");
      if (!wrap) return;
      const list = loadAdminBookmarks();
      if (list.length === 0) {
        wrap.innerHTML = `<span style="font-size:11px;color:#94a3b8;">저장된 장소가 없습니다. 원하는 곳에서 [+ 현재 위치 저장]을 눌러 1클릭 워프 목록을 만드세요!</span>`;
        return;
      }
      wrap.innerHTML = list.map((bm, i) => `
        <span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;background:rgba(30,41,59,0.92);border:1px solid rgba(56,189,248,0.45);font-size:11px;">
          <button type="button" data-bm-warp="${i}" style="background:none;border:none;color:#e0f2fe;font-weight:800;cursor:pointer;padding:0;">⚡ ${bm.name}</button>
          <button type="button" data-bm-del="${i}" style="background:none;border:none;color:#f87171;font-weight:900;cursor:pointer;padding:0 2px;" title="삭제">✕</button>
        </span>
      `).join("");
      wrap.querySelectorAll("[data-bm-warp]").forEach((b) => {
        b.onclick = () => {
          const item = loadAdminBookmarks()[Number(b.dataset.bmWarp)];
          if (!item) return;
          $("empireModal").classList.remove("open");
          adminInstantWarpTo(Number(item.lat), Number(item.lng), item.name);
        };
      });
      wrap.querySelectorAll("[data-bm-del]").forEach((b) => {
        b.onclick = () => {
          const arr = loadAdminBookmarks();
          arr.splice(Number(b.dataset.bmDel), 1);
          saveAdminBookmarks(arr);
          renderAdminBookmarks();
        };
      });
    };
    renderAdminBookmarks();
    const saveBmBtn = $("adminSaveBookmarkBtn");
    if (saveBmBtn && state.isAdmin) {
      saveBmBtn.onclick = () => {
        const curTk = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
        const defName = state.territories[curTk]?.cityName || `지점 ${loadAdminBookmarks().length + 1}`;
        const name = prompt("저장할 장소 이름을 입력하세요 (예: 미국 시카고, 하노이 본진):", defName);
        if (!name || !name.trim()) return;
        const arr = loadAdminBookmarks();
        arr.unshift({ name: name.trim().slice(0, 18), lat: state.pos.lat, lng: state.pos.lng });
        saveAdminBookmarks(arr);
        renderAdminBookmarks();
        SFX.click();
        showBanner(`📌 [${name.trim()}] 지정 장소 즐겨찾기에 저장했습니다!`, 3500, "ok");
      };
    }

    const adminPlaceSearchBtn = $("adminPlaceSearchBtn");
    const adminPlaceSearchInput = $("adminPlaceSearchInput");
    const adminPlaceSearchResults = $("adminPlaceSearchResults");
    const runAdminPlaceSearch = async () => {
      if (!state.isAdmin || !adminPlaceSearchInput || !adminPlaceSearchResults) return;
      const q = adminPlaceSearchInput.value.trim();
      if (!q) return notifyError("검색할 지명·도시·좌표를 입력하세요! (예: 미국 시카고, 41.8781, -87.6298)");
      // 0) "위도, 경도" 직접 입력 시 즉시 워프!
      const coordMatch = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]+\s*(-?\d+(?:\.\d+)?)\s*$/);
      if (coordMatch) {
        const lat = Number(coordMatch[1]);
        const lng = Number(coordMatch[2]);
        if (lat >= -85 && lat <= 85 && lng >= -180 && lng <= 180) {
          $("empireModal").classList.remove("open");
          adminInstantWarpTo(lat, lng, "지정 좌표");
          return;
        }
      }
      const ql = q.toLowerCase();
      adminPlaceSearchResults.style.display = "block";
      adminPlaceSearchResults.innerHTML = `<div class="info-box" style="margin-bottom:0;">🔍 "${q}" 전 세계 지명·영지 검색 중...</div>`;

      // 1) 기존 점령 영지(도시명 · 영주명 · 타일키) 매칭
      const matchedTerrs = Object.values(state.territories).filter((t) =>
        t.ownerId && (
          String(t.cityName || "").toLowerCase().includes(ql)
          || String(t.ownerName || "").toLowerCase().includes(ql)
          || String(t.tileKey || "").toLowerCase().includes(ql)
        )
      ).slice(0, 5);

      // 2) OpenStreetMap Nominatim 전 세계 지명 검색 (한글/영문 모두 지원: 예 "미국 시카고")
      let geoList = [];
      try {
        const resp = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=ko,en&q=${encodeURIComponent(q)}`);
        if (resp.ok) {
          const arr = await resp.json();
          if (Array.isArray(arr)) geoList = arr;
        }
      } catch (_) {}

      const rows = [];
      matchedTerrs.forEach((t) => {
        rows.push(`
          <div class="gear-row" style="border-color:rgba(250,204,21,0.45);">
            <div>
              <strong>🏰 ${t.cityName ? `🏙️ ${t.cityName} · ` : ""}${t.ownerName}</strong> <small style="color:#38bdf8;">[T${t.tier || 1}]</small><br>
              <small>기존 영지 · ${t.tileKey}</small>
            </div>
            <button class="m-mini" data-jump="${t.tileKey}">⚡ 이동</button>
          </div>
        `);
      });
      geoList.forEach((g, idx) => {
        const gLat = Number(g.lat);
        const gLng = Number(g.lon);
        const label = String(g.display_name || q).split(",").slice(0, 3).join(", ");
        rows.push(`
          <div class="gear-row" style="border-color:rgba(56,189,248,0.45);">
            <div style="min-width:0;flex:1;">
              <strong>📍 ${label}</strong><br>
              <small>${gLat.toFixed(4)}, ${gLng.toFixed(4)}</small>
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button class="m-mini" data-geo-warp="${idx}" data-lat="${gLat}" data-lng="${gLng}" data-name="${label.replace(/"/g, "&quot;")}">⚡ 워프</button>
              <button class="m-mini" data-geo-claim="${idx}" data-lat="${gLat}" data-lng="${gLng}" data-name="${label.replace(/"/g, "&quot;")}" style="background:rgba(16,185,129,0.22);border-color:#10b981;color:#6ee7b7;">🏗️ T1생성</button>
            </div>
          </div>
        `);
      });

      if (rows.length === 0) {
        adminPlaceSearchResults.innerHTML = `<div class="info-box" style="margin-bottom:0;color:#fca5a5;">❌ "${q}" 검색 결과가 없습니다. 영문이나 도시명으로 다시 입력해 보세요. (예: Chicago, 미국 시카고, Tokyo)</div>`;
        return;
      }
      adminPlaceSearchResults.innerHTML = rows.join("");
      adminPlaceSearchResults.querySelectorAll("[data-jump]").forEach((btn) => {
        btn.onclick = () => {
          const t = state.territories[btn.dataset.jump];
          if (!t) return;
          state.pos.lat = t.bounds.centerLat;
          state.pos.lng = t.bounds.centerLng;
          state.pos.targetLat = null;
          state.pos.targetLng = null;
          map.setView([state.pos.lat, state.pos.lng], 15);
          ensurePlayerMarker();
          playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
          ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
          $("empireModal").classList.remove("open");
          updateBannerDefault();
          showBanner(`⚡ [${t.cityName || t.ownerName || t.tileKey}] 영지로 즉시 이동했습니다!`, 4000, "ok");
        };
      });
      adminPlaceSearchResults.querySelectorAll("[data-geo-warp]").forEach((btn) => {
        btn.onclick = () => {
          const gLat = Number(btn.dataset.lat);
          const gLng = Number(btn.dataset.lng);
          const gName = btn.dataset.name || q;
          state.pos.lat = gLat;
          state.pos.lng = gLng;
          state.pos.targetLat = null;
          state.pos.targetLng = null;
          map.setView([gLat, gLng], 15);
          ensurePlayerMarker();
          playerMarker.setLatLng([gLat, gLng]);
          ensureSurroundingTerritories(gLat, gLng);
          $("empireModal").classList.remove("open");
          updateBannerDefault();
          showBanner(`🌍 [ADMIN] "${gName}" 위치로 즉시 워프했습니다!`, 4500, "ok");
        };
      });
      adminPlaceSearchResults.querySelectorAll("[data-geo-claim]").forEach((btn) => {
        btn.onclick = async () => {
          const gLat = Number(btn.dataset.lat);
          const gLng = Number(btn.dataset.lng);
          const gName = btn.dataset.name || q;
          $("empireModal").classList.remove("open");
          await adminClaimTileAt(gLat, gLng);
          const tk = latLngToTile(gLat, gLng, TILE_ZOOM).key;
          const shortCity = gName.split(",")[0].trim().slice(0, 18);
          if (state.territories[tk] && shortCity && !state.territories[tk].cityName) {
            state.territories[tk].cityName = shortCity;
            renderTerritoryTile(tk);
            saveLocal();
            if (state.authenticated && supabase) {
              try { await supabase.rpc("myworld_set_city_name", { p_tile_key: tk, p_city_name: shortCity }); } catch (_) {}
            }
          }
        };
      });
    };
    if (adminPlaceSearchBtn) adminPlaceSearchBtn.onclick = runAdminPlaceSearch;
    if (adminPlaceSearchInput) {
      adminPlaceSearchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); runAdminPlaceSearch(); }
      });
    }

    // ⏱️ [ADMIN] 시간 이벤트 패널
    const closeEmpire = () => { $("empireModal")?.classList.remove("open"); };
    const admEv = (id, fn) => { const b = $(id); if (b) b.onclick = () => { closeEmpire(); try { fn(); } catch (e) { console.warn(id, e); notifyError("이벤트 시작에 실패했습니다."); } }; };
    admEv("admEvTrainBtn", () => mainStationApi?.startAdminTestStop?.());
    admEv("admEvConvoyBtn", () => { if (royalConvoyApi?.isAdminTest?.()) royalConvoyApi.endAdminTest(); else royalConvoyApi?.startAdminTest?.(); });
    admEv("admEvBossBtn", () => adminSpawnWorldBossNow());
    admEv("admEvClubBtn", () => { $("openNightclubListBtn")?.click(); showBanner("🪩 클럽을 고른 뒤 창 안의 [👑 ADMIN 강제 오픈] 버튼을 누르세요.", 4200); });
    admEv("admEvRelayBtn", () => $("openRelayBtn")?.click());
    admEv("admEvIsleBtn", () => warpToTreasureIsle());
    const adminWarpBtn = $("adminWarpMapCenterBtn");
    if (adminWarpBtn) {
      adminWarpBtn.onclick = () => {
        const c = map.getCenter();
        state.pos.lat = c.lat;
        state.pos.lng = c.lng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        ensurePlayerMarker();
        playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
        ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
        $("empireModal").classList.remove("open");
        updateBannerDefault();
        showBanner(`🌍 [ADMIN] 지구 좌표 (${c.lat.toFixed(4)}, ${c.lng.toFixed(4)})로 즉시 워프했습니다!`);
      };
    }

    const adminCreateBtn = $("adminCreateAtMapCenterBtn");
    if (adminCreateBtn) {
      adminCreateBtn.onclick = async () => {
        const c = map.getCenter();
        $("empireModal").classList.remove("open");
        await adminClaimTileAt(c.lat, c.lng);
      };
    }

    const adminCreateOilRigBtn = $("adminCreateOilRigAtCenterBtn");
    if (adminCreateOilRigBtn && state.isAdmin) {
      adminCreateOilRigBtn.onclick = async () => {
        const c = map.getCenter();
        const t = latLngToTile(c.lat, c.lng, TILE_ZOOM);
        const b = tileToBounds(t.x, t.y, TILE_ZOOM);
        $("empireModal").classList.remove("open");

        let terr = state.territories[b.key];
        if (terr && terr.ownerId && terr.ownerId !== state.userId) {
          return notifyError("이미 다른 영주가 소유한 영지입니다. 빈 바다로 지도 중앙을 이동해 주세요.");
        }
        if (!terr) {
          terr = createTerritoryData(b, {
            ownerId: null,
            ownerName: "해상 유전",
            terrainType: "SEA",
            tier: 1,
            ownedCount: getOwnedTerritoryCount(state.territories, state.userId)
          });
          terr.castleLat = c.lat;
          terr.castleLng = c.lng;
          state.territories[b.key] = terr;
        }
        if (terr.ownerId !== state.userId) {
          const res = applyConquest(state, b.key, state.userId, state.player?.charName || "영주");
          if (!res) return notifyError("해상 유전 영지 생성에 실패했습니다.");
          terr.terrainType = "SEA";
          terr.cityName = terr.cityName || "🛢️ 두바이유 해상 유전";
          terr.castleLat = c.lat;
          terr.castleLng = c.lng;
          if (state.authenticated && supabase) {
            try {
              await supabase.rpc("myworld_conquer_territory", {
                p_tile_key: b.key,
                p_x: terr.x,
                p_y: terr.y,
                p_terrain: "SEA",
                p_center_lat: c.lat,
                p_center_lng: c.lng,
                p_flag_preset: state.player?.flagPreset || "🚩",
                p_flag_image: state.player?.flagImage || null,
                p_owner_name: state.player?.charName || null
              });
              await supabase.rpc("myworld_set_city_name", { p_tile_key: b.key, p_city_name: terr.cityName });
            } catch (_) {}
          }
        }
        const rigRes = buildStructureOnTile(state, b.key, "OIL_RIG", c.lat, c.lng, state.userId);
        if (!rigRes.ok) return notifyError(rigRes.error || "시추선 설치에 실패했습니다.");
        if (rigRes.structure && state.authenticated && supabase) {
          await syncStructureStateToDb(rigRes.structure);
        }
        purgeMonstersOnTile(b.key);
        renderTerritoryTile(b.key);
        renderAllStructures();
        updateHUD();
        saveLocal();
        SFX.conquer();
        SFX.enchantOk();
        spawnBurst(c.lat, c.lng, "#38bdf8", 160);
        launchEnchantFireworks("🛢️ 두바이유 해상 시추선 설치 완료!!");
        showBanner(`🛢️ [ADMIN] 바다 좌표 (${c.lat.toFixed(4)}, ${c.lng.toFixed(4)})에 두바이유 시추선을 설치했습니다! (1일 3~7만 배럴 · 거래소 매매 가능)`, 6500, "ok");
      };
    }

    const adminRestoreAiBtn = $("adminRestoreAiAtMapCenterBtn");
    if (adminRestoreAiBtn && state.isAdmin) {
      adminRestoreAiBtn.onclick = async () => {
        const c = map.getCenter();
        const t = latLngToTile(c.lat, c.lng, TILE_ZOOM);
        const b = tileToBounds(t.x, t.y, TILE_ZOOM);
        let restoredTerrain = getCachedOrDefaultTerrain(b.key);
        if (restoredTerrain === "SEA") {
          restoredTerrain = "LAND";
          setTileTerrainOverride(b.key, "LAND");
        }
        const freshAi = createTerritoryData(b, {
          ownerId: null,
          ownerName: "AI T1 수비군",
          terrainType: restoredTerrain,
          tier: 1,
          ownedCount: 0
        });
        state.territories[b.key] = freshAi;
        state.structures = state.structures.filter((s) => !(s.tileKey === b.key && s.isAiDefense));
        seedAiCastleDefenses(state, freshAi, [], 0);
        renderTerritoryTile(b.key);
        renderAllStructures();
        ensureTileMonsters(b.key);
        $("empireModal").classList.remove("open");
        updateBannerDefault();
        saveLocal();
        if (state.authenticated && supabase) {
          try { await supabase.rpc("myworld_admin_reset_territory", { p_tile_key: b.key }); } catch (_) {}
        }
        SFX.enchantOk();
        showBanner(`♻️ [ADMIN] 지도 중앙 [${b.key}]에 깨끗한 T1 AI 영지를 복원·생성했습니다!`, 4800, "ok");
      };
    }

    $("empireList").querySelectorAll("[data-admin-weather]").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.adminWeather;
        $("empireModal")?.classList.remove("open");
        weatherFx?.setAdminPreset?.(key);
      };
    });
    $("empireList").querySelectorAll("[data-jump]").forEach((btn) => {
      btn.onclick = () => {
        const t = state.territories[btn.dataset.jump];
        if (!t) return;
        state.pos.lat = t.bounds.centerLat;
        state.pos.lng = t.bounds.centerLng;
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        map.setView([state.pos.lat, state.pos.lng], 15);
        ensurePlayerMarker();
        playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
        ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
        $("empireModal").classList.remove("open");
        updateBannerDefault();
      };
    });

    $("empireModal").classList.add("open");
  }

  // ============================================================
  // Army Summon & Recall (병력·대포·투석기 개별 즉시 소환 / 본진 귀환)
  // ============================================================
  function getMyArmyUnits() {
    return state.structures.filter((s) => s.ownerId === state.userId && isAllyCombatUnit(s.type));
  }

  // 🐉 v0.172: 레이드 보스 근처(300m)에서는 공성 병기·경비대를 레이드용으로 소환 가능
  function getRaidSummonState() {
    const b = activeWorldBoss;
    if (!b || b.status !== "active" || b.lat == null || b.lng == null) return null;
    const dist = distMeters(state.pos.lat, state.pos.lng, b.lat, b.lng);
    if (dist > 300) return null;
    const startMs = b.raid_starts_at ? new Date(b.raid_starts_at).getTime() : 0;
    if (startMs > Date.now()) return { ok: false, error: `⏳ 레이드 개전 ${formatCountdownMmSs(startMs - Date.now())} 전입니다! 개전 후 공성 병기를 소환할 수 있습니다.` };
    const feePaid = Number(b.entry_fee_gold || 0) <= 0 || b.summoner_user_id === state.userId || paidRaidBossIds.has(b.id);
    if (!feePaid) return { ok: false, error: "🎫 먼저 보스를 한 번 공격해 레이드 입장료를 결제한 뒤 공성 병기를 소환할 수 있습니다!" };
    return { ok: true, mode: "raid" };
  }

  function canSummonArmyHere() {
    const raid = getRaidSummonState();
    if (raid) return raid;
    const curKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    const terr = state.territories[curKey];
    if (!terr) {
      return { ok: false, error: "경비대·공성 병기는 사냥에 소환할 수 없습니다! (선전포고 10분 후 공성전 또는 내/동맹 영지 방어 시에만 소환 가능)" };
    }
    const now = Date.now();
    const isMine = terr.ownerId === state.userId;
    const isAllyTerr = isGuildAllyOwner(terr.ownerId);

    // 1) 적 영지 공성: 본인(또는 같은 길드) 선전 포고 후 10분 경과(active) 시에만 소환 가능!
    if (!isMine && !isAllyTerr) {
      const ws = getTerritoryWarStatus(terr);
      if (ws.state !== "none" && !isMyOrGuildWarDeclaration(terr)) {
        return { ok: false, error: `⛔ [${terr.warAttackerName || "타 세력"}]님이 독점 공성 진행 중입니다! (${formatCountdownMmSs(ws.remainMs)} 후 만료)` };
      }
      if (ws.state === "active") return { ok: true, mode: "siege" };
      if (ws.state === "prep") {
        return { ok: false, error: `선전 포고 준비 중(${formatCountdownMmSs(ws.remainMs)} 남음)입니다! 개전 후 병기·경비대를 소환할 수 있습니다.` };
      }
      return { ok: false, error: "경비대·공성 병기는 사냥에 소환할 수 없습니다! 먼저 적 성에 선전 포고 후 10분이 지나야 공성 소환이 가능합니다." };
    }
    // 2) 내 영지 OR 길드(연맹) 동맹 영지 방어: 선전포고·피격 경보·성 체력 감소·적 유저 침입 시 방어 지원군 소환 가능!
    const cLat = terr.castleLat ?? terr.bounds?.centerLat ?? state.pos.lat;
    const cLng = terr.castleLng ?? terr.bounds?.centerLng ?? state.pos.lng;
    const hasIntruder = state.otherPlayers.some(
      (op) => op.user_id !== state.userId && !isGuildAllyOwner(op.user_id) && distMeters(op.last_lat, op.last_lng, cLat, cLng) <= 650
    );
    const hasRecentGuildAlert = isAllyTerr && (state.guildAlerts || []).some(
      (a) => a.tile_key === curKey && (now - new Date(a.created_at).getTime()) < 25 * 60 * 1000
    );
    const underThreat =
      (terr.underAttackUntil && now < terr.underAttackUntil) ||
      (terr.castleHp < terr.castleMaxHp) ||
      hasIntruder ||
      hasRecentGuildAlert ||
      getTerritoryWarStatus(terr).state !== "none";
    if (underThreat) return { ok: true, mode: isAllyTerr ? "ally_defense" : "defense" };
    if (isAllyTerr) {
      return { ok: false, error: "🤝 평화로운 동맹 영지에서는 사냥용으로 병기를 소환할 수 없습니다! (선전포고·침입·공격 경보 시 즉시 방어 지원군 소환 가능)" };
    }
    return { ok: false, error: "평화로운 내 영지에서는 사냥용으로 경비대·공성 병기를 소환할 수 없습니다! (누군가 내 영지를 공격·침입했을 때만 방어용 소환 가능)" };
  }

  function summonUnitToPlayer(unit, idx = 0, silent = false) {
    if (!unit) return { ok: false, costGp: 0 };
    const allow = canSummonArmyHere();
    if (!allow.ok) {
      if (!silent) notifyError(allow.error);
      return { ok: false, costGp: 0 };
    }
    if (unit.isWreck) {
      if (!silent) notifyError("파손된 병기는 먼저 수리한 뒤 소환할 수 있습니다!");
      return { ok: false, costGp: 0 };
    }
    const cs = getCombatStructureStats(unit);
    const summonCost = cs.summonCostGp || Math.max(10, Math.round((STRUCTURE_SPECS[unit.type]?.costGp || 300) * 0.1));
    if (state.gpBalance < summonCost) {
      if (!silent) notifyError(`소환 골드가 부족합니다! (필요: ${summonCost.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
      return { ok: false, costGp: 0 };
    }
    state.gpBalance -= summonCost;
    queueGpDelta(-summonCost);

    if (unit.homeLat === undefined) { unit.homeLat = unit.lat; unit.homeLng = unit.lng; }
    // 🦅 학익진(鶴翼陣, Crane-Wing Formation) 진형 전개!
    // 적 성을 향해 중앙 선봉(경비대)과 좌우 반달 날개(이동식 대포·투석기)로 포위 배치
    const isRaid = allow.mode === "raid";
    const curTileKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    const targetTerr = isRaid ? null : state.territories[state.activeSiegeTileKey || curTileKey];
    const cLat = isRaid ? activeWorldBoss.lat : targetTerr ? (targetTerr.castleLat ?? targetTerr.bounds?.centerLat ?? state.pos.lat) : state.pos.lat;
    const cLng = isRaid ? activeWorldBoss.lng : targetTerr ? (targetTerr.castleLng ?? targetTerr.bounds?.centerLng ?? state.pos.lng) : state.pos.lng;
    const baseAngle = Math.atan2(cLng - state.pos.lng, cLat - state.pos.lat);
    const isRangedSiege = unit.type === "MOBILE_CANNON" || unit.type === "CATAPULT";
    // 좌우 교차 날개 슬롯 (-1, +1, -2, +2, ...)
    const side = idx % 2 === 0 ? 1 : -1;
    const wingRank = Math.floor(idx / 2) + (isRangedSiege ? 1.5 : 0.4);
    const wingSpreadRad = Math.min(1.22, wingRank * 0.28) * side; // 최대 ±70도 반달형 전개
    const arcRadiusDeg = isRangedSiege
      ? (0.00032 + wingRank * 0.00004) // 원거리 공성병기: 좌우 외곽 양익
      : (0.00018 + wingRank * 0.00003); // 근접 경비대: 중앙~내측 포위 날개
    // 학익진의 곡선(중앙이 약간 뒤, 양익이 적 성을 감싸며 전진)
    const forwardCurve = Math.cos(wingSpreadRad) * arcRadiusDeg;
    const lateralSpread = Math.sin(wingSpreadRad) * arcRadiusDeg * 1.25;
    const dirLat = Math.cos(baseAngle);
    const dirLng = Math.sin(baseAngle);
    const perpLat = -dirLng;
    const perpLng = dirLat;
    const targetLat = state.pos.lat + dirLat * forwardCurve + perpLat * lateralSpread;
    const targetLng = state.pos.lng + dirLng * forwardCurve + perpLng * lateralSpread;

    const isHostileSiege = Boolean(targetTerr && targetTerr.ownerId !== state.userId && !isGuildAllyOwner(targetTerr.ownerId));
    if (isHostileSiege && targetTerr) {
      state.activeSiegeTileKey = targetTerr.tileKey;
    }
    unit.summoned = true;
    unit.raidBossId = isRaid ? activeWorldBoss.id : null;
    unit.isSiegeMode = isHostileSiege;
    unit.siegeTargetTileKey = isHostileSiege && targetTerr ? targetTerr.tileKey : null;
    unit.aiRole = isHostileSiege ? "siege" : "guard";
    unit.formation = "crane_wing";
    unit.summonLat = targetLat;
    unit.summonLng = targetLng;
    unit.lat = targetLat;
    unit.lng = targetLng;
    renderSingleStructure(unit);
    spawnBurst(targetLat, targetLng, isRangedSiege ? "#f97316" : "#38bdf8", 74);
    trackMissionProgress("army", 1);
    scheduleBroadcastMySummonedUnits(false);
    return { ok: true, costGp: summonCost };
  }

  function returnUnitToCapital(unit, idx = 0) {
    if (!unit) return;
    const myOwned = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
    const cap = myOwned.find((t) => t.isCapital) || myOwned[0];
    let backLat = unit.homeLat;
    let backLng = unit.homeLng;
    if (cap?.bounds) {
      const cLat = cap.castleLat ?? cap.bounds.centerLat;
      const cLng = cap.castleLng ?? cap.bounds.centerLng;
      const ang = idx * 1.1;
      backLat = cLat + Math.cos(ang) * 0.00022;
      backLng = cLng + Math.sin(ang) * 0.00022;
    }
    unit.summoned = false;
    unit.raidBossId = null;
    unit.isSiegeMode = false;
    unit.aiRole = "guard";
    unit.summonLat = null;
    unit.summonLng = null;
    if (backLat != null && backLng != null) {
      unit.homeLat = backLat;
      unit.homeLng = backLng;
      unit.lat = backLat;
      unit.lng = backLng;
    }
    renderSingleStructure(unit);
    spawnBurst(unit.lat, unit.lng, "#34d399", 52);
    scheduleBroadcastMySummonedUnits(true);
  }

  function openArmyModal() {
    const units = getMyArmyUnits();
    const summonedCnt = units.filter((u) => u.summoned && !u.isWreck).length;
    const readyCnt = units.filter((u) => !u.isWreck).length;
    const repairList = units.filter((u) => getCombatStructureStats(u).repairCostGp > 0);
    const totalRepairCost = repairList.reduce((acc, u) => acc + getCombatStructureStats(u).repairCostGp, 0);

    $("armySummary").innerHTML = `
      보유 전투 병력/공성병기: <strong style="color:#fde047;">${units.length}기</strong> (출전 가능 ${readyCnt}기 · 소환됨 <strong style="color:#38bdf8;">${summonedCnt}기</strong>${repairList.length > 0 ? ` · <strong style="color:#fb923c;">수리 필요 ${repairList.length}기</strong>` : ""})<br>
      <small style="color:#fca5a5;">⚔️ 사냥용 소환 불가 — <strong>선전 포고 10분 경과 후 공성전</strong>, <strong>내 영지가 공격받을 때 방어용</strong>, <strong>🐉 레이드 보스 300m 이내(개전 후·입장료 결제 후)</strong>에서만 소환할 수 있습니다.</small>${getRaidSummonState()?.ok ? `<br><strong style="color:#fde047;">🐉 지금 레이드 보스 근처입니다! 소환한 병력이 보스를 공격하고, 피해는 내 기여도로 집계됩니다.</strong>` : ""}
    `;

    const repAllBtn = $("repairAllArmyBtn");
    if (repAllBtn) {
      repAllBtn.disabled = repairList.length === 0;
      repAllBtn.textContent = repairList.length > 0
        ? `🔧 파손/손상 병기 전체 수리 (${repairList.length}기 · ${totalRepairCost.toLocaleString()} 골드)`
        : "✅ 모든 병기·병력 내구도 100% (수리 불필요)";
      repAllBtn.onclick = () => {
        if (repairList.length === 0) return;
        if (state.gpBalance < totalRepairCost) {
          return notifyError(`전체 수리 골드가 부족합니다! (필요: ${totalRepairCost.toLocaleString()} 골드)`);
        }
        let repaired = 0;
        let spent = 0;
        repairList.forEach((u) => {
          const res = repairCombatStructureById(state, u.id, state.userId);
          if (res.ok) {
            queueGpDelta(-res.costGp, "myworld_repair", "전체 병기 수리");
            repaired++;
            spent += res.costGp;
            renderSingleStructure(u);
          }
        });
        if (repaired > 0) {
          notifySpend(`🔧 파손/손상 병기 ${repaired}기 전체 수리 완료!`, spent, "build");
          updateHUD();
          saveLocal();
          openArmyModal();
        }
      };
    }

    $("armyList").innerHTML = units.length === 0
      ? `<div class="info-box">생산된 경비병·이동식 대포·공성 투석기가 없습니다.<br>내 영지(🏰) 또는 본진(수도)에서 병력과 공성 병기를 생산해 주세요!</div>`
      : units.map((u, idx) => {
          const spec = STRUCTURE_SPECS[u.type] || { icon: "🛡️", name: "병력" };
          const cs = getCombatStructureStats(u);
          const statusTxt = u.isWreck
            ? `<span style="color:#fb923c;">🔧 파손(수리 필요)</span>`
            : u.summoned
              ? `<span style="color:#38bdf8;">📍 내 위치 소환됨</span>`
              : `<span style="color:#86efac;">🏰 본진 대기</span>`;
          const repairBtnHtml = cs.repairCostGp > 0
            ? `<button class="m-mini" style="border-color:#fb923c;color:#fed7aa;background:rgba(249,115,22,0.22);" data-repair-idx="${idx}">🔧 ${cs.repairCostGp}골드</button>`
            : "";
          return `
            <div class="gear-row">
              <div>
                <strong>${spec.icon} ${spec.name} Lv.${cs.level}</strong> · ${statusTxt}<br>
                <small>⚔️ ${cs.dmg} · ❤️ ${Math.round(u.isWreck ? 0 : (u.hp ?? cs.maxHp))}/${cs.maxHp}</small>
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
                ${repairBtnHtml}
                <button class="m-mini" data-summon-idx="${idx}" ${u.isWreck ? "disabled" : ""}>📍 소환 (${cs.summonCostGp}골드)</button>
                <button class="m-mini" style="border-color:#34d399;color:#6ee7b7;background:rgba(16,185,129,0.16);" data-recall-idx="${idx}">🏰 본진</button>
              </div>
            </div>
          `;
        }).join("");

    $("armyList").querySelectorAll("[data-repair-idx]").forEach((btn) => {
      btn.onclick = () => {
        const u = units[Number(btn.dataset.repairIdx)];
        const res = repairCombatStructureById(state, u.id, state.userId);
        if (!res.ok) return notifyError(res.error);
        queueGpDelta(-res.costGp, "myworld_repair", `${STRUCTURE_SPECS[u.type]?.name || "병기"} 수리`);
        renderSingleStructure(u);
        notifySpend(`🔧 [${STRUCTURE_SPECS[u.type]?.name || "병기"}] 수리 완료!`, res.costGp, "build");
        updateHUD();
        saveLocal();
        openArmyModal();
      };
    });

    $("armyList").querySelectorAll("[data-summon-idx]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.summonIdx);
        const u = units[idx];
        const res = summonUnitToPlayer(u, idx, false);
        if (res.ok) {
          notifySpend(`🪖 [${STRUCTURE_SPECS[u.type]?.name || "병력"}] 내 위치 즉시 소환 완료`, res.costGp, "build");
          updateHUD();
          saveLocal();
          openArmyModal();
        }
      };
    });

    $("armyList").querySelectorAll("[data-recall-idx]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.recallIdx);
        const u = units[idx];
        returnUnitToCapital(u, idx);
        SFX.click();
        showBanner(`🏰 [${STRUCTURE_SPECS[u.type]?.name || "병력"}]을(를) 본진으로 귀환시켰습니다.`);
        saveLocal();
        openArmyModal();
      };
    });

    const summonableUnits = units.filter((u) => !u.isWreck);
    const totalSummonCost = summonableUnits.reduce((acc, u) => acc + getCombatStructureStats(u).summonCostGp, 0);
    $("summonAllArmyBtn").textContent = summonableUnits.length > 0
      ? `⚡ 전체 소환 (${totalSummonCost.toLocaleString()} 골드)`
      : "⚡ 전체 내 위치 소환";
    $("summonAllArmyBtn").onclick = () => {
      const allow = canSummonArmyHere();
      if (!allow.ok) return notifyError(allow.error);
      if (summonableUnits.length === 0) return notifyError("소환 가능한 병력이 없습니다!");
      if (state.gpBalance < totalSummonCost) {
        return notifyError(`전체 소환 골드가 부족합니다! (필요: ${totalSummonCost.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
      }
      let okCnt = 0;
      let spent = 0;
      units.forEach((u, i) => {
        if (!u.isWreck) {
          const r = summonUnitToPlayer(u, i, true);
          if (r.ok) { okCnt++; spent += r.costGp; }
        }
      });
      if (okCnt === 0) return notifyError("소환 가능한 병력이 없습니다!");
      notifySpend(`🦅 학익진(鶴翼陣) 진형 전개 완료! (전투 병력 ${okCnt}기 소환)`, spent, "conquer");
      updateHUD();
      saveLocal();
      openArmyModal();
    };

    $("recallAllArmyBtn").onclick = () => {
      state.activeSiegeTileKey = null;
      units.forEach((u, i) => returnUnitToCapital(u, i));
      SFX.click();
      showBanner(`🏰 전체 병력 ${units.length}기를 본진으로 복귀시켰습니다!`);
      saveLocal();
      openArmyModal();
    };

    $("armyModal").classList.add("open");
  }

  // ============================================================
  // GPS Geolocation
  // ============================================================
  function teleportPlayerTo(lat, lng, reasonMsg) {
    state.pos.lat = lat;
    state.pos.lng = lng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    state.pendingTarget = null;
    state.activeSiegeTileKey = null;
    state.gps.lat = lat;
    state.gps.lng = lng;
    state.gps.tileKey = latLngToTile(lat, lng, TILE_ZOOM).key;

    ensurePlayerMarker();
    playerMarker.setLatLng([lat, lng]);
    map.setView([lat, lng], 15);
    ensureSurroundingTerritories(lat, lng);
    updateHUD();
    updateBannerDefault();
    if (isInGpsLocalBuff()) {
      showBanner("⚡ [초보자 꿀팁] 현재 내 실제 GPS 위치 영지에서는 공격력이 2배(×2.0) 적용됩니다! 여기서 사냥·점령해 보세요!", 6500);
    }
    saveLocal();
    if (reasonMsg) {
      SFX.mount();
      showBanner(reasonMsg, 5000);
    }
  }

  let coastalFootholdPromptedThisSession = false;
  let coastalFootholdChecking = false;

  async function claimCoastalFoothold(tileKey) {
    if (!tileKey || !state.authenticated || !supabase || !state.userId) return;
    if (state.player?.coastalFootholdClaimed) {
      notifyError("이미 해안 거점 영지 무료 확보(계정당 1회)를 사용하셨습니다.");
      return;
    }
    if (isTerritoryLimitReached(state.territories, state.userId, state.isAdmin, myIslandApi?.hasIsland?.() ? 1 : 0)) {
      const cnt = getOwnedTerritoryCount(state.territories, state.userId);
      notifyError(`⛔ 일반 유저는 최대 ${MAX_TERRITORIES_PER_USER}개까지만 영지를 보유할 수 있습니다! (현재 ${cnt}/${MAX_TERRITORIES_PER_USER}개)`);
      return;
    }
    const myOwned = Object.values(state.territories).filter((t) => t && t.ownerId === state.userId);
    if (myOwned.some((t) => isSeaAdjacentTerritory(t, state.territories))) {
      notifyError("이미 바다 인접(해안) 영지를 보유하고 있습니다.");
      return;
    }
    // 서버에서 여전히 주인 없는 빈 AI 영지인지 검증
    try {
      const { data: row } = await supabase
        .from("myworld_territories")
        .select("owner_id")
        .eq("tile_key", tileKey)
        .maybeSingle();
      if (row && row.owner_id) {
        notifyError("방금 다른 영주가 이 해안 영지를 차지했습니다. 근처 다른 해안에서 다시 시도해 주세요.");
        return;
      }
    } catch (_) {}

    const cp = parseTileKey(tileKey);
    if (!cp) return;
    if (!state.territories[tileKey]) {
      const b = tileToBounds(cp.x, cp.y, cp.z);
      state.territories[tileKey] = createTerritoryData(b, {
        ownerId: null,
        ownerName: "AI T1 수비군",
        terrainType: "COASTAL",
        tier: 1,
        ownedCount: myOwned.length
      });
    } else {
      state.territories[tileKey].terrainType = "COASTAL";
    }

    const res = applyConquest(state, tileKey, state.userId, state.player?.charName || "영주");
    if (!res) {
      notifyError("해안 거점 영지 확보에 실패했습니다.");
      return;
    }
    res.territory.terrainType = "COASTAL";
    state.player.coastalFootholdClaimed = true;

    try {
      await supabase.rpc("myworld_conquer_territory", {
        p_tile_key: tileKey,
        p_x: res.territory.x,
        p_y: res.territory.y,
        p_terrain: "COASTAL",
        p_center_lat: res.territory.bounds.centerLat,
        p_center_lng: res.territory.bounds.centerLng,
        p_flag_preset: state.player?.flagPreset || "🚩",
        p_flag_image: state.player?.flagImage || null,
        p_owner_name: state.player?.charName || null
      });
    } catch (_) {}

    const cLat = res.territory.castleLat ?? res.territory.bounds.centerLat;
    const cLng = res.territory.castleLng ?? res.territory.bounds.centerLng;
    state.pos.lat = cLat - 0.00018;
    state.pos.lng = cLng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    state.pendingTarget = null;
    state.activeSiegeTileKey = null;
    ensurePlayerMarker();
    playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
    renderTerritoryTile(tileKey);
    ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
    renderAllStructures();
    map.setView([cLat, cLng], 16, { animate: true });
    updateHUD();
    updateBannerDefault();
    saveLocal();
    syncProfileToSupabase().catch(() => {});

    SFX.conquer();
    SFX.enchantOk();
    spawnBurst(cLat, cLng, "#38bdf8", 160);
    launchEnchantFireworks("⚓ 해안 거점 영지 무료 확보 완료!! ⛵");
    showBanner(`⚓ 해안 거점 영지 [${tileKey}] 무료 확보 완료! 이제 ⚓ 무역 항구를 건설하고 범선·해상 무역을 시작해 보세요!`, 8000, "ok");
  }

  async function checkCoastalFootholdOffer(force = false) {
    if (coastalFootholdChecking || (!force && coastalFootholdPromptedThisSession)) return;
    if (!state.authenticated || !supabase || !state.userId || !state.player?.created) return;
    if (state.player.coastalFootholdClaimed) return;
    if (!state.gps?.active || !state.gps?.tileKey) return;

    const myOwned = Object.values(state.territories).filter((t) => t && t.ownerId === state.userId);
    // 이미 수도(영지 1개 이상) 보유 + 해안 영지 0개 + 보유 상한 미도달
    if (myOwned.length === 0) return;
    if (isTerritoryLimitReached(state.territories, state.userId, state.isAdmin, myIslandApi?.hasIsland?.() ? 1 : 0)) return;
    if (myOwned.some((t) => isSeaAdjacentTerritory(t, state.territories))) return;

    const baseTile = parseTileKey(state.gps.tileKey);
    if (!baseTile) return;

    coastalFootholdChecking = true;
    try {
      // GPS 타일 + 8방향 인접 타일의 지형 판별 (공유 DB 캐시 → Overpass)
      const tilesToCheck = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const nx = baseTile.x + dx;
          const ny = baseTile.y + dy;
          const key = `${baseTile.z}:${nx}:${ny}`;
          tilesToCheck.push({ key, x: nx, y: ny, z: baseTile.z, dist2: dx * dx + dy * dy });
        }
      }
      tilesToCheck.sort((a, b) => a.dist2 - b.dist2);

      const terrainMap = new Map();
      await Promise.all(
        tilesToCheck.map(async (tc) => {
          const existingT = state.territories[tc.key]?.terrainType;
          if (existingT && existingT !== "LAND") {
            terrainMap.set(tc.key, existingT);
            return;
          }
          const b = tileToBounds(tc.x, tc.y, tc.z);
          const detected = await classifyTileTerrain(b);
          terrainMap.set(tc.key, detected || "LAND");
        })
      );

      // 바다 인접 해안 영지 후보 선정 (COASTAL이거나 SEA와 인접한 LAND, 미점령 타일만)
      const candidates = [];
      for (const tc of tilesToCheck) {
        const existing = state.territories[tc.key];
        if (existing && existing.ownerId) continue;
        const tt = terrainMap.get(tc.key) || "LAND";
        if (tt === "SEA" || tt === "RIVER" || tt === "LAKE") continue;
        let isSeaAdj = tt === "COASTAL";
        if (!isSeaAdj) {
          for (let dx = -1; dx <= 1 && !isSeaAdj; dx++) {
            for (let dy = -1; dy <= 1 && !isSeaAdj; dy++) {
              if (!dx && !dy) continue;
              const nbKey = `${tc.z}:${tc.x + dx}:${tc.y + dy}`;
              if (terrainMap.get(nbKey) === "SEA" || state.territories[nbKey]?.terrainType === "SEA") {
                isSeaAdj = true;
              }
            }
          }
        }
        if (isSeaAdj) candidates.push(tc);
      }

      if (candidates.length === 0) return;

      // 서버 DB에서도 실제로 주인이 없는 빈 타일인지 확인
      let pickedKey = null;
      try {
        const { data: rows } = await supabase
          .from("myworld_territories")
          .select("tile_key, owner_id")
          .in("tile_key", candidates.map((c) => c.key));
        const taken = new Set((rows || []).filter((r) => r.owner_id).map((r) => r.tile_key));
        const free = candidates.find((c) => !taken.has(c.key));
        if (free) pickedKey = free.key;
      } catch (_) {
        pickedKey = candidates[0].key;
      }

      if (!pickedKey) return;
      coastalFootholdPromptedThisSession = true;

      const limitNote = state.isAdmin
        ? `현재 보유 영지: <strong>${myOwned.length}개</strong> (👑 관리자 무제한)`
        : `현재 보유 영지: <strong>${myOwned.length} / ${MAX_TERRITORIES_PER_USER}개</strong>`;

      showTerritoryAlertModal(
        "⚓ 해안 거점 영지 무료 확보 가능!",
        `<div style="line-height:1.6;">` +
        `현재 내륙 영지만 보유 중이며, <strong>바다 인접 해안 지역</strong>에서 접속하셨습니다!<br>` +
        `<div style="margin:8px 0;padding:9px 10px;border-radius:10px;background:rgba(6,182,212,0.14);border:1px solid rgba(56,189,248,0.45);font-size:12px;">` +
        `<div style="font-weight:900;color:#7dd3fc;margin-bottom:4px;">🌊 해양 콘텐츠 시작 혜택 (계정당 1회)</div>` +
        `• 대상 해안 영지: <strong><code>${pickedKey}</code></strong> (빈 AI 해안 영지)<br>` +
        `• 확보 후 <strong>⚓ 무역 항구 건설 → ⛵ 범선 제작 → 해상 항해·무역</strong>을 바로 시작할 수 있습니다.<br>` +
        `• ${limitNote}` +
        `</div>` +
        `<div style="font-size:11.5px;color:#cbd5e1;">` +
        `💡 닫기를 누르면 소모되지 않으며, 나중에 원하는 다른 해안에서 다시 받을 수 있습니다. (무료 돈나무·금광은 최초 수도 전용이므로 미지급)` +
        `</div>` +
        `</div>`,
        pickedKey,
        { isCoastalFootholdClaim: true, btnLabel: "⚓ 해안 거점 영지 무료 확보 (계정당 1회)" }
      );
    } finally {
      coastalFootholdChecking = false;
    }
  }

  function syncRealGPS(centerMap = false) {
    if (!navigator.geolocation) {
      if (centerMap) {
        const c = map.getCenter();
        teleportPlayerTo(c.lat, c.lng, "📍 GPS 미지원 환경 — 현재 지도 중앙으로 캐릭터를 즉시 이동(탈출)했습니다!");
      }
      return;
    }
    if (centerMap) showBanner("📡 실제 내 GPS 위치를 불러와 캐릭터를 이동 중...", 4000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        state.gps.lat = lat;
        state.gps.lng = lng;
        state.gps.tileKey = latLngToTile(lat, lng, TILE_ZOOM).key;
        state.gps.active = true;

        const ownedCount = Object.values(state.territories).filter((t) => t.ownerId === state.userId).length;
        if (centerMap || ownedCount === 0) {
          teleportPlayerTo(lat, lng, "📍 실제 내 GPS 위치로 즉시 이동 완료! 이 영지 내에서 전투력 2배 버프가 적용됩니다.");
        } else {
          // 수도(본진) 함락 시 남은 내 영지가 있으면 자동으로 새 수도(천도) 지정!
        const myOwned = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
        if (myOwned.length > 0 && !myOwned.some((t) => t.isCapital)) {
          const nextCap = myOwned.sort((a, b) => (a.conqueredAt || 0) - (b.conqueredAt || 0))[0];
          nextCap.isCapital = true;
          saveLocal();
          showBanner(`👑 기존 수도가 함락되어 영지 [${nextCap.tileKey}]로 자동 천도(새 본진 지정)되었습니다!`, 6000);
        }
        ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
          updateHUD();
          updateBannerDefault();
        }
        checkCoastalFootholdOffer(Boolean(centerMap));
      },
      () => {
        if (centerMap) {
          const c = map.getCenter();
          teleportPlayerTo(c.lat, c.lng, "📡 GPS 권한이 차단되어 현재 지도 화면 중앙으로 캐릭터를 즉시 이동(탈출)했습니다!");
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
    );
  }

  // ============================================================
  // Wire UI Buttons
  // ============================================================
  $("openRpgBtn").onclick = () => openRpgModal("stats");
  $("closeRpgBtn").onclick = () => $("rpgModal").classList.remove("open");
  document.querySelectorAll(".rpg-tab").forEach((b) => {
    b.onclick = () => openRpgModal(b.dataset.tab);
  });

  $("openTerrBtn").onclick = () => openTerritoryModal();
  $("closeTerrBtn").onclick = () => $("terrModal").classList.remove("open");

  $("openEmpireBtn").onclick = () => openEmpireModal();
  $("closeEmpireBtn").onclick = () => $("empireModal").classList.remove("open");
  $("closeStructDetailBtn").onclick = () => $("structDetailModal").classList.remove("open");
  $("closeAlertBtn").onclick = () => $("alertModal").classList.remove("open");
  $("alertJumpBtn").onclick = () => {
    $("alertModal").classList.remove("open");
    if (!alertModalTileKey) return;
    if (alertModalWarpOpts?.isCoastalFootholdClaim) {
      claimCoastalFoothold(alertModalTileKey);
      return;
    }
    if (alertModalWarpOpts?.isStarterWelcome) {
      const t = state.territories[alertModalTileKey];
      if (t?.bounds) {
        const cLat = t.castleLat ?? t.bounds.centerLat;
        const cLng = t.castleLng ?? t.bounds.centerLng;
        map.setView([cLat, cLng], 17, { animate: true });
        spawnBurst(cLat, cLng, "#facc15", 140);
        SFX.conquer();
      }
      return;
    }
    if (alertModalWarpOpts?.isGuildWarp) {
      warpToGuildTerritory(alertModalTileKey, alertModalWarpOpts.lat ?? null, alertModalWarpOpts.lng ?? null, {
        isSiegeRally: Boolean(alertModalWarpOpts.isSiegeRally),
        label: alertModalWarpOpts.label || ""
      });
      return;
    }
    const t = state.territories[alertModalTileKey];
    if (t?.bounds) {
      map.setView([t.castleLat ?? t.bounds.centerLat, t.castleLng ?? t.bounds.centerLng], 15);
    }
  };

  function clearCombatOnRevive() {
    state.isDead = false;
    try { oceanVoyageApi?.forceDisembark?.(true); } catch (_) {}
    state.reviveShieldUntil = Date.now() + 5000; // 5초 부활 무적 보호막
    state.inCombatUntil = 0;
    state.activeSiegeTileKey = null;
    state.pendingTarget = null;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    state.pos.anim = "idle";
    state.monsters.forEach((m) => { m.aggro = false; m.siegeAggro = false; });
    state.structures.forEach((s) => { s.aggro = false; });
  }

  function findSafeRevivePoint() {
    // 1순위: 내 본진(수도) 또는 내가 소유한 영지 성 옆 안전지대
    const myOwned = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
    const homeTerr = myOwned.find((t) => t.isCapital) || myOwned[0];
    if (homeTerr?.bounds) {
      const cLat = homeTerr.castleLat ?? homeTerr.bounds.centerLat;
      const cLng = homeTerr.castleLng ?? homeTerr.bounds.centerLng;
      return { lat: cLat - 0.00018, lng: cLng, label: homeTerr.isCapital ? "내 본진(수도) 안전지대" : `내 영지(${homeTerr.tileKey}) 안전지대` };
    }
    // 2순위: 보유 영지가 없으면 현재/GPS 타일의 4개 외곽 모서리 중 적/몬스터에서 가장 먼 안전지대 선택
    const refKey = state.gps?.tileKey || latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    const terr = state.territories[refKey];
    if (terr?.bounds) {
      const b = terr.bounds;
      const dLat = (b.north - b.south) * 0.08;
      const dLng = (b.east - b.west) * 0.08;
      const corners = [
        { lat: b.south + dLat, lng: b.west + dLng },
        { lat: b.south + dLat, lng: b.east - dLng },
        { lat: b.north - dLat, lng: b.west + dLng },
        { lat: b.north - dLat, lng: b.east - dLng }
      ];
      let best = corners[0];
      let bestMinDist = -1;
      corners.forEach((pt) => {
        let minThreat = Infinity;
        state.monsters.forEach((m) => { if (!m.dead) minThreat = Math.min(minThreat, distMeters(pt.lat, pt.lng, m.lat, m.lng)); });
        state.structures.forEach((s) => { if (s.ownerId !== state.userId && !s.isWreck) minThreat = Math.min(minThreat, distMeters(pt.lat, pt.lng, s.lat, s.lng)); });
        state.otherPlayers.forEach((op) => { if (op.last_lat && op.last_lng) minThreat = Math.min(minThreat, distMeters(pt.lat, pt.lng, op.last_lat, op.last_lng)); });
        if (minThreat > bestMinDist) { bestMinDist = minThreat; best = pt; }
      });
      return { lat: best.lat, lng: best.lng, label: "영지 외곽 안전지대" };
    }
    return { lat: state.pos.lat, lng: state.pos.lng, label: "안전지대" };
  }

  // 사망 모달 부활 버튼 (마정석 10개 즉시 부활 vs 무료 안전지대 귀환 부활)
  $("reviveStoneBtn").onclick = () => {
    if (!state.player) return;
    if ((state.player.consumables.magicStone || 0) < 10) return showBanner("💎 마정석이 부족합니다 (10개 필요)");
    if (royalConvoyApi?.blocksStoneRevive?.()) return showBanner("👑 진상품 습격 중 즉시 부활은 하루 1번만 가능합니다. 안전지대 귀환 부활을 이용하세요! (이후 관전)");
    royalConvoyApi?.onStoneRevive?.();
    state.player.consumables.magicStone -= 10;
    const d = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    state.player.hp = d.maxHp;
    state.player.mp = d.maxMp;
    clearCombatOnRevive();
    $("deathModal").classList.remove("open");
    SFX.heal();
    spawnBurst(state.pos.lat, state.pos.lng, "#38bdf8", 130);
    showBanner("💎 마정석 10개로 제자리 즉시 부활했습니다! (HP/MP 100% · 5초 보호 무적)");
    updateHUD();
    saveLocal();
    syncLiveMultiplayerPresence(true, true);
  };

  $("reviveRetreatBtn").onclick = () => {
    if (!state.player) return;
    const d = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    state.player.hp = Math.round(d.maxHp * 0.8);
    state.player.mp = Math.round(d.maxMp * 0.8);
    clearCombatOnRevive();
    const safePt = findSafeRevivePoint();
    state.pos.lat = safePt.lat;
    state.pos.lng = safePt.lng;
    // 부활 안전지대 반경 115m 내 몬스터 즉시 밀어내기 및 어그로 해제
    const safeTileKey = latLngToTile(safePt.lat, safePt.lng, TILE_ZOOM).key;
    state.monsters.forEach((m) => {
      if (m.dead) return;
      if (!Number.isFinite(m.hp) || m.hp <= 0) {
        killMonster(m);
        return;
      }
      if (distMeters(safePt.lat, safePt.lng, m.lat, m.lng) < CASTLE_SAFE_RADIUS_M + 15) {
        const pushed = pushOutsideCastleSafeZone(m.lat, m.lng, m.tileKey || safeTileKey, CASTLE_SAFE_RADIUS_M + 20);
        m.lat = pushed.lat;
        m.lng = pushed.lng;
        m.homeLat = pushed.lat;
        m.homeLng = pushed.lng;
        m.aggro = false;
        const mk = monsterMarkers.get(m.id);
        if (mk) mk.setLatLng([m.lat, m.lng]);
      }
    });
    if (playerMarker) playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
    map.panTo([state.pos.lat, state.pos.lng], { animate: true });
    ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
    $("deathModal").classList.remove("open");
    SFX.heal();
    spawnBurst(state.pos.lat, state.pos.lng, "#34d399", 130);
    showBanner(`🛡️ [${safePt.label}]에서 안전 부활했습니다! (HP/MP 80% · 5초 보호 무적)`, 5000);
    updateHUD();
    saveLocal();
    syncLiveMultiplayerPresence(true, true);
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      keepaliveFlushGpExit(false);
      syncProfileToSupabase();
    }
  });
  window.addEventListener("pagehide", () => {
    keepaliveFlushGpExit(true);
    syncProfileToSupabase();
  });
  const exitHubBtn = $("exitHubBtn");
  if (exitHubBtn) {
    exitHubBtn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      showFrontToast("🪙 골드 거래기록 정산 중...", "info", 2000);
      await Promise.allSettled([flushGpDeltaToDb(true, true), syncProfileToSupabase()]);
      window.location.href = exitHubBtn.getAttribute("href") || "../games.html";
    });
  }
  const topMypageBtn = $("topMypageBtn");
  if (topMypageBtn) {
    topMypageBtn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      showFrontToast("👤 마이페이지 이동 전 골드 정산 중...", "info", 2000);
      saveLocal();
      await Promise.allSettled([flushGpDeltaToDb(true, true), syncProfileToSupabase()]);
      window.location.href = topMypageBtn.getAttribute("href") || "../mypage.html";
    });
  }

  // ============================================================
  // Global Gear Marketplace & Live Trade Ad Broadcast (글로벌 장비 거래소)
  // ============================================================
  let activeMarketTab = "browse";
  let marketListings = [];
  let marketInitialized = false;
  let marketSellSelectedUid = null;
  let globalAdHideTimer = null;
  const seenMarketIds = new Set();
  const notifiedSoldIds = new Set();

  function escHtmlMarket(str) {
    return String(str || "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
  }

  function showGlobalTradeAd(listing) {
    if (!listing) return;
    const bar = $("globalAdBar");
    const txt = $("globalAdTxt");
    if (!bar || !txt) return;
    const isCons = listing.slot === "cons";
    const qty = Math.max(1, Number(listing.item_qty || 1));
    const qtyTag = (isCons || qty > 1) ? ` ×${qty.toLocaleString()}개` : "";
    const enchTag = !isCons && Number(listing.enchant || 0) > 0 ? ` +${listing.enchant}` : "";
    const msgPart = listing.ad_message ? ` "${listing.ad_message}"` : "";
    txt.textContent = `📢 [글로벌 광고] ${listing.seller_name}:${msgPart} — ${listing.item_icon || "⚔️"} ${listing.item_name}${enchTag}${qtyTag} (${Number(listing.price_gp || 0).toLocaleString()} 골드)`;
    bar.classList.add("open");
    SFX.drop();
    if (globalAdHideTimer) clearTimeout(globalAdHideTimer);
    globalAdHideTimer = setTimeout(() => {
      bar.classList.remove("open");
    }, 10500);
  }

  function updateMarketBadge() {
    const b = $("marketBadge");
    if (!b) return;
    const cnt = marketListings.length;
    b.textContent = cnt;
    b.style.display = cnt > 0 ? "grid" : "none";
  }

  async function fetchGlobalMarketListings(announceNew = true) {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from("myworld_gear_market")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(50);
      if (!error && Array.isArray(data)) {
        if (marketInitialized && announceNew) {
          const newest = data.find((r) => !seenMarketIds.has(r.id));
          if (newest) showGlobalTradeAd(newest);
        }
        data.forEach((r) => seenMarketIds.add(r.id));
        marketListings = data;
        marketInitialized = true;
        updateMarketBadge();
        if ($("marketModal")?.classList.contains("open") && activeMarketTab === "browse") {
          renderMarketModalBody();
        }
      }

      // 내가 등록한 매물이 다른 유저에게 팔렸는지 확인 → 골드 동기화 + 알림!
      if (state.authenticated && state.userId && state.userId !== "local_player") {
        const { data: soldRows } = await supabase
          .from("myworld_gear_market")
          .select("*")
          .eq("seller_user_id", state.userId)
          .eq("status", "sold")
          .order("sold_at", { ascending: false })
          .limit(10);
        if (Array.isArray(soldRows)) {
          let newlySold = null;
          soldRows.forEach((r) => {
            if (!notifiedSoldIds.has(r.id)) {
              notifiedSoldIds.add(r.id);
              if (marketInitialized) newlySold = r;
            }
          });
          if (newlySold) {
            const { data: pGold } = await supabase
              .from("myworld_players")
              .select("gold_balance")
              .eq("user_id", state.userId)
              .maybeSingle();
            if (pGold && typeof pGold.gold_balance === "number") {
              state.gpBalance = Number(pGold.gold_balance);
            }
            SFX.enchantOk();
            const isConsSold = newlySold.slot === "cons";
            const soldQty = Math.max(1, Number(newlySold.item_qty || 1));
            const qtyTag = (isConsSold || soldQty > 1) ? ` ×${soldQty.toLocaleString()}개` : "";
            const enchTag = !isConsSold && Number(newlySold.enchant || 0) > 0 ? ` +${newlySold.enchant}` : "";
            showBanner(`💰 [글로벌 매각 완료!] ${newlySold.buyer_name || "구매자"}님이 내 ${newlySold.item_name}${enchTag}${qtyTag}을(를) ${Number(newlySold.price_gp).toLocaleString()} 골드에 구매했습니다!`, 6500, "ok");
            updateHUD();
            saveLocal();
          }
        }
      }
    } catch (_) {}
  }

  let territoryMarketListings = [];
  async function fetchTerritoryMarketListings() {
    if (!state.authenticated || !supabase) {
      territoryMarketListings = [];
      return;
    }
    try {
      const { data, error } = await supabase
        .from("myworld_territory_market")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(60);
      if (!error && Array.isArray(data)) {
        territoryMarketListings = data;
      }
    } catch (_) {}
  }

  function formatTerritoryMarketSummaryBadges(item) {
    const sum = (item && typeof item.summary === "object") ? item.summary : {};
    const badges = [];
    if (item.asset_kind === "island") {
      badges.push("🏝️ 바다 개인섬");
      if (sum.windmill) badges.push("⚡ 풍력발전소");
      if (sum.ranch) badges.push("🦞 바다목장");
      return badges.join(" · ");
    }
    const tMeta = TERRAIN_META[sum.terrainType || "LAND"] || TERRAIN_META.LAND;
    badges.push(`${tMeta.icon} ${tMeta.label}`);
    badges.push(`🏰 Lv.${sum.castleLevel || 1}`);
    const st = (sum.structures && typeof sum.structures === "object") ? sum.structures : {};
    const labelMap = {
      OIL_RIG: "🛢️시추선",
      CORN_FARM: "🌽옥수수농장",
      WINDMILL: "🌬️풍차",
      HARBOR: "⚓항구",
      TREE: "🌳돈나무",
      MINE: "⛏️금광",
      CATHEDRAL: "⛪성당",
      NIGHTCLUB: "🪩클럽",
      ARCHER: "🏹아처",
      CANNON: "💣캐논"
    };
    Object.entries(labelMap).forEach(([k, lbl]) => {
      const n = Number(st[k] || 0);
      if (n > 0) badges.push(`${lbl}×${n}`);
    });
    return badges.join(" · ");
  }

  function renderMarketModalBody() {
    const body = $("marketModalBody");
    if (!body) return;
    const p = state.player;

    if (activeMarketTab === "territory") {
      const myTiles = Object.values(state.territories).filter((t) => t && t.ownerId === state.userId);
      const myIsl = myIslandApi?.getIsland?.() || null;
      const totalOwned = myTiles.length + (myIsl ? 1 : 0);
      const myCornKg = Math.max(0, Math.floor(Number(p?.cornKg || 0)));
      const myOilBbl = Math.max(0, Math.floor(Number(p?.dubaiOilBbl || 0)));
      const limitTag = state.isAdmin
        ? `보유 영지·섬: <strong>${totalOwned}개</strong> (👑 관리자 무제한)`
        : `보유 영지·섬: <strong style="color:${totalOwned >= MAX_TERRITORIES_PER_USER ? "#fca5a5" : "#fde047"};">${totalOwned} / ${MAX_TERRITORIES_PER_USER}개</strong> (마이 아일랜드 포함)`;

      const topHtml = `
        <div class="info-box" style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>🏝️ <strong>영지 · 바다 개인섬 · 시추선 거래소</strong> (설치 시설 일괄 이전 · 구매 즉시 워프)</span>
            <button class="m-mini" id="refreshTerrMktBtn" type="button">🔄 새로고침</button>
          </div>
          <div style="margin-top:4px;font-size:11.5px;color:#cbd5e1;">${limitTag}</div>
        </div>
        <div class="info-box" style="margin-bottom:10px;border-color:rgba(250,204,21,0.45);background:rgba(250,204,21,0.08);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div style="font-size:12px;line-height:1.5;">
            🌽 보유 옥수수: <strong style="color:#fef08a;">${myCornKg.toLocaleString()} kg</strong> · 🛢️ 보유 두바이유: <strong style="color:#7dd3fc;">${myOilBbl.toLocaleString()} 배럴</strong><br>
            <small style="color:#cbd5e1;">원자재·농산물 거래소 구축 예정 — 추후 골드로 판매 가능</small>
          </div>
          <div style="display:flex;gap:5px;">
            <button class="m-mini" id="terrMktCornHarvestBtn" type="button" style="border-color:#facc15;color:#fef08a;">🌽 수확</button>
            <button class="m-mini" id="terrMktOilHarvestBtn" type="button" style="border-color:#38bdf8;color:#bae6fd;">🛢️ 수확</button>
          </div>
        </div>
      `;

      const listHtml = !territoryMarketListings.length
        ? `<div class="info-box" style="text-align:center;color:#94a3b8;margin-bottom:10px;">현재 등록된 영지·섬 매물이 없습니다. 아래에서 내 영지나 바다 개인섬을 등록해 보세요!</div>`
        : territoryMarketListings.map((l) => {
            const isMine = l.seller_user_id === state.userId;
            const badges = formatTerritoryMarketSummaryBadges(l);
            const coordStr = (Number.isFinite(Number(l.lat)) && Number.isFinite(Number(l.lng)) && (l.lat !== 0 || l.lng !== 0))
              ? `${Number(l.lat).toFixed(4)}, ${Number(l.lng).toFixed(4)}`
              : (l.tile_key || "-");
            const adLine = l.ad_message
              ? `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.35);color:#bae6fd;font-size:0.75rem;">📢 "${escHtmlMarket(l.ad_message)}"</div>`
              : "";
            return `
              <div class="gear-row" style="align-items:flex-start;flex-direction:column;gap:6px;border-color:${l.asset_kind === "island" ? "rgba(56,189,248,0.5)" : "rgba(250,204,21,0.38)"};">
                <div style="width:100%;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div>
                    <strong>${l.asset_kind === "island" ? "🏝️" : "🏰"} ${escHtmlMarket(l.title || l.tile_key || "영지")}</strong>
                    <small style="color:#94a3b8;"> · 판매자: ${escHtmlMarket(l.seller_name || "영주")}</small><br>
                    <small style="color:#6ee7b7;">${badges}</small><br>
                    <small style="color:#7dd3fc;">📍 ${coordStr}</small>
                    ${adLine}
                  </div>
                  <div style="text-align:right;white-space:nowrap;">
                    <div style="font-weight:900;color:#fde047;font-size:0.95rem;">🪙 ${Number(l.price_gp || 0).toLocaleString()}</div>
                    <small style="color:#94a3b8;">골드</small>
                  </div>
                </div>
                <div style="width:100%;display:flex;gap:6px;">
                  <button class="m-mini" data-tm-view="${l.id}" type="button" style="flex:1;">🗺️ 위치 보기</button>
                  ${isMine
                    ? `<button class="m-mini" data-tm-cancel="${l.id}" type="button" style="flex:1;border-color:#ef4444;color:#fca5a5;">❌ 매물 취소</button>`
                    : `<button class="m-mini" data-tm-buy="${l.id}" type="button" style="flex:1.4;background:rgba(16,185,129,0.25);border-color:#10b981;color:#6ee7b7;font-weight:900;">💰 구매 &amp; 즉시 워프</button>`}
                </div>
              </div>
            `;
          }).join("");

      const sellOptions = [];
      myTiles.forEach((t) => {
        // 👑 수도(본진) 영지는 관리자 포함 누구도 거래소 매물로 등록 불가 (실수 매각 원천 차단)
        if (t.isCapital) return;
        const sc = state.structures.filter((s) => s.tileKey === t.tileKey && !s.isAiDefense).length;
        const cf = state.structures.filter((s) => s.tileKey === t.tileKey && s.type === "CORN_FARM").length;
        const or = state.structures.filter((s) => s.tileKey === t.tileKey && s.type === "OIL_RIG").length;
        const cLat = t.castleLat ?? t.bounds?.centerLat ?? 0;
        const cLng = t.castleLng ?? t.bounds?.centerLng ?? 0;
        sellOptions.push({
          val: `territory|${t.tileKey}`,
          label: `${or > 0 ? "🛢️ " : cf > 0 ? "🌽 " : "🏰 "}${t.cityName || t.tileKey} [${cLat.toFixed(2)}, ${cLng.toFixed(2)}] (시설 ${sc}개${or > 0 ? ` · 🛢️시추선 ${or}` : ""}${cf > 0 ? ` · 🌽농장 ${cf}` : ""})`,
          lat: cLat,
          lng: cLng,
          title: t.cityName || `영지 ${t.tileKey}`
        });
      });
      if (myIsl) {
        sellOptions.push({
          val: `island|MY_ISLAND`,
          label: `🏝️ 바다 개인섬 (마이 아일랜드${myIsl.windmill ? " · ⚡풍력" : ""}${myIsl.ranch ? " · 🦞바다목장" : ""})`,
          lat: Number(myIsl.lat || 0),
          lng: Number(myIsl.lng || 0),
          title: "🏝️ 바다 개인섬 (마이 아일랜드)"
        });
      }

      const sellFormHtml = `
        <div style="margin-top:10px;padding:10px;border-radius:12px;background:rgba(15,23,42,0.75);border:1px solid rgba(250,204,21,0.35);">
          <div style="font-weight:900;color:#fde047;margin-bottom:6px;">📢 내 영지 · 바다 개인섬 매물 등록</div>
          ${sellOptions.length === 0
            ? `<div style="font-size:12px;color:#94a3b8;">등록 가능한 영지 또는 바다 개인섬이 없습니다.</div>`
            : `
              <select id="terrMktSelect" class="input-box" style="margin-bottom:6px;">
                <option value="">-- 매각할 영지·섬을 직접 선택하세요 (수도 제외) --</option>
                ${sellOptions.map((o) => `<option value="${escHtmlMarket(o.val)}">${escHtmlMarket(o.label)}</option>`).join("")}
              </select>
              <input type="text" id="terrMktTitle" class="input-box" placeholder="매물 이름 (선택 · 비우면 기본 이름 사용)" maxlength="40" style="margin-bottom:6px;" />
              <input type="number" id="terrMktPrice" class="input-box" placeholder="판매 가격 (골드 · 예: 500000)" min="100" max="100000000000" value="500000" style="margin-bottom:6px;" />
              <input type="text" id="terrMktAd" class="input-box" placeholder="홍보 문구 (예: 옥수수 농장 2개 포함 특급 영지!)" maxlength="100" style="margin-bottom:8px;" />
              <button class="m-btn gold" id="submitTerrMktBtn" type="button" style="margin-top:0;">📢 영지·섬 거래소 매물 등록 (설치 시설 포함)</button>
            `}
        </div>
      `;

      body.innerHTML = topHtml + listHtml + sellFormHtml;

      const refBtn = $("refreshTerrMktBtn");
      if (refBtn) refBtn.onclick = async () => { await fetchTerritoryMarketListings(); renderMarketModalBody(); };

      const cornBtn = $("terrMktCornHarvestBtn");
      if (cornBtn) cornBtn.onclick = async () => { await syncCornFarmHarvest(true); renderMarketModalBody(); };
      const oilBtn = $("terrMktOilHarvestBtn");
      if (oilBtn) oilBtn.onclick = async () => { await syncOilRigHarvest(true); renderMarketModalBody(); };

      body.querySelectorAll("[data-tm-view]").forEach((btn) => {
        btn.onclick = () => {
          const item = territoryMarketListings.find((x) => x.id === btn.dataset.tmView);
          if (!item) return;
          let lat = Number(item.lat || 0), lng = Number(item.lng || 0);
          if ((!lat && !lng) && item.tile_key) {
            const tp = parseTileKey(item.tile_key);
            if (tp) { const b = tileToBounds(tp.x, tp.y, tp.z); lat = b.centerLat; lng = b.centerLng; }
          }
          if (!lat && !lng) return notifyError("이 매물의 위치 좌표 정보가 없습니다.");
          $("marketModal")?.classList.remove("open");
          jumpMapToCoords(lat, lng, false);
        };
      });

      body.querySelectorAll("[data-tm-cancel]").forEach((btn) => {
        btn.onclick = async () => {
          if (!state.authenticated || !supabase) return;
          btn.disabled = true;
          const { data, error } = await supabase.rpc("myworld_cancel_territory_listing", { p_listing_id: btn.dataset.tmCancel });
          if (error || !data?.ok) {
            btn.disabled = false;
            return notifyError(data?.error || error?.message || "매물 취소에 실패했습니다.");
          }
          showBanner("매물 등록을 취소했습니다.", 3500, "ok");
          await fetchTerritoryMarketListings();
          renderMarketModalBody();
        };
      });

      body.querySelectorAll("[data-tm-buy]").forEach((btn) => {
        btn.onclick = async () => {
          if (!state.authenticated || !supabase) return notifyError("로그인 후 이용할 수 있습니다.");
          const item = territoryMarketListings.find((x) => x.id === btn.dataset.tmBuy);
          if (!item) return;
          if (!confirm(`"${item.title || item.tile_key}"을(를) ${Number(item.price_gp || 0).toLocaleString()} 골드에 구매하고 즉시 워프할까요?\n(설치된 모든 시설이 내 소유로 이전됩니다)`)) return;
          btn.disabled = true;
          const { data, error } = await supabase.rpc("myworld_buy_territory_listing", {
            p_listing_id: item.id,
            p_buyer_name: p?.charName || "영주"
          });
          if (error || !data?.ok) {
            btn.disabled = false;
            return notifyError(data?.error || error?.message || "매물 구매에 실패했습니다.");
          }
          if (typeof data.new_gp_balance === "number") {
            state.gpBalance = Number(data.new_gp_balance);
          }
          $("marketModal")?.classList.remove("open");
          await syncPublicTerritoriesAndAlerts();
          await myIslandApi?.reload?.();

          let wLat = Number(data.lat || 0);
          let wLng = Number(data.lng || 0);
          if ((!wLat && !wLng) && data.tile_key) {
            const tp = parseTileKey(data.tile_key);
            if (tp) { const b = tileToBounds(tp.x, tp.y, tp.z); wLat = b.centerLat; wLng = b.centerLng; }
          }
          if (wLat || wLng) {
            state.pos.lat = wLat;
            state.pos.lng = wLng;
            state.pos.targetLat = null;
            state.pos.targetLng = null;
            state.pendingTarget = null;
            state.activeSiegeTileKey = null;
            ensurePlayerMarker();
            playerMarker.setLatLng([wLat, wLng]);
            map.setView([wLat, wLng], 16, { animate: true });
            ensureSurroundingTerritories(wLat, wLng);
            spawnBurst(wLat, wLng, "#facc15", 160);
          }
          renderAllStructures();
          updateHUD();
          updateBannerDefault();
          saveLocal();
          SFX.conquer();
          SFX.enchantOk();
          launchEnchantFireworks(`🎉 [${data.title || "새 영지"}] 거래소 매입 · 즉시 워프 완료!!`);
          showBanner(`🏝️ [${data.title || data.tile_key}] 구매 완료! (-${Number(data.price_gp || 0).toLocaleString()} 골드 · 시설 ${Number(data.transferred_structures || 0)}개 포함 이전 · 즉시 워프)`, 7000, "ok");
        };
      });

      const subBtn = $("submitTerrMktBtn");
      if (subBtn) {
        subBtn.onclick = async () => {
          if (!state.authenticated || !supabase) return notifyError("로그인 후 이용할 수 있습니다.");
          const selVal = $("terrMktSelect")?.value || "";
          if (!selVal) return notifyError("매각할 영지 또는 바다 개인섬을 먼저 목록에서 선택해 주세요!");
          const [kind, key] = selVal.split("|");
          const opt = sellOptions.find((o) => o.val === selVal);
          const priceGp = Math.floor(Number($("terrMktPrice")?.value || 0));
          if (!Number.isFinite(priceGp) || priceGp < 100) return notifyError("판매 가격은 최소 100 골드 이상이어야 합니다.");
          const title = ($("terrMktTitle")?.value || "").trim() || opt?.title || "";
          const adMsg = ($("terrMktAd")?.value || "").trim();
          const coordText = opt ? `${Number(opt.lat || 0).toFixed(4)}, ${Number(opt.lng || 0).toFixed(4)}` : "-";
          if (!confirm(`아래 영지/섬을 거래소에 등록할까요?\n\n• 대상: ${opt?.label || title}\n• 타일/좌표: ${kind === "territory" ? key : "마이 아일랜드"} (${coordText})\n• 판매 가격: ${priceGp.toLocaleString()} 골드\n• 표시 제목: ${title}`)) return;
          subBtn.disabled = true;
          const { data, error } = await supabase.rpc("myworld_list_territory_for_sale", {
            p_asset_kind: kind,
            p_tile_key: kind === "territory" ? key : null,
            p_price_gp: priceGp,
            p_title: title,
            p_ad_message: adMsg,
            p_summary: { lat: opt?.lat || 0, lng: opt?.lng || 0 }
          });
          if (error || !data?.ok) {
            subBtn.disabled = false;
            return notifyError(data?.error || error?.message || "매물 등록에 실패했습니다.");
          }
          SFX.enchantOk();
          showBanner(`📢 [${title}] 거래소 매물 등록 완료! (${priceGp.toLocaleString()} 골드)`, 5500, "ok");
          await fetchTerritoryMarketListings();
          renderMarketModalBody();
        };
      }
      return;
    }

    if (activeMarketTab === "browse") {
      const headerHtml = `
        <div class="info-box" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span>🌍 전 세계 유저가 광고·등록한 실시간 매물 (<strong>${marketListings.length}건</strong> · 장비·소모품)</span>
          <button class="m-mini" id="refreshMarketBtn" type="button">🔄 새로고침</button>
        </div>
      `;
      if (!marketListings.length) {
        body.innerHTML = `${headerHtml}<div class="info-box" style="text-align:center;color:#94a3b8;">아직 등록된 글로벌 매물이 없습니다.<br><strong>📢 내 물품 광고·등록</strong> 탭에서 원하는 개수·골드로 첫 매물을 올려보세요!</div>`;
      } else {
        body.innerHTML = headerHtml + marketListings.map((l) => {
          const isMine = l.seller_user_id === state.userId;
          const isCons = l.slot === "cons";
          const qty = Math.max(1, Number(l.item_qty || 1));
          const st = isCons ? null : getItemEffectiveStats({ itemId: l.item_id, enchant: Number(l.enchant || 0) });
          const enchBadge = !isCons && Number(l.enchant || 0) > 0 ? `<span style="color:#fde047;font-weight:900;">+${l.enchant}</span>` : "";
          const qtyBadge = (isCons || qty > 1) ? `<span style="color:#67e8f9;font-weight:900;">×${qty.toLocaleString()}개</span>` : "";
          const unitPrice = qty > 1 ? Math.round(Number(l.price_gp || 0) / qty) : Number(l.price_gp || 0);
          const subStat = isCons
            ? `<small style="color:#67e8f9;">소모품 · 개당 약 ${unitPrice.toLocaleString()} 골드</small>`
            : `<small style="color:#6ee7b7;">ATK +${st.atk} · DEF +${st.def} · HP +${st.hp}</small>`;
          const adLine = l.ad_message
            ? `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:rgba(168,85,247,0.18);border:1px solid rgba(192,132,252,0.35);color:#f5d0fe;font-size:0.75rem;">📢 "${escHtmlMarket(l.ad_message)}"</div>`
            : "";
          return `
            <div class="gear-row" style="align-items:flex-start;gap:8px;">
              <div style="flex:1;min-width:0;">
                <strong>${escHtmlMarket(l.item_icon || "⚔️")} ${escHtmlMarket(l.item_name)} ${enchBadge} ${qtyBadge}</strong>
                <small style="color:#94a3b8;"> · 판매자: ${escHtmlMarket(l.seller_name)}</small><br>
                ${subStat}
                ${adLine}
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
                <strong style="color:#fde047;font-size:0.84rem;">🪙 ${Number(l.price_gp).toLocaleString()} 골드</strong>
                ${isMine
                  ? `<button class="m-mini" data-mkt-cancel="${l.id}" style="border-color:#f97316;color:#fdba74;">↩️ 등록 취소</button>`
                  : `<button class="m-mini eq" data-mkt-buy="${l.id}">🛒 구매</button>`
                }
              </div>
            </div>
          `;
        }).join("");
      }

      const refBtn = $("refreshMarketBtn");
      if (refBtn) refBtn.onclick = () => fetchGlobalMarketListings(false);

      body.querySelectorAll("[data-mkt-cancel]").forEach((btn) => {
        btn.onclick = async () => {
          if (!state.authenticated || !supabase) return notifyError("로그인이 필요합니다.");
          btn.disabled = true;
          const { data, error } = await supabase.rpc("myworld_cancel_gear_listing", { p_listing_id: btn.dataset.mktCancel });
          if (error || !data?.ok) {
            btn.disabled = false;
            return notifyError(data?.error || error?.message || "등록 취소에 실패했습니다.");
          }
          const retQty = Math.max(1, Number(data.item_qty || 1));
          if (data.slot === "cons") {
            p.consumables = p.consumables || {};
            if (data.item_id === "magicStone" && typeof data.new_stone_balance === "number") {
              p.consumables.magicStone = Number(data.new_stone_balance);
            } else {
              p.consumables[data.item_id] = Number(p.consumables[data.item_id] || 0) + retQty;
            }
            showBanner(`↩️ [${data.item_name} ×${retQty.toLocaleString()}개] 등록을 취소하고 회수했습니다!`);
          } else {
            p.inventory.push({
              uid: `mkt_ret_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              itemId: data.item_id,
              enchant: Number(data.enchant || 0)
            });
            showBanner(`↩️ [${data.item_name}${data.enchant > 0 ? ` +${data.enchant}` : ""}] 등록을 취소하고 인벤토리로 회수했습니다!`);
          }
          SFX.click();
          await fetchGlobalMarketListings(false);
          updateHUD();
          saveLocal();
        };
      });

      body.querySelectorAll("[data-mkt-buy]").forEach((btn) => {
        btn.onclick = async () => {
          if (!state.authenticated || !supabase) return notifyError("글로벌 거래소 구매는 로그인 후 이용할 수 있습니다.");
          const listing = marketListings.find((x) => x.id === btn.dataset.mktBuy);
          if (!listing) return;
          if (state.gpBalance < Number(listing.price_gp)) {
            return notifyError(`골드가 부족합니다! (필요: ${Number(listing.price_gp).toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
          }
          btn.disabled = true;
          await flushGpDeltaToDb(true);
          const { data, error } = await supabase.rpc("myworld_buy_gear_listing", {
            p_listing_id: listing.id,
            p_buyer_name: p?.charName || "영주"
          });
          if (error || !data?.ok) {
            btn.disabled = false;
            return notifyError(data?.error || error?.message || "구매에 실패했습니다.");
          }
          if (typeof data.new_gp_balance === "number") {
            state.gpBalance = Number(data.new_gp_balance);
          } else {
            state.gpBalance = Math.max(0, state.gpBalance - Number(data.price_gp || 0));
          }
          const buyQty = Math.max(1, Number(data.item_qty || 1));
          if (data.slot === "cons") {
            p.consumables = p.consumables || {};
            if (data.item_id === "magicStone" && typeof data.new_stone_balance === "number") {
              p.consumables.magicStone = Number(data.new_stone_balance);
            } else {
              p.consumables[data.item_id] = Number(p.consumables[data.item_id] || 0) + buyQty;
            }
            showBanner(`🛒 [${data.item_name} ×${buyQty.toLocaleString()}개] 글로벌 거래소 구매 완료! (-${Number(data.price_gp).toLocaleString()} 골드)`, 5500, "ok");
          } else {
            p.inventory.push({
              uid: `mkt_buy_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              itemId: data.item_id,
              enchant: Number(data.enchant || 0)
            });
            const enchTag = Number(data.enchant || 0) > 0 ? ` +${data.enchant}` : "";
            showBanner(`🛒 [${data.item_name}${enchTag}] 글로벌 거래소 구매 완료! (-${Number(data.price_gp).toLocaleString()} 골드 · 인벤토리 지급)`, 5500, "ok");
          }
          SFX.buy();
          await fetchGlobalMarketListings(false);
          updateHUD();
          saveLocal();
        };
      });
    } else {
      // Sell & Global Advertise tab (소모품 원하는 개수 지정 판매 + 장비 판매 모두 지원!)
      const inv = p?.inventory || [];
      if (!state.authenticated || !supabase) {
        body.innerHTML = `<div class="info-box" style="color:#fca5a5;">🔒 내 물품·장비를 글로벌에 광고하고 판매하려면 먼저 ONETORIA 계정으로 로그인해 주세요!</div>`;
        return;
      }
      const MARKET_CONS_ITEMS = [
        { key: "magicStone", icon: "💎", name: "마정석", unitSuggest: 500 },
        { key: "protectScroll", icon: "✨", name: "보호 주문서", unitSuggest: 15000 },
        { key: "weaponScroll", icon: "📜", name: "무기 마법서", unitSuggest: 300 },
        { key: "armorScroll", icon: "🛡️", name: "갑옷 마법서", unitSuggest: 300 },
        { key: "hpPotion", icon: "❤️", name: "빨간 물약", unitSuggest: 40 },
        { key: "mpPotion", icon: "💙", name: "파란 물약", unitSuggest: 40 },
        { key: "greenPotion", icon: "🧪", name: "초록 물약", unitSuggest: 250 },
        { key: "bravePotion", icon: "🟣", name: "용기의 물약", unitSuggest: 800 },
        { key: "soulshot", icon: "⚡", name: "정령탄", unitSuggest: 10 },
        { key: "arrow", icon: "🏹", name: "화살", unitSuggest: 10 }
      ].map((c) => ({ ...c, owned: Number(p?.consumables?.[c.key] || 0) })).filter((c) => c.owned > 0);

      let selCons = null;
      let selItem = null;
      if (String(marketSellSelectedUid || "").startsWith("cons:")) {
        const cKey = String(marketSellSelectedUid).slice(5);
        selCons = MARKET_CONS_ITEMS.find((c) => c.key === cKey) || null;
      }
      if (!selCons) {
        selItem = inv.find((x) => x.uid === marketSellSelectedUid) || null;
      }
      if (!selCons && !selItem) {
        if (MARKET_CONS_ITEMS.length > 0) {
          selCons = MARKET_CONS_ITEMS[0];
          marketSellSelectedUid = `cons:${selCons.key}`;
        } else if (inv.length > 0) {
          selItem = inv[0];
          marketSellSelectedUid = selItem.uid;
        }
      }
      const selMeta = selItem ? ITEM_CATALOG[selItem.itemId] : null;
      const suggestPrice = selCons
        ? Math.max(10, selCons.unitSuggest)
        : (selItem ? Math.max(100, getSellPriceGp(selItem) * 2) : 500);

      const formHtml = selCons
        ? `
          <div class="info-box" style="border-color:#c084fc;background:rgba(124,58,237,0.14);">
            <div style="font-weight:900;color:#f5d0fe;margin-bottom:6px;">📢 선택된 물품: ${selCons.icon} ${selCons.name} <span style="color:#67e8f9;">(보유 ${selCons.owned.toLocaleString()}개)</span></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px;">
              <div>
                <label style="font-size:0.75rem;color:#cbd5e1;display:block;margin-bottom:3px;">판매 개수 (1 ~ ${selCons.owned.toLocaleString()}개)</label>
                <input type="number" id="marketQtyInput" class="input-box" min="1" max="${selCons.owned}" value="1" style="margin-bottom:4px;" />
                <div style="display:flex;gap:4px;">
                  <button class="m-mini" type="button" data-mqty="10">+10</button>
                  <button class="m-mini" type="button" data-mqty="50">+50</button>
                  <button class="m-mini" type="button" data-mqty="all">전체</button>
                </div>
              </div>
              <div>
                <label style="font-size:0.75rem;color:#cbd5e1;display:block;margin-bottom:3px;">총 판매 가격 (원하는 골드)</label>
                <input type="number" id="marketPriceInput" class="input-box" min="1" max="100000000" step="1" value="${suggestPrice}" style="margin-bottom:4px;" />
                <div id="marketUnitHint" style="font-size:0.7rem;color:#fde047;">개당 ${suggestPrice.toLocaleString()} 골드</div>
              </div>
            </div>
            <label style="font-size:0.75rem;color:#cbd5e1;display:block;margin-bottom:3px;">글로벌 광고 문구 (전 세계 접속 유저 상단 배너로 실시간 송출!)</label>
            <input type="text" id="marketAdInput" class="input-box" maxlength="80" placeholder="예: ${selCons.name} 급처 판매합니다! 선착순!" style="margin-bottom:8px;" />
            <button class="m-btn gold" id="submitMarketListingBtn" type="button" style="margin-top:0;">📢 글로벌 광고 송출 &amp; 거래소 매각 등록</button>
          </div>
        `
        : (selItem && selMeta)
        ? `
          <div class="info-box" style="border-color:#c084fc;background:rgba(124,58,237,0.14);">
            <div style="font-weight:900;color:#f5d0fe;margin-bottom:6px;">📢 선택된 장비: ${selMeta.icon} ${selMeta.name}${selItem.enchant > 0 ? ` <span style="color:#fde047;">+${selItem.enchant}</span>` : ""}</div>
            <label style="font-size:0.75rem;color:#cbd5e1;display:block;margin-bottom:3px;">판매 가격 (원하는 골드)</label>
            <input type="number" id="marketPriceInput" class="input-box" min="1" max="100000000" step="1" value="${suggestPrice}" style="margin-bottom:8px;" />
            <label style="font-size:0.75rem;color:#cbd5e1;display:block;margin-bottom:3px;">글로벌 광고 문구 (전 세계 접속 유저 상단 배너로 실시간 송출!)</label>
            <input type="text" id="marketAdInput" class="input-box" maxlength="80" placeholder="예: 초특가 급처! ${selMeta.name}${selItem.enchant > 0 ? ` +${selItem.enchant}` : ""} 선착순 판매합니다!" style="margin-bottom:8px;" />
            <button class="m-btn gold" id="submitMarketListingBtn" type="button" style="margin-top:0;">📢 글로벌 광고 송출 &amp; 거래소 매각 등록</button>
          </div>
        `
        : `<div class="info-box" style="text-align:center;color:#94a3b8;">등록할 수 있는 소모품이나 장비가 없습니다.</div>`;

      const consListHtml = MARKET_CONS_ITEMS.map((c) => {
        const pickVal = `cons:${c.key}`;
        const isSel = marketSellSelectedUid === pickVal;
        return `
          <div class="gear-row" style="${isSel ? "border-color:#c084fc;background:rgba(168,85,247,0.14);" : ""}">
            <div>
              <strong>${c.icon} ${c.name} <span style="color:#67e8f9;">×${c.owned.toLocaleString()}개</span></strong><br>
              <small style="color:#94a3b8;">원하는 개수와 가격(골드)을 지정해 광고·판매</small>
            </div>
            <button class="m-mini ${isSel ? "eq" : ""}" data-mkt-pick="${pickVal}">${isSel ? "선택됨" : "선택"}</button>
          </div>
        `;
      }).join("");

      const listHtml = inv.map((item) => {
        const meta = ITEM_CATALOG[item.itemId];
        if (!meta) return "";
        const st = getItemEffectiveStats(item);
        const equipped = isEquipped(p, item.uid);
        const isSel = item.uid === marketSellSelectedUid;
        return `
          <div class="gear-row" style="${isSel ? "border-color:#c084fc;background:rgba(168,85,247,0.14);" : ""}">
            <div>
              <strong>${meta.icon} ${meta.name} ${item.enchant > 0 ? `<span style="color:#fde047;">+${item.enchant}</span>` : ""}</strong> ${equipped ? `<span style="color:#38bdf8;font-size:0.72rem;">[장착중]</span>` : ""}<br>
              <small>ATK +${st.atk} · DEF +${st.def} · HP +${st.hp}</small>
            </div>
            <button class="m-mini ${isSel ? "eq" : ""}" data-mkt-pick="${item.uid}">${isSel ? "선택됨" : "선택"}</button>
          </div>
        `;
      }).join("");

      body.innerHTML = formHtml
        + (consListHtml ? `<div class="sec-lbl" style="margin-top:10px;">🧪 내 보유 소모품·재료 (원하는 개수 지정 판매)</div>${consListHtml}` : "")
        + `<div class="sec-lbl" style="margin-top:10px;">🎒 내 보유 장비 선택 (장착 중인 장비도 등록 시 자동 해제되어 판매 가능)</div>`
        + (listHtml || `<div class="info-box" style="color:#94a3b8;text-align:center;">보유 장비가 없습니다.</div>`);

      body.querySelectorAll("[data-mkt-pick]").forEach((btn) => {
        btn.onclick = () => {
          marketSellSelectedUid = btn.dataset.mktPick;
          renderMarketModalBody();
        };
      });

      if (selCons) {
        const qtyEl = $("marketQtyInput");
        const priceEl = $("marketPriceInput");
        const hintEl = $("marketUnitHint");
        const refreshUnitHint = () => {
          if (!hintEl || !qtyEl || !priceEl) return;
          const q = Math.max(1, Math.min(selCons.owned, Math.floor(Number(qtyEl.value) || 1)));
          const pr = Math.max(0, Math.floor(Number(priceEl.value) || 0));
          hintEl.textContent = `개당 약 ${Math.round(pr / q).toLocaleString()} 골드 (총 ${q.toLocaleString()}개)`;
        };
        qtyEl?.addEventListener("input", refreshUnitHint);
        priceEl?.addEventListener("input", refreshUnitHint);
        body.querySelectorAll("[data-mqty]").forEach((b) => {
          b.onclick = () => {
            if (!qtyEl) return;
            const cur = Math.max(0, Math.floor(Number(qtyEl.value) || 0));
            const next = b.dataset.mqty === "all" ? selCons.owned : Math.min(selCons.owned, cur + Number(b.dataset.mqty));
            qtyEl.value = String(Math.max(1, next));
            if (priceEl) priceEl.value = String(Math.max(1, Math.round(Number(qtyEl.value) * selCons.unitSuggest)));
            refreshUnitHint();
          };
        });
      }

      const subBtn = $("submitMarketListingBtn");
      if (subBtn && (selCons || (selItem && selMeta))) {
        subBtn.onclick = async () => {
          const priceGp = Math.floor(Number($("marketPriceInput")?.value || 0));
          if (!Number.isFinite(priceGp) || priceGp < 1) {
            return notifyError("판매 가격은 최소 1 골드 이상으로 입력해 주세요.");
          }
          if (selCons) {
            const qty = Math.floor(Number($("marketQtyInput")?.value || 0));
            const curOwned = Number(p?.consumables?.[selCons.key] || 0);
            if (!Number.isFinite(qty) || qty < 1 || qty > curOwned) {
              return notifyError(`판매 개수는 1 ~ ${curOwned.toLocaleString()}개 사이로 입력하세요.`);
            }
            const adMsg = ($("marketAdInput")?.value || "").trim().slice(0, 80) || `${selCons.name} ${qty.toLocaleString()}개 급처 판매합니다!`;
            subBtn.disabled = true;
            const { data, error } = await supabase.rpc("myworld_list_gear_for_sale", {
              p_seller_name: p?.charName || "영주",
              p_item_id: selCons.key,
              p_item_name: selCons.name,
              p_item_icon: selCons.icon,
              p_slot: "cons",
              p_enchant: 0,
              p_price_gp: priceGp,
              p_ad_message: adMsg,
              p_item_qty: qty
            });
            if (error || !data?.ok) {
              subBtn.disabled = false;
              return notifyError(data?.error || error?.message || "글로벌 거래소 등록에 실패했습니다.");
            }
            if (selCons.key === "magicStone" && typeof data.new_stone_balance === "number") {
              p.consumables.magicStone = Number(data.new_stone_balance);
            } else {
              p.consumables[selCons.key] = Math.max(0, curOwned - qty);
            }
            if (p.consumables[selCons.key] <= 0) marketSellSelectedUid = null;
            seenMarketIds.add(data.id);
            showGlobalTradeAd({
              id: data.id,
              seller_name: p?.charName || "영주",
              item_name: selCons.name,
              item_icon: selCons.icon,
              slot: "cons",
              enchant: 0,
              item_qty: qty,
              price_gp: priceGp,
              ad_message: adMsg
            });
            showBanner(`📢 [${selCons.name} ×${qty.toLocaleString()}개] 글로벌 광고 송출 및 거래소 등록 완료! (${priceGp.toLocaleString()} 골드)`, 5500, "ok");
          } else {
            const adMsg = ($("marketAdInput")?.value || "").trim().slice(0, 80) || `${selMeta.name}${selItem.enchant > 0 ? ` +${selItem.enchant}` : ""} 급처 판매합니다!`;
            subBtn.disabled = true;
            const { data, error } = await supabase.rpc("myworld_list_gear_for_sale", {
              p_seller_name: p?.charName || "영주",
              p_item_id: selMeta.id,
              p_item_name: selMeta.name,
              p_item_icon: selMeta.icon,
              p_slot: selMeta.slot,
              p_enchant: Number(selItem.enchant || 0),
              p_price_gp: priceGp,
              p_ad_message: adMsg,
              p_item_qty: 1
            });
            if (error || !data?.ok) {
              subBtn.disabled = false;
              return notifyError(data?.error || error?.message || "글로벌 거래소 등록에 실패했습니다.");
            }
            unequipItem(p, selItem.uid);
            p.inventory = p.inventory.filter((x) => x.uid !== selItem.uid);
            marketSellSelectedUid = null;
            seenMarketIds.add(data.id);
            showGlobalTradeAd({
              id: data.id,
              seller_name: p?.charName || "영주",
              item_name: selMeta.name,
              item_icon: selMeta.icon,
              slot: selMeta.slot,
              enchant: Number(selItem.enchant || 0),
              item_qty: 1,
              price_gp: priceGp,
              ad_message: adMsg
            });
            showBanner(`📢 [${selMeta.name}${selItem.enchant > 0 ? ` +${selItem.enchant}` : ""}] 글로벌 광고 송출 및 거래소 등록 완료! (${priceGp.toLocaleString()} 골드)`, 5500, "ok");
          }
          activeMarketTab = "browse";
          $("marketTabs")?.querySelectorAll("[data-mkt]").forEach((b) => b.classList.toggle("active", b.dataset.mkt === "browse"));
          await fetchGlobalMarketListings(false);
          renderMarketModalBody();
          updateHUD();
          saveLocal();
        };
      }
    }
  }

  async function openMarketModal(tab = activeMarketTab) {
    activeMarketTab = tab;
    $("marketTabs")?.querySelectorAll("[data-mkt]").forEach((b) => {
      b.classList.toggle("active", b.dataset.mkt === tab);
    });
    $("marketModal").classList.add("open");
    renderMarketModalBody();
    if (tab === "territory") {
      await fetchTerritoryMarketListings();
    } else {
      await fetchGlobalMarketListings(false);
    }
    renderMarketModalBody();
  }

  // ============================================================
  // Scheduled World Boss Raid (매일 12시 · 20시 · 22시 정시 출현 + 실시간 협동 레이드)
  // ============================================================
  const WORLD_BOSS_HOURS = [12, 20, 22];
  const WORLD_BOSS_ROSTER = [
    { key: "troll_warlord", name: "❄️ 빙결 트롤 군주 (T10 레이드 보스)", maxHp: 4000000 },
    { key: "terraclash", name: "🌋 대지파괴자 테라클래시 (T10 레이드 보스)", maxHp: 4500000 },
    { key: "dragon", name: "🔥 고대 흑룡 발라카스 (T11 레이드 보스)", maxHp: 5000000 },
    { key: "shadow_master", name: "🌑 심연의 그림자 군주 (T11 레이드 보스)", maxHp: 5500000 },
    { key: "barkan", name: "💀 파멸군주 바르칸 (T12 최종 레이드 보스)", maxHp: 6000000 }
  ];
  let activeWorldBoss = null;
  let worldBossMarker = null;
  let rareMerchantMarker = null;
  let worldBossRanking = [];
  let unclaimedBossRewards = [];
  let lordRaidCooldowns = {}; // boss_key -> next_available_at ISO
  const paidRaidBossIds = new Set();
  let lastWorldBossHitAt = 0;
  let lastNotifiedBossId = null;
  let lastAutoSpawnSlot = "";

  function isRareMerchantOpenForBoss(boss) {
    if (!boss || boss.status !== "active") return false;
    const now = Date.now();
    const openAt = boss.npc_open_at ? new Date(boss.npc_open_at).getTime() : (new Date(boss.spawned_at || now).getTime() - 3600000);
    const closeAt = boss.npc_close_at ? new Date(boss.npc_close_at).getTime() : new Date(boss.expires_at || (now + 3600000)).getTime();
    return now >= openAt && now <= closeAt;
  }

  function openRareMerchantModal(adminForce = false) {
    const modal = $("rareMerchantModal");
    const body = $("rareMerchantModalBody");
    if (!modal || !body) return;
    if (!adminForce && !state.isAdmin && (!activeWorldBoss || !isRareMerchantOpenForBoss(activeWorldBoss))) {
      return notifyError("🧙‍♂️ 희귀 아이템 판매 상인은 레이드 시작 1시간 전 ~ 시작 후 1시간 동안만 이용할 수 있습니다!");
    }
    const myStones = Number(state.player?.consumables?.magicStone || 0);
    const closeMs = activeWorldBoss
      ? Math.max(0, new Date(activeWorldBoss.npc_close_at || activeWorldBoss.expires_at).getTime() - Date.now())
      : 3600000;
    const rowsHtml = BOSS_RAID_DROP_GEAR.map((gid) => {
      const meta = ITEM_CATALOG[gid];
      if (!meta) return "";
      const price = RARE_MERCHANT_STONE_PRICES[gid] || 150;
      const canBuy = myStones >= price;
      return `
        <div class="gear-row" style="border-color:${canBuy ? "rgba(168,85,247,0.65)" : "rgba(100,116,139,0.35)"};">
          <div>
            <strong>${meta.icon} ${meta.name}</strong> <small style="color:#c084fc;">[${meta.grade}]</small><br>
            <small style="color:#94a3b8;">⚔️+${meta.atk} 🛡️+${meta.def} ❤️+${meta.hp} · 💎 <strong style="color:#67e8f9;">마정석 ${price}개</strong></small>
          </div>
          <button class="m-mini ${canBuy ? "eq" : ""}" data-buy-rare="${meta.id}" data-stone-price="${price}" ${canBuy ? "" : "style=\"opacity:0.55;\""}>💎 ${price}개 구매</button>
        </div>
      `;
    }).join("");

    body.innerHTML = `
      <div class="info-box" style="border-color:#a855f7;background:rgba(88,28,135,0.28);">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>🧙‍♂️ 레이드 한정 희귀 상인 NPC</strong>
          <span style="color:#67e8f9;font-weight:900;">보유 💎 ${myStones.toLocaleString()}개</span>
        </div>
        <small style="color:#e9d5ff;">레이드 시작 1시간 전 ~ 시작 후 1시간 동안만 개장 (남은 시간 ⏱️ ${formatCountdownMmSs(closeMs)}) · <strong>오직 마정석으로만</strong> 희귀 장비 구매 가능!</small>
      </div>
      ${(() => {
        const owned = countMyTerritories();
        const has = Boolean(state.player?.hasDragonReins);
        const okLand = owned >= DRAGON_MIN_TERRITORIES;
        const okStone = myStones >= DRAGON_REINS_STONE_COST;
        const can = !has && okLand && okStone;
        return `
        <div class="gear-row dragon-reins-row" style="border-color:${can ? "#f97316" : "rgba(249,115,22,0.35)"};background:linear-gradient(135deg,rgba(124,45,18,0.45),rgba(30,10,5,0.4));">
          <div>
            <strong>🐉 드래곤 고삐</strong> <small style="color:#fb923c;">[전설 탈것 · 영주 전용]</small><br>
            <small style="color:#fed7aa;">시속 100km 비행 · 🔥 화염 공격(×${DRAGON_FIRE_MULT}) · 공성 가능 · 10m당 ${DRAGON_GOLD_PER_10M} 골드</small><br>
            <small style="color:${okLand ? "#86efac" : "#fca5a5"};">조건: 영지 ${DRAGON_MIN_TERRITORIES}개 이상 (현재 ${owned}개)</small>
          </div>
          <button class="m-mini ${can ? "eq" : ""}" id="buyDragonReinsBtn" ${can ? "" : 'style="opacity:0.55;"'}>${has ? "✅ 보유 중" : `💎 ${DRAGON_REINS_STONE_COST}개 구매`}</button>
        </div>`;
      })()}
      ${(() => {
        const curBrave = Number(state.player?.consumables?.bravePotion || 0);
        const can1 = myStones >= 10;
        const can5 = myStones >= 50;
        return `
        <div class="gear-row" style="border-color:${can1 ? "#c084fc" : "rgba(192,132,252,0.35)"};background:linear-gradient(135deg,rgba(88,28,135,0.42),rgba(30,27,75,0.65));">
          <div style="display:flex;align-items:center;gap:8px;">
            <img src="../assets/images/openmmo/items/healing_potion.webp" alt="용기의 물약" style="width:30px;height:30px;object-fit:contain;filter:hue-rotate(270deg) saturate(1.9) brightness(1.08) drop-shadow(0 0 6px rgba(192,132,252,0.85));" />
            <div>
              <strong>🟣 용기의 물약</strong> <small style="color:#d8b4fe;">[희귀 소모품 · 보유 ${curBrave}개]</small><br>
              <small style="color:#e9d5ff;">30초간 공격속도 2배 (근접·스킬 쿨타임 1/2) · 💎 <strong style="color:#67e8f9;">마정석 10개</strong></small>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button class="m-mini ${can1 ? "eq" : ""}" id="buyBravePotionBtn" data-brave-qty="1" ${can1 ? "" : 'style="opacity:0.55;"'}>💎 10</button>
            <button class="m-mini ${can5 ? "eq" : ""}" id="buyBravePotion5Btn" data-brave-qty="5" ${can5 ? "" : 'style="opacity:0.55;"'}>×5 (💎50)</button>
          </div>
        </div>`;
      })()}
      ${rowsHtml}
    `;

    const dragonBtn = body.querySelector("#buyDragonReinsBtn");
    if (dragonBtn) {
      dragonBtn.onclick = async () => {
        dragonBtn.disabled = true;
        await buyDragonReins();
        openRareMerchantModal(adminForce);
      };
    }
    body.querySelectorAll("[data-brave-qty]").forEach((btn) => {
      btn.onclick = async () => {
        const qty = Number(btn.dataset.braveQty || 1);
        const price = qty * 10;
        btn.disabled = true;
        const spent = await spendMagicStoneViaCloud(price, "brave_potion_purchase");
        if (!spent.ok) {
          btn.disabled = false;
          return notifyError(spent.error);
        }
        state.player.consumables.bravePotion = (state.player.consumables.bravePotion || 0) + qty;
        SFX.enchantOk();
        showBanner(`🟣 용기의 물약 ${qty}개 구매 완료! (💎 마정석 -${price}개 · 보유 ${state.player.consumables.bravePotion}개)`, 4200, "ok");
        updateHUD();
        saveLocal();
        syncProfileToSupabase();
        openRareMerchantModal(adminForce);
      };
    });
    body.querySelectorAll("[data-buy-rare]").forEach((btn) => {
      btn.onclick = async () => {
        const gid = btn.dataset.buyRare;
        const price = Number(btn.dataset.stonePrice || 0);
        const meta = ITEM_CATALOG[gid];
        if (!meta) return;
        btn.disabled = true;
        const spent = await spendMagicStoneViaCloud(price, "rare_item_purchase");
        if (!spent.ok) {
          btn.disabled = false;
          return notifyError(spent.error);
        }
        state.player.inventory.push({
          uid: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          itemId: meta.id,
          enchant: 0
        });
        SFX.enchantOk();
        showBanner(`🧙‍♂️ 희귀 상인에게 [${meta.icon} ${meta.name}] 구매 완료! (💎 마정석 -${price}개)`, 5000, "ok");
        updateHUD();
        saveLocal();
        syncProfileToSupabase();
        openRareMerchantModal(adminForce);
      };
    });
    modal.classList.add("open");
  }

  $("closeRareMerchantBtn")?.addEventListener("click", () => $("rareMerchantModal")?.classList.remove("open"));

  function getNextScheduledRaidLabel() {
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const nextH = WORLD_BOSS_HOURS.find((hh) => hh > h || (hh === h && m === 0));
    if (nextH !== undefined) {
      const target = new Date(now);
      target.setHours(nextH, 0, 0, 0);
      const diffMin = Math.max(1, Math.ceil((target - now) / 60000));
      const hh = Math.floor(diffMin / 60);
      const mm = diffMin % 60;
      return `오늘 ${String(nextH).padStart(2, "0")}:00 (${hh > 0 ? `${hh}시간 ` : ""}${mm}분 후)`;
    }
    return `내일 ${String(WORLD_BOSS_HOURS[0]).padStart(2, "0")}:00`;
  }

  // 🐉 레이드 보스 애니메이션 (v0.171): 필드 몬스터 시절처럼 대기·공격·피격 프레임을 매 틱 재생
  //   (이전에는 대기 0번 프레임 한 장만 그려서 정지 이미지처럼 보였음)
  let worldBossAnim = { anim: "idle", until: 0, flip: false };
  let worldBossNextSwingAt = 0;
  function setWorldBossAnim(anim, ms) {
    worldBossAnim = { ...worldBossAnim, anim, until: Date.now() + ms };
    if (activeWorldBoss && state.pos) worldBossAnim.flip = state.pos.lng > activeWorldBoss.lng ? false : true;
  }
  function tickWorldBossSprite(now) {
    if (!worldBossMarker || !activeWorldBoss || activeWorldBoss.status !== "active") return;
    const started = !activeWorldBoss.raid_starts_at || new Date(activeWorldBoss.raid_starts_at).getTime() <= now;
    // 개전 후 플레이어가 가까이 있으면 보스가 주기적으로 공격 모션 (실제 피해는 기존 반격 규칙대로)
    if (started && !state.isDead && worldBossAnim.anim === "idle" && now >= worldBossNextSwingAt
      && distMeters(state.pos.lat, state.pos.lng, activeWorldBoss.lat, activeWorldBoss.lng) <= 70) {
      setWorldBossAnim("attack", 700);
      worldBossNextSwingAt = now + 2600 + Math.random() * 2200;
    }
    if (worldBossAnim.anim !== "idle" && now > worldBossAnim.until) worldBossAnim.anim = "idle";
    const img = worldBossMarker.getElement?.()?.querySelector("img.world-boss-sprite");
    if (!img) return;
    const tpl = MONSTER_TEMPLATES[activeWorldBoss.boss_key] || MONSTER_TEMPLATES.dragon;
    const url = getSpriteFrameUrl(tpl, worldBossAnim.anim, animTick);
    if (url && img.getAttribute("src") !== url) img.src = url;
    img.classList.toggle("alive-breathe", worldBossAnim.anim === "idle");
    img.classList.toggle("hit-flash", worldBossAnim.anim === "hit");
    const tf = worldBossAnim.flip ? "scaleX(-1)" : "";
    if (img.style.transform !== tf) img.style.transform = tf;
  }

  function renderWorldBossMarkerOnMap() {
    if (worldBossMarker) {
      try { map.removeLayer(worldBossMarker); } catch (_) {}
      worldBossMarker = null;
    }
    if (rareMerchantMarker) {
      try { map.removeLayer(rareMerchantMarker); } catch (_) {}
      rareMerchantMarker = null;
    }
    const bar = $("worldBossBar");
    const txt = $("worldBossBarTxt");
    const badge = $("bossRaidBadge");

    if (!activeWorldBoss || activeWorldBoss.status !== "active") {
      if (bar) bar.classList.remove("open");
      if (badge) {
        badge.textContent = unclaimedBossRewards.length > 0 ? "🎁" : "!";
        badge.style.display = unclaimedBossRewards.length > 0 ? "grid" : "none";
      }
      return;
    }

    const b = activeWorldBoss;
    const now = Date.now();
    const startMs = b.raid_starts_at ? new Date(b.raid_starts_at).getTime() : 0;
    const isPreStart = startMs > now;
    const remMs = Math.max(0, new Date(b.expires_at).getTime() - now);
    const hpPct = Math.max(0, Math.min(100, (Number(b.hp) / Math.max(1, Number(b.max_hp))) * 100));
    const feeTxt = Number(b.entry_fee_gold || 0) > 0 ? ` · 입장료 ${Number(b.entry_fee_gold).toLocaleString()}골드` : "";
    if (txt) {
      txt.textContent = isPreStart
        ? `⏳ ${b.boss_name} ${formatCountdownMmSs(startMs - now)} 후 개전 · 🧙‍♂️ 희귀 상인 개장중!${feeTxt}`
        : `🐉 ${b.boss_name} · ❤️${Number(b.hp).toLocaleString()} (${hpPct.toFixed(1)}%) · ⏱️${formatCountdownMmSs(remMs)}${feeTxt}`;
    }
    if (bar) bar.classList.add("open");
    if (badge) {
      badge.textContent = isPreStart ? "예고" : "LIVE";
      badge.style.display = "grid";
    }

    const tpl = MONSTER_TEMPLATES[b.boss_key] || MONSTER_TEMPLATES.dragon;
    const imgUrl = getSpriteFrameUrl(tpl, worldBossAnim.anim || "idle", animTick);
    const icon = L.divIcon({
      className: "",
      html: `
        <div class="wm-marker" style="cursor:pointer;">
          <div class="gps-2x-tag" style="background:linear-gradient(135deg,#dc2626,#f59e0b);color:#fef08a;font-size:10px;">${isPreStart ? `⏳ 개전 ${formatCountdownMmSs(startMs - now)}` : `🐉 RAID BOSS · ${hpPct.toFixed(1)}%`}</div>
          <div class="wm-hp-bar" style="width:92px;height:7px;border-color:#fde047;"><div class="wm-hp-fill" style="width:${hpPct}%;background:linear-gradient(90deg,#ef4444,#facc15);"></div></div>
          <img class="wm-sprite-img world-boss-sprite${worldBossAnim.anim === "idle" ? " alive-breathe" : ""}" src="${imgUrl}" style="width:108px;height:108px;${worldBossAnim.flip ? "transform:scaleX(-1);" : ""}filter:drop-shadow(0 0 18px #ef4444) drop-shadow(0 6px 10px rgba(0,0,0,0.85));" alt="월드 보스" />
          <div class="wm-name-plate boss" style="font-size:11px;border-color:#fde047;">${escHtmlMarket(b.boss_name)}</div>
        </div>
      `,
      iconSize: [124, 134],
      iconAnchor: [62, 92]
    });
    worldBossMarker = L.marker([b.lat, b.lng], { icon, zIndexOffset: 920 }).addTo(map);
    worldBossMarker.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      attackWorldBoss(1.0);
    });

    // 🧙‍♂️ 희귀 아이템 판매 상인 NPC: 레이드 시작 1시간 전 ~ 시작 후 1시간 동안 레이드 보스 바로 옆에 출현!
    if (isRareMerchantOpenForBoss(b)) {
      const npcIcon = L.divIcon({
        className: "",
        html: `
          <div class="wm-marker" style="cursor:pointer;">
            <div class="gps-2x-tag" style="background:linear-gradient(135deg,#7c3aed,#db2777);color:#fef08a;font-size:9.5px;">💎 마정석 희귀 상점</div>
            <img class="wm-sprite-img alive-breathe" src="${ASSETS.rareMerchant}" style="width:42px;height:42px;filter:drop-shadow(0 0 12px #c084fc) drop-shadow(0 4px 8px rgba(0,0,0,0.85));" alt="희귀 상인 NPC" />
            <div class="wm-name-plate player" style="font-size:10px;border-color:#c084fc;color:#f3e8ff;">🧙‍♂️ 희귀 상인 NPC</div>
          </div>
        `,
        iconSize: [72, 74],
        iconAnchor: [36, 52]
      });
      const npcDLat = -125 / 111320;
      const npcDLng = 156 / (111320 * Math.max(0.2, Math.cos((b.lat * Math.PI) / 180)));
      rareMerchantMarker = L.marker([b.lat + npcDLat, b.lng + npcDLng], { icon: npcIcon, zIndexOffset: 925 }).addTo(map);
      rareMerchantMarker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        openRareMerchantModal();
      });
    }
  }

  async function ensureRaidEntryPaid(boss) {
    if (!boss || Number(boss.entry_fee_gold || 0) <= 0) return true;
    if (boss.summoner_user_id === state.userId || paidRaidBossIds.has(boss.id)) return true;
    if (!state.authenticated || !supabase) {
      notifyError("레이드 참전은 로그인 후 가능합니다!");
      return false;
    }
    const fee = Number(boss.entry_fee_gold);
    if (!confirm(`🎫 [${boss.boss_name}] 레이드 입장료 ${fee.toLocaleString()} 골드를 소환 영주(${boss.summoner_name || "영주"})에게 지불하고 입장하시겠습니까?`)) {
      return false;
    }
    const { data, error } = await supabase.rpc("myworld_pay_raid_entry", { p_boss_id: boss.id });
    if (error || !data?.ok) {
      notifyError(data?.error || error?.message || "입장료 결제 실패");
      return false;
    }
    paidRaidBossIds.add(boss.id);
    if (!data.already_paid && Number(data.fee_paid || 0) > 0) {
      state.gpBalance = Math.max(0, state.gpBalance - Number(data.fee_paid));
      updateHUD();
      saveLocal();
      showBanner(`🎫 레이드 입장료 ${Number(data.fee_paid).toLocaleString()} 골드 결제 완료! (소환 영주 [${data.summoner_name || "영주"}]님께 지급됨)`, 5000, "ok");
    }
    return true;
  }

  async function warpToWorldBoss() {
    if (!activeWorldBoss || activeWorldBoss.status !== "active") {
      return notifyError("현재 출현 중인 월드 보스가 없습니다!");
    }
    const paid = await ensureRaidEntryPaid(activeWorldBoss);
    if (!paid) return;
    const offsetLat = activeWorldBoss.lat - 0.00018;
    const offsetLng = activeWorldBoss.lng + 0.00012;
    state.pos.lat = offsetLat;
    state.pos.lng = offsetLng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    ensurePlayerMarker();
    playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
    ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
    map.setView([activeWorldBoss.lat, activeWorldBoss.lng], 17, { animate: true });
    $("bossRaidModal")?.classList.remove("open");
    syncLiveMultiplayerPresence(true);
    SFX.conquer();
    spawnBurst(state.pos.lat, state.pos.lng, "#facc15", 120);
    showBanner(`⚡ [${activeWorldBoss.boss_name}] 레이드 현장 도착! 옆의 🧙‍♂️ 희귀 상인 NPC도 확인하세요!`, 5500, "ok");
  }

  // 🐉 레이드에 소환한 공성 병기·경비대의 피해를 모아서 2.5초마다 서버에 반영 (내 기여도로 집계)
  let raidUnitDmgAcc = 0;
  let raidUnitDmgBossId = null;
  let raidUnitFlushTimer = null;
  function queueRaidUnitDamage(bossId, dmg) {
    if (!bossId || !(dmg > 0)) return;
    if (raidUnitDmgBossId && raidUnitDmgBossId !== bossId) raidUnitDmgAcc = 0;
    raidUnitDmgBossId = bossId;
    raidUnitDmgAcc += dmg;
    if (!raidUnitFlushTimer) raidUnitFlushTimer = setTimeout(flushRaidUnitDamage, 2500);
  }
  async function flushRaidUnitDamage() {
    raidUnitFlushTimer = null;
    const dmg = Math.round(raidUnitDmgAcc);
    const bossId = raidUnitDmgBossId;
    raidUnitDmgAcc = 0;
    if (!dmg || !bossId || !supabase || !state.authenticated) return;
    if (!activeWorldBoss || activeWorldBoss.id !== bossId || activeWorldBoss.status !== "active") return;
    try {
      const { data, error } = await supabase.rpc("myworld_hit_world_boss", {
        p_boss_id: bossId,
        p_char_name: state.player?.charName || "영주",
        p_damage: dmg
      });
      if (!error && data?.ok && activeWorldBoss && activeWorldBoss.id === bossId) {
        activeWorldBoss.hp = Number(data.hp);
        activeWorldBoss.status = data.status;
        if (data.status === "defeated") {
          SFX.enchantOk();
          launchEnchantFireworks(`🏆 월드 보스 토벌 성공!! 🐉 보상 수령 가능!`);
          showBanner(`🏆 [월드 보스 토벌 완료!] 🐉 버튼에서 기여도 순위 보상을 수령하세요!`, 7000, "ok");
          await syncWorldBossState(false);
        } else {
          renderWorldBossMarkerOnMap();
        }
      }
    } catch (_) {}
  }

  async function attackWorldBoss(skillMult = 1.0) {
    if (!activeWorldBoss || activeWorldBoss.status !== "active") return;
    if (!state.authenticated || !supabase) return notifyError("월드 보스 레이드 참전은 로그인 후 가능합니다!");
    if (state.isDead) return;
    const startMs = activeWorldBoss.raid_starts_at ? new Date(activeWorldBoss.raid_starts_at).getTime() : 0;
    if (startMs > Date.now()) {
      return notifyError(`⏳ 레이드 시작까지 ${formatCountdownMmSs(startMs - Date.now())} 남았습니다! 옆의 🧙‍♂️ 희귀 상인 NPC는 지금 이용 가능합니다!`);
    }
    const paid = await ensureRaidEntryPaid(activeWorldBoss);
    if (!paid) return;
    const now = Date.now();
    const bossHitCd = now < (state.player?.braveBuffUntil || 0) ? 325 : 650;
    if (skillMult === 1.0 && now - lastWorldBossHitAt < bossHitCd) return;

    const d = distMeters(state.pos.lat, state.pos.lng, activeWorldBoss.lat, activeWorldBoss.lng);
    const weapon = getEquippedWeaponMeta(state.player);
    const atkRange = skillMult !== 1.0 ? 65 : (weapon?.weaponKind === "bow" ? 42 : 28);
    if (d > atkRange) {
      state.pendingTarget = null;
      state.pendingLootPick = null;
      moveValkyrieTo(activeWorldBoss.lat, activeWorldBoss.lng);
      showBanner(`🏃 월드 보스에게 접근 중... (${Math.round(d)}m)`);
      return;
    }

    const shot = consumeAttackAmmoAndSoulshot(activeWorldBoss.lat, activeWorldBoss.lng, skillMult !== 1.0);
    if (!shot.ok) return;

    lastWorldBossHitAt = now;
    state.inCombatUntil = now + 6500;
    const derived = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const isCrit = Math.random() < derived.critChance;
    const dmg = Math.max(50, Math.round(derived.atk * skillMult * dragonFireMult(activeWorldBoss.lat, activeWorldBoss.lng) * shot.mult * (isCrit ? 1.65 : 1.0) * (0.92 + Math.random() * 0.16)));

    state.pos.anim = "attack";
    state.pos.animUntil = now + 420;
    state.pos.flip = activeWorldBoss.lng < state.pos.lng;
    SFX[isCrit ? "crit" : "slash"]();
    shakeMap(isCrit);
    spawnSlashArc(activeWorldBoss.lat, activeWorldBoss.lng);
    spawnBurst(activeWorldBoss.lat, activeWorldBoss.lng, isCrit ? "#facc15" : "#f43f5e", isCrit ? 130 : 85);
    floatText(activeWorldBoss.lat, activeWorldBoss.lng, `${shot.usedSoulshot ? "⚡" : ""}${isCrit ? "CRIT! " : ""}-${dmg.toLocaleString()}`, isCrit ? "#fde047" : "#fb7185");

    setWorldBossAnim("hit", 320);
    // 보스 반격 (35% 확률 광역 브레스 — 플레이어 + 반경 75m 내 소환 공성 병기 동시 피격)
    if (Math.random() < 0.35) {
      setTimeout(() => setWorldBossAnim("attack", 700), 330);
      hurtPlayer(Math.round((activeWorldBoss.atk || 3200) * 0.45), `🐉 ${activeWorldBoss.boss_name}`, { category: "hit", lat: activeWorldBoss.lat, lng: activeWorldBoss.lng });
      const nearSiege = state.structures.filter((s) =>
        s.summoned && !s.isWreck && !s.isAiDefense
        && (s.type === "CATAPULT" || s.type === "MOBILE_CANNON" || s.type === "GUARD")
        && (s.ownerId === state.userId || state.territories[s.tileKey]?.ownerId === state.userId)
        && distMeters(s.lat, s.lng, activeWorldBoss.lat, activeWorldBoss.lng) <= 75
      ).slice(0, 2);
      const breathDmg = Math.round((activeWorldBoss.atk || 3200) * 0.22);
      nearSiege.forEach((u) => {
        spawnBurst(u.lat, u.lng, "#f97316", 80);
        hurtAllyGuard(u, breathDmg, "🔥브레스");
      });
    }

    const { data, error } = await supabase.rpc("myworld_hit_world_boss", {
      p_boss_id: activeWorldBoss.id,
      p_char_name: state.player?.charName || "영주",
      p_damage: dmg
    });
    if (!error && data?.ok) {
      activeWorldBoss.hp = Number(data.hp);
      activeWorldBoss.status = data.status;
      if (data.status === "defeated") {
        SFX.enchantOk();
        launchEnchantFireworks(`🏆 월드 보스 토벌 성공!! 🐉 보상 수령 가능!`);
        showBanner(`🏆 [월드 보스 토벌 완료!] 🐉 버튼에서 기여도 순위 보상(골드·마정석·보스 16종 장비)을 수령하세요!`, 7000, "ok");
        await syncWorldBossState(false);
      } else {
        renderWorldBossMarkerOnMap();
      }
      updateHUD();
    }
  }

  async function syncWorldBossState(announceNew = true) {
    if (!supabase) return;
    try {
      const { data: bosses } = await supabase
        .from("myworld_world_bosses")
        .select("*")
        .in("status", ["active", "defeated"])
        .order("spawned_at", { ascending: false })
        .limit(8);
      const nowMs = Date.now();
      const live = Array.isArray(bosses)
        ? bosses.find((b) => b.status === "active" && new Date(b.expires_at).getTime() > nowMs)
        : null;

      if (live && announceNew && lastNotifiedBossId !== live.id) {
        lastNotifiedBossId = live.id;
        SFX.alarm();
        const feeNote = Number(live.entry_fee_gold || 0) > 0
          ? ` (소환 영주: ${live.summoner_name || "영주"} · 입장료 ${Number(live.entry_fee_gold).toLocaleString()} 골드)`
          : "";
        showBanner(`🐉 [전 서버 레이드 보스 출현!] ${live.boss_name}${feeNote} · 🧙‍♂️ 희귀 상인 NPC 개장!`, 7500, "ok");
      }
      activeWorldBoss = live || null;

      if (state.authenticated && state.userId && state.userId !== "local_player") {
        const { data: cdRows } = await supabase
          .from("myworld_lord_raid_cooldowns")
          .select("boss_key, next_available_at")
          .eq("user_id", state.userId);
        const cdMap = {};
        (cdRows || []).forEach((r) => { cdMap[r.boss_key] = r.next_available_at; });
        lordRaidCooldowns = cdMap;
      }

      if (activeWorldBoss) {
        const { data: ranks } = await supabase
          .from("myworld_boss_damage")
          .select("user_id, char_name, total_damage, hits")
          .eq("boss_id", activeWorldBoss.id)
          .order("total_damage", { ascending: false })
          .limit(10);
        worldBossRanking = Array.isArray(ranks) ? ranks : [];
      } else {
        worldBossRanking = [];
      }

      // 미수령 토벌 보상 조회
      if (state.authenticated && state.userId && state.userId !== "local_player") {
        const defeatedIds = (bosses || []).filter((b) => b.status === "defeated").map((b) => b.id);
        if (defeatedIds.length > 0) {
          const { data: myRows } = await supabase
            .from("myworld_boss_damage")
            .select("boss_id, total_damage, reward_claimed")
            .eq("user_id", state.userId)
            .eq("reward_claimed", false)
            .in("boss_id", defeatedIds);
          const bossMap = new Map((bosses || []).map((b) => [b.id, b]));
          unclaimedBossRewards = (myRows || []).map((r) => ({ ...r, boss: bossMap.get(r.boss_id) })).filter((x) => x.boss);
        } else {
          unclaimedBossRewards = [];
        }
      }

      renderWorldBossMarkerOnMap();
      if ($("bossRaidModal")?.classList.contains("open")) {
        renderBossRaidModal();
      }
    } catch (_) {}
  }

  async function checkScheduledWorldBossSpawn() {
    if (!state.authenticated || !supabase || activeWorldBoss) return;
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    if (!WORLD_BOSS_HOURS.includes(h) || m > 5) return;
    const slotKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${h}`;
    if (lastAutoSpawnSlot === slotKey) return;

    // 🌊 바다(항해 중 / 3D 수면 / SEA 타일)에는 육지 월드 보스 레이드 스폰 원천 차단!
    let spawnLat = state.pos.lat + 0.00055;
    let spawnLng = state.pos.lng + 0.00045;
    const curTk = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    const onOcean = Boolean(
      oceanVoyageApi?.isSailing?.()
      || state.territories[curTk]?.terrainType === "SEA"
      || map3dCtrl?.isPointOnWater?.(state.pos.lat, state.pos.lng) === true
      || map3dCtrl?.isPointOnWater?.(spawnLat, spawnLng) === true
    );
    if (onOcean) {
      // 바다에 있으면 내 수도(육지 영지)로 안전 스폰 위치 보정, 육지 영지가 없으면 스폰 건너뜀
      const dryLandTerr = Object.values(state.territories).find((t) =>
        t && t.ownerId === state.userId && t.terrainType !== "SEA"
        && map3dCtrl?.isPointOnWater?.(t.castleLat ?? t.bounds?.centerLat, t.castleLng ?? t.bounds?.centerLng) !== true
      );
      if (!dryLandTerr) return;
      spawnLat = (dryLandTerr.castleLat ?? dryLandTerr.bounds.centerLat) + 0.00035;
      spawnLng = (dryLandTerr.castleLng ?? dryLandTerr.bounds.centerLng) + 0.00035;
    }

    lastAutoSpawnSlot = slotKey;
    const pick = WORLD_BOSS_ROSTER[(now.getDate() + h) % WORLD_BOSS_ROSTER.length];
    const tKey = latLngToTile(spawnLat, spawnLng, TILE_ZOOM).key;
    await supabase.rpc("myworld_spawn_world_boss", {
      p_tile_key: tKey,
      p_lat: spawnLat,
      p_lng: spawnLng,
      p_boss_key: pick.key,
      p_boss_name: pick.name,
      p_max_hp: pick.maxHp
    });
    syncWorldBossState(true);
  }

  // ============================================================
  // 🏆 주간 시즌 랭킹 & 패권 칭호 (매주 일요일 24:00 UTC+7 결산) — 적용자: Claude
  //  Supabase: myworld_season_board / myworld_claim_season_reward (supabase/myworld_season_ranking.sql)
  // ============================================================
  var SEASON_CATS = [
    { key: "territories", icon: "🏰", name: "최다 영지", title: "제국왕", unit: (v) => `${Number(v).toLocaleString()}개 영지` },
    { key: "power", icon: "⚔️", name: "최고 레벨", title: "최강자", unit: (v) => `LV.${Number(v).toLocaleString()}` },
    { key: "boss", icon: "🐉", name: "보스 딜량", title: "딜량왕", unit: (v) => `${Number(v).toLocaleString()} 딜` }
  ];
  var SEASON_REWARD_TXT = ["50,000 골드 + ✨보호주문서 2", "30,000 골드 + ✨보호주문서 1", "15,000 골드 + ✨보호주문서 1"];
  // var: 초기화 순서와 무관하게(성·캐릭터 렌더가 먼저 호출돼도) 안전하게 참조
  var seasonBoard = null;
  var seasonChampions = new Map(); // user_id -> { rank, title, cats[] }
  var seasonTab = "territories";
  var lastSeasonSyncAt = 0;
  var seasonChampKey = "";

  function getSeasonChampion(uid) {
    return uid && seasonChampions ? seasonChampions.get(uid) || null : null;
  }

  function seasonCastleFlag(ownerId) {
    const c = getSeasonChampion(ownerId);
    if (!c) return "";
    const medal = ["", "🥇", "🥈", "🥉"][c.rank] || "🏆";
    return `<div class="champ-flag r${c.rank}">${medal} ${c.cats.map((x) => x.title).join("·")}</div>`;
  }

  async function syncSeasonBoard(force = false) {
    if (!supabase) return;
    const now = Date.now();
    if (!force && now - lastSeasonSyncAt < 5 * 60 * 1000) return;
    lastSeasonSyncAt = now;
    try {
      const { data, error } = await supabase.rpc("myworld_season_board");
      if (error || !data?.ok) return;
      seasonBoard = data;
      const map = new Map();
      for (const c of data.champions || []) {
        const cat = SEASON_CATS.find((x) => x.key === c.category);
        if (!cat) continue;
        const rankTitle = c.rank === 1 ? cat.title : `${cat.title} ${c.rank}위`;
        const prev = map.get(c.user_id);
        const entry = { category: c.category, rank: c.rank, title: rankTitle };
        if (!prev) map.set(c.user_id, { rank: c.rank, cats: [entry] });
        else { prev.cats.push(entry); prev.rank = Math.min(prev.rank, c.rank); }
      }
      for (const v of map.values()) {
        v.cats.sort((a, b) => a.rank - b.rank);
        v.title = `${["", "👑", "🥈", "🥉"][v.rank]}${v.cats[0].title}`;
      }
      seasonChampions = map;
      const badge = $("seasonBadge");
      const unclaimed = (data.my_awards || []).length;
      if (badge) { badge.style.display = unclaimed ? "" : "none"; badge.textContent = unclaimed ? String(unclaimed) : "!"; }
      // 챔피언 구성이 바뀌면 성 깃발·내 캐릭터 표시 갱신
      const key = (data.champions || []).map((c) => `${c.category}${c.rank}${c.user_id}`).join("|");
      if (key !== seasonChampKey) {
        seasonChampKey = key;
        for (const k of tileLayers.keys()) {
          const t = state.territories[k];
          if (t?.ownerId) renderTerritoryTile(k);
        }
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
      }
      if ($("seasonModal")?.classList.contains("open")) renderSeasonModal();
    } catch (_) {}
  }

  function renderSeasonModal() {
    const body = $("seasonModalBody");
    if (!body) return;
    if (!seasonBoard) {
      body.innerHTML = `<div class="info-box" style="text-align:center;color:#94a3b8;">${supabase ? "랭킹을 불러오는 중..." : "로그인 후 이용할 수 있습니다."}</div>`;
      return;
    }
    const remMs = Math.max(0, new Date(seasonBoard.ends_at).getTime() - Date.now());
    const d = Math.floor(remMs / 86400000), h = Math.floor((remMs % 86400000) / 3600000), m = Math.floor((remMs % 3600000) / 60000);
    const cat = SEASON_CATS.find((c) => c.key === seasonTab) || SEASON_CATS[0];
    const rows = seasonBoard[cat.key] || [];
    const myIdx = rows.findIndex((r) => r.user_id === state.userId);
    const medal = (i) => ["🥇", "🥈", "🥉"][i] || `#${i + 1}`;
    const listHtml = rows.length
      ? rows.map((r, i) => `
          <div class="gear-row" style="${r.user_id === state.userId ? "border-color:#facc15;background:rgba(250,204,21,0.14);" : i < 3 ? "border-color:rgba(250,204,21,0.35);" : ""}">
            <div><strong>${medal(i)} ${escHtmlMarket(r.char_name || "모험가")}</strong>${i < 3 ? ` <small style="color:#fde68a;">${i === 0 ? cat.title : `${cat.title} ${i + 1}위`} 후보</small>` : ""}</div>
            <strong style="color:#fde047;">${cat.unit(r.score)}</strong>
          </div>`).join("")
      : `<div class="info-box" style="color:#94a3b8;text-align:center;">아직 기록이 없습니다. 지금 1위를 선점하세요!</div>`;

    const champs = seasonBoard.champions || [];
    const champHtml = champs.length
      ? SEASON_CATS.map((c) => {
          const list = champs.filter((x) => x.category === c.key).sort((a, b) => a.rank - b.rank);
          if (!list.length) return "";
          return `<div style="margin:3px 0;"><strong>${c.icon} ${c.title}</strong> · ${list.map((x) => `${["", "👑", "🥈", "🥉"][x.rank]} ${escHtmlMarket(x.char_name || "모험가")}`).join(" · ")}</div>`;
        }).join("")
      : `<div style="color:#94a3b8;">첫 결산 전입니다. 이번 주 Top 3가 첫 챔피언이 됩니다!</div>`;

    const myAwards = seasonBoard.my_awards || [];
    const awardHtml = myAwards.length
      ? myAwards.map((a) => {
          const c = SEASON_CATS.find((x) => x.key === a.category);
          return `
            <div class="gear-row" style="border-color:#facc15;background:rgba(250,204,21,0.12);">
              <div><strong>${c?.icon || "🏆"} ${c?.title || a.category} ${a.rank}위</strong> <small>(${a.week_start} 주)</small><br><small>${Number(a.gold_reward).toLocaleString()} 골드 + 📜보호주문서 ${a.scroll_reward}</small></div>
              <button class="m-btn gold" type="button" data-claim-season="${a.week_start}|${a.category}" style="width:auto;padding:6px 12px;margin:0;">수령</button>
            </div>`;
        }).join("")
      : "";

    body.innerHTML = `
      <div class="info-box" style="text-align:center;border-color:#facc15;">
        <div style="font-weight:900;color:#fde047;">⏳ 이번 주 결산까지 ${d}일 ${h}시간 ${m}분</div>
        <small style="color:#cbd5e1;">매주 일요일 24:00 (UTC+7) 결산 · 부문별 Top 3에게 머리 위 왕관·오라, 성 깃발, 시즌 보상 지급</small>
      </div>
      ${awardHtml ? `<div class="sec-lbl" style="margin-top:8px;">🎁 받을 시즌 보상</div>${awardHtml}` : ""}
      <div class="sec-lbl" style="margin-top:8px;">👑 현재 챔피언 (지난 주 결산 · 다음 결산까지 칭호 유지)</div>
      <div class="info-box" style="font-size:0.82rem;">${champHtml}</div>
      <div class="season-tabs">
        ${SEASON_CATS.map((c) => `<button type="button" data-season-tab="${c.key}" class="${c.key === cat.key ? "active" : ""}">${c.icon} ${c.name}</button>`).join("")}
      </div>
      <div class="sec-lbl">🏆 이번 주 실시간 TOP 10 · ${cat.title} 레이스${myIdx >= 0 ? ` · 내 순위 ${myIdx + 1}위` : ""}</div>
      ${listHtml}
      <div class="info-box" style="font-size:0.78rem;color:#cbd5e1;margin-top:8px;">
        보상: 🥇 ${SEASON_REWARD_TXT[0]} · 🥈 ${SEASON_REWARD_TXT[1]} · 🥉 ${SEASON_REWARD_TXT[2]}<br>
        영지 수·레벨은 결산 순간 기준, 보스 딜량은 그 주 월드 보스 누적 딜량 기준입니다.
      </div>
    `;
    body.querySelectorAll("[data-season-tab]").forEach((b) => {
      b.onclick = () => { seasonTab = b.dataset.seasonTab; renderSeasonModal(); };
    });
    body.querySelectorAll("[data-claim-season]").forEach((btn) => {
      btn.onclick = async () => {
        btn.disabled = true;
        const [week, category] = btn.dataset.claimSeason.split("|");
        const { data, error } = await supabase.rpc("myworld_claim_season_reward", { p_week_start: week, p_category: category });
        if (error || !data?.ok) {
          btn.disabled = false;
          return notifyError(data?.error || error?.message || "시즌 보상 수령 실패");
        }
        state.gpBalance = Number(data.newGoldBalance ?? (state.gpBalance + Number(data.goldReward || 0)));
        if (!state.player.consumables) state.player.consumables = {};
        state.player.consumables.protectScroll = (state.player.consumables.protectScroll || 0) + Number(data.scrollReward || 0);
        SFX.enchantOk();
        launchEnchantFireworks(`🏆 시즌 ${data.rank}위 보상 수령! 🏆`);
        showBanner(`🏆 주간 시즌 ${data.rank}위 보상! +${Number(data.goldReward).toLocaleString()} 골드 · 📜보호주문서 +${data.scrollReward}`, 6500, "ok");
        updateHUD();
        saveLocal();
        await syncSeasonBoard(true);
        renderSeasonModal();
      };
    });
  }

  async function openSeasonModal() {
    $("seasonModal").classList.add("open");
    renderSeasonModal();
    await syncSeasonBoard(true);
    renderSeasonModal();
  }
  $("openSeasonBtn")?.addEventListener("click", () => openSeasonModal());
  $("closeSeasonBtn")?.addEventListener("click", () => $("seasonModal").classList.remove("open"));

  // ============================================================
  // 💀 현상수배(Bounty) & 복수전 — 적용자: Claude
  //  Supabase: myworld_bounty_board / myworld_bounty_event / myworld_post_bounty / myworld_claim_bounty
  //  (supabase/myworld_bounty.sql) · 악명 30 이상 = 🔴 현상수배
  // ============================================================
  var bountyBoard = null;
  var bountyMap = new Map(); // user_id -> row
  var lastBountySyncAt = 0;
  var bountyKey = "";

  function getBounty(uid) {
    return uid && bountyMap ? bountyMap.get(uid) || null : null;
  }

  function bountyCastleTag(ownerId) {
    const b = getBounty(ownerId);
    if (!b?.wanted) return "";
    return `<div class="wanted-tag">🔴 현상수배 ${Number(b.bounty_gold).toLocaleString()}G</div>`;
  }

  async function syncBountyBoard(force = false) {
    if (!supabase) return;
    const now = Date.now();
    if (!force && now - lastBountySyncAt < 60 * 1000) return;
    lastBountySyncAt = now;
    try {
      const { data, error } = await supabase.rpc("myworld_bounty_board");
      if (error || !data?.ok) return;
      bountyBoard = data;
      const m = new Map();
      for (const r of data.list || []) m.set(r.user_id, r);
      bountyMap = m;
      const wantedCount = (data.list || []).filter((r) => r.wanted).length;
      const badge = $("bountyBadge");
      if (badge) { badge.style.display = wantedCount ? "" : "none"; badge.textContent = String(wantedCount); }
      const key = (data.list || []).filter((r) => r.wanted).map((r) => `${r.user_id}:${r.bounty_gold}`).join("|");
      if (key !== bountyKey) {
        bountyKey = key;
        for (const k of tileLayers.keys()) {
          const t = state.territories[k];
          if (t?.ownerId) renderTerritoryTile(k);
        }
        if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
      }
      if ($("bountyModal")?.classList.contains("open")) renderBountyModal();
    } catch (_) {}
  }

  async function recordBountyEvent(kind, victimId) {
    if (!state.authenticated || !supabase || !victimId) return;
    try {
      const { data } = await supabase.rpc("myworld_bounty_event", { p_kind: kind, p_victim: victimId });
      if (data?.ok && !data.dup) {
        if (data.wanted) {
          showBanner(`🔴 악명 ${data.infamy} — 당신은 현상수배 영주가 되었습니다! 현상금 ${Number(data.bounty).toLocaleString()} 골드가 걸려 모두가 당신을 노립니다!`, 6500);
        } else {
          floatText(state.pos.lat, state.pos.lng, `악명 +${kind === "invade" ? 15 : 10}`, "#f87171");
        }
        syncBountyBoard(true);
      }
    } catch (_) {}
  }

  async function onBountyPvpKill(op) {
    if (!state.authenticated || !supabase || !op?.user_id) return;
    try {
      const target = getBounty(op.user_id);
      if (target && Number(target.bounty_gold) > 0) {
        const { data } = await supabase.rpc("myworld_claim_bounty", { p_target: op.user_id });
        if (data?.ok) {
          state.gpBalance = Number(data.newGoldBalance ?? (state.gpBalance + Number(data.reward || 0)));
          SFX.enchantOk();
          launchEnchantFireworks(`💀 현상수배범 [${data.targetName || op.char_name}] 처치! 💰`);
          showBanner(`💰 현상금 사냥 성공! [${data.targetName || op.char_name}] 처치 → 현상금 +${Number(data.reward).toLocaleString()} 골드!`, 7000, "ok");
          updateHUD();
          saveLocal();
        }
      }
    } catch (_) {}
    recordBountyEvent("pvp_kill", op.user_id);
  }

  function renderBountyModal() {
    const body = $("bountyModalBody");
    if (!body) return;
    if (!bountyBoard) {
      body.innerHTML = `<div class="info-box" style="text-align:center;color:#94a3b8;">${supabase ? "현상수배 게시판을 불러오는 중..." : "로그인 후 이용할 수 있습니다."}</div>`;
      return;
    }
    const list = bountyBoard.list || [];
    const me = getBounty(state.userId);
    const ago = (t) => {
      if (!t) return "";
      const m = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60000));
      return m < 1 ? "방금" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
    };
    const rowHtml = (r) => {
      const isMe = r.user_id === state.userId;
      const isRevenge = state.revengeName && r.char_name === state.revengeName;
      return `
        <div class="gear-row" style="flex-wrap:wrap;gap:6px;${r.wanted ? "border-color:#ef4444;background:rgba(127,29,29,0.28);" : ""}${isMe ? "outline:1px dashed #facc15;" : ""}">
          <div style="flex:1;min-width:150px;">
            <strong>${r.wanted ? "🔴" : "⚪"} ${escHtmlMarket(r.char_name || "모험가")}</strong> <small>LV.${r.level || 1}</small>
            ${isRevenge ? `<small style="color:#fca5a5;font-weight:900;"> · 나를 쓰러뜨린 자</small>` : ""}${isMe ? `<small style="color:#fde68a;"> · 나</small>` : ""}<br>
            <small>악명 ${r.infamy} · 침공 ${r.invasions} · PvP 처치 ${r.kills}${r.posted_gold > 0 ? ` · 유저 현상금 ${Number(r.posted_gold).toLocaleString()}G` : ""} · ${ago(r.seen_at)} 목격</small>
          </div>
          <strong style="color:#fca5a5;">💰 ${Number(r.bounty_gold).toLocaleString()} 골드</strong>
          ${isMe ? "" : `
          <div style="display:flex;gap:6px;width:100%;">
            ${r.last_lat != null ? `<button class="m-btn ghost" type="button" data-bounty-track="${r.user_id}" style="flex:1;margin:0;padding:6px;">📍 추적</button>` : ""}
            <input type="number" min="1000" step="1000" value="1000" data-bounty-amt="${r.user_id}" style="flex:1;min-width:0;padding:6px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;font-size:16px;" />
            <button class="m-btn" type="button" data-bounty-post="${r.user_id}" style="flex:1;margin:0;padding:6px;background:linear-gradient(135deg,#dc2626,#7f1d1d);">💰 현상금 걸기</button>
          </div>`}
        </div>`;
    };
    const wanted = list.filter((r) => r.wanted);
    const others = list.filter((r) => !r.wanted);
    const recentHtml = (bountyBoard.recent || []).map((l) => `
      <div style="font-size:0.78rem;margin:2px 0;">${l.kind === "claim"
        ? `💀 <strong>${escHtmlMarket(l.actor_name)}</strong>님이 [${escHtmlMarket(l.target_name)}] 처치 → 현상금 ${Number(l.amount).toLocaleString()}G 획득`
        : `💰 <strong>${escHtmlMarket(l.actor_name)}</strong>님이 [${escHtmlMarket(l.target_name)}]에게 현상금 ${Number(l.amount).toLocaleString()}G 추가`} <small style="color:#94a3b8;">${ago(l.created_at)}</small></div>`).join("");

    body.innerHTML = `
      <div class="info-box" style="border-color:#ef4444;font-size:0.8rem;">
        타 유저 영지 침공 <strong>악명 +15</strong> · PvP 처치 <strong>악명 +10</strong> (행위마다 현상금 자동 적립)<br>
        악명 <strong>${bountyBoard.threshold || 30}</strong> 이상이면 지도에 <strong style="color:#fca5a5;">🔴 현상수배 영주</strong>로 표시됩니다.
        현상수배자를 PvP로 처치하면 <strong>누적 현상금 전액</strong>을 골드로 획득!
      </div>
      <div class="info-box" style="text-align:center;${me?.wanted ? "border-color:#ef4444;" : ""}">
        ${me ? `내 악명 <strong>${me.infamy}</strong> · 내게 걸린 현상금 <strong style="color:#fca5a5;">${Number(me.bounty_gold).toLocaleString()} 골드</strong>${me.wanted ? " · 🔴 현상수배 중!" : ""}` : "내 악명 0 · 깨끗한 영주입니다 😇"}
      </div>
      <div class="sec-lbl" style="margin-top:8px;">🔴 현상수배 영주 (${wanted.length})</div>
      ${wanted.length ? wanted.map(rowHtml).join("") : `<div class="info-box" style="color:#94a3b8;text-align:center;">지금은 현상수배 중인 영주가 없습니다.</div>`}
      ${others.length ? `<div class="sec-lbl" style="margin-top:8px;">⚪ 악명 기록 (현상금 걸기 가능)</div>${others.map(rowHtml).join("")}` : ""}
      ${recentHtml ? `<div class="sec-lbl" style="margin-top:8px;">📰 최근 현상금 소식</div><div class="info-box">${recentHtml}</div>` : ""}
    `;
    body.querySelectorAll("[data-bounty-track]").forEach((btn) => {
      btn.onclick = () => {
        const r = getBounty(btn.dataset.bountyTrack);
        if (!r || r.last_lat == null) return;
        $("bountyModal").classList.remove("open");
        map.setView([r.last_lat, r.last_lng], Math.max(map.getZoom(), 16));
        showBanner(`📍 [${r.char_name}]의 마지막 목격 위치입니다 (${ago(r.seen_at)}). 현상금 ${Number(r.bounty_gold).toLocaleString()} 골드!`, 5000);
      };
    });
    body.querySelectorAll("[data-bounty-post]").forEach((btn) => {
      btn.onclick = async () => {
        const uid = btn.dataset.bountyPost;
        const amt = Math.floor(Number(body.querySelector(`[data-bounty-amt="${uid}"]`)?.value || 0));
        if (!(amt >= 1000)) return notifyError("현상금은 최소 1,000 골드입니다.");
        if (amt > state.gpBalance) return notifyError("골드가 부족합니다.");
        btn.disabled = true;
        await flushGpDeltaToDb(true); // 서버 골드를 최신으로 맞춘 뒤 차감
        const { data, error } = await supabase.rpc("myworld_post_bounty", { p_target: uid, p_amount: amt });
        btn.disabled = false;
        if (error || !data?.ok) return notifyError(data?.error || error?.message || "현상금 걸기 실패");
        state.gpBalance = Number(data.newGoldBalance ?? Math.max(0, state.gpBalance - amt));
        SFX.alarm?.();
        showBanner(`💰 [${getBounty(uid)?.char_name || "대상"}]에게 현상금 ${amt.toLocaleString()} 골드를 걸었습니다! (총 ${Number(data.bounty).toLocaleString()} 골드)`, 5500, "ok");
        updateHUD();
        saveLocal();
        await syncBountyBoard(true);
        renderBountyModal();
      };
    });
  }

  async function openBountyModal() {
    $("bountyModal").classList.add("open");
    renderBountyModal();
    await syncBountyBoard(true);
    renderBountyModal();
  }
  $("openBountyBtn")?.addEventListener("click", () => openBountyModal());
  $("closeBountyBtn")?.addEventListener("click", () => $("bountyModal").classList.remove("open"));

  function renderBossRaidModal() {
    const body = $("bossRaidModalBody");
    if (!body) return;
    const b = activeWorldBoss;

    let liveHtml = "";
    if (b && b.status === "active") {
      const remMs = Math.max(0, new Date(b.expires_at).getTime() - Date.now());
      const hpPct = Math.max(0, Math.min(100, (Number(b.hp) / Math.max(1, Number(b.max_hp))) * 100));
      const rankHtml = worldBossRanking.length
        ? worldBossRanking.map((r, i) => `
            <div class="gear-row" style="${r.user_id === state.userId ? "border-color:#facc15;background:rgba(250,204,21,0.12);" : ""}">
              <div><strong>#${i + 1} ${escHtmlMarket(r.char_name)}</strong> <small>(${r.hits}타)</small></div>
              <strong style="color:#fde047;">⚔️ ${Number(r.total_damage).toLocaleString()}</strong>
            </div>
          `).join("")
        : `<div class="info-box" style="color:#94a3b8;text-align:center;">아직 타격한 유저가 없습니다! 첫 타격으로 1위를 선점하세요!</div>`;
      liveHtml = `
        <div class="info-box" style="border-color:#ef4444;background:rgba(185,28,28,0.18);">
          <div style="font-size:0.95rem;font-weight:900;color:#fef08a;">${escHtmlMarket(b.boss_name)}</div>
          <div style="margin:6px 0 4px;">HP: <strong>${Number(b.hp).toLocaleString()} / ${Number(b.max_hp).toLocaleString()}</strong> (${hpPct.toFixed(1)}%) · ⏱️ ${formatCountdownMmSs(remMs)} 남음</div>
          <div class="wm-hp-bar" style="width:100%;height:8px;"><div class="wm-hp-fill" style="width:${hpPct}%;background:linear-gradient(90deg,#ef4444,#facc15);"></div></div>
          <button class="m-btn gold" id="modalWarpBossBtn" type="button" style="margin-top:10px;">⚡ 레이드 현장으로 즉시 워프 · 참전하기</button>
        </div>
        <div class="sec-lbl" style="margin-top:10px;">🏆 실시간 딜량 기여도 TOP 10</div>
        ${rankHtml}
      `;
    } else {
      liveHtml = `
        <div class="info-box" style="text-align:center;">
          <div style="font-size:0.92rem;font-weight:800;color:#fde047;">⏰ 다음 정시 월드 보스 출현</div>
          <div style="font-size:1rem;font-weight:900;color:#67e8f9;margin:6px 0;">${getNextScheduledRaidLabel()}</div>
          <small style="color:#94a3b8;">매일 <strong>12:00 · 20:00 · 22:00</strong> 전 서버 동시 출현 · 30분 제한시간</small>
        </div>
      `;
    }

    const rewardHtml = unclaimedBossRewards.length
      ? `<div class="sec-lbl" style="margin-top:12px;">🎁 미수령 월드 보스 토벌 보상</div>` + unclaimedBossRewards.map((item) => `
          <div class="gear-row" style="border-color:#10b981;background:rgba(16,185,129,0.12);">
            <div>
              <strong>${escHtmlMarket(item.boss.boss_name)}</strong><br>
              <small>내 누적 딜량: ⚔️ ${Number(item.total_damage).toLocaleString()} · 막타: ${escHtmlMarket(item.boss.killer_name || "-")}</small>
            </div>
            <button class="m-mini eq" data-claim-boss="${item.boss_id}">🎁 보상 수령</button>
          </div>
        `).join("")
      : "";

    // 영주 소환 레이드 보스 5종 (A~E) 조건 실시간 평가
    function evaluateLordRaidCondition(bossKey) {
      const myTiles = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
      let bestTile = null;
      let bestSummary = "";
      for (const t of myTiles) {
        const list = state.structures.filter((s) => s.tileKey === t.tileKey && s.ownerId === state.userId && !s.isAiDefense);
        if (bossKey === "troll_warlord") {
          const trees = list.filter((s) => s.type === "TREE").length;
          if (!bestSummary || trees > parseInt(bestSummary, 10)) bestSummary = `${trees}/50그루`;
          if (trees >= 50) { bestTile = t; break; }
        } else if (bossKey === "terraclash") {
          const bigMines = list.filter((s) => s.type === "MINE" && Number(s.reserveRemainGp ?? s.reserveMaxGp ?? 0) >= 1000000).length;
          const maxRem = Math.max(0, ...list.filter((s) => s.type === "MINE").map((s) => Math.round(Number(s.reserveRemainGp ?? s.reserveMaxGp ?? 0))));
          bestSummary = bigMines > 0 ? `충족 (${bigMines}개)` : `최대 잔여 ${maxRem.toLocaleString()}/1,000,000`;
          if (bigMines >= 1) { bestTile = t; break; }
        } else if (bossKey === "dragon") {
          const lv10Archers = list.filter((s) => s.type === "ARCHER" && (s.level || 1) >= 10).length;
          bestSummary = `${lv10Archers}/10개`;
          if (lv10Archers >= 10) { bestTile = t; break; }
        } else if (bossKey === "shadow_master") {
          const lv10Cannons = list.filter((s) => s.type === "CANNON" && (s.level || 1) >= 10).length;
          bestSummary = `${lv10Cannons}/10개`;
          if (lv10Cannons >= 10) { bestTile = t; break; }
        } else if (bossKey === "barkan") {
          const cath = list.filter((s) => s.type === "CATHEDRAL").length;
          bestSummary = `${cath}/1개`;
          if (cath >= 1) { bestTile = t; break; }
        }
      }
      return { ok: Boolean(bestTile), tile: bestTile, summary: bestSummary || "보유 영지 없음" };
    }

    const myStones = Number(state.player?.consumables?.magicStone || 0);
    const merchantBtnHtml = (activeWorldBoss && isRareMerchantOpenForBoss(activeWorldBoss))
      ? `<button class="m-btn" id="openRareMerchantFromRaidBtn" type="button" style="margin-top:8px;background:linear-gradient(135deg,rgba(124,58,237,0.42),rgba(219,39,119,0.38));border:1px solid #c084fc;color:#f3e8ff;">🧙‍♂️ 희귀 아이템 판매 상인 NPC 열기 (💎 마정석 ${myStones.toLocaleString()}개 보유)</button>`
      : "";

    const lordSummonRows = LORD_RAID_BOSS_SPECS.map((sp) => {
      const cond = evaluateLordRaidCondition(sp.key);
      const cdIso = lordRaidCooldowns[sp.key];
      const cdMs = cdIso ? Math.max(0, new Date(cdIso).getTime() - Date.now()) : 0;
      const onCd = cdMs > 0;
      const cdLabel = onCd ? `⏳ 쿨타임 ${Math.floor(cdMs / 3600000)}h ${Math.floor((cdMs % 3600000) / 60000)}m` : `${sp.cooldownDays}일 1회`;
      const hasStones = myStones >= sp.stoneCost;
      const canSummon = cond.ok && hasStones && !onCd;
      return `
        <div class="gear-row" style="border-color:${canSummon ? "#10b981" : "rgba(148,163,184,0.28)"};flex-direction:column;align-items:stretch;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div>
              <strong>[${sp.code}] ${sp.icon} ${sp.name}</strong>
              <span style="font-size:10.5px;color:${cond.ok ? "#6ee7b7" : "#fca5a5"};margin-left:4px;">(${cond.summary})</span><br>
              <small style="color:#cbd5e1;">조건: ${sp.condLabel} · ${cdLabel}</small><br>
              <small style="color:#fde047;">소환비 💎${sp.stoneCost}개 · <strong>유저당 입장료 ${sp.entryFeeGold.toLocaleString()} 골드 영주 수익!</strong></small>
            </div>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="m-mini ${canSummon ? "eq" : ""}" data-lord-summon="${sp.key}" data-delay="0" style="flex:1;${canSummon ? "" : "opacity:0.55;"}">⚡ 즉시 소환</button>
            <button class="m-mini" data-lord-summon="${sp.key}" data-delay="60" style="flex:1;border-color:#c084fc;color:#e9d5ff;${canSummon ? "" : "opacity:0.55;"}">🧙‍♂️ 1시간 전 예고 (상인 선출현)</button>
          </div>
        </div>
      `;
    }).join("");

    const lordSummonHtml = `
      <div class="sec-lbl" style="margin-top:12px;">👑 영주 레이드 보스 소환 (입장료 수익 · 글로벌 알림)</div>
      <div class="info-box" style="font-size:0.74rem;color:#cbd5e1;margin-bottom:8px;">
        • 영지 조건 달성 시 영주가 직접 레이드 보스를 소환해 전 서버에 알리고 <strong>유저당 입장료 골드 수익</strong>을 얻습니다.<br>
        • 참여자는 기여도 순위에 따라 <strong>💎 마정석</strong>을 보상받으며, <strong>레이드 시작 1시간 전~후 1시간</strong> 보스 옆에 출현하는 <strong>🧙‍♂️ 희귀 상인 NPC</strong>에게 마정석으로 희귀 16종 장비를 구매할 수 있습니다.
      </div>
      ${lordSummonRows}
    `;

    const ruleHtml = `
      <div class="info-box" style="margin-top:10px;font-size:0.75rem;color:#cbd5e1;line-height:1.55;">
        <strong>🏆 기여도 순위 골드 · 💎 마정석 보상 (보스 등급별 1.0배 ~ 4.5배)</strong><br>
        • <strong>1위:</strong> 16만~72만G · 💎 600~2,700개 · 장비 30% · <strong>2~3위:</strong> 10만~45만G · 💎 400~1,800개 · 20%<br>
        • <strong>4~10위:</strong> 5만~22.5만G · 💎 240~1,080개 · 10% · <strong>참여:</strong> 2만~9만G · 💎 120~540개 · <strong>막타:</strong> +4만~18만G · 💎 +200~900개
      </div>
    `;

    const adminHtml = state.isAdmin
      ? `<button class="m-btn" id="adminSpawnBossBtn" type="button" style="margin-top:10px;background:rgba(220,38,38,0.28);border:1px solid #ef4444;color:#fecaca;">👑 [ADMIN] 내 위치에 월드 보스 즉시 소환</button>`
      : "";

    body.innerHTML = liveHtml + merchantBtnHtml + rewardHtml + lordSummonHtml + ruleHtml + adminHtml;

    $("modalWarpBossBtn")?.addEventListener("click", () => warpToWorldBoss());
    $("openRareMerchantFromRaidBtn")?.addEventListener("click", () => openRareMerchantModal());

    body.querySelectorAll("[data-lord-summon]").forEach((btn) => {
      btn.onclick = async () => {
        if (!state.authenticated || !supabase) return notifyError("로그인 후 레이드 보스를 소환할 수 있습니다!");
        const bossKey = btn.dataset.lordSummon;
        const delayMin = Number(btn.dataset.delay || 0);
        const sp = LORD_RAID_BOSS_SPECS.find((x) => x.key === bossKey);
        if (!sp) return;
        const cond = evaluateLordRaidCondition(bossKey);
        if (!cond.ok || !cond.tile) {
          return notifyError(`소환 조건 미달! (${sp.condLabel} · 현재: ${cond.summary})`);
        }
        const curStones = Number(state.player?.consumables?.magicStone || 0);
        if (curStones < sp.stoneCost) {
          return notifyError(`💎 마정석이 부족합니다! (필요: ${sp.stoneCost}개 / 보유: ${curStones}개)`);
        }
        btn.disabled = true;
        const cLat = (cond.tile.castleLat ?? cond.tile.bounds?.centerLat ?? state.pos.lat) + 0.0012;
        const cLng = (cond.tile.castleLng ?? cond.tile.bounds?.centerLng ?? state.pos.lng) + 0.0011;
        const { data, error } = await supabase.rpc("myworld_summon_lord_raid_boss", {
          p_boss_key: bossKey,
          p_tile_key: cond.tile.tileKey,
          p_lat: cLat,
          p_lng: cLng,
          p_summoner_name: state.player?.charName || "영주",
          p_delay_minutes: delayMin
        });
        if (error || !data?.ok) {
          btn.disabled = false;
          return notifyError(data?.error || error?.message || "레이드 소환 실패");
        }
        state.player.consumables.magicStone = Math.max(0, curStones - sp.stoneCost);
        SFX.enchantOk();
        launchEnchantFireworks(`🐉 ${sp.icon} ${sp.name} 글로벌 소환!! 🧙‍♂️ 희귀 상인 NPC 출현!`);
        showBanner(`🐉 [${sp.name}] 소환 완료! (💎-${sp.stoneCost} · 유저당 입장료 ${sp.entryFeeGold.toLocaleString()} 골드 수익 · ${delayMin > 0 ? "1시간 뒤 개전 / 희귀 상인 개장!" : "즉시 개전!"})`, 7000, "ok");
        updateHUD();
        saveLocal();
        await syncWorldBossState(false);
        renderBossRaidModal();
      };
    });

    body.querySelectorAll("[data-claim-boss]").forEach((btn) => {
      btn.onclick = async () => {
        btn.disabled = true;
        const { data, error } = await supabase.rpc("myworld_claim_boss_reward", { p_boss_id: btn.dataset.claimBoss });
        if (error || !data?.ok) {
          btn.disabled = false;
          return notifyError(data?.error || error?.message || "보상 수령 실패");
        }
        const goldR = Number(data.gold_reward ?? data.goldReward ?? 0);
        const stoneR = Number(data.stone_reward ?? data.stoneReward ?? 0);
        const rarePct = data.rare_chance !== undefined ? Number(data.rare_chance) * 100 : Number(data.rarePct || 6);
        const isKiller = Boolean(data.is_killer ?? data.isKiller);
        state.gpBalance = Number(data.newGoldBalance ?? (state.gpBalance + goldR));
        if (!state.player.consumables) state.player.consumables = {};
        state.player.consumables.magicStone = (state.player.consumables.magicStone || 0) + stoneR;

        let rareTxt = "";
        if (Math.random() * 100 < rarePct) {
          const gid = BOSS_RAID_DROP_GEAR[Math.floor(Math.random() * BOSS_RAID_DROP_GEAR.length)];
          const meta = ITEM_CATALOG[gid];
          if (meta) {
            state.player.inventory.push({
              uid: `wb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              itemId: meta.id,
              enchant: 0
            });
            rareTxt = ` · 👑 희귀 보스 장비 [${meta.icon} ${meta.name}] 당첨!!`;
            launchEnchantFireworks(`👑 월드 보스 전설 드롭! [${meta.name}] 획득!! 👑`);
          }
        }
        SFX.enchantOk();
        showBanner(`🎁 월드 보스 ${data.rank}위${isKiller ? " (막타!)" : ""} 보상 수령! +${goldR.toLocaleString()} 골드 · 💎마정석 +${stoneR}개${rareTxt}`, 7000, "ok");
        updateHUD();
        saveLocal();
        await syncWorldBossState(false);
        renderBossRaidModal();
      };
    });

    $("adminSpawnBossBtn")?.addEventListener("click", () => adminSpawnWorldBossNow());
  }

  // 👑 [ADMIN] 월드 보스 레이드 즉시 소환 (보스레이드 창 · 관리자 시간 이벤트 패널 공용)
  async function adminSpawnWorldBossNow() {
    if (!state.isAdmin) return;
    const curTk = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
    if (oceanVoyageApi?.isSailing?.() || state.territories[curTk]?.terrainType === "SEA" || map3dCtrl?.isPointOnWater?.(state.pos.lat, state.pos.lng) === true) {
      return notifyError("🌊 바다 위에는 육지 월드 보스 레이드를 소환할 수 없습니다! 육지로 이동해 소환하세요.");
    }
    const pick = WORLD_BOSS_ROSTER[Math.floor(Math.random() * WORLD_BOSS_ROSTER.length)];
    const tKey = curTk;
    const { data, error } = await supabase.rpc("myworld_spawn_world_boss", {
      p_tile_key: tKey,
      p_lat: state.pos.lat + 0.00032,
      p_lng: state.pos.lng + 0.00026,
      p_boss_key: pick.key,
      p_boss_name: pick.name,
      p_max_hp: pick.maxHp
    });
    if (error || !data?.ok) return notifyError(data?.error || error?.message || "소환 실패");
    showBanner(`👑 [ADMIN] ${pick.name} 전 서버 소환 완료!`, 5000, "ok");
    await syncWorldBossState(false);
    renderBossRaidModal();
  }

  async function openBossRaidModal() {
    $("bossRaidModal").classList.add("open");
    renderBossRaidModal();
    await syncWorldBossState(false);
    renderBossRaidModal();
  }

  $("openBossRaidBtn")?.addEventListener("click", () => openBossRaidModal());
  $("closeBossRaidBtn")?.addEventListener("click", () => $("bossRaidModal").classList.remove("open"));
  $("worldBossBar")?.addEventListener("click", () => openBossRaidModal());
  $("warpWorldBossBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    warpToWorldBoss();
  });

  // ============================================================
  // 🤝 길드(연맹) & 10분 선전포고 합동 공성전 (v0.130)
  // ============================================================
  const seenGuildAlertIds = new Set();

  function updateGuildAlertBadge() {
    const badge = $("guildAlertBadge");
    if (!badge) return;
    const now = Date.now();
    const activeAlerts = (state.guildAlerts || []).filter(
      (a) => (now - new Date(a.created_at).getTime()) < 20 * 60 * 1000
    );
    const pendingParcels = (state.guildParcels || []).filter(
      (p) => p.recipient_id === state.userId && p.status === "pending"
    );
    const totalBadge = activeAlerts.length + pendingParcels.length;
    if (totalBadge > 0) {
      badge.style.display = "inline-flex";
      badge.textContent = String(totalBadge);
    } else {
      badge.style.display = "none";
    }
  }

  // ============================================================
  // 📦 길드원 간 골드·물품 택배 발송 / 수령 / 회수 (v0.204)
  // ============================================================
  const GUILD_PARCEL_CONS_LIST = [
    { key: "hpPotion", label: "❤️ 빨간 물약" },
    { key: "mpPotion", label: "💙 파란 물약" },
    { key: "greenPotion", label: "🧪 초록 물약" },
    { key: "bravePotion", label: "🟣 용기의 물약" },
    { key: "soulshot", label: "⚡ 정령탄" },
    { key: "arrow", label: "🏹 화살" },
    { key: "magicStone", label: "💎 마정석" },
    { key: "weaponScroll", label: "📜 무기 마법서" },
    { key: "armorScroll", label: "🛡️ 갑옷 마법서" },
    { key: "protectScroll", label: "✨ 보호 주문서" }
  ];
  const seenGuildParcelIds = new Set();

  function formatGuildParcelSummary(p) {
    if (!p) return "";
    const parts = [];
    const gold = Number(p.gold_amount || 0);
    if (gold > 0) parts.push(`🪙 ${gold.toLocaleString()} 골드`);
    if (p.item_kind === "cons" && p.item_key && Number(p.item_qty || 0) > 0) {
      const meta = GUILD_PARCEL_CONS_LIST.find((c) => c.key === p.item_key);
      const lbl = p.item_payload?.label || meta?.label || p.item_key;
      parts.push(`${lbl} ×${Number(p.item_qty).toLocaleString()}`);
    } else if (p.item_kind === "gear" && p.item_payload?.itemId) {
      const cat = ITEM_CATALOG[p.item_payload.itemId];
      const ic = p.item_payload.icon || cat?.icon || "⚔️";
      const nm = p.item_payload.name || cat?.name || p.item_payload.itemId;
      const ench = Number(p.item_payload.enchant || 0);
      parts.push(`${ic} ${nm}${ench > 0 ? ` +${ench}` : ""}`);
    }
    return parts.join(" + ") || "물품 없음";
  }

  async function syncGuildParcels() {
    if (!state.authenticated || !supabase || !state.userId) return;
    try {
      const { data } = await supabase
        .from("myworld_guild_parcels")
        .select("*")
        .or(`recipient_id.eq.${state.userId},sender_id.eq.${state.userId}`)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(20);
      state.guildParcels = Array.isArray(data) ? data : [];
      state.guildParcels.forEach((p) => seenGuildParcelIds.add(p.id));
      updateGuildAlertBadge();
    } catch (_) {}
  }

  function handleIncomingGuildParcel(row) {
    if (!row || !row.id || row.recipient_id !== state.userId) return;
    if (seenGuildParcelIds.has(row.id)) return;
    seenGuildParcelIds.add(row.id);
    state.guildParcels = [row, ...(state.guildParcels || []).filter((p) => p.id !== row.id)].slice(0, 20);
    updateGuildAlertBadge();
    SFX.coin();
    showBanner(`📦 [길드 택배 도착!] [${row.sender_name || "길드원"}]님이 (${formatGuildParcelSummary(row)})을(를) 보냈습니다! 🤝 길드 창에서 수령하세요!`, 6500, "ok");
    if ($("guildModal")?.classList.contains("open")) renderGuildModal();
  }

  async function sendGuildParcel({ recipientId, goldAmount, itemKind, itemKey, itemQty, gearUid, memo }) {
    if (!state.authenticated || !supabase || !state.player) return notifyError("로그인 후 이용할 수 있습니다.");
    if (!state.myGuild) return notifyError("길드(연맹)에 가입해야 택배를 보낼 수 있습니다.");
    if (!recipientId) return notifyError("받을 길드원을 선택하세요.");
    const gold = Math.max(0, Math.floor(Number(goldAmount) || 0));
    const qty = Math.max(0, Math.floor(Number(itemQty) || 0));
    if (gold <= 0 && itemKind === "none") return notifyError("보낼 골드 또는 물품을 1개 이상 선택하세요.");
    if (gold > state.gpBalance) return notifyError(`골드가 부족합니다! (보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);

    let payload = null;
    let sendKey = null;
    let sendQty = 0;
    let gearIdx = -1;
    if (itemKind === "cons") {
      if (!itemKey || qty <= 0) return notifyError("보낼 소모품과 수량(1개 이상)을 입력하세요.");
      const owned = Number(state.player.consumables?.[itemKey] || 0);
      if (qty > owned) return notifyError(`보유 수량이 부족합니다! (보유: ${owned.toLocaleString()}개)`);
      const meta = GUILD_PARCEL_CONS_LIST.find((c) => c.key === itemKey);
      sendKey = itemKey;
      sendQty = qty;
      payload = { label: meta?.label || itemKey };
    } else if (itemKind === "gear") {
      gearIdx = (state.player.inventory || []).findIndex((x) => x.uid === gearUid);
      if (gearIdx === -1) return notifyError("선택한 장비를 가방에서 찾을 수 없습니다.");
      const gItem = state.player.inventory[gearIdx];
      if (isEquipped(state.player, gItem.uid)) return notifyError("장착 중인 장비는 먼저 해제한 뒤 발송할 수 있습니다.");
      const cat = ITEM_CATALOG[gItem.itemId];
      sendKey = gItem.itemId;
      sendQty = 1;
      payload = { itemId: gItem.itemId, enchant: Number(gItem.enchant || 0), name: cat?.name || gItem.itemId, icon: cat?.icon || "⚔️" };
    }

    const { data, error } = await supabase.rpc("myworld_send_guild_parcel", {
      p_recipient_id: recipientId,
      p_gold_amount: gold,
      p_item_kind: itemKind,
      p_item_key: sendKey,
      p_item_qty: sendQty,
      p_item_payload: payload,
      p_memo: String(memo || "").trim().slice(0, 80)
    });
    if (error || !data?.ok) return notifyError(data?.error || error?.message || "택배 발송 실패");

    // 서버 기록 성공 후 내 보유 자산 차감
    if (gold > 0) {
      state.gpBalance -= gold;
      queueGpDelta(-gold, "myworld_guild_parcel_send", `길드 택배 발송 → ${data.parcel?.recipient_name || "길드원"}`);
    }
    if (itemKind === "cons" && sendKey) {
      if (sendKey === "magicStone" && Number.isFinite(Number(data.stoneBalance))) {
        state.player.consumables.magicStone = Number(data.stoneBalance);
        state.cloudMagicStone = Number(data.stoneBalance);
      } else {
        state.player.consumables[sendKey] = Math.max(0, Number(state.player.consumables[sendKey] || 0) - sendQty);
      }
    } else if (itemKind === "gear" && gearIdx >= 0) {
      state.player.inventory.splice(gearIdx, 1);
    }
    SFX.coin();
    showBanner(`📦 [${data.parcel?.recipient_name || "길드원"}]님께 택배(${formatGuildParcelSummary(data.parcel)})를 발송했습니다!`, 5000, "ok");
    updateHUD();
    saveLocal();
    await syncGuildParcels();
    renderGuildModal();
  }

  async function claimGuildParcel(parcelId) {
    if (!state.authenticated || !supabase || !state.player) return;
    const { data, error } = await supabase.rpc("myworld_claim_guild_parcel", { p_parcel_id: parcelId });
    if (error || !data?.ok || !data.parcel) {
      notifyError(data?.error || error?.message || "택배 수령 실패");
      await syncGuildParcels();
      renderGuildModal();
      return;
    }
    const p = data.parcel;
    const gold = Number(p.gold_amount || 0);
    if (gold > 0) {
      creditGp(gold, "myworld_guild_parcel_claim", `길드 택배 수령 ← ${p.sender_name || "길드원"}`);
    }
    if (p.item_kind === "cons" && p.item_key && Number(p.item_qty || 0) > 0) {
      if (p.item_key === "magicStone" && Number.isFinite(Number(data.stoneBalance))) {
        state.player.consumables.magicStone = Number(data.stoneBalance);
        state.cloudMagicStone = Number(data.stoneBalance);
      } else {
        state.player.consumables[p.item_key] = Number(state.player.consumables?.[p.item_key] || 0) + Number(p.item_qty);
      }
    } else if (p.item_kind === "gear" && p.item_payload?.itemId) {
      state.player.inventory = state.player.inventory || [];
      state.player.inventory.push({
        uid: `gp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        itemId: p.item_payload.itemId,
        enchant: Number(p.item_payload.enchant || 0)
      });
    }
    SFX.enchantOk();
    showBanner(`🎁 [${p.sender_name || "길드원"}]님의 택배 수령 완료! (${formatGuildParcelSummary(p)})`, 5500, "ok");
    updateHUD();
    saveLocal();
    await syncGuildParcels();
    renderGuildModal();
  }

  async function cancelGuildParcel(parcelId) {
    if (!state.authenticated || !supabase || !state.player) return;
    const { data, error } = await supabase.rpc("myworld_cancel_guild_parcel", { p_parcel_id: parcelId });
    if (error || !data?.ok || !data.parcel) {
      notifyError(data?.error || error?.message || "택배 회수 실패");
      await syncGuildParcels();
      renderGuildModal();
      return;
    }
    const p = data.parcel;
    const gold = Number(p.gold_amount || 0);
    if (gold > 0) {
      creditGp(gold, "myworld_guild_parcel_cancel", "길드 택배 발송 회수");
    }
    if (p.item_kind === "cons" && p.item_key && Number(p.item_qty || 0) > 0) {
      if (p.item_key === "magicStone" && Number.isFinite(Number(data.stoneBalance))) {
        state.player.consumables.magicStone = Number(data.stoneBalance);
        state.cloudMagicStone = Number(data.stoneBalance);
      } else {
        state.player.consumables[p.item_key] = Number(state.player.consumables?.[p.item_key] || 0) + Number(p.item_qty);
      }
    } else if (p.item_kind === "gear" && p.item_payload?.itemId) {
      state.player.inventory = state.player.inventory || [];
      state.player.inventory.push({
        uid: `gpr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        itemId: p.item_payload.itemId,
        enchant: Number(p.item_payload.enchant || 0)
      });
    }
    SFX.coin();
    showBanner(`↩️ 미수령 택배(${formatGuildParcelSummary(p)})를 회수했습니다.`, 4500, "info");
    updateHUD();
    saveLocal();
    await syncGuildParcels();
    renderGuildModal();
  }

  function handleIncomingGuildAlert(alertRow) {
    if (!alertRow || !state.myGuild || alertRow.guild_id !== state.myGuild.id) return;
    if (seenGuildAlertIds.has(alertRow.id)) return;
    seenGuildAlertIds.add(alertRow.id);
    state.guildAlerts = [alertRow, ...(state.guildAlerts || []).filter((a) => a.id !== alertRow.id)].slice(0, 15);
    updateGuildAlertBadge();

    const isSiegeRally = String(alertRow.message || "").includes("길드 공성 소환");
    if (!isSiegeRally && alertRow.tile_key && state.territories[alertRow.tile_key]) {
      state.territories[alertRow.tile_key].underAttackUntil = Date.now() + 20 * 60 * 1000;
      renderTerritoryTile(alertRow.tile_key);
    }

    // 본인이 직접 보낸 공성 소환 요청은 본인에게 팝업하지 않음
    if (isSiegeRally && alertRow.attacker_name && alertRow.attacker_name === state.player?.charName) {
      if ($("guildModal")?.classList.contains("open")) renderGuildModal();
      return;
    }

    SFX.alarm();
    if (isSiegeRally) {
      showTerritoryAlertModal(
        `⚔️ [길드 공성 소환!] ${state.myGuild.emblem || "🛡️"} ${state.myGuild.name} 합동 공성 출동!`,
        `<strong>${alertRow.attacker_name || "길드원"}</strong>님이 <strong>${alertRow.defender_name || alertRow.tile_key}</strong> 공성 현장으로 소환을 요청했습니다!<br><br>` +
        `${alertRow.message || ""}<br><br>` +
        `<span style="color:#fde047;font-weight:900;">⚡ 아래 [수락 · 공성 현장 즉시 워프]를 누르면 해당 공성 현장으로 즉시 순간이동합니다!</span>`,
        alertRow.tile_key,
        {
          isGuildWarp: true,
          isSiegeRally: true,
          lat: Number.isFinite(Number(alertRow.lat)) ? Number(alertRow.lat) : null,
          lng: Number.isFinite(Number(alertRow.lng)) ? Number(alertRow.lng) : null,
          label: alertRow.defender_name || alertRow.tile_key,
          btnLabel: "⚡ 수락 · 공성 현장 즉시 워프"
        }
      );
    } else {
      showTerritoryAlertModal(
        `🚨 [길드 긴급 선전포고!] ${state.myGuild.emblem || "🛡️"} ${state.myGuild.name} 합동 방어 출동!`,
        `<strong>${alertRow.attacker_name || "적대 세력"}</strong>이(가) 동맹 <strong>${alertRow.defender_name || "길드원"}</strong>님의 영지(<code>${alertRow.tile_key}</code>)에 선전포고했습니다!<br><br>` +
        `${alertRow.message || ""}<br><br>` +
        `<span style="color:#6ee7b7;font-weight:900;">⚡ 지금 즉시 동맹 성으로 무료 워프 후 🪖 군단 지휘에서 경비대·공성 병기를 소환해 함께 성을 지키세요!</span>`,
        alertRow.tile_key,
        {
          isGuildWarp: true,
          isSiegeRally: false,
          lat: Number.isFinite(Number(alertRow.lat)) ? Number(alertRow.lat) : null,
          lng: Number.isFinite(Number(alertRow.lng)) ? Number(alertRow.lng) : null,
          label: alertRow.defender_name || alertRow.tile_key,
          btnLabel: "🛡️ 수락 · 동맹 성 즉시 워프"
        }
      );
    }
    if ($("guildModal")?.classList.contains("open")) renderGuildModal();
  }

  async function syncMyGuildState(refreshTiles = true) {
    if (!state.authenticated || !supabase) return;
    try {
      const { data: myMemRows } = await supabase
        .from("myworld_guild_members")
        .select("guild_id, role, char_name, joined_at")
        .eq("user_id", state.userId)
        .eq("is_active", true)
        .limit(1);

      const myMem = (myMemRows && myMemRows[0]) || null;
      if (!myMem) {
        state.myGuild = null;
        state.guildMembers = [];
        state.guildAllyIds = new Set();
        state.guildAlerts = [];
        const { data: allGuilds } = await supabase
          .from("myworld_guilds")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(30);
        state.guildAllList = allGuilds || [];
        updateGuildAlertBadge();
        if (refreshTiles) Object.keys(state.territories).forEach((k) => renderTerritoryTile(k));
        return;
      }

      const [guildRes, memRes, alertRes] = await Promise.all([
        supabase.from("myworld_guilds").select("*").eq("id", myMem.guild_id).eq("is_active", true).maybeSingle(),
        supabase.from("myworld_guild_members").select("*").eq("guild_id", myMem.guild_id).eq("is_active", true).order("joined_at", { ascending: true }),
        supabase.from("myworld_guild_alerts").select("*").eq("guild_id", myMem.guild_id).order("created_at", { ascending: false }).limit(12)
      ]);

      state.myGuild = guildRes.data || null;
      state.guildMembers = memRes.data || [];
      state.guildAllyIds = new Set(state.guildMembers.map((m) => m.user_id).filter(Boolean));
      state.guildAlerts = alertRes.data || [];
      const now = Date.now();
      state.guildAlerts.forEach((a) => {
        seenGuildAlertIds.add(a.id);
        if (a.tile_key && state.territories[a.tile_key] && (now - new Date(a.created_at).getTime()) < 20 * 60 * 1000) {
          state.territories[a.tile_key].underAttackUntil = Math.max(
            state.territories[a.tile_key].underAttackUntil || 0,
            new Date(a.created_at).getTime() + 20 * 60 * 1000
          );
        }
      });
      await syncGuildParcels();
      updateGuildAlertBadge();
      if (refreshTiles) Object.keys(state.territories).forEach((k) => renderTerritoryTile(k));
    } catch (_) {}
  }

  function warpToGuildTerritory(tileKey, fallbackLat = null, fallbackLng = null, opts = {}) {
    const isSiegeRally = Boolean(opts?.isSiegeRally);
    const isSiegeAlert = Boolean(opts?.isSiegeAlert || isSiegeRally);
    let lat = Number.isFinite(fallbackLat) ? fallbackLat : null;
    let lng = Number.isFinite(fallbackLng) ? fallbackLng : null;
    const terr = tileKey ? state.territories[tileKey] : null;
    if (isSiegeAlert) {
      const wsState = terr ? getTerritoryWarStatus(terr).state : "unknown";
      const createdMs = opts?.createdAt ? new Date(opts.createdAt).getTime() : 0;
      const expiredByAge = createdMs > 0 && (Date.now() - createdMs >= 40 * 60 * 1000);
      if ((terr && wsState === "none") || expiredByAge) {
        return notifyError("이미 종료된 공성전입니다. 무료 이동을 사용할 수 없습니다.");
      }
    }
    if (terr) {
      lat = terr.castleLat ?? terr.bounds?.centerLat ?? lat;
      lng = terr.castleLng ?? terr.bounds?.centerLng ?? lng;
    } else if (tileKey && (lat === null || lng === null)) {
      const p = parseTileKey(tileKey);
      if (p) {
        const b = tileToBounds(p.x, p.y, p.z || TILE_ZOOM);
        lat = b.centerLat;
        lng = b.centerLng;
      }
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return notifyError("이동할 영지 좌표를 찾을 수 없습니다.");
    }
    // 공성 현장 워프 시 성 한가운데가 아닌 공성 외곽(약 30m 남동쪽)에 착지
    if (isSiegeRally) {
      lat = lat - 0.00024;
      lng = lng + 0.00018;
      if (tileKey) {
        state.guildSiegeRallyTileKey = tileKey;
        state.guildSiegeRallyUntil = Date.now() + 45 * 60 * 1000;
        state.activeSiegeTileKey = tileKey;
      }
    }
    state.pos.lat = lat;
    state.pos.lng = lng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    ensurePlayerMarker();
    playerMarker.setLatLng([lat, lng]);
    ensureSurroundingTerritories(lat, lng);
    map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true });
    $("guildModal")?.classList.remove("open");
    $("alertModal")?.classList.remove("open");
    SFX.conquer();
    spawnBurst(lat, lng, isSiegeRally ? "#facc15" : "#34d399", 115);
    const placeLabel = opts?.label || terr?.cityName || terr?.ownerName || tileKey;
    if (isSiegeRally) {
      syncActiveWarDeclarations().then(() => updateSiegeHudBar()).catch(() => {});
      syncLiveMultiplayerPresence(true);
      showBanner(`⚡ [길드 공성 소환 수락!] [${placeLabel}] 공성 현장으로 즉시 워프했습니다! 🪖 군단 지휘로 병기를 소환해 합동 공성하세요!`, 6000, "ok");
    } else {
      syncLiveMultiplayerPresence(true);
      showBanner(`🤝 동맹 영지(${placeLabel})로 무료 워프 완료! 선전포고·침입 시 🪖 버튼으로 지원군을 소환하세요!`, 5500, "ok");
    }
    saveLocal();
  }

  function renderGuildModal() {
    const body = $("guildModalBody");
    if (!body) return;

    if (!state.authenticated) {
      body.innerHTML = `<div class="info-box">🤝 길드(연맹) 기능은 <strong>ONETORIA 로그인</strong> 후 이용할 수 있습니다.</div>`;
      return;
    }

    if (!state.myGuild) {
      const listHtml = (state.guildAllList || []).length > 0
        ? state.guildAllList.map((g) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(16,185,129,0.35);margin-bottom:6px;">
              <div>
                <div style="font-size:13px;font-weight:900;color:#6ee7b7;">${g.emblem || "🛡️"} [${g.tag}] ${g.name}</div>
                <div style="font-size:11px;color:#94a3b8;">길드장: ${g.leader_name} · ${g.notice || "합동 공성 연맹"}</div>
              </div>
              <button class="m-btn gold guild-join-btn" data-gid="${g.id}" type="button" style="width:auto;min-width:74px;margin:0;padding:7px 12px;font-size:12px;">가입</button>
            </div>
          `).join("")
        : `<div style="font-size:12px;color:#94a3b8;text-align:center;padding:12px 0;">아직 창설된 길드가 없습니다. 첫 길드를 창설해 연맹을 이끌어보세요!</div>`;

      body.innerHTML = `
        <div class="info-box" style="border-color:rgba(16,185,129,0.5);">
          <strong style="color:#6ee7b7;">🤝 길드(연맹) 3대 핵심 혜택</strong><br>
          1. <strong>동맹 영지 무료 이동:</strong> 길드원의 모든 영지로 즉시 무료 이동!<br>
          2. <strong>동맹 영지 방어 지원군 소환:</strong> 동맹 성이 선전포고·공격받을 때 내 경비대·공성 병기를 동맹 영지에 즉시 소환해 합동 방어!<br>
          3. <strong>10분 선전포고 긴급 경보 공유:</strong> 누가 길드원 성에 선전포고하면 전 길드원에게 실시간 경보 + 1클릭 출동!
        </div>
        <div style="padding:10px;border-radius:10px;background:rgba(6,78,59,0.28);border:1px solid rgba(16,185,129,0.45);margin-bottom:12px;">
          <div style="font-size:12px;font-weight:900;color:#a7f3d0;margin-bottom:4px;">🏰 새 길드(연맹) 창설</div>
          <div style="font-size:11px;color:#fde68a;margin-bottom:6px;line-height:1.45;">
            ⚠️ 창설 조건: <strong>Lv.10 이상</strong> (현재 Lv.${state.player?.level || 1}) · <strong>💎 마정석 50,000개</strong> (보유 ${Number(state.player?.consumables?.magicStone || 0).toLocaleString()}개)
          </div>
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <input id="guildNameInput" class="input-box" style="margin:0;flex:2;" maxlength="16" placeholder="길드 이름 (2~16자)" />
            <input id="guildTagInput" class="input-box" style="margin:0;flex:1;" maxlength="4" placeholder="약칭 (1~4자)" />
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <select id="guildEmblemSelect" class="input-box" style="margin:0;width:90px;">
              <option value="🛡️">🛡️</option>
              <option value="⚔️">⚔️</option>
              <option value="🐉">🐉</option>
              <option value="👑">👑</option>
              <option value="🦅">🦅</option>
              <option value="🔥">🔥</option>
            </select>
            <button id="createGuildBtn" class="m-btn gold" type="button" style="margin:0;flex:1;">✨ 길드 창설 (💎50,000)</button>
          </div>
        </div>
        <div style="font-size:12px;font-weight:900;color:#fde047;margin-bottom:6px;">📜 모집 중인 길드 목록 (${(state.guildAllList || []).length}개)</div>
        ${listHtml}
      `;

      $("createGuildBtn")?.addEventListener("click", async () => {
        const myLv = Number(state.player?.level || 1);
        const myStones = Number(state.player?.consumables?.magicStone || 0);
        if (myLv < 10) return notifyError(`길드 창설은 레벨 10 이상만 가능합니다! (현재 Lv.${myLv})`);
        if (myStones < 50000) return notifyError(`길드 창설에는 💎 마정석 50,000개가 필요합니다! (현재 보유: ${myStones.toLocaleString()}개)`);

        const name = ($("guildNameInput")?.value || "").trim();
        const tag = ($("guildTagInput")?.value || "").trim();
        const emblem = $("guildEmblemSelect")?.value || "🛡️";
        if (name.length < 2) return notifyError("길드 이름은 2자 이상 입력해주세요.");
        if (tag.length < 1) return notifyError("길드 약칭(태그)을 1~4자 입력해주세요.");
        const { data, error } = await supabase.rpc("myworld_create_guild", {
          p_name: name,
          p_tag: tag,
          p_emblem: emblem,
          p_leader_name: state.player?.charName || "영주"
        });
        if (error || !data?.ok) return notifyError(data?.error || error?.message || "길드 창설 실패");
        state.player.consumables.magicStone = Math.max(0, myStones - 50000);
        updateHUD();
        saveLocal();
        syncProfileToSupabase();
        SFX.conquer();
        showBanner(`🤝 [${tag.toUpperCase()}] ${name} 길드가 창설되었습니다! (💎 마정석 -50,000개)`, 5000, "ok");
        await syncMyGuildState(true);
        renderGuildModal();
      });

      body.querySelectorAll(".guild-join-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const gid = btn.dataset.gid;
          const { data, error } = await supabase.rpc("myworld_join_guild", {
            p_guild_id: gid,
            p_char_name: state.player?.charName || "모험가"
          });
          if (error || !data?.ok) return notifyError(data?.error || error?.message || "길드 가입 실패");
          SFX.conquer();
          showBanner("🤝 길드(연맹)에 합류했습니다! 동맹 영지 무료 이동 및 합동 방어가 활성화됩니다!", 5000, "ok");
          await syncMyGuildState(true);
          renderGuildModal();
        });
      });
      return;
    }

    // Joined Guild View
    const g = state.myGuild;
    const now = Date.now();
    const allyTerrs = Object.values(state.territories).filter((t) => t.ownerId && state.guildAllyIds.has(t.ownerId));
    const recentAlerts = (state.guildAlerts || []).slice(0, 6);

    const alertsHtml = recentAlerts.length > 0
      ? recentAlerts.map((a) => {
          const minsAgo = Math.max(0, Math.floor((now - new Date(a.created_at).getTime()) / 60000));
          const tInfo = a.tile_key ? state.territories[a.tile_key] : null;
          const wsState = tInfo ? getTerritoryWarStatus(tInfo).state : "unknown";
          const isActiveSiege = (tInfo ? wsState !== "none" : false) || (!tInfo && minsAgo < 40);
          const isHot = isActiveSiege && minsAgo < 20;
          const isRally = String(a.message || "").includes("길드 공성 소환");
          const actionHtml = isActiveSiege
            ? `<button class="m-btn gold guild-warp-alert-btn" data-tk="${a.tile_key}" data-lat="${a.lat}" data-lng="${a.lng}" data-rally="${isRally ? "1" : "0"}" data-created="${a.created_at || ""}" data-label="${(a.defender_name || a.tile_key || "").replace(/"/g, "&quot;")}" type="button" style="width:auto;min-width:86px;margin:0;padding:6px 10px;font-size:11px;">${isRally ? "⚡ 수락·워프" : "🛡️ 방어 출동"}</button>`
            : `<span style="font-size:10.5px;color:#64748b;font-weight:700;white-space:nowrap;padding:4px 8px;border-radius:8px;background:rgba(30,41,59,0.65);">종료됨</span>`;
          return `
            <div style="padding:8px 10px;border-radius:10px;background:${isHot ? (isRally ? "rgba(180,83,9,0.28)" : "rgba(185,28,28,0.28)") : "rgba(15,23,42,0.75)"};border:1px solid ${isHot ? (isRally ? "#facc15" : "#f87171") : "rgba(148,163,184,0.25)"};margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="font-size:11px;line-height:1.4;">
                <div style="font-weight:900;color:${isHot ? (isRally ? "#fde047" : "#fca5a5") : "#cbd5e1"};">${isRally ? "⚔️ 공성 소환" : (isHot ? "🚨 긴급" : "📜 기록")} · ${minsAgo}분 전</div>
                <div style="color:#e2e8f0;">${a.message || `${a.attacker_name} → ${a.defender_name} 성 공격`}</div>
              </div>
              ${actionHtml}
            </div>
          `;
        }).join("")
      : `<div style="font-size:11px;color:#94a3b8;padding:6px 0;">최근 선전포고 긴급 경보가 없습니다. (동맹 성이 선전포고되면 즉시 경보가 울립니다)</div>`;

    const allyTerrHtml = allyTerrs.length > 0
      ? allyTerrs.slice(0, 20).map((t) => {
          const isMe = t.ownerId === state.userId;
          const underAtk = t.underAttackUntil && now < t.underAttackUntil;
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;background:rgba(15,23,42,0.82);border:1px solid ${underAtk ? "#ef4444" : "rgba(16,185,129,0.35)"};margin-bottom:5px;">
              <div style="font-size:11.5px;">
                <strong style="color:${isMe ? "#fde047" : "#6ee7b7"};">${t.isCapital ? "👑" : "🏰"} ${t.cityName || t.ownerName}</strong>
                <span style="color:#94a3b8;"> (${isMe ? "내 영지" : t.ownerName} · Lv.${t.castleLevel || 1})</span>
                ${underAtk ? `<span style="color:#fca5a5;font-weight:900;"> 🔥 전투 중!</span>` : ""}
              </div>
              <button class="m-btn ghost guild-warp-terr-btn" data-tk="${t.tileKey}" type="button" style="width:auto;margin:0;padding:5px 10px;font-size:11px;border-color:#10b981;color:#6ee7b7;">⚡ 무료 이동</button>
            </div>
          `;
        }).join("")
      : `<div style="font-size:11px;color:#94a3b8;padding:6px 0;">아직 로드된 동맹 영지가 없습니다. 길드원이 성을 점령하면 여기에 표시됩니다.</div>`;

    const membersHtml = state.guildMembers.map((m) => `
      <span style="display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:999px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);font-size:11px;font-weight:800;color:#d1fae5;margin:0 4px 4px 0;">
        ${m.role === "leader" ? "👑" : "🛡️"} ${m.char_name}${m.user_id === state.userId ? " (나)" : ""}
      </span>
    `).join("");

    // 📦 길드 택배함 데이터 준비 (받은 미수령 택배 · 보낸 미수령 택배 · 발송 폼)
    const recvParcels = (state.guildParcels || []).filter((p) => p.recipient_id === state.userId && p.status === "pending");
    const sentParcels = (state.guildParcels || []).filter((p) => p.sender_id === state.userId && p.status === "pending");
    const otherMembers = (state.guildMembers || []).filter((m) => m.user_id && m.user_id !== state.userId);
    const ownedConsOpts = GUILD_PARCEL_CONS_LIST
      .map((c) => ({ ...c, qty: Number(state.player?.consumables?.[c.key] || 0) }))
      .filter((c) => c.qty > 0);
    const unequippedGearOpts = (state.player?.inventory || [])
      .filter((it) => !isEquipped(state.player, it.uid))
      .map((it) => {
        const cat = ITEM_CATALOG[it.itemId];
        return { uid: it.uid, label: `${cat?.icon || "⚔️"} ${cat?.name || it.itemId}${it.enchant > 0 ? ` +${it.enchant}` : ""}` };
      });

    const recvParcelsHtml = recvParcels.length > 0
      ? recvParcels.map((p) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(202,138,4,0.2);border:1px solid #facc15;margin-bottom:6px;">
            <div style="font-size:11.5px;line-height:1.4;">
              <div style="font-weight:900;color:#fde047;">📥 보낸이: ${escHtmlMarket(p.sender_name || "길드원")}</div>
              <div style="color:#fff;font-weight:800;">${escHtmlMarket(formatGuildParcelSummary(p))}</div>
              ${p.memo ? `<div style="font-size:10.5px;color:#cbd5e1;">💌 ${escHtmlMarket(p.memo)}</div>` : ""}
            </div>
            <button class="m-btn gold guild-claim-parcel-btn" data-pid="${p.id}" type="button" style="width:auto;min-width:74px;margin:0;padding:6px 10px;font-size:11px;">🎁 수령</button>
          </div>
        `).join("")
      : `<div style="font-size:11px;color:#94a3b8;padding:4px 0;">도착한 미수령 길드 택배가 없습니다.</div>`;

    const sentParcelsHtml = sentParcels.length > 0
      ? `<div style="font-size:11px;font-weight:800;color:#94a3b8;margin:8px 0 4px;">📤 보낸 택배 (상대 미수령 · 회수 가능)</div>` + sentParcels.map((p) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:9px;background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.3);margin-bottom:5px;">
            <div style="font-size:11px;">
              <strong style="color:#7dd3fc;">→ ${escHtmlMarket(p.recipient_name || "길드원")}</strong> · ${escHtmlMarket(formatGuildParcelSummary(p))}
            </div>
            <button class="m-mini guild-cancel-parcel-btn" data-pid="${p.id}" type="button">↩️ 회수</button>
          </div>
        `).join("")
      : "";

    const parcelFormHtml = otherMembers.length > 0
      ? `
        <div style="padding:10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.4);margin-top:6px;">
          <div style="font-size:11.5px;font-weight:900;color:#7dd3fc;margin-bottom:6px;">📮 길드원에게 골드·물품 택배 발송 (수수료 무료)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
            <select id="parcelRecipientSel" style="padding:7px 8px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.35);font-size:11.5px;">
              ${otherMembers.map((m) => `<option value="${m.user_id}">${m.role === "leader" ? "👑 " : ""}${escHtmlMarket(m.char_name)}</option>`).join("")}
            </select>
            <input id="parcelGoldInput" type="number" min="0" max="${Math.floor(state.gpBalance)}" placeholder="🪙 보낼 골드 (보유 ${Math.floor(state.gpBalance).toLocaleString()})" style="padding:7px 8px;border-radius:8px;background:#0f172a;color:#fde047;border:1px solid rgba(250,204,21,0.4);font-size:11.5px;" />
          </div>
          <div style="display:grid;grid-template-columns:2fr 1fr;gap:6px;margin-bottom:6px;">
            <select id="parcelItemSel" style="padding:7px 8px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.35);font-size:11.5px;">
              <option value="none">물품 첨부 안 함 (골드만 발송)</option>
              ${ownedConsOpts.map((c) => `<option value="cons:${c.key}">${c.label} (보유 ${c.qty.toLocaleString()}개)</option>`).join("")}
              ${unequippedGearOpts.map((g) => `<option value="gear:${g.uid}">[장비] ${escHtmlMarket(g.label)}</option>`).join("")}
            </select>
            <input id="parcelQtyInput" type="number" min="1" value="1" placeholder="수량" disabled style="padding:7px 8px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.35);font-size:11.5px;" />
          </div>
          <div style="display:flex;gap:6px;">
            <input id="parcelMemoInput" type="text" maxlength="80" placeholder="💌 메모 (선택 · 예: 공성 물약 지원!)" style="flex:1;padding:7px 8px;border-radius:8px;background:#0f172a;color:#e2e8f0;border:1px solid rgba(148,163,184,0.35);font-size:11.5px;" />
            <button id="sendGuildParcelBtn" class="m-btn gold" type="button" style="width:auto;min-width:94px;margin:0;padding:7px 12px;font-size:11.5px;">📦 발송</button>
          </div>
        </div>
      `
      : `<div style="font-size:11px;color:#94a3b8;padding:4px 0;">택배를 보낼 다른 길드원이 아직 없습니다.</div>`;

    body.innerHTML = `
      <div class="info-box" style="border-color:rgba(16,185,129,0.65);background:linear-gradient(135deg,rgba(6,78,59,0.45),rgba(15,23,42,0.9));">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div>
            <div style="font-size:15px;font-weight:900;color:#6ee7b7;">${g.emblem || "🛡️"} [${g.tag}] ${g.name}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">길드장: ${g.leader_name} · 길드원 ${state.guildMembers.length}/30명 · 동맹 영지 ${allyTerrs.length}개</div>
          </div>
          <button id="leaveGuildBtn" class="m-btn ghost" type="button" style="width:auto;margin:0;padding:5px 10px;font-size:11px;border-color:rgba(248,113,113,0.6);color:#fca5a5;">탈퇴</button>
        </div>
      </div>

      <div style="font-size:12px;font-weight:900;color:#fde047;margin:8px 0 5px;">📦 길드 택배함 ${recvParcels.length > 0 ? `<span style="color:#fb7185;">(미수령 ${recvParcels.length}건!)</span>` : ""}</div>
      ${recvParcelsHtml}
      ${parcelFormHtml}
      ${sentParcelsHtml}

      <div style="font-size:12px;font-weight:900;color:#fca5a5;margin:10px 0 5px;">🚨 선전포고 · 합동 방어 · 공성 소환 경보</div>
      ${alertsHtml}

      <div style="font-size:12px;font-weight:900;color:#6ee7b7;margin:10px 0 5px;">🏰 동맹 영지 무료 빠른 이동 (${allyTerrs.length}개)</div>
      ${allyTerrHtml}

      <div style="font-size:12px;font-weight:900;color:#fde047;margin:10px 0 5px;">👥 길드원 명단 (${state.guildMembers.length}명)</div>
      <div style="display:flex;flex-wrap:wrap;">${membersHtml}</div>
    `;

    const parcelItemSel = $("parcelItemSel");
    const parcelQtyInput = $("parcelQtyInput");
    if (parcelItemSel && parcelQtyInput) {
      parcelItemSel.onchange = () => {
        const val = parcelItemSel.value || "none";
        if (val.startsWith("cons:")) {
          const cKey = val.slice(5);
          const maxQ = Number(state.player?.consumables?.[cKey] || 1);
          parcelQtyInput.disabled = false;
          parcelQtyInput.max = String(maxQ);
          parcelQtyInput.value = "1";
        } else {
          parcelQtyInput.disabled = true;
          parcelQtyInput.value = "1";
        }
      };
    }

    $("sendGuildParcelBtn")?.addEventListener("click", async () => {
      const recipientId = $("parcelRecipientSel")?.value || "";
      const goldAmount = Number($("parcelGoldInput")?.value || 0);
      const rawItem = $("parcelItemSel")?.value || "none";
      const itemQty = Number($("parcelQtyInput")?.value || 1);
      const memo = $("parcelMemoInput")?.value || "";
      let itemKind = "none", itemKey = null, gearUid = null;
      if (rawItem.startsWith("cons:")) {
        itemKind = "cons";
        itemKey = rawItem.slice(5);
      } else if (rawItem.startsWith("gear:")) {
        itemKind = "gear";
        gearUid = rawItem.slice(5);
      }
      await sendGuildParcel({ recipientId, goldAmount, itemKind, itemKey, itemQty, gearUid, memo });
    });

    body.querySelectorAll(".guild-claim-parcel-btn").forEach((btn) => {
      btn.addEventListener("click", () => claimGuildParcel(btn.dataset.pid));
    });

    body.querySelectorAll(".guild-cancel-parcel-btn").forEach((btn) => {
      btn.addEventListener("click", () => cancelGuildParcel(btn.dataset.pid));
    });

    $("leaveGuildBtn")?.addEventListener("click", async () => {
      if (!confirm("정말로 현재 길드(연맹)에서 탈퇴하시겠습니까?")) return;
      const { data, error } = await supabase.rpc("myworld_leave_guild");
      if (error || !data?.ok) return notifyError(data?.error || error?.message || "탈퇴 실패");
      showBanner("길드(연맹)에서 탈퇴했습니다.", 4000, "info");
      await syncMyGuildState(true);
      renderGuildModal();
    });

    body.querySelectorAll(".guild-warp-alert-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        warpToGuildTerritory(btn.dataset.tk, Number(btn.dataset.lat), Number(btn.dataset.lng), {
          isSiegeRally: btn.dataset.rally === "1",
          isSiegeAlert: true,
          createdAt: btn.dataset.created || "",
          label: btn.dataset.label || ""
        });
      });
    });

    body.querySelectorAll(".guild-warp-terr-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        warpToGuildTerritory(btn.dataset.tk);
      });
    });
  }

  async function openGuildModal() {
    $("guildModal")?.classList.add("open");
    renderGuildModal();
    await syncMyGuildState(true);
    renderGuildModal();
  }

  $("openGuildBtn")?.addEventListener("click", () => openGuildModal());
  $("closeGuildBtn")?.addEventListener("click", () => $("guildModal")?.classList.remove("open"));

  $("openGuideBtn").onclick = () => $("guideModal").classList.add("open");
  $("closeGuideBtn").onclick = () => $("guideModal").classList.remove("open");
  $("openMarketBtn").onclick = () => {
    document.querySelectorAll(".tool-tray.open").forEach((t) => t.classList.remove("open"));
    document.querySelectorAll(".tool-group-btn.group-open").forEach((b) => b.classList.remove("group-open"));
    warpToTradePlaza();
  };
  $("closeMarketBtn").onclick = () => $("marketModal").classList.remove("open");
  $("marketTabs")?.querySelectorAll("[data-mkt]").forEach((btn) => {
    btn.onclick = () => openMarketModal(btn.dataset.mkt);
  });
  $("globalAdBar")?.addEventListener("click", () => {
    $("globalAdBar").classList.remove("open");
    openMarketModal("browse");
  });
  $("openAdMarketBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    $("globalAdBar").classList.remove("open");
    openMarketModal("browse");
  });
  $("openMissionBtn").onclick = () => openMissionModal(activeMissionTab);
  $("closeMissionBtn").onclick = () => $("missionModal").classList.remove("open");
  $("missionTabs")?.querySelectorAll("[data-mtab]").forEach((btn) => {
    btn.onclick = () => openMissionModal(btn.dataset.mtab);
  });
  $("openArmyBtn").onclick = () => openArmyModal();
  $("closeArmyBtn").onclick = () => $("armyModal").classList.remove("open");
  $("openCombatLogBtn").onclick = () => openCombatLogModal("all");
  $("closeCombatLogBtn").onclick = () => $("combatLogModal").classList.remove("open");
  $("clearCombatLogBtn").onclick = () => {
    state.combatHistory = [];
    renderCombatLogList(activeCombatLogFilter);
  };
  $("combatLogTabs")?.querySelectorAll("[data-clog]").forEach((btn) => {
    btn.onclick = () => openCombatLogModal(btn.dataset.clog);
  });

  function focusMyCharacter() {
    if (!state.pos?.lat || !state.pos?.lng) return;
    ensurePlayerMarker();
    map.setView([state.pos.lat, state.pos.lng], Math.max(map.getZoom(), 17), { animate: true });
    SFX.click();
    spawnBurst(state.pos.lat, state.pos.lng, "#facc15", 130);
    spawnBurst(state.pos.lat, state.pos.lng, "#38bdf8", 85);
    floatText(state.pos.lat, state.pos.lng, "📍 내 캐릭터!", "#fde047");
    showFrontToast(`📍 [${state.player?.charName || "내 캐릭터"}] 위치로 이동했습니다!`, "info", 2200);
  }
  const findMeBtn = $("findMeBtn");
  if (findMeBtn) findMeBtn.onclick = () => focusMyCharacter();

  // 🏯 내 수도(본진)로 바로 워프 (v0.340) — 수도가 없으면 내 영지 중 첫 번째, 영지가 없으면 안내만
  let lastCapitalWarpAt = 0;
  function warpToMyCapital() {
    if (!state.player?.created) return notifyError("캐릭터를 먼저 만들어 주세요.");
    if (state.isDead) return notifyError("사망 중에는 워프할 수 없습니다. 먼저 부활하세요.");
    const myOwned = Object.values(state.territories).filter((t) => t.ownerId === state.userId);
    const home = myOwned.find((t) => t.isCapital) || myOwned[0];
    if (!home?.bounds) return notifyError("아직 수도(본진)가 없습니다. 먼저 영지를 점령하세요!");
    const now = Date.now();
    if (now - lastCapitalWarpAt < 3000) return; // 연타 방지
    lastCapitalWarpAt = now;
    const cLat = home.castleLat ?? home.bounds.centerLat;
    const cLng = home.castleLng ?? home.bounds.centerLng;
    const lat = cLat - 0.00018; // 성 바로 아래 안전지대 (부활 지점과 동일)
    const lng = cLng;
    try { clearNightclubMonsters(); } catch (_) {}
    state.pos.lat = lat;
    state.pos.lng = lng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    state.pendingTarget = null;
    ensurePlayerMarker();
    playerMarker?.setLatLng?.([lat, lng]);
    if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
    ensureSurroundingTerritories(lat, lng);
    syncLiveMultiplayerPresence?.(true, true);
    try { map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true }); } catch (_) {}
    try { SFX.conquer(); } catch (_) {}
    spawnBurst(lat, lng, "#facc15", 110);
    const name = home.cityName || home.tileKey;
    showBanner(home.isCapital ? `🏯 내 수도 [${name}]로 워프했습니다!` : `🏯 수도가 없어 내 영지 [${name}]로 워프했습니다.`, 3500, "ok");
    saveLocal();
  }
  const warpCapitalBtn = $("warpCapitalBtn");
  if (warpCapitalBtn) warpCapitalBtn.onclick = () => { frozenAbyssApi?.clearGateLeash?.(); dragonLairApi?.clearGateLeash?.(); closeRightToolTrays(); warpToMyCapital(); };
  document.querySelector(".hud-tl")?.addEventListener("click", () => focusMyCharacter());

  $("gpsBtn").onclick = () => syncRealGPS(true);

  // 🧭 지도 좌표 이동 (v0.543 · 모든 유저 지도 시점 이동 / 일반 유저는 조건 미달 시 캐릭터 이동 차단, 관리자는 즉시 워프 가능)
  let coordJumpMarker = null;
  let coordJumpTimer = null;
  function parseLatLngInput(raw) {
    const s = String(raw || "").trim();
    const m = s.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]+\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!m) return null;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -85 || lat > 85 || lng < -180 || lng > 180) return null;
    return { lat, lng };
  }
  function clearCoordJumpMarker() {
    if (coordJumpTimer) { clearTimeout(coordJumpTimer); coordJumpTimer = null; }
    if (coordJumpMarker) {
      try { map.removeLayer(coordJumpMarker); } catch (_) {}
      coordJumpMarker = null;
    }
  }
  function showCoordJumpMarker(lat, lng) {
    clearCoordJumpMarker();
    const label = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    coordJumpMarker = L.marker([lat, lng], {
      zIndexOffset: 900,
      icon: L.divIcon({
        className: "",
        html: `<div style="transform:translate(-50%,-100%);display:inline-flex;flex-direction:column;align-items:center;pointer-events:auto;cursor:pointer;" title="클릭하면 핀 제거">
          <div style="padding:4px 9px;border-radius:999px;background:rgba(15,23,42,0.92);border:1.5px solid #38bdf8;color:#e0f2fe;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,0.55);font-family:'JetBrains Mono',monospace;">📍 ${label}</div>
          <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #38bdf8;margin-top:-1px;"></div>
        </div>`,
        iconSize: [0, 0]
      })
    }).addTo(map);
    coordJumpMarker.on("click", () => clearCoordJumpMarker());
    coordJumpTimer = setTimeout(clearCoordJumpMarker, 30000);
  }
  function jumpMapToCoords(lat, lng, wantMoveChar = false) {
    const targetTile = latLngToTile(lat, lng, TILE_ZOOM);
    const curTile = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM);
    try { map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: true }); } catch (_) {}
    showCoordJumpMarker(lat, lng);
    try { spawnBurst(lat, lng, "#38bdf8", 90); } catch (_) {}
    try { SFX.click(); } catch (_) {}

    if (!wantMoveChar) {
      showBanner(`🧭 좌표 (${lat.toFixed(4)}, ${lng.toFixed(4)}) 지도로 이동했습니다! (캐릭터 위치 유지 · 좌상단 프로필 클릭 시 복귀)`, 5000, "ok");
      return;
    }
    if (state.isAdmin) {
      adminInstantWarpTo(lat, lng, `좌표 (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
      return;
    }
    const allowed = canMoveToTile(
      targetTile.key,
      state.territories,
      state.userId,
      state.gps.tileKey,
      curTile.key,
      false,
      state.guildAllyIds,
      getActiveRaidTileKey(),
      getActiveGuildSiegeRallyTileKey()
    );
    if (!allowed) {
      notifyError(`⛔ 이동 조건(내 영지·인접·길드 동맹·실제 GPS 위치)에 맞지 않아 캐릭터를 이동할 수 없습니다. 지도에서 장소만 확인할 수 있습니다.`);
      return;
    }
    const isSailingNow = Boolean(oceanVoyageApi?.isSailing?.());
    if (!isSailingNow && map3dCtrl?.isPointOnWater?.(lat, lng) === true) {
      notifyError("🌊 바다 위 좌표는 범선 탑승 상태에서만 캐릭터가 이동할 수 있습니다. 지도에서 장소만 확인해 주세요.");
      return;
    }
    state.pos.targetLat = lat;
    state.pos.targetLng = lng;
    state.pendingTarget = null;
    showBanner(`🚶 이동 조건 충족! 좌표 (${lat.toFixed(4)}, ${lng.toFixed(4)}) 방향으로 캐릭터 이동을 시작합니다.`, 4200, "ok");
  }
  const openCoordJumpModal = () => {
    closeRightToolTrays();
    const modal = $("coordJumpModal");
    const inp = $("coordJumpInput");
    const hint = $("coordJumpCurrentHint");
    const mvBtn = $("coordJumpMoveBtn");
    if (!modal || !inp) return;
    const c = map.getCenter();
    if (hint) {
      hint.innerHTML = `현재 지도 중앙: <code style="color:#7dd3fc;">${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}</code> · 내 캐릭터: <code style="color:#fde047;">${Number(state.pos.lat || 0).toFixed(4)}, ${Number(state.pos.lng || 0).toFixed(4)}</code>`;
    }
    if (mvBtn) {
      mvBtn.textContent = state.isAdmin ? "⚡ 즉시 워프 (ADMIN)" : "🚶 캐릭터 이동";
    }
    modal.classList.add("open");
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
  };
  const coordJumpBtn = $("coordJumpBtn");
  if (coordJumpBtn) coordJumpBtn.onclick = openCoordJumpModal;
  const closeCoordJumpBtn = $("closeCoordJumpBtn");
  if (closeCoordJumpBtn) closeCoordJumpBtn.onclick = () => $("coordJumpModal")?.classList.remove("open");
  const runCoordJump = (wantMoveChar) => {
    const inp = $("coordJumpInput");
    const parsed = parseLatLngInput(inp?.value || "");
    if (!parsed) {
      notifyError("올바른 좌표를 입력해 주세요! (예: 42.0667, -93.4000 · 위도 -85~85, 경도 -180~180)");
      return;
    }
    $("coordJumpModal")?.classList.remove("open");
    jumpMapToCoords(parsed.lat, parsed.lng, wantMoveChar);
  };
  const coordJumpViewBtn = $("coordJumpViewBtn");
  if (coordJumpViewBtn) coordJumpViewBtn.onclick = () => runCoordJump(false);
  const coordJumpMoveBtn = $("coordJumpMoveBtn");
  if (coordJumpMoveBtn) coordJumpMoveBtn.onclick = () => runCoordJump(true);
  const coordJumpBackBtn = $("coordJumpBackBtn");
  if (coordJumpBackBtn) coordJumpBackBtn.onclick = () => {
    $("coordJumpModal")?.classList.remove("open");
    clearCoordJumpMarker();
    focusMyCharacter();
  };
  const coordJumpInput = $("coordJumpInput");
  if (coordJumpInput) {
    coordJumpInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        runCoordJump(false);
      }
    });
  }
  const renderSoundBtnIcon = () => {
    const sb = $("soundBtn");
    if (!sb) return;
    const host = sb.querySelector(".mw-ic-host");
    const svgHtml = getHudIconSvg(soundOn ? "sound_on" : "sound_off");
    if (host) host.innerHTML = svgHtml;
    else sb.innerHTML = svgHtml;
    sb.classList.toggle("btn-accent-crimson", !soundOn);
    sb.classList.toggle("btn-accent-cyan", soundOn);
  };
  $("soundBtn").onclick = () => {
    soundOn = !soundOn;
    localStorage.setItem("onetoria_myworld_sound", soundOn ? "on" : "off");
    renderSoundBtnIcon();
    try { notifySoundMaster(); } catch (_) {}
  };
  renderSoundBtnIcon();

  // 🎵 BGM · 효과음 볼륨 (v0.534 · 적용자: Claude): 장면별 배경음악 + 실내 환경음 차단
  try {
    initSoundMixer({
      getScene: () => {
        try { if (oceanVoyageApi?.isSailing?.() || state.player?.sailing) return "sea"; } catch (_) {}
        try {
          const pos = state.pos;
          if (pos && Number.isFinite(pos.lat) && myIslandApi?.isNearAnyIsland?.(pos.lat, pos.lng, 1200)) return "island";
        } catch (_) {}
        return "world";
      }
    });
  } catch (e) { console.warn("sound mixer init failed", e); }
  const volumeBtn = $("volumeBtn");
  if (volumeBtn) volumeBtn.onclick = (e) => { e.stopPropagation(); toggleVolumePanel(); };

  map3dCtrl = initMap3dController({
    map,
    getCurrentBaseLayer: () => mapLayers[currentLayerKey],
    removeCurrentBaseLayer: () => { try { map.removeLayer(mapLayers[currentLayerKey]); } catch (_) {} },
    restoreCurrentBaseLayer: () => { try { if (!map.hasLayer(mapLayers[currentLayerKey])) mapLayers[currentLayerKey].addTo(map); } catch (_) {} },
    showBanner,
    buttonEl: $("map3dBtn")
  });

  $("layerBtn").onclick = () => {
    map3dCtrl.disableForBaseLayerSwitch();
    try { map.removeLayer(mapLayers[currentLayerKey]); } catch (_) {}
    currentLayerKey = currentLayerKey === "street" ? "sat" : currentLayerKey === "sat" ? "terrain" : "street";
    mapLayers[currentLayerKey].addTo(map);
    const lbl = { street: "일반 구글맵", sat: "위성 하이브리드맵", terrain: "지형도" }[currentLayerKey];
    showBanner(`🗺️ ${lbl} 모드로 전환되었습니다.`);
  };

  // Bottom Skill & Quick Action Dock
  document.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.onclick = () => castSkill(btn.dataset.skill);
  });
  // ⌨️ 스킬 단축키 1~5 (입력창에 글자를 치는 중에는 무시)
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) return;
    // ❤️ 빨간 물약 단축키: 6 또는 Q (한글 자판 ㅂ 포함 — e.code 기준이라 자판 상태와 무관)
    if (e.code === "Digit6" || e.code === "Numpad6" || e.code === "KeyQ") {
      e.preventDefault();
      if (!e.repeat || Date.now() - (state.lastPotionKeyAt || 0) > 350) {
        state.lastPotionKeyAt = Date.now();
        $("slotHeal")?.click();
      }
      return;
    }
    // 💙 파란 물약 MP 보충 단축키: 7 또는 E
    if (e.code === "Digit7" || e.code === "Numpad7" || e.code === "KeyE") {
      e.preventDefault();
      if (!e.repeat) useMpPotion();
      return;
    }
    // 🧪 초록 물약 단축키: 8 또는 R
    if (e.code === "Digit8" || e.code === "Numpad8" || e.code === "KeyR") {
      e.preventDefault();
      if (!e.repeat) $("slotGreen")?.click();
      return;
    }
    // 🟣 용기의 물약 (공속 2배) 단축키: 9 또는 T
    if (e.code === "Digit9" || e.code === "Numpad9" || e.code === "KeyT") {
      e.preventDefault();
      if (!e.repeat) $("slotBrave")?.click();
      return;
    }
    const n = /^Digit([1-5])$/.exec(e.code || "")?.[1] || /^Numpad([1-5])$/.exec(e.code || "")?.[1];
    if (!n) return;
    const btn = document.querySelectorAll(".skill-dock [data-skill]")[Number(n) - 1];
    if (btn && btn.style.display !== "none") { e.preventDefault(); castSkill(btn.dataset.skill); }
  });

  $("slotHeal").onclick = () => {
    if (!state.player) return;
    if ((state.player.consumables.hpPotion || 0) <= 0) {
      notifyError("❤️ 빨간 물약이 부족합니다! ⚔️ RPG 상점(장비/매각 탭)에서 구매하거나 몬스터 사냥으로 획득하세요.");
      return;
    }
    const d = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    const sailing = Boolean(oceanVoyageApi?.isSailing?.());
    const os = sailing ? ensureOceanState(state.player) : null;
    const shipSt = os ? calcShipStats(os.shipLevel, d, os) : null;
    if (sailing && os && shipSt && os.shipHp >= shipSt.maxHp && state.player.hp >= d.maxHp) {
      showBanner("❤️ 범선과 캐릭터 HP가 이미 가득 차 있습니다!", 2400);
      return;
    }
    state.player.consumables.hpPotion -= 1;
    // v0.166: 레벨·최대 HP와 무관하게 고정량 회복 + v0.455: 항해 중 범선 선체 HP 동시 회복!
    const healAmt = Math.min(HP_POTION_HEAL, Math.max(0, d.maxHp - state.player.hp));
    state.player.hp = Math.min(d.maxHp, state.player.hp + HP_POTION_HEAL);
    let shipHealAmt = 0;
    if (sailing && os && shipSt) {
      const shipRestore = Math.max(HP_POTION_HEAL, Math.round(shipSt.maxHp * 0.15));
      shipHealAmt = Math.min(shipRestore, Math.max(0, shipSt.maxHp - os.shipHp));
      os.shipHp = Math.min(shipSt.maxHp, os.shipHp + shipRestore);
      oceanVoyageApi?.updateOceanHudBar?.();
    }
    SFX.heal();
    spawnBurst(state.pos.lat, state.pos.lng, "#4ade80", 70);
    floatText(
      state.pos.lat,
      state.pos.lng,
      sailing && shipHealAmt > 0 ? `⛵ +${shipHealAmt.toLocaleString()} 선체 HP` : `+${healAmt.toLocaleString()} HP`,
      "#4ade80"
    );
    updateHUD();
    saveLocal();
  };

  function useMpPotion() {
    if (!state.player || state.isDead || state.player.hp <= 0) return;
    const d = calcDerivedStats(state.player, isInGpsLocalBuff(), getWalkBuffMult());
    if (state.player.mp >= d.maxMp) {
      showBanner("💙 MP가 이미 가득 차 있습니다!", 2500);
      return;
    }
    const curMpPot = Number(state.player.consumables?.mpPotion || 0);
    if (curMpPot < 1) {
      notifyError("💙 파란 물약이 부족합니다! ⚔️ 캐릭터 → 장비/매각 상점에서 구매하세요 (개당 50 골드 · +200 MP)");
      return;
    }
    const restored = Math.min(MP_POTION_HEAL, Math.max(0, Math.round(d.maxMp - state.player.mp)));
    state.player.consumables.mpPotion = curMpPot - 1;
    state.player.mp = Math.min(d.maxMp, state.player.mp + MP_POTION_HEAL);
    const sailing = Boolean(oceanVoyageApi?.isSailing?.());
    if (sailing) oceanVoyageApi?.updateOceanHudBar?.();
    SFX.heal();
    spawnBurst(state.pos.lat, state.pos.lng, "#38bdf8", 75);
    floatText(state.pos.lat, state.pos.lng, sailing ? `⛵ +${restored.toLocaleString()} MP` : `+${restored.toLocaleString()} MP`, "#38bdf8");
    updateHUD();
    saveLocal();
  }
  $("slotMpStone")?.addEventListener("click", () => useMpPotion());
  $("hudMpRow")?.addEventListener("click", () => useMpPotion());

  $("slotGreen").onclick = () => {
    if (!state.player) return;
    const curGreen = state.player.consumables?.greenPotion || 0;
    if (curGreen <= 0) {
      openRpgModal("inventory");
      return notifyError("🧪 초록 물약이 부족합니다! 장비/매각 상점에서 구매하세요 (3개 80 골드)");
    }
    state.player.consumables.greenPotion = curGreen - 1;
    state.player.greenBuffUntil = Date.now() + 60000;
    const sailing = Boolean(oceanVoyageApi?.isSailing?.());
    if (sailing) oceanVoyageApi?.updateOceanHudBar?.();
    SFX.heal();
    spawnBurst(state.pos.lat, state.pos.lng, "#22c55e", 85);
    floatText(state.pos.lat, state.pos.lng, sailing ? "⛵🧪 범선 가속 ×1.8 (60초)" : "🧪 초록물약 -1", "#4ade80");
    showBanner(`🧪 초록 물약 1개 복용! (남은 수량: ${state.player.consumables.greenPotion}개 · 60초간 ${sailing ? "범선 항해속도" : "이동속도"} ×1.8)`, 3800, "ok");
    updateHUD();
    saveLocal();
  };

  function useBravePotion() {
    if (!state.player || state.isDead) return;
    const curBrave = Number(state.player.consumables?.bravePotion || 0);
    if (curBrave <= 0) {
      return notifyError("🟣 용기의 물약이 부족합니다! 레이드 희귀 상인 NPC에게 마정석 10개로 구매하세요.");
    }
    state.player.consumables.bravePotion = curBrave - 1;
    state.player.braveBuffUntil = Date.now() + 30000;
    SFX.heal();
    spawnBurst(state.pos.lat, state.pos.lng, "#c084fc", 120);
    floatText(state.pos.lat, state.pos.lng, "🟣 용기의 물약! 공속 ×2 (30초)", "#e9d5ff");
    showBanner(`🟣 용기의 물약 1개 복용! (남은 수량: ${state.player.consumables.bravePotion}개 · 30초간 공격속도 ×2.0)`, 4200, "ok");
    updateHUD();
    saveLocal();
  }
  if ($("slotBrave")) $("slotBrave").onclick = () => useBravePotion();

  $("slotSoulshot").onclick = () => {
    if (!state.player) return;
    const cnt = state.player.consumables?.soulshot || 0;
    if (cnt <= 0) {
      openRpgModal("inventory");
      return showBanner("⚡ 정탄이 없습니다! 장비/매각 탭에서 개당 1 골드에 구매하세요!");
    }
    state.player.soulshotEnabled = state.player.soulshotEnabled === false ? true : false;
    SFX.click();
    showBanner(state.player.soulshotEnabled ? `⚡ 정탄 자동사용 ON! (공격 시 1개 소비 · 피해 ×1.5 · 보유 ${cnt}개)` : "⚡ 정탄 자동사용을 OFF 했습니다.");
    updateHUD();
    saveLocal();
  };

  $("slotHorse").onclick = () => {
    if (!state.player) return;
    if (!state.player.hasHorseReins) {
      openRpgModal("inventory");
      showBanner("🐴 상점에서 OpenMMO 말고삐(1,200 골드)를 구매하면 말에 탑승(속도 ×3 · 10m당 1 골드)할 수 있습니다!");
      return;
    }
    if (!state.player.mounted && isWalkModeOn()) {
      return notifyError("🚶 도보 원정 모드에서는 말을 탈 수 없습니다! (모드를 끄면 탑승 가능)");
    }
    if (!state.player.mounted && isInNightclubZone(state.pos.lat, state.pos.lng, 8)) {
      return notifyError("🪩 나이트클럽 안에서는 말을 탈 수 없습니다!");
    }
    if (!state.player.mounted) {
      if (state.gpBalance < 1) {
        return notifyError(`골드가 부족하여 말을 탈 수 없습니다! (10m당 1 골드 소모 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
      }
      state.horseDistAccM = 0;
      if (state.player.dragonMounted) { state.player.dragonMounted = false; state.dragonDistAccM = 0; }
    }
    state.player.mounted = !state.player.mounted;
    SFX.mount();
    if (playerMarker) playerMarker.setIcon(buildPlayerIcon());
    showBanner(state.player.mounted ? "🐴 말에 탑승했습니다! (이동 속도 ×3 · 시속 60 km/h · 10m당 -1 골드 소모)" : "🚶 말에서 내렸습니다. (기본 시속 20 km/h)");
    updateHUD();
    saveLocal();
  };

  if ($("slotDragon")) {
    $("slotDragon").onclick = () => {
      const p = state.player;
      if (!p?.created) return;
      if (!p.hasDragonReins) {
        return showBanner(`🐉 드래곤 고삐: 영지 ${DRAGON_MIN_TERRITORIES}개 이상 보유한 영주만 🧙‍♂️ 희귀 아이템 상인(레이드 1시간 전~후 1시간 개장)에게 💎 마정석 ${DRAGON_REINS_STONE_COST}개로 구매할 수 있습니다! (현재 영지 ${countMyTerritories()}개)`, 6500);
      }
      if (state.isDead) return notifyError("사망 중에는 드래곤에 탈 수 없습니다.");
      if (!p.dragonMounted) {
        if (isWalkModeOn()) return notifyError("🚶 도보 원정 모드에서는 드래곤을 탈 수 없습니다! (모드를 끄면 탑승 가능)");
        if (state.gpBalance < DRAGON_GOLD_PER_10M) {
          return notifyError(`골드가 부족하여 드래곤을 탈 수 없습니다! (10m당 ${DRAGON_GOLD_PER_10M} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)`);
        }
        setDragonMounted(true);
        SFX.mount();
        if (SFX.fire) SFX.fire();
        showBanner(`🐉 드래곤에 탑승했습니다! 시속 100km 비행 · 물 위 통과 · 화염 브레스 공격(피해 ×${DRAGON_FIRE_MULT}, 사거리 ${DRAGON_FIRE_RANGE_M}m) · 공성 가능 · 10m당 ${DRAGON_GOLD_PER_10M} 골드`, 6500, "ok");
      } else {
        setDragonMounted(false);
        SFX.mount();
        showBanner("🐉 드래곤에서 내렸습니다. (기본 시속 20 km/h)");
      }
    };
  }

  if ($("slotWalk")) {
    $("slotWalk").onclick = () => {
      if (!state.player?.created) return;
      if (isWalkModeOn()) stopWalkMode();
      else startWalkMode();
      updateHUD();
    };
  }

  // 하단 스킬독 그룹 팝오버 트레이 (🎒 버프·이동 / 🏗️ 빠른 건설)
  function closeBottomDockTrays() {
    $("dockTrayBuff")?.classList.remove("open");
    $("dockTrayBuild")?.classList.remove("open");
    $("dockGroupBuffBtn")?.classList.remove("group-open");
    $("dockGroupBuildBtn")?.classList.remove("group-open");
  }
  function toggleBottomDockTray(trayId, btnId) {
    const tray = $(trayId);
    const btn = $(btnId);
    if (!tray || !btn) return;
    const wasOpen = tray.classList.contains("open");
    closeBottomDockTrays();
    if (!wasOpen) {
      tray.classList.add("open");
      btn.classList.add("group-open");
      SFX.click();
    }
  }
  if ($("dockGroupBuffBtn")) {
    $("dockGroupBuffBtn").onclick = (e) => {
      e.stopPropagation();
      toggleBottomDockTray("dockTrayBuff", "dockGroupBuffBtn");
    };
  }
  if ($("dockGroupBuildBtn")) {
    $("dockGroupBuildBtn").onclick = (e) => {
      e.stopPropagation();
      toggleBottomDockTray("dockTrayBuild", "dockGroupBuildBtn");
    };
  }
  ["quickBuildTree", "quickBuildMine"].forEach((id) => {
    $(id)?.addEventListener("click", () => closeBottomDockTrays());
  });
  document.addEventListener("click", (e) => {
    if (!e.target?.closest?.(".skill-dock-tray") && !e.target?.closest?.("#dockGroupBuffBtn") && !e.target?.closest?.("#dockGroupBuildBtn")) {
      closeBottomDockTrays();
    }
  });

  // 🗂️ 우측 도구 버튼 그룹화 팝오버 트레이 제어 (v0.319)
  const RIGHT_TOOL_GROUPS = [
    { btn: "toolGroupContentBtn", tray: "toolTrayContent" },
    { btn: "toolGroupEmpireBtn",  tray: "toolTrayEmpire" },
    { btn: "toolGroupMapBtn",     tray: "toolTrayMap" },
    { btn: "toolGroupSysBtn",     tray: "toolTraySys" }
  ];
  function closeRightToolTrays() {
    RIGHT_TOOL_GROUPS.forEach((g) => {
      $(g.tray)?.classList.remove("open");
      $(g.btn)?.classList.remove("group-open");
    });
  }
  function toggleRightToolTray(trayId, btnId) {
    const tray = $(trayId);
    const btn = $(btnId);
    if (!tray || !btn) return;
    const wasOpen = tray.classList.contains("open");
    closeRightToolTrays();
    closeBottomDockTrays();
    if (!wasOpen) {
      tray.classList.add("open");
      btn.classList.add("group-open");
      SFX.click();
    }
  }
  RIGHT_TOOL_GROUPS.forEach((g) => {
    const el = $(g.btn);
    if (el) {
      el.onclick = (e) => {
        e.stopPropagation();
        toggleRightToolTray(g.tray, g.btn);
      };
    }
  });
  // 모달을 여는 버튼 클릭 시 트레이 자동 닫기 (토글 버튼인 3D맵/구글맵/효과음/GPS는 유지)
  [
    "openBossRaidBtn", "openRelayBtn", "openNightclubListBtn", "openMissionBtn", "openMarketBtn",
    "openEmpireBtn", "openArmyBtn", "openGuildBtn", "openSeasonBtn", "openBountyBtn", "openCombatLogBtn",
    "findMeBtn", "openGuideBtn"
  ].forEach((id) => {
    $(id)?.addEventListener("click", () => closeRightToolTrays());
  });
  document.addEventListener("click", (e) => {
    if (!e.target?.closest?.(".tool-group")) {
      closeRightToolTrays();
    }
  });


  $("cancelPlaceBtn").onclick = () => exitPlacementMode();
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.placementMode) exitPlacementMode();
  });

  $("quickBuildTree").onclick = () => enterPlacementMode("TREE");
  $("quickBuildMine").onclick = () => enterPlacementMode("MINE");

  // ============================================================
  // Boot Sequence (필수 GPS 위치 허용 게이트 통과 후 게임 시작)
  // ============================================================
  let gameStarted = false;
  async function startWorldAfterChar(isFreshCharCreate = false) {
    if (gameStarted) return;
    gameStarted = true;
    ensurePlayerMarker();
    applyClassSkillDock(true);
    map.setView([state.pos.lat, state.pos.lng], 15);
    // 최초 접속/게스트 유저라도 기존 영주의 영지·성 레벨·타워·시설을 먼저 불러온 뒤 렌더링!
    await syncPublicTerritoriesAndAlerts();
    ensureSurroundingTerritories(state.pos.lat, state.pos.lng);

    // 👑 첫 접속(보유 영지 0개) 시 무조건 서버 원자적 RPC(myworld_claim_starter_ai_tile)로
    //    주인이 없는(owner_id IS NULL) 가장 가까운 순수 AI 영지 1개를 불가침 수도로 자동 부여!
    let justClaimedStarter = false;
    const myOwnedCnt = state.userId
      ? Object.values(state.territories).filter((t) => t && t.ownerId && t.ownerId === state.userId).length
      : 0;
    if ((isFreshCharCreate || myOwnedCnt === 0) && myOwnedCnt === 0 && state.authenticated && supabase) {
      const startKey = state.gps.tileKey || latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
      const baseTile = parseTileKey(startKey);
      if (baseTile) {
        const candidates = [];
        const maxRing = 6;
        for (let r = 0; r <= maxRing; r++) {
          const ring = [];
          for (let dx = -r; dx <= r; dx++) {
            for (let dy = -r; dy <= r; dy++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
              const nx = baseTile.x + dx;
              const ny = baseTile.y + dy;
              const key = `${baseTile.z}:${nx}:${ny}`;
              if (getCachedOrDefaultTerrain(key) === "OCEAN") continue;
              ring.push({ key, x: nx, y: ny, z: baseTile.z, dist2: dx * dx + dy * dy });
            }
          }
          ring.sort((a, b) => a.dist2 - b.dist2);
          candidates.push(...ring);
        }

        try {
          const { data: claimData, error: claimErr } = await supabase.rpc("myworld_claim_starter_ai_tile", {
            p_tile_keys: candidates.map((c) => c.key),
            p_owner_name: state.player?.charName || "영주",
            p_flag_preset: state.player?.flagPreset || "🚩"
          });
          if (!claimErr && claimData?.ok && claimData.tile_key) {
            const claimedKey = claimData.tile_key;
            const cp = parseTileKey(claimedKey);
            if (cp && !state.territories[claimedKey]) {
              const b = tileToBounds(cp.x, cp.y, cp.z);
              state.territories[claimedKey] = createTerritoryData(b, {
                ownerId: null,
                ownerName: "AI T1 수비군",
                terrainType: getCachedOrDefaultTerrain(claimedKey),
                tier: 1,
                ownedCount: 0
              });
            }
            if (state.territories[claimedKey]) {
              // 서버 DB에서는 이미 owner_id IS NULL 검증 후 점령 완료 → 로컬 수도 반영 + 기본 돈나무 5그루·금광 1개 설치
              const res = applyConquest(
                state,
                claimedKey,
                state.userId,
                state.player?.charName || "영주",
                state.player?.flagPreset || "🚩",
                state.player?.flagImage || null
              );
              if (res?.ok) {
                renderTerritoryTile(claimedKey);
                const cap = state.territories[claimedKey];
                const cLat = cap?.castleLat ?? cap?.bounds?.centerLat ?? state.pos.lat;
                const cLng = cap?.castleLng ?? cap?.bounds?.centerLng ?? state.pos.lng;
                state.pos.lat = cLat - 0.00018;
                state.pos.lng = cLng;
                state.pos.targetLat = null;
                state.pos.targetLng = null;
                ensurePlayerMarker();
                playerMarker.setLatLng([state.pos.lat, state.pos.lng]);
                ensureSurroundingTerritories(state.pos.lat, state.pos.lng);
                map.setView([state.pos.lat, state.pos.lng], 15);
                // 기본 시설(돈나무 5 + 금광 1) 서버 동기화 (중복 생성 없이 1회만)
                const starterStructs = state.structures.filter((s) => s.tileKey === claimedKey && s.ownerId === state.userId && !s.isAiDefense);
                for (const st of starterStructs) {
                  await syncStructureStateToDb(st);
                }
                saveLocal();
                justClaimedStarter = true;
                SFX.enchantOk();
                launchEnchantFireworks(`👑 [${state.player?.charName || "영주"}] 첫 수도 영지 등극!!`);
                spawnBurst(cLat, cLng, "#facc15", 130);
                const movedNote = claimedKey !== startKey
                  ? `<div style="margin:6px 0;padding:7px 9px;border-radius:8px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.4);font-size:11.5px;color:#bae6fd;">📍 접속 위치에 이미 다른 영주가 있어, 가장 가까운 빈 <strong>AI T1 영지(<code>${claimedKey}</code>)</strong>에 수도를 세워 드렸습니다!</div>`
                  : `<div style="margin:6px 0;font-size:12px;color:#bae6fd;">📍 현재 위치 <strong><code>${claimedKey}</code></strong>의 첫 영주(수도)가 되었습니다!</div>`;
                showTerritoryAlertModal(
                  "👑 축하합니다! 내 영지(수도)가 생성되었습니다!",
                  `<div style="line-height:1.6;">` +
                  `<strong>${escHtmlMarket(state.player?.charName || "영주")}</strong>님, 마이월드에 오신 것을 환영합니다!` +
                  `${movedNote}` +
                  `<div style="margin:8px 0;padding:9px 10px;border-radius:10px;background:rgba(250,204,21,0.12);border:1px solid rgba(250,204,21,0.45);font-size:12px;">` +
                  `<div style="font-weight:900;color:#fde047;margin-bottom:4px;">🎁 내 수도 성 주변에 기본 지급된 시설</div>` +
                  `• <strong>🏰 내 수도 성 (Lv.1)</strong> — 성을 클릭하면 <strong>즉시 워프 · 영지 관리 · 업그레이드</strong> 가능<br>` +
                  `• <strong>🌳 돈나무 5그루</strong> — 신규 돈나무가 심어질 때마다 자동 성장 (클릭해서 수확)<br>` +
                  `• <strong>⛏️ 금광 1개</strong> — 광부가 자동으로 골드를 채굴해 성으로 납품` +
                  `</div>` +
                  `<div style="font-size:11.5px;color:#cbd5e1;">` +
                  `💡 <strong>초보자 첫 걸음:</strong> 주변 몬스터를 눌러 사냥하고, 우측 <strong>🎯 미션</strong>과 좌상단 <strong>? 도우미</strong>에서 보상·공략을 확인하세요!` +
                  `</div>` +
                  `</div>`,
                  claimedKey,
                  { isStarterWelcome: true, btnLabel: "🏰 내 수도 성 확인하고 모험 시작!" }
                );
                showBanner(`👑 축하합니다! 내 수도 영지 [${claimedKey}]가 생성되었습니다! (돈나무 5그루 · 금광 1개 자동 설치)`, 8000, "ok");
              }
            }
          }
        } catch (_) {}
      }
    }

    renderAllStructures();
    updateHUD();
    updateBannerDefault();
    if (!justClaimedStarter && isInGpsLocalBuff()) {
      showBanner("⚡ [초보자 꿀팁] 현재 내 실제 GPS 위치 영지에서는 공격력이 2배(×2.0) 적용됩니다! 여기서 사냥·점령해 보세요!", 6500);
    }
    if (!justClaimedStarter) {
      setTimeout(() => checkCoastalFootholdOffer(), 1800);
    }
    setTimeout(() => syncCornFarmHarvest(false), 3200);
    setTimeout(() => syncOilRigHarvest(false), 3800);
    setTimeout(() => announceRetentionOnLogin(), 4200);
    setTimeout(() => {
      try { normalizeMyStructures(); } catch (e) { console.warn("structure normalize failed", e); }
      syncMyOwnedUpgradesToCloud();
    }, 2200);
    setInterval(() => updateMissionBadge(), 60000); // 보급 상자 4시간 타이머 등 배지 갱신
    preloadCoreSprites();
    setInterval(gameTick, 90);
    setInterval(economyTick, 10000);
    // 🤖 자동 플레이: 오프라인 보상 정산 · 자동 모드 이어하기 · 신규 유저 AI 시범 플레이 제안 (v0.344)
    try { autoPlayApi?.onWorldStarted({ isNewPlayer: Boolean(isFreshCharCreate || justClaimedStarter) }); } catch (e) { console.warn("auto play start failed", e); }
    // T1 영지 몬스터 리스폰 속도 1/2 단축 (10초 → 5초)
    setInterval(() => {
      if (document.hidden || !state.player?.created) return;
      const curKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
      const t = state.territories[curKey];
      if (t && (t.tier || 1) === 1) ensureTileMonsters(curKey);
    }, 5000);
    setInterval(() => {
      syncLiveMultiplayerPresence(false);
      broadcastMySummonedUnits(false);
      tickRemoteSummonedUnits();
      tickRaidBossAttackSiegeUnits();
    }, 1500);
  }

  function requestMandatoryGpsAndBoot() {
    const msgEl = $("gpsGateMsg");
    const btnEl = $("gpsGateAllowBtn");
    if (!navigator.geolocation) {
      if (msgEl) msgEl.innerHTML = `<span style="color:#fca5a5;">⛔ 이 브라우저는 위치 정보(GPS)를 지원하지 않습니다. GPS가 지원되는 브라우저에서 접속해 주세요.</span>`;
      return;
    }
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = "📡 GPS 위치 확인 중..."; }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        state.gps.lat = lat;
        state.gps.lng = lng;
        state.gps.tileKey = latLngToTile(lat, lng, TILE_ZOOM).key;
        state.gps.active = true;

        const loaded = loadLocal();
        if (btnEl) btnEl.textContent = "☁️ 계정 캐릭터 동기화 중...";
        await trySupabaseAuth();

        // ⛔ 이중 접속 차단 중이면 캐릭터 생성/월드 진입을 하지 않음 (생성 화면이 떠서 기존 캐릭터를 덮어쓰는 사고 방지)
        if (dupSessionBlocked) return;
        if (state.cloudLoadFailed) {
          if (btnEl) { btnEl.disabled = false; btnEl.textContent = "🔄 다시 시도"; }
          if (msgEl) msgEl.innerHTML = `<span style="color:#fca5a5;"><strong>☁️ 계정 캐릭터를 불러오지 못했습니다.</strong></span><br><br>네트워크 상태를 확인한 뒤 다시 시도해 주세요.<br>기존 캐릭터는 서버에 안전하게 보관되어 있습니다.${state.authSyncError ? `<br><span style="font-size:12px;color:#94a3b8;">오류: ${escHtmlMarket(state.authSyncError)}</span>` : ""}`;
          state.cloudLoadFailed = false;
          return;
        }

        const ownedCount = Object.values(state.territories).filter((t) => t.ownerId === state.userId).length;
        if ((!loaded && !state.player?.created) || ownedCount === 0) {
          state.pos.lat = lat;
          state.pos.lng = lng;
        }
        // 🔑 v0.170: 로그인 필수 — 로그인하지 않으면 게임(캐릭터 생성 포함)에 들어갈 수 없음
        if (!state.authenticated) {
          if (btnEl) { btnEl.disabled = false; btnEl.textContent = "📍 다시 확인"; }
          if (msgEl) {
            const next = encodeURIComponent("/games/worldmap.html");
            // 카카오톡·인스타·페이스북·네이버·라인 등 앱 안 브라우저는 구글 로그인이 막히거나 로그인이 따로 저장됨
            const ua = navigator.userAgent || "";
            const inApp = /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|NAVER\(inapp|Line\/|; wv\)|DaumApps|everytimeApp|SamsungBrowser\/[\d.]+ CrossApp/i.test(ua);
            const isAndroid = /Android/i.test(ua);
            const chromeIntent = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
            const btnCss = "display:block;width:100%;text-align:center;padding:12px;border-radius:10px;font-weight:900;text-decoration:none;margin-bottom:8px;border:0;";
            msgEl.innerHTML = `
              <strong style="color:#fde68a;">🔑 로그인 후 플레이할 수 있습니다</strong><br><br>
              마이월드는 ONETORIA 계정으로 로그인해야 시작할 수 있어요. 캐릭터·영지·골드가 계정에 저장되어 PC와 모바일 어디서든 이어서 플레이됩니다.<br>
              ${inApp ? `<div style="margin:10px 0;padding:10px;border-radius:10px;background:rgba(127,29,29,0.4);border:1px solid rgba(248,113,113,0.5);color:#fecaca;font-size:13px;">⚠️ 지금은 <strong>앱 안의 브라우저</strong>입니다. 여기서는 구글 로그인이 막힐 수 있어요.<br>${isAndroid ? `<a href="${chromeIntent}" style="color:#fde68a;font-weight:900;">👉 크롬으로 열기</a>` : "오른쪽 위 메뉴(⋯)에서 <strong>‘Safari로 열기’</strong>를 눌러 주세요."}</div>` : `<span style="color:#94a3b8;font-size:12px;">구글로 가입했다면 비밀번호 없이 <strong>Google로 로그인</strong>을 누르세요.</span>`}<br>
              <button type="button" id="gateGoogleBtn" style="${btnCss}background:#fff;color:#1f2937;">🟦 Google로 로그인</button>
              <a href="../index.html?login=1&next=${next}" style="${btnCss}background:linear-gradient(135deg,#ffe07d,#f5c542);color:#1a1205;">🔑 이메일로 로그인 · 회원가입</a>`;
            $("gateGoogleBtn").onclick = async () => {
              if (!supabase) return;
              // 구글 로그인 후 메인 페이지로 돌아오면(app.js) 저장해 둔 주소로 게임에 자동 복귀
              try { localStorage.setItem("onetoria_after_login", JSON.stringify({ url: "/games/worldmap.html", at: Date.now() })); } catch (_) {}
              const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin } });
              if (error) notifyError(`Google 로그인 오류: ${error.message}`);
            };
          }
          return;
        }

        // v0.180: 서버에 캐릭터가 없는 계정이면 바로 생성 화면을 띄우지 않고 "어느 계정으로 로그인했는지" 먼저 보여 줌
        //         (휴대폰에서 다른 구글 계정으로 로그인해 놓고 캐릭터가 사라졌다고 오해하는 경우 방지)
        if (!state.player?.created && !state.newCharConfirmed) {
          if (btnEl) { btnEl.disabled = false; btnEl.textContent = "🔄 다시 확인"; }
          if (msgEl) {
            const btnCss = "display:block;width:100%;text-align:center;padding:12px;border-radius:10px;font-weight:900;border:0;margin-bottom:8px;";
            msgEl.innerHTML = `
              <strong style="color:#fde68a;">🆕 이 계정에는 마이월드 캐릭터가 없습니다</strong><br><br>
              로그인 계정: <strong style="color:#7dd3fc;">${escHtmlMarket(state.authEmail || "(알 수 없음)")}</strong><br>
              <span style="color:#94a3b8;font-size:12px;">PC 등 다른 기기에서 만든 캐릭터가 있다면, 그 캐릭터를 만든 <strong>같은 계정</strong>으로 로그인했는지 확인해 주세요.</span>
              ${state.authSyncError ? `<br><span style="color:#fca5a5;font-size:12px;">동기화 오류: ${escHtmlMarket(state.authSyncError)}</span>` : ""}<br><br>
              <button type="button" id="gateSwitchAcctBtn" style="${btnCss}background:#fff;color:#1f2937;">🔄 다른 계정으로 로그인</button>
              <button type="button" id="gateNewCharBtn" style="${btnCss}background:linear-gradient(135deg,#ffe07d,#f5c542);color:#1a1205;">✨ 이 계정으로 새 캐릭터 만들기</button>`;
            $("gateSwitchAcctBtn").onclick = async () => {
              try { await supabase?.auth.signOut(); } catch (_) {}
              try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
              location.reload();
            };
            $("gateNewCharBtn").onclick = () => {
              state.newCharConfirmed = true;
              $("gpsGateModal").classList.remove("open");
              openCharCreateModal();
            };
          }
          return;
        }

        $("gpsGateModal").classList.remove("open");

        if (!state.player?.created) {
          openCharCreateModal();
        } else {
          startWorldAfterChar();
        }
      },
      () => {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = "📍 위치 권한 다시 요청하기"; }
        if (msgEl) {
          msgEl.innerHTML = `
            <span style="color:#fca5a5;"><strong>⛔ 위치 정보(GPS)가 거부되었습니다!</strong></span><br><br>
            마이월드는 실제 위치 허용이 필수입니다.<br>
            브라우저 주소창 왼쪽 자물쇠/위치 아이콘에서 <strong>위치 → 허용</strong>으로 바꾼 뒤 아래 버튼을 눌러주세요.
          `;
        }
        SFX.error();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  }

  $("gpsGateAllowBtn").onclick = () => requestMandatoryGpsAndBoot();
  requestMandatoryGpsAndBoot();
}
