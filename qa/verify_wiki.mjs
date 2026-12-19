import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const publicDir = path.join(root, 'public');
const shotsDir = path.join(here, 'shots');
const reportFile = path.join(here, 'report.json');
const sheetFile = path.join(here, 'contact-sheet.png');
const previewScript = path.join(root, 'preview.py');
const sheetScript = path.join(here, 'make_sheet.py');
const BASE_PATH = '/league-of-terraria-wiki';

const defaultPlaywrightPath = path.join(
  os.homedir(),
  'AppData',
  'Roaming',
  'npm',
  'node_modules',
  '@playwright',
  'cli',
  'node_modules',
  'playwright',
  'index.mjs'
);
const playwrightPath = process.env.PLAYWRIGHT_PATH || defaultPlaywrightPath;
const chromePath = process.env.PROGRAMFILES
  ? path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe')
  : '';
const edgePath = process.env['PROGRAMFILES(X86)']
  ? path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe')
  : '';
const require = createRequire(import.meta.url);

let chromium;
try {
  ({ chromium } = await import(new URL(`file:///${playwrightPath.replaceAll('\\', '/')}`).href));
} catch {
  ({ chromium } = require(playwrightPath.replace(/index\.mjs$/i, 'index.js')));
}

const WIN_DRIVE_PATH_RE = /(?<![A-Za-z0-9])[A-Za-z]:[/\\]/;
const PRIVACY_MARKERS = [
  'ddragon_ref',
  'refs/',
];
try {
  const user = (os.userInfo()?.username || '').trim();
  if (user.length >= 4) PRIVACY_MARKERS.push(user);
} catch {}
for (const part of (process.env.WIKI_PRIVACY_TERMS || '').split(',')) {
  const term = part.trim();
  if (term) PRIVACY_MARKERS.push(term);
}

function findPrivacyHits(text) {
  const hits = [];
  const driveMatch = String(text || '').match(WIN_DRIVE_PATH_RE);
  if (driveMatch) hits.push(`win-drive-path:${driveMatch[0]}`);
  const lower = String(text || '').toLowerCase();
  for (const marker of PRIVACY_MARKERS) {
    if (lower.includes(marker.toLowerCase())) hits.push(marker);
  }
  return hits;
}

const VIET_RE = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/;

const report = {
  taskId: 'WIKI-QA-V3',
  generatedAt: new Date().toISOString(),
  status: 'running',
  summary: { passed: 0, failed: 0 },
  checks: [],
  measurements: {},
  runtimeErrors: [],
  consoleWarnings: [],
  failedRequests: [],
  externalRequests: [],
  hostInjectedRequests: { count: 0, hostnames: [] },
  hostInjectedConsoleErrors: { count: 0, samples: [] },
  privacyHits: [],
  failures: [],
};

const ignoredHosts = (process.env.WIKI_IGNORED_HOSTS || '')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

const injectedHosts = new Set();
function isHostInjected(url) {
  if (ignoredHosts.length === 0) return false;
  const s = String(url || '').toLowerCase();
  if (!s) return false;
  return ignoredHosts.some((host) => s.includes(host));
}
function isIgnoredHostConsoleMsg(text, locUrl = '') {
  if (ignoredHosts.length === 0) return false;
  const s = String(text || '').toLowerCase();
  const loc = String(locUrl || '').toLowerCase();
  return ignoredHosts.some((host) => s.includes(host) || loc.includes(host));
}

function sanitize(raw) {
  let out = raw;
  for (const [val, token] of [
    [root, '<workspace>'],
    [chromePath, '<Chrome>'],
    [edgePath, '<Edge>'],
    [playwrightPath, '<Playwright>'],
    [os.homedir(), '<home>'],
  ]) {
    if (val) {
      out = out.replaceAll(val, token);
      out = out.replaceAll(val.replaceAll('\\', '/'), token);
    }
  }
  return out.replace(/http:\/\/127\.0\.0\.1:\d+/g, 'http://127.0.0.1:<port>');
}

function check(name, ok, details = {}) {
  report.checks.push({ ...details, name, status: ok ? 'PASS' : 'FAIL' });
  if (!ok) report.failures.push({ name, ...details });
  return Boolean(ok);
}

async function killTree(proc) {
  if (!proc?.pid) return;
  try { proc.stdout?.destroy(); } catch {}
  try { proc.stderr?.destroy(); } catch {}
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {}
  } else {
    try { proc.kill('SIGTERM'); } catch {}
  }
  await Promise.race([once(proc, 'exit').catch(() => {}), delay(2000)]);
  proc.unref?.();
}

function startPreview() {
  return new Promise((resolve, reject) => {
    const proc = spawn('python', [previewScript, '--root', publicDir, '--port', '0', '--base-path', BASE_PATH], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let buf = '';
    const timer = setTimeout(() => {
      killTree(proc).finally(() => reject(new Error('preview.py startup timeout')));
    }, 10000);

    proc.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const m = buf.match(/READY\s+(http:\/\/127\.0\.0\.1:(\d+))(\/[^\s]*)/);
      if (m) {
        clearTimeout(timer);
        resolve({ proc, origin: m[1], port: Number(m[2]), baseUrl: `${m[1]}${m[3]}` });
      }
    });
    proc.once('exit', (code) => {
      if (!buf.includes('READY ')) {
        clearTimeout(timer);
        reject(new Error(`preview.py exited early with code ${code}`));
      }
    });
  });
}

function attachListeners(page, label, opts = {}) {
  const { brokenUrl } = opts;
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      const locUrl = msg.location?.()?.url || '';
      if (isIgnoredHostConsoleMsg(text, locUrl) || isHostInjected(locUrl)) {
        report.hostInjectedConsoleErrors.count++;
        if (report.hostInjectedConsoleErrors.samples.length < 5) {
          report.hostInjectedConsoleErrors.samples.push({ label, text: sanitize(text), loc: sanitize(locUrl) });
        }
        return;
      }
      if (locUrl === brokenUrl && ((opts.mode === '404' && text.includes('404'))
        || (opts.mode === 'range' && text.includes('net::ERR_FAILED')))) return;
      report.runtimeErrors.push({ label, type: 'console.error', text: sanitize(text), loc: sanitize(locUrl) });
    } else if (msg.type() === 'warning') {
      report.consoleWarnings.push({ label, type: 'console.warning', text: sanitize(text) });
    }
  });
  page.on('pageerror', (err) => {
    report.runtimeErrors.push({ label, type: 'pageerror', text: sanitize(err.message || String(err)) });
  });
  page.on('requestfailed', (req) => {
    const url = req.url();
    if (isHostInjected(url)) {
      report.hostInjectedRequests.count++;
      try { injectedHosts.add(new URL(url).hostname); } catch {}
      report.hostInjectedRequests.hostnames = [...injectedHosts].sort();
      return;
    }
    if (url.includes('.mp4') && (req.failure()?.errorText === 'net::ERR_ABORTED' || (url === brokenUrl &&
      (opts.mode === '404' || (opts.mode === 'range' && req.failure()?.errorText === 'net::ERR_FAILED'))))) return;
    report.failedRequests.push({ label, url: sanitize(url), reason: req.failure()?.errorText || 'failed' });
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !isHostInjected(res.url())) {
      if (opts.mode === '404' && res.url() === brokenUrl && res.status() === 404) return;
      report.failedRequests.push({ label, url: sanitize(res.url()), status: res.status() });
    }
  });
  page.on('request', (req) => {
    try {
      const url = req.url();
      if (isHostInjected(url)) {
        report.hostInjectedRequests.count++;
        try { injectedHosts.add(new URL(url).hostname); } catch {}
        report.hostInjectedRequests.hostnames = [...injectedHosts].sort();
        return;
      }
      const u = new URL(url);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        if (u.hostname !== '127.0.0.1') {
          report.externalRequests.push({ label, host: u.hostname, url: sanitize(url) });
        }
      }
    } catch {}
  });
}

