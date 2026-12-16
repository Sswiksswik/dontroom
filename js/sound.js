// 효과음: 전부 WebAudio로 합성 (외부 음원 없음 → 저작권 문제 없음)
let ctx = null, master = null, humNodes = null, enabled = true;

export function soundOn() { return enabled; }
export function audio() { return ctx; }
export function setSound(v) { enabled = v; if (master) master.gain.value = v ? 0.9 : 0; try { localStorage.setItem('dr.sound', v ? '1' : '0'); } catch {} }
try { enabled = localStorage.getItem('dr.sound') !== '0'; } catch {}

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = enabled ? 0.9 : 0; master.connect(ctx.destination);
}

function noiseBuf(sec) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b;
}
function env(g, t, a, peak, dcy) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); }
function noise({ dur = 0.3, peak = 0.5, a = 0.005, type = 'lowpass', f = 1000, q = 1, delay = 0, fEnd }) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = noiseBuf(dur + a + 0.05);
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q; if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
  const g = ctx.createGain(); env(g, t, a, peak, dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + a + 0.05);
}
function tone({ f = 440, dur = 0.2, peak = 0.2, type = 'sine', a = 0.005, delay = 0, fEnd }) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
  const g = ctx.createGain(); env(g, t, a, peak, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + a + 0.05);
}

export function hum(on) {
  if (!ctx) return;
  if (on && !humNodes) {
    const g = ctx.createGain(); g.gain.value = 0.018; g.connect(master);
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 60;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 120;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lg = ctx.createGain(); lg.gain.value = 0.006; lfo.connect(lg); lg.connect(g.gain);
    o1.connect(lp); o2.connect(lp); lp.connect(g); o1.start(); o2.start(); lfo.start();
    humNodes = { g, o1, o2, lfo };
  } else if (!on && humNodes) { const h = humNodes; humNodes = null; h.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => { h.o1.stop(); h.o2.stop(); h.lfo.stop(); }, 1500); }
}

export function play(name) {
  if (!ctx || !enabled) return;
  switch (name) {
    case 'knock': for (let i = 0; i < 3; i++) noise({ dur: 0.09, peak: 0.6, f: 180, q: 3, delay: i * 0.22 }); break;
    case 'dice': for (let i = 0; i < 6; i++) noise({ dur: 0.03, peak: 0.25, type: 'bandpass', f: 2500 + Math.random() * 2000, q: 6, delay: i * 0.06 + Math.random() * 0.03 }); break;
    case 'hit': noise({ dur: 0.18, peak: 0.8, f: 220, q: 1 }); tone({ f: 90, fEnd: 45, dur: 0.18, peak: 0.4 }); break;
    case 'stab': noise({ dur: 0.12, peak: 0.5, type: 'bandpass', f: 1800, q: 2, fEnd: 600 }); noise({ dur: 0.25, peak: 0.3, f: 300, delay: 0.05 }); break;
    case 'cut': noise({ dur: 0.6, peak: 0.45, type: 'bandpass', f: 900, q: 1.5, fEnd: 300 }); break;
    case 'gun': noise({ dur: 0.35, peak: 1, f: 3000, fEnd: 200 }); tone({ f: 70, fEnd: 30, dur: 0.4, peak: 0.6 }); break;
    case 'explode': noise({ dur: 1.8, peak: 1, f: 1200, fEnd: 60 }); tone({ f: 50, fEnd: 25, dur: 1.5, peak: 0.7 }); break;
    case 'fire': noise({ dur: 1.4, peak: 0.4, type: 'bandpass', f: 800, q: 0.7 }); break;
    case 'glass': for (let i = 0; i < 8; i++) tone({ f: 2500 + Math.random() * 3500, dur: 0.15 + Math.random() * 0.3, peak: 0.08, type: 'triangle', delay: Math.random() * 0.25 }); noise({ dur: 0.2, peak: 0.4, type: 'highpass', f: 2500 }); break;
    case 'tv': noise({ dur: 0.9, peak: 0.18, type: 'highpass', f: 1500 }); break;
    case 'click': noise({ dur: 0.02, peak: 0.5, type: 'highpass', f: 2000 }); break;
    case 'load': noise({ dur: 0.03, peak: 0.6, type: 'highpass', f: 1500 }); noise({ dur: 0.04, peak: 0.6, type: 'highpass', f: 900, delay: 0.12 }); break;
    case 'unlock': noise({ dur: 0.03, peak: 0.6, type: 'highpass', f: 1200 }); noise({ dur: 0.08, peak: 0.6, f: 400, delay: 0.15 }); break;
    case 'day': tone({ f: 196, dur: 1.6, peak: 0.12, a: 0.3 }); tone({ f: 293.7, dur: 1.6, peak: 0.07, a: 0.3, delay: 0.25 }); break;
    case 'kiss': tone({ f: 660, fEnd: 990, dur: 0.12, peak: 0.05 }); break;
    case 'lights': noise({ dur: 0.02, peak: 0.6, type: 'highpass', f: 2000 }); hum(false); setTimeout(() => hum(true), 6000); break;
    case 'scream': noise({ dur: 1.2, peak: 0.35, type: 'bandpass', f: 900, q: 8, fEnd: 1500 }); noise({ dur: 0.5, peak: 0.6, f: 150, delay: 1.1 }); break;
    case 'death': tone({ f: 110, fEnd: 55, dur: 2.5, peak: 0.15, a: 0.4, type: 'triangle' }); break;
    case 'drip': for (let i = 0; i < 3; i++) tone({ f: 900, fEnd: 400, dur: 0.08, peak: 0.12, delay: i * 0.35 }); break;
    case 'door': tone({ f: 120, fEnd: 70, dur: 1.2, peak: 0.1, type: 'sawtooth' }); noise({ dur: 0.3, peak: 0.4, f: 150, delay: 1.1 }); break;
    case 'end': tone({ f: 146.8, dur: 3, peak: 0.12, a: 1 }); tone({ f: 220, dur: 3, peak: 0.08, a: 1, delay: 0.5 }); break;
    case 'ui': tone({ f: 880, dur: 0.03, peak: 0.03, type: 'triangle' }); break;
    case 'fall': noise({ dur: 1.6, peak: 0.05, type: 'bandpass', f: 400, q: 0.7, fEnd: 1400 }); noise({ dur: 0.22, peak: 0.32, f: 120, q: 1, delay: 1.9 }); tone({ f: 62, fEnd: 34, dur: 0.3, peak: 0.22, delay: 1.9 }); break;
    case 'thudFar': noise({ dur: 0.18, peak: 0.14, f: 110, q: 1 }); tone({ f: 55, fEnd: 35, dur: 0.22, peak: 0.08 }); break;
    case 'thud': noise({ dur: 0.22, peak: 0.45, f: 120, q: 1 }); tone({ f: 90, fEnd: 32, dur: 0.4, peak: 0.5 }); break;
    case 'roll': for (let i = 0; i < 14; i++) noise({ dur: 0.025, peak: 0.2, type: 'bandpass', f: 3000, q: 5, delay: i * 0.12 * (1 + i * 0.06) }); break;
  }
}

// 문 너머: 작게 깔리는 치지지직 (0~1)
let crk = null;
export function crackle(lv) {
  if (!ctx) return;
  if (!crk && lv > 0) {
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.04 ? 1 : 0.12);
    const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(master); src.start();
    crk = { g, src };
  }
  if (crk) crk.g.gain.setTargetAtTime(enabled ? lv * 0.05 : 0, ctx.currentTime, 0.4);
}
