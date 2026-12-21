import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from './api';
import AuthView from './components/AuthView';
import Avatar from './components/Avatar';
import AddFriendCard from './components/AddFriendCard';
import FriendsBar from './components/FriendsBar';
import PostCard from './components/PostCard';
import ProfileView from './components/ProfileView';
import ReelsView from './components/ReelsView';

const IconHome = ({ active }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z" />
  </svg>
);

const IconFriends = ({ active }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const IconReels = ({ active }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="3" width="20" height="18" rx="3" />
    <path d="M10 9l5 3-5 3V9Z" fill={active ? '#0F0F0F' : 'currentColor'} stroke="none" />
  </svg>
);

const IconProfile = ({ active }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20a8 8 0 0 1 16 0" />
  </svg>
);

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [scope, setScope] = useState('global'); // 'global' | 'friends' | 'reels'
  const [activeProfile, setActiveProfile] = useState(null);
  const isReels = !activeProfile && scope === 'reels';
  const [friendsRefreshKey, setFriendsRefreshKey] = useState(0);

  const [posts, setPosts] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingFeed, setLoadingFeed] = useState(false);

  const [textContent, setTextContent] = useState('');
  const [imageUrls, setImageUrls] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedVideos, setSelectedVideos] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [creating, setCreating] = useState(false);
  const photoInputRef = useRef(null);
  const videoInputRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [lightboxUrl, setLightboxUrl] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('facecook_token');
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    apiFetch('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem('facecook_token'))
      .finally(() => setCheckingAuth(false));
  }, []);

  const fetchFeed = useCallback(async (activeScope, cursor = null) => {
    if (activeScope === 'reels') return;
    setLoadingFeed(true);
    try {
      const qs = new URLSearchParams({ scope: activeScope, limit: '5' });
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
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    if (user && !activeProfile && scope !== 'reels') fetchFeed(scope, null);
  }, [user, scope, activeProfile, fetchFeed]);

  useEffect(() => {
    if (!searchQuery.trim() || !user) {
      setSearchResults([]);
      return;
    }
    const id = setTimeout(async () => {
      try {
        const data = await apiFetch(`/users/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(data.users);
      } catch {
        setSearchResults([]);
      }
    }, 200);
    return () => clearTimeout(id);
  }, [searchQuery, user]);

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

  async function handleCreatePost(e) {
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
      await fetchFeed(scope, null);
    } catch (err) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('facecook_token');
    setUser(null);
    setPosts([]);
    setActiveProfile(null);
    setSearchQuery('');
    setSearchResults([]);
  }

  function openProfile(username) {
    setActiveProfile(username);
    setSearchQuery('');
    setSearchResults([]);
  }

  function handleAvatarUpdated(newUrl) {
    setUser((prev) => (prev ? { ...prev, avatar_url: newUrl } : prev));
    setPosts((prev) =>
      prev.map((p) => (p.username === user?.username ? { ...p, avatar_url: newUrl } : p))
    );
  }

  function handleNameUpdated(first_name, last_name) {
    setUser((prev) => (prev ? { ...prev, first_name, last_name } : prev));
    setPosts((prev) =>
      prev.map((p) => (p.username === user?.username ? { ...p, first_name, last_name } : p))
    );
  }

  function updatePost(postId, patch) {
    setPosts((prev) => prev.map((p) => (p.post_id === postId ? { ...p, ...patch } : p)));
  }

  if (checkingAuth) return <div className="auth-shell"><p className="muted">Loading FaceCook...</p></div>;
  if (!user) return <AuthView onAuth={setUser} />;

  const isHome = !activeProfile && scope === 'global';
  const isFriends = !activeProfile && scope === 'friends';
  const isMyProfile = activeProfile === user.username;

  return (
    <div className={`app-shell ${isReels ? 'reels-mode' : ''}`}>
      <nav className="topbar">
        <div className="topbar-left">
          <button className="brand link-btn" onClick={() => { setActiveProfile(null); setScope('global'); }}>
            FaceCook
          </button>
          <div className="search-wrap">
            <input
              className="search-input"
              placeholder="Search chefs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchResults.length > 0 && (
              <div className="search-dropdown">
                {searchResults.map((u) => (
                  <button key={u.username} className="search-item" onClick={() => openProfile(u.username)}>
                    <Avatar user={u} size={32} />
                    <div>
                      <strong>{u.first_name} {u.last_name}</strong>
                      <div className="muted small-text">@{u.username}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="topbar-center">
          <button
            className={`nav-tab ${isHome ? 'active' : ''}`}
            onClick={() => { setActiveProfile(null); setScope('global'); }}
          >
            🏠 Home
          </button>
          <button
            className={`nav-tab ${isFriends ? 'active' : ''}`}
            onClick={() => { setActiveProfile(null); setScope('friends'); }}
          >
            👥 Friends
          </button>
          <button
            className={`nav-tab ${isReels ? 'active' : ''}`}
            onClick={() => { setActiveProfile(null); setScope('reels'); }}
          >
            🎬 Reels
          </button>
          <button
            className={`nav-tab ${isMyProfile ? 'active' : ''}`}
            onClick={() => openProfile(user.username)}
          >
            👤 Profile
          </button>
        </div>

        <div className="topbar-right">
          <button className="user-pill" onClick={() => openProfile(user.username)} aria-label="My Profile">
            <Avatar user={user} size={32} />
            <span className="user-pill-name">{user.first_name.length > 8 ? `${user.first_name.slice(0, 8)}..` : user.first_name}</span>
          </button>
          <button className="btn ghost small logout-btn" onClick={handleLogout}>Log Out</button>
        </div>
      </nav>

      <main className={isReels ? 'layout-reels' : 'layout-3col'}>
        {!isReels && (
          <aside className="left-rail">
            <button className="left-item" onClick={() => openProfile(user.username)}>
              <Avatar user={user} size={34} />
              <strong>{user.first_name} {user.last_name}</strong>
            </button>
            <button
              className={`left-item ${isHome ? 'active' : ''}`}
              onClick={() => { setActiveProfile(null); setScope('global'); }}
            >
              <span className="left-icon">🏠</span> Home Feed
            </button>
            <button
              className={`left-item ${isFriends ? 'active' : ''}`}
              onClick={() => { setActiveProfile(null); setScope('friends'); }}
            >
              <span className="left-icon">👥</span> Friends Feed
            </button>
            <button
              className={`left-item ${isReels ? 'active' : ''}`}
              onClick={() => { setActiveProfile(null); setScope('reels'); }}
            >
              <span className="left-icon">🎬</span> Reels
            </button>
          </aside>
        )}

        {activeProfile ? (
          <ProfileView
            username={activeProfile}
            currentUser={user}
            onOpenProfile={openProfile}
            onFriendshipChanged={() => setFriendsRefreshKey((k) => k + 1)}
            onAvatarUpdated={handleAvatarUpdated}
            onNameUpdated={handleNameUpdated}
            onOpenImage={setLightboxUrl}
          />
        ) : isReels ? (
          <ReelsView currentUser={user} onOpenProfile={openProfile} />
        ) : (
          <section className="feed-col">
            {isFriends ? (
              <AddFriendCard
                currentUser={user}
                onOpenProfile={openProfile}
                onFriendshipChanged={() => {
                  setFriendsRefreshKey((k) => k + 1);
                  fetchFeed('friends', null);
                }}
              />
            ) : (
            <form onSubmit={handleCreatePost} className="card composer-card">
              <div className="composer-top">
                <Avatar user={user} size={42} onClick={() => openProfile(user.username)} />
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
            )}

            {posts.map((post) => (
              <PostCard
                key={post.post_id}
                post={post}
                currentUser={user}
                onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.post_id !== id))}
                onUpdatePost={updatePost}
                onOpenProfile={openProfile}
                onOpenImage={setLightboxUrl}
              />
            ))}

            {!loadingFeed && posts.length === 0 && (
              <div className="card"><p className="muted center">No recipes in this feed yet.</p></div>
            )}

            {nextCursor && (
              <button className="btn ghost" disabled={loadingFeed} onClick={() => fetchFeed(scope, nextCursor)}>
                {loadingFeed ? 'Loading...' : 'Load More'}
              </button>
            )}
          </section>
        )}

        {!isReels && (
          <FriendsBar
            refreshKey={friendsRefreshKey}
            onOpenProfile={openProfile}
            onChanged={() => { if (!activeProfile && scope === 'friends') fetchFeed('friends', null); }}
          />
        )}
      </main>

      {/* Mobile Icon-Only Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          className={`mobile-nav-btn ${isHome ? 'active' : ''}`}
          onClick={() => { setActiveProfile(null); setScope('global'); }}
          aria-label="Home"
        >
          <IconHome active={isHome} />
        </button>
        <button
          className={`mobile-nav-btn ${isFriends ? 'active' : ''}`}
          onClick={() => { setActiveProfile(null); setScope('friends'); }}
          aria-label="Friends"
        >
          <IconFriends active={isFriends} />
        </button>
        <button
          className={`mobile-nav-btn ${isReels ? 'active' : ''}`}
          onClick={() => { setActiveProfile(null); setScope('reels'); }}
          aria-label="Reels"
        >
          <IconReels active={isReels} />
        </button>
        <button
          className={`mobile-nav-btn ${isMyProfile ? 'active' : ''}`}
          onClick={() => openProfile(user.username)}
          aria-label="Profile"
        >
          <IconProfile active={isMyProfile} />
        </button>
      </nav>

      {lightboxUrl && (
        <div className="lightbox" onClick={() => setLightboxUrl(null)}>
          <img src={lightboxUrl} alt="Full view" className="lightbox-img" />
        </div>
      )}
    </div>
  );
}
