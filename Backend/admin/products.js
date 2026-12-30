const express = require('express');
const db = require('../database');
const { fail } = require('../helpers');
const { readImages, withImages, removeImages } = require('../images');
const { route, page, like, requiredText, logAdmin } = require('./route');
const { LISTING, createListing, updateListing } = require('./listings');

const router = express.Router();
const PRODUCT = '/products/:id/:license';

router.get('/products', route('load the products', (req) => {
  const { search, category, brand, shop, stock } = req.query;
  const filters = ['(p.product_name ILIKE $[search] OR p.brand_name ILIKE $[search] OR p.id = $[exact])'];
  if (category) filters.push('(c.sub_id = $[category] OR c.category = $[category])');
  if (brand) filters.push('p.brand_name = $[brand]');
  if (shop) filters.push('d.shop_license = $[shop]');
  if (stock === 'low') filters.push('d.stock <= d.low_stock_limit');
  if (stock === 'out') filters.push('d.stock = 0');
  return page(`${LISTING} WHERE ${filters.join(' AND ')}`,
    `${stock ? 'stock,' : ''} length(product_id) DESC, product_id DESC, shop_license`, // newest first
    { search: like(search), exact: String(search || '').trim(), category: Number(category) || 0, brand, shop },
    req.query.page);
}));

router.get(PRODUCT, route('load the product', async (req) => {
  const { id, license } = req.params;
  const product = await db.oneOrNone(`${LISTING} WHERE d.product_id=$1 AND d.shop_license=$2`, [id, license]);
  if (!product) fail(404, 'Product not found.');
  const { description } = await db.one('SELECT description FROM product WHERE id=$1', [id]);
  return {
    ...product,
    description,
    images: await db.any('SELECT id, image FROM product_image WHERE product_id=$1 ORDER BY id', [id]),
    variant_list: await db.any(
      'SELECT id, name, price_extra, stock FROM product_variant WHERE product_id=$1 AND shop_license=$2 ORDER BY id', [id, license]),
  };
}));

// The first image becomes the main image.
router.post('/products', readImages, route('add the product', (req) =>
  withImages(req.files, ([image, ...others]) => db.tx(async (t) => {
    const product_id = await createListing(t, { ...req.body, image }, req.user.id);
    for (const other of others) {
      await t.none('INSERT INTO product_image (product_id, image) VALUES ($1, $2)', [product_id, other]);
    }
    return { product_id };
  }))));

router.post(PRODUCT, route('save the product', (req) => {
  // Images have their own routes.
  const { image, ...values } = req.body;
  return db.tx((t) => updateListing(t, req.params.id, req.params.license, values, req.user.id));
}));

// Takes the product out of the shop. Its data is only deleted completely when
// no other shop, order or review still needs it.
router.delete(PRODUCT, route('delete the product', async (req) => {
  const { id, license } = req.params;
  const images = await db.tx(async (t) => {
    await t.none('DELETE FROM cart_product WHERE product_id=$1 AND license=$2', [id, license]);
    const { rowCount } = await t.result('DELETE FROM discount WHERE product_id=$1 AND shop_license=$2', [id, license]);
    if (!rowCount) fail(404, 'Product not found.');
    const { used } = await t.one(`SELECT EXISTS (SELECT 1 FROM discount WHERE product_id=$1)
      OR EXISTS (SELECT 1 FROM order_item WHERE product_id=$1)
      OR EXISTS (SELECT 1 FROM order_table WHERE product_id=$1)
      OR EXISTS (SELECT 1 FROM history WHERE product_id=$1)
      OR EXISTS (SELECT 1 FROM product_review WHERE product_id=$1) AS used`, [id]);
    if (used) return [];
    const files = await t.map('SELECT image FROM product_image WHERE product_id=$1', [id], (row) => row.image);
    await t.none('DELETE FROM product_category WHERE product_id=$1', [id]);
    const product = await t.one('DELETE FROM product WHERE id=$1 RETURNING image', [id]);
    return [product.image, ...files];
  });
  await removeImages(images);
  await logAdmin(req, `deleted product ${id} of shop ${license}`);
}));

// ---- Images. They belong to the product, so every shop shows the same ones.

