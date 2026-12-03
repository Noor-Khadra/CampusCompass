/* Resource directory: search + category/building filters (Person 1) */
(() => {
  const { el, api } = CC;
  const q = document.getElementById('q');
  const category = document.getElementById('category');
  const building = document.getElementById('building');
  const list = document.getElementById('resourceList');
  const count = document.getElementById('resultCount');
  let requestId = 0;

  // Keep filters in the URL so links like /?category=printer work.
  function readUrl() {
    const p = new URLSearchParams(location.search);
    q.value = p.get('q') || '';
    category.value = p.get('category') || '';
    building.value = p.get('building') || 'any';
  }
  function writeUrl() {
    const p = new URLSearchParams();
    if (q.value.trim()) p.set('q', q.value.trim());
    if (category.value) p.set('category', category.value);
    if (building.value !== 'any') p.set('building', building.value);
    history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
  }

  function card(r) {
    const status = r.status;
    const freshness = CC.freshnessText(status);
    return el('a', { class: 'resource-card', href: `/resource.html?id=${r.id}` },
      el('div', { class: 'resource-card-top' },
        el('div', {},
          el('div', { class: 'category-name', text: r.categoryName }),
          el('h2', { text: r.name })),
        CC.statusPill(status, r.isActive)),
      el('p', { class: 'card-location', text: `${r.buildingName}${r.locationNote ? ' · ' + r.locationNote : ''}` }),
      el('p', { class: 'card-description', text: r.description }),
      el('div', { class: 'card-tags' },
        r.capacity ? el('span', { class: 'tag', text: `${r.capacity} seats` }) : null,
        r.features.map(f => el('span', { class: 'tag', text: f.label }))),
      el('div', { class: 'card-footer', text: freshness }));
  }

  async function load() {
    const id = ++requestId;
    writeUrl();
    CC.loading(list, 'Loading resources…');
    count.textContent = '';
    const params = new URLSearchParams({ q: q.value.trim(), category: category.value, building: building.value });
    try {
      const resources = await api('/api/resources?' + params);
      if (id !== requestId) return; // a newer search finished first
      count.textContent = `${resources.length} resource${resources.length === 1 ? '' : 's'}`;
      if (!resources.length) {
        list.replaceChildren(el('div', { class: 'empty', text: 'No resources match your search. Try another name or category.' }));
        return;
      }
      list.replaceChildren(...resources.map(card));
    } catch (err) {
      if (id === requestId) CC.showError(list, err.message, load);
    }
  }

  async function init() {
    renderShell({ active: 'resources', title: 'Resources' });
    try {
      const [categories, buildings] = await Promise.all([api('/api/categories'), api('/api/buildings')]);
      categories.forEach(c => category.add(new Option(c.name, c.code)));
      buildings.forEach(b => building.add(new Option(b.name, b.id)));
    } catch (err) {
      CC.toast('Could not load filters: ' + err.message, 'error');
    }
    readUrl();
    document.getElementById('filters').addEventListener('submit', e => { e.preventDefault(); load(); });
    q.addEventListener('input', CC.debounce(load, 300));
    category.addEventListener('change', load);
    building.addEventListener('change', load);
    load();
  }
  init();
})();
