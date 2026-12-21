const db = require('../config/db');

function orderedPair(a, b) {
  return a < b ? [a, b] : [b, a];
}

// POST /api/friends/:targetUsername
exports.addFriend = async (req, res) => {
  const me = req.user.username;
  const target = req.params.targetUsername.trim().toLowerCase();

  if (me === target) {
    return res.status(400).json({ error: 'Cannot add yourself as a friend' });
  }

  const [user1, user2] = orderedPair(me, target);
  try {
    await db.query(
      `INSERT INTO friendship (user_1, user_2) VALUES ($1, $2)`,
      [user1, user2]
    );
    return res.status(201).json({ status: 'friends', friend: target });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Already friends' });
    }
    if (err.code === '23503') {
      return res.status(404).json({ error: 'Target user not found' });
    }
    console.error('Add friend error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/friends/:targetUsername
exports.removeFriend = async (req, res) => {
  const me = req.user.username;
  const target = req.params.targetUsername.trim().toLowerCase();
  const [user1, user2] = orderedPair(me, target);

  try {
    const result = await db.query(
      `DELETE FROM friendship WHERE user_1 = $1 AND user_2 = $2 RETURNING user_1, user_2`,
      [user1, user2]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Friendship not found' });
    }
    return res.json({ removed: target });
  } catch (err) {
    console.error('Remove friend error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/friends
exports.listFriends = async (req, res) => {
  const me = req.user.username;
  try {
    const result = await db.query(
      `SELECT u.username, u.first_name, u.last_name, f.created_at AS friends_since
       FROM friendship f
       JOIN user_profile u
         ON u.username = CASE WHEN f.user_1 = $1 THEN f.user_2 ELSE f.user_1 END
       WHERE f.user_1 = $1 OR f.user_2 = $1
       ORDER BY f.created_at DESC`,
      [me]
    );
    return res.json({ friends: result.rows });
  } catch (err) {
    console.error('List friends error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
