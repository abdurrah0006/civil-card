
import { api, saveSession } from './api.js';
import { mountShell, icon, note } from './ui.js';
import { mountStage } from './three-stage.js';
import { pagePath } from './paths.js';

mountShell();
const stage = document.querySelector('[data-auth-stage]');
stage.querySelector('[data-stage-fallback]').innerHTML = icon('mark');
mountStage(stage).catch(() => { /* The emblem remains visible. */ });
const form = document.querySelector('#clearance');
const feedback = form.querySelector('[data-feedback]');
const password = form.elements.password;
const toggle = form.querySelector('[data-password]');
const next = new URLSearchParams(location.search).get('next');
if (next === 'cart' || next === 'orders') {
  const other = document.querySelector('.access-switch a');
  other.href += `?next=${next}`;
}
toggle.innerHTML = icon('eye');
toggle.addEventListener('click', () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  toggle.setAttribute('aria-pressed', String(show));
  toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('[type="submit"]');
  if (new TextEncoder().encode(password.value).length > 72) {
    note(feedback, 'Use a password of at most 72 bytes.', 'error');
    password.focus();
    return;
  }
  button.disabled = true;
  note(feedback, 'Checking collector credentials…');
  try {
    const clearance = await api.clearance(form.dataset.mode, Object.fromEntries(new FormData(form)));
    saveSession(clearance);
    location.assign(pagePath(next === 'cart' ? 'cart' : 'orders'));
  } catch (error) {
    note(feedback, error.message, 'error');
    button.disabled = false;
  }
});
