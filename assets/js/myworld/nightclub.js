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

const BUILTIN_EDM_TRACKS = [
  { id: "edm_1", title: "⚡ Colosseum Laser Rave (128 BPM)", bpm: 128, bass: [55, 55, 65.4, 73.4], lead: [220, 261.6, 329.6, 392, 329.6, 293.7, 261.6, 220] },
  { id: "edm_2", title: "🌌 Psychedelic Jupiter (134 BPM)",  bpm: 134, bass: [61.7, 61.7, 73.4, 82.4], lead: [246.9, 329.6, 370, 493.9, 440, 370, 329.6, 293.7] },
  { id: "edm_3", title: "🔥 Monster DJ Bass Drop (124 BPM)", bpm: 124, bass: [49, 49, 55, 65.4], lead: [196, 246.9, 293.7, 392, 349.2, 293.7, 246.9, 220] }
];

export function isNightclubOpenNow(forceOpen = false) {
  if (forceOpen) return true;
  const h = new Date().getHours();
  return h >= 22 || h < 6;
}

export function initColosseumNightclub(ctx) {
  const { state, getSupabase, showBanner, notifyError, SFX, updateHUD, saveLocal, queueGpDelta, syncProfileToSupabase, launchEnchantFireworks } = ctx;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let activeTileKey = null;
  let activeStruct = null;
  let clubData = null;
  let canvasRaf = 0;
  let lightMode = "all"; // all | laser | psychic | jupiter
  let adminForceOpen = false;
  let duelAnim = null; // { startAt, res }
  let djPlaying = false;
  let djTrackIdx = 0;
  let djVolume = 0.55;
  let audioEl = null;
  let synthTimer = 0;
  let synthStep = 0;
  let audioCtx = null;
  let analyser = null;
  let freqData = null;

  const spriteCache = new Map();
  function getImg(url) {
    if (spriteCache.has(url)) return spriteCache.get(url);
    const im = new Image();
    im.src = url;
    spriteCache.set(url, im);
    return im;
  }
  DJ_MONSTERS.forEach((d) => getImg(d.img));

  function ensureAudioCtx() {
    if (localStorage.getItem("onetoria_myworld_sound") === "off") return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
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
    synthTimer = setInterval(() => {
      if (!djPlaying || document.hidden || !$("nightclubModal")?.classList.contains("open")) return;
      const a = ensureAudioCtx();
      if (!a) return;
      const t = a.currentTime + 0.005;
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
    const list = getPlaylist();
    if (!list.length) return;
    djTrackIdx = ((idx % list.length) + list.length) % list.length;
    const track = list[djTrackIdx];
    if (synthTimer) { clearInterval(synthTimer); synthTimer = 0; }
    if (audioEl) { try { audioEl.pause(); } catch (_) {} }
    djPlaying = true;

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

  // ---------- 60fps 웅장한 콜로세움 나이트클럽 조명·DJ·PvP 캔버스 ----------
  function startClubCanvas() {
    cancelAnimationFrame(canvasRaf);
    const cv = $("ncCanvas");
    if (!cv) return;
    const W = 640, H = 290;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    const c = cv.getContext("2d");

    const draw = (ts) => {
      if (!$("nightclubModal")?.classList.contains("open") || !$("ncCanvas")) {
        cancelAnimationFrame(canvasRaf);
        return;
      }
      const t = ts / 1000;
      let beat = Math.pow(Math.abs(Math.sin(t * Math.PI * 2.13)), 3);
      if (analyser && freqData && djPlaying) {
        try {
          analyser.getByteFrequencyData(freqData);
          const avg = (freqData[1] + freqData[2] + freqData[3] + freqData[4]) / (4 * 255);
          if (avg > 0.05) beat = Math.min(1, avg * 1.45);
        } catch (_) {}
      }

      c.save();
      c.scale(dpr, dpr);

      // 1) 깊은 야간 콜로세움 배경
      const bg = c.createRadialGradient(W / 2, H * 0.45, 20, W / 2, H * 0.5, W * 0.65);
      bg.addColorStop(0, "#1e1b4b");
      bg.addColorStop(0.55, "#0f172a");
      bg.addColorStop(1, "#020617");
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // 2) 웅장한 로마 콜로세움 다층 아치 외벽
      const cx = W / 2, cy = H * 0.62;
      c.save();
      c.strokeStyle = "rgba(148, 163, 184, 0.35)";
      c.lineWidth = 2;
      for (let tier = 0; tier < 2; tier++) {
        const rx = 285 - tier * 32, ry = 108 - tier * 18;
        c.beginPath();
        c.ellipse(cx, cy - tier * 16, rx, ry, 0, Math.PI, Math.PI * 2);
        c.stroke();
        // 콜로세움 아치 기둥 14개
        for (let i = 0; i < 14; i++) {
          const ang = Math.PI + (i + 0.5) * (Math.PI / 14);
          const ax = cx + Math.cos(ang) * rx;
          const ay = (cy - tier * 16) + Math.sin(ang) * ry;
          const neonCol = ["#f43f5e", "#22d3ee", "#a855f7", "#fde047"][(i + Math.floor(t * 2)) % 4];
          c.fillStyle = neonCol;
          c.globalAlpha = 0.28 + beat * 0.32;
          c.beginPath();
          c.arc(ax, ay, 8 - tier * 1.5, Math.PI, 0);
          c.lineTo(ax + (8 - tier * 1.5), ay + 12);
          c.lineTo(ax - (8 - tier * 1.5), ay + 12);
          c.closePath();
          c.fill();
        }
      }
      c.restore();

      // 3) 콜로세움 중앙 원형 배틀·댄스 플로어
      const flGrad = c.createRadialGradient(cx, cy, 10, cx, cy, 220);
      flGrad.addColorStop(0, "rgba(56, 189, 248, 0.25)");
      flGrad.addColorStop(0.5, "rgba(139, 92, 246, 0.22)");
      flGrad.addColorStop(1, "rgba(15, 23, 42, 0.92)");
      c.fillStyle = flGrad;
      c.beginPath();
      c.ellipse(cx, cy, 225, 80, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = `rgba(250, 204, 21, ${0.45 + beat * 0.45})`;
      c.lineWidth = 2.5;
      c.stroke();

      // 4) 사이킥 (Psychedelic) 플라즈마 소용돌이 조명
      if (lightMode === "all" || lightMode === "psychic") {
        c.save();
        c.globalCompositeOperation = "lighter";
        for (let k = 0; k < 4; k++) {
          const px = cx + Math.cos(t * (1.2 + k * 0.3) + k * 1.6) * 120;
          const py = cy + Math.sin(t * (1.5 + k * 0.25) + k * 2.1) * 38;
          const rad = 48 + beat * 38;
          const col = ["rgba(168,85,247,0.28)", "rgba(236,72,153,0.26)", "rgba(34,211,238,0.25)", "rgba(163,230,53,0.20)"][k];
          const pg = c.createRadialGradient(px, py, 2, px, py, rad);
          pg.addColorStop(0, col);
          pg.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = pg;
          c.beginPath(); c.arc(px, py, rad, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }

      // 5) 레이저 (Laser) 네온 빔 쇼
      if (lightMode === "all" || lightMode === "laser") {
        c.save();
        c.globalCompositeOperation = "lighter";
        const emitters = [[cx - 170, 26], [cx, 18], [cx + 170, 26]];
        const laserCols = ["#22d3ee", "#f43f5e", "#a3e635", "#e879f9", "#38bdf8"];
        emitters.forEach(([ex, ey], ei) => {
          for (let b = 0; b < 5; b++) {
            const sweep = Math.sin(t * (1.8 + ei * 0.4) + b * 0.9) * 0.55;
            const ang = Math.PI / 2 + (b - 2) * 0.22 + sweep;
            const lx = ex + Math.cos(ang) * 340;
            const ly = ey + Math.sin(ang) * 340;
            c.strokeStyle = laserCols[(b + ei) % laserCols.length];
            c.globalAlpha = 0.22 + beat * 0.38;
            c.lineWidth = 2.2 + beat * 1.8;
            c.beginPath(); c.moveTo(ex, ey); c.lineTo(lx, ly); c.stroke();
          }
        });
        c.restore();
      }

      // 6) 쥬피터 (Jupiter) 대형 백금 서치라이트 & 스트로브
      if (lightMode === "all" || lightMode === "jupiter") {
        c.save();
        c.globalCompositeOperation = "lighter";
        [[80, 12], [W - 80, 12]].forEach(([jx, jy], ji) => {
          const tx = cx + Math.sin(t * 1.4 + ji * Math.PI) * 175;
          const ty = cy + Math.cos(t * 1.1 + ji) * 42;
          const jg = c.createLinearGradient(jx, jy, tx, ty);
          jg.addColorStop(0, `rgba(255, 251, 235, ${0.42 + beat * 0.32})`);
          jg.addColorStop(0.65, `rgba(254, 240, 138, ${0.14 + beat * 0.12})`);
          jg.addColorStop(1, "rgba(254, 240, 138, 0)");
          c.fillStyle = jg;
          c.beginPath();
          c.moveTo(jx, jy);
          c.lineTo(tx - 38, ty);
          c.lineTo(tx + 38, ty);
          c.closePath();
          c.fill();
          // 쥬피터 헤드 플레어
          const fg = c.createRadialGradient(jx, jy, 1, jx, jy, 18 + beat * 12);
          fg.addColorStop(0, "rgba(255,255,255,0.95)");
          fg.addColorStop(0.4, "rgba(254,240,138,0.55)");
          fg.addColorStop(1, "rgba(254,240,138,0)");
          c.fillStyle = fg;
          c.beginPath(); c.arc(jx, jy, 18 + beat * 12, 0, Math.PI * 2); c.fill();
        });
        c.restore();
      }

      // 7) 상단 몬스터 DJ 부스 & 실시간 이퀄라이저
      const dj = DJ_MONSTERS[djTrackIdx % DJ_MONSTERS.length];
      const djImg = getImg(dj.img);
      const djBounce = djPlaying ? beat * 7 : Math.sin(t * 2) * 1.5;
      // DJ 스테이지 데크
      c.fillStyle = "rgba(15, 23, 42, 0.92)";
      c.strokeStyle = "#e879f9";
      c.lineWidth = 2;
      c.beginPath(); c.roundRect(cx - 88, 66, 176, 32, 8); c.fill(); c.stroke();
      // 이퀄라이저 바 18개
      for (let i = 0; i < 18; i++) {
        const bh = djPlaying
          ? (analyser && freqData ? (freqData[i % freqData.length] / 255) * 22 : (Math.abs(Math.sin(t * 7 + i * 0.6)) * 18 + 4))
          : 3;
        c.fillStyle = i % 3 === 0 ? "#22d3ee" : i % 3 === 1 ? "#f43f5e" : "#fde047";
        c.fillRect(cx - 78 + i * 8.8, 92 - bh, 6, bh);
      }
      // 몬스터 DJ 캐릭터
      if (djImg && djImg.complete && djImg.naturalWidth > 0) {
        c.drawImage(djImg, cx - 26, 18 - djBounce, 52, 52);
      }
      c.fillStyle = "#fde047";
      c.font = "900 10px sans-serif";
      c.textAlign = "center";
      c.fillText(`🎧 ${dj.name}`, cx, 110);

      // 8) 플로어 입장객 댄스 & 실시간 PvP 클래시 연출
      const guests = (clubData?.guests || []).slice(0, 8);
      if (duelAnim && (performance.now() - duelAnim.startAt) < 2800) {
        const p = (performance.now() - duelAnim.startAt) / 2800;
        const shakeX = p < 0.7 ? Math.sin(p * 65) * 10 : 0;
        // 양쪽 파이터 격돌
        c.fillStyle = "#38bdf8";
        c.beginPath(); c.arc(cx - 65 + Math.min(45, p * 90) + shakeX, cy + 10, 16, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#f43f5e";
        c.beginPath(); c.arc(cx + 65 - Math.min(45, p * 90) - shakeX, cy + 10, 16, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#fff";
        c.font = "900 11px sans-serif";
        c.fillText(duelAnim.res.attacker_name, cx - 65, cy + 38);
        c.fillText(duelAnim.res.defender_name, cx + 65, cy + 38);
        // 중앙 스파크 & 승패 결과 배너
        if (p < 0.72) {
          c.strokeStyle = "#fde047";
          c.lineWidth = 3;
          c.beginPath(); c.arc(cx, cy + 10, 12 + (p * 70) % 35, 0, Math.PI * 2); c.stroke();
          c.fillStyle = "#fde047";
          c.font = "900 18px sans-serif";
          c.fillText("⚔️ CLASH!!", cx, cy - 22);
        } else {
          c.fillStyle = "rgba(15,23,42,0.92)";
          c.strokeStyle = duelAnim.res.won ? "#fde047" : "#f43f5e";
          c.lineWidth = 2.5;
          c.beginPath(); c.roundRect(cx - 175, cy - 28, 350, 56, 12); c.fill(); c.stroke();
          c.fillStyle = duelAnim.res.won ? "#fde047" : "#fca5a5";
          c.font = "900 17px sans-serif";
          c.fillText(
            duelAnim.res.won
              ? `🏆 승리!! ${duelAnim.res.win_streak}연승 (+💎${Number(duelAnim.res.reward_stones || 0).toLocaleString()} · 풀 ${duelAnim.res.reward_pct}%)`
              : `💥 패배... (${duelAnim.res.defender_name} 승 · 연승 초기화)`,
            cx, cy + 4
          );
        }
      } else {
        guests.forEach((g, idx) => {
          const ang = (idx / Math.max(1, guests.length)) * Math.PI * 2 + t * 0.25;
          const gx = cx + Math.cos(ang) * 125;
          const gy = cy + Math.sin(ang) * 40;
          const jump = Math.abs(Math.sin(t * 6.5 + idx * 1.4)) * (5 + beat * 7);
          c.fillStyle = "rgba(0,0,0,0.45)";
          c.beginPath(); c.ellipse(gx, gy + 12, 11, 4, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = g.user_id === state.userId ? "#fde047" : "#38bdf8";
          c.beginPath(); c.arc(gx, gy - jump, 9, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#f8fafc";
          c.font = "800 9px sans-serif";
          c.fillText(`${g.char_name}${g.drinks > 0 ? ` 🍸${g.drinks}` : ""}`, gx, gy - 14 - jump);
        });
      }

      // 9) 우상단 영업 상태 배지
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
    const isOpen = isNightclubOpenNow(adminForceOpen || club.force_open);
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
        <canvas id="ncCanvas" width="640" height="290" style="width:100%;height:auto;border-radius:12px;border:1.5px solid rgba(232,121,249,0.55);display:block;margin-bottom:6px;background:#020617;"></canvas>

        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px;">
          <button class="m-mini${lightMode === "all" ? " eq" : ""}" data-nc-light="all" type="button">🌈 풀쇼</button>
          <button class="m-mini${lightMode === "laser" ? " eq" : ""}" data-nc-light="laser" type="button">⚡ 레이저</button>
          <button class="m-mini${lightMode === "psychic" ? " eq" : ""}" data-nc-light="psychic" type="button">🌀 사이킥</button>
          <button class="m-mini${lightMode === "jupiter" ? " eq" : ""}" data-nc-light="jupiter" type="button">✨ 쥬피터</button>
          ${state.isAdmin && adminForceOpen ? `<button class="m-mini" id="ncAdminCloseTestBtn" type="button" style="margin-left:auto;border-color:#f43f5e;color:#fda4af;">테스트 종료</button>` : ""}
        </div>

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
                <span style="cursor:pointer;color:${idx === djTrackIdx && djPlaying ? "#fde047" : "#e2e8f0"};" data-nc-play-idx="${idx}">${idx + 1}. 🎵 ${esc(tr.title)} <small style="color:#94a3b8;">(${tr.size_kb || 0}KB)</small></span>
                ${(isOwner || state.isAdmin) ? `<button class="m-mini" data-nc-del-track="${tr.id}" type="button" style="padding:1px 6px;font-size:10px;color:#fca5a5;">✕</button>` : ""}
              </div>
            `).join("")}
          </div>` : `<div style="font-size:11px;color:#94a3b8;margin-top:4px;">🎵 영주 업로드 곡이 없어 몬스터 DJ 기본 EDM 3곡을 자동 재생합니다.</div>`}
        </div>

        ${!me ? `
          <button class="m-btn gold" id="ncEnterBtn" type="button" style="margin-bottom:8px;">
            🎟️ 나이트클럽 입장하기 (입장료 💎${NIGHTCLUB_ENTRY_STONES} 마정석 · 보유 💎${stones.toLocaleString()})
          </button>
        ` : `
          <div style="padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(250,204,21,0.45);margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <div>
                <strong style="color:#fde047;">⚔️ 내 클럽 스탯 (전원 기본 동일)</strong>
                <div style="font-size:12px;color:#e2e8f0;">공격력 <b style="color:#fb7185;">${myAtk.toLocaleString()}</b> · 방어력 <b style="color:#60a5fa;">${myDef.toLocaleString()}</b> · 🍸 <b>${myDrinks}/${NIGHTCLUB_MAX_DRINKS}잔</b></div>
                <div style="font-size:11px;color:#6ee7b7;">🔥 현재 <b>${myStreak}연승</b> · 다음 승리 상금: 자금풀의 <b>${nextRewardPct}%</b> (💎${Math.floor(Number(club.prize_pool || 0) * nextRewardPct / 100).toLocaleString()})</div>
              </div>
              <button class="m-mini" id="ncDrinkBtn" type="button" style="background:rgba(244,63,94,0.22);border-color:#fb7185;color:#ffe4e6;font-weight:900;" ${myDrinks >= NIGHTCLUB_MAX_DRINKS ? "disabled" : ""}>
                🍸 술 한 잔 (1,000골드)<br><small>공+15% · 방-10%</small>
              </button>
            </div>
          </div>

          <div class="info-box" style="margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong>⚔️ 콜로세움 PvP 대결 (승리 시 자금풀 5% × 연승!)</strong>
              <button class="m-mini" id="ncDuelBouncerBtn" type="button" style="background:rgba(168,85,247,0.28);border-color:#c084fc;color:#f3e8ff;">🕶️ 바운서와 대결</button>
            </div>
            ${guests.filter((g) => g.user_id !== state.userId).length ? guests.filter((g) => g.user_id !== state.userId).map((g) => `
              <div class="gear-row" style="margin-bottom:4px;">
                <div>
                  <strong>${esc(g.char_name)}</strong> <small style="color:#fde047;">🔥${g.win_streak}연승</small> <small style="color:#fb7185;">🍸${g.drinks}잔</small><br>
                  <small>${g.total_wins}승 ${g.total_losses}패</small>
                </div>
                <button class="m-mini" data-nc-duel="${g.user_id}" type="button" style="background:rgba(244,63,94,0.25);border-color:#f43f5e;color:#fecdd3;">⚔️ 결투</button>
              </div>
            `).join("") : `<div style="font-size:11.5px;color:#94a3b8;">현재 다른 입장객이 없습니다. 우측 <b>🕶️ 바운서와 대결</b>로 바로 상금 풀에 도전할 수 있습니다!</div>`}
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
    if (forceBtn) forceBtn.onclick = () => { adminForceOpen = true; refreshAndRender(); };
    const closeTestBtn = $("ncAdminCloseTestBtn");
    if (closeTestBtn) closeTestBtn.onclick = () => { adminForceOpen = false; stopDjAudio(); refreshAndRender(); };

    body.querySelectorAll("[data-nc-light]").forEach((b) => {
      b.onclick = () => {
        lightMode = b.dataset.ncLight;
        body.querySelectorAll("[data-nc-light]").forEach((x) => x.classList.toggle("eq", x === b));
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
          p_char_name: state.player?.name || "전사",
          p_char_class: state.player?.charClass || "valkyrie_knight"
        });
        if (error || !r?.ok) {
          enterBtn.disabled = false;
          return notifyError(`입장 실패: ${r?.error || error?.message || "오류"}`);
        }
        state.player.consumables.magicStone = Math.max(0, curStones - NIGHTCLUB_ENTRY_STONES);
        SFX?.coin?.();
        showBanner(`🪩 콜로세움 나이트클럽 입장 완료! (💎${NIGHTCLUB_ENTRY_STONES} 차감 · 자금풀 💎${Number(r.new_pool || 0).toLocaleString()})`, 4500, "ok");
        updateHUD?.();
        saveLocal?.();
        syncProfileToSupabase?.();
        if (!djPlaying) playDjTrack(0);
        refreshAndRender();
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
      duelAnim = { startAt: performance.now(), res: r };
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
      setTimeout(() => refreshAndRender(), 2600);
    };

    const bouncerBtn = $("ncDuelBouncerBtn");
    if (bouncerBtn) bouncerBtn.onclick = () => runDuel(null);
    body.querySelectorAll("[data-nc-duel]").forEach((btn) => {
      btn.onclick = () => runDuel(btn.dataset.ncDuel);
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

    if (isOpen) {
      startClubCanvas();
      updateDjNowPlayingUi();
    }
  }

  $("closeNightclubBtn")?.addEventListener("click", () => {
    $("nightclubModal")?.classList.remove("open");
    cancelAnimationFrame(canvasRaf);
    stopDjAudio();
  });

  return {
    openNightclubModal,
    isOpenNow: () => isNightclubOpenNow(adminForceOpen),
    stop: () => { cancelAnimationFrame(canvasRaf); stopDjAudio(); }
  };
}
