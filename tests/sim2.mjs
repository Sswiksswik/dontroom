import * as E from '../js/engine.js';
import { buildEndings } from '../js/endings.js';
let now = 1e6;
const prof = (name, kg) => ({ name, age: 25, height: 170, kg, job: 'x', origin: name+'의 방', hpPt: 7, mpPt: 7, lkPt: 6 });
function mk(type) {
  let S = E.newRoomState('ABCDE', { fast: true });
  const L = [];
  const act = (pid, a) => { const r = E.reduce(S, pid, a, now); S = r.S; L.push(...r.logs.filter(l=>l.t!=='fx')); if (r.err) L.push({t:'ERR',text:r.err}); return r; };
  act('p2',{t:'join'}); act('p1',{t:'profile',d:prof('가윤',52)}); act('p2',{t:'profile',d:prof('도현',78),force:type});
  if (S.room.type==='offer'){act('p1',{t:'secret',text:'a'});act('p2',{t:'secret',text:'b'});}
  act('p1',{t:'ready'}); act('p2',{t:'ready'});
  return { get S(){return S}, set S(v){S=v}, act, L, adv:(ms)=>{now+=ms; act('p1',{t:'tick'});} };
}
const show = (c, title) => { console.log('\n#### '+title); for (const l of c.L) console.log(' ', l.t, l.to||'', l.text); c.L.length=0; };
// 1) 멘탈 붕괴 → 날뜀 → 진정 실패/성공
{ const c = mk('wound'); c.L.length=0; const s=c.S; s.p.p2.mp=3; c.S=s; c.act('p1',{t:'phys',kind:'hit'}); for(let i=0;i<4;i++) c.adv(13000); c.act('p1',{t:'phys',kind:'calm'}); show(c,'붕괴/진정'); console.log('p2 broken',c.S.p.p2.broken,'calmed',c.S.p.p2.calmed,'day',c.S.day); c.act('p1',{t:'sleep'}); console.log('after sleep day',c.S.day,'p2 mp',c.S.p.p2.mp,'broken',c.S.p.p2.broken); }
// 2) 문 부수기 → 먼저 나가기
{ const c = mk('truth'); for (let d=0; d<2; d++){ c.act('p1',{t:'sleep'}); c.act('p2',{t:'sleep'}); } c.L.length=0; const ex = c.S.w.cab.find(i=>c.S.it[i].k==='ext'); c.act('p1',{t:'take',from:'cab',iid:ex}); for(let i=0;i<4;i++) c.act('p1',{t:'doorBreak'}); console.log('doorPick',c.S.w.doorPick); c.act('p2',{t:'doorFirst',who:'p2'}); show(c,'문 함정'); console.log('p2 zone',c.S.p.p2.zone,'hp',c.S.p.p2.hp); }
// 3) 창문 → 열린 결말 (한 명) / 남은 사람 계속
{ const c = mk('stab'); c.act('p1',{t:'sleep'}); c.act('p2',{t:'sleep'}); c.L.length=0; for(let i=0;i<6;i++) c.act('p1',{t:'winBreak'}); c.act('p1',{t:'exitWindow'}); show(c,'창문'); console.log('phase',c.S.phase); c.act('p2',{t:'exitWindow'}); console.log('phase',c.S.phase); for (const e of buildEndings(c.S)) console.log('['+e.title+']\n'+e.text); }
// 4) 수류탄 던지기 / 구속
{ const c = mk('useall'); c.L.length=0; const s=c.S; const g=Object.keys(s.it).find(i=>s.it[i].k==='grenade'); if(g){ s.w.table=s.w.table.filter(x=>x!==g); s.p.p1.inv.push(g);} else { const id='iX'; s.it[id]={k:'grenade'}; s.p.p1.inv.push(id);} c.S=s; const gid=c.S.p.p1.inv[0]; c.act('p1',{t:'bomb',iid:gid,mode:'throwAt'}); show(c,'수류탄'); }
{ const c = mk('kill'); c.L.length=0; const rope=c.S.w.table.find(i=>c.S.it[i].k==='rope'); c.act('p1',{t:'take',from:'table',iid:rope}); for(let i=0;i<3 && !(c.S.p.p2.subdued);i++) c.act('p1',{t:'phys',kind:'fight'}); if (c.S.p.p2.subdued?.by==='p1'){ c.act('p1',{t:'bind',iid:rope}); c.act('p2',{t:'struggle'}); c.act('p2',{t:'move',z:'kit'}); } show(c,'싸움/구속'); }
// 5) 무게방: 상대 다리를 들고 체중계
{ const c = mk('weight'); c.L.length=0; const ax=c.S.w.table.find(i=>c.S.it[i].k==='axe'); c.act('p2',{t:'take',from:'table',iid:ax}); c.act('p2',{t:'useSelf',iid:ax,verb:'cut',part:'lleg'}); const leg=c.S.p.p2.inv.find(i=>c.S.it[i].k==='meat'); c.act('p2',{t:'give',iid:leg}); c.act('p1',{t:'move',z:'door'}); c.act('p1',{t:'scale',on:true}); console.log('target',c.S.room.n,'reading',E.scaleReading(c.S)); c.act('p1',{t:'exitDoor'}); show(c,'무게'); console.log('p1 out',c.S.p.p1.out); }
// 6) 고기방 + 피방 짜내기
{ const c = mk('blood'); c.L.length=0; const sc=c.S.w.table.find(i=>c.S.it[i].k==='scalpel'); const ax='iAX'; const s=c.S; s.it[ax]={k:'axe'}; s.p.p1.inv.push(ax); c.S=s; c.act('p1',{t:'useSelf',iid:ax,verb:'cut',part:'rarm'}); const arm=c.S.p.p1.inv.find(i=>c.S.it[i].k==='meat'); c.act('p1',{t:'move',z:'door'}); c.act('p1',{t:'draw',iid:arm,src:'part'}); show(c,'피 짜내기'); console.log(E.itemName(c.S,arm,'p1'), c.S.w.blood,'/',c.S.room.need); }
