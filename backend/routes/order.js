
const { randomUUID } = require('node:crypto');
const { Router } = require('express');
const authenticate = require('../middleware/auth');
const { getCatalog, findProduct, cardAsset } = require('../catalog');
const { HttpError, send } = require('../http');

const router = Router();
const money = cents => cents / 100;
const clean = value => typeof value === 'string' ? value.trim() : '';
const isDomestic = country => /^(us|usa|united states(?: of america)?)$/i.test(country);
const addressFields = { recipient: 90, street: 150, city: 90, postalCode: 24, country: 90 };

async function quote(store, body) {
  const { items, promoCode, country: rawCountry } = body ?? {};
  const country = clean(rawCountry);
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new HttpError(400, 'Add slabs to the vault before requesting a quote.');
  if (!country || country.length > 90) throw new HttpError(400, 'Enter the destination country to calculate insured shipping.');
  const submittedCode = clean(promoCode).toUpperCase();
  const promo = submittedCode === 'ARMORY10' ? 'CIVILCARD10' : submittedCode;
  if (promo && promo !== 'CIVILCARD10') throw new HttpError(422, 'That dispatch code is not active.');
  const catalog = await getCatalog(store);
  const reservations = new Map();
  const lines = new Map();

  for (const entry of items) {
    const { productId, quantity, edition = 'archive' } = entry ?? {};
    if (typeof productId !== 'string' || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new HttpError(400, 'Each vault line needs a slab and a valid quantity.');
    }
    const product = findProduct(catalog, productId);
    const finish = product?.editions.find(option => option.id === edition);
    if (!product || !finish) throw new HttpError(409, 'A slab or finish in your vault is no longer available.');
    const reserved = (reservations.get(product.id)?.quantity ?? 0) + quantity;
    if (reserved > product.stock) throw new HttpError(409, `Only ${product.stock} copies of ${product.title} are available.`);
    reservations.set(product.id, { id: product.id, quantity: reserved, capacity: product.capacity });

    const key = `${product.id}/${edition}`;
    lines.set(key, {
      productId: product.id,
      title: product.title,
      image: product.image,
      cardSerial: product.cardSerial,
      edition,
      quantity: (lines.get(key)?.quantity ?? 0) + quantity,
      unitAmount: money(Math.round((product.price + finish.surcharge) * 100))
    });
  }

  const pricedItems = [...lines.values()];
  const subtotal = pricedItems.reduce((sum, line) => sum + Math.round(line.unitAmount * 100) * line.quantity, 0);
  const discount = promo ? Math.round(subtotal / 10) : 0;
  const shipping = isDomestic(country) ? (subtotal - discount >= 15000 ? 0 : 900) : 2200;
  return {
    manifest: { items: pricedItems, subtotal: money(subtotal), discount: money(discount),
      shipping: money(shipping), totalAmount: money(subtotal - discount + shipping), promoCode: promo },
    reservations: [...reservations.values()]
  };
}

function publicOrder(order) {
  const { userId, requestKey, __v, ...record } = order;
  return { ...record, serial: record.serial ?? `CC-${String(record._id).slice(-8).toUpperCase()}` };
}

router.post('/quote', async (req, res) => {
  const { manifest } = await quote(req.app.locals.store, req.body);
  send(res, manifest, 'Insured shipping and order totals calculated.');
});

router.use(authenticate);

router.post('/', async (req, res) => {
  const store = req.app.locals.store;
  const requestKey = clean(req.get('Idempotency-Key'));
  if (!/^[\w-]{8,100}$/.test(requestKey)) throw new HttpError(400, 'A valid checkout reference is required.');
  const existing = await store.findOrder(req.userId, requestKey);
  if (existing) return send(res, publicOrder(existing), 'Order already recorded.');
  const destination = Object.fromEntries(Object.keys(addressFields).map(key => [key, clean(req.body?.destination?.[key])]));
  if (Object.entries(addressFields).some(([key, max]) =>
    destination[key].length > max || (key !== 'postalCode' && !destination[key]))) {
    throw new HttpError(400, 'Complete the delivery address before placing the order.');
  }
  const { manifest, reservations } = await quote(store, { ...req.body, country: destination.country });
  if (req.body.expectedTotal !== manifest.totalAmount) throw new HttpError(409, 'The order total has changed. Review the refreshed quote.');
  const result = await store.commitOrder({
    ...manifest, userId: req.userId, requestKey, serial: `CC-${randomUUID().slice(0, 13).toUpperCase()}`,
    destination, status: 'Queued', createdAt: new Date().toISOString()
  }, reservations);
  send(res, publicOrder(result.order), 'Acquisition recorded.', result.replay ? 200 : 201);
});

async function list(req, res) {
  const { store } = req.app.locals;
  const catalog = await getCatalog(store);
  const records = await store.listOrders(req.userId);
  send(res, records.map(order => ({
    ...publicOrder(order),
    items: order.items.map(item => {
      const product = findProduct(catalog, item.productId);
      return { ...item, title: item.title ?? product?.title, image: cardAsset(item.image)?.image ?? product?.image,
        cardSerial: item.cardSerial ?? product?.cardSerial };
    })
  })), 'Acquisition ledger loaded.');
}
router.get('/', list);
router.get('/:userId', (req, res) => {
  if (req.params.userId !== req.userId) throw new HttpError(403, 'This acquisition ledger belongs to another collector.');
  return list(req, res);
});

module.exports = router;
