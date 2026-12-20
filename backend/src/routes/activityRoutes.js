const express = require('express');
const activityController = require('../controllers/activityController');
const { authenticate } = require('../middleware/auth');
const { requireProjectMember } = require('../middleware/projectAuth');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get('/', activityController.listActivity);

module.exports = router;
