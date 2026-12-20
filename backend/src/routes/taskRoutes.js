const express = require('express');
const taskController = require('../controllers/taskController');
const { authenticate } = require('../middleware/auth');
const { requireProjectMember } = require('../middleware/projectAuth');
const { validate } = require('../middleware/validate');
const {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
} = require('../validators/taskValidator');

const router = express.Router({ mergeParams: true });

router.use(authenticate, requireProjectMember);

router.get('/', taskController.listTasks);
router.post('/', validate(createTaskSchema), taskController.createTask);
router.get('/:taskId', taskController.getTask);
router.patch('/:taskId', validate(updateTaskSchema), taskController.updateTask);
router.patch('/:taskId/move', validate(moveTaskSchema), taskController.moveTask);
router.delete('/:taskId', taskController.deleteTask);

module.exports = router;
