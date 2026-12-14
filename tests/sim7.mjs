import * as E from '../js/engine.js';
let now=1e6, S; const L=[];
const act=(pid,a)=>{const r=E.reduce(S,pid,a,now);S=r.S;L.push(...r.logs.filter(l=>l.t!=='fx'));if(r.err)L.push({t:'ERR',text:r.err});};
const prof=(n,kg,lk)=>({name:n,age:25,height:170,kg,job:'x',origin:'집',hpPt:7,mpPt:13-lk+0,lkPt:lk});
S=E.newRoomState('AAAAA',{}); act('p2',{t:'join'});act('p1',{t:'profile',d:{...prof('가윤',50,10),hpPt:5,mpPt:5}});act('p2',{t:'profile',d:{...prof('도현',70,3),hpPt:7,mpPt:10},force:'wound'});act('p1',{t:'ready'});act('p2',{t:'ready'}); L.length=0;
for (const k of ['egg','potato','kimchi']) { const id='x'+k; S.it[id]={k}; S.p.p1.inv.push(id); }
S.it.kn={k:'knife'}; S.p.p1.inv.push('kn');
act('p1',{t:'cook',iids:['xegg','xpotato']}); act('p1',{t:'cook',iids:['xkimchi']});
S.p.p2.hp=5; act('p1',{t:'phys',kind:'hit'}); console.log('p2 alive', S.p.p2.alive, S.p.p2.hp);
S.p.p2.mp=3; S.p.p2.did={}; act('p1',{t:'phys',kind:'hit'});
for (let i=0;i<3;i++) act('p1',{t:'phys',kind:'fight'});
for (const l of L) console.log(' ',l.t,l.text);
