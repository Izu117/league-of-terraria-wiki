"""Sync League of Terraria SSOT data, en-US localization, and item sprites into public/ (stdlib only)."""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import date
import getpass
import json
import math
import os
from pathlib import Path
import re
import struct
import sys

ANVIL = "prismatic_anvil"
UNANNOUNCED = {"yi_project_blade"}
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
WIN_DRIVE_PATH_RE = re.compile(
    r"(?<![A-Za-z0-9])[A-Za-z]:[/\\]+(?:Users|Windows|Program Files|[A-Za-z0-9._-]+[/\\]+)",
    re.IGNORECASE,
)
FORBIDDEN_MARKERS = (
    "ddragon_ref",
    "refs/",
)
VIET_DIACRITIC_RE = re.compile(
    r"[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]"
)
DEFAULT_LEGAL = (
    'League of Terraria was created under Riot Games\' "Legal Jibber Jabber" '
    "policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project."
)


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8-sig"))


def parse_build_txt(path: Path) -> dict[str, str]:
    info: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        info[k.strip()] = v.strip()
    return info


def parse_legal_line(path: Path) -> str:
    if not path.is_file():
        return DEFAULT_LEGAL
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        if "Legal Jibber Jabber" in line:
            return line.strip()
    return DEFAULT_LEGAL


def plain_dashes(text: str) -> str:
    """The site does not print long dashes; game strings are reworded on the way in."""
    text = re.sub(r"(?m)^((?:LMB|RMB)(?: Hold)?) — ", r"\1: ", text)
    return text.replace(" — ", ", ")


def parse_localization_en(mod_root: Path) -> dict[str, list[str]]:
    path = mod_root / "Localization/en-US_Mods.LeagueOfItemsReborn.hjson"
    raw = path.read_text(encoding="utf-8-sig")
    result: dict[str, list[str]] = {}
    for key, body in re.findall(r"(?ms)^[ \t]+(LoI_\w+|PrismaticAnvilItem):\s*\{(.*?)^[ \t]+\}", raw):
        fields: dict[str, str] = {}
        name_m = re.search(r"(?m)^\s*DisplayName:[ \t]*(.*)$", body)
        if name_m:
            val = name_m.group(1).strip().rstrip(",")
            fields["DisplayName"] = json.loads(val) if val.startswith('"') else val
        tip_block = re.search(r"(?m)^[ \t]*Tooltip:\s*'''[ \t]*\r?\n(.*?)\r?\n[ \t]*'''", body, re.S)
        if tip_block:
            fields["Tooltip"] = "\n".join(line.strip() for line in tip_block.group(1).splitlines())
        else:
            tip_line = re.search(r"(?m)^\s*Tooltip:[ \t]*(.*)$", body)
            if tip_line:
                val = tip_line.group(1).strip().rstrip(",")
                fields["Tooltip"] = json.loads(val) if val.startswith('"') else val
        shift = re.search(r"(?m)^[ \t]*ShiftTooltip:\s*'''[ \t]*\r?\n(.*?)\r?\n[ \t]*'''", body, re.S)
        detail = "\n".join(line.strip() for line in shift[1].splitlines()) if shift else ""
        tip = fields.get("Tooltip", "")
        if detail and tip:
            lines = tip.splitlines()
            if lines and "hold shift" in lines[-1].lower():
                lines = lines[:-1]
            tip = "\n".join(lines).strip()
        result[key] = [fields.get("DisplayName", key).replace(" — ", ": "), plain_dashes(tip), plain_dashes(detail)]
    return result


def read_png_checked(path: Path, label: str) -> tuple[bytes, list[int]]:
    if not path.is_file():
        raise FileNotFoundError(f"Missing PNG asset: {label}")
    data = path.read_bytes()
    if not data.startswith(PNG_MAGIC) or len(data) < 24:
        raise ValueError(f"Invalid PNG header: {label}")
    w, h = struct.unpack(">II", data[16:24])
    if w <= 0 or h <= 0:
        raise ValueError(f"Invalid PNG dimensions for {label}: {w}x{h}")
    return data, [w, h]


