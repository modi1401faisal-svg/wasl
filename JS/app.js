/* =====================================================================
   منصة وصل — ملف التطبيق الوحيد (JavaScript) — الملف الثالث من الثلاثة
   ---------------------------------------------------------------------
   الربط بقاعدة البيانات (Appwrite — TablesDB):
   1) سجّل في https://cloud.appwrite.io وأنشئ مشروعاً باسم wasl
   2) انسخ الـ Endpoint و Project ID وضعهما في CONFIG بالأسفل
   3) اختر نوع قاعدة البيانات «جدول DB» (TablesDB) وأنشئ قاعدة باسم wasl_db
 بداخلها جدولان: users و requests + حاوية تخزين باسم المرفقات
      (الخطوات التفصيلية في رد التسليم)
   4) ارفع الملفات إلى GitHub وشغّل GitHub Pages ثم أضف نطاق الموقع
      كمنصة (Platform) داخل مشروع Appwrite حتى لا تظهر أخطاء الاتصال.

   ملاحظة: ما دامت قيمة projectId تبدأ بـ YOUR_ يعمل التطبيق بوضع
   تجريبي محلي (البيانات تُحفظ في متصفحك فقط) لتجربة كل الوظائف فوراً.
   ===================================================================== */

'استخدم صارما';

/* ------------------------------ الإعدادات ---------------------------- */
const CONFIG = {
  نقطة النهاية: 'https://cloud.appwrite.io/v1',
  معرف projectId: '6b2c0bd0002e67caedf0',  معرف مشروعك في Appwrite
  معرف database: 'wasl_db',
  usersTableId: 'users',  معرف جدول المستخدمين
  requestsTableId: 'requests',  معرف جدول الطلبات
  bucketId: '6b2c13c3000f329d955b'  معرف حاوية المرفقات (المرفقات)
};
القائل TBL = {
  المستخدمون: الإعدادات. userTableId || الإعدادات. userCollectionId || 'المستخدمون'،
  الطلبات: الإعدادات. requestsTableId || الإعدادات. طلباتCollectionId || 'طلبات'
};

/* ------------------------------ أدوات عامة --------------------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [... el.querySelectorAll(s)];
const esc = v = > String(v ?? ''). replace(/[&<>"']/g, c => ({ '&':'&', '<':'<', '>':'>', '"':'"', "'":''' }[ج]));
const today = () => new date(). toISOString(). شريحة (0, 10));
const nowISO = () => new Date(). إلى ISOString();
const uid = () = > تاريخ. now(). toString(36) + Math. random(). toString(36). شريحة (2، 8));
const fmtDate = iso = > {
  إذا (!iso) أعادت '—';
  const d = تاريخ جديد(iso);
  إذا (isNaN(d)) يعيد esc(iso);
  إرجاع d.toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' })
    + ' — ' + d.toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' });
};
دالة توست (MSG، OK = true) {
  const = $('#toast');
 t.textContent = رسالة;
 t.className = 'toast' + (حسنا؟ '' : 'أمم');
  cleartimeout(t._tm);
 t._tm = setTimeout(() => t.classList.add('مخفي'), 3200);
}

الحالة  = {
  جديد: { label: 'جديد — بانتظار الفحص المختبري', cls: 'st-new' },
  lab_done:  { label: 'تم الفحص المختبري — بانتظار المعاينة', cls: 'st-lab' },
  تم التفتيش: { label: 'تمت المعائنة الميدانية — بانتظار الاعتماد', cls: 'st-insp' },
  تمت الموافقة: { التصنيف: 'معتمد', cls: 'st-ok' },
  مرفوض: { label: 'مرفوض', cls: 'st-no' }
};
const types = {
  إعادة المعلومات: 'فحص مرحلة إعادة طبقات الطريق',
  الحفريات: 'الاستلام النهائي لتصريح الحفر'
};
const ROLES = { المقاول: 'مقاول'، المختبر: 'المختبر'، المفتش: 'مراقب ميداني'، المشرف: 'المشرف' };

/* ------------------------------ Appwrite ----------------------------- */
ليكن MODE = 'محلي';
ليكن aw = null;
حاول {
  إذا (نافذة.Appwrite && CONFIG. ProjectId &&! الإعدادات. اسم اسم المسودة. يبدأ مع('YOUR_')) {
    const client = new Appwrite. Client(). setEndpoint(CONFIG.نقطة نهاية). setProject(CONFIG.معرف المشروع);
 aw = { st: تطبيق جديد (Appwrite).التخزين (العميل)، س: Appwrite. استعلام، معرف: Appwrite. التعريف };
    الأحدث: TablesDB (جداول/صفوف) — الاحتياطي: Databases القديمة (مجموعات/مستندات)
    إذا (Appwrite.TablesDB) { آه.db = تطبيق تطبيق جديد. TablesDB(عميل)؛ آه. API = 'صفوف'; }
    else { آه.db = تطبيق تطبيق جديد. قواعد البيانات (العميل)؛ آه. API = 'docs'; }
    MODE = 'appwrite';
  }
} catch (e) { console.warn('تعذر تهيئة Appwrite — سيتم استخدام الوضع المحلي', ه)؛ MODE = 'محلي'; }

/* --------------------- الوضع المحلي (تجريبي) ------------------------- */
const LS = { users: 'wasl_users_v1', requests: 'wasl_requests_v1', session: 'wasl_session_v1' };
const readLS = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); الإرجاع v === null || v === غير معرف ؟ د : v; } صيد { إرجاع d; } };
const writeLS = (k, v) => localStorage. setItem(k, JSON.stringify(v));

دالة seedLocal() {
  إذا (!readLS(LS.المستخدمون، فارغون)) {
    مستخدمو المعارض = [
      { $id: 'u-supervisor'، الاسم: 'المشرف'، كلمة المرور: 'admin123'، الدور: 'المشرف'، المقاول رقم: '' },
      { $id: 'u-lab'، الاسم: 'المختبر'، كلمة المرور: 'lab123'، الدور: 'المختبر'، المقاول رقم: '' },
      { $id: 'u-insp'، الاسم: 'المراقب'، كلمة المرور: 'INSP123'، الدور: 'المفتش'، المقاول رقم: '' }
    ];
    ل (ليكن i = 1؛ i <= 17؛ i++) {
 المستخدمون. push({ $id: 'u-c' + i، الاسم: 'مقاول ' + i، كلمة المرور: '123456'، الدور: 'المقاول'، المقاول رقم: String(i) });
    }
    writeLS(LS.المستخدمون، المستخدمون);
  }
  إذا (!readLS(LS.الطلبات، null)) writeLS(LS.الطلبات، []);
}

