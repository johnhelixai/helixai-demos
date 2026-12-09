'use strict';
/* Videos list and New video form */
var Videos = {
  list: [],
  load: function () {
    var p = document.getElementById('panel-videos');
    if (!p._built) { p._built = true; clear(p); p.appendChild(h('div', { class: 'loading', text: 'Loading videos...' })); }
    return Promise.all([api('/videos'), api('/apps').catch(function () { return { apps: S.apps }; })]).then(function (r) {
      Videos.list = r[0].videos || []; S.apps = r[1].apps || [];
      if (S.route.tab === 'videos' && !S.route.video) Videos.render();
      var running = Videos.list.some(function (v) { return isWorking(v.status); });
      if (running && S.route.tab === 'videos' && !S.route.video) setTimer('list', Videos.load, 5000);
    }).catch(function (e) { var p = document.getElementById('panel-videos'); clear(p); p.appendChild(msgBox('error', 'Could not load videos: ' + e.message)); });
  },
  view: function () { try { return localStorage.getItem('videosView') === 'list' ? 'list' : 'cards'; } catch (e) { return 'cards'; } },
  table: function (rows) {
    var tb = h('tbody');
    rows.forEach(function (v) {
      var tr = h('tr'), thumb = (v.result && v.result.ok !== false && v.result.long) ? h('img', { src: fileUrl(v.id, 'cover'), alt: '', loading: 'lazy', class: 'vthumb' }) : (v.first_capture ? h('img', { src: capUrl(v.id, v.first_capture), alt: '', loading: 'lazy', class: 'vthumb' }) : h('div', { class: 'vthumb ph', 'aria-hidden': 'true' }, h('span', { text: isWorking(v.status) ? '...' : '▶' })));
      var del = btn('Delete', 'small danger-o', function () {
        tr._focusBack = del;
        var cell = tr.lastChild; confirmBar(cell, 'Delete "' + (v.title || v.id) + '" and its files?', 'Delete', function () {
          api('/videos/' + encodeURIComponent(v.id), { method: 'DELETE' }).then(function () { say('Video deleted'); Videos.load(); }).catch(function (e) { cell.appendChild(msgBox('error', e.message)); });
        });
      }, { 'aria-label': 'Delete ' + (v.title || v.id) });
      tr.appendChild(h('td', { class: 'vt-thumb' }, h('a', { href: '#video/' + encodeURIComponent(v.id), tabindex: '-1', 'aria-hidden': 'true' }, thumb)));
      tr.appendChild(h('th', { scope: 'row' }, h('a', { href: '#video/' + encodeURIComponent(v.id), text: v.title || '(untitled)' })));
      tr.appendChild(h('td', null, badge(v.status)));
      tr.appendChild(h('td', { text: videoTarget(v) }));
      tr.appendChild(h('td', { text: Math.round(v.length_s / 60) + ' min' }));
      tr.appendChild(h('td', { text: v.voice || '' }));
      tr.appendChild(h('td', { text: fmtDate(v.created_at) }));
      tr.appendChild(h('td', { class: 'vt-act' }, h('a', { class: 'btn small', href: '#video/' + encodeURIComponent(v.id), text: 'Open' }), del));
      tb.appendChild(tr);
    });
    return h('div', { class: 'tablewrap' }, h('table', { class: 'vtable' }, h('thead', null, h('tr', null,
      h('th', { scope: 'col', 'aria-label': 'Preview' }), h('th', { scope: 'col', text: 'Title' }), h('th', { scope: 'col', text: 'Status' }), h('th', { scope: 'col', text: 'App or site' }),
      h('th', { scope: 'col', text: 'Target' }), h('th', { scope: 'col', text: 'Voice' }), h('th', { scope: 'col', text: 'Created' }), h('th', { scope: 'col', text: 'Actions' }))), tb));
  },
  render: function () {
    var p = document.getElementById('panel-videos'); clear(p);
    var view = Videos.view(), toggle = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'View' });
    [['cards', 'Cards'], ['list', 'List']].forEach(function (t) {
      var on = view === t[0], b = h('button', { type: 'button', class: on ? 'on' : '', role: 'radio', 'aria-checked': on ? 'true' : 'false', text: t[1] });
      b.addEventListener('click', function () { try { localStorage.setItem('videosView', t[0]); } catch (e) {} Videos.render(); }); toggle.appendChild(b);
    });
    p.appendChild(h('div', { class: 'page-head' }, h('h1', { text: 'Videos' }), h('div', { class: 'row' }, toggle, h('a', { class: 'btn primary', href: '#new', text: 'New video' }))));
    Guide.checklist(p, Videos.list);
    if (!Videos.list.length) {
      p.appendChild(h('div', { class: 'empty' }, h('h2', { text: 'No videos yet' }),
        h('p', { text: 'Describe the video you want and the studio will record the app and write the script.' }),
        h('a', { class: 'btn primary', href: '#new', text: 'Make your first video' })));
      return;
    }
    p.appendChild(Extras.libBar(Videos.render));
    var sorted = Extras.libFilter(Videos.list);
    if (!sorted.length) { p.appendChild(h('div', { class: 'empty small' }, 'No videos match. Clear the search or choose All.')); return; }
    if (view === 'list') { p.appendChild(Videos.table(sorted)); return; }
    var grid = h('ul', { class: 'grid', 'aria-label': 'Videos' });
    sorted.forEach(function (v) {
      var cover = (v.result && v.result.ok !== false && v.result.long)
        ? h('img', { src: fileUrl(v.id, 'cover'), alt: '', loading: 'lazy' })
        : (v.first_capture ? h('img', { src: capUrl(v.id, v.first_capture), alt: '', loading: 'lazy' }) : h('div', { class: 'ph', 'aria-hidden': 'true' }, h('span', { text: isWorking(v.status) ? '...' : '▶' })));
      var del = btn('Delete', 'small danger-o', function () {
        li._focusBack = del;
        confirmBar(li, 'Delete "' + (v.title || v.id) + '" and its files?', 'Delete', function () {
          api('/videos/' + encodeURIComponent(v.id), { method: 'DELETE' }).then(function () { say('Video deleted'); Videos.load(); })
            .catch(function (e) { li.appendChild(msgBox('error', e.message)); });
        });
      }, { 'aria-label': 'Delete ' + (v.title || v.id) });
      var li = h('li', { class: 'vcard' },
        h('a', { class: 'vlink', href: '#video/' + encodeURIComponent(v.id) },
          h('div', { class: 'cover' }, cover),
          h('div', { class: 'vbody' },
            h('h2', { text: v.title || '(untitled)' }),
            h('div', { class: 'meta' }, badge(v.status), h('span', { text: videoTarget(v) })),
            h('div', { class: 'meta muted' }, h('span', { text: 'Target ' + Math.round(v.length_s / 60) + ' min' }), h('span', { text: fmtDate(v.created_at) })))),
        h('div', { class: 'vfoot' }, Extras.nextAction(v), del));
      grid.appendChild(li);
    });
    p.appendChild(grid);
  }
};

