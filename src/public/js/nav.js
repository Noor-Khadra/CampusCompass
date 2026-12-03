/* CampusCompass — sidebar + top bar for every page (Person 1)
   Usage: <aside class="sidebar" id="sidebar"></aside> … <header class="topbar" id="topbar"></header>
          renderShell({ active: 'resources', title: 'Resources' }).then(me => …)
   Shows links according to who is logged in (admins also see "Admin"). */
const NAV_LINKS = [
  { key: 'resources', href: '/', icon: '▤', label: 'Resources' },
  { key: 'dashboard', href: '/dashboard.html', icon: '▦', label: 'Dashboard' },
  { key: 'recommendations', href: '/recommendations.html', icon: '✦', label: 'For you' },
  { key: 'trends', href: '/trends.html', icon: '↗', label: 'Trends' },
  { key: 'admin', href: '/admin.html', icon: '⚙', label: 'Admin', adminOnly: true },
];

async function getMe() {
  try {
    return await CC.api('/auth/me');
  } catch {
    return { loggedIn: false };
  }
}

async function renderShell({ active, title }) {
  const { el } = CC;
  const me = await getMe();

  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    const links = NAV_LINKS
      .filter(link => !link.adminOnly || me.role === 'admin')
      .map(link => el('a', {
        href: link.href,
        class: 'nav-item' + (link.key === active ? ' active' : ''),
        'aria-current': link.key === active ? 'page' : null,
      }, el('span', { class: 'nav-symbol', 'aria-hidden': 'true', text: link.icon }), ' ' + link.label));

    sidebar.replaceChildren(
      el('a', { class: 'brand', href: '/' },
        el('span', { class: 'brand-mark', 'aria-hidden': 'true', text: '⌁' }),
        el('span', {}, 'Campus', el('span', { class: 'brand-em', text: 'Compass' }))),
      el('div', { class: 'workspace', text: 'WORKSPACE' }),
      el('nav', { class: 'navigation', 'aria-label': 'Main' }, links),
      el('div', { class: 'sidebar-footer' },
        el('div', { class: 'sidebar-note' },
          el('strong', { text: 'Reports expire after 120 min' }),
          el('p', { text: 'Newer reports count more. No recent reports means the status is Unknown.' }))),
    );
  }

  const topbar = document.getElementById('topbar');
  if (topbar) {
    const userArea = el('div', { class: 'user-area' });
    if (me.loggedIn) {
      const logout = el('form', { method: 'POST', action: '/auth/logout' },
        el('button', { class: 'btn small ghost', type: 'submit', text: 'Log out' }));
      userArea.append(el('span', { class: 'user-name', text: 'Hi, ' + me.name }));
      if (me.role === 'admin') userArea.append(el('span', { class: 'role-badge', text: 'Admin' }));
      userArea.append(logout);
    } else {
      userArea.append(
        el('a', { class: 'btn small ghost', href: '/login.html?next=' + encodeURIComponent(location.pathname + location.search), text: 'Log in' }),
        el('a', { class: 'btn small', href: '/register.html', text: 'Register' }));
    }
    topbar.replaceChildren(
      el('div', { class: 'breadcrumb' }, 'CampusCompass', el('span', { text: '/' }), el('strong', { text: title })),
      userArea);
  }
  return me;
}
