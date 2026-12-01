const TTL_MS = 15 * 1000;
const entries = new Map();

const get = (id) => {
  const hit = entries.get(String(id));
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    entries.delete(String(id));
    return null;
  }
  return hit.user;
};

const set = (user) => entries.set(String(user._id), { user, expires: Date.now() + TTL_MS });
const drop = (id) => entries.delete(String(id));
const clear = () => entries.clear();

module.exports = { get, set, drop, clear };
