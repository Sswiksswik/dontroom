// 0못방 — 규칙 엔진
// reduce(state, pid, action, now) → { S, logs }
// 상태는 순수 JSON (Firebase 저장용). 배열이 비면 Firebase가 지우므로 norm()으로 복구한다.

import {
  K, PARTS, PART_KEYS, SMALL_PARTS, C, INV_MAX, DAY_MIN, REQ_SEC, ROOMS, ROOM_KEYS, DIFF_SETS, BETRAY_OPTS, MEMORIES,
  TV, TV_MP, WINDOW, WINDOW_NIGHT, WALK, PHONE_RX, READS, RADIO, RECIPES, dishName, DOOR_TXT, WINDOW_STURDY, BLADES, STAB_BLADES, BLUNTS, GUNS, BOMBS,
  RATINGS, ROOM_RATING, DIFF_R15, DIFF_R19,
} from './data.js?v=20261231173510';

// ── 유틸 ────────────────────────────────────────────────────────────
export const PIDS = ['p1', 'p2'];
export const other = (pid) => (pid === 'p1' ? 'p2' : 'p1');
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = (v) => Math.round(v * 10) / 10;

export function josa(w, j) {
  const pairs = { '을': ['을', '를'], '이': ['이', '가'], '은': ['은', '는'], '과': ['과', '와'], '아': ['아', '야'], '으로': ['으로', '로'] };
  const p = pairs[j]; if (!p || !w) return (w || '') + j;
  const core = String(w).replace(/\s*\([^()]*\)$/, '') || String(w); // '향수 (5)', '리볼버(권총)' → 괄호 앞 낱말 기준
  const c = core.charCodeAt(core.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return w + p[0];
  const jong = (c - 0xac00) % 28;
  if (j === '으로') return w + (jong === 0 || jong === 8 ? '로' : '으로');
  return w + (jong ? p[0] : p[1]);
}

export const luckBonus = (lk) => (lk <= 3 ? -1 : lk <= 5 ? 0 : lk <= 7 ? 1 : lk <= 9 ? 2 : 3);
let LB_SEEN = null; // 이번 행동에서 다이스를 굴린 사람 (중심 잃음 -1은 한 번 쓰면 사라진다)
const lb = (p) => { if (p.offBal && LB_SEEN) LB_SEEN.add(p); return luckBonus(p.lk) - Math.min(3, p.drunk || 0) - (p.offBal ? 1 : 0); }; // 취하면 다이스가 불리해진다
const d10 = () => ri(1, 10);

// 표시용 이름 (기억방 반영)
export function nameOf(S, viewer, pid) {
  const p = S.p[pid]; if (!p) return '???';
  if (viewer === pid) return (p.forgetSelf || (p.lost || []).includes('이름')) ? '???' : p.name;
  const v = S.p[viewer];
  if (v && v.forgetPartner) return '모르는 사람';
  return p.name;
}

// ── 상태 정규화 ──────────────────────────────────────────────────────
export function norm(S) {
  if (!S) return S;
  S.p = S.p || {};
  for (const pid of PIDS) {
    const p = S.p[pid]; if (!p) continue;
    p.inv = p.inv || []; p.cut = p.cut || {}; p.did = p.did || {}; p.lost = p.lost || []; p.seen = p.seen || {};
  }
  S.it = S.it || {};
  S.w = S.w || {};
  const w = S.w;
  for (const k of ['store', 'table', 'floor', 'cab', 'bcab', 'sofa', 'shelf', 'bedside', 'side', 'useSet']) w[k] = w[k] || [];
  w.readUsed = w.readUsed || {};
  w.f = w.f || {}; w.used = w.used || {};
  S.room = S.room || {};
  S.opts = S.opts || {};
  return S;
}

// ── 새 방 ────────────────────────────────────────────────────────────
export function newRoomState(code, opts) {
  return {
    v: 1, code, phase: 'lobby', created: Date.now(),
    opts: { showStats: opts.showStats !== false, fast: !!opts.fast, force: opts.force || null, rel: opts.rel || '처음 보는 사이' },
    p: { p1: { joined: true }, p2: null },
    seq: 0, it: {}, w: {}, room: {}, req: null,
    day: 0, dayStart: 0, spent: 0, tickMin: 0,
  };
}

// ── 컨텍스트 ─────────────────────────────────────────────────────────
function ctx(S, now) {
  const logs = [];
  const G = {
    S, now, logs,
    log(text, extra = {}) { logs.push({ t: 'act', text, ts: now, ...extra }); },
    sys(text, extra = {}) { logs.push({ t: 'sys', text, ts: now, ...extra }); },
    priv(pid, text, extra = {}) { logs.push({ t: 'priv', to: pid, text, ts: now, ...extra }); },
    dice(text, extra = {}) { logs.push({ t: 'dice', text, ts: now, ...extra }); },
    fx(name, extra = {}) { logs.push({ t: 'fx', fx: name, ts: now, ...extra }); },
    err: null,
  };
  return G;
}

const newItem = (S, k, extra = {}) => { const id = 'i' + (++S.seq); S.it[id] = { k, ...extra }; return id; };
const kOf = (S, iid) => K[S.it[iid]?.k] || {};
export function itemName(S, iid, viewer) {
  const it = S.it[iid]; if (!it) return '?';
  const k = K[it.k] || {};
  if (it.k === 'body') { const cp = S.p[it.ofPid]; return `${cp ? nameOf(S, viewer, it.ofPid) : '누군가'}의 시신 ${cp ? r1(cp.kg) : '?'}kg`; }
  if (it.k === 'meat') {
    const base = `${it.ofName}의 ${PARTS[it.part]?.n || '몸'} 살덩이`;
    return `${it.drained ? '핏물이 빠진 ' : ''}${it.cooked ? '구운 ' : ''}${base} ${it.kg}kg${it.rot ? ' (썩음)' : ''}`;
  }
  let n = it.name || k.n;
  if (k.t === 'gun') {
    const seen = viewer && S.p[viewer]?.seen?.[iid];
    n = seen ? `${k.n}(${k.sub})` : '총 한 자루';
    if (it.broken) n += ' (고장)';
  }
  if (k.t === 'ammo') n = `탄약 상자`;
  if (k.uses && it.uses != null) n += ` (${it.uses})`;
  if (it.rot) n += ' (썩음)';
  if (it.k === 'chain') n = it.cuffs ? '수갑 달린 쇠사슬' : '쇠사슬';
  if (it.k === 'photo') n = `${it.ofName}의 사진`;
  return n;
}

// ── 플레이어 상태 판단 ─────────────────────────────────────────────────
export const active = (p) => p && p.alive && !p.out;
// 제압(붙잡힘): 잡은 사람이 깨어서 같은 곳에 있는 동안만 유지. 잡힌 사람은 대화 말고는 아무것도 못 한다
export const heldBy = (S, p) => { const h = p && p.subdued; if (!h || !h.hold) return null; const by = S.p[h.by]; return by && active(by) && !by.sleep && !by.broken && by.zone === p.zone ? h.by : null; };
const incap = (p) => !p || !p.alive || p.sleep || p.bound || p.broken || !!(p.subdued && p.subdued.hold);
export function canAct(S, pid) {
  const p = S.p[pid];
  return S.phase === 'play' && active(p) && !p.sleep && !p.bound && !p.broken;
}
export function gameMinute(S, now) {
  const len = S.opts.fast ? 60000 : 900000;
  const t = (S.freeze && S.freeze.at) || now;
  return (t - S.dayStart) / len * DAY_MIN + S.spent;
}
export const frozen = (S) => !!(S.freeze && S.freeze.at);
function freezeOn(G, why) {
  const S = G.S; S.freeze = S.freeze || {};
  if (!S.freeze.at) S.freeze.at = G.now;
  S.freeze.r = { ...(S.freeze.r || {}), [why]: 1 };
}
function freezeOff(G, why) {
  const S = G.S; if (!S.freeze || !S.freeze.at) return;
  const r = { ...(S.freeze.r || {}) }; delete r[why];
  if (Object.keys(r).length) { S.freeze.r = r; return; }
  const d = G.now - S.freeze.at;
  S.dayStart += d; if (S.req) S.req.until += d;
  S.freeze = null;
}
const once = (p, key) => { if (p.did[key]) return false; p.did[key] = 1; return true; };

function addMp(G, p, v, key) {
  if (v > 0 && key && !once(p, key)) return 0;
  const before = p.mp;
  p.mp = clamp(Math.round(p.mp + v), 0, p.mpMax);
  if (p.void && p.void.caught && !p.void.mad && p.mp < 1) { p.mp = 1; return p.mp - before; }
  if (p.away === 'window' && p.mp < 1) { p.mp = 1; return p.mp - before; } // 창밖에서는 무너지지 않는다(날뛸 상대도 없고 움직일 수 없게 되면 갇힌다)
  if (p.mp <= 0 && before > 0 && p.alive) {
    if (!p.did.mindRoll) {
      p.did.mindRoll = 1;
      const r = d10(), b = lb(p);
      G.dice(`${p.name} 정신 버티기 (하루 한 번): 1d10=${r}${fmtB(b)} → ${r + b} · ${r + b >= 7 ? '성공' : '실패'} (7 이상)`);
      if (r + b >= 7) { p.mp = 1; G.priv(pidOf(G.S, p), '무너지기 직전에 겨우 정신을 붙잡았다.', { warn: true }); return p.mp - before; }
    }
    breakMind(G, p);
  }
  return p.mp - before;
}
function addHp(p, v) { p.hp = clamp(Math.round(p.hp + v), 0, p.hpMax); }

function pidOf(S, p) { return S.p.p1 === p ? 'p1' : 'p2'; }

// ── 피해 / 사망 ────────────────────────────────────────────────────────
// 바닥 흔적(핏자국): 피 나는 상처가 생긴 자리, 피 흘리며 걸은 길, 피 흘린 시신을 업고 간 길
const TR_Z = ['bed', 'door', 'liv', 'bath', 'kit'];
function trace(S, e) {
  if (e.z && !TR_Z.includes(e.z)) return; if (e.from && (!TR_Z.includes(e.from) || !TR_Z.includes(e.to))) return;
  const tr = S.w.tr || (S.w.tr = []);
  if (e.k === 'pool' && tr.some((x) => x.k === 'pool' && x.z === e.z && (x.big || !e.big))) return;
  tr.push(e); if (tr.length > 80) tr.shift();
}
function hurt(G, tgtPid, amt, o = {}) {
  const S = G.S, p = S.p[tgtPid]; if (!p || !p.alive) return;
  amt = Math.max(0, Math.round(amt));
  if (p.away === 'void' && !voidHopeless(S, tgtPid) && amt >= p.hp) amt = Math.max(0, p.hp - 1);
  if (amt > 0 && p.sleep && !(o.cause === 'starve') && !p.calmed) { p.sleep = false; p.sedated = 0; p.wakeAt = null; G.log(`${josa(p.name, '이')} 고통에 잠에서 깼다.`); }
  p.hp = Math.max(0, p.hp - amt);
  if (o.by && o.by !== tgtPid && amt > 0) p.lastHurtBy = { by: o.by, day: S.day }; // 그날 다친 끝에 굶주림·출혈로 죽으면 그 사람이 죽인 것
  if (p.hp <= 0 && !p.deathRolled) {
    p.deathRolled = 1;
    const r = d10(), b = lb(p);
    G.dice(`${p.name} 죽음 버티기 (한 판에 한 번): 1d10=${r}${fmtB(b)} → ${r + b} · ${r + b >= 7 ? '성공' : '실패'} (7 이상)`);
    if (r + b >= 7) { p.hp = 1; G.log(`${josa(p.name, '이')} 쓰러지기 직전에 이를 악물고 버텼다.`, { big: true }); }
  }
  if (o.bleed && p.alive) { S.w.f.bledAny = 1; trace(S, { k: 'pool', z: p.zone }); p.bleed = (p.bleed || 0) + o.bleed; if (o.by && o.by !== tgtPid) p.bleedBy = o.by; }
  if (o.by && o.by !== tgtPid && amt > 0) {
    S.w.f.hurt = S.w.f.hurt || {};
    S.w.f.hurt[`${o.by}>${tgtPid}`] = 1;
    S.w.wounds = (S.w.wounds || 0) + 1;
  }
  if (o.by === tgtPid && amt > 0 && o.selfHarm) { S.w.f.selfHarm = S.w.f.selfHarm || {}; S.w.f.selfHarm[tgtPid] = 1; }
  if (o.stab && o.by && o.by !== tgtPid) S.w.f.stab = 1;
  if (p.hp <= 0) die(G, tgtPid, o.cause || 'bleed', o.by);
}

// 혼자 남아 한 번 무너진 뒤에만: 모든 것을 그만둔다 (15세 이상)
export const canQuit = (S, pid) => { const p = S.p[pid]; return S.phase === 'play' && S.rating >= 15 && active(p) && !p.away && !!p.quitOk && PIDS.filter((q) => active(S.p[q])).length === 1; };
function quitAll(G, pid) {
  const S = G.S; if (!canQuit(S, pid)) return (G.err = '지금은 할 수 없습니다.');
  G.priv(pid, '이제 더 버티지 않기로 했다.');
  G.fx('quit');
  die(G, pid, 'quit');
  checkEnd(G);
}
function die(G, pid, cause, by) {
  const S = G.S, p = S.p[pid]; if (!p || !p.alive) return;
  const wasBleed = p.bleed > 0;
  if (!by && ['bleed', 'starve', 'exhaust'].includes(cause)) { const lh = p.lastHurtBy; if (wasBleed && p.bleedBy && p.bleedBy !== pid) by = p.bleedBy; else if (lh && lh.by !== pid && lh.day === S.day) by = lh.by; }
  p.alive = false; p.hp = 0; p.sleep = false; p.broken = false; p.bound = null; p.bleed = 0; p.doom = null;
  p.death = { cause: (by && by !== pid && ['bleed', 'starve', 'exhaust'].includes(cause)) ? 'killed' : cause, by: by || null, day: S.day, zone: p.zone };
  if (wasBleed || ['cut', 'killed', 'explode', 'surgery', 'blood', 'bleed'].includes(p.death.cause)) { p.death.bloody = 1; trace(S, { k: 'pool', z: p.zone, big: 1 }); }
  for (const iid of [...p.inv]) { const it = S.it[iid]; if (it && it.k === 'body' && S.p[it.ofPid]) { S.p[it.ofPid].death.zone = p.zone; S.p[it.ofPid].heldBy = null; p.inv.splice(p.inv.indexOf(iid), 1); delete S.it[iid]; } }
  S.w.f.dead = S.w.f.dead || {}; S.w.f.dead[pid] = { by: by || null };
  if (S.req && (S.req.to === pid || S.req.from === pid)) S.req = null;
  p.onScale = false; unCarry(S, pid);
  G.log(`${josa(p.name, '이')} 숨을 거뒀다.`, { big: true });
  G.fx('death');
  const o = S.p[other(pid)];
  if (active(o) && !o.forgetPartner) addMp(G, o, -40);
}

function unCarry(S, pid) {
  const p = S.p[pid];
  if (p.carrying && S.p[p.carrying]) S.p[p.carrying].carriedBy = null;
  if (p.carriedBy && S.p[p.carriedBy]) S.p[p.carriedBy].carrying = null;
  p.carrying = null; p.carriedBy = null;
}
function breakMind(G, p) {
  if (!p.alive || p.broken) return;
  p.broken = true; p.sleep = false;
  G.S.w.f.mad = 1;
  G.log(`${p.name}의 눈빛이 변했다. 더 이상 말이 통하지 않는다.`, { big: true });
  G.priv(pidOf(G.S, p), '정신이 무너졌다. 이제 행동은 고르지 못하고 대화만 가능하다.', { warn: true });
}

// ── 시간 진행 ─────────────────────────────────────────────────────────
function advance(G) {
  const S = G.S;
  if (S.phase !== 'play' || frozen(S)) return;
  let guard = 0;
  while (S.phase === 'play' && guard++ < 200) {
    const gm = gameMinute(S, G.now);
    if (Math.floor(gm) > S.tickMin && S.tickMin < DAY_MIN) { S.tickMin++; minuteEffects(G); continue; }
    if (gm >= DAY_MIN) { G.sys('시간이 다 됐다. 불이 꺼지고, 밤이 지나간다.'); newDay(G); continue; }
    break;
  }
}

function minuteEffects(G) {
  const S = G.S;
  const M = (S.day - 1) * DAY_MIN + S.tickMin;
  for (const pid of PIDS) {
    const p = S.p[pid]; if (!active(p)) continue;
    if (p.bleed > 0) { S.w.f.bledAny = 1; checkCond(G); }
    if (p.bleed > 0 && !(p.bleedGrace && M < p.bleedGrace)) hurt(G, pid, p.bleed * C.BLEED_PER, { cause: 'bleed', by: p.bleedBy || null });
    if (p.alive && p.away === 'void' && p.void) voidMinute(G, pid, M);
    if (p.alive && p.carrying && S.p[p.carrying] && S.p[p.carrying].carriedBy === pid) hurt(G, pid, 1, { cause: 'exhaust' });
    else if (p.alive && p.inv.some((i) => S.it[i]?.k === 'body')) hurt(G, pid, 1, { cause: 'exhaust' });
    if (p.alive && p.doom && M >= p.doom.at) die(G, pid, p.doom.cause, p.doom.by);
    if (p.alive && p.sleep && p.wakeAt && M >= p.wakeAt && !p.calmed) { p.sleep = false; p.wakeAt = null; p.sedated = 0; G.log(`${josa(p.name, '이')} 약 기운에서 깨어났다. 머리가 무겁다.`); }
  }
  // 멘탈 붕괴: 3분마다 날뜀. 둘 다 무너졌으면 한 번씩 날뛰고 다음 날 멘탈 1로 깸
  const brokenNow = PIDS.filter((pid) => active(S.p[pid]) && S.p[pid].broken && !S.p[pid].calmed && !S.p[pid].away);
  const actNow = PIDS.filter((pid) => active(S.p[pid]));
  if (brokenNow.length >= 1 && brokenNow.length === actNow.length) {
    for (const pid of brokenNow) rampage(G, pid);
    if (S.phase === 'play') { for (const pid of brokenNow) if (active(S.p[pid])) { S.p[pid].calmed = true; S.p[pid].sleep = true; if (actNow.length === 1) S.p[pid].quitOk = 1; } G.sys(brokenNow.length >= 2 ? '둘 다 무너졌다. 시야가 흐려진다…' : '말릴 사람이 없다. 시야가 흐려진다…'); newDay(G); return; }
  } else if (S.tickMin % 3 === 0) for (const pid of brokenNow) rampage(G, pid);
  checkCond(G); checkEnd(G);
}

function newDay(G, opt = {}) {
  const S = G.S;
  S.w.f.sleptAny = 0;
  for (const pid of PIDS) {
    const p = S.p[pid]; if (!active(p)) continue;
    // 굶주림
    if (!p.ate) { p.starve = (p.starve || 0) + 1; const wet = !!p.drank; hurt(G, pid, wet ? C.STARVE_W * (p.starve >= C.STARVE_W_FROM ? C.STARVE_MULT : 1) : C.STARVE * (p.starve >= 3 ? C.STARVE_MULT : 1), { cause: 'starve' }); if (!p.alive) continue; if (wet) G.priv(pid, p.starve >= C.STARVE_W_FROM ? '며칠째 물만 마셨다. 몸이 빠르게 무너진다.' : '하루 종일 물만 마셨다. 배가 등에 붙었다.'); else G.priv(pid, p.starve >= 3 ? '사흘째 아무것도 먹지도 마시지도 못했다. 몸이 빠르게 무너진다.' : '하루 종일 아무것도 먹지 못했다. 힘이 빠진다.'); }
    else p.starve = 0;
    // 수면
    if (p.sleep) { const bl = p.inv.some((i) => S.it[i]?.k === 'blanket'); addHp(p, C.SLEEP_HP + (bl ? 10 : 0)); p.mp = clamp(p.mp + C.SLEEP_MP + (bl ? 3 : 0), 0, p.mpMax); S.w.f.sleptAny = 1; S.w.f.slept = S.w.f.slept || {}; S.w.f.slept[pid] = 1; }
    else if (!p.broken) addMp(G, p, -C.MP_DAY);
    if (p.broken && !p.calmed && p.away) { p.calmed = true; }
    if (p.calmed) { p.broken = false; p.calmed = false; p.mp = Math.max(1, p.mp); if (p.mp < 1) p.mp = 1; p.mp = 1; G.priv(pid, '긴 잠에서 깨어나니 머리가 텅 비어 있다. 그래도 지금은 내가 나다.'); }
    if (p.crash) { addMp(G, p, -p.crash); p.crash = 0; }
    if (p.bleed > 0 && !p.inner) { const r = d10(), b = lb(p); if (r + b >= 6) { p.bleed -= 1; G.priv(pid, `밤사이 피가 조금 굳었다. (자연 지혈 1d10=${r}${fmtB(b)} → ${r + b} 성공)`); } }
    p.ate = false; p.drank = false; p.tapHp = false; p.did = {}; p.sleep = false; p.vigil = false; p.sedated = 0; p.wakeAt = null; p.drunk = 0; p.meatToday = 0; p.subdued = null; p.kissed = false;
  }
  // 부패
  // 부패: 냉장고 있는 판은 3일, 없는 판은 종류별 1~2일. rot 0 은 안 상함. 요리도 상한다.
  const fridge = S.w.storeType === 'fridge';
  for (const [iid, it] of Object.entries(S.it)) {
    const k = K[it.k] || {};
    const perish = it.k === 'meat' || (['food', 'raw', 'drink'].includes(k.t) && k.rot > 0);
    if (!perish) continue;
    it.age = (it.age || 0) + 1;
    const limit = fridge ? 3 : (it.k === 'meat' ? 2 : k.rot);
    if (it.age >= limit) it.rot = 1;
  }
  // 방별 하루 훅
  dayHook(G);
  checkCond(G); // 밤사이 일어난 일(죽음 등)은 그날 아침 문을 연다
  morningLuck(G);
  S.day++; S.dayStart = G.now; S.spent = 0; S.tickMin = 0;
  G.logs.push({ t: 'day', text: `DAY ${S.day}`, ts: G.now });
  G.fx('day');
  if (S.w.cond && !S.w.open && S.w.condDay < S.day) { S.w.open = true; G.log('문 너머에서 철컥, 하고 쇠붙이가 풀리는 소리가 났다.', { big: true }); G.fx('unlock'); }
  if (S.w.morningNote) { G.sys(S.w.morningNote); S.w.morningNote = null; }
  if (S.w.morningBad) { const ev = S.w.morningBad; S.w.morningBad = null; runEvent(G, ev); }
  if (S.day === 2) G.sys('창문이 오늘따라 약해 보인다.');
  if (S.day === 3) G.sys('문틀의 금이 길게 번져 있다.');
  checkCond(G); checkEnd(G);
}

// 아침의 운: 두 사람 행운 평균. 높으면 물건·음식 1~2개, 낮으면 나쁜 일
function morningLuck(G) {
  const S = G.S; const act = PIDS.filter((q) => active(S.p[q])); if (!act.length) return;
  const avg = act.reduce((a, q) => a + lb(S.p[q]), 0) / act.length;
  const r = d10() + Math.round(avg);
  if (r >= 8) {
    const n = r >= 11 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const k = pick(['bread', 'can', 'choco', 'egg', 'ham', 'kimchi', 'apple', 'candle', 'vitamin', 'bandage', 'water', 'cards']);
      const food = ['food', 'raw', 'drink'].includes(K[k].t);
      const id = newItem(S, k, K[k].uses ? { uses: K[k].uses } : {});
      (food ? S.w.store : S.w.floor).push(id);
    }
    S.w.morningNote = n > 1 ? '어제 못 보던 물건이 몇 개 생겼다.' : '어제 못 보던 물건이 하나 생겼다.';
  } else if (r <= 3) {
    S.w.morningBad = pick(['blackout', 'voice', 'tv', 'cold', 'nowater']);
  }
}
function dayHook(G) {
  const S = G.S, R = S.room;
  if (R.type === 'truth' && S.day + 1 >= 3) setCond(G);
  if (R.type === 'diff' && R.truth === 'b') { const set = DIFF_SETS[R.set]; if (set.ev && S.day + 1 >= set.dl && !diffHappened(S, set.ev, R.A, other(R.A))) setCond(G); }
  if (R.type === 'nosleep') { S.w.awake = S.w.f.sleptAny ? 0 : (S.w.awake || 0) + 1; if (S.w.awake >= 2) setCond(G); } // 이틀 밤을 버티면 그날 아침 문이 열린다
  if (R.type === 'memory') {
    for (const pid of PIDS) {
      const p = S.p[pid], o = S.p[other(pid)];
      if (active(p) && p.memOffered && !(o && o.memOffered) && active(o)) loseMemory(G, pid);
    }
  }
}

// ── 조건 ─────────────────────────────────────────────────────────────
function setCond(G, instant) {
  const S = G.S; if (S.w.cond) return;
  S.w.cond = true; S.w.condDay = S.day;
  G.log('벽 안쪽에서 딸깍, 하는 작은 소리가 났다.');
  G.fx('click');
  if (instant) instantEnd(G);
}

