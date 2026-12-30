const express = require('express');
const db = require('../database');
const { fail } = require('../helpers');
const { route, page, like, requiredText, optionalText } = require('./route');

const router = express.Router();
const orderId = (req) => Number(req.params.id) || 0;

router.get('/orders', route('load the orders', (req) => {
  const { search, status } = req.query;
  const filters = ["(c.name ILIKE $[search] OR o.customer_phone LIKE $[search] OR o.id::text = $[exact])"];
  if (status === 'cancel_requested') {
    filters.push("o.cancel_requested IS NOT NULL AND o.status IN ('pending', 'confirmed')");
  } else if (status) filters.push('o.status = $[status]');
  return page(`
    SELECT o.id, o.time, o.total, o.refunded, o.status, o.cancel_requested, o.customer_phone, c.name AS customer_name,
      co.name AS courier, p.transaction_status AS payment,
      (SELECT SUM(quantity) FROM order_item WHERE order_id = o.id)::int AS items
    FROM order_revenue o
    JOIN customer c ON c.phone_number = o.customer_phone
    LEFT JOIN courier co ON co.id = o.courier_id
    LEFT JOIN payment p ON p.payment_id = o.payment_id
    WHERE ${filters.join(' AND ')}`,
    'time DESC, id DESC', { search: like(search), exact: String(search || '').trim().replace(/^#/, ''), status }, req.query.page);
}));

router.get('/orders/:id', route('load the order', async (req) => {
  const order = await db.oneOrNone(`
    SELECT o.*, c.name AS customer_name, c.e_mail, co.name AS courier
    FROM order_revenue o JOIN customer c ON c.phone_number = o.customer_phone
    LEFT JOIN courier co ON co.id = o.courier_id WHERE o.id=$1`, [orderId(req)]);
  if (!order) fail(404, 'Order not found.');
  const [items, log, refunds, payment] = await Promise.all([
    db.any(`SELECT i.*, p.product_name, p.image, s.name AS shop_name FROM order_item i
      JOIN product p ON p.id = i.product_id JOIN shop s ON s.license_no = i.license WHERE i.order_id=$1 ORDER BY i.id`, [order.id]),
    db.any('SELECT id, status, note, changed_by, time FROM order_status_log WHERE order_id=$1 ORDER BY id', [order.id]),
    db.any('SELECT id, amount, reason, refunded_by, time FROM refund WHERE order_id=$1 ORDER BY id', [order.id]),
    db.oneOrNone('SELECT payment_id, amount, time, transaction_status FROM payment WHERE payment_id=$1', [order.payment_id]),
  ]);
  return { ...order, items, log, refunds, payment };
}));

// The rules for these are in the SQL procedures, see migrations/006_admin_dashboard.sql.
router.post('/orders/:id/status', route('change the status', (req) =>
  db.none('CALL set_order_status($1, $2, $3, $4)',
    [orderId(req), String(req.body.status), optionalText(req.body.note, 'The note', 200), req.user.id])));

router.post('/orders/:id/cancel', route('cancel the order', (req) =>
  db.none('CALL cancel_order($1, $2, $3)', [orderId(req), requiredText(req.body.reason, 'The reason', 200), req.user.id])));

router.post('/orders/:id/refund', route('refund the order', (req) => {
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount)) fail(400, 'The amount must be a whole number.');
  return db.none('CALL refund_order($1, $2, $3, $4, $5)',
    [orderId(req), amount, requiredText(req.body.reason, 'The reason', 200), req.body.returned === true, req.user.id]);
}));

router.post('/orders/:id/keep', route('decline the request', async (req) => {
  await db.none('UPDATE orders SET cancel_requested=NULL WHERE id=$1', [orderId(req)]);
}));

router.post('/orders/:id/courier', route('assign the courier', async (req) => {
  const courier = await db.oneOrNone('SELECT id FROM courier WHERE id=$1 AND active', [Number(req.body.courier_id) || 0]);
  if (!courier) fail(400, 'Choose a courier.');
  const { rowCount } = await db.result(
    "UPDATE orders SET courier_id=$2, tracking_number=$3 WHERE id=$1 AND status IN ('pending', 'confirmed', 'shipped')",
    [orderId(req), courier.id, optionalText(req.body.tracking_number, 'The tracking number', 100)]);
  if (!rowCount) fail(400, 'The courier of this order can no longer be changed.');
}));

router.get('/couriers', route('load the couriers', () => db.any(`
  SELECT c.*, (SELECT COUNT(*) FROM orders WHERE courier_id = c.id AND status = 'shipped')::int AS on_the_way
  FROM courier c ORDER BY active DESC, name`)));

const courierValues = (body) => [requiredText(body.name, 'The name', 100), optionalText(body.phone_number, 'The phone number', 20)];

router.post('/couriers', route('add the courier', (req) =>
  db.one('INSERT INTO courier (name, phone_number) VALUES ($1, $2) RETURNING id', courierValues(req.body))));

router.post('/couriers/:id', route('save the courier', async (req) => {
  const { rowCount } = await db.result('UPDATE courier SET name=$1, phone_number=$2, active=$3 WHERE id=$4',
    [...courierValues(req.body), req.body.active !== false, Number(req.params.id) || 0]);
  if (!rowCount) fail(404, 'Courier not found.');
}));

module.exports = router;
