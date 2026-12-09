'use strict';
/* Shared helpers. All DOM is built with textContent so arbitrary strings are safe. */
var S = window.S = { status: null, apps: [], timers: {}, uid: 0 };

function h(tag, attrs) {
  var el = document.createElement(tag);
  if (attrs) Object.keys(attrs).forEach(function (k) {
    var v = attrs[k];
    if (v === null || v === undefined || v === false) return;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  });
  for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
  return el;
}
function add(el, c) {
  if (c === null || c === undefined || c === false) return;
  if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
  else if (c instanceof Node) el.appendChild(c);
  else el.appendChild(document.createTextNode(String(c)));
}
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
function uid(p) { return (p || 'f') + (++S.uid); }

function api(path, opts) {
  opts = opts || {};
  var init = { method: opts.method || 'GET', headers: {} };
  if (opts.body !== undefined) { init.body = JSON.stringify(opts.body); init.headers['Content-Type'] = 'application/json'; }
  return fetch('/api' + path, init).then(function (r) {
    return r.text().then(function (t) {
      var j = null; try { j = t ? JSON.parse(t) : {}; } catch (e) { j = null; }
      if (r.status === 401 && j && j.code === 'signed_out') { location.href = '/login.html'; }
      if (!r.ok) { var err = new Error((j && j.error) || ('Request failed (' + r.status + ')')); err.status = r.status; err.data = j; throw err; }
      return j || {};
    });
  });
}
function say(msg) { var l = document.getElementById('live'); l.textContent = ''; setTimeout(function () { l.textContent = msg; }, 30); }

/* Drag and drop: dropping a file on el puts it in the file input and fires its change event, as if it had been chosen.
   The file must match the input's accept list. Returns el. */
