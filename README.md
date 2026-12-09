# Durgadas Karmakar | Portfolio

The personal website of **Durgadas Karmakar**, a full-stack and Flutter developer and final-year B.Tech IT student (2027). It shows his projects, experience, skills and certifications, and has a working contact form that delivers messages to his inbox.

**Live site:** [durgadaskarmakarportfolio.netlify.app](https://durgadaskarmakarportfolio.netlify.app/)
**Static copy:** [durgadas-karmakar07.github.io/portfolio-2](https://durgadas-karmakar07.github.io/portfolio-2/)

![Preview of the portfolio with the name Durgadas Karmakar](public/assets/og-image.jpg)

## Contents

- [The idea](#the-idea)
- [Features](#features)
- [Design](#design)
- [Tech stack](#tech-stack)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [Security](#security)
- [Testing](#testing)
- [Accessibility](#accessibility)
- [Performance](#performance)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Credits and licences](#credits-and-licences)
- [Photo credits](#photo-credits)

## The idea

The page opens on real photographs of beautiful places, from Pangong Tso and Spiti in the Himalayas to Mount Fuji and the Sydney Opera House. A new place fades in every few seconds, and a small card in the corner names it and adds a short slogan. The Day and Night switch shows the same place after dark wherever a real night photograph of it exists. Every photo is a real photograph by a credited photographer, used under a free licence; none is AI-generated.

## Features

- **Photo slideshow** in the hero: real photographs of 28 places, cross-fading every 9 seconds with a slow drift. It pauses when the hero is off screen or the tab is hidden, and starts paused for visitors whose device asks for reduced motion.
- **Place card** in the corner with the place, its region, a slogan, the photo credit and licence, and buttons to go back, pause and go forward.
- **Day and Night switch** in the header. It starts on day or night from the visitor's clock. Night mode shows only the places that have a real night photograph; switching keeps the same place whenever it has both photos, and otherwise moves on to the next place that does. No night photo is faked, filtered from a day photo or generated.
- **Selected work**: six projects, each with what it does, what Durgadas built, the tech stack and links to the live app and source code.
- **Experience timeline, skills with evidence** (every skill names the project or course where it was used) and an **about** section with education.
- **Certifications** with the original documents in an accessible viewer, credential IDs and how to verify each one.
- **Contact form** that emails Durgadas through Gmail and sends the visitor a short confirmation email.
- **Downloadable resume** (PDF), social-sharing preview image, structured data for search engines and a custom 404 page.

## Design

| Decision | Choice and reason |
| --- | --- |
| Concept | A window onto beautiful places. The photo stays fixed behind the whole page; the content scrolls over it on a frosted, see-through layer, so the photo's colours stay visible while the text stays easy to read. |
| Typography | One family, [Archivo](https://github.com/Omnibus-Type/Archivo), self-hosted as a variable font. Its width axis does the expressive work: headings are set slightly condensed and heavy; body text uses the normal width. The name sits in the header, so nothing covers the photo. |
| Colour | A deep night-blue ground (`#080c17`) so the photographs carry the colour. The accent is sky blue in day mode and moonlight blue in night mode. Status colours are used only for status. |
| Layout | Left-aligned, two columns on large screens (section title on the left, content on the right), one column on phones. Projects are a list separated by hairlines rather than identical cards. |
| Motion | One moment on page load (the photo fades in, then the text), then a slow cross-fade between places. The place card's words fade with the photo, so it never names a place before its photo is on screen. The visitor can pause it at any time, and the photo holds still while they read further down. |
| Icons | Hand-drawn line icons for each project (radar for RESCUEN, a QR code for ScanServe, a route and pin for 8SpeedyService, and so on) instead of emoji. |

## Tech stack

| Part | Technology |
| --- | --- |
| Website | HTML, CSS and vanilla JavaScript. No framework and no build step. |
| Font | Archivo variable font, self-hosted (SIL Open Font License) |
| Photos | Real photographs from Wikimedia Commons, resized to WebP with [sharp](https://sharp.pixelplumbing.com/) |
| Contact API | Node.js, [Nodemailer](https://nodemailer.com/) over Gmail SMTP |
| Hosting | Netlify (site and serverless functions), GitHub Pages (static copy) |
| Tests and CI | Node's built-in test runner, GitHub Actions |

The only runtime dependency is `nodemailer`.

## How it works

```mermaid
flowchart LR
    B[Visitor's browser] -->|HTML, CSS, JS, font, photos| N[Netlify CDN: public/]
    B -->|POST /api/contact| C[Contact function]
    C -->|SMTP over TLS| G[Gmail]
    G -->|notification| D[Durgadas's inbox]
    G -->|confirmation| V[Visitor's inbox]
    P[GitHub Pages copy] -.->|same API, allowed by CORS| C
```

**Background photos.** The list of places (name, region, slogan, the day photo and, where one exists, the night photo, each with its photographer, licence and original file) is a JSON block in `public/index.html`. The script shows one place at a time, loads the next photo in advance, and serves a 1080-pixel or 1920-pixel WebP file depending on the screen.

**Contact form.** The browser checks the fields, then sends JSON to `/api/contact`. The function validates everything again, checks for bots and rate limits, and sends two emails through Gmail: a notification to Durgadas (replying to it goes straight to the visitor) and a confirmation to the visitor. The confirmation never repeats what the visitor typed, so the form cannot be used to send spam to other people.

**GitHub Pages copy.** GitHub Pages can only host static files, so that copy sends the contact form to the Netlify function. The address is set in the `api-base` meta tag in `public/index.html`.

## Project structure

```
public/                       the website (the only folder that is deployed)
  index.html                  page markup
  style.css                   all styles
  app.js                      photo slideshow, day and night switch, navigation, certificate viewer, contact form
  404.html                    page shown for unknown addresses
  fonts/                      Archivo variable font and its licence
  assets/                     resume PDF, portrait, certificates, social preview image
  assets/places/              background photos, 1080 px and 1920 px WebP
  assets/projects/            one 16:10 picture per project, 640 px and 1280 px WebP
  .well-known/security.txt    how to report a security problem
assets-src/
  resume.html                 source of the resume PDF (print it from Chrome to A4)
lib/
  contact.mjs                 contact form: validation, spam checks, rate limits, emails
  http.mjs                    shared CORS and security-header helpers
netlify/functions/
  contact.mjs                 Netlify Function for POST /api/contact
server.mjs                    local development server (same routes and headers as Netlify)
tests/                        automated tests
netlify.toml                  Netlify build settings and security headers
.github/workflows/            CI and GitHub Pages deployment
.env.example                  template for the local secrets file
SECURITY.md                   security policy
```

## Run it locally

You need Node.js 20.12 or newer.

```bash
npm install
cp .env.example .env     # then add your Gmail address and App Password to .env
npm start                # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm start` | Runs the site with the real contact form. |
| `npm run dry-run` | Same, but emails are printed in the terminal instead of being sent. |
| `npm run dev` | Like `npm start`, restarting when `server.mjs` or `lib/` changes. |
| `npm test` | Runs every test. Tests never send email. |

The local server serves only the `public` folder and sends the same security headers as Netlify, so problems show up before deployment.

### Creating a Gmail App Password

1. Turn on **2-Step Verification** for the Google account.
2. Open [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), create an app password called "Portfolio" and copy the 16-letter code.
3. Paste it after `GMAIL_APP_PASSWORD=` in `.env`, and in Netlify (see [Deployment](#deployment)). It is not your normal Gmail password, and spaces in it do not matter.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `GMAIL_USER` | Yes | Gmail address that sends the emails |
| `GMAIL_APP_PASSWORD` | Yes | 16-letter Google App Password for that address |
| `CONTACT_TO` | No | Where new messages are delivered. Defaults to `GMAIL_USER`. |
| `SITE_URL` | No | Portfolio link in the confirmation email. Defaults to the Netlify site. |
| `ALLOWED_ORIGINS` | No | Extra websites allowed to call the API, comma-separated. The GitHub Pages copy is always allowed. |
| `MAIL_DRY_RUN` | No | Set to `1` to print emails instead of sending them. |

Locally these live in `.env`, which is listed in `.gitignore` and never committed. On Netlify they are set in the dashboard.

## Security

### Website

- **Strict Content Security Policy.** `default-src 'none'`, scripts and styles from the site only, no `unsafe-inline` and no `unsafe-eval`. The one inline style (in `404.html`) is allowed by its SHA-256 hash, and a test fails if the hash and the file ever disagree.
- **Trusted Types** (`require-trusted-types-for 'script'`): the browser blocks any attempt to inject HTML through script. The page never uses `innerHTML`; a test checks this.
- **No third-party requests.** The font and every photo are self-hosted, so visitors' browsers only ever talk to this site.
- **Other headers on every response:** HSTS (one year), `X-Frame-Options: DENY` and `frame-ancestors 'none'` against clickjacking, `X-Content-Type-Options: nosniff`, a strict `Referrer-Policy`, a `Permissions-Policy` that turns off camera, microphone, location and other features, and cross-origin isolation headers.
- All links that open a new tab use `rel="noopener"`.

### Contact API

- **Validation on the server** for every field, with length limits and a 32 KB request size limit.
- **Only from the website:** requests must come from a browser on the site itself or on the GitHub Pages copy (Origin check and CORS allow-list), and must be JSON.
- **Spam protection:** a hidden honeypot field and a minimum time to fill in the form. Bots get a normal-looking reply so they learn nothing.
- **Rate limits** at two levels: Netlify's platform limit (5 requests per minute per IP) and the function's own limits (5 messages per IP per 10 minutes, 3 confirmations per email address per hour, 60 messages per hour overall).
- **Email safety:** line breaks are removed from names and subjects (no header injection), all visitor text is HTML-escaped in the notification, and the confirmation email never repeats visitor text, apart from a first name that may contain only letters.
- **Clear, safe errors:** errors explain what to do next and never expose internal details. `GET /api/contact` shows only whether the email settings are present, never their values.

### Secrets and dependencies

- Gmail credentials live only in the git-ignored `.env` file and in Netlify's environment settings. A test scans the repository for anything that looks like an app password.
- One runtime dependency (`nodemailer`). `npm audit` runs in CI on every push.
- The GitHub Actions workflows use read-only permissions where possible.

### Privacy

- No analytics, trackers or cookies.
- Nothing is stored in the visitor's browser.
- Contact details are used only to reply.

To report a security problem, see [SECURITY.md](SECURITY.md).

## Testing

```bash
npm test
```

There are 48 automated tests, run with Node's built-in test runner:

| File | What it covers |
| --- | --- |
| `tests/contact.test.mjs` | Validation, both emails and their content, HTML escaping, header injection, honeypot and timing checks, every rate limit, CORS, Origin and JSON checks, missing settings, SMTP failures, security headers |
| `tests/places.test.mjs` | Every place has a unique id and name, a region and a short slogan, and a day photo; enough places have a night photo; every photo exists in both sizes under 600 KB, with a photographer credit, an allowed licence and a link to the original |
| `tests/server.test.mjs` | Starts the real local server: security headers, the font, the 404 page, path traversal attempts against `.env`, and the contact API end to end (dry run) |
| `tests/netlify-function.test.mjs` | Calls the Netlify Function the way Netlify does (Web `Request` in, `Response` out), including CORS preflight and the rate-limit configuration |
| `tests/security.test.mjs` | The CSP rules and 404 hash, required headers, no inline scripts or event handlers, no third-party assets, safe new-tab links, no dangerous DOM APIs, and no secrets in the repository |

Tests run in three places: locally, in GitHub Actions on every push and pull request, and on Netlify before every deploy (`npm test` is the build command), so a failing test stops a broken site from going live. GitHub Pages also deploys only after the tests pass.

## Accessibility

- Semantic landmarks and headings, a skip link, and visible keyboard focus on every control.
- The slideshow has visible Previous, Pause and Next buttons (WCAG 2.2.2), the Day and Night switch is a pair of toggle buttons, and manual changes are announced to screen readers. The certificate viewer traps focus, closes with Escape and returns focus to where you were.
- Form fields have labels, errors are linked to their fields and say how to fix the problem, and the result of sending is announced.
- A dark gradient keeps text readable on every photo, the place card has its own dark background, and "reduce motion" turns off the drift and the automatic slides.

## Performance

- Only one photo is loaded at a time, plus the next one in advance. Photos are WebP, 1080 px wide on phones and 1920 px on larger screens.
- One self-hosted variable font file (90 KB, preloaded) instead of several Google Fonts requests.
- The slideshow pauses when the hero is off screen or the tab is hidden, so no photos load in the background.
- Certificate thumbnails load lazily; full-size images load only when opened.

## Deployment

### Netlify (main site)

1. On [app.netlify.com](https://app.netlify.com), choose **Add new site, Import an existing project** and pick this repository. Netlify reads `netlify.toml`: the build command is `npm test`, the publish folder is `public` and the functions are in `netlify/functions`.
2. In **Site configuration, Environment variables**, add `GMAIL_USER` and `GMAIL_APP_PASSWORD` (scope: all scopes, same value for every deploy context). Add the optional variables if you need them.
3. Open **Deploys, Trigger deploy, Deploy site**. Netlify only gives new or changed variables to the functions after a fresh deploy.
4. Check [`/api/contact`](https://durgadaskarmakarportfolio.netlify.app/api/contact). It should show `"configured": true`; otherwise it lists the names of the missing settings.

Every push to `main` then deploys automatically after the tests pass.

### GitHub Pages (static copy)

`.github/workflows/deploy.yml` runs the tests and then publishes the `public` folder to GitHub Pages on every push to `main`. In the repository settings, set **Pages, Source** to **GitHub Actions**.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| The form says "The contact form is not configured yet" | Open `/api/contact` to see which setting is missing. Add it in Netlify, check the variable names are exact, then redeploy. |
| The form says the message could not be delivered | Gmail rejected the login. Create a new App Password for the same Gmail address as `GMAIL_USER`, update it locally and in Netlify, then redeploy. |
| The form fails on the GitHub Pages copy | Check that the `api-base` meta tag in `public/index.html` points to the Netlify site. |
| A Netlify deploy fails at the build step | A test failed. Run `npm test` locally to see which one. |

## Credits and licences

- [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type, SIL Open Font License 1.1 (see `public/fonts/Archivo-OFL.txt`).
- Background photos: see [Photo credits](#photo-credits) below.
- Interface icons are line icons in the style of [Lucide](https://lucide.dev/) (ISC licence); the project icons were drawn for this site.
- Project pictures are screens of Durgadas Karmakar's own projects, taken from their repositories, their live sites or a local run; the RESCUEN screens come from its Google Play listing (a team project published by APURBA INFOTECH).
- All other content, including the portrait and the certificates, belongs to Durgadas Karmakar.

## Photo credits

The hero shows 28 places. Every photo is a real photograph from [Wikimedia Commons](https://commons.wikimedia.org/), used under the licence shown, and resized and cropped to WebP for this site. 9 places also have a real night photograph; the others appear in day mode only, because no freely licensed night photograph of them could be found, and none was faked or generated.

The same credit, with a link to the original file, is shown on the photo itself.

| Place | Photo | Photographer | Licence | Original |
| --- | --- | --- | --- | --- |
| Mount Fuji | Day | Romain Guy | CC0 | [Mount Fuji at sunset, March 2025.jpg](https://commons.wikimedia.org/wiki/File:Mount_Fuji_at_sunset,_March_2025.jpg) |
| Mount Fuji | Night | Alpsdake | CC BY-SA 4.0 | [Mount Fuji from Laku Tanuki (at night).jpg](https://commons.wikimedia.org/wiki/File:Mount_Fuji_from_Laku_Tanuki_(at_night).jpg) |
| Oeschinen Lake | Day | Martin Thurnherr | CC BY-SA 4.0 | [Oeschinensee 0437.jpg](https://commons.wikimedia.org/wiki/File:Oeschinensee_0437.jpg) |
| Oeschinen Lake | Night | Giles Laurent | CC BY-SA 4.0 | [018 Human looking at the stars during Perseids with the Milky Way in the background Photo by Giles Laurent.jpg](https://commons.wikimedia.org/wiki/File:018_Human_looking_at_the_stars_during_Perseids_with_the_Milky_Way_in_the_background_Photo_by_Giles_Laurent.jpg) |
| Sydney Opera House and Harbour Bridge | Day | Christian Mehlführer | CC BY 2.5 | [MC Sydney Opera House.jpg](https://commons.wikimedia.org/wiki/File:MC_Sydney_Opera_House.jpg) |
| Sydney Opera House and Harbour Bridge | Night | David Iliff | CC BY-SA 3.0 | [Sydney Opera House - Dec 2008.jpg](https://commons.wikimedia.org/wiki/File:Sydney_Opera_House_-_Dec_2008.jpg) |
| Palace of Westminster and Big Ben | Day | Bjørn Erik Pedersen | CC BY-SA 4.0 | [Big Ben at sunrise, 2016.jpg](https://commons.wikimedia.org/wiki/File:Big_Ben_at_sunrise,_2016.jpg) |
| Palace of Westminster and Big Ben | Night | David Iliff | CC BY-SA 2.5 | [Palace of Westminster, London - Feb 2007.jpg](https://commons.wikimedia.org/wiki/File:Palace_of_Westminster,_London_-_Feb_2007.jpg) |
| Grand Canal and Santa Maria della Salute | Day | Paul Colin Hennig | CC BY-SA 4.0 | [The Grand Canal looking toward Santa Maria della Salute, Venice (2023).jpg](https://commons.wikimedia.org/wiki/File:The_Grand_Canal_looking_toward_Santa_Maria_della_Salute,_Venice_(2023).jpg) |
| Grand Canal and Santa Maria della Salute | Night | Miguel Mendez | CC BY 2.0 | [Santa Maria della Salute at night (14023275526).jpg](https://commons.wikimedia.org/wiki/File:Santa_Maria_della_Salute_at_night_(14023275526).jpg) |
| Meili Snow Mountain | Day | 瑞丽江的河水 | CC BY-SA 4.0 | [卡瓦格博峰 - 2025-05-10 IMG 3511.jpg](https://commons.wikimedia.org/wiki/File:%E5%8D%A1%E7%93%A6%E6%A0%BC%E5%8D%9A%E5%B3%B0_-_2025-05-10_IMG_3511.jpg) |
| Santa Maddalena | Day | Wolfgang Moroder | CC BY-SA 3.0 | [Villnöß Johanniskapelle mit Geisler.jpg](https://commons.wikimedia.org/wiki/File:Villn%C3%B6%C3%9F_Johanniskapelle_mit_Geisler.jpg) |
| Panchachuli Peaks | Day | त्रिलोक सिंह राणा | CC BY-SA 3.0 | [Panchachuli from khalia tanti Trilok2.jpg](https://commons.wikimedia.org/wiki/File:Panchachuli_from_khalia_tanti_Trilok2.jpg) |
| Valley of Flowers | Day | Rohit Sharma, edited by UnpetitproleX | CC BY-SA 4.0 | [Valley of flowers national park, Uttarakhand, India 03 (edit).jpg](https://commons.wikimedia.org/wiki/File:Valley_of_flowers_national_park,_Uttarakhand,_India_03_(edit).jpg) |
| Pangong Tso | Day | Stanzin1945 | CC BY-SA 4.0 | [Pangong Tso in eastern Ladakh(Changthang).jpg](https://commons.wikimedia.org/wiki/File:Pangong_Tso_in_eastern_Ladakh(Changthang).jpg) |
| Pangong Tso | Night | Ashwin Kumar | CC BY-SA 2.0 | [Milky Way (28527649391).jpg](https://commons.wikimedia.org/wiki/File:Milky_Way_(28527649391).jpg) |
| Spiti Valley and Key Monastery | Day | Prasad Gaude | CC BY-SA 4.0 | [Key Monastery - Spiti -Himachal Pradesh MG 6796.jpg](https://commons.wikimedia.org/wiki/File:Key_Monastery_-_Spiti_-Himachal_Pradesh_MG_6796.jpg) |
| Gurudongmar Lake | Day | Yoghya, edited by UnpetitproleX | CC BY-SA 4.0 | [Gurudongmar Lake Sikkim, India (edit).jpg](https://commons.wikimedia.org/wiki/File:Gurudongmar_Lake_Sikkim,_India_(edit).jpg) |
| Sandakphu | Day | Rajat63ghosh | CC BY-SA 4.0 | [A VIEW OF MT.KANCHANJUNGA FROM SANDAKPHU.jpg](https://commons.wikimedia.org/wiki/File:A_VIEW_OF_MT.KANCHANJUNGA_FROM_SANDAKPHU.jpg) |
| Sandakphu | Night | Mukesh Jain | CC0 | [Kanchenjunga South Peak (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Kanchenjunga_South_Peak_(Unsplash).jpg) |
| Auli | Day | Navi8apr | CC BY-SA 4.0 | [Auli mountains.jpg](https://commons.wikimedia.org/wiki/File:Auli_mountains.jpg) |
| Nubra Valley | Day | Lianguanlun | CC BY 4.0 | [Sand dunes and poplars Nubra Valley Ladakh.jpg](https://commons.wikimedia.org/wiki/File:Sand_dunes_and_poplars_Nubra_Valley_Ladakh.jpg) |
| Chandratal Lake | Day | Adarsh Patel | CC BY-SA 4.0 | [Chandra Taal (Lake), HP, India, D35 7333 nx01.jpg](https://commons.wikimedia.org/wiki/File:Chandra_Taal_(Lake),_HP,_India,_D35_7333_nx01.jpg) |
| Chandratal Lake | Night | Wiki-rjt | CC BY-SA 4.0 | [Milky Way at Chandra Taal.jpg](https://commons.wikimedia.org/wiki/File:Milky_Way_at_Chandra_Taal.jpg) |
| Yumthang Valley | Day | Ujwala Bhat | CC BY-SA 4.0 | [Yumthang Valley 2.jpg](https://commons.wikimedia.org/wiki/File:Yumthang_Valley_2.jpg) |
| Chopta and Tungnath | Day | Aditya Siva | CC0 | [Tungnath, India (32735073444).jpg](https://commons.wikimedia.org/wiki/File:Tungnath,_India_(32735073444).jpg) |
| Chopta and Tungnath | Night | Drashokk | CC BY-SA 4.0 | [Temple and shrines at Tunganath 01.jpg](https://commons.wikimedia.org/wiki/File:Temple_and_shrines_at_Tunganath_01.jpg) |
| Tawang Valley | Day | Chandrasen31 | CC BY-SA 4.0 | [Tawang Monastery from a distance.jpg](https://commons.wikimedia.org/wiki/File:Tawang_Monastery_from_a_distance.jpg) |
| Zanskar Valley | Day | Timothy A. Gonsalves | CC BY-SA 4.0 | [Road Padum Zanskar Range Jun24 A7CR 00818.jpg](https://commons.wikimedia.org/wiki/File:Road_Padum_Zanskar_Range_Jun24_A7CR_00818.jpg) |
| Sonamarg | Day | Mike Prince | CC BY 2.0 | [Sonamarg "Meadow of Gold" (14592437483).jpg](https://commons.wikimedia.org/wiki/File:Sonamarg_%22Meadow_of_Gold%22_(14592437483).jpg) |
| Chitkul | Day | Smathur910 | CC BY-SA 4.0 | [Chitkul the last village of India.jpg](https://commons.wikimedia.org/wiki/File:Chitkul_the_last_village_of_India.jpg) |
| Harsil Valley | Day | Harshit SR | CC BY-SA 4.0 | [Harsil Valley, Uttarkashi, Uttarakhand.jpg](https://commons.wikimedia.org/wiki/File:Harsil_Valley,_Uttarkashi,_Uttarakhand.jpg) |
| Gulmarg | Day | Slyronit | CC BY-SA 4.0 | [Gulmarg 3.jpg](https://commons.wikimedia.org/wiki/File:Gulmarg_3.jpg) |
| Mechuka Valley | Day | কুমুদ ঘোষ | CC BY-SA 4.0 | [Natural beauty of Mechuka, Arunachal Pradesh.jpg](https://commons.wikimedia.org/wiki/File:Natural_beauty_of_Mechuka,_Arunachal_Pradesh.jpg) |
| Kalpa and Kinnaur Kailash | Day | Anubhav Agarwal, edited by UnpetitproleX | CC BY-SA 4.0 | [Kinner Kailash Mountain Range (edited).jpg](https://commons.wikimedia.org/wiki/File:Kinner_Kailash_Mountain_Range_(edited).jpg) |
| Gurez Valley | Day | Journo Mohsin | CC BY-SA 4.0 | [Gurez Valley 04.jpg](https://commons.wikimedia.org/wiki/File:Gurez_Valley_04.jpg) |
| Tso Moriri | Day | Ingo Mehling | CC BY-SA 3.0 | [Tso Moriri - 4.jpg](https://commons.wikimedia.org/wiki/File:Tso_Moriri_-_4.jpg) |

To add a photo, put `<id>-day` or `<id>-night` WebP files (1920x1200 and 1080x1440) in `public/assets/places/`, add or update the entry in the `places-data` block in `public/index.html`, and run `npm test`.

## Contact

[durgadask96@gmail.com](mailto:durgadask96@gmail.com) · [LinkedIn](https://www.linkedin.com/in/durgadas-karmakar-60ab70429) · [GitHub](https://github.com/durgadas-karmakar07)
