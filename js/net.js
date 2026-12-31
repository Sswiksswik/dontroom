// 네트워크: Firebase Realtime Database (기본) / 로컬(같은 브라우저 두 탭, ?local=1 테스트용)
import { FIREBASE_CONFIG } from './config.js?v=20261231173510';
import { reduce, norm, newRoomState } from './engine.js?v=20261231173510';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeCode = () => Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
export const makeCid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// ── Firebase ─────────────────────────────────────────────────────────
class FirebaseNet {
  async init() {
    const app = await import(FB + 'firebase-app.js');
    this.d = await import(FB + 'firebase-database.js');
    this.app = app.initializeApp(FIREBASE_CONFIG);
    this.db = this.d.getDatabase(this.app);
    this.offset = 0;
    this.d.onValue(this.d.ref(this.db, '.info/serverTimeOffset'), (s) => { this.offset = s.val() || 0; });
    this.connected = true;
    this.d.onValue(this.d.ref(this.db, '.info/connected'), (s) => { this.connected = !!s.val(); this.onConn && this.onConn(this.connected); });
  }
  now() { return Date.now() + (this.offset || 0); }
  r(path) { return this.d.ref(this.db, path); }
  async exists(code) { const s = await this.d.get(this.r(`rooms/${code}/state`)); return s.exists() ? s.val() : null; }
  async create(code, state) { await this.d.set(this.r(`rooms/${code}/state`), state); this.touch(code); }
  // 마지막으로 움직인 때 (오래 안 쓴 방 정리용): 방 안과, 정리 워커가 가볍게 읽는 roomAt 두 군데에 같이 적는다
  touch(code) { const t = this.d.serverTimestamp(); this.d.update(this.r('/'), { [`rooms/${code}/at`]: t, [`roomAt/${code}`]: t }).catch(() => {}); }
  touchSoon(code) { if (!this._tAt || Date.now() - this._tAt > 60000) { this._tAt = Date.now(); this.touch(code); } }
  async tx(code, fn) {
    let logs = [], err = null;
    const res = await this.d.runTransaction(this.r(`rooms/${code}/state`), (cur) => {
      if (cur === null) return cur; // 서버 값으로 재시도
      const out = fn(norm(cur));
      logs = out.logs || []; err = out.err || null;
      if (out.abort) return undefined;
      return out.S;
    }, { applyLocally: true });
    if (res.committed) { for (const l of logs) { try { await this.pushLog(code, l); } catch { try { await this.pushLog(code, l); } catch (e) { console.error('문장 저장 실패', e); } } } this.touchSoon(code); }
    return { committed: res.committed, err, logs };
  }
  async pushLog(code, entry) { const c = clean(entry); if (typeof c.text === 'string' && c.text.length > 1900) c.text = c.text.slice(0, 1900); await this.d.push(this.r(`rooms/${code}/log`), c); }
  watch(code, onState, onLog) {
    const u1 = this.d.onValue(this.r(`rooms/${code}/state`), (s) => onState(s.val() ? norm(s.val()) : null));
    const u2 = this.d.onChildAdded(this.r(`rooms/${code}/log`), (s) => onLog(s.key, s.val()));
    return () => { u1(); u2(); };
  }
  presence(code, pid) {
    const ref = this.r(`rooms/${code}/online/${pid}`);
    this.d.onDisconnect(ref).set(false);
    this.d.set(ref, true);
    this.d.onValue(this.r('.info/connected'), (s) => { if (s.val()) { this.d.onDisconnect(ref).set(false); this.d.set(ref, true); } });
  }
  watchPresence(code, cb) { return this.d.onValue(this.r(`rooms/${code}/online`), (s) => cb(s.val() || {})); }
  setTyping(code, pid, on) { const ref = this.r(`rooms/${code}/typing/${pid}`); if (on) { this.d.set(ref, Date.now()); this.d.onDisconnect(ref).remove(); } else this.d.remove(ref); }
  watchTyping(code, cb) { return this.d.onValue(this.r(`rooms/${code}/typing`), (s) => cb(s.val() || {})); }
  setAvatar(code, pid, data) { const ref = this.r(`rooms/${code}/avatar/${pid}`); return data ? this.d.set(ref, data) : this.d.remove(ref); }
  watchAvatars(code, cb) { return this.d.onValue(this.r(`rooms/${code}/avatar`), (s) => cb(s.val() || {})); }
}

