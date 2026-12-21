import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import Avatar from './Avatar';

export default function AddFriendCard({ currentUser, onOpenProfile, onFriendshipChanged }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [friendSet, setFriendSet] = useState(new Set());
  const [busyUser, setBusyUser] = useState(null);
  const [searching, setSearching] = useState(false);

  // Load current friends list so buttons show Add vs. Friends state
  useEffect(() => {
    apiFetch('/friends')
      .then((data) => {
        const names = (data.friends || []).map((f) => f.username);
        setFriendSet(new Set(names));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    const id = setTimeout(async () => {
      try {
        const data = await apiFetch(`/users/search?q=${encodeURIComponent(q)}`);
        setResults((data.users || []).filter((u) => u.username !== currentUser?.username));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => clearTimeout(id);
  }, [query, currentUser?.username]);

  async function toggleFriend(targetUsername) {
    const isAlreadyFriend = friendSet.has(targetUsername);
    setBusyUser(targetUsername);
    try {
      if (isAlreadyFriend) {
        await apiFetch(`/friends/${encodeURIComponent(targetUsername)}`, { method: 'DELETE' });
        setFriendSet((prev) => {
          const next = new Set(prev);
          next.delete(targetUsername);
          return next;
        });
      } else {
        await apiFetch(`/friends/${encodeURIComponent(targetUsername)}`, { method: 'POST' });
        setFriendSet((prev) => new Set(prev).add(targetUsername));
      }
      onFriendshipChanged?.();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyUser(null);
    }
  }

  return (
    <div className="card add-friend-card">
      <div className="add-friend-head">
        <strong>Add Friend</strong>
        <span className="muted small-text">Search by name or @username</span>
      </div>

      <input
        className="add-friend-input"
        placeholder="Find chefs to add..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {searching && <p className="muted small-text add-friend-status">Searching...</p>}

      {!searching && query.trim() && results.length === 0 && (
        <p className="muted small-text add-friend-status">No users found for "{query.trim()}".</p>
      )}

      {results.length > 0 && (
        <div className="add-friend-list">
          {results.map((u) => {
            const isFriend = friendSet.has(u.username);
            const busy = busyUser === u.username;
            return (
              <div key={u.username} className="add-friend-row">
                <button className="add-friend-user" onClick={() => onOpenProfile?.(u.username)}>
                  <Avatar user={u} size={38} />
                  <div>
                    <strong>{u.first_name} {u.last_name}</strong>
                    <div className="muted small-text">@{u.username}</div>
                  </div>
                </button>
                <button
                  className={`btn small ${isFriend ? 'ghost' : 'primary'}`}
                  disabled={busy}
                  onClick={() => toggleFriend(u.username)}
                >
                  {busy ? '...' : isFriend ? 'Remove' : '+ Add Friend'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
