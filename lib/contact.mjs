/**
 * Contact-form backend shared by the local dev server (server.mjs) and the
 * Netlify Function (netlify/functions/contact.mjs).
 *
 * For every valid message it sends two emails through Gmail SMTP:
 *   1. a notification to the portfolio owner (Reply-To is the visitor), and
 *   2. a short, professional auto-reply to the visitor.
 *
 * Credentials are read from environment variables only (GMAIL_USER and
 * GMAIL_APP_PASSWORD). Locally they live in the git-ignored .env file; on
 * Netlify they are set in Site configuration > Environment variables.
 */
import nodemailer from 'nodemailer';

/* -------------------------------------------------------------------------- */
/* Public profile used in the emails (none of this is secret)                 */
/* -------------------------------------------------------------------------- */
export const OWNER = Object.freeze({
  name: 'Durgadas Karmakar',
  role: 'Full-Stack & Flutter Developer',
  education: 'B.Tech in Information Technology (2027), Bengal College of Engineering & Technology',
  phone: '+91 96352 97320',
  github: 'https://github.com/durgadas-karmakar07',
  linkedin: 'https://www.linkedin.com/in/durgadas-karmakar-60ab70429',
  defaultSiteUrl: 'https://durgadas-karmakar07.github.io/portfolio-2/',
  // The GitHub Pages copy of the site posts to the Netlify Function, so it is allowed by default.
  defaultAllowedOrigins: 'https://durgadas-karmakar07.github.io',
});

export const LIMITS = Object.freeze({
  name: { min: 2, max: 80 },
  email: { max: 254 },
  subject: { max: 120 },
  message: { min: 10, max: 5000 },
  bodyBytes: 32 * 1024,
  minFillMs: 2500, // humans need a few seconds to fill the form; bots do not
});

