'use strict';
/* AI Video Production Studio: cost estimates and confirmation, the Brand & slides page, and the rates editor. */

/* ---------- money and estimates ---------- */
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
  } else if (est.stage === 'rewrite' || est.stage === 'add-slide' || est.stage === 'brief-check' || est.stage === 'deck-narration') {
    var cw = est.claude || {};
    if (est.stage === 'rewrite') row('Claude: script writer', modelName((cw.script_writer || {}).model) + ' rewrites this one card', est.total_low, est.total_high);
    else if (est.stage === 'brief-check') row('Claude: checks your brief against the app', 'One quick read. Nothing is recorded.', est.total_low, est.total_high);
    else if (est.stage === 'deck-narration') row('Claude: writes the narration', modelName((cw.script_writer || {}).model) + ' reads the slides and writes what is said over each', est.total_low, est.total_high);
    else row('Claude: finds the screen and writes the slide', 'Opens the app, finds the screen, captures it, then drafts the slide', est.total_low, est.total_high);
  } else {
    row('Voice-over', VOICE_NAME[est.voice_engine] + ', about ' + (est.characters || 0).toLocaleString() + ' characters (' + (est.minutes || 0).toFixed(1) + ' min of speech)', est.voice, est.voice);
    row('Rendering', 'Runs on this computer', 0, 0);
  }
  body.appendChild(h('tr', { class: 'total' }, h('th', { scope: 'row', text: 'Estimated total' }), h('td', { text: moneyRange(est.total_low, est.total_high) })));
  t.appendChild(body); return t;
}
function costPanel(est, title) {
  var box = h('div', { class: 'coststrip', role: 'group', 'aria-label': title || 'Estimated cost' });
  box.appendChild(h('div', { class: 'cost-h' }, h('strong', { text: title || 'Estimated cost' }), h('span', { class: 'muted small', text: Extras.ratesAge(est.rates_as_of) })));
  box.appendChild(costTable(est));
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
  load: function () {
    var p = document.getElementById('panel-brand'); if (!p._built) { p._built = true; clear(p); p.appendChild(h('div', { class: 'loading', text: 'Loading brand kit...' })); }
    api('/brand').then(function (r) { Brand.cur = r.brand; Brand.render(r); }).catch(function (e) { clear(p); p.appendChild(msgBox('error', 'Could not load the brand kit: ' + e.message)); });
  },
  form: function () { var b = Brand.cur; return { name: b.name, logo: b.logo, position: b.position, size: b.size, backing: b.backing, tone: b.tone, bg: b.bg, bgl: b.bgl, text: b.text || '', a: b.a, b: b.b, theme: b.theme, layout: b.layout }; },
  render: function (r) {
    var p = clear(document.getElementById('panel-brand')), B = Brand.cur, msg = h('div', { class: 'errslot', role: 'status' });
    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('h1', { text: 'Brand & slides' }), h('p', { class: 'muted', text: 'Set the logo and the slide look once. The studio applies them to every frame of every video, so the AI never has to.' }))));
    var left = h('div', { class: 'stack' }), right = h('aside', { class: 'preview-col' });

    /* logo */
    var file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', id: uid('lf'), class: 'sr-only' });
    var logoImg = h('img', { class: 'logo-prev', alt: 'Current logo', src: '/api/brand/logo?t=' + Date.now() });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0]; if (!f) return;
      if (f.size > 8 * 1024 * 1024) { clear(msg).appendChild(msgBox('error', 'That file is over 8 MB.')); return; }
      var rd = new FileReader();
      rd.onload = function () { api('/brand', { method: 'PUT', body: Object.assign(Brand.form(), { logo_base64: String(rd.result) }) }).then(function (x) { Brand.cur = x.brand; Brand.render(r); say('Logo uploaded'); }).catch(function (er) { clear(msg).appendChild(msgBox('error', er.message)); }); };
      rd.readAsDataURL(f);
    });
    var logoCard = h('section', { class: 'card' }, h('h2', { text: 'Logo' }),
      h('div', { class: 'logo-row' }, h('div', { class: 'logo-plate' }, logoImg),
        h('div', null, h('p', { class: 'small muted', text: B.logo === 'custom' ? 'Your uploaded logo is in use.' : 'The HelixAI logo is in use.' }),
          h('div', { class: 'row' }, h('label', { class: 'btn', for: file.id, text: 'Upload a different logo' }), B.custom_logo ? btn('Use the HelixAI logo', '', function () { Brand.cur.logo = 'helixai'; Brand.refresh(); Brand.render(r); }) : null, B.custom_logo && B.logo === 'helixai' ? btn('Use my uploaded logo', '', function () { Brand.cur.logo = 'custom'; Brand.refresh(); Brand.render(r); }) : null),
          h('p', { class: 'hint', text: 'PNG with a transparent background works best. A wide logo around 1,000 pixels or more stays sharp on the video.' }))), file);
    var bgNow = !B.backing ? (B.tone === 'white' ? 'clear-white' : B.tone === 'colour' ? 'clear' : 'clear-auto') : 'plate', bgSeg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Logo background' });
    [['plate', 'White plate'], ['clear-auto', 'Transparent, automatic'], ['clear', 'Transparent, coloured'], ['clear-white', 'Transparent, white']].forEach(function (t) {
      var on = bgNow === t[0], b = h('button', { type: 'button', class: on ? 'on' : '', role: 'radio', 'aria-checked': on ? 'true' : 'false', text: t[1] });
      b.addEventListener('click', function () { Brand.cur.backing = t[0] === 'plate'; Brand.cur.tone = t[0] === 'clear-white' ? 'white' : t[0] === 'clear' ? 'colour' : 'auto'; Brand.render(r); Brand.refresh(); }); bgSeg.appendChild(b);
    });
    logoCard.appendChild(h('div', { class: 'logo-bg' }, h('h3', { text: 'Logo background' }), bgSeg, h('p', { class: 'hint', text: 'Transparent draws the logo straight onto the video with no plate. Automatic checks each scene and uses the white logo over dark screens and the coloured logo over light ones.' })));
    left.appendChild(logoCard);

    /* placement */
    var posBtns = h('div', { class: 'posgrid', role: 'radiogroup', 'aria-label': 'Logo position' });
    ['tl', 'tr', 'bl', 'br'].forEach(function (k) {
      var b = h('button', { type: 'button', class: 'pos pos-' + k + (B.position === k ? ' on' : ''), role: 'radio', 'aria-checked': B.position === k ? 'true' : 'false', 'aria-label': POS_LABEL[k], title: POS_LABEL[k] }, h('span', { class: 'dot' }));
      b.addEventListener('click', function () { Brand.cur.position = k; Brand.render(r); Brand.refresh(); });
      posBtns.appendChild(b);
    });
    var size = select([{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], B.size);
    size.addEventListener('change', function () { Brand.cur.size = size.value; Brand.refresh(); });
    left.appendChild(h('section', { class: 'card' }, h('h2', { text: 'Logo placement' }),
      h('div', { class: 'place-row' }, h('div', null, h('div', { class: 'miniframe' }, posBtns), h('div', { class: 'hint', text: POS_LABEL[B.position] + (' (on the vertical Short a bottom position moves to the top so it clears the captions)') })),
        h('div', { class: 'grow' }, field('Size', size),
          h('p', { class: 'hint', text: 'The logo appears on every frame. The opening and closing frames show it large, so the corner stamp steps aside there.' })))));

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
    left.appendChild(h('section', { class: 'card' }, h('h2', { text: 'Colours and theme' }),
      h('div', { class: 'colrow' }, h('strong', { text: 'Start from' }), presets),
      h('div', { class: 'colrow' }, h('strong', { text: 'Slide background' }), swatches(BGS, bgNow, setBg, 'Slide background colour'), h('label', { class: 'inl' }, 'Custom ', cbg)),
      h('div', { class: 'colrow' }, h('strong', { text: 'Text colour' }), swatches(TXS, tNow, function (x) { Brand.cur.text = x; Brand.render(r); Brand.refresh(); }, 'Text colour'), h('label', { class: 'inl' }, 'Custom ', ctx)),
      h('div', { class: 'colrow' }, h('strong', { text: 'Brand colours' }), h('label', { class: 'inl' }, 'Accent ', ca), h('label', { class: 'inl' }, 'Deep ', cb)),
      h('div', { class: 'contrasts' }, badge('Text on background', ratio(txRgb, bgRgb), 4.5), badge('Accent on background', ratio(hexRgb(B.a), bgRgb), 3)),
      h('p', { class: 'hint', text: 'Automatic text is chosen to stay readable on any background: the deep colour when it reads well, otherwise white or near-black. Choose a custom text colour only if you need one.' })));

    /* layouts */
    var lays = h('div', { class: 'layouts', role: 'radiogroup', 'aria-label': 'Default slide layout' });
    r.layouts.forEach(function (k) {
      var on = B.layout === k, b = h('button', { type: 'button', class: 'lay' + (on ? ' on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false' }, h('strong', { text: LAYOUT_INFO[k][0] }), h('span', { text: LAYOUT_INFO[k][1] }));
      b.addEventListener('click', function () { Brand.cur.layout = k; Brand.render(r); Brand.refresh(); }); lays.appendChild(b);
    });
    left.appendChild(h('section', { class: 'card' }, h('h2', { text: 'Default slide layout' }), lays,
      h('p', { class: 'hint', text: 'Used for the explainer slides between the screens. You can pick a different layout for any single slide while you review a script.' })));

    var save = btn('Save brand kit', 'primary', function () {
      save.disabled = true; clear(msg);
      api('/brand', { method: 'PUT', body: Brand.form() }).then(function (x) { Brand.cur = x.brand; save.disabled = false; msg.appendChild(msgBox('ok', 'Saved. New videos will use this brand kit.')); say('Brand kit saved'); })
        .catch(function (er) { save.disabled = false; msg.appendChild(msgBox('error', er.message)); });
    });
    var reset = btn('Reset to HelixAI defaults', '', function () {
      api('/brand', { method: 'PUT', body: { name: 'HelixAI', logo: 'helixai', position: 'br', size: 'medium', backing: true, tone: 'auto', bg: '#061638', bgl: '#ffffff', text: '', a: '#0090D0', b: '#002264', theme: 'light', layout: 'columns' } }).then(function (x) { Brand.cur = x.brand; Brand.render(r); say('Defaults restored'); });
    });
    left.appendChild(msg); left.appendChild(h('div', { class: 'row save-row' }, save, reset));

    Brand.img = h('img', { class: 'slide-prev', alt: 'Preview of a slide with the logo', width: '1280', height: '720' });
    Brand.prevState = h('div', { class: 'muted small', role: 'status' });
    right.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Preview' }), h('div', { class: 'slide-wrap' }, Brand.img), Brand.prevState,
      h('p', { class: 'hint', text: 'A sample slide drawn by the same code that renders your videos.' })));
    p.appendChild(h('div', { class: 'two brand-grid' }, left, right));
    Brand.refresh(true);
  },
  refresh: function (now) {
    clearTimeout(Brand.timer); Brand.timer = setTimeout(function () {
      var seq = ++Brand.seq; if (Brand.prevState) Brand.prevState.textContent = 'Drawing preview...';
      fetch('/api/brand/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ brand: Brand.form() }) })
        .then(function (r) { if (!r.ok) throw new Error('Preview failed'); return r.blob(); })
        .then(function (b) { if (seq !== Brand.seq || !Brand.img) return; var old = Brand.img.src; Brand.img.src = URL.createObjectURL(b); if (old && old.indexOf('blob:') === 0) URL.revokeObjectURL(old); Brand.prevState.textContent = ''; })
        .catch(function (e) { if (Brand.prevState) Brand.prevState.textContent = 'Could not draw the preview: ' + e.message; });
    }, now ? 0 : 350);
  }
};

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
