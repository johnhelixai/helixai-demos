'use strict';
/* The login screen. On a studio with no accounts yet it asks for the first admin's name and password instead. */
(function () {
  var form = document.getElementById('login-form'), sub = document.getElementById('login-sub');
  function el(tag, attrs, kids) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function field(id, label, type, auto) { var i = el('input', { id: id, type: type, autocomplete: auto, required: '' }); return { wrap: el('div', { class: 'field' }, [el('label', { for: id, text: label }), i]), input: i }; }
  function post(path, body) { return fetch('/api/auth/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Something went wrong'); return j; }); }); }
  function build(setup) {
    var u = field('lu', 'User name', 'text', 'username'), p = field('lp', setup ? 'Choose a password (10 or more characters)' : 'Password', 'password', setup ? 'new-password' : 'current-password'), c = setup ? field('lc', 'Type the password again', 'password', 'new-password') : null;
    var err = el('div', { class: 'msg error', role: 'alert', hidden: '' }), go = el('button', { type: 'submit', class: 'btn primary', text: setup ? 'Create admin account' : 'Sign in' });
    form.textContent = ''; [u.wrap, p.wrap, c && c.wrap, err, go].forEach(function (x) { if (x) form.appendChild(x); });
    sub.textContent = setup ? 'Welcome. This studio has no accounts yet. Create the admin account: it can add other people and manage the AI keys and connections.' : 'Sign in to continue.';
    form.hidden = false; u.input.focus();
    form.onsubmit = function (e) {
      e.preventDefault(); err.hidden = true; go.disabled = true;
      post(setup ? 'setup' : 'login', { username: u.input.value, password: p.input.value, confirm: c ? c.input.value : undefined })
        .then(function () { location.href = '/'; })
        .catch(function (x) { err.textContent = x.message; err.hidden = false; go.disabled = false; p.input.value = ''; if (c) c.input.value = ''; p.input.focus(); });
    };
  }
  fetch('/api/auth/me').then(function (r) { return r.json(); }).then(function (m) { if (m.user) { location.href = '/'; return; } build(!!m.setup_needed); })
    .catch(function () { sub.textContent = 'The studio is not answering. Check that it is running.'; });
})();
