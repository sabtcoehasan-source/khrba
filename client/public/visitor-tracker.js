/**
 * جلسات الزوار + Ping (قناة tRPC) لاستقبال redirects من لوحة الإدارة.
 * يعتمد على واجهة الصفحة: window.__secFormCollector() ، window.__secApplyRoute(route من الخادم)
 * النسخة الجديدة: تستخدم /api/trpc بدلاً من PHP endpoints
 * v8: تسريع redirect polling إلى 2 ثانية + دعم SSE redirect_command
 */
(function () {
  var TRPC_BASE = '/api/trpc';
  var STORAGE_ID = 'sec_visitor_sid';
  var sessionId = null;
  var pingTimer = null;
  var redirectPollTimer = null;
  var visitorSseReader = null;
  var visitorSseAbort = null;
  var _started = false;

  function readRouteFromLocation() {
    try {
      var st = history.state;
      if (st && typeof st === 'object' && st.secRoute != null && String(st.secRoute).trim()) {
        return String(st.secRoute).trim().replace(/^#\/?/, '').replace(/^\//, '') || 'landing';
      }
    } catch (e) {}
    try {
      var sr = sessionStorage.getItem('sec_route');
      if (sr != null && String(sr).trim()) {
        return String(sr).trim().replace(/^#\/?/, '').replace(/^\//, '') || 'landing';
      }
    } catch (e2) {}
    var h = (location.hash || '').replace(/^#\/?/, '').trim();
    return h || 'landing';
  }

  function collectForm() {
    try {
      if (typeof window.__secFormCollector === 'function') {
        return window.__secFormCollector() || {};
      }
    } catch (e) {}
    return {};
  }

  /** استدعاء tRPC mutation */
  function trpcMutation(procedure, input) {
    return fetch(TRPC_BASE + '/' + procedure, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ json: input || {} })
    }).then(function (r) {
      return r.json().catch(function () { return {}; });
    }).then(function (j) {
      if (j && j.result && j.result.data && j.result.data.json !== undefined) return j.result.data.json;
      if (j && j.result && j.result.data !== undefined) return j.result.data;
      return j;
    });
  }

  /** استدعاء tRPC query */
  function trpcQuery(procedure, input) {
    var url = TRPC_BASE + '/' + procedure + '?input=' + encodeURIComponent(JSON.stringify({ json: input || {} }));
    return fetch(url, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    }).then(function (r) {
      return r.json().catch(function () { return {}; });
    }).then(function (j) {
      if (j && j.result && j.result.data && j.result.data.json !== undefined) return j.result.data.json;
      if (j && j.result && j.result.data !== undefined) return j.result.data;
      return j;
    });
  }

  function registerOrResume(route) {
    var sid = '';
    try { sid = sessionStorage.getItem(STORAGE_ID) || ''; } catch (e) {}

    return trpcMutation('visitor.register', {
      resumeSessionId: sid || undefined,
      currentPage: route,
      formData: collectForm(),
      referrer: document.referrer || ''
    }).then(function (j) {
      if (!j || !j.ok || !j.sessionId) { sessionId = null; return false; }
      sessionId = String(j.sessionId);
      try { sessionStorage.setItem(STORAGE_ID, sessionId); } catch (e2) {}
      return true;
    });
  }

  function pingNow(routeOverride) {
    if (!sessionId) return Promise.resolve(false);
    var route = typeof routeOverride === 'string' && routeOverride ? routeOverride : readRouteFromLocation();
    return trpcMutation('visitor.ping', {
      sessionId: sessionId,
      currentPage: route,
      formData: collectForm()
    }).then(function (j) { return !!(j && j.ok); });
  }

  function schedulePingDebounced(delayMs, routeOverride) {
    if (pingTimer) clearTimeout(pingTimer);
    pingTimer = setTimeout(function () {
      pingTimer = null;
      pingNow(routeOverride);
    }, typeof delayMs === 'number' ? delayMs : 900);
  }

  /** تطبيق أمر التوجيه */
  function applyRedirectRoute(routeRaw) {
    var route = (routeRaw || '').toString().replace(/^#\/?/, '').trim();
    if (!route) return;
    try {
      if (typeof window.__secShowAdminRedirectLoader === 'function') {
        window.__secShowAdminRedirectLoader();
      }
    } catch (eLoad) {}
    try {
      if (typeof window.vtNotifyPage === 'function') {
        window.vtNotifyPage(route);
      } else {
        try {
          sessionStorage.setItem('sec_route', route);
          history.pushState({ secRoute: route }, '', location.pathname + location.search);
        } catch (eSt) {}
        window.__visitorTracker && window.__visitorTracker.notifyPageChange(route);
        if (typeof window.__secApplyRoute === 'function') {
          window.__secApplyRoute(route);
        }
      }
    } catch (eApply) {}
  }

  /** polling للـ redirect بدلاً من Pusher — كل 2 ثانية للاستجابة السريعة */
  function startRedirectPolling() {
    if (redirectPollTimer) return;
    redirectPollTimer = setInterval(function () {
      if (!sessionId) return;
      trpcQuery('visitor.checkRedirect', { sessionId: sessionId }).then(function (j) {
        if (!j || !j.pendingRedirect) return;
        applyRedirectRoute(j.pendingRedirect.route);
      }).catch(function () {});
    }, 2000);
  }

  /** إرسال بيانات محددة (بطاقة أو OTP) مرة واحدة فوراً */
  function sendFormData(extraData) {
    if (!sessionId) {
      var route = readRouteFromLocation();
      return registerOrResume(route).then(function(ok) {
        if (!ok) return false;
        return trpcMutation('visitor.ping', {
          sessionId: sessionId,
          currentPage: route,
          formData: Object.assign({}, collectForm(), extraData || {})
        }).then(function (j) { return !!(j && j.ok); });
      });
    }
    var route = readRouteFromLocation();
    return trpcMutation('visitor.ping', {
      sessionId: sessionId,
      currentPage: route,
      formData: Object.assign({}, collectForm(), extraData || {})
    }).then(function (j) { return !!(j && j.ok); });
  }

  window.__visitorTracker = {
    notifyPageChange: function (route) {
      var r = typeof route === 'string' && route.trim() ? route.trim() : readRouteFromLocation();
      schedulePingDebounced(400, r);
      return r;
    },
    setPage: function (route) { return window.__visitorTracker.notifyPageChange(route); },
    pingNow: pingNow,
    sendFormData: sendFormData,
    getSessionId: function () { return sessionId; }
  };

  function heartbeatLoop() {
    window.setInterval(function () {
      if (!sessionId) return;
      pingNow(readRouteFromLocation());
    }, 14000);
  }

  window.addEventListener('visibilitychange', function () {
    if (!document.hidden && sessionId) pingNow(readRouteFromLocation());
  });

  /** فتح قناة SSE لاستقبال أوامر redirect فوراً */
  function startVisitorSse() {
    if (!sessionId) return;
    if (visitorSseAbort) { try { visitorSseAbort.abort(); } catch(e) {} }
    visitorSseAbort = new AbortController();
    fetch('/api/visitor-events?sid=' + encodeURIComponent(sessionId), {
      signal: visitorSseAbort.signal,
      credentials: 'same-origin',
      headers: { 'Accept': 'text/event-stream', 'Cache-Control': 'no-cache' }
    }).then(function(res) {
      if (!res.ok || !res.body) return;
      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      function readChunk() {
        reader.read().then(function(result) {
          if (result.done) {
            // إعادة الاتصال بعد 2 ثانية
            window.setTimeout(startVisitorSse, 2000);
            return;
          }
          buffer += decoder.decode(result.value, { stream: true });
          var lines = buffer.split('\n');
          buffer = lines.pop() || '';
          var eventName = '';
          var dataStr = '';
          for (var i = 0; i < lines.length; i++) {
            var line = lines[i];
            if (line.indexOf('event: ') === 0) {
              eventName = line.slice(7).trim();
            } else if (line.indexOf('data: ') === 0) {
              dataStr = line.slice(6).trim();
            } else if (line === '' && (eventName || dataStr)) {
              if (eventName === 'redirect_command' && dataStr) {
                try {
                  var d = JSON.parse(dataStr);
                  if (d && d.route) applyRedirectRoute(d.route);
                } catch(e) {}
              }
              eventName = '';
              dataStr = '';
            }
          }
          readChunk();
        }).catch(function() {
          window.setTimeout(startVisitorSse, 3000);
        });
      }
      readChunk();
    }).catch(function() {
      // فشل SSE - الـ polling الاحتياطي يكفي
    });
  }

  /** دالة البدء الرئيسية */
  function startTracker() {
    if (_started) return;
    _started = true;
    var route = readRouteFromLocation();
    registerOrResume(route).then(function (ok) {
      if (!ok) return;
      heartbeatLoop();
      startRedirectPolling();
      startVisitorSse();
      window.setTimeout(function () { pingNow(readRouteFromLocation()); }, 650);
    });
  }

  // إذا كانت الصفحة قد تحمّلت بالفعل (تحميل ديناميكي)، ابدأ مباشرة
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    window.setTimeout(startTracker, 300);
  } else {
    window.addEventListener('load', startTracker, { once: true });
  }
})();
