"""Deterministic FFmpeg encoder for League of Terraria showcase clips (stdlib + ffmpeg/ffprobe)."""
from __future__ import annotations

import argparse
from contextlib import contextmanager
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess as sp
import sys
import tempfile


def parse_crop(raw: str) -> tuple[int, int, int, int]:
    m = re.fullmatch(r"(\d+):(\d+):(\d+):(\d+)", raw.strip())
    if not m:
        raise ValueError(f"Invalid --crop '{raw}' (expected W:H:X:Y)")
    w, h, x, y = (int(v) for v in m.groups())
    if w % 2 or h % 2:
        raise ValueError("Crop width and height must be even")
    if w < 2 or h < 2:
        raise ValueError(f"Crop dimensions must be >= 2x2: {raw}")
    return w, h, x, y


def parse_fps(raw: str) -> float:
    raw = raw.strip()
    if "/" in raw:
        num, den = raw.split("/", 1)
        d = float(den)
        return round(float(num) / d, 3) if d else 0.0
    return round(float(raw), 3)


def moov_before_mdat(path: Path) -> bool:
    """Walk top-level boxes only, skipping payloads including extended-size boxes."""
    end = path.stat().st_size
    seen_moov = False
    with path.open("rb") as stream:
        while stream.tell() + 8 <= end:
            start = stream.tell()
            size = int.from_bytes(stream.read(4), "big")
            kind = stream.read(4)
            if size == 1:
                size = int.from_bytes(stream.read(8), "big")
            elif size == 0:
                size = end - start
            if size < stream.tell() - start or start + size > end:
                return False
            if kind == b"mdat":
                return seen_moov
            if kind == b"moov":
                seen_moov = True
            stream.seek(start + size)
    return False


def ffprobe(path: Path, *options: str) -> dict:
    cmd = ["ffprobe", "-v", "error", *options, "-of", "json", str(path)]
    try:
        return json.loads(sp.check_output(cmd, stderr=sp.PIPE))
    except sp.CalledProcessError as exc:
        raise ValueError(f"ffprobe failed for {path.name}") from exc


def probe_video(path: Path, *, count_keyframes: bool = True) -> dict:
    data = ffprobe(path, "-show_format", "-show_streams")
    v_streams = [s for s in data.get("streams", []) if s.get("codec_type") == "video"]
    a_streams = [s for s in data.get("streams", []) if s.get("codec_type") == "audio"]
    if not v_streams:
        raise ValueError(f"No video stream in {path.name}")
    vs = v_streams[0]
    dur_raw = vs.get("duration") or data.get("format", {}).get("duration") or "0"
    fps_raw = vs.get("avg_frame_rate") or vs.get("r_frame_rate") or "0/1"
    info = {
        "profile": vs.get("profile"),
        "color_space": vs.get("color_space"),
        "color_primaries": vs.get("color_primaries"),
        "color_transfer": vs.get("color_transfer"),
        "frames": int(vs.get("nb_frames", 0)),
        "moov_before_mdat": moov_before_mdat(path),
        "codec": vs.get("codec_name"),
        "pix_fmt": vs.get("pix_fmt"),
        "width": int(vs.get("width", 0)),
        "height": int(vs.get("height", 0)),
        "fps": parse_fps(fps_raw),
        "duration": round(float(dur_raw), 3),
        "audio_streams": len(a_streams),
        "bytes": path.stat().st_size,
    }
    if count_keyframes:
        keys = ffprobe(path, "-select_streams", "v:0", "-skip_frame", "nokey",
                       "-show_frames", "-show_entries", "frame=pict_type")
        info["keyframes"] = sum(f.get("pict_type") == "I" for f in keys["frames"])
    return info


@contextmanager
def staged_file(target: Path):
    with tempfile.NamedTemporaryFile(dir=target.parent, prefix=".tmp-", suffix=target.suffix,
                                     delete=False) as tmp:
        path = Path(tmp.name)
    try:
        yield path
    finally:
        path.unlink(missing_ok=True)


