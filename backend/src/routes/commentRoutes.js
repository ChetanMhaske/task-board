const express = require('express');
const commentController = require('../controllers/commentController');
const { authenticate } = require('../middleware/auth');
const { requireProjectMember } = require('../middleware/projectAuth');
const { validate } = require('../middleware/validate');
const { commentSchema } = require('../validators/commentValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get('/', commentController.listComments);
router.post('/', validate(commentSchema), commentController.createComment);
router.patch('/:commentId', validate(commentSchema), commentController.updateComment);
router.delete('/:commentId', commentController.deleteComment);

module.exports = router;
