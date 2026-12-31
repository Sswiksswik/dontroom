// 0못방 — 화면
import { Net } from './net.js?v=20261231173510';
import * as E from './engine.js?v=20261231173510';
import { ROOMS, ROOM_KEYS, PARTS, PART_KEYS, BETRAY_OPTS, K, DAY_MIN, REQ_SEC, INV_MAX, RELS, NAMES, SURNAMES, JOBS, ORIGINS, TIPS, WALK, RATINGS, ROOM_RATING, RATING_INFO, ratingWarns, isLoveConfession, catOf, CAT_NAME } from './data.js?v=20261231173510';
import * as MUS from './music.js?v=20261231173510';
import { buildEndings } from './endings.js?v=20261231173510';
import { isoPlan, ISO_SPOT, P as isoP } from './iso.js?v=20261231173510';
import { titlePaper, fitPaper, prepRip, tear, XX_WORDS } from './title.js?v=20261231173510';
import { corridorSvg, corrDelta, COR, cP } from './corridor.js?v=20261231173510';
import * as SND from './sound.js?v=20261231173510';

const qs = new URLSearchParams(location.search);
const DEV = qs.has('dev');
const LOCAL = qs.has('local');
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const U = {
  net: null, code: null, pid: null, S: null, logs: [], keys: new Set(), tab: 'room', modalHidden: '', pendTitle: '', stack: [{ v: 'map' }],
  loadedAt: Date.now(), unread: 0, online: {}, mainKey: '', draft: {}, prof: { hp: 7, mp: 7, lk: 6 },
  pre: { stage: null }, lastTick: 0, needSince: 0, sheet: null, confirm: null, modalKey: '',
};

// ── 이벤트 위임 ──
const H = {};
const hk = (ns, fn) => { H[ns] = H[ns] || {}; const k = `${ns}:${Object.keys(H[ns]).length}`; H[ns][k] = fn; return k; };
const resetH = (ns) => { H[ns] = {}; };
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-k]'); if (!el) return;
  const [ns] = el.dataset.k.split(':'); const fn = H[ns] && H[ns][el.dataset.k];
  if (fn) { e.preventDefault(); SND.unlock(); fn(el, e); }
});
document.addEventListener('pointerdown', () => { SND.unlock(); if (U.S?.phase === 'play') startMusicIf(); });

// 기다리는 화면의 한 줄 팁: 7초마다 바뀐다
let tipIdx = Math.floor(Math.random() * TIPS.length);
function tipEl() { return `<div class="tip">${esc(TIPS[tipIdx % TIPS.length])}</div>`; }
setInterval(() => {
  const els = document.querySelectorAll('.tip'); if (!els.length) return;
  tipIdx = (tipIdx + 1 + Math.floor(Math.random() * 3)) % TIPS.length;
  els.forEach((el) => { el.classList.add('fade'); setTimeout(() => { el.textContent = TIPS[tipIdx]; el.classList.remove('fade'); }, 350); });
}, 7000);
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }

// ── 부팅 ──
async function boot() {
  U.net = new Net(LOCAL, DEV ? (qs.get('tab') || '') : '');
  try { await U.net.init(); } catch (e) { $('#main').innerHTML = `<div class="screen"><div class="card">연결에 실패했습니다.<br><span class="small muted">${esc(e.message)}</span></div></div>`; return; }
  const room = (qs.get('room') || '').toUpperCase();
  if (room) {
    const seat = U.net.loadSeat(room);
    if (seat) return enter(room, seat);
    return renderJoin(room);
  }
  renderTitle();
}

function linkFor(code) {
  const u = new URL(location.href); u.search = '';
  u.searchParams.set('room', code); if (LOCAL) u.searchParams.set('local', '1'); if (DEV) u.searchParams.set('dev', '1');
  return u.toString();
}

function enter(code, seat) {
  U.code = code; U.pid = seat.pid;
  const own = new URL(linkFor(code)); if (DEV && qs.get('tab')) own.searchParams.set('tab', qs.get('tab'));
  history.replaceState(null, '', own.toString());
  U.net.watch(code, onState, onLog);
  U.net.presence(code, U.pid);
  U.net.watchPresence(code, (o) => { U.online = o; renderHeader(); });
  U.net.watchTyping(code, (t) => { U.typing = t; renderTyping(); });
  U.av = {}; U.net.watchAvatars(code, (v) => { U.av = v || {}; if (U.S && U.S.phase === 'play' && $('#status')) try { renderStatus(); renderView(); } catch {} });
  setInterval(loop, 500);
  setupRp();
}

// ── 타이틀 / 참가 ──
// 회색 벽에 붙은 찢긴 종이. 왼쪽 아래 귀퉁이 = 방 만들기, 오른쪽 아래 = 코드로 시작하기
function renderTitle(invite) {
  resetH('main'); setChrome(false); document.body.dataset.th = 'mono';
  const opts = ROOM_KEYS.map((k) => `<option value="${k}">${k} — ${esc((ROOMS[k].b || '정보가 다른 방').replace('{n}', 'n'))}</option>`).join('');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keys = {
    l: hk('main', async () => {
      const box = $('#cold'); if (box.dataset.busy) return;
      $('#coldJoin').hidden = true;
      await tear(box, 'l', { sound: SND.soundOn(), reduce });
      const a = $('#coldAfter'); a.textContent = '방을 여는 중'; a.classList.add('on');
      create(null);
    }),
    r: hk('main', async () => {
      const box = $('#cold'); if (box.dataset.busy) return;
      await tear(box, 'r', { sound: SND.soundOn(), reduce });
      showJoin();
    }),
  };
  const showJoin = () => { $('#cold').classList.add('joining'); const j = $('#coldJoin'); j.hidden = false; requestAnimationFrame(() => j.classList.add('on')); const i = $('#joinCode'); if (!invite) setTimeout(() => i.focus(), 350); };
  $('#main').innerHTML = `<div class="cold" id="cold"><span class="lamp"></span>
    <div class="paperBox">${titlePaper(Date.now() % 9973, keys)}</div>
    <div class="coldAfter" id="coldAfter"></div>
    <div class="coldJoin" id="coldJoin" hidden>
      ${invite ? '<div class="cj-t">초대받았습니다</div>' : ''}
      <input id="joinCode" maxlength="5" placeholder="코드 다섯 글자" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(invite || '')}">
      <button class="btn pri" data-k="${hk('main', () => join($('#joinCode').value))}">${invite ? '이 방에 들어가기' : '들어가기'}</button>
      <button class="btn ghost" data-k="${hk('main', () => { if (invite) history.replaceState(null, '', location.pathname + (LOCAL ? '?local=1' : '')); renderTitle(); })}">처음으로</button>
    </div>
    <div class="coldFoot">
      <label class="ctog"><input type="checkbox" id="optStats" checked><span>상대 수치 공개<small>끄면 체력·멘탈이 숫자 대신 묘사로만 보입니다</small></span></label>
      ${DEV ? `<label class="ctog"><input type="checkbox" id="optFast" checked><span>하루 1분 (테스트)</span></label><select id="optForce" class="cforce"><option value="">방 무작위 (테스트)</option>${opts}</select>` : ''}
      <div class="cwarn">폭력, 죽음, 자해, 성적인 암시가 나옵니다. @gimkimgim10 계정의 2차 지인 페어까지만 플레이 가능합니다. · <a href="music.html" target="_blank">배경음악만 듣기</a></div>
    </div>
  </div>`;
  const box = $('#cold');
  fitPaper(box); prepRip(box);
  $('#joinCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(e.target.value); });
  if (invite) showJoin();
  clearInterval(U.xxT);
  if (!U.fitOn) { U.fitOn = 1; addEventListener('resize', () => { const b = $('#cold'); if (b) fitPaper(b); }); }
}
async function create(el) {
  if (el) el.disabled = true;
  try {
    const r = await U.net.createRoom({ showStats: $('#optStats').checked, fast: DEV && $('#optFast')?.checked, force: DEV ? ($('#optForce')?.value || null) : null });
    enter(r.code, r);
  } catch (e) { if (el) el.disabled = false; toast('방을 만들지 못했습니다: ' + e.message); if ($('#cold')) renderTitle(); }
}
async function join(code) {
  code = (code || '').toUpperCase().trim();
  if (code.length !== 5) return toast('코드는 다섯 글자입니다.');
  try { const r = await U.net.joinRoom(code); enter(r.code, r); }
  catch (e) { toast(e.message); }
}
function renderJoin(code) { renderTitle(code); }

// ── 상태 / 로그 수신 ──
function onState(S) {
  if (!S) { $('#main').innerHTML = '<div class="screen"><div class="card">방이 사라졌습니다.</div></div>'; return; }
  const prev = U.S; U.S = S;
  if (document.hidden && S.req && S.req.to === U.pid && (!prev || !prev.req || prev.req.id !== S.req.id)) bumpUnread();
  if (U.curRound !== (S.round || 0)) { // 다시 하기로 판이 바뀌면 대화 기록을 새로
    U.curRound = S.round || 0;
    U.logs = (U.allLogs || []).filter((l) => (l.rd || 0) === U.curRound);
    const box = $('#rpLog'); if (box) { box.innerHTML = ''; U.logs.forEach((l) => appendRp(l)); }
    U.pre = {}; U.mainKey = '';
  }
  if (prev && prev.phase !== S.phase && S.phase === 'play') { U.tab = 'room'; U.stack = [{ v: 'map' }]; }
  render();
}
function bumpUnread() { U.unread = (U.unread || 0) + 1; document.title = `(${U.unread}) 0못방`; }
function visible(l) { if (l.t === 'fx') return false; if (l.to && l.to !== U.pid) return false; return true; }
function onLog(key, l) {
  if (U.keys.has(key)) return; U.keys.add(key);
  if (l.t === 'fx') {
    if ((l.ts || 0) > U.loadedAt - 1500 && !(l.to && l.to !== U.pid)) playFx(l.fx, l);
    // 그날 긴박한 일이 있었으면 음악이 빨라진다
    if (['gun', 'explode', 'cut', 'stab', 'hit', 'scream', 'death', 'fire'].includes(l.fx) && U.S && (l.ts || 0) >= (U.S.dayStart || 0)) U.tenseDay = U.S.day;
    return;
  }
  if (!visible(l)) return;
  (U.allLogs = U.allLogs || []).push(l);
  if (U.S && (l.rd || 0) !== (U.S.round || 0)) return; // 지난 판 기록은 숨긴다
  U.logs.push(l);
  if (document.hidden && (l.ts || 0) > U.loadedAt && (l.t === 'chat' ? l.from !== U.pid : l.big || l.t === 'priv')) bumpUnread();
  if (U.S?.phase === 'end') { clearTimeout(U.tlT); U.tlT = setTimeout(() => { const el = $('#tl'); if (el) el.innerHTML = timelineHtml(); }, 200); }
  appendRp(l);
}

// ── 공통 렌더 ──
function setChrome(play) {
  document.body.classList.toggle('out', !play);
  $('#hdr').hidden = !play; $('#play').hidden = !play; $('#main').hidden = play;
  if (play) startMusicIf(); else if (U.S?.phase === 'end' || U.S?.phase === 'abandoned') MUS.stopMusic();
}
function startMusicIf() { const a = SND.audio(); if (a && MUS.musicOn()) MUS.startMusic(a); }
const me = () => U.S?.p?.[U.pid];
const pt = () => U.S?.p?.[E.other(U.pid)];
const nm = (pid) => E.nameOf(U.S, U.pid, pid);

function render() {
  const S = U.S; if (!S) return;
  const preHidden = S.phase === 'pre' && (U.pre.stage || sessionStorage.getItem(preKey()) || 'roll') !== 'room';
  const th = ['pre', 'play', 'end'].includes(S.phase) && S.room?.th && !preHidden ? S.room.th : 'mono';
  document.body.dataset.th = th;
  MUS.setTheme(th);
  if (S.phase === 'lobby') return renderLobby();
  if (S.phase === 'profile') return me()?.profiled ? renderWaitProfile() : renderProfile();
  if (S.phase === 'pre') return renderPre();
  if (S.phase === 'play') return renderPlay();
  if (S.phase === 'end') return renderEnd();
  if (S.phase === 'abandoned') return renderAbandoned();
}
function mainOnce(key, fn) { if (U.mainKey === key) return; U.mainKey = key; resetH('main'); fn(); }

// ── 로비 ──
function renderLobby() {
  setChrome(false);
  mainOnce('lobby', () => {
    const link = linkFor(U.code);
    $('#main').innerHTML = `<div class="screen">
      <div class="sub center">방을 열었습니다</div>
      <div class="card stack"><div class="code">${esc(U.code)}</div>
        <div class="small muted center" style="word-break:break-all">${esc(link)}</div>
        <div class="row2"><button class="btn" data-k="${hk('main', () => copy(link))}">링크 복사</button><button class="btn" data-k="${hk('main', () => share(link))}">공유</button></div>
      </div>
      <div class="center muted">상대를 기다리는 중…</div>${tipEl()}
      ${LOCAL ? '<div class="small center muted">로컬 테스트 모드: 같은 브라우저의 다른 탭에서 링크를 여세요.</div>' : ''}
    </div>`;
  });
}
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('복사했습니다.'); } catch { prompt('복사해서 보내기', t); } }
async function share(t) { if (navigator.share) { try { await navigator.share({ title: '0못방', text: '같이 갇히자', url: t }); } catch {} } else copy(t); }

