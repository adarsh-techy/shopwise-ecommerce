const AppError = require('./AppError');

const TZ = 'Asia/Kolkata';
const TZ_OFFSET = '+05:30';
const DAY_MS = 24 * 60 * 60 * 1000;

const dayKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const startOf = (key) => new Date(`${key}T00:00:00${TZ_OFFSET}`);
const addDays = (key, n) => dayKey(new Date(startOf(key).getTime() + n * DAY_MS + DAY_MS / 2));

function assertDay(key) {
  if (Number.isNaN(startOf(key).getTime()) || addDays(key, 0) !== key) throw new AppError('That date does not exist', 400);
}

function dayRange(from, to) {
  if (from) assertDay(from);
  if (to) assertDay(to);
  if (from && to && from > to) throw new AppError('"from" must be on or before "to"', 400);
  const range = {};
  if (from) range.$gte = startOf(from);
  if (to) range.$lt = startOf(addDays(to, 1));
  return range;
}

module.exports = { TZ, TZ_OFFSET, DAY_MS, dayKey, startOf, addDays, assertDay, dayRange };
