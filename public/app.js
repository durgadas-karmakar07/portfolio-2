/**
 * Durgadas Karmakar | Portfolio scripts
 *
 *  1. Time of day: the room backdrop follows the visitor's clock (dawn / day / evening / night)
 *  2. Weather canvas: sun motes, monsoon rain, spring petals or winter snow outside the window
 *  3. Navigation: mobile menu, scroll-spy, back-to-top button, reveal-on-scroll
 *  4. Certificate viewer
 *  5. Contact form: validates input and posts to the serverless email function (/api/contact)
 */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const body = document.body;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const rand = (min, max) => Math.random() * (max - min) + min;

  /* ------------------------------------------------------------------------
     Data
     ------------------------------------------------------------------------ */
  const THEMES = ['dawn', 'day', 'evening', 'night'];
  const THEME_INFO = {
    dawn: { icon: '🌅', label: 'Dawn', text: 'Soft sunrise light through the window.', image: 'assets/room_dawn.jpg' },
    day: { icon: '☀️', label: 'Day', text: 'Bright daylight fills the room.', image: 'assets/room_day.jpg' },
    evening: { icon: '🌇', label: 'Evening', text: 'Warm golden-hour glow.', image: 'assets/room_sunset.jpg' },
    night: { icon: '🌙', label: 'Night', text: 'City lights and a starry sky.', image: 'assets/room_night.jpg' },
  };

  const WEATHER = [
    { id: 'summer', label: 'Summer', icon: '☀️', text: 'Clear skies and warm sunlight.' },
    { id: 'monsoon', label: 'Monsoon', icon: '🌧️', text: 'Rain on the window. Good weather for deep work.' },
    { id: 'spring', label: 'Spring', icon: '🌸', text: 'Cherry blossom petals drifting past.' },
    { id: 'winter', label: 'Winter', icon: '❄️', text: 'Quiet snowfall outside.' },
  ];

  /* ------------------------------------------------------------------------
     Toast (small status message, bottom-left)
     ------------------------------------------------------------------------ */
  const toast = $('#ambient-toast');
  let toastTimer = 0;

  function showToast(icon, title, text) {
    if (!toast) return;
    $('#toast-icon').textContent = icon;
    $('#toast-title').textContent = title;
    $('#toast-text').textContent = text;
    toast.classList.add('toast-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('toast-show'), 4000);
  }

  $('#toast-close')?.addEventListener('click', () => toast.classList.remove('toast-show'));

  /* ------------------------------------------------------------------------
     2. Weather canvas
     ------------------------------------------------------------------------ */
  const weather = (() => {
    const canvas = $('#weather-canvas');
    const flash = $('#lightning-flash');
    const ctx = canvas ? canvas.getContext('2d') : null;
    const CLOUD_PUFFS = [
      { dx: 0, dy: 0, r: 42 },
      { dx: 34, dy: -8, r: 36 },
      { dx: -32, dy: 2, r: 30 },
      { dx: 65, dy: 6, r: 24 },
      { dx: -60, dy: 8, r: 22 },
    ];

    let mode = 'summer';
    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastFlash = 0;
    let flashGap = 9000;
    let particles = [];
    let droplets = [];
    let clouds = [];
    let stars = [];
    let meteors = [];
    let splashes = [];

    const canRun = () => Boolean(ctx) && !reduceMotion.matches;
    // Fewer particles on small screens keeps phones smooth.
    const density = () => Math.min(1, Math.max(0.4, (width * height) / (1440 * 900)));

    function resize(force = false) {
      if (!ctx) return;
      const newWidth = canvas.clientWidth || window.innerWidth;
      const newHeight = canvas.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const reseed = force || Math.abs(newWidth - width) > 1 || Math.abs(newHeight - height) > 150;
      width = newWidth;
      height = newHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reseed) seed();
    }

    function seed() {
      particles = [];
      droplets = [];
      clouds = [];
      stars = [];
      meteors = [];
      splashes = [];
      if (!ctx || !width) return;

      const theme = body.dataset.theme || 'day';
      const k = density();

      const cloudCount = mode === 'monsoon' ? 7 : theme === 'night' ? 3 : 6;
      for (let i = 0; i < cloudCount; i += 1) {
        clouds.push({
          x: (width / cloudCount) * i + rand(-40, 40),
          y: rand(18, height * 0.26 + 18),
          scale: rand(0.65, 1.3),
          speed: rand(0.14, 0.36),
        });
      }

      if (theme === 'night') {
        for (let i = 0; i < Math.round(75 * k); i += 1) {
          stars.push({
            x: rand(0, width),
            y: rand(0, height * 0.55),
            r: rand(0.6, 2.4),
            pulse: rand(0, TAU),
            speed: rand(0.02, 0.06),
            color: Math.random() > 0.35 ? '#bae6fd' : '#fef08a',
          });
        }
      }

      if (mode === 'summer') {
        const color = theme === 'evening' ? '#fed7aa' : theme === 'dawn' ? '#fbcfe8' : '#fef08a';
        for (let i = 0; i < Math.round(48 * k); i += 1) {
          particles.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(1, 3.2),
            pulse: rand(0, TAU),
            pulseSpeed: rand(0.015, 0.045),
            vy: -rand(0.12, 0.47),
            vx: rand(-0.15, 0.15),
            color,
          });
        }
      } else if (mode === 'monsoon') {
        for (let i = 0; i < Math.round(160 * k); i += 1) {
          particles.push({
            x: rand(0, width + 120),
            y: rand(0, height),
            len: rand(18, 44),
            speed: rand(16, 30),
          });
        }
        for (let i = 0; i < Math.round(45 * k); i += 1) {
          droplets.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(1.5, 4.5),
            speed: rand(0.15, 0.7),
            opacity: rand(0.35, 0.9),
          });
        }
      } else if (mode === 'spring') {
        for (let i = 0; i < Math.round(55 * k); i += 1) {
          particles.push({
            x: rand(-40, width + 40),
            y: rand(0, height),
            size: rand(7, 13),
            angle: rand(0, TAU),
            spin: rand(-0.02, 0.02),
            vy: rand(0.7, 1.8),
            vx: rand(0.6, 1.7),
            sway: rand(0, TAU),
            swaySpeed: rand(0.015, 0.045),
            swayAmp: rand(0.8, 2.2),
            tumble: rand(0, TAU),
            tumbleSpeed: rand(0.02, 0.06),
            color: Math.random() > 0.4 ? 'rgba(251, 207, 232, 0.88)' : 'rgba(244, 114, 182, 0.8)',
          });
        }
      } else if (mode === 'winter') {
        for (let i = 0; i < Math.round(110 * k); i += 1) {
          particles.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(1.2, 4.6),
            vy: rand(0.7, 2.2),
            sway: rand(0, TAU),
            swaySpeed: rand(0.01, 0.03),
            swayAmp: rand(0.5, 1.7),
            opacity: rand(0.25, 0.95),
          });
        }
      }
    }

    function drawClouds(theme) {
      let color = 'rgba(255, 255, 255, 0.26)';
      if (mode === 'monsoon') color = 'rgba(51, 65, 85, 0.42)';
      else if (theme === 'dawn') color = 'rgba(251, 207, 232, 0.28)';
      else if (theme === 'evening') color = 'rgba(253, 186, 116, 0.28)';
      else if (theme === 'night') color = 'rgba(148, 163, 184, 0.16)';

      ctx.fillStyle = color;
      for (const c of clouds) {
        for (const p of CLOUD_PUFFS) {
          ctx.beginPath();
          ctx.arc(c.x + p.dx * c.scale, c.y + p.dy * c.scale, p.r * c.scale, 0, TAU);
          ctx.fill();
        }
        c.x += c.speed;
        if (c.x - 120 * c.scale > width) {
          c.x = -150 * c.scale;
          c.y = rand(18, height * 0.26 + 18);
        }
      }
    }

    function drawNightSky() {
      for (const s of stars) {
        s.pulse += s.speed;
        ctx.globalAlpha = Math.abs(Math.sin(s.pulse)) * 0.75 + 0.25;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (Math.random() < 0.005 && meteors.length < 2) {
        meteors.push({
          x: rand(width * 0.1, width * 0.9),
          y: rand(0, height * 0.32),
          vx: -rand(9, 17),
          vy: rand(6, 11),
          alpha: 1,
          decay: rand(0.015, 0.035),
        });
      }
      for (let i = meteors.length - 1; i >= 0; i -= 1) {
        const m = meteors[i];
        const grad = ctx.createLinearGradient(m.x, m.y, m.x + m.vx * 2, m.y + m.vy * 2);
        grad.addColorStop(0, `rgba(56, 189, 248, 0)`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${m.alpha})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x + m.vx * 2, m.y + m.vy * 2);
        ctx.stroke();
        m.x += m.vx;
        m.y += m.vy;
        m.alpha -= m.decay;
        if (m.alpha <= 0 || m.x < 0 || m.y > height) meteors.splice(i, 1);
      }
    }

    function drawSummer() {
      for (const p of particles) {
        p.pulse += p.pulseSpeed;
        ctx.globalAlpha = Math.abs(Math.sin(p.pulse)) * 0.6 + 0.25;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.4, 0, TAU);
        ctx.fill();
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = rand(0, width);
        }
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
      }
      ctx.globalAlpha = 1;
    }

    function drawMonsoon(timestamp) {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const p of particles) {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 3.2, p.y + p.len);
        p.y += p.speed;
        p.x -= 1.8;
        if (p.y > height - 12) {
          if (splashes.length < 30 && Math.random() < 0.25) {
            splashes.push({ x: p.x, y: height - rand(4, 12), r: 1, max: rand(2, 6), alpha: 0.6 });
          }
          p.y = -p.len;
          p.x = rand(0, width + 120);
        }
      }
      ctx.stroke();

      ctx.lineWidth = 1;
      for (let i = splashes.length - 1; i >= 0; i -= 1) {
        const s = splashes[i];
        ctx.strokeStyle = `rgba(224, 242, 254, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.stroke();
        s.r += 0.45;
        s.alpha -= 0.04;
        if (s.alpha <= 0 || s.r >= s.max) splashes.splice(i, 1);
      }

      for (const d of droplets) {
        ctx.fillStyle = `rgba(224, 242, 254, ${d.opacity})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.3, 0, TAU);
        ctx.fill();
        d.y += d.speed;
        if (Math.random() < 0.02) d.x += rand(-0.75, 0.75);
        if (d.y > height) {
          d.y = -10;
          d.x = rand(0, width);
        }
      }

      // Occasional soft lightning (disabled entirely for "reduce motion")
      if (flash && timestamp - lastFlash > flashGap) {
        lastFlash = timestamp;
        flashGap = rand(7000, 13000);
        flash.classList.add('flash-active');
        setTimeout(() => flash.classList.remove('flash-active'), 110);
      }
    }

    function drawSpring() {
      for (const p of particles) {
        p.sway += p.swaySpeed;
        p.tumble += p.tumbleSpeed;
        p.angle += p.spin;
        p.y += p.vy;
        p.x += Math.sin(p.sway) * p.swayAmp + p.vx;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.scale(Math.cos(p.tumble), Math.sin(p.tumble * 0.7) * 0.3 + 0.7);
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.bezierCurveTo(p.size * 0.7, -p.size * 0.8, p.size * 0.9, p.size * 0.2, 0, p.size);
        ctx.bezierCurveTo(-p.size * 0.9, p.size * 0.2, -p.size * 0.7, -p.size * 0.8, 0, -p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.restore();

        if (p.y > height + 20 || p.x > width + 40) {
          p.y = -20;
          p.x = rand(-width * 0.2, width);
        }
      }
    }

    function drawWinter() {
      for (const p of particles) {
        p.sway += p.swaySpeed;
        p.y += p.vy;
        p.x += Math.sin(p.sway) * p.swayAmp;
        ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
        if (p.y > height) {
          p.y = -p.r;
          p.x = rand(0, width);
        }
      }
    }

    function frame(timestamp) {
      const theme = body.dataset.theme || 'day';
      ctx.clearRect(0, 0, width, height);
      if (clouds.length) drawClouds(theme);
      if (theme === 'night' && stars.length) drawNightSky();
      if (mode === 'summer') drawSummer();
      else if (mode === 'monsoon') drawMonsoon(timestamp);
      else if (mode === 'spring') drawSpring();
      else if (mode === 'winter') drawWinter();
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (!canRun() || rafId) return;
      resize(true);
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      if (ctx) ctx.clearRect(0, 0, width, height);
      flash?.classList.remove('flash-active');
    }

    return {
      start,
      stop,
      setMode(next) {
        mode = next;
        if (rafId) seed();
      },
      refresh() {
        if (rafId) seed();
      },
      resize,
    };
  })();

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => weather.resize(), 200);
  });

  document.addEventListener('visibilitychange', () => (document.hidden ? weather.stop() : weather.start()));
  reduceMotion.addEventListener?.('change', () => (reduceMotion.matches ? weather.stop() : weather.start()));

  /* ------------------------------------------------------------------------
     1. Time of day
     ------------------------------------------------------------------------ */
  const layers = Object.fromEntries($$('[data-theme-layer]').map((el) => [el.dataset.themeLayer, el]));
  const timeBtn = $('#cycle-time-btn');
  const clockEl = $('#live-clock');
  let manualTheme = false;

  function themeForHour(hour) {
    if (hour >= 5 && hour < 8) return 'dawn';
    if (hour >= 8 && hour < 17) return 'day';
    if (hour >= 17 && hour < 20) return 'evening';
    return 'night';
  }

  // Load a backdrop image before showing it, so the crossfade never flashes an empty layer.
  function loadLayer(name) {
    const layer = layers[name];
    if (!layer || layer.classList.contains('is-loaded')) return Promise.resolve();
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = img.onerror = () => {
        layer.classList.add('is-loaded');
        resolve();
      };
      img.src = THEME_INFO[name].image;
    });
  }

  async function applyTheme(name) {
    const info = THEME_INFO[name];
    if (!info) return;
    await loadLayer(name);
    body.dataset.theme = name;
    Object.entries(layers).forEach(([key, el]) => el.classList.toggle('active', key === name));
    $('#time-mode-icon').textContent = info.icon;
    timeBtn?.setAttribute('aria-label', `Change time of day (now: ${info.label})`);
    weather.refresh();
  }

  function tick() {
    const now = new Date();
    if (clockEl) clockEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (!manualTheme) {
      const expected = themeForHour(now.getHours());
      if (body.dataset.theme !== expected || !layers[expected]?.classList.contains('is-loaded')) applyTheme(expected);
    }
  }

  timeBtn?.addEventListener('click', async () => {
    manualTheme = true;
    const next = THEMES[(THEMES.indexOf(body.dataset.theme) + 1) % THEMES.length];
    await applyTheme(next);
    const info = THEME_INFO[next];
    showToast(info.icon, `Time of day: ${info.label}`, info.text);
  });

  /* Weather button */
  const weatherBtn = $('#weather-control-btn');
  let weatherIndex = 0;

  weatherBtn?.addEventListener('click', () => {
    weatherIndex = (weatherIndex + 1) % WEATHER.length;
    const w = WEATHER[weatherIndex];
    body.dataset.weather = w.id;
    $('#weather-btn-icon').textContent = w.icon;
    $('#weather-label-text').textContent = w.label;
    weatherBtn.setAttribute('aria-label', `Change weather (now: ${w.label})`);
    weather.setMode(w.id);
    showToast(w.icon, `Weather: ${w.label}`, reduceMotion.matches ? `${w.text} (Animations are off because your device prefers reduced motion.)` : w.text);
  });

  tick();
  setInterval(tick, 15000);
  weather.start();

  /* ------------------------------------------------------------------------
     3. Navigation
     ------------------------------------------------------------------------ */
  const navbar = $('#top-navbar');
  const navMenu = $('#nav-menu');
  const menuToggle = $('#mobile-toggle');

  function setMenu(open) {
    if (!navMenu || !menuToggle) return;
    navMenu.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  menuToggle?.addEventListener('click', () => setMenu(!navMenu.classList.contains('is-open')));
  navMenu?.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', (event) => {
    if (navMenu?.classList.contains('is-open') && !navbar.contains(event.target)) setMenu(false);
  });
  window.matchMedia('(min-width: 1024px)').addEventListener?.('change', (event) => {
    if (event.matches) setMenu(false);
  });

  // Scroll-spy: highlight the menu link of the section in the middle of the screen
  const navLinks = $$('.nav-item[href^="#"]');
  const linkById = new Map(navLinks.map((link) => [link.getAttribute('href').slice(1), link]));

  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((link) => {
            link.classList.remove('is-active');
            link.removeAttribute('aria-current');
          });
          const active = linkById.get(entry.target.id);
          if (active) {
            active.classList.add('is-active');
            active.setAttribute('aria-current', 'true');
          }
        });
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    $$('main section[id]').forEach((section) => spy.observe(section));

    // Reveal cards as they scroll into view
    if (!reduceMotion.matches) {
      document.documentElement.classList.add('js-reveal');
      const revealer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              revealer.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
      );
      $$('.reveal').forEach((el) => revealer.observe(el));
    }
  }

  // Solid navbar + back-to-top button once the page is scrolled
  const scrollTopBtn = $('#scroll-top-btn');
  let scrollQueued = false;
  function onScroll() {
    scrollQueued = false;
    const y = window.scrollY;
    navbar?.classList.toggle('is-scrolled', y > 12);
    scrollTopBtn?.classList.toggle('visible', y > 600);
  }
  window.addEventListener(
    'scroll',
    () => {
      if (!scrollQueued) {
        scrollQueued = true;
        requestAnimationFrame(onScroll);
      }
    },
    { passive: true },
  );
  onScroll();

  /* ------------------------------------------------------------------------
     4. Certificate viewer
     ------------------------------------------------------------------------ */
  const modal = $('#cert-modal');
  const dialog = modal?.querySelector('.modal-dialog');
  let lastFocused = null;

  function focusableIn(root) {
    return $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', root).filter(
      (el) => el.offsetParent !== null,
    );
  }

  function openCertificate(card, trigger) {
    if (!modal || !card) return;
    const data = card.dataset;
    $('#cert-modal-name').textContent = data.certName || '';
    $('#cert-modal-issuer').textContent = data.certIssuer || '';
    $('#cert-modal-date').textContent = data.certDate || '';

    const idRow = $('#cert-modal-id-row');
    idRow.hidden = !data.certId;
    $('#cert-modal-id').textContent = data.certId || '';

    const img = $('#cert-modal-img');
    img.src = data.certImg;
    img.alt = `Certificate: ${data.certName} (${data.certIssuer})`;
    $('#cert-modal-open').href = data.certImg;

    const note = $('#cert-modal-note');
    note.textContent = data.certNote ? `${data.certNote} ` : '';
    if (data.certVerify) {
      const link = document.createElement('a');
      const url = new URL(data.certVerify);
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = `${url.host}${url.pathname}`;
      note.append('Verify it at ', link, ' with the credential ID.');
    }

    lastFocused = trigger || document.activeElement;
    modal.hidden = false;
    body.classList.add('no-scroll');
    dialog.focus();
  }

  function closeCertificate() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    body.classList.remove('no-scroll');
    $('#cert-modal-img').removeAttribute('src');
    lastFocused?.focus();
  }

  $$('.cert-open').forEach((button) =>
    button.addEventListener('click', () => openCertificate(button.closest('[data-cert-img]'), button)),
  );
  modal?.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-modal]')) closeCertificate();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (modal && !modal.hidden) {
        event.preventDefault();
        closeCertificate();
      } else if (navMenu?.classList.contains('is-open')) {
        setMenu(false);
        menuToggle.focus();
      }
      return;
    }
    if (event.key === 'Tab' && modal && !modal.hidden) {
      const items = focusableIn(dialog);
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
  });

  /* ------------------------------------------------------------------------
     5. Contact form
     ------------------------------------------------------------------------ */
  const OWNER_EMAIL = 'durgadask96@gmail.com';
  const EMAIL_RE = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[A-Za-z]{2,}$/;

  // GitHub Pages only hosts static files, so that copy of the site posts to the Netlify Function.
  function resolveContactEndpoint() {
    const remote = $('meta[name="contact-endpoint"]')?.content?.trim();
    const isStaticHost = window.location.hostname.endsWith('github.io') || window.location.protocol === 'file:';
    return isStaticHost && remote ? remote : '/api/contact';
  }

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

  const form = $('#contact-form');
  if (form) {
    const endpoint = resolveContactEndpoint();
    const fields = {
      name: $('#form-name'),
      email: $('#form-email'),
      subject: $('#form-subject'),
      message: $('#form-message'),
    };
    const honeypot = $('#form-website');
    const submitBtn = $('#btn-submit-form');
    const submitText = submitBtn.querySelector('.btn-submit-text');
    const submitIcon = submitBtn.querySelector('.icon');
    const banner = $('#form-feedback-banner');
    const counter = $('#message-count');
    let attempted = false;

    const rules = {
      name: (v) => (v.trim().length < 2 ? 'Please enter your name.' : ''),
      email: (v) => {
        if (!v.trim()) return 'Please enter your email address.';
        return EMAIL_RE.test(v.trim()) ? '' : 'Please enter a valid email address.';
      },
      subject: (v) => (v.trim().length > 120 ? 'Please keep the subject under 120 characters.' : ''),
      message: (v) => (v.trim().length < 10 ? 'Please write a little more (at least 10 characters).' : ''),
    };

    const setError = (name, message) => {
      const input = fields[name];
      if (!input) return;
      input.closest('.form-group').classList.toggle('has-error', Boolean(message));
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      const errorEl = $(`#${name}-error`);
      if (errorEl) errorEl.textContent = message || '';
    };

    const validate = () => {
      let firstInvalid = null;
      Object.entries(rules).forEach(([name, rule]) => {
        const message = rule(fields[name].value);
        setError(name, message);
        if (message && !firstInvalid) firstInvalid = fields[name];
      });
      return firstInvalid;
    };

    const updateCounter = () => {
      counter.textContent = `${fields.message.value.length} / 5000`;
    };

    Object.entries(fields).forEach(([name, input]) => {
      input.addEventListener('input', () => {
        if (attempted) setError(name, rules[name](input.value));
        if (name === 'message') updateCounter();
      });
    });

    const showBanner = (type, parts) => {
      banner.className = `form-feedback-banner ${type}`;
      const text = document.createElement('span');
      text.append(...parts);
      banner.replaceChildren(svgIcon(type === 'success' ? 'i-check' : 'i-alert'), text);
      banner.hidden = false;
    };

    const emailLink = () => {
      const a = document.createElement('a');
      a.href = `mailto:${OWNER_EMAIL}`;
      a.textContent = OWNER_EMAIL;
      return a;
    };

    const setLoading = (loading) => {
      submitBtn.disabled = loading;
      submitBtn.setAttribute('aria-busy', String(loading));
      submitText.textContent = loading ? 'Sending…' : 'Send message';
      submitIcon.style.display = loading ? 'none' : '';
      submitBtn.querySelector('.spinner')?.remove();
      if (loading) {
        const spinner = document.createElement('span');
        spinner.className = 'spinner';
        spinner.setAttribute('aria-hidden', 'true');
        submitBtn.append(spinner);
      }
    };

    async function sendMessage(payload) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      let response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } catch (error) {
        throw Object.assign(new Error('network'), {
          userMessage:
            error.name === 'AbortError'
              ? 'The server took too long to respond.'
              : 'The message service could not be reached.',
        });
      } finally {
        clearTimeout(timer);
      }

      let data = {};
      try {
        data = await response.json();
      } catch {
        // Not JSON (for example an HTML error page)
      }
      if (!response.ok || !data.ok) {
        throw Object.assign(new Error('failed'), {
          status: response.status,
          userMessage: data.error || 'Sorry, your message could not be sent right now.',
          fields: data.fields,
        });
      }
      return data;
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      attempted = true;
      banner.hidden = true;

      const firstInvalid = validate();
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      setLoading(true);
      try {
        const result = await sendMessage({
          name: fields.name.value.trim(),
          email: fields.email.value.trim(),
          subject: fields.subject.value.trim(),
          message: fields.message.value.trim(),
          website: honeypot?.value || '',
          elapsedMs: Math.round(performance.now()),
        });
        showBanner('success', [result.message || 'Thank you! Your message has been sent.']);
        form.reset();
        attempted = false;
        Object.keys(fields).forEach((name) => setError(name, ''));
        updateCounter();
      } catch (error) {
        if (error.fields) {
          Object.entries(error.fields).forEach(([name, message]) => setError(name, message));
          showBanner('error', [error.userMessage]);
          const firstBad = Object.keys(error.fields).map((name) => fields[name]).find(Boolean);
          firstBad?.focus();
        } else {
          showBanner('error', [`${error.userMessage} Please try again, or email me directly at `, emailLink(), '.']);
        }
      } finally {
        setLoading(false);
      }
    });
  }

  /* Footer year */
  const year = $('#footer-year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
