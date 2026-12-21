import { useRef, useState } from 'react';
import { apiFetch } from '../api';
import Avatar from './Avatar';

export default function ComposerCard({ user, onOpenProfile, onCreated }) {
  const [textContent, setTextContent] = useState('');
  const [imageUrls, setImageUrls] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedVideos, setSelectedVideos] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [creating, setCreating] = useState(false);

  const photoInputRef = useRef(null);
  const videoInputRef = useRef(null);

  function handleSelectPhotos(e) {
    const files = Array.from(e.target.files || []).slice(0, 5);
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setSelectedFiles(files);
    setPreviewUrls(files.map((f) => URL.createObjectURL(f)));
  }

  function handleSelectVideos(e) {
    const files = Array.from(e.target.files || []).slice(0, 2);
    setSelectedVideos(files);
  }

  function clearMedia() {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setSelectedFiles([]);
    setSelectedVideos([]);
    setPreviewUrls([]);
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!textContent.trim()) return;
    setCreating(true);
    try {
      const fd = new FormData();
      fd.append('text_content', textContent.trim());
      if (imageUrls.trim()) fd.append('images', imageUrls.trim());
      selectedFiles.forEach((file) => fd.append('photos', file));
      selectedVideos.forEach((file) => fd.append('videos', file));

      await apiFetch('/posts', { method: 'POST', body: fd });
      setTextContent('');
      setImageUrls('');
      setShowUrlInput(false);
      clearMedia();
      onCreated?.();
    } catch (err) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card composer-card">
      <div className="composer-top">
        <Avatar user={user} size={42} onClick={() => onOpenProfile(user.username)} />
        <textarea
          rows="2"
          placeholder={`What did you cook today, ${user.first_name}?`}
          value={textContent}
          onChange={(e) => setTextContent(e.target.value)}
          required
        />
      </div>

      {(previewUrls.length > 0 || selectedVideos.length > 0) && (
        <div className="preview-strip">
          {previewUrls.map((url, idx) => (
            <img key={idx} src={url} alt="Preview" className="preview-thumb" />
          ))}
          {selectedVideos.map((f, idx) => (
            <span key={idx} className="muted small-text">🎬 {f.name}</span>
          ))}
          <button type="button" className="btn ghost tiny" onClick={clearMedia}>
            Clear Media
          </button>
        </div>
      )}

      {showUrlInput && (
        <input
          placeholder="Paste image URLs (comma-separated, optional)"
          value={imageUrls}
          onChange={(e) => setImageUrls(e.target.value)}
        />
      )}

      <div className="composer-bar">
        <input ref={photoInputRef} type="file" accept="image/*" multiple hidden onChange={handleSelectPhotos} />
        <input ref={videoInputRef} type="file" accept="video/*" multiple hidden onChange={handleSelectVideos} />
        <button type="button" className="fb-action-btn" onClick={() => photoInputRef.current?.click()}>
          🖼️ Photo
        </button>
        <button type="button" className="fb-action-btn" onClick={() => videoInputRef.current?.click()}>
          🎬 Video
        </button>
        <button type="button" className="fb-action-btn" onClick={() => setShowUrlInput((v) => !v)}>
          🔗 URL
        </button>
        <button type="submit" className="btn primary small" disabled={creating}>
          {creating ? 'Posting...' : 'Post'}
        </button>
      </div>
    </form>
  );
}
