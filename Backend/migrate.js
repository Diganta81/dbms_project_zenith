// Creates or updates the database: npm run migrate
//
// - An empty database gets zenith_final.sql.
// - After that, only the files in migrations/ that did not run yet are run. The
//   table schema_migration remembers which ones did.
//
// Everything runs in one transaction, so a mistake changes nothing. A new
// migration must not contain BEGIN or COMMIT.
const fs = require('fs');
const path = require('path');

// Neon: changes to the tables need the direct address, not the pooled one.
if (require.main === module && process.env.DATABASE_URL_UNPOOLED) {
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
}
const db = require('./database');

const FOLDER = path.join(__dirname, 'migrations');
// The files up to this one are older than schema_migration.
const LAST_OLD_FILE = '006_admin_dashboard.sql';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');

async function migrate(t) {
  // Two servers that start together must not do this at the same time.
  await t.any("SELECT pg_advisory_xact_lock(hashtext('zenith migrate'))");
  const files = fs.readdirSync(FOLDER).filter((file) => file.endsWith('.sql')).sort();
  const save = (names) => Promise.all(names.map((name) =>
    t.none('INSERT INTO schema_migration (name) VALUES ($1)', [name])));

  const { tracked, current, tables } = await t.one(`SELECT
    to_regclass('public.schema_migration') IS NOT NULL AS tracked,
    to_regclass('public.orders') IS NOT NULL AS current,
    (SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public')::int AS tables`);

  if (!tracked) {
    if (tables && !current) {
      throw new Error(`This database is from before ${LAST_OLD_FILE}. Follow "Older database" in Backend/README.md first.`);
    }
    await t.none(`CREATE TABLE schema_migration (
      name varchar(200) PRIMARY KEY, applied_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    if (tables) {
      await save(files.filter((file) => file <= LAST_OLD_FILE));
    } else {
      console.log('Empty database: loading zenith_final.sql');
      await t.multi(read(path.join(__dirname, 'zenith_final.sql')));
      await save(files);
      // The accounts in zenith_final.sql are public, so nobody may log in with
      // them on a hosted database.
      if (process.env.DATABASE_URL || process.env.LOCK_SAMPLE_LOGINS === 'true') {
        await t.none('UPDATE shop SET hash_password = NULL');
        await t.none('UPDATE customer SET hash_password = NULL');
        console.log('The logins of the sample shops and customers are locked.');
      }
    }
  }

  const done = await t.map('SELECT name FROM schema_migration', [], (row) => row.name);
  for (const file of files.filter((name) => !done.includes(name))) {
    console.log(`Running ${file}`);
    await t.multi(read(path.join(FOLDER, file)));
    await save([file]);
  }
}

if (require.main === module) {
  db.tx(migrate)
    .then(() => console.log('The database is up to date.'))
    .catch((error) => {
      console.error('The database was not changed.', error.message);
      process.exitCode = 1;
    })
    .finally(() => db.$pool.end());
}

module.exports = () => db.tx(migrate);
