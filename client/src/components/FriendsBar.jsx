import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import Avatar from './Avatar';

export default function FriendsBar({ onChanged, onOpenProfile, refreshKey }) {
  const [friends, setFriends] = useState([]);
  const [target, setTarget] = useState('');
  const [msg, setMsg] = useState('');

  async function loadFriends() {
    try {
      const data = await apiFetch('/friends');
      setFriends(data.friends);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    loadFriends();
  }, [refreshKey]);

  async function handleAdd(e) {
    e.preventDefault();
    if (!target.trim()) return;
    setMsg('');
    try {
      await apiFetch(`/friends/${encodeURIComponent(target.trim().toLowerCase())}`, { method: 'POST' });
      setTarget('');
      await loadFriends();
      onChanged?.();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function handleRemove(username) {
    try {
      await apiFetch(`/friends/${encodeURIComponent(username)}`, { method: 'DELETE' });
      await loadFriends();
      onChanged?.();
    } catch (err) {
      setMsg(err.message);
    }
  }

  return (
    <aside className="right-rail">
      <div className="card sidebar-card">
        <h3>Contacts · {friends.length}</h3>
        <form onSubmit={handleAdd} className="row compact">
          <input
            placeholder="Add @username"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
          <button type="submit" className="btn primary small">Add</button>
        </form>
        {msg && <p className="error small-text">{msg}</p>}

        {friends.length === 0 ? (
          <p className="muted small-text">No friends yet. Search chefs in the top bar to add one!</p>
        ) : (
          <ul className="friend-list">
            {friends.map((f) => (
              <li key={f.username} className="friend-item">
                <div className="friend-meta" onClick={() => onOpenProfile?.(f.username)}>
                  <div className="avatar-dot-wrap">
                    <Avatar user={f} size={36} />
                    <span className="status-dot" />
                  </div>
                  <div>
                    <strong>{f.first_name} {f.last_name}</strong>
                    <div className="muted small-text">@{f.username}</div>
                  </div>
                </div>
                <button className="btn ghost tiny" onClick={() => handleRemove(f.username)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
