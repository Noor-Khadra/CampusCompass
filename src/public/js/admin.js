/* Admin panel: resources CRUD + report moderation (Person 1)
   The server enforces the admin role on every /api/admin and resource
   write endpoint; hiding buttons here is only for convenience. */
(() => {
  const { el, api } = CC;
  const $ = id => document.getElementById(id);
  let categories = [];
  let resources = [];
  let moderationFilter = 'all';

  // ---------------- resources ----------------
  function fillFeatures(categoryId, checked = []) {
    const cat = categories.find(c => c.id === Number(categoryId));
    const box = $('featureChecks');
    box.replaceChildren(...(cat && cat.features.length
      ? cat.features.map(f => el('label', {},
          el('input', { type: 'checkbox', value: String(f.id), checked: checked.includes(f.id) }), f.label))
      : [el('span', { class: 'hint', text: 'No features for this category' })]));
  }

  function showFormMessage(type, text) {
    const box = $('formMessage');
    box.className = `alert ${type}`;
    box.textContent = text;
    box.hidden = !text;
  }

  function resetForm() {
    $('resourceForm').reset();
    $('resourceId').value = '';
    $('isActive').checked = true;
    $('editor-heading').textContent = 'Add a resource';
    $('saveButton').textContent = 'Add resource';
    fillFeatures($('categoryId').value);
    showFormMessage('', '');
  }

  function editResource(r) {
    $('resourceId').value = r.id;
    $('name').value = r.name;
    $('categoryId').value = r.categoryId;
    $('buildingId').value = r.buildingId;
    $('locationNote').value = r.locationNote || '';
    $('capacity').value = r.capacity ?? '';
    $('description').value = r.description;
    $('isActive').checked = r.isActive;
    fillFeatures(r.categoryId, r.features.map(f => f.id));
    $('editor-heading').textContent = `Edit: ${r.name}`;
    $('saveButton').textContent = 'Save changes';
    showFormMessage('', '');
    $('name').focus();
  }

  async function toggleActive(r) {
    try {
      await api(`/api/resources/${r.id}/active`, { method: 'PATCH', body: { isActive: !r.isActive } });
      CC.toast(`${r.name} ${r.isActive ? 'deactivated' : 'activated'}`);
      loadResources();
    } catch (err) {
      CC.toast(err.message, 'error');
    }
  }

  async function loadResources() {
    const box = $('resourceTable');
    CC.loading(box);
    try {
      resources = await api('/api/resources?includeInactive=1');
      box.replaceChildren(el('div', { class: 'table-wrap' }, el('table', { class: 'data' },
        el('thead', {}, el('tr', {}, ['Name', 'Category', 'Building', 'Status', ''].map(h => el('th', { text: h })))),
        el('tbody', {}, resources.map(r => el('tr', { class: r.isActive ? '' : 'muted' },
          el('td', {}, el('a', { href: `/resource.html?id=${r.id}`, text: r.name })),
          el('td', { text: r.categoryName }),
          el('td', { text: r.buildingName }),
          el('td', {}, CC.statusPill(r.status, r.isActive)),
          el('td', {}, el('div', { class: 'row-actions' },
            el('button', { class: 'btn small secondary', type: 'button', text: 'Edit', onclick: () => editResource(r) }),
            el('button', { class: 'btn small ' + (r.isActive ? 'danger' : 'secondary'), type: 'button',
              text: r.isActive ? 'Deactivate' : 'Activate', onclick: () => toggleActive(r) })))))))));
    } catch (err) {
      CC.showError(box, err.message, loadResources);
    }
  }

  async function saveResource(e) {
    e.preventDefault();
    const id = $('resourceId').value;
    const body = {
      name: $('name').value,
      categoryId: Number($('categoryId').value),
      buildingId: Number($('buildingId').value),
      locationNote: $('locationNote').value,
      capacity: $('capacity').value === '' ? null : Number($('capacity').value),
      description: $('description').value,
      isActive: $('isActive').checked,
      featureIds: [...$('featureChecks').querySelectorAll('input:checked')].map(i => Number(i.value)),
    };
    // quick client-side checks; the server validates everything again
    if (!body.name.trim() || !body.description.trim()) {
      showFormMessage('error', 'Name and description are required.');
      return;
    }
    $('saveButton').disabled = true;
    try {
      await api(id ? `/api/resources/${id}` : '/api/resources', { method: id ? 'PUT' : 'POST', body });
      CC.toast(id ? 'Resource updated' : 'Resource added');
      resetForm();
      loadResources();
    } catch (err) {
      showFormMessage('error', err.message);
    } finally {
      $('saveButton').disabled = false;
    }
  }

  // ---------------- moderation ----------------
  async function moderate(report, action) {
    let reason = '';
    if (action === 'hide') {
      reason = (report._reasonInput.value || '').trim();
      if (!reason) { CC.toast('Type a reason before hiding the report', 'error'); report._reasonInput.focus(); return; }
    }
    try {
      await api(`/api/admin/reports/${report.id}`, { method: 'PATCH', body: { action, reason } });
      CC.toast(action === 'hide' ? 'Report hidden' : 'Report restored');
      loadModeration();
    } catch (err) {
      CC.toast(err.message, 'error');
    }
  }

  async function loadModeration() {
    const box = $('moderationTable');
    CC.loading(box);
    try {
      const reports = await api(`/api/admin/reports?status=${moderationFilter}&limit=25`);
      if (!reports.length) { box.replaceChildren(el('div', { class: 'empty', text: 'No reports.' })); return; }
      box.replaceChildren(el('div', { class: 'table-wrap' }, el('table', { class: 'data' },
        el('thead', {}, el('tr', {}, ['When', 'Resource', 'Condition', 'Comment', 'Author', 'Votes', 'Action'].map(h => el('th', { text: h })))),
        el('tbody', {}, reports.map(r => {
          r._reasonInput = el('input', { class: 'input', placeholder: 'Reason', maxlength: '255', 'aria-label': 'Reason for hiding', style: 'height:32px;min-width:110px' });
          return el('tr', { class: r.status === 'hidden' ? 'muted' : '' },
            el('td', { text: CC.timeAgo(r.ageMinutes) }),
            el('td', { text: r.resourceName }),
            el('td', { text: r.conditionLabel }),
            el('td', { class: 'report-comment', text: r.comment || '—' }),
            el('td', { text: r.authorName }),
            el('td', { text: `✓${r.confirms} ✕${r.disputes}` }),
            el('td', {}, r.status === 'hidden'
              ? el('div', { class: 'row-actions' },
                  el('span', { class: 'hint', text: `Hidden: ${r.moderationReason || ''}` }),
                  el('button', { class: 'btn small secondary', type: 'button', text: 'Restore', onclick: () => moderate(r, 'restore') }))
              : el('div', { class: 'row-actions' }, r._reasonInput,
                  el('button', { class: 'btn small danger', type: 'button', text: 'Hide', onclick: () => moderate(r, 'hide') }))));
        })))));
    } catch (err) {
      CC.showError(box, err.message, loadModeration);
    }
  }

  async function init() {
    const me = await renderShell({ active: 'admin', title: 'Admin' });
    if (me.role !== 'admin') { location.href = CC.loginUrl('Administrators only'); return; }
    try {
      const [cats, buildings] = await Promise.all([api('/api/categories'), api('/api/buildings')]);
      categories = cats;
      cats.forEach(c => $('categoryId').add(new Option(c.name, c.id)));
      buildings.forEach(b => $('buildingId').add(new Option(b.name, b.id)));
      fillFeatures($('categoryId').value);
    } catch (err) {
      showFormMessage('error', 'Could not load categories: ' + err.message);
    }
    $('categoryId').addEventListener('change', () => fillFeatures($('categoryId').value));
    $('resourceForm').addEventListener('submit', saveResource);
    $('cancelEdit').addEventListener('click', resetForm);
    $('newResource').addEventListener('click', () => { resetForm(); $('name').focus(); });
    document.querySelectorAll('.tabs button').forEach(btn => btn.addEventListener('click', () => {
      moderationFilter = btn.dataset.status;
      document.querySelectorAll('.tabs button').forEach(b => {
        const on = b === btn;
        b.setAttribute('aria-pressed', String(on));
        b.className = 'btn small ' + (on ? 'secondary' : 'ghost');
      });
      loadModeration();
    }));
    loadResources();
    loadModeration();
  }
  init();
})();
