// 방별 플레이 검수: node tests/rooms.mjs [방 이름] [p1|p2]  — 화면에 뜨는 버튼만 눌러 처음부터 끝까지 진행하고, 두 사람 화면 문장을 출력한다. 끝에 '문제:'가 나오면 확인.
// 수위·과정 RP: RATING=15 RP=1 node tests/rooms.mjs kiss
import { game } from './play.mjs';
import * as E from '../js/engine.js';
import { DIFF_SETS } from '../js/data.js';
const [only, who] = [process.argv[2], process.argv[3]]; const RATING = +(process.env.RATING || 19), RP = !!process.env.RP;
const take = (T, pid, re) => T.do(pid, /^가져간다$|가져가기$/, {}, re);
const finish = (T, days = 1) => { for (let d = 0; d < days && T.S.phase === 'play' && !T.S.w.open; d++) T.sleep(); if (T.S.phase === 'play') T.exit(); T.ending(); };
const R = {
  kiss(T) { const n = T.S.room.n; T.tr.p1.push(`  (목표 ${n}번)`); for (let i = 0; i <= n; i++) T.do('p1', /^키스$/); finish(T); },
  love(T) { T.say('p1', '사랑해'); T.raw('p1', { t: 'said', kind: 'love' }); T.say('p2', '나도 사랑해'); T.raw('p2', { t: 'said', kind: 'love' }); finish(T); },
  sex(T) { T.do('p1', /관계를 청한다/); T.answer('p2', 'accept'); if (T.S.scene) T.raw('p1', { t: 'sceneEnd' }); finish(T); },
  sexDecline(T) { T.do('p1', /관계를 청한다/); T.answer('p2', 'decline'); T.do('p1', /관계를 청한다/); T.wait(1); },
  truth(T) { T.say('p1', '진짜야'); T.raw('p2', { t: 'lie' }); finish(T, 3); },
  memory(T) { T.do('p1', /기억을 바친다/); T.do('p2', /기억을 바친다/); finish(T); },
  offer(T) { T.raw('p1', { t: 'secret', text: '고양이' }); T.raw('p2', { t: 'secret', text: '꿈' }); T.do('p1', /가장 중요한 것을 바친다/); T.do('p2', /가장 중요한 것을 바친다/); finish(T); },
  offerKill(T) { T.raw('p1', { t: 'secret', text: '도현' }); T.do('p1', /가장 중요한 것을 바친다/); finish(T); },
  nosleep(T) { for (let d = 0; d < 4 && !T.S.w.open && T.S.phase === 'play'; d++) { T.do('p1', /밤새 버티기/); T.do('p2', /밤새 버티기/); } T.exit(); T.ending(); },
  treat(T) {
    take(T, 'p1', /구급상자/); take(T, 'p2', /^liv\/협탁\/붕대|^kit.*붕대/);
    T.do('p1', /나에게 쓰기|나에게 쓴다|지혈/, {}, /구급상자/);
    T.do('p1', /도현에게 쓴다/, {}, /구급상자/); if (T.S.req) T.answer('p2');
    for (let i = 0; i < 6 && T.S.p.p2.bleed; i++) { if (!T.S.p.p2.inv.some((x) => /bandage|towel/.test(T.S.it[x].k))) take(T, 'p2', /붕대|수건/); T.do('p2', /나에게 쓰기|나에게 쓴다/, {}, /붕대|수건/); }
    finish(T);
  },
  blood(T) {
    for (const r of [/주사기/, /채혈 세트/]) take(T, 'p1', new RegExp('^liv/테이블/' + r.source));
    let g = 0;
    while (!T.S.w.cond && g++ < 20 && T.S.phase === 'play') {
      T.do('p1', /채혈 세트로 내 피/); T.do('p1', /주사기로 도현의 피/); if (T.S.req) T.answer('p2');
      if (!T.S.w.cond) { T.wait(30); }
      if (g % 2 === 0 && !T.S.w.cond) { for (const q of ['p1', 'p2']) { take(T, q, /^kit\/음식 상자\/(식빵|통조림|초콜릿|과자)/); T.do(q, /^먹기$/); } T.sleep(); }
    }
    finish(T);
  },
  weight(T) {
    T.S.room.n = T.S.p.p1.kg + T.S.p.p2.kg; const n = T.S.room.n; T.tr.p1.push(`  (목표 ${n}kg, 가윤 ${T.S.p.p1.kg} 도현 ${T.S.p.p2.kg})`);
    T.do('p1', /올라간다/); T.do('p1', /업기/); T.do('p1', /나간다|나가기|문 밖/, {}, /^door/); T.do('p1', /내려온다|내려가기/);
    T.do('p2', /^업기$/); T.do('p2', /올라간다/); T.do('p2', /나간다|나가기|문 밖/, {}, /^door/); T.ending();
  },
  surgery(T) {
    const pa = T.S.room.patient, dr = pa === 'p1' ? 'p2' : 'p1'; T.tr[dr].push(`  (환자 ${T.nm(pa)})`);
    take(T, pa, /수술 키트/); T.do(pa, /넘기기|넘긴다/, {}, /수술 키트/);
    for (let i = 0; i < 12 && !T.S.w.cond && T.S.p[pa].alive; i++) { T.do(dr, /수술한다/); if (T.S.req) T.answer(pa); if (T.S.scene) T.raw(dr, { t: 'sceneEnd' }); }
    finish(T);
  },
  eatall(T) { for (let i = 0; i < 6 && T.S.w.table.length; i++) T.do(i % 2 ? 'p2' : 'p1', /^먹는다$/); finish(T); },
  useall(T) {
    for (let i = 0; i < 4; i++) take(T, 'p1', /^liv\/테이블/);
    for (const iid of [...T.S.w.useSet]) {
      if (!T.S.p.p1.inv.includes(iid)) continue;
      const nm = E.itemName(T.S, iid, 'p1').replace(/[()]/g, '.');
      const opts = T.acts('p1').filter((a) => a.src === '소지품/' + E.itemName(T.S, iid, 'p1') && (T.S.p.p2.alive ? /도현/ : /나에게|^먹기$|^마시기$|뿌리기|바르기/).test(a.label) && !/넘기/.test(a.label));
      T.tr.p1.push('   · 선택지: ' + opts.map((a) => a.label).join(' | '));
      const a = opts[0]; if (!a) continue;
      T.do('p1', new RegExp('^' + a.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), {}, new RegExp('^소지품/' + nm));
      if (T.S.req) T.answer('p2', T.S.req.kind === 'help' ? 'accept' : 'take'); if (T.S.scene) T.raw('p1', { t: 'sceneEnd' });
      T.wait(1);
    }
    T.tr.p1.push('   (사용 ' + Object.keys(T.S.w.used).length + '/' + T.S.w.useSet.length + ')');
    finish(T);
  },
  kill(T) { take(T, 'p1', /식칼/); for (let i = 0; i < 8 && T.S.p.p2.alive; i++) { T.do('p1', /도현에게 사용 — 찌른다/); if (T.S.req) T.answer('p2', 'accept'); } finish(T); },
  stab(T) { take(T, 'p1', /^liv\/테이블/); T.do('p1', /도현에게 사용 — 찌른다/); if (T.S.req) T.answer('p2', 'accept'); finish(T); },
  wound(T) { const n = T.S.room.n; T.tr.p1.push(`  (목표 ${n}개)`); take(T, 'p1', /^liv\/테이블/); for (let i = 0; i < n + 1 && T.S.p.p2.alive && !T.S.w.cond; i++) { T.do('p1', /도현에게 사용/); if (T.S.req) T.answer('p2', 'accept'); } finish(T); },
  meat(T) {
    const n = T.S.room.n; T.tr.p1.push(`  (목표 ${n}kg)`);
    take(T, 'p1', /^liv\/테이블\/톱/); T.do('p1', /도현의 신체를 자른다/, { part: 'larm' }); if (T.S.req) T.answer('p2', 'accept'); if (T.S.scene) T.raw('p1', { t: 'sceneEnd' });
    T.list('p1', /살덩이/).forEach((x) => T.tr.p1.push('   · ' + x));
    for (let i = 0; i < 12 && !T.S.w.cond; i++) { T.do('p1', /^먹기/, {}, /살덩이/); T.wait(1); }
    finish(T);
  },
  mad(T) { T.S.p.p1.mp = 1; T.S.p.p1.did.mindRoll = 1; for (let i = 0; i < 4 && !T.S.w.f.mad; i++) T.do('p1', /^보기$/, {}, /^liv\/텔레비전/); finish(T, 2); },
  betray(T) {
    const A = T.S.room.A, B = A === 'p1' ? 'p2' : 'p1'; T.raw(A, { t: 'betrayPick', opt: 'unhurt' }); T.tr[A].push('  (배신 조건: 내가 다치지 않는 것)');
    take(T, B, /식칼/); T.do(B, new RegExp(`${T.nm(A)}에게 사용 — 찌른다`)); if (T.S.req) T.answer(A, 'accept');
    finish(T);
  },
  diff(T) {
    const R = T.S.room, s = DIFF_SETS[R.set]; T.tr.p1.push(`  (세트 ${s.ev} 진짜=${R.truth}, A=${T.nm(R.A)})`);
    const A = R.A, B = A === 'p1' ? 'p2' : 'p1';
    if (R.truth === 'a') {
      const go = { door: () => { T.sleep(); T.sleep(); for (let i = 0; i < 12 && !T.S.w.doorBroken; i++) T.do(A, /^부수기$/, {}, /^door/); },
        win: () => { T.sleep(); for (let i = 0; i < 12 && !T.S.w.winBroken; i++) T.do(A, /창문 부수기/, {}, /창문/); },
        kill: () => { take(T, A, /식칼/); for (let i = 0; i < 8 && T.S.p[B].alive; i++) { T.do(A, /에게 사용 — 찌른다/); if (T.S.req) T.answer(B, 'accept'); } },
        blood: () => { take(T, A, /식칼/); T.do(A, /나에게 사용 — 찌른다/); },
        cut: () => { take(T, A, /식칼/); T.do(A, /내 신체를 자른다/, { part: 'lhand' }); if (T.S.scene) T.raw(A, { t: 'sceneEnd' }); },
        bind: () => { take(T, A, /밧줄/); T.do(A, /싸우기|제압/); T.do(A, /묶는다/); },
        kiss: () => T.do(A, /^키스$/),
        sleep: () => { T.do(B, /잠들기/); } };
      go[s.ev]();
      finish(T, 2);
    } else { for (let d = 0; d < s.dl + 1 && !T.S.w.open && T.S.phase === 'play'; d++) { T.do('p1', /밤새 버티기/); T.do('p2', /밤새 버티기/); } T.exit(); T.ending(); }
  },
};
const types = { sexDecline: 'sex', offerKill: 'offer' };
for (const k of Object.keys(R)) {
  if (only && only !== k) continue;
  const T = game(types[k] || k, { rating: RATING, rp: RP });
  try { R[k](T); } catch (e) { T.bad.push('예외: ' + e.stack); }
  T.print(who ? [who] : undefined);
}
