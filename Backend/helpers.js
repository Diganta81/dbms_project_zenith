// Small functions shared by index.js and the admin routes.

// Stops a route with a message for the user.
function fail(status, text) {
  throw Object.assign(new Error(text), { status });
}

// Turn an error into a response: messages raised by fail() or by our own SQL
// functions are shown to the user, everything else stays in the server log.
function sendDbError(res, error, text) {
  if (error.status) return res.status(error.status).send(error.message);
  if (error.code === 'P0001' || error.code === 'BAD_IMAGE') return res.status(400).send(error.message);
  console.error(text, error);
  if (error.code === '23505') return res.status(409).send('Already exists.');
  return res.status(500).send(text);
}

// "Rs.1199" -> 1199
function priceNumber(price) {
  const match = String(price ?? '').match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : NaN;
}

// The forms send a percentage; the table stores it as "(48% OFF)" together
// with the price after the discount.
function applyDiscount(price, percent) {
  return {
    discount: percent > 0 ? `(${percent}% OFF)` : '',
    discounted_price: String(Math.floor((price * (100 - percent)) / 100)),
  };
}

function validPercent(discount) {
  const percent = Number(discount);
  return percent >= 0 && percent < 100;
}

// A whole number from 0, also when it is sent as text.
function isCount(value) {
  return /^\d{1,7}$/.test(String(value ?? ''));
}

// What a product list needs: product p, its discount d, and whether the customer
// has to choose a variant.
const LISTING_COLUMNS = `p.*, d.*, EXISTS (SELECT 1 FROM product_variant v
  WHERE v.product_id = d.product_id AND v.shop_license = d.shop_license) AS has_variants`;

module.exports = { LISTING_COLUMNS, fail, sendDbError, priceNumber, applyDiscount, validPercent, isCount };