def write_bytes_idempotent(target: Path, data: bytes, check_only: bool, drifts: list[str]) -> bool:
    if target.is_file() and target.read_bytes() == data:
        return False
    if check_only:
        drifts.append(target.as_posix())
        return False
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return True


def dump_json_bytes(obj: object) -> bytes:
    return (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def _build_privacy_terms() -> tuple[str, ...]:
    terms = list(FORBIDDEN_MARKERS)
    try:
        user = getpass.getuser().strip()
    except Exception:
        user = ""
    if len(user) >= 4:
        terms.append(user)
    extra = os.environ.get("LOI_PRIVACY_TERMS", "")
    for part in extra.split(","):
        term = part.strip()
        if term:
            terms.append(term)
    return tuple(dict.fromkeys(terms))


def scan_text_for_leaks(text: str, label: str) -> None:
    drive_match = WIN_DRIVE_PATH_RE.search(text)
    if drive_match:
        raise ValueError(f"Forbidden Windows path found in {label}")
    lower = text.lower()
    for marker in _build_privacy_terms():
        if marker.lower() in lower:
            raise ValueError(f"Forbidden path/marker found in {label}")
    cleaned = text.replace("Bézier", "Bezier").replace("bézier", "bezier")
    match = VIET_DIACRITIC_RE.search(cleaned)
    if match:
        raise ValueError(f"Unexpected non-English character in {label}")


def build_catalog(mod_root: Path) -> tuple[dict, list[tuple[str, bytes]], int]:
    items = read_json(mod_root / "Assets/Data/items_compiled.json")["items"]
    graph_nodes = read_json(mod_root / "data/crafting_graph.json")["nodes"]
    graph = {n["id"]: n for n in graph_nodes}
    weights = read_json(mod_root / "data/stats.json")["statWeights"]
    tiers = sorted(read_json(mod_root / "data/tiers.json")["tiers"], key=lambda t: t["order"])
    tier_order = {t["id"]: t["order"] for t in tiers}
    en_loc = parse_localization_en(mod_root)

    rows: dict[str, dict] = {}
    relics: list[str] = []
    icon_blobs: list[tuple[str, bytes]] = []
    weapon_count = 0

    for item in items:
        key = item["id"]
        recipe = item["recipe"]
        method = recipe.get("obtainMethod") or item.get("obtainMethod") or "craft"
        if method == "moonlord_relic":
            relics.append(key)
        weapon = item.get("weaponData")
        if weapon:
            weapon_count += 1
            score = round(weapon["baseDamage"] * 60 / weapon["useTime"], 2)
        else:
            score = round(sum(float(v) * weights.get(k, 1) for k, v in item["stats"].items()), 2)

        sprite_bytes, size = read_png_checked(
            mod_root / "Assets/Textures/Items" / f"{key}.png",
            f"item:{key}",
        )
        icon_blobs.append((f"assets/items/{key}.png", sprite_bytes))

        gold = round(item["terrariaValueCopper"] / 10000, 2) if method == "shop" else None
        rows[key] = {
            "id": key,
            "slot": item["slotType"],
            "tier": tier_order[item["tier"]],
            "tierId": item["tier"],
            "rarity": item.get("rarity", "White"),
            "text": en_loc[item["internalName"]],
            "stats": item.get("stats", {}),
            "passive": [p["id"] for p in item.get("passives", [])],
            "active": (item.get("active") or {}).get("id"),
            "score": score,
            "weapon": weapon,
            "method": method,
            "gold": gold,
            "parts": dict(Counter(recipe.get("components", []))),
            "mats": recipe.get("terrariaMaterials", []),
            "station": recipe.get("station", "") if method == "craft" else "",
            "upgrades": list(dict.fromkeys(graph[key]["upgradesInto"])),
            "size": size,
            "sprite": f"assets/items/{key}.png",
        }

    if len(rows) != len(items) or set(rows) != set(graph):
        raise ValueError("Item count mismatch between items_compiled.json and crafting_graph.json")

    for key, row in rows.items():
        expected_upgrades = {k for k, v in rows.items() if key in v["parts"]}
        if set(row["upgrades"]) != expected_upgrades:
            raise ValueError(f"Asymmetric upgradesInto for item '{key}'")
        if not rows.keys() >= row["parts"].keys():
            raise ValueError(f"Unresolved component link for item '{key}'")

    # The Owner has not decided how these are obtained; publish no recipe until they do.
    for key in UNANNOUNCED & set(rows):
        for part in rows[key]["parts"]:
            rows[part]["upgrades"].remove(key)
        rows[key].update(method="tbd", parts={}, mats=[], station="")

    anvil_text = ["Prismatic Anvil", "Dropped by Moon Lord. Use to choose one relic below.", ""]
    entry = en_loc.get("PrismaticAnvilItem")
    if entry and entry[1]:
        anvil_text = [entry[0], entry[1], entry[2] if len(entry) > 2 else ""]

    anvil_bytes, anvil_size = read_png_checked(
        mod_root / "Assets/Textures/Items_Custom" / f"{ANVIL}.png",
        f"item:{ANVIL}",
    )
    icon_blobs.append((f"assets/items/{ANVIL}.png", anvil_bytes))

    rows[ANVIL] = {
        "id": ANVIL,
        "slot": "relic",
        "tier": tiers[-1]["order"],
        "tierId": tiers[-1]["id"],
        "rarity": tiers[-1]["rarity"],
        "text": anvil_text,
        "stats": {},
        "passive": [],
        "active": None,
        "score": None,
        "weapon": None,
        "method": "drop",
        "gold": None,
        "parts": {},
        "mats": [],
        "station": "",
        "upgrades": relics,
        "size": anvil_size,
        "sprite": f"assets/items/{ANVIL}.png",
    }

    catalog = {
        "locale": "en-US",
        "anvil": ANVIL,
        "tiers": tiers,
        "items": list(rows.values()),
    }
    return catalog, icon_blobs, weapon_count


def validate_trigger(owner: dict, label: str) -> None:
    if "trigger" not in owner:
        return
    trigger = owner["trigger"]
    if isinstance(trigger, dict) and set(trigger) == {"key", "label"}:
        values = trigger.values()
    else:
        values = (trigger,)
    for value in values:
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"Invalid trigger for {label}")
        scan_text_for_leaks(value, "showcase trigger")


