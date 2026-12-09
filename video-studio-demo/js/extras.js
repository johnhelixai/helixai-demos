'use strict';
/* Later additions: notifications, library search and filters, Settings tabs (spend, pronunciations, backup), sign-in help,
   script versions, rewrite a card, slide previews, screen tools and caption downloads. Loaded after the screens it plugs into. */
var Extras = {};

/* ---------- Notifications: tell the person when a video finishes ---------- */
Extras.notify = {
  seen: null,
  ask: function () { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* not available */ } },
  poll: function () {
    api('/videos').then(function (r) {
      var now = {}; (r.videos || []).forEach(function (v) { now[v.id] = v; });
      if (Extras.notify.seen) {
        Object.keys(now).forEach(function (id) {
          var was = Extras.notify.seen[id], v = now[id];
          if (!was || !(isWorking(was.status) || was.status === 'queued')) return;
          if (isWorking(v.status) || v.status === 'queued') return;
          var msg = v.status === 'done' ? 'is ready to watch' : v.status === 'review' ? 'has a script to review' : v.status === 'failed' ? 'failed' : 'stopped';
          say((v.title || 'A video') + ' ' + msg);
          try {
            if ('Notification' in window && Notification.permission === 'granted') {
              var n = new Notification('AI Video Production Studio', { body: (v.title || 'A video') + ' ' + msg });
              n.onclick = function () { window.focus(); location.hash = '#video/' + encodeURIComponent(id); n.close(); };
            }
          } catch (e) { /* ignore */ }
        });
      }
      Extras.notify.seen = now;
    }).catch(function () {}).then(function () { setTimeout(Extras.notify.poll, 12000); });
  }
};

/* ---------- Costs: how old the saved rates are ---------- */
Extras.ratesAge = function (asOf) {
  var t = Date.parse(asOf); if (!t) return 'rates as of ' + (asOf || '');
  var days = Math.floor((Date.now() - t) / 86400000);
  return 'rates as of ' + asOf + (days >= 30 ? ' (' + days + ' days old: update them in Settings)' : '');
};

