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

export function initWeatherFx({ state, map, showBanner }) {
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
        if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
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

  // ---------- 🌙 밤 모드: 유저 주변 어둠 + 유저 반경 100m 횃불 스포트라이트 (v0.255) ----------
  function updateNightSpotlight() {
    if (!enabled || weather.phase !== "night") {
      if (tintEl.style.background) tintEl.style.background = "";
      return;
    }
    let cx = window.innerWidth * 0.5;
    let cy = window.innerHeight * 0.48;
    let r100 = 110;
    const lat = state?.pos?.lat, lng = state?.pos?.lng;
    if (map && Number.isFinite(lat) && Number.isFinite(lng)) {
      try {
        const rect = map.getContainer().getBoundingClientRect();
        const pt = map.latLngToContainerPoint([lat, lng]);
        const ptEdge = map.latLngToContainerPoint([lat + 100 / 111320, lng]);
        cx = rect.left + pt.x;
        cy = rect.top + pt.y;
        r100 = Math.max(26, Math.hypot(ptEdge.x - pt.x, ptEdge.y - pt.y));
      } catch (_) {}
    }
    const inner = Math.round(r100 * 0.65);
    const mid = Math.round(r100 * 0.96);
    const outer = Math.round(r100 * 1.18);
    tintEl.style.background = `radial-gradient(circle at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, rgba(255,244,200,0.06) 0px, rgba(255,244,200,0.015) ${inner}px, rgba(15,23,42,0.42) ${mid}px, rgba(2,6,23,0.84) ${outer}px, rgba(2,6,23,0.90) 100%)`;
  }
  if (map) {
    map.on("move zoom", () => {
      if (enabled && weather.phase === "night") updateNightSpotlight();
    });
  }
  function nightSpotlightLoop() {
    if (!enabled || weather.phase !== "night") {
      nightRafId = 0;
      if (tintEl.style.background) tintEl.style.background = "";
      return;
    }
    if (!document.hidden) updateNightSpotlight();
    nightRafId = requestAnimationFrame(nightSpotlightLoop);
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
      cancelAnimationFrame(nightRafId);
      rafId = 0;
      nightRafId = 0;
      WeatherAudio.stopRain();
      updatePill();
      return;
    }

    const phase = adminPreviewIdx >= 0 ? weather.phase : computeTimePhase(weather.sunrise, weather.sunset, weather.isDay);
    weather.phase = phase;
    tintEl.className = `weather-tint wt-${phase} wk-${weather.kind}`;
    updatePill();

    // 밤 모드: 유저 반경 100m 밝은 시야 + 주변 어둠 스포트라이트 활성화
    if (phase === "night") {
      updateNightSpotlight();
      if (!nightRafId) nightRafId = requestAnimationFrame(nightSpotlightLoop);
    } else {
      cancelAnimationFrame(nightRafId);
      nightRafId = 0;
      if (tintEl.style.background) tintEl.style.background = "";
    }

    // 비 / 뇌우 사운드 동기화
    WeatherAudio.sync();

    const needsCanvas = weather.kind === "rain" || weather.kind === "snow" || weather.kind === "storm";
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
    if (!enabled || (weather.kind !== "rain" && weather.kind !== "snow" && weather.kind !== "storm")) {
      rafId = 0;
      return;
    }
    if (document.hidden) {
      rafId = requestAnimationFrame(loop);
      return;
    }
    const W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);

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
    setAdminPreset
  };
}