// ── 프로필 ──
function rpNow() { if (U.draft.rp) return U.draft.rp; try { const v = JSON.parse(localStorage.getItem('dr.rp') || 'null'); if (v) return (U.draft.rp = { r: !!v.r, g: !!v.g }); } catch {} return (U.draft.rp = { r: false, g: false }); }
const rpDesc = (k, on) => (k === 'r' ? (on ? '성관계 장면에서 시간 제한 없이 RP할 수 있습니다.' : '성관계는 바로 판정합니다.') : (on ? '절단·수술 장면에서 시간 제한 없이 RP할 수 있습니다.' : '절단·수술은 바로 판정합니다.'));
function setRp(k) { const v = rpNow(); v[k] = !v[k]; try { localStorage.setItem('dr.rp', JSON.stringify(v)); } catch {} const sw = document.querySelector(`.rpSw[data-rp="${k}"]`); if (sw) { sw.classList.toggle('on', v[k]); sw.setAttribute('aria-checked', v[k]); } const d = document.querySelector(`.rpDesc[data-rpd="${k}"]`); if (d) d.textContent = rpDesc(k, v[k]); }
function wantNow() { if (RATINGS.includes(+U.draft.want)) return +U.draft.want; try { const w = +localStorage.getItem('dr.want'); if (RATINGS.includes(w)) return w; } catch {} return 19; }
// 수위 설명 + (15·19) 한 명이 반드시 죽는 방 주의
const rateHtml = (r) => esc(RATING_INFO[r].txt) + (RATING_INFO[r].must ? `<b class="rateMust">${esc(RATING_INFO[r].must)}</b>` : '');
function setWant(r) { U.draft.want = r; try { localStorage.setItem('dr.want', r); } catch {} document.querySelectorAll('#wantSeg button').forEach((b) => b.classList.toggle('on', +b.dataset.r === r)); const t = $('#rateTxt'); if (t) t.innerHTML = rateHtml(r); const w = $('#rateWarn'); if (w) w.textContent = ratingWarns(r).join(' · '); }
function renderRelBox() {
  const box = $('#relBox'); if (!box) return;
  resetH('rel');
  const cur = U.S.opts.rel || '처음 보는 사이';
  const custom = !RELS.includes(cur);
  const set = (rel) => U.net.act(U.code, U.pid, { t: 'setRel', rel }).then(errT);
  box.innerHTML = `<div class="field"><label>두 사람의 사이 (설정용 · 둘 중 누구든 바꿀 수 있고 양쪽에 바로 보입니다)</label>
    <div style="display:flex;flex-wrap:wrap;gap:6px">${RELS.map((r) => `<button type="button" class="mini" style="${r === cur ? 'background:var(--acc);color:var(--accInk)' : ''}" data-k="${hk('rel', () => set(r))}">${esc(r)}</button>`).join('')}</div>
    <div class="inrow" style="margin-top:6px"><input id="relIn" placeholder="직접 입력" value="${custom ? esc(cur) : ''}"><button type="button" class="mini" data-k="${hk('rel', () => set(($('#relIn').value || '').trim()))}">정하기</button></div></div>
    ${pt()?.joined ? '' : '<div class="small muted">상대가 아직 들어오지 않았습니다.</div>'}`;
}
function renderProfile() {
  setChrome(false);
  if (U.mainKey === 'profile') { if (document.activeElement?.id !== 'relIn') renderRelBox(); return; }
  mainOnce('profile', () => {
    const d = U.draft;
    const f = (id, label, ph, type = 'text', extra = '') => `<div class="field"><label>${label}</label><input id="${id}" type="${type}" placeholder="${ph}" value="${esc(d[id] || '')}" ${extra}></div>`;
    // 무작위 버튼이 붙은 칸 (주사위 모양)
    const rf = (id, label, ph, type = 'text', extra = '') => `<div class="field"><label>${label}</label><div class="inrow"><input id="${id}" type="${type}" placeholder="${ph}" value="${esc(d[id] || '')}" ${extra}><button type="button" class="mini dice" aria-label="무작위" title="무작위" data-k="${hk('main', () => randField(id))}">${DICE}</button></div></div>`;
    $('#main').innerHTML = `<div class="screen" style="justify-content:flex-start">
      <div><div class="vtitle">캐릭터</div><div class="sub">방에 갇힐 사람. 상대도 이걸 보게 됩니다.</div></div>
      <div class="card stack" id="tplBox"></div>
      <div class="card stack">
        <div class="field"><label>사진 <small class="muted">(선택 · 없으면 이름 첫 글자)</small></label>
          <div class="photoRow"><div id="pPhotoPrev">${d.avatar ? `<div class="av big img"><img src="${d.avatar}" alt=""></div>` : `<div class="av big">${esc((d.pName || '?')[0])}</div>`}</div>
          <label class="mini" style="cursor:pointer">사진 고르기<input id="pPhoto" type="file" accept="image/*" hidden></label>
          ${d.avatar ? `<button type="button" class="mini" data-k="${hk('main', () => { U.draft.avatar = null; U.mainKey = null; renderProfile(); })}">빼기</button>` : ''}</div></div>
        <div class="field"><label>이름</label><div class="inrow"><input id="pName" maxlength="20" placeholder="예: 서윤" value="${esc(d.pName || '')}"><button type="button" class="mini dice" aria-label="무작위" title="무작위" data-k="${hk('main', randName)}">${DICE}</button></div></div>

        <div class="row2">${rf('pAge', '나이', '20~110', 'number', 'min="20" max="110" inputmode="numeric"')}${rf('pJob', '직업', '예: 편의점 파트타임 직원')}</div>
        <div class="row2">${rf('pH', '키 (cm)', '130~220', 'number', 'min="130" max="220" inputmode="decimal"')}${rf('pKg', '몸무게 (kg)', '30~200', 'number', 'min="30" max="200" inputmode="decimal"')}</div>
        ${rf('pOrigin', '원래 있던 곳', '예: 퇴근길 버스 맨 뒷자리')}
        <div class="field"><label>기타 (선택)</label><textarea id="pEtc" rows="2" placeholder="외모, 성격, 비밀…">${esc(d.pEtc || '')}</textarea></div>
      </div>
      <div class="card stack" id="relBox"></div>
      <div class="card stack"><b>원하는 수위</b>
        <div class="seg" id="wantSeg">${RATINGS.map((r) => `<button type="button" class="mini${wantNow() === r ? ' on' : ''}" data-r="${r}" data-k="${hk('main', () => setWant(r))}">${r}세</button>`).join('')}</div>
        <div class="rateTxt" id="rateTxt">${rateHtml(wantNow())}</div>
        <div class="small muted">두 사람이 고른 것 중 더 낮은 쪽으로 정해집니다. 누가 무엇을 골랐는지는 서로 보이지 않습니다.</div>
        <details class="warnBox"><summary>모든 주의 요소</summary><div id="rateWarn">${esc(ratingWarns(wantNow()).join(' · '))}</div></details>
        <div class="rpBox"><div class="small">오랜 시간이 걸리는 행위의 경우 RP할 시간의 유무를 선택 가능합니다.</div>
          ${[['r', 'R'], ['g', 'G']].map(([k, L]) => `<div class="rpLine"><b>${L}</b><button type="button" role="switch" aria-checked="${rpNow()[k]}" class="rpSw${rpNow()[k] ? ' on' : ''}" data-rp="${k}" data-k="${hk('main', () => setRp(k))}"><i></i></button></div><div class="small muted rpDesc" data-rpd="${k}">${rpDesc(k, rpNow()[k])}</div>`).join('')}
          <div class="small muted">한 사람이라도 끄면 바로 판정합니다.</div></div></div>
      <div class="card" id="statBox"></div>
      <button class="btn pri" data-k="${hk('main', submitProfile)}">이 캐릭터로 시작</button>
    </div>`;
    $('#main').addEventListener('input', (e) => { if (e.target.id) U.draft[e.target.id] = e.target.value; });
    renderStats(); renderRelBox(); renderTpl();
    $('#pPhoto').onchange = async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      e.target.value = '';
      try { const out = await cropPhoto(f); if (!out) return; U.draft.avatar = out; TPL_F.forEach((k) => { const el = $('#' + k); if (el) U.draft[k] = el.value; }); U.mainKey = null; renderProfile(); } catch (err) { toast(err.message); }
    };
  });
}
// ── 캐릭터 템플릿: 이 기기(브라우저)에 저장, 다음 판에 불러오기 ──
const TPL_KEY = 'dr.tpl', TPL_F = ['pName', 'pAge', 'pJob', 'pH', 'pKg', 'pOrigin', 'pEtc'];
function tplList() { try { return JSON.parse(localStorage.getItem(TPL_KEY) || '[]') || []; } catch { return []; } }
function tplSet(a) { try { localStorage.setItem(TPL_KEY, JSON.stringify(a.slice(0, 12))); return true; } catch { return false; } }
function tplCur() {
  const t = {}; TPL_F.forEach((k) => { t[k] = ($('#' + k)?.value || '').trim(); });
  t.hp = U.prof.hp; t.mp = U.prof.mp; t.lk = U.prof.lk; t.avatar = U.draft.avatar || null; return t;
}
function tplSave(t, quiet) {
  if (!t.pName) { if (!quiet) toast('이름부터 적어 주세요.'); return; }
  const a = tplList().filter((x) => x.pName !== t.pName); a.unshift(t);
  if (tplSet(a)) { if (!quiet) toast(`'${t.pName}' 저장됨`); } else if (!quiet) toast('이 브라우저에서는 저장이 안 됩니다.');
  if ($('#tplBox')) renderTpl();
}
function tplLoad(t) {
  TPL_F.forEach((k) => { const el = $('#' + k); if (el) el.value = t[k] ?? ''; U.draft[k] = t[k] ?? ''; });
  if (t.hp + t.mp + t.lk === 20) { U.prof.hp = t.hp; U.prof.mp = t.mp; U.prof.lk = t.lk; }
  U.draft.avatar = t.avatar || null; U.mainKey = null; renderProfile(); toast(`'${t.pName}' 불러옴`);
}
function renderTpl() {
  resetH('tpl');
  const a = tplList();
  $('#tplBox').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><b>저장된 캐릭터</b>
      <button type="button" class="mini" data-k="${hk('tpl', () => tplSave(tplCur()))}">지금 내용 저장</button></div>
    ${a.length ? `<div class="tplList">${a.map((t) => `<span class="tpl"><button type="button" class="mini" data-k="${hk('tpl', () => tplLoad(t))}">${esc(t.pName)}${t.pAge ? ` · ${esc(t.pAge)}` : ''}${t.pJob ? ` · ${esc(t.pJob)}` : ''}</button><button type="button" class="mini x" title="삭제" data-k="${hk('tpl', () => { tplSet(tplList().filter((x) => x.pName !== t.pName)); renderTpl(); })}">×</button></span>`).join('')}</div>`
      : '<div class="small muted">아직 없습니다. 만든 캐릭터는 시작할 때 이 기기에 자동으로 저장됩니다.</div>'}`;
}
function renderStats() {
  resetH('stat');
  const P = U.prof, used = P.hp + P.mp + P.lk, left = 20 - used;
  const row = (key, n, hint) => `<div class="stat"><div class="nm">${n}</div>
    <button class="pm" data-k="${hk('stat', () => { if (P[key] > 3) { P[key]--; renderStats(); } })}">−</button>
    <div class="val">${P[key]}</div>
    <button class="pm" data-k="${hk('stat', () => { if (P[key] < 10 && left > 0) { P[key]++; renderStats(); } })}">+</button>
    <div></div><div class="hint">${hint}</div></div>`;
  const lb = E.luckBonus(P.lk);
  $('#statBox').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px"><b>능력치</b><span class="pts small ${left ? '' : 'muted'}">남은 포인트 ${left}</span></div>
    ${row('hp', '체력', `최대 체력 ${P.hp * 20}`)}${row('mp', '멘탈', `최대 멘탈 ${P.mp * 20}`)}${row('lk', '행운', `다이스 보정 ${lb >= 0 ? '+' : ''}${lb}`)}
    <div class="small muted" style="margin-top:6px">합계 20 · 각 3~10</div>`;
}
const DICE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>';
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; // 대략 -1~1, 가운데가 많음
function randField(id) {
  const el = $('#' + id); if (!el) return;
  let v = '';
  if (id === 'pAge') { const r = Math.random(); v = r < 0.7 ? rnd(20, 39) : r < 0.92 ? rnd(40, 64) : r < 0.995 ? rnd(65, 99) : rnd(100, 110); }
  else if (id === 'pJob') v = JOBS[Math.floor(Math.random() * JOBS.length)];
  else if (id === 'pOrigin') v = ORIGINS[Math.floor(Math.random() * ORIGINS.length)];
  else if (id === 'pH') v = Math.max(140, Math.min(205, Math.round(168 + gauss() * 22)));
  else if (id === 'pKg') { const h = (+$('#pH').value || 168) / 100; const bmi = 21.5 + gauss() * 7; v = Math.max(35, Math.min(160, Math.round(bmi * h * h))); }
  el.value = v; U.draft[id] = String(v);
}
function randName() {
  const n = (Math.random() < 0.55 ? SURNAMES[Math.floor(Math.random() * SURNAMES.length)] : '') + NAMES[Math.floor(Math.random() * NAMES.length)];
  $('#pName').value = n; U.draft.pName = n;
}
async function submitProfile(el) {
  const v = (id) => ($('#' + id).value || '').trim();
  const d = { name: v('pName'), age: +v('pAge'), height: +v('pH'), kg: +v('pKg'), job: v('pJob'), origin: v('pOrigin'), etc: v('pEtc'), rpR: rpNow().r, rpG: rpNow().g, hpPt: U.prof.hp, mpPt: U.prof.mp, lkPt: U.prof.lk, want: wantNow() };
  if (!d.name) return toast('이름을 적어 주세요.');
  if (!d.age || d.age < 20) return toast('성인 캐릭터만 가능합니다. (20세 이상)');
  if (d.age > 110) return toast('나이는 110세까지 적을 수 있습니다.');
  if (!d.height) d.height = 170;
  if (d.height < 130 || d.height > 220) return toast('키는 130~220cm 사이로 적어 주세요.');
  if (!d.kg || d.kg < 30 || d.kg > 200) return toast('몸무게는 30~200kg 사이로 적어 주세요.');
  if (!d.origin) return toast('원래 있던 곳을 적어 주세요. 엔딩에 쓰입니다.');
  if (U.prof.hp + U.prof.mp + U.prof.lk !== 20) return toast('포인트 20을 전부 나눠 주세요.');
  el.disabled = true;
  tplSave(tplCur(), true);
  const r = await U.net.act(U.code, U.pid, { t: 'profile', d });
  if (r.err) { toast(r.err); el.disabled = false; return; }
  try { await U.net.setAvatar(U.code, U.pid, U.draft.avatar || null); } catch {}
}
function renderWaitProfile() {
  setChrome(false);
  mainOnce('waitp', () => { $('#main').innerHTML = `<div class="screen"><div class="center muted">${pt()?.joined ? '상대가 캐릭터를 만드는 중…' : '상대를 기다리는 중…'}</div>${tipEl()}</div>`; });
}

