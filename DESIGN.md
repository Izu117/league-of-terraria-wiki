# Design System — Runeterra Hextech Forge × Terraria Pixel Craft

This document defines the v3 visual world for **League of Terraria — Devlog, Animations & Wiki**, replacing the discarded v2 light parchment broadsheet.

## Aesthetic Direction & Modes

A dark forged-brass Runeterra armory paired with crisp Terraria pixel craft: deep Hextech obsidian and midnight-navy plates (`#060A10`, `#090E16`, `#0F1724`, `#141F30`), antique brass/gold metalwork (`#6E5428`, `#C8AA6E`, `#E6C884`), arcane Hextech teal conduits (`#0AC8B9`, `#5CE5D8`), and authentic Terraria `T0`–`T10` rarity-tier accents.

- **Devlog (`#`, `#devlog`, `#release/<slice-id>`):** `Experience` / `Read` mode. Sticky obsidian/brass masthead with diamond rule, release metadata strip, asymmetric hero with a `4×2` rarity-lit flagship specimen pedestal vault, prominent global **Day / Night** preview ribbon (Day default), dynamic release slice stack with full-width Hextech Sanctum spotlight bands (`wide: true`), and collapsed `V2-S1` foundation notes.
- **Animations (`#animations`, `#animations/<id>`):** Filterable gallery of all recorded items with slice/category/sort controls, global **Day / Night** scene toggle, and stacked 60 fps media plates.
- **Wiki (`#wiki`, `#item/<id>`):** `Operate` / `Read` mode. Labeled filter forge bar (search, sort, tier, slot, source, `V2 Featured`, `Has Clip`), responsive 1–4 column armory grid with rarity-tinted specimen wells, and a native `<dialog>` Terraria Tooltip × Hextech Infobox drawer.

## Color Palette

| Token | Hex | Role |
| --- | --- | --- |
| `--bg-void` | `#060A10` | Video frames, sprite wells, toolbar recess, dialog backdrop base |
| `--bg-abyss` | `#090E16` | Primary page canvas with subtle top teal/brass atmospheric depth |
| `--bg-plate` | `#0F1724` | Entry cards, filter forge, wiki slot cards, infobox column |
| `--bg-plate-alt` | `#141F30` | Recessed control bars, hover surfaces, secondary buttons |
| `--bg-plate-high` | `#1B2940` | Pressed/elevated hover states |
| `--gold-deep` | `#6E5428` | Structural dividers and engraved inner borders |
| `--gold-border` | `#8B6B35` | Outer plate borders and Hextech rims |
| `--gold` | `#C8AA6E` | Primary brass accent, active toggles, diamond pins, triggers |
| `--gold-bright` | `#E6C884` | Display headings, active links, hover highlights |
| `--teal` / `--teal-bright` | `#0AC8B9` / `#5CE5D8` | Live `MP4` / `Ready` status, nav counts, take indicator |
| `--ink` / `--ink-2` / `--ink-3` | `#F0E6D2` / `#C8C0AE` / `#93A1B5` | Primary warm ivory, body copy, muted metadata |
| `--crimson` / `--crimson-bright` | `#C83E4D` / `#FF8A95` | `WIP` badges and load errors |
| `--emerald` / `--emerald-bright` | `#1FA37A` / `#6EE7B7` | Copied confirmation and heal tooltip text |

### Terraria Rarity Tiers (`T0`–`T10`)

Applied via `.tier-0` through `.tier-10` on specimen pedestals, devlog entries, wiki slot cards, recipe chips, and the item detail dialog:

- `T0` `#EAE6DC` (White) · `T1` `#8BA8FF` (Blue) · `T2` `#7EE88E` (Green) · `T3` `#FFB969` (Orange) · `T4` `#FFA152` (Amber)
- `T5` `#FF8282` (Light Red) · `T6` `#FF85DF` (Pink) · `T7` `#B6F556` (Lime) · `T8` `#FFE866` (Yellow) · `T9` `#3DE8FF` (Cyan) · `T10` `#FF6B6B` (Red / Endgame)

### Authentic Terraria Tooltip Codes (Dark Ground)

- `6EE7B7` → `#6EE7B7` · `9AA0A6` → `#A0AEC0` · `FFB38A` → `#FFB38A` · `FFD166` → `#FFD166` · `FFE58A` → `#FFE58A`

## Typography & Assets

Self-hosted `.woff2` fonts in `public/assets/fonts/` (zero external CDN calls, strict CSP):

- **Display:** `Spectral` (`600`, `700`, `500 italic`)
- **Body / UI:** `Source Sans 3` (`400`, `500`, `600`, `700`)
- **Data / IDs / Timecodes:** `JetBrains Mono` (`400`, `500`)

All Terraria item sprites render with `image-rendering: pixelated; image-rendering: crisp-edges;` at exact integer multiples preserving native aspect ratios.

## Day Preview Default & Media Plate

- **Day (`"day"`) is the default scene** in HTML and JS (`showcase.mediaStandard?.defaultScene || 'day'`).
- Both the global showcase ribbon, Animations filter bar, and every individual media plate show a **Sun `Day` / Moon `Night`** segmented control with Day on the left.
- Switching scenes swaps seamlessly via a hidden staging `<video>` buffer, preserving timestamp, speed, and play/pause state with zero black flash.
- Multi-clip items (e.g. `aatrox_darkin_blade`, `jhin_whisper`, `yasuo_steel_tempest`, future `V2-S5` weapons) show equal-width take tabs above the scene row.
- Keyboard shortcuts: `D` Day · `N` Night · `Space` Play/Pause active clip · `[` / `]` frame step on focused player · `/` focus Wiki search · `Esc` close item dialog.

## Hard Constraints

- 100% English UI and catalog text (zero Vietnamese diacritics in `public/`).
- Zero inline `style`, inline `<script>`, `on*=` handlers, or `innerHTML` writes.
- Strictly relative `./` URLs for GitHub Pages subpath parity.
- Dynamic rendering supports any number of release slices in `showcase.json`, including upcoming `V2-S5` weapons and pending clips.
