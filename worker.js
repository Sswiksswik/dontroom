// cantroom 워커: 파일은 그대로 서빙하고, 하루 한 번 오래 안 쓴 방을 지운다.
// 지우려면 Cloudflare 대시보드 → Workers → cantroom → 설정 → 변수 및 비밀에
//   FIREBASE_SECRET (Firebase 콘솔 → 프로젝트 설정 → 서비스 계정 → 데이터베이스 비밀번호) 를 넣어야 한다. 없으면 아무것도 지우지 않는다.
const DB = 'https://dontroom-default-rtdb.asia-southeast1.firebasedatabase.app';
const KEEP_MS = 3 * 24 * 60 * 60 * 1000; // 마지막으로 움직인 지 3일 지난 방 (하루 최대 200개씩)

export default {
  fetch(req, env) { return env.ASSETS.fetch(req); },
  async scheduled(ev, env, ctx) { ctx.waitUntil(cleanup(env)); },
};

async function cleanup(env) {
  const key = env.FIREBASE_SECRET; if (!key) return;
  const cut = Date.now() - KEEP_MS, auth = `auth=${encodeURIComponent(key)}`;
  // 마지막으로 움직인 때(at)가 오래된 방부터 200개 (시간 기록이 없는 옛 방도 여기 포함된다)
  const r = await fetch(`${DB}/rooms.json?orderBy=%22at%22&endAt=${cut}&limitToFirst=200&${auth}`);
  if (!r.ok) { console.log('방 목록 실패', r.status, await r.text()); return; }
  const rooms = (await r.json()) || {};
  const dead = {};
  for (const [c, v] of Object.entries(rooms)) {
    const last = Math.max(Number(v && v.at) || 0, Number(v && v.state && v.state.created) || 0);
    if (last < cut) dead[c] = null; // 시간 기록이 없어도 만든 지 3일 안 된 방은 남긴다
  }
  const n = Object.keys(dead).length; if (!n) return;
  await fetch(`${DB}/rooms.json?${auth}`, { method: 'PATCH', body: JSON.stringify(dead) });
  console.log(`지운 방 ${n}개`);
}
