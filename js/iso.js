// 아이소메트릭 평면도 (뉴모피즘: 바탕과 같은 색, 빛과 그림자로만 높이를 보여 준다)
// 좌표계: 바닥 100 x 90 (기존 평면도와 같은 방 배치)

export const ISO_PAL = {
  mono: { ink: '#0a0c0e', acc: '#0a0c0e', me: '#0a0c0e', you: '#6c737a', neu: '#e4e7ea', neuHere: '#d2d7dc' },
  love: { ink: '#2a1720', acc: '#8c3451', me: '#8c3451', you: '#b27387', neu: '#efdde3', neuHere: '#e2bfcb' },
  home: { ink: '#2a2119', acc: '#6e4a2b', me: '#6e4a2b', you: '#a7866a', neu: '#ece2d4', neuHere: '#dcc6a8' },
  kids: { ink: '#1c2b37', acc: '#3a6b8c', me: '#3a6b8c', you: '#8eacc1', neu: '#dfe9f0', neuHere: '#c3d7e5' },
};

const ZP = { bed: '3,3 49,3 49,31 3,31', door: '73,3 97,3 97,17 73,17', liv: '3,31 49,31 49,3 73,3 73,17 97,17 97,65 57,65 57,87 39,87 39,59 3,59', bath: '3,59 39,59 39,87 3,87', kit: '57,65 97,65 97,87 57,87' };
// 이름표 자리와, 사람 표시가 서는 자리(앞쪽 벽에 가리지 않는 곳)
const ZC = { bed: [26, 17], door: [85, 10], liv: [72, 40], bath: [21, 73], kit: [77, 76] };
export const ISO_SPOT = { bed: [33, 12], liv: [64, 42], bath: [14, 68], kit: [68, 71], door: [84, 13] };
const ZN = { bed: '침실', door: '현관', liv: '거실', bath: '화장실', kit: '부엌' };
const SEG = [[3, 31, 18, 31], [28, 31, 49, 31], [49, 3, 49, 23], [73, 3, 73, 17], [73, 17, 80, 17], [88, 17, 97, 17], [3, 59, 39, 59], [39, 59, 39, 64], [39, 74, 39, 87], [57, 65, 57, 87], [57, 65, 70, 65], [80, 65, 97, 65]];
const FURN = [[6, 6, 18, 22, 5], [6, 6, 18, 5, 9], [42, 6, 5, 5, 6], [6, 36, 8, 18, 6], [22, 40, 12, 10, 4], [45, 33, 3, 12, 10], [86, 35, 5, 12, 7], [60, 79, 8, 6, 16], [70, 79, 10, 6, 8], [82, 79, 10, 6, 8], [6, 77, 7, 8, 5], [20, 80, 10, 5, 8]];
const WT = 1.3, WH = 14;

