# Clip Script Templates (`data/clips/`)

This folder stores reproducible recording sequences matching `LeagueOfItemsReborn/tools/run_live_qa.py` (`record --seq @<file>`).

## Standard Arena Capture Defaults

- **Arena command:** `/lolqa arena` (planned alongside `V2-S4` QA tooling; clears terrain to a flat 10-tile ruler backdrop and spawns controlled target dummies).
- **Lighting:** `FancyLighting OFF` by default so shader colors, rim contrast, and `LoLAuraRing.fx` match vanilla tModLoader reliably.
- **HUD:** Press `F11` before recording for clean HUD-less frames.
- **Capture settings:** `1280×720` client, `60 fps`, Zoom `1.25`, no mouse cursor (`-draw_mouse 0`).

## 1-Command Workflow (Encode → Verify → Sync)

1. Record raw footage with `run_live_qa.py` (passing the `seq` array from a template below):

   ```powershell
   python ..\LeagueOfItemsReborn\tools\run_live_qa.py record --hwnd <HWND> --out qa/tmp/raw-black_hole_gauntlet.mp4 --seconds 5.0 --fps 60 --seq @qa/tmp/bhg_seq.json
   ```

2. Encode an immutable muted 60 fps H.264 MP4 + WebP poster (plus optional 4×3 filmstrip for visual review):

   ```powershell
   python tools/encode_showcase.py qa/tmp/raw-black_hole_gauntlet.mp4 `
     --id black_hole_gauntlet --tag v2-s3 `
     --start 0.3 --duration 4.2 --width 854 --fps 60 --scaler neighbor `
     --strip qa/tmp/bhg-strip.png
   ```

3. Set `media` on that item inside `data/showcase.json`:

   ```json
   "media": {
     "mp4": "assets/media/black_hole_gauntlet-v2-s3.mp4",
     "poster": "assets/media/black_hole_gauntlet-v2-s3-poster.webp",
     "fps": 60,
     "version": "1.1.0",
     "fancyLighting": false
   }
   ```

4. Re-sync and validate:

   ```powershell
   python tools/sync_wiki_data.py
   python tools/sync_wiki_data.py --check
   ```

> Keep optional `--also-gif` exports strictly outside `public/` (for Discord/local sharing only).
