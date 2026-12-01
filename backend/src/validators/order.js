const { Joi, objectId } = require('./common');
const INDIAN_STATES = require('../constants/indianStates');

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

module.exports = order;
