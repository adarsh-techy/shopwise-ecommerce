const Joi = require('joi');

const objectId = Joi.string().hex().length(24);

const idParam = Joi.object({ id: objectId.required() });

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
    phone: Joi.string().trim().max(20).allow(''),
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

const user = {
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    role: Joi.string().trim().lowercase(),
    isActive: Joi.boolean(),
    search: Joi.string().trim().max(100),
  }),
  setStatus: Joi.object({ isActive: Joi.boolean().required() }),
  create: Joi.object({
    name: Joi.string().trim().min(2).max(80).required(),
    email: Joi.string().trim().email().required(),
    password: Joi.string().min(8).max(72).required(),
    phone: Joi.string().trim().max(20),
    role: Joi.string().trim().lowercase().default('customer'),
  }),
  setRole: Joi.object({ role: Joi.string().trim().lowercase().required() }),
};

const role = {
  create: Joi.object({
    name: Joi.string().trim().lowercase().pattern(/^[a-z][a-z0-9_-]*$/).min(2).max(30).required(),
    description: Joi.string().trim().max(200).allow(''),
    permissions: Joi.array().items(Joi.string()).default([]),
  }),
  update: Joi.object({
    description: Joi.string().trim().max(200).allow(''),
    permissions: Joi.array().items(Joi.string()),
  }).min(1),
};

const category = {
  create: Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
    description: Joi.string().trim().max(500).allow(''),
    parent: objectId.allow(null),
    isActive: Joi.boolean(),
  }),
  update: Joi.object({
    name: Joi.string().trim().min(1).max(100),
    description: Joi.string().trim().max(500).allow(''),
    parent: objectId.allow(null),
    isActive: Joi.boolean(),
  }).min(1),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    parent: Joi.alternatives(objectId, Joi.string().valid('null')),
    search: Joi.string().trim().max(100),
  }),
};

const product = {
  create: Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    sku: Joi.string().trim().min(2).max(50).required(),
    description: Joi.string().trim().max(5000).allow(''),
    price: Joi.number().min(0).required(),
    salePrice: Joi.number().min(0).allow(null),
    stock: Joi.number().integer().min(0).default(0),
    category: objectId.required(),
    image: Joi.string().trim().max(500).allow(''),
    status: Joi.string().valid('active', 'inactive'),
  }),
  update: Joi.object({
    name: Joi.string().trim().min(1).max(200),
    sku: Joi.string().trim().min(2).max(50),
    description: Joi.string().trim().max(5000).allow(''),
    price: Joi.number().min(0),
    salePrice: Joi.number().min(0).allow(null),
    stock: Joi.number().integer().min(0),
    category: objectId,
    image: Joi.string().trim().max(500).allow(''),
    status: Joi.string().valid('active', 'inactive'),
  }).min(1),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    search: Joi.string().trim().max(100),
    category: objectId,
    minPrice: Joi.number().min(0),
    maxPrice: Joi.number().min(0),
    sort: Joi.string().valid('price_asc', 'price_desc', 'newest', 'oldest', 'name_asc', 'name_desc'),
    status: Joi.string().valid('active', 'inactive'),
  }),
};

const order = {
  create: Joi.object({
    items: Joi.array()
      .items(
        Joi.object({
          productId: objectId.required(),
          quantity: Joi.number().integer().min(1).max(1000).required(),
        })
      )
      .min(1)
      .max(50)
      .required(),
    shippingAddress: Joi.string().trim().max(500),
    paymentMethod: Joi.string().valid('cod', 'upi', 'card').default('cod'),
  }),
  updateStatus: Joi.object({
    status: Joi.string().valid('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled').required(),
  }),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    status: Joi.string().valid('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'),
    user: objectId,
  }),
};

const cart = {
  save: Joi.object({
    items: Joi.array()
      .items(
        Joi.object({
          productId: objectId.required(),
          quantity: Joi.number().integer().min(1).max(1000).required(),
        })
      )
      .max(100)
      .required(),
  }),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
  }),
};

module.exports = { idParam, auth, user, category, product, order, cart, role };
