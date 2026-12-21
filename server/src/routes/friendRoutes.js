const express = require('express');
const friendController = require('../controllers/friendController');
const requireAuth = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);
router.get('/', friendController.listFriends);
router.post('/:targetUsername', friendController.addFriend);
router.delete('/:targetUsername', friendController.removeFriend);

module.exports = router;
