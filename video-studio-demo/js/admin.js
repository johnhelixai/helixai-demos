'use strict';
/* Apps, Prompts, Settings */
var Apps = {
  sel: null, mode: 'view', results: {},      // sel: the app shown on the right; mode: view | edit | add
  load: function () {
    return api('/apps').then(function (r) { S.apps = r.apps || []; Apps.render(); }).catch(function (e) {
      var p = clear(document.getElementById('panel-apps')); p.appendChild(msgBox('error', 'Could not load apps: ' + e.message));
    });
  },
  current: function () { return S.apps.filter(function (x) { return x.id === Apps.sel; })[0] || null; },
  show: function (id, mode) { Apps.sel = id; Apps.mode = mode || 'view'; Apps.render(); var f = document.getElementById('app-name'); if (f && Apps.mode !== 'view') f.focus(); },
  render: function () {
    var p = clear(document.getElementById('panel-apps'));
    p.appendChild(h('div', { class: 'page-head' }, h('h1', { text: 'Apps' })));
    p.appendChild(h('p', { class: 'note', text: 'Any website or app can be registered here, so it is one click away on the New video form. The allowed hosts list limits where the AI camera operator may go: links to other hosts are blocked, while images, fonts and scripts a site loads are fine. A live session you drive yourself is not restricted.' }));
    if (S.me && S.me.role === 'admin') Extras.securityNotice(p);
    p.appendChild(h('p', { class: 'note' }, 'From inside Docker, ', h('code', { text: 'localhost' }), ' means this machine: the studio reaches apps on your computer automatically.'));
    // The two explanations fold into one line so the list of apps is what you see first
    var notes = Array.prototype.slice.call(p.querySelectorAll(':scope > .note'));
    if (notes.length) { var tips = h('details', { class: 'card tips' }, h('summary', { text: 'How apps work (allowed hosts, read-only, localhost)' })); notes.forEach(function (n) { tips.appendChild(n); }); p.insertBefore(tips, p.children[1] || null); }
    if (!Apps.current() && Apps.mode !== 'add') { if (S.apps.length) Apps.sel = S.apps[0].id; else Apps.mode = 'add'; }
    var two = h('div', { class: 'two' });
    var list = h('div', { class: 'applist' });
    list.appendChild(h('div', { class: 'row listhead' }, h('h2', { text: 'Your apps' }), btn('Add new app', 'primary admin-only', function () { Apps.show(null, 'add'); })));
    if (!S.apps.length) list.appendChild(h('div', { class: 'empty small' }, 'No apps yet. Add the first one with the form.'));
    var ul = h('ul', { class: 'applist-items', 'aria-label': 'Apps' });
    S.apps.forEach(function (a) {
      var on = Apps.mode !== 'add' && Apps.sel === a.id;
      var b = h('button', { type: 'button', class: 'appitem' + (on ? ' selected' : ''), 'aria-current': on ? 'true' : null },
        h('span', { class: 'an', text: a.name }), h('span', { class: 'au mono small', text: a.url }),
        h('span', { class: 'ab' },
          h('span', { class: 'badge ' + (a.read_only ? 'st-done' : 'st-stopped'), text: a.read_only ? 'Read-only' : 'Can change data' }),
          a.signin ? h('span', { class: 'badge st-done', text: 'Signed in' }) : null,
          a.login ? h('span', { class: 'badge st-review', text: 'Auto sign-in' }) : null));
      b.addEventListener('click', function () { Apps.show(a.id, 'view'); });
      ul.appendChild(h('li', null, b));
    });
    list.appendChild(ul);
    two.appendChild(list);
    two.appendChild(Apps.mode === 'view' && Apps.current() ? Apps.detail(Apps.current()) : Apps.form());
    p.appendChild(two);
  },
  detail: function (a) {
    var box = h('div', { class: 'card appcard appdetail' });
    var res = h('div', { class: 'checkres', 'aria-live': 'polite' });
    var r = Apps.results[a.id]; if (r) Apps.showResult(res, r);
    var chk = btn('Check connection', 'primary', function () {
      chk.disabled = true; chk.textContent = 'Checking...'; clear(res);
      api('/apps/' + encodeURIComponent(a.id) + '/check', { method: 'POST' }).then(function (x) { Apps.results[a.id] = x; }).catch(function (e) { Apps.results[a.id] = { ok: false, error: e.message }; })
        .then(function () { chk.disabled = false; chk.textContent = 'Check connection'; Apps.showResult(res, Apps.results[a.id]); });
    });
    var del = btn('Delete', 'danger-o admin-only', function () {
      box._focusBack = del;
      confirmBar(box, 'Delete the app "' + a.name + '"? Existing videos keep their captures.', 'Delete app', function () {
        api('/apps/' + encodeURIComponent(a.id), { method: 'DELETE' }).then(function () { say('App deleted'); Apps.sel = null; Apps.load(); }).catch(function (e) { box.appendChild(msgBox('error', e.message)); });
      });
    });
    box.appendChild(h('div', { class: 'ahead' }, h('h2', { text: a.name }), h('span', { class: 'badge ' + (a.read_only ? 'st-done' : 'st-stopped'), text: a.read_only ? 'Read-only' : 'Can change data' })));
    box.appendChild(h('div', { class: 'mono small', text: a.url }));
    var byHand = btn('Sign in by hand', '', function () {
      byHand.disabled = true; byHand.textContent = 'Opening the browser...'; clear(res);
      api('/apps/' + encodeURIComponent(a.id) + '/signin-by-hand', { method: 'POST' }).then(function (r) { location.hash = '#video/' + encodeURIComponent(r.video_id); })
        .catch(function (er) { byHand.disabled = false; byHand.textContent = 'Sign in by hand'; res.appendChild(msgBox('error', er.message)); });
    });
    byHand.title = 'Opens a live browser on this app so you can sign in yourself (a code or phone prompt included), then keeps the sign-in';
    box.appendChild(h('div', { class: 'row' }, chk, btn('Edit', 'admin-only', function () { Apps.show(a.id, 'edit'); }), byHand, del));
    box.appendChild(res);
    var si = h('div', { class: 'small signin' });
    if (a.signin) {
      si.appendChild(h('span', { class: 'badge st-done', text: 'Signed in (saved)' })); si.appendChild(document.createTextNode(' saved ' + new Date(a.signin.saved_at).toLocaleString() + '. Videos for this app start signed in. '));
      si.appendChild(btn('Forget sign-in', 'danger-o admin-only', function () { api('/apps/' + encodeURIComponent(a.id) + '/signin', { method: 'DELETE' }).then(function () { say('Sign-in forgotten'); Apps.load(); }).catch(function (e) { box.appendChild(msgBox('error', e.message)); }); }));
    } else si.appendChild(h('span', { class: 'muted', text: 'No saved sign-in. To save one: make a video with "I will walk through it myself", sign in, then press Save sign-in.' }));
    box.appendChild(si);
    var lg = h('div', { class: 'small signin' }), lres = h('div', { 'aria-live': 'polite' });
    if (a.login) {
      lg.appendChild(h('span', { class: 'badge st-done', text: 'Auto sign-in' }));
      lg.appendChild(document.createTextNode(' ' + (a.login.kind === 'google' ? 'Google' : 'App login') + ' as ' + a.login.username + ' (password saved, never shown). The AI walkthrough signs in with it when the app asks. '));
      var tst = btn('Test sign-in', '', function () {
        tst.disabled = true; tst.textContent = 'Signing in...'; clear(lres);
        api('/apps/' + encodeURIComponent(a.id) + '/signin-test', { method: 'POST' }).then(function (r) {
          lres.appendChild(r.ok ? h('div', { class: 'msg ok' }, r.already ? 'The app did not ask for a sign-in.' : 'Signed in and kept the session.') : Extras.signinFail(a, r));
          if (r.ok) Apps.load();
        }).catch(function (er) { lres.appendChild(msgBox('error', er.message)); }).then(function () { tst.disabled = false; tst.textContent = 'Test sign-in'; });
      });
      lg.appendChild(tst);
    } else lg.appendChild(h('span', { class: 'muted', text: 'No saved login. Use Edit to add a user name and password so the AI can sign in by itself.' }));
    box.appendChild(lg); box.appendChild(lres);
    if ((a.dev_ports || []).length) box.appendChild(h('div', { class: 'muted small', text: 'Local dev ports forwarded to this PC: ' + a.dev_ports.join(', ') }));
    if ((a.allow_hosts || []).length) box.appendChild(h('div', { class: 'muted small', text: 'Allowed hosts: ' + a.allow_hosts.join(', ') }));
    if (a.notes) box.appendChild(h('p', { class: 'small', text: a.notes }));
    return box;
  },
  showResult: function (el, r) {
    clear(el);
    if (r.ok) {
      el.appendChild(h('div', { class: 'msg ok' }, h('strong', { text: 'Connected. ' }), 'HTTP ' + r.status + ', ' + r.ms + ' ms. Page title: ' + (r.title || '(none)') + (r.landed ? '. Landed on ' + r.landed : '')));
      if (r.preview && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+\/=]+$/.test(r.preview)) el.appendChild(h('img', { class: 'preview', src: r.preview, alt: 'Preview of the app home page' }));
    } else el.appendChild(msgBox('error', 'Could not connect: ' + (r.error || 'unknown error')));
  },
  form: function () {
    var a = Apps.mode === 'edit' ? Apps.current() : null;
    var f = h('form', { class: 'card form', novalidate: 'novalidate' });
    f.appendChild(h('h2', { text: a ? 'Edit app' : 'Add an app' }));
    var name = h('input', { type: 'text', id: 'app-name', required: 'required', maxlength: '80' }); name.value = a ? a.name : '';
    var url = h('input', { type: 'text', required: 'required', placeholder: 'http://localhost:8100/' }); url.value = a ? a.url : '';
    var hosts = h('input', { type: 'text', placeholder: 'cdn.example.com, api.example.com' }); hosts.value = a ? (a.allow_hosts || []).join(', ') : '';
    var dev = h('input', { type: 'text', inputmode: 'numeric', placeholder: '5173, 4828' }); dev.value = a ? (a.dev_ports || []).join(', ') : '';
    var ro = h('input', { type: 'checkbox', checked: a ? a.read_only : true });
    var notes = h('textarea', { rows: '4', placeholder: 'What the app is and where things are, e.g. "Network management console. The Verification queue is under Intake; reviewers work in Provider Ops."' }); notes.value = a ? (a.notes || '') : '';
    var lk = h('select', { 'aria-label': 'How this app signs in' });
    [['none', 'No saved login (sign in by hand when asked)'], ['app', 'Username and password on the app’s own login page'], ['google', 'Sign in with Google']].forEach(function (o) { lk.appendChild(h('option', { value: o[0], text: o[1] })); });
    lk.value = a && a.login ? a.login.kind : 'none';
    var lu = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'user name or email' }); lu.value = a && a.login ? a.login.username : '';
    var lp = h('input', { type: 'password', autocomplete: 'new-password', placeholder: a && a.login && a.login.has_password ? 'Saved. Leave blank to keep it' : 'password' });
    var lshow = h('button', { type: 'button', class: 'btn small', 'aria-pressed': 'false', text: 'Show' });
    lshow.addEventListener('click', function () { var on = lp.type === 'password'; lp.type = on ? 'text' : 'password'; lshow.textContent = on ? 'Hide' : 'Show'; lshow.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var lbox = h('div', { class: 'loginbox' },
      field('User name or email', lu), field('Password', h('div', { class: 'pwrow' }, lp, lshow), 'Encrypted on this computer. Use Show to check what you typed. A password that is already saved cannot be shown again (it is stored encrypted); type a new one to replace it. It is never sent to the AI model or logged: the studio types it into the login page itself.'),
      h('div', { class: 'note small', text: 'Google sign-in often refuses automated browsers or asks for a phone prompt or 2-step code. When that happens the studio tells you and opens the live browser so you can sign in once by hand.' }));
    var sel1 = h('input', { type: 'text', placeholder: 'https://app.example.com/login', value: a && a.login ? a.login.login_url || '' : '' }), sel2 = h('input', { type: 'text', placeholder: '#username', value: a && a.login ? a.login.user_sel || '' : '' }), sel3 = h('input', { type: 'text', placeholder: '#password', value: a && a.login ? a.login.pass_sel || '' : '' });
    var adv = h('details', { class: 'advlogin' }, h('summary', { text: 'If automatic sign-in does not work' }), h('p', { class: 'muted small', text: 'The studio finds the login boxes by their usual names. If your login page is unusual, say where it is and which boxes to fill (CSS selectors). All three are optional.' }), field('Login page address', sel1), field('User name box (selector)', sel2), field('Password box (selector)', sel3));
    lbox.appendChild(adv);
    var gnote = h('div', { class: 'msg warn', role: 'status', text: 'Google accounts with 2-step verification (most of them) cannot be signed in by the studio: Google asks for a code or a phone prompt. Save this login only if your Google account has no extra check; otherwise use "Sign in by hand" once on the app\u2019s page, or give the app its own login.' });
    lbox.insertBefore(gnote, lbox.firstChild);
    function syncLogin() { lbox.hidden = lk.value === 'none'; gnote.hidden = lk.value !== 'google'; adv.hidden = lk.value !== 'app'; }
    lk.addEventListener('change', syncLogin); syncLogin();
    var err = h('div');
    f.appendChild(field('Application name', name)); f.appendChild(field('Application URL', url, 'The address the camera operator starts from.'));
    f.appendChild(field('Allowed hosts (comma separated)', hosts, 'The address\'s own host is always allowed. Add others only if pages load from them.'));
    f.appendChild(field('Local dev ports (optional)', dev, 'Only for an app that loads part of its page from a dev server on this PC, such as a HubSpot card under hs project dev (ports 5173, 4828). The recording browser forwards these ports to this PC. Leave blank for any other app.'));
    f.appendChild(h('div', { class: 'field' }, h('label', { class: 'inl' }, ro, ' Read-only'), h('div', { class: 'hint', text: 'Refuses clicks that look like they change data (delete, send, approve...).' })));
    f.appendChild(field('Notes for the camera operator', notes, 'What the app is and where things are: helps the camera operator.'));
    f.appendChild(field('Automatic sign-in', lk, 'So the AI walkthrough can start already signed in. Leave as "No saved login" to sign in by hand instead.')); f.appendChild(lbox);
    f.appendChild(err);
    var go = h('button', { type: 'submit', class: 'btn primary', text: a ? 'Save changes' : 'Add app' });
    f.appendChild(h('div', { class: 'row' }, go, btn('Cancel', '', function () { Apps.mode = 'view'; Apps.render(); })));
    f.addEventListener('submit', function (e) {
      e.preventDefault(); clear(err);
      if (!name.value.trim() || !url.value.trim()) { err.appendChild(msgBox('error', 'Application name and application URL are required.')); return; }
      var body = { name: name.value.trim(), url: url.value.trim(), allow_hosts: hosts.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean), read_only: ro.checked, notes: notes.value.trim(), dev_ports: dev.value };
      body.login = lk.value === 'none' ? { kind: 'none' } : { kind: lk.value, username: lu.value.trim(), password: lp.value, login_url: sel1.value.trim(), user_sel: sel2.value.trim(), pass_sel: sel3.value.trim() };
      go.disabled = true;
      function save() { return api(a ? '/apps/' + encodeURIComponent(a.id) : '/apps', { method: a ? 'PUT' : 'POST', body: body }).then(function (r) { say('App saved'); Apps.sel = (r.app && r.app.id) || Apps.sel; Apps.mode = 'view'; Apps.load(); })
        .catch(function (er) { go.disabled = false; clear(err); if (er.data && er.data.code === 'duplicate') err.appendChild(Extras.dupBox(er, function () { body.allow_duplicate = true; go.disabled = true; save(); })); else err.appendChild(msgBox('error', er.message)); }); }
      save();
    });
    return f;
  }
};

