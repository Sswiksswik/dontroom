import * as E from '../js/engine.js';
let now=1e6, S; const L=[];
const act=(pid,a)=>{let r=E.reduce(S,pid,a,now);S=r.S;L.push(...r.logs.filter(l=>l.t!=='fx'));if(r.err)L.push({t:'ERR',text:pid+' '+JSON.stringify(a)+' '+r.err}); if (S.scene && a.t!=='sceneEnd'){ r=E.reduce(S,pid,{t:'sceneEnd'},now); S=r.S; L.push(...r.logs.filter(l=>l.t!=='fx')); }};
const prof=(n,kg)=>({name:n,age:25,height:170,kg,job:'x',origin:'집',hpPt:7,mpPt:7,lkPt:6});
const start=(t)=>{S=E.newRoomState('AAAAA',{fast:false}); act('p2',{t:'join'});act('p1',{t:'profile',d:prof('가윤',50)});act('p2',{t:'profile',d:prof('도현',70),force:t});act('p1',{t:'ready'});act('p2',{t:'ready'}); L.length=0;};
const show=(h)=>{console.log('### '+h); for (const l of L) console.log(' ',l.t,l.to||'',l.text); L.length=0;};
// 창문 걷기
start('sex'); act('p1',{t:'sleep'}); act('p2',{t:'sleep'}); L.length=0;
for(let i=0;i<5;i++) act('p1',{t:'winBreak'}); act('p1',{t:'exitWindow'}); for(let i=0;i<3;i++) act('p1',{t:'walkOn'}); act('p2',{t:'phys',kind:'hug'}); act('p1',{t:'walkBack'}); act('p1',{t:'exitWindow'}); for(let i=0;i<10;i++) act('p1',{t:'walkOn'}); show('창문'); console.log('p1 out', S.p.p1.out, 'mp', S.p.p1.mp);
// 흰 공간
start('truth'); for(let d=0;d<2;d++){act('p1',{t:'sleep'});act('p2',{t:'sleep'});} L.length=0;
for(let i=0;i<6;i++) act('p1',{t:'doorBreak'}); act('p2',{t:'doorFirst',who:'p1'}); console.log('away', S.p.p1.away, S.p.p1.zone);
if (S.p.p1.away==='void'){ for(let i=0;i<8;i++) act('p1',{t:'voidMove',dir:'right'}); console.log('void', JSON.stringify(S.p.p1.void)); for(let i=0;i<5;i++) act('p1',{t:'voidBack'}); console.log('back zone', S.p.p1.zone, 'mp', S.p.p1.mp); }
show('문');
// 억지로
start('sex'); act('p1',{t:'sexAsk'}); act('p2',{t:'respond',id:S.req.id,ans:'decline'}); act('p1',{t:'phys',kind:'force'}); show('억지로'); console.log('cond', S.w.cond, 'p2 mp', S.p.p2.mp);
// 열쇠, 카메라, 술
start('kiss'); const keys=S.w.side.find(i=>S.it[i].k==='keys'), cam=S.w.side.find(i=>S.it[i].k==='camera'); act('p1',{t:'take',from:'side',iid:keys}); act('p1',{t:'take',from:'side',iid:cam}); for(let i=0;i<7;i++) act('p1',{t:'tryKey'}); act('p1',{t:'photo',iid:cam,who:'other'});
const alc=S.w.store.find(i=>['beer','wine','whiskey','makgeolli','soju'].includes(S.it[i].k)); act('p1',{t:'take',from:'store',iid:alc}); act('p1',{t:'eat',iid:alc}); show('열쇠/카메라/술'); console.log('drunk', S.p.p1.drunk);
