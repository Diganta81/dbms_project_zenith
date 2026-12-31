const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createDatabase, dropDatabase } = require('./helpers/server');

process.env.LOCK_SAMPLE_LOGINS = 'true';
const files = fs.readdirSync(path.join(__dirname, '../migrations')).filter((file) => file.endsWith('.sql')).sort();
let db;
let migrate;

before(async () => {
  db = await createDatabase();
  migrate = require('../migrate');
});
after(dropDatabase);

const applied = () => db.map('SELECT name FROM schema_migration ORDER BY name', [], (row) => row.name);

test('an empty database gets all tables and products', async () => {
  await migrate();
  assert.deepEqual(await applied(), files);
  const { products } = await db.one('SELECT COUNT(*)::int AS products FROM product');
  assert.ok(products > 1000);
});

test('LOCK_SAMPLE_LOGINS removes the public passwords', async () => {
  const { open } = await db.one(`SELECT (SELECT COUNT(*) FROM shop WHERE hash_password IS NOT NULL)
    + (SELECT COUNT(*) FROM customer WHERE hash_password IS NOT NULL) AS open`);
  assert.equal(Number(open), 0);
});

test('running it again changes nothing', async () => {
  await db.none("INSERT INTO upload (name, data) VALUES ('keep.png', 'x')");
  await migrate();
  assert.deepEqual(await applied(), files);
  assert.ok(await db.oneOrNone("SELECT 1 FROM upload WHERE name = 'keep.png'"));
});

test('a database from before schema_migration only gets the new files', async () => {
  await db.multi(`DROP TABLE schema_migration, upload, product_watch, notification, product_embedding;
    DROP FUNCTION notify_order_status, notify_refund, notify_watchers CASCADE;
    DROP PROCEDURE remind_cart`);
  await migrate();
  assert.deepEqual(await applied(), files);
  assert.ok(await db.one("SELECT to_regclass('upload') AS name"));
});
