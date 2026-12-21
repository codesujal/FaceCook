const db = require('../config/db');

// GET /api/users/search?q=...
exports.searchUsers = async (req, res) => {
  const q = (req.query.q || '').trim().toLowerCase();
  if (!q) return res.json({ users: [] });

  try {
    const pattern = `%${q}%`;
    const result = await db.query(
      `SELECT username, first_name, last_name, avatar_url
       FROM user_profile
       WHERE LOWER(username) LIKE $1
          OR LOWER(first_name) LIKE $1
          OR LOWER(last_name) LIKE $1
          OR LOWER(first_name || ' ' || last_name) LIKE $1
       ORDER BY username ASC
       LIMIT 8`,
      [pattern]
    );
    return res.json({ users: result.rows });
  } catch (err) {
    console.error('Search users error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/users/me (update first_name and last_name)
exports.updateProfile = async (req, res) => {
  const firstName = (req.body.first_name || '').trim();
  const lastName = (req.body.last_name || '').trim();

  if (!firstName || !lastName) {
    return res.status(400).json({ error: 'first_name and last_name are required' });
  }

  try {
    const result = await db.query(
      `UPDATE user_profile
       SET first_name = $1, last_name = $2
       WHERE username = $3
       RETURNING username, first_name, last_name, avatar_url`,
      [firstName, lastName, req.user.username]
    );
    return res.json({ user: result.rows[0] });
  } catch (err) {
    if (err.code === '22001') {
      return res.status(400).json({ error: 'Name is too long' });
    }
    console.error('Update profile error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /api/users/me/avatar (multipart/form-data field: "avatar")
exports.updateAvatar = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select an image file' });
  }

  const avatarUrl = `/uploads/${req.file.filename}`;
  try {
    const result = await db.query(
      `UPDATE user_profile
       SET avatar_url = $1
       WHERE username = $2
       RETURNING username, first_name, last_name, avatar_url`,
      [avatarUrl, req.user.username]
    );
    return res.json({ avatar_url: result.rows[0].avatar_url, user: result.rows[0] });
  } catch (err) {
    console.error('Update avatar error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/users/:username
exports.getProfile = async (req, res) => {
  const target = req.params.username.trim().toLowerCase();
  const me = req.user.username;
  const isMe = target === me;
  const [user1, user2] = me < target ? [me, target] : [target, me];

  try {
    const userRes = await db.query(
      `SELECT
          u.username,
          u.first_name,
          u.last_name,
          u.date_of_birth,
          u.avatar_url,
          EXTRACT(YEAR FROM AGE(NOW(), u.date_of_birth))::INT AS age,
          u.created_at,
          (SELECT COUNT(*)::INT FROM user_post p WHERE p.username = u.username) AS posts_count,
          (SELECT COUNT(*)::INT FROM friendship f WHERE f.user_1 = u.username OR f.user_2 = u.username) AS friends_count,
          (SELECT COUNT(*)::INT FROM post_like l JOIN user_post p ON p.post_id = l.post_id WHERE p.username = u.username) AS likes_received
       FROM user_profile u
       WHERE u.username = $1`,
      [target]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const profile = userRes.rows[0];
    let emails = [];
    let contacts = [];
    let isFriend = false;

    if (isMe) {
      const [emailRes, contactRes] = await Promise.all([
        db.query(`SELECT email FROM user_email WHERE username = $1 ORDER BY email`, [target]),
        db.query(`SELECT contact_number FROM user_contact WHERE username = $1 ORDER BY contact_number`, [target]),
      ]);
      emails = emailRes.rows.map((r) => r.email);
      contacts = contactRes.rows.map((r) => r.contact_number);
    } else {
      const friendRes = await db.query(
        `SELECT 1 FROM friendship WHERE user_1 = $1 AND user_2 = $2`,
        [user1, user2]
      );
      isFriend = friendRes.rows.length > 0;
    }

    return res.json({
      profile: {
        ...profile,
        is_me: isMe,
        is_friend: isFriend,
        ...(isMe ? { emails, contacts } : {}),
      },
    });
  } catch (err) {
    console.error('Get profile error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
