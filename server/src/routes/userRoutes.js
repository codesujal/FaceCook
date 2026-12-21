const express = require('express');
const userController = require('../controllers/userController');
const requireAuth = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.use(requireAuth);
router.get('/search', userController.searchUsers);
router.patch('/me', userController.updateProfile);
router.post('/me/avatar', upload.single('avatar'), userController.updateAvatar);
router.get('/:username', userController.getProfile);

module.exports = router;
