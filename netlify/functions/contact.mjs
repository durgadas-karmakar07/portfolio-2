/**
 * Netlify Function: POST /api/contact
 *
 * Thin adapter around lib/contact.mjs. Set these in Netlify
 * (Site configuration > Environment variables), never in the repository:
 *   GMAIL_USER, GMAIL_APP_PASSWORD   (required)
 *   CONTACT_TO, SITE_URL, ALLOWED_ORIGINS   (optional, see .env.example)
 */
import { handleContactRequest } from '../../lib/contact.mjs';

export default async function contact(req, context) {
  const url = new URL(req.url);
  const result = await handleContactRequest({
    method: req.method,
    headers: Object.fromEntries(req.headers),
    body: req.method === 'POST' ? await req.text() : '',
    ip: context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown',
    host: url.host,
    env: process.env,
  });

  return new Response(result.body === null ? null : JSON.stringify(result.body), {
    status: result.status,
    headers: result.headers,
  });
}

export const config = { path: '/api/contact' };
