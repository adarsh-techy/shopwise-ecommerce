const { Joi } = require('./common');

const auth = {
  register: Joi.object({
    name: Joi.string().trim().min(2).max(80).required(),
    email: Joi.string().trim().email().required(),
    password: Joi.string().min(8).max(72).required(),
    phone: Joi.string().trim().max(20),
  }),
  login: Joi.object({
    email: Joi.string().trim().email().required(),
    password: Joi.string().required(),
  }),
  updateProfile: Joi.object({
    name: Joi.string().trim().min(2).max(80),
    email: Joi.string().trim().email(),
    phone: Joi.string().trim().max(20).pattern(/^[0-9+\-\s()]*$/).allow('').messages({ 'string.pattern.base': 'phone can only contain digits, spaces, +, - and brackets' }),
    address: Joi.string().trim().max(300).allow(''),
    currentPassword: Joi.string(),
    password: Joi.string().min(8).max(72).when('currentPassword', { is: Joi.exist(), otherwise: Joi.forbidden().messages({ 'any.unknown': 'currentPassword is required to set a new password' }) }),
  }).min(1),
  forgot: Joi.object({ email: Joi.string().trim().email().required() }),
  reset: Joi.object({
    token: Joi.string().hex().length(64).required(),
    password: Joi.string().min(8).max(72).required(),
  }),
};

module.exports = auth;
