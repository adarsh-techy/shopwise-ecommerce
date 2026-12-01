const cartService = require('../services/cartService');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

exports.getMine = asyncHandler(async (req, res) => {
  ok(res, { data: await cartService.getMine(req.user._id) });
});

exports.saveMine = asyncHandler(async (req, res) => {
  ok(res, { data: await cartService.saveMine(req.user._id, req.body.items) });
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta, summary } = await cartService.listAll(req.query);
  ok(res, { data: items, meta, summary });
});

exports.getForUser = asyncHandler(async (req, res) => {
  ok(res, { data: await cartService.getForUser(req.params.id) });
});
