
const mongoose = require('mongoose');
const Product = require('./models/Product');
const defaults = require('../frontend/js/product.json');
const { axes, decorateProduct } = require('../frontend/js/catalog-data.js');

const { factions, rarities } = Product;
const filename = image => typeof image === 'string' ? image.split(/[?#]/, 1)[0].split(/[\\/]/).pop().toLowerCase() : '';
const assets = new Map(defaults.map(product => [filename(product.image), product]));

function cardAsset(image) {
  return assets.get(filename(image));
}

async function getCatalog(store) {
  const catalog = new Map(defaults.map(product => [product.id, { ...product, aliases: [] }]));
  if (mongoose.connection.readyState === 1) {
    let records;
    try {
      records = await Product.find().lean().maxTimeMS(2000);
    } catch (error) {
      if (mongoose.connection.readyState === 1 && !/network|notconnected|serverselection|topology|poolcleared|timeout/i.test(error.name)) throw error;
      records = [];
    }
    for (const record of records) {
      const asset = cardAsset(record.image);
      const current = catalog.get(record.id) ?? catalog.get(asset?.id);
      const aliases = current?.aliases ?? [];
      aliases.push(String(record._id));
      if (record.id && record.id !== current?.id) aliases.push(record.id);
      const valid = asset && typeof record.id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id)
        && factions.includes(record.faction) && rarities.includes(record.rarity)
        && [record.title, record.name, record.description, record.cardSerial].every(value => typeof value === 'string' && value.trim())
        && Number.isFinite(record.price) && record.price >= 0 && Number.isInteger(record.stock) && record.stock >= 0
        && axes.every(axis => Number.isInteger(record.powerStats?.[axis]) && record.powerStats[axis] >= 1 && record.powerStats[axis] <= 100);
      if (!valid) continue;
      const id = current?.id ?? record.id;
      const { name, title, description, price, rarity, faction, cardSerial, powerStats, stock } = record;
      catalog.set(id, { id, name, title, description, image: asset.image, price, rarity, faction, cardSerial, powerStats, stock, aliases });
    }
  }
  const reserved = await store.inventory([...catalog.keys()]);
  return [...catalog.values()].map(product => decorateProduct({
    ...product, capacity: product.stock, stock: Math.max(0, product.stock - (reserved.get(product.id) ?? 0))
  }));
}

function findProduct(catalog, id) {
  return catalog.find(product => product.id === id || product.aliases.includes(id));
}

function publicProduct({ aliases, capacity, ...product }) {
  return { ...product, _id: product.id };
}

module.exports = { getCatalog, findProduct, publicProduct, cardAsset };
