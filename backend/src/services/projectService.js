const { query, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { logActivity } = require('./activityService');

function formatProject(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    description: row.description,
    role: row.role,
    ownerName: row.owner_name || null,
    memberCount: row.member_count !== undefined ? Number(row.member_count) : undefined,
    taskCount: row.task_count !== undefined ? Number(row.task_count) : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatMember(row) {
  return {
    userId: row.user_id,
    name: row.name,
    email: row.email,
    role: row.role,
    joinedAt: row.joined_at,
  };
}

async function listUserProjects(userId) {
  const res = await query(
    `SELECT
       p.id,
       p.owner_id,
       p.name,
       p.description,
       p.created_at,
       p.updated_at,
       pm.role,
       u.name AS owner_name,
       COALESCE(mc.member_count, 0) AS member_count,
       COALESCE(tc.task_count, 0) AS task_count
     FROM project_members pm
     JOIN projects p ON p.id = pm.project_id
     JOIN users u ON u.id = p.owner_id
     LEFT JOIN (
       SELECT project_id, COUNT(*)::int AS member_count
       FROM project_members
       GROUP BY project_id
     ) mc ON mc.project_id = p.id
     LEFT JOIN (
       SELECT project_id, COUNT(*)::int AS task_count
       FROM tasks
       GROUP BY project_id
     ) tc ON tc.project_id = p.id
     WHERE pm.user_id = $1
     ORDER BY p.updated_at DESC, p.id DESC`,
    [userId]
  );

  return res.rows.map(formatProject);
}

async function createProject({ name, description }, user) {
  return withTransaction(async (client) => {
    const projectRes = await client.query(
      `INSERT INTO projects (owner_id, name, description)
       VALUES ($1, $2, $3)
       RETURNING id, owner_id, name, description, created_at, updated_at`,
      [user.id, name, description || '']
    );
    const project = projectRes.rows[0];

    await client.query(
      `INSERT INTO project_members (project_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [project.id, user.id]
    );

    await logActivity(
      {
        projectId: project.id,
        userId: user.id,
        action: 'project.created',
        details: `${user.name} created project "${project.name}"`,
      },
      client
    );

    return formatProject({
      ...project,
      role: 'owner',
      owner_name: user.name,
      member_count: 1,
      task_count: 0,
    });
  });
}

async function getProjectById(projectId, userId) {
  const projectRes = await query(
    `SELECT
       p.id,
       p.owner_id,
       p.name,
       p.description,
       p.created_at,
       p.updated_at,
       pm.role,
       u.name AS owner_name
     FROM projects p
     JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = $2
     JOIN users u ON u.id = p.owner_id
     WHERE p.id = $1`,
    [projectId, userId]
  );

  if (projectRes.rowCount === 0) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const members = await listMembers(projectId);
  return {
    ...formatProject({
      ...projectRes.rows[0],
      member_count: members.length,
    }),
    members,
  };
}

async function updateProject(projectId, updates, user) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT id, owner_id, name, description FROM projects WHERE id = $1',
      [projectId]
    );
    if (existingRes.rowCount === 0) {
      throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    const existing = existingRes.rows[0];
    const nextName = updates.name !== undefined ? updates.name : existing.name;
    const nextDescription =
      updates.description !== undefined ? updates.description : existing.description;

    const updatedRes = await client.query(
      `UPDATE projects
       SET name = $1, description = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING id, owner_id, name, description, created_at, updated_at`,
      [nextName, nextDescription, projectId]
    );

    const changedFields = [];
    if (nextName !== existing.name) changedFields.push(`renamed to "${nextName}"`);
    if (nextDescription !== existing.description) changedFields.push('updated description');

    const details =
      changedFields.length > 0
        ? `${user.name} ${changedFields.join(' and ')}`
        : `${user.name} updated project "${nextName}"`;

    await logActivity(
      {
        projectId,
        userId: user.id,
        action: 'project.updated',
        details,
      },
      client
    );

    return formatProject({
      ...updatedRes.rows[0],
      role: 'owner',
      owner_name: user.name,
    });
  });
}

async function deleteProject(projectId) {
  const res = await query('DELETE FROM projects WHERE id = $1 RETURNING id', [projectId]);
  if (res.rowCount === 0) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }
  return { id: res.rows[0].id };
}

async function listMembers(projectId) {
  const res = await query(
    `SELECT
       pm.user_id,
       pm.role,
       pm.joined_at,
       u.name,
       u.email
     FROM project_members pm
     JOIN users u ON u.id = pm.user_id
     WHERE pm.project_id = $1
     ORDER BY CASE WHEN pm.role = 'owner' THEN 0 ELSE 1 END, u.name ASC`,
    [projectId]
  );

  return res.rows.map(formatMember);
}

async function inviteMember(projectId, email, actor) {
  return withTransaction(async (client) => {
    const userRes = await client.query(
      'SELECT id, name, email FROM users WHERE email = $1',
      [email]
    );
    if (userRes.rowCount === 0) {
      throw new AppError(
        `No registered user found with email "${email}"`,
        404,
        'USER_NOT_FOUND'
      );
    }

    const invitee = userRes.rows[0];
    const existingMember = await client.query(
      'SELECT user_id FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, invitee.id]
    );
    if (existingMember.rowCount > 0) {
      throw new AppError(
        `${invitee.name} is already a member of this project`,
        409,
        'ALREADY_MEMBER'
      );
    }

    const insertRes = await client.query(
      `INSERT INTO project_members (project_id, user_id, role)
       VALUES ($1, $2, 'member')
       RETURNING project_id, user_id, role, joined_at`,
      [projectId, invitee.id]
    );

    await logActivity(
      {
        projectId,
        userId: actor.id,
        action: 'member.added',
        details: `${actor.name} invited ${invitee.name} (${invitee.email})`,
      },
      client
    );

    return formatMember({
      ...insertRes.rows[0],
      name: invitee.name,
      email: invitee.email,
    });
  });
}

async function removeMember(projectId, memberUserId, actor) {
  return withTransaction(async (client) => {
    const memberRes = await client.query(
      `SELECT pm.user_id, pm.role, u.name, u.email
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = $1 AND pm.user_id = $2`,
      [projectId, memberUserId]
    );
    if (memberRes.rowCount === 0) {
      throw new AppError('Member not found in this project', 404, 'MEMBER_NOT_FOUND');
    }

    const target = memberRes.rows[0];
    if (target.role === 'owner') {
      throw new AppError('The project owner cannot be removed', 400, 'CANNOT_REMOVE_OWNER');
    }

    // Unassign any tasks in this project currently assigned to the removed member
    await client.query(
      'UPDATE tasks SET assignee_id = NULL, updated_at = NOW() WHERE project_id = $1 AND assignee_id = $2',
      [projectId, memberUserId]
    );

    await client.query(
      'DELETE FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, memberUserId]
    );

    await logActivity(
      {
        projectId,
        userId: actor.id,
        action: 'member.removed',
        details: `${actor.name} removed ${target.name} (${target.email}) from the project`,
      },
      client
    );

    return { userId: memberUserId };
  });
}

module.exports = {
  listUserProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  listMembers,
  inviteMember,
  removeMember,
};
