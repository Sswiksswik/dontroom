// 타이틀: 회색 벽에 테이프로 붙인 눅눅한 회색 종이. 아래 두 귀퉁이를 누르면 옆에서 아래 가운데까지 부채꼴로 찢긴다.
const PW = 242, PH = 420, FR = 112;
// 실제 방 이름에서 가져온 낱말 (타이틀은 수위를 고르기 전이라 12세 방만)
export const XX_WORDS = [['키스', '하'], ['배신', '하'], ['다 먹', ''], ['바치', '']]; // [붉은 낱말, 뒤에 붙는 글자]

function mkRng(seed) { let z = (seed % 2147483646) + 1; return () => ((z = (z * 16807) % 2147483647) / 2147483647); }
// 찢긴 선: 큰 물결(천천히 휘는 결) + 잔결(섬유 보풀)
function tearLine(r, n, amp) { const o = []; let w = 0, v = 0; for (let i = 0; i <= n; i++) { v += (r() - 0.5) * 0.9; v *= 0.85; w += v; w *= 0.92; o.push(w * amp + (r() - 0.5) * 1.6); } return o; }
function geom(seed) {
  const r = mkRng(seed), J = (a) => (r() - 0.5) * a;
  const top = []; for (let i = 0; i <= 40; i++) top.push([i / 40 * PW, Math.abs(J(3)) + (i % 7 === 0 ? r() * 3 : 0)]);
  const right = []; for (let i = 1; i <= 24; i++) right.push([PW - Math.abs(J(2.4)) - (i % 9 === 0 ? r() * 2 : 0), i / 24 * (PH - FR)]);
  const left = []; for (let i = 24; i >= 1; i--) left.push([Math.abs(J(2.4)) + (i % 9 === 0 ? r() * 2 : 0), i / 24 * (PH - FR)]);
  const N = 70;
  const arc = (cx, a0, a1) => { const off = tearLine(r, N, 2.2), o = []; for (let i = 0; i <= N; i++) { const t = a0 + (a1 - a0) * i / N, rr = FR + off[i]; o.push([cx + rr * Math.cos(t), PH + rr * Math.sin(t)]); } return o; };
  const arcR = arc(PW, -Math.PI / 2, -Math.PI), arcL = arc(0, 0, -Math.PI / 2);
  const botMid = []; for (let i = 1; i < 6; i++) botMid.push([PW - FR - (i / 6) * (PW - 2 * FR), PH - Math.abs(J(2))]);
  const botL = []; for (let i = 1; i < 14; i++) botL.push([i / 14 * FR, PH - Math.abs(J(2.6))]);
  const botR = []; for (let i = 13; i >= 1; i--) botR.push([PW - i / 14 * FR, PH - Math.abs(J(2.6))]);
  const poly = (a) => 'polygon(' + a.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',') + ')';
  const d = (a) => 'M' + a.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L');
  // 하얀 섬유 띠: 찢긴 선에서 들쭉날쭉 1~4px
  const band = (pts, cx, dir) => { const inner = pts.map(([x, y]) => { const dx = x - cx, dy = y - PH, L = Math.hypot(dx, dy) || 1, k = dir * (0.8 + r() * 2.6 + (r() < 0.12 ? r() * 2.5 : 0)); return [x + dx / L * k, y + dy / L * k]; }); return 'M' + [...pts, ...inner.reverse()].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L') + 'Z'; };
  return {
    main: poly([...top, ...right, ...arcR, ...botMid, ...arcL, ...left]),
    l: poly([[0, PH], ...botL, ...arcL, [0, PH - FR]]), r: poly([[PW, PH - FR], ...arcR, ...botR, [PW, PH]]),
    ripL: d([...arcL].reverse()), ripR: d(arcR),
    rimMainL: band(arcL, 0, 1), rimMainR: band(arcR, PW, 1), rimPieceL: band(arcL, 0, -1), rimPieceR: band(arcR, PW, -1),
  };
}

