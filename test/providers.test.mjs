import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverModels, generateWithProvider, listProviders } from '../src/providers/index.mjs';

const safeSvg = '<svg viewBox="0 0 10 10" xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="5" r="4" fill="#ef7080"/></svg>';

test('provider list exposes configuration status without exposing keys', () => {
  const providers = listProviders({ OPENAI_API_KEY: 'secret' });
  assert.equal(providers.find((item) => item.id === 'openai').configured, true);
  assert.equal(JSON.stringify(providers).includes('secret'), false);
});

test('OpenAI Responses adapter sends image input and validates SVG output', async (t) => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, init) => {
    request = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ output_text: JSON.stringify({ name: '圆点', tags: ['Q版'], svg: safeSvg }) }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const result = await generateWithProvider({
    provider: 'openai',
    model: 'test-vision',
    imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    prompt: '做成圆点',
  }, { env: { OPENAI_API_KEY: 'local-test-key' } });

  assert.equal(request.url, 'https://api.openai.com/v1/responses');
  assert.equal(request.body.input[0].content[1].type, 'input_image');
  assert.equal(request.init.headers.authorization, 'Bearer local-test-key');
  assert.equal(result.name, '圆点');
  assert.equal(result.provider.model, 'test-vision');
});

test('browser API key overrides the environment key', async (t) => {
  const originalFetch = globalThis.fetch;
  let authorization;
  globalThis.fetch = async (url, init) => {
    authorization = init.headers.authorization;
    return new Response(JSON.stringify({ output_text: JSON.stringify({ name: '圆点', tags: [], svg: safeSvg }) }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await generateWithProvider({ provider: 'openai', apiKey: 'browser-key', model: 'vision', currentSvg: safeSvg }, { env: { OPENAI_API_KEY: 'environment-key' } });
  assert.equal(authorization, 'Bearer browser-key');
});

test('discovers and sorts OpenAI-compatible models', async (t) => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, init) => {
    request = { url, init };
    return new Response(JSON.stringify({ data: [{ id: 'vision-z' }, { id: 'vision-a' }] }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const models = await discoverModels({ provider: 'compatible', apiKey: 'browser-key', baseUrl: 'https://example.com/v1' });
  assert.deepEqual(models, ['vision-a', 'vision-z']);
  assert.equal(request.url, 'https://example.com/v1/models');
  assert.equal(request.init.headers.authorization, 'Bearer browser-key');
});

test('Gemini discovery keeps generateContent models and normalizes names', async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ models: [
    { name: 'models/gemini-vision', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/embedding-only', supportedGenerationMethods: ['embedContent'] },
  ] }), { status: 200 });
  t.after(() => { globalThis.fetch = originalFetch; });

  const models = await discoverModels({ provider: 'gemini', apiKey: 'gemini-key' });
  assert.deepEqual(models, ['gemini-vision']);
});

test('custom provider rejects insecure remote base URLs', async () => {
  await assert.rejects(
    generateWithProvider({ provider: 'compatible', model: 'vision', baseUrl: 'http://example.com/v1' }, { env: { OPENAI_COMPATIBLE_API_KEY: 'x' } }),
    /HTTPS/,
  );
});

test('model output containing active SVG content is rejected', async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    choices: [{ message: { content: '<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>' } }],
  }), { status: 200 });
  t.after(() => { globalThis.fetch = originalFetch; });

  await assert.rejects(
    generateWithProvider({ provider: 'compatible', model: 'vision', baseUrl: 'https://example.com/v1' }, { env: { OPENAI_COMPATIBLE_API_KEY: 'x' } }),
    /不安全内容|script/i,
  );
});
