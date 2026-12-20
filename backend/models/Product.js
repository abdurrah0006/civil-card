
const mongoose = require('mongoose');
const { axes } = require('../../frontend/js/catalog-data.js');

const factions = ['Stark Protocol', 'Rogers Vanguard', 'Cosmic Nexus', 'Mystic Order'];
const rarities = ['Standard', 'Elite', 'Vibranium', 'Omega'];
const score = { type: Number, required: true, min: 1, max: 100 };

const productSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  title: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  description: { type: String, required: true },
  image: { type: String, required: true },
  rarity: { type: String, enum: rarities, required: true },
  faction: { type: String, enum: factions, required: true },
  powerStats: Object.fromEntries(axes.map(axis => [axis, { ...score }])),
  cardSerial: { type: String, required: true },
  stock: { type: Number, required: true, min: 0, validate: Number.isInteger }
}, { id: false, autoIndex: false, bufferCommands: false });

module.exports = mongoose.model('Product', productSchema);
module.exports.factions = factions;
module.exports.rarities = rarities;
