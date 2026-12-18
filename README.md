# League of Terraria — Devlog & Item Wiki

Zero-build, offline-first GitHub Pages devlog and item reference for **League of Terraria** (`LeagueOfItemsReborn`, tModLoader). Everything in `public/` is English-only, self-hosted, and uses strictly relative `./` paths so it runs identically on `127.0.0.1` and under `/league-of-terraria-wiki/`.

## Structure

```text
league-of-terraria-wiki/
├─ preview.py                      # Local subpath preview server (not published)
├─ data/showcase.json              # Curated English devlog slices & media wiring
├─ tools/
│  ├─ sync_wiki_data.py            # Syncs en-US SSOT data & PNGs into public/
│  └─ encode_showcase.py           # Immutable 60 fps muted MP4 + WebP poster encoder
├─ .github/workflows/pages.yml     # Publishes ./public to GitHub Pages
├─ qa/                             # Deterministic Playwright verification & contact sheet
└─ public/                         # Deployable static artifact
   ├─ .nojekyll
   ├─ index.html
   ├─ style.css
   ├─ app.js
   ├─ assets/
   │  ├─ brand/                    # icon.png, icon_small.png
   │  ├─ fonts/                    # Self-hosted SIL OFL 1.1 .woff2 (Latin subset)
   │  └─ items/                    # 172 compiled item sprites
   └─ data/                        # catalog.json, meta.json, showcase.json
```

## Self-Hosted Fonts (SIL Open Font License 1.1)

All fonts are Latin-subset `.woff2` files served locally from `public/assets/fonts/` (`font-src 'self'`, zero external requests):

- **Spectral** (`600`, `700`, `500 italic`) — Display serif for masthead, headings, and item titles.
- **Source Sans 3** (`400`, `500`, `600`, `700`) — Body prose, UI controls, wiki ledger, and infobox tables.
- **JetBrains Mono** (`400`, `500`) — Strictly internal item IDs, shader filenames, and clip script paths.

Licensed under the [SIL Open Font License 1.1](https://scripts.sil.org/OFL).

## Local Preview

```powershell
python preview.py
# Open http://127.0.0.1:4173/league-of-terraria-wiki/
```

Supported flags: `--host` (default `127.0.0.1`), `--port` (default `4173`; accepts `0`), `--base-path` (default `/league-of-terraria-wiki`), and `--root` (default `public`).

Behavior matches GitHub Pages project-site routing:

- `GET /` and `GET /league-of-terraria-wiki` return `302 Found` → `/league-of-terraria-wiki/`.
- Any path outside `/league-of-terraria-wiki/` returns `404 Not Found`.
- Every response sends `Cache-Control: no-store`.
- Supports `Accept-Ranges: bytes`, valid single-range `206 Partial Content`, and invalid-range `416 Range Not Satisfiable` (`Content-Range: bytes */<size>`).
- Copy-link buttons build canonical URLs preserving the subpath (e.g. `.../league-of-terraria-wiki/#item/black_hole_gauntlet`), stripping `index.html` and query parameters.

## Sync SSOT Data (English `en-US` Only)

```powershell
python tools/sync_wiki_data.py
python tools/sync_wiki_data.py --check
```

Defaults to the sibling `../LeagueOfItemsReborn` folder (override with `--mod-root <path>` or `LOI_MOD_ROOT`). Reads `Assets/Data/items_compiled.json`, `data/crafting_graph.json`, `data/stats.json`, `data/tiers.json`, `Localization/en-US_Mods.LeagueOfItemsReborn.hjson`, `build.txt`, `description.txt`, compiled item PNGs, `prismatic_anvil.png`, `icon.png`, and `icon_small.png`. Fails immediately if any private path marker or non-English Vietnamese character leaks into `public/data/*.json`.

## Encode Showcase Clips (Immutable 60 fps MP4 + WebP Poster)

Keep raw captures in `raw_clips/` (gitignored) and never commit `.gif` files or fake gameplay clips into `public/`.

```powershell
python tools/encode_showcase.py raw_clips/bhg-raw.mp4 `
  --id black_hole_gauntlet --tag v2-s3 `
  --start 0.3 --duration 4.2 --width 854 --fps 60 --scaler neighbor `
  --strip qa/tmp/bhg-strip.png
```

See [data/clips/README.md](data/clips/README.md) for recording standards (`FancyLighting OFF`, `F11` HUD-less arena captures). After encoding into `public/assets/media/`, wire the `media` object in `data/showcase.json` and run `python tools/sync_wiki_data.py`.

## Deterministic QA Suite

```powershell
python -m py_compile tools/sync_wiki_data.py tools/encode_showcase.py preview.py qa/make_sheet.py
node qa/verify_wiki.mjs
```

Produces sanitized `qa/report.json` and labeled 9-panel `qa/contact-sheet.png` (including desktop hero, dark spotlight, video smoke, wiki index, infobox dialog, broken-video fallback + expanded `<details>`, mobile `390×844` hero & infobox, and `2×` typography/header crop).

## GitHub Pages Deployment

Two supported options:

1. **GitHub Actions (recommended for this repo):** Push to `main`. `.github/workflows/pages.yml` uploads and deploys **only `./public`**. In repository **Settings → Pages**, set **Source** to **GitHub Actions**.
2. **Manual `main / (root)` copy:** In a dedicated public repo (e.g. `league-of-terraria-wiki`), copy **only the contents inside `public/`** into the repo root (`.nojekyll`, `index.html`, `style.css`, `app.js`, `assets/`, `data/`). In **Settings → Pages**, select branch `main` and folder `/ (root)`.

**Never publish** the mod source repo, `raw_clips/`, `.gif` files, `preview.py`, `tools/`, `qa/`, briefs, logs, or local filesystem paths.

## Pre-Public Checklist

- [ ] Review Riot Games *Legal Jibber Jabber* compliance and icon/asset copyright before making the repo public.
- [ ] Finish `V2-S4` in `LeagueOfItemsReborn` and implement `/lolqa arena`.
- [ ] Record all 12 Wave 1 arena clips (`60 fps`, `FancyLighting OFF`, HUD-less), encode with `tools/encode_showcase.py`, wire `data/showcase.json`, and rerun `sync_wiki_data.py --check` + `node qa/verify_wiki.mjs`.
- [ ] Complete Owner visual & playtest review before publishing.
