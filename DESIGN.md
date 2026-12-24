# League of Terraria Wiki: Design System (v5, Dark Calamity Wiki)

A dark game wiki in the spirit of the Calamity Mod Wiki (dark mode), with Terraria inventory item slots. Utility first: crisp slate surfaces, hairlines, rarity-tinted item names, no glow, no poster type.

## Colors

Charcoal, so the footage is the colourful thing on the page; one amber accent.

| Role | Hex |
|---|---|
| Canvas (page, footer) | `#0e0e0f` |
| Sheet (main surface, alt band) | `#151516` |
| Panel (header, infobox, table head, controls) | `#1d1d1f` (hover `#28282b`) |
| Hairline | `#262628`; strong border `#343437` |
| Recess (video well, inputs) | `#0a0a0b` |
| Item slot (Terraria inventory) | `#2c3266` (hover `#3b4386`), 8px radius, inner `#0a0a0b` ring, rarity border |
| Ink / ink-2 / ink-3 | `#f2efe9` / `#c3beb5` / `#948f86` |
| Link / primary | `#f0b455` / `#d99a35` (hover `#c2862a`), text on primary `#17120a` |
| Warning (WIP, errors) | `#ff9a8a` |

Video has no frame or control-bar fill, and is the first thing in the item dialog.

Rarity tints (item names, tier badges, slot borders): T0 `#e6e9ef`, T1 `#9696ff`, T2 `#96ff96`, T3-T4 `#ffc896`, T5 `#ff9696`, T6 `#ff96ff`, T7 `#96ff0a`, T8 `#ffff0a`, T9 `#05c8ff`, T10 `#ff5a86`. All pass 4.5:1 on the sheet.

## Typography

- Atkinson Hyperlegible Next (self-hosted woff2) for everything: nav, headings, item names, tables, body. Title Case, no uppercase display type.
- JetBrains Mono only for numbers: timecodes, damage and use time, tier badges, key hints, internal IDs.
- Scale: page h1 1.5-1.875rem, entry name 1.125rem (flagship 1.5rem), body 1rem, table 0.9375rem, meta 0.75-0.875rem.

## Layout

- Sticky header, 56px desktop / 88px mobile: logo, Devlog / Animations / Wiki, one global Day / Night toggle (Day default; keys `D` / `N`). There are no per-card scene toggles.
- Devlog: compact title, one-line summary and count bar (`172 items + 1 station`, `26 animated items (32 clips)`). The featured weapon follows at once: header, 16:9 clip and playbar all sit above y=880 at 1440x900. Notes sit in a 300px side column.
- Entry header on every card: 36px pixelated slot, item name (links to the wiki dialog), tier badge, class.
- Playbar is one row: Play, scrub, timecode, clip tabs, -1f/+1f, speed (cycle), Open MP4. Container queries compact it (icon-only Play and Open MP4 under 760px, stacked rows under 520px).
- Wiki: full-width table (Item, Tier, Type, Damage & Stats, Source). Names never truncate. Weapons show `245 dmg · 14 use` plus class; accessories show key stats.
- Item dialog: 1060px wide, `#32405a` border, 340px infobox with no-wrap labels. Main column order: tooltip, crafting (crafted from / used in), compact preview. Multi-step recipes render a left-to-right Crafting Tree (item at left, components branch right, orthogonal 2px connectors, 28px pixel sprites, vanilla materials as slate chips with an SVG mark, depth capped at 6 with a visited-set cycle guard) in a horizontally scrolling bordered box, followed by a Total base materials row; 1-step recipes keep the flat chip list. Multi-clip take tabs sit on their own full-width row above the player controls, never ellipsized. Header toggle reads `Arena: Day | Night`. The internal ID sits in the footer.

## Components and rules

- Radius 4px for controls and slots; elevation by hairline only.
- Sprites: `image-rendering: pixelated; image-rendering: crisp-edges`.
- Hover never moves layout; transitions use `cubic-bezier(0.16, 1, 0.3, 1)`.
- Browser surfaces are themed: `::selection`, scrollbar, `:focus-visible`, caret, `tabular-nums`.
- Strict CSP: no inline CSS or JS, no external URLs, DOM built with `createElement` and `textContent` only.
- Copy is player-facing. Never ship tool, review-score or pipeline jargon.

## Motion

- Native only: View Transitions for tab, filter and item dialog changes (item slot morphs into the dialog header); CSS transitions for press, hover, drawer and notes.
- About 420-560ms in, 300ms or less out, `cubic-bezier(0.16, 1, 0.3, 1)`; blur up to 18px only while something moves. Tabs slide in the travel direction, dialog blocks cascade, rows surface on scroll (Owner asked for clearly visible effects).
- Effects and autoplay are always on for every visitor; there is no Effects switch (Owner decision, 2026-12-25).
- Day / Night is one sky switch (sun, moon, stars). It changes the footage and the whole page theme; the change spreads from the switch.

Devlog opening (once per load, under 1s, never blocks input): heading, flagship, copy, then weapon slots. T10 dialogs open with pixel embers in the weapon's own sprite colours; no other tier does.

Story chapter (devlog): closed by default, opened by "How it works" on the article (its footage grows into the stage). Every article first says what to remember and its numbers. One T10 weapon told by scrolling. Sticky stage, text steps beside it (stage on top on phones); the footage changes with the step and nothing hijacks the scroll. Devlog rows reveal in order: name, footage, lines. Do not add a second chapter before the Owner approves the first.

Gaming icons are Terraria's own sprites at native size: class emblem for damage (number coloured by class), Stopwatch for durations, Feral Claws with Terraria's speed word, crafting station. Only the LMB/RMB mouse is drawn, in the emblem palette. Keep a small text label with each icon.
Animations tab: a poster wall with one shared hover preview and one stage. Wiki: rows never fly in; motion lives in the quick card and the recipe tree.

## Mechanics section

- Optional `mechanics` list on a showcase entry: name, trigger, short text and an optional looping clip. Only attach footage that visibly shows that ability.

## One site

- The wiki and devblog are the only site. No separate weapon landing pages (Owner decision, 2026-12-24).
