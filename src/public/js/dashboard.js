/* Dashboard (Person 3): live data from GET /api/dashboard, refreshed with
   fetch() every 30 s and whenever the tab becomes visible again. */
(() => {
  const { el, api } = CC;
  const byId = id => document.getElementById(id);
  const SEGMENTS = [
    { key: 'favorable', label: 'Favorable', color: '#247b68' },
    { key: 'unfavorable', label: 'Unfavorable', color: '#de8e52' },
    { key: 'unknown', label: 'Unknown', color: '#b8c4bc' },
  ];

  byId('conditionLegend').replaceChildren(...SEGMENTS.map(s =>
    el('span', {}, el('span', { class: 'chart-swatch', style: `background:${s.color}` }), s.label)));

  function resourceList(items, empty) {
    if (!items.length) return [el('div', { class: 'empty', text: empty })];
    return items.map(r => el('div', { class: 'list-row' },
      el('div', {},
        el('a', { href: `/resource.html?id=${r.id}`, text: r.name }),
        el('small', { text: `${r.categoryName} · ${r.buildingName} · ${CC.timeAgo(r.newestAgeMinutes)}` })),
      CC.statusPill({ label: r.statusLabel, level: r.score >= 0.5 ? 'favorable' : 'unfavorable' })));
  }

  async function load() {
    try {
      const d = await api('/api/dashboard');
      byId('dashError').replaceChildren();
      byId('activeResources').textContent = d.activeResources;
      byId('activeReports').textContent = d.activeReports;
      byId('recentResources').textContent = d.recentlyReportedResources;
      byId('favorableCount').textContent = d.conditions.favorable;
      for (const k of ['favorable', 'unfavorable', 'unknown']) byId(k).textContent = d.conditions[k];

      CCCharts.stackedBars(byId('conditionsChart'), d.byCategory, SEGMENTS);

      const activity = byId('recentActivity');
      activity.replaceChildren(...(d.latestReports.length
        ? d.latestReports.map(r => el('a', { class: 'activity-item', href: `/resource.html?id=${r.resourceId}` },
            el('span', { class: 'activity-dot', 'aria-hidden': 'true', text: '↗' }),
            el('div', { class: 'activity-body' }, el('strong', { text: r.resourceName }), el('p', { text: r.conditionLabel })),
            el('span', { class: 'activity-age', text: CC.timeAgo(r.ageMinutes) })))
        : [el('div', { class: 'empty', text: 'No reports in the last 120 minutes.' })]));

      byId('favorableList').replaceChildren(...resourceList(d.favorable, 'Nothing reported as favorable right now.'));
      byId('unfavorableList').replaceChildren(...resourceList(d.unfavorable, 'Nothing reported as unfavorable right now.'));
      byId('updatedAt').textContent = 'Updated ' + new Date(d.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch (err) {
      CC.showError(byId('dashError'), 'Could not refresh the dashboard: ' + err.message, load);
    }
  }

  renderShell({ active: 'dashboard', title: 'Dashboard' });
  byId('refresh').addEventListener('click', load);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  setInterval(() => { if (!document.hidden) load(); }, 30000);
  load();
})();
