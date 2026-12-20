(function () {
'use strict';
const P = window.SmsParser;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const ym = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dayIn = (y, m, d) => new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (n, dp) => (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: dp || 0, maximumFractionDigits: dp == null ? 0 : dp });
const money = (n, cur) => (cur || 'SAR') + ' ' + fmt(n, Math.abs(n) < 100 && n % 1 ? 2 : 0);

const TYPES = { purchase: 'Purchase', online: 'Online purchase', withdrawal: 'ATM withdrawal', bill: 'Bill payment', transfer_out: 'Transfer out', transfer_in: 'Transfer in', salary: 'Salary', refund: 'Refund', cc_payment: 'Card payment', fee: 'Fee' };
const BASE_CATS = ['Groceries', 'Food & dining', 'Transport & fuel', 'Bills & utilities', 'Health', 'Subscriptions', 'Shopping', 'Travel', 'Kids & family', 'Education', 'Home', 'Entertainment', 'Charity', 'Cash', 'Transfers', 'Fees', 'Savings', 'Investment', 'Card payment', 'Income', 'Other'];
const NOT_SPEND = new Set(['Savings', 'Investment', 'Card payment']);
const CURS = ['SAR', 'USD', 'EUR', 'GBP', 'AED', 'KWD', 'BHD', 'QAR', 'OMR', 'EGP', 'JOD', 'TRY', 'INR', 'JPY', 'CNY', 'CHF', 'CAD', 'AUD', 'MYR', 'THB', 'IDR', 'PKR', 'MAD'];
const DEF_FX = { SAR: 1, USD: 3.75, EUR: 4.05, GBP: 4.75, AED: 1.021, KWD: 12.2, BHD: 9.95, QAR: 1.03, OMR: 9.74, EGP: 0.077, JOD: 5.29, TRY: 0.11, INR: 0.044 };
const DEF_SETTINGS = () => ({ merchantMap: {}, fx: Object.assign({}, DEF_FX), plan: { income: '', payday: 27, savings: '', invest: '', bills: [] }, cats: [] });

// ---------- state ----------
const S = { txns: new Map(), cards: new Map(), checks: new Map(), settings: DEF_SETTINGS() };

const LS = 'et.v1';
function lsGet(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { if (k === LS) toast('Phone storage is full — export a backup and delete old entries.'); } }
function cacheLocal() {
  if (cloud) return; // signed in: the cloud database keeps its own offline copy
  lsSet(LS, { txns: [...S.txns.values()], cards: [...S.cards.values()], checks: [...S.checks.entries()], settings: S.settings });
}
function loadLocal() {
  const c = lsGet(LS, null); if (!c) return;
  (c.txns || []).forEach(t => S.txns.set(t.id, t));
  (c.cards || []).forEach(t => S.cards.set(t.id, t));
  (c.checks || []).forEach(([k, v]) => S.checks.set(k, v));
  S.settings = mergeSettings(c.settings);
}
function mergeSettings(s) {
  const d = DEF_SETTINGS(); s = s || {};
  return { merchantMap: Object.assign({}, s.merchantMap || {}), fx: Object.assign(d.fx, s.fx || {}), plan: Object.assign(d.plan, s.plan || {}), cats: (s.cats || []).slice() };
}
// ---------- cloud sync (Firebase) ----------
// Signed in: every change is written to Firestore under users/<uid>/..., which syncs to the other phone
// and keeps an offline copy in IndexedDB. Signed out / not set up: data lives in this phone's localStorage.
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
let FX = null, cloud = null, unsubs = [], setTimer = null;
const clean = o => JSON.parse(JSON.stringify(o));
function cw(col, id, data) {
  if (!cloud) return;
  const ref = FX.D.doc(FX.fs, 'users', cloud.uid, col, id);
  (data === null ? FX.D.deleteDoc(ref) : FX.D.setDoc(ref, clean(data))).catch(e => toast('Sync problem: ' + (e.code || e.message || 'unknown')));
}
async function bulkWrite(col, items) { // items: [id, data]
  if (!cloud) return;
  for (let i = 0; i < items.length; i += 400) {
    const b = FX.D.writeBatch(FX.fs);
    items.slice(i, i + 400).forEach(([id, d]) => b.set(FX.D.doc(FX.fs, 'users', cloud.uid, col, id), clean(d)));
    b.commit().catch(e => toast('Sync problem: ' + (e.code || 'unknown')));
  }
}
function putTxn(t) { S.txns.set(t.id, t); cacheLocal(); renderAll(); cw('txns', t.id, t); }
function delTxn(id) { S.txns.delete(id); cacheLocal(); renderAll(); cw('txns', id, null); }
function putCard(c) { S.cards.set(c.id, c); cacheLocal(); renderAll(); cw('cards', c.id, c); }
function delCard(id) { S.cards.delete(id); cacheLocal(); renderAll(); cw('cards', id, null); }
function putCheck(k, v) { S.checks.set(k, v); cacheLocal(); renderAll(); cw('checks', k, v); }
function putSettings() {
  cacheLocal(); renderAll();
  if (!cloud) return;
  clearTimeout(setTimer); setTimer = setTimeout(() => cw('meta', 'settings', S.settings), 500);
}
const setSync = (txt) => { $('sync').textContent = txt; };
async function startCloud() {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey) { setSync('On this phone only'); renderAll(); return; }
  setSync('Connecting…');
  try {
    const [A, U, D] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]);
    const app = A.initializeApp(cfg);
    let fs; try { fs = D.initializeFirestore(app, { localCache: D.persistentLocalCache({ tabManager: D.persistentMultipleTabManager() }) }); } catch (e) { fs = D.getFirestore(app); }
    FX = { A, U, D, fs, auth: U.getAuth(app) };
    U.onAuthStateChanged(FX.auth, u => u ? onSignedIn(u) : onSignedOut());
  } catch (e) { setSync('Offline — on this phone'); }
}
function onSignedOut() {
  unsubs.forEach(f => f()); unsubs = []; cloud = null;
  S.txns.clear(); S.cards.clear(); S.checks.clear(); S.settings = DEF_SETTINGS(); loadLocal();
  setSync('Not signed in — on this phone only'); renderAll();
}
async function onSignedIn(u) {
  unsubs.forEach(f => f()); unsubs = [];
  const local = lsGet(LS, null);
  cloud = { uid: u.uid, email: u.email || '' };
  const D = FX.D, fs = FX.fs;
  // first sign-in on this phone: upload what was saved locally, then free the local space
  if (local && ((local.txns || []).length || (local.cards || []).length)) {
    bulkWrite('txns', (local.txns || []).map(t => [t.id, t]));
    bulkWrite('cards', (local.cards || []).map(c => [c.id, c]));
    bulkWrite('checks', (local.checks || []));
    try {
      const sref = D.doc(fs, 'users', u.uid, 'meta', 'settings');
      const ss = await D.getDoc(sref);
      if (!ss.exists() && local.settings) D.setDoc(sref, clean(mergeSettings(local.settings)));
      else if (ss.exists() && local.settings) { const m = mergeSettings(ss.data()); Object.assign(m.merchantMap, local.settings.merchantMap || {}, m.merchantMap); D.setDoc(sref, clean(m)); }
    } catch (e) {}
    toast('Moved ' + (local.txns || []).length + ' transactions from this phone to your account');
    try { localStorage.removeItem(LS); } catch (e) {}
  }
  S.txns.clear(); S.cards.clear(); S.checks.clear();
  const state = { pend: false, cache: true };
  const label = () => setSync(state.cache ? 'Offline — will sync' : state.pend ? 'Syncing…' : 'Synced ✓');
  const listen = (name, map) => unsubs.push(D.onSnapshot(D.collection(fs, 'users', u.uid, name), { includeMetadataChanges: true }, snap => {
    map.clear(); snap.docs.forEach(d => map.set(d.id, Object.assign({}, d.data())));
    state.cache = snap.metadata.fromCache; state.pend = snap.metadata.hasPendingWrites; label(); renderAll();
  }, e => { setSync('Sync stopped: ' + (e.code || 'error')); }));
  listen('txns', S.txns); listen('cards', S.cards); listen('checks', S.checks);
  unsubs.push(D.onSnapshot(D.doc(fs, 'users', u.uid, 'meta', 'settings'), snap => { if (snap.exists()) { S.settings = mergeSettings(snap.data()); renderAll(); } }));
  renderAll();
}
async function authAction(kind) {
  const U = FX && FX.U; if (!U) { toast('Sync is not available yet'); return; }
  const email = ($('auEmail') || {}).value, pass = ($('auPass') || {}).value, msg = $('auMsg');
  const say = t => { if (msg) msg.textContent = t; };
  const nice = e => ({ 'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'No account with this email — tap Create account.', 'auth/email-already-in-use': 'This email already has an account — tap Sign in.', 'auth/weak-password': 'Use at least 6 characters.', 'auth/invalid-email': 'Check the email address.', 'auth/popup-blocked': 'Popup blocked — use email and password instead.', 'auth/network-request-failed': 'No internet connection.', 'auth/unauthorized-domain': 'This site is not on Firebase\'s authorized domains list yet.', 'auth/operation-not-allowed': 'This sign-in method is not switched on in Firebase yet.' }[e.code] || (e.code || e.message));
  try {
    if (kind === 'google') await U.signInWithPopup(FX.auth, new U.GoogleAuthProvider());
    else if (kind === 'signout') await U.signOut(FX.auth);
    else if (kind === 'reset') { if (!email) return say('Type your email first.'); await U.sendPasswordResetEmail(FX.auth, email.trim()); say('Reset link sent to ' + email.trim()); }
    else {
      if (!email || !pass) return say('Enter email and password.');
      say(kind === 'create' ? 'Creating account…' : 'Signing in…');
      if (kind === 'create') await U.createUserWithEmailAndPassword(FX.auth, email.trim(), pass);
      else await U.signInWithEmailAndPassword(FX.auth, email.trim(), pass);
      say('');
    }
  } catch (e) { say(nice(e)); }
}

