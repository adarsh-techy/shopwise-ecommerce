const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');
const { uploadDir } = require('../config/env');

const types = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (_req, file, cb) => cb(null, `${crypto.randomBytes(12).toString('hex')}${types[file.mimetype]}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!types[file.mimetype]) return cb(new AppError('Only JPG, PNG, WEBP or GIF images are allowed', 400));
    cb(null, true);
  },
});

module.exports = { uploadImage: upload.single('image'), uploadDir, uploadUrl: (f) => `/uploads/${path.basename(f)}` };
