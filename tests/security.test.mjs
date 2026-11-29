// Static security checks on the site's own files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

const toml = read('netlify.toml');
const csp = toml.match(/Content-Security-Policy\s*=\s*"([^"]+)"/)?.[1] || '';
const directive = (name) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) || '';

test('the Content-Security-Policy is strict', () => {
  assert.match(directive('default-src'), /'none'/);
  assert.equal(directive('script-src'), "script-src 'self'");
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'none'/);
  assert.match(csp, /require-trusted-types-for 'script'/);
});

test('the CSP hash matches the inline style of the 404 page', () => {
  const html = read('public/404.html');
  const style = html.split('<style>')[1].split('</style>')[0];
  const hash = `'sha256-${createHash('sha256').update(style, 'utf8').digest('base64')}'`;
  assert.ok(directive('style-src').includes(hash), `style-src must include ${hash}`);
});

test('other security headers are set for every page', () => {
  for (const header of [
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Cross-Origin-Opener-Policy',
    'Cross-Origin-Resource-Policy',
  ]) {
    assert.match(toml, new RegExp(`${header}\\s*=`), `${header} is missing`);
  }
});

test('index.html has no inline scripts, inline styles or inline event handlers', () => {
  const html = read('public/index.html');
  const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]);
  for (const attrs of scripts) {
    // only external scripts, or JSON data blocks (which browsers never execute)
    assert.ok(/\bsrc="/.test(attrs) || /type="application\/(ld\+)?json"/.test(attrs), `inline script found: <script${attrs}>`);
  }
  assert.doesNotMatch(html, /<style\b/);
  assert.doesNotMatch(html, /\sstyle="/);
  assert.doesNotMatch(html, /\son[a-z]+="/i);
  assert.doesNotMatch(html, /https?:\/\/(fonts\.googleapis|fonts\.gstatic|cdn\.|unpkg|jsdelivr)/, 'no third-party assets');
});

test('links that open a new tab cannot control this page', () => {
  const html = read('public/index.html');
  for (const [tag] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(tag, /rel="[^"]*noopener/, `missing rel="noopener": ${tag}`);
  }
});

test('the page script avoids dangerous DOM APIs (Trusted Types safe)', () => {
  const js = read('public/app.js');
  assert.doesNotMatch(js, /\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/);
});

test('secrets stay out of the repository', () => {
  const ignore = read('.gitignore');
  assert.match(ignore, /^\.env$/m);
  assert.doesNotMatch(read('.env.example'), /GMAIL_APP_PASSWORD=\S/);

  const skip = new Set(['node_modules', '.git', '.netlify', '.claude', 'assets-src']);
  const files = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      if (skip.has(name) || name === '.env') continue;
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(m?js|json|html|css|toml|md|ya?ml|txt|example)$/.test(name)) files.push(full);
    }
  })(ROOT);
  // The obvious placeholder used by the unit tests is allowed; anything else that looks real is not.
  const FAKE = /abcd ?efgh ?ijkl ?mnop/i;
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const [match] of text.matchAll(/GMAIL_APP_PASSWORD\s*[=:]\s*["']?[a-z]{4} ?[a-z]{4} ?[a-z]{4} ?[a-z]{4}/gi)) {
      assert.match(match, FAKE, `possible app password in ${file}`);
    }
  }
});
