/**
 * Local development server.
 *
 *   npm start          serves ./public on http://localhost:3000 with the same
 *                      security headers as Netlify, plus /api/contact
 *   npm run dry-run    same, but contact emails are printed instead of being sent
 *
 * Gmail credentials are read from the git-ignored .env file (see .env.example).
 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');

const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
if (process.argv.includes('--dry-run')) process.env.MAIL_DRY_RUN = '1';

const { handleContactRequest, readConfig, isConfigured, LIMITS } = await import('./lib/contact.mjs');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

/**
 * Reads the [[headers]] rules from netlify.toml so local responses carry exactly
 * the production headers (CSP, HSTS, etc.). Supports "/*" and "/folder/*" patterns.
 */
function loadHeaderRules() {
  try {
    const toml = readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8');
    return toml
      .split('[[headers]]')
      .slice(1)
      .map((block) => {
        const pattern = block.match(/for\s*=\s*"([^"]+)"/)?.[1];
        const values = {};
        const section = block.split('[headers.values]')[1] || '';
        for (const line of section.split('\n')) {
          const match = line.match(/^\s*([A-Za-z0-9-]+)\s*=\s*"(.*)"\s*$/);
          if (match) values[match[1]] = match[2];
        }
        return pattern ? { pattern, values } : null;
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

const HEADER_RULES = loadHeaderRules();

function headersFor(pathname) {
  const out = {};
  for (const { pattern, values } of HEADER_RULES) {
    const prefix = pattern.endsWith('*') ? pattern.slice(0, -1) : pattern;
    if (pattern.endsWith('*') ? pathname.startsWith(prefix) : pathname === pattern) Object.assign(out, values);
  }
  // Local development runs over plain HTTP, where HSTS and upgrade-insecure-requests do not apply.
  delete out['Strict-Transport-Security'];
  if (out['Content-Security-Policy']) {
    out['Content-Security-Policy'] = out['Content-Security-Policy'].replace(/;\s*upgrade-insecure-requests/, '');
  }
  return out;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function send(res, result) {
  res.writeHead(result.status, result.headers);
  res.end(result.body === null || result.body === undefined ? undefined : JSON.stringify(result.body));
}

async function serveStatic(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = '/';
  }
  // Resolve inside /public only, so files such as .env can never be served.
  let filePath = path.normalize(path.join(PUBLIC_DIR, decoded));
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Forbidden');
    return;
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = path.join(filePath, 'index.html');
    const data = await readFile(filePath);
    res.writeHead(200, {
      ...headersFor(pathname),
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    const notFound = await readFile(path.join(PUBLIC_DIR, '404.html')).catch(() => Buffer.from('Not found'));
    res.writeHead(404, { ...headersFor(pathname), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : notFound);
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/contact') {
    let body = '';
    try {
      if (req.method === 'POST') body = await readBody(req, LIMITS.bodyBytes + 1024);
    } catch (error) {
      send(res, { status: error.status || 400, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: { ok: false, error: 'Your message is too large.' } });
      return;
    }
    send(res, await handleContactRequest({
      method: req.method,
      headers: req.headers,
      body,
      ip: req.socket.remoteAddress || 'unknown',
      host: req.headers.host,
    }));
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  await serveStatic(req, res, url.pathname);
});

server.listen(PORT, HOST, () => {
  const config = readConfig();
  const mode = config.dryRun
    ? 'DRY RUN: emails are printed here, nothing is sent'
    : isConfigured(config)
      ? `Gmail ready (${config.user.replace(/^(.{2}).*(@.*)$/, '$1***$2')})`
      : 'Gmail NOT configured: add GMAIL_APP_PASSWORD to .env (see .env.example)';
  console.log(`\n  Portfolio running at http://localhost:${PORT}`);
  console.log(`  Contact form: ${mode}\n`);
});
