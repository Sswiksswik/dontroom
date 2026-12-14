// 배경음악: 실시간 생성 피아노 (외부 음원 없음 → 저작권 문제 없음)
// 평온: 느린 단조 화성 + 흐르는 아르페지오 + 긴 여백
// 긴박(수류탄, 싸움, 절단 등이 있었던 날 / 장면 중): 빠른 템포의 화성단음계 아르페지오, 클래식풍
let ctx = null, out = null, verb = null, timer = null, on = false, bar = 0;
let enabled = true, level = 0, curLevel = 0, degrade = 0, lpf = null, crush = null, theme = 'mono';
export function setTheme(t) { if (t !== theme) { theme = t || 'mono'; bar = 0; } }
try { enabled = localStorage.getItem('dr.music') !== '0'; } catch {}
export const musicOn = () => enabled;
export function setIntensity(l) { level = l ? 1 : 0; }
// 0~1: 소리가 뭉개지고 해상도가 떨어진다 (창문 밖으로 나아갈수록)
function crushCurve(steps) { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = steps >= 64 ? x : Math.round(x * steps) / steps; } return c; }
export function setDegrade(d) {
  degrade = Math.max(0, Math.min(1, d || 0));
  if (!ctx || !lpf) return;
  lpf.frequency.setTargetAtTime(9000 * Math.pow(1 - degrade, 2) + 500, ctx.currentTime, 0.8);
  crush.curve = crushCurve(degrade < 0.05 ? 64 : Math.max(2, Math.round(24 * (1 - degrade))));
}

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const CALM = [
  { bass: 45, notes: [57, 60, 64, 67, 71] },   // Am9
  { bass: 41, notes: [57, 60, 64, 65, 69] },   // Fmaj7
  { bass: 43, notes: [55, 59, 62, 66, 69] },   // G6/9
  { bass: 40, notes: [55, 59, 62, 64, 67] },   // Em7
  { bass: 38, notes: [53, 57, 60, 64, 69] },   // Dm9
  { bass: 41, notes: [53, 57, 60, 64, 67] },   // Fmaj9
  { bass: 40, notes: [56, 59, 62, 64, 71] },   // E7
  { bass: 45, notes: [57, 59, 60, 64, 72] },   // Am(add9)
];
// 화성단음계 진행 (A 단조)
const TENSE = [
  { bass: 45, arp: [57, 60, 64, 69] },   // Am
  { bass: 41, arp: [57, 60, 65, 69] },   // F
  { bass: 38, arp: [57, 62, 65, 69] },   // Dm
  { bass: 40, arp: [56, 59, 62, 68] },   // E7 (G#)
  { bass: 45, arp: [57, 60, 64, 72] },   // Am
  { bass: 44, arp: [56, 59, 62, 65] },   // G#dim7
  { bass: 40, arp: [56, 59, 64, 68] },   // E
  { bass: 40, arp: [56, 59, 62, 64] },   // E7
];
const BAR_CALM = 5.2, BAR_TENSE = 2.2;

function makeVerb(c) {
  const len = c.sampleRate * 4.2, b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const v = c.createConvolver(); v.buffer = b; return v;
}
function bell(n, t, vel = 0.4, dur = 2.6) {
  if (degrade > 0.2 && Math.random() < degrade * 0.6) return;
  const f = midi(n) * (1 - degrade * 0.03);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.16, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [mul, amp] of [[1, 1], [2.76, 0.35], [5.4, 0.12], [8.93, 0.05]]) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul; o.detune.value = (Math.random() - 0.5) * 10;
    const a = ctx.createGain(); a.gain.value = amp; o.connect(a); a.connect(g); o.start(t); o.stop(t + dur + 0.1);
  }
  g.connect(out); g.connect(verb);
}
function note(n, t, vel = 0.5, dur = 4, bright = 0) {
  if (degrade > 0.2 && Math.random() < degrade * 0.6) return;
  const f = midi(n) * (1 - degrade * 0.03) * (theme === 'home' ? Math.pow(2, ((Math.random() - 0.5) * 30) / 1200) : 1);
  const g = ctx.createGain();
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1300 + vel * 1600 + bright; lp.Q.value = 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vel * 0.22, t + 0.01);
  g.gain.exponentialRampToValueAtTime(vel * 0.07, t + Math.min(0.5, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [mul, amp, type] of [[1, 1, 'sine'], [2, 0.32, 'sine'], [3, 0.12, 'triangle'], [4.02, 0.05, 'sine']]) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * mul; o.detune.value = (Math.random() - 0.5) * 6;
    const a = ctx.createGain(); a.gain.value = amp; o.connect(a); a.connect(lp); o.start(t); o.stop(t + dur + 0.1);
  }
  lp.connect(g); g.connect(out); g.connect(verb);
}
function pad(n, t, dur, vol = 0.018) {
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = midi(n);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(verb); o.start(t); o.stop(t + dur + 0.1);
}

