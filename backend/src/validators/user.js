const { Joi } = require('./common');

const roleName = Joi.string().trim().lowercase().valid('admin', 'customer');

const user = {
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    role: roleName,
    isActive: Joi.boolean(),
    search: Joi.string().trim().max(100),
  }),
  setStatus: Joi.object({ isActive: Joi.boolean().required() }),
  create: Joi.object({
    name: Joi.string().trim().min(2).max(80).required(),
    email: Joi.string().trim().email().required(),
    password: Joi.string().min(8).max(72).required(),
    phone: Joi.string().trim().max(20),
    role: roleName.default('customer'),
  }),
  setRole: Joi.object({ role: roleName.required() }),
  tempPassword: Joi.object({ password: Joi.string().min(8).max(72).required() }),
};

module.exports = user;
