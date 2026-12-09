'use strict';
/* Live browser panel: shows the container's browser as a picture and forwards clicks, typing and scrolling. */
var Live = {
  gen: 0, id: null, host: null, seq: 0, url: null, q: [], busy: false, inflight: 0, textBuf: '', textTimer: null,
  lastWheel: 0, stateKey: '', el: {}, ended: false,

  unmount: function () {
    if (!Live.host) return;
    Live.full(false);
    Live.gen++; Live.host = null; Live.id = null;
    clearTimeout(Live.textTimer); Live.textBuf = ''; Live.q = []; Live.busy = false; Live.inflight = 0;
    if (Live.url) { URL.revokeObjectURL(Live.url); Live.url = null; }
    Live.el = {};
  },

  mount: function (host, video) {
    if (Live.host === host && Live.id === video.id) return;
    Live.unmount();
    Live.host = host; Live.id = video.id; Live.seq = 0; Live.stateKey = ''; Live.ended = false;
    clear(host); Live.build();
    Live.frameLoop(Live.gen); Live.stateLoop(Live.gen);
  },

  base: function () { return '/videos/' + encodeURIComponent(Live.id); },
  active: function (gen) { return gen === Live.gen && Live.host && document.contains(Live.host); },
  status: function (msg, bad) {
    var s = Live.el.status; if (!s) return;
    s.className = 'lstatus small ' + (bad ? 'bad' : 'muted'); s.textContent = msg || '';
  },

  build: function () {
    var e = Live.el, host = Live.host;
    var card = h('section', { class: 'card sec live', 'aria-labelledby': 'h-live' });
    e.card = card;
    e.page = h('div', { class: 'live-page small muted', 'aria-live': 'off' }, h('strong', { text: 'Opening the browser...' }));
    e.addr = h('input', { type: 'text', 'aria-label': 'Address', placeholder: 'Type an address and press Go', autocomplete: 'off', spellcheck: 'false' });
    e.addr.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); Live.go(); } });
    e.label = h('input', { type: 'text', class: 'lbl', 'aria-label': 'Label for this capture (optional)', placeholder: 'Label (optional)', maxlength: '80' });
    e.label.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); Live.capture(); } });
    e.capBtn = btn('Capture this screen', 'primary', Live.capture);
    var autoId = uid('auto');
    e.auto = h('input', { type: 'checkbox', id: autoId, checked: true });
    e.auto.addEventListener('change', function () {
      var want = e.auto.checked; e.autoLock = Date.now();
      api(Live.base() + '/live/auto', { method: 'PUT', body: { auto: want } }).then(function () { say('Automatic capture ' + (want ? 'on' : 'off')); })
        .catch(function (er) { Live.status(er.message, true); e.auto.checked = !want; });
    });
    e.signin = btn('Save sign-in', '', function () {
      e.signin.disabled = true;
      api(Live.base() + '/live/save-signin', { method: 'POST' }).then(function () { Live.status('Sign-in saved for this app. Later videos start signed in.', false); say('Sign-in saved'); })
        .catch(function (er) { Live.status(er.message, true); }).then(function () { e.signin.disabled = false; });
    });
    e.signin.title = 'Keep this sign-in for the app, so videos start signed in (stored on this computer; Apps tab can forget it)';
    e.cont = btn('Save sign-in and start the AI walkthrough', 'primary', function () {
      e.cont.disabled = true; Live.status('Saving the sign-in and starting the AI walkthrough…', false);
      api(Live.base() + '/live/signin-continue', { method: 'POST' }).then(function (r) { if (r && r.only) { say('Sign-in saved'); location.hash = '#apps'; } else { say('AI walkthrough started'); loadDetail(); } })
        .catch(function (er) { Live.status(er.message, true); e.cont.disabled = false; });
    });
    e.cont.hidden = true;
    e.finish = btn('Finish and write the script', 'primary', Live.finish);
    e.cancel = btn('Cancel', 'danger-o', function () {
      card._focusBack = e.cancel;
      confirmBar(card, 'Cancel this live session? The browser is closed and no script is written.', 'Stop session', function () {
        e.cancel.disabled = true;
        api(Live.base() + '/stop', { method: 'POST' }).then(function () { say('Session stopped'); if (e.signinOnly) location.hash = '#apps'; else loadDetail(); })
          .catch(function (er) { e.cancel.disabled = false; Live.status(er.message, true); });
      });
    });
    var toolbar = h('div', { class: 'ltool', role: 'toolbar', 'aria-label': 'Live browser controls' },
      btn('Back', '', function () { Live.send({ type: 'back' }); }),
      btn('Forward', '', function () { Live.send({ type: 'forward' }); }),
      btn('Reload', '', function () { Live.send({ type: 'reload' }); }),
      (e.fullBtn = btn('Full screen', '', function () { Live.full(!Live.isFull); })),
      h('div', { class: 'addr' }, e.addr, btn('Go', '', Live.go)));
    e.autoLbl = h('label', { class: 'lauto', for: autoId }, e.auto, 'Capture every click automatically');
    e.banner = h('div', { class: 'msg info', hidden: 'hidden', role: 'status', text: 'Sign in to the app below. Once you are in, press "Save sign-in and start the AI walkthrough". Your typing goes straight to the browser and is never stored.' });
    var tool2 = h('div', { class: 'ltool' }, e.cont, e.capBtn, e.label, e.autoLbl, e.signin, e.finish, e.cancel);

    e.img = h('img', { alt: 'Live view of the browser. Click the picture, then type to send keys.', tabindex: '0', draggable: 'false' });
    e.work = h('div', { class: 'lwork', hidden: 'hidden', role: 'status', text: 'working…' });
    e.pic = h('div', { class: 'lpic' }, e.img, e.work);
    e.status = h('div', { class: 'lstatus small muted', role: 'status' });
    Live.wireImg();

    e.steps = h('ol', { class: 'lsteps', 'aria-label': 'Steps so far' });
    e.caps = h('ul', { class: 'lcaps', 'aria-label': 'Captures so far' });
    e.capH = h('h3', { text: 'Captures (0)' });
    e.stepH = h('h3', { text: 'Steps' });
    var side = h('div', { class: 'lside' }, e.stepH, e.steps, e.capH, e.caps);
    var left = h('div', null, e.pic, e.status,
      h('div', { class: 'hint', text: 'Click the picture, then type. Shift+Tab leaves the picture.' }));
    card.appendChild(h('div', { class: 'live-head' }, h('h2', { id: 'h-live', text: 'Live browser' }), h('span', { class: 'muted small', text: 'You are driving a real browser' })));
    card.appendChild(e.banner); card.appendChild(e.page); card.appendChild(toolbar); card.appendChild(tool2);
    card.appendChild(h('div', { class: 'lgrid' }, left, side));
    card.appendChild(h('div', { class: 'note small lnote', text: 'Sign in yourself if the site needs it: your typing goes straight to the browser and is never stored. The session is closed when you finish or after 20 idle minutes.' }));
    host.appendChild(card);
  },

  /* Full screen: the live browser fills the window (and the screen, where the browser allows it), the picture as big as fits */
  isFull: false,
  full: function (on) {
    var e = Live.el, card = e.card; if (!card) return;
    if (on === Live.isFull) return;
    Live.isFull = on;
    // a fixed panel is trapped by a transformed parent on the page, so it moves to the top level while full screen is on
    if (on) { Live.ph = document.createComment('live browser'); card.parentNode.insertBefore(Live.ph, card); document.body.appendChild(card); }
    else if (Live.ph && Live.ph.parentNode) { Live.ph.parentNode.replaceChild(card, Live.ph); Live.ph = null; }
    else if (card.parentNode === document.body) card.remove();
    card.classList.toggle('lfull', on);
    document.body.style.overflow = on ? 'hidden' : '';
    if (e.fullBtn) { e.fullBtn.textContent = on ? 'Exit full screen' : 'Full screen'; e.fullBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (on) {
      if (card.requestFullscreen && !document.fullscreenElement) card.requestFullscreen().catch(function () {});
      if (!Live.onResize) { Live.onResize = function () { Live.fit(); }; window.addEventListener('resize', Live.onResize); window.addEventListener('hashchange', function () { Live.full(false); }); }
      if (!Live.onFs) { Live.onFs = function () { if (!document.fullscreenElement && Live.isFull && Live.wasFs) Live.full(false); Live.wasFs = !!document.fullscreenElement; setTimeout(Live.fit, 50); }; document.addEventListener('fullscreenchange', Live.onFs); }
      setTimeout(Live.fit, 60); e.img.focus({ preventScroll: true });
    } else {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      e.pic.style.width = ''; Live.wasFs = false;
    }
    say(on ? 'Full screen on. Press Esc or Exit full screen to leave.' : 'Full screen off');
  },
  fit: function () {
    var e = Live.el; if (!Live.isFull || !e.pic) return;
    var top = e.pic.getBoundingClientRect().top, avail = window.innerHeight - top - 34, wide = e.card.clientWidth - 28;
    e.pic.style.width = Math.max(320, Math.min(wide, avail * 16 / 9)) + 'px';
  },

  wireImg: function () {
    var img = Live.el.img;
    function frac(ev) {
      var r = img.getBoundingClientRect();
      return { x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)) };
    }
    img.addEventListener('click', function (ev) {
      img.focus(); var p = frac(ev); Live.ripple(p.x, p.y); Live.send({ type: 'click', x: p.x, y: p.y });
    });
    img.addEventListener('dblclick', function (ev) { var p = frac(ev); Live.ripple(p.x, p.y); Live.send({ type: 'dblclick', x: p.x, y: p.y }); });
    img.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var p = frac(ev), now = Date.now();
      var last = Live.q[Live.q.length - 1];
      if (last && last.type === 'scroll' && !last._sent) { last.dy += ev.deltaY; last.dx += ev.deltaX; return; }
      if (now - Live.lastWheel < 80) {
        Live.pendingWheel = Live.pendingWheel || { type: 'scroll', x: p.x, y: p.y, dy: 0, dx: 0 };
        Live.pendingWheel.dy += ev.deltaY; Live.pendingWheel.dx += ev.deltaX;
        if (!Live.wheelTimer) Live.wheelTimer = setTimeout(function () {
          var w = Live.pendingWheel; Live.pendingWheel = null; Live.wheelTimer = null;
          if (w && Live.host) { Live.lastWheel = Date.now(); Live.send(w); }
        }, 80);
        return;
      }
      Live.lastWheel = now; Live.send({ type: 'scroll', x: p.x, y: p.y, dy: ev.deltaY, dx: ev.deltaX });
    }, { passive: false });
    var KEYS = { Enter: 1, Tab: 1, Backspace: 1, Delete: 1, Escape: 1, ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Home: 1, End: 1, PageUp: 1, PageDown: 1 };
    img.addEventListener('keydown', function (ev) {
      if (ev.ctrlKey || ev.metaKey) return; /* let paste and browser shortcuts through */
      if (ev.key === 'Tab' && ev.shiftKey) return; /* keyboard escape from the picture */
      if (ev.key.length === 1) { ev.preventDefault(); Live.typeChar(ev.key); }
      else if (KEYS[ev.key]) { ev.preventDefault(); Live.send({ type: 'key', key: ev.key }); }
    });
    img.addEventListener('paste', function (ev) {
      var t = ev.clipboardData && ev.clipboardData.getData('text');
      ev.preventDefault(); if (t) Live.send({ type: 'text', text: t });
    });
  },

  ripple: function (x, y) {
    var r = h('span', { class: 'lripple', 'aria-hidden': 'true' });
    r.style.left = (x * 100) + '%'; r.style.top = (y * 100) + '%';
    Live.el.pic.appendChild(r); setTimeout(function () { r.remove(); }, 750);
  },

  typeChar: function (c) {
    Live.textBuf += c; clearTimeout(Live.textTimer);
    Live.textTimer = setTimeout(Live.flushText, 150);
  },
  flushText: function () {
    clearTimeout(Live.textTimer);
    if (Live.textBuf) { var t = Live.textBuf; Live.textBuf = ''; Live.send({ type: 'text', text: t }, true); }
  },

  /* Inputs are sent one at a time, in order. */
  send: function (inp, fromFlush) {
    if (!Live.host) return;
    if (!fromFlush) Live.flushTextNoSend();
    Live.q.push(inp); Live.updateWork(); Live.pump();
  },
  flushTextNoSend: function () {
    if (Live.textBuf) { clearTimeout(Live.textTimer); var t = Live.textBuf; Live.textBuf = ''; Live.q.push({ type: 'text', text: t }); }
  },
  pump: function () {
    if (Live.busy || !Live.q.length || !Live.host) return;
    var gen = Live.gen, inp = Live.q.shift(), body = {}; inp._sent = true; Object.keys(inp).forEach(function (k) { if (k !== '_sent') body[k] = inp[k]; }); Live.busy = true; Live.updateWork();
    api(Live.base() + '/live/input', { method: 'POST', body: body }).then(function () {
      if (gen === Live.gen) Live.status('');
    }).catch(function (er) {
      if (gen === Live.gen) Live.status(er.message, true);
    }).then(function () {
      if (gen !== Live.gen) return;
      Live.busy = false; Live.updateWork(); Live.pump();
    });
  },
  updateWork: function () {
    var w = Live.el.work; if (!w) return;
    var on = Live.busy || Live.q.length > 0;
    if (w.hidden === on) w.hidden = !on;
  },

  go: function () {
    var u = Live.el.addr.value.trim(); if (!u) { Live.status('Type an address first.', true); Live.el.addr.focus(); return; }
    Live.send({ type: 'goto', url: u });
  },
  capture: function () {
    var e = Live.el, body = {}; if (e.label.value.trim()) body.label = e.label.value.trim();
    e.capBtn.disabled = true; var gen = Live.gen;
    Live.flushText();
    api(Live.base() + '/live/capture', { method: 'POST', body: body }).then(function (r) {
      if (gen !== Live.gen) return;
      e.label.value = ''; var c = r.capture || {};
      Live.status('Captured ' + (c.id || '') + (c.label ? ' ' + c.label : '')); say('Screen captured'); Live.pollState(gen, true);
    }).catch(function (er) { if (gen === Live.gen) Live.status(er.message, true); })
      .then(function () { if (gen === Live.gen) e.capBtn.disabled = false; });
  },
  finish: function () {
    var e = Live.el, gen = Live.gen; e.finish.disabled = true; e.finish.textContent = 'Checking the cost...';
    Live.flushText();
    var vid = D.video || {};
    api('/estimate', { method: 'POST', body: { mode: 'manual', length_s: vid.length_s || 120, voice: vid.voice || 'piper', screens: (vid.captures || []).length || undefined } }).then(function (r) {
      return withCost(r.estimate, { title: 'Write the script now?', yes: 'Finish and write the script', lead: 'Your own walkthrough was free. Writing the script uses Claude once.' }, function (c) { e.finish.textContent = 'Sending...'; return api(Live.base() + '/live/finish', { method: 'POST', body: { confirm_cost: !!c } }); });
    }).then(function (r) {
      if (r && r.cancelled) { e.finish.disabled = false; e.finish.textContent = 'Finish and write the script'; return; }
      say('Writing the script'); loadDetail();
    }).catch(function (er) {
      if (gen !== Live.gen) return;
      e.finish.disabled = false; e.finish.textContent = 'Finish and write the script'; Live.status(er.message, true);
    });
  },

  frameLoop: function (gen) {
    if (!Live.active(gen)) return;
    var next = function () { if (Live.active(gen)) setTimeout(function () { Live.frameLoop(gen); }, 120); };
    fetch('/api/videos/' + encodeURIComponent(Live.id) + '/live/frame?since=' + Live.seq, { cache: 'no-store' }).then(function (r) {
      if (r.status === 200) {
        var sq = parseInt(r.headers.get('X-Seq'), 10);
        return r.blob().then(function (b) {
          if (!Live.active(gen)) return;
          if (!isNaN(sq)) Live.seq = sq;
          var u = URL.createObjectURL(b), old = Live.url; Live.url = u; Live.el.img.src = u;
          if (old) setTimeout(function () { URL.revokeObjectURL(old); }, 0);
        });
      }
      if (r.status === 404) Live.ended = true;
    }).catch(function () {}).then(next);
  },

  stateLoop: function (gen) {
    Live.pollState(gen, false);
  },
  pollState: function (gen, once) {
    if (!Live.active(gen)) return;
    api(Live.base() + '/live/state').then(function (st) {
      if (!Live.active(gen)) return;
      Live.renderState(st);
    }).catch(function (er) {
      if (!Live.active(gen)) return;
      if (er.status === 404) { Live.showEnded(); return 'stop'; }
      Live.status(er.message, true);
    }).then(function (res) {
      if (once || res === 'stop' || !Live.active(gen)) return;
      setTimeout(function () { Live.pollState(gen, false); }, 1500);
    });
  },

  renderState: function (st) {
    var e = Live.el;
    var title = st.title || '(untitled page)';
    clear(e.page); e.page.appendChild(h('strong', { text: title })); e.page.appendChild(h('span', { class: 'mono', text: st.url || '' }));
    if (document.activeElement !== e.addr && st.url && e.addrFor !== st.url) { e.addr.value = st.url; e.addrFor = st.url; }
    if (st.viewport && st.viewport.width && st.viewport.height) e.img.style.aspectRatio = st.viewport.width + ' / ' + st.viewport.height;
    if (typeof st.auto === 'boolean' && (!e.autoLock || Date.now() - e.autoLock > 2500)) e.auto.checked = st.auto;
    if (!!st.signin !== !!e.signinMode) {
      e.signinMode = !!st.signin;
      [e.capBtn, e.label, e.autoLbl, e.signin, e.finish].forEach(function (x) { x.hidden = e.signinMode; });
      e.signinOnly = !!st.only;
      e.cont.textContent = e.signinOnly ? 'Save sign-in and close' : 'Save sign-in and start the AI walkthrough';
      e.banner.textContent = e.signinOnly ? 'Sign in to the app below, including any code or phone prompt. Once you are in and the app has loaded, press "Save sign-in and close". Your typing goes straight to the browser and is never stored.' : e.banner.textContent;
      e.cont.hidden = !e.signinMode; e.banner.hidden = !e.signinMode; e.stepH.hidden = e.steps.hidden = e.capH.hidden = e.caps.hidden = e.signinMode;
    }
    var key = JSON.stringify([st.steps, st.captures]);
    if (key === Live.stateKey) return; Live.stateKey = key;
    var steps = st.steps || [];
    var n = typeof st.captures === 'number' ? st.captures : (st.captures || []).length;
    e.capH.textContent = 'Captures (' + n + ')';
    e.stepH.textContent = 'Steps (' + steps.length + ')';
    clear(e.steps);
    if (!steps.length) e.steps.appendChild(h('li', { class: 'muted', text: 'Nothing yet. Click in the picture.' }));
    steps.forEach(function (s) { e.steps.appendChild(h('li', null, h('strong', { text: s.kind + ': ' }), s.label || '', s.capture ? ' (' + s.capture + ')' : '')); });
    e.steps.scrollTop = e.steps.scrollHeight;
    var gen = Live.gen;
    if (Array.isArray(st.captures)) Live.renderCaps(st.captures, st);
    else api(Live.base()).then(function (r) { if (gen === Live.gen) Live.renderCaps((r.video && r.video.captures) || [], st); }).catch(function () { Live.stateKey = ''; });
  },

  renderCaps: function (caps, st) {
    var e = Live.el;
    clear(e.caps);
    if (!caps.length) e.caps.appendChild(h('li', { class: 'muted small', text: 'None yet. At least 2 are needed to finish.' }));
    caps.forEach(function (c) {
      var cid = c.id || c.capture || c;
      var li = h('li', { class: 'lcap' });
      var tb = h('button', { type: 'button', class: 'thumb', 'aria-label': 'Open larger preview of ' + cid }, h('img', { src: capUrl(Live.id, cid) + '?t=' + encodeURIComponent(st.seq || ''), alt: '', loading: 'lazy' }));
      tb.addEventListener('click', function () { openLightbox(capUrl(Live.id, cid), cid + ' ' + (c.label || ''), tb); });
      var del = btn('Delete', 'small danger-o', function () {
        li._focusBack = del;
        confirmBar(li, 'Delete ' + cid + '?', 'Delete', function () {
          api(Live.base() + '/live/capture/' + encodeURIComponent(cid), { method: 'DELETE' }).then(function () { Live.pollState(Live.gen, true); })
            .catch(function (er) { Live.status(er.message, true); });
        });
      }, { 'aria-label': 'Delete capture ' + cid });
      li.appendChild(tb); li.appendChild(h('div', null, h('strong', { text: cid }), h('div', { text: c.label || '' }), del));
      e.caps.appendChild(li);
    });
  },

  showEnded: function () {
    var card = Live.el.card; if (!card) return;
    Live.gen++; /* stops both loops */
    if (Live.url) { URL.revokeObjectURL(Live.url); Live.url = null; }
    var id = Live.id, host = Live.host;
    clear(card);
    var err = h('div');
    var open = btn('Open a new live session', 'primary', function () {
      open.disabled = true; clear(err);
      api('/videos/' + encodeURIComponent(id) + '/live/open', { method: 'POST', body: {} }).then(function () {
        Live.unmount(); host.hidden = false; loadDetail();
      }).catch(function (er) { open.disabled = false; err.appendChild(msgBox('error', er.message)); });
    });
    card.appendChild(h('h2', { text: 'The live session has ended' }));
    card.appendChild(h('p', { class: 'muted', text: 'The browser was closed, for example because the studio restarted or the session sat idle. Your earlier captures are not kept in a closed session.' }));
    card.appendChild(err); card.appendChild(h('div', { class: 'row' }, open));
    open.focus();
  }
};
