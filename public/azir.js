'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const ART = './assets/showcase/azir/';
  // Everything tied to the recording. Re-record the clip, then change only this block.
  const CUT = {
    idle: 0.3, end: 14.1, more: 6.3, near: 7.25,
    hits: [2.83, 3.22, 3.6, 6.65, 7.0],
    beats: { rise: 0.6, thrust: 2.45, ray: 3.95, give: 7.3, disc: 8.2, again: 12.2 },
  };
  const LINES = {
    idle: ['Click to place it', 'Place it once. The soldier handles the rest.'],
    rise: ['It rises', 'Spear first, then the soldier around it.'],
    thrust: ['Three thrusts', 'Each lance bursts on one enemy and leaps to the next.'],
    ray: ['Then the ray', 'Two seconds of light through the same enemies.'],
    more: ['Again, faster', 'Every thrust that lands quickens the next.'],
    give: ['It gives its body', 'At full speed the soldier turns to light and leaves the ground.'],
    disc: ['The Sun Disc', 'It burns one target and all around it. You are Ascended below.'],
    again: ['It rises again', 'Same spot, ready to start over.'],
    done: ['Your sun is set', 'Place it again, or pick a moment below.'],
  };

  const read = (key) => { try { return window.localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { window.localStorage.setItem(key, value); } catch { /* storage blocked */ } };

  /* ---- Effects and lighting, shared with the wiki ---- */
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let motion = read('lot-motion') ? read('lot-motion') === 'on' : !reduced.matches;
  let scene = read('lot-scene') === 'night' ? 'night' : 'day';
  const touch = window.matchMedia('(pointer: coarse)').matches;

  const reel = $('reel');
  const boon = $('boon');
  const screen = $('screen');
  const beats = [...$('beats').querySelectorAll('button')];

  function applyMotion() {
    document.documentElement.dataset.motion = motion ? 'on' : 'off';
    $('fx').setAttribute('aria-pressed', String(motion));
  }

  /* ---- Stage: one click, then the recording runs itself ---- */
  let state = 'idle'; // idle | run | done
  let shown = '';

  function phaseAt(t) {
    if (t >= CUT.more && t < CUT.beats.give) return 'more';
    return Object.keys(CUT.beats).findLast((name) => t >= CUT.beats[name] - 0.02) || 'rise';
  }

  function render() {
    const t = reel.currentTime;
    const phase = state === 'run' ? phaseAt(t) : state;
    const landed = state === 'idle' ? 0 : CUT.hits.filter((at) => t >= at).length;
    screen.dataset.shot = state === 'idle' || (state === 'run' && t < CUT.near) ? 'near' : 'wide';
    if ($('thrusts').textContent !== String(landed)) $('thrusts').textContent = String(landed);
    $('dial').style.setProperty('--turn', `${(landed / CUT.hits.length) * 100}%`);
    $('dial').toggleAttribute('data-full', landed === CUT.hits.length);
    if (phase === shown) return;
    shown = phase;
    const [title, hint] = LINES[phase];
    $('stage-title').textContent = phase === 'idle' && touch ? 'Tap to place it' : title;
    $('stage-hint').textContent = hint;
    $('place').textContent = state === 'idle' ? 'Place soldier' : 'Place again';
    for (const button of beats) {
      if (state === 'run' && button.dataset.beat === phase) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
  }

  function playFrom(at) {
    state = 'run';
    shown = '';
    reel.currentTime = at;
    reel.play().catch(() => {});
    render();
  }

  function tick() {
    if (state === 'run' && reel.currentTime >= CUT.end) {
      state = 'done';
      reel.pause();
    }
    render();
    if (!reel.paused) window.requestAnimationFrame(tick);
  }
  reel.addEventListener('play', () => window.requestAnimationFrame(tick));
  reel.addEventListener('ended', () => { state = 'done'; render(); });
  reel.addEventListener('error', () => { $('reel-error').hidden = false; });

  screen.addEventListener('click', () => { if (state !== 'run') playFrom(CUT.beats.rise); });
  $('place').addEventListener('click', () => playFrom(CUT.beats.rise));
  for (const button of beats) {
    button.addEventListener('click', () => {
      playFrom(CUT.beats[button.dataset.beat]);
      const box = screen.getBoundingClientRect();
      if (box.bottom < window.innerHeight * 0.5) screen.scrollIntoView({ block: 'start' });
    });
  }

  /* ---- Lighting ---- */
  function applyScene() {
    $('scene').setAttribute('aria-pressed', String(scene === 'night'));
    const at = state === 'idle' ? CUT.idle : reel.currentTime;
    $('reel-error').hidden = true;
    reel.poster = `${ART}stage-${scene}.webp`;
    reel.src = `${ART}stage-${scene}.mp4`;
    reel.addEventListener('loadedmetadata', () => {
      if (state === 'idle') { reel.currentTime = CUT.idle; return; }
      reel.currentTime = at;
      if (state === 'run') reel.play().catch(() => {});
    }, { once: true });
    boon.poster = `${ART}ascended-${scene}.webp`;
    boon.src = `${ART}ascended-${scene}.mp4`;
  }
  $('scene').addEventListener('click', () => {
    scene = scene === 'night' ? 'day' : 'night';
    save('lot-scene', scene);
    applyScene();
    if (motion && boonSeen) playBoon();
  });
  $('fx').addEventListener('click', () => {
    motion = !motion;
    save('lot-motion', motion ? 'on' : 'off');
    applyMotion();
    boon.loop = motion;
    if (!motion) boon.pause();
    else if (boonSeen) playBoon();
  });

  /* ---- Ascended close-up ---- */
  let boonSeen = false;
  function playBoon() { boon.play().catch(() => {}); }
  $('boon-view').addEventListener('click', () => { boon.currentTime = 0; playBoon(); });
  new IntersectionObserver(([entry]) => {
    boonSeen = entry.isIntersecting;
    if (!motion) return;
    if (boonSeen) playBoon();
    else boon.pause();
  }, { threshold: 0.35 }).observe($('boon-view'));
  new IntersectionObserver(([entry], watch) => {
    if (!entry.isIntersecting) return;
    reel.preload = 'auto';
    watch.disconnect();
  }, { rootMargin: '900px' }).observe(screen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) boon.pause(); else if (motion && boonSeen) playBoon(); });

  /* ---- Recipe and numbers come from the synced catalog ---- */
  const make = (tag, text) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; return node; };
  const NAMES = { FragmentStardust: 'Stardust Fragment', LunarBar: 'Luminite Bar', LunarCraftingStation: 'Ancient Manipulator' };
  const label = (id) => NAMES[id] || id.replace(/([a-z])([A-Z])/g, '$1 $2');

  async function loadRecipe() {
    const { items } = await (await fetch('./data/items.json')).json();
    const item = items.find((entry) => entry.id === 'azir_sand_soldiers');
    for (const [id, count] of Object.entries(item.parts || {})) {
      const part = items.find((entry) => entry.id === id);
      const link = make('a');
      link.href = `./#item/${id}`;
      link.append(make('b', String(count)), make('u', part ? part.text[0] : id));
      $('mats').append(link);
    }
    for (const mat of item.mats || []) {
      const row = make('span');
      row.append(make('b', String(mat.count)), document.createTextNode(label(mat.item)));
      $('mats').append(row);
    }
    const w = item.weapon;
    $('forge-facts').textContent = `Made at the ${label(item.station)}. ${w.baseDamage} base summon damage, ${w.mana} mana, use time ${w.useTime}, knockback ${w.knockback}.`;
  }

  applyMotion();
  boon.loop = motion;
  $('needed').textContent = String(CUT.hits.length);
  applyScene();
  render();
  loadRecipe().catch(() => { $('forge-facts').textContent = 'The recipe did not load. It is on the item sheet.'; });
})();
