# Design System — Archival Forge Broadsheet & Field Codex

This document defines the v2 replacement visual world for **League of Terraria — Devlog, Animations & Wiki**, replacing the discarded v1 dark SaaS dashboard (`Segoe UI`, navy `#0b1019`, rounded glowing pills, 2×2 KPI card).

## Physical Scene & Surface Modes

A printed workshop field guide and iron-bound ledger laid open beside a Terraria test rig under warm daylight—flat warm archival parchment for reading and scanning stats, punctuated by stark obsidian specimen plates and a full-bleed forge-iron spotlight band so pixel-art sprites and future 60 fps combat clips sit against deep true dark without glare.

- **Devlog (`#`, `#devlog`, `#release/<slice-id>`):** `Experience` / `Read` mode. Editorial broadsheet pacing: obsidian masthead, sharp metadata ledger strip, asymmetric hero with a museum-grade `4×2` specimen tray on the left and numbered index ledger on the right, full-bleed obsidian Spotlight band for The Darkin Blade and Black Hole Gauntlet, hairline-ruled highlight rows, and collapsed `<details>` ledger for `V2-S1` foundation notes.
- **Animations (`#animations`, `#animations/<id>`)** lists recorded items by update date with a ruled filter ledger. The three tabs stack below the brand on small screens. Counts represent distinct recorded items and catalog entries.
- **Wiki (`#wiki`, `#item/<id>`):** `Operate` / `Read` mode. Dense, calm, hairline-ruled archival catalog index with zero nested boxes, crisp filter ledger strip, clean empty state, and a native `<dialog>` Terraria-style broadsheet Infobox with two-way clickable recipe/upgrade links.

## Color Palette & Measured Contrast

Restrained archival forge palette (zero neon, zero gradients, zero glass/blur):

| Token | Hex | Role | Verified Contrast |
| --- | --- | --- | --- |
| `--vellum` | `#F2EDE2` | Primary page ground & light ledger surface | Base light surface |
| `--vellum-alt` | `#E8E1D2` | Filter bar, recessed ledger rows, fallback plate | Alternate light surface |
| `--obsidian` | `#0B0E14` | Header band, footer band, sprite wells, standard media plates | Base dark surface |
| `--iron` | `#13171E` | Primary ink on light; full-bleed Spotlight band | `15.39:1` AAA on `--vellum`, `13.80:1` AAA on `--vellum-alt` |
| `--iron-plate` | `#07090D` | Specimen/video plate inside the dark Spotlight band | Recessed true-dark frame |
| `--ink-2` | `#2C333F` | Body prose and table values on light | `10.89:1` AAA on `--vellum`, `9.76:1` AAA on `--vellum-alt` |
| `--ink-3` | `#4A515E` | Muted metadata, captions, secondary labels on light | `6.84:1` AA on `--vellum`, `6.13:1` AA on `--vellum-alt` |
| `--on-dark` | `#F2EDE2` | Primary text on `--obsidian` / `--iron` | `16.55:1` AAA on `--obsidian`, `15.39:1` AAA on `--iron` |
| `--on-dark-2` | `#C8C2B5` | Secondary metadata on `--obsidian` / `--iron` | `10.89:1` AAA on `--obsidian`, `10.13:1` AAA on `--iron` |
| `--bronze` | `#7D5410` | Primary accent ink on light (active marks, links, tier refs) | `5.71:1` AA on `--vellum`, `5.13:1` AA on `--vellum-alt` |
| `--brass` | `#D9B25F` | Primary accent on dark (`--obsidian` / `--iron`) & inverted stamp | `9.64:1` AAA on `--obsidian`, `8.97:1` AAA on `--iron` |
| `--oxblood` | `#8F2024` | `WIP` stamp, damage emphasis, alert accent on light | `7.49:1` AAA on `--vellum`, `6.72:1` AA on `--vellum-alt` |
| `--oxblood-dark` | `#E88284` | `WIP` stamp / alert ink on dark | `6.81:1` AA on `--iron` |
| `--verdigris` | `#155B51` | `READY` / `RECORDED` status ink & heal emphasis on light | `6.80:1` AA on `--vellum` |
| `--verdigris-dark` | `#63C9B9` | `READY` / `RECORDED` status ink on dark | `9.06:1` AAA on `--iron` |

### Terraria Tooltip Color Mapping (Light Ground Classes)

Raw `[c/RRGGBB:text]` tags are parsed without inline styles and mapped to light-ground accessible classes:

- `6EE7B7` → `.tt-c-6ee7b7` (`#155B51`, `6.80:1`)
- `9AA0A6` → `.tt-c-9aa0a6` (`#4A515E`, `6.84:1`)
- `FFB38A` → `.tt-c-ffb38a` (`#8F2024`, `7.49:1`)
- `FFD166` → `.tt-c-ffd166` (`#7D5410`, `5.71:1`)
- `FFE58A` → `.tt-c-ffe58a` (`#6E480A`, `>6.5:1`)

## Typography & Self-Hosted Webfonts

All fonts are **Latin-subset `.woff2` files** under **SIL Open Font License 1.1**, self-hosted in `public/assets/fonts/` (`font-src 'self'`, `font-display: swap; font-synthesis-weight: none;`, zero external requests):

