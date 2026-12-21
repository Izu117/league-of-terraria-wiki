"""Encode verified Sky Arena V2 Day/Night pairs and sync the wiki."""
from __future__ import annotations

import argparse
from datetime import date
import json
import math
from pathlib import Path
import subprocess
import sys
from contextlib import contextmanager
from uuid import uuid4

if __package__:
    from . import capture_showcase as capture
    from .encode_showcase import publish_pair, staged_file
else:
    import capture_showcase as capture
    from encode_showcase import publish_pair, staged_file

ROOT = capture.WIKI_ROOT
MANIFEST = ROOT / "data/showcase.json"
MEDIA = ROOT / "public/assets/media"
TAG = "v2-sky"
SCENES = ("day", "night")


def verified_sources(folder: Path, specs: list[tuple]) -> dict:
    rows = json.loads((folder / "qa_report.json").read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list):
        raise ValueError("Expected a list of QA results")
    index = {}
    for row in rows:
        key = row["weapon"], row["clip_id"], row["tod"]
        if key in index:
            raise ValueError(f"Duplicate QA result for {key}")
        index[key] = row

    sources = {}
    for weapon, clip_id, *_ in specs:
        for scene in SCENES:
            key = weapon, clip_id, scene
            path = folder / f"{weapon}-{clip_id}-{scene}.mp4"
            row = index.get(key, {})
            score = row.get("motion_score")
            if (row.get("status") != "PASS" or row.get("telemetry_status") != "PASS"
                    or row.get("telemetry_reasons") or type(score) not in (int, float)
                    or not math.isfinite(score) or score < capture.MOTION_THRESHOLD):
                raise ValueError(f"Missing or failed QA for {path.name}")
            if not path.is_file() or not path.stat().st_size or capture.digest(path) != row.get("sha256"):
                raise ValueError(f"Missing or changed capture: {path.name}")
            sources[key] = path
    return sources


def encode(source: Path, folder: Path, clip_id: str) -> dict:
    result = subprocess.run(
        [sys.executable, "tools/encode_showcase.py", str(source), "--out-dir", str(folder),
         "--id", source.stem, "--tag", TAG, "--fps", "60", "--width", "854",
         "--poster-time", str(capture.poster_time(clip_id))],
        cwd=ROOT, stdout=subprocess.PIPE, text=True, check=True,
    )
    receipt = json.loads(result.stdout)
    expected = dict(fps=60, width=854, height=480, codec="h264", pix_fmt="yuv420p",
                    audio_streams=0, moov_before_mdat=True)
    if any(receipt.get(k) != v for k, v in expected.items()) or receipt["frames"] <= 0:
        raise ValueError(f"Unexpected media format for {source.name}")
    return dict(mp4="./assets/media/" + receipt["mp4"],
                poster="./assets/media/" + receipt["poster"],
                durationSec=receipt["duration"], fps=60, frames=receipt["frames"],
                width=854, height=480, fancyLighting=True, tag=TAG)


def update_showcase(showcase: dict, outputs: dict) -> None:
    items = {i["id"]: i for section in showcase["slices"] for i in section["items"]}
    lighting = showcase["mediaStandard"]["lighting"]
    section = next(s for s in showcase["slices"] if s["id"] == "v2-s6b")
    new_ids = {i["id"] for i in section["items"]}
    for weapon, clip_id in dict.fromkeys((w, c) for w, c, _ in outputs):
        item = items[weapon]
        clip = next((c for c in item["clips"] if c["id"] == clip_id), None)
        if clip is None:
            if weapon not in new_ids:
                raise ValueError(f"Unknown existing clip {weapon}:{clip_id}")
            clip = dict(id=clip_id, label=item["trigger"]["label"], trigger=item["trigger"])
            item["clips"].append(clip)
        clip["variants"] = {
            scene: dict(outputs[weapon, clip_id, scene], lighting=lighting[scene])
            for scene in SCENES
        }
        item["updatedAt"] = date.today().isoformat()
    section["status"] = "ready" if all(i["clips"] for i in section["items"]) else "wip"


@contextmanager
def staging_dir(parent: Path):
    # Inherit the workspace ACL. Windows may deny access to mode-0700 temp dirs.
    folder = parent / f"encode-{uuid4().hex}"
    folder.mkdir()
    try:
        yield folder
    finally:
        for path in folder.iterdir():
            path.unlink()
        folder.rmdir()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--batch", choices=("v2s6b", "regress", "sky_all"), default="sky_all")
    parser.add_argument("--only", nargs="+", metavar="WEAPON[:CLIP]",
                        help="Comma or space separated IDs within the batch (default sky_all)")
    args = parser.parse_args()
    specs = capture.select_specs([args.batch], args.only)[args.batch]
    folder = capture.batch_dir(args.batch)
    sources = verified_sources(folder, specs)
    original = MANIFEST.read_bytes()
    showcase = json.loads(original)
    # Finish every selected encode before replacing even one published pair.
    with staging_dir(folder) as stage:
        outputs = {}
        for key, source in sources.items():
            print(f"Encoding {source.name}", flush=True)
            outputs[key] = encode(source, stage, key[1])
        update_showcase(showcase, outputs)
        with staged_file(MANIFEST) as pending:
            pending.write_bytes((json.dumps(showcase, ensure_ascii=False, indent=2) + "\n").encode())
            if MANIFEST.read_bytes() != original:
                raise ValueError("Showcase changed during encoding. Rerun to preserve edits.")
            for variant in outputs.values():
                video, poster = (Path(variant[key]).name for key in ("mp4", "poster"))
                publish_pair(stage / video, stage / poster, MEDIA / video, MEDIA / poster)
            pending.replace(MANIFEST)

    sync = [sys.executable, "tools/sync_wiki_data.py", "--mod-root", str(capture.MOD_ROOT)]
    subprocess.run(sync, cwd=ROOT, check=True)
    subprocess.run([*sync, "--check"], cwd=ROOT, check=True)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as exc:
        sys.exit(f"Encoding blocked: {exc}")
