const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

const realFetch = globalThis.fetch;
let server;
let requests; // what was sent to Gemini

const ask = (...texts) => server.call('POST', '/assistant', {
  body: { messages: texts.map((text, index) => ({ role: index % 2 ? 'assistant' : 'user', text })) },
});

// answers: one per call, a number is an error status.
function fakeGemini(...answers) {
  process.env.GEMINI_API_KEY = 'test';
  requests = [];
  globalThis.fetch = async (url, options) => {
    if (!String(url).includes('googleapis')) return realFetch(url, options);
    if (String(url).includes('Embed')) return new Response('', { status: 500 });
    requests.push(JSON.parse(options.body));
    const answer = answers.shift() ?? 500;
    if (typeof answer === 'number') return new Response('no', { status: answer });
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] });
  };
}

before(async () => { server = await startServer(); });
afterEach(() => { globalThis.fetch = realFetch; process.env.GEMINI_API_KEY = ''; });
after(() => server.stop());

test('the assistant only shows products that the search found', async () => {
  fakeGemini({ search: 'cotton shirt', max_price: 700, cheapest: false },
    { answer: 'These fit.', picks: [{ number: 2, reason: 'cotton' }, { number: 2, reason: 'again' }, { number: 99, reason: 'invented' }] });
  const { status, data } = await ask('A cotton shirt below 700?');
  assert.equal(status, 200);
  assert.equal(data.answer, 'These fit.');
  assert.equal(data.products.length, 1);
  assert.equal(data.products[0].reason, 'cotton');
  assert.ok(Number(data.products[0].discounted_price) <= 700);
  const [, listed] = requests[1].systemInstruction.parts[0].text.split('Products for this question:');
  assert.ok(listed.includes(`2. ${data.products[0].product_name}`));
});

test('a greeting needs no products, and the conversation is sent along', async () => {
  fakeGemini({ search: '', cheapest: false }, { answer: 'Hello!', picks: [{ number: 1, reason: 'x' }] });
  const { data } = await ask('A shirt', 'Here you are', 'Thank you');
  assert.deepEqual(data, { answer: 'Hello!', products: [] });
  assert.deepEqual(requests[0].contents.map(({ role }) => role), ['user', 'model', 'user']);
  assert.match(requests[1].systemInstruction.parts[0].text, /customer in English/);
});

test('the products of the last answer can be discussed', async () => {
  const [first, second] = await server.db.any('SELECT product_id, shop_license FROM discount ORDER BY product_id LIMIT 2');
  fakeGemini({ search: '', cheapest: false }, { answer: 'The first one.', picks: [{ number: 1, reason: 'better' }] });
  const { data } = await server.call('POST', '/assistant', {
    body: { messages: [{ role: 'user', text: 'Which is better?' }], shown: [second, first] },
  });
  assert.equal(data.products[0].product_id, second.product_id);
});

test('the second model helps when the first one fails', async () => {
  fakeGemini(429, { search: '', cheapest: false }, { answer: 'Hi', picks: [] });
  assert.equal((await ask('হ্যালো')).data.answer, 'Hi');
  assert.match(requests[2].systemInstruction.parts[0].text, /customer in Bangla/);
});

test('without Gemini the words are searched', async () => {
  fakeGemini();
  const { status, data } = await ask('oxford under 2000');
  assert.equal(status, 200);
  assert.match(data.answer, /busy/);
  assert.ok(data.products.length > 0);
});

test('an empty question is refused, and nobody can ask without end', async () => {
  assert.equal((await server.call('POST', '/assistant', { body: {} })).status, 400);
  assert.equal((await ask('Hi', 'Hello')).status, 400);
  await ask('a');
  assert.equal((await ask('c')).status, 429);
});
