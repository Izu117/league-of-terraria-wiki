# Clip Script Templates (`data/clips/`)

Record in the arena at night with FancyLighting ON, 60 fps and the HUD hidden (F11). The example sequences describe the inputs for individual takes. Keep raw recordings outside `public/`.

1. Encode an immutable muted 60 fps H.264 MP4 + WebP poster (plus optional 4×3 filmstrip for visual review):

   ```powershell
   python tools/encode_showcase.py qa/tmp/raw-black_hole_gauntlet.mp4 `
     --id black_hole_gauntlet --tag v2-s3 `
     --start 0.3 --duration 4.2 --width 854 --fps 60 --scaler neighbor `
     --strip qa/tmp/bhg-strip.png
   ```

2. Set `clips[]` on that item inside `data/showcase.json`:

   ```json
   "clips": [{
     "id": "supernova",
     "label": "Supernova",
     "mp4": "./assets/media/black_hole_gauntlet-v2-s3.mp4",
     "poster": "./assets/media/black_hole_gauntlet-v2-s3-poster.webp",
     "fps": 60,
     "durationSec": 4.2,
     "width": 854,
     "height": 480,
     "tag": "v2-s3",
     "lighting": "Night",
     "fancyLighting": true
   }]
   ```

3. Re-sync and validate:

   ```powershell
   python tools/sync_wiki_data.py
   python tools/sync_wiki_data.py --check
   ```

> Keep optional `--also-gif` exports strictly outside `public/` (for Discord/local sharing only).
