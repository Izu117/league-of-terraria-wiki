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
    videoObserver: null,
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

  function setupVideoObserver() {
    if (state.videoObserver) state.videoObserver.disconnect();
    if (!('IntersectionObserver' in window)) return;
    state.videoObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target;
          if (!video.isConnected || video.dataset.broken === 'true') continue;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            if (canAutoplay() && video.dataset.userPaused !== 'true') {
              video.play().catch(() => {});
            }
          } else if (!video.paused) {
            video.pause();
          }
        }
      },
      { threshold: [0, 0.35, 0.6] }
    );
  }

  function buildMediaPlate(item, entry, opts = {}) {
    const wrap = makeEl('div', 'media-plate');
    const frame = makeEl('div', 'media-frame');
    const bar = makeEl('div', 'media-bar');
    const clips = entry.clips;
    wrap.appendChild(frame);

    if (clips.length) {
      const video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'none';
      frame.appendChild(video);

      const fallback = makeEl('div', 'media-fallback');
      fallback.hidden = true;
      fallback.appendChild(makeIcon('alert', 'ic-lg'));
      fallback.appendChild(makeEl('p', 'media-fallback-title', 'Clip failed to load'));
      fallback.appendChild(
        makeEl('p', 'media-fallback-msg', 'Clip failed to load — open the direct MP4 or check the arena export.')
      );
      frame.appendChild(fallback);

      const controlsLeft = makeEl('div', 'media-controls-left');
      const playBtn = makeEl('button', 'media-play-btn');
      playBtn.type = 'button';
      playBtn.dataset.role = 'video-play';
      playBtn.setAttribute('aria-pressed', 'false');
      setButtonIconLabel(playBtn, 'play', 'Play');

      const speedBtn = makeEl('button', 'media-speed-btn', '1×');
      speedBtn.type = 'button';
      speedBtn.dataset.role = 'video-speed';
      speedBtn.setAttribute('aria-label', 'Toggle playback speed');
      speedBtn.setAttribute('aria-pressed', 'false');

      const note = makeEl('span', 'media-note', 'Auto-loop · muted');

      controlsLeft.appendChild(playBtn);
      controlsLeft.appendChild(speedBtn);
      controlsLeft.appendChild(note);
      bar.appendChild(controlsLeft);

      const metadata = makeEl('span', 'media-meta');
      metadata.setAttribute('aria-live', 'polite');
      bar.appendChild(metadata);

      const openLink = makeEl('a', 'media-link');
      openLink.target = '_blank';
      openLink.rel = 'noopener noreferrer';
      openLink.appendChild(makeEl('span', '', 'Open clip'));
      openLink.appendChild(makeIcon('external', 'ic-sm'));
      bar.appendChild(openLink);

      const syncPlayButton = () => {
        const playing = !video.paused && !video.ended;
        playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
        setButtonIconLabel(playBtn, playing ? 'pause' : 'play', playing ? 'Pause' : 'Play');
      };

      const revealFallback = () => {
        video.pause();
        syncPlayButton();
        video.dataset.broken = 'true';
        video.hidden = true;
        fallback.hidden = false;
        playBtn.disabled = true;
        speedBtn.disabled = true;
        note.textContent = 'Unavailable';
      };

      video.addEventListener('play', syncPlayButton);
      video.addEventListener('pause', syncPlayButton);
      video.addEventListener('error', revealFallback);

      const switcher = makeEl('div', 'clip-switcher');
      switcher.setAttribute('role', 'group');
      switcher.setAttribute('aria-label', 'Choose clip');

      function selectClip(clip) {
        const resume = !video.paused && canAutoplay();
        video.defaultPlaybackRate = video.playbackRate;
        delete video.dataset.broken;
        video.hidden = false;
        fallback.hidden = true;
        playBtn.disabled = speedBtn.disabled = false;
        note.textContent = 'Auto-loop · muted';
        if (clip.poster) video.poster = relPath(clip.poster);
        else video.removeAttribute('poster');
        video.src = openLink.href = relPath(clip.mp4);
        video.setAttribute('aria-label', clip.label || item.text[0]);
        metadata.textContent = [
          `${clip.fps || 60} fps`, clip.fancyLighting ? 'FL ON' : 'FL OFF',
          clip.lighting, clip.tag || clip.version,
        ].filter(Boolean).join(' · ');
        Array.from(switcher.children).forEach((button, i) => {
          button.setAttribute('aria-pressed', String(clips[i] === clip));
        });
        video.load();
        syncPlayButton();
        if (resume) video.play().catch(() => {});
      }

      if (clips.length > 1) {
        for (const clip of clips) {
          const button = makeEl('button', '', clip.label);
          button.type = 'button';
          button.addEventListener('click', () => {
            if (button.getAttribute('aria-pressed') !== 'true') selectClip(clip);
          });
          switcher.appendChild(button);
        }
        wrap.appendChild(switcher);
      }
      selectClip(clips[0]);

      playBtn.addEventListener('click', () => {
        if (video.dataset.broken === 'true') return;
        if (video.paused) {
          delete video.dataset.userPaused;
          video.play().catch(() => {});
        } else {
          video.dataset.userPaused = 'true';
          video.pause();
        }
      });

      speedBtn.addEventListener('click', () => {
        const slow = video.playbackRate !== 0.5;
        video.playbackRate = slow ? 0.5 : 1.0;
        speedBtn.textContent = slow ? '0.5×' : '1×';
        speedBtn.setAttribute('aria-pressed', slow ? 'true' : 'false');
      });

      if (state.videoObserver && !opts.inDialog) {
        state.videoObserver.observe(video);
      }
    } else {
      const stage = makeEl('div', 'specimen-stage');
      const maxPx = opts.wide ? 204 : opts.inDialog ? 128 : 168;
      const sprite = makeSprite(item, maxPx, 2, opts.wide ? 6 : 4);
      sprite.loading = 'eager';
      stage.appendChild(sprite);

      const ruler = makeEl('div', 'ground-ruler');
      ruler.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 10; i++) {
        ruler.appendChild(document.createElement('span'));
      }
      stage.appendChild(ruler);
      frame.appendChild(stage);

      bar.appendChild(makeEl('span', 'media-note', 'Arena clip pending · 60 fps MP4'));
      if (entry?.clipScript) {
        bar.appendChild(makeEl('span', 'media-script', entry.clipScript.split('/').pop()));
      }
    }

    wrap.appendChild(bar);
    return wrap;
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
    el.trayCaption.textContent = `${showcase.hero.caption} · ${status}`;

    el.trayBrowseLink.replaceChildren();
    el.trayBrowseLink.appendChild(makeEl('span', '', `Browse all ${catalog.items.length} items`));
    el.trayBrowseLink.appendChild(makeIcon('arrow', 'ic-sm'));

    // 4x2 Wave 1 specimen tray
    el.specimenTray.replaceChildren();
    const specimens = showcase.hero.specimens || [];
    specimens.forEach((id, idx) => {
      const item = state.itemById.get(id);
      if (!item) return;
      const cell = makeEl('a', 'specimen-cell');
      cell.href = `./#item/${id}`;
      cell.setAttribute('aria-label', `Inspect ${item.text[0]}`);
      cell.appendChild(makeEl('span', 'specimen-tick', String(idx + 1).padStart(2, '0')));
      const img = makeSprite(item, 132, 2, 3);
      img.loading = 'eager';
      cell.appendChild(img);
      el.specimenTray.appendChild(cell);
    });

    // Numbered quick-jump ledger
    el.heroJumps.replaceChildren();
    const jumpEntries = showcase.slices.map((sl) => ({
      href: `./#release/${sl.id}`,
      label: sl.title,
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

    const isWide = !gallery && Boolean(entry.wide);
    const article = makeEl('article', isWide ? 'hl-row spotlight-band' : 'hl-row');
    article.dataset.itemId = entry.id;
    article.id = gallery ? `animation-${entry.id}` : `entry-${entry.id}`;

    const mediaCol = makeEl('div', 'hl-media');
    mediaCol.appendChild(buildMediaPlate(item, entry, { wide: isWide, eager: isWide }));
    article.appendChild(mediaCol);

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

    const bullets = makeEl('ul', 'hl-bullets');
    for (const b of entry.bullets || []) {
      bullets.appendChild(makeEl('li', '', b));
    }
    copyCol.appendChild(bullets);

    const actions = makeEl('div', 'hl-actions');
    const openBtn = makeEl('a', isWide ? 'btn btn-solid' : 'btn btn-outline');
    openBtn.href = `./#item/${entry.id}`;
    openBtn.appendChild(makeEl('span', '', 'Open in Wiki'));
    openBtn.appendChild(makeIcon('arrow', 'ic-sm'));
    actions.appendChild(openBtn);

    const copyBtn = makeEl('button', 'btn btn-outline');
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
    const { slice, category, lighting, sort } = el.animationForm.elements;
    const entries = [];
    for (const entry of state.recorded) {
      if (slice.value && slice.value !== entry.version) continue;
      if (category.value && category.value !== entry.category) continue;
      const clips = entry.clips.filter(clip => !lighting.value || clip.fancyLighting === (lighting.value === 'on'));
      if (clips.length) entries.push({ ...entry, clips });
    }
    entries.sort((a, b) => {
      const left = state.itemById.get(a.id);
      const right = state.itemById.get(b.id);
      if (sort.value === 'tier') return right.tier - left.tier;
      if (sort.value === 'name') return left.text[0].localeCompare(right.text[0]);
      // Stable sort retains release and item order for matching dates.
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    for (const video of el.animationList.querySelectorAll('video')) {
      video.pause();
      state.videoObserver?.unobserve(video);
    }
    el.animationList.replaceChildren(...entries.map((entry, i) => buildEntry(entry, i, true)));
    document.getElementById('animation-count').textContent = `${entries.length} of ${state.recorded.length} recorded`;
    const empty = document.getElementById('animation-empty');
    empty.hidden = entries.length > 0;
    if (state.recorded.length) {
      empty.querySelector('h2').textContent = 'No matching recordings';
      empty.querySelector('p').textContent = 'Reset the filters to see every recorded item.';
    }
  }

  function renderSlices() {
    setupVideoObserver();
    el.devlogSlices.replaceChildren();

    for (const sl of state.showcase.slices) {
      const section = makeEl('section', 'slice-section');
      section.id = `slice-${sl.id}`;
      section.setAttribute('aria-labelledby', `heading-${sl.id}`);

      const headerWrap = makeEl('div', 'wrap');
      const head = makeEl('div', 'slice-head');
      const titleGroup = makeEl('div', 'slice-title-group');
      const h2 = makeEl('h2', '', sl.title);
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
    el.wikiCount.textContent = `${items.length} of ${total} entries`;

    if (items.length === 0) {
      el.wikiGrid.replaceChildren();
      el.wikiGrid.hidden = true;
      el.wikiEmpty.hidden = false;
      if (state.filters.clipOnly && !state.recorded.length) {
        el.emptyTitle.textContent = 'No arena clips published yet';
        el.emptyBody.textContent =
          'Wave 1 60 fps MP4 clips (FancyLighting ON at night) will appear here once recorded in the arena. Reset filters to browse all 172 catalog entries or view the 12 V2 Featured entries.';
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
      const btn = makeEl('button', 'wiki-cell');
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
    const chip = makeEl('button', 'recipe-chip');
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
    el.dialogCopyStatus.textContent = '';
    setButtonIconLabel(el.dialogCopy, 'copy', 'Copy link');
    el.dialogCopy.onclick = () => copyCanonicalLink(`#item/${item.id}`, el.dialogCopy, el.dialogCopyStatus, 'Copy link');
    el.dialogClose.replaceChildren(makeIcon('close'));

    el.dialogBody.replaceChildren();
    const sc = state.showcaseById.get(item.id);

    // Left main column
    const mainCol = makeEl('div', 'dialog-main');
    const titleBlock = makeEl('div', 'dialog-main-block');
    const h2 = makeEl('h2', 'dialog-item-title', item.text[0]);
    h2.id = 'dialog-title';
    titleBlock.appendChild(h2);
    mainCol.appendChild(titleBlock);

    if (sc) {
      const mediaBlock = makeEl('div', 'dialog-main-block');
      mediaBlock.appendChild(makeEl('h3', 'dialog-sec-title', 'Showcase Preview'));
      mediaBlock.appendChild(buildMediaPlate(item, sc.entry, { inDialog: true, eager: true }));
      mainCol.appendChild(mediaBlock);
    }

    if (item.text[1] && item.text[1].trim()) {
      const tipBlock = makeEl('div', 'dialog-main-block');
      tipBlock.appendChild(makeEl('h3', 'dialog-sec-title', 'Tooltip'));
      const tipP = makeEl('p', 'tooltip-text');
      tipP.appendChild(parseTooltipFragment(item.text[1]));
      tipBlock.appendChild(tipP);
      mainCol.appendChild(tipBlock);
    }

    if (item.text[2]) {
      const shiftBlock = makeEl('div', 'dialog-main-block');
      shiftBlock.appendChild(makeEl('h3', 'dialog-sec-title', 'Detailed Notes (Shift)'));
      const shiftP = makeEl('p', 'tooltip-text');
      shiftP.appendChild(parseTooltipFragment(item.text[2]));
      shiftBlock.appendChild(shiftP);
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
            ul.appendChild(makeEl('li', '', m));
          } else if (m && m.item) {
            ul.appendChild(makeEl('li', '', `${m.count || 1}× ${m.item}`));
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
    el.dialog.scrollTop = 0;
  }

  function closeItemDialog(updateHash = true) {
    if (el.dialog.open) {
      el.dialog.querySelector('video')?.pause();
      el.dialog.close();
    }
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
      el.dialog.querySelector('video')?.pause();
      el.dialog.close();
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
          if (entry.clips.length) state.recorded.push(entry);
          state.showcaseById.set(entry.id, { slice: sl, entry });
        }
      }

      el.footerLegal.textContent = meta.legalLine;
      el.footerMeta.textContent = `${meta.displayName} v${meta.version} · ${meta.totalItems} items + Prismatic Anvil · Synced ${meta.syncDate}`;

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
