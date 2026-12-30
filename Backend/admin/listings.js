// Saving a product in a shop. Used by the product form and by the CSV import.
const { fail, priceNumber, applyDiscount, validPercent, isCount } = require('../helpers');
const { requiredText, optionalText } = require('./route');

// A product in a shop with everything the dashboard shows of it.
const LISTING = `
  SELECT p.id AS product_id, d.shop_license, s.name AS shop_name, p.product_name, p.brand_name, p.image,
    substring(p.price FROM '[0-9]+')::int AS price, d.discounted_price::numeric::int AS discounted_price,
    COALESCE(round((1 - d.discounted_price::numeric / NULLIF(substring(p.price FROM '[0-9]+')::numeric, 0)) * 100), 0)::int AS discount,
    d.availability, d.stock, d.low_stock_limit, c.sub_id, c.sub_category, c.category, parent.sub_category AS main_category,
    (SELECT COUNT(*) FROM product_variant v WHERE v.product_id = d.product_id AND v.shop_license = d.shop_license)::int AS variants
  FROM discount d
  JOIN product p ON p.id = d.product_id
  JOIN shop s ON s.license_no = d.shop_license
  LEFT JOIN LATERAL (SELECT s_id FROM product_category WHERE product_id = p.id ORDER BY s_id LIMIT 1) pc ON true
  LEFT JOIN category c ON c.sub_id = pc.s_id
  LEFT JOIN category parent ON parent.sub_id = c.category`;

function checkValues(body) {
  const price = priceNumber(body.price);
  if (!(price >= 1) || !Number.isInteger(price)) fail(400, 'The price must be a whole number of at least 1.');
  const discount = body.discount === '' || body.discount == null ? 0 : Number(body.discount);
  if (!validPercent(discount)) fail(400, 'The discount must be a percentage from 0 to 99.');
  const limit = body.low_stock_limit === '' || body.low_stock_limit == null ? 5 : body.low_stock_limit;
  if (!isCount(limit)) fail(400, 'The low stock limit must be a whole number.');
  if (!isCount(body.sub_id)) fail(400, 'A subcategory is required.');
  return {
    product_name: requiredText(body.product_name, 'The product name', 1500),
    brand_name: optionalText(body.brand_name, 'The brand', 1000),
    price,
    discount,
    low_stock_limit: Number(limit),
    sub_id: Number(body.sub_id),
    availability: String(body.availability ?? 'true') === 'true',
  };
}

async function checkSubcategory(t, sub_id) {
  const found = await t.oneOrNone('SELECT 1 FROM category WHERE sub_id=$1 AND category IS NOT NULL', [sub_id]);
  if (!found) fail(400, `Subcategory ${sub_id} does not exist.`);
}

// body: the fields of checkValues(), shop_license, stock and description.
async function createListing(t, body, by) {
  const values = checkValues(body);
  if (!isCount(body.stock)) fail(400, 'The stock must be a whole number.');
  const shop_license = requiredText(body.shop_license, 'The shop', 30);
  if (!(await t.oneOrNone('SELECT 1 FROM shop WHERE license_no=$1', [shop_license]))) {
    fail(400, `Shop ${shop_license} does not exist.`);
  }
  await checkSubcategory(t, values.sub_id);

  const { id } = await t.one('SELECT count_product()::text AS id');
  await t.none(
    `INSERT INTO product (id, product_name, brand_name, price, image, description)
     VALUES ($[id], $[product_name], $[brand_name], $[text], $[image], $[description])`,
    {
      ...values,
      id,
      text: `Rs.${values.price}`,
      image: body.image || null,
      description: optionalText(body.description, 'The description', 3500),
    },
  );
  await t.none('INSERT INTO product_category (s_id, product_id) VALUES ($1, $2)', [values.sub_id, id]);
  await t.none(
    `INSERT INTO discount (product_id, shop_license, availability, discount, discounted_price, low_stock_limit)
     VALUES ($[id], $[shop_license], $[availability], $[discount], $[discounted_price], $[low_stock_limit])`,
    { ...values, id, shop_license, ...applyDiscount(values.price, values.discount) },
  );
  await t.none("CALL change_stock($1, $2, NULL, $3, 'opening', NULL, $4)", [id, shop_license, Number(body.stock), by]);
  return id;
}

// Fields that are missing in body keep their value.
async function updateListing(t, product_id, shop_license, body, by) {
  const old = await t.oneOrNone(`${LISTING} WHERE d.product_id=$1 AND d.shop_license=$2`, [product_id, shop_license]);
  if (!old) fail(404, `Product ${product_id} was not found in shop ${shop_license}.`);
  const values = checkValues({ ...old, ...body });

  await t.none('UPDATE product SET product_name=$2, brand_name=$3, price=$4 WHERE id=$1',
    [product_id, values.product_name, values.brand_name, `Rs.${values.price}`]);
  if (body.description !== undefined) {
    await t.none('UPDATE product SET description=$2 WHERE id=$1',
      [product_id, optionalText(body.description, 'The description', 3500)]);
  }
  if (body.image) await t.none('UPDATE product SET image=$2 WHERE id=$1', [product_id, body.image]);
  if (values.sub_id !== old.sub_id) {
    await checkSubcategory(t, values.sub_id);
    await t.none('DELETE FROM product_category WHERE product_id=$1', [product_id]);
    await t.none('INSERT INTO product_category (s_id, product_id) VALUES ($1, $2)', [values.sub_id, product_id]);
  }
  await t.none('UPDATE discount SET availability=$3, low_stock_limit=$4 WHERE product_id=$1 AND shop_license=$2',
    [product_id, shop_license, values.availability, values.low_stock_limit]);

  if (values.price !== old.price) {
    // Every shop with this product keeps its percentage.
    const shops = await t.any(`${LISTING} WHERE d.product_id=$1`, [product_id]);
    const before = await t.any(
      `SELECT shop_license, round((1 - discounted_price::numeric / $2) * 100)::int AS percent FROM discount WHERE product_id=$1`,
      [product_id, Math.max(old.price, 1)]);
    for (const { shop_license: license } of shops) {
      const { percent } = before.find((row) => row.shop_license === license);
      await setDiscount(t, product_id, license, values.price, license === shop_license ? values.discount : percent);
    }
  } else if (values.discount !== old.discount) {
    await setDiscount(t, product_id, shop_license, values.price, values.discount);
  }

  if (body.stock !== undefined && body.stock !== '') {
    if (!isCount(body.stock)) fail(400, 'The stock must be a whole number.');
    const change = Number(body.stock) - old.stock;
    if (change !== 0) {
      if (old.variants) fail(400, 'Change the stock of the variants instead.');
      await t.none("CALL change_stock($1, $2, NULL, $3, 'correction', NULL, $4)", [product_id, shop_license, change, by]);
    }
  }
}

function setDiscount(t, product_id, shop_license, price, percent) {
  const { discount, discounted_price } = applyDiscount(price, Math.min(Math.max(percent, 0), 99));
  return t.none('UPDATE discount SET discount=$3, discounted_price=$4 WHERE product_id=$1 AND shop_license=$2',
    [product_id, shop_license, discount, discounted_price]);
}

module.exports = { LISTING, createListing, updateListing };
