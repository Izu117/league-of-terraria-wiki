# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Zero-build static HTML/CSS/JS served from `public/` and published to GitHub Pages (`.nojekyll`, strictly relative `./` URLs, zero external runtime dependencies). Local preview runs via Python stdlib (`preview.py`). Data syncs deterministically from the mod repo via Python stdlib (`tools/sync_wiki_data.py`).

## Users

Terraria / tModLoader players, mod testers, and curious visitors evaluating **League of Terraria**. They visit to:

- Read concise release notes and visual previews of the V2 combat VFX and item overhaul (`V2-S4`, `V2-S3`, `V2-S2`).
- Look up any of the 171 compiled items plus the **Prismatic Anvil** relic box by name, ID, tier, slot, source, stats, passive/active tooltip, Shift notes, and two-way crafting/upgrade recipe links.
- Share direct canonical links to a specific release slice (`#release/<slice-id>`), item (`#item/<id>`), or view (`#devlog`, `#wiki`).

## Product Purpose

Provide a fast, truthful, self-contained English devlog and searchable item wiki for **League of Terraria** v1.1.0 that works identically on GitHub Pages under the `/league-of-terraria-wiki/` subpath and offline on `127.0.0.1`.

## Positioning

The catalog uses compiled stats, recipes, sprites and English tooltips. Each featured item has a `clips[]` list of labeled MP4 takes with WebP posters and per-take lighting metadata. The arena standard is 60 fps with FancyLighting ON at night.

## Operating Context

- Desktop (`1440×900` primary) and mobile (`390×844`, `360×800`) browsers, viewed on GitHub Pages under `/league-of-terraria-wiki/`.
- Strict offline/CSP posture: zero third-party CDNs, zero Google Fonts runtime requests, zero inline styles/scripts, zero `innerHTML`/`outerHTML`/`insertAdjacentHTML`.
- All gameplay video clips are H.264 `yuv420p` muted 60 fps MP4 (`faststart`) with WebP posters encoded by `tools/encode_showcase.py`; GIFs and raw recordings never ship inside `public/`.

## Capabilities and Constraints

- **100% English UI and catalog** (`<html lang="en">`, `en-US` localization only; no language switcher).
- **Three tabs** group milestones in Devlog (`#devlog`, `#release/<slice-id>`), recorded items in Animations (`#animations`, `#animations/<id>`) and the catalog in Wiki (`#wiki`, `#item/<id>`).
- V2-S4 is ready. All 12 featured items await capture. Only Devlog and the Wiki infobox show pending plates.
- **Pixel-art integrity:** All 172 item sprites render pixelated/crisp-edges at exact integer multiples preserving native aspect ratio (including non-square `rapid_firecannon` at `44×32`).
- **GitHub Pages subpath parity:** Every internal link/asset is strictly relative (`./...`), and canonical copy-link URLs preserve the directory pathname while omitting `index.html` and query parameters.
- **Writable scope:** Strictly contained to the `league-of-terraria-wiki` repository.

## Brand Commitments

- Name: **League of Terraria** (`Devlog, Animations & Wiki`).
- Authoritative brand mark: `public/assets/brand/icon_small.png` (`30×30` pixelated) and `public/assets/brand/icon.png`.
- Mandatory Riot Games notice (verbatim from `description.txt`): `League of Terraria was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.`
- Voice: direct, grounded, sharp indie tModLoader modder prose — no marketing clichés.

## Evidence on Hand

- `public/assets/items/*.png` — 172 compiled item sprites (`32×32` to `66×66`, plus `rapid_firecannon` at `44×32`).
- `public/assets/brand/icon.png`, `public/assets/brand/icon_small.png` — mod emblem icons.
- `public/data/catalog.json`, `public/data/meta.json`, `public/data/showcase.json` — synced SSOT JSON (v1.1.0, `171` items + `prismatic_anvil`, `32` weapons, `12` showcase entries).
- `qa/tmp/out/test_fx-v1.mp4` & poster — synthetic test clip for Playwright video smoke testing only (never shipped in `public/`).
- **Absent (must not be fabricated):** Live Wave 1 arena MP4 captures (`0 / 12` recorded).

## Product Principles

1. **Truth over theater:** Report exact item counts, recorded item counts and release status honestly; never substitute placeholder animations or fake gameplay videos.
2. **Instant reference utility:** Let players jump straight from any devlog entry into its full item infobox and traverse recipes two ways without losing scroll position.
3. **Zero external dependencies:** Ship self-hosted fonts, crisp inline SVG icons, and relative static assets under a strict CSP.
4. **Sharp pixel fidelity:** Treat Terraria sprites as primary artifacts—integer-scaled, aspect-preserved, and free of overlaid badges or text.

## Accessibility & Inclusion

- Semantic HTML5 landmarks, skip link, keyboard navigation (`Esc` closes native `<dialog>` and restores focus), `aria-pressed` on toggle controls, `aria-live="polite"` on dynamic status counts.
- WCAG AA contrast floor (≥ 4.5:1 body/secondary text, ≥ 3:1 large text) across both warm parchment and obsidian contrast bands.
- Respect `prefers-reduced-motion: reduce` (disable transitions/smooth-scroll and prevent video autoplay) and `navigator.connection.saveData === true`.
