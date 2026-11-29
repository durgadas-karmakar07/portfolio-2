// Calls the Netlify Function exactly like Netlify does (Web Request in, Web Response out).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

let contact;
let config;

before(async () => {
  process.env.GMAIL_USER = 'owner@gmail.com';
  process.env.GMAIL_APP_PASSWORD = '';
  process.env.MAIL_DRY_RUN = '1';
  process.env.ALLOWED_ORIGINS = 'https://durgadas-karmakar07.github.io';
  ({ default: contact, config } = await import('../netlify/functions/contact.mjs'));
});

test('is mounted at /api/contact with a Netlify rate limit', () => {
  assert.equal(config.path, '/api/contact');
  assert.equal(config.rateLimit.windowLimit, 5);
  assert.equal(config.rateLimit.windowSize, 60);
});


test('answers the CORS preflight from the GitHub Pages copy of the site', async () => {
  const res = await contact(
    new Request('https://portfolio.netlify.app/api/contact', {
      method: 'OPTIONS',
      headers: { Origin: 'https://durgadas-karmakar07.github.io', 'Access-Control-Request-Method': 'POST' },
    }),
    { ip: '203.0.113.1' },
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://durgadas-karmakar07.github.io');
});

test('GET shows the status page', async () => {
  const res = await contact(new Request('https://portfolio.netlify.app/api/contact'), {});
  assert.equal(res.status, 200);
  assert.equal((await res.json()).configured, true);
});

test('falls back to the Netlify.env API when process.env has no settings', async () => {
  const saved = { ...process.env };
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_APP_PASSWORD;
  delete process.env.MAIL_DRY_RUN;
  const values = { GMAIL_USER: 'owner@gmail.com', GMAIL_APP_PASSWORD: 'abcdefghijklmnop' };
  globalThis.Netlify = { env: { get: (key) => values[key] } };
  try {
    const res = await contact(new Request('https://portfolio.netlify.app/api/contact'), {});
    const data = await res.json();
    assert.equal(data.configured, true);
  } finally {
    delete globalThis.Netlify;
    Object.assign(process.env, saved);
  }
});

test('reports exactly what is missing when nothing is set', async () => {
  const saved = { ...process.env };
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_APP_PASSWORD;
  delete process.env.MAIL_DRY_RUN;
  try {
    const res = await contact(new Request('https://portfolio.netlify.app/api/contact'), {});
    const data = await res.json();
    assert.equal(data.configured, false);
    assert.deepEqual(data.problems, ['GMAIL_USER is not set', 'GMAIL_APP_PASSWORD is not set']);
  } finally {
    Object.assign(process.env, saved);
  }
});

test('accepts a valid cross-origin POST', async () => {
  const res = await contact(
    new Request('https://portfolio.netlify.app/api/contact', {
      method: 'POST',
      headers: { Origin: 'https://durgadas-karmakar07.github.io', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ananya Iyer',
        email: 'ananya@example.com',
        message: 'Testing the deployed function wrapper.',
        website: '',
        elapsedMs: 8000,
      }),
    }),
    { ip: '203.0.113.2' },
  );
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://durgadas-karmakar07.github.io');
});