/* --------------------------- طبقة التخزين ---------------------------- */
الدالة normalizeReq(d) {
  ليكن data = {};
  حاول { data = نوع d.data === 'string' ؟ JSON. تحليل (d.data || '{}') : (d.data || {}); } catch { data = {}; }
  عودة {
    المعرف: D.$id,
    createdAt: d.$createdAt || d.createdAt || nowISO(),
    اسم المقاول: d.contractorName || ''،
    المقاول رقم: د. مقاوللا || ''،
    النوع: D.type || 'إعادة الترقية'،
    الحالة: d.status || 'جديد',
    attachmentId: d.attachmentId || ''،
    attachmentName: d.attachmentName || ''،
 بيانات
  };
}

متجر المؤتمر = {
  الوضع: الوضع،
  تسجيل دخول غير متزامن (الاسم، كلمة المرور) {
 name = الاسم. الترطيب();
    إذا (MODE === 'appwrite') {
      const q = [AW.س. equal('اسم'، الاسم)، آه. س. equal('كلمة المرور'، كلمة المرور)، آه. س. حد(1)];
      Const res = AW. API === 'الصفوف'
 ? انتظر، آه. DB. listRows({ databaseId: CONFIG.databaseId، TableId: TBL. المستخدمون، الاستعلامات: q })
 : انتظر AW. DB. listDocuments(CONFIG.databaseId، TBL. المستخدمون، ق)؛
      const u = (res.rows || res.documents || [])[0];
      إذا (!u) رمى خطأ جديد('الاسم أو كلمة المرور غير صحيحة');
      إرجاع { معرف: U.$id، الاسم: U.name، الدور: u.role، المقاول رقم: u.contractorNo || '' };
    }
    const u = readLS(LS.المستخدمون، []). find(x => x.name === name && x.password === كلمة المرور);
    إذا (!u) رمى خطأ جديد('الاسم أو كلمة المرور غير صحيحة');
    إرجاع { معرف: U.$id، الاسم: U.name، الدور: u.role، المقاول رقم: u.contractorNo || '' };
  },

  قائمة غير متزامنة الطلبات () {
    إذا (MODE === 'appwrite') {
      Const res = AW. API === 'الصفوف'
 ? انتظر، آه. DB. listRows({ databaseId: CONFIG.databaseId، TableId: TBL. الطلبات، الاستعلامات: [آه.س. الحد (100))] })
 : انتظر AW. DB. listDocuments(CONFIG.databaseId، TBL. طلبات، [آه.س. الحد (100))]);
      إرجاع (res.rows || res.documents || []). map(normalizeReq);
    }
    إرجاع readLS(LS.الطلبات، []). slice(). reverse(). map(normalizeReq);
  },

  async createRequest(doc) {
    إذا (MODE === 'appwrite') {
      Const res = AW. API === 'الصفوف'
 ? انتظر، آه. DB. createRow({ databaseId: CONFIG.databaseId، TableId: TBL. طلبات، الصف: آه. الهوية. unique(), البيانات: doc })
 : انتظر AW. DB. createDocument(CONFIG.databaseId، TBL. طلبات، أوه. الهوية. unique(), doc);
      إرجاع normalizeReq(res)؛
    }
    const list = readLS(LS.الطلبات، []);
    const item = { $id: uid(), $createdAt: nowISO(), ... doc };
 قائمة. push(item);
    writeLS(LS.الطلبات، القائمة);
    إرجاع normalizeReq(item);
  },

  تحديث غير متزامن Request(معرف، تصحيح) {
    إذا (MODE === 'appwrite') {
      Const res = AW. API === 'الصفوف'
 ? انتظر، آه. DB. updateRow({ databaseId: CONFIG.databaseId، TableId: TBL. الطلبات، rowId: id، data: patch })
 : انتظر AW. DB. updateDocument(CONFIG.databaseId، TBL. الطلبات، المعرف، التصحيح);
      إرجاع normalizeReq(res)؛
    }
    const list = readLS(LS.الطلبات، []);
    const i = قائمة. findIndex(x = > x.$id === id);
    إذا (i < 0) ألقى خطأ جديد('الطلب غير موجود'));
 list[i] = { ... list[i]، ... التحديث }؛
    writeLS(LS.الطلبات، القائمة);
    إرجاع normalizeReq(list[i]);
  },

  تحميل غير متزامن المرفق(ملف) {
    إذا (!file) رمى خطأ جديد('يرجى إرفاق تصريح الحفر (بلدي) — صورة أو PDF');
    إذا (MODE === 'appwrite') {
      إذا (ملف.الحجم > 4 * 1024 * 1024) رمي خطأ جديد('حجم الملف كبير — الحد الأقصى 4 ميجابايت');
      const f = انتظر AW. القديس. createFile(CONFIG.دلو، آه. الهوية. unique()، file);
      إرجاع { معرف: f.$id، الاسم: ملف.الاسم };
    }
    إذا (ملف.الحجم > 2 * 1024 * 1024) رمي خطأ جديد ('في الوضع التجريبي الحد الأقصى 2 ميجابايت');
    const dataUrl = انتظار وعد جديد((res, rej) => {
      const r = قارئ الملفات الجديد();
 r.onload = () = > res(r.result);
 r.onerror = () => rej(خطأ جديد('تعذر قراءة الملف'));
 r.readAsDataURL(file);
    });
    إرجاع { معرف: 'محلي'، الاسم: ملف.name, dataUrl };
  }
};

ربط الدالةUrl(r) {
  إذا (r.data و r.data.attachmentData) تعيد r.data. مرفقاتData;
  إذا (MODE === 'appwrite' && r.attachmentId) يعيد aw. القديس. getFileView(CONFIG.bucketId، r.attachmentId);
  إرجاع فارغا;
}

/* ------------------------------ الجلسة ------------------------------- */
let session = readLS(LS.الجلسة، فارغة);
let requests = [];
let currentTab = null;

