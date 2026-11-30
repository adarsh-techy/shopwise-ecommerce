const AppError = require('../utils/AppError');

module.exports = (schema, source = 'body') => (req, _res, next) => {
  const { value, error } = schema.validate(req[source], {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });
  if (error) {
    const details = error.details.map((d) => ({ field: d.path.join('.'), message: d.message.replace(/"/g, '') }));
    return next(new AppError('Validation failed', 400, details));
  }
  if (source === 'query') {
    Object.defineProperty(req, 'query', { value, writable: true, configurable: true });
  } else {
    req[source] = value;
  }
  next();
};