def validate_variant(variant: dict, label: str) -> None:
    if not isinstance(variant, dict):
        raise ValueError(f"Invalid variant for {label}")
    for key in ("fps", "width", "height", "frames"):
        if key == "frames" and key not in variant:
            continue
        value = variant.get(key)
        if type(value) is not int or value <= 0 or (key in ("width", "height") and value % 2):
            raise ValueError(f"Invalid {key} for {label}")
    duration = variant.get("durationSec")
    if type(duration) not in (int, float) or not math.isfinite(duration) or duration <= 0:
        raise ValueError(f"Invalid durationSec for {label}")
    frames = variant.get("frames")
    if frames is not None and abs(duration * variant["fps"] - frames) > 2 + 1e-9:
        raise ValueError(f"Frame count disagrees with durationSec for {label}")
    if not isinstance(variant.get("fancyLighting"), bool):
        raise ValueError(f"Invalid fancyLighting for {label}")
    if "anchorFrame" in variant:
        anchor = variant["anchorFrame"]
        if type(anchor) is not int or anchor < 0 or (frames is not None and anchor >= frames):
            raise ValueError(f"Invalid anchorFrame for {label}")
    for key in ("lighting", "tag"):
        if key in variant and not isinstance(variant[key], str):
            raise ValueError(f"Invalid {key} for {label}")


