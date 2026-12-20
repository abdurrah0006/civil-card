
import { apiPath, frontendPath, isLiveServer } from './paths.js';
import { decorateProduct, filterProducts } from './catalog-data.js';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function session() {
  const token = localStorage.getItem('civil-card.token');
  return token ? { token, userId: localStorage.getItem('civil-card.userId'), name: localStorage.getItem('civil-card.username') } : null;
}

export function saveSession({ token, userId, name }) {
  localStorage.setItem('civil-card.token', token);
  localStorage.setItem('civil-card.userId', userId);
  localStorage.setItem('civil-card.username', name);
}

export function signOut() {
  for (const key of ['token', 'userId', 'username']) localStorage.removeItem(key);
}

async function request(path, { body, auth = false, signal, key } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && session()) headers.Authorization = `Bearer ${session().token}`;
  if (key) headers['Idempotency-Key'] = key;

  let response;
  try {
    response = await fetch(apiPath(path), {
      method: body === undefined ? 'GET' : 'POST', headers, signal,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    const message = isLiveServer ? 'Start the CivilCard server on port 5000, then try again.'
      : 'The CivilCard connection dropped. Try again.';
    throw new ApiError(message, 0);
  }
  const envelope = await response.json().catch(() => null);
  if (!response.ok || !envelope?.success) {
    if (auth && response.status === 401) {
      signOut();
      window.dispatchEvent(new Event('civilcard:session'));
    }
    throw new ApiError(envelope?.message ?? 'CivilCard could not complete this request.', response.status);
  }
  return envelope.data;
}

async function previewCatalog(signal) {
  try {
    const response = await fetch(frontendPath('js/product.json'), { signal });
    if (!response.ok) throw new Error('Catalog unavailable');
    const products = await response.json();
    return products.map(product => decorateProduct({ ...product, _id: product.id }));
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('The preview catalog could not load. Refresh and try again.', 0);
  }
}

export const api = {
  async products(query = new URLSearchParams(), signal) {
    if (isLiveServer) return filterProducts(await previewCatalog(signal), Object.fromEntries(query));
    return request(`products${query.size ? `?${query}` : ''}`, { signal });
  },
  async product(id) {
    if (!isLiveServer) return request(`products/${encodeURIComponent(id)}`);
    const product = (await previewCatalog()).find(item => item.id === id);
    if (!product) throw new ApiError('No slab matches that archive reference.', 404);
    return product;
  },
  clearance: (mode, body) => request(`auth/${mode}`, { body }),
  dispatch: email => request('auth/dispatch', { body: { email } }),
  quote: (body, signal) => request('orders/quote', { body, signal }),
  order: (body, key) => request('orders', { body, key, auth: true }),
  orders: () => request('orders', { auth: true })
};

export function readVault() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem('cart') ?? '[]'); } catch { return []; }
  if (!Array.isArray(saved)) return [];
  return saved.flatMap(entry => {
    const productId = entry?.productId ?? entry?._id ?? entry?.id;
    const quantity = Number(entry?.quantity);
    if (typeof productId !== 'string' || !Number.isInteger(quantity) || quantity < 1) return [];
    const image = typeof entry.image === 'string' ? entry.image.split('/').pop() : '';
    return [{ productId, quantity, edition: entry.edition === 'prism' ? 'prism' : 'archive', ...(image ? { image } : {}) }];
  });
}

export function writeVault(lines) {
  if (lines.length) localStorage.setItem('cart', JSON.stringify(lines));
  else localStorage.removeItem('cart');
  window.dispatchEvent(new Event('civilcard:vault'));
}

export function vaultQuantity(lines = readVault()) {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

export function matchesSlab(line, product) {
  return line.productId === product.id || Boolean(line.image && line.image.toLowerCase() === product.image.split('/').pop().toLowerCase());
}

export function addToVault(product, quantity = 1, edition = 'archive') {
  const lines = readVault();
  const inVault = vaultQuantity(lines.filter(line => matchesSlab(line, product)));
  if (inVault + quantity > product.stock) {
    throw new ApiError(inVault ? `Your vault already includes ${inVault} of the ${product.stock} available copies.`
      : 'There are not enough copies available for that quantity.', 409);
  }
  const same = lines.find(line => matchesSlab(line, product) && line.edition === edition);
  if (same) Object.assign(same, { productId: product.id, quantity: same.quantity + quantity });
  else lines.push({ productId: product.id, quantity, edition });
  writeVault(lines);
}

export function newRequestKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}
