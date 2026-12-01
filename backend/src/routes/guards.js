const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const s = require('../validators');

const adminOnly = [authenticate, authorize('admin')];
const idParam = validate(s.idParam, 'params');

const AUTH_ERRORS = new Set(['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError']);
const optionalAuth = (req, res, next) => {
  if (!req.headers.authorization) return next();
  authenticate(req, res, (err) => {
    if (!err) return next();
    if (AUTH_ERRORS.has(err.name) || err.statusCode === 401 || err.statusCode === 403) {
      req.user = undefined;
      return next();
    }
    next(err);
  });
};

module.exports = { authenticate, authorize, validate, s, adminOnly, idParam, optionalAuth };
