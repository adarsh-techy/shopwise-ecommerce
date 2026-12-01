const ok = (res, body = {}) => res.json({ success: true, ...body });

const created = (res, body = {}) => res.status(201).json({ success: true, ...body });

const noContent = (res) => res.status(204).send();

module.exports = { ok, created, noContent };
