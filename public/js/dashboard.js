/* CampusCompass / Person 3 — Dashboard preview.
   DEMO DATA ONLY: replace the sample arrays with Fetch to your team's API later.
   The current-condition labels below are illustrative; Person 2's status
   algorithm is the source of truth for the real website. */
const demoResources = [
  { id: 1, name: 'Jafet Library', active: true, condition: 'favorable' },
  { id: 2, name: 'Bechtel Study Lounge', active: true, condition: 'unfavorable' },
  { id: 3, name: 'West Hall Printer', active: true, condition: 'favorable' },
  { id: 4, name: 'Science Complex Lab', active: true, condition: 'unknown' },
  { id: 5, name: 'Campus Cafeteria', active: true, condition: 'unfavorable' },
  { id: 6, name: 'Reading Corner', active: true, condition: 'unknown' },
  { id: 7, name: 'Closed Resource', active: false, condition: 'unknown' }
];
const demoReports = [
  { resourceId: 1, condition: 'Quiet', minutesAgo: 5 },
  { resourceId: 1, condition: 'Quiet', minutesAgo: 32 },
  { resourceId: 2, condition: 'Crowded', minutesAgo: 18 },
  { resourceId: 3, condition: 'Working', minutesAgo: 26 },
  { resourceId: 5, condition: 'Long wait', minutesAgo: 41 },
  { resourceId: 5, condition: 'Long wait', minutesAgo: 92 },
  { resourceId: 2, condition: 'Moderate', minutesAgo: 170 } // expired; not active
];
const byId = id => document.getElementById(id);
const activeResources = demoResources.filter(resource => resource.active);
const activeReports = demoReports.filter(report => report.minutesAgo <= 120);
const distinctReportedResourceIds = new Set(activeReports.map(report => report.resourceId));
const counts = {
  favorable: activeResources.filter(resource => resource.condition === 'favorable').length,
  unfavorable: activeResources.filter(resource => resource.condition === 'unfavorable').length,
  unknown: activeResources.filter(resource => resource.condition === 'unknown').length
};
byId('today').textContent = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'short', day: 'numeric' }).format(new Date());
byId('activeResources').textContent = activeResources.length;
byId('activeReports').textContent = activeReports.length;
byId('recentResources').textContent = distinctReportedResourceIds.size;
for (const condition of ['favorable', 'unfavorable', 'unknown']) byId(condition).textContent = counts[condition];
const chart = byId('conditionsChart');
for (const condition of ['favorable', 'unfavorable', 'unknown']) {
  const row = document.createElement('div');
  row.className = 'chart-row';
  const label = document.createElement('span'); label.textContent = condition[0].toUpperCase() + condition.slice(1);
  const track = document.createElement('div'); track.className = 'bar-track';
  const fill = document.createElement('div'); fill.className = `bar-fill ${condition}`;
  fill.style.width = `${100 * counts[condition] / Math.max(1, activeResources.length)}%`;
  track.appendChild(fill);
  const count = document.createElement('strong'); count.textContent = counts[condition];
  row.append(label, track, count);
  chart.appendChild(row);
}
chart.firstChild?.nodeType === Node.TEXT_NODE && chart.firstChild.remove();
const activity = byId('recentActivity');
activity.replaceChildren();
for (const report of [...activeReports].sort((a, b) => a.minutesAgo - b.minutesAgo).slice(0, 4)) {
  const resource = demoResources.find(item => item.id === report.resourceId);
  const item = document.createElement('div'); item.className = 'activity-item';
  const symbol = document.createElement('span'); symbol.className = 'activity-dot'; symbol.textContent = '↗';
  const body = document.createElement('div'); body.className = 'activity-body';
  const title = document.createElement('strong'); title.textContent = resource?.name ?? 'Campus resource';
  const detail = document.createElement('p'); detail.textContent = report.condition;
  const age = document.createElement('span'); age.className = 'activity-age'; age.textContent = `${report.minutesAgo} min ago`;
  body.append(title, detail); item.append(symbol, body, age); activity.appendChild(item);
}
