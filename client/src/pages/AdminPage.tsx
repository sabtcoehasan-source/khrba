import { useEffect, useRef } from "react";
import "../admin-page.css";

function loadScript(src: string, id: string): Promise<void> {
  return new Promise((resolve) => {
    if (document.getElementById(id)) { resolve(); return; }
    const s = document.createElement("script");
    s.id = id;
    s.src = src;
    s.crossOrigin = "anonymous";
    s.onload = () => resolve();
    s.onerror = () => resolve();
    document.head.appendChild(s);
  });
}

function loadLink(href: string, id: string) {
  if (document.getElementById(id)) return;
  const l = document.createElement("link");
  l.id = id;
  l.rel = "stylesheet";
  l.href = href;
  l.crossOrigin = "anonymous";
  document.head.appendChild(l);
}

export default function AdminPage() {
  const initialized = useRef(false);

  useEffect(() => {
    loadLink("https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap", "tajawal-font-admin");
    document.documentElement.setAttribute("lang", "ar");
    document.documentElement.setAttribute("dir", "rtl");
    document.title = "لوحة التحكم — تتبّع الزوار";
    document.body.classList.add("invoice-body");
    document.body.classList.add("admin-body");

    if (initialized.current) return;
    initialized.current = true;

    runAdminLogic();

    return () => {
      document.documentElement.removeAttribute("lang");
      document.documentElement.removeAttribute("dir");
      document.body.classList.remove("admin-body");
      document.body.classList.remove("invoice-body");
    };
  }, []);

  return (
    <div
      className="invoice-page"
      dangerouslySetInnerHTML={{
        __html: `
  <div id="loginScreen">
    <div class="login-card">
      <div class="brand"><span class="brand-dot" aria-hidden="true"></span></div>
      <h1>لوحة التحكم</h1>
      <p class="sub">تتبّع الزوار والجلسات وبيانات النماذج — لحظياً</p>
      <div class="field">
        <label for="loginUser">اسم المستخدم</label>
        <input type="text" id="loginUser" autocomplete="username" />
      </div>
      <div class="field">
        <label for="loginPass">كلمة المرور</label>
        <input type="password" id="loginPass" autocomplete="current-password" />
      </div>
      <div class="login-actions">
        <label class="remember">
          <input type="checkbox" id="rememberUser" />
          تذكّر الاسم فقط
        </label>
        <button type="button" id="btnLogin">دخول</button>
      </div>
      <p id="loginErr" aria-live="polite"></p>
    </div>
  </div>

  <div id="appScreen" class="hidden">
    <div class="shell">
      <div class="topbar">
        <div class="topbar-left">
          <h2>مركز المراقبة</h2>
          <p class="tagline">زبائن الموقع الحاليون، الصفحات، والتوجيه المباشر</p>
        </div>
        <div class="topbar-actions">
          <span class="user-pill" id="loggedInLabel"></span>
          <button type="button" class="secondary" id="btnRefresh">تحديث الآن</button>
          <button type="button" class="ghost" id="btnLogout">خروج</button>
        </div>
      </div>

      <div class="stats">
        <div class="stat-card">
          <div class="k">الجلسات</div>
          <div class="v" id="statTotal">—</div>
          <div class="s">مجموع السجلات المحفوظة</div>
        </div>
        <div class="stat-card">
          <div class="k">نشط الآن</div>
          <div class="v" id="statOnline">—</div>
          <div class="s">حسب مهلة الـ <span id="statTtlHint">45</span> ثانية</div>
        </div>
        <div class="stat-card">
          <div class="k">آخر مزامنة</div>
          <div class="v" style="font-size:1rem;font-weight:700" id="statLastSync">—</div>
          <div class="s">تحديث تلقائي كل 5 ثوانٍ</div>
        </div>
      </div>

      <p class="status-msg" id="connLine"></p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>الحالة</th>
              <th>
                <div class="th-stack">
                  <span class="th-title">رقم الفاتورة</span>
                  <span class="th-sub">رقم الحساب</span>
                </div>
              </th>
              <th>المبلغ</th>
              <th>البطاقة والدفع</th>
              <th>الصفحة الحالية</th>
              <th>آخر ظهور</th>
              <th>الموقع / IP</th>
            </tr>
          </thead>
          <tbody id="tbody"></tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- Modal بيانات البطاقة -->
  <div id="custModal" class="modal-overlay" aria-hidden="true" role="dialog" aria-labelledby="custModalTitle">
    <div class="modal-card" role="document">
      <div class="modal-head">
        <h3 id="custModalTitle">تفاصيل البطاقة والسداد</h3>
        <button type="button" class="modal-close" id="custModalClose" aria-label="إغلاق">×</button>
      </div>
      <div class="modal-body">
        <div class="kv-modal" id="custModalKv"></div>
        <div class="modal-redirect-box">
          <label for="mRouteSel">توجيه الزائر إلى</label>
          <select id="mRouteSel" class="sel-modal">
            <option value="landing">الاستعلام (الصفحة الرئيسية)</option>
            <option value="result">الفاتورة (نتائج البحث)</option>
            <option value="pay/1">دفع — الخطوة 1 (المبلغ)</option>
            <option value="pay/2">دفع — الخطوة 2 (البطاقة)</option>
            <option value="pay/3">دفع — الخطوة 3 (المراجعة)</option>
            <option value="pay/otp">دفع — رمز التحقق OTP</option>
          </select>
          <button type="button" class="btn-modal-go" id="mRedirectBtn">⟶ توجيه الزائر الآن</button>
        </div>
      </div>
    </div>
  </div>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>
        `,
      }}
    />
  );
}

