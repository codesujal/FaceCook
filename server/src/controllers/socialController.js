const db = require('../config/db');

// POST /api/posts/:postId/like (toggle like atomically)
exports.toggleLike = async (req, res) => {
  const { postId } = req.params;
  const username = req.user.username;
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    const delRes = await client.query(
      `DELETE FROM post_like WHERE post_id = $1 AND username = $2 RETURNING like_id`,
      [postId, username]
    );

    let liked;
    if (delRes.rows.length > 0) {
      liked = false;
    } else {
      await client.query(
        `INSERT INTO post_like (post_id, username) VALUES ($1, $2)`,
        [postId, username]
      );
      liked = true;
    }

    const countRes = await client.query(
      `SELECT COUNT(*)::INT AS likes_count FROM post_like WHERE post_id = $1`,
      [postId]
    );

    await client.query('COMMIT');
    return res.json({ liked, likes_count: countRes.rows[0].likes_count });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23503') {
      return res.status(404).json({ error: 'Post not found' });
    }
    console.error('Toggle like error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
};

// POST /api/posts/:postId/comments
exports.addComment = async (req, res) => {
  const { postId } = req.params;
  const { text_content } = req.body;
  if (!text_content || !text_content.trim()) {
    return res.status(400).json({ error: 'text_content is required' });
  }

  try {
    const result = await db.query(
      `INSERT INTO post_comment (post_id, username, text_content)
       VALUES ($1, $2, $3)
       RETURNING comment_id, post_id, username, text_content, created_at`,
      [postId, req.user.username, text_content.trim()]
    );
    return res.status(201).json({ comment: result.rows[0] });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(404).json({ error: 'Post not found' });
    }
    console.error('Add comment error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /api/posts/:postId/comments
exports.getComments = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT c.comment_id, c.post_id, c.username, u.first_name, u.last_name,
              c.text_content, c.created_at
       FROM post_comment c
       JOIN user_profile u ON u.username = c.username
       WHERE c.post_id = $1
       ORDER BY c.created_at ASC`,
      [req.params.postId]
    );
    return res.json({ comments: result.rows });
  } catch (err) {
    console.error('Get comments error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE /api/posts/:postId/comments/:commentId
exports.deleteComment = async (req, res) => {
  try {
    const result = await db.query(
      `DELETE FROM post_comment
       WHERE comment_id = $1 AND post_id = $2 AND username = $3
       RETURNING comment_id`,
      [req.params.commentId, req.params.postId, req.user.username]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found or not authorized' });
    }
    return res.json({ deleted: result.rows[0].comment_id });
  } catch (err) {
    console.error('Delete comment error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
