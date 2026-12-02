/* CampusCompass — shared front-end helpers (Person 3, integration)
   Loaded first on every page (then status-ui.js adds the status helpers). Everything user-supplied is inserted with
   textContent (never innerHTML), so comments like <script> show as text. */
const CC = (() => {
  /** fetch() wrapper: JSON in, JSON out, readable errors. */
  async function api(url, { method = 'GET', body } = {}) {
    const options = { method, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(url, options);
    } catch {
      throw Object.assign(new Error('Cannot reach the server. Check your connection.'), { status: 0 });
    }
    let data = null;
    try { data = await res.json(); } catch { /* empty body */ }
    if (!res.ok) {
      throw Object.assign(new Error((data && data.error) || `Request failed (${res.status})`), { status: res.status, data });
    }
    return data;
  }

  /** el('div', { class: 'x', text: 'hi', onclick: fn }, child1, child2) */
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (key in node && typeof value !== 'string') node[key] = value;
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  function loginUrl(message = 'Please log in first') {
    return '/login.html?error=' + encodeURIComponent(message) +
      '&next=' + encodeURIComponent(location.pathname + location.search);
  }

  let toastTimer;
  function toast(message, type = 'info') {
    document.querySelector('.toast')?.remove();
    const node = el('div', { class: `toast ${type}`, role: type === 'error' ? 'alert' : 'status', text: message });
    document.body.append(node);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.remove(), 4000);
  }

  function debounce(fn, ms = 250) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  function loading(container, text = 'Loading…') {
    container.replaceChildren(el('div', { class: 'loading', role: 'status', text }));
  }

  function showError(container, message, retry) {
    container.replaceChildren(el('div', { class: 'alert error', role: 'alert' },
      message, retry ? ' ' : null,
      retry ? el('button', { class: 'btn small secondary', type: 'button', onclick: retry, text: 'Try again' }) : null));
  }

  return { api, el, loginUrl, toast, debounce, loading, showError };
})();
