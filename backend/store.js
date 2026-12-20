
const { randomUUID, randomBytes } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const mongoose = require('mongoose');
const User = require('./models/User');
const Order = require('./models/Order');
const { HttpError } = require('./http');

const Stock = mongoose.model('Stock', new mongoose.Schema({
  _id: String,
  reserved: { type: Number, required: true }
}, { bufferCommands: false }));

const Dispatch = mongoose.model('Dispatch', new mongoose.Schema({
  _id: String,
  joinedAt: { type: Date, default: Date.now }
}, { bufferCommands: false }));

const duplicateEmail = () => new HttpError(409, 'A collector account already uses this email.');
const stockChanged = () => new HttpError(409, 'Stock changed while you were reviewing the order. Check your quantities.');
const emailCollation = { locale: 'en', strength: 2 };

function sqliteStore(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS stock (id TEXT PRIMARY KEY, reserved INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (
      userId TEXT NOT NULL, requestKey TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (userId, requestKey)
    );
    CREATE TABLE IF NOT EXISTS dispatch (email TEXT PRIMARY KEY);
  `);
  const readOrder = db.prepare('SELECT body FROM orders WHERE userId = ? AND requestKey = ?');
  return {
    secret() {
      db.prepare("INSERT OR IGNORE INTO settings VALUES ('jwt', ?)").run(randomBytes(48).toString('hex'));
      return db.prepare("SELECT value FROM settings WHERE key = 'jwt'").get().value;
    },
    createUser(user) {
      const id = randomUUID();
      const result = db.prepare('INSERT OR IGNORE INTO users VALUES (?, ?, ?, ?)').run(id, user.name, user.email, user.password);
      if (!result.changes) throw duplicateEmail();
      return { id, name: user.name };
    },
    findUser(email) {
      return db.prepare('SELECT id, name, password FROM users WHERE email = ?').get(email);
    },
    inventory() {
      return new Map(db.prepare('SELECT id, reserved FROM stock').all().map(row => [row.id, row.reserved]));
    },
    findOrder(userId, key) {
      const row = readOrder.get(userId, key);
      return row ? JSON.parse(row.body) : null;
    },
    commitOrder(order, reservations) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = this.findOrder(order.userId, order.requestKey);
        if (existing) {
          db.exec('COMMIT');
          return { order: existing, replay: true };
        }
        const reserve = db.prepare(`
          INSERT INTO stock VALUES (?, ?)
          ON CONFLICT(id) DO UPDATE SET reserved = reserved + excluded.reserved
          WHERE reserved + excluded.reserved <= ?
        `);
        for (const { id, quantity, capacity } of reservations) {
          if (quantity > capacity || !reserve.run(id, quantity, capacity).changes) throw stockChanged();
        }
        db.prepare('INSERT INTO orders VALUES (?, ?, ?)').run(order.userId, order.requestKey, JSON.stringify(order));
        db.exec('COMMIT');
        return { order, replay: false };
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    listOrders(userId) {
      return db.prepare('SELECT body FROM orders WHERE userId = ? ORDER BY rowid DESC')
        .all(userId).map(row => JSON.parse(row.body));
    },
    subscribe(email) {
      db.prepare('INSERT OR IGNORE INTO dispatch VALUES (?)').run(email);
    },
    close() { db.close(); }
  };
}

function mongoStore() {
  function requireConnection() {
    if (mongoose.connection.readyState !== 1) throw new HttpError(503, 'Collector storage is temporarily unavailable.');
  }
  return {
    async createUser(user) {
      requireConnection();
      if (await User.exists({ email: user.email }).collation(emailCollation)) throw duplicateEmail();
      try {
        const record = await User.create(user);
        return { id: record.id, name: record.name };
      } catch (error) {
        if (error.code === 11000) throw duplicateEmail();
        throw error;
      }
    },
    async findUser(email) {
      requireConnection();
      const user = await User.findOne({ email }).select('+password')
        ?? await User.findOne({ email }).collation(emailCollation).select('+password');
      return user && { id: user.id, name: user.name, password: user.password };
    },
    async inventory(ids) {
      if (mongoose.connection.readyState !== 1) return new Map();
      try {
        const rows = await Stock.find({ _id: { $in: ids } }).lean().maxTimeMS(2000);
        return new Map(rows.map(row => [row._id, row.reserved]));
      } catch (error) {
        if (mongoose.connection.readyState === 1 && !/network|notconnected|serverselection|topology|poolcleared|timeout/i.test(error.name)) throw error;
        return new Map();
      }
    },
    findOrder(userId, requestKey) {
      requireConnection();
      return Order.findOne({ userId, requestKey }).lean();
    },
    async commitOrder(order, reservations) {
      requireConnection();
      await Order.init();
      for (const { id } of reservations) {
        await Stock.updateOne({ _id: id }, { $setOnInsert: { reserved: 0 } }, { upsert: true })
          .catch(error => { if (error.code !== 11000) throw error; });
      }
      try {
        return await mongoose.connection.transaction(async session => {
          const existing = await Order.findOne({ userId: order.userId, requestKey: order.requestKey }).session(session).lean();
          if (existing) return { order: existing, replay: true };
          for (const { id, quantity, capacity } of reservations) {
            const result = await Stock.updateOne(
              { _id: id, reserved: { $lte: capacity - quantity } }, { $inc: { reserved: quantity } }, { session }
            );
            if (!result.modifiedCount) throw stockChanged();
          }
          const [record] = await Order.create([order], { session });
          return { order: record.toObject(), replay: false };
        });
      } catch (error) {
        if (error.code === 11000) {
          const existing = await this.findOrder(order.userId, order.requestKey);
          if (existing) return { order: existing, replay: true };
        }
        if (error.code === 20) throw new HttpError(503, 'Checkout requires a transaction-capable MongoDB connection.');
        throw error;
      }
    },
    listOrders(userId) {
      requireConnection();
      return Order.find({ userId }).sort({ createdAt: -1 }).lean();
    },
    async subscribe(email) {
      requireConnection();
      await Dispatch.updateOne({ _id: email }, { $setOnInsert: { joinedAt: new Date() } }, { upsert: true })
        .catch(error => { if (error.code !== 11000) throw error; });
    }
  };
}

module.exports = { sqliteStore, mongoStore };
