// Fills <nav id="nav"></nav> on any page according to who is logged in.
async function renderNav() {
  const nav = document.getElementById('nav');
  if (!nav) return null;

  let me = { loggedIn: false };
  try {
    const r = await fetch('/auth/me', { headers: { Accept: 'application/json' } });
    me = await r.json();
  } catch (e) { /* server down: show logged-out nav */ }

  nav.innerHTML = '';
  const link = (href, label) => {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = label;
    nav.appendChild(a);
  };

  link('/', 'CampusCompass');
  if (me.loggedIn) {
    if (me.role === 'admin') link('/admin-test', 'Admin');
    const hello = document.createElement('span');
    hello.textContent = 'Hi, ' + me.name;
    nav.appendChild(hello);

    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/auth/logout';
    const btn = document.createElement('button');
    btn.textContent = 'Log out';
    form.appendChild(btn);
    nav.appendChild(form);
  } else {
    link('/login.html', 'Log in');
    link('/register.html', 'Register');
  }
  return me;
}