async function waitImagesDecoded(page) {
  await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')].filter((img) => img.offsetParent !== null);
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return img.naturalWidth > 0 ? img.decode?.().catch(() => {}) : undefined;
        return new Promise((res) => {
          const done = () => res();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 4000);
        });
      })
    );
  });
}

async function checkVisibleImagesAndSprites(page, label, onlyInViewport = false) {
  await waitImagesDecoded(page);
  const stats = await page.evaluate((vpOnly) => {
    const imgs = [...document.querySelectorAll('img')].filter((img) => {
      const r = img.getBoundingClientRect();
      if (img.offsetParent === null || r.width <= 0 || r.height <= 0) return false;
      if (vpOnly) return r.top < window.innerHeight && r.bottom > 0;
      return true;
    });
    const broken = [];
    const blurry = [];
    const stretched = [];
    for (const img of imgs) {
      if (!img.complete || img.naturalWidth <= 0) {
        broken.push(img.getAttribute('src') || 'unknown');
        continue;
      }
      const r = img.getBoundingClientRect();
      const natRatio = img.naturalWidth / img.naturalHeight;
      const renRatio = r.width / r.height;
      if (Math.abs(natRatio - renRatio) > 0.04) {
        stretched.push({ src: img.getAttribute('src'), nat: [img.naturalWidth, img.naturalHeight], ren: [Math.round(r.width), Math.round(r.height)] });
      }
      if (img.classList.contains('pixel-art')) {
        const ir = getComputedStyle(img).imageRendering;
        if (!['pixelated', 'crisp-edges'].includes(ir)) {
          blurry.push({ src: img.getAttribute('src'), imageRendering: ir });
        }
      }
    }
    return { count: imgs.length, broken, blurry, stretched };
  }, onlyInViewport);
  check(`${label}: visible images decoded`, stats.count > 0 && stats.broken.length === 0, stats);
  check(`${label}: pixel-art image-rendering crisp`, stats.blurry.length === 0, stats);
  check(`${label}: sprites maintain aspect ratio`, stats.stretched.length === 0, stats);
}

async function checkOverflow(page, label) {
  const m = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  check(`${label}: no horizontal overflow`, m.scrollWidth <= m.clientWidth, m);
}

async function checkHoverZeroDrift(page, selector, label) {
  const loc = page.locator(selector).first();
  await loc.scrollIntoViewIfNeeded();
  const before = await loc.boundingBox();
  await loc.hover();
  await delay(160);
  const after = await loc.boundingBox();
  const dx = Math.abs(after.x - before.x);
  const dy = Math.abs(after.y - before.y);
  const dw = Math.abs(after.width - before.width);
  const dh = Math.abs(after.height - before.height);
  check(`${label}: zero-drift hover`, dx < 0.5 && dy < 0.5 && dw < 0.5 && dh < 0.5, {
    dx: Number(dx.toFixed(3)),
    dy: Number(dy.toFixed(3)),
    dw: Number(dw.toFixed(3)),
    dh: Number(dh.toFixed(3)),
  });
}

async function scanPrivacy(dir) {
  const exts = new Set(['.html', '.css', '.js', '.mjs', '.json', '.txt', '.svg']);
  const hits = [];

  async function walk(cur) {
    const entries = await readdir(cur, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else if (exts.has(path.extname(ent.name).toLowerCase())) {
        const text = await readFile(full, 'utf8');
        for (const marker of findPrivacyHits(text)) {
          hits.push({
            file: path.relative(publicDir, full).replaceAll('\\', '/'),
            marker,
          });
        }
      }
    }
  }
  await walk(dir);
  return hits;
}

async function checkTabs(page, label) {
  const tabs = await page.locator('.nav-tab').evaluateAll(nodes => nodes.map(node => ({
    href: node.getAttribute('href'),
    text: node.textContent.replace(/\s+/g, ''),
    fits: node.getBoundingClientRect().left >= 0 && node.getBoundingClientRect().right <= innerWidth
      && node.scrollWidth <= node.clientWidth,
  })));
  check(`${label}: three tabs fit with counts`, tabs.length === 3 && tabs.every((tab, i) =>
    tab.fits && tab.href === ['./#devlog', './#animations', './#wiki'][i] &&
    tab.text === ['Devlog', `Animations${items.length}`, 'Wiki172'][i]), { tabs });
  for (const id of ['devlog', 'animations', 'wiki']) {
    await checkHoverZeroDrift(page, '#tab-' + id, label + '-' + id);
  }
  await page.click('#tab-animations');
  await page.locator('#animation-list article').first().waitFor();
  await checkOverflow(page, label + '-animations');
}

const showcase = JSON.parse(await readFile(path.join(publicDir, 'data', 'showcase.json'), 'utf8'));
const items = showcase.slices.flatMap(slice => slice.items);
const clips = items.flatMap(item => item.clips);
const blade = 'aatrox_darkin_blade';
const jhin = 'jhin_whisper';
const ordered = [...items].sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
const aatrox = items.find(i => i.id === blade);
const activeVideo = 'video:not(.is-staging)';
const center = loc => loc.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));

async function geometry(scope, label) {
  const result = await scope.evaluate(root => {
    const errors = [];
    const plates = [...root.querySelectorAll('.media-plate')];
    for (const plate of plates) {
      const video = plate.querySelector('video:not(.is-staging)');
      const box = plate.getBoundingClientRect();
      const controls = [...plate.querySelectorAll('button:not(.media-retry-btn), a, input, .media-time, .media-spec, .media-row-label')];
      const rects = controls.map(c => c.getBoundingClientRect());
      const id = plate.closest('article, dialog').id;
      if (!video || !box.width || plate.scrollWidth > plate.clientWidth) errors.push(id);
      rects.forEach((r,i) => {
        if (!r.width || !r.height || r.top < video?.getBoundingClientRect().bottom ||
            r.left < Math.max(0,box.left) || r.right > Math.min(innerWidth,box.right) ||
            r.bottom > box.bottom || rects.slice(i+1).some(b =>
              b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top)) {
          errors.push([id,controls[i].className,r.toJSON()]);
        }
      });
    }
    return { plates: plates.length, errors, inline: document.querySelectorAll('[style]').length,
      overflow: root.scrollWidth - root.clientWidth };
  });
  check(label + ': stacked controls fit below video without overlap or inline styles',
    result.plates > 0 && !result.errors.length && !result.inline && result.overflow <= 0, result);
}