export const P = (x, y, z = 0) => [+((x - y) * 0.866).toFixed(2), +((x + y) * 0.5 - z).toFixed(2)];
const pts = (a) => a.map((p) => p.join(',')).join(' ');
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => '#' + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 핏자국: 15세 이하 = 테마 색 웅덩이 + 시신을 업고 간 길에 듬성듬성 / 19세 = 붉은 웅덩이, 크기 다른 방울, 업고 간 길의 둥근 자국
function rng(seed) { let z = (seed * 9301 + 49297) % 233280 || 7; return () => ((z = (z * 9301 + 49297) % 233280) / 233280); }
function traceSvg(tr, rating, t) {
  const red = rating >= 19, col = red ? '#7a1418' : mix(t.acc, t.neu, 0.35), op = red ? 0.78 : 0.42;
  const dot = (x, y, r, o = 1) => { const [cx, cy] = P(x, y, 0.05); return `<ellipse cx="${cx}" cy="${cy}" rx="${(r * 1.2247).toFixed(2)}" ry="${(r * 0.7071).toFixed(2)}" fill="${col}" fill-opacity="${(op * o).toFixed(2)}"/>`; };
  const route = (a, b) => (a === 'liv' || b === 'liv' ? [ISO_SPOT[a], ISO_SPOT[b]] : [ISO_SPOT[a], ISO_SPOT.liv, ISO_SPOT[b]]);
  let s = '';
  tr.forEach((e, i) => {
    const r = rng(i + 3);
    if (e.k === 'pool') {
      const [x, y] = ISO_SPOT[e.z]; const R = e.big ? 4.2 : 2.6, ox = (r() - 0.5) * 6, oy = (r() - 0.5) * 6 + 3;
      s += dot(x + ox, y + oy, R) + dot(x + ox + R * 0.7, y + oy - R * 0.3, R * 0.55) + dot(x + ox - R * 0.6, y + oy + R * 0.4, R * 0.45);
      if (red) for (let k = 0; k < 4; k++) s += dot(x + ox + (r() - 0.5) * R * 3.4, y + oy + (r() - 0.5) * R * 3.4, 0.25 + r() * 0.5, 0.9);
      return;
    }
    if (e.k === 'drop' && !red) return;
    const pts = route(e.from, e.to); if (pts.some((q) => !q)) return;
    const carry = e.k === 'carry';
    const [g0, g1] = carry ? (red ? [9, 18] : [14, 24]) : [7, 16];
    for (let j = 0; j < pts.length - 1; j++) {
      const [x0, y0] = pts[j], [x1, y1] = pts[j + 1], L = Math.hypot(x1 - x0, y1 - y0);
      for (let d = 2 + r() * g0; d < L - 2; d += g0 + r() * (g1 - g0)) {
        const k = d / L, jx = (r() - 0.5) * 3, jy = (r() - 0.5) * 3;
        const rr = carry ? (red ? 0.7 + r() * 1.5 : 0.8 + r() * 0.9) : 0.3 + r() * 0.9;
        s += dot(x0 + (x1 - x0) * k + jx, y0 + (y1 - y0) * k + jy, rr, 0.7 + r() * 0.3);
      }
    }
  });
  return `<g pointer-events="none">${s}</g>`;
}

