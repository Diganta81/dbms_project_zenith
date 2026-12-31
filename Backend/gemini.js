// Calls to the Gemini API of Google. Without GEMINI_API_KEY everything else on
// the website keeps working.
const URL_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const EMBEDDING_MODEL = 'gemini-embedding-2';
const SIZE = 768;
// Tried in this order. Each has its own free limit.
const CHAT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

const hasGemini = () => Boolean(process.env.GEMINI_API_KEY);

async function call(path, body, timeout) {
  const response = await fetch(`${URL_BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) {
    const text = await response.text();
    // The free plan has a limit per minute and one per day (1000 texts, new
    // every day at midnight in California).
    const daily = response.status === 429 && /PerDay/.test(text);
    throw Object.assign(
      new Error(daily ? 'The free limit of Gemini for today is used up.' : `Gemini answered ${response.status}: ${text.slice(0, 300)}`),
      { geminiStatus: response.status, daily },
    );
  }
  return response.json();
}

// One vector (Float32Array of length 1) for every text, in the same order.
async function embed(texts, timeout = 30000) {
  const { embeddings } = await call(`${EMBEDDING_MODEL}:batchEmbedContents`, {
    requests: texts.map((text) => ({
      model: `models/${EMBEDDING_MODEL}`,
      content: { parts: [{ text }] },
      outputDimensionality: SIZE,
    })),
  }, timeout);
  if (embeddings?.length !== texts.length) throw new Error('Gemini did not answer for every text.');
  return embeddings.map(({ values }) => {
    if (values?.length !== SIZE) throw new Error('Gemini sent a vector of the wrong size.');
    const length = Math.hypot(...values) || 1;
    return Float32Array.from(values, (value) => value / length);
  });
}

// An answer in the form of the JSON schema. messages: [{ role: 'user' or
// 'assistant', text }].
async function generate({ instructions, messages, schema }) {
  let problem;
  for (const model of CHAT_MODELS) {
    try {
      const { candidates } = await call(`${model}:generateContent`, {
        systemInstruction: { parts: [{ text: instructions }] },
        contents: messages.map(({ role, text }) => ({ role: role === 'user' ? 'user' : 'model', parts: [{ text }] })),
        generationConfig: {
          responseMimeType: 'application/json', responseJsonSchema: schema, maxOutputTokens: 1500, temperature: 0.3,
        },
      }, 12000);
      const text = (candidates?.[0]?.content?.parts || []).filter((part) => !part.thought).map((part) => part.text || '').join('');
      return JSON.parse(text);
    } catch (error) {
      console.error(`${model}:`, error.message);
      problem = error;
    }
  }
  throw problem;
}

module.exports = { hasGemini, embed, generate };
