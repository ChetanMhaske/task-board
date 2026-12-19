const { env, validateEnv } = require('./config/env');
const { getPool } = require('./config/db');
const { createApp } = require('./app');

async function start() {
  validateEnv();

  // Verify database connectivity before accepting traffic
  const pool = getPool();
  await pool.query('SELECT 1');
  console.log('Connected to PostgreSQL successfully.');

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Task Board API listening on http://localhost:${env.port}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down gracefully...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
