'use strict';
/* Admin tab (admins only): users, AI keys and connections. Also the signed-in user's menu in the header. */
var People = {
  menu: function () {
    var host = document.querySelector('.topbar-in'); if (!host || !S.me) return;
    var m = h('div', { class: 'usermenu' }, h('span', { text: S.me.username + (S.me.role === 'admin' ? ' (admin)' : '') }),
      btn('Setup guide', '', function () { Guide.wizard(0); }), btn('Change password', '', function () { People.pwDialog(m); }),
      btn('Sign out', '', function () { fetch('/api/auth/logout', { method: 'POST' }).then(function () { location.href = '/login.html'; }); }));
    host.appendChild(m);
  },
  pwDialog: function (m) {
    if (m.querySelector('form')) return;
    var cur = h('input', { type: 'password', autocomplete: 'current-password' }), nw = h('input', { type: 'password', autocomplete: 'new-password' }), out = h('span', { class: 'small' });
    var f = h('form', { class: 'row2', novalidate: 'novalidate' }, field('Current password', cur), field('New password', nw, '10 or more characters'), btn('Save', 'primary', save), out);
    function save() { api('/auth/password', { method: 'POST', body: { current: cur.value, password: nw.value } }).then(function () { out.textContent = 'Changed. Other sessions were signed out.'; cur.value = nw.value = ''; setTimeout(function () { f.remove(); }, 2500); }).catch(function (e) { out.textContent = e.message; }); }
    f.onsubmit = function (e) { e.preventDefault(); save(); }; m.parentNode.parentNode.appendChild(h('div', { class: 'card', style: 'margin:8px 24px' }, f));
    f.parentNode.id = 'pwcard'; f.addEventListener('keydown', function (e) { if (e.key === 'Escape') f.parentNode.remove(); });
  },
  sub: 'users',
  SUBS: [['users', 'Users'], ['keys', 'AI keys'], ['conns', 'Connections'], ['activity', 'Activity']],
  ago: function (iso) {
    if (!iso) return 'never'; var m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; if (m < 1440) return Math.round(m / 60) + ' h ago'; return Math.round(m / 1440) + ' days ago';
  },
  pill: function (kind, text) { return h('span', { class: 'pill-s pill-' + kind, text: text }); },
  render: function () {
    var p = clear(document.getElementById('panel-admin'));
    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('h1', { text: 'Admin' }), h('p', { class: 'muted', text: 'People who can use the studio, the AI keys it works with, and the apps and services it connects to.' }))));
    var stats = h('div', { class: 'admin-stats' }); p.appendChild(stats);
    var tabs = h('div', { class: 'subtabs', role: 'tablist', 'aria-label': 'Admin sections' }), body = h('div', { class: 'admin-body' });
    People.SUBS.forEach(function (t) {
      tabs.appendChild(h('button', { type: 'button', role: 'tab', class: 'subtab', 'aria-selected': People.sub === t[0] ? 'true' : 'false', text: t[1], onclick: function () { People.sub = t[0]; People.render(); } }));
    });
    p.appendChild(tabs); p.appendChild(body);
    People.stats(stats);
    ({ users: People.users, keys: People.keys, conns: People.conns, activity: People.activity })[People.sub](body);
  },
  stats: function (host) {
    api('/admin/overview').then(function (o) {
      function tile(n, label, sub, warn) { return h('div', { class: 'stat' + (warn ? ' warn' : '') }, h('div', { class: 'stat-n', text: String(n) }), h('div', { class: 'stat-l', text: label }), h('div', { class: 'small', text: sub })); }
      clear(host);
      host.appendChild(tile(o.users, 'People', o.admins + ' admin' + (o.admins === 1 ? '' : 's') + (o.off ? ', ' + o.off + ' turned off' : '')));
      host.appendChild(tile(o.sessions, 'Signed in now', 'sessions last 7 days'));
      host.appendChild(tile(o.keys_set + ' of ' + o.keys_total, 'AI keys set', o.keys_set < o.keys_total ? 'some voices or Claude are not set up' : 'all set', o.keys_set < o.keys_total));
      host.appendChild(tile(o.apps_with_login + ' of ' + o.apps, 'Apps with a saved login', o.secret_set ? 'login key kept outside the data folder' : 'login key is in the data folder (set STUDIO_SECRET)', !o.secret_set));
    }).catch(function () {});
  },
  genPw: function () { var c = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint32Array(16), o = ''; crypto.getRandomValues(a); for (var i = 0; i < 16; i++) o += c[a[i] % c.length]; return o; },
  users: function (host) {
    var note = h('div', { role: 'status' }), q = h('input', { type: 'search', placeholder: 'Find a person', 'aria-label': 'Find a person' }), list = h('div'), all = [], min = 10;
    function flash(kind, text) { clear(note); note.appendChild(msgBox(kind, text)); }
    function reload() { return api('/admin/users').then(function (d) { all = d.users; min = d.min_password; draw(); People.stats(document.querySelector('.admin-stats')); }).catch(function (e) { flash('error', e.message); }); }
    function put(u, body, ok) { return api('/admin/users/' + u.id, { method: 'PUT', body: body }).then(function () { flash('ok', ok); return reload(); }).catch(function (e) { flash('error', e.message); return reload(); }); }
    function draw() {
      clear(list); var term = q.value.trim().toLowerCase();
      var t = h('table', { class: 'admin-table' }, h('tr', null, ['Person', 'Role', 'Status', 'Last sign-in', ''].map(function (x) { return h('th', { text: x }); })));
      all.filter(function (u) { return !term || u.username.toLowerCase().indexOf(term) >= 0; }).forEach(function (u) {
        var me = S.me && u.username.toLowerCase() === S.me.username.toLowerCase(), extra = h('tr', { hidden: true }), exCell = h('td', { colspan: '5' }); extra.appendChild(exCell);
        var role = select([{ value: 'user', label: 'User' }, { value: 'admin', label: 'Admin' }], u.role, { 'aria-label': 'Role of ' + u.username, disabled: me });
        role.onchange = function () { put(u, { role: role.value }, u.username + ' is now ' + role.value); };
        function open(kind) {
          clear(exCell); extra.hidden = false;
          if (kind === 'pw') {
            var pw = h('input', { type: 'text', autocomplete: 'off', value: People.genPw() });
            exCell.appendChild(h('div', { class: 'inline-form' }, field('New password for ' + u.username, pw, 'Shown here so you can pass it on. They are signed out and should change it after signing in.'),
              btn('Generate another', '', function () { pw.value = People.genPw(); }), btn('Copy', '', function () { navigator.clipboard.writeText(pw.value).then(function () { flash('ok', 'Copied'); }); }),
              btn('Save password', 'primary', function () { put(u, { password: pw.value }, 'Password changed for ' + u.username); }), btn('Cancel', '', function () { extra.hidden = true; })));
            pw.select();
          } else {
            exCell.appendChild(h('div', { class: 'inline-form' }, h('span', { text: 'Delete ' + u.username + '? This cannot be undone.' }),
              btn('Delete', 'danger', function () { api('/admin/users/' + u.id, { method: 'DELETE' }).then(function () { flash('ok', u.username + ' was deleted'); return reload(); }).catch(function (e) { flash('error', e.message); }); }), btn('Cancel', '', function () { extra.hidden = true; })));
          }
        }
        t.appendChild(h('tr', null,
          h('td', null, h('strong', { text: u.username }), me ? h('span', { class: 'small', text: '  (you)' }) : null, h('div', { class: 'small', text: 'added ' + fmtDate(u.created_at) })),
          h('td', null, role),
          h('td', null, u.disabled ? People.pill('off', 'Turned off') : u.sessions ? People.pill('ok', 'Signed in' + (u.sessions > 1 ? ' (' + u.sessions + ')' : '')) : People.pill('idle', 'Active')),
          h('td', { text: People.ago(u.last_login) }),
          h('td', null, h('div', { class: 'acts' },
            btn('Reset password', '', function () { open('pw'); }),
            u.sessions && !me ? btn('Sign out', '', function () { api('/admin/users/' + u.id + '/signout', { method: 'POST' }).then(function () { flash('ok', u.username + ' was signed out'); return reload(); }); }) : null,
            me ? null : btn(u.disabled ? 'Turn on' : 'Turn off', '', function () { put(u, { disabled: !u.disabled }, u.username + (u.disabled ? ' can sign in again' : ' was turned off and signed out')); }),
            me ? null : btn('Delete', '', function () { open('del'); })))));
        t.appendChild(extra);
      });
      list.appendChild(t); if (!all.length) list.appendChild(h('p', { class: 'small', text: 'No one yet.' }));
    }
    q.addEventListener('input', draw);
    // add a person
    var nm = h('input', { type: 'text', autocomplete: 'off' }), pw = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Type one or press Generate' }), role = select([{ value: 'user', label: 'User (can make videos)' }, { value: 'admin', label: 'Admin (also manages people, keys and connections)' }], 'user');
    var add = h('div', { class: 'card admin-sec' }, h('h3', { text: 'Add a person' }),
      h('div', { class: 'inline-form' }, field('User name', nm, 'Letters, numbers and . _ @ + -'), field('Starting password', pw, 'Shown so you can pass it on. At least ' + 10 + ' characters.'), field('Role', role),
        btn('Generate', '', function () { pw.value = People.genPw(); }),
        btn('Add person', 'primary', function () { api('/admin/users', { method: 'POST', body: { username: nm.value, password: pw.value, role: role.value } }).then(function () { flash('ok', nm.value + ' was added. Give them the password; they can change it from the menu at the top.'); nm.value = ''; pw.value = People.genPw(); return reload(); }).catch(function (e) { flash('error', e.message); }); })));
    host.appendChild(note); host.appendChild(add);
    host.appendChild(h('div', { class: 'card admin-sec' }, h('div', { class: 'row-between' }, h('h3', { text: 'People' }), q), list));
    reload();
  },
  keys: function (host) {
    var note = h('div', { role: 'status' }); host.appendChild(note);
    host.appendChild(h('p', { class: 'small', text: 'A key saved here is stored encrypted and used instead of the one the studio was started with. Keys are never shown again, only their first and last characters. Remove a saved key to go back to the started-with one.' }));
    var wrap = h('div'); host.appendChild(wrap);
    function load() {
      api('/admin/keys').then(function (d) {
        clear(wrap);
        var rows = [];
        d.keys.forEach(function (k) {
          var inp = h('input', { type: k.secret ? 'password' : 'text', autocomplete: 'off', placeholder: k.set ? 'Paste a new one to replace it' : 'Paste it here' }), out = h('span', { class: 'small', role: 'status' });
          function test() { out.textContent = 'Checking\u2026'; return api('/admin/keys/' + k.name + '/test', { method: 'POST' }).then(function (r) { clear(out); out.appendChild(People.pill(r.ok ? 'ok' : 'bad', r.message)); }).catch(function (e) { out.textContent = e.message; }); }
          rows.push({ k: k, test: test });
          wrap.appendChild(h('div', { class: 'card admin-sec' },
            h('div', { class: 'row-between' }, h('h3', { text: k.label }), k.set ? People.pill('ok', 'In use: ' + k.preview + ' (' + k.source + ')') : People.pill('off', 'Not set')),
            h('div', { class: 'inline-form' }, field('Key', inp),
              btn('Save', 'primary', function () { if (!inp.value.trim()) { out.textContent = 'Paste a key first'; return; } api('/admin/keys/' + k.name, { method: 'PUT', body: { value: inp.value } }).then(function () { load(); }).catch(function (e) { out.textContent = e.message; }); }),
              k.secret && k.set ? btn('Test', '', test) : null,
              k.source === 'saved here' ? btn('Remove', '', function () { api('/admin/keys/' + k.name, { method: 'PUT', body: { value: '' } }).then(load); }) : null),
            out));
        });
        wrap.insertBefore(h('div', { class: 'acts', style: 'margin-bottom:.6rem' }, btn('Test every key', '', function () { rows.filter(function (r) { return r.k.secret && r.k.set; }).forEach(function (r) { r.test(); }); })), wrap.firstChild);
      }).catch(function (e) { clear(wrap); wrap.appendChild(msgBox('error', e.message)); });
    }
    load();
  },
  conns: function (host) {
    api('/admin/connections').then(function (d) {
      host.appendChild(h('p', { class: 'small', text: 'What the studio signs in to. Passwords are never shown. To change an app or its login, use the Apps tab.' }));
      var a = h('div', { class: 'card admin-sec' }, h('h3', { text: 'AI services' }));
      var t = h('table', { class: 'admin-table' }, h('tr', null, h('th', { text: 'Service' }), h('th', { text: 'Key' }), h('th', { text: '' })));
      d.providers.forEach(function (x) { t.appendChild(h('tr', null, h('td', { text: x.label }), h('td', null, x.set ? People.pill('ok', 'Set (' + x.source + ')') : People.pill('off', 'Not set')), h('td', null, btn('Manage', '', function () { People.sub = 'keys'; People.render(); })))); });
      a.appendChild(t); host.appendChild(a);
      var b = h('div', { class: 'card admin-sec' }, h('h3', { text: 'Apps' }));
      if (!d.apps.length) b.appendChild(h('p', { class: 'small', text: 'No apps yet. Add one in the Apps tab.' }));
      else {
        var t2 = h('table', { class: 'admin-table' }, h('tr', null, ['App', 'Address', 'Mode', 'Saved login', 'Session', ''].map(function (x) { return h('th', { text: x }); })));
        d.apps.forEach(function (x) { t2.appendChild(h('tr', null, h('td', { text: x.name }), h('td', { class: 'small', text: x.url }), h('td', null, People.pill(x.read_only ? 'idle' : 'warn', x.read_only ? 'Read-only' : 'Can change things')), h('td', null, x.login ? People.pill('ok', x.login.username) : People.pill('off', 'None')), h('td', null, x.signed_in ? People.pill('ok', 'Signed in') : People.pill('off', 'Not signed in')), h('td', null, h('a', { class: 'btn', href: '#apps', text: 'Open Apps' })))); });
        b.appendChild(t2);
      }
      host.appendChild(b);
    }).catch(function (e) { host.appendChild(msgBox('error', e.message)); });
  },
  activity: function (host) {
    var wrap = h('div'); host.appendChild(h('div', { class: 'acts' }, btn('Refresh', '', function () { clear(host); People.activity(host); }))); host.appendChild(wrap);
    api('/admin/activity').then(function (d) {
      if (!d.activity.length) { wrap.appendChild(h('p', { class: 'small', text: 'Nothing yet.' })); return; }
      var t = h('table', { class: 'admin-table' }, h('tr', null, ['When', 'Who', 'What', 'Detail'].map(function (x) { return h('th', { text: x }); })));
      d.activity.forEach(function (a) { t.appendChild(h('tr', null, h('td', { text: fmtDate(a.at) }), h('td', { text: a.actor }), h('td', null, /failed/i.test(a.event) ? People.pill('bad', a.event) : a.event), h('td', { class: 'small', text: a.detail }))); });
      wrap.appendChild(h('div', { class: 'card admin-sec' }, h('p', { class: 'small', text: 'The last 150 events: sign-ins, people and keys. Passwords and keys are never recorded.' }), t));
    }).catch(function (e) { wrap.appendChild(msgBox('error', e.message)); });
  },
};
