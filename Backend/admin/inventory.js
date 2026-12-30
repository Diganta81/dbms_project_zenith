const express = require('express');
const db = require('../database');
const { fail, isCount } = require('../helpers');
const { route, page, like, optionalText } = require('./route');

const router = express.Router();
const REASONS = ['restock', 'damaged', 'correction'];

// One row per product, or per variant when a product has them.
router.get('/inventory', route('load the stock', (req) => {
  const { search, stock } = req.query;
  const filters = ['(p.product_name ILIKE $[search] OR p.brand_name ILIKE $[search] OR p.id = $[exact])'];
  if (stock === 'low') filters.push('d.stock <= d.low_stock_limit AND d.availability');
  if (stock === 'out') filters.push('COALESCE(v.stock, d.stock) = 0');
  return page(`
    SELECT d.product_id, d.shop_license, s.name AS shop_name, p.product_name, p.image, v.id AS variant_id, v.name AS variant_name,
      COALESCE(v.stock, d.stock) AS stock, d.stock AS total_stock, d.low_stock_limit, d.availability
    FROM discount d JOIN product p ON p.id = d.product_id JOIN shop s ON s.license_no = d.shop_license
    LEFT JOIN product_variant v ON v.product_id = d.product_id AND v.shop_license = d.shop_license
    WHERE ${filters.join(' AND ')}`,
    'total_stock, length(product_id), product_id, shop_license, variant_id',
    { search: like(search), exact: String(search || '').trim() }, req.query.page);
}));

// change is positive for new items and negative for items that are gone.
router.post('/inventory/adjust', route('change the stock', (req) => {
  const { product_id, shop_license, variant_id, reason } = req.body;
  const change = Number(req.body.change);
  if (!Number.isInteger(change) || change === 0 || Math.abs(change) > 1000000) fail(400, 'Enter how many items to add or remove.');
  if (!REASONS.includes(reason)) fail(400, 'Choose a reason.');
  return db.none('CALL change_stock($1, $2, $3, $4, $5, $6, $7)',
    [String(product_id), String(shop_license), variant_id ?? null, change, reason, optionalText(req.body.note, 'The note', 200), req.user.id]);
}));

router.post('/inventory/limit', route('save the limit', async (req) => {
  const { product_id, shop_license, low_stock_limit } = req.body;
  if (!isCount(low_stock_limit)) fail(400, 'The limit must be a whole number.');
  await db.none('UPDATE discount SET low_stock_limit=$3 WHERE product_id=$1 AND shop_license=$2',
    [String(product_id), String(shop_license), Number(low_stock_limit)]);
}));

// All changes, or those of one product.
router.get('/inventory/history', route('load the history', (req) => {
  const { product_id, shop_license, reason } = req.query;
  const filters = ['true'];
  if (product_id) filters.push('m.product_id = $[product_id] AND m.shop_license = $[shop_license]');
  if (reason) filters.push('m.reason = $[reason]');
  return page(`
    SELECT m.*, p.product_name, s.name AS shop_name FROM stock_movement m
    JOIN product p ON p.id = m.product_id JOIN shop s ON s.license_no = m.shop_license
    WHERE ${filters.join(' AND ')}`, 'id DESC', { product_id, shop_license, reason }, req.query.page);
}));

module.exports = router;
