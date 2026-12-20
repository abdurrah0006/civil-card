
import { addToVault, readVault, session, signOut, vaultQuantity, matchesSlab } from './api.js';
import { startCursor } from './cursor.js';
import { frontendPath, pagePath } from './paths.js';

const paths = {
  mark: '<path d="M12 2 22 7.5v9L12 22 2 16.5v-9L12 2Z"/><path d="m16 8-4-2.2L6 9v6l6 3.2 4-2.2M12 9l4 2.2v1.6L12 15"/>',
  vault: '<rect x="3.5" y="5" width="17" height="14" rx="1"/><circle cx="12" cy="12" r="3.1"/><path d="M12 9v6m-3-3h6m-9-7V3m12 2V3M6 21v-2m12 2v-2"/>',
  user: '<circle cx="12" cy="7.5" r="3"/><path d="M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  exit: '<path d="M10 4H5v16h5m3-13 5 5-5 5m5-5H9"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  left: '<path d="M20 12H5m6 6-6-6 6-6"/>',
  down: '<path d="M12 4v15m-6-6 6 6 6-6"/>',
  diagonal: '<path d="M6 18 18 6M8 6h10v10"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  shield: '<path d="m12 3 8 3v5c0 4.3-3.1 8.7-8 10-4.9-1.3-8-5.7-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.7-4.7"/>',
  arc: '<path d="M12 3 3 18h18L12 3Z"/><path d="m12 8 5 8H7l5-8Z"/>',
  star: '<path d="m12 3 2.6 5.9 6.4.6-4.8 4.3 1.4 6.2-5.6-3.2-5.6 3.2 1.4-6.2L3 9.5l6.4-.6L12 3Z"/>',
  orbit: '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="3.4" transform="rotate(-34 12 12)"/>',
  hex: '<path d="M12 2.5 20 7v10l-8 4.5L4 17V7l8-4.5Z"/><path d="m12 6 4.8 6-4.8 6-4.8-6 4.8-6Z"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 6-6m-6 5v2m-1-1h2"/>',
  flip: '<path d="M7 7h10l-3-3m3 3-3 3M17 17H7l3 3m-3-3 3-3M4 9v6m16-6v6"/>',
  eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/>',
  reticle: '<path d="M2 8V2h6m8 0h6v6m0 8v6h-6m-8 0H2v-6m8-4h4m-2-2v4"/>'
};

export const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;

export const factions = {
  'Stark Protocol': { color: 'var(--champagne)', icon: 'arc', image: frontendPath('image/stark.jpg'), note: 'Reactor-built intelligence' },
  'Rogers Vanguard': { color: 'var(--lacquer)', icon: 'star', image: frontendPath('image/steve.png'), note: 'The shield line' },
  'Cosmic Nexus': { color: 'var(--cobalt)', icon: 'orbit', image: frontendPath('image/thor.jpg'), note: 'Beyond the Bifröst' },
  'Mystic Order': { color: 'var(--pewter)', icon: 'hex', image: frontendPath('image/cards/ScarletWitch.webp'), note: 'Signals from the unseen' }
};

export const rarities = { Standard: 'var(--pewter)', Elite: 'var(--cobalt)', Vibranium: '#a58c6d', Omega: 'var(--champagne)' };
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = amount => currency.format(amount);
export const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

export const productUrl = id => pagePath('product-single', `?id=${encodeURIComponent(id)}`);
export const collectionUrl = faction => pagePath('collections', `?faction=${encodeURIComponent(faction)}`);
export const artwork = value => /^image\/cards\/[\w-]+\.webp$/.test(value ?? '') ? frontendPath(value) : '';
export const palette = product => `--faction:${factions[product.faction]?.color ?? 'var(--champagne)'};--rarity:${rarities[product.rarity] ?? 'var(--pewter)'}`;

const wordmark = `<a class="wordmark" href="${frontendPath('index.html')}" aria-label="CivilCard command deck">${icon('mark')}<span>CivilCard</span></a>`;
const links = [
  ['home', frontendPath('index.html'), 'Command deck'], ['collections', pagePath('collections'), 'The archive'],
  ['about', pagePath('about'), 'The foundry'], ['orders', pagePath('orders'), 'Ledger']
];

function updateHud() {
  const active = document.body.dataset.chamber;
  const member = session();
  const accountPage = member ? 'orders' : 'login';
  const status = member?.name ?? (member ? 'Collector' : 'Sign in');
  const highlighted = active === accountPage || (!member && active === 'register');
  document.querySelector('[data-hud-actions]').innerHTML = `
    <a class="hud-account" href="${pagePath(accountPage)}" aria-label="${escape(status)}"${highlighted ? ' aria-current="page"' : ''}>${icon('user')}<span>${escape(status)}</span></a>
    ${member ? `<button type="button" class="icon-control hud-logout" data-logout aria-label="Sign out">${icon('exit')}</button>` : ''}
    <a class="action action-quiet hud-vault" href="${pagePath('cart')}"${active === 'cart' ? ' aria-current="page"' : ''}>${icon('vault')}<span class="visually-hidden">Vault items</span><b data-hud-count>${vaultQuantity()}</b></a>
    <button type="button" class="icon-control hud-menu" aria-label="Open navigation" aria-expanded="false" aria-controls="hud-links">${icon('menu')}</button>`;
  document.querySelector('#hud-links').dataset.open = 'false';
}

