const db = require('../database');
const { fail, sendDbError } = require('../helpers');

const PAGE_SIZE = 20;

// Wraps the work of a route: sends what it returns as JSON and turns errors
// into a response. "action" completes the sentence "Could not ...".
function route(action, work) {
  return async (req, res) => {
    try {
      const result = await work(req, res);
      if (!res.headersSent) res.status(200).json(result ?? { ok: true });
    } catch (error) {
      sendDbError(res, error, `Could not ${action}.`);
    }
  };
}

// Runs "SELECT ... " with a page of rows and the number of all rows. Use named
// parameters: $[search]
async function page(query, order, values, pageNumber) {
  const number = Math.max(1, Math.trunc(Number(pageNumber)) || 1);
  const rows = await db.any(
    `SELECT *, COUNT(*) OVER () AS total_rows FROM (${query}) q ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET $[offset]`,
    { ...values, offset: (number - 1) * PAGE_SIZE },
  );
  const total = rows.length ? Number(rows[0].total_rows) : 0;
  return { total, pageSize: PAGE_SIZE, rows: rows.map(({ total_rows, ...row }) => row) };
}

// The text a user typed, for LIKE. % and _ have no special meaning.
function like(text) {
  return `%${String(text || '').trim().replace(/[\\%_]/g, '\\$&')}%`;
}

function requiredText(value, name, max) {
  const text = String(value ?? '').trim();
  if (!text) fail(400, `${name} is required.`);
  if (text.length > max) fail(400, `${name} can have at most ${max} characters.`);
  return text;
}

function optionalText(value, name, max) {
  return String(value ?? '').trim() ? requiredText(value, name, max) : null;
}

// What an admin did, for the actions that are not saved anywhere else.
function logAdmin(req, action) {
  return db.none('INSERT INTO admin_log (username, action) VALUES ($1, $2)', [req.user.id, action.slice(0, 300)]);
}

module.exports = { route, page, like, requiredText, optionalText, logAdmin };
