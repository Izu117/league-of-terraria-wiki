"""Re-cut published clips closer to the action, from the 1440p originals, up to 1280x720.

  python tools/reframe_clips.py --plan SHEET.png   # match originals, pick crops, preview only
  python tools/reframe_clips.py --apply            # encode, update data/showcase.json, drop old files

One crop per clip, shared by Day and Night, measured on the static-background Night take.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess as sp
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

import capture_showcase as capture

ROOT = capture.WIKI_ROOT
MANIFEST = ROOT / "data/showcase.json"
PUBLIC = ROOT / "public"
TAG = "v3"
CRF = "28"
W, H = 2560, 1440          # crops are planned in this space, whatever size the original is
MIN_W, MAX_W = 1280, 1792  # tight on the action; the far edge of very wide effects is given up
HUD_BOTTOM = 216           # hotbar and buff row end above this line
FLOOR = 770                # arena floor under the player
CHAT_TOP = 1240            # test-command chat lines start below this
# The Sun Disc rises into the HUD row; this window sits between the hotbar and the hearts.
OVERRIDES = {("azir_sand_soldiers", "sun-disc"): (1600, 900, 700, 70)}


def gray(path: Path, rate: str | None = None, at: float | None = None) -> np.ndarray:
    cmd = ["ffmpeg", "-v", "error"]
    if at is not None:
        cmd += ["-ss", str(at)]
    cmd += ["-i", str(path)]
    vf = (f"fps={rate}," if rate else "") + "scale=320:180:flags=area,format=gray"
    cmd += ["-vf", vf] + (["-frames:v", "1"] if at is not None else []) + ["-f", "rawvideo", "-"]
    raw = sp.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, 180, 320).astype(np.int16)


def variants(showcase: dict):
    for section in showcase["slices"]:
        for item in section["items"]:
            for clip in item["clips"]:
                yield item["id"], clip["id"], clip["variants"]


def find_original(item_id: str, published: Path, originals: list[Path]) -> tuple[Path | None, float]:
    """The original whose picture matches the published file (several takes share a name)."""
    want = gray(published, at=2.0)
    best, score = None, 1e9
    for path in originals:
        if item_id not in path.name and item_id.split("_")[0] not in path.name:
            continue
        got = gray(path, at=2.0)
        if len(got) and len(want):
            error = float(np.abs(got[0] - want[0]).mean())
            if error < score:
                best, score = path, error
    return (best, score) if score < 9.0 else (None, score)


def action_box(path: Path) -> tuple[int, int, int, int]:
    frames = gray(path, rate="4")
    moved = np.zeros((180, 320), bool)
    for still in (frames[0], np.median(frames, axis=0)):
        changed = np.abs(frames - still) > 50
        changed &= (changed.mean(axis=(1, 2)) < 0.2)[:, None, None]  # skip full-screen flashes
        moved |= changed.any(axis=0)
    moved[:27] = False          # HUD row
    moved[150:, :100] = False   # chat line
    ys, xs = np.nonzero(moved)
    if not len(xs):
        return 0, 0, W, H
    x0, x1 = np.percentile(xs, (1.5, 98.5))
    y0, y1 = np.percentile(ys, (1.0, 98.5))
    return int(x0 * 8), int(y0 * 8), int(x1 * 8) + 8, int(y1 * 8) + 8


def crop_for(box: tuple[int, int, int, int]) -> tuple[int, int, int, int]:
    x0, y0, x1, y1 = box
    width = max((x1 - x0) + 160, ((y1 - y0) + 120) * 16 / 9, MIN_W)
    width = int(min(width, MAX_W)) // 32 * 32
    height = width * 9 // 16
    x = min(max((x0 + x1) // 2 - width // 2, 0), W - width)
    # The camera keeps the floor mid-screen; drop it to two thirds so the frame is action, not forest.
    y = min(int(FLOOR - 0.66 * height), y0 - 40)
    y = min(max(y, HUD_BOTTOM), CHAT_TOP - height)
    return width, height, x // 2 * 2, y // 2 * 2


def source_crop(path: Path, crop: tuple[int, int, int, int]) -> tuple[tuple[int, int, int, int], int]:
    """Map a planned crop onto this original; never upscale past its own pixels."""
    probe = sp.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                    "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True)
    sw, sh = map(int, probe.stdout.strip().split(","))
    cw, _, cx, cy = crop
    scale = sw / W
    floor = 960 if sw >= 1920 else 854
    width = min(max(int(cw * scale), floor), sw) // 32 * 32
    height = width * 9 // 16
    centre_x, centre_y = (cx + cw / 2) * scale, (cy + cw * 9 / 32) * scale
    x = int(min(max(centre_x - width / 2, 0), sw - width))
    top = min(int(min(HUD_BOTTOM, cy) * scale), sh - height)
    y = int(min(max(centre_y - height / 2, top), sh - height))
    return (width, height, x // 2 * 2, y // 2 * 2), min(1280, width)


def plan() -> tuple[dict, list]:
    showcase = json.loads(MANIFEST.read_text(encoding="utf-8"))
    originals = [p for p in (ROOT / "raw_clips").rglob("*.mp4") if "_tml_profile" not in p.parts]
    jobs = []
    for item_id, clip_id, scenes in variants(showcase):
        found = {}
        for scene, variant in scenes.items():
            path, score = find_original(item_id, PUBLIC / variant["mp4"], originals)
            if path:
                found[scene] = path
            else:
                print(f"keep (no original) {item_id}:{clip_id}:{scene} best={score:.1f}")
        if len(found) != len(scenes):
            continue  # never leave Day and Night framed differently
        crop = OVERRIDES.get((item_id, clip_id)) or crop_for(action_box(found.get("night") or found["day"]))
        print(f"{item_id}:{clip_id} crop={crop}", flush=True)
        jobs.append((item_id, clip_id, found, crop))
    return showcase, jobs


def sheet(jobs: list, out: Path) -> None:
    """One frame per clip at its busiest second, after cropping."""
    out.parent.mkdir(parents=True, exist_ok=True)
    cells = []
    for n, (item_id, clip_id, found, crop) in enumerate(jobs):
        source = found.get("night") or found["day"]
        frames = gray(source, rate="2")
        at = int(np.abs(frames - frames[0]).mean(axis=(1, 2)).argmax()) / 2
        cell = out.parent / f"cell{n:03d}.png"
        (cw, ch, cx, cy), _ = source_crop(found["day"], crop)
        sp.run(["ffmpeg", "-y", "-v", "error", "-ss", str(at), "-i", str(found["day"]), "-frames:v", "1",
                "-vf", f"crop={cw}:{ch}:{cx}:{cy},scale=384:216", str(cell)], check=True)
        cells.append(cell)
    sp.run(["ffmpeg", "-y", "-v", "error", "-i", str(out.parent / "cell%03d.png"),
            "-vf", f"tile=5x{(len(cells) + 4) // 5}:padding=4:color=white", "-frames:v", "1", str(out)], check=True)
    for cell in cells:
        cell.unlink()


def encode(job: tuple, scene: str) -> tuple:
    item_id, clip_id, found, crop = job
    (cw, ch, cx, cy), out_width = source_crop(found[scene], crop)
    command = [sys.executable, "tools/encode_showcase.py", str(found[scene]),
               "--id", f"{item_id}-{clip_id}-{scene}", "--tag", TAG, "--width", str(out_width),
               "--crop", f"{cw}:{ch}:{cx}:{cy}", "--scaler", "neighbor" if cw == out_width else "lanczos",
               "--crf", CRF, "--max-mb", "12", "--force",
               "--poster-time", str(capture.poster_time(clip_id))]
    done = sp.run(command, cwd=ROOT, stdout=sp.PIPE, text=True, check=True)
    return (item_id, clip_id, scene), json.loads(done.stdout)


def apply(showcase: dict, jobs: list) -> None:
    with ThreadPoolExecutor(max_workers=3) as pool:
        receipts = dict(pool.map(lambda args: encode(*args), [(j, s) for j in jobs for s in j[2]]))
    old = set()
    for item_id, clip_id, scenes in variants(showcase):
        for scene, variant in scenes.items():
            receipt = receipts.get((item_id, clip_id, scene))
            if not receipt:
                continue
            old.update((variant["mp4"], variant["poster"]))
            variant.update(mp4="./assets/media/" + receipt["mp4"], poster="./assets/media/" + receipt["poster"],
                           durationSec=receipt["duration"], frames=receipt["frames"],
                           width=receipt["width"], height=receipt["height"], tag=TAG)
    text = json.dumps(showcase, ensure_ascii=False, indent=2) + "\n"
    MANIFEST.write_text(text, encoding="utf-8")
    for path in old:
        if path not in text:
            (PUBLIC / path).unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--plan", type=Path, metavar="SHEET")
    mode.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    showcase, jobs = plan()
    print(f"{len(jobs)} clips to reframe")
    if args.plan:
        sheet(jobs, args.plan)
    else:
        apply(showcase, jobs)


if __name__ == "__main__":
    main()
