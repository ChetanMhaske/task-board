const projectService = require('../services/projectService');
const { sendSuccess, asyncHandler } = require('../utils/response');
const { parsePositiveInt } = require('../middleware/validate');

const listProjects = asyncHandler(async (req, res) => {
  const projects = await projectService.listUserProjects(req.user.id);
  return sendSuccess(res, { projects });
});

const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.body, req.user);
  return sendSuccess(res, { project }, 201, 'Project created successfully');
});

const getProject = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.projectId, req.user.id);
  return sendSuccess(res, { project });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.projectId, req.body, req.user);
  return sendSuccess(res, { project }, 200, 'Project updated successfully');
});

const deleteProject = asyncHandler(async (req, res) => {
  await projectService.deleteProject(req.projectId);
  return sendSuccess(res, { id: req.projectId }, 200, 'Project deleted successfully');
});

const listMembers = asyncHandler(async (req, res) => {
  const members = await projectService.listMembers(req.projectId);
  return sendSuccess(res, { members });
});

const inviteMember = asyncHandler(async (req, res) => {
  const member = await projectService.inviteMember(req.projectId, req.body.email, req.user);
  return sendSuccess(res, { member }, 201, 'Member added to project');
});

const removeMember = asyncHandler(async (req, res) => {
  const memberUserId = parsePositiveInt(req.params.userId, 'user ID');
  await projectService.removeMember(req.projectId, memberUserId, req.user);
  return sendSuccess(res, { userId: memberUserId }, 200, 'Member removed from project');
});

module.exports = {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  listMembers,
  inviteMember,
  removeMember,
};
