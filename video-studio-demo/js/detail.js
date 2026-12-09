'use strict';
/* Video detail view */
/* what the Render tab starts on: the choice saved on this user's account under Settings > Videos to make */
function defaultParts() { var p = window.S && S.status && S.status.render_parts; return p === 'long' || p === 'short' ? p : 'both'; }
var D = { id: null, video: null, working: false, topic: null, dirty: false, key: null, logLen: -1, capKey: null, el: {}, parts: defaultParts(), rr: false };
var STEPS = ['Record', 'Review script', 'Render', 'Done'];

function openDetail(id) {
  var p = document.getElementById('panel-videos');
  if (D.id !== id || !D.el.head || !p.contains(D.el.head)) {
    D = { id: id, video: null, working: false, topic: null, dirty: false, key: null, logLen: -1, capKey: null, el: {}, parts: defaultParts(), rr: false };
    clear(p);
    var e = D.el;
    e.back = h('a', { class: 'back', href: '#videos', text: '← All videos' });
    e.head = h('div', { class: 'dhead' }); e.stepper = h('ol', { class: 'stepper', 'aria-label': 'Progress' });
    e.alert = h('div'); e.live = h('div', { hidden: 'hidden' }); e.rerec = h('div'); e.log = h('details', { class: 'card sec', open: 'open' });
    e.cap = h('section', { class: 'card sec', 'aria-labelledby': 'h-cap' }); e.script = h('section', { class: 'card sec', 'aria-labelledby': 'h-script' }); e.review = h('section', { class: 'card sec', 'aria-labelledby': 'h-review' });
    e.render = h('section', { class: 'card sec', 'aria-labelledby': 'h-render' }); e.result = h('section', { class: 'card sec', 'aria-labelledby': 'h-result' });
    e.tabs = h('div', { class: 'vtabs', role: 'tablist', 'aria-label': 'Video sections', hidden: 'hidden' });
    [e.back, e.head, e.stepper, e.alert, e.live, e.rerec, e.tabs, e.log, e.cap, e.review, e.script, e.render, e.result].forEach(function (x) { p.appendChild(x); });
    [e.log, e.cap, e.review, e.script, e.render, e.result].forEach(function (x) { x.hidden = true; });
    p.appendChild(h('div', { class: 'loading', id: 'dload', text: 'Loading video...' }));
  }
  loadDetail();
}

function loadDetail() {
  var id = D.id; clearTimer('detail');
  api('/status').then(function (s) { S.status = s; renderPill(); if (D.video && D.id === id) renderRender(); }).catch(function () {});
  api('/videos/' + encodeURIComponent(id)).then(function (r) {
    if (D.id !== id || S.route.video !== id) return;
    var l = document.getElementById('dload'); if (l) l.remove();
    var prev = D.video && D.video.status;
    D.video = r.video; D.working = r.working; D.cost = r.cost;
    if (prev && prev !== r.video.status) say('Status: ' + (STATUS_LABEL[r.video.status] || r.video.status));
    updateDetail(prev);
    if (isWorking(r.video.status)) setTimer('detail', loadDetail, 2500);
  }).catch(function (e) {
    var l = document.getElementById('dload'); if (l) l.remove();
    if (D.el.alert) clear(D.el.alert).appendChild(msgBox('error', 'Could not load this video: ' + e.message));
  });
}

function updateDetail(prevStatus) {
  var v = D.video, e = D.el, st = v.status;
  renderHead(); renderStepper();
  clear(e.alert);
  if (st === 'failed') {
    var tryText = v.kind === 'deck'
      ? (v.topic && (v.topic.cards || []).length
        ? h('p', { class: 'small' }, 'What to try: your slides and narration are kept, so press ', h('strong', { text: 'Render' }), ' on the Render tab to try again. If it fails the same way, re-word the slide the message points to. Check the voice keys in ', h('a', { href: '#settings', text: 'Settings' }), '.')
        : (v.source && v.source.kind === 'document')
          ? h('p', { class: 'small' }, 'What to try: the deck could not be built from the content. The Activity tab gives the reason. Check the PDF has selectable text (not a scan) and the AI key in ', h('a', { href: '#settings', text: 'Settings' }), ', then start again from ', h('a', { href: '#new', text: 'New video' }), ' > Explain a document.')
        : h('p', { class: 'small' }, 'What to try: the presentation could not be read. Check it opens in PowerPoint or Google Slides (a Google link must be shared as "Anyone with the link"), then start again from ', h('a', { href: '#new', text: 'New video' }), ' > Narrate a presentation.'))
      : h('p', { class: 'small' }, 'What to try: use ', h('strong', { text: 'Re-record' }), ' to start again; check the app is reachable on the ', h('a', { href: '#apps', text: 'Apps' }), ' tab; check the model key and voices in ', h('a', { href: '#settings', text: 'Settings' }), '.');
    e.alert.appendChild(h('div', { class: 'msg error big', role: 'alert' }, h('strong', { text: 'This video failed.' }),
      h('p', { text: v.error || 'No error message was recorded.' }), tryText));
  } else if (st === 'stopped') {
    e.alert.appendChild(msgBox('warn', 'This video was stopped.' + (v.error ? ' ' + v.error : '')));
  }
  if (st === 'capturing') { e.live.hidden = false; Live.mount(e.live, v); } else { Live.unmount(); e.live.hidden = true; }
  renderLog(prevStatus); renderCaptures();
  var hasTopic = !!v.topic;
  if (st === 'capturing') { e.log.hidden = true; e.cap.hidden = true; }
  var showScript = hasTopic && (st === 'review' || st === 'done' || st === 'failed' || st === 'stopped');
  e.script.hidden = !showScript; e.review.hidden = !showScript || v.kind === 'deck';
  if (showScript) {
    var key = st + '|' + v.updated_at;
    if (!D.dirty && D.key !== key) { D.key = key; D.topic = JSON.parse(JSON.stringify(v.topic)); D.openCards = null; D.brandSet = !!(v.brand && v.brand.a); D.voiceSel = v.voice; if (v.kind === 'deck') { e.review.hidden = true; Deck.build(); } else { buildScript(); Review.build(); } }
  } else if (!hasTopic) { D.key = null; }
  renderRender(); renderResult();
  syncTabs(prevStatus);
}

