/* Resource details page: header, info and estimated status (Person 1)
   Other scripts on this page:
     votes.js   → Confirm / Dispute buttons (Person 1)
     reports.js → report form, latest reports, history (Person 2)
   reports.js fires "cc:status" with a fresh status after a new report or
   vote, and this file redraws the status panel. */
const resourceId = Number(new URLSearchParams(location.search).get('id'));
window.ccMe = renderShell({ active: 'resources', title: 'Resource' });

(() => {
  const { el, api } = CC;
  const header = document.getElementById('resourceHeader');

  function renderStatus(status, isActive) {
    const panel = document.getElementById('statusPanel');
    if (!isActive) {
      panel.replaceChildren(el('div', { class: 'alert info', text: 'This resource is deactivated and does not accept reports.' }));
      return;
    }
    if (status.level === 'unknown') {
      panel.replaceChildren(
        el('div', { class: 'status-box' }, CC.statusPill(status), el('span', { class: 'status-big', text: 'Unknown' })),
        el('p', { class: 'status-meta', text: 'Nobody has reported this place in the last 120 minutes, so we cannot estimate it. Older reports are still listed in the history below.' }));
      return;
    }
    const breakdown = el('div', { class: 'breakdown', 'aria-label': 'How the reports are weighted' },
      status.breakdown.map(b => el('div', { class: 'breakdown-row' },
        el('span', { text: b.label }),
        el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill', style: `width:${Math.round(b.share * 100)}%` })),
        el('strong', { text: Math.round(b.share * 100) + '%' }))));
    panel.replaceChildren(
      el('div', { class: 'status-box' }, el('span', { class: 'status-big', text: status.label }), CC.statusPill({ ...status, label: status.level === 'favorable' ? 'Favorable' : 'Unfavorable' })),
      el('p', { class: 'status-meta', text:
        `Based on ${status.activeReports} active report${status.activeReports === 1 ? '' : 's'}; newest ${CC.timeAgo(status.newestAgeMinutes)}. ` +
        `Newer reports and confirmed reports count more.` }),
      breakdown);
  }

  function renderInfo(r) {
    const info = document.getElementById('resourceInfo');
    info.replaceChildren(
      el('p', { class: 'card-description', text: r.description }),
      el('dl', { class: 'info-list', style: 'margin-top:14px' },
        el('dt', { text: 'Category' }), el('dd', { text: r.categoryName }),
        el('dt', { text: 'Building' }), el('dd', { text: r.buildingName }),
        r.locationNote ? [el('dt', { text: 'Where' }), el('dd', { text: r.locationNote })] : null,
        r.capacity ? [el('dt', { text: 'Capacity' }), el('dd', { text: `${r.capacity} seats` })] : null,
        el('dt', { text: 'Status' }), el('dd', { text: r.isActive ? 'Active' : 'Deactivated' })),
      r.features.length
        ? el('div', { class: 'card-tags', style: 'margin-top:14px' }, r.features.map(f => el('span', { class: 'tag', text: f.label })))
        : null);
  }

  async function load() {
    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      CC.showError(header, 'No resource selected. Go back and choose one from the list.');
      return;
    }
    try {
      const r = await api(`/api/resources/${resourceId}`);
      document.title = `CampusCompass | ${r.name}`;
      header.replaceChildren(
        el('div', { class: 'eyebrow', style: 'margin-top:18px', text: r.categoryName.toUpperCase() }),
        el('div', { class: 'title-row' },
          el('div', {},
            el('h1', { text: r.name }),
            el('p', { class: 'subtitle', text: `${r.buildingName}${r.locationNote ? ' · ' + r.locationNote : ''}` })),
          CC.statusPill(r.status, r.isActive)));
      renderInfo(r);
      renderStatus(r.status, r.isActive);
      document.getElementById('detailGrid').hidden = false;
      document.dispatchEvent(new CustomEvent('cc:resource', { detail: r }));
    } catch (err) {
      CC.showError(header, err.status === 404 ? 'This resource does not exist or is no longer active.' : err.message,
        err.status === 404 ? null : load);
    }
  }

  document.addEventListener('cc:status', e => {
    renderStatus(e.detail.status, e.detail.isActive !== false);
    const pill = header.querySelector('.pill');
    if (pill) pill.replaceWith(CC.statusPill(e.detail.status, e.detail.isActive !== false));
  });

  load();
})();
