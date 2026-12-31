// Starts the API with its own new database, so tests never touch real data.
// Needs the PostgreSQL settings from .env (DB_USER, DB_PASSWORD, ...).
const crypto = require('crypto');

process.env.DATABASE_URL = ''; // never a hosted database
process.env.DATABASE_URL_UNPOOLED = '';
process.env.GEMINI_API_KEY = ''; // tests must not use up the free limit
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
const config = require('../../config');
const pg = require('pg');

const name = `zenith_test_${crypto.randomBytes(6).toString('hex')}`;

async function onServer(sql) {
  const client = new pg.Client({ ...config, database: 'postgres' });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

// Creates the empty database. Everything that is required after this uses it.
async function createDatabase() {
  await onServer(`CREATE DATABASE ${name}`);
  config.database = name;
  return require('../../database');
}

async function dropDatabase() {
  await require('../../database').$pool.end();
  await onServer(`DROP DATABASE ${name} WITH (FORCE)`);
}

// Returns { db, call, stop }. call(method, path, { token, body }) gives
// { status, data }.
async function startServer() {
  const db = await createDatabase();
  try {
    await require('../../migrate')();
    const server = require('../../index').listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const url = `http://127.0.0.1:${server.address().port}`;

    async function call(method, path, { token, body } = {}) {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const isForm = body instanceof FormData;
      if (body && !isForm) headers['Content-Type'] = 'application/json';
      const response = await fetch(url + path, {
        method, headers, body: isForm || !body ? body : JSON.stringify(body),
      });
      const isJson = (response.headers.get('content-type') || '').includes('json');
      return {
        status: response.status,
        type: response.headers.get('content-type'),
        data: isJson ? await response.json() : await response.text(),
      };
    }

    async function stop() {
      server.closeAllConnections();
      server.close();
      await dropDatabase();
    }

    return { db, call, stop };
  } catch (error) {
    await dropDatabase();
    throw error;
  }
}

module.exports = { createDatabase, dropDatabase, startServer };