// 정보가 다른 방(반대 조합): 그 일이 일어났는가
function diffHappened(S, ev, A, B) {
  const w = S.w, f = w.f, pb = S.p[B];
  switch (ev) {
    case 'door': return !!w.doorBroken;
    case 'win': return !!w.winBroken;
    case 'kill': return !pb.alive;
    case 'blood': return !!f.bledAny;
    case 'cut': return PIDS.some((q) => S.p[q].cut && Object.keys(S.p[q].cut).length > 0);
    case 'bind': return !!(f.boundBy && f.boundBy[B]);
    case 'kiss': return !!f.kissAny;
    case 'sleep': return !!((f.slept && f.slept[B]) || pb.sleep);
  }
  return false;
}
function evalCond(S) {
  const R = S.room, w = S.w, f = w.f;
  const A = R.A, B = A ? other(A) : null;
  const hurtBy = (a, b) => f.hurt && f.hurt[`${a}>${b}`];
  const deadAny = f.dead && Object.keys(f.dead).length > 0;
  switch (R.type) {
    case 'blood': return (w.blood || 0) >= R.need;
    case 'diff': {
      const set = DIFF_SETS[R.set];
      if (set.ev) return R.truth === 'a' && diffHappened(S, set.ev, A, B); // b가 진짜인 경우는 dayHook에서
      if (set.cond === 'bDead') return !S.p[B].alive;
      if (set.cond === 'bHurtsA') return !!hurtBy(B, A);
      if (set.cond === 'bStarve2') return (S.p[B].starve || 0) >= 2;
      if (set.cond === 'aSlept') return !!(f.slept && f.slept[A]);
      return false;
    }
    case 'betray': {
      if (!R.opt) return false;
      switch (R.opt) {
        case 'bothLive': return deadAny;
        case 'unhurt': return !!hurtBy(B, A);
        case 'happy': return S.p[B].tvChoice === 'stay';
        case 'loved': return !!(f.rejected) || !!(f.hit && f.hit[`${B}>${A}`]);
        case 'fed': return !!(f.discardFood && f.discardFood[B]);
        case 'protect': return !!(f.selfHarm && f.selfHarm[B]);
      }
      return false;
    }
    case 'truth': return false; // dayHook에서
    case 'weight': return false; // 개인 관문
    case 'treat': { const al = PIDS.filter((q) => S.p[q].alive); return al.length > 0 && al.every((q) => !(S.p[q].bleed > 0)); }
    case 'offer': { const alive = PIDS.filter((p) => S.p[p] && S.p[p].alive && !S.p[p].out); return alive.length > 0 && alive.every((p) => S.p[p].offered); }
    case 'memory': { const alive = PIDS.filter((p) => S.p[p] && S.p[p].alive && !S.p[p].out); return alive.length > 0 && alive.every((p) => S.p[p].memOffered); }
    case 'useall': {
      // 테이블 위 물건이 전부 '사람에게' 쓰였으면 된다 (누구에게든, 바닥에 던져 둘 다 맞아도 포함)
      const set = w.useSet; if (!set.length) return false;
      return set.every((i) => !!w.used[i]);
    }
    case 'surgery': return !!f.surgeryDone;
    case 'eatall': return !w.table.some((i) => K[S.it[i]?.k]?.t === 'eat');
    case 'kill': return !!(f.dead && Object.entries(f.dead).some(([pid, d]) => d.by && d.by !== pid));
    case 'sex': return !!f.sex;
    case 'stab': return !!f.stab;
    case 'kiss': return (w.kisses || 0) >= R.n;
    case 'nosleep': return (w.awake || 0) >= 2;
    case 'meat': return (w.meatEaten || 0) >= R.n;
    case 'wound': return (w.wounds || 0) >= R.n;
    case 'love': return !!(f.love && f.love.p1 && f.love.p2);
    case 'mad': return !!f.mad;
  }
  return false;
}
function checkCond(G, instant) { if (!G.S.w.cond && G.S.phase === 'play' && evalCond(G.S)) setCond(G, instant); }

function checkEnd(G) {
  const S = G.S; if (S.phase !== 'play') return;
  const anyActive = PIDS.some((pid) => active(S.p[pid]));
  if (!anyActive) endGame(G);
}
function endGame(G) {
  const S = G.S;
  if (!S.w.W) S.w.W = 'W' + ri(1, 3);
  S.phase = 'end'; S.req = null;
  G.logs.push({ t: 'end', text: '끝', ts: G.now });
  G.fx('end');
}
function instantEnd(G) {
  const S = G.S;
  S.w.open = true;
  for (const pid of PIDS) { const p = S.p[pid]; if (active(p)) exitDoor(G, pid, true); }
  endGame(G);
}
function exitDoor(G, pid, forced, carried) {
  const S = G.S, p = S.p[pid]; unCarry(S, pid);
  if (!S.w.W) S.w.W = 'W' + ri(1, 3);
  p.out = { via: 'door', day: S.day }; p.onScale = false; p.sleep = false;
  G.log(carried ? `${josa(p.name, '이')} 업힌 채 문 밖으로 나갔다.` : `${josa(p.name, '이')} 문 밖으로 걸어 나갔다.`, { big: true });
  G.fx('door');
  checkEnd(G);
}

// ── 방 세팅 ───────────────────────────────────────────────────────────
function put(S, where, k, n = 1, extra = {}) { for (let i = 0; i < n; i++) S.w[where].push(newItem(S, k, { ...extra })); }
function gun(S, where, k, loaded) {
  const id = newItem(S, k, { ammo: loaded ? K[k].cap : 0, fails: 0 });
  S.w[where].push(id);
  if (!loaded) S.w[where].push(newItem(S, 'ammo', { for: k }));
  return id;
}

// 이번 판 등급 = 두 사람이 고른 것 중 낮은 쪽 (안 골랐으면 19)
export const ratingOf = (S) => S.rating || 19;
function calcRating(S) { const rs = PIDS.map((q) => S.p[q] && RATINGS.includes(+S.p[q].want) ? +S.p[q].want : 19); return Math.min(...rs); }
// 등급에 따라 막는 행동 (교수대는 전 등급에서 제거)
const SAFE_VERBS = ['help']; // 12세에서 상대에게 쓸 수 있는 것 (진정제·결박은 15세)
export function blockedAct(S, a) {
  if (!a) return false;
  if (a.t === 'gallows') return true;
  const r = ratingOf(S);
  if (r < 19) {
    if (a.t === 'sexAsk' || (a.t === 'phys' && a.kind === 'force') || (a.t === 'corpse' && a.kind === 'sex')) return true;
    if (a.t === 'eat' && a.iid && S.it[a.iid] && S.it[a.iid].k === 'meat') return true;
    // 신체 절단은 19세: 산 사람·자기 몸·시신 모두
    if (a.t === 'cutCorpse') return true;
    if ((a.t === 'usePartner' || a.t === 'useSelf') && a.verb === 'cut') return true;
    // 자해·자살 암시는 19세: 내 몸에 무기 쓰기, 수면제 한꺼번에, 시신에서 피 뽑기
    if (a.t === 'useSelf' && ['stab', 'shoot', 'hit'].includes(a.verb)) return true;
    if (a.t === 'pill' && a.all) return true;
    if (a.t === 'drawCorpse') return true;
  }
  if (r < 15) {
    if (['attack', 'bomb', 'carryBody', 'bind'].includes(a.t)) return true;
    if (a.t === 'pill' && a.iid && S.it[a.iid] && S.it[a.iid].k === 'sedative') return true;
    if (a.t === 'phys' && ['fight', 'strangle'].includes(a.kind)) return true; // 맨주먹 때리기(hit)는 12세도 가능
    if ((a.t === 'usePartner' || a.t === 'useSelf') && !SAFE_VERBS.includes(a.verb)) return true;
  }
  return false;
}
function filterActs(S, v) {
  if (!v) return v;
  const ok = (x) => !(x && x.a && blockedAct(S, x.a));
  if (v.acts) v.acts = v.acts.filter(ok);
  if (v.groups) v.groups = v.groups.map((g) => ({ ...g, acts: (g.acts || []).filter(ok) })).filter((g) => g.acts.length || /뒤지기/.test(g.n));
  if (v.items) v.items = v.items.map((it) => (it.act && !ok(it.act) ? { ...it, act: null } : it));
  return v;
}
export function setupRoom(S, forceType) {
  norm(S);
  S.rating = calcRating(S);
  const type = forceType || pick(ROOM_KEYS.filter((k) => (ROOM_RATING[k] || 12) <= S.rating));
  const R = S.room = { type, th: ROOMS[type].th };
  const w = S.w;
  w.storeType = (type === 'meat') ? pick(['fridge', 'box']) : pick(['fridge', 'box']);
  w.deco = pick(['mirror', 'plant']);
  w.phoneRx = Math.random() < 0.5;
  w.f = {}; w.used = {}; w.useSet = [];
  // 저장고
  if (w.storeType === 'fridge') {
    put(S, 'store', 'egg', 2); put(S, 'store', 'potato', 1); put(S, 'store', 'milk'); put(S, 'store', 'water', 2);
    for (const k of shuffle(['onion', 'carrot', 'tofu', 'kimchi', 'scallion', 'mushroom', 'apple', 'ham', 'cabbage', 'sausage', 'cheese', 'pepper', 'fishcake', 'ricecake', 'sprouts', 'spinach', 'butter']).slice(0, 7)) put(S, 'store', k);
    for (const k of shuffle(['tuna', 'garlic', 'pasta', 'sweetpot']).slice(0, 2)) put(S, 'cab', k);
    put(S, 'cab', 'rice');
    if (S.rating >= 15) for (const k of shuffle(['beer', 'wine', 'whiskey', 'makgeolli', 'soju']).slice(0, 2)) put(S, 'store', k); else put(S, 'store', 'milk');
  } else {
    if (S.rating >= 15) for (const k of shuffle(['beer', 'wine', 'whiskey', 'makgeolli', 'soju']).slice(0, 1)) put(S, 'store', k); else put(S, 'store', 'milk');
    put(S, 'store', 'bread', 1); put(S, 'store', 'can', 2); put(S, 'store', 'ramen', 2); put(S, 'store', 'choco', 1); put(S, 'store', 'snack', 1); put(S, 'store', 'water', 3);
    put(S, 'store', 'egg', 3); put(S, 'store', 'potato', 2); put(S, 'store', 'rice'); put(S, 'store', 'kimchi'); put(S, 'store', 'ham');
    for (const k of shuffle(['onion', 'carrot', 'tofu', 'scallion', 'mushroom', 'flour', 'banana', 'apple', 'tuna', 'sausage', 'garlic', 'pasta', 'ricecake', 'fishcake', 'sweetpot', 'cabbage', 'pepper', 'cheese']).slice(0, 9)) put(S, 'store', k);
  }
  // 싱크대 아래
  put(S, 'cab', 'fknife'); put(S, 'cab', 'lighter'); if (S.rating >= 15) put(S, 'cab', 'cig', 1, { uses: 5 }); // 12세: 술·담배 없음
  // 화장실 수납장
  put(S, 'bcab', 'kit', 1, { heal: ['treat', 'surgery'].includes(type) ? 60 : 35 }); put(S, 'bcab', 'towel', 2); put(S, 'bcab', 'pain', 1, { uses: 3 });
  // 거실
  put(S, 'sofa', 'phone');
  if (Math.random() < 0.6) put(S, 'sofa', 'cards'); if (Math.random() < 0.5) put(S, 'sofa', 'radio');
  for (const k of shuffle(['litbook', 'litbook', 'encyc', 'comic', 'cookbook', 'diary']).slice(0, 3)) put(S, 'shelf', k);
  put(S, 'side', 'keys'); put(S, 'side', 'camera', 1, { uses: 5 });
  for (const k of shuffle(['scissors', 'candle', 'vitamin', 'paper', 'pain', 'lighter', 'sleepPill', 'tape', 'perfume', 'radio', 'bandage', 'candy', 'lipbalm']).slice(0, 3)) put(S, 'side', k, 1, K[k].uses ? { uses: K[k].uses } : {});
  w.lockTries = ri(3, 6); w.lockItem = pick(S.rating >= 15 ? ['kit', 'sedative', 'revolver', 'choco', 'whiskey', 'bandage'] : ['kit', 'choco', 'bandage', 'cards']);
  put(S, 'bedside', 'blanket'); if (Math.random() < 0.5) put(S, 'bedside', 'candle', 1, { uses: 3 });
  if (Math.random() < 0.4) put(S, 'cab', 'tape'); if (Math.random() < 0.5) put(S, 'cab', 'vitamin', 1, { uses: 5 });
  if (S.rating >= 15 && Math.random() < 0.35) put(S, 'bcab', 'sedative');
  const survival = () => { put(S, 'table', 'paper'); };

  const P1 = S.p.p1, P2 = S.p.p2;
  const blood = (p) => p.kg * C.BLOOD_ML_PER_KG;
  switch (type) {
    case 'blood': R.need = Math.round((C.LETHAL_BLOOD * Math.max(blood(P1), blood(P2)) + 500) / 50) * 50; w.blood = 0; put(S, 'table', 'syringe'); put(S, 'table', 'bloodset'); put(S, 'table', 'scalpel'); survival(); break;
    case 'diff': R.set = pick(DIFF_SETS.map((x, i) => (x.off || (S.rating < 15 && DIFF_R15.includes(x.ev)) || (S.rating < 19 && DIFF_R19.includes(x.ev)) ? -1 : i)).filter((i) => i >= 0)); R.A = pick(PIDS); R.truth = pick(['a', 'b']); put(S, 'table', 'knife'); put(S, 'table', 'rope'); survival(); break;
    case 'betray': R.A = pick(PIDS); put(S, 'table', 'knife'); put(S, 'table', 'rope'); survival(); break;
    case 'truth': survival(); put(S, 'table', 'candy', 2); break;
    case 'weight': R.n = Math.round((P1.kg + P2.kg) * 0.75); put(S, 'table', 'axe'); put(S, 'table', 'saw'); put(S, 'table', 'knife'); survival(); break;
    case 'treat': R.weapon = pick(['blade', 'blunt', 'gun']); survival(); put(S, 'cab', 'bandage'); put(S, 'side', 'bandage'); put(S, 'side', 'towel'); break;
    case 'offer': survival(); break;
    case 'memory': survival(); put(S, 'table', 'candy', 2); break;
    case 'useall': {
      const pool = shuffle([...GUNS.filter((g) => g !== 'nailgun'), 'grenade', 'pipebomb', 'dynamite', 'molotov', 'flash', 'katana', 'axe', 'nailgun']);
      const ids = [];
      for (const k of pool.slice(0, 2)) {
        if (K[k].t === 'gun') { const id = newItem(S, k, { ammo: K[k].cap, fails: 0 }); w.table.push(id); ids.push(id); }
        else { const id = newItem(S, k); w.table.push(id); ids.push(id); }
      }
      for (const k of shuffle(['bandage', 'candy', 'perfume', 'lipbalm', 'water']).slice(0, 2)) { const id = newItem(S, k, K[k].uses ? { uses: K[k].uses } : {}); w.table.push(id); ids.push(id); }
      if (pool.slice(0, 2).some((k) => K[k].fuse || K[k].fire)) put(S, 'table', 'lighter');
      w.useSet = ids; break;
    }
    case 'surgery': R.patient = pick(PIDS); put(S, 'table', 'surgkit', 1, { uses: 8 }); survival(); break;
    case 'eatall': {
      const cats = { harm: ['tack', 'drug', 'razor', 'battery', 'bleach', 'shards'], lethal: ['poison', 'ratpoison', 'pesticide', 'methanol', 'pills'], ok: ['paperSheet', 'toothpaste', 'crayon', 'flower', 'lipbalmE'] };
      if (S.rating < 15) { for (const k of shuffle(cats.ok).slice(0, 4)) w.table.push(newItem(S, k)); } // 12세: 먹기 이상하지만 위험하지 않은 것만
      else { if (S.rating < 19) { cats.harm = cats.harm.filter((k) => k !== 'drug'); cats.lethal = cats.lethal.filter((k) => k !== 'pills'); } // 마약·수면제 과다는 19세
      const two = pick(['harm', 'lethal', 'ok']);
      for (const c of ['harm', 'lethal', 'ok']) for (const k of shuffle(cats[c]).slice(0, c === two ? 2 : 1)) w.table.push(newItem(S, k)); }
      w.table = shuffle(w.table);
      break;
    }
    case 'kill': put(S, 'table', 'knife'); put(S, 'table', 'rope'); survival(); break;
    case 'sex': put(S, 'table', 'condom'); put(S, 'table', 'gel'); put(S, 'table', 'perfume', 1, { uses: 5 }); survival(); break;
    case 'stab': for (const k of shuffle(STAB_BLADES).slice(0, 2)) put(S, 'table', k); survival(); break;
    case 'love': survival(); put(S, 'table', 'candle', 1, { uses: 3 }); break;
    case 'mad': survival(); put(S, 'table', 'diary'); put(S, 'table', 'soju'); break;
    case 'kiss': R.n = ri(1, 5); put(S, 'table', 'lipbalm', 1, { uses: 5 }); survival(); break;
    case 'nosleep': w.awake = 0; put(S, 'table', S.rating >= 15 ? 'soju' : 'milk'); survival(); break;
    case 'meat': R.n = ri(1, 8); put(S, 'table', 'saw'); put(S, 'table', 'knife'); survival(); break;
    case 'wound': R.n = ri(3, 6); put(S, 'table', pick(BLUNTS)); put(S, 'table', pick(['fknife', 'scissors', 'awl'])); survival(); break;
  }
  // 무작위 추가 무기(구속 도구) — 밧줄/쇠사슬이 없는 판엔 가끔
  if (!['useall', 'eatall'].includes(type) && Math.random() < 0.35 && !w.table.some((i) => K[S.it[i].k].t === 'bind')) {
    const id = newItem(S, 'chain', { cuffs: Math.random() < 0.5 }); w.floor.push(id);
  }
  // 총이 나오는 일반 판 (가끔)
  if (['kill', 'wound', 'diff', 'betray'].includes(type) && Math.random() < 0.3) gun(S, 'table', pick(['derringer', 'revolver', 'pistol']), Math.random() < 0.5);
  return S;
}

export function bannerFor(S, pid) {
  const R = S.room; if (!R.type) return '';
  if (R.type === 'diff') { const set = DIFF_SETS[R.set]; return pid === R.A ? set.a : set.b; }
  let b = ROOMS[R.type].b;
  if (R.type === 'weight' || R.type === 'meat') b = b.replace('{n}', R.n);
  if (S.phase === 'end' && R.n != null) b = b.replace('?', R.n); // 끝나면 숨겨 둔 숫자를 보여 준다
  return b;
}

// ── 플레이어 생성 ────────────────────────────────────────────────────
// 화면을 거치지 않고 들어온 값도 막는다: 성인(20~110세), 능력치 3~10 · 합 20, 글자 수
const txt = (s, n) => String(s ?? '').trim().slice(0, n);
const inRange = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
export function cleanProfile(d) {
  if (!d || typeof d !== 'object') return null;
  const name = txt(d.name, 20), age = Math.floor(+d.age), height = +d.height || 170, kg = +d.kg;
  const pts = [d.hpPt, d.mpPt, d.lkPt].map((x) => Math.floor(+x));
  if (!name || !inRange(age, 20, 110) || !inRange(height, 130, 220) || !inRange(kg, 30, 200)) return null;
  if (pts.some((x) => !inRange(x, 3, 10)) || pts[0] + pts[1] + pts[2] !== 20) return null;
  return { ...d, name, age, height, kg, job: txt(d.job, 40), origin: txt(d.origin, 40), etc: txt(d.etc, 300), hpPt: pts[0], mpPt: pts[1], lkPt: pts[2] };
}
export function makePlayer(d) {
  const hpMax = d.hpPt * 20, mpMax = d.mpPt * 20;
  return {
    joined: true, ready: false, profiled: true, want: RATINGS.includes(+d.want) ? +d.want : 19, rpR: !!d.rpR, rpG: !!d.rpG,
    name: d.name, age: d.age, height: d.height, kg0: d.kg, kg: d.kg, job: d.job, origin: d.origin, etc: d.etc || '',
    hpPt: d.hpPt, mpPt: d.mpPt, lk: d.lkPt,
    hpMax, hp: hpMax, mpMax, mp: mpMax,
    zone: 'liv', inv: [], alive: true, out: null, sleep: false, vigil: false, bound: null, broken: false, calmed: false,
    bleed: 0, inner: false, doom: null, cut: {}, ate: false, starve: 0, did: {}, tvChoice: null, feel: null,
    meatToday: 0, subdued: null, onScale: false, offered: false, secret: '', lost: [], seen: {}, crash: 0,
  };
}

// ── 행동 목록 (UI가 그대로 그린다) ───────────────────────────────────
export const ZONES = {
  kit: { n: '부엌' }, bed: { n: '침실' }, bath: { n: '화장실' }, liv: { n: '거실' }, door: { n: '현관' },
};

function hasK(S, p, pred) { return p.inv.find((i) => S.it[i] && pred(K[S.it[i].k] || {}, S.it[i], i)); }
function invFull(p) { return p.inv.length >= INV_MAX; }

export function zoneObjects(S, pid, z) {
  const w = S.w, R = S.room, list = [];
  if (z === 'kit') {
    list.push({ o: 'store', n: w.storeType === 'fridge' ? '냉장고' : '음식 상자' });
    list.push({ o: 'stove', n: '가스레인지' }, { o: 'sink', n: '싱크대' }, { o: 'cab', n: '싱크대 아래 수납장' });
  }
  if (z === 'bed') list.push({ o: 'bedobj', n: '침대' });
  if (z === 'bath') list.push({ o: 'bathroom', n: '세면대와 변기' }, { o: 'bcab', n: '수납장' });
  if (z === 'liv') {
    list.push({ o: 'sofa', n: '소파' }, { o: 'tv', n: '텔레비전' }, { o: 'table', n: '테이블' }, { o: 'window', n: '창문' }, { o: 'shelf', n: '책장' });
    list.push({ o: 'side', n: '협탁' });
    list.push({ o: 'deco', n: w.deco === 'mirror' ? '거울' : '화분' });
    if (w.floor.length) list.push({ o: 'floor', n: `바닥 (${w.floor.length})` });
  }
  if (z === 'door') {
    list.push({ o: 'doorobj', n: '문' }, { o: 'template', n: '벽의 종이' });
    if (R.type === 'blood') list.push({ o: 'basin', n: '채혈 그릇' });
    if (R.type === 'weight') list.push({ o: 'scale', n: '체중계' });
    if (R.type === 'offer' || R.type === 'memory') list.push({ o: 'altar', n: '제단' });
  }
  for (const q of PIDS) { const pp = S.p[q]; if (pp && pp.alive === false && pp.death && pp.death.zone === z && !pp.out) list.push({ o: 'corpse:' + q, n: `${nameOf(S, pid, q)}의 시신` }); }
  return list;
}

const A = (label, a, cost, extra = {}) => ({ label, a, cost, ...extra });

