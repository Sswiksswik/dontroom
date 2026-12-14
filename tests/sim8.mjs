import * as E from '../js/engine.js';
let now=1e6, S; const L=[];
const act=(pid,a)=>{const r=E.reduce(S,pid,a,now);S=r.S;L.push(...r.logs.filter(l=>l.t!=='fx'));if(r.err)L.push({t:'ERR',text:r.err});};
const prof=(n,kg)=>({name:n,age:25,height:170,kg,job:'x',origin:'집',hpPt:7,mpPt:7,lkPt:6});
S=E.newRoomState('AAAAA',{}); act('p2',{t:'join'});act('p1',{t:'profile',d:prof('가윤',50)});act('p2',{t:'profile',d:prof('도현',70),force:'kiss'});act('p1',{t:'ready'});act('p2',{t:'ready'}); L.length=0;
console.log('store:', S.w.store.map(i=>S.it[i].k).join(','));
S.it.kn={k:'knife'}; S.p.p1.inv.push('kn');
const combos=[['ham','kimchi','rice'],['ramen'],['egg','ramen','kimchi'],['ham','kimchi','tofu'],['bread','cheese']];
for (const c of combos){ const ids=c.map((k,i)=>{const id='c'+k+i; S.it[id]={k}; S.p.p1.inv.push(id); return id;}); act('p1',{t:'cook',iids:ids}); const d=S.p.p1.inv[S.p.p1.inv.length-1]; act('p1',{t:'eat',iid:d}); }
for (const l of L) console.log(' ',l.t,l.text);
