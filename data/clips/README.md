# Clip Script Templates (`data/clips/`)

Record in the arena with FancyLighting ON, 60 fps and the HUD hidden (F11). The example sequences describe the inputs for individual takes. Keep raw recordings outside `public/`.

Every take is recorded twice when possible: **Night** (the default scene, glass sky at night) and **Day** (same choreography, same camera, same stage, daytime sky). The site pairs them so visitors can flip between scenes on the same frame.

## Arena presets (Terraria-Wiki-style stationary Target Dummy)

- Record in Borderless Fullscreen at `2560×1440` with `MapEnabled = false`. Press `F11` to hide the HUD, set `/lolqa zoom <1.0..2.0>`, and use `/lolqa arena [preset]` for stationary, chaseable `Static` dummies.

Frame every take like a Terraria Wiki damage test: the player stands still on the arena floor and a **stationary Target Dummy** sits at hit distance to the right (or the sides for aura and radial effects). Moving targets make damage text and VFX unreadable.

| Preset | Use for | Setup |
| --- | --- | --- |
| `transform_self` | Transformations and self-buffs (World Ender) | No target needed. Keep the player centered with clear sky above for wings or halos. |
| `melee_arc` | Sweeps, combos, sweetspots (Ult Q1–Q3, Steel Tempest) | Dummy to the right at the weapon's sweetspot distance. |
| `ranged_line` | Shots and projectiles (Curtain Call, Galeforce seekers) | Dummy on the same horizontal line, far enough for the full projectile trail. |
| `aura_ring` | Passive auras (Sunfire, Hollow, Void, Unending, Frozen, Heartsteel) | Dummies on both sides inside the aura radius, so the ring and its hit feedback are both visible. |
| `dash_active` | Dashes and mark detonations (Galeforce, Prowler's Claw) | Dummy at the dash's end point, with the whole path in frame. |

Rules for every preset:

- Use **stationary** Target Dummies placed cleanly at hit distance. Never record `STRAFE` or `ORBIT` movers, because their moving HP text crosses the player and VFX silhouette.
- Use a boss or other moving target only for genuine pull or tether exceptions (for example Black Hole Gauntlet's tether).
- Keep damage numbers off the player's silhouette and off the effect's main shape.
- Use identical player position, camera and dummy placement for the Night and Day recording of the same take.

## Encoding

1. Encode an immutable muted 60 fps H.264 MP4 and WebP poster (plus an optional 4×3 filmstrip for visual review):

   ```powershell
   python tools/encode_showcase.py qa/tmp/raw-black_hole_gauntlet.mp4 `
     --id black_hole_gauntlet --tag v1-s3 `
     --start 0.3 --duration 4.2 --width 854 --fps 60 --scaler neighbor `
     --gop 30 --strip qa/tmp/bhg-strip.png
   ```

   `encode_showcase.py` defaults: `--gop 30` (a keyframe every half second, so seeks and frame stepping stay quick), BT.709 color tags, `yuv420p`, `+faststart`, no audio. For the Day variant of a take, reuse the same `--tag` and add `-day` to the id, for example `--id aatrox_darkin_blade-ult-q123-day --tag v1-s4`.

2. Read the exact frame count from the encoded file (`ffprobe -count_frames -select_streams v:0 -show_entries stream=nb_frames`). Use that number as `frames`, not a rounded duration.

## Schema v3 (`schemaVersion: 3`)

Each clip is a **take** with a `variants` object. Every variant is one MP4 + poster. `trigger` tells the reader which input makes the effect happen, and can sit on the item, on a take, or both. A take-level `trigger` overrides the item's while that take is selected.

```json
{
  "id": "ult-q123",
  "label": "Ult Q1–Q3",
  "trigger": { "key": "LMB ×3", "label": "Sweetspot Combo" },
  "variants": {
    "night": {
      "mp4": "./assets/media/aatrox_darkin_blade-ult-q123-v1-s4.mp4",
      "poster": "./assets/media/aatrox_darkin_blade-ult-q123-v1-s4-poster.webp",
      "durationSec": 4.2,
      "fps": 60,
      "frames": 252,
      "fancyLighting": true,
      "lighting": "Glass sky",
      "width": 854,
      "height": 480,
      "tag": "v1-s4"
    }
  }
}
```

- `variants` accepts `night` and `day`. Declare `day` **only after** its MP4 and poster exist in `public/assets/media/`, because `tools/sync_wiki_data.py` fails on a missing file. A take with only `night` shows a disabled **Day** button with the tooltip "Day clip pending".
- Night and Day variants of one take must share `fps`, `width`, `height` and `fancyLighting`.
- `frames` is optional but should always be set. It must be within 2 frames of `durationSec × fps`. It sizes the frame scrubber and the ±1 frame stepper.
- `anchorFrame` (optional, per variant) marks a matching moment in each scene (for example the first hit). When both variants have one, switching scenes keeps that moment aligned. Otherwise the timestamp is kept.
- `mediaStandard.defaultScene` (`night` or `day`) sets the scene shown before the visitor chooses.
- `lighting` is a short description like `Glass sky`. The scene name comes from the variant key, so don't repeat it in the text.

## Publish

```powershell
python tools/sync_wiki_data.py --mod-root <mod-root> --out public --showcase data/showcase.json
python tools/sync_wiki_data.py --mod-root <mod-root> --out public --showcase data/showcase.json --check --audit-media
```

> Keep optional `--also-gif` exports strictly outside `public/` (for Discord/local sharing only).
