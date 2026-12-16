// ============================================================
// 🪩 마이월드 콜로세움 나이트클럽 엔진 (v0.258)
//  - 영지당 1개 설치 (💎 마정석 500,000개) · 웅장한 콜로세움 디자인
//  - 영업 시간: 매일 밤 22:00 ~ 새벽 06:00 (관리자 테스트 강제 오픈 지원)
//  - 조명 쇼: 레이저 · 사이킥 · 쥬피터 60fps 캔버스 + 월드맵 야간 레이저
//  - 입장료 💎 마정석 50개 (45 자금풀 적립 · 5 영주 세금)
//  - 입장객 동일 스탯 PvP (기본 공 1,000 / 방 1,000 / HP 5,000)
//  - 🍸 술 마시기: 1잔 1,000골드 (공격력 +15% · 방어력 -10%, 최대 10잔)
//  - 🏆 승리 상금: 자금풀의 5% × 연승 수 (연승할수록 +5%씩 증가, 최대 50%)
//  - 🎧 몬스터 DJ: 영주 노래 리스트 자동 최적화 압축 업로드 & 순차 재생
// ============================================================

export const NIGHTCLUB_ENTRY_STONES = 50;
export const NIGHTCLUB_DRINK_GOLD = 1000;
export const NIGHTCLUB_MAX_DRINKS = 10;

const DJ_MONSTERS = [
  { name: "DJ 섀도우", img: "../assets/images/worldmap/monsters/shadow_master/attack_000.png" },
  { name: "DJ 고블린", img: "../assets/images/worldmap/monsters/goblin/attack_000.png" },
  { name: "DJ 골렘",   img: "../assets/images/worldmap/monsters/q3d/rock_golem/attack_000.png" }
];

// 💃 클럽 고정 손님 (v0.304) — OpenMMO 여성 캐릭터 지도 시트(8열×4행: 0 대기 · 1 달리기 · 2 공격 · 3 쓰러짐)
const GIRL_ROOT = "../assets/images/openmmo/map/";
const CLUB_GIRLS = [
  { name: "발키리",     sheet: `${GIRL_ROOT}female_valkyrie_long.webp`,   glow: "#fde047" },
  { name: "아크메이지", sheet: `${GIRL_ROOT}female_rogue_long_wavy.webp`, glow: "#a855f7" },
  { name: "사제",       sheet: `${GIRL_ROOT}female_priest_twintail.webp`, glow: "#38bdf8" },
  { name: "음유시인",   sheet: `${GIRL_ROOT}female_bard_ponytail.webp`,   glow: "#f472b6" },
  { name: "레인저",     sheet: `${GIRL_ROOT}female_ranger_ponytail.webp`, glow: "#a3e635" },
  { name: "기사",       sheet: `${GIRL_ROOT}female_knight_bob.webp`,      glow: "#fb923c" }
];

// 박자(소수) → 안무 포즈. 8박(2마디)마다 동작이 바뀌고, 4번째 프레이즈는 전원 같은 '드롭 점프'.
function clubDancePose(bf, idx, on = true) {
  const b = Math.floor(bf), fr = bf - b;
  const hit = Math.exp(-fr * 6);          // 킥 직후 1 → 빠르게 감쇠
  const arch = Math.sin(fr * Math.PI);    // 한 박자 동안 0→1→0
  if (!on) {
    return { row: 0, col: (Math.floor(bf) + idx) % 4, flip: idx % 2 === 1, dx: 0, dy: 0, rot: Math.sin(bf * Math.PI + idx) * 2, sx: 1, sy: 1, hit: 0 };
  }
  const phrase = Math.floor(b / 8);
  const unison = phrase % 4 === 3;
  const move = unison ? 5 : (phrase + idx * 2) % 5;
  let row = 0, col = 0, flip = false, dy = 0, rot = 0, sx = 1, sy = 1;
  switch (move) {
    case 0: // 바운스 — 박마다 무릎 굽혔다 튀어오르기
      row = 0; col = b % 4; dy = -arch * 5; sy = 1 - hit * 0.1; sx = 1 + hit * 0.06; flip = Math.floor(b / 2) % 2 === 1; break;
    case 1: // 킥스텝 — 발차기 프레임 교대, 박마다 방향 전환
      row = 1; col = b % 2 ? 6 : 2; flip = b % 2 === 1; dy = -arch * 3; break;
    case 2: // 암웨이브 — 팔 펼치기 ↔ 날개/팔 활짝
      row = 2; col = b % 2 ? 5 : 1; rot = (b % 2 ? 1 : -1) * 6 * (1 - fr); flip = Math.floor(b / 4) % 2 === 1; break;
    case 3: // 스핀 — 반 박마다 좌우 반전 + 동작 순환
      row = 2; col = Math.floor(bf * 2) % 6; flip = Math.floor(bf * 2) % 2 === 1; dy = -arch * 2; rot = Math.sin(bf * Math.PI) * 4; break;
    case 4: // 사이드 스웨이 — 골반 흔들며 좌우로 기울기
      row = 0; col = (b + idx) % 4; rot = Math.sin(bf * Math.PI) * 10; flip = Math.floor(b / 2) % 2 === 1; break;
    default: // 드롭 점프 — 전원 같은 박에 점프
      row = 1; col = b % 2 ? 4 : 0; dy = -arch * 14; sy = 1 - hit * 0.14; sx = 1 + hit * 0.08; flip = Math.floor(b / 2) % 2 === 1;
  }
  const dx = unison ? 0 : Math.sin((bf / 4) * Math.PI + idx * 1.7) * 6; // 2마디 주기로 좌우 스텝 이동
  return { row, col, flip, dx, dy, rot, sx, sy, hit };
}

const BUILTIN_EDM_TRACKS = [
  { id: "edm_1", title: "⚡ Colosseum Laser Rave (128 BPM)", bpm: 128, bass: [55, 55, 65.4, 73.4], lead: [220, 261.6, 329.6, 392, 329.6, 293.7, 261.6, 220] },
  { id: "edm_2", title: "🌌 Psychedelic Jupiter (134 BPM)",  bpm: 134, bass: [61.7, 61.7, 73.4, 82.4], lead: [246.9, 329.6, 370, 493.9, 440, 370, 329.6, 293.7] },
  { id: "edm_3", title: "🔥 Monster DJ Bass Drop (124 BPM)", bpm: 124, bass: [49, 49, 55, 65.4], lead: [196, 246.9, 293.7, 392, 349.2, 293.7, 246.9, 220] }
];

export function getClubLocalTimeInfo(lng = null) {
  const now = new Date();
  if (lng !== null && lng !== undefined && Number.isFinite(Number(lng))) {
    const offsetHours = Math.max(-12, Math.min(14, Math.round(Number(lng) / 15)));
    const d = new Date(now.getTime() + offsetHours * 3600 * 1000);
    const hour = d.getUTCHours();
    const min = d.getUTCMinutes();
    const sign = offsetHours >= 0 ? "+" : "";
    return {
      hour,
      min,
      offsetHours,
      hhmm: `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`,
      label: `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")} (UTC${sign}${offsetHours})`
    };
  }
  const hour = now.getHours();
  const min = now.getMinutes();
  return {
    hour,
    min,
    offsetHours: null,
    hhmm: `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`,
    label: `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`
  };
}

export function isNightclubOpenNow(forceOpen = false, lng = null) {
  if (forceOpen) return true;
  const { hour } = getClubLocalTimeInfo(lng);
  return hour >= 22 || hour < 6;
}