router.post('/products/:id/:license/images', readImages, route('add the images', (req) => {
  if (!req.files?.length) fail(400, 'Choose at least one image.');
  return withImages(req.files, (paths) => db.tx(async (t) => {
    const product = await t.oneOrNone('SELECT image FROM product WHERE id=$1 FOR UPDATE', [req.params.id]);
    if (!product) fail(404, 'Product not found.');
    const extra = [...paths];
    if (!product.image) await t.none('UPDATE product SET image=$2 WHERE id=$1', [req.params.id, extra.shift()]);
    for (const image of extra) {
      await t.none('INSERT INTO product_image (product_id, image) VALUES ($1, $2)', [req.params.id, image]);
    }
  }));
}));

// Swap with the main image.
router.post('/images/:imageId/main', route('change the main image', (req) => db.tx(async (t) => {
  const extra = await t.oneOrNone('SELECT id, product_id, image FROM product_image WHERE id=$1 FOR UPDATE', [Number(req.params.imageId) || 0]);
  if (!extra) fail(404, 'Image not found.');
  const { image } = await t.one('SELECT image FROM product WHERE id=$1 FOR UPDATE', [extra.product_id]);
  await t.none('UPDATE product SET image=$2 WHERE id=$1', [extra.product_id, extra.image]);
  if (image) await t.none('UPDATE product_image SET image=$2 WHERE id=$1', [extra.id, image]);
  else await t.none('DELETE FROM product_image WHERE id=$1', [extra.id]);
})));

router.delete('/images/:imageId', route('delete the image', async (req) => {
  const row = await db.oneOrNone('DELETE FROM product_image WHERE id=$1 RETURNING image', [Number(req.params.imageId) || 0]);
  if (!row) fail(404, 'Image not found.');
  await removeImages([row.image]);
}));

// ---- Variants

function variantValues(body) {
  const price_extra = Number(body.price_extra || 0);
  if (!Number.isInteger(price_extra) || price_extra < 0) fail(400, 'The extra price must be a whole number of at least 0.');
  return { name: requiredText(body.name, 'The name', 100), price_extra };
}

router.post('/products/:id/:license/variants', route('add the variant', (req) => {
  const { id, license } = req.params;
  const values = variantValues(req.body);
  const stock = Number(req.body.stock || 0);
  if (!Number.isInteger(stock) || stock < 0) fail(400, 'The stock must be a whole number.');
  return db.tx(async (t) => {
    const listing = await t.oneOrNone('SELECT stock FROM discount WHERE product_id=$1 AND shop_license=$2 FOR UPDATE', [id, license]);
    if (!listing) fail(404, 'Product not found.');
    const { first } = await t.one(
      'SELECT NOT EXISTS (SELECT 1 FROM product_variant WHERE product_id=$1 AND shop_license=$2) AS first', [id, license]);
    if (first) {
      // From now on the stock is counted per variant.
      await t.none("CALL change_stock($1, $2, NULL, $3, 'correction', 'Stock is now counted per variant', $4)",
        [id, license, -listing.stock, req.user.id]);
      // A cart cannot keep the product without a choice.
      await t.none('DELETE FROM cart_product WHERE product_id=$1 AND license=$2', [id, license]);
    }
    const variant = await t.one(
      'INSERT INTO product_variant (product_id, shop_license, name, price_extra) VALUES ($1, $2, $3, $4) RETURNING id',
      [id, license, values.name, values.price_extra]);
    await t.none("CALL change_stock($1, $2, $3, $4, 'opening', NULL, $5)", [id, license, variant.id, stock, req.user.id]);
    return variant;
  });
}));

router.post('/variants/:variantId', route('save the variant', async (req) => {
  const { name, price_extra } = variantValues(req.body);
  const { rowCount } = await db.result('UPDATE product_variant SET name=$2, price_extra=$3 WHERE id=$1',
    [Number(req.params.variantId) || 0, name, price_extra]);
  if (!rowCount) fail(404, 'Variant not found.');
}));

router.delete('/variants/:variantId', route('delete the variant', (req) => db.tx(async (t) => {
  const variant = await t.oneOrNone('SELECT * FROM product_variant WHERE id=$1', [Number(req.params.variantId) || 0]);
  if (!variant) fail(404, 'Variant not found.');
  const { product_id, shop_license } = variant;
  await t.one('SELECT stock FROM discount WHERE product_id=$1 AND shop_license=$2 FOR UPDATE', [product_id, shop_license]);
  const { stock } = await t.one('SELECT stock FROM product_variant WHERE id=$1', [variant.id]);
  await t.none("CALL change_stock($1, $2, $3, $4, 'correction', 'Variant deleted', $5)",
    [product_id, shop_license, variant.id, -stock, req.user.id]);
  await t.none('DELETE FROM product_variant WHERE id=$1', [variant.id]);
})));

module.exports = router;
