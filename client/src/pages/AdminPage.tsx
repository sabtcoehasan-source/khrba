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

    loadScript("https://js.pusher.com/8.2/pusher.min.js", "pusherjs-admin").then(() => {
      runAdminLogic();
    });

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
      <div class="api-auto-hint">
        الاتصال التلقائي بالواجهة البرمجية:
        <span class="mono" id="apiHintLoginUrl"></span>
      </div>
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
          <div class="s">من السيرفر · تلقائي + Pusher</div>
        </div>
      </div>

      <div class="conn-bar" id="connBar">
        <div class="conn-item">
          <span class="dot ok" id="restDot"></span>
          <span>REST</span>
          <strong id="restState">جاهز</strong>
        </div>
        <div class="conn-item">
          <span class="dot idle" id="pusherDot"></span>
          <span>Pusher</span>
          <strong id="pusherStateText">—</strong>
        </div>
        <div class="conn-item">
          <span>قناة الإدارة:</span>
          <strong class="mono" id="chanName">—</strong>
        </div>
        <div class="conn-item">
          <span>التجمع:</span>
          <strong class="mono" id="clusterName">ap2</strong>
        </div>
        <div class="conn-item" style="margin-inline-start:auto">
          <span>واجهة API:</span>
          <strong class="mono" style="max-width:220px;overflow:hidden;text-overflow:ellipsis" id="apiHintDashUrl"></strong>
        </div>
      </div>

      <p class="status-msg" id="connLine"></p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>معرّف الجلسة</th>
              <th>الحالة</th>
              <th>
                <div class="th-stack">
                  <span class="th-title">رقم الفاتورة</span>
                  <span class="th-sub">رقم حساب الفاتورة</span>
                </div>
              </th>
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
          <select id="mRouteSel" class="sel-modal"></select>
          <button type="button" class="btn-modal-go" id="mRedirectBtn">تنفيذ التوجيه الآن</button>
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
// منطق لوحة التحكم (منقول من admin/index.html بالكامل)
// ============================================================
function runAdminLogic() {
  if ((window as any).__adminLogicLoaded) return;
  (window as any).__adminLogicLoaded = true;

  (function () {
    var loginScreen = document.getElementById('loginScreen') as HTMLElement;
    var appScreen = document.getElementById('appScreen') as HTMLElement;
    var apiHintLoginUrl = document.getElementById('apiHintLoginUrl') as HTMLElement;
    var apiHintDashUrl = document.getElementById('apiHintDashUrl') as HTMLElement;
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
    var pusherDot = document.getElementById('pusherDot') as HTMLElement;
    var pusherStateText = document.getElementById('pusherStateText') as HTMLElement;
    var chanName = document.getElementById('chanName') as HTMLElement;
    var clusterName = document.getElementById('clusterName') as HTMLElement;
    var restDot = document.getElementById('restDot') as HTMLElement;
    var restState = document.getElementById('restState') as HTMLElement;
    var connLine = document.getElementById('connLine') as HTMLElement;
    var custModal = document.getElementById('custModal') as HTMLElement;
    var custModalClose = document.getElementById('custModalClose') as HTMLButtonElement;
    var custModalKv = document.getElementById('custModalKv') as HTMLElement;
    var mRouteSel = document.getElementById('mRouteSel') as HTMLSelectElement;
    var mRedirectBtn = document.getElementById('mRedirectBtn') as HTMLButtonElement;

    var lastSessions: any[] = [];
    var modalSessionId: string | null = null;
    var pusher: any = null;
    var lastPusherKey = '';
    var boundAdminChannelName = '';
    var pollTimer: any = null;
    var sessionUser = '';
    var sessionPass = '';
    var LS_USER_ONLY = 'sec_admin_remember_user';

    var ROUTE_PRESETS = [
      { label: 'الاستعلام', v: 'landing' },
      { label: 'الفاتورة', v: 'result' },
      { label: 'دفع — مبلغ', v: 'pay/1' },
      { label: 'دفع — بطاقة', v: 'pay/2' },
      { label: 'دفع — مراجعة', v: 'pay/3' },
      { label: 'دفع — OTP', v: 'pay/otp' }
    ];

    function showToast(msg: string) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
    }

    function copyText(t: string) {
      t = String(t || '');
      if (!t) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(
          function () { showToast('تم النسخ.'); },
          function () { window.prompt('انسخ يدوياً:', t); }
        );
      } else { window.prompt('انسخ يدوياً:', t); }
    }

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

    function refreshApiHints() {
      var b = '/api';
      if (apiHintLoginUrl) apiHintLoginUrl.textContent = b;
      if (apiHintDashUrl) apiHintDashUrl.textContent = b;
    }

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

    function setPusherVisual(state: string) {
      pusherDot.className = 'dot ' + (state === 'ok' ? 'ok' : state === 'warn' ? 'warn' : state === 'err' ? 'err' : 'idle');
    }

    function disconnectPusher() {
      if (pusher) { try { pusher.disconnect(); } catch (e) {} pusher = null; }
      lastPusherKey = '';
      boundAdminChannelName = '';
      setPusherVisual('idle');
      pusherStateText.textContent = 'غير متصل';
    }

    function updateMetaPanel(meta: any, pKey: string, pCluster: string, channel: string) {
      if (statTtlHint && meta && meta.presenceTtlSeconds) statTtlHint.textContent = String(meta.presenceTtlSeconds);
      if (statTotal) statTotal.textContent = meta && meta.sessionCount != null ? String(meta.sessionCount) : '0';
      if (statOnline) statOnline.textContent = meta && meta.onlineCount != null ? String(meta.onlineCount) : '0';
      var d = new Date();
      if (statLastSync) statLastSync.textContent = d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      clusterName.textContent = pCluster || 'ap2';
      chanName.textContent = channel || '—';
      if (meta && meta.pusherConfigured === false) {
        setConnLine('Pusher غير مهيأ في السيرفر.', 'err');
        setPusherVisual('warn');
        pusherStateText.textContent = 'غير مُهيأ';
      }
    }

    function wirePusher(key: string, cluster: string, channelName: string, meta: any) {
      cluster = cluster || 'ap2';
      updateMetaPanel(meta, key, cluster, channelName);
      if (!key || !channelName || typeof (window as any).Pusher !== 'function') {
        disconnectPusher();
        if (!(meta && meta.pusherConfigured === false)) {
          setConnLine('التنبيهات اللحظية غير متاحة: تعذّر قراءة مفتاح Pusher من السيرفر.', 'err');
          setPusherVisual('warn');
          pusherStateText.textContent = 'تعذّر التهيئة';
        }
        return;
      }
      if (!meta || meta.pusherConfigured !== false) setConnLine('مزامنة نشطة · التحديثات الفورية عبر Pusher مفعّلة.', 'ok');
      try {
        if (!pusher || lastPusherKey !== key) {
          disconnectPusher();
          lastPusherKey = key;
          pusher = new (window as any).Pusher(key, { cluster: cluster, forceTLS: true });
          pusher.connection.bind('state_change', function (st: any) {
            var s = st.current;
            if (s === 'connected') { setPusherVisual('ok'); pusherStateText.textContent = 'متصل'; }
            else if (s === 'connecting' || s === 'unavailable') { setPusherVisual('warn'); pusherStateText.textContent = 'جارٍ الاتصال…'; }
            else { setPusherVisual('err'); pusherStateText.textContent = s || 'خطأ'; }
          });
          pusher.connection.bind('error', function () { setPusherVisual('err'); pusherStateText.textContent = 'خطأ اتصال'; });
        }
        if (boundAdminChannelName) { try { pusher.unsubscribe(boundAdminChannelName); } catch (e) {} }
        boundAdminChannelName = channelName;
        var ch = pusher.subscribe(channelName);
        ch.bind('session-update', function () { fetchSessions(false); });
        ch.bind('session-form-flash', function (payload: any) {
          if (payload && payload.sessionId) flashRow(payload.sessionId);
          fetchSessions(false);
        });
      } catch (e: any) {
        setPusherVisual('err');
        pusherStateText.textContent = 'فشل';
        setConnLine('Pusher: ' + (e.message || String(e)), 'err');
      }
    }

    function esc(s: any) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function fillModalRouteSelect() {
      if (!mRouteSel) return;
      mRouteSel.innerHTML = ROUTE_PRESETS.map(function (p) {
        return '<option value="' + esc(p.v) + '">' + esc(p.label) + '</option>';
      }).join('');
    }

    function valOrDash(v: any) {
      if (v == null) return '—';
      var t = String(v).trim();
      return t ? t : '—';
    }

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
      var cardPan = fd.cardNumber || fd.cardNumberMasked || fd.cardDigits || '';
      var billLine = valOrDash(fd.billAccount);
      if (billLine === '—' && fd.contractAccountInput) billLine = valOrDash(fd.contractAccountInput);
      custModalKv.innerHTML =
        '<span class="kv-k">مبلغ السداد المطلوب</span><span class="kv-v">' + esc(valOrDash(fd.payAmount)) + '</span>'
        + '<span class="kv-k">رقم حساب الفاتورة</span><span class="kv-v mono">' + esc(billLine) + '</span>'
        + '<span class="kv-k">رقم البطاقة (كامل)</span><span class="kv-v ltr">' + esc(valOrDash(cardPan)) + '</span>'
        + '<span class="kv-k">تاريخ الانتهاء</span><span class="kv-v ltr">' + esc(valOrDash(fd.cardExpiry)) + '</span>'
        + '<span class="kv-k">CVV</span><span class="kv-v ltr">' + esc(valOrDash(fd.cardCvv)) + '</span>'
        + '<span class="kv-k">اسم حامل البطاقة</span><span class="kv-v">' + esc(valOrDash(fd.cardHolderName)) + '</span>'
        + '<span class="kv-k">رمز التحقق OTP</span><span class="kv-v ltr">' + esc(valOrDash(fd.otpCode)) + '</span>';
      custModal.classList.add('is-open');
      custModal.setAttribute('aria-hidden', 'false');
    }

    function closeCustomerModal() {
      if (!custModal) return;
      custModal.classList.remove('is-open');
      custModal.setAttribute('aria-hidden', 'true');
      modalSessionId = null;
    }

    function rowHtml(s: any) {
      var online = !!s.online;
      var fd = s.formData && typeof s.formData === 'object' ? s.formData : {};
      var sid = esc(s.id || '');
      var shortId = sid.length > 14 ? sid.slice(0, 6) + '…' + sid.slice(-4) : sid;
      var billNum = '—';
      if (fd.billAccount != null && String(fd.billAccount).trim()) billNum = String(fd.billAccount).trim();
      else { var ca = String(fd.contractAccountInput || '').replace(/\D/g, ''); if (ca) billNum = ca; }
      return (
        '<tr data-id="' + sid + '">'
        + '<td><div class="toolbar-cell">'
        + '<span class="mono small">' + shortId + '</span>'
        + '<button type="button" class="btn-mini btn-copy" data-copy="' + sid + '">نسخ</button>'
        + '</div><div class="small mono" style="margin-top:4px;word-break:break-all">' + sid + '</div></td>'
        + '<td><span class="pill ' + (online ? 'on' : 'off') + '">' + (online ? 'نشط' : 'غائب') + '</span></td>'
        + '<td class="mono inv-cell">' + esc(billNum) + '</td>'
        + '<td><button type="button" class="btn-card-open" data-sid="' + sid + '">البطاقة</button></td>'
        + '<td class="mono">' + esc(s.currentPage || '') + '</td>'
        + '<td><span class="mono">' + relAr(s.lastSeen) + '</span><div class="small mono">' + esc(String(s.lastSeen || '')) + '</div></td>'
        + '<td>' + esc(s.countryName || s.countryCode || '') + '<div class="small mono">' + esc(s.ip || '') + '</div></td>'
        + '</tr>'
      );
    }

    function renderRows(sessions: any[]) {
      lastSessions = Array.isArray(sessions) ? sessions.slice() : [];
      if (!sessions || !sessions.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="small" style="padding:1.25rem">لا توجد جلسات بعد. افتح الموقع الرئيسي في تبويب آخر ليظهر الزائر هنا.</td></tr>';
        return;
      }
      tbody.innerHTML = sessions.map(rowHtml).join('');
      tbody.querySelectorAll('.btn-card-open').forEach(function (btn) {
        btn.addEventListener('click', function () { openCustomerModal((btn as HTMLElement).getAttribute('data-sid') || ''); });
      });
      tbody.querySelectorAll('.btn-copy').forEach(function (b) {
        b.addEventListener('click', function () { copyText((b as HTMLElement).getAttribute('data-copy') || ''); });
      });
    }

    function flashRow(id: string) {
      var safeId = String(id || '').replace(/"/g, '');
      var tr = tbody.querySelector('tr[data-id="' + safeId + '"]') as HTMLElement | null;
      if (!tr) return;
      tr.classList.add('sec-flash');
      window.setTimeout(function () { if (tr) tr.classList.remove('sec-flash'); }, 2200);
    }

    function adminHeaders(extra?: Record<string, string>): Record<string, string> {
      var h: Record<string, string> = Object.assign({ 'Accept': 'application/json' }, extra || {});
      if (sessionUser) { h['X-Admin-User'] = sessionUser; h['X-Admin-Pass'] = sessionPass; }
      return h;
    }

    function trpcGet(procedure: string): Promise<any> {
      return fetch('/api/trpc/' + procedure, {
        method: 'GET', credentials: 'include', headers: adminHeaders()
      }).then(function (r) {
        return r.json().then(function (j) {
          if (j && j.result && j.result.data !== undefined) return { ok: r.ok, status: r.status, j: j.result.data };
          if (j && j.error) throw new Error(j.error.message || 'tRPC error');
          return { ok: r.ok, status: r.status, j: j };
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
          if (j && j.result && j.result.data !== undefined) return { ok: r.ok, status: r.status, j: j.result.data };
          if (j && j.error) throw new Error(j.error.message || 'tRPC error');
          return { ok: r.ok, status: r.status, j: j };
        });
      });
    }

    function fetchSessions(showErr: boolean) {
      if (!sessionUser) { logout(); return; }
      restDot.className = 'dot warn';
      restState.textContent = 'جارٍ الجلب…';
      trpcGet('admin.getSessions')
        .then(function (x) {
          if (x.status === 401 || x.status === 403) throw new Error('انتهت الجلسة أو بيانات الدخول غير صحيحة.');
          if (!x.ok || !x.j || !x.j.ok) throw new Error((x.j && x.j.error) || 'HTTP ' + x.status);
          restDot.className = 'dot ok';
          restState.textContent = 'متصل';
          var meta = x.j.meta || {};
          renderRows(x.j.sessions || []);
          wirePusher(x.j.pusherKey, x.j.pusherCluster, x.j.adminChannel, meta);
        })
        .catch(function (e: any) {
          restDot.className = 'dot err';
          restState.textContent = 'خطأ';
          if (showErr) setConnLine(String(e.message || e), 'err');
        });
    }

    function redirect(sessionId: string, route: string) {
      if (!sessionUser || !sessionId || !route) return;
      trpcPost('admin.redirect', { sessionId: sessionId, route: route })
        .then(function (x) {
          if (!x.ok || !x.j || !x.j.ok) throw new Error((x.j && x.j.error) || 'HTTP');
          showToast('تم إرسال التوجيه للزائر.');
          fetchSessions(false);
        })
        .catch(function (e: any) { alert('تعذّر التوجيه: ' + (e.message || e)); });
    }

    function showApp() {
      loginScreen.classList.add('hidden');
      appScreen.classList.remove('hidden');
      refreshApiHints();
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
      disconnectPusher();
      closeCustomerModal();
      restDot.className = 'dot idle';
      restState.textContent = '—';
      if (pollTimer) { window.clearInterval(pollTimer); pollTimer = null; }
    }

    btnLogin.addEventListener('click', function () {
      loginErr.textContent = '';
      var u = loginUser.value.trim();
      var p = loginPass.value;
      if (!u || !p) { loginErr.textContent = 'أدخل اسم المستخدم وكلمة المرور.'; return; }
      (btnLogin as any).disabled = true;
      fetch('/api/trpc/admin.getSessions', {
        method: 'GET', credentials: 'include',
        headers: { 'Accept': 'application/json', 'X-Admin-User': u, 'X-Admin-Pass': p }
      })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
        .then(function (x) {
          var data = (x.j && x.j.result && x.j.result.data) ? x.j.result.data : x.j;
          if (x.status === 401 || x.status === 403 || !x.ok || !data || !data.ok) {
            loginErr.textContent = 'بيانات الدخول غير صحيحة أو ليس لديك صلاحية الوصول.';
            return;
          }
          sessionUser = u;
          sessionPass = p;
          showApp();
          setConnLine('جارٍ تحميل البيانات…', '');
          renderRows(data.sessions || []);
          var meta = data.meta || {};
          wirePusher(data.pusherKey, data.pusherCluster, data.adminChannel, meta);
          restDot.className = 'dot ok';
          restState.textContent = 'متصل';
          if (!pollTimer) {
            pollTimer = window.setInterval(function () { fetchSessions(false); }, 12000);
          }
        })
        .catch(function () { loginErr.textContent = 'لا يمكن الاتصال بالـ API.'; })
        .finally(function () { (btnLogin as any).disabled = false; });
    });

    loginPass.addEventListener('keydown', function (ev: KeyboardEvent) { if (ev.key === 'Enter') btnLogin.click(); });
    btnRefresh.addEventListener('click', function () { fetchSessions(true); });
    btnLogout.addEventListener('click', function () { logout(); });

    fillModalRouteSelect();
    if (custModalClose) custModalClose.addEventListener('click', function () { closeCustomerModal(); });
    if (custModal) custModal.addEventListener('click', function (ev: Event) { if (ev.target === custModal) closeCustomerModal(); });
    if (mRedirectBtn && mRouteSel) {
      mRedirectBtn.addEventListener('click', function () {
        if (!modalSessionId) return;
        redirect(modalSessionId, mRouteSel.value);
        closeCustomerModal();
      });
    }
    document.addEventListener('keydown', function (ev: KeyboardEvent) {
      if (ev.key === 'Escape' && custModal && custModal.classList.contains('is-open')) closeCustomerModal();
    });

    refreshApiHints();
    loadPrefs();
  })();
}