async function checkGallery(page, label) {
  const rows = page.locator('#animation-list article');
  const reset = page.locator('#animation-filters #animation-reset');
  const matches = async list => (await rows.evaluateAll(nodes => nodes.map(n => n.dataset.itemId))).join() === list.map(i => i.id).join();
  const n = items.length;
  check(label + ': newest first and Reset disabled', await matches(ordered) && await reset.isDisabled()
    && await page.textContent('#animation-count') === n + ' of ' + n + ' recorded');
  await checkVisibleImagesAndSprites(page, label + '-recorded');
  await geometry(page.locator('#animation-list'), label);
  await page.selectOption('#af-slice','v2-s4');
  check(label + ': S4 filter enables Reset', await reset.isEnabled() && await matches(ordered.filter(i => i.version === 'v2-s4')));
  await page.selectOption('#af-category','Aura');
  check(label + ': empty intersection', !await rows.count() && await page.isVisible('#animation-empty')
    && await page.textContent('#animation-empty h2') === 'No matching recordings'
    && await page.textContent('#animation-count') === '0 of ' + n + ' recorded · 2 filters active');
  if (label === 'desktop') await page.screenshot({ caret: 'initial', path: path.join(shotsDir,'desktop-animations-empty.png') });
  await reset.click();
  await page.selectOption('#af-category','Aura');
  check(label + ': Aura filter', await matches(ordered.filter(i => i.category === 'Aura')));
  await reset.click();
  check(label + ': Reset restores gallery', await matches(ordered) && await reset.isDisabled() && await page.isHidden('#animation-empty'));
  await page.click('#animation-scene [data-scene=day]');
  await page.waitForFunction(() => !document.querySelector('#animation-list .is-staging'));
  const defaults = await rows.evaluateAll((nodes,list) => nodes.every((row,i) => {
    const {day,night} = list[i].clips[0].variants;
    return row.querySelector('.media-spec-status').textContent === (day ? '' : 'Night only')
      && row.querySelector('.media-link').href === new URL((day || night).mp4, document.baseURI).href
      && row.querySelector('.media-fallback').hidden;
  }),ordered);
  check(label + ': Day default resolves available scenes and Night only', defaults
    && await page.getAttribute('#animation-scene [data-scene=day]','aria-pressed') === 'true');
  await page.click('#animation-scene [data-scene=night]');
  await page.waitForFunction(() => !document.querySelector('#animation-list .is-staging'));
}

async function waitPlaying(scope) {
  await scope.page().waitForFunction(root => {
    const v = root.querySelector('video:not(.is-staging)');
    return v && !v.paused && !v.error && v.readyState >= 2 && v.currentTime > 0 && !v.seeking;
  }, await scope.elementHandle(), { timeout: 12000 });
}

async function ready(scope, variant) {
  await scope.page().waitForFunction(({root,src}) => {
    const v = root.querySelector('video');
    return v && !root.querySelector('.is-staging') && v.currentSrc === new URL(src,document.baseURI).href
      && !v.error && v.readyState >= 2 && !v.seeking;
  }, {root: await scope.elementHandle(), src: variant.mp4}, { timeout: 12000 });
}

async function assertTake(scope, item, index, scene, rate, label) {
  const clip = item.clips[index];
  const variant = clip.variants[scene];
  await ready(scope, variant);
  const ok = await scope.evaluate((root,{clip,variant,index,scene,rate,trigger,labels}) => {
    const v = root.querySelector('video');
    const takes = [...root.querySelectorAll('.media-takes button')];
    const link = root.querySelector('.media-link');
    const scenes = [...root.querySelectorAll('.media-scene button')];
    return takes.length === (labels.length > 1 ? labels.length : 0)
      && takes.every((b,i) => b.textContent === labels[i] && b.getAttribute('aria-pressed') === String(i === index))
      && scenes.length === 2 && scenes.every((b,i) => b.textContent === ['Night','Day'][i]
        && b.getAttribute('aria-pressed') === String(b.textContent.toLowerCase() === scene))
      && (clip.variants.day ? !scenes[1].disabled : scenes[1].disabled && scenes[1].title === 'Day clip pending')
      && v.poster === new URL(variant.poster,document.baseURI).href && v.playbackRate === rate
      && v.videoWidth === variant.width && v.videoHeight === variant.height
      && link.href === v.currentSrc && link.textContent === 'Open MP4'
      && root.querySelector('.media-spec-text').textContent === variant.fps + ' fps · Fancy Lighting ON · ' + variant.lighting
      && !root.querySelector('.media-spec-status').textContent && root.querySelector('.media-fallback').hidden
      && root.querySelector('.trigger-chip').getBoundingClientRect().height > 0
      && root.querySelector('.trigger-chip').textContent === (typeof trigger === 'string' ? trigger : trigger.key + (trigger.label || ''));
  }, {clip,variant,index,scene,rate,trigger:clip.trigger || item.trigger,labels:item.clips.map(c => c.label)});
  check(label + ': ' + clip.label + ' ' + scene + ' source, poster, trigger, metadata, speed and selection',ok);
}

async function checkTransport(scope,label) {
  const video = scope.locator(activeVideo);
  const play = scope.locator('.media-play-btn');
  const toggle = async (target,paused) => {
    await target.click();
    if (!paused) await waitPlaying(scope);
    check(label + ': ' + (paused ? 'Pause' : 'Play') + ' via ' + (target === play ? 'button' : 'frame'),
      await video.evaluate(v => v.paused) === paused && await play.getAttribute('aria-pressed') === null
      && await play.textContent() === (paused ? 'Play' : 'Pause') && await play.locator('svg').count() === 1);
  };
  await toggle(play,true);
  await toggle(play,false);
  await toggle(video,true);
  await toggle(video,false);
  for (const rate of [0.25,1,0.5]) {
    const button = scope.locator('.media-speed [data-rate="' + rate + '"]');
    await button.click();
    check(label + ': ' + rate + '×', await button.textContent() === rate + '×'
      && await button.getAttribute('aria-pressed') === 'true' && await video.evaluate(v => v.playbackRate) === rate);
  }
}

async function checkSeek(scope,variant,label) {
  const range = scope.locator('input.media-scrub[type=range]');
  const time = scope.locator('.media-time');
  const video = scope.locator(activeVideo);
  const steps = scope.locator('.media-step-btn');
  await steps.last().click();
  check(label + ': step pauses', await video.evaluate(v => v.paused) && (await steps.allTextContents()).join() === '−1f,+1f');
  await range.press('Home');
  const before = await time.textContent();
  await range.press('PageUp');
  const frame = Number(await range.inputValue());
  const t = await video.evaluate(v => v.currentTime);
  const after = await time.textContent();
  check(label + ': native scrub updates frame and tabular timecode', frame > 0 && Math.round(t * variant.fps) === frame
    && await range.getAttribute('style') === null && after !== before
    && await time.evaluate(el => getComputedStyle(el).fontVariantNumeric.includes('tabular-nums')), { before, after, frame, t });
  for (const delta of [1,0]) {
    await steps.nth(delta).click();
    const result = await video.evaluate(v => ({ paused:v.paused,t:v.currentTime }));
    check(label + (delta ? ': +1 frame' : ': −1 frame'), result.paused
      && Math.abs(result.t - t - delta / variant.fps) < 0.002 && Number(await range.inputValue()) === frame + delta,result);
  }
}

