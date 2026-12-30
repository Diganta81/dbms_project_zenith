// Categories and brands.
const express = require('express');
const db = require('../database');
const { fail } = require('../helpers');
const { route, page, like, requiredText } = require('./route');

const router = express.Router();

router.get('/categories', route('load the categories', () => db.any(`
  SELECT c.sub_id, c.sub_category AS name, c.category AS parent,
    (SELECT COUNT(*) FROM product_category pc WHERE pc.s_id = c.sub_id)::int AS products
  FROM category c ORDER BY c.category NULLS FIRST, c.sub_id`)));

async function checkCategoryName(name, parent, id) {
  const same = await db.oneOrNone(
    `SELECT 1 FROM category WHERE lower(sub_category) = lower($1) AND category IS NOT DISTINCT FROM $2 AND sub_id <> $3 LIMIT 1`,
    [name, parent, id]);
  if (same) fail(409, `${name} already exists.`);
}

// parent is empty for a main category.
router.post('/categories', route('add the category', async (req) => {
  const name = requiredText(req.body.name, 'The name', 100);
  const parent = req.body.parent ? Number(req.body.parent) : null;
  if (parent !== null && !(await db.oneOrNone('SELECT 1 FROM category WHERE sub_id=$1 AND category IS NULL', [parent]))) {
    fail(400, 'Choose a main category.');
  }
  await checkCategoryName(name, parent, 0);
  return db.one('INSERT INTO category (sub_category, category) VALUES ($1, $2) RETURNING sub_id', [name, parent]);
}));

router.post('/categories/:id', route('save the category', async (req) => {
  const name = requiredText(req.body.name, 'The name', 100);
  const old = await db.oneOrNone('SELECT sub_id, category FROM category WHERE sub_id=$1', [Number(req.params.id) || 0]);
  if (!old) fail(404, 'Category not found.');
  await checkCategoryName(name, old.category, old.sub_id);
  await db.none('UPDATE category SET sub_category=$2 WHERE sub_id=$1', [old.sub_id, name]);
}));

router.delete('/categories/:id', route('delete the category', async (req) => {
  try {
    const { rowCount } = await db.result('DELETE FROM category WHERE sub_id=$1', [Number(req.params.id) || 0]);
    if (!rowCount) fail(404, 'Category not found.');
  } catch (error) {
    if (error.code === '23503') fail(400, 'This category still has products or subcategories.');
    throw error;
  }
}));

router.get('/brands', route('load the brands', (req) => page(`
  SELECT b.name, (SELECT COUNT(*) FROM product p WHERE p.brand_name = b.name)::int AS products
  FROM brand b WHERE b.name ILIKE $[search]`, 'lower(name), name', { search: like(req.query.search) }, req.query.page)));

router.get('/brand-names', route('load the brands', () => db.map('SELECT name FROM brand ORDER BY lower(name), name', [], (row) => row.name)));

router.post('/brands', route('add the brand', (req) =>
  db.none('INSERT INTO brand VALUES ($1)', [requiredText(req.body.name, 'The name', 1000)])));

router.post('/brands/rename', route('rename the brand', async (req) => {
  const { rowCount } = await db.result('UPDATE brand SET name=$2 WHERE name=$1',
    [String(req.body.name), requiredText(req.body.new_name, 'The name', 1000)]);
  if (!rowCount) fail(404, 'Brand not found.');
}));

router.post('/brands/delete', route('delete the brand', async (req) => {
  try {
    const { rowCount } = await db.result('DELETE FROM brand WHERE name=$1', [String(req.body.name)]);
    if (!rowCount) fail(404, 'Brand not found.');
  } catch (error) {
    if (error.code === '23503') fail(400, 'This brand still has products.');
    throw error;
  }
}));

module.exports = router;
