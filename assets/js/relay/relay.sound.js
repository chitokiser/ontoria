// ONETORIA Relay Race — Web Audio Sound System (with Mute Toggle)
let _ac = null;
let _muted = false;

export function setMuted(m) { _muted = !!m; }
export function isMuted() { return _muted; }

function ac() {
  if (!_ac || _ac.state === 'closed')
    _ac = new (window.AudioContext || window.webkitAudioContext)();
  if (_ac.state === 'suspended') _ac.resume().catch(() => {});
  return _ac;
}

const tone = (freq, vol, dur, t = 0, type = 'sine') => {
  const ctx = ac();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  o.connect(g); g.connect(ctx.destination);
  g.gain.setValueAtTime(vol, ctx.currentTime + t);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + dur);
  o.start(ctx.currentTime + t);
  o.stop(ctx.currentTime + t + dur + 0.01);
};

const noise = (dur, vol = 0.3, lpFreq = 2000) => {
  const ctx = ac();
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpFreq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(lp); lp.connect(g); g.connect(ctx.destination);
  src.start(); return src;
};

export function sfx(type) {
  if (_muted) return;
  try {
    switch (type) {
      case 'footstep':
        noise(0.04, 0.16, 400);
        tone(140, 0.12, 0.05, 0, 'sine');
        break;
      case 'tap':
        tone(520, 0.25, 0.06, 0, 'square');
        tone(780, 0.2, 0.09, 0.03, 'sine');
        noise(0.08, 0.12, 3000);
        break;
      case 'baton':
        noise(0.06, 0.38, 5000);
        tone(300, 0.32, 0.04, 0, 'sawtooth');
        tone(180, 0.24, 0.08, 0.04, 'sine');
        tone(880, 0.18, 0.08, 0.07, 'sine');
        tone(1100, 0.14, 0.06, 0.12, 'sine');
        break;
      case 'skill_boost': {
        const ctx = ac();
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        const g = ctx.createGain();
        o.frequency.setValueAtTime(200, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.25);
        g.gain.setValueAtTime(0.32, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + 0.36);
        noise(0.2, 0.16, 8000);
        break;
      }
      case 'skill_trip':
        noise(0.07, 0.4, 500);
        tone(110, 0.4, 0.07, 0, 'square');
        tone(80, 0.28, 0.12, 0.04, 'sine');
        break;
      case 'skill_apple':
        noise(0.04, 0.25, 3000);
        tone(600, 0.25, 0.04, 0, 'sine');
        tone(400, 0.18, 0.07, 0.03, 'sine');
        tone(250, 0.12, 0.1, 0.06, 'sine');
        break;
      case 'skill_sprint':
        tone(80, 0.4, 0.05, 0, 'sine');
        tone(80, 0.35, 0.05, 0.15, 'sine');
        tone(900, 0.2, 0.15, 0.05, 'sawtooth');
        noise(0.25, 0.16, 1500);
        break;
      case 'skill_iron':
        tone(220, 0.24, 0.1, 0, 'triangle');
        tone(330, 0.2, 0.12, 0.05, 'triangle');
        tone(440, 0.16, 0.15, 0.12, 'triangle');
        tone(550, 0.12, 0.2, 0.2, 'sine');
        break;
      case 'start_gun': {
        const ctx = ac();
        const blen = Math.floor(ctx.sampleRate * 0.012);
        const bbuf = ctx.createBuffer(1, blen, ctx.sampleRate);
        const bd = bbuf.getChannelData(0);
        for (let i = 0; i < blen; i++) bd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / blen, 0.3);
        const bs = ctx.createBufferSource(); bs.buffer = bbuf;
        const bg = ctx.createGain(); bg.gain.value = 1.6;
        bs.connect(bg); bg.connect(ctx.destination); bs.start();
        const boom = ctx.createOscillator(); boom.type = 'sine';
        boom.frequency.setValueAtTime(120, ctx.currentTime);
        boom.frequency.exponentialRampToValueAtTime(28, ctx.currentTime + 0.35);
        const bg2 = ctx.createGain();
        bg2.gain.setValueAtTime(1.2, ctx.currentTime);
        bg2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.48);
        boom.connect(bg2); bg2.connect(ctx.destination); boom.start(); boom.stop(ctx.currentTime + 0.5);
        break;
      }
      case 'finish':
        [[523, 0.3], [659, 0.28], [784, 0.25], [1047, 0.38]].forEach(([f, v], i) => {
          tone(f, v, 0.18, i * 0.12, 'triangle');
        });
        break;
      case 'finish_fanfare': {
        const fanfare = [[523, 0.38], [659, 0.34], [784, 0.3], [1047, 0.45], [784, 0.24], [1047, 0.24], [1319, 0.5]];
        fanfare.forEach(([f, v], i) => tone(f, v, 0.22, i * 0.11, 'triangle'));
        [0.0, 0.3, 0.6].forEach(t => {
          setTimeout(() => {
            if (_muted) return;
            noise(0.08, 0.4, 6000);
            tone(800 + Math.random() * 400, 0.24, 0.1, 0, 'sine');
          }, t * 1000);
        });
        break;
      }
    }
  } catch {}
}

let _stepTs = 0;
export function tickFootstep(now, speed) {
  if (_muted) return;
  const interval = Math.max(180, 380 - speed * 18);
  if (now - _stepTs > interval) {
    _stepTs = now;
    sfx('footstep');
  }
}
