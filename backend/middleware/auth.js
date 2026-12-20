
const jwt = require('jsonwebtoken');
const { HttpError } = require('../http');

module.exports = function authenticate(req, res, next) {
  const token = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') ?? '')?.[1];
  try {
    const claims = jwt.verify(token ?? '', req.app.locals.jwtSecret, { algorithms: ['HS256'] });
    if (typeof claims.id !== 'string') throw new Error('Missing subject');
    req.userId = claims.id;
  } catch {
    return next(new HttpError(401, 'Sign in to access your collector account.'));
  }
  next();
};
