
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(res, data, message, status = 200) {
  res.status(status).json({ success: true, message, data });
}

function errors(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = error instanceof HttpError ? error.status
    : error.type === 'entity.parse.failed' ? 400
    : error.type === 'entity.too.large' ? 413
    : error.status === 404 ? 404 : 500;
  if (status === 500) console.error(error.name, error.code ?? '');
  const message = error instanceof HttpError ? error.message
    : status === 400 ? 'Send a valid JSON request.'
    : status === 413 ? 'The request is too large.'
    : status === 404 ? 'This channel could not be found.'
    : 'CivilCard could not complete this request.';
  res.status(status).json({ success: false, message, data: null });
}

module.exports = { HttpError, send, errors };
