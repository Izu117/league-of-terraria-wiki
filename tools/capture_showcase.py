"""Dedicated League of Terraria Wiki showcase capture harness.

Supports batch recording for both V2-S6A (7 Magic Staves) and V2-S5 (7 Melees)
with Day + Night 60fps fullscreen capture, minimap OFF, and per-clip `/lolqa arena`
+ `/lolqa cd` reset so dash/blink weapons never drift away from stationary dummies.

Safety: refuses to kill an already-running tModLoader instance unless --force-kill
is passed, or waits with --wait-free <seconds> so sibling sessions never collide.
"""
from __future__ import annotations

import argparse
import json
import subprocess as sp
import sys
import time
from pathlib import Path

WIKI_ROOT = Path(__file__).resolve().parents[1]
MOD_ROOT = WIKI_ROOT.parent / "LeagueOfItemsReborn"
RUN = [sys.executable, str(MOD_ROOT / "tools/run_live_qa.py")]
PROFILE = MOD_ROOT / "bin/tml-qa-profile"
OUT_ROOT = WIKI_ROOT / "raw_clips"

PLAYER = "IzuQA"
WORLD = "The_Base_of_Public_Speaking"
DISPLAY_WORLD = "The Base of Public Speaking"

SEQUENCES: dict[str, list[dict]] = {
    "lmb_melee": [
        {"t": 0.35, "op": "move", "rx": 0.72, "ry": 0.50},
        {"t": 0.55, "op": "click", "button": "left", "rx": 0.72, "ry": 0.50, "hold_ms": 3100},
    ],
    "yi_od": [
        {"t": 0.25, "op": "move", "rx": 0.72, "ry": 0.50},
        {"t": 0.45, "op": "click", "button": "right", "rx": 0.72, "ry": 0.50, "hold_ms": 120},
        {"t": 1.35, "op": "click", "button": "left", "rx": 0.72, "ry": 0.50, "hold_ms": 2900},
    ],
    "lmb_magic": [
        {"t": 0.35, "op": "move", "rx": 0.76, "ry": 0.50},
        {"t": 0.55, "op": "click", "button": "left", "rx": 0.76, "ry": 0.50, "hold_ms": 3100},
    ],
    "everfrost_rmb": [
        {"t": 0.30, "op": "move", "rx": 0.76, "ry": 0.50},
        {"t": 0.50, "op": "click", "button": "right", "rx": 0.76, "ry": 0.50, "hold_ms": 140},
        {"t": 1.40, "op": "click", "button": "left", "rx": 0.76, "ry": 0.50, "hold_ms": 2200},
    ],
    "detonation_rmb": [
        {"t": 0.25, "op": "move", "rx": 0.76, "ry": 0.50},
        {"t": 0.45, "op": "click", "button": "left", "rx": 0.76, "ry": 0.50, "hold_ms": 1700},
        {"t": 2.35, "op": "click", "button": "right", "rx": 0.76, "ry": 0.50, "hold_ms": 150},
    ],
}