/* One section at a time: Watch, Script, Render, Screens, Activity. The sections keep their own hidden state (what exists yet);
   the tab only adds 'vt-off' to the ones that are not selected. */
function syncTabs(prevStatus) {
  var v = D.video, e = D.el, st = v.status;
  var defs = [['result', 'Watch & download', e.result], ['review', 'Review slides', e.review], ['script', 'Script', e.script], ['render', 'Render', e.render], ['cap', 'Screens' + ((v.captures || []).length ? ' (' + v.captures.length + ')' : ''), e.cap], ['log', 'Activity', e.log]];
  var avail = defs.filter(function (d) { return !d[2].hidden; });
  if (!D.tabBtns) { D.tabBtns = {}; defs.forEach(function (d) { var b = h('button', { type: 'button', role: 'tab', id: 'vt-' + d[0], tabindex: '-1', 'aria-selected': 'false' }); b.addEventListener('click', function () { D.tab = d[0]; D.tabUser = true; syncTabs(); }); D.tabBtns[d[0]] = b; e.tabs.appendChild(b); }); }
  var want = { review: 'review', queued: 'render', rendering: 'render', done: 'result', recording: 'log', draft: 'log', failed: v.topic ? 'review' : 'log', stopped: v.topic ? 'review' : 'log' }[st];
  var cur = avail.filter(function (d) { return d[0] === D.tab; })[0];
  if (!cur || (D.tabStatus !== st && !(prevStatus === undefined && D.tabUser))) { var w = avail.filter(function (d) { return d[0] === want; })[0] || avail[0]; if (w && (!cur || D.tabStatus !== st)) { D.tab = w[0]; D.tabUser = false; } }
  D.tabStatus = st;
  e.tabs.hidden = avail.length < 2 || st === 'capturing';
  defs.forEach(function (d) {
    var b = D.tabBtns[d[0]], on = d[0] === D.tab, show = !d[2].hidden; b.hidden = !show; b.textContent = d[1];
    b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; b.className = on ? 'on' : '';
    d[2].classList.toggle('vt-off', !on && st !== 'capturing'); d[2].setAttribute('role', 'tabpanel'); d[2].setAttribute('aria-labelledby', 'vt-' + d[0]);
  });
}

function renderHead() {
  var v = D.video, e = D.el;
  if (!e.title || !e.head.contains(e.title)) {
    clear(e.head);
    e.title = h('input', { class: 'title-in', type: 'text', 'aria-label': 'Video title', maxlength: '120' });
    e.title.addEventListener('change', function () {
      var t = e.title.value.trim(); if (!t) { e.title.value = D.video.title || ''; return; }
      api('/videos/' + encodeURIComponent(D.id) + '/script', { method: 'PUT', body: { title: t } }).then(function () { say('Title saved'); e.titleMsg.textContent = 'Title saved'; setTimeout(function () { e.titleMsg.textContent = ''; }, 1800); })
        .catch(function (er) { e.titleMsg.textContent = er.message; });
    });
    e.titleMsg = h('span', { class: 'muted small', role: 'status' });
    e.badge = h('span'); e.actions = h('div', { class: 'actions' }); e.sub = h('div', { class: 'muted small' });
    e.top = h('div', { class: 'top-actions' });
    e.head.appendChild(h('div', { class: 'trow' }, e.title, e.badge, e.top)); e.head.appendChild(e.titleMsg); e.head.appendChild(e.sub); e.head.appendChild(e.actions);
  }
  if (document.activeElement !== e.title) e.title.value = v.title || '';
  var nb = h('span', { class: 'bwrap' }, badge(v.status)); e.badge.replaceWith(nb); e.badge = nb;
  e.sub.textContent = videoTarget(v) + (v.mode === 'manual' ? ' · captured by hand' : '') + ' · target ' + Math.round(v.length_s / 60) + ' min · voice ' + v.voice + ' · created ' + fmtDate(v.created_at);
  clear(e.actions); clear(e.top);
  if (v.status === 'capturing') {
    /* the Cancel button lives in the live panel */
  } else if (isWorking(v.status)) {
    var stop = btn('Stop', 'danger', function () { stop.disabled = true; api('/videos/' + encodeURIComponent(D.id) + '/stop', { method: 'POST' }).then(loadDetail).catch(function (er) { stop.disabled = false; e.alert.appendChild(msgBox('error', er.message)); }); });
    e.top.appendChild(stop);
  } else {
    if (v.kind !== 'deck') e.top.appendChild(btn('Re-record', 'primary', function () { D.rr = !D.rr; renderRerec(); if (D.rr) { D.el.rerec.scrollIntoView({ block: 'start', behavior: 'smooth' }); var t = D.el.rerec.querySelector('textarea'); if (t) t.focus({ preventScroll: true }); } }, { 'aria-expanded': D.rr ? 'true' : 'false' }));
  }
  var del = btn('Delete', 'danger-o', function () {
    e.head._focusBack = del;
    confirmBar(e.head, 'Delete this video and all its files? This cannot be undone.', 'Delete video', function () {
      api('/videos/' + encodeURIComponent(D.id), { method: 'DELETE' }).then(function () { say('Video deleted'); location.hash = '#videos'; }).catch(function (er) { e.head.appendChild(msgBox('error', er.message)); });
    });
  });
  e.top.appendChild(del);
  renderRerec();
}