// ── 사전 단계: 0 결정 ──
const NROOMS = ['weight', 'meat', 'kiss', 'wound'];
function preKey() { return `dr.pre.${U.code}.${U.pid}.${U.S?.round || 0}`; }
function renderPre() {
  setChrome(false);
  const S = U.S, R = S.room;
  if (!U.pre.stage) U.pre.stage = sessionStorage.getItem(preKey()) || 'roll';
  const stage = U.pre.stage;
  if (stage === 'roll') return preRoll();
  if (stage === 'n') return preN();
  // room 단계
  const p = me(), o = pt();
  const key = `pre:room:${R.opt || ''}:${p.ready}:${o.ready}:${p.secret ? 1 : 0}:${U.pre.roulette || ''}`;
  if (U.mainKey === key) return; U.mainKey = key; resetH('main');
  const banner = E.bannerFor(S, U.pid).replace('{n}', R.n);
  let body = '';
  let canReady = true;
  if (R.type === 'betray') {
    if (!U.pre.roulette) { U.pre.roulette = 'spin'; setTimeout(() => { U.pre.roulette = 'done'; U.mainKey = ''; render(); }, 2600); spinNames(); }
    if (U.pre.roulette === 'spin') body = `<div class="rollBan spin" id="rName">…</div>`;
    else if (R.A === U.pid) {
      body = `<div class="rollBan">${esc(p.name)}</div>`;
      if (!R.opt) { canReady = false; body += `<div class="vdesc center">당신이 가장 중요하게 생각하는 것은?</div><div class="stack">${BETRAY_OPTS.filter((x) => !(x.id === 'protect' && E.ratingOf(S) < 19)).map((x) => `<button class="btn opt" data-k="${hk('main', () => U.net.act(U.code, U.pid, { t: 'betrayPick', opt: x.id }))}">${esc(x.n)}</button>`).join('')}</div>`; }
      else body += `<div class="card center">당신이 고른 것: <b>${esc(BETRAY_OPTS.find((x) => x.id === R.opt).n)}</b><div class="small muted" style="margin-top:6px">상대는 이걸 모른다.</div></div>`;
    } else body = `<div class="rollBan">${esc(o.name)}</div><div class="card center">룰렛은 상대를 골랐다.<br><br><b>당신은 배신해야 한다.</b><div class="small muted" style="margin-top:6px">무엇을 배신해야 하는지는 모른다.</div></div>`;
  }
  if (R.type === 'offer') {
    if (!p.secret) { canReady = false; body = `<div class="card stack"><div class="field"><label>당신에게 가장 중요한 것은?</label><input id="secretIn" maxlength="40" placeholder="이것은 당신만 알게 됩니다" value="${esc(U.draft.secret || '')}"></div><button class="btn" data-k="${hk('main', saveSecret)}">적는다</button><div class="small muted">한 번 적으면 바꿀 수 없습니다.</div></div>`; }
    else body = `<div class="card center small muted">당신은 「${esc(p.secret)}」라고 적었다. 상대는 모른다.</div>`;
  }
  if (R.type === 'treat') body = `<div class="card center muted">어딘가에서 소리가 들린다…</div>`;
  $('#main').innerHTML = `<div class="screen">
    <div class="sub center">당신이 갇힐 방 · <span class="relTag">${esc(S.opts.rel || '')}</span></div>
    <div class="rollBan">「${esc(banner)}」</div>
    ${body}
    ${p.ready ? `<div class="center muted">${o.ready ? '' : '상대를 기다리는 중…'}</div>${o.ready ? '' : tipEl()}` : `<button class="btn pri" ${canReady ? '' : 'disabled'} data-k="${hk('main', () => { SND.unlock(); U.net.act(U.code, U.pid, { t: 'ready' }); })}">눈을 뜬다</button>`}
  </div>`;
  const si = $('#secretIn'); if (si) si.addEventListener('input', () => { U.draft.secret = si.value; });
}
async function saveSecret() {
  const v = ($('#secretIn').value || '').trim(); if (!v) return toast('무언가 적어 주세요.');
  await U.net.act(U.code, U.pid, { t: 'secret', text: v });
}
function spinNames() {
  const names = [U.S.p.p1.name, U.S.p.p2.name]; let i = 0, delay = 70;
  const step = () => { const el = $('#rName'); if (!el || U.pre.roulette !== 'spin') return; el.textContent = names[i++ % 2]; SND.play('ui'); delay *= 1.12; setTimeout(step, delay); };
  setTimeout(step, 50);
}
function preRoll() {
  if (U.mainKey === 'pre:roll') return; U.mainKey = 'pre:roll'; resetH('main');
  $('#main').innerHTML = `<div class="screen"><div class="sub center">0을 정하는 중</div><div class="deck shuf"><span class="c"></span><span class="c"></span><span class="c"></span></div><div class="rollBan spin" id="rb"></div><div class="die" id="rd">?</div><div class="small muted center">이번 판: ${E.ratingOf(U.S)}세 이용가</div></div>`;
  SND.play('roll');
  const pool = ROOM_KEYS.filter((k) => (ROOM_RATING[k] || 12) <= E.ratingOf(U.S)).map((k) => (ROOMS[k].b || '서로 다른 것을 읽는 방').replace('{n}', '?'));
  let t = 0, delay = 60;
  const step = () => {
    const el = $('#rb'); if (!el) return;
    if (t > 2200) { U.pre.stage = NROOMS.includes(U.S.room.type) ? 'n' : 'room'; sessionStorage.setItem(preKey(), U.pre.stage); U.mainKey = ''; render(); return; }
    el.textContent = '「' + pool[Math.floor(Math.random() * pool.length)] + '」'; $('#rd').textContent = 1 + Math.floor(Math.random() * 10);
    t += delay; delay *= 1.1; setTimeout(step, delay);
  };
  step();
}
function preN() {
  if (U.mainKey === 'pre:n') return; U.mainKey = 'pre:n'; resetH('main');
  const R = U.S.room;
  const label = { weight: '나갈 수 있는 무게', meat: '먹어야 할 고기 (1d8 kg)', kiss: '키스 횟수', wound: '남겨야 할 상처' }[R.type];
  $('#main').innerHTML = `<div class="screen"><div class="sub center">${label}</div><div class="die" id="rd">?</div><div class="center muted" id="rn"></div></div>`;
  SND.play('dice');
  let i = 0;
  const step = () => {
    const el = $('#rd'); if (!el) return;
    if (i++ > 16) {
      if (R.type === 'weight') el.textContent = R.n; else if (R.type === 'meat') el.textContent = R.n; else el.textContent = '?';
      if (R.type === 'weight') { el.style.width = 'auto'; el.style.padding = '0 16px'; el.textContent = R.n + 'kg'; $('#rn').textContent = '두 사람 몸무게를 더한 것의 4분의 3. 오차 ±5kg.'; }
      if (['kiss', 'wound'].includes(R.type)) $('#rn').textContent = '숫자는 방만 알고 있다.';
      setTimeout(() => { U.pre.stage = 'room'; sessionStorage.setItem(preKey(), 'room'); U.mainKey = ''; render(); }, 1700);
      return;
    }
    el.textContent = R.type === 'weight' ? 30 + Math.floor(Math.random() * 70) : 1 + Math.floor(Math.random() * (R.type === 'meat' ? 8 : 6));
    setTimeout(step, 60 + i * 9);
  };
  step();
}

// ── 플레이 ──
function renderPlay() {
  setChrome(true); U.mainKey = '';
  moodFx();
  renderHeader(); renderStatus(); renderPaneTabs(); renderView(); renderInv(); renderRpExtras();
  renderModal();
  if (U.sheet) U.sheet();
}
// 날이 지날수록 TV 노이즈가 짙어지고(DAY1 → DAY10), 하루의 끝 무렵엔 색이 가라앉는다
// 화면 효과: 켜기 / 줄이기 / 끄기 (동작 줄이기를 켠 기기는 기본이 '줄이기')
function fxNow() { try { const v = localStorage.getItem('dr.fx'); if (['on', 'low', 'off'].includes(v)) return v; } catch {} return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'low' : 'on'; }
function setFx(v) { try { localStorage.setItem('dr.fx', v); } catch {} document.body.dataset.fx = v; moodFx(); }
document.body.dataset.fx = fxNow();
function moodFx() {
  const S = U.S; if (!S) return;
  const fx = fxNow(), k = fx === 'off' ? 0 : fx === 'low' ? 0.5 : 1, B = document.body;
  const d = Math.min(10, S.day || 1);
  let g1 = Math.min(0.85, 0.18 + (d - 1) * 0.074), g2 = d >= 8 ? [0.25, 0.42, 0.6][d - 8] : 0;
  // 부서진 문 너머: 검은 것이 다가올수록 TV 노이즈가 끼어든다
  const pv = me(), inVoid = S.phase === 'play' && pv && E.active(pv) && pv.away === 'void';
  if (inVoid) { const v = pv.void || {}; let t = 0; if (v.rescue) { const ov = S.p[E.other(U.pid)]?.void; t = ov && v.s >= Math.max(1, ov.s - 3) ? 0.75 : 0.15; } else t = v.caught ? 1 : v.bk == null ? 0 : Math.max(0.15, Math.min(1, 1 - (v.s - v.bk) / 6)); g1 = g1 + (1 - g1) * t * 0.8; g2 = Math.max(g2, Math.min(0.85, t)); }
  B.classList.toggle('vnoise', !!inVoid && fx !== 'off');
  B.style.setProperty('--grain', (g1 * k).toFixed(3));
  B.style.setProperty('--grain2', (g2 * k).toFixed(3));
  const play = S.phase === 'play', gm = E.gameMinute(S, U.net.now());
  B.classList.toggle('eve', play && fx !== 'off' && gm >= DAY_MIN * 0.75);
  // 위험 연출: 체력이 바닥이면 화면 가장자리가 맥박처럼 어두워지고, 멘탈이 바닥이면 화면이 가끔 어긋나고, 죽으면 색이 빠진다
  const p = me(); B.dataset.rt = E.ratingOf(S);
  const hpR = p && p.alive ? p.hp / (p.hpMax || 1) : 1, mpR = p && p.alive ? p.mp / (p.mpMax || 1) : 1;
  B.classList.toggle('lowhp', play && fx !== 'off' && hpR <= 0.3);
  B.classList.toggle('lowhp2', play && fx !== 'off' && hpR <= 0.15);
  B.classList.toggle('dead', play && !!p && !p.alive);
  if (play && fx === 'on' && mpR <= 0.25 && !B.classList.contains('glitch') && Math.random() < 0.1 + (0.25 - mpR) * 0.4) { B.classList.add('glitch'); setTimeout(() => B.classList.remove('glitch'), 160 + Math.random() * 160); }
}
function renderPaneTabs() {
  resetH('pt');
  const n = me()?.inv.length || 0;
  $('#paneTabs').innerHTML = `<button class="${U.tab === 'room' ? 'on' : ''}" data-k="${hk('pt', () => setTab('room'))}">방</button><button class="${U.tab === 'inv' ? 'on' : ''}" data-k="${hk('pt', () => setTab('inv'))}">소지품 ${n}/${INV_MAX}</button>`;
}

