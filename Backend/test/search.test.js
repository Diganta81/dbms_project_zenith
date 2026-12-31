const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

let server;
let readQuery;
const search = async (text) => (await server.call('POST', '/searchbar', { body: { text } })).data;
const paid = (product) => Number(product.discounted_price);

before(async () => {
  server = await startServer();
  ({ readQuery } = require('../search'));
});
after(() => server.stop());

test('prices are read from the text', () => {
  const read = (text) => {
    const { text: rest, min, max, cheap } = readQuery(text);
    return [rest, min, max, cheap];
  };
  assert.deepEqual(read('cotton shirt under 700'), ['cotton shirt', undefined, 700, false]);
  assert.deepEqual(read('Affordable watch below ৳1,500'), ['watch', undefined, 1500, true]);
  assert.deepEqual(read('saree between Rs. 500 and 2000 taka'), ['saree', 500, 2000, false]);
  assert.deepEqual(read('perfume 100 ml'), ['perfume 100 ml', undefined, undefined, false]);
  assert.deepEqual(readQuery('some shirts for the men').words, ['shirt', 'men']);
});

test('products with the text in the name come first', async () => {
  const found = await search('oxford');
  const names = found.filter((product) => !product.related).map((product) => product.product_name.toLowerCase());
  assert.ok(names.length > 3 && names.every((name) => name.includes('oxford')));
  assert.equal(found.findIndex((product) => product.related), names.length);
});

test('words may be in any order and may have a mistake', async () => {
  const [first] = await search('shirt boys cotton');
  assert.match(first.product_name, /boys/i);
  const wrong = await search('perfum womn');
  assert.ok(wrong.length > 0);
  assert.match(`${wrong[0].product_name}`, /perfume|parfum/i);
  assert.deepEqual(await search('zzzzzz'), []);
  assert.ok((await search('red dress')).every((product) => product.related || !/coloured dress/i.test(product.product_name)));
  for (const text of ['100% cotton (men)', '\\\\', "a'b", '[', '']) assert.ok(Array.isArray(await search(text)), text);
});

test('a price limit is respected', async () => {
  const found = await search('cotton shirt between 300 and 700');
  assert.ok(found.length > 5);
  assert.ok(found.every((product) => paid(product) >= 300 && paid(product) <= 700));
});

test('Gemini adds products by meaning, and the search works when it fails', async (t) => {
  const { updateEmbeddings } = require('../embeddings');
  const vector = (index) => Array.from({ length: 768 }, (_, i) => (i === index ? 2 : 0));
  const realFetch = globalThis.fetch;
  let broken = false;
  let calls = 0;
  t.after(() => { globalThis.fetch = realFetch; process.env.GEMINI_API_KEY = ''; });
  process.env.GEMINI_API_KEY = 'test';
  globalThis.fetch = async (url, options) => {
    if (!String(url).includes('googleapis')) return realFetch(url, options);
    calls += 1;
    if (broken) return new Response('limit', { status: 429 });
    // Lamps and the question get the same direction, all the rest another one.
    return Response.json({
      embeddings: JSON.parse(options.body).requests.map(({ content }) => {
        const [{ text }] = content.parts;
        return { values: vector(/query: qqqqqq zzzzzz|title: [^|]*\blamp/i.test(text) ? 1 : 2) };
      }),
    });
  };

  await updateEmbeddings({ force: true });
  const { missing } = await server.db.one(
    'SELECT COUNT(*)::int AS missing FROM product WHERE id NOT IN (SELECT product_id FROM product_embedding)');
  assert.equal(missing, 0);
  const found = await search('qqqqqq zzzzzz');
  assert.ok(found.length > 0 && found.every((product) => /lamp/i.test(product.product_name)));

  // Only a changed product is sent again.
  calls = 0;
  await server.db.none("UPDATE product SET description = 'new' WHERE id = '1'");
  await updateEmbeddings({ force: true });
  assert.equal(calls, 1);

  broken = true;
  assert.ok((await search('oxford')).length > 3);
});
