const userService = require('../services/userService');
const audit = require('../services/auditService');
const sessionService = require('../services/sessionService');
const User = require('../models/User');

const ref = (u) => ({ type: 'user', id: u._id, label: `${u.name} (${u.email})` });
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await userService.list(req.query);
  res.json({ success: true, data: items, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await userService.getById(req.params.id) });
});

exports.create = asyncHandler(async (req, res) => {
  const user = await userService.create(req.body);
  audit.record(req, { action: 'user.create', entity: ref(user), changes: audit.snapshot('user', user, 'to') });
  res.status(201).json({ success: true, data: user });
});

exports.setStatus = asyncHandler(async (req, res) => {
  const before = await User.findById(req.params.id).lean();
  const user = await userService.setStatus(req.user._id, req.params.id, req.body.isActive);
  const changes = audit.diff('user', before, user);
  if (changes.length) audit.record(req, { action: user.isActive ? 'user.activate' : 'user.deactivate', entity: ref(user), changes });
  res.json({ success: true, data: user });
});

exports.setTempPassword = asyncHandler(async (req, res) => {
  const user = await userService.setTempPassword(req.user._id, req.params.id, req.body.password);
  await sessionService.endAll(user._id);
  audit.record(req, { action: 'user.temp_password', entity: ref(user), message: 'Gave a temporary password; they must choose their own at next sign-in' });
  res.json({ success: true, data: user });
});

exports.setRole = asyncHandler(async (req, res) => {
  const before = await User.findById(req.params.id).lean();
  const user = await userService.setRole(req.user._id, req.params.id, req.body.role);
  const changes = audit.diff('user', before, user);
  if (changes.length) audit.record(req, { action: 'user.role', entity: ref(user), changes });
  res.json({ success: true, data: user });
});
