/* Recommendations (Person 3): GET /api/recommendations with category,
   location (or Any), a category-relevant condition and an optional feature. */
(() => {
  const { el, api } = CC;
  const byId = id => document.getElementById(id);
  const categorySelect = byId('categorySelect');
  const locationSelect = byId('locationSelect');
  const conditionSelect = byId('conditionSelect');
  const featureSelect = byId('featureSelect');
  const sortSelect = byId('sortSelect');
  const list = byId('recommendationList');
  const CARD_CLASS = { study_area: 'study', computer_lab: 'lab', printer: 'printer', cafeteria: 'cafeteria' };
  let categories = [];
  let lastResults = [];
  let requestId = 0;

  function fillPreferences() {
    const cat = categories.find(c => c.code === categorySelect.value);
    conditionSelect.replaceChildren(new Option('Best available', 'any'),
      ...cat.conditions.map(c => new Option(c.label, c.code)));
    conditionSelect.value = cat.conditions[0].code; // default: the best condition (e.g. Quiet)
    featureSelect.replaceChildren(new Option('No specific feature', 'any'),
      ...cat.features.map(f => new Option(f.label, f.code)));
  }

  function conditionTagClass(status) {
    if (status.level === 'unknown') return 'unknown';
    if (status.score >= 0.75) return '';
    return status.score >= 0.5 ? 'mid' : 'bad';
  }

  function card(r) {
    const rec = r.recommendation;
    const head = el('div', { class: `rec-card-top ${CARD_CLASS[categorySelect.value] || ''}` },
      el('div', {},
        el('div', { class: 'category-name', text: r.buildingName }),
        el('h3', {}, el('a', { href: `/resource.html?id=${r.id}`, text: r.name }))),
      el('div', { class: `score-bubble ${rec.score === null ? 'unknown' : ''}`, 'aria-label': rec.score === null ? 'No score: status unknown' : `Score ${rec.score} out of 100` },
        el('strong', { text: rec.score === null ? '—' : String(rec.score) }),
        el('small', { text: rec.score === null ? 'Unknown' : '/ 100' })));

    const body = el('div', { class: 'rec-card-body' },
      el('p', { class: 'card-location', text: r.locationNote || r.buildingName }),
      el('div', { class: 'condition-line' },
        el('span', { class: `condition-tag ${conditionTagClass(r.status)}`, text: r.status.label }),
        el('span', { class: 'freshness-tag', text: rec.freshness })),
      el('ul', { class: 'explain' }, rec.explanation.map(line => el('li', { text: line }))));

    const labels = { recommended: '✓ Recommended', alternative: 'Alternative', unknown: 'Status unknown' };
    const foot = el('div', { class: 'rec-card-bottom' },
      el('span', { class: `match-label ${rec.match === 'recommended' ? '' : rec.match}`, text: labels[rec.match] }),
      el('a', { href: `/resource.html?id=${r.id}`, text: 'Details & report →' }));
    return el('article', { class: 'rec-card' }, head, body, foot);
  }

  function render() {
    const results = [...lastResults];
    if (sortSelect.value === 'fresh') {
      results.sort((a, b) => (a.status.newestAgeMinutes ?? 1e9) - (b.status.newestAgeMinutes ?? 1e9));
    } else if (sortSelect.value === 'name') {
      results.sort((a, b) => a.name.localeCompare(b.name));
    } // 'best' keeps the server's ranking
    const recommended = results.filter(r => r.recommendation.match === 'recommended').length;
    byId('resultCount').textContent = `${results.length} place${results.length === 1 ? '' : 's'} · ${recommended} recommended`;
    list.replaceChildren(...(results.length
      ? results.map(card)
      : [el('div', { class: 'empty-results' }, el('strong', { text: 'No places match these filters.' }), 'Try "Any location" or another category.')]));
  }

  async function load() {
    const id = ++requestId;
    CC.loading(list, 'Ranking places…');
    const params = new URLSearchParams({
      category: categorySelect.value,
      building: locationSelect.value,
      condition: conditionSelect.value,
      feature: featureSelect.value,
    });
    try {
      const data = await api('/api/recommendations?' + params);
      if (id !== requestId) return;
      lastResults = data.results;
      const pref = data.preferences.condition ? `"${data.preferences.condition.label}"` : 'the best condition';
      byId('resultDescription').textContent =
        `${data.category.name}s in ${data.location.name.toLowerCase() === 'any location' ? 'any building' : data.location.name}, ranked for ${pref}` +
        (data.preferences.feature ? ` with ${data.preferences.feature.label.toLowerCase()}.` : '.');
      render();
    } catch (err) {
      if (id === requestId) CC.showError(list, err.message, load);
    }
  }

  async function init() {
    renderShell({ active: 'recommendations', title: 'For you' });
    try {
      const [cats, buildings] = await Promise.all([api('/api/categories'), api('/api/buildings')]);
      categories = cats;
      cats.forEach(c => categorySelect.add(new Option(c.name, c.code)));
      buildings.forEach(b => locationSelect.add(new Option(b.name, b.id)));
      fillPreferences();
    } catch (err) {
      CC.showError(list, 'Could not load the filters: ' + err.message, init);
      return;
    }
    categorySelect.addEventListener('change', () => { fillPreferences(); load(); });
    for (const s of [locationSelect, conditionSelect, featureSelect]) s.addEventListener('change', load);
    sortSelect.addEventListener('change', render);
    byId('resetFilters').addEventListener('click', () => {
      categorySelect.selectedIndex = 0;
      locationSelect.value = 'any';
      sortSelect.value = 'best';
      fillPreferences();
      load();
    });
    load();
  }
  init();
})();
