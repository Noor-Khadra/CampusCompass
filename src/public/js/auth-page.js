// Shared by login.html and register.html (Person 1).
// 1) Already logged in? Go to the home page (or the page you came from).
// 2) Show ?error=... or ?success=... messages sent back by the server.
// 3) Carry ?next=/resource.html?id=3 through the login form.
const params = new URLSearchParams(window.location.search);
const next = params.get('next') || '';
const safeNext = /^\/(?![/\\])/.test(next) ? next : '/';

fetch('/auth/me', { headers: { Accept: 'application/json' } })
  .then(r => r.json())
  .then(me => { if (me.loggedIn) window.location.href = safeNext; })
  .catch(() => {});

const nextInput = document.getElementById('next');
if (nextInput) nextInput.value = safeNext;

const box = document.getElementById('message');
const text = params.get('error') || params.get('success');
if (box && text) {
  box.textContent = text;              // textContent, never innerHTML: no script injection
  box.className = 'message ' + (params.get('error') ? 'error' : 'success');
  box.hidden = false;
}