/* ---------- Library: search, status filter, sort ---------- */
Extras.lib = (function () { var s = { q: '', status: 'all', sort: 'new' }; try { s = Object.assign(s, JSON.parse(localStorage.getItem('libState') || '{}')); } catch (e) { /* default */ } s.q = ''; return s; })();
Extras.libSave = function () { try { localStorage.setItem('libState', JSON.stringify({ status: Extras.lib.status, sort: Extras.lib.sort })); } catch (e) { /* ignore */ } };
Extras.libFilter = function (list) {
  var L = Extras.lib, q = L.q.trim().toLowerCase();
  var out = list.filter(function (v) {
    if (L.status !== 'all') { var grp = { work: isWorking(v.status) || v.status === 'queued', review: v.status === 'review' || v.status === 'draft', done: v.status === 'done', bad: v.status === 'failed' || v.status === 'stopped' }[L.status]; if (!grp) return false; }
    return !q || ((v.title || '') + ' ' + videoTarget(v)).toLowerCase().indexOf(q) >= 0;
  });
  return out.sort(function (a, b) {
    if (L.sort === 'old') return String(a.created_at).localeCompare(String(b.created_at));
    if (L.sort === 'title') return String(a.title || '').localeCompare(String(b.title || ''));
    return String(b.created_at).localeCompare(String(a.created_at));
  });
};
Extras.libBar = function (rerender) {
  var L = Extras.lib, q = h('input', { type: 'search', id: 'lib-q', placeholder: 'Search titles and apps', 'aria-label': 'Search videos', value: L.q });
  q.addEventListener('input', function () { L.q = q.value; rerender(); var n = document.getElementById('lib-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
  var chips = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Show' });
  [['all', 'All'], ['work', 'Running'], ['review', 'To review'], ['done', 'Done'], ['bad', 'Failed']].forEach(function (c) {
    var on = L.status === c[0], b = h('button', { type: 'button', class: on ? 'on' : '', role: 'radio', 'aria-checked': on ? 'true' : 'false', text: c[1] });
    b.addEventListener('click', function () { L.status = c[0]; Extras.libSave(); rerender(); }); chips.appendChild(b);
  });
  var so = select([{ value: 'new', label: 'Newest first' }, { value: 'old', label: 'Oldest first' }, { value: 'title', label: 'Title A to Z' }], L.sort, { 'aria-label': 'Sort' });
  so.addEventListener('change', function () { L.sort = so.value; Extras.libSave(); rerender(); });
  return h('div', { class: 'libbar' }, q, chips, so);
};
Extras.nextAction = function (v) {
  var t = { review: 'Review script', draft: 'Open', done: 'Watch', failed: 'Open', stopped: 'Open' }[v.status] || 'See progress';
  return h('a', { class: 'btn small primary', href: '#video/' + encodeURIComponent(v.id), text: t });
};

/* ---------- Apps: notices, sign-in help, duplicates ---------- */
Extras.securityNotice = function (host) {
  var slot = h('div'); host.appendChild(slot);
  api('/security').then(function (s) {
    if (s.secret_set || !(S.me && S.me.role === 'admin')) return;
    var box = h('div', { class: 'msg warn secnote', role: 'status' }, h('strong', { text: 'Keeping saved logins safe. ' }));
    var parts = [];
    if (!s.secret_set) parts.push('The key that locks saved passwords is kept in the same data folder as the passwords. Set STUDIO_SECRET (a long phrase, kept outside the data folder) when you start the studio, and do not change it afterwards or saved passwords stop working.');
    box.appendChild(document.createTextNode(parts.join(' '))); slot.appendChild(box);
  }).catch(function () {});
};
Extras.signinFail = function (a, r) {
  var box = h('div'), text = 'Sign-in did not work: ' + r.error;
  box.appendChild(msgBox('error', text));
  if (r.shot) box.appendChild(h('div', null, h('div', { class: 'muted small', text: 'Where it stopped:' }), h('img', { class: 'preview', src: '/api/apps/' + encodeURIComponent(a.id) + '/signin-shot?t=' + Date.now(), alt: 'The page where the automatic sign-in stopped' })));
  var hand = btn('Sign in by hand now', 'primary', function () {
    hand.disabled = true; hand.textContent = 'Opening the browser...';
    api('/apps/' + encodeURIComponent(a.id) + '/signin-by-hand', { method: 'POST' }).then(function (x) { location.hash = '#video/' + encodeURIComponent(x.video_id); })
      .catch(function (er) { hand.disabled = false; hand.textContent = 'Sign in by hand now'; box.appendChild(msgBox('error', er.message)); });
  });
  box.appendChild(h('div', { class: 'row' }, hand, h('span', { class: 'muted small', text: 'Opens a live browser on this app. Sign in once yourself (a code or phone prompt included) and the studio keeps the session.' })));
  return box;
};
Extras.dupBox = function (er, addAnyway) {
  var d = er.data || {}, box = h('div', { class: 'msg warn', role: 'alert' }, h('strong', { text: 'Already registered. ' }), document.createTextNode(er.message + ' '));
  var row = h('div', { class: 'row' });
  if (d.existing) row.appendChild(btn('Open "' + d.existing.name + '"', '', function () { Apps.show(d.existing.id, 'view'); }));
  row.appendChild(btn('Add it anyway', '', addAnyway)); box.appendChild(row); return box;
};

/* ---------- Settings: tabs, spend, pronunciations, backup ---------- */
Extras.tabs = function (host, panes) {
  var cur = Extras.setTab && panes.some(function (p) { return p.id === Extras.setTab; }) ? Extras.setTab : panes[0].id;
  var bar = h('div', { class: 'seg setseg', role: 'radiogroup', 'aria-label': 'Settings sections' }), btns = {};
  function show() { panes.forEach(function (p) { p.el.hidden = p.id !== cur; btns[p.id].className = p.id === cur ? 'on' : ''; btns[p.id].setAttribute('aria-checked', p.id === cur ? 'true' : 'false'); }); }
  panes.forEach(function (p) { var b = h('button', { type: 'button', role: 'radio', 'aria-checked': 'false', text: p.label }); b.addEventListener('click', function () { cur = Extras.setTab = p.id; show(); }); btns[p.id] = b; bar.appendChild(b); });
  host.appendChild(bar); panes.forEach(function (p) { host.appendChild(p.el); }); show();
};
// Claude credit: Anthropic has no API for the prepaid balance, so it is typed in here and the studio counts down from it
Extras.balance = function (host) {
  var card = h('section', { class: 'card' }); host.appendChild(card);
  function paint(b) {
    S.status = S.status || {}; S.status.balance = b; if (typeof renderBalance === 'function') renderBalance();
    clear(card); card.appendChild(h('h2', { text: 'Claude balance and cost warning' }));
    card.appendChild(h('p', { class: 'muted', text: 'Anthropic does not let apps read your credit balance, so copy it from the Anthropic Console (Settings > Billing) into the box below. The studio then takes off what each video costs and shows what is left at the top of every page. Update it whenever you add credit.' }));
    if (b.out_of_credit) card.appendChild(msgBox('error', 'Anthropic refused a request on ' + fmtDate(b.out_of_credit) + ' because the credit ran out. Add credit in the Console, then enter the new balance here.'));
    if (b.set) card.appendChild(h('p', null, h('strong', { text: 'About ' + dollars(b.balance) + ' left' }), ' (' + dollars(b.amount_set) + ' entered on ' + fmtDate(b.set_at) + ', less ' + dollars(b.spent_since) + ' spent by the studio since). Steps not tied to a video, such as checking a brief, are not counted, so the real balance can be a few cents lower.'));
    var amt = h('input', { type: 'number', min: '0', step: '0.01', class: 'num', 'aria-label': 'Claude balance in dollars', placeholder: b.set ? String(b.balance) : 'e.g. 25.00' });
    var warn = h('input', { type: 'number', min: '0', step: '1', class: 'num', 'aria-label': 'Warn above this many dollars', value: String(b.warn_over) });
    var msg = h('span', { role: 'status', class: 'muted small' });
    var save = btn('Save', 'primary', function () {
      var body = { warn_over: Number(warn.value) || 0 }; if (amt.value !== '') body.amount = Number(amt.value);
      api('/balance', { method: 'PUT', body: body }).then(function (x) { paint(x); say('Saved'); }).catch(function (e) { msg.textContent = e.message; });
    });
    card.appendChild(h('div', { class: 'row' }, field('Balance in the Anthropic Console now (US dollars)', amt), field('Warn when a video could cost more than (US dollars, 0 for never)', warn), save, msg));
  }
  api('/balance').then(paint).catch(function (e) { clear(card).appendChild(msgBox('error', e.message)); });
};
Extras.spend = function (host) {
  var card = h('section', { class: 'card' }, h('h2', { text: 'Spend so far' }), h('div', { class: 'loading', text: 'Loading...' })); host.appendChild(card);
  function paint(s) {
    clear(card); card.appendChild(h('h2', { text: 'Spend so far' }));
    card.appendChild(h('p', { class: 'muted', text: 'What the videos in the library cost, from the tokens and characters each one used, at the saved rates. Free steps count as nothing.' }));
    var inp = h('input', { type: 'number', min: '0', step: '1', class: 'num', 'aria-label': 'Monthly budget in dollars', value: s.budget || '' });
    var msg = h('span', { role: 'status', class: 'muted small' });
    var save = btn('Save budget', '', function () { api('/spend/budget', { method: 'PUT', body: { budget: Number(inp.value) || 0 } }).then(function (x) { paint(x); say('Budget saved'); }).catch(function (e) { msg.textContent = e.message; }); });
    card.appendChild(h('p', null, h('strong', { text: 'This month: ' + money(s.this_month) }), s.budget ? ' of a ' + money(s.budget) + ' budget' : ''));
    if (s.over) card.appendChild(msgBox('warn', 'This month’s spend has reached the budget you set. The studio still asks before each paid step.'));
    card.appendChild(h('div', { class: 'row' }, field('Monthly budget (US dollars, 0 for none)', inp), save, msg));
    var tb = h('tbody'); s.months.forEach(function (m) { tb.appendChild(h('tr', null, h('th', { scope: 'row', text: m.month }), h('td', { text: String(m.videos) }), h('td', { text: money(m.claude) }), h('td', { text: money(m.voice) }), h('td', { text: money(m.total) }))); });
    if (!s.months.length) tb.appendChild(h('tr', null, h('td', { colspan: '5', text: 'Nothing yet.' })));
    card.appendChild(h('div', { class: 'tablewrap' }, h('table', { class: 'ratetable' }, h('thead', null, h('tr', null, h('th', { text: 'Month' }), h('th', { text: 'Videos' }), h('th', { text: 'Claude' }), h('th', { text: 'Voice' }), h('th', { text: 'Total' }))), tb)));
    var vt = h('tbody'); s.videos.slice(0, 10).forEach(function (v) { vt.appendChild(h('tr', null, h('th', { scope: 'row' }, h('a', { href: '#video/' + encodeURIComponent(v.id), text: v.title || v.id })), h('td', { text: fmtDate(v.created_at) }), h('td', { text: money(v.total) }))); });
    if (s.videos.length) card.appendChild(h('details', null, h('summary', { text: 'Latest videos' }), h('div', { class: 'tablewrap' }, h('table', { class: 'ratetable' }, h('thead', null, h('tr', null, h('th', { text: 'Video' }), h('th', { text: 'Created' }), h('th', { text: 'Cost' }))), vt))));
  }
  api('/spend').then(paint).catch(function (e) { clear(card).appendChild(msgBox('error', e.message)); });
};
Extras.pron = function (host) {
  var card = h('section', { class: 'card' }, h('h2', { text: 'Pronunciation list' }), h('div', { class: 'loading', text: 'Loading...' })); host.appendChild(card);
  api('/pronunciations').then(function (r) {
    var rows = (r.list || []).slice(); clear(card); card.appendChild(h('h2', { text: 'Pronunciation list' }));
    card.appendChild(h('p', { class: 'muted', text: 'Words the voice gets wrong. Write the word as it appears in the script and how it should sound, for example "SQL" and "sequel". Captions keep the written word; only the voice changes. Applies to every video rendered after you save.' }));
    var tb = h('tbody'), msg = h('div', { role: 'status' });
    function row(a) {
      var w = h('input', { type: 'text', 'aria-label': 'Word as written', value: a[0], maxlength: '60' }), s = h('input', { type: 'text', 'aria-label': 'How it sounds', value: a[1], maxlength: '100' });
      var tr = h('tr', null, h('td', null, w), h('td', null, s), h('td', null, btn('Remove', 'small danger-o', function () { tr.remove(); })));
      tr._get = function () { return [w.value.trim(), s.value.trim()]; }; return tr;
    }
    rows.forEach(function (a) { tb.appendChild(row(a)); });
    card.appendChild(h('div', { class: 'tablewrap' }, h('table', { class: 'ratetable' }, h('thead', null, h('tr', null, h('th', { text: 'Written' }), h('th', { text: 'Spoken as' }), h('th', { text: '' }))), tb)));
    var save = btn('Save list', 'primary', function () {
      var list = [].slice.call(tb.children).map(function (t) { return t._get(); }).filter(function (a) { return a[0] && a[1]; });
      api('/pronunciations', { method: 'PUT', body: { list: list } }).then(function () { clear(msg).appendChild(msgBox('ok', 'Saved.')); say('Pronunciations saved'); }).catch(function (e) { clear(msg).appendChild(msgBox('error', e.message)); });
    });
    card.appendChild(h('div', { class: 'row' }, btn('Add a word', '', function () { tb.appendChild(row(['', ''])); }), save)); card.appendChild(msg);
  }).catch(function (e) { clear(card).appendChild(msgBox('error', e.message)); });
};
Extras.backup = function (host) {
  var card = h('section', { class: 'card admin-only' }, h('h2', { text: 'Backup and restore' })), msg = h('div', { role: 'status' });
  card.appendChild(h('p', { class: 'muted', text: 'The export holds your settings (brand kit, rates, default voice, pronunciations, budget), your apps and your scripts. It does not hold saved logins, sign-ins, screens or videos. To keep those, copy the studio_data volume.' }));
  var file = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Export file to restore' });
  var restore = btn('Restore from file', '', function () {
    var f = file.files && file.files[0]; if (!f) { clear(msg).appendChild(msgBox('error', 'Choose an export file first.')); return; }
    f.text().then(function (t) { return api('/export/restore', { method: 'POST', body: JSON.parse(t) }); }).then(function (r) {
      clear(msg).appendChild(msgBox('ok', 'Restored ' + r.settings + ' settings, ' + r.apps + ' apps and ' + r.videos + ' scripts. ' + r.note)); say('Restored');
    }).catch(function (e) { clear(msg).appendChild(msgBox('error', 'Could not restore: ' + e.message)); });
  });
  card.appendChild(h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '/api/export', text: 'Download export' }), file, restore)); card.appendChild(msg); host.appendChild(card); dropTarget(card, file, function (m) { clear(msg).appendChild(msgBox('error', m)); });
};

