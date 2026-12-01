const dashboardService = require('../services/dashboardService');
const asyncHandler = require('../utils/asyncHandler');

exports.summary = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await dashboardService.summary(req.query) });
});