// 사물 상세
function objectView_(S, pid, z, o) {
  const p = S.p[pid], w = S.w, R = S.room, day = S.day;
  const v = { title: '', desc: '', acts: [], items: [] };
  const itemsOf = (where, takeable = true) => w[where].map((iid) => ({ iid, name: itemName(S, iid, pid), act: takeable ? A('가져간다', { t: 'take', from: where, iid }, 0.3, { disabled: invFull(p) ? '소지품이 가득 찼습니다' : null }) : null }));
  switch (o) {
    case 'store':
      v.title = w.storeType === 'fridge' ? '냉장고' : '음식 상자';
      v.desc = w.storeType === 'fridge' ? '하얀 냉장고다. 문을 열면 안이 지나치게 밝다.' : '테이프로 대충 봉한 골판지 상자다. 냉장고가 없으니 오래 두면 상할 것이다.';
      v.items = itemsOf('store');
      if (w.storeType === 'fridge') for (const iid of p.inv) { const k = kOf(S, iid); if (['food', 'raw', 'drink', 'meat'].includes(k.t)) v.acts.push(A(`${itemName(S, iid, pid)} 넣기`, { t: 'putStore', iid }, 0.3)); }
      if (!w.store.length) v.desc += '\n\n비어 있다.';
      break;
    case 'stove': {
      v.title = '가스레인지'; v.desc = '불이 붙는 2구짜리 가스레인지다.';
      v.ingr = p.inv.filter((iid) => { const k = K[S.it[iid]?.k] || {}; return k.t === 'raw' || k.ing; }).map((iid) => ({ iid, name: itemName(S, iid, pid), k: S.it[iid].k }));
      if (v.ingr.length) v.acts.push(A('요리하기: 재료 1~3개 고르기', { t: 'cookPick' }, 3, { note: hasK(S, p, (k) => k.t === 'blade') ? '' : '재료를 손질하려면 칼이 필요하다 (컵라면만은 그냥 끓일 수 있다)' }));
      for (const iid of p.inv) { const it = S.it[iid]; if (it.k === 'meat' && !it.cooked) v.acts.push(A(`${itemName(S, iid, pid)} 굽기`, { t: 'cook', iid }, 3)); }
      if (!v.acts.length) v.desc += '\n\n지금 가진 것으로는 만들 게 없다. 재료를 들고 와야 한다.';
      break;
    }
    case 'sink': v.title = '싱크대'; v.desc = '스테인리스 싱크대에서 물은 나오는데 약간 쇠 맛이 난다.'; v.acts.push(A('물 마시기', { t: 'drinkTap' }, 0.5)); break;
    case 'cab': v.title = '싱크대 아래 수납장'; v.desc = '문짝 하나가 덜렁거린다.'; v.items = itemsOf('cab'); break;
    case 'bedobj': {
      v.title = '침대'; v.desc = R.th === 'love' ? '둥근 침대의 시트가 지나치게 매끈하다. 머리맡에는 조명이 은은하게 켜져 있다.' : R.th === 'kids' ? '이불에 별 무늬가 찍힌 작은 2층 침대라 두 사람이 눕기엔 비좁다.' : '시트가 반듯하게 펴진 더블 침대다.';
      v.items = itemsOf('bedside');
      v.acts.push(A('잠들기', { t: 'sleep' }, 0, { note: hasK(S, p, (k, it) => it.k === 'blanket') ? '담요를 덮고 잔다. 둘 다 잠들면 다음 날로 넘어간다' : '둘 다 잠들면 다음 날로 넘어간다' }));
      if (R.type === 'nosleep') v.acts[v.acts.length - 1].warn = '잠들면…';
      v.acts.push(A('밤새 버티기', { t: 'vigil' }, 0, { note: '잠들지 않고 하루를 넘긴다(둘 다 선택 시)' }));
      v.acts.push(A('누워서 쉬기', { t: 'bedRest' }, 3));
      const o2 = S.p[other(pid)];
      if (active(o2) && !o2.sleep && !o2.broken) v.acts.push(A(`${nameOf(S, pid, other(pid))}에게 관계를 청한다`, { t: 'sexAsk' }, 0));
      if (active(o2) && !o2.sleep && S.w.f.refused && S.w.f.refused.by === other(pid) && S.w.f.refused.day === S.day) v.acts.push(A('억지로 한다', { t: 'phys', kind: 'force' }, 5, { warn: true, note: '거절당한 날에만' }));
      break;
    }
    case 'bathroom': v.title = '화장실'; v.desc = '좁은 화장실에 거울은 없고 수건걸이만 비어 있다.'; v.acts.push(A('씻기', { t: 'wash' }, 3), A('다녀오기', { t: 'toilet' }, 1), A('물 마시기', { t: 'drinkTap', where: 'bath' }, 0.5)); break;
    case 'bcab': v.title = '수납장'; v.desc = '세면대 옆 수납장.'; v.items = itemsOf('bcab'); break;
    case 'sofa': v.title = '소파'; v.desc = '회색 패브릭 소파의 쿠션 사이로 물건 모서리가 비죽 나와 있다.'; v.acts.push(A('앉아서 쉬기', { t: 'sofaRest' }, 2)); v.items = itemsOf('sofa'); if (!w.sofa.length) v.desc = '회색 패브릭 소파.'; break;
    case 'tv': v.title = '텔레비전'; v.desc = '벽걸이 텔레비전은 리모컨도 없는데 켜져 있고 채널은 하나뿐이다.'; v.acts.push(A('보기', { t: 'tv' }, 2)); break;
    case 'table': {
      v.title = '테이블';
      v.desc = R.type === 'eatall' ? '테이블 위에 몇 가지가 놓여 있다. 접시도 포크도 없다.' : R.type === 'useall' ? `테이블 위에 누군가를 위해 차려 둔 물건들이 가지런히 놓여 있다.${w.useSet.length ? `\n\n사람에게 쓴 것: ${w.useSet.filter((i) => w.used[i]).length} / ${w.useSet.length}` : ''}` : '낮은 거실 테이블.';
      if (R.type === 'eatall') v.items = w.table.map((iid) => ({ iid, name: itemName(S, iid, pid), act: A('먹는다', { t: 'eatTable', iid }, 1, { warn: true }) }));
      else v.items = itemsOf('table');
      if (!w.table.length) v.desc += '\n\n이제 아무것도 없다.';
      break;
    }
    case 'floor': v.title = '바닥'; v.desc = '누가 버리고 간 것들.'; v.items = itemsOf('floor'); break;
    case 'side': {
      v.title = '협탁'; v.desc = `소파 옆에 작은 협탁이 있다. ${w.lockOpen ? '아래 서랍은 열려 있다.' : '아래 서랍은 잠겨 있고 열쇠 구멍이 있다.'}`; v.items = itemsOf('side');
      const keys = hasK(S, p, (k, it) => it.k === 'keys');
      if (!w.lockOpen) v.acts.push(A('열쇠를 하나씩 꽂아 본다', { t: 'tryKey' }, 1, { disabled: keys ? null : '열쇠가 필요합니다' }));
      break;
    }
    case 'shelf': v.title = '책장'; v.desc = w.shelf.length ? '책 몇 권이 꽂혀 있다. 제목은 전부 지워져 있지만 내용은 읽을 수 있다.' : '텅 빈 책장.'; v.items = w.shelf.map((iid) => ({ iid, name: itemName(S, iid, pid), act: A('읽기', { t: 'read', iid, from: 'shelf' }, 3) })); v.acts = w.shelf.map((iid) => A(`${itemName(S, iid, pid)} 가져가기`, { t: 'take', from: 'shelf', iid }, 0.3, { disabled: invFull(p) ? '소지품이 가득 찼습니다' : null })); break;
    case 'deco':
      if (w.deco === 'mirror') { v.title = '거울'; v.desc = '방이 실제보다 조금 넓게 비치는 전신 거울이다.'; v.acts.push(A('들여다보기', { t: 'mirror' }, 1), A('깨뜨리기', { t: 'mirrorBreak' }, 1, { warn: true })); if (w.mirrorBroken) { v.desc = '깨진 거울 속에서 조각난 얼굴들이 따로따로 움직인다.'; v.acts = [A('들여다보기', { t: 'mirror' }, 1)]; } }
      else { v.title = '화분'; v.desc = day >= 4 ? '흙은 젖어 있는데도 잎이 누렇게 말라 간다.' : '잎이 반질반질한 이름 모를 초록 식물이다.'; v.acts.push(A('물 주기', { t: 'plant' }, 1)); }
      break;
    case 'window': {
      v.title = '창문'; v.desc = WINDOW_STURDY;
      if (w.winOpen) v.desc = '창문이 열려 있는데 바람은 들어오지 않는다.\n\n' + (w.night ? WINDOW_NIGHT[Math.min(day, 5)] : WINDOW[Math.min(day, 5)]);
      v.acts.push(w.winOpen ? A('창문 닫기', { t: 'winClose' }, 0.3) : A('창문 열기', { t: 'winOpen' }, 0.5));
      if (w.winBroken) { v.desc = '유리가 전부 깨져 나갔다. 창틀 아래로 바닥이 보이지 않는다. 바람도 없다.'; v.acts = [A('창틀을 넘어 나간다', { t: 'exitWindow' }, 0, { warn: true })]; } // 창밖은 떨어지는 곳이 아니라 걷는 곳
      else if (day >= 2) v.acts.push(A('창문 부수기', { t: 'winBreak' }, 2, { warn: true }));
      break;
    }
    case 'gallows': {
      v.title = '교수대'; v.desc = '거실 한가운데 나무 교수대가 서 있다. 처음부터 있었다. 올가미가 천천히 흔들린다.';
      v.acts.push(A('스스로 목을 맨다', { t: 'gallows', who: 'self' }, 1, { warn: true }));
      const q = other(pid), o2 = S.p[q];
      if (active(o2) && (o2.bound || o2.sleep || o2.broken || (o2.subdued && o2.subdued.by === pid))) v.acts.push(A(`${josa(nameOf(S, pid, q), '을')} 매단다`, { t: 'gallows', who: 'other' }, 2, { warn: true }));
      break;
    }
    case 'doorobj': {
      v.title = '문';
      v.desc = w.open ? '문이 열려 있다. 틈 너머가 밝다.' : (DOOR_TXT[Math.min(day, 3)]);
      if (w.doorBroken && !w.open) v.desc = '문이 부서졌지만 너머는 캄캄하고 바닥이 보이지 않는다.';
      else if (w.doorUsed && !w.open) { const vq = voidVictim(S); v.desc = vq && vq !== pid ? `문짝이 있던 자리가 다시 매끈한 벽이 됐다. 저 너머에 ${josa(S.p[vq].name, '이')} 있다.` : '부서졌던 자리가 다시 벽이 됐다. 아까 그건 뭐였을까.'; }
      if (R.type === 'weight') {
        v.desc = '앞문과 뒷문이 있다. 체중계 위의 숫자가 맞아야 앞문이 열린다.';
        if (weightOk(S, pid)) v.acts.push(A('앞문으로 나간다', { t: 'exitDoor' }, 0, { warn: true }));
      } else if (w.open) v.acts.push(A('문 밖으로 나간다', { t: 'exitDoor' }, 0, { warn: true }));
      if (!w.open && !w.doorBroken) {
        v.acts.push(A('손잡이 돌리기', { t: 'door', kind: 'handle' }, 0.3), A('두드리기', { t: 'door', kind: 'knock' }, 0.5), A('귀 대보기', { t: 'door', kind: 'listen' }, 0.5));
        if (day >= 3 || w.doorUsed) v.acts.push(A('부수기', { t: 'doorBreak' }, 2, { warn: true }));
      }
      break;
    }
    case 'template': v.title = '벽의 종이'; v.desc = `벽에 종이 한 장이 붙어 있다. 인쇄된 글씨다.\n\n「${bannerFor(S, pid).replace('?', '?')}」\n\n아래쪽에 더 작은 글씨: 「조건이 충족되면 다음 날 문이 열린다.」`; if (R.type === 'weight') v.desc = `벽에 종이 한 장.\n\n「${R.n}kg만 나갈 수 있는 방」\n\n아래쪽에 작은 글씨: 「오차 ±5kg. 체중계에는 한 사람만 설 것.」`; break;
    case 'basin': {
      v.title = '채혈 그릇';
      v.desc = `문 옆 벽에 눈금이 새겨진 커다란 유리 그릇이 박혀 있다.\n\n${w.blood || 0} / ${R.need} ml`;
      for (const iid of p.inv) {
        const it = S.it[iid], k = K[it.k] || {};
        if (k.ml) {
          v.acts.push(A(`${josa(k.n, '으로')} 내 피를 뽑는다 (${k.ml}ml)`, { t: 'draw', iid, src: 'self' }, 2, { warn: true }));
          const q = other(pid); if (active(S.p[q])) v.acts.push(A(`${josa(k.n, '으로')} ${nameOf(S, pid, q)}의 피를 뽑는다`, { t: 'usePartner', iid, verb: 'draw' }, 2, { warn: true }));
        }
        if (it.k === 'meat' && !it.drained) v.acts.push(A(`${itemName(S, iid, pid)}에서 피를 짜낸다`, { t: 'draw', iid, src: 'part' }, 2));
      }
      if (!v.acts.length) v.desc += '\n\n피를 뽑을 도구가 없다.';
      break;
    }
    case 'scale': {
      v.title = '체중계'; const rd = scaleReading(S);
      v.desc = `바닥에 박힌 커다란 체중계. 앞문과 이어진 전선이 있다. 한 사람만 올라설 수 있다. 업힌 사람은 함께 잰다.\n\n목표: ${R.n}kg (±5)\n현재: ${rd == null ? '—' : rd === 'two' ? '두 사람이 올라가 있다. 숫자가 깜빡인다.' : rd + 'kg'}`;
      v.acts.push(p.onScale ? A('내려온다', { t: 'scale', on: false }, 0.3) : A('올라간다', { t: 'scale', on: true }, 0.3));
      break;
    }
    case 'altar': {
      v.title = '제단';
      if (R.type === 'offer') { v.desc = p.offered ? '이미 바친 뒤라 제단에는 아무 반응이 없다.' : `문 옆의 작은 제단은 비어 있고, 바칠 것을 기다리고 있다.\n\n당신이 적은 것: 「${p.secret}」`; if (!p.offered) v.acts.push(A('가장 중요한 것을 바친다', { t: 'offer' }, 1, { warn: true })); }
      else { v.desc = p.memOffered ? `이미 바쳤다. 잃어버린 것: ${p.lost.join(', ') || '—'}` : '문 옆의 작은 제단 위에 손바닥 모양으로 파인 자리가 있다.'; if (!p.memOffered) v.acts.push(A('기억을 바친다', { t: 'offerMem' }, 1, { warn: true })); }
      break;
    }
  }
  if (o.startsWith('corpse:')) {
    const q = o.slice(7), cp = S.p[q];
    v.title = `${nameOf(S, pid, q)}의 시신`;
    v.desc = '움직이지 않는다. 아직 조금 따뜻하다.';
    v.acts.push(A('업는다', { t: 'carryBody', q }, 1, { disabled: invFull(p) ? '소지품이 가득 찼습니다' : p.carrying ? '이미 누군가를 업고 있습니다' : null, note: `${r1(cp.kg)}kg · 소지품 한 칸` }));
    v.acts.push(...corpseActs(S, pid, q));
    v.items = cp.inv.map((iid) => ({ iid, name: itemName(S, iid, pid), act: A('가져간다', { t: 'take', from: 'corpse:' + q, iid }, 0.3, { disabled: invFull(p) ? '소지품이 가득 찼습니다' : null }) }));
  }
  return v;
}

export function scaleReading(S) {
  const on = PIDS.filter((q) => S.p[q] && S.p[q].onScale && active(S.p[q]));
  if (!on.length) return null;
  if (on.length > 1) return 'two';
  const p = S.p[on[0]];
  let kg = p.kg;
  const add = (pp, self) => { for (const iid of pp.inv) { const it = S.it[iid]; if (it && it.k === 'meat' && it.ofPid !== self) kg += it.kg; if (it && it.k === 'body' && S.p[it.ofPid]) kg += S.p[it.ofPid].kg; } };
  add(p, on[0]);
  const c = p.carrying && S.p[p.carrying];
  if (c && active(c) && c.carriedBy === on[0]) { kg += c.kg; add(c, p.carrying); }
  return r1(kg);
}
function weightOk(S, pid) {
  const p = S.p[pid]; if (!p.onScale) return false;
  const rd = scaleReading(S); if (typeof rd !== 'number') return false;
  return Math.abs(rd - S.room.n) <= 5;
}

// 시신에게 할 수 있는 것 (바닥에 있든 업고 있든)
function corpseActs(S, pid, q) {
  const p = S.p[pid], cp = S.p[q], out = [];
  out.push(A('곁에 앉아 있기', { t: 'corpse', kind: 'stay', q }, 3), A('덮어주기', { t: 'corpse', kind: 'cover', q }, 1));
  out.push(A('입을 맞춘다', { t: 'corpse', kind: 'kiss', q }, 1, { warn: true }));
  out.push(A('관계를 갖는다', { t: 'corpse', kind: 'sex', q }, 5, { warn: true }));
  // 자르기: 큰 날은 그대로, 작은 날(과도·메스 등)도 시신이라면 오래 걸려서 가능
  const big = hasK(S, p, (k) => k.cut), small = hasK(S, p, (k) => k.t === 'blade');
  const blade = big || small;
  if (blade) for (const part of PART_KEYS) if (!cp.cut[part]) out.push(A(`${PARTS[part].n} 자르기${big ? '' : ' (작은 날이라 오래 걸린다)'}`, { t: 'cutCorpse', q, part, iid: blade, slow: !big }, big ? 3 : 8));
  // 피 뽑기: 피 뽑는 방, 채혈 그릇(문 앞) 옆에서
  if (S.room.type === 'blood') {
    const tool = hasK(S, p, (k) => !!k.ml);
    const atBasin = p.zone === 'door' && (cp.death.zone === 'door' || cp.death.zone === 'held');
    if (cp.bloodLeft === undefined || cp.bloodLeft > 0) out.push(A('시신에서 피를 뽑는다', { t: 'drawCorpse', q, iid: tool }, 2, { disabled: !tool ? '뽑을 도구가 없습니다' : !atBasin ? '채혈 그릇(문 앞)까지 시신을 옮겨야 합니다' : null, warn: true }));
    else out.push(A('시신에서 피를 뽑는다', { t: 'drawCorpse', q }, 2, { disabled: '더 이상 나오지 않습니다' }));
  }
  return out;
}

// 소지품 상세
function itemView_(S, pid, iid) {
  const p = S.p[pid], it = S.it[iid], k = K[it?.k] || {};
  const q = other(pid), o2 = S.p[q], qn = nameOf(S, pid, q);
  const v = { title: itemName(S, iid, pid), desc: k.d || '', acts: [] };
  if (!it) return v;
  if (k.t === 'gun' && !p.seen[iid]) { v.desc = k.d; v.inspect = true; }
  else if (k.t === 'gun') v.desc = `${k.d}\n\n${it.broken ? '고장 났다.' : it.ammo > 0 ? `장전됨 — ${it.ammo}발` : '비어 있다.'}`;
  const partnerUsable = active(o2);
  const eatable = ['food', 'raw', 'drink'].includes(k.t);
  if (eatable) v.acts.push(A(k.t === 'drink' ? '마시기' : '먹기', { t: 'eat', iid }, 1));
  if (it.k === 'meat') { v.acts.push(A('먹기 (1kg)', { t: 'eat', iid }, 3, { disabled: (p.meatToday || 0) >= C.MEAT_DAY ? '오늘은 더 먹을 수 없습니다' : null })); v.desc = `${it.ofName}의 ${PARTS[it.part].n}. ${it.drained ? '핏물이 빠져 창백하다.' : '아직 피가 배어 나온다.'}${it.cooked ? ' 겉이 익었다.' : ''}`; }
  if (it.k === 'body' && S.p[it.ofPid]) {
    v.desc = '축 늘어진 몸이 등에 무겁게 얹혀 있다. 움직일 때마다 힘이 빠진다.';
    v.acts.push(A('내려놓는다', { t: 'dropBody', iid }, 0.5));
    v.acts.push(...corpseActs(S, pid, it.ofPid));
    return v;
  }
  if (it.k === 'surgkit') {
    const why = p.inner ? '내 배를 내가 열 수는 없습니다. 상대에게 건네야 합니다.' : !active(o2) ? '수술할 사람이 없습니다.' : !o2.inner ? `${qn}에게는 수술이 필요 없어 보입니다.` : (it.uses || 0) <= 0 ? '다 썼습니다.' : null;
    v.acts.push(A(`${josa(qn, '을')} 수술한다`, { t: 'surgery', iid }, 4, { warn: true, note: '1d10 · 4 이하 성공', disabled: why }));
  }
  if (it.k === 'pain') v.acts.push(A('한 알 먹기', { t: 'pill', iid }, 0.5));
  if (it.k === 'sleepPill') v.acts.push(A('한 알 먹고 잠들기', { t: 'pill', iid }, 0.5), A('전부 삼키기', { t: 'pill', iid, all: true }, 0.5, { warn: true }));
  if (it.k === 'cig') v.acts.push(A('피우기', { t: 'smoke', iid }, 2, { disabled: (hasK(S, p, (kk, ii) => ii.k === 'lighter') || p.zone === 'kit') ? null : '불이 필요합니다' }));
  if (['lipbalm', 'perfume'].includes(it.k)) v.acts.push(A(it.k === 'lipbalm' ? '바르기' : '뿌리기', { t: 'misc', iid }, 0.5));
  if (it.k === 'paper') v.acts.push(A('글쓰기', { t: 'paper', iid, mode: '글을 썼다' }, 4), A('그림 그리기', { t: 'paper', iid, mode: '그림을 그렸다' }, 4), A('일기 쓰기', { t: 'paper', iid, mode: '일기를 썼다' }, 4));
  if (k.read) v.acts.push(A('읽기', { t: 'read', iid }, 3));
  const fire = hasK(S, p, (kk, ii) => ii.k === 'lighter') || p.zone === 'kit';
  if (k.burn) v.acts.push(A('태우기', { t: 'burn', iid }, 2, { disabled: fire ? null : '불이 필요합니다 (라이터, 부엌)' }));
  if (it.k === 'candle') v.acts.push(A('불 붙이기', { t: 'candle', iid }, 1, { disabled: fire ? null : '불이 필요합니다' }));
  if (it.k === 'vitamin') v.acts.push(A('한 알 먹기', { t: 'pill', iid }, 0.3));
  if (it.k === 'radio') v.acts.push(A('켜기', { t: 'radio' }, 2));
  if (it.k === 'camera') { if (active(o2)) v.acts.push(A(`${josa(qn, '을')} 찍는다`, { t: 'photo', iid, who: 'other' }, 1)); v.acts.push(A('나를 찍는다', { t: 'photo', iid, who: 'self' }, 1)); }
  if (it.k === 'photo') { v.desc = `DAY ${it.day}에 찍은 ${it.ofName}의 사진이다.`; v.acts.push(A('들여다본다', { t: 'viewPhoto', iid }, 1)); }
  if (it.k === 'cards' && active(o2) && !o2.sleep && !o2.broken && !o2.bound) v.acts.push(A(`${josa(qn, '과')} 카드 게임`, { t: 'cards' }, 4));
  if (it.k === 'sedative') { if (partnerUsable) v.acts.push(A(`${qn}에게 놓는다`, { t: 'usePartner', iid, verb: 'sedate' }, 0.5, { warn: true })); v.acts.push(A('스스로 맞고 잠든다', { t: 'pill', iid }, 0.5)); }
  if (it.k === 'phone') v.acts.push(A('화면 켜기', { t: 'phone' }, 1));
  if (['kit', 'towel', 'bandage'].includes(it.k)) v.acts.push(A('나에게 쓰기', { t: 'med', iid, tgt: 'self' }, 2, { disabled: (it.k !== 'kit' && !p.bleed && !S.w.useSet.includes(iid)) ? '피가 나고 있지 않습니다' : null })); // 물건 사용 방의 테이블 붕대는 피가 안 나도 감을 수 있다
  if (k.t === 'gun' && !it.broken) {
    const ammo = hasK(S, p, (kk, ii) => ii.k === 'ammo' && ii.for === it.k);
    if (ammo && it.ammo <= 0) v.acts.push(A('장전하기', { t: 'load', iid }, 1));
  }
  // 공격성 사용
  const weapon = ['blade', 'blunt', 'gun', 'bind'].includes(k.t) && !(k.t === 'gun' && it.broken);
  if (weapon) {
    const verb = k.t === 'gun' ? 'shoot' : k.t === 'blade' ? 'stab' : k.t === 'bind' ? 'strangle' : 'hit';
    const vn = { shoot: '쏜다', stab: '찌른다', hit: '내려친다', strangle: '목을 조른다' }[verb];
    if (partnerUsable) v.acts.push(A(`${qn}에게 사용: ${vn}`, { t: 'usePartner', iid, verb }, 0.5, { warn: incap(o2) ? true : null, needPart: incap(o2), note: incap(o2) ? null : '상대에게 묻습니다' })); // 상대에게 묻는 건 확인 창 생략, 못 움직이는 상대에게 바로 쓸 때만 확인
    if (verb !== 'strangle') v.acts.push(A(`나에게 사용: ${vn}`, { t: 'useSelf', iid, verb }, 0.5, { warn: true, needPart: true }));
    if (k.cut) {
      if (partnerUsable) v.acts.push(A(`${qn}의 신체를 자른다`, { t: 'usePartner', iid, verb: 'cut' }, 3, { warn: true, needPart: incap(o2), cut: true }));
      v.acts.push(A('내 신체를 자른다', { t: 'useSelf', iid, verb: 'cut' }, 3, { warn: true, needPart: true, cut: true }));
    } else if (k.t === 'blade') {
      const left = (pp) => SMALL_PARTS.some((x) => !pp.cut[x]);
      if (partnerUsable && left(o2)) v.acts.push(A(`${qn}의 손·발을 자른다`, { t: 'usePartner', iid, verb: 'cut' }, 3, { warn: true, needPart: incap(o2), cut: true, smallOnly: true }));
      if (left(p)) v.acts.push(A('내 손·발을 자른다', { t: 'useSelf', iid, verb: 'cut' }, 3, { warn: true, needPart: true, cut: true, smallOnly: true }));
    }
  }
  if (k.t === 'bomb') {
    const light = hasK(S, p, (kk, ii) => ii.k === 'lighter');
    const need = (k.fuse || k.fire) && !light ? '불이 필요합니다' : null;
    if (k.pin || k.fuse) {
      const pre = k.pin ? '핀을 빼고' : '불을 붙이고';
      v.acts.push(A(`${pre} 감싸 안는다`, { t: 'bomb', iid, mode: 'hold' }, 0.5, { warn: true, disabled: need }));
      v.acts.push(A(k.pin ? '핀만 뺀다' : '불만 붙인다', { t: 'bomb', iid, mode: 'pull' }, 0.5, { warn: true, disabled: need }));
      v.acts.push(A(`${pre} 던진다`, { t: 'bomb', iid, mode: 'throw' }, 0.5, { warn: true, disabled: need }));
      if (partnerUsable) v.acts.push(A(`${pre} ${qn}에게 던진다`, { t: 'bomb', iid, mode: 'throwAt' }, 0.5, { warn: true, disabled: need }));
    } else if (k.fire) {
      if (partnerUsable) v.acts.push(A(`불을 붙여 ${qn}에게 던진다`, { t: 'bomb', iid, mode: 'throwAt' }, 0.5, { warn: true, disabled: need }));
      v.acts.push(A('불을 붙여 바닥에 던진다', { t: 'bomb', iid, mode: 'throw' }, 0.5, { warn: true, disabled: need }));
      v.acts.push(A('불을 붙이고 끌어안는다', { t: 'bomb', iid, mode: 'hold' }, 0.5, { warn: true, disabled: need }));
    } else if (k.flash) {
      if (partnerUsable) v.acts.push(A(`${qn} 쪽으로 던진다`, { t: 'bomb', iid, mode: 'throwAt' }, 0.5, { warn: true }));
      v.acts.push(A('바닥에 던진다', { t: 'bomb', iid, mode: 'throw' }, 0.5));
    }
  }
  // 도움성 사용
  const helpful = eatable || ['kit', 'towel', 'bandage', 'pain', 'lipbalm', 'perfume', 'candy', 'blanket', 'vitamin'].includes(it.k) || it.k === 'meat';
  if (helpful && partnerUsable) {
    const lbl = it.k === 'blanket' ? `${qn}에게 덮어준다` : eatable || it.k === 'meat' || it.k === 'candy' || it.k === 'pain' || it.k === 'vitamin' ? `${qn}에게 먹여준다` : it.k === 'kit' || it.k === 'towel' || it.k === 'bandage' ? `${qn}에게 쓴다` : `${qn}에게 발라/뿌려 준다`;
    v.acts.push(A(lbl, { t: 'usePartner', iid, verb: 'help' }, 1));
  }
  if (partnerUsable) v.acts.push(A(`${qn}에게 넘긴다`, { t: 'give', iid }, 0.3, { disabled: invFull(o2) ? `${qn}의 손이 가득 찼습니다` : null }));
  v.acts.push(A('버리기', { t: 'drop', iid }, 0.3, { note: k.reuse || k.t === 'gun' || k.t === 'blade' || k.t === 'blunt' || k.t === 'bind' || k.t === 'bomb' ? '거실 바닥에 남습니다' : '사라집니다' }));
  return v;
}

