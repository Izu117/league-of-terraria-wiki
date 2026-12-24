"""Dedicated League of Terraria Wiki showcase capture harness.

Sky Arena V2 Day + Night 60fps capture. Use --batch sky_all for all 37 items.
Offline plan export with --emit-cua-script never launches tModLoader.

Safety: waits up to --wait-free seconds for an existing tModLoader to exit.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import shutil
import subprocess as sp
import sys
import time
from pathlib import Path

WIKI_ROOT = Path(__file__).resolve().parents[1]
MOD_ROOT = WIKI_ROOT.parent / "LeagueOfItemsReborn"
RUN = [sys.executable, str(MOD_ROOT / "tools/run_live_qa.py")]
OUT_ROOT = WIKI_ROOT / "raw_clips"
PROFILE = OUT_ROOT / "_tml_profile"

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

# Pin the verified actions here so capture survives cleanup of tmp_live_qa_polish1..5.
POLISH_BATCH = "polish8d37dec"
HEAL_WEAPONS = {
    "blade_of_the_ruined_king", "reapers_toll",
    "ravenous_hydra", "divine_sunderer", "sundered_sky", "aatrox_darkin_blade",
    "unending_despair", "void_immolation",
}
POLISH_SEQUENCES = {
    "p8_melee": [
        {"t": 0.6, "op": "move", "rx": 0.75, "ry": 0.5},
        {"t": 0.8, "op": "click", "rx": 0.75, "ry": 0.5, "hold_ms": 2900},
    ],
    "p8_magic": [
        {"t": 0.6, "op": "move", "rx": 0.75, "ry": 0.5},
        {"t": 0.8, "op": "click", "rx": 0.75, "ry": 0.5, "hold_ms": 3200},
    ],
    # Aura damage via ProcHit bypasses OnHitNPC. Include one ordinary attack.
    "p8_aura": [{"t": 1.15, "op": "click", "button": "left", "dx": 150, "dy": -5}],
    "p8_active": [
        # Dash toward the first dummy (+9 tiles at 1.75x).
        {"t": 0.25, "op": "move", "dx": 252, "dy": -5},
        {"t": 0.45, "op": "key", "key": "z", "hold_ms": 120},
        # Follow up on the marked target after landing past it.
        {"t": 1.05, "op": "click", "button": "left", "dx": -125, "dy": -5},
    ],
    "p8_aatrox": [
        {"t": 0.15, "op": "move", "rx": 0.68, "ry": 0.5},
        {"t": 0.25, "op": "click", "button": "right", "rx": 0.68, "ry": 0.5, "hold_ms": 90},
        {"t": 1.15, "op": "click", "button": "left", "rx": 0.68, "ry": 0.5, "hold_ms": 2800},
    ],
    # Standalone transformation from tmp_live_qa_aatrox_pa3.
    "p8_transform": [{"t": 0.4, "op": "click", "button": "right", "rx": 0.74, "ry": 0.5}],
    # Polish batches 3/4 reference tmp_live_qa_audit for these two combos.
    "p8_jhin": [
        {"t": 0.45, "op": "click", "button": "left", "rx": 0.72, "ry": 0.5, "hold_ms": 1500},
        {"t": 2.15, "op": "click", "button": "right", "rx": 0.72, "ry": 0.5, "hold_ms": 90},
        *[{"t": t, "op": "click", "button": "left", "rx": 0.72, "ry": 0.5, "hold_ms": 90}
          for t in (2.55, 3.15, 3.75, 4.35)],
    ],
    "p8_q123": [
        {"t": 0.25, "op": "click", "button": "left", "rx": 0.68, "ry": 0.5, "hold_ms": 1800},
    ],
    "p8_yasuo": [
        {"t": 0.25, "op": "click", "button": "left", "rx": 0.68, "ry": 0.5, "hold_ms": 80},
        {"t": 0.70, "op": "click", "button": "left", "rx": 0.68, "ry": 0.5, "hold_ms": 80},
        {"t": 1.15, "op": "click", "button": "right", "rx": 0.68, "ry": 0.5, "hold_ms": 80},
        {"t": 1.35, "op": "click", "button": "left", "rx": 0.68, "ry": 0.5, "hold_ms": 250},
    ],
}
# End the basic attack takes before the first right-click.
POLISH_SEQUENCES["p8_lotus"] = POLISH_SEQUENCES["p8_jhin"][:1]


def click(t, hold_ms=90, dx=160, dy=-5, button="left"):
    return dict(t=t, op="click", button=button, dx=dx, dy=dy, hold_ms=hold_ms)


SEQUENCES.update({
    # Galeforce uses LoLDash. fd8dcaa does not report Skill for this branch.
    "cloudburst": [dict(t=.2, op="move", dx=252, dy=-5),
                   dict(t=.45, op="key", key="x", hold_ms=120)],
    "triple": [click(t) for t in (.45, 1.0, 1.55)],
    "whip": [click(.4, 1250), click(2.05, button="right"), click(2.65, 2150)],
    "portal": [click(.45, dx=95, dy=-25), click(2.55, dx=110, dy=-25, button="right")],
    "fire": [click(.55, 4700, dx=480)],
    # Match capture_weapon_qa.py: build three stacks of each type before convergence.
    "eclipse": [click(.8, 2100, dx=480), click(3.22, 140, 480, button="right"),
                click(3.78, 1600, dx=480)],
    "gravity": [dict(t=.25, op="move", dx=160, dy=-5), POLISH_SEQUENCES["p8_active"][1],
                click(1.75)],
    "clang": [click(3.2, 850, dx=200)],
})

# 23 Dec updates: long takes so every stage of each kit shows.
SEQUENCES.update({
    # Three casts, then Mourning Mist on a steady beat: drain, mark, Wraith, empower, self-destruct.
    "maiden": [dict(t=.3, op="move", rx=.72, ry=.5),
               *[dict(t=t, op="click", button="left", rx=.72, ry=.5, hold_ms=110) for t in (.6, 1.2, 1.75)],
               *[dict(t=round(2.4 + .75 * n, 2), op="click", button="right", rx=.72, ry=.5, hold_ms=110)
                 for n in range(20)]],
    # One cast (another would replace it and reset its stacks), then let it thrust, fire and sacrifice themselves to the Sun Disc.
    "sun_disc": [click(.5, dx=190, dy=0)],
    # Bleed the pack to Noxian Might, leap to call the Wolf King's beam, then ride him and bite both ways.
    # Every swing steps forward: cut right, drift out to the left, then leap back so the wolf's beam rakes the pack.
    "wolf_king": [click(.5, 1900, dx=170), click(2.6, 4100, dx=-170),
                  click(7.6, 140, 150, button="right"), dict(t=11.6, op="key", key="r", hold_ms=120),
                  click(12.2, 1500, dx=170), click(14.0, 1500, dx=-170), click(15.8, 1500, dx=170)],
    # Chain and bank twenty souls, release the Soul Armor, keep lashing under it.
    "soul_armor": [click(.5, 11000, dx=170), click(12.0, 140, 170, button="right"), click(13.2, 4400, dx=170)],
})

# (weapon, clip_id, arena_preset, extra_static_dummies, seconds, seq_kind)
BATCHES: dict[str, list[tuple[str, str, str, int, float, str]]] = {
    "v2s6b": [
        ("yorick_maiden", "sakura-maiden", "aoe_multi", 0, 18.0, "maiden"),
        ("azir_sand_soldiers", "sun-disc", "aoe_multi", 0, 17.0, "sun_disc"),
        ("thresh_death_sentence", "soul-armor", "aoe_multi", 0, 18.0, "soul_armor"),
        ("darius_wolf_axe", "wolf-king", "aoe_multi", 0, 18.0, "wolf_king"),
        ("annie_tibbers", "summon", "aoe_multi", 0, 6.0, "triple"),
        ("azir_sand_soldiers", "summon", "aoe_multi", 0, 6.0, "triple"),
        ("thresh_death_sentence", "whip-box", "aoe_multi", 0, 5.5, "whip"),
        ("hexbolt_companion", "summon", "aoe_multi", 0, 6.0, "triple"),
        ("reality_fracture", "rift", "aoe_multi", 0, 6.0, "portal"),
        ("zzrot_portal", "portal", "aoe_multi", 0, 6.0, "portal"),
        ("rapid_firecannon", "railgun", "ranged_line", 0, 5.8, "fire"),
        ("kraken_slayer", "trident", "ranged_line", 0, 5.8, "fire"),
        ("terminus", "eclipse", "ranged_line", 0, 6.0, "eclipse"),
        ("reapers_toll", "siphon", "ranged_line", 0, 5.8, "fire"),
    ],
    "v2s6a": [
        ("amplifying_tome", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("lost_chapter", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("rylais_crystal_scepter", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("malignance", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("ludens_echo", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("everfrost", "lmb", "ranged_line", 0, 4.0, "lmb_magic"),
        ("everfrost", "glaciate", "ranged_line", 0, 4.2, "everfrost_rmb"),
        ("detonation_orb", "lmb", "aoe_multi", 0, 4.0, "lmb_magic"),
        ("detonation_orb", "detonate", "aoe_multi", 0, 4.4, "detonation_rmb"),
    ],
    "v2s5": [
        ("yi_project_blade", "lmb", "aoe_multi", 0, 4.0, "lmb_melee"),
        ("yi_project_blade", "overdrive", "aoe_multi", 0, 4.6, "yi_od"),
        ("sundered_sky", "lmb", "melee_arc", 0, 4.2, "lmb_melee"),
        ("infinity_edge", "lmb", "melee_arc", 0, 4.0, "lmb_melee"),
        ("ultra_hydra", "lmb", "aoe_multi", 0, 4.0, "lmb_melee"),
        ("blade_of_the_ruined_king", "lmb", "melee_arc", 0, 4.0, "lmb_melee"),
        ("ravenous_hydra", "lmb", "aoe_multi", 0, 4.0, "lmb_melee"),
        ("titanic_hydra", "lmb", "aoe_multi", 0, 4.0, "lmb_melee"),
    ],
    POLISH_BATCH: [
        ("malignance", "lmb", "ranged_line", 0, 4.2, "p8_magic"),
        ("infinity_edge", "lmb", "melee_arc", 0, 3.8, "p8_melee"),
        ("blade_of_the_ruined_king", "lmb", "melee_arc", 0, 3.8, "p8_melee"),
        ("ravenous_hydra", "lmb", "aoe_multi", 0, 3.8, "p8_melee"),
        ("divine_sunderer", "lmb", "melee_arc", 0, 3.8, "p8_melee"),
        ("sundered_sky", "lmb", "melee_arc", 0, 3.8, "p8_melee"),
        ("aatrox_darkin_blade", "ult-q123", "melee_arc", 0, 4.4, "p8_aatrox"),
        ("aatrox_darkin_blade", "transform", "transform_self", 0, 3.0, "p8_transform"),
        ("jhin_whisper", "curtain-call", "ranged_line", 0, 5.2, "p8_jhin"),
        ("jhin_whisper", "lmb-lotus", "ranged_line", 0, 3.0, "p8_lotus"),
        ("yasuo_steel_tempest", "q123", "melee_arc", 0, 3.8, "p8_q123"),
        ("yasuo_steel_tempest", "eq3", "dash_active", 0, 3.8, "p8_yasuo"),
        ("prowlers_claw", "sandswipe", "dash_active", 0, 2.6, "p8_active"),
        ("black_hole_gauntlet", "event-horizon", "aoe_multi", 0, 4.8, "gravity"),
        ("unending_despair", "anguish", "aura_ring", 0, 4.8, "p8_aura"),
        ("void_immolation", "aura", "aura_ring", 0, 2.8, "p8_aura"),
        ("hollow_radiance", "aura", "aura_ring", 0, 2.6, "p8_aura"),
        ("frozen_heart", "aura", "aura_ring", 0, 3.2, "p8_aura"),
        ("sunfire_aegis", "aura", "aura_ring", 0, 2.6, "p8_aura"),
    ],
}


# Prefer the later polish timings for overlapping takes.
_sky = {(spec[0], spec[1]): spec for batch in BATCHES.values() for spec in batch}
BATCHES["sky_all"] = [
    *_sky.values(),
    ("heartsteel", "clang", "melee_arc", 0, 4.8, "clang"),
    ("galeforce", "cloudburst", "dash_active", 0, 3.2, "cloudburst"),
]
BATCHES["regress"] = [s for s in BATCHES["sky_all"]
                      if s[0] in ("blade_of_the_ruined_king", "yasuo_steel_tempest")]


def select_specs(batches, only):
    keys = {key.strip() for arg in only or [] for key in arg.split(",")}
    selected = {name: [s for s in BATCHES[name] if not keys or s[0] in keys
                       or f"{s[0]}:{s[1]}" in keys] for name in batches}
    unknown = keys - {key for specs in selected.values() for s in specs
                      for key in (s[0], f"{s[0]}:{s[1]}")}
    if unknown:
        raise ValueError("Weapons outside selected batches: " + ", ".join(sorted(unknown)))
    return selected


def batch_dir(name):
    # Retain paths used by the original encoders for older standalone batches.
    return OUT_ROOT / (name if name in ("v2s6b", "regress", "sky_all") else f"{name}_batch")


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


MOTION_THRESHOLD = 0.45
MISSING = "MISSING_MOD_TELEMETRY"


def needs_heal(weapon: str, clip_id: str) -> bool:
    return weapon in HEAL_WEAPONS and (weapon != "aatrox_darkin_blade" or clip_id == "ult-q123")


def evaluate_telemetry(record: dict, weapon: str, clip_id: str, arena: str) -> tuple[str, list[str]]:
    reasons = []
    for field, required in (("dummy_hits", arena != "transform_self"),
                            ("total_heal", needs_heal(weapon, clip_id))):
        value = record.get(field)
        if required and not (type(value) in (int, float) and value > 0 and
                             (isinstance(value, int) or math.isfinite(value))):
            reasons.append(f"{field} must be > 0")
    if (weapon, clip_id) == ("yasuo_steel_tempest", "eq3") and record.get("eq3_fired") is not True:
        reasons.append("eq3_fired must be true")
    if weapon in ("prowlers_claw", "black_hole_gauntlet", "galeforce") and record.get("active_fired") is not True:
        reasons.append("active_fired must be true")
    return ("FAIL" if reasons else "PASS"), reasons


def read_telemetry(path: Path, started_ns: int, weapon: str, clip_id: str,
                   tod: str, arena: str, timeout: float = 1.0) -> tuple[str, list[str]]:
    # Retries reuse the run ID. Ignore files predating this attempt, including prior passes.
    deadline = time.monotonic() + timeout
    while True:
        try:
            with path.open(encoding="utf-8-sig") as stream:
                if os.fstat(stream.fileno()).st_mtime_ns >= started_ns:
                    data = json.load(stream)
                    if (isinstance(data, dict) and data.get("complete") is True
                            and data.get("run_id") == f"{weapon}-{clip_id}-{tod}"):
                        return evaluate_telemetry(data, weapon, clip_id, arena)
        except (OSError, ValueError):
            pass  # Flush may still be replacing or writing the file.
        if time.monotonic() >= deadline:
            return MISSING, []
        time.sleep(0.05)


def motion_score(path: Path) -> float:
    """Average the three strongest sampled luma deltas during the action onset."""
    # Heartsteel charges for three seconds before the first swing.
    window = "4.4" if path.name.startswith("heartsteel-clang-") else "2.5"
    filters = ("fps=6,crop=iw*0.6:ih*0.5:iw*0.2:ih*0.25,"
               "scale=192:90:flags=area,format=gray,tblend=all_mode=difference")
    try:
        raw = sp.run(
            ["ffmpeg", "-v", "error", "-xerror", "-t", window, "-i", str(path),
             "-vf", filters, "-an", "-f", "rawvideo", "-"],
            capture_output=True, check=True, timeout=10,
        ).stdout
    except (OSError, sp.SubprocessError) as exc:
        print(f"[QA] Cannot score {path.name}: {exc}", file=sys.stderr)
        return 0.0
    size = 192 * 90
    if len(raw) < 12 * size or len(raw) % size:
        print(f"[QA] Incomplete samples: {path.name}", file=sys.stderr)
        return 0.0
    deltas = [sum(raw[i:i + size]) for i in range(0, len(raw), size)]
    return round(sum(sorted(deltas)[-3:]) / (3 * size), 5)


def bind_active(path: Path) -> None:
    profiles = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(profiles.get(profiles.get("Selected Profile", "Custom")), dict):
        raise ValueError("Missing selected keyboard profile")
    for profile in profiles.values():
        if isinstance(profile, dict):
            keyboard = profile.setdefault("Mouse And Keyboard", {})
            keyboard["LeagueOfItemsReborn/UseLoLActiveItem"] = ["Z"]
            keyboard["LeagueOfItemsReborn/LoLDash"] = ["X"]
    path.write_text(json.dumps(profiles, indent=2, ensure_ascii=False), encoding="utf-8")


def cua_script(clips: list[dict], pid: int | None = None, hwnd: int | None = None) -> str:
    # run_script has no bring_to_front, pointer move or separate down/up calls.
    # Keep overlapping holds intact for the foreground-checked record --seq runner.
    return """// Luna run_script body. Window preflight only. The capture harness owns focus and input.
