import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './api';
import AddFriendCard from './components/AddFriendCard';
import AuthView from './components/AuthView';
import Avatar from './components/Avatar';
import ComposerCard from './components/ComposerCard';
import FriendsBar from './components/FriendsBar';
import { IconFriends, IconHome, IconProfile, IconReels } from './components/Icons';
import PostCard from './components/PostCard';
import ProfileView from './components/ProfileView';
import ReelsView from './components/ReelsView';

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
  const shortName = user.first_name.length > 8 ? `${user.first_name.slice(0, 8)}..` : user.first_name;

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
            <span className="user-pill-name">{shortName}</span>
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
              <ComposerCard
                user={user}
                onOpenProfile={openProfile}
                onCreated={() => fetchFeed(scope, null)}
              />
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
