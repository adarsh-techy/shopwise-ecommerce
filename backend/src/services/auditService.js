const mongoose = require('mongoose');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');
const escapeRegex = require('../utils/escapeRegex');
const { dayRange } = require('../utils/dates');
const { getPaging, pageMeta } = require('../utils/pagination');

const MAX_TEXT = 300;
const pending = new Set();

const TRACKED = {
  product: ['name', 'sku', 'description', 'price', 'salePrice', 'stock', 'category', 'status', 'images'],
  category: ['name', 'description', 'image', 'parent', 'isActive'],
  user: ['name', 'email', 'role', 'isActive'],
  order: ['status'],
};

function plain(v) {
  if (v === undefined || v === null || v === '') return null;
  if (v instanceof mongoose.Types.ObjectId) return String(v);
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map(plain);
  if (typeof v === 'string') return v.length > MAX_TEXT ? `${v.slice(0, MAX_TEXT)}…` : v;
  return v;
}

const asObject = (doc) => (doc && typeof doc.toObject === 'function' ? doc.toObject() : doc || {});

function diff(type, before, after) {
  const a = asObject(before);
  const b = asObject(after);
  return (TRACKED[type] || [])
    .map((field) => ({ field, from: plain(a[field]), to: plain(b[field]) }))
    .filter((c) => JSON.stringify(c.from) !== JSON.stringify(c.to));
}

const snapshot = (type, doc, side) => diff(type, side === 'from' ? doc : {}, side === 'to' ? doc : {});

const who = (u) => (u ? { id: u._id, name: u.name, email: u.email, role: u.role } : undefined);

function record(req, { action, entity, changes = [], outcome = 'success', message, actor, actorId }) {
  const job = (async () => {
    let by = actor || who(req.user);
    if (!by && actorId) by = who(await User.findById(actorId).select('name email role').lean());
    await AuditLog.create({
      action,
      area: action.split('.')[0],
      outcome,
      actor: by,
      entity: entity && { type: entity.type, id: entity.id, label: entity.label },
      changes,
      message,
      ip: req.ip || '',
      userAgent: (req.get?.('user-agent') || '').slice(0, 300),
      requestId: req.id,
    });
  })()
    .catch((err) => console.error(`[${req.id}] audit write failed:`, err.message))
    .finally(() => pending.delete(job));
  pending.add(job);
  return job;
}

const flush = () => Promise.all([...pending]);

function buildFilter(query, { withArea = true } = {}) {
  const filter = {};
  if (withArea && query.area) filter.area = query.area;
  if (query.action) filter.action = query.action;
  if (query.outcome) filter.outcome = query.outcome;
  if (query.actor) filter['actor.id'] = new mongoose.Types.ObjectId(String(query.actor));
  if (query.entity) filter['entity.id'] = new mongoose.Types.ObjectId(String(query.entity));
  if (query.from || query.to) filter.createdAt = dayRange(query.from, query.to);
  const term = (query.search || '').trim();
  if (term) {
    const rx = new RegExp(escapeRegex(term), 'i');
    filter.$or = [{ 'entity.label': rx }, { 'actor.name': rx }, { 'actor.email': rx }, { action: rx }, { message: rx }, { ip: rx }];
  }
  return filter;
}

async function list(query) {
  const { page, limit, skip } = getPaging(query);
  const filter = buildFilter(query);
  const wantCounts = query.counts === true || query.counts === 'true';
  const [items, total, counts] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
    wantCounts
      ? AuditLog.aggregate([
          { $match: buildFilter(query, { withArea: false }) },
          { $group: { _id: { area: '$area', failed: { $eq: ['$outcome', 'failure'] } }, n: { $sum: 1 } } },
        ])
      : null,
  ]);
  const meta = pageMeta(total, page, limit);
  if (counts) {
    meta.counts = Object.fromEntries(['all', 'failures', ...AuditLog.AREAS].map((k) => [k, 0]));
    for (const { _id, n } of counts) {
      meta.counts.all += n;
      meta.counts[_id.area] += n;
      if (_id.failed) meta.counts.failures += n;
    }
  }
  return { items: items.map(({ __v, ...rest }) => rest), meta };
}

module.exports = { record, flush, diff, snapshot, list, TRACKED };
