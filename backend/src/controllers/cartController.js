const cartService = require('../services/cartService');
const asyncHandler = require('../utils/asyncHandler');

exports.getMine = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await cartService.getMine(req.user._id) });
});

exports.saveMine = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await cartService.saveMine(req.user._id, req.body.items) });
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await cartService.listAll(req.query);
  res.json({ success: true, data: items, meta });
});

exports.getForUser = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await cartService.getForUser(req.params.id) });
});
