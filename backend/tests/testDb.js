const fs = require('fs');
const path = require('path');
const { newDb } = require('pg-mem');
const { setPool } = require('../src/config/db');

function setupTestDb() {
  const db = newDb({ autoCreateForeignKeyIndices: true });

  // Register NOW() if needed — pg-mem supports it by default, but ensure compatibility
  const schemaPath = path.resolve(__dirname, '../database/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.public.none(schemaSql);

  const pgAdapter = db.adapters.createPg();
  const pool = new pgAdapter.Pool();
  setPool(pool);

  return { db, pool };
}

module.exports = { setupTestDb };