// ---------- helpers on transactions ----------
const fx = c => +S.settings.fx[c] || DEF_FX[c] || 1;
const sar = t => (+t.amount || 0) * fx(t.currency || 'SAR');
const isSpend = t => t.dir === 'out' && t.type !== 'cc_payment' && !NOT_SPEND.has(t.category);
const spendVal = t => isSpend(t) ? sar(t) : (t.type === 'refund' && !NOT_SPEND.has(t.category) && t.category !== 'Income' ? -sar(t) : 0);
const isIncome = t => t.dir === 'in' && t.type !== 'refund';
const allCats = () => { const s = new Set(BASE_CATS.concat(S.settings.cats || [])); S.txns.forEach(t => t.category && s.add(t.category)); return [...s]; };
const sorted = list => list.sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || (b.created || 0) - (a.created || 0));

function fromParsed(p) {
  return {
    id: uid(), amount: p.amount, currency: p.currency, merchant: p.merchant || TYPES[p.type] || '',
    type: p.type, dir: p.dir, category: p.category, card: p.card || '', cardKind: p.cardKind || '',
    date: p.date, time: p.time || '', day: p.day, raw: p.raw || '', note: '', created: Date.now()
  };
}
function findDup(t) {
  for (const x of S.txns.values()) {
    if (t.raw && x.raw && x.raw === t.raw) return x;
    if (+x.amount === +t.amount && x.date === t.date && (x.merchant || '').toLowerCase() === (t.merchant || '').toLowerCase() && (x.time || '') === (t.time || '') && x.type === t.type) return x;
  }
  return null;
}

// ---------- filters ----------
const F = Object.assign({ range: 'this', from: '', to: '', type: '', cat: '', card: '', cur: '', q: '' }, lsGet('et.f', {}));
function rangeDates() {
  const t = today(); let a, b;
  const P_ = +S.settings.plan.payday || 27;
  switch (F.range) {
    case 'last': a = new Date(t.getFullYear(), t.getMonth() - 1, 1); b = new Date(t.getFullYear(), t.getMonth(), 0); break;
    case 'cycle': a = t.getDate() >= P_ ? dayIn(t.getFullYear(), t.getMonth(), P_) : dayIn(t.getFullYear(), t.getMonth() - 1, P_); b = addDays(dayIn(a.getFullYear(), a.getMonth() + 1, P_), -1); break;
    case '3m': a = addDays(t, -89); b = t; break;
    case 'ytd': a = new Date(t.getFullYear(), 0, 1); b = t; break;
    case 'all': { const ds = [...S.txns.values()].map(x => x.date).sort(); a = ds.length ? parseD(ds[0]) : t; b = ds.length ? parseD(ds[ds.length - 1]) : t; if (b < t) b = t; break; }
    case 'custom': a = F.from ? parseD(F.from) : addDays(t, -29); b = F.to ? parseD(F.to) : t; break;
    default: a = new Date(t.getFullYear(), t.getMonth(), 1); b = new Date(t.getFullYear(), t.getMonth() + 1, 0);
  }
  return [a, b];
}
function filtered(ignoreCat) {
  const [a, b] = rangeDates(); const A = ymd(a), B = ymd(b); const q = F.q.trim().toLowerCase();
  return [...S.txns.values()].filter(t => t.date >= A && t.date <= B &&
    (!F.type || t.type === F.type) && (ignoreCat || !F.cat || t.category === F.cat) &&
    (!F.card || t.card === F.card) && (!F.cur || t.currency === F.cur) &&
    (!q || (t.merchant || '').toLowerCase().includes(q) || (t.note || '').toLowerCase().includes(q)));
}
function fillSelect(el, opts, first) {
  const v = el.value;
  el.innerHTML = '<option value="">' + esc(first) + '</option>' + opts.map(o => '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>').join('');
  el.value = opts.some(o => o[0] === v) ? v : '';
}
function syncFilterUI() {
  const ts = [...S.txns.values()];
  fillSelect($('fType'), Object.entries(TYPES), 'All types');
  fillSelect($('fCat'), allCats().filter(c => ts.some(t => t.category === c)).map(c => [c, c]), 'All categories');
  const cards = [...new Set(ts.map(t => t.card).filter(Boolean))].map(c => { const cc = [...S.cards.values()].find(x => x.last4 === c); return [c, (cc ? cc.name + ' ' : '') + '••' + c]; });
  fillSelect($('fCard'), cards, 'All cards');
  fillSelect($('fCur'), [...new Set(ts.map(t => t.currency))].map(c => [c, c]), 'All currencies');
  $('fRange').value = F.range; $('fType').value = F.type; $('fCat').value = F.cat; $('fCard').value = F.card; $('fCur').value = F.cur;
  if (document.activeElement !== $('fQ')) $('fQ').value = F.q;
  $('fFrom').hidden = $('fTo').hidden = F.range !== 'custom';
  $('fFrom').value = F.from; $('fTo').value = F.to;
  const chips = [];
  if (F.type) chips.push(['type', TYPES[F.type]]); if (F.cat) chips.push(['cat', F.cat]); if (F.card) chips.push(['card', '••' + F.card]); if (F.cur) chips.push(['cur', F.cur]); if (F.q) chips.push(['q', '“' + F.q + '”']);
  $('activeChips').innerHTML = chips.map(c => '<button class="chip" data-clear="' + c[0] + '" type="button">' + esc(c[1]) + ' ✕</button>').join('') + (chips.length > 1 ? '<button class="chip" data-clear="all" type="button">Clear all</button>' : '');
}
function setF(k, v) { F[k] = v; lsSet('et.f', F); renderAll(); }

// ---------- render ----------
function renderHero() {
  const t = today(), m0 = ymd(new Date(t.getFullYear(), t.getMonth(), 1)), td = ymd(t);
  const l0 = ymd(new Date(t.getFullYear(), t.getMonth() - 1, 1)), lsame = ymd(dayIn(t.getFullYear(), t.getMonth() - 1, t.getDate()));
  let sp = 0, inc = 0, lsp = 0;
  S.txns.forEach(x => {
    if (x.date >= m0 && x.date <= td) { sp += spendVal(x); if (isIncome(x)) inc += sar(x); }
    if (x.date >= l0 && x.date <= lsame) lsp += spendVal(x);
  });
  $('heroLbl').textContent = 'Spent in ' + MON[t.getMonth()];
  $('heroSpent').textContent = 'SAR ' + fmt(sp);
  $('heroIncome').textContent = 'SAR ' + fmt(inc);
  $('heroSub').textContent = lsp ? (sp <= lsp ? fmt(lsp - sp) + ' less' : fmt(sp - lsp) + ' more') + ' than ' + MON[(t.getMonth() + 11) % 12] + ' by this day' : '';
  $('heroNet').textContent = inc ? 'Left: SAR ' + fmt(inc - sp) : '';
}

