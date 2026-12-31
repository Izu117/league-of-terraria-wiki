/* The Lore tab: weather that changes with the act, lines that surface, one question at the bottom of the ice. */
(() => {
  'use strict';
  const root = document.documentElement;
  const view = document.getElementById('view-lore');
  const canvas = view.querySelector('.lore-sky');
  const ctx = canvas.getContext('2d');
  const dream = view.querySelector('.lore-dream');
  const below = view.querySelector('.lore-below');
  const question = view.querySelector('.lore-question');
  const rail = view.querySelector('.lore-rail');
  const links = [...rail.querySelectorAll('a')];
  const acts = [...view.querySelectorAll('.lore-part')];
  /* Which rail entry a chapter belongs to: the five story chapters share one. */
  const railFor = (id) => (/^act-/.test(id) ? 'prologue' : id === 'village' ? 'bestiary' : id);
  const moving = () => root.dataset.motion !== 'off';

  const words = question.textContent.split(' ').map((w) => {
    const span = document.createElement('span');
    span.textContent = w;
    return span;
  });
  question.replaceChildren(...words.flatMap((s, i) => (i ? [' ', s] : [s])));

  /* speed in px per second; sway is sideways drift; size in px; glow draws a soft halo */
  const WEATHER = {
    top: { vx: -6, vy: 26, sway: 10, size: [1, 3], alpha: 0.7 },
    dream: { vx: 0, vy: -7, sway: 4, size: [1, 3], alpha: 0.45 },
    prologue: { vx: 4, vy: -30, sway: 22, size: [2, 5], alpha: 0.8, glow: true },
    'act-1': { vx: 22, vy: -3, sway: 8, size: [90, 260], alpha: 0.16, soft: true },
    'act-2': { vx: -10, vy: -48, sway: 16, size: [1, 3], alpha: 0.85, glow: true },
    'act-3': { vx: -3, vy: 2, sway: 0, size: [1, 3], alpha: 0.9, twinkle: true },
    'act-4': { vx: 0, vy: 34, sway: 34, size: [2, 7], alpha: 0.55 },
  };

  let w = 0;
  let h = 0;
  let dots = [];
  let tone = '#9fd8ff';
  let act = 'top';
  let raf = 0;
  let last = 0;

  const rand = (a, b) => a + Math.random() * (b - a);

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(110, Math.max(46, (w * h) / 12000)));
    dots = Array.from({ length: n }, () => ({ x: rand(0, w), y: rand(0, h), k: Math.random(), p: rand(0, 6.28) }));
  }

  /* One blurred puff per colour, stretched into banks of mist. */
  const puffs = new Map();
  function puff(color) {
    if (puffs.has(color)) return puffs.get(color);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.fillRect(0, 0, 128, 128);
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    puffs.set(color, c);
    return c;
  }

  function draw(t, dt) {
    const m = WEATHER[act] || WEATHER.top;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = tone;
    const count = m.soft ? Math.ceil(dots.length / 4) : dots.length;
    for (let i = 0; i < count; i += 1) {
      const d = dots[i];
      const depth = 0.4 + d.k * 0.6;
      d.x = (d.x + (m.vx + Math.sin(t / 1400 + d.p) * m.sway) * depth * dt + w) % w;
      d.y = (d.y + m.vy * depth * dt + h) % h;
      const r = m.size[0] + d.k * (m.size[1] - m.size[0]);
      let a = m.alpha * depth;
      if (m.twinkle) a *= 0.35 + 0.65 * Math.abs(Math.sin(t / 900 + d.p));
      ctx.globalAlpha = a;
      if (m.soft) {
        ctx.drawImage(puff(tone), d.x - r * 1.8, d.y - r * 0.6, r * 3.6, r * 1.2);
        continue;
      }
      const s = Math.max(1, Math.round(r));
      if (m.glow) {
        ctx.globalAlpha = a * 0.22;
        ctx.fillRect(d.x - s, d.y - s, s * 3, s * 3);
        ctx.globalAlpha = a;
      }
      ctx.fillRect(d.x, d.y, s, s);
    }
    ctx.globalAlpha = 1;
  }

  let part = '';

  function setAct(next, id) {
    if (next !== act) {
      act = next;
      view.dataset.act = next;
    }
    if (id !== part) {
      part = id;
      for (const link of links) {
        if (link.dataset.to !== railFor(id)) link.removeAttribute('aria-current');
        else {
          link.setAttribute('aria-current', 'true');
          const box = link.closest('ol');
          box.scrollTo({ left: link.offsetLeft - (box.clientWidth - link.offsetWidth) / 2, behavior: moving() ? 'smooth' : 'instant' });
        }
      }
    }
    tone = getComputedStyle(view).getPropertyValue('--tone').trim() || tone;
  }

  /* Scroll decides the act and how far the question has surfaced. */
  function read() {
    const mid = window.innerHeight * 0.55;
    const d = dream.getBoundingClientRect();
    let next = 'top';
    if (d.top < mid) next = 'dream';
    let id = '';
    for (const s of acts) {
      if (s.getBoundingClientRect().top >= mid) break;
      next = s.dataset.act;
      id = s.id.slice('lore-'.length);
    }
    setAct(next, id);
    const span = Math.max(1, d.height - window.innerHeight);
    const p = moving() ? Math.min(1, Math.max(0, -d.top / span)) : 1;
    const show = (el, from, to, lift) => {
      const k = Math.min(1, Math.max(0, (p - from) / (to - from)));
      el.style.opacity = String(k);
      el.style.translate = `0 ${(1 - k) * lift}px`;
    };
    show(below, -0.3, 0.14, 20);
    words.forEach((s, i) => show(s, 0.24 + i * 0.135, 0.46 + i * 0.135, 60));
  }

  const active = () => root.dataset.tab === 'lore' && !document.hidden;

  function frame(t) {
    if (!active()) {
      raf = 0;
      return;
    }
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    draw(t, dt);
    raf = window.requestAnimationFrame(frame);
  }

  function run() {
    if (!active()) return;
    if (canvas.width === 0 || w !== window.innerWidth || h !== window.innerHeight) size();
    read();
    if (!moving()) draw(0, 0);
    else if (!raf) {
      last = performance.now();
      raf = window.requestAnimationFrame(frame);
    }
  }

  if ('IntersectionObserver' in window) {
    view.classList.add('is-armed');
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        seen.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    for (const el of view.querySelectorAll('.lore-in')) seen.observe(el);
  }

  let queued = false;
  window.addEventListener('scroll', () => {
    if (queued || !active()) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      read();
    });
  }, { passive: true });
  window.addEventListener('resize', run);
  document.addEventListener('visibilitychange', run);
  new MutationObserver(() => window.requestAnimationFrame(run)).observe(root, { attributes: true, attributeFilter: ['data-tab', 'data-theme'] });
  view.addEventListener('transitionend', (e) => { if (e.target === view) setAct(act, part); });

  /* A link to the act already in the address bar fires no hashchange, so scroll here too. */
  function goTo(id, smooth) {
    const target = id && document.getElementById(`lore-${id}`);
    if (!target) return false;
    target.scrollIntoView({ behavior: smooth && moving() ? 'smooth' : 'instant', block: 'start' });
    return true;
  }
  rail.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link && window.location.hash === `#lore/${link.dataset.to}`) {
      e.preventDefault();
      goTo(link.dataset.to, true);
    }
  });

  /* One scroll, one step. A weak flick still moves a whole step and a hard one cannot skip past it.
   * With motion off the page scrolls the ordinary way. */
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const regions = [...view.querySelectorAll('.lore-region')];
  const header = () => parseFloat(getComputedStyle(root).getPropertyValue('--header-h')) || 0;
  const topOf = (el) => {
    let y = 0;
    for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
    return y;
  };
  const stepping = () => active() && moving() && !still.matches;
  const room = () => window.innerHeight - header() - rail.offsetHeight;
  const limit = () => root.scrollHeight - window.innerHeight;

  /* The smallest pieces that should never be cut in half by a step. */
  const pieces = (el) => (el.matches('details, li, p, h2, h3, blockquote, dl > div') || !el.children.length
    ? [el] : [...el.children].flatMap(pieces));

  /* Stops are read fresh for every step, so an opened region or a resized window cannot leave them stale. */
  function stops() {
    const lead = header() + rail.offsetHeight + 24;
    const under = header();
    const span = dream.offsetHeight - window.innerHeight;
    const list = [
      { y: () => 0 },
      { y: () => topOf(dream) - under + span * 0.14 },
      { y: () => topOf(dream) + span },
    ];
    for (const s of acts) {
      if (regions.length && s.contains(regions[0])) {
        list.push({ y: () => topOf(s.querySelector('h2')) - lead });
        regions.forEach((region, i) => list.push({
          region,
          /* Only one region is open at a time, so the closed rows above this one give its place. */
          y: () => topOf(regions[0]) + regions.slice(0, i).reduce((sum, r) => sum + r.querySelector('summary').offsetHeight + 1, 0) - lead - 40,
        }));
        continue;
      }
      let first = null;
      for (const el of pieces(s)) {
        if (!el.offsetHeight) continue;
        if (first && topOf(el) + el.offsetHeight - topOf(first) <= room() - 48) continue;
        first = el;
        const at = first;
        list.push({ y: () => topOf(at) - lead });
      }
    }
    list.push({ y: limit });
    return list;
  }

  let tween = 0;
  let place = -1;
  let free = 0;

  const clampY = (y) => Math.round(Math.min(limit(), Math.max(0, y)));

  function glide(to) {
    const from = window.scrollY;
    const began = performance.now();
    window.cancelAnimationFrame(tween);
    const move = (t) => {
      const k = Math.min(1, (t - began) / 620);
      const e = k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2;
      window.scrollTo({ top: from + (clampY(to()) - from) * e, behavior: 'instant' });
      tween = k < 1 ? window.requestAnimationFrame(move) : 0;
    };
    tween = window.requestAnimationFrame(move);
  }

  function step(dir) {
    const list = stops();
    const here = window.scrollY;
    /* Text taller than the window is read through before the next stop. */
    const held = list[place];
    if (held?.region?.open && Math.abs(clampY(held.y()) - here) < window.innerHeight) {
      const bottom = topOf(held.region) + held.region.offsetHeight;
      const over = bottom - (here + window.innerHeight) + 24;
      if (dir > 0 && over > 24) return glide(() => here + Math.min(over, room() * 0.8));
      const above = clampY(held.y());
      if (dir < 0 && here > above + 8) return glide(() => Math.max(above, here - room() * 0.8));
    }
    let next = -1;
    if (held && Math.abs(clampY(held.y()) - here) < 4) next = place + dir;
    else if (dir > 0) next = list.findIndex((s) => clampY(s.y()) > here + 8);
    else for (let i = 0; i < list.length && clampY(list[i].y()) < here - 8; i += 1) next = i;
    if (next < 0 || next >= list.length) return undefined;
    place = next;
    const goal = list[next];
    if (goal.region) goal.region.open = true;
    return glide(goal.y);
  }

  const ours = (t) => t === document.body || t === root || view.contains(t) || Boolean(t.closest?.('footer'));
  /* One gesture is one step: further input counts only after the glide ends and the wheel falls quiet. */
  window.addEventListener('wheel', (e) => {
    if (!stepping() || e.ctrlKey || !ours(e.target) || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    e.preventDefault();
    const now = performance.now();
    const open = !tween && now > free;
    free = now + 160;
    if (open) step(Math.sign(e.deltaY));
  }, { passive: false });

  let touch = null;
  window.addEventListener('touchstart', (e) => {
    touch = stepping() && e.touches.length === 1 && ours(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (!touch || e.touches.length !== 1 || (window.visualViewport?.scale || 1) > 1.01) return;
    const dx = touch.x - e.touches[0].clientX;
    const dy = touch.y - e.touches[0].clientY;
    if (Math.abs(dy) <= Math.abs(dx)) return;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(dy) > 14 && !tween) {
      step(Math.sign(dy));
      touch = null;
    }
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (!stepping() || e.ctrlKey || e.metaKey || e.altKey || !ours(e.target)) return;
    if (e.key === ' ' && e.target.closest?.('a, button, summary, input, textarea')) return;
    const dir = e.key === 'PageDown' || e.key === 'ArrowDown' ? 1 : e.key === 'PageUp' || e.key === 'ArrowUp' ? -1 : e.key === ' ' ? (e.shiftKey ? -1 : 1) : 0;
    if (!dir) return;
    e.preventDefault();
    if (!tween) step(dir);
  });

  window.LoTLore = {
    open(id, arriving) {
      if (!goTo(id, !arriving) && arriving) window.scrollTo(0, 0);
      run();
    },
  };
})();
