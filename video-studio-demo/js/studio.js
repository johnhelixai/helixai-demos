'use strict';
/* Router, tabs, status pill */
S.route = { tab: null, video: null };
var TABS = ['videos', 'new', 'apps', 'brand', 'prompts', 'settings', 'help'];

function renderPill() {
  renderBalance();
  var el = document.getElementById('render-pill'), r = S.status && S.status.rendering;
  el.hidden = !r; if (r) { var q = (S.status.queued || []).length; clear(el); el.appendChild(h('a', { href: '#video/' + encodeURIComponent(r), text: 'Rendering ' + r + (q ? ' (+' + q + ' waiting)' : '') })); }
}

// Claude credit, top right: the balance typed in under Settings, less what the studio has spent since
function renderBalance() {
  var el = document.getElementById('claude-bal'), b = S.status && S.status.balance; if (!el) return;
  el.hidden = !S.status; if (!b) return;
  el.className = 'pill-bal';
  if (b.out_of_credit) { el.textContent = 'Claude: out of credit'; el.classList.add('bad'); el.title = 'Anthropic refused a request for lack of credit. Add credit in the Anthropic Console, then enter the new balance in Settings > Costs and rates.'; }
  else if (b.set) {
    el.textContent = 'Claude balance about ' + dollars(b.balance);
    if (b.balance < (b.warn_over || 5)) el.classList.add('low');
    el.title = dollars(b.amount_set) + ' entered on ' + fmtDate(b.set_at) + ', less ' + dollars(b.spent_since) + ' the studio has spent since. Open Settings > Costs and rates to update it.';
  } else { el.textContent = 'Claude balance: set it'; el.title = 'Enter your Anthropic credit balance in Settings > Costs and rates and the studio keeps it up to date.'; }
  el.setAttribute('aria-label', el.textContent + '. ' + el.title);
}
setInterval(function () { if (!S.status) return; api('/balance').then(function (b) { S.status.balance = b; renderBalance(); }).catch(function () {}); }, 60000);

function parseHash() {
  var hs = decodeURIComponent((location.hash || '').replace(/^#/, ''));
  var m = /^video\/(.+)$/.exec(hs);
  if (m) return { tab: 'videos', video: m[1] };
  return { tab: TABS.indexOf(hs) >= 0 ? hs : 'videos', video: null };
}

function route() {
  var r = parseHash(), changedTab = S.route.tab !== r.tab || S.route.video !== r.video;
  Object.keys(S.timers).forEach(clearTimer);
  S.route = r;
  TABS.forEach(function (t) {
    var on = t === r.tab;
    var tab = document.getElementById('tab-' + t); tab.setAttribute('aria-selected', on ? 'true' : 'false'); tab.tabIndex = on ? 0 : -1;
    document.getElementById('panel-' + t).hidden = !on;
  });
  document.title = { videos: 'Videos', new: 'New video', apps: 'Apps', brand: 'Brand & slides', prompts: 'Prompts', settings: 'Settings', admin: 'Admin', help: 'Help' }[r.tab] + ' - AI Video Production Studio';
  if (!changedTab) return;
  api('/status').then(function (s) { S.status = s; renderPill(); if (r.tab === 'settings') Settings.render(); if (r.tab === 'new') NewVideo.render(); }).catch(function () {});
  if (r.tab === 'videos') {
    if (r.video) { api('/apps').then(function (x) { S.apps = x.apps || []; if (D.video) renderHead(); }).catch(function () {}); openDetail(r.video); }
    else { document.getElementById('panel-videos')._built = false; D.id = null; Videos.load(); }
  } else if (r.tab === 'new') {
    api('/apps').then(function (x) { S.apps = x.apps || []; }).catch(function () {}).then(function () { if (S.route.tab === 'new') NewVideo.render(); });
  } else if (r.tab === 'apps') Apps.load();
  else if (r.tab === 'brand') Brand.load();
  else if (r.tab === 'prompts') Prompts.load();
  else if (r.tab === 'settings') Settings.render();
  else if (r.tab === 'help') Help.render();
  else if (r.tab === 'admin') People.render();
}

document.getElementById('tablist').addEventListener('click', function (e) {
  var b = e.target.closest('[role=tab]'); if (!b) return; location.hash = '#' + b.dataset.tab;
  if (parseHash().tab === b.dataset.tab && !S.route.video && S.route.tab === b.dataset.tab) return;
});
document.getElementById('tablist').addEventListener('keydown', function (e) {
  var i = TABS.indexOf(S.route.tab), n = -1;
  if (e.key === 'ArrowRight') n = (i + 1) % TABS.length; else if (e.key === 'ArrowLeft') n = (i + TABS.length - 1) % TABS.length;
  else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = TABS.length - 1; else return;
  e.preventDefault(); location.hash = '#' + TABS[n]; setTimeout(function () { document.getElementById('tab-' + TABS[n]).focus(); }, 0);
});
window.addEventListener('hashchange', route);
// Shortcuts, only when not typing and no dialog is open: "/" finds a video, "n" starts a new one
document.addEventListener('keydown', function (e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if (typing || document.querySelector('#lightbox-root .lightbox')) return;
  if (e.key === '/') { var q = document.querySelector('#panel-videos input[type=search]'); if (q && !S.route.video && S.route.tab === 'videos') { e.preventDefault(); q.focus(); } }
  else if (e.key === 'n') { e.preventDefault(); location.hash = '#new'; }
});
api('/auth/me').then(function (m) {
  S.me = m.user;
  if (S.me && S.me.role !== 'admin') document.body.classList.add('role-user');
  if (S.me && S.me.role === 'admin') { TABS.splice(TABS.indexOf('help'), 0, 'admin'); document.getElementById('tab-admin').hidden = false; }
  People.menu();
}).catch(function () {}).then(route).then(function () {
  // First visit: offer the setup guide once, only if something required is still missing
  if (!S.me || Guide.get('seen')) return;
  Guide.load().then(function (videos) { Guide.set('seen', '1'); if (Guide.steps(videos).some(function (s) { return !s.done && !s.optional; })) Guide.wizard(); });
});
