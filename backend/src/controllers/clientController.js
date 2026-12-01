const clientService = require('../services/clientService');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await clientService.list(req.query);
  res.json({ success: true, data: items, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await clientService.getById(req.params.id) });
});
