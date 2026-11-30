const roleService = require('../services/roleService');
const asyncHandler = require('../utils/asyncHandler');
const { PERMISSIONS } = require('../config/permissions');

exports.permissions = (_req, res) => {
  const data = Object.entries(PERMISSIONS).map(([key, label]) => ({ key, label }));
  res.json({ success: true, data });
};

exports.list = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await roleService.list() });
});

exports.create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await roleService.create(req.body) });
});

exports.update = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await roleService.update(req.params.name, req.body) });
});

exports.remove = asyncHandler(async (req, res) => {
  await roleService.remove(req.params.name);
  res.json({ success: true, message: 'Role deleted' });
});