async function checkScenes(scope,item,index,label) {
  const video = scope.locator(activeVideo);
  const t = await video.evaluate(v => v.currentTime);
  for (const scene of ['day','night']) {
    await scope.locator('.media-scene button').nth(scene === 'day' ? 1 : 0).click();
    await assertTake(scope,item,index,scene,0.5,label);
    const state = await video.evaluate(v => ({ paused:v.paused,t:v.currentTime }));
    check(label + ': paused ' + scene + ' preserves timestamp', state.paused && Math.abs(state.t-t) <= 0.15,{t,state});
  }
}

async function monitor(page) {
  await page.addInitScript(() => {
    window.mediaStats = {peak:0, alerts:0};
    new MutationObserver(records => {
      const stats = window.mediaStats;
      const live = [...document.querySelectorAll('video[src]')].filter(v => v.getAttribute('src'));
      stats.peak = Math.max(stats.peak, live.length);
      stats.alerts += records.filter(r => r.attributeName === 'hidden' && r.oldValue !== null
        && !r.target.hidden && r.target.matches('.media-fallback')).length;
    }).observe(document,{subtree:true, childList:true, attributes:true, attributeOldValue:true, attributeFilter:['src','hidden']});
  });
}

async function exercise(scope,item,label,dialog=false) {
  await center(scope.locator('.media-plate'));
  await assertTake(scope,item,0,'night',1,label);
  if (dialog) {
    check(label + ': starts paused', await scope.locator(activeVideo).evaluate(v => v.paused)
      && await scope.locator('.media-play-btn').textContent() === 'Play');
    await scope.locator('.media-play-btn').click();
  }
  await waitPlaying(scope);
  if (item.id === blade || item.id === jhin) await checkTransport(scope,label);
  else await scope.locator('[data-rate="0.5"]').click();
  for (const [index,clip] of item.clips.entries()) {
    if (index) {
      await scope.locator('.media-takes button').nth(index).click();
      await assertTake(scope,item,index,'night',0.5,label);
      await waitPlaying(scope);
    }
    if (clip.variants.day || item.id === blade) {
      await checkSeek(scope,clip.variants.night,label + ' ' + clip.label);
      if (clip.variants.day) await checkScenes(scope,item,index,label + ' ' + clip.label);
    }
  }
  if (item.clips.length > 1) {
    await scope.locator('.media-takes button').first().click();
    await assertTake(scope,item,0,'night',0.5,label);
    await waitPlaying(scope);
  }
}

