const crypto = require('crypto');
const multer = require('multer');
const db = require('./database');

const MAX_IMAGES = 8;

// Kept in memory until the rest of the request has been checked.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_IMAGES },
});

function readUpload(middleware) {
  return (req, res, next) => {
    middleware(req, res, (error) => {
      if (!error) return next();
      let text = 'Invalid upload.';
      if (error.code === 'LIMIT_FILE_SIZE') text = 'A file must be smaller than 5 MB.';
      if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
        text = `At most ${MAX_IMAGES} images can be uploaded at once.`;
      }
      res.status(400).send(text);
    });
  };
}

const readImage = readUpload(upload.single('image')); // req.file
const readImages = readUpload(upload.array('images', MAX_IMAGES)); // req.files
const readFile = readUpload(upload.single('file')); // req.file

// Look at the content: the name and type sent by the browser can be faked.
function imageExtension(buffer) {
  const text = buffer.toString('latin1', 0, 12);
  if (text.startsWith('\xff\xd8\xff')) return 'jpg';
  if (text.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (text.startsWith('GIF87a') || text.startsWith('GIF89a')) return 'gif';
  if (text.startsWith('RIFF') && text.endsWith('WEBP')) return 'webp';
  return null;
}

// Saves the uploaded images and passes their paths to work(). They are
// removed again if work() fails.
async function withImages(files, work) {
  const images = (files || []).map((file) => {
    const extension = imageExtension(file.buffer);
    if (!extension) {
      throw Object.assign(new Error('An image must be a JPG, PNG, GIF or WEBP file.'), { code: 'BAD_IMAGE' });
    }
    return { data: file.buffer, name: `${crypto.randomUUID()}.${extension}` };
  });
  const paths = images.map((image) => `uploads/${image.name}`);
  try {
    for (const image of images) await db.none('INSERT INTO upload (name, data) VALUES ($[name], $[data])', image);
    return await work(paths);
  } catch (error) {
    await removeImages(paths);
    throw error;
  }
}

// The same for one optional image: work() gets its path or null.
function withImage(file, work) {
  return withImages(file ? [file] : [], ([image]) => work(image || null));
}

// Only removes uploads. The other images belong to the frontend.
async function removeImages(paths) {
  const names = paths.filter((image) => image?.startsWith('uploads/')).map((image) => image.slice('uploads/'.length));
  if (names.length) await db.none('DELETE FROM upload WHERE name = ANY($1)', [names]);
}

// GET /uploads/:name
async function sendImage(req, res) {
  try {
    const image = await db.oneOrNone('SELECT data FROM upload WHERE name = $1', [req.params.name]);
    if (!image) return res.status(404).send('Image not found.');
    // A name is never used twice, so browsers can keep the image.
    res.set({ 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
    res.type(imageExtension(image.data)).send(image.data);
  } catch (error) {
    console.error('Error loading the image', error);
    res.status(500).send('Error loading the image.');
  }
}

module.exports = { sendImage, readImage, readImages, readFile, withImage, withImages, removeImages };