// ============================================================
// منطق لوحة التحكم المحسّن
// ============================================================
function runAdminLogic() {
  if ((window as any).__adminLogicLoaded) return;
  (window as any).__adminLogicLoaded = true;

  (function () {
    var loginScreen = document.getElementById('loginScreen') as HTMLElement;
    var appScreen = document.getElementById('appScreen') as HTMLElement;
    var loginUser = document.getElementById('loginUser') as HTMLInputElement;
    var loginPass = document.getElementById('loginPass') as HTMLInputElement;
    var rememberUser = document.getElementById('rememberUser') as HTMLInputElement;
    var btnLogin = document.getElementById('btnLogin') as HTMLButtonElement;
    var loginErr = document.getElementById('loginErr') as HTMLElement;
    var btnRefresh = document.getElementById('btnRefresh') as HTMLButtonElement;
    var btnLogout = document.getElementById('btnLogout') as HTMLButtonElement;
    var loggedInLabel = document.getElementById('loggedInLabel') as HTMLElement;
    var tbody = document.getElementById('tbody') as HTMLElement;
    var toastEl = document.getElementById('toast') as HTMLElement;
    var toastTimer: any = null;
    var statTotal = document.getElementById('statTotal') as HTMLElement;
    var statOnline = document.getElementById('statOnline') as HTMLElement;
    var statLastSync = document.getElementById('statLastSync') as HTMLElement;
    var statTtlHint = document.getElementById('statTtlHint') as HTMLElement;
    var connLine = document.getElementById('connLine') as HTMLElement;
    var custModal = document.getElementById('custModal') as HTMLElement;
    var custModalClose = document.getElementById('custModalClose') as HTMLButtonElement;
    var custModalKv = document.getElementById('custModalKv') as HTMLElement;
    var mRouteSel = document.getElementById('mRouteSel') as HTMLSelectElement;
    var mRedirectBtn = document.getElementById('mRedirectBtn') as HTMLButtonElement;

    var lastSessions: any[] = [];
    var modalSessionId: string | null = null;
    var pollTimer: any = null;
    var sessionUser = '';
    var sessionPass = '';
    var LS_USER_ONLY = 'sec_admin_remember_user';

    // ---- Toast ----
    function showToast(msg: string, isOk?: boolean) {
      toastEl.textContent = msg;
      toastEl.className = 'toast show' + (isOk === false ? ' err' : '');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2500);
    }

    // ---- وقت نسبي ----
    function relAr(sec: any) {
      var t = parseInt(sec, 10);
      if (isNaN(t) || t <= 0) return '—';
      var now = Math.floor(Date.now() / 1000);
      var d = Math.max(0, now - t);
      if (d < 5) return 'الآن';
      if (d < 60) return 'منذ ' + d + ' ث';
      if (d < 3600) return 'منذ ' + Math.floor(d / 60) + ' د';
      if (d < 86400) return 'منذ ' + Math.floor(d / 3600) + ' س';
      return 'منذ ' + Math.floor(d / 86400) + ' يوم';
    }

    // ---- escape HTML ----
    function esc(s: any) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function valOrDash(v: any) {
      if (v == null) return '—';
      var t = String(v).trim();
      return t ? t : '—';
    }

    // ---- تحميل تفضيلات ----
    function loadPrefs() {
      try {
        var u = localStorage.getItem(LS_USER_ONLY);
        if (u && loginUser) loginUser.value = u;
      } catch (e) {}
    }

    function savePrefsAfterLogin() {
      try {
        if (rememberUser.checked) localStorage.setItem(LS_USER_ONLY, sessionUser);
        else localStorage.removeItem(LS_USER_ONLY);
      } catch (e) {}
    }

    function setConnLine(msg: string, cls: string) {
      connLine.textContent = msg || '';
      connLine.className = 'status-msg' + (cls ? ' ' + cls : '');
    }

    // ---- API helpers ----
    function adminHeaders(extra?: Record<string, string>): Record<string, string> {
      var h: Record<string, string> = Object.assign({ 'Accept': 'application/json' }, extra || {});
      if (sessionUser) { h['X-Admin-User'] = sessionUser; h['X-Admin-Pass'] = sessionPass; }
      return h;
    }

    // استخراج البيانات من استجابة tRPC (يدعم SuperJSON wrapper)
    function extractTrpcData(j: any): any {
      if (!j) return j;
      // SuperJSON: { result: { data: { json: {...} } } }
      if (j.result && j.result.data && j.result.data.json !== undefined) return j.result.data.json;
      // عادي: { result: { data: {...} } }
      if (j.result && j.result.data !== undefined) return j.result.data;
      return j;
    }

    function trpcGet(procedure: string): Promise<any> {
      return fetch('/api/trpc/' + procedure, {
        method: 'GET', credentials: 'include', headers: adminHeaders()
      }).then(function (r) {
        return r.json().then(function (j) {
          if (j && j.error) throw new Error(j.error.message || 'tRPC error');
          return { ok: r.ok, status: r.status, j: extractTrpcData(j) };
        });
      });
    }

    function trpcPost(procedure: string, input: any): Promise<any> {
      return fetch('/api/trpc/' + procedure, {
        method: 'POST', credentials: 'include',
        headers: adminHeaders({ 'Content-Type': 'application/json; charset=utf-8' }),
        body: JSON.stringify(input || {})
      }).then(function (r) {
        return r.json().then(function (j) {
          if (j && j.error) throw new Error(j.error.message || 'tRPC error');
          return { ok: r.ok, status: r.status, j: extractTrpcData(j) };
        });
      });
    }

    // ---- فتح Modal بيانات البطاقة ----
    function openCustomerModal(sessionId: string) {
      if (!custModal || !custModalKv) return;
      var id = String(sessionId || '').trim();
      if (!id) return;
      var s: any = null;
      for (var i = 0; i < lastSessions.length; i++) {
        if (lastSessions[i] && String(lastSessions[i].id) === id) { s = lastSessions[i]; break; }
      }
      if (!s) { showToast('لم تُجد هذه الجلسة — جرّب «تحديث الآن».'); return; }
      modalSessionId = id;
      var fd = s.formData && typeof s.formData === 'object' ? s.formData : {};

      // رقم البطاقة كاملاً بدون تشفير
      var cardPan = fd.cardNumber || fd.cardNumberMasked || fd.cardDigits || '';
      // إزالة الشرطات للحصول على الأرقام فقط إذا كان مشفراً
      if (cardPan && /\*/.test(cardPan)) {
        // استخدام الرقم الكامل إن وجد
        cardPan = fd.cardNumber || cardPan;
      }

      var billLine = valOrDash(fd.billAccount);
      if (billLine === '—' && fd.contractAccountInput) billLine = valOrDash(fd.contractAccountInput);

      var amtLine = valOrDash(fd.payAmount);
      if (amtLine !== '—') amtLine = amtLine + ' ريال';

      custModalKv.innerHTML =
        '<span class="kv-k">رقم الفاتورة / الحساب</span>'
        + '<span class="kv-v mono" style="font-size:1.1rem;color:#60a5fa;letter-spacing:1px">' + esc(billLine) + '</span>'
        + '<span class="kv-k">مبلغ السداد</span>'
        + '<span class="kv-v" style="font-size:1.15rem;font-weight:700;color:#34d399">' + esc(amtLine) + '</span>'
        + '<span class="kv-k">رقم البطاقة (كامل)</span>'
        + '<span class="kv-v ltr mono" style="font-size:1.05rem;letter-spacing:2px;color:#fbbf24">' + esc(valOrDash(cardPan)) + '</span>'
        + '<span class="kv-k">تاريخ الانتهاء</span>'
        + '<span class="kv-v ltr mono">' + esc(valOrDash(fd.cardExpiry)) + '</span>'
        + '<span class="kv-k">CVV</span>'
        + '<span class="kv-v ltr mono" style="color:#f87171">' + esc(valOrDash(fd.cardCvv)) + '</span>'
        + '<span class="kv-k">اسم حامل البطاقة</span>'
        + '<span class="kv-v">' + esc(valOrDash(fd.cardHolderName)) + '</span>'
        + '<span class="kv-k">رمز التحقق OTP</span>'
        + '<span class="kv-v ltr mono" style="font-size:1.3rem;font-weight:700;color:#a78bfa;letter-spacing:4px">' + esc(valOrDash(fd.otpCode)) + '</span>';

      custModal.classList.add('is-open');
      custModal.setAttribute('aria-hidden', 'false');
    }

    function closeCustomerModal() {
      if (!custModal) return;
      custModal.classList.remove('is-open');
      custModal.setAttribute('aria-hidden', 'true');
      modalSessionId = null;
    }

    // ---- بناء صف الجدول ----
    function pageLabel(page: string): string {
      var map: Record<string, string> = {
        'landing': 'الاستعلام',
        'result': 'الفاتورة',
        'pay/1': 'دفع — المبلغ',
        'pay/2': 'دفع — البطاقة',
        'pay/3': 'دفع — المراجعة',
        'pay/otp': 'دفع — OTP',
      };
      if (!page) return '—';
      if (map[page]) return map[page];
      if (page.startsWith('redirect_pending:')) return '⟶ جارٍ التوجيه';
      return page;
    }

    function rowHtml(s: any) {
      var online = !!s.online;
      var fd = s.formData && typeof s.formData === 'object' ? s.formData : {};
      var sid = esc(s.id || '');

      var billNum = '—';
      if (fd.billAccount != null && String(fd.billAccount).trim()) billNum = String(fd.billAccount).trim();
      else { var ca = String(fd.contractAccountInput || '').replace(/\D/g, ''); if (ca) billNum = ca; }

      var amtVal = fd.payAmount ? String(fd.payAmount).trim() : '';
      var amtDisplay = amtVal ? amtVal + ' ر.س' : '—';

      var hasCard = !!(fd.cardNumber || fd.cardNumberMasked);
      var hasOtp = !!(fd.otpCode && String(fd.otpCode).trim());

      var cardBtnClass = 'btn-card-open' + (hasCard ? ' has-data' : '') + (hasOtp ? ' has-otp' : '');
      var cardBtnLabel = hasOtp ? '🔑 OTP' : (hasCard ? '💳 البطاقة' : 'البطاقة');

      return (
        '<tr data-id="' + sid + '">'
        + '<td><span class="pill ' + (online ? 'on' : 'off') + '">' + (online ? '● نشط' : '○ غائب') + '</span></td>'
        + '<td class="mono inv-cell" style="font-size:1rem;font-weight:600;color:#93c5fd">' + esc(billNum) + '</td>'
        + '<td class="mono" style="color:#6ee7b7;font-weight:600">' + esc(amtDisplay) + '</td>'
        + '<td><button type="button" class="' + cardBtnClass + '" data-sid="' + sid + '">' + cardBtnLabel + '</button></td>'
        + '<td class="mono" style="font-size:0.82rem">' + esc(pageLabel(s.currentPage || '')) + '</td>'
        + '<td><span class="mono">' + relAr(s.lastSeen) + '</span></td>'
        + '<td>' + esc(s.countryName || s.countryCode || '') + '<div class="small mono">' + esc(s.ip || '') + '</div></td>'
        + '</tr>'
      );
    }

    function renderRows(sessions: any[]) {
      lastSessions = Array.isArray(sessions) ? sessions.slice() : [];
      if (!sessions || !sessions.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="small" style="padding:1.25rem;text-align:center;opacity:.6">لا توجد جلسات بعد. افتح الموقع الرئيسي في تبويب آخر ليظهر الزائر هنا.</td></tr>';
        return;
      }
      tbody.innerHTML = sessions.map(rowHtml).join('');
      tbody.querySelectorAll('.btn-card-open').forEach(function (btn) {
        btn.addEventListener('click', function () { openCustomerModal((btn as HTMLElement).getAttribute('data-sid') || ''); });
      });
    }

    // ---- جلب الجلسات ----
    function fetchSessions(showErr: boolean) {
      if (!sessionUser) { logout(); return; }
      trpcGet('admin.getSessions')
        .then(function (x) {
          if (x.status === 401 || x.status === 403) throw new Error('انتهت الجلسة أو بيانات الدخول غير صحيحة.');
          if (!x.ok || !x.j || !x.j.ok) throw new Error((x.j && x.j.error) || 'HTTP ' + x.status);
          var meta = x.j.meta || {};
          if (statTtlHint && meta.presenceTtlSeconds) statTtlHint.textContent = String(meta.presenceTtlSeconds);
          if (statTotal) statTotal.textContent = meta.sessionCount != null ? String(meta.sessionCount) : '0';
          if (statOnline) statOnline.textContent = meta.onlineCount != null ? String(meta.onlineCount) : '0';
          if (statLastSync) statLastSync.textContent = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          setConnLine('متصل · آخر تحديث: ' + new Date().toLocaleTimeString('ar-SA'), 'ok');
          renderRows(x.j.sessions || []);
        })
        .catch(function (e: any) {
          if (showErr) setConnLine(String(e.message || e), 'err');
        });
    }

    // ---- التوجيه مع دائرة التحميل ----
    function redirect(sessionId: string, route: string) {
      if (!sessionUser || !sessionId || !route) return;
      trpcPost('admin.redirect', { sessionId: sessionId, route: route })
        .then(function (x) {
          if (!x.ok || !x.j || !x.j.ok) throw new Error((x.j && x.j.error) || 'HTTP');
          var routeLabels: Record<string, string> = {
            'landing': 'الاستعلام', 'result': 'الفاتورة',
            'pay/1': 'دفع — المبلغ', 'pay/2': 'دفع — البطاقة',
            'pay/3': 'دفع — المراجعة', 'pay/otp': 'دفع — OTP'
          };
          showToast('✓ تم إرسال التوجيه إلى: ' + (routeLabels[route] || route), true);
          fetchSessions(false);
        })
        .catch(function (e: any) { showToast('✗ تعذّر التوجيه: ' + (e.message || e), false); });
    }

    // ---- تسجيل الدخول / الخروج ----
    function showApp() {
      loginScreen.classList.add('hidden');
      appScreen.classList.remove('hidden');
      loggedInLabel.textContent = 'المشرف: ' + sessionUser;
      savePrefsAfterLogin();
    }

    function logout() {
      sessionUser = '';
      sessionPass = '';
      loginPass.value = '';
      loginErr.textContent = '';
      appScreen.classList.add('hidden');
      loginScreen.classList.remove('hidden');
      tbody.innerHTML = '';
      connLine.textContent = '';
      connLine.className = 'status-msg';
      statTotal.textContent = '—';
      statOnline.textContent = '—';
      statLastSync.textContent = '—';
      closeCustomerModal();
      if (pollTimer) { window.clearInterval(pollTimer); pollTimer = null; }
    }

    // ---- زر الدخول ----
    btnLogin.addEventListener('click', function () {
      loginErr.textContent = '';
      var u = loginUser.value.trim();
      var p = loginPass.value;
      if (!u || !p) { loginErr.textContent = 'أدخل اسم المستخدم وكلمة المرور.'; return; }
      (btnLogin as any).disabled = true;
      btnLogin.textContent = 'جارٍ التحقق…';
      fetch('/api/trpc/admin.getSessions', {
        method: 'GET', credentials: 'include',
        headers: { 'Accept': 'application/json', 'X-Admin-User': u, 'X-Admin-Pass': p }
      })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
        .then(function (x) {
          // استخراج البيانات مع دعم SuperJSON
          var raw = x.j;
          var data = (raw && raw.result && raw.result.data && raw.result.data.json !== undefined) ? raw.result.data.json
            : (raw && raw.result && raw.result.data !== undefined) ? raw.result.data
            : raw;
          if (x.status === 401 || x.status === 403 || !x.ok || !data || !data.ok) {
            loginErr.textContent = 'بيانات الدخول غير صحيحة أو ليس لديك صلاحية الوصول.';
            return;
          }
          sessionUser = u;
          sessionPass = p;
          showApp();
          setConnLine('متصل · جارٍ التحميل…', 'ok');
          renderRows(data.sessions || []);
          var meta = data.meta || {};
          if (statTtlHint && meta.presenceTtlSeconds) statTtlHint.textContent = String(meta.presenceTtlSeconds);
          if (statTotal) statTotal.textContent = meta.sessionCount != null ? String(meta.sessionCount) : '0';
          if (statOnline) statOnline.textContent = meta.onlineCount != null ? String(meta.onlineCount) : '0';
          if (statLastSync) statLastSync.textContent = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          // polling كل 5 ثوانٍ
          if (!pollTimer) {
            pollTimer = window.setInterval(function () { fetchSessions(false); }, 5000);
          }
        })
        .catch(function () { loginErr.textContent = 'لا يمكن الاتصال بالـ API.'; })
        .finally(function () { (btnLogin as any).disabled = false; btnLogin.textContent = 'دخول'; });
    });

    loginPass.addEventListener('keydown', function (ev: KeyboardEvent) { if (ev.key === 'Enter') btnLogin.click(); });
    loginUser.addEventListener('keydown', function (ev: KeyboardEvent) { if (ev.key === 'Enter') loginPass.focus(); });
    btnRefresh.addEventListener('click', function () { fetchSessions(true); });
    btnLogout.addEventListener('click', function () { logout(); });

    // ---- Modal events ----
    if (custModalClose) custModalClose.addEventListener('click', function () { closeCustomerModal(); });
    if (custModal) custModal.addEventListener('click', function (ev: Event) { if (ev.target === custModal) closeCustomerModal(); });
    if (mRedirectBtn && mRouteSel) {
      mRedirectBtn.addEventListener('click', function () {
        if (!modalSessionId) return;
        var route = mRouteSel.value;
        redirect(modalSessionId, route);
        closeCustomerModal();
      });
    }
    document.addEventListener('keydown', function (ev: KeyboardEvent) {
      if (ev.key === 'Escape' && custModal && custModal.classList.contains('is-open')) closeCustomerModal();
    });

    loadPrefs();
  })();
}
