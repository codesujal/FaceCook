import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api';
import Avatar from './Avatar';

import {
  IconPlay, IconPause, IconVolumeOn, IconVolumeOff,
  IconHeart, IconComment, IconShare,
  IconArrowUp, IconArrowDown, IconClose,
} from './Icons';

export default function ReelsView({ currentUser, onOpenProfile }) {
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [muted, setMuted] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pausedMap, setPausedMap] = useState({});
  const [openCommentsId, setOpenCommentsId] = useState(null);
  const [commentsMap, setCommentsMap] = useState({});
  const [newComment, setNewComment] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const stageRef = useRef(null);
  const itemRefs = useRef([]);
  const videoRefs = useRef([]);

  const loadReels = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/posts/reels');
      setReels(data.reels || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReels();
  }, [loadReels]);

  useEffect(() => {
    if (!reels.length || !stageRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.dataset.index);
            if (!Number.isNaN(idx)) setActiveIndex(idx);
          }
        });
      },
      { root: stageRef.current, threshold: 0.6 }
    );

    itemRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [reels]);

  useEffect(() => {
    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (idx === activeIndex) {
        vid.play().then(() => {
          setPausedMap((prev) => ({ ...prev, [idx]: false }));
        }).catch(() => {});
      } else {
        vid.pause();
      }
    });
  }, [activeIndex, reels]);

  const scrollToReel = useCallback((idx) => {
    const bounded = Math.max(0, Math.min(idx, reels.length - 1));
    itemRefs.current[bounded]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setActiveIndex(bounded);
  }, [reels.length]);

  useEffect(() => {
    function onKeyDown(e) {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToReel(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToReel(activeIndex - 1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, scrollToReel]);

  function togglePlay(idx) {
    const vid = videoRefs.current[idx];
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setPausedMap((prev) => ({ ...prev, [idx]: false }));
    } else {
      vid.pause();
      setPausedMap((prev) => ({ ...prev, [idx]: true }));
    }
  }

  async function handleLike(reel) {
    try {
      const data = await apiFetch(`/posts/${reel.post_id}/like`, { method: 'POST' });
      setReels((prev) =>
        prev.map((r) =>
          r.post_id === reel.post_id ? { ...r, liked_by_me: data.liked, likes_count: data.likes_count } : r
        )
      );
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleToggleComments(postId) {
    if (openCommentsId === postId) {
      setOpenCommentsId(null);
      return;
    }
    setOpenCommentsId(postId);
    try {
      const data = await apiFetch(`/posts/${postId}/comments`);
      setCommentsMap((prev) => ({ ...prev, [postId]: data.comments || [] }));
    } catch {
      /* ignore */
    }
  }

  async function handleAddComment(e, postId) {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await apiFetch(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text_content: newComment.trim() }),
      });
      setNewComment('');
      const data = await apiFetch(`/posts/${postId}/comments`);
      setCommentsMap((prev) => ({ ...prev, [postId]: data.comments || [] }));
      setReels((prev) =>
        prev.map((r) => (r.post_id === postId ? { ...r, comments_count: r.comments_count + 1 } : r))
      );
    } catch (err) {
      alert(err.message);
    }
  }

  function handleShare(reel) {
    const url = reel.videos?.[0] || window.location.href;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(reel.post_id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  if (loading) {
    return (
      <section className="shorts-stage">
        <p className="shorts-empty">Loading Reels...</p>
      </section>
    );
  }

  if (reels.length === 0) {
    return (
      <section className="shorts-stage">
        <p className="shorts-empty">No reels yet. Upload a video from the Home composer!</p>
      </section>
    );
  }

  const activeCommentsReel = reels.find((r) => r.post_id === openCommentsId);
  const activeComments = openCommentsId ? commentsMap[openCommentsId] || [] : [];

  return (
    <section className="shorts-wrapper">
      <div className="shorts-stage" ref={stageRef}>
        {reels.map((reel, idx) => {
          const isPaused = !!pausedMap[idx];
          return (
            <div
              key={reel.post_id}
              data-index={idx}
              ref={(el) => { itemRefs.current[idx] = el; }}
              className="shorts-slide"
            >
              {/* Centered creator info & caption above the video */}
              <div className="shorts-info-top">
                <div className="shorts-creator-row">
                  <button
                    className="shorts-creator-btn"
                    onClick={() => onOpenProfile?.(reel.username)}
                  >
                    <Avatar user={reel} size={32} />
                    <span>@{reel.username}</span>
                  </button>
                  <button
                    className="shorts-profile-pill"
                    onClick={() => onOpenProfile?.(reel.username)}
                  >
                    Profile
                  </button>
                </div>
                <p className="shorts-title">{reel.text_content}</p>
              </div>

              {/* 9:16 Video Card */}
              <div className="shorts-player-box">
                <video
                  ref={(el) => { videoRefs.current[idx] = el; }}
                  src={reel.videos[0]}
                  className="shorts-video"
                  preload={Math.abs(idx - activeIndex) <= 1 ? "auto" : "metadata"}
                  loop
                  muted={muted}
                  playsInline
                  onClick={() => togglePlay(idx)}
                />
                <div className="shorts-top-controls">
                  <button
                    className="shorts-ctrl-btn"
                    onClick={() => togglePlay(idx)}
                    title={isPaused ? 'Play' : 'Pause'}
                  >
                    {isPaused ? <IconPlay /> : <IconPause />}
                  </button>
                  <button
                    className="shorts-ctrl-btn"
                    onClick={() => setMuted((m) => !m)}
                    title={muted ? 'Unmute' : 'Mute'}
                  >
                    {muted ? <IconVolumeOff /> : <IconVolumeOn />}
                  </button>
                </div>
              </div>

              {/* Right circular white-icon action stack */}
              <div className="shorts-actions-right">
                <button
                  className={`shorts-action-item ${reel.liked_by_me ? 'active' : ''}`}
                  onClick={() => handleLike(reel)}
                  aria-label="Like"
                >
                  <span className="shorts-circle-btn">
                    <IconHeart filled={reel.liked_by_me} />
                  </span>
                  <span className="shorts-action-label">{reel.likes_count}</span>
                </button>

                <button
                  className={`shorts-action-item ${openCommentsId === reel.post_id ? 'active' : ''}`}
                  onClick={() => handleToggleComments(reel.post_id)}
                  aria-label="Comments"
                >
                  <span className="shorts-circle-btn">
                    <IconComment />
                  </span>
                  <span className="shorts-action-label">{reel.comments_count}</span>
                </button>

                <button
                  className="shorts-action-item"
                  onClick={() => handleShare(reel)}
                  aria-label="Share"
                >
                  <span className="shorts-circle-btn">
                    <IconShare />
                  </span>
                  <span className="shorts-action-label">
                    {copiedId === reel.post_id ? 'Copied' : 'Share'}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating ↑ / ↓ navigation on far right */}
      <div className="shorts-nav-arrows">
        <button
          className="shorts-arrow-btn"
          disabled={activeIndex <= 0}
          onClick={() => scrollToReel(activeIndex - 1)}
          title="Previous reel"
          aria-label="Previous reel"
        >
          <IconArrowUp />
        </button>
        <button
          className="shorts-arrow-btn"
          disabled={activeIndex >= reels.length - 1}
          onClick={() => scrollToReel(activeIndex + 1)}
          title="Next reel"
          aria-label="Next reel"
        >
          <IconArrowDown />
        </button>
      </div>

      {/* Side Comments Drawer */}
      {activeCommentsReel && (
        <aside className="shorts-comments-drawer">
          <div className="shorts-comments-head">
            <strong>Comments ({activeCommentsReel.comments_count})</strong>
            <button className="shorts-close-btn" onClick={() => setOpenCommentsId(null)} aria-label="Close">
              <IconClose />
            </button>
          </div>
          <div className="shorts-comments-body">
            {activeComments.length === 0 ? (
              <p className="shorts-muted">No comments yet. Start the conversation!</p>
            ) : (
              activeComments.map((c) => (
                <div key={c.comment_id} className="shorts-comment-item">
                  <Avatar user={c} size={30} />
                  <div>
                    <div className="shorts-comment-author">@{c.username}</div>
                    <div className="shorts-comment-text">{c.text_content}</div>
                  </div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={(e) => handleAddComment(e, activeCommentsReel.post_id)} className="shorts-comment-form">
            <Avatar user={currentUser} size={30} />
            <input
              placeholder="Add a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
            <button type="submit" className="btn primary small">Post</button>
          </form>
        </aside>
      )}
    </section>
  );
}
