/* Guided tour for the demo. A callout points at the next thing to click, says what is happening,
   and moves on by itself when that step is done. The brief and the Slides link are filled in for you.
   Three tours, one for each way of making a video: film an app (Meridian CRM), narrate a presentation, explain a document. Nothing here changes the studio's own pages. */
(function () {
  'use strict';
  var BRIEF = 'Show the key functions of Meridian CRM for a new sales user. Start on the pipeline board and explain how deals move through the stages. ' +
    'Open a deal record and show its value, owner and next step. Then show the companies and contacts behind the deals, and finish with the AI agents ' +
    'that draft follow-ups and flag deals at risk. Friendly and clear, for someone on their first day.';
  var SLIDES = 'https://docs.google.com/presentation/d/1aFtquRpgYZCARM2EuzYt3CnDzPsXdAaj/edit', SLIDES_NAME = 'HelixAI Consulting – Company Overview';
  var DOC_NAME = 'HelixAI-Consulting-Overview.pdf';
  // The sample document: a stand-in PDF put into the file box, as if it had been chosen (the demo does not read its contents)
  function docInput() { return document.querySelector('#panel-new .doccard input[type=file]'); }
  function putDoc() {
    var inp = docInput(); if (!inp || (inp.files && inp.files.length)) return;
    try { var dt = new DataTransfer(); dt.items.add(new File(['%PDF-1.4 sample'], DOC_NAME, { type: 'application/pdf' })); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
  }
  function docTab() { return byText('#panel-new [role=tab]', /^Explain a document/); }
  function slidesUrl() { return all('#panel-new input[type=url]').filter(function (u) { return vis(u) && !u.closest('.doccard'); })[0] || null; }
  function wizBtn(re) { return byText('#panel-new .wizpanel:not([hidden]) button', re); }

  /* ---- finding things on the page ---- */
  function vis(el) { return !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'); }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function byText(sel, re, root) { return all(sel, root).filter(function (e) { return vis(e) && re.test(e.textContent.trim()); })[0] || null; }
  function dlg() { return document.querySelector('#lightbox-root .lightbox'); }
  function dlgYes() { var d = dlg(); if (!d) return null; var b = all('button.primary', d).filter(vis); return b[b.length - 1] || null; }
  function nextBtn() { return byText('#panel-new button', /^Next(: [a-z ]+)?$/); }
  function curStep() { var c = all('#panel-new .wizsteps button.now').filter(vis)[0]; return c ? c.textContent : ''; }
  function vidTab(re) { return byText('main [role=tab]', re); }
  function tabOn(el) { return !!el && (el.getAttribute('aria-selected') === 'true' || el.classList.contains('on')); }
  function status() { return window.D && D.video && location.hash.indexOf('#video/') === 0 ? D.video.status : ''; }
  function onVideo() { return location.hash.indexOf('#video/') === 0; }
  function setVal(el, v) { if (!el || el.value.trim()) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
  function renderBtn() { var b = all('main .stickybar button.primary').filter(vis); return b.filter(function (x) { return /^Render/.test(x.textContent.trim()); })[0] || b[0] || null; }
  function playing() { var v = all('main video').filter(vis)[0]; return v || null; }

  /* ---- the steps ---- */
  var common = {
    toRender: { title: 'Open the Render tab', text: 'Happy with the words? Click the <b>Render</b> tab to turn the script into the finished video.',
      target: function () { return vidTab(/^Render$/); }, done: function () { return tabOn(vidTab(/^Render$/)); } },
    render: { title: 'Render the video', text: 'Rendering adds the voice-over, your brand and the slides, and runs on this computer. Press <b>Render</b>.',
      target: renderBtn, done: function () { return !!dlg(); } },
    renderPrice: { title: 'Confirm the price', text: 'The voice-over is the only paid part. You see the cost first, and nothing is charged until you confirm. Press the blue button.',
      target: dlgYes, done: function () { return !dlg() && /rendering|done/.test(status()); } },
    rendering: { title: 'Rendering', auto: true, text: 'The studio is building the video step by step. Watch the progress bar. It takes about ten seconds here.',
      target: function () { return document.querySelector('main .bar'); }, done: function () { return status() === 'done'; } }
  };
  var TOURS = {
    film: [
      { title: 'Start a new video', text: 'Everything starts on the <b>New video</b> tab. Click it.',
        target: function () { return document.getElementById('tab-new'); }, done: function () { return location.hash === '#new' && !!byText('#panel-new [role=tab]', /^Film an app/); } },
      { title: 'Choose what to film', text: '<b>Film an app</b> lets an AI camera operator drive a web app and capture its screens. Meridian CRM is already chosen. Press <b>Next: brief</b>.',
        enter: function () { var t = byText('#panel-new [role=tab]', /^Film an app/); if (t && !tabOn(t)) t.click(); },
        target: nextBtn, done: function () { return vis(document.querySelector('#panel-new textarea')); } },
      { title: 'The prompt', text: 'This is the prompt: it tells the AI what to film, in what order and for whom. We have put in the sample prompt for Meridian CRM, so read it or change it. Then press <b>Next: voice and look</b> and the AI checks it against the app.',
        enter: function () { setVal(all('#panel-new textarea').filter(vis)[0], BRIEF); },
        target: function () { return dlg() ? null : nextBtn(); }, beside: function () { return all('#panel-new textarea').filter(vis)[0]; },
        done: function () { return !!dlg() || /Voice/.test(curStep()); } },
      { title: 'Every AI step shows its price', text: 'Before anything uses the AI you see what it costs, and nothing is charged if you cancel. Press <b>Check it</b>.',
        target: dlgYes, done: function () { return !dlg() && /Voice/.test(curStep()); } },
      { title: 'Voice and look', text: 'The brief fits the app. Here you pick the length, the voice and the brand. The defaults are fine, so press <b>Next: start</b>.',
        target: nextBtn, done: function () { return /Start/.test(curStep()); } },
      { title: 'Check and start', text: 'A summary of your choices and the estimated cost. Press <b>Plan and record</b>.',
        target: function () { return dlg() ? null : byText('#panel-new button', /^Plan and record$/); }, done: function () { return !!dlg(); } },
      { title: 'Confirm the price', text: 'This is the cost of the AI walkthrough and the script. Press the blue button to start recording.',
        target: dlgYes, done: onVideo },
      { title: 'Recording', auto: true, text: 'The AI camera operator is now driving Meridian CRM: it opens pages, clicks and captures the screens you asked for. Every action appears in the activity log. This takes about 25 seconds here.',
        target: function () { var l = document.querySelector('main .log'); return l && (l.closest('details, .card') || l); }, done: function () { return status() === 'review'; } },
      { title: 'Review the slides', text: 'The first draft is ready. Each slide pairs a captured screen with its narration. Click a slide on the left to read it. You can edit the words or ask the AI to improve a slide.',
        target: function () { return document.querySelector('main .rv-item') || document.querySelector('main details.cardrow'); }, dock: true, wait: 6, done: function () { return false; } },
      common.toRender, common.render, common.renderPrice, common.rendering,
      { title: 'Your video is ready', text: 'It is on <b>Watch &amp; download</b>. Press play: this is a real video the studio made of Meridian CRM, narrated and in your brand. Most videos also get a vertical Short.', target: function () { return playing() || vidTab(/^Watch/); }, end: 'deck' }
    ],
    doc: [
      { title: 'Start a new video', text: 'Click <b>New video</b>.',
        target: function () { return document.getElementById('tab-new'); }, done: function () { return location.hash === '#new' && !!docTab(); } },
      { title: 'Explain a document', text: 'The third way: give the studio a PDF or a web page, such as a report, a press release or a company overview, and the AI builds a narrated deck that explains it. Click <b>Explain a document</b>.',
        target: docTab, done: function () { return vis(docInput()); } },
      { title: 'Your document', text: 'We have chosen the sample PDF, a HelixAI company overview. Reading it is free. Press <b>Read the content</b>.',
        enter: putDoc, target: function () { return wizBtn(/^Read the content$/); }, done: function () { return !!wizBtn(/^Next: slides$/); } },
      { title: 'Who is it for?', auto: true, text: 'The AI reads the start of the document and suggests the audience, the goal and the call to action. This is a small paid step, agreed by the tick box on the first step. Change anything that is not right.',
        target: function () { return document.querySelector('#panel-new .sugmsg'); }, done: function () { var m = document.querySelector('#panel-new .sugmsg .msg'); return !!m; } },
      { title: 'Audience and goal', text: 'Leave a box empty and the AI works it out from the document. Press <b>Next: slides</b>.',
        target: function () { return wizBtn(/^Next: slides$/); }, done: function () { return !!wizBtn(/^Next: look$/); } },
      { title: 'How much goes on the slides', text: 'We have set 10 slides, to match the sample. The levers set the number of slides, the words per slide, how much the deck leans on figures, and the speaker notes. Every figure on a slide must be in the document, or the deck is sent back. Press <b>Next: look</b>.',
        enter: function () { var r = document.querySelector('#panel-new .doccard input[type=range][min="3"][max="15"]'); if (r && r.value !== '10') { r.value = '10'; r.dispatchEvent(new Event('input', { bubbles: true })); } },
        target: function () { return wizBtn(/^Next: look$/); }, done: function () { return !!wizBtn(/^Next: review and build$/); } },
      { title: 'Your brand', text: 'The deck and the video use a <b>brand kit</b>: your logo, colours, cover and slide layouts. We have chosen the <b>HelixAI Consulting</b> kit. Below it you set the tone, the visual energy, light or dark slides, charts or big numbers, and pictures. Press <b>Next: review and build</b>.',
        enter: function () { var s = all('#panel-new .doccard .wizpanel:not([hidden]) select').filter(function (x) { return [].some.call(x.options, function (o) { return o.value === 'K-HELIXAI'; }); })[0]; if (s && s.value !== 'K-HELIXAI') { s.value = 'K-HELIXAI'; s.dispatchEvent(new Event('change', { bubbles: true })); } },
        beside: function () { var s = all('#panel-new .doccard .wizpanel:not([hidden]) select')[0]; return s ? (s.closest('.field') || s) : null; },
        target: function () { return wizBtn(/^Next: review and build$/); }, done: function () { return !!wizBtn(/^Build the deck$/); } },
      { title: 'Review and build', text: 'One sentence sums up the deck you will get, with the voice and the estimated cost. Press <b>Build the deck</b>.',
        target: function () { return dlg() ? null : wizBtn(/^Build the deck$/); }, done: function () { return !!dlg(); } },
      { title: 'Confirm the price', text: 'Building the deck is one call to the AI. Press the blue button.',
        target: dlgYes, done: onVideo },
      { title: 'Building the deck', auto: true, text: 'The AI writes the slides, speaker notes and narration from the document, the studio checks the figures, then draws an editable PowerPoint deck in the HelixAI Consulting brand kit. About 15 seconds here.',
        target: function () { var l = document.querySelector('main .log'); return l && (l.closest('details, .card') || l); }, done: function () { return status() === 'review'; } },
      { title: 'Slides and narration', text: 'Every slide with the words the narrator will say. You can edit them, download the .pptx to change it in PowerPoint or Google Slides and put it back, or change the levers and rebuild.',
        target: function () { return document.querySelector('main .deckfile') || document.querySelector('main .card'); }, dock: true, wait: 6, done: function () { return false; } },
      common.toRender, common.render, common.renderPrice, common.rendering,
      { title: 'Your video is ready', text: 'It is on <b>Watch &amp; download</b>. Press play: the document is now a narrated video in your brand, with an editable deck to go with it.', target: function () { return playing() || vidTab(/^Watch/); }, end: 'film' }
    ],
    deck: [
      { title: 'Start a new video', text: 'Click <b>New video</b>.',
        target: function () { return document.getElementById('tab-new'); }, done: function () { return location.hash === '#new' && !!byText('#panel-new [role=tab]', /^Narrate a presentation/); } },
      { title: 'Narrate a presentation', text: 'A slide deck can become a narrated video too. Click <b>Narrate a presentation</b>.',
        target: function () { return byText('#panel-new [role=tab]', /^Narrate a presentation/); },
        done: function () { return !!byText('#panel-new [role=radio]', /^Google Slides link$/); } },
      { title: 'Your slides', text: 'You can upload a PowerPoint file or paste a Google Slides link. We have pasted the sample deck, the HelixAI company overview (open it from the sample box to see the slides). Press <b>Next: voice and look</b>.',
        enter: function () { var r = byText('#panel-new [role=radio]', /^Google Slides link$/); if (r && r.getAttribute('aria-checked') !== 'true') r.click(); setVal(slidesUrl(), SLIDES); },
        target: function () { return wizBtn(/^Next: voice and look$/); }, done: function () { return !!wizBtn(/^Next: review$/); } },
      { title: 'Voice and look', text: 'Pick the voice and the brand kit. The defaults are fine. Press <b>Next: review</b>.',
        target: function () { return wizBtn(/^Next: review$/); }, done: function () { return !!byText('#panel-new button', /^Read the presentation$/); } },
      { title: 'Read the slides', text: 'Reading the slides is free. Press <b>Read the presentation</b>.',
        target: function () { return byText('#panel-new button', /^Read the presentation$/); }, done: onVideo },
      { title: 'Reading the slides', auto: true, text: 'The studio reads every slide and its speaker notes. The notes become the starting narration. This takes a few seconds.',
        target: function () { return null; }, done: function () { return status() === 'review'; } },
      { title: 'Slides and narration', text: 'Each slide is shown exactly as it is in your file, with the words the narrator will say. The green bar shows that the spoken length fits the target.',
        target: function () { return byText('main .msg, main div, main p', /^Spoken length/) || document.querySelector('main .card'); }, dock: true, wait: 6, done: function () { return false; } },
      common.toRender, common.render, common.renderPrice, common.rendering,
      { title: 'Your video is ready', text: 'It is on <b>Watch &amp; download</b>. Press play: your presentation is now a narrated video in your brand.', target: function () { return playing() || vidTab(/^Watch/); }, end: 'doc' }
    ]
  };

  /* ---- sample prompt and sample slides, shown on the New video page ---- */
  function force(el, v) { if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.focus(); }
  function sampleBox(kind) {
    var box = el('div', { class: 'demo-sample', 'data-sample': kind });
    if (kind === 'prompt') {
      box.appendChild(el('div', { class: 'ds-k', text: 'Sample prompt' }));
      box.appendChild(el('p', { class: 'ds-t', text: BRIEF }));
      box.appendChild(el('div', { class: 'ds-row' }, [el('button', { type: 'button', class: 'btn small primary', text: 'Use this prompt', on: function () { force(all('#panel-new textarea').filter(vis)[0], BRIEF); } })]));
    } else {
      box.appendChild(el('div', { class: 'ds-k', text: 'Sample Google Slides' }));
      box.appendChild(el('p', { class: 'ds-t', html: '<b>' + SLIDES_NAME + '</b>: ten slides with speaker notes, the deck behind the sample presentation video.' }));
      box.appendChild(el('code', { class: 'ds-url', text: SLIDES }));
      box.appendChild(el('div', { class: 'ds-row' }, [
        el('button', { type: 'button', class: 'btn small primary', text: 'Use this link', on: function () { force(slidesUrl(), SLIDES); } }),
        el('a', { class: 'btn small', href: SLIDES, target: '_blank', rel: 'noopener', text: 'Open the slides ↗' })]));
    }
    return box;
  }
  function docSample() {
    var box = el('div', { class: 'demo-sample', 'data-sample': 'doc' });
    box.appendChild(el('div', { class: 'ds-k', text: 'Sample document' }));
    box.appendChild(el('p', { class: 'ds-t', html: '<b>' + DOC_NAME + '</b>: a 12-page company overview. In this demo any PDF gives the same result, the HelixAI overview deck.' }));
    box.appendChild(el('div', { class: 'ds-row' }, [el('button', { type: 'button', class: 'btn small primary', text: 'Use this document', on: function () { var i = docInput(); if (i) { try { i.value = ''; } catch (e) {} } putDoc(); } })]));
    return box;
  }
  function ensureSamples() {
    var di = docInput();
    if (di && vis(di) && !document.querySelector('[data-sample=doc]')) { var c = di.closest('label, .field') || di.parentNode; c.appendChild(docSample()); }
    var ta = all('#panel-new textarea').filter(function (t) { return vis(t) && !t.closest('.doccard'); })[0];
    if (ta && !document.querySelector('[data-sample=prompt]')) { var a = ta.closest('label, .field') || ta.parentNode; a.parentNode.insertBefore(sampleBox('prompt'), a.nextSibling); }
    var u = slidesUrl();
    if (u && !document.querySelector('[data-sample=slides]')) { var b2 = u.closest('label, .field') || u.parentNode; b2.appendChild(sampleBox('slides')); }
  }

  /* ---- the callout ---- */
  var css = document.createElement('style');
  css.textContent =
    '.tour-ring{position:fixed;z-index:10001;pointer-events:none;border-radius:14px;box-shadow:0 0 0 3px #38bdf8,0 0 0 9999px rgba(4,14,38,.18);transition:all .25s ease;animation:tourpulse 1.6s ease-in-out infinite}' +
    '@keyframes tourpulse{50%{box-shadow:0 0 0 6px rgba(56,189,248,.55),0 0 0 9999px rgba(4,14,38,.18)}}' +
    '.tour-card{position:fixed;z-index:10002;width:360px;max-width:calc(100vw - 24px);background:#fff;color:#0f1d36;border-radius:16px;box-shadow:0 24px 60px -12px rgba(0,0,0,.45),0 0 0 1px rgba(0,34,100,.08);padding:16px 18px 14px;font:15px/1.5 "Segoe UI",system-ui,sans-serif;transition:top .25s ease,left .25s ease}' +
    '.tour-card h3{margin:0 0 6px;font-size:16.5px;color:#002264}.tour-card p{margin:0 0 12px}' +
    '.tour-k{font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0090d0;margin-bottom:4px}' +
    '.tour-bar{height:4px;border-radius:4px;background:#e4edf7;margin:0 0 12px;overflow:hidden}.tour-bar i{display:block;height:100%;background:linear-gradient(90deg,#0090d0,#3fae49);transition:width .3s}' +
    '.tour-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.tour-row button{font:600 13.5px "Segoe UI",system-ui,sans-serif;border-radius:10px;padding:7px 13px;cursor:pointer;border:1px solid #c9d6e6;background:#fff;color:#002264}' +
    '.tour-row button.p{background:linear-gradient(135deg,#00a3e0,#0077b6);color:#fff;border-color:#006aa6}.tour-row .sp{flex:1}' +
    '.tour-card.center{left:50%!important;top:50%!important;transform:translate(-50%,-50%);width:440px}' +
    '.tour-wait{display:inline-block;width:12px;height:12px;border:2px solid #0090d0;border-right-color:transparent;border-radius:50%;animation:tourspin .8s linear infinite;vertical-align:-1px;margin-right:6px}@keyframes tourspin{to{transform:rotate(360deg)}}' +
    '.demo-sample{margin:10px 0 14px;border:1px solid #f0d48a;border-left:4px solid #e0a100;background:linear-gradient(180deg,#fffaf0,#fff7e6);border-radius:12px;padding:12px 14px}.demo-sample .ds-k{font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8a6100;margin-bottom:4px}.demo-sample .ds-t{margin:0 0 8px;color:#3b2f0b;font-size:.95rem;line-height:1.5}.demo-sample .ds-url{display:block;font-size:.8rem;color:#5a4300;background:#fff;border:1px solid #f0d48a;border-radius:8px;padding:6px 8px;margin:0 0 8px;word-break:break-all}.demo-sample .ds-row{display:flex;gap:8px;flex-wrap:wrap}.demo-sample a.btn{text-decoration:none}.tour-start{font:inherit;font-weight:700;color:#0b5a8c;background:none;border:0;text-decoration:underline;cursor:pointer;padding:0}';
  document.head.appendChild(css);
  var ring = document.createElement('div'), card = document.createElement('div');
  ring.className = 'tour-ring'; card.className = 'tour-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite');
  ring.hidden = card.hidden = true; document.body.appendChild(ring); document.body.appendChild(card);

  var T = null; // { name, i, since, scrolled }
  function el(tag, attrs, kids) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else if (k === 'on') e.onclick = attrs[k]; else e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  function stop() { T = null; ring.hidden = card.hidden = true; card.classList.remove('center'); }
  function welcome() {
    T = null; ring.hidden = true; card.hidden = false; card.classList.add('center'); card.innerHTML = '';
    card.appendChild(el('div', { class: 'tour-k', text: 'Guided tour' }));
    card.appendChild(el('h3', { text: 'Three ways to make a video' }));
    card.appendChild(el('p', { text: 'Film a web app as the AI clicks through it, turn a slide deck into a narrated video, or have the AI build a narrated deck from a document. Pick a tour. A callout shows you what to click at each step and explains what the studio is doing. The prompt is written for you, and nothing is saved or charged.' }));
    card.appendChild(el('div', { class: 'tour-row' }, [
      el('button', { text: 'Explore on my own', on: stop }), el('span', { class: 'sp' }),
      el('button', { text: 'Explain a document', on: function () { start('doc'); } }),
      el('button', { text: 'Narrate a presentation', on: function () { start('deck'); } }),
      el('button', { class: 'p', text: 'Film an app', on: function () { start('film'); } })]));
    card.querySelector('button.p').focus();
  }
  function start(name) { card.classList.remove('center'); T = { name: name, i: 0, since: Date.now() }; enter(); }
  function step() { return T && TOURS[T.name][T.i]; }
  function enter() {
    var s = step(); T.since = Date.now(); T.scrolled = false; T.entered = false;
    var steps = TOURS[T.name], n = steps.length; card.hidden = false; card.innerHTML = '';
    card.appendChild(el('div', { class: 'tour-k', text: ({ film: 'Film an app', deck: 'Narrate a presentation', doc: 'Explain a document' })[T.name] + ' · step ' + (T.i + 1) + ' of ' + n }));
    var bar = el('div', { class: 'tour-bar' }, [el('i')]); bar.firstChild.style.width = Math.round(100 * (T.i + 1) / n) + '%'; card.appendChild(bar);
    card.appendChild(el('h3', { text: s.title })); card.appendChild(el('p', { html: s.text }));
    var row = el('div', { class: 'tour-row' }, [el('button', { text: 'End tour', on: stop }), el('span', { class: 'sp' })]);
    if (s.end) {
      row.appendChild(el('button', { text: ({ deck: 'Next: narrate a presentation', doc: 'Next: explain a document', film: 'Next: film an app' })[s.end], on: function () { start(s.end); } }));
      row.appendChild(el('button', { class: 'p', text: 'Finish', on: stop }));
    } else if (s.wait) {
      row.appendChild(el('button', { class: 'p', text: 'Continue', on: advance }));
    } else row.appendChild(el('span', { class: 'tour-hint', html: '<span class="tour-wait"></span><small>' + (s.auto ? 'The studio is working' : 'Waiting for you') + '</small>' }));
    card.appendChild(row);
  }
  function advance() { if (!T) return; if (T.i < TOURS[T.name].length - 1) { T.i++; enter(); } }
  function place(target, beside, dock) {
    if (dock && target && vis(target)) { place(target, null); card.style.left = (innerWidth - card.offsetWidth - 20) + 'px'; card.style.top = (innerHeight - card.offsetHeight - 20) + 'px'; return; }
    if (beside && vis(beside) && target && vis(target)) {
      // Keep something the visitor should read (the brief) in view: put the callout to its right
      var b = beside.getBoundingClientRect(), bw = card.offsetWidth, bh = card.offsetHeight;
      if (b.right + 16 + bw < innerWidth - 8) { place(target, null); card.style.left = (b.right + 16) + 'px'; card.style.top = Math.max(8, Math.min(innerHeight - bh - 8, b.top)) + 'px'; return; }
    }
    if (!target || !vis(target)) { ring.hidden = true; card.style.left = (innerWidth - card.offsetWidth - 20) + 'px'; card.style.top = (innerHeight - card.offsetHeight - 20) + 'px'; return; }
    var r = target.getBoundingClientRect();
    if (!T.scrolled && (r.top < 70 || r.bottom > innerHeight - 20)) { T.scrolled = true; target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    var pad = 6; ring.hidden = false;
    ring.style.left = (r.left - pad) + 'px'; ring.style.top = (r.top - pad) + 'px'; ring.style.width = (r.width + pad * 2) + 'px'; ring.style.height = (r.height + pad * 2) + 'px';
    var cw = card.offsetWidth, ch = card.offsetHeight, gap = 16, top;
    if (r.bottom + gap + ch < innerHeight - 8) top = r.bottom + gap; else if (r.top - gap - ch > 8) top = r.top - gap - ch; else top = Math.max(8, Math.min(innerHeight - ch - 8, r.top));
    var left = Math.max(12, Math.min(innerWidth - cw - 12, r.left + r.width / 2 - cw / 2));
    // Big targets (a whole log or card): sit beside them rather than over them
    if (r.height > innerHeight * 0.45) { top = Math.max(8, Math.min(innerHeight - ch - 8, r.top + 12)); left = r.right + gap + cw < innerWidth ? r.right + gap : innerWidth - cw - 20; }
    card.style.left = left + 'px'; card.style.top = top + 'px';
  }
  setInterval(function () {
    try { ensureSamples(); } catch (e) {}
    var s = step(); if (!s) return;
    if (!T.entered && s.enter) { try { s.enter(); } catch (e) {} }
    T.entered = true;
    if (s.enter && Date.now() - T.since < 1500) { try { s.enter(); } catch (e) {} } // the page may still be drawing
    var t = null; try { t = s.target ? s.target() : null; } catch (e) {}
    var bs = null; try { bs = s.beside ? s.beside() : null; } catch (e) {}
    place(t, bs, s.dock);
    var d = false; try { d = !s.end && s.done && s.done(); } catch (e) {}
    if (d && Date.now() - T.since > 400) advance();
  }, 250);
  addEventListener('resize', function () { if (T) T.scrolled = false; });

  /* ---- start buttons ---- */
  window.DemoTour = { start: start, welcome: welcome, stop: stop };
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-tour]'); if (b) { e.preventDefault(); welcome(); } });
  var seen = false; try { seen = sessionStorage.getItem('demo-tour-seen') === '1'; sessionStorage.setItem('demo-tour-seen', '1'); } catch (e) {}
  if (!seen) setTimeout(welcome, 900);
})();
