const { Joi, objectId, isoDay } = require('./common');
const AuditLog = require('../models/AuditLog');

const audit = {
  list: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    area: Joi.string().valid(...AuditLog.AREAS),
    action: Joi.string().valid(...AuditLog.ACTIONS),
    outcome: Joi.string().valid('success', 'failure'),
    actor: objectId,
    entity: objectId,
    search: Joi.string().trim().max(100).allow(''),
    from: isoDay,
    to: isoDay,
    counts: Joi.boolean(),
  }),
};

module.exports = audit;
