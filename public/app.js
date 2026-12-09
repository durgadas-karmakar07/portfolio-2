/**
 * Durgadas Karmakar | Portfolio scripts
 *
 *  1. Hero photos: real photographs of beautiful places that cross-fade every few
 *     seconds. Every place has a day photo; places with a real night photo also
 *     appear in night mode
 *  2. Header: solid background after scrolling, mobile menu, current section
 *  3. Certificate viewer
 *  4. Contact form posting to /api/contact
 *
 * No innerHTML anywhere: the page runs under a Trusted Types policy.
 */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const body = document.body;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // On GitHub Pages (static hosting) the API lives on the Netlify site.
  const API_BASE = (() => {
    const remote = ($('meta[name="api-base"]')?.content || '').trim().replace(/\/+$/, '');
    const staticHost = window.location.hostname.endsWith('github.io') || window.location.protocol === 'file:';
    return staticHost ? remote : '';
  })();

  /* ========================================================================
     1. Hero photos
     ======================================================================== */
  const SLIDE_MS = 9000;
  const SAFE_SRC = /^assets\/places\/[a-z0-9-]+$/;
  const SAFE_SOURCE = /^https:\/\/(commons\.wikimedia\.org|www\.flickr\.com|flickr\.com)\//;

  const places = (() => {
    try {
      const list = JSON.parse($('#places-data')?.textContent || '[]');
      const photoOk = (p) => Boolean(p) && SAFE_SRC.test(p.src) && SAFE_SOURCE.test(p.source)
        && typeof p.credit === 'string' && typeof p.license === 'string';
      return list
        .filter((place) => place && typeof place.name === 'string' && photoOk(place.day))
        .map((place) => ({ ...place, night: photoOk(place.night) ? place.night : null }));
    } catch {
      return [];
    }
  })();

  const buffers = [$('#hero-photo-a'), $('#hero-photo-b')];
  const placeBox = $('.place');
  const progress = $('#place-progress');
  const pauseButton = $('#place-pause');
  const modeButtons = $$('.mode-switch button');

  // A quiet live region, used only when the visitor changes the photo themselves
  const announcer = document.createElement('p');
  announcer.className = 'visually-hidden';
  announcer.setAttribute('role', 'status');
  placeBox?.append(announcer);

  let mode = (() => {
    const hour = new Date().getHours();
    return hour >= 6 && hour < 18 ? 'day' : 'night';
  })();
  let index = Math.floor(Math.random() * Math.max(places.length, 1));
  let active = 0;
  let loadToken = 0;
  let failures = 0;
  let paused = reduceMotion.matches; // no automatic movement for people who asked for less motion
  let heroVisible = true;
  let timer = 0;
  let slideStart = 0;
  let remaining = SLIDE_MS;

  // Each photo has a wide crop (1920x1200) and a tall crop for phones (1080x1440).
  const portrait = window.matchMedia('(max-aspect-ratio: 1/1)');
  const photoUrl = (photo) => `${photo.src}-${portrait.matches ? '1080' : '1920'}.webp`;

  // Not every place has a real night photo, so night mode shows fewer places.
  const inMode = (place, m = mode) => Boolean(place[m]);
  const modeCount = () => places.filter((place) => inMode(place)).length;

  // The first place from `from` onwards (or backwards) that has a photo for the mode
  function findPlace(from, step = 1) {
    const n = places.length;
    for (let k = 0; k < n; k += 1) {
      const i = (((from + k * step) % n) + n) % n;
      if (inMode(places[i])) return i;
    }
    return -1;
  }

  function preload(from) {
    const i = findPlace(from);
    if (i >= 0) new Image().src = photoUrl(places[i][mode]);
  }

  function running() {
    return !paused && heroVisible && !document.hidden && modeCount() > 1;
  }

  function stopTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
      remaining = Math.max(0, remaining - (performance.now() - slideStart));
    }
  }

  function startTimer() {
    if (timer || !running()) return;
    slideStart = performance.now();
    timer = setTimeout(() => {
      timer = 0;
      show(index + 1);
    }, remaining);
  }

  function syncPlayback() {
    placeBox?.classList.toggle('is-paused', !running());
    if (running()) startTimer();
    else stopTimer();
  }

  function setCredit(photo) {
    const credit = $('#place-credit');
    const link = document.createElement('a');
    link.href = photo.source;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = photo.credit;
    const license = document.createElement('span');
    license.className = 'place-license';
    license.textContent = photo.license;
    credit.replaceChildren('Photo by ', link, ', ', license);
  }

  // The words fade out and back in while the photos cross-fade, so the card
  // never names a place before its photo is on screen.
  let captionTimer = 0;
  function updateCaption(place, photo, announce) {
    const position = places.slice(0, index + 1).filter((p) => inMode(p)).length;
    const count = `${position} of ${modeCount()}`;
    const message = `${place.name}, ${place.region}. ${mode === 'night' ? 'Night' : 'Day'} photo.`;
    const apply = () => {
      $('#place-name').textContent = place.name;
      $('#place-region').textContent = place.region;
      $('#place-slogan').textContent = `“${place.slogan}”`;
      setCredit(photo);
      $('#place-count').textContent = count;
      if (announce) announcer.textContent = message;
      placeBox?.classList.remove('is-changing');
    };
    clearTimeout(captionTimer);
    if (reduceMotion.matches || !placeBox) {
      apply();
      return;
    }
    placeBox.classList.add('is-changing');
    captionTimer = setTimeout(apply, 450);
  }

  function restartProgress() {
    if (!progress) return;
    progress.classList.remove('is-running');
    void progress.offsetWidth; // restart the CSS animation
    progress.style.setProperty('--slide-time', `${SLIDE_MS}ms`);
    if (!reduceMotion.matches) progress.classList.add('is-running');
  }

  // Shows the place at `target`, or the next one that has a photo for the mode.
  // Switching between day and night keeps the same place whenever it has both.
  function show(target, { announce = false, step = 1 } = {}) {
    const found = findPlace(target, step);
    if (found < 0) return;
    index = found;
    const place = places[index];
    const photo = place[mode];
    const token = ++loadToken;
    const incoming = buffers[1 - active];
    const outgoing = buffers[active];

    clearTimeout(timer);
    timer = 0;

    const reveal = () => {
      if (token !== loadToken) return; // a newer photo was requested meanwhile
      incoming.classList.add('is-active', 'is-drifting');
      outgoing.classList.remove('is-active');
      active = 1 - active;
      failures = 0;
      updateCaption(place, photo, announce);
      remaining = SLIDE_MS;
      restartProgress();
      syncPlayback();
      preload(index + 1);
    };

    incoming.classList.remove('is-drifting', 'is-active');
    void incoming.offsetWidth;
    incoming.src = photoUrl(photo);
    if (incoming.complete && incoming.naturalWidth) reveal();
    else {
      incoming.onload = reveal;
      incoming.onerror = () => {
        failures += 1;
        if (token === loadToken && failures < places.length) show(index + step, { announce, step });
      };
    }
  }

  function setMode(next) {
    if (next !== 'day' && next !== 'night') return;
    modeButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mode === next)));
    body.dataset.time = next;
    if (next === mode && buffers[active].src) return;
    mode = next;
    show(index, { announce: true });
  }

  function setPaused(value) {
    paused = value;
    const label = paused ? 'Play the slideshow' : 'Pause the slideshow';
    $('#place-pause-label').textContent = label;
    pauseButton.querySelector('use')?.setAttribute('href', paused ? '#i-play' : '#i-pause');
    syncPlayback();
  }

  if (places.length) {
    modeButtons.forEach((button) => button.addEventListener('click', () => setMode(button.dataset.mode)));
    $('#place-prev')?.addEventListener('click', () => show(index - 1, { announce: true, step: -1 }));
    $('#place-next')?.addEventListener('click', () => show(index + 1, { announce: true }));
    pauseButton?.addEventListener('click', () => setPaused(!paused));
    document.addEventListener('visibilitychange', syncPlayback);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        heroVisible = entry.isIntersecting;
        body.classList.toggle('hero-hidden', !heroVisible);
        syncPlayback();
      }).observe($('#top'));
    }

    setPaused(paused);
    setMode(mode);
  } else if (placeBox) {
    placeBox.hidden = true;
  }

  /* ========================================================================
     2. Header: solid after scrolling, mobile menu, current section
     ======================================================================== */
  const header = $('#site-header');
  const nav = $('#site-nav');
  const menuButton = $('#menu-button');

  // Solid background as soon as the page moves, so the links stay readable over the content
  function updateHeader() {
    const menuOpen = nav.classList.contains('is-open');
    header.classList.toggle('is-solid', window.scrollY > 24 || menuOpen);
  }

  let headerQueued = false;
  const queueHeader = () => {
    if (headerQueued) return;
    headerQueued = true;
    requestAnimationFrame(() => {
      headerQueued = false;
      updateHeader();
    });
  };
  window.addEventListener('scroll', queueHeader, { passive: true });
  window.addEventListener('resize', queueHeader);
  updateHeader();

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    updateHeader();
  }

  menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  window.matchMedia('(min-width: 981px)').addEventListener?.('change', (event) => {
    if (event.matches) setMenu(false);
  });

  if ('IntersectionObserver' in window) {
    const navLinks = $$('.site-nav a[href^="#"]');
    const linkFor = new Map(navLinks.map((link) => [link.getAttribute('href').slice(1), link]));
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((link) => link.removeAttribute('aria-current'));
          linkFor.get(entry.target.id)?.setAttribute('aria-current', 'true');
        });
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    $$('main section[id]').forEach((section) => spy.observe(section));
  }

  /* ========================================================================
     3. Certificate viewer (and Escape for whatever is open)
     ======================================================================== */
  const modal = $('#cert-modal');
  const dialog = modal.querySelector('.modal-dialog');
  let certTrigger = null;

  function trapFocus(event) {
    const items = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', dialog).filter(
      (el) => el.offsetParent !== null,
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function openCertificate(card, trigger) {
    const data = card.dataset;
    $('#cert-modal-name').textContent = data.certName || '';
    $('#cert-modal-issuer').textContent = data.certIssuer || '';
    $('#cert-modal-date').textContent = data.certDate || '';
    $('#cert-modal-id-row').hidden = !data.certId;
    $('#cert-modal-id').textContent = data.certId || '';

    const img = $('#cert-modal-img');
    img.src = data.certImg;
    img.alt = `Certificate: ${data.certName}, issued by ${data.certIssuer}`;
    $('#cert-modal-open').href = data.certImg;

    const note = $('#cert-modal-note');
    note.textContent = data.certNote ? `${data.certNote} ` : '';
    if (data.certVerify) {
      const url = new URL(data.certVerify);
      const link = document.createElement('a');
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (data.certVerifyLabel) {
        // A direct link to this one credential, so no ID needs to be typed in
        link.textContent = data.certVerifyLabel;
        note.append(data.certVerifyPrefix || 'Verify it on ', link, '.');
      } else {
        link.textContent = `${url.host}${url.pathname}`;
        note.append('Verify it at ', link, ' with the credential ID.');
      }
    }

    certTrigger = trigger;
    modal.hidden = false;
    body.classList.add('is-locked');
    dialog.focus();
  }

  function closeCertificate() {
    modal.hidden = true;
    body.classList.remove('is-locked');
    $('#cert-modal-img').removeAttribute('src');
    certTrigger?.focus();
  }

  $$('.cert-open').forEach((button) =>
    button.addEventListener('click', () => openCertificate(button.closest('[data-cert-img]'), button)),
  );
  modal.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-modal]')) closeCertificate();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!modal.hidden) closeCertificate();
      else if (nav.classList.contains('is-open')) {
        setMenu(false);
        menuButton.focus();
      }
      return;
    }
    if (event.key === 'Tab' && !modal.hidden) trapFocus(event);
  });

  /* ========================================================================
     4. Contact form
     ======================================================================== */
  const OWNER_EMAIL = 'durgadask96@gmail.com';
  const EMAIL_RE = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[A-Za-z]{2,}$/;
  const form = $('#contact-form');

  if (form) {
    const fields = {
      name: $('#form-name'),
      email: $('#form-email'),
      subject: $('#form-subject'),
      message: $('#form-message'),
    };
    const honeypot = $('#form-website');
    const submit = $('#form-submit');
    const submitLabel = submit.querySelector('.form-submit-label');
    const submitIcon = submit.querySelector('.icon');
    const statusBox = $('#form-status');
    const counter = $('#message-count');
    let attempted = false;

    const rules = {
      name: (v) => (v.trim().length < 2 ? 'Enter your name.' : ''),
      email: (v) => {
        if (!v.trim()) return 'Enter your email address so I can reply.';
        return EMAIL_RE.test(v.trim()) ? '' : 'Enter an email address like name@example.com.';
      },
      subject: (v) => (v.trim().length > 120 ? 'Keep the subject under 120 characters.' : ''),
      message: (v) => (v.trim().length < 10 ? 'Write at least 10 characters.' : ''),
    };

    const setError = (name, message) => {
      const input = fields[name];
      if (!input) return;
      input.closest('.field').classList.toggle('has-error', Boolean(message));
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      $(`#${name}-error`).textContent = message || '';
    };

    const validate = () => {
      let firstInvalid = null;
      for (const [name, rule] of Object.entries(rules)) {
        const message = rule(fields[name].value);
        setError(name, message);
        if (message && !firstInvalid) firstInvalid = fields[name];
      }
      return firstInvalid;
    };

    const updateCounter = () => {
      counter.textContent = fields.message.value.length.toLocaleString('en-IN');
    };

    Object.entries(fields).forEach(([name, input]) => {
      input.addEventListener('input', () => {
        if (attempted) setError(name, rules[name](input.value));
        if (name === 'message') updateCounter();
      });
    });

    function svgIcon(id) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'icon');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(ns, 'use');
      use.setAttribute('href', `#${id}`);
      svg.append(use);
      return svg;
    }

    function showStatus(type, parts) {
      const text = document.createElement('p');
      text.append(...parts);
      statusBox.className = `form-status is-${type}`;
      statusBox.replaceChildren(svgIcon(type === 'success' ? 'i-check' : 'i-alert'), text);
      statusBox.hidden = false;
    }

    function emailLink() {
      const a = document.createElement('a');
      a.href = `mailto:${OWNER_EMAIL}`;
      a.textContent = OWNER_EMAIL;
      return a;
    }

    function setSending(sending) {
      submit.disabled = sending;
      submit.setAttribute('aria-busy', String(sending));
      submitLabel.textContent = sending ? 'Sending…' : 'Send message';
      submitIcon.classList.toggle('visually-hidden', sending);
      submit.querySelector('.spinner')?.remove();
      if (sending) {
        const spinner = document.createElement('span');
        spinner.className = 'spinner';
        spinner.setAttribute('aria-hidden', 'true');
        submit.prepend(spinner);
      }
    }

    async function send(payload) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      let response;
      try {
        response = await fetch(`${API_BASE}/api/contact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } catch (error) {
        throw Object.assign(new Error('network'), {
          userMessage:
            error.name === 'AbortError'
              ? 'The server took too long to answer, so your message may not have been sent.'
              : 'Your message was not sent because the server could not be reached. Check your connection and try again.',
        });
      } finally {
        clearTimeout(timeout);
      }
      let data = {};
      try {
        data = await response.json();
      } catch {
        /* not JSON, for example an error page */
      }
      if (!response.ok || !data.ok) {
        throw Object.assign(new Error('rejected'), {
          userMessage: data.error || 'Your message could not be delivered right now.',
          fields: data.fields,
        });
      }
      return data;
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      attempted = true;
      statusBox.hidden = true;

      const firstInvalid = validate();
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      setSending(true);
      try {
        const result = await send({
          name: fields.name.value.trim(),
          email: fields.email.value.trim(),
          subject: fields.subject.value.trim(),
          message: fields.message.value.trim(),
          website: honeypot?.value || '',
          elapsedMs: Math.round(performance.now()),
        });
        showStatus('success', [result.message || 'Message sent.']);
        form.reset();
        attempted = false;
        Object.keys(fields).forEach((name) => setError(name, ''));
        updateCounter();
      } catch (error) {
        if (error.fields) {
          Object.entries(error.fields).forEach(([name, message]) => setError(name, message));
          showStatus('error', [error.userMessage]);
          Object.keys(error.fields).map((name) => fields[name]).find(Boolean)?.focus();
        } else {
          showStatus('error', [`${error.userMessage} You can also email me at `, emailLink(), '.']);
        }
      } finally {
        setSending(false);
      }
    });
  }

  $('#footer-year').textContent = String(new Date().getFullYear());
})();
