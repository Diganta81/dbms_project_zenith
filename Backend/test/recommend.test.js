const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

const PHONE = '01700000001';
let server;
let token;
let shirts; // two products of the same subcategory
let lamp; // from another one

const post = (path, body) => server.call('POST', path, { body, token });
const get = (path) => server.call('GET', path, { token });
const ids = (response) => response.data.map((product) => product.product_id);

before(async () => {
  server = await startServer();
  await post('/customerSignUp', { name: 'Test Customer', phone_number: PHONE, password: 'secret' });
  token = (await post('/customerlogin', { phone_number: PHONE, password: 'secret' })).data.token;
  const pick = (sub_id, limit) => server.db.any(`SELECT d.product_id, d.shop_license FROM discount d
    JOIN product_category pc USING (product_id) WHERE pc.s_id=$1 AND d.availability AND d.stock > 5
    ORDER BY d.product_id LIMIT $2`, [sub_id, limit]);
  const [first, second] = await server.db.any(`SELECT s_id FROM product_category JOIN discount USING (product_id)
    WHERE availability AND stock > 5 GROUP BY s_id HAVING COUNT(*) > 12 ORDER BY s_id LIMIT 2`);
  shirts = await pick(first.s_id, 2);
  [lamp] = await pick(second.s_id, 1);
  await server.db.none('UPDATE customer SET balance = 1000000 WHERE phone_number=$1', [PHONE]);
});
after(() => server.stop());

test('a product list keeps its order and leaves out unknown products', async () => {
  const unknown = { product_id: 'nothing', shop_license: 'nothing' };
  const list = await post('/product_list', { products: [lamp, unknown, null, shirts[0]] });
  assert.equal(list.status, 200);
  assert.deepEqual(ids(list), [lamp.product_id, shirts[0].product_id]);
  assert.equal(list.data[0].review_count, 0);
  assert.deepEqual((await post('/product_list', {})).data, []);
});

test('a product list has the average rating', async () => {
  await post('/make_review', { ...lamp, rating: 4, opinion: 'good' });
  const [product] = (await post('/product_list', { products: [lamp] })).data;
  assert.equal(product.rating, 4);
  assert.equal(product.review_count, 1);
});

test('similar products are for sale and from the same subcategory', async () => {
  const similar = await get(`/similar?product_id=${shirts[0].product_id}`);
  assert.equal(similar.data.length, 8);
  assert.ok(!ids(similar).includes(shirts[0].product_id));
  assert.equal(new Set(ids(similar)).size, 8);
  const { categories } = await server.db.one(
    'SELECT COUNT(DISTINCT s_id)::int AS categories FROM product_category WHERE product_id IN ($1:csv)',
    [[shirts[0].product_id, ...ids(similar)]]);
  assert.equal(categories, 1);

  const [best] = similar.data;
  await server.db.none('UPDATE discount SET availability = FALSE WHERE product_id=$1', [best.product_id]);
  assert.ok(!ids(await get(`/similar?product_id=${shirts[0].product_id}`)).includes(best.product_id));
  assert.deepEqual((await get('/similar')).data, []);
});

test('orders decide what is bought together and recommended', async () => {
  assert.equal((await server.call('GET', '/recommended')).status, 401);
  assert.deepEqual((await get('/recommended')).data, []);
  assert.deepEqual((await get(`/bought_together?product_id=${lamp.product_id}`)).data, []);

  const products = [shirts[0], lamp].map((item) => ({ product_id: item.product_id, license: item.shop_license, quantity: 1 }));
  assert.equal((await post('/add_to_cart', { products })).status, 200);
  assert.equal((await post('/confirm_order', { billing_address: 'Dhaka' })).status, 200);

  assert.deepEqual(ids(await get(`/bought_together?product_id=${lamp.product_id}`)), [shirts[0].product_id]);
  const recommended = ids(await get('/recommended'));
  assert.equal(recommended.length, 8);
  assert.ok(!recommended.includes(shirts[0].product_id) && !recommended.includes(lamp.product_id));

  await server.db.none("UPDATE orders SET status = 'cancelled' WHERE customer_phone=$1", [PHONE]);
  assert.deepEqual((await get('/recommended')).data, []);
  assert.deepEqual((await get(`/bought_together?product_id=${lamp.product_id}`)).data, []);
});
