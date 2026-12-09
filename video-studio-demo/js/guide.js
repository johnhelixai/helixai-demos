'use strict';
/* Guidance for people new to the studio: a setup checklist, a step-by-step setup wizard, and a "what to do now" line on every video.
   Nothing here changes data: it reads what exists and points to the screen that does the next job. */
var Guide = {
  key: function (k) { return 'guide.' + ((S.me && S.me.username) || 'x') + '.' + k; },
  get: function (k) { try { return localStorage.getItem(Guide.key(k)); } catch (e) { return null; } },
  set: function (k, v) { try { if (v === null) localStorage.removeItem(Guide.key(k)); else localStorage.setItem(Guide.key(k), v); } catch (e) { /* private mode */ } },
  isAdmin: function () { return !!(S.me && S.me.role === 'admin'); },

  /* The jobs, in order, each with a test for "already done". videos: the library list (may be empty). */
  steps: function (videos) {
    var apps = S.apps || [], st = S.status || {};
    return [
      { id: 'key', title: 'AI key', done: !!st.model_key,
        why: 'The studio uses Claude to plan, record and write the script.',
        todo: Guide.isAdmin() ? 'Paste a Claude key under Admin > AI keys.' : 'Ask an admin to add the Claude key (Admin > AI keys).',
        go: Guide.isAdmin() ? ['Open AI keys', '#admin'] : null },
      { id: 'app', title: 'An app to film', done: apps.length > 0,
        why: 'Register the app or website you want to show. You can also type any website address when you make a video.',
        todo: Guide.isAdmin() ? 'Add it on the Apps tab.' : 'Ask an admin to add it on the Apps tab, or type a website address when you make a video.',
        go: Guide.isAdmin() ? ['Open Apps', '#apps'] : ['Open New video', '#new'] },
      { id: 'login', title: 'Sign in to the app', done: apps.some(function (a) { return a.signin || a.login; }), optional: true,
        why: 'Only needed if the app asks for a login. Save a login, or press Sign in by hand once and the studio remembers it.',
        todo: 'On the Apps tab, pick the app and press Edit (save a login) or Sign in by hand.',
        go: ['Open Apps', '#apps'] },
      { id: 'brand', title: 'Your look', done: Guide.get('brand') === '1', optional: true,
        why: 'Your logo, colours and slide layout are put on every frame of every video.',
        todo: 'Check the logo and colours on Brand & slides, and press Save brand kit.',
        go: ['Open Brand & slides', '#brand'], mark: 'brand' },
      { id: 'video', title: 'Your first video', done: (videos || []).length > 0,
        why: 'Describe what to show. The studio records it, writes the script, and renders the video.',
        todo: 'Press New video. The form walks you through it in four short steps.',
        go: ['Make a video', '#new'] },
    ];
  },
  load: function () { return Promise.all([api('/status').then(function (s) { S.status = s; }).catch(function () {}), api('/apps').then(function (r) { S.apps = r.apps || []; }).catch(function () {}), api('/videos').then(function (r) { return r.videos || []; }).catch(function () { return []; })]).then(function (r) { return r[2]; }); },

  /* The card at the top of the Videos page until everything required is done (or it is dismissed). */
  checklist: function (host, videos) {
    var steps = Guide.steps(videos), need = steps.filter(function (s) { return !s.done && !s.optional; });
    if (!need.length || Guide.get('hide') === '1') return;
    var done = steps.filter(function (s) { return s.done; }).length;
    var card = h('section', { class: 'card guide-card', 'aria-label': 'Getting started' },
      h('div', { class: 'row-between' }, h('h2', { text: 'Getting started: ' + done + ' of ' + steps.length + ' done' }),
        h('div', { class: 'acts' }, btn('Guide me step by step', 'primary', function () { Guide.wizard(); }), btn('Hide', '', function () { Guide.set('hide', '1'); card.remove(); }, { title: 'You can open the guide again from the Help tab' }))));
    var ol = h('ol', { class: 'guide-steps' });
    steps.forEach(function (s) { ol.appendChild(h('li', { class: s.done ? 'done' : '' }, h('span', { class: 'gdot', 'aria-hidden': 'true', text: s.done ? '✓' : '' }), h('span', null, h('strong', { text: s.title }), s.optional ? h('span', { class: 'muted small', text: ' (optional)' }) : null, s.done ? null : h('div', { class: 'small muted', text: s.why })))); });
    card.appendChild(ol); host.insertBefore(card, host.children[1] || null);
  },

  /* A dialog that takes the person through the jobs one at a time. */
  wizard: function (startAt) {
    var root = document.getElementById('lightbox-root'); clear(root);
    Guide.load().then(function (videos) {
      var steps = Guide.steps(videos), i = Math.max(0, startAt || 0);
      var first = steps.findIndex(function (s) { return !s.done; }); if (startAt === undefined && first > 0) i = first;
      var box = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Setup guide' }), inner = h('div', { class: 'lb-in wiz' });
      box.appendChild(inner); root.appendChild(box);
      function close() { clear(root); }
      box.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
      function draw() {
        var s = steps[i]; clear(inner);
        inner.appendChild(h('div', { class: 'lb-bar' }, h('strong', { text: 'Setup guide' }), btn('Close', '', close)));
        var dots = h('ol', { class: 'wiz-dots', 'aria-label': 'Progress' });
        steps.forEach(function (x, k) { dots.appendChild(h('li', { class: (k === i ? 'cur ' : '') + (x.done ? 'done' : ''), 'aria-current': k === i ? 'step' : null }, h('span', { text: x.done ? '✓' : String(k + 1) }), h('em', { text: x.title }))); });
        inner.appendChild(dots);
        inner.appendChild(h('h2', { text: 'Step ' + (i + 1) + ' of ' + steps.length + ': ' + s.title + (s.optional ? ' (optional)' : '') }));
        inner.appendChild(h('p', { text: s.why }));
        inner.appendChild(s.done ? msgBox('ok', 'Done. Nothing more to do here.') : h('p', { class: 'wiz-todo', text: s.todo }));
        var nav = h('div', { class: 'row' });
        if (i > 0) nav.appendChild(btn('Back', '', function () { i--; draw(); }));
        if (s.go && !s.done) nav.appendChild(btn(s.go[0], 'primary', function () { if (s.mark) Guide.set(s.mark, '1'); close(); location.hash = s.go[1]; }));
        if (i < steps.length - 1) nav.appendChild(btn(s.done ? 'Next' : 'Skip for now', s.done || !s.go ? 'primary' : '', function () { if (s.mark && !s.done) Guide.set(s.mark, '1'); i++; draw(); }));
        else nav.appendChild(btn('Finish', s.done || !s.go ? 'primary' : '', close));
        inner.appendChild(nav);
        var f = inner.querySelector('.btn.primary') || inner.querySelector('button'); if (f) f.focus();
      }
      draw();
    });
  },

  /* One line on a video page saying what to do now, with the button for it. */
  nextStep: function () {
    var v = D.video, e = D.el; if (!v || !e.stepper) return;
    var host = e.nextstep; if (!host || !host.isConnected) { host = e.nextstep = h('div', { class: 'nextstep', 'aria-live': 'polite' }); e.stepper.parentNode.insertBefore(host, e.stepper.nextSibling); }
    clear(host);
    var st = v.status, tab = function (id) { var b = D.tabBtns && D.tabBtns[id]; if (b) { b.click(); b.scrollIntoView({ block: 'center' }); } };
    var msg = null, act = null;
    if (st === 'capturing') msg = 'You are in the live browser. Click through the app, capture the screens you want, then press "Finish and write the script".';
    else if (st === 'recording') msg = 'The studio is recording or writing the script. This takes a few minutes. You can leave this page; it keeps going.';
    else if (st === 'rendering' || st === 'queued') msg = st === 'queued' ? 'Waiting in line behind another render. It starts by itself.' : 'Rendering the video. You will see it here when it finishes.';
    else if (v.kind === 'deck' && st === 'review') { msg = 'Your slides are ready. Check what is said over each one (speaker notes start it off; the AI can write the rest), then render.'; act = ['Edit the narration', function () { tab('script'); }]; }
    else if (v.kind === 'deck' && (st === 'failed' || st === 'stopped')) { var kept = v.topic && (v.topic.cards || []).length; msg = (st === 'failed' ? 'This did not finish. ' : 'This was stopped. ') + (kept ? 'Your slides and narration are kept: press Render to try again.' : (v.source && v.source.kind === 'document') ? 'The deck could not be built from the content. Check the Activity tab for the reason, then start again from New video > Explain a document.' : 'The presentation could not be read. Check the Activity tab for the reason, then upload it again from New video.'); act = kept ? ['Go to Render', function () { tab('render'); }] : ['See what happened', function () { tab('log'); }]; }
    else if (st === 'review') { msg = 'Your first draft is ready. Go through the slides one at a time: fix the wording or ask the AI to improve a slide, add a slide if a screen is missing, then render.'; act = ['Review the slides', function () { tab('review'); }]; }
    else if (st === 'done') { msg = 'Your video is finished. Watch it, download it, or edit the script and render again.'; act = ['Watch and download', function () { tab('result'); }]; }
    else if (st === 'failed' || st === 'stopped') { msg = (st === 'failed' ? 'This did not finish. ' : 'This was stopped. ') + (v.topic ? 'Your script is still here: review it and render, or re-record.' : 'Try Re-record (top right), and check the Activity tab for the reason.'); act = [v.topic ? 'Review the slides' : 'See what happened', function () { tab(v.topic ? 'review' : 'log'); }]; }
    if (!msg) return;
    host.appendChild(h('span', { class: 'ns-icon', 'aria-hidden': 'true', text: '→' }));
    host.appendChild(h('span', { class: 'ns-text' }, h('strong', { text: 'What now? ' }), msg));
    if (act) host.appendChild(btn(act[0], 'primary small', act[1]));
  },
};
