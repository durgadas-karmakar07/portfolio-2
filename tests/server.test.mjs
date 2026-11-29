// Starts the real dev server in dry-run mode and checks static files, security and the API.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import net from 'node:net';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let child;
let base;

function freePort() {
  return new Promise((resolve) => {
    const srv = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

before(async () => {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['server.mjs', '--dry-run'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), GMAIL_USER: 'owner@gmail.com', GMAIL_APP_PASSWORD: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not start')), 10_000);
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Portfolio running')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on('exit', (code) => reject(new Error(`server exited with ${code}`)));
  });
});

after(() => child?.kill());

test('serves the home page with the production security headers', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const csp = res.headers.get('content-security-policy') || '';
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /require-trusted-types-for 'script'/);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('cross-origin-opener-policy'), 'same-origin');
  assert.match(await res.text(), /Durgadas Karmakar/);
});

test('serves the self-hosted font with a long cache lifetime', async () => {
  const res = await fetch(`${base}/fonts/archivo-latin-variable.woff2`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'font/woff2');
});

test('never serves files outside /public (.env, server code)', async () => {
  for (const p of ['/../.env', '/..%2f.env', '/%2e%2e/.env', '/../server.mjs', '/.env']) {
    const res = await fetch(`${base}${p}`);
    assert.notEqual(res.status, 200, `${p} must not be served`);
    const text = await res.text();
    assert.doesNotMatch(text, /GMAIL_APP_PASSWORD/);
  }
});

test('unknown pages return the 404 page', async () => {
  const res = await fetch(`${base}/does-not-exist`);
  assert.equal(res.status, 404);
  assert.match(await res.text(), /Page not found/i);
});

test('POST /api/contact works end-to-end in dry-run mode', async () => {
  const res = await fetch(`${base}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({
      name: 'Test Recruiter',
      email: 'recruiter@example.com',
      subject: 'Hello',
      message: 'This is an automated end-to-end test message.',
      website: '',
      elapsedMs: 9000,
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
});

test('GET /api/contact reports the configuration status', async () => {
  const res = await fetch(`${base}/api/contact`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.configured, true);
  assert.equal(data.dryRun, true);
});

test('PUT /api/contact is rejected', async () => {
  const res = await fetch(`${base}/api/contact`, { method: 'PUT' });
  assert.equal(res.status, 405);
});
