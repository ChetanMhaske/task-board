const bcrypt = require('bcryptjs');
const { withTransaction, query } = require('../config/db');

const DEMO_PASSWORD = 'Password123!';

async function seed() {
  const existing = await query('SELECT id FROM users WHERE email = $1', ['chetan@example.com']);
  if (existing.rowCount > 0) {
    console.log('Seed data already present. Skipping.');
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await withTransaction(async (client) => {
    const users = [
      { name: 'Chetan Mhaske', email: 'chetan@example.com' },
      { name: 'Priya Sharma', email: 'priya@example.com' },
      { name: 'Arjun Patel', email: 'arjun@example.com' },
    ];

    const userIds = {};
    for (const user of users) {
      const res = await client.query(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
        [user.name, user.email, passwordHash]
      );
      userIds[user.email] = res.rows[0].id;
    }

    const ownerId = userIds['chetan@example.com'];
    const priyaId = userIds['priya@example.com'];
    const arjunId = userIds['arjun@example.com'];

    const projectRes = await client.query(
      'INSERT INTO projects (owner_id, name, description) VALUES ($1, $2, $3) RETURNING id',
      [
        ownerId,
        'LeapLooms Web Platform',
        'Sprint planning and delivery tracking for the customer portal and backend APIs.',
      ]
    );
    const projectId = projectRes.rows[0].id;

    await client.query(
      `INSERT INTO project_members (project_id, user_id, role)
       VALUES ($1, $2, 'owner'), ($1, $3, 'member'), ($1, $4, 'member')`,
      [projectId, ownerId, priyaId, arjunId]
    );

    const today = new Date();
    const offsetDate = (days) => {
      const d = new Date(today);
      d.setDate(d.getDate() + days);
      return d.toISOString().slice(0, 10);
    };

    const sampleTasks = [
      {
        title: 'Design responsive dashboard layout',
        description: 'Finalize mobile and desktop wireframes for the project list and Kanban columns.',
        status: 'todo',
        priority: 'high',
        assigneeId: priyaId,
        dueDate: offsetDate(3),
        labels: ['ui', 'design'],
        position: 0,
      },
      {
        title: 'Add email invitation preview',
        description: 'Show member role and account validation feedback before adding someone to a project.',
        status: 'todo',
        priority: 'low',
        assigneeId: null,
        dueDate: offsetDate(7),
        labels: ['frontend', 'enhancement'],
        position: 1,
      },
      {
        title: 'Implement overdue task highlighting',
        description: 'Flag incomplete tasks past their due date in both card view and task details modal.',
        status: 'in_progress',
        priority: 'medium',
        assigneeId: arjunId,
        dueDate: offsetDate(-2),
        labels: ['frontend', 'bug'],
        position: 0,
      },
      {
        title: 'Write API integration tests',
        description: 'Cover auth, RBAC membership checks, owner-only actions, and comment ownership.',
        status: 'in_review',
        priority: 'high',
        assigneeId: ownerId,
        dueDate: offsetDate(1),
        labels: ['backend', 'testing'],
        position: 0,
      },
      {
        title: 'Setup PostgreSQL schema & API',
        description: 'Create tables, constraints, indexes, and REST endpoints for projects and tasks.',
        status: 'done',
        priority: 'high',
        assigneeId: ownerId,
        dueDate: offsetDate(-4),
        labels: ['backend', 'database'],
        position: 0,
      },
    ];

    const createdTaskIds = [];
    for (const task of sampleTasks) {
      const res = await client.query(
        `INSERT INTO tasks
          (project_id, title, description, status, priority, assignee_id, created_by, due_date, labels, position)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [
          projectId,
          task.title,
          task.description,
          task.status,
          task.priority,
          task.assigneeId,
          ownerId,
          task.dueDate,
          task.labels,
          task.position,
        ]
      );
      createdTaskIds.push(res.rows[0].id);
    }

    await client.query(
      'INSERT INTO comments (task_id, user_id, body) VALUES ($1, $2, $3), ($1, $4, $5)',
      [
        createdTaskIds[3],
        priyaId,
        'Make sure we test assigning a task to a non-member returns 400.',
        ownerId,
        'Good catch! Added a dedicated test case for cross-project assignment rejection.',
      ]
    );

    const logs = [
      [ownerId, 'project.created', 'Chetan Mhaske created project "LeapLooms Web Platform"'],
      [ownerId, 'member.added', 'Chetan Mhaske invited Priya Sharma (priya@example.com)'],
      [ownerId, 'member.added', 'Chetan Mhaske invited Arjun Patel (arjun@example.com)'],
      [ownerId, 'task.moved', 'Chetan Mhaske moved "Setup PostgreSQL schema & API" to Done'],
      [ownerId, 'comment.created', 'Chetan Mhaske commented on "Write API integration tests"'],
    ];

    for (const [userId, action, details] of logs) {
      await client.query(
        'INSERT INTO activity_logs (project_id, user_id, action, details) VALUES ($1, $2, $3, $4)',
        [projectId, userId, action, details]
      );
    }
  });

  console.log('Seed completed! Demo accounts (password: Password123!):');
  console.log('  - chetan@example.com (owner)');
  console.log('  - priya@example.com (member)');
  console.log('  - arjun@example.com (member)');
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seed };
