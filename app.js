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

/* =====================================================================
   قوائم الأسماء المعتمدة والتواقيع — تعبأ هنا عند إرسال القوائم لاحقاً
   ---------------------------------------------------------------------
   inspectors      : أسماء المراقبين — كل اسم مرتبط بتوقيعه (صورة التوقيع)
                     signature = اسم ملف صورة التوقيع المرفوع بجوار الملفات
                     في GitHub (مثال: sig-ahmad.png) أو رابط كامل للصورة.
                     المراقب عند دخوله يظهر اسمه وتوقيعه تلقائياً ولا يستطيع
                     اختيار اسم مراقب آخر أو استخدام توقيعه.
   projectManagers : أسماء مديري المشاريع (قائمة منسدلة بالاستمارتين — ويمكن
                     ربط كل اسم بتوقيعه: { name: 'م. خالد', signature: 'sig-mgr.png' })
   receivers       : أسماء المستلمين (قائمة منسدلة بالاستمارتين — ويمكن
                     ربط كل اسم بتوقيعه بنفس طريقة المراقبين)
   contractors     : أسماء المقاولين الجدد — تُستخدم لإنشاء حساباتهم وصفحاتهم
                     المستقلة في جدول users داخل قاعدة بيانات وصل (كل مقاول
                     يرى طلباته فقط ولا يرى طلبات المقاولين الآخرين)
   ملاحظة: إضافة الأسماء والتواقيع على الاستمارتين تتم من صفحة المشرف فقط،
   وصفحة المقاول تظهر القوائم مجرد شكل (قوائم مقفلة لا تُعدل).
   ===================================================================== */
const NAMES = {
  inspectors: [
    // مثال: { name: 'أحمد سعيد المهندس', signature: 'sig-ahmad.png' },
  ],
  projectManagers: [
    // مثال: 'م. خالد الحربي',
  ],
  receivers: [
    // مثال: { name: 'أحمد سعيد', signature: 'sig-receiver.png' },
  ],
  contractors: [
    // مثال: { name: 'مؤسسة البناء الحديث', contractorNo: '1' },
  ]
};
const personName = x => (typeof x === 'string' ? x : (x && x.name) || '');
const personSig  = x => (x && typeof x === 'object' && x.signature) ? String(x.signature) : '';
const linkedSig  = (list, name) => {
  const hit = (list || []).find(x => personName(x) === name);
  return hit ? personSig(hit) : '';
};
const inspectorSigUrl = name => linkedSig(NAMES.inspectors, name);
const receiverSigUrl  = name => linkedSig(NAMES.receivers, name);
const managerSigUrl   = name => linkedSig(NAMES.projectManagers, name);
function nameOptions(list, placeholder, selected) {
  const names = (list || []).map(personName).filter(Boolean);
  return `<option value=""${selected ? '' : ' selected'}>${esc(placeholder || '—')}</option>`
    + names.map(n => `<option value="${esc(n)}"${n === selected ? ' selected' : ''}>${esc(n)}</option>`).join('');
}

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
  new:       { label: 'جديد', cls: 'st-new' },
  lab_done:  { label: 'قيد المراجعة — بانتظار المعاينة', cls: 'st-lab' },
  inspected: { label: 'قيد المراجعة — بانتظار الاعتماد', cls: 'st-insp' },
  approved:  { label: 'موافق عليه', cls: 'st-ok' },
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
const ROLES = { contractor: 'مقاول', lab: 'المختبر', inspector: 'مراقب ميداني', supervisor: 'المشرف', manager: 'مدير المشروع' };
/* من يحوز صلاحية كل مجموعة من حقول الاستلام والتوقيع (تُطبق في الواجهة وفي طبقة الحفظ):
   المشرف: كل الحقول + القرار | المراقب: اسم/توقيع المراقب والمستلم والتواريخ | مدير المشروع: اسم/توقيعه فقط */
const CAN = {
  inspectorFields: r => r === 'supervisor' || r === 'inspector',
  receiverFields:  r => r === 'supervisor' || r === 'inspector',
  managerFields:   r => r === 'supervisor' || r === 'manager',
  signDates:       r => r === 'supervisor' || r === 'inspector' || r === 'manager',
  rowTrio:         r => r === 'supervisor' || r === 'inspector',
  decision:        r => r === 'supervisor'
};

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
      { $id: 'u-insp',       name: 'المراقب', password: 'insp123',  role: 'inspector',  contractorNo: '' },
      { $id: 'u-mgr',        name: 'مدير المشروع', password: 'mgr123', role: 'manager', contractorNo: '' }
    ];
    for (let i = 1; i <= 17; i++) {
      users.push({ $id: 'u-c' + i, name: 'مقاول ' + i, password: '123456', role: 'contractor', contractorNo: String(i) });
    }
    writeLS(LS.users, users);
  }
  if (!readLS(LS.requests, null)) writeLS(LS.requests, []);
}

/* =====================================================================
   حماية حقول الاستلام والتوقيع — من مستوى الكتابة (وليس الواجهة فقط)
   ---------------------------------------------------------------------
   الحقول المخولية: formA/formB.signs (اسم المستلم وتوقيعه واسم مدير المشروع
   وتوقيعه وتاريخ التوقيع وتوقيعات المراقبين) + formA/formB.engineer (ختم
   المهندس) + حقول (اسم المستلم/التوقيع/التاريخ) في صفوف جداول الاستمارتين.
   القاعدة: أي حفظ أو تعديل يصدر من حساب المقاول يُحذف منها قبل وصوله إلى
   قاعدة البيانات، وعند أي تحديث يُعاد بناؤها من الصف المحفوظ في قاعدة
   البيانات نفسها — فلا يستطيع المقاول تعبئتها أو تعديلها أو إفراغها بأي وسيلة
   عبر التطبيق، حتى لو تغيّر الكود أو فُحصت الحقول يدوياً في المتصفح.
   ===================================================================== */
