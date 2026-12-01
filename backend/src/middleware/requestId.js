const crypto = require('crypto');
const morgan = require('morgan');

const SAFE_ID = /^[A-Za-z0-9._-]{1,64}$/;

function requestId(req, res, next) {
  const incoming = req.get('X-Request-Id');
  req.id = incoming && SAFE_ID.test(incoming) ? incoming : crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
}

morgan.token('id', (req) => req.id);
morgan.token('user', (req) => (req.user ? String(req.user._id) : '-'));

const devFormat = ':method :url :status :response-time ms - :res[content-length] [:id]';
const prodFormat =
  ':remote-addr [:date[iso]] ":method :url HTTP/:http-version" :status :res[content-length] :response-time ms user=:user id=:id ":user-agent"';

const requestLogger = (env) => morgan(env === 'production' ? prodFormat : devFormat);

module.exports = { requestId, requestLogger };
