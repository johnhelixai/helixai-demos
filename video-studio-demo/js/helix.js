'use strict';
/* AI Video Production Studio: cost estimates and confirmation, the Brand & slides page, and the rates editor. */

/* ---------- money and estimates ---------- */
function dollars(n) { n = +n || 0; return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2); }   // a balance: never says Free
function money(n) { n = +n || 0; if (n <= 0) return 'Free'; if (n < 0.01) return 'under $0.01'; return '$' + n.toFixed(2); }
function moneyRange(lo, hi) { lo = +lo || 0; hi = +hi || 0; if (hi <= 0) return 'Free'; if (lo >= hi - 0.004) return money(hi); return (lo <= 0 ? '$0.00' : money(lo)) + ' to ' + money(hi); }
var VOICE_NAME = { piper: 'Piper', openai: 'OpenAI', elevenlabs: 'ElevenLabs', placeholder: 'Placeholder tone' };
function modelName(id) { var m = ((S.status && S.status.models) || []).filter(function (x) { return x.id === id; })[0]; return m ? m.label : id; }

/* A table of what a step will cost. est comes from /api/estimate or /api/videos/:id/estimate. */
function costTable(est) {
  var t = h('table', { class: 'costtable' }), body = h('tbody');
  function row(label, detail, lo, hi, cls) {
    body.appendChild(h('tr', { class: cls || '' }, h('th', { scope: 'row' }, h('span', { text: label }), detail ? h('small', { text: detail }) : null), h('td', { text: moneyRange(lo, hi) })));
  }
  if (est.stage === 'plan') {
    var c = est.claude || {};
    if (c.camera_operator && c.camera_operator.high > 0) row('Claude: camera operator', modelName(c.camera_operator.model) + ' walks through the app and reads each screen', c.camera_operator.low, c.camera_operator.high);
    if (c.script_writer) row('Claude: script writer', modelName(c.script_writer.model) + ' writes the cards and narration from ' + c.screens + ' screens', c.script_writer.low, c.script_writer.high);
    row('Voice-over', VOICE_NAME[est.voice_engine] + (est.voice_estimate > 0 ? ' (approximate; priced exactly from the script before rendering)' : ''), est.voice_estimate, est.voice_estimate);
  } else if (est.stage === 'rewrite' || est.stage === 'add-slide' || est.stage === 'brief-check' || est.stage === 'deck-narration' || est.stage === 'deck-build') {
    var cw = est.claude || {};
    if (est.stage === 'rewrite') row('Claude: script writer', modelName((cw.script_writer || {}).model) + ' rewrites this one card', est.total_low, est.total_high);
    else if (est.stage === 'brief-check') row('Claude: checks your brief against the app', 'One quick read. Nothing is recorded.', est.total_low, est.total_high);
    else if (est.stage === 'deck-build') row('Claude: deck builder', modelName((cw.script_writer || {}).model) + ' reads the content and writes ' + (est.slides || '') + ' slides, speaker notes and narration', est.total_low, est.total_high);
    else if (est.stage === 'deck-narration') row('Claude: writes the narration', modelName((cw.script_writer || {}).model) + ' reads the slides and writes what is said over each', est.total_low, est.total_high);
    else row('Claude: finds the screen and writes the slide', 'Opens the app, finds the screen, captures it, then drafts the slide', est.total_low, est.total_high);
  } else {
    row('Voice-over', VOICE_NAME[est.voice_engine] + ', about ' + (est.characters || 0).toLocaleString() + ' characters (' + (est.minutes || 0).toFixed(1) + ' min of speech)', est.voice, est.voice);
    row('Rendering', 'Runs on this computer', 0, 0);
  }
  body.appendChild(h('tr', { class: 'total' }, h('th', { scope: 'row', text: 'Estimated total' }), h('td', { text: moneyRange(est.total_low, est.total_high) })));
  t.appendChild(body); return t;
}
// A warning when a step is expected to cost more than the set amount ($5 unless changed in Settings > Costs), or more than the Claude balance left
function costWarn(est) {
  var b = (S.status && S.status.balance) || {}, over = b.warn_over != null ? b.warn_over : 5, hi = est.total_high || 0;
  var claudeHi = est.claude_high != null ? est.claude_high : hi, lines = [];
  if (b.out_of_credit) lines.push('Anthropic has reported that your Claude credit has run out, so this will fail until credit is added.');
  else if (b.set && claudeHi > b.balance) lines.push('This could use more than the Claude balance you have left (about ' + dollars(b.balance) + '). It may stop part way through.');
  if (over > 0 && hi > over) lines.push('This could cost more than ' + money(over) + ' (up to ' + money(hi) + '). A shorter video, or a cheaper model on the Prompts tab or under "AI model that drives the app", costs less.');
  if (!lines.length) return null;
  return h('div', { class: 'msg warn', role: 'alert' }, lines.map(function (t) { return h('p', { text: t }); }));
}
function costPanel(est, title) {
  var box = h('div', { class: 'coststrip', role: 'group', 'aria-label': title || 'Estimated cost' });
  box.appendChild(h('div', { class: 'cost-h' }, h('strong', { text: title || 'Estimated cost' }), h('span', { class: 'muted small', text: Extras.ratesAge(est.rates_as_of) })));
  box.appendChild(costTable(est));
  var cw = costWarn(est); if (cw) box.appendChild(cw);
  if (est.note) box.appendChild(h('p', { class: 'muted small cost-note', text: est.note }));
  return box;
}

/* Ask before anything that spends money. Resolves true to go ahead; free steps go ahead without asking. */
function confirmCost(est, o) {
  o = o || {};
  if (!(est.total_high > 0)) return Promise.resolve(true);
  return new Promise(function (resolve) {
    var root = document.getElementById('lightbox-root'); clear(root);
    var go = h('button', { class: 'btn primary', type: 'button', text: (o.yes || 'Continue') + ' (up to ' + money(est.total_high) + ')' });
    var no = h('button', { class: 'btn', type: 'button', text: 'Cancel' });
    var box = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Confirm cost' },
      h('div', { class: 'lb-in dlg' },
        h('h2', { text: o.title || 'This will use paid services' }),
        h('p', { text: o.lead || 'Here is what it is expected to cost before it starts. Nothing is charged if you cancel.' }),
        costTable(est),
        costWarn(est),
        est.note ? h('p', { class: 'muted small', text: est.note }) : null,
        h('p', { class: 'muted small', text: 'Estimates use list prices as of ' + (est.rates_as_of || 'today') + '. The real cost is shown on the video when it finishes. You can correct the rates in Settings.' }),
        h('div', { class: 'row end' }, no, go)));
    function shut(v) { document.removeEventListener('keydown', onKey, true); clear(root); resolve(v); }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(false); }
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === go ? no : go).focus(); }
    }
    go.addEventListener('click', function () { shut(true); }); no.addEventListener('click', function () { shut(false); });
    document.addEventListener('keydown', onKey, true);
    root.appendChild(box); go.focus();
  });
}
/* The server also refuses to start paid work unless told the cost was confirmed; if its estimate differs, ask again. */
function withCost(est, o, send) {
  return confirmCost(est, o).then(function (ok) {
    if (!ok) return { cancelled: true };
    return send(true).catch(function (er) {
      if (er.data && er.data.code === 'cost_confirmation' && er.data.estimate) return confirmCost(er.data.estimate, o).then(function (ok2) { return ok2 ? send(true) : { cancelled: true }; });
      throw er;
    });
  });
}