// ── 로컬 (테스트용) ───────────────────────────────────────────────────
class LocalNet {
  async init() { this.bc = new BroadcastChannel('dontroom'); this.subs = []; this.bc.onmessage = (e) => this.emit(e.data); this.connected = true; }
  now() { return Date.now(); }
  key(code, k) { return `dr.local.${code}.${k}`; }
  read(code) { const v = localStorage.getItem(this.key(code, 'state')); return v ? JSON.parse(v) : null; }
  async exists(code) { return this.read(code); }
  async create(code, state) { localStorage.setItem(this.key(code, 'state'), JSON.stringify(state)); localStorage.setItem(this.key(code, 'log'), '[]'); this.ping(code, 'state'); }
  async tx(code, fn) {
    const cur = this.read(code); if (!cur) return { committed: false };
    const out = fn(norm(cur));
    if (out.abort) return { committed: false, err: out.err };
    localStorage.setItem(this.key(code, 'state'), JSON.stringify(clean(out.S)));
    for (const l of out.logs || []) this.appendLog(code, l);
    this.ping(code, 'state');
    return { committed: true, err: out.err, logs: out.logs };
  }
  appendLog(code, entry) {
    const arr = JSON.parse(localStorage.getItem(this.key(code, 'log')) || '[]');
    arr.push(clean(entry)); localStorage.setItem(this.key(code, 'log'), JSON.stringify(arr));
  }
  async pushLog(code, entry) { this.appendLog(code, entry); this.ping(code, 'log'); }
  ping(code, what) { const m = { code, what }; this.bc.postMessage(m); this.emit(m); }
  emit(m) { for (const s of this.subs) if (s.code === m.code) s.fn(m.what); }
  watch(code, onState, onLog) {
    let seen = 0;
    const fn = () => {
      const st = this.read(code); onState(st ? norm(st) : null);
      const arr = JSON.parse(localStorage.getItem(this.key(code, 'log')) || '[]');
      for (; seen < arr.length; seen++) onLog('l' + String(seen).padStart(6, '0'), arr[seen]);
    };
    const sub = { code, fn }; this.subs.push(sub); setTimeout(fn, 0);
    return () => { this.subs = this.subs.filter((s) => s !== sub); };
  }
  presence() {}
  watchPresence(code, cb) { cb({ p1: true, p2: true }); return () => {}; }
  setTyping(code, pid, on) { this.bc.postMessage({ code, typing: pid, on, ts: Date.now() }); }
  setAvatar(code, pid, data) { const k = this.key(code, 'avatar'); const o = JSON.parse(localStorage.getItem(k) || '{}'); if (data) o[pid] = data; else delete o[pid]; localStorage.setItem(k, JSON.stringify(o)); this.bc.postMessage({ code, avatar: 1 }); this.emitAv && this.emitAv(code); }
  watchAvatars(code, cb) { const get = () => cb(JSON.parse(localStorage.getItem(this.key(code, 'avatar')) || '{}')); this.emitAv = (c) => { if (c === code) get(); }; const h = (e) => { if (e.data && e.data.code === code && e.data.avatar) get(); }; this.bc.addEventListener('message', h); get(); return () => this.bc.removeEventListener('message', h); }
  watchTyping(code, cb) { const st = {}; const h = (e) => { const m = e.data; if (m && m.code === code && m.typing) { if (m.on) st[m.typing] = m.ts; else delete st[m.typing]; cb({ ...st }); } }; this.bc.addEventListener('message', h); return () => this.bc.removeEventListener('message', h); }
}

