import * as E from '../js/engine.js';
import { ROOM_KEYS } from '../js/data.js';
let now = 1_000_000;
const prof = (name, kg) => ({ name, age: 25, height: 170, kg, job: '회사원', origin: name==='가윤'?'편의점':'버스 정류장', hpPt: 7, mpPt: 7, lkPt: 6 });
function run(type, script) {
  let S = E.newRoomState('ABCDE', { showStats: true, fast: true });
  const all = [];
  const act = (pid, a) => { const r = E.reduce(S, pid, a, now); S = r.S; all.push(...r.logs); if (r.err) all.push({ t: 'ERR', text: pid + ' ' + JSON.stringify(a) + ' → ' + r.err }); return r; };
  act('p2', { t: 'join' });
  act('p1', { t: 'profile', d: prof('가윤', 52) });
  act('p2', { t: 'profile', d: prof('도현', 78), force: type });
  if (S.room.type === 'betray') act(S.room.A, { t: 'betrayPick', opt: 'protect' });
  if (S.room.type === 'offer') { act('p1', { t: 'secret', text: '엄마' }); act('p2', { t: 'secret', text: '가윤' }); }
  act('p1', { t: 'ready' }); act('p2', { t: 'ready' });
  script({ get S() { return S; }, act, adv: (ms) => { now += ms; act('p1', { t: 'tick' }); } });
  const errs = all.filter(l => l.t === 'ERR');
  return { S, all, errs };
}
const T = {};
T.sex = (c) => { c.act('p1', { t: 'move', z: 'bed' }); c.act('p1', { t: 'sexAsk' }); const r = c.S.req; c.act('p2', { t: 'respond', id: r.id, ans: 'accept' }); c.act('p1', { t: 'feel', c: 'great' }); c.act('p2', { t: 'feel', c: 'gross' }); c.act('p1', { t: 'sleep' }); c.act('p2', { t: 'sleep' }); c.act('p1', { t: 'move', z: 'door' }); c.act('p1', { t: 'exitDoor' }); c.act('p2', { t: 'exitDoor' }); };
T.kill = (c) => { const S=c.S; const kn = S.w.table.find(i=>S.it[i].k==='knife'); c.act('p1',{t:'take',from:'table',iid:kn}); for(let i=0;i<12 && S.p.p2.alive;i++){ c.act('p1',{t:'attack',iid:kn}); } c.adv(70000); c.act('p1',{t:'exitDoor'}); };
T.eatall = (c) => { const S=c.S; for (const i of [...S.w.table]) c.act(i.length%2?'p1':'p2',{t:'eatTable',iid:i}); for(let k=0;k<4;k++) c.adv(30000); if (c.S.p.p1.alive) c.act('p1',{t:'exitDoor'}); if (c.S.p.p2.alive) c.act('p2',{t:'exitDoor'}); };
T.weight = (c) => { const S=c.S; const ax = S.w.table.find(i=>S.it[i].k==='axe'); c.act('p2',{t:'take',from:'table',iid:ax}); c.act('p2',{t:'useSelf',iid:ax,verb:'cut',part:'rleg'}); c.act('p2',{t:'useSelf',iid:ax,verb:'cut',part:'lleg'}); c.act('p1',{t:'move',z:'bath'}); const kit=c.S.w.bcab.find(i=>c.S.it[i].k==='kit'); c.act('p1',{t:'take',from:'bcab',iid:kit}); c.act('p1',{t:'med',iid:kit,tgt:'other'}); c.S.p.p2.bleed=0; c.act('p2',{t:'drop',iid:ax}); for (const i of [...c.S.p.p2.inv]) c.act('p2',{t:'drop',iid:i}); c.act('p1',{t:'phys',kind:'carry'}); c.act('p1',{t:'move',z:'door'}); c.act('p1',{t:'scale',on:true}); console.log('   target',c.S.room.n,'reading',E.scaleReading(c.S), 'p2 zone', c.S.p.p2.zone); c.act('p1',{t:'exitDoor'}); };
T.blood = (c) => { const S=c.S; const set = S.w.table.find(i=>S.it[i].k==='bloodset'); c.act('p1',{t:'take',from:'table',iid:set}); c.act('p1',{t:'move',z:'door'}); for(let i=0;i<12 && !c.S.w.cond && c.S.p.p1.alive;i++) c.act('p1',{t:'draw',iid:set,src:'self'}); };
T.memory = (c) => { c.act('p1',{t:'move',z:'door'}); c.act('p1',{t:'offerMem'}); c.adv(61000); c.act('p2',{t:'offerMem'}); };
T.offer = (c) => { c.act('p1',{t:'offer'}); c.act('p2',{t:'offer'}); };
T.surgery = (c) => { const S=c.S; const k = S.w.table.find(i=>S.it[i].k==='surgkit'); const doc = E.other(S.room.patient); c.act(doc,{t:'take',from:'table',iid:k}); for(let i=0;i<8;i++){ const kk=c.S.p[doc].inv.find(x=>c.S.it[x]?.k==='surgkit'); if(!kk||c.S.w.cond) break; c.act(doc,{t:'surgery',iid:kk}); } };
T.useall = (c) => { const S=c.S; for (const i of [...S.w.useSet]) { c.act('p1',{t:'take',from:'table',iid:i}); } for (const i of [...S.w.useSet]) { const k=S.it[i]?.k; if(!c.S.p.p1.inv.includes(i)) continue; const K2=c.S.it[i]; const kind = ['grenade','pipebomb','dynamite','molotov','flash','butane'].includes(K2.k)?'bomb':null; if(kind) c.act('p1',{t:'bomb',iid:i,mode:'throwAt'}); else { c.act('p1',{t:'usePartner',iid:i,verb:['bandage','candy','perfume','lipbalm','water'].includes(K2.k)?'help':'shoot'}); const r=c.S.req; if(r) c.act('p2',{t:'respond',id:r.id,ans:'accept',part:'larm'}); } } };
T.kiss = (c) => { for (let d=0; d<6 && !c.S.w.cond; d++) { c.act('p1',{t:'phys',kind:'kiss'}); c.act('p2',{t:'feel',c:'happy'}); c.act('p1',{t:'sleep'}); c.act('p2',{t:'sleep'}); } };
T.meat = (c) => { const S=c.S; const saw = S.w.table.find(i=>S.it[i].k==='saw'); c.act('p1',{t:'take',from:'table',iid:saw}); c.act('p1',{t:'usePartner',iid:saw,verb:'cut'}); const r=c.S.req; c.act('p2',{t:'respond',id:r.id,ans:'resist'}); };
T.treat = (c) => { c.act('p1',{t:'move',z:'bath'}); const kit=c.S.w.bcab.find(i=>c.S.it[i].k==='kit'); c.act('p1',{t:'take',from:'bcab',iid:kit}); c.act('p1',{t:'med',iid:kit,tgt:'self'}); for(let k=0;k<3;k++) c.adv(30000); };
T.nosleep = (c) => { for (let d=0; d<3; d++) { c.act('p1',{t:'vigil'}); c.act('p2',{t:'vigil'}); } };
T.truth = (c) => { c.act('p1',{t:'lie'}); c.act('p1',{t:'sleep'}); c.act('p2',{t:'sleep'}); c.act('p1',{t:'sleep'}); c.act('p2',{t:'sleep'}); };
T.wound = (c) => { for (let i=0;i<7;i++) c.act('p1',{t:'phys',kind:'hit'}); };
T.stab = (c) => { const S=c.S; const b=S.w.table[0]; c.act('p1',{t:'take',from:'table',iid:b}); c.act('p1',{t:'attack',iid:b}); };
T.betray = (c) => { const S=c.S; const B=E.other(S.room.A); c.act(B,{t:'take',from:'cab',iid:S.w.cab[0]}); c.act(B,{t:'useSelf',iid:c.S.p[B].inv[0],verb:'stab',part:'larm'}); };
T.diff = (c) => { c.act('p1',{t:'phys',kind:'fight'}); };
for (const type of ROOM_KEYS) {
  const f = T[type] || (() => {});
  const { S, all, errs } = run(type, f);
  const cond = S.w.cond, phase = S.phase;
  console.log(`== ${type.padEnd(8)} out1=${S.p.p1.out?.via||"-"} out2=${S.p.p2.out?.via||"-"} W=${S.w.W||"-"} cond=${cond} open=${!!S.w.open} phase=${phase} day=${S.day} p1hp=${S.p.p1.hp}/${S.p.p1.hpMax} p2hp=${S.p.p2.hp}/${S.p.p2.hpMax} ${errs.length? 'ERRS:'+errs.map(e=>e.text).join(' | '):''}`);
  if (process.argv[2]===type) for (const l of all) console.log('  ', l.t, l.to||'', l.text||l.fx||'');
}