var Prompts = {
  list: [], models: [], efforts: [], sel: 'planner', detail: null, msg: null,
  load: function () {
    return api('/prompts').then(function (r) {
      Prompts.list = r.prompts || []; Prompts.models = r.models || (S.status && S.status.models) || []; Prompts.efforts = r.efforts || (S.status && S.status.efforts) || [];
      if (!Prompts.list.some(function (x) { return x.id === Prompts.sel; }) && Prompts.list[0]) Prompts.sel = Prompts.list[0].id;
      return api('/prompts/' + Prompts.sel);
    }).then(function (d) { Prompts.detail = d; Prompts.render(); }).catch(function (e) {
      var p = clear(document.getElementById('panel-prompts')); p.appendChild(msgBox('error', 'Could not load prompts: ' + e.message));
    });
  },
  // Camera operator for long videos: a different model from N minutes up (a video can still pick its own on New video / Re-record)
  longCard: function () {
    var on = h('input', { type: 'checkbox' });
    var mdl = select(Prompts.models.map(function (m) { return { value: m.id, label: m.label + (m.note ? ' - ' + m.note : '') }; }), 'claude-sonnet-5-5');
    var mins = select([1, 2, 3, 4, 5].map(function (n) { return { value: n, label: n + (n === 1 ? ' minute' : ' minutes') + ' and longer' }; }), 3);
    var out = h('div', { 'aria-live': 'polite' });
    function sync() { mdl.disabled = mins.disabled = !on.checked; }
    on.addEventListener('change', sync);
    api('/camera-long').then(function (r) { var x = r.rule || {}; on.checked = !!x.enabled; if (x.model) mdl.value = x.model; if (x.minutes) mins.value = String(x.minutes); sync(); }).catch(function () {});
    var save = btn('Save', 'primary', function () {
      save.disabled = true;
      api('/camera-long', { method: 'PUT', body: { enabled: on.checked, model: mdl.value, minutes: +mins.value } })
        .then(function (r) { save.disabled = false; var x = r.rule; clear(out).appendChild(msgBox('ok', x.enabled ? 'Videos of ' + x.minutes + ' minutes and longer now use ' + x.model + ' to drive the app.' : 'Every video uses the model above.')); say('Saved'); })
        .catch(function (e) { save.disabled = false; clear(out).appendChild(msgBox('error', e.message)); });
    });
    sync();
    return h('div', { class: 'card form' }, h('h2', { text: 'Model for long videos' }),
      h('p', { class: 'muted small', text: 'The camera operator re-reads the app on every step, so on a long walkthrough it is most of the cost. Here a cheaper model can take over from a set length. Someone making a video can still choose a model for that one video.' }),
      h('div', { class: 'field' }, h('label', { class: 'inl' }, on, ' Use a different model for long videos')),
      h('div', { class: 'row2' }, field('Model', mdl), field('From', mins)), h('div', { class: 'row' }, save), out);
  },
  nice: function (id) { return { planner: 'Camera operator', writer: 'Script writer', deck: 'Presentation narrator', builder: 'Deck builder' }[id] || id; },
  render: function () {
    var p = clear(document.getElementById('panel-prompts'));
    var cur = Prompts.list.filter(function (x) { return x.id === Prompts.sel; })[0]; if (!cur) return;
    var d = Prompts.detail.prompt || cur;
    p.appendChild(h('div', { class: 'page-head' }, h('h1', { text: 'Prompts' })));
    p.appendChild(h('p', { class: 'muted', text: 'These instructions steer the two models. Every save creates a new version you can return to.' }));
    var sel = select(Prompts.list.map(function (x) { return { value: x.id, label: Prompts.nice(x.id) + (x.edited ? ' (edited)' : '') }; }), Prompts.sel);
    sel.addEventListener('change', function () { Prompts.sel = sel.value; Prompts.msg = null; Prompts.load(); });
    p.appendChild(h('div', { class: 'card' }, field('Prompt', sel), h('p', { class: 'small', text: (d.role || cur.role || '') + '  Version ' + d.version + (d.edited ? ' (edited)' : ' (as shipped)') + (d.updated_at ? ', saved ' + fmtDate(d.updated_at) : '') })));
    var model = select(Prompts.models.map(function (m) { return { value: m.id, label: m.label + (m.note ? ' - ' + m.note : '') }; }), d.model);
    var effort = select(Prompts.efforts.map(function (x) { return { value: x, label: x }; }), d.effort);
    var ta = h('textarea', { class: 'mono big-ta', rows: '22', spellcheck: 'false' }); ta.value = d.system_prompt || '';
    var cnt = h('div', { class: 'muted small', 'aria-live': 'off' }); function upc() { cnt.textContent = ta.value.length.toLocaleString() + ' characters'; } ta.addEventListener('input', upc); upc();
    var note = h('input', { type: 'text', maxlength: '200', placeholder: 'What did you change and why?' });
    var out = h('div', { 'aria-live': 'polite' }); if (Prompts.msg) out.appendChild(Prompts.msg);
    var save = btn('Save as new version', 'primary', function () {
      save.disabled = true;
      api('/prompts/' + Prompts.sel, { method: 'PUT', body: { system_prompt: ta.value, model: model.value, effort: effort.value, note: note.value.trim() } })
        .then(function () { Prompts.msg = msgBox('ok', 'Saved as a new version.'); say('Prompt saved'); return Prompts.load(); })
        .catch(function (e) { save.disabled = false; clear(out).appendChild(msgBox('error', e.message)); });
    });
    var rest = btn('Restore shipped prompt', '', function () {
      form._focusBack = rest;
      confirmBar(form, 'Replace the current text with the prompt that shipped with the studio? This makes a new version.', 'Restore shipped prompt', function () {
        api('/prompts/' + Prompts.sel + '/restore', { method: 'POST', body: { default: true } }).then(function () { Prompts.msg = msgBox('ok', 'Shipped prompt restored.'); say('Shipped prompt restored'); return Prompts.load(); })
          .catch(function (e) { clear(out).appendChild(msgBox('error', e.message)); });
      });
    });
    var form = h('div', { class: 'card form' }, h('div', { class: 'row2' }, field('Model', model), field('Effort', effort)),
      field('System prompt', ta), cnt, field('Version note (optional)', note), h('div', { class: 'row' }, save, rest), out);
    p.appendChild(form);
    if (Prompts.sel === 'planner') p.appendChild(Prompts.longCard());
    var vers =(Prompts.detail.versions || []).slice().sort(function (a, b) { return b.version - a.version; });
    var hist = h('div', { class: 'card' }, h('h2', { text: 'Version history' }));
    var ul = h('ul', { class: 'versions' });
    vers.forEach(function (v) {
      var li = h('li', null, h('div', null, h('strong', { text: 'Version ' + v.version }), v.version === d.version ? h('span', { class: 'badge st-done', text: 'Current' }) : null,
        h('div', { class: 'muted small', text: fmtDate(v.saved_at) + ' · ' + (v.model || '') + ' / ' + (v.effort || '') + ' · ' + (v.chars != null ? v.chars.toLocaleString() + ' chars' : '') }),
        v.note ? h('div', { class: 'small', text: v.note }) : null));
      if (v.version !== d.version) {
        var rb = btn('Restore this version', 'small', function () {
          li._focusBack = rb;
          confirmBar(li, 'Make version ' + v.version + ' the current prompt? This makes a new version.', 'Restore version ' + v.version, function () {
            api('/prompts/' + Prompts.sel + '/restore', { method: 'POST', body: { version: v.version } }).then(function () { Prompts.msg = msgBox('ok', 'Version ' + v.version + ' restored.'); say('Version restored'); return Prompts.load(); })
              .catch(function (e) { li.appendChild(msgBox('error', e.message)); });
          });
        }, { 'aria-label': 'Restore version ' + v.version });
        li.appendChild(rb);
      }
      ul.appendChild(li);
    });
    hist.appendChild(ul); p.appendChild(hist);
  }
};

