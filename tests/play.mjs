// 플레이 순서 검수 하네스: 화면에 실제로 뜨는 버튼만 눌러서 진행하고, 두 사람이 보는 문장을 모두 기록한다.
import * as E from '../js/engine.js';
import { buildEndings } from '../js/endings.js';
import { K } from '../js/data.js';

export function game(type, o = {}) {
  const T = { now: 1_000_000, S: null, tr: { p1: [], p2: [] }, errs: [], bad: [], type };
  const prof = (name, kg, extra) => ({ name, age: 27, height: 172, kg, job: '회사원', origin: '집 앞 골목', hpPt: 7, mpPt: 7, lkPt: 6, want: o.rating || 19, rpR: o.rp ? 1 : 0, rpG: o.rp ? 1 : 0, ...extra });
  T.S = E.newRoomState('ABCDE', { showStats: true, rel: '친구' });
  const raw = (pid, a) => {
    const r = E.reduce(T.S, pid, a, T.now); T.S = r.S;
    const scan = (o, path) => { if (o === undefined) return T.bad.push(`[${T.type}] undefined @${path} after ${a.t}`); if (typeof o === 'number' && !isFinite(o)) return T.bad.push(`[${T.type}] ${o} @${path} after ${a.t}`); if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (/[.#$\/\[\]]/.test(k)) T.bad.push(`bad key ${k} @${path}`); scan(v, path + '.' + k); } };
    if (r.S) scan(r.S, 'S');
    for (const l of r.logs) {
      for (const q of ['p1', 'p2']) {
        if (l.t === 'fx') continue;
        if (l.t === 'priv' && l.to !== q) continue;
        T.tr[q].push(`${l.t === 'priv' ? '  (나만) ' : l.t === 'sys' ? '  [sys] ' : l.t === 'dice' ? '  [주사위] ' : '  '}${l.text}`);
      }
    }
    if (r.err) { T.tr[pid].push(`  !! 토스트: ${r.err}`); T.errs.push(`${pid} ${a.t}: ${r.err}`); }
    if (/undefined|NaN|\?\?|\[object/.test(r.logs.map((l) => l.text || '').join('|'))) T.bad.push(`이상한 문장: ${r.logs.map((l) => l.text).join(' / ')}`);
    return r;
  };
  T.raw = raw;
  raw('p2', { t: 'join' });
  raw('p1', { t: 'profile', d: prof(o.n1 || '가윤', o.kg1 || 55, o.p1) });
  raw('p2', { t: 'profile', d: prof(o.n2 || '도현', o.kg2 || 75, o.p2), force: type });
  if (o.setup) o.setup(T.S);
  raw('p1', { t: 'ready' }); raw('p2', { t: 'ready' });
  T.nm = (pid) => T.S.p[pid].name;

  // 지금 그 사람 화면에서 누를 수 있는 모든 버튼
  T.acts = (pid) => {
    const S = T.S, p = S.p[pid], out = [];
    const push = (src, a) => a && a.a && out.push({ src, ...a });
    for (const z of Object.keys(E.ZONES)) {
      for (const ob of E.zoneObjects(S, pid, z)) {
        const v = E.objectView(S, pid, z, ob.o); if (!v) continue;
        (v.acts || []).forEach((a) => push(`${z}/${ob.n}`, a));
        (v.items || []).forEach((it) => it.act && push(`${z}/${ob.n}/${it.name}`, it.act));
      }
      if (z === 'bath') E.objectView(S, pid, 'bath', 'bathroom').acts.forEach((a) => push('bath/화장실', a));
      if (z === 'door') E.objectView(S, pid, 'door', 'doorobj').acts.forEach((a) => push('door/문', a));
    }
    for (const iid of p.inv) { const v = E.itemView(S, pid, iid); (v.acts || []).forEach((a) => push(`소지품/${v.title}`, a)); }
    const pv = E.partnerView(S, pid);
    (pv.acts || []).forEach((a) => push('상대', a));
    (pv.groups || []).forEach((g) => g.acts.forEach((a) => push(`상대/${g.n}`, a)));
    return out;
  };
  T.list = (pid, re) => T.acts(pid).filter((a) => !re || re.test(a.label) || re.test(a.src)).map((a) => `${a.src} :: ${a.label}${a.disabled ? ` [막힘:${a.disabled}]` : ''} ${JSON.stringify(a.a)}`);
  T.say = (pid, s) => T.tr[pid].push(`>> ${T.nm(pid)}: ${s}`) && T.tr[E.other(pid)].push(`>> (상대) ${s}`);
  // 라벨로 버튼 찾아 누르기 (필요하면 그 구역으로 먼저 걸어감)
  T.do = (pid, re, extra = {}, srcRe) => {
    const cand = T.acts(pid).filter((a) => (re.test(a.label)) && (!srcRe || srcRe.test(a.src)));
    const a = cand.find((x) => !x.disabled) || cand[0];
    if (!a) { T.bad.push(`[${T.type}] ${T.nm(pid)}: 버튼 없음 ${re}`); T.tr[pid].push(`  ?? 버튼 없음 ${re}`); return null; }
    if (a.disabled) { T.bad.push(`[${T.type}] ${T.nm(pid)}: 막힘 ${a.label} (${a.disabled})`); T.tr[pid].push(`  ?? 막힘 ${a.label}: ${a.disabled}`); return null; }
    const z = a.src.split('/')[0];
    if (E.ZONES[z] && T.S.p[pid].zone !== z) raw(pid, { t: 'move', z });
    T.tr[pid].push(`> [${a.src}] ${a.label}`);
    const act = { ...a.a, ...extra };
    if (a.needPart && !act.part) act.part = extra.part || 'larm';
    return raw(pid, act);
  };
  T.answer = (pid, ans = 'accept', part) => { const r = T.S.req; if (r && r.to === pid) { T.tr[pid].push(`> 대답: ${ans}${part ? ' ' + part : ''}`); return raw(pid, { t: 'respond', id: r.id, ans, part }); } T.tr[pid].push('  ?? 대답할 요청 없음'); };
  T.wait = (min) => { for (let i = 0; i < min; i++) { T.now += 60000; raw('p1', { t: 'tick' }); if (T.S.phase !== 'play') break; } };
  T.sleep = () => { for (const q of ['p1', 'p2']) if (E.active(T.S.p[q]) && !T.S.p[q].sleep) { T.tr[q].push('> 잔다'); raw(q, { t: 'sleep' }); } };
  T.exit = () => { for (const q of ['p1', 'p2']) if (E.active(T.S.p[q])) T.do(q, /나간다|나가기|문 밖/, {}, /^door/); };
  T.ending = () => {
    if (T.S.phase !== 'end') { T.bad.push(`[${T.type}] 끝나지 않음 phase=${T.S.phase} day=${T.S.day} cond=${T.S.w.cond} open=${T.S.w.open}`); return; }
    for (const e of buildEndings(T.S)) { T.tr[e.pid].push(`== 엔딩 [${e.title}] ==`); T.tr[e.pid].push(e.text.split('\n\n').map((x) => '   ' + x).join('\n')); }
  };
  T.state = () => `day${T.S.day} cond=${!!T.S.w.cond} open=${!!T.S.w.open} | ${['p1', 'p2'].map((q) => { const p = T.S.p[q]; return `${p.name} hp${p.hp}/${p.hpMax} mp${p.mp} ${p.alive ? '' : '사망'}${p.out ? '나감' : ''}${p.bleed ? ' 출혈' + p.bleed : ''}`; }).join(' | ')}`;
  T.print = (who = ['p1', 'p2']) => {
    console.log(`\n############ ${T.type} — ${E.bannerFor(T.S, 'p1')} / ${E.bannerFor(T.S, 'p2')}`);
    for (const q of who) { console.log(`\n--- ${T.nm(q)}(${q}) 화면 ---`); console.log(T.tr[q].join('\n')); }
    console.log('\n상태:', T.state());
    if (T.bad.length) console.log('문제:', T.bad.join('\n  '));
  };
  return T;
}