def validate_media(media: dict, root: Path, version: int, label: str) -> Path:
    for key, extension in (("mp4", ".mp4"), ("poster", ".webp")):
        rel = media.get(key)
        if (not isinstance(rel, str) or rel.startswith("/") or ".." in rel.split("/")
                or re.search(r"[:\\%?#\x00-\x1f]", rel) or Path(rel).suffix.lower() != extension
                or (version == 3 and (not rel.startswith("./assets/media/") or ".." in rel
                                      or "//" in rel or "/./" in rel))):
            raise ValueError(f"Invalid relative {key} path for {label}")
        target = (root / rel).resolve()
        if not target.is_relative_to(root) or (version == 3 and not target.is_relative_to(root / "assets/media")):
            raise ValueError(f"Unsafe {key} path for {label}")
        if not target.is_file():
            raise FileNotFoundError(f"Missing {key} for {label}")
        if key == "mp4":
            video = target
    return video


def audit_video(path: Path) -> None:
    if __package__:
        from .encode_showcase import probe_video
    else:
        from encode_showcase import probe_video
    info = probe_video(path, count_keyframes=False)
    expected = {"codec": "h264", "pix_fmt": "yuv420p", "audio_streams": 0, "moov_before_mdat": True}
    for key, value in expected.items():
        if info[key] != value:
            raise ValueError(f"Media audit failed for {path.name}: expected {key}={value}")


def add_previews(catalog: dict, path: Path, out_dir: Path) -> int:
    """Weapons shown before the mod ships them. Their sprites are kept in public/assets/items by hand."""
    items = read_json(path)["items"] if path.is_file() else []
    known = {item["id"] for item in catalog["items"]}
    for item in items:
        if item["id"] in known:
            raise ValueError(f"'{item['id']}' is in the mod now: remove it from {path.name}")
        read_png_checked(out_dir / item["sprite"], f"preview:{item['id']}")
    catalog["items"].extend(items)
    return len(items)


def validate_mechanics(entry: dict, item_id: str, out_dir: Path, audit_media: bool) -> None:
    """Per-ability notes on an item; their clips are extra cuts and are not counted as takes."""
    seen: set[str] = set()
    for part in entry.get("mechanics", []):
        label = f"{item_id}/mechanic/{part.get('id')}"
        for field in ("id", "name", "text"):
            value = part.get(field)
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"Invalid {field} for {label}")
            scan_text_for_leaks(value, "showcase mechanic")
        if part["id"] in seen:
            raise ValueError(f"Duplicate mechanic '{label}'")
        seen.add(part["id"])
        validate_trigger(part, label)
        clip = part.get("clip")
        if clip is None:
            continue
        for name, media in clip["variants"].items():
            validate_variant(media, f"{label}/{name}")
            video = validate_media(media, out_dir, 3, f"{label}/{name}")
            if audit_media:
                audit_video(video)


