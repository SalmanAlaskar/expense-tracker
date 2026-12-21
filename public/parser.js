// Bank SMS parser — Arabic and English messages from Saudi and Gulf banks.
// Exposes window.SmsParser (browser) or module.exports (node tests).
(function (root) {
  const AR_DIG = '٠١٢٣٤٥٦٧٨٩', FA_DIG = '۰۱۲۳۴۵۶۷۸۹';
  function norm(s) {
    return String(s || '')
      .replace(/[٠-٩]/g, d => AR_DIG.indexOf(d))
      .replace(/[۰-۹]/g, d => FA_DIG.indexOf(d))
      .replace(/٫/g, '.').replace(/٬/g, ',').replace(/،/g, ',')
      .replace(/[\u200e\u200f\u202a-\u202e\u00a0]/g, ' ')
      .replace(/\r/g, '');
  }

  const CUR = {
    SAR: ['SAR', 'SR', 'ر.س', 'ر س', 'رس', 'ريال سعودي', 'ريال', 'ر.س.'],
    USD: ['USD', 'US$', '$', 'دولار امريكي', 'دولار أمريكي', 'دولار'],
    EUR: ['EUR', '€', 'يورو'],
    GBP: ['GBP', '£', 'جنيه استرليني'],
    AED: ['AED', 'درهم اماراتي', 'درهم'],
    KWD: ['KWD', 'دينار كويتي'], BHD: ['BHD', 'دينار بحريني'],
    QAR: ['QAR', 'ريال قطري'], OMR: ['OMR', 'ريال عماني'],
    EGP: ['EGP', 'جنيه مصري'], JOD: ['JOD', 'دينار اردني'],
    TRY: ['TRY', 'TL'], INR: ['INR'], JPY: ['JPY'], CNY: ['CNY'], CHF: ['CHF'], CAD: ['CAD'], AUD: ['AUD'], MYR: ['MYR'], THB: ['THB'], IDR: ['IDR'], PKR: ['PKR'], MAD: ['MAD']
  };
  const tokens = [];
  for (const [code, list] of Object.entries(CUR)) for (const t of list) tokens.push([t, code]);
  // Foreign rial names must win over plain "ريال"
  tokens.sort((a, b) => b[0].length - a[0].length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const curAlt = tokens.map(t => esc(t[0])).join('|');
  const NUM = '([0-9]{1,3}(?:,[0-9]{3})+(?:\\.[0-9]+)?|[0-9]+(?:\\.[0-9]+)?)';
  const reCurNum = new RegExp('(' + curAlt + ')\\s*[:：]?\\s*' + NUM, 'i');
  const reNumCur = new RegExp(NUM + '\\s*(' + curAlt + ')(?![A-Za-z])', 'i');
  function curCode(tok) {
    const t = tok.toLowerCase();
    const hit = tokens.find(x => x[0].toLowerCase() === t);
    return hit ? hit[1] : 'SAR';
  }
  const toNum = s => parseFloat(String(s).replace(/,/g, ''));

  const AMT_KEY = /مبلغ|بمبلغ|المبلغ|قيمة|amount|amt|value|price/i;
  const BAL_KEY = /رصيد|الرصيد|balance|bal\b|avail|المتاح|متاح|الحد|limit|المتبقي|remaining|outstanding|مستحق|due/i;

  function findAmount(lines) {
    const tryLine = l => {
      // a line can say "Amount: USD 10.00 (SAR 37.50)" — the first match is the charged amount
      let m = l.match(reCurNum), n = l.match(reNumCur);
      let best = null;
      if (m) best = { i: m.index, amount: toNum(m[2]), currency: curCode(m[1]) };
      if (n && (!best || n.index < best.i)) best = { i: n.index, amount: toNum(n[1]), currency: curCode(n[2]) };
      return best;
    };
    // 1) lines with an amount keyword and no balance keyword
    for (const l of lines) if (AMT_KEY.test(l) && !BAL_KEY.test(l)) { const r = tryLine(l); if (r) return r; }
    // 2) any line without a balance keyword
    for (const l of lines) if (!BAL_KEY.test(l)) { const r = tryLine(l); if (r) return r; }
    // 3) amount keyword with a bare number => SAR
    for (const l of lines) if (AMT_KEY.test(l) && !BAL_KEY.test(l)) {
      const m = l.replace(/\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/g, '').match(new RegExp(NUM));
      if (m) return { amount: toNum(m[1]), currency: 'SAR' };
    }
    // 4) last resort: inline "SAR 12" anywhere, even a balance-ish line
    for (const l of lines) { const r = tryLine(l); if (r) return r; }
    return null;
  }

  const MER_KEYS = [
    /^(?:لدى|عند|التاجر|المتجر|اسم التاجر|merchant|at|store|shop|في متجر)\s*[:：\-]?\s*(.+)$/i,
    /^(?:إلى|الى|لـ|المستفيد|اسم المستفيد|to|beneficiary|benef|recipient|payee|المفوتر|biller|الجهة|service)\s*[:：\-]?\s*(.+)$/i,
    /^(?:من|from|sender|المرسل|المحول)\s*[:：\-]?\s*(.+)$/i
  ];
  const NOT_MERCHANT = /^(?:\*|\d{2,}|حساب|account|acc\b|بطاقة|card|iban|sa\d)/i;
  function cleanMerchant(v) {
    return v.replace(/\s*(?:في|on|بتاريخ|date|at)\s*[:：]?\s*\d.*$/i, '')
      .replace(/[;|,]+\s*$/, '').replace(/\s{2,}/g, ' ').trim().slice(0, 60);
  }
  function findMerchant(lines, text) {
    for (const re of MER_KEYS) {
      for (const l of lines) {
        const m = l.trim().match(re);
        if (m) {
          const v = cleanMerchant(m[1]);
          if (v && !NOT_MERCHANT.test(v) && !/^[\d\s.,:\/-]+$/.test(v)) return v;
        }
      }
    }
    // inline English: "... at STARBUCKS on 12/12"
    let m = text.match(/\b(?:at|from|to)\s+([A-Za-z0-9][A-Za-z0-9 &'._\-]{1,40}?)(?=\s+(?:on|in|using|via|with|card|date)\b|[,.;\n]|$)/i);
    if (m && !NOT_MERCHANT.test(m[1])) return m[1].trim();
    m = text.match(/(?:لدى|عند)\s+([^\n,؛;]{2,40}?)(?=\s+(?:في|بتاريخ|ب)\b|[\n,؛;]|$)/);
    if (m) return cleanMerchant(m[1]);
    return '';
  }

  function findCard(text) {
    let last4 = '';
    let m = text.match(/(?:بطاقة|البطاقة|card|by|بواسطة|الحساب|حساب|account|acc|a\/c|مدى)[^\d\n]{0,25}?[*xX#]*\s*(\d{4})(?!\d)/i);
    if (m) last4 = m[1];
    if (!last4) { m = text.match(/[*xX]{1,}\s?(\d{4})(?!\d)|(?<!\d)(\d{4})\s?[*xX]{1,}/); if (m) last4 = m[1] || m[2]; }
    let kind = '';
    if (/ائتمان|credit\s*card|visa\s*credit|mastercard\s*credit|بطاقة الائتمان|signature|infinite|world elite|credit\b/i.test(text)) kind = 'credit';
    else if (/مدى|mada/i.test(text)) kind = 'mada';
    else if (/debit|خصم|prepaid|مسبقة/i.test(text)) kind = 'debit';
    return { last4, kind };
  }

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'أبريل': 4, 'ابريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'أغسطس': 8, 'اغسطس': 8, 'سبتمبر': 9, 'أكتوبر': 10, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };
  const pad = n => String(n).padStart(2, '0');
  function valid(y, mo, d) { return y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31; }
  function findDate(text, now) {
    let y, mo, d, m;
    if ((m = text.match(/(?<!\d)(20\d{2})[\/.\-](\d{1,2})[\/.\-](\d{1,2})(?!\d)/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = text.match(/(?<!\d)(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})(?!\d)/))) {
      d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000;
      if (mo > 12 && d <= 12) { const t = d; d = mo; mo = t; }
    } else if ((m = text.match(/(?<!\d)(\d{2})[\-](\d{1,2})[\-](\d{1,2})(?!\d)/))) { y = 2000 + +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = text.match(new RegExp('(\\d{1,2})[\\s\\-]*(' + Object.keys(MONTHS).join('|') + ')[a-z]*[\\s\\-,]*(\\d{2,4})?', 'i')))) {
      d = +m[1]; mo = MONTHS[m[2].toLowerCase()]; y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000;
    } else if ((m = text.match(/(?<!\d)(\d{1,2})[\/](\d{1,2})(?![\/\d])/))) {
      d = +m[1]; mo = +m[2]; y = now.getFullYear();
    }
    let dateFound = !!(y && valid(y, mo, d));
    if (!dateFound) { y = now.getFullYear(); mo = now.getMonth() + 1; d = now.getDate(); }
    let time = '';
    const t = text.match(/(?<![\d.])(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm|ص|م)?/i);
    if (t) {
      let h = +t[1]; const ap = (t[3] || '').toLowerCase();
      if ((ap === 'pm' || ap === 'م') && h < 12) h += 12;
      if ((ap === 'am' || ap === 'ص') && h === 12) h = 0;
      if (h < 24) time = pad(h) + ':' + t[2];
    }
    return { date: y + '-' + pad(mo) + '-' + pad(d), time, dateFound };
  }

  // Order matters: the first rule that matches wins.
  const TYPES = [
    ['cc_payment', /سداد\s*(?:ال)?بطاق|تسديد\s*(?:ال)?بطاق|سداد مستحقات البطاقة|دفع\s*(?:ال)?بطاقة|credit\s*card\s*payment|card\s*payment|payment\s*(?:to|for)\s*(?:your\s*)?(?:credit\s*)?card|payment received.*card|تم استلام دفعة|تم سداد مبلغ.*بطاقتك/i],
    ['salary', /راتب|رواتب|salary|payroll|wages/i],
    ['refund', /استرداد|استرجاع|مسترد|refund|reversal|reversed|عكس عملية|cashback|استرداد نقدي/i],
    ['transfer_in', /حوالة\s*واردة|تحويل\s*وارد|واردة|incoming|received|inward|إيداع|ايداع|deposit|credited\s+to|أضيف|تم إضافة|تمت إضافة/i],
    ['withdrawal', /سحب|صراف|atm|withdraw|cash\s*withdrawal/i],
    ['bill', /سداد|فاتورة|فواتير|sadad|bill\b|bill\s*payment|مدفوعات حكومية|government payment|efaa|إيفاء/i],
    ['transfer_out', /حوالة|تحويل|transfer|صادرة|outgoing|sent\s+to|outward|instant\s*payment|سريع|ipn/i],
    ['online', /إنترنت|انترنت|اونلاين|أونلاين|online|e-?commerce|internet|web\s*purchase|شراء عبر الإنترنت/i],
    ['fee', /رسوم|عمولة|\bfees?\b|charge\b|vat on/i],
    ['purchase', /شراء|مشتريات|purchase|pos\b|نقاط البيع|apple\s*pay|mada\s*pay|stc\s*pay|google\s*pay|spent|paid/i]
  ];
  const INCOMING = new Set(['salary', 'refund', 'transfer_in']);
  function findType(text) {
    for (const [t, re] of TYPES) if (re.test(text)) return t;
    return 'purchase';
  }

  const CATS = [
    ['Groceries', /othaim|العثيم|carrefour|كارفور|tamimi|التميمي|danube|الدانوب|panda|بنده|هايبر|lulu|لولو|nesto|farm|المزرعة|supermarket|سوبر ?ماركت|تموينات|bindawood|بن داود|manuel|مانويل|grocery/i],
    ['Food & dining', /starbucks|ستاربكس|cafe|café|coffee|قهوة|كافيه|كوفي|مطعم|restaurant|kfc|mcdonald|ماكدونالد|albaik|البيك|burger|برجر|pizza|بيتزا|shawarma|شاورما|hungerstation|هنقرستيشن|jahez|جاهز|talabat|طلبات|mrsool|مرسول|keeta|كيتا|toyou|dunkin|tim hortons|barns|بارنز|kudu|كودو|herfy|هرفي|bakery|مخبز|حلويات|subway|domino|shake shack|five guys/i],
    ['Transport & fuel', /aldrees|الدريس|petromin|بترومين|sasco|ساسكو|naft|نفط|fuel|محطة|وقود|uber|اوبر|أوبر|careem|كريم|bolt|jeeny|جيني|parking|مواقف|toll|metro|مترو|سار\b|sar train|rent a car|yelo|lumi|budget/i],
    ['Bills & utilities', /\bstc\b|اس تي سي|mobily|موبايلي|zain|زين|virgin|salam|سلام|\bsec\b|الكهرباء|كهرباء|electric|المياه|مياه|nwc|water|internet|انترنت منزلي|sadad|سداد|absher|أبشر|ابشر|muqeem|المرور|traffic/i],
    ['Health', /pharmacy|صيدلي|nahdi|النهدي|dawaa|الدواء|whites|hospital|مستشفى|clinic|عيادة|مجمع طبي|medical|dental|اسنان|أسنان|lab\b|مختبر|optic|بصريات/i],
    ['Subscriptions', /netflix|نتفليكس|spotify|سبوتيفاي|apple\.com|itunes|icloud|google|youtube|shahid|شاهد|osn|anghami|أنغامي|disney|amazon prime|chatgpt|openai|claude|anthropic|microsoft|adobe|playstation|xbox|steam/i],
    ['Shopping', /amazon|امازون|أمازون|noon|نون|jarir|جرير|extra|اكسترا|إكسترا|ikea|ايكيا|\\bshein\\b|شي ان|centrepoint|سنتربوينت|namshi|نمشي|h&m|zara|زارا|max\b|redtag|ريد تاق|saco|ساكو|home centre|هوم سنتر|mall|مول|aliexpress|temu|nike|adidas|sephora|سيفورا|golden scent|العطور/i],
    ['Travel', /saudia|السعودية للطيران|الخطوط السعودية|flynas|طيران ناس|flyadeal|طيران أديل|emirates|qatar airways|booking|airbnb|hotel|فندق|marriott|hilton|agoda|almosafer|المسافر|tajawal|expedia|airline|airport|مطار/i],
    ['Kids & family', /baby|بيبي|mothercare|مذركير|toys|ألعاب|العاب|kids|أطفال|اطفال|nursery|حضانة|pampers|babyshop/i],
    ['Education', /school|مدرسة|مدارس|university|جامعة|academy|أكاديمية|course|udemy|coursera|tuition|رسوم دراسية|مكتبة/i],
    ['Home', /furniture|أثاث|اثاث|ace\b|ايس|بيت|home box|هوم بوكس|maintenance|صيانة|سباك|كهربائي|laundry|مغسلة|cleaning|تنظيف/i],
    ['Entertainment', /cinema|سينما|vox|muvi|موفي|amc|boulevard|بوليفارد|riyadh season|موسم|webook|ticket|تذاكر|game|ألعاب/i],
    ['Charity', /charity|خيري|خيرية|donation|تبرع|إحسان|احسان|ehsan|زكاة|zakat|صدقة|sadaqa|جود/i]
  ];
  function guessCategory(type, merchant, text) {
    if (type === 'salary' || type === 'transfer_in') return 'Income';
  // Transfers to people: names can contain brand-like fragments (e.g. KRIVO-SHEIN), so don't guess a shop category.
  if (type === 'transfer_out') return 'Transfers';
    if (type === 'cc_payment') return 'Card payment';
    if (type === 'withdrawal') return 'Cash';
    if (type === 'fee') return 'Fees';
    const hay = (merchant || '') + ' ' + (text || '');
    for (const [c, re] of CATS) if (re.test(merchant || '')) return c;
    for (const [c, re] of CATS) if (re.test(hay)) return c;
    if (type === 'transfer_out') return 'Transfers';
    if (type === 'bill') return 'Bills & utilities';
    return 'Other';
  }

  function parse(raw, opts) {
    opts = opts || {};
    const now = opts.now || new Date();
    const text = norm(raw).trim();
    const lines = text.split(/\n+/).map(s => s.trim()).filter(Boolean);
    const amt = findAmount(lines);
    const type = findType(text);
    const merchant = findMerchant(lines, text);
    const card = findCard(text);
    const dt = findDate(text, now);
    const map = opts.merchantMap || {};
    const key = merchant.toLowerCase();
    const category = (key && map[key]) || guessCategory(type, merchant, text);
    const dayIdx = new Date(dt.date + 'T12:00:00').getDay();
    const confidence = (amt ? 0.5 : 0) + (merchant ? 0.2 : 0) + (dt.dateFound ? 0.2 : 0) + (card.last4 ? 0.1 : 0);
    return {
      amount: amt ? amt.amount : null,
      currency: amt ? amt.currency : 'SAR',
      merchant, type,
      dir: INCOMING.has(type) ? 'in' : 'out',
      category, card: card.last4, cardKind: card.kind,
      date: dt.date, time: dt.time, dateFound: dt.dateFound,
      day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx],
      confidence, raw: String(raw || '').trim()
    };
  }

  // Split a paste holding several messages: blank lines, or a new line that starts a new message.
  function split(raw) {
    const t = String(raw || '').replace(/\r/g, '').trim();
    if (!t) return [];
    let parts = t.split(/\n\s*\n+/).map(s => s.trim()).filter(Boolean);
    return parts;
  }

  const api = { parse, split, norm, guessCategory, CATEGORIES: CATS.map(c => c[0]), INCOMING };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SmsParser = api;
})(this);