/* ---------- Video page: versions, rewrite a card, slide previews, screen tools, captions ---------- */
Extras.versions = function (box) {
  var det = h('details', { class: 'versions' }, h('summary', { text: 'Earlier versions of this script' })), body = h('div');
  det.appendChild(body);
  det.addEventListener('toggle', function () {
    if (!det.open) return; clear(body).appendChild(h('div', { class: 'loading', text: 'Loading...' }));
    api('/videos/' + encodeURIComponent(D.id) + '/versions').then(function (r) {
      clear(body); if (!r.versions.length) { body.appendChild(h('p', { class: 'muted', text: 'No earlier versions yet. Each time you save a change, the version before it is kept here.' })); return; }
      var ul = h('ul', { class: 'plain vlist' });
      r.versions.forEach(function (x) {
        var res = h('div');
        var b = btn('Restore', 'small', function () {
          if (D.dirty) { clear(res).appendChild(msgBox('warn', 'You have unsaved changes. Save or discard them first (reload the page to discard).')); return; }
          b._focusBack = b; confirmBar(res, 'Put this version back? The current script is kept as a version too.', 'Restore', function () {
            api('/videos/' + encodeURIComponent(D.id) + '/versions/' + x.index + '/restore', { method: 'POST' }).then(function () { D.dirty = false; D.key = null; say('Version restored'); loadDetail(); }).catch(function (e) { clear(res).appendChild(msgBox('error', e.message)); });
          });
        });
        ul.appendChild(h('li', null, h('span', { text: fmtDate(x.at) + ' · ' + (x.title || 'Untitled') + ' · ' + x.cards + ' cards' + (x.note ? ' · ' + x.note : '') + ' ' }), b, res));
      });
      body.appendChild(ul);
    }).catch(function (e) { clear(body).appendChild(msgBox('error', e.message)); });
  });
  box.appendChild(det);
};
// Rewrite the whole script from the screens already captured (no new recording)
Extras.rewriteAll = function (box) {
  var hint = h('input', { type: 'text', placeholder: 'e.g. shorter, plainer words, add the Settings and Admin tabs, start with the problem', 'aria-label': 'What to change in the whole script', maxlength: '300' });
  var res = h('div', { 'aria-live': 'polite' });
  var go = btn('Rewrite the whole script', 'primary', function () {
    clear(res);
    if (D.dirty) { res.appendChild(msgBox('warn', 'Save the script first: the rewrite works from the saved version, and the saved one is kept as a version.')); return; }
    go.disabled = true;
    var v = D.video;
    api('/estimate', { method: 'POST', body: { mode: 'manual', length_s: v.length_s, voice: v.voice, screens: (v.captures || []).length || undefined } }).then(function (r) {
      return withCost(r.estimate, { title: 'Rewrite the whole script?', yes: 'Rewrite' }, function (c) { return api('/videos/' + encodeURIComponent(D.id) + '/rewrite-script', { method: 'POST', body: { hint: hint.value.trim(), confirm_cost: !!c } }); });
    }).then(function (r) {
      go.disabled = false; if (r && r.cancelled) return;
      D.dirty = false; D.key = null; D.openCards = null; say('Rewriting the script'); loadDetail();
    }).catch(function (er) { go.disabled = false; res.appendChild(msgBox('error', er.message)); });
  });
  box.appendChild(h('div', { class: 'card rewrite-all' }, h('strong', { text: 'Rewrite' }),
    h('p', { class: 'small', text: 'Rewrite the whole script from the screens you already have, with a short instruction. The current script is kept under Versions. To rewrite just one card, open the card and use "Rewrite this card".' }),
    field('What should change?', hint), h('div', { class: 'row' }, go, h('span', { class: 'muted small', text: 'One script-writer call: you see the price first.' })), res));
};
Extras.rewrite = function (wrap, c, ci) {
  var hint = h('input', { type: 'text', placeholder: 'e.g. shorter, less technical, mention the export button', 'aria-label': 'What to change in card ' + (ci + 1), maxlength: '200' });
  var res = h('div', { 'aria-live': 'polite' });
  var go = btn('Rewrite this card', '', function () {
    clear(res);
    if (D.dirty) { res.appendChild(msgBox('warn', 'Save the script first: the rewrite works from the saved version.')); return; }
    go.disabled = true;
    api('/videos/' + encodeURIComponent(D.id) + '/rewrite-estimate').then(function (e) {
      return withCost(e.estimate, { title: 'Rewrite card ' + (ci + 1) + '?', yes: 'Rewrite' }, function (conf) { return api('/videos/' + encodeURIComponent(D.id) + '/rewrite-card', { method: 'POST', body: { index: ci, hint: hint.value.trim(), confirm_cost: !!conf } }); });
    }).then(function (r) {
      go.disabled = false; if (r && r.cancelled) return;
      D.dirty = false; D.key = null; D.openCards = null; say('Card rewritten'); loadDetail();
    }).catch(function (er) { go.disabled = false; res.appendChild(msgBox('error', er.message)); });
  });
  wrap.appendChild(h('div', { class: 'rewrite' }, field('Rewrite this card with Claude (the previous wording is kept in the versions)', hint), h('div', { class: 'row' }, go, h('span', { class: 'muted small', text: 'Costs a few cents. You see the price first.' })), res));
};
Extras.previewAll = function (anchor) {
  var T = D.topic, cards = T.cards || [], root = document.getElementById('lightbox-root'); clear(root);
  var close = h('button', { class: 'btn', type: 'button', text: 'Close' }), grid = h('div', { class: 'lb-grid' }), status = h('div', { class: 'muted', role: 'status', text: 'Drawing slide 1 of ' + cards.length + '...' });
  var box = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'All slides' }, h('div', { class: 'lb-in wide' }, h('div', { class: 'lb-bar' }, h('strong', { text: 'All slides, as they will look in the video' }), close), status, grid));
  function shut() { document.removeEventListener('keydown', onKey, true); clear(root); if (anchor && document.contains(anchor)) anchor.focus(); }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); shut(); } }
  close.addEventListener('click', shut); box.addEventListener('click', function (e) { if (e.target === box) shut(); }); document.addEventListener('keydown', onKey, true);
  root.appendChild(box); close.focus();
  var i = 0;
  (function next() {
    if (i >= cards.length || !document.contains(box)) { status.textContent = cards.length + ' slides. This is the look only: the words are the ones in the editor above (including unsaved changes).'; return; }
    var n = i++;
    fetch('/api/videos/' + encodeURIComponent(D.id) + '/preview-card', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ card: cards[n] }) })
      .then(function (r) { if (!r.ok) throw new Error('Could not draw slide ' + (n + 1)); return r.blob(); })
      .then(function (b) { grid.appendChild(h('figure', null, h('img', { src: URL.createObjectURL(b), alt: 'Slide ' + (n + 1) + ': ' + (cards[n].heading || '') }), h('figcaption', { class: 'small', text: (n + 1) + '. ' + (cards[n].heading || '') }))); status.textContent = 'Drawing slide ' + Math.min(i + 1, cards.length) + ' of ' + cards.length + '...'; next(); })
      .catch(function (er) { status.textContent = er.message; });
  })();
};
Extras.screenTools = function (ul, caps) {
  [].slice.call(ul.querySelectorAll('.capcard')).forEach(function (li, i) {
    var c = caps[i]; if (!c) return; var res = h('div', { 'aria-live': 'polite' }), info = li.querySelector('.cinfo');
    var rm = btn('Remove screen', 'small danger-o', function () {
      li._focusBack = rm; confirmBar(li, 'Remove ' + c.id + ' from this video? It is taken out of the script too.', 'Remove', function () {
        api('/videos/' + encodeURIComponent(D.id) + '/screen/' + encodeURIComponent(c.id), { method: 'DELETE' }).then(function () { D.capKey = null; D.key = null; D.dirty = false; say('Screen removed'); loadDetail(); }).catch(function (e) { clear(res).appendChild(msgBox('error', e.message)); });
      });
    });
    var file = h('input', { type: 'file', accept: 'image/png,image/jpeg', hidden: 'hidden', 'aria-label': 'New picture for ' + c.id });
    var rp = btn('Replace picture', 'small', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0]; if (!f) return; var fr = new FileReader();
      fr.onload = function () {
        api('/videos/' + encodeURIComponent(D.id) + '/screen/' + encodeURIComponent(c.id), { method: 'PUT', body: { image: fr.result } }).then(function () {
          var img = li.querySelector('img'); if (img) img.src = capUrl(D.id, c.id) + (capUrl(D.id, c.id).indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(); say('Picture replaced'); clear(res).appendChild(msgBox('ok', 'Replaced. Render again to use it.'));
        }).catch(function (e) { clear(res).appendChild(msgBox('error', e.message)); });
      };
      fr.readAsDataURL(f);
    });
    info.appendChild(h('div', { class: 'row' }, rp, rm, file)); info.appendChild(res);
    dropTarget(li, file, function (m) { clear(res).appendChild(msgBox('error', m)); });
  });
};
Extras.captionLinks = function (box, v, r) {
  var row = h('div', { class: 'row' });
  [['long', 'Download captions (SRT)'], ['short', 'Download Short captions (SRT)']].forEach(function (k) {
    if (k[0] === 'short' && !r.short) return;
    fetch('/api/videos/' + encodeURIComponent(v.id) + '/captions/' + k[0], { method: 'HEAD' }).then(function (x) { if (x.ok) row.appendChild(h('a', { class: 'btn', href: '/api/videos/' + encodeURIComponent(v.id) + '/captions/' + k[0], text: k[1] })); }).catch(function () {});
  });
  box.appendChild(row);
};

