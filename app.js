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
  projectId: '6b2c0bd0002e67caedf0',   // معرف مشروعك في Appwrite
  databaseId: 'wasl_db',
  usersTableId: 'users',               // معرف جدول المستخدمين
  requestsTableId: 'requests',         // معرف جدول الطلبات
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
  excavation: 'الاستلام النهائي لتصريح الحفر'
};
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
  async login(name, password) {
    name = name.trim();
    if (MODE === 'appwrite') {
      const q = [aw.Q.equal('name', name), aw.Q.equal('password', password), aw.Q.limit(1)];
      const res = aw.api === 'rows'
        ? await aw.db.listRows({ databaseId: CONFIG.databaseId, tableId: TBL.users, queries: q })
        : await aw.db.listDocuments(CONFIG.databaseId, TBL.users, q);
      const u = (res.rows || res.documents || [])[0];
      if (!u) throw new Error('الاسم أو كلمة المرور غير صحيحة');
      return { id: u.$id, name: u.name, role: u.role, contractorNo: u.contractorNo || '' };
    }
    const u = readLS(LS.users, []).find(x => x.name === name && x.password === password);
    if (!u) throw new Error('الاسم أو كلمة المرور غير صحيحة');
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
  if (MODE === 'local') {
    $('#demo-hint').classList.remove('hidden');
    $('#demo-hint').innerHTML = '<b>حسابات التجربة (الوضع المحلي):</b><br>' +
      'المشرف / admin123 &nbsp;•&nbsp; المختبر / lab123 &nbsp;•&nbsp; المراقب / insp123 &nbsp;•&nbsp; مقاول 1 / 123456';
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
function viewNewRequest() {
  return `
  <section class="card">
    <h2 class="card-title">إرسال طلب جديد</h2>
    <div class="type-picker">
      <label class="type-card">
        <input type="radio" name="req-type" value="repatch" checked>
        <div><strong>فحص مرحلة إعادة طبقات الطريق</strong>
        <span>طلب فحص أحد مراحل رصف الطبقات قبل متابعة الأعمال، مع إرفاق تصريح الحفر من بلدي</span></div>
      </label>
      <label class="type-card">
        <input type="radio" name="req-type" value="excavation">
        <div><strong>الاستلام النهائي لتصريح الحفر</strong>
        <span>طلب الاعتماد النهائي بعد إتمام الأعمال وإعادة الرصف والتنظيف، مع إرفاق التصريح</span></div>
      </label>
    </div>
    <form id="req-form" class="form-grid"></form>
  </section>`;
}

function formFields(type) {
  const common = `
    <div class="field"><label>رقم تصريح الحفر (بلدي) *</label><input name="permitNo" required placeholder="مثال: BL-2026-000000"></div>
    <div class="field"><label>تاريخ التصريح *</label><input name="permitDate" type="date" required></div>
    <div class="field"><label>الحي / المنطقة *</label><input name="district" required placeholder="اسم الحي"></div>
    <div class="field"><label>اسم الشارع *</label><input name="street" required placeholder="اسم الشارع أو رقمه"></div>`;
  const extra = type === 'repatch' ? `
    <div class="field"><label>المرحلة المطلوب فحصها *</label>
      <select name="layer" required>
        <option value="">اختر المرحلة…</option>
        <option>الطبقة الأساسية</option>
        <option>طبقة الأساس المكسو</option>
        <option>الطبقة الرباطة الأولى</option>
        <option>الطبقة الرباطة الثانية</option>
        <option>الطبقة الأسفلتية النهائية</option>
      </select></div>
    <div class="field"><label>تاريخ تنفيذ الطبقة</label><input name="execDate" type="date"></div>
    <div class="field full"><label>نوع الخلطة / المواد المستخدمة</label><input name="materials" placeholder="مثال: خلطة أسفلتية بدرجة …"></div>` : `
    <div class="field"><label>طول الحفر (م) *</label><input name="length" type="number" min="0" step="0.1" required></div>
    <div class="field"><label>عرض الحفر (م) *</label><input name="width" type="number" min="0" step="0.1" required></div>
    <div class="field"><label>تاريخ الانتهاء من الأعمال *</label><input name="finishDate" type="date" required></div>
    <div class="field"><label>حالة إعادة الرصف والتنظيف *</label>
      <select name="restore" required>
        <option value="">اختر…</option>
        <option>تمت بالكامل</option>
        <option>تمت جزئياً</option>
      </select></div>`;
  return common + extra + `
    <div class="field full"><label>ملاحظات المقاول</label><textarea name="notes" rows="3" placeholder="أي ملاحظات تخص الطلب"></textarea></div>
    <div class="field full"><label>مرفق تصريح الحفر من بلدي — صورة أو PDF *</label><input name="attachment" type="file" accept="image/*,.pdf" required class="file-input"></div>
    <div class="form-actions full">
      <button type="submit" class="btn primary">إرسال الطلب</button>
      <button type="reset" class="btn ghost">تفريغ الحقول</button>
    </div>`;
}

async function submitRequest(e) {
  e.preventDefault();
  const form = e.target;
  const checked = $('input[name="req-type"]:checked');
  const type = checked ? checked.value : 'repatch';
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = 'جارِ الإرسال…';
  try {
    const file = form.attachment.files[0];
    const att = await Store.uploadAttachment(file);
    const fd = new FormData(form);
    const data = {};
    ['permitNo','permitDate','district','street','layer','execDate','materials','length','width','finishDate','restore','notes']
      .forEach(k => { const val = fd.get(k); if (val) data[k] = val; });
    if (att.dataUrl) data.attachmentData = att.dataUrl;
    data.history = [{ at: nowISO(), by: session.name, action: 'إرسال الطلب من المقاول', note: '' }];
    await Store.createRequest({
      contractorName: session.name,
      contractorNo: session.contractorNo || '',
      type: type,
      status: 'new',
      data: JSON.stringify(data),
      attachmentId: att.id && att.id !== 'local' ? att.id : '',
      attachmentName: att.name || ''
    });
    form.reset();
    toast('تم إرسال الطلب بنجاح — تابع حالته من تبويب "طلباتي وسجل الحالات"');
    currentTab = 'myreq'; renderTabs(); renderView();
  } catch (err) {
    toast(err.message || 'تعذر إرسال الطلب', false);
    btn.disabled = false; btn.textContent = 'إرسال الطلب';
  }
}

/* ----------------------- طلباتي (المقاول) ---------------------------- */
function reqCard(r) {
  const st = STATUS[r.status] || {};
  const labLine = r.data.lab
    ? `<span>نتيجة المختبر: <b class="${r.data.lab.result === 'pass' ? 'txt-ok' : 'txt-no'}">${r.data.lab.result === 'pass' ? 'ناجح' : 'غير مطابق'}</b></span>`
    : '';
  const decLine = r.data.decision
    ? `<span>قرار المشرف: <b class="${r.data.decision.decision === 'approve' ? 'txt-ok' : 'txt-no'}">${r.data.decision.decision === 'approve' ? 'معتمد' : 'مرفوض'}</b></span>`
    : '';
  return `
  <div class="req-card">
    <div class="req-head">
      <div>
        <span class="req-type">${TYPES[r.type]}</span>
        <h3>تصريح رقم ${esc(r.data.permitNo || '—')}</h3>
        <p>${esc(r.data.district || '')}${r.data.street ? ' — ' + esc(r.data.street) : ''}</p>
      </div>
      <span class="badge ${st.cls}">${st.label}</span>
    </div>
    <div class="req-meta"><span>أُرسل: ${fmtDate(r.createdAt)}</span>${labLine}${decLine}</div>
    <div class="req-actions">
      <button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض التفاصيل والطباعة</button>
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