def publish_pair(video: Path, poster: Path, mp4_path: Path, poster_path: Path) -> None:
    # Each rename is atomic. Restore the first target if the second rename fails.
    with staged_file(mp4_path) as backup:
        had_video = mp4_path.is_file()
        if had_video:
            shutil.copyfile(mp4_path, backup)
        os.replace(video, mp4_path)
        try:
            os.replace(poster, poster_path)
        except OSError:
            if had_video:
                os.replace(backup, mp4_path)
            else:
                mp4_path.unlink(missing_ok=True)
            raise


def safe_slug(val: str, flag: str) -> str:
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", val):
        raise ValueError(f"Invalid {flag} '{val}' (use lowercase letters, digits, '-' or '_')")
    return val


def main() -> int:
    parser = argparse.ArgumentParser(description="Encode immutable 60fps muted H.264 showcase MP4 + WebP poster.")
    parser.add_argument("input", type=Path)
    parser.add_argument("--out-dir", type=Path, default=Path("public/assets/media"))
    parser.add_argument("--id", required=True)
    parser.add_argument("--tag", required=True)
    parser.add_argument("--start", type=float, default=0.0)
    parser.add_argument("--duration", type=float, default=None)
    parser.add_argument("--crop", default=None, help="Optional W:H:X:Y crop before scaling")
    parser.add_argument("--width", type=int, default=854)
    parser.add_argument("--fps", type=int, default=60)
    parser.add_argument("--scaler", choices=("neighbor", "lanczos"), default="neighbor")
    parser.add_argument("--gop", type=int, default=30)
    parser.add_argument("--profile", choices=("main", "high"), default="high")
    parser.add_argument("--crf", type=int, default=21)
    parser.add_argument("--preset", default="slow")
    parser.add_argument("--poster-time", type=float, default=None)
    parser.add_argument("--poster-quality", type=int, default=84)
    parser.add_argument("--strip", type=Path, default=None, help="Optional 4x3 filmstrip PNG output")
    parser.add_argument("--also-gif", type=Path, default=None, help="Optional local GIF export (not for public/)")
    parser.add_argument("--max-mb", type=float, default=1.5)
    parser.add_argument("--strict-budget", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    if args.gop < 1:
        raise ValueError("--gop must be >= 1")
    if args.also_gif and any(part.lower() == "public" for part in args.also_gif.resolve().parent.parts):
        raise ValueError("--also-gif is forbidden inside public/")
    src = args.input.resolve()
    if not src.is_file():
        print("error: input not found", file=sys.stderr)
        return 1

    item_id = safe_slug(args.id, "--id")
    tag = safe_slug(args.tag, "--tag")
    width = max(2, args.width & ~1)
    if args.fps <= 0 or args.start < 0:
        print("error: --fps must be > 0 and --start must be >= 0", file=sys.stderr)
        return 1
    if args.duration is not None and args.duration <= 0:
        print("error: --duration must be > 0", file=sys.stderr)
        return 1

    out_dir = args.out_dir.resolve()
    mp4_path = out_dir / f"{item_id}-{tag}.mp4"
    poster_path = out_dir / f"{item_id}-{tag}-poster.webp"

    if not args.force and (mp4_path.exists() or poster_path.exists()):
        print(
            f"error: immutable output already exists ({mp4_path.name}); bump --tag or pass --force",
            file=sys.stderr,
        )
        return 1

    for extra in (args.strip, args.also_gif):
        if extra and extra.resolve() in (mp4_path, poster_path):
            raise ValueError("Optional export conflicts with a showcase output")
    out_dir.mkdir(parents=True, exist_ok=True)

    filters: list[str] = []
    if args.crop:
        cw, ch, cx, cy = parse_crop(args.crop)
        source = ffprobe(src, "-select_streams", "v:0", "-show_entries", "stream=width,height")
        streams = source.get("streams", [])
        if not streams or cx + cw > streams[0]["width"] or cy + ch > streams[0]["height"]:
            raise ValueError("--crop exceeds source video dimensions")
        filters.append(f"crop={cw}:{ch}:{cx}:{cy}:exact=1")
    filters.append(f"fps={args.fps}")
    filters.append(f"scale={width}:-2:flags={args.scaler}")
    filters.extend(("setsar=1", "format=yuv420p",
                    "setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709"))
    vf = ",".join(filters)

    with staged_file(mp4_path) as video, staged_file(poster_path) as poster:
        receipt = encode(args, src, width, vf, video, poster)
        receipt.update(mp4=mp4_path.name, poster=poster_path.name)
        if args.strict_budget and not receipt["budget_ok"]:
            print(json.dumps(receipt))
            raise ValueError(f"encoded MP4 exceeds budget ({receipt['bytes']} > {receipt['max_bytes']})")
        publish_pair(video, poster, mp4_path, poster_path)
    print(json.dumps(receipt))
    return 0


def encode(args: argparse.Namespace, src: Path, width: int, vf: str,
           mp4_path: Path, poster_path: Path) -> dict:
    encode_cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-ss",
        f"{args.start:.3f}",
        "-i",
        str(src),
    ]
    if args.duration is not None:
        encode_cmd += ["-t", f"{args.duration:.3f}"]
    encode_cmd += [
        "-vf",
        vf,
        "-c:v",
        "libx264",
        "-preset",
        args.preset,
        "-crf",
        str(args.crf),
        "-profile:v",
        args.profile,
        "-g",
        str(args.gop),
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-an",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        str(mp4_path),
    ]
    sp.run(encode_cmd, check=True, stderr=sp.PIPE)

    info = probe_video(mp4_path)

    if args.poster_time is not None:
        poster_t = max(0.0, min(args.poster_time, max(0.0, info["duration"] - 0.05)))
    elif info["duration"] > 0:
        poster_t = round(min(0.8, info["duration"] * 0.35), 3)
    else:
        poster_t = 0.5

    poster_cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-ss",
        f"{poster_t:.3f}",
        "-i",
        str(mp4_path),
        "-frames:v",
        "1",
        "-c:v",
        "libwebp",
        "-quality",
        str(args.poster_quality),
        str(poster_path),
    ]
    sp.run(poster_cmd, check=True, stderr=sp.PIPE)
    if not poster_path.is_file() or not poster_path.stat().st_size:
        raise ValueError("Poster was not generated")

    strip_out = None
    if args.strip is not None:
        strip_path = args.strip.resolve()
        strip_path.parent.mkdir(parents=True, exist_ok=True)
        dur = max(info["duration"], 0.2)
        strip_fps = 12.0 / dur
        strip_vf = f"fps={strip_fps:.6f},scale=480:-2:flags=neighbor,tile=4x3"
        strip_cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(mp4_path),
            "-vf",
            strip_vf,
            "-frames:v",
            "1",
            "-update",
            "1",
            str(strip_path),
        ]
        sp.run(strip_cmd, check=True, stderr=sp.PIPE)
        strip_out = strip_path.name

    gif_bytes = None
    if args.also_gif is not None:
        gif_path = args.also_gif.resolve()
        gif_path.parent.mkdir(parents=True, exist_ok=True)
        gif_fps = min(20, max(10, math.floor(args.fps / 3)))
        gif_w = min(640, width)
        gif_vf = (
            f"fps={gif_fps},scale={gif_w}:-2:flags={args.scaler},"
            "split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer"
        )
        gif_cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(mp4_path),
            "-vf",
            gif_vf,
            "-loop",
            "0",
            str(gif_path),
        ]
        sp.run(gif_cmd, check=True, stderr=sp.PIPE)
        gif_bytes = gif_path.stat().st_size

    max_bytes = int(args.max_mb * 1024 * 1024)
    budget_ok = info["bytes"] <= max_bytes

    receipt = {
        "poster_bytes": poster_path.stat().st_size,
        "poster_time": poster_t,
        **info,
        "max_bytes": max_bytes,
        "budget_ok": budget_ok,
    }
    if strip_out is not None:
        receipt["strip"] = strip_out
    if gif_bytes is not None:
        receipt["gif_bytes"] = gif_bytes

    return receipt


if __name__ == "__main__":
    try:
        sys.exit(main())
    except sp.CalledProcessError as exc:
        print(f"error: FFmpeg failed (exit {exc.returncode})", file=sys.stderr)
        sys.exit(1)
    except OSError as exc:
        print(f"error: {exc.strerror}", file=sys.stderr)
        sys.exit(1)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        sys.exit(1)