function renderRerec() {
  var v = D.video, box = clear(D.el.rerec);
  if (!D.rr || isWorking(v.status)) return;
  var pr = h('textarea', { rows: '5' }); pr.value = v.prompt || '';
  var len = select([60, 120, 180, 240, 300].map(function (n) { return { value: n, label: (n / 60) + ' min' }; }), v.length_s);
  var voices = (S.status && S.status.voices) || [];
  var vo = select(voices.map(function (x) { return { value: x.id, label: x.label + (x.ready ? '' : ' (not ready)'), disabled: !x.ready }; }), v.voice);
  var err = h('div');
  var appSel = h('select', { 'aria-label': 'App' }); appSel.appendChild(h('option', { value: v.app_id || '', text: 'Loading apps…' }));
  api('/apps').then(function (r) { clear(appSel); (r.apps || r).forEach(function (a) { var o = h('option', { value: a.id, text: a.name + (a.read_only ? ' (read-only)' : ' (can change data)') }); if (a.id === v.app_id) o.selected = true; appSel.appendChild(o); }); }).catch(function () { /* keeps the current app */ });
  var appField = field('App', appSel, 'Pick a different app if this brief is about something the first one does not have.');
  var mname = uid('rrm');
  var rAi = h('input', { type: 'radio', name: mname, value: 'ai', checked: true });
  var rMan = h('input', { type: 'radio', name: mname, value: 'manual' });
  var method = h('fieldset', { class: 'method' }, h('legend', { text: 'Capture method' }),
    h('label', { class: 'radio' }, rAi, h('span', null, h('strong', { text: 'Let the AI walk through it' }))),
    h('label', { class: 'radio' }, rMan, h('span', null, h('strong', { text: 'I\'ll walk through it myself' }))));
  var start = h('input', { type: 'text', placeholder: 'Leave blank to use the original address', autocomplete: 'off', spellcheck: 'false' });
  var startField = field('Start page (optional)', start); startField.hidden = true;
  var cam = h('select'); cam.appendChild(h('option', { value: '', text: 'Automatic (the Prompts tab setting)' }));
  api('/camera-long').then(function (r) { (r.models || []).forEach(function (m) { var o = h('option', { value: m.id, text: m.label + (m.note ? ' - ' + m.note : '') }); if (m.id === v.camera_model) o.selected = true; cam.appendChild(o); }); }).catch(function () {});
  var camField = field('AI model that drives the app', cam, 'Most of the cost of a long AI walkthrough. Sonnet costs about half of Opus.');
  var warn = h('p', { class: 'warn-t' });
  var go = btn('Start re-recording', 'primary', function () {
    var nCaps = (D.video.captures || []).length;
    if ((D.video.topic || nCaps) && !go._ok) {
      clear(err); err._focusBack = go;
      confirmBar(err, 'This replaces the ' + (nCaps ? nCaps + ' screens and the ' : 'current ') + 'script with new ones. The current script is kept under Versions, but its screens are not. Continue?', 'Replace and continue', function () { go._ok = true; go.click(); go._ok = false; });
      return;
    }
    go.disabled = true; clear(err);
    var manual = rMan.checked;
    var est = manual ? Promise.resolve(null) : api('/estimate', { method: 'POST', body: { mode: 'ai', length_s: +len.value, voice: vo.value, camera_model: cam.value || null } }).then(function (r) { return r.estimate; });
    est.then(function (e) {
      if (manual) {
        var ob = { prompt: pr.value.trim(), length_s: +len.value, voice: vo.value, app_id: appSel.value || undefined }; if (start.value.trim()) ob.url = start.value.trim();
        return api('/videos/' + encodeURIComponent(D.id) + '/live/open', { method: 'POST', body: ob });
      }
      return withCost(e, { title: 'Record this video again?', yes: 'Re-record' }, function (c) { return api('/videos/' + encodeURIComponent(D.id) + '/record', { method: 'POST', body: { prompt: pr.value.trim(), length_s: +len.value, voice: vo.value, app_id: appSel.value || undefined, camera_model: cam.value || null, confirm_cost: !!c } }); });
    }).then(function (r) {
      if (r && r.cancelled) { go.disabled = false; return; }
      D.rr = false; D.dirty = false; D.key = null; D.logLen = -1; loadDetail();
    }).catch(function (er) { go.disabled = false; err.appendChild(msgBox('error', er.message)); });
  });
  function sync() {
    var m = rMan.checked; startField.hidden = !m; camField.hidden = m;
    warn.textContent = m ? 'This replaces the current captures and script. Opening the live browser is free; the model is used when you press Finish.' : 'This replaces the current captures and script, and uses the model again.';
    go.textContent = m ? 'Open the live browser' : 'Start re-recording';
  }
  rAi.addEventListener('change', sync); rMan.addEventListener('change', sync); sync();
  box.appendChild(h('div', { class: 'card sec' }, h('h2', { text: 'Re-record' }), warn, method, appField, startField,
    field('Prompt', pr), h('div', { class: 'row2' }, field('Length', len), field('Voice', vo)), camField, err,
    h('div', { class: 'row' }, go, btn('Cancel', '', function () { D.rr = false; renderRerec(); }))));
}