const TABS = {
  المقاول: [ { معرف: 'جديد'، العلامة: 'طلب جديد' }, { معرف: 'myreq'، العلامة: 'طلباتي وسجل الحالات' } ],
  lab: [ { id: 'lab', label: 'طلبات الفحص المختبري' } ],
  المفتش: [ { معرف: 'التفتش'، العلامة: 'المعاينة الميدانية' } ],
  المشرف: [ { معرف: 'شرطة'، التسمية: 'الرئيسية' }, { معرف: 'الكل'، التسمية: 'جميع الطلبات' } ]
};

/* ------------------------------ الإطار ------------------------------- */
دالة renderTabs() {
  const tabs = TABS[session.الدور] || [];
  إذا (!currentTab || !tabs).some(t = > t.id === currentTab)) currentTab = تبويلات. الطول؟ tabs[0]. id : null;
  $('#tabs'). innerHTML = علامات التبويب. map(t =>
    '<button type="button" class="tab ${t.id === currentTab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>'). ينضم('');
  $$('#tabs.tab'). forEach(b => b.onclick = () => { currentTab = b.dataset.tab; renderTabs(); عرض العرض(); });
}

عرض دالة غير متزامنة عرض() {
  const v = $('#view');
 v.innerHTML = '<div class="loading muted">جارِ التحميل... </div>';
  جرب { requests = waitit Store.قائمة الطلبات(); }
  الصيد (ه) {
 v.innerHTML = '<div class="banner err">تعذر تحميل البيانات: ${esc(e.message)}
      ${MODE === 'appwrite' ؟ '<br>تحقق من إعدادات CONFIG وإضافة نطاق الموقع كمنصة في مشروع Appwrite.' : ''}</div>';
    عودة;
  }
  إذا (الجلسة.الدور === 'المقاول') {
 الطلبات = الطلبات. filter(r => r.contractorName === جلسة.الاسم);
 v.innerHTML = (currentTab === 'جديد') ؟ viewNewRequest() : viewMyTRequests();
  } else إذا (جلسة.الدور === 'المختبر') {
 v.innerHTML = viewQueue('إدخال نتائج الفحص', 'new', 'ادخل نتائج الاختبارات المختبرية للطلبات الجديدة');
  } else إذا (جلسة.الدور === 'المفتش') {
 v.innerHTML = viewQueue('إضافة تقرير المعاينة', 'lab_done', 'تابع الطلبات ميدانياً بعد اكتمال الفحص المختبري');
  } else إذا (جلسة.الدور === 'المشرف') {
 v.innerHTML = (currentTab === 'شرطة') ؟ viewDash() : عرض الكل();
  }
  عرض bind();
}

دالة enterApp() {
  $('#login-screen'). classList. add('مخفي');
  $('#app'). classList. إزالة ('مخفي');
  $('#user-name'). textContent = جلسة. الاسم;
  $('#role-label'). textContent = ROLES[جلسة.الدور] || '';
  إذا (MODE === 'محلي') {
    $('#mode-banner'). classList. إزالة ('مخفي');
    $('#mode-banner'). textContent = 'وضع تجريبي محلي: البيانات محفوظة في هذا المتصفح فقط. بعد إدخال إعدادات Appwrite في ملف js/app.js ستنتقل البيانات إلى قاعدة البيانات السحابية تلقائياً.';
  } غير {
    $('#mode-banner'). classList. add('مخفي');
  }
  renderTabs();
  عرض العرض();
}

/* ------------------------ شاشة الدخول بالاسم ------------------------- */
ربط الدالة تسجيل الدخول() {
  إذا (MODE === 'محلي') {
    $('#demo-تلميح'). classList. إزالة ('مخفي');
    $('#demo-تلميح'). innerHTML = '<b>حسابات التجربة (الوضع المحلي):</b><br>' +
      'المشرف / admin123 &nbsp;•&nbsp; المختبر / lab123 &nbsp;•&nbsp; المراقب / insp123 &nbsp;•&nbsp; مقاول 1 / 123456';
  }
  $('#login-شكل'). addEventListener('submit', async e => {
 e.preveredefault();
    const name = $('#login-name'). قيمة. الترطيب();
    const pass = $('#login-pass'). القيمة;
    const err = $('#login-error');
 آه. classList. add('مخفي');
    const btn = e.target. querySelector('button[type=submit]');
 بالمناسبة. معطل = صحيح؛ بالمناسبة. textContent = 'جارِ التحقق...';
    حاول {
 جلسة = انتظار المتجر. تسجيل الدخول (الاسم، التصريح)؛
      writeLS(LS.جلسة، جلسة);
      enterApp();
    } catch (ex) {
 آه. textContent = (ex & ex.message ? ex.message : 'تعذر تسجيل الدخول')
        + (MODE === 'appwrite' ؟ ' — تحقق من إعدادات Appwrite والمنصة المضافة للمشروع' : '');
 آه. classList. إزالة ('مخفي');
    }
 بالمناسبة. معطل = خاطئ; بالمناسبة. textContent = 'تسجيل الدخول';
  });
}

