const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { jwtSecret } = require('../config/env');
const roleService = require('../services/roleService');

const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError('Authentication required', 401);
  }

  const payload = jwt.verify(token, jwtSecret);
  const user = await User.findById(payload.sub);
  if (!user) throw new AppError('User no longer exists', 401);
  if (!user.isActive) throw new AppError('Account is deactivated', 403);

  req.user = user;
  req.permissions = await roleService.permissionsFor(user.role);
  next();
});

const authorize = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new AppError('You do not have permission to do this', 403));
  }
  next();
};

const requirePermission = (...needed) => (req, _res, next) => {
  const granted = req.permissions || [];
  if (!needed.some((p) => granted.includes(p))) {
    return next(new AppError('You do not have permission to do this', 403));
  }
  next();
};

const can = (req, permission) => Boolean(req.permissions && req.permissions.includes(permission));

module.exports = { authenticate, authorize, requirePermission, can };
