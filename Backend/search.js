// Product search. Products with the text in their name come first. After them
// come related products, found by separate words (also with a spelling mistake)
// and, with a Gemini key, by meaning.
const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const db = require('./database');
const { nearest, updateEmbeddings } = require('./embeddings');
const { sendDbError, LISTING_COLUMNS } = require('./helpers');

const router = express.Router();
const MAX_RELATED = 48;
// Gemini gives every pair of texts some similarity. Measured with our products:
// the best product scores 0.65 to 0.75 for a real question, and at most 0.625
// for something we do not sell or for nonsense.
const MIN_BEST = 0.635;
const MIN_SIMILARITY = 0.62;
const MAX_BEHIND_BEST = 0.06;

const MONEY = '(?:rs\\.?|inr|tk\\.?|taka|bdt|৳|₹)?';
const AMOUNT = `${MONEY}\\s*(\\d[\\d,]+)\\s*${MONEY}`;
const BETWEEN = new RegExp(`(?:between|from)\\s+${AMOUNT}\\s*(?:and|to|-)\\s*${AMOUNT}`, 'i');
const AT_MOST = new RegExp(`(?:under|below|less than|up ?to|within|at most|maximum|max|<)\\s*${AMOUNT}`, 'i');
const AT_LEAST = new RegExp(`(?:over|above|more than|at least|minimum|min|>)\\s*${AMOUNT}`, 'i');
const CHEAP = /\b(?:cheap|cheapest|affordable|budget|low price|low cost|inexpensive)\b/i;
const FILLER = new Set(('a an and any are at best buy can find for from get give good i in is it me my need nice of on or please '
  + 'some show something suggest suitable that the to want which with').split(' '));

// "cheap cotton shirts under 700" ->
// { text: 'cotton shirts', words: ['cotton', 'shirt'], max: 700, cheap: true }
function readQuery(input) {
  let text = String(input ?? '').slice(0, 200);
  const limits = {};
  const take = (pattern, use) => {
    const match = text.match(pattern);
    if (!match) return;
    use(...match.slice(1).map((amount) => Number(amount.replace(/,/g, ''))));
    text = text.replace(pattern, ' ');
  };
  take(BETWEEN, (a, b) => { limits.min = Math.min(a, b); limits.max = Math.max(a, b); });
  take(AT_MOST, (max) => { limits.max = max; });
  take(AT_LEAST, (min) => { limits.min = min; });
  const cheap = CHEAP.test(text);
  if (cheap) text = text.replace(CHEAP, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  const words = [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    .filter((word) => word.length > 1 && !FILLER.has(word))
    .map((word) => (word.length > 3 ? word.replace(/s$/, '') : word)))].slice(0, 8);
  return { text, words, cheap, ...limits };
}

// Products with most of the words, the best first. A word must start the same:
// "shirt" also finds "shirts", but "men" does not find "women". Only a word
// that no product has is treated as a spelling mistake.
// complete tells whether some product has all of the words.
async function byWords(words) {
  if (!words.length) return { ids: [], complete: false };
  const rows = await db.any(`
    WITH doc AS MATERIALIZED (
      SELECT p.id, lower(p.product_name) AS name,
        lower(concat_ws(' ', p.brand_name, string_agg(concat_ws(' ', main.sub_category, c.sub_category), ' '))) AS kind,
        lower(regexp_replace(COALESCE(p.specification, ''), '<[^>]*>', ' ', 'g')) AS details
      FROM product p
      LEFT JOIN product_category pc ON pc.product_id = p.id
      LEFT JOIN category c ON c.sub_id = pc.s_id
      LEFT JOIN category main ON main.sub_id = c.category
      GROUP BY p.id
    ), literal AS MATERIALIZED (
      SELECT doc.id, word, CASE WHEN name ~ pattern THEN 4 WHEN kind ~ pattern THEN 3 ELSE 2 END AS points
      FROM unnest($1::text[]) AS word
      CROSS JOIN LATERAL (SELECT '\\m' || word || CASE WHEN length(word) <= 3 THEN 's?\\M' ELSE '' END AS pattern) AS search
      JOIN doc ON name ~ pattern OR kind ~ pattern OR details ~ pattern
    ), found AS (
      SELECT * FROM literal
      UNION ALL
      SELECT doc.id, word, 1 FROM unnest($1::text[]) AS word
      JOIN doc ON length(word) > 3 AND word_similarity(word, name || ' ' || kind) >= 0.5
      WHERE word NOT IN (SELECT word FROM literal)
    ), score AS (
      SELECT id, COUNT(*) AS hits, SUM(points) AS points FROM found GROUP BY id
    )
    SELECT id, hits::int FROM score
    WHERE hits >= LEAST((SELECT MAX(hits) FROM score), CEIL($2 * 0.67))
    ORDER BY hits DESC, points DESC, length(id), id LIMIT 200`,
  [words, words.length]);
  return { ids: rows.map((row) => row.id), complete: rows[0]?.hits === words.length };
}

