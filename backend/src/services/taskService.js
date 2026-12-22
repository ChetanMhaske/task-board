const { query, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { STATUS_LABELS } = require('../utils/constants');
const { logActivity } = require('./activityService');

function formatDateOnly(value) {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function formatTask(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assigneeId: row.assignee_id,
    assignee: row.assignee_id
      ? {
          id: row.assignee_id,
          name: row.assignee_name || null,
          email: row.assignee_email || null,
        }
      : null,
    createdBy: row.created_by,
    dueDate: formatDateOnly(row.due_date),
    labels: Array.isArray(row.labels) ? row.labels : [],
    position: Number(row.position),
    commentCount: row.comment_count !== undefined ? Number(row.comment_count) : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureAssigneeIsProjectMember(projectId, assigneeId, client = null) {
  if (assigneeId === null || assigneeId === undefined) return null;
  const executor = client || { query };
  const res = await executor.query(
    `SELECT u.id, u.name, u.email
     FROM project_members pm
     JOIN users u ON u.id = pm.user_id
     WHERE pm.project_id = $1 AND pm.user_id = $2`,
    [projectId, assigneeId]
  );
  if (res.rowCount === 0) {
    throw new AppError(
      'Assignee must be a member of this project',
      400,
      'INVALID_ASSIGNEE'
    );
  }
  return res.rows[0];
}

async function getFormattedTaskById(projectId, taskId, client = null) {
  const executor = client || { query };
  const res = await executor.query(
    `SELECT
       t.*,
       u.name AS assignee_name,
       u.email AS assignee_email,
       COALESCE(cc.comment_count, 0) AS comment_count
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assignee_id
     LEFT JOIN (
       SELECT task_id, COUNT(*)::int AS comment_count
       FROM comments
       GROUP BY task_id
     ) cc ON cc.task_id = t.id
     WHERE t.project_id = $1 AND t.id = $2`,
    [projectId, taskId]
  );
  if (res.rowCount === 0) {
    throw new AppError('Task not found in this project', 404, 'TASK_NOT_FOUND');
  }
  return formatTask(res.rows[0]);
}

async function listTasks(projectId, filters = {}) {
  const conditions = ['t.project_id = $1'];
  const params = [projectId];

  if (filters.assigneeId) {
    params.push(filters.assigneeId);
    conditions.push(`t.assignee_id = $${params.length}`);
  }
  if (filters.priority) {
    params.push(filters.priority);
    conditions.push(`t.priority = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`t.status = $${params.length}`);
  }
  if (filters.label) {
    params.push(filters.label.toLowerCase());
    conditions.push(`$${params.length} = ANY(t.labels)`);
  }
  if (filters.search) {
    params.push(`%${filters.search.toLowerCase()}%`);
    conditions.push(
      `(LOWER(t.title) LIKE $${params.length} OR LOWER(t.description) LIKE $${params.length})`
    );
  }

  const res = await query(
    `SELECT
       t.*,
       u.name AS assignee_name,
       u.email AS assignee_email,
       COALESCE(cc.comment_count, 0) AS comment_count
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assignee_id
     LEFT JOIN (
       SELECT task_id, COUNT(*)::int AS comment_count
       FROM comments
       GROUP BY task_id
     ) cc ON cc.task_id = t.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY t.status ASC, t.position ASC, t.id ASC`,
    params
  );

  return res.rows.map(formatTask);
}

async function getTask(projectId, taskId) {
  return getFormattedTaskById(projectId, taskId);
}

async function createTask(projectId, payload, user) {
  return withTransaction(async (client) => {
    const assigneeId = payload.assigneeId ?? null;
    await ensureAssigneeIsProjectMember(projectId, assigneeId, client);

    const posRes = await client.query(
      'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM tasks WHERE project_id = $1 AND status = $2',
      [projectId, payload.status]
    );
    const position = Number(posRes.rows[0].next_pos);

    const insertRes = await client.query(
      `INSERT INTO tasks
        (project_id, title, description, status, priority, assignee_id, created_by, due_date, labels, position)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        projectId,
        payload.title,
        payload.description || '',
        payload.status,
        payload.priority,
        assigneeId,
        user.id,
        payload.dueDate || null,
        payload.labels || [],
        position,
      ]
    );

    const taskId = insertRes.rows[0].id;

    await client.query('UPDATE projects SET updated_at = NOW() WHERE id = $1', [projectId]);

    await logActivity(
      {
        projectId,
        userId: user.id,
        action: 'task.created',
        details: `${user.name} created task "${payload.title}" in ${STATUS_LABELS[payload.status]}`,
      },
      client
    );

    return getFormattedTaskById(projectId, taskId, client);
  });
}

async function updateTask(projectId, taskId, payload, user) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT * FROM tasks WHERE project_id = $1 AND id = $2',
      [projectId, taskId]
    );
    if (existingRes.rowCount === 0) {
      throw new AppError('Task not found in this project', 404, 'TASK_NOT_FOUND');
    }
    const existing = existingRes.rows[0];

    const nextTitle = payload.title !== undefined ? payload.title : existing.title;
    const nextDescription =
      payload.description !== undefined ? payload.description : existing.description;
    const nextStatus = payload.status !== undefined ? payload.status : existing.status;
    const nextPriority = payload.priority !== undefined ? payload.priority : existing.priority;
    const nextAssigneeId =
      payload.assigneeId !== undefined ? payload.assigneeId : existing.assignee_id;
    const nextDueDate =
      payload.dueDate !== undefined ? payload.dueDate : formatDateOnly(existing.due_date);
    const nextLabels = payload.labels !== undefined ? payload.labels : existing.labels || [];

    const assignee = await ensureAssigneeIsProjectMember(projectId, nextAssigneeId, client);

    let nextPosition = existing.position;
    if (nextStatus !== existing.status) {
      const posRes = await client.query(
        'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM tasks WHERE project_id = $1 AND status = $2',
        [projectId, nextStatus]
      );
      nextPosition = Number(posRes.rows[0].next_pos);
    }

    await client.query(
      `UPDATE tasks
       SET title = $1,
           description = $2,
           status = $3,
           priority = $4,
           assignee_id = $5,
           due_date = $6,
           labels = $7,
           position = $8,
           updated_at = NOW()
       WHERE project_id = $9 AND id = $10`,
      [
        nextTitle,
        nextDescription,
        nextStatus,
        nextPriority,
        nextAssigneeId,
        nextDueDate,
        nextLabels,
        nextPosition,
        projectId,
        taskId,
      ]
    );

    await client.query('UPDATE projects SET updated_at = NOW() WHERE id = $1', [projectId]);

    const changes = [];
    if (nextStatus !== existing.status) {
      changes.push(`moved to ${STATUS_LABELS[nextStatus]}`);
    }
    if (nextTitle !== existing.title) changes.push('updated title');
    if (nextDescription !== existing.description) changes.push('updated description');
    if (nextPriority !== existing.priority) changes.push(`set priority to ${nextPriority}`);
    if (nextAssigneeId !== existing.assignee_id) {
      changes.push(assignee ? `assigned to ${assignee.name}` : 'unassigned');
    }
    if (nextDueDate !== formatDateOnly(existing.due_date)) {
      changes.push(nextDueDate ? `set due date to ${nextDueDate}` : 'cleared due date');
    }
    if (JSON.stringify(nextLabels) !== JSON.stringify(existing.labels || [])) {
      changes.push('updated labels');
    }

    const action = nextStatus !== existing.status && changes.length === 1 ? 'task.moved' : 'task.updated';
    const details =
      changes.length > 0
        ? `${user.name} ${changes.join(', ')} on "${nextTitle}"`
        : `${user.name} updated task "${nextTitle}"`;

    await logActivity(
      {
        projectId,
        userId: user.id,
        action,
        details:
          action === 'task.moved'
            ? `${user.name} moved "${nextTitle}" to ${STATUS_LABELS[nextStatus]}`
            : details,
      },
      client
    );

    return getFormattedTaskById(projectId, taskId, client);
  });
}

