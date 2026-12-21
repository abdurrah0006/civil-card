
const path = require('node:path');
const { mkdirSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const express = require('express');
const mongoose = require('mongoose');
const { sqliteStore, mongoStore } = require('./store');
const { HttpError, errors } = require('./http');

require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const previewOrigins = new Set(process.env.CLIENT_URL ? [process.env.CLIENT_URL] : ['http://127.0.0.1:5500', 'http://localhost:5500', 'http://[::1]:5500']);

function createApp({ store, jwtSecret }) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.store = store;
  app.locals.jwtSecret = jwtSecret;
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use('/api', (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('Origin');
    if (!previewOrigins.has(origin)) return next();
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key'
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  app.get("/api/health", (_req, res) => {
    const storage = process.env.MONGO_URI ? (process.env.STORAGE_MODE || "persistent") : "sqlite";
    const ready = storage === "sqlite" || mongoose.connection.readyState === 1;
    res.set("Cache-Control", "no-store");
    if (!ready) return res.status(503).json({ status: "unavailable", storage });
    res.json({ status: "ok", storage });
  });
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/products', require('./routes/product'));
  app.use('/api/orders', require('./routes/order'));
  app.use('/api', (req, res, next) => next(new HttpError(404, 'This API channel could not be found.')));
  app.use(express.static(path.join(__dirname, '../frontend')));
  app.use((req, res, next) => next(new HttpError(404, 'This CivilCard page could not be found.')));
  app.use(errors);
  return app;
}

function start() {
  if (process.env.NODE_ENV === "production" && (!process.env.MONGO_URI || !process.env.JWT_SECRET)) throw new Error("Configure MONGO_URI and JWT_SECRET before starting the hosted API");
  const uri = process.env.MONGO_URI;
  let store;
  if (uri) {
    store = mongoStore();
    const connect = () => mongoose.connect(uri, { maxPoolSize: 5, minPoolSize: 0, maxIdleTimeMS: 60000, serverSelectionTimeoutMS: 10000 }).catch(() => {
      console.warn('MongoDB unavailable. Serving the bundled archive while the connection retries.');
      setTimeout(connect, 15_000).unref();
    });
    void connect();
  } else {
    const dataDir = path.join(__dirname, '.data');
    const filename = process.env.CIVILCARD_DB ?? path.join(dataDir, 'armory.sqlite');
    if (!process.env.CIVILCARD_DB) mkdirSync(dataDir, { recursive: true });
    store = sqliteStore(filename);
  }
  const jwtSecret = process.env.JWT_SECRET || store.secret?.() || randomBytes(48).toString('hex');
  const port = Number(process.env.PORT ?? 5000);
  return createApp({ store, jwtSecret }).listen(port, () => console.log(`CivilCard listening on port ${port}`));
}

if (require.main === module) start();
module.exports = { createApp, start };
