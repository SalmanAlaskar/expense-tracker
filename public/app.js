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
const VERSION = '2.0.1';
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let DAYS = DAYS_EN, MON = MON_EN;
const fmt = (n, dp) => (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: dp || 0, maximumFractionDigits: dp == null ? 0 : dp });
const money = (n, cur) => (cur || 'SAR') + ' ' + fmt(n, Math.abs(n) < 100 && n % 1 ? 2 : 0);

const TYPES_EN = { purchase: 'Purchase', online: 'Online purchase', withdrawal: 'ATM withdrawal', bill: 'Bill payment', transfer_out: 'Transfer out', transfer_in: 'Transfer in', salary: 'Salary', refund: 'Refund', cc_payment: 'Card payment', fee: 'Fee' };
let TYPES = Object.assign({}, TYPES_EN);
const BASE_CATS = ['Groceries', 'Food & dining', 'Transport & fuel', 'Bills & utilities', 'Health', 'Subscriptions', 'Shopping', 'Travel', 'Kids & family', 'Education', 'Home', 'Entertainment', 'Charity', 'Cash', 'Transfers', 'Fees', 'Savings', 'Investment', 'Card payment', 'Income', 'Other'];
const NOT_SPEND = new Set(['Savings', 'Investment', 'Card payment']);
const CURS = ['SAR', 'USD', 'EUR', 'GBP', 'AED', 'KWD', 'BHD', 'QAR', 'OMR', 'EGP', 'JOD', 'TRY', 'INR', 'JPY', 'CNY', 'CHF', 'CAD', 'AUD', 'MYR', 'THB', 'IDR', 'PKR', 'MAD'];
const DEF_FX = { SAR: 1, USD: 3.75, EUR: 4.05, GBP: 4.75, AED: 1.021, KWD: 12.2, BHD: 9.95, QAR: 1.03, OMR: 9.74, EGP: 0.077, JOD: 5.29, TRY: 0.11, INR: 0.044 };
const DEF_SETTINGS = () => ({ merchantMap: {}, fx: Object.assign({}, DEF_FX), plan: { income: '', payday: 27, savings: '', invest: '', bills: [] }, cats: [] });

// ---------- language (English / Arabic) ----------
const I18 = window.I18N || { ar: {}, monthsAr: MON_EN, daysAr: DAYS_EN };
let LANG = (() => { try { return localStorage.getItem('et.lang') || ((navigator.language || '').startsWith('ar') ? 'ar' : 'en'); } catch (e) { return 'en'; } })();
// tr('Text {n}', {n: 3}) → translated text with values filled in
function tr(s, v) { let r = LANG === 'ar' && I18.ar[s] != null ? I18.ar[s] : s; if (v) for (const k in v) r = r.split('{' + k + '}').join(v[k]); return r; }
const trn = (n, one, many, v) => tr(n === 1 ? one : many, Object.assign({ n: fmt(n) }, v || {}));
const tc = c => tr(c);
const dayName = en => DAYS[DAYS_EN.indexOf(en)] || en;
function applyLang() {
  document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  MON = LANG === 'ar' ? I18.monthsAr : MON_EN; DAYS = LANG === 'ar' ? I18.daysAr : DAYS_EN;
  TYPES = {}; for (const k in TYPES_EN) TYPES[k] = tr(TYPES_EN[k]);
  document.title = tr('Expense tracker');
}
// Text that appears on screen exactly as an English key is swapped for Arabic automatically.
function trNode(n) {
  if (LANG !== 'ar' || !n) return;
  if (n.nodeType === 3) { const v = n.nodeValue, k = v.trim(); if (k && I18.ar[k] != null && I18.ar[k] !== k) n.nodeValue = v.replace(k, I18.ar[k]); return; }
  if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) return;
  ['placeholder', 'aria-label', 'title'].forEach(a => { const v = n.getAttribute(a); if (v && I18.ar[v]) n.setAttribute(a, I18.ar[v]); });
  for (const c of n.childNodes) trNode(c);
}
function setLang(l) { try { localStorage.setItem('et.lang', l); } catch (e) {} location.reload(); }

// ---------- category look: colour + icon ----------
const ICO = {
  cart: '<path d="M3 4h2l2.4 11h10.2l2-8H6.2"/><circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
  food: '<path d="M6 3v7a2 2 0 0 0 4 0V3M8 12v9M17 3c-2 0-3 2-3 5s1 4 3 4v9"/>',
  car: '<path d="M4 16v-3l2-6h12l2 6v3zM4 16v3M20 16v3M7.5 13h.01M16.5 13h.01"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  repeat: '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
  bag: '<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  plane: '<path d="M2 16l20-8-6 13-3-6zM13 15l9-7"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14s1.3 2 3.5 2 3.5-2 3.5-2M9 9.5h.01M15 9.5h.01"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 19V5"/>',
  home: '<path d="M3 11 12 4l9 7M5 10v10h14V10"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5z"/>',
  gift: '<path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7S10 3 7.5 3a2 2 0 0 0 0 4M12 7s2-4 4.5-4a2 2 0 0 1 0 4"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>',
  swap: '<path d="M7 7h13l-4-4M17 17H4l4 4"/>',
  pct: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/>',
  vault: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="12" r="3.5"/><path d="M12 8.5V7M15.5 12H17"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/>',
  income: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  dots: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.3"/>',
  doc: '<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>'
};
const CAT_META = { 'Groceries': ['#22c55e', 'cart'], 'Food & dining': ['#fb923c', 'food'], 'Transport & fuel': ['#60a5fa', 'car'], 'Bills & utilities': ['#facc15', 'bolt'], 'Health': ['#f87171', 'heart'], 'Subscriptions': ['#c084fc', 'repeat'], 'Shopping': ['#f472b6', 'bag'], 'Travel': ['#22d3ee', 'plane'], 'Kids & family': ['#fda4af', 'smile'], 'Education': ['#818cf8', 'book'], 'Home': ['#a3e635', 'home'], 'Entertainment': ['#fb7185', 'play'], 'Charity': ['#2dd4bf', 'gift'], 'Cash': ['#34d399', 'cash'], 'Transfers': ['#94a3b8', 'swap'], 'Fees': ['#cbd5e1', 'pct'], 'Savings': ['#5eead4', 'vault'], 'Investment': ['#4ade80', 'trend'], 'Card payment': ['#93c5fd', 'card'], 'Income': ['#3ee6a1', 'income'], 'Other': ['#9ca3af', 'dots'] };
const PALETTE = ['#f59e0b', '#10b981', '#6366f1', '#ec4899', '#14b8a6', '#8b5cf6', '#ef4444', '#0ea5e9'];
function catMeta(c) { if (CAT_META[c]) return CAT_META[c]; let h = 0; for (const ch of String(c)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return [PALETTE[h % PALETTE.length], 'tag']; }
function icon(name) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICO[name] || ICO.tag) + '</svg>'; }
function catIcon(c) { const [col, ic] = catMeta(c); return '<span class="ic" style="background:' + col + '24;color:' + col + '">' + icon(ic) + '</span>'; }
const fmtK = n => n >= 1e6 ? fmt(n / 1e6, 1) + 'M' : n >= 1e4 ? fmt(n / 1e3, 1) + 'K' : fmt(n);

// ---------- state ----------
const S = { txns: new Map(), cards: new Map(), checks: new Map(), settings: DEF_SETTINGS() };

const LS = 'et.v1';
function lsGet(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { if (k === LS) toast('Phone storage is full — export a backup and delete old entries.'); } }
function mergeSettings(s) {
  const d = DEF_SETTINGS(); s = s || {};
  return { merchantMap: Object.assign({}, s.merchantMap || {}), fx: Object.assign(d.fx, s.fx || {}), plan: Object.assign(d.plan, s.plan || {}), cats: (s.cats || []).slice() };
}
const clean = o => JSON.parse(JSON.stringify(o));

// ---------- storage on the phone (IndexedDB: far more room than localStorage) ----------
const IDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('expense-tracker', 1);
    r.onupgradeneeded = () => ['items', 'outbox', 'meta'].forEach(n => r.result.objectStoreNames.contains(n) || r.result.createObjectStore(n));
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const run = async (st, mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(st, mode); let out; const q = fn(t.objectStore(st)); if (q) q.onsuccess = () => { out = q.result; }; t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error); }); };
  return {
    get: (st, k) => run(st, 'readonly', s => s.get(k)),
    put: (st, k, v) => run(st, 'readwrite', s => s.put(v, k)),
    many: (st, entries) => entries.length ? run(st, 'readwrite', s => { entries.forEach(([k, v]) => v === undefined ? s.delete(k) : s.put(v, k)); }) : Promise.resolve(),
    all: async st => { const d = await open(); return new Promise((res, rej) => { const out = []; const t = d.transaction(st, 'readonly'); const c = t.objectStore(st).openCursor(); c.onsuccess = () => { const x = c.result; if (x) { out.push([x.key, x.value]); x.continue(); } }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); }); }
  };
})();
const storeErr = () => toast('Could not save on this phone — storage may be full.');
const mapOf = k => k === 'txns' ? S.txns : k === 'cards' ? S.cards : k === 'checks' ? S.checks : null;
const OUT = new Map(); // changes waiting to be sent to the server: key -> {kind,id,data}

// Apply a list of [kind, id, data|null] to memory + phone storage; local changes also go to the outbox.
function applyChanges(list, fromServer) {
  const items = [], out = [];
  list.forEach(([kind, id, data]) => {
    if (kind === 'meta') { if (id === 'settings' && data) S.settings = mergeSettings(data); }
    else { const m = mapOf(kind); if (!m) return; data ? m.set(id, data) : m.delete(id); }
    const key = kind + '|' + id, v = data ? clean(data) : undefined;
    items.push([key, v]);
    if (!fromServer) { const c = { kind, id, data: v === undefined ? null : v }; OUT.set(key, c); out.push([key, c]); }
  });
  const p = Promise.all([IDB.many('items', items), IDB.many('outbox', out)]).catch(storeErr);
  if (out.length) scheduleSync();
  return p;
}
function putTxn(t) { applyChanges([['txns', t.id, t]]); renderAll(); }
function delTxn(id) { applyChanges([['txns', id, null]]); renderAll(); }
function putCard(c) { applyChanges([['cards', c.id, c]]); renderAll(); }
function delCard(id) { applyChanges([['cards', id, null]]); renderAll(); }
function putCheck(k, v) { applyChanges([['checks', k, v]]); renderAll(); }
let setTimer = null;
function putSettings() { renderAll(); clearTimeout(setTimer); setTimer = setTimeout(() => applyChanges([['meta', 'settings', S.settings]]), 400); }

