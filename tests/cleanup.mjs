// 정리 워커 검사: 가짜 Firebase로 roomAt 방식 정리를 돌려 본다. node tests/cleanup.mjs
const now = Date.now(), day = 864e5;
const db = { rooms: { AAAAA: { at: now - 5 * day, state: { created: now - 9 * day } }, BBBBB: { at: now, state: {} }, CCCCC: { state: { created: now - 10 * day } }, DDDDD: { state: { created: now - day } } }, roomAt: { AAAAA: now - 5 * day, BBBBB: now } };
const calls = [];
globalThis.fetch = async (url, opt = {}) => {
  const u = new URL(url); calls.push((opt.method || 'GET') + ' ' + u.pathname + u.search.replace(/auth=[^&]+/, 'auth=*'));
  const path = u.pathname.replace(/^\//, '').replace(/\.json$/, '').split('/').filter(Boolean);
  if (opt.method === 'PATCH') { const p = JSON.parse(opt.body); for (const [k, v] of Object.entries(p)) { const ks = k.split('/'); let o = db; for (const x of ks.slice(0, -1)) o = o[x] ??= {}; if (v === null) delete o[ks.at(-1)]; else o[ks.at(-1)] = v; } return new Response('{}'); }
  let o = db; for (const x of path) o = o?.[x];
  const q = u.searchParams;
  if (q.get('shallow')) o = o ? Object.fromEntries(Object.keys(o).map((k) => [k, true])) : null;
  if (q.get('orderBy') === '"$value"') { const end = +q.get('endAt'); o = Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v <= end)); }
  return new Response(JSON.stringify(o ?? null));
};
const w = (await import('../worker.js')).default;
let p; await w.scheduled({}, { FIREBASE_SECRET: 'x' }, { waitUntil: (x) => (p = x) }); await p;
console.log(calls.join('\n')); console.log(JSON.stringify(db));
