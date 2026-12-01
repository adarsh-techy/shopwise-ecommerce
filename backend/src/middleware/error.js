const AppError = require('../utils/AppError');
const { env } = require('../config/env');

function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

function errorHandler(err, req, res, _next) {
  let status = err.statusCode || 500;
  let message = err.message;
  let details = err.details;

  if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    status = 409;
    const fields = Object.keys(err.keyPattern || {});
    if (fields.includes('slug')) message = 'A category with this name already exists here';
    else if (fields.includes('sku')) message = 'Another product already uses this SKU';
    else if (fields.includes('email')) message = 'This email is already registered';
    else message = `Duplicate value for ${fields[0] || 'field'}`;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Invalid or expired token';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else if (err.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 2 MB or smaller' : `Upload error: ${err.message}`;
  }

  if (status >= 500) {
    console.error(`[${req.id || '-'}] ${req.method} ${req.originalUrl}`, err);
    if (env === 'production') message = 'Internal server error';
  }

  res.status(status).json({
    success: false,
    message,
    ...(details && { errors: details }),
    ...(status >= 500 && req.id && { requestId: req.id }),
    ...(env === 'development' && status >= 500 && { stack: err.stack }),
  });
}

module.exports = { notFound, errorHandler };
