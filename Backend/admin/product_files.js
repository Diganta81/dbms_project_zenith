// Export all products to a CSV file and import them again.
const express = require('express');
const { parse } = require('csv-parse/sync');
const { stringify } = require('csv-stringify/sync');
const db = require('../database');
const { fail } = require('../helpers');
const { readFile } = require('../images');
const { route, logAdmin } = require('./route');
const { LISTING, createListing, updateListing } = require('./listings');

const router = express.Router();
const MAX_ROWS = 5000;

// main_category and subcategory only help the reader, the import ignores them.
const COLUMNS = ['product_id', 'shop_license', 'product_name', 'brand_name', 'price', 'discount', 'stock',
  'low_stock_limit', 'availability', 'sub_id', 'main_category', 'sub_category', 'image'];

router.get('/product-export', route('export the products', async (req, res) => {
  // ?template=1 gives a file with only the column names.
  const rows = req.query.template ? [] : await db.any(`${LISTING} ORDER BY length(p.id), p.id, d.shop_license`);
  const csv = stringify(rows, {
    header: true,
    columns: COLUMNS,
    bom: true, // so Excel reads it as UTF-8
    cast: { boolean: (value) => String(value) },
    escape_formulas: true, // a name such as "=1+1" must not run in Excel
  });
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="products.csv"');
  res.send(csv);
}));

// Rows with a product_id change that product, rows without one add a product.
// Nothing is saved when any row has a mistake.
router.post('/product-import', readFile, route('import the products', async (req, res) => {
  if (!req.file) fail(400, 'Choose a CSV file.');
  let rows;
  try {
    rows = parse(req.file.buffer, {
      bom: true, columns: (names) => names.map((name) => name.trim().toLowerCase()), trim: true, skip_empty_lines: true,
      cast: (value) => value.replace(/^'(?=[=+\-@\t\r])/, ''), // undo escape_formulas
    });
  } catch (error) {
    fail(400, `This is not a valid CSV file: ${error.message}`);
  }
  if (!rows.length) fail(400, 'The file has no products.');
  if (rows.length > MAX_ROWS) fail(400, `At most ${MAX_ROWS} products can be imported at once.`);
  if (!('product_name' in rows[0]) && !('product_id' in rows[0])) {
    fail(400, 'The first line must contain the column names. Download the template to see them.');
  }

  const errors = [];
  let added = 0;
  let updated = 0;
  await db.tx(async (t) => {
    for (const [index, row] of rows.entries()) {
      try {
        const { product_id, shop_license, main_category, sub_category, ...values } = row;
        if (values.availability) values.availability = values.availability.toLowerCase();
        // A savepoint, so the next rows can still be checked after a mistake.
        await t.tx(async (save) => {
          if (product_id) await updateListing(save, product_id, shop_license, dropEmpty(values), req.user.id);
          else await createListing(save, { ...dropEmpty(values), shop_license }, req.user.id);
        });
        if (product_id) updated += 1;
        else added += 1;
      } catch (error) {
        if (!error.status && error.code !== 'P0001') throw error;
        errors.push({ line: index + 2, text: error.message });
        if (errors.length === 20) break;
      }
    }
    if (errors.length) throw Object.assign(new Error('import'), { rollback: true });
  }).catch((error) => {
    if (!error.rollback) throw error;
  });
  if (errors.length) {
    res.status(422).json({ errors });
    return;
  }
  await logAdmin(req, `imported products: ${added} added, ${updated} changed`);
  return { added, updated };
}));

function dropEmpty(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''));
}

module.exports = router;
