const notificationService = require('../services/notificationService');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await notificationService.list(req.user._id, req.query);
  res.json({ success: true, data: items, meta });
});

exports.markRead = asyncHandler(async (req, res) => {
  await notificationService.markRead(req.user._id, req.params.id);
  res.json({ success: true });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  await notificationService.markAllRead(req.user._id);
  res.json({ success: true });
});
