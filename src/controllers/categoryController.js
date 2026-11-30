const Category = require('../models/Category');
const categoryService = require('../services/categoryService');
const AppError = require('../utils/AppError');
const { can } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { getPaging, pageMeta } = require('../utils/pagination');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.create = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.body);
  res.status(201).json({ success: true, data: category });
});

exports.update = asyncHandler(async (req, res) => {
  const category = await categoryService.update(req.params.id, req.body);
  res.json({ success: true, data: category });
});

exports.remove = asyncHandler(async (req, res) => {
  await categoryService.remove(req.params.id);
  res.status(204).send();
});

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const filter = {};
  if (req.query.parent === 'null') filter.parent = null;
  else if (req.query.parent) filter.parent = req.query.parent;
  if (req.query.search) filter.name = new RegExp(escapeRegex(req.query.search), 'i');

  const [items, total] = await Promise.all([
    Category.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Category.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: pageMeta(total, page, limit) });
});

exports.getOne = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id).populate('ancestors', 'name slug');
  if (!category) throw new AppError('Category not found', 404);
  res.json({ success: true, data: category });
});

exports.tree = asyncHandler(async (req, res) => {
  const isAdmin = can(req, 'categories.manage');
  const tree = await categoryService.getTree({ onlyActive: !isAdmin });
  res.json({ success: true, data: tree });
});
