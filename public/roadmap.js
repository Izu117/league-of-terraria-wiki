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
  const loaded = new Map();
  const loadImage = (src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { loaded.set(src, img); resolve(img); };
    img.onerror = () => resolve(null);
    img.src = src;
  });

  /* One canvas of fog. `clear` 0..1 opens a hole that shows the shape; `ghost` keeps a little of it visible. */
  function createMist(canvas, { color, shape, ghost = 0, mark = true, far = 0, veil = false, thin = null, aimY = 0.34, big = false, eyes = false }) {
    const tones = ramp(color);
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let image;
    let out;
    let glyph;
    let form;
    const source = `./assets/road/${shape}.png`;
    let art = (shape && loaded.get(source)) || null;
    let small = phone.matches;
    let span = 74;
    const mist = { canvas, on: false, clear: 0, goal: 0, x: 0.5, y: aimY, tx: 0.5, ty: aimY, box: null, drift: Math.random() * 90, done: null };

    function build() {
      const cssW = canvas.offsetWidth;
      const cssH = canvas.offsetHeight;
      if (!cssW || !cssH) return false;
      const nw = Math.ceil(cssW / PX);
      const nh = Math.ceil(cssH / PX);
      if (nw === w && nh === h && small === phone.matches) return true;
      if (w) mist.box = null;
      small = phone.matches;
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
      if (mark && (mark !== 'shape' || art)) {
        g.font = `800 ${big ? Math.round(Math.min(h * 0.5, 84)) : phone.matches ? 24 : 42 - far * 3}px "Atkinson Hyperlegible Next", sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.filter = 'blur(1.2px)';
        if (mark === 'shape') {
          const k = Math.min(23 / art.width, (phone.matches ? 17 : 30) / art.height);
          g.filter = 'blur(0.4px)';
          g.drawImage(art, w / 2 - (art.width * k) / 2, h * aimY - (art.height * k) / 2, art.width * k, art.height * k);
        } else g.fillText('?', w / 2, h * aimY);
        const data = g.getImageData(0, 0, w, h).data;
        glyph = new Float32Array(w * h);
        for (let i = 0; i < glyph.length; i++) glyph[i] = data[i * 4 + 3] / 255;
        g.filter = 'none';
        g.clearRect(0, 0, w, h);
      }
      form = null;
      if (art) {
        const room = Math.min((w * 0.9) / art.width, (h * 0.64) / art.height);
        const fit = room < 1 ? room : Math.floor(room);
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
      const [l, r, u, b] = mist.box || [0, 1, 0, 1];
      const from = Math.max(0, Math.floor(w * l) - 1);
      const to = Math.min(w, Math.ceil(w * r) + 1);
      const up = Math.max(0, Math.floor(h * u) - 1);
      const down = Math.min(h, Math.ceil(h * b) + 1);
      for (let y = up; y < down; y++) {
        const low = y / h;
        const shade = low < 0.5 ? 1 : 1 - (low - 0.5) * 1.35;
        for (let x = from; x < to; x++) {
          const i = y * w + x;
          const n = noise[((y + ay) & 127) * SIZE + ((x + ax) & 127)] * 0.62
            + noise[((y * 2 - by) & 127) * SIZE + ((x * 2 - bx) & 127)] * 0.38;
          const d = BAYER[(y & 3) * 4 + (x & 3)];
          let open = 0;
          if (reach > 0.5 && Math.abs(x - cx) < reach + 28 && Math.abs(y - cy) < reach + 28) open = clamp((reach - Math.hypot(x - cx, y - cy)) / 16 + (n - 0.5) * 3.4, 0, 1);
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
            if (sx >= 0 && sy >= 0 && sx < w && sy < h) fog += glyph[sy * w + sx] * (1.2 + n * 2.6) * (1 - far * 0.09) * (1 - mist.clear);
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
      ctx.putImageData(image, 0, 0, from, up, to - from, down - up);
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
    if (shape && !art) loadImage(source).then((img) => { art = img; w = 0; once(); });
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
    if (still.matches || dt >= 38) {
      last = now;
      for (const mist of mists) if (mist.on) { mist.step(Math.min(dt, 120)); mist.draw(now); }
    }
    if (!still.matches) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && live()) raf = requestAnimationFrame(frame); }
  // Without motion the fog is a picture, redrawn only when something changes.
  function once() { if (still.matches) wake(); }
  still.addEventListener('change', () => { wake(); syncFilm(); });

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
  const axe = document.getElementById('road-axe');
  const cut = document.getElementById('road-cut');
  const titleBox = document.getElementById('road-title');
  const barBox = document.getElementById('road-bar');
  const RED = ['#160810', '#7a2038', '#ff9a7a', '#4d1428', '#33101f', '#1a0a12', '#d2385a', '#0d0308'].map(rgb);
  const LANDMARKS = [['pillar', 0.55, 0.42], ['soldier', 0.42, 0.5], ['bull', 0.62, 0.6], ['tree', 0.9, 0.62], ['gate', 0.34, 0.5]];
  const MARKS = {};

  const loadMarks = () => Promise.all(LANDMARKS.map(async ([name]) => { MARKS[name] ||= await loadImage(`./assets/home/${name}.webp`); }));
  async function paintRoad() {
    const w = head.offsetWidth;
    const h = scene.offsetHeight;
    if (!w || !h) return;
    const scale = phone.matches ? 3 : 4;
    if (LANDMARKS.some(([name]) => !(name in MARKS))) await loadMarks();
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
    new ResizeObserver(() => { paintRoad(); if (!flight) placeAxe(); once(); }).observe(head);
  }

  /* ---- Darius's axe marks the open phase: it is thrown there, and the fog parts where it lands ---- */
  const REST = 82;
  const blade = { x: spotOf(0), y: 0, turn: REST };
  let flight = 0;
  function spotOf(index) { return (index + (index ? 0.2 : phone.matches ? 0.6 : 0.34)) / 6; }
  function placeAxe() {
    const w = head.offsetWidth;
    if (!w) return;
    const h = scene.offsetHeight;
    axe.style.setProperty('transform', `translate(${(blade.x * w).toFixed(1)}px, ${(h * 0.9 + blade.y * h).toFixed(1)}px) rotate(${blade.turn.toFixed(1)}deg)`);
  }
  function throwAxe(index, instant) {
    cancelAnimationFrame(flight);
    flight = 0;
    const to = spotOf(index);
    const ctx = cut.getContext('2d');
    ctx.clearRect(0, 0, cut.width, cut.height);
    if (instant || still.matches || to === blade.x) {
      Object.assign(blade, { x: to, y: 0, turn: REST });
      placeAxe();
      roadMist.aim(to + 0.05, 0.62);
      roadMist.goal = 0.5;
      return;
    }
    const from = { ...blade, turn: blade.turn % 360 };
    const dir = Math.sign(to - from.x);
    const far = Math.abs(to - from.x);
    const time = 460 + far * 420;
    const turn = REST + dir * 360 * (far > 0.4 ? 3 : 2);
    const start = performance.now();
    const px = 4;
    const w = Math.ceil(head.offsetWidth / px);
    const h = Math.ceil(scene.offsetHeight / px);
    cut.width = w;
    cut.height = h;
    const bits = Array.from({ length: 16 }, (_, i) => ({ vx: (Math.random() - 0.5) * 1.7 + dir * 0.4, vy: -0.6 - Math.random() * 1.5, s: i % 4 ? 1 : 2 }));
    const size = axe.offsetWidth / px;
    const trail = [];
    let landed = false;
    roadMist.goal = 0.34;
    const tick = (now) => {
      if (!live()) { flight = 0; throwAxe(index, true); return; }
      const t = clamp((now - start) / time, 0, 1);
      const after = now - start - time;
      ctx.clearRect(0, 0, w, h);
      if (t < 1) {
        const go = t < 0.5 ? 2 * t * t : 1 - ((2 - 2 * t) ** 2) / 2;
        blade.x = from.x + (to - from.x) * (go * 0.55 + t * 0.45);
        blade.y = from.y * (1 - t) - Math.sin(Math.PI * t) * 0.36;
        blade.turn = from.turn + (turn - from.turn) * t;
        trail.push([blade.x * w, (0.9 + blade.y) * h - size * 0.1, now]);
        roadMist.x = blade.x;
        roadMist.y = 0.9 + blade.y;
        roadMist.aim(blade.x, 0.9 + blade.y);
      } else if (!landed) {
        landed = true;
        Object.assign(blade, { x: to, y: 0, turn: REST });
        roadMist.aim(to + 0.05, 0.62);
        roadMist.goal = 0.78;
      }
      placeAxe();
      // The path of the blade: a ribbon that thins out behind it.
      for (let i = 1; i < trail.length; i++) {
        const age = (now - trail[i][2]) / 260;
        if (age >= 1) continue;
        const [x0, y0] = trail[i - 1];
        const [x1, y1] = trail[i];
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
        const thick = Math.max(1, Math.round(Math.sin(Math.PI * Math.min(1, age * 0.86 + 0.14)) * size * 0.3));
        for (let s = 0; s < steps; s++) {
          const x = Math.round(x0 + ((x1 - x0) * s) / steps);
          const y = Math.round(y0 + ((y1 - y0) * s) / steps);
          ctx.fillStyle = age < 0.3 ? '#ff9a7a' : age < 0.65 ? '#d2385a' : '#7a2038';
          ctx.fillRect(x, y - (thick >> 1), 1, thick);
        }
      }
      if (after >= 0) {
        // One clean cut across the fog, then grit from the ground.
        const cx = to * w;
        const k = clamp(after / 400, 0, 1);
        const lead = Math.min(1, k * 2.4);
        const tail = Math.max(0, (k - 0.3) / 0.7) ** 1.4;
        const r = Math.min(h * 0.74, w * 0.24);
        const mid = cx + dir * r * 0.2;
        for (let a = 0; a < 200 && k < 1; a++) {
          const p = a / 200;
          if (p > lead || p < tail) continue;
          const ang = -Math.PI * 0.92 + p * Math.PI * 0.86;
          const fat = Math.sin(Math.PI * clamp((p - tail) / (lead - tail || 1), 0, 1)) * r * 0.26 * (1 - k * 0.6);
          for (let q = 0; q < fat; q++) {
            ctx.fillStyle = q < fat * 0.3 ? '#fff2e6' : q < fat * 0.62 ? '#ff9a7a' : '#d2385a';
            ctx.fillRect(Math.round(mid + dir * Math.cos(ang) * (r - q)), Math.round(h * 0.92 + Math.sin(ang) * (r - q)), 2, 2);
          }
        }
        const f = after / 16.7;
        ctx.fillStyle = '#d2385a';
        for (const bit of bits) {
          const y = h * 0.9 + bit.vy * f + 0.055 * f * f;
          if (y < h * 0.91) ctx.fillRect(Math.round(cx + bit.vx * f), Math.round(y), bit.s, bit.s);
        }
      }
      if (after > 760) { ctx.clearRect(0, 0, w, h); roadMist.goal = 0.5; flight = 0; } else flight = requestAnimationFrame(tick);
    };
    flight = requestAnimationFrame(tick);
  }

  const entriesOf = (item) => (item.groups || []).flatMap((group) => group.entries);
  function noteFor(item) {
    const all = entriesOf(item);
    if (item.state === 'hidden') return 'Hidden for now';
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
  let filmDue = 0;
  let asked = false;
  let inView = false;
  let covered = false;
  let held = false;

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
      if (entry.state === 'now') cell.style.setProperty('--part', `${Math.max(18, (entry.at / plan.steps.length) * 100)}%`);
      bar.appendChild(cell);
    });
    box.append(label, bar);
    const next = all.find((entry) => entry.note);
    if (now.length || next) {
      const line = el('p', 'boss-next');
      if (now.length) line.append('Now: ', el('strong', '', now.map((entry) => entry.name).join(', ')));
      if (next) line.append(now.length ? ', then ' : 'Next: ', el('strong', '', next.name));
      box.appendChild(line);
    }
    return box;
  }
  const rank = (entry) => ({ done: 0, now: 1 }[entry.state] ?? 2);

  function buildSteps(entry) {
    const list = el('ol', 'road-steps');
    plan.steps.forEach((step, i) => {
      const li = el('li', i < entry.at ? 'is-done' : i === entry.at ? 'is-now' : '');
      li.append(el('i'), el('span', '', step.name));
      if (i < entry.at) li.append(el('b', 'sr-only', '(done)'));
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
    const home = entry.wide ? 0.36 : 0.3;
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
        slat.mist.done = () => { saveSeen([...new Set([...readSeen(), entry.id])]); slat.mist.free(); slat.mist = null; canvas.remove(); };
      }
    } else {
      const canvas = el('canvas');
      stage.appendChild(canvas);
      slat.mist = createMist(canvas, {
        color: entry.color, shape: entry.shape, mark: entry.shape === 'eyes' ? false : entry.state === 'now' || entry.note ? 'shape' : true, far: entry.far || 0, aimY: home, big: Boolean(entry.wide), eyes: entry.shape === 'eyes',
      });
    }
    const name = item && !entry.name ? item.text[0].split(' — ')[0] : entry.name;
    const button = el('button', 'slat-open');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.append(el('span', 'slat-tag', name));
    const badge = entry.state === 'now' ? plan.steps[entry.at].name : entry.note;
    if (badge || done) button.append(el('span', 'slat-badge', badge || 'Finished'));
    // A phase with one card has nothing to expand.
    button.hidden = plan.phases[phase].state === 'hidden';
    const info = el('div', 'slat-info');
    info.id = `road-${phase}-${slats.length}`;
    button.setAttribute('aria-controls', info.id);
    if (!button.hidden) info.append(el('p', 'slat-state', done ? 'Finished' : entry.state === 'now' ? 'In progress' : entry.note || entry.label || 'Not started'));
    info.append(el('h3', '', name), el('p', 'slat-line', entry.line));
    if (entry.state === 'now') info.append(buildSteps(entry), el('p', 'road-now', `Right now: ${plan.steps[entry.at].now.toLowerCase()}.`));
    if (done) {
      const link = el('a', 'btn btn-primary', 'See how it works');
      link.href = `./#item/${entry.id}`;
      info.appendChild(link);
    }
    li.append(stage, button, info);
    slats.push(slat);
    button.addEventListener('click', () => { if (opened === slat) toggleFilm(); else open(slat, true); });
    li.addEventListener('pointerenter', () => {
      if (!fine.matches) return;
      clearTimeout(hoverTimer);
      if (done) kit.warm(kit.clip(entry.id));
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
    const src = kit.clip(slat.entry.id, asked);
    if (!src || slat.video) return;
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

  /* Footage runs only while its card is open, on screen and not covered by an item page. */
  const filmWatch = 'IntersectionObserver' in window && new IntersectionObserver((records) => {
    for (const record of records) if (record.target === opened?.li) inView = record.isIntersecting && record.intersectionRatio >= 0.45;
    syncFilm();
  }, { threshold: [0, 0.45] });
  function syncFilm() {
    clearTimeout(filmTimer);
    const slat = opened;
    if (slat?.entry.state !== 'done') return;
    // Away from the page the decoder is let go; off screen the clip only waits.
    if (!live() || covered) { stopFilm(slat); return; }
    if (!inView || held || (still.matches && !asked)) { slat.video?.pause(); return; }
    if (slat.video) slat.video.play().catch(() => {});
    else filmTimer = setTimeout(() => startFilm(slat), Math.max(120, filmDue - performance.now()));
  }
  function toggleFilm() {
    if (opened?.entry.state !== 'done') return false;
    held = Boolean(opened.video && !opened.video.paused);
    asked = true;
    filmDue = 0;
    syncFilm();
    return true;
  }
  function open(slat, byHand = false) {
    if (opened === slat || !slats.includes(slat)) return;
    const from = opened;
    stopFilm(from);
    opened = slat;
    asked = byHand;
    held = false;
    if (slat.entry.state === 'done') kit.warm(kit.clip(slat.entry.id, byHand));
    inView = !filmWatch;
    filmDue = performance.now() + (from || byHand ? 520 : 1300);
    if (from && filmWatch) filmWatch.unobserve(from.li);
    if (filmWatch) filmWatch.observe(slat.li);
    for (const other of slats) {
      const on = other === slat;
      other.li.classList.toggle('is-open', on);
      other.li.querySelector('.slat-open').setAttribute('aria-expanded', String(on));
      other.li.querySelector('.slat-info').inert = !on;
      if (other.mist && other.entry.state !== 'done') {
        other.mist.goal = on ? 1 : 0;
        if (!on) other.mist.aim(0.5, other.home);
      }
    }
    for (const moving of [slat, from]) if (moving?.mist) moving.mist.box = null;
    clearTimeout(viewTimer);
    viewTimer = setTimeout(trimViews, 620);
    once();
    syncFilm();
    if (byHand && phone.matches) holdRow(slat.li);
  }
  /* On phones a row above may close while this one opens. Steer the scroll so the tapped row glides straight to its place. */
  let holding = 0;
  function letGo() { cancelAnimationFrame(holding); holding = 0; }
  for (const type of ['touchstart', 'wheel']) window.addEventListener(type, letGo, { passive: true });
  function holdRow(li) {
    letGo();
    const top = document.querySelector('.site-header').getBoundingClientRect().bottom + 12;
    const from = li.getBoundingClientRect().top;
    const tall = parseFloat(getComputedStyle(li).getPropertyValue('--open-h')) || 440;
    const to = Math.max(top, Math.min(from, innerHeight - tall - 12));
    const start = performance.now();
    const time = still.matches ? 1 : 500;
    const tick = (now) => {
      if (!live() || !li.isConnected) { holding = 0; return; }
      const t = clamp((now - start) / time, 0, 1);
      const want = from + (to - from) * (1 - (1 - t) ** 3);
      window.scrollBy({ top: li.getBoundingClientRect().top - want, behavior: 'instant' });
      holding = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    holding = requestAnimationFrame(tick);
  }
  let viewTimer = 0;
  function trimViews() {
    for (const { mist, li, stage } of slats) {
      if (!mist || !stage.offsetWidth) continue;
      const a = li.getBoundingClientRect();
      const b = stage.getBoundingClientRect();
      const part = (v, from, size) => clamp((v - from) / size, 0, 1);
      mist.box = [part(a.left, b.left, b.width), part(a.right, b.left, b.width), part(a.top, b.top, b.height), part(a.bottom, b.top, b.height)];
    }
    once();
  }

  function show(index) {
    if (index === phase) return;
    const first = phase < 0;
    const dir = index > phase ? 1 : -1;
    letGo();
    clearTimeout(hoverTimer);
    if (filmWatch) filmWatch.disconnect();
    stopFilm(opened);
    for (const slat of slats) slat.mist?.free();
    slats = [];
    opened = null;
    phase = index;
    const item = plan.phases[index];
    posts.forEach((post, i) => { if (i === index) post.setAttribute('aria-current', 'step'); else post.removeAttribute('aria-current'); });
    if (!first) document.getElementById('road-say').textContent = `${item.name}. ${noteFor(item)}.`;
    throwAxe(index, first);
    once();

    const all = entriesOf(item);
    const seen = readSeen();
    const title = el('h2', '', item.name);
    title.id = 'phase-title';
    title.tabIndex = -1;
    titleBox.replaceChildren(title, el('p', '', item.line));
    barBox.replaceChildren(...(item.unit ? [buildBar(all)] : []));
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
    // The old phase leaves the way you came from; the new one arrives from the way you are heading.
    const old = body.querySelector('.armory:not(.is-leaving)');
    body.querySelector('.is-leaving')?.remove();
    body.prepend(armory);
    if (first || still.matches) old?.remove();
    else {
      const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
      const slide = (node, x, delay, duration) => node.animate([{ opacity: 0, translate: `${x * dir}px 0` }, { opacity: 1, translate: '0 0' }], { duration, delay, easing: ease, fill: 'backwards' });
      // Interrupted half way in: leave from where it is, not from its finished place.
      const held = [...old.children].map((rack) => { const { opacity, translate } = getComputedStyle(rack); return [rack, opacity, translate]; });
      for (const [rack, opacity, translate] of held) {
        for (const move of rack.getAnimations()) if (!(move instanceof CSSTransition)) move.cancel();
        rack.style.setProperty('opacity', opacity);
        rack.style.setProperty('translate', translate);
      }
      old.classList.add('is-leaving');
      old.inert = true;
      old.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${-120 * dir}px 0` }], { duration: 150, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }).onfinish = () => old.remove();
      const racks = [...armory.children];
      (dir > 0 ? racks : racks.reverse()).forEach((rack, i) => slide(rack, 160, 130 + i * 50, 540));
      for (const box of [titleBox, barBox]) for (const move of box.getAnimations()) move.cancel();
      slide(titleBox, 48, 0, 460);
      slide(barBox, 48, 60, 460);
    }
    const start = slats[0];
    open(start);
    // Finished cards burn out of the fog the first time a visitor meets them, in step with the bar.
    slats.filter((slat) => slat.mist && slat.entry.state === 'done').forEach((slat, i) => setTimeout(() => { if (slat.mist) { slat.mist.goal = 1; once(); } }, 260 + i * 170));
    // Paint before the tab transition takes its picture of the page.
    if (live()) { paintRoad(); for (const mist of mists) { mist.draw(performance.now()); mist.drawn = true; } }
    wake();
  }

  const measure = () => {
    const armory = body.querySelector('.armory');
    const wide = armory && opened && opened.li.offsetWidth;
    if (wide) once();
  };
  new ResizeObserver(() => { measure(); clearTimeout(viewTimer); viewTimer = setTimeout(trimViews, 200); }).observe(body);
  document.addEventListener('visibilitychange', () => { wake(); syncFilm(); });
  new MutationObserver(() => { if (live()) wake(); else { letGo(); clearTimeout(hoverTimer); } syncFilm(); }).observe(root, { attributes: true, attributeFilter: ['data-tab'] });
  new MutationObserver(() => { stopFilm(opened); filmDue = performance.now() + 500; syncFilm(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  window.LoTRoadmap = {
    /* `tools` gives this page the item data, card layers and footage that app.js already knows. */
    init(data, tools) {
      plan = data;
      kit = tools;
      document.getElementById('road-date').textContent = plan.updated;
      buildRoad();
      const ahead = () => { loadMarks(); for (const entry of entriesOf(plan.phases[0])) if (entry.shape) loadImage(`./assets/road/${entry.shape}.png`); };
      if ('requestIdleCallback' in window) requestIdleCallback(ahead, { timeout: 3000 }); else setTimeout(ahead, 1500);
    },
    open(number) {
      if (!plan) return;
      const wanted = Number(number) - 1;
      show(plan.phases[wanted] ? wanted : Math.max(0, phase));
      // Coming back by the bare tab link keeps the open phase, so the address says which one.
      if (wanted !== phase && phase > 0) history.replaceState(history.state, '', `#roadmap/${phase + 1}`);
    },
    toggle: () => live() && toggleFilm(),
    rest(on) { covered = on; if (on) letGo(); syncFilm(); },
  };
})();
