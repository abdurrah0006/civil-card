
const mongoose = require('mongoose');

const line = new mongoose.Schema({
  productId: { type: String, required: true },
  title: String,
  image: String,
  cardSerial: String,
  edition: String,
  quantity: { type: Number, required: true, min: 1 },
  unitAmount: Number
}, { _id: false });

const schema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  requestKey: String,
  serial: String,
  items: [line],
  subtotal: Number,
  discount: Number,
  shipping: Number,
  destination: { recipient: String, street: String, city: String, postalCode: String, country: String },
  promoCode: String,
  totalAmount: { type: Number, required: true, min: 0 },
  status: { type: String, default: 'Queued' },
  createdAt: { type: Date, default: Date.now }
}, { bufferCommands: false });

schema.index({ userId: 1, requestKey: 1 }, {
  unique: true, partialFilterExpression: { requestKey: { $exists: true } }
});

module.exports = mongoose.model('Order', schema);
