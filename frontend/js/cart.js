
import { api, newRequestKey, readVault, writeVault, matchesSlab, session, vaultQuantity } from './api.js';
import { mountShell, icon, note, escape, artwork, money, emptyState, productUrl, stepper } from './ui.js';
import { pagePath } from './paths.js';

mountShell();
const list = document.querySelector('[data-lines]');
const shipment = document.querySelector('[data-shipment]');
const count = document.querySelector('[data-vault-count]');
const form = document.querySelector('#execution');
const quoteTable = document.querySelector('[data-quote]');
const promoFeedback = form.querySelector('[data-promo-feedback]');
const feedback = form.querySelector('[data-checkout-feedback]');
const submit = form.querySelector('[data-submit]');
const promoButton = form.querySelector('[data-promo]');
const linksToLogin = form.querySelector('[data-signin]');
const address = form.querySelector('[data-address]');
let products = [], lines = readVault(), promo = '', currentQuote, pending, delay, attempt, ordering = false;
const draftKey = 'civilcard:delivery';

try {
  const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? '{}');
  if (typeof draft.country === 'string') form.elements.country.value = draft.country;
  if (typeof draft.promo === 'string') {
    promo = draft.promo;
    form.elements.promoCode.value = promo;
  }
} catch { /* A fresh cart starts with domestic delivery and no code. */ }

function saveDraft() {
  sessionStorage.setItem(draftKey, JSON.stringify({ country: form.elements.country.value, promo }));
}

const identify = line => products.find(product => matchesSlab(line, product));
const checkoutItems = () => lines.map(({ productId, edition, quantity }) => ({ productId, edition, quantity }));
const option = (product, edition) => product?.editions.find(finish => finish.id === edition);

function renderLines() {
  count.textContent = `${vaultQuantity(lines)} ${vaultQuantity(lines) === 1 ? 'slab' : 'slabs'}`;
  shipment.hidden = !lines.length;
  if (!lines.length) {
    list.innerHTML = emptyState('Your vault is empty', 'Choose an artifact from the archive to begin your acquisition.', pagePath('collections'), 'Explore the archive');
    return;
  }
  list.innerHTML = lines.map((line, index) => {
    const product = identify(line);
    const edition = option(product, line.edition);
    const stock = product ? product.stock - vaultQuantity(lines.filter(entry => entry !== line && matchesSlab(entry, product))) : line.quantity;
    const image = artwork(product?.image);
    const title = escape(product?.title ?? 'Unavailable slab');
    return `<article class="vault-line" data-line="${index}">
      ${image ? `<a href="${productUrl(product.id)}" aria-label="Inspect ${title}"><img src="${image}" alt="" width="67" height="90"></a>` : '<span class="manifest-noart">?</span>'}
      <div><h3>${product ? `<a href="${productUrl(product.id)}">${title}</a>` : title}</h3>
        <p>${escape(product?.cardSerial ?? line.productId)} ${edition ? `· ${escape(edition.name)}` : ''}</p></div>
      <div class="line-tools">${stepper(line.quantity, stock)}
        <span>${edition ? money((product.price + edition.surcharge) * line.quantity) : '—'}</span>
        <button type="button" class="icon-control" data-remove aria-label="Remove ${title}">${icon('close')}</button></div>
    </article>`;
  }).join('');
}

function renderQuote() {
  const amount = (key, defaultValue = '—') => currentQuote ? money(currentQuote[key]) : defaultValue;
  quoteTable.innerHTML = `<div><dt>Slab subtotal</dt><dd>${amount('subtotal')}</dd></div>
    <div><dt>Dispatch discount</dt><dd>${currentQuote?.discount ? `−${amount('discount')}` : '—'}</dd></div>
    <div><dt>Insured delivery</dt><dd>${currentQuote?.shipping === 0 ? 'Included' : amount('shipping')}</dd></div>
    <div><dt>Order total</dt><dd>${amount('totalAmount')}</dd></div>`;
  submit.disabled = !currentQuote || !session() || ordering;
}

function showAccess() {
  const signedIn = !!session();
  submit.hidden = !signedIn;
  linksToLogin.hidden = signedIn;
  address.hidden = !signedIn;
  address.disabled = !signedIn;
  renderQuote();
}

