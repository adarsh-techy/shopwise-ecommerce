const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadUrl } = require('../middleware/upload');
const { created } = require('../utils/response');
const { optimizeImage } = require('../utils/optimizeImage');

exports.image = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Attach an image in the "image" field', 400);
  const result = await optimizeImage(req.file.path, req.file.mimetype).catch((err) => {
    console.error(`[${req.id}] image optimise failed:`, err.message);
    return {};
  });
  created(res, { data: { url: uploadUrl(result.name || req.file.filename) } });
});
