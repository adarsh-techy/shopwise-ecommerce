const mongoose = require('mongoose');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Product = require('../src/models/Product');
const Order = require('../src/models/Order');
const { startDb, stopDb } = require('./helpers/setup');

beforeAll(startDb);
afterAll(stopDb);

const stagesOf = (plan) => {
  const out = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (node.stage) out.push(node.stage);
    Object.values(node).forEach(walk);
  };
  walk(plan);
  return out;
};

const usesIndex = async (query) => {
  const plan = await query.explain('queryPlanner');
  const stages = stagesOf(plan.queryPlanner ? plan.queryPlanner.winningPlan : plan);
  return stages.includes('IXSCAN') && !stages.includes('COLLSCAN');
};

describe('indexes', () => {
  test('unique keys exist', async () => {
    const keys = async (Model) => (await Model.collection.indexes()).filter((i) => i.unique).map((i) => i.key);
    expect(await keys(User)).toContainEqual({ email: 1 });
    expect(await keys(Product)).toContainEqual({ sku: 1 });
    expect(await keys(Category)).toContainEqual({ parent: 1, slug: 1 });
  });

  test('hot queries use an index instead of a collection scan', async () => {
    const id = new mongoose.Types.ObjectId();
    expect(await usesIndex(Category.find({ ancestors: id }))).toBe(true);
    expect(await usesIndex(Category.find({ isActive: false }))).toBe(true);
    expect(await usesIndex(Product.find({ status: 'active', category: { $in: [id] } }).sort({ createdAt: -1 }))).toBe(true);
    expect(await usesIndex(Product.find({ status: 'active' }).sort({ createdAt: -1 }))).toBe(true);
    expect(await usesIndex(Order.find({ user: id }).sort({ createdAt: -1 }))).toBe(true);
    expect(await usesIndex(Order.find({ status: 'pending' }).sort({ createdAt: -1 }))).toBe(true);
    expect(await usesIndex(User.find({ resetTokenHash: 'abc' }))).toBe(true);
  });
});