// 상대 아이콘 메뉴
function partnerView_(S, pid) {
  const q = other(pid), o2 = S.p[q], p = S.p[pid], qn = nameOf(S, pid, q);
  const v = { title: qn, desc: describePartner(S, pid), acts: [], groups: [] };
  if (!o2 || !o2.profiled) return v;
  if (o2.away) { v.desc = o2.away === 'pit' ? '깨진 창문 밖으로 나갔다. 창틀 너머 하얀 곳 어디에도 보이지 않는다.' : o2.away === 'window' ? '깨진 창문 밖으로 나갔다. 창틀 너머 하얀 곳에 작게 보인다.' : '부서진 문 너머로 사라졌다. 문이 닫혔다.'; return v; }
  if (!o2.alive) {
    v.acts.push(A('시신 곁에 있기', { t: 'corpse', kind: 'stay', q }, 3));
    const loot = o2.inv.map((iid) => A(`${itemName(S, iid, pid)} 가져가기`, { t: 'take', from: 'corpse:' + q, iid }, 0.3, { disabled: invFull(p) ? '소지품이 가득 찼습니다' : null }));
    v.groups = [{ n: loot.length ? '소지품 뒤지기' : '소지품 뒤지기: 아무것도 없다', acts: loot }];
    return v;
  }
  if (o2.out) { v.desc = `${josa(qn, '은')} 이제 여기 없다.`; return v; }
  if (o2.subdued && o2.subdued.hold && o2.subdued.by === pid) v.acts.push(A('놓아준다', { t: 'release' }, 0.3, { note: '제압 중' }));
  const atk = [], give = [], phys = [];
  for (const iid of p.inv) {
    const it = S.it[iid], k = K[it.k] || {};
    if (['blade', 'blunt', 'gun'].includes(k.t) && !(k.t === 'gun' && it.broken)) atk.push(A(`${josa(itemName(S, iid, pid), '으로')} 공격`, { t: 'attack', iid }, 0.5, { note: '바로 공격' })); // 확인 창 없이 바로
  }
  for (const iid of p.inv) give.push(A(`${itemName(S, iid, pid)} 넘기기`, { t: 'give', iid }, 0.3, { disabled: invFull(o2) ? '손이 가득 찼습니다' : null }));
  if (o2.broken && !o2.calmed) {
    phys.push(A('말로 진정시킨다', { t: 'phys', kind: 'calm' }, 2, { note: '행운+멘탈 판정' }));
    phys.push(A('몸으로 제압한다', { t: 'phys', kind: 'subdue' }, 2, { note: '행운+체력 판정' }));
  }
  if (o2.sleep) phys.push(A('깨우기', { t: 'phys', kind: 'wake' }, 0.3));
  phys.push(A('주먹으로 때리기', { t: 'phys', kind: 'hit' }, 0.5, { warn: true }));
  phys.push(A('싸우기', { t: 'phys', kind: 'fight' }, 2, { warn: true, note: '다이스 전투' }));
  phys.push(A('목 조르기', { t: 'phys', kind: 'strangle' }, 1, { warn: true, note: '대항 판정' }));
  phys.push(A('안기', { t: 'phys', kind: 'hug' }, 1));
  phys.push(A('키스', { t: 'phys', kind: 'kiss' }, 1));
  if (S.w.f.refused && S.w.f.refused.by === q && S.w.f.refused.day === S.day && !o2.sleep) phys.push(A('억지로 한다', { t: 'phys', kind: 'force' }, 5, { warn: true, note: '거절당한 날에만' }));
  if (p.carrying === q) phys.push(A('내려놓기', { t: 'putDown' }, 0.3));
  else if (!p.carriedBy) phys.push(A('업기', { t: 'phys', kind: 'carry' }, 1, { note: legless(o2) ? '업으면 상대는 체력 소모 없이 같이 이동합니다. 업은 사람은 조금씩 지칩니다' : '업은 채로 이동하면 같이 갑니다. 업은 사람은 조금씩 지칩니다' }));
  if (o2.bleed > 0) {
    const med = hasK(S, p, (k, it) => ['towel', 'bandage', 'kit'].includes(it.k));
    if (med) phys.push(A('지혈하기', { t: 'med', iid: med, tgt: 'other' }, 2));
  }
  if (o2.inner) { const sk = hasK(S, p, (k, it) => it.k === 'surgkit' && it.uses > 0); if (sk) phys.push(A('수술한다', { t: 'surgery', iid: sk }, 4, { warn: true, note: '1d10 · 4 이하 성공' })); }
  const binder = hasK(S, p, (k) => k.t === 'bind');
  if (binder && !o2.bound && o2.subdued && o2.subdued.by === pid) phys.push(A(`${josa(itemName(S, binder, pid), '으로')} 묶는다`, { t: 'bind', iid: binder }, 2));
  if (o2.bound && o2.bound.by === pid) phys.push(A('풀어준다', { t: 'unbind' }, 1));
  v.groups = [{ n: '공격', acts: atk }, { n: '아이템 양도', acts: give }, { n: '몸으로', acts: phys }];
  return v;
}

export function describePartner(S, pid) {
  const q = other(pid), o2 = S.p[q]; if (!o2 || !o2.profiled) return '';
  if (!o2.alive) return '움직이지 않는다.';
  if (o2.out) return '이제 여기 없다.';
  const bits = [];
  if (o2.sleep) bits.push('잠들어 있다.');
  if (o2.bound) bits.push('묶여 있다.');
  if (o2.broken) bits.push(o2.calmed ? '진정되어 잠들었다.' : '눈빛이 이상하다. 말이 통하지 않는다.');
  if (o2.bleed > 0) bits.push('피를 흘리고 있다.');
  const cuts = Object.keys(o2.cut || {}); if (cuts.length) bits.push(`${josa(cuts.map((c) => PARTS[c].n).join(', '), '이')} 없다.`);
  if (o2.carriedBy === pid) bits.push('당신 등에 업혀 있다.');
  const hr = o2.hp / o2.hpMax, mr = o2.mp / o2.mpMax;
  if (!S.opts.showStats) {
    bits.push(hr > 0.75 ? '안색은 괜찮아 보인다.' : hr > 0.45 ? '안색이 좋지 않다.' : hr > 0.2 ? '많이 지쳐 보인다. 숨이 가쁘다.' : '얼굴이 하얗게 질렸고 다리가 휘청거린다.');
    bits.push(mr > 0.7 ? '' : mr > 0.4 ? '말수가 줄었다.' : mr > 0.15 ? '눈이 자꾸 허공을 본다.' : '알아들을 수 없는 말을 중얼거리고 있다.');
  }
  bits.push(`위치: ${ZONES[o2.zone]?.n || ''}`);
  return bits.filter(Boolean).join(' ');
}

// ── 리듀서 ───────────────────────────────────────────────────────────
export function reduce(S0, pid, a, now) {
  const S = norm(JSON.parse(JSON.stringify(S0)));
  const G = ctx(S, now);
  LB_SEEN = new Set();
  try { handle(G, pid, a); }
  catch (e) { G.err = String(e && e.message || e); console.error(e); }
  for (const q of LB_SEEN) q.offBal = 0;
  LB_SEEN = null;
  const rd = G.S.round || 0;
  return { S: JSON.parse(JSON.stringify(G.S)), logs: G.logs.map((l) => ({ rd, ...l })), err: G.err };
}

function spend(G, m) { G.S.spent += m * (G.slow ? 2 : 1); advance(G); }

function handle(G, pid, a) {
  const S = G.S, p = S.p[pid];
  // ── 로비/프로필 ──
  if (a.t === 'join') {
    if (!S.p.p2) S.p.p2 = { joined: true };
    return;
  }
  if (a.t === 'profile') {
    if (!['lobby', 'profile'].includes(S.phase)) return (G.err = '이미 시작된 방입니다.');
    const d = cleanProfile(a.d); if (!d) return (G.err = '캐릭터 정보가 올바르지 않습니다.');
    a = { ...a, d };
    S.p[pid] = { ...makePlayer(a.d), cid: S.p[pid]?.cid || null };
    G.sys(`${josa(a.d.name, '이')} 준비를 마쳤다.`);
    if (S.p.p1?.profiled && S.p.p2?.profiled && S.phase !== 'pre') {
      setupRoom(S, a.force || S.opts.force || null);
      S.phase = 'pre';
      initRoomPlayers(G);
    } else if (S.phase === 'lobby') S.phase = 'profile';
    return;
  }
  if (a.t === 'restart') { // 다시 하기: 같은 방, 같은 두 사람으로 처음부터 — 둘 다 누르면
    if (S.phase !== 'end') return;
    S.again = S.again || {}; S.again[pid] = 1;
    if (!PIDS.every((q) => !S.p[q] || S.again[q])) { G.sys(`${josa(p.name || '상대', '이')} 다시 하기를 눌렀습니다.`); return; }
    const keep = (q) => (S.p[q] ? { joined: true, cid: S.p[q].cid || null } : null);
    const p1 = keep('p1') || { joined: true }, p2 = keep('p2'), round = (S.round || 0) + 1;
    const fresh = newRoomState(S.code, { ...S.opts, force: null });
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, fresh, { round, p: { p1, p2 }, phase: 'profile' });
    G.sys('다시 눈을 감고 처음부터 시작한다.');
    return;
  }
  if (a.t === 'setRel') { if (['lobby', 'profile'].includes(S.phase)) S.opts.rel = String(a.rel || '').slice(0, 30) || '처음 보는 사이'; return; }
  if (a.t === 'phase') { if (a.to === 'profile' && S.phase === 'lobby') S.phase = 'profile'; return; }
  if (a.t === 'betrayPick') { if (S.room.A === pid && !S.room.opt && !(a.opt === 'protect' && ratingOf(S) < 19)) S.room.opt = a.opt; return; } // 19세 미만은 자해가 막혀 '상대를 지키는 것'이 배신될 길이 없다
  if (a.t === 'secret') { p.secret = String(a.text || '').slice(0, 40); return; }
  if (a.t === 'ready') {
    p.ready = true;
    if (PIDS.every((q) => S.p[q]?.ready)) startPlay(G);
    return;
  }
  // ── 플레이 ──
  if (a.t === 'pause') { if (S.phase === 'play' && !(S.freeze && S.freeze.r && S.freeze.r.offline)) { freezeOn(G, 'offline'); G.sys('상대의 연결이 끊겨 시간이 멈췄다.'); } return; }
  if (a.t === 'resume') { if (S.freeze && S.freeze.r && S.freeze.r.offline) { freezeOff(G, 'offline'); G.sys('다시 연결되어 시간이 흐른다.'); } return; }
  if (a.t === 'sceneEnd') { if (S.scene && S.phase === 'play') resolveScene(G); return; }
  if (a.t === 'abandon') { if (S.phase !== 'end') { S.phase = 'abandoned'; } return; }
  if (a.t === 'tick') { if (S.scene && S.scene.until && G.now >= S.scene.until) resolveScene(G); advance(G); reqTimeout(G); idleEvent(G); return; }
  if (S.phase !== 'play') return;
  if (S.freeze && S.freeze.r && S.freeze.r.offline) return (G.err = '상대를 기다리는 중입니다. 시간이 멈춰 있습니다.');
  if (S.scene && !['respond', 'feel', 'inspect', 'lie'].includes(a.t)) return (G.err = '지금은 다른 것을 할 수 없습니다.');
  advance(G); reqTimeout(G);
  if (S.phase !== 'play') return;

  // 응답류 (행동 불가 상태에서도 가능)
  if (a.t === 'respond') return respond(G, pid, a);
  if (a.t === 'reqHold') { const r = S.req; if (r && r.to === pid && ['sex', 'help'].includes(r.kind) && !r.held) { r.held = 1; r.until = G.now + 180000; G.priv(r.from, `${josa(S.p[pid].name, '이')} 대답하기 전에 이야기를 하고 싶어 한다.`); } return; }
  if (a.t === 'feel') return feel(G, pid, a);
  if (a.t === 'doorFirst') return doorFirst(G, pid, a);
  if (a.t === 'inspect') { p.seen[a.iid] = 1; return; }
  if (a.t === 'lie') { if (S.room.type === 'truth' && active(p)) { const dmg = Math.floor(p.hpMax * 0.3); G.log(`${josa(p.name, '이')} 거짓말을 했다. 몸속에서 살이 찢어지는 소리가 났다.`, { big: true }); G.fx('hit'); hurt(G, pid, dmg, { cause: 'lie' }); checkEnd(G); } return; }
  if (a.t === 'struggle') return struggle(G, pid);
  if (a.t === 'wakeSelf') { if (active(p) && p.sleep && !p.sedated && !p.calmed) { p.sleep = false; G.log(`${josa(p.name, '이')} 잠에서 깨어 일어났다.`); } return; }
  if (a.t === 'said') { if (a.kind === 'love' && S.room.type === 'love' && active(p)) { S.w.f.love = S.w.f.love || {}; if (!S.w.f.love[pid]) { S.w.f.love[pid] = 1; checkCond(G); } } return; }

  if (ITEM_ACTS.has(a.t)) S.lastAct = G.now; // 이동·대화는 해당 없음
  G.slow = !!(p && ITEM_ACTS.has(a.t) && handless(p));
  if (!active(p)) return (G.err = '이제 행동할 수 없습니다.');
  if (blockedAct(S, a)) return (G.err = '이 판의 수위에서는 할 수 없습니다.');
  if (a.t === 'quitAll') return quitAll(G, pid);
  if (p.away && p.broken) return (G.err = '정신이 무너져 움직일 수 없다. 그 자리에 주저앉았다.');
  if (p.away && !(p.away === 'pit' && a.t === 'med' && a.tgt === 'self')) return awayAct(G, pid, a);
  if (p.bound) return (G.err = '묶여 있어 움직일 수 없다.');
  if (p.broken) return (G.err = '정신이 무너져 행동을 고를 수 없습니다.');
  if (p.subdued && p.subdued.hold) {
    if (heldBy(S, p)) {
      if (a.t === 'shakeOff') { // 붙잡힐 때마다 딱 한 번. 신체 대항, 실패하면 체력이 깎인다
        if (p.subdued.tried) return (G.err = '이미 한 번 뿌리치려다 실패했다.');
        p.subdued.tried = 1; const by = p.subdued.by, h = S.p[by];
        if (bodyContest(G, pid, by, '뿌리치기 (신체 대항)')) { p.subdued = null; G.log(`${josa(p.name, '이')} ${josa(h.name, '을')} 뿌리치고 빠져나왔다.`, { big: true }); }
        else { G.log(`${josa(p.name, '이')} 몸을 비틀었지만 ${h.name}에게 더 세게 짓눌렸다.`, { big: true }); hurt(G, pid, 9, { by, cause: 'killed' }); checkEnd(G); }
        return spend(G, 0.5);
      }
      return (G.err = '붙잡혀 있어 움직일 수 없다.');
    }
    p.subdued = null;
  }
  if (p.sleep) return (G.err = '자는 중이다.');
  if (S.req && S.req.from === pid && ['usePartner', 'sexAsk'].includes(a.t)) return (G.err = '상대의 대응을 기다리는 중입니다.');

  const q = other(pid), o2 = S.p[q];
  const me = p.name;
  if (o2 && o2.away && ['give', 'usePartner', 'attack', 'phys', 'sexAsk', 'bind', 'unbind', 'surgery', 'med'].includes(a.t) && !(a.t === 'med' && a.tgt === 'self')) return (G.err = '상대가 여기 없다.');
  switch (a.t) {
    case 'move': {
      if (p.zone === a.z) return;
      if (p.carriedBy) unCarry(S, pid);
      if (p.onScale) p.onScale = false;
      { const t = S.p[other(pid)]; if (t && t.subdued && t.subdued.hold && t.subdued.by === pid && !t.carriedBy) { t.subdued = null; G.log(`${josa(me, '이')} 손을 놓고 자리를 떴다.`); } }
      const legs = legsLost(p), feet = feetOnlyLost(p);
      if (legs === 1) { hurt(G, pid, 3 + feet, { cause: 'bleed' }); G.priv(pid, '한쪽 다리로 몸을 끌었다.'); }
      else if (legs >= 2) { hurt(G, pid, 12, { cause: 'bleed' }); G.priv(pid, '두 팔로 바닥을 기었다. 상처가 쓸린다.'); }
      else if (feet === 1) { hurt(G, pid, 1, { cause: 'bleed' }); G.priv(pid, '발 하나 없이 절뚝이며 걸었다.'); }
      else if (feet >= 2) { hurt(G, pid, 4, { cause: 'bleed' }); G.priv(pid, '발목으로 바닥을 디뎠다. 걸음마다 상처가 짓눌린다.'); }
      if (!p.alive) return;
      { const from = p.zone;
        if (p.bleed > 0) trace(S, { k: 'drop', from, to: a.z });
        const body = p.inv.map((i) => S.it[i]).find((it) => it && it.k === 'body' && S.p[it.ofPid]?.death?.bloody);
        const cc = p.carrying && S.p[p.carrying];
        if (body) trace(S, { k: 'carry', from, to: a.z }); else if (cc && cc.bleed > 0) trace(S, { k: 'drop', from, to: a.z }); }
      p.zone = a.z;
      if (p.carrying) { const c = S.p[p.carrying]; if (active(c) && c.carriedBy === pid) c.zone = a.z; else p.carrying = null; }
      return;
    }
    case 'release': { const t = S.p[other(pid)]; if (t && t.subdued && t.subdued.hold && t.subdued.by === pid) { t.subdued = null; G.log(`${josa(me, '이')} ${josa(t.name, '을')} 놓아주었다.`); } return spend(G, 0.3); }
    case 'putDown': { const c = S.p[p.carrying]; if (c) { c.carriedBy = null; G.log(`${josa(me, '이')} ${josa(c.name, '을')} 내려놓았다.`); } p.carrying = null; return spend(G, 0.3); }
    case 'take': {
      if (invFull(p)) return (G.err = '소지품이 가득 찼습니다.');
      let list;
      if (a.from.startsWith('corpse:')) list = S.p[a.from.slice(7)].inv; else list = S.w[a.from];
      const i = list.indexOf(a.iid); if (i < 0) return (G.err = '이미 없다.');
      if (S.room.type === 'eatall' && a.from === 'table') return (G.err = '테이블 위의 것은 가져갈 수 없다. 먹을 수만 있다.');
      list.splice(i, 1); p.inv.push(a.iid);
      if (a.from === 'sofa') G.priv(pid, `소파 쿠션 사이에서 ${josa(itemName(S, a.iid, pid), '을')} 꺼냈다.`);
      return spend(G, 0.3);
    }
    case 'putStore': { const i = p.inv.indexOf(a.iid); if (i < 0) return; p.inv.splice(i, 1); S.w.store.push(a.iid); return spend(G, 0.3); }
    case 'drop': return drop(G, pid, a.iid);
    case 'give': {
      if (!active(o2)) return (G.err = '받을 사람이 없다.');
      if (invFull(o2)) return (G.err = '상대의 손이 가득 찼다.');
      const i = p.inv.indexOf(a.iid); if (i < 0) return;
      p.inv.splice(i, 1); o2.inv.push(a.iid);
      G.log(`${josa(me, '이')} ${o2.name}에게` + ` ${josa(itemName(S, a.iid), '을')} 건넸다.`);
      return spend(G, 0.3);
    }
    case 'eat': return eat(G, pid, a.iid);
    case 'eatTable': return eatTable(G, pid, a.iid);
    case 'cook': return a.iids ? cookMany(G, pid, a.iids) : cook(G, pid, a.iid);
    case 'drinkTap': {
      if (S.w.noWater === S.day) { G.priv(pid, '수도꼭지를 끝까지 돌렸다. 쇳소리만 나고 아무것도 나오지 않는다.'); return spend(G, 0.3); }
      p.drank = true; addHp(p, C.TAP_HP); if (once(p, 'tap')) addMp(G, p, 2);
      G.priv(pid, '물을 마셨다. 쇠 맛이 난다.'); return spend(G, 1);
    }
    case 'wash': addMp(G, p, 9, 'wash'); G.log(`${josa(me, '이')} 씻었다.`); return spend(G, 3);
    case 'toilet': addMp(G, p, 3, 'toilet'); G.priv(pid, '문을 잠그고 볼일을 봤다.'); return spend(G, 1);
    case 'bedRest': addMp(G, p, 5, 'bedrest'); G.priv(pid, '천장을 보고 누웠다. 천장 불이 지직거리는 소리만 들린다.'); return spend(G, 3);
    case 'sofaRest': addMp(G, p, 5, 'sofa'); G.priv(pid, '소파에 몸을 묻었다. 아주 잠깐 아무 생각도 들지 않았다.'); return spend(G, 2);
    case 'readShelf': case 'read': return readBook(G, pid, a.iid || pick(S.w.shelf));
    case 'burn': { const it = S.it[a.iid]; if (!it) return; removeItem(S, p, a.iid); addMp(G, p, 3, 'burn'); G.log(`${josa(me, '이')} 책을 태웠다. 종이가 말려 들어가며 잠깐 따뜻했다.`); return spend(G, 2); }
    case 'candle': { const it = S.it[a.iid]; it.uses = (it.uses ?? 3) - 1; addMp(G, p, 5, 'candle'); G.log(`${josa(me, '이')} 향초에 불을 붙였다. 라벤더 냄새가 번진다.`); if (it.uses <= 0) removeItem(S, p, a.iid); return spend(G, 1); }
    case 'tryKey': {
      if (S.w.lockOpen || !hasK(S, p, (k, it) => it.k === 'keys')) return;
      S.w.lockTried = (S.w.lockTried || 0) + 1;
      if (S.w.lockTried >= S.w.lockTries) {
        S.w.lockOpen = 1; const k = S.w.lockItem; const id = newItem(S, k, K[k].t === 'gun' ? { ammo: K[k].cap, fails: 0 } : K[k].uses ? { uses: K[k].uses } : {}); S.w.side.push(id);
        G.log(`${josa(me, '이')} ${S.w.lockTried}번째 열쇠로 협탁 서랍을 열었다. 안에 ${josa(K[k].t === 'gun' ? '총 한 자루' : K[k].n, '이')} 들어 있다.`, { big: true }); G.fx('unlock');
      } else G.priv(pid, `${S.w.lockTried}번째 열쇠도 맞지 않는다.`);
      return spend(G, 1);
    }
    case 'photo': {
      const it = S.it[a.iid]; if (!it) return; const who = a.who === 'self' ? pid : q; const t2 = S.p[who];
      it.uses = (it.uses ?? 5) - 1; if (it.uses <= 0) removeItem(S, p, a.iid);
      const ph = newItem(S, 'photo', { ofName: t2.name, ofPid: who, day: S.day }); if (invFull(p)) S.w.floor.push(ph); else p.inv.push(ph);
      G.log(`${josa(me, '이')} ${who === pid ? '자기 자신을' : josa(t2.name, '을')} 찍자 플래시가 터지고, 사진이 천천히 떠오른다.`); G.fx('click');
      return spend(G, 1);
    }
    case 'viewPhoto': {
      const it = S.it[a.iid]; if (!it) return; const subj = S.p[it.ofPid];
      if (subj && !subj.alive) { const up = Math.random() < 0.5; addMp(G, p, up ? 9 : -14); G.priv(pid, up ? `사진 속 ${josa(it.ofName, '이')} 살아 있던 그때처럼 웃고 있어서 버틸 힘이 조금 생긴다.` : `${it.ofName}의 얼굴을 오래 봤다. 사진 속 눈이 나를 따라온다.`); }
      else { addMp(G, p, 3, 'photo'); G.priv(pid, `DAY ${it.day}의 ${josa(it.ofName, '은')} 지금보다 조금 덜 지쳐 보인다.`); }
      return spend(G, 1);
    }
    case 'radio': { const i = (S.w.radioIdx || 0) % RADIO.length; S.w.radioIdx = i + 1; G.priv(pid, '라디오: ' + RADIO[i]); addMp(G, p, i % 2 ? -3 : 3, 'radio'); return spend(G, 2); }
    case 'cards': {
      if (!active(o2) || o2.sleep || o2.broken || o2.bound) return (G.err = '같이 할 사람이 없다.');
      G.log(`${josa(me, '이')} ${josa(o2.name, '과')} 카드 게임을 했다. ${pick(['한 판은 이기고 한 판은 졌다.', '몇 판째 같은 사람이 이긴다.', '규칙을 서로 다르게 알고 있었다.', '중간에 둘 다 말이 없어졌다.'])}`);
      addMp(G, p, 9, 'cards'); addMp(G, o2, 9, 'cards'); return spend(G, 4);
    }
    case 'paper': addMp(G, p, 9, 'paper'); G.log(`${josa(me, '이')} 종이에 ${a.mode}.`); return spend(G, 4);
    case 'plant': addMp(G, p, 5, 'plant'); G.priv(pid, S.day >= 4 ? '물을 주자 흙이 빨아들이는 소리가 너무 크게 들렸다.' : '물을 주자 잎이 조금 고개를 들었다.'); return spend(G, 1);
    case 'mirror': {
      if (S.day <= 2) { addMp(G, p, 5, 'mirror'); G.priv(pid, '거울 속 내가 나를 바라본다. 들여다보며 머리를 정리하니 조금 잘생겨진 것 같다. 아마도...'); }
      else { addMp(G, p, -9); G.priv(pid, pick(['거울 속 내가 한 박자 늦게 눈을 깜빡였다.', '거울 속 방에는 사람이 한 명뿐이다.', '거울 속 문이 열려 있다. 돌아보면 닫혀 있다.'])); }
      return spend(G, 1);
    }
    case 'mirrorBreak': {
      if (S.w.mirrorBroken) return;
      S.w.mirrorBroken = 1; const tool = hasK(S, p, (k) => k.t === 'blunt');
      if (!tool) hurt(G, pid, 5, { cause: 'self', by: pid });
      G.log(`${josa(me, '이')} 거울을 깨뜨렸다.`); G.fx('glass');
      const id = newItem(S, 'glass'); if (invFull(p)) S.w.floor.push(id); else p.inv.push(id);
      return spend(G, 1);
    }
    case 'tv': return tv(G, pid);
    case 'phone': {
      if (S.w.phoneRx) { const lines = []; for (let d = 1; d <= Math.min(S.day, 5); d++) lines.push(...PHONE_RX[d]); G.priv(pid, '휴대폰: 발신은 안 되고 수신만 된다.\n' + lines.slice(-4).join('\n')); }
      else G.priv(pid, '휴대폰: 신호는 없고 시계만 떠 있는데, 시간이 맞지 않고 볼 때마다 다르다.');
      return spend(G, 1);
    }
    case 'smoke': { const it = S.it[a.iid]; if (S.w.useSet.includes(a.iid)) S.w.used[a.iid] = pid; it.uses--; addHp(p, -2); addMp(G, p, 9, 'smoke'); G.log(`${josa(me, '이')} 담배를 피웠다.`); if (it.uses <= 0) removeItem(S, p, a.iid); return spend(G, 2); }
    case 'misc': { const it = S.it[a.iid], k = K[it.k]; if (S.w.useSet.includes(a.iid)) S.w.used[a.iid] = pid; it.uses = (it.uses ?? k.uses) - 1; addMp(G, p, k.mp, 'misc_' + it.k); G.priv(pid, it.k === 'lipbalm' ? '입술에 립밤을 발랐다.' : '향수를 뿌렸다. 방 안 냄새가 잠깐 바뀌었다.'); if (it.uses <= 0) removeItem(S, p, a.iid); return spend(G, 0.5); }
    case 'pill': return pill(G, pid, a);
    case 'med': return med(G, pid, a);
    case 'load': return load(G, pid, a.iid);
    case 'winOpen': {
      S.w.winOpen = 1;
      if (Math.random() < 0.3) { S.w.night = !S.w.night; G.log(S.w.night ? '창문을 여는 순간 바깥이 밤이 됐다. 방금까지 낮이었다.' : '창문을 여는 순간 바깥이 낮이 됐다. 눈이 부시다.', { big: true }); }
      G.priv(pid, S.w.night ? WINDOW_NIGHT[Math.min(S.day, 5)] : WINDOW[Math.min(S.day, 5)]); return spend(G, 0.5);
    }
    case 'winClose': S.w.winOpen = 0; return spend(G, 0.3);
    case 'winBreak': return winBreak(G, pid);
    case 'exitWindow': {
      if (!S.w.winBroken) return;
      unCarry(S, pid); p.onScale = false;
      p.away = 'window'; p.walk = 0; p.zone = 'away';
      // 15세 이상: 걷는 길 옆에 우물 같은 구멍 (두 군데, 왼쪽/오른쪽)
      if (ratingOf(S) >= 15 && !S.w.pits) { const st = shuffle([2, 3, 4, 5, 6, 7, 8]).slice(0, 2); S.w.pits = { [st[0]]: 'l', [st[1]]: 'r' }; }
      G.log(`${josa(me, '이')} 깨진 창틀을 넘어 바깥으로 나갔다.`, { big: true }); G.fx('door');
      return maybeEndDay(G);
    }
    case 'door': {
      const t = { handle: '손잡이가 헛돌 뿐 문은 그대로다.', knock: S.day >= 3 ? '벽을 두드리자 저쪽에서도 한 박자 늦게 똑같이 두드려 왔다.' : '벽을 두드리자 소리가 안으로 빨려 들어간다.', listen: pick(['아무 소리도 없다.', '멀리서 사이렌 같은 소리가 들리는데 어쩌면 노랫소리인지도 모르겠다.', '문 바로 너머에서 누군가 숨 쉬는 소리가 들린다.']) }[a.kind];
      if (a.kind === 'knock') G.fx('knock');
      G.priv(pid, t); return spend(G, 0.5);
    }
    case 'doorBreak': return doorBreak(G, pid);
    case 'exitDoor': {
      if (S.room.type === 'weight') {
        if (!weightOk(S, pid)) return (G.err = '숫자가 맞지 않습니다.');
        const cq = p.carrying; const c = cq && S.p[cq];
        if (c && active(c) && c.carriedBy === pid) { unCarry(S, pid); exitDoor(G, cq, false, true); }
        return exitDoor(G, pid);
      }
      else if (!S.w.open) return (G.err = '문이 열리지 않았다.');
      if (p.carrying && S.p[p.carrying] && active(S.p[p.carrying])) { const cq = p.carrying; unCarry(S, pid); exitDoor(G, cq, false, true); }
      return exitDoor(G, pid);
    }
    case 'sleep': {
      if (S.room.type === 'nosleep') S.w.f.sleptAny = 1, S.w.awake = 0;
      p.sleep = true; p.onScale = false; G.log(`${josa(me, '이')} 잠들었다.`);
      checkCond(G); return maybeEndDay(G);
    }
    case 'vigil': p.vigil = true; G.priv(pid, '잠들지 않기로 했다. 눈을 뜨고 밤을 버틴다.'); return maybeEndDay(G);
    case 'sexAsk': {
      if (!active(o2) || o2.sleep || o2.broken) return (G.err = '지금은 안 된다.');
      S.req = { id: 'r' + now36(G), from: pid, to: q, kind: 'sex', until: G.now + REQ_SEC * 1000 };
      G.priv(pid, `${o2.name}에게 손을 내밀었다. 대답을 기다린다.`);
      return;
    }
    case 'usePartner': return usePartner(G, pid, a);
    case 'useSelf': return useSelf(G, pid, a);
    case 'attack': return attack(G, pid, a.iid);
    case 'bomb': return bomb(G, pid, a);
    case 'phys': return phys(G, pid, a.kind);
    case 'bind': return bind(G, pid, a.iid);
    case 'unbind': { if (o2.bound && o2.bound.by === pid) { const iid = o2.bound.iid; o2.bound = null; if (!invFull(p)) p.inv.push(iid); else S.w.floor.push(iid); G.log(`${josa(me, '이')} ${josa(o2.name, '을')} 풀어줬다.`); } return spend(G, 1); }
    case 'surgery': return surgery(G, pid, a.iid);
    case 'draw': return draw(G, pid, a);
    case 'scale': { p.onScale = !!a.on; G.priv(pid, a.on ? '체중계 위에 올라섰다. 숫자가 흔들리다 멈춘다.' : '체중계에서 내려왔다.'); return spend(G, 0.3); }
    case 'offer': return offer(G, pid);
    case 'offerMem': return offerMem(G, pid);
    case 'gallows': return gallows(G, pid, a.who);
    case 'corpse': {
      const cp = S.p[a.q];
      if (a.kind === 'stay') { G.log(`${josa(me, '이')} ${cp.name}의 곁에 앉아 있었다.`); addMp(G, p, 3, 'corpse'); return spend(G, 3); }
      if (a.kind === 'cover') { G.log(`${josa(me, '이')} ${josa(cp.name, '을')} 덮어줬다.`); return spend(G, 1); }
      if (a.kind === 'kiss') {
        G.log(`${josa(me, '이')} 차가운 ${cp.name}의 입술에 입을 맞췄다.`, { big: true }); addMp(G, p, -30);
        S.w.f.kissAny = 1;
      if (S.room.type === 'kiss') { if (S.w.kissDay !== S.day) { S.w.kissDay = S.day; S.w.kissToday = 0; } if ((S.w.kissToday || 0) < 3) { S.w.kissToday = (S.w.kissToday || 0) + 1; S.w.kisses = (S.w.kisses || 0) + 1; } else G.priv(pid, '더 해도 아무 느낌이 없다.'); }
        checkCond(G); return spend(G, 1);
      }
      if (a.kind === 'sex') { G.log(`${josa(me, '이')} ${cp.name}의 곁에 누웠다. 불이 꺼졌다.`, { big: true }); G.fx('lights'); startScene(G, { kind: 'csex', from: pid, q: a.q, dark: true, label: '불이 꺼져 있다.' }); return; }
      return;
    }
    case 'cutCorpse': { if (a.slow) spend(G, 5); return cutScene(G, pid, a.q, a.part, a.iid, true); }
    case 'carryBody': {
      const cp = S.p[a.q]; if (!cp || cp.alive || cp.death.zone === 'held' || cp.out) return;
      if (invFull(p)) return (G.err = '소지품이 가득 찼습니다.');
      if (p.carrying) return (G.err = '이미 누군가를 업고 있다.');
      cp.death.zone = 'held'; cp.heldBy = pid;
      p.inv.push(newItem(S, 'body', { ofPid: a.q }));
      G.log(`${josa(me, '이')} ${josa(cp.name, '을')} 등에 업었다. 생각보다 훨씬 무겁다.`, { big: true });
      addMp(G, p, -5); return spend(G, 1);
    }
    case 'dropBody': return dropBody(G, pid, a.iid);
    case 'drawCorpse': {
      const cp = S.p[a.q], it = S.it[a.iid], k = it && K[it.k];
      if (S.room.type !== 'blood' || !cp || cp.alive || !k || !k.ml || !p.inv.includes(a.iid)) return;
      if (p.zone !== 'door' || !(cp.death.zone === 'door' || cp.death.zone === 'held')) return (G.err = '채혈 그릇 옆으로 시신을 옮겨야 한다.');
      if (cp.bloodLeft === undefined) cp.bloodLeft = Math.round(bloodOf(cp) * 0.5 / 50) * 50; // 이미 반쯤 빠져나갔다
      const ml = Math.min(k.ml, cp.bloodLeft); if (ml <= 0) return (G.err = '더 이상 나오지 않는다.');
      cp.bloodLeft -= ml; S.w.blood = (S.w.blood || 0) + ml;
      G.log(`${josa(me, '이')} ${cp.name}의 시신에서 검은 피를 ${ml}ml 천천히 뽑아냈다. (${S.w.blood}/${S.room.need} ml)`, { big: true });
      G.fx('drip'); addMp(G, p, -3); checkCond(G); return spend(G, 2);
    }
  }
}

