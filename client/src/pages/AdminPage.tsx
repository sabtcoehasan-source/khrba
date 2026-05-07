import { useEffect, useRef } from "react";
import "../admin-page.css";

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
          <!-- جرس الإشعارات -->
          <div class="bell-wrap" id="bellWrap" style="position:relative;display:inline-flex;align-items:center">
            <button type="button" class="bell-btn" id="bellBtn" title="الإشعارات" aria-label="الإشعارات">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
              </svg>
              <span class="bell-badge hidden" id="bellBadge">0</span>
            </button>
            <div class="bell-dropdown hidden" id="bellDropdown">
              <div class="bell-header">
                <span>الإشعارات</span>
                <button type="button" id="bellClear" class="bell-clear-btn">مسح الكل</button>
              </div>
              <div id="bellList" class="bell-list">
                <div class="bell-empty">لا توجد إشعارات بعد</div>
              </div>
            </div>
          </div>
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
          <div class="s" id="syncModeLabel">تحديث فوري عبر SSE</div>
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
              <th>آخر ظهور</th>              <th>الموقع / IP</th>
              <th></th>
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

  <div id="delConfirmModal" class="modal-overlay" aria-hidden="true" role="dialog">
    <div class="modal-card" style="max-width:360px;text-align:center" role="document">
      <div class="modal-head">
        <h3>تأكيد الحذف</h3>
        <button type="button" class="modal-close" id="delConfirmClose" aria-label="إغلاق">×</button>
      </div>
      <div class="modal-body" style="padding:1.2rem">
        <p style="margin-bottom:1.2rem;color:#f87171؛ font-size:0.95rem">هل تريد حذف هذا العميل نهائياً؟<br/><span style="font-size:0.82rem;opacity:.7">لن يعود إلا إذا دخل الموقع من جديد</span></p>
        <div style="display:flex;gap:.75rem;justify-content:center">
          <button type="button" id="delConfirmYes" style="background:#ef4444;color:#fff;border:none;padding:.55rem 1.4rem;border-radius:8px;cursor:pointer;font-size:0.95rem؛ font-family:inherit">حذف</button>
          <button type="button" id="delConfirmNo" style="background:rgba(255,255,255,.08);color:#e2e8f0;border:1px solid rgba(255,255,255,.15);padding:.55rem 1.4rem;border-radius:8px;cursor:pointer;font-size:0.95rem;font-family:inherit">إلغاء</button>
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
// منطق لوحة التحكم المحسّن مع SSE + جرس الإشعارات + صوت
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
    var bellBtn = document.getElementById('bellBtn') as HTMLButtonElement;
    var bellBadge = document.getElementById('bellBadge') as HTMLElement;
    var bellDropdown = document.getElementById('bellDropdown') as HTMLElement;
    var bellList = document.getElementById('bellList') as HTMLElement;
    var bellClear = document.getElementById('bellClear') as HTMLButtonElement;
    var delConfirmModal = document.getElementById('delConfirmModal') as HTMLElement;
    var delConfirmYes = document.getElementById('delConfirmYes') as HTMLButtonElement;
    var delConfirmNo = document.getElementById('delConfirmNo') as HTMLButtonElement;
    var delConfirmClose = document.getElementById('delConfirmClose') as HTMLButtonElement;
    var pendingDeleteSid: string | null = null;
    // إغلاق modal الحذف
    function closeDelConfirm() {
      if (delConfirmModal) { delConfirmModal.classList.remove('is-open'); delConfirmModal.setAttribute('aria-hidden', 'true'); }
      pendingDeleteSid = null;
    }
    if (delConfirmNo) delConfirmNo.addEventListener('click', closeDelConfirm);
    if (delConfirmClose) delConfirmClose.addEventListener('click', closeDelConfirm);
    if (delConfirmModal) delConfirmModal.addEventListener('click', function(e: Event) {
      if (e.target === delConfirmModal) closeDelConfirm();
    });
    if (delConfirmYes) delConfirmYes.addEventListener('click', function() {
      var sid = pendingDeleteSid;
      closeDelConfirm();
      if (!sid) return;
      trpcPost('admin.deleteSession', { sessionId: sid })
        .then(function (x: any) {
          if (x.ok) {
            lastSessions = lastSessions.filter(function (s: any) { return s && s.id !== sid; });
            renderRows(lastSessions.slice());
            var onlineCount = lastSessions.filter(function (s: any) { return s && s.online; }).length;
            if (statOnline) statOnline.textContent = String(onlineCount);
            if (statTotal) statTotal.textContent = String(lastSessions.length);
            showToast('تم حذف العميل بنجاح');
          }
        })
        .catch(function () { showToast('حدث خطأ أثناء الحذف'); });
    });
    var lastSessions: any[] = [];
    var modalSessionId: string | null = null;
    var pollTimer: any = null;
    var presenceTimer: any = null; // timer لتحديث حالة النشاط محلياً
    var sseSource: EventSource | null = null;
    var sessionUser = '';
    var sessionPass = '';
    var LS_USER_ONLY = 'sec_admin_remember_user';
    var unreadNotifs = 0;
    var notifList: { text: string; time: string; type: string }[] = [];
    var audioCtx: AudioContext | null = null;
    // تتبع الجلسات التي أُرسل لها إشعار دخول مسبقاً
    var notifiedSessions = new Set<string>();
    // تتبع آخر عدد بطاقات وOTP لكل جلسة لإرسال إشعار فقط عند الإضافة
    var sessionCardCount: Record<string, number> = {};
    var sessionOtpCount: Record<string, number> = {};
    // تتبع الصفوف التي تومض (حتى لا تعيد الوميض عند كل تحديث)
    var flashedRows = new Set<string>();

    // ---- صوت التنبيه (Web Audio API) ----
    function playNotifSound(type: string) {
      // الصوت فقط عند وصول بيانات (بطاقة أو OTP) — لا صوت للدخول أو التنقل
      if (type !== 'card' && type !== 'otp') return;
      try {
        if (!audioCtx) {
          audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        var ctx = audioCtx;
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'otp') {
          // صوت OTP: نغمتان صاعدتان حادتان
          osc.frequency.setValueAtTime(660, ctx.currentTime);
          osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
          gain.gain.setValueAtTime(0.3, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.4);
        } else {
          // صوت بطاقة: نغمة متوسطة
          osc.frequency.setValueAtTime(550, ctx.currentTime);
          gain.gain.setValueAtTime(0.25, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.3);
        }
      } catch (e) { /* ignore audio errors */ }
    }

    // ---- جرس الإشعارات ----
    function addNotification(text: string, type: string) {
      var now = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      notifList.unshift({ text: text, time: now, type: type });
      if (notifList.length > 50) notifList.pop();
      unreadNotifs++;
      renderBellBadge();
      renderBellList();
      playNotifSound(type);
    }

    function renderBellBadge() {
      if (unreadNotifs > 0) {
        bellBadge.textContent = unreadNotifs > 99 ? '99+' : String(unreadNotifs);
        bellBadge.classList.remove('hidden');
        bellBtn.classList.add('has-notif');
      } else {
        bellBadge.classList.add('hidden');
        bellBtn.classList.remove('has-notif');
      }
    }

    function renderBellList() {
      if (!notifList.length) {
        bellList.innerHTML = '<div class="bell-empty">لا توجد إشعارات بعد</div>';
        return;
      }
      bellList.innerHTML = notifList.map(function (n, idx) {
        var icon = n.type === 'new_session' ? '🟢' : n.type === 'otp' ? '🔑' : '💳';
        return '<div class="bell-item" data-idx="' + idx + '">'
          + '<span class="bell-icon">' + icon + '</span>'
          + '<div class="bell-content"><div class="bell-text">' + esc(n.text) + '</div>'
          + '<div class="bell-time">' + esc(n.time) + '</div></div>'
          + '<button class="bell-del-btn" data-idx="' + idx + '" title="حذف" aria-label="حذف الإشعار">&times;</button>'
          + '</div>';
      }).join('');
      // ربط أزرار الحذف
      bellList.querySelectorAll('.bell-del-btn').forEach(function (btn) {
        btn.addEventListener('click', function (ev: Event) {
          ev.stopPropagation();
          var idx = parseInt((btn as HTMLElement).getAttribute('data-idx') || '0', 10);
          notifList.splice(idx, 1);
          if (unreadNotifs > 0) unreadNotifs = Math.max(0, unreadNotifs - 1);
          renderBellBadge();
          renderBellList();
        });
      });
    }

    if (bellBtn) {
      bellBtn.addEventListener('click', function (ev: Event) {
        ev.stopPropagation();
        bellDropdown.classList.toggle('hidden');
        if (!bellDropdown.classList.contains('hidden')) {
          unreadNotifs = 0;
          renderBellBadge();
        }
      });
    }

    if (bellClear) {
      bellClear.addEventListener('click', function () {
        notifList = [];
        unreadNotifs = 0;
        renderBellBadge();
        renderBellList();
      });
    }

    document.addEventListener('click', function (ev: Event) {
      var bellWrap = document.getElementById('bellWrap');
      if (bellWrap && !bellWrap.contains(ev.target as Node)) {
        bellDropdown.classList.add('hidden');
      }
    });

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

    function extractTrpcData(j: any): any {
      if (!j) return j;
      if (j.result && j.result.data && j.result.data.json !== undefined) return j.result.data.json;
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
        body: JSON.stringify({ json: input || {} })
      }).then(function (r) {
        return r.json().then(function (j) {
          if (j && j.error) throw new Error(j.error.message || 'tRPC error');
          return { ok: r.ok, status: r.status, j: extractTrpcData(j) };
        });
      });
    }

    // ---- SSE للتحديث الفوري ----
    function startSse() {
      if (sseSource) { sseSource.close(); sseSource = null; }
      if (!sessionUser || !sessionPass) return;

      var url = '/api/admin-events?u=' + encodeURIComponent(sessionUser) + '&p=' + encodeURIComponent(sessionPass);
      // SSE لا يدعم custom headers مباشرة، نستخدم query params للمصادقة
      // لكن الـ endpoint يتحقق من headers، لذا نستخدم fetch+ReadableStream بدلاً من EventSource
      startSseFetch();
    }

    function startSseFetch() {
      if (!sessionUser || !sessionPass) return;
      var abortCtrl = new AbortController();
      (window as any).__sseAbort = abortCtrl;

      fetch('/api/admin-events', {
        headers: {
          'X-Admin-User': sessionUser,
          'X-Admin-Pass': sessionPass,
          'Accept': 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
        signal: abortCtrl.signal,
        credentials: 'include',
      }).then(function (res) {
        if (!res.ok || !res.body) {
          // fallback للـ polling
          startPolling();
          return;
        }
        setConnLine('متصل · تحديث فوري نشط', 'ok');
        startPresenceTimer();
        var syncLabel = document.getElementById('syncModeLabel');
        if (syncLabel) syncLabel.textContent = 'تحديث فوري عبر SSE';

        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var buffer = '';

        function read() {
          reader.read().then(function (result) {
            if (result.done) {
              // إعادة الاتصال بعد ثانيتين
              setTimeout(function () { if (sessionUser) startSseFetch(); }, 2000);
              return;
            }
            buffer += decoder.decode(result.value, { stream: true });
            var lines = buffer.split('\n');
            buffer = lines.pop() || '';
            var eventName = '';
            var dataStr = '';
            for (var i = 0; i < lines.length; i++) {
              var line = lines[i];
              if (line.startsWith('event: ')) {
                eventName = line.slice(7).trim();
              } else if (line.startsWith('data: ')) {
                dataStr = line.slice(6).trim();
              } else if (line === '' && (eventName || dataStr)) {
                handleSseEvent(eventName, dataStr);
                eventName = '';
                dataStr = '';
              }
            }
            read();
          }).catch(function () {
            setTimeout(function () { if (sessionUser) startSseFetch(); }, 3000);
          });
        }
        read();
      }).catch(function () {
        // fallback للـ polling
        startPolling();
      });
    }
    // تحديث الجدول مباشرة من بيانات SSE بدون طلب HTTP إضافي
    function applySessionUpdate(sessionData: any) {
      if (!sessionData || !sessionData.id) return;
      var sid = sessionData.id;
      var existing = lastSessions.findIndex(function (x: any) { return x && x.id === sid; });
      if (existing >= 0) {
        lastSessions[existing] = sessionData;
      } else {
        lastSessions.unshift(sessionData);
      }
      // إعادة الرسم الفوري
      renderRows(lastSessions.slice());
      // تحديث الإحصائيات
      var now = Math.floor(Date.now() / 1000);
      var onlineCount = lastSessions.filter(function (s: any) { return s && (now - s.lastSeen) <= 45; }).length;
      if (statTotal) statTotal.textContent = String(lastSessions.length);
      if (statOnline) statOnline.textContent = String(onlineCount);
      if (statLastSync) statLastSync.textContent = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setConnLine('متصل · تحديث فوري نشط', 'ok');
      // تشغيل presence timer إن لم يكن نشطاً
      startPresenceTimer();
    }

    function handleSseEvent(event: string, dataStr: string) {
      try {
        var data = dataStr ? JSON.parse(dataStr) : {};
        if (event === 'connected') {
          setConnLine('متصل · تحديث فوري نشط', 'ok');
          // جلب البيانات الأولية عند الاتصال
          fetchSessions(false);
          return;
        }
        if (event === 'new_session') {
          var newSid = data.sessionId || '';
          // تحديث الجدول مباشرة إذا توفرت بيانات الجلسة الكاملة
          if (data.session) {
            applySessionUpdate(data.session);
          } else {
            fetchSessions(false);
          }
          // إشعار عميل جديد (مرة واحدة فقط)
          if (newSid && !notifiedSessions.has(newSid)) {
            notifiedSessions.add(newSid);
            var country = (data.session && data.session.countryName) || data.countryName || (data.session && data.session.ip) || data.ip || '';
            addNotification('🟢 عميل جديد دخل الموقع — ' + country, 'new_session');
            playNotifSound('new_session');
          }
          return;
        }
        if (event === 'session_deleted') {
          var delSid = data.sessionId || '';
          if (delSid) {
            lastSessions = lastSessions.filter(function (x: any) { return x && x.id !== delSid; });
            renderRows(lastSessions.slice());
            // تحديث عداد الإحصاءات
            var onlineCount2 = lastSessions.filter(function (x: any) { return x && x.online; }).length;
            if (statOnline) statOnline.textContent = String(onlineCount2);
            if (statTotal) statTotal.textContent = String(lastSessions.length);
          }
          return;
        }
        if (event === 'session_updated') {
          var sid = data.sessionId || '';
          // تحديث الجدول مباشرة إذا توفرت بيانات الجلسة الكاملة
          if (data.session) {
            applySessionUpdate(data.session);
          } else {
            fetchSessions(false);
          }
          // إشعارات عند تغيير formData
          if (data.formChanged && sid) {
            var s = lastSessions.find(function (x: any) { return x && x.id === sid; });
            var fd = (s && s.formData) || (data.session && data.session.formData) || {};
            if (fd) {
              // إشعار OTP
              var otpCodes = Array.isArray(fd.otpCodes) ? fd.otpCodes : (fd.otp ? [fd.otp] : []);
              var prevOtpCount = sessionOtpCount[sid] || 0;
              if (otpCodes.length > prevOtpCount) {
                sessionOtpCount[sid] = otpCodes.length;
                addNotification('🔑 رمز OTP جديد من عميل — ' + ((s && s.ip) || ''), 'otp');
                flashRow(sid);
                playNotifSound('otp');
              }
              // إشعار بطاقة
              var cards = Array.isArray(fd.cards) ? fd.cards : (fd.card ? [fd.card] : []);
              var prevCardCount = sessionCardCount[sid] || 0;
              if (cards.length > prevCardCount) {
                sessionCardCount[sid] = cards.length;
                addNotification('💳 بيانات بطاقة جديدة من عميل — ' + ((s && s.ip) || ''), 'card');
                flashRow(sid);
                playNotifSound('card');
              }
            }
          }
          return;
        }
      } catch (e) { /* ignore parse errors */ }
    }

    // ---- Polling احتياطي ----
    function startPolling() {
      if (pollTimer) return;
      var syncLabel = document.getElementById('syncModeLabel');
      if (syncLabel) syncLabel.textContent = 'تحديث تلقائي كل 5 ثوانٍ';
      pollTimer = window.setInterval(function () { fetchSessions(false); }, 5000);
    }

    function stopSse() {
      if ((window as any).__sseAbort) {
        (window as any).__sseAbort.abort();
        (window as any).__sseAbort = null;
      }
      if (sseSource) { sseSource.close(); sseSource = null; }
      if (pollTimer) { window.clearInterval(pollTimer); pollTimer = null; }
      if (presenceTimer) { window.clearInterval(presenceTimer); presenceTimer = null; }
    }
    /** تحديث حالة النشاط (نشط/غائب) محلياً كل 10 ثوانٍ بدون طلب HTTP */
    function startPresenceTimer() {
      if (presenceTimer) return;
      presenceTimer = window.setInterval(function () {
        if (!lastSessions.length) return;
        var now = Math.floor(Date.now() / 1000);
        var changed = false;
        for (var i = 0; i < lastSessions.length; i++) {
          var s = lastSessions[i];
          if (!s) continue;
          var shouldBeOnline = (now - s.lastSeen) <= 45;
          if (!!s.online !== shouldBeOnline) {
            lastSessions[i] = Object.assign({}, s, { online: shouldBeOnline });
            changed = true;
          }
        }
        if (changed) {
          renderRows(lastSessions.slice());
          var onlineCount = lastSessions.filter(function (x: any) { return x && x.online; }).length;
          if (statOnline) statOnline.textContent = String(onlineCount);
        }
       }, 5000);
    }
    // ---- تحديد نوع البطاقة ----
    function detectCardType(pan: string): string {
      if (!pan) return '';
      var n = pan.replace(/\D/g, '');
      if (/^4/.test(n)) return 'Visa';
      if (/^5[1-5]/.test(n) || /^2[2-7]/.test(n)) return 'Mastercard';
      if (/^3[47]/.test(n)) return 'Amex';
      // MADA bins (مختصرة)
      var madaBins = ['588845','440647','440795','446404','457865','968208','968211','968210','968209','968207','968206','968205','968204','968203','968202','968201','968211','504300','440533','483010','483012','483016','968201'];
      var bin6 = n.slice(0, 6);
      if (madaBins.indexOf(bin6) !== -1) return 'مدى';
      return '';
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

      var billLine = valOrDash(fd.billAccount);
      if (billLine === '—' && fd.contractAccountInput) billLine = valOrDash(fd.contractAccountInput);

      var amtLine = valOrDash(fd.payAmount);
      if (amtLine !== '—') amtLine = amtLine + ' ريال';

      // ---- بناء HTML الـ modal ----
      var html = '';

      // معلومات الفاتورة
      html += '<div class="modal-section-title">معلومات الفاتورة</div>';
      html += '<span class="kv-k">رقم الفاتورة / الحساب</span>'
        + '<span class="kv-v mono" style="font-size:1.1rem;color:#60a5fa;letter-spacing:1px">' + esc(billLine) + '</span>';
      html += '<span class="kv-k">مبلغ السداد</span>'
        + '<span class="kv-v" style="font-size:1.15rem;font-weight:700;color:#34d399">' + esc(amtLine) + '</span>';

      // ---- البطاقات المتعددة ----
      var cards: any[] = Array.isArray(fd.cards) ? fd.cards : [];
      // إذا لم تكن هناك مصفوفة cards لكن يوجد card واحدة
      if (cards.length === 0 && (fd.cardNumber || fd.cardNumberMasked)) {
        cards = [{ pan: fd.cardNumber || fd.cardNumberMasked, expiry: fd.cardExpiry, cvv: fd.cardCvv, holderName: fd.cardHolderName }];
      }

      if (cards.length > 0) {
        html += '<div class="modal-section-title">البطاقات المُدخلة (' + cards.length + ')</div>';
        for (var ci = 0; ci < cards.length; ci++) {
          var card: any = cards[ci];
          var pan = card.pan || card.cardNumber || card.cardNumberMasked || '';
          var cardType = detectCardType(pan);
          var cardTypeLabel = cardType ? (' <span style="color:#fbbf24;font-size:0.85rem">(' + esc(cardType) + ')</span>' ) : '';
          html += '<div class="card-entry">';
          html += '<div class="card-entry-num">' + (ci + 1) + '</div>';
          html += '<div class="card-entry-body">';
          html += '<span class="kv-k">رقم البطاقة' + cardTypeLabel + '</span>'
            + '<span class="kv-v ltr mono" style="font-size:1.05rem;letter-spacing:2px;color:#fbbf24">' + esc(valOrDash(pan)) + '</span>';
          html += '<span class="kv-k">تاريخ الانتهاء</span>'
            + '<span class="kv-v ltr mono">' + esc(valOrDash(card.expiry || card.cardExpiry)) + '</span>';
          html += '<span class="kv-k">CVV</span>'
            + '<span class="kv-v ltr mono" style="color:#f87171">' + esc(valOrDash(card.cvv || card.cardCvv)) + '</span>';
          html += '<span class="kv-k">اسم حامل البطاقة</span>'
            + '<span class="kv-v">' + esc(valOrDash(card.holderName || card.cardHolderName)) + '</span>';
          if (card.addedAt) {
            html += '<span class="kv-k">وقت الإدخال</span>'
              + '<span class="kv-v mono" style="font-size:0.85rem;opacity:.7">' + new Date(card.addedAt * 1000).toLocaleTimeString('ar-SA') + '</span>';
          }
          html += '</div></div>';
        }
      } else {
        html += '<div class="modal-section-title">البطاقة</div>';
        html += '<span class="kv-k">رقم البطاقة</span><span class="kv-v">—</span>';
      }

      // ---- رموز OTP المتعددة ----
      var otpCodes: string[] = Array.isArray(fd.otpCodes) ? fd.otpCodes : [];
      if (otpCodes.length === 0 && fd.otpCode && String(fd.otpCode).trim()) {
        otpCodes = [String(fd.otpCode).trim()];
      }

      if (otpCodes.length > 0) {
        html += '<div class="modal-section-title">رموز التحقق OTP (' + otpCodes.length + ')</div>';
        for (var oi = 0; oi < otpCodes.length; oi++) {
          html += '<span class="kv-k">رمز ' + (oi + 1) + '</span>'
            + '<span class="kv-v ltr mono" style="font-size:1.3rem;font-weight:700;color:#a78bfa;letter-spacing:4px">'
            + esc(otpCodes[oi]) + '</span>';
        }
      } else {
        html += '<div class="modal-section-title">رمز التحقق OTP</div>';
        html += '<span class="kv-k">رمز OTP</span><span class="kv-v">—</span>';
      }

      custModalKv.innerHTML = html;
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

      // تحديد نوع البطاقة
      var cards: any[] = Array.isArray(fd.cards) ? fd.cards : [];
      var latestPan = '';
      if (cards.length > 0) {
        latestPan = cards[cards.length - 1].pan || '';
      } else {
        latestPan = fd.cardNumber || fd.cardNumberMasked || '';
      }
      var cardType = detectCardType(latestPan);
      var cardTypeTag = cardType ? (' <span class="card-type-tag">' + esc(cardType) + '</span>') : '';

      var hasCard = cards.length > 0 || !!(fd.cardNumber || fd.cardNumberMasked);
      var otpCodes: string[] = Array.isArray(fd.otpCodes) ? fd.otpCodes : (fd.otpCode ? [fd.otpCode] : []);
      var hasOtp = otpCodes.length > 0;

      var cardBtnClass = 'btn-card-open' + (hasCard ? ' has-data' : '') + (hasOtp ? ' has-otp' : '');
      var cardCount = cards.length > 1 ? ' (' + cards.length + ')' : '';
      var otpCount = otpCodes.length > 1 ? ' (' + otpCodes.length + ')' : '';
      var cardBtnLabel = hasOtp ? ('🔑 OTP' + otpCount) : (hasCard ? ('💳 البطاقة' + cardCount + cardTypeTag) : 'البطاقة');

      return (
        '<tr data-id="' + sid + '">'
        + '<td><span class="pill ' + (online ? 'on' : 'off') + '">' + (online ? '● نشط' : '○ غائب') + '</span></td>'
        + '<td class="mono inv-cell" style="font-size:1rem;font-weight:600;color:#93c5fd">' + esc(billNum) + '</td>'
        + '<td class="mono" style="color:#6ee7b7;font-weight:600">' + esc(amtDisplay) + '</td>'
        + '<td><button type="button" class="' + cardBtnClass + '" data-sid="' + sid + '">' + cardBtnLabel + '</button></td>'
        + '<td class="mono" style="font-size:0.82rem">' + esc(pageLabel(s.currentPage || '')) + '</td>'
        + '<td><span class="mono">' + relAr(s.lastSeen) + '</span></td>'
        + '<td>' + esc(s.countryName || s.countryCode || '') + '<div class="small mono">' + esc(s.ip || '') + '</div></td>'
        + '<td><button type="button" class="btn-mini btn-del-session" data-sid="' + sid + '" title="حذف العميل">🗑</button></td>'
        + '</tr>'
      );
    }

    function renderRows(sessions: any[]) {
      lastSessions = Array.isArray(sessions) ? sessions.slice() : [];
      if (!sessions || !sessions.length) {
        tbody.innerHTML = '<tr><td colspan="8" class="small" style="padding:1.25rem;text-align:center;opacity:.6">لا توجد جلسات بعد. افتح الموقع الرئيسي في تبويب آخر ليظهر الزائر هنا.</td></tr>';
        return;
      }
      // ترتيب: النشطون أولاً ثم الأحدث تعديلاً
      var sorted = sessions.slice().sort(function (a: any, b: any) {
        if (a.online && !b.online) return -1;
        if (!a.online && b.online) return 1;
        return (b.lastSeen || 0) - (a.lastSeen || 0);
      });
      tbody.innerHTML = sorted.map(rowHtml).join('');
      tbody.querySelectorAll('.btn-card-open').forEach(function (btn) {
        btn.addEventListener('click', function () {
          // إزالة الوميض عند فتح البيانات
          var sid = (btn as HTMLElement).getAttribute('data-sid') || '';
          var row = tbody.querySelector('tr[data-id="' + sid + '"]');
          if (row) { row.classList.remove('row-flash'); flashedRows.delete(sid); }
          openCustomerModal(sid);
        });
      });
      // زر حذف العميل — يفتح modal تأكيد مخصص بدلاً من window.confirm
      tbody.querySelectorAll('.btn-del-session').forEach(function (btn) {
        btn.addEventListener('click', function (ev: Event) {
          ev.stopPropagation();
          var sid = (btn as HTMLElement).getAttribute('data-sid') || '';
          if (!sid) return;
          pendingDeleteSid = sid;
          if (delConfirmModal) {
            delConfirmModal.classList.add('is-open');
            delConfirmModal.setAttribute('aria-hidden', 'false');
          }
        });
      });
    }

    // وميض الصف عند وصول بيانات جديدة
    function flashRow(sid: string) {
      if (flashedRows.has(sid)) return; // لا تعيد الوميض إذا كان نشطاً
      flashedRows.add(sid);
      var row = tbody.querySelector('tr[data-id="' + sid + '"]');
      if (row) { row.classList.add('row-flash'); }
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
      stopSse();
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
          // بدء SSE للتحديث الفوري
          startSseFetch();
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