var Settings = {
  render: function () {
    var p = clear(document.getElementById('panel-settings')), s = S.status;
    p.appendChild(h('div', { class: 'page-head' }, h('h1', { text: 'Settings' })));
    if (!s) { p.appendChild(msgBox('error', 'Could not read the studio status.')); return; }
    var pKeys = h('div'), pModels = h('div'), pCosts = h('div'), pData = h('div');
    Extras.securityNotice(pKeys);
    var g = h('div', { class: 'cards3' });
    g.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Model key' }),
      s.model_key ? h('p', null, h('span', { class: 'badge st-done', text: 'Configured' }), ' The studio can call Claude for planning and writing.') : h('p', null, h('span', { class: 'badge st-failed', text: 'Missing' }), (S.me && S.me.role === 'admin' ? ' Paste it under Admin > AI keys. Recording will not work until then.' : ' Ask an admin to add it under Admin > AI keys. Recording will not work until then.')),
      h('p', { class: 'muted small', text: 'The key itself is never shown here.' })));
    var vl = h('ul', { class: 'plain' });
    (s.voices || []).forEach(function (v) { vl.appendChild(h('li', null, h('span', { class: 'badge ' + (v.ready ? 'st-done' : 'st-failed'), text: v.ready ? 'Ready' : 'Not ready' }), ' ' + v.label)); });
    g.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Voices' }), vl));
    var dv = s.voice_default || { engine: 'piper' }, dvEng = select((s.voices || []).map(function (v) { return { value: v.id, label: v.label + (v.ready ? '' : ' (not ready)'), disabled: !v.ready }; }), dv.engine);
    var dvPick = voiceNamePicker(dv.openai, dv.elevenlabs), dvMsg = h('div', { role: 'status' });
    function dvSync() { dvPick.sync(dvEng.value); } dvEng.addEventListener('change', dvSync); dvSync();
    var dvSave = btn('Save default voice', 'primary', function () {
      dvSave.disabled = true; clear(dvMsg);
      var body = Object.assign({ engine: dvEng.value, openai: dvPick.get() }, dvEng.value === 'elevenlabs' ? { elevenlabs: (dvPick.body('elevenlabs') || {}).voice_id } : {});
      api('/voice/default', { method: 'PUT', body: body }).then(function (x) { S.status.voice_default = x.voice_default; dvSave.disabled = false; dvMsg.appendChild(msgBox('ok', 'Saved. New videos will start with this voice.')); say('Default voice saved'); })
        .catch(function (er) { dvSave.disabled = false; dvMsg.appendChild(msgBox('error', er.message)); });
    });
    g.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Default voice' }), h('p', { class: 'muted', text: 'New videos start with this voice. You can still change it for any single video. Videos that never had a voice chosen use it too.' }), field('Voice', dvEng), dvPick.el, dvMsg, h('div', { class: 'row' }, dvSave)));
    var wantNow = defaultParts(), wantBox = h('fieldset', { class: 'parts' }, h('legend', { class: 'sr-only', text: 'Videos to make' })), wantMsg = h('p', { class: 'muted small', role: 'status' });
    [['both', 'Both (long video and Short)'], ['long', 'Long video only'], ['short', 'Short only']].forEach(function (o) {
      var r = h('input', { type: 'radio', name: 'defparts', value: o[0], checked: wantNow === o[0] });
      r.addEventListener('change', function () {
        api('/render/default', { method: 'PUT', body: { parts: o[0] } }).then(function (x) { S.status.render_parts = x.render_parts; wantMsg.textContent = 'Saved for you. Each video\'s Render tab now starts on "' + o[1] + '".'; say('Saved'); })
          .catch(function (er) { wantMsg.textContent = 'Not saved: ' + er.message; });
      });
      wantBox.appendChild(h('label', { class: 'inl' }, r, ' ' + o[1]));
    });
    g.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Videos to make' }), h('p', { class: 'muted', text: 'What the Render tab picks to begin with. It is saved on your account, so it follows you to any browser, and each person sets their own. You can still change it on any single video. Videos made from a presentation are always the long video.' }), wantBox, wantMsg));
    var rend = h('div', { class: 'card' }, h('h2', { text: 'Render status' }));
    if (s.rendering) rend.appendChild(h('p', null, 'Rendering now: ', h('a', { href: '#video/' + encodeURIComponent(s.rendering), text: s.rendering })));
    else rend.appendChild(h('p', { text: 'Idle. No render is running.' }));
    if ((s.queued || []).length) rend.appendChild(h('p', { class: 'small', text: 'Waiting in line: ' + s.queued.length }));
    g.appendChild(rend); pKeys.appendChild(g);
    var mods = h('ul', { class: 'plain' }); (s.models || []).forEach(function (m) { mods.appendChild(h('li', { text: m.label + ': ' + (m.note || '') })); });
    pModels.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Models available' }), mods));
    Extras.balance(pCosts); Rates.mount(pCosts); Extras.spend(pCosts); Extras.pron(pData); Extras.history(pData); Extras.backup(pData);
    pModels.appendChild(h('div', { class: 'card' }, h('h2', { text: 'How it works' }),
      h('p', { text: 'The camera operator and the script writer are both Claude models, steered by the two prompts on the Prompts tab. The live walkthrough runs a headless browser inside the studio\'s container, so the app you film only needs to be reachable from it. Narration is made by Piper (free, runs in the container) or ElevenLabs (better sound, charged per character). Only one render runs at a time. All captures, scripts and finished videos are stored in the studio\'s data volume.' })));
    Extras.tabs(p, [{ id: 'keys', label: 'Keys and voices', el: pKeys }, { id: 'models', label: 'Models', el: pModels }, { id: 'costs', label: 'Costs and rates', el: pCosts }, { id: 'data', label: 'Pronunciation and backup', el: pData }]);
    var b = btn('Refresh status', '', function () { api('/status').then(function (x) { S.status = x; renderPill(); Settings.render(); say('Status refreshed'); }); });
    p.appendChild(b);
  }
};
