const TTL_MS = 60 * 1000;
let snapshot = null;
const trees = new Map();

async function rows(load) {
  if (snapshot && Date.now() - snapshot.at < TTL_MS) return snapshot.rows;
  const fresh = await load();
  snapshot = { at: Date.now(), rows: fresh };
  return fresh;
}

async function memo(key, load) {
  const hit = trees.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const pending = load();
  trees.set(key, { at: Date.now(), value: pending });
  try {
    return await pending;
  } catch (err) {
    trees.delete(key);
    throw err;
  }
}

const clearTrees = () => trees.clear();

const clear = () => {
  snapshot = null;
  clearTrees();
};

module.exports = { rows, memo, clear, clearTrees };