/* ------------------------- طلب جديد (المقاول) ------------------------ */
عرض الدالةNewRequest () {
  عودة `
  <section class="card">
    <h2 class="card-title">إرسال طلب جديد</h2>
    <div class="type-picker">
      <label class="type-card">
 تم التحقق من <نوع الإدخال ="راديو" name="req-type" value="repatch">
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
 </قسم>';
}

دالة formFields(النوع) {
  الكونست كومن = `
    <div class="field"><label>رقم تصريح الحفر (بلدي) *</label><input name="permitNo" required placeholder="مثال: BL-2026-000000"></div>
    <div class="field"><label>تاريخ التصريح *</label><input name="permitDate" type="date" required></div>
 <div class="field"><label>الحي / المنطقة *</label><input name="district" مطلوب نائب="اسم الحي"></div>
 <div class="field"><label>اسم الشارع *</label><input name="street" required placeholder="اسم الشارع أو رقمه"></div>';
  const extra = type === 'repatch' ؟ `
    <div class="field"><label>المرحلة المطلوب فحصها *</label>
 <select name="layer" مطلوب>
 <قيمة الخيار="">اختر المرحلة... </خيار>
 <option>الطبقة الأساسية</خيار>
        <option>طبقة الأساس المكسو</option>
        <option>الطبقة الرباطة الأولى</option>
        <option>الطبقة الرباطة الثانية</option>
 <option>الطبقة الأسفلتية النهائية</الخيار>
      </select></div>
    <div class="field"><label>تاريخ تنفيذ الطبقة</label><input name="execDate" type="date"></div>
 <div class="field full"><label>نوع الخلطة / المواد المستخدمة</label><input name="materials" placeholder="مثال: خلطة أسفلتية بدرجة ..."></div>' : `
    <div class="field"><label>طول الحفر (م) *</label><input name="length" type="number" min="0" step="0.1" required></div>
    <div class="field"><label>عرض الحفر (م) *</label><input name="width" type="number" min="0" step="0.1" required></div>
    <div class="field"><label>تاريخ الانتهاء من الأعمال *</label><input name="finishDate" type="date" required></div>
    <div class="field"><label>حالة إعادة الرصف والتنظيف *</label>
 <اختيار الاسم ="الاستعادة" مطلوب>
 <قيمة الخيار="">اختر... </خيار>
        <option>تمت بالكامل</option>
        <option>تمت جزئياً</option>
 </select></div>';
  إرجاع مشترك + إضافي + `
    <div class="field full"><label>ملاحظات المقاول</label><textarea name="notes" rows="3" placeholder="أي ملاحظات تخص الطلب"></textarea></div>
    <div class="field full"><label>مرفق تصريح الحفر من بلدي — صورة أو PDF *</label><input name="attachment" type="file" accept="image/*,.pdf" required class="file-input"></div>
    <div class="form-actions full">
      <button type="submit" class="btn primary">إرسال الطلب</button>
      <button type="reset" class="btn ghost">تفريغ الحقول</button>
 </div>';
}

دالة async submit Request(e) {
 e.preveredefault();
  const form = e.target;
  const checked = $('input[name="req-type"]:checked');
  const type = تم التحقق ؟ تم التحقق. القيمة: 'إعادة التصحيح';
  const btn = الشكل. querySelector('button[type=submit]');
 بالمناسبة. معطل = صحيح؛ بالمناسبة. textContent = 'جارِ الإرسال...';
  حاول {
    ملف const = نموذج. التعلق. الملفات[0];
    const att = انتظار المتجر. uploadAttachment(file);
    const fd = new FormData(form);
    const data = {};
    ['لا تصريح'، 'تاريخ الاسم'، 'الحي'، 'الشارع'، 'الطبقة'، 'تاريخ التنفيذ'، 'المواد'، 'الطول'، 'العرض'، 'الانتهاء تاريخ'، 'الترميم'، 'الملاحظات']
 . forEach(k = > { const val = fd.get(k); إذا كانت (val) data[k] = val; });
    إذا كانت (att.dataUrl) data. attachmentData = att.dataUrl;
 البيانات. history = [{ في: nowISO(), بواسطة: جلسة.الاسم، الإجراء: 'إرسال الطلب من المقاول'، ملاحظة: '' }];
    انتظر المتجر. createRequest({
      المقاول: الجلسة. الاسم،
      مقاول لا: جلسة. مقاول لا || ''،
      النوع: النوع،
      الحالة: 'جديد',
      البيانات: JSON. stringify(data)،
      attachmentId: att.id && att.id !== 'local' ? ملاحظة : ''،
      اسم المرفق: att.name || ''
    });
 شكل. إعادة تعيين();
    toast('تم إرسال الطلب بنجاح — تابع حالته من تبويب "طلباتي وسجل الحالات"');
 currentTab = 'myreq'; renderTabs(); عرض العرض();
  } صيد (خطأ مطلق) {
    توست (أمم.رسالة || 'تعذر إرسال الطلب'، خطأ);
 بالمناسبة. معطل = خاطئ; بالمناسبة. textContent = 'إرسال الطلب';
  }
}

/* ----------------------- طلباتي (المقاول) ---------------------------- */
دالة reqCard(r) {
  const st = STATUS[r.status] || {};
  const labLine = r.data. مختبر
 ? '<span>نتيجة المختبر: <b class="${r.data.لابرادور. النتيجة === 'النجاح' ؟ 'txt-ok' : 'txt-no'}">${r.data.لابرادور. النتيجة === 'النجاح' ؟ 'ناجح' : 'غير مطابق'}</b></span>'
    : '';
  const decLine = r.data. قرار
 ? '<span>قرار المشرف: <b class="${r.data.قرار. القرار === 'موافقة'؟ 'txt-ok' : 'txt-no'}">${r.data.قرار. القرار === 'موافقة'؟ 'معتمد' : 'مرفوض'}</b></span>'
    : '';
  عودة `
  <div class="req-card">
    <div class="req-head">
      <div>
 <span class="req-type">${TYPES[r.type]}</span>
 <h3>تصريح رقم ${esc(r.data.تصريح لا || '—')}</h3>
 <p>${esc(r.data.المنطقة || '')}${r.data.ستريت؟ ' — ' + esc(r.data.street) : ''}</p>
      </div>
 <span class="badge ${st.cls}">${st.label}</span>
    </div>
 <div class="req-meta"><span>أُرسل: ${fmtDate(r.createdAt)}</span>${labLine}${decLine}</div>
    <div class="req-actions">
 <button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض التفاصيل والطباعة</button>
    </div>
 </div>';
}

عرض الدالة MyRequests() {
  const mines = الطلبات;
  const cnt = { المجموع: لي.الطول، الجديد: 0، lab_done: 0، تم الفحص: 0، معتمد: 0، مرفوض: 0 };
 لي. forEach(r => { إذا (cnt[r.status] !== undefined ) cnt[r.status]++; });
  رقائق الكونست = `
    <div class="chips" style="margin-bottom:14px">
      <span class="chip">إجمالي طلباتك: <b>${cnt.total}</b></span>
 <span class="chip">معتمدة: <b>${cnt.تمت الموافقة}</b></span>
 <span class="chip">قيد المتابعة: <b>${cnt.جديد + CNT. lab_done + cnt. تم الفحص}</b></span>
 <span class="chip">مرفوضة: <b>${cnt.مرفوض}</ب></سبان>
 </div>';
  عودة `
  <section class="card">
    <h2 class="card-title">طلباتي وسجل الحالات</h2>
    ${رقائق}
 <div class="req-list">${mine.map(reqCard). انضمام('') || '<p class="muted">لا توجد طلبات بعد — أرسل طلبك الأول من تبويب "طلب جديد".</p>'}</div>
 </قسم>';
}