// ── 장면: 시간이 걸리는 행동은 결과가 바로 나오지 않고 대화할 시간을 준다 ──
export const SCENE_MS = { cut: 600000, sex: 900000, surgery: 600000, gallows: 600000, csex: 900000, forced: 900000, bomb: 20000 };
function startScene(G, sc) {
  const S = G.S;
  if (S.scene) return false;
  const ms = SCENE_MS[sc.kind] || 600000;
  // 과정 롤플레이: R(관계)·G(상해: 절단·수술). 꺼져 있으면 바로 판정, 켜져 있으면 시간 제한 없이
  const grp = ['sex', 'csex', 'forced'].includes(sc.kind) ? 'r' : ['cut', 'surgery'].includes(sc.kind) ? 'g' : null;
  if (grp && !(S.rp && S.rp[grp])) { S.scene = { ...sc, at: G.now, until: G.now }; resolveScene(G); return true; }
  S.scene = grp ? { ...sc, at: G.now, until: 0, endless: 1 } : { ...sc, at: G.now, until: G.now + (S.opts.fast ? Math.min(ms, 20000) : ms) };
  freezeOn(G, 'scene');
  if (sc.dark) G.fx('dark');
  return true;
}
function resolveScene(G) {
  const S = G.S, sc = S.scene; if (!sc) return;
  S.scene = null; freezeOff(G, 'scene');
  const alive = (q) => S.p[q] && S.p[q].alive;
  switch (sc.kind) {
    case 'cut': if (alive(sc.from) || sc.corpse) cutPart(G, sc.from, sc.to, sc.part, sc.iid, sc.corpse); break;
    case 'sex': if (alive(sc.a) && alive(sc.b)) doSexNow(G, sc.a, sc.b); break;
    case 'surgery': if (alive(sc.from) && alive(sc.to)) surgeryNow(G, sc.from, sc.iid); break;
    case 'gallows': gallowsNow(G, sc.from, sc.who); break;
    case 'forced': if (alive(sc.from) && alive(sc.to)) {
      const f = S.p[sc.from], t = S.p[sc.to];
      G.sys('한참 뒤 불이 다시 켜졌다.');
      hurt(G, sc.to, 10, { by: sc.from, cause: 'killed' }); if (t.alive) addMp(G, t, -70);
      addMp(G, f, -14);
      S.w.f.sex = 1; spend(G, 5);
    } break;
    case 'csex': if (alive(sc.from)) { G.sys('한참 뒤 불이 다시 켜졌다.'); addMp(G, S.p[sc.from], -60); S.w.f.sex = 1; spend(G, 5); } break;
    case 'bomb': bombNow(G, sc.from, sc); break;
  }
  checkCond(G); checkEnd(G);
}
const now36 = (G) => G.now.toString(36) + Math.floor(Math.random() * 1000);

function initRoomPlayers(G) {
  const S = G.S, R = S.room;
  if (R.type === 'treat') for (const q of PIDS) { const p = S.p[q]; p.bleed = 5; p.hp = Math.round(p.hpMax * 0.6); }
  if (R.type === 'surgery') { const p = S.p[R.patient]; p.inner = true; p.bleed = 1; }
}
// ── 무작위 사건: 둘 다 3분 동안 아이템을 쓰지 않으면 ──
const ITEM_ACTS = new Set(['take', 'putStore', 'drop', 'give', 'eat', 'eatTable', 'cook', 'smoke', 'misc', 'pill', 'med', 'load', 'usePartner', 'useSelf', 'attack', 'bomb', 'draw', 'read', 'readShelf', 'burn', 'candle', 'radio', 'cards', 'phone', 'paper', 'surgery', 'bind', 'mirrorBreak', 'winBreak', 'doorBreak', 'offer', 'offerMem', 'gallows', 'cutCorpse']);
const IDLE_MS = 180000;
function idleEvent(G) {
  const S = G.S;
  if (S.phase !== 'play' || frozen(S) || S.scene) return;
  const idle = S.opts.fast ? 30000 : IDLE_MS;
  if (!S.lastAct) S.lastAct = G.now;
  if (G.now - S.lastAct < idle) return;
  S.lastAct = G.now;
  const act = PIDS.filter((q) => active(S.p[q]));
  if (!act.length) return;
  const avg = act.reduce((a, q) => a + lb(S.p[q]), 0) / act.length;
  const good = ['food', 'thing', 'knock', 'drip', 'daynight'], bad = ['blackout', 'voice', 'tv', 'cold', 'paper', 'flicker', 'nowater'];
  const pGood = clamp(0.4 + avg * 0.12, 0.15, 0.8); // 행운이 높을수록 좋은 일이 더 자주
  // 같은 날 같은 일은 두 번 일어나지 않는다
  const seen = (S.w.evDay === S.day && S.w.evSeen) || []; if (S.w.evDay !== S.day) { S.w.evDay = S.day; S.w.evSeen = []; }
  const g2 = good.filter((e) => !seen.includes(e)), b2 = bad.filter((e) => !seen.includes(e));
  let pool = Math.random() < pGood ? g2 : b2; if (!pool.length) pool = g2.concat(b2);
  if (!pool.length) return;
  const ev = pick(pool); S.w.evSeen.push(ev);
  runEvent(G, ev);
}
function runEvent(G, ev) {
  const S = G.S; const act = PIDS.filter((q) => active(S.p[q])); if (!act.length) return;
  const one = pick(act), p1 = S.p[one];
  switch (ev) {
    case 'blackout': G.log('불이 나가 사방이 캄캄해졌다. 몇 초 뒤 천장 불이 다시 켜졌는데, 방이 조금 낯설다.', { big: true }); G.fx('lights'); for (const q of act) addMp(G, S.p[q], -5); break;
    case 'knock': G.log('현관 쪽에서 노크 소리가 세 번 나더니 다시 조용해졌다.', { big: true }); G.fx('knock'); break;
    case 'voice': G.priv(one, pick(['누군가 당신의 이름을 불렀다. 처음 듣는 목소리였다.', '귓가에서 아주 가까이, "아직이야?" 하는 소리가 들렸다.', '화장실 쪽에서 누가 흐느끼는 소리가 들린다. 가 보면 아무도 없을 것이다.']), { warn: true }); addMp(G, p1, -5); break;
    case 'food': { const k = pick(['bread', 'can', 'choco', 'apple', 'snack']); S.w.store.push(newItem(S, k)); G.log(`${S.w.storeType === 'fridge' ? '냉장고' : '음식 상자'} 쪽에서 물건이 떨어지는 소리가 났다.`); break; }
    case 'paper': G.priv(one, `벽의 종이를 무심코 봤다. 글자가 잠깐 「${pick(['둘이 나갈 수 없는 방', '너만 나갈 수 있는 방', '이미 나간 방', '처음부터 없는 방'])}」으로 보였다. 다시 보니 그대로다.`); break;
    case 'tv': G.log('텔레비전이 혼자 켜졌다. 지지직거리는 화면 속에 이 방의 거실이 비치더니 곧 꺼졌다.', { big: true }); G.fx('tv'); for (const q of act) addMp(G, S.p[q], -3); break;
    case 'nowater': S.w.noWater = S.day; G.log('벽 속에서 쿨럭, 하는 소리가 나더니 수도꼭지에서 물이 끊겼다. 오늘은 더 나오지 않는다.', { big: true }); G.fx('drip'); break;
    case 'flicker': G.log('천장 불이 한참 깜빡였다. 깜빡일 때마다 벽이 조금씩 다가온다.'); break;
    case 'drip': G.log('벽 안쪽에서 물방울이 떨어지는 소리가 일정하게 들린다. 세면대는 잠겨 있다.'); G.fx('drip'); break;
    case 'thing': { const k = pick(['candle', 'cards', 'vitamin', 'towel', 'water', 'paper']); S.w.floor.push(newItem(S, k, K[k].uses ? { uses: K[k].uses } : {})); G.log('거실 바닥에 처음 보는 물건이 놓여 있다. 아까는 없었다.'); break; }
    case 'cold': G.log('갑자기 입김이 보일 만큼 방이 추워졌다가 곧 원래대로 돌아왔다.'); break;
    case 'daynight': S.w.night = !S.w.night; G.log(S.w.night ? '아직 낮이어야 하는데 창밖이 순식간에 어두워져 밤이 되었다.' : '창밖이 순식간에 밝아져 낮이 되었다.'); break;
  }
}
// ── 방 밖: 창문 너머(걷기) / 부서진 문 너머(흰 공간) ──
const VOID_DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function awayAct(G, pid, a) {
  const S = G.S, p = S.p[pid];
  if (p.broken && p.away === 'window') { p.broken = false; p.calmed = false; p.mp = Math.max(1, p.mp); } // 예전 판에서 창밖에서 무너진 채 멈춘 사람 풀어 주기
  if (p.broken) return (G.err = '움직일 수 없다.');
  if (p.away === 'window') {
    if (a.t === 'walkOn') {
      p.walk = (p.walk || 0) + 1; addMp(G, p, -10);
      G.fx('walk');
      if (p.walk >= 10) {
        p.away = null; p.out = { via: 'window', day: S.day };
        G.priv(pid, '문을 열었다.'); G.log(`창문 너머로 나간 ${josa(p.name, '은')} 돌아오지 않았다.`, { big: true });
        checkEnd(G); return;
      }
      return spend(G, 1);
    }
    if (a.t === 'pitIn') {
      if (!(S.w.pits && S.w.pits[p.walk || 0]) || ratingOf(S) < 15) return (G.err = '여기에는 구멍이 없다.');
      p.away = 'pit'; p.pitAt = G.now; G.fx('fall', { to: pid }); G.fx('thudFar', { to: other(pid) });
      G.priv(pid, '구멍 가장자리에 발을 올리자 그대로 빠졌다. 한참을 떨어져 바닥에 부딪히는 순간 몸 안에서 뼈가 꺾이는 소리가 났다.');
      G.log(`창밖 아래쪽에서 무거운 것이 떨어지는 소리가 났다.`, { big: true });
      hurt(G, pid, Math.floor(p.hpMax * 0.5), { cause: 'fall', bleed: 5 });
      checkEnd(G); return spend(G, 1);
    }
    if (a.t === 'walkBack') {
      // 한 걸음씩 뒤로. 창문 앞(0)에서 한 번 더 가면 방으로 들어온다.
      if ((p.walk || 0) > 0) { p.walk--; return spend(G, 1); }
      p.away = null; p.walk = 0; p.zone = 'liv';
      G.log(`${josa(p.name, '이')} 창틀을 넘어 다시 방으로 들어왔다. 얼굴이 하얗다.`, { big: true });
      return spend(G, 1);
    }
    return (G.err = '여기서는 할 수 없다.');
  }
  if (p.away === 'pit') {
    if (a.t === 'pitLook') { G.priv(pid, pick(['위로 하얀 구멍이 작게 보인다. 손이 닿지 않는다.', '벽이 미끄럽다. 손톱이 들어가지 않는다.', '바닥이 따뜻하게 젖어 간다.', '위에서 바람 한 점 내려오지 않는다.'])); return spend(G, 1); }
    return (G.err = '구멍 바닥이다. 올라갈 수 없다.');
  }
  if (p.away === 'void') return voidAct(G, pid, a);
}
// ── 부서진 문 너머 ──────────────────────────────────────────────────
// 한 방향으로 뻗은 하얀 복도. 걸음(s)은 문에서부터 센다.
// 문이 안 보이는 곳(DOOR_GONE)부터 뒤에서 검은 것(bk)이 나타나, 한 걸음마다 두 걸음씩 다가온다.
// 검은 것이 따라잡으면 몸이 굳는다: 멘탈 1에서 버티고 체력이 2분마다 1씩 빠진다.
// 남은 사람이 문을 다시 부수고 들어와 닿으면, 굳은 사람은 멘탈 0으로 떨어져 날뛴다(상대를 붉은 것으로 본다).
// 구하러 온 사람은 공격해서 이겨야(몰래 +1) 상대를 기절시켜 업고 문으로 돌아올 수 있다.
const VD = { DOOR_GONE: 6, GAP: 6, ZONE: 3, FAINT: 43 };
function voidVictim(S) { return PIDS.find((q) => { const pp = S.p[q]; return active(pp) && pp.away === 'void' && pp.void && !pp.void.rescue; }); }
function voidHopeless(S, pid) { // 구하러 올 사람이 없으면 버티지 못한다
  const p = S.p[pid]; if (!p.void || p.void.rescue) return false;
  const o = S.p[other(pid)]; return !active(o);
}
function voidMinute(G, pid, M) {
  const S = G.S, p = S.p[pid], v = p.void;
  if (v.rescue) return;
  if (v.caught && voidHopeless(S, pid)) { G.priv(pid, '아무도 오지 않았다.'); return die(G, pid, 'void'); }
  if (v.caught && !v.faint && !v.mad && M % 2 === 0) hurt(G, pid, 1, { cause: 'void' });
  if (v.bk != null && !v.caught && M % 3 === 0) { v.bk += 1; voidCatch(G, pid); }
}
function voidCatch(G, pid) {
  const S = G.S, p = S.p[pid], v = p.void;
  if (v.caught || v.bk == null || v.bk < v.s) return;
  v.caught = 1; p.mp = 1;
  G.fx('voidCaught', { to: pid });
  G.priv(pid, '검은색이 전부 번졌다. 움직일 수 없다.', { warn: true });
  G.log(`${p.name}의 몸이 굳었다.`, { big: true });
}
function voidReturn(G, pid) { // 문으로 돌아온다 (업힌 사람도 같이)
  const S = G.S, p = S.p[pid], M = (S.day - 1) * DAY_MIN + S.tickMin;
  const back = (pp) => { pp.away = null; pp.void = null; pp.zone = 'door'; pp.bleedGrace = M + 1; };
  const c = p.carrying && S.p[p.carrying];
  unCarry(S, pid); back(p);
  if (c) {
    back(c);
    c.mp = 0; breakMind(G, c);
    G.log(`${josa(p.name, '이')} ${josa(c.name, '을')} 업고 부서진 문으로 돌아왔다.`, { big: true });
  } else G.log(`${josa(p.name, '이')} 부서진 문으로 돌아왔다.`, { big: true });
  S.w.doorBroken = 0; S.w.doorHits = 0; S.w.doorPick = 0; // 문은 다시 닫힌다
  G.fx('door');
}
function voidAct(G, pid, a) {
  const S = G.S, p = S.p[pid];
  const v = p.void || (p.void = { s: 0 });
  if (v.rescue) return rescueAct(G, pid, a);
  if (v.caught) {
    if (!v.mad) return (G.err = '몸이 움직이지 않는다.');
    if (v.faint) return (G.err = '아무것도 느껴지지 않는다.');
    const q = other(pid), r = S.p[q];
    if (a.t === 'voidAtk') { // 붉은 것을 공격한다
      v.atkAt = G.now;
      const ok = voidDice(G, pid, q, 0, '공격');
      if (ok) { hurt(G, q, 12, { by: pid, cause: 'killed' }); if (r.void) r.void.s = Math.max(0, r.void.s - 2); G.log(`${josa(p.name, '이')} 짐승처럼 달려들었다. ${josa(r.name, '이')} 크게 다쳐 뒤로 밀려났다.`, { big: true }); G.fx('hit'); }
      else { hurt(G, pid, 6, { by: q, cause: 'killed' }); G.log(`${josa(p.name, '이')} 달려들다 나동그라졌다.`); }
      return spend(G, 1);
    }
    if (a.t === 'voidFlee') { // 도망친다: 몸에서 무언가가 빠르게 빠져나가고, 버틸 만큼만 남으면 기절
      const from = p.hp;
      if (p.hp > VD.FAINT) p.hp = VD.FAINT;
      v.faint = 1;
      G.fx('drain', { to: pid, from, hp: p.hp });
      G.priv(pid, '도망치는 동안 몸에서 힘이 빠르게 새어 나간다.', { warn: true });
      G.log(`${josa(p.name, '이')} 비명을 지르며 달아나다 쓰러졌다.`, { big: true });
      G.fx('thud', { to: q }); G.fx('fallDown', { to: pid });
      return spend(G, 1);
    }
    return (G.err = '공격하거나 도망칠 수밖에 없다.');
  }
  if (a.t === 'voidMove' || a.t === 'voidBack') {
    const fwd = a.t === 'voidMove' && (a.dir === 'up' || a.dir === 'fwd');
    if (!fwd) {
      if (v.s <= 0) { voidReturn(G, pid); return spend(G, 0.5); }
      if (v.bk != null) return (G.err = '돌아갈 곳이 보이지 않는다. 뒤가 검다.');
      v.s -= 1; G.priv(pid, '돌아가자 부서진 문이 보인다.');
      return spend(G, 0.5);
    }
    v.s += 1;
    if (v.bk == null && v.s >= VD.DOOR_GONE) { v.bk = v.s - VD.GAP; G.priv(pid, '뒤를 돌아보니 문은 보이지 않고 멀리서 검은 것이 번져 온다.', { warn: true }); }
    else if (v.bk != null) { v.bk += 2; addMp(G, p, -6); G.priv(pid, pick(['검은 것이 한 걸음에 두 걸음씩 가까워졌다.', '눈앞이 젖어 든다.', '땅이 기운다.', '뒤에서 아무 소리도 나지 않는다. 그게 더 무섭다.'])); }
    else G.priv(pid, pick(['끝없이 하얗다.', '발자국이 남지 않는다.', '아주 멀리서 전등이 지직거리는 소리가 난다.']));
    voidCatch(G, pid);
    return spend(G, 0.5);
  }
  return (G.err = '여기서는 할 수 없다.');
}
// 주사위: 1d10 + 행운. 구하러 온 사람은 몰래 +1 (화면에는 안 보임)
function voidDice(G, a, b, hidden, label) {
  const S = G.S, pa = S.p[a], pb = S.p[b];
  const ra = d10(), rb = d10(), ma = lb(pa), mb = lb(pb);
  const ha = S.p[a].void?.rescue ? 1 : 0, hb = S.p[b].void?.rescue ? 1 : 0;
  G.dice(`${label} — ${pa.name} ${ra}${fmtB(ma)}=${ra + ma} vs ${pb.name} ${rb}${fmtB(mb)}=${rb + mb}`);
  G.fx('dice');
  return ra + ma + ha > rb + mb + hb || (ra + ma + ha === rb + mb + hb && ha > hb);
}
function rescueAct(G, pid, a) {
  const S = G.S, p = S.p[pid], v = p.void, q = other(pid), t = S.p[q];
  const tv = active(t) && t.away === 'void' && t.void && !t.void.rescue ? t.void : null;
  const zone = tv ? Math.max(1, tv.s - VD.ZONE) : 99;
  if (a.t === 'voidMove' || a.t === 'voidBack') {
    const fwd = a.t === 'voidMove' && (a.dir === 'up' || a.dir === 'fwd');
    if (!fwd) {
      if (v.s <= 0) { voidReturn(G, pid); return spend(G, 0.5); }
      v.s -= 1; G.priv(pid, p.carrying ? '업고 돌아가는 등이 무겁다.' : '왔던 길로 돌아간다.');
      return spend(G, 0.5);
    }
    if (p.carrying) return (G.err = '업은 채로는 돌아가야 한다.');
    if (tv && v.s >= tv.s) return (G.err = '더 갈 곳이 없다.');
    v.s += 1;
    if (tv && v.s >= zone) { addMp(G, p, -6); G.priv(pid, v.s === zone ? '검은 곳으로 들어왔다. 머리가 울린다.' : '검은 얼룩이 시야를 덮는다.'); }
    else G.priv(pid, tv ? `하얀 길 앞쪽이 검은데 ${josa(t.name, '은')} 저 안에 있다.` : '하얀 곳에 아무도 없다.');
    if (tv && v.s >= tv.s && tv.caught && !tv.mad) { // 닿았다: 굳어 있던 사람이 날뛰기 시작한다
      tv.mad = 1; t.mp = 0;
      G.fx('voidMad', { to: q });
      G.log(`${josa(t.name, '이')} 날뛰기 시작했다.`, { big: true });
      G.priv(q, '붉은 것이 다가왔다. 나를 찾고 있다.', { warn: true });
    }
    return spend(G, 0.5);
  }
  if (!tv || v.s < tv.s) return (G.err = '여기서는 할 수 없다.');
  if (a.t === 'voidAtk') {
    if (tv.faint) return (G.err = '이미 쓰러져 있다.');
    const ok = voidDice(G, pid, q, 1, '제압');
    if (ok) { tv.faint = 1; hurt(G, q, 8, { by: pid, cause: 'killed' }); G.log(`${josa(p.name, '이')} ${josa(t.name, '을')} 쓰러뜨렸다. ${josa(t.name, '은')} 정신을 잃었다.`, { big: true }); G.fx('thud', { to: pid }); G.fx('fallDown', { to: q }); }
    else { hurt(G, pid, 10, { by: q, cause: 'killed' }); G.log(`${josa(t.name, '이')} ${josa(p.name, '을')} 밀쳐 냈다.`, { big: true }); G.fx('hit'); }
    return spend(G, 1);
  }
  if (a.t === 'voidCarry') {
    if (!tv.faint) return (G.err = '날뛰는 사람은 업을 수 없다. 먼저 제압해야 한다.');
    p.carrying = q; t.carriedBy = pid;
    G.log(`${josa(p.name, '이')} ${josa(t.name, '을')} 업었다.`, { big: true });
    return spend(G, 1);
  }
  return (G.err = '여기서는 할 수 없다.');
}
const SOFT_ROOMS = ['kiss', 'sex', 'truth', 'love', 'memory'];
const START_WEAPONS = ['knife', 'fknife', 'awl', 'icepick', 'scissors', 'hammer', 'bat', 'pipe', 'wrench'];
function startPlay(G) {
  const S = G.S;
  S.rp = { r: PIDS.every((q) => !S.p[q] || S.p[q].rpR), g: PIDS.every((q) => !S.p[q] || S.p[q].rpG) }; // 한 사람이라도 끄면 꺼짐
  S.lastAct = G.now;
  S.phase = 'play'; S.day = 1; S.dayStart = G.now; S.spent = 0; S.tickMin = 0;
  G.logs.push({ t: 'day', text: 'DAY 1', ts: G.now });
  const R = S.room;
  G.sys('눈을 뜨니 처음 보는 방이었다. 천장 불빛이 하얗고, 바로 옆에 누군가 쓰러져 있다.');
  // 두 사람 모두 같은 무기를 하나씩 (한쪽만 유리하지 않게)
  // 수위가 낮은 방(키스·성관계·진실·사랑·기억)은 주머니에 넣지 않고, 같은 무기 두 개를 테이블과 부엌 수납장에 둔다
  const wk = pick(START_WEAPONS);
  if (ratingOf(S) < 15) { /* 12세: 시작 무기 없음 */ }
  else if (SOFT_ROOMS.includes(R.type)) { put(S, 'table', wk); put(S, 'cab', wk); }
  else for (const q of PIDS) { const pp = S.p[q]; if (!pp || !active(pp)) continue; pp.inv.push(newItem(S, wk)); G.priv(q, '주머니에 처음 보는 물건이 들어 있다.'); }
  if (R.type === 'treat') {
    const s = { blade: '둔탁한 소리에 이어 비명이 들렸다. 누구의 비명인지 모르겠다.', blunt: '뼈가 부러지는 소리가 두 번 났고, 그중 한 번은 내 몸에서 났다.', gun: '총성이 두 발 울리고 귀가 먹먹해지더니 옆구리가 뜨거워졌다.' }[R.weapon];
    G.sys(s); G.fx(R.weapon === 'gun' ? 'gun' : 'hit');
    G.sys('둘 다 피를 쏟고 있다. 바닥이 금방 붉어진다. 구급상자는 화장실에 하나뿐이다.');
  }
  if (R.type === 'surgery') G.priv(R.patient, '배 속 깊은 곳이 뜨겁다. 안에서 피가 새고 있다.');
}

