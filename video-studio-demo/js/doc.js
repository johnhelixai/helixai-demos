/* From a document: upload a PDF (read free), set the levers, the AI builds an editable deck (.pptx) in the brand kit; after review it is
   narrated like any presentation. On the video page: download the .pptx, put back an edited one, or change the levers and rebuild. */
var Doc = {
  OPTS: {
    use: ['Presented live', 'Sent as a pre-read', 'Shared on social'],
    lead: ['Let the AI choose', 'The problem', 'The solution', 'The key numbers', 'The story in order'],
    tone: ['Confident and corporate', 'Bold and provocative', 'Analytical and measured', 'Warm and human'],
    mood: ['Dark title and close, light content', 'Dark throughout', 'Light throughout'],
    imagery: ['Big numbers', 'Simple charts', 'Shapes only'],
    pictures: ['Pictures from the content and drawn graphics', 'Pictures from the content only', 'Drawn graphics only', 'No pictures'],
    format: ['PowerPoint (.pptx)', 'Google Slides']
  },
  RANGES: { slides: [3, 15, 6], density: [1, 5, 2], data: [1, 5, 3], notes: [0, 3, 2], energy: [1, 5, 3] },
  NAMES: {
    density: ['One line', 'Sparse', 'Balanced', 'Detailed', 'Dense'], data: ['Story only', 'Light', 'Balanced', 'Data-led', 'Every number'],
    notes: ['None', 'Short prompts', 'Talking points', 'Full script'], energy: ['Quiet', 'Clean', 'Polished', 'Vivid', 'Showstopper']
  },
  /* What each lever does: a line about the lever, and a line for the choice made (shown under it and updated as it changes) */
  HELP: {
    audience: ['Who will watch. The AI pitches the words and examples at them. Left empty, it works out the audience from the content.'],
    goal: ['What the deck should achieve. It shapes the storyline and the closing slide. Left empty, the AI infers it.'],
    use: ['How people will meet the slides.', { 'Presented live': 'Short slide text; the detail goes into the narration and speaker notes.', 'Sent as a pre-read': 'Slides carry more of the detail themselves, since no one is there to present them.', 'Shared on social': 'Punchy slides that each make sense on their own.' }],
    lead: ['What the deck opens with.', { 'Let the AI choose': 'The AI picks the strongest opening for this content.', 'The problem': 'Opens on the problem, then gives the answer.', 'The solution': 'Opens on the answer, then shows why it matters.', 'The key numbers': 'Opens on the headline figures.', 'The story in order': 'Follows the content from start to finish.' }],
    slides: ['Exactly this many slides: the deck is sent back if the AI writes more or fewer. More slides make a longer video.'],
    density: ['How many words go on each slide. More text also means smaller type, so it still fits.', ['A single line per slide; the rest is spoken.', 'A headline and a few short points.', 'Headline plus fuller points.', 'More detail, for slides that are read as well as heard.', 'As much as fits. Best for a pre-read.']],
    data: ['How much the deck leans on figures. Every number on a slide must appear in your content, or the deck is sent back.', ['Few or no figures; the argument carries it.', 'Only the most telling figure or two.', 'Figures where they make the point.', 'Built around the figures.', 'Uses every useful figure in the content.']],
    notes: ['What goes in the speaker notes of the .pptx, for a presenter. The video narration is written separately either way.', ['No speaker notes.', 'A short prompt per slide.', 'Bullet talking points per slide.', 'A word-for-word script per slide.']],
    tone: ['The voice of the slide text and the narration.', { 'Confident and corporate': 'Assured, polished, plain business language.', 'Bold and provocative': 'Strong claims and sharp contrasts to get attention.', 'Analytical and measured': 'Careful, evidence first, no hype.', 'Warm and human': 'Personal and plain, centred on people.' }],
    energy: ['How much decoration the studio draws on the slides (the AI does not choose this).', ['Plain slides, no accent bar.', 'A thin accent bar down the left edge.', 'Accent bar, plus a coloured band on the title slide.', 'A thicker accent bar; big statements go on dark slides.', 'As Vivid, plus a large tinted circle on light slides.']],
    mood: ['Which slides are dark and which are light, in the brand kit\'s colours. With a kit cover, the title slide is the cover.', { 'Dark title and close, light content': 'Title and closing slides dark, everything between light.', 'Dark throughout': 'Every slide dark.', 'Light throughout': 'Every slide light.' }],
    imagery: ['How figures and ideas are shown in the slide text.', { 'Big numbers': 'Large figures and short statements. No charts.', 'Simple charts': 'Allows bar and line charts, drawn from figures in your content.', 'Shapes only': 'Text and simple shapes only. No charts.' }],
    pictures: ['A picture in a panel beside the text, on about half of the middle slides. The title and closing slides have none.', { 'Pictures from the content and drawn graphics': 'Photos and pictures that came with your PDF or web page where they fit; a simple drawn illustration of the idea on others. The graphics are drawn in your brand colours, with no words or numbers in them.', 'Pictures from the content only': 'Only pictures that came with your content. Slides without a fitting picture have none.', 'Drawn graphics only': 'Simple illustrations of each idea, drawn in your brand colours. Pictures from the content are not used.', 'No pictures': 'Text, figures and shapes only, as before.' }],
    format: ['Both give an editable .pptx in your brand kit.', { 'PowerPoint (.pptx)': 'Download it, edit in PowerPoint if you like, and upload the saved file to use your edits.', 'Google Slides': 'Upload the .pptx to Google Drive, open it with Google Slides, share it as "Anyone with the link" and paste the link back to use your edits.' }],
    cta: ['What the viewer should do next. The closing slide and the narration end on it. Left empty, the AI uses what the content asks for.'],
    extra: ['Any other instruction, in your own words. The levers above still apply.']
  },
  helpOf: function (k, v) {
    var x = Doc.HELP[k]; if (!x) return '';
    var about = x[0], d = x[1], one = !d ? '' : Array.isArray(d) ? d[v - Doc.RANGES[k][0]] : d[v];
    return one ? about + ' ' + (Array.isArray(d) ? Doc.nameOf(k, v) + ': ' : '') + one : about;
  },
  nameOf: function (k, v) { return k === 'slides' ? v + ' slides' : Doc.NAMES[k][v - Doc.RANGES[k][0]]; },
  defaults: function () {
    var d = { audience: '', goal: '', cta: '', extra: '' };
    Object.keys(Doc.OPTS).forEach(function (k) { d[k] = Doc.OPTS[k][0]; });
    Object.keys(Doc.RANGES).forEach(function (k) { d[k] = Doc.RANGES[k][2]; });
    return d;
  },
  sentence: function (L) {
    return 'A ' + L.slides + '-slide deck' + (L.audience ? ' for ' + L.audience : '') + ', ' + L.use.toLowerCase() + ', in a ' + L.tone.toLowerCase() + ' voice' +
      (L.goal ? ', built to ' + L.goal.charAt(0).toLowerCase() + L.goal.slice(1) : '') + '. ' + Doc.nameOf('density', L.density) + ' text, ' + Doc.nameOf('data', L.data).toLowerCase() + ' on data, ' + L.imagery.toLowerCase() + (L.pictures && L.pictures !== 'No pictures' ? ', with ' + L.pictures.toLowerCase().replace('pictures from the content', 'pictures from your content') : '') + '.';
  },
  /* The levers, grouped like the Deck Lever Console. Returns {el, get(), onChange(fn)} */
  levers: function (initial) {
    var L = Object.assign(Doc.defaults(), initial || {}), subs = [], els = {}, F = {};
    function changed() { subs.forEach(function (f) { f(L); }); }
    function pick(k, label, hint) {
      var s = select(Doc.OPTS[k].map(function (o) { return { value: o, label: o }; }), L[k]); els[k] = s;
      var f = field(label, s, Doc.helpOf(k, L[k]) || hint), hn = f.querySelector('.hint');
      s.addEventListener('change', function () { L[k] = s.value; if (hn) hn.textContent = Doc.helpOf(k, L[k]) || hint; changed(); });
      F[k] = f; return f;
    }
    function range(k, label) {
      var r = Doc.RANGES[k], inp = h('input', { type: 'range', min: String(r[0]), max: String(r[1]), step: '1', value: String(L[k]) }), val = h('span', { class: 'levval', text: Doc.nameOf(k, L[k]) });
      var f = field(label, inp, Doc.helpOf(k, L[k])), hn = f.querySelector('.hint');
      inp.addEventListener('input', function () { L[k] = +inp.value; val.textContent = Doc.nameOf(k, L[k]); if (hn) hn.textContent = Doc.helpOf(k, L[k]); changed(); }); els[k] = inp;
      f.querySelector('label').appendChild(val); F[k] = f; return f;
    }
    function text(k, label, ph, max) {
      var t = h('input', { type: 'text', maxlength: String(max), placeholder: ph, value: L[k] }); els[k] = t;
      t.addEventListener('input', function () { L[k] = t.value; changed(); }); return (F[k] = field(label, t, Doc.helpOf(k)));
    }
    var extra = h('textarea', { rows: '2', maxlength: '600', placeholder: 'Optional: anything else, for example "keep the chief executive\'s quote" or "no jargon"' }); extra.value = L.extra || '';
    extra.addEventListener('input', function () { L.extra = extra.value; changed(); });
    var group = function (title) { var g = h('fieldset', { class: 'levg' }, h('legend', { text: title })), grid = h('div', { class: 'levgrid' }); for (var i = 1; i < arguments.length; i++) grid.appendChild(arguments[i]); g.appendChild(grid); return g; };
    var el = h('div', { class: 'levers' },
      group('Purpose and audience', text('audience', 'Audience', 'For example: hospital executives', 200), text('goal', 'Goal', 'For example: drive webinar registrations', 200), pick('use', 'How it is used'), pick('lead', 'Lead with')),
      group('Content', range('slides', 'Number of slides'), range('density', 'Text per slide'), range('data', 'Data emphasis'), range('notes', 'Speaker notes in the file')),
      group('Tone and look', pick('tone', 'Tone'), range('energy', 'Visual energy'), pick('mood', 'Colour mood'), pick('imagery', 'Imagery'), pick('pictures', 'Pictures')),
      group('Output', pick('format', 'Format'), text('cta', 'Call to action', 'For example: Register for the webinar', 160)),
      (F.extra = field('Anything else for the AI (optional)', extra, Doc.helpOf('extra'))));
    function set(k, v) { var e = els[k]; if (!e || v == null) return; e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input')); }
    return { el: el, fields: F, set: set, els: els, get: function () { return Object.assign({}, L, { extra: (L.extra || '').trim(), audience: (L.audience || '').trim(), goal: (L.goal || '').trim(), cta: (L.cta || '').trim() }); }, onChange: function (f) { subs.push(f); } };
  },
  readFile: function (f) {
    return new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result).split(',')[1] || ''); }; fr.onerror = function () { no(new Error('Could not read that file')); }; fr.readAsDataURL(f); });
  },
  /* New video > From a document */
  /* New video > Explain a document (a PDF or web page): a wizard, one step at a time.
     1 Content (read the PDF or page)  2 Audience  3 Slides  4 Look  5 Build (summary, voice, cost) */
  STEPS: [['content', 'Content'], ['audience', 'Audience'], ['slides', 'Slides'], ['look', 'Look'], ['build', 'Build']],
  card: function (parent) {
    var W = { at: 0, doc: null, est: null, lv: null, done: 0 }, panels = {}, stepBar = h('ol', { class: 'wizsteps', 'aria-label': 'Steps' }), body = h('div', { class: 'wizbody' }), srcLine = h('p', { class: 'wizsrc small', hidden: 'hidden' });
    function go(i) {
      if (i > W.done) return; W.at = i;
      Doc.STEPS.forEach(function (st, j) { if (panels[st[0]]) panels[st[0]].hidden = j !== i; });
      srcLine.hidden = !W.doc || i === 0;
      clear(stepBar); Doc.STEPS.forEach(function (st, j) {
        var state = j === i ? 'now' : j <= W.done ? 'done' : 'todo';
        var b = h('button', { type: 'button', class: 'wizstep ' + state, 'aria-current': j === i ? 'step' : null, disabled: j > W.done ? '' : null }, h('span', { class: 'wiznum', text: String(j + 1) }), h('span', { text: st[1] }));
        b.addEventListener('click', function () { go(j); }); stepBar.appendChild(h('li', null, b));
      });
      var p = panels[Doc.STEPS[i][0]], first = p && p.querySelector('input:not([type=hidden]):not([type=range]),select,textarea,button');
      if (p && W.started) { box.scrollIntoView({ block: 'start', behavior: 'smooth' }); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 50); }
      W.started = true;
    }
    function nav(i, nextLabel, onNext) {
      var row = h('div', { class: 'row wiznav' });
      if (i > 0) row.appendChild(btn('Back', '', function () { go(i - 1); }));
      if (nextLabel) row.appendChild(btn(nextLabel, 'primary', function () { if (onNext && onNext() === false) return; W.done = Math.max(W.done, i + 1); go(i + 1); }));
      return row;
    }
    function panel(key, title, intro) { var p = h('section', { class: 'wizpanel', 'aria-label': title }, h('h3', { text: title }), intro ? h('p', { class: 'muted small', text: intro }) : null); panels[key] = p; body.appendChild(p); return p; }

    /* 1. Content */
    var file = h('input', { type: 'file', accept: '.pdf,application/pdf', 'aria-label': 'PDF document' }), url = h('input', { type: 'url', placeholder: 'https://www.example.com/newsroom/press-release', 'aria-label': 'Web page address' }), msg = h('div', { 'aria-live': 'polite' }), readOk = h('div');
    function readDone(r) {
      read.disabled = false; read.textContent = 'Read different content';
      W.doc = r.doc; W.est = r.estimate; build();
      var d = r.doc, imgs = d.images || [];
      clear(srcLine).appendChild(h('span', { class: 'muted', text: 'From: ' })); srcLine.appendChild(h('strong', { text: d.kind === 'web' ? d.title + ' (' + d.site + ')' : d.filename }));
      srcLine.appendChild(document.createTextNode(' · ')); var ch = h('button', { type: 'button', class: 'linkbtn', text: 'Change' }); ch.addEventListener('click', function () { go(0); }); srcLine.appendChild(ch);
      clear(readOk).appendChild(msgBox('ok', d.kind === 'web' ? 'Read "' + d.title + '" (' + d.site + '): ' + d.words.toLocaleString() + ' words.' + (d.truncated ? ' It is long, so only the first part goes to the AI.' : '') : 'Read ' + d.filename + ': ' + d.pages + ' page' + (d.pages === 1 ? '' : 's') + ', ' + d.words.toLocaleString() + ' words.' + (d.truncated ? ' It is long, so only the first part goes to the AI.' : '')));
      readOk.appendChild(h('p', { class: 'small muted', text: imgs.length ? 'It has ' + imgs.length + ' picture' + (imgs.length === 1 ? '' : 's') + ' the AI can put on slides where they fit (set this under Look > Pictures):' : 'It has no pictures the AI can use, so any slide pictures will be drawn graphics (set this under Look > Pictures).' }));
      if (imgs.length) { var strip = h('div', { class: 'docimgs' }); imgs.forEach(function (x) { strip.appendChild(h('img', { src: '/api/docs/' + encodeURIComponent(d.id) + '/images/' + x.id + '.thumb.jpg', alt: x.alt || 'Picture ' + x.id.slice(3) + ' from the content', loading: 'lazy' })); }); readOk.appendChild(strip); }
      W.done = Math.max(W.done, 1); say('Content read'); go(1);
      if (sugOn.checked) W.suggest(sugMax);
    }
    var read = btn('Read the content', 'primary', function () {
      clear(msg); var f = file.files && file.files[0], u = url.value.trim();
      if (f && u) { msg.appendChild(msgBox('error', 'Choose a PDF or give a web address, not both.')); return; }
      if (!f && !u) { msg.appendChild(msgBox('error', 'Choose a PDF file, or switch to Web page and paste its address.')); return; }
      var fail = function (er) { read.disabled = false; read.textContent = 'Read the content'; msg.appendChild(msgBox('error', er.message)); };
      if (u) {
        if (!/^https?:\/\//i.test(u)) { msg.appendChild(msgBox('error', 'Paste the full address, starting with https://')); return; }
        read.disabled = true; read.textContent = 'Reading the page…';
        api('/docs/read', { method: 'POST', body: { url: u, slides: 6 } }).then(readDone).catch(fail); return;
      }
      if (f.size > 60 * 1024 * 1024) { msg.appendChild(msgBox('error', 'That file is larger than 60 MB.')); return; }
      read.disabled = true; read.textContent = 'Reading…';
      Doc.readFile(f).then(function (b64) { return api('/docs/read', { method: 'POST', body: { file_base64: b64, filename: f.name, slides: 6 } }); }).then(readDone).catch(fail);
    });
    var p1 = panel('content', 'Which document?', 'A PDF or a public web page, such as a press release, report or white paper. The AI builds a narrated deck that explains it. Reading it is free.');
    p1.appendChild(oneOf('Where the content comes from', [{ key: 'pdf', label: 'PDF file', input: file, field: field('PDF document', file, 'Up to 60 MB; the first 80 pages are read. A scanned PDF needs text recognition first.') },
      { key: 'web', label: 'Web page', input: url, field: field('Web page address', url, 'The main text is read; menus and cookie notices are left out.') }]).el);
    var sugOn = h('input', { type: 'checkbox', checked: 'checked' }), sugCost = h('span', { class: 'muted' }), sugMax = 0;
    api('/docs/suggest-estimate?chars=24000').then(function (r) { sugMax = r.estimate.total_high; sugCost.textContent = ' (about ' + moneyRange(r.estimate.total_low, r.estimate.total_high) + ')'; }).catch(function () {});
    p1.appendChild(h('label', { class: 'inl sugopt' }, sugOn, ' Then let the AI suggest who it is for, the goal and the call to action', sugCost));
    p1.appendChild(h('div', { class: 'row' }, read)); p1.appendChild(msg); p1.appendChild(readOk);
    var next1 = nav(0, 'Next: audience'); next1.hidden = true; p1.appendChild(next1);

    /* 2-5 are built once the content is read (the levers start fresh for each new content) */
    var rest = h('div'); body.appendChild(rest);
    function build() {
      next1.hidden = false; clear(rest); ['audience', 'slides', 'look', 'build'].forEach(function (k) { delete panels[k]; });
      var lv = W.lv = Doc.levers({}), F = lv.fields;
      var p2 = panel('audience', 'Who is it for, and what should it do?', 'Leave anything blank and the AI works it out from the content.');
      var sugMsg = h('div', { class: 'sugmsg', 'aria-live': 'polite' }), sugSeq = 0;
      var sugBtn = btn('Suggest from the content', 'small', function () {
        clear(sugMsg); api('/docs/suggest-estimate?chars=' + (W.doc.chars || 20000)).then(function (r) {
          return withCost(r.estimate, { title: 'Suggest from the content?', yes: 'Suggest' }, function (c) { return run(c ? r.estimate.total_high : 0); });
        }).catch(function (er) { clear(sugMsg).appendChild(msgBox('error', er.message)); });
      });
      function run(confirm) {
        var seq = ++sugSeq, before = lv.get(), D = Doc.defaults(); sugBtn.disabled = true;
        clear(sugMsg).appendChild(h('p', { class: 'muted small', text: 'The AI is reading the content to suggest these… You can start typing; anything you change is kept.' }));
        return api('/docs/' + encodeURIComponent(W.doc.id) + '/suggest', { method: 'POST', body: { confirm_cost: confirm || true } }).then(function (r) {
          sugBtn.disabled = false; if (seq !== sugSeq || W.lv !== lv) return r;
          var x = r.suggestion, now = lv.get(), filled = [];
          ['audience', 'goal', 'cta'].forEach(function (k) { if (x[k] && now[k] === before[k] && (!now[k] || W.sugFilled)) { lv.set(k, x[k]); filled.push(k); } });
          ['use', 'lead'].forEach(function (k) { if (x[k] && now[k] === before[k] && (now[k] === D[k] || W.sugFilled)) { lv.set(k, x[k]); filled.push(k); } });
          W.sugFilled = true;
          clear(sugMsg).appendChild(msgBox('ok', 'Suggested from the content' + (x.why ? ': ' + x.why : '.') + ' Change anything that is not right.'));
          return r;
        }).catch(function (er) { sugBtn.disabled = false; if (seq === sugSeq) clear(sugMsg).appendChild(msgBox('warn', 'No suggestion this time (' + er.message + '). Fill these in yourself, or leave them blank.')); });
      }
      W.suggest = function (max) { run(max || true); };
      p2.appendChild(sugMsg);
      p2.appendChild(h('div', { class: 'levgrid' }, F.audience, F.goal, F.use, F.lead)); p2.appendChild(F.cta); var n2 = nav(1, 'Next: slides'); n2.appendChild(h('span', { class: 'grow' })); n2.appendChild(sugBtn); p2.appendChild(n2); rest.appendChild(p2);
      var p3 = panel('slides', 'How much goes on the slides?', null);
      p3.appendChild(h('div', { class: 'levgrid' }, F.slides, F.density, F.data, F.notes)); p3.appendChild(nav(2, 'Next: look')); rest.appendChild(p3);
      var kitPick = kitPicker('Brand kit', 'The logo, colours and cover for the deck and the video.');
      var p4 = panel('look', 'How should it look and sound?', null);
      p4.appendChild(kitPick.el); p4.appendChild(h('div', { class: 'levgrid' }, F.tone, F.energy, F.mood, F.imagery, F.pictures)); p4.appendChild(nav(3, 'Next: review and build')); rest.appendChild(p4);

      /* 5. Build: what will be made, the last details, the cost */
      var sum = h('p', { class: 'docsum' }), estSlot = h('div'), bmsg = h('div', { 'aria-live': 'polite' }), timer = null;
      var title = h('input', { type: 'text', maxlength: '120', placeholder: 'Leave blank and the AI names the deck' });
      var voices = (S.status && S.status.voices) || [], dv = (S.status && S.status.voice_default && S.status.voice_default.engine) || '';
      var vo = select(voices.map(function (x) { return { value: x.id, label: x.label + (x.ready ? '' : ' (not ready)'), disabled: !x.ready }; }), dv && voices.some(function (x) { return x.id === dv && x.ready; }) ? dv : (voices[0] || {}).id);
      var vnp = voiceNamePicker(null, null); vnp.sync(vo.value); vo.addEventListener('change', function () { vnp.sync(vo.value); });
      function showEst() { clear(estSlot).appendChild(costPanel(W.est, 'Estimated cost to build the deck')); }
      function refresh(L) {
        sum.textContent = Doc.sentence(L) + (kitPick.value() ? '' : '');
        clearTimeout(timer); timer = setTimeout(function () { api('/docs/' + encodeURIComponent(W.doc.id) + '/estimate?slides=' + L.slides + '&pictures=' + encodeURIComponent(L.pictures)).then(function (r) { W.est = r.estimate; showEst(); }).catch(function () {}); }, 300);
      }
      lv.onChange(refresh); refresh(lv.get()); showEst();
      var goBtn = btn('Build the deck', 'primary', function () {
        clear(bmsg); var L = lv.get(); goBtn.disabled = true;
        withCost(W.est, { title: 'Build the deck with the AI?', yes: 'Build the deck' }, function (c) {
          var b = { doc_id: W.doc.id, levers: L, title: title.value.trim(), voice: vo.value, confirm_cost: !!c }; Object.assign(b, vnp.body(vo.value)); if (kitPick.value()) b.brand_kit = kitPick.value();
          return api('/videos/doc', { method: 'POST', body: b });
        }).then(function (r) { goBtn.disabled = false; if (!r || r.cancelled) return; say('Building the deck'); location.hash = '#video/' + encodeURIComponent(r.video.id); })
          .catch(function (er) { goBtn.disabled = false; bmsg.appendChild(msgBox('error', er.message)); });
      });
      var p5 = panel('build', 'Review and build', 'The AI writes the slides, speaker notes and narration, and the studio draws an editable .pptx. You review it before the video is made.');
      p5.appendChild(h('div', { class: 'card sec docsumcard' }, h('strong', { text: 'What you will get' }), sum));
      p5.appendChild(h('div', { class: 'row2' }, field('Title (optional)', title), field('Voice for the video', vo))); p5.appendChild(vnp.el);
      p5.appendChild(h('div', { class: 'levgrid' }, F.format)); p5.appendChild(F.extra);
      p5.appendChild(estSlot);
      var r5 = nav(4, null); r5.appendChild(goBtn); p5.appendChild(r5); p5.appendChild(bmsg); rest.appendChild(p5);
      W.done = 1;
    }
    var box = h('div', { class: 'card form doccard wizard' }, h('h2', { text: 'Explain a document' }), stepBar, srcLine, body);
    parent.appendChild(box); go(0); return box;
  },
  /* On a deck's video page: the .pptx, putting back an edited deck, and rebuilding from the document */
  bar: function (box, v) {
    var src = v.source || {}, fromDoc = src.kind === 'document', id = encodeURIComponent(v.id), L = src.levers || null;
    var card = h('div', { class: 'card sec deckfile' }, h('strong', { text: fromDoc ? 'The deck' : 'The presentation file' }));
    if (fromDoc && src.url) card.appendChild(h('p', { class: 'small muted' }, 'Built by the AI from the web page ', h('a', { href: src.url, target: '_blank', rel: 'noopener noreferrer', text: src.filename }), (L ? ': ' + Doc.sentence(L) : '.') + (src.edited_at ? ' Since replaced with your edited deck (' + (src.edited_from || 'a file') + ').' : '')));
    else if (fromDoc) card.appendChild(h('p', { class: 'small muted', text: 'Built by the AI from ' + src.filename + ' (' + src.pages + ' page' + (src.pages === 1 ? '' : 's') + ')' + (L ? ': ' + Doc.sentence(L) : '.') + (src.edited_at ? ' Since replaced with your edited deck (' + (src.edited_from || 'a file') + ').' : '') }));
    var row = h('div', { class: 'row' });
    if (src.deck_file) row.appendChild(h('a', { class: 'btn primary', href: '/api/videos/' + id + '/deck/pptx', download: '', text: 'Download the deck (.pptx)' }));
    card.appendChild(row);
    if (src.deck_file && (src.levers || {}).format === 'Google Slides') card.appendChild(h('p', { class: 'small', text: 'You chose Google Slides: upload the .pptx to Google Drive, right-click it and choose Open with > Google Slides. Edit there, share it as "Anyone with the link", and paste the link in "Put back an edited deck" below.' }));
    else if (src.deck_file) card.appendChild(h('p', { class: 'small muted', text: 'To edit it in Google Slides: upload the .pptx to Google Drive and open it with Google Slides. When you are done, share it as "Anyone with the link" and paste the link below. To edit it in PowerPoint, upload the saved file below.' }));
    var file = h('input', { type: 'file', accept: '.pptx,.ppsx,.ppt,.odp', 'aria-label': 'Edited PowerPoint file' }), url = h('input', { type: 'url', placeholder: 'https://docs.google.com/presentation/d/…', 'aria-label': 'Google Slides link' }), msg = h('div', { 'aria-live': 'polite' });
    var put = btn('Put back the edited deck', '', function () {
      clear(msg); var f = file.files && file.files[0], u = url.value.trim();
      if (D.dirty) { msg.appendChild(msgBox('warn', 'Save your narration changes first.')); return; }
      if (!f && !u) { msg.appendChild(msgBox('error', 'Choose the edited PowerPoint file, or switch to Google Slides link and paste it.')); return; }
      put.disabled = true; put.textContent = 'Reading the slides…';
      (f ? Doc.readFile(f).then(function (b) { return { file_base64: b, filename: f.name }; }) : Promise.resolve({ url: u }))
        .then(function (body) { return api('/videos/' + id + '/deck/replace', { method: 'POST', body: body }); })
        .then(function (r) { say(r.kept_narration ? 'Edited deck in; narration kept' : 'Edited deck in'); D.key = null; loadDetail(); })
        .catch(function (er) { put.disabled = false; put.textContent = 'Put back the edited deck'; msg.appendChild(msgBox('error', er.message)); });
    });
    card.appendChild(h('details', { class: 'small' }, h('summary', { text: 'Put back an edited deck' }),
      oneOf('Where the edited deck comes from', [{ key: 'file', label: 'PowerPoint file', input: file, field: field('Edited PowerPoint file', file) }, { key: 'link', label: 'Google Slides link', input: url, field: field('Google Slides link', url, 'Shared as "Anyone with the link".') }], (v.source || {}).levers && v.source.levers.format === 'Google Slides' ? 'link' : 'file').el,
      h('p', { class: 'muted small', text: 'The slides are read again. If the number of slides is the same, each slide keeps its narration.' }), h('div', { class: 'row' }, put), msg));
    if (fromDoc) {
      var lv = Doc.levers(L || {}), estSlot = h('div'), rmsg = h('div', { 'aria-live': 'polite' }), est = null, timer = null;
      var getEst = function (n) { clearTimeout(timer); timer = setTimeout(function () { api('/videos/' + id + '/deck/estimate-build?slides=' + n + '&pictures=' + encodeURIComponent(lv.get().pictures)).then(function (r) { est = r.estimate; clear(estSlot).appendChild(costPanel(est, 'Estimated cost to rebuild')); }).catch(function (er) { clear(estSlot).appendChild(msgBox('warn', er.message)); }); }, 300); };
      lv.onChange(function (x) { getEst(x.slides); });
      var det = h('details', { class: 'small' }, h('summary', { text: 'Change the levers and rebuild' }), h('p', { class: 'muted small', text: 'The AI builds the deck again from the same content. The slides and narration you have now are kept as a version you can restore.' }), lv.el, estSlot);
      det.addEventListener('toggle', function () { if (det.open && !est) getEst(lv.get().slides); });
      var rb = btn('Rebuild the deck', 'primary', function () {
        clear(rmsg); if (D.dirty) { rmsg.appendChild(msgBox('warn', 'Save your narration changes first.')); return; }
        if (!est) { rmsg.appendChild(msgBox('warn', 'Wait for the estimate, then try again.')); return; }
        rb.disabled = true;
        withCost(est, { title: 'Rebuild the deck with the AI?', yes: 'Rebuild' }, function (c) { return api('/videos/' + id + '/deck/rebuild', { method: 'POST', body: { levers: lv.get(), confirm_cost: !!c } }); })
          .then(function (r) { rb.disabled = false; if (!r || r.cancelled) return; say('Rebuilding the deck'); D.key = null; loadDetail(); })
          .catch(function (er) { rb.disabled = false; rmsg.appendChild(msgBox('error', er.message)); });
      });
      det.appendChild(h('div', { class: 'row' }, rb)); det.appendChild(rmsg); card.appendChild(det);
    }
    box.appendChild(card);
  }
};
