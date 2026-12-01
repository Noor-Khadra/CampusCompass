/* Latest valid reports + report history on the details page (Person 2)
   - "Latest valid reports": the last 120 minutes, with Confirm/Dispute (votes.js)
   - "Report history": everything, expired reports greyed out
   Reloads (with fetch, no page reload) when:
     cc:report-added  → report-form.js saved a new report
     cc:votes-changed → votes.js changed a vote (votes change report weights)
     every 60 s       → reports expire while the page is open
   After each load it fires cc:status so resource.js redraws the status. */
(() => {
  const { el, api } = CC;
  const activeList = document.getElementById('activeReports');
  const historyList = document.getElementById('reportHistory');
  let me = { loggedIn: false };
  let resource = null;
  let historyLimit = 15;

  function reportItem(r) {
    return el('article', { class: 'report-item' },
      el('div', { class: 'report-head' },
        el('span', { class: 'report-condition', text: r.conditionLabel }),
        el('span', { class: 'report-meta', text: `${r.authorName}${r.isMine ? ' (you)' : ''} · ${CC.timeAgo(r.ageMinutes)}` })),
      // textContent: a comment like <script>…</script> is shown, never run
      r.comment ? el('p', { class: 'report-comment', text: r.comment }) : null,
      el('div', { class: 'report-weight', text: `Weight ${r.weight.toFixed(2)} in the status (newer and confirmed reports weigh more)` }),
      CCVotes.render(r, me));
  }

  function historyTable(reports) {
    if (!reports.length) return el('div', { class: 'empty', text: 'No reports yet.' });
    return el('div', { class: 'table-wrap' },
      el('table', { class: 'data' },
        el('thead', {}, el('tr', {},
          el('th', { text: 'When' }), el('th', { text: 'Condition' }), el('th', { text: 'Comment' }),
          el('th', { text: 'Votes' }), el('th', { text: 'Counts now?' }))),
        el('tbody', {}, reports.map(r => el('tr', { class: r.active ? '' : 'muted' },
          el('td', { class: 'nowrap', text: CC.timeAgo(r.ageMinutes) }),
          el('td', { text: r.conditionLabel }),
          el('td', { class: 'report-comment', text: r.comment || '—' }),
          el('td', { class: 'nowrap', text: `✓${r.confirms} ✕${r.disputes}` }),
          el('td', { text: r.active ? 'Yes' : 'Expired' }))))));
  }

  async function loadReports() {
    if (!resource) return;
    try {
      const data = await api(`/api/resources/${resourceId}/reports?history=${historyLimit}`);
      activeList.replaceChildren(...(data.active.length
        ? data.active.map(reportItem)
        : [el('div', { class: 'empty', text: 'No reports in the last 120 minutes, so the status is Unknown. Be the first to report!' })]));
      historyList.replaceChildren(historyTable(data.history));
      if (data.history.length === historyLimit && historyLimit < 200) {
        historyList.append(el('button', {
          class: 'btn small secondary', type: 'button', style: 'margin-top:12px', text: 'Show older reports',
          onclick: () => { historyLimit = 200; loadReports(); },
        }));
      }
      document.dispatchEvent(new CustomEvent('cc:status', { detail: { status: data.status, isActive: resource.isActive } }));
    } catch (err) {
      CC.showError(activeList, err.message, loadReports);
    }
  }

  document.addEventListener('cc:resource', async e => {
    resource = e.detail;
    me = await window.ccMe;
    CC.loading(activeList, 'Loading reports…');
    loadReports();
  });
  document.addEventListener('cc:report-added', loadReports);
  document.addEventListener('cc:votes-changed', CC.debounce(loadReports, 400));
  setInterval(() => { if (resource && !document.hidden) loadReports(); }, 60000);
})();
