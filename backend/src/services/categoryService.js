const Category = require('../models/Category');
const categoryCache = require('../utils/categoryCache');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { getPaging, pageMeta } = require('../utils/pagination');

const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

async function resolveParent(parentId) {
  if (!parentId) return null;
  const parent = await Category.findById(parentId);
  if (!parent) throw new AppError('Parent category not found', 404);
  return parent;
}

async function create(data) {
  const parent = await resolveParent(data.parent);
  return Category.create({
    ...data,
    image: parent ? '' : data.image,
    slug: slugify(data.name),
    parent: parent ? parent._id : null,
    ancestors: parent ? [...parent.ancestors, parent._id] : [],
  });
}

async function update(id, data) {
  const category = await Category.findById(id);
  if (!category) throw new AppError('Category not found', 404);

  const movingParent = data.parent !== undefined && String(data.parent || '') !== String(category.parent || '');

  if (movingParent) {
    const newParent = await resolveParent(data.parent);
    if (newParent) {
      const isSelf = newParent._id.equals(category._id);
      const isDescendant = newParent.ancestors.some((a) => a.equals(category._id));
      if (isSelf || isDescendant) {
        throw new AppError('Invalid parent: this would create a circular relationship', 400);
      }
    }
    category.parent = newParent ? newParent._id : null;
    category.ancestors = newParent ? [...newParent.ancestors, newParent._id] : [];
  }

  if (data.name !== undefined) {
    category.name = data.name;
    category.slug = slugify(data.name);
  }
  if (data.description !== undefined) category.description = data.description;
  if (data.image !== undefined) category.image = data.image;
  if (data.isActive !== undefined) category.isActive = data.isActive;
  if (category.parent) category.image = '';

  if (category.isModified('parent') || category.isModified('slug')) {
    const clash = await Category.exists({ _id: { $ne: category._id }, parent: category.parent, slug: category.slug });
    if (clash) throw new AppError('A category with this name already exists at that level', 409);
  }

  await category.save();
  if (movingParent) await rebaseDescendants(category);
  return category;
}

async function rebaseDescendants(category) {
  const newAncestors = category.ancestors;
  const descendants = await Category.find({ ancestors: category._id });
  const ops = descendants.map((d) => {
    const idx = d.ancestors.findIndex((a) => a.equals(category._id));
    return {
      updateOne: {
        filter: { _id: d._id },
        update: { $set: { ancestors: [...newAncestors, category._id, ...d.ancestors.slice(idx + 1)] } },
      },
    };
  });
  if (ops.length) await Category.bulkWrite(ops);
}

async function remove(id) {
  const category = await Category.findById(id);
  if (!category) throw new AppError('Category not found', 404);

  const childCount = await Category.countDocuments({ parent: id });
  if (childCount > 0) {
    throw new AppError('Category has subcategories. Delete or move them first', 409);
  }
  const productCount = await Product.countDocuments({ category: id });
  if (productCount > 0) {
    throw new AppError('Category still has products. Move or delete them first', 409);
  }
  await category.deleteOne();
}

function getTree({ onlyActive = false } = {}) {
  return categoryCache.memo(onlyActive ? 'tree:shop' : 'tree:all', () => buildTree(onlyActive));
}

async function buildTree(onlyActive) {
  const filter = onlyActive ? { isActive: true } : {};
  const [all, counts] = await Promise.all([
    Category.find(filter).sort({ name: 1 }).lean(),
    Product.aggregate([...(onlyActive ? [{ $match: { status: 'active' } }] : []), { $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);
  const direct = new Map(counts.map((c) => [String(c._id), c.n]));

  const nodes = new Map(
    all.map((c) => [String(c._id), { ...c, children: [], productCount: direct.get(String(c._id)) || 0 }])
  );
  const roots = [];
  for (const node of nodes.values()) {
    const parent = node.parent && nodes.get(String(node.parent));
    if (parent) parent.children.push(node);
    else if (!node.parent) roots.push(node);
  }
  const strip = (n) => {
    if (n.parent) n.image = '';
    delete n.ancestors;
    delete n.__v;
    n.children.forEach(strip);
    n.totalProducts = n.productCount + n.children.reduce((sum, c) => sum + c.totalProducts, 0);
  };
  roots.forEach(strip);
  return roots;
}

const snapshot = () =>
  categoryCache.rows(() => Category.find().select('_id isActive ancestors').lean());

async function getSelfAndDescendantIds(id) {
  const key = String(id);
  const all = await snapshot();
  return all.filter((c) => String(c._id) === key || c.ancestors.some((a) => String(a) === key)).map((c) => c._id);
}

async function exists(id) {
  const key = String(id);
  const all = await snapshot();
  if (all.some((c) => String(c._id) === key)) return true;
  return Boolean(await Category.exists({ _id: id }));
}

async function getHiddenIds() {
  const all = await snapshot();
  const off = new Set(all.filter((c) => !c.isActive).map((c) => String(c._id)));
  if (!off.size) return [];
  return all.filter((c) => off.has(String(c._id)) || c.ancestors.some((a) => off.has(String(a)))).map((c) => c._id);
}

async function list(query, { onlyActive = false } = {}) {
  const { page, limit, skip } = getPaging(query);
  const filter = {};
  if (query.parent === 'null') filter.parent = null;
  else if (query.parent) filter.parent = query.parent;
  if (query.search) filter.name = new RegExp(escapeRegex(query.search), 'i');
  if (onlyActive) {
    const hidden = await getHiddenIds();
    if (hidden.length) filter._id = { $nin: hidden };
  }

  const [items, total] = await Promise.all([
    Category.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Category.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(total, page, limit) };
}

async function getById(id, { onlyActive = false } = {}) {
  const category = await Category.findById(id).populate('ancestors', 'name slug');
  if (!category) throw new AppError('Category not found', 404);
  if (onlyActive) {
    const hidden = await getHiddenIds();
    if (hidden.some((h) => h.equals(category._id))) throw new AppError('Category not found', 404);
  }
  return category;
}

module.exports = { create, update, remove, list, getById, getTree, getSelfAndDescendantIds, getHiddenIds, exists };
