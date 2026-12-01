const { Joi, isoDay } = require('./common');

const dashboard = {
  summary: Joi.object({ from: isoDay, to: isoDay }),
};

module.exports = dashboard;