function renderHeader() {
  const S = U.S; if (!S || S.phase !== 'play') return;
  resetH('hdr');
  const o = pt(); const off = U.online && U.online[E.other(U.pid)] === false;
  $('#hdr').innerHTML = `<div class="ban">「${esc(E.bannerFor(S, U.pid))}」</div>
    <div class="row"><span>DAY ${S.day}</span>${off ? `<span class="off">· 상대 연결 끊김</span>` : ''}<span class="sp"></span>
      <span class="timer" id="timer"></span>
      <button class="ico ${MUS.musicOn() ? 'on' : ''}" data-k="${hk('hdr', () => { MUS.setMusic(!MUS.musicOn()); if (MUS.musicOn()) startMusicIf(); renderHeader(); })}">음악</button>
      <button class="ico ${SND.soundOn() ? 'on' : ''}" data-k="${hk('hdr', () => { SND.setSound(!SND.soundOn()); SND.hum(SND.soundOn()); renderHeader(); })}">효과음</button>
      <button class="ico" data-k="${hk('hdr', openMenu)}">≡</button></div>`;
  updateTimer();
}
function updateTimer() {
  const S = U.S, el = $('#timer'); if (!el || !S || S.phase !== 'play') return;
  const sl = $('#sceneLeft'); if (sl && S.scene && S.scene.until) { const left = Math.max(0, Math.ceil((S.scene.until - U.net.now()) / 1000)); sl.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }
  const gm = E.gameMinute(S, U.net.now()); const len = S.opts.fast ? 60000 : 900000;
  const remMs = Math.max(0, (DAY_MIN - gm) / DAY_MIN * len);
  const m = Math.floor(remMs / 60000), s = Math.floor(remMs / 1000) % 60;
  el.innerHTML = `${E.frozen(S) ? '<svg class="tpause" viewBox="0 0 10 12" aria-label="멈춤"><rect x="1" y="1" width="2.4" height="10" rx="1.2"/><rect x="6.6" y="1" width="2.4" height="10" rx="1.2"/></svg>' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function statusTags(p) {
  const t = [];
  if (!p.alive) t.push('사망'); else if (p.out) t.push('나감');
  if (p.subdued && p.subdued.hold && U.S && E.heldBy(U.S, p)) t.push(p.subdued.by === U.pid ? '제압 중' : '제압당함');
  if (p.sleep) t.push('잠'); if (p.bound) t.push('묶임'); if (p.broken) t.push('붕괴'); if (p.bleed > 0) t.push('출혈'); if (p.inner) t.push('내출혈');
  return t.join(' · ');
}
// 프로필 사진: 있으면 사진, 없으면 이름 첫 글자
function avHtml(pid, name) {
  const src = U.av && U.av[pid];
  return src && /^data:image\/(jpeg|png|webp);base64,/.test(src) ? `<div class="av img"><img src="${src}" alt=""></div>` : `<div class="av">${esc((name || '?')[0])}</div>`;
}
// 고른 사진을 96×96 정사각형 JPEG로 줄인다 (약 3~6KB)
function shrinkPhoto(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const n = 96, c = document.createElement('canvas'); c.width = c.height = n;
      const sz = Math.min(img.width, img.height), sx = (img.width - sz) / 2, sy = (img.height - sz) / 2;
      c.getContext('2d').drawImage(img, sx, sy, sz, sz, 0, 0, n, n);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('이미지를 읽을 수 없습니다.')); };
    img.src = url;
  });
}
// 사진 자르기: 원 안에 들어올 부분을 끌어서 맞추고, 아래 막대로 확대
function cropPhoto(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('이미지를 읽을 수 없습니다.')); };
    img.onload = () => {
      const box = document.createElement('div'); box.id = 'cropBox';
      box.innerHTML = `<div class="in"><b>사진 자르기</b><canvas width="520" height="520"></canvas>
        <input type="range" min="1" max="4" step="0.01" value="1"><div class="small muted">끌어서 위치를 맞추고, 막대로 확대합니다.</div>
        <div class="row"><button class="btn ghost" data-x="no">취소</button><button class="btn pri" data-x="ok">자르기</button></div></div>`;
      document.body.appendChild(box);
      const cv = box.querySelector('canvas'), cx = cv.getContext('2d'), rg = box.querySelector('input'), V = 520;
      const base = V / Math.min(img.width, img.height); let z = 1, ox = 0, oy = 0; // ox,oy: 화면 중심에서 이미지 중심까지(캔버스 px)
      const clamp = () => { const w = img.width * base * z, h = img.height * base * z; ox = Math.max(-(w - V) / 2, Math.min((w - V) / 2, ox)); oy = Math.max(-(h - V) / 2, Math.min((h - V) / 2, oy)); };
      const draw = () => { clamp(); const w = img.width * base * z, h = img.height * base * z; cx.clearRect(0, 0, V, V); cx.drawImage(img, V / 2 - w / 2 + ox, V / 2 - h / 2 + oy, w, h); };
      let drag = null;
      cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, ox, oy }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', (e) => { if (!drag) return; const k = V / cv.clientWidth; ox = drag.ox + (e.clientX - drag.x) * k; oy = drag.oy + (e.clientY - drag.y) * k; draw(); });
      cv.addEventListener('pointerup', () => { drag = null; });
      rg.addEventListener('input', () => { z = +rg.value; draw(); });
      const done = (v) => { box.remove(); URL.revokeObjectURL(url); res(v); };
      box.querySelector('[data-x=no]').onclick = () => done(null);
      box.querySelector('[data-x=ok]').onclick = () => {
        const n = 96, o = document.createElement('canvas'); o.width = o.height = n;
        o.getContext('2d').drawImage(cv, 0, 0, V, V, 0, 0, n, n);
        done(o.toDataURL('image/jpeg', 0.82));
      };
      draw();
    };
    img.src = url;
  });
}
function renderStatus() {
  resetH('st');
  const p = me(), o = pt(), S = U.S;
  const bars = (x) => `<div class="bar"><i style="width:${Math.max(0, x.hp / x.hpMax * 100)}%"></i></div><div class="bar mp"><i style="width:${Math.max(0, x.mp / x.mpMax * 100)}%"></i></div>`;
  const nums = (x) => `<div class="bnum">체${x.hp} · 멘${x.mp}</div>`;
  const inPit = E.active(p) && p.away === 'pit';
  $('#status').innerHTML = `
    <div class="chip" data-k="${hk('st', openSelf)}">${avHtml(U.pid, nm(U.pid))}<div class="info"><div class="nm">${esc(nm(U.pid))} <span class="tags">${statusTags(p)}</span></div>${bars(p)}${nums(p)}</div></div>
    ${inPit ? '<div class="chip o blk" aria-hidden="true"></div>' : `<div class="chip o" data-k="${hk('st', openPartner)}">${avHtml(E.other(U.pid), nm(E.other(U.pid)))}<div class="info"><div class="nm">${esc(nm(E.other(U.pid)))} <span class="tags">${E.active(o) && o.away === 'pit' ? '' : statusTags(o)}</span></div>
      ${E.active(o) && o.away === 'pit' ? '<div class="desc">보이지 않는다.</div>' : S.opts.showStats ? bars(o) + nums(o) : `<div class="desc">${esc(E.describePartner(S, U.pid).replace(/위치: .*/, ''))}</div>`}</div></div>`}`;
}
function setTab(id) {
  if (id === 'room' && U.tab === 'room') U.stack = [{ v: 'map' }];
  U.tab = id;
  renderPlay();
}

// 방 뷰
function notices() {
  const p = me(), S = U.S, out = [];
  if (!p.alive) out.push(`<div class="notice warn">죽었습니다. 대화는 1분에 한 번, 30자까지 남길 수 있습니다. 말은 끊겨서 띄엄띄엄 들립니다.</div>`);
  else if (p.out) out.push(`<div class="notice">방을 나왔습니다. ${p.out.via === 'window' ? '하얀 공간을 걷고 있습니다.' : ''} 남은 사람을 지켜볼 수 있습니다.</div>`);
  else if (S.w.f.refused && S.w.f.refused.by === E.other(U.pid) && S.w.f.refused.day === S.day && E.active(pt()) && !pt().sleep && !S.scene && !E.heldBy(S, p)) {
    const fa = { label: '억지로 한다', a: { t: 'phys', kind: 'force' }, warn: true };
    out.push(`<div class="notice">${esc(E.josa(nm(E.other(U.pid)), '이'))} 거절했다. <button class="mini warn" data-k="${hk('rv', () => doAct(fa))}">억지로 한다</button></div>`);
  }
  else if (E.heldBy(S, p)) out.push(`<div class="notice warn">붙잡혀 있다. ${esc(E.josa(nm(p.subdued.by), '이'))} 놓아줄 때까지 움직일 수 없다. 대화는 할 수 있다. ${p.subdued.tried ? '<span class="muted">(뿌리치기 실패)</span>' : `<button class="mini warn" data-k="${hk('rv', () => doAct({ label: '뿌리친다', a: { t: 'shakeOff' }, warn: true }))}">뿌리친다</button>`}</div>`);
  else {
    if (E.canQuit(S, U.pid)) { const qa = { label: '모든 것을 그만둔다', a: { t: 'quitAll' }, warn: true, yes: '좋은 생각이다.', no: '재고한다.' }; out.push(`<div class="notice"><button class="mini warn" data-k="${hk('rv', () => doAct(qa))}">모든 것을 그만둔다</button></div>`); }
    if (p.broken) out.push(`<div class="notice warn">정신이 무너졌습니다. 더 이상 행동을 고를 수 없습니다. 대화만 할 수 있습니다.</div>`);
    if (p.sleep) {
      if (p.sedated || p.calmed) { const M = (U.S.day - 1) * DAY_MIN + E.gameMinute(U.S, U.net.now()); const left = p.wakeAt ? Math.max(0, Math.ceil(p.wakeAt - M)) : null; out.push(`<div class="notice">약 기운에 깊이 잠들어 있다.${left != null ? ` 약 ${left}분 뒤 깹니다.` : ''} 말을 할 수 없습니다.</div>`); }
      else out.push(`<div class="notice">잠들어 있다. 말을 할 수 없습니다. <button class="mini" data-k="${hk('rv', () => U.net.act(U.code, U.pid, { t: 'wakeSelf' }).then(errT))}">일어나기</button></div>`);
    }
    if (p.bound) out.push(`<div class="notice warn">묶여 있다. <button class="mini btn" style="margin-top:8px" data-k="${hk('rv', () => U.net.act(U.code, U.pid, { t: 'struggle' }).then(errT))}">풀어 보려 한다 (체력 판정)</button></div>`);
    if (S.req && S.req.from === U.pid) out.push(`<div class="notice">${esc(nm(S.req.to))}의 반응을 기다리는 중… <span id="reqLeft"></span></div>`);
  }
  return out.join('');
}
function renderScene() {
  const S = U.S, sc = S.scene;
  const left = Math.max(0, Math.ceil((sc.until - U.net.now()) / 1000));
  const mm = Math.floor(left / 60), ss = left % 60;
  return `<div class="scene ${sc.dark ? 'dark' : 'tense'}">
    <div class="sl">${esc(sc.label || '')}</div>
    ${sc.endless ? '' : `<div class="st" id="sceneLeft">${mm}:${String(ss).padStart(2, '0')}</div>`}
    <div class="sh">${sc.dark ? '화면이 어둡습니다. 아래에서 대화할 수 있습니다.' : '곧 터집니다.'}</div>
    <button class="btn ghost" data-k="${hk('rv', () => U.net.act(U.code, U.pid, { t: 'sceneEnd' }).then(errT))}">${sc.endless ? '결과 보기' : '바로 결과 보기'}</button>
  </div>`;
}
// 창문 너머: 아이소 하얀 복도. 누른 곳으로 걸어간다(무언가 생기면 멈춘다)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function walkSteps(t, k) {
  if (U.walking) return; U.walking = 1;
  try {
    for (let i = 0; i < k; i++) {
      const r = await U.net.act(U.code, U.pid, { t }); errT(r);
      if (r && r.err) break;
      const p = me(); if (!p || p.away !== 'window') break;
      if (U.S.w.pits && U.S.w.pits[p.walk || 0]) break;
      if (i < k - 1) await sleep(420);
    }
  } finally { U.walking = 0; }
}
function renderWalk(p) {
  const n = p.walk || 0, W = COR.W;
  const side = U.S.w.pits && U.S.w.pits[n];
  const meX = 16 + n * 7.4;
  const fade = n <= 1 ? 0 : n >= 7 ? 1 : (n - 1) / 6;
  const keys = {
    floor: hk('rv', (el, e) => {
      const svg = el.closest('svg'); if (!svg || !e) return;
      const d = corrDelta(svg, e);
      if (d.fwd > 5) walkSteps('walkOn', 1); // 한 번 누르면 한 걸음
      else if (d.fwd < -5) walkSteps('walkBack', 1);
    }),
    door: hk('rv', () => walkSteps('walkBack', 1)),
    pit: hk('rv', () => doAct({ label: '구멍 안으로 들어간다', a: { t: 'pitIn' }, warn: true })),
  };
  const svg = corridorSvg({ kind: 'win', th: U.S.room?.th, me: [meX, W / 2], fade, fogFrom: Math.max(40, 110 - n * 10), fogOp: 0.7 + Math.min(0.2, n * 0.03), pit: side ? { x: meX + 22, y: side === 'l' ? W * 0.28 : W * 0.72 } : null, av: { src: U.av?.[U.pid], ch: nm(U.pid)[0] }, keys });
  return `<div class="corrBox">${svg}</div>`; // 걷는 동안은 글 없이 그림만
}
// 구멍 바닥: 까만 화면, 위쪽에 하얀 구멍, 어두운 유리 판
function renderPit(p) {
  const look = hk('rv', () => U.net.act(U.code, U.pid, { t: 'pitLook' }).then(errT));
  return `<div class="corrBox pitb"><svg class="corr" viewBox="0 0 362 300" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="hl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#e8e8e8"/><stop offset="1" stop-color="#e8e8e8" stop-opacity="0"/></radialGradient></defs><rect x="-200" y="-200" width="800" height="700" fill="#070707"/><ellipse cx="181" cy="70" rx="44" ry="17" fill="url(#hl)"/><ellipse cx="181" cy="70" rx="80" ry="34" fill="none" stroke="rgb(255 255 255/.05)" stroke-width="10"/></svg>
    <div class="ccap dk">구멍 바닥이다. 위로 하얀 구멍이 작게 보인다.${p.bleed ? ' 피가 멈추지 않는다.' : ''}<div class="ag c1"><button class="ga" data-k="${look}"><span class="lbl">위를 올려다본다</span></button></div></div></div>`;
}
function partnerEcho() {
  // 방에 남은 사람의 말이 띄엄띄엄 들린다
  const q = E.other(U.pid);
  const lines = U.logs.filter((l) => l.t === 'chat' && l.from === q).slice(-4);
  if (!lines.length) return '';
  const l = lines[Math.floor(Math.random() * lines.length)].text;
  const words = l.split(/\s+/); const keep = words.map((w) => (Math.random() < 0.45 ? w : '…'));
  return `<div class="echo">${esc(keep.join(' '))}</div>`;
}
// ── 부서진 문 너머 ──
// 얼룩: 피 = 종이가 가장자리부터 피에 젖어 들듯(번진 경계가 더 진함), 먹 = 군데군데 진하고 군데군데 비침
const SW = 240, SH = 352;
let FIELDS = null;
function fbm(seed) {
  const rnd = (i) => { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, h = (a, b) => rnd(a * 57 + b * 131), u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
  const f = new Float32Array(SW * SH); let mn = 9, mx = -9;
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { let a = 0, amp = 1, fr = 1 / 57, t = 0; for (let o = 0; o < 5; o++) { a += vn(x * fr + o * 17, y * fr + o * 29) * amp; t += amp; amp *= 0.5; fr *= 2; } a /= t; f[y * SW + x] = a; mn = Math.min(mn, a); mx = Math.max(mx, a); }
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - mn) / (mx - mn);
  return f;
}
function paintStain(cv, kind, cov) {
  if (!cv) return;
  if (!FIELDS) { const fib = new Float32Array(SW * SH); for (let i = 0; i < fib.length; i++) fib[i] = Math.random(); FIELDS = { blood: fbm(3), ink: fbm(11), fib }; }
  const ctr = kind === 'center', bl = kind === 'blood' || ctr, F = FIELDS[ctr ? 'blood' : kind], FB = FIELDS.fib, x = cv.getContext('2d'), im = x.createImageData(SW, SH), d = im.data;
  const T = bl ? 1.15 - cov * 0.8 : 1 - cov * 0.9;
  for (let y = 0; y < SH; y++) for (let xx = 0; xx < SW; xx++) {
    const i = y * SW + xx; let v = F[i];
    if (bl) { const dx = (xx / SW - 0.5) * 2, dy = (y / SH - 0.45) * 2, e = Math.min(1, Math.sqrt(dx * dx * 0.9 + dy * dy * 0.8)); v = v * 0.55 + (ctr ? 1 - e : e) * 0.6 + (FB[i] - 0.5) * 0.012; }
    else v += (FB[i] - 0.5) * 0.03;
    const k = v - T; let A = 0, r = 0, g = 0, b = 0;
    if (k > 0) { if (ctr) { const rim = k < 0.02; A = rim ? 0.88 : Math.min(0.82, 0.42 + k * 2); r = rim ? 34 : 74 - Math.min(24, k * 60); g = rim ? 12 : 24 - Math.min(8, k * 20); b = rim ? 12 : 24 - Math.min(8, k * 20); } else if (bl) { const rim = k < 0.018; A = rim ? 0.9 : Math.min(0.88, 0.42 + k * 2.4); r = rim ? 40 : 84 - Math.min(26, k * 60); g = rim ? 12 : 26 - Math.min(8, k * 20); b = rim ? 12 : 26 - Math.min(8, k * 20); } else A = k < 0.04 ? 0.35 : k < 0.1 ? 0.6 : 0.92; }
    d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = A * 255;
  }
  x.putImageData(im, 0, 0);
}
// 방 밖 화면은 방 칸 안에 꼭 맞게 (설명 판이 스크롤 아래로 숨지 않게)
function fitCorr() {
  const box = document.querySelector('#roomView .corrBox'), pane = $('#roomPane'); if (!box || !pane) return;
  const top = box.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop;
  const pb = parseFloat(getComputedStyle(pane).paddingBottom) || 0;
  box.style.height = Math.max(260, pane.clientHeight - top - pb) + 'px';
}
function paintVoid() {
  const box = document.querySelector('#roomView .corrBox[data-blood]'); if (!box) { SND.crackle(0); return; }
  const fx = fxNow(), b = +box.dataset.blood, k = +box.dataset.ink;
  paintStain(box.querySelector('canvas.st-blood'), 'blood', fx === 'off' ? 0 : b);
  paintStain(box.querySelector('canvas.st-ink'), 'ink', k);
  paintStain(box.querySelector('canvas.st-red'), 'center', fx === 'off' ? 0 : +box.dataset.red);
  SND.crackle(fx === 'off' ? 0 : +box.dataset.crk);
}
const VX = (s) => 22 + s * 6; // 걸음 → 복도 좌표
function blackBehind(bx) { // 문 쪽부터 바닥과 벽을 먹어 들어오는 검은 면
  if (bx <= 0) return '';
  const { W, H } = COR, S2 = (x, y, z = 0) => cP(x, y, z).map((v) => v.toFixed(1)).join(','), e = Math.max(0, bx - 10);
  const P = (a) => `<polygon points="${a.join(' ')}" fill="#000"/>`, PG = (a) => `<polygon points="${a.join(' ')}" fill="url(#vbk)"/>`;
  const [gx1, gy1] = cP(e, W / 2), [gx2, gy2] = cP(bx, W / 2);
  return `<defs><linearGradient id="vbk" gradientUnits="userSpaceOnUse" x1="${gx1}" y1="${gy1}" x2="${gx2}" y2="${gy2}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs><g filter="url(#vInk)" pointer-events="none">${P([S2(-5, -5), S2(e, -5), S2(e, W + 5), S2(-5, W + 5)])}${P([S2(-5, 0), S2(e, 0), S2(e, 0, H + 5), S2(-5, 0, H + 5)])}${P([S2(0, -5), S2(0, W + 5), S2(0, W + 5, H + 5), S2(0, -5, H + 5)])}${PG([S2(e, -5), S2(bx, -5), S2(bx, W + 5), S2(e, W + 5)])}${PG([S2(e, 0), S2(bx, 0), S2(bx, 0, H + 5), S2(e, 0, H + 5)])}</g>`;
}
function blackAhead(fx) { // 상대가 있는 앞쪽이 검다 (구하러 간 사람에게)
  const { W, H } = COR, S2 = (x, y, z = 0) => cP(x, y, z).map((v) => v.toFixed(1)).join(',');
  return `<g filter="url(#vInk)" pointer-events="none"><polygon points="${[S2(fx, -5), S2(260, -5), S2(260, W + 5), S2(fx, W + 5)].join(' ')}" fill="#000"/><polygon points="${[S2(fx, 0), S2(260, 0), S2(260, 0, H + 5), S2(fx, 0, H + 5)].join(' ')}" fill="#000"/></g>`;
}
function fallenSvg(s, ch) { const [x, y] = cP(VX(s) + 2, 23); return `<g pointer-events="none"><ellipse cx="${x}" cy="${y + 1}" rx="15" ry="5" fill="rgb(0 0 0/.2)"/><ellipse cx="${x}" cy="${y - 3}" rx="11" ry="6.5" fill="#6c737a" stroke="#fff" stroke-width="1.4" transform="rotate(-18 ${x} ${y - 3})"/><text x="${x}" y="${y}" font-size="8" fill="#fff" text-anchor="middle" font-family="JoseonBoldGothic,sans-serif">${esc(ch)}</text></g>`; }
const VOID_DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="vInk" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="5"/><feDisplacementMap in="SourceGraphic" scale="38"/></filter><filter id="vR"><feColorMatrix values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter><filter id="vC"><feColorMatrix values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"/></filter></svg>';
function voidBox(svg, lv, extra = '') { // lv: 0 평소, 2 피, 3 아찔, 4 더 아찔, 5 굳음
  const ghost = lv >= 3 ? svg.replace('<svg class="corr"', '<svg class="corr vg r"') + svg.replace('<svg class="corr"', '<svg class="corr vg c"') : '';
  return `${VOID_DEFS}<div class="vworld">${svg}${ghost}</div>`;
}
function voidActs(acts) { return acts.length ? `<div class="vbtn">${actGrid(acts)}</div>` : ''; }
function renderVoid(p) {
  const S = U.S, v = p.void || { s: 0 }, q = E.other(U.pid), o = S.p[q], W = COR.W;
  const ov = o && E.active(o) && o.away === 'void' ? o.void : null;
  const tap = (fn) => hk('rv', (el, e) => { const svg = el.closest('svg'); if (!svg || !e) return; const d = corrDelta(svg, e); if (Math.abs(d.fwd) > 4) fn(d.fwd > 0 ? 'fwd' : 'back'); });
  const go = (dir) => { if (U.walking) return; U.walking = 1; U.net.act(U.code, U.pid, { t: 'voidMove', dir }).then(errT).finally(() => { U.walking = 0; }); };
  const stuck = () => { const s = $('#vStuck'); if (s) { s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); } };
  let lv = 0, blood = 0, ink = 0, red = 0, wq = 0, crk = 0, svg = '', cap = '', acts = [], extra = '';
  const keys = { floor: '', pit: '', door: hk('rv', () => go('back')) };
  if (!v.rescue) {
    // 삼켜지는 사람
    const d = v.bk == null ? 99 : v.s - v.bk;
    if (v.caught) {
      lv = 5; ink = v.faint ? 0.85 : 0.62; crk = 1; // 굳은 뒤로는 붉은색 없이 검어진 화면만
      const dd = ov && ov.rescue ? v.s - ov.s : 99; // 구하러 온 사람과의 거리
      if (v.mad && !v.faint) { ink = 0.7; wq = 1; } else if (!v.faint && dd <= 4) wq = (5 - dd) / 6;
    }
    else if (d <= 1) { lv = 4; blood = 0.72; crk = 0.8; } else if (d <= 3) { lv = 3; blood = 0.55; crk = 0.6; } else if (d <= 4) { lv = 2; blood = 0.35; crk = 0.4; } else if (v.bk != null) crk = 0.2;
    keys.floor = v.caught ? '' : tap(go);
    svg = corridorSvg({ kind: 'door', th: S.room?.th, me: [Math.min(VX(v.s), 140), W / 2], fade: 0, fogFrom: 110, fogOp: 0.95, pit: null, av: { src: U.av?.[U.pid], ch: nm(U.pid)[0] }, keys });
    if (v.bk != null && !v.caught) svg = svg.replace('</svg>', blackBehind(VX(v.bk)) + '</svg>');
    if (v.caught && v.mad && !v.faint) { // 날뛴다: 붉은 것이 팍 번지고, 기름막 같은 빛이 일렁이며 화면이 녹아내린다
      lv = 6;
      acts = [{ label: '공격한다', a: { t: 'voidAtk' } }, { label: '도망간다', a: { t: 'voidFlee' } }];
    } else cap = v.faint ? '아무것도 느껴지지 않는다.' : '';
  } else {
    // 구하러 간 사람
    const zone = ov ? Math.max(1, ov.s - 3) : 99, inB = v.s >= zone;
    if (inB) { blood = 0.45; ink = 0.55; lv = 2; crk = 0.6; } else if (ov) crk = 0.2;
    keys.floor = tap(go);
    svg = corridorSvg({ kind: 'door', th: S.room?.th, me: [VX(v.s), W / 2], fade: 0, fogFrom: 110, fogOp: 0.95, pit: null, av: { src: U.av?.[U.pid], ch: nm(U.pid)[0] }, keys });
    if (ov && !inB) svg = svg.replace('</svg>', blackAhead(VX(zone)) + '</svg>');
    if (ov && !p.carrying) svg = svg.replace('</svg>', fallenSvg(ov.s, nm(q)[0]) + '</svg>');
    const at = ov && v.s >= ov.s;
    if (at && !ov.faint) acts = [{ label: `${E.josa(nm(q), '을')} 제압한다`, a: { t: 'voidAtk' } }];
    if (at && ov.faint && !p.carrying) acts = [{ label: `${E.josa(nm(q), '을')} 업는다`, a: { t: 'voidCarry' } }];
    const hit = ov && ov.atkAt && U.net.now() - ov.atkAt < 6000;
    cap = at && ov.faint && !p.carrying ? `${E.josa(nm(q), '이')} 쓰러져 있다.` : hit ? `${E.josa(nm(q), '이')} 공격한다.` : '';
    if (hit && ov && !ov.faint) setTimeout(() => { if (U.S?.phase === 'play') renderView(); }, 6100 - (U.net.now() - ov.atkAt));
  }
  const panel = cap || acts.length ? `<div class="ccap dk${cap ? '' : ' only'}">${cap ? esc(cap) : ''}${voidActs(acts)}</div>` : '';
  return `<div class="corrBox dark vlv${lv}${wq ? ' vq' : ''}" style="--wq:${wq.toFixed(2)}" data-blood="${blood}" data-ink="${ink}" data-red="${red}" data-crk="${crk}"><div class="vshk"><div class="vwob">${voidBox(svg, lv)}<canvas class="st-blood" width="${SW}" height="${SH}"></canvas><canvas class="st-ink" width="${SW}" height="${SH}"></canvas><canvas class="st-red" width="${SW}" height="${SH}"></canvas></div>${extra}<i class="tvband"></i></div>${panel}</div>`;
}
function renderView() {
  resetH('rv');
  const S = U.S, p = me();
  document.body.dataset.walk = E.active(p) && p.away === 'window' ? String(p.walk || 0) : '';
  MUS.setDegrade(E.active(p) && p.away === 'window' ? (p.walk || 0) / 10 : E.active(p) && p.away === 'void' ? (p.void?.dark || 0) * 0.6 : 0);
  document.body.classList.toggle('in-scene', !!S.scene); document.body.classList.toggle('in-dark', !!(S.scene && S.scene.dark));
  if (S.scene) { $('#roomView').innerHTML = renderScene(); return; }
  if (E.active(p) && p.away === 'window') { $('#roomView').innerHTML = notices() + renderWalk(p); fitCorr(); return; }
  if (E.active(p) && p.away === 'void') { $('#roomView').innerHTML = notices() + renderVoid(p); fitCorr(); paintVoid(); return; }
  SND.crackle(0);
  if (E.active(p) && p.away === 'pit' && !(U.tab === 'inv' && narrow())) { $('#roomView').innerHTML = notices() + renderPit(p); fitCorr(); return; }
  if (U.tab === 'inv' && narrow()) { $('#roomView').innerHTML = notices() + invHtml('rv'); return; }
  let html = notices() + renderMap();
  $('#roomView').innerHTML = html;
  const gp = $('#roomView .gpanel'); if (gp && U.panelKey !== JSON.stringify(U.stack)) { U.panelKey = JSON.stringify(U.stack); requestAnimationFrame(() => gp.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); } if (!gp) U.panelKey = '';
  const rl = $('#reqLeft'); if (rl) updateReqLeft();
}
function crumbPath() { return ['방', ...U.stack.slice(1).map((s) => s.v === 'zone' ? E.ZONES[s.z].n : s.n)].join(' › '); }
function actButtons(acts, ns = 'rv') {
  if (!acts.length) return '';
  return `<div class="stack">${acts.map((a) => `<button class="btn act ${a.warn ? 'warn' : ''}" ${a.disabled ? 'disabled' : ''} data-k="${hk(ns, () => doAct(a))}"><span class="lbl">${esc(a.label)}${a.note || a.disabled ? `<small>${esc(a.disabled || a.note)}</small>` : ''}</span>${a.cost ? `<span class="cost">${a.cost < 1 ? '' : a.cost + '분'}</span>` : ''}</button>`).join('')}</div>`;
}
// 방 안: 아이소메트릭 평면도 + 그 위에 뜨는 유리 판(방 → 물건 → 행동)
function renderMap() {
  const S = U.S, p = me(), q = E.other(U.pid), o = pt();
  const here = E.active(p) ? p.zone : null;
  const bo = document.body.classList.contains('blackout');
  const mk = [];
  if (E.active(p) && p.zone) mk.push({ z: p.zone, kind: 'me', ch: nm(U.pid)[0], src: U.av?.[U.pid] });
  if (o && E.active(o) && o.zone && !bo) mk.push({ z: o.zone, kind: 'you', ch: nm(q)[0], src: U.av?.[q] });
  if (!bo) for (const x of E.PIDS) { const pp = S.p[x]; if (pp && !pp.alive && pp.death?.zone) mk.push({ z: pp.death.zone, kind: 'dead', ch: '✕' }); }
  const zoneKey = (z) => hk('rv', () => goZone(z));
  const doorSub = S.w.open ? '열림' : S.room.type === 'weight' ? '체중계' : '';
  const svg = isoPlan({ th: S.room?.th || 'mono', here, open: !!S.w.open, zoneKey, winKey: hk('rv', goWindow), markers: mk, doorSub, traces: bo ? [] : S.w.tr, rating: E.ratingOf(S) });
  // 정전: 내 자리만 희미하게
  let bx = 50, by = 50;
  if (here && ISO_SPOT[here]) { const [x, y] = isoP(...ISO_SPOT[here]); bx = ((x + 82) / 172 * 100).toFixed(1); by = ((y - 6 + 16) / 112 * 100).toFixed(1); }
  const armed = o && E.active(o) && E.active(p) && o.zone === p.zone && o.inv.some((i) => ['blade', 'blunt', 'gun', 'bomb'].includes((K[S.it[i]?.k] || {}).t));
  return `<div class="mapbox" style="--bx:${bx}%;--by:${by}%">${armed ? svg.replace('class="mk you"', 'class="mk you armed"') : svg}</div>${renderPanel()}`;
}
// 유리 판: 버튼은 따로 떼지 않고 같은 판 안에서 짧은 눌린 세로 홈으로만 나눈다
function actGrid(acts, ns = 'rv') {
  if (!acts.length) return '';
  const L = Math.max(...acts.map((a) => (a.label || '').length + (a.note || a.disabled ? 4 : 0)));
  const cols = Math.min(acts.length, L <= 6 ? 3 : L <= 11 ? 2 : 1);
  return `<div class="ag c${cols}">${acts.map((a) => `<button class="ga ${a.warn ? 'warn' : ''} ${a.pri ? 'pri' : ''}" ${a.disabled ? 'disabled' : ''} data-k="${hk(ns, () => doAct(a))}"><span class="lbl">${esc(a.label)}</span>${a.note || a.disabled ? `<small>${esc(a.disabled || a.note)}</small>` : ''}${a.cost >= 1 ? `<em>${a.cost}분</em>` : ''}</button>`).join('')}</div>`;
}
function renderPanel() {
  const S = U.S, top = U.stack[U.stack.length - 1];
  if (!top || top.v === 'map') return '';
  const back = `<button class="gback" data-k="${hk('rv', () => { U.stack.pop(); renderView(); })}" aria-label="뒤로">←</button>`;
  const close = `<button class="gx" data-k="${hk('rv', () => { U.stack = [{ v: 'map' }]; renderView(); })}" aria-label="닫기">✕</button>`;
  if (top.v === 'zone') {
    const objs = E.zoneObjects(S, U.pid, top.z);
    const acts = objs.map((x) => ({ label: x.n, a: { t: '__open' }, _o: x }));
    let extra = [];
    if (top.z === 'bath') extra = E.objectView(S, U.pid, 'bath', 'bathroom').acts;
    if (top.z === 'door') extra = E.objectView(S, U.pid, 'door', 'doorobj').acts.filter((a) => a.a.t === 'exitDoor');
    const objGrid = `<div class="ag c${Math.min(3, objs.length || 1)}">${objs.map((x) => `<button class="ga" data-k="${hk('rv', () => { U.stack.push({ v: 'obj', z: top.z, o: x.o, n: x.n }); renderView(); })}"><span class="lbl">${esc(x.n)}</span></button>`).join('')}</div>`;
    return `<div class="gpanel"><div class="gh"><b>${E.ZONES[top.z].n}</b>${close}</div>${objs.length ? objGrid : ''}${extra.length ? actGrid(extra) : ''}</div>`;
  }
  const v = E.objectView(S, U.pid, top.z, top.o);
  const items = v.items.length ? `<div class="gitems">${v.items.map((it) => `<div class="gi"><i class="cdot c-${hCat((K[S.it[it.iid]?.k] || {}).t)}"></i><span class="nm">${esc(hallu() ? hName(it.iid) : it.name)}</span>${it.act ? `<button class="gmini" ${it.act.disabled ? 'disabled' : ''} data-k="${hk('rv', () => doAct(it.act))}">${esc(it.act.label)}</button>` : ''}</div>`).join('')}</div>` : '';
  return `<div class="gpanel"><div class="gh">${back}<b>${E.ZONES[top.z].n} · ${esc(v.title)}</b>${close}</div>${v.desc ? `<div class="gd">${esc(v.desc)}</div>` : ''}${items}${actGrid(v.acts)}</div>`;
}
function goWindow() {
  const p = me();
  if (E.canAct(U.S, U.pid) && p.zone !== 'liv') U.net.act(U.code, U.pid, { t: 'move', z: 'liv' }).then(errT);
  U.stack = [{ v: 'map' }, { v: 'zone', z: 'liv' }, { v: 'obj', z: 'liv', o: 'window', n: '창문' }];
  renderView();
}
function goZone(z) {
  const p = me();
  if (E.canAct(U.S, U.pid) && p.zone !== z) U.net.act(U.code, U.pid, { t: 'move', z }).then(errT);
  const top = U.stack[U.stack.length - 1];
  U.stack = top && top.v === 'zone' && top.z === z && p.zone === z ? [{ v: 'map' }] : [{ v: 'map' }, { v: 'zone', z }];
  renderView();
}
const hallu = () => { const p = me(); return p && p.alive && p.mpMax && p.mp / p.mpMax < 0.25; };
const HCATS = ['food', 'med', 'weapon', 'tool', 'odd'];
function hName(iid) {
  const S = U.S; const real = E.itemName(S, iid, U.pid);
  if (!hallu()) return real;
  const pool = Object.keys(S.it).filter((x) => x !== iid);
  return Math.random() < 0.6 && pool.length ? E.itemName(S, pool[Math.floor(Math.random() * pool.length)], U.pid) : real;
}
const hCat = (t) => (hallu() ? HCATS[Math.floor(Math.random() * HCATS.length)] : catOf(t));
const CAT_ICON = {
  food: '<path d="M5 11a7 5 0 0 1 14 0v7H5z"/><path d="M9 11v3M12 10v4M15 11v3"/>',
  med: '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-30 12 12)"/><path d="M10 11h.01M14 13h.01M12 12h.01"/>',
  weapon: '<path d="M4 20l9-9M13 11l6-6c1 3-1 6-4 8z"/>',
  tool: '<circle cx="7" cy="12" r="3.5"/><path d="M10.5 12H20M17 12v3M20 12v2"/>',
  odd: '<circle cx="12" cy="12" r="7"/><path d="M10 10a2 2 0 1 1 3 1.7c-.7.4-1 .8-1 1.6M12 16h.01"/>',
};
function invHtml(ns) {
  const S = U.S, p = me();
  const slots = [];
  for (let i = 0; i < INV_MAX; i++) {
    const iid = p.inv[i];
    if (!iid) { slots.push('<div class="slot empty"></div>'); continue; }
    const c = hCat((K[S.it[iid]?.k] || {}).t);
    slots.push(`<button class="slot c-${c}" data-k="${hk(ns, () => openItem(iid))}"><svg viewBox="0 0 24 24">${CAT_ICON[c] || CAT_ICON.odd}</svg><span class="sn">${esc(hName(iid))}</span><small>${esc(CAT_NAME[c] || '')}</small></button>`);
  }
  return `<div class="invTitle">소지품 <small>${p.inv.length}/${INV_MAX} · ${p.kg}kg</small></div><div class="inv">${slots.join('')}</div>`;
}
function renderInv() { resetH('iv'); $('#invView').innerHTML = invHtml('iv'); }
const narrow = () => window.innerWidth < 900;

