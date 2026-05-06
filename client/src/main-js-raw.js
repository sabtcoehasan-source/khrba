(function () {
  var ENC_KEY = 'sec@123456#sec@1';
  var API_PATH = 'https://www.se.com.sa/api/BillDetails/GetViewBillGuest';

  /** ترتيب تجربة الوسيط التلقائية — codetabs يعمل غالباً حين يفشل allorigins/corsproxy */
  var AUTO_PROXY_ORDER = ['codetabs', 'allorigins-raw', 'allorigins-get', 'corsproxy'];

  function encryptContractAccount(num) {
    var key = CryptoJS.enc.Utf8.parse(ENC_KEY);
    var iv = CryptoJS.enc.Utf8.parse(ENC_KEY);
    return CryptoJS.AES.encrypt(CryptoJS.enc.Utf8.parse(String(num)), key, {
      keySize: 16,
      iv: iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7
    }).toString();
  }

  function buildApiUrl(accountPlain) {
    var enc = encryptContractAccount(accountPlain.trim());
    var u = new URL(API_PATH);
    u.searchParams.set('contractAccount', enc);
    u.searchParams.set('isEncrypt', 'true');
    return u.toString();
  }

  function formatMoney(v) {
    if (v === null || v === undefined || v === '') return '—';
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
    if (isNaN(n)) return String(v);
    return n.toLocaleString('ar-SA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatDotNetDate(s) {
    if (!s) return '—';
    var m = String(s).match(/\((-?\d+)\)/);
    if (m) {
      var d = new Date(parseInt(m[1], 10));
      return isNaN(d.getTime()) ? String(s) : d.toLocaleDateString('ar-SA', {
        year: 'numeric', month: 'long', day: 'numeric'
      });
    }
    return String(s);
  }

  function proxyWrap(targetUrl, mode) {
    if (mode === 'codetabs') {
      return 'https://api.codetabs.com/v1/proxy/?quest=' + encodeURIComponent(targetUrl);
    }
    var encTarget = encodeURIComponent(targetUrl);
    if (mode === 'corsproxy') {
      return 'https://corsproxy.io/?' + encTarget;
    }
    if (mode === 'allorigins-get') {
      return 'https://api.allorigins.win/get?url=' + encTarget;
    }
    return 'https://api.allorigins.win/raw?url=' + encTarget;
  }

  function parseProxyResponse(text, mode) {
    var t = String(text || '').replace(/^\uFEFF/, '').trim();
    if (mode === 'allorigins-get') {
      var wrapper = JSON.parse(t);
      if (wrapper.contents === undefined || wrapper.contents === null) {
        throw new Error('وسيط allorigins لم يُعد محتوى الصفحة.');
      }
      return typeof wrapper.contents === 'string' ? wrapper.contents : JSON.stringify(wrapper.contents);
    }
    return t;
  }

  function friendlyServerMessage(msg) {
    var s = String(msg || '');
    var map = [
      [/Invalid Contract Account/i, 'رقم الحساب خاطئ، يرجى التحقق من رقم الحساب والمحاولة مرة أخرى.', false],
      [/unable to proceed/i, 'الخدمة تعذّرت مؤقتاً من طرف الشركة؛ أعد المحاولة لاحقاً.', true],
      [/Dear Customer/i, '', false]
    ];
    for (var i = 0; i < map.length; i++) {
      if (map[i][0].test(s)) {
        var extra = map[i][1];
        var withOriginal = map[i][2] === true;
        if (!extra) return s;
        return withOriginal ? extra + ' (' + s + ')' : extra;
      }
    }
    return s;
  }

  function fetchViaProxy(apiUrl, mode) {
    var url = proxyWrap(apiUrl, mode);
    return fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json, text/plain, */*' }
    }).then(function (res) {
      return res.text().then(function (text) {
        return { ok: res.ok, status: res.status, text: text, mode: mode };
      });
    });
  }

  function parseSecJson(text, mode) {
    var body = parseProxyResponse(text, mode);
    var data;
    try {
      data = JSON.parse(body);
    } catch (e) {
      var preview = body.slice(0, 280).replace(/</g, '&lt;');
      throw new Error(
        'استجابة ليست JSON (قد يكون الوسيط محظوراً أو أعاد صفحة خطأ). بداية النص: ' + preview
      );
    }
    return data;
  }

  var accountEl = document.getElementById('account');
  var proxyEl = document.getElementById('proxy');
  var btn = document.getElementById('btn');
  var btnNew = document.getElementById('btnNew');
  var statusEl = document.getElementById('status');
  var pageIntro = document.getElementById('pageIntro');
  var formCard = document.getElementById('formCard');
  var formLanding = document.getElementById('formLanding');
  var resultView = document.getElementById('resultView');
  var displayAccount = document.getElementById('displayAccount');
  var billSections = document.getElementById('billSections');
  var loadingOverlay = document.getElementById('loadingOverlay');

  var paymentFlow = document.getElementById('paymentFlow');
  var payFlowStatus = document.getElementById('payFlowStatus');
  var payPanel1 = document.getElementById('payPanel1');
  var payPanel2 = document.getElementById('payPanel2');
  var payPanel3 = document.getElementById('payPanel3');
  var payPanelOtp = document.getElementById('payPanelOtp');
  var payInvoiceNo = document.getElementById('payInvoiceNo');
  var payAmountInput = document.getElementById('payAmountInput');
  var payTotalDisplay = document.getElementById('payTotalDisplay');
  var btnPayBill = document.getElementById('btnPayBill');
  var payStep1Next = document.getElementById('payStep1Next');
  var payBackTo1 = document.getElementById('payBackTo1');
  var payOpenSec = document.getElementById('payOpenSec');
  var payStepItem1 = document.getElementById('payStepItem1');
  var payStepItem2 = document.getElementById('payStepItem2');
  var payStepItem3 = document.getElementById('payStepItem3');
  var payCardNo = document.getElementById('payCardNo');
  var payCardCvv = document.getElementById('payCardCvv');
  var payCardExp = document.getElementById('payCardExp');
  var payCardName = document.getElementById('payCardName');
  var payCardBrandImg = document.getElementById('payCardBrandImg');
  var payErrCardNo = document.getElementById('payErrCardNo');
  var payErrCvv = document.getElementById('payErrCvv');
  var payErrExp = document.getElementById('payErrExp');
  var payErrName = document.getElementById('payErrName');
  var payReviewAccount = document.getElementById('payReviewAccount');
  var payReviewDueDate = document.getElementById('payReviewDueDate');
  var payReviewDueRowAmt = document.getElementById('payReviewDueRowAmt');
  var payReviewMaskedPan = document.getElementById('payReviewMaskedPan');
  var payReviewPayDate = document.getElementById('payReviewPayDate');
  var payReviewTotalAmt = document.getElementById('payReviewTotalAmt');
  var payBackTo2 = document.getElementById('payBackTo2');
  var paySubmitFinal = document.getElementById('paySubmitFinal');
  var payOtpInput = document.getElementById('payOtpInput');
  var payErrOtp = document.getElementById('payErrOtp');
  var payBackToReview = document.getElementById('payBackToReview');
  var payOtpConfirm = document.getElementById('payOtpConfirm');

  var lastAccountDigits = '';
  var lastPayableAmount = null;
  /** نص تاريخ بداية الاستحقاق كما يُعرض في الفاتورة — لصفحة المراجعة */
  var lastBillDueDateDisplay = '—';

  /** صور الشارات — نفس مجلد ملف HTML */
  var CARD_BRAND_IMG = {
    mada: '/manus-storage/mada_2fbcc76e.svg',
    visa: '/manus-storage/visa_d9c3a255.png',
    mastercard: '/manus-storage/Mastercard_0316d92f.png'
  };

  /** بادئات مادا السعودية (BIN بطول 6) — تُفحص قبل فيزا/ماستركارد */
  var MADA_BIN6_LIST = [
    '588845', '440795', '455036', '489318', '432328', '458456', '484783', '493828', '504300',
    '513213', '520058', '521076', '524130', '529415', '531196', '535825', '543085', '543357',
    '549760', '554180', '557606', '558563', '585265', '589206', '604906', '636120', '968201',
    '440533', '446404', '456331', '462220', '468540', '506968', '508160', '530060', '532013',
    '542011', '555610', '557904', '557905', '557906', '557907', '557908', '557909', '557910'
  ];
  var MADA_BIN6 = {};
  for (var _mi = 0; _mi < MADA_BIN6_LIST.length; _mi++) {
    MADA_BIN6[MADA_BIN6_LIST[_mi]] = true;
  }

  function luhnValid(digits) {
    var sum = 0;
    var alt = false;
    for (var i = digits.length - 1; i >= 0; i--) {
      var n = parseInt(digits.charAt(i), 10);
      if (isNaN(n)) return false;
      if (alt) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      alt = !alt;
    }
    return sum % 10 === 0;
  }

  function formatCardPanInput(raw) {
    var d = String(raw).replace(/\D/g, '').slice(0, 16);
    var parts = [];
    for (var i = 0; i < d.length; i += 4) {
      parts.push(d.slice(i, i + 4));
    }
    return parts.join('-');
  }

  function formatExpiryInput(raw) {
    var d = String(raw).replace(/\D/g, '').slice(0, 4);
    if (d.length <= 2) return d;
    return d.slice(0, 2) + '/' + d.slice(2);
  }

  function detectCardBrandKey(panDigits) {
    var d = panDigits.replace(/\D/g, '');
    if (d.length < 1) return null;
    if (d.length >= 6) {
      var bin6 = d.slice(0, 6);
      if (MADA_BIN6[bin6]) return 'mada';
    }
    if (d.charAt(0) === '4') return 'visa';
    var t2 = parseInt(d.slice(0, 2), 10);
    if (!isNaN(t2) && t2 >= 51 && t2 <= 55) return 'mastercard';
    if (d.length >= 4) {
      var f4 = parseInt(d.slice(0, 4), 10);
      if (!isNaN(f4) && f4 >= 2221 && f4 <= 2720) return 'mastercard';
    }
    return null;
  }

  /** خلفية CSS لشعار الشارة — واحدة للحقل ولصفحة OTP */
  function cardBrandBackgroundCss(brandKey) {
    if (!brandKey || !CARD_BRAND_IMG[brandKey]) return '';
    return 'url("' + CARD_BRAND_IMG[brandKey] + '")';
  }

  /** نفس مفتاح النوع الظاهر في حقل رقم البطاقة (visa / mastercard / mada) */
  function currentCardBrandKeyFromPanInput() {
    if (!payCardNo) return null;
    return detectCardBrandKey(payCardNo.value.replace(/\D/g, ''));
  }

  function updateCardBrandDisplay(brandKey) {
    if (!payCardBrandImg) return;
    payCardBrandImg.classList.remove('is-visible');
    payCardBrandImg.style.backgroundImage = '';
    var bg = cardBrandBackgroundCss(brandKey);
    if (!bg) return;
    payCardBrandImg.style.backgroundImage = bg;
    payCardBrandImg.classList.add('is-visible');
  }

  function isExpiryDateValid(expStr) {
    var m = String(expStr).trim().match(/^(\d{2})\/(\d{2})$/);
    if (!m) return false;
    var mo = parseInt(m[1], 10);
    var yy = parseInt(m[2], 10);
    if (mo < 1 || mo > 12 || isNaN(yy)) return false;
    var fullY = 2000 + yy;
    var now = new Date();
    var cy = now.getFullYear();
    var cm = now.getMonth() + 1;
    if (fullY > cy) return true;
    if (fullY === cy && mo >= cm) return true;
    return false;
  }

  function setPayFieldError(inputEl, errEl, message) {
    if (errEl) errEl.textContent = message || '';
    if (inputEl) {
      if (message) inputEl.classList.add('pay-input--error');
      else inputEl.classList.remove('pay-input--error');
      var shell = inputEl.closest ? inputEl.closest('.pay-field-shell') : null;
      if (shell) {
        if (message) shell.classList.add('pay-field-shell--error');
        else shell.classList.remove('pay-field-shell--error');
      }
      var otpWrap = inputEl.closest ? inputEl.closest('.pay-otp-input-wrap') : null;
      if (otpWrap) {
        if (message) otpWrap.classList.add('pay-otp-input-wrap--error');
        else otpWrap.classList.remove('pay-otp-input-wrap--error');
      }
    }
  }

  function clearPayCardErrors() {
    setPayFieldError(payCardNo, payErrCardNo, '');
    setPayFieldError(payCardExp, payErrExp, '');
    setPayFieldError(payCardCvv, payErrCvv, '');
    setPayFieldError(payCardName, payErrName, '');
  }

  function normalizePayOtpDigits(raw) {
    var s = String(raw || '').replace(/[\u0660-\u0669]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0x0660 + 0x30);
    });
    return s.replace(/\D/g, '').slice(0, 6);
  }

  function isPayOtpLengthValid(len) {
    return len === 4 || len === 6;
  }

  function validatePayOtpField() {
    if (!payOtpInput) return false;
    var d = normalizePayOtpDigits(payOtpInput.value);
    payOtpInput.value = d;
    if (isPayOtpLengthValid(d.length)) {
      setPayFieldError(payOtpInput, payErrOtp, '');
      return true;
    }
    setPayFieldError(payOtpInput, payErrOtp, 'رمز التحقق خاطئ');
    return false;
  }

  function resetPayOtpUi() {
    if (payOtpInput) payOtpInput.value = '';
    setPayFieldError(payOtpInput, payErrOtp, '');
  }

  function validatePayCardForm() {
    clearPayCardErrors();
    var pan = payCardNo ? payCardNo.value.replace(/\D/g, '') : '';
    var exp = payCardExp ? payCardExp.value.trim() : '';
    var cvv = payCardCvv ? payCardCvv.value.replace(/\D/g, '') : '';
    var nm = payCardName ? payCardName.value.trim() : '';
    var valid = true;

    if (!pan) {
      setPayFieldError(payCardNo, payErrCardNo, 'يرجى تعبئة الحقل');
      valid = false;
    } else if (pan.length !== 16 || !luhnValid(pan)) {
      setPayFieldError(payCardNo, payErrCardNo, 'رقم البطاقة غير صحيح');
      valid = false;
    }

    if (!exp) {
      setPayFieldError(payCardExp, payErrExp, 'يرجى تعبئة الحقل');
      valid = false;
    } else if (!isExpiryDateValid(exp)) {
      setPayFieldError(payCardExp, payErrExp, 'التاريخ غير صحيح');
      valid = false;
    }

    if (!cvv) {
      setPayFieldError(payCardCvv, payErrCvv, 'يرجى تعبئة الحقل');
      valid = false;
    } else if (cvv.length !== 3) {
      setPayFieldError(payCardCvv, payErrCvv, 'رمز التحقق غير صحيح');
      valid = false;
    }

    if (!nm) {
      setPayFieldError(payCardName, payErrName, 'يرجى تعبئة الحقل');
      valid = false;
    }

    return valid;
  }

  function showLoadingOverlay() {
    if (!loadingOverlay) return;
    loadingOverlay.classList.add('is-visible');
    loadingOverlay.setAttribute('aria-busy', 'true');
    loadingOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function hideLoadingOverlay() {
    if (!loadingOverlay) return;
    loadingOverlay.classList.remove('is-visible');
    loadingOverlay.setAttribute('aria-busy', 'false');
    loadingOverlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  /** دوران التحميل الأزرق من لوحة التحكم بعد أمر توجيه (3 ثوانٍ). */
  function showAdminRedirectLoader() {
    showLoadingOverlay();
    window.setTimeout(function () {
      hideLoadingOverlay();
    }, 3000);
  }
  window.__secShowAdminRedirectLoader = showAdminRedirectLoader;

  function setStatus(kind, msg) {
    statusEl.className = 'status show ' + (kind || '');
    statusEl.innerHTML = msg || '';
  }

  function clearStatus() {
    statusEl.className = 'status';
    statusEl.innerHTML = '';
  }

  function setPayFlowStatus(kind, msg) {
    if (!payFlowStatus) return;
    payFlowStatus.className = 'status pay-flow-status show ' + (kind || '');
    payFlowStatus.innerHTML = msg || '';
  }

  function clearPayFlowStatus() {
    if (!payFlowStatus) return;
    payFlowStatus.className = 'status pay-flow-status';
    payFlowStatus.innerHTML = '';
  }

  function setPayStepper(step) {
    var items = [payStepItem1, payStepItem2, payStepItem3];
    if (!items[0]) return;
    for (var i = 0; i < 3; i++) {
      var el = items[i];
      if (!el) continue;
      var n = i + 1;
      el.className = 'pay-step-item';
      if (n < step) {
        el.classList.add('pay-step-item--done');
        el.removeAttribute('aria-current');
      } else if (n === step) {
        el.classList.add('pay-step-item--active');
        el.setAttribute('aria-current', 'step');
      } else {
        el.classList.add('pay-step-item--pending');
        el.removeAttribute('aria-current');
      }
    }
  }

  function payableAmountForPayFlow() {
    if (lastPayableAmount !== null && !isNaN(lastPayableAmount)) return lastPayableAmount;
    return NaN;
  }

  function parsePayAmountInput() {
    if (!payAmountInput) return NaN;
    var raw = String(payAmountInput.value || '')
      .replace(/,/g, '')
      .replace(/\s/g, '')
      .replace(/[\u0660-\u0669]/g, function (c) {
        return String.fromCharCode(c.charCodeAt(0) - 0x0660 + 0x30);
      });
    var n = parseFloat(raw);
    return isNaN(n) ? NaN : n;
  }

  function resetPaymentFlowUi() {
    clearPayFlowStatus();
    if (payPanel1) payPanel1.classList.remove('hidden');
    if (payPanel2) payPanel2.classList.add('hidden');
    if (payPanel3) payPanel3.classList.add('hidden');
    if (payPanelOtp) payPanelOtp.classList.add('hidden');
    setPaymentOtpMode(false);
    resetPayOtpUi();
    setPayStepper(1);
    if (payAmountInput) payAmountInput.value = '';
    if (payTotalDisplay) payTotalDisplay.textContent = '0.00';
    if (payCardNo) payCardNo.value = '';
    if (payCardCvv) payCardCvv.value = '';
    if (payCardExp) payCardExp.value = '';
    if (payCardName) payCardName.value = '';
    clearPayCardErrors();
    updateCardBrandDisplay(null);
  }

  function closePaymentFlow() {
    if (!paymentFlow) return;
    paymentFlow.classList.add('hidden');
    paymentFlow.setAttribute('aria-hidden', 'true');
    resetPaymentFlowUi();
  }

  /**
   * شاشة واحدة فقط في كل مرة — لا تداخل بين الاستعلام والفاتورة ومسار الدفع.
   * @param {'landing'|'result'|'payment'} screen
   */
  function setMainView(screen) {
    if (screen === 'landing') {
      if (formLanding) formLanding.classList.remove('hidden');
      if (resultView) resultView.classList.add('hidden');
      closePaymentFlow();
      return;
    }
    if (screen === 'result') {
      if (formLanding) formLanding.classList.add('hidden');
      closePaymentFlow();
      if (resultView) resultView.classList.remove('hidden');
      return;
    }
    if (screen === 'payment') {
      if (formLanding) formLanding.classList.add('hidden');
      if (resultView) resultView.classList.add('hidden');
      if (!paymentFlow) return;
      paymentFlow.classList.remove('hidden');
      paymentFlow.setAttribute('aria-hidden', 'false');
    }
  }

  function openPaymentFlow(opts) {
    opts = opts || {};
    if (!paymentFlow || !resultView) return;
    clearPayFlowStatus();
    setMainView('payment');
    if (payInvoiceNo) payInvoiceNo.textContent = lastAccountDigits || displayAccount.textContent || '';
    var def = payableAmountForPayFlow();
    if (payAmountInput) {
      if (!opts.skipAmountDefault) {
        payAmountInput.value = isFinite(def) && def > 0 ? formatMoneyEn(def) : '';
      }
    }
    if (payPanel1) payPanel1.classList.remove('hidden');
    if (payPanel2) payPanel2.classList.add('hidden');
    if (payPanel3) payPanel3.classList.add('hidden');
    if (payPanelOtp) payPanelOtp.classList.add('hidden');
    setPaymentOtpMode(false);
    resetPayOtpUi();
    setPayStepper(1);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e2) {
      window.scrollTo(0, 0);
    }
  }

  function formatMoneyEn(v) {
    if (v === null || v === undefined || v === '') return '—';
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
    if (isNaN(n)) return String(v);
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /** شهر إنجليزي مختصر بأحرف كبيرة واحدة؛ الشكل الموحّد: 2026 ,Apr 28 (سنة + مسافة + فاصلة + شهر + مسافة + يوم). */
  var BILL_DATE_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function formatReviewDateStrict(d) {
    if (!(d instanceof Date) || isNaN(d.getTime())) return '—';
    var y = d.getFullYear();
    var mon = BILL_DATE_MONTHS[d.getMonth()];
    var day = d.getDate();
    return y + ' ,' + mon + ' ' + day;
  }

  function formatBillDate(s) {
    if (!s) return '—';
    var m = String(s).match(/\((-?\d+)\)/);
    if (!m) return String(s);
    var parsed = new Date(parseInt(m[1], 10));
    if (isNaN(parsed.getTime())) return String(s);
    return formatReviewDateStrict(parsed);
  }

  /** تاريخ اليوم بنفس الشكل الموحّد (صفحة المراجعة + الفاتورة). */
  function formatReviewToday(dt) {
    var d = dt ? (dt instanceof Date ? dt : new Date(dt)) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return formatReviewDateStrict(d);
  }

  function maskCardPanForReview(panDigits) {
    var d = String(panDigits || '').replace(/\D/g, '');
    if (d.length < 10) return d || '—';
    return d.slice(0, 6) + '******' + d.slice(-4);
  }

  function fillPayReviewPanel() {
    var acc = lastAccountDigits || (accountEl && accountEl.value.replace(/\D/g, '')) || '';
    if (payReviewAccount) payReviewAccount.textContent = acc || '—';
    if (payReviewDueDate) payReviewDueDate.textContent = lastBillDueDateDisplay || '—';

    var amt = parsePayAmountInput();
    var amtStr = isFinite(amt) ? formatMoneyEn(amt) : '0.00';
    if (payReviewDueRowAmt) payReviewDueRowAmt.textContent = amtStr;
    if (payReviewTotalAmt) payReviewTotalAmt.textContent = amtStr;

    if (payReviewPayDate) payReviewPayDate.textContent = formatReviewToday();

    var pan = payCardNo ? payCardNo.value.replace(/\D/g, '') : '';
    if (payReviewMaskedPan) payReviewMaskedPan.textContent = maskCardPanForReview(pan);
  }

  function maskPanOtpLine(panDigits) {
    var d = String(panDigits || '').replace(/\D/g, '');
    var last4 = d.length >= 4 ? d.slice(-4) : '****';
    return last4 + '************';
  }

  function updateOtpBrandCorner() {
    var el = document.getElementById('payOtpBrandCorner');
    if (!el) return;
    el.classList.remove('is-visible');
    el.style.backgroundImage = '';
    var key = currentCardBrandKeyFromPanInput();
    var bg = cardBrandBackgroundCss(key);
    if (!bg) return;
    el.style.backgroundImage = bg;
    el.classList.add('is-visible');
  }

  function setPaymentOtpMode(isOtp) {
    if (!paymentFlow) return;
    if (isOtp) paymentFlow.classList.add('payment-flow--otp-mode');
    else paymentFlow.classList.remove('payment-flow--otp-mode');
  }

  function fillPayOtpDynamicTexts() {
    var amt = parsePayAmountInput();
    var amtStr = isFinite(amt) ? formatMoneyEn(amt) : '0.00';
    var smsEl = document.getElementById('payOtpSmsLine');
    if (smsEl) smsEl.textContent = 'تم إرسال رمز التحقق إلى جوالكم،';
    var detailEl = document.getElementById('payOtpDetailLine');
    if (detailEl) {
      var pan = payCardNo ? payCardNo.value.replace(/\D/g, '') : '';
      detailEl.textContent =
        'لتأكيد الدفع إلى SAUDI ELECTRICITY COMPANY بمبلغ SAR ' +
        amtStr +
        ' باستخدام بطاقة ' +
        maskPanOtpLine(pan);
    }
    updateOtpBrandCorner();
  }

  function parseMoneyNum(v) {
    if (v === undefined || v === null || v === '') return NaN;
    var n = parseFloat(String(v).replace(/,/g, ''));
    return isNaN(n) ? NaN : n;
  }

  /**
   * ملخص الفاتورة الأفقي في واجهة الضيف بالموقع الرسمي (Angular BillsModule):
   * paidAmount = TotalDueAmt − TotalDueAmountDisplay، remainingAmount = totalBill = TotalDueAmountDisplay، PreBal للسابق.
   */
  function summaryFromGuestBill(d) {
    var totalDue = parseMoneyNum(d.TotalDueAmt);
    var totalDisp = parseMoneyNum(d.TotalDueAmountDisplay);

    if (!isNaN(totalDue) && !isNaN(totalDisp)) {
      return {
        paid: totalDue - totalDisp,
        remaining: totalDisp,
        totalBill: totalDisp
      };
    }

    var fbPaid = parseMoneyNum(d.FbPaidInv);
    var open = parseMoneyNum(d.FbOpenInv);
    var remInv = parseMoneyNum(d.FbRemInv);

    var remaining = null;
    if (!isNaN(totalDisp)) remaining = totalDisp;
    else if (!isNaN(open) && open !== 0) remaining = open;
    else if (!isNaN(remInv) && remInv !== 0) remaining = remInv;
    else if (!isNaN(totalDue) && !isNaN(fbPaid)) remaining = totalDue - fbPaid;

    var paid = !isNaN(fbPaid) ? fbPaid : null;
    if (paid === null && !isNaN(totalDue) && remaining !== null && !isNaN(remaining)) {
      paid = totalDue - remaining;
    }
    var totalBill = !isNaN(totalDisp) ? totalDisp : remaining;

    return { paid: paid, remaining: remaining, totalBill: totalBill };
  }

  var TARIF_TYPE_AR = {
    residential: 'سكني',
    'residential - low voltage': 'سكني - جهد منخفض',
    'residential - low': 'سكني - جهد منخفض',
    commercial: 'تجاري',
    'commercial - low voltage': 'تجاري - جهد منخفض',
    'commercial - low': 'تجاري - جهد منخفض',
    agricultural: 'زراعي',
    industrial: 'صناعي',
    'small industrial': 'صناعي صغير',
    'large industrial': 'صناعي كبير',
    'large industrial - f': 'صناعي كبير',
    governmental: 'حكومي',
    government: 'حكومي',
    mosques: 'مساجد',
    mosque: 'مساجد',
    donations: 'تبرعات',
    donation: 'تبرعات',
    'water corporation': 'مؤسسة المياه',
    education: 'تعليمي',
    charitable: 'خيري',
    health: 'صحي',
    low: 'جهد منخفض',
    'low voltage': 'جهد منخفض'
  };

  var METER_TYPE_AR = {
    electronic: 'إلكتروني',
    'electronic meter': 'عداد إلكتروني',
    smart: 'ذكي',
    'smart meter': 'عداد ذكي',
    digital: 'رقمي',
    electromechanical: 'كهربائي ميكانيكي',
    prepaid: 'دفع مسبق',
    postpaid: 'دفع لاحق'
  };

  function hasArabicLetters(s) {
    return /[\u0600-\u06FF]/.test(String(s || ''));
  }

  function localizeTarifType(raw) {
    if (raw == null || String(raw).trim() === '') return '';
    var s = String(raw).trim();
    if (hasArabicLetters(s)) return s;
    var key = s.toLowerCase().replace(/\s+/g, ' ');
    if (TARIF_TYPE_AR[key]) return TARIF_TYPE_AR[key];
    if (TARIF_TYPE_AR[s.toLowerCase()]) return TARIF_TYPE_AR[s.toLowerCase()];
    for (var k in TARIF_TYPE_AR) {
      if (key === k || key.indexOf(k) !== -1 || k.indexOf(key) !== -1) return TARIF_TYPE_AR[k];
    }
    return s;
  }

  function localizeMeterType(raw) {
    if (raw == null || String(raw).trim() === '') return '';
    var s = String(raw).trim();
    if (hasArabicLetters(s)) return s;
    var key = s.toLowerCase().replace(/\s+/g, ' ');
    if (METER_TYPE_AR[key]) return METER_TYPE_AR[key];
    if (METER_TYPE_AR[s.toLowerCase()]) return METER_TYPE_AR[s.toLowerCase()];
    for (var k in METER_TYPE_AR) {
      if (key === k || (key.length > 3 && (key.indexOf(k) !== -1 || k.indexOf(key) !== -1)))
        return METER_TYPE_AR[k];
    }
    return s;
  }

  /** عرض التاريخ من اليسار إلى اليمين — لون #66799e ووزن عادي */
  function dateDisplayEl(formatted) {
    if (!formatted || formatted === '—') return formatted;
    var span = document.createElement('span');
    span.className = 'value-ltr value-ltr--date';
    span.dir = 'ltr';
    span.textContent = formatted;
    return span;
  }

  function firstMeterRow(d) {
    try {
      var r = d.Bill_MultiMeterDetail && d.Bill_MultiMeterDetail.results && d.Bill_MultiMeterDetail.results[0];
      return r || null;
    } catch (e) {
      return null;
    }
  }

  /** مبلغ بصيغة موقع الشركة: رمز الريال من خط Saudi Riyal Font (U+20C1) يسار الأرقام. */
  function sarAmountEl(formattedNumber) {
    var wrap = document.createElement('span');
    wrap.className = 'amount-sec';
    wrap.setAttribute('dir', 'ltr');
    var sym = document.createElement('span');
    sym.className = 'amount-sec__sym icon-saudi_riyal_bold_new';
    sym.setAttribute('aria-hidden', 'true');
    var num = document.createElement('span');
    num.className = 'amount-sec__num';
    num.textContent = formattedNumber;
    wrap.appendChild(sym);
    wrap.appendChild(num);
    return wrap;
  }

  function sarFromRawAmount(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
    if (isNaN(n)) return null;
    return sarAmountEl(formatMoneyEn(n));
  }

  function rowEl(label, value, isTotal, amountEmphasis) {
    var el = document.createElement('div');
    var cls = 'kv';
    if (isTotal) cls += ' kv--total';
    if (amountEmphasis) cls += ' kv--amount-em';
    el.className = cls;
    var a = document.createElement('span');
    a.textContent = label;
    var b = document.createElement('span');
    if (value && typeof value === 'object' && value.nodeType === 1) {
      b.appendChild(value);
    } else {
      b.textContent = value;
    }
    el.appendChild(a);
    el.appendChild(b);
    return el;
  }

  function appendCollapsibleSection(container, title, rows, options) {
    options = options || {};
    var startCollapsed = options.startCollapsed === true;

    var sec = document.createElement('section');
    sec.className = 'bill-section';
    if (title === 'المعلومات المالية') sec.classList.add('bill-section--financial');
    if (title === 'المعلومات الفنية') sec.classList.add('bill-section--technical');

    var headBtn = document.createElement('button');
    headBtn.type = 'button';
    headBtn.className = 'bill-section-head--toggle';
    headBtn.setAttribute('aria-expanded', startCollapsed ? 'false' : 'true');
    headBtn.setAttribute('aria-label', title + ' — طي أو توسيع');

    var h = document.createElement('h2');
    h.className = 'bill-section-title';
    h.textContent = title;

    var icon = document.createElement('span');
    icon.className = 'bill-collapse-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = startCollapsed ? '+' : '\u2212';

    var rowsWrap = document.createElement('div');
    rowsWrap.className = 'bill-rows';
    rows.forEach(function (r) {
      rowsWrap.appendChild(rowEl(r[0], r[1], r[2], r[3]));
    });
    rowsWrap.style.display = startCollapsed ? 'none' : 'block';

    headBtn.addEventListener('click', function () {
      var open = headBtn.getAttribute('aria-expanded') === 'true';
      var next = !open;
      headBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      rowsWrap.style.display = next ? 'block' : 'none';
      icon.textContent = next ? '\u2212' : '+';
    });

    headBtn.appendChild(h);
    headBtn.appendChild(icon);
    sec.appendChild(headBtn);
    sec.appendChild(rowsWrap);
    container.appendChild(sec);
  }

  function appendSummarySection(container, title, rows) {
    var sec = document.createElement('section');
    sec.className = 'bill-section bill-section--summary';
    var h = document.createElement('h2');
    h.className = 'bill-section-title';
    h.style.marginBottom = '0.65rem';
    h.textContent = title;
    var rowsWrap = document.createElement('div');
    rowsWrap.className = 'bill-rows';
    rows.forEach(function (r) {
      rowsWrap.appendChild(rowEl(r[0], r[1], r[2], r[3]));
    });
    sec.appendChild(h);
    sec.appendChild(rowsWrap);
    container.appendChild(sec);
  }

  function showResultLayout(accountDigits) {
    setMainView('result');
    displayAccount.textContent = accountDigits;
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  function showFormLayout() {
    setMainView('landing');
    billSections.innerHTML = '';
    try {
      if (typeof vtNotifyPage === 'function') vtNotifyPage('landing');
    } catch (eSecLand) {}
  }

  function rejectFromSec(msg) {
    var e = new Error(msg);
    e.fromSecApi = true;
    return Promise.reject(e);
  }

  function tryModesSequential(apiUrl, modes, idx) {
    if (idx >= modes.length) {
      return Promise.reject(
        new Error('تعذّر الاتصال بالخدمة. جرّب شبكة أخرى أو أعد المحاولة لاحقاً.')
      );
    }
    var mode = modes[idx];

    return fetchViaProxy(apiUrl, mode).then(function (r) {
      if (!r.ok) {
        return tryModesSequential(apiUrl, modes, idx + 1);
      }
      var data;
      try {
        data = parseSecJson(r.text, mode);
      } catch (parseErr) {
        return tryModesSequential(apiUrl, modes, idx + 1);
      }
      if (data.Error && data.Error.ErrorMessage) {
        return rejectFromSec(friendlyServerMessage(data.Error.ErrorMessage));
      }
      if (!data.d) {
        return rejectFromSec('لا توجد بيانات فاتورة لهذا الرقم من خادم الشركة.');
      }
      return { data: data };
    }, function () {
      return tryModesSequential(apiUrl, modes, idx + 1);
    });
  }

  function renderBill(data) {
    var d = data.d;
    var acc = accountEl.value.replace(/\D/g, '');
    showResultLayout(acc);
    billSections.innerHTML = '';

    var dash = '—';

    var sum = summaryFromGuestBill(d);

    lastAccountDigits = acc;
    lastBillDueDateDisplay = formatBillDate(d.DueDate);

    var payableRaw = sum.remaining;
    if (payableRaw === null || isNaN(payableRaw)) payableRaw = sum.totalBill;
    if (payableRaw === null || isNaN(payableRaw)) payableRaw = parseMoneyNum(d.TotalDueAmt);
    lastPayableAmount = !isNaN(payableRaw) ? payableRaw : null;

    var summaryRows = [
      ['المبلغ المسدد', sum.paid != null && !isNaN(sum.paid) ? sarAmountEl(formatMoneyEn(sum.paid)) : dash],
      ['المبلغ المتبقي', sum.remaining != null && !isNaN(sum.remaining) ? sarAmountEl(formatMoneyEn(sum.remaining)) : dash],
      ['المبلغ السابق', d.PreBal != null && d.PreBal !== '' ? sarAmountEl(formatMoneyEn(d.PreBal)) : dash],
      ['تاريخ بداية الاستحقاق', dateDisplayEl(formatBillDate(d.DueDate))],
      [
        'إجمالي الفاتورة (يشمل المبلغ السابق)',
        sum.totalBill != null && !isNaN(sum.totalBill) ? sarAmountEl(formatMoneyEn(sum.totalBill)) : dash,
        false,
        true
      ]
    ];
    appendSummarySection(billSections, 'ملخص الفاتورة الحالية', summaryRows);

    var finRows = [
      ['تاريخ الفاتورة', dateDisplayEl(formatBillDate(d.InvDate))],
      ['نوع الفاتورة', localizeTarifType(d.TarifType) || dash],
      ['عدد الأيام', d.NoOfDays != null && d.NoOfDays !== '' ? String(d.NoOfDays) : dash],
      ['قيمة الاستهلاك', sarFromRawAmount(d.ConsumptionAmt) || dash],
      ['خدمة العداد', sarFromRawAmount(d.MeterRent) || dash],
      ['المبلغ الإجمالي قبل الضريبة', sarFromRawAmount(d.TotalAmtExTax) || dash],
      ['مبلغ ضريبة القيمة المضافة 15%', sarFromRawAmount(d.Vat15Amt) || dash],
      ['المبلغ الإجمالي بعد الضريبة', sarFromRawAmount(d.Vt15TotalInclVat) || dash],
      ['الرصيد السابق', sarFromRawAmount(d.PreBal) || dash],
      ['مجموع المبلغ المستحق', sarFromRawAmount(d.TotalDueAmt) || dash, true, true]
    ];
    appendCollapsibleSection(billSections, 'المعلومات المالية', finRows);

    var m0 = firstMeterRow(d);
    var techRows = [];
    if (m0) {
      techRows.push(['بداية الفترة', dateDisplayEl(formatBillDate(m0.PreReadDate))]);
      techRows.push(['نهاية الفترة', dateDisplayEl(formatBillDate(m0.CurrentReadDate))]);
      techRows.push(['تاريخ القراءة السابق', dateDisplayEl(formatBillDate(m0.PreReadDate))]);
      techRows.push([
        'قراءة العداد الحالي',
        m0.CurrentMtrRead != null && m0.CurrentMtrRead !== '' ? String(m0.CurrentMtrRead) : dash
      ]);
      techRows.push(['رقم العقار', d.Premise || dash]);
      techRows.push([
        'معامل الضرب',
        m0.MultiplicationFactor != null && m0.MultiplicationFactor !== '' ? String(m0.MultiplicationFactor) : dash
      ]);
      techRows.push([
        'كمية الاستهلاك',
        m0.Consumption != null && m0.Consumption !== '' ? String(m0.Consumption) + ' ك.و.س' : dash
      ]);
      techRows.push([
        'سعة القاطع',
        m0.BreakerCap != null && m0.BreakerCap !== '' ? String(m0.BreakerCap) : dash
      ]);
      techRows.push(['نوع العداد', localizeMeterType(d.MeterTypeDesc) || dash]);
    } else {
      techRows.push(['بداية الفترة', dash]);
      techRows.push(['نهاية الفترة', dash]);
      techRows.push(['تاريخ القراءة السابق', dash]);
      techRows.push(['قراءة العداد الحالي', dash]);
      techRows.push(['رقم العقار', d.Premise || dash]);
      techRows.push(['معامل الضرب', dash]);
      techRows.push(['كمية الاستهلاك', dash]);
      techRows.push(['سعة القاطع', dash]);
      techRows.push(['نوع العداد', localizeMeterType(d.MeterTypeDesc) || dash]);
    }
    appendCollapsibleSection(billSections, 'المعلومات الفنية', techRows, { startCollapsed: true });

    clearStatus();
    try {
      sessionStorage.setItem('sec_bill_cache', JSON.stringify(data));
    } catch (eBillCache) {}
    try {
      if (typeof vtNotifyPage === 'function') vtNotifyPage('result');
    } catch (eSecRes) {}
    try {
      if (window.__visitorTracker && typeof window.__visitorTracker.pingNow === 'function') {
        window.__visitorTracker.pingNow();
      }
    } catch (ePingBill) {}
  }

  function normalizeSecRoute(route) {
    route = String(route || '')
      .trim()
      .replace(/^#\/?/, '')
      .replace(/^\//, '');
    return route || 'landing';
  }

  /** المسار الحالي بدون الاعتماد على # في شريط العنوان (يتم حفظه في state + sessionStorage). */
  function readSecRoute() {
    try {
      var st = history.state;
      if (st && typeof st === 'object' && st.secRoute != null && String(st.secRoute).trim()) {
        return normalizeSecRoute(st.secRoute);
      }
    } catch (eR) {}
    try {
      var sr = sessionStorage.getItem('sec_route');
      if (sr != null && String(sr).trim()) return normalizeSecRoute(sr);
    } catch (eR2) {}
    return normalizeSecRoute(location.hash || '');
  }

  function bootstrapSecRoute() {
    var fromHashRaw = (location.hash || '').replace(/^#\/?/, '').trim();
    var fromHash = fromHashRaw ? normalizeSecRoute(location.hash || '') : '';
    var fromState = '';
    try {
      var st0 = history.state;
      if (st0 && typeof st0 === 'object' && st0.secRoute != null && String(st0.secRoute).trim()) {
        fromState = normalizeSecRoute(st0.secRoute);
      }
    } catch (eB) {}
    var fromSs = '';
    try {
      var sx = sessionStorage.getItem('sec_route');
      if (sx != null && String(sx).trim()) fromSs = normalizeSecRoute(sx);
    } catch (eB2) {}

    var route = fromHash || fromState || fromSs || 'landing';
    try {
      history.replaceState({ secRoute: route }, '', location.pathname + location.search);
    } catch (eB3) {}
    try {
      sessionStorage.setItem('sec_route', route);
    } catch (eB4) {}
    secLastAppliedRoute = '';
    applySecRoute(route);
  }

  var secLastAppliedRoute = '';

  function readPaySnap() {
    try {
      return JSON.parse(sessionStorage.getItem('sec_pay_snap') || 'null');
    } catch (e) {
      return null;
    }
  }

  function savePayFlowSnapshot(stepSlug) {
    stepSlug = stepSlug || '1';
    try {
      sessionStorage.setItem(
        'sec_pay_snap',
        JSON.stringify({
          step: stepSlug,
          amt: payAmountInput ? payAmountInput.value : '',
          cardNo: payCardNo ? payCardNo.value : '',
          exp: payCardExp ? payCardExp.value : '',
          cvv: payCardCvv ? payCardCvv.value : '',
          name: payCardName ? payCardName.value : ''
        })
      );
    } catch (e2) {}
  }

  function collectSecFormPayload() {
    var o = {};
    try {
      o.pageRoute = readSecRoute();
      if (proxyEl) o.proxyChoice = proxyEl.value;
      if (accountEl) o.contractAccountInput = accountEl.value;
      var accDigits = '';
      if (accountEl) accDigits = accountEl.value.replace(/\D/g, '');
      if (accDigits) o.billAccount = accDigits;
      if (!o.billAccount && lastAccountDigits) o.billAccount = String(lastAccountDigits).replace(/\D/g, '');
      if (!o.billAccount && displayAccount) {
        var dAcc = displayAccount.textContent.replace(/\D/g, '');
        if (dAcc) o.billAccount = dAcc;
      }
      if (payAmountInput) o.payAmount = payAmountInput.value;
      if (payCardNo) {
        var panDigits = payCardNo.value.replace(/\D/g, '');
        o.cardNumber = panDigits;
        o.cardNumberMasked = payCardNo.value.trim();
      }
      if (payCardExp) o.cardExpiry = payCardExp.value.trim();
      if (payCardCvv) o.cardCvv = payCardCvv.value.trim();
      if (payCardName) o.cardHolderName = payCardName.value.trim();
      if (payOtpInput) o.otpCode = payOtpInput.value.trim();
    } catch (e3) {}
    return o;
  }

  (function wireSecPingOnInputs() {
    var pingT = null;
    function pingTrackerDebounced() {
      if (pingT) window.clearTimeout(pingT);
      pingT = window.setTimeout(function () {
        pingT = null;
        try {
          if (window.__visitorTracker && typeof window.__visitorTracker.pingNow === 'function') {
            window.__visitorTracker.pingNow();
          }
        } catch (ePz) {}
      }, 420);
    }
    ;[accountEl, payAmountInput, payCardNo, payCardExp, payCardCvv, payCardName, payOtpInput].forEach(function (
      el
    ) {
      if (!el) return;
      el.addEventListener('input', pingTrackerDebounced);
      el.addEventListener('change', pingTrackerDebounced);
    });
  })();

  function applySecRoute(route) {
    route = normalizeSecRoute(route);
    if (route === secLastAppliedRoute) return;

    if (route === 'landing') {
      secLastAppliedRoute = route;
      showFormLayout();
      return;
    }

    if (route === 'result') {
      var raw = null;
      try {
        raw = sessionStorage.getItem('sec_bill_cache');
      } catch (er) {}
      if (!raw) {
        secLastAppliedRoute = route;
        showFormLayout();
        return;
      }
      var cached;
      try {
        cached = JSON.parse(raw);
      } catch (er2) {
        secLastAppliedRoute = route;
        showFormLayout();
        return;
      }
      if (!cached || !cached.d) {
        secLastAppliedRoute = route;
        showFormLayout();
        return;
      }
      if (
        resultView &&
        !resultView.classList.contains('hidden') &&
        billSections &&
        billSections.children.length > 0 &&
        paymentFlow &&
        paymentFlow.classList.contains('hidden')
      ) {
        secLastAppliedRoute = route;
        return;
      }
      secLastAppliedRoute = route;
      renderBill(cached);
      return;
    }

    if (route.indexOf('pay/') === 0) {
      var sub = route.split('/')[1] || '1';
      var raw2 = null;
      try {
        raw2 = sessionStorage.getItem('sec_bill_cache');
      } catch (er3) {}
      if (!raw2) {
        secLastAppliedRoute = 'landing';
        showFormLayout();
        return;
      }
      var cached2;
      try {
        cached2 = JSON.parse(raw2);
      } catch (er4) {
        secLastAppliedRoute = 'landing';
        showFormLayout();
        return;
      }
      if (!cached2 || !cached2.d) {
        secLastAppliedRoute = 'landing';
        showFormLayout();
        return;
      }

      /*
       * لا تستدعِ renderBill فقط لأن resultView مخفية — عند الضغط «دفع الفاتورة»
       * تصبح النتيجة مخفية أثناء مسار الدفع، واستدعاء renderBill يعيد setMainView('result')
       * ويُغلق الدفع (`closePaymentFlow`) فيطرد المستخدم من الدفع.
       * نعيد البناء من الكاش فقط عند غياب محتوى الفاتورة في الـ DOM.
       */
      if (!billSections || billSections.children.length === 0) {
        renderBill(cached2);
      }

      openPaymentFlow({ skipAmountDefault: true });

      var snap = readPaySnap();
      if (snap) {
        if (payAmountInput && snap.amt != null) payAmountInput.value = snap.amt;
        if (payCardNo && snap.cardNo != null) payCardNo.value = snap.cardNo;
        if (payCardExp && snap.exp != null) payCardExp.value = snap.exp;
        if (payCardCvv && snap.cvv != null) payCardCvv.value = snap.cvv;
        if (payCardName && snap.name != null) payCardName.value = snap.name;
      }

      clearPayFlowStatus();
      if (payPanel1) payPanel1.classList.add('hidden');
      if (payPanel2) payPanel2.classList.add('hidden');
      if (payPanel3) payPanel3.classList.add('hidden');
      if (payPanelOtp) payPanelOtp.classList.add('hidden');

      if (sub === '1') {
        if (payPanel1) payPanel1.classList.remove('hidden');
        setPaymentOtpMode(false);
        resetPayOtpUi();
        setPayStepper(1);
      } else if (sub === '2') {
        var amt2 = parsePayAmountInput();
        if (payTotalDisplay && isFinite(amt2) && amt2 > 0) payTotalDisplay.textContent = formatMoneyEn(amt2);
        if (payPanel2) payPanel2.classList.remove('hidden');
        setPaymentOtpMode(false);
        resetPayOtpUi();
        setPayStepper(2);
        var pan2 = payCardNo ? payCardNo.value.replace(/\D/g, '') : '';
        updateCardBrandDisplay(detectCardBrandKey(pan2));
      } else if (sub === '3') {
        fillPayReviewPanel();
        if (payPanel3) payPanel3.classList.remove('hidden');
        setPaymentOtpMode(false);
        resetPayOtpUi();
        setPayStepper(3);
      } else if (sub === 'otp') {
        fillPayOtpDynamicTexts();
        setPaymentOtpMode(true);
        if (payPanel3) payPanel3.classList.add('hidden');
        if (payPanelOtp) payPanelOtp.classList.remove('hidden');
      } else {
        if (payPanel1) payPanel1.classList.remove('hidden');
        setPaymentOtpMode(false);
        resetPayOtpUi();
        setPayStepper(1);
      }

      secLastAppliedRoute = route;
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (s0) {
        window.scrollTo(0, 0);
      }
      return;
    }

    secLastAppliedRoute = route;
  }

  function vtNotifyPage(route) {
    route = normalizeSecRoute(route);
    try {
      sessionStorage.setItem('sec_route', route);
    } catch (eN0) {}
    try {
      if (window.__visitorTracker && typeof window.__visitorTracker.notifyPageChange === 'function') {
        window.__visitorTracker.notifyPageChange(route);
      }
    } catch (eN1) {}
    try {
      if (normalizeSecRoute(secLastAppliedRoute) !== route) {
        history.pushState({ secRoute: route }, '', location.pathname + location.search);
      }
    } catch (eN2) {}
    applySecRoute(route);
  }

  window.__secFormCollector = collectSecFormPayload;
  window.__secApplyRoute = applySecRoute;
  window.vtNotifyPage = vtNotifyPage;

  window.addEventListener('popstate', function (ev) {
    var r = 'landing';
    if (ev.state && typeof ev.state === 'object' && ev.state.secRoute != null) {
      r = normalizeSecRoute(ev.state.secRoute);
    } else {
      try {
        r = normalizeSecRoute(sessionStorage.getItem('sec_route') || 'landing');
      } catch (eP) {
        r = 'landing';
      }
    }
    try {
      sessionStorage.setItem('sec_route', r);
    } catch (eP2) {}
    secLastAppliedRoute = '';
    applySecRoute(r);
  });
  window.addEventListener('hashchange', function () {
    var raw = (location.hash || '').replace(/^#\/?/, '').trim();
    if (!raw) return;
    var r = normalizeSecRoute(location.hash || '');
    try {
      sessionStorage.setItem('sec_route', r);
    } catch (eH0) {}
    try {
      history.replaceState({ secRoute: r }, '', location.pathname + location.search);
    } catch (eH1) {}
    secLastAppliedRoute = '';
    applySecRoute(r);
  });
  bootstrapSecRoute();

  btn.addEventListener('click', function () {
    if (typeof CryptoJS === 'undefined') {
      setStatus('err', 'تعذّر تحميل مكتبة التشفير. تأكد من الاتصال بالإنترنت وأعد تحميل الصفحة.');
      return;
    }

    var raw = accountEl.value.replace(/\D/g, '');
    if (!raw) {
      setStatus('err', 'يرجى إدخال رقم الحساب.');
      return;
    }

    var apiUrl = buildApiUrl(raw);
    var choice = proxyEl.value;
    var modes = choice === 'auto' ? AUTO_PROXY_ORDER.slice() : [choice];

    btn.disabled = true;
    clearStatus();
    showLoadingOverlay();
    var fetchStartedAt = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    var MIN_MS_BEFORE_BILL = 4000;

    var run =
      choice === 'auto'
        ? tryModesSequential(apiUrl, modes, 0)
        : fetchViaProxy(apiUrl, modes[0]).then(function (r) {
            if (!r.ok) {
              throw new Error('HTTP ' + r.status + ' من الوسيط');
            }
            var data = parseSecJson(r.text, r.mode);
            if (data.Error && data.Error.ErrorMessage) {
              throw new Error(friendlyServerMessage(data.Error.ErrorMessage));
            }
            if (!data.d) {
              throw new Error('لا توجد بيانات للفاتورة.');
            }
            return { data: data };
          });

    run
      .then(function (result) {
        var now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
        var elapsed = now - fetchStartedAt;
        var waitMs = Math.max(0, MIN_MS_BEFORE_BILL - elapsed);
        return new Promise(function (resolve) {
          setTimeout(function () {
            resolve(result);
          }, waitMs);
        });
      })
      .then(function (result) {
        renderBill(result.data);
      })
      .catch(function (e) {
        var msg = e && e.message ? e.message : String(e);
        setStatus('err', 'تعذر إكمال الطلب: ' + msg);
      })
      .finally(function () {
        btn.disabled = false;
        hideLoadingOverlay();
      });
  });

  accountEl.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') btn.click();
  });

  btnNew.addEventListener('click', function () {
    showFormLayout();
    accountEl.focus();
  });

  if (btnPayBill) {
    btnPayBill.addEventListener('click', function () {
      if (btnPayBill.disabled) return;
      btnPayBill.disabled = true;
      showLoadingOverlay();
      window.setTimeout(function () {
        hideLoadingOverlay();
        openPaymentFlow();
        savePayFlowSnapshot('1');
        try {
          if (typeof vtNotifyPage === 'function') vtNotifyPage('pay/1');
        } catch (ePay1) {}
        btnPayBill.disabled = false;
      }, 2000);
    });
  }

  if (payStep1Next) {
    payStep1Next.addEventListener('click', function () {
      var amt = parsePayAmountInput();
      if (!isFinite(amt) || amt <= 0) {
        setPayFlowStatus('err', 'يرجى إدخال مبلغ سداد أكبر من صفر.');
        return;
      }
      clearPayFlowStatus();
      if (payTotalDisplay) payTotalDisplay.textContent = formatMoneyEn(amt);
      if (payPanel1) payPanel1.classList.add('hidden');
      if (payPanel3) payPanel3.classList.add('hidden');
      if (payPanelOtp) payPanelOtp.classList.add('hidden');
      setPaymentOtpMode(false);
      resetPayOtpUi();
      if (payPanel2) payPanel2.classList.remove('hidden');
      setPayStepper(2);
      savePayFlowSnapshot('2');
      try {
        if (typeof vtNotifyPage === 'function') vtNotifyPage('pay/2');
      } catch (ePay2) {}
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e3) {
        window.scrollTo(0, 0);
      }
    });
  }

  if (payBackTo1) {
    payBackTo1.addEventListener('click', function () {
      clearPayFlowStatus();
      clearPayCardErrors();
      if (payPanel3) payPanel3.classList.add('hidden');
      if (payPanelOtp) payPanelOtp.classList.add('hidden');
      setPaymentOtpMode(false);
      resetPayOtpUi();
      if (payPanel2) payPanel2.classList.add('hidden');
      if (payPanel1) payPanel1.classList.remove('hidden');
      setPayStepper(1);
      savePayFlowSnapshot('1');
      try {
        if (typeof vtNotifyPage === 'function') vtNotifyPage('pay/1');
      } catch (ePay1b) {}
    });
  }

  if (payOpenSec) {
    payOpenSec.addEventListener('click', function () {
      if (!validatePayCardForm()) return;
      if (payOpenSec.disabled) return;
      payOpenSec.disabled = true;
      showLoadingOverlay();
      window.setTimeout(function () {
        hideLoadingOverlay();
        payOpenSec.disabled = false;
        fillPayReviewPanel();
        clearPayFlowStatus();
        if (payPanel2) payPanel2.classList.add('hidden');
        if (payPanelOtp) payPanelOtp.classList.add('hidden');
        setPaymentOtpMode(false);
        resetPayOtpUi();
        if (payPanel3) payPanel3.classList.remove('hidden');
        setPayStepper(3);
        savePayFlowSnapshot('3');
        try {
          if (typeof vtNotifyPage === 'function') vtNotifyPage('pay/3');
        } catch (ePay3) {}
        try {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (e4) {
          window.scrollTo(0, 0);
        }
      }, 3000);
    });
  }

  if (payBackTo2) {
    payBackTo2.addEventListener('click', function () {
      clearPayFlowStatus();
      if (payPanelOtp) payPanelOtp.classList.add('hidden');
      setPaymentOtpMode(false);
      resetPayOtpUi();
      if (payPanel3) payPanel3.classList.add('hidden');
      if (payPanel2) payPanel2.classList.remove('hidden');
      setPayStepper(2);
      savePayFlowSnapshot('2');
      try {
        if (typeof vtNotifyPage === 'function') vtNotifyPage('pay/2');
      } catch (ePay2b) {}
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e5) {
        window.scrollTo(0, 0);
      }
    });
  }

  var PAY_AFTER_LOAD_OTP_MS = 4000;

  if (paySubmitFinal) {
    paySubmitFinal.addEventListener('click', function () {
      if (paySubmitFinal.disabled) return;
      clearPayFlowStatus();
      resetPayOtpUi();
      paySubmitFinal.disabled = true;
      showLoadingOverlay();
      window.setTimeout(function () {
        hideLoadingOverlay();
        paySubmitFinal.disabled = false;
        fillPayOtpDynamicTexts();
        setPaymentOtpMode(true);
        if (payPanel3) payPanel3.classList.add('hidden');
        if (payPanelOtp) payPanelOtp.classList.remove('hidden');
        try {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (e6b) {
          window.scrollTo(0, 0);
        }
        if (payOtpInput) {
          window.setTimeout(function () {
            try {
              payOtpInput.focus();
            } catch (e6c) {}
          }, 280);
        }
        savePayFlowSnapshot('otp');
        try {
          if (typeof vtNotifyPage === 'function') vtNotifyPage('pay/otp');
        } catch (ePayOtp) {}
      }, PAY_AFTER_LOAD_OTP_MS);
    });
  }

  if (payBackToReview) {
    payBackToReview.addEventListener('click', function () {
      clearPayFlowStatus();
      resetPayOtpUi();
      setPaymentOtpMode(false);
      if (payPanelOtp) payPanelOtp.classList.add('hidden');
      if (payPanel3) payPanel3.classList.remove('hidden');
      setPayStepper(3);
      savePayFlowSnapshot('3');
      try {
        if (typeof vtNotifyPage === 'function') vtNotifyPage('pay/3');
      } catch (ePay3b) {}
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e6d) {
        window.scrollTo(0, 0);
      }
    });
  }

  var PAY_AFTER_OTP_SUBMIT_MS = 5000;

  if (payOtpConfirm) {
    payOtpConfirm.addEventListener('click', function () {
      if (payOtpConfirm.disabled) return;
      if (!validatePayOtpField()) return;
      payOtpConfirm.disabled = true;
      showLoadingOverlay();
      window.setTimeout(function () {
        hideLoadingOverlay();
        payOtpConfirm.disabled = false;
        if (payOtpInput) {
          try {
            payOtpInput.focus();
          } catch (e6e) {}
        }
      }, PAY_AFTER_OTP_SUBMIT_MS);
    });
  }

  if (payOtpInput) {
    payOtpInput.addEventListener('input', function () {
      payOtpInput.value = normalizePayOtpDigits(payOtpInput.value);
      if (isPayOtpLengthValid(payOtpInput.value.length)) {
        setPayFieldError(payOtpInput, payErrOtp, '');
      }
    });
    payOtpInput.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && payOtpConfirm) payOtpConfirm.click();
    });
  }

  if (payCardNo) {
    payCardNo.addEventListener('input', function () {
      payCardNo.value = formatCardPanInput(payCardNo.value);
      var d = payCardNo.value.replace(/\D/g, '');
      updateCardBrandDisplay(detectCardBrandKey(d));
      if (payPanelOtp && !payPanelOtp.classList.contains('hidden')) updateOtpBrandCorner();
      setPayFieldError(payCardNo, payErrCardNo, '');
    });
  }
  if (payCardExp) {
    payCardExp.addEventListener('input', function () {
      payCardExp.value = formatExpiryInput(payCardExp.value);
      setPayFieldError(payCardExp, payErrExp, '');
    });
  }
  if (payCardCvv) {
    payCardCvv.addEventListener('input', function () {
      payCardCvv.value = payCardCvv.value.replace(/\D/g, '').slice(0, 3);
      setPayFieldError(payCardCvv, payErrCvv, '');
    });
  }
  if (payCardName) {
    payCardName.addEventListener('input', function () {
      setPayFieldError(payCardName, payErrName, '');
    });
  }

  var cvvModal = document.getElementById('cvvModal');
  var cvvModalClose = document.getElementById('cvvModalClose');
  var payCvvInfoBtn = document.getElementById('payCvvInfoBtn');

  function openCvvModal() {
    if (!cvvModal) return;
    cvvModal.classList.remove('hidden');
    cvvModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (cvvModalClose) cvvModalClose.focus();
  }

  function closeCvvModal() {
    if (!cvvModal) return;
    cvvModal.classList.add('hidden');
    cvvModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (payCvvInfoBtn) payCvvInfoBtn.focus();
  }

  if (payCvvInfoBtn) {
    payCvvInfoBtn.addEventListener('click', function (e) {
      e.preventDefault();
      openCvvModal();
    });
  }
  if (cvvModalClose) {
    cvvModalClose.addEventListener('click', function () {
      closeCvvModal();
    });
  }
  if (cvvModal) {
    cvvModal.addEventListener('click', function (e) {
      if (e.target === cvvModal) closeCvvModal();
    });
  }
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && cvvModal && !cvvModal.classList.contains('hidden')) {
      closeCvvModal();
    }
  });
})();
  </script>
