const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, 'uploads');

// Kept in memory until the rest of the request has been checked.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
}).single('image');

function readImage(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    const text = error.code === 'LIMIT_FILE_SIZE' ? 'The image must be smaller than 5 MB.' : 'Invalid upload.';
    res.status(400).send(text);
  });
}

// Look at the content: the name and type sent by the browser can be faked.
function imageExtension(buffer) {
  const text = buffer.toString('latin1', 0, 12);
  if (text.startsWith('\xff\xd8\xff')) return 'jpg';
  if (text.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (text.startsWith('GIF87a') || text.startsWith('GIF89a')) return 'gif';
  if (text.startsWith('RIFF') && text.endsWith('WEBP')) return 'webp';
  return null;
}

// Saves the uploaded image, if any, and passes its path to work(). The file is
// removed again if work() fails.
async function withImage(file, work) {
  if (!file) return work(null);
  const extension = imageExtension(file.buffer);
  if (!extension) {
    throw Object.assign(new Error('The image must be a JPG, PNG, GIF or WEBP file.'), { code: 'BAD_IMAGE' });
  }
  const name = `${crypto.randomUUID()}.${extension}`;
  const fullPath = path.join(UPLOAD_DIR, name);
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(fullPath, file.buffer);
  try {
    return await work(`uploads/${name}`);
  } catch (error) {
    await fs.rm(fullPath, { force: true });
    throw error;
  }
}

module.exports = { UPLOAD_DIR, readImage, withImage };
