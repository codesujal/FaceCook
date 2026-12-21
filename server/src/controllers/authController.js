const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const SALT_ROUNDS = 10;

function signToken(username) {
  return jwt.sign({ username }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// POST /api/auth/signup
exports.signup = async (req, res) => {
  const {
    username,
    first_name,
    last_name,
    password,
    date_of_birth,
    emails = [],
    contacts = [],
  } = req.body;

  if (!username || !first_name || !last_name || !password || !date_of_birth || emails.length === 0) {
    return res.status(400).json({
      error: 'username, first_name, last_name, password, date_of_birth, and at least one email are required',
    });
  }

  const client = await db.getClient();
  try {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    await client.query('BEGIN');

    const userRes = await client.query(
      `INSERT INTO user_profile (username, first_name, last_name, password_hash, date_of_birth)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING username, first_name, last_name, date_of_birth, avatar_url,
                 EXTRACT(YEAR FROM AGE(NOW(), date_of_birth))::INT AS age,
                 created_at`,
      [username.trim().toLowerCase(), first_name.trim(), last_name.trim(), passwordHash, date_of_birth]
    );

    const savedUser = userRes.rows[0];

    const uniqueEmails = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
    for (const email of uniqueEmails) {
      await client.query(
        `INSERT INTO user_email (username, email) VALUES ($1, $2)`,
        [savedUser.username, email]
      );
    }

    const uniqueContacts = [...new Set(contacts.map((c) => c.trim()).filter(Boolean))];
    for (const contact of uniqueContacts) {
      await client.query(
        `INSERT INTO user_contact (username, contact_number) VALUES ($1, $2)`,
        [savedUser.username, contact]
      );
    }

    await client.query('COMMIT');

    const token = signToken(savedUser.username);
    return res.status(201).json({
      token,
      user: { ...savedUser, emails: uniqueEmails, contacts: uniqueContacts },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Username or email already exists' });
    }
    if (err.code === '22001') {
      return res.status(400).json({ error: 'One of your inputs is too long (check phone numbers are under 20 characters each, separated by commas)' });
    }
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: 'identifier and password are required' });
  }

  try {
    const cleanId = identifier.trim().toLowerCase();
    const result = await db.query(
      `SELECT u.username, u.first_name, u.last_name, u.password_hash, u.date_of_birth, u.avatar_url,
              EXTRACT(YEAR FROM AGE(NOW(), u.date_of_birth))::INT AS age
       FROM user_profile u
       LEFT JOIN user_email e ON e.username = u.username
       WHERE u.username = $1 OR e.email = $1
       LIMIT 1`,
      [cleanId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    delete user.password_hash;
    const token = signToken(user.username);
    return res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/auth/me
exports.me = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT u.username, u.first_name, u.last_name, u.date_of_birth, u.avatar_url,
              EXTRACT(YEAR FROM AGE(NOW(), u.date_of_birth))::INT AS age,
              u.created_at,
              COALESCE(ARRAY_AGG(DISTINCT e.email) FILTER (WHERE e.email IS NOT NULL), '{}') AS emails,
              COALESCE(ARRAY_AGG(DISTINCT c.contact_number) FILTER (WHERE c.contact_number IS NOT NULL), '{}') AS contacts
       FROM user_profile u
       LEFT JOIN user_email e ON e.username = u.username
       LEFT JOIN user_contact c ON c.username = u.username
       WHERE u.username = $1
       GROUP BY u.username`,
      [req.user.username]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user: result.rows[0] });
  } catch (err) {
    console.error('Get me error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
