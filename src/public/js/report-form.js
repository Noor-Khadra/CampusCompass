/* "Report what you see" form on the details page (Person 2)
   - visitors get a "Log in to report" button (they come back here after login)
   - only the conditions of THIS resource's category are offered
     (a cafeteria offers Short/Moderate/Long wait, never printer options)
   - optional comment, 500 characters max, with a live counter
   - the server re-checks everything and its message is shown as-is
     (invalid condition, 10-minute cooldown, inactive resource, ...)
   On success it fires cc:report-added so report-list.js reloads. */
(() => {
  const { el, api } = CC;
  const formArea = document.getElementById('reportFormArea');

  async function renderForm(resource, me) {
    if (!resource.isActive) {
      formArea.replaceChildren(el('div', { class: 'alert info', text: 'This resource is deactivated and does not accept reports.' }));
      return;
    }
    if (!me.loggedIn) {
      formArea.replaceChildren(
        el('p', { class: 'status-meta', text: 'Sign in to report the current condition and to confirm or dispute other reports.' }),
        el('a', { class: 'btn', href: CC.loginUrl('Log in to submit a report'), text: 'Log in to report' }));
      return;
    }

    let conditions;
    try {
      conditions = await api(`/api/resources/${resource.id}/conditions`);
    } catch (err) {
      CC.showError(formArea, err.message, () => renderForm(resource, me));
      return;
    }

    const message = el('div', { class: 'alert', role: 'alert', hidden: true });
    const comment = el('textarea', { id: 'comment', name: 'comment', maxlength: '500', rows: '3', placeholder: 'e.g. Plenty of seats near the windows' });
    const counter = el('div', { class: 'char-count', 'aria-live': 'polite', text: '0 / 500' });
    comment.addEventListener('input', () => { counter.textContent = `${comment.value.length} / 500`; });
    const submit = el('button', { class: 'btn', type: 'submit', text: 'Submit report' });

    const form = el('form', { novalidate: true },
      message,
      el('fieldset', { class: 'field' },
        el('legend', { text: `How is ${resource.name} right now?` }),
        el('div', { class: 'condition-options' }, conditions.map((c, i) =>
          el('label', { class: 'condition-option' },
            el('input', { type: 'radio', name: 'conditionId', value: String(c.id), required: i === 0 }),
            el('span', { text: c.label }))))),
      el('label', { class: 'field', for: 'comment' },
        el('span', {}, 'Comment ', el('span', { class: 'hint', text: '(optional)' })), comment, counter),
      submit);

    function show(type, text) {
      message.className = `alert ${type}`;
      message.textContent = text;
      message.hidden = false;
    }

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const chosen = form.querySelector('input[name="conditionId"]:checked');
      if (!chosen) { show('error', 'Please choose a condition.'); return; }
      if (comment.value.length > 500) { show('error', 'Comment must be at most 500 characters.'); return; }
      submit.disabled = true;
      submit.textContent = 'Submitting…';
      try {
        await api(`/api/resources/${resource.id}/reports`, {
          method: 'POST',
          body: { conditionId: Number(chosen.value), comment: comment.value },
        });
        form.reset();
        counter.textContent = '0 / 500';
        show('success', 'Thanks! Your report was added. You can report this place again in 10 minutes.');
        document.dispatchEvent(new CustomEvent('cc:report-added'));
      } catch (err) {
        if (err.status === 401) { location.href = CC.loginUrl('Your session expired, please log in again'); return; }
        show('error', err.message);
      } finally {
        submit.disabled = false;
        submit.textContent = 'Submit report';
      }
    });
    formArea.replaceChildren(form);
  }

  document.addEventListener('cc:resource', async e => {
    renderForm(e.detail, await window.ccMe);
  });
})();
