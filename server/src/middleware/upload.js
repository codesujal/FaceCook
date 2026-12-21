const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isVideo = file.mimetype && file.mimetype.startsWith('video/');
    const allowedImg = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    const allowedVid = ['.mp4', '.webm', '.mov', '.ogg'];
    const safeExt = isVideo
      ? (allowedVid.includes(ext) ? ext : '.mp4')
      : (allowedImg.includes(ext) ? ext : '.jpg');
    cb(null, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`);
  },
});

function fileFilter(req, file, cb) {
  if (file.mimetype && (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/'))) {
    cb(null, true);
  } else {
    cb(new Error('Only image and video files are allowed'));
  }
}

module.exports = multer({
  storage,
  fileFilter,
  limits: { fileSize: 25 * 1024 * 1024 },
});
