# Sky Arena V2 capture review

Reference build fd8dcaa has 175 enabled items and 295 crafting edges. The installed .tmod used by the live runner needs separate verification. The runner stages a disposable profile under raw_clips/_tml_profile.

## Offline checks

Run from the wiki root.

```powershell
python -m unittest qa.test_sky_arena -v
python tools/sync_wiki_data.py --check --audit-media
python tools/capture_showcase.py --batch sky_all --emit-cua-script raw_clips/sky_all_plan.js
```

## Live review order

After approval, capture regress first. Check both scenes for Blade healing, straight Yasuo Q3 and the circular EQ3 at 1.35 s. Next capture v2s6b. Check formation, targeting, third hits, Terminus convergence and summon lifetime in motion. Finally review sky_all. Each batch has its own report and raw files. Repeat with --only weapon,weapon or --only weapon:clip and --force when replacing a passing take.

Day should have glass walls and no torches. Night should have gray brick walls and four torches. Check six dummies on two levels for aoe_multi, no map, no HUD, no clipped effects, no previous summons and no menu frames. Review both scenes before encoding with the matching batch and selection.

A direct bow shot accompanies auras, Sandswipe and Event Horizon. Frozen Heart slows without damage and ProcHit uses StrikeNPC directly. The hit counter alone cannot verify the accessory effect. Heartsteel uses a delayed Infinity Edge swing after charging. Inspect the CLANG and aura effects separately.

At fd8dcaa Galeforce uses LoLDash (X). The primary active path (Z or active_delay) only gives a dash hint for rocketbelt_dash. LoLPlayer.cs fires the volley without calling LoLQaCommand.Skill, so active_fired is expected to fail. Keep the gate closed until the mod records the successful dash. A failed variant blocks the entire selected encode. Use --only for verified pairs.

## Batch inventory

| Batch | Items | Takes | Day + Night |
| --- | ---: | ---: | ---: |
| v2s6b | 10 | 10 | 20 |
| regress | 2 | 3 | 6 |
| sky_all | 37 | 43 | 86 |

regress covers blade_of_the_ruined_king (lmb) and yasuo_steel_tempest (q123, eq3). sky_all includes all six slices below. Each take produces an MP4 and a WebP per scene.


### V2-S6B

- `annie_tibbers` summon (aoe_multi)
- `azir_sand_soldiers` summon (aoe_multi)
- `thresh_death_sentence` whip-box (aoe_multi)
- `hexbolt_companion` summon (aoe_multi)
- `reality_fracture` rift (aoe_multi)
- `zzrot_portal` portal (aoe_multi)
- `rapid_firecannon` railgun (ranged_line)
- `kraken_slayer` trident (ranged_line)
- `terminus` eclipse (ranged_line)
- `reapers_toll` siphon (ranged_line)

### V2-S6A

- `detonation_orb` lmb (aoe_multi), detonate (aoe_multi)
- `everfrost` lmb (ranged_line), glaciate (ranged_line)
- `ludens_echo` lmb (ranged_line)
- `malignance` lmb (ranged_line)
- `rylais_crystal_scepter` lmb (ranged_line)
- `lost_chapter` lmb (ranged_line)
- `amplifying_tome` lmb (ranged_line)

### V2-S5

- `yi_project_blade` lmb (aoe_multi), overdrive (aoe_multi)
- `sundered_sky` lmb (melee_arc)
- `infinity_edge` lmb (melee_arc)
- `ultra_hydra` lmb (aoe_multi)
- `blade_of_the_ruined_king` lmb (melee_arc)
- `ravenous_hydra` lmb (aoe_multi)
- `titanic_hydra` lmb (aoe_multi)
- `divine_sunderer` lmb (melee_arc)

### V2-S4

- `aatrox_darkin_blade` ult-q123 (melee_arc), transform (transform_self)
- `jhin_whisper` curtain-call (ranged_line), lmb-lotus (ranged_line)
- `yasuo_steel_tempest` q123 (melee_arc), eq3 (dash_active)

### V2-S3

- `black_hole_gauntlet` event-horizon (aoe_multi)
- `sunfire_aegis` aura (aura_ring)
- `hollow_radiance` aura (aura_ring)
- `void_immolation` aura (aura_ring)
- `unending_despair` anguish (aura_ring)
- `frozen_heart` aura (aura_ring)
- `heartsteel` clang (melee_arc)

### V2-S2

- `galeforce` cloudburst (dash_active)
- `prowlers_claw` sandswipe (dash_active)
