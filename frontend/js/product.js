
import { api } from './api.js';
import { pagePath } from './paths.js';
import { axes } from './catalog-data.js';
import { mountShell, palette, icon, escape, artwork, money, emptyState, cartCapacity, stepper, vaultAction,
  slabTile, wireTiles, factions } from './ui.js';

mountShell();
const inspection = document.querySelector('[data-product]');
const related = document.querySelector('[data-related]');
const rail = related.querySelector('.artifact-rail');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let artifacts = [];
wireTiles(rail, () => artifacts);
related.querySelectorAll('[data-slide]').forEach(button => button.addEventListener('click', () => {
  const page = rail.clientWidth;
  rail.scrollBy({ left: Number(button.dataset.slide) * page,
    behavior: reducedMotion.matches ? 'auto' : 'smooth' });
}));

function radar(stats) {
  const [c, i, v, e] = axes.map(key => stats[key] * .38);
  return `<svg class="radar" viewBox="0 0 100 100" fill="none" role="img" aria-label="Four-axis power profile">
    <path d="m50 8 42 42-42 42L8 50 50 8Z M50 22l28 28-28 28-28-28 28-28Z M50 8v84M8 50h84" stroke="currentColor" opacity=".36"/>
    <polygon points="50,${50-c} ${50+i},50 50,${50+v} ${50-e},50" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="1.6"/>
  </svg>`;
}