function renderStepper() {
  setTimeout(function () { try { Guide.nextStep(); } catch (e) { /* page changed */ } }, 0);
  var v = D.video, st = v.status, idx = { draft: 0, capturing: 0, recording: 0, review: 1, rendering: 2, done: 3 }[st];
  var bad = false;
  if (idx === undefined) { idx = v.topic ? 1 : 0; bad = true; }
  var ol = clear(D.el.stepper);
  STEPS.forEach(function (n, i) {
    var cls = (i < idx || st === 'done') ? 'done' : (i === idx ? (bad ? 'bad' : 'cur') : '');
    ol.appendChild(h('li', { class: cls, 'aria-current': i === idx ? 'step' : null }, h('span', { class: 'dot', text: cls === 'done' ? '✓' : String(i + 1) }), h('span', { text: (i === 0 && st === 'capturing') ? 'Capturing' : n })));
  });
}

var LOG_ICON = { step: '▶', say: '“', call: '⚙', capture: '▣', render: '♫', error: '⚠' };
function renderLog(prev) {
  var v = D.video, box = D.el.log, log = v.log || [];
  box.hidden = !log.length && !isWorking(v.status);
  if (box.hidden) return;
  if (!box._built) {
    box._built = true;
    box.appendChild(h('summary', null, h('h2', { id: 'h-log', text: 'Activity log' }), h('span', { class: 'muted small', id: 'logcount' })));
    box.appendChild(h('ul', { class: 'log', id: 'loglist', tabindex: '0', 'aria-label': 'Activity log' }));
    box.open = isWorking(v.status);
  }
  if (prev && prev !== v.status && isWorking(v.status)) box.open = true;
  if (prev && isWorking(prev) && !isWorking(v.status)) box.open = false;
  document.getElementById('logcount').textContent = log.length + ' entries';
  if (D.logLen === log.length && D.logStatus === v.status) return;
  var ul = document.getElementById('loglist');
  var near = ul.scrollHeight - ul.scrollTop - ul.clientHeight < 60;
  clear(ul);
  log.forEach(function (it) {
    var m = it.type === 'capture' ? /C\d{2,}/.exec(it.text || '') : null;
    ul.appendChild(h('li', { class: 'lg lg-' + it.type }, h('span', { class: 'ic', 'aria-hidden': 'true', text: LOG_ICON[it.type] || '•' }),
      h('div', { class: 'lgb' }, h('span', { class: 'sr-only', text: it.type + ': ' }), h('span', { class: it.type === 'call' ? 'mono' : '', text: it.text || '' }),
        m ? h('img', { class: 'lgthumb', src: capUrl(D.id, m[0]), alt: 'Capture ' + m[0], loading: 'lazy', onerror: function () { this.remove(); } }) : null),
      h('time', { class: 'muted small', text: it.at ? new Date(it.at).toLocaleTimeString() : '' })));
  });
  if (near || D.logLen < 0) ul.scrollTop = ul.scrollHeight;
  D.logLen = log.length; D.logStatus = v.status;
}

function renderCaptures() {
  var v = D.video, box = D.el.cap, caps = v.captures || [];
  box.hidden = !caps.length; if (box.hidden) return;
  var key = caps.map(function (c) { return c.id + c.label; }).join('|');
  if (D.capKey === key) return; D.capKey = key;
  clear(box); box.appendChild(h('h2', { id: 'h-cap', text: 'Captures (' + caps.length + ')' }));
  var ul = h('ul', { class: 'gallery' });
  caps.forEach(function (c) {
    var b = h('button', { type: 'button', class: 'thumb', 'aria-label': 'Open larger preview of ' + c.id + ' ' + c.label },
      h('img', { src: capUrl(v.id, c.id), alt: '', loading: 'lazy' }));
    b.addEventListener('click', function () { openLightbox(capUrl(v.id, c.id), c.id + ' ' + c.label, b); });
    ul.appendChild(h('li', { class: 'capcard' }, b, h('div', { class: 'cinfo' }, h('strong', { text: c.id + ' ' + c.label }), h('p', { text: c.note || '' }), h('div', { class: 'muted small', text: c.title || '' }))));
  });
  box.appendChild(ul); Extras.screenTools(ul, caps);
}

/* ---------- Script editor ---------- */
function wordCount(s) { s = (s || '').trim(); return s ? s.split(/\s+/).length : 0; }
function estSeconds() {
  var T = D.topic, w = wordCount(T.narration_open) + wordCount(T.narration_close);
  (T.cards || []).forEach(function (c) { w += wordCount(c.narration); (c.screens || []).forEach(function (s) { w += wordCount(s.narration); }); });
  return { words: w, sec: w / 2.6 };
}
function touch() { D.dirty = true; if (D.el.saveState) D.el.saveState.textContent = 'Unsaved changes'; updateEstimate(); renderRender(); }
function updateEstimate() {
  var e = estSeconds(), t = D.video.length_s, el = D.el.est; if (!el) return;
  var r = e.sec / t, cls = r > 1.15 ? 'over' : (r < 0.7 ? 'under' : 'ok');
  el.className = 'est ' + cls;
  el.textContent = 'Spoken length about ' + fmtLen(e.sec) + ' (' + e.words + ' words) against a target of ' + fmtLen(t) + (cls === 'over' ? ': a little long' : cls === 'under' ? ': a little short' : ': on target');
}
function tin(label, obj, key, multi, rows) {
  var i = multi ? h('textarea', { rows: String(rows || 3) }) : h('input', { type: 'text' });
  i.value = obj[key] || '';
  i.addEventListener('input', function () { obj[key] = i.value; touch(); });
  return field(label, i);
}
function usedIds() { var u = {}; (D.topic.cards || []).forEach(function (c) { (c.screens || []).forEach(function (s) { u[s.capture_id] = 1; }); }); return u; }
function capById(id) { return (D.video.captures || []).filter(function (c) { return c.id === id; })[0]; }
function mv(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; touch(); buildScript(); }

