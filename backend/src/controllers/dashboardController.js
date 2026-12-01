const dashboardService = require('../services/dashboardService');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

exports.summary = asyncHandler(async (req, res) => {
  ok(res, { data: await dashboardService.summary(req.query) });
});
