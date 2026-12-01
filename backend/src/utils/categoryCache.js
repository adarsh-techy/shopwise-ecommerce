const TTL_MS = 60 * 1000;
let snapshot = null;

async function rows(load) {
  if (snapshot && Date.now() - snapshot.at < TTL_MS) return snapshot.rows;
  const fresh = await load();
  snapshot = { at: Date.now(), rows: fresh };
  return fresh;
}

const clear = () => {
  snapshot = null;
};

module.exports = { rows, clear };