function bars(el, rows, opts) {
  opts = opts || {};
  const max = Math.max(1, ...rows.map(r => Math.abs(r[1])));
  el.innerHTML = rows.length ? rows.map(r => '<div class="b' + (opts.sel && opts.sel === r[0] ? ' sel' : '') + '" data-k="' + esc(r[0]) + '" role="button" tabindex="0"><span class="nm" dir="auto">' + esc(r[2] || r[0]) + '</span><span class="track"><span class="fill" style="display:block;width:' + Math.max(0, r[1] / max * 100).toFixed(1) + '%"></span></span><span class="val">' + fmt(r[1]) + '</span></div>').join('') : '<p class="mute small">Nothing in this range.</p>';
}

let trendData = [];
function renderDash() {
  const list = filtered(false), listAll = filtered(true);
  const [a, b] = rangeDates();
  let sp = 0, inc = 0, sav = 0, n = 0;
  list.forEach(t => { sp += spendVal(t); if (isIncome(t)) inc += sar(t); if (t.category === 'Savings' || t.category === 'Investment') sav += sar(t); n++; });
  const end = b > today() ? today() : b; const days = Math.max(1, Math.round((end - a) / 864e5) + 1);
  const k = [['Spent', 'SAR ' + fmt(sp)], ['Income', 'SAR ' + fmt(inc)], ['Saved & invested', 'SAR ' + fmt(sav)], ['Avg per day', 'SAR ' + fmt(sp / days)]];
  $('kpis').innerHTML = k.map(x => '<div class="kpi"><div class="l">' + x[0] + '</div><div class="v">' + esc(x[1]) + '</div></div>').join('') ;
  const fc = list.filter(t => t.currency !== 'SAR').length;
  // category (ignores the category filter so the bars stay as a picker)
  const cat = {}; listAll.forEach(t => { const v = spendVal(t); if (v) cat[t.category] = (cat[t.category] || 0) + v; });
  bars($('byCat'), Object.entries(cat).filter(r => r[1] > 0.004).sort((x, y) => y[1] - x[1]), { sel: F.cat });
  const mer = {}; list.forEach(t => { const v = spendVal(t); if (v) mer[t.merchant || '—'] = (mer[t.merchant || '—'] || 0) + v; });
  bars($('byMer'), Object.entries(mer).filter(r => r[1] > 0.004).sort((x, y) => y[1] - x[1]).slice(0, 8));
  const dow = [0, 0, 0, 0, 0, 0, 0]; list.forEach(t => dow[parseD(t.date).getDay()] += spendVal(t));
  bars($('byDow'), [6, 0, 1, 2, 3, 4, 5].map(i => [DAYS[i], dow[i]]));
  // trend buckets
  const span = Math.round((b - a) / 864e5) + 1; const unit = span > 120 ? 'month' : span > 45 ? 'week' : 'day';
  const buckets = new Map();
  const keyOf = d => unit === 'month' ? ym(d) : unit === 'week' ? ymd(addDays(d, -((d.getDay() + 1) % 7))) : ymd(d); // weeks start Saturday
  for (let d = new Date(a); d <= b; d = addDays(d, unit === 'month' ? 28 : 1)) { const kk = keyOf(d); if (!buckets.has(kk)) buckets.set(kk, 0); }
  list.forEach(t => { const kk = keyOf(parseD(t.date)); if (buckets.has(kk)) buckets.set(kk, buckets.get(kk) + spendVal(t)); });
  trendData = [...buckets.entries()].map(([kk, v]) => ({ k: kk, v: Math.max(0, v), unit }));
  $('trendNote').textContent = (unit === 'day' ? 'Per day' : unit === 'week' ? 'Per week (Sat–Fri)' : 'Per month') + ', in SAR.' + (fc ? ' ' + fc + ' foreign-currency entries converted at your rates.' : '');
  $('trend').querySelector('title') || null;
  $('trend').parentElement.querySelector('h3').textContent = unit === 'day' ? 'Daily spending' : unit === 'week' ? 'Weekly spending' : 'Monthly spending';
  drawTrend();
  // month by month: last 6 months, ignores date filter
  const t0 = today(); const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(t0.getFullYear(), t0.getMonth() - i, 1); months.push([ym(d), MON[d.getMonth()], 0, 0]); }
  S.txns.forEach(t => { const m = months.find(x => x[0] === t.date.slice(0, 7)); if (m) { m[2] += spendVal(t); if (isIncome(t)) m[3] += sar(t); } });
  const mx = Math.max(1, ...months.map(m => Math.max(m[2], m[3])));
  $('byMonth').innerHTML = '<div class="row small" style="gap:14px;margin-bottom:6px"><span><i style="display:inline-block;width:10px;height:10px;background:var(--ink);border-radius:2px"></i> Spent</span><span><i style="display:inline-block;width:10px;height:10px;background:var(--mint-ink);border-radius:2px"></i> Income</span></div>' +
    months.map(m => '<div style="display:grid;grid-template-columns:3em minmax(0,1fr);gap:8px;align-items:center;margin:6px 0"><span class="small">' + m[1] + '</span><div><div style="display:flex;align-items:center;gap:6px;margin-bottom:2px"><span style="height:10px;border-radius:0 4px 4px 0;background:var(--ink);width:' + (m[2] / mx * 85).toFixed(1) + '%"></span><span class="small">' + fmt(m[2]) + '</span></div><div style="display:flex;align-items:center;gap:6px"><span style="height:10px;border-radius:0 4px 4px 0;background:var(--mint-ink);width:' + (m[3] / mx * 85).toFixed(1) + '%"></span><span class="small mute">' + fmt(m[3]) + '</span></div></div></div>').join('');
}
function drawTrend() {
  const svg = $('trend'); const W = svg.clientWidth || 320, H = 170, padL = 4, padB = 22, padT = 10;
  const n = trendData.length; if (!n) { svg.innerHTML = ''; return; }
  const max = Math.max(1, ...trendData.map(d => d.v));
  const bw = (W - padL) / n, gap = Math.min(4, bw * 0.25);
  const yh = v => (H - padB - padT) * v / max;
  let out = '<line x1="0" x2="' + W + '" y1="' + (H - padB) + '" y2="' + (H - padB) + '" stroke="var(--line)"/>';
  const avg = trendData.reduce((s, d) => s + d.v, 0) / n;
  trendData.forEach((d, i) => {
    const h = yh(d.v), x = padL + i * bw + gap / 2, w = Math.max(1, bw - gap);
    const isToday = d.unit === 'day' && d.k === ymd(today());
    if (h > 0) out += '<path d="M' + x + ',' + (H - padB) + 'v' + (-Math.max(0, h - 3)) + 'q0,-3 3,-3h' + Math.max(0, w - 6) + 'q3,0 3,3v' + Math.max(0, h - 3) + 'z" fill="' + (isToday ? 'var(--mint-ink)' : 'var(--ink)') + '"/>';
    out += '<rect x="' + (padL + i * bw) + '" y="0" width="' + bw + '" height="' + H + '" fill="transparent" data-i="' + i + '"/>';
  });
  out += '<line x1="0" x2="' + W + '" y1="' + (H - padB - yh(avg)) + '" y2="' + (H - padB - yh(avg)) + '" stroke="var(--mute)" stroke-dasharray="4 4"/><text x="' + (W - 4) + '" y="' + (H - padB - yh(avg) - 4) + '" text-anchor="end" font-size="11" fill="var(--mute)">avg ' + fmt(avg) + '</text>';
  const lab = i => { const d = trendData[i]; if (d.unit === 'month') return MON[+d.k.slice(5) - 1]; const dt = parseD(d.k); return dt.getDate() + ' ' + MON[dt.getMonth()]; };
  const step = Math.ceil(n / Math.max(2, Math.floor(W / 70)));
  for (let i = 0; i < n; i += step) out += '<text x="' + (padL + i * bw + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="var(--mute)">' + lab(i) + '</text>';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = out;
}

function renderHist() {
  const list = sorted(filtered(false));
  const [a, b] = rangeDates();
  $('histNote').textContent = list.length + ' transaction' + (list.length === 1 ? '' : 's') + ' · ' + a.getDate() + ' ' + MON[a.getMonth()] + ' – ' + b.getDate() + ' ' + MON[b.getMonth()] + ' ' + b.getFullYear() + ' · same filters as the dashboard';
  if (!list.length) { $('txList').innerHTML = '<div class="card"><b>No transactions here yet.</b><p class="mute small" style="margin:4px 0 0">Paste a bank message on the Add tab, or widen the date range.</p></div>'; return; }
  let html = '', last = '';
  list.slice(0, 600).forEach(t => {
    if (t.date !== last) { const d = parseD(t.date); html += '<div class="daygrp">' + DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() + '</div>'; last = t.date; }
    const inn = t.dir === 'in';
    html += '<div class="tx" data-id="' + esc(t.id) + '" role="button" tabindex="0"><span class="m" dir="auto">' + esc(t.merchant || TYPES[t.type]) + '</span><span class="a' + (inn ? ' in' : '') + '">' + (inn ? '+' : '−') + esc(t.currency) + ' ' + fmt(+t.amount, 2) + '</span><span class="d">' + esc(t.category) + ' · ' + esc(TYPES[t.type] || t.type) + (t.card ? ' · ••' + esc(t.card) : '') + (t.time ? ' · ' + esc(t.time) : '') + '</span><span class="d" style="text-align:end">' + (t.currency !== 'SAR' ? '≈ SAR ' + fmt(sar(t)) : '') + '</span></div>';
  });
  if (list.length > 600) html += '<p class="small mute">Showing the latest 600. Narrow the filters to see older ones.</p>';
  $('txList').innerHTML = html;
}

// ---------- credit cards ----------
function cardState(c) {
  const t = today(); const sd = +c.stmtDay || 1, dd = +c.dueDay || 1;
  let ls = dayIn(t.getFullYear(), t.getMonth(), sd); if (ls > t) ls = dayIn(t.getFullYear(), t.getMonth() - 1, sd);
  const prev = dayIn(ls.getFullYear(), ls.getMonth() - 1, sd);
  const due = dd > sd ? dayIn(ls.getFullYear(), ls.getMonth(), dd) : dayIn(ls.getFullYear(), ls.getMonth() + 1, dd);
  const P0 = ymd(prev), L = ymd(ls), T = ymd(t), key = L;
  let charges = 0, paid = 0, current = 0;
  S.txns.forEach(x => {
    if (x.card !== c.last4) return;
    const v = x.type === 'cc_payment' ? 0 : (x.dir === 'out' ? sar(x) : (x.type === 'refund' ? -sar(x) : 0));
    if (x.date > P0 && x.date <= L) charges += v;
    if (x.date > L && x.date <= T) { current += v; if (x.type === 'cc_payment') paid += sar(x); }
  });
  const manual = c.manual && c.manual[key] != null && c.manual[key] !== '' ? +c.manual[key] : null;
  const stmt = manual != null ? manual : Math.max(0, charges);
  const outstanding = Math.max(0, stmt - paid);
  const daysLeft = Math.round((due - t) / 864e5);
  let st, label;
  if (stmt <= 0.009) { st = 'idle'; label = 'Nothing due'; }
  else if (outstanding <= 0.009) { st = 'ok'; label = 'Paid'; }
  else if (daysLeft < 0) { st = 'bad'; label = 'Overdue ' + (-daysLeft) + ' day' + (daysLeft === -1 ? '' : 's'); }
  else if (daysLeft <= 7) { st = 'soon'; label = daysLeft === 0 ? 'Due today' : 'Due in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's'); }
  else { st = 'idle'; label = 'Due in ' + daysLeft + ' days'; }
  const nextStmt = dayIn(ls.getFullYear(), ls.getMonth() + 1, sd);
  const lim = +c.limit || 0; const used = outstanding + Math.max(0, current - paid * 0);
  return { ls, due, stmt, paid, outstanding, current, daysLeft, st, label, key, manual, nextStmt, util: lim ? (outstanding + current) / lim : null, charges };
}
function renderCards() {
  const cards = [...S.cards.values()].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const known = new Set(cards.map(c => c.last4));
  const sugg = [...new Set([...S.txns.values()].filter(t => t.cardKind === 'credit' && t.card && !known.has(t.card)).map(t => t.card))];
  $('cardSuggest').innerHTML = sugg.map(l => '<div class="card row" style="justify-content:space-between"><span>Credit card <b>••' + esc(l) + '</b> appears in your messages.</span><button class="btn sm pri" data-addcard="' + esc(l) + '" type="button">Set it up</button></div>').join('');
  if (!cards.length) { $('cardList').innerHTML = '<div class="card"><b>No cards yet.</b><p class="small mute" style="margin:4px 0 0">Add a credit card with its statement day and due day. You will see what is due, when, and get a warning a week before.</p></div>'; return; }
  $('cardList').innerHTML = cards.map(c => {
    const s = cardState(c);
    const u = s.util != null ? Math.min(1, s.util) : null;
    return '<div class="cc"><div class="top"><div><b dir="auto">' + esc(c.name || 'Card') + '</b> <span class="mute">••' + esc(c.last4) + '</span></div><span class="status ' + s.st + '">' + esc(s.label) + '</span></div>' +
      '<div class="small mute" style="margin-top:8px">Left to pay on the ' + s.ls.getDate() + ' ' + MON[s.ls.getMonth()] + ' statement' + (s.manual != null ? ' (entered by you)' : '') + '</div><div class="bal">SAR ' + fmt(s.outstanding, 2) + '</div>' +
      (u != null ? '<div class="meter" title="Limit used"><i style="width:' + (u * 100).toFixed(1) + '%;' + (u > 0.7 ? 'background:var(--bad)' : u > 0.3 ? 'background:var(--warn)' : '') + '"></i></div><div class="small mute">' + Math.round(s.util * 100) + '% of SAR ' + fmt(+c.limit) + ' limit used' + (s.util > 0.3 ? ' · keeping it under 30% helps your SIMAH score' : '') + '</div>' : '') +
      '<div class="kv"><div>Statement<b>SAR ' + fmt(s.stmt) + '</b></div><div>Paid since<b>SAR ' + fmt(s.paid) + '</b></div><div>Due date<b>' + s.due.getDate() + ' ' + MON[s.due.getMonth()] + '</b></div><div>New spend<b>SAR ' + fmt(s.current) + '</b></div><div>Next statement<b>' + s.nextStmt.getDate() + ' ' + MON[s.nextStmt.getMonth()] + '</b></div><div>Statement day<b>' + esc(c.stmtDay) + '</b></div></div>' +
      '<div class="row" style="margin-top:12px">' + (s.outstanding > 0 ? '<button class="btn sm mint" data-pay="' + esc(c.id) + '" type="button">Mark SAR ' + fmt(s.outstanding) + ' paid</button>' : '') + '<button class="btn sm ghost" data-editcard="' + esc(c.id) + '" type="button">Edit</button></div></div>';
  }).join('');
}

// ---------- payday plan ----------
function cycleInfo() {
  const t = today(), P_ = Math.min(28, Math.max(1, +S.settings.plan.payday || 27));
  const start = t.getDate() >= P_ ? dayIn(t.getFullYear(), t.getMonth(), P_) : dayIn(t.getFullYear(), t.getMonth() - 1, P_);
  const next = dayIn(start.getFullYear(), start.getMonth() + 1, P_);
  return { P: P_, start, next, key: ym(start), daysToNext: Math.round((next - t) / 864e5) };
}
function planItems() {
  const p = S.settings.plan; const items = [];
  items.push({ k: 'income', name: 'Log salary / income', amount: +p.income || 0, type: 'salary', cat: 'Income' });
  (p.bills || []).filter(b => b.name).forEach(b => items.push({ k: 'bill_' + b.id, name: 'Pay ' + b.name, amount: +b.amount || 0, type: 'bill', cat: 'Bills & utilities', merchant: b.name }));
  items.push({ k: 'savings', name: 'Transfer to savings', amount: +p.savings || 0, type: 'transfer_out', cat: 'Savings' });
  items.push({ k: 'invest', name: 'Transfer to investments', amount: +p.invest || 0, type: 'transfer_out', cat: 'Investment' });
  return items;
}
function planStatus() {
  const ci = cycleInfo(); const chk = S.checks.get(ci.key) || { items: {} };
  const A = ymd(addDays(ci.start, -5)), B = ymd(addDays(ci.next, -6));
  const autoIncome = [...S.txns.values()].find(t => t.type === 'salary' && t.date >= A && t.date <= B);
  const items = planItems().map(it => {
    let done = !!chk.items[it.k], auto = false;
    if (it.k === 'income' && !done && autoIncome) { done = true; auto = true; }
    if (it.k.startsWith('bill_') && !done) { const m = [...S.txns.values()].find(t => t.type === 'bill' && t.date >= ymd(ci.start) && t.date < ymd(ci.next) && (t.merchant || '').toLowerCase().includes((it.merchant || '').toLowerCase().slice(0, 6)) && it.merchant); if (m) { done = true; auto = true; } }
    return Object.assign({}, it, { done, auto });
  });
  return { ci, chk, items, left: items.filter(i => !i.done).length };
}
function renderPlan() {
  const { ci, chk, items, left } = planStatus();
  $('planSub').textContent = 'Every ' + ci.P + ordinal(ci.P) + ': log your income, pay the bills, move money to savings and investments. Next payday: ' + ci.next.getDate() + ' ' + MON[ci.next.getMonth()] + ' (' + ci.daysToNext + ' day' + (ci.daysToNext === 1 ? '' : 's') + ').';
  $('planCycle').textContent = 'Cycle starting ' + ci.start.getDate() + ' ' + MON[ci.start.getMonth()] + ' ' + ci.start.getFullYear();
  $('planCount').textContent = (items.length - left) + ' of ' + items.length + ' done';
  $('planProg').style.width = ((items.length - left) / items.length * 100) + '%';
  $('planList').innerHTML = items.map(it => '<label class="chk" style="margin:0;color:inherit;font-size:16px"><input type="checkbox" data-chk="' + esc(it.k) + '"' + (it.done ? ' checked' : '') + (it.auto ? ' disabled' : '') + '><span class="t" dir="auto">' + esc(it.name) + (it.auto ? ' <span class="pill">found in messages</span>' : '') + '</span><span class="amt">' + (it.amount ? 'SAR ' + fmt(it.amount) : '<span class="small mute">set amount</span>') + '</span></label>').join('');
  // plan form (only when not being edited)
  const p = S.settings.plan;
  if (!$('v-plan').contains(document.activeElement)) {
    $('pIncome').value = p.income || ''; $('pPayday').value = p.payday || 27; $('pSave').value = p.savings || ''; $('pInvest').value = p.invest || '';
    $('billRows').innerHTML = (p.bills || []).map(b => billRow(b)).join('') || '<p class="small mute" style="margin:0">No bills yet — add rent, phone, electricity, school fees…</p>';
    if (false) $('fxRows').innerHTML = Object.keys(S.settings.fx).filter(c => c !== 'SAR').map(c => '<div><label for="fx_' + c + '">1 ' + c + ' =</label><input id="fx_' + c + '" data-fx="' + c + '" type="number" step="0.0001" inputmode="decimal" value="' + esc(S.settings.fx[c]) + '"></div>').join('');
  }
}
const ordinal = n => (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const billRow = b => '<div class="bill" data-bill="' + esc(b.id) + '"><input aria-label="Bill name" placeholder="e.g. Rent" value="' + esc(b.name) + '" data-bn dir="auto"><input aria-label="Amount" type="number" inputmode="decimal" placeholder="SAR" value="' + esc(b.amount) + '" data-ba><button class="btn sm ghost" type="button" data-delbill aria-label="Remove bill">✕</button></div>';

// ---------- alerts ----------
function renderAlerts() {
  const out = [];
  let cardWarn = false;
  S.cards.forEach(c => {
    const s = cardState(c);
    if (s.st === 'bad') { cardWarn = true; out.push(['bad', '!', (c.name || 'Card') + ' ••' + c.last4 + ' is overdue', 'SAR ' + fmt(s.outstanding, 2) + ' was due on ' + s.due.getDate() + ' ' + MON[s.due.getMonth()] + '. Pay it to avoid late fees.', 'cards']); }
    else if (s.st === 'soon') { cardWarn = true; out.push(['', '!', (c.name || 'Card') + ' ••' + c.last4 + ': ' + s.label.toLowerCase(), 'SAR ' + fmt(s.outstanding, 2) + ' to pay by ' + s.due.getDate() + ' ' + MON[s.due.getMonth()] + '.', 'cards']); }
    if (s.util != null && s.util > 0.8) out.push(['', '%', (c.name || 'Card') + ' is at ' + Math.round(s.util * 100) + '% of its limit', 'Consider paying part of it before the statement.', 'cards']);
  });
  const ps = planStatus(); const t = today(); const d = t.getDate();
  let planWarn = false;
  if (ps.left && (d >= ps.ci.P || d <= 10)) { planWarn = true; out.push([d >= ps.ci.P && d <= ps.ci.P + 1 ? 'bad' : '', '27', 'Payday tasks: ' + ps.left + ' left', ps.items.filter(i => !i.done).map(i => i.name).join(' · '), 'plan']); }
  else if (ps.ci.daysToNext <= 3 && ps.ci.daysToNext > 0) out.push(['ok', '27', 'Payday in ' + ps.ci.daysToNext + ' day' + (ps.ci.daysToNext === 1 ? '' : 's'), 'Income, bills, savings and investments are on the checklist.', 'plan']);
  if (window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey && FX && !cloud) out.unshift(['ok', '⇅', 'Sign in to sync your phones', 'Your data is only on this phone until you sign in.', 'settings']);
  $('alerts').innerHTML = out.map(a => '<a href="#' + a[4] + '" class="al ' + a[0] + '" style="text-decoration:none"><span class="ic">' + esc(a[1]) + '</span><span class="t"><b>' + esc(a[2]) + '</b><span class="small" dir="auto">' + esc(a[3]) + '</span></span></a>').join('');
  $('cardDot').hidden = !cardWarn; $('planDot').hidden = !planWarn;
}

function renderSettings() {
  const a = $('account');
  if (!window.FIREBASE_CONFIG || !window.FIREBASE_CONFIG.apiKey) a.innerHTML = '<p class="small mute" style="margin:0">Sync is not set up yet. Your data is kept on this phone only.</p>';
  else if (cloud) a.innerHTML = '<p style="margin:0 0 10px">Signed in as <b>' + esc(cloud.email) + '</b>. Use the same account on your other phone and both stay in sync.</p><button class="btn sm ghost" type="button" data-au="signout">Sign out</button>';
  else if (!a.querySelector('#auEmail')) a.innerHTML = '<p class="small mute" style="margin:0 0 6px">Sign in with the same account on both phones to keep them in sync.</p><label for="auEmail">Email</label><input id="auEmail" type="email" autocomplete="username" inputmode="email"><label for="auPass">Password</label><input id="auPass" type="password" autocomplete="current-password"><div class="row" style="margin-top:12px"><button class="btn pri" type="button" data-au="signin">Sign in</button><button class="btn" type="button" data-au="create">Create account</button></div><div class="row" style="margin-top:8px"><button class="btn sm ghost" type="button" data-au="google">Continue with Google</button><button class="btn sm ghost" type="button" data-au="reset">Forgot password</button></div><p class="small" id="auMsg" style="color:var(--bad);min-height:1em" role="alert"></p>';
  if (!$('v-set').contains(document.activeElement)) $('fxRows').innerHTML = Object.keys(S.settings.fx).filter(c => c !== 'SAR').map(c => '<div><label for="fx_' + c + '">1 ' + c + ' =</label><input id="fx_' + c + '" data-fx="' + c + '" type="number" step="0.0001" inputmode="decimal" value="' + esc(S.settings.fx[c]) + '"></div>').join('');
  $('storeNote').textContent = cloud ? S.txns.size + ' transactions in your account. Each phone keeps an offline copy.' : S.txns.size + ' transactions on this phone.';
}
function renderAll() {
  syncFilterUI(); renderHero(); renderAlerts();
  const v = currentView();
  if (v === 'dash') renderDash(); if (v === 'hist') renderHist(); if (v === 'cards') renderCards(); if (v === 'plan') renderPlan(); if (v === 'set') renderSettings();
}

// ---------- views ----------
const ROUTES = { add: 'add', dashboard: 'dash', history: 'hist', cards: 'cards', plan: 'plan', settings: 'set' };
function currentView() { return ROUTES[location.hash.slice(1)] || (S.txns.size ? 'dash' : 'add'); }
function showView() {
  const v = currentView();
  document.querySelectorAll('.view').forEach(s => s.hidden = s.id !== 'v-' + v);
  document.querySelectorAll('nav a').forEach(a => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  renderAll(); window.scrollTo(0, 0);
}
addEventListener('hashchange', showView);

// ---------- add / parse ----------
let pending = [];
function readSms() {
  const parts = P.split($('sms').value);
  if (!parts.length) { toast('Paste a bank message first.'); return; }
  pending = parts.map(raw => { const p = P.parse(raw, { merchantMap: S.settings.merchantMap }); const t = fromParsed(p); t._conf = p.confidence; t._dateFound = p.dateFound; return t; });
  renderPending();
}
function renderPending() {
  const el = $('parsedList');
  if (!pending.length) { el.innerHTML = ''; return; }
  el.innerHTML = (pending.length > 1 ? '<div class="row" style="justify-content:space-between;margin-top:14px"><b>' + pending.length + ' messages read</b><button class="btn sm pri" id="saveAll" type="button">Save all</button></div>' : '') +
    pending.map((t, i) => {
      const dup = findDup(t); const bad = t.amount == null;
      return '<div class="parsed' + (bad || dup ? ' low' : '') + '"><div class="head"><span class="amt">' + (bad ? '<span class="mute" style="font-size:18px">No amount found</span>' : (t.dir === 'in' ? '+' : '−') + esc(t.currency) + ' ' + fmt(+t.amount, 2)) + '</span><span class="pill">' + esc(TYPES[t.type]) + '</span></div>' +
        '<div style="font-weight:600;margin-top:4px" dir="auto">' + esc(t.merchant || '—') + '</div>' +
        '<div class="small mute">' + esc(t.category) + ' · ' + esc(t.day) + ' ' + esc(t.date) + (t.time ? ' ' + esc(t.time) : '') + (t.card ? ' · ••' + esc(t.card) + (t.cardKind ? ' ' + esc(t.cardKind) : '') : '') + (t._dateFound ? '' : ' · date not in message, set to today') + '</div>' +
        (dup ? '<div class="small" style="color:var(--warn);margin-top:6px">Looks like a duplicate of an entry you already saved.</div>' : '') +
        '<div class="raw" dir="auto">' + esc(t.raw) + '</div>' +
        '<div class="row" style="margin-top:10px">' + (bad ? '' : '<button class="btn sm pri" data-save="' + i + '" type="button">Save</button>') + '<button class="btn sm" data-edit="' + i + '" type="button">Edit</button>' + '<button class="btn sm ghost" data-drop="' + i + '" type="button">Discard</button></div></div>';
    }).join('');
}
function savePending(i) {
  const t = Object.assign({}, pending[i]); delete t._conf; delete t._dateFound;
  putTxn(t); pending.splice(i, 1); renderPending();
  if (!pending.length) $('sms').value = '';
  toast('Saved · ' + (t.merchant || TYPES[t.type]) + ' · ' + t.currency + ' ' + fmt(+t.amount, 2));
}

// ---------- edit sheet ----------
function openSheet(html) { $('sheet').innerHTML = html; $('sheetBg').hidden = false; const f = $('sheet').querySelector('input,select,textarea'); if (f && matchMedia('(min-width:700px)').matches) f.focus(); }
function closeSheet() { $('sheetBg').hidden = true; $('sheet').innerHTML = ''; }
$('sheetBg').addEventListener('click', e => { if (e.target === $('sheetBg')) closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheetBg').hidden) closeSheet(); });

function txForm(t, ctx) {
  const opt = (arr, v) => arr.map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('');
  return '<h2>' + (ctx === 'new' ? 'Add transaction' : ctx === 'pending' ? 'Check before saving' : 'Edit transaction') + '</h2><form id="txf">' +
    '<div class="grid2"><div><label for="e_amt">Amount</label><input id="e_amt" type="number" step="0.01" inputmode="decimal" required value="' + esc(t.amount == null ? '' : t.amount) + '"></div><div><label for="e_cur">Currency</label><select id="e_cur">' + opt(CURS.map(c => [c, c]), t.currency || 'SAR') + '</select></div></div>' +
    '<label for="e_mer">Merchant / name</label><input id="e_mer" dir="auto" value="' + esc(t.merchant) + '">' +
    '<div class="grid2"><div><label for="e_type">Type</label><select id="e_type">' + opt(Object.entries(TYPES), t.type) + '</select></div><div><label for="e_cat">Category</label><select id="e_cat">' + opt(allCats().map(c => [c, c]).concat([['__new', 'New category…']]), t.category) + '</select></div></div>' +
    '<input id="e_newcat" placeholder="New category name" hidden style="margin-top:8px">' +
    '<div class="grid2"><div><label for="e_date">Date</label><input id="e_date" type="date" required value="' + esc(t.date) + '"></div><div><label for="e_time">Time</label><input id="e_time" type="time" value="' + esc(t.time) + '"></div></div>' +
    '<div class="grid2"><div><label for="e_card">Card / account last 4</label><input id="e_card" inputmode="numeric" maxlength="4" value="' + esc(t.card) + '"></div><div><label for="e_kind">Card kind</label><select id="e_kind">' + opt([['', '—'], ['credit', 'Credit'], ['mada', 'mada'], ['debit', 'Debit']], t.cardKind || '') + '</select></div></div>' +
    '<label for="e_note">Note</label><input id="e_note" dir="auto" value="' + esc(t.note) + '">' +
    '<div class="row" style="margin-top:16px;justify-content:space-between"><div class="row"><button class="btn pri" type="submit">Save</button><button class="btn ghost" type="button" data-close>Cancel</button></div>' + (ctx === 'edit' ? '<button class="btn ghost" type="button" id="e_del" style="color:var(--bad)">Delete</button>' : '') + '</div>' +
    (t.raw ? '<div class="raw" dir="auto">' + esc(t.raw) + '</div>' : '') + '</form>';
}
function editTx(t, ctx, onSave) {
  openSheet(txForm(t, ctx));
  const cat = $('e_cat'); cat.addEventListener('change', () => { $('e_newcat').hidden = cat.value !== '__new'; });
  $('sheet').querySelector('[data-close]').addEventListener('click', closeSheet);
  const del = $('e_del'); if (del) del.addEventListener('click', () => { if (del.dataset.sure) { delTxn(t.id); closeSheet(); toast('Deleted'); } else { del.dataset.sure = 1; del.textContent = 'Tap again to delete'; } });
  $('txf').addEventListener('submit', e => {
    e.preventDefault();
    const amt = parseFloat($('e_amt').value); if (!isFinite(amt) || amt <= 0) { $('e_amt').focus(); return; }
    let category = cat.value; if (category === '__new') { category = $('e_newcat').value.trim() || 'Other'; if (!allCats().includes(category)) { S.settings.cats.push(category); } }
    const n = Object.assign({}, t, {
      amount: amt, currency: $('e_cur').value, merchant: $('e_mer').value.trim(), type: $('e_type').value, category,
      date: $('e_date').value, time: $('e_time').value, card: $('e_card').value.replace(/\D/g, '').slice(0, 4), cardKind: $('e_kind').value, note: $('e_note').value.trim()
    });
    n.dir = P.INCOMING.has(n.type) ? 'in' : 'out'; n.day = DAYS[parseD(n.date).getDay()];
    const mk = n.merchant.toLowerCase();
    let changedMap = false;
    if (mk && category !== t.category) { S.settings.merchantMap[mk] = category; changedMap = true; }
    closeSheet(); onSave(n);
    if (changedMap) {
      putSettings();
      const others = [...S.txns.values()].filter(x => x.id !== n.id && (x.merchant || '').toLowerCase() === mk && x.category !== category);
      others.forEach(x => putTxn(Object.assign({}, x, { category })));
      toast('“' + n.merchant + '” will be ' + category + ' from now on' + (others.length ? ' (' + others.length + ' older updated)' : ''));
    }
  });
}

// ---------- card sheet ----------
function editCard(c) {
  const isNew = !c.id; c = Object.assign({ name: '', last4: '', limit: '', stmtDay: '', dueDay: '', manual: {} }, c);
  const s = !isNew ? cardState(c) : null;
  openSheet('<h2>' + (isNew ? 'Add credit card' : 'Edit card') + '</h2><form id="cf">' +
    '<label for="c_name">Name</label><input id="c_name" dir="auto" placeholder="e.g. Al Rajhi Visa Signature" value="' + esc(c.name) + '" required>' +
    '<div class="grid2"><div><label for="c_l4">Last 4 digits</label><input id="c_l4" inputmode="numeric" maxlength="4" pattern="\\d{4}" required value="' + esc(c.last4) + '"></div><div><label for="c_lim">Credit limit (SAR)</label><input id="c_lim" type="number" inputmode="decimal" value="' + esc(c.limit) + '"></div>' +
    '<div><label for="c_sd">Statement day</label><input id="c_sd" type="number" min="1" max="31" inputmode="numeric" required value="' + esc(c.stmtDay) + '"></div><div><label for="c_dd">Payment due day</label><input id="c_dd" type="number" min="1" max="31" inputmode="numeric" required value="' + esc(c.dueDay) + '"></div></div>' +
    (s ? '<label for="c_man">Balance on the ' + s.ls.getDate() + ' ' + MON[s.ls.getMonth()] + ' statement (SAR)</label><input id="c_man" type="number" step="0.01" inputmode="decimal" placeholder="Calculated: ' + fmt(Math.max(0, s.charges), 2) + '" value="' + esc(s.manual != null ? s.manual : '') + '"><p class="small mute" style="margin:4px 0 0">Leave empty to use what was logged from messages. Enter the bank\'s figure if some purchases were not pasted.</p>' : '') +
    '<div class="row" style="margin-top:16px;justify-content:space-between"><div class="row"><button class="btn pri" type="submit">Save</button><button class="btn ghost" type="button" data-close>Cancel</button></div>' + (!isNew ? '<button class="btn ghost" type="button" id="c_del" style="color:var(--bad)">Remove</button>' : '') + '</div></form>');
  $('sheet').querySelector('[data-close]').addEventListener('click', closeSheet);
  const del = $('c_del'); if (del) del.addEventListener('click', () => { if (del.dataset.sure) { delCard(c.id); closeSheet(); } else { del.dataset.sure = 1; del.textContent = 'Tap again to remove'; } });
  $('cf').addEventListener('submit', e => {
    e.preventDefault();
    const n = Object.assign({}, c, { id: c.id || uid(), name: $('c_name').value.trim(), last4: $('c_l4').value.replace(/\D/g, '').slice(0, 4), limit: $('c_lim').value, stmtDay: Math.min(31, Math.max(1, +$('c_sd').value)), dueDay: Math.min(31, Math.max(1, +$('c_dd').value)) });
    n.manual = Object.assign({}, c.manual || {});
    if (s) { const v = $('c_man').value; if (v === '') delete n.manual[s.key]; else n.manual[s.key] = +v; }
    closeSheet(); putCard(n); toast('Card saved');
  });
}

// ---------- calendar & CSV ----------
function icsText() {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Expense tracker//EN', 'CALSCALE:GREGORIAN'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ci = cycleInfo();
  const first = today().getDate() <= ci.P ? dayIn(today().getFullYear(), today().getMonth(), ci.P) : ci.next;
  const dt = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  const items = planItems().map(i => '- ' + i.name + (i.amount ? ': SAR ' + fmt(i.amount) : '')).join('\\n');
  L.push('BEGIN:VEVENT', 'UID:payday-' + ci.P + '@expense-tracker', 'DTSTAMP:' + stamp, 'DTSTART:' + dt(first) + 'T090000', 'DURATION:PT30M', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + ci.P,
    'SUMMARY:Payday: log income\\, pay bills\\, transfer savings & investments', 'DESCRIPTION:' + items,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Payday checklist', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  S.cards.forEach(c => {
    const s = cardState(c); let due = s.due; if (due < today()) due = dayIn(due.getFullYear(), due.getMonth() + 1, +c.dueDay);
    L.push('BEGIN:VEVENT', 'UID:card-' + c.id + '@expense-tracker', 'DTSTAMP:' + stamp, 'DTSTART:' + dt(due) + 'T100000', 'DURATION:PT30M', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + c.dueDay,
      'SUMMARY:' + (c.name || 'Credit card').replace(/[,;]/g, ' ') + ' ••' + c.last4 + ' payment due', 'DESCRIPTION:Pay the statement balance before today ends to avoid late fees.',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Card payment due in 3 days', 'TRIGGER:-P3D', 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Card payment due tomorrow', 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT');
  });
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
async function saveFile(filename, data, mime) {
  const blob = new Blob([data], { type: mime });
  try {
    const file = new File([blob], filename, { type: mime });
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function showText(filename, data) {
  openSheet('<h2>' + esc(filename) + '</h2><p class="small mute">Downloads are not available in this view. Copy the text below instead.</p><textarea id="copyTxt" style="min-height:220px;font-size:13px" readonly>' + esc(data) + '</textarea><div class="row" style="margin-top:10px"><button class="btn pri" id="copyBtn" type="button">Copy</button><button class="btn ghost" type="button" data-close>Close</button></div>');
  $('sheet').querySelector('[data-close]').addEventListener('click', closeSheet);
  $('copyBtn').addEventListener('click', async () => { try { await navigator.clipboard.writeText(data); toast('Copied'); } catch (e) { $('copyTxt').select(); toast('Select all and copy'); } });
}
function csvText() {
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [['Date', 'Day', 'Time', 'Amount', 'Currency', 'Amount SAR', 'Direction', 'Merchant', 'Type', 'Category', 'Card', 'Card kind', 'Note', 'Message']];
  sorted(filtered(false)).forEach(t => rows.push([t.date, t.day, t.time, t.amount, t.currency, sar(t).toFixed(2), t.dir, t.merchant, TYPES[t.type], t.category, t.card, t.cardKind, t.note, t.raw]));
  return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
}

// ---------- toast & tooltip ----------
let tt; function toast(m) { const e = $('toast'); e.textContent = m; e.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => e.style.display = 'none', 2600); }
const tip = $('tip');
$('trend').addEventListener('pointermove', e => {
  const i = e.target.dataset && e.target.dataset.i; if (i == null) { tip.style.display = 'none'; return; }
  const d = trendData[+i]; const dt = d.unit === 'month' ? MON[+d.k.slice(5) - 1] + ' ' + d.k.slice(0, 4) : (d.unit === 'week' ? 'Week of ' : DAYS[parseD(d.k).getDay()] + ' ') + parseD(d.k).getDate() + ' ' + MON[parseD(d.k).getMonth()];
  tip.textContent = dt + ': SAR ' + fmt(d.v); tip.style.display = 'block';
  tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 10) + 'px'; tip.style.top = (e.clientY - 40) + 'px';
});
$('trend').addEventListener('pointerleave', () => tip.style.display = 'none');
$('trend').addEventListener('click', e => { const i = e.target.dataset && e.target.dataset.i; if (i == null) return; const d = trendData[+i]; if (d.unit === 'day') { F.range = 'custom'; F.from = F.to = d.k; lsSet('et.f', F); location.hash = 'history'; } });
const ro = new ResizeObserver(() => { if (currentView() === 'dash') drawTrend(); }); ro.observe($('trend'));

// ---------- events ----------
$('readBtn').addEventListener('click', readSms);
$('pasteBtn').textContent = 'Clear';
$('pasteBtn').addEventListener('click', () => { $('sms').value = ''; pending = []; renderPending(); $('sms').focus(); });
$('sms').addEventListener('paste', () => setTimeout(readSms, 50));
$('manualBtn').addEventListener('click', () => {
  const t = { id: uid(), amount: null, currency: 'SAR', merchant: '', type: 'purchase', dir: 'out', category: 'Other', card: '', cardKind: '', date: ymd(today()), time: '', day: DAYS[today().getDay()], raw: '', note: '', created: Date.now() };
  editTx(t, 'new', n => { putTxn(n); toast('Saved'); });
});
$('parsedList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'saveAll') { const ok = pending.filter(t => t.amount != null); pending = pending.filter(t => t.amount == null); ok.forEach(t => { delete t._conf; delete t._dateFound; putTxn(t); }); renderPending(); if (!pending.length) $('sms').value = ''; toast(ok.length + ' saved'); return; }
  const i = +(b.dataset.save ?? b.dataset.edit ?? b.dataset.drop);
  if (b.dataset.save != null) savePending(i);
  else if (b.dataset.edit != null) editTx(pending[i], 'pending', n => { pending[i] = n; savePending(i); });
  else if (b.dataset.drop != null) { pending.splice(i, 1); renderPending(); }
});
const onF = (id, k) => $(id).addEventListener('change', () => setF(k, $(id).value));
onF('fRange', 'range'); onF('fType', 'type'); onF('fCat', 'cat'); onF('fCard', 'card'); onF('fCur', 'cur'); onF('fFrom', 'from'); onF('fTo', 'to');
let qT; $('fQ').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => setF('q', $('fQ').value), 250); });
$('activeChips').addEventListener('click', e => { const b = e.target.closest('[data-clear]'); if (!b) return; if (b.dataset.clear === 'all') { ['type', 'cat', 'card', 'cur', 'q'].forEach(k => F[k] = ''); lsSet('et.f', F); renderAll(); } else setF(b.dataset.clear, ''); });
const pick = (el, fn) => { el.addEventListener('click', e => { const r = e.target.closest('[data-k]'); if (r) fn(r.dataset.k); }); el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.k) { e.preventDefault(); fn(e.target.dataset.k); } }); };
pick($('byCat'), k => setF('cat', F.cat === k ? '' : k));
pick($('byMer'), k => { F.q = k === '—' ? '' : k; lsSet('et.f', F); location.hash = 'history'; });
const openTx = e => { const r = e.target.closest('.tx'); if (!r) return; const t = S.txns.get(r.dataset.id); if (t) editTx(t, 'edit', n => { putTxn(n); toast('Updated'); }); };
$('txList').addEventListener('click', openTx);
$('txList').addEventListener('keydown', e => { if (e.key === 'Enter') openTx(e); });
$('csvBtn').addEventListener('click', () => saveFile('transactions-' + ymd(today()) + '.csv', csvText(), 'text/csv'));
$('addCardBtn').addEventListener('click', () => editCard({}));
$('icsBtn').addEventListener('click', () => saveFile('expense-reminders.ics', icsText(), 'text/calendar'));
$('v-cards').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.addcard) editCard({ last4: b.dataset.addcard });
  if (b.dataset.editcard) editCard(S.cards.get(b.dataset.editcard));
  if (b.dataset.pay) {
    const c = S.cards.get(b.dataset.pay); const s = cardState(c);
    putTxn({ id: uid(), amount: Math.round(s.outstanding * 100) / 100, currency: 'SAR', merchant: c.name || 'Credit card', type: 'cc_payment', dir: 'out', category: 'Card payment', card: c.last4, cardKind: 'credit', date: ymd(today()), time: '', day: DAYS[today().getDay()], raw: '', note: 'Marked paid in app', created: Date.now() });
    toast('Payment logged');
  }
});
$('planList').addEventListener('change', e => {
  const k = e.target.dataset.chk; if (!k) return;
  const ci = cycleInfo(); const chk = JSON.parse(JSON.stringify(S.checks.get(ci.key) || { items: {} }));
  const it = planItems().find(i => i.k === k);
  if (e.target.checked) {
    let txId = true;
    if (it && it.amount) {
      txId = uid();
      putTxn({ id: txId, amount: it.amount, currency: 'SAR', merchant: it.merchant || it.name.replace(/^(Log|Pay|Transfer to) /, ''), type: it.type, dir: P.INCOMING.has(it.type) ? 'in' : 'out', category: it.cat, card: '', cardKind: '', date: ymd(today()), time: '', day: DAYS[today().getDay()], raw: '', note: 'Payday checklist', created: Date.now() });
    }
    chk.items[k] = txId;
  } else {
    const old = chk.items[k]; if (typeof old === 'string' && S.txns.has(old)) delTxn(old);
    delete chk.items[k];
  }
  putCheck(ci.key, chk);
});
$('addBillBtn').addEventListener('click', () => { const r = $('billRows'); if (!r.querySelector('.bill')) r.innerHTML = ''; r.insertAdjacentHTML('beforeend', billRow({ id: uid(), name: '', amount: '' })); r.lastElementChild.querySelector('input').focus(); });
$('billRows').addEventListener('click', e => { if (e.target.closest('[data-delbill]')) e.target.closest('.bill').remove(); });
$('savePlanBtn').addEventListener('click', () => {
  const p = S.settings.plan;
  p.income = $('pIncome').value; p.payday = Math.min(28, Math.max(1, +$('pPayday').value || 27)); p.savings = $('pSave').value; p.invest = $('pInvest').value;
  p.bills = [...document.querySelectorAll('#billRows .bill')].map(r => ({ id: r.dataset.bill, name: r.querySelector('[data-bn]').value.trim(), amount: r.querySelector('[data-ba]').value })).filter(b => b.name);
  document.activeElement && document.activeElement.blur(); putSettings(); toast('Plan saved');
});
$('saveFxBtn').addEventListener('click', () => {
  document.querySelectorAll('[data-fx]').forEach(i => { const v = parseFloat(i.value); if (v > 0) S.settings.fx[i.dataset.fx] = v; });
  document.activeElement && document.activeElement.blur(); putSettings(); toast('Rates saved');
});

