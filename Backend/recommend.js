// Product comparison and recommendations. Everything is worked out with SQL from
// the products and orders in the database.
const express = require('express');
const db = require('./database');
const { requireCustomer } = require('./auth');
const { sendDbError, LISTING_COLUMNS } = require('./helpers');

const router = express.Router();
const MAX_PRODUCTS = 12;

const send = (text, load) => async (req, res) => {
  try {
    res.status(200).json(await load(req));
  } catch (error) {
    sendDbError(res, error, text);
  }
};

const FOR_SALE = 'd.availability IS NOT FALSE AND d.stock > 0';

// A number to sort by from texts such as "Rs.1199".
const price = (column) => `NULLIF(regexp_replace(${column}, '\\D', '', 'g'), '')::numeric`;

// The specification is HTML with one part per row, such as Fabric: Cotton.
const specs = (table) => `(string_to_array(${table}.specification, 'index-rowKey'))[2:]`;

// Current data of the given products, in the same order. Products that no
// longer exist are left out.
function loadProducts(input) {
  const products = (Array.isArray(input) ? input : []).slice(0, MAX_PRODUCTS);
  return db.any(`
    SELECT ${LISTING_COLUMNS}, s.name AS shop_name, r.rating, r.review_count
    FROM unnest($1::text[], $2::text[]) WITH ORDINALITY AS wanted (product_id, shop_license, place)
    JOIN discount d ON d.product_id = wanted.product_id AND d.shop_license = wanted.shop_license
    JOIN product p ON p.id = d.product_id
    JOIN shop s ON s.license_no = d.shop_license
    CROSS JOIN LATERAL (
      SELECT ROUND(AVG(rating), 1)::float AS rating, COUNT(*)::int AS review_count
      FROM product_review WHERE product_id = d.product_id AND shop_license = d.shop_license) r
    ORDER BY wanted.place`,
  [products.map((item) => String(item?.product_id)), products.map((item) => String(item?.shop_license))]);
}

router.post('/product_list', send('Error loading the products.', (req) => loadProducts(req.body.products)));

// Products of the same subcategory. Those that share the most details come
// first, then the same brand, then the closest price.
router.get('/similar', send('Error loading similar products.', (req) => db.any(`
  SELECT * FROM (
    SELECT DISTINCT ON (p.id) ${LISTING_COLUMNS},
      (SELECT COUNT(*) FROM unnest(${specs('p')}) AS row WHERE row = ANY (${specs('this')})) AS same_details,
      (p.brand_name = this.brand_name) AS same_brand,
      ABS(${price('d.discounted_price')} - ${price('this.price')}) AS price_difference
    FROM product this
    JOIN product_category mine ON mine.product_id = this.id
    JOIN product_category pc ON pc.s_id = mine.s_id AND pc.product_id <> this.id
    JOIN product p ON p.id = pc.product_id
    JOIN discount d ON d.product_id = p.id
    WHERE this.id = $1 AND ${FOR_SALE}
    ORDER BY p.id, ${price('d.discounted_price')}
  ) AS candidates
  ORDER BY same_details DESC NULLS LAST, same_brand DESC NULLS LAST, price_difference, id
  LIMIT 8`, [String(req.query.product_id)])));

// Products that were in the same orders.
router.get('/bought_together', send('Error loading products bought together.', (req) => db.any(`
  SELECT ${LISTING_COLUMNS}, together.orders
  FROM (
    SELECT other.product_id, other.license, COUNT(DISTINCT other.order_id)::int AS orders
    FROM order_item this
    JOIN orders o ON o.id = this.order_id AND o.status <> 'cancelled'
    JOIN order_item other ON other.order_id = this.order_id AND other.product_id <> this.product_id
    WHERE this.product_id = $1
    GROUP BY other.product_id, other.license
  ) AS together
  JOIN discount d ON d.product_id = together.product_id AND d.shop_license = together.license
  JOIN product p ON p.id = d.product_id
  WHERE ${FOR_SALE}
  ORDER BY together.orders DESC, p.id
  LIMIT 4`, [String(req.query.product_id)])));

// From the subcategories this customer buys most, without what they already
// bought. At most 4 of each, so the list stays varied.
router.get('/recommended', requireCustomer, send('Error loading your recommendations.', (req) => db.any(`
  WITH bought AS (
    SELECT i.product_id, SUM(i.quantity) AS quantity
    FROM order_item i JOIN orders o ON o.id = i.order_id
    WHERE o.customer_phone = $1 AND o.status <> 'cancelled'
    GROUP BY i.product_id
  ), interest AS (
    SELECT pc.s_id, SUM(b.quantity) AS weight,
      array_agg(DISTINCT p.brand_name::text) AS brands
    FROM bought b
    JOIN product_category pc ON pc.product_id = b.product_id
    JOIN product p ON p.id = b.product_id
    GROUP BY pc.s_id
  ), candidates AS (
    SELECT DISTINCT ON (p.id) ${LISTING_COLUMNS}, i.weight, i.s_id,
      COALESCE(p.brand_name = ANY (i.brands), FALSE) AS known_brand,
      1 - ${price('d.discounted_price')} / NULLIF(${price('p.price')}, 0) AS saving
    FROM interest i
    JOIN product_category pc ON pc.s_id = i.s_id
    JOIN product p ON p.id = pc.product_id
    JOIN discount d ON d.product_id = p.id
    WHERE ${FOR_SALE} AND p.id NOT IN (SELECT product_id FROM bought)
    ORDER BY p.id, ${price('d.discounted_price')}
  )
  SELECT * FROM (
    SELECT *, ROW_NUMBER() OVER (
      PARTITION BY s_id ORDER BY known_brand DESC, saving DESC NULLS LAST, id) AS place
    FROM candidates
  ) AS ranked
  WHERE place <= 4
  ORDER BY weight DESC, s_id, place
  LIMIT 8`, [req.user.id])));

module.exports = { router, loadProducts };
