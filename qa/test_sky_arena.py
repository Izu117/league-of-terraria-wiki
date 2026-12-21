"""Offline checks for Sky Arena. No tModLoader, profile or published media access."""
import copy
import json
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

from tools import capture_showcase as cap
from tools import encode_sky_arena_v2 as sky


class SkyTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(sky.MANIFEST.read_bytes())

    def test_coverage(self):
        for name, counts in {"sky_all": (37, 43), "v2s6b": (10, 10), "regress": (2, 3)}.items():
            specs = cap.BATCHES[name]
            self.assertEqual((len({s[0] for s in specs}), len(specs)), counts)
            self.assertEqual(len({s[:2] for s in specs}), len(specs))
        expected = {(i["id"], c["id"]) for sl in self.data["slices"][1:]
                    for i in sl["items"] for c in i["clips"]}
        self.assertEqual(expected | {s[:2] for s in cap.BATCHES["v2s6b"]},
                         {s[:2] for s in cap.BATCHES["sky_all"]})
        self.assertNotIn("puppeteer", {s[0] for s in cap.BATCHES["sky_all"]})
        self.assertEqual(cap.select_specs(["sky_all"], ["blade_of_the_ruined_king,yasuo_steel_tempest"])
                         ["sky_all"], cap.BATCHES["regress"])
        with self.assertRaises(ValueError):
            cap.select_specs(["regress"], ["terminus"])

    def test_commands(self):
        for spec in cap.BATCHES["sky_all"]:
            weapon, clip, preset, extra, seconds, kind = spec
            for tod in sky.SCENES:
                plan = cap.clip_plan(spec, tod)
                calls = []
                with patch.object(cap.time, "sleep"), patch.object(cap, "read_telemetry"):
                    cap.setup_and_record(lambda *args: calls.append(args), "seq", preset, extra,
                                         weapon, kind, clip, tod, seconds, "out")
                self.assertEqual(calls[0][-1], f"/lolqa {tod}")
                self.assertEqual(calls[1][-1], f"/lolqa arena {preset} {tod}")
                if preset == "aoe_multi":
                    self.assertFalse(any(c[-1].startswith(("/lolqa zoom", "/lolqa dummy")) for c in calls))
                for step in plan["sequence"]:
                    self.assertLess(step["t"] + step.get("hold_ms", 0) / 1000, seconds)
        self.assertEqual([s["t"] for s in cap.POLISH_SEQUENCES["p8_yasuo"]], [.25, .7, 1.15, 1.35])

    def test_gates(self):
        for weapon, clip, preset, *_ in cap.BATCHES["sky_all"]:
            good = dict(dummy_hits=1, total_heal=1, active_fired=True, eq3_fired=True)
            def status(record):
                return cap.evaluate_telemetry(record, weapon, clip, preset)[0]
            self.assertEqual(status(good), "PASS")
            if preset != "transform_self":
                self.assertEqual(status(dict(good, dummy_hits=0)), "FAIL")
            if cap.needs_heal(weapon, clip):
                self.assertEqual(status(dict(good, total_heal=0)), "FAIL")
            if clip in ("cloudburst", "sandswipe", "event-horizon"):
                self.assertEqual(status(dict(good, active_fired=False)), "FAIL")
            if clip == "eq3":
                self.assertEqual(status(dict(good, eq3_fired=1)), "FAIL")

    def test_incremental(self):
        old = copy.deepcopy(self.data["slices"][1:])
        for spec in cap.BATCHES["v2s6b"]:
            sky.update_showcase(self.data, {(*spec[:2], scene): {} for scene in sky.SCENES})
        self.assertEqual(self.data["slices"][1:], old)
        self.assertEqual(self.data["slices"][0]["status"], "ready")
        self.assertEqual(sum(len(i["clips"]) for s in self.data["slices"] for i in s["items"]), 43)

    def test_encode_pair(self):
        specs = cap.select_specs(["v2s6b"], ["kraken_slayer"])["v2s6b"]
        weapon, clip = specs[0][:2]
        cap.OUT_ROOT.mkdir(exist_ok=True)
        with sky.staging_dir(cap.OUT_ROOT) as folder:
            report = folder / "qa_report.json"
            rows = []
            for scene in sky.SCENES:
                path = folder / f"{weapon}-{clip}-{scene}.mp4"
                subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                                "testsrc2=size=640x360:rate=60:duration=2.5", "-c:v", "libx264",
                                "-preset", "ultrafast", str(path)], check=True)
                rows.append(dict(weapon=weapon, clip_id=clip, tod=scene, motion_score=cap.motion_score(path),
                                 status="PASS", telemetry_status="PASS", sha256=cap.digest(path)))
            for bad in (rows[:1], rows + rows[:1], *([rows[0], dict(rows[1], **change)] for change in
                        [dict(status="FAIL"), dict(telemetry_status=cap.MISSING), dict(sha256=""),
                         dict(telemetry_status="FAIL"), dict(motion_score=0)])):
                report.write_text(json.dumps(bad))
                with self.assertRaises(ValueError):
                    sky.verified_sources(folder, specs)
            report.write_text(json.dumps(rows))
            sources = sky.verified_sources(folder, specs)
            for path in sources.values():
                variant = sky.encode(path, folder, clip)
                self.assertTrue((folder / Path(variant["poster"]).name).stat().st_size)


if __name__ == "__main__":
    unittest.main()
