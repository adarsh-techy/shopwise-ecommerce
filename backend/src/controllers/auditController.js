const auditService = require('../services/auditService');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await auditService.list(req.query);
  res.json({ success: true, data: items, meta });
});
