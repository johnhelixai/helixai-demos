'use strict';
/* Review slides: go through the script one slide at a time. See the slide as it will look, edit its words, tell the AI how to improve it
   (it proposes, you accept or discard), or ask the AI to find a new screen and write a new slide. Nothing renders until Render is pressed. */
var Review = {
  sel: 0, okImprove: false, prop: null, pending: null, drawSeq: 0,

  build: function () {
    var box = clear(D.el.review), T = D.topic; if (!T) return;
    if (Review.vid !== D.id) { Review.vid = D.id; Review.sel = 0; Review.prop = null; Review.pending = null; Review._checked = false; }
    var cards = T.cards = T.cards || []; if (Review.sel >= cards.length) Review.sel = Math.max(0, cards.length - 1);
    box.appendChild(h('h2', { id: 'h-review', text: 'Review slides' }));
    box.appendChild(h('p', { class: 'muted', text: 'Go through the slides one at a time. Edit the words yourself, or tell the AI how to improve a slide: it proposes a change and you accept or discard it. Nothing is rendered until you press Render.' }));
    var grid = h('div', { class: 'rv' }), strip = h('div', { class: 'rv-strip', 'aria-label': 'Slides' }), main = h('div', { class: 'rv-main' }), P = Review.pending;
    function pendingItem() {
      var done = P.state === 'done', it = h('button', { type: 'button', class: 'rv-item rv-new', title: 'Open this new slide' },
        done && P.cap ? h('img', { src: capUrl(D.id, P.cap.id), alt: '', loading: 'lazy' }) : h('div', { class: 'ph spin', text: '\u2026' }),
        h('span', { class: 'rv-t' }, h('strong', { text: 'New: ' + (done ? (P.heading || 'slide') : 'finding the screen\u2026') }), h('span', { class: 'small muted', text: done ? 'ready to review' : (Review.pendingStep || 'the AI is working') })));
      it.addEventListener('click', function () { Review.addDialog(P.position); }); return it;
    }
    function insertBtn(pos) { var x = h('button', { type: 'button', class: 'rv-ins', title: 'Add a slide here', 'aria-label': 'Add a slide here' }, h('span', { text: '+ add a slide here' })); x.addEventListener('click', function () { Review.addDialog(pos); }); return x; }
    cards.forEach(function (c, i) {
      if (P && P.position === i) strip.appendChild(pendingItem()); else if (i > 0) strip.appendChild(insertBtn(i));
      var first = (c.screens || [])[0], words = [c.narration].concat((c.screens || []).map(function (s) { return s.narration; })).join(' ').split(/\s+/).filter(Boolean).length;
      var b = h('button', { type: 'button', class: 'rv-item' + (i === Review.sel ? ' on' : ''), 'aria-current': i === Review.sel ? 'true' : null },
        first ? h('img', { src: capUrl(D.id, first.capture_id), alt: '', loading: 'lazy' }) : h('div', { class: 'ph' }),
        h('span', { class: 'rv-t' }, h('strong', { text: (i + 1) + '. ' + (c.heading || '(no heading)') }), h('span', { class: 'small muted', text: words + ' words' })));
      b.addEventListener('click', function () { Review.sel = i; Review.prop = null; Review.build(); });
      strip.appendChild(b);
    });
    if (P && P.position >= cards.length) strip.appendChild(pendingItem());
    strip.appendChild(btn('+ Add a slide', 'primary', function () { Review.addDialog(cards.length); }));
    strip.appendChild(h('p', { class: 'small muted', text: 'The opening and closing narration, the order of slides and slide layouts are on the Script tab.' }));
    grid.appendChild(strip); grid.appendChild(main); box.appendChild(grid);
    if (!cards.length) { main.appendChild(h('p', { text: 'There are no slides yet.' })); return; }
    Review.slide(main, cards[Review.sel], Review.sel);
    if (!Review._checked) { Review._checked = true; api('/videos/' + encodeURIComponent(D.id) + '/slides/add').then(function (s) { Review.sync(s); if (s.state === 'working') Review.watch(); }).catch(function () {}); }
  },
  // Watches a running search in the background, so the person can close the popup and keep working while the new slide shows in the list
  watch: function () {
    api('/videos/' + encodeURIComponent(D.id) + '/slides/add').then(function (s) {
      Review.sync(s);
      if (s.state === 'working') {
        var step = (s.steps || []).slice(-1)[0] || ''; var el = document.querySelector('.rv-new .small'); if (el && step) el.textContent = step.slice(0, 60);
        setTimer('addslide', Review.watch, 2000);
      } else if (s.state === 'done') { say('The new slide is ready to review'); var it = document.querySelector('.rv-new'); if (it) it.scrollIntoView({ block: 'nearest' }); }
      else if (s.state === 'error' || s.state === 'cancelled') {
        api('/videos/' + encodeURIComponent(D.id) + '/slides/add', { method: 'DELETE' }).then(function () { Review.sync({ state: 'none' }); Review.banner(s.error || 'Finding the slide did not work'); });
      }
    }).catch(function () {});
  },
  banner: function (text) { var old = D.el.review.querySelector('.rv-banner'); if (old) old.remove(); var b = msgBox('error', text); b.classList.add('rv-banner'); D.el.review.insertBefore(b, D.el.review.children[2] || null); },
  // The slide being found (or waiting to be accepted) shows in the list at the place it will go
  sync: function (s) {
    var p = null; if (s && s.state === 'working') p = { position: s.position, state: 'working' }; else if (s && s.state === 'done' && s.proposal) p = { position: s.proposal.position, state: 'done', cap: s.proposal.capture, heading: s.proposal.card.heading };
    if (JSON.stringify(p) !== JSON.stringify(Review.pending)) { Review.pending = p; Review.build(); }
  },

  /* ---- one slide: preview, words, improve ---- */
  slide: function (main, c, ci) {
    var img = h('img', { class: 'rv-img', alt: 'Slide ' + (ci + 1) + ' as it will look in the video' }), drawing = h('div', { class: 'muted small', role: 'status', text: 'Drawing the slide\u2026' });
    var slideUrl = '', cap = h('div', { class: 'rv-cap', 'aria-live': 'polite' }), tabs = h('div', { class: 'rv-vtabs', role: 'tablist', 'aria-label': 'What to look at' }), fieldEls = [];
    Review.vk = 'slide';
    function draw() {
      var seq = ++Review.drawSeq; if (Review.vk === 'slide') { drawing.textContent = 'Drawing the slide\u2026'; drawing.hidden = false; }
      fetch('/api/videos/' + encodeURIComponent(D.id) + '/preview-card', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ card: c }) })
        .then(function (r) { if (!r.ok) throw new Error('Could not draw the slide'); return r.blob(); })
        .then(function (blob) { if (seq !== Review.drawSeq) return; slideUrl = URL.createObjectURL(blob); if (Review.vk === 'slide') { img.src = slideUrl; drawing.hidden = true; } })
        .catch(function (e) { if (seq === Review.drawSeq && Review.vk === 'slide') drawing.textContent = e.message; });
    }
    // Click the slide or any of its screens to look at it large, with the words spoken over it
    function show(k) {
      Review.vk = k;
      Array.prototype.forEach.call(tabs.children, function (t, i) { var on = (k === 'slide' ? i === 0 : i === k + 1); t.setAttribute('aria-selected', on ? 'true' : 'false'); t.classList.toggle('on', on); });
      fieldEls.forEach(function (el, i) { if (el) el.classList.toggle('hl', k !== 'slide' && i === k); });
      if (k === 'slide') { if (slideUrl) { img.src = slideUrl; drawing.hidden = true; } else drawing.hidden = false; }
      else { var sc = c.screens[k]; drawing.hidden = true; img.src = capUrl(D.id, sc.capture_id, true); img.alt = 'Screen ' + (k + 1) + ' (' + sc.capture_id + ')'; if (fieldEls[k]) fieldEls[k].scrollIntoView({ block: 'nearest' }); }
      note();
    }
    function note() {
      clear(cap);
      if (Review.vk === 'slide') cap.appendChild(h('p', null, h('strong', { text: 'Spoken over the slide: ' }), c.narration || ''));
      else { var sc = c.screens[Review.vk]; cap.appendChild(h('p', null, h('strong', { text: 'Spoken over screen ' + (Review.vk + 1) + ' (' + sc.capture_id + '): ' }), sc.narration || '')); }
    }
    tabs.appendChild(h('button', { type: 'button', role: 'tab', class: 'rv-vt on', 'aria-selected': 'true', onclick: function () { show('slide'); } }, h('span', { class: 'rv-vt-ph', text: 'Slide' }), h('span', { class: 'small', text: 'as in the video' })));
    (c.screens || []).forEach(function (sc, k) { tabs.appendChild(h('button', { type: 'button', role: 'tab', class: 'rv-vt', 'aria-selected': 'false', onclick: function () { show(k); }, title: 'Show this screen and what is said over it' }, h('img', { src: capUrl(D.id, sc.capture_id), alt: '', loading: 'lazy' }), h('span', { class: 'small', text: 'Screen ' + (k + 1) + ' (' + sc.capture_id + ')' }))); });
    var left = h('div', { class: 'rv-view' }, tabs, h('div', { class: 'rv-imgwrap' }, img, drawing), cap, h('div', { class: 'row' }, btn('Refresh preview', 'small', function () { show('slide'); draw(); }), btn('Open larger', 'small', function () { if (img.src) openLightbox(img.src, Review.vk === 'slide' ? 'Slide ' + (ci + 1) : 'Screen ' + (Review.vk + 1), null); })));
    var fields = h('div', { class: 'rv-edit' }, tin('Heading', c, 'heading'), tin('Lede (the line under the heading)', c, 'lede', true, 2), tin('Narration over the slide', c, 'narration', true, 4));
    (c.screens || []).forEach(function (s, k) { var fe = tin('Spoken over screen ' + (k + 1) + ' (' + s.capture_id + ')', s, 'narration', true, 3); fieldEls[k] = fe; fields.appendChild(fe); });
    fields.addEventListener('input', note);
    var saveMsg = h('span', { class: 'muted small', role: 'status' }), saveBtn = btn('Save my changes', 'primary', function () { Review.save(saveBtn, saveMsg); });
    fields.appendChild(h('div', { class: 'row' }, saveBtn, saveMsg));
    // the prompt box sits under the words it changes (right column)
    var hint = h('textarea', { rows: '2', maxlength: '300', placeholder: 'Tell the AI how to improve this slide, e.g. shorter, plainer words, explain why it matters', 'aria-label': 'How should the AI improve slide ' + (ci + 1) });
    var out = h('div', { 'aria-live': 'polite' }), go = btn('Improve this slide', 'primary', function () { Review.improve(hint.value.trim(), null, go, out); });
    hint.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go.click(); } });
    fields.appendChild(h('div', { class: 'card rv-prompt' }, h('strong', { text: 'Improve this slide with AI' }), field('Your instruction', hint), h('div', { class: 'row' }, go),
      h('p', { class: 'small muted', text: Review.okImprove ? 'Each improvement costs a few cents; you confirmed that for this visit.' : 'Each improvement costs a few cents. You are asked to confirm once, with the price.' })));
    main.appendChild(h('div', { class: 'rv-cols' }, left, fields));
    main.appendChild(out);
    if (Review.prop && Review.prop.index === ci) Review.proposal(out, ci, hint);
    draw();
  },

  save: function (b, msg) {
    b.disabled = true; msg.textContent = 'Saving…';
    return api('/videos/' + encodeURIComponent(D.id) + '/script', { method: 'PUT', body: { topic: D.topic } }).then(function () { D.dirty = false; D.key = null; msg.textContent = 'Saved'; loadDetail(); return true; })
      .catch(function (e) { b.disabled = false; msg.textContent = ''; msg.parentNode.appendChild(msgBox('error', e.message)); return false; });
  },

  /* ---- improve: ask, then show Now / Proposed ---- */
  improve: function (hint, base, go, out) {
    clear(out);
    if (D.dirty) { out.appendChild(msgBox('warn', 'Save your changes first (the Save my changes button above). The AI works from the saved slide.')); return; }
    var ci = Review.sel; go.disabled = true; var label = go.textContent; go.textContent = 'Improving…';
    var send = function () { return api('/videos/' + encodeURIComponent(D.id) + '/slides/improve', { method: 'POST', body: { index: ci, hint: hint, base: base || undefined, confirm_cost: true } }); };
    var run = Review.okImprove ? send() : api('/videos/' + encodeURIComponent(D.id) + '/slides/estimate').then(function (e) { return withCost(e.improve, { title: 'Improve this slide?', yes: 'Improve' }, send); });
    run.then(function (r) {
      go.disabled = false; go.textContent = label; if (!r || r.cancelled) return;
      Review.okImprove = true; Review.prop = { index: ci, current: r.current, proposed: r.proposed, hint: hint }; Review.build();
    }).catch(function (e) { go.disabled = false; go.textContent = label; out.appendChild(msgBox('error', e.message)); });
  },
  fieldRows: function (a, b) {
    var rows = [['Heading', a.heading, b.heading], ['Lede', a.lede, b.lede], ['Narration over the slide', a.narration, b.narration]];
    (b.screens || []).forEach(function (s, k) { rows.push(['Spoken over screen ' + (k + 1), ((a.screens || [])[k] || {}).narration, s.narration]); });
    (b.columns || []).forEach(function (col, k) { rows.push(['Column ' + (k + 1), (a.columns || [])[k], col]); });
    return rows;
  },
  compare: function (cur, nxt) {
    var t = h('table', { class: 'rv-cmp' }, h('tr', null, h('th', { text: '' }), h('th', { text: 'Now' }), h('th', { text: 'Proposed' })));
    Review.fieldRows(cur, nxt).forEach(function (r) { var same = String(r[1] || '') === String(r[2] || ''); t.appendChild(h('tr', { class: same ? 'same' : 'diff' }, h('th', { scope: 'row', text: r[0] }), h('td', { text: r[1] || '' }), h('td', { text: same ? '(unchanged)' : (r[2] || '') }))); });
    return t;
  },
  proposal: function (out, ci, hintBox) {
    clear(out); var P = Review.prop, msg = h('div');
    var again = h('input', { type: 'text', maxlength: '300', placeholder: 'Keep improving this proposal, e.g. a bit shorter', 'aria-label': 'Improve the proposal further' }), goMore = btn('Improve it more', '', function () { Review.improve(again.value.trim(), P.proposed, goMore, msg); });
    var accept = btn('Accept this version', 'primary', function () {
      accept.disabled = true; var keep = D.topic.cards[ci]; D.topic.cards[ci] = Object.assign({}, keep, P.proposed);
      Review.save(accept, msg).then(function (ok) { if (ok) Review.prop = null; else D.topic.cards[ci] = keep; });
    });
    out.appendChild(h('div', { class: 'card rv-proposal' }, h('h3', { text: 'The AI’s proposal' + (P.hint ? ' for “' + P.hint + '”' : '') }), Review.compare(P.current, P.proposed),
      h('div', { class: 'inline-form' }, accept, btn('Discard', '', function () { Review.prop = null; Review.build(); }), field('Or keep improving', again), goMore), msg));
  },

  /* ---- add a slide: a popup, where the AI finds a screen ---- */
  addDialog: function (position) {
    var root = document.getElementById('lightbox-root'); clear(root);
    var wrap = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Add a slide' }), host = h('div', { class: 'lb-in wiz rv-dlg', 'aria-live': 'polite' });
    wrap.appendChild(host); root.appendChild(wrap);
    function close() { clearTimer('addslide'); clear(root); if (Review.pending && Review.pending.state === 'working') Review.watch(); }
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    function head(t) { clear(host); host.appendChild(h('div', { class: 'lb-bar' }, h('strong', { text: t }), btn('Close', '', close))); }
    function api2(m, p, body) { return api('/videos/' + encodeURIComponent(D.id) + '/slides/add' + (p || ''), { method: m, body: body }); }
    var cards = D.topic.cards || [], n = cards.length;
    function idle(note) {
      head('Add a slide'); if (note) host.appendChild(note);
      var d = h('textarea', { rows: '3', maxlength: '400', placeholder: 'Which screen should the AI find? e.g. "The Admin tab, with the list of people and their roles"' });
      var opts = []; for (var i = 0; i <= n; i++) opts.push({ value: i, label: i === 0 ? 'At the start, before slide 1' : i === n ? 'At the end, after slide ' + n : 'Between slide ' + i + ' and slide ' + (i + 1) + ' (' + (cards[i - 1].heading || '').slice(0, 24) + ' / ' + (cards[i].heading || '').slice(0, 24) + ')' });
      var pos = select(opts, Math.max(0, Math.min(n, position === undefined ? n : position))), go = btn('Find this screen and write the slide', 'primary', function () {
        if (D.dirty) { idle(msgBox('warn', 'Save your changes first (Save my changes on a slide), then add the slide.')); return; }
        if (d.value.trim().length < 10) { idle(msgBox('error', 'Describe the screen in a few words.')); return; }
        go.disabled = true; position = +pos.value;
        var send = function () { return api2('POST', '', { description: d.value.trim(), position: +pos.value, confirm_cost: true }); };
        api('/videos/' + encodeURIComponent(D.id) + '/slides/estimate').then(function (e) { return withCost(e.add, { title: 'Let the AI find a new screen?', yes: 'Find it' }, send); })
          .then(function (r) { if (r && r.cancelled) { go.disabled = false; return; } close(); Review.sync({ state: 'working', position: +pos.value }); Review.watch(); setTimeout(function () { var it = document.querySelector('.rv-new'); if (it) it.scrollIntoView({ block: 'nearest' }); }, 100); }).catch(function (e) { idle(msgBox('error', e.message)); });
      });
      host.appendChild(field('The screen to add', d, 'The AI opens the app, looks for it and captures it. If the app needs a sign-in, sign in on the Apps tab first.')); host.appendChild(field('Where does it go?', pos));
      host.appendChild(h('div', { class: 'row' }, go, btn('Cancel', '', close))); d.focus();
    }
    function poll() {
      api2('GET').then(function (s) {
        Review.sync(s);
        if (s.state === 'working') {
          head('The AI is looking for that screen\u2026'); host.appendChild(h('p', { class: 'small muted', text: 'You can close this and keep working: the new slide shows in the list as soon as it is ready.' }));
          var ul = h('ul', { class: 'small muted' }); (s.steps || []).forEach(function (x) { ul.appendChild(h('li', { text: x })); }); host.appendChild(ul);
          host.appendChild(btn('Stop looking', '', function () { api2('DELETE').then(function () { Review.sync({ state: 'none' }); clearTimer('addslide'); idle(); }); }));
          setTimer('addslide', poll, 2000);
        } else if (s.state === 'done') done(s.proposal);
        else if (s.state === 'error' || s.state === 'cancelled') { api2('DELETE').then(function () { Review.sync({ state: 'none' }); }); idle(msgBox('error', s.error || 'It did not work')); }
        else idle();
      }).catch(function (e) { idle(msgBox('error', e.message)); });
    }
    function done(P) {
      head('The AI found a screen and drafted a slide'); var card = P.card, msg = h('div');
      host.appendChild(h('p', { class: 'small muted', text: 'It will go ' + (P.position === 0 ? 'at the start' : P.position >= n ? 'at the end' : 'between slide ' + P.position + ' and slide ' + (P.position + 1)) + '. It already shows in the slide list.' }));
      host.appendChild(h('img', { class: 'rv-img', src: capUrl(D.id, P.capture.id, true), alt: 'The captured screen' }));
      host.appendChild(h('p', { class: 'small muted', text: P.capture.label + ' - ' + (P.capture.title || '') }));
      host.appendChild(h('p', null, h('strong', { text: card.heading })));
      host.appendChild(h('p', { class: 'muted', text: card.lede })); host.appendChild(h('p', { text: card.narration })); host.appendChild(h('p', { class: 'muted', text: 'Over the screen: ' + ((card.screens || [])[0] || {}).narration }));
      var hint = h('input', { type: 'text', maxlength: '300', placeholder: 'Tell the AI how to improve this slide\u2019s wording', 'aria-label': 'Improve the new slide' }), imp = btn('Improve the wording', '', function () {
        imp.disabled = true; imp.textContent = 'Improving\u2026';
        api2('POST', '/improve', { hint: hint.value.trim(), confirm_cost: true }).then(function (r) { done(r.proposal); }).catch(function (e) { imp.disabled = false; imp.textContent = 'Improve the wording'; msg.appendChild(msgBox('error', e.message)); });
      });
      host.appendChild(h('div', { class: 'inline-form' }, field('Improve it', hint), imp));
      var accept = btn('Add this slide', 'primary', function () {
        accept.disabled = true; var at = P.position; D.topic.cards.splice(at, 0, card);
        Review.save(accept, msg).then(function (ok) { if (!ok) { D.topic.cards.splice(at, 1); return; } api2('DELETE', '?accepted=1'); Review.pending = null; Review.sel = at; Review._checked = false; close(); });
      });
      function again() { api2('DELETE').then(function () { Review.sync({ state: 'none' }); idle(); }); }
      host.appendChild(h('div', { class: 'row' }, accept, btn('Discard', '', function () { api2('DELETE').then(function () { Review.sync({ state: 'none' }); close(); }); }), btn('Try a different screen', '', again), btn('Decide later', '', close)));
      host.appendChild(msg);
    }
    api2('GET').then(function (s) { if (s.state && s.state !== 'none') poll(); else idle(); }).catch(function () { idle(); });
  },
};