export function initColosseumNightclub(ctx) {
  const {
    state, map, L, getSupabase, showBanner, notifyError, SFX, updateHUD, saveLocal,
    queueGpDelta, syncProfileToSupabase, launchEnchantFireworks,
    spawnBurst, spawnSlashArc, floatText, attackLiveGuest, movePlayerToClubFloor, exitPlayerFromClub, warpPlayerToCapital, isPlayerInsideAnyClub, warpToGlobalClub, refreshLighting
  } = ctx;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let activeTileKey = null;
  let activeStruct = null;
  let clubData = null;
  let lightMode = "all"; // all | laser | psychic | jupiter
  let adminForceOpen = false;
  let djPlaying = false;
  let djTrackIdx = 0;
  let djVolume = 0.55;
  let audioEl = null;
  let synthTimer = 0;
  let synthStep = 0;
  let audioCtx = null;
  let analyser = null;
  let freqData = null;
  let mapDjMarker = null;
  let mapClubProps = []; // 스피커 2대 · 발키리 바텐더 2명 · 몬스터 댄서 4마리 (v0.272)
  let currentBeatLevel = 0;
  let beatOriginMs = performance.now(); // 신스 비트 첫 킥 시각 (댄서 박자 동기화)
  let synthTickMs = 0, synthStepMs = 0;  // 마지막 신스 틱 시각 · 틱 간격 (반 박)

  // 현재 곡 BPM 기준 박자 시계 — 업로드 곡은 재생 위치, 신스는 첫 킥 기준, 정지 중엔 클럽 기본 124BPM
  function getBeatClock() {
    const list = getPlaylist();
    const tr = list[djTrackIdx % Math.max(1, list.length)] || {};
    const bpm = Number(tr.bpm) > 40 ? Number(tr.bpm) : 124;
    if (djPlaying && tr.isUploaded && audioEl && !audioEl.paused) return { beat: (audioEl.currentTime * bpm) / 60, bpm, live: true };
    if (djPlaying && !tr.isUploaded) {
      // 실제 신스 틱에 고정 (setInterval 반올림·지연 누적 방지)
      if (synthStep > 0 && synthStepMs > 0 && performance.now() - synthTickMs < synthStepMs * 3) {
        const since = Math.min(synthStepMs, performance.now() - synthTickMs);
        return { beat: (synthStep - 1 + since / synthStepMs) / 2, bpm, live: true };
      }
      // 모달이 닫혀 신스가 쉬는 중이면 자유 시계로 계속 춤춘다
      return { beat: Math.max(0, ((performance.now() - beatOriginMs) / 60000) * bpm), bpm, live: true };
    }
    return { beat: (performance.now() / 60000) * 124, bpm: 124, live: false };
  }
  let pvpSpotlight = { until: 0, lat: 0, lng: 0, atkLat: 0, atkLng: 0 };

  function triggerPvpSpotlight(tLat, tLng, aLat = null, aLng = null) {
    if (!Number.isFinite(tLat) || !Number.isFinite(tLng)) return;
    pvpSpotlight = {
      until: Date.now() + 5500,
      lat: tLat,
      lng: tLng,
      atkLat: Number.isFinite(aLat) ? aLat : tLat,
      atkLng: Number.isFinite(aLng) ? aLng : tLng
    };
    refreshLighting?.();
  }

  function clearMapClubProps() {
    if (mapDjMarker) {
      try { map.removeLayer(mapDjMarker); } catch (_) {}
      mapDjMarker = null;
    }
    mapClubProps.forEach((m) => { try { map.removeLayer(m); } catch (_) {} });
    mapClubProps = [];
  }

  function syncMapDjMarker() {
    if (!map || !L) return;
    clearMapClubProps();
    if (!activeStruct || !isNightclubOpenNow(adminForceOpen || clubData?.club?.force_open, clubData?.club?.lng ?? activeStruct?.lng)) return;
    const dLat = 104 / 111320;
    const dLng = 185 / Math.max(1000, 111320 * Math.cos((activeStruct.lat * Math.PI) / 180));
    const toGeo = (ux, uy) => [
      activeStruct.lat + (0.5 - uy) * 2 * dLat,
      activeStruct.lng + (ux - 0.5) * 2 * dLng
    ];

    // 1) 우상단 DJ 부스 몬스터 DJ
    const dj = DJ_MONSTERS[djTrackIdx % DJ_MONSTERS.length];
    mapDjMarker = L.marker(toGeo(0.61, 0.37), {
      interactive: false, zIndexOffset: 446,
      icon: L.divIcon({
        className: "",
        html: `<div class="nc-map-dj"><img src="${dj.img}" alt="${dj.name}" /><span>🎧 ${dj.name}</span></div>`,
        iconSize: [74, 56], iconAnchor: [37, 46]
      })
    }).addTo(map);

    // 2) 좌·우 대형 스피커 스택 오브젝트 (음악 비트에 실시간 반응!)
    const speakerHtml = (side) => `
      <div class="nc-map-speaker" data-spk="${side}">
        <svg width="34" height="44" viewBox="0 0 34 44">
          <rect x="3" y="2" width="28" height="40" rx="5" fill="#0f172a" stroke="#e879f9" stroke-width="2"/>
          <circle class="spk-woofer" cx="17" cy="14" r="7.5" fill="#1e293b" stroke="#22d3ee" stroke-width="2"/>
          <circle cx="17" cy="14" r="3" fill="#fde047"/>
          <circle class="spk-woofer" cx="17" cy="31" r="8.5" fill="#1e293b" stroke="#f43f5e" stroke-width="2.2"/>
          <circle cx="17" cy="31" r="3.4" fill="#e879f9"/>
        </svg>
        <span class="spk-wave"></span>
      </div>`;
    [[0.51, 0.31, "L"], [0.69, 0.47, "R"]].forEach(([ux, uy, side]) => {
      mapClubProps.push(L.marker(toGeo(ux, uy), {
        interactive: false, zIndexOffset: 444,
        icon: L.divIcon({ className: "", html: speakerHtml(side), iconSize: [38, 48], iconAnchor: [19, 38] })
      }).addTo(map));
    });

    // 3) 좌측 BAR 카운터 뒤 여자 발키리 바텐더 2명!
    const bartenderImg = "../assets/images/worldmap/valkyrie/valkyrie_idle_000.png";
    [[0.36, 0.47, "🍸 바텐더"], [0.42, 0.43, "🍹 발키리 BAR"]].forEach(([ux, uy, lbl]) => {
      mapClubProps.push(L.marker(toGeo(ux, uy), {
        interactive: false, zIndexOffset: 442,
        icon: L.divIcon({
          className: "",
          html: `<div class="nc-map-bartender"><img src="${bartenderImg}" alt="바텐더" /><span>${lbl}</span></div>`,
          iconSize: [52, 54], iconAnchor: [26, 44]
        })
      }).addTo(map));
    });

    // 4) 무대·플로어 위 몬스터 댄서 4마리!
    const dancers = [
      { ux: 0.44, uy: 0.54, img: "../assets/images/worldmap/monsters/goblin/walk_000.png", name: "🕺 고블린" },
      { ux: 0.56, uy: 0.52, img: "../assets/images/worldmap/monsters/q3d/rock_golem/walk_000.png", name: "💃 골렘" },
      { ux: 0.46, uy: 0.63, img: "../assets/images/worldmap/monsters/q3d/cursed_miner/walk_000.png", name: "🕺 광부" },
      { ux: 0.55, uy: 0.62, img: "../assets/images/worldmap/monsters/q3d/sloth_thief/walk_000.png", name: "💃 도적" }
    ];
    // 5) 💃 클럽 고정 손님 — 여성 캐릭터 6명이 플로어를 둘러싸고 비트에 맞춰 춤 (v0.304)
    const girlSpots = [[0.355, 0.575], [0.645, 0.575], [0.50, 0.455], [0.50, 0.735], [0.405, 0.70], [0.595, 0.70]]; // 몬스터 댄서 바깥 링 (BAR·DJ·스피커 피함)
    CLUB_GIRLS.forEach((g, idx) => {
      const [ux, uy] = girlSpots[idx];
      mapClubProps.push(L.marker(toGeo(ux, uy), {
        interactive: false, zIndexOffset: 441,
        icon: L.divIcon({
          className: "",
          html: `<div class="nc-map-girl" data-ncgirl="${idx}" style="--glow:${g.glow}"><div class="nc-girl-spr" style="background-image:url('${g.sheet}')"></div><span>💃 ${g.name}</span></div>`,
          iconSize: [64, 70], iconAnchor: [32, 58]
        })
      }).addTo(map));
    });

    dancers.forEach((dn, idx) => {
      mapClubProps.push(L.marker(toGeo(dn.ux, dn.uy), {
        interactive: false, zIndexOffset: 441,
        icon: L.divIcon({
          className: "",
          html: `<div class="nc-map-dancer" style="animation-delay:${(idx * 0.14).toFixed(2)}s;"><img src="${dn.img}" alt="${dn.name}" /><span>${dn.name}</span></div>`,
          iconSize: [46, 50], iconAnchor: [23, 42]
        })
      }).addTo(map));
    });
  }

  // 음악 비트에 맞춰 스피커 진동 & DJ LED 반응 레벨 업데이트
  function getBeatLevel() {
    if (!djPlaying) { currentBeatLevel *= 0.85; return currentBeatLevel; }
    if (analyser && freqData) {
      try {
        analyser.getByteFrequencyData(freqData);
        const avg = (freqData[0] + freqData[1] + freqData[2] + freqData[3]) / (4 * 255);
        currentBeatLevel = Math.min(1, avg * 1.55);
        return currentBeatLevel;
      } catch (_) {}
    }
    const bc = getBeatClock();
    currentBeatLevel = Math.exp(-(bc.beat - Math.floor(bc.beat)) * 5); // 킥 박자에 맞춘 펄스
    return currentBeatLevel;
  }
  setInterval(() => {
    if (!mapClubProps.length) return;
    const b = getBeatLevel();
    document.querySelectorAll(".nc-map-speaker").forEach((el) => {
      const sc = 1 + b * 0.24;
      el.style.transform = `scale(${sc.toFixed(3)})`;
      el.classList.toggle("thump", b > 0.45);
    });
    // 여성 고정 손님: 박자 시계로 프레임·동작 갱신 (클럽 영업 중엔 음악 재생 여부와 무관하게 춤)
    const bc = getBeatClock();
    document.querySelectorAll(".nc-map-girl").forEach((el) => {
      const idx = Number(el.dataset.ncgirl) || 0;
      const p = clubDancePose(bc.beat + idx * 0.04, idx, true);
      const spr = el.firstElementChild;
      if (!spr) return;
      spr.style.backgroundPosition = `${((p.col / 7) * 100).toFixed(2)}% ${((p.row / 3) * 100).toFixed(2)}%`;
      spr.style.transform = `translate(${(p.dx * 0.6).toFixed(1)}px, ${(p.dy * 0.8).toFixed(1)}px) rotate(${p.rot.toFixed(1)}deg) scale(${((p.flip ? -1 : 1) * p.sx).toFixed(3)}, ${p.sy.toFixed(3)})`;
      el.classList.toggle("hit", p.hit > 0.55);
    });
    // 몬스터 댄서도 킥에 맞춰 통통
    document.querySelectorAll(".nc-map-dancer img").forEach((im) => {
      im.style.transform = `translateY(${(-b * 5).toFixed(1)}px) scale(${(1 + b * 0.06).toFixed(3)}, ${(1 - b * 0.06).toFixed(3)})`;
    });
  }, 60);

  const ARENA_BG_URL = "../assets/images/worldmap/shops/colosseum_club_arena.webp?v=0.314";
  const spriteCache = new Map();
  function getImg(url) {
    if (spriteCache.has(url)) return spriteCache.get(url);
    const im = new Image();
    im.src = url;
    spriteCache.set(url, im);
    return im;
  }
  getImg(ARENA_BG_URL);
  DJ_MONSTERS.forEach((d) => getImg(d.img));
  CLUB_GIRLS.forEach((g) => getImg(g.sheet));

  function ensureAudioCtx() {
    if (localStorage.getItem("onetoria_myworld_sound") === "off") return null;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        // 🎚️ 클럽 음악은 BGM 볼륨을 따름 (v0.534)
        try { window.__mwSound?.tagAudioContext?.(audioCtx, "bgm"); } catch (_) {}
      }
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (_) { return null; }
  }

  // ---------- 몬스터 DJ 플레이어 (영주 업로드 곡 순차 재생 + 기본 EDM 신스 폴백) ----------
  function getPlaylist() {
    const uploaded = (clubData?.tracks || []).filter((t) => Number(t.sort_order ?? 0) >= 0);
    if (uploaded.length > 0) return uploaded.map((t) => ({ ...t, isUploaded: true }));
    return BUILTIN_EDM_TRACKS.map((t) => ({ ...t, isUploaded: false }));
  }

  function stopDjAudio() {
    djPlaying = false;
    try { window.__mwSound?.setExternalMusic?.("club", false); } catch (_) {}
    if (synthTimer) { clearInterval(synthTimer); synthTimer = 0; }
    if (audioEl) {
      try { audioEl.pause(); audioEl.currentTime = 0; } catch (_) {}
    }
    updateDjNowPlayingUi();
  }

  function playSynthBeat(track) {
    if (synthTimer) { clearInterval(synthTimer); synthTimer = 0; }
    const stepMs = Math.round((60 / (track.bpm || 128) / 2) * 1000);
    synthStep = 0;
    beatOriginMs = performance.now() + stepMs; // setInterval 첫 틱(s=0)이 첫 킥
    synthStepMs = stepMs;
    synthTimer = setInterval(() => {
      if (!djPlaying || document.hidden || !$("nightclubModal")?.classList.contains("open")) return;
      const a = ensureAudioCtx();
      if (!a) return;
      const t = a.currentTime + 0.005;
      synthTickMs = performance.now();
      const s = synthStep++;
      const vol = djVolume;
      // 4-on-the-floor 킥 드럼
      if (s % 2 === 0) {
        const k = a.createOscillator(), kg = a.createGain();
        k.type = "sine";
        k.frequency.setValueAtTime(140, t);
        k.frequency.exponentialRampToValueAtTime(38, t + 0.14);
        kg.gain.setValueAtTime(0.32 * vol, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        k.connect(kg); kg.connect(a.destination);
        k.start(t); k.stop(t + 0.17);
      }
      // 오프비트 하이햇
      if (s % 2 === 1) {
        const len = Math.floor(a.sampleRate * 0.04);
        const buf = a.createBuffer(1, len, a.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = a.createBufferSource(); src.buffer = buf;
        const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 6500;
        const hg = a.createGain(); hg.gain.value = 0.09 * vol;
        src.connect(hp); hp.connect(hg); hg.connect(a.destination);
        src.start(t);
      }
      // 베이스 & 사이킥 리드 신스
      const bFreq = track.bass[Math.floor(s / 4) % track.bass.length];
      if (s % 2 === 1) {
        const bo = a.createOscillator(), bg = a.createGain(), lp = a.createBiquadFilter();
        bo.type = "sawtooth"; bo.frequency.setValueAtTime(bFreq, t);
        lp.type = "lowpass"; lp.frequency.setValueAtTime(480, t);
        bg.gain.setValueAtTime(0.16 * vol, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        bo.connect(lp); lp.connect(bg); bg.connect(a.destination);
        bo.start(t); bo.stop(t + 0.19);
      }
      const lFreq = track.lead[s % track.lead.length];
      const lo = a.createOscillator(), lg = a.createGain();
      lo.type = "triangle"; lo.frequency.setValueAtTime(lFreq, t);
      lg.gain.setValueAtTime(0.09 * vol, t); lg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      lo.connect(lg); lg.connect(a.destination);
      lo.start(t); lo.stop(t + 0.18);
    }, stepMs);
  }

  function playDjTrack(idx = djTrackIdx) {
    // 입장객(💎50 입장 완료) 전용 음악 재생 가드 (v0.259)
    if (!clubData?.me) {
      stopDjAudio();
      notifyError?.("🔒 클럽에 입장(💎50)한 유저만 몬스터 DJ 음악을 감상할 수 있습니다!");
      return;
    }
    const list = getPlaylist();
    if (!list.length) return;
    djTrackIdx = ((idx % list.length) + list.length) % list.length;
    const track = list[djTrackIdx];
    if (synthTimer) { clearInterval(synthTimer); synthTimer = 0; }
    if (audioEl) { try { audioEl.pause(); } catch (_) {} }
    djPlaying = true;
    try { window.__mwSound?.setExternalMusic?.("club", true); } catch (_) {}

    if (track.isUploaded && track.audio_url) {
      if (!audioEl) {
        audioEl = new Audio();
        audioEl.crossOrigin = "anonymous";
        audioEl.onended = () => {
          if (djPlaying) playDjTrack(djTrackIdx + 1);
        };
      }
      audioEl.src = track.audio_url;
      audioEl.volume = djVolume;
      const a = ensureAudioCtx();
      if (a && !audioEl._srcNode) {
        try {
          const srcNode = a.createMediaElementSource(audioEl);
          analyser = a.createAnalyser();
          analyser.fftSize = 64;
          freqData = new Uint8Array(analyser.frequencyBinCount);
          srcNode.connect(analyser);
          analyser.connect(a.destination);
          audioEl._srcNode = srcNode;
        } catch (_) {}
      }
      audioEl.play().catch(() => {
        showBanner("🎧 브라우저 자동재생 제한으로 재생 버튼을 눌러주세요!", 3000);
      });
    } else {
      playSynthBeat(track);
    }
    updateDjNowPlayingUi();
  }

  function updateDjNowPlayingUi() {
    const list = getPlaylist();
    const cur = list[djTrackIdx % Math.max(1, list.length)];
    const el = $("ncDjNowTxt");
    if (el) {
      const dj = DJ_MONSTERS[djTrackIdx % DJ_MONSTERS.length];
      el.textContent = cur
        ? `${djPlaying ? "🔊" : "⏸️"} ${dj.name} 스핀 중: ${cur.title}`
        : "🎧 대기 중";
    }
    const playBtn = $("ncDjPlayBtn");
    if (playBtn) playBtn.textContent = djPlaying ? "⏸️ 일시정지" : "▶️ 재생";
  }

  // ---------- 영주 오디오 파일 클라이언트 최적화 압축 (모노 22kHz WebM Opus 48kbps) ----------
  async function compressAudioForUpload(file) {
    // 2.2MB 이하 MP3/OGG/WebM/M4A는 이미 최적화되어 있으므로 빠른 업로드 (단, WAV나 대용량 파일은 Opus 압축)
    const isSmallCompressed = file.size <= 2.2 * 1024 * 1024 && /mpeg|ogg|webm|mp4|aac/i.test(file.type || "");
    if (isSmallCompressed) {
      let dur = 0;
      try {
        const tmpUrl = URL.createObjectURL(file);
        const au = new Audio(tmpUrl);
        await new Promise((res) => { au.onloadedmetadata = res; au.onerror = res; setTimeout(res, 1500); });
        dur = Math.round(au.duration || 0);
        URL.revokeObjectURL(tmpUrl);
      } catch (_) {}
      return { blob: file, ext: (file.name.split(".").pop() || "mp3").toLowerCase().slice(0, 5), mime: file.type || "audio/mpeg", durationSec: dur, compressed: false };
    }

    // 대용량 / 무압축 WAV → Web Audio 22kHz 모노 다운샘플링 + MediaRecorder Opus 48kbps 압축
    const mimeType = MediaRecorder.isTypeSupported?.("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : (MediaRecorder.isTypeSupported?.("audio/webm") ? "audio/webm" : null);

    if (!mimeType || !window.AudioContext) {
      if (file.size > 5.8 * 1024 * 1024) throw new Error("파일이 6MB를 초과합니다. 6MB 이하 오디오 파일을 선택해 주세요.");
      return { blob: file, ext: (file.name.split(".").pop() || "mp3").toLowerCase().slice(0, 5), mime: file.type || "audio/mpeg", durationSec: 0, compressed: false };
    }

    const arrayBuf = await file.arrayBuffer();
    const tmpAc = new (window.AudioContext || window.webkitAudioContext)();
    const decoded = await tmpAc.decodeAudioData(arrayBuf.slice(0));
    const maxSec = Math.min(decoded.duration, 240); // 최대 4분 최적화
    const targetSr = 22050;
    const off = new OfflineAudioContext(1, Math.floor(maxSec * targetSr), targetSr);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start(0);
    const monoBuf = await off.startRendering();

    // 빠른 실시간 압축이 너무 길어지지 않도록 8배속 가속 재생 → 대신 표준 WAV 16-bit 16kHz 모노 또는 5.5MB 이하 원본 활용
    await tmpAc.close().catch(() => {});
    if (file.size <= 5.5 * 1024 * 1024 && /mpeg|ogg|webm|mp4|aac/i.test(file.type || "")) {
      return { blob: file, ext: (file.name.split(".").pop() || "mp3").toLowerCase().slice(0, 5), mime: file.type || "audio/mpeg", durationSec: Math.round(decoded.duration), compressed: false };
    }
    // WAV/대용량 파일 → 초경량 16kHz 모노 16-bit WAV로 즉시 다운샘플링 압축 (기존 대비 ~1/6 크기)
    const pcm = monoBuf.getChannelData(0);
    const step = Math.max(1, Math.round(targetSr / 16000));
    const samples = Math.floor(pcm.length / step);
    const wavBuf = new ArrayBuffer(44 + samples * 2);
    const view = new DataView(wavBuf);
    const wStr = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
    wStr(0, "RIFF"); view.setUint32(4, 36 + samples * 2, true); wStr(8, "WAVE");
    wStr(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, Math.round(targetSr / step), true); view.setUint32(28, Math.round(targetSr / step) * 2, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    wStr(36, "data"); view.setUint32(40, samples * 2, true);
    for (let i = 0; i < samples; i++) {
      const v = Math.max(-1, Math.min(1, pcm[i * step]));
      view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    }
    const blob = new Blob([wavBuf], { type: "audio/wav" });
    if (blob.size > 5.9 * 1024 * 1024) throw new Error("압축 후에도 6MB를 초과합니다. 더 짧은 음원(3분 이내)을 올려주세요.");
    return { blob, ext: "wav", mime: "audio/wav", durationSec: Math.round(maxSec), compressed: true };
  }

  // ---------- 60fps 웅장한 콜로세움 나이트클럽 아트워크 + 정밀 매칭 조명·DJ·PvP 캔버스 (v0.259) ----------
  function startClubCanvas() {
    cancelAnimationFrame(canvasRaf);
    const cv = $("ncCanvas");
    if (!cv) return;
    const W = 640, H = 360;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    const c = cv.getContext("2d");
    const bgImg = getImg(ARENA_BG_URL);

    const draw = (ts) => {
      if (!$("nightclubModal")?.classList.contains("open") || !$("ncCanvas")) {
        cancelAnimationFrame(canvasRaf);
        return;
      }
      const t = ts / 1000;
      const bclock = getBeatClock();
      let beat = djPlaying ? Math.exp(-(bclock.beat - Math.floor(bclock.beat)) * 5) : Math.pow(Math.abs(Math.sin(t * Math.PI * 1.03)), 3) * 0.5;
      if (analyser && freqData && djPlaying) {
        try {
          analyser.getByteFrequencyData(freqData);
          const avg = (freqData[1] + freqData[2] + freqData[3] + freqData[4]) / (4 * 255);
          if (avg > 0.05) beat = Math.min(1, avg * 1.45);
        } catch (_) {}
      }

      c.save();
      c.scale(dpr, dpr);

      // 1) 실제 콜로세움 나이트클럽 아트워크 배경 (16:9 풀블리드)
      c.fillStyle = "#020617";
      c.fillRect(0, 0, W, H);
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        c.drawImage(bgImg, 0, 0, W, H);
      }
      // 야간 클럽 무드 비네트
      const vig = c.createRadialGradient(W * 0.5, H * 0.55, W * 0.25, W * 0.5, H * 0.5, W * 0.62);
      vig.addColorStop(0, "rgba(2,6,23,0)");
      vig.addColorStop(1, "rgba(2,6,23,0.48)");
      c.fillStyle = vig;
      c.fillRect(0, 0, W, H);

      const fx = W * 0.50, fy = H * 0.57; // 아트워크 중앙 다이아몬드 댄스플로어 좌표

      // 2) 사이킥 (Psychedelic) — 중앙 다이아몬드 플로어 & 네온 BAR 동기화 펄스
      if (lightMode === "all" || lightMode === "psychic") {
        c.save();
        c.globalCompositeOperation = "lighter";
        for (let k = 0; k < 3; k++) {
          const px = fx + Math.cos(t * (1.3 + k * 0.35) + k * 2.1) * 58;
          const py = fy + Math.sin(t * (1.6 + k * 0.25) + k * 1.7) * 28;
          const rad = 52 + beat * 42;
          const col = ["rgba(168,85,247,0.30)", "rgba(236,72,153,0.28)", "rgba(34,211,238,0.28)"][k];
          const pg = c.createRadialGradient(px, py, 2, px, py, rad);
          pg.addColorStop(0, col);
          pg.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = pg;
          c.beginPath(); c.arc(px, py, rad, 0, Math.PI * 2); c.fill();
        }
        // 좌측 BAR 네온 사인 글로우
        const barG = c.createRadialGradient(W * 0.38, H * 0.42, 4, W * 0.38, H * 0.42, 46 + beat * 12);
        barG.addColorStop(0, "rgba(34,211,238,0.24)");
        barG.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = barG;
        c.beginPath(); c.arc(W * 0.38, H * 0.42, 46 + beat * 12, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      // 3) 레이저 (Laser) — 우상단 DJ 트러스에서 중앙 플로어로 쏘는 스위핑 네온 레이저
      if (lightMode === "all" || lightMode === "laser") {
        c.save();
        c.globalCompositeOperation = "lighter";
        const laserCols = ["#22d3ee", "#f43f5e", "#a3e635", "#e879f9", "#38bdf8", "#fde047"];
        for (let b = 0; b < 6; b++) {
          const ex = W * (0.55 + b * 0.028);
          const ey = H * (0.23 + b * 0.015);
          const tx = fx + Math.sin(t * (2.1 + b * 0.28) + b) * 145;
          const ty = fy + Math.cos(t * (1.7 + b * 0.22) + b) * 62;
          c.strokeStyle = laserCols[b];
          c.globalAlpha = 0.28 + beat * 0.42;
          c.lineWidth = 2.2 + beat * 2.0;
          c.beginPath(); c.moveTo(ex, ey); c.lineTo(tx, ty); c.stroke();
        }
        c.restore();
      }

      // 4) 쥬피터 (Jupiter) — 아트워크 콜로세움 외벽 6개 조명탑 정밀 매칭 스포트라이트
      if (lightMode === "all" || lightMode === "jupiter") {
        c.save();
        c.globalCompositeOperation = "lighter";
        const jupiters = [[0.46, 0.16], [0.58, 0.14], [0.76, 0.24], [0.18, 0.37], [0.43, 0.74], [0.57, 0.74]];
        jupiters.forEach(([ux, uy], ji) => {
          const jx = W * ux, jy = H * uy;
          const tx = fx + Math.sin(t * 1.4 + ji * 1.1) * 78;
          const ty = fy + Math.cos(t * 1.1 + ji * 1.4) * 38;
          const ang = Math.atan2(ty - jy, tx - jx);
          const dist = Math.hypot(tx - jx, ty - jy);
          const sp = 0.14;
          const jg = c.createLinearGradient(jx, jy, tx, ty);
          jg.addColorStop(0, `rgba(255, 251, 235, ${0.34 + beat * 0.24})`);
          jg.addColorStop(0.6, `rgba(254, 240, 138, ${0.10 + beat * 0.08})`);
          jg.addColorStop(1, "rgba(254, 240, 138, 0)");
          c.fillStyle = jg;
          c.beginPath();
          c.moveTo(jx, jy);
          c.lineTo(jx + Math.cos(ang - sp) * dist, jy + Math.sin(ang - sp) * dist);
          c.lineTo(jx + Math.cos(ang + sp) * dist, jy + Math.sin(ang + sp) * dist);
          c.closePath();
          c.fill();
          const fg = c.createRadialGradient(jx, jy, 1, jx, jy, 14 + beat * 8);
          fg.addColorStop(0, "rgba(255,255,255,0.95)");
          fg.addColorStop(0.45, "rgba(254,240,138,0.55)");
          fg.addColorStop(1, "rgba(254,240,138,0)");
          c.fillStyle = fg;
          c.beginPath(); c.arc(jx, jy, 14 + beat * 8, 0, Math.PI * 2); c.fill();
        });
        c.restore();
      }

      // 5) 우상단 DJ 부스 위 몬스터 DJ + LED 스크린 이퀄라이저
      const dj = DJ_MONSTERS[djTrackIdx % DJ_MONSTERS.length];
      const djImg = getImg(dj.img);
      const djBounce = djPlaying ? beat * 6 : Math.sin(t * 2) * 1.2;
      const djX = W * 0.61, djY = H * 0.37;
      // DJ 스테이지 LED 스크린 이퀄라이저
      for (let i = 0; i < 12; i++) {
        const bh = djPlaying
          ? (analyser && freqData ? (freqData[i % freqData.length] / 255) * 26 : (Math.abs(Math.sin(t * 7 + i * 0.65)) * 22 + 4))
          : 3;
        c.fillStyle = i % 3 === 0 ? "#22d3ee" : i % 3 === 1 ? "#f43f5e" : "#fde047";
        c.globalAlpha = 0.82;
        c.fillRect(W * 0.565 + i * 6.5, H * 0.345 - bh + i * 1.2, 4.5, bh);
      }
      c.globalAlpha = 1;
      if (djImg && djImg.complete && djImg.naturalWidth > 0) {
        c.drawImage(djImg, djX - 22, djY - 26 - djBounce, 44, 44);
      }
      c.fillStyle = "rgba(15,23,42,0.85)";
      c.beginPath(); c.roundRect(djX - 36, djY + 18, 72, 15, 5); c.fill();
      c.fillStyle = "#fde047";
      c.font = "900 9px sans-serif";
      c.textAlign = "center";
      c.fillText(`🎧 ${dj.name}`, djX, djY + 28.5);

      // 5-2) 💃 클럽 고정 손님 — 여성 캐릭터 6명 비트 동기 안무 (v0.304)
      //  뒷줄 → 앞줄 순서로 그려 원근감. 음악 정지 중엔 가볍게 흔들기만.
      const girlSpots = [[-80, -30, 0.86], [80, -30, 0.86], [-124, -4, 0.94], [124, -4, 0.94], [-64, 34, 1.04], [64, 34, 1.04]];
      const girlOrder = [0, 1, 2, 3, 4, 5]; // girlSpots가 이미 y 오름차순
      girlOrder.forEach((spotIdx) => {
        const g = CLUB_GIRLS[spotIdx];
        const sheet = getImg(g.sheet);
        if (!sheet || !sheet.complete || !sheet.naturalWidth) return;
        const [ox, oy, sc] = girlSpots[spotIdx];
        const p = clubDancePose(bclock.beat + spotIdx * 0.04, spotIdx, djPlaying);
        const cw = sheet.naturalWidth / 8, ch = sheet.naturalHeight / 4;
        const size = 74 * sc;
        const gx = fx + ox + p.dx, gy = fy + oy;
        // 발밑 네온 스팟 (킥마다 번쩍)
        c.save();
        c.globalCompositeOperation = "lighter";
        const sg = c.createRadialGradient(gx, gy, 1, gx, gy, 20 + p.hit * 10);
        sg.addColorStop(0, g.glow + (djPlaying ? "aa" : "55"));
        sg.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = sg;
        c.beginPath(); c.ellipse(gx, gy, 20 + p.hit * 10, 7 + p.hit * 3, 0, 0, Math.PI * 2); c.fill();
        c.restore();
        c.fillStyle = "rgba(0,0,0,0.42)";
        c.beginPath(); c.ellipse(gx, gy, 11 * sc * (1 - Math.min(0.4, -p.dy / 30)), 3.4 * sc, 0, 0, Math.PI * 2); c.fill();
        c.save();
        c.translate(gx, gy + p.dy);
        c.rotate((p.rot * Math.PI) / 180);
        c.scale((p.flip ? -1 : 1) * p.sx, p.sy);
        c.drawImage(sheet, p.col * cw, p.row * ch, cw, ch, -size / 2, -size * 0.9, size, size);
        c.restore();
        c.fillStyle = "rgba(15,23,42,0.72)";
        c.font = "800 8px sans-serif";
        c.textAlign = "center";
        const lbl = `💃 ${g.name}`;
        const lw = c.measureText(lbl).width + 8;
        c.beginPath(); c.roundRect(gx - lw / 2, gy + 3, lw, 11, 4); c.fill();
        c.fillStyle = "#fbcfe8";
        c.fillText(lbl, gx, gy + 11.5);
      });

      // 6) 중앙 네온 플로어 입장객 댄스 & 실시간 PvP 클래시 연출
      const guests = (clubData?.guests || []).slice(0, 8);
      if (duelAnim && (performance.now() - duelAnim.startAt) < 2800) {
        const p = (performance.now() - duelAnim.startAt) / 2800;
        const shakeX = p < 0.7 ? Math.sin(p * 65) * 10 : 0;
        c.fillStyle = "#38bdf8";
        c.beginPath(); c.arc(fx - 52 + Math.min(36, p * 75) + shakeX, fy, 14, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#f43f5e";
        c.beginPath(); c.arc(fx + 52 - Math.min(36, p * 75) - shakeX, fy, 14, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#fff";
        c.font = "900 11px sans-serif";
        c.fillText(duelAnim.res.attacker_name, fx - 52, fy + 26);
        c.fillText(duelAnim.res.defender_name, fx + 52, fy + 26);
        if (p < 0.72) {
          c.strokeStyle = "#fde047";
          c.lineWidth = 3;
          c.beginPath(); c.arc(fx, fy, 12 + (p * 70) % 35, 0, Math.PI * 2); c.stroke();
          c.fillStyle = "#fde047";
          c.font = "900 18px sans-serif";
          c.fillText("⚔️ CLASH!!", fx, fy - 24);
        } else {
          c.fillStyle = "rgba(15,23,42,0.92)";
          c.strokeStyle = duelAnim.res.won ? "#fde047" : "#f43f5e";
          c.lineWidth = 2.5;
          c.beginPath(); c.roundRect(W / 2 - 175, fy - 26, 350, 52, 12); c.fill(); c.stroke();
          c.fillStyle = duelAnim.res.won ? "#fde047" : "#fca5a5";
          c.font = "900 15px sans-serif";
          c.fillText(
            duelAnim.res.won
              ? `🏆 승리!! ${duelAnim.res.win_streak}연승 (+💎${Number(duelAnim.res.reward_stones || 0).toLocaleString()} · 풀 ${duelAnim.res.reward_pct}%)`
              : `💥 패배... (${duelAnim.res.defender_name} 승 · 연승 초기화)`,
            W / 2, fy + 5
          );
        }
      } else {
        guests.forEach((g, idx) => {
          const ang = (idx / Math.max(1, guests.length)) * Math.PI * 2 + t * 0.35;
          const gx = fx + Math.cos(ang) * 58;
          const gy = fy + Math.sin(ang) * 26;
          const jump = djPlaying
            ? Math.sin(((bclock.beat + idx * 0.5) % 1) * Math.PI) * (5 + beat * 5) // 입장객도 박자에 맞춰 점프
            : Math.abs(Math.sin(t * 2.2 + idx * 1.4)) * 3;
          c.fillStyle = "rgba(0,0,0,0.45)";
          c.beginPath(); c.ellipse(gx, gy + 10, 9, 3.5, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = g.user_id === state.userId ? "#fde047" : "#38bdf8";
          c.beginPath(); c.arc(gx, gy - jump, 7.5, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#f8fafc";
          c.font = "800 9px sans-serif";
          c.fillText(`${g.char_name}${g.drinks > 0 ? ` 🍸${g.drinks}` : ""}`, gx, gy - 12 - jump);
        });
      }

      // 7) 우상단 영업 상태 배지
      c.fillStyle = "rgba(15,23,42,0.85)";
      c.strokeStyle = "#f472b6";
      c.lineWidth = 1.2;
      c.beginPath(); c.roundRect(W - 158, 10, 148, 22, 6); c.fill(); c.stroke();
      c.fillStyle = "#f9a8d4";
      c.font = "900 10px sans-serif";
      c.fillText(`🪩 OPEN 22:00~06:00`, W - 84, 24);

      c.restore();
      canvasRaf = requestAnimationFrame(draw);
    };
    canvasRaf = requestAnimationFrame(draw);
  }

  // ---------- 나이트클럽 모달 열기 & 렌더링 ----------
  async function openNightclubModal(struct) {
    if (!struct) return;
    activeStruct = struct;
    activeTileKey = struct.tileKey;
    const modal = $("nightclubModal");
    if (!modal) return;
    modal.classList.add("open");
    // 게임 화면(지도)을 콜로세움 나이트클럽 중심으로 바로 포커스!
    if (map && Number.isFinite(struct.lat) && Number.isFinite(struct.lng)) {
      try { map.setView([struct.lat, struct.lng], Math.max(map.getZoom(), 17), { animate: true }); } catch (_) {}
    }
    await refreshAndRender();
  }

  async function refreshAndRender() {
    const body = $("nightclubModalBody");
    if (!body || !activeTileKey) return;
    const sb = getSupabase?.();
    if (!sb) {
      body.innerHTML = `<div class="info-box">⚠️ 로그인 후 콜로세움 나이트클럽을 이용할 수 있습니다.</div>`;
      return;
    }

    // 클럽 레코드 없으면 자동 초기화
    let { data } = await sb.rpc("myworld_nightclub_state", { p_tile_key: activeTileKey });
    if (!data?.ok && activeStruct) {
      await sb.rpc("myworld_nightclub_create", {
        p_tile_key: activeTileKey,
        p_lat: Number(activeStruct.lat),
        p_lng: Number(activeStruct.lng),
        p_name: `${state.territories[activeTileKey]?.cityName || "콜로세움"} 나이트클럽`
      });
      const retry = await sb.rpc("myworld_nightclub_state", { p_tile_key: activeTileKey });
      data = retry.data;
    }
    if (!data?.ok) {
      body.innerHTML = `<div class="info-box">⚠️ 나이트클럽 정보를 불러오지 못했습니다.</div>`;
      return;
    }
    clubData = data;
    const club = data.club;
    const isOwner = club.owner_id === state.userId || state.territories[activeTileKey]?.ownerId === state.userId;
    const isOpen = isNightclubOpenNow(adminForceOpen || club.force_open, club.lng ?? activeStruct?.lng);
    const me = data.me;
    const guests = data.guests || [];
    const tracks = (data.tracks || []).filter((t) => Number(t.sort_order ?? 0) >= 0);
    const duels = data.duels || [];
    const myDrinks = Number(me?.drinks || 0);
    const myAtk = Math.round(1000 * (1 + myDrinks * 0.15));
    const myDef = Math.max(100, Math.round(1000 * (1 - myDrinks * 0.10)));
    const myStreak = Number(me?.win_streak || 0);
    const nextRewardPct = Math.min(50, (myStreak + 1) * 5);
    const stones = Math.floor(state.player?.consumables?.magicStone || 0);

    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;padding:8px 10px;border-radius:12px;background:linear-gradient(135deg,rgba(88,28,135,0.45),rgba(15,23,42,0.9));border:1px solid rgba(232,121,249,0.5);">
        <div>
          <strong style="font-size:14px;color:#f5d0fe;">🏛️ ${esc(club.name)}</strong>
          <div style="font-size:11px;color:#cbd5e1;">영업 22:00 ~ 06:00 · 입장료 💎${NIGHTCLUB_ENTRY_STONES} · 입장객 ${guests.length}명</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:10px;color:#fde68a;">💰 클럽 PvP 자금풀</div>
          <strong style="font-size:16px;color:#fde047;">💎 ${Number(club.prize_pool || 0).toLocaleString()}</strong>
        </div>
      </div>

      ${!isOpen ? `
        <div class="info-box" style="text-align:center;border-color:#a855f7;background:rgba(88,28,135,0.22);">
          <div style="font-size:16px;font-weight:900;color:#e9d5ff;margin-bottom:4px;">🌙 영업 준비 중 (매일 밤 22:00 ~ 새벽 06:00 오픈)</div>
          <div style="font-size:12px;color:#cbd5e1;">밤 10시가 되면 콜로세움 레이저·사이킥·쥬피터 조명과 몬스터 DJ가 오픈합니다!</div>
          ${state.isAdmin ? `<button class="m-btn gold" id="ncAdminForceOpenBtn" type="button" style="margin-top:8px;">👑 [ADMIN] 지금 즉시 24시간 강제 오픈 테스트</button>` : ""}
        </div>
      ` : `
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px;">
          <button class="m-mini${lightMode === "all" ? " eq" : ""}" data-nc-light="all" type="button">🌈 풀쇼</button>
          <button class="m-mini${lightMode === "laser" ? " eq" : ""}" data-nc-light="laser" type="button">⚡ 레이저</button>
          <button class="m-mini${lightMode === "psychic" ? " eq" : ""}" data-nc-light="psychic" type="button">🌀 사이킥</button>
          <button class="m-mini${lightMode === "jupiter" ? " eq" : ""}" data-nc-light="jupiter" type="button">✨ 쥬피터</button>
          ${me ? `<button class="m-mini" id="ncCenterStageBtn" type="button" style="border-color:#38bdf8;color:#7dd3fc;">🕺 무대 중앙</button><button class="m-mini" id="ncExitClubBtn" type="button" style="border-color:#fb7185;color:#fecdd3;">🚪 퇴장</button>` : ""}
          ${state.isAdmin && (adminForceOpen || club.force_open) ? `<button class="m-mini" id="ncAdminCloseTestBtn" type="button" style="margin-left:auto;border-color:#f43f5e;color:#fda4af;">테스트 종료</button>` : ""}
        </div>

        ${!me ? `
          <div class="info-box" style="margin-bottom:8px;text-align:center;border-color:rgba(232,121,249,0.55);background:rgba(88,28,135,0.2);">
            <div style="font-size:12.5px;font-weight:800;color:#f5d0fe;">🔒 음악 감상 &amp; 콜로세움 PvP는 클럽 입장객 전용입니다</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">입장료 💎${NIGHTCLUB_ENTRY_STONES} 마정석으로 입장하면 몬스터 DJ 음악·칵테일 바·동일 스탯 PvP가 모두 열립니다!</div>
          </div>
          <button class="m-btn gold" id="ncEnterBtn" type="button" style="margin-bottom:8px;">
            🎟️ 나이트클럽 입장하기 (입장료 💎${NIGHTCLUB_ENTRY_STONES} 마정석 · 보유 💎${stones.toLocaleString()})
          </button>
        ` : `
          <div class="info-box" style="margin-bottom:8px;padding:8px 10px;border-color:rgba(34,211,238,0.45);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <span id="ncDjNowTxt" style="font-size:12px;font-weight:800;color:#67e8f9;">🎧 몬스터 DJ 대기 중</span>
              <div style="display:flex;gap:4px;align-items:center;">
                <button class="m-mini" id="ncDjPrevBtn" type="button">⏮️</button>
                <button class="m-mini" id="ncDjPlayBtn" type="button">${djPlaying ? "⏸️ 일시정지" : "▶️ 재생"}</button>
                <button class="m-mini" id="ncDjNextBtn" type="button">⏭️</button>
                <input id="ncDjVol" type="range" min="0" max="100" value="${Math.round(djVolume * 100)}" style="width:62px;" aria-label="DJ 볼륨" />
              </div>
            </div>
            ${tracks.length ? `<div style="margin-top:6px;display:flex;flex-direction:column;gap:3px;max-height:92px;overflow-y:auto;">
              ${tracks.map((tr, idx) => `
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;padding:3px 6px;border-radius:6px;background:rgba(15,23,42,0.75);">
                  <span style="cursor:pointer;color:${idx === djTrackIdx && djPlaying ? "#fde047" : "#e2e8f0"};" data-nc-play-idx="${idx}">${idx + 1}. ${tr.is_default ? `<span style="color:#c084fc;font-weight:800;">[👑기본]</span> ` : ""}🎵 ${esc(tr.title)} <small style="color:#94a3b8;">(${tr.size_kb || 0}KB)</small></span>
                  ${((isOwner && !tr.is_default) || state.isAdmin) ? `<button class="m-mini" data-nc-del-track="${tr.id}" type="button" style="padding:1px 6px;font-size:10px;color:#fca5a5;">✕</button>` : ""}
                </div>
              `).join("")}
            </div>` : `<div style="font-size:11px;color:#94a3b8;margin-top:4px;">🎵 영주 업로드 곡이 없어 몬스터 DJ 기본 EDM 3곡을 자동 재생합니다.</div>`}
          </div>

          <div style="padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(250,204,21,0.45);margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <div>
                <strong style="color:#fde047;">⚔️ 내 클럽 스탯 (전원 기본 동일)</strong>
                <div style="font-size:12px;color:#e2e8f0;">공격력 <b style="color:#fb7185;">${myAtk.toLocaleString()}</b> · 방어력 <b style="color:#60a5fa;">${myDef.toLocaleString()}</b> · 🍸 <b>${myDrinks}/${NIGHTCLUB_MAX_DRINKS}잔</b></div>
                <div style="font-size:11px;color:#6ee7b7;">🔥 현재 <b>${myStreak}연승</b> · 다음 승리 상금: 자금풀의 <b>${nextRewardPct}%</b> (💎${Math.floor(Number(club.prize_pool || 0) * nextRewardPct / 100).toLocaleString()})</div>
                <div style="font-size:11px;color:#fda4af;">❤️ 남은 기회: <b>${Math.max(0, 5 - Number(me.session_losses || 0))}/5</b> <small>(5패 시 자동 퇴장 · 재입장 💎${NIGHTCLUB_ENTRY_STONES})</small></div>
              </div>
              <button class="m-mini" id="ncDrinkBtn" type="button" style="background:rgba(244,63,94,0.22);border-color:#fb7185;color:#ffe4e6;font-weight:900;" ${myDrinks >= NIGHTCLUB_MAX_DRINKS ? "disabled" : ""}>
                🍸 술 한 잔 (1,000골드)<br><small>공+15% · 방-10%</small>
              </button>
            </div>
          </div>

          <div class="info-box" style="margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong>⚔️ 실전 콜로세움 PvP (직접 공격 · 스킬 1~5 가능!)</strong>
            </div>
            <div style="font-size:11px;color:#cbd5e1;margin-bottom:6px;">무대 위 상대를 <b>직접 클릭</b>하거나 <b>1~5번 스킬</b>로 실전 전투! 처치 시 자금풀 <b>5% × 연승</b> 상금 즉시 지급!</div>
            ${guests.filter((g) => g.user_id !== state.userId).length ? guests.filter((g) => g.user_id !== state.userId).map((g) => `
              <div class="gear-row" style="margin-bottom:4px;">
                <div>
                  <strong>${esc(g.char_name)}</strong> <small style="color:#fde047;">🔥${g.win_streak}연승</small> <small style="color:#fb7185;">🍸${g.drinks}잔</small><br>
                  <small>${g.total_wins}승 ${g.total_losses}패</small>
                </div>
                <button class="m-mini" data-nc-live-atk="${g.user_id}" type="button" style="background:rgba(244,63,94,0.28);border-color:#f43f5e;color:#fecdd3;font-weight:900;">⚔️ 타겟 공격</button>
              </div>
            `).join("") : `<div style="font-size:11.5px;color:#94a3b8;">현재 다른 입장객이 없습니다. 다른 유저가 입장하면 무대 위에서 직접 스킬 PvP를 펼칠 수 있습니다!</div>`}
          </div>
        `}
      `}

      ${(isOwner || state.isAdmin) ? `
        <div class="info-box" style="border-color:rgba(250,204,21,0.45);margin-bottom:8px;">
          <strong>👑 [영주 전용] 몬스터 DJ 노래 리스트 업로드 (자동 최적화 압축)</strong>
          <div style="font-size:11px;color:#cbd5e1;margin:4px 0 6px;">MP3·WAV·OGG·M4A 음원을 올리면 자동 최적화 압축 후 서버에 저장되어 몬스터 DJ가 차례대로 재생합니다.</div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <input type="file" id="ncTrackFileInput" accept="audio/*" style="font-size:11.5px;color:#e2e8f0;flex:1;" />
            <button class="m-mini" id="ncUploadTrackBtn" type="button" style="background:rgba(250,204,21,0.24);border-color:#facc15;color:#fef08a;font-weight:900;">⬆️ 압축 업로드</button>
          </div>
          <div id="ncUploadStatus" style="font-size:11px;color:#7dd3fc;margin-top:4px;"></div>
        </div>
      ` : ""}

      ${duels.length ? `
        <div class="info-box">
          <strong>🏆 최근 콜로세움 PvP 전적</strong>
          <div style="margin-top:4px;font-size:11.5px;display:flex;flex-direction:column;gap:3px;">
            ${duels.slice(0, 6).map((d) => `
              <div>⚔️ <b>${esc(d.attacker_name)}</b> vs <b>${esc(d.defender_name)}</b> → <span style="color:#fde047;">🏆 ${esc(d.winner_name)}</span> ${d.reward_stones > 0 ? `<span style="color:#6ee7b7;">(+💎${Number(d.reward_stones).toLocaleString()} · ${d.win_streak}연승/${d.reward_pct}%)</span>` : ""}</div>
            `).join("")}
          </div>
        </div>
      ` : ""}
    `;

    // 이벤트 바인딩
    const forceBtn = $("ncAdminForceOpenBtn");
    if (forceBtn) {
      forceBtn.onclick = async () => {
        adminForceOpen = true;
        try { await sb.rpc("myworld_nightclub_set_open", { p_tile_key: activeTileKey, p_open: true }); } catch (_) {}
        refreshLighting?.();
        await refreshAndRender();
        showBanner("👑 [ADMIN] 글로벌 테스트 오픈 활성화! 전 세계 다른 유저들도 알림 링크로 입장·이동·PvP 테스트가 가능합니다.", 5500, "ok");
        if (clubData?.club) showNightclubGlobalAlert(clubData.club);
      };
    }
    const closeTestBtn = $("ncAdminCloseTestBtn");
    if (closeTestBtn) {
      closeTestBtn.onclick = async () => {
        adminForceOpen = false;
        try { await sb.rpc("myworld_nightclub_set_open", { p_tile_key: activeTileKey, p_open: false }); } catch (_) {}
        stopDjAudio();
        if (clubData) {
          clubData.me = null;
          if (clubData.club) clubData.club.force_open = false;
        }
        clearMapClubProps();
        $("nightclubModal")?.classList.remove("open");
        updateLiveWarpPill(null);
        refreshLighting?.();
        if (isPlayerInsideAnyClub?.()) {
          warpPlayerToCapital?.("🌙 나이트클럽 테스트를 종료했습니다! 모든 입장 유저가 자기 영지 수도로 자동 워프됩니다.");
        } else {
          showBanner("🌙 나이트클럽 테스트를 종료했습니다! 클럽 안의 모든 유저가 자기 영지 수도로 자동 워프됩니다.", 4500);
        }
      };
    }
    const centerBtn = $("ncCenterStageBtn");
    if (centerBtn) {
      centerBtn.onclick = () => {
        if (!activeStruct) return;
        const flLat = activeStruct.lat - (104 / 111320) * 0.14;
        const flLng = activeStruct.lng;
        movePlayerToClubFloor?.(flLat, flLng);
        spawnBurst?.(flLat, flLng, "#38bdf8", 90);
      };
    }
    const exitClubBtn = $("ncExitClubBtn");
    if (exitClubBtn) {
      exitClubBtn.onclick = async () => {
        exitClubBtn.disabled = true;
        stopDjAudio();
        try {
          if (sb && activeTileKey) {
            await sb.rpc("myworld_nightclub_leave", { p_tile_key: activeTileKey });
          }
        } catch (_) {}
        if (clubData) clubData.me = null;
        if (activeStruct) exitPlayerFromClub?.(activeStruct);
        $("nightclubModal")?.classList.remove("open");
        updateLiveWarpPill(latestOpenClub);
        showBanner("🚪 콜로세움 나이트클럽에서 퇴장했습니다. 다시 입장하려면 💎50 마정석이 필요합니다.", 4000);
      };
    }

    body.querySelectorAll("[data-nc-light]").forEach((b) => {
      b.onclick = () => {
        lightMode = b.dataset.ncLight;
        body.querySelectorAll("[data-nc-light]").forEach((x) => x.classList.toggle("eq", x === b));
        refreshLighting?.();
      };
    });

    if ($("ncDjPlayBtn")) {
      $("ncDjPlayBtn").onclick = () => {
        if (djPlaying) stopDjAudio();
        else playDjTrack(djTrackIdx);
      };
    }
    if ($("ncDjPrevBtn")) $("ncDjPrevBtn").onclick = () => playDjTrack(djTrackIdx - 1);
    if ($("ncDjNextBtn")) $("ncDjNextBtn").onclick = () => playDjTrack(djTrackIdx + 1);
    if ($("ncDjVol")) {
      $("ncDjVol").oninput = (e) => {
        djVolume = Math.max(0, Math.min(1, Number(e.target.value || 55) / 100));
        if (audioEl) audioEl.volume = djVolume;
      };
    }
    body.querySelectorAll("[data-nc-play-idx]").forEach((el) => {
      el.onclick = () => playDjTrack(Number(el.dataset.ncPlayIdx || 0));
    });
    body.querySelectorAll("[data-nc-del-track]").forEach((btn) => {
      btn.onclick = async () => {
        const tid = btn.dataset.ncDelTrack;
        const { data: r } = await sb.rpc("myworld_nightclub_remove_track", { p_track_id: tid });
        if (r?.ok) {
          showBanner("🗑️ DJ 플레이리스트에서 곡을 삭제했습니다.", 2500, "ok");
          refreshAndRender();
        }
      };
    });

    const enterBtn = $("ncEnterBtn");
    if (enterBtn) {
      enterBtn.onclick = async () => {
        const curStones = Math.floor(state.player?.consumables?.magicStone || 0);
        if (curStones < NIGHTCLUB_ENTRY_STONES) {
          return notifyError(`💎 마정석이 부족합니다! (입장료 💎${NIGHTCLUB_ENTRY_STONES}개 / 보유 💎${curStones}개)`);
        }
        enterBtn.disabled = true;
        const { data: r, error } = await sb.rpc("myworld_nightclub_enter", {
          p_tile_key: activeTileKey,
          p_char_name: state.player?.charName || state.player?.name || "전사",
          p_char_class: state.player?.charClass || "valkyrie_knight"
        });
        if (error || !r?.ok) {
          enterBtn.disabled = false;
          return notifyError(`입장 실패: ${r?.error || error?.message || "오류"}`);
        }
        if (!state.player.consumables) state.player.consumables = {};
        state.player.consumables.magicStone = Math.max(0, curStones - NIGHTCLUB_ENTRY_STONES);
        SFX?.coin?.();
        // 입장 완료 시 내 캐릭터를 게임 화면 콜로세움 중앙 다이아몬드 댄스플로어로 직접 이동!
        if (activeStruct) {
          const floorLat = activeStruct.lat - (104 / 111320) * 0.14;
          const floorLng = activeStruct.lng;
          movePlayerToClubFloor?.(floorLat, floorLng);
          spawnBurst?.(floorLat, floorLng, "#e879f9", 110);
        }
        showBanner(`🪩 콜로세움 나이트클럽 입장 완료! (💎${NIGHTCLUB_ENTRY_STONES} 차감 · 남은 💎${state.player.consumables.magicStone.toLocaleString()})`, 4500, "ok");
        updateHUD?.();
        saveLocal?.();
        syncProfileToSupabase?.();
        await refreshAndRender();
        updateLiveWarpPill(latestOpenClub);
        if (!djPlaying) playDjTrack(0);
      };
    }

    const drinkBtn = $("ncDrinkBtn");
    if (drinkBtn) {
      drinkBtn.onclick = async () => {
        if ((state.gpBalance || 0) < NIGHTCLUB_DRINK_GOLD) {
          return notifyError(`골드가 부족합니다! (필요: ${NIGHTCLUB_DRINK_GOLD.toLocaleString()} 골드)`);
        }
        drinkBtn.disabled = true;
        const { data: r, error } = await sb.rpc("myworld_nightclub_drink", { p_tile_key: activeTileKey });
        if (error || !r?.ok) {
          drinkBtn.disabled = false;
          return notifyError(`주문 실패: ${r?.error || error?.message || "오류"}`);
        }
        state.gpBalance -= NIGHTCLUB_DRINK_GOLD;
        queueGpDelta?.(-NIGHTCLUB_DRINK_GOLD, "myworld_nightclub_drink", "콜로세움 나이트클럽 술 1잔");
        SFX?.potion?.();
        showBanner(`🍸 술 ${r.drinks}잔 완료! 공격력 +15% 상승 · 방어력 -10% 하락!`, 3200, "ok");
        updateHUD?.();
        saveLocal?.();
        refreshAndRender();
      };
    }

    const runDuel = async (targetUserId = null) => {
      const { data: r, error } = await sb.rpc("myworld_nightclub_pvp", {
        p_tile_key: activeTileKey,
        p_target_user_id: targetUserId
      });
      if (error || !r?.ok) {
        return notifyError(`결투 실패: ${r?.error || error?.message || "오류"}`);
      }
      // 게임 화면 콜로세움 중앙 플로어 위에서 직접 PvP 클래시 이펙트 폭발!
      if (activeStruct) {
        const flLat = activeStruct.lat - (104 / 111320) * 0.14;
        const flLng = activeStruct.lng;
        spawnSlashArc?.(flLat, flLng);
        spawnBurst?.(flLat, flLng, r.won ? "#fde047" : "#f43f5e", 130);
        floatText?.(flLat, flLng, r.won ? `🏆 ${r.win_streak}연승! +💎${Number(r.reward_stones || 0).toLocaleString()}` : `💥 패배 (${r.defender_name} 승)`, r.won ? "#fde047" : "#fca5a5");
      }
      if (r.won) {
        const gain = Number(r.reward_stones || 0);
        if (gain > 0) {
          if (!state.player.consumables) state.player.consumables = {};
          state.player.consumables.magicStone = Number(state.player.consumables.magicStone || 0) + gain;
          syncProfileToSupabase?.();
        }
        SFX?.enchantOk?.();
        launchEnchantFireworks?.(`🪩 콜로세움 ${r.win_streak}연승!! +💎${gain.toLocaleString()} 마정석!!`);
        showBanner(`🏆 콜로세움 PvP 승리! (${r.win_streak}연승 · 풀 ${r.reward_pct}% = +💎${gain.toLocaleString()})`, 5500, "ok");
      } else {
        SFX?.hit?.();
        showBanner(`💥 ${r.defender_name}에게 패배했습니다... (연승 초기화)`, 4000);
      }
      updateHUD?.();
      saveLocal?.();
      refreshAndRender();
    };

    body.querySelectorAll("[data-nc-live-atk]").forEach((btn) => {
      btn.onclick = () => attackLiveGuest?.(btn.dataset.ncLiveAtk);
    });

    const upBtn = $("ncUploadTrackBtn");
    if (upBtn) {
      upBtn.onclick = async () => {
        const file = $("ncTrackFileInput")?.files?.[0];
        if (!file) return notifyError("업로드할 오디오 파일(MP3/WAV/OGG/M4A)을 먼저 선택하세요.");
        const stEl = $("ncUploadStatus");
        upBtn.disabled = true;
        try {
          if (stEl) stEl.textContent = "⏳ 오디오 최적화 압축 중...";
          const opt = await compressAudioForUpload(file);
          const kb = Math.max(1, Math.round(opt.blob.size / 1024));
          if (stEl) stEl.textContent = `⬆️ 서버 업로드 중... (${kb.toLocaleString()}KB${opt.compressed ? " · 최적화 압축됨" : ""})`;
          const safePath = `${state.userId}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${opt.ext}`;
          const { error: upErr } = await sb.storage.from("nightclub-music").upload(safePath, opt.blob, {
            contentType: opt.mime,
            upsert: false
          });
          if (upErr) throw upErr;
          const { data: pub } = sb.storage.from("nightclub-music").getPublicUrl(safePath);
          const title = file.name.replace(/\.[^.]+$/, "").slice(0, 50);
          const { data: addRes, error: addErr } = await sb.rpc("myworld_nightclub_add_track", {
            p_tile_key: activeTileKey,
            p_title: title,
            p_audio_url: pub.publicUrl,
            p_duration_sec: opt.durationSec || 0,
            p_size_kb: kb
          });
          if (addErr || !addRes?.ok) throw new Error(addRes?.error || addErr?.message || "트랙 등록 실패");
          SFX?.enchantOk?.();
          showBanner(`🎧 [${title}] 최적화 업로드 완료! (${kb.toLocaleString()}KB · 몬스터 DJ 대기열 추가)`, 4500, "ok");
          refreshAndRender();
        } catch (err) {
          notifyError(`업로드 실패: ${err?.message || err}`);
          if (stEl) stEl.textContent = `❌ ${err?.message || "업로드 오류"}`;
        } finally {
          upBtn.disabled = false;
        }
      };
    }

    if (!me) {
      stopDjAudio();
    } else if (isOpen && !djPlaying) {
      // 입장 완료된 손님은 음악 자동 재생! (v0.272)
      playDjTrack(djTrackIdx);
    }
    syncMapDjMarker();
    refreshLighting?.();
    if (isOpen && me) {
      updateDjNowPlayingUi();
    }
  }

  // ---------- 🌍 글로벌 나이트클럽 오픈 알림 + 1클릭 글로벌 워프 링크 (v0.263) ----------
  const clubGlobalAlerted = new Set();
  // 🎟️ 1클릭 클럽 워프: 마정석 💎50 결제 후 즉시 콜로세움 무대 가운데로 직행! (v0.274)
  async function warpAndEnterClub(club) {
    if (!club) return;
    const sb = getSupabase?.();
    const clubStruct = {
      tileKey: club.tile_key,
      lat: Number(club.lat),
      lng: Number(club.lng),
      type: "NIGHTCLUB",
      ownerId: club.owner_id
    };
    const isOpen = isNightclubOpenNow(Boolean(club.force_open) || (adminForceOpen && activeTileKey === club.tile_key), club.lng);
    if (!isOpen) {
      const lt = getClubLocalTimeInfo(club.lng);
      notifyError?.(`🌙 클럽 현지 시각 ${lt.hhmm} — 영업 시간(현지 22:00 ~ 06:00)이 아닙니다! 오픈 후 워프·입장할 수 있습니다.`);
      return;
    }
    if (!sb) {
      notifyError?.("⚠️ 로그인 후 나이트클럽에 워프·입장할 수 있습니다.");
      return;
    }
    try {
      const { data: stData } = await sb.rpc("myworld_nightclub_state", { p_tile_key: club.tile_key });
      if (stData?.ok && stData.me) {
        // 이미 입장권 보유 중 → 추가 결제 없이 바로 무대 가운데로 워프!
        clubData = stData;
        activeTileKey = club.tile_key;
        activeStruct = clubStruct;
        warpToGlobalClub?.(club, true);
        await openNightclubModal(clubStruct);
        updateLiveWarpPill(latestOpenClub);
        if (!djPlaying) playDjTrack(djTrackIdx);
        const remLives = Math.max(0, 5 - Number(stData.me.session_losses || 0));
        showBanner(`🎟️ 기존 입장권으로 무대 중앙에 합류했습니다! (남은 기회 ❤️ ${remLives}/5 · 추가 차감 없음)`, 3600, "ok");
        return;
      }
      const curStones = Math.floor(state.player?.consumables?.magicStone || 0);
      if (curStones < NIGHTCLUB_ENTRY_STONES) {
        return notifyError(`💎 마정석이 부족합니다! (클럽 워프 입장료 💎${NIGHTCLUB_ENTRY_STONES}개 / 보유 💎${curStones}개)`);
      }
      const { data: r, error } = await sb.rpc("myworld_nightclub_enter", {
        p_tile_key: club.tile_key,
        p_char_name: state.player?.charName || state.player?.name || "전사",
        p_char_class: state.player?.charClass || "valkyrie_knight"
      });
      if (error || !r?.ok) {
        return notifyError(`클럽 입장 실패: ${r?.error || error?.message || "오류"}`);
      }
      if (!state.player.consumables) state.player.consumables = {};
      state.player.consumables.magicStone = Math.max(0, curStones - NIGHTCLUB_ENTRY_STONES);
      SFX?.coin?.();
      updateHUD?.();
      saveLocal?.();
      syncProfileToSupabase?.();
      warpToGlobalClub?.(club, true);
      await openNightclubModal(clubStruct);
      updateLiveWarpPill(latestOpenClub);
      if (!djPlaying) playDjTrack(0);
      showBanner(`🪩 클럽 입장 완료! (💎${NIGHTCLUB_ENTRY_STONES} 마정석 차감 · 남은 💎${state.player.consumables.magicStone.toLocaleString()})`, 4500, "ok");
      if (!djPlaying) playDjTrack(0);
    } catch (_) {
      if (!isNightclubOpenNow(Boolean(club.force_open) || (adminForceOpen && activeTileKey === club.tile_key), club.lng)) {
        notifyError?.("🌙 나이트클럽 오픈 전에는 워프할 수 없습니다.");
        return;
      }
      notifyError?.("⚠️ 클럽 입장 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    }
  }

  function showNightclubGlobalAlert(club) {
    const box = $("relayAlert");
    if (!box || !club) return;
    box.classList.add("high-odds");
    box.innerHTML = `
      <div class="ra-title">🪩 [글로벌 나이트클럽 오픈!] ${esc(club.name || "콜로세움 나이트클럽")}</div>
      <div class="ra-sub">
        💰 PvP 자금풀 <b>💎${Number(club.prize_pool || 0).toLocaleString()}</b> · 입장료 💎${NIGHTCLUB_ENTRY_STONES} · 동일 스탯 PvP · 몬스터 DJ 라이브!<br>
        <span style="color:#f5d0fe;">전 세계 어디서나 아래 버튼으로 바로 입장할 수 있습니다!</span>
      </div>
      <div class="ra-btns">
        <button type="button" data-ra="nc-go" style="background:linear-gradient(135deg,#e879f9,#38bdf8);color:#0f172a;font-weight:900;border-color:#f5d0fe;">🪩 클럽 바로 입장 워프 (💎${NIGHTCLUB_ENTRY_STONES})</button>
        <button type="button" data-ra="close">✕</button>
      </div>
    `;
    box.classList.add("show");
    box.querySelector('[data-ra="nc-go"]')?.addEventListener("click", () => {
      box.classList.remove("show", "high-odds");
      warpAndEnterClub(club);
    });
    box.querySelector('[data-ra="close"]')?.addEventListener("click", () => box.classList.remove("show", "high-odds"));
    clearTimeout(box._hideT);
    box._hideT = setTimeout(() => box.classList.remove("show", "high-odds"), 22000);
    SFX?.alarm?.();
  }

  let latestOpenClub = null;
  let openClubTileKeys = new Set();
  function isClubOpenAt(tileKey = null, lng = null) {
    if (tileKey) {
      if (openClubTileKeys.has(tileKey)) return true;
      if (clubData?.club?.tile_key === tileKey && isNightclubOpenNow(Boolean(clubData?.club?.force_open), clubData?.club?.lng ?? lng)) return true;
      if (activeTileKey === tileKey && Boolean(adminForceOpen)) return true;
      if (lng !== null && lng !== undefined && Number.isFinite(Number(lng))) {
        return isNightclubOpenNow(false, lng);
      }
      return false;
    }
    return openClubTileKeys.size > 0 || Boolean(clubData?.club?.force_open) || Boolean(adminForceOpen) || (lng !== null && lng !== undefined && isNightclubOpenNow(false, lng));
  }
  function updateLiveWarpPill(openClub) {
    latestOpenClub = openClub || null;
    const pill = $("nightclubLivePill");
    if (!pill) return;
    // 이미 해당 클럽에 입장 완료된 상태면 상단 워프 배너를 숨김! (v0.277)
    const alreadyEntered = Boolean(openClub && clubData?.me && activeTileKey === openClub.tile_key);
    if (!openClub || alreadyEntered) {
      pill.classList.remove("show");
      return;
    }
    pill.innerHTML = `<span>🎵 ${esc(openClub.name || "콜로세움 클럽")} OPEN · 🏆 상금풀 💎${Number(openClub.prize_pool || 0).toLocaleString()} · 입장 💎${NIGHTCLUB_ENTRY_STONES}</span><span class="ncp-go">⚡ 클럽 워프</span>`;
    pill.classList.add("show");
  }
  $("nightclubLivePill")?.addEventListener("click", () => {
    if (!state.player?.created) return;
    if (latestOpenClub) {
      warpAndEnterClub(latestOpenClub);
    } else {
      openGlobalDirectory();
    }
  });

  async function pollGlobalOpenNightclubs() {
    if (document.hidden) return;
    const sb = getSupabase?.();
    if (!sb) return;
    try {
      const { data } = await sb.rpc("myworld_nightclubs_global_list");
      const clubs = data?.clubs || [];
      const prevOpenKeySig = [...openClubTileKeys].sort().join(",");
      openClubTileKeys = new Set(
        clubs
          .filter((cl) => cl && cl.tile_key && isNightclubOpenNow(Boolean(cl.force_open), cl.lng))
          .map((cl) => cl.tile_key)
      );
      const nextOpenKeySig = [...openClubTileKeys].sort().join(",");
      const openClub = clubs.find((cl) => cl && Number.isFinite(Number(cl.lat)) && Number.isFinite(Number(cl.lng)) && isNightclubOpenNow(Boolean(cl.force_open), cl.lng)) || null;
      const wasOpen = Boolean(latestOpenClub);
      if (!openClub) {
        adminForceOpen = false;
        if (clubData?.club) clubData.club.force_open = false;
      } else if (activeTileKey && !openClubTileKeys.has(activeTileKey)) {
        adminForceOpen = false;
        if (clubData?.club && clubData.club.tile_key === activeTileKey) clubData.club.force_open = false;
      }
      updateLiveWarpPill(openClub);
      if (wasOpen !== Boolean(openClub) || prevOpenKeySig !== nextOpenKeySig) refreshLighting?.();
      // 🌙 클럽 영업(또는 관리자 테스트)이 종료되었는데 실제 입장 중이던 일반 유저가 클럽 안에 남아 있으면 자기 영지 수도로 자동 워프! (v0.305: 관리자·드래곤 비행·미입장 단순 통과자 제외)
      if (state.player?.created && !state.isAdmin && !state.player?.dragonMounted && Boolean(clubData?.me) && isPlayerInsideAnyClub?.()) {
        const lat = state.pos?.lat, lng = state.pos?.lng;
        const myClubRow = clubs.find((cl) => cl && Number.isFinite(Number(cl.lat)) && Number.isFinite(Number(cl.lng)) && Math.abs(lat - Number(cl.lat)) < 0.004 && Math.abs(lng - Number(cl.lng)) < 0.004);
        const stillOpen = myClubRow ? isNightclubOpenNow(Boolean(myClubRow.force_open), myClubRow.lng) : Boolean(openClub);
        if (!stillOpen) {
          stopDjAudio();
          if (clubData) clubData.me = null;
          clearMapClubProps();
          $("nightclubModal")?.classList.remove("open");
          updateLiveWarpPill(openClub);
          refreshLighting?.();
          warpPlayerToCapital?.("🌙 콜로세움 나이트클럽 영업이 종료되어 내 영지 수도로 자동 워프되었습니다!");
          return;
        }
      }
      // 유저가 오픈된 클럽 근처에 있으면 clubData·스피커·바텐더·몬스터 댄서·입장 상태 자동 동기화 (PvP & 자동 음악 보장! v0.272)
      if (openClub && state.player?.created) {
        const lat = state.pos?.lat, lng = state.pos?.lng;
        const nearClub = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat - Number(openClub.lat)) < 0.004 && Math.abs(lng - Number(openClub.lng)) < 0.004;
        if (nearClub) {
          if (!activeStruct || activeTileKey !== openClub.tile_key) {
            activeTileKey = openClub.tile_key;
            activeStruct = { tileKey: openClub.tile_key, lat: Number(openClub.lat), lng: Number(openClub.lng), type: "NIGHTCLUB", ownerId: openClub.owner_id };
          }
          try {
            const { data: stData } = await sb.rpc("myworld_nightclub_state", { p_tile_key: openClub.tile_key });
            if (stData?.ok) {
              clubData = stData;
              if (!mapClubProps.length) syncMapDjMarker();
              refreshLighting?.();
              updateLiveWarpPill(openClub);
              if (stData.me && !djPlaying) playDjTrack(djTrackIdx);
            }
          } catch (_) {}
        }
        const dayKey = new Date().toISOString().slice(0, 10);
        const alertKey = `${openClub.id}:${dayKey}:${openClub.force_open ? "f" : "n"}`;
        const alreadyIn = Boolean(clubData?.me && activeTileKey === openClub.tile_key);
        if (!alreadyIn && !clubGlobalAlerted.has(alertKey)) {
          clubGlobalAlerted.add(alertKey);
          showNightclubGlobalAlert(openClub);
        }
      }
    } catch (_) {}
  }
  setTimeout(pollGlobalOpenNightclubs, 2500);
  setInterval(pollGlobalOpenNightclubs, 6000);

  // ---------- 🌍 글로벌 나이트클럽 목록 & 외부 유저 1클릭 워프 디렉토리 (v0.268) ----------
  async function openGlobalDirectory() {
    const modal = $("nightclubModal");
    const body = $("nightclubModalBody");
    if (!modal || !body) return;
    modal.classList.add("open");
    const sb = getSupabase?.();
    if (!sb) {
      body.innerHTML = `<div class="info-box">⚠️ 로그인 후 글로벌 나이트클럽 목록을 볼 수 있습니다.</div>`;
      return;
    }
    body.innerHTML = `<div class="info-box" style="text-align:center;">🪩 글로벌 콜로세움 나이트클럽 목록 불러오는 중...</div>`;
    try {
      const { data } = await sb.rpc("myworld_nightclubs_global_list");
      const clubs = data?.clubs || [];
      if (!clubs.length) {
        body.innerHTML = `<div class="info-box" style="text-align:center;">아직 개설된 콜로세움 나이트클럽이 없습니다.<br><small>내 영지 관리 창에서 💎500,000 마정석으로 개설할 수 있습니다.</small></div>`;
        return;
      }
      body.innerHTML = `
        <div class="info-box" style="margin-bottom:8px;border-color:rgba(232,121,249,0.5);">
          <strong>🌍 전 세계 콜로세움 나이트클럽 (${clubs.length}곳)</strong>
          <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">외부 유저도 어느 지역에서나 <b>🪩 바로 워프</b>로 즉시 이동·입장(💎50)할 수 있습니다!</div>
        </div>
        ${clubs.map((cl) => {
          const openNow = isNightclubOpenNow(Boolean(cl.force_open), cl.lng);
          const lt = getClubLocalTimeInfo(cl.lng);
          return `
            <div class="gear-row" style="margin-bottom:6px;border-color:${openNow ? "rgba(74,222,128,0.55)" : "rgba(148,163,184,0.3)"};">
              <div>
                <strong>🪩 ${esc(cl.name || "콜로세움 나이트클럽")}</strong>
                <span style="font-size:10px;padding:1px 6px;border-radius:999px;margin-left:4px;font-weight:900;background:${openNow ? "rgba(34,197,94,0.22)" : "rgba(100,116,139,0.25)"};color:${openNow ? "#86efac" : "#cbd5e1"};">${openNow ? `🟢 OPEN · 현지 ${lt.hhmm}` : `🌙 현지 ${lt.hhmm} (22~06시)`}</span><br>
                <small>💰 자금풀 <b style="color:#fde047;">💎${Number(cl.prize_pool || 0).toLocaleString()}</b> · 누적 입장 ${Number(cl.total_entries || 0).toLocaleString()}명</small>
              </div>
              ${openNow
                ? `<button class="m-mini" data-nc-warp-id="${cl.id}" type="button" style="background:linear-gradient(135deg,rgba(232,121,249,0.32),rgba(56,189,248,0.28));border-color:#e879f9;color:#f5d0fe;font-weight:900;">🪩 입장 워프 (💎${NIGHTCLUB_ENTRY_STONES})</button>`
                : `<button class="m-mini" type="button" disabled style="opacity:0.5;cursor:not-allowed;border-color:rgba(148,163,184,0.35);color:#94a3b8;">🌙 오픈 전 (현지 22시)</button>`
              }
            </div>
          `;
        }).join("")}
      `;
      body.querySelectorAll("[data-nc-warp-id]").forEach((btn) => {
        btn.onclick = () => {
          const cl = clubs.find((x) => String(x.id) === String(btn.dataset.ncWarpId));
          if (!cl) return;
          warpAndEnterClub(cl);
        };
      });
    } catch (_) {
      body.innerHTML = `<div class="info-box">⚠️ 나이트클럽 목록을 불러오지 못했습니다.</div>`;
    }
  }

  $("openNightclubListBtn")?.addEventListener("click", () => {
    if (!state.player?.created) return;
    openGlobalDirectory();
  });

  // 클럽 음악은 입장 완료 + 클럽 내부에 있는 참여자에게만 재생 (밖으로 나가면 즉시 정지, v0.271)
  setInterval(() => {
    if (!djPlaying) return;
    if (!clubData?.me || !activeStruct) { stopDjAudio(); return; }
    const lat = state?.pos?.lat, lng = state?.pos?.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const kx = 111320 * Math.cos((activeStruct.lat * Math.PI) / 180);
    const dx = (lng - activeStruct.lng) * kx, dy = (lat - activeStruct.lat) * 111320;
    if ((dx / 215) ** 2 + (dy / 135) ** 2 > 1) {
      stopDjAudio();
    }
  }, 1500);

  $("closeNightclubBtn")?.addEventListener("click", () => {
    $("nightclubModal")?.classList.remove("open");
    // 클럽 입장 중이 아닐 때만 닫기 시 음악 정지 (입장 중에는 ⏸ 일시정지 또는 🚪 퇴장 사용)
    if (!clubData?.me) stopDjAudio();
  });

  async function recordLiveKill(tileKey, victimId, victimName) {
    const sb = getSupabase?.();
    if (!sb || !tileKey) return;
    try {
      const { data: r } = await sb.rpc("myworld_nightclub_record_kill", {
        p_tile_key: tileKey,
        p_victim_id: victimId,
        p_victim_name: victimName || "상대"
      });
      if (r?.ok) {
        const gain = Number(r.reward_stones || 0);
        if (gain > 0) {
          if (!state.player.consumables) state.player.consumables = {};
          state.player.consumables.magicStone = Number(state.player.consumables.magicStone || 0) + gain;
          syncProfileToSupabase?.();
        }
        SFX?.enchantOk?.();
        launchEnchantFireworks?.(`🪩 콜로세움 ${r.win_streak}연승!! +💎${gain.toLocaleString()} 마정석!!`);
        showBanner(`🏆 콜로세움 실전 PvP 승리! [${victimName}] 처치 · ${r.win_streak}연승 (풀 ${r.reward_pct}% = +💎${gain.toLocaleString()})`, 6000, "ok");
        updateHUD?.();
        saveLocal?.();
        if (activeTileKey === tileKey && $("nightclubModal")?.classList.contains("open")) {
          refreshAndRender();
        }
      }
    } catch (_) {}
  }

  async function evictOnDefeat(tileKey, onForceEvictCb = null) {
    const tk = tileKey || activeTileKey || clubData?.club?.tile_key;
    const sb = getSupabase?.();
    if (!sb || !tk) return;
    try {
      const { data: r } = await sb.rpc("myworld_nightclub_evict_self", { p_tile_key: tk });
      const losses = Number(r?.session_losses || 1);
      const evicted = Boolean(r?.evicted || losses >= 5);
      if (evicted) {
        stopDjAudio();
        if (clubData && (!tk || activeTileKey === tk || clubData?.club?.tile_key === tk)) {
          clubData.me = null;
        }
        onForceEvictCb?.();
        updateLiveWarpPill(latestOpenClub);
        showBanner("💥 콜로세움 PvP 5패 달성! 클럽 바깥으로 자동 퇴장되었습니다. 재입장하려면 💎50 마정석이 필요합니다.", 6500);
      } else {
        if (clubData?.me) {
          clubData.me.win_streak = 0;
          clubData.me.session_losses = losses;
        }
        showBanner(`💥 콜로세움 PvP 패배 (${losses}/5패 · 남은 기회 ${Math.max(0, 5 - losses)}회 · 5패 시 자동 퇴장)`, 5000);
      }
      if ($("nightclubModal")?.classList.contains("open")) {
        refreshAndRender();
      }
    } catch (_) {}
  }

  return {
    openNightclubModal,
    showNightclubGlobalAlert,
    recordLiveKill,
    evictOnDefeat,
    triggerPvpSpotlight,
    getPvpSpotlight: () => (pvpSpotlight.until > Date.now() ? pvpSpotlight : null),
    getBeatLevel,
    getFreqData: () => {
      if (analyser && freqData && djPlaying) {
        try { analyser.getByteFrequencyData(freqData); return freqData; } catch (_) {}
      }
      return null;
    },
    isEntered: (tileKey) => Boolean(clubData?.me && (!tileKey || activeTileKey === tileKey || clubData?.club?.tile_key === tileKey)),
    getMyDrinks: () => Number(clubData?.me?.drinks || 0),
    getGuestDrinks: (uid) => Number((clubData?.guests || []).find((g) => g.user_id === uid)?.drinks || 0),
    isOpenNow: () => isClubOpenAt(null),
    isClubOpenAt,
    getLightMode: () => lightMode,
    stop: () => { stopDjAudio(); clearMapClubProps(); }
  };
}
