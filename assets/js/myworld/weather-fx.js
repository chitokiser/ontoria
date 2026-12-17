// ============================================================
// 🌦️ 마이월드 실시간 지역 날씨 & 낮/노을/밤 효과 엔진 (v0.245)
//  - 서버 부하 0 (Supabase/Netlify 미사용 · Open-Meteo 무료 공개 API 브라우저 직접 조회)
//  - 좌표 0.1°(~11km) 단위 30분 localStorage 캐시 · API 장애 시 로컬 시각 기반 낮/밤 폴백
//  - 모바일 36 / PC 72 입자 경량 Canvas · 백그라운드 탭 자동 일시정지 · 1클릭 ON/OFF
// ============================================================

const CACHE_KEY = "onetoria_myworld_weather_v1";
const PREF_KEY = "onetoria_myworld_weather_fx";
const CACHE_TTL_MS = 30 * 60 * 1000; // 30분 캐시

function classifyWmo(code) {
  const c = Number(code);
  if (c === 0) return { kind: "clear", label: "맑음", iconDay: "☀️", iconNight: "🌙" };
  if (c >= 1 && c <= 2) return { kind: "partly", label: "구름 조금", iconDay: "⛅", iconNight: "☁️" };
  if (c === 3) return { kind: "cloudy", label: "흐림", iconDay: "☁️", iconNight: "☁️" };
  if (c === 45 || c === 48) return { kind: "fog", label: "안개", iconDay: "🌫️", iconNight: "🌫️" };
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return { kind: "rain", label: c >= 63 || c >= 81 ? "강한 비" : "비", iconDay: "🌧️", iconNight: "🌧️" };
  if ((c >= 71 && c <= 77) || (c >= 85 && c <= 86)) return { kind: "snow", label: "눈", iconDay: "❄️", iconNight: "❄️" };
  if (c >= 95 && c <= 99) return { kind: "storm", label: "뇌우", iconDay: "⛈️", iconNight: "⛈️" };
  return { kind: "clear", label: "맑음", iconDay: "☀️", iconNight: "🌙" };
}

function computeTimePhase(sunriseIso, sunsetIso, isDayFlag) {
  const now = new Date();
  if (sunriseIso && sunsetIso) {
    const sr = new Date(sunriseIso).getTime();
    const ss = new Date(sunsetIso).getTime();
    const t = now.getTime();
    if (Number.isFinite(sr) && Number.isFinite(ss)) {
      if (Math.abs(t - sr) <= 40 * 60 * 1000) return "dawn";
      if (Math.abs(t - ss) <= 45 * 60 * 1000) return "dusk";
      return (t > sr && t < ss) ? "day" : "night";
    }
  }
  if (isDayFlag === 0) return "night";
  const h = now.getHours() + now.getMinutes() / 60;
  if (h >= 5.5 && h < 7.0) return "dawn";
  if (h >= 7.0 && h < 17.5) return "day";
  if (h >= 17.5 && h < 19.2) return "dusk";
  return "night";
}

