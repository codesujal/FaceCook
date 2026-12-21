const path = require('path');

/**
 * Strategy interface for storing/resolving uploaded media URLs.
 * Swapping local disk for S3/Cloudinary only requires adding a new strategy here.
 */
class LocalStorageStrategy {
  constructor(uploadDir = path.join(__dirname, '../../uploads')) {
    this.uploadDir = uploadDir;
  }

  getUrl(file) {
    return `/uploads/${file.filename}`;
  }

  getDiskPath(file) {
    return path.join(this.uploadDir, file.filename);
  }
}

class CloudStorageStrategy {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  getUrl(file) {
    return `${this.baseUrl}/${file.filename}`;
  }

  getDiskPath() {
    return null;
  }
}

function getStorageStrategy() {
  const provider = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();
  if (provider === 'cloud' && process.env.CLOUD_MEDIA_BASE_URL) {
    return new CloudStorageStrategy(process.env.CLOUD_MEDIA_BASE_URL);
  }
  return new LocalStorageStrategy();
}

module.exports = {
  LocalStorageStrategy,
  CloudStorageStrategy,
  getStorageStrategy,
};