// ── 시트 ──
function openSheet(fn) { U.sheet = () => { resetH('sh'); fn(); }; U.sheet(); $('#sheet').classList.add('on'); }
function closeSheet() { U.sheet = null; $('#sheet').classList.remove('on'); }
function sheetHtml(title, inner) {
  $('#sheet').innerHTML = `<div class="bd" data-k="${hk('sh', closeSheet)}"></div><div class="pane"><div class="grab"></div>
    <div class="sheetHead"><div class="t">${esc(title)}</div><button class="back" data-k="${hk('sh', closeSheet)}">닫기</button></div>${inner}</div>`;
}
function openItem(iid) {
  const S = U.S; const it = S.it[iid];
  if (S.scene) return toast('지금은 할 수 없습니다.');
  if (it && K[it.k]?.t === 'gun' && !me().seen[iid]) U.net.act(U.code, U.pid, { t: 'inspect', iid });
  openSheet(() => {
    const S2 = U.S; if (!S2.it[iid] || !me().inv.includes(iid)) return closeSheet();
    const v = E.itemView(S2, U.pid, iid);
    const can = E.canAct(S2, U.pid);
    sheetHtml(v.title, `${v.desc ? `<div class="vdesc">${esc(v.desc)}</div>` : ''}${can ? actButtonsSheet(v.acts) : '<div class="muted small">지금은 아무것도 할 수 없습니다.</div>'}`);
  });
}
function actButtonsSheet(acts) {
  resetH('sa');
  return `<div class="stack">${acts.map((a) => `<button class="btn act ${a.warn ? 'warn' : ''}" ${a.disabled ? 'disabled' : ''} data-k="${hk('sh', () => doAct(a))}"><span class="lbl">${esc(a.label)}${a.note || a.disabled ? `<small>${esc(a.disabled || a.note)}</small>` : ''}</span>${a.cost >= 1 ? `<span class="cost">${a.cost}분</span>` : ''}</button>`).join('')}</div>`;
}
function openPartner() {
  if (U.S.scene) return toast('지금은 할 수 없습니다.');
  openSheet(() => {
    const S = U.S; const v = E.partnerView(S, U.pid); const o = pt();
    const can = E.canAct(S, U.pid);
    let inner = `<div class="vdesc">${esc(v.desc)}</div>`;
    if (S.opts.showStats && o?.alive) inner += `<div class="small muted" style="margin:-6px 0 10px">체력 ${o.hp}/${o.hpMax} · 멘탈 ${o.mp}/${o.mpMax}${o.bleed ? ' · 출혈' : ''}</div>`;
    if (!can) inner += '<div class="muted small">지금은 아무것도 할 수 없습니다.</div>';
    else if (v.groups.length) for (const g of v.groups) if (g.acts.length) inner += `<div class="sect">${g.n}</div>` + actButtonsSheet(g.acts);
    if (can && v.acts.length) inner += actButtonsSheet(v.acts);
    if (o?.profiled) inner += `<div class="sect">프로필</div><div class="small">${esc(nm(E.other(U.pid)))} · ${esc(o.age)}세 · ${esc(o.job)} · ${o.height}cm · <span class="relTag">${esc(S.opts.rel || '')}</span>${o.etc ? `<br><span class="muted">${esc(o.etc)}</span>` : ''}</div>`;
    sheetHtml(nm(E.other(U.pid)), inner);
  });
}
function openSelf() {
  openSheet(() => {
    const p = me(), S = U.S;
    const cuts = Object.keys(p.cut || {}).map((c) => PARTS[c].n);
    const lines = [
      `체력 ${p.hp}/${p.hpMax} · 멘탈 ${p.mp}/${p.mpMax} · 행운 ${p.lk} (보정 ${E.luckBonus(p.lk) >= 0 ? '+' : ''}${E.luckBonus(p.lk)})`,
      `몸무게 ${p.kg}kg · 위치 ${E.ZONES[p.zone]?.n || ''}`,
      p.ate ? '오늘 무언가 먹었다.' : `오늘 아직 아무것도 먹지 않았다.${p.starve ? ` (굶은 날 ${p.starve}일)` : ''}`,
      p.bleed ? `출혈 중 (분당 체력 -${p.bleed * 2})` : '',
      p.inner ? '배 속 깊은 곳에서 피가 새고 있다.' : '',
      cuts.length ? `없는 부위: ${cuts.join(', ')}` : '',
      p.lost?.length ? `잃어버린 기억: ${p.lost.join(', ')}` : '',
    ].filter(Boolean);
    let inner = `<div class="vdesc">${lines.map(esc).join('\n')}</div><div class="sect">프로필</div><div class="small">${esc(p.age)}세 · ${esc(p.job)} · ${p.height}cm<br>원래 있던 곳: ${esc(p.origin)}${p.etc ? `<br><span class="muted">${esc(p.etc)}</span>` : ''}</div>`;
    sheetHtml(nm(U.pid), inner);
  });
}
function fsNow() { try { return localStorage.getItem('dr.fs') || 'm'; } catch { return 'm'; } }
function setFs(k) { try { localStorage.setItem('dr.fs', k); } catch {} document.body.classList.remove('fs-s', 'fs-l'); if (k !== 'm') document.body.classList.add('fs-' + k); }
setFs(fsNow());
function openMenu() {
  openSheet(() => {
    resetH('sa');
    sheetHtml('메뉴', `<div class="stack">
      <div><div class="small muted" style="margin-bottom:6px">글자 크기</div><div class="seg">${[['s', '작게'], ['m', '보통'], ['l', '크게']].map(([k, n]) => `<button type="button" class="mini${fsNow() === k ? ' on' : ''}" data-k="${hk('sh', () => { setFs(k); openMenu(); })}">${n}</button>`).join('')}</div></div>
      <div><div class="small muted" style="margin-bottom:6px">화면 효과 <span style="opacity:.75">· 노이즈, 깜빡임, 흔들림, 가장자리 어두워짐</span></div><div class="seg">${[['on', '켜기'], ['low', '줄이기'], ['off', '끄기']].map(([k, n]) => `<button type="button" class="mini${fxNow() === k ? ' on' : ''}" data-k="${hk('sh', () => { setFx(k); openMenu(); })}">${n}</button>`).join('')}</div></div>
      <button class="btn" data-k="${hk('sh', exportLog)}">로그 저장 (txt)</button>
      <button class="btn" data-k="${hk('sh', () => copy(linkFor(U.code)))}">초대 링크 복사 (재접속용)</button>
      ${SHOW_CREDITS ? `<button class="btn" data-k="${hk('sh', openAiNote)}">크레딧</button>` : ''}
      <div class="small muted">방 코드 ${esc(U.code)} · ${U.pid === 'p1' ? '방장' : '참가자'}</div></div>`);
  });
}