/* ------------------- قوائم العمل (المختبر / المراقب) ------------------ */
عرض الدالةQueue(actionLabel, allowedStatus, hint) {
  const pending = الطلبات. filter(r => r.status === allowedStatus). الطول;
  const rows = طلبات. map(r => `
    <tr>
 <td>${esc(r.contractorName)}</td>
 <td>${TYPES[r.type]}</td>
 <td>${esc(r.data.تصريح لا || '—')}</TD>
 <td>${esc(r.data.المنطقة || '')}${r.data.ستريت؟ ' — ' + esc(r.data.street) : ''}</TD>
 <td><span class="badge ${STATUS[r.status].cls}">${STATUS[r.status].label}</span></td>
 <td>${r.status === allowedStatus
 ? '<button type="button" class="btn primary sm-btn" data-open="${r.id}">${actionLabel}</button>'
 : '<button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض</button>'}</td>
 </tr>'). ينضم('');
  عودة `
  <section class="card">
    <h2 class="card-title">${hint}</h2>
 <p class="muted" style="margin-bottom:12px">الطلبات الجاهزة للإجراء الآن: <b>${pending }</b></p>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>المقاول</th><th>نوع الطلب</th><th>التصريح</th><th>الموقع</th><th>الحالة</th><th>الإجراء</th></tr></thead>
 <tbody>${rows || '<tr><td colspan="6" class="muted">لا توجد طلبات بعد</td></tr>'}</tbody>
    </table></div>
 </قسم>';
}

/* ---------------------- لوحة المشرف: الرئيسية ------------------------ */
دالة statCard(label, num, tone) {
  إرجاع '<div class="stat ${نغمة || ''}"><b>${num}</b><span>${label}</span></div>';
}

عرض الدالةDash() {
  const c = { جديد: 0، lab_done: 0، تم التفتيش: 0، معتمد: 0، مرفوض: 0 };
 طلبات. forEach(r => { إذا (c[r.status] !== غير معرف) c[r.status]++; });
  Const = { إعادة الترقية: 0، الحفر: 0 };
 طلبات. forEach(r => { t[r.type] = (t[r.type] || 0) + 1; });
  const per = {};
 طلبات. forEach(r => {
    const k = r.contractorName || '—';
 per[k] = per[k] || { الإجمالي: 0، معتمد: 0، مفتوح: 0 };
 per[k]. إجمالي++;
    إذا (r.status === 'معتمد') per[k]. معتمد++;
    وإلا إذا (r.status !== 'مرفوض') per[k]. فتح++;
  });
  const perRows = كائن. الإدخالات (لكل منها). sort((a, b) = > b[1].الإجمالي - a[1]. المجموع). map(([الاسم، s]) =>
    '<tr><td>${esc(name)}</td><td>${s.total}</td><td>${s.approved}</td><td>${s.open}</td></tr>'). ينضم('');
  const act = [];
 طلبات. slice(). sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)). شريحة (0، 7). forEach(r => {
    const h = r.data. التاريخ || [];
    const last = h[h.الطول - 1];
    إذا (last) act.push('<div class="tl-item"><span class="tl-dot"></span><div><b>${esc(last.action)}</b><small>${esc(r.contractorName)} — ${fmtDate(last.at)}</small></div></div>');
  });
  عودة `
 <class القسم="stats-grid">
    ${statCard('إجمالي الطلبات'، طلبات.الطول، '')}
    ${statCard('بانتظار الفحص المختبري', c.new, '')}
    ${statCard('بانتظار المعاينة الميدانية'، c.lab_done، 'فيروز')}
    ${statCard('بانتظار الاعتماد', c.inspected, 'sage')}
    ${statCard('معتمدة'، معتمد من الحصانة، 'موافق')}
    ${statCard('مرفوضة'، c.مرفوضة، 'لا')}
 </قسم>
  <section class="card">
    <h2 class="card-title">حسب نوع الطلب</h2>
    <div class="chips">
 <span class="chip">فحص مراحل إعادة الطبقات: <b>${t.repatch}</b></span>
 <span class="chip">الاستلام النهائي لتصاريح الحفر: <b>${t.excavation}</b></span>
    </div>
 </قسم>
  <section class="card">
    <h2 class="card-title">ملخص المعاملات حسب المقاول</h2>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>المقاول</th><th>إجمالي الطلبات</th><th>معتمدة</th><th>قيد المتابعة</th></tr></thead>
 <tbody>${perRows || '<tr><td colspan="4" class="muted">لا توجد طلبات بعد</td></tr>'}</tbody>
    </table></div>
 </قسم>
  <section class="card">
    <h2 class="card-title">آخر التحركات</h2>
 <div class="timeline">${act.join('') || '<span class="muted">لا توجد تحركات بعد</span>'}</div>
 </قسم>';
}

/* ---------------------- لوحة المشرف: كل الطلبات ---------------------- */
عرض الدالالكل () {
  عودة `
  <section class="card">
    <h2 class="card-title">جميع الطلبات</h2>
    <div class="filter-bar">
      <select id="f-status">
 <قيمة الاختيار="">كل الحالات</option>
        ${الموضوع. الإدخالات (الحالة). map([k, v]) => '<قيمة الخيار="${k}">${v.label}</option>'). ينضم('')}
      </select>
 <input id="f-search" type="text" placeholder="بحث باسم المقاول أو رقم التصريح...">
    </div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>المقاول</th><th>نوع الطلب</th><th>التصريح</th><th>الموقع</th><th>الحالة</th><th>التاريخ</th><th></th></tr></thead>
      <tbody id="all-body"></tbody>
    </table></div>
 </قسم>';
}

