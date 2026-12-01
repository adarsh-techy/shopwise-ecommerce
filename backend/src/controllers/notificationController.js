const notificationService = require('../services/notificationService');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await notificationService.list(req.user._id, req.query);
  ok(res, { data: items, meta });
});

exports.markRead = asyncHandler(async (req, res) => {
  await notificationService.markRead(req.user._id, req.params.id);
  ok(res);
});

exports.markAllRead = asyncHandler(async (req, res) => {
  await notificationService.markAllRead(req.user._id);
  ok(res);
});