/* A second list for OpenAI: which voice. Returns {el, get(), sync(engine)}; the sample button costs a fraction of a cent. */
function voiceNamePicker(currentName, currentId) {
  var VN = (S.status && S.status.voice_names) || {}, names = VN.openai || [], info = VN.openai_info || {}, def = VN.openai_default || 'alloy';
  var engine = 'openai', el = { loaded: false, voices: [], source: '' };
  var oSel = select(names.map(function (n) { return { value: n, label: n.charAt(0).toUpperCase() + n.slice(1) + (info[n] ? ' - ' + info[n].tone : '') }; }), currentName || def);
  var eSel = select([{ value: '', label: 'Loading voices...' }], '');
  var desc = h('div', { class: 'voicedesc', 'aria-live': 'polite' }), audio = null, sampleUrl = '';
  function stop() { if (audio) { audio.pause(); audio = null; } }
  var play = btn('Hear a sample', 'small', function () {
    stop();
    if (engine === 'elevenlabs') {
      var v = elCur(); if (!v || !v.preview_url) { say('No preview clip is available for this voice'); return; }
      audio = new Audio(v.preview_url); audio.play().catch(function () { say('Could not play the preview'); }); return;
    }
    play.disabled = true; play.textContent = 'Loading...';
    fetch('/api/voice/sample', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voice: oSel.value }) })
      .then(function (r) { if (!r.ok) throw new Error('Could not get a sample'); return r.blob(); })
      .then(function (b) { audio = new Audio(URL.createObjectURL(b)); audio.play(); })
      .catch(function (e) { say(e.message); }).then(function () { play.disabled = false; play.textContent = 'Hear a sample'; });
  });
  var oField = field('OpenAI voice', oSel, 'Pick the speaker. A sample costs well under a cent.');
  var eField = field('ElevenLabs voice', eSel, 'Voices on your ElevenLabs account. The preview clip is free.');
  var wrap = h('div', { class: 'voicename' }, oField, eField, h('div', { class: 'row' }, play), desc);
  function elCur() { return el.voices.filter(function (v) { return v.id === eSel.value; })[0]; }
  function paint() {
    clear(desc);
    if (engine === 'openai') {
      var d = info[oSel.value]; if (!d) return;
      desc.appendChild(h('p', null, h('strong', { text: d.tone + '. ' }), d.feel)); desc.appendChild(h('p', { class: 'muted small', text: 'Best for: ' + d.best + '. Impressions, not guarantees: press "Hear a sample" to judge for yourself.' }));
    } else {
      var v = elCur(); if (!v) return;
      desc.appendChild(h('p', null, h('strong', { text: v.name + '. ' }), v.description || 'No description from ElevenLabs.'));
      if (v.tags && v.tags.length) desc.appendChild(h('p', { class: 'muted small', text: v.tags.join(' · ') + (v.preview_url ? '' : ' · no preview clip') }));
      if (el.source === 'standard') desc.appendChild(h('p', { class: 'muted small', text: 'Showing the standard ElevenLabs voices because this key could not list the voices on the account.' }));
    }
  }
  function loadEl() {
    if (el.loaded) { paint(); return; } el.loaded = true;
    api('/voice/elevenlabs').then(function (r) {
      el.voices = r.voices || []; el.source = r.source;
      clear(eSel); el.voices.forEach(function (v) { eSel.appendChild(h('option', { value: v.id, text: v.name + (v.tags && v.tags[0] ? ' (' + v.tags.slice(0, 2).join(', ') + ')' : '') })); });
      var want = currentId || r.default_id; if (want && el.voices.some(function (v) { return v.id === want; })) eSel.value = want;
      paint();
    }).catch(function () { el.loaded = false; clear(eSel); eSel.appendChild(h('option', { value: '', text: 'Could not load voices' })); });
  }
  oSel.addEventListener('change', function () { stop(); paint(); }); eSel.addEventListener('change', function () { stop(); paint(); });
  return {
    el: wrap,
    get: function () { return oSel.value; },
    body: function (eng) { return eng === 'openai' ? { voice_name: oSel.value } : (eng === 'elevenlabs' && eSel.value ? { voice_id: eSel.value } : {}); },
    sync: function (eng) { engine = eng; stop(); wrap.hidden = eng !== 'openai' && eng !== 'elevenlabs'; oField.hidden = eng !== 'openai'; eField.hidden = eng !== 'elevenlabs'; if (eng === 'elevenlabs') loadEl(); else paint(); }
  };
}

/* ---------- Brand & slides ---------- */
var LAYOUT_INFO = {
  columns: ['Columns', 'Heading and short intro, then two or three columns. The classic look.'],
  tiles: ['Tiles', 'Each point in its own shaded tile. Fills the slide; good for three ideas.'],
  steps: ['Steps', 'Points as a numbered sequence, one row each. Good for a process.'],
  statement: ['Statement', 'One large sentence, with the points as a quiet strip beneath.']
};
var POS_LABEL = { tl: 'Top left', tr: 'Top right', bl: 'Bottom left', br: 'Bottom right' };