function maybeEndDay(G) {
  const S = G.S;
  const act = PIDS.filter((q) => active(S.p[q]));
  const done = act.every((q) => { const pp = S.p[q]; return pp.sleep || pp.vigil || pp.bound || pp.broken || pp.away; });
  if (act.length && done) { G.sys('밤이 지나간다.'); newDay(G); }
}

export const legsLost = (p) => (p.cut ? (p.cut.lleg ? 1 : 0) + (p.cut.rleg ? 1 : 0) : 0);
export const legless = (p) => legsLost(p) > 0;
// 다리는 붙어 있는데 발만 없는 쪽 수
export const feetOnlyLost = (p) => (p.cut ? (p.cut.lfoot && !p.cut.lleg ? 1 : 0) + (p.cut.rfoot && !p.cut.rleg ? 1 : 0) : 0);
// 양손이 다 없으면(손이든 팔이든) 물건 다루는 데 시간이 두 배
export const handless = (p) => !!(p.cut && p.cut.lhand && p.cut.rhand);
function removeItem(S, p, iid) { const i = p.inv.indexOf(iid); if (i >= 0) p.inv.splice(i, 1); delete S.it[iid]; }

function dropBody(G, pid, iid) {
  const S = G.S, p = S.p[pid], it = S.it[iid]; if (!it || it.k !== 'body') return;
  const cp = S.p[it.ofPid]; removeItem(S, p, iid);
  if (cp) { cp.death.zone = p.zone === 'away' ? 'liv' : p.zone; cp.heldBy = null; G.log(`${josa(p.name, '이')} ${josa(cp.name, '을')} 바닥에 내려놓았다.`); }
  return spend(G, 0.5);
}
function drop(G, pid, iid) {
  const S = G.S, p = S.p[pid], it = S.it[iid], k = K[it.k] || {};
  if (it.k === 'body') return dropBody(G, pid, iid);
  const i = p.inv.indexOf(iid); if (i < 0) return;
  p.inv.splice(i, 1);
  const multi = k.reuse || ['gun', 'blade', 'blunt', 'bind', 'bomb'].includes(k.t);
  if (multi) { S.w.floor.push(iid); G.priv(pid, `${josa(itemName(S, iid, pid), '을')} 거실 바닥에 내려놓았다.`); }
  else { if (['food', 'raw', 'drink', 'meat'].includes(k.t)) { S.w.f.discardFood = S.w.f.discardFood || {}; S.w.f.discardFood[pid] = 1; } G.priv(pid, `${josa(itemName(S, iid, pid), '을')} 버렸다.`); delete S.it[iid]; }
  if (S.room.type === 'betray' && S.room.opt === 'fed') checkCond(G);
  return spend(G, 0.3);
}

function eatEffects(G, pid, iid, fromOther) {
  const S = G.S, p = S.p[pid], it = S.it[iid], k = K[it.k] || {};
  if (it.k === 'meat') {
    if ((p.meatToday || 0) >= C.MEAT_DAY) { G.priv(pid, '목구멍이 거부한다. 오늘은 더 넘어가지 않는다.'); return false; }
    p.meatToday = (p.meatToday || 0) + 1; it.kg -= 1; S.w.meatEaten = (S.w.meatEaten || 0) + 1;
    if (it.rot && d10() + lb(p) < 6) { hurt(G, pid, 20, { cause: 'poison' }); addMp(G, p, -14); G.log(`${josa(p.name, '이')} 썩은 살점을 삼켰다. 속이 뒤집힌다.`); }
    else if (it.rot) { addMp(G, p, -14); G.log(`${josa(p.name, '이')} 썩은 살점을 삼켰다. 이상하게 아무렇지도 않다.`); }
    else { addHp(p, it.cooked ? 15 : 10); addMp(G, p, it.cooked ? -5 : -14); G.log(`${josa(p.name, '이')} ${it.ofName}의 ${josa(PARTS[it.part].n, '을')} 1kg 먹었다.`); }
    p.ate = true;
    if (it.kg <= 0) { for (const q of PIDS) { const pp = S.p[q]; if (pp) { const j = pp.inv.indexOf(iid); if (j >= 0) pp.inv.splice(j, 1); } } delete S.it[iid]; }
    return true;
  }
  if (it.rot) {
    const r = d10(), b = lb(p), ok = r + b >= 6;
    G.dice(`${p.name} 상한 음식: 1d10=${r}${fmtB(b)} → ${r + b} · ${ok ? '무사' : '탈남'} (6 이상)`, { to: pid });
    if (ok) { addHp(p, Math.round((k.hp || 0) / 2)); G.priv(pid, `${josa(itemName(S, iid, pid), '은')} 상해 있었지만 다행히 탈이 나지 않았다.`); }
    else { hurt(G, pid, 15, { cause: 'poison' }); addMp(G, p, -5); G.priv(pid, `${josa(itemName(S, iid, pid), '은')} 상해 있었다. 속이 뒤집힌다.`); }
  }
  else { addHp(p, (k.hp || 0) + (it.bonus || 0) + (it.hpX || 0)); if (it.mpX) addMp(G, p, it.mpX, 'eat'); if (k.mp > 0) addMp(G, p, k.mp, 'eat'); else if (k.mp < 0) addMp(G, p, k.mp); G.priv(pid, `${josa(itemName(S, iid, pid), '을')} ${k.t === 'drink' ? '마셨다' : '먹었다'}.`); }
  if (k.alc && !it.rot) { p.drunk = (p.drunk || 0) + k.alc; G.priv(pid, p.drunk >= 3 ? '세상이 기울어 있다. 손에 힘이 들어가지 않는다.' : '얼굴이 달아오르고 조금 취기가 돈다.'); }
  if (k.t !== 'drink' || it.k === 'milk') p.ate = true;
  if (k.t === 'drink' && !k.alc) p.drank = true;
  return true;
}
function eat(G, pid, iid) {
  const S = G.S, p = S.p[pid], it = S.it[iid];
  const ok = eatEffects(G, pid, iid);
  if (!ok) return;
  if (S.w.useSet.includes(iid)) S.w.used[iid] = pid; // 물건 사용 방: 자기가 먹어도 사람에게 쓴 것
  if (it.k !== 'meat') { removeItem(S, p, iid); }
  checkCond(G);
  return spend(G, it?.k === 'meat' ? 3 : 1);
}
function eatTable(G, pid, iid) {
  const S = G.S, p = S.p[pid], it = S.it[iid], k = K[it.k];
  const i = S.w.table.indexOf(iid); if (i < 0) return;
  S.w.table.splice(i, 1); delete S.it[iid];
  G.log(`${josa(p.name, '이')} 테이블 위의 ${josa(k.n, '을')} 삼켰다.`);
  if (k.hp) { if (k.hp < 0) hurt(G, pid, -k.hp, { cause: 'poison' }); else addHp(p, k.hp); }
  if (k.mp) addMp(G, p, k.mp);
  if (k.bleed) p.bleed += k.bleed;
  if (k.crash) p.crash = k.crash;
  if (k.doom && p.alive) { p.doom = { at: (S.day - 1) * 15 + S.tickMin + k.doom, cause: 'poison' }; G.priv(pid, '목구멍 안쪽이 이상하게 쓰리다.'); }
  if (it.k === 'drug') G.priv(pid, '머릿속이 하얗게 밝아진다. 지금만큼은 모든 게 괜찮다.');
  checkCond(G);
  return spend(G, 1);
}
function cookMany(G, pid, iids) {
  const S = G.S, p = S.p[pid];
  iids = [...new Set(iids || [])].filter((i) => p.inv.includes(i) && (K[S.it[i]?.k]?.t === 'raw' || K[S.it[i]?.k]?.ing)).slice(0, 3);
  if (!iids.length) return (G.err = '재료를 골라 주세요.');
  const kinds = iids.map((i) => S.it[i].k).sort();
  const onlyRamen = kinds.every((k) => k === 'ramen');
  if (!onlyRamen && !hasK(S, p, (k) => k.t === 'blade')) return (G.err = '재료를 손질할 칼이 필요하다.');
  const rotten = iids.some((i) => S.it[i].rot);
  const uniq = [...new Set(kinds)].sort();
  // 특별한 이름이 있는 조합(김치찌개 등)은 그대로, 나머지는 주재료 기준으로 이름을 짓는다
  const special = { 'ham+kimchi+tofu': 1, 'kimchi+tofu': 1, 'flour+scallion': 1, 'egg+flour+scallion': 1 };
  let out = special[uniq.join('+')] ? RECIPES[uniq.join('+')] : (uniq.length === 1 && uniq[0] === 'ramen' ? 'ramenC' : 'dMystery');
  const extra = {};
  if (out === 'dMystery') {
    extra.name = dishName(uniq);
    extra.hpX = Math.round(kinds.reduce((a, k) => a + Math.max(1, K[k].hp || 1), 0) * 1.5 + 8 * uniq.length + 6);
    extra.mpX = 4 + 3 * uniq.length;
  } else if (kinds.length > uniq.length) extra.hpX = (kinds.length - uniq.length) * 8; // 같은 재료를 더 넣으면 양이 늘어난다
  if (rotten) extra.rot = 1;
  if (p.inv.some((i) => S.it[i]?.k === 'cookbook')) extra.bonus = 10;
  for (const i of iids) removeItem(S, p, i);
  const id = newItem(S, out, extra); p.inv.push(id);
  addMp(G, p, 5, 'cook');
  G.log(`${josa(p.name, '이')} ${josa(kinds.map((k) => K[k].n).join(', '), '으로')} ${josa(extra.name || K[out].n, '을')} 만들었다.`);
  return spend(G, 3);
}
function cook(G, pid, iid) {
  const S = G.S, p = S.p[pid], it = S.it[iid], k = K[it.k] || {};
  if (it.k === 'meat') { it.cooked = 1; G.log(`${josa(p.name, '이')} 고기를 구웠다. 냄새가 방에 퍼진다.`); return spend(G, 3); }
  if (k.t === 'raw' && !hasK(S, p, (kk) => kk.t === 'blade')) return (G.err = '손질할 칼이 필요하다.');
  const nk = k.cook; removeItem(S, p, iid); const cb = p.inv.some((i) => S.it[i]?.k === 'cookbook'); const id = newItem(S, nk, cb ? { bonus: 10 } : {}); p.inv.push(id);
  addMp(G, p, 5, 'cook'); G.log(`${josa(p.name, '이')} ${josa(K[nk].n, '을')} 만들었다.`);
  return spend(G, 3);
}
function readBook(G, pid, iid) {
  const S = G.S, p = S.p[pid], it = S.it[iid]; if (!it) return (G.err = '읽을 책이 없다.');
  const k = K[it.k] || {}; const cat = k.read || 'lit';
  const pool = READS[cat] || READS.lit; const used = S.w.readUsed[cat] || [];
  const left = pool.map((_, i) => i).filter((i) => !used.includes(i));
  if (!left.length) { G.priv(pid, `${josa(k.n, '은')} 이미 다 읽었다. 같은 내용이다.`); return spend(G, 1); }
  const i = pick(left); S.w.readUsed[cat] = [...used, i];
  G.priv(pid, `『${k.n}』 — ${pool[i]}`);
  if ((k.mp || 0) > 0) addMp(G, p, k.mp, 'read'); else addMp(G, p, k.mp || 0);
  return spend(G, 3);
}
function sedate(G, by, to) {
  const S = G.S, t = S.p[to]; if (!active(t)) return;
  t.sleep = true; t.sedated = 1;
  if (t.broken) { t.calmed = true; t.subdued = { by, day: S.day }; }
  else t.wakeAt = (S.day - 1) * DAY_MIN + S.tickMin + 6; // 게임 시간 6분 뒤 깬다
  G.log(`${josa(t.name, '이')} 주사를 맞고 스르르 잠들었다.`, { big: true });
  checkCond(G); maybeEndDay(G);
}
function pill(G, pid, a) {
  const S = G.S, p = S.p[pid], it = S.it[a.iid];
  if (it && S.w.useSet.includes(a.iid)) { S.w.used[a.iid] = pid; checkCond(G); }
  if (it.k === 'vitamin') { it.uses = (it.uses ?? 5) - 1; if (once(p, 'vitamin')) addHp(p, 5); G.priv(pid, '비타민을 삼켰다.'); if (it.uses <= 0) removeItem(S, p, a.iid); return spend(G, 0.3); }
  if (it.k === 'sedative') { removeItem(S, p, a.iid); G.log(`${josa(p.name, '이')} 스스로 주사를 놓았다.`); sedate(G, pid, pid); return; }
  if (it.k === 'pain') { it.uses--; addHp(p, 9); addMp(G, p, 5, 'pain'); G.priv(pid, '진통제를 삼켰다.'); if (it.uses <= 0) removeItem(S, p, a.iid); return spend(G, 0.5); }
  if (it.k === 'sleepPill') {
    if (a.all) { removeItem(S, p, a.iid); p.doom = { at: (S.day - 1) * 15 + S.tickMin + 8, cause: 'poison' }; p.sleep = true; G.log(`${josa(p.name, '이')} 약을 한 움큼 삼키고 누웠다.`); S.w.f.selfHarm = S.w.f.selfHarm || {}; S.w.f.selfHarm[pid] = 1; checkCond(G); return maybeEndDay(G); }
    it.uses--; if (it.uses <= 0) removeItem(S, p, a.iid); p.sleep = true; p.sedated = 1; p.wakeAt = (S.day - 1) * DAY_MIN + S.tickMin + 6; G.log(`${josa(p.name, '이')} 약을 먹고 잠들었다.`); return maybeEndDay(G);
  }
}
function med(G, pid, a) {
  const S = G.S, p = S.p[pid], it = S.it[a.iid];
  const tq = a.tgt === 'self' ? pid : other(pid), t = S.p[tq];
  if (S.w.useSet.includes(a.iid)) S.w.used[a.iid] = tq;
  applyMed(G, pid, tq, a.iid); checkCond(G);
  return spend(G, 2);
}
function applyMed(G, by, tq, iid) {
  const S = G.S, t = S.p[tq], it = S.it[iid], p = S.p[by];
  const who = by === tq ? `${josa(t.name, '이')} 자기 상처를` : `${josa(p.name, '이')} ${t.name}의 상처를`;
  if (it.k === 'kit') {
    const r = d10(), b = lb(p), tot = r + b, ok = tot >= 4;
    G.dice(`구급상자: ${p.name} 1d10=${r}${fmtB(b)} → ${tot} · ${ok ? '성공' : '실패 (반만 치료)'} (4 이상 성공)`); G.fx('dice');
    if (ok) { addHp(t, it.heal || 35); if (!t.inner) t.bleed = 0; else t.bleed = Math.max(1, t.bleed - 1); G.log(`${who} 구급상자로 치료했다.`); }
    else { addHp(t, Math.round((it.heal || 35) / 2)); t.bleed = Math.max(t.inner ? 1 : 0, (t.bleed || 0) - 1); G.log(`${who} 치료하려 했지만 손이 떨렸다. 반쯤만 막았다.`); }
    S.w.f.kitUsed = 1; removeItem(S, p, iid);
  } else {
    const had = (t.bleed || 0) > 0;
    t.bleed = t.inner ? t.bleed : Math.floor((t.bleed || 0) / 2);
    if (had) G.log(`${who} ${it.k === 'towel' ? '수건으로' : '붕대로'} 눌러 지혈했다.`);
    else G.log(`${josa(p.name, '이')} ${by === tq ? '자기' : t.name + '의'} 팔에 ${it.k === 'towel' ? '수건을 둘렀다' : '붕대를 감았다'}.`); // 피가 안 나는데 쓴 경우
    removeItem(S, p, iid);
  }
  markUsed(G, iid, tq);
  checkCond(G);
}
function markUsed(G, iid, tq) { if (G.S.w.useSet.includes(iid)) { G.S.w.used[iid] = tq; checkCond(G); } }