export function initWeatherFx({ state, map, showBanner, getStadiums, getStreetlights, getNightclubs, getNightclubLighting, getExtraLights }) {
  const tintEl = document.getElementById("weatherTintOverlay");
  const cv = document.getElementById("weatherCanvas");
  const pill = document.getElementById("hudWeatherPill");
  if (!tintEl || !cv) return { updatePosition: () => {} };

  let enabled = localStorage.getItem(PREF_KEY) !== "off";
  let weather = { kind: "clear", label: "맑음", iconDay: "☀️", iconNight: "🌙", temp: null, phase: computeTimePhase(null, null, null), sunrise: null, sunset: null, isDay: null, city: "", timezone: "" };
  let lastGridKey = "";
  let lastFetchAt = 0;
  let fetching = false;
  let rafId = 0;
  let nightRafId = 0;
  let particles = [];
  let flashAlpha = 0;
  let nextFlashAt = 0;
  let adminPreviewIdx = -1;
  let entryNotified = false;

  // ---------- 🌧️⚡ Web Audio 비 & 천둥번개 사운드 엔진 (v0.255 · 서버 부하 0) ----------
  const WeatherAudio = (() => {
    let ac = null;
    let rainNodes = null; // { src, masterGain, active, storm }
    const isSoundOn = () => enabled && !document.hidden && localStorage.getItem("onetoria_myworld_sound") !== "off";
    function ensureCtx() {
      if (!isSoundOn()) return null;
      try {
        if (!ac) {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          // 🎚️ 바깥 환경음: 던전·해적놀이터 등 실내에서는 사운드 믹서가 자동 음소거 (v0.534)
          try { window.__mwSound?.tagAudioContext?.(ac, "amb"); } catch (_) {}
        }
        if (ac.state === "suspended") ac.resume().catch(() => {});
        return ac;
      } catch (_) { return null; }
    }
    function startRain(isStorm = false) {
      if (!isSoundOn()) { stopRain(); return; }
      const a = ensureCtx();
      if (!a) return;
      const targetVol = isStorm ? 0.14 : 0.095;
      if (rainNodes) {
        try {
          rainNodes.master.gain.setTargetAtTime(targetVol, a.currentTime, 0.35);
          rainNodes.storm = isStorm;
        } catch (_) {}
        return;
      }
      try {
        const sr = a.sampleRate;
        const len = Math.floor(sr * 3.0);
        const buf = a.createBuffer(1, len, sr);
        const d = buf.getChannelData(0);
        // 부드러운 핑크 노이즈 기반 빗소리 생성
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          d[i] = (b0 + b1 + b2 + white * 0.14) * 0.65;
        }
        const src = a.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const bp = a.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1280, a.currentTime);
        bp.Q.value = 0.55;

        const lp = a.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(420, a.currentTime);

        const gHi = a.createGain(); gHi.gain.value = 0.72;
        const gLo = a.createGain(); gLo.gain.value = 0.55;
        const master = a.createGain();
        master.gain.setValueAtTime(0.0001, a.currentTime);
        master.gain.linearRampToValueAtTime(targetVol, a.currentTime + 0.65);

        src.connect(bp); bp.connect(gHi); gHi.connect(master);
        src.connect(lp); lp.connect(gLo); gLo.connect(master);
        master.connect(a.destination);
        src.start();
        rainNodes = { src, master, storm: isStorm };
      } catch (_) {}
    }
    function stopRain() {
      if (!rainNodes) return;
      const cur = rainNodes;
      rainNodes = null;
      try {
        if (ac) {
          const t = ac.currentTime;
          cur.master.gain.cancelScheduledValues(t);
          cur.master.gain.setTargetAtTime(0.0001, t, 0.18);
          setTimeout(() => { try { cur.src.stop(); cur.src.disconnect(); } catch (_) {} }, 550);
        } else {
          cur.src.stop();
        }
      } catch (_) {}
    }
    function playThunder() {
      const a = ensureCtx();
      if (!a) return;
      try {
        const t = a.currentTime + 0.01;
        // 1) 번개 섬광 직후 날카로운 크랙 사운드
        const crackLen = Math.floor(a.sampleRate * 0.28);
        const crackBuf = a.createBuffer(1, crackLen, a.sampleRate);
        const cd = crackBuf.getChannelData(0);
        for (let i = 0; i < crackLen; i++) {
          cd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (crackLen * 0.22));
        }
        const cSrc = a.createBufferSource(); cSrc.buffer = crackBuf;
        const cHp = a.createBiquadFilter(); cHp.type = "highpass"; cHp.frequency.setValueAtTime(820, t);
        const cG = a.createGain();
        cG.gain.setValueAtTime(0.36, t);
        cG.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        cSrc.connect(cHp); cHp.connect(cG); cG.connect(a.destination);
        cSrc.start(t); cSrc.stop(t + 0.28);

        // 2) 묵직하게 울려 퍼지는 천둥 럼블 (2.8초)
        const rumDur = 2.85;
        const rumLen = Math.floor(a.sampleRate * rumDur);
        const rumBuf = a.createBuffer(1, rumLen, a.sampleRate);
        const rd = rumBuf.getChannelData(0);
        for (let i = 0; i < rumLen; i++) {
          const p = i / rumLen;
          const swell = 1 + 0.45 * Math.sin(p * Math.PI * 5) * (1 - p);
          rd[i] = (Math.random() * 2 - 1) * swell;
        }
        const rSrc = a.createBufferSource(); rSrc.buffer = rumBuf;
        const rLp = a.createBiquadFilter();
        rLp.type = "lowpass";
        rLp.frequency.setValueAtTime(195, t + 0.06);
        rLp.frequency.exponentialRampToValueAtTime(52, t + rumDur);
        const rG = a.createGain();
        rG.gain.setValueAtTime(0.001, t + 0.05);
        rG.gain.linearRampToValueAtTime(0.55, t + 0.16);
        rG.gain.setValueAtTime(0.42, t + 0.75);
        rG.gain.exponentialRampToValueAtTime(0.001, t + rumDur);
        rSrc.connect(rLp); rLp.connect(rG); rG.connect(a.destination);
        rSrc.start(t + 0.05); rSrc.stop(t + rumDur + 0.04);

        // 3) 서브 베이스 울림
        const sub = a.createOscillator(), subG = a.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(64, t + 0.06);
        sub.frequency.exponentialRampToValueAtTime(28, t + 1.4);
        subG.gain.setValueAtTime(0.28, t + 0.06);
        subG.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
        sub.connect(subG); subG.connect(a.destination);
        sub.start(t + 0.06); sub.stop(t + 1.5);
      } catch (_) {}
    }
    function sync() {
      if (isSoundOn() && (weather.kind === "rain" || weather.kind === "storm")) {
        startRain(weather.kind === "storm");
      } else {
        stopRain();
      }
    }
    return { sync, stopRain, playThunder };
  })();

  // 브라우저 오디오 자동재생 잠금 해제 (첫 클릭/터치 시 비가 오고 있으면 즉시 빗소리 시작)
  const unlockWeatherAudio = () => WeatherAudio.sync();
  window.addEventListener("pointerdown", unlockWeatherAudio, { passive: true });
  window.addEventListener("keydown", unlockWeatherAudio, { passive: true });
  document.addEventListener("visibilitychange", () => WeatherAudio.sync());
  setInterval(() => {
    if (weather.kind === "rain" || weather.kind === "storm") WeatherAudio.sync();
  }, 1500);

  // ---------- 🌙 밤 모드: 주변 암전 + 유저 반경 100m 시야 + 경기장 4코너 서치라이트 조명 (v0.256) ----------
  function isClubLitAt(cl, clubLit) {
    if (!cl || !clubLit?.open) return false;
    if (typeof clubLit.isClubOpenAt === "function") return Boolean(clubLit.isClubOpenAt(cl.tileKey || cl.tile_key || null, cl.lng));
    return true;
  }

  function drawNightLighting(ctx2d, W, H, clubLit = null) {
    // 1) 전체 야간 어둠 덮기
    ctx2d.save();
    ctx2d.fillStyle = "rgba(2, 6, 23, 0.87)";
    ctx2d.fillRect(0, 0, W, H);

    // 2) 유저 반경 100m + 활성 경기장 전체를 밝게 뚫기 (destination-out)
    ctx2d.globalCompositeOperation = "destination-out";

    let px = W * 0.5, py = H * 0.48, r100 = 110;
    const lat = state?.pos?.lat, lng = state?.pos?.lng;
    const rect = map ? map.getContainer().getBoundingClientRect() : { left: 0, top: 0 };
    if (map && Number.isFinite(lat) && Number.isFinite(lng)) {
      try {
        const pt = map.latLngToContainerPoint([lat, lng]);
        const ptEdge = map.latLngToContainerPoint([lat + 100 / 111320, lng]);
        px = rect.left + pt.x;
        py = rect.top + pt.y;
        r100 = Math.max(26, Math.hypot(ptEdge.x - pt.x, ptEdge.y - pt.y));
      } catch (_) {}
    }

    // 유저 100m 횃불 시야 컷아웃
    const pGrad = ctx2d.createRadialGradient(px, py, r100 * 0.65, px, py, r100 * 1.18);
    pGrad.addColorStop(0, "rgba(0,0,0,1)");
    pGrad.addColorStop(0.55, "rgba(0,0,0,0.82)");
    pGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx2d.fillStyle = pGrad;
    ctx2d.beginPath();
    ctx2d.arc(px, py, r100 * 1.2, 0, Math.PI * 2);
    ctx2d.fill();

    // 경기장 서치라이트 타원 컷아웃 (트랙 + 잔디구장 + 관중석 전체 환하게!)
    const visibleStadiums = [];
    const stadiums = typeof getStadiums === "function" ? (getStadiums() || []) : [];
    if (map && stadiums.length) {
      for (const st of stadiums) {
        if (!st || !st.active || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
        try {
          const cPt = map.latLngToContainerPoint([st.lat, st.lng]);
          const sx = rect.left + cPt.x;
          const sy = rect.top + cPt.y;
          const mPerLng = 111320 * Math.cos((st.lat * Math.PI) / 180);
          const ePt = map.latLngToContainerPoint([st.lat, st.lng + 225 / Math.max(1000, mPerLng)]);
          const nPt = map.latLngToContainerPoint([st.lat + 145 / 111320, st.lng]);
          const rx = Math.max(36, Math.hypot(ePt.x - cPt.x, ePt.y - cPt.y));
          const ry = Math.max(24, Math.hypot(nPt.x - cPt.x, nPt.y - cPt.y));
          if (sx + rx * 1.4 < 0 || sx - rx * 1.4 > W || sy + ry * 1.4 < 0 || sy - ry * 1.4 > H) continue;
          visibleStadiums.push({ sx, sy, rx, ry });

          ctx2d.save();
          ctx2d.translate(sx, sy);
          ctx2d.scale(1, ry / rx);
          const sGrad = ctx2d.createRadialGradient(0, 0, rx * 0.78, 0, 0, rx * 1.22);
          sGrad.addColorStop(0, "rgba(0,0,0,1)");
          sGrad.addColorStop(0.6, "rgba(0,0,0,0.85)");
          sGrad.addColorStop(1, "rgba(0,0,0,0)");
          ctx2d.fillStyle = sGrad;
          ctx2d.beginPath();
          ctx2d.arc(0, 0, rx * 1.24, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.restore();
        } catch (_) {}
      }
    }

    // 🏮 영지 가로등 반경 10m 밝은 시야 컷아웃 (v0.257)
    const visibleLamps = [];
    const lamps = typeof getStreetlights === "function" ? (getStreetlights() || []) : [];
    if (map && lamps.length) {
      for (const sl of lamps) {
        if (!sl || !Number.isFinite(sl.lat) || !Number.isFinite(sl.lng)) continue;
        try {
          const cPt = map.latLngToContainerPoint([sl.lat, sl.lng]);
          const lx = rect.left + cPt.x;
          const ly = rect.top + cPt.y;
          const nPt = map.latLngToContainerPoint([sl.lat + 10 / 111320, sl.lng]);
          const r10 = Math.max(12, Math.hypot(nPt.x - cPt.x, nPt.y - cPt.y));
          if (lx + r10 * 1.4 < 0 || lx - r10 * 1.4 > W || ly + r10 * 1.4 < 0 || ly - r10 * 1.4 > H) continue;
          visibleLamps.push({ lx, ly, r10 });

          const lGrad = ctx2d.createRadialGradient(lx, ly, r10 * 0.62, lx, ly, r10 * 1.2);
          lGrad.addColorStop(0, "rgba(0,0,0,1)");
          lGrad.addColorStop(0.58, "rgba(0,0,0,0.82)");
          lGrad.addColorStop(1, "rgba(0,0,0,0)");
          ctx2d.fillStyle = lGrad;
          ctx2d.beginPath();
          ctx2d.arc(lx, ly, r10 * 1.22, 0, Math.PI * 2);
          ctx2d.fill();
        } catch (_) {}
      }
    }

    // 🪩 콜로세움 나이트클럽 경기장 사이즈(±185m × ±104m) 밝은 시야 컷아웃 (해당 클럽 오픈 시에만 점등 · v0.295)
    const visibleClubs = [];
    const clubs = (typeof getNightclubs === "function" ? (getNightclubs() || []) : []).filter((cl) => isClubLitAt(cl, clubLit));
    if (map && clubs.length) {
      for (const cl of clubs) {
        if (!cl || !Number.isFinite(cl.lat) || !Number.isFinite(cl.lng)) continue;
        try {
          const dLat = 104 / 111320;
          const dLng = 185 / Math.max(1000, 111320 * Math.cos((cl.lat * Math.PI) / 180));
          const nw = map.latLngToContainerPoint([cl.lat + dLat, cl.lng - dLng]);
          const se = map.latLngToContainerPoint([cl.lat - dLat, cl.lng + dLng]);
          const x0 = rect.left + nw.x, y0 = rect.top + nw.y;
          const bw = Math.max(40, se.x - nw.x), bh = Math.max(24, se.y - nw.y);
          const cx = x0 + bw * 0.5, cy = y0 + bh * 0.5;
          const rx = bw * 0.53, ry = bh * 0.54;
          if (cx + rx * 1.4 < 0 || cx - rx * 1.4 > W || cy + ry * 1.4 < 0 || cy - ry * 1.4 > H) continue;
          visibleClubs.push({ x0, y0, bw, bh, cx, cy, rx, ry });

          ctx2d.save();
          ctx2d.translate(cx, cy);
          ctx2d.scale(1, ry / rx);
          const cGrad = ctx2d.createRadialGradient(0, 0, rx * 0.78, 0, 0, rx * 1.22);
          cGrad.addColorStop(0, "rgba(0,0,0,1)");
          cGrad.addColorStop(0.62, "rgba(0,0,0,0.86)");
          cGrad.addColorStop(1, "rgba(0,0,0,0)");
          ctx2d.fillStyle = cGrad;
          ctx2d.beginPath();
          ctx2d.arc(0, 0, rx * 1.24, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.restore();
        } catch (_) {}
      }
    }

    // 🔥 추가 광원 (보물섬 해변 횃불 등 · v0.511): 반경(m) 만큼 어둠을 뚫고 따뜻한 불빛 헤일로
    const visibleExtra = [];
    const extras = typeof getExtraLights === "function" ? (getExtraLights() || []) : [];
    if (map && extras.length) {
      const tNow = performance.now() * 0.001;
      for (const lt of extras) {
        if (!lt || !Number.isFinite(lt.lat) || !Number.isFinite(lt.lng)) continue;
        try {
          const cPt = map.latLngToContainerPoint([lt.lat, lt.lng]);
          const lx = rect.left + cPt.x, ly = rect.top + cPt.y;
          const nPt = map.latLngToContainerPoint([lt.lat + (lt.radiusM || 40) / 111320, lt.lng]);
          const rr = Math.max(10, Math.hypot(nPt.x - cPt.x, nPt.y - cPt.y));
          if (lx + rr * 1.3 < 0 || lx - rr * 1.3 > W || ly + rr * 1.3 < 0 || ly - rr * 1.3 > H) continue;
          const flick = lt.flicker ? 0.94 + 0.04 * Math.sin(tNow * 7 + lx * 0.03) + 0.02 * Math.sin(tNow * 17 + ly) : 1;
          const k = Math.max(0, Math.min(1, (lt.strength ?? 1) * flick));
          visibleExtra.push({ lx, ly, rr, k, rgb: lt.rgb || [255, 180, 90] });
          // 부드러운 감쇠(가장자리 경계선 없이 서서히 어둠으로)
          const eGrad = ctx2d.createRadialGradient(lx, ly, 0, lx, ly, rr * 1.25);
          eGrad.addColorStop(0, `rgba(0,0,0,${k})`);
          eGrad.addColorStop(0.22, `rgba(0,0,0,${k * 0.93})`);
          eGrad.addColorStop(0.45, `rgba(0,0,0,${k * 0.68})`);
          eGrad.addColorStop(0.68, `rgba(0,0,0,${k * 0.36})`);
          eGrad.addColorStop(0.86, `rgba(0,0,0,${k * 0.12})`);
          eGrad.addColorStop(1, "rgba(0,0,0,0)");
          ctx2d.fillStyle = eGrad;
          ctx2d.beginPath();
          ctx2d.arc(lx, ly, rr * 1.25, 0, Math.PI * 2);
          ctx2d.fill();
        } catch (_) {}
      }
    }

    // 3) 은은한 조명 글로우 + 가로등 불빛 + 경기장 4코너 서치라이트 (source-over)
    ctx2d.globalCompositeOperation = "source-over";
    for (const ex of visibleExtra) {
      const [r0, g0, b0] = ex.rgb;
      const xg = ctx2d.createRadialGradient(ex.lx, ex.ly, 0, ex.lx, ex.ly, ex.rr * 1.1);
      xg.addColorStop(0, `rgba(${r0},${g0},${b0},${0.20 * ex.k})`);
      xg.addColorStop(0.3, `rgba(${r0},${g0},${b0},${0.12 * ex.k})`);
      xg.addColorStop(0.65, `rgba(${r0},${g0},${b0},${0.045 * ex.k})`);
      xg.addColorStop(1, `rgba(${r0},${g0},${b0},0)`);
      ctx2d.fillStyle = xg;
      ctx2d.beginPath();
      ctx2d.arc(ex.lx, ex.ly, ex.rr * 1.1, 0, Math.PI * 2);
      ctx2d.fill();
    }
    // 가로등 따뜻한 황금 불빛 헤일로
    for (const lp of visibleLamps) {
      const gHalo = ctx2d.createRadialGradient(lp.lx, lp.ly, 1, lp.lx, lp.ly, lp.r10 * 0.95);
      gHalo.addColorStop(0, "rgba(255, 251, 235, 0.42)");
      gHalo.addColorStop(0.35, "rgba(254, 240, 138, 0.16)");
      gHalo.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx2d.fillStyle = gHalo;
      ctx2d.beginPath();
      ctx2d.arc(lp.lx, lp.ly, lp.r10 * 0.95, 0, Math.PI * 2);
      ctx2d.fill();
    }
    // 유저 횃불 온기 글로우
    const warmG = ctx2d.createRadialGradient(px, py, 0, px, py, r100 * 0.85);
    warmG.addColorStop(0, "rgba(255, 244, 200, 0.08)");
    warmG.addColorStop(1, "rgba(255, 244, 200, 0)");
    ctx2d.fillStyle = warmG;
    ctx2d.beginPath();
    ctx2d.arc(px, py, r100 * 0.85, 0, Math.PI * 2);
    ctx2d.fill();

    // 경기장 4코너 서치라이트 타워 광원 + 대각선 투광 빔
    for (const s of visibleStadiums) {
      const corners = [
        [s.sx - s.rx * 0.86, s.sy - s.ry * 0.80],
        [s.sx + s.rx * 0.86, s.sy - s.ry * 0.80],
        [s.sx - s.rx * 0.86, s.sy + s.ry * 0.80],
        [s.sx + s.rx * 0.86, s.sy + s.ry * 0.80]
      ];
      for (const [lx, ly] of corners) {
        // 대각선 서치라이트 콘 빔 (경기장 중앙 방향)
        const ang = Math.atan2(s.sy - ly, s.sx - lx);
        const beamLen = Math.hypot(s.sx - lx, s.sy - ly) * 1.05;
        const spread = 0.24;
        const bGrad = ctx2d.createLinearGradient(lx, ly, s.sx, s.sy);
        bGrad.addColorStop(0, "rgba(254, 249, 195, 0.24)");
        bGrad.addColorStop(0.55, "rgba(254, 249, 195, 0.09)");
        bGrad.addColorStop(1, "rgba(254, 249, 195, 0)");
        ctx2d.fillStyle = bGrad;
        ctx2d.beginPath();
        ctx2d.moveTo(lx, ly);
        ctx2d.lineTo(lx + Math.cos(ang - spread) * beamLen, ly + Math.sin(ang - spread) * beamLen);
        ctx2d.lineTo(lx + Math.cos(ang + spread) * beamLen, ly + Math.sin(ang + spread) * beamLen);
        ctx2d.closePath();
        ctx2d.fill();

        // 서치라이트 타워 헤드 발광점
        const bulbR = Math.max(8, Math.min(20, s.rx * 0.09));
        const flG = ctx2d.createRadialGradient(lx, ly, 1, lx, ly, bulbR);
        flG.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        flG.addColorStop(0.35, "rgba(254, 249, 195, 0.55)");
        flG.addColorStop(1, "rgba(254, 249, 195, 0)");
        ctx2d.fillStyle = flG;
        ctx2d.beginPath();
        ctx2d.arc(lx, ly, bulbR, 0, Math.PI * 2);
        ctx2d.fill();
      }
    }
    ctx2d.restore();
  }

  // ---------- 🌫️ 안개 효과: 유저 반경 100m 완전 클리어 + 외곽 짙고 흐르는 입체 안개 (v0.290) ----------
  const fogCanvas = document.createElement("canvas");
  const fogCtx = fogCanvas.getContext("2d");
  const fogPuffs = Array.from({ length: 14 }, (_, i) => ({
    ux: (i * 0.37) % 1,
    uy: (i * 0.61 + 0.13) % 1,
    rScale: 0.22 + (i % 5) * 0.065,
    vx: (i % 2 === 0 ? 1 : -1) * (0.0045 + (i % 4) * 0.0022),
    vy: ((i % 3) - 1) * 0.0018,
    alpha: 0.22 + (i % 4) * 0.06
  }));

  function drawFogOverlay(ctx2d, W, H, isNight = false) {
    if (!fogCtx) return;
    if (fogCanvas.width !== W || fogCanvas.height !== H) {
      fogCanvas.width = W;
      fogCanvas.height = H;
    }
    fogCtx.clearRect(0, 0, W, H);

    // 유저 화면 좌표 및 정확히 반경 100m 픽셀 계산
    let px = W * 0.5, py = H * 0.48, r100 = 110;
    const lat = state?.pos?.lat, lng = state?.pos?.lng;
    const rect = map ? map.getContainer().getBoundingClientRect() : { left: 0, top: 0 };
    if (map && Number.isFinite(lat) && Number.isFinite(lng)) {
      try {
        const pt = map.latLngToContainerPoint([lat, lng]);
        const ptEdge = map.latLngToContainerPoint([lat + 100 / 111320, lng]);
        px = rect.left + pt.x;
        py = rect.top + pt.y;
        r100 = Math.max(26, Math.hypot(ptEdge.x - pt.x, ptEdge.y - pt.y));
      } catch (_) {}
    }

    const maxR = Math.hypot(Math.max(px, W - px), Math.max(py, H - py));
    // 1) 100m 바깥쪽 짙은 안개 베이스 (멀어질수록 더 짙어져 시야 대비 극대화)
    const baseGrad = fogCtx.createRadialGradient(px, py, r100 * 0.82, px, py, Math.max(r100 * 2.6, maxR * 0.92));
    if (isNight) {
      baseGrad.addColorStop(0, "rgba(148, 163, 184, 0.22)");
      baseGrad.addColorStop(0.32, "rgba(148, 163, 184, 0.54)");
      baseGrad.addColorStop(1, "rgba(100, 116, 139, 0.72)");
    } else {
      baseGrad.addColorStop(0, "rgba(226, 232, 240, 0.34)");
      baseGrad.addColorStop(0.28, "rgba(226, 232, 240, 0.76)");
      baseGrad.addColorStop(1, "rgba(203, 213, 225, 0.90)");
    }
    fogCtx.fillStyle = baseGrad;
    fogCtx.fillRect(0, 0, W, H);

    // 2) 천천히 흐르는 입체 안개 구름 덩어리
    const t = performance.now() / 1000;
    const minDim = Math.max(W, H);
    const puffRgb = isNight ? "186, 204, 224" : "248, 250, 252";
    for (let i = 0; i < fogPuffs.length; i++) {
      const pf = fogPuffs[i];
      const fx = (((pf.ux + t * pf.vx) % 1.4) + 1.4) % 1.4 - 0.2;
      const fy = (((pf.uy + t * pf.vy) % 1.4) + 1.4) % 1.4 - 0.2;
      const cx = fx * W;
      const cy = fy * H;
      const rr = minDim * pf.rScale;
      const g = fogCtx.createRadialGradient(cx, cy, rr * 0.08, cx, cy, rr);
      const a = isNight ? pf.alpha * 0.55 : pf.alpha;
      g.addColorStop(0, `rgba(${puffRgb}, ${a.toFixed(3)})`);
      g.addColorStop(0.55, `rgba(${puffRgb}, ${(a * 0.45).toFixed(3)})`);
      g.addColorStop(1, `rgba(${puffRgb}, 0)`);
      fogCtx.fillStyle = g;
      fogCtx.beginPath();
      fogCtx.arc(cx, cy, rr, 0, Math.PI * 2);
      fogCtx.fill();
    }

    // 3) 유저 반경 100m 완전 클리어 컷아웃 (destination-out) — 안쪽은 100% 깨끗하게!
    fogCtx.save();
    fogCtx.globalCompositeOperation = "destination-out";
    const clearGrad = fogCtx.createRadialGradient(px, py, r100 * 0.78, px, py, r100 * 1.42);
    clearGrad.addColorStop(0, "rgba(0,0,0,1)");
    clearGrad.addColorStop(0.36, "rgba(0,0,0,0.94)");
    clearGrad.addColorStop(0.70, "rgba(0,0,0,0.42)");
    clearGrad.addColorStop(1, "rgba(0,0,0,0)");
    fogCtx.fillStyle = clearGrad;
    fogCtx.beginPath();
    fogCtx.arc(px, py, r100 * 1.44, 0, Math.PI * 2);
    fogCtx.fill();
    fogCtx.restore();

    ctx2d.drawImage(fogCanvas, 0, 0);
  }

  function formatLocalClock(tz) {
    try {
      return new Intl.DateTimeFormat("ko-KR", {
        timeZone: tz || undefined,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(new Date());
    } catch (_) {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }
  }

  const isMobile = () => window.innerWidth <= 640;

  function resizeCanvas() {
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  function buildParticles(kind) {
    particles = [];
    if (!enabled) return;
    const base = isMobile() ? 36 : 72;
    if (kind === "rain" || kind === "storm") {
      const cnt = kind === "storm" ? Math.round(base * 1.25) : base;
      for (let i = 0; i < cnt; i++) {
        particles.push({
          x: Math.random() * cv.width,
          y: Math.random() * cv.height,
          len: 10 + Math.random() * 12,
          vx: -2.2 - Math.random() * 1.4,
          vy: 11 + Math.random() * 6,
          a: 0.28 + Math.random() * 0.35
        });
      }
    } else if (kind === "snow") {
      const cnt = Math.round(base * 0.9);
      for (let i = 0; i < cnt; i++) {
        particles.push({
          x: Math.random() * cv.width,
          y: Math.random() * cv.height,
          r: 1.6 + Math.random() * 2.8,
          vy: 0.75 + Math.random() * 1.35,
          sway: Math.random() * Math.PI * 2,
          swaySpd: 0.015 + Math.random() * 0.02,
          a: 0.45 + Math.random() * 0.45
        });
      }
    }
  }

  function applyVisuals() {
    if (!enabled) {
      tintEl.className = "weather-tint";
      tintEl.style.background = "";
      cv.style.display = "none";
      cancelAnimationFrame(rafId);
      rafId = 0;
      WeatherAudio.stopRain();
      updatePill();
      return;
    }

    const phase = adminPreviewIdx >= 0 ? weather.phase : computeTimePhase(weather.sunrise, weather.sunset, weather.isDay);
    weather.phase = phase;
    tintEl.className = `weather-tint wt-${phase} wk-${weather.kind}`;
    // 밤·안개는 Canvas에서 유저 100m 컷아웃을 직접 렌더하므로 CSS 전체 덮개는 투명화
    tintEl.style.background = (phase === "night" || weather.kind === "fog") ? "transparent" : "";
    updatePill();

    // 비 / 뇌우 사운드 동기화
    WeatherAudio.sync();

    const clubLit = typeof getNightclubLighting === "function" ? getNightclubLighting() : { open: false, mode: "all" };
    const hasClubs = typeof getNightclubs === "function" && (getNightclubs() || []).length > 0;
    const needsCanvas = phase === "night" || weather.kind === "fog" || weather.kind === "rain" || weather.kind === "snow" || weather.kind === "storm" || (hasClubs && clubLit?.open);
    cv.style.display = needsCanvas ? "block" : "none";
    if (needsCanvas) {
      buildParticles(weather.kind);
      if (weather.kind === "storm") nextFlashAt = performance.now() + 900;
      if (!rafId) loop();
    } else {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // 🪩 콜로세움 나이트클럽 게임 화면(지도) 직접 조명 + 음악 반응 DJ 박스 LED + PvP 칼라 스포트라이트 렌더러 (v0.295 클럽별 오픈 필터링)
  function drawMapNightclubShow(ctx2d, W, H, lightMode = "all", beatIn = 0, freqIn = null, pvpSpot = null, clubLit = null) {
    const clubs = (typeof getNightclubs === "function" ? (getNightclubs() || []) : []).filter((cl) => isClubLitAt(cl, clubLit));
    if (!map || !clubs.length) return;
    const rect = map.getContainer().getBoundingClientRect();
    const nt = performance.now() / 1000;
    const beat = beatIn > 0.04 ? beatIn : Math.pow(Math.abs(Math.sin(nt * Math.PI * 2.13)), 3);
    const pvpActive = Boolean(pvpSpot && pvpSpot.until > Date.now() && Number.isFinite(pvpSpot.lat) && Number.isFinite(pvpSpot.lng));
    let pvpX = 0, pvpY = 0;
    if (pvpActive) {
      const midLat = Number.isFinite(pvpSpot.atkLat) ? (pvpSpot.lat + pvpSpot.atkLat) * 0.5 : pvpSpot.lat;
      const midLng = Number.isFinite(pvpSpot.atkLng) ? (pvpSpot.lng + pvpSpot.atkLng) * 0.5 : pvpSpot.lng;
      const pp = map.latLngToContainerPoint([midLat, midLng]);
      pvpX = rect.left + pp.x;
      pvpY = rect.top + pp.y;
    }
    ctx2d.save();
    ctx2d.globalCompositeOperation = "lighter";
    for (const cl of clubs) {
      if (!cl || !Number.isFinite(cl.lat) || !Number.isFinite(cl.lng)) continue;
      try {
        const dLat = 104 / 111320;
        const dLng = 185 / Math.max(1000, 111320 * Math.cos((cl.lat * Math.PI) / 180));
        const nw = map.latLngToContainerPoint([cl.lat + dLat, cl.lng - dLng]);
        const se = map.latLngToContainerPoint([cl.lat - dLat, cl.lng + dLng]);
        const x0 = rect.left + nw.x, y0 = rect.top + nw.y;
        const bw = Math.max(40, se.x - nw.x), bh = Math.max(24, se.y - nw.y);
        if (x0 + bw < 0 || x0 > W || y0 + bh < 0 || y0 > H) continue;
        const fx = x0 + bw * 0.50, fy = y0 + bh * 0.57;

        // 0) 🎛️ DJ 박스 대형 LED 스크린 & 트러스 램프 (음악 주파수·비트 실시간 반응! v0.272)
        const ledCols = ["#22d3ee", "#e879f9", "#f43f5e", "#fde047", "#a3e635"];
        for (let i = 0; i < 14; i++) {
          const lvl = freqIn && freqIn.length
            ? (freqIn[i % freqIn.length] / 255)
            : (0.2 + 0.8 * Math.abs(Math.sin(nt * (5.5 + (i % 4)) + i * 0.7)) * (0.45 + beat * 0.55));
          const barH = Math.max(3, bh * 0.14 * lvl);
          const barW = Math.max(2, bw * 0.008);
          const bx = x0 + bw * (0.555 + i * 0.0095);
          const by = y0 + bh * (0.315 + i * 0.0055);
          ctx2d.fillStyle = ledCols[i % ledCols.length];
          ctx2d.globalAlpha = 0.78;
          ctx2d.fillRect(bx, by - barH, barW, barH);
        }
        // DJ 박스 상단 트러스 LED 6발 스트로브
        for (let tIdx = 0; tIdx < 6; tIdx++) {
          const tx = x0 + bw * (0.55 + tIdx * 0.026);
          const ty = y0 + bh * (0.22 + tIdx * 0.014);
          const tr = Math.max(4, bw * (0.018 + beat * 0.012));
          const tg = ctx2d.createRadialGradient(tx, ty, 0.5, tx, ty, tr);
          tg.addColorStop(0, "#ffffff");
          tg.addColorStop(0.45, ledCols[tIdx % ledCols.length]);
          tg.addColorStop(1, "rgba(0,0,0,0)");
          ctx2d.globalAlpha = 0.65 + beat * 0.35;
          ctx2d.fillStyle = tg;
          ctx2d.beginPath(); ctx2d.arc(tx, ty, tr, 0, Math.PI * 2); ctx2d.fill();
        }
        ctx2d.globalAlpha = 1;

        // 1) 사이킥 (중앙 다이아몬드 플로어 + 좌측 BAR 네온)
        if (lightMode === "all" || lightMode === "psychic") {
          const psyR = bw * (0.21 + beat * 0.06);
          const psyG = ctx2d.createRadialGradient(fx, fy, 2, fx, fy, psyR);
          psyG.addColorStop(0, `rgba(232, 121, 249, ${0.28 + beat * 0.22})`);
          psyG.addColorStop(0.55, `rgba(34, 211, 238, ${0.15 + beat * 0.12})`);
          psyG.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx2d.fillStyle = psyG;
          ctx2d.beginPath(); ctx2d.arc(fx, fy, psyR, 0, Math.PI * 2); ctx2d.fill();
        }
        // 2) 레이저 (우상단 DJ 트러스 6줄 네온 빔 — PvP 중엔 교전 주변으로 은은하게 집중, 캐릭터 가림 방지!)
        if (lightMode === "all" || lightMode === "laser" || pvpActive) {
          const cols = ["#22d3ee", "#f43f5e", "#a3e635", "#e879f9", "#38bdf8", "#fde047"];
          for (let b = 0; b < 6; b++) {
            const sx = x0 + bw * (0.55 + b * 0.028);
            const sy = y0 + bh * (0.24 + b * 0.015);
            const tx = pvpActive
              ? pvpX + Math.sin(nt * 6.5 + b * 1.1) * bw * 0.045
              : fx + Math.sin(nt * (2.1 + b * 0.25) + b) * bw * 0.22;
            const ty = pvpActive
              ? pvpY + Math.cos(nt * 5.8 + b * 1.3) * bh * 0.04
              : fy + Math.cos(nt * (1.7 + b * 0.2) + b) * bh * 0.18;
            ctx2d.strokeStyle = cols[b];
            ctx2d.globalAlpha = pvpActive ? (0.18 + beat * 0.14) : (0.30 + beat * 0.42);
            ctx2d.lineWidth = Math.max(1.4, bw * (pvpActive ? 0.0045 : 0.007));
            ctx2d.beginPath(); ctx2d.moveTo(sx, sy); ctx2d.lineTo(tx, ty); ctx2d.stroke();
          }
          ctx2d.globalAlpha = 1;
        }
        // 3) 쥬피터 (콜로세움 외벽 6개 조명탑 — PvP 중엔 캐릭터가 또렷이 보이도록 투광 농도 최적화!)
        if (lightMode === "all" || lightMode === "jupiter" || pvpActive) {
          const jupiters = [[0.46, 0.16], [0.58, 0.14], [0.76, 0.24], [0.18, 0.37], [0.43, 0.74], [0.57, 0.74]];
          const pvpSpotRgb = ["244,63,94", "34,211,238", "232,121,249", "250,204,21", "163,230,53", "56,189,248"];
          jupiters.forEach(([ux, uy], ji) => {
            const jx = x0 + bw * ux, jy = y0 + bh * uy;
            const tx = pvpActive
              ? pvpX + Math.sin(nt * 4.5 + ji * 1.2) * bw * 0.032
              : fx + Math.sin(nt * 1.3 + ji * 1.1) * bw * 0.12;
            const ty = pvpActive
              ? pvpY + Math.cos(nt * 4.2 + ji * 1.4) * bh * 0.028
              : fy + Math.cos(nt * 1.1 + ji * 1.4) * bh * 0.10;
            const ang = Math.atan2(ty - jy, tx - jx);
            const dist = Math.hypot(tx - jx, ty - jy);
            const sp = pvpActive ? 0.085 : 0.14;
            const rgb = pvpActive ? pvpSpotRgb[ji % pvpSpotRgb.length] : "254,240,138";
            const jg = ctx2d.createLinearGradient(jx, jy, tx, ty);
            jg.addColorStop(0, `rgba(${rgb}, ${pvpActive ? (0.18 + beat * 0.08) : (0.30 + beat * 0.22)})`);
            jg.addColorStop(0.55, `rgba(${rgb}, ${pvpActive ? 0.065 : 0.08})`);
            jg.addColorStop(0.88, `rgba(${rgb}, ${pvpActive ? 0.02 : 0.015})`);
            jg.addColorStop(1, `rgba(${rgb}, 0)`);
            ctx2d.fillStyle = jg;
            ctx2d.beginPath();
            ctx2d.moveTo(jx, jy);
            ctx2d.lineTo(jx + Math.cos(ang - sp) * dist, jy + Math.sin(ang - sp) * dist);
            ctx2d.lineTo(jx + Math.cos(ang + sp) * dist, jy + Math.sin(ang + sp) * dist);
            ctx2d.closePath();
            ctx2d.fill();
            const br = Math.max(4, bw * 0.024);
            const bg = ctx2d.createRadialGradient(jx, jy, 0.5, jx, jy, br);
            bg.addColorStop(0, "rgba(255,255,255,0.78)");
            bg.addColorStop(1, `rgba(${rgb},0)`);
            ctx2d.fillStyle = bg;
            ctx2d.beginPath(); ctx2d.arc(jx, jy, br, 0, Math.PI * 2); ctx2d.fill();
          });
          // PvP 교전 중심 바닥은 완전 투명하게 비우고 외곽에만 칼라 네온 스포트라이트 링 표시! (v0.282)
          if (pvpActive) {
            const sr = Math.max(28, bw * (0.092 + beat * 0.018));
            const sg = ctx2d.createRadialGradient(pvpX, pvpY, sr * 0.55, pvpX, pvpY, sr * 1.15);
            sg.addColorStop(0, "rgba(0,0,0,0)");
            sg.addColorStop(0.55, `rgba(232,121,249,${0.18 + beat * 0.08})`);
            sg.addColorStop(0.82, `rgba(34,211,238,${0.14 + beat * 0.06})`);
            sg.addColorStop(1, "rgba(0,0,0,0)");
            ctx2d.fillStyle = sg;
            ctx2d.beginPath(); ctx2d.arc(pvpX, pvpY, sr * 1.15, 0, Math.PI * 2); ctx2d.fill();
            ctx2d.strokeStyle = `rgba(232,121,249,${0.48 + beat * 0.22})`;
            ctx2d.lineWidth = 2;
            ctx2d.beginPath(); ctx2d.arc(pvpX, pvpY, sr * 0.85, 0, Math.PI * 2); ctx2d.stroke();
          }
        }
      } catch (_) {}
    }
    ctx2d.restore();
  }

  function updatePill() {
    if (!pill) return;
    const cityTxt = weather.city ? `📍 ${weather.city} · ` : "";
    const clockTxt = formatLocalClock(weather.timezone);
    if (!enabled) {
      pill.textContent = `${cityTxt}${clockTxt} · 🌦️ OFF`;
      pill.title = "클릭하여 실시간 지역 날씨·밤낮 효과 켜기";
      pill.classList.add("off");
      return;
    }
    pill.classList.remove("off");
    const icon = weather.phase === "night"
      ? weather.iconNight
      : weather.phase === "dusk" && weather.kind === "clear"
        ? "🌇"
        : weather.phase === "dawn" && weather.kind === "clear"
          ? "🌅"
          : weather.iconDay;
    const tempTxt = Number.isFinite(weather.temp) ? ` ${Math.round(weather.temp)}°C` : "";
    pill.textContent = `${cityTxt}${clockTxt} · ${icon}${tempTxt} ${weather.label}`;
    pill.title = state?.isAdmin
      ? "클릭: 날씨 효과 ON/OFF · Shift+클릭: [관리자] 날씨/밤낮 미리보기 전환"
      : "현재 접속 지역 도시 · 현지 시각 · 실시간 날씨 (클릭: 효과 ON/OFF)";
  }

  const c = cv.getContext("2d");
  function loop() {
    const isNight = weather.phase === "night";
    const isFog = weather.kind === "fog";
    const hasParticles = weather.kind === "rain" || weather.kind === "snow" || weather.kind === "storm";
    const clubLit = typeof getNightclubLighting === "function" ? getNightclubLighting() : { open: false, mode: "all" };
    const clubOpen = Boolean(clubLit?.open);
    const hasClubs = typeof getNightclubs === "function" && (getNightclubs() || []).length > 0;
    const showClubShow = hasClubs && clubOpen;
    if (!enabled || (!isNight && !isFog && !hasParticles && !showClubShow)) {
      rafId = 0;
      return;
    }
    if (document.hidden) {
      rafId = requestAnimationFrame(loop);
      return;
    }
    const W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);

    // 1) 밤 모드: 주변 암전 + 유저 100m 밝은 시야 + 경기장 4코너 서치라이트 + 가로등 (클럽은 오픈된 해당 클럽만 점등)
    if (isNight) {
      drawNightLighting(c, W, H, clubLit);
    }
    // 1.2) 안개 모드: 유저 반경 100m 완전 클리어 + 100m 바깥 짙고 흐르는 입체 안개
    if (isFog) {
      drawFogOverlay(c, W, H, isNight);
    }
    // 1.5) 콜로세움 나이트클럽 게임 화면(지도) 레이저·사이킥·쥬피터 + DJ LED 쇼
    if (showClubShow) {
      drawMapNightclubShow(c, W, H, clubLit?.mode || "all", clubLit?.beat || 0, clubLit?.freq || null, clubLit?.pvpSpot || null, clubLit);
    }

    if (weather.kind === "rain" || weather.kind === "storm") {
      c.lineCap = "round";
      c.lineWidth = 1.25;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > H + 15 || p.x < -15) {
          p.x = Math.random() * (W + 80);
          p.y = -15 - Math.random() * 40;
        }
        c.strokeStyle = `rgba(186, 230, 253, ${p.a})`;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x + p.vx * 1.15, p.y + p.len);
        c.stroke();
      }
      if (weather.kind === "storm") {
        const now = performance.now();
        if (now > nextFlashAt) {
          flashAlpha = 0.62;
          nextFlashAt = now + 7000 + Math.random() * 8000;
          WeatherAudio.playThunder();
        }
        if (flashAlpha > 0.01) {
          c.fillStyle = `rgba(224, 242, 254, ${flashAlpha})`;
          c.fillRect(0, 0, W, H);
          flashAlpha *= 0.86;
        }
      }
    } else if (weather.kind === "snow") {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.sway += p.swaySpd;
        p.x += Math.sin(p.sway) * 0.75;
        p.y += p.vy;
        if (p.y > H + 10) {
          p.x = Math.random() * W;
          p.y = -10;
        }
        c.fillStyle = `rgba(248, 250, 252, ${p.a})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
    }
    rafId = requestAnimationFrame(loop);
  }

  async function fetchWeatherAt(lat, lng, force = false) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || fetching) return;
    const gLat = Math.round(lat * 10) / 10;
    const gLng = Math.round(lng * 10) / 10;
    const gridKey = `${gLat.toFixed(1)},${gLng.toFixed(1)}`;
    const now = Date.now();
    if (!force && gridKey === lastGridKey && now - lastFetchAt < CACHE_TTL_MS) return;

    // 1) localStorage 30분 캐시 확인
    if (!force) {
      try {
        const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
        if (raw && raw.gridKey === gridKey && now - raw.at < CACHE_TTL_MS && raw.weather?.city) {
          lastGridKey = gridKey;
          lastFetchAt = raw.at;
          weather = { ...raw.weather, phase: computeTimePhase(raw.weather.sunrise, raw.weather.sunset, raw.weather.isDay) };
          applyVisuals();
          announceEntryOnce();
          return;
        }
      } catch (_) {}
    }

    fetching = true;
    try {
      const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${gLat}&longitude=${gLng}&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&timezone=auto&forecast_days=1`;
      const gUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${gLat}&longitude=${gLng}&localityLanguage=ko`;
      const [wRes, gRes] = await Promise.all([
        fetch(wUrl).catch(() => null),
        fetch(gUrl).catch(() => null)
      ]);
      const json = wRes && wRes.ok ? await wRes.json().catch(() => ({})) : {};
      const geo = gRes && gRes.ok ? await gRes.json().catch(() => ({})) : {};
      const cur = json?.current || {};
      const daily = json?.daily || {};
      const meta = classifyWmo(cur.weather_code);
      const sunrise = Array.isArray(daily.sunrise) ? daily.sunrise[0] : null;
      const sunset = Array.isArray(daily.sunset) ? daily.sunset[0] : null;
      const isDay = cur.is_day;
      const city = String(geo.city || geo.locality || geo.principalSubdivision || "").trim();
      const timezone = String(json?.timezone || "").trim();
      weather = {
        ...meta,
        temp: Number.isFinite(Number(cur.temperature_2m)) ? Number(cur.temperature_2m) : null,
        sunrise,
        sunset,
        isDay,
        city,
        timezone,
        phase: computeTimePhase(sunrise, sunset, isDay)
      };
      lastGridKey = gridKey;
      lastFetchAt = now;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ gridKey, at: now, weather }));
      } catch (_) {}
      applyVisuals();
      announceEntryOnce();
    } catch (_) {
      // API 장애 시에도 로컬 시각 기반 낮/노을/밤은 정상 작동
      weather.phase = computeTimePhase(null, null, null);
      applyVisuals();
    } finally {
      fetching = false;
    }
  }

  function announceEntryOnce() {
    if (entryNotified || !state?.player?.created) return;
    entryNotified = true;
    const icon = weather.phase === "night" ? weather.iconNight : weather.iconDay;
    const cityPart = weather.city ? `📍 ${weather.city} · ` : "";
    const clockPart = formatLocalClock(weather.timezone);
    const tempPart = Number.isFinite(weather.temp) ? ` ${Math.round(weather.temp)}°C` : "";
    showBanner?.(`🌍 ${cityPart}현지 시각 ${clockPart} · ${icon}${tempPart} ${weather.label}`, 4800, "ok");
  }

  // 클릭: ON/OFF 토글 · 관리자 Shift+클릭: 맑음/노을/밤/비/눈/뇌우 미리보기
  if (pill) {
    pill.onclick = (e) => {
      e.stopPropagation();
      if (e.shiftKey && state?.isAdmin) {
        const presets = [
          { kind: "clear", label: "맑음(낮)", iconDay: "☀️", iconNight: "🌙", phase: "day", temp: 24 },
          { kind: "clear", label: "노을", iconDay: "🌇", iconNight: "🌇", phase: "dusk", temp: 21 },
          { kind: "clear", label: "밤하늘", iconDay: "🌙", iconNight: "🌙", phase: "night", temp: 16 },
          { kind: "rain", label: "비", iconDay: "🌧️", iconNight: "🌧️", phase: "day", temp: 18 },
          { kind: "fog", label: "안개", iconDay: "🌫️", iconNight: "🌫️", phase: "dawn", temp: 12 },
          { kind: "snow", label: "눈", iconDay: "❄️", iconNight: "❄️", phase: "night", temp: -2 },
          { kind: "storm", label: "뇌우", iconDay: "⛈️", iconNight: "⛈️", phase: "night", temp: 17 }
        ];
        enabled = true;
        adminPreviewIdx = (adminPreviewIdx + 1) % (presets.length + 1);
        if (adminPreviewIdx === presets.length) {
          adminPreviewIdx = -1;
          showBanner?.("🌦️ 실제 지역 날씨로 복귀했습니다.", 2500, "ok");
          fetchWeatherAt(state?.pos?.lat, state?.pos?.lng, true);
        } else {
          weather = { ...weather, ...presets[adminPreviewIdx] };
          showBanner?.(`🌦️ [관리자 날씨 미리보기] ${weather.label}`, 2500, "ok");
          applyVisuals();
        }
        return;
      }
      enabled = !enabled;
      localStorage.setItem(PREF_KEY, enabled ? "on" : "off");
      applyVisuals();
      showBanner?.(enabled ? `🌦️ 실시간 지역 날씨·밤낮 효과 켜짐 (${weather.label})` : "🌦️ 날씨 효과가 꺼졌습니다.", 2500, "ok");
    };
  }

  // 15초마다 현지 시각(HH:MM) 갱신 · 5분마다 날씨/밤낮 갱신
  setInterval(() => {
    if (!document.hidden) updatePill();
  }, 15000);
  setInterval(() => {
    if (!enabled || document.hidden || adminPreviewIdx >= 0) return;
    const lat = state?.pos?.lat, lng = state?.pos?.lng;
    if (Number.isFinite(lat) && Number.isFinite(lng)) fetchWeatherAt(lat, lng, false);
    else applyVisuals();
  }, 5 * 60 * 1000);

  const ADMIN_PRESETS = {
    day:   { kind: "clear", label: "맑음(낮)", iconDay: "☀️", iconNight: "🌙", phase: "day",   temp: 24 },
    dawn:  { kind: "clear", label: "새벽",     iconDay: "🌅", iconNight: "🌅", phase: "dawn",  temp: 18 },
    dusk:  { kind: "clear", label: "노을",     iconDay: "🌇", iconNight: "🌇", phase: "dusk",  temp: 21 },
    night: { kind: "clear", label: "밤하늘",   iconDay: "🌙", iconNight: "🌙", phase: "night", temp: 15 },
    rain:  { kind: "rain",  label: "비",       iconDay: "🌧️", iconNight: "🌧️", phase: "day",   temp: 18 },
    snow:  { kind: "snow",  label: "눈",       iconDay: "❄️", iconNight: "❄️", phase: "night", temp: -2 },
    fog:   { kind: "fog",   label: "안개",     iconDay: "🌫️", iconNight: "🌫️", phase: "dawn",  temp: 12 },
    storm: { kind: "storm", label: "뇌우",     iconDay: "⛈️", iconNight: "⛈️", phase: "night", temp: 17 }
  };

  function setAdminPreset(key) {
    if (!state?.isAdmin) return;
    if (!key || key === "reset") {
      adminPreviewIdx = -1;
      enabled = true;
      localStorage.setItem(PREF_KEY, "on");
      showBanner?.("🌦️ 실제 지역 날씨·밤낮으로 복귀했습니다.", 2800, "ok");
      fetchWeatherAt(state?.pos?.lat, state?.pos?.lng, true);
      return;
    }
    const p = ADMIN_PRESETS[key];
    if (!p) return;
    enabled = true;
    localStorage.setItem(PREF_KEY, "on");
    adminPreviewIdx = 1;
    weather = { ...weather, ...p };
    applyVisuals();
    showBanner?.(`🌦️ [관리자 날씨 테스트] ${p.label} 적용됨`, 3000, "ok");
  }

  applyVisuals();
  return {
    updatePosition: (lat, lng) => {
      if (adminPreviewIdx >= 0) return;
      fetchWeatherAt(lat, lng, false);
    },
    setAdminPreset,
    refresh: applyVisuals
  };
}
