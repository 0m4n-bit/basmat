/* بصمة التميّز – قراءة ملف ردود Google Forms (CSV) وتحويله إلى نموذج وردود المنصة.
 * - الأسئلة الشبكية «… [عبارة]» المتتالية تصبح جدولاً واحداً (grid) لكل قسم.
 * - الأسئلة ذات الخيارات القليلة تصبح اختياراً (radio)، والباقي نصاً مفتوحاً.
 * - مقاييس معروفة (أوافق بشدة…، راضٍ جدًا…، بدرجة كبيرة…، نعم/إلى حد ما/لا) تُرتّب من الأعلى للأدنى وتُكمّل. */
(function (root) {
  'use strict';

  function parseCsv(text) {
    text = String(text || '').replace(/^﻿/, '');
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  function norm(s) {
    return String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
  }
  var SCALES = [
    ['أوافق بشدة', 'أوافق', 'محايد', 'لا أوافق', 'لا أوافق بشدة'],
    ['راضٍ جدًا', 'راضٍ', 'محايد', 'غير راضٍ', 'غير راضٍ إطلاقًا'],
    ['راضية جدًا', 'راضية', 'محايدة', 'غير راضية', 'غير راضية إطلاقًا'],
    ['بدرجة كبيرة جدًا', 'بدرجة كبيرة', 'بدرجة متوسطة', 'بدرجة قليلة', 'بدرجة قليلة جدًا'],
    ['ممتاز', 'جيد جدًا', 'جيد', 'مقبول', 'ضعيف'],
    ['دائمًا', 'غالبًا', 'أحيانًا', 'نادرًا', 'أبدًا'],
    ['نعم', 'إلى حد ما', 'لا']
  ];
  /** يرتب القيم حسب مقياس معروف إن انطبقت كلها عليه، ويعيد القيم الأصلية كما كُتبت في الملف */
  function orderOptions(values) {
    var vals = values.filter(function (v) { return v !== ''; });
    for (var s = 0; s < SCALES.length; s++) {
      var sc = SCALES[s], nsc = sc.map(norm);
      if (vals.length && vals.every(function (v) { return nsc.indexOf(norm(v)) >= 0; })) {
        return sc.map(function (opt, i) {
          var hit = vals.filter(function (v) { return norm(v) === nsc[i]; })[0];
          return hit || opt;
        });
      }
    }
    return null;
  }

  function parseTime(s) {
    s = String(s || '').trim();
    var m = /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(ص|م|AM|PM|am|pm)?/.exec(s);
    var mm = null;
    if (!m) {
      mm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?/.exec(s);
      if (!mm) return '';
      m = [mm[0], mm[3], mm[1], mm[2], mm[4], mm[5], mm[6], mm[7]];
    }
    var h = Number(m[4]), ap = (m[7] || '').toLowerCase();
    if ((ap === 'م' || ap === 'pm') && h < 12) h += 12;
    if ((ap === 'ص' || ap === 'am') && h === 12) h = 0;
    var p = function (n) { return ('0' + n).slice(-2); };
    return m[1] + '-' + p(m[2]) + '-' + p(m[3]) + 'T' + p(h) + ':' + p(m[5]) + ':' + p(m[6] || 0);
  }

  function cleanParts(h) {
    return String(h || '').split(/\n/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return x; });
  }

  /** rows: مصفوفة CSV (الصف الأول رؤوس). يعيد { fields, responses, stats } */
  function build(rows) {
    if (!rows || rows.length < 2) throw new Error('الملف لا يحتوي ردوداً');
    var head = rows[0], data = rows.slice(1);
    var col = function (i) { return data.map(function (r) { return String(r[i] == null ? '' : r[i]).trim(); }); };
    var fields = [], map = [], timeCol = -1, n = 0, curGrid = null;
    for (var i = 0; i < head.length; i++) {
      var parts = cleanParts(head[i]), vals = col(i), any = vals.some(function (v) { return v; });
      var joined = parts.join(' ');
      if (i === 0 && /طابع زمني|Timestamp|الطابع الزمني/i.test(joined)) { timeCol = i; continue; }
      if (!any) continue;
      var last = parts[parts.length - 1] || '';
      var gm = /^(.*?)\[(.+)\]\s*$/.exec(last);
      if (gm) {
        var section = parts.slice(0, -1).join(' – ');
        var key = section + '|' + gm[1].trim();
        if (curGrid && curGrid.key === key) {
          curGrid.field.rows.push(gm[2].trim()); curGrid.cols.push(i);
        } else {
          n++;
          curGrid = { key: key, cols: [i], field: { id: 'q' + n, type: 'grid', label: section || gm[1].trim() || 'عبارات', rows: [gm[2].trim()], options: [] }, hint: section ? gm[1].trim() : '' };
          fields.push(curGrid.field); map.push({ grid: curGrid });
        }
        continue;
      }
      curGrid = null;
      n++;
      var label = parts.length ? parts.join(' – ') : 'سؤال ' + n;
      var distinct = [];
      vals.forEach(function (v) { if (v && distinct.indexOf(v) < 0) distinct.push(v); });
      var scale = orderOptions(distinct);
      var maxLen = distinct.reduce(function (m2, v) { return Math.max(m2, v.length); }, 0);
      var answered = vals.filter(function (v) { return v; }).length;
      var f;
      if (scale) f = { id: 'q' + n, type: 'radio', label: label, options: scale };
      else if (distinct.length <= 8 && maxLen <= 40 && answered > distinct.length) {
        var freq = distinct.map(function (v) { return [v, vals.filter(function (x) { return x === v; }).length]; }).sort(function (a, b) { return b[1] - a[1]; });
        f = { id: 'q' + n, type: 'radio', label: label, options: freq.map(function (x) { return x[0]; }) };
      } else f = { id: 'q' + n, type: 'textarea', label: label };
      fields.push(f); map.push({ col: i, field: f });
    }
    // خيارات الجداول
    map.forEach(function (m) {
      if (!m.grid) return;
      var all = [];
      m.grid.cols.forEach(function (c) { col(c).forEach(function (v) { if (v && all.indexOf(v) < 0) all.push(v); }); });
      m.grid.field.options = orderOptions(all) || all;
    });
    var responses = [];
    data.forEach(function (r) {
      var values = {}, has = false;
      map.forEach(function (m) {
        if (m.grid) {
          var f = m.grid.field;
          var ans = m.grid.cols.map(function (c) { var v = String(r[c] == null ? '' : r[c]).trim(); var k = f.options.map(norm).indexOf(norm(v)); return k >= 0 ? k : null; });
          if (ans.some(function (x) { return x !== null; })) { values[f.id] = { answers: ans }; has = true; }
        } else {
          var v2 = String(r[m.col] == null ? '' : r[m.col]).trim();
          if (!v2) return;
          if (m.field.type === 'radio') { var k2 = m.field.options.map(norm).indexOf(norm(v2)); if (k2 < 0) return; v2 = m.field.options[k2]; }
          values[m.field.id] = v2; has = true;
        }
      });
      if (has) responses.push({ values: values, at: timeCol >= 0 ? parseTime(r[timeCol]) : '' });
    });
    var stats = { responses: responses.length, questions: fields.reduce(function (s2, f) { return s2 + (f.type === 'grid' ? f.rows.length : 1); }, 0),
      grids: fields.filter(function (f) { return f.type === 'grid'; }).length, choices: fields.filter(function (f) { return f.type === 'radio'; }).length,
      open: fields.filter(function (f) { return f.type === 'textarea'; }).length };
    return { fields: fields, responses: responses, stats: stats };
  }

  root.GForms = { parseCsv: parseCsv, build: build, parseTime: parseTime };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GForms;
})(typeof window !== 'undefined' ? window : globalThis);