// AI 사용 고지: 숫자는 배포할 때 tools/bump.sh가 version.json에 적는다
const SHOW_CREDITS = false; // 개발 마무리 뒤에 켠다
function openAiNote() {
  openSheet(() => {
    resetH('sa');
    const row = (k, v) => `<div class="crow"><span>${k}</span><span>${v}</span></div>`;
    sheetHtml('크레딧', `<div class="credits">
      <div class="ctitle">XX하지 않으면 못 나가는 방</div>
      ${row('기획 · 설계', '@gimkimgim10')}
      <div class="chead">자료 출처</div>
      ${row('글꼴', '조선가는고딕 · 조선굵은고딕 · 그리운 옥순이 (눈누)')}
      ${row('효과음', '종이 찢는 소리 (Pixabay)')}
      <div class="cai">
        <div class="chead">[생성형 AI 사용 안내]</div>
        <div>• 사용 도구: Claude Opus 5.5 (Anthropic)</div>
        <div id="aiNum">• 활용 범위: 코드 전체, 게임 문장 일부 초안</div>
        <div>• 기획 · 검수: @gimkimgim10</div>
      </div>
      <div class="ccopy">© 2026 @gimkimgim10</div>
    </div>`);
    fetch('version.json?' + Date.now()).then((r) => r.json()).then((j) => {
      const el = document.getElementById('aiNum'); if (!el || !j.commits) return;
      el.textContent = `• 활용 범위: 코드 전체(${Number(j.lines).toLocaleString()}줄), 게임 문장 일부 초안`;
    }).catch(() => {});
  });
}

// ── 행동 실행 ──
function errT(r) { if (r && r.err) toast(r.err); }
function openCook() {
  const sel = new Set();
  openSheet(() => {
    const S = U.S, v = E.objectView(S, U.pid, 'kit', 'stove');
    const items = (v.ingr || []).filter((x) => me().inv.includes(x.iid));
    for (const i of [...sel]) if (!items.some((x) => x.iid === i)) sel.delete(i);
    const rows = items.map((x) => `<button class="btn act ${sel.has(x.iid) ? 'pri' : ''}" data-k="${hk('sh', () => { if (sel.has(x.iid)) sel.delete(x.iid); else if (sel.size < 3) sel.add(x.iid); else toast('재료는 3개까지 고를 수 있습니다.'); U.sheet(); })}"><span class="lbl">${esc(x.name)}</span>${sel.has(x.iid) ? '<span class="cost">✓</span>' : ''}</button>`).join('');
    sheetHtml('요리하기', `<div class="vdesc small">재료를 1~3개 고르세요. 어울리는 조합이면 이름 있는 요리가 됩니다.</div><div class="stack">${rows}</div>
      <div style="height:10px"></div><button class="btn pri" ${sel.size ? '' : 'disabled'} data-k="${hk('sh', () => { closeSheet(); U.net.act(U.code, U.pid, { t: 'cook', iids: [...sel] }).then(errT); })}">${sel.size}개로 요리한다 · 3분</button>`);
  });
}
function doAct(a) {
  if (a.disabled) return toast(a.disabled);
  if (a.a.t === 'cookPick') return openCook();
  const go = (extra = {}) => { closeSheetIf(a); U.net.act(U.code, U.pid, { ...a.a, ...extra }).then(errT); SND.play('ui'); };
  if (a.needPart) return pickPart(a, (part) => (a.warn ? confirmAct(a, () => go({ part })) : go({ part })));
  if (a.warn) return confirmAct(a, () => go());
  go();
}
function closeSheetIf(a) { if (['drop', 'give', 'eat', 'usePartner', 'useSelf', 'attack', 'bomb', 'phys', 'med', 'surgery', 'bind', 'pill', 'smoke', 'load'].includes(a.a.t)) closeSheet(); }
function confirmAct(a, fn) {
  U.confirm = { a, fn }; renderModal();
}
function pickPart(a, cb) {
  const tgtPid = a.a.t === 'useSelf' ? U.pid : E.other(U.pid);
  const t = U.S.p[tgtPid];
  openSheet(() => {
    resetH('sa');
    const parts = PART_KEYS.filter((k) => !t.cut[k] && (!a.smallOnly || PARTS[k].small));
    const info = (k) => {
      const P = PARTS[k];
      if (a.cut) return P.cut === 'die' ? '즉사' : P.cut === 'doom' ? `${P.doom}분 뒤 사망` : `약 ${Math.max(1, Math.round(t.kg0 * P.r))}kg · 최대 체력 감소`;
      return P.mult >= 1.4 ? '치명적' : P.mult >= 1 ? '위험' : '';
    };
    sheetHtml(a.cut ? '어디를 자를까' : '어디에', `<div class="stack">${parts.map((k) => `<button class="btn act" data-k="${hk('sh', () => { closeSheet(); cb(k); })}"><span class="lbl">${PARTS[k].n}<small>${info(k)}</small></span></button>`).join('')}</div>`);
  });
}

