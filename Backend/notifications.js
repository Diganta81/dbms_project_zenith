// Notifications of a customer. Triggers in the database write them, see
// migrations/008_notifications.sql.
const express = require('express');
const db = require('./database');
const { requireCustomer } = require('./auth');
const { fail, sendDbError } = require('./helpers');

const router = express.Router();

const send = (text, work) => async (req, res) => {
  try {
    res.status(200).json(await work(req));
  } catch (error) {
    sendDbError(res, error, text);
  }
};

router.get('/notifications', requireCustomer, send('Error loading the notifications.', async (req) => {
  await db.none('CALL remind_cart($1)', [req.user.id]);
  const { unread } = await db.one(
    'SELECT COUNT(*)::int AS unread FROM notification WHERE customer_phone=$1 AND read_at IS NULL', [req.user.id]);
  const items = await db.any(`SELECT id, kind, text, product_id, shop_license, created_at, read_at
    FROM notification WHERE customer_phone=$1 ORDER BY id DESC LIMIT 20`, [req.user.id]);
  return { unread, items };
}));

// up_to is the newest one the customer has seen, so later ones stay unread.
router.post('/notifications/read', requireCustomer, send('Error saving the notifications.', async (req) => {
  await db.none(`UPDATE notification SET read_at = CURRENT_TIMESTAMP
    WHERE customer_phone=$1 AND id <= $2 AND read_at IS NULL`, [req.user.id, Number(req.body.up_to) || 0]);
  return { unread: 0 };
}));

router.get('/watch', requireCustomer, send('Error loading the product.', async (req) => {
  const { product_id, shop_license } = req.query;
  const row = await db.oneOrNone('SELECT 1 FROM product_watch WHERE customer_phone=$1 AND product_id=$2 AND shop_license=$3',
    [req.user.id, String(product_id), String(shop_license)]);
  return { watching: Boolean(row) };
}));

router.post('/watch', requireCustomer, send('Error saving your choice.', async (req) => {
  const { product_id, shop_license, watching } = req.body;
  const values = [req.user.id, String(product_id), String(shop_license)];
  if (!watching) {
    await db.none('DELETE FROM product_watch WHERE customer_phone=$1 AND product_id=$2 AND shop_license=$3', values);
    return { watching: false };
  }
  if (!(await db.oneOrNone('SELECT 1 FROM discount WHERE product_id=$2 AND shop_license=$3', values))) {
    fail(404, 'Product not found.');
  }
  await db.none('INSERT INTO product_watch VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', values);
  return { watching: true };
}));

module.exports = router;