var Brand = {
  cur: null, timer: null, seq: 0,
  /* Unsaved changes: the look as last saved (or as the kit being edited was) is the baseline; anything else is unsaved */
  key: function () { return JSON.stringify(Brand.form()); },
  setBase: function () { Brand.base = Brand.key(); Brand.baseCur = JSON.parse(JSON.stringify(Brand.cur)); Brand.paintDirty(); },
  reset: function (b) { Brand.cur = b; Brand.setBase(); },
  isDirty: function () { return Brand.base != null && !!Brand.cur && Brand.key() !== Brand.base; },
  paintDirty: function () {
    var d = Brand.isDirty();
    if (Brand.dirtyEl) { Brand.dirtyEl.className = 'dirtystate ' + (d ? 'is-dirty' : 'is-clean'); Brand.dirtyEl.textContent = d ? (Brand.editing ? 'Unsaved changes to this kit' : 'Unsaved changes') : (Brand.editing ? 'No changes to this kit' : 'All changes saved'); }
    if (Brand.discardBtn) Brand.discardBtn.disabled = !d;
    if (Brand.lookTab) Brand.lookTab.classList.toggle('has-dirty', d);
  },
  discard: function (r) {
    if (!Brand.baseCur) return;
    Brand.cur = JSON.parse(JSON.stringify(Brand.baseCur)); Brand.render(r); Brand.refresh(true);
    say('Changes discarded'); clear(Brand.msg).appendChild(msgBox('ok', Brand.editing ? 'Your changes were discarded. The kit is as it was saved.' : 'Your changes were discarded. The look is back to how it was last saved.'));
  },
  load: function () {
    var p = document.getElementById('panel-brand'); if (!p._built) { p._built = true; clear(p); p.appendChild(h('div', { class: 'loading', text: 'Loading brand kit...' })); }
    Promise.all([api('/brand'), api('/brand/kits')]).then(function (x) { var r = x[0]; if (!Brand.isDirty()) Brand.reset(r.brand); Brand.kits = x[1].kits; Brand.inUse = x[1].in_use; Brand.r = r; Brand.render(r); }).catch(function (e) { clear(p); p.appendChild(msgBox('error', 'Could not load the brand kit: ' + e.message)); });
  },
  kits: [], inUse: null, editing: null,
  reloadKits: function (then) { return api('/brand/kits').then(function (k) { Brand.kits = k.kits; Brand.inUse = k.in_use; if (then) then(); }); },
  kitById: function (id) { return Brand.kits.filter(function (k) { return k.id === id; })[0] || null; },
  /* Saved brand kits: view, use, edit, delete, and save the look below as a kit */
  kitsCard: function (r, msg) {
    var card = h('section', { class: 'card kitscard' });
    var using = Brand.kitById(Brand.inUse);
    card.appendChild(h('div', { class: 'kitshead' },
      h('div', null, h('h2', { text: 'Saved brand kits' }),
        h('p', { class: 'muted small', text: 'New videos use ' + (using ? 'the "' + using.name + '" kit.' : 'an unsaved look (see Edit the look).') + ' A video keeps the look it was made with.' })),
      h('div', { class: 'row' }, btn('Edit the current look', '', function () { Brand.editing = null; Brand.tab = 'look'; api('/brand').then(function (x) { Brand.reset(x.brand); Brand.render(r); }); }),
        btn('New kit from a presentation', 'primary', function () { var d = card.querySelector('details.kitimport'); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); var i = d.querySelector('input[type=file]'); if (i) i.focus(); } }))));
    if (!Brand.kits.length) card.appendChild(h('p', { class: 'muted', text: 'No kits yet. Make one from a PowerPoint template, or set up the look on Edit the look and save it as a kit.' }));
    if (Brand.kits.length) {
      var grid = h('div', { class: 'kitgrid', role: 'list' });
      Brand.kits.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (k) {
        var src = '/api/brand/kits/' + encodeURIComponent(k.id) + '/preview.png?v=' + encodeURIComponent(k.saved_at), inUse = k.id === Brand.inUse, editing = k.id === Brand.editing;
        var slideSrc = src, cov = k.brand.cover_ref ? '/api/brand/cover/' + encodeURIComponent(k.brand.cover_ref) : null; if (cov) src = cov;
        var view = h('button', { type: 'button', class: 'kitthumb', 'aria-label': 'View the ' + k.name + ' kit' + (cov ? ' cover' : '') }, h('img', { src: src, alt: '', loading: 'lazy', width: '320', height: '180' }));
        view.addEventListener('click', function () { openLightbox(src, k.name + (cov ? ': cover, with a sample title' : '') + (inUse ? ' (in use)' : ''), view); });
        var row = h('div', { class: 'row kitbtns' });
        row.appendChild(btn(cov ? 'Cover' : 'View', 'small', function () { view.click(); }));
        if (cov) { var sb = btn('Slide', 'small', function () { openLightbox(slideSrc, k.name + ': a slide' + (inUse ? ' (in use)' : ''), sb); }); row.appendChild(sb); }
        row.appendChild(btn(inUse ? 'In use' : 'Use', 'small' + (inUse ? '' : ' primary'), function () {
          api('/brand/kits/' + encodeURIComponent(k.id) + '/use', { method: 'POST' }).then(function (x) { Brand.reset(x.brand); Brand.editing = null; return Brand.reloadKits(); })
            .then(function () { Brand.render(r); say('Now using the ' + k.name + ' kit'); clear(Brand.msg).appendChild(msgBox('ok', 'New videos now use the "' + k.name + '" kit.')); })
            .catch(function (er) { clear(msg).appendChild(msgBox('error', er.message)); });
        }, inUse ? { disabled: '' } : null));
        row.appendChild(btn(editing ? 'Editing' : 'Edit', 'small', function () {
          Brand.reset(Object.assign({}, Brand.cur, { cover_ref: '' }, k.brand)); Brand.editing = k.id; Brand.tab = 'look'; Brand.render(r); window.scrollTo(0, 0);
        }, editing ? { disabled: '' } : null));
        var del = btn('Delete', 'small', function () {
          card._focusBack = del;
          confirmBar(card, 'Delete the "' + k.name + '" kit? It is removed from your saved kits. Videos you have already made don’t change.' + (inUse ? ' New videos keep this look until you pick another kit or change the look.' : ''), 'Delete kit', function () {
            api('/brand/kits/' + encodeURIComponent(k.id), { method: 'DELETE' }).then(function () { if (Brand.editing === k.id) Brand.editing = null; return Brand.reloadKits(); })
              .then(function () { Brand.render(r); say('Deleted the ' + k.name + ' kit'); }).catch(function (er) { clear(msg).appendChild(msgBox('error', er.message)); });
          });
        });
        row.appendChild(del);
        grid.appendChild(h('div', { class: 'kit' + (inUse ? ' inuse' : '') + (editing ? ' editing' : ''), role: 'listitem' }, view,
          h('div', { class: 'kitname' }, h('strong', { text: k.name }), inUse ? h('span', { class: 'badge st-done', text: 'In use' }) : null),
          h('div', { class: 'kitsw', 'aria-hidden': 'true' }, [k.brand.a, k.brand.b, k.brand.theme === 'dark' ? k.brand.bg : k.brand.bgl].map(function (c) { var d = h('span'); d.style.background = c; return d; })),
          h('div', { class: 'muted small', text: (k.brand.theme === 'dark' ? 'Dark' : 'Light') + ' slides, ' + (LAYOUT_INFO[k.brand.layout] || [k.brand.layout])[0].toLowerCase() + ' layout, ' + (k.brand.logo === 'custom' ? 'own logo' : 'HelixAI logo') + ' ' + (POS_LABEL[k.brand.position] || '').toLowerCase() + (k.brand.cover_ref ? ', own cover' : '') }),
          row));
      });
      card.appendChild(grid);
    }
    card.appendChild(Brand.importBox(r));
    return card;
  },
  /* Take the logo from a presentation: find the logo artwork on its slides, then use one of them */
  logoFromDeck: function (r) {
    var det = h('details', { class: 'kitimport' }, h('summary', { text: 'Take the logo from a presentation' }));
    var file = h('input', { type: 'file', accept: '.pptx', 'aria-label': 'PowerPoint file' }), url = h('input', { type: 'url', placeholder: 'https://docs.google.com/presentation/d/…', 'aria-label': 'Google Slides link' });
    var msg = h('div', { 'aria-live': 'polite' }), out = h('div');
    var go = btn('Find the logo', 'primary', function () {
      clear(msg); clear(out); var f = file.files && file.files[0], u = url.value.trim();
      if (!f && !u) { msg.appendChild(msgBox('error', 'Choose a PowerPoint file, or switch to Google Slides link and paste it.')); return; }
      if (f && f.size > 60 * 1024 * 1024) { msg.appendChild(msgBox('error', 'That file is larger than 60 MB.')); return; }
      go.disabled = true; go.textContent = 'Looking…';
      (f ? Doc.readFile(f).then(function (b64) { return { file_base64: b64, filename: f.name }; }) : Promise.resolve({ url: u }))
        .then(function (body) { body.logo_only = true; return api('/brand/from-deck', { method: 'POST', body: body }); })
        .then(function (x) {
          go.disabled = false; go.textContent = 'Look in another presentation'; var rd = x.read;
          if (!rd.logos.length) { msg.appendChild(msgBox('error', 'No logo was found in that presentation. Logos that are part of a photo, or drawn as shapes or text, cannot be taken out. Upload the logo as an image instead.')); return; }
          out.appendChild(h('p', { class: 'small muted', text: rd.logos.length === 1 ? 'Found one logo.' : 'Found ' + rd.logos.length + ' possible logos. The first is the best match.' }));
          var row = h('div', { class: 'logopick' });
          rd.logos.forEach(function (l, i) {
            var b = h('button', { type: 'button', 'aria-label': 'Use this logo' + (i === 0 ? ' (best match)' : ' (option ' + (i + 1) + ')') }, h('img', { src: '/api/brand/import/' + encodeURIComponent(rd.id) + '/logo/' + l.n, alt: '' }));
            b.addEventListener('click', function () {
              b.disabled = true;
              api('/brand/import/' + encodeURIComponent(rd.id) + '/use-logo', { method: 'POST', body: { n: l.n } })
                .then(function (y) { Object.assign(Brand.cur, { logo: 'custom', logo_ref: y.logo_ref, backing: false, tone: 'auto' }); Brand.render(r); Brand.refresh(true); say('Logo taken from the presentation. Save to keep it.'); clear(Brand.msg).appendChild(msgBox('ok', 'Logo taken from the presentation, drawn without a plate. It is not saved yet: ' + (Brand.editing ? 'press Update to keep it in the kit' : 'press "Use this look for new videos" to keep it') + ', or Discard changes.')); })
                .catch(function (er) { b.disabled = false; clear(msg).appendChild(msgBox('error', er.message)); });
            });
            row.appendChild(b);
          });
          out.appendChild(row); out.appendChild(h('p', { class: 'hint', text: 'Click the one to use.' }));
          say('Logo search done');
        })
        .catch(function (er) { go.disabled = false; go.textContent = 'Find the logo'; msg.appendChild(msgBox('error', er.message)); });
    });
    det.appendChild(h('p', { class: 'muted small', text: 'Upload a PowerPoint file or give a Google Slides link. The studio looks for the logo on its slide master, layouts and slides. Free, no AI.' }));
    det.appendChild(oneOf('Where the presentation comes from', [{ key: 'file', label: 'PowerPoint file', input: file, field: field('PowerPoint file (.pptx)', file) },
      { key: 'link', label: 'Google Slides link', input: url, field: field('Google Slides link', url, 'Shared as "Anyone with the link".') }]).el);
    det.appendChild(h('div', { class: 'row' }, go)); det.appendChild(msg); det.appendChild(out);
    return det;
  },
  /* A new kit from a presentation: read its theme colours and logo, adjust them, save as a kit */
  importBox: function (r) {
    var det = h('details', { class: 'kitimport' }, h('summary', { text: 'Create a kit from a presentation' }));
    var file = h('input', { type: 'file', accept: '.pptx', 'aria-label': 'PowerPoint file' }), url = h('input', { type: 'url', placeholder: 'https://docs.google.com/presentation/d/…', 'aria-label': 'Google Slides link' });
    var msg = h('div', { 'aria-live': 'polite' }), out = h('div');
    var go = btn('Read the brand', 'primary', function () {
      clear(msg); clear(out); var f = file.files && file.files[0], u = url.value.trim();
      if (!f && !u) { msg.appendChild(msgBox('error', 'Choose a PowerPoint file, or switch to Google Slides link and paste it.')); return; }
      if (f && f.size > 60 * 1024 * 1024) { msg.appendChild(msgBox('error', 'That file is larger than 60 MB.')); return; }
      go.disabled = true; go.textContent = 'Reading…';
      (f ? Doc.readFile(f).then(function (b64) { return { file_base64: b64, filename: f.name }; }) : Promise.resolve({ url: u }))
        .then(function (body) { return api('/brand/from-deck', { method: 'POST', body: body }); })
        .then(function (x) { go.disabled = false; go.textContent = 'Read another presentation'; Brand.importForm(out, x.read, r); say('Brand read'); })
        .catch(function (er) { go.disabled = false; go.textContent = 'Read the brand'; msg.appendChild(msgBox('error', er.message)); });
    });
    det.appendChild(h('p', { class: 'muted small', text: 'Upload a PowerPoint template or deck, or give a Google Slides link. The studio reads its theme colours and finds its logo, you check them, then save them as a new kit. Reading is free.' }));
    det.appendChild(oneOf('Where the presentation comes from', [{ key: 'file', label: 'PowerPoint file', input: file, field: field('PowerPoint file (.pptx)', file) },
      { key: 'link', label: 'Google Slides link', input: url, field: field('Google Slides link', url, 'Shared as "Anyone with the link".') }]).el);
    det.appendChild(h('div', { class: 'row' }, go)); det.appendChild(msg); det.appendChild(out);
    return det;
  },
  importForm: function (box, rd, r) {
    clear(box); var sg = rd.suggested || {}, sc = rd.scheme || {}, pick = { logo: rd.logos.length ? 0 : 'helixai' };
    var theme = Object.keys(sc).filter(function (k) { return k !== 'dk1' && k !== 'lt1'; }).map(function (k) { return sc[k]; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    function colourRow(label, key, val) {
      var inp = h('input', { type: 'color', value: val, 'aria-label': label + ' (custom)' }), sw = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': label });
      function paint() { [].forEach.call(sw.children, function (b) { var on = b.dataset.c === inp.value.toLowerCase(); b.className = 'sw' + (on ? ' on' : ''); b.setAttribute('aria-checked', on ? 'true' : 'false'); }); }
      theme.concat(['#ffffff']).forEach(function (c) { var b = h('button', { type: 'button', role: 'radio', title: c, 'aria-label': c }); b.dataset.c = c; b.style.background = c; b.addEventListener('click', function () { inp.value = c; paint(); }); sw.appendChild(b); });
      inp.addEventListener('input', paint); paint(); pick[key] = inp;
      return h('div', { class: 'colrow' }, h('strong', { text: label }), sw, h('label', { class: 'inl' }, 'Custom ', inp));
    }
    var name = h('input', { type: 'text', maxlength: '60', value: rd.name || '' });
    var pos = select([{ value: 'tl', label: 'Top left' }, { value: 'tr', label: 'Top right' }, { value: 'bl', label: 'Bottom left' }, { value: 'br', label: 'Bottom right' }], sg.position || 'br');
    var themeSeg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Slides' }), cur = sg.theme || 'light';
    [['light', 'Light slides'], ['dark', 'Dark slides']].forEach(function (t) { var b = h('button', { type: 'button', role: 'radio', text: t[1] }); b.addEventListener('click', function () { cur = t[0]; paintT(); }); themeSeg.appendChild(b); });
    function paintT() { [].forEach.call(themeSeg.children, function (b, i) { var on = (i === 0 ? 'light' : 'dark') === cur; b.className = on ? 'on' : ''; b.setAttribute('aria-checked', on ? 'true' : 'false'); }); } paintT();
    var logos = h('div', { class: 'logopick', role: 'radiogroup', 'aria-label': 'Logo' });
    function lbtn(key, content, label) {
      var b = h('button', { type: 'button', role: 'radio', 'aria-label': label }, content);
      b.addEventListener('click', function () { pick.logo = key; [].forEach.call(logos.children, function (x) { x.className = ''; x.setAttribute('aria-checked', 'false'); }); b.className = 'on'; b.setAttribute('aria-checked', 'true'); });
      if (pick.logo === key) { b.className = 'on'; b.setAttribute('aria-checked', 'true'); } else b.setAttribute('aria-checked', 'false');
      logos.appendChild(b);
    }
    rd.logos.forEach(function (l, i) { lbtn(l.n, h('img', { src: '/api/brand/import/' + encodeURIComponent(rd.id) + '/logo/' + l.n, alt: '' }), 'Logo found in the presentation, option ' + (i + 1) + (i === 0 ? ' (best match)' : '')); });
    lbtn('helixai', h('span', { text: 'HelixAI logo' }), 'Use the HelixAI logo instead');
    pick.cover = rd.covers && rd.covers.length ? rd.covers[0].n : 'none';
    var covers = h('div', { class: 'coverpick', role: 'radiogroup', 'aria-label': 'Cover' });
    function cbtn(key, content, label) {
      var b = h('button', { type: 'button', role: 'radio', 'aria-label': label }, content);
      b.addEventListener('click', function () { pick.cover = key; [].forEach.call(covers.children, function (x) { x.className = ''; x.setAttribute('aria-checked', 'false'); }); b.className = 'on'; b.setAttribute('aria-checked', 'true'); });
      if (pick.cover === key) { b.className = 'on'; b.setAttribute('aria-checked', 'true'); } else b.setAttribute('aria-checked', 'false');
      covers.appendChild(b);
    }
    (rd.covers || []).forEach(function (c) { cbtn(c.n, h('span', null, h('img', { src: '/api/brand/import/' + encodeURIComponent(rd.id) + '/cover/' + c.n, alt: '', loading: 'lazy' }), h('span', { class: 'small', text: 'Slide ' + c.slide + ': ' + c.layout })), 'Cover from slide ' + c.slide + ', ' + c.layout); });
    cbtn('none', h('span', { text: 'No cover' }), 'No cover: use the studio’s own title card');
    var target = select([{ value: '', label: 'A new kit' }].concat(Brand.kits.map(function (k) { return { value: k.id, label: 'Replace the "' + k.name + '" kit' }; })), '');
    var same = Brand.kits.filter(function (k) { return k.name.toLowerCase() === String(rd.name || '').toLowerCase(); })[0];
    if (same) target.value = same.id;
    var use = h('input', { type: 'checkbox' }), msg = h('div', { 'aria-live': 'polite' });
    var save = btn('Save as a kit', 'primary', function () {
      clear(msg); if (!name.value.trim()) { msg.appendChild(msgBox('error', 'Give the kit a name.')); name.focus(); return; }
      save.disabled = true;
      api('/brand/import/' + encodeURIComponent(rd.id) + '/save', { method: 'POST', body: { kit_id: target.value || null, cover: pick.cover, name: name.value.trim(), a: pick.a.value, b: pick.b.value, bgl: pick.bgl.value, bg: pick.bg.value, theme: cur, position: pos.value, logo: pick.logo, use: use.checked } })
        .then(function (x) { if (use.checked) Brand.reset(x.brand); return Brand.reloadKits().then(function () { return x; }); })
        .then(function (x) { Brand.render(r); Brand.refresh(true); say('Saved the ' + x.kit.name + ' kit'); clear(Brand.msg).appendChild(msgBox('ok', 'Saved the "' + x.kit.name + '" kit from the presentation.' + (use.checked ? ' New videos now use it.' : ' Press Use on its card to use it for new videos.'))); })
        .catch(function (er) { save.disabled = false; msg.appendChild(msgBox('error', er.message)); });
    });
    box.appendChild(h('div', { class: 'card sec importres' },
      msgBox('ok', 'Read the ' + (rd.theme_name ? '"' + rd.theme_name + '" theme' : 'presentation') + ': ' + theme.length + ' theme colours' + (rd.logos.length ? ', ' + rd.logos.length + ' possible logo' + (rd.logos.length === 1 ? '' : 's') : ', no logo found') + (rd.fonts && rd.fonts.heading ? '. Its font is ' + rd.fonts.heading + ' (the studio draws slides in its own font).' : '.')),
      field('Kit name', name),
      h('h3', { text: 'Cover' }), (rd.covers || []).length ? covers : h('p', { class: 'hint', text: 'No title slide could be taken from this presentation (it may not be 16:9). Videos will open on the studio’s own title card.' }),
      (rd.covers || []).length ? h('p', { class: 'hint', text: 'Each video opens on the cover with its own title, set where the template puts its title. Shown here with a sample title. The text is set in a standard font close to the template’s.' }) : null,
      h('h3', { text: 'Logo' }), logos, h('p', { class: 'hint', text: 'The first one is the best match. It is drawn without a plate; over dark scenes the studio shows it in white.' }), field('Logo position', pos),
      h('h3', { text: 'Colours' }), h('p', { class: 'hint', text: 'Picked from the theme. Click a theme colour to change one.' }),
      colourRow('Accent', 'a', sg.a || '#0090d0'), colourRow('Deep', 'b', sg.b || '#002264'), colourRow('Light background', 'bgl', sg.bgl || '#ffffff'), colourRow('Dark background', 'bg', sg.bg || '#061638'),
      h('div', { class: 'colrow' }, h('strong', { text: 'Slides' }), themeSeg),
      h('label', { class: 'inl' }, use, ' Use this kit for new videos now'),
      field('Save to', target, same ? 'A kit called "' + same.name + '" already exists, so it will be replaced unless you choose otherwise.' : null),
      h('div', { class: 'row' }, save), msg));
    name.focus();
  },
  /* the save-as-kit bar under the editor */
  kitSave: function (r, msg) {
    var ek = Brand.kitById(Brand.editing), name = h('input', { type: 'text', maxlength: '60', placeholder: 'For example: Client deck, or Dark keynote', value: '' });
    var box = h('section', { class: 'card kitedit' + (ek ? ' editing' : '') });
    if (ek) box.appendChild(h('p', { class: 'small' }, h('strong', { text: 'Editing the "' + ek.name + '" kit. ' }), 'Changes above go into this kit when you press Update. They do not change the look new videos use unless the kit is in use, or you save it for new videos.'));
    function saveKit(id, nm) {
      var body = { name: nm, brand: Brand.form() };
      return api(id ? '/brand/kits/' + encodeURIComponent(id) : '/brand/kits', { method: id ? 'PUT' : 'POST', body: body }).then(function (x) {
        var wasInUse = id && id === Brand.inUse; Brand.editing = x.kit.id;
        return (wasInUse ? api('/brand/kits/' + encodeURIComponent(x.kit.id) + '/use', { method: 'POST' }).then(function (b) { Brand.reset(b.brand); }) : Promise.resolve()).then(function () { return Brand.reloadKits(); }).then(function () { Brand.setBase(); return x.kit; });
      });
    }
    var add = btn('Save as a new kit', ek ? '' : 'primary', function () {
      var nm = name.value.trim(); clear(msg); if (!nm) { msg.appendChild(msgBox('error', 'Give the kit a name first.')); name.focus(); return; }
      add.disabled = true; saveKit(null, nm).then(function (k) { Brand.render(r); say('Saved the ' + k.name + ' kit'); clear(Brand.msg).appendChild(msgBox('ok', 'Saved the "' + k.name + '" kit.')); })
        .catch(function (er) { add.disabled = false; msg.appendChild(msgBox('error', er.message)); });
    });
    var row = h('div', { class: 'row' }, h('div', { class: 'grow' }, field(ek ? 'Or save as a new kit named' : 'Save this look as a kit named', name)), add);
    if (ek) {
      var up = btn('Update "' + ek.name + '"', 'primary', function () {
        clear(msg); up.disabled = true;
        saveKit(ek.id, ek.name).then(function (k) { Brand.render(r); say('Updated the ' + k.name + ' kit'); clear(Brand.msg).appendChild(msgBox('ok', 'Updated the "' + k.name + '" kit.' + (k.id === Brand.inUse ? ' It is in use, so new videos get the change.' : ''))); })
          .catch(function (er) { up.disabled = false; msg.appendChild(msgBox('error', er.message)); });
      });
      var stop = btn('Stop editing', '', function () { Brand.editing = null; Brand.tab = 'kits'; api('/brand').then(function (x) { Brand.reset(x.brand); Brand.render(r); Brand.refresh(true); }); });
      box.appendChild(h('div', { class: 'row' }, up, stop));
    }
    box.appendChild(row); box.appendChild(msg);
    return box;
  },
  form: function () { var b = Brand.cur; return { cover_ref: b.cover_ref || '', logo_ref: b.logo_ref || '', name: b.name, logo: b.logo, position: b.position, size: b.size, backing: b.backing, tone: b.tone, bg: b.bg, bgl: b.bgl, text: b.text || '', a: b.a, b: b.b, theme: b.theme, layout: b.layout }; },
  render: function (r) {
    var p = clear(document.getElementById('panel-brand')), B = Brand.cur, msg = h('div', { class: 'errslot', role: 'status' });
    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('h1', { text: 'Brand & slides' }), h('p', { class: 'muted', text: 'The logo, cover, colours and slide layout every video is drawn in. Keep a kit per client or event and pick one when you make a video.' }))));
    var left = h('div', { class: 'stack' }), right = h('aside', { class: 'preview-col' });
    Brand.msg = h('div', { role: 'status' }); var kmsg = h('div', { 'aria-live': 'polite' });
    p.appendChild(Brand.msg);
    Brand.tab = Brand.tab || 'kits'; Brand.sec = Brand.sec || 'logo';
    var topTabs = h('div', { class: 'subtabs brandtabs', role: 'tablist', 'aria-label': 'Brand & slides' });
    [['kits', 'Brand kits' + (Brand.kits.length ? ' (' + Brand.kits.length + ')' : '')], ['look', Brand.editing ? 'Edit the look: ' + ((Brand.kitById(Brand.editing) || {}).name || 'kit') : 'Edit the look']].forEach(function (t) {
      var on = Brand.tab === t[0];
      if (t[0] === 'look') { Brand.lookTab = h('button', { type: 'button', role: 'tab', class: 'subtab', 'aria-selected': on ? 'true' : 'false', tabindex: on ? '0' : '-1', onclick: function () { Brand.tab = 'look'; Brand.render(r); } }, t[1], h('span', { class: 'dirtydot', title: 'Unsaved changes', 'aria-label': ', unsaved changes' })); topTabs.appendChild(Brand.lookTab); return; }
      topTabs.appendChild(h('button', { type: 'button', role: 'tab', class: 'subtab', 'aria-selected': on ? 'true' : 'false', tabindex: on ? '0' : '-1', text: t[1], onclick: function () { Brand.tab = t[0]; Brand.render(r); } }));
    });
    p.appendChild(topTabs);
    Brand.dirtyEl = null; Brand.discardBtn = null;
    if (Brand.tab === 'kits') {
      Brand.img = null; Brand.prevState = null;
      if (Brand.isDirty()) p.appendChild(h('div', { class: 'msg warn dirtynote' }, h('span', { text: (Brand.editing ? 'You have unsaved changes to the "' + ((Brand.kitById(Brand.editing) || {}).name || 'kit') + '" kit' : 'You have unsaved changes to the look') + '. ' }),
        btn('Go back to them', 'small', function () { Brand.tab = 'look'; Brand.render(r); }), btn('Discard changes', 'small', function () { Brand.discard(r); })));
      p.appendChild(Brand.kitsCard(r, kmsg)); Brand.paintDirty(); return;
    }

    /* logo */
    var file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', id: uid('lf'), class: 'sr-only' });
    // the logo of the look being edited (saved or not): by its hash, the built-in one, or (an old look with no hash) the uploaded file
    var logoImg = h('img', { class: 'logo-prev', alt: 'Current logo', src: B.logo !== 'custom' ? '/api/brand/logos/helixai' : B.logo_ref ? '/api/brand/logos/' + encodeURIComponent(B.logo_ref) : '/api/brand/logo?t=' + Date.now() });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0]; if (!f) return;
      if (f.size > 8 * 1024 * 1024) { clear(msg).appendChild(msgBox('error', 'That file is over 8 MB.')); return; }
      var rd = new FileReader();
      // the file is checked and kept on the server, but the look only uses it once you save (like any other change here)
      rd.onload = function () { api('/brand/logo-file', { method: 'POST', body: { logo_base64: String(rd.result) } }).then(function (x) { Brand.cur.logo = 'custom'; Brand.cur.logo_ref = x.logo_ref; Brand.render(r); Brand.refresh(true); say('Logo added. Save to keep it.'); clear(Brand.msg).appendChild(msgBox('ok', 'Logo added. It is not saved yet: ' + (Brand.editing ? 'press Update to keep it in the kit' : 'press "Use this look for new videos" to keep it') + ', or Discard changes.')); }).catch(function (er) { clear(msg).appendChild(msgBox('error', er.message)); }); file.value = ''; };
      rd.readAsDataURL(f);
    });
    var logoCard = h('section', { class: 'card', 'data-sec': 'logo' }, h('h2', { text: 'Logo' }),
      h('div', { class: 'logo-row' }, h('div', { class: 'logo-plate' }, logoImg),
        h('div', null, h('p', { class: 'small muted', text: B.logo === 'custom' ? 'Your own logo.' : 'The HelixAI logo.' }),
          h('div', { class: 'row' }, h('label', { class: 'btn', for: file.id, text: 'Upload a different logo' }), B.logo === 'custom' ? btn('Use the HelixAI logo', '', function () { Brand.cur.logo = 'helixai'; Brand.refresh(); Brand.render(r); }) : null, (B.custom_logo || B.logo_ref) && B.logo === 'helixai' ? btn('Use my own logo', '', function () { Brand.cur.logo = 'custom'; Brand.refresh(); Brand.render(r); }) : null),
          h('p', { class: 'hint', text: 'PNG with a transparent background works best, about 1,000 pixels wide or more. You can also drag the file onto this box.' }))), file);
    var bgNow = !B.backing ? (B.tone === 'white' ? 'clear-white' : B.tone === 'colour' ? 'clear' : 'clear-auto') : 'plate', bgSeg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Logo background' });
    [['plate', 'White plate'], ['clear-auto', 'Transparent, automatic'], ['clear', 'Transparent, coloured'], ['clear-white', 'Transparent, white']].forEach(function (t) {
      var on = bgNow === t[0], b = h('button', { type: 'button', class: on ? 'on' : '', role: 'radio', 'aria-checked': on ? 'true' : 'false', text: t[1] });
      b.addEventListener('click', function () { Brand.cur.backing = t[0] === 'plate'; Brand.cur.tone = t[0] === 'clear-white' ? 'white' : t[0] === 'clear' ? 'colour' : 'auto'; Brand.render(r); Brand.refresh(); }); bgSeg.appendChild(b);
    });
    logoCard.appendChild(h('div', { class: 'logo-bg' }, h('h3', { text: 'Background' }), bgSeg, h('p', { class: 'hint', text: 'Automatic uses the white logo over dark scenes and the coloured logo over light ones.' })));
    logoCard.appendChild(Brand.logoFromDeck(r));
    dropTarget(logoCard, file, function (m) { clear(msg).appendChild(msgBox('error', m)); });
    left.appendChild(logoCard);

    /* cover: the artwork of a presentation's title slide, with each video's title set in the template's title spot */
    var coverCard = h('section', { class: 'card', 'data-sec': 'cover' }, h('h2', { text: 'Cover' }));
    if (B.cover_ref) {
      var csrc = '/api/brand/cover/' + encodeURIComponent(B.cover_ref), cview = h('button', { type: 'button', class: 'kitthumb coverthumb', 'aria-label': 'View the cover' }, h('img', { src: csrc, alt: '', width: '320', height: '180' }));
      cview.addEventListener('click', function () { openLightbox(csrc, 'Cover, with a sample title', cview); });
      coverCard.appendChild(h('div', { class: 'logo-row' }, cview, h('div', null,
        h('p', { class: 'small muted', text: 'Videos open on this cover with their own title, in the place and colour the template gives its title. A deck built from content uses it for its title slide.' }),
        h('div', { class: 'row' }, btn('Don’t use a cover', '', function () { Brand.cur.cover_ref = ''; Brand.render(r); Brand.refresh(); })))));
    } else coverCard.appendChild(h('p', { class: 'small muted', text: 'No cover: videos open on the studio’s own title card. To use a presentation’s title slide as the cover, use "Create a kit from a presentation" on the Brand kits tab.' }));
    left.appendChild(coverCard);

    /* placement */
    var posBtns = h('div', { class: 'posgrid', role: 'radiogroup', 'aria-label': 'Logo position' });
    ['tl', 'tr', 'bl', 'br'].forEach(function (k) {
      var b = h('button', { type: 'button', class: 'pos pos-' + k + (B.position === k ? ' on' : ''), role: 'radio', 'aria-checked': B.position === k ? 'true' : 'false', 'aria-label': POS_LABEL[k], title: POS_LABEL[k] }, h('span', { class: 'dot' }));
      b.addEventListener('click', function () { Brand.cur.position = k; Brand.render(r); Brand.refresh(); });
      posBtns.appendChild(b);
    });
    var size = select([{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], B.size);
    size.addEventListener('change', function () { Brand.cur.size = size.value; Brand.refresh(); });
    left.appendChild(h('section', { class: 'card', 'data-sec': 'logo' }, h('h2', { text: 'Placement' }),
      h('div', { class: 'place-row' }, h('div', null, h('div', { class: 'miniframe' }, posBtns), h('div', { class: 'hint', text: POS_LABEL[B.position] + '. On the vertical Short a bottom position moves to the top, clear of the captions.' })),
        h('div', { class: 'grow' }, field('Size', size),
          h('p', { class: 'hint', text: 'Shown on every frame except the opening and closing cards, which show it large.' })))));

    /* colours and look */
    var BGS = [['#ffffff', 'White'], ['#f4f6f8', 'Light grey'], ['#eaf4fb', 'Light blue'], ['#061638', 'HelixAI navy'], ['#002264', 'Deep blue'], ['#1f2933', 'Charcoal']];
    var TXS = [['', 'Automatic'], ['#002264', 'Navy'], ['#111827', 'Near-black'], ['#374151', 'Charcoal'], ['#ffffff', 'White']];
    function hexRgb(x) { return [1, 3, 5].map(function (i) { return parseInt(x.slice(i, i + 2), 16); }); }
    function lum(c) { var f = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }
    function ratio(a, b) { var x = lum(a), y = lum(b), hi = Math.max(x, y), lo = Math.min(x, y); return (hi + 0.05) / (lo + 0.05); }
    function activeBg(c) { return (c.theme === 'dark' ? c.bg : c.bgl) || (c.theme === 'dark' ? '#061638' : '#ffffff'); }
    function autoText(c) { var bg = hexRgb(activeBg(c)), deep = hexRgb(c.b); return ratio(deep, bg) >= 4.5 ? deep : (ratio([255, 255, 255], bg) >= ratio([17, 24, 39], bg) ? [255, 255, 255] : [17, 24, 39]); }
    function setBg(x) { var dark = ratio([255, 255, 255], hexRgb(x)) > ratio([0, 0, 0], hexRgb(x)); Brand.cur.theme = dark ? 'dark' : 'light'; Brand.cur[dark ? 'bg' : 'bgl'] = x; Brand.render(r); Brand.refresh(); }
    function swatches(list, current, onPick, label) {
      var w = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': label });
      list.forEach(function (t) {
        var on = (current || '').toLowerCase() === t[0], auto = t[0] === '';
        var b = h('button', { type: 'button', class: 'sw' + (on ? ' on' : '') + (auto ? ' sw-auto' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false', title: t[1], 'aria-label': t[1] }, auto ? h('span', { text: 'A' }) : null);
        if (!auto) b.style.background = t[0]; b.addEventListener('click', function () { onPick(t[0]); }); w.appendChild(b);
      }); return w;
    }
    function badge(name, rt, need) {
      var lvl = rt >= 7 ? ['ok', 'Excellent'] : rt >= need ? ['ok', 'Readable'] : rt >= 3 ? ['warn', 'Low contrast'] : ['bad', 'Hard to read'];
      return h('div', { class: 'contrast ' + lvl[0], role: 'status' }, h('strong', { text: name + ': ' }), lvl[1] + ' (' + rt.toFixed(1) + ':1)', rt < need ? h('span', { text: rt >= 3 ? ' - try a stronger colour' : ' - choose a different colour' }) : null);
    }
    var ca = h('input', { type: 'color', value: B.a, 'aria-label': 'Accent colour' }), cb = h('input', { type: 'color', value: B.b, 'aria-label': 'Deep colour' });
    ca.addEventListener('input', function () { Brand.cur.a = ca.value; Brand.render(r); Brand.refresh(); }); cb.addEventListener('input', function () { Brand.cur.b = cb.value; Brand.render(r); Brand.refresh(); });
    var bgNow = activeBg(B), cbg = h('input', { type: 'color', value: bgNow, 'aria-label': 'Custom background colour' });
    cbg.addEventListener('change', function () { setBg(cbg.value); });
    var tNow = B.text || '', ctx = h('input', { type: 'color', value: tNow || '#111827', 'aria-label': 'Custom text colour' });
    ctx.addEventListener('change', function () { Brand.cur.text = ctx.value; Brand.render(r); Brand.refresh(); });
    var presets = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Slide style preset' });
    [['light', 'Light preset', '#ffffff'], ['dark', 'Dark preset', '#061638']].forEach(function (t) {
      var on = B.theme === t[0] && bgNow.toLowerCase() === t[2], b = h('button', { type: 'button', class: on ? 'on' : '', role: 'radio', 'aria-checked': on ? 'true' : 'false', text: t[1] });
      b.addEventListener('click', function () { Brand.cur.theme = t[0]; Brand.cur[t[0] === 'dark' ? 'bg' : 'bgl'] = t[2]; Brand.cur.text = ''; Brand.render(r); Brand.refresh(); }); presets.appendChild(b);
    });
    var bgRgb = hexRgb(bgNow), txRgb = B.text ? hexRgb(B.text) : autoText(B);
    left.appendChild(h('section', { class: 'card', 'data-sec': 'colours' }, h('h2', { text: 'Colours' }),
      h('div', { class: 'colrow' }, h('strong', { text: 'Start from' }), presets),
      h('div', { class: 'colrow' }, h('strong', { text: 'Slide background' }), swatches(BGS, bgNow, setBg, 'Slide background colour'), h('label', { class: 'inl' }, 'Custom ', cbg)),
      h('div', { class: 'colrow' }, h('strong', { text: 'Text colour' }), swatches(TXS, tNow, function (x) { Brand.cur.text = x; Brand.render(r); Brand.refresh(); }, 'Text colour'), h('label', { class: 'inl' }, 'Custom ', ctx)),
      h('div', { class: 'colrow' }, h('strong', { text: 'Brand colours' }), h('label', { class: 'inl' }, 'Accent ', ca), h('label', { class: 'inl' }, 'Deep ', cb)),
      h('div', { class: 'contrasts' }, badge('Text on background', ratio(txRgb, bgRgb), 4.5), badge('Accent on background', ratio(hexRgb(B.a), bgRgb), 3)),
      h('p', { class: 'hint', text: 'Automatic text stays readable on any background. Choose a text colour only if you need one.' })));

    /* layouts */
    var lays = h('div', { class: 'layouts', role: 'radiogroup', 'aria-label': 'Default slide layout' });
    r.layouts.forEach(function (k) {
      var on = B.layout === k, b = h('button', { type: 'button', class: 'lay' + (on ? ' on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false' }, h('strong', { text: LAYOUT_INFO[k][0] }), h('span', { text: LAYOUT_INFO[k][1] }));
      b.addEventListener('click', function () { Brand.cur.layout = k; Brand.render(r); Brand.refresh(); }); lays.appendChild(b);
    });
    left.appendChild(h('section', { class: 'card', 'data-sec': 'layout' }, h('h2', { text: 'Slide layout' }), lays,
      h('p', { class: 'hint', text: 'The default for explainer slides. Any single slide can use another layout while you review a script.' })));

    var save = btn('Use this look for new videos', Brand.editing ? '' : 'primary', function () {
      save.disabled = true; clear(msg);
      api('/brand', { method: 'PUT', body: Brand.form() }).then(function (x) { Brand.reset(x.brand); Brand.editing = null; return Brand.reloadKits(); }).then(function () { Brand.render(r); Brand.refresh(true); clear(Brand.msg).appendChild(msgBox('ok', 'Saved. New videos will use this look.')); say('Look saved for new videos'); })
        .catch(function (er) { save.disabled = false; msg.appendChild(msgBox('error', er.message)); });
    });
    // one section at a time: Logo, Cover, Colours, Layout
    var secNav = h('div', { class: 'subtabs secnav', role: 'tablist', 'aria-label': 'Part of the look' });
    [['logo', 'Logo'], ['cover', 'Cover'], ['colours', 'Colours'], ['layout', 'Layout']].forEach(function (t) {
      var on = Brand.sec === t[0];
      secNav.appendChild(h('button', { type: 'button', role: 'tab', class: 'subtab', 'aria-selected': on ? 'true' : 'false', tabindex: on ? '0' : '-1', text: t[1], onclick: function () { Brand.sec = t[0]; [].forEach.call(left.children, function (c) { if (c.dataset && c.dataset.sec) c.hidden = c.dataset.sec !== t[0]; }); [].forEach.call(secNav.children, function (b) { var o = b === this; b.setAttribute('aria-selected', o ? 'true' : 'false'); b.tabIndex = o ? 0 : -1; }, this); } }));
    });
    left.insertBefore(secNav, left.firstChild);
    [].forEach.call(left.children, function (c) { if (c.dataset && c.dataset.sec) c.hidden = c.dataset.sec !== Brand.sec; });
    var kitBox = Brand.kitSave(r, h('div', { 'aria-live': 'polite' }));
    if (!Brand.editing) { kitBox.hidden = true; var kb = btn('Save as a kit…', '', function () { kitBox.hidden = !kitBox.hidden; if (!kitBox.hidden) { var i = kitBox.querySelector('input'); if (i) i.focus(); } }); }
    left.appendChild(msg); if (Brand.editing) left.insertBefore(kitBox, secNav.nextSibling); else left.appendChild(kitBox);
    Brand.dirtyEl = h('span', { class: 'dirtystate', role: 'status' });
    Brand.discardBtn = btn('Discard changes', '', function () { Brand.discard(r); });
    left.appendChild(h('div', { class: 'row save-row' }, Brand.editing ? null : save, kb || null, Brand.discardBtn, Brand.dirtyEl, Brand.editing ? h('span', { class: 'small muted', text: 'Press Update at the top to keep them in the kit.' }) : null));

    Brand.img = h('img', { class: 'slide-prev', alt: 'Preview of a slide with the logo', width: '1280', height: '720' });
    Brand.prevState = h('div', { class: 'muted small', role: 'status' });
    right.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Preview' }), h('div', { class: 'slide-wrap' }, Brand.img), Brand.prevState,
      h('p', { class: 'hint', text: 'A sample slide drawn by the same code that renders your videos.' })));
    p.appendChild(h('div', { class: 'two brand-grid' }, left, right));
    Brand.refresh(true);
  },
  refresh: function (now) {
    clearTimeout(Brand.timer); Brand.paintDirty(); if (Brand.tab === 'kits') return; Brand.timer = setTimeout(function () {
      var seq = ++Brand.seq; if (Brand.prevState) Brand.prevState.textContent = 'Drawing preview...';
      fetch('/api/brand/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ brand: Brand.form() }) })
        .then(function (r) { if (!r.ok) throw new Error('Preview failed'); return r.blob(); })
        .then(function (b) { if (seq !== Brand.seq || !Brand.img) return; var old = Brand.img.src; Brand.img.src = URL.createObjectURL(b); if (old && old.indexOf('blob:') === 0) URL.revokeObjectURL(old); Brand.prevState.textContent = ''; })
        .catch(function (e) { if (Brand.prevState) Brand.prevState.textContent = 'Could not draw the preview: ' + e.message; });
    }, now ? 0 : 350);
  }
};

/* A "Brand kit" choice for one video: the look in use, or any saved kit. Hidden when no kit is saved. */
function kitPicker(label, hint) {
  var sel = h('select', { 'aria-label': label || 'Brand kit' }), wrap = field(label || 'Brand kit', sel, hint || 'The logo, colours and slide look for this video. Manage kits on Brand & slides.');
  wrap.hidden = true;
  api('/brand/kits').then(function (k) {
    if (!k.kits.length) return; clear(sel);
    var using = k.kits.filter(function (x) { return x.id === k.in_use; })[0];
    sel.appendChild(h('option', { value: '', text: 'The look in use for new videos' + (using ? ' (' + using.name + ')' : '') }));
    k.kits.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (x) { if (x.id !== k.in_use) sel.appendChild(h('option', { value: x.id, text: x.name })); });
    wrap.hidden = sel.options.length < 2;
  }).catch(function () {});
  return { el: wrap, value: function () { return sel.value; }, select: sel };
}

/* ---------- Rates (Settings) ---------- */
var Rates = {
  mode: 'ai', voice: 'piper',
  loadTable: function () {
    var c = Rates.tcard; if (!c) return;
    api('/estimate/table').then(function (t) { Rates.table = t; Rates.paintTable(); }).catch(function (e) { clear(c).appendChild(msgBox('error', 'Could not load the cost table: ' + e.message)); });
  },
  paintTable: function () {
    var c = Rates.tcard, t = Rates.table; if (!c || !t) return; clear(c); c.appendChild(h('h2', { text: 'Estimated cost by video length' }));
    c.appendChild(h('p', { class: 'muted', text: 'What one video (the long video and its vertical Short) costs to make at the current rates. Choose how it is captured and which voice it uses.' }));
    var m = select([{ value: 'ai', label: 'The AI walks through it' }, { value: 'manual', label: 'I walk through it myself' }], Rates.mode), v = select([{ value: 'piper', label: 'Piper (free)' }, { value: 'openai', label: 'OpenAI' }, { value: 'elevenlabs', label: 'ElevenLabs' }], Rates.voice);
    m.addEventListener('change', function () { Rates.mode = m.value; Rates.paintTable(); }); v.addEventListener('change', function () { Rates.voice = v.value; Rates.paintTable(); });
    c.appendChild(h('div', { class: 'row' }, field('Capture', m), field('Voice', v)));
    function range(lo, hi) { return lo === hi ? money(lo) : money(lo) + ' to ' + money(hi); }
    var tb = h('tbody');
    t.rows.forEach(function (r) {
      var cl = r.claude[Rates.mode], vo = r.voice[Rates.voice], lo = cl.low + vo, hi = cl.high + vo;
      tb.appendChild(h('tr', null, h('th', { scope: 'row', text: Math.round(r.length_s / 60) + ' minutes' }), h('td', { text: range(cl.low, cl.high) }), h('td', { text: money(vo) }), h('td', null, h('strong', { text: range(lo, hi) }))));
    });
    c.appendChild(h('div', { class: 'tablewrap' }, h('table', { class: 'ratetable' }, h('thead', null, h('tr', null, h('th', { text: 'Video length' }), h('th', { text: 'Claude (planning and script)' }), h('th', { text: 'Voice-over' }), h('th', { text: 'Estimated total' }))), tb)));
    c.appendChild(h('p', { class: 'hint', text: 'Rendering is free (it runs on this machine). Claude costs are a range because the number of steps a site needs varies. Prices as of ' + t.rates_as_of + '. Piper costs nothing; update the rates below if a provider changes its prices.' }));
  },
  mount: function (host) {
    var tcard = h('section', { class: 'card' }, h('h2', { text: 'Estimated cost by video length' }), h('div', { class: 'loading', text: 'Loading...' }));
    Rates.tcard = tcard; host.appendChild(tcard); Rates.loadTable();
    var card = h('section', { class: 'card' }, h('h2', { text: 'Cost rates' }), h('div', { class: 'loading', text: 'Loading rates...' })); host.appendChild(card);
    api('/rates').then(function (x) { Rates.render(card, x.rates); }).catch(function (e) { clear(card).appendChild(msgBox('error', e.message)); });
  },
  render: function (card, R) {
    clear(card); card.appendChild(h('h2', { text: 'Cost rates' }));
    card.appendChild(h('p', { class: 'muted', text: 'These prices drive the estimates shown before a video is made. They are list prices as of ' + R.as_of + '. Correct them here if a provider changes its prices or your plan differs.' }));
    card.appendChild(Rates.sync(card, R));
    var inputs = {};
    function num(v) { var i = h('input', { type: 'text', inputmode: 'decimal', value: String(v), class: 'num' }); return i; }
    var t1 = h('table', { class: 'ratetable' }, h('thead', null, h('tr', null, h('th', { text: 'Claude model' }), h('th', { text: 'Input, $ per million tokens' }), h('th', { text: 'Output, $ per million tokens' }))), h('tbody'));
    Object.keys(R.claude).forEach(function (m) { var a = num(R.claude[m].in), b = num(R.claude[m].out); inputs['c:' + m] = [a, b]; t1.tBodies[0].appendChild(h('tr', null, h('th', { scope: 'row', text: modelName(m) }), h('td', null, a), h('td', null, b))); });
    var t2 = h('table', { class: 'ratetable' }, h('thead', null, h('tr', null, h('th', { text: 'Voice' }), h('th', { text: '$ per minute of speech' }), h('th', { text: '$ per 1,000 characters' }))), h('tbody'));
    Object.keys(R.voice).forEach(function (k) { var a = num(R.voice[k].per_minute), b = num(R.voice[k].per_1k_chars); inputs['v:' + k] = [a, b]; t2.tBodies[0].appendChild(h('tr', null, h('th', { scope: 'row' }, VOICE_NAME[k] || k, h('small', { text: R.voice[k].note || '' })), h('td', null, a), h('td', null, b))); });
    card.appendChild(h('div', { class: 'tablewrap' }, t1)); card.appendChild(h('div', { class: 'tablewrap' }, t2));
    var msg = h('div', { role: 'status' });
    var save = btn('Save rates', 'primary', function () {
      var body = { as_of: new Date().toISOString().slice(0, 10), claude: {}, voice: {} };
      Object.keys(inputs).forEach(function (k) { var v = inputs[k], key = k.slice(2); if (k[0] === 'c') body.claude[key] = { in: v[0].value, out: v[1].value }; else body.voice[key] = { per_minute: v[0].value, per_1k_chars: v[1].value }; });
      save.disabled = true; api('/rates', { method: 'PUT', body: body }).then(function (x) { save.disabled = false; Rates.render(card, x.rates); card.appendChild(msgBox('ok', 'Rates saved.')); Rates.loadTable(); }).catch(function (er) { save.disabled = false; clear(msg).appendChild(msgBox('error', er.message)); });
    });
    card.appendChild(msg); card.appendChild(h('div', { class: 'row' }, save));
  },

  // Pull today's prices from the providers' pricing pages: show them next to what is saved, then apply with one click
  sync: function (card, R) {
    var box = h('div', { class: 'ratesync', 'aria-live': 'polite' });
    var go = btn('Update rates from Claude, OpenAI and ElevenLabs', 'primary', function () {
      go.disabled = true; go.textContent = 'Reading the pricing pages\u2026'; clear(box);
      api('/rates/refresh', { method: 'POST' }).then(function (r) { Rates.showFound(card, box, r); }).catch(function (e) { box.appendChild(msgBox('error', 'Could not read the pricing pages: ' + e.message)); })
        .then(function () { go.disabled = false; go.textContent = 'Update rates from Claude, OpenAI and ElevenLabs'; });
    });
    return h('div', { class: 'ratesync-wrap' }, h('div', { class: 'row' }, go), h('p', { class: 'hint', text: 'No typing: the studio reads each provider\u2019s pricing page and shows what it finds next to your saved rates. You choose whether to apply them. Costs a fraction of a cent.' }), box);
  },
  showFound: function (card, box, r) {
    clear(box);
    var cur = r.current, f = r.found, rows = [], bad = false;
    Object.keys(f.claude || {}).forEach(function (id) { var o = cur.claude[id] || {}; rows.push({ k: 'c:' + id, label: id + ' input / output ($ per million tokens)', was: '$' + (+o.in) + ' / $' + (+o.out), now: '$' + f.claude[id].in + ' / $' + f.claude[id].out, same: o.in === f.claude[id].in && o.out === f.claude[id].out, ok: f.claude[id].verified }); });
    if (f.voice.openai) rows.push({ k: 'v:openai', label: 'OpenAI voice ($ per minute)', was: String(cur.voice.openai.per_minute), now: String(f.voice.openai.per_minute), same: cur.voice.openai.per_minute === f.voice.openai.per_minute, ok: f.voice.openai.verified, note: f.voice.openai.note });
    if (f.voice.elevenlabs) rows.push({ k: 'v:elevenlabs', label: 'ElevenLabs voice ($ per 1,000 characters)', was: String(cur.voice.elevenlabs.per_1k_chars), now: String(f.voice.elevenlabs.per_1k_chars), same: cur.voice.elevenlabs.per_1k_chars === f.voice.elevenlabs.per_1k_chars, ok: f.voice.elevenlabs.verified, note: f.voice.elevenlabs.note });
    (r.sources || []).forEach(function (s) { if (!s.ok) { bad = true; box.appendChild(msgBox('warn', s.name + ': could not be read (' + s.error + '). Its rates were left as they are.')); } });
    if (!rows.length) { box.appendChild(msgBox('error', 'No prices could be read from the pages, so nothing was changed.')); return; }
    var tb = h('tbody'), picks = {};
    rows.forEach(function (x) {
      var cb = h('input', { type: 'checkbox', 'aria-label': 'Apply ' + x.label }); cb.checked = !x.same && x.ok; cb.disabled = x.same; picks[x.k] = cb;
      tb.appendChild(h('tr', null, h('td', null, cb), h('th', { scope: 'row', text: x.label }), h('td', { text: x.was }), h('td', { text: x.now }),
        h('td', null, h('span', { class: 'badge ' + (x.same ? 'st-done' : x.ok ? 'st-review' : 'st-failed'), text: x.same ? 'No change' : x.ok ? 'Found on the page' : 'Not verified' }), x.note ? h('div', { class: 'hint', text: x.note }) : null)));
    });
    box.appendChild(h('div', { class: 'tablewrap' }, h('table', { class: 'ratetable' }, h('thead', null, h('tr', null, h('th', { text: 'Apply' }), h('th', { text: 'Rate' }), h('th', { text: 'Saved now' }), h('th', { text: 'Found today' }), h('th', { text: 'Check' }))), tb)));
    box.appendChild(h('p', { class: 'hint', text: 'Sources: ' + (r.sources || []).map(function (s) { return s.name + ' (' + s.url + ')'; }).join('; ') + '. "Not verified" means the number was not found word for word on the page: check it before applying.' }));
    var apply = btn('Apply the ticked rates', 'primary', function () {
      var body = { as_of: new Date().toISOString().slice(0, 10), claude: {}, voice: {} };
      Object.keys(cur.claude).forEach(function (id) { body.claude[id] = { in: cur.claude[id].in, out: cur.claude[id].out }; });
      Object.keys(cur.voice).forEach(function (k) { body.voice[k] = { per_minute: cur.voice[k].per_minute, per_1k_chars: cur.voice[k].per_1k_chars }; });
      Object.keys(picks).forEach(function (k) {
        if (!picks[k].checked) return; var id = k.slice(2);
        if (k[0] === 'c') body.claude[id] = { in: f.claude[id].in, out: f.claude[id].out };
        else if (id === 'openai') body.voice.openai.per_minute = f.voice.openai.per_minute; else body.voice.elevenlabs.per_1k_chars = f.voice.elevenlabs.per_1k_chars;
      });
      apply.disabled = true;
      api('/rates', { method: 'PUT', body: body }).then(function (x) { say('Rates updated'); Rates.render(card, x.rates); card.appendChild(msgBox('ok', 'Rates updated from the pricing pages.')); Rates.loadTable(); })
        .catch(function (er) { apply.disabled = false; box.appendChild(msgBox('error', er.message)); });
    });
    box.appendChild(h('div', { class: 'row' }, apply, btn('Discard', '', function () { clear(box); })));
  }
};

window.addEventListener('beforeunload', function (e) { if (typeof Brand !== 'undefined' && Brand.isDirty && Brand.isDirty()) { e.preventDefault(); e.returnValue = ''; } });
