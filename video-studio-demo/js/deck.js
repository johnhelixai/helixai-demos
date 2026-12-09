/* Narrate a presentation: upload a .pptx or paste a Google Slides link (on New video), then edit the narration slide by slide (on the video page). */
var Deck = {
  /* New video > Narrate a presentation: a wizard. 1 Slides (file or link)  2 Voice and look  3 Read (free) */
  STEPS: [['slides', 'Slides'], ['voice', 'Voice and look'], ['read', 'Read']],
  card: function (parent) {
    var W = { done: 0, started: false }, panels = {}, stepBar = h('ol', { class: 'wizsteps', 'aria-label': 'Steps' }), body = h('div', { class: 'wizbody' });
    function go(i) {
      if (i > W.done) return;
      Deck.STEPS.forEach(function (st, j) { panels[st[0]].hidden = j !== i; });
      clear(stepBar); Deck.STEPS.forEach(function (st, j) {
        var b = h('button', { type: 'button', class: 'wizstep ' + (j === i ? 'now' : j <= W.done ? 'done' : 'todo'), 'aria-current': j === i ? 'step' : null, disabled: j > W.done ? '' : null }, h('span', { class: 'wiznum', text: String(j + 1) }), h('span', { text: st[1] }));
        b.addEventListener('click', function () { go(j); }); stepBar.appendChild(h('li', null, b));
      });
      if (i === 2) paintSummary();
      var first = panels[Deck.STEPS[i][0]].querySelector('input:not([type=hidden]),select,textarea');
      if (W.started) { box.scrollIntoView({ block: 'start', behavior: 'smooth' }); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 50); }
      W.started = true;
    }
    function nav(i, nextLabel, check) {
      var row = h('div', { class: 'row wiznav' });
      if (i > 0) row.appendChild(btn('Back', '', function () { go(i - 1); }));
      if (nextLabel) row.appendChild(btn(nextLabel, 'primary', function () { if (check && check() === false) return; W.done = Math.max(W.done, i + 1); go(i + 1); }));
      return row;
    }
    function panel(key, title, intro) { var p = h('section', { class: 'wizpanel', 'aria-label': title }, h('h3', { text: title }), intro ? h('p', { class: 'muted small', text: intro }) : null); panels[key] = p; body.appendChild(p); return p; }

    /* 1. Slides */
    var file = h('input', { type: 'file', accept: '.pptx,.ppsx,.ppt,.odp', 'aria-label': 'PowerPoint file' }), url = h('input', { type: 'url', placeholder: 'https://docs.google.com/presentation/d/\u2026', 'aria-label': 'Google Slides link' }), m1 = h('div', { 'aria-live': 'polite' });
    var p1 = panel('slides', 'Which presentation?', 'Your slides are shown as they are, with a voice over each one: your speaker notes, or narration the AI writes for you to review.');
    p1.appendChild(oneOf('Where the slides come from', [{ key: 'file', label: 'PowerPoint file', input: file, field: field('PowerPoint file (.pptx)', file) },
      { key: 'link', label: 'Google Slides link', input: url, field: field('Google Slides link', url, 'Shared as "Anyone with the link". Otherwise download it as .pptx and upload that.') }]).el);
    p1.appendChild(m1);
    p1.appendChild(nav(0, 'Next: voice and look', function () {
      clear(m1); var f = file.files && file.files[0], u = url.value.trim();
      if (!f && !u) { m1.appendChild(msgBox('error', 'Choose a PowerPoint file, or switch to Google Slides link and paste it.')); return false; }
      if (u && !/^https:\/\/docs\.google\.com\/presentation\//i.test(u)) { m1.appendChild(msgBox('error', 'Paste a Google Slides link: it starts with https://docs.google.com/presentation/')); return false; }
      if (f && f.size > 60 * 1024 * 1024) { m1.appendChild(msgBox('error', 'That file is larger than 60 MB.')); return false; }
    }));

    /* 2. Voice and look */
    var title = h('input', { type: 'text', maxlength: '120', placeholder: 'Leave blank to use the file name' });
    var voices = (S.status && S.status.voices) || [], dv = (S.status && S.status.voice_default && S.status.voice_default.engine) || '';
    var vo = select(voices.map(function (x) { return { value: x.id, label: x.label + (x.ready ? '' : ' (not ready)'), disabled: !x.ready }; }), dv && voices.some(function (x) { return x.id === dv && x.ready; }) ? dv : (voices[0] || {}).id);
    var vnp = voiceNamePicker(null, null); vnp.sync(vo.value); vo.addEventListener('change', function () { vnp.sync(vo.value); });
    var kitPick = kitPicker('Brand kit', 'Your slides are used as they are; the kit sets the logo, opening and closing frames around them.');
    var p2 = panel('voice', 'Who speaks, and in which brand?', null);
    p2.appendChild(h('div', { class: 'row2' }, field('Voice', vo), field('Title (optional)', title))); p2.appendChild(vnp.el); p2.appendChild(kitPick.el);
    p2.appendChild(nav(1, 'Next: review'));

    /* 3. Read: what will happen, then read the slides (free) */
    var sum = h('ul', { class: 'wizsum' }), msg = h('div', { 'aria-live': 'polite' });
    function paintSummary() {
      var f = file.files && file.files[0], u = url.value.trim(), vx = voices.filter(function (x) { return x.id === vo.value; })[0], ks = kitPick.select, kn = ks && ks.selectedIndex >= 0 && ks.options.length ? ks.options[ks.selectedIndex].text : 'The look in use for new videos';
      clear(sum);
      [['Slides', f ? f.name : u ? 'Google Slides link' : 'none chosen'], ['Title', title.value.trim() || 'the file name'], ['Voice', (vx ? vx.label : vo.value) + (vnp.el.hidden ? '' : (function () { var sn = vnp.el.querySelector('select'); return sn && sn.selectedIndex >= 0 ? ', ' + sn.options[sn.selectedIndex].text : ''; })())], ['Brand kit', kn]].forEach(function (r) { sum.appendChild(h('li', null, h('span', { class: 'muted', text: r[0] + ': ' }), h('strong', { text: r[1] }))); });
    }
    var goBtn = btn('Read the presentation', 'primary', function () {
      clear(msg);
      var f = file.files && file.files[0], u = url.value.trim();
      if (!f && !u) { msg.appendChild(msgBox('error', 'Go back to step 1 and choose the slides.')); return; }
      goBtn.disabled = true; goBtn.textContent = 'Reading\u2026';
      var bd = { title: title.value.trim(), voice: vo.value }; Object.assign(bd, vnp.body(vo.value)); if (kitPick.value()) bd.brand_kit = kitPick.value();
      var done = function () { return api('/videos/deck', { method: 'POST', body: bd }).then(function (r) { say('Reading the presentation'); location.hash = '#video/' + encodeURIComponent(r.video.id); }); };
      var pr = f ? new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { bd.file_base64 = String(fr.result).split(',')[1] || ''; bd.filename = f.name; ok(); }; fr.onerror = function () { no(new Error('Could not read that file')); }; fr.readAsDataURL(f); }) : Promise.resolve((bd.url = u, 0));
      pr.then(done).catch(function (er) { goBtn.disabled = false; goBtn.textContent = 'Read the presentation'; msg.appendChild(msgBox('error', er.message)); });
    });
    var p3 = panel('read', 'Review and read the slides', 'Reading is free. Next you review each slide and its narration, then render the video.');
    p3.appendChild(h('div', { class: 'card sec docsumcard' }, h('strong', { text: 'What will be made' }), sum));
    var r3 = nav(2, null); r3.appendChild(goBtn); p3.appendChild(r3); p3.appendChild(msg);

    var box = h('div', { class: 'card form deckcard wizard' }, h('h2', { text: 'Narrate a presentation' }), stepBar, body);
    parent.appendChild(box); go(0); return box;
  },
  build: function () {
    var v = D.video, T = D.topic, box = clear(D.el.script), cards = T.cards || [];
    box.appendChild(h('h2', { id: 'h-script', text: 'Slides and narration' }));
    var empty = cards.filter(function (c) { return !((c.screens || [])[0] || {}).narration || !((c.screens || [])[0] || {}).narration.trim(); }).length;
    box.appendChild(h('p', { class: 'muted', text: cards.length + ' slides. Edit what the narrator says over each one; the slide itself is shown exactly as it is in your file.' + (empty ? ' ' + empty + ' have no narration yet.' : '') }));
    if (window.Doc) Doc.bar(box, v);
    var est = h('div', { class: 'est', role: 'status' }); D.el.est = est; box.appendChild(est);
    var note = h('textarea', { rows: '2', placeholder: 'Optional: who it is for, the tone, anything to stress or avoid. For example: for hospital executives, calm and plain.', 'aria-label': 'Notes for the AI narrator' });
    var msg = h('div', { 'aria-live': 'polite' });
    function ai(only, yes) {
      if (D.dirty) { clear(msg).appendChild(msgBox('warn', 'Save your changes first, then ask the AI.')); return; }
      clear(msg);
      api('/videos/' + encodeURIComponent(D.id) + '/deck/estimate?only=' + only).then(function (r) {
        return withCost(r.estimate, { title: 'Write narration with the AI?', yes: yes }, function (c) { msg.appendChild(h('p', { class: 'muted', role: 'status', text: 'The AI is reading the slides and writing the narration\u2026' })); return api('/videos/' + encodeURIComponent(D.id) + '/deck/narrate', { method: 'POST', body: { only_empty: only === 'empty', note: note.value.trim(), confirm_cost: !!c } }); });
      }).then(function (r) { if (r && r.cancelled) { clear(msg); return; } say('Narration written'); D.key = null; loadDetail(); }).catch(function (er) { clear(msg).appendChild(msgBox('error', er.message)); });
    }
    var bar = h('div', { class: 'card sec deckai' }, h('strong', { text: 'Narration by the AI' }), field('Notes for the narrator (optional)', note),
      h('div', { class: 'row' }, empty ? btn('Write the ' + empty + ' empty slide' + (empty === 1 ? '' : 's') + ' with AI', 'primary', function () { ai('empty', 'Write narration'); }) : null,
        btn(empty ? 'Rewrite every slide with AI' : 'Rewrite every slide with AI', empty ? '' : 'primary', function () { ai('all', 'Rewrite all'); })), msg);
    box.appendChild(bar);
    cards.forEach(function (c, i) {
      var sc = (c.screens || [])[0]; if (!sc) return;
      var ta = h('textarea', { rows: '4', 'aria-label': 'Narration for slide ' + (i + 1) }), wc = h('span', { class: 'muted small' });
      ta.value = sc.narration || ''; var upd = function () { var n = wordCount(ta.value); wc.textContent = n + ' words, about ' + Math.round(n / 2.6) + ' seconds'; }; upd();
      ta.addEventListener('input', function () { sc.narration = ta.value; upd(); touch(); });
      var src = (c.slide_text || c.notes) ? h('details', { class: 'small' }, h('summary', { text: 'What is on the slide and in its notes' }), c.slide_text ? h('p', { class: 'muted', text: c.slide_text }) : null, c.notes ? h('p', null, h('strong', { text: 'Speaker notes: ' }), c.notes) : null) : null;
      var img = h('img', { src: capUrl(D.id, sc.capture_id) + '?v=' + encodeURIComponent(v.updated_at || ''), alt: 'Slide ' + (i + 1) + ': ' + (c.heading || ''), loading: 'lazy', class: 'deckthumb' });
      box.appendChild(h('div', { class: 'deckrow' }, h('a', { href: capUrl(D.id, sc.capture_id, true), target: '_blank', rel: 'noopener', title: 'Open the slide full size' }, img),
        h('div', { class: 'deckfields' }, h('div', { class: 'decktitle', text: (i + 1) + '. ' + (c.heading || 'Slide') }), ta, wc, src)));
    });
    var voices = (S.status && S.status.voices) || [];
    var vo = select(voices.map(function (x) { return { value: x.id, label: x.label + (x.ready ? '' : ' (not ready)'), disabled: !x.ready && x.id !== D.voiceSel }; }), D.voiceSel || v.voice);
    var vnp = voiceNamePicker(v.voice_name, v.voice_id); vnp.sync(vo.value); D.voiceNameSel = v.voice_name;
    vo.addEventListener('change', function () { D.voiceSel = vo.value; vnp.sync(vo.value); touch(); }); vnp.el.addEventListener('change', function () { D.voiceNameSel = vnp.get(); touch(); });
    box.appendChild(h('div', { class: 'grid2 foot-opts' }, h('div', null, field('Voice', vo), vnp.el)));
    var errs = h('div', { class: 'errslot' }), ss = h('span', { class: 'muted', role: 'status' }); D.el.saveState = ss;
    var save = btn('Save narration', 'primary', function () {
      save.disabled = true; clear(errs); ss.textContent = 'Saving...';
      T.title = D.video.title || T.title; var body = { topic: T, voice: vo.value }; Object.assign(body, vnp.body(vo.value));
      api('/videos/' + encodeURIComponent(D.id) + '/script', { method: 'PUT', body: body }).then(function () { D.dirty = false; D.key = null; ss.textContent = 'Saved'; say('Saved'); save.disabled = false; loadDetail(); })
        .catch(function (er) { save.disabled = false; ss.textContent = 'Not saved'; errs.appendChild(msgBox('error', er.message)); });
    });
    box.appendChild(errs); box.appendChild(h('div', { class: 'row save-row stickybar' }, save, ss)); Extras.versions(box);
    if (D.dirty) ss.textContent = 'Unsaved changes';
    updateEstimate();
  }
};