const RATE_LIMITS = Object.freeze({
  perIp: { max: 5, windowMs: 10 * 60 * 1000 }, // 5 messages / 10 min / IP
  perEmail: { max: 3, windowMs: 60 * 60 * 1000 }, // 3 auto-replies / hour / address
  global: { max: 60, windowMs: 60 * 60 * 1000 }, // protects the Gmail account
});

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[A-Za-z]{2,}$/;
const CONTROL_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u{2028}\u{2029}]/gu;

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */
// Values pasted into a dashboard sometimes keep their quotes: "abc" -> abc
const unquote = (value) => String(value ?? '').trim().replace(/^(['"])(.*)\1$/s, '$2').trim();

export function readConfig(env = process.env) {
  const user = unquote(env.GMAIL_USER);
  return {
    user,
    // Google shows app passwords as "abcd efgh ijkl mnop"; the spaces are not part of it.
    pass: unquote(env.GMAIL_APP_PASSWORD).replace(/\s+/g, ''),
    to: unquote(env.CONTACT_TO) || user,
    siteUrl: unquote(env.SITE_URL) || OWNER.defaultSiteUrl,
    allowedOrigins: (unquote(env.ALLOWED_ORIGINS) || OWNER.defaultAllowedOrigins)
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    dryRun: /^(1|true|yes|on)$/i.test(unquote(env.MAIL_DRY_RUN)),
  };
}

/** Lists missing or invalid settings by name only; never includes their values. */
export function configProblems(config) {
  if (config.dryRun) return [];
  const problems = [];
  if (!config.user) problems.push('GMAIL_USER is not set');
  else if (!EMAIL_RE.test(config.user)) problems.push('GMAIL_USER is not a valid email address');
  if (!config.pass) problems.push('GMAIL_APP_PASSWORD is not set');
  else if (config.pass.length < 16) problems.push('GMAIL_APP_PASSWORD is too short (it should be the 16-letter Google App Password)');
  if (config.to && !EMAIL_RE.test(config.to)) problems.push('CONTACT_TO is not a valid email address');
  return problems;
}

export function isConfigured(config) {
  return configProblems(config).length === 0;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanSingleLine(value) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(CONTROL_CHARS, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanMultiLine(value) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_CHARS, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

/** Returns a safe first name for the greeting, or '' when the name looks odd. */
export function safeFirstName(name) {
  const first = String(name || '').trim().split(/\s+/)[0] || '';
  // Letters, accents, apostrophes and hyphens only: no dots, slashes or colons, so no links.
  return /^[\p{L}][\p{L}\p{M}'’-]{0,24}$/u.test(first) ? first : '';
}

function formatDateIST(date) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function lowerCaseHeaders(headers = {}) {
  const out = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value ?? '');
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                 */
/* -------------------------------------------------------------------------- */
export function validateSubmission(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const errors = {};

  const name = cleanSingleLine(raw.name);
  const email = cleanSingleLine(raw.email).toLowerCase();
  const subject = cleanSingleLine(raw.subject);
  const message = cleanMultiLine(raw.message);

  if (name.length < LIMITS.name.min) errors.name = 'Please enter your name.';
  else if (name.length > LIMITS.name.max) errors.name = `Please keep your name under ${LIMITS.name.max} characters.`;

  if (!email) errors.email = 'Please enter your email address.';
  else if (email.length > LIMITS.email.max || !EMAIL_RE.test(email)) errors.email = 'Please enter a valid email address.';

  if (subject.length > LIMITS.subject.max) errors.subject = `Please keep the subject under ${LIMITS.subject.max} characters.`;

  if (message.length < LIMITS.message.min) errors.message = `Please write a little more (at least ${LIMITS.message.min} characters).`;
  else if (message.length > LIMITS.message.max) errors.message = `Please keep your message under ${LIMITS.message.max} characters.`;

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    data: { name, email, subject, message },
  };
}

/** Honeypot + timing checks. Returns a reason string when it looks like a bot. */
export function detectSpam(input) {
  const raw = input && typeof input === 'object' ? input : {};
  if (typeof raw.website === 'string' && raw.website.trim() !== '') return 'honeypot';
  const elapsed = Number(raw.elapsedMs);
  if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < LIMITS.minFillMs) return 'too-fast';
  return '';
}

/* -------------------------------------------------------------------------- */
/* Rate limiting (best effort: in-memory per server / function instance)      */
/* -------------------------------------------------------------------------- */
const hits = new Map();

function overLimit(key, { max, windowMs }, now) {
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  hits.set(key, recent);
  return recent.length >= max;
}

function recordHit(key, now) {
  const list = hits.get(key) || [];
  list.push(now);
  hits.set(key, list);
}

export function resetRateLimits() {
  hits.clear();
}

/* -------------------------------------------------------------------------- */
/* Email content                                                              */
/* -------------------------------------------------------------------------- */
export function buildOwnerNotification(data, config, now = new Date()) {
  const subjectLine = data.subject || 'New enquiry';
  const received = formatDateIST(now);

  const text = [
    'New message from your portfolio contact form',
    '',
    `Name:     ${data.name}`,
    `Email:    ${data.email}`,
    `Subject:  ${subjectLine}`,
    `Received: ${received} (IST)`,
    '',
    'Message:',
    data.message,
    '',
    '--',
    `Reply to this email to answer ${data.name} directly.`,
  ].join('\n');

  const row = (label, value) => `
          <tr>
            <td style="padding:6px 12px 6px 0;color:#64748b;font-size:13px;white-space:nowrap;vertical-align:top;">${label}</td>
            <td style="padding:6px 0;color:#0f172a;font-size:14px;">${value}</td>
          </tr>`;

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr>
        <td style="background:#0f172a;padding:18px 24px;color:#ffffff;font-size:16px;font-weight:600;">New portfolio message</td>
      </tr>
      <tr>
        <td style="padding:20px 24px;">
          <table role="presentation" cellpadding="0" cellspacing="0">${row('Name', escapeHtml(data.name))}${row(
            'Email',
            `<a href="mailto:${escapeHtml(data.email)}" style="color:#0369a1;">${escapeHtml(data.email)}</a>`,
          )}${row('Subject', escapeHtml(subjectLine))}${row('Received', `${escapeHtml(received)} (IST)`)}
          </table>
          <div style="margin-top:16px;padding:16px;background:#f8fafc;border-left:3px solid #0ea5e9;border-radius:6px;color:#0f172a;font-size:14px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(data.message)}</div>
          <p style="margin:18px 0 0;color:#64748b;font-size:12px;">Reply to this email to answer ${escapeHtml(data.name)} directly.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    from: { name: `${data.name} via Portfolio`.slice(0, 100), address: config.user },
    to: config.to,
    replyTo: { name: data.name, address: data.email },
    subject: `Portfolio message: ${subjectLine}`.slice(0, 160),
    text,
    html,
  };
}

/**
 * Auto-reply to the visitor. On purpose it never repeats what the visitor
 * typed (apart from a validated first name), so the form cannot be abused to
 * send spam text to other people from the owner's Gmail address.
 */
export function buildAutoReply(data, config) {
  const firstName = safeFirstName(data.name);
  const greeting = firstName ? `Hi ${firstName},` : 'Hello,';
  const site = config.siteUrl;

  const text = [
    greeting,
    '',
    'Thank you for reaching out through my portfolio. This is a quick confirmation that your message has reached me.',
    '',
    `I read every message personally and usually reply within 24–48 hours. If your enquiry is urgent, you can also call or WhatsApp me on ${OWNER.phone}.`,
    '',
    'In the meantime, you are welcome to look through my work:',
    `  Portfolio: ${site}`,
    `  GitHub:    ${OWNER.github}`,
    `  LinkedIn:  ${OWNER.linkedin}`,
    '',
    'Best regards,',
    OWNER.name,
    OWNER.role,
    OWNER.education,
    '',
    '--',
    'You received this one-time confirmation because this email address was entered in the contact form on my portfolio. If you did not send a message, please ignore this email.',
  ].join('\n');

  const button = (href, label) =>
    `<a href="${escapeHtml(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:9px 16px;border-radius:999px;background:#e0f2fe;color:#075985;font-size:13px;font-weight:600;text-decoration:none;">${label}</a>`;

  const html = `<!doctype html>
<html lang="en">
  <head><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr>
        <td style="background:linear-gradient(135deg,#0f172a,#1e3a8a);padding:26px 28px;">
          <div style="color:#ffffff;font-size:20px;font-weight:700;">${escapeHtml(OWNER.name)}</div>
          <div style="color:#bae6fd;font-size:13px;margin-top:4px;">${escapeHtml(OWNER.role)}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;color:#1e293b;font-size:15px;line-height:1.65;">
          <p style="margin:0 0 14px;">${escapeHtml(greeting)}</p>
          <p style="margin:0 0 14px;">Thank you for reaching out through my portfolio. This is a quick confirmation that your message has reached me.</p>
          <p style="margin:0 0 14px;">I read every message personally and usually reply within <strong>24–48 hours</strong>. If your enquiry is urgent, you can also call or WhatsApp me on <strong>${escapeHtml(OWNER.phone)}</strong>.</p>
          <p style="margin:0 0 12px;">In the meantime, you are welcome to look through my work:</p>
          <div>${button(site, 'Portfolio')}${button(OWNER.github, 'GitHub')}${button(OWNER.linkedin, 'LinkedIn')}</div>
          <p style="margin:18px 0 0;">Best regards,<br><strong>${escapeHtml(OWNER.name)}</strong><br><span style="color:#64748b;font-size:13px;">${escapeHtml(OWNER.education)}</span></p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background:#f8fafc;color:#94a3b8;font-size:12px;line-height:1.5;">You received this one-time confirmation because this email address was entered in the contact form on my portfolio. If you did not send a message, please ignore this email.</td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    from: { name: OWNER.name, address: config.user },
    to: data.email,
    replyTo: config.to || config.user,
    subject: `Thanks for getting in touch – ${OWNER.name}`,
    text,
    html,
    headers: {
      'Auto-Submitted': 'auto-replied', // RFC 3834: stops auto-reply loops
      'X-Auto-Response-Suppress': 'All',
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Transport                                                                  */
/* -------------------------------------------------------------------------- */
let cachedTransport = null;
let cachedKey = '';

function printDryRun(label, mail) {
  const addr = (a) => (a && typeof a === 'object' ? `${a.name} <${a.address}>` : String(a));
  console.info(
    [
      `\n----- [dry run] ${label} -----`,
      `From:     ${addr(mail.from)}`,
      `To:       ${addr(mail.to)}`,
      `Reply-To: ${addr(mail.replyTo)}`,
      `Subject:  ${mail.subject}`,
      '',
      mail.text,
      '-'.repeat(40),
    ].join('\n'),
  );
}

export function getTransport(config) {
  if (config.dryRun) return nodemailer.createTransport({ jsonTransport: true });
  const key = `${config.user}:${config.pass}`;
  if (!cachedTransport || cachedKey !== key) {
    cachedTransport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: config.user, pass: config.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    cachedKey = key;
  }
  return cachedTransport;
}

/* -------------------------------------------------------------------------- */
/* CORS                                                                       */
/* -------------------------------------------------------------------------- */
function resolveCors(origin, host, config) {
  if (!origin) return { allowed: true, headers: {} }; // same-origin form posts, curl, server-to-server
  let originHost = '';
  try {
    originHost = new URL(origin).host;
  } catch {
    return { allowed: false, headers: {} };
  }
  const sameOrigin = Boolean(host) && originHost === host;
  const listed = config.allowedOrigins.includes(origin.replace(/\/+$/, ''));
  if (!sameOrigin && !listed) return { allowed: false, headers: { Vary: 'Origin' } };
  return {
    allowed: true,
    headers: listed
      ? {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Accept',
          'Access-Control-Max-Age': '86400',
          Vary: 'Origin',
        }
      : { Vary: 'Origin' },
  };
}

/* -------------------------------------------------------------------------- */
/* Request handler                                                            */
/* -------------------------------------------------------------------------- */
/**
 * @param {object} req
 * @param {string} req.method
 * @param {object} req.headers    plain object (any casing)
 * @param {string} req.body       raw request body
 * @param {string} [req.ip]       client IP for rate limiting
 * @param {string} [req.host]     host the request was sent to (for same-origin checks)
 * @param {object} [req.env]      environment variables (defaults to process.env)
 * @param {object} [req.transport] nodemailer-like transport (tests inject a fake)
 * @param {number} [req.now]
 * @returns {Promise<{status:number, headers:object, body:object|null}>}
 */
export async function handleContactRequest({
  method = 'GET',
  headers = {},
  body = '',
  ip = 'unknown',
  host,
  env = process.env,
  transport,
  now = Date.now(),
} = {}) {
  const h = lowerCaseHeaders(headers);
  const config = readConfig(env);
  const cors = resolveCors(h.origin, host || h['x-forwarded-host'] || h.host, config);
  const reply = (status, payload, extra = {}) => ({
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...cors.headers,
      ...extra,
    },
    body: payload,
  });

  if (method === 'OPTIONS') {
    return cors.allowed
      ? { status: 204, headers: { ...cors.headers, 'Cache-Control': 'no-store' }, body: null }
      : reply(403, { ok: false, error: 'This origin is not allowed to use the contact form.' });
  }
  // Opening /api/contact in a browser shows whether the email settings are in place.
  if (method === 'GET') {
    const problems = configProblems(config);
    return reply(200, {
      ok: true,
      service: 'contact-form',
      configured: problems.length === 0,
      ...(config.dryRun ? { dryRun: true } : {}),
      ...(problems.length
        ? {
            problems,
            hint: 'Add these in Netlify > Site configuration > Environment variables (scope: Functions or All scopes), then redeploy the site.',
          }
        : {}),
    });
  }
  if (method !== 'POST') return reply(405, { ok: false, error: 'Method not allowed.' }, { Allow: 'GET, POST, OPTIONS' });
  if (!cors.allowed) return reply(403, { ok: false, error: 'This origin is not allowed to use the contact form.' });

  const rawBody = typeof body === 'string' ? body : '';
  if (Buffer.byteLength(rawBody, 'utf8') > LIMITS.bodyBytes) {
    return reply(413, { ok: false, error: 'Your message is too large.' });
  }

  let input;
  try {
    input = JSON.parse(rawBody || '{}');
  } catch {
    return reply(400, { ok: false, error: 'Invalid request format.' });
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return reply(400, { ok: false, error: 'Invalid request format.' });
  }

  // Bots get a normal-looking success so they do not learn what was blocked.
  const spamReason = detectSpam(input);
  if (spamReason) {
    console.warn(`[contact] dropped suspected spam (${spamReason})`);
    return reply(200, { ok: true, message: 'Thank you! Your message has been sent.' });
  }

  const { ok, errors, data } = validateSubmission(input);
  if (!ok) {
    return reply(422, { ok: false, error: 'Please check the highlighted fields.', fields: errors });
  }

  const ipKey = `ip:${ip}`;
  const emailKey = `email:${data.email}`;
  if (overLimit(ipKey, RATE_LIMITS.perIp, now) || overLimit(emailKey, RATE_LIMITS.perEmail, now)) {
    return reply(429, {
      ok: false,
      error: 'You have sent several messages in a short time. Please wait a few minutes and try again.',
    }, { 'Retry-After': '600' });
  }
  if (overLimit('global', RATE_LIMITS.global, now)) {
    return reply(503, {
      ok: false,
      error: 'The contact form is busy right now. Please try again later or email me directly.',
    }, { 'Retry-After': '900' });
  }

  const problems = configProblems(config);
  if (problems.length) {
    console.error(`[contact] not configured: ${problems.join('; ')}`);
    return reply(500, {
      ok: false,
      code: 'NOT_CONFIGURED',
      error: 'The contact form is not configured yet. Please email me directly instead.',
      problems,
    });
  }

  const mailer = transport || getTransport(config);
  const notification = buildOwnerNotification(data, config, new Date(now));
  const autoReply = buildAutoReply(data, config);

  try {
    await mailer.sendMail(notification);
    if (config.dryRun) printDryRun('Notification to you', notification);
  } catch (error) {
    console.error('[contact] could not deliver notification:', error?.code || '', error?.message || error);
    return reply(502, {
      ok: false,
      error: 'Sorry, your message could not be sent right now. Please try again in a moment or email me directly.',
    });
  }

  recordHit(ipKey, now);
  recordHit(emailKey, now);
  recordHit('global', now);

  let autoReplySent = true;
  try {
    await mailer.sendMail(autoReply);
    if (config.dryRun) printDryRun('Auto-reply to visitor', autoReply);
  } catch (error) {
    // The owner already has the message, so this still counts as a success.
    autoReplySent = false;
    console.warn('[contact] auto-reply failed:', error?.code || '', error?.message || error);
  }

  console.info(`[contact] message delivered${config.dryRun ? ' (dry run)' : ''}; auto-reply ${autoReplySent ? 'sent' : 'failed'}`);
  return reply(200, {
    ok: true,
    autoReply: autoReplySent,
    message: autoReplySent
      ? 'Thank you! Your message has been sent. A confirmation email is on its way to your inbox.'
      : 'Thank you! Your message has been sent.',
  });
}
