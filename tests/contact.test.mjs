import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  handleContactRequest,
  validateSubmission,
  safeFirstName,
  escapeHtml,
  resetRateLimits,
  buildAutoReply,
  readConfig,
} from '../lib/contact.mjs';

const ENV = {
  GMAIL_USER: 'owner@gmail.com',
  GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
  SITE_URL: 'https://example.github.io/portfolio/',
  ALLOWED_ORIGINS: 'https://example.github.io',
};

function fakeTransport({ failOn = [] } = {}) {
  const sent = [];
  return {
    sent,
    async sendMail(mail) {
      const index = sent.length;
      sent.push(mail);
      if (failOn.includes(index)) throw Object.assign(new Error('SMTP down'), { code: 'ECONNECTION' });
      return { messageId: `<${index}@test>` };
    },
  };
}

const valid = (overrides = {}) => ({
  name: 'Priya Sharma',
  email: 'Priya@Company.com',
  subject: 'Internship opportunity',
  message: 'Hi Durgadas, we would like to talk to you about a summer internship.',
  website: '',
  elapsedMs: 12000,
  ...overrides,
});

const post = (payload, extra = {}) =>
  handleContactRequest({
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
      ...(extra.headers || {}),
    },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    ip: extra.ip || '203.0.113.7',
    host: 'localhost:3000',
    env: extra.env || ENV,
    transport: extra.transport,
    now: extra.now,
  });

beforeEach(() => resetRateLimits());

test('valid message sends a notification to the owner and an auto-reply to the visitor', async () => {
  const transport = fakeTransport();
  const res = await post(valid(), { transport });

  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.autoReply, true);
  assert.equal(transport.sent.length, 2);

  const [notification, autoReply] = transport.sent;
  assert.equal(notification.to, 'owner@gmail.com');
  assert.equal(notification.from.address, 'owner@gmail.com', 'Gmail only sends from the authenticated address');
  assert.deepEqual(notification.replyTo, { name: 'Priya Sharma', address: 'priya@company.com' });
  assert.match(notification.subject, /Internship opportunity/);
  assert.match(notification.text, /summer internship/);

  assert.equal(autoReply.to, 'priya@company.com');
  assert.equal(autoReply.from.address, 'owner@gmail.com');
  assert.equal(autoReply.headers['Auto-Submitted'], 'auto-replied');
  assert.match(autoReply.text, /^Hi Priya,/);
  assert.match(autoReply.text, /24–48 hours/);
  assert.match(autoReply.text, /https:\/\/example\.github\.io\/portfolio\//);
});

test('auto-reply never echoes the visitor message or subject (no spam relay)', async () => {
  const transport = fakeTransport();
  await post(valid({ subject: 'BUY CHEAP http://spam.example', message: 'Visit http://spam.example now!!!' }), { transport });
  const autoReply = transport.sent[1];
  assert.doesNotMatch(autoReply.text, /spam\.example/);
  assert.doesNotMatch(autoReply.html, /spam\.example/);
});

test('suspicious names fall back to a neutral greeting', () => {
  assert.equal(safeFirstName('Priya Sharma'), 'Priya');
  assert.equal(safeFirstName('Rāhul'), 'Rāhul');
  assert.equal(safeFirstName('http://spam.example'), '');
  assert.equal(safeFirstName('<script>'), '');
  const mail = buildAutoReply({ name: 'www.spam.example', email: 'a@b.co' }, readConfig(ENV));
  assert.match(mail.text, /^Hello,/);
});

test('HTML in the message is escaped in the owner email', async () => {
  const transport = fakeTransport();
  await post(valid({ message: '<img src=x onerror=alert(1)> hello there friend' }), { transport });
  const html = transport.sent[0].html;
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.equal(escapeHtml(`"'<>&`), '&quot;&#39;&lt;&gt;&amp;');
});

test('newlines in name and subject are removed (no header injection)', () => {
  const { data } = validateSubmission(valid({ name: 'Eve\r\nBcc: victim@x.com', subject: 'Hi\nBcc: a@b.c' }));
  assert.doesNotMatch(data.name, /[\r\n]/);
  assert.doesNotMatch(data.subject, /[\r\n]/);
});

test('invalid input returns 422 with field errors and sends nothing', async () => {
  const transport = fakeTransport();
  const res = await post(valid({ name: 'A', email: 'not-an-email', message: 'short' }), { transport });
  assert.equal(res.status, 422);
  assert.equal(res.body.ok, false);
  assert.ok(res.body.fields.name);
  assert.ok(res.body.fields.email);
  assert.ok(res.body.fields.message);
  assert.equal(transport.sent.length, 0);
});

test('over-long message is rejected', async () => {
  const res = await post(valid({ message: 'x'.repeat(5001) }), { transport: fakeTransport() });
  assert.equal(res.status, 422);
  assert.ok(res.body.fields.message);
});

test('malformed JSON returns 400', async () => {
  const res = await post('{not json', { transport: fakeTransport() });
  assert.equal(res.status, 400);
});

test('honeypot and too-fast submissions are silently dropped', async () => {
  const transport = fakeTransport();
  const bot1 = await post(valid({ website: 'https://seo.example' }), { transport });
  const bot2 = await post(valid({ elapsedMs: 400 }), { transport });
  assert.equal(bot1.status, 200);
  assert.equal(bot2.status, 200);
  assert.equal(transport.sent.length, 0);
});