def validate_showcase(showcase: dict, valid_ids: set[str], out_dir: Path,
                      audit_media: bool = False) -> dict[str, int]:
    version = showcase.get("schemaVersion")
    if type(version) is not int or version not in (2, 3):
        raise ValueError("Expected showcase schemaVersion 2 or 3")
    variant_count = paired_count = 0
    entries = 0
    clips_present = 0
    items_with_clips = 0
    seen_ids: set[str] = set()
    slices = showcase.get("slices", [])
    if not isinstance(slices, list) or not slices:
        raise ValueError("showcase.json must contain a non-empty 'slices' array")

    for spec_id in showcase.get("hero", {}).get("specimens", []):
        if spec_id not in valid_ids:
            raise ValueError(f"Hero specimen '{spec_id}' does not exist in compiled catalog")

    out_resolved = out_dir.resolve()
    for sl in slices:
        if not sl.get("id"):
            raise ValueError("Every showcase slice requires an 'id'")
        items = sl.get("items", [])
        for entry in items:
            item_id = entry.get("id")
            if item_id not in valid_ids:
                raise ValueError(f"Showcase item '{item_id}' does not exist in compiled catalog")
            if item_id in seen_ids:
                raise ValueError(f"Duplicate showcase item '{item_id}'")
            seen_ids.add(item_id)
            entries += 1
            validate_trigger(entry, item_id)
            clips = entry.get("clips")
            if not isinstance(clips, list):
                raise ValueError(f"Showcase item '{item_id}' requires a clips array")
            items_with_clips += bool(clips)
            clip_ids = set()
            for clip in clips:
                if not isinstance(clip, dict):
                    raise ValueError(f"Invalid clip for '{item_id}'")
                for field in ("id", "label"):
                    value = clip.get(field)
                    if not isinstance(value, str) or not value.strip():
                        raise ValueError(f"Invalid clip {field} for '{item_id}'")
                clip_id = clip["id"].strip()
                if clip_id in clip_ids:
                    raise ValueError(f"Duplicate clip '{clip_id}' for '{item_id}'")
                clip_ids.add(clip_id)
                label = f"{item_id}/{clip_id}"
                validate_trigger(clip, label)
                if version == 2:
                    variants = {"flat": clip}
                else:
                    variants = clip.get("variants")
                    if not isinstance(variants, dict) or not variants or variants.keys() - {"night", "day"}:
                        raise ValueError(f"Invalid variants for {label}")
                for name, media in variants.items():
                    if version == 3:
                        validate_variant(media, f"{label}/{name}")
                    video = validate_media(media, out_resolved, version, f"{label}/{name}")
                    if audit_media:
                        audit_video(video)
                if len(variants) == 2:
                    for key in ("fps", "width", "height", "fancyLighting"):
                        if variants["night"][key] != variants["day"][key]:
                            raise ValueError(f"Mismatched {key} for {label}")
                    paired_count += 1
                variant_count += len(variants)
                clips_present += 1
            validate_mechanics(entry, item_id, out_resolved, audit_media)
    return {
        "showcaseCount": entries,
        "clipsPresent": clips_present,
        "clipsPending": entries - items_with_clips,
        "clips_present": clips_present,
        "items_with_clips": items_with_clips,
        "takeCount": clips_present,
        "variantCount": variant_count,
        "pairedTakeCount": paired_count,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync League of Terraria SSOT data (en-US) into public/")
    parser.add_argument(
        "--mod-root",
        type=Path,
        default=Path(os.environ.get("LOI_MOD_ROOT") or (Path(__file__).resolve().parents[2] / "LeagueOfItemsReborn")),
    )
    parser.add_argument("--out", type=Path, default=Path("public"))
    parser.add_argument("--showcase", type=Path, default=Path("data/showcase.json"))
    parser.add_argument("--build-date", default=date.today().isoformat())
    parser.add_argument("--check", action="store_true", help="Verify public/ matches inputs without writing")
    parser.add_argument("--audit-media", action="store_true", help="Probe all showcase MP4s and check faststart")
    args = parser.parse_args()

    mod_root = args.mod_root.resolve()
    out_dir = args.out.resolve()
    showcase_path = args.showcase.resolve()

    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.build_date):
        print(f"error: invalid --build-date '{args.build_date}' (expected YYYY-MM-DD)", file=sys.stderr)
        return 1
    if not mod_root.is_dir():
        print("error: --mod-root not found", file=sys.stderr)
        return 1
    if not showcase_path.is_file():
        print("error: --showcase not found", file=sys.stderr)
        return 1

    build_info = parse_build_txt(mod_root / "build.txt")
    legal_line = parse_legal_line(mod_root / "description.txt")
    catalog, icon_blobs, weapon_count = build_catalog(mod_root)
    previews = add_previews(catalog, showcase_path.parent / "previews.json", out_dir)
    valid_ids = {item["id"] for item in catalog["items"]}
    # Legacy items stay in the mod but are not listed on the site. Old showcase records may still name them.
    weapon_count -= sum(1 for i in catalog["items"] if i["method"] == "legacy" and i["slot"] == "weapon")
    catalog["items"] = [i for i in catalog["items"] if i["method"] != "legacy"]

    brand_blobs: list[tuple[str, bytes]] = []
    for name in ("icon.png", "icon_small.png"):
        blob, _ = read_png_checked(mod_root / name, f"brand:{name}")
        brand_blobs.append((f"assets/brand/{name}", blob))

    showcase = read_json(showcase_path)
    # Newest finished weapon first. A rework does not move a weapon up; ties keep the written order.
    for sl in showcase["slices"]:
        sl["items"].sort(key=lambda entry: entry.get("finishedAt", entry["updatedAt"]), reverse=True)
    counts = validate_showcase(showcase, valid_ids, out_dir, args.audit_media)

    meta = {
        "displayName": build_info.get("displayName", "League of Terraria"),
        "author": build_info.get("author", "Izu"),
        "version": build_info.get("version", "0.0.0"),
        "locale": "en-US",
        "legalLine": legal_line,
        "syncDate": args.build_date,
        "totalItems": len(catalog["items"]) - 1 - previews,
        "catalogCount": len(catalog["items"]) - previews,
        "weapons": weapon_count,
        **counts,
    }

    catalog_bytes = dump_json_bytes(catalog)
    # Keep the website catalog (including the Anvil) and expose enabled items separately.
    items_bytes = dump_json_bytes({"items": [i for i in catalog["items"] if i["id"] != ANVIL and i["method"] != "soon"]})
    showcase_bytes = dump_json_bytes(showcase)
    meta_path = out_dir / "data/meta.json"
    meta_bytes = dump_json_bytes(meta)
    # Only accept a byte-exact legacy v2 snapshot. All writes include the new counters.
    if args.check and showcase["schemaVersion"] == 2 and meta_path.is_file():
        legacy = {k: v for k, v in meta.items() if k not in ("takeCount", "variantCount", "pairedTakeCount")}
        legacy_bytes = dump_json_bytes(legacy)
        if meta_path.read_bytes() == legacy_bytes:
            meta_bytes = legacy_bytes

    for label, blob in (
        ("public/data/catalog.json", catalog_bytes),
        ("public/data/showcase.json", showcase_bytes),
        ("public/data/meta.json", meta_bytes),
    ):
        scan_text_for_leaks(blob.decode("utf-8"), label)

    drifts: list[str] = []
    icons_updated = 0
    for rel, blob in icon_blobs + brand_blobs:
        if write_bytes_idempotent(out_dir / rel, blob, args.check, drifts):
            if rel.startswith("assets/items/"):
                icons_updated += 1

    write_bytes_idempotent(out_dir / "data/items.json", items_bytes, args.check, drifts)
    write_bytes_idempotent(out_dir / "data/catalog.json", catalog_bytes, args.check, drifts)
    write_bytes_idempotent(out_dir / "data/showcase.json", showcase_bytes, args.check, drifts)
    write_bytes_idempotent(meta_path, meta_bytes, args.check, drifts)
    write_bytes_idempotent(out_dir / ".nojekyll", b"", args.check, drifts)

    if args.audit_media:
        print(f"Media audit passed: {counts['variantCount']} MP4s", file=sys.stderr)
    if args.check and drifts:
        print(
            json.dumps(
                {
                    "ok": False,
                    "drift_count": len(drifts),
                    "drift_sample": [Path(p).name for p in drifts[:10]],
                },
                ensure_ascii=False,
            ),
            file=sys.stderr,
        )
        return 1

    summary = {
        "ok": True,
        "mode": "check" if args.check else "sync",
        "locale": "en-US",
        "items": len(catalog["items"]) - 1,
        "catalog_total": len(catalog["items"]),
        "weapons": weapon_count,
        "showcase_entries": counts["showcaseCount"],
        "clips_present": counts["clips_present"],
        "items_with_clips": counts["items_with_clips"],
        "icons_total": len(icon_blobs),
        "icons_updated": icons_updated,
        "version": meta["version"],
        "sync_date": meta["syncDate"],
    }
    print(json.dumps(summary, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except OSError as exc:
        print(f"error: {exc.strerror or exc}", file=sys.stderr)
        sys.exit(1)
    except (ValueError, KeyError, OverflowError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        sys.exit(1)
