'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const ART = './assets/showcase/thresh/';
  // Where each lash ends in the recording, and the moments of the release.
  const START = 0.55;
  const LASHES = [1.25, 1.95, 2.75, 3.55, 4.35];
  const RELEASE = 12.1;
  const END = 17.8;
  const FULL = 20;
  const PER_LASH = FULL / LASHES.length;

  const read = (key) => { try { return window.localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { window.localStorage.setItem(key, value); } catch { /* storage blocked */ } };

  /* ---- Effects and lighting, shared with the wiki ---- */
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionOn = () => (read('lot-motion') ? read('lot-motion') === 'on' : !reduced.matches);
  let motion = motionOn();
  let scene = read('lot-scene') === 'night' ? 'night' : 'day';

  const touch = window.matchMedia('(pointer: coarse)').matches;
  const reel = $('reel');
  const armor = $('armor');
  const beats = [...$('beats').querySelectorAll('button')];

  function applyMotion() {
    document.documentElement.dataset.motion = motion ? 'on' : 'off';
    $('fx').setAttribute('aria-pressed', String(motion));
  }

  /* ---- Stage ---- */
  let step = 0;
  let stopAt = null;
  let queued = false;
  let mode = 'lash'; // lash | full | release | done

  function say(title, hint) {
    if ($('stage-title').textContent !== title) $('stage-title').textContent = title;
    $('stage-hint').textContent = hint;
  }

  function render() {
    const souls = step * PER_LASH;
    const empty = mode === 'release' || mode === 'done';
    const shown = empty ? 0 : souls;
    $('souls').textContent = String(shown);
    $('meter').style.setProperty('--fill', `${(shown / FULL) * 100}%`);
    $('lantern').dataset.heat = shown >= FULL ? '2' : shown > 0 ? '1' : '0';
    $('release').disabled = mode !== 'full';
    $('lash').textContent = mode === 'done' ? 'Start over' : 'Lash';
    $('lash').disabled = mode === 'full' || mode === 'release';
    if (mode === 'full') say(touch ? 'Tap to release' : 'Right-click to release', 'The lantern is full and the dummy is chained.');
    else if (mode === 'release') say('Soul release', 'Pick any moment below to see it again.');
    else if (mode === 'done') say('Now do it to a boss', 'Pick a moment below to see it again, or start over.');
    else if (step >= 3) say('Chained', 'Keep lashing. The chain holds while you fill the lantern.');
    else if (step > 0) say(step === 1 ? 'One lash' : 'Two lashes', `${3 - step} more on the same dummy to chain it.`);
    else say(touch ? 'Tap to lash' : 'Left-click to lash', 'Land three lashes to chain the middle dummy.');
  }

  function playFrom(at, until) {
    stopAt = until;
    const go = () => { reel.play().catch(() => { stopAt = null; }); };
    if (at === null) return go();
    reel.currentTime = at;
    go();
  }

  function lash() {
    if (mode === 'done') { reset(); return; }
    if (mode !== 'lash') return;
    if (!reel.paused) { queued = true; return; }
    const from = step === 0 ? START : LASHES[step - 1];
    playFrom(from, LASHES[step]);
    step += 1;
    if (step === LASHES.length) mode = 'full';
    render();
  }

  function release() {
    if (mode !== 'full') return;
    mode = 'release';
    render();
    playFrom(RELEASE, END);
  }

  function reset() {
    step = 0;
    mode = 'lash';
    queued = false;
    stopAt = null;
    reel.pause();
    reel.currentTime = START - 0.15;
    markBeat(-1);
    render();
  }

  function markBeat(index) {
    beats.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  }

  function tick() {
    const t = reel.currentTime;
    if (t >= RELEASE - 0.05) markBeat(beats.findLastIndex((b) => t >= Number(b.dataset.at) - 0.05));
    if (stopAt !== null && t >= stopAt) {
      reel.pause();
      stopAt = null;
      if (mode === 'release') { mode = 'done'; render(); }
      if (queued) { queued = false; lash(); }
    }
    if (!reel.paused) window.requestAnimationFrame(tick);
  }
  reel.addEventListener('play', () => window.requestAnimationFrame(tick));
  reel.addEventListener('error', () => { $('reel-error').hidden = false; });

  const screen = $('screen');
  screen.addEventListener('click', () => {
    // Touch has no right button, so a tap on a full lantern releases it.
    if (mode === 'full' && touch) release();
    else lash();
  });
  screen.addEventListener('contextmenu', (ev) => {
    if (mode === 'done') return;
    ev.preventDefault();
    if (mode === 'full') release();
    else if (mode === 'lash') $('stage-hint').textContent = 'The lantern needs 20 souls first. Keep lashing.';
  });
  $('lash').addEventListener('click', lash);
  $('release').addEventListener('click', release);
  for (const button of beats) {
    button.addEventListener('click', () => {
      queued = false;
      step = LASHES.length;
      mode = 'release';
      render();
      playFrom(Number(button.dataset.at), END);
      const box = screen.getBoundingClientRect();
      if (box.top < 0 || box.top > window.innerHeight * 0.5) screen.scrollIntoView({ block: 'center' });
    });
  }

  /* ---- Lighting ---- */
  function applyScene() {
    $('scene').setAttribute('aria-pressed', String(scene === 'night'));
    const at = reel.currentTime || START - 0.15;
    const wasPlaying = !reel.paused;
    $('reel-error').hidden = true;
    reel.poster = `${ART}stage-${scene}.webp`;
    reel.src = `${ART}stage-${scene}.mp4`;
    reel.addEventListener('loadedmetadata', () => {
      reel.currentTime = at;
      if (wasPlaying) reel.play().catch(() => {});
    }, { once: true });
    armor.poster = `${ART}armor-${scene}.webp`;
    armor.src = `${ART}armor-${scene}.mp4`;
  }

  $('scene').addEventListener('click', () => {
    scene = scene === 'night' ? 'day' : 'night';
    save('lot-scene', scene);
    applyScene();
    if (motion && armorSeen) playArmor();
  });
  $('fx').addEventListener('click', () => {
    motion = !motion;
    save('lot-motion', motion ? 'on' : 'off');
    applyMotion();
    armor.loop = motion;
    if (motion && armorSeen) playArmor();
    if (!motion) armor.pause();
  });

  /* ---- Armor close-up ---- */
  let armorSeen = false;
  function playArmor() {
    armor.play().catch(() => {});
  }
  $('armor-view').addEventListener('click', () => { armor.currentTime = 0; playArmor(); });
  new IntersectionObserver(([entry]) => {
    armorSeen = entry.isIntersecting;
    if (!motion) return;
    if (armorSeen) playArmor();
    else armor.pause();
  }, { threshold: 0.35 }).observe($('armor-view'));
  new IntersectionObserver(([entry], watch) => {
    if (!entry.isIntersecting) return;
    reel.preload = 'auto';
    watch.disconnect();
  }, { rootMargin: '600px' }).observe(screen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) armor.pause(); else if (motion && armorSeen) playArmor(); });

  /* ---- Recipe and numbers come from the synced catalog ---- */
  const make = (tag, text) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; return node; };
  const NAMES = { FragmentStardust: 'Stardust Fragment', LunarBar: 'Luminite Bar', LunarCraftingStation: 'Ancient Manipulator' };
  const label = (id) => NAMES[id] || id.replace(/([a-z])([A-Z])/g, '$1 $2');

  async function loadRecipe() {
    const { items } = await (await fetch('./data/items.json')).json();
    const item = items.find((entry) => entry.id === 'thresh_death_sentence');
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
    $('forge-facts').textContent = `Made at the ${label(item.station)}. ${item.weapon.baseDamage} base summon damage, use time ${item.weapon.useTime}, knockback ${item.weapon.knockback}.`;
  }

  applyMotion();
  armor.loop = motion;
  applyScene();
  render();
  loadRecipe().catch(() => { $('forge-facts').textContent = 'The recipe did not load. It is on the item sheet.'; });
})();
