const orderService = require('../services/orderService');
const { can } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

const ctx = (req) => ({ userId: req.user._id, isAdmin: can(req, 'orders.manage') });

exports.create = asyncHandler(async (req, res) => {
  const order = await orderService.createOrder(req.user._id, req.body);
  res.status(201).json({ success: true, data: order });
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await orderService.list(req.query, ctx(req));
  res.json({ success: true, data: items, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  const order = await orderService.getById(req.params.id, ctx(req));
  res.json({ success: true, data: order });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateStatus(req.params.id, req.body.status);
  res.json({ success: true, data: order });
});

exports.cancel = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOwn(req.params.id, req.user._id);
  res.json({ success: true, data: order });
});
