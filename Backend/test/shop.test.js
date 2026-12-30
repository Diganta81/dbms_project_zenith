const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const PHONE = '01700000001';
let server;
let customer;
let shop;
let product; // { product_id, license }

const post = (path, body, token) => server.call('POST', path, { body, token });

function productForm(values, image) {
  const form = new FormData();
  const all = { product_name: 'Test shirt', brand_name: 'Test', price: '1000', availability: 'true', discount: '50', stock: '3', sub_id: '31', ...values };
  Object.entries(all).forEach(([key, value]) => form.append(key, value));
  if (image) form.append('image', new Blob([image]), 'photo.png');
  return form;
}

before(async () => { server = await startServer(); });
after(() => server.stop());

test('the health check answers', async () => {
  assert.equal((await server.call('GET', '/health')).data, 'ok');
});

test('customers and shops sign up and log in', async () => {
  const person = { name: 'Test Customer', phone_number: PHONE, password: 'secret' };
  assert.equal((await post('/customerSignUp', person)).status, 200);
  assert.equal((await post('/customerSignUp', person)).status, 409);
  const login = await post('/customerlogin', { phone_number: PHONE, password: 'secret' });
  assert.equal(login.status, 200);
  assert.ok(!JSON.stringify(login.data).includes('$2'), 'no password hash is sent');
  customer = login.data.token;

  const signup = await post('/shopSignUp', { name: 'Test Shop', phone_number: '01700000002', license_no: 'TEST-1', password: 'secret' });
  assert.equal(signup.status, 200);
  shop = signup.data.token;
});

test('every private route needs the right login', async () => {
  for (const path of ['/show_cart', '/confirm_order', '/show_order_history', '/shop/add_product', '/show_orders']) {
    assert.equal((await post(path, {})).status, 401, path);
    assert.equal((await post(path, {}, `${customer}x`)).status, 401, `${path} with a changed token`);
  }
  assert.equal((await post('/show_orders', {}, customer)).status, 403);
  assert.equal((await post('/show_cart', {}, shop)).status, 403);
});

test('a shop adds a product with a photo', async () => {
  const added = await post('/shop/add_product', productForm({}, PNG), shop);
  assert.equal(added.status, 200);
  product = { product_id: added.data.product_id, license: 'TEST-1' };

  const [listed] = (await post('/shop_show_products', {}, shop)).data;
  assert.match(listed.image, /^uploads\/[\w-]+\.png$/);
  const image = await server.call('GET', `/${listed.image}`);
  assert.equal(image.status, 200);
  assert.equal(image.type, 'image/png');
  assert.equal((await server.call('GET', '/uploads/nothing.png')).status, 404);
});

test('a file that is not an image is refused and not kept', async () => {
  const count = async () => (await server.db.one('SELECT COUNT(*)::int AS n FROM upload')).n;
  const before = await count();
  assert.equal((await post('/shop/add_product', productForm({}, Buffer.from('<script></script>')), shop)).status, 400);
  // The product itself is wrong, after the image was saved.
  assert.notEqual((await post('/shop/add_product', productForm({ sub_id: '999999' }, PNG), shop)).status, 200);
  assert.equal(await count(), before);
});

test('an order is paid once and takes the stock', async () => {
  assert.equal((await post('/add_to_cart', { products: [{ ...product, quantity: 2 }] }, customer)).status, 200);
  const orders = await Promise.all([1, 2].map(() => post('/confirm_order', { billing_address: 'Dhaka' }, customer)));
  assert.deepEqual(orders.map((order) => order.status).sort(), [200, 400]);
  const { stock } = await server.db.one('SELECT stock FROM discount WHERE product_id=$1', [product.product_id]);
  assert.equal(stock, 1);
  const history = (await post('/show_order_history', {}, customer)).data;
  assert.equal(history.length, 1);
  assert.equal(Number(history[0].total), 1000);
});

test('two customers cannot both buy the last one', async () => {
  const people = await Promise.all(['01700000003', '01700000004'].map(async (phone_number) => {
    await post('/customerSignUp', { name: 'Buyer', phone_number, password: 'secret' });
    const { token } = (await post('/customerlogin', { phone_number, password: 'secret' })).data;
    assert.equal((await post('/add_to_cart', { products: [{ ...product, quantity: 1 }] }, token)).status, 200);
    return token;
  }));
  const orders = await Promise.all(people.map((token) => post('/confirm_order', { billing_address: 'Dhaka' }, token)));
  assert.equal(orders.filter((order) => order.status === 200).length, 1);
  const { stock } = await server.db.one('SELECT stock FROM discount WHERE product_id=$1', [product.product_id]);
  assert.equal(stock, 0);
});

test('guessing a password is stopped', async () => {
  for (let i = 0; i < 10; i += 1) {
    assert.equal((await post('/shoplogin', { license_no: 'TEST-1', password: 'wrong' })).status, 401);
  }
  assert.equal((await post('/shoplogin', { license_no: 'TEST-1', password: 'secret' })).status, 429);
  // Other accounts still work.
  assert.equal((await post('/customerlogin', { phone_number: PHONE, password: 'secret' })).status, 200);
});
