"""Build a sharp 3x3 Archival Forge QA contact sheet from qa/shots/ screenshots."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

BG = (11, 14, 20)
PANEL_BG = (242, 237, 226)
FRAME_BORDER = (217, 178, 95)
RULE = (19, 23, 30)
BRASS = (217, 178, 95)
VELLUM = (242, 237, 226)
MUTED = (200, 194, 181)
VERDIGRIS = (99, 201, 185)
OXBLOOD = (232, 130, 132)

DEFAULT_SLOTS = [
    ("desktop-devlog-hero.png", "1. Desktop 1440×900 — Devlog Hero (12/12 Animated)"),
    ("desktop-spotlight.png", "2. Desktop 1440×900 — Black Hole Gauntlet · Live Video"),
    ("desktop-animations-multi.png", "3. Desktop 1440×900 — Animations (12/12 · Live Multi-Clip Gallery)"),
    ("desktop-wiki.png", "4. Desktop 1440×900 — Wiki Index (172 Entries · MP4 Badges)"),
    ("desktop-infobox.png", "5. Desktop 1440×900 — Aatrox Infobox · Live Multi-Clip"),
    ("desktop-animations-empty.png", "6. Desktop 1440×900 — Broken Video Fallback & Empty Filter State"),
    ("mobile-devlog-hero.png", "7. Mobile 390×844 — Devlog Hero (Title First)"),
    ("mobile-infobox.png", "8. Mobile 390×844 — Animations & Aatrox Infobox"),
    ("crop-2x-type.png", "9. 2× Crop — Typography, Header & Specimens"),
]


def load_font(size: int):
    for candidate in (
        "C:/Windows/Fonts/georgiab.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ):
        p = Path(candidate)
        if p.is_file():
            try:
                return ImageFont.truetype(str(p), size)
            except OSError:
                pass
    return ImageFont.load_default()


def load_body_font(size: int):
    for candidate in ("C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf"):
        p = Path(candidate)
        if p.is_file():
            try:
                return ImageFont.truetype(str(p), size)
            except OSError:
                pass
    return ImageFont.load_default()


def build_sheet(shots_dir: Path, out_path: Path, summary_text: str | None = None, ok: bool = True) -> None:
    cols, rows = 3, 3
    cell_w, cell_h = 640, 410
    pad = 20
    label_h = 34
    header_h = 68

    canvas_w = pad + cols * (cell_w + pad)
    canvas_h = header_h + pad + rows * (cell_h + label_h + pad)
    sheet = Image.new("RGB", (canvas_w, canvas_h), BG)
    draw = ImageDraw.Draw(sheet)

    title_font = load_font(26)
    sub_font = load_body_font(15)
    label_font = load_body_font(14)

    draw.text((pad, 14), "League of Terraria v2 — Archival Forge QA Contact Sheet", fill=BRASS, font=title_font)
    if summary_text:
        draw.text((pad, 44), summary_text, fill=VERDIGRIS if ok else OXBLOOD, font=sub_font)
    else:
        draw.text((pad, 44), "9-panel visual verification matrix (English-only · GitHub Pages subpath)", fill=MUTED, font=sub_font)
    draw.line((0, header_h - 2, canvas_w, header_h - 2), fill=FRAME_BORDER, width=2)

    for idx, (filename, label) in enumerate(DEFAULT_SLOTS):
        c = idx % cols
        r = idx // cols
        x = pad + c * (cell_w + pad)
        y = header_h + pad + r * (cell_h + label_h + pad)

        draw.rectangle((x, y, x + cell_w, y + cell_h + label_h), fill=PANEL_BG, outline=RULE, width=2)
        draw.rectangle((x, y, x + cell_w, y + label_h), fill=(19, 23, 30), outline=FRAME_BORDER, width=1)
        draw.text((x + 12, y + 9), label, fill=VELLUM, font=label_font)

        box = (x + 4, y + label_h + 4, x + cell_w - 4, y + label_h + cell_h - 4)
        bw, bh = box[2] - box[0], box[3] - box[1]
        pair = {
            "desktop-animations-empty.png": "desktop-fallback-details.png",
            "mobile-infobox.png": "mobile-animations.png",
        }.get(filename)
        panels = [pair, filename] if pair else [filename]
        bw = bw // len(panels)
        for i, name in enumerate(panels):
            img_path = shots_dir / name
            left = box[0] + i * bw
            if not img_path.is_file():
                draw.text((left + 8, box[1] + 16), f"MISSING: {name}", fill=(143, 32, 36), font=label_font)
                continue
            with Image.open(img_path) as raw:
                fitted = ImageOps.contain(raw.convert("RGB"), (bw, bh), Image.Resampling.LANCZOS)
                ox = left + (bw - fitted.width) // 2
                oy = box[1] + (bh - fitted.height) // 2
                sheet.paste(fitted, (ox, oy))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG", optimize=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate v2 9-panel QA contact sheet PNG.")
    parser.add_argument("--shots", type=Path, default=Path("qa/shots"))
    parser.add_argument("--out", type=Path, default=Path("qa/contact-sheet.png"))
    parser.add_argument("--report", type=Path, default=None)
    args = parser.parse_args()

    summary_text = None
    ok = True
    if args.report and args.report.is_file():
        rep = json.loads(args.report.read_text(encoding="utf-8"))
        passed = rep.get("summary", {}).get("passed", 0)
        failed = rep.get("summary", {}).get("failed", 0)
        ok = failed == 0
        summary_text = f"STATUS: {'PASS' if ok else 'FAIL'}  |  {passed} PASS  {failed} FAIL  |  Subpath /league-of-terraria-wiki/"

    build_sheet(args.shots.resolve(), args.out.resolve(), summary_text, ok)
    print(f"SHEET {args.out.as_posix()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