var NewVideo = {
  examples: [
    'Show how a new support ticket is created, assigned to an agent, and resolved, from the customer\'s point of view. Audience: new support staff. Calm, plain English.',
    'Walk through the dashboard, then the reports page, and explain what each number means for a busy manager. Keep it practical and short on jargon.',
    'Give a first-time tour: sign in, find the main list, open one item, and show where settings live. Audience: people who have never used the app.'
  ],
  render: function () {
    var p = document.getElementById('panel-new'); clear(p);
    p.appendChild(h('div', { class: 'page-head' }, h('h1', { text: 'New video' })));
    if (S.status && !S.status.model_key) p.appendChild(msgBox('error', 'No Claude key is set yet, so planning and recording will fail. ' + (S.me && S.me.role === 'admin' ? 'Paste it under Admin > AI keys.' : 'Ask an admin to add it under Admin > AI keys.')));
    var nvTabs = h('div', { class: 'vtabs', role: 'tablist', 'aria-label': 'What to make' }), deckWrap = h('div', { role: 'tabpanel' }), docWrap = h('div', { role: 'tabpanel' }), appWrap = h('div', { role: 'tabpanel' });
    var nvKinds = [['app', 'Film an app', appWrap], ['deck', 'Narrate a presentation', deckWrap], ['doc', 'Explain a document', docWrap]], nvBtns = {};
    function nvShow(k) { try { sessionStorage.setItem('newKind', k); } catch (e) {} nvKinds.forEach(function (t) { var on = t[0] === k; nvBtns[t[0]].setAttribute('aria-selected', on ? 'true' : 'false'); nvBtns[t[0]].tabIndex = on ? 0 : -1; nvBtns[t[0]].className = on ? 'on' : ''; t[2].hidden = !on; }); }
    nvKinds.forEach(function (t) { var b = h('button', { type: 'button', role: 'tab', text: t[1] }); b.addEventListener('click', function () { nvShow(t[0]); }); nvBtns[t[0]] = b; nvTabs.appendChild(b); });
    p.appendChild(nvTabs); p.appendChild(appWrap); p.appendChild(deckWrap); p.appendChild(docWrap); Deck.card(deckWrap); Doc.card(docWrap);
    var form = h('form', { class: 'card form wizard appcard', novalidate: 'novalidate' });
    var errBox = h('div', { class: 'errslot' });

    var WEB = '__web';
    var methodName = uid('method');
    var rAi = h('input', { type: 'radio', name: methodName, value: 'ai', checked: true });
    var rMan = h('input', { type: 'radio', name: methodName, value: 'manual' });
    var method = h('fieldset', { class: 'method' }, h('legend', { text: 'Capture method' }),
      h('label', { class: 'radio' }, rAi, h('span', null, h('strong', { text: 'Let the AI walk through it' }), h('span', { class: 'hint', text: 'A camera operator model drives the app on its own from your description.' }))),
      h('label', { class: 'radio' }, rMan, h('span', null, h('strong', { text: 'I\'ll walk through it myself' }), h('span', { class: 'hint', text: 'You drive a live browser in the studio. Every click is captured for the script.' }))));

    var appSel = h('select', { required: 'required' });
    var appField = field('App or website', appSel);
    S.apps.forEach(function (a) { appSel.appendChild(h('option', { value: a.id, text: a.name })); });
    appSel.appendChild(h('option', { value: WEB, text: 'Another website\u2026' }));
    if (!S.apps.length) appSel.value = WEB;
    var site = h('input', { type: 'text', placeholder: 'example.com or https://example.com/page', autocomplete: 'off', spellcheck: 'false' });
    var siteField = field('Website address', site, 'Any public website or app address. Without http:// it is assumed to be https://.');
    var start = h('input', { type: 'text', placeholder: 'Leave blank to start at the address above', autocomplete: 'off', spellcheck: 'false' });
    var startField = field('Start page (optional)', start, 'The page the live browser opens first. Defaults to the app\'s or website\'s address.');
    if (!S.apps.length) appField.appendChild(h('div', { class: 'hint', text: 'No apps registered yet. You can type any website, or add an app on the Apps tab.' }));

    // Before starting: does this app send a signed-out visitor to a login page? The AI walkthrough cannot sign in.
    var signWarn = h('div', { class: 'signwarn', hidden: true }), signSeq = 0;
    function checkSignin() {
      var id = appSel.value, seq = ++signSeq; clear(signWarn); signWarn.hidden = true;
      if (id === WEB || rMan.checked || !id) return;
      signWarn.hidden = false; signWarn.appendChild(h('div', { class: 'muted', text: 'Checking whether this app asks for a sign-in…' }));
      api('/apps/' + encodeURIComponent(id) + '/signin-check').then(function (r) {
        if (seq !== signSeq) return; clear(signWarn);
        if (!r.needs_signin) { signWarn.hidden = true; return; }
        if (r.auto_login) { signWarn.appendChild(h('div', { class: 'msg ok', role: 'status', text: 'This app asks for a sign-in. The studio will sign in with the login saved for it, then start the AI walkthrough.' })); return; }
        signWarn.appendChild(msgBox('error', r.expired
          ? 'This app has asked for a sign-in again, so the saved sign-in has probably expired. The AI walkthrough will stop at the login page. Choose "I’ll walk through it myself", sign in, and press Save sign-in.'
          : 'This app asks for a sign-in, and the AI walkthrough cannot sign in. It would stop at the login page. Choose "I’ll walk through it myself", sign in once, and press Save sign-in. After that the AI walkthrough works for this app.'));
        signWarn.appendChild(btn('Switch to "I’ll walk through it myself"', 'small', function () { rMan.checked = true; rMan.dispatchEvent(new Event('change')); }));
      }).catch(function () { if (seq === signSeq) { clear(signWarn); signWarn.hidden = true; } });
    }

    var prompt = h('textarea', { rows: '6', required: 'required', minlength: '20', placeholder: 'Describe the video: which screens to show, in what order, who it is for, and the tone. For example: "Show how a faxed update arrives, is matched, and then reviewed. Audience: network team. Calm, plain English."' });
    var pf = field('What should the video show?', prompt, 'At least 20 characters. The more specific the screens and audience, the better the result.');
    var pfLabel = pf.querySelector('label');
    // A demo script (PDF or .txt): its text is put into the brief box itself, so the person sees and can edit exactly what the
    // camera operator and the script writer will follow
    var script = null, scriptBlock = '', scriptIn = h('input', { type: 'file', accept: '.pdf,application/pdf,.txt,.md,text/plain', 'aria-label': 'Demo script file' }), scriptOut = h('div', { 'aria-live': 'polite' });
    var scriptField = field('Demo script (optional)', scriptIn, 'A PDF (or .txt) of the demo script: the screens, the order and what to say. Its text goes into the brief above, where you can edit it. Reading it is free.');
    function fullBrief() { return prompt.value.trim(); }
    function paintScript() {
      clear(scriptOut); scriptField.hidden = !!script; if (!script) return;
      var rm = btn('Remove', 'small', function () {
        // take the script back out of the brief, if it is still there as it was put in
        var t = prompt.value; if (scriptBlock && t.indexOf(scriptBlock) >= 0) prompt.value = t.replace(scriptBlock, '').trim();
        script = null; scriptBlock = ''; scriptIn.value = ''; fitKey = ''; prompt.dispatchEvent(new Event('input', { bubbles: true })); paintScript(); say('Demo script removed from the brief');
      });
      scriptOut.appendChild(h('div', { class: 'card sec scriptcard' },
        h('div', { class: 'row' }, h('strong', { text: 'Demo script: ' + script.filename }), h('span', { class: 'muted small', text: (script.pages ? script.pages + ' page' + (script.pages === 1 ? '' : 's') + ', ' : '') + script.words.toLocaleString() + ' words' + (script.truncated ? ' (long: only the first part was added)' : '') + '. Added to the brief above: edit it there.' }), rm)));
    }
    function readScript(f) {
      clear(scriptOut); if (!f) return;
      if (f.size > 20 * 1024 * 1024) { scriptOut.appendChild(msgBox('error', 'That file is larger than 20 MB.')); return; }
      scriptOut.appendChild(h('p', { class: 'muted small', text: 'Reading ' + f.name + '…' }));
      Doc.readFile(f).then(function (b64) { return api('/brief/script', { method: 'POST', body: { file_base64: b64, filename: f.name } }); })
        .then(function (r) {
          var t = prompt.value.trim();
          if (scriptBlock && t.indexOf(scriptBlock) >= 0) t = t.replace(scriptBlock, '').trim();   // a second script replaces the first
          script = r; scriptBlock = 'Follow this demo script (' + r.filename + '), screen by screen and in order. Use its wording for the narration where it gives one.\n\n' + r.text;
          prompt.value = (t ? t + '\n\n' : '') + scriptBlock;
          fitKey = ''; prompt.dispatchEvent(new Event('input', { bubbles: true })); paintScript();
          prompt.rows = 14; prompt.scrollTop = 0; say('Demo script added to the brief');
        })
        .catch(function (er) { scriptIn.value = ''; clear(scriptOut).appendChild(msgBox('error', er.message)); });
    }
    scriptIn.addEventListener('change', function () { readScript(scriptIn.files && scriptIn.files[0]); });
    var ex = h('div', { class: 'examples' }, h('span', { class: 'muted', text: 'Try an example:' }));
    NewVideo.examples.forEach(function (t, i) { ex.appendChild(btn('Example ' + (i + 1), 'small', function () { prompt.value = t; prompt.focus(); }, { title: t })); });

    // Earlier briefs, to pick again
    var histSel = select([{ value: '', label: 'Pick from your earlier prompts' }], ''), histWrap = field('Your earlier prompts', histSel); histWrap.hidden = true; var histList = [];
    api('/prompt-history').then(function (r) {
      histList = r.list || []; if (!histList.length) return; histWrap.hidden = false;
      histList.forEach(function (x, i) { histSel.appendChild(h('option', { value: String(i), text: (x.text.length > 90 ? x.text.slice(0, 90) + '\u2026' : x.text) + (x.app ? '  \u2014 ' + x.app : '') })); });
    }).catch(function () { /* no history is fine */ });
    histSel.addEventListener('change', function () { var x = histList[+histSel.value]; if (!x) return; prompt.value = x.text; prompt.dispatchEvent(new Event('input', { bubbles: true })); prompt.focus(); histSel.value = ''; });
    var len = select([60, 120, 180, 240, 300].map(function (n) { return { value: n, label: (n / 60) + (n === 60 ? ' minute' : ' minutes') }; }), 120);
    var voices = (S.status && S.status.voices) || [];
    var vdef = (S.status && S.status.voice_default) || {}, vdefOk = voices.some(function (v) { return v.id === vdef.engine && v.ready; });
    var voice = select(voices.map(function (v) { return { value: v.id, label: v.label + (v.ready ? '' : ' (not ready)'), disabled: !v.ready }; }), vdefOk ? vdef.engine : 'piper');
    if (!vdefOk && voices.length && !voices.some(function (v) { return v.id === 'piper' && v.ready; })) { var f = voices.filter(function (v) { return v.ready; })[0]; if (f) voice.value = f.id; }

    var vname = voiceNamePicker(vdef.openai, vdef.elevenlabs); function syncVN() { vname.sync(voice.value); } voice.addEventListener('change', syncVN); syncVN();
    var ca = h('input', { type: 'color', value: '#0090d0', 'aria-label': 'Accent colour' });
    var cb = h('input', { type: 'color', value: '#002264', 'aria-label': 'Deep colour' });
    var useDef = h('input', { type: 'checkbox', checked: true, id: uid('cb') });
    function sync() { ca.disabled = cb.disabled = useDef.checked; }
    useDef.addEventListener('change', sync); sync();
    var kitPick = kitPicker();
    var brand = h('fieldset', { class: 'brand' }, h('legend', { text: 'Brand colours (optional)' }),
      h('label', { class: 'inl' }, h('input', { type: 'checkbox', checked: true, id: useDef.id, onchange: function () { useDef.checked = this.checked; sync(); } }), ' Use the brand kit (logo, colours and slide look from Brand & slides)'),
      h('div', { class: 'row' }, h('label', { class: 'inl' }, 'Accent ', ca), h('label', { class: 'inl' }, 'Deep ', cb)));
    useDef = brand.querySelector('input[type=checkbox]'); sync();

    var title = h('input', { type: 'text', maxlength: '120', placeholder: 'Leave blank and the studio will suggest one' });
    var go = h('button', { type: 'submit', class: 'btn primary big', text: 'Plan and record' });
    function goText() { return rMan.checked ? 'Open the live browser' : 'Plan and record'; }
    var costSlot = h('div', { class: 'costslot', 'aria-live': 'polite' });
    function refreshCost() {
      api('/estimate', { method: 'POST', body: { mode: rMan.checked ? 'manual' : 'ai', length_s: +len.value, voice: voice.value, camera_model: camSel.value || null } }).then(function (r) {
        NewVideo.est = r.estimate; clear(costSlot).appendChild(costPanel(r.estimate, rMan.checked ? 'Estimated cost (Claude writes the script when you press Finish)' : 'Estimated cost to plan and record'));
      }).catch(function () {});
    }
    len.addEventListener('change', refreshCost); voice.addEventListener('change', refreshCost);
    // Which model drives the app (AI walkthroughs only). Automatic follows the Prompts tab, including its rule for long videos.
    var camSel = select([{ value: '', label: 'Automatic (the Prompts tab setting)' }], '');
    var camField = field('AI model that drives the app', camSel);
    camField.appendChild(h('p', { class: 'muted small', text: 'The camera operator re-reads the app on every step, so it is most of the cost of a long video. Sonnet costs about half of Opus.' }));
    api('/camera-long').then(function (r) {
      (r.models || []).forEach(function (m) { camSel.appendChild(h('option', { value: m.id, text: m.label + (m.note ? ' - ' + m.note : '') })); });
      var rule = r.rule || {};
      if (rule.enabled) camSel.options[0].textContent = 'Automatic (' + rule.model.replace('claude-', '').replace(/-/g, ' ') + ' from ' + rule.minutes + ' minutes, as set on the Prompts tab)';
    }).catch(function () {});
    camSel.addEventListener('change', refreshCost);

    // The form is shown one short step at a time (with a link to see it all at once). Every field and the submit handler below are the same as before.
    var sumBox = h('dl', { class: 'nstep-sum', 'aria-live': 'polite' });
    function summary() {
      clear(sumBox);
      function row(k, v) { sumBox.appendChild(h('dt', { text: k })); sumBox.appendChild(h('dd', { text: v })); }
      row('What to film', appSel.value === WEB ? (site.value.trim() || '(type the address)') : appSel.options[appSel.selectedIndex].text);
      row('How it is captured', rMan.checked ? 'You walk through it yourself in a live browser' : 'The AI walks through it');
      row('What the video shows', prompt.value.trim().length > 180 ? prompt.value.trim().slice(0, 180) + '\u2026' : (prompt.value.trim() || '(not written yet)'));
      if (script) row('Demo script', script.filename + ' (' + script.words.toLocaleString() + ' words)');
      row('Length and voice', len.options[len.selectedIndex].text + ', ' + voice.options[voice.selectedIndex].text);
      if (!rMan.checked && camSel.value) row('AI model', camSel.options[camSel.selectedIndex].text.split(' - ')[0]);
      if (title.value.trim()) row('Title', title.value.trim());
    }
    // Ask the AI whether this brief fits the chosen app, before anything is recorded
    var fitOut = h('div', { 'aria-live': 'polite' }), fitOk = false, fitBusy = false, fitKey = '';
    var fitKeyNow = function () { return (appSel.value === WEB ? 'web:' + site.value.trim() : 'app:' + appSel.value) + '|' + fullBrief(); };
    // Asks the AI whether the brief is usable and fits the app. Resolves with the verdict, or null if cancelled or it failed (the message is shown).
    function fitRun() {
      var text = fullBrief(), id = appSel.value; clear(fitOut);
      if (text.length < 20) { fitOut.appendChild(msgBox('error', 'Write the brief first (at least 20 characters), then check it.')); return Promise.resolve(null); }
      if (id !== WEB && !id) { fitOut.appendChild(msgBox('error', 'Choose the app first (step 1).')); return Promise.resolve(null); }
      var body = id === WEB ? { prompt: text, site: site.value.trim() } : { prompt: text, app_id: id };
      fitBusy = true; fitBtn.disabled = true; nNext.disabled = true; fitBtn.textContent = 'Checking\u2026'; nNext.textContent = 'Checking\u2026';
      var send = function () { return api('/brief/check', { method: 'POST', body: Object.assign({ confirm_cost: true }, body) }); };
      var run = fitOk ? send() : api('/brief/estimate').then(function (e) { return withCost(e.estimate, { title: 'Check the brief with the AI?', yes: 'Check it' }, send); });
      var done = function () { fitBusy = false; fitBtn.disabled = false; nNext.disabled = false; fitBtn.textContent = 'Check this fits the app'; nNext.textContent = nNextText(); };
      return run.then(function (r) { done(); if (!r || r.cancelled) return null; fitOk = true; return r; })
        .catch(function (er) { done(); fitOut.appendChild(msgBox('error', 'The brief could not be checked: ' + er.message + ' You can still continue.')); fitOut.appendChild(h('div', { class: 'row' }, btn('Continue without checking', 'small', function () { fitKey = fitKeyNow(); clear(fitOut); fitGo(); }))); return null; });
    }
    // Move on after a check: next step, or (one page / last step) send the form
    function fitGo() { if (nAll || nCur === NSTEPS.length - 1) { if (form.requestSubmit) form.requestSubmit(); else go.click(); } else nShow(nCur + 1); }
    function fitShow(r, blocking) {
      clear(fitOut);
      var kind = r.fits === 'yes' ? 'ok' : (r.fits === 'partly' ? 'warn' : 'error');
      fitOut.appendChild(msgBox(kind, (r.fits === 'yes' ? 'Looks good. ' : r.fits === 'partly' ? 'Not ready yet. ' : 'This brief will not work here. ') + r.summary));
      if (r.problems && r.problems.length) { var ul = h('ul', { class: 'small' }); r.problems.forEach(function (p) { ul.appendChild(h('li', { text: p })); }); fitOut.appendChild(ul); }
      var keep = function () { fitKey = fitKeyNow(); };
      if (r.better_brief) {
        fitOut.appendChild(h('div', { class: 'card' }, h('strong', { text: 'A brief that would work' }), h('p', { text: r.better_brief }),
          h('div', { class: 'row' }, btn('Use this wording', 'primary small', function () { prompt.value = r.better_brief; keep(); clear(fitOut); fitOut.appendChild(msgBox('ok', 'Your brief was replaced. You can still edit it. Press Next to continue.')); }))));
      }
      if (blocking) {
        fitOut.appendChild(h('div', { class: 'row' },
          btn('Go back and edit the brief', 'small', function () { prompt.focus(); }),
          btn('Go back and choose a different app', 'small', function () { if (!nAll) nShow(0); appSel.scrollIntoView({ block: 'center' }); appSel.focus(); }),
          btn('Continue anyway', 'small danger-o', function () { keep(); clear(fitOut); fitGo(); })));
      } else if (r.fits === 'yes') keep();
      if (!r.earlier_screens && appSel.value !== WEB) fitOut.appendChild(h('p', { class: 'small muted', text: 'No earlier video has filmed this app, so the check went on its name, address and notes only.' }));
    }
    var fitBtn = btn('Check this fits the app', 'small', function () { fitRun().then(function (r) { if (r) fitShow(r, r.fits !== 'yes'); }); });
    prompt.addEventListener('input', function () { fitKey = ''; });
    var next = h('div', { class: 'wiznext' });
    // Let the AI suggest a brief from what the studio knows about the app (and its public page). Priced; ticked on step 1 = agreed.
    var sugOn = h('input', { type: 'checkbox', checked: 'checked' }), sugCost = h('span', { class: 'muted' }), sugMax = 0, sugSeq = 0, lastSug = '';
    var sugOpt = h('label', { class: 'inl sugopt' }, sugOn, ' Then let the AI suggest a brief from what it knows about this app', sugCost);
    api('/brief/suggest-estimate').then(function (r) { sugMax = r.estimate.total_high; sugCost.textContent = ' (about ' + moneyRange(r.estimate.total_low, r.estimate.total_high) + ')'; }).catch(function () {});
    var sugMsg = h('div', { class: 'sugmsg', 'aria-live': 'polite' });
    function sugAllowed() { var t = prompt.value.trim(); return !t || t === lastSug; }
    function suggestRun(confirm) {
      var id = appSel.value, seq = ++sugSeq, body = id === WEB ? { site: site.value.trim() } : { app_id: id };
      body.confirm_cost = confirm || true; sugBtn.disabled = true;
      clear(sugMsg).appendChild(h('p', { class: 'muted small', text: 'The AI is reading what the studio knows about ' + (id === WEB ? (site.value.trim() || 'the website') : appSel.options[appSel.selectedIndex].text) + ' to suggest a brief… You can start typing instead.' }));
      return api('/brief/suggest', { method: 'POST', body: body }).then(function (r) {
        sugBtn.disabled = false; if (seq !== sugSeq) return;
        if (!sugAllowed()) { clear(sugMsg).appendChild(msgBox('ok', 'A suggested brief is ready, but you have started your own. ')); sugMsg.firstChild.appendChild(btn('Use the suggestion instead', 'small', function () { useIt(r); })); return; }
        useIt(r);
      }).catch(function (er) { sugBtn.disabled = false; if (seq === sugSeq) clear(sugMsg).appendChild(msgBox('warn', 'No suggestion this time (' + er.message + '). Write the brief yourself; the examples below can help.')); });
    }
    function useIt(r) {
      prompt.value = r.brief; lastSug = r.brief; prompt.dispatchEvent(new Event('input', { bubbles: true }));
      if (r.title && !title.value.trim()) title.value = r.title;
      fitKey = fitKeyNow();   // written from the same facts the check uses, so Next does not pay to check it again; any edit clears this
      clear(sugMsg).appendChild(msgBox('ok', 'Suggested from ' + (r.read_page ? 'its web page' + (r.earlier_screens ? ' and earlier videos' : '') : r.earlier_screens ? 'the screens earlier videos captured' : 'its name and notes only, so check it') + (r.why ? ': ' + r.why : '.') + ' Edit anything.'));
    }
    var sugBtn = btn('Suggest a brief', 'small', function () {
      api('/brief/suggest-estimate').then(function (r) { return withCost(r.estimate, { title: 'Suggest a brief with the AI?', yes: 'Suggest' }, function (c) { return suggestRun(c ? r.estimate.total_high : 0); }); })
        .catch(function (er) { clear(sugMsg).appendChild(msgBox('error', er.message)); });
    });
    var NSTEPS = [
      { t: 'App', h: 'Which app or website?', p: 'The studio opens it in a browser and records the screens. The AI can walk through it, or you can.', els: [method, appField, signWarn, siteField, startField, sugOpt] },
      { t: 'Brief', h: 'What goes in the video?', p: 'Name the screens, the order, the audience and the tone. The AI checks the brief fits the app before anything is recorded.', els: [sugMsg, pf, scriptField, scriptOut, histWrap, ex, h('div', { class: 'row' }, fitBtn, sugBtn), fitOut] },
      { t: 'Voice and look', h: 'Who speaks, and in which brand?', p: null, els: [h('div', { class: 'row2' }, field('Target length', len), field('Voice', voice)), camField, vname.el, kitPick.el, brand, field('Title (optional)', title)] },
      { t: 'Start', h: 'Review and start', p: 'Nothing is spent until you confirm the price.', els: [h('div', { class: 'card sec docsumcard' }, h('strong', { text: 'What will be made' }), sumBox), next, costSlot, errBox, h('div', { class: 'row wiznav' }, go)] }
    ];
    var nCur = 0, nMax = 0, nAll = false, nBar = h('ol', { class: 'wizsteps', 'aria-label': 'Steps' }), nBack = btn('Back', '', function () { nShow(nCur - 1); }), nNext = btn('Next', 'primary', function () { nTry(); });
    var nBoxes = NSTEPS.map(function (x) { return h('section', { class: 'nstep wizpanel', 'aria-label': x.h }, h('h3', { text: x.h }), x.p ? h('p', { class: 'muted small', text: x.p }) : null, x.els); });
    function nNextText() { return nCur < NSTEPS.length - 1 ? 'Next: ' + NSTEPS[nCur + 1].t.toLowerCase() : 'Next'; }
    var nMsg = h('div', { role: 'alert' });
    var nAllLink = btn('Show everything on one page', 'small', function () { nAll = !nAll; nAllLink.textContent = nAll ? 'Show one step at a time' : 'Show everything on one page'; nShow(nCur); });
    function nShow(i) {
      nCur = Math.max(0, Math.min(NSTEPS.length - 1, i)); nMax = Math.max(nMax, nCur); clear(nMsg);
      nBoxes.forEach(function (b, k) { b.hidden = !nAll && k !== nCur; });
      clear(nBar); NSTEPS.forEach(function (x, k) {
        var b = h('button', { type: 'button', class: 'wizstep ' + (k === nCur ? 'now' : k <= nMax ? 'done' : 'todo'), 'aria-current': k === nCur ? 'step' : null, disabled: k > nMax ? '' : null }, h('span', { class: 'wiznum', text: String(k + 1) }), h('span', { text: x.t }));
        b.addEventListener('click', function () { nShow(k); }); nBar.appendChild(h('li', null, b));
      });
      if (!fitBusy) nNext.textContent = nNextText();
      nBar.hidden = nAll; nBack.hidden = nAll || nCur === 0; nNext.hidden = nAll || nCur === NSTEPS.length - 1;
      if (nCur === NSTEPS.length - 1 || nAll) summary();
      if (!nAll) { var f = nBoxes[nCur].querySelector('textarea, input:not([type=radio]):not([type=hidden]), select'); if (f && nCur > 0) f.focus({ preventScroll: true }); }
    }
    function nTry() {
      clear(nMsg);
      if (nCur === 0 && appSel.value === WEB && !site.value.trim()) { nMsg.appendChild(msgBox('error', 'Type the website address, or pick one of your apps.')); site.focus(); return; }
      if (nCur === 0 && sugOn.checked && sugAllowed()) suggestRun(sugMax);
      if (nCur === 1 && fullBrief().length < 20) { nMsg.appendChild(msgBox('error', 'Write at least 20 characters about what the video should show. A sentence on the screens, the audience and the tone is enough. The example buttons fill one in.')); prompt.focus(); return; }
      // Step 2: the brief must be usable and fit the app before the person goes on (not needed when they drive the browser themselves)
      if (nCur === 1 && !rMan.checked && fitKey !== fitKeyNow()) {
        if (fitBusy) return;
        fitRun().then(function (r) { if (!r) return; if (r.fits === 'yes') { fitShow(r, false); nShow(nCur + 1); } else { fitShow(r, true); nMsg.appendChild(msgBox('error', 'The AI check says the brief is not ready (see its notes above). Fix the brief, or continue anyway if you know better.')); nMsg.appendChild(h('div', { class: 'row' }, btn('Continue anyway', 'small danger-o', function () { fitKey = fitKeyNow(); clear(nMsg); clear(fitOut); fitGo(); }))); } });
        return;
      }
      nShow(nCur + 1);
    }
    form.appendChild(h('h2', { text: 'Film an app' })); form.appendChild(nBar); nBoxes.forEach(function (b) { form.appendChild(b); });
    form.appendChild(nMsg); form.appendChild(h('div', { class: 'row wiznav nstep-nav' }, nBack, nNext, h('span', { class: 'grow' }), nAllLink));
    form.addEventListener('submit', function (e) { if (!nAll && nCur < NSTEPS.length - 1) { e.preventDefault(); e.stopImmediatePropagation(); nTry(); } });
    nShow(0);

    form.addEventListener('submit', function (e) {
      e.preventDefault(); clear(errBox);
      var text = fullBrief();
      var isWeb = appSel.value === WEB, manual = rMan.checked;
      if (isWeb && !site.value.trim()) { errBox.appendChild(msgBox('error', 'Type the website address.')); site.focus(); return; }
      if (text.length < 20) { errBox.appendChild(msgBox('error', 'Please write at least 20 characters in the prompt.')); prompt.focus(); return; }
      // The brief must be usable and fit the app before anything is recorded (one-page mode has no Next button, so the check happens here)
      if (!manual && fitKey !== fitKeyNow()) {
        if (fitBusy) return;
        fitRun().then(function (r) {
          if (!r) return;
          if (r.fits === 'yes') { fitShow(r, false); form.requestSubmit ? form.requestSubmit() : go.click(); return; }
          if (!nAll) nShow(1);
          fitShow(r, true); errBox.appendChild(msgBox('error', 'Plan and record stopped here. Fix the brief or the app, or continue anyway.')); fitOut.scrollIntoView({ block: 'center' });
        });
        return;
      }
      var body = { mode: manual ? 'manual' : 'ai', prompt: text, length_s: +len.value, voice: voice.value };
      if (!manual && camSel.value) body.camera_model = camSel.value;
      if (isWeb) body.website = site.value.trim(); else body.app_id = appSel.value;
      if (manual && start.value.trim()) body.start_url = start.value.trim();
      if (title.value.trim()) body.title = title.value.trim();
      Object.assign(body, vname.body(voice.value));
      if (!useDef.checked) { body.brand_a = ca.value; body.brand_b = cb.value; }
      if (kitPick.value()) body.brand_kit = kitPick.value();
      go.disabled = true; Extras.notify.ask();
      var send = function (c) { if (!manual) body.confirm_cost = !!c; return api('/videos', { method: 'POST', body: body }); };
      (manual ? send() : withCost(NewVideo.est || { total_high: 0 }, { title: 'Start the AI walkthrough?', yes: 'Plan and record' }, send)).then(function (r) {
        if (r && r.cancelled) { go.disabled = false; go.textContent = goText(); return; }
        go.textContent = 'Starting...'; location.hash = '#video/' + encodeURIComponent(r.video.id);
      }).catch(function (er) { errBox.appendChild(msgBox('error', er.message)); go.disabled = false; go.textContent = goText(); });
    });


    function syncForm() {
      var manual = rMan.checked, isWeb = appSel.value === WEB;
      siteField.hidden = !isWeb; startField.hidden = !manual; camField.hidden = manual;
      pfLabel.textContent = manual ? 'What should the video explain? (the script is written from what you do)' : 'What should the video show?';
      if (!go.disabled) go.textContent = goText();
      refreshCost();
      clear(next); next.appendChild(h('strong', { text: 'What happens next' }));
      if (manual) {
        next.appendChild(h('ol', { class: 'steps' },
          h('li', null, h('strong', { text: 'Walk through it. ' }), 'The studio opens a real browser and shows it on screen. Click, type and scroll as you normally would. Each click is captured automatically.'),
          h('li', null, h('strong', { text: 'Finish. ' }), 'Press Finish and the screens and your list of steps go to the script writer.'),
          h('li', null, h('strong', { text: 'Review the script. ' }), 'You read the cards and narration and edit anything.'),
          h('li', null, h('strong', { text: 'Render. ' }), 'The studio produces a 1920x1080 video and a vertical 9:16 Short, with narration.')));
        next.appendChild(h('p', { class: 'muted', text: 'Capturing is free. The model is only used when you press Finish.' }));
      } else {
        next.appendChild(h('ol', { class: 'steps' },
          h('li', null, h('strong', { text: 'Record. ' }), 'A camera operator model drives the app or website in a headless browser and captures the screens you described.'),
          h('li', null, h('strong', { text: 'Review the script. ' }), 'A script writer turns the captures into cards and narration. You read it and edit anything.'),
          h('li', null, h('strong', { text: 'Render. ' }), 'The studio produces a 1920x1080 video and a vertical 9:16 Short, with narration.'),
          h('li', null, h('strong', { text: 'Done. ' }), 'Watch, download and share. You can render again after more edits.')));
        next.appendChild(h('p', { class: 'muted', text: 'Recording starts as soon as you press the button and uses the model, so it costs a little each time.' }));
      }
    }
    rAi.addEventListener('change', syncForm); rMan.addEventListener('change', syncForm); appSel.addEventListener('change', syncForm);
    rAi.addEventListener('change', checkSignin); rMan.addEventListener('change', checkSignin); appSel.addEventListener('change', checkSignin);
    syncForm(); checkSignin();
    appWrap.appendChild(form); var nvK = "app"; try { nvK = sessionStorage.getItem("newKind") || "app"; } catch (e) {} nvShow(nvK === "deck" || nvK === "doc" ? nvK : "app");
  }
};
