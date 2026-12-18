// 방 밖 아이소메트릭 하얀 복도: 벽은 선 없이 면의 밝기 차이로만
// 창문 쪽 = 깨진 창에서 시작, 걸을수록 명암이 희미해지다 나와 하얀 바탕만 남고 우물이 나온다
// 문 쪽 = 부서진 문짝, 앞에서부터 어둠이 먹혀 온다
import { ISO_PAL } from './iso.js?v=20261219013046';

export const COR = { L: 150, W: 34, H: 44, sc: 2.1, cx: 66, cy: 290 };
const { L, W, H, sc, cx, cy } = COR;
export const cP = (x, y, z = 0) => [cx + (x - y) * 0.866 * sc, cy + (x + y) * 0.5 * sc - z * sc];
const S = (x, y, z) => cP(x, y, z).map((v) => v.toFixed(1)).join(',');
const poly = (a, f, extra = '') => `<polygon points="${a.join(' ')}" fill="${f}" ${extra}/>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// o: { kind:'win'|'door', th, me:[x,y], fade, fogFrom, fogOp, pit:{x,y}|null, av:{src,ch}, keys:{floor, pit, door} }
export function corridorSvg(o) {
  const dark = o.kind === 'door';
  const bg = dark ? '#0a0a0a' : '#f6f6f4', fog = bg;
  const t = ISO_PAL[o.th] || ISO_PAL.mono, roomCol = t.neuHere;
  const id = o.kind;
  const [fx1, fy1] = cP(o.fogFrom, W / 2), [fx2, fy2] = cP(L, W / 2);
  let g = `<defs><linearGradient id="fog${id}" gradientUnits="userSpaceOnUse" x1="${fx1}" y1="${fy1}" x2="${fx2}" y2="${fy2}"><stop offset="0" stop-color="${fog}" stop-opacity="0"/><stop offset=".7" stop-color="${fog}" stop-opacity="${o.fogOp}"/><stop offset="1" stop-color="${fog}" stop-opacity="1"/></linearGradient>
  <radialGradient id="hole${id}" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#000"/><stop offset=".8" stop-color="#0c0c0c"/><stop offset="1" stop-color="#1c1c1c"/></radialGradient>
  <linearGradient id="inw${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bdbdba"/><stop offset="1" stop-color="#1a1a1a"/></linearGradient></defs>`;
  g += `<rect x="-400" y="-400" width="1400" height="1600" fill="${bg}" data-k="${o.keys.floor}"/>`;
  const fl = [S(0, 0), S(L, 0), S(L, W), S(0, W)], bw = [S(0, 0), S(L, 0), S(L, 0, H), S(0, 0, H)], ew = [S(0, 0), S(0, W), S(0, W, H), S(0, 0, H)];
  const lip = [S(0, W), S(L, W), S(L, W, 3), S(0, W, 3)], lipTop = [S(0, W, 3), S(L, W, 3), S(L, W + 2, 3), S(0, W + 2, 3)];
  let st = poly(bw, '#dedfdc') + poly(ew, '#cdceca') + poly(fl, '#f3f3f1');
  if (!dark) { // 깨진 창: 방 색이 보이고 유리 조각이 남아 있다
    st += poly([S(0, 8, 12), S(0, 26, 12), S(0, 26, 32), S(0, 8, 32)], roomCol, `data-k="${o.keys.door}" style="cursor:pointer"`) + poly([S(0, 8, 12), S(0, 26, 12), S(4, 26, 12), S(4, 8, 12)], '#e9e9e6') + poly([S(0, 8, 11), S(0, 26, 11), S(4, 26, 11), S(4, 8, 11)], '#c9cac6');
    for (const [y, z, dy, dz] of [[9, 30, 4, -5], [22, 31, 3, -6], [12, 13, 5, 4], [23, 14, 3, 5]]) st += poly([S(0, y, z), S(0, y + dy, z), S(0, y + dy * 0.4, z + dz)], 'rgb(220 235 245/.85)', 'style="pointer-events:none"');
    for (const [x, y] of [[8, 14], [12, 20], [6, 24], [15, 11]]) st += poly([S(x, y), S(x + 1.6, y + 0.6), S(x + 0.4, y + 1.8)], 'rgb(200 220 235/.9)');
  } else { // 부서진 문짝이 열린 채 걸려 있다
    st += poly([S(0, 10, 0), S(0, 24, 0), S(0, 24, 36), S(0, 10, 36)], roomCol, `data-k="${o.keys.door}" style="cursor:pointer"`) + poly([S(0, 24, 0), S(9, 31, 0), S(9, 31, 36), S(0, 24, 36)], '#bfc0bc') + poly([S(9, 31, 0), S(9.8, 31.4, 0), S(9.8, 31.4, 36), S(9, 31, 36)], '#a9aaa6');
    const [kx, ky] = cP(7.5, 29.8, 17); st += `<circle cx="${kx}" cy="${ky}" r="1.6" fill="#8c8d89"/>`;
  }
  st += poly(lip, '#d6d7d3') + poly(lipTop, '#f8f8f6');
  st += `<g fill="url(#fog${id})" style="pointer-events:none">${poly(fl, '')}${poly(bw, '')}${poly(lip, '')}${poly(lipTop, '')}</g>`;
  g += `<g opacity="${(1 - (o.fade || 0)).toFixed(2)}" data-k="${o.keys.floor}">${st}</g>`;
  if (o.pit) { // 우물처럼 바닥에 파인 원통
    const [px, py] = cP(o.pit.x, o.pit.y), r = 11, rx = 1.2247 * r * sc, ry = 0.7071 * r * sc;
    g += `<g class="cpit" data-k="${o.keys.pit}" style="cursor:pointer"><ellipse cx="${px}" cy="${py + 1.5}" rx="${rx + 5}" ry="${ry + 3}" fill="#e7e7e4"/><ellipse cx="${px}" cy="${py}" rx="${rx}" ry="${ry}" fill="url(#hole${id})"/><path d="M${px - rx},${py} A${rx},${ry} 0 0 1 ${px + rx},${py} L${px + rx * 0.92},${py + ry * 0.28} A${rx * 0.92},${ry * 0.78} 0 0 0 ${px - rx * 0.92},${py + ry * 0.28} Z" fill="url(#inw${id})" opacity=".85"/></g>`;
  }
  // 나: 평면도와 같은 동그라미 (사진 또는 첫 글자)
  const [mx, my] = cP(o.me[0], o.me[1]), mc = t.me;
  const face = o.av?.src ? `<clipPath id="cme${id}"><circle cx="${mx}" cy="${my - 17}" r="10"/></clipPath><image href="${esc(o.av.src)}" x="${mx - 10}" y="${my - 27}" width="20" height="20" clip-path="url(#cme${id})" preserveAspectRatio="xMidYMid slice"/>`
    : `<text x="${mx}" y="${my - 13}" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="JoseonBoldGothic,sans-serif">${esc(o.av?.ch || '')}</text>`;
  g += `<g class="cme" style="pointer-events:none"><ellipse cx="${mx}" cy="${my + 2}" rx="8" ry="3.6" fill="rgb(0 0 0/.18)"/><line x1="${mx}" y1="${my}" x2="${mx}" y2="${my - 8}" stroke="${mc}" stroke-width="1.6"/><circle cx="${mx}" cy="${my - 17}" r="10" fill="${mc}" stroke="#fff" stroke-width="1.6"/>${face}</g>`;
  // 카메라: 나를 가운데 조금 왼쪽 위에 둔다
  const vw = 300, vh = 250, vx = Math.round(mx - vw * 0.42), vy = Math.round(my - vh * 0.55);
  return `<svg class="corr" viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid slice" data-mx="${mx}" data-my="${my}">${g}</svg>`;
}

// 누른 자리가 복도 방향으로 앞/뒤/옆 어디인지 (화면 좌표 → 복도 좌표 차이)
export function corrDelta(svg, ev) {
  const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  const dx = p.x - +svg.dataset.mx, dy = p.y - +svg.dataset.my;
  // 역변환: X = (x-y)*.866*sc, Y = (x+y)*.5*sc
  const a = dx / (0.866 * sc), b = dy / (0.5 * sc);
  return { fwd: (a + b) / 2, side: (b - a) / 2 };
}