// Empty when nothing fits, null when Gemini cannot be used.
async function byMeaning(text) {
  try {
    const found = await nearest(text, 100);
    if (!found.length) return null;
    if (found[0].similarity < MIN_BEST) return [];
    const limit = Math.max(MIN_SIMILARITY, found[0].similarity - MAX_BEHIND_BEST);
    return found.filter(({ similarity }) => similarity >= limit).map(({ id }) => id);
  } catch (error) {
    // The free limit is used up, or Gemini is slow: the words still work.
    console.error('Search without Gemini:', error.message);
    return null;
  }
}

const price = "NULLIF(regexp_replace(d.discounted_price, '[^0-9.]', '', 'g'), '')::numeric";

function load(where, values) {
  return db.any(`SELECT ${LISTING_COLUMNS}, s.name AS shop_name
    FROM product p JOIN discount d ON d.product_id = p.id JOIN shop s ON s.license_no = d.shop_license
    WHERE ${where} AND ($[min] IS NULL OR ${price} >= $[min]) AND ($[max] IS NULL OR ${price} <= $[max])`,
  { min: null, max: null, ...values });
}

// query is the result of readQuery.
async function findProducts({ text, words, cheap, min = null, max = null }, useGemini) {
  // At the start of a word: "red dress" is not in "coloured dress".
  const exact = await load('p.product_name ~* $[pattern]',
    { pattern: `(^|[^[:alnum:]])${text.replace(/[^\p{L}\p{N}\s]/gu, '\\$&')}`, min, max });
  if (!text) return exact;

  const [found, meaning] = await Promise.all([byWords(words), useGemini ? byMeaning(text) : null]);
  // "warm clothes for winter" must not find every product with only "warm",
  // but without Gemini that is better than nothing.
  const lists = [meaning || [], meaning && !found.complete ? [] : found.ids];
  // A product that is high in both lists wins ("reciprocal rank fusion").
  const points = new Map();
  for (const list of lists) list.forEach((id, place) => points.set(id, (points.get(id) || 0) + 1 / (60 + place)));
  exact.forEach((product) => points.delete(product.product_id));
  let related = points.size
    ? await load('p.id IN ($[ids:csv])', { ids: [...points.keys()], min, max }) : [];
  related.sort((a, b) => points.get(b.product_id) - points.get(a.product_id));
  related = related.slice(0, MAX_RELATED);

  if (cheap) {
    const byPrice = (a, b) => Number(a.discounted_price) - Number(b.discounted_price);
    exact.sort(byPrice);
    // The cheaper half, still with the best match first.
    if (related.length > 8) {
      const cheaper = new Set([...related].sort(byPrice).slice(0, Math.ceil(related.length / 2)));
      related = related.filter((product) => cheaper.has(product));
    }
  }
  return [...exact, ...related.map((product) => ({ ...product, related: true }))];
}

// One visitor cannot use up the free limit: after 20 searches a minute they
// only search by words.
const limitGemini = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
  handler: (req, res, next) => { req.withoutGemini = true; next(); },
});

router.post('/searchbar', limitGemini, async (req, res) => {
  try {
    res.status(200).json(await findProducts(readQuery(req.body.text), !req.withoutGemini));
    updateEmbeddings().catch((error) => console.error('Smart search:', error.message));
  } catch (error) {
    sendDbError(res, error, 'Error searching the database.');
  }
});

module.exports = { router, readQuery, findProducts };
