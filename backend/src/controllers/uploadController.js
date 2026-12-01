const AppError = require('../utils/AppError');
const { uploadUrl } = require('../middleware/upload');
const { created } = require('../utils/response');

exports.image = (req, res) => {
  if (!req.file) throw new AppError('Attach an image in the "image" field', 400);
  created(res, { data: { url: uploadUrl(req.file.filename) } });
};
