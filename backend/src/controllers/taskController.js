const taskService = require('../services/taskService');
const { sendSuccess, asyncHandler } = require('../utils/response');
const { parsePositiveInt } = require('../middleware/validate');
const { STATUS_VALUES, PRIORITY_VALUES } = require('../utils/constants');
const AppError = require('../utils/AppError');

const listTasks = asyncHandler(async (req, res) => {
  const filters = {};

  if (req.query.assigneeId) {
    filters.assigneeId = parsePositiveInt(req.query.assigneeId, 'assigneeId');
  }
  if (req.query.priority) {
    if (!PRIORITY_VALUES.includes(req.query.priority)) {
      throw new AppError('Invalid priority filter', 400, 'INVALID_FILTER');
    }
    filters.priority = req.query.priority;
  }
  if (req.query.status) {
    if (!STATUS_VALUES.includes(req.query.status)) {
      throw new AppError('Invalid status filter', 400, 'INVALID_FILTER');
    }
    filters.status = req.query.status;
  }
  if (req.query.label && typeof req.query.label === 'string') {
    filters.label = req.query.label.trim();
  }
  if (req.query.search && typeof req.query.search === 'string') {
    filters.search = req.query.search.trim();
  }

  const tasks = await taskService.listTasks(req.projectId, filters);
  return sendSuccess(res, { tasks });
});

const getTask = asyncHandler(async (req, res) => {
  const taskId = parsePositiveInt(req.params.taskId, 'task ID');
  const task = await taskService.getTask(req.projectId, taskId);
  return sendSuccess(res, { task });
});

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.projectId, req.body, req.user);
  return sendSuccess(res, { task }, 201, 'Task created successfully');
});

const updateTask = asyncHandler(async (req, res) => {
  const taskId = parsePositiveInt(req.params.taskId, 'task ID');
  const task = await taskService.updateTask(req.projectId, taskId, req.body, req.user);
  return sendSuccess(res, { task }, 200, 'Task updated successfully');
});

const moveTask = asyncHandler(async (req, res) => {
  const taskId = parsePositiveInt(req.params.taskId, 'task ID');
  const task = await taskService.moveTask(req.projectId, taskId, req.body, req.user);
  return sendSuccess(res, { task }, 200, 'Task moved successfully');
});

const deleteTask = asyncHandler(async (req, res) => {
  const taskId = parsePositiveInt(req.params.taskId, 'task ID');
  await taskService.deleteTask(req.projectId, taskId, req.user);
  return sendSuccess(res, { id: taskId }, 200, 'Task deleted successfully');
});

module.exports = {
  listTasks,
  getTask,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
};
