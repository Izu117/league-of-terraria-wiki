"""Build a sharp 3x3 Archival Forge QA contact sheet from qa/shots/ screenshots."""
from __future__ import annotations

import argparse
import json
import os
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

FONT_DIR = Path(os.environ.get("WINDIR", ".")) / "Fonts"

DEFAULT_SLOTS = [
    ("desktop-devlog-hero.png", "1. Desktop 1440×900 — Devlog Hero"),
    ("desktop-spotlight.png", "2. Desktop 1440×900 — Aatrox · Dark Spotlight"),
    ("desktop-animations-multi.png", "3. Desktop 1440×900 — Animations · Filters & Stacked Player"),
    ("desktop-wiki.png", "4. Desktop 1440×900 — Wiki Index (172 Entries · MP4 Badges)"),
    ("desktop-infobox.png", "5. Desktop 1440×900 — Aatrox Infobox · Controls & Recipe"),
    ("desktop-animations-empty.png", "6. Desktop 1440×900 — 404 · Retry & Empty Filter State"),
    ("mobile-devlog-hero.png", "7. Mobile 390×844 — Devlog Hero (Title First)"),
    ("mobile-infobox.png", "8. Mobile 390×844 — Animations & Aatrox Infobox"),
    ("crop-2x-type.png", "9. 2× Crop — Typography, Header & Specimens"),
]


def load_font(size: int):
    for candidate in (
        FONT_DIR / "georgiab.ttf",
        FONT_DIR / "arialbd.ttf",
        FONT_DIR / "arial.ttf",
    ):
        p = Path(candidate)
        if p.is_file():
            try:
                return ImageFont.truetype(str(p), size)
            except OSError:
                pass
    return ImageFont.load_default()


def load_body_font(size: int):
    for candidate in (FONT_DIR / "arialbd.ttf", FONT_DIR / "arial.ttf"):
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

    draw.text((pad, 14), "League of Terraria · Schema v3 — Archival Forge QA Contact Sheet", fill=BRASS, font=title_font)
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
            with Image.open(img_path) as raw:
                fitted = ImageOps.contain(raw.convert("RGB"), (bw, bh), Image.Resampling.LANCZOS)
                ox = left + (bw - fitted.width) // 2
                oy = box[1] + (bh - fitted.height) // 2
                sheet.paste(fitted, (ox, oy))
            if name == "desktop-infobox.png":
                # The recipe sits below the fold. Inset its actual DOM crop.
                with Image.open(shots_dir / "desktop-recipe.png") as raw:
                    recipe = ImageOps.contain(raw.convert("RGB"), (240, 88), Image.Resampling.LANCZOS)
                    rx, ry = box[2] - recipe.width - 8, box[3] - recipe.height - 8
                    draw.rectangle((rx - 2, ry - 2, box[2] - 6, box[3] - 6), fill=FRAME_BORDER)
                    sheet.paste(recipe, (rx, ry))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG", optimize=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate v3 9-panel QA contact sheet PNG.")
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
