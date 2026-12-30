const express = require('express');
const db = require('../database');
const { fail } = require('../helpers');
const { route, page, like, requiredText, logAdmin } = require('./route');

const router = express.Router();

// The segments are defined in the view customer_summary.
router.get('/customers', route('load the customers', async (req) => {
  const { search, segment } = req.query;
  const filters = ['(name ILIKE $[search] OR phone_number LIKE $[search] OR e_mail ILIKE $[search])'];
  if (segment === 'suspended') filters.push('suspended_at IS NOT NULL');
  else if (segment) filters.push('segment = $[segment]');
  const result = await page(`SELECT * FROM customer_summary WHERE ${filters.join(' AND ')}`,
    'spent DESC, name, phone_number', { search: like(search), segment }, req.query.page);
  const segments = await db.any('SELECT segment, COUNT(*)::int AS customers FROM customer_summary GROUP BY segment');
  return { ...result, segments };
}));

router.get('/customers/:phone', route('load the customer', async (req) => {
  const customer = await db.oneOrNone('SELECT * FROM customer_summary WHERE phone_number=$1', [req.params.phone]);
  if (!customer) fail(404, 'Customer not found.');
  const purchases = await db.any(`
    SELECT o.id, o.time, o.status, o.total, o.refunded,
      (SELECT string_agg(i.quantity || ' × ' || p.product_name || COALESCE(' (' || i.variant_name || ')', ''), E'\n' ORDER BY i.id)
       FROM order_item i JOIN product p ON p.id = i.product_id WHERE i.order_id = o.id) AS items
    FROM order_revenue o WHERE o.customer_phone=$1 ORDER BY o.time DESC, o.id DESC`, [req.params.phone]);
  return { ...customer, purchases };
}));

// A suspended customer is logged out and cannot log in.
router.post('/customers/:phone/suspend', route('suspend the customer', async (req) => {
  const { rowCount } = await db.result('UPDATE customer SET suspended_at=CURRENT_TIMESTAMP, suspended_reason=$2 WHERE phone_number=$1',
    [req.params.phone, requiredText(req.body.reason, 'The reason', 200)]);
  if (!rowCount) fail(404, 'Customer not found.');
  await logAdmin(req, `suspended customer ${req.params.phone}`);
}));

router.post('/customers/:phone/restore', route('restore the customer', async (req) => {
  const { rowCount } = await db.result('UPDATE customer SET suspended_at=NULL, suspended_reason=NULL WHERE phone_number=$1', [req.params.phone]);
  if (!rowCount) fail(404, 'Customer not found.');
  await logAdmin(req, `restored customer ${req.params.phone}`);
}));

module.exports = router;