function safe(o) { return JSON.parse(JSON.stringify(o, (k, v) => (v === undefined ? null : (typeof v === 'number' && !isFinite(v)) ? 0 : v))); }
function clean(o) { return JSON.parse(JSON.stringify(o, (k, v) => (v === undefined ? null : v))); }

// ── 공개 API ─────────────────────────────────────────────────────────
export class Net {
  constructor(local, tabName) { this.impl = local ? new LocalNet() : new FirebaseNet(); this.local = !!local; this.tabName = tabName || ''; }
  async init() { await this.impl.init(); }
  now() { return this.impl.now(); }

  seatKey(code) { return `dr.seat.${code}${this.tabName ? '.' + this.tabName : ''}`; } // ?dev=1&tab=이름 : 같은 브라우저에서 자리 분리(테스트용)
  get store() { return this.local && !this.tabName ? sessionStorage : localStorage; } // 로컬 테스트는 탭마다 다른 자리
  saveSeat(code, seat) { this.store.setItem(this.seatKey(code), JSON.stringify(seat)); }
  loadSeat(code) { try { return JSON.parse(this.store.getItem(this.seatKey(code))); } catch { return null; } }

  async createRoom(opts) {
    let code; for (let i = 0; i < 6; i++) { code = makeCode(); if (!(await this.impl.exists(code))) break; }
    const cid = makeCid();
    const st = newRoomState(code, opts);
    st.p.p1.cid = cid;
    await this.impl.create(code, clean(st));
    this.saveSeat(code, { pid: 'p1', cid });
    return { code, pid: 'p1', cid };
  }

  // 참가 / 재접속
  async joinRoom(code) {
    code = code.toUpperCase().trim();
    const st = await this.impl.exists(code);
    if (!st) throw new Error('없는 방이다.');
    const seat = this.loadSeat(code);
    if (seat && st.p && st.p[seat.pid] && st.p[seat.pid].cid === seat.cid) return { code, ...seat };
    const cid = makeCid();
    let pid = null;
    const res = await this.impl.tx(code, (S) => {
      if (S.p.p2 && S.p.p2.cid) return { abort: true, err: '이미 두 사람이 들어와 있다.' };
      S.p.p2 = { joined: true, cid };
      if (S.phase === 'lobby') S.phase = 'profile';
      pid = 'p2';
      return { S, logs: [{ t: 'sys', text: '누군가 들어왔다.', ts: this.now() }] };
    });
    if (!res.committed) throw new Error(res.err || '들어갈 수 없다.');
    this.saveSeat(code, { pid, cid });
    return { code, pid, cid };
  }

  async act(code, pid, action) {
    try {
      return await this.impl.tx(code, (S) => {
        const { S: S2, logs, err } = reduce(S, pid, action, this.now());
        return { S: safe(S2), logs, err }; // 서버가 받지 않는 값(undefined·NaN)이 섞이면 저장이 통째로 실패하므로 걸러 낸다
      });
    } catch (e) { console.error(e); return { committed: false, err: '저장하지 못했습니다: ' + (e && e.message || e) }; }
  }
  chat(code, entry) { if (this.impl.touchSoon) this.impl.touchSoon(code); return this.impl.pushLog(code, { ...entry, ts: this.now() }); }
  watch(code, onState, onLog) { return this.impl.watch(code, onState, onLog); }
  presence(code, pid) { this.impl.presence(code, pid); }
  watchPresence(code, cb) { return this.impl.watchPresence(code, cb); }
  setTyping(code, pid, on) { try { this.impl.setTyping(code, pid, on); } catch {} }
  watchTyping(code, cb) { return this.impl.watchTyping(code, cb); }
  setAvatar(code, pid, data) { return this.impl.setAvatar(code, pid, data); }
  watchAvatars(code, cb) { try { return this.impl.watchAvatars(code, cb); } catch { return () => {}; } }
}
