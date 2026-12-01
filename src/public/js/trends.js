/* Historic trend graphs — creative extension (Person 3)
   GET /api/dashboard/trends → daily average condition per category and
   average condition by hour of day for one category. */
(() => {
  const { el, api } = CC;
  const byId = id => document.getElementById(id);
  // fixed categorical order, assigned by category (never by rank)
  const COLORS = { study_area: '#257de0', computer_lab: '#f47230', printer: '#00b894', cafeteria: '#f2a600' };
  const pct = v => Math.round(v * 100) + '%';
  let data = null;
  let showTable = false;

  function dayList(days) {
    const out = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    }
    return out;
  }
  const shortDay = iso => new Date(iso + 'T12:00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric' });

  function table(headers, rows) {
    return el('div', { class: 'table-wrap' }, el('table', { class: 'data' },
      el('thead', {}, el('tr', {}, headers.map(h => el('th', { text: h })))),
      el('tbody', {}, rows.map(r => el('tr', {}, r.map(c => el('td', { text: c })))))));
  }

  function drawDaily(categories) {
    const days = dayList(data.days);
    const series = categories.map(c => ({
      name: c.name,
      color: COLORS[c.code] || '#257de0',
      values: days.map(day => {
        const row = data.daily.find(d => d.day === day && d.categoryCode === c.code);
        return row ? row.avgScore : null;
      }),
    }));
    byId('dailyLegend').replaceChildren(...series.map(s =>
      el('span', {}, el('span', { class: 'chart-swatch', style: `background:${s.color}` }), s.name)));
    CCCharts.lineChart(byId('dailyChart'), { labels: days.map(shortDay), series, yMax: 1, format: pct });
    byId('dailyTable').replaceChildren(table(
      ['Day', ...categories.map(c => c.name)],
      days.map(day => [shortDay(day), ...categories.map(c => {
        const row = data.daily.find(d => d.day === day && d.categoryCode === c.code);
        return row ? `${pct(row.avgScore)} (${row.reports} reports)` : '—';
      })])));
  }

  async function loadHourly(categories) {
    const code = byId('categorySelect').value;
    const tz = new Date().getTimezoneOffset();
    try {
      const h = await api(`/api/dashboard/trends?days=${byId('daysSelect').value}&category=${encodeURIComponent(code)}&tzOffset=${tz}`);
      const hours = [];
      for (let i = 7; i <= 21; i++) hours.push(i);
      const labels = hours.map(x => `${x}:00`);
      const values = hours.map(x => h.hourly.find(r => r.hour === x)?.avgScore ?? null);
      const extra = hours.map(x => {
        const r = h.hourly.find(row => row.hour === x);
        return r ? `${r.reports} reports` : null;
      });
      const cat = categories.find(c => c.code === code);
      CCCharts.columnChart(byId('hourlyChart'), { labels, values, extra, color: COLORS[code], yMax: 1, format: pct });
      byId('hourlyChart').querySelector('svg')?.setAttribute('aria-label', `Average condition by hour for ${cat.name}`);
      byId('hourlyTable').replaceChildren(table(['Hour', 'Average condition', 'Reports'],
        hours.map((x, i) => [labels[i], values[i] === null ? '—' : pct(values[i]), extra[i] || '0 reports'])));
    } catch (err) {
      CC.showError(byId('hourlyChart'), err.message, () => loadHourly(categories));
    }
  }

  async function load(categories) {
    CC.loading(byId('dailyChart'));
    try {
      data = await api(`/api/dashboard/trends?days=${byId('daysSelect').value}&tzOffset=${new Date().getTimezoneOffset()}`);
      drawDaily(categories);
    } catch (err) {
      CC.showError(byId('dailyChart'), err.message, () => load(categories));
    }
    loadHourly(categories);
  }

  async function init() {
    renderShell({ active: 'trends', title: 'Trends' });
    let categories;
    try {
      categories = await api('/api/categories');
    } catch (err) {
      CC.showError(byId('dailyChart'), err.message, init);
      return;
    }
    categories.forEach(c => byId('categorySelect').add(new Option(c.name, c.code)));
    byId('categorySelect').value = 'cafeteria';
    byId('categorySelect').addEventListener('change', () => loadHourly(categories));
    byId('daysSelect').addEventListener('change', () => load(categories));
    byId('toggleTable').addEventListener('click', e => {
      showTable = !showTable;
      e.currentTarget.setAttribute('aria-pressed', String(showTable));
      e.currentTarget.textContent = showTable ? 'Hide data table' : 'Show data table';
      byId('dailyTable').hidden = !showTable;
      byId('hourlyTable').hidden = !showTable;
    });
    // redraw on resize so the SVG width fits the panel
    window.addEventListener('resize', CC.debounce(() => { if (data) { drawDaily(categories); loadHourly(categories); } }, 300));
    load(categories);
  }
  init();
})();