/* ------------------------- ربط أحداث العرض --------------------------- */
ربط الدالة عرض() {
  $$('#view [data-open]'). forEach(b => b.onclick = () => openRequest(b.dataset.فتح));

  إذا (الجلسة.الدور === 'المقاول' &&CurrentTab === 'جديد') {
    const form = $('#req-form');
    إذا (الشكل) {
 شكل. innerHTML = formFields(($('input[name="req-type"]:checked') || {}). القيمة || 'إعادة الترقية');
      $$('input[name="req-type"]'). forEach(r => r.onchange = () => {
        const = $('input[name="req-type"]:checked'). القيمة;
 شكل. innerHTML = formFields(t);
      });
 شكل. onsubmit = submit Request;
    }
  }

  إذا (الجلسة.الدور === 'المشرف' &&CurrentTab === 'الكل') {
    const fill = () = > {
      const st = $('حالة #f'). القيمة;
      const q = ($('بحث #f').القيمة || ''). الترطيب();
      قائمة const = الطلبات. filter(r =>
 (!st || r.status === st) &&
 (!q || (r.contractorName || ''). includes(q) || (r.data. تصريح لا || ''). includes(q)));
      $('#all-body'). innerHTML = list. خريطة (r => `
        <tr>
 <td>${esc(r.contractorName)}</td>
 <td>${TYPES[r.type]}</td>
 <td>${esc(r.data.تصريح لا || '—')}</TD>
 <td>${esc(r.data.المنطقة || '')}${r.data.ستريت؟ ' — ' + esc(r.data.street) : ''}</TD>
 <td><span class="badge ${STATUS[r.status].cls}">${STATUS[r.status].label}</span></td>
 <td>${fmtDate(r.createdAt)}</td>
 <td><button type="button" class="btn ghost sm-btn" data-open="${r.id}">عرض</button></td>
 </tr>'). انضمام('') || '<tr><td colspan="7" class="muted">لا توجد نتائج مطابقة</td></tr>';
      $$('#all-body [data-open]'). forEach(b => b.onclick = () => openRequest(b.dataset.فتح));
    };
    $('حالة #f'). onchange = تعبئة;
    $('#f-search'). oninput = تعبئة;
    ملء();
  }
}

/* --------------------- نافذة التفاصيل والإجراءات --------------------- */
الدالة actionFormHtml(r) {
  إذا (الجلسة.الدور === 'المختبر' && R.الحالة === 'جديد') {
    عودة `
    <form id="act-form" class="subcard">
      <h4>إدخال نتائج الفحص المختبري</h4>
      <div class="form-grid">
 <div class="field"><label>الاختبارات المنفذة *</label><input name="tests" required placeholred="مثال: الكثافة، العمق، النعومة"></div>
        <div class="field"><label>النتيجة *</label>
 <مطلوب اختيار الاسم="النتائج">
            <option value="pass">ناجح / مطابق</option>
            <option value="fail">غير مطابق</option>
          </select></div>
 <div class="field"><label>الفني المسؤول *</label><input name="tech" مطلوب></div>
 <div class="field"><label>تاريخ الفحص *</label><input name="date" type="date" value="${today()}" مطلوب></div>
        <div class="field full"><label>تفاصيل القيم والمقاييس</label><textarea name="values" rows="2" placeholder="قيم الاختبارات ومقارنتها بالمواصفات"></textarea></div>
        <div class="field full"><label>ملاحظات المختبر</label><textarea name="notes" rows="2"></textarea></div>
      </div>
      <div class="form-actions"><button class="btn primary" type="submit">حفظ النتيجة وإرسالها للمعاينة</button></div>
 </النموذج>';
  }
  إذا (الجلسة.الدور === 'المفتش' && r.الحالة === 'lab_done') {
    عودة `
    <form id="act-form" class="subcard">
      <h4>تقرير المتابعة الميدانية</h4>
      ${r.data. lab & r.data. لابرادور. النتيجة === 'فشل' ؟ '<p class="warn-note">تنبيه: نتيجة الفحص المختبري غير مطابقة.</p>' : ''}
      <div class="form-grid">
        <div class="field"><label>حالة الموقع *</label>
 <اختيار الاسم="شرط" مطلوب>
            <option>مطابق للمواصفات</option>
            <option>مطابق مع ملاحظات بسيطة</option>
            <option>يحتاج إعادة تنفيذ</option>
          </select></div>
 <div class="field"><label>تاريخ المعاينة *</label><input name="date" type="date" value="${today()}" مطلوب></div>
        <div class="field full"><label>الملاحظات الميدانية *</label><textarea name="notes" rows="3" required placeholder="وصف حالة الموقع والملاحظات"></textarea></div>
      </div>
      <div class="form-actions"><button class="btn primary" type="submit">حفظ التقرير وإرساله للاعتماد</button></div>
 </النموذج>';
  }
  إذا (الجلسة.الدور === 'المشرف' && r.status !== 'معتمد' && r.status !== 'مرفوض') {
    عودة `
    <form id="act-form" class="subcard">
      <h4>قرار المشرف</h4>
      ${r.status !== 'تم التفتيش' ؟ '<p class="warn-note">تنبيه: لم تكتمل بعد مرحلة المختبر أو المعاينة الميدانية لهذا الطلب.</p>' : ''}
      <div class="form-grid">
        <div class="field"><label>القرار *</label>
 <select name="decision" مطلوب>
            <option value="approve">اعتماد الطلب</option>
            <option value="reject">رفض الطلب</option>
          </select></div>
        <div class="field full"><label>تعليق المشرف</label><textarea name="comment" rows="2"></textarea></div>
      </div>
      <div class="form-actions"><button class="btn primary" type="submit">تسجيل القرار</button></div>
 </النموذج>';
  }
  عودة '';
}

تفصيل الدالة Html(r) {
  const st = STATUS[r.status] || {};
  const d = r.data;
  const rows = أزواج = > أزواج. filter(p = > p[1]). map([k, v]) => '<div class="kv"><span>${k}</span><b>${v}</b></div>'). ينضم('');
  const basic = الصفوف([
    ['اسم المقاول', esc(r.contractorName)],
    ['نوع الطلب'، TYPES[r.type]]،
    ['رقم تصريح الحفر (بلدي)', esc(d.permitNo)],
    ['تاريخ التصريح', esc(d.permitDate)],
    ['الحي / المنطقة'، esc(d.district)],
    ['اسم الشارع', esc(d.street)]
  ]);
  const extra = r.type === 'repatch'
 ? صفوف([
        ['المرحلة المطلوب فحصها', esc(d.layer)],
        ['تاريخ تنفيذ الطبقة', esc(d.execDate)],
        ['الخلطة / المواد'، esc(d.materials))]
      ])
 : الصفوف([
        ['طول الحفر (م)'، esc(d.length)],
        ['عرض الحفر (م)', esc(d.width)],
        ['تاريخ الانتهاء من الأعمال', esc(d.finishDate)],
        ['إعادة الرصف والتنظيف', esc(d.restore)]
      ]);
  المختبر التابع = d.lab ؟ `
    <div class="subcard">
      <h4>نتائج الفحص المختبري</h4>
      <div class="kv-grid">${rows([
        ['النتيجة', '<span class="${d.lab.النتيجة === 'النجاح' ؟ 'txt-ok' : 'txt-no'}">${d.lab.النتيجة === 'النجاح' ؟ 'ناجح / مطابق' : 'غير مطابق'}</span>'],
        ['الاختبارات'، esc(d.lab.اختبارات)]،
        ['الفني المسؤول', esc(d.lab.تقني)]،
        ['تاريخ الفحص', esc(d.lab.التاريخ)]،
        ['تفاصيل القيم', esc(d.lab.القيم)]،
        ['ملاحظات المختبر'، esc(d.lab.ملاحظات)]
      ])}</div>
 </div>' : '';
  const insp = d. التفتيش؟ `
    <div class="subcard">
      <h4>تقرير المتابعة الميدانية</h4>
      <div class="kv-grid">${rows([
        ['حالة الموقع', esc(d.check.شرط)]،
        ['المراقب', esc(d. التفتيش.بواسطة)]،
        ['تاريخ المعاينة'، esc(د. التفتيش.التاريخ)]،
        ['الملاحظات الميدانية'، esc(d. التفتيش.ملاحظات)]
      ])}</div>
 </div>' : '';
  const dec = d.قرار؟ `
    <div class="subcard">
      <h4>قرار المشرف</h4>
      <div class="kv-grid">${rows([
        ['القرار', '<span class="${d.decision.القرار === 'موافقة'؟ 'txt-ok' : 'txt-no'}">${d.decision.القرار === 'موافقة'؟ 'معتمد' : 'مرفوض'}</span>'],
        ['المشرف'، esc(d.قرار.بواسطة)]،
        ['التاريخ', fmtDate(d.قرار.at)]،
        ['التعليق'، ESC (د. قرار.تعليق)]
      ])}</div>
 </div>' : '';
  التاريخ التابع = (d.history || []). slice(). reverse(). map(h => `
    <div class="tl-item"><span class="tl-dot"></span>
 <div><b>${esc(h.action)}</b><small>${esc(h.by)} — ${fmtDate(h.at)}</small>${h.note ? '<p>${esc(h.note)}</p>' : ''}</div>
 </div>'). ينضم('');
  const attUrl = attachmentUrl(r);
  const att = attUrl
 ? '<a class="btn ghost sm-btn" href="${attUrl}" target="_blank" rel="noopener">عرض مرفق التصريح${r.attachmentName ? ' — ' + esc(r.attachmentName) : ''}</a>'
 : (r.attachmentName ? '<span class="muted">مرفق: ${esc(r.attachmentName)}</span>' : '<span class="muted">لا يوجد مرفق</span>');
  عودة `
    <div class="status-line">
 <span class="badge ${st.cls}">${st.label}</span>
 <span class="muted">أُرسل في ${fmtDate(r.createdAt)}</span>
    </div>
    <div class="kv-grid">${basic}${extra}</div>
    ${د. ملاحظات؟ '<div class="subcard"><h4>ملاحظات المقاول</h4><p>${esc(d.notes)}</p></div>' : ''}
    ${lab}${insp}${dec}
    <div class="subcard"><h4>مرفق تصريح الحفر (بلدي)</h4>${att}</div>
    <div class="subcard"><h4>سجل الحالة</h4><div class="timeline">${hist || '<span class="muted">لا توجد تحركات بعد</span>'}</div></div>
    ${actionFormHtml(r)}
 <div class="form-actions"><button id="print-btn" class="btn primary" type="button">طباعة النموذج</button></div>';
}

دالة openRequest(id) {
  const r = الطلبات. find(x => x.id === id);
  إذا (!r) أعدت;
  $('#modal-title'). textContent = 'تفاصيل الطلب — ' + TYPES[r.type];
  $('#modal-body'). innerHTML = detailHtml(r);
  $('#modal'). classList. إزالة ('مخفي');
  $('#print-btn'). onclick = () = > buildPrint(r);
  const af = $('#act-form');
  إذا (af) af. onsubmit = e = > {
 e.preveredefault();
    const fd = new FormData(af);
    إذا (الجلسة.role === 'lab') saveLab(r, fd);
    else إذا (جلسة.الدور === 'المفتش') saveInspection(r, fd);
    else إذا (جلسة.role === 'المشرف') saveDecision(r, fd);
  };
}

دالة async saveLab(r, fd) {
  بيانات const = { ... r.data };
 البيانات. مختبر = {
    الفحوصات: FD. get('tests') || ''، النتيجة: fd. get('results') || 'مرر'، التقني: FD. get('تقنية') || ''،
    التاريخ: التاريخ الديمقراطي. get('date') || ''، القيم: fd. get('values') || ''، ملاحظات: fd. get('notes') || ''
  };
 البيانات. التاريخ = [... (r.data. التاريخ || []), {
    في: nowISO()، بواسطة: الجلسة. الاسم، الإجراء: 'إدخال نتيجة الفحص المختبري',
    ملاحظة: البيانات. لابرادور. النتيجة === 'النجاح' ؟ 'النتيجة ناجحة / مطابقة' : 'النتيجة غير مطابقة'
  }];
  حاول {
    انتظر المتجر. updateRequest(r.id, { status: 'lab_done', data: JSON.stringify(data) });
    $('#modal'). classList. add('مخفي');
    toast('تم حفظ نتيجة الفحص المختبري وإرسال الطلب للمعاينة الميدانية');
    عرض العرض();
  } catch (e) { toast('تعذر الحفظ: ' + e.message, false); }
}

دالة async saveInspection(r, fd) {
  بيانات const = { ... r.data };
 البيانات. تفتيش = {
    الحالة: FD. get('condition') || ''، بواسطة: الجلسة. الاسم،
    التاريخ: التاريخ الديمقراطي. get('date') || ''، ملاحظات: fd. get('notes') || ''
  };
 البيانات. التاريخ = [... (r.data. التاريخ || []), {
    في: nowISO()، بواسطة: الجلسة. الاسم، الإجراء: 'إضافة تقرير المتابعة الميدانية'، ملاحظة: البيانات. التفتيش. الحالة
  }];
  حاول {
    انتظر المتجر. updateRequest(r.id, { status: 'inspected', data: JSON.stringify(data) });
    $('#modal'). classList. add('مخفي');
    toast('تم حفظ تقرير المعاينة الميدانية وإرسال الطلب لاعتماد المشرف');
    عرض العرض();
  } catch (e) { toast('تعذر الحفظ: ' + e.message, false); }
}

دالة async saveDecision(r, fd) {
  قرار const = FD. get('قرار') || 'موافقة';
  بيانات const = { ... r.data };
 البيانات. القرار = { القرار، التعليق: FD.get('comment') || ''، بواسطة: الجلسة. الاسم، في: nowISO() };
 البيانات. التاريخ = [... (r.data. التاريخ || []), {
    في: nowISO()، بواسطة: الجلسة. الاسم،
    الإجراء: القرار === 'موافقة'؟ 'اعتماد الطلب من المشرف' : 'رفض الطلب من المشرف',
    ملاحظة: FD. get('comment') || ''
  }];
  حاول {
    انتظر المتجر. updateRequest(r.id, { status: decision === 'موافقة' ؟ 'معتمد' : 'مرفوض'، البيانات: JSON. stringify(data) });
    $('#modal'). classList. add('مخفي');
    toast(قرار === 'موافق'؟ 'تم اعتماد الطلب' : 'تم رفض الطلب');
    عرض العرض();
  } catch (e) { toast('تعذر الحفظ: ' + e.message, false); }
}

/* ----------------------------- الطباعة ------------------------------- */
الدالة buildPrint(r) {
  const d = r.data;
  خلية التأثير = (k, v) => '<tr><th>${k}</th><td>${esc(v) || '—'}</td></tr>';
  const labRows = d.lab ؟ `
 <tr><th>نتيجة الفحص المختبري</th><td colspan="3"><b>${d.lab.النتيجة === 'النجاح' ؟ 'ناجح / مطابق' : 'غير مطابق'}</b> — الاختبارات: ${esc(d.lab.اختبارات)}</TD></TR>
 <tr><th>الفني المسؤول</th><td>${esc(d.lab.tech)}</td><th>تاريخ الفحص</th><td>${esc(d.lab.date)}</td></tr>
 <tr><th>تفاصيل القيم</th><td colspan="3">${esc(d.lab.values)}</td></tr>
 <tr><th>ملاحظات المختبر</th><td colspan="3">${esc(d.lab.ملاحظات)}</td></tr>' : '';
  const inspRows = d.check؟ `
 <tr><th>حالة الموقع (المعاينة)</th><td>${esc(d.check).شرط)}</td><th>تاريخ المعاينة</th><td>${esc(d.check).date)}</td></tr>
 <tr><th>المراقب الميداني</th><td>${esc(d.check.بواسطة)}</td><th></th><td></td></tr>
 <tr><th>الملاحظات الميدانية</th><td colspan="3">${esc(d.inspection.ملاحظات)}</td></tr>' : '';
  const decRows = d.قرار؟ `
 <tr><th>قرار المشرف</th><td><b>${d.قرار.القرار === 'موافقة'؟ 'معتمد': 'مرفوض'}</b></td><th>المشرف</th><td>${esc(d.decision.بواسطة)}</td></tr>
    <tr><th>تعليق المشرف</th><td colspan="3">${esc(d.decision.comment)}</td></tr>` : '';
  const typeRows = r.type === 'repatch' ? `
    <tr><th>المرحلة المطلوب فحصها</th><td>${esc(d.layer)}</td><th>تاريخ تنفيذ الطبقة</th><td>${esc(d.execDate)}</td></tr>
    <tr><th>الخلطة / المواد</th><td colspan="3">${esc(d.materials)}</td></tr>` : `
    <tr><th>طول الحفر</th><td>${esc(d.length)} م</td><th>عرض الحفر</th><td>${esc(d.width)} م</td></tr>
    <tr><th>تاريخ الانتهاء من الأعمال</th><td>${esc(d.finishDate)}</td><th>إعادة الرصف والتنظيف</th><td>${esc(d.restore)}</td></tr>`;
  $('#print-area').innerHTML = `
  <div class="print-doc">
    <div class="print-head">
      <div class="print-logo"></div>
      <div><h2>منصة وصل</h2><h3>${TYPES[r.type]}</h3></div>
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
 <div>المقاول<br><span>${esc(r.contractorName)}</span><br>التوقيع: .................... </div>
 <div>المختبر<br><span>${d.lab ؟ ESC (D.Lab.تقني) : ''}</span><br>التوقيع: .................... </div>
 <div>المراقب الميداني<br><span>${d.inspection ? ESC (د. التفتيش.بواسطة) : ''}</span><br>التوقيع: .................... </div>
 <div>اعتماد المشرف<br><span>${d.decision ? ESC(د. قرار.بواسطة) : ''}</span><br>التوقيع والختم: .................... </div>
    </div>
 <p class="print-foot">طُبع من منصة وصل في ${fmtDate(nowISO())}</p>
 </div>';
 نافذة. طباعة();
}

/* ------------------------------ البداية ------------------------------ */
seedLocal();
جلسة = readLS(LS.الجلسة، فارغة);

$('#modal-قريب'). onclick = () = > $('#modal'). classList. add('مخفي');
$('#modal'). addEventListener('click', e => { إذا (e.target.id === 'modal') $('#modal'). classList. add('مخفي'); });
$('#logout-btn'). onclick = () => { localStorage.removeItem(LS.الجلسة)؛ الموقع. أعد التحميل(); };

bindLogin();

إذا (جلسة && جلسة.الاسم والجلسة. الدور) enterApp();
