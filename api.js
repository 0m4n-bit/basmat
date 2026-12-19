/* بصمة التميّز – الاتصال بخادم Apps Script عبر fetch (بدون google.script.run) */
(function () {
  'use strict';
  function call(fn, args) {
    var url = window.BASMAT_API;
    if (!url || url.indexOf('PUT_') === 0) return Promise.reject(new Error('لم يُضبط رابط الخادم في config.js'));
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 90000) : null;
    return fetch(url, {
      signal: ctrl ? ctrl.signal : undefined,
      method: 'POST',
      // text/plain يجعل الطلب "بسيطاً" فلا يحتاج Apps Script إلى دعم CORS preflight
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fn, args: args || [] }),
      redirect: 'follow',
      credentials: 'omit'
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('تعذّر الاتصال بالخادم (' + r.status + ')');
      return r.text();
    }, function (e) {
      if (timer) clearTimeout(timer);
      if (e && e.name === 'AbortError') throw new Error('الخادم لم يستجب. حاولي مرة أخرى بعد قليل.');
      var ne = new Error('تعذّر الاتصال بالخادم. يبدو أن الإنترنت ضعيف أو متقطع – حاولي مرة أخرى بعد قليل، أو جرّبي شبكة أخرى (واي فاي / بيانات الجوال).');
      ne.network = true; throw ne;
    }).then(function (t) {
      var x;
      try { x = JSON.parse(t); } catch (e) { throw new Error('استجابة غير متوقعة من الخادم'); }
      return x;
    });
  }
  /* يُرجع وعداً بالبيانات، أو يرفض بخطأ يحمل auth=true إن انتهت الجلسة */
  /* إعادة محاولة تلقائية عند انقطاع الشبكة فقط (لا عند أخطاء الخادم): للقراءة دائماً، وللإرسال فقط إن كان يحمل رقم إرسال cid يمنع التكرار */
  var SAFE = { publicForm: 1, reviewGet: 1, gradesInfo: 1, printDoc: 1, profileGet: 1 };
  function withRetry(fn, args, left, wait) {
    return call(fn, args).then(null, function (e) {
      if (!e || !e.network || left <= 0) throw e;
      if (window.basmatOnRetry) try { window.basmatOnRetry(fn); } catch (x) {}
      return new Promise(function (r) { setTimeout(r, wait); }).then(function () { return withRetry(fn, args, left - 1, wait * 2); });
    });
  }
  window.basmatRpc = function (fn, args) {
    var p = args && args[1];
    var retry = SAFE[fn] || (fn === 'publicSubmit' && p && p.cid);
    return (retry ? withRetry(fn, args, 3, 1500) : call(fn, args)).then(function (x) {
      if (x.ok) return x.data;
      var err = new Error(x.error || 'خطأ غير معروف');
      err.auth = !!x.auth;
      throw err;
    });
  };
})();