let uid = 0;
// o: { th, here, open, zoneKey(z) → data-k, winKey → data-k, markers: [{ z, kind: 'me'|'you'|'dead', ch, src }], marks: svg(바닥 흔적), doorSub }
export function isoPlan(o) {
  const t = ISO_PAL[o.th] || ISO_PAL.mono, ink = t.ink, id = 'ip' + (++uid);
  const np = 'pointer-events="none"';
  const pl = (a, f, extra = '') => `<polygon points="${pts(a)}" fill="${f}" stroke="${f}" stroke-width=".12" stroke-linejoin="round" ${extra}/>`;
  const sh = (base) => [mix(base, '#ffffff', 0.45), mix(base, ink, 0.09), mix(base, ink, 0.2)];
  const box = (x, y, w, d, h, base) => { const [tp, fr, rt] = sh(base); return pl([P(x, y + d), P(x + w, y + d), P(x + w, y + d, h), P(x, y + d, h)], fr, np) + pl([P(x + w, y), P(x + w, y + d), P(x + w, y + d, h), P(x + w, y, h)], rt, np) + pl([P(x, y, h), P(x + w, y, h), P(x + w, y + d, h), P(x, y + d, h)], tp, np); };
  const wallBox = (x1, y1, x2, y2, h, base) => (x1 === x2 ? box(x1 - WT / 2, y1 - WT / 2, WT, y2 - y1 + WT, h, base) : box(x1 - WT / 2, y1 - WT / 2, x2 - x1 + WT, WT, h, base));
  let s = '';
  for (const z in ZP) {
    const f = z === o.here ? t.neuHere : (z === 'door' && o.open ? mix(t.neu, t.acc, 0.25) : t.neu);
    s += pl(ZP[z].split(' ').map((q) => q.split(',').map(Number)).map(([x, y]) => P(x, y)), f, `class="zp" data-k="${o.zoneKey(z)}"`);
  }
  s += o.marks || '';
  if (o.traces && o.traces.length) s += traceSvg(o.traces, o.rating || 15, t);
  let back = box(1.7, 1.7, 96.6, WT, WH, t.neu) + box(1.7, 1.7, WT, 86.6, WH, t.neu);
  const it = [];
  for (const g of SEG) it.push([g[0] + g[1] + g[2] + g[3], wallBox(g[0], g[1], g[2], g[3], WH, t.neu)]);
  for (const f of FURN) it.push([2 * f[0] + f[2] + 2 * f[1] + f[3], box(...f, t.neu)]);
  // 화장실 문 (거실 쪽 벽 틈에 닫힌 문)
  it.push([216, box(38.7, 64.2, 0.6, 9.6, 12, mix(t.neu, t.acc, 0.3))]);
  // 현관문 (열리면 밝게)
  it.push([160, pl([P(80, 3.85), P(90, 3.85), P(90, 3.85, 12), P(80, 3.85, 12)], o.open ? mix(t.acc, '#ffffff', 0.55) : t.acc, np)]);
  it.sort((a, b) => a[0] - b[0]);
  s += `<g filter="url(#nf${id})">${back + it.map((x) => x[1]).join('')}</g>`;
  s += box(1.7, 86.35, 96.6, WT, 2, t.neu) + box(96.35, 1.7, WT, 86.6, 2, t.neu);
  // 창문 (오른쪽 벽): 누르면 창문으로
  s += `<polygon class="zw" points="${pts([P(97.65, 30, 2), P(97.65, 52, 2), P(97.65, 52, 13), P(97.65, 30, 13)])}" fill="#e3f1fb" fill-opacity=".75" data-k="${o.winKey}"/>`;
  for (const z in ZC) {
    const [x, y] = P(...ZC[z]);
    s += `<text x="${x}" y="${y - 8}" font-size="3.4" font-weight="800" fill="${ink}" fill-opacity=".85" text-anchor="middle" style="paint-order:stroke;pointer-events:none" stroke="${t.neu}" stroke-width="1.1" stroke-linejoin="round">${ZN[z]}</text>`;
    if (z === 'door' && o.doorSub) s += `<text x="${x}" y="${y - 4.4}" font-size="2.6" font-weight="700" fill="${ink}" fill-opacity=".6" text-anchor="middle" style="pointer-events:none">${esc(o.doorSub)}</text>`;
  }
  // 사람 표시: 방마다 자리 + 옆으로 비켜 서기
  const cnt = {};
  for (const m of o.markers || []) {
    const spot = ISO_SPOT[m.z] || ZC[m.z]; if (!spot) continue;
    const [sx, sy] = spot; const i = (cnt[m.z] = (cnt[m.z] || 0) + 1) - 1;
    const [x, y] = P(sx + i * 5, sy + i * 1.5);
    const col = m.kind === 'me' ? t.me : m.kind === 'you' ? t.you : '#9a9a9a';
    const r = m.kind === 'dead' ? 2.4 : 3.2, cy = m.kind === 'dead' ? -1.6 : -6;
    const face = m.src ? `<clipPath id="${id}c${i}${m.z}"><circle cy="${cy}" r="${r}"/></clipPath><image href="${m.src}" x="${-r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#${id}c${i}${m.z})" preserveAspectRatio="xMidYMid slice"${m.kind === 'dead' ? ' style="filter:grayscale(1);opacity:.6"' : ''}/>` : `<text y="${cy + 1.1}" font-size="${m.kind === 'dead' ? 2.6 : 3.2}" font-weight="800" fill="#fff" text-anchor="middle">${esc(m.ch)}</text>`;
    s += `<g class="mk ${m.kind}" style="transform:translate(${x}px,${y}px)" ${np}><ellipse rx="2.6" ry="1.3" fill="${ink}" opacity=".18"/>${m.kind === 'dead' ? '' : `<line y2="-3" stroke="${col}" stroke-width=".5"/>`}<circle cy="${cy}" r="${r}" fill="${col}" stroke="#fff" stroke-width=".45"/>${face}</g>`;
  }
  const defs = `<defs><filter id="nf${id}" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="-.7" dy="-.7" stdDeviation=".7" flood-color="#ffffff" flood-opacity=".9"/><feDropShadow dx="1" dy="1.2" stdDeviation="1.1" flood-color="${ink}" flood-opacity=".3"/></filter></defs>`;
  return `<svg class="iso" viewBox="-82 -16 172 112" preserveAspectRatio="xMidYMid meet">${defs}${s}</svg>`;
}