async function moveTask(projectId, taskId, { status: targetStatus, position: rawTargetPos }, user) {
  return withTransaction(async (client) => {
    const taskRes = await client.query(
      'SELECT * FROM tasks WHERE project_id = $1 AND id = $2',
      [projectId, taskId]
    );
    if (taskRes.rowCount === 0) {
      throw new AppError('Task not found in this project', 404, 'TASK_NOT_FOUND');
    }
    const task = taskRes.rows[0];
    const sourceStatus = task.status;

    // Fetch ordered task IDs in the target column (excluding the moved task)
    const targetColRes = await client.query(
      `SELECT id FROM tasks
       WHERE project_id = $1 AND status = $2 AND id <> $3
       ORDER BY position ASC, id ASC`,
      [projectId, targetStatus, taskId]
    );
    const targetIds = targetColRes.rows.map((r) => r.id);
    const boundedPos = Math.max(0, Math.min(rawTargetPos, targetIds.length));
    targetIds.splice(boundedPos, 0, taskId);

    for (let i = 0; i < targetIds.length; i += 1) {
      await client.query(
        'UPDATE tasks SET status = $1, position = $2, updated_at = NOW() WHERE id = $3',
        [targetStatus, i, targetIds[i]]
      );
    }

    // Re-compact source column positions when moving across columns
    if (sourceStatus !== targetStatus) {
      const sourceColRes = await client.query(
        `SELECT id FROM tasks
         WHERE project_id = $1 AND status = $2
         ORDER BY position ASC, id ASC`,
        [projectId, sourceStatus]
      );
      for (let i = 0; i < sourceColRes.rows.length; i += 1) {
        await client.query('UPDATE tasks SET position = $1 WHERE id = $2', [
          i,
          sourceColRes.rows[i].id,
        ]);
      }

      await logActivity(
        {
          projectId,
          userId: user.id,
          action: 'task.moved',
          details: `${user.name} moved "${task.title}" to ${STATUS_LABELS[targetStatus]}`,
        },
        client
      );
    } else {
      await logActivity(
        {
          projectId,
          userId: user.id,
          action: 'task.reordered',
          details: `${user.name} reordered "${task.title}" in ${STATUS_LABELS[targetStatus]}`,
        },
        client
      );
    }

    await client.query('UPDATE projects SET updated_at = NOW() WHERE id = $1', [projectId]);

    return getFormattedTaskById(projectId, taskId, client);
  });
}

async function deleteTask(projectId, taskId, user) {
  return withTransaction(async (client) => {
    const taskRes = await client.query(
      'DELETE FROM tasks WHERE project_id = $1 AND id = $2 RETURNING id, title, status',
      [projectId, taskId]
    );
    if (taskRes.rowCount === 0) {
      throw new AppError('Task not found in this project', 404, 'TASK_NOT_FOUND');
    }
    const deleted = taskRes.rows[0];

    // Re-compact remaining tasks in that column
    const remaining = await client.query(
      `SELECT id FROM tasks
       WHERE project_id = $1 AND status = $2
       ORDER BY position ASC, id ASC`,
      [projectId, deleted.status]
    );
    for (let i = 0; i < remaining.rows.length; i += 1) {
      await client.query('UPDATE tasks SET position = $1 WHERE id = $2', [
        i,
        remaining.rows[i].id,
      ]);
    }

    await client.query('UPDATE projects SET updated_at = NOW() WHERE id = $1', [projectId]);

    await logActivity(
      {
        projectId,
        userId: user.id,
        action: 'task.deleted',
        details: `${user.name} deleted task "${deleted.title}"`,
      },
      client
    );

    return { id: deleted.id };
  });
}

module.exports = {
  listTasks,
  getTask,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
};
