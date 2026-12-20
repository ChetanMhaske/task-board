const { query } = require('../config/db');
const AppError = require('../utils/AppError');
const { asyncHandler } = require('../utils/response');
const { parsePositiveInt } = require('./validate');

/**
 * Ensures the authenticated user belongs to the target project.
 * Attaches req.projectId and req.projectMembership ({ role, owner_id, project_name }).
 */
const requireProjectMember = asyncHandler(async (req, _res, next) => {
  const projectId = parsePositiveInt(req.params.projectId, 'project ID');

  const projectRes = await query(
    'SELECT id, owner_id, name, description, created_at, updated_at FROM projects WHERE id = $1',
    [projectId]
  );
  if (projectRes.rowCount === 0) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const memberRes = await query(
    'SELECT role, joined_at FROM project_members WHERE project_id = $1 AND user_id = $2',
    [projectId, req.user.id]
  );
  if (memberRes.rowCount === 0) {
    throw new AppError('You do not have access to this project', 403, 'FORBIDDEN');
  }

  req.projectId = projectId;
  req.project = projectRes.rows[0];
  req.projectRole = memberRes.rows[0].role;
  next();
});

/**
 * Ensures the authenticated user is the owner of the target project.
 * Must be used after requireProjectMember.
 */
function requireProjectOwner(req, _res, next) {
  if (!req.project || req.projectRole !== 'owner') {
    return next(
      new AppError('Only the project owner can perform this action', 403, 'OWNER_REQUIRED')
    );
  }
  return next();
}

module.exports = { requireProjectMember, requireProjectOwner };