export function titlePaper(seed, keys) {
  const g = geom(seed);
  return `<div class="pw"><span class="tape"></span>
  <div class="pz" style="clip-path:${g.main}"><div class="tx"><span class="xx"><span class="w">${XX_WORDS[0][0]}</span></span><span class="xt">${XX_WORDS[0][1]}</span>지<br>않으면<br>못 나가는 방<small>2인 실시간 RP 웹게임</small></div></div>
  <div class="pz fan l" role="button" aria-label="방 만들기" data-k="${keys.l}" style="clip-path:${g.l}"><span>방 만들기</span><svg class="frim" viewBox="0 0 ${PW} ${PH}"><path d="${g.rimPieceL}"/></svg><i class="curl"></i></div>
  <div class="pz fan r" role="button" aria-label="코드로 시작하기" data-k="${keys.r}" style="clip-path:${g.r}"><span>코드로<br>시작하기</span><svg class="frim" viewBox="0 0 ${PW} ${PH}"><path d="${g.rimPieceR}"/></svg><i class="curl"></i></div>
  <svg class="rip" viewBox="0 0 ${PW} ${PH}"><defs><mask id="mkL" maskUnits="userSpaceOnUse"><path class="ml" d="${g.ripL}" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round"/></mask><mask id="mkR" maskUnits="userSpaceOnUse"><path class="mr" d="${g.ripR}" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round"/></mask></defs>
   <g mask="url(#mkL)"><path class="rim" d="${g.rimMainL}"/></g><g mask="url(#mkR)"><path class="rim" d="${g.rimMainR}"/></g></svg>
 </div>`;
}

// 종이 크기를 화면에 맞춘다
export function fitPaper(box) {
  const pw = box.querySelector('.pw'); if (!pw) return;
  const w = box.clientWidth, h = box.clientHeight;
  const s = Math.max(0.7, Math.min(1.45, (w * 0.7) / PW, (h * 0.66) / PH));
  pw.style.setProperty('--s', s.toFixed(3));
}
export function prepRip(box) {
  box.querySelectorAll('.rip mask path').forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
}

let rip = null;
function ripSnd(on) { if (!on) return; try { rip = rip || new Audio('sfx/rip.mp3'); rip.currentTime = 0; rip.volume = 0.8; rip.play().catch(() => {}); } catch {} }
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// 옆에서부터 아래 가운데까지 한 번에 천천히. 찢긴 만큼 하얀 섬유가 드러나고, 조각은 들리며 살짝 말린 뒤 떨어진다
export function tear(box, side, { sound = true, reduce = false } = {}) {
  return new Promise((res) => {
    const f = box.querySelector('.fan.' + side), mp = box.querySelector('.rip mask path.m' + side);
    if (!f || !mp || box.dataset.busy) return res(false);
    box.dataset.busy = 1;
    const sg = side === 'l' ? -1 : 1, L = mp.getTotalLength();
    const T = reduce ? 300 : 1600, t0 = performance.now();
    ripSnd(sound);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / T), p = ease(k);
      mp.style.strokeDashoffset = L * (1 - p);
      f.style.transform = `rotate(${sg * p * 8}deg)`; f.style.setProperty('--p', p.toFixed(3));
      if (k < 1) return requestAnimationFrame(step);
      f.style.transition = 'transform 1s cubic-bezier(.4,0,.8,.6),opacity .8s .25s';
      requestAnimationFrame(() => { f.style.transform = `translate(${sg * 26}px,180px) rotate(${sg * 32}deg)`; f.style.opacity = 0; });
      setTimeout(() => res(true), reduce ? 200 : 700);
    };
    requestAnimationFrame(step);
  });
}
export function untear(box) {
  delete box.dataset.busy;
  box.querySelectorAll('.fan').forEach((f) => { f.style.transition = 'opacity .4s'; f.style.transform = ''; f.style.opacity = 1; f.style.setProperty('--p', 0); });
  prepRip(box);
}
