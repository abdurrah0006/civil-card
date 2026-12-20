
const { Router } = require('express');
const { getCatalog, findProduct, publicProduct } = require('../catalog');
const { filterProducts } = require('../../frontend/js/catalog-data.js');
const { HttpError, send } = require('../http');

const router = Router();

router.get('/', async (req, res) => {
  const products = await getCatalog(req.app.locals.store);
  send(res, filterProducts(products, req.query).map(publicProduct), 'Archive records loaded.');
});

router.get('/:id', async (req, res) => {
  const product = findProduct(await getCatalog(req.app.locals.store), req.params.id);
  if (!product) throw new HttpError(404, 'No slab matches that archive reference.');
  send(res, publicProduct(product), 'Slab record loaded.');
});

module.exports = router;
