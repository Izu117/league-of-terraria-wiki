(() => {
  'use strict';

  // XML namespace identifier for createElementNS (an identifier, never fetched).
  const SVG_NS = ['http:', '', 'www.w3.org', '2000', 'svg'].join('/');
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
    soon: 'Not in the mod yet',
    tbd: 'Coming later',
    legacy: 'Legacy',
  };

  const CLASS_LABELS = {
    SummonMeleeSpeed: 'Summon (Whip)',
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
    magicPenFlat: 'Magic Pen',
    magicPenPct: 'Magic Pen %',
    armorPenPct: 'Armor Pen %',
    lifeStealPct: 'Lifesteal %',
    healShieldPowerPct: 'Heal & Shield %',
    tenacityPct: 'Tenacity %',
    allDamagePct: 'All Damage %',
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
    activeTab: 'home',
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
    ledgerVersion: document.getElementById('ledger-version'),
    ledgerDate: document.getElementById('ledger-date'),
    ledgerItems: document.getElementById('ledger-items'),
    ledgerClips: document.getElementById('ledger-clips'),
    specimenTray: document.getElementById('specimen-tray'),
    trayCaption: document.getElementById('tray-caption'),
    trayBrowseLink: document.getElementById('tray-browse-link'),
    heroTitle: document.getElementById('hero-title'),
    heroSummary: document.getElementById('hero-summary'),
    heroJumps: document.getElementById('hero-jumps'),
    devlogSceneNote: document.getElementById('devlog-scene-note'),
    devlogSlices: document.getElementById('devlog-slices'),
    flagshipWrap: document.getElementById('devlog-hero'),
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
    wikiTableWrap: document.getElementById('wiki-table-wrap'),
    animationStandard: document.getElementById('animation-standard'),
    footerLegal: document.getElementById('footer-legal'),
    footerMeta: document.getElementById('footer-meta'),
    dialog: document.getElementById('item-dialog'),
    dialogId: document.getElementById('dialog-id'),
    dialogCopy: document.getElementById('dialog-copy'),
    dialogClose: document.getElementById('dialog-close'),
    dialogPrev: document.getElementById('dialog-prev'),
    dialogNext: document.getElementById('dialog-next'),
    dialogPlace: document.getElementById('dialog-place'),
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
      'arrow-left': ['M15 6l-6 6 6 6'],
      'arrow-right': ['M9 6l6 6-6 6'],
      play: ['M7 5l11 7-11 7z'],
      pause: ['M8 5h3v14H8z', 'M14 5h3v14h-3z'],
      copy: ['M9 9h10v11H9z', 'M5 15V4h10'],
      check: ['M5 12l5 5 9-10'],
      external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5H5V6h5'],
      expand: ['M4 9V4h5', 'M15 4h5v5', 'M20 15v5h-5', 'M9 20H4v-5'],
      search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-4.2-4.2'],
      close: ['M6 6l12 12', 'M18 6L6 18'],
      chevron: ['M6 9l6 6 6-6'],
      alert: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17h0.01'],
      sun: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2v3', 'M12 19v3', 'M4.93 4.93l2.12 2.12', 'M16.95 16.95l2.12 2.12', 'M2 12h3', 'M19 12h3', 'M4.93 19.07l2.12-2.12', 'M16.95 7.05l2.12-2.12'],
      anvil: ['M3 6h18v3h-6l-1 3v3h3v3H7v-3h3v-3L9 9H3z'],
      ore: ['M3 16l3-7h15l-3 7z', 'M3 16v3h15v-3', 'M18 16l3-7'],
      gem: ['M7 4h10l4 6-9 11-9-11z', 'M3 10h18', 'M9 4l3 6 3-6'],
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

  function makeSlot(item, size, tierNum) {
    const sizes = { sm: [36, 'slot'], md: [44, 'slot slot-md'], lg: [56, 'slot slot-lg'], xl: [96, 'slot slot-xl'] };
    const [box, cls] = sizes[size] || sizes.sm;
    const slot = makeEl('span', `${cls} ${tierClass(tierNum ?? item.tier)}`);
    slot.appendChild(makeSprite(item, box - 8, 1, size === 'xl' ? 3 : 2));
    return slot;
  }

  function classLabel(item) {
    const dc = item.weapon?.damageClass;
    if (dc) return CLASS_LABELS[dc] || dc;
    return SLOT_LABELS[item.slot] || item.slot;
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

  const STATION_NAMES = { Anvils: 'Iron or Lead Anvil', TinkerersWorkbench: "Tinkerer's Workbench" };

  function humanizeStation(raw) {
    if (!raw) return '';
    if (STATION_NAMES[raw]) return STATION_NAMES[raw];
    return raw.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  }

  function formatNumber(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return 'n/a';
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function tierLabel(tierNum) {
    const t = state.catalog?.tiers?.find((entry) => entry.order === tierNum);
    if (!t) return `Tier ${tierNum}`;
    const clean = t.id.replace(/^T\d+_/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
    return `T${tierNum} · ${clean}`;
  }

  /* Players read the name; the internal code only stays in links. */
  function releaseName(slice) {
    return (slice.title || slice.code || slice.id).replace(/^V\d+-S\w+\s+[—·]\s+/, '');
  }

  function parseTooltipFragment(raw) {
    const frag = document.createDocumentFragment();
    if (!raw) return frag;
    // The game tooltip is hard-wrapped; let a sentence reflow to the reader's screen.
    raw = raw.replace(/\n(?=[a-z])/g, ' ');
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

  /* Effects are part of the site: always on, for every visitor (Owner decision, 2026-12-25). */
  const motionOn = () => true;

  let motionRun = 0;

  /* Devlog opening: heading, flagship, then the weapon slots arrive in one short beat. */
  function playIntro() {
    if (!motionOn() || state.activeTab !== 'devlog' || el.dialog.open) return;
    const spring = 'cubic-bezier(0.16, 1, 0.3, 1)';
    const enter = (node, delay, from, duration = 620) => {
      node?.animate([{ opacity: 0, ...from }, { opacity: 1, translate: '0 0', scale: '1' }],
        { duration, delay, easing: spring, fill: 'backwards' });
    };
    const view = document.getElementById('view-devlog');
    view.querySelectorAll('.biome-text > *').forEach((node, i) => enter(node, i * 70, { translate: '-40px 0' }));
    enter(el.flagshipWrap.querySelector('.entry-head'), 180, { translate: '0 24px' });
    enter(el.flagshipWrap.querySelector('.entry-main > :not(.entry-head)'), 240, { scale: '0.94', translate: '0 30px' }, 800);
    enter(el.flagshipWrap.querySelector('.entry-copy'), 340, { translate: '48px 0' });
    el.specimenTray.querySelectorAll('.specimen-cell').forEach((node, i) => enter(node, 420 + i * 60, { translate: '0 -28px', scale: '0.6' }, 480));
  }

  /* The weapon's own brightest sprite colours, so every T10 opens in its own light. */
  function spriteColors(img) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 24;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, 24, 24);
      const data = ctx.getImageData(0, 0, 24, 24).data;
      const buckets = new Map();
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = data.subarray(i, i + 4);
        const max = Math.max(r, g, b);
        const spread = max - Math.min(r, g, b);
        if (a < 200 || max < 130 || spread < 60) continue;
        const key = `${r >> 5},${g >> 5},${b >> 5}`;
        const hit = buckets.get(key) || { n: 0, color: `rgb(${r} ${g} ${b})` };
        hit.n++;
        buckets.set(key, hit);
      }
      return [...buckets.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((hit) => hit.color);
    } catch {
      return [];
    }
  }

  /* Pixel embers from the icon when a T10 weapon opens. Removed as soon as they fade. */
  function emberBurst(head) {
    const slot = head.querySelector('.slot');
    const img = slot?.querySelector('img');
    if (!img) return;
    img.decode().catch(() => {}).then(() => {
      if (!slot.isConnected || !motionOn()) return;
      const colors = spriteColors(img);
      if (!colors.length) colors.push('var(--rarity)');
      const layer = makeEl('span', 'ember-layer');
      layer.setAttribute('aria-hidden', 'true');
      layer.style.left = `${slot.offsetLeft + slot.offsetWidth / 2}px`;
      layer.style.top = `${slot.offsetTop + slot.offsetHeight / 2}px`;
      const ring = makeEl('i', 'ember-ring');
      ring.style.borderColor = colors[0];
      layer.appendChild(ring);
      const runs = [ring.animate([{ opacity: 1, scale: '0.3' }, { opacity: 0, scale: '3.4' }],
        { duration: 700, delay: 380, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' })];
      const count = finePointer.matches ? 44 : 24;
      for (let i = 0; i < count; i++) {
        const ember = makeEl('i', 'ember');
        const size = 6 + (i % 3) * 3;
        ember.style.width = ember.style.height = `${size}px`;
        ember.style.backgroundColor = ember.style.color = colors[i % colors.length];
        layer.appendChild(ember);
        const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.13;
        const reach = 70 + ((i * 37) % 150);
        const x = Math.cos(angle) * reach;
        const y = Math.sin(angle) * reach * 0.7;
        runs.push(ember.animate([
          { opacity: 1, translate: '0 0' },
          { opacity: 1, translate: `${x}px ${y}px`, offset: 0.55 },
          { opacity: 0, translate: `${x * 1.15}px ${y - 50}px` },
        ], { duration: 900 + (i % 7) * 90, delay: 380 + (i % 4) * 40, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'both' }));
      }
      head.appendChild(layer);
      Promise.allSettled(runs.map((run) => run.finished)).then(() => layer.remove());
    });
  }

  /* Runs a DOM update inside a view transition when the browser and the visitor allow it. */
  let inMotionUpdate = false;

  function withMotion(kind, update, names = []) {
    // A transition started inside another one would cancel it: just apply the change.
    if (inMotionUpdate || !motionOn() || !document.startViewTransition) {
      update();
      return;
    }
    const root = document.documentElement;
    root.dataset.vt = kind;
    const run = ++motionRun;
    const [before, after] = names;
    const first = before && before();
    if (first) first.style.viewTransitionName = 'item-slot';
    let second = null;
    const transition = document.startViewTransition(() => {
      if (first) first.style.viewTransitionName = '';
      inMotionUpdate = true;
      try { update(); } finally { inMotionUpdate = false; }
      second = after && after();
      if (second) second.style.viewTransitionName = 'item-slot';
    });
    const clear = () => {
      if (second) second.style.viewTransitionName = '';
      if (run === motionRun) delete root.dataset.vt;
    };
    transition.ready.catch(() => {});
    transition.finished.then(clear, clear);
  }

  /* The list slot the dialog grew out of, so it can shrink back into the same place. */
  let clickedSlot = null;
  let clickedItem = null;
  function rememberSlot(ev) {
    if (!ev.target.closest || el.dialog.contains(ev.target) || comments.ui?.drawer.contains(ev.target)) return;
    const host = ev.target.closest('.wiki-row, .specimen-cell, .chest-cell, article');
    clickedSlot = host ? host.querySelector('.slot') || (host.matches('.specimen-cell') ? host : null) : null;
    clickedItem = null;
  }

  const dialogSlot = () => el.dialogBody.querySelector('.dialog-head .slot');
  function listSlot() {
    if (!clickedSlot || !clickedSlot.isConnected) return null;
    if (clickedItem && state.openItemId && clickedItem !== state.openItemId) return null;
    return clickedSlot;
  }

  function routeWithMotion() {
    const raw = window.location.hash || '#home';
    if (raw.startsWith('#item/')) {
      if (el.dialog.open) withMotion('swap', applyRoute);
      else withMotion('open', applyRoute, [listSlot, dialogSlot]);
      return;
    }
    if (el.dialog.open) {
      withMotion('close', applyRoute, [dialogSlot, listSlot]);
      return;
    }
    const tab = raw.startsWith('#animations') ? 'animations' : raw === '#wiki' ? 'wiki' : raw === '#home' ? 'home' : raw.startsWith('#roadmap') ? 'roadmap' : raw.startsWith('#lore') ? 'lore' : 'devlog';
    if (tab === state.activeTab) applyRoute();
    else {
      if (tab === 'home' || state.activeTab === 'home') {
        withMotion(tab === 'home' ? 'exit' : 'enter', applyRoute);
        return;
      }
      const order = ['devlog', 'animations', 'wiki', 'roadmap', 'lore'];
      document.documentElement.dataset.vtDir = order.indexOf(tab) < order.indexOf(state.activeTab) ? 'back' : 'forward';
      withMotion('tab', applyRoute);
    }
  }

  /* The host drops a clip from its cache after ten minutes, and the next visitor waits seconds for it.
     Asking for two bytes makes it fetch the whole file again, so do that before anyone presses play. */
  const WARM_MS = 9 * 60 * 1000;
  const warmed = new Map();
  function warmClip(src) {
    if (!src || Date.now() - (warmed.get(src) || -WARM_MS) < WARM_MS) return;
    warmed.set(src, Date.now());
    fetch(src, { headers: { Range: 'bytes=0-1' }, cache: 'no-store', priority: 'low' })
      .then((res) => (res.status === 206 ? res.arrayBuffer() : res.body?.cancel()))
      .catch(() => {});
  }

  function canAutoplay() {
    if (!motionOn()) return false;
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
    for (const story of stories) story.sync();
  }

  function setDialogOpen(open) {
    state.dialogOpen = open;
    window.LoTRoadmap.rest(open);
    syncAllPlayers();
  }

  /* Day and Night change the page with the footage, not only the footage. */
  function applyTheme(scene) {
    const night = scene === 'night';
    document.documentElement.dataset.theme = night ? 'dark' : 'light';
    document.getElementById('sky-switch')?.setAttribute('aria-checked', String(night));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#0e0e0f' : '#eef3fb');
  }

  function setGlobalScene(scene, persist = true) {
    if (!SCENES.includes(scene)) return;
    state.scene = scene;
    if (persist) storeScene(scene);
    applyTheme(scene);
    if (el.devlogSceneNote) {
      const fps = state.showcase?.mediaStandard?.fps || 60;
      const lighting = state.showcase?.mediaStandard?.fancyLighting || 'ON';
      el.devlogSceneNote.textContent = `${SCENE_LABELS[scene]} · ${fps} fps · Fancy Lighting ${lighting}`;
    }
    for (const player of state.players) player.setScene(scene);
    refreshTiles();
    for (const story of stories) story.setScene();
  }

  /* ---------------------------------------------------------------------
   * Trigger callout chip
   * ------------------------------------------------------------------- */
  function triggerParts(trigger) {
    if (!trigger) return null;
    if (typeof trigger === 'string') return { key: trigger, label: '' };
    return { key: trigger.key || '', label: trigger.label || '' };
  }

  /* Terraria's own item sprites: class emblems, Stopwatch, Feral Claws. The mouse is drawn to match. */
  const ICON_SIZES = { lmb: [24, 32], rmb: [24, 32], clock: [28, 32], speed: [22, 24], melee: [28, 28], ranged: [28, 28], magic: [28, 28], summon: [28, 28] };

  function pixelIcon(name) {
    const img = document.createElement('img');
    img.src = `./assets/icons/${name}.png`;
    [img.width, img.height] = ICON_SIZES[name];
    img.alt = '';
    img.className = `pixel-art px px-${name}`;
    return img;
  }

  /* "LMB + RMB" or "8s" with the matching icon in front of each word. */
  function keyNodes(text) {
    const frag = document.createDocumentFragment();
    for (const part of String(text).split(/(LMB|RMB|\b\d+(?:\.\d+)?s\b)/)) {
      if (!part) continue;
      const icon = part === 'LMB' ? 'lmb' : part === 'RMB' ? 'rmb' : /^\d+(?:\.\d+)?s$/.test(part) ? 'clock' : '';
      if (!icon) { frag.appendChild(document.createTextNode(part)); continue; }
      const key = makeEl('span', 'key-icon');
      key.append(pixelIcon(icon), document.createTextNode(part));
      frag.appendChild(key);
    }
    return frag;
  }

  const DAMAGE_KINDS = { Melee: 'melee', Ranged: 'ranged', Magic: 'magic', Summon: 'summon', SummonMeleeSpeed: 'summon' };
  const damageKind = (item) => DAMAGE_KINDS[item.weapon?.damageClass] || 'melee';

  /* The speed words Terraria itself uses for a use time. */
  function speedWord(useTime) {
    const steps = [[8, 'Insanely fast'], [20, 'Very fast'], [25, 'Fast'], [30, 'Average'], [35, 'Slow'], [45, 'Very slow'], [55, 'Extremely slow']];
    return steps.find(([limit]) => useTime <= limit)?.[1] || 'Snail';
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
    const key = makeEl('span', 'trigger-key');
    key.appendChild(keyNodes(parts.key));
    chip.appendChild(key);
    if (parts.label) {
      const label = makeEl('span', 'trigger-label');
      label.appendChild(keyNodes(parts.label));
      chip.appendChild(label);
    }
  }

  /* A clip does not jump from its last frame to its first: it rests on the
   * ending, fades out, and starts the next pass. */
  const END_REST_MS = 1400;
  function softLoop(video, canPlay, onRest = null) {
    video.loop = false;
    let timer = 0;
    const release = () => {
      window.clearTimeout(timer);
      delete video.dataset.holding;
      video.classList.remove('is-rewinding');
    };
    video.addEventListener('ended', () => {
      release();
      video.dataset.holding = '1';
      timer = window.setTimeout(() => {
        video.classList.add('is-rewinding');
        timer = window.setTimeout(() => {
          delete video.dataset.holding;
          if (onRest) {
            onRest();
            return;
          }
          video.currentTime = 0;
          if (canPlay()) video.play().catch(() => {});
          video.classList.remove('is-rewinding');
        }, 260);
      }, END_REST_MS);
    });
    video.addEventListener('play', release);
    video.addEventListener('emptied', release);
    video.addEventListener('seeking', () => { if (video.currentTime > 0) release(); });
  }

  /* A pickaxe digs over a clip that is still on its way. It waits a moment first, so a clip that
   * starts at once never flashes it. `busy` reads the video itself; every media event asks again. */
  const DIG_WAIT_MS = 350;
  const digArt = new Image(); // fetched ahead (2 KB), so the pickaxe never arrives after its own words
  function buildDig(host, busy) {
    if (!digArt.src) digArt.src = './assets/load/dig.webp';
    const dig = makeEl('div', 'dig');
    dig.setAttribute('role', 'status');
    dig.hidden = true;
    host.appendChild(dig);
    let timer = 0;
    const check = () => {
      if (!busy()) {
        window.clearTimeout(timer);
        timer = 0;
        dig.hidden = true;
        dig.replaceChildren();
      } else if (!timer) {
        timer = window.setTimeout(() => {
          if (!busy()) { check(); return; }
          dig.append(makeEl('i', 'dig-art'), makeEl('span', '', 'Loading video'));
          dig.hidden = false;
        }, DIG_WAIT_MS);
      }
    };
    const watch = (video) => {
      for (const type of ['loadstart', 'loadeddata', 'canplay', 'playing', 'play', 'pause', 'waiting', 'seeking', 'seeked', 'ended', 'emptied', 'error']) video.addEventListener(type, check);
    };
    return { check, watch };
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

  /* Title cards built by tools/build_covers.py: item id and the colour of its play button. */
  const COVERS = {
    asol_stormdragon_crown: '#8aa7fc',
    yorick_maiden: '#d38ac5',
    thresh_death_sentence: '#ee8153',
    azir_sand_soldiers: '#65c3b4',
    darius_wolf_axe: '#da5a72',
    vayne_project_crossbow: '#a78af2',
    jinx_pow_pow_kuro: '#ee78b4',
    annie_tibbers: '#ee7453',
    hexbolt_companion: '#73c5ee',
    reality_fracture: '#bb7cee',
    zzrot_portal: '#a76fee',
    rapid_firecannon: '#eeb26e',
    kraken_slayer: '#65bebb',
    terminus: '#e7cc88',
    reapers_toll: '#73d6c3',
    detonation_orb: '#e57ce0',
    everfrost: '#8accfa',
    ludens_echo: '#8aa7fc',
    malignance: '#ee698a',
    rylais_crystal_scepter: '#8ad3f5',
    lost_chapter: '#73ccd6',
    amplifying_tome: '#eea56e',
    yi_project_blade: '#f2a24a',
    sundered_sky: '#7cc9f8',
    infinity_edge: '#e7be6d',
    ultra_hydra: '#fa8a58',
    blade_of_the_ruined_king: '#6bccbd',
    ravenous_hydra: '#e76e74',
    titanic_hydra: '#daaa7a',
    divine_sunderer: '#7cbef5',
    aatrox_darkin_blade: '#e7616d',
    jhin_whisper: '#e78a96',
    yasuo_steel_tempest: '#7cadee',
    black_hole_gauntlet: '#b874ee',
    sunfire_aegis: '#fcb866',
    hollow_radiance: '#c57cee',
    void_immolation: '#e06df5',
    unending_despair: '#61c9bb',
    frozen_heart: '#8bd3fc',
    heartsteel: '#e77481',
    galeforce: '#6bd6be',
    prowlers_claw: '#d67cee',
  };
  const coverPath = (id, layer) => `./assets/covers/${id}-${layer}.webp`;

  /* What stands in for a clip until someone asks to play it. */
  /* The rebuilt champions have a cast that moves, exported as animated images. */
  const MOVING_COVERS = new Set(['darius_wolf_axe', 'yorick_maiden', 'thresh_death_sentence', 'azir_sand_soldiers', 'vayne_project_crossbow', 'yi_project_blade', 'asol_stormdragon_crown', 'jinx_pow_pow_kuro']);

  function buildCover(item, title, art) {
    const cover = makeEl('button', art ? 'cover has-art' : 'cover');
    cover.type = 'button';
    cover.setAttribute('aria-label', `Play clip: ${title}`);
    const layer = (name, src) => {
      const img = document.createElement('img');
      img.className = `cover-${name}`;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = '';
      if (src) img.src = src;
      cover.appendChild(img);
      return img;
    };
    const base = layer(art ? 'bg' : 'poster', art ? coverPath(item.id, 'bg') : '');
    if (art) {
      cover.style.setProperty('--cover', COVERS[item.id]);
      const moving = MOVING_COVERS.has(item.id) && motionOn() && !state.reducedMotion.matches ? '-move' : '';
      layer('fx', coverPath(item.id, `fx${moving}`));
      layer('hero', coverPath(item.id, `hero${moving}`));
      // Asol's beam and gate are painted smooth; drawn as hard pixels its thin lightning drops out.
      if (item.id === 'asol_stormdragon_crown') cover.querySelectorAll('img').forEach((img, n) => { if (n) img.style.imageRendering = 'auto'; });
      const long = title.length > 20 || title.split(/\s+/).some((word) => word.length > 9);
      cover.appendChild(makeEl('span', `cover-title${long ? ' is-long' : ''}`, title));
      cover.addEventListener('pointermove', (ev) => {
        if (!finePointer.matches) return;
        const box = cover.getBoundingClientRect();
        cover.style.setProperty('--mx', ((ev.clientX - box.left) / box.width - 0.5).toFixed(3));
        cover.style.setProperty('--my', ((ev.clientY - box.top) / box.height - 0.5).toFixed(3));
      }, { passive: true });
      cover.addEventListener('pointerleave', () => {
        cover.style.setProperty('--mx', 0);
        cover.style.setProperty('--my', 0);
      });
    }
    cover.appendChild(makeEl('span', 'cover-play'));
    return { cover, base };
  }

  function createPlayer(wrap, frame, item, entry, opts) {
    const clips = entry.clips;
    const p = {
      wrap,
      inDialog: Boolean(opts.inDialog),
      clipIndex: 0,
      scene: state.scene,
      rate: 1,
      autoLoop: Boolean(opts.autoLoop),
      wantPlay: Boolean(opts.autostart),
      started: Boolean(opts.autostart),
      scrubbing: false,
      near: !state.mountObserver || Boolean(opts.inDialog && !opts.autoLoop),
      ratio: !state.playObserver || (opts.inDialog && !opts.autoLoop) ? 1 : 0,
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

    const status = makeEl('p', 'media-status');
    status.setAttribute('aria-live', 'polite');
    frame.appendChild(status);

    const controls = makeEl('div', 'media-controls');
    const playBtn = makeEl('button', 'btn btn-primary media-play-btn');
    playBtn.type = 'button';
    playBtn.dataset.role = 'video-play';
    const scrub = document.createElement('input');
    scrub.type = 'range';
    scrub.className = 'media-scrub';
    scrub.min = '0';
    scrub.step = '1';
    scrub.value = '0';
    scrub.setAttribute('aria-label', 'Scrub frames');
    const timeText = makeEl('span', 'media-time meta-num');
    const timeCur = makeEl('span', 'media-time-cur');
    const timeTot = makeEl('span', 'media-time-total');
    timeText.append(timeCur, timeTot);
    controls.append(playBtn, scrub, timeText);

    const takesRow = makeSeg('Choose clip', 'media-takes');
    const takeButtons = clips.map((clip, i) => {
      const button = makeSegButton(clip.label, i === 0);
      button.title = clip.label;
      takesRow.appendChild(button);
      return button;
    });
    if (clips.length > 1) {
      takesRow.classList.add('media-takes-row');
      wrap.appendChild(takesRow);
    }

    const stepSeg = makeSeg('Frame step', 'media-step');
    const stepBack = makeSegButton('−1f', false);
    stepBack.setAttribute('aria-label', 'Step back one frame');
    stepBack.title = 'Step back one frame ([)';
    const stepFwd = makeSegButton('+1f', false);
    stepFwd.setAttribute('aria-label', 'Step forward one frame');
    stepFwd.title = 'Step forward one frame (])';
    stepSeg.append(stepBack, stepFwd);
    const speedBtn = makeEl('button', 'btn btn-secondary media-speed-btn');
    speedBtn.type = 'button';
    const openLink = makeEl('a', 'btn btn-ghost media-link');
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.title = 'Open MP4 in a new tab';
    openLink.appendChild(makeEl('span', 'media-link-label', 'Open MP4'));
    openLink.appendChild(makeIcon('external', 'ic-sm'));
    const fullBtn = makeEl('button', 'btn btn-secondary media-full-btn');
    fullBtn.type = 'button';
    fullBtn.title = 'Full screen';
    fullBtn.setAttribute('aria-label', 'Full screen');
    fullBtn.appendChild(makeIcon('expand', 'ic-sm'));
    fullBtn.addEventListener('click', () => {
      // iPhone Safari only allows the video itself to go full screen.
      if (frame.requestFullscreen) frame.requestFullscreen().catch(() => {});
      else if (p.layer && p.layer.video.webkitEnterFullscreen) p.layer.video.webkitEnterFullscreen();
    });
    controls.append(stepSeg, speedBtn, fullBtn, openLink);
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
      if (ok && layer === p.layer && p.started) liftCover();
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
      if (layer === p.layer) scrub.style.removeProperty('--loaded');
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

    const dig = buildDig(frame, () => {
      const video = p.layer?.video;
      if (!video || !p.started || p.broken || !p.layer.url || video.ended) return false;
      return Boolean(p.staging) || video.readyState < (p.wantPlay ? 3 : 2);
    });

    /* A thin line under the scrubber: how much of the clip is here. It leaves once all of it is. */
    function showLoaded() {
      const { buffered, duration, currentTime } = p.layer.video;
      let end = 0;
      for (let i = 0; i < buffered.length; i++) if (buffered.start(i) <= currentTime + 0.1) end = Math.max(end, buffered.end(i));
      const share = duration > 0 ? end / duration : 0;
      scrub.style.setProperty('--loaded', share > 0.985 ? '0%' : `${(share * 100).toFixed(1)}%`);
    }

    function makeLayer(staging) {
      const video = document.createElement('video');
      video.className = staging ? 'media-video is-staging' : 'media-video';
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.preload = 'none';
      video.disablePictureInPicture = true;
      video.setAttribute('muted', '');
      video.setAttribute('playsinline', '');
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
      dig.watch(video);
      video.addEventListener('progress', () => { if (layer === p.layer) showLoaded(); });
      video.addEventListener('canplaythrough', () => { if (layer === p.layer) showLoaded(); });
      softLoop(video, () => layer === p.layer && p.wantPlay && p.ratio >= 0.35 && !p.scrubbing, () => { if (layer === p.layer) p.rest(); });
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
      setPoster(layer.video, variant());
      liftCover();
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

    const hasArt = Boolean(COVERS[item.id]) && !opts.autoLoop;
    const { cover, base: coverBase } = buildCover(item, opts.title || item.text[0], hasArt);
    cover.classList.toggle('is-open', p.started);
    cover.tabIndex = p.started ? -1 : 0;
    frame.insertBefore(cover, fallback);
    const paintCover = () => {
      if (!hasArt && variant().poster) coverBase.src = relPath(variant().poster);
    };

    function liftCover() {
      cover.classList.remove('is-waiting');
      cover.classList.add('is-open');
    }

    /* Open the card into the clip. One clip plays at a time. */
    function begin() {
      if (p.started) return;
      p.started = true;
      // The card stays up, with the pickaxe over it, until the clip has a first frame to show.
      if (p.layer.ready) liftCover();
      else cover.classList.add('is-waiting');
      cover.tabIndex = -1;
      if (document.activeElement === cover) playBtn.focus({ preventScroll: true });
      for (const other of state.players) if (other !== p) other.rest();
    }

    /* Back to the card, from the first frame. */
    p.rest = () => {
      if (!p.started) return;
      p.started = false;
      p.wantPlay = false;
      p.savedTime = 0;
      cover.classList.remove('is-open', 'is-waiting');
      cover.tabIndex = 0;
      p.sync();
      p.savedTime = 0;
      syncTime();
    };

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

    function setTimeText(t, v) {
      timeCur.textContent = formatTimecode(t);
      timeTot.textContent = ` / ${formatTimecode(v.durationSec)}`;
    }

    function syncTime() {
      if (p.scrubbing) return;
      const v = variant();
      const t = p.layer.ready ? p.layer.video.currentTime : p.savedTime;
      const n = currentFrame();
      scrub.value = String(n);
      scrub.setAttribute('aria-valuetext', `Frame ${n + 1} of ${variantFrames(v)}`);
      setTimeText(t, v);
    }

    function renderTimeline() {
      const v = variant();
      scrub.max = String(Math.max(0, variantFrames(v) - 1));
      syncTime();
    }

    function renderSceneUI() {
      if (p.sceneError) status.textContent = p.sceneError;
      else if (p.scene === 'day' && !clip().variants.day) status.textContent = 'Night clip only';
      else if (p.scene === 'night' && !clip().variants.night) status.textContent = 'Day clip only';
      else status.textContent = '';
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
        playBtn.replaceChildren(makeIcon(playing ? 'pause' : 'play', 'ic-sm'), makeEl('span', 'media-play-label', playing ? 'Pause' : 'Play'));
        playBtn.setAttribute('aria-label', playing ? 'Pause clip' : 'Play clip');
      }
      for (const control of [playBtn, stepBack, stepFwd, scrub]) control.disabled = p.broken;
      speedBtn.textContent = `${p.rate}×`;
      speedBtn.setAttribute('aria-label', `Playback speed ${p.rate}×. Click to change.`);
      speedBtn.title = 'Playback speed';
    }

    /* ---- Lifecycle ---- */
    function mount() {
      const layer = p.layer;
      if (layer.url || p.broken) return;
      const v = variant();
      layer.scene = resolvedScene();
      if (cover.classList.contains('is-open')) setPoster(layer.video, v); // under a closed card it would only slow the clip down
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
      // Leaving the screen returns to the card; a player that has not been seen yet is still arriving.
      if (p.near) p.seen = true;
      if (p.near && !p.started) warmClip(relPath(variant().mp4));
      if (p.started && p.seen && !p.near) {
        p.rest();
        return;
      }
      if (p.started && !suspended && !wrap.closest('[hidden]')) mount();
      else unmount();
      const layer = p.layer;
      if (layer.url) {
        const shouldPlay = p.ratio >= 0.35 && p.wantPlay && !p.scrubbing && !p.broken;
        if (shouldPlay) {
          if (layer.video.paused && !layer.video.dataset.holding) playVideo(layer.video);
        } else {
          layer.video.pause();
          p.staging?.video.pause();
        }
      }
      updateControls();
      dig.check();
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
      begin();
      forgetBlobUrl(relPath(variant().mp4));
      p.broken = false;
      hideFallback();
      p.wantPlay = motionOn();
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
        begin();
        if (!p.wantPlay || video.paused || video.ended) {
          p.savedTime = 0;
          if (p.layer.ready) video.currentTime = 0;
          p.wantPlay = motionOn();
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
        begin();
        p.wantPlay = motionOn();
        p.ratio = Math.max(p.ratio, 0.35);
      }
      const layer = p.layer;
      const v = variant();
      layer.scene = resolvedScene();
      setPoster(layer.video, v);
      renderTakeUI();
      paintCover();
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
      if (p.started) liftCover();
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
      paintCover();
      renderTakeUI();
      if (toV === fromV) return;
      p.savedTime = mapTime(p.layer.ready ? p.layer.video.currentTime : p.savedTime, fromV, toV);
      if (!p.layer.url) {
        p.broken = false;
        hideFallback();
        if (p.started) setPoster(p.layer.video, toV); // a closed card shows its cover; mount() sets the poster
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
      setTimeText(t, v);
      scrub.value = String(frame);
      scrub.setAttribute('aria-valuetext', `Frame ${frame + 1} of ${variantFrames(v)}`);
    }

    function togglePlay() {
      delete p.layer.video.dataset.holding;
      state.lastActivePlayer = p;
      begin();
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
      begin();
      p.wantPlay = false;
      p.scrubbing = false;
      p.sync();
      seekFrame(currentFrame() + delta);
    }

    takeButtons.forEach((button, i) => button.addEventListener('click', () => selectClip(i, true)));
    speedBtn.addEventListener('click', () => {
      p.rate = SPEEDS[(SPEEDS.indexOf(p.rate) + 1) % SPEEDS.length];
      for (const layer of [p.layer, p.staging]) {
        if (!layer) continue;
        layer.video.defaultPlaybackRate = p.rate;
        layer.video.playbackRate = p.rate;
      }
      updateControls();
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
      begin();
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
    paintCover();
    renderTakeUI();
    updateControls();
    state.players.add(p);
    state.playerByEl.set(wrap, p);
    if ((!p.inDialog || p.autoLoop) && state.mountObserver) {
      state.mountObserver.observe(wrap);
      state.playObserver.observe(wrap);
    }
    if (p.near) window.queueMicrotask(p.sync);
  }

  function tallyCounts() {
    const clipCount = state.recorded.reduce((sum, entry) => sum + entry.clips.length, 0);
    const stations = Math.max(0, state.meta.catalogCount - state.meta.totalItems);
    return { animated: state.recorded.length, clipCount, stations };
  }

  function renderMetaAndHero() {
    const { meta, showcase, catalog } = state;
    const { animated, clipCount, stations } = tallyCounts();
    document.getElementById('nav-animations-count').textContent = String(animated);
    el.navWikiCount.textContent = String(catalog.items.length);
    el.ledgerVersion.textContent = `v${meta.version}`;
    el.ledgerDate.textContent = `Updated ${meta.syncDate}`;
    el.ledgerDate.setAttribute('datetime', meta.syncDate);
    el.ledgerItems.textContent = `${meta.totalItems} items + ${stations} station`;
    el.ledgerClips.textContent = `${animated} animated items (${clipCount} clips)`;


    el.heroTitle.textContent = showcase.hero.title;
    el.heroSummary.textContent = showcase.hero.summary;
    el.trayCaption.textContent = showcase.hero.caption || 'Featured weapons';

    const heroAnim = document.getElementById('hero-animations-link');
    heroAnim.replaceChildren(makeEl('span', '', `Watch all ${clipCount} animations`), makeIcon('arrow', 'ic-sm'));
    const heroWiki = document.getElementById('hero-wiki-link');
    heroWiki.replaceChildren(makeEl('span', '', `Browse all ${catalog.items.length} wiki entries`), makeIcon('arrow', 'ic-sm'));

    // Featured weapons: one row of matte Terraria item slots
    el.specimenTray.replaceChildren();
    for (const id of showcase.hero.specimens || []) {
      const item = state.itemById.get(id);
      if (!item) continue;
      const cell = makeEl('a', `specimen-cell ${tierClass(item.tier)}`);
      cell.href = `./#item/${id}`;
      cell.setAttribute('aria-label', `Inspect ${item.text[0]} (${shortTier(item.tier)})`);
      cell.title = `${item.text[0]} · ${shortTier(item.tier)}`;
      cell.appendChild(makeSprite(item, 44, 1, 2));
      cell.appendChild(makeEl('span', 'specimen-tick meta-num', shortTier(item.tier)));
      el.specimenTray.appendChild(cell);
    }

    // Release index: one row per release, newest first
    el.heroJumps.replaceChildren();
    for (const sl of showcase.slices) {
      const a = makeEl('a', 'jump-row');
      a.href = `./#release/${sl.id}`;
      a.appendChild(makeEl('span', 'jump-label', releaseName(sl)));
      a.appendChild(
        makeEl('span', 'jump-meta meta-num', `${sl.items.length} ${sl.items.length === 1 ? 'entry' : 'entries'}`)
      );
      if (sl.status === 'wip') a.appendChild(makeEl('span', 'stamp stamp-wip', 'WIP'));
      el.heroJumps.appendChild(a);
    }
  }

  function renderRoadmap() {
    window.LoTRoadmap.init(state.showcase.roadmap, {
      item: (id) => state.itemById.get(id),
      // Still layers only: four moving cards at once cost more than they show, and the clip follows anyway.
      cover: (id) => {
        if (COVERS[id]) return ['bg', 'fx', 'hero'].map((layer) => coverPath(id, layer));
        // No drawn cover yet: a frame of its own footage stands in.
        const entry = state.showcaseById.get(id)?.entry;
        return entry?.clips?.length ? [relPath(sceneVariant(entry).poster)] : [];
      },
      clip: (id, asked) => {
        const entry = state.showcaseById.get(id)?.entry;
        if (!entry?.clips?.length || !(asked || canAutoplay())) return '';
        /* The roadmap opens on the Darius card by itself, so it gets a six-second cut of that film (same pixels, a third of the bytes). */
        return relPath(sceneVariant(entry).mp4).replace(/(darius_wolf_axe-wolf-king)-(day|night)-v5\.mp4$/, '$1-loop-$2-v5.mp4');
      },
      warm: warmClip,
    });
  }

  function normalizeName(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '');
  }

  // "Detonation Orb: Solar-Void Supernova" -> "Solar-Void Supernova" once the item name is already in the header.
  /* A card has room for a short attack name; longer notes stay in the text and the item is named instead. */
  function coverTitle(entry, item) {
    const subtitle = subtitleFor(entry, item);
    return subtitle && subtitle.length <= 24 ? subtitle : item.text[0].split(': ').pop();
  }

  function subtitleFor(entry, item) {
    const headline = entry.headline || '';
    const idx = headline.indexOf(': ');
    if (idx > 0) {
      const left = normalizeName(headline.slice(0, idx));
      const name = normalizeName(item.text[0]);
      if (left && (name.includes(left) || left.includes(name))) return headline.slice(idx + 2);
    }
    return headline;
  }

  function buildEntryHead(item, flagship) {
    const head = makeEl('div', 'entry-head');
    head.appendChild(makeSlot(item, flagship ? 'lg' : 'sm'));
    const text = makeEl('div', 'entry-head-text');
    const name = makeEl(flagship ? 'h2' : 'h3', 'entry-heading');
    const link = makeEl('a', 'entry-name', item.text[0]);
    link.href = `./#item/${item.id}`;
    link.title = `Open ${item.text[0]} in the wiki`;
    name.appendChild(link);
    text.appendChild(name);
    text.appendChild(makeEl('span', 'stamp stamp-tier', shortTier(item.tier)));
    text.appendChild(makeEl('span', 'entry-class', classLabel(item)));
    head.appendChild(text);
    return head;
  }

  function buildEntry(entry, idx, gallery, isWip = false, flagship = false) {
    const item = state.itemById.get(entry.id);
    if (!item) return document.createDocumentFragment();

    const cls = `hl-row${flagship ? ' is-flagship' : ''}${COVERS[entry.id] && !gallery && coverTitle(entry, item) === subtitleFor(entry, item) ? ' has-cover' : ''} ${tierClass(item.tier)}`;
    const article = makeEl('article', cls);
    article.dataset.itemId = entry.id;
    article.id = gallery ? `animation-${entry.id}` : `entry-${entry.id}`;

    const triggerChip = buildTriggerChip(entry.trigger);
    const main = makeEl('div', 'entry-main');
    main.appendChild(buildEntryHead(item, flagship));
    main.appendChild(
      buildMediaPlate(item, entry, {
        wide: flagship,
        autostart: gallery,
        title: coverTitle(entry, item),
        onTake: (clip) => updateTriggerChip(triggerChip, clip.trigger || entry.trigger),
      })
    );
    article.appendChild(main);
    updateTriggerChip(triggerChip, entry.clips[0]?.trigger || entry.trigger);

    const copyCol = makeEl('div', 'entry-copy');
    const metaBits = [];
    if (isWip) metaBits.push('Work in progress');
    if (item.method === 'soon') metaBits.push('Not in the mod yet');
    if (gallery) metaBits.push(`Updated ${entry.updatedAt}`, entry.version.toUpperCase());
    if (!flagship || gallery) copyCol.appendChild(makeEl('p', 'entry-headline', subtitleFor(entry, item)));
    else copyCol.appendChild(makeEl('h3', 'entry-headline', subtitleFor(entry, item)));
    if (metaBits.length) copyCol.appendChild(makeEl('p', 'entry-meta meta-num', metaBits.join(' · ')));
    copyCol.appendChild(triggerChip);

    if (!gallery) {
      if (entry.highlights) copyCol.appendChild(buildHighlights(entry));
      else {
        const bullets = makeEl('ul', 'hl-bullets');
        for (const b of entry.bullets || []) bullets.appendChild(makeEl('li', '', b));
        copyCol.appendChild(bullets);
      }
      copyCol.appendChild(buildFacts(item));
    }

    const actions = makeEl('div', 'hl-actions');
    if (!gallery && entry.story) actions.appendChild(buildStoryButton(article, item, entry));
    const openBtn = makeEl('a', 'btn btn-secondary');
    openBtn.href = `./#item/${entry.id}`;
    openBtn.appendChild(makeEl('span', '', 'Open in Wiki'));
    openBtn.appendChild(makeIcon('arrow', 'ic-sm'));
    actions.appendChild(openBtn);

    const copyBtn = makeEl('button', 'btn btn-ghost');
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
    if (!gallery && entry.update) article.appendChild(buildUpdate(entry.update));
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
      return (b.finishedAt || b.updatedAt).localeCompare(a.finishedAt || a.updatedAt);
    });
    // Tiles are kept and re-ordered, then each one slides from where it was.
    const before = new Map([...el.animationList.children].map((node) => [node, node.getBoundingClientRect()]));
    stopPreview();
    el.animationList.replaceChildren(...entries.map((entry) => {
      if (!tiles.has(entry.id)) tiles.set(entry.id, buildTile(entry));
      return tiles.get(entry.id);
    }));
    if (before.size) {
      for (const node of el.animationList.children) {
        const from = before.get(node);
        const to = node.getBoundingClientRect();
        if (to.top > window.innerHeight && (!from || from.top > window.innerHeight)) continue;
        node.animate(from
          ? [{ translate: `${from.left - to.left}px ${from.top - to.top}px` }, { translate: '0 0' }]
          : [{ opacity: 0, scale: '0.9' }, { opacity: 1, scale: '1' }],
        { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      }
    }
    const shownClips = entries.reduce((sum, entry) => sum + entry.clips.length, 0);
    const { animated, clipCount } = tallyCounts();
    document.getElementById('animation-count').textContent = activeFilters
      ? `${entries.length} of ${animated} animated items (${shownClips} clips) · ${activeFilters} ${activeFilters === 1 ? 'filter' : 'filters'} active`
      : `${animated} animated items (${clipCount} clips)`;
    const std = state.showcase.mediaStandard || {};
    el.animationStandard.textContent =
      `Recorded in the ${std.stage || 'Arena'} at ${std.fps || 60} fps with Fancy Lighting ${std.fancyLighting || 'ON'}, no HUD. ` +
      `Day and Night follow the toggle in the header${finePointer.matches ? ' (D / N)' : ''}.`;
    const empty = document.getElementById('animation-empty');
    empty.hidden = entries.length > 0;
    if (state.recorded.length) {
      empty.querySelector('h2').textContent = 'No matching recordings';
      empty.querySelector('p').textContent = 'Reset the filters to see every recorded item.';
    }
  }

  /* ---------------------------------------------------------------------
   * Story chapter: one weapon told by scrolling. The text moves, the stage
   * stays, and the footage changes to whatever the current step explains.
   * ------------------------------------------------------------------- */
  const stories = new Set();

  function buildStory(root, item, entry, close) {
    const beats = [
      { key: entry.trigger, title: entry.story, text: entry.bullets.join(' '), variants: entry.clips[0].variants },
      ...entry.mechanics.map((part) => ({
        key: part.trigger, title: part.name, text: part.text, note: part.note, meter: part.meter,
        variants: part.stage || part.clip.variants, square: Boolean(part.stage),
      })),
    ];

    const back = makeEl('button', 'btn btn-secondary story-close', 'Close');
    back.type = 'button';
    back.addEventListener('click', close);

    const stage = makeEl('div', 'story-stage');
    const screen = makeEl('div', 'story-screen');
    const videos = beats.map((beat, i) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'none';
      video.setAttribute('aria-label', `${beat.title}: arena footage`);
      if (beat.square) video.classList.add('is-square');
      if (beat.meter?.type !== 'timer') softLoop(video, () => i === active && onScreen && !held && !state.dialogOpen);
      screen.appendChild(video);
      return video;
    });
    const dig = buildDig(screen, () => {
      const video = videos[active];
      return onScreen && !video.paused && !video.ended && video.readyState < 3;
    });
    videos.forEach(dig.watch);
    const toggle = makeEl('button', 'btn btn-secondary story-toggle', 'Pause');
    toggle.type = 'button';
    const rail = makeEl('div', 'story-rail');
    rail.setAttribute('aria-hidden', 'true');
    const ticks = beats.map(() => rail.appendChild(makeEl('i')));
    const bar = makeEl('div', 'story-bar');
    bar.append(toggle, back);
    stage.append(screen, rail, bar);

    const list = makeEl('ol', 'story-steps');
    const steps = beats.map((beat, i) => {
      const step = makeEl('li', 'story-step');
      step.appendChild(buildTriggerChip(beat.key));
      step.appendChild(makeEl('h3', 'story-step-title', beat.title));
      step.appendChild(makeEl('p', 'story-step-text', beat.text));
      if (beat.note) step.appendChild(makeEl('p', 'mech-note', beat.note));
      if (beat.meter?.at) {
        // One mark per hit, lit at the second it lands in the footage.
        const row = makeEl('div', beat.meter.type === 'links' ? 'story-chain' : 'story-pips');
        row.setAttribute('aria-hidden', 'true');
        const marks = beat.meter.at.map(() => row.appendChild(makeEl('i')));
        videos[i].addEventListener('timeupdate', () => {
          marks.forEach((mark, n) => mark.classList.toggle('is-lit', videos[i].currentTime >= beat.meter.at[n]));
        });
        step.appendChild(row);
      } else if (beat.meter?.type === 'timer') {
        const timer = makeEl('div', 'story-timer');
        timer.setAttribute('aria-hidden', 'true');
        timer.appendChild(makeEl('i'));
        step.appendChild(timer);
      }
      return list.appendChild(step);
    });
    const open = makeEl('a', 'btn btn-primary', 'Open in Wiki');
    open.href = `./#item/${item.id}`;
    steps[steps.length - 1].appendChild(open);

    const body = makeEl('div', 'story-body');
    body.append(list, stage);
    root.replaceChildren(body);
    root.classList.add(tierClass(item.tier));

    let active = 0;
    let onScreen = false;
    let held = !canAutoplay();
    const variantOf = (i) => beats[i].variants[state.scene] || Object.values(beats[i].variants)[0];
    const load = (i) => {
      const video = videos[i];
      const next = video && variantOf(i);
      if (!next || video.dataset.src === next.mp4) return;
      video.dataset.src = next.mp4;
      video.poster = next.poster;
      video.src = next.mp4;
    };
    // The clip on stage has the line to itself: the next one starts only once this one runs,
    // and one left behind before it could play stops loading.
    const loadStage = () => {
      videos.forEach((video, i) => {
        if (i === active || !video.dataset.src || video.readyState >= 3) return;
        delete video.dataset.src;
        video.removeAttribute('src');
        video.load();
      });
      load(active);
      if (videos[active].readyState >= 4) load(active + 1);
    };
    videos.forEach((video, i) => video.addEventListener('canplaythrough', () => { if (i === active && onScreen) load(i + 1); }));
    const sync = () => {
      const run = onScreen && !held && !state.dialogOpen && !document.hidden;
      videos.forEach((video, i) => {
        if (i !== active || !run) video.pause();
        else if (!video.ended) video.play().catch(() => {});
      });
      const done = videos[active].ended && active === beats.length - 1;
      toggle.textContent = done ? 'Replay' : held ? 'Play' : 'Pause';
      dig.check();
    };
    const show = (i) => {
      active = i;
      if (onScreen) loadStage();
      videos.forEach((video, n) => video.classList.toggle('is-live', n === i));
      steps.forEach((step, n) => step.classList.toggle('is-active', n === i));
      ticks.forEach((tick, n) => tick.classList.toggle('is-done', n <= i));
      if (videos[i].readyState) videos[i].currentTime = 0;
      sync();
    };
    toggle.addEventListener('click', () => {
      const video = videos[active];
      if (video.ended) { held = false; video.currentTime = 0; video.play().catch(() => {}); }
      else held = !held;
      sync();
    });
    videos[videos.length - 1].addEventListener('ended', sync);
    videos[videos.length - 1].addEventListener('playing', sync);
    document.addEventListener('visibilitychange', sync);
    show(0);
    load(0);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((records) => {
        onScreen = records[records.length - 1].isIntersecting;
        if (onScreen) { root.classList.add('seen'); loadStage(); }
        sync();
      }, { rootMargin: '0px 0px -15% 0px' }).observe(root);
      // A step takes over when it crosses the reading line (lower on phones, where the stage sits on top).
      let spy = null;
      const watch = () => {
        spy?.disconnect();
        const margin = window.matchMedia('(max-width: 720px)').matches ? '-66% 0px -33% 0px' : '-52% 0px -47% 0px';
        spy = new IntersectionObserver((records) => {
          for (const record of records) if (record.isIntersecting) show(steps.indexOf(record.target));
        }, { rootMargin: margin });
        steps.forEach((step) => spy.observe(step));
      };
      window.matchMedia('(max-width: 720px)').addEventListener('change', watch);
      watch();
    } else {
      onScreen = true;
      root.classList.add('seen');
      load(0);
    }

    const story = {
      sync,
      setScene() { if (onScreen) loadStage(); sync(); },
    };
    stories.add(story);
    return story;
  }

  /* Devlog rows play in a short order when they scroll in: name, footage, then each line. */
  let rowObserver = null;
  function watchRow(article) {
    if (!('IntersectionObserver' in window)) return;
    rowObserver ||= new IntersectionObserver((records) => {
      for (const record of records) {
        if (!record.isIntersecting) continue;
        record.target.classList.add('seen');
        rowObserver.unobserve(record.target);
      }
    }, { rootMargin: '0px 0px -12% 0px' });
    article.classList.add('reveal');
    rowObserver.observe(article);
  }

  /* "How it works": the article's footage grows into the stage, and shrinks back on close. */
  let openStory = null;
  function buildStoryButton(article, item, entry) {
    const button = makeEl('button', 'btn btn-primary story-open', 'How it works');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    let panel = null;
    let story = null;
    const plate = () => article.querySelector('.media-frame');
    const screen = () => panel.querySelector('.story-screen');
    const fold = () => {
      panel.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      openStory = null;
    };
    const close = () => {
      withMotion('story', () => {
        fold();
        article.scrollIntoView({ block: 'center', behavior: 'instant' });
        story.sync();
      }, [screen, plate]);
      button.focus({ preventScroll: true });
    };
    const open = () => {
      if (!panel) {
        panel = makeEl('section', 'story');
        panel.id = `story-${entry.id}`;
        panel.setAttribute('aria-label', 'How this weapon works, step by step');
        panel.hidden = true;
        article.after(panel);
        story = buildStory(panel, item, entry, close);
      }
      withMotion('story', () => {
        openStory?.(); // one chapter at a time
        openStory = fold;
        panel.hidden = false;
        panel.classList.add('seen');
        button.setAttribute('aria-expanded', 'true');
        panel.scrollIntoView({ block: 'start', behavior: 'instant' });
        panel.querySelector('.story-close').focus({ preventScroll: true });
        for (const player of state.players) player.rest(); // the article's own clip gives way
      }, [plate, screen]);
    };
    button.addEventListener('click', () => (panel && !panel.hidden ? close() : open()));
    return button;
  }

  /* What a reader scans for first: the few things to remember, then the numbers. */
  function buildHighlights(entry) {
    const list = makeEl('ul', 'hl-keys');
    for (const row of entry.highlights) {
      const li = makeEl('li');
      const key = makeEl('span', 'trigger-key');
      key.appendChild(keyNodes(row.key));
      li.append(key, makeEl('span', '', row.text));
      list.appendChild(li);
    }
    return list;
  }

  // A dated note under an entry: what changed, with stills from the new version.
  function buildUpdate(update) {
    const box = makeEl('section', 'entry-update');
    const text = makeEl('div', 'entry-update-text');
    text.appendChild(makeEl('p', 'entry-update-date meta-num', update.date));
    text.appendChild(makeEl('h3', '', update.title));
    text.appendChild(makeEl('p', 'entry-update-note', update.note));
    const list = makeEl('ul', 'hl-bullets');
    for (const point of update.points) list.appendChild(makeEl('li', '', point));
    text.appendChild(list);
    const shots = makeEl('div', 'entry-update-shots');
    for (const shot of update.shots) {
      const img = makeEl('img');
      img.loading = 'lazy';
      img.width = shot.width;
      img.height = shot.height;
      img.alt = shot.alt;
      img.src = relPath(shot.src);
      shots.appendChild(img);
    }
    box.append(text, shots);
    return box;
  }

  function buildFacts(item) {
    const facts = makeEl('dl', 'hl-facts');
    const add = (label, value, icon, cls = '') => {
      if (!value) return;
      const pair = makeEl('div', cls);
      const dd = makeEl('dd', 'meta-num');
      dd.append(icon, document.createTextNode(String(value)));
      pair.append(makeEl('dt', '', label), dd);
      facts.appendChild(pair);
    };
    const { baseDamage, useTime } = item.weapon || {};
    if (baseDamage) add(`${damageKind(item).replace(/^./, (c) => c.toUpperCase())} damage`, baseDamage, pixelIcon(damageKind(item)), `is-${damageKind(item)}`);
    if (useTime) add(speedWord(useTime), useTime, pixelIcon('speed'), 'is-speed');
    if (item.station) {
      const img = document.createElement('img');
      img.src = `./assets/stations/${item.station}.png`;
      img.alt = '';
      img.className = 'pixel-art station-art';
      img.loading = 'lazy';
      add('Crafted at', humanizeStation(item.station), img);
    }
    if (item.method === 'tbd') add('How to get it', METHOD_LABELS.tbd, '');
    return facts;
  }

  /* ---------------------------------------------------------------------
   * Animations: a wall of posters and one stage. A tile previews on hover
   * with a single shared video; choosing it opens the full player above.
   * ------------------------------------------------------------------- */
  const tiles = new Map();
  let stageId = '';
  let previewVideo = null;
  let previewTimer = 0;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const sceneVariant = (entry) => entry.clips[0].variants[state.scene] || Object.values(entry.clips[0].variants)[0];

  function stopPreview() {
    window.clearTimeout(previewTimer);
    if (!previewVideo) return;
    previewVideo.pause();
    previewVideo.remove();
  }

  function startPreview(tile) {
    stopPreview();
    previewTimer = window.setTimeout(() => {
      const entry = state.showcaseById.get(tile.dataset.itemId)?.entry;
      if (!entry) return;
      if (!previewVideo) {
        previewVideo = document.createElement('video');
        previewVideo.muted = true;
        previewVideo.loop = true;
        previewVideo.playsInline = true;
        previewVideo.setAttribute('aria-hidden', 'true');
      }
      previewVideo.src = relPath(sceneVariant(entry).mp4);
      tile.querySelector('.tile-media').appendChild(previewVideo);
      previewVideo.play().catch(() => {});
    }, 120);
  }

  const tileWatcher = 'IntersectionObserver' in window && new IntersectionObserver((records) => {
    for (const { isIntersecting, target } of records) {
      const entry = isIntersecting && state.showcaseById.get(target.dataset.itemId)?.entry;
      if (entry) warmClip(relPath(sceneVariant(entry).mp4));
    }
  });

  function buildTile(entry) {
    const item = state.itemById.get(entry.id);
    const tile = makeEl('a', `anim-tile ${tierClass(item.tier)}`);
    tile.href = `./#animations/${entry.id}`;
    tile.id = `tile-${entry.id}`;
    tile.dataset.itemId = entry.id;
    const media = makeEl('span', 'tile-media');
    const poster = document.createElement('img');
    poster.loading = 'lazy';
    poster.decoding = 'async';
    poster.alt = '';
    poster.src = COVERS[entry.id] ? coverPath(entry.id, 'flat') : relPath(sceneVariant(entry).poster);
    media.appendChild(poster);
    const caption = makeEl('span', 'tile-caption');
    caption.append(makeSlot(item, 'md'), makeEl('span', 'tile-name', item.text[0]), makeEl('span', 'stamp stamp-tier', shortTier(item.tier)));
    tile.append(media, caption);
    tile.addEventListener('pointerenter', () => { if (finePointer.matches) startPreview(tile); });
    tile.addEventListener('pointerleave', stopPreview);
    if (tileWatcher && finePointer.matches) tileWatcher.observe(tile);
    tile.addEventListener('focus', () => startPreview(tile));
    tile.addEventListener('blur', stopPreview);
    return tile;
  }

  function refreshTiles() {
    stopPreview();
    for (const [id, tile] of tiles) {
      if (!COVERS[id]) tile.querySelector('img').src = relPath(sceneVariant(state.showcaseById.get(id).entry).poster);
    }
  }

  function closeStage() {
    if (!stageId) return;
    const stage = document.getElementById('animation-stage');
    const tile = tiles.get(stageId);
    stageId = '';
    withMotion('story', () => {
      disposePlayersIn(stage);
      stage.replaceChildren();
      stage.hidden = true;
      tile?.classList.remove('is-open');
      tile?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }, [() => stage.querySelector('.media-frame'), () => tile?.querySelector('.tile-media')]);
  }

  function openStage(id) {
    if (id === stageId) return;
    const found = state.showcaseById.get(id);
    if (!found?.entry.clips.length) {
      closeStage();
      showBanner('No recording is available for this item.');
      return;
    }
    const stage = document.getElementById('animation-stage');
    const tile = tiles.get(id);
    stopPreview();
    tiles.get(stageId)?.classList.remove('is-open');
    stageId = id;
    withMotion('story', () => {
      disposePlayersIn(stage);
      const back = makeEl('a', 'btn btn-secondary stage-close', 'Close');
      back.href = './#animations';
      stage.replaceChildren(back, buildEntry(found.entry, 0, true));
      stage.hidden = false;
      tile?.classList.add('is-open');
      stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    }, [() => tile?.querySelector('.tile-media'), () => stage.querySelector('.media-frame')]);
  }

  function renderSlices() {
    disposePlayersIn(el.devlogSlices);
    disposePlayersIn(el.flagshipWrap);
    el.devlogSlices.replaceChildren();
    el.flagshipWrap.replaceChildren();

    renderRoadmap();

    // The flagship is the first recorded wide entry (else first recorded entry) of the newest slice.
    let flagshipEntry = null;
    for (const sl of state.showcase.slices) {
      const recorded = sl.items.filter((entry) => entry.clips.length);
      flagshipEntry = recorded.find((entry) => entry.wide) || recorded[0] || null;
      if (flagshipEntry) break;
    }
    if (flagshipEntry) {
      const owner = state.showcaseById.get(flagshipEntry.id);
      el.flagshipWrap.appendChild(buildEntry(flagshipEntry, 0, false, owner.slice.status === 'wip', true));
    }
    el.flagshipWrap.hidden = !flagshipEntry;

    state.showcase.slices.forEach((sl, sliceIdx) => {
      const section = makeEl('section', sliceIdx % 2 ? 'slice-section is-alt' : 'slice-section');
      section.id = `slice-${sl.id}`;
      section.setAttribute('aria-labelledby', `heading-${sl.id}`);

      const headerWrap = makeEl('div', 'wrap');
      const head = makeEl('div', 'slice-head');
      const titleGroup = makeEl('div', 'slice-title-group');
      const h2 = makeEl('h2', '', releaseName(sl));
      h2.id = `heading-${sl.id}`;
      h2.tabIndex = -1;
      titleGroup.appendChild(h2);

      const isWip = sl.status === 'wip';
      if (isWip) titleGroup.appendChild(makeEl('span', 'stamp stamp-wip', 'WIP'));
      head.appendChild(titleGroup);
      head.appendChild(
        makeEl('span', 'slice-count meta-num', `${sl.items.length} ${sl.items.length === 1 ? 'entry' : 'entries'}`)
      );
      headerWrap.appendChild(head);
      headerWrap.appendChild(makeEl('p', 'slice-summary', sl.summary));
      section.appendChild(headerWrap);

      const listWrap = makeEl('div', 'wrap hl-list');
      sl.items.forEach((entry, idx) => {
        if (entry === flagshipEntry) return;
        const row = listWrap.appendChild(buildEntry(entry, idx, false, isWip));
        if (row.classList) watchRow(row);
      });

      section.appendChild(listWrap);
      el.devlogSlices.appendChild(section);
    });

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
      if (!state.catalog.items.some((item) => item.method === k)) continue;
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

  function keyStatText(item) {
    if (item.weapon) {
      const w = item.weapon;
      const bits = [];
      if (w.baseDamage !== undefined && w.baseDamage !== null) bits.push(`${formatNumber(w.baseDamage)} dmg`);
      if (w.useTime !== undefined && w.useTime !== null) bits.push(`${formatNumber(w.useTime)} use`);
      return bits.join(' · ');
    }
    const stats = Object.entries(item.stats || {}).filter(([, v]) => Number(v) !== 0);
    if (stats.length) {
      return stats
        .slice(0, 2)
        .map(([k, v]) => `+${formatNumber(v)} ${STAT_LABELS[k] || k}`)
        .join(' · ');
    }
    if (item.slot === 'relic') return 'Crafting station';
    const firstLine = (item.text[1] || '')
      .replace(/\[c\/[0-9A-Fa-f]{6}:([^\]]*)\]/g, '$1')
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line && line !== item.text[0]);
    return firstLine || 'Passive effect';
  }

  const wikiRows = new Map();

  /* One floating tooltip card for the whole table, on devices with a real pointer. */
  function setupQuickCard() {
    const card = makeEl('div', 'qcard');
    card.setAttribute('aria-hidden', 'true');
    card.hidden = true;
    document.body.appendChild(card);
    let id = '';
    let timer = 0;
    let x = 0;
    let y = 0;
    let frame = 0;
    const place = () => {
      frame = 0;
      const { offsetWidth: w, offsetHeight: h } = card;
      const left = x + 22 + w > window.innerWidth - 8 ? x - w - 18 : x + 22;
      const top = Math.max(8, Math.min(y - 20, window.innerHeight - h - 8));
      card.style.translate = `${Math.max(8, left)}px ${top}px`;
    };
    const hide = () => {
      window.clearTimeout(timer);
      id = '';
      card.hidden = true;
    };
    const fill = (item) => {
      card.className = `qcard ${tierClass(item.tier)}`;
      const head = makeEl('div', 'qcard-head');
      head.append(makeSlot(item, 'md'), makeEl('strong', '', item.text[0]));
      card.replaceChildren(head, buildFacts(item));
      if (item.text[1]?.trim()) {
        const tip = makeEl('p', 'tooltip-text qcard-tip');
        tip.appendChild(parseTooltipFragment(item.text[1]));
        card.appendChild(tip);
      }
    };
    for (const zone of [el.wikiGrid, chest.body]) zone.addEventListener('pointerover', (ev) => {
      if (!finePointer.matches) return;
      const row = ev.target.closest('[data-item-id]');
      if (!row || row.dataset.itemId === id) return;
      hide();
      id = row.dataset.itemId;
      timer = window.setTimeout(() => {
        fill(state.itemById.get(id));
        card.hidden = false;
        place();
      }, 180);
    });
    for (const zone of [el.wikiGrid, chest.body]) zone.addEventListener('pointermove', (ev) => {
      x = ev.clientX;
      y = ev.clientY;
      if (!card.hidden && !frame) frame = window.requestAnimationFrame(place);
    }, { passive: true });
    for (const zone of [el.wikiGrid, chest.body]) zone.addEventListener('pointerleave', hide);
    chest.body.addEventListener('click', hide);
    el.wikiGrid.addEventListener('click', (ev) => {
      hide();
      const row = ev.target.closest('.wiki-row');
      if (row && !ev.target.closest('a')) window.location.hash = `#item/${row.dataset.itemId}`;
    });
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('hashchange', hide);
  }

  /* Tier 0-4 items that have not been reworked live in the chest, so the list opens on the real weapons.
     They keep their pages: recipe trees of later items still link to them. */
  const CHEST_TIER = 4;
  const inChest = (item) => item.tier <= CHEST_TIER && !state.showcaseById.has(item.id);
  const chest = {
    box: document.getElementById('wiki-chest'),
    body: document.getElementById('chest-body'),
    count: document.getElementById('chest-count'),
    note: document.getElementById('chest-note'),
    jump: document.getElementById('chest-jump'),
    cells: new Map(),
    groups: [],
    filtered: false,
  };

  function buildChest() {
    const needed = new Set();
    const need = (id) => {
      for (const part of Object.keys(state.itemById.get(id)?.parts || {})) {
        if (needed.has(part)) continue;
        needed.add(part);
        need(part);
      }
    };
    const stored = [];
    for (const item of state.catalog.items) {
      if (inChest(item)) stored.push(item);
      else need(item.id);
    }
    stored.sort((a, b) => b.tier - a.tier || a.text[0].localeCompare(b.text[0]));
    for (const [title, test] of [
      ['Used in later recipes', (item) => needed.has(item.id)],
      ['Early game only', (item) => !needed.has(item.id)],
    ]) {
      const group = makeEl('section', 'chest-group');
      group.appendChild(makeEl('h2', 'chest-title', title));
      const grid = makeEl('div', 'chest-grid');
      for (const item of stored.filter(test)) {
        const cell = makeEl('a', `chest-cell ${tierClass(item.tier)}`);
        cell.href = `./#item/${item.id}`;
        cell.dataset.itemId = item.id;
        cell.append(makeSlot(item, 'md'), makeEl('span', '', item.text[0]));
        grid.appendChild(cell);
        chest.cells.set(item.id, cell);
      }
      group.appendChild(grid);
      chest.body.appendChild(group);
      chest.groups.push(group);
    }
    chest.note.textContent = `Tier 0 to ${CHEST_TIER}: recipe parts and starter gear`;
    chest.jump.addEventListener('click', () => {
      chest.box.open = true;
      const aim = () => chest.box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      aim();
      // The page is too short to reach the lid until the chest has finished opening.
      window.setTimeout(aim, 460);
      chest.box.querySelector('summary').focus({ preventScroll: true });
    });
  }

  function renderChest(items, filtering) {
    if (!chest.cells.size) buildChest();
    const shown = new Set(items.map((item) => item.id));
    for (const [id, cell] of chest.cells) cell.hidden = !shown.has(id);
    for (const group of chest.groups) group.hidden = !group.querySelector('.chest-cell:not([hidden])');
    chest.box.hidden = !items.length;
    chest.count.textContent = String(items.length);
    chest.jump.textContent = `${items.length} parts & early items`;
    chest.jump.hidden = !items.length;
    // A search opens the chest to show its matches, and closes it again afterwards.
    if (filtering) chest.box.open = true;
    else if (chest.filtered) chest.box.open = false;
    chest.filtered = filtering;
  }

  function renderWikiGrid() {
    const found = getFilteredItems();
    const stored = found.filter(inChest);
    const items = found.filter((item) => !inChest(item));
    const total = state.catalog.items.filter((item) => !inChest(item)).length;
    const f = state.filters;
    const activeCount = [f.q.trim(), f.tier, f.slot, f.method, f.v2Only, f.clipOnly].filter(Boolean).length;
    el.wikiCount.textContent =
      `${items.length} of ${total} items` +
      (activeCount ? ` · ${activeCount} ${activeCount === 1 ? 'filter' : 'filters'} active` : '');
    el.resetFilters.disabled = activeCount === 0 && f.sort === 'tier-desc';
    renderChest(stored, activeCount > 0);

    if (items.length === 0) {
      el.wikiTableWrap.hidden = true;
      el.wikiEmpty.hidden = stored.length > 0;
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
    el.wikiTableWrap.hidden = false;
    for (const item of items) {
      if (wikiRows.has(item.id)) continue;
      const tr = makeEl('tr', `wiki-row ${tierClass(item.tier)}`);
      tr.dataset.itemId = item.id;

      const nameTd = makeEl('td', 'wiki-col-item');
      const wrapItem = makeEl('div', 'wiki-item');
      wrapItem.appendChild(makeSlot(item, 'md'));
      const text = makeEl('div', 'wiki-item-text');
      const link = makeEl('a', 'wiki-name', item.text[0]);
      link.href = `./#item/${item.id}`;
      text.appendChild(link);
      const sc = state.showcaseById.get(item.id);
      if (sc) {
        const tags = makeEl('span', 'wiki-tags');
        tags.appendChild(makeEl('span', 'stamp stamp-v2', 'V2'));
        if (sc.slice.status === 'wip') tags.appendChild(makeEl('span', 'stamp stamp-wip', 'WIP'));
        if (sc.entry.clips.length) tags.appendChild(makeEl('span', 'stamp stamp-mp4', 'Clip'));
        text.appendChild(tags);
      }
      wrapItem.appendChild(text);
      nameTd.appendChild(wrapItem);
      tr.appendChild(nameTd);

      const tierTd = makeEl('td', 'wiki-col-tier');
      tierTd.appendChild(makeEl('span', 'stamp stamp-tier', shortTier(item.tier)));
      tr.appendChild(tierTd);

      const typeText = item.weapon ? `Weapon · ${classLabel(item)}` : SLOT_LABELS[item.slot] || item.slot;
      tr.appendChild(makeEl('td', 'wiki-col-type', typeText));
      const stats = makeEl('td', 'wiki-col-stats');
      if (item.weapon) {
        stats.classList.add(`is-${damageKind(item)}`);
        stats.appendChild(pixelIcon(damageKind(item)));
      }
      stats.appendChild(document.createTextNode(keyStatText(item)));
      tr.appendChild(stats);
      tr.appendChild(makeEl('td', 'wiki-col-src', METHOD_LABELS[item.method] || item.method));

      wikiRows.set(item.id, tr);
      el.wikiGrid.appendChild(tr);
    }
    const shown = new Set(items.map((item) => item.id));
    for (const [id, row] of wikiRows) row.hidden = !shown.has(id);
    // Sorted by tier, the list reads as a journey: each boss opens the group it unlocks.
    const byTier = f.sort.startsWith('tier-');
    const wanted = [];
    for (const [i, item] of items.entries()) {
      if (byTier && item.tier !== items[i - 1]?.tier) wanted.push(bossRow(item.tier));
      wanted.push(wikiRows.get(item.id));
    }
    for (const row of bossRows.values()) row.hidden = !wanted.includes(row);
    const current = [...el.wikiGrid.children].filter((row) => !row.hidden);
    if (current.length !== wanted.length || current.some((row, i) => row !== wanted[i])) el.wikiGrid.append(...wanted);
  }

  const BOSSES = { 3: 'Skeletron', 5: 'the Wall of Flesh', 6: 'the mechanical bosses', 7: 'Plantera', 8: 'Golem', 9: 'the Lunatic Cultist', 10: 'the Moon Lord' };
  const bossRows = new Map();
  function bossRow(tier) {
    if (!bossRows.has(tier)) {
      const row = makeEl('tr', `boss-row ${tierClass(tier)}`);
      const cell = makeEl('th');
      cell.colSpan = 5;
      cell.scope = 'rowgroup';
      const line = makeEl('span', 'boss-line');
      if (BOSSES[tier]) {
        const head = document.createElement('img');
        head.className = 'pixel-art boss-head';
        head.src = `./assets/bosses/t${tier}.png`;
        head.alt = '';
        line.appendChild(head);
      }
      line.appendChild(makeEl('span', 'boss-name', BOSSES[tier] ? `After ${BOSSES[tier]}` : tier ? tierLabel(tier) : 'Before any boss'));
      cell.appendChild(line);
      row.appendChild(cell);
      bossRows.set(tier, row);
    }
    return bossRows.get(tier);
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

  /* Weapon numbers against the whole mod. The bar is the share of the best weapon's value;
     the three highest DPS and damage values run the Expert rainbow. */
  const RANKED_STATS = [
    ['Base DPS', (item) => item.score, true],
    ['Base Damage', (item) => item.weapon.baseDamage, true],
    ['Use Time', (item) => item.weapon.useTime, false, true],
    ['Knockback', (item) => item.weapon.knockback, false],
    ['Shot Speed', (item) => item.weapon.shootSpeed, false],
  ];

  function buildWeaponStats(item) {
    const kind = damageKind(item);
    const box = makeEl('section', `wstats is-${kind}`);
    box.appendChild(makeEl('div', 'infobox-subhead', 'Weapon Stats'));
    const plate = makeEl('p', 'wstats-class');
    plate.append(pixelIcon(kind), makeEl('strong', '', classLabel(item)));
    box.appendChild(plate);
    const list = makeEl('dl', 'wstats-list');
    const weapons = state.catalog.items.filter((other) => other.weapon);
    for (const [label, read, canShine, lowIsBest] of RANKED_STATS) {
      const value = Number(read(item));
      if (!value) continue;
      const all = weapons.map((other) => Number(read(other))).filter(Boolean);
      const rank = 1 + all.filter((other) => (lowIsBest ? other < value : other > value)).length;
      const share = lowIsBest ? Math.min(...all) / value : value / Math.max(...all);
      const row = makeEl('div', 'wstat');
      const dd = makeEl('dd', 'meta-num');
      if (lowIsBest) dd.appendChild(makeEl('small', '', speedWord(value)));
      if (canShine && rank <= 3) {
        dd.appendChild(makeEl('small', '', `#${rank} in the mod`));
        const shine = makeEl('span', 'game-plate');
        shine.appendChild(makeEl('span', 'expert-text', formatNumber(Math.round(value))));
        dd.appendChild(shine);
      } else {
        dd.appendChild(makeEl('span', rank <= 5 ? 'wstat-top' : '', formatNumber(canShine ? Math.round(value) : value)));
      }
      const bar = makeEl('span', 'wstat-bar');
      bar.style.setProperty('--share', share.toFixed(3));
      row.append(makeEl('dt', '', label), dd, bar);
      list.appendChild(row);
    }
    if (item.weapon.mana) {
      const row = makeEl('div', 'wstat');
      row.append(makeEl('dt', '', 'Mana'), makeEl('dd', 'meta-num', String(item.weapon.mana)));
      list.appendChild(row);
    }
    box.appendChild(list);
    return box;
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
    chip.appendChild(makeSlot(target, 'sm'));
    chip.appendChild(makeEl('span', '', qty && qty > 1 ? `${target.text[0]} ×${qty}` : target.text[0]));
    chip.addEventListener('click', () => {
      window.location.hash = `#item/${targetId}`;
    });
    return chip;
  }

  function usedInIds(item) {
    const ids = new Set(item.upgrades || []);
    for (const other of state.catalog.items) {
      if (other.id !== item.id && other.parts && Object.hasOwn(other.parts, item.id)) ids.add(other.id);
    }
    return Array.from(ids).filter((id) => state.itemById.has(id));
  }

  const TREE_MAX_DEPTH = 6;

  function vanillaIconName(id) {
    if (/Bar$|Ore$/.test(id)) return 'ore';
    if (/^Fragment|^Soulof|Gem$|Crystal$|Shard$/.test(id)) return 'gem';
    return 'anvil';
  }

  function makeVanillaNode(id, qty, extraClass) {
    const node = makeEl('span', extraClass ? `tree-node tree-vanilla ${extraClass}` : 'tree-node tree-vanilla');
    node.appendChild(makeIcon(vanillaIconName(id), 'tree-mark'));
    node.appendChild(makeEl('span', 'tree-name', humanizeItemId(id)));
    if (qty > 1) node.appendChild(makeEl('span', 'tree-qty meta-num', `×${qty}`));
    return node;
  }

  function makeModNode(target, qty, opts) {
    const link = !opts.root;
    const node = makeEl(link ? 'a' : 'span', `tree-node tree-mod ${tierClass(target.tier)}${opts.root ? ' is-root' : ''}`);
    if (link) node.href = `./#item/${target.id}`;
    const sprite = makeSprite(target, 28, 1, 1);
    sprite.className = 'pixel-art tree-sprite';
    sprite.loading = 'eager';
    sprite.alt = '';
    node.appendChild(sprite);
    const text = makeEl('span', 'tree-text');
    const nameRow = makeEl('span', 'tree-name-row');
    nameRow.appendChild(makeEl('span', 'tree-name', target.text[0]));
    if (qty > 1) nameRow.appendChild(makeEl('span', 'tree-qty meta-num', `×${qty}`));
    text.appendChild(nameRow);
    if (opts.station && target.station) text.appendChild(makeEl('span', 'tree-station', `@ ${humanizeStation(target.station)}`));
    node.appendChild(text);
    return node;
  }

  // Direct recipe inputs of an item: mod parts first, then vanilla materials.
  function recipeInputs(item) {
    const out = [];
    for (const [id, qty] of Object.entries(item.parts || {})) {
      if (state.itemById.has(id)) out.push({ kind: 'mod', id, qty: qty || 1 });
    }
    for (const m of item.mats || []) {
      const id = typeof m === 'string' ? m : m && m.item;
      if (id) out.push({ kind: 'mat', id, qty: (typeof m === 'string' ? 1 : m.count) || 1 });
    }
    return out;
  }

  // Inputs that may still be expanded: guards against recipe cycles and runaway depth.
  function expandableInputs(item, path, depth) {
    if (depth >= TREE_MAX_DEPTH) return [];
    return recipeInputs(item).filter((c) => c.kind === 'mat' || (c.id !== item.id && !path.has(c.id)));
  }

  function treeDepth(item, path, depth) {
    const nextPath = new Set(path).add(item.id);
    let max = 0;
    for (const c of expandableInputs(item, path, depth)) {
      const sub = c.kind === 'mod' ? treeDepth(state.itemById.get(c.id), nextPath, depth + 1) : 0;
      max = Math.max(max, 1 + sub);
    }
    return max;
  }

  function collectBaseMaterials(item, mult, path, depth, totals) {
    const nextPath = new Set(path).add(item.id);
    for (const c of expandableInputs(item, path, depth)) {
      const need = mult * c.qty;
      const target = c.kind === 'mod' ? state.itemById.get(c.id) : null;
      if (target && expandableInputs(target, nextPath, depth + 1).length) {
        collectBaseMaterials(target, need, nextPath, depth + 1, totals);
      } else {
        const key = `${c.kind}:${c.id}`;
        const row = totals.get(key) || { kind: c.kind, id: c.id, count: 0 };
        row.count += need;
        totals.set(key, row);
      }
    }
  }

  function buildTreeBranch(item, qty, path, depth, root) {
    const branch = makeEl('div', 'tree-branch');
    const inputs = expandableInputs(item, path, depth);
    branch.appendChild(makeModNode(item, qty, { root, station: root || inputs.length > 0 }));
    if (inputs.length) {
      const nextPath = new Set(path).add(item.id);
      const kids = makeEl('div', 'tree-kids');
      for (const c of inputs) {
        const kid = makeEl('div', 'tree-kid');
        kid.style.setProperty('--d', depth + 1);
        if (c.kind === 'mod') kid.appendChild(buildTreeBranch(state.itemById.get(c.id), c.qty, nextPath, depth + 1, false));
        else kid.appendChild(makeVanillaNode(c.id, c.qty));
        kids.appendChild(kid);
      }
      branch.appendChild(kids);
    }
    return branch;
  }

  function buildCraftingTree(item) {
    const wrap = makeEl('div', 'craft-tree');
    wrap.appendChild(makeEl('p', 'tree-hint', 'Components branch to the right of the item they build.'));
    const scroller = makeEl('div', 'tree-scroll');
    scroller.setAttribute('role', 'group');
    scroller.setAttribute('aria-label', `Crafting tree for ${item.text[0]}`);
    scroller.tabIndex = 0;
    scroller.appendChild(buildTreeBranch(item, 1, new Set(), 0, true));
    wrap.appendChild(scroller);
    if ('IntersectionObserver' in window) {
      wrap.classList.add('will-grow');
      const watcher = new IntersectionObserver((records) => {
        if (!records.some((record) => record.isIntersecting)) return;
        wrap.classList.add('grow');
        watcher.disconnect();
      }, { threshold: 0.2 });
      watcher.observe(scroller);
    }

    const totals = new Map();
    collectBaseMaterials(item, 1, new Set(), 0, totals);
    const rows = Array.from(totals.values());
    if (rows.length) {
      const sum = makeEl('div', 'tree-total');
      sum.appendChild(makeEl('p', 'recipe-label', 'Total base materials'));
      const grid = makeEl('div', 'recipe-grid');
      for (const row of rows) {
        const target = row.kind === 'mod' ? state.itemById.get(row.id) : null;
        grid.appendChild(target ? makeRecipeChip(row.id, row.count) : makeVanillaNode(row.id, row.count, 'is-plain'));
      }
      sum.appendChild(grid);
      wrap.appendChild(sum);
    }
    return wrap;
  }

  function buildRecipeBlock(item) {
    const hasRecipe = recipeInputs(item).length > 0;
    const usedIn = usedInIds(item);
    if (!hasRecipe && !usedIn.length) return null;
    const block = makeEl('div', 'dialog-main-block');
    block.appendChild(makeEl('h3', 'dialog-sec-title', 'Crafting'));
    if (hasRecipe) {
      const isRelicChoice = item.id === state.catalog.anvil;
      if (!isRelicChoice && treeDepth(item, new Set(), 0) >= 2) {
        block.appendChild(buildCraftingTree(item));
      } else {
        block.appendChild(makeEl('p', 'recipe-label', isRelicChoice ? 'Choose one relic' : 'Crafted from'));
        const grid = makeEl('div', 'recipe-grid');
        for (const c of recipeInputs(item)) {
          const chip = c.kind === 'mod' ? makeRecipeChip(c.id, c.qty) : makeVanillaNode(c.id, c.qty, 'is-plain');
          if (chip) grid.appendChild(chip);
        }
        block.appendChild(grid);
        if (item.station) block.appendChild(makeEl('p', 'recipe-station', `At: ${humanizeStation(item.station)}`));
      }
    }
    if (usedIn.length) {
      block.appendChild(makeEl('p', 'recipe-label', 'Used in'));
      const grid = makeEl('div', 'recipe-grid');
      for (const id of usedIn) {
        const chip = makeRecipeChip(id, 1);
        if (chip) grid.appendChild(chip);
      }
      block.appendChild(grid);
    }
    return block;
  }

  /* ---------- Public comments: a drawer on the right; unsent drafts stay in this browser ---------- */
  const FEEDBACK_URL = 'https://lot-feedback.alterj1273.workers.dev';
  const FEEDBACK_KEY = 'lot-feedback';
  let feedbackMemory = {};

  function readFeedback() {
    try {
      const stored = JSON.parse(window.localStorage.getItem(FEEDBACK_KEY) || '{}');
      return stored && typeof stored === 'object' ? stored : {};
    } catch {
      return feedbackMemory;
    }
  }

  function saveFeedback(itemId, stars, note) {
    const all = readFeedback();
    if (stars || note.trim()) all[itemId] = { stars, note };
    else delete all[itemId];
    feedbackMemory = all;
    try {
      window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(all));
    } catch {
      /* private mode: kept until the tab closes */
    }
  }

  async function postFeedback(itemId, stars, note) {
    const res = await fetch(FEEDBACK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item: itemId, stars, note }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  }

  const GENERAL = 'general';
  const comments = { target: GENERAL, onlyTarget: false, rows: null, failed: false, ui: null };

  function commentName(id) {
    if (id === GENERAL) return 'General';
    return state.itemById.get(id)?.text[0] || id;
  }

  async function loadComments() {
    comments.failed = false;
    try {
      const res = await fetch(FEEDBACK_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      comments.rows = await res.json();
    } catch {
      comments.failed = true;
    }
    renderCommentList();
  }

  function renderCommentList() {
    const { list, empty } = comments.ui;
    const rows = (comments.rows || []).filter((row) => !comments.onlyTarget || row.item === comments.target);
    list.replaceChildren(...rows.map((row) => {
      const entry = makeEl('li', 'comment');
      const meta = makeEl('div', 'comment-meta');
      let name;
      if (state.itemById.has(row.item)) {
        name = makeEl('a', 'comment-item text-link', commentName(row.item));
        name.href = `./#item/${row.item}`;
        name.addEventListener('click', () => comments.ui.drawer.close());
      } else {
        name = makeEl('span', 'comment-item', commentName(row.item));
      }
      meta.appendChild(name);
      if (row.stars) meta.appendChild(makeEl('span', 'comment-stars', `${row.stars} \u2605`));
      const when = new Date(`${row.created.replace(' ', 'T')}Z`);
      meta.appendChild(makeEl('time', 'comment-time', when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })));
      entry.appendChild(meta);
      if (row.note) entry.appendChild(makeEl('p', 'comment-note', row.note));
      return entry;
    }));
    if (comments.failed) empty.textContent = 'Could not load comments. Close and open this panel to retry.';
    else if (!comments.rows) empty.textContent = 'Loading\u2026';
    else empty.textContent = rows.length ? '' : 'No comments yet. Be the first.';
  }

  function buildCommentForm(target) {
    const saved = readFeedback()[target] || {};
    let stars = saved.stars || 0;
    const form = makeEl('div', 'comment-form');

    const row = makeEl('div', 'seg feedback-stars');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Rating from 1 to 5');
    row.hidden = target === GENERAL;
    const note = makeEl('textarea', 'feedback-field');
    note.rows = 3;
    note.maxLength = 2000;
    note.value = saved.note || '';
    note.placeholder = 'Write a comment, any language. Enter sends, Shift+Enter adds a line.';
    note.setAttribute('aria-label', `Comment about ${commentName(target)}`);

    const buttons = [1, 2, 3, 4, 5].map((n) => {
      const btn = makeSegButton(`${n} \u2605`, n === stars);
      btn.addEventListener('click', () => {
        stars = stars === n ? 0 : n;
        buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === stars)));
        saveFeedback(target, stars, note.value);
      });
      row.appendChild(btn);
      return btn;
    });

    const actions = makeEl('div', 'feedback-actions');
    const send = makeEl('button', 'btn btn-primary', 'Send');
    send.type = 'button';
    const status = makeEl('p', 'feedback-status', 'Everyone visiting the wiki can read this.');
    status.setAttribute('role', 'status');
    actions.append(send, status);

    let sending = false;
    async function submit() {
      if (sending) return;
      if (!stars && !note.value.trim()) {
        status.textContent = 'Write a comment first.';
        return;
      }
      sending = true;
      send.disabled = true;
      status.textContent = 'Sending\u2026';
      const sentStars = stars;
      const sentNote = note.value;
      try {
        await postFeedback(target, sentStars, sentNote.trim());
        // Keep anything typed or re-rated while the request was in flight.
        if (note.value === sentNote) note.value = '';
        if (stars === sentStars) {
          stars = 0;
          buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
        }
        saveFeedback(target, stars, note.value);
        status.textContent = 'Sent. Thank you!';
        await loadComments();
      } catch {
        status.textContent = 'Could not send. Your text is still here, try again in a moment.';
      } finally {
        sending = false;
        send.disabled = false;
      }
    }

    send.addEventListener('click', submit);
    note.addEventListener('input', () => {
      status.textContent = '';
      saveFeedback(target, stars, note.value);
    });
    note.addEventListener('keydown', (ev) => {
      // isComposing: Enter that only confirms a Vietnamese/CJK input method must not send.
      if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
      ev.preventDefault();
      submit();
    });

    form.append(row, note, actions);
    return form;
  }

  function openComments(target) {
    const { drawer, about, slot, filter } = comments.ui;
    comments.target = target;
    comments.onlyTarget = target !== GENERAL;
    about.textContent = target === GENERAL ? 'About the whole mod or wiki' : `About ${commentName(target)}`;
    filter.hidden = target === GENERAL;
    filter.setAttribute('aria-pressed', String(comments.onlyTarget));
    slot.replaceChildren(buildCommentForm(target));
    renderCommentList();
    drawer.showModal();
    loadComments();
  }

  function setupComments() {
    const byId = (id) => document.getElementById(id);
    const ui = {
      drawer: byId('comments-drawer'),
      about: byId('comments-about'),
      slot: byId('comments-form'),
      filter: byId('comments-filter'),
      list: byId('comments-list'),
      empty: byId('comments-empty'),
    };
    comments.ui = ui;
    byId('comments-open').addEventListener('click', () => openComments(GENERAL));
    byId('dialog-comments').addEventListener('click', () => openComments(state.openItemId));
    byId('comments-close').addEventListener('click', () => ui.drawer.close());
    ui.drawer.addEventListener('click', (ev) => {
      if (ev.target === ui.drawer) ui.drawer.close();
    });
    ui.filter.addEventListener('click', () => {
      comments.onlyTarget = !comments.onlyTarget;
      ui.filter.setAttribute('aria-pressed', String(comments.onlyTarget));
      renderCommentList();
    });
  }

  /* One block per ability: what it does, and the footage that shows it when there is some. */
  function buildMechanics(item, entry) {
    if (!entry.mechanics || !entry.mechanics.length) return null;
    const block = makeEl('div', 'dialog-main-block');
    block.appendChild(makeEl('h3', 'dialog-sec-title', 'Mechanics'));
    const list = makeEl('ol', 'mech-list');
    for (const part of entry.mechanics) {
      const row = makeEl('li', part.clip ? 'mech' : 'mech is-text');
      if (part.clip) {
        row.appendChild(
          buildMediaPlate(item, { ...entry, clips: [part.clip] }, { inDialog: true, autoLoop: true })
        );
      }
      const copy = makeEl('div', 'mech-copy');
      copy.appendChild(makeEl('h4', 'mech-name', part.name));
      if (part.trigger) {
        const chip = buildTriggerChip(part.trigger);
        updateTriggerChip(chip, part.trigger);
        copy.appendChild(chip);
      }
      copy.appendChild(makeEl('p', 'mech-text', part.text));
      if (part.note) copy.appendChild(makeEl('p', 'mech-note', part.note));
      row.appendChild(copy);
      list.appendChild(row);
    }
    block.appendChild(list);
    return block;
  }

  /* Every item opens in a landscape made from its own sprite colours. */
  const itemColors = new Map();
  function paintItemBackdrop(canvas, item, img) {
    if (!window.LoTWorld || !img) return;
    img.loading = 'eager';
    img.decode().catch(() => {}).then(() => window.requestAnimationFrame(() => {
      if (!canvas.isConnected) return;
      if (!itemColors.has(item.id)) itemColors.set(item.id, spriteColors(img));
      const color = (itemColors.get(item.id)[0]?.match(/\d+/g) || [150, 165, 205]).map(Number);
      window.LoTWorld.itemBackdrop(canvas, color, item.id);
    }));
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
    if (!el.dialog.open) clickedItem = itemId;

    el.dialogId.textContent = `Internal ID: ${item.id}`;
    for (let t = 0; t <= 10; t++) el.dialog.classList.remove(`tier-${t}`);
    el.dialog.classList.add(tierClass(item.tier));
    el.dialogCopyStatus.textContent = '';
    setButtonIconLabel(el.dialogCopy, 'copy', 'Copy link');
    el.dialogCopy.onclick = () => copyCanonicalLink(`#item/${item.id}`, el.dialogCopy, el.dialogCopyStatus, 'Copy link');
    el.dialogClose.replaceChildren(makeIcon('close'));

    disposePlayersIn(el.dialogBody);
    el.dialogBody.replaceChildren();
    const sc = state.showcaseById.get(item.id);

    // Left main column: header, tooltip, crafting, then the compact clip preview
    const mainCol = makeEl('div', 'dialog-main');
    const head = makeEl('div', 'dialog-head');
    head.classList.add(tierClass(item.tier));
    const backdrop = makeEl('canvas', 'dialog-backdrop');
    backdrop.setAttribute('aria-hidden', 'true');
    head.append(backdrop, makeSlot(item, 'xl'));
    const headText = makeEl('div', 'dialog-head-text');
    const h2 = makeEl('h2', 'dialog-item-title', item.text[0]);
    h2.id = 'dialog-title';
    h2.tabIndex = -1;
    headText.appendChild(h2);
    headText.appendChild(makeEl('span', 'stamp stamp-tier', tierLabel(item.tier)));
    head.appendChild(headText);
    paintItemBackdrop(backdrop, item, head.querySelector('.slot img'));
    if (Number(item.tier) >= 10 && motionOn()) emberBurst(head);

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

    if (sc) {
      const mediaBlock = makeEl('div', 'dialog-main-block');
      mediaBlock.appendChild(makeEl('h3', 'dialog-sec-title', 'Arena Preview'));
      const dialogChip = buildTriggerChip(sc.entry.clips[0]?.trigger || sc.entry.trigger);
      mediaBlock.appendChild(
        buildMediaPlate(item, sc.entry, {
          inDialog: true,
          title: coverTitle(sc.entry, item),
          onTake: (clip) => updateTriggerChip(dialogChip, clip.trigger || sc.entry.trigger),
        })
      );
      mediaBlock.appendChild(dialogChip);
      // The footage goes first, directly under the item name.
      mainCol.prepend(mediaBlock);
      const mechanics = buildMechanics(item, sc.entry);
      if (mechanics) mediaBlock.after(mechanics);
    }

    const recipeBlock = buildRecipeBlock(item);
    if (recipeBlock) mainCol.appendChild(recipeBlock);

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

    // Right infobox
    const aside = makeEl('aside', 'dialog-aside');
    aside.setAttribute('aria-label', 'Item infobox');

    const table = makeEl('table', 'infobox-table');
    const tbody = document.createElement('tbody');
    appendTableRow(tbody, 'Type', SLOT_LABELS[item.slot] || item.slot);
    appendTableRow(tbody, 'Rarity', '');
    tbody.lastElementChild.lastElementChild.appendChild(makeEl('span', `game-plate rare-${(item.rarity || 'White').toLowerCase()}`, (item.rarity || 'White').replace(/([a-z])([A-Z])/g, '$1 $2')));
    appendTableRow(tbody, 'Source', METHOD_LABELS[item.method] || item.method);
    if (item.gold !== null && item.gold !== undefined) {
      appendTableRow(tbody, 'Value', `${formatNumber(item.gold)} gold`);
    }
    if (item.station) {
      appendTableRow(tbody, 'Station', humanizeStation(item.station));
      const art = document.createElement('img');
      art.src = `./assets/stations/${item.station}.png`;
      art.alt = '';
      art.className = 'pixel-art station-art';
      tbody.lastElementChild.lastElementChild.prepend(art);
    }
    table.appendChild(tbody);
    aside.appendChild(table);

    if (item.weapon) {
      aside.appendChild(buildWeaponStats(item));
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

    el.dialogBody.appendChild(head);
    el.dialogBody.appendChild(mainCol);
    el.dialogBody.appendChild(aside);

    updateDialogSteps(item);
    const stepping = el.dialog.open && document.activeElement?.closest('.dialog-steps');
    if (!el.dialog.open) el.dialog.showModal();
    // The first button would take focus and look pressed: start on the name instead.
    if (!stepping) h2.focus({ preventScroll: true });
    setDialogOpen(true);
    el.dialog.scrollTop = 0;
  }

  /* Previous and next follow the list the reader came from. */
  function dialogList(item) {
    if (state.activeTab === 'animations') {
      const shown = [...tiles].filter(([, tile]) => tile.isConnected).map(([id, tile]) => [id, tile]);
      const order = [...el.animationList.children];
      const ids = shown.sort((a, b) => order.indexOf(a[1]) - order.indexOf(b[1])).map(([id]) => id);
      if (ids.includes(item.id)) return ids;
    }
    const pool = (items) => items.filter((other) => inChest(other) === inChest(item)).map((other) => other.id);
    const listed = pool(getFilteredItems());
    return listed.includes(item.id) ? listed : pool(state.catalog.items);
  }

  function updateDialogSteps(item) {
    const list = dialogList(item);
    const at = list.indexOf(item.id);
    el.dialogPlace.textContent = `${at + 1} / ${list.length}`;
    for (const [button, step, word, icon] of [[el.dialogPrev, -1, 'Previous', 'arrow-left'], [el.dialogNext, 1, 'Next', 'arrow-right']]) {
      const other = state.itemById.get(list[(at + step + list.length) % list.length]);
      if (!button.firstChild) button.appendChild(makeIcon(icon));
      button.disabled = list.length < 2;
      button.setAttribute('aria-label', `${word} item: ${other.text[0]}`);
      button.title = other.text[0];
      button.onclick = () => stepDialog(other.id, step);
    }
  }

  function stepDialog(id, step) {
    // Browsing replaces the address, so Back leaves the item instead of replaying every one.
    history.replaceState(null, '', `#item/${id}`);
    document.documentElement.dataset.vtDir = step < 0 ? 'back' : 'forward';
    withMotion('swap', applyRoute);
  }

  function teardownDialog() {
    disposePlayersIn(el.dialogBody);
    if (el.dialog.open) el.dialog.close();
    setDialogOpen(false);
  }

  function closeItemDialog(updateHash = true, animate = true) {
    if (animate && el.dialog.open) {
      withMotion('close', () => closeItemDialogNow(updateHash), [dialogSlot, listSlot]);
    } else {
      closeItemDialogNow(updateHash);
    }
  }

  function closeItemDialogNow(updateHash) {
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

  const navLine = makeEl('span', 'nav-line');
  navLine.setAttribute('aria-hidden', 'true');

  function setTab(tab) {
    state.activeTab = tab;
    document.documentElement.dataset.tab = tab;
    for (const link of document.querySelectorAll('.nav-tab')) {
      const active = link.dataset.tab === tab;
      document.getElementById(`view-${link.dataset.tab}`).hidden = !active;
      if (active) {
        link.setAttribute('aria-current', 'page');
        link.appendChild(navLine);
      } else link.removeAttribute('aria-current');
    }
    syncAllPlayers();
  }

  function applyRoute() {
    hideBanner();
    const raw = window.location.hash || '#home';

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
      const arriving = state.activeTab !== 'animations' || !tiles.size;
      const id = decodeURIComponent(raw.slice('#animations/'.length));
      setTab('animations');
      if (arriving) {
        if (!tiles.size) renderAnimations();
        window.scrollTo(0, 0);
      }
      if (id) openStage(id);
      else closeStage();
      return;
    }

    if (raw === '#wiki') {
      setTab('wiki');
      if (!wikiRows.size) renderWikiGrid();
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    if (raw === '#roadmap' || raw.startsWith('#roadmap/')) {
      const arriving = state.activeTab !== 'roadmap';
      setTab('roadmap');
      window.LoTRoadmap.open(raw.slice('#roadmap/'.length));
      if (arriving) window.scrollTo(0, 0);
      return;
    }

    if (raw === '#lore' || raw.startsWith('#lore/')) {
      const arriving = state.activeTab !== 'lore';
      setTab('lore');
      window.LoTLore.open(raw.slice('#lore/'.length), arriving);
      return;
    }

    if (raw === '#home') {
      setTab('home');
      window.scrollTo(0, 0);
      return;
    }

    setTab('devlog');
    if (raw.startsWith('#release/')) {
      const sliceId = decodeURIComponent(raw.slice('#release/'.length));
      const sec = document.getElementById(`slice-${sliceId}`);
      if (sec) {
        // Off-screen sections have an estimated height until drawn, so aim again as they settle.
        let tries = 0;
        let last = NaN;
        const aim = () => {
          sec.scrollIntoView({ behavior: 'instant', block: 'start' });
          const top = Math.round(sec.getBoundingClientRect().top);
          tries = top === last ? tries + 1 : 0;
          last = top;
          if (tries < 6 && window.location.hash === raw && performance.now() < until) window.requestAnimationFrame(aim);
        };
        const until = performance.now() + 1000;
        window.requestAnimationFrame(aim);
      } else {
        showBanner(`Release slice "${sliceId}" was not found.`);
      }
      return;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function wireEvents() {
    window.addEventListener('hashchange', routeWithMotion);
    document.addEventListener('click', rememberSlot, true);
    el.animationForm.addEventListener('change', renderAnimations);
    document.getElementById('animation-reset').addEventListener('click', () => {
      el.animationForm.reset();
      renderAnimations();
    });
    document.getElementById('sky-switch').addEventListener('click', () => {
      withMotion('theme', () => setGlobalScene(state.scene === 'day' ? 'night' : 'day'));
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t = ev.target;
      const isField = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (isField || comments.ui.drawer.open) return;
      if (el.dialog.open && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && !t.closest?.('[role="slider"], [role="tablist"]')) {
        ev.preventDefault();
        (ev.key === 'ArrowLeft' ? el.dialogPrev : el.dialogNext).click();
        return;
      }
      const key = ev.key.toLowerCase();
      if (key === 'd') {
        if (state.scene !== 'day') setGlobalScene('day');
      } else if (key === 'n') {
        if (state.scene !== 'night') setGlobalScene('night');
      } else if (ev.key === '/') {
        ev.preventDefault();
        if (el.dialog.open) closeItemDialog(true, false);
        if (state.activeTab !== 'wiki') window.location.hash = '#wiki';
        window.requestAnimationFrame(() => el.wikiSearch.focus());
      } else if (ev.key === ' ' && t.tagName !== 'BUTTON' && t.tagName !== 'A' && t.tagName !== 'SUMMARY') {
        if (!state.dialogOpen && state.activeTab === 'roadmap') {
          if (window.LoTRoadmap.toggle()) ev.preventDefault();
          return;
        }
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
      withMotion('filter', renderWikiGrid);
    });
    el.filterSlot.addEventListener('change', () => {
      state.filters.slot = el.filterSlot.value;
      withMotion('filter', renderWikiGrid);
    });
    el.filterMethod.addEventListener('change', () => {
      state.filters.method = el.filterMethod.value;
      withMotion('filter', renderWikiGrid);
    });
    el.filterSort.addEventListener('change', () => {
      state.filters.sort = el.filterSort.value;
      withMotion('filter', renderWikiGrid);
    });
    el.toggleV2.addEventListener('click', () => {
      state.filters.v2Only = !state.filters.v2Only;
      el.toggleV2.setAttribute('aria-pressed', String(state.filters.v2Only));
      withMotion('filter', renderWikiGrid);
    });
    el.toggleClip.addEventListener('click', () => {
      state.filters.clipOnly = !state.filters.clipOnly;
      el.toggleClip.setAttribute('aria-pressed', String(state.filters.clipOnly));
      withMotion('filter', renderWikiGrid);
    });
    el.resetFilters.addEventListener('click', () => withMotion('filter', resetAllFilters));
    el.emptyReset.addEventListener('click', () => withMotion('filter', resetAllFilters));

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
    document.documentElement.dataset.motion = 'on';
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
      // Older releases stay in the data but are off the page: only finished weapons are shown.
      for (const sl of showcase.slices) sl.items = sl.items.filter((entry) => !entry.retired);
      showcase.slices = showcase.slices.filter((sl) => sl.items.length);
      for (const sl of showcase.slices) {
        el.animationForm.elements.slice.add(new Option(releaseName(sl), sl.id));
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

      // A category nothing on the page belongs to would only lead to an empty wall.
      for (const option of [...el.animationForm.elements.category.options]) {
        if (option.value && !state.recorded.some((entry) => entry.category === option.value)) option.remove();
      }

      el.footerLegal.textContent = meta.legalLine;
      el.footerMeta.textContent = `${meta.displayName} v${meta.version} · ${meta.totalItems} items + Prismatic Anvil · Synced ${meta.syncDate}`;

      const defaultScene = SCENES.includes(showcase.mediaStandard?.defaultScene)
        ? showcase.mediaStandard.defaultScene
        : 'day';
      state.scene = (state.hasDay || state.hasNight) && readStoredScene() ? readStoredScene() : defaultScene;
      applyTheme(state.scene);
      if (el.devlogSceneNote) {
        const fps = showcase.mediaStandard?.fps || 60;
        const lighting = showcase.mediaStandard?.fancyLighting || 'ON';
        el.devlogSceneNote.textContent = `${SCENE_LABELS[state.scene]} · ${fps} fps · Fancy Lighting ${lighting}`;
      }
      setupVideoObservers();

      renderMetaAndHero();
      renderSlices();
      populateFilterControls();
      setupQuickCard();
      wireEvents();
      // Nothing is on screen to morph from yet, so the first route has no transition.
      inMotionUpdate = true;
      try { applyRoute(); } finally { inMotionUpdate = false; }
      // The table is off screen on the other tabs: build it after the first paint.
      if (state.activeTab === 'wiki') renderWikiGrid();
      else (window.requestIdleCallback || window.setTimeout)(() => renderWikiGrid(), { timeout: 1500 });
      (window.requestIdleCallback || window.setTimeout)(() => { if (!tiles.size) renderAnimations(); }, { timeout: 2500 });
      if (finePointer.matches) el.wikiSearch.placeholder += '  ( / )';
      if (window.LoTLoad) window.LoTLoad.done(playIntro); else playIntro();
    } catch (err) {
      window.LoTLoad?.fail();
      showBanner(`Unable to load League of Terraria data: ${err.message}`);
    }
  }

  setupComments();
  init();
})();