// ── 모달 ──
function renderModal() {
  const S = U.S, p = me(), m = $('#modal');
  if (!S || S.phase !== 'play') { m.classList.remove('on'); return; }
  resetH('md');
  let html = '', talkable = false;
  if (U.confirm) {
    const { a, fn } = U.confirm;
    html = `<div class="mt">${esc(a.label)}</div><div class="muted">${typeof a.warn === 'string' ? esc(a.warn) : '정말 할까요?'}</div>
      <button class="btn warn" data-k="${hk('md', () => { U.confirm = null; renderModal(); fn(); })}">${esc(a.yes || '한다')}</button>
      <button class="btn ghost" data-k="${hk('md', () => { U.confirm = null; renderModal(); })}">${esc(a.no || '그만둔다')}</button>`;
  } else if (S.req && S.req.to === U.pid && S.req.kind === 'pick' && E.active(p)) {
    const r = S.req, t = S.p[r.from], rk = S.it[r.iid] && K[S.it[r.iid].k];
    const smallOnly = r.verb === 'cut' && rk && !rk.cut;
    const parts = PART_KEYS.filter((k) => !t.cut[k] && (!smallOnly || PARTS[k].small));
    const cd = `<div class="cbar"><i id="cbar" style="width:100%"></i></div><div class="count" id="cnt"></div>`;
    U.pendTitle = '어디를';
    html = `<div class="mt">${esc(E.josa(nm(r.from), '이'))} 어디를 ${r.verb === 'cut' ? '자를지' : '할지'} 당신에게 맡겼다.</div>${cd}${parts.map((k) => `<button class="btn act" data-k="${hk('md', () => U.net.act(U.code, U.pid, { t: 'respond', id: r.id, ans: 'pick', part: k }).then(errT))}"><span class="lbl">${PARTS[k].n}</span></button>`).join('')}<div class="small muted">${REQ_SEC}초 안에 고르지 않으면 아무 데나.</div>`;
  } else if (S.req && S.req.to === U.pid && E.active(p)) {
    const r = S.req, fromN = nm(r.from), itn = r.iid ? E.itemName(S, r.iid, U.pid) : '';
    const send = (ans, part) => U.net.act(U.code, U.pid, { t: 'respond', id: r.id, ans, part }).then(errT);
    const cd = `<div class="cbar"><i id="cbar" style="width:100%"></i></div><div class="count" id="cnt"></div>`;
    talkable = ['sex', 'help'].includes(r.kind); U.pendTitle = '대답';
    if (r.kind === 'sex') html = `<div class="mt">${esc(E.josa(fromN, '이'))} 침대 쪽으로 손을 내민다.</div>${cd}<button class="btn pri" data-k="${hk('md', () => send('accept'))}">응한다</button><button class="btn" data-k="${hk('md', () => send('decline'))}">거절한다</button>`;
    else if (r.kind === 'help') html = `<div class="mt">${esc(E.josa(fromN, '이'))} 당신에게 ${esc(E.josa(itn, '을'))} 쓰려 한다.</div>${cd}<button class="btn pri" data-k="${hk('md', () => send('accept'))}">받아들인다</button><button class="btn" data-k="${hk('md', () => send('decline'))}">거절한다</button>`;
    else {
      const verbN = { stab: '찌르려', hit: '내려치려', shoot: '쏘려', strangle: '목을 조르려', cut: '몸을 자르려', draw: '피를 뽑으려', sedate: '주사를 놓으려' }[r.verb] || '쓰려';
      if (U.pickAccept) {
        const t = p; const rk = U.S.it[r.iid] && K[U.S.it[r.iid].k]; const smallOnly = r.verb === 'cut' && rk && !rk.cut; const parts = PART_KEYS.filter((k) => !t.cut[k] && (!smallOnly || PARTS[k].small));
        html = `<div class="mt">어디를 내줄까</div>${cd}${parts.map((k) => `<button class="btn act" data-k="${hk('md', () => { U.pickAccept = false; send('accept', k); })}"><span class="lbl">${PARTS[k].n}</span></button>`).join('')}<button class="btn ghost" data-k="${hk('md', () => { U.pickAccept = false; send('accept', '__ask'); })}">${esc(E.josa(fromN, '에게'))} 맡긴다</button>`;
      } else html = `<div class="mt">${esc(E.josa(fromN, '이'))} ${esc(E.josa(itn, '으로'))} ${r.verb === 'cut' ? '당신의' : '당신을'} ${verbN} 한다.</div>${cd}
        <button class="btn" data-k="${hk('md', () => { if (r.verb === 'draw' || r.verb === 'sedate') send('accept'); else { U.pickAccept = true; renderModal(); } })}">받아들인다</button>
        <button class="btn warn" data-k="${hk('md', () => send('resist'))}">반발한다 <small>대항 다이스</small></button>
        <div class="small muted">${REQ_SEC}초 안에 고르지 않으면 반발하지 못한 것으로 칩니다.</div>`;
    }
  } else if (p.feel && E.active(p)) {
    const send = (c) => U.net.act(U.code, U.pid, { t: 'feel', c }).then(errT);
    const opts = p.feel === 'sex' ? [['great', '끝내줬다'], ['good', '좋았다'], ['bad', '싫었다'], ['gross', '역겨웠다']]
      : p.feel === 'kiss' ? [['fuck', '좆같다'], ['awful', '끔찍하다'], ['good', '좋다'], ['happy', '행복하다']]
      : [['go', '당장이라도 빨리 나가야 한다'], ['stay', '나가면 안 된다. 여기서 우리 둘이 있자']];
    const title = p.feel === 'sex' ? '어땠나' : p.feel === 'kiss' ? `${E.josa(nm(E.other(U.pid)), '이')} 당신에게 입맞춘다.` : '화면 속 세상이 무너지고 있다. 다들 죽어 가고 있다.';
    talkable = true; U.pendTitle = p.feel === 'tv' ? '텔레비전 앞의 선택' : '반응';
    html = `<div class="mt">${esc(title)}</div>${opts.map(([c, n]) => `<button class="btn" data-k="${hk('md', () => send(c))}">${esc(n)}</button>`).join('')}`;
  } else if (S.w.doorPick && E.active(p)) {
    const act = E.PIDS.filter((x) => E.active(S.p[x]));
    talkable = true; U.pendTitle = '누가 먼저 나갈지';
    html = `<div class="mt">문이 부서졌다. 너머는 캄캄하다.</div><div class="muted">누가 먼저 나갈까?</div>${act.map((x) => `<button class="btn" data-k="${hk('md', () => U.net.act(U.code, U.pid, { t: 'doorFirst', who: x }).then(errT))}">${esc(E.josa(nm(x), '이'))} 먼저 나간다</button>`).join('')}<div class="small muted">시간제한은 없습니다. 둘 중 누구든 먼저 누르면 정해집니다.</div>`;
  }
  const key = html.replace(/data-k="[^"]*"/g, '').replace(/<div class="count"[^<]*<\/div>/, '');
  if (!html) { m.classList.remove('on'); U.modalKey = ''; U.modalHidden = ''; renderPend(); return; }
  if (U.modalHidden && U.modalHidden === pendId()) { m.classList.remove('on'); renderPend(); return; }
  U.modalHidden = '';
  if (talkable) html += `<button class="btn talk" data-k="${hk('md', () => { U.modalHidden = pendId(); if (S.req && S.req.to === U.pid && ['sex', 'help'].includes(S.req.kind)) U.net.act(U.code, U.pid, { t: 'reqHold' }); renderModal(); setTimeout(() => $('#rpIn').focus(), 50); })}">먼저 대화하기</button>`;
  if (key !== U.modalKey || !m.classList.contains('on')) { m.innerHTML = `<div class="box">${html}</div>`; U.modalKey = key; }
  else m.querySelector('.box').innerHTML = html;
  m.classList.add('on');
  renderPend();
  updateReqLeft();
}
function pendId() {
  const S = U.S, p = me(); if (!S || !p) return '';
  if (S.req && S.req.to === U.pid) return 'req:' + S.req.id;
  if (p.feel) return 'feel:' + p.feel + ':' + S.day;
  if (S.w.doorPick) return 'door';
  return '';
}
function renderPend() {
  resetH('pb');
  const el = $('#pendBar'); if (!el) return;
  if (U.modalHidden && U.modalHidden === pendId()) el.innerHTML = `<button class="btn pri" data-k="${hk('pb', () => { U.modalHidden = ''; renderModal(); })}">${esc(U.pendTitle || '선택')} — 고르기</button>`;
  else el.innerHTML = '';
}
function updateReqLeft() {
  const S = U.S;
  if (!S?.req || S.req.from !== U.pid) renderTyping();
  if (!S?.req) return;
  const left = Math.max(0, Math.ceil((S.req.until - U.net.now()) / 1000));
  const c = $('#cnt'); if (c) c.textContent = `${left}초`;
  const b = $('#cbar'); if (b) b.style.width = `${left / REQ_SEC * 100}%`;
  const r = $('#reqLeft'); if (r) r.textContent = `(${left}초)`;
  const w = $('#rpWait'); if (w && S.req.from === U.pid) w.textContent = `${nm(S.req.to)}의 반응을 기다리는 중… ${left}초`;
}

// ── RP ──
function renderTyping() {
  const el = $('#rpWait'); if (!el || !U.S) return;
  if (U.S.req && U.S.req.from === U.pid) return; // 대기 문구가 우선
  const q = E.other(U.pid), ts = (U.typing || {})[q];
  el.textContent = ts && Date.now() - ts < 6000 ? `${E.josa(nm(q), '이')} 입력 중…` : '';
}
function setupRp() {
  const f = $('#rpForm'), inp = $('#rpIn');
  let typingOn = false, typingT = 0;
  inp.addEventListener('input', () => {
    const now = Date.now();
    if (inp.value && (!typingOn || now - typingT > 3000)) { typingOn = true; typingT = now; U.net.setTyping(U.code, U.pid, true); }
    if (!inp.value && typingOn) { typingOn = false; U.net.setTyping(U.code, U.pid, false); }
  });
  inp.addEventListener('blur', () => { if (typingOn) { typingOn = false; U.net.setTyping(U.code, U.pid, false); } });
  setInterval(renderTyping, 1500);
  f.addEventListener('submit', (e) => { e.preventDefault(); sendChat(); });
  // 기록 보기 필터 (대화만 / 전부)
  const lf = $('#logFilter'), applyLf = () => { const on = localStorage.getItem('dr.chatOnly') === '1'; $('#rpLog').classList.toggle('chatOnly', on); lf.textContent = on ? '전부 보기' : '대화만 보기'; };
  lf.onclick = () => { try { localStorage.setItem('dr.chatOnly', localStorage.getItem('dr.chatOnly') === '1' ? '0' : '1'); } catch {} applyLf(); scrollRp(); };
  applyLf();
  // 다른 탭·앱을 보고 있을 때 새 말·요청이 오면 탭 제목에 (n)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { U.unread = 0; document.title = '0못방'; } });
  inp.addEventListener('focus', () => setTimeout(scrollRp, 250));
  inp.addEventListener('blur', () => setTimeout(() => document.body.classList.remove('kb'), 150));
  $('#lieBtn').addEventListener('click', () => { U.confirm = { a: { label: '방금 한 말은 거짓말이었다', warn: true }, fn: () => U.net.act(U.code, U.pid, { t: 'lie' }).then(errT) }; renderModal(); });
  const vv = window.visualViewport;
  const base = { h: window.innerHeight };
  const fit = () => {
    const h = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty('--vvh', h + 'px');
    // 모바일 키보드가 올라오면(화면이 크게 줄면) 상태창/탭을 숨겨 RP창을 넓힌다
    if (h > base.h) base.h = h;
    document.body.classList.toggle('kb', h < base.h * 0.78 && document.activeElement === $('#rpIn') && window.innerWidth < 900);
    scrollRp();
  };
  window.addEventListener('orientationchange', () => { base.h = 0; setTimeout(fit, 300); });
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', () => window.scrollTo(0, 0)); }
  fit();
}
function renderRpExtras() {
  const S = U.S, p = me();
  $('#lieBtn').hidden = !(S.room.type === 'truth' && E.active(p));
  const asleep = (E.active(p) && p.sleep) || (E.active(p) && p.away === 'void') || (p.out && p.out.via === 'window');
  $('#rpIn').disabled = asleep; $('#rpSend').disabled = asleep;
  $('#rpIn').placeholder = !p.alive ? '죽은 자의 말 (30자, 1분에 한 번, 끊겨서 들립니다)' : p.away === 'void' || (p.out && p.out.via === 'window') ? '목소리가 닿지 않습니다' : asleep ? '잠들어 있다…' : '대화 입력';
  $('#rpIn').maxLength = !p.alive ? 30 : 300;
  updateReqLeft();
}
// 죽은 사람의 말: 글자가 군데군데 빠져 띄엄띄엄 들린다. 예) 야이새끼야 → 야... 새...야...
// 시드 고정판 (다시 그려도 같은 모양). keep = 남는 글자 비율
function garbleS(t, seed, keep) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const chars = [...t]; let out = '', dropped = false, kept = 0;
  chars.forEach((c, i) => {
    if (c === ' ') { if (!dropped) out += ' '; return; }
    if (r() < keep || (i === chars.length - 1 && !kept)) { out += c; kept++; dropped = false; }
    else if (!dropped) { out += '...'; dropped = true; }
  });
  if (!dropped) out += '...';
  return out.replace(/\s+/g, ' ').trim();
}
function garble(t) {
  const chars = [...t]; let out = '', dropped = false, kept = 0;
  chars.forEach((c, i) => {
    if (c === ' ') { if (!dropped) out += ' '; return; }
    if (Math.random() < 0.45 || (i === chars.length - 1 && !kept)) { out += c; kept++; dropped = false; }
    else if (!dropped) { out += '...'; dropped = true; }
  });
  if (!dropped) out += '...';
  return out.replace(/\s+/g, ' ').trim();
}
async function sendChat() {
  const inp = $('#rpIn'); const text = inp.value.trim(); if (!text) return;
  const p = me();
  if (E.active(p) && p.sleep) return toast('잠들어 있습니다.');
  if ((E.active(p) && p.away === 'void') || (p.out && p.out.via === 'window')) return toast('목소리가 닿지 않습니다.');
  const dead = !p.alive;
  if (dead) {
    const k = `dr.dead.${U.code}`; const last = +localStorage.getItem(k) || 0;
    if (Date.now() - last < 60000) return toast(`아직 말할 수 없다. ${Math.ceil((60000 - (Date.now() - last)) / 1000)}초`);
    if (text.length > 30) return toast('30자까지만.');
    localStorage.setItem(k, Date.now());
  }
  inp.value = '';
  U.net.setTyping(U.code, U.pid, false);
  const oo = U.S.p[E.other(U.pid)];
  const pit = E.active(p) && p.away === 'pit' ? 'from' : (oo && E.active(oo) && oo.away === 'pit' ? 'to' : undefined); // 우물 속 ↔ 위: 말이 끊겨 들린다
  const vd = E.active(p) && p.void && p.void.caught ? 1 : undefined; // 검은 것에 삼켜진 사람의 말은 끊겨 나간다
  await U.net.chat(U.code, { t: 'chat', from: U.pid, name: p.name, text: dead ? garble(text) : text, dead, rd: U.S.round || 0, ...(pit ? { pit } : {}), ...(vd ? { vd } : {}) });
  // 사랑한다고 말해야 하는 방
  if (!dead && U.S.room.type === 'love' && isLoveConfession(text)) U.net.act(U.code, U.pid, { t: 'said', kind: 'love' });
}
// (…) 와 *…* / **…** 안은 행동 지문 → 기울임
function fmtChat(t) {
  return esc(t).replace(/\*\*([^*]+)\*\*|\*([^*]+)\*/g, (m, a, b) => `<i class="act">${a || b}</i>`).replace(/\(([^()]+)\)/g, '<i class="act">($1)</i>');
}
function rpHtml(l) {
  if (l.t === 'chat') {
    const mine = l.from === U.pid;
    const meV = U.S && me()?.void, iCaught = meV && meV.caught && !mine;
    const txt = l.pit && !mine ? garbleS(l.text, (l.ts || 0) + l.text.length, l.pit === 'from' ? 0.22 : 0.45) : (l.vd && !mine) || iCaught ? garbleS(l.text, (l.ts || 0) + l.text.length, 0.25) : l.text;
    return `<div class="m ${mine ? 'me' : ''} ${l.dead || (l.pit && !mine) || (l.vd && !mine) || iCaught ? 'dead' : ''}"><div class="who">${esc(iCaught ? '???' : U.S ? nm(l.from) : l.name)}</div>${fmtChat(txt)}</div>`;
  }
  { const p = U.S && me(); if (p && E.active(p) && p.away === 'pit' && (l.ts || 0) > (p.pitAt || 0) && ['act', 'sys', 'dice'].includes(l.t)) return ''; } // 우물 속: 목소리만
  if (l.t === 'day') return `<div class="day">${esc(l.text)}</div>`;
  if (l.t === 'end') return `<div class="day">${esc(l.text)}</div>`;
  const cls = { act: 'n' + (l.big ? ' big' : ''), sys: 'n sys', priv: 'n priv' + (l.warn ? ' warn' : ''), dice: 'n dice' }[l.t] || 'n';
  return `<div class="${cls}">${esc(l.text)}</div>`;
}
function appendRp(l) {
  const box = $('#rpLog'); const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.insertAdjacentHTML('beforeend', rpHtml(l));
  if (atBottom || l.from === U.pid) scrollRp();
}
function scrollRp() { const b = $('#rpLog'); b.scrollTop = b.scrollHeight; }

