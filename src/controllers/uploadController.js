const AppError = require('../utils/AppError');
const { uploadUrl } = require('../middleware/upload');

exports.image = (req, res) => {
  if (!req.file) throw new AppError('Attach an image in the "image" field', 400);
  res.status(201).json({ success: true, data: { url: uploadUrl(req.file.filename) } });
};
