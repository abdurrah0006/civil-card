
import { api } from './api.js';
import { mountShell, factions, rarities, icon, slabTile, wireTiles, emptyState } from './ui.js';

mountShell();
const filters = document.querySelector('#archive-filters');
const grid = document.querySelector('[data-archive-grid]');
const results = document.querySelector('[data-results]');
const clear = filters.querySelector('button[type="reset"]');
const count = filters.querySelector('[data-filter-count]');
const prior = new URLSearchParams(location.search);
const legacyTeams = { stark: 'Stark Protocol', cap: 'Rogers Vanguard', revengers: 'Cosmic Nexus' };
if (!prior.has('faction') && prior.has('team')) prior.set('faction', legacyTeams[prior.get('team').toLowerCase()] ?? '');

for (const field of ['faction', 'rarity']) {
  const chosen = (prior.get(field) ?? '').toLowerCase().split(',').map(part => part.trim());
  const options = field === 'faction' ? factions : rarities;
  filters.querySelector(`[data-filter="${field}"]`).innerHTML = Object.entries(options).map(([name, option]) => `
    <label class="filter-choice" style="--choice:${option.color ?? option}">
      <input type="checkbox" name="${field}" value="${name}" class="visually-hidden"${chosen.includes(name.toLowerCase()) ? ' checked' : ''}>
      <span>${option.icon ? icon(option.icon) : ''}${name}</span>
    </label>`).join('');
}
filters.elements.search.value = (prior.get('search') ?? '').slice(0, 120);
filters.elements.sort.value = prior.get('sort') ?? '';
if (filters.elements.sort.selectedIndex < 0) filters.elements.sort.selectedIndex = 0;

let activeRequest, delay;
let products = [];
wireTiles(grid, () => products);

function query() {
  const form = new FormData(filters);
  const params = new URLSearchParams();
  const search = String(form.get('search') ?? '').trim();
  const sort = form.get('sort');
  for (const field of ['faction', 'rarity']) {
    const values = form.getAll(field);
    if (values.length) params.set(field, values.join(','));
  }
  if (search) params.set('search', search);
  if (sort) params.set('sort', sort);
  const active = form.getAll('faction').length + form.getAll('rarity').length + Number(Boolean(search)) + Number(Boolean(sort));
  count.textContent = active ? `${active} active` : '';
  clear.hidden = !active;
  const address = new URL(location.href);
  address.search = params.toString();
  history.replaceState(null, '', address);
  return params;
}

async function load() {
  const controller = new AbortController();
  activeRequest = controller;
  grid.setAttribute('aria-busy', 'true');
  try {
    const records = await api.products(query(), controller.signal);
    if (controller.signal.aborted) return;
    products = records;
    results.textContent = `${products.length} ${products.length === 1 ? 'slab' : 'slabs'} in view`;
    grid.innerHTML = products.map(slabTile).join('') || emptyState('No slabs match', 'Adjust your search or clear the active filters.');
  } catch (error) {
    if (controller.signal.aborted) return;
    results.textContent = 'Archive unavailable';
    grid.innerHTML = emptyState('Could not load the archive', error.message);
  } finally {
    if (activeRequest === controller && !controller.signal.aborted) grid.setAttribute('aria-busy', 'false');
  }
}

function refresh(debounce = false) {
  activeRequest?.abort();
  clearTimeout(delay);
  if (debounce) delay = setTimeout(load, 170);
  else void load();
}
filters.addEventListener('input', event => { if (event.target === filters.elements.search) refresh(true); });
filters.addEventListener('change', event => { if (event.target !== filters.elements.search) refresh(); });
filters.addEventListener('submit', event => { event.preventDefault(); refresh(); });
filters.addEventListener('reset', event => {
  event.preventDefault();
  filters.querySelectorAll('input').forEach(input => {
    if (input.type === 'checkbox') input.checked = false;
    else input.value = '';
  });
  filters.elements.sort.selectedIndex = 0;
  refresh();
});
refresh();
