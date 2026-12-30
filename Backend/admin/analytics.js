const express = require('express');
const db = require('../database');
const { fail } = require('../helpers');
const { route } = require('./route');

const router = express.Router();

// Counts for the orders in a period. An order without a payment (copied from
// the old order list) counts as an order, but not as revenue.
const TOTALS = `
  SELECT COALESCE(SUM(revenue), 0) AS revenue, COUNT(*) FILTER (WHERE status NOT IN ('cancelled', 'returned'))::int AS orders,
    COALESCE(AVG(total) FILTER (WHERE payment_id IS NOT NULL AND status NOT IN ('cancelled', 'returned')), 0) AS average_order,
    COUNT(DISTINCT customer_phone) FILTER (WHERE status NOT IN ('cancelled', 'returned'))::int AS customers
  FROM order_revenue WHERE time >= $1 AND time < $2`;

// ?days=30, or days=all. Longer periods are shown per month.
router.get('/overview', route('load the numbers', async (req) => {
  const all = req.query.days === 'all';
  const days = Number(req.query.days || 30);
  if (!all && !(Number.isInteger(days) && days >= 1 && days <= 730)) fail(400, 'Choose a period.');

  // "until" is tomorrow, so today is included.
  const { from, until, before } = await db.one(all
    ? `SELECT COALESCE(MIN(time)::date, CURRENT_DATE)::text AS from, (CURRENT_DATE + 1)::text AS until, NULL AS before FROM orders`
    : `SELECT (CURRENT_DATE + 1 - $1::int)::text AS from, (CURRENT_DATE + 1)::text AS until, (CURRENT_DATE + 1 - 2 * $1::int)::text AS before`, [days]);
  const unit = all || days > 90 ? 'month' : 'day';

  const [totals, previous, sales, statuses, products, repeat, months] = await Promise.all([
    db.one(TOTALS, [from, until]),
    before ? db.one(TOTALS, [before, from]) : null,
    db.any(`
      SELECT to_char(bucket, 'YYYY-MM-DD') AS date, COALESCE(SUM(o.revenue), 0) AS revenue,
        COUNT(o.id) FILTER (WHERE o.status NOT IN ('cancelled', 'returned'))::int AS orders
      FROM generate_series(date_trunc($3, $1::timestamp), $2::timestamp - interval '1 day', ('1 ' || $3)::interval) bucket
      LEFT JOIN order_revenue o ON date_trunc($3, o.time) = bucket AND o.time >= $1::timestamp
      GROUP BY bucket ORDER BY bucket`, [from, until, unit]),
    db.any(`
      SELECT status, COUNT(*)::int AS orders FROM orders WHERE time >= $1 AND time < $2 GROUP BY status
      ORDER BY array_position(ARRAY['pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned'], status::text)`, [from, until]),
    db.any(`
      SELECT p.id AS product_id, p.product_name, p.image, SUM(i.quantity)::int AS sold, SUM(i.quantity * i.unit_price) AS sales
      FROM order_item i JOIN orders o ON o.id = i.order_id JOIN product p ON p.id = i.product_id
      WHERE o.time >= $1 AND o.time < $2 AND o.status NOT IN ('cancelled', 'returned')
      GROUP BY p.id ORDER BY sold DESC, sales DESC, p.id LIMIT 8`, [from, until]),
    db.one('SELECT COUNT(*) FILTER (WHERE orders >= 1)::int AS buyers, COUNT(*) FILTER (WHERE orders >= 2)::int AS returning FROM customer_summary'),
    // Of the customers of each month: how many had ordered in an earlier month?
    db.any(`
      WITH active AS (
        SELECT DISTINCT customer_phone, date_trunc('month', time) AS month FROM orders WHERE status NOT IN ('cancelled', 'returned')
      ), first AS (SELECT customer_phone, MIN(month) AS month FROM active GROUP BY customer_phone)
      SELECT to_char(m, 'YYYY-MM-DD') AS month, COUNT(a.customer_phone)::int AS customers,
        COUNT(a.customer_phone) FILTER (WHERE f.month < m)::int AS returning
      FROM generate_series(date_trunc('month', CURRENT_DATE) - interval '5 months', date_trunc('month', CURRENT_DATE), interval '1 month') m
      LEFT JOIN active a ON a.month = m LEFT JOIN first f ON f.customer_phone = a.customer_phone
      GROUP BY m ORDER BY m`),
  ]);
  const numbers = (row) => row && { ...row, revenue: Number(row.revenue), average_order: Math.round(Number(row.average_order)) };
  return {
    unit,
    totals: numbers(totals),
    previous: numbers(previous),
    sales: sales.map((row) => ({ ...row, revenue: Number(row.revenue) })),
    statuses,
    products: products.map((row) => ({ ...row, sales: Number(row.sales) })),
    retention: { ...repeat, months },
  };
}));

module.exports = router;
