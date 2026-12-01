const Joi = require('joi');
const INDIAN_STATES = require('../utils/indianStates');

const objectId = Joi.string().hex().length(24);

const idParam = Joi.object({ id: objectId.required() });
const roleName = Joi.string().trim().lowercase().valid('admin', 'customer');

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

const category = {
  create: Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
    description: Joi.string().trim().max(500).allow(''),
    image: Joi.string().trim().max(500).allow(''),
    parent: objectId.allow(null),
    isActive: Joi.boolean(),
  }),
  update: Joi.object({
    name: Joi.string().trim().min(1).max(100),
    description: Joi.string().trim().max(500).allow(''),
    image: Joi.string().trim().max(500).allow(''),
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
    images: Joi.array().items(Joi.string().trim().min(1).max(500)).max(10),
    status: Joi.string().valid('active', 'inactive'),
  }),
  update: Joi.object({
    name: Joi.string().trim().min(1).max(200),
    sku: Joi.string().trim().min(2).max(50),
    description: Joi.string().trim().max(5000).allow(''),
    price: Joi.number().min(0),
    salePrice: Joi.number().min(0).allow(null),
    stock: Joi.number().integer().min(0),
    expectedStock: Joi.number().integer().min(0),
    category: objectId,
    image: Joi.string().trim().max(500).allow(''),
    images: Joi.array().items(Joi.string().trim().min(1).max(500)).max(10),
    status: Joi.string().valid('active', 'inactive'),
  }).min(1),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    search: Joi.string().trim().max(100),
    category: objectId,
    minPrice: Joi.number().min(0),
    maxPrice: Joi.number().min(0),
    sort: Joi.string().valid('price_asc', 'price_desc', 'newest', 'oldest', 'name_asc', 'name_desc', 'discount_desc'),
    status: Joi.string().valid('active', 'inactive'),
    inStock: Joi.boolean(),
    onSale: Joi.boolean(),
  }),
};

const orderFilters = {
  search: Joi.string().trim().max(100).allow(''),
  from: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('Dates must look like 2026-12-31'),
  to: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('Dates must look like 2026-12-31'),
  payment: Joi.string().valid('cod', 'upi', 'card', 'razorpay'),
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
    shipping: Joi.object({
      phone: Joi.string().trim().pattern(/^[6-9]\d{9}$/).required().messages({ 'string.pattern.base': 'Enter a 10-digit mobile number' }),
      address: Joi.string().trim().min(5).max(300).required(),
      district: Joi.string().trim().min(2).max(60).required(),
      state: Joi.string().trim().valid(...INDIAN_STATES).required().messages({ 'any.only': 'Pick a state from the list' }),
      pincode: Joi.string().trim().pattern(/^[1-9]\d{5}$/).required().messages({ 'string.pattern.base': 'Enter a 6-digit PIN code' }),
    }),
    paymentMethod: Joi.string().valid('cod', 'upi', 'card', 'razorpay').default('cod'),
  }),
  updateStatus: Joi.object({
    status: Joi.string().valid('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled').required(),
  }),
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    status: Joi.string().valid('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'),
    user: objectId,
    ...orderFilters,
    sort: Joi.string().valid('newest', 'oldest', 'total_desc', 'total_asc'),
  }),
  summary: Joi.object({ user: objectId, ...orderFilters }),
  verifyPayment: Joi.object({
    razorpayOrderId: Joi.string().trim().max(64).required(),
    razorpayPaymentId: Joi.string().trim().max(64).required(),
    razorpaySignature: Joi.string().trim().hex().length(64).required(),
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

const isoDay = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('Dates must look like 2026-12-31');

const dashboard = {
  summary: Joi.object({ from: isoDay, to: isoDay }),
};

const client = {
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    search: Joi.string().trim().max(100).allow(''),
    status: Joi.string().valid('active', 'inactive', ''),
    sort: Joi.string().valid('newest', 'oldest', 'name_asc', 'spent_desc', 'orders_desc', 'recent_order'),
  }),
};

const notification = {
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
    unread: Joi.boolean(),
    type: Joi.string().valid('order_placed', 'order_cancelled'),
    counts: Joi.boolean(),
  }),
};

const AuditLog = require('../models/AuditLog');

const audit = {
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    area: Joi.string().valid(...AuditLog.AREAS),
    action: Joi.string().valid(...AuditLog.ACTIONS),
    outcome: Joi.string().valid('success', 'failure'),
    actor: objectId,
    entity: objectId,
    search: Joi.string().trim().max(100).allow(''),
    from: isoDay,
    to: isoDay,
    counts: Joi.boolean(),
  }),
};

module.exports = { idParam, auth, user, category, product, order, cart, notification, dashboard, client, audit };
