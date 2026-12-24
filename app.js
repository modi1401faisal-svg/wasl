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

function viewNewRequest() {
  return `
  <section class="card">
    <h2 class="card-title">إرسال طلب جديد</h2>
    <p class="muted" style="margin-bottom:14px;line-height:1.9">عبّئ <b>الاستمارتين</b> جنب بعض أدناه، ثم اضغط زر <b>الحفظ والإرسال</b> في الأسفل — سيُرسلان معًا كطلب واحد.</p>
    <form id="req-form" class="form-grid">
      <div class="section-title full">بيانات تصريح الحفر (بلدي) — مشتركة بين الاستمارتين</div>
      <div class="field"><label>رقم تصريح الحفر (بلدي) *</label><input name="permitNo" required placeholder="مثال: BL-2026-000000"></div>
      <div class="field"><label>تاريخ التصريح *</label><input name="permitDate" type="date" required></div>
      <div class="field"><label>الحي / المنطقة *</label><input name="district" required placeholder="اسم الحي"></div>
      <div class="field"><label>اسم الشارع *</label><input name="street" required placeholder="اسم الشارع أو رقمه"></div>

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
              ${LAYERS.map(l => `<option>${l}</option>`).join('')}
            </select></div>
          <div class="field"><label>تاريخ تنفيذ الطبقة</label><input name="rp_execDate" type="date"></div>
          <div class="field"><label>نوع الخلطة / المواد المستخدمة</label><input name="rp_materials" placeholder="مثال: خلطة أسفلتية بدرجة …"></div>
        </div>
        <div class="form-pane">
          <div class="pane-head">
            <span class="pane-num">الاستمارة الثانية</span>
            <strong>الاستلام النهائي لتصريح الحفر</strong>
            <span class="pane-desc">طلب الاعتماد النهائي بعد إتمام الأعمال وإعادة الرصف والتنظيف، مع إرفاق التصريح</span>
          </div>
          <div class="field"><label>طول الحفر (م) *</label><input name="ex_length" type="number" min="0" step="0.1" required></div>
          <div class="field"><label>عرض الحفر (م) *</label><input name="ex_width" type="number" min="0" step="0.1" required></div>
          <div class="field"><label>تاريخ الانتهاء من الأعمال *</label><input name="ex_finishDate" type="date" required></div>
          <div class="field"><label>حالة إعادة الرصف والتنظيف *</label>
            <select name="ex_restore" required>
              <option value="">اختر…</option>
              ${RESTORES.map(x => `<option>${x}</option>`).join('')}
            </select></div>
        </div>
      </div>

      <div class="field full"><label>ملاحظات المقاول</label><textarea name="notes" rows="3" placeholder="أي ملاحظات تخص الطلب"></textarea></div>
      <div class="field full"><label>مرفق تصريح الحفر من بلدي — صورة أو PDF *</label><input name="attachment" type="file" accept="image/*,.pdf" required class="file-input"></div>
      <div class="form-actions full">
        <button type="submit" class="btn primary">حفظ وإرسال الاستمارتين معًا</button>
        <button type="reset" class="btn ghost">تفريغ الحقول</button>
      </div>
    </form>
  </section>`;
}

async function submitRequest(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = 'جارِ الإرسال…';
  try {
    const file = form.attachment.files[0];
    const att = await Store.uploadAttachment(file);
    const fd = new FormData(form);
    const g = k => { const v = fd.get(k); return v ? String(v) : ''; };
    const data = {
      permitNo: g('permitNo'), permitDate: g('permitDate'),
      district: g('district'), street: g('street'),
      repatch:    { layer: g('rp_layer'), execDate: g('rp_execDate'), materials: g('rp_materials') },
      excavation: { length: g('ex_length'), width: g('ex_width'), finishDate: g('ex_finishDate'), restore: g('ex_restore') },
      notes: g('notes')
    };
    if (att.dataUrl) data.attachmentData = att.dataUrl;
    data.history = [{ at: nowISO(), by: session.name, action: 'إرسال الاستمارتين معًا من المقاول', note: '' }];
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
    toast('تم إرسال الطلب بالاستمارتين بنجاح — تابع حالته من تبويب "طلباتي وسجل الحالات"');
    currentTab = 'myreq'; renderTabs(); renderView();
  } catch (err) {
    toast(err.message || 'تعذر إرسال الطلب', false);
    btn.disabled = false; btn.textContent = 'حفظ وإرسال الاستمارتين معًا';
  }
}