async function checkPlayers(page,label) {
  const row = page.locator('#animation-' + blade);
  await page.waitForSelector('#animation-list video[src]');
  const initial = await page.locator('video[src]:not([src=""])').count();
  check(label + ': initial decoder cap', initial > 0 && initial <= 4,{initial});
  await checkGallery(page,label);
  await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
  await ready(row,aatrox.clips[0].variants.night);
  if (label === 'desktop' || label === 'mobile-390') {
    const filename = label === 'desktop' ? 'desktop-animations-multi.png' : 'mobile-animations.png';
    await page.screenshot({ caret: 'initial', path:path.join(shotsDir,filename)});
  }
  await center(row.locator('.media-plate'));
  await waitPlaying(row);
  await checkHoverZeroDrift(page,'#animation-' + blade + ' .media-play-btn',label + ' player');
  for (const item of ordered) {
    await exercise(page.locator('#animation-' + item.id),item,label + ' ' + item.id);
  }
  const stats = await page.evaluate(() => window.mediaStats);
  check(label + ': scrolling gallery never exceeds four decoders or flashes failure', stats.peak <= 4 && !stats.alerts,stats);
  await center(row.locator('.media-plate'));
  await waitPlaying(row);
  if (label === 'desktop') {
    await row.locator('.hl-actions button').click();
    check('animation copy preserves subpath', await page.evaluate(() => window.copiedLink)
      === new URL('#animations/' + blade, page.url()).href);
  }
  // Keep the playing video in view even when the link is below the mobile fold.
  await row.locator('.hl-actions a').evaluate(a => a.click());
  const dialog = page.locator('#item-dialog[open]');
  await dialog.waitFor();
  check(label + ': Aatrox route suspends gallery',page.url().endsWith('#item/' + blade)
    && await page.evaluate(() => [...document.querySelectorAll('video')].every(v => v.closest('dialog') || v.paused)));
  const recipe = dialog.locator('.mats-list');
  check(label + ': humanized recipe', (await recipe.innerText()).includes('10× Solar Fragment')
    && !(await recipe.innerText()).includes('FragmentSolar'));
  await geometry(dialog,label + ' dialog');
  await exercise(dialog,aatrox,label + ' dialog',true);
  const dialogStats = await page.evaluate(() => window.mediaStats);
  check(label + ': dialog decoder cap and zero transient failures',dialogStats.peak <= 4 && !dialogStats.alerts,dialogStats);
  await checkOverflow(page,label + '-infobox');
  await dialog.evaluate(d => { d.scrollTop = 0; });
  if (label === 'desktop') {
    await page.screenshot({ caret: 'initial', path:path.join(shotsDir,'desktop-infobox.png')});
    await recipe.screenshot({ caret: 'initial', path:path.join(shotsDir,'desktop-recipe.png')});
  } else if (label === 'mobile-390') {
    await center(dialog.locator('.media-plate'));
    await page.screenshot({ caret: 'initial', path:path.join(shotsDir,'mobile-infobox.png')});
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await center(row.locator('.media-plate'));
  await waitPlaying(row);
  await page.locator('#tab-wiki').evaluate(a => a.click());
  await page.locator('#view-wiki').waitFor();
  check(label + ': tab switch pauses hidden players and Esc disposes dialog',
    await page.evaluate(() => !document.querySelector('dialog video')
      && [...document.querySelectorAll('.view-panel[hidden] video')].every(v => v.paused)));
}

async function checkSpotlight(page,label) {
  const spot = page.locator('#entry-' + blade + '.spotlight-band');
  await center(spot.locator('.media-plate'));
  await waitPlaying(spot);
  await geometry(spot.locator('.hl-media'),label + ' spotlight');
  await assertTake(spot,aatrox,0,'night',1,label + ' spotlight');
  const dark = await spot.evaluate(root => {
    const plate = root.querySelector('.media-plate');
    const color = node => {
      const bg = getComputedStyle(node).backgroundColor;
      return bg === 'rgba(0, 0, 0, 0)' && node.parentElement ? color(node.parentElement) : bg;
    };
    const inactive = ['.media-takes','.media-scene','.media-speed'].map(s => color(plate.querySelector(s + ' [aria-pressed=false]')));
    const surface = color(plate.querySelector('.media-controls'));
    const isDark = rgb => /^rgb\(/.test(rgb) && rgb.match(/\d+/g).every(n => Number(n) < 100);
    return isDark(surface) && inactive.every(isDark)
      && getComputedStyle(plate.querySelector('.media-step-btn')).color === getComputedStyle(plate).color;
  });
  check(label + ': dark spotlight takes, scene, speed and controls',dark);
}

function validateManifest(showcase,files) {
  const items = showcase.slices.flatMap(slice => slice.items);
  const clips = items.flatMap(item => item.clips);
  const variants = clips.flatMap(c => Object.values(c.variants || {}));
  const counts = { items: items.length, takes: clips.length, variants: variants.length,
    paired: clips.filter(c => c.variants?.day).length };
  report.measurements.manifest = counts;
  check('schema v3: recorded items, Night and optional Day per take',
    showcase.schemaVersion === 3 && items.length >= 12 && variants.length >= 15
    && new Set(items.map(i => i.id)).size === items.length && items.every(i => i.clips.length)
    && clips.every(c => c.variants?.night && Object.keys(c.variants).every(k => ['night','day'].includes(k)))
    && variants.every(v => v.fps === 60 && v.width === 854 && v.height === 480 && v.fancyLighting === true
      && v.lighting && v.durationSec > 0
      && (v.frames === undefined || (Number.isInteger(v.frames) && v.frames > 0 && Math.abs(v.frames - v.durationSec * v.fps) <= 2))
      && v.mp4.endsWith('.mp4') && v.poster === v.mp4.slice(0,-4) + '-poster.webp'), counts);
  const disk = new Set(files.filter(f => f.startsWith('./assets/media/')));
  const refs = new Set(variants.flatMap(v => [v.mp4, v.poster]));
  const missing = [...refs].filter(f => !disk.has(f));
  const orphaned = [...disk].filter(f => !refs.has(f));
  check('manifest: distinct MP4 and poster per variant, exact media directory',
    refs.size === variants.length * 2 && !missing.length && !orphaned.length, { missing, orphaned });
  return counts;
}

function resolveExecutablePath() {
  if (chromePath && existsSync(chromePath)) return chromePath;
  if (edgePath && existsSync(edgePath)) return edgePath;
  return undefined;
}

let server = null;
let browser = null;

try {
  await mkdir(shotsDir, { recursive: true });

  // 1. Privacy / leak scan across public/
  const hits = await scanPrivacy(publicDir);
  report.privacyHits = hits;
  check('public/: zero privacy or private-path leaks', hits.length === 0, { hitCount: hits.length, hits: hits.slice(0, 5) });

  // Static checks: no root-absolute src="/ or href="/ in index.html / app.js
  const idxHtml = await readFile(path.join(publicDir, 'index.html'), 'utf8');
  const appJs = await readFile(path.join(publicDir, 'app.js'), 'utf8');
  check('public/: no HTML injection or inline styles', !/inner[H]TML|\.style\.|style\s*=|<style\b/i.test(idxHtml + appJs));
  const rootAbsHits = [];
  for (const [name, src] of [['index.html', idxHtml], ['app.js', appJs]]) {
    const m = src.match(/(?:src|href)=["']\/(?!\/)/g);
    if (m) rootAbsHits.push({ name, matches: m });
  }
  check('public/: zero root-absolute src/href paths', rootAbsHits.length === 0, { rootAbsHits });

  const files = (await readdir(publicDir, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => './' + path.relative(publicDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  const banned = files.filter(file => /\.(gif|webm)$/i.test(file));
  check('public/: no GIF or WebM anywhere', !banned.length, { banned });
  const counts = validateManifest(showcase,files);
  console.log(JSON.stringify({ counts, staticFailures: report.failures.map(f => f.name) }));
  if (process.argv.includes('--static-only')) process.exit(report.failures.length ? 1 : 0);

  // 2. Start preview.py and verify subpath + Range parity
  server = await startPreview();
  const { origin, baseUrl } = server;

  const rRoot = await fetch(`${origin}/`, { redirect: 'manual' });
  const rNoSlash = await fetch(`${origin}${BASE_PATH}`, { redirect: 'manual' });
  const rOutside = await fetch(`${origin}/other`, { redirect: 'manual' });
  const rMain = await fetch(`${baseUrl}`, { redirect: 'manual' });
  const r206 = await fetch(new URL(clips[0].variants.night.mp4, baseUrl), { headers: { Range: 'bytes=0-19' } });
  const r206Body = await r206.arrayBuffer();
  const r416 = await fetch(new URL(clips[0].variants.night.mp4, baseUrl), { headers: { Range: 'bytes=999999999-' } });

  check('preview.py: / redirects 302 to subpath', rRoot.status === 302 && rRoot.headers.get('location') === `${BASE_PATH}/`, {
    status: rRoot.status,
    location: rRoot.headers.get('location'),
  });
  check('preview.py: subpath without trailing slash redirects 302', rNoSlash.status === 302 && rNoSlash.headers.get('location') === `${BASE_PATH}/`, {
    status: rNoSlash.status,
    location: rNoSlash.headers.get('location'),
  });
  check('preview.py: path outside subpath returns 404', rOutside.status === 404, { status: rOutside.status });
  check('preview.py: Cache-Control no-store header set', rMain.headers.get('cache-control') === 'no-store', {
    cacheControl: rMain.headers.get('cache-control'),
  });
  check('preview.py: valid Range returns 206 Partial Content', r206.status === 206 && r206Body.byteLength === 20, {
    status: r206.status,
    bytes: r206Body.byteLength,
    contentRange: r206.headers.get('content-range'),
  });
  check('preview.py: invalid Range returns 416 with Content-Range', r416.status === 416 && /^bytes \*\/\d+$/.test(r416.headers.get('content-range') || ''), {
    status: r416.status,
    contentRange: r416.headers.get('content-range'),
  });

  // 3. Launch Chromium
  browser = await chromium.launch({
    headless: true,
    executablePath: resolveExecutablePath(),
    args: ['--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });

  // --- Context A: Desktop 1440x900 ---
  const deskCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  });
  const page = await deskCtx.newPage();
  attachListeners(page, 'desktop');
  await monitor(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async text => { window.copiedLink = text; } },
  }));

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForSelector('#devlog-slices .hl-row', { timeout: 5000 });
  await page.evaluate(() => document.fonts.ready);

  // Fonts check
  const loadedFonts = await page.evaluate(() => {
    const set = new Set();
    for (const f of document.fonts) {
      if (f.status === 'loaded') set.add(`${f.family}:${f.weight}:${f.style}`);
    }
    return [...set].sort();
  });
  report.measurements.loadedFonts = loadedFonts;
  const hasSpectral = loadedFonts.some((f) => f.includes('Spectral'));
  const hasSourceSans = loadedFonts.some((f) => f.includes('Source Sans 3'));
  check('desktop: self-hosted Spectral & Source Sans 3 loaded', hasSpectral && hasSourceSans, { loadedFonts });

  // Anti-slop & English-only DOM checks
  const domAudit = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    langBtns: document.querySelectorAll('#lang-vi, #lang-en').length,
    eyebrows: document.querySelectorAll('.eyebrow').length,
    inlineStyles: document.querySelectorAll('[style]').length,
    headerText: document.querySelector('header')?.innerText || '',
    heroText: document.querySelector('#devlog-hero')?.innerText || '',
    footerText: document.querySelector('footer')?.innerText || '',
  }));
  check('desktop: <html lang="en"> and no VI/EN toggles', domAudit.lang === 'en' && domAudit.langBtns === 0, {
    lang: domAudit.lang,
    langBtns: domAudit.langBtns,
  });
  check('desktop: zero .eyebrow elements & zero inline style attributes', domAudit.eyebrows === 0 && domAudit.inlineStyles === 0, {
    eyebrows: domAudit.eyebrows,
    inlineStyles: domAudit.inlineStyles,
  });
  const vnUiLeak = [domAudit.headerText, domAudit.heroText, domAudit.footerText].some((t) => VIET_RE.test(t));
  check('desktop: zero Vietnamese UI words in header/hero/footer', !vnUiLeak);

  await checkOverflow(page, 'desktop-devlog');
  await checkVisibleImagesAndSprites(page, 'desktop-devlog');
  await checkHoverZeroDrift(page, '.nav-tab', 'desktop-nav-tab');

  // Check ledger values
  const ledgerText = await page.evaluate(() => ({
    items: document.getElementById('ledger-items')?.textContent?.trim(),
    clips: document.getElementById('ledger-clips')?.textContent?.trim(),
  }));
  check('desktop: ledger shows 171 items · 32 weapons and animated count',
    ledgerText.items === '171 items · 32 weapons' && ledgerText.clips === `${items.length} / ${items.length} animated`,
    ledgerText
  );

  check('desktop: live hero caption', await page.textContent('#tray-caption') ===
    `${showcase.hero.caption} · ${items.length} items · ${clips.length} live 60 fps arena clips`);

  // Screenshot 1: Devlog Hero
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'auto' }));
  await delay(120);
  await page.screenshot({ path: path.join(shotsDir, 'desktop-devlog-hero.png'), animations: 'disabled', caret: 'initial' });

  check('Riot legal notice', domAudit.footerText.includes("Riot Games' \"Legal Jibber Jabber\"")
    && domAudit.footerText.includes('Riot Games does not endorse or sponsor this project.'));
  await checkTabs(page, 'desktop');
  await checkPlayers(page,'desktop');
  await page.goto(baseUrl + '#release/v2-s4');
  await page.locator('#slice-v2-s4 #entry-aatrox_darkin_blade').waitFor({ state: 'visible' });
  check('V2-S4 ready with no WIP badges', await page.locator('#slice-v2-s4 .stamp-ready').innerText() === 'READY'
    && await page.locator('.stamp-wip').count() === 0);
  const mobility = await page.locator('#slice-v2-s2 article').evaluateAll(rows => rows.map(row => row.dataset.itemId));
  check('V2-S2 contains only mobility items', mobility.join() === 'galeforce,prowlers_claw', { mobility });

  // Screenshot 2: Dark Spotlight + Highlights
  await checkSpotlight(page,'desktop');
  await page.screenshot({ path: path.join(shotsDir, 'desktop-spotlight.png'), animations: 'disabled', caret: 'initial' });

  const gauntlet = page.locator('#entry-black_hole_gauntlet');
  await center(gauntlet.locator('.media-plate'));
  await waitPlaying(gauntlet);

  // Deep link #release/v2-s3
  await page.goto(`${baseUrl}#release/v2-s3`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#slice-v2-s3', { timeout: 4000 });
  await delay(200);
  check('deep-link #release/v2-s3 visible', await page.locator('#slice-v2-s3').isVisible());

  // Expand & collapse foundation <details>
  const detailsSummary = page.locator('#foundation-summary');
  await detailsSummary.scrollIntoViewIfNeeded();
  await detailsSummary.click();
  await delay(120);
  const detailsOpen = await page.evaluate(() => document.getElementById('foundation-details').open);
  check('devlog: foundation <details> expands cleanly', detailsOpen === true);
  await detailsSummary.click();
  await delay(100);
  const detailsClosed = await page.evaluate(() => document.getElementById('foundation-details').open);
  check('devlog: foundation <details> collapses cleanly', detailsClosed === false);

  // Wiki tab
  await page.click('#tab-wiki');
  await page.waitForSelector('#wiki-grid .wiki-cell', { timeout: 5000 });
  await checkOverflow(page, 'desktop-wiki');
  await checkHoverZeroDrift(page, '#wiki-grid .wiki-cell', 'desktop-wiki-cell');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await delay(120);
  await checkVisibleImagesAndSprites(page, 'desktop-wiki', true);

  const initialCount = await page.locator('#wiki-grid .wiki-cell').count();
  check('desktop-wiki: renders all 172 entries', initialCount === 172, { initialCount });
  await page.screenshot({ path: path.join(shotsDir, 'desktop-wiki.png'), animations: 'disabled', caret: 'initial' });

  // Search "Black Hole"
  await page.fill('#wiki-search', 'Black Hole');
  await delay(80);
  const bhCount = await page.locator('#wiki-grid .wiki-cell').count();
  check('wiki: search "Black Hole" finds item', bhCount >= 1, { bhCount });

  // Tier + Slot
  await page.click('#reset-filters');
  await page.selectOption('#filter-tier', '10');
  await delay(60);
  const t10Count = await page.locator('#wiki-grid .wiki-cell').count();
  await page.selectOption('#filter-slot', 'weapon');
  await delay(60);
  const t10WeaponCount = await page.locator('#wiki-grid .wiki-cell').count();
  check('wiki: Tier + Slot filters narrow catalog cleanly', t10Count > t10WeaponCount && t10WeaponCount > 0, {
    t10Count,
    t10WeaponCount,
  });

  // V2 Featured
  await page.click('#reset-filters');
  await page.click('#toggle-v2');
  await delay(60);
  const v2Count = await page.locator('#wiki-grid .wiki-cell').count();
  check('wiki: V2 Featured shows all featured items', v2Count === items.length, { v2Count });

  // Has Clip counts distinct items, including those with multiple clips.
  await page.click('#reset-filters');
  await page.click('#toggle-clip');
  await delay(60);
  const clipCount = await page.locator('#wiki-grid .wiki-cell').count();
  const emptyVisible = await page.locator('#wiki-empty').isVisible();
  const countText = await page.locator('#wiki-count').textContent();
  check('wiki: Has Clip shows recorded items with MP4 badges', clipCount === items.length && !emptyVisible && countText === `${items.length} of 172 entries · 1 filter active` && await page.locator('#wiki-grid .stamp-mp4').count() === items.length, {
    clipCount,
    emptyVisible,
    countText,
  });
  await page.click('#reset-filters');
  await delay(60);
  check('wiki: Has Clip Reset restores 172 entries', (await page.locator('#wiki-grid .wiki-cell').count()) === 172);

  // Open Infobox dialog #item/black_hole_gauntlet
  await page.goto(`${baseUrl}#item/black_hole_gauntlet`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#item-dialog[open]', { timeout: 4000 });
  await delay(150);
  await checkOverflow(page, 'desktop-infobox');
  const dialogCheck = await page.evaluate(() => ({
    inlineStyles: document.querySelectorAll('#item-dialog [style]').length,
    rawLeak: document.body.innerText.includes('[c/'),
    hasShiftHeading: document.body.textContent.includes('Detailed Notes (Shift)'),
    hasRealTooltip: document.body.textContent.includes('Range 35 tiles. Pull foes'),
    noHoldShiftNoise: !document.body.textContent.includes('Hold Shift for details'),
    hasRoleAttr: document.getElementById('item-dialog').hasAttribute('role'),
    hasAriaModal: document.getElementById('item-dialog').hasAttribute('aria-modal'),
  }));
  check('desktop-infobox: zero inline styles, zero [c/ leak, tooltip & Detailed Notes (Shift) present',
    dialogCheck.inlineStyles === 0 && !dialogCheck.rawLeak && dialogCheck.hasShiftHeading && dialogCheck.hasRealTooltip && dialogCheck.noHoldShiftNoise,
    dialogCheck
  );
  check('desktop-infobox: native <dialog> omits redundant role/aria-modal', !dialogCheck.hasRoleAttr && !dialogCheck.hasAriaModal);

  // Canonical copy URL check
  await page.click('#dialog-copy');
  const copiedUrl = await page.evaluate(() => window.copiedLink);
  check('canonical copy URL preserves subpath & omits index.html/?query',
    copiedUrl.includes(`${BASE_PATH}/#item/black_hole_gauntlet`) && !copiedUrl.includes('index.html') && !copiedUrl.includes('?'),
    { copiedUrl: sanitize(copiedUrl) }
  );

  // Recipe chip navigation
  const chipCount = await page.locator('#item-dialog .recipe-chip').count();
  check('desktop-infobox: has clickable recipe/upgrade chips', chipCount > 0, { chipCount });
  if (chipCount > 0) {
    const targetId = await page.locator('#item-dialog .recipe-chip').first().getAttribute('data-nav-item');
    await page.locator('#item-dialog .recipe-chip').first().click();
    await delay(120);
    const activeId = await page.locator('#dialog-id').textContent();
    check('desktop-infobox: recipe chip navigates cleanly', activeId === targetId, { targetId, activeId });
  }

  // Esc closes Infobox
  await page.keyboard.press('Escape');
  await delay(120);
  check('desktop-infobox: Esc closes dialog cleanly', !(await page.evaluate(() => document.getElementById('item-dialog').open)));
  await deskCtx.close();

  // --- Context B: 2x Crop (Typography, Header & Specimen Sharpness) ---
  const cropCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const cropPage = await cropCtx.newPage();
  attachListeners(cropPage, 'crop-2x');
  await cropPage.goto(baseUrl, { waitUntil: 'networkidle' });
  await cropPage.waitForSelector('#devlog-hero', { timeout: 5000 });
  await cropPage.evaluate(() => document.fonts.ready);
  await delay(150);
  await cropPage.screenshot({
    path: path.join(shotsDir, 'crop-2x-type.png'),
    clip: { x: 0, y: 0, width: 1440, height: 420 },
    animations: 'disabled', caret: 'initial',
  });
  await cropCtx.close();

  // --- Context C: Mobile 390x844 ---
  const mobCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true, reducedMotion: 'no-preference',
    hasTouch: true,
  });
  const mobPage = await mobCtx.newPage();
  attachListeners(mobPage, 'mobile-390');
  await monitor(mobPage);
  await mobPage.goto(baseUrl, { waitUntil: 'networkidle' });
  await mobPage.waitForSelector('#devlog-slices .hl-row', { timeout: 5000 });
  await checkOverflow(mobPage, 'mobile-390-devlog');
  await checkVisibleImagesAndSprites(mobPage, 'mobile-390-devlog');

  const stackOrder = await mobPage.evaluate(() => {
    const h1 = document.getElementById('hero-title').getBoundingClientRect();
    const tray = document.getElementById('specimen-tray').getBoundingClientRect();
    return { h1Bottom: Math.round(h1.bottom), trayTop: Math.round(tray.top) };
  });
  check('mobile-390: hero h1 stacks BEFORE specimen tray', stackOrder.h1Bottom <= stackOrder.trayTop, stackOrder);
  await mobPage.screenshot({ path: path.join(shotsDir, 'mobile-devlog-hero.png'), animations: 'disabled', caret: 'initial' });

  await checkSpotlight(mobPage,'mobile-390');
  await checkTabs(mobPage,'mobile-390');
  await checkPlayers(mobPage,'mobile-390');
  await mobPage.waitForSelector('#wiki-grid .wiki-cell', { timeout: 5000 });
  await checkOverflow(mobPage, 'mobile-390-wiki');
  await mobCtx.close();

  // --- Context D: Mobile 360x800 ---
  const m360Ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
  const m360 = await m360Ctx.newPage();
  attachListeners(m360, 'mobile-360');
  await monitor(m360);
  await m360.goto(baseUrl, { waitUntil: 'networkidle' });
  await m360.waitForSelector('#devlog-slices .hl-row', { timeout: 5000 });
  await checkOverflow(m360, 'mobile-360-devlog');
  await checkSpotlight(m360,'mobile-360');
  await checkTabs(m360,'mobile-360');
  await checkPlayers(m360,'mobile-360');
  await m360.waitForSelector('#wiki-grid .wiki-cell', { timeout: 5000 });
  await checkOverflow(m360, 'mobile-360-wiki');
  await m360.goto(`${baseUrl}#item/black_hole_gauntlet`, { waitUntil: 'domcontentloaded' });
  await m360.waitForSelector('#item-dialog[open]', { timeout: 4000 });
  await checkOverflow(m360, 'mobile-360-infobox');
  await m360Ctx.close();

  const viewport = { width: 1440, height: 900 };
  const rmCtx = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const rmPage = await rmCtx.newPage();
  attachListeners(rmPage, 'reduced-motion');
  await rmPage.addInitScript(() => {
    window.playEvents = 0;
    document.addEventListener('play', () => window.playEvents++, true);
  });
  await rmPage.goto(baseUrl + '#release/v2-s4', { waitUntil: 'networkidle' });
  await rmPage.locator('#entry-' + blade + ' video').scrollIntoViewIfNeeded();
  await delay(300);
  await rmPage.goto(baseUrl + '#animations/' + blade);
  await rmPage.locator('#animation-' + blade).waitFor();
  check('animation deep link brings the requested recording into view',
    await rmPage.locator('#animation-' + blade).evaluate(row => {
      const rect = row.getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0;
    }));
  await rmPage.locator('#animation-' + blade + ' .media-takes button').last().click();
  await ready(rmPage.locator('#animation-' + blade),aatrox.clips[1].variants.night);
  check('reduced motion: Devlog and gallery stay paused', await rmPage.evaluate(() =>
    !window.playEvents && [...document.querySelectorAll('video')].every(v => v.paused)));
  await rmCtx.close();

  const brokenUrl = new URL(aatrox.clips[0].variants.night.mp4,baseUrl).href;
  async function checkRecovery(viewport, mode, inDialog = false) {
    const context = await browser.newContext({viewport,reducedMotion:'no-preference',isMobile:viewport.width < 500});
    const probe = await context.newPage();
    const expected = { brokenUrl, mode };
    const label = viewport.width + (inDialog ? ' dialog ' : ' spotlight ') + mode;
    attachListeners(probe,label,expected);
    await monitor(probe);
    let ranges = 0, plain = 0;
    await probe.route(brokenUrl,async route => {
      const req = route.request();
      const range = await req.headerValue('range');
      if (range) ranges++;
      else if (req.method() === 'GET') plain++;
      if (mode === '404') return route.fulfill({status:404,body:'Not Found'});
      if (range) return route.abort('failed');
      return route.continue();
    });
    let fetched = false;
    probe.on('response', r => {
      if (r.url() === brokenUrl && r.status() === 200 && r.request().resourceType() === 'fetch') fetched = true;
    });
    await probe.goto(baseUrl + (inDialog ? '#wiki' : '#release/v2-s4'),{waitUntil:'networkidle'});
    if (inDialog) await probe.goto(baseUrl + '#item/' + blade);
    const spot = probe.locator(inDialog ? '#item-dialog[open]' : '#entry-' + blade);
    await center(spot.locator('.media-plate'));
    const fallback = spot.locator('.media-fallback');
    if (mode === 'range') {
      if (inDialog) await spot.locator('.media-play-btn').click();
      await waitPlaying(spot);
      check(label + ': failed Range recovers through plain HTTP 200 Blob without alert',
        fetched && ranges > 0 && plain > 0 && await spot.locator('video').evaluate(v => v.currentSrc.startsWith('blob:'))
        && await fallback.isHidden() && await probe.evaluate(() => !window.mediaStats.alerts),{ranges,plain});
    } else {
      await fallback.waitFor({timeout:12000});
      const retry = fallback.getByRole('button',{name:'Retry'});
      const poster = await spot.evaluate(async (root,url) => {
        const v = root.querySelector('video');
        const image = new Image();
        image.src = v.poster;
        await image.decode();
        const link = root.querySelector('.media-link');
        return image.naturalWidth > 0 && v.poster === new URL(url.poster,document.baseURI).href
          && root.querySelector('.media-fallback').getBoundingClientRect().top > v.getBoundingClientRect().top
          && getComputedStyle(v).visibility === 'visible' && link.href === new URL(url.mp4,document.baseURI).href
          && link.textContent === 'Open MP4' && !link.matches('[aria-disabled=true]');
      },aatrox.clips[0].variants.night);
      check(label + ': poster, Retry and Open MP4 remain available', poster && plain > 0
        && await retry.isVisible() && await retry.isEnabled() && await spot.locator('.media-link').isVisible()
        && await fallback.locator('.media-fallback-title').textContent() === 'Clip failed to load'
        && await spot.locator('.media-play-btn').isDisabled());
      if (!inDialog && viewport.width === 1440) await probe.screenshot({ caret: 'initial', path:path.join(shotsDir,'desktop-fallback-details.png')});
      await probe.unroute(brokenUrl);
      expected.mode = null;
      await retry.click();
      await waitPlaying(spot);
      check(label + ': Retry restores playback',await fallback.isHidden() && await spot.locator('.media-play-btn').isEnabled());
      await spot.locator('.media-takes button').nth(1).click();
      await waitPlaying(spot);
      if (!inDialog && viewport.width === 1440) {
        // Independently exercise switching away from a failed take without Retry.
        expected.mode = '404';
        await probe.route(brokenUrl,route => route.fulfill({status:404,body:'Not Found'}));
        await spot.locator('.media-takes button').first().click();
        await fallback.waitFor();
        await spot.locator('.media-takes button').nth(1).click();
        await waitPlaying(spot);
      }
      check(label + ': switching clears fallback',await fallback.isHidden() && await spot.locator('.media-speed button').first().isEnabled());
    }
    await context.close();
  }
  for (const size of [viewport,{width:390,height:844},{width:360,height:800}]) {
    for (const mode of ['range','404']) {
      await checkRecovery(size,mode);
      await checkRecovery(size,mode,true);
    }
  }

  const emptyCtx = await browser.newContext({ viewport });
  const emptyShowcase = structuredClone(showcase);
  for (const slice of emptyShowcase.slices) for (const item of slice.items) item.clips = [];
  await emptyCtx.route('**/data/showcase.json', route => route.fulfill({ json: emptyShowcase }));
  const emptyPage = await emptyCtx.newPage();
  attachListeners(emptyPage, 'empty-gallery');
  await emptyPage.goto(baseUrl + '#animations', { waitUntil: 'networkidle' });
  const empty = await emptyPage.innerText('#animation-empty');
  check('empty gallery: pending caption, zero count and recording queue without plates',
    await emptyPage.isVisible('#animation-empty') && empty.includes('12 V2 items') && empty.includes('HUD-less 60 fps')
    && await emptyPage.textContent('#nav-animations-count') === '0'
    && (await emptyPage.textContent('#tray-caption')).endsWith('pending')
    && await emptyPage.locator('#view-animations .media-plate, #animation-list article').count() === 0);
  await emptyPage.click('#tab-wiki');
  await emptyPage.click('#toggle-clip');
  check('empty wiki: Has Clip shows empty state', await emptyPage.isVisible('#wiki-empty'));
  await emptyPage.click('#empty-reset');
  check('empty wiki: Reset restores 172 entries', await emptyPage.locator('.wiki-cell').count() === 172);
  await emptyCtx.close();

  // Runtime hygiene assertions
  check('runtime: zero console errors & pageerrors', report.runtimeErrors.length === 0, {
    count: report.runtimeErrors.length,
    sample: report.runtimeErrors.slice(0, 5),
  });
  check('runtime: zero console warnings (including CSP)', report.consoleWarnings.length === 0, {
    count: report.consoleWarnings.length,
    sample: report.consoleWarnings.slice(0, 5),
  });
  check('runtime: zero failed network requests', report.failedRequests.length === 0, {
    count: report.failedRequests.length,
    sample: report.failedRequests.slice(0, 5),
  });
  check('runtime: zero external host requests', report.externalRequests.length === 0, {
    count: report.externalRequests.length,
    sample: report.externalRequests.slice(0, 5),
  });
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server?.proc) await killTree(server.proc);
}