function acceptsFile(input, f) {
  var acc = String(input.getAttribute('accept') || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
  if (!acc.length) return true;
  var name = String(f.name || '').toLowerCase(), type = String(f.type || '').toLowerCase();
  return acc.some(function (a) { return a.charAt(0) === '.' ? name.slice(-a.length) === a : a.slice(-2) === '/*' ? type.indexOf(a.slice(0, -1)) === 0 : type === a; });
}
function dropTarget(el, input, onBad) {
  var depth = 0;
  function on(v) { el.classList.toggle('dragover', v); }
  el.addEventListener('dragenter', function (e) { if (!e.dataTransfer || [].indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return; e.preventDefault(); depth++; on(true); });
  el.addEventListener('dragover', function (e) { if (!e.dataTransfer || [].indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  el.addEventListener('dragleave', function () { depth = Math.max(0, depth - 1); if (!depth) on(false); });
  el.addEventListener('drop', function (e) {
    if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
    e.preventDefault(); e.stopPropagation(); depth = 0; on(false);
    var f = e.dataTransfer.files[0];
    if (!acceptsFile(input, f)) {
      // name the types taken: extensions as given, MIME types as their short name (image/png -> PNG); duplicates dropped
      var kinds = [];
      String(input.getAttribute('accept') || '').split(',').forEach(function (x) {
        x = x.trim(); if (!x) return;
        var k = x.charAt(0) === '.' ? x.toLowerCase() : (x.split('/')[1] || '').replace('jpeg', 'jpg').replace('*', '').toUpperCase();
        if (k && x.charAt(0) !== '.' && kinds.indexOf('.' + k.toLowerCase()) >= 0) return;
        if (k && kinds.indexOf(k) < 0) kinds.push(k);
      });
      var m = 'That file type is not taken here (' + (f.name || 'file') + ').' + (kinds.length ? ' Use ' + (kinds.length > 1 ? kinds.slice(0, -1).join(', ') + ' or ' + kinds[kinds.length - 1] : kinds[0]) + '.' : '');
      if (onBad) onBad(m); else say(m); return;
    }
    try { var dt = new DataTransfer(); dt.items.add(f); input.files = dt.files; } catch (er) { say('Your browser cannot take dropped files here. Use the button.'); return; }
    input.dispatchEvent(new Event('change', { bubbles: true })); say('File added: ' + f.name);
  });
  return el;
}
/* Labelled field: returns {wrap, input}. A file input becomes a drop zone: drag a file onto it, or choose one. */
function field(label, input, hint) {
  if (!input.id) input.id = uid('in');
  if (input.type === 'file' && !input.hidden) {
    var note = h('div', { class: 'dropnote', 'aria-hidden': 'true', text: 'Drag a file here, or choose one' }), bad = h('div', { class: 'droperr', role: 'alert' });
    var zone = h('div', { class: 'dropzone' }, input, note, bad);
    input.addEventListener('change', function () { var f = input.files && input.files[0]; bad.textContent = ''; note.textContent = f ? 'Chosen: ' + f.name + ' (drag another file here to change it)' : 'Drag a file here, or choose one'; zone.classList.toggle('hasfile', !!f); });
    dropTarget(zone, input, function (m) { bad.textContent = m; });
    var w = h('div', { class: 'field' }, h('label', { for: input.id, text: label }), zone);
    if (hint) { var hd = uid('hint'); w.appendChild(h('div', { class: 'hint', id: hd, text: hint })); input.setAttribute('aria-describedby', hd); }
    return w;
  }
  var wrap = h('div', { class: 'field' }, h('label', { for: input.id, text: label }), input);
  if (hint) { var hid = uid('hint'); wrap.appendChild(h('div', { class: 'hint', id: hid, text: hint })); input.setAttribute('aria-describedby', hid); }
  return wrap;
}
/* Either-or source: a toggle that shows one input and hides the other. Switching clears the hidden one, so only one is ever sent.
   items: [{ key, label, input, field }]. Returns { el, mode() }. */
function oneOf(groupLabel, items, start) {
  var cur = start || items[0].key, seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': groupLabel }), slot = h('div', { class: 'oneof-slot' }), btns = {};
  function show(k, focus) {
    cur = k;
    items.forEach(function (it) {
      var on = it.key === k; btns[it.key].className = on ? 'on' : ''; btns[it.key].setAttribute('aria-checked', on ? 'true' : 'false'); btns[it.key].tabIndex = on ? 0 : -1;
      it.field.hidden = !on; if (!on) it.input.value = '';
    });
    if (focus) btns[k].focus();
  }
  items.forEach(function (it, i) {
    var b = h('button', { type: 'button', role: 'radio', text: it.label }); btns[it.key] = b;
    b.addEventListener('click', function () { show(it.key); });
    b.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
      e.preventDefault(); show(items[(i + d + items.length) % items.length].key, true);
    });
    seg.appendChild(b); slot.appendChild(it.field);
  });
  show(cur);
  return { el: h('div', { class: 'oneof' }, seg, slot), mode: function () { return cur; } };
}
function select(opts, value, attrs) {
  var s = h('select', attrs);
  opts.forEach(function (o) { s.appendChild(h('option', { value: o.value, text: o.label, disabled: o.disabled, selected: String(o.value) === String(value) })); });
  return s;
}
function btn(text, cls, onclick, attrs) {
  var a = attrs || {}; a.type = 'button'; a.class = 'btn ' + (cls || ''); a.text = text; a.onclick = onclick;
  return h('button', a);
}
function msgBox(kind, text) { return h('div', { class: 'msg ' + kind, role: kind === 'error' ? 'alert' : 'status', text: text }); }

/* Inline confirm bar, inserted after `anchor`'s parent container end. */
function confirmBar(host, message, yesLabel, onYes) {
  var old = host.querySelector(':scope > .confirm'); if (old) old.remove();
  var bar = h('div', { class: 'confirm', role: 'alert' }, h('span', { text: message }));
  var yes = btn(yesLabel, 'danger', function () { bar.remove(); onYes(); });
  var no = btn('Cancel', '', function () { bar.remove(); if (host._focusBack) host._focusBack.focus(); });
  bar.appendChild(yes); bar.appendChild(no);
  host.appendChild(bar); yes.focus();
  bar.addEventListener('keydown', function (e) { if (e.key === 'Escape') no.click(); });
  return bar;
}

function fmtDate(s) {
  if (!s) return '';
  var d = new Date(s); if (isNaN(d)) return String(s);
  return d.toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function fmtLen(s) { s = Math.round(+s || 0); var m = Math.floor(s / 60); return m + ':' + ('0' + (s % 60)).slice(-2); }
function fmtBytes(b) { b = +b || 0; if (b > 1048576) return (b / 1048576).toFixed(1) + ' MB'; return Math.max(1, Math.round(b / 1024)) + ' KB'; }
function appName(id) { var a = S.apps.filter(function (x) { return x.id === id; })[0]; return a ? a.name : (id || 'Unknown app'); }
var STATUS_LABEL = { draft: 'Draft', capturing: 'Capturing', recording: 'Recording', review: 'Script ready', queued: 'Queued', rendering: 'Rendering', done: 'Done', failed: 'Failed', stopped: 'Stopped' };
function badge(status) { return h('span', { class: 'badge st-' + status, text: STATUS_LABEL[status] || status }); }
function isWorking(st) { return st === 'capturing' || st === 'recording' || st === 'rendering' || st === 'queued'; }
function videoTarget(v) { return v.kind === 'deck' ? 'Presentation' : v.app_id ? appName(v.app_id) : (v.website || v.start_url || 'Website'); }
function setTimer(name, fn, ms) { clearTimer(name); S.timers[name] = setTimeout(fn, ms); }
function clearTimer(name) { if (S.timers[name]) { clearTimeout(S.timers[name]); S.timers[name] = null; } }
function fileUrl(id, kind, dl) { return '/api/videos/' + encodeURIComponent(id) + '/file/' + kind + (dl ? '?download=1' : ''); }
function capUrl(id, cid, full) { return '/api/videos/' + encodeURIComponent(id) + '/capture/' + encodeURIComponent(cid) + (full ? '.png' : ''); }

/* Lightbox with focus trap */
function openLightbox(src, caption, returnTo) {
  var root = document.getElementById('lightbox-root'); clear(root);
  var close = h('button', { class: 'btn', type: 'button', text: 'Close', 'aria-label': 'Close preview' });
  var box = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Capture preview' },
    h('div', { class: 'lb-in' }, h('div', { class: 'lb-bar' }, h('strong', { text: caption || '' }), close),
      h('img', { src: src, alt: caption || 'Capture preview' })));
  function shut() { document.removeEventListener('keydown', onKey, true); clear(root); if (returnTo && document.contains(returnTo)) returnTo.focus(); }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); }
    else if (e.key === 'Tab') { e.preventDefault(); close.focus(); }
  }
  close.addEventListener('click', shut);
  box.addEventListener('click', function (e) { if (e.target === box) shut(); });
  document.addEventListener('keydown', onKey, true);
  root.appendChild(box); close.focus();
}

window.addEventListener('dragover', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) e.preventDefault(); });
window.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) e.preventDefault(); });
