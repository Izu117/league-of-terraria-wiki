"""Encode the complete polish8d37dec batch, update the showcase and verify sync."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
import sys

if __package__:
    from .capture_showcase import BATCHES, MOD_ROOT, MOTION_THRESHOLD, OUT_ROOT, POLISH_BATCH, WIKI_ROOT, motion_score
    from .encode_showcase import staged_file
else:
    from capture_showcase import BATCHES, MOD_ROOT, MOTION_THRESHOLD, OUT_ROOT, POLISH_BATCH, WIKI_ROOT, motion_score
    from encode_showcase import staged_file

TAG = "v2-p8"
UPDATED = "2026-12-21"
RAW = OUT_ROOT / f"{POLISH_BATCH}_batch"
MANIFEST = WIKI_ROOT / "data/showcase.json"
SCENES = ("day", "night")


def divine_sunderer() -> dict:
    label = "3-Beat Halberd + Spire"
    trigger = {"key": "LMB Hold", "label": label}
    return {
        "id": "divine_sunderer",
        "tag": "Halberd · Melee",
        "headline": "Divine Sunderer — Three-Strike Combo",
        "bullets": [
            "Hold left-click to chain three halberd strikes. Aim through a group to cleave several enemies at once.",
            "The final slam sends a golden spire up from the ground, scattering blue and gold shards.",
        ],
        "wide": True,
        "category": "Weapon",
        "updatedAt": UPDATED,
        "version": TAG,
        "trigger": trigger,
        "clips": [{"id": "lmb", "label": label, "trigger": trigger,
                   "variants": {tod: {"fancyLighting": True} for tod in SCENES}}],
    }


def prepare_jobs(showcase: dict, only: set[str] | None = None) -> list[tuple[Path, dict]]:
    slices = showcase["slices"]
    items = {item["id"]: item for s in slices for item in s["items"]}
    if "divine_sunderer" not in items and (only is None or "divine_sunderer" in only):
        melee = next(s for s in slices if s["id"] == "v2-s5")
        items["divine_sunderer"] = divine_sunderer()
        melee["items"].append(items["divine_sunderer"])

    jobs = []
    for weapon, clip_id, *_ in BATCHES[POLISH_BATCH]:
        if only is not None and weapon not in only:
            continue
        item = items[weapon]
        item["updatedAt"] = UPDATED
        clips = {clip["id"]: clip for clip in item["clips"]}
        variants = clips[clip_id]["variants"]
        for tod in SCENES:
            source = RAW / f"{weapon}-{clip_id}-{tod}.mp4"
            jobs.append((source, variants[tod]))
    return jobs


def encode(source: Path) -> dict:
    result = subprocess.run(
        [sys.executable, "tools/encode_showcase.py", str(source),
         "--id", source.stem, "--tag", TAG, "--fps", "60", "--force"],
        cwd=WIKI_ROOT, stdout=subprocess.PIPE, text=True, check=True,
    )
    receipt = json.loads(result.stdout)
    if receipt["fps"] != 60:
        raise ValueError(f"Unexpected frame rate for {source.name}")
    return {
        "mp4": "./assets/media/" + receipt["mp4"],
        "poster": "./assets/media/" + receipt["poster"],
        "durationSec": receipt["duration"],
        "fps": int(receipt["fps"]),
        "frames": receipt["frames"],
        "width": receipt["width"],
        "height": receipt["height"],
        "tag": TAG,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", nargs="+", choices=sorted({s[0] for s in BATCHES[POLISH_BATCH]}),
                        metavar="WEAPON", help="Encode only these weapon IDs (both scenes)")
    args = parser.parse_args()
    original = MANIFEST.read_bytes()
    showcase = json.loads(original)
    jobs = prepare_jobs(showcase, set(args.only) if args.only else None)
    missing = [p.name for p, _ in jobs if not p.is_file() or not p.stat().st_size]
    if missing:
        raise SystemExit(f"Missing or empty captures in {RAW}: " + ", ".join(missing))

    # Check the actual inputs before writing any assets, even after a partial rerun.
    failed = [p.name for p, _ in jobs if motion_score(p) < MOTION_THRESHOLD]
    if failed:
        print("QA FAILED. Encoding blocked: " + ", ".join(failed), file=sys.stderr)
        return 2

    for index, (source, variant) in enumerate(jobs, 1):
        print(f"[{index}/{len(jobs)}] {source.name}", flush=True)
        variant.update(encode(source))

    with staged_file(MANIFEST) as staged:
        staged.write_bytes((json.dumps(showcase, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
        if MANIFEST.read_bytes() != original:
            raise SystemExit("Showcase changed during encoding. Rerun to preserve those edits.")
        staged.replace(MANIFEST)

    sync = [sys.executable, "tools/sync_wiki_data.py", "--mod-root", str(MOD_ROOT)]
    subprocess.run(sync, cwd=WIKI_ROOT, check=True)
    subprocess.run([*sync, "--check"], cwd=WIKI_ROOT, check=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
