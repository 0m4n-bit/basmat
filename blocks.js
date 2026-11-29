/* بصمة التميّز – عرض مستند الكتل كـ HTML (مشترك بين صفحة الطباعة وصفحة المراجعة والتوقيع) */
(function (root) {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function table(b) {
    var rows = (b.rows || []).slice();
    var width = b.groups ? b.groups.reduce(function (n, g) { return n + (g.span || 1); }, 0) : b.head.length;
    var n = Math.max(0, (b.minRows || 0) - rows.length);
    for (var i = 0; i < n; i++) { var e = []; for (var k = 0; k < width; k++) e.push(' '); rows.push(e); }
    var thead = '';
    if (b.groups) {
      thead = '<tr>' + b.groups.map(function (g) { return '<th class="grp"' + (g.span > 1 ? ' colspan="' + g.span + '"' : '') + (g.rows > 1 ? ' rowspan="' + g.rows + '"' : '') + '>' + esc(g.text) + '</th>'; }).join('') + '</tr>' +
        '<tr>' + b.head.map(function (x) { return '<th class="sub">' + esc(x) + '</th>'; }).join('') + '</tr>';
    } else thead = '<tr>' + b.head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr>';
    var cls = [b.small ? 'small' : '', b.marks ? 'marks' : ''].join(' ').trim();
    return '<table' + (cls ? ' class="' + cls + '"' : '') + '><thead>' + thead + '</thead><tbody>' +
      (rows.length ? rows.map(function (r) { return '<tr>' + r.map(function (c) { var m = c === '☑' || c === '☐'; return '<td' + (m ? ' class="mk' + (c === '☑' ? ' on' : '') + '"' : '') + '>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + width + '" style="text-align:center;color:#8B7984">لا توجد بيانات</td></tr>') + '</tbody></table>';
  }
  function block(b) {
    if (b.type === 'h') return '<h2>' + esc(b.text) + '</h2>';
    if (b.type === 'h2') return '<h3>' + esc(b.text) + '</h3>';
    if (b.type === 'break') return '<div class="brk"></div>';
    if (b.type === 'kv') return '<table class="kv"><tbody>' + b.rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table>';
    if (b.type === 'table') return table(b);
    if (b.type === 'kv3') return '<div class="kv3">' + b.rows.map(function (r) { return '<div><b>' + esc(r[0]) + ':</b> <span>' + esc(r[1]) + '</span></div>'; }).join('') + '</div>';
    if (b.type === 'text') return (b.title ? '<h3>' + esc(b.title) + '</h3>' : '') + '<div class="txt">' + esc(b.text) + '</div>';
    if (b.type === 'list') return '<h3>' + esc(b.title) + '</h3>' + (b.items && b.items.length ? '<ul>' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<div class="txt"></div>');
    if (b.type === 'sign') return '<div class="sign">' + b.names.map(function (x) { return '<div>' + esc(x) + '<span>التوقيع</span></div>'; }).join('') + '</div>';
    if (b.type === 'review') {
      var sig = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(b.signature || '') ? '<img alt="التوقيع" src="' + b.signature + '">' : '';
      return '<div class="review"><h3>ملاحظات وتوقيع ' + esc(b.role || 'المراجِع') + '</h3>' +
        '<table class="kv"><tbody><tr><td>الاسم</td><td>' + esc(b.name) + '</td></tr><tr><td>الصفة</td><td>' + esc(b.role) + '</td></tr><tr><td>التاريخ</td><td>' + esc(b.date) + '</td></tr></tbody></table>' +
        '<div class="txt">' + esc(b.notes || 'لا توجد ملاحظات') + '</div><div class="sig">التوقيع: <span>' + sig + '</span></div></div>';
    }
    return '';
  }
  function html(D, opts) {
    opts = opts || {};
    var h = opts.noHead ? '' : '<div class="head"><div class="min">سلطنة عُمان · وزارة التعليم' + (D.subtitle ? ' · ' + esc(D.subtitle) : '') + '</div><h1>' + esc(D.title) + '</h1></div>';
    (D.blocks || []).forEach(function (b) { h += block(b); });
    return h;
  }
  root.BasmatBlocks = { html: html, esc: esc };
})(window);
