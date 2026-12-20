(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TT_COLOR_CLASSES = new Map([
    ['6EE7B7', 'tt-c-6ee7b7'],
    ['9AA0A6', 'tt-c-9aa0a6'],
    ['FFB38A', 'tt-c-ffb38a'],
    ['FFD166', 'tt-c-ffd166'],
    ['FFE58A', 'tt-c-ffe58a'],
  ]);

  const SLOT_LABELS = {
    weapon: 'Weapon',
    accessory: 'Accessory',
    active_accessory: 'Active Accessory',
    boots: 'Boots',
    consumable: 'Consumable',
    relic: 'Relic Box',
  };

  const METHOD_LABELS = {
    craft: 'Craft',
    shop: 'NPC Shop',
    moonlord_relic: 'Moon Lord Relic',
    drop: 'Boss Drop',
  };

  const STAT_LABELS = {
    maxLife: 'Max Life',
    maxMana: 'Max Mana',
    defense: 'Defense',
    magicResist: 'Magic Resist',
    lifeRegen: 'Life Regen',
    manaRegen: 'Mana Regen',
    critChancePct: 'Crit %',
    meleeDamagePct: 'Melee Dmg %',
    rangedDamagePct: 'Ranged Dmg %',
    magicDamagePct: 'Magic Dmg %',
    summonDamagePct: 'Summon Dmg %',
    attackSpeedPct: 'Attack Speed %',
    moveSpeedPct: 'Move Speed %',
    abilityHaste: 'Ability Haste',
    armorPenFlat: 'Armor Pen',
    lifestealPct: 'Lifesteal %',
    omnivampPct: 'Omnivamp %',
    damageReductionPct: 'Damage Red. %',
  };

  const WEAPON_LABELS = {
    baseDamage: 'Base Damage',
    useTime: 'Use Time',
    knockback: 'Knockback',
    critChance: 'Crit Bonus',
    damageClass: 'Damage Class',
    shootSpeed: 'Shot Speed',
  };

  const SCENES = ['day', 'night'];
  const SCENE_LABELS = { day: 'Day', night: 'Night' };
  const SPEEDS = [0.25, 0.5, 1];
  const BLOB_CACHE_MAX = 6;
  const LOAD_WATCHDOG_MS = 9000;

  const MATERIAL_NAMES = {
    LunarBar: 'Luminite Bar',
    EoCShield: 'Shield of Cthulhu',
    PaladinsShield: "Paladin's Shield",
  };

  const state = {
    meta: null,
    catalog: null,
    showcase: null,
    itemById: new Map(),
    showcaseById: new Map(),
    recorded: [],
    activeTab: 'devlog',
    openItemId: null,
    lastFocusedEl: null,
    savedScrollY: 0,
    filters: {
      q: '',
      tier: '',
      slot: '',
      method: '',
      sort: 'tier-desc',
      v2Only: false,
      clipOnly: false,
    },
    scene: 'day',
    hasDay: false,
    hasNight: false,
    dialogOpen: false,
    lastActivePlayer: null,
    players: new Set(),
    playerByEl: new WeakMap(),
    blobUrlCache: new Map(),
    mountObserver: null,
    playObserver: null,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)'),
  };

  const el = {
    stateBanner: document.getElementById('state-banner'),
    navWikiCount: document.getElementById('nav-wiki-count'),
    animationForm: document.getElementById('animation-filters'),
    animationList: document.getElementById('animation-list'),
    ledgerStamp: document.getElementById('ledger-stamp'),
    ledgerVersion: document.getElementById('ledger-version'),
    ledgerDate: document.getElementById('ledger-date'),
    ledgerItems: document.getElementById('ledger-items'),
    ledgerClips: document.getElementById('ledger-clips'),
    heroCopyBtn: document.getElementById('hero-copy-btn'),
    heroCopyStatus: document.getElementById('hero-copy-status'),
    specimenTray: document.getElementById('specimen-tray'),
    trayCaption: document.getElementById('tray-caption'),
    trayBrowseLink: document.getElementById('tray-browse-link'),
    heroTitle: document.getElementById('hero-title'),
    heroSummary: document.getElementById('hero-summary'),
    heroJumps: document.getElementById('hero-jumps'),
    devlogSceneNote: document.getElementById('devlog-scene-note'),
    devlogSlices: document.getElementById('devlog-slices'),
    foundationTitle: document.getElementById('foundation-title'),
    foundationCount: document.getElementById('foundation-count'),
    foundationChevron: document.getElementById('foundation-chevron'),
    foundationList: document.getElementById('foundation-list'),
    wikiCount: document.getElementById('wiki-count'),
    searchIconSlot: document.getElementById('search-icon-slot'),
    wikiSearch: document.getElementById('wiki-search'),
    filterSort: document.getElementById('filter-sort'),
    filterTier: document.getElementById('filter-tier'),
    filterSlot: document.getElementById('filter-slot'),
    filterMethod: document.getElementById('filter-method'),
    toggleV2: document.getElementById('toggle-v2'),
    toggleClip: document.getElementById('toggle-clip'),
    resetFilters: document.getElementById('reset-filters'),
    wikiEmpty: document.getElementById('wiki-empty'),
    emptyTitle: document.getElementById('empty-title'),
    emptyBody: document.getElementById('empty-body'),
    emptyReset: document.getElementById('empty-reset'),
    wikiGrid: document.getElementById('wiki-grid'),
    footerLegal: document.getElementById('footer-legal'),
    footerMeta: document.getElementById('footer-meta'),
    dialog: document.getElementById('item-dialog'),
    dialogId: document.getElementById('dialog-id'),
    dialogCopy: document.getElementById('dialog-copy'),
    dialogClose: document.getElementById('dialog-close'),
    dialogCopyStatus: document.getElementById('dialog-copy-status'),
    dialogBody: document.getElementById('dialog-body'),
  };

  function makeEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function makeIcon(name, extraClass) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', extraClass ? `ic ${extraClass}` : 'ic');
    const paths = {
      arrow: ['M4 12h14', 'M13 6l6 6-6 6'],
      play: ['M7 5l11 7-11 7z'],
      pause: ['M8 5h3v14H8z', 'M14 5h3v14h-3z'],
      copy: ['M9 9h10v11H9z', 'M5 15V4h10'],
      check: ['M5 12l5 5 9-10'],
      external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5H5V6h5'],
      search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-4.2-4.2'],
      close: ['M6 6l12 12', 'M18 6L6 18'],
      chevron: ['M6 9l6 6 6-6'],
      alert: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17h0.01'],
      sun: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2v3', 'M12 19v3', 'M4.93 4.93l2.12 2.12', 'M16.95 16.95l2.12 2.12', 'M2 12h3', 'M19 12h3', 'M4.93 19.07l2.12-2.12', 'M16.95 7.05l2.12-2.12'],
      moon: ['M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a7 7 0 1 0 11 11z'],
    };
    for (const d of paths[name] || []) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  function relPath(p) {
    if (!p) return '';
    return p.startsWith('./') ? p : `./${p.replace(/^\/+/, '')}`;
  }

  function canonicalUrl(hash) {
    const cleanPath = window.location.pathname.replace(/index\.html$/i, '');
    const normalizedPath = cleanPath.endsWith('/') ? cleanPath : `${cleanPath}/`;
    const cleanHash = hash.startsWith('#') ? hash : `#${hash}`;
    return `${window.location.origin}${normalizedPath}${cleanHash}`;
  }

  async function copyCanonicalLink(hash, btn, statusEl, defaultLabel) {
    const url = canonicalUrl(hash);
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const tmp = document.createElement('textarea');
        tmp.value = url;
        tmp.setAttribute('readonly', '');
        tmp.className = 'sr-only';
        document.body.appendChild(tmp);
        tmp.select();
        copied = document.execCommand('copy');
        tmp.remove();
      } catch {
        copied = false;
      }
    }
    if (btn) {
      btn.dataset.copied = 'true';
      setButtonIconLabel(btn, 'check', copied ? 'Copied' : 'Link ready');
      window.setTimeout(() => {
        delete btn.dataset.copied;
        setButtonIconLabel(btn, 'copy', defaultLabel);
      }, 1800);
    }
    if (statusEl) {
      statusEl.textContent = copied ? `Copied: ${url}` : url;
    }
  }

  function setButtonIconLabel(btn, iconName, labelText) {
    btn.replaceChildren();
    btn.appendChild(makeIcon(iconName, 'ic-sm'));
    btn.appendChild(makeEl('span', '', labelText));
  }

  function makeSprite(item, maxTargetPx, minScale = 1, maxScale = 4) {
    const [natW, natH] = item.size || [32, 32];
    const maxDim = Math.max(natW, natH, 1);
    const scale = Math.max(minScale, Math.min(maxScale, Math.floor(maxTargetPx / maxDim) || 1));
    const img = document.createElement('img');
    img.src = relPath(item.sprite);
    img.width = natW * scale;
    img.height = natH * scale;
    img.alt = item.text[0];
    img.className = 'pixel-art';
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
  }

  function shortTier(tierNum) {
    return `T${tierNum}`;
  }

  function tierClass(tierNum) {
    const n = Math.max(0, Math.min(10, Math.round(Number(tierNum) || 0)));
    return `tier-${n}`;
  }

  function humanizeItemId(id) {
    if (MATERIAL_NAMES[id]) return MATERIAL_NAMES[id];
    const fragment = /^Fragment([A-Z][A-Za-z]*)$/.exec(id);
    if (fragment) return `${fragment[1]} Fragment`;
    const soul = /^Soulof([A-Z][A-Za-z]*)$/.exec(id);
    if (soul) return `Soul of ${soul[1]}`;
    return id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  }

  function humanizeStation(raw) {
    if (!raw) return '';
    return raw.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  }

  function formatNumber(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function tierLabel(tierNum) {
    const t = state.catalog?.tiers?.find((entry) => entry.order === tierNum);
    if (!t) return `Tier ${tierNum}`;
    const clean = t.id.replace(/^T\d+_/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
    return `T${tierNum} · ${clean}`;
  }

  function parseTooltipFragment(raw) {
    const frag = document.createDocumentFragment();
    if (!raw) return frag;
    const regex = /\[c\/([0-9A-Fa-f]{6}):([^\]]*)\]/g;
    let last = 0;
    let match;
    while ((match = regex.exec(raw)) !== null) {
      if (match.index > last) {
        frag.appendChild(document.createTextNode(raw.slice(last, match.index)));
      }
      const code = match[1].toUpperCase();
      const cls = TT_COLOR_CLASSES.get(code);
      if (cls) {
        frag.appendChild(makeEl('span', cls, match[2]));
      } else {
        frag.appendChild(document.createTextNode(match[2]));
      }
      last = regex.lastIndex;
    }
    if (last < raw.length) {
      frag.appendChild(document.createTextNode(raw.slice(last)));
    }
    return frag;
  }

  function canAutoplay() {
    if (state.reducedMotion.matches) return false;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.saveData) return false;
    return true;
  }

  /* ---------------------------------------------------------------------
   * Scene preference (Night / Day). localStorage is optional: private
   * contexts may throw, so every access is wrapped.
   * ------------------------------------------------------------------- */
  function readStoredScene() {
    try {
      const value = window.localStorage.getItem('lot-scene');
      return SCENES.includes(value) ? value : '';
    } catch {
      return '';
    }
  }

  function storeScene(scene) {
    try {
      window.localStorage.setItem('lot-scene', scene);
    } catch {
      /* in-memory only */
    }
  }

  /* ---------------------------------------------------------------------
   * Plain HTTP 200 fetch -> Blob URL fallback. Bypasses flaky 206 Range
   * requests (proxies, antivirus, HTTP/2 multiplexing) for one clip at a time.
   * ------------------------------------------------------------------- */
  function blobUrlsInUse() {
    const used = new Set();
    for (const player of state.players) {
      for (const url of player.blobUrls()) used.add(url);
    }
    return used;
  }

  function trimBlobCache() {
    if (state.blobUrlCache.size <= BLOB_CACHE_MAX) return;
    const used = blobUrlsInUse();
    for (const [key, blobUrl] of state.blobUrlCache) {
      if (state.blobUrlCache.size <= BLOB_CACHE_MAX) break;
      if (used.has(blobUrl)) continue;
      URL.revokeObjectURL(blobUrl);
      state.blobUrlCache.delete(key);
    }
  }

  function forgetBlobUrl(url) {
    const blobUrl = state.blobUrlCache.get(url);
    if (!blobUrl || blobUrlsInUse().has(blobUrl)) return;
    URL.revokeObjectURL(blobUrl);
    state.blobUrlCache.delete(url);
  }

  async function getBlobUrl(url) {
    const cached = state.blobUrlCache.get(url);
    if (cached) return cached;
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blobUrl = URL.createObjectURL(await res.blob());
    state.blobUrlCache.set(url, blobUrl);
    trimBlobCache();
    return blobUrl;
  }

  /* ---------------------------------------------------------------------
   * Viewport lifecycle: one observer decides who may hold a decoder
   * (near the viewport), another who may play (>= 35% visible).
   * ------------------------------------------------------------------- */
  function setupVideoObservers() {
    state.mountObserver?.disconnect();
    state.playObserver?.disconnect();
    state.mountObserver = state.playObserver = null;
    if (!('IntersectionObserver' in window)) return;
    state.mountObserver = new IntersectionObserver(
      (entries) => {
        // Release departing decoders before mounting the new viewport.
        for (const entry of entries.sort((a, b) => Number(a.isIntersecting) - Number(b.isIntersecting))) {
          const player = state.playerByEl.get(entry.target);
          if (!player) continue;
          player.near = entry.isIntersecting;
          player.sync();
        }
      },
      { rootMargin: '160px 0px' }
    );
    state.playObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const player = state.playerByEl.get(entry.target);
          if (!player) continue;
          player.ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
          player.sync();
        }
      },
      { threshold: [0, 0.35, 0.6] }
    );
  }

  function disposePlayersIn(root) {
    for (const player of Array.from(state.players)) {
      if (root.contains(player.wrap)) player.dispose();
    }
  }

  function syncAllPlayers() {
    for (const player of state.players) player.sync();
  }

  function setDialogOpen(open) {
    state.dialogOpen = open;
    syncAllPlayers();
  }

  function setGlobalScene(scene, persist = true) {
    if (!SCENES.includes(scene)) return;
    state.scene = scene;
    if (persist) storeScene(scene);
    for (const button of document.querySelectorAll('[data-scene-group="global"] .seg-btn')) {
      button.setAttribute('aria-pressed', String(button.dataset.scene === scene));
    }
    if (el.devlogSceneNote) {
      const fps = state.showcase?.mediaStandard?.fps || 60;
      const lighting = state.showcase?.mediaStandard?.fancyLighting || 'ON';
      el.devlogSceneNote.textContent = `Active: ${SCENE_LABELS[scene]} · ${fps} fps Fancy Lighting ${lighting}`;
    }
    for (const player of state.players) player.setScene(scene);
  }

  /* ---------------------------------------------------------------------
   * Trigger callout chip
   * ------------------------------------------------------------------- */
  function triggerParts(trigger) {
    if (!trigger) return null;
    if (typeof trigger === 'string') return { key: trigger, label: '' };
    return { key: trigger.key || '', label: trigger.label || '' };
  }

  function buildTriggerChip(trigger) {
    const chip = makeEl('p', 'trigger-chip');
    updateTriggerChip(chip, trigger);
    return chip;
  }

  function updateTriggerChip(chip, trigger) {
    const parts = triggerParts(trigger);
    chip.replaceChildren();
    chip.hidden = !parts;
    if (!parts) return;
    chip.appendChild(makeEl('span', 'trigger-key', parts.key));
    if (parts.label) chip.appendChild(makeEl('span', 'trigger-label', parts.label));
  }

  /* ---------------------------------------------------------------------
   * Media plate helpers
   * ------------------------------------------------------------------- */
  function variantFrames(variant) {
    return variant.frames || Math.max(1, Math.round(variant.durationSec * (variant.fps || 60)));
  }

  function formatTimecode(sec) {
    const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
    const whole = Math.floor(safe);
    const tenth = Math.floor((safe - whole) * 10);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}.${tenth}`;
  }

  function makeSeg(label, extraClass) {
    const seg = makeEl('div', extraClass ? `seg ${extraClass}` : 'seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', label);
    return seg;
  }

  function makeSegButton(text, pressed) {
    const button = makeEl('button', 'seg-btn', text);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(Boolean(pressed)));
    return button;
  }

  function afterVideoFrame(video, fallbackMs) {
    return new Promise((resolve) => {
      const timer = window.setTimeout(resolve, fallbackMs);
      if ('requestVideoFrameCallback' in video) {
        video.requestVideoFrameCallback(() => {
          window.clearTimeout(timer);
          resolve();
        });
      }
    });
  }

  function buildSpecimenStage(item, entry, frame, bar, opts) {
    const stage = makeEl('div', 'specimen-stage');
    const maxPx = opts.wide ? 204 : opts.inDialog ? 128 : 168;
    const sprite = makeSprite(item, maxPx, 2, opts.wide ? 6 : 4);
    sprite.loading = 'eager';
    stage.appendChild(sprite);

    const ruler = makeEl('div', 'ground-ruler');
    ruler.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 10; i++) ruler.appendChild(document.createElement('span'));
    stage.appendChild(ruler);
    frame.appendChild(stage);

    bar.appendChild(makeEl('span', 'media-note', 'Arena clip pending · 60 fps MP4'));
    if (entry?.clipScript) {
      bar.appendChild(makeEl('span', 'media-script', entry.clipScript.split('/').pop()));
    }
  }

  function buildMediaPlate(item, entry, opts = {}) {
    const wrap = makeEl('div', 'media-plate');
    const frame = makeEl('div', 'media-frame');
    wrap.appendChild(frame);
    if (!entry.clips.length) {
      const bar = makeEl('div', 'media-bar');
      buildSpecimenStage(item, entry, frame, bar, opts);
      wrap.appendChild(bar);
      return wrap;
    }
    createPlayer(wrap, frame, item, entry, opts);
    return wrap;
  }

  function createPlayer(wrap, frame, item, entry, opts) {
    const clips = entry.clips;
    const p = {
      wrap,
      inDialog: Boolean(opts.inDialog),
      clipIndex: 0,
      scene: state.scene,
      rate: 1,
      wantPlay: !opts.inDialog && canAutoplay(),
      scrubbing: false,
      near: !state.mountObserver || Boolean(opts.inDialog),
      ratio: !state.playObserver || opts.inDialog ? 1 : 0,
      broken: false,
      savedTime: 0,
      layer: null,
      staging: null,
      sceneError: '',
    };

    /* ---- DOM ---- */
    const fallback = makeEl('div', 'media-fallback');
    function hideFallback() {
      if (!fallback.hidden) fallback.hidden = true;
    }
    hideFallback();
    fallback.setAttribute('role', 'alert');
    fallback.appendChild(makeIcon('alert', 'ic-lg'));
    const fallbackText = makeEl('div', 'media-fallback-text');
    fallbackText.appendChild(makeEl('p', 'media-fallback-title', 'Clip failed to load'));
    fallbackText.appendChild(
      makeEl('p', 'media-fallback-msg', 'The MP4 could not be fetched. Retry, or open it directly.')
    );
    fallback.appendChild(fallbackText);
    const retryBtn = makeEl('button', 'btn btn-primary media-retry-btn', 'Retry');
    retryBtn.type = 'button';
    fallback.appendChild(retryBtn);
    frame.appendChild(fallback);

    const takesRow = makeSeg('Choose take', 'media-takes');
    const takeButtons = clips.map((clip, i) => {
      const button = makeSegButton(clip.label, i === 0);
      takesRow.appendChild(button);
      return button;
    });
    if (clips.length > 1) wrap.appendChild(takesRow);

    const sceneRow = makeEl('div', 'media-scene-row');
    const sceneGroup = makeEl('div', 'media-scene');
    sceneGroup.appendChild(makeEl('span', 'media-row-label', 'Scene'));
    const sceneSeg = makeSeg('Lighting scene', 'seg-scene');
    const sceneButtons = {};
    for (const scene of SCENES) {
      const btn = makeEl('button', 'seg-btn seg-scene-btn');
      btn.type = 'button';
      btn.dataset.scene = scene;
      btn.setAttribute('aria-pressed', String(scene === p.scene));
      btn.appendChild(makeIcon(scene === 'day' ? 'sun' : 'moon', 'ic-sm'));
      btn.appendChild(makeEl('span', '', SCENE_LABELS[scene]));
      sceneButtons[scene] = btn;
      sceneSeg.appendChild(btn);
    }
    sceneGroup.appendChild(sceneSeg);
    sceneRow.appendChild(sceneGroup);
    const spec = makeEl('p', 'media-spec');
    spec.setAttribute('aria-live', 'polite');
    const specText = makeEl('span', 'media-spec-text');
    const specStatus = makeEl('span', 'media-spec-status');
    spec.appendChild(specText);
    spec.appendChild(specStatus);
    sceneRow.appendChild(spec);
    wrap.appendChild(sceneRow);

    const timeline = makeEl('div', 'media-timeline');
    const scrub = document.createElement('input');
    scrub.type = 'range';
    scrub.className = 'media-scrub';
    scrub.min = '0';
    scrub.step = '1';
    scrub.value = '0';
    scrub.setAttribute('aria-label', 'Scrub frames');
    const timeText = makeEl('span', 'media-time meta-num');
    timeline.appendChild(scrub);
    timeline.appendChild(timeText);
    wrap.appendChild(timeline);

    const controls = makeEl('div', 'media-controls');
    const controlsMain = makeEl('div', 'media-controls-main');
    const playBtn = makeEl('button', 'btn btn-primary media-play-btn');
    playBtn.type = 'button';
    playBtn.dataset.role = 'video-play';
    const stepBack = makeEl('button', 'btn btn-secondary media-step-btn', '−1f');
    stepBack.type = 'button';
    stepBack.setAttribute('aria-label', 'Step back one frame');
    const stepFwd = makeEl('button', 'btn btn-secondary media-step-btn', '+1f');
    stepFwd.type = 'button';
    stepFwd.setAttribute('aria-label', 'Step forward one frame');
    const speedSeg = makeSeg('Playback speed', 'media-speed');
    const speedButtons = SPEEDS.map((rate) => {
      const button = makeSegButton(`${rate}×`, rate === p.rate);
      button.dataset.rate = String(rate);
      speedSeg.appendChild(button);
      return button;
    });
    controlsMain.append(playBtn, stepBack, stepFwd, speedSeg);
    const openLink = makeEl('a', 'btn btn-ghost media-link');
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.appendChild(makeEl('span', '', 'Open MP4'));
    openLink.appendChild(makeIcon('external', 'ic-sm'));
    controls.append(controlsMain, openLink);
    wrap.appendChild(controls);

    /* ---- Current take / variant ---- */
    const clip = () => clips[p.clipIndex];
    const resolvedScene = () => {
      const variants = clip().variants || {};
      if (variants[p.scene]) return p.scene;
      if (variants.day) return 'day';
      if (variants.night) return 'night';
      return Object.keys(variants)[0] || 'day';
    };
    const variant = () => {
      const variants = clip().variants || {};
      return variants[resolvedScene()] || Object.values(variants)[0];
    };

    /* ---- Layer (one <video>) ---- */
    function settle(layer, ok) {
      window.clearTimeout(layer.timer);
      if (ok) layer.ready = true;
      for (const resolve of layer.waiters.splice(0)) resolve(ok);
    }

    function attach(layer, src) {
      const video = layer.video;
      layer.detaching = false;
      layer.ready = false;
      layer.src = src;
      video.preload = 'auto';
      video.src = src;
      video.defaultPlaybackRate = p.rate;
      video.playbackRate = p.rate;
      video.load();
      window.clearTimeout(layer.timer);
      layer.timer = window.setTimeout(() => {
        if (!layer.ready && layer.url && !layer.detaching) onLayerError(layer);
      }, LOAD_WATCHDOG_MS);
    }

    function open(layer, url, startTime) {
      settle(layer, false);
      layer.token += 1;
      layer.lastTime = startTime;
      layer.url = url;
      layer.blobTried = false;
      layer.recovering = false;
      layer.startTime = startTime;
      return new Promise((resolve) => {
        layer.waiters.push(resolve);
        attach(layer, url);
      });
    }

    function detach(layer) {
      layer.token += 1;
      layer.detaching = true;
      layer.url = '';
      layer.src = '';
      layer.ready = false;
      layer.recovering = false;
      window.clearTimeout(layer.timer);
      layer.video.pause();
      layer.video.removeAttribute('src');
      layer.video.load();
      settle(layer, false);
    }

    function startTick(layer) {
      const video = layer.video;
      if (layer.ticking || !('requestVideoFrameCallback' in video)) return;
      layer.ticking = true;
      const step = () => {
        if (video.paused || layer !== p.layer || !video.isConnected) {
          layer.ticking = false;
          return;
        }
        syncTime();
        video.requestVideoFrameCallback(step);
      };
      video.requestVideoFrameCallback(step);
    }

    function makeLayer(staging) {
      const video = document.createElement('video');
      video.className = staging ? 'media-video is-staging' : 'media-video';
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'none';
      video.disablePictureInPicture = true;
      video.setAttribute('muted', '');
      video.setAttribute('playsinline', '');
      video.setAttribute('loop', '');
      const layer = {
        video,
        url: '',
        src: '',
        token: 0,
        blobTried: false,
        recovering: false,
        detaching: false,
        ready: false,
        startTime: 0,
        lastTime: 0,
        timer: 0,
        ticking: false,
        waiters: [],
      };
      video.addEventListener('loadedmetadata', () => {
        if (layer.startTime > 0 && Number.isFinite(video.duration)) {
          video.currentTime = Math.min(layer.startTime, Math.max(0, video.duration - 0.02));
        }
      });
      video.addEventListener('loadeddata', () => {
        if (!(layer.startTime > 0)) settle(layer, true);
      });
      video.addEventListener('seeked', () => {
        settle(layer, true);
        if (layer === p.layer) syncTime();
      });
      video.addEventListener('timeupdate', () => {
        if (!video.seeking) layer.lastTime = video.currentTime;
        if (layer === p.layer) syncTime();
      });
      video.addEventListener('play', () => {
        if (layer === p.layer) startTick(layer);
      });
      video.addEventListener('error', () => onLayerError(layer));
      return layer;
    }

    async function onLayerError(layer) {
      // Ignore events from unloading (empty src) and from a recovery already in flight.
      if (layer.detaching || !layer.url || !layer.video.getAttribute('src') || layer.recovering) return;
      if (layer.blobTried) {
        failLayer(layer);
        return;
      }
      layer.blobTried = true;
      layer.recovering = true;
      const token = layer.token;
      const resume = Math.max(layer.lastTime, layer.startTime || 0);
      try {
        const blobUrl = await getBlobUrl(layer.url);
        if (layer.token !== token || layer.detaching) return;
        layer.recovering = false;
        layer.startTime = resume;
        attach(layer, blobUrl);
      } catch {
        if (layer.token !== token || layer.detaching) return;
        layer.recovering = false;
        failLayer(layer);
      }
    }

    function failLayer(layer) {
      settle(layer, false);
      if (layer !== p.layer) {
        discardStaging(layer);
        return;
      }
      p.broken = true;
      // Reset the failed resource so the poster is visible even after a mid-stream error.
      detach(layer);
      fallback.hidden = false;
      updateControls();
    }

    function discardStaging(layer) {
      if (p.staging !== layer) return;
      p.staging = null;
      detach(layer);
      layer.video.remove();
      p.sceneError = `${SCENE_LABELS[p.scene]} clip failed to load`;
      p.scene = p.layer.scene;
      renderTakeUI();
    }

    function cancelStaging() {
      const layer = p.staging;
      if (!layer) return;
      p.staging = null;
      detach(layer);
      layer.video.remove();
    }

    p.layer = makeLayer(false);
    frame.insertBefore(p.layer.video, fallback);

    p.blobUrls = () => {
      const urls = [];
      for (const layer of [p.layer, p.staging]) {
        if (layer && layer.src.startsWith('blob:')) urls.push(layer.src);
      }
      return urls;
    };

    /* ---- UI sync ---- */
    function setPoster(video, v) {
      if (v.poster) video.poster = relPath(v.poster);
      else video.removeAttribute('poster');
    }

    function currentFrame() {
      const v = variant();
      const total = variantFrames(v);
      const t = p.layer.ready ? p.layer.video.currentTime : p.savedTime;
      return Math.min(total - 1, Math.max(0, Math.round(t * (v.fps || 60))));
    }

    function syncTime() {
      if (p.scrubbing) return;
      const v = variant();
      const t = p.layer.ready ? p.layer.video.currentTime : p.savedTime;
      const n = currentFrame();
      scrub.value = String(n);
      scrub.setAttribute('aria-valuetext', `Frame ${n + 1} of ${variantFrames(v)}`);
      timeText.textContent = `${formatTimecode(t)} / ${formatTimecode(v.durationSec)}`;
    }

    function renderTimeline() {
      const v = variant();
      scrub.max = String(Math.max(0, variantFrames(v) - 1));
      syncTime();
    }

    function renderSpec() {
      const v = variant();
      specText.textContent = [
        `${v.fps || 60} fps`,
        `Fancy Lighting ${v.fancyLighting ? 'ON' : 'OFF'}`,
        v.lighting,
      ].filter(Boolean).join(' · ');
      if (p.sceneError) specStatus.textContent = p.sceneError;
      else if (p.scene === 'day' && !clip().variants.day) specStatus.textContent = 'Night only';
      else if (p.scene === 'night' && !clip().variants.night) specStatus.textContent = 'Day only';
      else specStatus.textContent = '';
    }

    function renderSceneUI() {
      const shown = resolvedScene();
      for (const scene of SCENES) {
        const button = sceneButtons[scene];
        const available = Boolean(clip().variants[scene]);
        button.disabled = !available;
        button.setAttribute('aria-pressed', String(scene === shown));
        if (available) button.removeAttribute('title');
        else button.title = `${SCENE_LABELS[scene]} clip pending`;
      }
      renderSpec();
    }

    function renderTakeUI() {
      takeButtons.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === p.clipIndex));
      });
      const v = variant();
      openLink.href = relPath(v.mp4);
      p.layer.video.setAttribute('aria-label', `${clip().label || item.text[0]} · ${SCENE_LABELS[resolvedScene()]}`);
      renderSceneUI();
      renderTimeline();
    }

    function updateControls() {
      const playing = p.wantPlay && !p.broken;
      if (p.lastPlaying !== playing) {
        p.lastPlaying = playing;
        playBtn.replaceChildren(makeIcon(playing ? 'pause' : 'play', 'ic-sm'), makeEl('span', '', playing ? 'Pause' : 'Play'));
        playBtn.setAttribute('aria-label', playing ? 'Pause clip' : 'Play clip');
      }
      for (const control of [playBtn, stepBack, stepFwd, scrub]) control.disabled = p.broken;
      for (const button of speedButtons) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.rate) === p.rate));
      }
    }

    /* ---- Lifecycle ---- */
    function mount() {
      const layer = p.layer;
      if (layer.url || p.broken) return;
      const v = variant();
      layer.scene = resolvedScene();
      setPoster(layer.video, v);
      open(layer, relPath(v.mp4), p.savedTime).then((ok) => {
        if (ok && layer === p.layer) p.sync();
      });
    }

    function unmount() {
      const layer = p.layer;
      if (p.staging) cancelStaging();
      if (!layer.url) return;
      if (layer.ready) p.savedTime = layer.video.currentTime;
      detach(layer);
      setPoster(layer.video, variant());
    }

    function playVideo(video) {
      const result = video.play();
      if (result && typeof result.catch === 'function') {
        result.catch((err) => {
          if (err && err.name === 'NotAllowedError') {
            p.wantPlay = false;
            updateControls();
          }
        });
      }
    }

    p.sync = () => {
      const suspended = state.dialogOpen && !p.inDialog;
      if (p.near && !suspended && !wrap.closest('[hidden]')) mount();
      else unmount();
      const layer = p.layer;
      if (layer.url) {
        const shouldPlay = p.ratio >= 0.35 && p.wantPlay && !p.scrubbing && !p.broken;
        if (shouldPlay) {
          if (layer.video.paused) playVideo(layer.video);
        } else {
          layer.video.pause();
          p.staging?.video.pause();
        }
      }
      updateControls();
    };

    p.dispose = () => {
      state.mountObserver?.unobserve(wrap);
      state.playObserver?.unobserve(wrap);
      state.players.delete(p);
      state.playerByEl.delete(wrap);
      cancelStaging();
      detach(p.layer);
      p.layer.video.remove();
    };

    /* ---- Take switching ---- */
    function retry() {
      forgetBlobUrl(relPath(variant().mp4));
      p.broken = false;
      hideFallback();
      p.wantPlay = !state.reducedMotion.matches;
      p.ratio = Math.max(p.ratio, 0.35);
      p.sync();
    }

    function selectClip(index, byUser) {
      if (index === p.clipIndex) {
        if (!byUser) return;
        if (p.broken) {
          retry();
          return;
        }
        const video = p.layer.video;
        if (!p.wantPlay || video.paused || video.ended) {
          p.savedTime = 0;
          if (p.layer.ready) video.currentTime = 0;
          p.wantPlay = !state.reducedMotion.matches;
          p.ratio = Math.max(p.ratio, 0.35);
          p.sync();
        }
        return;
      }
      cancelStaging();
      p.clipIndex = index;
      p.savedTime = 0;
      p.broken = false;
      p.sceneError = '';
      hideFallback();
      if (byUser) {
        p.wantPlay = !state.reducedMotion.matches;
        p.ratio = Math.max(p.ratio, 0.35);
      }
      const layer = p.layer;
      const v = variant();
      layer.scene = resolvedScene();
      setPoster(layer.video, v);
      renderTakeUI();
      if (layer.url) {
        layer.video.pause();
        open(layer, relPath(v.mp4), 0).then((ok) => {
          if (ok && layer === p.layer) p.sync();
        });
      }
      p.sync();
      if (opts.onTake) opts.onTake(clip());
    }

    /* ---- Scene switching (second buffer keeps the old frame on screen) ---- */
    function mapTime(t, from, to) {
      let mapped = t;
      if (Number.isInteger(from.anchorFrame) && Number.isInteger(to.anchorFrame)) {
        mapped = t - from.anchorFrame / (from.fps || 60) + to.anchorFrame / (to.fps || 60);
      }
      return Math.min(Math.max(0, mapped), Math.max(0, to.durationSec - 1 / (to.fps || 60)));
    }

    async function crossfadeTo(toV, start) {
      const old = p.layer;
      const next = makeLayer(true);
      next.scene = resolvedScene();
      p.staging = next;
      setPoster(next.video, toV);
      frame.insertBefore(next.video, fallback);
      const ok = await open(next, relPath(toV.mp4), start);
      if (p.staging !== next || !ok) return;
      if (!old.video.paused) playVideo(next.video);
      await afterVideoFrame(next.video, 450);
      if (p.staging !== next) return;
      p.staging = null;
      next.video.classList.remove('is-staging');
      p.layer = next;
      p.savedTime = start;
      p.broken = false;
      hideFallback();
      detach(old);
      old.video.remove();
      renderTakeUI();
      p.sync();
    }

    p.setScene = (scene) => {
      if (p.scene === scene && !p.sceneError) return;
      // A second click during staging must use the still-visible source.
      const fromV = p.staging ? clip().variants[p.layer.scene] : variant();
      cancelStaging();
      p.scene = scene;
      p.sceneError = '';
      const toV = variant();
      renderTakeUI();
      if (toV === fromV) return;
      p.savedTime = mapTime(p.layer.ready ? p.layer.video.currentTime : p.savedTime, fromV, toV);
      if (!p.layer.url) {
        p.broken = false;
        hideFallback();
        setPoster(p.layer.video, toV);
        syncTime();
        p.sync();
        return;
      }
      crossfadeTo(toV, p.savedTime);
    };

    /* ---- Controls ---- */
    function seekFrame(n) {
      const v = variant();
      const frame = Math.min(Math.max(0, Math.round(n)), variantFrames(v) - 1);
      const t = frame / (v.fps || 60);
      p.savedTime = t;
      if (p.layer.ready) p.layer.video.currentTime = t;
      else p.layer.startTime = t;
      timeText.textContent = `${formatTimecode(t)} / ${formatTimecode(v.durationSec)}`;
      scrub.value = String(frame);
      scrub.setAttribute('aria-valuetext', `Frame ${frame + 1} of ${variantFrames(v)}`);
    }

    function togglePlay() {
      state.lastActivePlayer = p;
      if (p.broken) {
        retry();
        return;
      }
      p.wantPlay = !p.wantPlay;
      if (p.wantPlay) p.ratio = Math.max(p.ratio, 0.35);
      p.sync();
    }
    p.togglePlay = togglePlay;
    p.stepFrames = stepFrames;

    function endScrub() {
      if (!p.scrubbing) return;
      p.scrubbing = false;
      p.sync();
    }

    function stepFrames(delta) {
      p.wantPlay = false;
      p.scrubbing = false;
      p.sync();
      seekFrame(currentFrame() + delta);
    }

    takeButtons.forEach((button, i) => button.addEventListener('click', () => selectClip(i, true)));
    for (const scene of SCENES) {
      sceneButtons[scene].addEventListener('click', () => p.setScene(scene));
    }
    speedButtons.forEach((button) => {
      button.addEventListener('click', () => {
        p.rate = Number(button.dataset.rate);
        for (const layer of [p.layer, p.staging]) {
          if (!layer) continue;
          layer.video.defaultPlaybackRate = p.rate;
          layer.video.playbackRate = p.rate;
        }
        updateControls();
      });
    });
    playBtn.addEventListener('click', togglePlay);
    stepBack.addEventListener('click', () => stepFrames(-1));
    stepFwd.addEventListener('click', () => stepFrames(1));
    retryBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      retry();
    });
    fallback.addEventListener('click', (ev) => ev.stopPropagation());
    scrub.addEventListener('input', () => {
      p.scrubbing = true;
      p.sync();
      seekFrame(Number(scrub.value));
    });
    scrub.addEventListener('change', endScrub);
    scrub.addEventListener('pointerup', endScrub);
    scrub.addEventListener('pointercancel', endScrub);
    scrub.addEventListener('blur', endScrub);
    frame.addEventListener('click', (ev) => {
      if (ev.target.closest('.media-fallback')) return;
      togglePlay();
    });
    wrap.tabIndex = -1;
    wrap.addEventListener('pointerdown', () => {
      state.lastActivePlayer = p;
    });
    wrap.addEventListener('keydown', (ev) => {
      if (ev.target.tagName === 'INPUT') return;
      if (ev.key === '[') {
        ev.preventDefault();
        stepFrames(-1);
      } else if (ev.key === ']') {
        ev.preventDefault();
        stepFrames(1);
      }
    });

    /* ---- Boot ---- */
    setPoster(p.layer.video, variant());
    renderTakeUI();
    updateControls();
    state.players.add(p);
    state.playerByEl.set(wrap, p);
    if (!p.inDialog && state.mountObserver) {
      state.mountObserver.observe(wrap);
      state.playObserver.observe(wrap);
    }
    if (p.near) window.queueMicrotask(p.sync);
  }

  function renderMetaAndHero() {
    const { meta, showcase, catalog } = state;
    const count = state.recorded.length;
    document.getElementById('nav-animations-count').textContent = String(count);
    el.navWikiCount.textContent = String(catalog.items.length);
    el.ledgerStamp.textContent = showcase.stamp || 'V2 OVERHAUL';
    el.ledgerVersion.textContent = `v${meta.version}`;
    el.ledgerDate.textContent = meta.syncDate;
    el.ledgerDate.setAttribute('datetime', meta.syncDate);
    el.ledgerItems.textContent = `${meta.totalItems} items · ${meta.weapons} weapons`;
    el.ledgerClips.textContent = `${count} / ${state.showcaseById.size} animated`;

    setButtonIconLabel(el.heroCopyBtn, 'copy', 'Copy link');
    el.heroCopyBtn.onclick = () => copyCanonicalLink('#devlog', el.heroCopyBtn, el.heroCopyStatus, 'Copy link');

    el.heroTitle.textContent = showcase.hero.title;
    el.heroSummary.textContent = showcase.hero.summary;
    const totalClips = state.recorded.reduce((sum, entry) => sum + entry.clips.length, 0);
    const fps = showcase.mediaStandard?.fps || 60;
    const status = count
      ? `${count} items · ${totalClips} live ${fps} fps arena clips`
      : `${fps} fps arena clips pending`;
    el.trayCaption.textContent = `${showcase.hero.caption || 'Flagship specimens'} · ${status}`;

    const heroAnim = document.getElementById('hero-animations-link');
    heroAnim.replaceChildren(makeEl('span', '', `Watch ${totalClips} animations`), makeIcon('arrow', 'ic-sm'));
    const heroWiki = document.getElementById('hero-wiki-link');
    heroWiki.replaceChildren(makeEl('span', '', `Browse all ${catalog.items.length} items`), makeIcon('arrow', 'ic-sm'));

    el.trayBrowseLink.replaceChildren();
    el.trayBrowseLink.appendChild(makeEl('span', '', `Browse all ${catalog.items.length} items`));
    el.trayBrowseLink.appendChild(makeIcon('arrow', 'ic-sm'));

    // 4x2 flagship specimen pedestals
    el.specimenTray.replaceChildren();
    const specimens = showcase.hero.specimens || [];
    specimens.forEach((id) => {
      const item = state.itemById.get(id);
      if (!item) return;
      const cell = makeEl('a', `specimen-cell ${tierClass(item.tier)}`);
      cell.href = `./#item/${id}`;
      cell.setAttribute('aria-label', `Inspect ${item.text[0]} (${shortTier(item.tier)})`);
      cell.title = `${item.text[0]} · ${shortTier(item.tier)}`;
      cell.appendChild(makeEl('span', 'specimen-tick', shortTier(item.tier)));
      const img = makeSprite(item, 132, 2, 3);
      img.loading = 'eager';
      cell.appendChild(img);
      el.specimenTray.appendChild(cell);
    });

    // Numbered quick-jump ledger
    el.heroJumps.replaceChildren();
    const jumpEntries = showcase.slices.map((sl) => ({
      href: `./#release/${sl.id}`,
      label: sl.title || sl.code || sl.id,
      meta: `${sl.items.length} ${sl.items.length === 1 ? 'entry' : 'entries'}`,
    }));
    jumpEntries.unshift({
      href: './#animations',
      label: 'Animations Gallery',
      meta: `${count} recorded`,
    });
    jumpEntries.push({
      href: './#wiki',
      label: 'Full Item Wiki',
      meta: `${catalog.items.length} entries`,
    });

    jumpEntries.forEach((row, idx) => {
      const a = makeEl('a', 'jump-row');
      a.href = row.href;
      a.appendChild(makeEl('span', 'jump-idx', String(idx + 1).padStart(2, '0')));
      a.appendChild(makeEl('span', 'jump-label', row.label));
      a.appendChild(makeEl('span', 'jump-meta', row.meta));
      const arrowWrap = makeEl('span', 'jump-arrow');
      arrowWrap.appendChild(makeIcon('arrow', 'ic-sm'));
      a.appendChild(arrowWrap);
      el.heroJumps.appendChild(a);
    });
  }

  function buildEntry(entry, idx, gallery, isWip = false) {
    const item = state.itemById.get(entry.id);
    if (!item) return document.createDocumentFragment();

    const isWide = !gallery && Boolean(entry.wide);
    const cls = `${isWide ? 'hl-row spotlight-band' : 'hl-row'} ${tierClass(item.tier)}`;
    const article = makeEl('article', cls);
    article.dataset.itemId = entry.id;
    article.id = gallery ? `animation-${entry.id}` : `entry-${entry.id}`;

    const triggerChip = buildTriggerChip(entry.trigger);
    const mediaCol = makeEl('div', 'hl-media');
    mediaCol.appendChild(
      buildMediaPlate(item, entry, {
        wide: isWide,
        onTake: (clip) => updateTriggerChip(triggerChip, clip.trigger || entry.trigger),
      })
    );
    article.appendChild(mediaCol);
    updateTriggerChip(triggerChip, entry.clips[0]?.trigger || entry.trigger);

    const copyCol = makeEl('div', 'hl-copy');
    const metaRow = makeEl('div', 'hl-meta');
    metaRow.appendChild(makeEl('span', 'hl-index', String(idx + 1).padStart(2, '0')));
    metaRow.appendChild(makeEl('span', 'stamp stamp-tier', shortTier(item.tier)));
    if (isWip) {
      metaRow.appendChild(makeEl('span', 'stamp stamp-wip', 'WIP'));
    }
    if (gallery) {
      metaRow.appendChild(makeEl('span', 'hl-tag meta-num', `Updated ${entry.updatedAt} · ${entry.version}`));
    } else if (entry.tag) {
      metaRow.appendChild(makeEl('span', 'hl-tag', entry.tag));
    }
    copyCol.appendChild(metaRow);

    const titleRow = makeEl('div', 'hl-title-row');
    const mark = makeEl('div', 'hl-sprite-mark');
    const markImg = makeSprite(item, 40, 1, 1);
    markImg.loading = 'eager';
    mark.appendChild(markImg);
    titleRow.appendChild(mark);
    const titleText = makeEl('div', 'hl-title-text');
    titleText.appendChild(makeEl('h3', '', gallery ? item.text[0] : entry.headline));
    titleText.appendChild(makeEl('span', 'hl-item-sub', gallery ? entry.headline : item.text[0]));
    titleRow.appendChild(titleText);
    copyCol.appendChild(titleRow);

    copyCol.appendChild(triggerChip);

    const bullets = makeEl('ul', 'hl-bullets');
    for (const b of entry.bullets || []) {
      bullets.appendChild(makeEl('li', '', b));
    }
    copyCol.appendChild(bullets);

    const actions = makeEl('div', 'hl-actions');
    const openBtn = makeEl('a', isWide ? 'btn btn-primary' : 'btn btn-secondary');
    openBtn.href = `./#item/${entry.id}`;
    openBtn.appendChild(makeEl('span', '', 'Open in Wiki'));
    openBtn.appendChild(makeIcon('arrow', 'ic-sm'));
    actions.appendChild(openBtn);

    const copyBtn = makeEl('button', 'btn btn-secondary');
    copyBtn.type = 'button';
    setButtonIconLabel(copyBtn, 'copy', 'Copy link');
    const statusLine = makeEl('p', 'copy-status');
    statusLine.setAttribute('role', 'status');
    statusLine.setAttribute('aria-live', 'polite');
    copyBtn.addEventListener('click', () =>
      copyCanonicalLink(`#${gallery ? 'animations' : 'item'}/${entry.id}`, copyBtn, statusLine, 'Copy link')
    );
    actions.appendChild(copyBtn);
    copyCol.appendChild(actions);
    copyCol.appendChild(statusLine);

    article.appendChild(copyCol);
    return article;
  }

  function renderAnimations() {
    const { slice, category, sort } = el.animationForm.elements;
    const activeFilters = [slice.value, category.value, sort.value !== 'newest' ? sort.value : ''].filter(Boolean).length;
    document.getElementById('animation-reset').disabled = activeFilters === 0;
    const entries = [];
    for (const entry of state.recorded) {
      if (slice.value && slice.value !== entry.version) continue;
      if (category.value && category.value !== entry.category) continue;
      entries.push(entry);
    }
    entries.sort((a, b) => {
      const left = state.itemById.get(a.id);
      const right = state.itemById.get(b.id);
      if (sort.value === 'tier') return right.tier - left.tier;
      if (sort.value === 'name') return left.text[0].localeCompare(right.text[0]);
      // Stable sort retains release and item order for matching dates.
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    disposePlayersIn(el.animationList);
    el.animationList.replaceChildren(...entries.map((entry, i) => buildEntry(entry, i, true)));
    document.getElementById('animation-count').textContent =
      `${entries.length} of ${state.recorded.length} recorded` +
      (activeFilters ? ` · ${activeFilters} ${activeFilters === 1 ? 'filter' : 'filters'} active` : '');
    const empty = document.getElementById('animation-empty');
    empty.hidden = entries.length > 0;
    if (state.recorded.length) {
      empty.querySelector('h2').textContent = 'No matching recordings';
      empty.querySelector('p').textContent = 'Reset the filters to see every recorded item.';
    }
  }

  function renderSlices() {
    disposePlayersIn(el.devlogSlices);
    el.devlogSlices.replaceChildren();

    for (const sl of state.showcase.slices) {
      const section = makeEl('section', 'slice-section');
      section.id = `slice-${sl.id}`;
      section.setAttribute('aria-labelledby', `heading-${sl.id}`);

      const headerWrap = makeEl('div', 'wrap');
      const head = makeEl('div', 'slice-head');
      const titleGroup = makeEl('div', 'slice-title-group');
      const h2 = makeEl('h2', '', sl.title || sl.code || sl.id);
      h2.id = `heading-${sl.id}`;
      h2.tabIndex = -1;
      titleGroup.appendChild(h2);

      const isWip = sl.status === 'wip';
      titleGroup.appendChild(
        makeEl('span', isWip ? 'stamp stamp-wip' : 'stamp stamp-ready', isWip ? 'WIP' : 'Ready')
      );
      head.appendChild(titleGroup);
      head.appendChild(
        makeEl('span', 'slice-count meta-num', `${sl.items.length} ${sl.items.length === 1 ? 'entry' : 'entries'}`)
      );
      headerWrap.appendChild(head);
      headerWrap.appendChild(makeEl('p', 'slice-summary', sl.summary));
      section.appendChild(headerWrap);

      const listWrap = makeEl('div', 'wrap hl-list');
      sl.items.forEach((entry, idx) => {
        listWrap.appendChild(buildEntry(entry, idx, false, isWip));
      });

      section.appendChild(listWrap);
      el.devlogSlices.appendChild(section);
    }

    // Foundation collapsed <details>
    const f = state.showcase.foundation;
    if (f) {
      el.foundationTitle.textContent = f.title;
      el.foundationCount.textContent = `${f.entries.length} notes`;
      el.foundationChevron.replaceChildren(makeIcon('chevron'));
      el.foundationList.replaceChildren();
      for (const row of f.entries) {
        const li = document.createElement('li');
        li.appendChild(makeEl('span', 'ledger-tag', row.tag));
        li.appendChild(makeEl('span', '', row.text));
        el.foundationList.appendChild(li);
      }
    }
  }

  function populateFilterControls() {
    el.searchIconSlot.replaceChildren(makeIcon('search', 'ic-sm'));

    el.filterSort.replaceChildren();
    for (const [val, label] of [
      ['tier-desc', 'Sort: Tier High → Low'],
      ['tier-asc', 'Sort: Tier Low → High'],
      ['score-desc', 'Sort: DPS / Score'],
      ['name-asc', 'Sort: Name A–Z'],
    ]) {
      const opt = makeEl('option', '', label);
      opt.value = val;
      el.filterSort.appendChild(opt);
    }

    el.filterTier.replaceChildren();
    const allTierOpt = makeEl('option', '', 'All Tiers');
    allTierOpt.value = '';
    el.filterTier.appendChild(allTierOpt);
    for (const t of state.catalog.tiers) {
      const opt = makeEl('option', '', tierLabel(t.order));
      opt.value = String(t.order);
      el.filterTier.appendChild(opt);
    }

    el.filterSlot.replaceChildren();
    const allSlotOpt = makeEl('option', '', 'All Slots');
    allSlotOpt.value = '';
    el.filterSlot.appendChild(allSlotOpt);
    for (const [k, label] of Object.entries(SLOT_LABELS)) {
      const opt = makeEl('option', '', label);
      opt.value = k;
      el.filterSlot.appendChild(opt);
    }

    el.filterMethod.replaceChildren();
    const allMethodOpt = makeEl('option', '', 'All Sources');
    allMethodOpt.value = '';
    el.filterMethod.appendChild(allMethodOpt);
    for (const [k, label] of Object.entries(METHOD_LABELS)) {
      const opt = makeEl('option', '', label);
      opt.value = k;
      el.filterMethod.appendChild(opt);
    }
  }

  function getFilteredItems() {
    const q = state.filters.q.trim().toLowerCase();
    const items = state.catalog.items.filter((item) => {
      if (state.filters.tier !== '' && String(item.tier) !== state.filters.tier) return false;
      if (state.filters.slot && item.slot !== state.filters.slot) return false;
      if (state.filters.method && item.method !== state.filters.method) return false;
      if (state.filters.v2Only && !state.showcaseById.has(item.id)) return false;
      if (state.filters.clipOnly) {
        const sc = state.showcaseById.get(item.id);
        if (!sc?.entry.clips.length) return false;
      }
      if (q) {
        const hay = [
          item.id,
          item.text[0],
          item.text[1],
          item.text[2],
          (item.passive || []).join(' '),
          item.active || '',
          (item.mats || []).map((m) => (typeof m === 'string' ? m : m.item || '')).join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    items.sort((a, b) => {
      switch (state.filters.sort) {
        case 'tier-asc':
          return a.tier - b.tier || a.text[0].localeCompare(b.text[0]);
        case 'score-desc':
          return (b.score ?? -1) - (a.score ?? -1) || a.text[0].localeCompare(b.text[0]);
        case 'name-asc':
          return a.text[0].localeCompare(b.text[0]);
        case 'tier-desc':
        default:
          return b.tier - a.tier || (b.score ?? -1) - (a.score ?? -1) || a.text[0].localeCompare(b.text[0]);
      }
    });
    return items;
  }

  function renderWikiGrid() {
    const items = getFilteredItems();
    const total = state.catalog.items.length;
    const f = state.filters;
    const activeCount = [f.q.trim(), f.tier, f.slot, f.method, f.v2Only, f.clipOnly].filter(Boolean).length;
    el.wikiCount.textContent =
      `${items.length} of ${total} entries` +
      (activeCount ? ` · ${activeCount} ${activeCount === 1 ? 'filter' : 'filters'} active` : '');
    el.resetFilters.disabled = activeCount === 0 && f.sort === 'tier-desc';

    if (items.length === 0) {
      el.wikiGrid.replaceChildren();
      el.wikiGrid.hidden = true;
      el.wikiEmpty.hidden = false;
      el.emptyReset.disabled = false;
      if (state.filters.clipOnly && !state.recorded.length) {
        el.emptyTitle.textContent = 'No arena clips published yet';
        el.emptyBody.textContent =
          `60 fps MP4 arena clips will appear here once recorded. Reset filters to browse all ${total} catalog entries or view the ${state.showcaseById.size} V2 Featured entries.`;
      } else {
        el.emptyTitle.textContent = 'No matching items';
        el.emptyBody.textContent =
          'Try a shorter search term or reset Tier, Slot, and Source filters.';
      }
      return;
    }

    el.wikiEmpty.hidden = true;
    el.wikiGrid.hidden = false;
    el.wikiGrid.replaceChildren();

    const frag = document.createDocumentFragment();
    for (const item of items) {
      const btn = makeEl('button', `wiki-cell ${tierClass(item.tier)}`);
      btn.type = 'button';
      btn.setAttribute('role', 'listitem');
      btn.dataset.itemId = item.id;

      const well = makeEl('span', 'wiki-well');
      well.appendChild(makeSprite(item, 66, 1, 1));
      btn.appendChild(well);

      const body = makeEl('span', 'wiki-cell-body');
      const top = makeEl('span', 'wiki-cell-top');
      top.appendChild(makeEl('span', 'wiki-cell-name', item.text[0]));

      let rightMetric = '';
      if (item.weapon && item.score !== null) {
        rightMetric = `${formatNumber(item.score)} DPS`;
      } else if (item.gold !== null && item.gold !== undefined) {
        rightMetric = `${formatNumber(item.gold)}g`;
      } else if (item.score !== null) {
        rightMetric = `${formatNumber(item.score)} pts`;
      }
      if (rightMetric) {
        top.appendChild(makeEl('span', 'wiki-cell-val', rightMetric));
      }
      body.appendChild(top);

      const slotShort = item.slot === 'active_accessory' ? 'Active' : SLOT_LABELS[item.slot] || item.slot;
      const methodShort = METHOD_LABELS[item.method] || item.method;
      body.appendChild(makeEl('span', 'wiki-cell-meta', `${shortTier(item.tier)} · ${slotShort} · ${methodShort}`));

      const sc = state.showcaseById.get(item.id);
      if (sc) {
        const tags = makeEl('span', 'wiki-cell-tags');
        tags.appendChild(makeEl('span', 'stamp stamp-v2', 'V2'));
        if (sc.slice.status === 'wip') {
          tags.appendChild(makeEl('span', 'stamp stamp-wip', 'WIP'));
        }
        if (sc.entry.clips.length) {
          tags.appendChild(makeEl('span', 'stamp stamp-mp4', 'MP4'));
        }
        body.appendChild(tags);
      }

      btn.appendChild(body);
      btn.addEventListener('click', () => {
        window.location.hash = `#item/${item.id}`;
      });
      frag.appendChild(btn);
    }
    el.wikiGrid.appendChild(frag);
  }

  function resetAllFilters() {
    state.filters = {
      q: '',
      tier: '',
      slot: '',
      method: '',
      sort: 'tier-desc',
      v2Only: false,
      clipOnly: false,
    };
    el.wikiSearch.value = '';
    el.filterTier.value = '';
    el.filterSlot.value = '';
    el.filterMethod.value = '';
    el.filterSort.value = 'tier-desc';
    el.toggleV2.setAttribute('aria-pressed', 'false');
    el.toggleClip.setAttribute('aria-pressed', 'false');
    renderWikiGrid();
  }

  function appendTableRow(tbody, label, value) {
    const tr = document.createElement('tr');
    tr.appendChild(makeEl('th', '', label));
    tr.appendChild(makeEl('td', '', value));
    tbody.appendChild(tr);
  }

  function makeRecipeChip(targetId, qty) {
    const target = state.itemById.get(targetId);
    if (!target) return null;
    const chip = makeEl('button', `recipe-chip ${tierClass(target.tier)}`);
    chip.type = 'button';
    chip.dataset.navItem = targetId;
    const well = makeEl('span', 'recipe-chip-well');
    well.appendChild(makeSprite(target, 28, 1, 1));
    chip.appendChild(well);
    const label = qty && qty > 1 ? `${target.text[0]} ×${qty}` : target.text[0];
    chip.appendChild(makeEl('span', '', label));
    chip.addEventListener('click', () => {
      window.location.hash = `#item/${targetId}`;
    });
    return chip;
  }

  function openItemDialog(itemId) {
    const item = state.itemById.get(itemId);
    if (!item) {
      showBanner(`Item "${itemId}" was not found in the catalog.`);
      return;
    }

    if (!el.dialog.open) {
      state.lastFocusedEl = document.activeElement;
      state.savedScrollY = window.scrollY;
    }
    state.openItemId = itemId;

    el.dialogId.textContent = item.id;
    for (let t = 0; t <= 10; t++) el.dialog.classList.remove(`tier-${t}`);
    el.dialog.classList.add(tierClass(item.tier));
    el.dialogCopyStatus.textContent = '';
    setButtonIconLabel(el.dialogCopy, 'copy', 'Copy link');
    el.dialogCopy.onclick = () => copyCanonicalLink(`#item/${item.id}`, el.dialogCopy, el.dialogCopyStatus, 'Copy link');
    el.dialogClose.replaceChildren(makeIcon('close'));

    disposePlayersIn(el.dialogBody);
    el.dialogBody.replaceChildren();
    const sc = state.showcaseById.get(item.id);

    // Left main column
    const mainCol = makeEl('div', 'dialog-main');
    const titleBlock = makeEl('div', 'dialog-main-block');
    const h2 = makeEl('h2', 'dialog-item-title', item.text[0]);
    h2.id = 'dialog-title';
    titleBlock.appendChild(h2);
    const rarityLine = makeEl('div', 'dialog-rarity-line');
    rarityLine.appendChild(makeEl('span', 'stamp stamp-tier', tierLabel(item.tier)));
    rarityLine.appendChild(makeEl('span', 'stamp stamp-v2', SLOT_LABELS[item.slot] || item.slot));
    if (item.rarity) rarityLine.appendChild(makeEl('span', 'hl-tag', `${item.rarity} rarity`));
    titleBlock.appendChild(rarityLine);
    mainCol.appendChild(titleBlock);

    if (sc) {
      const mediaBlock = makeEl('div', 'dialog-main-block');
      mediaBlock.appendChild(makeEl('h3', 'dialog-sec-title', 'Showcase Preview'));
      const dialogChip = buildTriggerChip(sc.entry.clips[0]?.trigger || sc.entry.trigger);
      mediaBlock.appendChild(dialogChip);
      mediaBlock.appendChild(
        buildMediaPlate(item, sc.entry, {
          inDialog: true,
          onTake: (clip) => updateTriggerChip(dialogChip, clip.trigger || sc.entry.trigger),
        })
      );
      mainCol.appendChild(mediaBlock);
    }

    if (item.text[1] && item.text[1].trim()) {
      const tipBlock = makeEl('div', 'dialog-main-block');
      tipBlock.appendChild(makeEl('h3', 'dialog-sec-title', 'Tooltip'));
      const tipBox = makeEl('div', 'terraria-tooltip-box');
      const tipP = makeEl('p', 'tooltip-text');
      tipP.appendChild(parseTooltipFragment(item.text[1]));
      tipBox.appendChild(tipP);
      tipBlock.appendChild(tipBox);
      mainCol.appendChild(tipBlock);
    }

    if (item.text[2]) {
      const shiftBlock = makeEl('div', 'dialog-main-block');
      const details = makeEl('details', 'shift-details');
      details.open = true;
      const summary = makeEl('summary', 'shift-summary');
      summary.appendChild(makeEl('kbd', '', 'Shift'));
      summary.appendChild(makeEl('span', '', 'Detailed Notes'));
      const chev = makeEl('span', 'shift-chevron');
      chev.setAttribute('aria-hidden', 'true');
      chev.appendChild(makeIcon('chevron', 'ic-sm'));
      summary.appendChild(chev);
      details.appendChild(summary);
      const body = makeEl('div', 'shift-body');
      const shiftP = makeEl('p', 'tooltip-text');
      shiftP.appendChild(parseTooltipFragment(item.text[2]));
      body.appendChild(shiftP);
      details.appendChild(body);
      shiftBlock.appendChild(details);
      mainCol.appendChild(shiftBlock);
    }

    const partEntries = Object.entries(item.parts || {});
    const mats = item.mats || [];
    if (partEntries.length > 0 || mats.length > 0) {
      const recipeBlock = makeEl('div', 'dialog-main-block');
      recipeBlock.appendChild(makeEl('h3', 'dialog-sec-title', 'Recipe'));
      if (partEntries.length > 0) {
        const grid = makeEl('div', 'recipe-grid');
        for (const [compId, qty] of partEntries) {
          const chip = makeRecipeChip(compId, qty);
          if (chip) grid.appendChild(chip);
        }
        recipeBlock.appendChild(grid);
      }
      if (mats.length > 0) {
        const ul = makeEl('ul', 'mats-list');
        for (const m of mats) {
          if (typeof m === 'string') {
            ul.appendChild(makeEl('li', '', humanizeItemId(m)));
          } else if (m && m.item) {
            ul.appendChild(makeEl('li', '', `${m.count || 1}× ${humanizeItemId(m.item)}`));
          }
        }
        recipeBlock.appendChild(ul);
      }
      mainCol.appendChild(recipeBlock);
    }

    const upgrades = item.upgrades || [];
    if (upgrades.length > 0) {
      const upBlock = makeEl('div', 'dialog-main-block');
      upBlock.appendChild(makeEl('h3', 'dialog-sec-title', item.id === state.catalog.anvil ? 'Choose One Relic' : 'Upgrades Into'));
      const grid = makeEl('div', 'recipe-grid');
      for (const upId of upgrades) {
        const chip = makeRecipeChip(upId, 1);
        if (chip) grid.appendChild(chip);
      }
      upBlock.appendChild(grid);
      mainCol.appendChild(upBlock);
    }

    // Right Infobox ledger
    const aside = makeEl('aside', 'dialog-aside');
    aside.setAttribute('aria-label', 'Item infobox');
    const spritePlate = makeEl('div', 'infobox-sprite-plate');
    const bigSprite = makeSprite(item, 132, 2, 3);
    bigSprite.loading = 'eager';
    spritePlate.appendChild(bigSprite);
    aside.appendChild(spritePlate);

    const table = makeEl('table', 'infobox-table');
    const tbody = document.createElement('tbody');
    appendTableRow(tbody, 'Tier', tierLabel(item.tier));
    appendTableRow(tbody, 'Slot', SLOT_LABELS[item.slot] || item.slot);
    appendTableRow(tbody, 'Rarity', item.rarity || '—');
    appendTableRow(tbody, 'Source', METHOD_LABELS[item.method] || item.method);
    if (item.gold !== null && item.gold !== undefined) {
      appendTableRow(tbody, 'Value', `${formatNumber(item.gold)} gold`);
    }
    if (item.station) {
      appendTableRow(tbody, 'Station', humanizeStation(item.station));
    }
    if (sc) {
      appendTableRow(tbody, 'Slice', sc.slice.code + (sc.slice.status === 'wip' ? ' (WIP)' : ''));
      appendTableRow(tbody, 'Clip', sc.entry.clips.length ? 'MP4 Ready' : 'Pending');
    }
    table.appendChild(tbody);
    aside.appendChild(table);

    if (item.weapon) {
      aside.appendChild(makeEl('div', 'infobox-subhead', 'Weapon Stats'));
      const wt = makeEl('table', 'infobox-table');
      const wtb = document.createElement('tbody');
      if (item.score !== null) appendTableRow(wtb, 'Base DPS', formatNumber(item.score));
      for (const [k, label] of Object.entries(WEAPON_LABELS)) {
        if (item.weapon[k] !== undefined && item.weapon[k] !== null) {
          appendTableRow(wtb, label, String(item.weapon[k]));
        }
      }
      wt.appendChild(wtb);
      aside.appendChild(wt);
    }

    const statEntries = Object.entries(item.stats || {}).filter(([, v]) => Number(v) !== 0);
    if (statEntries.length > 0) {
      aside.appendChild(makeEl('div', 'infobox-subhead', 'Bonus Stats'));
      const st = makeEl('table', 'infobox-table');
      const stb = document.createElement('tbody');
      for (const [k, v] of statEntries) {
        appendTableRow(stb, STAT_LABELS[k] || k, `+${formatNumber(v)}`);
      }
      st.appendChild(stb);
      aside.appendChild(st);
    }

    el.dialogBody.appendChild(mainCol);
    el.dialogBody.appendChild(aside);

    if (!el.dialog.open) {
      el.dialog.showModal();
    }
    setDialogOpen(true);
    el.dialog.scrollTop = 0;
  }

  function teardownDialog() {
    disposePlayersIn(el.dialogBody);
    if (el.dialog.open) el.dialog.close();
    setDialogOpen(false);
  }

  function closeItemDialog(updateHash = true) {
    teardownDialog();
    state.openItemId = null;
    if (updateHash && window.location.hash.startsWith('#item/')) {
      const target = `#${state.activeTab}`;
      history.replaceState(null, '', target);
    }
    window.scrollTo({ top: state.savedScrollY, behavior: 'auto' });
    if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
      state.lastFocusedEl.focus({ preventScroll: true });
    }
  }

  function showBanner(msg) {
    el.stateBanner.textContent = msg;
    el.stateBanner.hidden = false;
  }

  function hideBanner() {
    el.stateBanner.hidden = true;
    el.stateBanner.textContent = '';
  }

  function setTab(tab) {
    state.activeTab = tab;
    for (const link of document.querySelectorAll('.nav-tab')) {
      const active = link.dataset.tab === tab;
      document.getElementById(`view-${link.dataset.tab}`).hidden = !active;
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    syncAllPlayers();
  }

  function applyRoute() {
    hideBanner();
    const raw = window.location.hash || '#devlog';

    if (raw.startsWith('#item/')) {
      const id = decodeURIComponent(raw.slice('#item/'.length));
      setTab(state.activeTab);
      openItemDialog(id);
      return;
    }

    if (el.dialog.open) {
      teardownDialog();
      state.openItemId = null;
    }

    if (raw === '#animations' || raw.startsWith('#animations/')) {
      setTab('animations');
      const id = raw.slice('#animations/'.length);
      if (id) el.animationForm.reset();
      renderAnimations();
      const target = id && document.getElementById(`animation-${id}`);
      if (target) target.scrollIntoView();
      else {
        window.scrollTo(0, 0);
        if (id) showBanner('No recording is available for this item.');
      }
      return;
    }

    if (raw === '#wiki') {
      setTab('wiki');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    setTab('devlog');
    if (raw.startsWith('#release/')) {
      const sliceId = decodeURIComponent(raw.slice('#release/'.length));
      const sec = document.getElementById(`slice-${sliceId}`);
      if (sec) {
        window.requestAnimationFrame(() => {
          sec.scrollIntoView({ behavior: 'auto', block: 'start' });
        });
      } else {
        showBanner(`Release slice "${sliceId}" was not found.`);
      }
      return;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function wireEvents() {
    window.addEventListener('hashchange', applyRoute);
    el.animationForm.addEventListener('change', renderAnimations);
    document.getElementById('animation-reset').addEventListener('click', () => {
      el.animationForm.reset();
      renderAnimations();
    });
    for (const button of document.querySelectorAll('[data-scene-group="global"] .seg-btn')) {
      button.addEventListener('click', () => setGlobalScene(button.dataset.scene));
    }

    document.addEventListener('keydown', (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t = ev.target;
      const isField = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (isField) return;
      const key = ev.key.toLowerCase();
      if (key === 'd') {
        setGlobalScene('day');
      } else if (key === 'n') {
        setGlobalScene('night');
      } else if (ev.key === '/') {
        ev.preventDefault();
        if (el.dialog.open) closeItemDialog(true);
        if (state.activeTab !== 'wiki') window.location.hash = '#wiki';
        window.requestAnimationFrame(() => el.wikiSearch.focus());
      } else if (ev.key === ' ' && t.tagName !== 'BUTTON' && t.tagName !== 'A' && t.tagName !== 'SUMMARY') {
        let targetPlayer = null;
        if (state.dialogOpen) {
          for (const pl of state.players) {
            if (pl.inDialog) {
              targetPlayer = pl;
              break;
            }
          }
        } else if (state.lastActivePlayer && state.players.has(state.lastActivePlayer) && state.lastActivePlayer.near) {
          targetPlayer = state.lastActivePlayer;
        } else {
          let bestRatio = 0;
          for (const pl of state.players) {
            if (!pl.inDialog && pl.ratio > bestRatio && !pl.wrap.closest('[hidden]')) {
              bestRatio = pl.ratio;
              targetPlayer = pl;
            }
          }
        }
        if (targetPlayer && typeof targetPlayer.togglePlay === 'function') {
          ev.preventDefault();
          targetPlayer.togglePlay();
        }
      }
    });

    el.wikiSearch.addEventListener('input', () => {
      state.filters.q = el.wikiSearch.value;
      renderWikiGrid();
    });
    el.filterTier.addEventListener('change', () => {
      state.filters.tier = el.filterTier.value;
      renderWikiGrid();
    });
    el.filterSlot.addEventListener('change', () => {
      state.filters.slot = el.filterSlot.value;
      renderWikiGrid();
    });
    el.filterMethod.addEventListener('change', () => {
      state.filters.method = el.filterMethod.value;
      renderWikiGrid();
    });
    el.filterSort.addEventListener('change', () => {
      state.filters.sort = el.filterSort.value;
      renderWikiGrid();
    });
    el.toggleV2.addEventListener('click', () => {
      state.filters.v2Only = !state.filters.v2Only;
      el.toggleV2.setAttribute('aria-pressed', String(state.filters.v2Only));
      renderWikiGrid();
    });
    el.toggleClip.addEventListener('click', () => {
      state.filters.clipOnly = !state.filters.clipOnly;
      el.toggleClip.setAttribute('aria-pressed', String(state.filters.clipOnly));
      renderWikiGrid();
    });
    el.resetFilters.addEventListener('click', resetAllFilters);
    el.emptyReset.addEventListener('click', resetAllFilters);

    el.dialogClose.addEventListener('click', () => closeItemDialog(true));
    el.dialog.addEventListener('cancel', (ev) => {
      ev.preventDefault();
      closeItemDialog(true);
    });
    el.dialog.addEventListener('click', (ev) => {
      if (ev.target === el.dialog) {
        closeItemDialog(true);
      }
    });
  }

  async function init() {
    try {
      const [metaRes, catalogRes, showcaseRes] = await Promise.all([
        fetch('./data/meta.json'),
        fetch('./data/catalog.json'),
        fetch('./data/showcase.json'),
      ]);
      if (!metaRes.ok || !catalogRes.ok || !showcaseRes.ok) {
        throw new Error('Failed to load site data JSON');
      }
      const [meta, catalog, showcase] = await Promise.all([
        metaRes.json(),
        catalogRes.json(),
        showcaseRes.json(),
      ]);

      state.meta = meta;
      state.catalog = catalog;
      state.showcase = showcase;

      for (const item of catalog.items) {
        state.itemById.set(item.id, item);
      }
      for (const sl of showcase.slices) {
        el.animationForm.elements.slice.add(new Option(sl.code, sl.id));
        for (const entry of sl.items) {
          entry.clips ??= entry.media?.mp4 ? [entry.media] : [];
          for (const clip of entry.clips) {
            // Accept legacy flat v2 clips by wrapping them as a Day or Night variant.
            if (!clip.variants) clip.variants = { night: clip };
            if (clip.variants.day) state.hasDay = true;
            if (clip.variants.night) state.hasNight = true;
          }
          if (entry.clips.length) state.recorded.push(entry);
          state.showcaseById.set(entry.id, { slice: sl, entry });
        }
      }

      el.footerLegal.textContent = meta.legalLine;
      el.footerMeta.textContent = `${meta.displayName} v${meta.version} · ${meta.totalItems} items + Prismatic Anvil · Synced ${meta.syncDate}`;

      const defaultScene = SCENES.includes(showcase.mediaStandard?.defaultScene)
        ? showcase.mediaStandard.defaultScene
        : 'day';
      state.scene = (state.hasDay || state.hasNight) && readStoredScene() ? readStoredScene() : defaultScene;
      for (const button of document.querySelectorAll('[data-scene-group="global"] .seg-btn')) {
        button.setAttribute('aria-pressed', String(button.dataset.scene === state.scene));
      }
      if (el.devlogSceneNote) {
        const fps = showcase.mediaStandard?.fps || 60;
        const lighting = showcase.mediaStandard?.fancyLighting || 'ON';
        el.devlogSceneNote.textContent = `Default: ${SCENE_LABELS[state.scene]} · ${fps} fps Fancy Lighting ${lighting}`;
      }
      setupVideoObservers();

      renderMetaAndHero();
      renderSlices();
      populateFilterControls();
      renderWikiGrid();
      wireEvents();
      applyRoute();
    } catch (err) {
      showBanner(`Unable to load League of Terraria data: ${err.message}`);
    }
  }

  init();
})();
