const { Pool } = require('pg');
const { env } = require('./env');

let poolInstance = null;

function createPool() {
  return new Pool({
    connectionString: env.databaseUrl,
    ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
  });
}

function getPool() {
  if (!poolInstance) {
    poolInstance = createPool();
    poolInstance.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error:', err);
    });
  }
  return poolInstance;
}

/**
 * Allows tests to inject a custom pool (e.g., backed by pg-mem).
 */
function setPool(customPool) {
  poolInstance = customPool;
}

async function query(text, params = []) {
  return getPool().query(text, params);
}

async function withTransaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  getPool,
  setPool,
  query,
  withTransaction,
};
