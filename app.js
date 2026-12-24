/* =====================================================================
   منصة وصل — ملف التطبيق الوحيد (JavaScript) — الملف الثالث من الثلاثة
   ---------------------------------------------------------------------
   الربط بقاعدة البيانات (Appwrite — TablesDB):
   1) سجّل في https://cloud.appwrite.io وأنشئ مشروعاً باسم wasl
   2) انسخ الـ Endpoint و Project ID وضعهما في CONFIG بالأسفل
   3) اختر نوع قاعدة البيانات «جدول DB» (TablesDB) وأنشئ قاعدة باسم wasl_db
      بداخلها جدولان: users و requests + حاوية تخزين باسم attachments
      (الخطوات التفصيلية في رد التسليم)
   4) ارفع الملفات إلى GitHub وشغّل GitHub Pages ثم أضف نطاق الموقع
      كمنصة (Platform) داخل مشروع Appwrite حتى لا تظهر أخطاء الاتصال.

   ملاحظة: ما دامت قيمة projectId تبدأ بـ YOUR_ يعمل التطبيق بوضع
   تجريبي محلي (البيانات تُحفظ في متصفحك فقط) لتجربة كل الوظائف فوراً.
   ===================================================================== */

'use strict';

/* ------------------------------ الإعدادات ---------------------------- */
const CONFIG = {
  endpoint: 'https://cloud.appwrite.io/v1',
  projectId: '6b2c0bd0002e87caedf0',   // معرف مشروعك في Appwrite
  databaseId: '6b2c0f84001d32499420',  // معرف قاعدة البيانات
  usersTableId: '6b2c0fd700306ddd346a', // معرف جدول المستخدمين
  requestsTableId: '6b2c2cfd003d4aa68c00', // معرف جدول الطلبات
  bucketId: '6b2c13c3000f329d955b'     // معرف حاوية المرفقات (attachments)
};
const TBL = {
  users: CONFIG.usersTableId || CONFIG.usersCollectionId || 'users',
  requests: CONFIG.requestsTableId || CONFIG.requestsCollectionId || 'requests'
};

/* ------------------------------ أدوات عامة --------------------------- */
const $  = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const today  = () => new Date().toISOString().slice(0, 10);
const nowISO = () => new Date().toISOString();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const fmtDate = iso => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return esc(iso);
  return d.toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' })
    + ' — ' + d.toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' });
};
function toast(msg, ok = true) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast' + (ok ? '' : ' err');
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.classList.add('hidden'), 3200);
}

const STATUS = {
  new:       { label: 'جديد — بانتظار الفحص المختبري', cls: 'st-new' },
  lab_done:  { label: 'تم الفحص المختبري — بانتظار المعاينة', cls: 'st-lab' },
  inspected: { label: 'تمت المعاينة الميدانية — بانتظار الاعتماد', cls: 'st-insp' },
  approved:  { label: 'معتمد', cls: 'st-ok' },
  rejected:  { label: 'مرفوض', cls: 'st-no' }
};
const TYPES = {
  repatch:    'فحص مرحلة إعادة طبقات الطريق',
  excavation: 'الاستلام النهائي لتصريح الحفر',
  both:       'الاستمارتان معًا (فحص الطبقات + الاستلام النهائي)'
};
const typeLabel = r => r.type === 'both'
  ? 'فحص مرحلة إعادة طبقات الطريق + الاستلام النهائي لتصريح الحفر'
  : (TYPES[r.type] || '');
const ROLES = { contractor: 'مقاول', lab: 'المختبر', inspector: 'مراقب ميداني', supervisor: 'المشرف' };

/* ------------------------------ Appwrite ----------------------------- */
let MODE = 'local';
let aw = null;
try {
  if (window.Appwrite && CONFIG.projectId && !CONFIG.projectId.startsWith('YOUR_')) {
    const client = new Appwrite.Client().setEndpoint(CONFIG.endpoint).setProject(CONFIG.projectId);
    aw = { st: new Appwrite.Storage(client), Q: Appwrite.Query, ID: Appwrite.ID };
    // الأحدث: TablesDB (جداول/صفوف) — الاحتياطي: Databases القديمة (مجموعات/مستندات)
    if (Appwrite.TablesDB) { aw.db = new Appwrite.TablesDB(client); aw.api = 'rows'; }
    else { aw.db = new Appwrite.Databases(client); aw.api = 'docs'; }
    MODE = 'appwrite';
  }
} catch (e) { console.warn('تعذر تهيئة Appwrite — سيتم استخدام الوضع المحلي', e); MODE = 'local'; }

/* --------------------- الوضع المحلي (تجريبي) ------------------------- */
const LS = { users: 'wasl_users_v1', requests: 'wasl_requests_v1', session: 'wasl_session_v1' };
const readLS  = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch { return d; } };
const writeLS = (k, v) => localStorage.setItem(k, JSON.stringify(v));

function seedLocal() {
  if (!readLS(LS.users, null)) {
    const users = [
      { $id: 'u-supervisor', name: 'المشرف',  password: 'admin123', role: 'supervisor', contractorNo: '' },
      { $id: 'u-lab',        name: 'المختبر', password: 'lab123',   role: 'lab',        contractorNo: '' },
      { $id: 'u-insp',       name: 'المراقب', password: 'insp123',  role: 'inspector',  contractorNo: '' }
    ];
    for (let i = 1; i <= 17; i++) {
      users.push({ $id: 'u-c' + i, name: 'مقاول ' + i, password: '123456', role: 'contractor', contractorNo: String(i) });
    }
    writeLS(LS.users, users);
  }
  if (!readLS(LS.requests, null)) writeLS(LS.requests, []);
}

/* --------------------------- طبقة التخزين ---------------------------- */
function normalizeReq(d) {
  let data = {};
  try { data = typeof d.data === 'string' ? JSON.parse(d.data || '{}') : (d.data || {}); } catch { data = {}; }
  return {
    id: d.$id,
    createdAt: d.$createdAt || d.createdAt || nowISO(),
    contractorName: d.contractorName || '',
    contractorNo: d.contractorNo || '',
    type: d.type || 'repatch',
    status: d.status || 'new',
    attachmentId: d.attachmentId || '',
    attachmentName: d.attachmentName || '',
    data
  };
}

const Store = {
  mode: MODE,
  // تطبيع خفيف: مسافات، حالة أحرف، تشكيل وتطويل، أرقام عربية شرقية، همزات، محارف خفية من النسخ
  _norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[\u0660-\u0669]/g, d => String.fromCharCode(d.charCodeAt(0) - 0x0660 + 48))
      .replace(/[\u06F0-\u06F9]/g, d => String.fromCharCode(d.charCodeAt(0) - 0x06F0 + 48))
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ').trim();
  },
  _squash(s) { return this._norm(s).replace(/\s+/g, ''); },
  // قائمة المستخدمين: من السحابة (وضع التطبيق) أو من الذاكرة المحلية
  async allUsers() {
    if (MODE === 'appwrite') {
      const res = aw.api === 'rows'
        ? await aw.db.listRows({ databaseId: CONFIG.databaseId, tableId: TBL.users, queries: [aw.Q.limit(100)] })
        : await aw.db.listDocuments(CONFIG.databaseId, TBL.users, [aw.Q.limit(100)]);
      return res.rows || res.documents || [];
    }
    return readLS(LS.users, []);
  },
  async login(name, password) {
    const norm = s => this._norm(s);
    const squash = s => this._squash(s);
    const nn = norm(name), np = norm(password);
    const sq = squash(name), sqp = squash(password);
    if (MODE === 'appwrite') {
      // المحاولة الأولى: مطابقة مباشرة بالضبط (أسرع مسار)
      const q = [aw.Q.equal('name', String(name || '').trim()), aw.Q.equal('password', String(password || '')), aw.Q.limit(1)];
      try {
        const res = aw.api === 'rows'
          ? await aw.db.listRows({ databaseId: CONFIG.databaseId, tableId: TBL.users, queries: q })
          : await aw.db.listDocuments(CONFIG.databaseId, TBL.users, q);
        const hit = (res.rows || res.documents || [])[0];
        if (hit) return { id: hit.$id, name: hit.name, role: hit.role, contractorNo: hit.contractorNo || '' };
      } catch (e) { /* نكمل إلى المطابقة المتسامحة */ }
    }
    // المطابقة المتسامحة على قائمة المستخدمين كاملة
    let users = [];
    let cloudFailed = false;
    try { users = await this.allUsers(); } catch (e) { cloudFailed = true; }
    const u = users.find(x =>
      (norm(x.name) === nn && norm(x.password) === np) ||
      (squash(x.name) === sq && squash(x.password) === sqp));
    if (!u) {
      const names = users.map(x => x.name).filter(Boolean).join('، ');
      throw new Error('الاسم أو كلمة المرور غير صحيحة'
        + (names ? ' — الأسماء المتاحة: ' + names
                 : (cloudFailed ? ' — تعذّر قراءة الحسابات من السحابة، تحقق من الاتصال' : ' — لا توجد حسابات مسجلة')));
    }
    return { id: u.$id, name: u.name, role: u.role, contractorNo: u.contractorNo || '' };
  },

  async listRequests() {
    if (MODE === 'appwrite') {
      const res = aw.api === 'rows'
        ? await aw.db.listRows({ databaseId: CONFIG.databaseId, tableId: TBL.requests, queries: [aw.Q.limit(100)] })
        : await aw.db.listDocuments(CONFIG.databaseId, TBL.requests, [aw.Q.limit(100)]);
      return (res.rows || res.documents || []).map(normalizeReq);
    }
    return readLS(LS.requests, []).slice().reverse().map(normalizeReq);
  },

  async createRequest(doc) {
    if (MODE === 'appwrite') {
      const res = aw.api === 'rows'
        ? await aw.db.createRow({ databaseId: CONFIG.databaseId, tableId: TBL.requests, rowId: aw.ID.unique(), data: doc })
        : await aw.db.createDocument(CONFIG.databaseId, TBL.requests, aw.ID.unique(), doc);
      return normalizeReq(res);
    }
    const list = readLS(LS.requests, []);
    const item = { $id: uid(), $createdAt: nowISO(), ...doc };
    list.push(item);
    writeLS(LS.requests, list);
    return normalizeReq(item);
  },

  async updateRequest(id, patch) {
    if (MODE === 'appwrite') {
      const res = aw.api === 'rows'
        ? await aw.db.updateRow({ databaseId: CONFIG.databaseId, tableId: TBL.requests, rowId: id, data: patch })
        : await aw.db.updateDocument(CONFIG.databaseId, TBL.requests, id, patch);
      return normalizeReq(res);
    }
    const list = readLS(LS.requests, []);
    const i = list.findIndex(x => x.$id === id);
    if (i < 0) throw new Error('الطلب غير موجود');
    list[i] = { ...list[i], ...patch };
    writeLS(LS.requests, list);
    return normalizeReq(list[i]);
  },

  async uploadAttachment(file) {
    if (!file) throw new Error('يرجى إرفاق تصريح الحفر (بلدي) — صورة أو PDF');
    if (MODE === 'appwrite') {
      if (file.size > 4 * 1024 * 1024) throw new Error('حجم الملف كبير — الحد الأقصى 4 ميجابايت');
      const f = await aw.st.createFile(CONFIG.bucketId, aw.ID.unique(), file);
      return { id: f.$id, name: file.name };
    }
    if (file.size > 2 * 1024 * 1024) throw new Error('في الوضع التجريبي الحد الأقصى 2 ميجابايت');
    const dataUrl = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(new Error('تعذر قراءة الملف'));
      r.readAsDataURL(file);
    });
    return { id: 'local', name: file.name, dataUrl };
  },

  // التوقيع المعتمد للمراقب: يُحفظ في حاوية المرفقات باسم sig-<userId> (محليًا: في المتصفح)
  async getSignature(userId) {
    const key = 'sig-' + userId;
    if (MODE === 'appwrite') {
      const res = await aw.st.listFiles({ bucketId: CONFIG.bucketId, queries: [aw.Q.equal('name', key), aw.Q.limit(5)] });
      const files = (res.files || []).filter(f => f.name === key).sort((x, y) => new Date(y.$createdAt) - new Date(x.$createdAt));
      return files[0] ? { id: files[0].$id, url: aw.st.getFileView(CONFIG.bucketId, files[0].$id) } : null;
    }
    const v = readLS('wasl_sig_' + userId, null);
    return v ? { id: 'local', url: v } : null;
  },

  async saveSignature(userId, dataUrl) {
    if (MODE === 'appwrite') {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], 'sig-' + userId, { type: 'image/png' });
      const f = await aw.st.createFile(CONFIG.bucketId, aw.ID.unique(), file);
      return { id: f.$id, url: aw.st.getFileView(CONFIG.bucketId, f.$id) };
    }
    writeLS('wasl_sig_' + userId, dataUrl);
    return { id: 'local', url: dataUrl };
  }
};

