const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { startServer } = require('./helpers/server');

const PHONE = '01700000001';
let server;
let admin;
let customer;
let product; // { product_id, license }
let order;

const get = (path) => server.call('GET', `/admin${path}`, { token: admin });
const post = (path, body = {}) => server.call('POST', `/admin${path}`, { body, token: admin });
const stock = async () => (await server.db.one('SELECT stock FROM discount WHERE product_id=$1', [product.product_id])).stock;
const balance = async () => Number((await server.db.one('SELECT balance FROM customer WHERE phone_number=$1', [PHONE])).balance);

async function buy(quantity) {
  const shop = (path, body) => server.call('POST', path, { body, token: customer });
  await shop('/add_to_cart', { products: [{ ...product, quantity }] });
  assert.equal((await shop('/confirm_order', { billing_address: 'Dhaka' })).status, 200);
  return (await server.db.one('SELECT MAX(id) AS id FROM orders WHERE customer_phone=$1', [PHONE])).id;
}

before(async () => {
  server = await startServer();
  await server.db.none('INSERT INTO admin (username, hash_password) VALUES ($1, $2)', ['boss', await bcrypt.hash('secret123', 4)]);
  admin = (await server.call('POST', '/admin/login', { body: { username: 'boss', password: 'secret123' } })).data.token;
  await server.call('POST', '/customerSignUp', { body: { name: 'Test Customer', phone_number: PHONE, password: 'secret' } });
  customer = (await server.call('POST', '/customerlogin', { body: { phone_number: PHONE, password: 'secret' } })).data.token;
});
after(() => server.stop());

test('only an admin can open the dashboard', async () => {
  for (const path of ['/overview', '/products', '/orders', '/inventory', '/customers', '/product-export']) {
    assert.equal((await server.call('GET', `/admin${path}`)).status, 401, path);
    assert.equal((await server.call('GET', `/admin${path}`, { token: customer })).status, 403, path);
    assert.equal((await get(path)).status, 200, path);
  }
});

test('an admin adds a product', async () => {
  const { license_no } = await server.db.one('SELECT license_no FROM shop ORDER BY license_no LIMIT 1');
  const added = await post('/products', {
    product_name: 'Test shirt', brand_name: 'Test', price: 1000, discount: 0, stock: 5, sub_id: 31, shop_license: license_no, availability: true,
  });
  assert.equal(added.status, 200, JSON.stringify(added.data));
  product = { product_id: added.data.product_id, license: license_no };
  assert.equal((await get(`/products/${product.product_id}/${license_no}`)).data.product_name, 'Test shirt');
});

test('stock cannot go below zero', async () => {
  const change = { product_id: product.product_id, shop_license: product.license, reason: 'correction' };
  assert.equal((await post('/inventory/adjust', { ...change, change: -6 })).status, 400);
  assert.equal(await stock(), 5);
  assert.equal((await post('/inventory/adjust', { ...change, change: 5 })).status, 200);
  assert.equal(await stock(), 10);
});

test('a cancelled order gives back the money and the stock', async () => {
  const money = await balance();
  order = await buy(2);
  assert.equal(await stock(), 8);
  assert.ok(await balance() < money);
  assert.equal((await post(`/orders/${order}/cancel`, { reason: 'test' })).status, 200);
  assert.equal(await stock(), 10);
  assert.equal(await balance(), money);
  assert.notEqual((await post(`/orders/${order}/cancel`, { reason: 'again' })).status, 200);
  assert.equal(await balance(), money);
});

test('an order is shipped, delivered and returned', async () => {
  const money = await balance();
  order = await buy(1);
  const courier = (await post('/couriers', { name: 'Test Courier', phone_number: '01700000009' })).data;
  assert.equal((await post(`/orders/${order}/status`, { status: 'confirmed' })).status, 200);
  assert.equal((await post(`/orders/${order}/courier`, { courier_id: courier.id, tracking_number: 'T-1' })).status, 200);
  assert.equal((await post(`/orders/${order}/status`, { status: 'shipped' })).status, 200);
  assert.equal((await post(`/orders/${order}/status`, { status: 'delivered' })).status, 200);
  assert.equal((await post(`/orders/${order}/refund`, { amount: 5000, reason: 'too much' })).status, 400);
  assert.equal((await post(`/orders/${order}/refund`, { amount: 1000, reason: 'broken', returned: true })).status, 200);
  assert.equal(await balance(), money);
  assert.equal(await stock(), 10);
});

test('a suspended customer is logged out until restored', async () => {
  const me = () => server.call('GET', '/me', { token: customer });
  assert.equal((await post(`/customers/${PHONE}/suspend`, { reason: 'test' })).status, 200);
  assert.equal((await me()).status, 401);
  assert.equal((await post(`/customers/${PHONE}/restore`)).status, 200);
  assert.equal((await me()).status, 200);
});
