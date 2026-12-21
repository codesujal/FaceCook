const express = require('express');
const postController = require('../controllers/postController');
const socialController = require('../controllers/socialController');
const requireAuth = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.use(requireAuth);
router.post(
  '/',
  upload.fields([
    { name: 'photos', maxCount: 5 },
    { name: 'videos', maxCount: 2 },
  ]),
  postController.createPost
);
router.get('/feed', postController.getFeed);
router.get('/reels', postController.getReels);
router.patch('/:postId', postController.updatePost);
router.delete('/:postId', postController.deletePost);

router.post('/:postId/like', socialController.toggleLike);
router.post('/:postId/comments', socialController.addComment);
router.get('/:postId/comments', socialController.getComments);
router.delete('/:postId/comments/:commentId', socialController.deleteComment);

module.exports = router;