function attachmentUrl(r) {
  if (r.data && r.data.attachmentData) return r.data.attachmentData;
  if (MODE === 'appwrite' && r.attachmentId) return aw.st.getFileView(CONFIG.bucketId, r.attachmentId);
  return null;
}

/* ------------------------------ الجلسة ------------------------------- */
let session = readLS(LS.session, null);
let requests = [];
let currentTab = null;

const TABS = {
  contractor: [ { id: 'new',   label: 'طلب جديد' }, { id: 'myreq', label: 'طلباتي وسجل الحالات' } ],
  lab:        [ { id: 'lab',   label: 'طلبات الفحص المختبري' } ],
  inspector:  [ { id: 'inspect', label: 'المعاينة الميدانية' } ],
  supervisor: [ { id: 'dash',  label: 'الرئيسية' }, { id: 'all', label: 'جميع الطلبات' } ]
};

/* ------------------------------ الإطار ------------------------------- */
function renderTabs() {
  const tabs = TABS[session.role] || [];
  if (!currentTab || !tabs.some(t => t.id === currentTab)) currentTab = tabs.length ? tabs[0].id : null;
  $('#tabs').innerHTML = tabs.map(t =>
    `<button type="button" class="tab ${t.id === currentTab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('');
  $$('#tabs .tab').forEach(b => b.onclick = () => { currentTab = b.dataset.tab; renderTabs(); renderView(); });
}

async function renderView() {
  const v = $('#view');
  v.innerHTML = '<div class="loading muted">جارِ التحميل…</div>';
  try { requests = await Store.listRequests(); }
  catch (e) {
    v.innerHTML = `<div class="banner err">تعذر تحميل البيانات: ${esc(e.message)}
      ${MODE === 'appwrite' ? '<br>تحقق من إعدادات CONFIG وإضافة نطاق الموقع كمنصة في مشروع Appwrite.' : ''}</div>`;
    return;
  }
  if (session.role === 'contractor') {
    requests = requests.filter(r => r.contractorName === session.name);
    v.innerHTML = (currentTab === 'new') ? viewNewRequest() : viewMyRequests();
  } else if (session.role === 'lab') {
    v.innerHTML = viewQueue('إدخال نتائج الفحص', 'new', 'ادخل نتائج الاختبارات المختبرية للطلبات الجديدة');
  } else if (session.role === 'inspector') {
    v.innerHTML = viewQueue('إضافة تقرير المعاينة', 'lab_done', 'تابع الطلبات ميدانياً بعد اكتمال الفحص المختبري');
  } else if (session.role === 'supervisor') {
    v.innerHTML = (currentTab === 'dash') ? viewDash() : viewAll();
  }
  bindView();
}

function enterApp() {
  $('#login-screen').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#user-name').textContent = session.name;
  $('#role-label').textContent = ROLES[session.role] || '';
  if (MODE === 'local') {
    $('#mode-banner').classList.remove('hidden');
    $('#mode-banner').textContent = 'وضع تجريبي محلي: البيانات محفوظة في هذا المتصفح فقط. بعد إدخال إعدادات Appwrite في ملف js/app.js ستنتقل البيانات إلى قاعدة البيانات السحابية تلقائياً.';
  } else {
    $('#mode-banner').classList.add('hidden');
  }
  renderTabs();
  renderView();
}

/* ------------------------ شاشة الدخول بالاسم ------------------------- */
function bindLogin() {
  // منع الكيبورد (خاصة الجوال) من تكبير الحروف أو تصحيح الإدخال تلقائيًا
  ['login-name', 'login-pass'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.setAttribute('autocapitalize', 'none');
      el.setAttribute('autocorrect', 'off');
      el.setAttribute('spellcheck', 'false');
    }
  });
  if (MODE === 'local') {
    $('#demo-hint').classList.remove('hidden');
    $('#demo-hint').innerHTML = '<b>حسابات التجربة (الوضع المحلي):</b><br>' +
      'المشرف / admin123 &nbsp;•&nbsp; المختبر / lab123 &nbsp;•&nbsp; المراقب / insp123 &nbsp;•&nbsp; مقاول 1 / 123456';
  } else {
    // وضع السحابة: جلب الحسابات الفعلية وعرضها لتسهيل الدخول
    const hint = $('#demo-hint');
    hint.classList.remove('hidden');
    hint.innerHTML = '<b>جارِ تحميل الحسابات…</b>';
    Store.allUsers().then(rows => {
      const list = rows.filter(r => r.name);
      hint.innerHTML = list.length
        ? '<b>الحسابات المسجلة في النظام (الاسم / كلمة المرور):</b><br>' +
          list.map(r => (r.name || '') + ' / ' + (r.password || '')).join(' &nbsp;•&nbsp; ')
        : '<b>تنبيه: لا توجد حسابات في السحابة — أخبر الدعم لإضافتها.</b>';
    }).catch(() => {
      hint.innerHTML = '<b>تعذر قراءة الحسابات من السحابة — تحقق من الاتصال بالإنترنت.</b>';
    });
  }
  $('#login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('#login-name').value.trim();
    const pass = $('#login-pass').value;
    const err = $('#login-error');
    err.classList.add('hidden');
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'جارِ التحقق…';
    try {
      session = await Store.login(name, pass);
      writeLS(LS.session, session);
      enterApp();
    } catch (ex) {
      err.textContent = (ex && ex.message ? ex.message : 'تعذر تسجيل الدخول')
        + (MODE === 'appwrite' ? ' — تحقق من إعدادات Appwrite والمنصة المضافة للمشروع' : '');
      err.classList.remove('hidden');
    }
    btn.disabled = false; btn.textContent = 'تسجيل الدخول';
  });
}

/* ------------------------- طلب جديد (المقاول) ------------------------ */
/* الطلب الواحد يحتوي الاستمارتين معًا وتُرسلان معًا */
const LAYERS = ['الطبقة الأساسية', 'طبقة الأساس المكسو', 'الطبقة الرباطة الأولى', 'الطبقة الرباطة الثانية', 'الطبقة الأسفلتية النهائية'];
const RESTORES = ['تمت بالكامل', 'تمت جزئياً'];

/* --------- النماذج الرسمية (استمارتان إلكترونيتان في صفحة واحدة) --------- */
/* نصوص الاستمارتين الرسميتين منقولة حرفياً من النموذجين الورقيين المعتمدين */
let inspectorSig = null; // توقيع المراقب المعتمد للجلسة الحالية

const OFF = {
  kingdom: 'المملكة العربية السعودية',
  ministry: 'وزارة الشؤون البلدية والإسكان',
  amana: 'أمانة الأحســـاء',
  f1Title: '{استمارة طلب فحص مراحل إعادة الطبقات}',
  f1Addr: 'الى/مكتب عبد الكريم المنصور للاستشارات الهندسية',
  f2Title: '{استمارة طلب استلام نهائي للتصريح}',
  f2Addr: 'الى/ مكتب عبد الكريم عبد الله المنصور للاستشارات الهندسية',
  receiver: 'أحمد سعيد',
  engPending: 'يُعبأ تلقائياً من المراقب المعتمد بعد المعاينة الميدانية',
  samples: [['sand', 'رمل'], ['base', 'أساس'], ['asphalt', 'أسفلت']],
  compaction: [['sand_layer', 'طبقة رمل'], ['grader', 'تسوية ترابية'], ['base_layer', 'طبقة أساس'], ['asphalt_layer', 'طبقة أسفلت']],
  receipts: [['bond', 'استلام رش المواد اللاصقة'], ['concrete', 'استلام خرسانة']],
  cuts: [['cut', 'كشط'], ['tiles', 'بلاط'], ['interlock', 'إترلوك']],
  periods: ['صباحاً', 'ظهراً'],
  natureA: ['طوارئ', 'صيانة', 'تعميد'],
  natureB: ['طوارئ', 'صيانة', 'تمديد']
};

const offHead = () => `
  <div class="off-head">
    <div class="off-kingdom"><span>${OFF.kingdom}</span><span>${OFF.ministry}</span><span>${OFF.amana}</span></div>
    <div class="logo-mark sm"></div>
  </div>`;

const offEngineerBox = eng => {
  const has = !!(eng && eng.name);
  return `
  <div class="off-box">
    <div class="off-box-title">مهندس المشروع</div>
    <div class="off-line"><span class="off-label">الاسم:</span><b>${has ? esc(eng.name) : `<span class="eng-pending">${OFF.engPending}</span>`}</b></div>
    <div class="off-line"><span class="off-label">التوقيع:</span>${has && eng.sigUrl ? `<img class="sig-img-inline" src="${esc(eng.sigUrl)}" alt="توقيع مهندس المشروع">` : '<span class="eng-pending">—</span>'}</div>
    <div class="off-line"><span class="off-label">التاريخ:</span><b>${has ? esc(eng.date || '') + (eng.time ? ' — ' + esc(eng.time) : '') : '—'}</b></div>
  </div>`;
};

const offReceiverBox = `
  <div class="off-box">
    <div class="off-line"><span class="off-label">اسم المستلم:</span><b>${OFF.receiver}</b></div>
    <div class="off-line"><span class="off-label">التوقيع:</span><span class="eng-pending">—</span></div>
    <div class="off-line"><span class="off-label">التاريخ:</span><span class="eng-pending">—</span></div>
  </div>`;

function offTrio(prefix, v, dis) {
  v = v || {};
  const d = dis ? 'disabled' : '';
  return `<td class="off-trio">
    <span class="off-label">اسم المستلم:</span><input name="${prefix}_recv" class="off-input off-xs" value="${esc(v.receiver || '')}" ${d}>
    <span class="off-label">التوقيع:</span><input name="${prefix}_sign" class="off-input off-xs" value="${esc(v.sign || '')}" ${d}>
    <span class="off-label">التاريخ:</span><input name="${prefix}_date" type="date" class="off-input off-xs" value="${esc(v.date || '')}" ${d}>
  </td>`;
}

function offRow(prefix, label, v, withLen) {
  v = v || {};
  return `<tr>
    <td class="off-stage"><label class="off-chk"><input type="checkbox" name="${prefix}" value="${label}" class="row-toggle" ${v.checked ? 'checked' : ''}> ${label}</label></td>
    ${withLen ? `<td class="off-len"><input name="${prefix}_len" type="number" min="0" step="0.1" class="off-input off-xs" value="${esc(v.length || '')}" ${v.checked ? '' : 'disabled'}></td>` : ''}
    ${offTrio(prefix, v, !v.checked)}
  </tr>`;
}

function offNature(name, options, sel) {
  sel = sel || [];
  return `<div class="off-nature"><b>طبيعة العمل :</b> ${options.map(o => `<label class="off-chk"><input type="checkbox" name="${name}" value="${o}" ${sel.includes(o) ? 'checked' : ''}> ${o}</label>`).join('')}</div>`;
}

function formATable(a) {
  a = a || {};
  const pick = (arr, id) => (arr || []).find(x => x.id === id) || {};
  const ct = a.cutTiles || {};
  const cutChk = id => ((ct.cuts || []).find(x => x.id === id) || {}).checked ? 'checked' : '';
  const ctAny = (ct.cuts || []).some(x => x.checked);
  return `
  <div class="tbl-wrap"><table class="off-tbl">
    <tr class="off-sec-row"><td class="off-sec"><label class="off-chk"><input type="checkbox" name="fa_sec1" ${a.sec1 ? 'checked' : ''}> 1/ فحص عينة</label></td><td class="off-len off-len-head">الطول</td><td></td></tr>
    ${OFF.samples.map(([id, label]) => offRow('fa_sample_' + id, label, pick(a.samples, id), true)).join('')}
    <tr class="off-sec-row"><td class="off-sec" colspan="2"><label class="off-chk"><input type="checkbox" name="fa_sec2" ${a.sec2 ? 'checked' : ''}> 2/ فحص درجة الدك للموقع</label></td><td></td></tr>
    ${OFF.compaction.map(([id, label]) => `<tr><td class="off-stage" colspan="2"><label class="off-chk"><input type="checkbox" name="fa_dk_${id}" value="${label}" class="row-toggle" ${pick(a.compaction, id).checked ? 'checked' : ''}> ${label}</label></td>${offTrio('fa_dk_' + id, pick(a.compaction, id), !pick(a.compaction, id).checked)}</tr>`).join('')}
    ${OFF.receipts.map(([id, label]) => `<tr><td class="off-stage" colspan="2"><label class="off-chk"><input type="checkbox" name="fa_rc_${id}" value="${label}" class="row-toggle" ${pick(a.receipts, id).checked ? 'checked' : ''}> ${label}</label></td>${offTrio('fa_rc_' + id, pick(a.receipts, id), !pick(a.receipts, id).checked)}</tr>`).join('')}
    <tr><td class="off-stage" colspan="2"><b>5/</b> ${OFF.cuts.map(([id, label]) => `<label class="off-chk"><input type="checkbox" name="fa_ct_${id}" value="${label}" class="row-toggle" ${cutChk(id)}> ${label}</label>`).join(' ')}</td>${offTrio('fa_ct', ct, !ctAny)}</tr>
  </table></div>`;
}

function officialFormA(a) {
  a = a || {};
  const v = k => esc(a[k] || '');
  const per = a.period || [];
  return `
  <div class="official-form" id="form-official-a">
    ${offHead()}
    <h3 class="off-title">${OFF.f1Title}</h3>
    <p class="off-addr">${OFF.f1Addr}</p>
    <div class="off-line"><span class="off-label">اسم الشركة صاحبة الطلب:</span><input name="fa_companyName" class="off-input" required value="${v('companyName')}"></div>
    <div class="off-line"><span class="off-label">نأمل فحص موقع الحفر الخاص بنا في مدينة:</span><input name="fa_city" class="off-input" required value="${v('city')}"><span class="off-label">حي:</span><input name="fa_district" class="off-input" required value="${v('district')}"></div>
    <div class="off-line"><span class="off-label">بموجب الترخيص رقم:</span>(<input name="fa_licenseNo" class="off-input off-sm" required value="${v('licenseNo')}">)<span class="off-label">، مرحلة رقم</span>(<input name="fa_stageNo" class="off-input off-sm" required value="${v('stageNo')}">)<span class="off-label">، الجهة التابع لها العمل:</span><input name="fa_workEntity" class="off-input" required value="${v('workEntity')}"></div>
    <div class="off-line"><span class="off-label">نوع الخدمة:</span><input name="fa_serviceType" class="off-input" required value="${v('serviceType')}"><span class="off-label">الطول الكلي للحفر في الترخيص:</span><input name="fa_totalLength" type="number" min="0" step="0.1" class="off-input off-sm" required value="${v('totalLength')}">م</div>
    ${offNature('fa_nature', OFF.natureA, a.nature)}
    ${formATable(a)}
    <div class="off-rows">
      <div class="off-row">${offEngineerBox(a.engineer)}
        <div class="off-line"><span class="off-label">طول الحفر المطلوب اختياره:</span><input name="fa_deliverLength" type="number" min="0" step="0.1" class="off-input off-sm" required value="${v('deliverLength')}">م</div></div>
      <div class="off-row">${offReceiverBox}
        <div class="off-line"><span class="off-label">وقت تسليمها للاستشاري من المقاول:</span>(س)<input name="fa_deliverS" type="number" min="0" max="23" class="off-input off-xs" required value="${v('deliverS')}">(د)<input name="fa_deliverM" type="number" min="0" max="59" class="off-input off-xs" required value="${v('deliverM')}">${OFF.periods.map(o => `<label class="off-chk"><input type="checkbox" name="fa_period" value="${o}" ${per.includes(o) ? 'checked' : ''}> ${o}</label>`).join('')}</div></div>
      <div class="off-row">${offReceiverBox}
        <div class="off-line off-notes"><span class="off-label">ملاحظات:</span><textarea name="fa_notes" rows="3">${esc(a.notes || '')}</textarea></div></div>
    </div>
  </div>`;
}

function officialFormB(b) {
  b = b || {};
  const v = k => esc(b[k] || '');
  const per = b.period || [];
  return `
  <div class="official-form" id="form-official-b">
    ${offHead()}
    <h3 class="off-title">${OFF.f2Title}</h3>
    <div class="off-frame">
      <p class="off-addr">${OFF.f2Addr}</p>
      <div class="off-line"><span class="off-label">اسم الشركة أو المؤسسة صاحبة الطلب:</span><input name="fb_companyName" class="off-input" required value="${v('companyName')}"></div>
      <div class="off-line"><span class="off-label">نأمل فحص موقع الحفر الخاص بنا في مدينة:</span><input name="fb_city" class="off-input" required value="${v('city')}"><span class="off-label">حي:</span><input name="fb_district" class="off-input" required value="${v('district')}"></div>
      <div class="off-line"><span class="off-label">بموجب الترخيص رقم:</span>(<input name="fb_licenseNo" class="off-input off-sm" required value="${v('licenseNo')}">)<span class="off-label">، مرحلة رقم</span>(<input name="fb_stageNo" class="off-input off-sm" required value="${v('stageNo')}">).</div>
      <div class="off-line"><span class="off-label">الجهة التابع لها العمل:</span><input name="fb_workEntity" class="off-input" required value="${v('workEntity')}"></div>
      <div class="off-row">${offEngineerBox(b.engineer)}
        <div>
          <div class="off-line"><span class="off-label">نوع الخدمة:</span><input name="fb_serviceType" class="off-input" required value="${v('serviceType')}"></div>
          <div class="off-line"><span class="off-label">الطول الكلي للحفر في الترخيص:</span><input name="fb_totalLength" type="number" min="0" step="0.1" class="off-input off-sm" required value="${v('totalLength')}">م</div>
        </div></div>
    </div>
    ${offNature('fb_nature', OFF.natureB, b.nature)}
    <div class="off-frame">
      <p class="off-bold">وقت تسليمها للاستشاري من المقاول:</p>
      <div class="off-line">(س)<input name="fb_deliverS" type="number" min="0" max="23" class="off-input off-xs" required value="${v('deliverS')}">(د)<input name="fb_deliverM" type="number" min="0" max="59" class="off-input off-xs" required value="${v('deliverM')}">${OFF.periods.map(o => `<label class="off-chk"><input type="checkbox" name="fb_period" value="${o}" ${per.includes(o) ? 'checked' : ''}> ${o}</label>`).join('')}</div>
      <div class="off-row">${offReceiverBox}
        <div>
          <div class="off-line off-notes"><span class="off-label">ملاحظات:</span><textarea name="fb_notes" rows="4">${esc(b.notes || '')}</textarea></div>
          <div class="off-line"><span class="off-label">أشعار رقم:</span><input name="fb_notificationNo" class="off-input" value="${v('notificationNo')}"></div>
        </div></div>
    </div>
    <div class="off-frame">
      <div class="off-row">${offReceiverBox}
        <div class="off-line"><span class="off-label">تاريخ تسليم الشهادة للأمانة:</span><input name="fb_certDate" type="date" class="off-input off-sm" value="${v('certDate')}"></div></div>
    </div>
  </div>`;
}

function collectOfficial(fd) {
  const g = k => { const x = fd.get(k); return x ? String(x) : ''; };
  const cb = k => fd.getAll(k).map(String);
  const row = (prefix, id, label) => ({
    id, label,
    checked: !!fd.get(prefix + '_' + id),
    length: g(prefix + '_' + id + '_len'),
    receiver: g(prefix + '_' + id + '_recv'),
    sign: g(prefix + '_' + id + '_sign'),
    date: g(prefix + '_' + id + '_date')
  });
  return {
    formA: {
      companyName: g('fa_companyName'), city: g('fa_city'), district: g('fa_district'),
      licenseNo: g('fa_licenseNo'), stageNo: g('fa_stageNo'), workEntity: g('fa_workEntity'),
      serviceType: g('fa_serviceType'), totalLength: g('fa_totalLength'),
      nature: cb('fa_nature'),
      samples: OFF.samples.map(([id, label]) => row('fa_sample', id, label)),
      compaction: OFF.compaction.map(([id, label]) => row('fa_dk', id, label)),
      receipts: OFF.receipts.map(([id, label]) => row('fa_rc', id, label)),
      cutTiles: {
        cuts: OFF.cuts.map(([id, label]) => ({ id, label, checked: !!fd.get('fa_ct_' + id) })),
        receiver: g('fa_ct_recv'), sign: g('fa_ct_sign'), date: g('fa_ct_date')
      },
      deliverLength: g('fa_deliverLength'), deliverS: g('fa_deliverS'), deliverM: g('fa_deliverM'),
      period: cb('fa_period'), notes: g('fa_notes'),
      engineer: null
    },
    formB: {
      companyName: g('fb_companyName'), city: g('fb_city'), district: g('fb_district'),
      licenseNo: g('fb_licenseNo'), stageNo: g('fb_stageNo'), workEntity: g('fb_workEntity'),
      serviceType: g('fb_serviceType'), totalLength: g('fb_totalLength'),
      nature: cb('fb_nature'),
      deliverS: g('fb_deliverS'), deliverM: g('fb_deliverM'), period: cb('fb_period'),
      notes: g('fb_notes'), notificationNo: g('fb_notificationNo'), certDate: g('fb_certDate'),
      engineer: null
    }
  };
}

function officialMissing(form) {
  const miss = [];
  if (!$$('input[name="fa_nature"]:checked', form).length) miss.push('طبيعة العمل — الاستمارة الأولى');
  if (!$$('input[name="fb_nature"]:checked', form).length) miss.push('طبيعة العمل — الاستمارة الثانية');
  if (!OFF.samples.some(([id]) => form.querySelector(`input[name="fa_sample_${id}"]:checked`))) miss.push('اختيار مرحلة واحدة على الأقل في (فحص عينة)');
  if (!OFF.compaction.some(([id]) => form.querySelector(`input[name="fa_dk_${id}"]:checked`))) miss.push('اختيار طبقة واحدة على الأقل في (فحص درجة الدك للموقع)');
  if (!$$('input[name="fa_period"]:checked', form).length) miss.push('وقت التسليم (صباحاً/ظهراً) — الاستمارة الأولى');
  if (!$$('input[name="fb_period"]:checked', form).length) miss.push('وقت التسليم (صباحاً/ظهراً) — الاستمارة الثانية');
  return miss;
}

async function genRequestNo() {
  let all = [];
  try { all = await Store.listRequests(); } catch (e) { all = []; }
  const year = new Date().getFullYear();
  const used = new Set(all.map(r => (r.data && r.data.requestNo) || '').filter(Boolean));
  let seq = all.length + 1, no;
  do { no = 'WS-' + year + '-' + String(seq).padStart(4, '0'); seq++; } while (used.has(no));
  return no;
}

function attPreviewHtml(url, name) {
  const isImg = /\.(png|jpe?g|gif|webp|bmp)$/i.test(name || '');
  return `<div class="att-card">
    <b>معاينة مرفق رخصة الحفر:</b>
    ${isImg ? `<img src="${url}" alt="معاينة الرخصة">` : `<a class="btn ghost sm-btn" href="${url}" target="_blank" rel="noopener">فتح الملف للمعاينة</a>`}
    <span class="muted">${esc(name || '')}</span>
  </div>`;
}

function wireAttachmentPreview(input, box, existingUrl, existingName) {
  if (!input || !box) return;
  const render = f => {
    if (!f) { box.innerHTML = existingUrl ? attPreviewHtml(existingUrl, existingName) : ''; return; }
    const url = URL.createObjectURL(f);
    box.innerHTML = f.type.startsWith('image/')
      ? `<div class="att-card"><b>معاينة مرفق رخصة الحفر قبل الحفظ:</b><img src="${url}" alt="معاينة الرخصة"><span class="muted">${esc(f.name)} — ${(f.size / 1024).toFixed(0)} كيلوبايت</span></div>`
      : `<div class="att-card"><b>معاينة مرفق رخصة الحفر قبل الحفظ:</b><a class="btn ghost sm-btn" href="${url}" target="_blank" rel="noopener">فتح ملف PDF للمعاينة</a><span class="muted">${esc(f.name)} — ${(f.size / 1024).toFixed(0)} كيلوبايت</span></div>`;
  };
  input.addEventListener('change', () => render(input.files[0]));
  render(input.files[0]);
}

function wireOfficialForm(form, previewBox, existingUrl, existingName) {
  const syncAll = () => {
    $$('tr', form).forEach(tr => {
      const toggles = $$('.row-toggle', tr);
      if (!toggles.length) return;
      const on = toggles.some(t => t.checked);
      $$('input:not(.row-toggle)', tr).forEach(i => i.disabled = !on);
    });
  };
  $$('.row-toggle', form).forEach(t => t.addEventListener('change', syncAll));
  syncAll();
  form.addEventListener('reset', () => setTimeout(syncAll, 0));
  wireAttachmentPreview(form.attachment, previewBox, existingUrl, existingName);
}

async function initSigSlot() {
  const slot = $('#sig-slot');
  if (!slot) return;
  inspectorSig = null;
  try {
    const sig = await Store.getSignature(session.id);
    if (sig) {
      inspectorSig = sig;
      slot.innerHTML = `<img class="sig-img" src="${esc(sig.url)}" alt="التوقيع المعتمد"><p class="muted">توقيعك المعتمد أعلاه يُنسخ تلقائياً إلى الطلب عند الحفظ، ولا يستطيع أي مستخدم آخر استخدام توقيعك أو اختيار اسمك.</p>`;
      return;
    }
  } catch (e) { /* لا يوجد توقيع محفوظ بعد */ }
  slot.innerHTML = `
    <canvas id="sig-pad" class="sig-pad" width="520" height="180"></canvas>
    <div class="form-actions" style="margin-top:8px">
      <button type="button" id="sig-clear" class="btn ghost sm-btn">مسح التوقيع</button>
      <button type="button" id="sig-save" class="btn primary sm-btn">اعتماد التوقيع وحفظه لحسابي</button>
    </div>
    <p class="muted">ارسم توقيعك مرة واحدة داخل الإطار ثم اعتمده — بعد الاعتماد يُستخدم تلقائياً في كل طلباتك، ويرتبط بحسابك فقط.</p>`;
  const cv = $('#sig-pad'), ctx = cv.getContext('2d');
  ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#183B43';
  let drawing = false;
  const pos = ev => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) * (cv.width / r.width), (ev.clientY - r.top) * (cv.height / r.height)]; };
  cv.addEventListener('pointerdown', ev => { drawing = true; const p = pos(ev); ctx.beginPath(); ctx.moveTo(p[0], p[1]); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} });
  cv.addEventListener('pointermove', ev => { if (!drawing) return; const p = pos(ev); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { drawing = false; }));
  $('#sig-clear').onclick = () => ctx.clearRect(0, 0, cv.width, cv.height);
  $('#sig-save').onclick = async () => {
    if (!cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.some(px => px !== 0)) { toast('ارسم توقيعك داخل الإطار أولاً', false); return; }
    const btn = $('#sig-save');
    btn.disabled = true; btn.textContent = 'جارِ الاعتماد…';
    try {
      inspectorSig = await Store.saveSignature(session.id, cv.toDataURL('image/png'));
      slot.innerHTML = `<img class="sig-img" src="${esc(inspectorSig.url)}" alt="التوقيع المعتمد"><p class="muted">تم اعتماد توقيعك — سيُنسخ تلقائياً عند حفظ التقرير.</p>`;
      toast('تم اعتماد توقيعك وحفظه في حسابك');
    } catch (e) {
      toast('تعذر حفظ التوقيع: ' + (e.message || ''), false);
      btn.disabled = false; btn.textContent = 'اعتماد التوقيع وحفظه لحسابي';
    }
  };
}

function viewNewRequest() {
  return `
  <section class="card">
    <h2 class="card-title">إرسال طلب جديد — الاستمارتان الرسميتان</h2>
    <p class="muted" style="margin-bottom:14px;line-height:1.9">عبّئ <b>الاستمارتين الرسميتين</b> كاملتين في هذه الصفحة (واحدة تلو الأخرى)، وأرفق <b>رخصة الحفر</b> الصادرة من منصة بلدي مع <b>معاينتها قبل الحفظ</b>، ثم اضغط زر <b>(حفظ وإرسال الطلب)</b> أسفلهما — تُحفظ الاستمارتان والرخصة والتوقيعات معًا في <b>طلب واحد برقم موحد</b>.</p>
    <form id="req-form">
      ${officialFormA()}
      ${officialFormB()}
      <div class="section-title full">مرفق رخصة الحفر — منصة بلدي (إلزامي)</div>
      <div class="field full"><label>رفع صورة أو ملف رخصة الحفر الصادرة من منصة بلدي *</label><input name="attachment" type="file" accept="image/*,.pdf" required class="file-input"></div>
      <div id="att-preview" class="att-preview full"></div>
      <div class="form-actions full">
        <button type="button" id="preview-btn" class="btn ghost">معاينة الاستمارتين قبل الإرسال</button>
        <button type="submit" class="btn primary">حفظ وإرسال الطلب</button>
        <button type="reset" class="btn ghost">تفريغ الحقول</button>
      </div>
    </form>
  </section>`;
}

function previewNewRequest() {
  const form = $('#req-form');
  const fd = new FormData(form);
  const { formA, formB } = collectOfficial(fd);
  $('#modal-title').textContent = 'معاينة الاستمارتين قبل الإرسال';
  $('#modal-body').innerHTML = officialDetailHtml({
    id: 'preview', type: 'both', status: 'new', createdAt: nowISO(),
    contractorName: session.name, contractorNo: session.contractorNo || '',
    attachmentId: '', attachmentName: (form.attachment.files[0] || {}).name || '',
    data: { requestNo: '(يُصدَر الرقم الموحد عند الحفظ)', formA, formB, history: [] }
  }, true);
  $('#modal').classList.remove('hidden');
  const pb = $('#print-btn');
  if (pb) pb.onclick = () => toast('الطباعة والتنزيل متاحة بعد حفظ الطلب', false);
}

async function submitRequest(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector('button[type=submit]');
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const miss = [];
  if (!$$('input[name="fa_nature"]:checked', form).length) miss.push('طبيعة العمل — الاستمارة الأولى');
  if (!$$('input[name="fb_nature"]:checked', form).length) miss.push('طبيعة العمل — الاستمارة الثانية');
  if (!OFF.samples.some(([id]) => form.querySelector(`input[name="fa_sample_${id}"]:checked`))) miss.push('اختيار مرحلة واحدة على الأقل في (فحص عينة)');
  if (!OFF.compaction.some(([id]) => form.querySelector(`input[name="fa_dk_${id}"]:checked`))) miss.push('اختيار طبقة واحدة على الأقل في (فحص درجة الدك للموقع)');
  if (!$$('input[name="fa_period"]:checked', form).length) miss.push('وقت التسليم (صباحاً/ظهراً) — الاستمارة الأولى');
  if (!$$('input[name="fb_period"]:checked', form).length) miss.push('وقت التسليم (صباحاً/ظهراً) — الاستمارة الثانية');
  if (miss.length) { toast('أكمل الاستمارتين قبل الإرسال — ينقص: ' + miss.join('، '), false); return; }
  btn.disabled = true; btn.textContent = 'جارِ الحفظ والإرسال…';
  try {
    const file = form.attachment.files[0];
    if (!file) { toast('يرجى رفع ملف رخصة الحفر الصادرة من منصة بلدي', false); btn.disabled = false; btn.textContent = 'حفظ وإرسال الطلب'; return; }
    const att = await Store.uploadAttachment(file);
    const fd = new FormData(form);
    const { formA, formB } = collectOfficial(fd);
    const requestNo = await genRequestNo();
    const data = {
      requestNo, formA, formB,
      history: [{ at: nowISO(), by: session.name, action: 'حفظ وإرسال الطلب (الاستمارتان الرسميتان + رخصة الحفر) من المقاول — رقم الطلب ' + requestNo, note: '' }]
    };
    if (att.dataUrl) data.attachmentData = att.dataUrl;
    await Store.createRequest({
      contractorName: session.name,
      contractorNo: session.contractorNo || '',
      type: 'both',
      status: 'new',
      data: JSON.stringify(data),
      attachmentId: att.id && att.id !== 'local' ? att.id : '',
      attachmentName: att.name || ''
    });
    form.reset();
    const pv = $('#att-preview'); if (pv) pv.innerHTML = '';
    toast(`تم حفظ الطلب وإرساله بنجاح — رقم الطلب: ${requestNo}`);
    currentTab = 'myreq'; renderTabs(); renderView();
  } catch (err) {
    toast(err.message || 'تعذر إرسال الطلب', false);
    btn.disabled = false; btn.textContent = 'حفظ وإرسال الطلب';
  }
}

/* ----------------------- طلباتي (المقاول) ---------------------------- */
function reqCard(r) {
  const st = STATUS[r.status] || {};
  // خطوط الجولة السابقة لا تظهر إلا بعد خروج الطلب من حالة "جديد" (بعد إعادة الإرسال)
  const showRound = r.status !== 'new';
  const fa = r.data.formA || {};
  const loc = fa.city || r.data.district || '';
  const sub = fa.district || r.data.street || '';
  const labLine = showRound && r.data.lab
    ? `<span>نتيجة المختبر: <b class="${r.data.lab.result === 'pass' ? 'txt-ok' : 'txt-no'}">${r.data.lab.result === 'pass' ? 'ناجح' : 'غير مطابق'}</b></span>`
    : '';
  const decLine = showRound && r.data.decision
    ? `<span>قرار المشرف: <b class="${r.data.decision.decision === 'approve' ? 'txt-ok' : 'txt-no'}">${r.data.decision.decision === 'approve' ? 'معتمد' : 'مرفوض'}</b></span>`
    : '';
  return `
  <div class="req-card">
    <div class="req-head">
      <div>
        <span class="req-type">${TYPES[r.type] || ''}</span>
        <h3>${r.data.requestNo ? 'الطلب رقم ' + esc(r.data.requestNo) : 'تصريح رقم ' + esc(r.data.permitNo || '—')}</h3>
        <p>${esc(loc)}${sub ? ' — ' + esc(sub) : ''}</p>
      </div>
      <span class="badge ${st.cls}">${st.label}</span>
    </div>
    <div class="req-meta"><span>أُرسل: ${fmtDate(r.createdAt)}</span>${labLine}${decLine}</div>
    <div class="req-actions">
      <button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض التفاصيل والطباعة</button>
      ${r.status === 'rejected' ? `<button type="button" class="btn primary sm-btn" data-edit="${r.id}">تعديل وإعادة إرسال</button>` : ''}
    </div>
  </div>`;
}

function viewMyRequests() {
  const mine = requests;
  const cnt = { total: mine.length, new: 0, lab_done: 0, inspected: 0, approved: 0, rejected: 0 };
  mine.forEach(r => { if (cnt[r.status] !== undefined) cnt[r.status]++; });
  const chips = `
    <div class="chips" style="margin-bottom:14px">
      <span class="chip">إجمالي طلباتك: <b>${cnt.total}</b></span>
      <span class="chip">معتمدة: <b>${cnt.approved}</b></span>
      <span class="chip">قيد المتابعة: <b>${cnt.new + cnt.lab_done + cnt.inspected}</b></span>
      <span class="chip">مرفوضة: <b>${cnt.rejected}</b></span>
    </div>`;
  return `
  <section class="card">
    <h2 class="card-title">طلباتي وسجل الحالات</h2>
    ${chips}
    <div class="req-list">${mine.map(reqCard).join('') || '<p class="muted">لا توجد طلبات بعد — أرسل طلبك الأول من تبويب "طلب جديد".</p>'}</div>
  </section>`;
}

/* ------------------- قوائم العمل (المختبر / المراقب) ------------------ */
function viewQueue(actionLabel, allowedStatus, hint) {
  const pending = requests.filter(r => r.status === allowedStatus).length;
  const rows = requests.map(r => `
    <tr>
      <td>${esc(r.contractorName)}</td>
      <td>${TYPES[r.type]}</td>
      <td>${esc(r.data.requestNo || r.data.permitNo || '—')}</td>
      <td>${esc(r.data.district || '')}${r.data.street ? ' — ' + esc(r.data.street) : ''}</td>
      <td><span class="badge ${STATUS[r.status].cls}">${STATUS[r.status].label}</span></td>
      <td>${r.status === allowedStatus
        ? `<button type="button" class="btn primary sm-btn" data-open="${r.id}">${actionLabel}</button>`
        : `<button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض</button>`}</td>
    </tr>`).join('');
  return `
  <section class="card">
    <h2 class="card-title">${hint}</h2>
    <p class="muted" style="margin-bottom:12px">الطلبات الجاهزة للإجراء الآن: <b>${pending}</b></p>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>المقاول</th><th>نوع الطلب</th><th>رقم الطلب / التصريح</th><th>الموقع</th><th>الحالة</th><th>الإجراء</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6" class="muted">لا توجد طلبات بعد</td></tr>'}</tbody>
    </table></div>
  </section>`;
}

/* ---------------------- لوحة المشرف: الرئيسية ------------------------ */
function statCard(label, num, tone) {
  return `<div class="stat ${tone || ''}"><b>${num}</b><span>${label}</span></div>`;
}

function viewDash() {
  const c = { new: 0, lab_done: 0, inspected: 0, approved: 0, rejected: 0 };
  requests.forEach(r => { if (c[r.status] !== undefined) c[r.status]++; });
  const t = { repatch: 0, excavation: 0, both: 0 };
  requests.forEach(r => { t[r.type] = (t[r.type] || 0) + 1; });
  const per = {};
  requests.forEach(r => {
    const k = r.contractorName || '—';
    per[k] = per[k] || { total: 0, approved: 0, open: 0 };
    per[k].total++;
    if (r.status === 'approved') per[k].approved++;
    else if (r.status !== 'rejected') per[k].open++;
  });
  const perRows = Object.entries(per).sort((a, b) => b[1].total - a[1].total).map(([name, s]) =>
    `<tr><td>${esc(name)}</td><td>${s.total}</td><td>${s.approved}</td><td>${s.open}</td></tr>`).join('');
  const act = [];
  requests.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 7).forEach(r => {
    const h = r.data.history || [];
    const last = h[h.length - 1];
    if (last) act.push(`<div class="tl-item"><span class="tl-dot"></span><div><b>${esc(last.action)}</b><small>${esc(r.contractorName)} — ${fmtDate(last.at)}</small></div></div>`);
  });
  return `
  <section class="stats-grid">
    ${statCard('إجمالي الطلبات', requests.length, '')}
    ${statCard('بانتظار الفحص المختبري', c.new, '')}
    ${statCard('بانتظار المعاينة الميدانية', c.lab_done, 'teal')}
    ${statCard('بانتظار الاعتماد', c.inspected, 'sage')}
    ${statCard('معتمدة', c.approved, 'ok')}
    ${statCard('مرفوضة', c.rejected, 'no')}
  </section>
  <section class="card">
    <h2 class="card-title">حسب نوع الطلب</h2>
    <div class="chips">
      <span class="chip">فحص مراحل إعادة الطبقات: <b>${t.repatch}</b></span>
      <span class="chip">الاستلام النهائي لتصاريح الحفر: <b>${t.excavation}</b></span>
      <span class="chip">الاستمارتان معًا (طلبات مزدوجة): <b>${t.both}</b></span>
    </div>
  </section>
  <section class="card">
    <h2 class="card-title">ملخص المعاملات حسب المقاول</h2>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>المقاول</th><th>إجمالي الطلبات</th><th>معتمدة</th><th>قيد المتابعة</th></tr></thead>
      <tbody>${perRows || '<tr><td colspan="4" class="muted">لا توجد طلبات بعد</td></tr>'}</tbody>
    </table></div>
  </section>
  <section class="card">
    <h2 class="card-title">آخر التحركات</h2>
    <div class="timeline">${act.join('') || '<span class="muted">لا توجد تحركات بعد</span>'}</div>
  </section>`;
}

/* ---------------------- لوحة المشرف: كل الطلبات ---------------------- */
function viewAll() {
  return `
  <section class="card">
    <h2 class="card-title">جميع الطلبات</h2>
    <div class="filter-bar">
      <select id="f-status">
        <option value="">كل الحالات</option>
        ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
      </select>
      <input id="f-search" type="text" placeholder="بحث باسم المقاول أو رقم التصريح…">
    </div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>المقاول</th><th>نوع الطلب</th><th>رقم الطلب / التصريح</th><th>الموقع</th><th>الحالة</th><th>التاريخ</th><th></th></tr></thead>
      <tbody id="all-body"></tbody>
    </table></div>
  </section>`;
}

/* ------------------------- ربط أحداث العرض --------------------------- */
function bindView() {
  $$('#view [data-open]').forEach(b => b.onclick = () => openRequest(b.dataset.open));
  $$('#view [data-edit]').forEach(b => b.onclick = () => openEditRequest(b.dataset.edit));

  if (session.role === 'contractor' && currentTab === 'new') {
    const form = $('#req-form');
    if (form) {
      form.onsubmit = submitRequest;
      wireOfficialForm(form, $('#att-preview'));
      const pb = $('#preview-btn');
      if (pb) pb.onclick = previewNewRequest;
    }
  }

  if (session.role === 'supervisor' && currentTab === 'all') {
    const fill = () => {
      const st = $('#f-status').value;
      const q = ($('#f-search').value || '').trim();
      const list = requests.filter(r =>
        (!st || r.status === st) &&
        (!q || (r.contractorName || '').includes(q) || (r.data.permitNo || '').includes(q) || (r.data.requestNo || '').includes(q)));
      $('#all-body').innerHTML = list.map(r => `
        <tr>
          <td>${esc(r.contractorName)}</td>
          <td>${TYPES[r.type]}</td>
          <td>${esc(r.data.requestNo || r.data.permitNo || '—')}</td>
          <td>${esc(r.data.district || '')}${r.data.street ? ' — ' + esc(r.data.street) : ''}</td>
          <td><span class="badge ${STATUS[r.status].cls}">${STATUS[r.status].label}</span></td>
          <td>${fmtDate(r.createdAt)}</td>
          <td><button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض</button></td>
        </tr>`).join('') || '<tr><td colspan="7" class="muted">لا توجد نتائج مطابقة</td></tr>';
      $$('#all-body [data-open]').forEach(b => b.onclick = () => openRequest(b.dataset.open));
    };
    $('#f-status').onchange = fill;
    $('#f-search').oninput = fill;
    fill();
  }
}

/* --------------------- نافذة التفاصيل والإجراءات --------------------- */
function actionFormHtml(r) {
  if (session.role === 'lab' && r.status === 'new') {
    return `
    <form id="act-form" class="subcard">
      <h4>إدخال نتائج الفحص المختبري</h4>
      <div class="form-grid">
        <div class="field"><label>الاختبارات المنفذة *</label><input name="tests" required placeholder="مثال: الكثافة، العمق، النعومة"></div>
        <div class="field"><label>النتيجة *</label>
          <select name="result" required>
            <option value="pass">ناجح / مطابق</option>
            <option value="fail">غير مطابق</option>
          </select></div>
        <div class="field"><label>الفني المسؤول *</label><input name="tech" required></div>
        <div class="field"><label>تاريخ الفحص *</label><input name="date" type="date" value="${today()}" required></div>
        <div class="field full"><label>تفاصيل القيم والمقاييس</label><textarea name="values" rows="2" placeholder="قيم الاختبارات ومقارنتها بالمواصفات"></textarea></div>
        <div class="field full"><label>ملاحظات المختبر</label><textarea name="notes" rows="2"></textarea></div>
      </div>
      <div class="form-actions"><button class="btn primary" type="submit">حفظ النتيجة وإرسالها للمعاينة</button></div>
    </form>`;
  }
  if (session.role === 'inspector' && r.status === 'lab_done') {
    return `
    <form id="act-form" class="subcard">
      <h4>تقرير المتابعة الميدانية</h4>
      ${r.data.lab && r.data.lab.result === 'fail' ? '<p class="warn-note">تنبيه: نتيجة الفحص المختبري غير مطابقة.</p>' : ''}
      <div class="form-grid">
        <div class="field"><label>حالة الموقع *</label>
          <select name="condition" required>
            <option>مطابق للمواصفات</option>
            <option>مطابق مع ملاحظات بسيطة</option>
            <option>يحتاج إعادة تنفيذ</option>
          </select></div>
        <div class="field"><label>تاريخ المعاينة *</label><input name="date" type="date" value="${today()}" required></div>
        <div class="field full"><label>الملاحظات الميدانية *</label><textarea name="notes" rows="3" required placeholder="وصف حالة الموقع والملاحظات"></textarea></div>
      </div>
      <div class="sig-section">
        <h4>توقيع المراقب المعتمد — مرتبط بحساب الدخول</h4>
        <div class="field"><label>اسم المراقب (من حسابك — لا يمكن اختيار اسم مراقب آخر)</label>
          <select disabled><option selected>${esc(session.name)}</option></select></div>
        <div id="sig-slot" class="sig-slot"><span class="muted">جارِ تحميل التوقيع المعتمد…</span></div>
        <div class="field"><label>التاريخ والوقت (يُسجلان تلقائياً مع التوقيع)</label><input value="${fmtDate(nowISO())}" disabled></div>
      </div>
      <div class="form-actions"><button class="btn primary" type="submit">حفظ التقرير وإرساله للاعتماد</button></div>
    </form>`;
  }
  if (session.role === 'supervisor' && r.status !== 'approved' && r.status !== 'rejected') {
    return `
    <form id="act-form" class="subcard">
      <h4>قرار المشرف</h4>
      ${r.status !== 'inspected' ? '<p class="warn-note">تنبيه: لم تكتمل بعد مرحلة المختبر أو المعاينة الميدانية لهذا الطلب.</p>' : ''}
      <div class="form-grid">
        <div class="field"><label>القرار *</label>
          <select name="decision" required>
            <option value="approve">اعتماد الطلب</option>
            <option value="reject">رفض الطلب</option>
          </select></div>
        <div class="field full"><label>تعليق المشرف</label><textarea name="comment" rows="2"></textarea></div>
      </div>
      <div class="form-actions"><button class="btn primary" type="submit">تسجيل القرار</button></div>
    </form>`;
  }
  return '';
}

/* الكتل المشتركة بين العرض القديم والعرض الرسمي */
function labBlock(d, showRound) {
  if (!(showRound && d.lab)) return '';
  return `
    <div class="subcard">
      <h4>نتائج الفحص المختبري</h4>
      <div class="kv-grid">${[
        ['النتيجة', `<span class="${d.lab.result === 'pass' ? 'txt-ok' : 'txt-no'}">${d.lab.result === 'pass' ? 'ناجح / مطابق' : 'غير مطابق'}</span>`],
        ['الاختبارات', esc(d.lab.tests)],
        ['الفني المسؤول', esc(d.lab.tech)],
        ['تاريخ الفحص', esc(d.lab.date)],
        ['تفاصيل القيم', esc(d.lab.values)],
        ['ملاحظات المختبر', esc(d.lab.notes)]
      ].filter(p => p[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    </div>`;
}
function inspBlock(d, showRound) {
  if (!(showRound && d.inspection)) return '';
  return `
    <div class="subcard">
      <h4>تقرير المتابعة الميدانية وتوقيع المراقب المعتمد</h4>
      <div class="kv-grid">${[
        ['حالة الموقع', esc(d.inspection.condition)],
        ['المراقب', esc(d.inspection.by)],
        ['تاريخ المعاينة', esc(d.inspection.date)],
        ['وقت التوقيع', d.inspection.signedAt ? fmtDate(d.inspection.signedAt) : ''],
        ['الملاحظات الميدانية', esc(d.inspection.notes)]
      ].filter(p => p[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      ${d.inspection.sigUrl ? `<img class="sig-img-inline" src="${esc(d.inspection.sigUrl)}" alt="توقيع المراقب المعتمد">` : ''}
    </div>`;
}
function decBlock(d, showRound) {
  if (!(showRound && d.decision)) return '';
  return `
    <div class="subcard">
      <h4>قرار المشرف</h4>
      <div class="kv-grid">${[
        ['القرار', `<span class="${d.decision.decision === 'approve' ? 'txt-ok' : 'txt-no'}">${d.decision.decision === 'approve' ? 'معتمد' : 'مرفوض'}</span>`],
        ['المشرف', esc(d.decision.by)],
        ['التاريخ', fmtDate(d.decision.at)],
        ['التعليق', esc(d.decision.comment)]
      ].filter(p => p[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    </div>`;
}
function histBlock(d) {
  const hist = (d.history || []).slice().reverse().map(h => `
    <div class="tl-item"><span class="tl-dot"></span>
      <div><b>${esc(h.action)}</b><small>${esc(h.by)} — ${fmtDate(h.at)}</small>${h.note ? `<p>${esc(h.note)}</p>` : ''}</div>
    </div>`).join('');
  return `<div class="subcard"><h4>سجل الحالة</h4><div class="timeline">${hist || '<span class="muted">لا توجد تحركات بعد</span>'}</div></div>`;
}
function attBlockRaw(r) {
  const attUrl = attachmentUrl(r);
  return attUrl
    ? `<a class="btn ghost sm-btn" href="${attUrl}" target="_blank" rel="noopener">عرض مرفق التصريح${r.attachmentName ? ' — ' + esc(r.attachmentName) : ''}</a>`
    : (r.attachmentName ? `<span class="muted">مرفق: ${esc(r.attachmentName)}</span>` : '<span class="muted">لا يوجد مرفق</span>');
}

/* العرض الرسمي: الاستمارتان الرسميتان تحت رقم الطلب الواحد */
function officialDetailHtml(r, previewMode) {
  const d = r.data;
  const a = d.formA || {}, b = d.formB || {};
  const st = STATUS[r.status] || {};
  const showRound = r.status !== 'new' && !previewMode;
  const rowLine = (x, withLen) => x && x.checked ? `
    <tr><td><b>☑ ${esc(x.label || '')}</b></td>${withLen ? `<td>${esc(x.length) || '—'}</td>` : ''}<td>${[x.receiver && 'اسم المستلم: ' + esc(x.receiver), x.sign && 'التوقيع: ' + esc(x.sign), x.date && 'التاريخ: ' + esc(x.date)].filter(Boolean).join(' — ') || '—'}</td></tr>`
    : `<tr><td>☐ ${esc((x && x.label) || '')}</td>${withLen ? '<td>—</td>' : ''}<td>—</td></tr>`;
  const findRow = (arr, id, label) => (arr || []).find(x => x.id === id) || { id, label, checked: false };
  const chkLine = (opts, sel) => opts.map(o => sel && sel.includes(o) ? `<span class="chk-on">☑ ${o}</span>` : `<span class="chk-off">☐ ${o}</span>`).join(' ');
  const engStamp = eng => eng && eng.name ? `${esc(eng.name)} — ${esc(eng.date || '')}${eng.time ? ' — ' + esc(eng.time) : ''}` : OFF.engPending;
  const deliverLine = f => `(س) ${esc(f.deliverS || '—')} — (د) ${esc(f.deliverM || '—')} — ${((f.period || []).join('، ')) || '—'}`;
  const sigImgOf = eng => eng && eng.sigUrl ? `<img class="sig-img-inline" src="${esc(eng.sigUrl)}" alt="توقيع مهندس المشروع">` : '';
  const cutSummary = ct => {
    const on = ((ct || {}).cuts || []).filter(x => x.checked).map(x => x.label);
    return { label: on.length ? on.join(' / ') : 'كشط / بلاط / إترلوك', checked: on.length > 0, receiver: (ct || {}).receiver, sign: (ct || {}).sign, date: (ct || {}).date };
  };
  const formABlock = `
    <div class="subcard off-block">
      <div class="off-head"><div class="off-kingdom"><span>${OFF.kingdom}</span><span>${OFF.ministry}</span><span>${OFF.amana}</span></div></div>
      <h4>${OFF.f1Title}</h4>
      <p class="off-addr-sm">${OFF.f1Addr}</p>
      <div class="kv-grid">${[
        ['اسم الشركة صاحبة الطلب', esc(a.companyName)],
        ['نأمل فحص موقع الحفر الخاص بنا في مدينة', esc(a.city)],
        ['حي', esc(a.district)],
        ['رقم الترخيص', esc(a.licenseNo)],
        ['رقم المرحلة', esc(a.stageNo)],
        ['الجهة التابع لها العمل', esc(a.workEntity)],
        ['نوع الخدمة', esc(a.serviceType)],
        ['الطول الكلي للحفر في الترخيص', a.totalLength ? esc(a.totalLength) + ' م' : '']
      ].filter(p => p[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <p><b>طبيعة العمل :</b> ${chkLine(OFF.natureA, a.nature)}</p>
      <div class="tbl-wrap"><table class="tbl off-detail-tbl">
        <thead><tr><th>البيان</th><th>الطول</th><th>الاستلام</th></tr></thead>
        <tbody>
          <tr><td colspan="3" class="sec">1/ فحص عينة</td></tr>
          ${OFF.samples.map(([id, label]) => rowLine(findRow(a.samples, id, label), true)).join('')}
          <tr><td colspan="3" class="sec">2/ فحص درجة الدك للموقع</td></tr>
          ${OFF.compaction.map(([id, label]) => rowLine(findRow(a.compaction, id, label), false)).join('')}
          ${OFF.receipts.map(([id, label]) => rowLine(findRow(a.receipts, id, label), false)).join('')}
          <tr><td colspan="3" class="sec">5/ استلام كشط / بلاط / إترلوك</td></tr>
          ${rowLine(cutSummary(a.cutTiles), false)}
        </tbody>
      </table></div>
      <div class="kv-grid">${[
        ['مهندس المشروع (الاسم/التاريخ)', engStamp(a.engineer)],
        ['طول الحفر المطلوب اختياره', a.deliverLength ? esc(a.deliverLength) + ' م' : ''],
        ['وقت تسليمها للاستشاري من المقاول', deliverLine(a)],
        ['اسم المستلم', OFF.receiver],
        ['ملاحظات', esc(a.notes)]
      ].filter(p => p[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}
      ${sigImgOf(a.engineer)}
      </div>
    </div>`;
  const formBBlock = `
    <div class="subcard off-block">
      <div class="off-head"><div class="off-kingdom"><span>${OFF.kingdom}</span><span>${OFF.ministry}</span><span>${OFF.amana}</span></div></div>
      <h4>${OFF.f2Title}</h4>
      <p class="off-addr-sm">${OFF.f2Addr}</p>
      <div class="kv-grid">${[
        ['اسم الشركة أو المؤسسة صاحبة الطلب', esc(b.companyName)],
        ['نأمل فحص موقع الحفر الخاص بنا في مدينة', esc(b.city)],
        ['حي', esc(b.district)],
        ['رقم الترخيص', esc(b.licenseNo)],
        ['رقم المرحلة', esc(b.stageNo)],
        ['الجهة التابع لها العمل', esc(b.workEntity)],
        ['نوع الخدمة', esc(b.serviceType)],
        ['الطول الكلي للحفر في الترخيص', b.totalLength ? esc(b.totalLength) + ' م' : '']
      ].filter(p => p[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <p><b>طبيعة العمل:</b> ${chkLine(OFF.natureB, b.nature)}</p>
      <div class="kv-grid">${[
        ['مهندس المشروع (الاسم/التاريخ)', engStamp(b.engineer)],
        ['وقت تسليمها للاستشاري من المقاول', deliverLine(b)],
        ['أشعار رقم', esc(b.notificationNo)],
        ['ملاحظات', esc(b.notes)],
        ['تاريخ تسليم الشهادة للأمانة', esc(b.certDate)],
        ['اسم المستلم', OFF.receiver]
      ].filter(p => p[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}
      ${sigImgOf(b.engineer)}
      </div>
    </div>`;
  return `
    <div class="status-line">
      <span class="badge ${st.cls}">${st.label}</span>
      <span class="muted">رقم الطلب: <b>${esc(d.requestNo || '—')}</b> — أُرسل في ${fmtDate(r.createdAt)}</span>
    </div>
    ${formABlock}
    ${formBBlock}
    ${labBlock(d, showRound)}${inspBlock(d, showRound)}${decBlock(d, showRound)}
    ${histBlock(d)}
    ${attBlockRaw(r)}
    ${previewMode ? '' : actionFormHtml(r)}
    ${previewMode ? '' : '<div class="form-actions"><button id="print-btn" class="btn primary" type="button">معاينة وطباعة / تنزيل PDF</button></div>'}`;
}

function detailHtml(r) {
  if (r.data.formA && r.data.formB) return officialDetailHtml(r, false);
  const st = STATUS[r.status] || {};
  const d = r.data;
  const rows = pairs => pairs.filter(p => p[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');
  // التوافق مع الطلبات القديمة (بيانات مسطحة) والجديدة (الاستمارتان داخل repatch/excavation)
  const rp = d.repatch || { layer: d.layer, execDate: d.execDate, materials: d.materials };
  const ex = d.excavation || { length: d.length, width: d.width, finishDate: d.finishDate, restore: d.restore };
  const showRound = r.status !== 'new';
  const basic = rows([
    ['اسم المقاول', esc(r.contractorName)],
    ['نوع الطلب', typeLabel(r)],
    ['رقم تصريح الحفر (بلدي)', esc(d.permitNo)],
    ['تاريخ التصريح', esc(d.permitDate)],
    ['الحي / المنطقة', esc(d.district)],
    ['اسم الشارع', esc(d.street)]
  ]);
  const oldExtra = r.type === 'repatch'
    ? rows([
        ['المرحلة المطلوب فحصها', esc(rp.layer)],
        ['تاريخ تنفيذ الطبقة', esc(rp.execDate)],
        ['الخلطة / المواد', esc(rp.materials)]
      ])
    : rows([
        ['طول الحفر (م)', esc(ex.length)],
        ['عرض الحفر (م)', esc(ex.width)],
        ['تاريخ الانتهاء من الأعمال', esc(ex.finishDate)],
        ['إعادة الرصف والتنظيف', esc(ex.restore)]
      ]);
  const bothExtra = r.type === 'both' ? `
    <div class="subcard">
      <h4>الاستمارة الأولى — فحص مرحلة إعادة طبقات الطريق</h4>
      <div class="kv-grid">${rows([
        ['المرحلة المطلوب فحصها', esc(rp.layer)],
        ['تاريخ تنفيذ الطبقة', esc(rp.execDate)],
        ['الخلطة / المواد', esc(rp.materials)]
      ])}</div>
    </div>
    <div class="subcard">
      <h4>الاستمارة الثانية — الاستلام النهائي لتصريح الحفر</h4>
      <div class="kv-grid">${rows([
        ['طول الحفر (م)', esc(ex.length)],
        ['عرض الحفر (م)', esc(ex.width)],
        ['تاريخ الانتهاء من الأعمال', esc(ex.finishDate)],
        ['إعادة الرصف والتنظيف', esc(ex.restore)]
      ])}</div>
    </div>` : '';
  const lab = showRound && d.lab ? `
    <div class="subcard">
      <h4>نتائج الفحص المختبري</h4>
      <div class="kv-grid">${rows([
        ['النتيجة', `<span class="${d.lab.result === 'pass' ? 'txt-ok' : 'txt-no'}">${d.lab.result === 'pass' ? 'ناجح / مطابق' : 'غير مطابق'}</span>`],
        ['الاختبارات', esc(d.lab.tests)],
        ['الفني المسؤول', esc(d.lab.tech)],
        ['تاريخ الفحص', esc(d.lab.date)],
        ['تفاصيل القيم', esc(d.lab.values)],
        ['ملاحظات المختبر', esc(d.lab.notes)]
      ])}</div>
    </div>` : '';
  const insp = showRound && d.inspection ? `
    <div class="subcard">
      <h4>تقرير المتابعة الميدانية</h4>
      <div class="kv-grid">${rows([
        ['حالة الموقع', esc(d.inspection.condition)],
        ['المراقب', esc(d.inspection.by)],
        ['تاريخ المعاينة', esc(d.inspection.date)],
        ['الملاحظات الميدانية', esc(d.inspection.notes)]
      ])}</div>
    </div>` : '';
  const dec = showRound && d.decision ? `
    <div class="subcard">
      <h4>قرار المشرف</h4>
      <div class="kv-grid">${rows([
        ['القرار', `<span class="${d.decision.decision === 'approve' ? 'txt-ok' : 'txt-no'}">${d.decision.decision === 'approve' ? 'معتمد' : 'مرفوض'}</span>`],
        ['المشرف', esc(d.decision.by)],
        ['التاريخ', fmtDate(d.decision.at)],
        ['التعليق', esc(d.decision.comment)]
      ])}</div>
    </div>` : '';
  const hist = (d.history || []).slice().reverse().map(h => `
    <div class="tl-item"><span class="tl-dot"></span>
      <div><b>${esc(h.action)}</b><small>${esc(h.by)} — ${fmtDate(h.at)}</small>${h.note ? `<p>${esc(h.note)}</p>` : ''}</div>
    </div>`).join('');
  const attUrl = attachmentUrl(r);
  const att = attUrl
    ? `<a class="btn ghost sm-btn" href="${attUrl}" target="_blank" rel="noopener">عرض مرفق التصريح${r.attachmentName ? ' — ' + esc(r.attachmentName) : ''}</a>`
    : (r.attachmentName ? `<span class="muted">مرفق: ${esc(r.attachmentName)}</span>` : '<span class="muted">لا يوجد مرفق</span>');
  return `
    <div class="status-line">
      <span class="badge ${st.cls}">${st.label}</span>
      <span class="muted">أُرسل في ${fmtDate(r.createdAt)}</span>
    </div>
    <div class="kv-grid">${basic}${r.type === 'both' ? '' : oldExtra}</div>
    ${bothExtra}
    ${d.notes ? `<div class="subcard"><h4>ملاحظات المقاول</h4><p>${esc(d.notes)}</p></div>` : ''}
    ${labBlock(d, showRound)}${inspBlock(d, showRound)}${decBlock(d, showRound)}
    <div class="subcard"><h4>مرفق تصريح الحفر (بلدي)</h4>${attBlockRaw(r)}</div>
    ${histBlock(d)}
    ${actionFormHtml(r)}
    <div class="form-actions"><button id="print-btn" class="btn primary" type="button">طباعة النموذج</button></div>`;
}

function openRequest(id) {
  const r = requests.find(x => x.id === id);
  if (!r) return;
  $('#modal-title').textContent = 'تفاصيل الطلب — ' + typeLabel(r);
  $('#modal-body').innerHTML = detailHtml(r);
  $('#modal').classList.remove('hidden');
  $('#print-btn').onclick = () => buildPrint(r);
  if (session.role === 'inspector') initSigSlot();
  const af = $('#act-form');
  if (af) af.onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(af);
    if (session.role === 'lab') saveLab(r, fd);
    else if (session.role === 'inspector') saveInspection(r, fd);
    else if (session.role === 'supervisor') saveDecision(r, fd);
  };
}

async function saveLab(r, fd) {
  const data = { ...r.data };
  data.lab = {
    tests: fd.get('tests') || '', result: fd.get('result') || 'pass', tech: fd.get('tech') || '',
    date: fd.get('date') || '', values: fd.get('values') || '', notes: fd.get('notes') || ''
  };
  data.history = [...(r.data.history || []), {
    at: nowISO(), by: session.name, action: 'إدخال نتيجة الفحص المختبري',
    note: data.lab.result === 'pass' ? 'النتيجة ناجحة / مطابقة' : 'النتيجة غير مطابقة'
  }];
  try {
    await Store.updateRequest(r.id, { status: 'lab_done', data: JSON.stringify(data) });
    $('#modal').classList.add('hidden');
    toast('تم حفظ نتيجة الفحص المختبري وإرسال الطلب للمعاينة الميدانية');
    renderView();
  } catch (e) { toast('تعذر الحفظ: ' + e.message, false); }
}

async function saveInspection(r, fd) {
  if (!inspectorSig) { toast('يرجى اعتماد توقيعك أولاً — ارسم توقيعك ثم اضغط (اعتماد التوقيع وحفظه لحسابي)', false); return; }
  const data = { ...r.data };
  data.inspection = {
    condition: fd.get('condition') || '', by: session.name,
    date: fd.get('date') || '', notes: fd.get('notes') || '',
    sigId: inspectorSig.id || '', sigUrl: inspectorSig.url || '', signedAt: nowISO()
  };
  // ختم مهندس المشروع في الاستمارتين الرسميتين بهوية المراقب وتوقيعه المعتمد
  const stamp = { name: session.name, sigId: inspectorSig.id || '', sigUrl: inspectorSig.url || '', date: today(), time: new Date().toTimeString().slice(0, 5) };
  if (data.formA) data.formA.engineer = stamp;
  if (data.formB) data.formB.engineer = stamp;
  data.history = [...(r.data.history || []), {
    at: nowISO(), by: session.name, action: 'تقرير المتابعة الميدانية + توقيع المراقب المعتمد', note: data.inspection.condition
  }];
  try {
    await Store.updateRequest(r.id, { status: 'inspected', data: JSON.stringify(data) });
    $('#modal').classList.add('hidden');
    toast('تم حفظ تقرير المعاينة الميدانية وتوقيع المراقب وإرسال الطلب لاعتماد المشرف');
    renderView();
  } catch (e) { toast('تعذر الحفظ: ' + e.message, false); }
}

async function saveDecision(r, fd) {
  const decision = fd.get('decision') || 'approve';
  const data = { ...r.data };
  data.decision = { decision, comment: fd.get('comment') || '', by: session.name, at: nowISO() };
  data.history = [...(r.data.history || []), {
    at: nowISO(), by: session.name,
    action: decision === 'approve' ? 'اعتماد الطلب من المشرف' : 'رفض الطلب من المشرف',
    note: fd.get('comment') || ''
  }];
  try {
    await Store.updateRequest(r.id, { status: decision === 'approve' ? 'approved' : 'rejected', data: JSON.stringify(data) });
    $('#modal').classList.add('hidden');
    toast(decision === 'approve' ? 'تم اعتماد الطلب' : 'تم رفض الطلب');
    renderView();
  } catch (e) { toast('تعذر الحفظ: ' + e.message, false); }
}

/* ------------- تعديل الطلب المرفوض وإعادة إرساله (المقاول) ------------- */
function openEditRequest(id) {
  const r = requests.find(x => x.id === id);
  if (!r) return;
  $('#modal-title').textContent = 'تعديل الطلب وإعادة إرساله — ' + typeLabel(r);
  $('#modal-body').innerHTML = editFormHtml(r);
  $('#modal').classList.remove('hidden');
  const ef = $('#edit-form');
  if (ef) {
    ef.onsubmit = e => submitEditRequest(e, id);
    if (r.data.formA && r.data.formB) wireOfficialForm(ef, $('#edit-att-preview'), attachmentUrl(r), r.attachmentName);
  }
}

function editFormHtml(r) {
  const d = r.data;
  if (d.formA && d.formB) {
    const attUrl = attachmentUrl(r);
    return `
    ${d.decision && d.decision.decision === 'reject' ? `<p class="warn-note">سبب الرفض من المشرف: ${esc(d.decision.comment || 'غير مذكور')} — عدّل بيانات الاستمارتين الرسميتين ثم أعد إرسال الطلب كاملاً بنفس رقم الطلب، وسيبدأ دورة مراجعة جديدة.</p>` : ''}
    <form id="edit-form">
      ${officialFormA(d.formA)}
      ${officialFormB(d.formB)}
      <div class="section-title full">مرفق رخصة الحفر — منصة بلدي</div>
      <div class="field full"><label>استبدال مرفق الرخصة (اختياري — اتركه فارغاً للإبقاء على المرفق الحالي)</label><input name="attachment" type="file" accept="image/*,.pdf" class="file-input"></div>
      <div id="edit-att-preview" class="att-preview full">${attUrl ? attPreviewHtml(attUrl, r.attachmentName) : ''}</div>
      <div class="form-actions full"><button class="btn primary" type="submit">حفظ التعديلات وإعادة إرسال الطلب</button></div>
    </form>`;
  }
  // التوافق مع الطلبات القديمة (بيانات مسطحة)
  const rp = d.repatch || { layer: d.layer, execDate: d.execDate, materials: d.materials };
  const ex = d.excavation || { length: d.length, width: d.width, finishDate: d.finishDate, restore: d.restore };
  const selLayer = LAYERS.map(l => `<option${l === rp.layer ? ' selected' : ''}>${l}</option>`).join('');
  const selRestore = RESTORES.map(x => `<option${x === ex.restore ? ' selected' : ''}>${x}</option>`).join('');
  return `
  ${d.decision && d.decision.decision === 'reject' ? `<p class="warn-note">سبب الرفض من المشرف: ${esc(d.decision.comment || 'غير مذكور')} — عدّل بيانات الاستمارتين ثم أعد إرسالهما معًا، وسيبدأ الطلب دورة مراجعة جديدة.</p>` : ''}
  <form id="edit-form" class="form-grid">
    <div class="section-title full">بيانات تصريح الحفر (بلدي) — مشتركة بين الاستمارتين</div>
    <div class="field"><label>رقم تصريح الحفر (بلدي) *</label><input name="permitNo" required value="${esc(d.permitNo || '')}"></div>
    <div class="field"><label>تاريخ التصريح *</label><input name="permitDate" type="date" required value="${esc(d.permitDate || '')}"></div>
    <div class="field"><label>الحي / المنطقة *</label><input name="district" required value="${esc(d.district || '')}"></div>
    <div class="field"><label>اسم الشارع *</label><input name="street" required value="${esc(d.street || '')}"></div>

    <div class="dual-grid full">
      <div class="form-pane">
        <div class="pane-head">
          <span class="pane-num">الاستمارة الأولى</span>
          <strong>فحص مرحلة إعادة طبقات الطريق</strong>
          <span class="pane-desc">طلب فحص أحد مراحل رصف الطبقات قبل متابعة الأعمال، مع إرفاق تصريح الحفر من بلدي</span>
        </div>
        <div class="field"><label>المرحلة المطلوب فحصها *</label>
          <select name="rp_layer" required>
            <option value="">اختر المرحلة…</option>
            ${selLayer}
          </select></div>
        <div class="field"><label>تاريخ تنفيذ الطبقة</label><input name="rp_execDate" type="date" value="${esc(rp.execDate || '')}"></div>
        <div class="field"><label>نوع الخلطة / المواد المستخدمة</label><input name="rp_materials" value="${esc(rp.materials || '')}"></div>
      </div>
      <div class="form-pane">
        <div class="pane-head">
          <span class="pane-num">الاستمارة الثانية</span>
          <strong>الاستلام النهائي لتصريح الحفر</strong>
          <span class="pane-desc">طلب الاعتماد النهائي بعد إتمام الأعمال وإعادة الرصف والتنظيف، مع إرفاق التصريح</span>
        </div>
        <div class="field"><label>طول الحفر (م) *</label><input name="ex_length" type="number" min="0" step="0.1" required value="${esc(ex.length || '')}"></div>
        <div class="field"><label>عرض الحفر (م) *</label><input name="ex_width" type="number" min="0" step="0.1" required value="${esc(ex.width || '')}"></div>
        <div class="field"><label>تاريخ الانتهاء من الأعمال *</label><input name="ex_finishDate" type="date" required value="${esc(ex.finishDate || '')}"></div>
        <div class="field"><label>حالة إعادة الرصف والتنظيف *</label>
          <select name="ex_restore" required>
            <option value="">اختر…</option>
            ${selRestore}
          </select></div>
      </div>
    </div>

    <div class="field full"><label>ملاحظات المقاول</label><textarea name="notes" rows="3">${esc(d.notes || '')}</textarea></div>
    <div class="field full"><label>استبدال مرفق التصريح (اختياري — اتركه فارغًا للإبقاء على المرفق الحالي)</label><input name="attachment" type="file" accept="image/*,.pdf" class="file-input"></div>
    <div class="form-actions full"><button class="btn primary" type="submit">حفظ التعديلات وإعادة إرسال الاستمارتين</button></div>
  </form>`;
}

async function submitEditRequest(e, id) {
  e.preventDefault();
  const form = e.target;
  const r = requests.find(x => x.id === id);
  if (!r) return;
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = 'جارِ الحفظ وإعادة الإرسال…';
  // (يُرسل التعديل للاستمارتين معًا في نفس الطلب)
  try {
    const file = form.attachment.files[0];
    let att = null;
    if (file && file.size) att = await Store.uploadAttachment(file);
    const fd = new FormData(form);
    const data = { ...r.data };
    if (r.data.formA && r.data.formB) {
      const miss = officialMissing(form);
      if (miss.length) {
        toast('أكمل الاستمارتين قبل إعادة الإرسال — ينقص: ' + miss.join('، '), false);
        btn.disabled = false; btn.textContent = 'حفظ التعديلات وإعادة إرسال الطلب';
        return;
      }
      const off = collectOfficial(fd);
      off.formA.engineer = r.data.formA.engineer || null;
      off.formB.engineer = r.data.formB.engineer || null;
      data.formA = off.formA; data.formB = off.formB;
    } else {
      const g = k => { const v = fd.get(k); return v ? String(v) : ''; };
      data.permitNo = g('permitNo'); data.permitDate = g('permitDate');
      data.district = g('district'); data.street = g('street');
      data.repatch = { layer: g('rp_layer'), execDate: g('rp_execDate'), materials: g('rp_materials') };
      data.excavation = { length: g('ex_length'), width: g('ex_width'), finishDate: g('ex_finishDate'), restore: g('ex_restore') };
      data.notes = g('notes');
    }
    if (att && att.dataUrl) data.attachmentData = att.dataUrl;
    data.history = [...(r.data.history || []), {
      at: nowISO(), by: session.name,
      action: 'تعديل الطلب وإعادة إرساله من المقاول بعد الرفض',
      note: ''
    }];
    const patch = { status: 'new', data: JSON.stringify(data) };
    if (att) {
      patch.attachmentId = att.id && att.id !== 'local' ? att.id : '';
      patch.attachmentName = att.name || '';
    }
    await Store.updateRequest(id, patch);
    $('#modal').classList.add('hidden');
    toast('تم حفظ التعديلات وإعادة إرسال الطلب — بدأ دورة مراجعة جديدة');
    renderView();
  } catch (err) {
    toast('تعذر حفظ التعديلات: ' + (err.message || ''), false);
    btn.disabled = false; btn.textContent = 'حفظ التعديلات وإعادة إرسال الطلب';
  }
}

/* الطباعة الرسمية: الاستمارتان الرسميتان في وثيقة واحدة */
function officialPrintHtml(r) {
  const d = r.data;
  const a = d.formA || {}, b = d.formB || {};
  const attUrl = attachmentUrl(r);
  const findRow = (arr, id, label) => (arr || []).find(x => x.id === id) || { id, label, checked: false };
  const pro = (x, withLen) => `<tr><th>${x.checked ? '☑' : '☐'} ${esc(x.label || '')}</th>${withLen ? `<td>${esc(x.length) || '—'}</td>` : ''}<td>${[x.receiver && 'اسم المستلم: ' + esc(x.receiver), x.sign && 'التوقيع: ' + esc(x.sign), x.date && 'التاريخ: ' + esc(x.date)].filter(Boolean).join(' — ') || '—'}</td></tr>`;
  const chkLine = (opts, sel) => opts.map(o => sel && sel.includes(o) ? '☑ ' + o : '☐ ' + o).join(' — ');
  const engRow = f => `<tr><th>مهندس المشروع (الاسم/التوقيع/التاريخ)</th><td>${esc((f.engineer || {}).name || '—')} ${(f.engineer || {}).sigUrl ? `<img class="p-sig" src="${esc(f.engineer.sigUrl)}" alt="التوقيع">` : ''} — ${esc((f.engineer || {}).date || '')} ${esc((f.engineer || {}).time || '')}</td></tr>`;
  const deliverRow = (f, label) => `<tr><th>${label}</th><td>(س) ${esc(f.deliverS || '—')} — (د) ${esc(f.deliverM || '—')} — ${((f.period || []).join('، ')) || '—'}</td></tr>`;
  const cutSummary = ct => {
    const on = ((ct || {}).cuts || []).filter(x => x.checked).map(x => x.label);
    return { label: on.length ? on.join(' / ') : 'كشط / بلاط / إترلوك', checked: on.length > 0, receiver: (ct || {}).receiver, sign: (ct || {}).sign, date: (ct || {}).date };
  };
  return `
  <div class="print-doc">
    <div class="print-head">
      <div class="print-logo"></div>
      <div><h2>منصة وصل</h2><h3>الطلب رقم ${esc(d.requestNo || '—')} — ${(STATUS[r.status] || {}).label || ''}</h3></div>
    </div>
    <div class="p-off-head"><span>${OFF.kingdom}</span><span>${OFF.ministry}</span><span>${OFF.amana}</span></div>
    <h3 class="p-off-title">${OFF.f1Title}</h3>
    <p class="p-addr">${OFF.f1Addr}</p>
    <table class="print-tbl">
      <tr><th>اسم الشركة صاحبة الطلب</th><td colspan="3">${esc(a.companyName)}</td></tr>
      <tr><th>نأمل فحص موقع الحفر الخاص بنا في مدينة</th><td>${esc(a.city)}</td><th>حي</th><td>${esc(a.district)}</td></tr>
      <tr><th>رقم الترخيص</th><td>${esc(a.licenseNo)}</td><th>رقم المرحلة</th><td>${esc(a.stageNo)}</td></tr>
      <tr><th>الجهة التابع لها العمل</th><td colspan="3">${esc(a.workEntity)}</td></tr>
      <tr><th>نوع الخدمة</th><td>${esc(a.serviceType)}</td><th>الطول الكلي للحفر في الترخيص</th><td>${esc(a.totalLength)} م</td></tr>
      <tr><th>طبيعة العمل</th><td colspan="3">${chkLine(OFF.natureA, a.nature)}</td></tr>
    </table>
    <table class="print-tbl">
      <tr><th colspan="3" class="print-sec">1/ فحص عينة</th></tr>
      ${OFF.samples.map(([id, label]) => pro(findRow(a.samples, id, label), true)).join('')}
      <tr><th colspan="3" class="print-sec">2/ فحص درجة الدك للموقع</th></tr>
      ${OFF.compaction.map(([id, label]) => pro(findRow(a.compaction, id, label), false)).join('')}
      ${OFF.receipts.map(([id, label]) => pro(findRow(a.receipts, id, label), false)).join('')}
      <tr><th colspan="3" class="print-sec">5/ استلام كشط / بلاط / إترلوك</th></tr>
      ${pro(cutSummary(a.cutTiles), false)}
    </table>
    <table class="print-tbl">
      ${engRow(a)}
      <tr><th>طول الحفر المطلوب اختياره</th><td>${esc(a.deliverLength)} م</td></tr>
      ${deliverRow(a, 'وقت تسليمها للاستشاري من المقاول')}
      <tr><th>اسم المستلم</th><td>${OFF.receiver}</td></tr>
      <tr><th>ملاحظات</th><td>${esc(a.notes)}</td></tr>
    </table>
    <h3 class="p-off-title">${OFF.f2Title}</h3>
    <p class="p-addr">${OFF.f2Addr}</p>
    <table class="print-tbl">
      <tr><th>اسم الشركة أو المؤسسة صاحبة الطلب</th><td colspan="3">${esc(b.companyName)}</td></tr>
      <tr><th>نأمل فحص موقع الحفر الخاص بنا في مدينة</th><td>${esc(b.city)}</td><th>حي</th><td>${esc(b.district)}</td></tr>
      <tr><th>رقم الترخيص</th><td>${esc(b.licenseNo)}</td><th>رقم المرحلة</th><td>${esc(b.stageNo)}</td></tr>
      <tr><th>الجهة التابع لها العمل</th><td colspan="3">${esc(b.workEntity)}</td></tr>
      <tr><th>نوع الخدمة</th><td>${esc(b.serviceType)}</td><th>الطول الكلي للحفر في الترخيص</th><td>${esc(b.totalLength)} م</td></tr>
      <tr><th>طبيعة العمل</th><td colspan="3">${chkLine(OFF.natureB, b.nature)}</td></tr>
      ${engRow(b)}
      ${deliverRow(b, 'وقت تسليمها للاستشاري من المقاول')}
      <tr><th>أشعار رقم</th><td colspan="3">${esc(b.notificationNo)}</td></tr>
      <tr><th>ملاحظات</th><td colspan="3">${esc(b.notes)}</td></tr>
      <tr><th>تاريخ تسليم الشهادة للأمانة</th><td>${esc(b.certDate)}</td><th>اسم المستلم</th><td>${OFF.receiver}</td></tr>
    </table>
    <table class="print-tbl">
      <tr><th>اسم المقاول</th><td>${esc(r.contractorName)}</td><th>رقم المقاول</th><td>${esc(r.contractorNo)}</td></tr>
      ${d.lab ? `<tr><th>نتيجة الفحص المختبري</th><td colspan="3"><b>${d.lab.result === 'pass' ? 'ناجح / مطابق' : 'غير مطابق'}</b> — الاختبارات: ${esc(d.lab.tests)}</td></tr>` : ''}
      ${d.inspection ? `<tr><th>حالة الموقع (المعاينة)</th><td colspan="3">${esc(d.inspection.condition)} — ${esc(d.inspection.by)}</td></tr>` : ''}
      ${d.decision ? `<tr><th>قرار المشرف</th><td colspan="3"><b>${d.decision.decision === 'approve' ? 'معتمد' : 'مرفوض'}</b> — ${esc(d.decision.by)}</td></tr>` : ''}
    </table>
    <div class="print-att"><b>المرفقات:</b> ملف رخصة الحفر الصادر من منصة بلدي — ${r.attachmentName ? `<a href="${attUrl || '#'}" target="_blank">${esc(r.attachmentName)}</a>` : '—'} (الملف مرفق مع الطلب ولا يُدمج داخل الاستمارة)</div>
    <p class="print-foot">طُبع من منصة وصل في ${fmtDate(nowISO())}</p>
    <p class="print-tip">لتنزيل الاستمارتين في ملف PDF واحد: من نافذة الطباعة اختر الوجهة (حفظ كـ PDF).</p>
  </div>`;
}

/* ----------------------------- الطباعة ------------------------------- */
function buildPrint(r) {
  if (r.data.formA && r.data.formB) {
    $('#print-area').innerHTML = officialPrintHtml(r);
    window.print();
    return;
  }
  const d = r.data;
  const cell = (k, v) => `<tr><th>${k}</th><td>${esc(v) || '—'}</td></tr>`;
  const labRows = d.lab ? `
    <tr><th>نتيجة الفحص المختبري</th><td colspan="3"><b>${d.lab.result === 'pass' ? 'ناجح / مطابق' : 'غير مطابق'}</b> — الاختبارات: ${esc(d.lab.tests)}</td></tr>
    <tr><th>الفني المسؤول</th><td>${esc(d.lab.tech)}</td><th>تاريخ الفحص</th><td>${esc(d.lab.date)}</td></tr>
    <tr><th>تفاصيل القيم</th><td colspan="3">${esc(d.lab.values)}</td></tr>
    <tr><th>ملاحظات المختبر</th><td colspan="3">${esc(d.lab.notes)}</td></tr>` : '';
  const inspRows = d.inspection ? `
    <tr><th>حالة الموقع (المعاينة)</th><td>${esc(d.inspection.condition)}</td><th>تاريخ المعاينة</th><td>${esc(d.inspection.date)}</td></tr>
    <tr><th>المراقب الميداني</th><td>${esc(d.inspection.by)}</td><th></th><td></td></tr>
    <tr><th>الملاحظات الميدانية</th><td colspan="3">${esc(d.inspection.notes)}</td></tr>` : '';
  const decRows = d.decision ? `
    <tr><th>قرار المشرف</th><td><b>${d.decision.decision === 'approve' ? 'معتمد' : 'مرفوض'}</b></td><th>المشرف</th><td>${esc(d.decision.by)}</td></tr>
    <tr><th>تعليق المشرف</th><td colspan="3">${esc(d.decision.comment)}</td></tr>` : '';
  const rp = d.repatch || { layer: d.layer, execDate: d.execDate, materials: d.materials };
  const ex = d.excavation || { length: d.length, width: d.width, finishDate: d.finishDate, restore: d.restore };
  const typeRows = r.type === 'both' ? `
    <tr><th colspan="4" class="print-sec">الاستمارة الأولى — فحص مرحلة إعادة طبقات الطريق</th></tr>
    <tr><th>المرحلة المطلوب فحصها</th><td>${esc(rp.layer)}</td><th>تاريخ تنفيذ الطبقة</th><td>${esc(rp.execDate)}</td></tr>
    <tr><th>الخلطة / المواد</th><td colspan="3">${esc(rp.materials)}</td></tr>
    <tr><th colspan="4" class="print-sec">الاستمارة الثانية — الاستلام النهائي لتصريح الحفر</th></tr>
    <tr><th>طول الحفر</th><td>${esc(ex.length)} م</td><th>عرض الحفر</th><td>${esc(ex.width)} م</td></tr>
    <tr><th>تاريخ الانتهاء من الأعمال</th><td>${esc(ex.finishDate)}</td><th>إعادة الرصف والتنظيف</th><td>${esc(ex.restore)}</td></tr>`
    : (r.type === 'repatch' ? `
    <tr><th>المرحلة المطلوب فحصها</th><td>${esc(rp.layer)}</td><th>تاريخ تنفيذ الطبقة</th><td>${esc(rp.execDate)}</td></tr>
    <tr><th>الخلطة / المواد</th><td colspan="3">${esc(rp.materials)}</td></tr>` : `
    <tr><th>طول الحفر</th><td>${esc(ex.length)} م</td><th>عرض الحفر</th><td>${esc(ex.width)} م</td></tr>
    <tr><th>تاريخ الانتهاء من الأعمال</th><td>${esc(ex.finishDate)}</td><th>إعادة الرصف والتنظيف</th><td>${esc(ex.restore)}</td></tr>`);
  $('#print-area').innerHTML = `
  <div class="print-doc">
    <div class="print-head">
      <div class="print-logo"></div>
      <div><h2>منصة وصل</h2><h3>${typeLabel(r)}</h3></div>
    </div>
    <table class="print-tbl">
      <tr><th>اسم المقاول</th><td>${esc(r.contractorName)}</td><th>رقم المقاول</th><td>${esc(r.contractorNo)}</td></tr>
      <tr><th>رقم تصريح الحفر (بلدي)</th><td>${esc(d.permitNo)}</td><th>تاريخ التصريح</th><td>${esc(d.permitDate)}</td></tr>
      <tr><th>الحي / المنطقة</th><td>${esc(d.district)}</td><th>اسم الشارع</th><td>${esc(d.street)}</td></tr>
      ${typeRows}
      <tr><th>ملاحظات المقاول</th><td colspan="3">${esc(d.notes)}</td></tr>
      ${labRows}${inspRows}${decRows}
    </table>
    <div class="print-signs">
      <div>المقاول<br><span>${esc(r.contractorName)}</span><br>التوقيع: ....................</div>
      <div>المختبر<br><span>${d.lab ? esc(d.lab.tech) : ''}</span><br>التوقيع: ....................</div>
      <div>المراقب الميداني<br><span>${d.inspection ? esc(d.inspection.by) : ''}</span><br>التوقيع: ....................</div>
      <div>اعتماد المشرف<br><span>${d.decision ? esc(d.decision.by) : ''}</span><br>التوقيع والختم: ....................</div>
    </div>
    <p class="print-foot">طُبع من منصة وصل في ${fmtDate(nowISO())}</p>
  </div>`;
  window.print();
}

/* ------------------------------ البداية ------------------------------ */
seedLocal();
session = readLS(LS.session, null);

$('#modal-close').onclick = () => $('#modal').classList.add('hidden');
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') $('#modal').classList.add('hidden'); });
$('#logout-btn').onclick = () => { localStorage.removeItem(LS.session); location.reload(); };

bindLogin();

if (session && session.name && session.role) enterApp();
