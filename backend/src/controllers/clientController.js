const clientService = require('../services/clientService');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await clientService.list(req.query);
  ok(res, { data: items, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  ok(res, { data: await clientService.getById(req.params.id) });
});
