const mongoose = require('mongoose');

const ACTIONS = [
  'product.create',
  'product.update',
  'product.delete',
  'category.create',
  'category.update',
  'category.delete',
  'user.create',
  'user.activate',
  'user.deactivate',
  'user.role',
  'user.temp_password',
  'order.status',
  'order.cancel',
  'order.paid',
  'auth.login',
  'auth.login_failed',
  'auth.logout',
  'auth.password_reset',
  'auth.password_change',
];
const AREAS = ['product', 'category', 'user', 'order', 'auth'];

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, enum: ACTIONS, required: true },
    area: { type: String, enum: AREAS, required: true },
    outcome: { type: String, enum: ['success', 'failure'], default: 'success' },
    actor: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      name: String,
      email: String,
      role: String,
    },
    entity: {
      type: { type: String },
      id: { type: mongoose.Schema.Types.ObjectId },
      label: String,
    },
    changes: [{ field: String, from: mongoose.Schema.Types.Mixed, to: mongoose.Schema.Types.Mixed, _id: false }],
    message: String,
    ip: String,
    userAgent: String,
    requestId: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ area: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ 'actor.id': 1, createdAt: -1 });
auditLogSchema.index({ 'entity.id': 1, createdAt: -1 });

auditLogSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
AuditLog.ACTIONS = ACTIONS;
AuditLog.AREAS = AREAS;
module.exports = AuditLog;
