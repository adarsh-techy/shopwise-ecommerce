const Joi = require('joi');

const objectId = Joi.string().hex().length(24);

const idParam = Joi.object({ id: objectId.required() });

const isoDay = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('Dates must look like 2026-12-31');

module.exports = { Joi, objectId, idParam, isoDay };
