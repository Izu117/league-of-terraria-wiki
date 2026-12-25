/* Loading screen: a floating Terraria island is the progress bar. Each block stands for a share of the
   files the page really waits for; when they are in, the screen breaks away tile by tile. */
(() => {
  'use strict';
  const root = document.documentElement;
  const box = document.getElementById('loader');
  const SEEN = 'lot-loaded';
  const BUILD = 750; // quickest build from first to last block, in ms
  const T = 8; // one tile in art pixels

  let seen = false;
  try { seen = window.sessionStorage.getItem(SEEN) === '1'; window.sessionStorage.setItem(SEEN, '1'); } catch { /* storage blocked */ }

  /* What the page waits for, and what the player reads meanwhile. */
  const JOBS = [
    ['Laying the ground', ['style.css', 'atkinson-hyperlegible-next-latin.woff2']],
    ['Growing trees', ['home.js', 'roadmap.js', 'app.js']],
    ['Filling chests', ['catalog.json', 'meta.json']],
    ['Waking the bosses', ['showcase.json']],
  ];
  if (root.dataset.tab === 'home') JOBS.push(['Placing the last blocks', ['tree.webp', 'gate.webp', 'maiden.webp']]);
  const total = JOBS.reduce((n, [, files]) => n + files.length, 0) + 1; // the last share is the page itself
  const loaded = new Set();
  const look = () => {
    for (const entry of performance.getEntriesByType('resource')) {
      if (entry.responseEnd > 0) loaded.add(entry.name.split('?')[0].split('/').pop());
    }
  };
  const missing = ([, files]) => files.some((file) => !loaded.has(file));

  let ready = 0; // when app.js said the page is built
  let after = null;
  let over = false;
  const started = performance.now();
  const finish = () => {
    if (over) return;
    over = true;
    delete root.dataset.load;
    box.remove();
    window.removeEventListener('resize', size);
    const next = after;
    after = null;
    next?.();
  };
  window.LoTLoad = {
    /* The page could not be built: get out of the way of its error message. */
    fail: finish,
    /* The page is built; `then` runs as the screen opens. */
    done(then) {
      ready = performance.now();
      after = then;
      if (!root.dataset.load || document.hidden) finish();
      else window.setTimeout(finish, 6000); // never outstay a stalled tab
    },
  };

  /* ---- art ---- */
  const canvas = box.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const label = document.createElement('span');
  const count = document.createElement('b');
  box.querySelector('.loader-text').append(label, count);
  const art = new Image();
  art.src = './assets/load/world.webp';
  const prize = new Image();
  prize.src = './assets/items/darius_wolf_axe.png';

  const hash = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const night = root.dataset.theme === 'dark';
  const SKY = night ? ['#0b0f2c', '#141b46', '#232c66', '#38418a'] : ['#4678dc', '#5d8fe6', '#7faaf0', '#a9cbf7'];
  const SHEET = { grass: 0, dirt: 45, stone: 90, gold: 135 };

  let S = 4; let W = 0; let H = 0; let cols = 0; let left = 0; let top = 0;
  let sky = null; let island = null; let blocks = []; let grid = new Map(); let treeAt = 0; let chestAt = 0;

  /* The island: a grass line, dirt below it, a stone belly with a vein of gold. */
  function plan() {
    blocks = []; grid = new Map();
    for (let x = 0; x < cols; x++) {
      const u = (x + 0.5) / cols;
      const bulge = Math.sin(Math.PI * u) ** 0.8;
      const deep = Math.max(1, Math.round(bulge * (cols > 16 ? 5 : 4) + hash(x) * 1.6));
      const rise = u > 0.2 && u < 0.56 ? 1 : 0;
      for (let y = -rise; y < deep; y++) {
        const d = y + rise;
        const vein = d > 1 && Math.hypot((u - 0.52) * cols, d - 3.2) < 1.5;
        blocks.push({ x, y, kind: d === 0 ? 'grass' : vein ? 'gold' : d < 2 + hash(x + 40) ? 'dirt' : 'stone', at: 0, pick: Math.floor(hash(x * 7 + y) * 3) });
      }
    }
    for (const b of blocks) grid.set(b.x * 100 + b.y, b);
    treeAt = Math.round(cols * 0.36);
    chestAt = Math.round(cols * 0.74);
  }
  const has = (x, y) => Boolean(grid.get(x * 100 + y)?.at);

  /* Terraria picks a tile's picture from the neighbours it touches. */
  function frame(b) {
    const u = has(b.x, b.y - 1); const d = has(b.x, b.y + 1); const l = has(b.x - 1, b.y); const r = has(b.x + 1, b.y);
    const n = b.pick;
    switch ((u ? 8 : 0) + (d ? 4 : 0) + (l ? 2 : 0) + (r ? 1 : 0)) {
      case 15: return [1 + n, 1];
      case 7: return [1 + n, 0];
      case 11: return [1 + n, 2];
      case 13: return [0, n];
      case 14: return [4, n];
      case 5: return [n * 2, 3];
      case 6: return [1 + n * 2, 3];
      case 9: return [n * 2, 4];
      case 10: return [1 + n * 2, 4];
      case 3: return [6 + n, 4];
      case 12: return [5, n];
      case 4: return [6 + n, 0];
      case 8: return [6 + n, 3];
      case 1: return [9, n];
      case 2: return [12, n];
      default: return [9 + n, 3];
    }
  }

  function size() {
    const vw = window.innerWidth; const vh = window.innerHeight;
    S = vw < 700 ? 3 : vw > 2000 ? 5 : 4;
    W = Math.ceil(vw / S); H = Math.ceil(vh / S);
    canvas.width = W; canvas.height = H;
    canvas.style.width = `${W * S}px`; canvas.style.height = `${H * S}px`;
    const before = cols;
    cols = Math.max(9, Math.min(26, Math.floor((W * 0.8) / T)));
    left = Math.round((W - cols * T) / 2);
    top = Math.round(H * (vh < 480 ? 0.6 : 0.52));
    if (cols !== before) { const kept = blocks.filter((b) => b.at).length; plan(); for (let i = 0; i < kept && i < blocks.length; i++) blocks[i].at = 1; }
    box.style.setProperty('--load-y', `${(top + T * 7.2) * S}px`);
    sky = document.createElement('canvas'); sky.width = W; sky.height = H;
    const c = sky.getContext('2d');
    for (let i = 0; i < SKY.length; i++) { c.fillStyle = SKY[i]; c.fillRect(0, Math.floor((H * i) / SKY.length), W, H); }
    for (let i = 1; i < SKY.length; i++) {
      const y0 = Math.floor((H * i) / SKY.length);
      const span = Math.floor(H / SKY.length / 1.6);
      c.fillStyle = SKY[i];
      for (let y = y0 - span; y < y0; y++) for (let x = 0; x < W; x++) if (BAYER[(y & 3) * 4 + (x & 3)] / 16 < 1 - (y0 - y) / span) c.fillRect(x, y, 1, 1);
    }
    if (night) {
      for (let i = 0; i < W * H / 900; i++) { c.fillStyle = hash(i + 3) > 0.7 ? '#fff' : '#8f9be0'; c.fillRect(Math.floor(hash(i) * W), Math.floor(hash(i + 500) * H * 0.8), 1, 1); }
    }
    island = document.createElement('canvas'); island.width = W; island.height = H;
  }

  const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
  const put = (c, sx, sy, w, h, x, y) => c.drawImage(art, sx, sy, w, h, Math.round(x), Math.round(y), w, h);

  /* A sprite that springs up from its foot. */
  function sprout(c, age, foot, x, draw) {
    if (age <= 0) return;
    const k = age > 260 ? 1 : Math.max(0.05, back(age / 260));
    c.save(); c.translate(Math.round(x), foot); c.scale(1, k); draw(); c.restore();
  }

  function drawIsland(now, opened) {
    const c = island.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, W, H);
    const ground = (x) => { let y = 0; while (grid.has(x * 100 + y - 1)) y--; return grid.get(x * 100 + y); };
    const born = (x) => { const b = ground(x); return b?.at ? now - b.at - 90 : -1; };
    const footOf = (x) => top + ground(x).y * T;
    // Tree: roots, trunk, crown. It stands behind the grass line.
    const tx = left + treeAt * T - 1;
    sprout(c, born(treeAt + 1), footOf(treeAt) + 1, tx, () => {
      for (let i = 0; i < 5; i++) put(c, 146, 20 + (i % 3) * 11, 10, 10, 0, -8 - i * 8);
      put(c, 193, 20, 10, 10, 8, -9);
      put(c, 204, 75, 21, 21, -18, -34);
      put(c, 230, 75, 21, 21, 6, -26);
      put(c, 204, 0, 40, 41, -15, -78);
    });
    for (let x = 0; x < cols; x++) {
      if (x === treeAt || x === treeAt + 1 || x === chestAt || x === chestAt + 1 || hash(x + 9) < 0.3) continue;
      sprout(c, born(x), footOf(x) + 1, left + x * T, () => put(c, Math.floor(hash(x + 77) * 22) * 9, 182, 8, 10, 0, -10));
    }
    sprout(c, chestAt + 1 < cols ? born(chestAt + 1) : -1, footOf(chestAt) + 1, left + chestAt * T, () => {
      put(c, 146 + (opened > 90 ? 36 : opened > 0 ? 18 : 0), 0, 16, 17, 0, -17);
    });
    for (const b of blocks) {
      const x = left + b.x * T; const y = top + b.y * T;
      if (!b.at) { c.fillStyle = night ? 'rgb(5 7 26 / 45%)' : 'rgb(20 40 110 / 22%)'; c.fillRect(x, y, T, T); continue; }
      const age = now - b.at;
      const [fx, fy] = frame(b);
      const fall = age < 130 ? Math.round((1 - age / 130) ** 2 * 9) : 0;
      put(c, fx * 9, SHEET[b.kind] + fy * 9, T, T, x, y - fall);
      if (age < 70) { c.fillStyle = 'rgb(255 255 255 / 55%)'; c.fillRect(x, y - fall, T, T); }
    }
    if (night) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgb(16 20 70 / 34%)'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
    // Full: the chest opens and the Wolf King's axe comes out.
    if (opened > 60 && prize.naturalWidth) {
      const t = Math.min(1, (opened - 60) / 300);
      const h = 26; const w = Math.round((prize.naturalWidth / prize.naturalHeight) * h);
      const y = footOf(chestAt) - 14 - Math.round(back(t) * 24);
      c.globalAlpha = Math.min(1, t * 4);
      c.drawImage(prize, left + chestAt * T + 8 - (w >> 1), y - (h >> 1), w, h);
      c.globalAlpha = 1;
    }
  }

  function draw(now, opened) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sky, 0, 0);
    if (!art.naturalWidth) return;
    ctx.globalAlpha = night ? 0.28 : 1;
    const drift = (now - started) / 160;
    const lane = (from, w) => ((from + drift) % (W + w)) - w;
    put(ctx, 0, 200, 128, 52, lane(W * 0.32, 128), H * 0.12);
    put(ctx, 204, 44, 44, 26, lane(W * 0.95, 44), H * 0.3);
    put(ctx, 204, 44, 44, 26, lane(W * 0.12, 44), H * 0.74);
    ctx.globalAlpha = 1;
    drawIsland(now, opened);
    ctx.drawImage(island, 0, Math.round(Math.sin((now - started) / 700) * 1.4));
  }

  /* The way out: cracks spread from the chest, then every tile drops off the screen. */
  let still = null; let tiles = null;
  function breakAway(age) {
    const B = T * 2;
    if (!tiles) {
      still = document.createElement('canvas'); still.width = W; still.height = H; still.getContext('2d').drawImage(canvas, 0, 0);
      const ox = left + chestAt * T; const oy = top; const far = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy));
      tiles = [];
      for (let y = 0; y < H; y += B) for (let x = 0; x < W; x += B) {
        const n = x * 3.1 + y * 7.7;
        tiles.push({ x, y, t: (Math.hypot(x - ox, y - oy) / far) * 300 + hash(n) * 90, vx: (hash(n + 1) - 0.5) * 0.09, pick: Math.floor(hash(n + 2) * 6) });
      }
      root.dataset.load = 'out';
      const next = after; after = null; next?.();
    }
    ctx.clearRect(0, 0, W, H);
    let alive = false;
    for (const p of tiles) {
      const a = age - p.t;
      if (a >= 230) continue;
      alive = true;
      if (a < 110) {
        ctx.drawImage(still, p.x, p.y, B, B, p.x, p.y, B, B);
        if (a > 0 && art.naturalWidth) {
          ctx.globalAlpha = 0.7;
          for (let i = 0; i < 4; i++) put(ctx, 146 + ((p.pick + i * 2) % 6) * 9, 56 + Math.min(3, Math.floor(a / 28)) * 9, T, T, p.x + (i & 1) * T, p.y + (i >> 1) * T);
          ctx.globalAlpha = 1;
        }
        continue;
      }
      const f = a - 110; const s = Math.max(2, Math.round(B * (1 - f / 130)));
      ctx.drawImage(still, p.x, p.y, B, B, Math.round(p.x + (B - s) / 2 + p.vx * f), Math.round(p.y + (B - s) / 2 + f * f * 0.0016), s, s);
    }
    return alive;
  }

  let shown = 0; let last = 0; let fullAt = 0; let outAt = 0;
  function step(now) {
    if (over) return;
    window.requestAnimationFrame(step);
    const dt = Math.min(50, now - (last || now)); last = now;
    if (outAt) { if (!breakAway(now - outAt)) finish(); return; }
    look();
    const waiting = JOBS.find(missing);
    const built = ready && (!waiting || now - ready > 2500);
    // The page may give up on a file (an error banner): once it is built, the bar is full.
    const goal = built ? 1 : JOBS.reduce((n, [, files]) => n + files.filter((file) => loaded.has(file)).length, 0) / total;
    shown = Math.min(goal, shown + dt / BUILD);
    const placed = shown >= 1 ? blocks.length : Math.floor(shown * blocks.length);
    if (art.naturalWidth) for (let i = 0; i < placed; i++) if (!blocks[i].at) blocks[i].at = now - (dt * (placed - i)) / blocks.length;
    const pct = Math.floor(shown * 100);
    label.textContent = shown >= 1 ? 'World ready' : (waiting || ['Opening the world'])[0];
    count.textContent = `${pct}%`;
    box.setAttribute('aria-valuenow', pct);
    if (shown >= 1 && !fullAt) fullAt = now + 120;
    draw(now, fullAt ? now - fullAt : 0);
    if (fullAt && now - fullAt > 420) outAt = now;
  }

  size();
  window.addEventListener('resize', size);
  const show = () => { if (ready || over) return; root.dataset.load = 'on'; window.requestAnimationFrame(step); };
  // First page of a visit: show it at once. Later ones come from the cache, so only if they turn out slow.
  if (seen) window.setTimeout(show, 450); else show();
  // If app.js never reports back, do not lock the page behind this screen.
  window.addEventListener('load', () => window.setTimeout(() => { if (!ready) finish(); }, 4000));
  // A slow line keeps the screen for as long as files still arrive; 30 s without a new one counts as a failure.
  let had = -1; let since = 0;
  const watch = window.setInterval(() => {
    if (over || ready) { window.clearInterval(watch); return; }
    look();
    if (loaded.size !== had) { had = loaded.size; since = 0; } else if ((since += 1) >= 30) finish();
  }, 1000);
})();
