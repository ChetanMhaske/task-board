const { query, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { logActivity } = require('./activityService');

function formatComment(row) {
  return {
    id: row.id,
    taskId: row.task_id,
    userId: row.user_id,
    body: row.body,
    author: {
      id: row.user_id,
      name: row.author_name || null,
      email: row.author_email || null,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureTaskInProject(projectId, taskId, client = null) {
  const executor = client || { query };
  const res = await executor.query(
    'SELECT id, title FROM tasks WHERE project_id = $1 AND id = $2',
    [projectId, taskId]
  );
  if (res.rowCount === 0) {
    throw new AppError('Task not found in this project', 404, 'TASK_NOT_FOUND');
  }
  return res.rows[0];
}

async function listComments(projectId, taskId) {
  await ensureTaskInProject(projectId, taskId);

  const res = await query(
    `SELECT
       c.id,
       c.task_id,
       c.user_id,
       c.body,
       c.created_at,
       c.updated_at,
       u.name AS author_name,
       u.email AS author_email
     FROM comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.task_id = $1
     ORDER BY c.created_at ASC, c.id ASC`,
    [taskId]
  );

  return res.rows.map(formatComment);
}

async function createComment(projectId, taskId, body, user) {
  return withTransaction(async (client) => {
    const task = await ensureTaskInProject(projectId, taskId, client);

    const res = await client.query(
      `INSERT INTO comments (task_id, user_id, body)
       VALUES ($1, $2, $3)
       RETURNING id, task_id, user_id, body, created_at, updated_at`,
      [taskId, user.id, body]
    );

    await logActivity(
      {
        projectId,
        userId: user.id,
        action: 'comment.created',
        details: `${user.name} commented on "${task.title}"`,
      },
      client
    );

    return formatComment({
      ...res.rows[0],
      author_name: user.name,
      author_email: user.email,
    });
  });
}

async function updateComment(projectId, taskId, commentId, body, user) {
  return withTransaction(async (client) => {
    const task = await ensureTaskInProject(projectId, taskId, client);

    const existingRes = await client.query(
      'SELECT id, task_id, user_id, body FROM comments WHERE id = $1 AND task_id = $2',
      [commentId, taskId]
    );
    if (existingRes.rowCount === 0) {
      throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
    }

    const existing = existingRes.rows[0];
    if (existing.user_id !== user.id) {
      throw new AppError('You can only edit your own comments', 403, 'FORBIDDEN');
    }

    const updatedRes = await client.query(
      `UPDATE comments
       SET body = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, task_id, user_id, body, created_at, updated_at`,
      [body, commentId]
    );

    await logActivity(
      {
        projectId,
        userId: user.id,
        action: 'comment.updated',
        details: `${user.name} edited a comment on "${task.title}"`,
      },
      client
    );

    return formatComment({
      ...updatedRes.rows[0],
      author_name: user.name,
      author_email: user.email,
    });
  });
}

async function deleteComment(projectId, taskId, commentId, user) {
  return withTransaction(async (client) => {
    const task = await ensureTaskInProject(projectId, taskId, client);

    const existingRes = await client.query(
      'SELECT id, user_id FROM comments WHERE id = $1 AND task_id = $2',
      [commentId, taskId]
    );
    if (existingRes.rowCount === 0) {
      throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
    }

    if (existingRes.rows[0].user_id !== user.id) {
      throw new AppError('You can only delete your own comments', 403, 'FORBIDDEN');
    }

    await client.query('DELETE FROM comments WHERE id = $1', [commentId]);

    await logActivity(
      {
        projectId,
        userId: user.id,
        action: 'comment.deleted',
        details: `${user.name} deleted a comment on "${task.title}"`,
      },
      client
    );

    return { id: commentId };
  });
}

module.exports = {
  listComments,
  createComment,
  updateComment,
  deleteComment,
};
