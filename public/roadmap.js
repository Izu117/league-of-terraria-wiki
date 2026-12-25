/* Roadmap: six phases on one road, and what each phase holds. Finished weapons show their card and footage.
   Everything else is a shape in pixel fog; the pointer pushes the fog aside. Routing stays in app.js. */
(() => {
  'use strict';
  const root = document.documentElement;
  const view = document.getElementById('view-roadmap');
  const head = document.getElementById('road-head');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const phone = window.matchMedia('(max-width: 720px)');
  const PX = 3;
  const SEEN = 'lot-road-seen';
  const { BAYER, rgb, paintScene } = window.LoTWorld;

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ---- fog: one tile of smooth noise, scrolled twice ---- */
  const SIZE = 128;
  const noise = new Float32Array(SIZE * SIZE);
  {
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let total = 0;
    for (const [cells, gain] of [[4, 0.5], [8, 0.28], [16, 0.15], [32, 0.07]]) {
      const grid = Array.from({ length: cells * cells }, rand);
      const step = SIZE / cells;
      total += gain;
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const gx = Math.floor(x / step);
          const gy = Math.floor(y / step);
          const fx = x / step - gx;
          const fy = y / step - gy;
          const kx = fx * fx * (3 - 2 * fx);
          const ky = fy * fy * (3 - 2 * fy);
          const at = (i, j) => grid[((gy + j) % cells) * cells + ((gx + i) % cells)];
          noise[y * SIZE + x] += gain * ((at(0, 0) * (1 - kx) + at(1, 0) * kx) * (1 - ky) + (at(0, 1) * (1 - kx) + at(1, 1) * kx) * ky);
        }
      }
    }
    for (let i = 0; i < noise.length; i++) noise[i] /= total;
  }
  const pack = (c) => ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
  const ramp = (hex) => {
    const c = rgb(hex);
    return [0.07, 0.13, 0.2, 0.3, 0.44, 0.62, 0.86].map((k, i) => pack(c.map((v) => Math.round(Math.min(255, v * k + 6 + i * i * 1.3)))));
  };

  const mists = new Set();
  const loadImage = (src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

  /* One canvas of fog. `clear` 0..1 opens a hole that shows the shape; `ghost` keeps a little of it visible. */
  function createMist(canvas, { color, shape, ghost = 0, mark = true, veil = false, thin = null, aimY = 0.34, big = false, eyes = false }) {
    const tones = ramp(color);
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let image;
    let out;
    let glyph;
    let form;
    let art = null;
    let span = 74;
    const mist = { canvas, on: false, clear: 0, goal: 0, x: 0.5, y: aimY, tx: 0.5, ty: aimY, view: 1, drift: Math.random() * 90, done: null };

    function build() {
      const cssW = canvas.offsetWidth;
      const cssH = canvas.offsetHeight;
      if (!cssW || !cssH) return false;
      const nw = Math.ceil(cssW / PX);
      const nh = Math.ceil(cssH / PX);
      if (nw === w && nh === h) return true;
      w = nw;
      h = nh;
      canvas.width = w;
      canvas.height = h;
      image = ctx.createImageData(w, h);
      out = new Uint32Array(image.data.buffer);
      const pad = document.createElement('canvas');
      pad.width = w;
      pad.height = h;
      const g = pad.getContext('2d', { willReadFrequently: true });
      glyph = null;
      if (mark) {
        g.font = `800 ${big ? Math.round(Math.min(h * 0.5, 84)) : phone.matches ? 24 : 40}px "Atkinson Hyperlegible Next", sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.filter = 'blur(1.2px)';
        g.fillText('?', w / 2, h * aimY);
        const data = g.getImageData(0, 0, w, h).data;
        glyph = new Float32Array(w * h);
        for (let i = 0; i < glyph.length; i++) glyph[i] = data[i * 4 + 3] / 255;
        g.filter = 'none';
        g.clearRect(0, 0, w, h);
      }
      form = null;
      if (art) {
        const fit = Math.max(1, Math.min(Math.floor((w * 0.94) / art.width), Math.floor((h * 0.72) / art.height)));
        const aw = art.width * fit;
        const ah = art.height * fit;
        span = Math.max(74, aw * 0.62);
        g.imageSmoothingEnabled = false;
        g.drawImage(art, Math.round((w - aw) / 2), Math.round(clamp(h * aimY - ah / 2, 2, h - ah)), aw, ah);
        const data = g.getImageData(0, 0, w, h).data;
        form = new Uint8Array(w * h);
        const solid = (i) => data[i * 4 + 3] > 120;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (!solid(i)) continue;
            const rim = !x || !y || x === w - 1 || y === h - 1 || !solid(i - 1) || !solid(i + 1) || !solid(i - w) || !solid(i + w);
            const light = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255;
            form[i] = rim ? 4 : light > 0.66 ? 3 : light > 0.36 ? 2 : 1;
          }
        }
      }
      return true;
    }

    mist.draw = (time) => {
      if (!build()) return;
      const t = time / 1000 + mist.drift;
      const ax = Math.floor(t * 5);
      const ay = Math.floor(t * 1.6);
      const bx = Math.floor(t * 9);
      const by = Math.floor(t * 3.1);
      const cx = mist.x * w;
      const cy = mist.y * h;
      const reach = mist.clear * (veil ? Math.hypot(w, h) * 0.62 : span);
      const shut = eyes && time % 5600 < 170;
      const scatter = 5 + mist.clear * 60;
      // A closed column only shows its middle, so only that much is worth drawing.
      const from = Math.max(0, Math.floor(w * (1 - mist.view) / 2) - 1);
      const to = Math.min(w, w - from);
      for (let y = 0; y < h; y++) {
        const low = y / h;
        const shade = low < 0.5 ? 1 : 1 - (low - 0.5) * 1.35;
        for (let x = from; x < to; x++) {
          const i = y * w + x;
          const n = noise[((y + ay) & 127) * SIZE + ((x + ax) & 127)] * 0.62
            + noise[((y * 2 - by) & 127) * SIZE + ((x * 2 - bx) & 127)] * 0.38;
          const d = BAYER[(y & 3) * 4 + (x & 3)];
          let open = 0;
          if (reach > 0.5) open = clamp((reach - Math.hypot(x - cx, y - cy)) / 16 + (n - 0.5) * 3.4, 0, 1);
          if (veil) {
            // A finished card: the fog burns away and the art below stays.
            const edge = open + d * 0.3;
            out[i] = edge > 0.62 ? 0 : edge > 0.42 ? tones[6] : edge > 0.24 ? tones[4] : tones[clamp(Math.round((n * 7 - 1.4 + d) * shade), 0, 4)];
            continue;
          }
          let fog = (n - 0.24) * 6.4;
          if (thin) fog *= thin(x / w, low);
          if (glyph && mist.clear < 0.98) {
            const sx = Math.round(x + (n - 0.5) * scatter);
            const sy = Math.round(y + (noise[((y + bx) & 127) * SIZE + ((x - ay) & 127)] - 0.5) * scatter);
            if (sx >= 0 && sy >= 0 && sx < w && sy < h) fog += glyph[sy * w + sx] * (1.2 + n * 2.6) * (1 - mist.clear);
          }
          const seen = Math.max(open, form ? ghost * clamp(1.5 - n, 0, 1) : 0);
          if (thin) {
            const k = fog * (1 - open) * shade;
            out[i] = k + d < 0.9 ? 0 : tones[clamp(Math.round(k + d), 1, 5)];
            continue;
          }
          let tone = fog * shade * (1 - open * 0.86) + d;
          const part = form ? form[i] : 0;
          if (eyes && part) { if (!shut || Math.abs(y - h * aimY) < 1.5) tone = part === 1 ? 0 : 3 + open * 3; } else if (part && seen + d * 0.55 > 0.34) tone = part === 4 ? 5 + open : part - 1 + open * 1.5;
          out[i] = tones[clamp(Math.round(tone), 0, 6)];
        }
      }
      ctx.putImageData(image, 0, 0);
    };
    mist.step = (dt) => {
      const k = still.matches ? 1 : 1 - Math.exp(-dt / (veil ? 520 : 190));
      const m = still.matches ? 1 : 1 - Math.exp(-dt / 110);
      mist.clear += (mist.goal - mist.clear) * k;
      mist.x += (mist.tx - mist.x) * m;
      mist.y += (mist.ty - mist.y) * m;
      if (mist.done && mist.goal - mist.clear < 0.03) { const done = mist.done; mist.done = null; done(); }
    };
    mist.aim = (x, y) => { mist.tx = x; mist.ty = y; };
    mist.free = () => { watcher?.unobserve(canvas); mists.delete(mist); };
    mist.ready = shape ? loadImage(`./assets/road/${shape}.png`).then((img) => { art = img; w = 0; once(); }) : Promise.resolve();
    canvas.mist = mist;
    mists.add(mist);
    watcher?.observe(canvas);
    if (!watcher) mist.on = true;
    return mist;
  }

  const watcher = 'IntersectionObserver' in window && new IntersectionObserver((records) => {
    for (const { target, isIntersecting } of records) if (target.mist) target.mist.on = isIntersecting;
    wake();
  });

  let raf = 0;
  let last = 0;
  const live = () => root.dataset.tab === 'roadmap' && !document.hidden;
  function frame(now) {
    raf = 0;
    if (!live()) return;
    for (const mist of mists) if (!mist.drawn && mist.canvas.isConnected) { mist.draw(now); mist.drawn = true; }
    const dt = now - last;
    if (dt >= 38) {
      last = now;
      for (const mist of mists) if (mist.on) { mist.step(Math.min(dt, 120)); mist.draw(now); }
    }
    if (!still.matches) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && live()) raf = requestAnimationFrame(frame); }
  // Without motion the fog is a picture, redrawn only when something changes.
  function once() { if (still.matches) { last = 0; wake(); } }

  /* ---- the road ---- */
  let plan;
  let kit;
  let phase = -1;
  let posts = [];
  let roadMist = null;
  const scene = document.getElementById('road-scene');
  const fogCanvas = document.getElementById('road-fog');
  const postList = document.getElementById('road-posts');
  const body = document.getElementById('road-body');
  const RED = ['#160810', '#7a2038', '#ff9a7a', '#4d1428', '#33101f', '#1a0a12', '#d2385a', '#0d0308'].map(rgb);
  const LANDMARKS = [['pillar', 0.55, 0.42], ['soldier', 0.42, 0.5], ['bull', 0.62, 0.6], ['tree', 0.9, 0.62], ['gate', 0.34, 0.5]];
  const MARKS = {};

  async function paintRoad() {
    const w = head.offsetWidth;
    const h = scene.offsetHeight;
    if (!w || !h) return;
    const scale = phone.matches ? 3 : 4;
    await Promise.all(LANDMARKS.map(async ([name]) => { MARKS[name] ||= await loadImage(`./assets/home/${name}.webp`); }));
    paintScene(scene, w, h, scale, RED, 1, 12, { cx: 0.1, cy: 0.62, stars: true, ground: 0.1 });
    const ctx = scene.getContext('2d');
    const floor = Math.round(scene.height * 0.9) + 1;
    const FRAMES = { pillar: 3, soldier: 6, bull: 4, tree: 1, gate: 1 };
    LANDMARKS.forEach(([name, tall, at], i) => {
      const img = MARKS[name];
      if (!img) return;
      const fw = img.width / FRAMES[name];
      const ih = Math.round(scene.height * tall);
      const iw = Math.round((fw * ih) / img.height);
      const pad = document.createElement('canvas');
      pad.width = iw;
      pad.height = ih;
      const g = pad.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, fw, img.height, 0, 0, iw, ih);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = i < 2 ? '#2a0c18' : '#1d0913';
      g.fillRect(0, 0, iw, ih);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pad, Math.round(((i + 1 + at) / 6) * scene.width - iw / 2), floor - ih);
    });
  }

  function buildRoad() {
    postList.replaceChildren(...plan.phases.map((item, i) => {
      const li = el('li');
      const post = el('a', `road-post is-${item.state}`);
      post.href = `./#roadmap/${i + 1}`;
      post.append(el('b', 'meta-num', String(i + 1)), el('span', 'road-post-name', item.name), el('span', 'road-post-note', noteFor(item)));
      li.appendChild(post);
      return li;
    }));
    posts = [...postList.querySelectorAll('.road-post')];
    roadMist = createMist(fogCanvas, { color: '#b77a92', mark: false, thin: (x) => clamp((x - 0.12) * 1.25, 0, 1), aimY: 0.6 });
    roadMist.goal = 0.55;
    new ResizeObserver(() => { paintRoad(); once(); }).observe(head);
  }

  const entriesOf = (item) => (item.groups || []).flatMap((group) => group.entries);
  function noteFor(item) {
    const all = entriesOf(item);
    if (item.state === 'hidden') return 'In the fog';
    const done = all.filter((entry) => entry.state === 'done').length;
    return done ? `${done} of ${all.length} done` : `${all.length} planned`;
  }

  /* ---- a phase ---- */
  function readSeen() { try { return JSON.parse(localStorage.getItem(SEEN)) || []; } catch { return []; } }
  function saveSeen(ids) { try { localStorage.setItem(SEEN, JSON.stringify(ids)); } catch { /* private window */ } }

  let slats = [];
  let opened = null;
  let hoverTimer = 0;
  let filmTimer = 0;

  function buildBar(all) {
    const done = all.filter((entry) => entry.state === 'done').length;
    const box = el('div', 'boss');
    const label = el('p', 'boss-label');
    label.append(el('strong', '', `${done} of ${all.length}`), document.createTextNode(` ${plan.phases[phase].unit}`));
    const bar = el('div', 'boss-bar');
    bar.setAttribute('role', 'img');
    const now = all.filter((entry) => entry.state === 'now');
    bar.setAttribute('aria-label', `${done} of ${all.length} finished${now.length ? `, ${now.map((entry) => entry.name).join(', ')} in progress` : ''}`);
    const order = [...all].sort((a, b) => rank(a) - rank(b));
    order.forEach((entry, i) => {
      const cell = el('i', `is-${entry.state}`);
      cell.style.setProperty('--i', i);
      if (entry.state === 'now') cell.style.setProperty('--part', `${(entry.at / plan.steps.length) * 100}%`);
      bar.appendChild(cell);
    });
    box.append(label, bar);
    return box;
  }
  const rank = (entry) => ({ done: 0, now: 1 }[entry.state] ?? 2);

  function buildSteps(entry) {
    const list = el('ol', 'road-steps');
    plan.steps.forEach((step, i) => {
      const li = el('li', i < entry.at ? 'is-done' : i === entry.at ? 'is-now' : '');
      li.append(el('i'), el('span', '', step.name));
      if (i === entry.at) li.setAttribute('aria-current', 'step');
      list.appendChild(li);
    });
    return list;
  }

  function buildSlat(entry, seen) {
    const item = entry.id && kit.item(entry.id);
    const done = entry.state === 'done' && item;
    const li = el('li', `slat is-${done ? 'done' : entry.state}`);
    li.style.setProperty('--c', entry.color);
    const stage = el('div', 'slat-stage');
    stage.setAttribute('aria-hidden', 'true');
    const home = entry.wide ? 0.38 : entry.state === 'now' ? 0.29 : 0.32;
    const slat = { entry, li, stage, home, mist: null, video: null };
    if (done) {
      const art = el('div', 'slat-art');
      art.style.setProperty('--focus', entry.focus);
      stage.style.setProperty('--film', entry.film);
      for (const src of kit.cover(entry.id)) {
        const img = el('img');
        img.alt = '';
        img.src = src;
        art.appendChild(img);
      }
      stage.appendChild(art);
      if (!seen.includes(entry.id)) {
        const canvas = el('canvas');
        stage.appendChild(canvas);
        slat.mist = createMist(canvas, { color: entry.color, mark: false, veil: true, aimY: 0.45 });
        slat.mist.done = () => { slat.mist.free(); slat.mist = null; canvas.remove(); };
      }
    } else {
      const canvas = el('canvas');
      stage.appendChild(canvas);
      slat.mist = createMist(canvas, {
        color: entry.color, shape: entry.shape, ghost: entry.state === 'now' ? 0.62 : 0, mark: entry.state !== 'now' && entry.shape !== 'eyes', aimY: home, big: Boolean(entry.wide), eyes: entry.shape === 'eyes',
      });
    }
    const name = item && !entry.name ? item.text[0].split(' — ')[0] : entry.name;
    const button = el('button', 'slat-open');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.append(el('span', 'slat-tag', name));
    const info = el('div', 'slat-info');
    info.id = `road-${phase}-${slats.length}`;
    button.setAttribute('aria-controls', info.id);
    info.append(el('p', 'slat-state', done ? 'Rebuilt' : entry.state === 'now' ? 'In the workshop' : entry.note || 'In the fog'), el('h3', '', name), el('p', 'slat-line', entry.line));
    if (entry.state === 'now') info.append(buildSteps(entry), el('p', 'road-now', `Right now: ${plan.steps[entry.at].now.toLowerCase()}.`));
    if (done) {
      const link = el('a', 'btn btn-primary', 'See how it works');
      link.href = `./#item/${entry.id}`;
      info.appendChild(link);
    }
    li.append(stage, button, info);
    slats.push(slat);
    button.addEventListener('click', () => open(slat, true));
    li.addEventListener('pointerenter', () => {
      if (!fine.matches) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => open(slat), 90);
    });
    li.addEventListener('pointerleave', () => { clearTimeout(hoverTimer); if (slat.mist && !done) slat.mist.aim(0.5, slat.home); });
    li.addEventListener('pointermove', (ev) => {
      if (!slat.mist || done || opened !== slat || !fine.matches) return;
      const box = slat.mist.canvas.getBoundingClientRect();
      slat.mist.aim(clamp((ev.clientX - box.left) / box.width, 0, 1), clamp((ev.clientY - box.top) / box.height, 0, 0.62));
      once();
    });
    return li;
  }

  function stopFilm(slat) {
    clearTimeout(filmTimer);
    if (!slat?.video) return;
    slat.video.pause();
    slat.video.removeAttribute('src');
    slat.video.load();
    slat.video.remove();
    slat.video = null;
    slat.li.classList.remove('is-playing');
  }
  function startFilm(slat) {
    const src = kit.clip(slat.entry.id);
    if (!src || !live()) return;
    const video = el('video', 'slat-film');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.src = src;
    video.addEventListener('playing', () => slat.li.classList.add('is-playing'), { once: true });
    slat.video = video;
    slat.stage.appendChild(video);
    video.play().catch(() => {});
  }

  function open(slat, byHand = false) {
    if (opened === slat) return;
    const from = opened;
    stopFilm(from);
    opened = slat;
    for (const other of slats) {
      const on = other === slat;
      other.li.classList.toggle('is-open', on);
      other.li.querySelector('.slat-open').setAttribute('aria-expanded', String(on));
      other.li.querySelector('.slat-info').inert = !on;
      if (other.mist && other.entry.state !== 'done') {
        other.mist.goal = on ? 1 : 0;
        other.mist.view = 1;
        if (!on) other.mist.aim(0.5, other.home);
      }
    }
    clearTimeout(viewTimer);
    viewTimer = setTimeout(trimViews, 620);
    once();
    if (slat.entry.state === 'done' && (from || byHand)) filmTimer = setTimeout(() => startFilm(slat), 520);
    if (byHand && phone.matches) setTimeout(() => slat.li.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' }), 420);
  }
  let viewTimer = 0;
  function trimViews() {
    for (const slat of slats) if (slat.mist) slat.mist.view = clamp(slat.li.offsetWidth / slat.stage.offsetWidth, 0, 1);
  }

  function show(index) {
    if (index === phase) return;
    const first = phase < 0;
    stopFilm(opened);
    for (const slat of slats) slat.mist?.free();
    slats = [];
    opened = null;
    phase = index;
    const item = plan.phases[index];
    posts.forEach((post, i) => { if (i === index) post.setAttribute('aria-current', 'step'); else post.removeAttribute('aria-current'); });
    roadMist.aim((index + 0.5) / posts.length, 0.6);
    once();

    const all = entriesOf(item);
    const seen = readSeen();
    const intro = el('header', 'phase-head');
    const words = el('div');
    const title = el('h2', '', item.name);
    title.id = 'phase-title';
    title.tabIndex = -1;
    words.append(title, el('p', '', item.line));
    intro.appendChild(words);
    if (item.unit) intro.appendChild(buildBar(all));
    const armory = el('div', `armory${item.state === 'hidden' ? ' is-vista' : ''}`);
    armory.dataset.n = all.length;
    armory.style.setProperty('--n', all.length);
    for (const group of item.groups) {
      const section = el('section', 'rack');
      section.style.setProperty('--k', group.entries.length);
      const list = el('ul', 'rack-row');
      list.append(...group.entries.map((entry) => buildSlat(entry, seen)));
      if (group.name) section.appendChild(el('h3', 'rack-name', group.name));
      section.appendChild(list);
      armory.appendChild(section);
    }
    body.replaceChildren(intro, armory);
    if (!first && !still.matches) body.animate([{ opacity: 0, translate: '0 18px' }, { opacity: 1, translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    const start = slats.find((slat) => slat.entry.state === 'now') || slats[0];
    open(start);
    // Finished cards burn out of the fog the first time a visitor meets them, in step with the bar.
    slats.filter((slat) => slat.mist && slat.entry.state === 'done').forEach((slat, i) => setTimeout(() => { if (slat.mist) { slat.mist.goal = 1; once(); } }, 260 + i * 170));
    saveSeen([...new Set([...seen, ...all.filter((entry) => entry.state === 'done').map((entry) => entry.id)])]);
    wake();
  }

  const measure = () => {
    const armory = body.querySelector('.armory');
    const wide = armory && opened && opened.li.offsetWidth;
    if (wide) once();
  };
  new ResizeObserver(() => { measure(); clearTimeout(viewTimer); viewTimer = setTimeout(trimViews, 200); }).observe(body);
  document.addEventListener('visibilitychange', wake);
  new MutationObserver(() => { if (live()) wake(); else stopFilm(opened); }).observe(root, { attributes: true, attributeFilter: ['data-tab'] });
  new MutationObserver(() => stopFilm(opened)).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  window.LoTRoadmap = {
    /* `tools` gives this page the item data, card layers and footage that app.js already knows. */
    init(data, tools) {
      plan = data;
      kit = tools;
      document.getElementById('road-intro').textContent = plan.intro;
      document.getElementById('road-date').textContent = plan.updated;
      buildRoad();
    },
    open(number) {
      if (!plan) return;
      const wanted = Number(number) - 1;
      show(plan.phases[wanted] ? wanted : Math.max(0, phase));
    },
    rest() { stopFilm(opened); },
  };
})();
