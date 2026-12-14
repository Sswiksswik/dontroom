// 배경음악: 실시간 생성 앰비언트 피아노 (외부 음원 없음 → 저작권 문제 없음)
// 느린 템포, 단조/모달 화성, 성긴 아르페지오와 긴 여백, 가끔 섞이는 불협 2도로 긴장감.
let ctx = null, out = null, verb = null, timer = null, on = false, bar = 0;
let enabled = true;
try { enabled = localStorage.getItem('dr.music') !== '0'; } catch {}
export const musicOn = () => enabled;

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
// 화성 진행 (A 에올리언 / D 도리안 기반). 숫자는 MIDI 음
const PROG = [
  { bass: 45, notes: [57, 60, 64, 67, 71] },          // Am9
  { bass: 41, notes: [57, 60, 64, 65, 69] },          // Fmaj7
  { bass: 43, notes: [55, 59, 62, 66, 69] },          // G6/9 (긴장 F#)
  { bass: 40, notes: [55, 59, 62, 64, 67] },          // Em7
  { bass: 38, notes: [53, 57, 60, 64, 69] },          // Dm9
  { bass: 41, notes: [53, 57, 60, 64, 67] },          // Fmaj9
  { bass: 40, notes: [56, 59, 62, 64, 71] },          // E7sus → E7 (G#)
  { bass: 45, notes: [57, 59, 60, 64, 72] },          // Am(add9)
];
const BAR = 5.2; // 초

function makeVerb(c) {
  const len = c.sampleRate * 4.5, b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const v = c.createConvolver(); v.buffer = b; return v;
}

function note(n, t, vel = 0.5, dur = 4) {
  const f = midi(n);
  const g = ctx.createGain();
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400 + vel * 1600; lp.Q.value = 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vel * 0.22, t + 0.012);
  g.gain.exponentialRampToValueAtTime(vel * 0.07, t + 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  // 피아노 비슷한 배음
  for (const [mul, amp, type] of [[1, 1, 'sine'], [2, 0.32, 'sine'], [3, 0.12, 'triangle'], [4.02, 0.05, 'sine']]) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * mul;
    o.detune.value = (Math.random() - 0.5) * 6;
    const a = ctx.createGain(); a.gain.value = amp;
    o.connect(a); a.connect(lp); o.start(t); o.stop(t + dur + 0.1);
  }
  lp.connect(g); g.connect(out); g.connect(verb);
}

function pad(n, t, dur) {
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = midi(n);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.018, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(verb); o.start(t); o.stop(t + dur + 0.1);
}

function scheduleBar() {
  if (!on || !ctx) return;
  const t0 = ctx.currentTime + 0.15;
  const ch = PROG[bar % PROG.length];
  const rest = Math.random() < 0.12; // 가끔 거의 비운다
  // 베이스
  note(ch.bass, t0, 0.42, 6.5);
  if (Math.random() < 0.5) note(ch.bass + 12, t0 + 0.02, 0.18, 5);
  pad(ch.bass + 24, t0, BAR * 1.6);
  if (!rest) {
    // 성긴 아르페지오
    const k = 3 + Math.floor(Math.random() * 3);
    const slots = [0.55, 1.1, 1.6, 2.3, 2.9, 3.5, 4.2].sort(() => Math.random() - 0.5).slice(0, k).sort((a, b) => a - b);
    for (const s of slots) {
      const nn = ch.notes[Math.floor(Math.random() * ch.notes.length)] + (Math.random() < 0.3 ? 12 : 0);
      note(nn, t0 + s + (Math.random() - 0.5) * 0.08, 0.2 + Math.random() * 0.22, 4.5);
    }
    // 높은 선율 한두 음
    if (Math.random() < 0.55) { const hi = ch.notes[Math.floor(Math.random() * ch.notes.length)] + 12; note(hi, t0 + 2.6 + Math.random(), 0.28, 6); }
    // 긴장: 반음 부딪힘
    if (Math.random() < 0.14) { const top = ch.notes[ch.notes.length - 1] + 12; note(top, t0 + 3.9, 0.16, 5); note(top + 1, t0 + 3.95, 0.12, 5); }
  }
  bar++;
  timer = setTimeout(scheduleBar, BAR * 1000);
}

export function startMusic(audioCtx, master) {
  if (!enabled || on) return;
  ctx = audioCtx; if (!ctx) return;
  if (!out) {
    out = ctx.createGain(); out.gain.value = 0.0001; out.connect(master || ctx.destination);
    verb = makeVerb(ctx); const vg = ctx.createGain(); vg.gain.value = 0.55; verb.connect(vg); vg.connect(out);
  }
  on = true;
  out.gain.cancelScheduledValues(ctx.currentTime);
  out.gain.setTargetAtTime(0.55, ctx.currentTime, 2.5);
  scheduleBar();
}
export function stopMusic() {
  if (!on) return; on = false; clearTimeout(timer);
  if (out && ctx) out.gain.setTargetAtTime(0.0001, ctx.currentTime, 1.2);
}
export function setMusic(v) {
  enabled = v; try { localStorage.setItem('dr.music', v ? '1' : '0'); } catch {}
  if (!v) stopMusic();
}
