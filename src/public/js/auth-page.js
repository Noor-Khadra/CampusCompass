// Shared by login.html and register.html.
// 1) Already logged in? Go to the home page.
// 2) Show ?error=... or ?success=... messages sent back by the server.
fetch('/auth/me', { headers: { Accept: 'application/json' } })
  .then(r => r.json())
  .then(me => { if (me.loggedIn) window.location.href = '/'; })
  .catch(() => {});

const params = new URLSearchParams(window.location.search);
const box = document.getElementById('message');
const text = params.get('error') || params.get('success');
if (box && text) {
  box.textContent = text;              // textContent, never innerHTML: no script injection
  box.className = 'message ' + (params.get('error') ? 'error' : 'success');
  box.hidden = false;
}