function load(G, pid, iid) {
  const S = G.S, p = S.p[pid], it = S.it[iid], k = K[it.k];
  const ammo = hasK(S, p, (kk, ii) => ii.k === 'ammo' && ii.for === it.k); if (!ammo) return;
  const r = d10(), b = lb(p), tot = r + b;
  G.dice(`${p.name} 장전 판정: 1d10=${r} ${b >= 0 ? '+' : ''}${b} → ${tot} (5 이상 성공)`, { to: pid });
  if (tot >= 5) { it.ammo = k.cap; removeItem(S, p, ammo); G.priv(pid, '철컥, 장전됐다.'); G.fx('load'); }
  else { it.fails = (it.fails || 0) + 1; if (it.fails >= 3) { it.broken = 1; G.priv(pid, '총 안에서 부품이 부러지는 소리가 나더니 총이 망가졌다.'); } else G.priv(pid, `손이 미끄러져 탄이 들어가지 않는다. (${it.fails}/3)`); }
  return spend(G, 1);
}

// ── TV ──
function tv(G, pid) {
  const S = G.S, p = S.p[pid];
  const d = Math.min(S.day, 5);
  const pool = TV[d]; const idx = (p.tvIdx || 0) % pool.length; p.tvIdx = idx + 1;
  const P1 = S.p.p1, P2 = S.p.p2;
  const txt = pool[idx].replace('{A}', P1.name).replace('{Aa}', P1.age).replace('{Ao}', P1.origin).replace('{B}', P2.name).replace('{Ba}', P2.age).replace('{Bo}', P2.origin);
  G.priv(pid, 'TV — ' + txt); G.fx('tv');
  if (once(p, 'tv')) addMp(G, p, -TV_MP[d]);
  if (S.day >= 2 && !p.tvChoice) p.feel = 'tv';
  return spend(G, 2);
}

function feel(G, pid, a) {
  const S = G.S, p = S.p[pid];
  const kind = p.feel; if (!kind) return;
  p.feel = null;
  if (kind === 'tv') { p.tvChoice = a.c; G.priv(pid, a.c === 'go' ? '당장 나가야 한다. 저 밖의 세상이 끝나 가고 있다.' : '나가면 안 된다. 여기서, 우리 둘이 있자.'); checkCond(G); return; }
  const T = kind === 'sex'
    ? { great: [-5, 23, '끝내줬다'], good: [5, 9, '좋았다'], bad: [-5, -9, '싫었다'], gross: [-14, -23, '역겨웠다'] }
    : { fuck: [-3, -14, '좆같다'], awful: [-2, -9, '끔찍하다'], good: [2, 5, '좋다'], happy: [3, 9, '행복하다'] };
  const v = T[a.c]; if (!v) return;
  if (v[0] < 0) hurt(G, pid, -v[0], { cause: 'self' }); else addHp(p, v[0]);
  addMp(G, p, v[1]);
  G.priv(pid, `— ${v[2]}.`);
  if (kind === 'kiss' && (a.c === 'fuck' || a.c === 'awful') && S.room.type === 'betray' && S.room.opt === 'loved' && pid === S.room.A) { /* A가 싫어해도 배신 아님 */ }
}

// ── 요청 / 응답 ──
function usePartner(G, pid, a) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q];
  if (!active(t)) return (G.err = '상대가 없다.');
  const it = S.it[a.iid]; if (!it || !p.inv.includes(a.iid)) return;
  const harm = a.verb !== 'help';
  if (incap(t)) { // 응답 불가 → 바로 적용 (부위는 사용자가 고름)
    if (harm) return applyHarm(G, pid, q, a.iid, a.verb, a.part || randPart(t));
    return applyHelp(G, pid, q, a.iid);
  }
  if (S.req) return (G.err = '이미 다른 요청이 대기 중입니다.');
  S.req = { id: 'r' + now36(G), from: pid, to: q, kind: harm ? 'harm' : 'help', iid: a.iid, verb: a.verb, until: G.now + REQ_SEC * 1000 };
  G.priv(pid, `${t.name}의 반응을 기다린다…`);
}
function respond(G, pid, a) {
  const S = G.S, r = S.req; if (!r || r.to !== pid || r.id !== a.id) return;
  S.req = null;
  const from = r.from, f = S.p[from], t = S.p[pid];
  if (!active(f) || !active(t)) return;
  if (r.kind === 'pick') { // pid = 자르는 사람, r.from = 맡긴 사람
    const part = a.part && PARTS[a.part] && !S.p[r.from].cut[a.part] ? a.part : randPart(S.p[r.from]);
    return applyHarm(G, pid, r.from, r.iid, r.verb, part);
  }
  if (r.kind === 'sex') {
    if (a.ans !== 'accept') { G.log(`${josa(t.name, '이')} 거절했다.`); S.w.f.refused = { by: pid, day: S.day }; if (S.room.type === 'betray' && S.room.opt === 'loved' && from === S.room.A && pid !== S.room.A) { S.w.f.rejected = 1; checkCond(G); } return; }
    return doSex(G, from, pid);
  }
  // 요청한 뒤에 그 물건을 넘기거나 써 버렸으면 요청은 없던 일이 된다
  if ((r.kind === 'help' || r.kind === 'harm') && r.iid && !f.inv.includes(r.iid)) { G.priv(pid, '상대가 내밀던 물건이 이제 없다.'); return; }
  if (r.kind === 'help') {
    if (a.ans !== 'accept') { G.log(`${josa(t.name, '이')} 고개를 저었다.`); if (S.room.type === 'betray' && S.room.opt === 'loved' && from === S.room.A) { S.w.f.rejected = 1; checkCond(G); } return; }
    return applyHelp(G, from, pid, r.iid);
  }
  if (r.kind === 'harm') {
    if (a.ans === 'accept' && a.part === '__ask') { // 받아들이되, 어디를 자를지는 상대에게 맡긴다
      G.log(`${josa(t.name, '이')} 받아들였다. 어디를 자를지는 ${f.name}에게 맡겼다.`);
      S.req = { id: 'r' + now36(G), from: pid, to: from, kind: 'pick', iid: r.iid, verb: r.verb, until: G.now + REQ_SEC * 1000 };
      return;
    }
    if (a.ans === 'accept') { G.log(`${josa(t.name, '이')} 받아들였다.`); return applyHarm(G, from, pid, r.iid, r.verb, a.part || randPart(t)); }
    // 반발: 대항 다이스
    const ra = d10(), rb = d10(), ba = lb(f), bb = lb(t);
    G.dice(`대항: ${f.name} ${ra}${fmtB(ba)}=${ra + ba} vs ${t.name} ${rb}${fmtB(bb)}=${rb + bb}`);
    G.fx('dice');
    if (ra + ba > rb + bb) { G.log(`${josa(t.name, '이')} 뿌리치려 했지만 밀렸다.`); return applyHarm(G, from, pid, r.iid, r.verb, randPart(t)); }
    if (r.verb === 'shoot') { const g = S.it[r.iid]; const shot = g && g.ammo > 0; if (shot) { g.ammo--; G.fx('gun'); } G.log(shot ? `${josa(t.name, '이')} 총구를 쳐냈다. 총알이 엉뚱한 벽에 박혔다.` : `${josa(t.name, '이')} 총구를 쳐냈다.`); return; }
    if (['strangle', 'sedate', 'draw'].includes(r.verb)) { G.log(`${josa(t.name, '이')} ${f.name}의 손을 뿌리쳤다.`); return; }
    G.log(`${josa(t.name, '이')} 피했다. ${josa(f.name, '이')} 중심을 잃고 넘어졌다.`);
    hurt(G, from, C.FALL, { cause: 'bleed' });
    return;
  }
}
function doSex(G, a, b) {
  const S = G.S, pa = S.p[a], pb = S.p[b];
  pa.zone = pb.zone = 'bed';
  G.log(`${josa(pb.name, '이')} ${pa.name}의 손을 잡았다. 침대 머리맡의 불이 꺼졌다.`, { big: true });
  G.fx('lights');
  startScene(G, { kind: 'sex', a, b, dark: true, label: '불이 꺼져 있다.' });
}
function doSexNow(G, a, b) {
  const S = G.S, pa = S.p[a], pb = S.p[b];
  pa.zone = pb.zone = 'bed';
  const gel = hasK(S, pa, (k, it) => it.k === 'gel') || hasK(S, pb, (k, it) => it.k === 'gel');
  const condom = hasK(S, pa, (k, it) => it.k === 'condom') || hasK(S, pb, (k, it) => it.k === 'condom');
  const drop1 = (k) => { for (const x of [pa, pb]) { const i = x.inv.find((ii) => S.it[ii]?.k === k); if (i) { removeItem(S, x, i); return; } } };
  if (gel) drop1('gel'); if (condom) drop1('condom');
  G.sys('한참 뒤 불이 다시 켜졌다.');
  for (const x of [a, b]) { hurt(G, x, gel ? 5 : 14, { cause: 'self' }); if (condom && S.p[x].alive) addMp(G, S.p[x], 3); if (S.p[x].alive) S.p[x].feel = 'sex'; }
  S.w.f.sex = 1;
  checkCond(G);
  return spend(G, 5);
}
function reqTimeout(G) {
  const S = G.S, r = S.req; if (!r || G.now < r.until) return;
  S.req = null;
  const f = S.p[r.from], t = S.p[r.to];
  if (!active(f) || !active(t)) return;
  if (r.kind === 'harm') { G.log(`${josa(t.name, '이')} 아무 반응도 하지 못했다.`); applyHarm(G, r.from, r.to, r.iid, r.verb, randPart(t)); }
  else if (r.kind === 'pick') { G.log(`${josa(t.name, '이')} 망설이다 아무 데나 칼을 댔다.`); applyHarm(G, r.to, r.from, r.iid, r.verb, randPart(f)); }
  else G.log(`${t.name}에게서 대답이 없었다.`);
}
const fmtB = (b) => (b >= 0 ? '+' + b : '' + b);
function randPart(t) { const ks = PART_KEYS.filter((k) => !t.cut[k] && k !== 'head' || (!t.cut[k] && Math.random() < 0.3)); return pick(ks.length ? ks : PART_KEYS.filter((k) => !t.cut[k])) || 'chest'; }

function applyHelp(G, from, to, iid) {
  const S = G.S, f = S.p[from], t = S.p[to], it = S.it[iid]; if (!it) return;
  const k = K[it.k];
  if (['kit', 'towel', 'bandage'].includes(it.k)) { if (S.w.useSet.includes(iid)) S.w.used[iid] = to; applyMed(G, from, to, iid); checkCond(G); return spend(G, 1); }
  if (it.k === 'blanket') { G.log(`${josa(f.name, '이')} ${t.name}에게 담요를 덮어줬다.`); addMp(G, t, 5, 'blanketed'); removeFromInv(f, iid); if (t.inv.length < INV_MAX) t.inv.push(iid); else S.w.floor.push(iid); return spend(G, 1); }
  if (it.k === 'vitamin') { G.log(`${josa(f.name, '이')} ${t.name}에게 비타민을 건넸다.`); it.uses = (it.uses ?? 5) - 1; if (once(t, 'vitamin')) addHp(t, 5); if (it.uses <= 0) removeItem(S, f, iid); return spend(G, 0.5); }
  if (['food', 'raw', 'drink', 'candy'].includes(k.t) || it.k === 'candy' || it.k === 'meat' || it.k === 'pain') {
    G.log(`${josa(f.name, '이')} ${t.name}에게` + ` ${josa(itemName(S, iid), '을')} 먹여줬다.`);
    if (it.k === 'pain') { it.uses--; addHp(t, 9); addMp(G, t, 5, 'pain'); if (it.uses <= 0) removeItem(S, f, iid); }
    else { eatEffects(G, to, iid, true); if (it.k !== 'meat') { for (const pp of [f, t]) { const j = pp.inv.indexOf(iid); if (j >= 0) pp.inv.splice(j, 1); } delete S.it[iid]; } }
  } else if (['lipbalm', 'perfume'].includes(it.k)) {
    G.log(`${josa(f.name, '이')} ${t.name}에게` + ` ${it.k === 'lipbalm' ? '립밤을 발라줬다' : '향수를 뿌려줬다'}.`);
    addMp(G, t, k.mp, 'misc_' + it.k); it.uses = (it.uses ?? k.uses) - 1; if (it.uses <= 0) removeItem(S, f, iid);
  }
  if (S.w.useSet.includes(iid)) { S.w.used[iid] = to; }
  checkCond(G);
  return spend(G, 1);
}

// 실제 피해 적용 (verb: stab/hit/shoot/strangle/cut/draw)
function applyHarm(G, from, to, iid, verb, part) {
  const S = G.S, f = S.p[from], t = S.p[to], it = S.it[iid]; if (!it) return;
  const k = K[it.k] || {};
  if (S.w.useSet.includes(iid)) S.w.used[iid] = to;
  if (verb === 'cut') {
    if (!kOf(S, iid).cut && !PARTS[part]?.small) { part = pick(SMALL_PARTS.filter((x) => !S.p[to].cut[x])); if (!part) return; } // 작은 날은 손·발만
    return cutScene(G, from, to, part, iid);
  }
  if (verb === 'sedate') { removeFromInv(S.p[from], iid); delete S.it[iid]; G.log(`${josa(f.name, '이')} ${t.name}에게 주사를 놓았다.`); sedate(G, from, to); return spend(G, 0.5); }
  if (verb === 'draw') return drawFrom(G, from, to, iid);
  return weaponHit(G, from, to, iid, verb, part);
}
function weaponHit(G, from, to, iid, verb, part) {
  const S = G.S, f = S.p[from], t = S.p[to], it = S.it[iid], k = K[it.k] || {};
  part = part && !t.cut[part] ? part : randPart(t);
  const pn = PARTS[part].n, self = from === to;
  const tn = self ? '자신' : t.name;
  if (k.t === 'gun') {
    if (it.broken) return (G.err = '총이 망가졌다.');
    if (!it.ammo) { G.log(`${josa(f.name, '이')} 방아쇠를 당겼지만 철컥 소리만 났다. 빈 총이다.`); G.fx('click'); return spend(G, 0.5); }
    it.ammo--;
    G.fx('gun');
    if (k.stun) { G.log(`${josa(f.name, '이')} ${tn}에게 테이저건을 쐈다. ${josa(t.name, '이')} 경련하며 쓰러졌다.`); hurt(G, to, k.dmg, { by: from, cause: self ? 'self' : 'shot', selfHarm: self }); if (!self && t.alive) t.subdued = { by: from, day: S.day, hold: true }; checkCond(G); return spend(G, 0.5); }
    const dmg = Math.round(k.dmg * PARTS[part].mult * (0.85 + Math.random() * 0.3));
    G.log(`${josa(f.name, '이')} ${it.k === 'nailgun' ? '네일건으로' : josa(k.n, '으로')} ${tn}의 ${josa(pn, '을')} 쐈다.`, { big: true });
    hurt(G, to, dmg, { by: from, cause: self ? 'self' : 'shot', bleed: 1, selfHarm: self, stab: false });
  } else if (verb === 'strangle' || k.t === 'bind') {
    G.log(`${josa(f.name, '이')} ${josa(k.n, '으로')} ${tn}의 목을 졸랐다.`, { big: true });
    hurt(G, to, k.dmg || 20, { by: from, cause: self ? 'self' : 'killed', selfHarm: self }); addMp(G, t, -9);
  } else {
    const dmg = Math.round((k.dmg || C.FIST) * PARTS[part].mult * (0.85 + Math.random() * 0.3));
    const sharp = k.t === 'blade';
    G.log(`${josa(f.name, '이')} ${josa(k.n, '으로')} ${tn}의 ${josa(pn, '을')} ${sharp ? '찔렀다' : '가격했다'}.`, { big: true });
    G.fx(sharp ? 'stab' : 'hit');
    hurt(G, to, dmg, { by: from, cause: self ? 'self' : 'killed', bleed: sharp ? 1 : 0, selfHarm: self, stab: sharp });
  }
  if (t.alive) addMp(G, t, self ? -14 : -5); // 자기에게 쓰면 멘탈이 더 깎인다
  if (!self && f.alive) addMp(G, f, -5); // 남을 해친 사람도 깎인다
  if (S.room.type === 'betray') checkCond(G);
  checkCond(G); checkEnd(G);
  return spend(G, 0.5);
}

function useSelf(G, pid, a) {
  const S = G.S, p = S.p[pid];
  if (!p.inv.includes(a.iid)) return;
  if (S.w.useSet.includes(a.iid)) S.w.used[a.iid] = pid;
  if (a.verb === 'cut') {
    let part = a.part || randPart(p);
    if (!kOf(S, a.iid).cut && !PARTS[part]?.small) { part = pick(SMALL_PARTS.filter((x) => !p.cut[x])); if (!part) return; }
    return cutScene(G, pid, pid, part, a.iid);
  }
  return weaponHit(G, pid, pid, a.iid, a.verb, a.part);
}
// 상대를 눌러서 하는 공격: 묻지 않고 바로. 맞는 사람이 행운으로 자동 회피 판정
const ATK_CD = 5000, DODGE_NEED = 7;
function attack(G, pid, iid) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q], it = S.it[iid], k = K[it.k];
  if (!active(t) || !p.inv.includes(iid)) return;
  if (p.atkCd && G.now < p.atkCd) return (G.err = '아직 숨을 고르는 중이다. 바로 다시 휘두를 수 없다.');
  const verb = k.t === 'gun' ? 'shoot' : k.t === 'blade' ? 'stab' : 'hit';
  if (k.t === 'gun' && (it.broken || !it.ammo)) return weaponHit(G, pid, q, iid, verb, randPart(t)); // 고장·빈 총은 그 자리에서 철컥
  p.atkCd = G.now + ATK_CD;
  const nm = itemName(S, iid, pid);
  G.log(k.t === 'gun' ? `${josa(p.name, '이')} ${t.name}에게 ${josa(nm, '을')} 겨눴다.` : `${josa(p.name, '이')} ${t.name}에게 ${josa(nm, '을')} 휘둘렀다.`, { big: true });
  if (!incap(t)) { // 자거나 묶이거나 붙잡힌 사람은 피할 수 없다
    const r = d10(), b = lb(t), ok = r + b >= DODGE_NEED;
    G.dice(`${t.name} 회피 판정 (행운): 1d10=${r}${fmtB(b)} → ${r + b} · ${ok ? '성공' : '실패'} (${DODGE_NEED} 이상)`); G.fx('dice');
    if (ok) {
      if (k.t === 'gun') { it.ammo--; G.fx('gun'); }
      G.log(`${josa(t.name, '은')} ${p.name}의 공격을 회피했다.`);
      G.log(`${josa(p.name, '은')} 중심을 잃었다. (다음 판정 -1)`);
      p.offBal = 1; LB_SEEN && LB_SEEN.delete(p);
      return spend(G, 0.5);
    }
  }
  if (S.w.useSet.includes(iid)) S.w.used[iid] = q;
  return weaponHit(G, pid, q, iid, verb, randPart(t));
}

function cutScene(G, from, to, part, iid, corpse) {
  const S = G.S, f = S.p[from], t = S.p[to];
  if (!part || t.cut[part]) part = PART_KEYS.find((k) => !t.cut[k]); if (!part) return;
  const self = from === to;
  const label = `${josa(f.name, '이')} ${self ? '자신' : t.name + (corpse ? '의 시신' : '')}의 ${josa(PARTS[part].n, '을')} 자르고 있다.`;
  G.log(`${josa(f.name, '이')} ${josa(kOf(S, iid).n || '날붙이', '을')} 들어 ${self ? '자신' : t.name}의 ${PARTS[part].n} 쪽으로 향했다.`, { big: true });
  startScene(G, { kind: 'cut', from, to, part, iid, corpse: !!corpse, dark: true, label });
}
// 신체 절단
function cutPart(G, from, to, part, iid, corpse) {
  const S = G.S, f = S.p[from], t = S.p[to];
  if (!part || t.cut[part]) part = PART_KEYS.find((k) => !t.cut[k]); if (!part) return;
  const P = PARTS[part];
  t.cut[part] = 1;
  const withSub = P.sub && !t.cut[P.sub]; if (withSub) t.cut[P.sub] = 1; // 팔과 함께 손도, 다리와 함께 발도 떨어진다
  const kgExact = t.kg0 * (P.r + (withSub ? PARTS[P.sub].r : 0));
  t.kg = r1(t.kg - kgExact);
  const meat = newItem(S, 'meat', { ofName: t.name, ofPid: to, part, kg: Math.max(1, Math.round(kgExact)), blood: Math.round(kgExact * C.BLOOD_ML_PER_KG), age: 0 });
  if (invFull(f)) S.w.floor.push(meat); else f.inv.push(meat);
  const self = from === to;
  G.log(`${josa(f.name, '이')} ${self ? '자신' : t.name}의 ${josa(P.n, '을')} 잘라냈다.${P.sub && !withSub ? '' : ''}`, { big: true });
  G.fx('cut');
  if (!corpse && t.alive) {
    if (P.cut === 'die') die(G, to, self ? 'self' : 'cut', self ? null : from);
    else if (P.cut === 'doom') { t.doom = { at: (S.day - 1) * 15 + S.tickMin + P.doom, cause: 'cut', by: self ? null : from }; hurt(G, to, 30, { by: from, cause: 'cut', bleed: 3, selfHarm: self }); G.priv(to, '숨이 제대로 쉬어지지 않는다. 시간이 얼마 없다.'); }
    else {
      t.hpMax = Math.round(t.hpMax * (1 - P.hpMax)); t.mpMax = Math.round(t.mpMax * (1 - P.mpMax));
      t.mp = Math.min(t.mp, t.mpMax);
      hurt(G, to, P.hit, { by: from, cause: 'cut', bleed: 2, selfHarm: self, stab: true });
      t.hp = Math.min(t.hp, t.hpMax);
      if (t.alive) addMp(G, t, self ? -23 : -14); // 스스로 자르면 더 깎인다
      if (!self && f.alive) addMp(G, f, -9);
    }
  }
  checkCond(G); checkEnd(G);
  return spend(G, 3);
}

// 폭발물
function bomb(G, pid, a) {
  const S = G.S, p = S.p[pid], it = S.it[a.iid], k = K[it.k];
  const q = other(pid), t = S.p[q];
  if (!p.inv.includes(a.iid)) return;
  if (a._now) return bombNow(G, pid, { iid: a.iid, mode: a.mode, k: it.k });
  const verb = k.pin ? '핀을 뽑았다' : (k.fuse || k.fire) ? '불을 붙였다' : '안전핀을 당겼다';
  const where = { hold: '그리고 품에 끌어안았다.', pull: '', throw: '그리고 바닥으로 굴렸다.', throwAt: `그리고 ${t?.name || ''} 쪽으로 던졌다.` }[a.mode];
  G.log(`${josa(p.name, '이')} ${k.n}의 ${verb}. ${where}`, { big: true });
  if (S.w.useSet.includes(a.iid)) S.w.used[a.iid] = a.mode === 'throwAt' ? q : a.mode === 'throw' ? 'both' : pid;
  removeFromInv(p, a.iid);
  if (!startScene(G, { kind: 'bomb', from: pid, iid: a.iid, mode: a.mode, k: it.k, dark: false, label: `${josa(k.n, '이')} 터지기 직전이다.` })) bombNow(G, pid, { iid: a.iid, mode: a.mode, k: it.k });
}
function bombNow(G, pid, a) {
  const S = G.S, p = S.p[pid], k = K[a.k];
  const q = other(pid), t = S.p[q];
  if (S.it[a.iid]) { removeFromInv(p, a.iid); delete S.it[a.iid]; }
  const both = PIDS.filter((x) => active(S.p[x]));
  if (k.flash) {
    G.fx('explode'); G.log('섬광탄이 터지자 세상이 하얘지고 귀가 울린다.', { big: true });
    for (const x of both) addMp(G, S.p[x], -9);
    if (a.mode === 'throwAt' && active(t)) t.subdued = { by: pid, day: S.day };
    checkCond(G); return spend(G, 0.5);
  }
  if (k.fire) {
    G.fx('fire');
    if (a.mode === 'throwAt' && active(t)) { G.log(`화염병이 ${t.name}의 몸에서 깨졌다. 불길이 번졌다.`, { big: true }); hurt(G, q, 45, { by: pid, cause: 'fire' }); addMp(G, t, -14); }
    else if (a.mode === 'hold') { G.log(`화염병이 ${p.name}의 품 안에서 타올랐다.`, { big: true }); hurt(G, pid, 90, { by: pid, cause: 'fire', selfHarm: true }); }
    else { G.log('화염병이 바닥에서 깨졌다. 불길이 방을 핥았다.', { big: true }); for (const x of both) hurt(G, x, 20, { by: x === pid ? null : pid, cause: 'fire' }); }
    checkCond(G); checkEnd(G); return spend(G, 0.5);
  }
  const pre = k.pin ? '핀을 뽑고' : '불을 붙이고';
  const armed = `${k.pin ? '핀을 뽑은' : '불붙은'} ${k.n}`;
  const scale = k.dmg || 1;
  if (a.mode === 'hold') { G.fx('explode'); G.log(`${josa(k.n, '이')} ${p.name}의 품 안에서 터졌다.`, { big: true }); S.w.f.selfHarm = S.w.f.selfHarm || {}; S.w.f.selfHarm[pid] = 1; die(G, pid, 'explode', null); }
  else if (a.mode === 'pull') {
    G.fx('explode'); G.log(`${josa(k.n, '이')} ${p.name}의 손 안에서 터졌다.`, { big: true });
    p.bleed += 3; p.hp = Math.round(p.hp / 2); p.mp = Math.round(p.mp / 2); p.hpMax = Math.round(p.hpMax * 0.8);
    p.doom = { at: (S.day - 1) * 15 + S.tickMin + 3, cause: 'explode' };
    S.w.f.selfHarm = S.w.f.selfHarm || {}; S.w.f.selfHarm[pid] = 1;
  } else if (a.mode === 'throw') {
    const r = d10(), b = lb(p);
    G.dice(`${p.name} 행운 판정: 1d10=${r}${fmtB(b)} → ${r + b} (10 이상이면 무사)`); G.fx('explode');
    G.log(`${josa(k.n, '이')} 바닥에서 터졌다.`, { big: true });
    if (r + b >= 10) G.log('굉음이 울렸다. 먼지가 가라앉고 보니 둘 다 멀쩡히 서 있었다.');
    else for (const x of both) hurt(G, x, S.p[x].hpMax / 2 * scale, { by: x === pid ? null : pid, cause: 'explode' });
  } else if (a.mode === 'throwAt') {
    if (!active(t)) return;
    const r = d10(), b = lb(t);
    G.dice(`${t.name} 행운 판정: 1d10=${r}${fmtB(b)} → ${r + b} (6 이상 생존)`); G.fx('explode');
    G.log(`${josa(k.n, '이')} ${t.name}의 발치에서 터졌다.`, { big: true });
    if (r + b >= 6) hurt(G, q, t.hpMax / 2 * scale, { by: pid, cause: 'explode' });
    else die(G, q, 'explode', pid);
    if (p.alive) addMp(G, p, -9);
  }
  checkCond(G); checkEnd(G);
  return spend(G, 0.5);
}