test('rate limit: the 6th message from one IP within 10 minutes gets 429', async () => {
  const transport = fakeTransport();
  const now = Date.now();
  for (let i = 0; i < 5; i += 1) {
    const res = await post(valid({ email: `p${i}@company.com` }), { transport, now: now + i });
    assert.equal(res.status, 200);
  }
  const blocked = await post(valid({ email: 'p9@company.com' }), { transport, now: now + 10 });
  assert.equal(blocked.status, 429);
  const later = await post(valid({ email: 'p10@company.com' }), { transport, now: now + 11 * 60 * 1000 });
  assert.equal(later.status, 200, 'allowed again after the window');
});

test('rate limit: one address cannot receive more than 3 auto-replies per hour', async () => {
  const transport = fakeTransport();
  const now = Date.now();
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await post(valid(), { transport, ip: `198.51.100.${i}`, now: now + i })).status, 200);
  }
  assert.equal((await post(valid(), { transport, ip: '198.51.100.99', now: now + 5 })).status, 429);
});

test('missing Gmail credentials return a clear 500 and send nothing', async () => {
  const transport = fakeTransport();
  const res = await post(valid(), { transport, env: { ...ENV, GMAIL_APP_PASSWORD: '' } });
  assert.equal(res.status, 500);
  assert.match(res.body.error, /not configured/);
  assert.equal(transport.sent.length, 0);
});

test('SMTP failure on the notification returns 502', async () => {
  const res = await post(valid(), { transport: fakeTransport({ failOn: [0] }) });
  assert.equal(res.status, 502);
  assert.equal(res.body.ok, false);
});

test('auto-reply failure still counts as delivered', async () => {
  const res = await post(valid(), { transport: fakeTransport({ failOn: [1] }) });
  assert.equal(res.status, 200);
  assert.equal(res.body.autoReply, false);
});

test('CORS: allowed origin gets headers, unknown origin is refused', async () => {
  const preflight = await handleContactRequest({
    method: 'OPTIONS',
    headers: { origin: 'https://example.github.io' },
    host: 'my-site.netlify.app',
    env: ENV,
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers['Access-Control-Allow-Origin'], 'https://example.github.io');

  const evil = await post(valid(), { transport: fakeTransport(), headers: { origin: 'https://evil.example' } });
  assert.equal(evil.status, 403);

  const same = await post(valid(), { transport: fakeTransport(), headers: { origin: 'http://localhost:3000' } });
  assert.equal(same.status, 200, 'same-origin requests are always allowed');
});

test('GET reports the configuration status without revealing secrets', async () => {
  const ok = await handleContactRequest({ method: 'GET', env: ENV });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.configured, true);
  assert.equal(ok.body.problems, undefined);

  const missing = await handleContactRequest({ method: 'GET', env: { GMAIL_USER: 'owner@gmail.com' } });
  assert.equal(missing.body.configured, false);
  assert.deepEqual(missing.body.problems, ['GMAIL_APP_PASSWORD is not set']);
  assert.doesNotMatch(JSON.stringify(missing.body), /owner@gmail\.com/);

  const short = await handleContactRequest({ method: 'GET', env: { ...ENV, GMAIL_APP_PASSWORD: 'abcd' } });
  assert.match(short.body.problems.join(' '), /too short/);
  assert.doesNotMatch(JSON.stringify(short.body), /abcd/);
});

test('a POST without an Origin header (a script, not a browser) is refused', async () => {
  const transport = fakeTransport();
  const res = await handleContactRequest({
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'localhost:3000' },
    body: JSON.stringify(valid()),
    host: 'localhost:3000',
    env: ENV,
    transport,
  });
  assert.equal(res.status, 403);
  assert.equal(transport.sent.length, 0);
});

test('only JSON bodies are accepted', async () => {
  const res = await post(valid(), { transport: fakeTransport(), headers: { 'content-type': 'text/plain' } });
  assert.equal(res.status, 415);
});

test('API responses carry security headers', async () => {
  const res = await post(valid(), { transport: fakeTransport() });
  assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.match(res.headers['Content-Security-Policy'], /default-src 'none'/);
});

test('unsupported methods get 405', async () => {
  const res = await handleContactRequest({ method: 'PUT', env: ENV });
  assert.equal(res.status, 405);
});

test('not-configured POST names the missing settings', async () => {
  const res = await post(valid(), { transport: fakeTransport(), env: { GMAIL_USER: '', GMAIL_APP_PASSWORD: '' } });
  assert.equal(res.status, 500);
  assert.equal(res.body.code, 'NOT_CONFIGURED');
  assert.deepEqual(res.body.problems, ['GMAIL_USER is not set', 'GMAIL_APP_PASSWORD is not set']);
});

test('app password spaces and pasted quotes are stripped', () => {
  assert.equal(readConfig(ENV).pass, 'abcdefghijklmnop');
  const quoted = readConfig({ GMAIL_USER: ' "owner@gmail.com" ', GMAIL_APP_PASSWORD: "'abcd efgh ijkl mnop'" });
  assert.equal(quoted.user, 'owner@gmail.com');
  assert.equal(quoted.pass, 'abcdefghijklmnop');
});

test('the GitHub Pages site is allowed by default', () => {
  assert.deepEqual(readConfig({}).allowedOrigins, ['https://durgadas-karmakar07.github.io']);
  assert.deepEqual(readConfig({ ALLOWED_ORIGINS: 'https://a.example, https://b.example/' }).allowedOrigins, [
    'https://a.example',
    'https://b.example',
  ]);
});
