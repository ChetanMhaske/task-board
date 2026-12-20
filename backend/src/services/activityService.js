const { query } = require('../config/db');

/**
 * Writes an audit entry to activity_logs. Accepts an optional pg client
 * so it can participate in the caller's database transaction.
 */
async function logActivity({ projectId, userId, action, details }, client = null) {
  const executor = client || { query };
  const res = await executor.query(
    `INSERT INTO activity_logs (project_id, user_id, action, details)
     VALUES ($1, $2, $3, $4)
     RETURNING id, project_id, user_id, action, details, created_at`,
    [projectId, userId, action, details]
  );
  return res.rows[0];
}

async function listProjectActivity(projectId, { limit = 50, offset = 0 } = {}) {
  const res = await query(
    `SELECT
       a.id,
       a.project_id,
       a.user_id,
       a.action,
       a.details,
       a.created_at,
       u.name AS actor_name,
       u.email AS actor_email
     FROM activity_logs a
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.project_id = $1
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $2 OFFSET $3`,
    [projectId, limit, offset]
  );

  const countRes = await query(
    'SELECT COUNT(*)::int AS total FROM activity_logs WHERE project_id = $1',
    [projectId]
  );

  return {
    logs: res.rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      userId: row.user_id,
      action: row.action,
      details: row.details,
      createdAt: row.created_at,
      actor: row.user_id
        ? { id: row.user_id, name: row.actor_name, email: row.actor_email }
        : null,
    })),
    total: Number(countRes.rows[0].total),
  };
}

module.exports = { logActivity, listProjectActivity };