function buildScript() {
  var v = D.video, T = D.topic, box = clear(D.el.script);
  box.appendChild(h('h2', { id: 'h-script', text: 'Script' }));
  box.appendChild(h('p', { class: 'muted', text: 'Edit the words, reorder cards, and choose which screens appear in the vertical Short. Press Save script when done.' }));
  var pvAll = btn('Preview all slides', '', function () { Extras.previewAll(pvAll); });
  box.appendChild(h('div', { class: 'row' }, pvAll, h('a', { class: 'small', href: '#settings', text: 'Pronunciation list (Settings)' })));
  Extras.rewriteAll(box);
  var est = h('div', { class: 'est', role: 'status' }); D.el.est = est; box.appendChild(est);
  box.appendChild(h('div', { class: 'grid2' }, tin('Title', T, 'title'), tin('Subtitle', T, 'subtitle'), tin('Kicker', T, 'kicker'), tin('Outro line', T, 'outro')));
  box.appendChild(tin('Opening narration', T, 'narration_open', true, 3));
  box.appendChild(tin('Closing narration', T, 'narration_close', true, 3));
  T.cards = T.cards || [];
  /* each card is a collapsed row (number, heading, screens, words); open one to edit it */
  D.openCards = D.openCards || (D.openCards = (T.cards || []).slice(0, 1));
  var allBar = h('div', { class: 'row cardsbar' }, btn('Expand all', 'small', function () { D.openCards = T.cards.slice(); buildScript(); }), btn('Collapse all', 'small', function () { D.openCards = []; buildScript(); }));
  box.appendChild(allBar);
  T.cards.forEach(function (c, ci) {
    var words = wordCount(c.narration) + (c.screens || []).reduce(function (n, s) { return n + wordCount(s.narration); }, 0);
    var det = h('details', { class: 'cardrow' }, h('summary', null, h('span', { class: 'cnum', text: String(ci + 1) }), h('span', { class: 'ctitle', text: c.heading || 'Untitled card' }), h('span', { class: 'cmeta muted small', text: (c.screens || []).length + ' screen' + ((c.screens || []).length === 1 ? '' : 's') + ' · ' + words + ' words' })));
    if (D.openCards.indexOf(c) >= 0) det.open = true;
    det.addEventListener('toggle', function () { var i = D.openCards.indexOf(c); if (det.open && i < 0) D.openCards.push(c); else if (!det.open && i >= 0) D.openCards.splice(i, 1); });
    det.appendChild(cardEditor(c, ci)); box.appendChild(det);
  });

  var voices = (S.status && S.status.voices) || [];
  var vo = select(voices.map(function (x) { return { value: x.id, label: x.label + (x.ready ? '' : ' (not ready)'), disabled: !x.ready && x.id !== D.voiceSel }; }), D.voiceSel || v.voice);
  var vnp = voiceNamePicker(v.voice_name, v.voice_id); vnp.sync(vo.value); D.voiceNameSel = v.voice_name;
  vo.addEventListener('change', function () { D.voiceSel = vo.value; vnp.sync(vo.value); touch(); });
  vnp.el.addEventListener('change', function () { D.voiceNameSel = vnp.get(); touch(); });
  var ba = h('input', { type: 'color', value: (v.brand && v.brand.a) || '#0090d0', 'aria-label': 'Accent colour' }), bb = h('input', { type: 'color', value: (v.brand && v.brand.b) || '#002264', 'aria-label': 'Deep colour' });
  var def = h('input', { type: 'checkbox', checked: !D.brandSet });
  function bs() { ba.disabled = bb.disabled = def.checked; }
  def.addEventListener('change', function () { bs(); D.brandTouched = true; touch(); });
  ba.addEventListener('input', function () { D.brandTouched = true; touch(); });
  bb.addEventListener('input', function () { D.brandTouched = true; touch(); });
  bs();
  box.appendChild(h('div', { class: 'grid2 foot-opts' }, h('div', null, field('Voice', vo), vnp.el),
    h('fieldset', { class: 'brand' }, h('legend', { text: 'Brand colours' }), h('label', { class: 'inl' }, def, ' Use the default colours'),
      h('div', { class: 'row' }, h('label', { class: 'inl' }, 'Accent ', ba), h('label', { class: 'inl' }, 'Deep ', bb)))));
  var errs = h('div', { class: 'errslot' }); var ss = h('span', { class: 'muted', role: 'status' }); D.el.saveState = ss;
  var save = btn('Save script', 'primary', function () {
    save.disabled = true; clear(errs); ss.textContent = 'Saving...';
    var body = { topic: D.topic, voice: vo.value };
    Object.assign(body, vnp.body(vo.value));
    if (D.brandTouched && !def.checked) body.brand = { a: ba.value, b: bb.value };
    api('/videos/' + encodeURIComponent(D.id) + '/script', { method: 'PUT', body: body }).then(function () {
      D.dirty = false; D.key = null; D.brandTouched = false; ss.textContent = 'Saved'; say('Script saved'); save.disabled = false; loadDetail();
    }).catch(function (er) {
      save.disabled = false; ss.textContent = 'Not saved';
      var d = er.data || {}, list = d.problems || d.errors || d.details;
      var m = msgBox('error', er.message);
      if (Array.isArray(list)) { var ul = h('ul'); list.forEach(function (x) { ul.appendChild(h('li', { text: typeof x === 'string' ? x : JSON.stringify(x) })); }); m.appendChild(ul); }
      errs.appendChild(m); errs.scrollIntoView({ block: 'nearest' });
    });
  });
  box.appendChild(errs); box.appendChild(h('div', { class: 'row save-row stickybar' }, save, ss)); Extras.versions(box);
  if (D.dirty) ss.textContent = 'Unsaved changes';
  updateEstimate();
}

