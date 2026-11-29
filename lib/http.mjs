/**
 * Small HTTP helpers shared by the API handlers (contact form and live weather).
 */

/** The GitHub Pages copy of the site calls the Netlify API, so it is allowed by default. */
export const DEFAULT_ALLOWED_ORIGINS = 'https://durgadas-karmakar07.github.io';

/** Added to every API response. Static files get their headers from netlify.toml. */
export const API_SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
});

/** Values pasted into a dashboard sometimes keep their quotes: "abc" -> abc */
export function unquote(value) {
  return String(value ?? '')
    .trim()
    .replace(/^(['"])(.*)\1$/s, '$2')
    .trim();
}

/** Comma-separated list of extra origins (from ALLOWED_ORIGINS) plus the default. */
export function parseAllowedOrigins(value) {
  return (unquote(value) || DEFAULT_ALLOWED_ORIGINS)
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function lowerCaseHeaders(headers = {}) {
  const out = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value ?? '');
  }
  return out;
}

/**
 * Decides whether a browser on `origin` may call an API served from `host`.
 *  - no Origin header: not a cross-origin browser request (handlers decide what to do)
 *  - same origin as the API: allowed, no CORS headers needed
 *  - listed origin: allowed, with CORS headers
 *  - anything else: refused
 */
export function resolveCors(origin, host, allowedOrigins, methods = 'POST, OPTIONS') {
  if (!origin) return { allowed: true, headers: {} };
  let originHost = '';
  try {
    originHost = new URL(origin).host;
  } catch {
    return { allowed: false, headers: { Vary: 'Origin' } };
  }
  const sameOrigin = Boolean(host) && originHost === host;
  const listed = allowedOrigins.includes(origin.replace(/\/+$/, ''));
  if (!sameOrigin && !listed) return { allowed: false, headers: { Vary: 'Origin' } };
  if (!listed) return { allowed: true, headers: { Vary: 'Origin' } };
  return {
    allowed: true,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': methods,
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  };
}
