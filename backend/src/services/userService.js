const User = require('../models/User');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { getPaging, pageMeta } = require('../utils/pagination');

async function list(query) {
  const { page, limit, skip } = getPaging(query);
  const filter = {};
  if (query.role) filter.role = query.role;
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(total, page, limit) };
}

async function getById(id) {
  const user = await User.findById(id);
  if (!user) throw new AppError('User not found', 404);
  return user;
}

async function create(data) {
  const email = data.email.toLowerCase();
  if (await User.exists({ email })) throw new AppError('Email is already registered', 409);
  return User.create({ ...data, email, mustChangePassword: true });
}

async function setTempPassword(actorId, id, password) {
  if (String(actorId) === String(id)) throw new AppError('Change your own password from your profile page', 400);
  const user = await User.findById(id);
  if (!user) throw new AppError('User not found', 404);
  user.password = password;
  user.mustChangePassword = true;
  await user.save();
  return user;
}

async function setStatus(actorId, id, isActive) {
  if (String(actorId) === String(id) && isActive === false) {
    throw new AppError('You cannot deactivate your own account', 400);
  }
  const user = await User.findByIdAndUpdate(id, { isActive }, { new: true });
  if (!user) throw new AppError('User not found', 404);
  return user;
}

async function setRole(actorId, id, role) {
  if (String(actorId) === String(id)) throw new AppError('You cannot change your own role', 400);
  const user = await User.findByIdAndUpdate(id, { role }, { new: true, runValidators: true });
  if (!user) throw new AppError('User not found', 404);
  return user;
}

module.exports = { list, getById, create, setStatus, setRole, setTempPassword };
