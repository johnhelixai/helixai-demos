/* Narrate a presentation: upload a .pptx or paste a Google Slides link (on New video), then edit the narration slide by slide (on the video page). */
var Deck = {
  card: function (parent) {
    var file = h('input', { type: 'file', accept: '.pptx,.ppsx,.ppt,.odp', 'aria-label': 'PowerPoint file' }), url = h('input', { type: 'url', placeholder: 'https://docs.google.com/presentation/d/\u2026', 'aria-label': 'Google Slides link' });
    var title = h('input', { type: 'text', maxlength: '120', placeholder: 'Leave blank to use the file name' });
    var voices = (S.status && S.status.voices) || [], dv = (S.status && S.status.voice_default && S.status.voice_default.engine) || '';
    var vo = select(voices.map(function (x) { return { value: x.id, label: x.label + (x.ready ? '' : ' (not ready)'), disabled: !x.ready }; }), dv && voices.some(function (x) { return x.id === dv && x.ready; }) ? dv : (voices[0] || {}).id);
    var vnp = voiceNamePicker(null, null); vnp.sync(vo.value); vo.addEventListener('change', function () { vnp.sync(vo.value); });
    var msg = h('div', { 'aria-live': 'polite' }), go = btn('Read the presentation', 'primary', function () {
      clear(msg);
      var f = file.files && file.files[0], u = url.value.trim();
      if (!f && !u) { msg.appendChild(msgBox('error', 'Choose a PowerPoint file, or paste a Google Slides link.')); return; }
      go.disabled = true; go.textContent = 'Reading\u2026';
      var body = { title: title.value.trim(), voice: vo.value }; Object.assign(body, vnp.body(vo.value));
      var done = function () { return api('/videos/deck', { method: 'POST', body: body }).then(function (r) { say('Reading the presentation'); location.hash = '#video/' + encodeURIComponent(r.video.id); }); };
      var p = f ? new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { body.file_base64 = String(fr.result).split(',')[1] || ''; body.filename = f.name; ok(); }; fr.onerror = function () { no(new Error('Could not read that file')); }; fr.readAsDataURL(f); }) : Promise.resolve((body.url = u, 0));
      p.then(done).catch(function (er) { go.disabled = false; go.textContent = 'Read the presentation'; msg.appendChild(msgBox('error', er.message)); });
    });
    var box = h('div', { class: 'card form deckcard' }, h('h2', { text: 'Narrate a presentation' }),
      h('p', { class: 'muted', text: 'Already have the slides? Upload a PowerPoint file or give a Google Slides link. The studio shows each slide as it is and speaks over it, using your speaker notes or narration the AI writes. Reading the slides is free.' }),
      h('div', { class: 'row2' }, field('PowerPoint file (.pptx)', file), field('or a Google Slides link', url, 'The deck must be shared as "Anyone with the link". Otherwise download it as .pptx and upload that.')),
      h('div', { class: 'row2' }, field('Voice', vo), field('Title (optional)', title)), vnp.el, h('div', { class: 'row' }, go), msg);
    parent.appendChild(box); return box;
  },

  /* The video page for a presentation: one row per slide with its picture and its narration */
  build: function () {
    var v = D.video, T = D.topic, box = clear(D.el.script), cards = T.cards || [];
    box.appendChild(h('h2', { id: 'h-script', text: 'Slides and narration' }));
    var empty = cards.filter(function (c) { return !((c.screens || [])[0] || {}).narration || !((c.screens || [])[0] || {}).narration.trim(); }).length;
    box.appendChild(h('p', { class: 'muted', text: cards.length + ' slides. Edit what the narrator says over each one; the slide itself is shown exactly as it is in your file.' + (empty ? ' ' + empty + ' have no narration yet.' : '') }));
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
