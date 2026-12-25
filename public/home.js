/* Home: a pixel world with three places. The camera travels between them; every layer is drawn once
   per size and theme, then only moved by the compositor. Links and routing stay in app.js. */
(() => {
  'use strict';
  const root = document.documentElement;
  const home = document.getElementById('view-home');
  const world = home.querySelector('.home-world');
  const scenes = [...home.querySelectorAll('.home-scene')];
  const slots = [...home.querySelectorAll('.home-slot')];
  const TABS = ['devlog', 'animations', 'wiki'];
  const LAST = TABS.length - 1;

  /* [sky top, sky bottom, light, far hills, near hills, ground, ground edge, foreground] */
  const PALETTES = {
    dark: [
      ['#120e2b', '#54306a', '#ee83c5', '#3a2456', '#2a1b45', '#191231', '#8a5aa8', '#0b0818'],
      ['#160507', '#6b1f12', '#ff7a26', '#4a150f', '#320d0c', '#1c0708', '#d2541c', '#0d0304'],
      ['#06192b', '#17606a', '#f5b83d', '#134a55', '#0e3644', '#0a2430', '#d59a35', '#041018'],
    ],
    light: [
      ['#6a78cf', '#f5b5d6', '#ffe3f0', '#b184c4', '#7d5a9f', '#4a3570', '#f59ccb', '#2a1d48'],
      ['#8c2f1f', '#ffb055', '#ffe08a', '#b5482a', '#7d2a1c', '#4a1612', '#ff8a35', '#2a0b0a'],
      ['#2a93c2', '#ffe6a6', '#fff6d0', '#d9b46a', '#b98842', '#7c5529', '#ffd873', '#3c2813'],
    ],
  };
  const GLOW = ['#ee83c5', '#ff7a26', '#f5b83d'];
  /* name, frames, frame width, frame height, share of the height, x on desktop, x on phones, extra */
  const PROPS = [
    { depth: 0.72, at: 0, name: 'tree', n: 1, w: 248, h: 240, fill: 0.82, x: 85, px: 22 },
    { depth: 1, at: 0, name: 'gate', n: 1, w: 62, h: 58, fill: 0.2, x: 55, px: 88 },
    { depth: 1, at: 0, name: 'maiden', n: 8, w: 72, h: 64, fill: 0.56, x: 67, px: 66, ms: 1100, float: 5 },
    { depth: 0.72, at: 1, name: 'pillar', n: 3, w: 78, h: 96, fill: 0.5, x: 55, px: 12, ms: 420 },
    { depth: 0.72, at: 1, name: 'pillar', n: 3, w: 78, h: 96, fill: 0.58, x: 90, px: 88, ms: 360 },
    { depth: 1, at: 1, name: 'bull', n: 4, w: 142, h: 150, fill: 0.66, x: 73, px: 50, ms: 1300, float: 4 },
    { depth: 1, at: 1, name: 'pillar', n: 3, w: 78, h: 96, fill: 0.27, x: 61, px: 24, ms: 390 },
    { depth: 1, at: 1, name: 'pillar', n: 3, w: 78, h: 96, fill: 0.3, x: 85, px: 80, ms: 450 },
    { depth: 0.72, at: 2, name: 'disc', n: 1, w: 300, h: 140, fill: 0.56, x: 72, px: 50, float: 20, phoneFloat: 10, phoneFill: 0.34 },
    { depth: 1, at: 2, name: 'soldier', n: 6, w: 144, h: 112, fill: 0.36, x: 57, px: 20, ms: 900 },
    { depth: 1, at: 2, name: 'soldier', n: 6, w: 144, h: 112, fill: 0.36, x: 89, px: 82, ms: 900, flip: true },
  ];
  const ORBIT = ['infinity_edge', 'heartsteel', 'black_hole_gauntlet', 'lost_chapter', 'galeforce', 'divine_sunderer', 'frozen_heart', 'kraken_slayer', 'sunfire_aegis', 'detonation_orb'];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);

  const make = (tag, cls, parent) => {
    const node = document.createElement(tag);
    node.className = cls;
    parent.appendChild(node);
    return node;
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  const wave = (x, seed) => {
    const i = Math.floor(x);
    const f = x - i;
    const k = f * f * (3 - 2 * f);
    return hash(i + seed) * (1 - k) + hash(i + 1 + seed) * k;
  };

  /* ---- stage ---- */
  const skies = TABS.map(() => make('canvas', 'home-sky', world));
  const layer = (depth) => ({ depth, node: make('div', 'home-layer', world) });
  const far = layer(0.3);
  const hills = layer(0.55);
  const back = layer(0.72);
  const ground = layer(1);
  const front = layer(1.5);
  const layers = [far, hills, back, ground, front];
  for (const l of [far, hills, ground, front]) l.canvas = make('canvas', '', l.node);
  const motes = make('canvas', 'home-motes', world);
  const sets = new Map();
  for (const l of [back, ground]) {
    sets.set(l.depth, TABS.map((_, i) => {
      const set = make('div', 'home-set', l.node);
      set.style.left = `${i * l.depth * 100}%`;
      return set;
    }));
  }
  const props = PROPS.map((spec) => {
    const node = make('div', `home-prop${spec.float ? ' floats' : ''}`, sets.get(spec.depth)[spec.at]);
    node.style.backgroundImage = `url(./assets/home/${spec.name}.webp)`;
    if (spec.float) node.style.setProperty('--y', `${spec.float}%`);
    if (spec.flip) node.style.scale = '-1 1';
    return { ...spec, node, anim: null };
  });
  const orbit = ORBIT.map((id) => {
    const img = make('img', 'home-orbit', sets.get(0.72)[2]);
    img.alt = '';
    img.src = `./assets/items/${id}.png`;
    return img;
  });

  let W = 0;
  let H = 0;
  let px = 4;
  let orbitR = 0;
  let orbitY = 0;

  function paint(canvas, w, h, shade) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * px}px`;
    canvas.style.height = `${h * px}px`;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    const out = new Uint32Array(image.data.buffer);
    shade(out);
    ctx.putImageData(image, 0, 0);
  }
  const pack = (c) => (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0];

  function paintSky(out, w, h, colors, seed, { cx, cy, floor, stars }) {
    const [top, bottom, light] = colors;
    const steps = [];
    for (let i = 0; i <= 8; i++) steps.push(pack(top.map((v, c) => Math.round(v + (bottom[c] - v) * (i / 8)))));
    const lit = [];
    for (let i = 1; i <= 4; i++) lit.push(pack(bottom.map((v, c) => Math.round(v + (light[c] - v) * i * 0.13))));
    const radius = h * 0.62;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = BAYER[(y & 3) * 4 + (x & 3)];
        const cloud = (wave(x / 26, seed * 40 + Math.floor(y / 5)) - 0.5) * 0.9;
        let color = steps[clamp(Math.round((y / floor) * 8 + cloud + d * 0.8), 0, 8)];
        const glow = (1 - Math.hypot(x - cx, y - cy) / radius) * 4.6 + d * 0.9;
        if (glow > 0.5) color = lit[clamp(Math.floor(glow), 0, 3)];
        out[y * w + x] = color;
      }
    }
    if (stars) {
      for (let i = 0; i < w * h / 420; i++) {
        out[Math.floor(hash(i + seed * 99) * h * 0.6) * w + Math.floor(hash(i * 3.7 + seed) * w)] = pack(light);
      }
    }
  }

  /* Hills: rounded in the graveyard, jagged in the fire, wide dunes in the desert. */
  const shapes = [
    (x, k) => wave(x / (34 * k), 3) * 0.7 + wave(x / (13 * k), 9) * 0.3,
    (x, k) => Math.abs((x / (19 * k)) % 2 - 1) * 0.55 + wave(x / (7 * k), 21) * 0.45,
    (x, k) => wave(x / (60 * k), 33) * 0.75 + Math.abs((x / (46 * k)) % 2 - 1) * 0.25,
  ];

  /* A whole still landscape in one canvas: page headers and item pages. */
  function paintScene(canvas, cssW, cssH, scale, colors, shape, seed, { cx, cy, stars, ground: base }) {
    const w = Math.ceil(cssW / scale);
    const h = Math.ceil(cssH / scale);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    const out = new Uint32Array(image.data.buffer);
    const floor = Math.round(h * (1 - base));
    paintSky(out, w, h, colors, shape, { cx: w * cx, cy: h * cy, floor, stars });
    const ridge = (top, amp, k, body, edge) => {
      for (let x = 0; x < w; x++) {
        const y0 = Math.max(0, Math.round(top - amp * shapes[shape](x + seed, k)));
        for (let y = y0; y < h; y++) out[y * w + x] = pack(edge && y - y0 < 1 + Math.round(hash(x) * 1.4) ? colors[edge] : colors[body]);
      }
    };
    ridge(floor - 1, h * 0.42, 0.7, 3, 0);
    ridge(floor, h * 0.24, 0.6, 4, 0);
    ridge(floor + 1, 2, 0.5, 5, 6);
    ctx.putImageData(image, 0, 0);
  }

  function draw() {
    const pal = PALETTES[root.dataset.theme === 'dark' ? 'dark' : 'light'].map((p) => p.map(rgb));
    const phone = W < 720;
    const w = Math.ceil(W / px);
    const h = Math.ceil(H / px);
    const floor = Math.round(h * (phone ? 0.79 : 0.8));
    skies.forEach((canvas, s) => paint(canvas, w, h, (out) => paintSky(out, w, h, pal[s], s,
      { cx: w * (phone ? 0.5 : 0.72), cy: h * (phone ? 0.58 : 0.45), floor, stars: root.dataset.theme === 'dark' })));
    const strip = (l, top, amp, k, body, edge) => {
      const lw = Math.ceil((W * (1 + LAST * l.depth)) / px) + 2;
      paint(l.canvas, lw, h, (out) => {
        for (let x = 0; x < lw; x++) {
          const t = clamp((x - w / 2) / (w * l.depth), 0, LAST);
          const a = Math.min(LAST - 1, Math.floor(t));
          const f = clamp((t - a - 0.35) / 0.3, 0, 1);
          const y0 = Math.round(top - amp * (shapes[a](x, k) * (1 - f) + shapes[a + 1](x, k) * f));
          for (let y = Math.max(0, y0); y < h; y++) {
            const biome = pal[f + BAYER[(y & 3) * 4 + (x & 3)] * 0.9 > 0.5 ? a + 1 : a];
            const rim = edge && y - y0 < 1 + Math.round(hash(x) * 1.4);
            out[y * lw + x] = pack(rim ? biome[edge] : biome[body]);
          }
        }
      });
    };
    strip(far, floor - 2, h * 0.27, 1, 3, 0);
    strip(hills, floor, h * 0.15, 0.8, 4, 0);
    strip(ground, floor + 1, 2, 0.5, 5, 6);
    strip(front, h + 1, h * 0.09, 0.7, 7, 0);
    motes.width = w;
    motes.height = h;
    motes.style.width = `${w * px}px`;
    motes.style.height = `${h * px}px`;
  }

  function layout() {
    const top = home.getBoundingClientRect().top + window.scrollY;
    home.style.setProperty('--home-top', `${Math.ceil(top)}px`);
    const box = home.getBoundingClientRect();
    if (!box.width || (box.width === W && box.height === H)) return;
    W = box.width;
    H = box.height;
    px = W < 720 ? 3 : H > 900 ? 5 : 4;
    const phone = W < 720;
    const room = phone ? H * 0.62 : H;
    for (const p of props) {
      const limit = p.name === 'disc' && !phone ? Infinity : p.name === 'tree' ? Infinity : (W * (phone ? 0.95 : 0.42)) / p.w;
      const k = Math.max(1, Math.round(Math.min((room * ((phone && p.phoneFill) || p.fill)) / p.h, limit)));
      p.node.style.width = `${p.w * k}px`;
      p.node.style.height = `${p.h * k}px`;
      p.node.style.backgroundSize = `${p.w * k * p.n}px ${p.h * k}px`;
      p.node.style.setProperty('--x', `${phone ? p.px : p.x}%`);
      if (p.float) p.node.style.setProperty('--y', `${(phone && p.phoneFloat) || p.float}%`);
      p.anim?.cancel();
      p.anim = p.n > 1 ? p.node.animate(
        { backgroundPosition: ['0 0', `${-p.w * k * p.n}px 0`] },
        { duration: p.ms, iterations: Infinity, easing: `steps(${p.n})` }) : null;
      if (p.name === 'disc') {
        orbitR = p.w * k * (phone ? 0.5 : 0.54);
        orbitY = H * (phone ? 0.79 : 0.8) - H * ((phone && p.phoneFloat) || p.float) / 100 - (p.h * k) / 2;
      }
    }
    for (const img of orbit) {
      img.style.setProperty('--x', `${phone ? 50 : 72}%`);
      img.style.height = `${phone ? 40 : Math.round(clamp(H * 0.1, 56, 96))}px`;
    }
    draw();
    place();
  }

  /* ---- page headers: each page opens in the place its door led to ---- */
  const CAST = [
    [{ name: 'tree', fill: 1.02, x: 87 }, { name: 'gate', fill: 0.3, x: 60 }, { name: 'maiden', fill: 0.76, x: 73, px: 84, lift: 8 }],
    [{ name: 'pillar', fill: 0.62, x: 59 }, { name: 'bull', fill: 0.98, x: 76, px: 82, lift: 2 }, { name: 'pillar', fill: 0.42, x: 68 }, { name: 'pillar', fill: 0.6, x: 90 }],
    [{ name: 'disc', fill: 0.94, x: 77, px: 92, lift: 12 }, { name: 'soldier', fill: 0.72, x: 60 }, { name: 'soldier', fill: 0.72, x: 93, flip: true }],
  ];
  const biomes = [...document.querySelectorAll('.biome')].map((node) => {
    const index = Number(node.dataset.biome);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    node.prepend(canvas);
    const cast = CAST[index].map((spec) => {
      const sheet = PROPS.find((p) => p.name === spec.name);
      const prop = make('div', 'biome-prop', node);
      prop.style.backgroundImage = `url(./assets/home/${spec.name}.webp)`;
      if (spec.flip) prop.style.scale = '-1 1';
      return { ...sheet, ...spec, px: spec.px, node: prop, anim: null };
    });
    let seen = '';
    const biome = {
      paint(force) {
        const w = node.offsetWidth;
        const h = node.offsetHeight;
        if (!w || (!force && seen === `${w}x${h}`)) return;
        seen = `${w}x${h}`;
        const phone = w < 720;
        const night = root.dataset.theme === 'dark';
        paintScene(canvas, w, h, phone ? 3 : 4, PALETTES[night ? 'dark' : 'light'][index].map(rgb), index, 40,
          { cx: phone ? 0.84 : 0.76, cy: 0.45, stars: night, ground: 0.12 });
        for (const p of cast) {
          p.node.hidden = phone && !p.px;
          const k = Math.max(1, Math.round((h * p.fill) / p.h));
          p.node.style.width = `${p.w * k}px`;
          p.node.style.height = `${p.h * k}px`;
          p.node.style.backgroundSize = `${p.w * k * p.n}px ${p.h * k}px`;
          p.node.style.left = `${phone ? p.px : p.x}%`;
          p.node.style.bottom = `${p.lift || 10}%`;
          p.anim?.cancel();
          p.anim = p.n > 1 ? p.node.animate({ backgroundPosition: ['0 0', `${-p.w * k * p.n}px 0`] },
            { duration: p.ms, iterations: Infinity, easing: `steps(${p.n})` }) : null;
        }
      },
      play(on) { for (const p of cast) if (p.anim) { if (on) p.anim.play(); else p.anim.pause(); } },
    };
    new ResizeObserver(() => biome.paint(false)).observe(node);
    new IntersectionObserver(([entry]) => biome.play(entry.isIntersecting)).observe(node);
    return biome;
  });

  window.LoTWorld = {
    BAYER,
    rgb,
    paintScene,
    itemBackdrop(canvas, color, id) {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      if (!w || !h) return;
      const tone = (k, lift = 0) => color.map((v) => Math.round(Math.min(255, v * k + lift)));
      const colors = [tone(0.1, 8), tone(0.42, 6), tone(0.9, 60), tone(0.3, 6), tone(0.2, 6), tone(0.11, 5), tone(0.85, 10), tone(0.05)];
      let seed = 0;
      for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
      paintScene(canvas, w, h, w < 720 ? 3 : 4, colors, seed % 3, seed, { cx: w < 720 ? 0.2 : 0.12, cy: 0.5, stars: true, ground: 0.12 });
    },
  };

  /* ---- camera ---- */
  let pos = 0;
  let speed = 0;
  let target = 0;
  let active = -1;
  let raf = 0;
  let last = 0;
  let drag = null;
  let leanX = 0;
  let leanY = 0;
  let aimX = 0;
  let aimY = 0;
  let wind = 0;

  function setActive(index) {
    if (index === active) return;
    active = index;
    home.style.setProperty('--glow', GLOW[index]);
    scenes.forEach((scene, i) => {
      scene.classList.toggle('is-on', i === index);
      scene.inert = i !== index;
    });
    slots.forEach((slot, i) => {
      if (i === index) slot.setAttribute('aria-current', 'true');
      else slot.removeAttribute('aria-current');
    });
  }

  function go(index) {
    target = clamp(index, 0, LAST);
    setActive(target);
  }

  function place() {
    for (const l of layers) {
      const shift = -clamp(pos, -0.2, LAST + 0.2) * W * l.depth;
      const x = clamp(shift - leanX * 26 * l.depth, -W * LAST * l.depth, 0);
      l.node.style.transform = `translate3d(${l === back || l === ground ? shift - leanX * 26 * l.depth : x}px, ${-leanY * 10 * l.depth}px, 0)`;
    }
    // Neighbouring places dissolve, so nothing of theirs sits behind the words.
    for (const list of sets.values()) {
      list.forEach((set, i) => {
        const near = clamp((0.92 - Math.abs(pos - i)) / 0.4, 0, 1);
        set.style.opacity = near;
        set.style.visibility = near ? 'visible' : 'hidden';
      });
    }
    ground.canvas.style.transform = `translateX(${clamp(leanX * 26, -pos * W, (LAST - pos) * W)}px)`;
    skies.forEach((sky, i) => { sky.style.opacity = i === 0 ? 1 : clamp((pos - i + 0.75) / 0.5, 0, 1); });
  }

  const flakes = Array.from({ length: 70 }, (_, i) => ({ x: hash(i), y: hash(i + 200), z: 0.4 + hash(i + 400) * 0.9, turn: hash(i + 600) * 6 }));
  const TINTS = [['#ffc2e0', '#ee83c5'], ['#ffd06a', '#ff5a1e'], ['#fff0b8', '#f5b83d']];
  function drawMotes(dt, now) {
    const ctx = motes.getContext('2d');
    const { width: w, height: h } = motes;
    ctx.clearRect(0, 0, w, h);
    const kind = clamp(Math.round(pos), 0, LAST);
    const drift = [0.05, 0.02, 0.09][kind];
    const fall = [0.07, -0.16, -0.015][kind];
    const count = W < 720 ? 34 : flakes.length;
    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      f.x += (drift + Math.sin(now / 900 + f.turn) * 0.03 - speed * 0.9 + wind) * f.z * dt;
      f.y += fall * f.z * dt;
      f.x -= Math.floor(f.x);
      f.y -= Math.floor(f.y);
      ctx.fillStyle = TINTS[kind][i & 1];
      const size = f.z > 0.95 ? 2 : 1;
      const flat = kind === 0 && Math.sin(now / 260 + f.turn) > 0 ? 1 : size;
      ctx.fillRect(Math.floor(f.x * w), Math.floor(f.y * h), size, flat);
    }
  }

  function tick(now) {
    raf = window.requestAnimationFrame(tick);
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
    last = now;
    if (!drag?.moving) {
      // Two half steps keep the spring stable when a frame is late.
      for (let i = 0; i < 2; i++) {
        speed += ((target - pos) * 58 - speed * 13.5) * (dt / 2);
        pos += speed * (dt / 2);
      }
    }
    leanX += (aimX - leanX) * Math.min(1, dt * 5);
    leanY += (aimY - leanY) * Math.min(1, dt * 5);
    wind *= Math.exp(-dt * 2.5);
    place();
    if (pos > 0.8) {
      orbit.forEach((img, i) => {
        const a = now / 5200 + (i / orbit.length) * Math.PI * 2;
        const depth = Math.sin(a);
        img.style.transform = `translate(-50%, -50%) translate3d(${Math.cos(a) * orbitR}px, ${orbitY + depth * orbitR * 0.3}px, 0) scale(${0.8 + depth * 0.25})`;
        img.style.zIndex = depth > 0 ? 2 : 0;
      });
    }
    props.forEach((p, i) => {
      if (p.float) p.node.style.transform = `translateY(${Math.round((Math.sin(now / 900 + i) * 10) / px) * px}px)`;
    });
    drawMotes(dt, now);
  }

  function sync() {
    const on = root.dataset.tab === 'home' && !document.hidden;
    if (on && !raf) {
      layout();
      last = performance.now();
      raf = window.requestAnimationFrame(tick);
    } else if (!on && raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    for (const p of props) if (p.anim) { if (on) p.anim.play(); else p.anim.pause(); }
  }

  /* ---- input ---- */
  slots.forEach((slot, i) => slot.addEventListener('click', () => go(i)));
  let wheelSum = 0;
  let wheelAt = 0;
  let wheelLock = 0;
  home.addEventListener('wheel', (ev) => {
    if (ev.ctrlKey || root.scrollHeight > window.innerHeight + 4) return;
    const now = performance.now();
    if (now - wheelAt > 180) wheelSum = 0;
    wheelAt = now;
    if (now < wheelLock) return;
    wheelSum += Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
    if (Math.abs(wheelSum) < 40) return;
    go(target + Math.sign(wheelSum));
    wheelSum = 0;
    wheelLock = now + 620;
  }, { passive: true });

  home.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    drag = { id: ev.pointerId, x: ev.clientX, from: pos, moving: false, lastX: ev.clientX, at: ev.timeStamp, v: 0 };
  });
  home.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'mouse') {
      aimX = (ev.clientX / W - 0.5) * 2;
      aimY = ((ev.clientY - (window.innerHeight - H)) / H - 0.5) * 2;
      wind = clamp(wind + ev.movementX * 0.0006, -0.5, 0.5);
    }
    if (!drag || ev.pointerId !== drag.id) return;
    const dx = ev.clientX - drag.x;
    if (!drag.moving) {
      if (Math.abs(dx) < 8) return;
      drag.moving = true;
      home.setPointerCapture(drag.id);
      home.classList.add('is-dragging');
    }
    const gap = Math.max(1, ev.timeStamp - drag.at);
    drag.v = drag.v * 0.6 + ((drag.lastX - ev.clientX) / W / gap) * 1000 * 0.4;
    drag.lastX = ev.clientX;
    drag.at = ev.timeStamp;
    const raw = drag.from - dx / W;
    pos = raw < 0 ? raw * 0.3 : raw > LAST ? LAST + (raw - LAST) * 0.3 : raw;
    speed = drag.v;
  });
  const drop = (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const was = drag;
    drag = null;
    home.classList.remove('is-dragging');
    if (!was.moving) return;
    const start = Math.round(was.from);
    const moved = pos - was.from;
    const next = Math.abs(was.v) > 0.35 ? start + Math.sign(was.v) : Math.abs(moved) > 0.15 ? start + Math.sign(moved) : start;
    go(clamp(next, start - 1, start + 1));
    home.addEventListener('click', stop, { capture: true, once: true });
    window.setTimeout(() => home.removeEventListener('click', stop, true), 60);
  };
  function stop(ev) { ev.preventDefault(); ev.stopPropagation(); }
  home.addEventListener('pointerup', drop);
  home.addEventListener('pointercancel', drop);
  home.addEventListener('dragstart', (ev) => ev.preventDefault());
  home.addEventListener('pointerleave', () => { aimX = 0; aimY = 0; });
  document.addEventListener('keydown', (ev) => {
    if (root.dataset.tab !== 'home' || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('dialog[open]')) return;
    if (ev.key === 'ArrowRight') go(target + 1);
    else if (ev.key === 'ArrowLeft') go(target - 1);
  });

  /* ---- follow the site ---- */
  let tab = root.dataset.tab;
  new MutationObserver(() => {
    const now = root.dataset.tab;
    if (now !== tab) {
      const from = TABS.indexOf(tab);
      tab = now;
      if (now === 'home' && from >= 0) {
        // Come back to the place the visitor just left.
        active = -1;
        go(from);
        pos = from;
        speed = 0;
      }
    }
    sync();
  }).observe(root, { attributes: true, attributeFilter: ['data-tab'] });
  new MutationObserver(() => { if (W) draw(); biomes.forEach((b) => b.paint(true)); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('resize', () => { if (root.dataset.tab === 'home') layout(); });

  go(0);
  sync();
  if (raf) {
    // Opening: the world rises into place, nearest layer last. Input works from the first frame.
    world.animate([{ scale: '1.25' }, { scale: '1' }], { duration: 1500, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    [far, hills, back, ground, front].forEach((l, i) => l.node.animate(
      [{ translate: `0 ${50 + i * 12}%` }, { translate: '0 0' }],
      { duration: 1100, delay: i * 80, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' }));
  }
})();
