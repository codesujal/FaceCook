import { useState } from 'react';
import { apiFetch } from '../api';
import Avatar from './Avatar';

export default function PostCard({ post, currentUser, onDeleted, onUpdatePost, onOpenProfile, onOpenImage }) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState('');

  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(post.text_content);
  const [savingEdit, setSavingEdit] = useState(false);

  const isOwner = post.username === currentUser.username;
  const wasEdited =
    post.modified_timestamp &&
    new Date(post.modified_timestamp).getTime() - new Date(post.created_timestamp).getTime() > 2000;

  async function handleToggleLike() {
    try {
      const data = await apiFetch(`/posts/${post.post_id}/like`, { method: 'POST' });
      onUpdatePost(post.post_id, { liked_by_me: data.liked, likes_count: data.likes_count });
    } catch (err) {
      alert(err.message);
    }
  }

  async function loadComments() {
    setLoadingComments(true);
    try {
      const data = await apiFetch(`/posts/${post.post_id}/comments`);
      setComments(data.comments);
    } finally {
      setLoadingComments(false);
    }
  }

  async function handleToggleComments() {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next) await loadComments();
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await apiFetch(`/posts/${post.post_id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text_content: newComment.trim() }),
      });
      setNewComment('');
      await loadComments();
      onUpdatePost(post.post_id, { comments_count: post.comments_count + 1 });
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleDeleteComment(commentId) {
    try {
      await apiFetch(`/posts/${post.post_id}/comments/${commentId}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.comment_id !== commentId));
      onUpdatePost(post.post_id, { comments_count: Math.max(0, post.comments_count - 1) });
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editText.trim()) return;
    setSavingEdit(true);
    try {
      const data = await apiFetch(`/posts/${post.post_id}`, {
        method: 'PATCH',
        body: JSON.stringify({ text_content: editText.trim() }),
      });
      onUpdatePost(post.post_id, {
        text_content: data.post.text_content,
        modified_timestamp: data.post.modified_timestamp,
      });
      setEditing(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeletePost() {
    if (!confirm('Delete this recipe post?')) return;
    try {
      await apiFetch(`/posts/${post.post_id}`, { method: 'DELETE' });
      onDeleted(post.post_id);
    } catch (err) {
      alert(err.message);
    }
  }

  const imageCount = post.images?.length || 0;

  return (
    <article className="card post-card">
      <header className="post-header">
        <div className="post-author">
          <Avatar user={post} size={40} onClick={() => onOpenProfile?.(post.username)} />
          <div>
            <button className="link-btn" onClick={() => onOpenProfile?.(post.username)}>
              <strong>{post.first_name} {post.last_name}</strong>
            </button>
            <div className="muted small-text">
              {new Date(post.created_timestamp).toLocaleString()}
              {wasEdited ? ' · Edited' : ''}
            </div>
          </div>
        </div>

        {isOwner && !editing && (
          <div className="row compact">
            <button className="btn ghost tiny" onClick={() => { setEditText(post.text_content); setEditing(true); }}>
              Edit
            </button>
            <button className="btn ghost tiny" onClick={handleDeletePost}>
              Delete
            </button>
          </div>
        )}
      </header>

      {editing ? (
        <form onSubmit={handleSaveEdit} className="stack">
          <textarea rows="3" value={editText} onChange={(e) => setEditText(e.target.value)} required />
          <div className="row compact">
            <button type="submit" className="btn primary small" disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save'}
            </button>
            <button type="button" className="btn ghost small" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <p className="post-body">{post.text_content}</p>
      )}

      {imageCount > 0 && (
        <div className={`media-grid ${imageCount > 1 ? 'multi' : ''}`}>
          {post.images.map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt="Recipe"
              className="post-media clickable"
              onClick={() => onOpenImage?.(url)}
            />
          ))}
        </div>
      )}

      {post.videos?.length > 0 && (
        <div className="media-grid">
          {post.videos.map((url, idx) => (
            <video key={idx} src={url} controls className="post-media" />
          ))}
        </div>
      )}

      {(post.likes_count > 0 || post.comments_count > 0) && (
        <div className="reaction-summary muted small-text">
          <span>{post.likes_count > 0 ? `👍 ${post.likes_count}` : ''}</span>
          <button className="link-btn muted small-text" onClick={handleToggleComments}>
            {post.comments_count > 0 ? `${post.comments_count} comment${post.comments_count === 1 ? '' : 's'}` : ''}
          </button>
        </div>
      )}

      <div className="post-actions">
        <button className={`fb-action-btn ${post.liked_by_me ? 'active' : ''}`} onClick={handleToggleLike}>
          {post.liked_by_me ? '👍 Liked' : '👍 Like'}
        </button>
        <button className="fb-action-btn" onClick={handleToggleComments}>
          💬 Comment
        </button>
      </div>

      {commentsOpen && (
        <div className="comments-box">
          {loadingComments ? (
            <p className="muted small-text">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="muted small-text">Be the first to comment.</p>
          ) : (
            comments.map((c) => (
              <div key={c.comment_id} className="comment-row">
                <Avatar user={c} size={32} onClick={() => onOpenProfile?.(c.username)} />
                <div className="comment-bubble">
                  <button className="link-btn" onClick={() => onOpenProfile?.(c.username)}>
                    <strong>{c.first_name} {c.last_name}</strong>
                  </button>
                  <div>{c.text_content}</div>
                </div>
                {c.username === currentUser.username && (
                  <button className="btn ghost tiny" onClick={() => handleDeleteComment(c.comment_id)}>
                    ✕
                  </button>
                )}
              </div>
            ))
          )}
          <form onSubmit={handleAddComment} className="comment-composer">
            <Avatar user={currentUser} size={32} />
            <input
              placeholder="Write a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
            <button type="submit" className="btn primary small">Post</button>
          </form>
        </div>
      )}
    </article>
  );
}
