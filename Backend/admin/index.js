// All routes of the admin dashboard. They start with /admin.
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database');
const { createToken, requireAdmin } = require('../auth');
const { fail } = require('../helpers');
const { loginLimit } = require('../login_limit');
const { route } = require('./route');

const router = express.Router();

router.post('/login', loginLimit('username'), route('log in', async (req) => {
  const { username, password } = req.body;
  const admin = await db.oneOrNone('SELECT username, hash_password FROM admin WHERE username=$1', [String(username ?? '')]);
  if (!password || !admin || !(await bcrypt.compare(String(password), admin.hash_password))) {
    fail(401, 'Wrong username or password.');
  }
  await db.none("INSERT INTO admin_log (username, action) VALUES ($1, 'login')", [admin.username]);
  return { token: createToken('admin', admin.username), user: { username: admin.username } };
}));

router.use(requireAdmin);

// Numbers next to the menu.
router.get('/alerts', route('load the notifications', () => db.one(`
  SELECT
    (SELECT COUNT(*) FROM orders WHERE status = 'pending')::int AS pending_orders,
    (SELECT COUNT(*) FROM orders WHERE status IN ('pending', 'confirmed') AND cancel_requested IS NOT NULL)::int AS cancel_requests,
    (SELECT COUNT(*) FROM discount WHERE availability AND stock <= low_stock_limit)::int AS low_stock`)));

router.get('/shops', route('load the shops', () =>
  db.any('SELECT license_no, name FROM shop ORDER BY name, license_no')));

router.use(require('./analytics'));
router.use(require('./products'));
router.use(require('./product_files'));
router.use(require('./catalog'));
router.use(require('./orders'));
router.use(require('./inventory'));
router.use(require('./customers'));

module.exports = router;
