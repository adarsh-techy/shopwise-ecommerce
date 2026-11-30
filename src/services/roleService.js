const Role = require('../models/Role');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { ALL_PERMISSIONS } = require('../config/permissions');

const SYSTEM_ROLES = ['admin', 'customer'];

async function ensureDefaults() {
  await Role.updateOne(
    { name: 'admin' },
    { $set: { permissions: ALL_PERMISSIONS, isSystem: true }, $setOnInsert: { description: 'Full access' } },
    { upsert: true }
  );
  await Role.updateOne(
    { name: 'customer' },
    { $set: { isSystem: true }, $setOnInsert: { description: 'Shops and places orders', permissions: [] } },
    { upsert: true }
  );
}

async function permissionsFor(roleName) {
  if (roleName === 'admin') return ALL_PERMISSIONS;
  const role = await Role.findOne({ name: roleName }).lean();
  return role ? role.permissions : [];
}

async function list() {
  await ensureDefaults();
  const [roles, counts] = await Promise.all([
    Role.find().sort({ isSystem: -1, name: 1 }).lean(),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
  ]);
  const byRole = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  return roles.map((r) => ({ ...r, userCount: byRole[r.name] || 0 }));
}

function checkPermissions(permissions) {
  const bad = permissions.filter((p) => !ALL_PERMISSIONS.includes(p));
  if (bad.length) throw new AppError(`Unknown permission: ${bad.join(', ')}`, 400);
  return [...new Set(permissions)];
}

async function create({ name, description, permissions = [] }) {
  const key = name.toLowerCase();
  if (await Role.exists({ name: key })) throw new AppError('A role with this name already exists', 409);
  return Role.create({ name: key, description, permissions: checkPermissions(permissions) });
}

async function update(name, { description, permissions }) {
  const role = await Role.findOne({ name: name.toLowerCase() });
  if (!role) throw new AppError('Role not found', 404);
  if (role.name === 'admin') throw new AppError('The admin role cannot be changed', 400);
  if (description !== undefined) role.description = description;
  if (permissions !== undefined) role.permissions = checkPermissions(permissions);
  await role.save();
  return role;
}

async function remove(name) {
  const role = await Role.findOne({ name: name.toLowerCase() });
  if (!role) throw new AppError('Role not found', 404);
  if (SYSTEM_ROLES.includes(role.name)) throw new AppError('Built-in roles cannot be deleted', 400);
  const inUse = await User.countDocuments({ role: role.name });
  if (inUse) throw new AppError(`Role is assigned to ${inUse} user(s). Move them to another role first`, 409);
  await role.deleteOne();
}

async function assertExists(name) {
  await ensureDefaults();
  if (!(await Role.exists({ name }))) throw new AppError('Role does not exist', 400);
}

module.exports = { ensureDefaults, permissionsFor, list, create, update, remove, assertExists };