| Role | Family | Weights | Use |
| --- | --- | --- | --- |
| Display (`--font-display`) | **Spectral** | `600`, `700`, `500 italic` | Brand mark, `<h1>`–`<h3>`, spotlight title, dialog item title |
| Body / UI (`--font-body`) | **Source Sans 3** | `400`, `500`, `600`, `700` | Body prose, nav, buttons, filters, infobox tables, wiki grid |
| Data Mono (`--font-mono`) | **JetBrains Mono** | `400`, `500` | Strictly internal IDs (`black_hole_gauntlet`), shader/script filenames (`LoLAuraRing.fx`), version stamps in data tables |

Preloaded in `<head>`: `spectral-700.woff2`, `source-sans-3-400.woff2`, `source-sans-3-600.woff2`.

### Scale & Reading Rules

- `h1`: `clamp(1.9rem, 1.35rem + 1.8vw, 3rem)` / `1.12`, `Spectral 700`, `letter-spacing: -0.02em`, `text-wrap: balance`.
- `h2`: `clamp(1.35rem, 1.12rem + 0.7vw, 1.8rem)` / `1.2`, `Spectral 700`, `letter-spacing: -0.015em`.
- `h3`: `clamp(1.2rem, 1.05rem + 0.45vw, 1.5rem)` / `1.24`, `Spectral 700`, `text-wrap: balance`.
- Body: `1rem` (`16px`) / `1.6`, `Source Sans 3 400`, measure `45–65ch`, `text-wrap: pretty`.
- Small / meta / controls: `0.8125rem`–`0.9375rem`, `font-variant-numeric: tabular-nums` on all dates, counts, DPS, prices, indices, and IDs.
- Light text on dark (`--iron` / `--obsidian`): `line-height: 1.62`, `letter-spacing: 0.005em`, slight weight boost where needed.

## Geometry, Rules & Pixel Art

- **Strict `0px` radius** across header, ledger bar, specimen plates, buttons, inputs, tags, wiki cells, and `<dialog>`.
- **Hairline ledger rules only:** `1px solid rgba(19, 23, 30, 0.20)` internal dividers and `1.5px`/`2px solid #13171E` structural edges. Zero `box-shadow` halos, zero nested floating cards, zero gradient text, zero glass/blur, zero one-sided accent bars.
- **Zero hover drift:** Nav tabs, jump rows, buttons, and wiki cells never shift `x`, `y`, `width`, or `height` on hover (`dx=0, dy=0, dw=0, dh=0`).
- **Icons:** Authored inline SVGs with consistent `1.75px` stroke width (`stroke-linecap: square; stroke-linejoin: miter`). Zero Unicode emoji or arrows used as icons.
- **Pixel art:** Every sprite renders with `image-rendering: pixelated; image-rendering: crisp-edges;`, sized via HTML `width`/`height` integer multiples of the sprite's true PNG dimensions (`[w, h]`) so non-square sprites (e.g. `rapid_firecannon` `44×32`) are never stretched. Zero badges or text overlaid on top of any sprite or video frame.
- **Browser surfaces themed:** `::selection` (brass on obsidian), `scrollbar-width: thin; scrollbar-color`, `accent-color` / `caret-color` (bronze), sharp `3px solid` `:focus-visible` outlines (`#7D5410` on light, `#D9B25F` on dark), `text-underline-offset: 3px`.

## Media Plate Component

- Sharp `16:9` `#0B0E14` (or `#07090D` inside Spotlight) frame with controls strictly **below** the frame (never overlaid).
- When `clips[]` is empty on Devlog or Wiki: displays the centered integer-scaled pixel sprite above a crisp geometric 10-tile ground ruler at the bottom edge, and a hairline-bordered status strip below (`Arena clip pending · 60 fps MP4` + script filename if present).
- When a take exists: `<video muted loop playsinline preload="none" poster="...">`, `IntersectionObserver` auto-play at ≥35% visibility (disabled under `prefers-reduced-motion: reduce` and `saveData: true`). Below-plate bar carries `Play / Pause` (`aria-pressed`), `1× / 0.5×` speed toggle, `Auto-loop · muted` note, `Open clip`, and tabular metadata (`60 fps · FL ON · Night · <tag>`).
- Multiple takes use labeled, square `aria-pressed` buttons between the plate and controls. Each take supplies its MP4, poster, lighting and tag. The arena standard is FancyLighting ON at night.
- On `<video>` `error` (or source failure): reveals a clean non-overlapping fallback plate with a clear English recovery message (`Clip failed to load — open the direct MP4 or check the arena export.`).

## Anti-Slop Bans

- No eyebrow / kicker lines above headings (`<p class="eyebrow">` banned).
- No 2×2 hero KPI stat-tile card.
- No rounded pill soup or glowing borders.
- No decorative monospace on headings, labels, or buttons.
- No `VI / EN` toggle or Vietnamese UI strings in `public/`.
- No inline `style="..."`, inline `<script>`, inline `<style>`, `on*=` handlers, or `innerHTML`.