async function refreshQuote(candidate = promo) {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  currentQuote = undefined;
  renderQuote();
  if (!lines.length || !form.elements.country.value.trim()) {
    note(feedback, lines.length ? 'Enter a destination country to calculate delivery.' : '');
    return;
  }
  note(feedback, 'Calculating your insured delivery…');
  try {
    const result = await api.quote({ items: checkoutItems(), country: form.elements.country.value, promoCode: candidate }, controller.signal);
    if (controller.signal.aborted) return;
    currentQuote = result;
    promo = result.promoCode;
    saveDraft();
    note(feedback);
    note(promoFeedback, promo ? `${promo} applied.` : '', 'success');
  } catch (error) {
    if (controller.signal.aborted) return;
    if (error.status === 422 && candidate !== promo) {
      await refreshQuote();
      note(promoFeedback, error.message, 'error');
      return;
    }
    note(feedback, error.message, 'error');
  }
  renderQuote();
}

function canonicalize(saved) {
  const merged = new Map();
  for (const line of saved) {
    const productId = identify(line)?.id ?? line.productId;
    const key = `${productId}/${line.edition}`;
    const existing = merged.get(key);
    if (existing) existing.quantity += line.quantity;
    else merged.set(key, { ...line, productId });
  }
  return [...merged.values()];
}

list.addEventListener('click', event => {
  const button = event.target.closest('[data-step], [data-remove]');
  if (!button || ordering) return;
  const index = Number(button.closest('[data-line]').dataset.line);
  if (button.hasAttribute('data-remove')) lines.splice(index, 1);
  else lines[index].quantity += Number(button.dataset.step);
  writeVault(lines);
  renderLines();
  const updated = list.querySelector(`[data-line="${Math.min(index, lines.length - 1)}"]`);
  (button.dataset.step && updated?.querySelector(`[data-step="${button.dataset.step}"]:not(:disabled)`)
    || updated?.querySelector('[data-remove]') || list.querySelector('a'))?.focus({ preventScroll: true });
  void refreshQuote();
});

promoButton.addEventListener('click', () => {
  clearTimeout(delay);
  note(promoFeedback);
  void refreshQuote(form.elements.promoCode.value.trim().toUpperCase());
});
form.elements.promoCode.addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); promoButton.click(); }
});
form.elements.country.addEventListener('input', () => {
  saveDraft();
  clearTimeout(delay);
  pending?.abort();
  currentQuote = undefined;
  renderQuote();
  delay = setTimeout(refreshQuote, 250);
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!currentQuote || !session() || ordering) return;
  const destination = Object.fromEntries(['recipient', 'street', 'city', 'postalCode', 'country']
    .map(key => [key, form.elements[key].value.trim()]));
  const items = checkoutItems();
  const body = { items, destination, promoCode: promo, expectedTotal: currentQuote.totalAmount };
  const fingerprint = JSON.stringify(body);
  if (attempt?.fingerprint !== fingerprint) attempt = { fingerprint, key: newRequestKey() };
  ordering = true;
  renderQuote();
  note(feedback, 'Recording your acquisition…');

  try {
    await api.order(body, attempt.key);
    const placed = new Map(items.map(item => [`${item.productId}/${item.edition}`, item.quantity]));
    writeVault(canonicalize(readVault()).flatMap(item => {
      const quantity = item.quantity - (placed.get(`${item.productId}/${item.edition}`) ?? 0);
      return quantity > 0 ? [{ ...item, quantity }] : [];
    }));
    if (!readVault().length) sessionStorage.removeItem(draftKey);
    location.assign(pagePath('orders'));
  } catch (error) {
    ordering = false;
    if (error.status === 409) {
      try { products = await api.products(); renderLines(); } catch { /* Keep the cart editable. */ }
      await refreshQuote();
    }
    note(feedback, error.message, 'error');
    renderQuote();
  }
});

window.addEventListener('civilcard:session', showAccess);
window.addEventListener('storage', event => {
  if (event.key === 'token' || event.key === null) showAccess();
  if (event.key === 'cart' || event.key === null) {
    lines = canonicalize(readVault());
    renderLines();
    void refreshQuote();
  }
});

async function load() {
  showAccess();
  if (!lines.length) { renderLines(); return; }
  list.innerHTML = '<p class="quiet-copy">Reading the selected slabs…</p>';
  try {
    products = await api.products();
    lines = canonicalize(readVault());
    if (lines.length) writeVault(lines);
    renderLines();
    await refreshQuote();
  } catch (error) {
    renderLines();
    note(feedback, error.message, 'error');
  }
}
void load();
