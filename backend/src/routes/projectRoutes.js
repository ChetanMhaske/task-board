const express = require('express');
const projectController = require('../controllers/projectController');
const { authenticate } = require('../middleware/auth');
const { requireProjectMember, requireProjectOwner } = require('../middleware/projectAuth');
const { validate } = require('../middleware/validate');
const {
  createProjectSchema,
  updateProjectSchema,
  inviteMemberSchema,
} = require('../validators/projectValidator');

const router = express.Router();

// All project routes require authentication
router.use(authenticate);

router.get('/', projectController.listProjects);
router.post('/', validate(createProjectSchema), projectController.createProject);

router.get('/:projectId', requireProjectMember, projectController.getProject);
router.patch(
  '/:projectId',
  requireProjectMember,
  requireProjectOwner,
  validate(updateProjectSchema),
  projectController.updateProject
);
router.delete(
  '/:projectId',
  requireProjectMember,
  requireProjectOwner,
  projectController.deleteProject
);

router.get('/:projectId/members', requireProjectMember, projectController.listMembers);
router.post(
  '/:projectId/members',
  requireProjectMember,
  requireProjectOwner,
  validate(inviteMemberSchema),
  projectController.inviteMember
);
router.delete(
  '/:projectId/members/:userId',
  requireProjectMember,
  requireProjectOwner,
  projectController.removeMember
);

module.exports = router;
