# Design System — Archival Forge Broadsheet & Field Codex

This document defines the v2 replacement visual world for **League of Terraria — Devlog, Animations & Wiki**, replacing the discarded v1 dark SaaS dashboard (`Segoe UI`, navy `#0b1019`, rounded glowing pills, 2×2 KPI card).

## Physical Scene & Surface Modes

A printed workshop field guide and iron-bound ledger laid open beside a Terraria test rig under warm daylight—flat warm archival parchment for reading and scanning stats, punctuated by stark obsidian specimen plates and a full-bleed forge-iron spotlight band so pixel-art sprites and future 60 fps combat clips sit against deep true dark without glare.

- **Devlog (`#`, `#devlog`, `#release/<slice-id>`):** `Experience` / `Read` mode. Editorial broadsheet pacing: obsidian masthead, sharp metadata ledger strip, asymmetric hero with a museum-grade `4×2` specimen tray on the left and numbered index ledger on the right, full-bleed obsidian Spotlight band for The Darkin Blade and Black Hole Gauntlet, hairline-ruled highlight rows, and collapsed `<details>` ledger for `V2-S1` foundation notes.
- **Animations (`#animations`, `#animations/<id>`)** lists recorded items by update date with a labeled filter bar and a global Night / Day default scene. The three tabs stack below the brand on small screens. Counts represent distinct recorded items and catalog entries.
- **Wiki (`#wiki`, `#item/<id>`):** `Operate` / `Read` mode. Dense, calm, hairline-ruled archival catalog index with zero nested boxes, labeled filter bar, clean empty state, and a native `<dialog>` Terraria-style broadsheet Infobox with two-way clickable recipe/upgrade links.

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

A single stacked plate, themed by custom properties (`--mp-bg`, `--mp-surface`, `--mp-surface-alt`, `--mp-fg`, `--mp-fg-muted`, `--mp-rule`, `--mp-hair`, `--mp-accent`, `--mp-accent-fg`). `.spotlight-band .media-plate` overrides only those variables, so every button, switcher, scrubber and badge inside the dark band inherits the dark palette. The plate is a container (`container-type: inline-size`) and adapts at `560px` and `340px` of its own width, so the Infobox column and 390/360px phones use the same layout with no orphan rows.

Rows, top to bottom (controls are never overlaid on the frame):

1. **Frame:** sharp `16:9` frame. Clicking the frame toggles Play / Pause.
2. **Takes** (only when `clips.length > 1`): equal-width segmented tabs, active take filled brass.
3. **Scene:** `Scene` segmented `Night | Day` on the left, plain-language spec on the right (`60 fps · Fancy Lighting ON · Glass sky`). A take without a Day clip shows a disabled `Day` (tooltip `Day clip pending`) and a `Night only` status when the Day scene is requested.
4. **Timeline:** native `input[type=range]` scrubber (one step = one encoded frame, square brass thumb, hairline track) with a tabular mono timecode (`0:01.4 / 0:04.2`). Dragging pauses and restores on release.
5. **Controls:** `Play / Pause` (stable solid button, no `aria-pressed`), `−1f` / `+1f` frame steppers, `0.25× | 0.5× | 1×` speed group, and a ghost `Open MP4` link. Speed carries across takes and scenes.

A trigger callout chip (`RMB · World Ender`, `Passive · Combat Aura`) sits above the bullets on Devlog and Animations cards and in the Infobox, and follows the selected take.

When `clips[]` is empty: the centered integer-scaled pixel sprite over a 10-tile ground ruler, and a hairline status strip (`Arena clip pending · 60 fps MP4`).

### Night / Day comparison

Each take has `variants: { night, day }`. The Animations toolbar sets the default scene for every player; each plate can flip its own. A scene switch loads the new clip in a second, hidden `<video>` (CSS class swap, no inline styles), seeks to the same time, and swaps only once a frame is ready, so there is no black flash. Time (or `anchorFrame` when both variants have it), speed and play/pause state carry over.

### Reliable loader

- **On demand:** a card shows only its poster until it is near the viewport (or inside the open dialog). Only then does it set `video.src`. Leaving the viewport or hiding the tab pauses it and detaches the source (`removeAttribute('src'); load()`), so only one to three decoders exist at once rather than 24.
- **Automatic recovery:** on a real `<video>` error the player fetches the whole file (plain HTTP `200`, no `206 Range` requests) and plays it from a same-origin Blob URL at the same timestamp. Detach events are ignored. A per-player generation guard stops stale callbacks from overwriting a newer selection. A 9 s load watchdog treats a silent stall as an error.
- **Real failure only:** if the fetch fails too (404, offline), a strip appears below the poster with `Clip failed to load` and a `Retry` button. `Open MP4` stays enabled and the poster stays visible.
- CSP allows this with `media-src 'self' blob:`. Blob URLs are cached (max 6) and revoked when evicted.
- Autoplay at ≥35% visibility, disabled under `prefers-reduced-motion: reduce` and `saveData: true`. A user's take switch starts playback unless reduced motion is on. The Dialog pauses background players while open.

## Button System

Four tiers, all `0px` radius, `44px` minimum targets, color-only hover (no movement), `3px` focus outlines.

| Tier | Class | Use |
| --- | --- | --- |
| Primary | `.btn-primary` | One action per context: `Play`, `Open in Wiki` on the spotlight, `Retry`, empty-state `Reset filters`, hero `Watch N animations` |
| Secondary | `.btn-secondary` | `Open in Wiki`, `Copy link`, `−1f` / `+1f`, `Browse all N items` |
| Segmented | `.seg` / `.seg-btn` | Take, Scene, Speed, and Wiki `Show only` toggles. Active state is a brass fill, bold text and a 3px inner bottom bar, not color alone |
| Ghost | `.btn-ghost` | `Reset` (disabled when no filter is active), `Open MP4` |

## Filter Bars

Each control is a hairline-ruled cell with a small-caps label stacked above it (no overlapping text). Animations: `Slice`, `Category`, `Sort`, `Default Scene Night | Day`, `Reset`. Wiki: search and sort, then `Tier`, `Slot`, `Source`, a `Show only` group (`V2 Featured`, `Has Clip`), and `Reset`. The count line shows the number of active filters (`3 of 12 recorded · 2 filters active`). On narrow screens the cells collapse to two columns and the toggle and `Reset` cells span the full width.

## Anti-Slop Bans

- No eyebrow / kicker lines above headings (`<p class="eyebrow">` banned).
- No 2×2 hero KPI stat-tile card.
- No rounded pill soup or glowing borders.
- No decorative monospace on headings, labels, or buttons.
- No `VI / EN` toggle or Vietnamese UI strings in `public/`.
- No inline `style="..."`, inline `<script>`, inline `<style>`, `on*=` handlers, or `innerHTML`.
