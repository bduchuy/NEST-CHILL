'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { generateVisionJSON } = require('../api/_lib/vision');

const ENV_KEYS = [
  'AI_FREE_PROVIDERS',
  'AI_PROVIDER_ORDER',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'GEMINI_FALLBACK_MODEL',
  'GROQ_API_KEY',
  'GROQ_VISION_MODEL',
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_API_TOKEN',
];

const options = {
  images: [{ mediaType: 'image/png', data: 'aW1hZ2U=' }],
  systemPrompt: 'test',
  userText: 'test',
  responseSchema: { type: 'OBJECT' },
  maxOutputTokens: 10,
  task: 'order',
};

async function withEnvironment(values, fetchMock, run) {
  const previous = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  const originalFetch = global.fetch;
  for (const key of ENV_KEYS) {
    if (Object.hasOwn(values, key)) process.env[key] = values[key];
    else delete process.env[key];
  }
  global.fetch = fetchMock;
  try {
    return await run();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    global.fetch = originalFetch;
  }
}

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: 'test',
    text: async () => JSON.stringify(body),
  };
}

test('fails closed when no Free provider is explicitly allowed', async () => {
  let requests = 0;
  await withEnvironment(
    { GEMINI_API_KEY: 'test-key' },
    async () => { requests += 1; return response(200, {}); },
    async () => {
      await assert.rejects(generateVisionJSON(options), (error) =>
        error.status === 503 && error.code === 'no_free_provider_configured');
      assert.equal(requests, 0);
    },
  );
});

test('calls only allowlisted providers even when another provider has a key', async () => {
  const requests = [];
  await withEnvironment(
    {
      AI_FREE_PROVIDERS: 'groq',
      GEMINI_API_KEY: 'gemini-test-key',
      GEMINI_MODEL: 'not-allowlisted',
      GROQ_API_KEY: 'groq-test-key',
    },
    async (url) => {
      requests.push(String(url));
      return response(200, { choices: [{ message: { content: '{"ok":true}' } }] });
    },
    async () => {
      const result = await generateVisionJSON(options);
      assert.equal(result.provider, 'groq');
      assert.equal(requests.length, 1);
      assert.match(requests[0], /api\.groq\.com/);
    },
  );
});

test('does not retry Gemini after quota exhaustion and reports all-provider exhaustion', async () => {
  const requests = [];
  await withEnvironment(
    {
      AI_FREE_PROVIDERS: 'gemini,groq',
      GEMINI_API_KEY: 'gemini-test-key',
      GROQ_API_KEY: 'groq-test-key',
    },
    async (url) => {
      requests.push(String(url));
      return String(url).includes('generativelanguage.googleapis.com')
        ? response(429, { error: { message: 'resource exhausted: quota exceeded' } })
        : response(402, { error: 'payment required' });
    },
    async () => {
      await assert.rejects(generateVisionJSON(options), (error) =>
        error.status === 429 && error.code === 'free_quota_exhausted');
      assert.equal(requests.length, 2);
      assert.equal(requests.filter((url) => url.includes('generativelanguage.googleapis.com')).length, 1);
    },
  );
});