export function mountShell() {
  const chamber = document.body.dataset.chamber;
  const active = chamber === 'product' ? 'collections' : chamber;
  const masthead = document.querySelector('#masthead');
  masthead.innerHTML = `<nav class="wrap hud" aria-label="Main navigation">${wordmark}
    <div class="hud-links" id="hud-links">${links.map(([key, url, label]) =>
      `<a href="${url}"${key === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</div>
    <div class="hud-actions" data-hud-actions></div></nav>`;
  document.querySelector('#colophon').innerHTML = `<div class="wrap colophon-inner"><div>${wordmark}
    <p>Superhero field records in serialized collector slabs.</p></div><nav aria-label="Footer navigation">${links.slice(1).map(([, url, label]) =>
      `<a href="${url}">${label}</a>`).join('')}<a href="${frontendPath('index.html#dispatch')}">Collector dispatch</a></nav></div>
    <div class="wrap colophon-base"><span>© ${new Date().getFullYear()} CivilCard</span></div>`;
  document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon); });
  updateHud();

  masthead.addEventListener('click', event => {
    const toggle = event.target.closest('.hud-menu');
    if (toggle) {
      const open = toggle.getAttribute('aria-expanded') === 'false';
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      document.querySelector('#hud-links').dataset.open = String(open);
    }
    if (event.target.closest('[data-logout]')) {
      signOut();
      if (['cart', 'orders'].includes(chamber)) location.reload();
      else { updateHud(); toast('You signed out of your collector account.'); }
    }
  });
  masthead.addEventListener('keydown', event => {
    const toggle = masthead.querySelector('.hud-menu[aria-expanded="true"]');
    if (event.key === 'Escape' && toggle) { toggle.click(); toggle.focus(); }
  });
  const updateCount = () => { document.querySelector('[data-hud-count]').textContent = vaultQuantity(); };
  window.addEventListener('civilcard:vault', updateCount);
  window.addEventListener('civilcard:session', updateHud);
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === 'token') updateHud();
    if (event.key === null || event.key === 'cart') updateCount();
  });
  startCursor(icon('reticle'));
}

export function note(target, message = '', tone = '') {
  target.textContent = message;
  target.dataset.tone = tone;
}

export function toast(message, kind = 'vault') {
  const container = document.querySelector('#signal');
  const element = document.createElement('div');
  element.className = 'signal-message';
  element.innerHTML = `${icon(kind)}<span>${escape(message)}</span>`;
  container.append(element);
  setTimeout(() => element.remove(), 3500);
}

export function vaultAction(product, quantity, edition) {
  try {
    addToVault(product, quantity, edition);
    toast(`${product.title} added to your vault.`);
    return true;
  } catch (error) {
    toast(error.message, 'shield');
    return false;
  }
}

export function emptyState(title, message, href, action) {
  return `<div class="empty-plate"><h3>${escape(title)}</h3><p>${escape(message)}</p>
    ${href ? `<a class="action action-quiet" href="${href}">${escape(action)} ${icon('arrow')}</a>` : ''}</div>`;
}

export function slabTile(product) {
  const url = productUrl(product.id);
  return `<article class="foil-tile" style="${palette(product)}" data-inspect>
    <div class="foil-panel">
      <a class="slab-art" href="${url}" aria-label="Inspect ${escape(product.title)}"><img src="${artwork(product.image)}" alt="" width="310" height="402" loading="lazy" decoding="async"></a>
      <div class="slab-meta"><span>${escape(product.cardSerial.split(' // ')[0])}</span><b>${escape(product.rarity)}</b></div>
      <h3><a class="slab-title" href="${url}">${escape(product.title)}</a></h3>
      <p class="slab-identity">${escape(product.name)}</p>
      <div class="slab-foot"><strong>${money(product.price)}</strong>
        <button class="action action-quiet" type="button" data-add="${escape(product.id)}" aria-label="Add ${escape(product.title)} to Vault"${product.stock ? '' : ' disabled'}>${product.stock ? `${icon('plus')} Add to Vault` : 'Sold out'}</button>
      </div>
    </div></article>`;
}

const tilt = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

export function wireTiles(grid, getProducts) {
  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-add]');
    if (!button) return;
    const product = getProducts().find(item => item.id === button.dataset.add);
    if (product) vaultAction(product);
  });
  grid.addEventListener('pointermove', event => {
    const tile = event.target.closest('.foil-tile');
    if (!tile || !tilt.matches || event.pointerType !== 'mouse') return;
    const rect = tile.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    for (const [property, value] of Object.entries({
      '--rx': `${(.5 - y) * 12}deg`, '--ry': `${(x - .5) * 12}deg`,
      '--gx': `${x * 100}%`, '--gy': `${y * 100}%`, '--glare': '.47'
    })) tile.style.setProperty(property, value);
  });
  grid.addEventListener('pointerout', event => {
    const tile = event.target.closest('.foil-tile');
    if (!tile || tile.contains(event.relatedTarget)) return;
    for (const property of ['--rx', '--ry', '--gx', '--gy', '--glare']) tile.style.removeProperty(property);
  });
}

export function cartCapacity(product) {
  return Math.max(0, product.stock - vaultQuantity(readVault().filter(line => matchesSlab(line, product))));
}

export function stepper(quantity, maximum, minimum = 1) {
  return `<div class="stepper"><button type="button" class="icon-control" data-step="-1" aria-label="Decrease quantity"${quantity <= minimum ? ' disabled' : ''}>${icon('minus')}</button>
    <b aria-live="polite">${quantity}</b><button type="button" class="icon-control" data-step="1" aria-label="Increase quantity"${quantity >= maximum ? ' disabled' : ''}>${icon('plus')}</button></div>`;
}

export function motion(setup) {
  if (!window.gsap || !window.ScrollTrigger) return;
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  const media = gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)', () => {
    setup(gsap);
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  });
}