function exportLog() {
  const S = U.S;
  const lines = [`0못방 - ${E.bannerFor(S, U.pid)}`, `${S.p.p1.name} / ${S.p.p2.name} (${S.opts.rel || ''})`, ''];
  for (const l of U.logs) {
    if (l.t === 'chat') lines.push(`${l.dead ? '(죽은 자) ' : ''}${l.name}: ${l.text}`);
    else if (l.t === 'day') lines.push('', `── ${l.text} ──`);
    else lines.push(`  ${l.t === 'priv' ? '(나만) ' : ''}${l.text}`);
  }
  if (S.phase === 'end') for (const e of buildEndings(S)) lines.push('', `[${S.p[e.pid].name} — ${e.title}]`, e.text);
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `0못방_${U.code}.txt`; a.click();
}

function renderAbandoned() {
  setChrome(false); $('#modal').classList.remove('on'); closeSheet(); SND.hum(false);
  mainOnce('abandoned', () => {
    $('#main').innerHTML = `<div class="screen"><div class="card center">상대가 돌아오지 않았습니다.<br>방이 닫혔습니다.</div>
      <button class="btn" data-k="${hk('main', exportLog)}">로그 저장 (txt)</button>
      <button class="btn pri" data-k="${hk('main', goHome)}">처음으로</button></div>`;
  });
}
function goHome() { location.href = location.pathname + (LOCAL ? '?local=1' : '') + (DEV ? (LOCAL ? '&' : '?') + 'dev=1' : ''); }

// ── 엔딩 카드: 방 테마 색으로 그린 이미지 한 장 (1080×1350) ──
async function saveEndCard() {
  const S = U.S, ends = buildEndings(S), cs = getComputedStyle(document.body), v = (k) => cs.getPropertyValue(k).trim();
  const col = { bg: v('--bg'), floor: v('--floor'), ink: v('--ink'), mute: v('--mute'), acc: v('--acc'), accInk: v('--accInk'), ban: v('--ban'), banInk: v('--banInk'), you: v('--you') };
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const TF = "'OksuniSNostalgicHandwriting', 'JoseonBoldGothic', sans-serif", HF = "'JoseonBoldGothic', 'JoseonGaneGothic', sans-serif", BF = "'JoseonGaneGothic', 'JoseonBoldGothic', sans-serif";
  try { await Promise.all([document.fonts.load(`120px ${TF}`), document.fonts.load(`40px ${HF}`), document.fonts.load(`30px ${BF}`)]); } catch {}
  const wrap = (t, maxW, font) => { x.font = font; const out = []; let line = ''; for (const ch of [...t]) { if (x.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; } else line += ch; } if (line) out.push(line); return out; };
  // 바탕 + 띠
  x.fillStyle = col.bg; x.fillRect(0, 0, W, H);
  x.fillStyle = col.floor; x.fillRect(60, 60, W - 120, H - 120);
  x.fillStyle = col.ban; x.fillRect(60, 60, W - 120, 300);
  x.fillStyle = col.banInk; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `150px ${TF}`; x.fillText('0못방', W / 2, 170);
  const ban = wrap(`「${E.bannerFor(S, U.pid)}」`, W - 220, `40px ${HF}`);
  ban.slice(0, 2).forEach((ln, i) => { x.font = `40px ${HF}`; x.fillText(ln, W / 2, 275 + i * 50 - (ban.length > 1 ? 25 : 0)); });
  x.fillStyle = col.mute; x.font = `30px ${BF}`; x.fillText(`${S.day}일째 · ${S.opts.rel || ''} · ${E.ratingOf(S)}세 이용가`, W / 2, 410);
  // 두 사람
  const loadImg = (src) => new Promise((r) => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  let y = 500;
  for (const e of [ends.find((q) => q.pid === U.pid), ends.find((q) => q.pid !== U.pid)]) {
    if (!e) continue;
    const pp = S.p[e.pid], r = 70, cx0 = 190, cy0 = y + r;
    x.save(); x.beginPath(); x.arc(cx0, cy0, r, 0, Math.PI * 2); x.closePath(); x.fillStyle = e.pid === U.pid ? col.acc : col.you; x.fill(); x.clip();
    const im = await loadImg(U.av && U.av[e.pid]);
    if (im) x.drawImage(im, cx0 - r, cy0 - r, r * 2, r * 2); else { x.fillStyle = col.accInk; x.font = `70px ${HF}`; x.fillText([...pp.name][0] || '?', cx0, cy0 + 4); }
    x.restore();
    x.textAlign = 'left'; x.fillStyle = col.ink; x.font = `46px ${HF}`; x.fillText(pp.name, 300, y + 40);
    x.fillStyle = col.acc; x.font = `38px ${HF}`; x.fillText(e.title, 300, y + 100);
    const tx = wrap(e.text, W - 400, `27px ${BF}`).slice(0, 4);
    x.fillStyle = col.mute; x.font = `27px ${BF}`; tx.forEach((ln, i) => x.fillText(ln + (i === 3 ? '…' : ''), 300, y + 160 + i * 40));
    y += 380; x.textAlign = 'center';
  }
  x.fillStyle = col.mute; x.font = `26px ${BF}`; x.textAlign = 'center'; x.fillText(location.host, W / 2, H - 100);
  const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `0못방_엔딩_${U.code}.png`; a.click();
}
// ── 엔딩 ──
function renderEnd() {
  setChrome(false); $('#modal').classList.remove('on'); closeSheet();
  mainOnce('end', () => {
    const S = U.S; const ends = buildEndings(S);
    const mine = ends.find((e) => e.pid === U.pid), theirs = ends.find((e) => e.pid !== U.pid);
    const block = (e, label) => `<div class="card ending"><div class="who">${esc(label)}</div><div class="et">${esc(e.title)}</div><div class="tx">${esc(e.text)}</div></div>`;
    const mk = [];
    for (const x of E.PIDS) { const pp = S.p[x]; if (!pp) continue; if (!pp.alive && pp.death?.zone) mk.push({ z: pp.death.zone, kind: 'dead', ch: '✕' }); else if (pp.alive && !pp.out && pp.zone) mk.push({ z: pp.zone, kind: x === U.pid ? 'me' : 'you', ch: (pp.name || '?')[0], src: U.av?.[x] }); }
    const hero = isoPlan({ th: S.room?.th || 'mono', here: null, open: !!S.w.open, zoneKey: () => '', winKey: '', markers: mk, traces: S.w.tr, rating: E.ratingOf(S) });
    $('#main').innerHTML = `<div class="endHero">${hero}</div><div class="screen endWrap" style="justify-content:flex-start">
      <div class="sub center">「${esc(E.bannerFor(S, U.pid))}」</div>
      ${diffReveal(S)}
      ${block(mine, `${S.p[U.pid].name}의 결말`)}
      ${block(theirs, `${S.p[theirs.pid].name}의 결말`)}
      <div id="tl">${timelineHtml()}</div>
      <button class="btn" data-k="${hk('main', saveEndCard)}">엔딩 카드 저장 (이미지)</button>
      <button class="btn" data-k="${hk('main', exportLog)}">로그 저장 (txt)</button>
      ${S.again && S.again[E.other(U.pid)] && !S.again[U.pid] ? '<div class="small muted center">상대가 새 판을 기다리고 있습니다. 엔딩 카드를 저장한 뒤 눌러도 됩니다.</div>' : ''}
      <button class="btn pri" ${S.again && S.again[U.pid] ? 'disabled' : ''} data-k="${hk('main', () => U.net.act(U.code, U.pid, { t: 'restart' }).then(errT))}">${S.again && S.again[U.pid] ? '상대를 기다리는 중' : '다시 하기 (같은 두 사람)'}</button>
      <button class="btn ghost" data-k="${hk('main', goHome)}">처음으로</button>
    </div>`;
    SND.hum(false);
  });
}

// ── 엔딩 타임라인: 날짜별로 무슨 일이 있었는지 ──
// 정보가 다른 방: 끝나고 나서야 서로의 문장과 진짜를 보여준다
function diffReveal(S) {
  const R = S.room; if (R.type !== 'diff' || !R.truth) return '';
  const A = R.A, B = E.other(A), ba = E.bannerFor(S, A), bb = E.bannerFor(S, B);
  const row = (pid, b, t) => `<div class="${t ? '' : 'muted'}">${esc(S.p[pid].name)}: 「${esc(b)}」 ${t ? '<b>진짜</b>' : '거짓'}</div>`;
  return `<div class="card small stack">${row(A, ba, R.truth === 'a')}${row(B, bb, R.truth === 'b')}</div>`;
}
function timelineHtml() {
  const days = []; let cur = null; const chats = {};
  for (const l of U.logs) {
    if (l.t === 'day') { cur = { d: l.text, ev: [], chat: 0 }; days.push(cur); continue; }
    if (!cur) continue;
    if (l.t === 'chat') { cur.chat++; continue; }
    const t = l.text || '';
    const key = l.big || /숨을 거뒀|딸깍|철컥|만들었다|입을 맞췄|안았다|때렸다|찔렀|쐈다|잘라냈|묶었|거절|불이 꺼|깨뜨렸|부서졌|나갔다|들어왔다|바쳤|버텼|치료했|수술 성공|무너졌|눈빛이 변했/.test(t);
    if (key && l.t !== 'priv' && l.t !== 'dice') cur.ev.push(t.split('\n')[0]);
  }
  if (!days.length) return '';
  return `<div class="card timeline"><div class="who">타임라인</div>${days.map((d) => `<div class="tlDay"><div class="tlD">${esc(d.d)} <span class="muted small">· 대화 ${d.chat}줄</span></div>${(d.ev.length ? d.ev.slice(0, 12) : ['조용히 지나갔다.']).map((e) => `<div class="tlE">${esc(e)}</div>`).join('')}${d.ev.length > 12 ? `<div class="tlE muted">…외 ${d.ev.length - 12}개</div>` : ''}</div>`).join('')}</div>`;
}

// ── 연출 ──
// 문 너머: 쓰러질 때 화면이 옆으로 기울며 떨어지고 털썩(소리만), 도망칠 때 체력이 1씩 빠르게 빠진다
function voidFx(name, l) {
  if (name === 'fallDown') { const b = $('#roomView .corrBox'); if (b) b.classList.add('down'); }
  if (name === 'drain' && l.from != null) {
    const bar = $('#status .chip:not(.o) .bar:not(.mp) i'), num = $('#status .chip:not(.o) .nums'); let v = l.from;
    clearInterval(voidFx.t); voidFx.t = setInterval(() => { v -= 1; const p = me(); if (bar && p) bar.style.width = (100 * v / (p.hpMax || 100)) + '%'; if (num) num.dataset.hpLive = v; if (v <= l.hp) clearInterval(voidFx.t); }, 60);
  }
}

function playFx(name, l = {}) {
  SND.play(name);
  voidFx(name, l);
  const fx = $('#fx');
  if (['hit', 'stab', 'cut', 'gun', 'explode'].includes(name)) { const a = $('#app'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }
  if (['gun', 'explode'].includes(name)) { const f = document.createElement('div'); f.className = 'flash on'; fx.appendChild(f); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on'))); setTimeout(() => f.remove(), 1600); }
  if (name === 'dark') { /* 장면 화면이 어두워짐 — renderView 에서 처리 */ }
  if (name === 'lights') { document.body.classList.add('blackout'); if (U.S?.phase === 'play') renderView(); clearTimeout(playFx.bo); playFx.bo = setTimeout(() => { document.body.classList.remove('blackout'); if (U.S?.phase === 'play') renderView(); }, 8000); }
  if (name === 'fall') { const d = document.createElement('div'); d.className = 'fallbk'; fx.appendChild(d); setTimeout(() => d.classList.add('off'), 2600); setTimeout(() => d.remove(), 3600); }
  if (name === 'quit') { const d = document.createElement('div'); d.className = 'dark quit'; fx.appendChild(d); requestAnimationFrame(() => d.classList.add('on')); setTimeout(() => d.classList.remove('on'), 3200); setTimeout(() => d.remove(), 4600); }
  if (name === 'death') { const d = document.createElement('div'); d.className = 'dark on'; fx.appendChild(d); setTimeout(() => d.classList.remove('on'), 900); setTimeout(() => d.remove(), 2400); }
  if (name === 'day') { const d = document.createElement('div'); d.className = 'dayc'; d.textContent = `DAY ${U.S?.day || ''}`; fx.appendChild(d); requestAnimationFrame(() => d.classList.add('on')); setTimeout(() => d.classList.remove('on'), 1600); setTimeout(() => d.remove(), 2600); }
}

// ── 오프라인: 상대가 끊기면 시계를 멈추고 2분 기다린다 ──
const OFF_MS = 120000;
function watchOffline(S) {
  const q = E.other(U.pid), off = U.online[q] === false && ['play', 'pre', 'profile'].includes(S.phase) && E.active(me()) !== false;
  const partnerGone = !S.p[q] || (S.phase === 'play' && !E.active(S.p[q]));
  if (off && !partnerGone) {
    if (!U.offSince) { U.offSince = Date.now(); if (S.phase === 'play' && !S.freeze?.r?.offline) U.net.act(U.code, U.pid, { t: 'pause' }); }
    const left = Math.max(0, OFF_MS - (Date.now() - U.offSince));
    showOffline(left);
    if (left <= 0) { U.offSince = 0; hideOffline(); U.net.act(U.code, U.pid, { t: 'abandon' }); }
  } else {
    if (U.offSince) { U.offSince = 0; hideOffline(); }
    if (S.phase === 'play' && S.freeze?.r?.offline && U.online[q] !== false && U.online[U.pid] !== false) U.net.act(U.code, U.pid, { t: 'resume' });
  }
}
function showOffline(left) {
  let el = $('#offline');
  if (!el) { el = document.createElement('div'); el.id = 'offline'; document.body.appendChild(el); }
  const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
  el.innerHTML = `<div class="box"><div class="mt">상대와 연결이 끊겼습니다</div><div class="muted">기다리는 중… 시간은 멈춰 있습니다.</div><div class="code" style="font-size:28px">${m}:${String(s).padStart(2, '0')}</div><div class="small muted">돌아오지 않으면 처음 화면으로 돌아갑니다.</div>${tipEl()}</div>`;
}
function hideOffline() { const el = $('#offline'); if (el) el.remove(); }

// ── 루프: 타이머, 틱 ──
function loop() {
  const S = U.S; if (!S) return;
  watchOffline(S);
  if (S.phase === 'play') {
    updateTimer(); updateReqLeft(); moodFx();
    SND.hum(SND.soundOn());
    MUS.setIntensity((!!S.scene && !['sex', 'csex'].includes(S.scene.kind)) || U.tenseDay === S.day || E.PIDS.some((x) => E.active(S.p[x]) && S.p[x].broken));
    const now = U.net.now(); const gm = E.gameMinute(S, now);
    const need = (S.scene && S.scene.until && now >= S.scene.until) || (!E.frozen(S) && (Math.floor(gm) > S.tickMin || gm >= DAY_MIN)) || (S.req && now > S.req.until);
    if (need) {
      if (!U.needSince) U.needSince = now;
      const partnerOff = U.online[E.other(U.pid)] === false;
      const myTurn = U.pid === 'p1' || partnerOff || now - U.needSince > 3000;
      if (myTurn && now - U.lastTick > 2000) { U.lastTick = now; U.net.act(U.code, U.pid, { t: 'tick' }); }
    } else U.needSince = 0;
  }
}

boot();