// ---------- backup ----------
$('backupBtn').addEventListener('click', () => saveFile('expense-backup-' + ymd(today()) + '.json', JSON.stringify({ app: 'expense-tracker', v: 1, exported: new Date().toISOString(), txns: [...S.txns.values()], cards: [...S.cards.values()], checks: [...S.checks.entries()], settings: S.settings }, null, 1), 'application/json'));
$('restoreFile').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.txns)) throw new Error('bad');
    const newT = d.txns.filter(t => t && t.id && !S.txns.has(t.id));
    newT.forEach(t => S.txns.set(t.id, t));
    const cards = (d.cards || []).filter(c => c && c.id); cards.forEach(c => S.cards.set(c.id, c));
    const checks = (d.checks || []).filter(x => Array.isArray(x)); checks.forEach(([k, v]) => S.checks.set(k, v));
    bulkWrite('txns', newT.map(t => [t.id, t])); bulkWrite('cards', cards.map(c => [c.id, c])); bulkWrite('checks', checks);
    if (d.settings) { const m = mergeSettings(d.settings); m.merchantMap = Object.assign({}, m.merchantMap, S.settings.merchantMap); S.settings = m; putSettings(); }
    cacheLocal(); renderAll(); toast('Restored · ' + newT.length + ' new transactions');
  } catch (err) { toast('That file is not an expense tracker backup.'); }
  e.target.value = '';
});
$('wipeBtn').addEventListener('click', () => {
  const b = $('wipeBtn'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete everything'; return; }
  const ids = [...S.txns.keys()], cids = [...S.cards.keys()], kids = [...S.checks.keys()];
  if (cloud) { ids.forEach(id => cw('txns', id, null)); cids.forEach(id => cw('cards', id, null)); kids.forEach(id => cw('checks', id, null)); cw('meta', 'settings', DEF_SETTINGS()); }
  S.txns.clear(); S.cards.clear(); S.checks.clear(); S.settings = DEF_SETTINGS(); cacheLocal(); b.textContent = 'Delete all data'; delete b.dataset.sure; renderAll(); toast('All data deleted');
});

// ---------- boot ----------
loadLocal();
// Android "Share" → Expense tracker sends the SMS text here
{
  const q = new URLSearchParams(location.search); const shared = [q.get('text'), q.get('title')].filter(Boolean).join('\n');
  if (shared) { history.replaceState(null, '', location.pathname + '#add'); $('sms').value = shared; }
  showView();
  if (shared) readSms();
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
$('account').addEventListener('click', e => { const b = e.target.closest('[data-au]'); if (b) authAction(b.dataset.au); });
startCloud();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
