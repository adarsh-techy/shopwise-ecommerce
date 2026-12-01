const jwt = require('jsonwebtoken');
const User = require('../models/User');
const userCache = require('../utils/userCache');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { jwtSecret } = require('../config/env');

const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError('Authentication required', 401);
  }

  const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
  let user = userCache.get(payload.sub);
  if (!user) {
    user = await User.findById(payload.sub);
    if (!user) throw new AppError('User no longer exists', 401);
    userCache.set(user);
  }
  if ((payload.v || 0) !== (user.tokenVersion || 0)) {
    throw new AppError('Your password was changed. Please log in again', 401);
  }
  if (!user.isActive) throw new AppError('Account is deactivated', 403);
  if (user.mustChangePassword && !(req.baseUrl + req.path).match(/^\/api\/users\/me\/?$/)) {
    throw new AppError('Set your own password to continue', 403);
  }

  req.user = user;
  next();
});

const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError('You do not have permission to do this', 403));
  }
  next();
};

const isAdmin = (req) => Boolean(req.user && req.user.role === 'admin');

module.exports = { authenticate, authorize, isAdmin };
