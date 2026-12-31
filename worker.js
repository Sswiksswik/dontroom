// cantroom 워커: 파일은 그대로 서빙하고, 하루 한 번 오래 안 쓴 방을 지운다.
// 지우려면 Cloudflare 대시보드 → Workers → cantroom → 설정 → 변수 및 비밀에
//   FIREBASE_SECRET (Firebase 콘솔 → 프로젝트 설정 → 서비스 계정 → 데이터베이스 비밀번호) 를 넣어야 한다. 없으면 아무것도 지우지 않는다.
// 무료 요금제는 한 번에 CPU 10ms까지라서, 방 내용 전체가 아니라 roomAt(방 코드 → 마지막 시각, 숫자만)만 읽는다.
const DB = 'https://dontroom-default-rtdb.asia-southeast1.firebasedatabase.app';
const KEEP_MS = 3 * 24 * 60 * 60 * 1000; // 마지막으로 움직인 지 3일 지난 방
const OLD_PER_RUN = 20; // roomAt이 생기기 전의 옛 방은 하루 20개씩만 살펴본다 (무료 요금제 외부 요청 50개 제한)

export default {
  fetch(req, env) { return env.ASSETS.fetch(req); },
  async scheduled(ev, env, ctx) { ctx.waitUntil(cleanup(env)); },
};

async function getJson(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return (await r.json()) || {}; }

async function cleanup(env) {
  const key = env.FIREBASE_SECRET; if (!key) return;
  const cut = Date.now() - KEEP_MS, auth = `auth=${encodeURIComponent(key)}`;
  const patch = {};
  try {
    // 1) 마지막으로 움직인 지 3일 지난 방 (최대 200개)
    const stale = await getJson(`${DB}/roomAt.json?orderBy=%22$value%22&endAt=${cut}&limitToFirst=200&${auth}`);
    for (const c of Object.keys(stale)) { patch[`rooms/${c}`] = null; patch[`roomAt/${c}`] = null; }
    // 2) roomAt이 없는 옛 방: 코드 목록만 받아서(shallow) 몇 개씩 나이를 확인하고, 남길 방은 roomAt에 올려 둔다
    const rooms = await getJson(`${DB}/rooms.json?shallow=true&${auth}`);
    const known = await getJson(`${DB}/roomAt.json?shallow=true&${auth}`);
    const old = Object.keys(rooms).filter((c) => !known[c]).slice(0, OLD_PER_RUN);
    for (const c of old) {
      const [at, created] = await Promise.all([getJson(`${DB}/rooms/${c}/at.json?${auth}`), getJson(`${DB}/rooms/${c}/state/created.json?${auth}`)]);
      const last = Math.max(Number(at) || 0, Number(created) || 0);
      if (last < cut) patch[`rooms/${c}`] = null; else patch[`roomAt/${c}`] = last;
    }
  } catch (e) { console.log('방 목록 실패', String(e)); }
  const n = Object.keys(patch).filter((k) => k.startsWith('rooms/')).length;
  if (!Object.keys(patch).length) return;
  const r = await fetch(`${DB}/.json?${auth}`, { method: 'PATCH', body: JSON.stringify(patch) });
  console.log(r.ok ? `지운 방 ${n}개` : `지우기 실패 ${r.status} ${await r.text()}`);
}
