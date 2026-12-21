import { useState } from 'react';
import { apiFetch } from '../api';

export default function AuthView({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [emails, setEmails] = useState('');
  const [contacts, setContacts] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let data;
      if (mode === 'login') {
        data = await apiFetch('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password }),
        });
      } else {
        data = await apiFetch('/auth/signup', {
          method: 'POST',
          body: JSON.stringify({
            username,
            first_name: firstName,
            last_name: lastName,
            password,
            date_of_birth: dob,
            emails: emails.split(',').map((s) => s.trim()).filter(Boolean),
            contacts: contacts.split(',').map((s) => s.trim()).filter(Boolean),
          }),
        });
      }
      localStorage.setItem('facecook_token', data.token);
      onAuth(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <h1>FaceCook</h1>
        <p className="muted">Share recipes with friends — backed by normalized PostgreSQL.</p>

        <div className="tabs">
          <button className={mode === 'login' ? 'tab active' : 'tab'} onClick={() => { setMode('login'); setError(''); }}>
            Log In
          </button>
          <button className={mode === 'signup' ? 'tab active' : 'tab'} onClick={() => { setMode('signup'); setError(''); }}>
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          {mode === 'login' ? (
            <input
              placeholder="Username or email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          ) : (
            <>
              <input placeholder="Username (e.g. chef_alex)" value={username} onChange={(e) => setUsername(e.target.value)} required />
              <div className="row">
                <input placeholder="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                <input placeholder="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
              </div>
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} required />
              <input placeholder="Emails (comma-separated)" value={emails} onChange={(e) => setEmails(e.target.value)} required />
              <input placeholder="Phone numbers (comma-separated, optional)" value={contacts} onChange={(e) => setContacts(e.target.value)} />
            </>
          )}
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className="error">{error}</p>}
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Working...' : mode === 'login' ? 'Log In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
