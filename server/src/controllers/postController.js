const db = require('../config/db');
const { createMediaItem } = require('../services/mediaFactory');

exports.createPost = async (req, res) => {
  const { text_content, images = [], videos = [] } = req.body;
  if (!text_content || !text_content.trim()) {
    return res.status(400).json({ error: 'text_content is required' });
  }

  const parsedImages = Array.isArray(images)
    ? images
    : (typeof images === 'string' && images.trim() ? images.split(',').map((u) => u.trim()).filter(Boolean) : []);
  const parsedVideos = Array.isArray(videos)
    ? videos
    : (typeof videos === 'string' && videos.trim() ? videos.split(',').map((u) => u.trim()).filter(Boolean) : []);

  const photoItems = (req.files?.photos || []).map((f) => createMediaItem('photo', f));
  const videoItems = (req.files?.videos || []).map((f) => createMediaItem('video', f));
  const imageUrlItems = parsedImages.map((u) => createMediaItem('url', u));
  const videoUrlItems = parsedVideos.map((u) => createMediaItem('url', u));

  const allImages = [...photoItems, ...imageUrlItems].map((item) => item.url);
  const allVideos = [...videoItems, ...videoUrlItems].map((item) => item.url);

  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const postRes = await client.query(
      `INSERT INTO user_post (username, text_content)
       VALUES ($1, $2)
       RETURNING post_id, username, text_content, created_timestamp, modified_timestamp`,
      [req.user.username, text_content.trim()]
    );
    const post = postRes.rows[0];

    for (const url of allImages) {
      await client.query(`INSERT INTO post_image (post_id, image_url) VALUES ($1, $2)`, [post.post_id, url]);
    }
    for (const url of allVideos) {
      await client.query(`INSERT INTO post_video (post_id, video_url) VALUES ($1, $2)`, [post.post_id, url]);
    }

    await client.query('COMMIT');
    return res.status(201).json({
      post: { ...post, images: allImages, videos: allVideos, likes_count: 0, comments_count: 0, liked_by_me: false },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Create post error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
};

exports.getReels = async (req, res) => {
  const currentUser = req.user.username;
  try {
    const result = await db.query(
      `SELECT
          p.post_id, p.username, u.first_name, u.last_name, u.avatar_url,
          p.text_content, p.created_timestamp,
          COALESCE((SELECT ARRAY_AGG(v.video_url) FROM post_video v WHERE v.post_id = p.post_id), '{}') AS videos,
          (SELECT COUNT(*)::INT FROM post_like l WHERE l.post_id = p.post_id) AS likes_count,
          (SELECT COUNT(*)::INT FROM post_comment c WHERE c.post_id = p.post_id) AS comments_count,
          EXISTS(SELECT 1 FROM post_like l WHERE l.post_id = p.post_id AND l.username = $1) AS liked_by_me
       FROM user_post p
       JOIN user_profile u ON u.username = p.username
       WHERE EXISTS (SELECT 1 FROM post_video v WHERE v.post_id = p.post_id)
       ORDER BY p.created_timestamp DESC, p.post_id DESC
       LIMIT 30`,
      [currentUser]
    );
    return res.json({ reels: result.rows });
  } catch (err) {
    console.error('Get reels error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getFeed = async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
  const { cursor_ts, cursor_id, scope = 'global', username: authorFilter } = req.query;
  const currentUser = req.user.username;

  const conditions = [];
  const params = [currentUser];

  if (scope === 'friends') {
    conditions.push(`(
      p.username = $1
      OR p.username IN (
        SELECT CASE WHEN user_1 = $1 THEN user_2 ELSE user_1 END
        FROM friendship
        WHERE user_1 = $1 OR user_2 = $1
      )
    )`);
  } else if (authorFilter) {
    params.push(authorFilter.trim().toLowerCase());
    conditions.push(`p.username = $${params.length}`);
  }

  if (cursor_ts && cursor_id) {
    params.push(cursor_ts, cursor_id);
    conditions.push(`(p.created_timestamp, p.post_id) < ($${params.length - 1}, $${params.length})`);
  }

  params.push(limit + 1);
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await db.query(
      `SELECT
          p.post_id, p.username, u.first_name, u.last_name, u.avatar_url,
          p.text_content, p.created_timestamp, p.modified_timestamp,
          COALESCE((SELECT ARRAY_AGG(i.image_url) FROM post_image i WHERE i.post_id = p.post_id), '{}') AS images,
          COALESCE((SELECT ARRAY_AGG(v.video_url) FROM post_video v WHERE v.post_id = p.post_id), '{}') AS videos,
          (SELECT COUNT(*)::INT FROM post_like l WHERE l.post_id = p.post_id) AS likes_count,
          (SELECT COUNT(*)::INT FROM post_comment c WHERE c.post_id = p.post_id) AS comments_count,
          EXISTS(SELECT 1 FROM post_like l WHERE l.post_id = p.post_id AND l.username = $1) AS liked_by_me
       FROM user_post p
       JOIN user_profile u ON u.username = p.username
       ${whereClause}
       ORDER BY p.created_timestamp DESC, p.post_id DESC
       LIMIT $${params.length}`,
      params
    );

    const hasMore = result.rows.length > limit;
    const posts = hasMore ? result.rows.slice(0, limit) : result.rows;
    const lastPost = posts[posts.length - 1];

    return res.json({
      posts,
      nextCursor: hasMore && lastPost
        ? { cursor_ts: lastPost.created_timestamp, cursor_id: lastPost.post_id }
        : null,
    });
  } catch (err) {
    console.error('Get feed error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.updatePost = async (req, res) => {
  const { postId } = req.params;
  const { text_content } = req.body;
  if (!text_content || !text_content.trim()) {
    return res.status(400).json({ error: 'text_content is required' });
  }

  try {
    const result = await db.query(
      `UPDATE user_post SET text_content = $1, modified_timestamp = NOW()
       WHERE post_id = $2 AND username = $3
       RETURNING post_id, username, text_content, created_timestamp, modified_timestamp`,
      [text_content.trim(), postId, req.user.username]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Post not found or not authorized' });
    return res.json({ post: result.rows[0] });
  } catch (err) {
    console.error('Update post error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.deletePost = async (req, res) => {
  try {
    const result = await db.query(
      `DELETE FROM user_post WHERE post_id = $1 AND username = $2 RETURNING post_id`,
      [req.params.postId, req.user.username]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Post not found or not authorized' });
    return res.json({ deleted: result.rows[0].post_id });
  } catch (err) {
    console.error('Delete post error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
