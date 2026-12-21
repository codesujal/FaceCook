import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api';
import Avatar from './Avatar';
import PostCard from './PostCard';

export default function ProfileView({
  username,
  currentUser,
  onOpenProfile,
  onFriendshipChanged,
  onAvatarUpdated,
  onNameUpdated,
  onOpenImage,
}) {
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [error, setError] = useState('');
  const [friendBusy, setFriendBusy] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [editingName, setEditingName] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [savingName, setSavingName] = useState(false);

  const fileInputRef = useRef(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/users/${encodeURIComponent(username)}`);
      setProfile(data.profile);
      setFirstName(data.profile.first_name || '');
      setLastName(data.profile.last_name || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [username]);

  const loadPosts = useCallback(async (cursor = null) => {
    setLoadingPosts(true);
    try {
      const qs = new URLSearchParams({ username, limit: '5' });
      if (cursor) {
        qs.set('cursor_ts', cursor.cursor_ts);
        qs.set('cursor_id', cursor.cursor_id);
      }
      const data = await apiFetch(`/posts/feed?${qs.toString()}`);
      setPosts((prev) => (cursor ? [...prev, ...data.posts] : data.posts));
      setNextCursor(data.nextCursor);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingPosts(false);
    }
  }, [username]);

  useEffect(() => {
    setEditingName(false);
    loadProfile();
    loadPosts(null);
  }, [loadProfile, loadPosts]);

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const data = await apiFetch('/users/me/avatar', { method: 'POST', body: fd });
      setProfile((p) => ({ ...p, avatar_url: data.avatar_url }));
      setPosts((prev) => prev.map((post) => ({ ...post, avatar_url: data.avatar_url })));
      onAvatarUpdated?.(data.avatar_url);
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSaveName(e) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;
    setSavingName(true);
    try {
      const data = await apiFetch('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ first_name: firstName.trim(), last_name: lastName.trim() }),
      });
      const { first_name, last_name } = data.user;
      setProfile((p) => ({ ...p, first_name, last_name }));
      setPosts((prev) => prev.map((post) => ({ ...post, first_name, last_name })));
      onNameUpdated?.(first_name, last_name);
      setEditingName(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingName(false);
    }
  }

  async function handleToggleFriend() {
    if (!profile) return;
    setFriendBusy(true);
    try {
      if (profile.is_friend) {
        await apiFetch(`/friends/${encodeURIComponent(profile.username)}`, { method: 'DELETE' });
        setProfile((p) => ({ ...p, is_friend: false, friends_count: Math.max(0, p.friends_count - 1) }));
      } else {
        await apiFetch(`/friends/${encodeURIComponent(profile.username)}`, { method: 'POST' });
        setProfile((p) => ({ ...p, is_friend: true, friends_count: p.friends_count + 1 }));
      }
      onFriendshipChanged?.();
    } catch (err) {
      alert(err.message);
    } finally {
      setFriendBusy(false);
    }
  }

  function updatePost(postId, patch) {
    setPosts((prev) => prev.map((p) => (p.post_id === postId ? { ...p, ...patch } : p)));
    if (typeof patch.liked_by_me === 'boolean') {
      setProfile((p) =>
        p ? { ...p, likes_received: Math.max(0, p.likes_received + (patch.liked_by_me ? 1 : -1)) } : p
      );
    }
  }

  function handleDeleted(postId) {
    setPosts((prev) => prev.filter((p) => p.post_id !== postId));
    setProfile((p) => (p ? { ...p, posts_count: Math.max(0, p.posts_count - 1) } : p));
  }

  if (loading) {
    return (
      <section className="feed-col">
        <div className="card"><p className="muted center">Loading profile...</p></div>
      </section>
    );
  }

  if (error || !profile) {
    return (
      <section className="feed-col">
        <div className="card"><p className="error">{error || 'Profile not found'}</p></div>
      </section>
    );
  }

  return (
    <section className="feed-col">
      <div className="card profile-shell">
        <div className="profile-cover" />
        <div className="profile-body-pad">
          <div className="profile-header">
            <div className="profile-identity">
              <div className="profile-avatar-wrap">
                <Avatar
                  user={profile}
                  size={108}
                  onClick={profile.avatar_url ? () => onOpenImage?.(profile.avatar_url) : undefined}
                />
                {profile.is_me && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleAvatarChange}
                    />
                    <button
                      className="avatar-upload-btn"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      title="Change profile picture"
                    >
                      {uploadingAvatar ? '...' : '📷'}
                    </button>
                  </>
                )}
              </div>
              <div className="profile-title-block">
                <h2 className="profile-name">{profile.first_name} {profile.last_name}</h2>
                <div className="muted">@{profile.username} · Age {profile.age} · {profile.friends_count} friend{profile.friends_count === 1 ? '' : 's'}</div>
              </div>
            </div>

            {profile.is_me ? (
              !editingName && (
                <button
                  className="btn ghost small"
                  onClick={() => {
                    setFirstName(profile.first_name);
                    setLastName(profile.last_name);
                    setEditingName(true);
                  }}
                >
                  Edit Name
                </button>
              )
            ) : (
              <button
                className={`btn small ${profile.is_friend ? 'ghost' : 'primary'}`}
                disabled={friendBusy}
                onClick={handleToggleFriend}
              >
                {friendBusy ? 'Working...' : profile.is_friend ? 'Remove Friend' : '+ Add Friend'}
              </button>
            )}
          </div>

          {profile.is_me && editingName && (
            <form onSubmit={handleSaveName} className="row compact">
              <input
                placeholder="First name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
              <input
                placeholder="Last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
              />
              <button type="submit" className="btn primary small" disabled={savingName}>
                {savingName ? 'Saving...' : 'Save'}
              </button>
              <button type="button" className="btn ghost small" onClick={() => setEditingName(false)}>
                Cancel
              </button>
            </form>
          )}

          <div className="stats-row">
            <div className="stat-box">
              <strong>{profile.posts_count}</strong>
              <span className="muted small-text">Recipes</span>
            </div>
            <div className="stat-box">
              <strong>{profile.friends_count}</strong>
              <span className="muted small-text">Friends</span>
            </div>
            <div className="stat-box">
              <strong>{profile.likes_received}</strong>
              <span className="muted small-text">Likes</span>
            </div>
          </div>

          {profile.is_me && (
            <div className="private-info">
              <div><span className="muted small-text">Emails: </span>{profile.emails?.length ? profile.emails.join(', ') : 'None'}</div>
              <div><span className="muted small-text">Contacts: </span>{profile.contacts?.length ? profile.contacts.join(', ') : 'None'}</div>
            </div>
          )}
        </div>
      </div>

      <h3 className="section-heading">
        {profile.is_me ? 'Your Recipes' : `${profile.first_name}'s Recipes`}
      </h3>

      {posts.map((post) => (
        <PostCard
          key={post.post_id}
          post={post}
          currentUser={currentUser}
          onDeleted={handleDeleted}
          onUpdatePost={updatePost}
          onOpenProfile={onOpenProfile}
          onOpenImage={onOpenImage}
        />
      ))}

      {!loadingPosts && posts.length === 0 && (
        <div className="card"><p className="muted center">No recipes posted yet.</p></div>
      )}

      {nextCursor && (
        <button className="btn ghost" disabled={loadingPosts} onClick={() => loadPosts(nextCursor)}>
          {loadingPosts ? 'Loading...' : 'Load More'}
        </button>
      )}
    </section>
  );
}
