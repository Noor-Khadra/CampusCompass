/* Confirm / Dispute voting (Person 1)
   CCVotes.render(report, me) → element with the two buttons and totals.
   - visitors are sent to log in
   - your own report: buttons disabled ("You can't vote on your own report")
   - clicking the same button again removes your vote; clicking the other
     one switches it. Totals update immediately from the server response.
   After a change it fires "cc:votes-changed" so reports.js can refresh the
   estimated status (votes change how much a report counts). */
const CCVotes = (() => {
  const { el, api } = CC;

  function render(report, me) {
    const wrap = el('div', { class: 'vote-bar' });
    let state = { confirms: report.confirms, disputes: report.disputes, myVote: report.myVote };
    let busy = false;

    const confirmBtn = el('button', { type: 'button', class: 'vote-btn confirm' });
    const disputeBtn = el('button', { type: 'button', class: 'vote-btn dispute' });
    const note = el('span', { class: 'vote-note' });

    function paint() {
      confirmBtn.textContent = `✓ Confirm (${state.confirms})`;
      disputeBtn.textContent = `✕ Dispute (${state.disputes})`;
      confirmBtn.setAttribute('aria-pressed', String(state.myVote === 'confirm'));
      disputeBtn.setAttribute('aria-pressed', String(state.myVote === 'dispute'));
      const disabled = busy || report.isMine;
      confirmBtn.disabled = disabled;
      disputeBtn.disabled = disabled;
    }

    async function vote(choice) {
      if (!me || !me.loggedIn) { location.href = CC.loginUrl('Log in to confirm or dispute reports'); return; }
      busy = true; paint();
      try {
        state = state.myVote === choice
          ? await api(`/api/reports/${report.id}/vote`, { method: 'DELETE' })
          : await api(`/api/reports/${report.id}/vote`, { method: 'PUT', body: { vote: choice } });
        note.textContent = state.myVote ? `You ${state.myVote === 'confirm' ? 'confirmed' : 'disputed'} this report` : 'Vote removed';
        document.dispatchEvent(new CustomEvent('cc:votes-changed', { detail: { reportId: report.id, ...state } }));
      } catch (err) {
        if (err.status === 401) { location.href = CC.loginUrl(); return; }
        CC.toast(err.message, 'error');
      } finally {
        busy = false; paint();
      }
    }

    confirmBtn.addEventListener('click', () => vote('confirm'));
    disputeBtn.addEventListener('click', () => vote('dispute'));
    if (report.isMine) note.textContent = "Your report — you can't vote on it";
    else if (state.myVote) note.textContent = `You ${state.myVote === 'confirm' ? 'confirmed' : 'disputed'} this report`;
    paint();
    wrap.append(confirmBtn, disputeBtn, note);
    return wrap;
  }

  return { render };
})();
