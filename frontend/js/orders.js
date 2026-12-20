
import { api, session } from './api.js';
import { mountShell, emptyState, money, escape, icon, artwork } from './ui.js';
import { pagePath } from './paths.js';

mountShell();
const ledger = document.querySelector('[data-manifests]');
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function manifest(order) {
  const date = new Date(order.createdAt);
  const state = escape(order.status ?? 'Queued');
  return `<article class="manifest-card">
    <header class="manifest-head"><div><h3>${escape(order.serial)}</h3>
      ${Number.isFinite(date.getTime()) ? `<time datetime="${date.toISOString()}">${dates.format(date)}</time>` : ''}</div>
      <span class="manifest-state flag"><i></i>${state}</span></header>
    <ul class="manifest-items">${order.items.map(item => {
      const image = artwork(item.image);
      return `<li>${image ? `<img src="${image}" alt="" loading="lazy" width="43" height="56">` : `<span class="manifest-noart">${icon('vault')}</span>`}
        <div><strong>${escape(item.title ?? 'Archived slab')}</strong><small>${escape(item.cardSerial ?? item.productId)}</small>
          <small>${Number(item.quantity)} × ${item.edition === 'prism' ? 'Prism seal' : 'Archive finish'}${Number.isFinite(item.unitAmount) ? ` · ${money(item.unitAmount)} each` : ''}</small>
        </div></li>`;
    }).join('')}</ul>
    <p class="manifest-totals">Order total <strong>${money(order.totalAmount)}</strong></p></article>`;
}

async function load() {
  if (!session()) {
    ledger.innerHTML = emptyState('Ledger locked', 'Sign in to read your acquisition records.', pagePath('login', '?next=orders'), 'Sign in');
    return;
  }
  try {
    const orders = await api.orders();
    ledger.innerHTML = orders.map(manifest).join('') || emptyState('No acquisitions yet', 'Your manifests appear here after you place an order.', pagePath('collections'), 'Browse the archive');
  } catch (error) {
    ledger.innerHTML = error.status === 401
      ? emptyState('Clearance expired', 'Sign in again to read your acquisition records.', pagePath('login', '?next=orders'), 'Sign in again')
      : emptyState('Ledger unavailable', error.message);
  }
}
void load();
