/* How report freshness and resource status are shown — Person 2
   Adds CC.timeAgo and CC.statusPill (load right after common.js).
   A status pill always has an icon AND a label, never colour alone:
     ● Favorable   ▲ Unfavorable   ? Unknown (no reports in 120 min)   ■ Inactive */
(() => {
  const { el } = CC;

  /** 0 → "just now", 75 → "1 h 15 min ago", 3000 → "2 days ago" */
  function timeAgo(minutes) {
    if (minutes === null || minutes === undefined) return 'never';
    const m = Math.max(0, Math.floor(minutes));
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} h ${m % 60} min ago`;
    const d = Math.floor(h / 24);
    return `${d} day${d === 1 ? '' : 's'} ago`;
  }

  /** Pill for a status object from the API ({ label, level, ... }). */
  function statusPill(status, isActive = true) {
    if (!isActive) return el('span', { class: 'pill inactive', text: 'Inactive' });
    const level = status ? status.level : 'unknown';
    const label = status ? status.label : 'Unknown';
    const title = level === 'unknown' ? 'No reports in the last 120 minutes' : `Estimated: ${level}`;
    return el('span', { class: `pill ${level}`, title, text: label });
  }

  /** "Updated 5 min ago · 2 reports" or the Unknown explanation. */
  function freshnessText(status) {
    if (!status || status.level === 'unknown') return 'No reports in the last 120 min';
    const n = status.activeReports;
    return `Updated ${timeAgo(status.newestAgeMinutes)} · ${n} report${n === 1 ? '' : 's'}`;
  }

  Object.assign(CC, { timeAgo, statusPill, freshnessText });
})();