async function loadStore() {
  try {
    const old = lsGet(LS, null); // data saved by the earlier version of the app
    if (old) {
      const list = [];
      (old.txns || []).forEach(t => t && t.id && list.push(['txns', t.id, t]));
      (old.cards || []).forEach(c => c && c.id && list.push(['cards', c.id, c]));
      (old.checks || []).forEach(([k, v]) => list.push(['checks', k, v]));
      if (old.settings) list.push(['meta', 'settings', mergeSettings(old.settings)]);
      await applyChanges(list);
      try { localStorage.removeItem(LS); } catch (e) {}
    }
    for (const [k, v] of await IDB.all('items')) {
      const i = k.indexOf('|'), kind = k.slice(0, i), id = k.slice(i + 1);
      if (kind === 'meta') { if (id === 'settings') S.settings = mergeSettings(v); }
      else { const m = mapOf(kind); if (m) m.set(id, v); }
    }
    for (const [k, v] of await IDB.all('outbox')) OUT.set(k, v);
  } catch (e) { toast('Could not open storage on this phone.'); }
}

// ---------- sync with the Cloudflare server ----------
let API = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
let syncing = false, syncAgain = false, syncTimer = null, lastSync = 0, syncState = 'local', who = '', syncMsg = '';
function scheduleSync(ms) { if (!API) return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, ms == null ? 1200 : ms); }
function setSync(state, msg) {
  syncState = state; syncMsg = msg || '';
  const n = OUT.size;
  $('sync').textContent = tr({ ok: 'Synced ✓', offline: 'Offline', auth: 'Sign in again', error: 'Sync error · retrying', setup: 'Server not set up', local: 'On this phone only', busy: 'Syncing…' }[state] || state) + (state === 'offline' && n ? ' · ' + n : '');
  $('syncDot').className = { ok: 'ok', busy: 'ok', offline: 'warn', auth: 'warn', setup: 'bad', error: 'bad' }[state] || '';
  renderAlerts(); if (currentView() === 'set') renderSettings();
}
async function syncNow() {
  if (!API) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true; syncAgain = false;
  let changed = false;
  try {
    let cursor = (await IDB.get('meta', 'cursor')) || 0;
    for (let round = 0; round < 200; round++) {
      const batch = [...OUT.entries()].slice(0, 30);
      if (round === 0 && batch.length) setSync('busy');
      const res = await fetch('api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ since: cursor, changes: batch.map(e => e[1]) }), redirect: 'manual', credentials: 'same-origin', cache: 'no-store' });
      if (res.type === 'opaqueredirect' || res.status === 401 || res.status === 302) { setSync('auth'); return; }
      if (res.status === 404 || res.status === 405) { API = false; setSync('local'); return; }
      const j = await res.json().catch(() => null);
      if (res.status === 503) { setSync('setup', j && j.error); return; }
      if (!res.ok || !j) throw new Error('HTTP ' + res.status);
      who = j.email || who;
      const sent = [];
      batch.forEach(([k, c]) => { if (OUT.get(k) === c) { OUT.delete(k); sent.push([k, undefined]); } });
      await IDB.many('outbox', sent);
      if (j.reset) { S.txns.clear(); S.cards.clear(); S.checks.clear(); }
      const incoming = (j.changes || []).filter(r => !OUT.has(r.kind + '|' + r.id)).map(r => [r.kind, r.id, r.deleted ? null : r.data]);
      if (incoming.length) { await applyChanges(incoming, true); changed = true; }
      cursor = j.cursor; await IDB.put('meta', 'cursor', cursor);
      if (!OUT.size && !j.more) break;
    }
    lastSync = Date.now(); setSync('ok');
  } catch (e) {
    setSync(navigator.onLine === false ? 'offline' : 'error');
    scheduleSync(30000);
  } finally {
    syncing = false;
    if (changed) renderAll();
    if (syncAgain) scheduleSync(300);
  }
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
// One filter state shared by Dashboard and History. Lists allow several choices each.
const F0 = () => ({ range: 'this', from: '', to: '', dir: '', types: [], cats: [], cards: [], curs: [], min: '', max: '', q: '', sort: 'new' });
const F = (() => {
  const f = Object.assign(F0(), lsGet('et.f', {}));
  // older versions stored single values
  [['type', 'types'], ['cat', 'cats'], ['card', 'cards'], ['cur', 'curs']].forEach(([o, n]) => { if (typeof f[o] === 'string') { if (f[o]) f[n] = [f[o]]; delete f[o]; } if (!Array.isArray(f[n])) f[n] = []; });
  return f;
})();
const PERIODS = [['this', 'This month'], ['last', 'Last month'], ['cycle', 'Pay cycle'], ['3m', '3 months'], ['ytd', 'This year'], ['all', 'All time'], ['custom', 'Custom']];
function rangeDates(range) {
  const t = today(); let a, b;
  const P_ = +S.settings.plan.payday || 27;
  switch (range || F.range) {
    case 'last': a = new Date(t.getFullYear(), t.getMonth() - 1, 1); b = new Date(t.getFullYear(), t.getMonth(), 0); break;
    case 'cycle': a = t.getDate() >= P_ ? dayIn(t.getFullYear(), t.getMonth(), P_) : dayIn(t.getFullYear(), t.getMonth() - 1, P_); b = addDays(dayIn(a.getFullYear(), a.getMonth() + 1, P_), -1); break;
    case '3m': a = addDays(t, -89); b = t; break;
    case 'ytd': a = new Date(t.getFullYear(), 0, 1); b = t; break;
    case 'all': { const ds = [...S.txns.values()].map(x => x.date).sort(); a = ds.length ? parseD(ds[0]) : t; b = ds.length ? parseD(ds[ds.length - 1]) : t; if (b < t) b = t; break; }
    case 'custom': a = F.from ? parseD(F.from) : addDays(t, -29); b = F.to ? parseD(F.to) : t; if (b < a) { const x = a; a = b; b = x; } break;
    default: a = new Date(t.getFullYear(), t.getMonth(), 1); b = new Date(t.getFullYear(), t.getMonth() + 1, 0);
  }
  return [a, b];
}
const fmtRange = (a, b) => a.getFullYear() === b.getFullYear() ? (a.getMonth() === b.getMonth() ? a.getDate() + '–' + b.getDate() + ' ' + MON[b.getMonth()] + ' ' + b.getFullYear() : a.getDate() + ' ' + MON[a.getMonth()] + ' – ' + b.getDate() + ' ' + MON[b.getMonth()] + ' ' + b.getFullYear()) : a.getDate() + ' ' + MON[a.getMonth()] + ' ' + a.getFullYear() + ' – ' + b.getDate() + ' ' + MON[b.getMonth()] + ' ' + b.getFullYear();
function matches(t, f, opt) {
  opt = opt || {};
  if (f.dir === 'out' && !(t.dir === 'out')) return false;
  if (f.dir === 'in' && !(t.dir === 'in')) return false;
  if (f.types.length && !f.types.includes(t.type)) return false;
  if (!opt.ignoreCat && f.cats.length && !f.cats.includes(t.category)) return false;
  if (f.cards.length && !f.cards.includes(t.card || '—')) return false;
  if (f.curs.length && !f.curs.includes(t.currency)) return false;
  const v = sar(t);
  if (f.min !== '' && v < +f.min) return false;
  if (f.max !== '' && v > +f.max) return false;
  const q = (f.q || '').trim().toLowerCase();
  if (q && ![t.merchant, t.note, t.category, t.raw, TYPES[t.type], String(t.amount), t.card].some(x => String(x || '').toLowerCase().includes(q))) return false;
  return true;
}
function filtered(ignoreCat, range) {
  const [a, b] = range || rangeDates(); const A = ymd(a), B = ymd(b);
  return [...S.txns.values()].filter(t => t.date >= A && t.date <= B && matches(t, F, { ignoreCat }));
}
function sortList(list) {
  const k = F.sort;
  if (k === 'old') return list.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  if (k === 'big') return list.sort((a, b) => sar(b) - sar(a));
  if (k === 'small') return list.sort((a, b) => sar(a) - sar(b));
  return sorted(list);
}
function activeFilters() {
  const out = [];
  if (F.dir) out.push(['dir', '', tr(F.dir === 'out' ? 'Spending only' : 'Income only')]);
  F.types.forEach(v => out.push(['types', v, TYPES[v] || v]));
  F.cats.forEach(v => out.push(['cats', v, tc(v)]));
  F.cards.forEach(v => out.push(['cards', v, v === '—' ? tr('No card') : '••' + v]));
  F.curs.forEach(v => out.push(['curs', v, v]));
  if (F.min !== '' || F.max !== '') out.push(['amt', '', 'SAR ' + (F.min !== '' ? fmt(+F.min) : '0') + (F.max !== '' ? '–' + fmt(+F.max) : '+')]);
  if (F.q) out.push(['q', '', '“' + F.q + '”']);
  return out;
}
function describeFilters() {
  const [a, b] = rangeDates();
  const p = PERIODS.find(x => x[0] === F.range);
  const af = activeFilters().map(x => x[2]);
  return { period: (F.range === 'custom' ? '' : tr(p[1]) + ' · ') + fmtRange(a, b), filters: af.join(', ') };
}
function saveF() { lsSet('et.f', F); }
function setF(k, v) { F[k] = v; saveF(); renderAll(); }
function syncFilterUI() {
  const v = currentView();
  $('toolbar').hidden = !(v === 'dash' || v === 'hist');
  $('periods').innerHTML = PERIODS.map(p => '<button type="button" class="seg' + (F.range === p[0] ? ' on' : '') + '" data-range="' + p[0] + '" aria-pressed="' + (F.range === p[0]) + '">' + esc(tr(p[1])) + '</button>').join('');
  $('customRange').hidden = F.range !== 'custom';
  const onP = $('periods').querySelector('.on'); if (onP) { const pr = $('periods'); const l = onP.offsetLeft - pr.offsetLeft - (pr.clientWidth - onP.offsetWidth) / 2; pr.scrollLeft = LANG === 'ar' ? l - (pr.scrollWidth - pr.clientWidth) : l; }
  $('fFrom').value = F.from; $('fTo').value = F.to;
  if (document.activeElement !== $('fQ')) $('fQ').value = F.q;
  const af = activeFilters().filter(x => x[0] !== 'q');
  $('filterCount').textContent = af.length ? af.length : '';
  $('filterCount').hidden = !af.length;
  $('activeChips').innerHTML = af.map(c => '<button class="chip on" data-clear="' + c[0] + '" data-v="' + esc(c[1]) + '" type="button" aria-label="Remove filter ' + esc(c[2]) + '">' + esc(c[2]) + ' <span aria-hidden="true">✕</span></button>').join('') + (af.length > 1 ? '<button class="chip" data-clear="all" type="button">Clear all</button>' : '');
}
function clearFilter(k, v) {
  if (k === 'all') { const r = { range: F.range, from: F.from, to: F.to, sort: F.sort, q: F.q }; Object.assign(F, F0(), r); }
  else if (k === 'amt') { F.min = ''; F.max = ''; }
  else if (Array.isArray(F[k])) F[k] = F[k].filter(x => x !== v);
  else F[k] = '';
  saveF(); renderAll();
}

// Filter sheet: multi-select chips, live result count
function openFilters() {
  const ts = [...S.txns.values()];
  const draft = JSON.parse(JSON.stringify(F));
  const present = (key, all) => all.filter(x => ts.some(t => key(t) === x));
  const groups = [
    ['types', 'Type', present(t => t.type, Object.keys(TYPES)).map(k => [k, TYPES[k]])],
    ['cats', 'Category', present(t => t.category, allCats()).map(c => [c, tc(c)])],
    ['cards', 'Card', [...new Set(ts.map(t => t.card || '—'))].sort().map(c => { const cc = [...S.cards.values()].find(x => x.last4 === c); return [c, c === '—' ? 'No card' : (cc ? cc.name + ' ' : '') + '••' + c]; })],
    ['curs', 'Currency', [...new Set(ts.map(t => t.currency))].sort().map(c => [c, c])]
  ].filter(g => g[2].length);
  const chip = (g, v, l) => '<button type="button" class="chip' + (draft[g].includes(v) ? ' on' : '') + '" data-g="' + g + '" data-v="' + esc(v) + '" aria-pressed="' + draft[g].includes(v) + '">' + (g === 'cats' ? '<i class="dot" style="background:' + catMeta(v)[0] + '"></i>' : '') + esc(l) + '</button>';
  openSheet('<div class="sheet-head"><h2>Filters</h2><button class="btn sm ghost" type="button" id="fsReset">Reset</button></div>' +
    '<div class="fs"><h4>Show</h4><div class="segs" id="fsDir">' + [['', 'Everything'], ['out', 'Spending'], ['in', 'Income']].map(d => '<button type="button" class="seg' + (draft.dir === d[0] ? ' on' : '') + '" data-dir="' + d[0] + '">' + d[1] + '</button>').join('') + '</div></div>' +
    '<div class="fs"><h4>Amount (SAR)</h4><div class="grid2"><input id="fsMin" type="number" inputmode="decimal" placeholder="Min" aria-label="Minimum amount" value="' + esc(draft.min) + '"><input id="fsMax" type="number" inputmode="decimal" placeholder="Max" aria-label="Maximum amount" value="' + esc(draft.max) + '"></div></div>' +
    groups.map(g => '<div class="fs"><h4>' + g[1] + '</h4><div class="chips">' + g[2].map(o => chip(g[0], o[0], o[1])).join('') + '</div></div>').join('') +
    '<div class="sheet-foot"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn pri" type="button" id="fsApply">Show results</button></div>');
  const count = () => {
    const keep = Object.assign({}, F); Object.assign(F, draft);
    const n = filtered(false).length; Object.assign(F, keep);
    $('fsApply').textContent = trn(n, 'Show {n} result', 'Show {n} results');
  };
  const sh = $('sheet');
  sh.addEventListener('click', e => {
    const c = e.target.closest('[data-g]');
    if (c) { const g = c.dataset.g, v = c.dataset.v; draft[g] = draft[g].includes(v) ? draft[g].filter(x => x !== v) : draft[g].concat(v); c.classList.toggle('on'); c.setAttribute('aria-pressed', draft[g].includes(v)); count(); return; }
    const d = e.target.closest('[data-dir]');
    if (d) { draft.dir = d.dataset.dir; sh.querySelectorAll('[data-dir]').forEach(x => x.classList.toggle('on', x === d)); count(); return; }
    if (e.target.closest('#fsReset')) { Object.assign(draft, F0(), { range: draft.range, from: draft.from, to: draft.to, sort: draft.sort, q: draft.q }); sh.querySelectorAll('.chip.on').forEach(x => x.classList.remove('on')); sh.querySelectorAll('[data-dir]').forEach(x => x.classList.toggle('on', x.dataset.dir === '')); $('fsMin').value = $('fsMax').value = ''; count(); return; }
    if (e.target.closest('#fsApply')) { Object.assign(F, draft); saveF(); closeSheet(); renderAll(); return; }
    if (e.target.closest('[data-close]')) closeSheet();
  });
  ['fsMin', 'fsMax'].forEach(id => $(id).addEventListener('input', () => { draft.min = $('fsMin').value; draft.max = $('fsMax').value; count(); }));
  count();
}

// ---------- render ----------
function sumUp(list) {
  let sp = 0, inc = 0, sav = 0;
  list.forEach(t => { sp += spendVal(t); if (isIncome(t)) inc += sar(t); if (t.category === 'Savings' || t.category === 'Investment') sav += sar(t); });
  return { sp, inc, sav, n: list.length };
}
function renderHero() {
  const v = currentView();
  if (v !== 'dash') return;
  const [a, b] = rangeDates(); const list = filtered(false); const s = sumUp(list);
  const len = Math.round((b - a) / 864e5) + 1;
  const end = today() < b ? today() : b; const used = Math.max(1, Math.round((end - a) / 864e5) + 1);
  const pa = addDays(a, -len), pe = addDays(pa, used - 1);
  const prev = sumUp(filtered(false, [pa, pe]));
  $('heroLbl').textContent = tr('Spent') + ' · ' + fmtRange(a, b);
  $('heroSpent').innerHTML = '<small>SAR</small>' + fmt(s.sp);
  const ch = F.range !== 'all' && prev.sp > 0;
  $('heroSub').hidden = !ch;
  if (ch) $('heroSub').textContent = (s.sp <= prev.sp ? '↓ ' : '↑ ') + Math.round(Math.abs(s.sp - prev.sp) / prev.sp * 100) + '% ' + tr('vs previous period');
  $('heroIncome').textContent = fmt(s.inc);
  $('heroNet').textContent = (s.inc - s.sp < 0 ? '−' : '') + fmt(Math.abs(s.inc - s.sp));
  $('heroAvg').textContent = fmt(s.sp / used);
}

function bars(el, rows, opts) {
  opts = opts || {};
  const max = Math.max(1, ...rows.map(r => Math.abs(r[1])));
  const tot = rows.reduce((x, r) => x + Math.max(0, r[1]), 0);
  el.innerHTML = rows.length ? rows.map(r => '<div class="b' + (opts.sel && opts.sel.includes(r[0]) ? ' sel' : '') + '" data-k="' + esc(r[0]) + '" role="button" tabindex="0"><span class="nm" dir="auto">' + esc(r[2] || r[0]) + '</span><span class="track"><span class="fill" style="display:block;width:' + Math.max(0, r[1] / max * 100).toFixed(1) + '%"></span></span><span class="val">' + fmt(r[1]) + (opts.pct && tot ? '<small> ' + Math.round(Math.max(0, r[1]) / tot * 100) + '%</small>' : '') + '</span></div>').join('') : '<p class="mute small">Nothing in this range.</p>';
}

let trendData = [];
function renderDash() {
  const list = filtered(false), listAll = filtered(true);
  const [a, b] = rangeDates();
  let sp = 0, inc = 0, sav = 0, n = 0;
  list.forEach(t => { sp += spendVal(t); if (isIncome(t)) inc += sar(t); if (t.category === 'Savings' || t.category === 'Investment') sav += sar(t); n++; });
  const end = b > today() ? today() : b; const days = Math.max(1, Math.round((end - a) / 864e5) + 1);
  const big = list.filter(t => isSpend(t)).sort((x, y) => sar(y) - sar(x))[0];
  $('kpis').innerHTML = '<div class="kpi"><div class="l">' + esc(tr('Saved & invested')) + '</div><div class="v num">SAR ' + fmt(sav) + '</div></div><div class="kpi"><div class="l">' + esc(tr('Transactions')) + '</div><div class="v num">' + fmt(n) + '</div></div>' +
    (big ? '<div class="kpi wide">' + catIcon(big.category) + '<div><div class="l">' + esc(tr('Biggest expense')) + '</div><div class="l" dir="auto" style="color:var(--ink);font-size:14px">' + esc(big.merchant || TYPES[big.type]) + '</div></div><div class="v num">SAR ' + fmt(sar(big)) + '</div></div>' : '');
  const fc = list.filter(t => t.currency !== 'SAR').length;
  // category (ignores the category filter so the bars stay as a picker)
  const cat = {}; listAll.forEach(t => { const v = spendVal(t); if (v) cat[t.category] = (cat[t.category] || 0) + v; });
  const cats = Object.entries(cat).filter(r => r[1] > 0.004).sort((x, y) => y[1] - x[1]);
  const tot = cats.reduce((x, r) => x + r[1], 0);
  const top = cats.slice(0, 6), rest = cats.slice(6).reduce((x, r) => x + r[1], 0);
  drawDonut(rest > 0 ? top.concat([['__rest', rest]]) : top, tot);
  $('byCat').innerHTML = cats.length ? cats.slice(0, 8).map(([c, v]) => '<div class="ci' + (F.cats.includes(c) ? ' sel' : F.cats.length ? ' dim' : '') + '" data-k="' + esc(c) + '" role="button" tabindex="0">' + catIcon(c) + '<span class="nm">' + esc(tc(c)) + '</span><span class="v num">' + fmt(v) + '<small>' + Math.round(v / tot * 100) + '%</small></span></div>').join('') : '<p class="mute small">' + esc(tr('Nothing in this range.')) + '</p>';
  const mer = {}; list.forEach(t => { const v = spendVal(t); if (v) mer[t.merchant || '—'] = (mer[t.merchant || '—'] || 0) + v; });
  bars($('byMer'), Object.entries(mer).filter(r => r[1] > 0.004).sort((x, y) => y[1] - x[1]).slice(0, 8));
  const dow = [0, 0, 0, 0, 0, 0, 0]; list.forEach(t => dow[parseD(t.date).getDay()] += spendVal(t));
  bars($('byDow'), [6, 0, 1, 2, 3, 4, 5].map(i => [DAYS[i], Math.max(0, dow[i])]));
  // trend buckets
  const span = Math.round((b - a) / 864e5) + 1; const unit = span > 120 ? 'month' : span > 45 ? 'week' : 'day';
  const buckets = new Map();
  const keyOf = d => unit === 'month' ? ym(d) : unit === 'week' ? ymd(addDays(d, -((d.getDay() + 1) % 7))) : ymd(d); // weeks start Saturday
  for (let d = new Date(a); d <= b; d = addDays(d, unit === 'month' ? 28 : 1)) { const kk = keyOf(d); if (!buckets.has(kk)) buckets.set(kk, 0); }
  list.forEach(t => { const kk = keyOf(parseD(t.date)); if (buckets.has(kk)) buckets.set(kk, buckets.get(kk) + spendVal(t)); });
  trendData = [...buckets.entries()].map(([kk, v]) => ({ k: kk, v: Math.max(0, v), unit }));
  $('trendNote').textContent = tr(unit === 'day' ? 'Per day' : unit === 'week' ? 'Per week (Sat–Fri)' : 'Per month') + ' · SAR';
  $('trendTitle').textContent = tr(unit === 'day' ? 'Daily spending' : unit === 'week' ? 'Weekly spending' : 'Monthly spending');
  drawTrend();
  // month by month: last 6 months, ignores date filter
  const t0 = today(); const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(t0.getFullYear(), t0.getMonth() - i, 1); months.push([ym(d), MON[d.getMonth()], 0, 0]); }
  S.txns.forEach(t => { const m = months.find(x => x[0] === t.date.slice(0, 7)); if (m) { m[2] += spendVal(t); if (isIncome(t)) m[3] += sar(t); } });
  const mx = Math.max(1, ...months.map(m => Math.max(m[2], m[3])));
  $('byMonth').innerHTML = '<div class="row small" style="gap:16px;margin-bottom:8px;color:var(--mute);font-weight:600"><span><i style="display:inline-block;width:10px;height:10px;background:#ff8a5b;border-radius:3px"></i> ' + esc(tr('Spent')) + '</span><span><i style="display:inline-block;width:10px;height:10px;background:var(--acc);border-radius:3px"></i> ' + esc(tr('Income')) + '</span></div>' +
    months.map(m => '<div class="mrow"><span class="small" style="font-weight:700">' + m[1] + '</span><div><div class="bb"><i style="background:#ff8a5b;width:' + (m[2] / mx * 80).toFixed(1) + '%"></i><span class="small num" style="font-weight:700">' + fmt(m[2]) + '</span></div><div class="bb"><i style="background:var(--acc);width:' + (m[3] / mx * 80).toFixed(1) + '%"></i><span class="small mute num">' + fmt(m[3]) + '</span></div></div></div>').join('');
}
function drawDonut(rows, total) {
  const R = 46, C = 2 * Math.PI * R; let off = 0;
  let out = '<circle cx="60" cy="60" r="46" fill="none" stroke="var(--s3)" stroke-width="15"/>';
  if (total > 0) rows.forEach(([c, v]) => { const len = C * v / total, gap = rows.length > 1 ? 2 : 0; out += '<circle cx="60" cy="60" r="46" fill="none" stroke="' + (c === '__rest' ? '#4b5163' : catMeta(c)[0]) + '" stroke-width="15" stroke-dasharray="' + Math.max(0.5, len - gap).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)"/>'; off += len; });
  out += '<text x="60" y="55" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--mute)">' + esc(tr('Spent')) + '</text><text x="60" y="72" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ink)">' + fmtK(total) + '</text>';
  $('donut').innerHTML = out;
}
function drawTrend() {
  const svg = $('trend'); const W = svg.clientWidth || 320, H = 170, padL = 4, padB = 22, padT = 10;
  const n = trendData.length; if (!n) { svg.innerHTML = ''; return; }
  const max = Math.max(1, ...trendData.map(d => d.v));
  const bw = (W - padL) / n, gap = Math.min(4, bw * 0.25);
  const yh = v => (H - padB - padT) * v / max;
  let out = '<defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ee6a1"/><stop offset="1" stop-color="#1fb5a3" stop-opacity=".55"/></linearGradient></defs><line x1="0" x2="' + W + '" y1="' + (H - padB) + '" y2="' + (H - padB) + '" stroke="var(--line)"/>';
  const avg = trendData.reduce((s, d) => s + d.v, 0) / n;
  trendData.forEach((d, i) => {
    const h = yh(d.v), x = padL + i * bw + gap / 2, w = Math.max(1, bw - gap);
    const isToday = d.unit === 'day' && d.k === ymd(today());
    if (h > 0) out += '<path d="M' + x + ',' + (H - padB) + 'v' + (-Math.max(0, h - 3)) + 'q0,-3 3,-3h' + Math.max(0, w - 6) + 'q3,0 3,3v' + Math.max(0, h - 3) + 'z" fill="' + (isToday ? '#5b8cff' : 'url(#tg)') + '"/>';
    out += '<rect x="' + (padL + i * bw) + '" y="0" width="' + bw + '" height="' + H + '" fill="transparent" data-i="' + i + '"/>';
  });
  out += '<line x1="0" x2="' + W + '" y1="' + (H - padB - yh(avg)) + '" y2="' + (H - padB - yh(avg)) + '" stroke="var(--mute)" stroke-dasharray="4 4"/><text x="' + (W - 4) + '" y="' + (H - padB - yh(avg) - 4) + '" text-anchor="end" font-size="11" font-weight="600" fill="var(--mute)">' + (LANG === 'ar' ? 'المتوسط ' : 'avg ') + fmt(avg) + '</text>';
  const lab = i => { const d = trendData[i]; if (d.unit === 'month') return MON[+d.k.slice(5) - 1]; const dt = parseD(d.k); return dt.getDate() + ' ' + MON[dt.getMonth()]; };
  const step = Math.ceil(n / Math.max(2, Math.floor(W / 70)));
  for (let i = 0; i < n; i += step) out += '<text x="' + (padL + i * bw + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="var(--mute)">' + lab(i) + '</text>';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = out;
}

let selMode = false; const SEL = new Set();
function renderHist() {
  const list = sortList(filtered(false));
  const s = sumUp(list);
  $('histSum').innerHTML = '<span>' + esc(trn(s.n, '{n} transaction', '{n} transactions')) + '</span><span>' + esc(tr('Out')) + ' <b class="num">' + fmt(s.sp) + '</b></span><span>' + esc(tr('In')) + ' <b class="in num">' + fmt(s.inc) + '</b></span>';
  $('fSort').value = F.sort;
  $('selBtn').textContent = tr(selMode ? 'Done' : 'Select');
  document.body.classList.toggle('selecting', selMode);
  [...SEL].forEach(id => { if (!S.txns.has(id)) SEL.delete(id); });
  $('bulkCount').textContent = tr('{n} selected', { n: SEL.size });
  $('bulkBar').hidden = !selMode;
  $('selAll').textContent = tr(list.length && list.every(t => SEL.has(t.id)) ? 'None' : 'All');
  if (!list.length) { $('txList').innerHTML = '<div class="card empty"><span class="ic" style="background:var(--s2);color:var(--mute);margin:0 auto 10px">' + icon('dots') + '</span><b>' + esc(tr('Nothing matches.')) + '</b><p class="mute small" style="margin:6px 0 0">' + esc(tr(S.txns.size ? 'Try a wider period or clear some filters.' : 'Paste a bank message on the Add tab to get started.')) + '</p></div>'; return; }
  let html = '', last = null, open = false;
  const byDate = F.sort === 'new' || F.sort === 'old';
  const dayTot = {}; if (byDate) list.forEach(t => { dayTot[t.date] = (dayTot[t.date] || 0) + spendVal(t); });
  if (!byDate) { html += '<div class="txg" style="margin-top:12px">'; open = true; }
  list.slice(0, 800).forEach(t => {
    if (byDate && t.date !== last) {
      if (open) html += '</div>';
      const d = parseD(t.date); html += '<div class="daygrp"><span>' + DAYS[d.getDay()] + ' · ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() + '</span>' + (dayTot[t.date] > 0 ? '<span class="num">−' + fmt(dayTot[t.date]) + '</span>' : '') + '</div><div class="txg">';
      open = true; last = t.date;
    }
    const inn = t.dir === 'in', on = SEL.has(t.id);
    const sub = [tc(t.category), TYPES[t.type] || t.type, t.card ? '••' + t.card : '', byDate ? t.time : parseD(t.date).getDate() + ' ' + MON[parseD(t.date).getMonth()]].filter(Boolean).map(esc).join(' · ');
    html += '<div class="tx' + (on ? ' on' : '') + '" data-id="' + esc(t.id) + '" role="button" tabindex="0"' + (selMode ? ' aria-pressed="' + on + '"' : '') + '><span class="ck" aria-hidden="true"></span>' + catIcon(t.category) + '<span class="m" dir="auto">' + esc(t.merchant || TYPES[t.type]) + '</span><span class="a num' + (inn ? ' in' : '') + '">' + (inn ? '+' : '−') + fmt(+t.amount, 2) + ' <small style="font-size:11px;color:var(--mute)">' + esc(t.currency) + '</small></span><span class="d">' + sub + (t.note ? ' · ✎' : '') + '</span><span class="d2">' + (t.currency !== 'SAR' ? '≈ SAR ' + fmt(sar(t)) : '') + '</span></div>';
  });
  if (open) html += '</div>';
  if (list.length > 800) html += '<p class="small mute">' + (LANG === 'ar' ? 'يُعرض أول 800. ضيّق الفلاتر لرؤية البقية.' : 'Showing the first 800. Narrow the filters to see the rest.') + '</p>';
  $('txList').innerHTML = html;
}
function setSel(on) { selMode = on; if (!on) SEL.clear(); renderHist(); }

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
  if (stmt <= 0.009) { st = 'idle'; label = tr('Nothing due'); }
  else if (outstanding <= 0.009) { st = 'ok'; label = tr('Paid'); }
  else if (daysLeft < 0) { st = 'bad'; label = trn(-daysLeft, 'Overdue {n} day', 'Overdue {n} days'); }
  else if (daysLeft <= 7) { st = 'soon'; label = daysLeft === 0 ? tr('Due today') : trn(daysLeft, 'Due in {n} day', 'Due in {n} days'); }
  else { st = 'idle'; label = trn(daysLeft, 'Due in {n} day', 'Due in {n} days'); }
  const nextStmt = dayIn(ls.getFullYear(), ls.getMonth() + 1, sd);
  const lim = +c.limit || 0; const used = outstanding + Math.max(0, current - paid * 0);
  return { ls, due, stmt, paid, outstanding, current, daysLeft, st, label, key, manual, nextStmt, util: lim ? (outstanding + current) / lim : null, charges };
}
const CARD_BG = ['linear-gradient(140deg,#1f2937,#0b0f19 60%,#1e3a8a)', 'linear-gradient(140deg,#0f766e,#064e3b 55%,#0b3b2e)', 'linear-gradient(140deg,#7c2d12,#3b0a0a 60%,#581c87)', 'linear-gradient(140deg,#334155,#0f172a 60%,#0e7490)'];
function renderCards() {
  const cards = [...S.cards.values()].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const known = new Set(cards.map(c => c.last4));
  const sugg = [...new Set([...S.txns.values()].filter(t => t.cardKind === 'credit' && t.card && !known.has(t.card)).map(t => t.card))];
  $('cardSuggest').innerHTML = sugg.map(l => '<div class="card row" style="justify-content:space-between;flex-wrap:nowrap"><span class="ic" style="background:#5b8cff24;color:#5b8cff">' + icon('card') + '</span><span style="flex:1">' + esc(tr('Credit card ••{n} appears in your messages.', { n: l })) + '</span><button class="btn sm pri" data-addcard="' + esc(l) + '" type="button">' + esc(tr('Set it up')) + '</button></div>').join('');
  if (!cards.length) { $('cardList').innerHTML = '<div class="card empty"><span class="ic" style="background:#5b8cff24;color:#5b8cff;margin:0 auto 10px">' + icon('card') + '</span><b>' + esc(tr('No cards yet.')) + '</b><p class="small mute" style="margin:6px 0 0">' + esc(tr('Add a credit card with its statement day and due day. You will see what is due, when, and get a warning a week before.')) + '</p></div>'; return; }
  $('cardList').innerHTML = cards.map((c, i) => {
    const s = cardState(c);
    const u = s.util != null ? Math.min(1, s.util) : null;
    const d = x => x.getDate() + ' ' + MON[x.getMonth()];
    return '<div class="ccard" style="background:' + CARD_BG[i % CARD_BG.length] + '"><div class="t"><span class="nm" dir="auto">' + esc(c.name || tr('Card')) + '</span><span class="status ' + s.st + '">' + esc(s.label) + '</span></div>' +
      '<div style="position:relative;z-index:1"><div class="sub">' + esc(tr('Left to pay')) + '</div><div class="bal num">SAR ' + fmt(s.outstanding, 2) + '</div></div>' +
      '<div class="t"><span class="no">•••• ' + esc(c.last4) + '</span><span class="sub">' + esc(tr('Due date')) + ' · ' + d(s.due) + '</span></div></div>' +
      '<div class="cinfo">' + (u != null ? '<div class="meter"><i style="width:' + (u * 100).toFixed(1) + '%;' + (u > 0.7 ? 'background:var(--bad)' : u > 0.3 ? 'background:var(--warn)' : '') + '"></i></div><div class="small mute">' + esc(tr('{p}% of SAR {n} limit used', { p: Math.round(s.util * 100), n: fmt(+c.limit) })) + '</div>' : '') +
      '<div class="kv"><div>' + esc(tr('Statement')) + '<b class="num">' + fmt(s.stmt) + '</b></div><div>' + esc(tr('Paid since')) + '<b class="num">' + fmt(s.paid) + '</b></div><div>' + esc(tr('New spend')) + '<b class="num">' + fmt(s.current) + '</b></div><div>' + esc(tr('Statement day')) + '<b>' + esc(c.stmtDay) + '</b></div><div>' + esc(tr('Next statement')) + '<b>' + d(s.nextStmt) + '</b></div><div>' + esc(tr('Payment due day')) + '<b>' + esc(c.dueDay) + '</b></div></div>' +
      '<div class="row" style="margin-top:14px">' + (s.outstanding > 0 ? '<button class="btn sm pri" data-pay="' + esc(c.id) + '" type="button">' + esc(tr('Mark SAR {n} paid', { n: fmt(s.outstanding) })) + '</button>' : '') + '<button class="btn sm ghost" data-editcard="' + esc(c.id) + '" type="button">' + esc(tr('Edit')) + '</button></div></div>';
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
  items.push({ k: 'income', name: tr('Log salary / income'), amount: +p.income || 0, type: 'salary', cat: 'Income' });
  (p.bills || []).filter(b => b.name).forEach(b => items.push({ k: 'bill_' + b.id, name: (LANG === 'ar' ? 'سداد ' : 'Pay ') + b.name, amount: +b.amount || 0, type: 'bill', cat: 'Bills & utilities', merchant: b.name }));
  items.push({ k: 'savings', name: tr('Transfer to savings'), amount: +p.savings || 0, type: 'transfer_out', cat: 'Savings' });
  items.push({ k: 'invest', name: tr('Transfer to investments'), amount: +p.invest || 0, type: 'transfer_out', cat: 'Investment' });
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
  $('planSub').textContent = tr('Every {d}: log your income, pay the bills, move money to savings and investments. Next payday: {n}.', { d: LANG === 'ar' ? ci.P : ci.P + ordinal(ci.P), n: ci.next.getDate() + ' ' + MON[ci.next.getMonth()] });
  $('planCycle').textContent = tr('Cycle starting {d}', { d: ci.start.getDate() + ' ' + MON[ci.start.getMonth()] + ' ' + ci.start.getFullYear() });
  $('planCount').textContent = tr('{a} of {b} done', { a: items.length - left, b: items.length });
  const pr = (items.length - left) / items.length;
  $('planRing').setAttribute('stroke-dasharray', (pr * 213.6).toFixed(1) + ' 214'); $('planPct').textContent = Math.round(pr * 100) + '%';
  $('planList').innerHTML = items.map(it => '<label class="chk"><input type="checkbox" data-chk="' + esc(it.k) + '"' + (it.done ? ' checked' : '') + (it.auto ? ' disabled' : '') + '><span class="t" dir="auto">' + esc(it.name) + (it.auto ? ' <span class="pill">' + esc(tr('found in messages')) + '</span>' : '') + '</span><span class="amt">' + (it.amount ? 'SAR ' + fmt(it.amount) : '<span class="small mute">set amount</span>') + '</span></label>').join('');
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
  const d = x => x.getDate() + ' ' + MON[x.getMonth()];
  S.cards.forEach(c => {
    const s = cardState(c), nm = (c.name || tr('Card')) + ' ••' + c.last4;
    if (s.st === 'bad') { cardWarn = true; out.push(['bad', 'card', tr('{n} is overdue', { n: nm }), tr('{n} was due on {d}. Pay it to avoid late fees.', { n: 'SAR ' + fmt(s.outstanding, 2), d: d(s.due) }), 'cards']); }
    else if (s.st === 'soon') { cardWarn = true; out.push(['', 'card', nm + ' · ' + s.label, tr('{n} to pay by {d}.', { n: 'SAR ' + fmt(s.outstanding, 2), d: d(s.due) }), 'cards']); }
    if (s.util != null && s.util > 0.8) out.push(['', 'pct', tr('{n} is at {p}% of its limit', { n: nm, p: Math.round(s.util * 100) }), tr('Consider paying part of it before the statement.'), 'cards']);
  });
  const ps = planStatus(); const td = today().getDate();
  let planWarn = false;
  if (ps.left && (td >= ps.ci.P || td <= 10)) { planWarn = true; out.push([td >= ps.ci.P && td <= ps.ci.P + 1 ? 'bad' : '', 'vault', tr('Payday tasks: {n} left', { n: ps.left }), ps.items.filter(i => !i.done).map(i => i.name).join(' · '), 'plan']); }
  else if (ps.ci.daysToNext <= 3 && ps.ci.daysToNext > 0) out.push(['ok', 'vault', trn(ps.ci.daysToNext, 'Payday in {n} day', 'Payday in {n} days'), tr('Income, bills, savings and investments are on the checklist.'), 'plan']);
  if (syncState === 'auth') out.unshift(['', 'swap', tr('Sign in again to sync'), tr('Your changes are kept on this phone until you sign in. Tap here.'), 'settings']);
  if (syncState === 'setup') out.unshift(['', 'swap', tr('Sync server is not set up yet'), syncMsg || tr('Finish the Cloudflare setup.'), 'settings']);
  $('alerts').innerHTML = out.map(a => '<a href="#' + a[4] + '" class="al ' + a[0] + '"><span class="ic">' + icon(a[1]) + '</span><span class="t"><b>' + esc(a[2]) + '</b><span class="small" dir="auto">' + esc(a[3]) + '</span></span></a>').join('');
  $('cardDot').hidden = !cardWarn; $('planDot').hidden = !planWarn;
}

function renderSettings() {
  const a = $('account');
  const ago = lastSync ? Math.max(0, Math.round((Date.now() - lastSync) / 60000)) : null;
  const line = { ok: ago ? tr('Synced {n} min ago', { n: ago }) : tr('Synced just now'), offline: tr('Offline — changes are kept and sent when you are back online.'), auth: tr('Your sign-in has expired. Sign in again to keep syncing.'), error: tr('Could not reach the server — retrying.'), setup: (syncMsg || tr('Finish the Cloudflare setup.')), local: tr('This copy of the app has no sync server — data stays on this phone.'), busy: tr('Syncing…') }[syncState] || '';
  a.innerHTML = (who ? '<p style="margin:0 0 6px">' + esc(tr('Signed in as')) + ' <b>' + esc(who) + '</b></p>' : '') + '<p class="small mute" style="margin:0 0 12px">' + esc(line) + (OUT.size ? ' · ' + esc(tr('{n} changes waiting', { n: OUT.size })) : '') + '</p>' +
    (API ? '<div class="row"><button class="btn sm pri" type="button" data-au="sync">' + esc(tr('Sync now')) + '</button>' + (syncState === 'auth' ? '<button class="btn sm" type="button" data-au="login">' + esc(tr('Sign in again')) + '</button>' : '') + '</div>' : '');
  if (!$('v-set').contains(document.activeElement)) $('fxRows').innerHTML = Object.keys(S.settings.fx).filter(c => c !== 'SAR').map(c => '<div><label for="fx_' + c + '">1 ' + c + ' =</label><input id="fx_' + c + '" data-fx="' + c + '" type="number" step="0.0001" inputmode="decimal" value="' + esc(S.settings.fx[c]) + '"></div>').join('');
  $('storeNote').textContent = tr('{n} transactions. Both phones keep a full offline copy; the server keeps the master copy.', { n: fmt(S.txns.size) });
  $('verLbl').textContent = VERSION;
  document.querySelectorAll('#langSeg [data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === LANG));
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
  if (v !== 'hist' && selMode) { selMode = false; SEL.clear(); }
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
  $('clearBtn').hidden = false;
  pending = parts.map(raw => { const p = P.parse(raw, { merchantMap: S.settings.merchantMap }); const t = fromParsed(p); t._conf = p.confidence; t._dateFound = p.dateFound; return t; });
  renderPending();
}
function renderPending() {
  const el = $('parsedList');
  if (!pending.length) { el.innerHTML = ''; return; }
  el.innerHTML = (pending.length > 1 ? '<div class="row" style="justify-content:space-between;margin-top:14px"><b>' + esc(tr('{n} messages read', { n: pending.length })) + '</b><button class="btn sm pri" id="saveAll" type="button">Save all</button></div>' : '') +
    pending.map((t, i) => {
      const dup = findDup(t); const bad = t.amount == null;
      return '<div class="parsed' + (bad || dup ? ' low' : '') + '"><div class="head"><span class="amt">' + (bad ? '<span class="mute" style="font-size:18px">No amount found</span>' : (t.dir === 'in' ? '+' : '−') + esc(t.currency) + ' ' + fmt(+t.amount, 2)) + '</span><span class="pill">' + esc(TYPES[t.type]) + '</span></div>' +
        '<div style="font-weight:600;margin-top:4px" dir="auto">' + esc(t.merchant || '—') + '</div><button type="button" class="chip on" data-pcat="' + i + '" style="margin:8px 0 4px"><i class="dot" style="background:' + catMeta(t.category)[0] + '"></i>' + esc(tc(t.category)) + ' ▾</button>' +
        '<div class="small mute">' + esc(dayName(t.day)) + ' ' + esc(t.date) + (t.time ? ' ' + esc(t.time) : '') + (t.card ? ' · ••' + esc(t.card) + (t.cardKind ? ' ' + esc(t.cardKind) : '') : '') + (t._dateFound ? '' : ' · date not in message, set to today') + '</div>' +
        (dup ? '<div class="small" style="color:var(--warn);margin-top:6px">Looks like a duplicate of an entry you already saved.</div>' : '') +
        '<details class="orig"><summary>Original message</summary><div class="raw" dir="auto">' + esc(t.raw) + '</div></details>' +
        '<div class="row" style="margin-top:10px">' + (bad ? '' : '<button class="btn sm pri" data-save="' + i + '" type="button">Save</button>') + '<button class="btn sm" data-edit="' + i + '" type="button">Edit</button>' + '<button class="btn sm ghost" data-drop="' + i + '" type="button">Discard</button></div></div>';
    }).join('');
}
function savePending(i) {
  const t = Object.assign({}, pending[i]); delete t._conf; delete t._dateFound;
  putTxn(t); pending.splice(i, 1); renderPending();
  if (!pending.length) $('sms').value = '';
  toast(tr('Saved') + ' · ' + (t.merchant || TYPES[t.type]) + ' · ' + t.currency + ' ' + fmt(+t.amount, 2));
}

// ---------- edit sheet ----------
function openSheet(html) { $('sheet').innerHTML = html; $('sheetBg').hidden = false; const f = $('sheet').querySelector('input,select,textarea'); if (f && matchMedia('(min-width:700px)').matches) f.focus(); }
function closeSheet() { $('sheetBg').hidden = true; $('sheet').innerHTML = ''; }
$('sheetBg').addEventListener('click', e => { if (e.target === $('sheetBg')) closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheetBg').hidden) closeSheet(); });

const CAT_ORDER = ['Groceries', 'Food & dining', 'Transport & fuel', 'Shopping', 'Bills & utilities', 'Subscriptions', 'Health', 'Kids & family', 'Home', 'Education', 'Entertainment', 'Travel', 'Charity', 'Cash', 'Transfers', 'Fees', 'Savings', 'Investment', 'Card payment', 'Income', 'Other'];
const catList = () => { const all = allCats(); return CAT_ORDER.filter(c => all.includes(c)).concat(all.filter(c => !CAT_ORDER.includes(c))); };
function catChips(sel) { return catList().map(c => '<button type="button" class="chip' + (c === sel ? ' on' : '') + '" data-cat="' + esc(c) + '" aria-pressed="' + (c === sel) + '"><i class="dot" style="background:' + catMeta(c)[0] + '"></i>' + esc(tc(c)) + '</button>').join('') + '<button type="button" class="chip" data-cat="__new">+ New</button>'; }
function txForm(t, ctx) {
  const opt = (arr, v) => arr.map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('');
  return '<div class="sheet-head"><h2>' + (ctx === 'new' ? 'Add transaction' : ctx === 'pending' ? 'Check before saving' : 'Edit transaction') + '</h2>' + (ctx === 'edit' ? '<button class="btn sm ghost" type="button" id="e_share">Share</button>' : '') + '</div><form id="txf">' +
    '<div class="grid2" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)"><div><label for="e_amt">Amount</label><input id="e_amt" type="number" step="0.01" inputmode="decimal" required value="' + esc(t.amount == null ? '' : t.amount) + '" style="font-size:22px;font-weight:700"></div><div><label for="e_cur">Currency</label><select id="e_cur">' + opt(CURS.map(c => [c, c]), t.currency || 'SAR') + '</select></div></div>' +
    '<label for="e_mer">Merchant / name</label><input id="e_mer" dir="auto" value="' + esc(t.merchant) + '">' +
    '<label>Category</label><div class="chips catpick" id="e_cats" role="group" aria-label="Category">' + catChips(t.category) + '</div><input type="hidden" id="e_cat" value="' + esc(t.category) + '">' +
    '<input id="e_newcat" placeholder="New category name" aria-label="New category name" hidden style="margin-top:8px">' +
    '<div class="grid2"><div><label for="e_type">Type</label><select id="e_type">' + opt(Object.entries(TYPES), t.type) + '</select></div><div><label for="e_date">Date</label><input id="e_date" type="date" required value="' + esc(t.date) + '"></div></div>' +
    '<details class="more"><summary>More details</summary><div class="grid2"><div><label for="e_time">Time</label><input id="e_time" type="time" value="' + esc(t.time) + '"></div><div><label for="e_card">Card last 4</label><input id="e_card" inputmode="numeric" maxlength="4" value="' + esc(t.card) + '"></div></div>' +
    '<label for="e_kind">Card kind</label><select id="e_kind">' + opt([['', '—'], ['credit', 'Credit'], ['mada', 'mada'], ['debit', 'Debit']], t.cardKind || '') + '</select>' +
    (t.raw ? '<label>Original message</label><div class="raw" dir="auto">' + esc(t.raw) + '</div>' : '') + '</details>' +
    '<label for="e_note">Note</label><input id="e_note" dir="auto" placeholder="Optional" value="' + esc(t.note) + '">' +
    '<div class="sheet-foot">' + (ctx === 'edit' ? '<button class="btn ghost danger" type="button" id="e_del">Delete</button>' : '<button class="btn ghost" type="button" data-close>Cancel</button>') + '<button class="btn pri" type="submit">Save</button></div></form>';
}
function editTx(t, ctx, onSave) {
  openSheet(txForm(t, ctx));
  const cat = $('e_cat');
  $('e_cats').addEventListener('click', e => { const c = e.target.closest('[data-cat]'); if (!c) return; cat.value = c.dataset.cat; $('e_cats').querySelectorAll('.chip').forEach(x => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c); }); $('e_newcat').hidden = cat.value !== '__new'; if (cat.value === '__new') $('e_newcat').focus(); });
  const cl = $('sheet').querySelector('[data-close]'); if (cl) cl.addEventListener('click', closeSheet);
  const del = $('e_del'); if (del) del.addEventListener('click', () => { closeSheet(); deleteWithUndo([t.id]); });
  const shb = $('e_share'); if (shb) shb.addEventListener('click', () => shareText(txText(t), 'Transaction'));
  $('txf').addEventListener('submit', e => {
    e.preventDefault();
    const amt = parseFloat($('e_amt').value); if (!isFinite(amt) || amt <= 0) { $('e_amt').focus(); return; }
    let category = cat.value || 'Other'; if (category === '__new') { category = $('e_newcat').value.trim() || 'Other'; if (!allCats().includes(category)) { S.settings.cats.push(category); putSettings(); } }
    const n = Object.assign({}, t, {
      amount: amt, currency: $('e_cur').value, merchant: $('e_mer').value.trim(), type: $('e_type').value, category,
      date: $('e_date').value, time: $('e_time').value, card: $('e_card').value.replace(/\D/g, '').slice(0, 4), cardKind: $('e_kind').value, note: $('e_note').value.trim()
    });
    n.dir = P.INCOMING.has(n.type) ? 'in' : 'out'; n.day = DAYS_EN[parseD(n.date).getDay()];
    const mk = n.merchant.toLowerCase();
    let changedMap = false;
    if (mk && category !== t.category) { S.settings.merchantMap[mk] = category; changedMap = true; }
    closeSheet(); onSave(n);
    if (changedMap) {
      putSettings();
      const others = [...S.txns.values()].filter(x => x.id !== n.id && (x.merchant || '').toLowerCase() === mk && x.category !== category);
      others.forEach(x => putTxn(Object.assign({}, x, { category })));
      toast(tr('“{m}” will be {c} from now on', { m: n.merchant, c: tc(category) }));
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

// ---------- share & export ----------
const pctOf = (v, t) => t ? Math.round(v / t * 100) + '%' : '';
function txText(t) {
  return (t.dir === 'in' ? '+' : '−') + t.currency + ' ' + fmt(+t.amount, 2) + ' · ' + (t.merchant || TYPES[t.type]) + '\n' + t.category + ' · ' + (TYPES[t.type] || t.type) + '\n' + t.day + ' ' + t.date + (t.time ? ' ' + t.time : '') + (t.card ? ' · card ••' + t.card : '') + (t.note ? '\nNote: ' + t.note : '');
}
function scopeOf(useSel) {
  if (useSel && SEL.size) { const list = sortList([...SEL].map(id => S.txns.get(id)).filter(Boolean)); return { list, title: list.length + ' selected transaction' + (list.length === 1 ? '' : 's'), period: '', filters: '' }; }
  const d = describeFilters(); return { list: sortList(filtered(false)), title: tr('Expense tracker') + ' · ' + d.period, period: d.period, filters: d.filters };
}
function breakdown(list) {
  const s = sumUp(list), cat = {}, mer = {};
  list.forEach(t => { const v = spendVal(t); if (v > 0) { cat[t.category] = (cat[t.category] || 0) + v; mer[t.merchant || '—'] = (mer[t.merchant || '—'] || 0) + v; } });
  return { s, cats: Object.entries(cat).sort((a, b) => b[1] - a[1]), mers: Object.entries(mer).sort((a, b) => b[1] - a[1]) };
}
function summaryText(sc) {
  const { s, cats, mers } = breakdown(sc.list);
  const L = [sc.title];
  if (sc.filters) L.push('Filters: ' + sc.filters);
  L.push('', tr('Spent') + ': SAR ' + fmt(s.sp) + '   ' + tr('Income') + ': SAR ' + fmt(s.inc), tr('Net') + ': ' + (s.inc - s.sp < 0 ? '−' : '') + 'SAR ' + fmt(Math.abs(s.inc - s.sp)) + (s.sav ? '   ' + tr('Saved & invested') + ': SAR ' + fmt(s.sav) : ''), tr('Transactions') + ': ' + s.n);
  if (cats.length) { L.push('', tr('Top categories')); cats.slice(0, 6).forEach(([c, v]) => L.push('• ' + tc(c) + ' — SAR ' + fmt(v) + ' (' + pctOf(v, s.sp) + ')')); }
  if (mers.length) { L.push('', tr('Top merchants')); mers.slice(0, 5).forEach(([m, v]) => L.push('• ' + m + ' — SAR ' + fmt(v))); }
  if (sc.list.length <= 15) { L.push('', tr('Transactions')); sc.list.forEach(t => L.push('• ' + t.date + ' ' + (t.merchant || TYPES[t.type]) + ' ' + (t.dir === 'in' ? '+' : '−') + t.currency + ' ' + fmt(+t.amount, 2))); }
  return L.join('\n');
}
async function shareText(text, title) {
  try { if (navigator.share) { await navigator.share({ title, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Copied — paste it anywhere'); } catch (e) { showText(title, text); }
}
async function shareFile(filename, data, mime, mode) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  if (mode !== 'save') {
    try { const file = new File([blob], filename, { type: mime }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return; } }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  if (mode !== 'save') toast('Saved to your downloads');
}
const fileStem = sc => 'expenses-' + (sc.period ? sc.period.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() : ymd(today()));
function csvFor(list) {
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [['Date', 'Day', 'Time', 'Merchant', 'Category', 'Type', 'Direction', 'Amount', 'Currency', 'Amount SAR', 'Card', 'Card kind', 'Note', 'Original message']];
  list.forEach(t => rows.push([t.date, t.day, t.time, t.merchant, t.category, TYPES[t.type] || t.type, t.dir === 'in' ? 'In' : 'Out', t.amount, t.currency, sar(t).toFixed(2), t.card, t.cardKind, t.note, t.raw]));
  return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
}
// A shareable picture of the summary (1080×1350, Instagram/WhatsApp friendly)
async function summaryImage(sc) {
  const { s, cats } = breakdown(sc.list);
  try { await document.fonts.ready; } catch (e) {}
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.direction = 'ltr';
  const F1 = '"Space Grotesk", Inter, system-ui, sans-serif', F2 = 'Inter, "IBM Plex Sans Arabic", system-ui, sans-serif';
  g.fillStyle = '#07080b'; g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, W, 470); gr.addColorStop(0, '#13c08a'); gr.addColorStop(.5, '#0c8f72'); gr.addColorStop(1, '#123b8a');
  g.fillStyle = gr; g.beginPath(); if (g.roundRect) g.roundRect(36, 36, W - 72, 430, 48); else g.rect(36, 36, W - 72, 430); g.fill();
  g.fillStyle = '#ffffff'; g.font = '600 34px ' + F2; g.fillText(sc.period || sc.title, 84, 120);
  g.font = '600 30px ' + F2; g.globalAlpha = .8; g.fillText(tr('Spent'), 84, 205); g.fillText(tr('Income'), 600, 205); g.globalAlpha = 1;
  g.font = '800 92px ' + F1; g.fillText('SAR ' + fmt(s.sp), 84, 300);
  g.font = '700 56px ' + F1; g.fillText('SAR ' + fmt(s.inc), 600, 290);
  g.font = '600 30px ' + F2; g.fillText(trn(s.n, '{n} transaction', '{n} transactions') + ' · ' + tr('Net') + ' ' + (s.inc - s.sp < 0 ? '−' : '') + 'SAR ' + fmt(Math.abs(s.inc - s.sp)), 84, 410);
  g.fillStyle = '#f4f5f7'; g.font = '800 40px ' + F1; g.fillText(tr('Where it went'), 72, 560);
  const top = cats.slice(0, 7), mx = Math.max(1, ...top.map(x => x[1]));
  top.forEach(([cName, v], i) => {
    const y = 630 + i * 92;
    g.fillStyle = '#f4f5f7'; g.font = '600 32px ' + F2; g.fillText(tc(cName), 72, y);
    g.textAlign = 'right'; g.font = '700 32px ' + F1; g.fillText('SAR ' + fmt(v) + '  ' + pctOf(v, s.sp), W - 72, y); g.textAlign = 'left';
    g.fillStyle = '#20242e'; g.fillRect(72, y + 18, W - 144, 16);
    g.fillStyle = catMeta(cName)[0]; g.fillRect(72, y + 18, Math.max(8, (W - 144) * v / mx), 16);
  });
  if (!top.length) { g.fillStyle = '#9c9c9c'; g.font = '500 32px ' + F2; g.fillText(tr('No spending in this period.'), 72, 640); }
  g.fillStyle = '#9c9c9c'; g.font = '500 26px ' + F2; g.fillText((sc.filters ? tr('Filters') + ': ' + sc.filters + ' · ' : '') + tr('Expense tracker'), 72, H - 60);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
// Printable report → the phone's print screen can save it as PDF or share it
function buildReport(sc) {
  const { s, cats, mers } = breakdown(sc.list);
  const row = cells => '<tr>' + cells.map(x => '<td>' + x + '</td>').join('') + '</tr>';
  $('report').innerHTML = '<h1>' + esc(sc.title) + '</h1><p class="rp-sub">' + (sc.filters ? 'Filters: ' + esc(sc.filters) + ' · ' : '') + 'Generated ' + esc(ymd(today())) + '</p>' +
    '<div class="rp-kpis"><div><span>' + tr('Spent') + '</span><b>SAR ' + fmt(s.sp, 2) + '</b></div><div><span>' + tr('Income') + '</span><b>SAR ' + fmt(s.inc, 2) + '</b></div><div><span>' + tr('Net') + '</span><b>' + (s.inc - s.sp < 0 ? '−' : '') + 'SAR ' + fmt(Math.abs(s.inc - s.sp), 2) + '</b></div><div><span>' + tr('Transactions') + '</span><b>' + s.n + '</b></div></div>' +
    (cats.length ? '<h2>' + tr('By category') + '</h2><table><thead><tr><th>' + tr('Category') + '</th><th class="r">SAR</th><th class="r">%</th></tr></thead><tbody>' + cats.map(([c, v]) => row([esc(tc(c)), '<span class="r">' + fmt(v, 2) + '</span>', '<span class="r">' + pctOf(v, s.sp) + '</span>'])).join('') + '</tbody></table>' : '') +
    (mers.length ? '<h2>' + tr('Top merchants') + '</h2><table><thead><tr><th>' + tr('Merchant / name') + '</th><th class="r">SAR</th></tr></thead><tbody>' + mers.slice(0, 10).map(([m, v]) => row(['<span dir="auto">' + esc(m) + '</span>', '<span class="r">' + fmt(v, 2) + '</span>'])).join('') + '</tbody></table>' : '') +
    '<h2>' + tr('Transactions') + '</h2><table><thead><tr><th>' + tr('Date') + '</th><th>' + tr('Merchant / name') + '</th><th>' + tr('Category') + '</th><th class="r">' + tr('Amount') + '</th></tr></thead><tbody>' + sc.list.map(t => row([esc(t.date), '<span dir="auto">' + esc(t.merchant || TYPES[t.type]) + '</span>', esc(tc(t.category)), '<span class="r">' + (t.dir === 'in' ? '+' : '−') + esc(t.currency) + ' ' + fmt(+t.amount, 2) + '</span>'])).join('') + '</tbody></table>';
}
function openShare(useSel) {
  const sc = scopeOf(useSel);
  if (!sc.list.length) { toast('Nothing to share — widen the period or filters.'); return; }
  const IC = { text: 'text', img: 'image', pdf: 'doc', csv: 'grid' };
  const item = (id, title, sub, btns) => '<div class="share-it"><span class="ic">' + icon(IC[id]) + '</span><div><b>' + esc(tr(title)) + '</b><span>' + esc(tr(sub)) + '</span></div><div class="row">' + btns + '</div></div>';
  openSheet('<div class="sheet-head"><h2>Share &amp; export</h2></div><p class="small mute" style="margin:-6px 0 10px" dir="auto">' + esc(sc.title) + ' · ' + esc(trn(sc.list.length, '{n} transaction', '{n} transactions')) + (sc.filters ? ' · ' + esc(sc.filters) : '') + '</p>' +
    item('text', 'Summary as text', 'Totals, top categories and merchants — for WhatsApp, email, notes', '<button class="btn sm pri" data-x="text">Share</button><button class="btn sm ghost" data-x="copy">Copy</button>') +
    item('img', 'Summary picture', 'A clean image card of where the money went', '<button class="btn sm pri" data-x="img">Share</button><button class="btn sm ghost" data-x="imgsave">Save</button>') +
    item('pdf', 'PDF report', 'Full report with tables — use Save as PDF or Share on the print screen', '<button class="btn sm pri" data-x="pdf">Create</button>') +
    item('csv', 'Spreadsheet (CSV)', 'Every transaction, opens in Excel, Numbers and Google Sheets', '<button class="btn sm pri" data-x="csv">Share</button><button class="btn sm ghost" data-x="csvsave">Save</button>') +
    '<div class="sheet-foot"><button class="btn ghost" type="button" data-close>Close</button></div>');
  $('sheet').addEventListener('click', async e => {
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    const b = e.target.closest('[data-x]'); if (!b) return;
    const x = b.dataset.x; const stem = fileStem(sc);
    if (x === 'text') shareText(summaryText(sc), sc.title);
    if (x === 'copy') { try { await navigator.clipboard.writeText(summaryText(sc)); toast('Copied'); } catch (err) { showText(sc.title, summaryText(sc)); } }
    if (x === 'img' || x === 'imgsave') { b.disabled = true; const blob = await summaryImage(sc); b.disabled = false; shareFile(stem + '.png', blob, 'image/png', x === 'imgsave' ? 'save' : 'share'); }
    if (x === 'csv' || x === 'csvsave') shareFile(stem + '.csv', csvFor(sc.list), 'text/csv', x === 'csvsave' ? 'save' : 'share');
    if (x === 'pdf') { buildReport(sc); closeSheet(); setTimeout(() => { try { window.print(); } catch (err) { toast('Printing is not available here.'); } }, 150); }
  });
}
// Delete with undo
let undoBuf = null;
function deleteWithUndo(ids) {
  const items = ids.map(id => S.txns.get(id)).filter(Boolean); if (!items.length) return;
  applyChanges(items.map(t => ['txns', t.id, null])); renderAll();
  undoBuf = items;
  toast(items.length === 1 ? tr('Deleted') : tr('{n} deleted', { n: items.length }), tr('Undo'), () => { if (undoBuf) { applyChanges(undoBuf.map(t => ['txns', t.id, t])); undoBuf = null; renderAll(); } }, 6000);
}
function bulkCategory() {
  const ids = [...SEL]; if (!ids.length) return;
  openSheet('<div class="sheet-head"><h2>Set category</h2></div><p class="small mute" style="margin:-6px 0 10px">For ' + ids.length + ' selected transaction' + (ids.length === 1 ? '' : 's') + '</p><div class="chips catpick" id="bulkCats">' + catChips('') + '</div><input id="bulkNew" placeholder="New category name" aria-label="New category name" hidden style="margin-top:10px"><div class="sheet-foot"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn pri" type="button" id="bulkApply" disabled>Apply</button></div>');
  let pick = '';
  $('sheet').addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    const c = e.target.closest('[data-cat]');
    if (c) { pick = c.dataset.cat; $('bulkCats').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); $('bulkNew').hidden = pick !== '__new'; $('bulkApply').disabled = false; return; }
    if (e.target.closest('#bulkApply')) {
      let cat = pick === '__new' ? ($('bulkNew').value.trim() || 'Other') : pick;
      if (pick === '__new' && !allCats().includes(cat)) { S.settings.cats.push(cat); putSettings(); }
      applyChanges(ids.map(id => S.txns.get(id)).filter(Boolean).map(t => ['txns', t.id, Object.assign({}, t, { category: cat })]));
      closeSheet(); setSel(false); renderAll(); toast(tr('{n} moved to {c}', { n: ids.length, c: tc(cat) }));
    }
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
function showText(filename, data) {
  openSheet('<h2>' + esc(filename) + '</h2><p class="small mute">Downloads are not available in this view. Copy the text below instead.</p><textarea id="copyTxt" style="min-height:220px;font-size:13px" readonly>' + esc(data) + '</textarea><div class="row" style="margin-top:10px"><button class="btn pri" id="copyBtn" type="button">Copy</button><button class="btn ghost" type="button" data-close>Close</button></div>');
  $('sheet').querySelector('[data-close]').addEventListener('click', closeSheet);
  $('copyBtn').addEventListener('click', async () => { try { await navigator.clipboard.writeText(data); toast('Copied'); } catch (e) { $('copyTxt').select(); toast('Select all and copy'); } });
}

// ---------- toast & tooltip ----------
let tt; function toast(m, label, fn, ms) {
  const e = $('toast'); e.innerHTML = ''; const sp = document.createElement('span'); sp.textContent = tr(m); e.appendChild(sp);
  if (label) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { e.style.display = 'none'; fn(); }; e.appendChild(b); }
  e.style.display = 'flex'; clearTimeout(tt); tt = setTimeout(() => e.style.display = 'none', ms || 2600);
}
const tip = $('tip');
$('trend').addEventListener('pointermove', e => {
  const i = e.target.dataset && e.target.dataset.i; if (i == null) { tip.style.display = 'none'; return; }
  const d = trendData[+i]; const dt = d.unit === 'month' ? MON[+d.k.slice(5) - 1] + ' ' + d.k.slice(0, 4) : (d.unit === 'week' ? 'Week of ' : DAYS[parseD(d.k).getDay()] + ' ') + parseD(d.k).getDate() + ' ' + MON[parseD(d.k).getMonth()];
  tip.textContent = dt + ': SAR ' + fmt(d.v); tip.style.display = 'block';
  tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 10) + 'px'; tip.style.top = (e.clientY - 40) + 'px';
});
$('trend').addEventListener('pointerleave', () => tip.style.display = 'none');
$('trend').addEventListener('click', e => { const i = e.target.dataset && e.target.dataset.i; if (i == null) return; const d = trendData[+i]; if (d.unit === 'day') { F.range = 'custom'; F.from = F.to = d.k; saveF(); location.hash = 'history'; } });
const ro = new ResizeObserver(() => { if (currentView() === 'dash') drawTrend(); }); ro.observe($('trend'));

// ---------- events ----------
$('readBtn').addEventListener('click', () => { if ($('sms').value.trim()) readSms(); else $('sms').focus(); });
$('pasteBtn').addEventListener('click', async () => {
  try { const t = await navigator.clipboard.readText(); if (t && t.trim()) { $('sms').value = t; readSms(); return; } toast('Clipboard is empty — copy the bank SMS first'); }
  catch (e) { $('sms').focus(); toast('Long-press the box and tap Paste'); }
});
$('clearBtn').addEventListener('click', () => { $('sms').value = ''; pending = []; renderPending(); $('sms').focus(); });
$('sms').addEventListener('input', () => { $('clearBtn').hidden = !$('sms').value; });
$('sms').addEventListener('paste', () => setTimeout(() => { $('clearBtn').hidden = false; readSms(); }, 50));
$('manualBtn').addEventListener('click', () => {
  const t = { id: uid(), amount: null, currency: 'SAR', merchant: '', type: 'purchase', dir: 'out', category: 'Other', card: '', cardKind: '', date: ymd(today()), time: '', day: DAYS_EN[today().getDay()], raw: '', note: '', created: Date.now() };
  editTx(t, 'new', n => { putTxn(n); toast('Saved'); });
});
$('parsedList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'saveAll') { const ok = pending.filter(t => t.amount != null); pending = pending.filter(t => t.amount == null); ok.forEach(t => { delete t._conf; delete t._dateFound; }); applyChanges(ok.map(t => ['txns', t.id, t])); renderAll(); renderPending(); if (!pending.length) { $('sms').value = ''; $('clearBtn').hidden = true; } toast(tr('{n} saved', { n: ok.length })); return; }
  if (b.dataset.pcat != null) {
    const i = +b.dataset.pcat;
    openSheet('<div class="sheet-head"><h2>Category</h2></div><div class="chips catpick" id="pcats">' + catChips(pending[i].category).replace('<button type="button" class="chip" data-cat="__new">+ New</button>', '') + '</div>');
    $('pcats').addEventListener('click', ev => { const c = ev.target.closest('[data-cat]'); if (!c) return; pending[i].category = c.dataset.cat; const mk = (pending[i].merchant || '').toLowerCase(); if (mk && c.dataset.cat !== 'Other') { S.settings.merchantMap[mk] = c.dataset.cat; putSettings(); } closeSheet(); renderPending(); });
    return;
  }
  const i = +(b.dataset.save ?? b.dataset.edit ?? b.dataset.drop);
  if (b.dataset.save != null) savePending(i);
  else if (b.dataset.edit != null) editTx(pending[i], 'pending', n => { pending[i] = n; savePending(i); });
  else if (b.dataset.drop != null) { pending.splice(i, 1); renderPending(); }
});
// toolbar: period, search, filters, share
$('periods').addEventListener('click', e => { const b = e.target.closest('[data-range]'); if (!b) return; F.range = b.dataset.range; if (F.range === 'custom' && !F.from) { const [a, c] = rangeDates('this'); F.from = ymd(a); F.to = ymd(today()); } saveF(); renderAll(); b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); });
['fFrom', 'fTo'].forEach(id => $(id).addEventListener('change', () => { F[id === 'fFrom' ? 'from' : 'to'] = $(id).value; saveF(); renderAll(); }));
let qT; $('fQ').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => { F.q = $('fQ').value; saveF(); renderAll(); }, 250); });
$('filterBtn').addEventListener('click', openFilters);
$('shareBtn').addEventListener('click', () => openShare(false));
$('activeChips').addEventListener('click', e => { const b = e.target.closest('[data-clear]'); if (b) clearFilter(b.dataset.clear, b.dataset.v); });
$('fSort').addEventListener('change', () => setF('sort', $('fSort').value));
$('selBtn').addEventListener('click', () => setSel(!selMode));
$('selAll').addEventListener('click', () => { const list = filtered(false); const all = list.every(t => SEL.has(t.id)); list.forEach(t => all ? SEL.delete(t.id) : SEL.add(t.id)); renderHist(); });
$('bulkBar').addEventListener('click', e => {
  const b = e.target.closest('[data-bulk]'); if (!b) return;
  if (!SEL.size && b.dataset.bulk !== 'cancel') { toast('Tap transactions to select them first'); return; }
  const k = b.dataset.bulk;
  if (k === 'cat') bulkCategory();
  if (k === 'share') openShare(true);
  if (k === 'del') { const ids = [...SEL]; setSel(false); deleteWithUndo(ids); }
  if (k === 'cancel') setSel(false);
});
const pick = (el, fn) => { el.addEventListener('click', e => { const r = e.target.closest('[data-k]'); if (r) fn(r.dataset.k); }); el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.k) { e.preventDefault(); fn(e.target.dataset.k); } }); };
pick($('byCat'), k => setF('cats', F.cats.includes(k) ? F.cats.filter(x => x !== k) : F.cats.concat(k)));
pick($('byMer'), k => { F.q = k === '—' ? '' : k; saveF(); location.hash = 'history'; });
const openTx = e => { const r = e.target.closest('.tx'); if (!r) return; const id = r.dataset.id;
  if (selMode) { SEL.has(id) ? SEL.delete(id) : SEL.add(id); renderHist(); return; }
  const t = S.txns.get(id); if (t) editTx(t, 'edit', n => { putTxn(n); toast('Updated'); }); };
let lpT = null; $('txList').addEventListener('pointerdown', e => { const r = e.target.closest('.tx'); if (!r || selMode) return; lpT = setTimeout(() => { lpT = 'fired'; SEL.add(r.dataset.id); setSel(true); }, 550); });
['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach(ev => $('txList').addEventListener(ev, () => { if (lpT && lpT !== 'fired') clearTimeout(lpT); }, true));
$('txList').addEventListener('click', e => { if (lpT === 'fired') { lpT = null; e.stopImmediatePropagation(); } }, true);
$('txList').addEventListener('click', openTx);
$('txList').addEventListener('keydown', e => { if (e.key === 'Enter') openTx(e); });
$('addCardBtn').addEventListener('click', () => editCard({}));
$('icsBtn').addEventListener('click', () => shareFile('expense-reminders.ics', icsText(), 'text/calendar'));
$('v-cards').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.addcard) editCard({ last4: b.dataset.addcard });
  if (b.dataset.editcard) editCard(S.cards.get(b.dataset.editcard));
  if (b.dataset.pay) {
    const c = S.cards.get(b.dataset.pay); const s = cardState(c);
    putTxn({ id: uid(), amount: Math.round(s.outstanding * 100) / 100, currency: 'SAR', merchant: c.name || 'Credit card', type: 'cc_payment', dir: 'out', category: 'Card payment', card: c.last4, cardKind: 'credit', date: ymd(today()), time: '', day: DAYS_EN[today().getDay()], raw: '', note: 'Marked paid in app', created: Date.now() });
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
      putTxn({ id: txId, amount: it.amount, currency: 'SAR', merchant: it.merchant || it.name.replace(/^(Log|Pay|Transfer to) /, ''), type: it.type, dir: P.INCOMING.has(it.type) ? 'in' : 'out', category: it.cat, card: '', cardKind: '', date: ymd(today()), time: '', day: DAYS_EN[today().getDay()], raw: '', note: 'Payday checklist', created: Date.now() });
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
$('backupBtn').addEventListener('click', () => shareFile('expense-backup-' + ymd(today()) + '.json', JSON.stringify({ app: 'expense-tracker', v: 1, exported: new Date().toISOString(), txns: [...S.txns.values()], cards: [...S.cards.values()], checks: [...S.checks.entries()], settings: S.settings }, null, 1), 'application/json'));
$('restoreFile').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.txns)) throw new Error('bad');
    const newT = d.txns.filter(t => t && t.id && !S.txns.has(t.id));
    const list = newT.map(t => ['txns', t.id, t]);
    (d.cards || []).filter(c => c && c.id).forEach(c => list.push(['cards', c.id, c]));
    (d.checks || []).filter(x => Array.isArray(x)).forEach(([k, v]) => list.push(['checks', k, v]));
    if (d.settings) { const m = mergeSettings(d.settings); m.merchantMap = Object.assign({}, m.merchantMap, S.settings.merchantMap); list.push(['meta', 'settings', m]); }
    await applyChanges(list); renderAll(); toast(tr('Restored · {n} new transactions', { n: newT.length }));
  } catch (err) { toast('That file is not an expense tracker backup.'); }
  e.target.value = '';
});
$('wipeBtn').addEventListener('click', () => {
  const b = $('wipeBtn'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete everything'; return; }
  const list = [...S.txns.keys()].map(id => ['txns', id, null]).concat([...S.cards.keys()].map(id => ['cards', id, null]), [...S.checks.keys()].map(id => ['checks', id, null]), [['meta', 'settings', DEF_SETTINGS()]]);
  applyChanges(list); b.textContent = 'Delete all data'; delete b.dataset.sure; renderAll(); toast('All data deleted');
});

// ---------- language & update ----------
$('langBtn').textContent = LANG === 'ar' ? 'EN' : 'ع';
$('langBtn').addEventListener('click', () => setLang(LANG === 'ar' ? 'en' : 'ar'));
$('langSeg').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== LANG) setLang(b.dataset.lang); });
$('updBtn').addEventListener('click', async () => {
  toast('Checking for updates…');
  try { const regs = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : []; await Promise.all(regs.map(r => r.unregister())); if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) {}
  setTimeout(() => location.reload(), 400);
});

// ---------- boot ----------
applyLang();
trNode(document.body);
new MutationObserver(ms => { if (LANG === 'ar') ms.forEach(m => m.addedNodes.forEach(trNode)); }).observe(document.body, { childList: true, subtree: true });
$('account').addEventListener('click', e => { const b = e.target.closest('[data-au]'); if (!b) return; if (b.dataset.au === 'login') location.reload(); else syncNow(); });
(async () => {
  await loadStore();
  // Android "Share" → Expenses sends the SMS text here
  const q = new URLSearchParams(location.search); const shared = [q.get('text'), q.get('title')].filter(Boolean).join('\n');
  if (shared) { history.replaceState(null, '', location.pathname + '#add'); $('sms').value = shared; }
  showView();
  if (shared) readSms();
  if (API) { setSync('busy'); syncNow(); } else setSync('local');
  addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
})();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
