const Category = require('../models/Category');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');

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
    await moveCategory(category, data.parent);
  }

  if (data.name !== undefined) {
    category.name = data.name;
    category.slug = slugify(data.name);
  }
  if (data.description !== undefined) category.description = data.description;
  if (data.isActive !== undefined) category.isActive = data.isActive;

  await category.save();
  return category;
}

async function moveCategory(category, newParentId) {
  const newParent = await resolveParent(newParentId);

  if (newParent) {
    // a category can't become its own parent, or sit under something it already contains
    const isSelf = newParent._id.equals(category._id);
    const isDescendant = newParent.ancestors.some((a) => a.equals(category._id));
    if (isSelf || isDescendant) {
      throw new AppError('Invalid parent: this would create a circular relationship', 400);
    }
  }

  const newAncestors = newParent ? [...newParent.ancestors, newParent._id] : [];

  category.parent = newParent ? newParent._id : null;
  category.ancestors = newAncestors;

  // everything below this category needs its ancestor chain rewritten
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

// builds the nested tree in memory from one query
async function getTree({ onlyActive = false } = {}) {
  const filter = onlyActive ? { isActive: true } : {};
  const all = await Category.find(filter).sort({ name: 1 }).lean();

  // how many products sit directly in each category
  const counts = await Product.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]);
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
  // totalProducts = this category plus everything below it
  const strip = (n) => {
    delete n.ancestors;
    delete n.__v;
    n.children.forEach(strip);
    n.totalProducts = n.productCount + n.children.reduce((sum, c) => sum + c.totalProducts, 0);
  };
  roots.forEach(strip);
  return roots;
}

// the category itself plus everything below it
async function getSelfAndDescendantIds(id) {
  const rows = await Category.find({ $or: [{ _id: id }, { ancestors: id }] }).select('_id').lean();
  return rows.map((r) => r._id);
}

module.exports = { create, update, remove, getTree, getSelfAndDescendantIds };