# (weapon, clip_id, arena_preset, extra_static_dummies, seconds, seq_kind)
BATCHES: dict[str, list[tuple[str, str, str, int, float, str]]] = {
    "v2s6a": [
        ("amplifying_tome", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("lost_chapter", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("rylais_crystal_scepter", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("malignance", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("ludens_echo", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("everfrost", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("everfrost", "glaciate", "ranged_line", 0, 4.2, "everfrost_rmb"),
        ("detonation_orb", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("detonation_orb", "detonate", "ranged_line", 0, 4.4, "detonation_rmb"),
    ],
    "v2s5": [
        ("yi_project_blade", "lmb", "aura_ring", 2, 4.0, "lmb_melee"),
        ("yi_project_blade", "overdrive", "aura_ring", 2, 4.6, "yi_od"),
        ("sundered_sky", "lmb", "melee_arc", 0, 4.2, "lmb_melee"),
        ("infinity_edge", "lmb", "melee_arc", 0, 4.0, "lmb_melee"),
        ("ultra_hydra", "lmb", "melee_arc", 0, 4.0, "lmb_melee"),
        ("blade_of_the_ruined_king", "lmb", "melee_arc", 0, 4.0, "lmb_melee"),
        ("ravenous_hydra", "lmb", "melee_arc", 0, 4.0, "lmb_melee"),
        ("titanic_hydra", "lmb", "melee_arc", 0, 4.0, "lmb_melee"),
    ],
}


def tml_running() -> bool:
    r = sp.run(
        [
            "powershell",
            "-NoProfile",
            "-Command",
            "Get-CimInstance Win32_Process -Filter \"Name='dotnet.exe'\" | "
            "Where-Object { $_.CommandLine -match 'tModLoader\\.dll' } | Select-Object -ExpandProperty ProcessId",
        ],
        capture_output=True,
        text=True,
    )
    return bool(r.stdout.strip())


def run(cmd: list[str], capture: bool = False) -> str:
    r = sp.run(cmd, cwd=MOD_ROOT, text=True, capture_output=capture)
    if r.returncode:
        sys.stderr.write(r.stderr or "")
        raise SystemExit(f"FAILED ({r.returncode}): {' '.join(map(str, cmd))}\n{r.stdout if capture else ''}")
    return r.stdout if capture else ""


def close_game() -> None:
    sp.run(["taskkill", "/F", "/IM", "tModLoader.exe"], capture_output=True)
    sp.run(
        [
            "powershell",
            "-NoProfile",
            "-Command",
            "Get-CimInstance Win32_Process -Filter \"Name='dotnet.exe'\" | "
            "Where-Object { $_.CommandLine -match 'tModLoader\\.dll' } | "
            "ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }",
        ],
        capture_output=True,
    )


def build_contact_sheet(clips: list[tuple], out_dir: Path, tod: str, sheet_path: Path) -> None:
    cols = 4 if len(clips) >= 4 else len(clips)
    rows = (len(clips) + cols - 1) // cols
    inputs: list[str] = []
    filters: list[str] = []
    for idx, (weapon, clip_id, *_rest) in enumerate(clips):
        mp4 = out_dir / f"{weapon}-{clip_id}-{tod}.mp4"
        ss = "2.6" if clip_id == "detonate" else ("1.0" if clip_id in ("overdrive", "glaciate") else "1.6")
        inputs += ["-ss", ss, "-i", str(mp4)]
        filters.append(f"[{idx}:v]scale=480:270[v{idx}]")
    # Pad grid with black tiles if needed
    total_cells = cols * rows
    for idx in range(len(clips), total_cells):
        filters.append(f"color=c=black:s=480x270:d=1[v{idx}]")
    row_labels = []
    for r in range(rows):
        row_inputs = "".join(f"[v{r * cols + c}]" for c in range(cols))
        filters.append(f"{row_inputs}hstack=inputs={cols}[row{r}]")
        row_labels.append(f"[row{r}]")
    if rows > 1:
        filters.append(f"{''.join(row_labels)}vstack=inputs={rows}[out]")
        map_out = "[out]"
    else:
        map_out = "[row0]"
    sp.run(
        ["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(filters), "-map", map_out, "-frames:v", "1", str(sheet_path)],
        check=True,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--batch", nargs="+", choices=tuple(BATCHES.keys()), default=["v2s6a", "v2s5"])
    parser.add_argument("--scenes", nargs="+", choices=("day", "night"), default=["day", "night"])
    parser.add_argument("--force", action="store_true", help="Re-record even if clip already exists")
    parser.add_argument("--wait-free", type=int, default=300, help="Wait up to N seconds for another tML to exit")
    args = parser.parse_args()

    waited = 0
    while tml_running():
        if waited >= args.wait_free:
            raise SystemExit("ERROR: Another tModLoader instance is still running; aborting to avoid collision.")
        if waited == 0:
            print(f"[WAIT] Another tModLoader instance is active; waiting up to {args.wait_free}s...", flush=True)
        time.sleep(5)
        waited += 5

    # Prepare sequence files
    seq_dir = OUT_ROOT / "_seqs"
    seq_dir.mkdir(parents=True, exist_ok=True)
    seq_paths: dict[str, Path] = {}
    for name, data in SEQUENCES.items():
        p = seq_dir / f"{name}.json"
        p.write_text(json.dumps(data), encoding="utf-8")
        seq_paths[name] = p

    # Collect pending work across batches
    jobs: list[tuple[str, Path, str, tuple]] = []
    for batch_name in args.batch:
        out_dir = OUT_ROOT / f"{batch_name}_batch"
        out_dir.mkdir(parents=True, exist_ok=True)
        for tod in args.scenes:
            for spec in BATCHES[batch_name]:
                mp4 = out_dir / f"{spec[0]}-{spec[1]}-{tod}.mp4"
                if args.force or not (mp4.is_file() and mp4.stat().st_size > 100_000):
                    jobs.append((batch_name, out_dir, tod, spec))

    if not jobs:
        print("All requested clips already exist (use --force to re-record).", flush=True)
        return 0

    run([*RUN, "stage", "--player", PLAYER, "--world", WORLD, "--fancy-lighting"])
    cfg_path = PROFILE / "config.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8-sig"))
    cfg.update(
        Fullscreen=True,
        WindowBorderless=True,
        DisplayWidth=2560,
        DisplayHeight=1440,
        Zoom=1.25,
        MapEnabled=False,
    )
    cfg_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")

    try:
        out = run(
            [*RUN, "launch", "--skipselect", f"{PLAYER}:{DISPLAY_WORLD}", "--wait-seconds", "90", "--settle-seconds", "6"],
            capture=True,
        )
        hwnd = json.loads(out.strip().splitlines()[-1])["hwnd"]
        print(f"Launched tModLoader hwnd={hwnd} for {len(jobs)} clips", flush=True)

        def game(*gargs: str) -> None:
            op = gargs[0]
            if op == "focus":
                run([*RUN, "focus", "--hwnd", str(hwnd)])
                return
            for attempt in range(4):
                run([*RUN, "focus", "--hwnd", str(hwnd)])
                time.sleep(0.12)
                r = sp.run([*RUN, op, "--hwnd", str(hwnd), *gargs[1:]], cwd=MOD_ROOT, text=True, capture_output=True)
                if r.returncode == 0:
                    return
                msg = (r.stderr or r.stdout or "").strip()
                if "not foreground" in msg and attempt < 3:
                    print(f"  retry {op} ({attempt+1}/3): {msg}", flush=True)
                    time.sleep(0.4)
                    continue
                raise SystemExit(f"FAILED ({r.returncode}): {op} {' '.join(gargs[1:])}\n{msg}")

        game("focus")
        time.sleep(4.5)

        current_tod = None
        for batch_name, out_dir, tod, (weapon, clip_id, arena_preset, extra_dummies, secs, seq_kind) in jobs:
            out_mp4 = out_dir / f"{weapon}-{clip_id}-{tod}.mp4"
            if current_tod != tod:
                game("chat", "--text", f"/lolqa {tod}")
                time.sleep(0.7)
                current_tod = tod
            print(
                f"[{batch_name.upper()}] {weapon} ({clip_id}) [{tod}, {arena_preset}, +{extra_dummies}d] -> {out_mp4.name}",
                flush=True,
            )
            game("chat", "--text", f"/lolqa arena {arena_preset}")
            time.sleep(0.95)
            if extra_dummies > 0:
                game("chat", "--text", "/lolqa dummy clear")
                time.sleep(0.25)
                for _ in range(extra_dummies):
                    game("chat", "--text", "/lolqa dummy static")
                    time.sleep(0.25)
            game("chat", "--text", f"/lolqa equip {weapon}")
            time.sleep(0.45)
            game("chat", "--text", "/lolqa cd")
            time.sleep(0.35)
            game("key", "--key", "1")
            time.sleep(0.25)
            game(
                "record",
                "--fps",
                "60",
                "--seconds",
                str(secs),
                "--out",
                str(out_mp4),
                "--seq",
                "@" + str(seq_paths[seq_kind]),
            )
            time.sleep(0.45)
    finally:
        close_game()

    for batch_name in args.batch:
        out_dir = OUT_ROOT / f"{batch_name}_batch"
        for tod in args.scenes:
            sheet = out_dir / f"contact_{tod}.png"
            build_contact_sheet(BATCHES[batch_name], out_dir, tod, sheet)
            print(f"CONTACT_SHEET: {sheet}", flush=True)

    print("DONE_ALL_SHOWCASE_CLIPS", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