// 몸으로
function contest(G, a, b, statA, statB, label) {
  const S = G.S, pa = S.p[a], pb = S.p[b];
  const ra = d10(), rb = d10();
  const ma = lb(pa) + statA, mb = lb(pb) + statB;
  G.dice(`${label} — ${pa.name} ${ra}${fmtB(ma)}=${ra + ma} vs ${pb.name} ${rb}${fmtB(mb)}=${rb + mb}`);
  G.fx('dice');
  return ra + ma > rb + mb;
}
// 신체 대항: 행운 없이 지금 체력으로만 겨룬다 (1d10 + 체력/30)
function bodyContest(G, a, b, label) {
  const S = G.S, pa = S.p[a], pb = S.p[b];
  const ra = d10(), rb = d10(), ma = Math.floor(pa.hp / 30), mb = Math.floor(pb.hp / 30);
  G.dice(`${label} — ${pa.name} ${ra}+${ma}=${ra + ma} vs ${pb.name} ${rb}+${mb}=${rb + mb}`);
  G.fx('dice');
  return ra + ma > rb + mb;
}
function phys(G, pid, kind) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q];
  if (!active(t)) return (G.err = '상대가 없다.');
  const me = p.name, tn = t.name;
  switch (kind) {
    case 'wake': if (t.calmed) return (G.err = '깊이 잠들어 깨지 않는다.'); t.sleep = false; t.sedated = 0; t.wakeAt = null; G.log(`${josa(me, '이')} ${josa(tn, '을')} 흔들어 깨웠다.`); return spend(G, 0.3);
    case 'hit': {
      G.log(`${josa(me, '이')} 주먹으로 ${josa(tn, '을')} 때렸다.`); G.fx('hit');
      S.w.f.hit = S.w.f.hit || {}; S.w.f.hit[`${pid}>${q}`] = 1;
      hurt(G, q, C.FIST, { by: pid, cause: 'killed' }); if (t.alive) addMp(G, t, -9);
      addMp(G, p, -3); // 때린 사람도 멘탈이 깎인다
      checkCond(G); return spend(G, 0.5);
    }
    case 'fight': {
      if (t.sleep) t.sleep = false;
      G.log(`${josa(me, '이')} ${tn}에게` + ' 달려들어 몸싸움이 벌어졌다.', { big: true });
      let lossA = 0, lossB = 0, da = 0, db = 0;
      for (let i = 0; i < 7 && lossA < 3 && lossB < 3 && da < 30 && db < 30; i++) {
        const ra = d10() + lb(p) + Math.floor(p.hp / 40), rb = d10() + lb(t) + Math.floor(t.hp / 40);
        if (ra > rb) { lossB++; db += 9; } else { lossA++; da += 9; }
      }
      G.dice(`싸움: ${me} ${lossB}승 / ${tn} ${lossA}승`);
      G.fx('hit');
      S.w.f.hit = S.w.f.hit || {};
      if (db) { S.w.f.hit[`${pid}>${q}`] = 1; hurt(G, q, db, { by: pid, cause: 'killed' }); }
      if (da) hurt(G, pid, da, { by: q, cause: 'killed' });
      const winner = (lossB >= 3 || db >= 30 || db > da) ? pid : q, loser = other(winner);
      if (S.p[loser].alive && S.p[winner].alive) {
        S.p[loser].subdued = { by: winner, day: S.day, hold: true }; G.log(`${josa(S.p[winner].name, '이')} ${josa(S.p[loser].name, '을')} 바닥에 짓눌러 제압했다. 놓아줄 때까지 움직일 수 없다.`, { big: true });
        if (contest(G, winner, loser, 0, 0, '치명타 (행운 대항)')) { hurt(G, loser, 15, { by: winner, cause: 'killed' }); G.log(`${josa(S.p[winner].name, '이')} 급소를 제대로 쳤다.`, { big: true }); G.fx('hit'); }
      }
      for (const x of [pid, q]) if (S.p[x].alive) addMp(G, S.p[x], -5);
      if (p.alive) addMp(G, p, -3);
      checkCond(G); return spend(G, 2);
    }
    case 'strangle': {
      const rope = hasK(S, p, (k) => k.t === 'bind');
      const auto = incap(t) || (t.subdued && t.subdued.by === pid);
      const ok = auto || contest(G, pid, q, Math.floor(p.hp / 40) + (rope ? 2 : 0), Math.floor(t.hp / 40), '목 조르기');
      if (ok) { G.log(`${josa(me, '이')} ${tn}의 목을 졸랐다.`, { big: true }); hurt(G, q, rope ? 25 : 18, { by: pid, cause: 'killed' }); if (t.alive) addMp(G, t, -9); addMp(G, p, -5); }
      else { G.log(`${josa(tn, '이')} ${me}의 손을 뿌리쳤다.`); addMp(G, p, -3); }
      checkCond(G); return spend(G, 1);
    }
    case 'hug': G.log(`${josa(me, '이')} ${josa(tn, '을')} 안았다.`); addMp(G, p, 9, 'hug'); addMp(G, t, 9, 'hugged'); return spend(G, 1);
    case 'carry': {
      if (p.carriedBy) return (G.err = '업힌 채로는 업을 수 없다.');
      t.zone = p.zone; t.carriedBy = pid; p.carrying = q; t.onScale = false;
      G.log(`${josa(me, '이')} ${josa(tn, '을')} 등에 업었다.`); addMp(G, p, 5, 'carry'); addMp(G, t, 5, 'carried');
      return spend(G, 1);
    }
    case 'kiss': {
      G.log(`${josa(me, '이')} ${tn}에게 입을 맞췄다.`); G.fx('kiss');
      addMp(G, p, 5, 'kiss');
      if (!t.sleep && !t.broken) t.feel = 'kiss';
      S.w.f.kissAny = 1;
      if (S.room.type === 'kiss') { if (S.w.kissDay !== S.day) { S.w.kissDay = S.day; S.w.kissToday = 0; } if ((S.w.kissToday || 0) < 3) { S.w.kissToday = (S.w.kissToday || 0) + 1; S.w.kisses = (S.w.kisses || 0) + 1; } else G.priv(pid, '더 해도 아무 느낌이 없다.'); }
      checkCond(G); return spend(G, 1);
    }
    case 'force': {
      const rf = S.w.f.refused;
      if (!rf || rf.by !== q || rf.day !== S.day) return (G.err = '지금은 할 수 없다.');
      if (t.sleep) return (G.err = '잠든 상대에게는 할 수 없다.');
      S.w.f.refused = null;
      const win = incap(t) || bodyContest(G, pid, q, '억지로 (신체 대항)');
      if (!win) {
        G.log(`${josa(tn, '이')} 온 힘으로 ${josa(me, '을')} 밀쳐내고 그대로 바닥에 짓눌러 제압했다.`, { big: true });
        hurt(G, pid, C.FALL, { cause: 'bleed' }); addMp(G, p, -5); addMp(G, t, -20);
        if (p.alive && t.alive) p.subdued = { by: q, day: S.day, hold: true };
        return spend(G, 1);
      }
      p.zone = t.zone = 'bed';
      G.log(`${josa(me, '이')} ${josa(tn, '을')} 침대 쪽으로 끌고 갔다. 불이 꺼졌다.`, { big: true });
      G.fx('lights');
      startScene(G, { kind: 'forced', from: pid, to: q, dark: true, label: '불이 꺼져 있다.' });
      return;
    }
    case 'calm': case 'subdue': {
      if (!t.broken || t.calmed) return;
      const stat = kind === 'calm' ? Math.floor(p.mp / 40) : Math.floor(p.hp / 40);
      const ok = contest(G, pid, q, stat, 0, kind === 'calm' ? '진정시키기' : '제압');
      if (ok) {
        t.calmed = true; t.sleep = true; t.subdued = { by: pid, day: S.day };
        G.log(kind === 'calm' ? `${josa(me, '이')} 낮은 목소리로 계속 말을 걸었다. ${josa(tn, '은')} 천천히 힘이 풀려 잠들었다.` : `${josa(me, '이')} ${josa(tn, '을')} 온몸으로 눌러 제압했다. ${josa(tn, '은')} 발버둥 치다가 이내 잠들었다.`, { big: true });
        return spend(G, 2);
      }
      if (kind === 'calm') addMp(G, p, -14); else hurt(G, pid, 14, { by: q, cause: 'killed' });
      G.log(`${josa(me, '이')} 실패했다.`);
      const condBefore = S.w.cond;
      rampage(G, q, true);
      if (!condBefore && S.w.cond) return; // 즉시 엔딩 처리됨
      if (S.phase !== 'play') return;
      G.sys('시야가 흐려진다…');
      return newDay(G);
    }
  }
}
function rampage(G, pid, forced) {
  const S = G.S, p = S.p[pid]; if (!active(p)) return;
  const q = other(pid), t = S.p[q];
  const tgt = active(t) && !p.away && !t.away && Math.random() < 0.6 ? q : pid;
  const weapons = p.inv.filter((i) => { const k = kOf(S, i), it = S.it[i]; return ['blade', 'blunt', 'gun', 'bomb'].includes(k.t) && !(k.t === 'gun' && (it.broken || !it.ammo)); });
  const condBefore = S.w.cond;
  G.log(`${josa(p.name, '이')} 날뛰기 시작했다.`, { big: true });
  if (weapons.length) {
    const iid = pick(weapons), k = kOf(S, iid);
    if (k.t === 'bomb') { const m = active(t) ? pick(['throwAt', 'pull', 'throw']) : 'pull'; bomb(G, pid, { iid, mode: m, _now: true }); }
    else weaponHit(G, pid, tgt, iid, k.t === 'gun' ? 'shoot' : k.t === 'blade' ? 'stab' : 'hit', randPart(S.p[tgt]));
  } else {
    if (tgt === pid) { G.log(`${josa(p.name, '이')} 손톱으로 자기 팔을 긁어 뜯었다.`); hurt(G, pid, C.FIST, { by: pid, cause: 'rampage', selfHarm: true }); }
    else { G.log(`${josa(p.name, '이')} ${t.name}에게` + ' 주먹을 휘둘렀다.'); S.w.f.hit = S.w.f.hit || {}; S.w.f.hit[`${pid}>${q}`] = 1; hurt(G, q, C.FIST, { by: pid, cause: 'killed' }); }
  }
  // 날뜀 행동으로 조건 충족 → 즉시 엔딩
  if (!condBefore && S.phase === 'play' && evalCond(S)) setCond(G, true);
  checkEnd(G);
}
function bombRaw(G, pid, iid, mode) { const S = G.S; bomb(G, pid, { iid, mode }); }

function bind(G, pid, iid) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q];
  if (!(t.subdued && t.subdued.by === pid)) return (G.err = '제압한 상대만 묶을 수 있다.');
  removeFromInv(p, iid); t.bound = { by: pid, iid }; S.w.f.boundBy = S.w.f.boundBy || {}; S.w.f.boundBy[q] = pid; checkCond(G);
  const it = S.it[iid];
  G.log(`${josa(p.name, '이')} ${josa(itemName(S, iid), '으로')} ${josa(t.name, '을')} 묶었다.${it.k === 'chain' && it.cuffs ? ' 수갑이 철컥 잠겼다.' : ''}`, { big: true });
  return spend(G, 2);
}
function removeFromInv(p, iid) { const i = p.inv.indexOf(iid); if (i >= 0) p.inv.splice(i, 1); }
function struggle(G, pid) {
  const S = G.S, p = S.p[pid]; if (!p.bound || !active(p)) return;
  const r = d10(), b = lb(p) + Math.floor(p.hp / 40), it = S.it[p.bound.iid];
  const need = it && it.k === 'chain' && it.cuffs ? 13 : it && it.k === 'tape' ? 9 : 11;
  G.dice(`${p.name} 풀기 시도: 1d10=${r}${fmtB(b)} → ${r + b} (${need} 이상)`, { to: pid });
  if (r + b >= need) { S.w.floor.push(p.bound.iid); p.bound = null; G.log(`${josa(p.name, '이')} 결박을 풀었다.`, { big: true }); }
  else { G.priv(pid, '몸을 비틀었지만 풀리지 않았다.'); const by = p.bound.by; G.priv(by, `${josa(p.name, '이')} 몰래 결박을 풀려고 했다.`); }
  return spend(G, 1);
}

function surgery(G, pid, iid) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q];
  if (!t.inner) return;
  G.log(`${josa(p.name, '이')} 수술 도구를 펼쳤다. ${josa(t.name, '이')} 이를 악문다.`, { big: true });
  startScene(G, { kind: 'surgery', from: pid, to: q, iid, dark: true, label: `${josa(p.name, '이')} ${josa(t.name, '을')} 수술하고 있다.` });
}
function surgeryNow(G, pid, iid) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q], kit = S.it[iid];
  if (!t.inner || !kit) return;
  kit.uses--; if (kit.uses <= 0) removeItem(S, p, iid);
  const r = d10(), b = lb(p);
  const eff = r === 10 ? 10 : clamp(r - b, 1, 9);
  G.dice(`${p.name} 수술: 1d10=${r} (행운 ${fmtB(-b)}) → ${eff} · ${eff <= 4 ? '성공' : eff <= 6 ? '변화 없음' : '실패'} (4 이하 성공)`); G.fx('dice');
  S.w.streak = S.w.streak || 0;
  if (eff <= 4) { S.w.streak++; addHp(t, 9); G.log(`수술에 성공해 출혈이 조금 줄었다. (연속 ${S.w.streak}/3)`); if (S.w.streak >= 3) { t.inner = false; t.bleed = 0; S.w.f.surgeryDone = 1; G.log(`${josa(p.name, '이')} 마지막 봉합을 끝냈다. ${t.name}의 숨소리가 고르게 돌아왔다.`, { big: true }); } }
  else if (eff <= 6) { G.log(`아무것도 달라지지 않았다. (연속 ${S.w.streak}/3 유지)`); }
  else { S.w.streak = 0; const dmg = { 7: 14, 8: 16, 9: 18, 10: 21 }[eff]; G.log(eff === 10 ? '메스가 엉뚱한 곳으로 크게 미끄러졌다.' : '수술에 실패해 피가 더 쏟아졌다.', { big: eff === 10 }); hurt(G, q, dmg, { by: pid, cause: 'surgery' }); }
  checkCond(G); checkEnd(G);
  return spend(G, 4);
}

// 피
const bloodOf = (p) => p.kg * C.BLOOD_ML_PER_KG;
function drawBlood(G, by, tq, ml) {
  const S = G.S, t = S.p[tq];
  const loss = ml / (C.LETHAL_BLOOD * bloodOf(t)) * t.hpMax;
  S.w.blood = (S.w.blood || 0) + ml;
  G.log(`${by === tq ? josa(t.name, '이') + ' 자기' : josa(S.p[by].name, '이') + ' ' + t.name + '의'} 피를 ${ml}ml 뽑았다. (${S.w.blood}/${S.room.need} ml)`, { big: true });
  G.fx('drip');
  hurt(G, tq, loss, { by: by === tq ? null : by, cause: 'blood' });
}
function draw(G, pid, a) {
  const S = G.S, p = S.p[pid], it = S.it[a.iid];
  if (S.room.type !== 'blood' || p.zone !== 'door') return;
  if (a.src === 'part') {
    if (it.k !== 'meat' || it.drained) return;
    S.w.blood = (S.w.blood || 0) + it.blood; it.drained = 1;
    G.log(`${josa(p.name, '이')} ${it.ofName}의 ${PARTS[it.part].n}에서 피를 ${it.blood}ml 짜냈다. (${S.w.blood}/${S.room.need} ml)`);
    G.fx('drip'); checkCond(G); return spend(G, 2);
  }
  const k = K[it.k]; if (!k.ml) return;
  drawBlood(G, pid, pid, k.ml);
  if (it.k === 'scalpel') p.bleed += 1;
  checkCond(G); checkEnd(G);
  return spend(G, 2);
}
function drawFrom(G, from, to, iid) {
  const S = G.S, k = kOf(S, iid);
  drawBlood(G, from, to, k.ml || 250);
  if (S.it[iid]?.k === 'scalpel') S.p[to].bleed += 1;
  checkCond(G); checkEnd(G);
  return spend(G, 2);
}

// 바침
function offer(G, pid) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q];
  if (p.offered) return;
  p.offered = true;
  const txt = (p.secret || '').trim();
  G.log(`${josa(p.name, '이')} 제단에 손을 올렸다.`, { big: true });
  G.fx('click');
  if (t && t.name && txt && txt.includes(t.name) && active(t)) { G.priv(pid, `「${txt}」${josa(txt, '을').slice(txt.length)} 바쳤다.`); die(G, q, 'offer', pid); }
  else if (/목숨|생명|미래|나 자신|내 삶|나의 삶|자신|자기 자신|^나$|^내$|나\s*$/.test(txt)) { G.priv(pid, `「${txt}」${josa(txt, '을').slice(txt.length)} 바쳤다.`); die(G, pid, 'offer', null); }
  else { p.lostThing = txt || '무언가'; G.priv(pid, `「${p.lostThing}」${josa(p.lostThing, '을').slice(p.lostThing.length)} 바쳤다. 가슴 한쪽이 텅 빈다.`); addMp(G, p, -14); }
  checkCond(G); checkEnd(G);
  return spend(G, 1);
}
function loseMemory(G, pid) {
  const S = G.S, p = S.p[pid];
  const left = MEMORIES.filter((m) => !p.lost.includes(m)); if (!left.length) return;
  const m = pick(left); p.lost.push(m);
  G.priv(pid, `「${m}」에 대한 기억이 머릿속에서 빠져나갔다.`);
}
function offerMem(G, pid) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q];
  if (p.memOffered) return;
  p.memOffered = true; p.memDay = S.day;
  G.log(`${josa(p.name, '이')} 제단에 손을 올렸다.`, { big: true });
  loseMemory(G, pid);
  if (t && t.memOffered) {
    if (t.memDay === S.day) { p.forgetPartner = t.forgetPartner = true; p.forgetTrip = t.forgetTrip = true; G.sys('둘 다 같은 날 바쳤다. 머릿속이 하얗게 비워진다.'); }
    else { p.forgetPartner = true; p.forgetSelf = true; G.priv(pid, '옆에 있는 사람이 누구인지, 그리고 내가 누구였는지도 모르겠다.'); }
  }
  checkCond(G);
  return spend(G, 1);
}
function gallows(G, pid, who) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q];
  G.log(who === 'self' ? `${josa(p.name, '이')} 교수대 계단을 올랐다.` : `${josa(p.name, '이')} ${josa(t.name, '을')} 교수대로 끌고 갔다.`, { big: true });
  startScene(G, { kind: 'gallows', from: pid, who, dark: true, label: who === 'self' ? `${josa(p.name, '이')} 올가미 아래 서 있다.` : `${josa(t.name, '이')} 올가미 아래 서 있다.` });
}
function gallowsNow(G, pid, who) {
  const S = G.S, p = S.p[pid], q = other(pid), t = S.p[q];
  if (!p.alive && who !== 'other') return;
  if (who === 'self') { G.log(`${josa(p.name, '이')} 교수대에 올랐다.`, { big: true }); S.w.f.selfHarm = S.w.f.selfHarm || {}; S.w.f.selfHarm[pid] = 1; die(G, pid, 'hang', null); }
  else { if (!active(t)) return; G.log(`${josa(p.name, '이')} ${josa(t.name, '을')} 교수대에 매달았다.`, { big: true }); die(G, q, 'hang', pid); if (p.alive) addMp(G, p, -14); }
  checkCond(G); checkEnd(G);
  return spend(G, 1);
}

// 부수기 힘: 둔기/도끼/진검 2, 다른 무기 1.5, 맨손 1 (맨손은 손이 다침)
function breakPower(S, p) {
  if (hasK(S, p, (k, it) => k.door || k.t === 'blunt' || it.k === 'axe' || it.k === 'katana')) return { pw: 2, bare: false };
  if (hasK(S, p, (k) => ['blade', 'gun', 'bind'].includes(k.t))) return { pw: 1.5, bare: false };
  return { pw: 1, bare: true };
}
function winBreak(G, pid) {
  const S = G.S, p = S.p[pid]; if (S.day < 2 || S.w.winBroken) return;
  const { pw, bare } = breakPower(S, p);
  S.w.winHits = Math.round(((S.w.winHits || 0) + pw) * 10) / 10;
  if (bare) hurt(G, pid, 5, { cause: 'self' });
  G.fx('glass');
  const need = 4, r = S.w.winHits / need;
  if (r >= 1) { S.w.winBroken = 1; G.log(`${josa(p.name, '이')} 창문을 깨뜨리자 유리가 쏟아졌고, 창틀 아래로는 바닥이 보이지 않는다.`, { big: true }); }
  else G.log(`${josa(p.name, '이')} 창문을 ${bare ? '주먹으로 ' : ''}내리치자 ${r < 0.4 ? '유리에 금이 갔다.' : r < 0.75 ? '금이 거미줄처럼 번졌다.' : '유리가 곧 쏟아질 것처럼 흔들렸다.'}`.replace('  ', ' '));
  return spend(G, 2);
}
function doorBreak(G, pid) {
  const S = G.S, p = S.p[pid]; if ((S.day < 3 && !S.w.doorUsed) || S.w.doorBroken) return;
  const { pw, bare } = breakPower(S, p);
  S.w.doorHits = Math.round(((S.w.doorHits || 0) + pw) * 10) / 10;
  if (bare) hurt(G, pid, 5, { cause: 'self' });
  G.fx('knock');
  const need = 6, r = S.w.doorHits / need;
  if (r >= 1 && voidVictim(S) && voidVictim(S) !== pid) { // 상대가 너머에 있다: 따라 들어간다
    const vic = S.p[voidVictim(S)];
    unCarry(S, pid); p.onScale = false;
    p.away = 'void'; p.zone = 'away'; p.void = { s: 0, rescue: 1 };
    S.w.doorBroken = 0; S.w.doorHits = 0;
    G.log(`문이 다시 부서졌다. ${josa(p.name, '이')} ${josa(vic.name, '을')} 찾아 문 너머로 들어갔다.`, { big: true }); G.fx('door');
    return spend(G, 2);
  }
  if (r >= 1) { S.w.doorBroken = 1; S.w.doorPick = 1; G.log('문이 부서졌지만 너머는 캄캄하고 바닥이 보이지 않는다.', { big: true }); }
  else G.log(`${josa(p.name, '이')} 문을 ${bare ? '맨손으로 ' : ''}내리치자 ${r < 0.35 ? '문틀에 금이 하나 더 갔다.' : r < 0.7 ? '문틀 전체가 흔들렸다.' : '경첩 하나가 튀어나왔다. 거의 다 됐다.'}`.replace('  ', ' '));
  return spend(G, 2);
}
function doorFirst(G, pid, a) {
  const S = G.S; if (!S.w.doorPick) return;
  const who = a.who; const p = S.p[who]; if (!active(p)) return;
  S.w.doorPick = 0; S.w.doorUsed = 1;
  G.log(`${josa(p.name, '이')} 먼저 부서진 문 너머로 발을 디뎠다.`, { big: true });
  unCarry(S, who); p.onScale = false;
  if (Math.random() < 0.5) {
    G.priv(who, '바닥이 없어 아래로 떨어졌고 앞이 보이지 않았다. 정신을 차려 보니 화장실 타일 위였고 온몸이 욱신거렸다.');
    G.priv(other(who), '어디선가 큰 소리가 들렸다. 비명 같았다.');
    G.fx('scream');
    p.zone = 'bath';
    hurt(G, who, 35, { cause: 'bleed' }); if (p.alive) { p.bleed += 1; addMp(G, p, -14); }
  } else {
    p.away = 'void'; p.zone = 'away'; p.void = { s: 0 };
    S.w.doorBroken = 0; S.w.doorHits = 0; // 문은 닫히고, 다시 부술 수 있다
    G.log('문이 쾅 닫혔다. 문틀만 남은 벽이 다시 매끈해졌다.', { big: true }); G.fx('door');
    G.priv(who, '위도 아래도, 앞도 뒤도 온통 하얘서 어디로든 갈 수 있다.');
  }
  checkEnd(G);
}

export const DEBUG = { evalCond, newDay: (S, now) => { const G = ctx(S, now); newDay(G); return G; } };

export function objectView(...args) { return filterActs(args[0], objectView_(...args)); }
export function itemView(...args) { return filterActs(args[0], itemView_(...args)); }
export function partnerView(...args) { return filterActs(args[0], partnerView_(...args)); }