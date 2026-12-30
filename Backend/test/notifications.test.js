const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

const PHONE = '01700000001';
let server;
let token;
let other; // another customer
let product;

const post = (path, body, as = token) => server.call('POST', path, { body, token: as });
const get = (path, as = token) => server.call('GET', path, { token: as });
const news = async (as) => (await get('/notifications', as)).data;
const texts = async () => (await news()).items.map((item) => item.text);
const sell = (values) => server.db.none(
  'UPDATE discount SET discounted_price=$3, stock=$4, availability=$5 WHERE product_id=$1 AND shop_license=$2',
  [product.product_id, product.shop_license, String(values.price), values.stock, values.availability ?? true]);

async function login(phone_number) {
  await post('/customerSignUp', { name: 'Test Customer', phone_number, password: 'secret' });
  return (await post('/customerlogin', { phone_number, password: 'secret' })).data.token;
}

before(async () => {
  server = await startServer();
  token = await login(PHONE);
  other = await login('01700000002');
  product = await server.db.one('SELECT product_id, shop_license FROM discount ORDER BY product_id LIMIT 1');
  await sell({ price: 500, stock: 10 });
});
after(() => server.stop());

test('only customers have notifications', async () => {
  assert.equal((await server.call('GET', '/notifications')).status, 401);
  assert.deepEqual(await news(), { unread: 0, items: [] });
});

test('a watched product tells about a lower price, once', async () => {
  assert.equal((await post('/watch', { product_id: 'nothing', shop_license: 'x', watching: true })).status, 404);
  for (let i = 0; i < 2; i += 1) assert.equal((await post('/watch', { ...product, watching: true })).status, 200);
  assert.equal((await get(`/watch?${new URLSearchParams(product)}`)).data.watching, true);

  await sell({ price: 600, stock: 10 }); // more expensive
  await sell({ price: 600, stock: 9 }); // only the stock changed
  assert.equal((await news()).unread, 0);
  await sell({ price: 450, stock: 9 });
  await sell({ price: 400, stock: 9 });
  const { unread, items } = await news();
  assert.equal(unread, 1);
  assert.equal(items[0].kind, 'price');
  assert.match(items[0].text, /now costs Rs\. 400 instead of Rs\. 450\.$/);
  assert.equal((await news(other)).unread, 0);
});

test('reading keeps newer notifications unread', async () => {
  const [seen] = (await news()).items;
  await sell({ price: 400, stock: 0 });
  await sell({ price: 300, stock: 0 }); // cheaper, but nobody can buy it
  await sell({ price: 300, stock: 5 });
  await post('/notifications/read', { up_to: seen.id }, other);
  await post('/notifications/read', { up_to: seen.id });
  const { unread, items } = await news();
  assert.equal(unread, 1);
  assert.equal(items[0].kind, 'stock');
  assert.equal(items.length, 1); // it replaced the unread news about the price
  await post('/notifications/read', { up_to: items[0].id });
  assert.equal((await news()).unread, 0);
});

test('no news after the customer stops watching', async () => {
  await post('/watch', { ...product, watching: false });
  await sell({ price: 200, stock: 5 });
  assert.equal((await news()).unread, 0);
});

test('a cart that waits for a day gives one reminder', async () => {
  const add = () => post('/add_to_cart', { products: [{ product_id: product.product_id, license: product.shop_license, quantity: 1 }] });
  const age = (days) => server.db.none("UPDATE cart_product SET time = CURRENT_TIMESTAMP - $1 * interval '1 day'", [days]);
  assert.equal((await add()).status, 200);
  assert.equal((await news()).unread, 0);
  await age(2);
  await Promise.all([news(), news()]);
  assert.equal((await texts()).filter((text) => text === 'A product is still waiting in your cart.').length, 1);
});

test('the customer hears about every step of an order', async () => {
  assert.equal((await post('/confirm_order', { billing_address: 'Dhaka' })).status, 200);
  const { id } = await server.db.one('SELECT MAX(id) AS id FROM orders WHERE customer_phone=$1', [PHONE]);
  await server.db.none("INSERT INTO courier (name) VALUES ('Test Courier')");
  await server.db.none("CALL set_order_status($1, 'confirmed', NULL, 'test')", [id]);
  await server.db.none("UPDATE orders SET courier_id=(SELECT MAX(id) FROM courier), tracking_number='T-1' WHERE id=$1", [id]);
  await server.db.none("CALL set_order_status($1, 'shipped', NULL, 'test')", [id]);
  await server.db.none("CALL refund_order($1, 50, 'late', false, 'test')", [id]);
  assert.deepEqual((await texts()).slice(0, 4), [
    `Rs. 50 of order #${id} is back in your balance.`,
    `Order #${id} is on its way with Test Courier, tracking number T-1.`,
    `Order #${id} is confirmed.`,
    `Order #${id} was placed. The shop will confirm it soon.`,
  ]);
  assert.equal((await news(other)).items.length, 0);
});
