'use strict';
/* Offline demo of the AI Video Production Studio.
   The studio's own pages run unchanged; this file stands in for the server. It replays responses recorded from the
   real studio, and simulates the three ways of making a video (filming an app, reading a presentation, building a deck from
   a document) and rendering. Nothing is sent anywhere and nothing is charged. */
(function () {
  var DEMO = window.DEMO, SNAP = DEMO.snap, EST = DEMO.est, PREV = DEMO.prev, DOC = window.DEMO_DOC;
  var FILM_SRC = 'V-MXBMVE9U-YUO5', DECK_SRC = 'V-MXD5Y44Y-2E44';
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
  var nowIso = function () { return new Date().toISOString(); };
  var vids = {};      // id -> full video (edited or created in this session)
  var sims = {};      // id -> simulation state
  var gone = {};      // ids deleted in this session
  var made = [];      // ids created in this session, newest first
  // The demo starts with an empty library, which would open the studio's first-visit setup guide over the tour
  try { localStorage.setItem('guide.admin@example.com.seen', '1'); } catch (e) {}
  var seq = 0;

  function srcOf(id) { return sims[id] ? sims[id].src : id; }
  function snapVideo(id) { var r = SNAP['GET /api/videos/' + id]; return r ? r.body : null; }
  function getV(id) { if (vids[id]) return vids[id]; var s = snapVideo(id); if (!s) return null; vids[id] = copy(s.video); return vids[id]; }
  function log(v, type, text) { v.log = (v.log || []).concat([{ type: type, text: text, at: nowIso() }]); }

  /* ---- media: the studio's own URL helpers point at the files in this folder ---- */
  window.fileUrl = function (id, kind, dl) { var s = srcOf(id); return 'media/' + s + '/' + (kind === 'cover' ? 'cover.jpg' : kind === 'short-cover' ? 'short-cover.jpg' : kind + '.mp4'); };
  window.capUrl = function (id, cid) { return 'media/' + srcOf(id) + '/' + cid + '.jpg'; };
  var setAttr = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (n, val) { if ((n === 'src' || n === 'href') && typeof val === 'string' && val.indexOf('/api/brand/logo') === 0) val = 'img/helixai-logo.png'; if ((n === 'src') && typeof val === 'string' && /^\/api\/brand\/kits\/[^/]+\/preview\.png/.test(val)) val = 'img/kit-helixai.png'; if (n === 'href' && typeof val === 'string' && /^\/api\/videos\/.+\/deck\/pptx/.test(val)) val = '#demo-pptx'; return setAttr.call(this, n, val); };
  try { Object.defineProperty(window, 'Notification', { value: undefined, configurable: true }); } catch (e) { /* fine */ }

  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href="#demo-pptx"]'); if (a) { e.preventDefault(); e.stopPropagation(); note('In the studio this downloads the editable PowerPoint deck in your brand kit.'); } }, true);

  /* ---- simulations ---- */
  function tick(id) {
    var s = sims[id]; if (!s) return; var v = vids[id], t = (Date.now() - s.t0) / 1000;
    if (s.phase === 'record') {
      var src = snapVideo(s.src).video, steps = s.steps;
      while (s.i < steps.length && steps[s.i].t <= t) {
        var st = steps[s.i++]; v.log = (v.log || []).concat([{ type: st.e.type, text: st.e.text, at: nowIso() }]);
        if (st.e.type === 'capture') { var cid = (/C\d+/.exec(st.e.text) || [])[0], cap = src.captures.filter(function (c) { return c.id === cid; })[0]; if (cap) v.captures = (v.captures || []).concat([copy(cap)]); }
      }
      if (s.i >= steps.length) {
        v.captures = copy(src.captures); v.topic = copy(src.topic); v.title = (v.kind === 'deck' ? v.title : src.topic.title) || v.title; v.length_s = src.length_s;
        if (v.kind === 'deck') { var w = src.topic.cards.map(function (c) { return ((c.screens || [])[0] || {}).narration || ''; }).join(' ').split(/\s+/).filter(Boolean).length; v.length_s = Math.max(30, Math.round(w / 2.6 / 10) * 10); }
        v.status = 'review'; v.updated_at = nowIso(); s.phase = 'idle';
      }
    } else if (s.phase === 'render') {
      var planned = s.planned, n = Math.min(planned.length, Math.floor(t / 2.2));
      v.progress = { planned: planned, steps: planned.slice(0, n).map(function (name) { return { name: name, seconds: +(1 + Math.random() * 40).toFixed(1), ok: true }; }) };
      while (s.logged < n) { var p = v.progress.steps[s.logged++]; log(v, 'render', '[' + ('      ' + p.seconds.toFixed(1)).slice(-6) + 's] ' + p.name + ': ok'); }
      if (n >= planned.length) {
        var r = copy(snapVideo(s.src).video.result); r.ok = true;
        if (s.parts === 'long') { delete r.short; r.parts = 'long'; }
        r.steps = v.progress.steps; v.result = r; v.status = 'done'; v.error = null; v.updated_at = nowIso(); s.phase = 'idle';
        log(v, 'step', 'Done: ' + Math.round(r.long ? r.long.seconds : 60) + 's ' + (r.short ? 'long and Short' : 'long'));
      }
    }
  }
  function create(src, fields) {
    var id = 'V-DEMO' + (++seq) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(), base = copy(snapVideo(src).video);
    var v = Object.assign(base, { id: id, status: 'recording', captures: [], topic: null, result: null, progress: null, error: null, log: [], versions: [], usage: {}, created_at: nowIso(), updated_at: nowIso() }, fields);
    vids[id] = v; made.unshift(id); return v;
  }
  var STUDIO_APP = 'APP-MXCX9E02-AFSZ', STUDIO_SRC = 'V-MXDAUDIG-6L67';
  // Every app is filmed with the Meridian CRM recording (the only app recording the demo carries)
  function filmSrc(appId) { return FILM_SRC; }
  function startFilm(body) {
    var sid = filmSrc(body.app_id), src = snapVideo(sid).video;
    var v = create(sid, { title: (body.title || body.prompt.slice(0, 60)).trim(), prompt: body.prompt, voice: body.voice || 'piper', length_s: body.length_s || 120, app_id: body.app_id || src.app_id });
    var last = '', entries = src.log.filter(function (e) {
      if (e.type === 'render' || e.type === 'error' || /^Done:|^Rendering/.test(e.text)) return false;
      if (e.type === 'call' && /^(snapshot|goto)/.test(e.text)) { if (e.text === last) return false; last = e.text; return /^goto/.test(e.text) || Math.random() < 0.3; }
      last = e.text; return true;
    }), t = 1, steps = [];
    entries.forEach(function (e) { steps.push({ t: t, e: e }); t += e.type === 'capture' ? 2.6 : e.type === 'say' ? 1.6 : e.type === 'step' && /script writer/.test(e.text) ? 4 : 0.8; });
    var k = Math.min(1, 24 / t); steps.forEach(function (x) { x.t *= k; });
    sims[v.id] = { src: sid, phase: 'record', t0: Date.now(), steps: steps, i: 0 };
    return v;
  }
  function startDeck(body) {
    var src = snapVideo(DECK_SRC).video, name = body.filename || 'presentation.pptx';
    var title = String(body.title || '').trim() || (body.url ? src.title : name.replace(/\.[^.]+$/, '').replace(/_+/g, ' '));
    var v = create(DECK_SRC, { title: title, kind: 'deck', prompt: 'Narrate the presentation "' + title + '"', voice: body.voice || 'openai', voice_name: body.voice_name || src.voice_name, app_id: null });
    var steps = [{ t: 0.5, e: { type: 'step', text: 'Reading the presentation' } }, { t: 1.5, e: { type: 'step', text: 'Turning ' + src.captures.length + ' slides into pictures' } }];
    src.captures.forEach(function (c, i) { steps.push({ t: 2.2 + i * 0.5, e: { type: 'capture', text: c.id + ' · ' + (c.label || 'Slide ' + (i + 1)) } }); });
    steps.push({ t: 2.6 + src.captures.length * 0.5, e: { type: 'step', text: 'Read ' + src.captures.length + ' slides; every slide has narration. Check it, then render.' } });
    sims[v.id] = { src: DECK_SRC, phase: 'record', t0: Date.now(), steps: steps, i: 0 };
    return v;
  }
  // Explain a document: the AI writes the slides, notes and narration from the content; the studio draws the .pptx.
  // The demo always shows the HelixAI company overview deck as the result.
  var DOC_FILE = { id: 'DOC-DEMO', kind: 'pdf', filename: 'HelixAI-Consulting-Overview.pdf', pages: 12, words: 3640, chars: 21800, truncated: false, images: [] };
  function startDoc(body) {
    var src = snapVideo(DECK_SRC).video, L = Object.assign({}, body.levers || {}), n = src.captures.length;
    if (L.slides && L.slides !== n) setTimeout(function () { note('In this demo every document gives the same ' + n + '-slide sample deck.'); }, 900);
    L.slides = n;   // the sample result has this many slides
    var title = String(body.title || '').trim() || src.title;
    var v = create(DECK_SRC, { brand: Object.assign({}, src.brand || {}, body.brand_kit ? { kit_name: KIT.name } : {}), title: title, kind: 'deck', prompt: 'Build a ' + n + '-slide deck from "' + DOC_FILE.filename + '" and narrate it', voice: body.voice || 'openai', voice_name: body.voice_name || src.voice_name, app_id: null,
      source: { kind: 'document', filename: DOC_FILE.filename, pages: DOC_FILE.pages, levers: L, deck_file: 'deck.pptx' } });
    var steps = [{ t: 0.5, e: { type: 'step', text: 'Reading ' + DOC_FILE.filename + ' (' + DOC_FILE.pages + ' pages, ' + DOC_FILE.words.toLocaleString() + ' words)' } },
      { t: 1.6, e: { type: 'step', text: 'The deck builder is writing ' + n + ' slides with speaker notes and narration (claude-opus-5-5)' } },
      { t: 6.5, e: { type: 'say', text: 'Opening on the problem clients face, then the services, the way HelixAI works and the results, closing on the call to action.' } },
      { t: 8, e: { type: 'step', text: 'Checking every figure on the slides against the document: all found' } },
      { t: 9, e: { type: 'step', text: 'Drawing the editable deck (.pptx) in the ' + (body.brand_kit ? KIT.name : 'HelixAI') + ' brand kit: logo, colours, cover and slide layouts' } },
      { t: 10.5, e: { type: 'step', text: 'Turning ' + n + ' slides into pictures' } }];
    src.captures.forEach(function (c, i) { steps.push({ t: 11 + i * 0.45, e: { type: 'capture', text: c.id + ' · ' + (c.label || 'Slide ' + (i + 1)) } }); });
    steps.push({ t: 11.5 + n * 0.45, e: { type: 'step', text: 'Deck ready: ' + n + ' slides, each with narration. Check them, then render. You can also download the .pptx and edit it.' } });
    sims[v.id] = { src: DECK_SRC, phase: 'record', t0: Date.now(), steps: steps, i: 0 };
    return v;
  }
  function docEst(slides, pictures) { return DOC.build[(slides || 10) + '|' + (pictures || DOC.pictures[0])] || DOC.build['10|' + DOC.pictures[0]]; }
  function startRender(id, parts) {
    var v = getV(id), src = srcOf(id), have = snapVideo(src).video.result || {};
    if (!have.short || v.kind === 'deck') parts = 'long';           // only what the studio really rendered can play here
    var planned = (snapVideo(src).video.progress && snapVideo(src).video.progress.planned) || [];
    planned = planned.filter(function (n) { return parts === 'both' || n.indexOf(parts) === 0; });
    if (!planned.length) planned = ['long: cards and config', 'long: render', 'long: narration and captions', 'long: motion gate', 'long: audio gate'];
    v.status = 'rendering'; v.error = null; v.progress = { planned: planned, steps: [] }; v.updated_at = nowIso();
    log(v, 'step', 'Rendering (' + parts + ', voice: ' + v.voice + ')');
    sims[id] = Object.assign(sims[id] || { src: src }, { phase: 'render', t0: Date.now(), planned: planned, parts: parts, logged: 0 });
    return { started: true };
  }

  /* ---- estimates ---- */
  function estFor(id, kind) {
    var s = srcOf(id), alt = (getV(id) || {}).kind === 'deck' ? DECK_SRC : FILM_SRC;
    // The video's own recorded estimate first, so each video shows the price the studio shows for it
    var own = SNAP['GET /api/videos/' + s + '/' + kind];
    return (own && own.status === 200 && own.body) || EST['GET /api/videos/' + s + '/' + kind] || EST['GET /api/videos/' + alt + '/' + kind];
  }
  function planEst(b) { return (EST['POST /api/estimate ' + (b.mode === 'manual' ? 'manual' : 'ai') + ' ' + (b.length_s || 120) + ' ' + (b.voice || 'piper')] || EST['POST /api/estimate ai 120 piper']).estimate; }
  function gate(b, e) { if (e && e.total_high > 0 && !(b && b.confirm_cost)) return { status: 409, json: { error: 'Please confirm the estimated cost before this starts', code: 'cost_confirmation', estimate: e } }; return null; }

  /* ---- a short note for things the demo does not do ---- */
  function note(t) {
    var d = document.createElement('div'); d.textContent = t; d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:9999;background:#002264;color:#fff;padding:12px 16px;border-radius:10px;box-shadow:0 8px 24px #0005;max-width:380px;font-size:14px';
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3800);
  }
  var NOT = function (what) { return { status: 400, json: { error: 'This is a demo: ' + what + ' is not run here. In the studio it works as shown.' } }; };

  // Brand kits: the HelixAI Consulting kit, as saved in the studio (its preview is img/kit-helixai.png)
  var KIT = { id: 'K-HELIXAI', name: 'HelixAI Consulting', saved_at: '2026-12-09T14:31:42.843Z', created_at: '2026-12-09T08:35:20.709Z',
    brand: { name: 'HelixAI Consulting', logo: 'helixai', position: 'tl', size: 'medium', backing: false, bg: '#1b3a6b', bgl: '#f3f6f9', text: '', tone: 'auto', a: '#156b99', b: '#1b3a6b', theme: 'dark', layout: 'statement' } };
  var BAL = { set: true, warn_over: 5, out_of_credit: null, amount_set: 50, set_at: nowIso(), spent_since: 0, balance: 50 };
  var BRIEF_EST = { stage: 'brief-suggest', claude: { script_writer: { model: 'claude-opus-5-5', low: 0.01, high: 0.04 } }, total_low: 0.01, total_high: 0.04, voice: 0, rates_as_of: '2026-12-06', note: 'One short call: the AI reads what the studio knows about the app (and its public page) and suggests a brief. Nothing is recorded.' };
  var SAMPLE_BRIEF = 'Show the key functions of Meridian CRM for a new sales user. Start on the pipeline board and explain how deals move through the stages. ' +
    'Open a deal record and show its value, owner and next step. Then show the companies and contacts behind the deals, and finish with the AI agents ' +
    'that draft follow-ups and flag deals at risk. Friendly and clear, for someone on their first day.';
  function listBody() {
    var tmpl = SNAP['GET /api/videos'].body.videos, keys = Object.keys(tmpl[0] || {});
    var sum = function (v) { var o = {}; keys.forEach(function (k) { o[k] = v[k]; }); o.first_capture = (v.captures && v.captures[0] && v.captures[0].id) || null; return o; };
    // The library starts empty: it lists only the videos made in this demo, once they are finished
    var rows = made.filter(function (id) { if (gone[id]) return false; tick(id); return vids[id].status === 'done'; }).map(function (id) { return sum(vids[id]); });
    return { videos: rows };
  }

  function route(m, url, b) {
    var u = new URL(url, 'http://demo'), p = u.pathname, q = u.search, k;
    var vm = /^\/api\/videos\/([^/]+)(\/.*)?$/.exec(p), id = vm && decodeURIComponent(vm[1]), rest = vm && (vm[2] || '');
    if (p === '/api/auth/me') return { json: { setup_needed: false, user: { id: 1, username: 'admin@example.com', role: 'admin' } } };
    if (p === '/api/auth/logout') { note('Signing out is not part of this demo.'); return { pending: true }; }
    if (m === 'GET' && p === '/api/videos') return { json: listBody() };
    if (m === 'GET' && p === '/api/status') { var st = copy(SNAP['GET /api/status'].body); st.balance = BAL; var r = Object.keys(sims).filter(function (i) { return sims[i].phase === 'render'; })[0]; if (r) { tick(r); if (sims[r].phase === 'render') st.rendering = r; } return { json: st }; }
    if (m === 'GET' && p === '/api/spend') {
      // Spending covers only the videos made in this demo, at the real cost of the recordings they replay
      var sp = made.filter(function (i) { return !gone[i] && vids[i].status === 'done'; }).map(function (i) {
        var c = (snapVideo(srcOf(i)) || {}).cost || {}, r2 = function (x) { return Math.round((+x || 0) * 100) / 100; };
        return { id: i, title: vids[i].title, created_at: vids[i].created_at, claude: r2(c.claude), voice: r2(c.voice), total: r2(c.total) };
      });
      var mo = (sp[0] && sp[0].created_at || nowIso()).slice(0, 7), sum2 = function (f) { return Math.round(sp.reduce(function (a, x) { return a + x[f]; }, 0) * 100) / 100; };
      return { json: Object.assign({}, SNAP['GET /api/spend'].body, { months: sp.length ? [{ month: mo, claude: sum2('claude'), voice: sum2('voice'), total: sum2('total'), videos: sp.length }] : [], videos: sp }) };
    }
    if (m === 'POST' && p === '/api/estimate') return { json: { estimate: planEst(b || {}) } };
    // Claude balance in the header, and the camera model choice: shown as a studio would show them
    if (p === '/api/balance') { if (m !== 'GET') note('This is a demo: the balance is not saved.'); return { json: BAL }; }
    if (p === '/api/camera-long') { if (m !== 'GET') note('This is a demo: that change is not saved.'); return { json: { rule: { enabled: false, model: '', minutes: 3 }, models: SNAP['GET /api/status'].body.models || [] } }; }
    if (m === 'GET' && p === '/api/brand/kits') return { json: { kits: [copy(KIT)], in_use: null } };
    if (/^\/api\/brand\/kits\/[^/]+\/use$/.test(p)) { note('This is a demo: the kit is not saved as the default.'); return { json: { brand: copy(KIT.brand) } }; }
    if (p === '/api/brief/suggest-estimate') return { json: { estimate: BRIEF_EST } };
    if (m === 'POST' && p === '/api/brief/suggest') return { delay: 1500, json: { brief: SAMPLE_BRIEF, title: 'Key Functions of Meridian CRM', read_page: false, earlier_screens: 4, why: 'written from the screens earlier videos of this app captured' } };
    if (m === 'POST' && p === '/api/brief/script') return NOT('reading a demo script from a PDF');
    // Explain a document
    if (m === 'POST' && p === '/api/docs/read') { if (b.url) return NOT('reading a web page (choose the sample PDF instead)'); return { delay: 1200, json: { doc: copy(DOC_FILE), estimate: docEst(b.slides), suggest_estimate: DOC.suggest } }; }
    if (p === '/api/docs/suggest-estimate') return { json: { estimate: Number(u.searchParams.get('chars')) === 24000 ? DOC.suggest24 : DOC.suggest } };
    if (m === 'POST' && /^\/api\/docs\/[^/]+\/suggest$/.test(p)) return { delay: 1600, json: { suggestion: { audience: 'Operations and digital leaders at mid-sized healthcare and life sciences companies', goal: 'Book a discovery call with HelixAI', cta: 'Book a 30-minute discovery call', use: 'Presented live', lead: 'The problem', why: 'the document is a company overview aimed at buyers of AI and process services' } } };
    if (/^\/api\/docs\/[^/]+\/estimate$/.test(p)) return { json: { estimate: docEst(+u.searchParams.get('slides'), u.searchParams.get('pictures')) } };
    if (/^\/api\/docs\/[^/]+\/images\//.test(p)) return { status: 404, json: {} };
    if (m === 'POST' && p === '/api/videos/doc') { var gd = gate(b, docEst(((b.levers || {}).slides), (b.levers || {}).pictures)); if (gd) return gd; return { delay: 600, json: { video: startDoc(b || {}) } }; }
    if (m === 'GET' && p === '/api/brief/estimate') return { json: EST['GET /api/brief/estimate'] };
    if (m === 'POST' && p === '/api/brief/check') {
      var g = gate(b, EST['GET /api/brief/estimate'].estimate); if (g) return g;
      var bs = snapVideo(filmSrc(b.app_id)).video, labels = bs.captures.map(function (c) { return c.label; });
      return { delay: 1800, json: { fits: 'yes', summary: 'The app has what this brief asks for, so the walkthrough can show it. Earlier videos of this app captured: ' + labels.join(', ') + '.', problems: [], earlier_screens: labels.length } };
    }
    if (m === 'POST' && p === '/api/videos') {
      if (b.mode === 'manual') return NOT('the live click-through browser');
      var g2 = gate(b, planEst(b)); if (g2) return g2;
      return { delay: 600, json: { video: startFilm(b) } };
    }
    if (m === 'POST' && p === '/api/videos/deck') return { delay: 700, json: { video: startDeck(b || {}) } };
    // Only videos made in this demo exist; the library videos behind them are never shown
    if (id && made.indexOf(id) < 0) return { status: 404, json: { error: 'No such video' } };
    if (id && !rest && m === 'GET') { var v = getV(id); if (!v || gone[id]) return { status: 404, json: { error: 'No such video' } }; tick(id); var sv = snapVideo(srcOf(id)) || {}; return { json: { video: copy(v), cost: sv.cost || { claude: 0, voice: 0, total: 0 }, working: ['recording', 'rendering', 'queued', 'capturing'].indexOf(v.status) >= 0, live: false } }; }
    if (id && !rest && m === 'DELETE') { gone[id] = true; return { json: { deleted: true } }; }
    if (id && rest === '/estimate') return { json: estFor(id, 'estimate' + (q || '?parts=long')) || estFor(id, 'estimate?parts=long') };
    if (id && rest === '/rewrite-estimate') return { json: estFor(id, 'rewrite-estimate') };
    if (id && rest === '/slides/estimate') return { json: estFor(id, 'slides/estimate') };
    if (id && rest === '/deck/estimate-build') return { json: { estimate: docEst(+u.searchParams.get('slides'), u.searchParams.get('pictures')) } };
    if (id && rest === '/deck/estimate') return { json: estFor(id, 'deck/estimate' + (q || '?only=all')) };
    if (id && rest === '/slides/add' && m === 'GET') { k = Object.keys(SNAP).filter(function (x) { return /\/slides\/add$/.test(x); })[0]; return { json: k ? SNAP[k].body : {} }; }
    if (id && rest === '/render' && m === 'POST') {
      var vr = getV(id), parts = vr.kind === 'deck' ? 'long' : (b && b.parts) || 'both';
      var g3 = gate(b, (estFor(id, 'estimate?parts=' + parts) || {}).estimate); if (g3) return g3;
      if (vr.kind === 'deck' && vr.topic.cards.some(function (c) { return !(((c.screens || [])[0] || {}).narration || '').trim(); })) return { status: 409, json: { error: 'Some slides have no narration yet. Write it with the AI, or type it, then render.' } };
      return { delay: 500, json: startRender(id, parts) };
    }
    if (id && rest === '/script' && m === 'PUT') {
      var ve = getV(id); if (b.topic) { ve.versions = (ve.versions || []).concat([{ at: nowIso(), note: b.note || 'Saved', topic: ve.topic }]); ve.topic = Object.assign({}, ve.topic, b.topic); ve.title = String(b.topic.title || ve.title).slice(0, 120); }
      ['voice', 'voice_name', 'voice_id', 'title'].forEach(function (f) { if (b[f]) ve[f] = b[f]; }); if (b.brand) ve.brand = Object.assign({}, ve.brand, b.brand);
      if (['done', 'failed', 'stopped'].indexOf(ve.status) >= 0) ve.status = 'review'; ve.updated_at = nowIso();
      return { json: { video: copy(ve) } };
    }
    if (id && rest === '/stop') { var vs = getV(id); if (sims[id]) sims[id].phase = 'idle'; vs.status = vs.topic ? 'review' : 'stopped'; log(vs, 'step', 'Stopped'); return { json: { stopped: true } }; }
    if (id && rest === '/preview-card') { var c = (b && b.card) || {}; return { blob: PREV.cards[srcOf(id) + '|' + c.heading] || PREV.cards[c.heading] || PREV.brand }; }
    if (id && rest === '/slides/improve') {
      var vi = getV(id), ci = +b.index, cur = vi.topic.cards[ci], pr = copy(cur);
      (pr.screens || []).forEach(function (s) { var parts2 = String(s.narration || '').split(/(?<=\.)\s+/); if (parts2.length > 2) s.narration = parts2.slice(0, parts2.length - 1).join(' '); });
      if (pr.lede) pr.lede = pr.lede.replace(/\.$/, '') + ', in plain words.';
      return { delay: 1600, json: { index: ci, current: cur, proposed: pr } };
    }
    if (id && /^\/captions\//.test(rest)) return { status: 404, json: {} };
    if (id && /^\/deck\/(rebuild|replace)$/.test(rest)) return NOT(rest.indexOf('rebuild') >= 0 ? 'rebuilding the deck with the AI' : 'putting back an edited deck');
    if (id && /^\/(rewrite-script|rewrite-card|deck\/narrate|slides\/add|slides\/add\/improve|record|live\/)/.test(rest)) return NOT(rest.indexOf('deck/narrate') >= 0 ? 'AI narration' : rest.indexOf('live') >= 0 ? 'the live browser' : rest.indexOf('record') >= 0 ? 'recording again' : 'this AI step');
    if (id && /^\/versions\/\d+\/restore$/.test(rest)) { var vv = getV(id), i = +rest.split('/')[2]; if (vv.versions && vv.versions[i]) vv.topic = copy(vv.versions[i].topic); return { json: { video: copy(vv) } }; }
    if (p === '/api/brand/preview') return { blob: PREV.brand };
    if (p === '/api/voice/sample') return NOT('playing a voice sample');
    if (m === 'GET') { k = 'GET ' + p + q; if (SNAP[k]) return { json: SNAP[k].body }; if (SNAP['GET ' + p]) return { json: SNAP['GET ' + p].body }; return { json: {} }; }
    // Settings, apps, people, keys and the like: shown as they are; changes are not kept
    note('This is a demo: that change is not saved.');
    var back = SNAP['GET ' + p]; return { json: back ? back.body : { ok: true } };
  }

  function toBlob(dataUrl) { var i = dataUrl.indexOf(','), mime = dataUrl.slice(5, dataUrl.indexOf(';')), bin = atob(dataUrl.slice(i + 1)), a = new Uint8Array(bin.length); for (var j = 0; j < bin.length; j++) a[j] = bin.charCodeAt(j); return new Blob([a], { type: mime }); }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url;
    if (url.indexOf('/api/') !== 0) return realFetch(input, init);
    var m = ((init && init.method) || 'GET').toUpperCase(), b = null;
    try { b = init && init.body ? JSON.parse(init.body) : null; } catch (e) { b = null; }
    var r; try { r = route(m, url, b || {}); } catch (e) { console.error('demo', e); r = { status: 500, json: { error: 'Demo: ' + e.message } }; }
    if (r.pending) return new Promise(function () {});
    return new Promise(function (ok) {
      setTimeout(function () {
        if (r.blob) { var bl = toBlob(r.blob); ok(new Response(bl, { status: 200, headers: { 'Content-Type': bl.type || 'image/png' } })); }
        else ok(new Response(m === 'HEAD' ? null : JSON.stringify(r.json || {}), { status: r.status || 200, headers: { 'Content-Type': 'application/json' } }));
      }, r.delay || 120);
    });
  };
})();