/* ----------------------- طلباتي (المقاول) ---------------------------- */
function reqCard(r) {
  const st = STATUS[r.status] || {};
  // خطوط الجولة السابقة لا تظهر إلا بعد خروج الطلب من حالة "جديد" (بعد إعادة الإرسال)
  const showRound = r.status !== 'new';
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
        <h3>تصريح رقم ${esc(r.data.permitNo || '—')}</h3>
        <p>${esc(r.data.district || '')}${r.data.street ? ' — ' + esc(r.data.street) : ''}</p>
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
      <td>${esc(r.data.permitNo || '—')}</td>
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
      <thead><tr><th>المقاول</th><th>نوع الطلب</th><th>التصريح</th><th>الموقع</th><th>الحالة</th><th>الإجراء</th></tr></thead>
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
      <thead><tr><th>المقاول</th><th>نوع الطلب</th><th>التصريح</th><th>الموقع</th><th>الحالة</th><th>التاريخ</th><th></th></tr></thead>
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
    if (form) form.onsubmit = submitRequest;
  }

  if (session.role === 'supervisor' && currentTab === 'all') {
    const fill = () => {
      const st = $('#f-status').value;
      const q = ($('#f-search').value || '').trim();
      const list = requests.filter(r =>
        (!st || r.status === st) &&
        (!q || (r.contractorName || '').includes(q) || (r.data.permitNo || '').includes(q)));
      $('#all-body').innerHTML = list.map(r => `
        <tr>
          <td>${esc(r.contractorName)}</td>
          <td>${TYPES[r.type]}</td>
          <td>${esc(r.data.permitNo || '—')}</td>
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

function detailHtml(r) {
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
    ${lab}${insp}${dec}
    <div class="subcard"><h4>مرفق تصريح الحفر (بلدي)</h4>${att}</div>
    <div class="subcard"><h4>سجل الحالة</h4><div class="timeline">${hist || '<span class="muted">لا توجد تحركات بعد</span>'}</div></div>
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
  const data = { ...r.data };
  data.inspection = {
    condition: fd.get('condition') || '', by: session.name,
    date: fd.get('date') || '', notes: fd.get('notes') || ''
  };
  data.history = [...(r.data.history || []), {
    at: nowISO(), by: session.name, action: 'إضافة تقرير المتابعة الميدانية', note: data.inspection.condition
  }];
  try {
    await Store.updateRequest(r.id, { status: 'inspected', data: JSON.stringify(data) });
    $('#modal').classList.add('hidden');
    toast('تم حفظ تقرير المعاينة الميدانية وإرسال الطلب لاعتماد المشرف');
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
  if (ef) ef.onsubmit = e => submitEditRequest(e, id);
}

function editFormHtml(r) {
  const d = r.data;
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
    const g = k => { const v = fd.get(k); return v ? String(v) : ''; };
    const data = { ...r.data };
    data.permitNo = g('permitNo'); data.permitDate = g('permitDate');
    data.district = g('district'); data.street = g('street');
    data.repatch = { layer: g('rp_layer'), execDate: g('rp_execDate'), materials: g('rp_materials') };
    data.excavation = { length: g('ex_length'), width: g('ex_width'), finishDate: g('ex_finishDate'), restore: g('ex_restore') };
    data.notes = g('notes');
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

/* ----------------------------- الطباعة ------------------------------- */
function buildPrint(r) {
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