function cardEditor(c, ci) {
  var T = D.topic, cards = T.cards;
  var wrap = h('fieldset', { class: 'cardbox' }, h('legend', { text: 'Card ' + (ci + 1) }));
  wrap.appendChild(h('div', { class: 'row cardtools' },
    btn('Move up', 'small', function () { mv(cards, ci, -1); }, { disabled: ci === 0, 'aria-label': 'Move card ' + (ci + 1) + ' up' }),
    btn('Move down', 'small', function () { mv(cards, ci, 1); }, { disabled: ci === cards.length - 1, 'aria-label': 'Move card ' + (ci + 1) + ' down' })));
  wrap.appendChild(tin('Heading', c, 'heading')); wrap.appendChild(tin('Lede', c, 'lede', true, 2));
  var lay = select([{ value: '', label: 'Brand kit default' }, { value: 'columns', label: 'Columns' }, { value: 'tiles', label: 'Tiles' }, { value: 'steps', label: 'Steps' }, { value: 'statement', label: 'Statement' }], c.layout || '');
  lay.addEventListener('change', function () { if (lay.value) c.layout = lay.value; else delete c.layout; touch(); });
  var pv = btn('Preview slide', '', function () {
    pv.disabled = true; pv.textContent = 'Drawing...';
    fetch('/api/videos/' + encodeURIComponent(D.id) + '/preview-card', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ card: c }) })
      .then(function (r) { if (!r.ok) throw new Error('Could not draw the slide'); return r.blob(); })
      .then(function (b) { pv.disabled = false; pv.textContent = 'Preview slide'; openLightbox(URL.createObjectURL(b), 'Slide ' + (ci + 1) + ' as it will look in the video', pv); })
      .catch(function (er) { pv.disabled = false; pv.textContent = 'Preview slide'; say(er.message); });
  });
  wrap.appendChild(h('div', { class: 'layout-row' }, field('Slide layout', lay), pv));
  c.columns = c.columns || [];
  var cols = h('div', { class: 'cols' });
  c.columns.forEach(function (raw, k) {
    var ix = String(raw).indexOf('|'), hd = ix < 0 ? String(raw) : raw.slice(0, ix), bd = ix < 0 ? '' : raw.slice(ix + 1);
    var a = h('input', { type: 'text' }), b = h('textarea', { rows: '2' }); a.value = hd; b.value = bd;
    function set() { c.columns[k] = a.value + '|' + b.value; touch(); }
    a.addEventListener('input', set); b.addEventListener('input', set);
    var colEl = h('div', { class: 'col' }, field('Column ' + (k + 1) + ' HEADING', a), field('Column ' + (k + 1) + ' body', b));
    if (c.columns.length > 2) colEl.appendChild(btn('Remove column', 'small danger-o', function () { c.columns.splice(k, 1); touch(); buildScript(); }));
    cols.appendChild(colEl);
  });
  wrap.appendChild(cols);
  if (c.columns.length < 3) wrap.appendChild(btn('Add column', 'small', function () { c.columns.push('HEADING|body'); touch(); buildScript(); }));
  wrap.appendChild(tin('Footnote (optional)', c, 'footnote'));
  wrap.appendChild(tin('Card narration', c, 'narration', true, 3));
  Extras.rewrite(wrap, c, ci);
  var sc = h('div', { class: 'screens' }, h('h3', { text: 'Screens on this card' }));
  c.screens = c.screens || [];
  c.screens.forEach(function (s, si) {
    var cap = capById(s.capture_id);
    var na = h('textarea', { rows: '3', id: uid('na') }); na.value = s.narration || ''; na.addEventListener('input', function () { s.narration = na.value; touch(); });
    var sh = h('input', { type: 'checkbox', checked: s.in_short !== false && s.in_short !== 0 }); sh.addEventListener('change', function () { s.in_short = sh.checked; touch(); });
    var opts = cards.map(function (x, i) { return { value: i, label: 'Card ' + (i + 1) + (x.heading ? ': ' + x.heading.slice(0, 30) : '') }; });
    var mvSel = select(opts, ci, { 'aria-label': 'Move ' + s.capture_id + ' to card' });
    mvSel.addEventListener('change', function () { var to = +mvSel.value; if (to === ci) return; c.screens.splice(si, 1); cards[to].screens.push(s); touch(); buildScript(); });
    sc.appendChild(h('div', { class: 'screen' },
      h('div', { class: 'sthumb' }, h('img', { src: capUrl(D.id, s.capture_id), alt: cap ? cap.label : s.capture_id, loading: 'lazy' }), h('div', { class: 'small', text: s.capture_id + (cap ? ' ' + cap.label : '') })),
      h('div', { class: 'sbody' }, h('label', { for: na.id, text: 'Narration for ' + s.capture_id }), na,
        h('div', { class: 'row stools' },
          h('label', { class: 'inl' }, sh, ' In Short'),
          btn('Up', 'small', function () { mv(c.screens, si, -1); }, { disabled: si === 0, 'aria-label': 'Move ' + s.capture_id + ' up' }),
          btn('Down', 'small', function () { mv(c.screens, si, 1); }, { disabled: si === c.screens.length - 1, 'aria-label': 'Move ' + s.capture_id + ' down' }),
          h('label', { class: 'inl' }, 'Move to ', mvSel),
          btn('Remove', 'small danger-o', function () { c.screens.splice(si, 1); touch(); buildScript(); }, { 'aria-label': 'Remove ' + s.capture_id })))));
  });
  if (!c.screens.length) sc.appendChild(msgBox('warn', 'This card has no screens. Add one below before rendering.'));
  var u = usedIds(), free = (D.video.captures || []).filter(function (x) { return !u[x.id]; });
  if (free.length) {
    var addSel = select([{ value: '', label: 'Add a screen...' }].concat(free.map(function (x) { return { value: x.id, label: x.id + ' ' + x.label }; })), '', { 'aria-label': 'Add an unused capture to card ' + (ci + 1) });
    addSel.addEventListener('change', function () { if (!addSel.value) return; c.screens.push({ capture_id: addSel.value, narration: '', in_short: true }); touch(); buildScript(); });
    sc.appendChild(addSel);
  }
  wrap.appendChild(sc);
  return wrap;
}