report.summary.passed = report.checks.filter((c) => c.status === 'PASS').length;
report.summary.failed = report.checks.filter((c) => c.status === 'FAIL').length;
report.status = report.summary.failed === 0 ? 'PASS' : 'FAIL';

await writeFile(reportFile, sanitize(JSON.stringify(report, null, 2)) + '\n', 'utf8');

// Privacy check on qa/report.json itself
const repText = await readFile(reportFile, 'utf8');
const repPrivacyHits = findPrivacyHits(repText);
if (repPrivacyHits.length > 0) {
  console.error('FAIL: privacy hits in qa/report.json:', repPrivacyHits);
  process.exit(1);
}

// Generate contact sheet AFTER report.json so header shows exact PASS/FAIL counts
execFileSync('python', [sheetScript, '--shots', shotsDir, '--out', sheetFile, '--report', reportFile], {
  cwd: root,
  stdio: 'inherit',
});

console.log(
  JSON.stringify({
    status: report.status,
    passed: report.summary.passed,
    failed: report.summary.failed,
    loadedFonts: report.measurements.loadedFonts || [],
    consoleErrors: report.runtimeErrors.length,
    consoleWarnings: report.consoleWarnings.length,
    privacyHits: report.privacyHits.length,
    reportPrivacyHits: repPrivacyHits.length,
  })
);
if (report.summary.failed > 0) {
  for (const f of report.failures) {
    console.error('FAIL:', f.name, JSON.stringify(f));
  }
  process.exit(1);
}
process.exit(0);
