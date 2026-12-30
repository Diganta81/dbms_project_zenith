// Creates an admin, or gives an existing admin a new password:
//   npm run create-admin -- <username>
// Asks for the password. Leave it empty to get a random one.
const crypto = require('crypto');
const readline = require('readline/promises');
const bcrypt = require('bcryptjs');
const db = require('./database');

async function main() {
  const username = process.argv[2];
  if (!username) throw new Error('Usage: npm run create-admin -- <username>');

  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  const typed = await terminal.question('Password (at least 8 characters, empty for a random one): ');
  terminal.close();
  if (typed && typed.length < 8) throw new Error('The password must have at least 8 characters.');
  const password = typed || crypto.randomBytes(12).toString('base64url');

  await db.none(
    `INSERT INTO admin (username, hash_password) VALUES ($1, $2)
     ON CONFLICT (username) DO UPDATE SET hash_password = EXCLUDED.hash_password`,
    [username, await bcrypt.hash(password, 12)],
  );
  console.log(`Admin "${username}" is ready.${typed ? '' : ` Password: ${password}`}`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.$pool.end());