/* ---------- Render + result ---------- */
function renderRender() {
  var v = D.video, box = D.el.render; if (!v || !box) return;
  var st = v.status;
  var show = !!v.topic && (st === 'review' || st === 'done' || st === 'failed' || st === 'stopped' || st === 'rendering' || st === 'queued');
  box.hidden = !show; if (!show) return;
  var rendering = st === 'rendering', other = S.status && S.status.rendering && S.status.rendering !== v.id;
  if (!box._built) {
    box._built = true;
    box.appendChild(h('h2', { id: 'h-render', text: 'Render' }));
    D.el.rbody = h('div'); box.appendChild(D.el.rbody);
  }
  var b = D.el.rbody;
  if (st === 'queued') { if (b._mode !== 'queued') { clear(b); b._mode = 'queued'; b._sig = null; b.appendChild(msgBox('ok', 'Waiting in the render queue' + (S.status && S.status.rendering ? ' behind ' + S.status.rendering : '') + '. It starts by itself when the one before it finishes. Use Stop to take it out of the line.')); } return; }
  if (rendering) {
    if (b._mode !== 'rendering') { clear(b); b._mode = 'rendering'; b._prog = h('div'); b.appendChild(b._prog); }
    renderProgress(b._prog); return;
  }
  var sig = [st, !!other, D.dirty, v.updated_at].join('|');
  if (b._sig === sig && b._mode === 'idle') return;
  b._sig = sig; b._mode = 'idle'; clear(b);
  var costSlot = h('div', { 'aria-live': 'polite' });
  function refreshRenderCost() {
    api('/videos/' + encodeURIComponent(D.id) + '/estimate?parts=' + encodeURIComponent(D.parts)).then(function (r) { b._est = r.estimate; clear(costSlot).appendChild(costPanel(r.estimate, 'Estimated cost to render')); }).catch(function () {});
  }
  if (v.kind === 'deck') D.parts = 'long';
  var radios = h('fieldset', { class: 'parts' }, h('legend', { text: 'What to render' }));
  (v.kind === 'deck' ? [] : [['both', 'Both (long video and Short)'], ['long', 'Long video only'], ['short', 'Short only']]).forEach(function (p) {
    var r = h('input', { type: 'radio', name: 'parts', value: p[0], checked: D.parts === p[0] }); r.addEventListener('change', function () { D.parts = p[0]; refreshRenderCost(); });
    radios.appendChild(h('label', { class: 'inl' }, r, ' ' + p[1]));
  });
  var blocked = D.dirty, msg = h('div');
  var go = btn(other ? 'Add to the render queue' : (st === 'done' ? 'Render again' : 'Render'), 'primary', function () {
    go.disabled = true; clear(msg); Extras.notify.ask();
    withCost(b._est || { total_high: 0 }, { title: 'Render this video?', yes: 'Render' }, function (c) { return api('/videos/' + encodeURIComponent(D.id) + '/render', { method: 'POST', body: { parts: D.parts, confirm_cost: !!c } }); })
      .then(function (r) { if (r && r.cancelled) { go.disabled = false; return; } say(r && r.queued ? 'Added to the render queue' : 'Render started'); loadDetail(); })
      .catch(function (er) { go.disabled = false; msg.appendChild(msgBox('error', er.message)); });
  }, { disabled: blocked });
  if (other) msg.appendChild(msgBox('warn', 'Another video is rendering (' + S.status.rendering + '). Only one render runs at a time, so this one will wait its turn and start by itself.'));
  else if (D.dirty) { var wm = msgBox('warn', 'You have unsaved changes to the narration. Save them, then render.'); var sv = btn('Save changes now', 'primary', function () { var real = D.el.script.querySelector('.save-row button'); if (real) { sv.disabled = true; sv.textContent = 'Saving...'; real.click(); } }); wm.appendChild(h('div', { class: 'row' }, sv)); msg.appendChild(wm); }
  var bk = v.brand && v.brand.position ? (v.brand.theme === 'dark' ? 'Dark' : 'Light') + ' slides, logo ' + (POS_LABEL[v.brand.position] || '').toLowerCase() + '.' : 'Made before the brand kit; it uses today\'s kit when rendered.';
  var look = h('div', { class: 'row look' }, h('span', { class: 'muted small', text: 'Look: ' + bk }), btn('Use the current brand kit', 'small', function () {
    api('/brand').then(function (x) { var p = x.brand; return api('/videos/' + encodeURIComponent(D.id) + '/script', { method: 'PUT', body: { brand: { logo: p.logo, logo_ref: p.logo_ref || '', cover_ref: p.cover_ref || '', position: p.position, size: p.size, backing: p.backing, tone: p.tone, bg: p.bg, bgl: p.bgl, text: p.text || '', a: p.a, b: p.b, theme: p.theme, layout: p.layout } } }); }).then(function () { say('Brand kit applied'); loadDetail(); }).catch(function (er) { msg.appendChild(msgBox('error', er.message)); });
  }), h('a', { class: 'small', href: '#brand', text: 'Edit the brand kit' }));
  var vk = kitPicker('Use a saved brand kit for this video', ' '), vkGo = btn('Apply the kit', 'small', function () {
    if (!vk.value()) { msg.appendChild(msgBox('error', 'Pick a saved kit first.')); return; }
    vkGo.disabled = true;
    api('/videos/' + encodeURIComponent(D.id) + '/script', { method: 'PUT', body: { brand_kit: vk.value() } }).then(function () { say('Brand kit applied'); loadDetail(); }).catch(function (er) { vkGo.disabled = false; msg.appendChild(msgBox('error', er.message)); });
  });
  if (v.brand && v.brand.kit_name) look.firstChild.textContent += ' Brand kit: ' + v.brand.kit_name + '.'; if (v.brand && v.brand.cover_ref) look.firstChild.textContent += ' Opens on the kit’s cover.';
  vk.select.addEventListener('change', function () { vkGo.hidden = !vk.value(); }); vkGo.hidden = true;
  var vkRow = h('div', { class: 'row look' }, vk.el, vkGo);
  b.appendChild(look); b.appendChild(vkRow); if (v.kind !== 'deck') b.appendChild(radios); b.appendChild(costSlot); b.appendChild(h('div', { class: 'row stickybar' }, go)); b.appendChild(msg);
  refreshRenderCost();
  if (v.progress && v.progress.steps && v.progress.steps.length) b.appendChild(stepList(v.progress.steps));
}
function stepList(steps) {
  var ul = h('ul', { class: 'steplist', 'aria-label': 'Render steps' });
  steps.forEach(function (s) { ul.appendChild(h('li', null, h('span', { class: s.ok === false ? 'bad' : 'okc', 'aria-hidden': 'true', text: s.ok === false ? '✗' : '✓' }), h('span', { text: ' ' + s.name }), h('span', { class: 'muted', text: s.seconds != null ? ' ' + (+s.seconds).toFixed(1) + ' s' : '' }))); });
  return ul;
}
function renderProgress(el) {
  clear(el);
  var pr = D.video.progress || { planned: [], steps: [] }, planned = pr.planned || [], steps = pr.steps || [];
  var done = steps.length, total = Math.max(planned.length, done, 1);
  var names = steps.map(function (s) { return s.name; });
  var cur = planned.filter(function (n) { return names.indexOf(n) < 0; })[0] || 'Starting';
  var pct = Math.min(100, Math.round(done / total * 100));
  el.appendChild(h('p', { text: 'Rendering: ' + cur + ' (step ' + Math.min(done + 1, total) + ' of ' + total + ')' }));
  el.appendChild(h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': 'Render progress' }, h('div', { class: 'fill', style: 'width:' + pct + '%' })));
  if (steps.length) el.appendChild(stepList(steps));
}

function renderResult() {
  var v = D.video, box = D.el.result, r = v.result;
  var show = (v.status === 'done' || v.status === 'review' || v.status === 'failed' || v.status === 'stopped') && r && r.long; box.hidden = !show; if (!show) return;
  var sig = v.status + v.updated_at; if (box._sig === sig) return; box._sig = sig; clear(box);
  var q = '?v=' + encodeURIComponent(v.updated_at || '');
  box.appendChild(h('h2', { id: 'h-result', text: v.status === 'done' ? 'Result' : 'Previous render' }));
  if (v.status !== 'done') box.appendChild(msgBox('warn', 'This is the last rendered video. The script has changed since, so use Render to make a new one.'));
  var lv = h('video', { controls: 'controls', preload: 'metadata', poster: fileUrl(v.id, 'cover'), src: fileUrl(v.id, 'long') + q, 'aria-label': 'Long video' });
  var players = h('div', { class: 'players' },
    h('figure', { class: 'pl long' }, h('figcaption', { text: 'Long video ' + (r.long.width || '') + 'x' + (r.long.height || '') }), lv,
      h('div', { class: 'muted small', text: fmtLen(r.long.seconds) + ' · ' + fmtBytes(r.long.bytes) }),
      h('a', { class: 'btn', href: fileUrl(v.id, 'long', true), text: 'Download long video' })));
  if (r.short) {
    var sv = h('video', { controls: 'controls', preload: 'metadata', poster: fileUrl(v.id, 'short-cover'), src: fileUrl(v.id, 'short') + q, 'aria-label': 'Vertical Short' });
    players.appendChild(h('figure', { class: 'pl short' }, h('figcaption', { text: 'Short (9:16)' }), sv,
      h('div', { class: 'muted small', text: fmtLen(r.short.seconds) + ' · ' + fmtBytes(r.short.bytes) }),
      h('a', { class: 'btn', href: fileUrl(v.id, 'short', true), text: 'Download Short' })));
  }
  box.appendChild(players); Extras.captionLinks(box, v, r);
  var dl = h('dl', { class: 'facts' });
  function fact(k, val) { dl.appendChild(h('dt', { text: k })); dl.appendChild(h('dd', { text: val })); }
  if (r.voice) fact('Voice', (r.voice.engine || v.voice) + (r.voice.characters ? ' (' + r.voice.characters + ' characters)' : ''));
  if (D.cost) {
    var ck = D.cost;
    fact('Claude cost', money(ck.claude) + (ck.models && ck.models.length ? ' (' + ck.models.map(function (m) { return modelName(m.model) + ': ' + (m.input_tokens || 0).toLocaleString() + ' in / ' + (m.output_tokens || 0).toLocaleString() + ' out'; }).join('; ') + ')' : ''));
    fact('Voice cost', money(ck.voice) + ' (' + (VOICE_NAME[ck.voice_engine] || ck.voice_engine) + ')');
    fact('Total cost', money(ck.total) + ' at list prices as of ' + ck.rates_as_of);
  }
  box.appendChild(dl);
  if (r.steps && r.steps.length) { box.appendChild(h('h3', { text: 'Render steps' })); box.appendChild(stepList(r.steps)); }
  box.appendChild(h('p', { class: 'muted small', text: 'To change the video, edit the script above, save it, then use "Render again".' }));
}
