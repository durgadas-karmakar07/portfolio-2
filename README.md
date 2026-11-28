## Durgadas Karmakar | Portfolio

Personal portfolio of **Durgadas Karmakar**, final-year B.Tech IT student (2027) and full-stack & Flutter developer.

**Live:** [durgadaskarmakarportfolio.netlify.app](https://durgadaskarmakarportfolio.netlify.app/) · [durgadas-karmakar07.github.io/portfolio-2](https://durgadas-karmakar07.github.io/portfolio-2/)

![Portfolio preview](public/assets/og-image.jpg)

## Features

- **Animated anime-room backdrop** that follows the visitor's local time (dawn, day, evening, night) with switchable weather (summer, monsoon, spring, winter). Respects the "reduce motion" system setting.
- **Projects, experience, skills and certificates**, each certificate with the original document and its credential ID.
- **Working contact form**: messages are emailed to me through Gmail, and the sender gets a short, professional confirmation email.
- Responsive from 320 px phones to wide desktops, keyboard accessible, SEO and social-preview tags.

## Tech stack

| Part | Technology |
| --- | --- |
| Frontend | HTML, CSS, vanilla JavaScript (no framework, no build step) |
| Contact API | Node.js, Nodemailer, Gmail SMTP |
| Hosting | Netlify (site + serverless function), GitHub Pages (static copy) |
| Tests | Node's built-in test runner (`node --test`) |

## Project structure

```
public/                    the website (this folder is what gets deployed)
  index.html, style.css, app.js, 404.html, assets/
lib/contact.mjs            contact-form logic: validation, spam checks, emails
netlify/functions/         Netlify Function that serves POST /api/contact
server.mjs                 local dev server (static files + /api/contact)
tests/                     automated tests
netlify.toml               Netlify build settings and security headers
.env.example               template for the local secrets file
```

## Run it locally

Requires Node.js 20.12 or newer.

```bash
npm install
cp .env.example .env        # then put your Gmail address and App Password in .env
npm start                   # http://localhost:3000
```

- `npm run dry-run` starts the same server but prints the emails in the terminal instead of sending them.
- `npm test` runs the automated tests (they never send real email).

`.env` is listed in `.gitignore`, so the Gmail address and App Password stay on your computer and are never pushed to GitHub.

### Creating a Gmail App Password

1. Turn on **2-Step Verification** for the Google account.
2. Open [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), create one named "Portfolio" and copy the 16-character code.
3. Paste it after `GMAIL_APP_PASSWORD=` in `.env` (and in Netlify, see below). It is not your normal Gmail password.

## Deploy on Netlify

1. On [app.netlify.com](https://app.netlify.com), choose **Add new site > Import an existing project** and pick this GitHub repository. The settings are read from `netlify.toml` (publish directory `public`, functions in `netlify/functions`).
2. In **Site configuration > Environment variables**, add (scope **All scopes**, same value for all deploy contexts):

   | Variable | Value |
   | --- | --- |
   | `GMAIL_USER` | the Gmail address that sends the emails |
   | `GMAIL_APP_PASSWORD` | the 16-character App Password (no quotes) |
   | `CONTACT_TO` (optional) | where messages are delivered (defaults to `GMAIL_USER`) |
   | `SITE_URL` (optional) | link used in the auto-reply |
   | `ALLOWED_ORIGINS` (optional) | extra sites allowed to call the API (GitHub Pages is allowed by default) |

3. **Redeploy** (Deploys > Trigger deploy > Deploy site). Netlify only passes new or changed variables to the function after a fresh deploy.
4. Open [`/api/contact`](https://durgadaskarmakarportfolio.netlify.app/api/contact) in a browser: it shows `"configured": true`, or the names of the settings that are still missing. Secret values are never shown.
5. The GitHub Pages copy cannot run server code, so it posts to `https://durgadaskarmakarportfolio.netlify.app/api/contact` (the `contact-endpoint` meta tag in `public/index.html`).

## How the contact form is protected

- Server-side validation and length limits on every field; HTML is escaped in emails.
- Honeypot field and a minimum fill time to stop simple bots.
- Rate limits: 5 messages per IP every 10 minutes and 3 confirmation emails per address per hour.
- The auto-reply never repeats what the visitor typed, so the form cannot be used to send spam to other people.
- CORS only allows the site itself and the GitHub Pages copy.

## Contact

[LinkedIn](https://www.linkedin.com/in/durgadas-karmakar-60ab70429) · [GitHub](https://github.com/durgadas-karmakar07) · durgadask96@gmail.com