const clips = %s;
const pid = %s, hwnd = %s;
const result = await cua.listWindows(pid === null ? {} : {pid});
const windows = Array.isArray(result) ? result : result.windows;
const matches = windows.filter(w => /^tModLoader\\b/i.test(w.title) &&
    w.pid > 0 && w.window_id && !w.minimized && w.is_on_screen !== false &&
    (pid === null || w.pid === pid) && (hwnd === null || w.window_id === hwnd));
if (matches.length !== 1) throw new Error("Expected one visible tModLoader window");
const target = {pid: matches[0].pid, windowId: matches[0].window_id};
const app = await cua.getApp(target);
const state = await app.getState({include_screenshot: false, max_elements: 8});
if (!state.snapshot_id) throw new Error("Unverified tModLoader window");
return {target, clips, executed: false, executor: "capture_showcase.py --control cua"};
""" % (json.dumps(clips, indent=2), json.dumps(pid), json.dumps(hwnd))


def clip_plan(spec: tuple, tod: str) -> dict:
    weapon, clip_id, _, _, seconds, kind = spec
    return dict(run_id=f"{weapon}-{clip_id}-{tod}", seconds=seconds, arena=f"/lolqa arena {spec[2]} {tod}",
                sequence=POLISH_SEQUENCES.get(kind) or SEQUENCES[kind])


def cua_call(cli: str, action: str, **target) -> None:
    payload = json.dumps(dict(session=f"wiki-{os.getpid()}", **target))
    result = sp.run([cli, action, payload], capture_output=True, text=True,
                    encoding="utf-8", timeout=10, check=True)
    compact = "".join(result.stdout.split())
    if '"isError":true' in compact or '"landed_on_target":false' in compact:
        raise RuntimeError(f"CUA refused {action}: {result.stdout[:300]}")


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
    r = sp.run(cmd, cwd=WIKI_ROOT, text=True, capture_output=capture)
    if r.returncode:
        sys.stderr.write(r.stderr or "")
        raise SystemExit(f"FAILED ({r.returncode}): {' '.join(map(str, cmd))}\n{r.stdout if capture else ''}")
    return r.stdout if capture else ""


def close_game(pid: int) -> None:
    # Never terminate another session's game on retry or cleanup.
    sp.run(["taskkill", "/F", "/PID", str(pid)], capture_output=True)


def place_window(hwnd: int, w: int = 2560, h: int = 1440) -> None:
    """Fill a 1440p monitor with the game, so clips never come out scaled down to a smaller primary one."""
    import ctypes
    from ctypes import wintypes as wt
    user = ctypes.WinDLL("user32", use_last_error=True)
    user.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    found: list[tuple[int, int]] = []
    proto = ctypes.WINFUNCTYPE(wt.BOOL, wt.HMONITOR, wt.HDC, ctypes.POINTER(wt.RECT), wt.LPARAM)

    def collect(_monitor, _dc, area, _data):
        r = area.contents
        if r.right - r.left >= w and r.bottom - r.top >= h:
            found.append((r.left, r.top))
        return True

    user.EnumDisplayMonitors(None, None, proto(collect), 0)
    if not found:
        raise SystemExit(f"No {w}x{h} monitor is active")
    handle = wt.HWND(hwnd)
    style = user.GetWindowLongW(handle, -16)
    user.SetWindowLongW(handle, -16, style & ~0x00CF0000)  # no caption or resize frame
    size = wt.RECT()
    for _ in range(5):
        user.SetWindowPos(handle, None, *found[0], w, h, 0x0004 | 0x0020)  # NOZORDER | FRAMECHANGED
        time.sleep(1)
        user.GetClientRect(handle, ctypes.byref(size))
        if (size.right, size.bottom) == (w, h):
            return
    raise SystemExit(f"Game window stayed at {size.right}x{size.bottom}, expected {w}x{h}")


def poster_time(clip_id):
    return {"sakura-maiden": 9.0, "sun-disc": 10.0, "soul-armor": 13.0, "clang": 3.45, "eclipse": 3.4, "detonate": 2.6, "overdrive": 1.0,
            "glaciate": 1.0, "cloudburst": .65, "sandswipe": .65,
            "whip-box": 2.35, "summon": 2.2}.get(clip_id, 1.6)


def build_contact_sheet(clips: list[tuple], out_dir: Path, tod: str, sheet_path: Path) -> None:
    cols = 4 if len(clips) >= 4 else len(clips)
    rows = (len(clips) + cols - 1) // cols
    inputs: list[str] = []
    filters: list[str] = []
    for idx, (weapon, clip_id, *_rest) in enumerate(clips):
        mp4 = out_dir / f"{weapon}-{clip_id}-{tod}.mp4"
        ss = str(poster_time(clip_id))
        inputs += ["-threads", "1", "-ss", ss, "-i", str(mp4)]
        filters.append(f"[{idx}:v]scale=480:270[v{idx}]")
    # Pad grid with black tiles if needed
    total_cells = cols * rows
    for idx in range(len(clips), total_cells):
        filters.append(f"color=c=black:s=480x270:d=1[v{idx}]")
    row_labels = []
    for r in range(rows):
        row_inputs = "".join(f"[v{r * cols + c}]" for c in range(cols))
        stack = f"hstack=inputs={cols}" if cols > 1 else "null"
        filters.append(f"{row_inputs}{stack}[row{r}]")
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
    parser.add_argument("--batch", nargs="+", choices=tuple(BATCHES))
    parser.add_argument("--only", nargs="+", metavar="WEAPON[:CLIP]", help="Limit capture or export (comma or space separated, defaults to sky_all)")
    parser.add_argument("--emit-cua-script", type=Path, metavar="PATH",
                        help="Export Luna run_script window check and timed runner plans, then exit offline")
    parser.add_argument("--control", choices=("win32", "cua"), default="win32",
                        help="Focus backend. Timed inputs use the foreground-checked QA runner.")
    parser.add_argument("--scenes", nargs="+", choices=("day", "night"), default=["day", "night"])
    parser.add_argument("--force", action="store_true", help="Re-record even if clip already exists")
    parser.add_argument("--wait-free", type=int, default=300, help="Wait up to N seconds for another tML to exit")
    parser.add_argument("--source-dir", type=Path, help="Take the mod build, player and world from here instead of the shared tModLoader folder")
    args = parser.parse_args()
    args.batch = args.batch or (["sky_all"] if args.only else ["v2s6a", "v2s5"])
    try:
        selected = select_specs(args.batch, args.only)
    except ValueError as exc:
        parser.error(str(exc))
    if args.emit_cua_script:
        clips = [clip_plan(spec, tod) for specs in selected.values() for tod in args.scenes for spec in specs]
        args.emit_cua_script.parent.mkdir(parents=True, exist_ok=True)
        args.emit_cua_script.write_text(cua_script(clips), encoding="utf-8")
        print(f"Exported {len(clips)} Luna clip plans to {args.emit_cua_script}")
        return 0
    cua = None
    if args.control == "cua":
        configured = os.environ.get("CUA_DRIVER_PATH")
        cua = (shutil.which(configured) if configured else None) or shutil.which("cua-driver")
        if not cua:
            parser.error("--control cua requires cua-driver via CUA_DRIVER_PATH or PATH")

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
    sequences = SEQUENCES | POLISH_SEQUENCES
    for name, data in sequences.items():
        p = seq_dir / f"{name}.json"
        p.write_text(json.dumps(data), encoding="utf-8")
        seq_paths[name] = p

    reports: dict[Path, list[dict]] = {}

    def report(path: Path, weapon: str, clip_id: str, tod: str, attempts: int, score: float,
               telemetry: tuple[str, list[str]] | None = None) -> bool:
        rows = reports.setdefault(path.parent, [])
        previous = next((r for r in rows if (r["weapon"], r["clip_id"], r["tod"]) ==
                         (weapon, clip_id, tod)), {})
        # A cached file or a silent retry cannot clear a known telemetry failure.
        tel_status, reasons = telemetry or (MISSING, [])
        history = previous.get("telemetry_attempts", []) if attempts != 1 else []
        if telemetry is not None:
            history.append(dict(attempt=attempts, status=tel_status, reasons=reasons))
        if telemetry is None or (tel_status == MISSING and previous.get("telemetry_status") == "FAIL"):
            tel_status = previous.get("telemetry_status", MISSING)
            reasons = previous.get("telemetry_reasons", [])
        checksum = digest(path)
        if not attempts and previous.get("sha256") != checksum:
            tel_status, reasons = MISSING, ["Missing or changed Sky Arena capture"]
        passed = (score >= MOTION_THRESHOLD and tel_status == "PASS" and not reasons
                  and (attempts > 0 or previous.get("status") == "PASS"))
        status = "PASS" if passed else "FAIL"
        rows[:] = [row for row in rows if (row["weapon"], row["clip_id"], row["tod"]) != (weapon, clip_id, tod)]
        rows.append(dict(weapon=weapon, clip_id=clip_id, tod=tod, motion_score=score, sha256=checksum,
                         telemetry_status=tel_status, telemetry_reasons=reasons, telemetry_attempts=history,
                         attempts=attempts, status=status))
        tmp = path.parent / "qa_report.json.tmp"
        tmp.write_text(json.dumps(rows, indent=2) + "\n", encoding="utf-8")
        tmp.replace(path.parent / "qa_report.json")
        print(f"[QA] {status} {path.name} motion={score:.5f} attempts={attempts} telemetry={tel_status} {reasons}", flush=True)
        return passed

    # Cached clips also have to pass. Zero attempts means no new recording.
    jobs: list[tuple[str, Path, str, tuple]] = []
    for batch_name, specs in selected.items():
        out_dir = batch_dir(batch_name)
        out_dir.mkdir(parents=True, exist_ok=True)
        prior_report = out_dir / "qa_report.json"
        if prior_report.is_file():
            reports[out_dir] = json.loads(prior_report.read_text(encoding="utf-8-sig"))
        for tod in args.scenes:
            for spec in specs:
                mp4 = out_dir / f"{spec[0]}-{spec[1]}-{tod}.mp4"
                if not args.force and mp4.is_file() and report(mp4, *spec[:2], tod, 0, motion_score(mp4)):
                    continue
                jobs.append((batch_name, out_dir, tod, spec))

    if not jobs:
        print("All requested clips already exist (use --force to re-record).", flush=True)
        return 0

    run([*RUN, "stage", "--save-dir", str(PROFILE), "--player", PLAYER, "--world", WORLD, "--fancy-lighting",
         *(["--source-dir", str(args.source_dir)] if args.source_dir else [])])
    cfg_path = PROFILE / "config.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8-sig"))
    cfg.update(
        Fullscreen=False,
        WindowBorderless=True,
        DisplayWidth=2560,
        DisplayHeight=1440,
        Zoom=1.25,
        MapEnabled=False,
    )
    cfg_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")
    bind_active(PROFILE / "input profiles.json")

    out = run(
        [*RUN, "launch", "--save-dir", str(PROFILE), "--skipselect", f"{PLAYER}:{DISPLAY_WORLD}", "--wait-seconds", "90", "--settle-seconds", "6"],
        capture=True,
    )
    window = json.loads(out.strip().splitlines()[-1])
    hwnd = window["hwnd"]
    try:
        place_window(hwnd)
        print(f"Launched tModLoader hwnd={hwnd} for {len(jobs)} clips", flush=True)

        def game(*gargs: str) -> None:
            op = gargs[0]
            if op == "focus":
                if cua:
                    import ctypes
                    cua_call(cua, "bring_to_front", pid=window["pid"], window_id=hwnd)
                    if ctypes.windll.user32.GetForegroundWindow() != hwnd:
                        raise RuntimeError("CUA focus verification failed")
                else:
                    run([*RUN, "focus", "--hwnd", str(hwnd)])
                return
            for attempt in range(4):
                game("focus")
                time.sleep(0.12)
                r = sp.run([*RUN, op, "--hwnd", str(hwnd), *gargs[1:]], cwd=WIKI_ROOT, text=True, capture_output=True)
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

        for batch_name, out_dir, tod, spec in jobs:
            weapon, clip_id, arena_preset, extra_dummies, secs, seq_kind = spec
            out_mp4 = out_dir / f"{weapon}-{clip_id}-{tod}.mp4"
            print(
                f"[{batch_name.upper()}] {weapon} ({clip_id}) [{tod}, {arena_preset}, +{extra_dummies}d] -> {out_mp4.name}",
                flush=True,
            )
            plan = clip_plan(spec, tod)
            for attempt in (1, 2):
                if cua:
                    cua_call(cua, "run_script", script=cua_script([plan], window["pid"], hwnd))
                telemetry = setup_and_record(game, seq_paths[seq_kind], arena_preset, extra_dummies,
                                             weapon, seq_kind, clip_id, tod, secs, out_mp4)
                if report(out_mp4, weapon, clip_id, tod, attempt, motion_score(out_mp4), telemetry):
                    break
                if attempt == 1:
                    print(f"[RETRY] Refocusing and resetting arena for {out_mp4.name}", flush=True)
                    time.sleep(0.45)
            else:
                out_mp4.with_suffix(".cua.js").write_text(cua_script([plan]), encoding="utf-8")
    finally:
        try:
            if cua:
                cua_call(cua, "end_session")
        finally:
            close_game(window["pid"])

    requested = {(folder, spec[0], spec[1], tod) for _, folder, tod, spec in jobs}
    failed = [f"{r['weapon']}-{r['clip_id']}-{r['tod']}" for folder, rows in reports.items()
              for r in rows if r["status"] == "FAIL" and
              (folder, r["weapon"], r["clip_id"], r["tod"]) in requested]
    if failed:
        print("QA FAILED after retry. Do not encode: " + ", ".join(failed), file=sys.stderr)
        return 2

    for batch_name, specs in selected.items():
        if not specs:
            continue
        out_dir = batch_dir(batch_name)
        for tod in args.scenes:
            sheet = out_dir / f"contact_{tod}.png"
            build_contact_sheet(specs, out_dir, tod, sheet)
            print(f"CONTACT_SHEET: {sheet}", flush=True)

    print("DONE_ALL_SHOWCASE_CLIPS", flush=True)
    return 0


def setup_and_record(game, sequence: Path, arena_preset: str, extra_dummies: int,
                     weapon: str, seq_kind: str, clip_id: str, tod: str, secs: float,
                     out_mp4: Path) -> tuple[str, list[str]]:
    # BuildArena selects walls and torches only. Reset the clock even on retries.
    game("chat", "--text", f"/lolqa {tod}")
    time.sleep(0.7)
    game("chat", "--text", f"/lolqa arena {arena_preset} {tod}")
    time.sleep(0.95)
    # Leave aoe_multi at its native 1.25x even for Black Hole Gauntlet.
    if arena_preset in ("melee_arc", "dash_active"):
        game("chat", "--text", "/lolqa zoom 1.75")
    if seq_kind in ("p8_jhin", "p8_lotus"):
        game("chat", "--text", "/lolqa v2s4")
    if extra_dummies > 0:
        game("chat", "--text", "/lolqa dummy clear")
        time.sleep(0.25)
        for _ in range(extra_dummies):
            game("chat", "--text", "/lolqa dummy static")
            time.sleep(0.25)
    companion = ""
    if weapon == "heartsteel":
        companion = " infinity_edge"
    elif arena_preset == "aura_ring" or weapon in ("prowlers_claw", "black_hole_gauntlet"):
        companion = " dorans_bow"
    game("chat", "--text", f"/lolqa equip {weapon}{companion}")
    time.sleep(0.45)
    game("chat", "--text", "/lolqa cd")
    time.sleep(0.35)
    game("key", "--key", "1")
    time.sleep(0.25)
    if needs_heal(weapon, clip_id):
        game("chat", "--text", "/lolqa hurt 50")
        time.sleep(0.35)
    game("chat", "--text", f"/lolqa tel start {weapon}-{clip_id}-{tod} {weapon} {clip_id} {tod}")
    started_ns = time.time_ns()
    game(
        "record",
        "--fps",
        "60",
        "--seconds",
        str(secs),
        "--out",
        str(out_mp4),
        "--seq",
        "@" + str(sequence),
    )
    game("chat", "--text", "/lolqa tel flush")
    return read_telemetry(PROFILE / "qa_telemetry.json", started_ns, weapon, clip_id, tod, arena_preset)


if __name__ == "__main__":
    raise SystemExit(main())