function calmBar(t0) {
  const ch = CALM[bar % CALM.length];
  note(ch.bass, t0, 0.42, 6.5);
  if (Math.random() < 0.5) note(ch.bass + 12, t0 + 0.02, 0.18, 5);
  pad(ch.bass + 24, t0, BAR_CALM * 1.6);
  const r = Math.random();
  if (r < 0.55) {
    // 흐르는 아르페지오 (8분음표로 올라갔다 내려옴)
    const up = ch.notes.slice(0, 4), seq = [...up, up[0] + 12, up[3], up[2], up[1]];
    const step = BAR_CALM / 8;
    seq.forEach((n, i) => note(n, t0 + i * step + (Math.random() - 0.5) * 0.03, 0.16 + (i === 4 ? 0.08 : 0) + Math.random() * 0.06, 3.6));
  } else if (r < 0.92) {
    const k = 3 + Math.floor(Math.random() * 3);
    const slots = [0.55, 1.1, 1.6, 2.3, 2.9, 3.5, 4.2].sort(() => Math.random() - 0.5).slice(0, k).sort((a, b) => a - b);
    for (const s of slots) note(ch.notes[Math.floor(Math.random() * ch.notes.length)] + (Math.random() < 0.3 ? 12 : 0), t0 + s, 0.2 + Math.random() * 0.2, 4.5);
  }
  if (Math.random() < 0.5) note(ch.notes[Math.floor(Math.random() * ch.notes.length)] + 12, t0 + 2.6 + Math.random(), 0.26, 6);
  if (Math.random() < 0.12) { const top = ch.notes[ch.notes.length - 1] + 12; note(top, t0 + 3.9, 0.15, 5); note(top + 1, t0 + 3.95, 0.11, 5); }
  return BAR_CALM;
}
function tenseBar(t0) {
  const ch = TENSE[bar % TENSE.length];
  const sx = BAR_TENSE / 16;
  // 베이스 옥타브: 1, 3박
  note(ch.bass, t0, 0.5, 1.6, 400); note(ch.bass - 12, t0, 0.3, 1.8);
  note(ch.bass, t0 + sx * 8, 0.42, 1.4, 400);
  // 16분음표 아르페지오 (올라갔다 내려오기)
  const a = ch.arp, pat = [a[0], a[1], a[2], a[3], a[2], a[1], a[0], a[1], a[0] + 12, a[1] + 12, a[2], a[3], a[2], a[1], a[2], a[3]];
  pat.forEach((n, i) => note(n, t0 + i * sx, (i % 4 === 0 ? 0.3 : 0.19) + Math.random() * 0.04, 0.9, 700));
  // 가끔 높은 선율
  if (Math.random() < 0.45) note(a[3] + 12, t0 + sx * 4, 0.3, 1.6, 900);
  if (Math.random() < 0.25) { note(a[2] + 12, t0 + sx * 12, 0.26, 1.2, 900); note(a[2] + 13, t0 + sx * 13, 0.2, 1.0, 900); }
  return BAR_TENSE;
}
// 러브호텔: 느린 왈츠 (3/4, D단조-F장조)
const WALTZ = [
  { bass: 38, ch: [57, 62, 65], mel: [69, 72, 74] }, { bass: 34, ch: [58, 62, 65], mel: [70, 74, 72] },
  { bass: 41, ch: [57, 60, 65], mel: [69, 72, 77] }, { bass: 33, ch: [57, 61, 64], mel: [76, 73, 69] },
  { bass: 38, ch: [57, 62, 65], mel: [74, 72, 69] }, { bass: 43, ch: [58, 62, 67], mel: [70, 67, 70] },
  { bass: 45, ch: [57, 61, 67], mel: [73, 76, 73] }, { bass: 38, ch: [57, 62, 65], mel: [74, 69, 62] },
];
function waltzBar(t0) {
  const b = WALTZ[bar % WALTZ.length], beat = 1.25; // 한 마디 3.75초
  note(b.bass, t0, 0.4, 3); note(b.bass + 12, t0 + 0.01, 0.12, 2.5);
  for (const i of [1, 2]) b.ch.forEach((n) => note(n, t0 + beat * i, 0.13, 1.3));
  if (Math.random() < 0.8) b.mel.forEach((n, i) => { if (i === 0 || Math.random() < 0.7) note(n, t0 + beat * i + (i ? 0.05 : 0), 0.24, i === 2 ? 2.6 : 1.6); });
  return beat * 3;
}
// 어린이방: 오르골 (높은 음, 단순한 선율, 가끔 느려진다)
const BOX = [[72, 76, 79, 76, 84, 79], [74, 77, 81, 77, 86, 81], [71, 74, 79, 74, 83, 79], [72, 76, 79, 84, 79, 76], [69, 72, 76, 72, 81, 76], [71, 74, 77, 74, 79, 77]];
function boxBar(t0) {
  const line = BOX[bar % BOX.length]; const slow = (bar % 12) > 9 ? 1.4 : 1; const step = 0.62 * slow;
  line.forEach((n, i) => bell(n, t0 + i * step + (Math.random() - 0.5) * 0.04, 0.35 + Math.random() * 0.1));
  if (bar % 2 === 0) bell(line[0] - 24, t0, 0.25, 3.5);
  return step * line.length + 0.4;
}
// 가정집: 낡은 피아노 (음정이 조금씩 어긋나고, 여백이 많다) — C장조/A단조
const OLD = [{ bass: 36, notes: [60, 64, 67, 72] }, { bass: 45, notes: [57, 60, 64, 69] }, { bass: 41, notes: [57, 60, 65, 69] }, { bass: 43, notes: [55, 59, 62, 67] }];
function oldBar(t0) {
  const ch = OLD[bar % OLD.length];
  note(ch.bass, t0, 0.32, 5.5, -500);
  const k = 2 + Math.floor(Math.random() * 3);
  const slots = [0.7, 1.5, 2.4, 3.3, 4.1].sort(() => Math.random() - 0.5).slice(0, k).sort((a, b) => a - b);
  for (const s2 of slots) note(ch.notes[Math.floor(Math.random() * 4)], t0 + s2, 0.18 + Math.random() * 0.12, 4, -600);
  if (Math.random() < 0.3) note(ch.notes[3] + 12, t0 + 4.4, 0.2, 5, -400);
  return 5.6;
}
function scheduleBar() {
  if (!on || !ctx) return;
  const t0 = ctx.currentTime + 0.12;
  // 화성이 바뀌는 지점(짝수 마디)에서만 분위기를 바꿔 자연스럽게 넘어간다
  if (curLevel !== level && bar % 2 === 0) { curLevel = level; bar = 0; }
  const len = curLevel ? tenseBar(t0) : theme === 'love' ? waltzBar(t0) : theme === 'kids' ? boxBar(t0) : theme === 'home' ? oldBar(t0) : calmBar(t0);
  bar++;
  timer = setTimeout(scheduleBar, len * 1000);
}

export function startMusic(audioCtx, master) {
  if (!enabled || on) return;
  ctx = audioCtx; if (!ctx) return;
  if (!out) {
    out = ctx.createGain(); out.gain.value = 0.0001;
    crush = ctx.createWaveShaper(); crush.curve = crushCurve(64);
    lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 9500;
    out.connect(crush); crush.connect(lpf); lpf.connect(master || ctx.destination);
    verb = makeVerb(ctx); const vg = ctx.createGain(); vg.gain.value = 0.5; verb.connect(vg); vg.connect(out);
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