const SIGN_ROW_KEYS = ['samples', 'compaction', 'receipts'];
const _stripRowSigns = row => {
  if (!row) return row;
  delete row.receiver; delete row.sign; delete row.date;
  return row;
};
function stripSignData(dataObj) {
  ['formA', 'formB'].forEach(fk => {
    const f = dataObj && dataObj[fk];
    if (!f) return;
    delete f.signs; delete f.engineer;
    SIGN_ROW_KEYS.forEach(rk => (f[rk] || []).forEach(_stripRowSigns));
    if (f.cutTiles) { delete f.cutTiles.receiver; delete f.cutTiles.sign; delete f.cutTiles.date; }
  });
  return dataObj;
}
function extractSignData(dataObj) {
  if (!dataObj) return { formA: null, formB: null };
  const pickRow = r => r ? { receiver: r.receiver || '', sign: r.sign || '', date: r.date || '' } : r;
  const pickForm = f => !f ? null : {
    signs: f.signs ? JSON.parse(JSON.stringify(f.signs)) : null,
    engineer: f.engineer ? JSON.parse(JSON.stringify(f.engineer)) : null,
    samples: (f.samples || []).map(pickRow),
    compaction: (f.compaction || []).map(pickRow),
    receipts: (f.receipts || []).map(pickRow),
    cutTiles: f.cutTiles ? { receiver: f.cutTiles.receiver || '', sign: f.cutTiles.sign || '', date: f.cutTiles.date || '' } : null
  };
  return { formA: pickForm(dataObj.formA), formB: pickForm(dataObj.formB) };
}
function mergeSignData(newData, signData) {
  if (!signData) return newData;
  ['formA', 'formB'].forEach(fk => {
    const s = signData[fk], f = newData[fk];
    if (!s || !f) return;
    if (s.signs) f.signs = s.signs;
    if (s.engineer) f.engineer = s.engineer;
    SIGN_ROW_KEYS.forEach(rk => (s[rk] || []).forEach((row, i) => {
      if (f[rk] && f[rk][i] && (row.receiver || row.sign || row.date)) {
        f[rk][i].receiver = row.receiver; f[rk][i].sign = row.sign; f[rk][i].date = row.date;
      }
    }));
    if (s.cutTiles && f.cutTiles && (s.cutTiles.receiver || s.cutTiles.sign || s.cutTiles.date)) {
      f.cutTiles.receiver = s.cutTiles.receiver; f.cutTiles.sign = s.cutTiles.sign; f.cutTiles.date = s.cutTiles.date;
    }
  });
  return newData;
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
    /* بوابة الحماية: حفظ المقاول لا يحمل حقول الاستلام والتوقيع إطلاقاً */
    if (session && session.role === 'contractor' && doc && doc.data) {
      try { doc = { ...doc, data: JSON.stringify(stripSignData(JSON.parse(doc.data))) }; } catch (e) {}
    }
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
    /* بوابة الحماية من مستوى البيانات: أي تعديل يصدر من حساب المقاول:
       1) تُحذف منه كل حقول الاستلام والتوقيع وحقول الجهات الرسمية (نتيجة المختبر/المعاينة/القرار)
       2) تُعاد حقول الاستلام والتوقيع بنائها من الصف المحفوظ في قاعدة البيانات نفسها
       3) تُثبّت حالة الطلب على (جديد) وهوية المقاول كما هي في قاعدة البيانات
       — فلا يستطيع تعديلها أو إفراغها أو تزويرها بأي وسيلة عبر التطبيق */
    if (session && session.role === 'contractor' && patch && patch.data) {
      let oldData = null, oldRow = null;
      try {
        const all = await this.listRequests();
        const hit = all.find(x => x.id === id);
        if (hit) { oldData = hit.data; oldRow = hit; }
      } catch (e) { /* نحاول من نسخة الجلسة */ }
      if (!oldData && typeof requests !== 'undefined') {
        const mem = requests.find(x => x.id === id);
        if (mem) { oldData = mem.data; oldRow = mem; }
      }
      if (!oldData) throw new Error('تعذر التحقق من التوقيعات المحفوظة في قاعدة البيانات — تأكد من الاتصال ثم أعد المحاولة');
      let safeData;
      try {
        safeData = stripSignData(JSON.parse(patch.data));
        mergeSignData(safeData, extractSignData(oldData));
        delete safeData.decision; delete safeData.lab; delete safeData.inspection;
      } catch (e) { throw new Error('تعذر تجهيز التعديل — أعد المحاولة'); }
      patch = {
        ...patch,
        data: JSON.stringify(safeData),
        status: 'new',
        contractorName: oldRow.contractorName,
        contractorNo: oldRow.contractorNo,
        type: oldRow.type
      };
    }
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
  inspector:  [ { id: 'inspect', label: 'المعاينة الميدانية' }, { id: 'all', label: 'صفحة المشرفين والمراقبين ومدير المشروع' } ],
  manager:    [ { id: 'all', label: 'صفحة المشرفين والمراقبين ومدير المشروع' } ],
  supervisor: [ { id: 'all', label: 'صفحة المشرفين والمراقبين ومدير المشروع' }, { id: 'archive', label: 'أرشيف الاستمارات والطلبات' } ]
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
    // المراقب: المعاينة الميدانية + صفحة المشرفين والمراقبين لإدخال اسمه وتوقيعه على الاستمارتين
    v.innerHTML = (currentTab === 'all')
      ? viewAll()
      : viewQueue('إضافة تقرير المعاينة', 'lab_done', 'تابع الطلبات ميدانياً بعد اكتمال الفحص المختبري');
  } else if (session.role === 'manager') {
    // مدير المشروع: نفس صفحة المشرفين — بصلاحية اسم مدير المشروع وتوقيعه فقط
    v.innerHTML = viewAll();
  } else if (session.role === 'supervisor') {
    v.innerHTML = (currentTab === 'archive') ? viewArchive() : viewAll();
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

/* الترويسة الأصلية لكل استمارة: عبارة المملكة/الوزارة/الأمانة يميناً + شعار الأمانة في الوسط
   + شعار مكتب عبدالكريم المنصور يساراً — بنفس الترويسة الأصلية دون مربع إضافي */
const offHead = () => `
  <div class="off-head">
    <div class="off-kingdom"><span>${OFF.kingdom}</span><span>${OFF.ministry}</span><span>${OFF.amana}</span></div>
    <img class="off-amana" src="${LOGO_AMANA_DATA}" alt="شعار أمانة الأحساء">
    <img class="off-office" src="${LOGO_OFFICE_DATA}" alt="شعار مكتب عبدالكريم المنصور للاستشارات الهندسية">
  </div>`;

/* الشعاران مدمجان داخل هذا الملف (base64) ويوضعان داخل الترويسة الأصلية لكل استمارة
   (شعار الأمانة في الوسط وشعار المكتب يساراً) — لا مربع إضافي للشعارات */
const LOGO_AMANA_DATA = "data:image/jpeg;base64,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";
const LOGO_OFFICE_DATA = "data:image/jpeg;base64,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";


/* قوائم الأسماء المنسدلة بالاستمارتين (المراقب / مدير المشروع / المستلم) —
   تُضاف الأسماء والتواقيع من صفحة المشرف فقط، وصفحة المقاول مجرد شكل مقفل */
function offSignsShape(s) {
  s = s || {};
  return `
  <div class="off-signs">
    <div class="off-signs-title">التوقيعات والاعتماد — تُضاف الأسماء والتواقيع من صفحة المشرف فقط</div>
    <div class="off-sign-grid">
      <div><span class="off-label">اسم المراقب:</span><select class="off-input off-sm" disabled>${nameOptions(NAMES.inspectors, 'يُضاف من صفحة المشرف', s.inspectorName)}</select></div>
      <div><span class="off-label">توقيع المراقب:</span>${s.inspectorSigUrl ? `<img class="sig-img-inline" src="${esc(s.inspectorSigUrl)}" alt="توقيع المراقب">` : '<span class="eng-pending">—</span>'}</div>
      <div><span class="off-label">اسم مدير المشروع:</span><select class="off-input off-sm" disabled>${nameOptions(NAMES.projectManagers, 'يُضاف من صفحة المشرف', s.managerName)}</select></div>
      <div><span class="off-label">توقيع مدير المشروع:</span>${s.managerSigUrl ? `<img class="sig-img-inline" src="${esc(s.managerSigUrl)}" alt="توقيع مدير المشروع">` : '<span class="eng-pending">—</span>'}</div>
      <div><span class="off-label">اسم المستلم:</span><select class="off-input off-sm" disabled>${nameOptions(NAMES.receivers, 'يُضاف من صفحة المشرف', s.receiverName)}</select></div>
      <div><span class="off-label">توقيع المستلم:</span>${s.receiverSigUrl ? `<img class="sig-img-inline" src="${esc(s.receiverSigUrl)}" alt="توقيع المستلم">` : '<span class="eng-pending">—</span>'}</div>
      <div><span class="off-label">تاريخ التوقيع:</span><b>${s.receiverDate ? esc(s.receiverDate) : '—'}</b></div>
    </div>
  </div>`;
}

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

/* صندوق المستلم: يظهر كشكل ثابت في صفحة المقاول، وتُفتح خانة التوقيع
   والاسم والتاريخ من صفحة المشرف فقط (توقيع المستلم مرتبط بالاسم من القائمة) */
const offReceiverBox = rcv => {
  const has = !!(rcv && rcv.name);
  return `
  <div class="off-box">
    <div class="off-line"><span class="off-label">اسم المستلم:</span><b>${has ? esc(rcv.name) : '—'}</b></div>
    <div class="off-line"><span class="off-label">التوقيع:</span>${has && rcv.sigUrl ? `<img class="sig-img-inline" src="${esc(rcv.sigUrl)}" alt="توقيع المستلم">` : '<span class="eng-pending">—</span>'}</div>
    <div class="off-line"><span class="off-label">التاريخ:</span>${has && rcv.date ? `<b>${esc(rcv.date)}</b>` : '<span class="eng-pending">—</span>'}</div>
  </div>`;
};

/* خانات الاستلام والتوقيع (اسم المستلم/التوقيع/التاريخ) — مقفلة على المقاول في كل الشاشات:
   تظهر له للعرض فقط بقيمها المحفوظة، وتُعبأ وتُوقّع من صفحة المشرف فقط
   (للمشرف والمراقبين المعتمدين) مع تسجيل اسم الدخول وتاريخ ووقت الإجراء */
function offTrio(prefix, v) {
  v = v || {};
  return `<td class="off-trio">
    <span class="off-label">اسم المستلم:</span><input name="${prefix}_recv" class="off-input off-xs" value="${esc(v.receiver || '')}" disabled title="تُعبأ من صفحة المشرف فقط">
    <span class="off-label">التوقيع:</span><input name="${prefix}_sign" class="off-input off-xs" value="${esc(v.sign || '')}" disabled title="تُعبأ من صفحة المشرف فقط">
    <span class="off-label">التاريخ:</span><input name="${prefix}_date" type="date" class="off-input off-xs" value="${esc(v.date || '')}" disabled title="تُعبأ من صفحة المشرف فقط">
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
      <div class="off-row">${offReceiverBox(a.signs)}
        <div class="off-line"><span class="off-label">وقت تسليمها للاستشاري من المقاول:</span>(س)<input name="fa_deliverS" type="number" min="0" max="23" class="off-input off-xs" required value="${v('deliverS')}">(د)<input name="fa_deliverM" type="number" min="0" max="59" class="off-input off-xs" required value="${v('deliverM')}">${OFF.periods.map(o => `<label class="off-chk"><input type="checkbox" name="fa_period" value="${o}" ${per.includes(o) ? 'checked' : ''}> ${o}</label>`).join('')}</div></div>
      <div class="off-row">${offReceiverBox(a.signs)}
        <div class="off-line off-notes"><span class="off-label">ملاحظات:</span><textarea name="fa_notes" rows="3">${esc(a.notes || '')}</textarea></div></div>
    </div>
    ${offSignsShape(a.signs)}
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
      <div class="off-row">${offReceiverBox(b.signs)}
        <div>
          <div class="off-line off-notes"><span class="off-label">ملاحظات:</span><textarea name="fb_notes" rows="4">${esc(b.notes || '')}</textarea></div>
          <div class="off-line"><span class="off-label">أشعار رقم:</span><input name="fb_notificationNo" class="off-input" value="${v('notificationNo')}"></div>
        </div></div>
    </div>
    <div class="off-frame">
      <div class="off-row">${offReceiverBox(b.signs)}
        <div class="off-line"><span class="off-label">تاريخ تسليم الشهادة للأمانة:</span><input name="fb_certDate" type="date" class="off-input off-sm" value="${v('certDate')}"></div></div>
    </div>
    ${offSignsShape(b.signs)}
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
      $$('input:not(.row-toggle)', tr).forEach(i => { if (!i.closest('.off-trio')) i.disabled = !on; });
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
  lockFormsAsSent();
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
      <span class="chip">موافق عليها: <b>${cnt.approved}</b></span>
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
/* رقم التصريح (بلدي): من الاستمارتين الرسميتين licenseNo أو من الطلبات القديمة permitNo */
const permitOf = r => {
  const d = r.data || {};
  return (d.formA && d.formA.licenseNo) || (d.formB && d.formB.licenseNo) || d.permitNo || '';
};

function viewAll() {
  return `
  <section class="card">
    <h2 class="card-title">صفحة المشرفين والمراقبين ومدير المشروع — جميع الطلبات</h2>
    <p class="muted" style="margin-bottom:12px">تظهر الاستمارتان كما أدخلهما المقاول تمامًا — افتح الطلب لإدخال الأسماء والتواقيع والتاريخ داخل مربعاتهما الأصلية ثم اتخذ القرار.</p>
    <div class="filter-bar">
      <select id="f-status">
        <option value="">كل الحالات</option>
        ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
      </select>
      <input id="f-search" type="text" placeholder="بحث برقم تصريح الحفر أو باسم المقاول أو رقم الطلب…">
    </div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>المقاول</th><th>نوع الطلب</th><th>رقم الطلب</th><th>رقم التصريح</th><th>الموقع</th><th>الحالة</th><th>التاريخ</th><th></th></tr></thead>
      <tbody id="all-body"></tbody>
    </table></div>
  </section>`;
}

/* ------------------- أرشيف الاستمارات والطلبات (المشرف) ------------------- */
function viewArchive() {
  return `
  <section class="card">
    <h2 class="card-title">أرشيف الاستمارات والطلبات</h2>
    <p class="muted" style="margin-bottom:12px">أرشيف جميع الطلبات المرسلة: الاستمارتان الأصليتان بجميع بياناتهما وتوقيعاتهما ومرفق تصريح الحفر — للبحث والرجوع إليها لاحقًا. البحث برقم تصريح الحفر يفتح الطلب واستمارتيه ومرفقه.</p>
    <div class="filter-bar">
      <select id="f-status">
        <option value="">كل الحالات</option>
        <option value="new">جديد</option>
        <option value="lab_done">قيد المراجعة — بانتظار المعاينة</option>
        <option value="inspected">قيد المراجعة — بانتظار الاعتماد</option>
        <option value="approved">موافق عليه</option>
        <option value="rejected">مرفوض</option>
      </select>
      <input id="f-search" type="text" placeholder="ابحث برقم تصريح الحفر… (أو اسم المقاول أو رقم الطلب)">
    </div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>رقم الطلب</th><th>رقم تصريح الحفر</th><th>اسم المقاول</th><th>تاريخ تقديم الطلب</th><th>حالة الطلب</th><th>المرفق</th><th></th></tr></thead>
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

  if ((session.role === 'supervisor' || session.role === 'inspector' || session.role === 'manager') && (currentTab === 'all' || currentTab === 'archive')) {
    const archiveMode = currentTab === 'archive';
    const fill = () => {
      const st = $('#f-status').value;
      const q = ($('#f-search').value || '').trim();
      // البحث برقم تصريح الحفر (أو باسم المقاول أو رقم الطلب)
      const list = requests.filter(r =>
        (!st || r.status === st) &&
        (!q || (r.contractorName || '').includes(q) || (r.data.permitNo || '').includes(q)
          || (r.data.requestNo || '').includes(q) || permitOf(r).includes(q)));
      $('#all-body').innerHTML = list.map(r => archiveMode ? `
        <tr>
          <td>${esc(r.data.requestNo || '—')}</td>
          <td>${esc(permitOf(r)) || '—'}</td>
          <td>${esc(r.contractorName)}</td>
          <td>${fmtDate(r.createdAt)}</td>
          <td><span class="badge ${STATUS[r.status].cls}">${STATUS[r.status].label}</span></td>
          <td>${attachmentUrl(r) ? `<a href="${attachmentUrl(r)}" target="_blank" rel="noopener">فتح المرفق</a>` : (r.attachmentName ? esc(r.attachmentName) : '—')}</td>
          <td><button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض الاستمارتين والتوقيعات</button></td>
        </tr>` : `
        <tr>
          <td>${esc(r.contractorName)}</td>
          <td>${TYPES[r.type]}</td>
          <td>${esc(r.data.requestNo || '—')}</td>
          <td>${esc(permitOf(r)) || '—'}</td>
          <td>${esc(r.data.district || '')}${r.data.street ? ' — ' + esc(r.data.street) : ''}</td>
          <td><span class="badge ${STATUS[r.status].cls}">${STATUS[r.status].label}</span></td>
          <td>${fmtDate(r.createdAt)}</td>
          <td><button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض</button></td>
        </tr>`).join('') || (archiveMode
          ? '<tr><td colspan="7" class="muted">لا توجد نتائج مطابقة في الأرشيف</td></tr>'
          : '<tr><td colspan="8" class="muted">لا توجد نتائج مطابقة</td></tr>');
      $$('#all-body [data-open]').forEach(b => b.onclick = () => openRequest(b.dataset.open));
    };
    $('#f-status').onchange = fill;
    $('#f-search').oninput = fill;
    fill();
  }
}

/* --------------------- نافذة التفاصيل والإجراءات --------------------- */
/* أحدث نسخة من الطلب داخل الجلسة — حتى لا يفقد الحفظ المتسلسل في نفس النافذة
   تحديثاً سابقاً (مثال: تعبئة خانات الاستلام ثم تسجيل قرار المشرف) */
const freshReq = r => requests.find(x => x.id === r.id) || r;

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
  /* نتيجة الاعتماد تظهر على الاستمارتين نفسهما (قرار على الطلب — دون إنشاء استمارة جديدة) */
  const dec = d.decision;
  const stampHtml = (!previewMode && dec) ? `
    <div class="decision-stamp ${dec.decision === 'approve' ? 'st-ok' : 'st-no'}">نتيجة الاعتماد على الاستمارتين: <b>${dec.decision === 'approve' ? 'موافق عليه' : 'مرفوض'}</b> — بواسطة ${esc(dec.by || '')} (${esc(ROLES[dec.byRole] || 'المشرف')}) — ${fmtDate(dec.at)}${dec.comment ? ' — ' + esc(dec.comment) : ''}</div>` : '';
  /* الاستمارتان تنتقلان كما هما بالضبط — نفس الشكل ونفس الحقول والقيم المعبأة من المقاول دون أي تغيير */
  const formsAsSent = `
    ${stampHtml}
    <div class="forms-as-sent" id="forms-as-sent">
      ${officialFormA(a)}
      ${officialFormB(b)}
    </div>`;
  const isSupervisorSide = session.role === 'supervisor' || session.role === 'inspector' || session.role === 'manager';
  return `
    <div class="status-line">
      <span class="badge ${st.cls}">${st.label}</span>
      <span class="muted">رقم الطلب: <b>${esc(d.requestNo || '—')}</b> — رقم التصريح: <b>${esc(permitOf(r)) || '—'}</b> — أُرسل في ${fmtDate(r.createdAt)}</span>
    </div>
    ${formsAsSent}
    ${(!previewMode && CAN.rowTrio(session.role)) ? trioEditBoxHtml() : ''}
    ${labBlock(d, showRound)}${inspBlock(d, showRound)}${decBlock(d, showRound)}
    ${histBlock(d)}
    ${attBlockRaw(r)}
    ${previewMode ? '' : actionFormHtml(r)}
    ${(!previewMode && isSupervisorSide) ? signPanelHtml(r) : ''}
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

/* قفل الاستمارتين المعروضتين في نافذة التفاصيل للاطلاع فقط — نفس الشكل دون أي تعديل */
function lockFormsAsSent() {
  $$('#forms-as-sent input, #forms-as-sent select, #forms-as-sent textarea').forEach(el => { el.disabled = true; });
}

function openRequest(id) {
  const r = requests.find(x => x.id === id);
  if (!r) return;
  $('#modal-title').textContent = 'تفاصيل الطلب — ' + typeLabel(r);
  $('#modal-body').innerHTML = detailHtml(r);
  $('#modal').classList.remove('hidden');
  lockFormsAsSent();
  $('#print-btn').onclick = () => buildPrint(r);
  if (session.role === 'inspector') initSigSlot();
  // لوحة التوقيعات داخل المربعات الأصلية — صفحة المشرفين والمراقبين ومدير المشروع فقط
  if ((session.role === 'supervisor' || session.role === 'inspector' || session.role === 'manager') && r.data.formA && r.data.formB) {
    initSignPanel(r);
    const sf = $('#sign-form');
    if (sf) sf.onsubmit = e => { e.preventDefault(); saveSignatures(r, new FormData(sf)); };
    // خانات الاستلام والتوقيع داخل الجدول: تُفتح للمشرف والمراقبين فقط (ليست من صلاحية مدير المشروع)
    if (CAN.rowTrio(session.role)) {
      const ub = $('#trio-unlock-btn');
      if (ub) ub.onclick = () => {
        $$('#forms-as-sent .off-trio input').forEach(i => { i.disabled = false; });
        const sb = $('#trio-save-btn'); if (sb) sb.classList.remove('hidden');
        ub.classList.add('hidden');
        toast('فُتحت خانات الاستلام والتوقيع للتحرير — لا تنسَ الضغط على (حفظ خانات الاستلام والتوقيع)');
      };
      const tsb = $('#trio-save-btn');
      if (tsb) tsb.onclick = () => saveRowSigns(r);
    }
  }
  const af = $('#act-form');
  if (af) af.onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(af);
    if (session.role === 'lab') saveLab(r, fd);
    else if (session.role === 'inspector') saveInspection(r, fd);
    else if (session.role === 'supervisor') saveDecision(r, fd);
  };
}

/* ---------- لوحة التوقيعات المعتمدة على الاستمارتين (صفحة المشرفين والمراقبين ومدير المشروع) ---------- */
let signSig = null; // التوقيع المعتمد المختار في اللوحة { id, url }

function signPanelHtml(r) {
  const a = (r.data.formA || {}).signs || {}, b = (r.data.formB || {}).signs || {};
  const role = session.role;
  const isInsp = role === 'inspector', isMgr = role === 'manager';
  // اسم المراقب: للمراقب مقفل باسم حسابه ولا يستطيع اختيار اسم مراقب آخر أو استخدام توقيعه
  const inspField = isInsp
    ? `<select name="sg_inspector" disabled><option selected>${esc(session.name)}</option></select>
       <p class="muted" style="margin-top:4px">اسمك من حساب دخولك — لا يمكنك اختيار اسم مراقب آخر أو استخدام توقيعه، ويُسجل مع التوقيع اسمك وتاريخ ووقت التوقيع.</p>`
    : (CAN.inspectorFields(role)
        ? ((NAMES.inspectors || []).length
            ? `<select name="sg_inspector" id="sg-insp">${nameOptions(NAMES.inspectors, 'اختر اسم المراقب…', a.inspectorName)}</select>`
            : `<input name="sg_inspector" id="sg-insp" value="${esc(a.inspectorName || '')}" placeholder="اكتب اسم المراقب (تُضاف القائمة لاحقاً)">`)
        : `<select name="sg_inspector" disabled><option selected>${esc(a.inspectorName || '—')}</option></select><p class="muted" style="margin-top:4px">صلاحية هذا الحقل للمراقب المعتمد فقط.</p>`);
  // اسم مدير المشروع: لمدير المشروع مقفل باسم حسابه — ولا يستطيع باقي الأدوار تعديله
  const mgrField = isMgr
    ? `<select name="sg_manager" disabled><option selected>${esc(session.name)}</option></select>
       <p class="muted" style="margin-top:4px">اسمك من حساب دخولك — صلاحيتك هنا اسم مدير المشروع وتوقيعه فقط، ولا يمكنك التعديل على باقي الحقول.</p>`
    : (CAN.managerFields(role)
        ? ((NAMES.projectManagers || []).length
            ? `<select name="sg_manager" id="sg-mgr">${nameOptions(NAMES.projectManagers, 'اختر…', a.managerName)}</select>`
            : `<input name="sg_manager" id="sg-mgr" value="${esc(a.managerName || '')}" placeholder="اكتب الاسم (تُضاف القائمة لاحقاً)">`)
        : `<select name="sg_manager" disabled><option selected>${esc(a.managerName || '—')}</option></select><p class="muted" style="margin-top:4px">صلاحية هذا الحقل لمدير المشروع فقط.</p>`);
  const rcvField = CAN.receiverFields(role)
    ? ((NAMES.receivers || []).length
        ? `<select name="sg_receiver" id="sg-rcv">${nameOptions(NAMES.receivers, 'اختر…', a.receiverName)}</select>`
        : `<input name="sg_receiver" id="sg-rcv" value="${esc(a.receiverName || '')}" placeholder="اكتب الاسم (تُضاف القائمة لاحقاً)">`)
    : `<select name="sg_receiver" disabled><option selected>${esc(a.receiverName || '—')}</option></select><p class="muted" style="margin-top:4px">صلاحية هذا الحقل للمستلم/المراقب المعتمد فقط.</p>`;
  const dateDis = CAN.signDates(role) ? '' : 'disabled';
  const roleNote = isInsp
    ? 'صلاحيتك: اسمك وتوقيعك كمراقب + اسم المستلم وتوقيعه وتواريخ التوقيع — ولا يمكنك تعديل اسم مدير المشروع أو بيانات المقاول.'
    : (isMgr
        ? 'صلاحيتك: اسم مدير المشروع وتوقيعه فقط — ولا يمكنك تعديل حقول المراقب أو المستلم أو بيانات المقاول.'
        : 'صلاحيتك: كل حقول الأسماء والتواقيع والتواريخ + قرار القبول أو الرفض — ولا يمكنك التعديل على بيانات المقاول.');
  return `
  <form id="sign-form" class="subcard">
    <h4>التوقيعات المعتمدة داخل مربعاتها الأصلية بالاستمارتين — لأصحاب الصلاحية فقط</h4>
    <p class="muted" style="margin-bottom:10px">${roleNote}</p>
    <div class="form-grid">
      <div class="field"><label>اسم المراقب *</label>${inspField}</div>
      <div class="field"><label>توقيع المراقب (يظهر تلقائياً مرتبطاً بالاسم المعتمد)</label>
        <div id="sg-insp-sig" class="sg-sig-box"><span class="muted">جارِ تحميل التوقيع…</span></div></div>
      <div class="field"><label>اسم مدير المشروع</label>${mgrField}</div>
      <div class="field"><label>توقيع مدير المشروع (يظهر تلقائياً إن كان مرتبطاً باسمه في قائمة الأسماء المعتمدة)</label>
        <div id="sg-mgr-sig" class="sg-sig-box"><span class="muted">—</span></div></div>
      <div class="field"><label>اسم المستلم</label>${rcvField}</div>
      <div class="field"><label>توقيع المستلم (يظهر تلقائياً إن كان مرتبطاً باسمه)</label>
        <div id="sg-rcv-sig" class="sg-sig-box"><span class="muted">—</span></div></div>
      <div class="field"><label>تاريخ التوقيع — الاستمارة الأولى</label><input name="sg_date_a" type="date" ${dateDis} value="${esc(a.receiverDate || today())}"></div>
      <div class="field"><label>تاريخ التوقيع — الاستمارة الثانية</label><input name="sg_date_b" type="date" ${dateDis} value="${esc(b.receiverDate || today())}"></div>
    </div>
    <div class="form-actions"><button class="btn primary" type="submit">إدخال الاسم والتوقيع داخل مربعاتهما في الاستمارتين</button></div>
    <p class="muted">عند الحفظ يُختم الاسم والتوقيع داخل المربعات الأصلية نفسها في الاستمارتين بنفس رقم الطلب، ويُسجل اسم الدخول وتاريخ ووقت الإجراء في سجل الطلب.</p>
  </form>`;
}

async function initSignPanel(r) {
  const role = session.role;
  const isInsp = role === 'inspector', isMgr = role === 'manager';
  const box = isMgr ? $('#sg-mgr-sig') : $('#sg-insp-sig');
  if (!box) return;
  signSig = null;
  const sigImg = (url, note) => `<img class="sig-img" src="${esc(url)}" alt="التوقيع المعتمد">` + (note ? `<span class="muted">${esc(note)}</span>` : '');
  const sA = ((r.data.formA || {}).signs) || {};
  const fillStatic = (boxEl, url, emptyMsg) => { if (boxEl) boxEl.innerHTML = url ? sigImg(url) : `<span class="muted">${esc(emptyMsg || '—')}</span>`; };
  // للأدوار غير المختصة: عرض القيم المحفوظة للحقول الأخرى دون أي تعديل
  if (isMgr) {
    fillStatic($('#sg-insp-sig'), sA.inspectorSigUrl, sA.inspectorName ? 'الاسم محفوظ — توقيعه غير مرتبط' : '—');
    fillStatic($('#sg-rcv-sig'), sA.receiverSigUrl, sA.receiverName ? 'الاسم محفوظ — توقيعه غير مرتبط' : '—');
  } else if (isInsp) {
    fillStatic($('#sg-mgr-sig'), sA.managerSigUrl, sA.managerName ? 'الاسم محفوظ — صلاحية توقيعه لمدير المشروع فقط' : '—');
  }
  if (isInsp || isMgr) {
    // توقيعي المعتمد يظهر تلقائياً: من قائمة الأسماء أو من توقيع حسابي المحفوظ
    const linked = isInsp ? inspectorSigUrl(session.name) : managerSigUrl(session.name);
    let url = linked;
    let sigId = '';
    if (!url) {
      try { const s = await Store.getSignature(session.id); if (s) { url = s.url; sigId = s.id || ''; } } catch (e) {}
    }
    if (url) {
      signSig = { id: sigId, url };
      box.innerHTML = sigImg(url, 'توقيعك المعتمد — يُنسخ تلقائياً إلى مربعه الأصلي في الاستمارتين عند الحفظ');
    } else {
      box.innerHTML = '<span class="muted">لا يوجد توقيع معتمد لحسابك بعد — ارسمه بالأسفل واعتمده (مرة واحدة يكفي لكل طلباتك)</span>';
    }
    if (!url) {
    const slot = document.createElement('div');
    slot.className = 'sig-slot';
    slot.innerHTML = `
      <canvas class="sig-pad" width="520" height="180"></canvas>
      <div class="form-actions" style="margin-top:8px">
        <button type="button" class="btn ghost sm-btn sg-clear">مسح التوقيع</button>
        <button type="button" class="btn primary sm-btn sg-save">اعتماد التوقيع وحفظه لحسابي</button>
      </div>
      <p class="muted">ارسم توقيعك داخل الإطار ثم اعتمده — بعد الاعتماد يُنسخ تلقائياً إلى مربعه الأصلي في الاستمارتين ويرتبط بحسابك فقط.</p>`;
    box.appendChild(slot);
    const cv = slot.querySelector('canvas'), ctx = cv.getContext('2d');
    ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#183B43';
    let drawing = false;
    const pos = ev => { const rr = cv.getBoundingClientRect(); return [(ev.clientX - rr.left) * (cv.width / rr.width), (ev.clientY - rr.top) * (cv.height / rr.height)]; };
    cv.addEventListener('pointerdown', ev => { drawing = true; const p = pos(ev); ctx.beginPath(); ctx.moveTo(p[0], p[1]); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} });
    cv.addEventListener('pointermove', ev => { if (!drawing) return; const p = pos(ev); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
    ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { drawing = false; }));
    slot.querySelector('.sg-clear').onclick = () => ctx.clearRect(0, 0, cv.width, cv.height);
    slot.querySelector('.sg-save').onclick = async () => {
      if (!cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.some(px => px !== 0)) { toast('ارسم توقيعك داخل الإطار أولاً', false); return; }
      const btn = slot.querySelector('.sg-save');
      btn.disabled = true; btn.textContent = 'جارِ الاعتماد…';
      try {
        const s = await Store.saveSignature(session.id, cv.toDataURL('image/png'));
        inspectorSig = s; signSig = { id: s.id || '', url: s.url };
        box.innerHTML = sigImg(s.url, 'تم اعتماد توقيعك — يُنسخ تلقائياً إلى مربعه الأصلي في الاستمارتين عند الحفظ');
        toast('تم اعتماد توقيعك وحفظه في حسابك');
      } catch (e) {
        toast('تعذر حفظ التوقيع: ' + (e.message || ''), false);
        btn.disabled = false; btn.textContent = 'اعتماد التوقيع وحفظه لحسابي';
      }
    };
    if (isInsp) {
      // المراقب يختار اسم المستلم فيظهر توقيعه المرتبط تلقائياً
      const rcv = $('#sg-rcv'), rBox = $('#sg-rcv-sig');
      const updRcv = () => {
        const rn = rcv ? (rcv.value || '').trim() : '';
        const rUrl = receiverSigUrl(rn);
        if (rBox) rBox.innerHTML = rUrl ? sigImg(rUrl) : '<span class="muted">—</span>';
      };
      if (rcv) { rcv.addEventListener('change', updRcv); rcv.addEventListener('input', updRcv); }
      updRcv();
    }
    }
    return;
  }
  // المشرف: اختيار اسم المراقب يُظهر توقيعه المعتمد المرتبط به تلقائياً
  const upd = () => {
    const el = $('#sg-insp');
    const n = el ? (el.value || '').trim() : '';
    const url = inspectorSigUrl(n);
    signSig = url ? { id: '', url } : null;
    box.innerHTML = url ? sigImg(url) : '<span class="muted">لا يوجد توقيع معتمد لهذا الاسم — يُضاف التوقيع في قائمة الأسماء أو يُعتمد من حساب المراقب نفسه</span>';
    const rEl = $('#sg-rcv');
    const rn = rEl ? (rEl.value || '').trim() : '';
    const rUrl = receiverSigUrl(rn);
    const rBox = $('#sg-rcv-sig');
    if (rBox) rBox.innerHTML = rUrl ? sigImg(rUrl) : '<span class="muted">—</span>';
    const mEl = $('#sg-mgr');
    const mn = mEl ? (mEl.value || '').trim() : '';
    const mUrl = managerSigUrl(mn);
    const mBox = $('#sg-mgr-sig');
    if (mBox) mBox.innerHTML = mUrl ? sigImg(mUrl) : '<span class="muted">—</span>';
  };
  const sel = $('#sg-insp'), rcv = $('#sg-rcv'), mgr = $('#sg-mgr');
  if (sel) { sel.addEventListener('change', upd); sel.addEventListener('input', upd); }
  if (rcv) { rcv.addEventListener('change', upd); rcv.addEventListener('input', upd); }
  if (mgr) { mgr.addEventListener('change', upd); mgr.addEventListener('input', upd); }
  upd();
}

async function saveSignatures(r, fd) {
  /* بوابة الصلاحيات: التوقيع من صفحة المشرفين والمراقبين ومدير المشروع فقط
     وكل دور يحفظ حقوله فقط — لا يمس حقول الأدوار الأخرى ولا بيانات المقاول */
  if (!(session.role === 'supervisor' || session.role === 'inspector' || session.role === 'manager')) {
    toast('التوقيع من صفحة المشرفين والمراقبين ومدير المشروع فقط', false); return;
  }
  const g = k => { const x = fd.get(k); return x ? String(x).trim() : ''; };
  const role = session.role;
  const isInsp = role === 'inspector', isMgr = role === 'manager';
  const allowInsp = CAN.inspectorFields(role);   // المشرف + المراقب
  const allowMgr  = CAN.managerFields(role);     // المشرف + مدير المشروع
  const allowRcv  = CAN.receiverFields(role);    // المشرف + المراقب
  // الأسماء المقفلة تؤخذ من حساب الجلسة مباشرة (الحقل المقفل لا تلتقطه FormData)
  const inspName = isInsp ? session.name : g('sg_inspector');
  const mgrName  = isMgr  ? session.name : g('sg_manager');
  // حماية إضافية على الخادم والمتصفح: لا يمكن التوقيع باسم شخص آخر
  if (isInsp && inspName !== session.name) { toast('لا يمكن التوقيع باسم مراقب آخر — التوقيع مرتبط بحساب دخولك', false); return; }
  if (isMgr && mgrName !== session.name)   { toast('لا يمكن التوقيع باسم مدير مشروع آخر — التوقيع مرتبط بحساب دخولك', false); return; }
  const sig = (signSig && signSig.url) ? signSig : (inspectorSig && inspectorSig.url ? inspectorSig : null);
  r = freshReq(r); // أحدث نسخة من الطلب — الحفظ المتسلسل في نفس النافذة لا يفقد تحديثات سابقة
  const data = { ...r.data };
  const time = new Date().toTimeString().slice(0, 5);
  const mkSigns = (old, date) => {
    const o = old || {};
    /* كل دور يُبقي قيم الأدوار الأخرى كما هي محفوظة في قاعدة البيانات — لا مسح ولا تعديل */
    return {
      inspectorName: allowInsp ? (inspName || o.inspectorName || '') : (o.inspectorName || ''),
      inspectorSigId: allowInsp && sig ? (sig.id || '') : (o.inspectorSigId || ''),
      inspectorSigUrl: allowInsp && sig ? sig.url : (o.inspectorSigUrl || ''),
      managerName: allowMgr ? (mgrName || o.managerName || '') : (o.managerName || ''),
      managerSigUrl: allowMgr ? (managerSigUrl(mgrName) || (isMgr && sig ? sig.url : '') || o.managerSigUrl || '') : (o.managerSigUrl || ''),
      receiverName: allowRcv ? (g('sg_receiver') || o.receiverName || '') : (o.receiverName || ''),
      receiverSigUrl: allowRcv ? (receiverSigUrl(g('sg_receiver')) || o.receiverSigUrl || '') : (o.receiverSigUrl || ''),
      receiverDate: date || o.receiverDate || '',
      signedBy: session.name,
      signedByRole: ROLES[role] || '',
      signedAt: nowISO()
    };
  };
  // ختم الاسم والتوقيع داخل مربع مهندس المشروع الأصلي بالاستمارتين عند وجود توقيع معتمد (لمدير المشروع لا يمس المربع — توقيعه في مربعه الأصلي)
  if (!isMgr && sig && inspName) {
    const eng = { name: inspName, sigId: sig.id || '', sigUrl: sig.url, date: today(), time, by: session.name, byRole: ROLES[role] || '' };
    if (data.formA) data.formA = { ...data.formA, engineer: eng };
    if (data.formB) data.formB = { ...data.formB, engineer: eng };
  }
  if (data.formA) data.formA = { ...data.formA, signs: mkSigns(data.formA.signs, g('sg_date_a')) };
  if (data.formB) data.formB = { ...data.formB, signs: mkSigns(data.formB.signs, g('sg_date_b')) };
  data.history = [...(r.data.history || []), {
    at: nowISO(), by: session.name,
    action: 'إدخال الاسم والتوقيع داخل مربعاتهما الأصلية في الاستمارتين من صفحة المشرفين والمراقبين ومدير المشروع',
    note: 'بواسطة: ' + session.name + ' (' + (ROLES[role] || '') + ')'
      + (allowInsp && inspName ? ' — المراقب: ' + inspName : '')
      + (allowMgr && mgrName ? ' — مدير المشروع: ' + mgrName : '')
      + (allowRcv && g('sg_receiver') ? ' — المستلم: ' + g('sg_receiver') : '')
      + ' — تاريخ ووقت الإجراء: ' + fmtDate(nowISO())
  }];
  try {
    await Store.updateRequest(r.id, { data: JSON.stringify(data) });
    $('#modal').classList.add('hidden');
    toast('تم إدخال الاسم والتوقيع داخل مربعاتهما في الاستمارتين بنجاح' + (sig ? '' : ' — تنبيه: لم يُختم التوقيع لعدم وجود توقيع معتمد للاسم'));
    renderView();
  } catch (e) { toast('تعذر حفظ التوقيعات: ' + (e.message || ''), false); }
}

/* ---------- خانات الاستلام والتوقيع داخل جداول الاستمارتين (صفحة المشرفين والمراقبين) ---------- */
function trioEditBoxHtml() {
  return `
  <div class="subcard trio-edit-box" id="trio-edit-box">
    <h4>خانات الاستلام والتوقيع داخل جدول الاستمارة الأولى — للمشرف والمراقبين المعتمدين فقط</h4>
    <p class="muted">اسم المستلم وتوقيعه وتاريخ الاستلام لكل مرحلة لا يعبأها المقاول ولا يعدّلها — تُدار من هنا فقط، ويُسجل اسم الدخول وتاريخ ووقت الإجراء في سجل الطلب.</p>
    <div class="form-actions">
      <button type="button" id="trio-unlock-btn" class="btn ghost sm-btn">فتح الخانات للتحرير (للمشرف والمراقبين)</button>
      <button type="button" id="trio-save-btn" class="btn primary sm-btn hidden">حفظ خانات الاستلام والتوقيع</button>
    </div>
  </div>`;
}

async function saveRowSigns(r) {
  if (!r || !CAN.rowTrio(session.role)) {
    toast('تعبئة خانات الاستلام والتوقيع من صفحة المشرفين والمراقبين فقط', false); return;
  }
  const box = document.querySelector('#forms-as-sent');
  if (!box) return;
  const g = k => { const el = box.querySelector(`[name="${k}"]`); return el ? String(el.value || '').trim() : ''; };
  r = freshReq(r); // أحدث نسخة من الطلب — الحفظ المتسلسل في نفس النافذة لا يفقد تحديثات سابقة
  const data = { ...r.data };
  if (data.formA) {
    data.formA = { ...data.formA };
    const updRows = (arr, pfx) => (arr || []).map(row => {
      const c = { ...row };
      c.receiver = g(pfx + row.id + '_recv');
      c.sign = g(pfx + row.id + '_sign');
      c.date = g(pfx + row.id + '_date');
      return c;
    });
    data.formA.samples = updRows(data.formA.samples, 'fa_sample_');
    data.formA.compaction = updRows(data.formA.compaction, 'fa_dk_');
    data.formA.receipts = updRows(data.formA.receipts, 'fa_rc_');
    if (data.formA.cutTiles) data.formA.cutTiles = { ...data.formA.cutTiles, receiver: g('fa_ct_recv'), sign: g('fa_ct_sign'), date: g('fa_ct_date') };
  }
  data.history = [...(r.data.history || []), {
    at: nowISO(), by: session.name,
    action: 'تعبئة خانات الاستلام والتوقيع داخل جدول الاستمارة الأولى من صفحة المشرفين والمراقبين',
    note: 'بواسطة: ' + session.name + ' (' + (ROLES[session.role] || '') + ') — تاريخ ووقت الإجراء: ' + fmtDate(nowISO())
  }];
  try {
    const upd = await Store.updateRequest(r.id, { data: JSON.stringify(data) });
    const idx = requests.findIndex(x => x.id === r.id);
    if (idx >= 0) requests[idx] = upd;
    $$('#forms-as-sent .off-trio input').forEach(i => { i.disabled = true; });
    const sb = $('#trio-save-btn'); if (sb) sb.classList.add('hidden');
    const ub = $('#trio-unlock-btn'); if (ub) ub.classList.remove('hidden');
    toast('تم حفظ خانات الاستلام والتوقيع — اسمك وتاريخ ووقت الإجراء مسجلان في سجل الطلب');
  } catch (e) { toast('تعذر حفظ الخانات: ' + (e.message || ''), false); }
}

async function saveLab(r, fd) {
  if (session.role !== 'lab' || r.status !== 'new') { toast('إدخال نتيجة الفحص المختبري من صفحة المختبر وللطلبات الجديدة فقط', false); return; }
  r = freshReq(r); // أحدث نسخة من الطلب — الحفظ المتسلسل في نفس النافذة لا يفقد تحديثات سابقة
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
  if (session.role !== 'inspector' || r.status !== 'lab_done') { toast('تقرير المعاينة والتوقيع من حساب المراقب وللطلبات بعد الفحص المختبري فقط', false); return; }
  if (!inspectorSig) { toast('يرجى اعتماد توقيعك أولاً — ارسم توقيعك ثم اضغط (اعتماد التوقيع وحفظه لحسابي)', false); return; }
  r = freshReq(r); // أحدث نسخة من الطلب — الحفظ المتسلسل في نفس النافذة لا يفقد تحديثات سابقة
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
  /* القرار إجراء على الطلب نفسه — لا يُنشئ استمارة جديدة، وتبقى الاستمارتان الأصليتان محفوظتين */
  if (!CAN.decision(session.role)) { toast('قرار القبول أو الرفض من المشرف فقط', false); return; }
  const decision = fd.get('decision') || 'approve';
  r = freshReq(r); // أحدث نسخة من الطلب — الحفظ المتسلسل في نفس النافذة لا يفقد تحديثات سابقة
  const data = { ...r.data };
  data.decision = { decision, comment: fd.get('comment') || '', by: session.name, byRole: ROLES[session.role] || '', at: nowISO() };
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
      /* حقول الاستلام والتوقيع (الأسماء والتواقيع والتواريخ) وتوقيع المهندس تُعاد
         من الطلب المحفوظ في قاعدة البيانات — تعديل المقاول وإعادة إرساله لا يمسها */
      const signKeep = extractSignData(r.data);
      data.formA = mergeSignData(off.formA, { formA: signKeep.formA });
      data.formB = mergeSignData(off.formB, { formB: signKeep.formB });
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
  const sA = a.signs || {}, sB = b.signs || {};
  return `
  <div class="print-doc">
    <div class="print-reqline">الطلب رقم ${esc(d.requestNo || '—')} — ${(STATUS[r.status] || {}).label || ''} — المقاول: ${esc(r.contractorName)}</div>
    <div class="p-off-head">
      <div class="p-kg"><span>${OFF.kingdom}</span><span>${OFF.ministry}</span><span>${OFF.amana}</span></div>
      <img class="p-logo" src="${LOGO_AMANA_DATA}" alt="شعار أمانة الأحساء">
      <img class="p-logo" src="${LOGO_OFFICE_DATA}" alt="شعار مكتب عبدالكريم المنصور للاستشارات الهندسية">
    </div>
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
      <tr><th>اسم المستلم</th><td>${esc(sA.receiverName || '—')}${sA.receiverSigUrl ? ` <img class="p-sig" src="${esc(sA.receiverSigUrl)}" alt="توقيع المستلم">` : ''}${sA.receiverDate ? ' — التاريخ: ' + esc(sA.receiverDate) : ''}</td></tr>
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
      <tr><th>تاريخ تسليم الشهادة للأمانة</th><td>${esc(b.certDate)}</td><th>اسم المستلم</th><td>${esc(sB.receiverName || '—')}${sB.receiverSigUrl ? ` <img class="p-sig" src="${esc(sB.receiverSigUrl)}" alt="توقيع المستلم">` : ''}${sB.receiverDate ? ' — التاريخ: ' + esc(sB.receiverDate) : ''}</td></tr>
    </table>
    <table class="print-tbl">
      <tr><th>اسم المقاول</th><td>${esc(r.contractorName)}</td><th>رقم المقاول</th><td>${esc(r.contractorNo)}</td></tr>
      ${d.lab ? `<tr><th>نتيجة الفحص المختبري</th><td colspan="3"><b>${d.lab.result === 'pass' ? 'ناجح / مطابق' : 'غير مطابق'}</b> — الاختبارات: ${esc(d.lab.tests)}</td></tr>` : ''}
      ${d.inspection ? `<tr><th>حالة الموقع (المعاينة)</th><td colspan="3">${esc(d.inspection.condition)} — ${esc(d.inspection.by)}</td></tr>` : ''}
      ${d.decision ? `<tr><th>قرار المشرف</th><td colspan="3"><b>${d.decision.decision === 'approve' ? 'معتمد' : 'مرفوض'}</b> — ${esc(d.decision.by)}</td></tr>` : ''}
      ${(sA.inspectorName || sA.managerName || sA.receiverName) ? `<tr><th>التوقيعات المعتمدة</th><td colspan="3">المراقب: <b>${esc(sA.inspectorName || '—')}</b>${sA.inspectorSigUrl ? ` <img class="p-sig" src="${esc(sA.inspectorSigUrl)}" alt="توقيع المراقب">` : ''} — مدير المشروع: <b>${esc(sA.managerName || '—')}</b>${sA.managerSigUrl ? ` <img class="p-sig" src="${esc(sA.managerSigUrl)}" alt="توقيع مدير المشروع">` : ''} — المستلم: <b>${esc(sA.receiverName || '—')}</b>${sA.receiverDate ? ' (تاريخه: ' + esc(sA.receiverDate) + ')' : ''}</td></tr>` : ''}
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
    <div class="print-reqline">${typeLabel(r)} — المقاول: ${esc(r.contractorName)}</div>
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
