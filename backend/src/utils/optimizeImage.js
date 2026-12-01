const fs = require('fs/promises');
const path = require('path');

const MAX_SIDE = 1600;
const FORMATS = { 'image/jpeg': ['jpeg', { quality: 82, mozjpeg: true }], 'image/png': ['png', { compressionLevel: 9 }], 'image/webp': ['webp', { quality: 82 }] };

let sharp;
function loadSharp() {
  if (sharp === undefined) {
    try {
      sharp = require('sharp');
    } catch (err) {
      console.error('Image optimisation is off: sharp could not be loaded:', err.message);
      sharp = null;
    }
  }
  return sharp;
}

function targetFormat(mimetype, meta) {
  if (mimetype !== 'image/png') return FORMATS[mimetype];
  return meta.hasAlpha ? ['webp', { lossless: true }] : ['webp', { quality: 88 }];
}

async function optimizeImage(file, mimetype) {
  const lib = loadSharp();
  if (!lib || !FORMATS[mimetype]) return { changed: false, file };
  const original = await fs.readFile(file);
  const meta = await lib(original).metadata();
  if ((meta.pages || 1) > 1) return { changed: false, file };
  const tooBig = (meta.width || 0) > MAX_SIDE || (meta.height || 0) > MAX_SIDE;
  const rotated = meta.orientation && meta.orientation !== 1;
  if (!tooBig && !rotated && original.length < 300 * 1024) return { changed: false, file };
  const [name, options] = targetFormat(mimetype, meta);
  const out = await lib(original)
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .toFormat(name, options)
    .toBuffer();
  if (out.length >= original.length && !rotated && !tooBig) return { changed: false, file };
  const target = name === 'webp' && mimetype === 'image/png' ? file.replace(/\.png$/i, '.webp') : file;
  await fs.writeFile(target, out);
  if (target !== file) await fs.rm(file, { force: true });
  return { changed: true, file: target, name: path.basename(target), before: original.length, after: out.length };
}

module.exports = { optimizeImage, MAX_SIDE };
