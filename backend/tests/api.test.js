process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'integration-test-secret-key-12345';

const request = require('supertest');
const { createApp } = require('../src/app');
const { setupTestDb } = require('./testDb');

describe('Team Task Board API — Core Features & Business Rules', () => {
  let app;
  let ownerToken;
  let memberToken;
  let outsiderToken;
  let ownerUser;
  let memberUser;
  let outsiderUser;
  let projectId;
  let taskId;
  let memberCommentId;

  beforeAll(async () => {
    setupTestDb();
    app = createApp();

    // Register 3 users: owner, member, outsider
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Chetan Mhaske',
      email: 'chetan@example.com',
      password: 'Password123!',
    });
    expect(ownerRes.status).toBe(201);
    ownerToken = ownerRes.body.data.token;
    ownerUser = ownerRes.body.data.user;

    const memberRes = await request(app).post('/api/auth/register').send({
      name: 'Priya Sharma',
      email: 'priya@example.com',
      password: 'Password123!',
    });
    expect(memberRes.status).toBe(201);
    memberToken = memberRes.body.data.token;
    memberUser = memberRes.body.data.user;

    const outsiderRes = await request(app).post('/api/auth/register').send({
      name: 'Rohan Verma',
      email: 'rohan@example.com',
      password: 'Password123!',
    });
    expect(outsiderRes.status).toBe(201);
    outsiderToken = outsiderRes.body.data.token;
    outsiderUser = outsiderRes.body.data.user;
  });

  test('health endpoint returns consistent success JSON format', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  test('rejects duplicate email registration with 409', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: 'chetan@example.com',
      password: 'Password123!',
    });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('validates login credentials and returns 401 on wrong password', async () => {
    const bad = await request(app).post('/api/auth/login').send({
      email: 'chetan@example.com',
      password: 'WrongPassword!',
    });
    expect(bad.status).toBe(401);

    const good = await request(app).post('/api/auth/login').send({
      email: 'chetan@example.com',
      password: 'Password123!',
    });
    expect(good.status).toBe(200);
    expect(good.body.data.token).toBeTruthy();
  });

  test('protected endpoints reject unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('owner can create a project and appears in My Projects', async () => {
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Sprint Board', description: 'Main Kanban workspace' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.project.role).toBe('owner');
    projectId = createRes.body.data.project.id;

    const listRes = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.projects).toHaveLength(1);
    expect(listRes.body.data.projects[0].id).toBe(projectId);
  });

  test('non-member cannot view or modify project endpoints (403)', async () => {
    const getRes = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(getRes.status).toBe(403);

    const tasksRes = await request(app)
      .get(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(tasksRes.status).toBe(403);

    const createTaskRes = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ title: 'Unauthorized task' });
    expect(createTaskRes.status).toBe(403);
  });

  test('owner can invite a registered user, rejects unregistered or duplicate', async () => {
    const missingRes = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'nobody@example.com' });
    expect(missingRes.status).toBe(404);

    const inviteRes = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'priya@example.com' });
    expect(inviteRes.status).toBe(201);
    expect(inviteRes.body.data.member.role).toBe('member');

    const dupRes = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'priya@example.com' });
    expect(dupRes.status).toBe(409);
  });

  test('task cannot be assigned to a non-member (400)', async () => {
    const res = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Setup API',
        status: 'todo',
        priority: 'high',
        assigneeId: outsiderUser.id,
        labels: ['backend'],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ASSIGNEE');
  });

  test('member can create, filter, update, and move tasks', async () => {
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        title: 'Setup API',
        description: 'Build Express routes and controllers',
        status: 'todo',
        priority: 'high',
        assigneeId: memberUser.id,
        dueDate: '2026-12-10',
        labels: ['Backend', 'API'],
      });
    expect(createRes.status).toBe(201);
    taskId = createRes.body.data.task.id;
    expect(createRes.body.data.task.labels).toEqual(['backend', 'api']);

    // Filter by assignee + priority + label
    const filterRes = await request(app)
      .get(`/api/projects/${projectId}/tasks`)
      .query({ assigneeId: memberUser.id, priority: 'high', label: 'backend' })
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data.tasks).toHaveLength(1);

    // Move task to Done
    const moveRes = await request(app)
      .patch(`/api/projects/${projectId}/tasks/${taskId}/move`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'done', position: 0 });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.data.task.status).toBe('done');
  });

  test('users can only edit or delete their own comments (403)', async () => {
    const addRes = await request(app)
      .post(`/api/projects/${projectId}/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ body: 'Initial API routes look clean!' });
    expect(addRes.status).toBe(201);
    memberCommentId = addRes.body.data.comment.id;

    // Owner cannot edit member's comment
    const forbiddenEdit = await request(app)
      .patch(`/api/projects/${projectId}/tasks/${taskId}/comments/${memberCommentId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'Trying to overwrite' });
    expect(forbiddenEdit.status).toBe(403);

    // Owner cannot delete member's comment
    const forbiddenDelete = await request(app)
      .delete(`/api/projects/${projectId}/tasks/${taskId}/comments/${memberCommentId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(forbiddenDelete.status).toBe(403);

    // Member CAN edit their own comment
    const editRes = await request(app)
      .patch(`/api/projects/${projectId}/tasks/${taskId}/comments/${memberCommentId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ body: 'Updated comment text' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.comment.body).toBe('Updated comment text');
  });

  test('activity log records project, member, task, move, and comment actions', async () => {
    const res = await request(app)
      .get(`/api/projects/${projectId}/activity`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(200);
    const actions = res.body.data.logs.map((l) => l.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'project.created',
        'member.added',
        'task.created',
        'task.moved',
        'comment.created',
        'comment.updated',
      ])
    );
    const moveLog = res.body.data.logs.find((l) => l.action === 'task.moved');
    expect(moveLog.details).toContain('moved "Setup API" to Done');
  });

  test('only owner can remove members or delete project; owner cannot be removed', async () => {
    // Member cannot remove anyone
    const memberTryRemove = await request(app)
      .delete(`/api/projects/${projectId}/members/${ownerUser.id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(memberTryRemove.status).toBe(403);

    // Owner cannot remove themselves
    const ownerSelfRemove = await request(app)
      .delete(`/api/projects/${projectId}/members/${ownerUser.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerSelfRemove.status).toBe(400);
    expect(ownerSelfRemove.body.error.code).toBe('CANNOT_REMOVE_OWNER');

    // Member cannot delete project
    const memberTryDelete = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(memberTryDelete.status).toBe(403);

    // Owner can remove member and member loses access (tasks unassigned)
    const removeRes = await request(app)
      .delete(`/api/projects/${projectId}/members/${memberUser.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(removeRes.status).toBe(200);

    const taskAfterRemoval = await request(app)
      .get(`/api/projects/${projectId}/tasks/${taskId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(taskAfterRemoval.body.data.task.assigneeId).toBeNull();

    const lostAccess = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(lostAccess.status).toBe(403);

    // Owner can delete project
    const deleteRes = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(deleteRes.status).toBe(200);
  });

  test('returns 400 validation errors with field details for invalid payloads', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
  });
});