function build(product) {
  const title = escape(product.title);
  const serial = escape(product.cardSerial);
  const faction = factions[product.faction];
  inspection.setAttribute('style', palette(product));
  inspection.innerHTML = `
    <div class="inspection-display">
      <div class="inspection-label mono"><span>${serial}</span><span class="flag"><i></i>${escape(product.rarity)}</span></div>
      <div class="rotator" data-flipped="false" data-edition="archive" tabindex="0" role="group" aria-label="Draggable slab, arrow keys rotate and Enter flips" aria-describedby="rotate-help">
        <div class="orbital" aria-hidden="true"><i></i><i></i></div>
        <div class="flip-assembly">
          <div class="face-foil face-front">
            <span class="face-serial">${serial}</span><img src="${artwork(product.image)}" alt="${escape(product.name)} trading card artwork" draggable="false">
            <span class="face-serial">${title.toUpperCase()}</span>
          </div>
          <div class="face-foil face-back" aria-hidden="true">
            ${icon(faction?.icon ?? 'mark')}<span class="back-name">${title}</span>${radar(product.powerStats)}
            <span class="face-serial">${serial}</span><span class="face-serial">SERIAL VERIFIED / ${escape(product.faction.toUpperCase())}</span>
          </div>
        </div>
      </div>
      <div class="inspection-actions mono"><span id="rotate-help">Drag to rotate · Enter to flip</span>
        <div><button type="button" class="icon-control" data-flip aria-label="Show reverse" aria-pressed="false">${icon('flip')}</button>
        <button type="button" class="icon-control" data-align aria-label="Reset viewing angle">${icon('radar')}</button></div>
      </div>
    </div>
    <div class="product-spec">
      <p class="kicker"><span></span>Slab telemetry</p>
      <h1>${title}</h1><p class="product-character">${escape(product.name)} / ${escape(product.faction)}</p>
      <p class="product-story">${escape(product.description)}</p>
      <section class="power-console" aria-label="Power ratings">
        <h2>Power profile</h2>
        ${axes.map((axis, index) => `<div class="power-row"><span>${axis[0].toUpperCase() + axis.slice(1)}</span>
          <span class="power-track" aria-hidden="true"><i style="--power:${Number(product.powerStats[axis])}%;--delay:${index * 90}ms"></i></span>
          <b>${Number(product.powerStats[axis])}</b></div>`).join('')}
      </section>
      <div class="purchase-fields">
        <fieldset><legend>Slab edition</legend><div class="finish-picker">${product.editions.map((edition, index) => `
          <label class="filter-choice"><input class="visually-hidden" name="edition" type="radio" value="${escape(edition.id)}"${index === 0 ? ' checked' : ''}>
            <span>${escape(edition.name)}${edition.surcharge ? ` +${money(edition.surcharge)}` : ''}</span></label>`).join('')}</div></fieldset>
        <div class="stock-price"><strong data-price></strong><span class="flag"><i></i><span data-supply></span></span></div>
        <div class="step-order"><div data-steps></div><button class="action action-primary" type="button" data-acquire>${icon('vault')} Add to Vault</button></div>
      </div>
    </div>`;

  document.title = `CivilCard | ${product.title}`;
  document.querySelector('[data-path]').textContent = product.title;

  const rotator = inspection.querySelector('.rotator');
  const flip = inspection.querySelector('[data-flip]');
  let flipped = false, pitch = 0, yaw = 0, drag;
  function renderRotation() {
    rotator.style.setProperty('--xr', `${pitch}deg`);
    rotator.style.setProperty('--yr', `${yaw}deg`);
  }
  function changeFace(back) {
    flipped = back;
    pitch = 0;
    yaw = 0;
    rotator.dataset.flipped = String(back);
    flip.setAttribute('aria-pressed', String(back));
    flip.setAttribute('aria-label', back ? 'Show front' : 'Show reverse');
    rotator.querySelector('.face-front').setAttribute('aria-hidden', String(back));
    rotator.querySelector('.face-back').setAttribute('aria-hidden', String(!back));
    renderRotation();
  }
  function clampAngle(angle, limit) {
    return Math.max(-limit, Math.min(limit, angle));
  }
  flip.addEventListener('click', () => changeFace(!flipped));
  inspection.querySelector('[data-align]').addEventListener('click', () => changeFace(false));
  rotator.addEventListener('keydown', event => {
    switch (event.key) {
      case 'Enter': case ' ': changeFace(!flipped); break;
      case 'ArrowLeft': yaw = clampAngle(yaw - 12, 62); break;
      case 'ArrowRight': yaw = clampAngle(yaw + 12, 62); break;
      case 'ArrowUp': pitch = clampAngle(pitch - 9, 38); break;
      case 'ArrowDown': pitch = clampAngle(pitch + 9, 38); break;
      default: return;
    }
    event.preventDefault();
    renderRotation();
  });
  rotator.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, pitch, yaw, id: event.pointerId };
    rotator.setPointerCapture(event.pointerId);
    rotator.dataset.dragging = 'true';
  });
  rotator.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' && !reducedMotion.matches) {
      const bounds = rotator.getBoundingClientRect();
      rotator.style.setProperty('--gx', `${100 * (event.clientX - bounds.left) / bounds.width}%`);
      rotator.style.setProperty('--gy', `${100 * (event.clientY - bounds.top) / bounds.height}%`);
      rotator.style.setProperty('--glare', '.36');
    }
    if (drag?.id !== event.pointerId) return;
    yaw = clampAngle(drag.yaw + (event.clientX - drag.x) * .78, 87);
    pitch = clampAngle(drag.pitch - (event.clientY - drag.y) * .35, 40);
    renderRotation();
  });
  rotator.addEventListener('pointerleave', () => rotator.style.removeProperty('--glare'));
  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    delete rotator.dataset.dragging;
    if (event.type === 'pointerup' && Math.abs(yaw) > 67) changeFace(!flipped);
    else { yaw = clampAngle(yaw, 55); renderRotation(); }
  }
  rotator.addEventListener('pointerup', endDrag);
  rotator.addEventListener('pointercancel', endDrag);
  rotator.addEventListener('lostpointercapture', endDrag);

  const price = inspection.querySelector('[data-price]');
  const supply = inspection.querySelector('[data-supply]');
  const steps = inspection.querySelector('[data-steps]');
  const acquire = inspection.querySelector('[data-acquire]');
  let quantity = 1;
  let edition = product.editions[0];

  function refreshPurchase() {
    const capacity = cartCapacity(product);
    quantity = capacity ? Math.max(1, Math.min(quantity || 1, capacity)) : 0;
    price.textContent = money(product.price + edition.surcharge);
    supply.textContent = !product.stock ? 'Sold out' : !capacity ? 'Available copies are in your vault' : `${capacity} available to add`;
    steps.innerHTML = stepper(quantity, capacity);
    acquire.disabled = !capacity;
  }
  inspection.addEventListener('change', event => {
    if (event.target.name !== 'edition') return;
    edition = product.editions.find(option => option.id === event.target.value);
    rotator.dataset.edition = edition.id;
    refreshPurchase();
  });
  steps.addEventListener('click', event => {
    const step = event.target.closest('[data-step]');
    if (!step) return;
    quantity += Number(step.dataset.step);
    refreshPurchase();
    const replacement = steps.querySelector(`[data-step="${step.dataset.step}"]:not(:disabled)`) ?? steps.querySelector('button:not(:disabled)');
    replacement?.focus({ preventScroll: true });
  });
  acquire.addEventListener('click', () => vaultAction(product, quantity, edition.id));
  window.addEventListener('civilcard:vault', refreshPurchase);
  window.addEventListener('storage', event => { if (event.key === null || event.key === 'cart') refreshPurchase(); });
  refreshPurchase();
}

async function showProduct() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) {
    inspection.innerHTML = emptyState('Select a slab to inspect', 'Choose an issue from the archive to open its telemetry.', pagePath('collections'), 'Open the archive');
    return;
  }

  let product;
  try {
    product = await api.product(id);
    build(product);
  } catch (error) {
    inspection.innerHTML = emptyState('Slab unavailable', error.message, pagePath('collections'), 'Open the archive');
    return;
  }
  try {
    const items = await api.products();
    artifacts = items.filter(item => item.id !== product.id)
      .sort((a, b) => Number(b.faction === product.faction) - Number(a.faction === product.faction)
        || Number(b.rarity === product.rarity) - Number(a.rarity === product.rarity)).slice(0, 8);
    if (artifacts.length) {
      rail.innerHTML = artifacts.map(slabTile).join('');
      related.hidden = false;
    }
  } catch { /* The product inspection stays usable if related slabs are unavailable. */ }
}

void showProduct();
