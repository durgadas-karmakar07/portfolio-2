/**
 * Netlify Function: /api/contact
 *
 *   POST  sends the message (notification to the owner + auto-reply to the visitor)
 *   GET   shows whether the email settings are in place (no secret values are shown)
 *
 * Thin adapter around lib/contact.mjs. Set these in Netlify
 * (Site configuration > Environment variables, scope "All scopes" or "Functions"),
 * never in the repository, and redeploy after changing them:
 *   GMAIL_USER, GMAIL_APP_PASSWORD          (required)
 *   CONTACT_TO, SITE_URL, ALLOWED_ORIGINS   (optional, see .env.example)
 */
import { handleContactRequest } from '../../lib/contact.mjs';

const SETTINGS = ['GMAIL_USER', 'GMAIL_APP_PASSWORD', 'CONTACT_TO', 'SITE_URL', 'ALLOWED_ORIGINS', 'MAIL_DRY_RUN'];

// Read settings from process.env, falling back to the Netlify.env API of Functions v2.
function readEnv() {
  const env = { ...process.env };
  const netlifyEnv = globalThis.Netlify?.env;
  for (const key of SETTINGS) {
    if (!env[key] && typeof netlifyEnv?.get === 'function') {
      const value = netlifyEnv.get(key);
      if (value) env[key] = value;
    }
  }
  return env;
}

export default async function contact(req, context) {
  const url = new URL(req.url);
  const result = await handleContactRequest({
    method: req.method,
    headers: Object.fromEntries(req.headers),
    body: req.method === 'POST' ? await req.text() : '',
    ip: context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown',
    host: url.host,
    env: readEnv(),
  });

  return new Response(result.body === null ? null : JSON.stringify(result.body), {
    status: result.status,
    headers: result.headers,
  });
}

export const config = {
  path: '/api/contact',
  // Netlify's own rate limit (shared by all function instances): 5 requests per minute per IP.
  // The handler also limits per IP, per email address and overall.
  rateLimit: {
    windowLimit: 5,
    windowSize: 60,
    aggregateBy: ['ip', 'domain'],
  },
};
