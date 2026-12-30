// Loaded before a script to use the Neon database instead of the local one:
//   node -r ./use_neon.js index.js
// The address is in ../.env.local, which "neon env pull" writes.
const path = require('path');

const file = process.env.NEON_ENV_FILE || path.join(__dirname, '..', '.env.local');
require('dotenv').config({ path: file, override: true });

// Never continue with the local database by accident.
if (!process.env.DATABASE_URL) {
  throw new Error(`No DATABASE_URL in ${file}. Run "neon env pull" in the main folder first.`);
}
console.log(`Using Neon: ${new URL(process.env.DATABASE_URL).host}`);