setTimeout(Extras.notify.poll, 3000);

/* Settings > Pronunciation and backup: the briefs this person used for New video, with a way to clear them */
Extras.history = function (host) {
  var card = h('div', { class: 'card' }, h('h2', { text: 'Prompt history' })), body = h('div'), msg = h('div', { 'aria-live': 'polite' });
  card.appendChild(h('p', { class: 'muted', text: 'The briefs you used on New video are kept so you can pick one again. Only you see yours.' })); card.appendChild(body); card.appendChild(msg); host.appendChild(card);
  function load() {
    api('/prompt-history').then(function (r) {
      clear(body); var l = r.list || [];
      if (!l.length) { body.appendChild(h('p', { class: 'muted', text: 'No prompts saved yet.' })); return; }
      var ul = h('ul', { class: 'plain small' });
      l.slice(0, 8).forEach(function (x, i) { ul.appendChild(h('li', null, (x.text.length > 110 ? x.text.slice(0, 110) + '\u2026' : x.text) + (x.app ? '  (' + x.app + ')' : ''), ' ', btn('Remove', 'small', function () { api('/prompt-history?i=' + i, { method: 'DELETE' }).then(load); }))); });
      body.appendChild(ul); if (l.length > 8) body.appendChild(h('p', { class: 'small muted', text: '…and ' + (l.length - 8) + ' more.' }));
      var clr = btn('Clear my prompt history (' + l.length + ')', 'danger-o', function () { card._focusBack = clr; confirmBar(card, 'Clear all ' + l.length + ' saved prompts? This cannot be undone.', 'Clear history', function () { api('/prompt-history', { method: 'DELETE' }).then(function () { say('Prompt history cleared'); load(); }).catch(function (e) { msg.appendChild(msgBox('error', e.message)); }); }); });
      body.appendChild(h('div', { class: 'row' }, clr));
    }).catch(function (e) { clear(body); body.appendChild(msgBox('error', e.message)); });
  }
  load();
};
