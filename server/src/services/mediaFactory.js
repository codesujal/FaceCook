const { getStorageStrategy } = require('./mediaStorage');

/**
 * Factory for normalizing post media payloads across types (photo, video, url).
 */
function createMediaItem(type, input, storage = getStorageStrategy()) {
  switch (type) {
    case 'photo':
      return {
        kind: 'image',
        url: storage.getUrl(input),
        mimeType: input.mimetype,
        size: input.size,
      };
    case 'video':
      return {
        kind: 'video',
        url: storage.getUrl(input),
        mimeType: input.mimetype,
        size: input.size,
      };
    case 'url':
      return {
        kind: 'image',
        url: String(input).trim(),
        mimeType: null,
        size: null,
      };
    default:
      throw new Error(`Unsupported media type: ${type}`);
  }
}

module.exports = { createMediaItem };
