// Keeps a vector of every product in the database and finds the products whose
// meaning is closest to a search text. About 1700 products are compared in a few
// milliseconds, so no special database extension is needed.
//
//   npm run embed     makes the missing vectors now
const db = require('./database');
const { hasGemini, embed } = require('./gemini');

const BATCH = 50;
const WAIT = 65 * 1000; // the free plan has a limit per minute
const MAX_WAITS = 5;
const CHECK_EVERY = 10 * 60 * 1000;
const CHECK_AFTER_LIMIT = 60 * 60 * 1000;

const HASH = "md5(concat_ws('|', p.product_name, p.brand_name, p.specification, p.description))";
const stale = `FROM product p LEFT JOIN product_embedding e ON e.product_id = p.id AND e.source_hash = ${HASH}
  WHERE e.product_id IS NULL`;

let products; // [{ id, vector }]
let running;
let nextCheck = 0;

const plain = (html) => String(html || '')
  .replace(/<!--.*?-->/gs, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim();

const specification = (html) => [...String(html || '')
  .matchAll(/index-rowKey">([^<]*)<\/div><div class="index-rowValue">([^<]*)</g)]
  .filter(([, , value]) => value && value !== 'NA')
  .map(([, key, value]) => `${key}: ${value}`)
  .join(', ');

// The form that Gemini asks for: a title and a text.
const productText = (row) => `title: ${row.product_name} | text: ${[
  `Brand: ${row.brand_name}`,
  `Category: ${row.category}`,
  specification(row.specification),
  plain(row.description).slice(0, 600),
].filter(Boolean).join('. ')}`;

const pause = (time) => new Promise((resolve) => { setTimeout(resolve, time).unref(); });

async function makeMissing(log) {
  let waits = 0;
  let made = 0;
  for (;;) {
    const rows = await db.any(`SELECT p.id, p.product_name, p.brand_name, p.specification, p.description, ${HASH} AS hash,
      (SELECT string_agg(concat_ws(', ', main.sub_category, c.sub_category), ', ')
       FROM product_category pc JOIN category c ON c.sub_id = pc.s_id LEFT JOIN category main ON main.sub_id = c.category
       WHERE pc.product_id = p.id) AS category
      ${stale} ORDER BY p.id LIMIT ${BATCH}`);
    if (!rows.length) break;
    let vectors;
    try {
      vectors = await embed(rows.map(productText));
    } catch (error) {
      if (error.geminiStatus !== 429 || error.daily || waits === MAX_WAITS) throw error;
      waits += 1;
      log('Free limit of Gemini reached, waiting a minute.');
      await pause(WAIT);
      continue;
    }
    await db.none(`INSERT INTO product_embedding (product_id, source_hash, vector)
      SELECT * FROM unnest($1::text[], $2::text[], $3::text[]::bytea[])
      ON CONFLICT (product_id) DO UPDATE SET source_hash = EXCLUDED.source_hash, vector = EXCLUDED.vector`,
    [rows.map((row) => row.id), rows.map((row) => row.hash),
      vectors.map((vector) => `\\x${Buffer.from(vector.buffer).toString('hex')}`)]);
    waits = 0;
    made += rows.length;
    log(`${made} products added to the smart search`);
  }
  return made;
}

async function loadVectors() {
  const rows = await db.any('SELECT product_id, vector FROM product_embedding');
  products = rows.map(({ product_id, vector }) => ({
    id: product_id,
    vector: new Float32Array(new Uint8Array(vector).buffer),
  }));
}

// Makes the vectors of new and changed products. Safe to call often: it runs
// once at a time and looks at most every 10 minutes.
function updateEmbeddings({ force = false, log = () => {} } = {}) {
  if (!hasGemini() || running || (!force && Date.now() < nextCheck)) return running || Promise.resolve();
  nextCheck = Date.now() + CHECK_EVERY;
  running = (async () => {
    if (!products) await loadVectors();
    try {
      if (await makeMissing(log)) await loadVectors();
    } catch (error) {
      if (error.daily) nextCheck = Date.now() + CHECK_AFTER_LIMIT;
      await loadVectors(); // use those that were made before it stopped
      throw error;
    }
  })().finally(() => { running = undefined; });
  return running;
}

const remembered = new Map(); // search text -> vector, to stay within the free limit
const MAX_REMEMBERED = 500;

async function textVector(text) {
  if (remembered.has(text)) return remembered.get(text);
  const [vector] = await embed([`task: search result | query: ${text}`], 4000);
  if (remembered.size >= MAX_REMEMBERED) remembered.delete(remembered.keys().next().value);
  remembered.set(text, vector);
  return vector;
}

// [{ id, similarity }] from the most to the least similar.
async function nearest(text, limit) {
  if (!hasGemini()) return [];
  if (!products) await loadVectors();
  if (!products.length) return [];
  const wanted = await textVector(text);
  return products
    .map(({ id, vector }) => {
      let similarity = 0;
      for (let i = 0; i < wanted.length; i += 1) similarity += wanted[i] * vector[i];
      return { id, similarity };
    })
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}

if (require.main === module) {
  if (!hasGemini()) {
    console.error('Set GEMINI_API_KEY first, see .env.example.');
    process.exitCode = 1;
    db.$pool.end();
  } else {
    const alive = setInterval(() => {}, 1000); // while waiting for the limit
    updateEmbeddings({ force: true, log: console.log })
      .then(() => console.log(`Ready: ${products.length} products.`))
      .catch((error) => {
        console.error(error.message);
        if (error.daily) console.error('What is done is saved. Run this again tomorrow.');
        process.exitCode = 1;
      })
      .finally(() => { clearInterval(alive); db.$pool.end(); });
  }
}

module.exports = { updateEmbeddings, nearest, specification };
