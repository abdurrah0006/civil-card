
const { Router } = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { HttpError, send } = require('../http');

const router = Router();
const emailAddress = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = email => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = value => typeof value === 'string' && value.length > 0 && Buffer.byteLength(value) <= 72;
const unusedHash = bcrypt.hashSync('civilcard-invalid-account', 12);

function session(req, user) {
  const token = jwt.sign({ id: user.id }, req.app.locals.jwtSecret, { algorithm: 'HS256', expiresIn: '12h' });
  return { token, userId: user.id, name: user.name };
}

const attempts = new Map();
router.use((req, res, next) => {
  const now = Date.now();
  for (const [ip, entry] of attempts) {
    if (entry.until <= now) attempts.delete(ip);
  }
  const entry = attempts.get(req.ip) ?? { until: now + 60_000, count: 0 };
  if (++entry.count > 12) throw new HttpError(429, 'Too many clearance requests. Try again in one minute.');
  attempts.set(req.ip, entry);
  next();
});

router.post('/register', async (req, res) => {
  const { name: rawName, email: rawEmail, password } = req.body ?? {};
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  const email = emailAddress(rawEmail);
  if (!name || name.length > 70 || !validEmail(email) || !validPassword(password) || password.length < 8) {
    throw new HttpError(400, 'Enter a display name, valid email, and a password of at least eight characters and at most 72 bytes.');
  }
  const store = req.app.locals.store;
  const user = await store.createUser({ name, email, password: await bcrypt.hash(password, 12) });
  send(res, session(req, user), 'Collector clearance issued.', 201);
});

router.post('/login', async (req, res) => {
  const { email: rawEmail, password } = req.body ?? {};
  const email = emailAddress(rawEmail);
  if (!validEmail(email) || !validPassword(password)) throw new HttpError(400, 'Enter your email and password.');
  const user = await req.app.locals.store.findUser(email);
  const matches = await bcrypt.compare(password, user?.password ?? unusedHash);
  if (!user || !matches) throw new HttpError(401, 'The email or password did not match.');
  send(res, session(req, user), 'Vault access granted.');
});

router.post('/dispatch', async (req, res) => {
  const email = emailAddress(req.body?.email);
  if (!validEmail(email)) throw new HttpError(400, 'Enter a valid email for the dispatch list.');
  await req.app.locals.store.subscribe(email);
  send(res, null, 'You’re on the collector dispatch list.', 201);
});

module.exports = router;
