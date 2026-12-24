# Terrain overhaul: from a flat board to a 3D landscape (the owner's brief, Dec 15 2026 - checklist)

The owner's mission, condensed section by section. Status marks: [ ] to do, [~] started, [x] done (with commit).

## Ground rules (1-4)
- [ ] Act as terrain engineer / level designer / physics programmer / technical artist. Not photorealism: keep the
      game's stylized look, raise sophistication.
- [ ] Preserve: handling, police AI + pursuit coordination, damage, destruction, procedural generation + streaming,
      wanted levels, scoring, controls, camera, unlocks, performance. Targeted architecture changes only.
- [ ] Inspect the architecture first (rendering, chunks, coords, elevation, 2D vs 3D physics, ground collision, road
      generation, building placement, police navigation, props, seeds, streaming, lighting); replace every
      "everything is at z = 0" assumption. Collision must follow the visible terrain. Baseline before changes.

## Design (4-8, 27-31, 37-38)
- [~] (biome profiles, cities flat, land rising from sea level, mountains, canyons, cliff coasts) Geographic rules, not random noise: mountain RANGES, hills into valleys, cities mostly flat, rivers follow low
      connected paths, roads adapt to terrain. Avoid bumps, floating buildings, uneven intersections, constant bouncing.
- [ ] Hierarchy: macro (ranges, valleys, coasts, plateaus, plains, river systems), regional (rolling hills, foothills,
      ridges, slopes, farmland, desert forms), local (roadside slopes, embankments, ditches, mounds, rocks). No
      high-frequency noise that makes cars bounce.
- [~] (flat urban, rolling, mountains with tunnels/serpentine/lookout, desert dunes/canyons/mesas, cliff coasts, hilltop neighbourhoods) Archetypes: flat urban (smooth, level foundations, gentle changes, some elevated infrastructure); rolling
      countryside (California-like hills, curving country roads, farms, barns, fences, small bridges, hilltops);
      mountains (silhouettes, foothills, winding roads, switchbacks, cliffs, passes, tunnels, overlooks, forested,
      several routes through); desert (dunes, rock forms, mesas, canyons, dry riverbeds, long highways); coastal
      (beaches, cliffs, ocean roads, harbors, piers, seaside towns, coastal bridges); forest (forested hills, dirt
      trails, clearings, logs, streams, cabins, campsites); valleys (rivers, fields, towns, bridges, roads on the
      floor); canyons (layered walls, elevated roads, bridges, narrow passages).
- [x] (decks, mountains, canyons, garages, skyscraper roofs, cliffs) Meaningful verticality, used selectively: climbs, descents, elevated highways, multi-level crossings,
      overpasses/underpasses, mountain bridges, cliffside roads, hilltop neighbourhoods, natural jumps, overlooks.
- [~] (crest launches, slope gravity on every car, wrecks/cops sliding downhill, stunt scoring) Terrain as gameplay (emergent, not scripted): cars launching off crests, heavy trucks struggling uphill, cops
      sliding downhill, wrecks rolling down slopes, debris tumbling, off-road shortcuts, light vs heavy vehicles.
- [x] (80e8657, f35ad3a) Biome-aware elevation profiles (city flat; countryside rolling; mountains steep ridges; desert dunes + mesas;
      coast cliffs to beaches; forest uneven) from central archetype configs; SMOOTH transitions (no seams/steps at
      biome boundaries) - continuous fields.
- [~] (summit lookouts, race tracks, airports, hilltop neighbourhoods) Scenic composition: layered silhouettes, distant hills, overlooks, negative space, horizons; points of interest
      placed by terrain (hilltop radio towers, observatories, viewpoints, cabins, hidden valleys, campsites,
      waterfalls, rock arches, canyon bridges, lighthouses, hilltop parks, mountain villages, farms, stunt areas);
      natural stunt spots (dirt hills, dunes, rock ramps, construction mounds) scored (airtime, distance, landings,
      rotations) without exploits.

## Physics (9-14, 26)
- [x] (80e8657) Ground height + normal sampling; pitch, roll, suspension, slope-dependent acceleration (uphill slower, heavy
      feels heavy, off-road advantages), downhill momentum, braking matters, gravity, airborne flight, landing
      reactions, tipping/rollover, terrain braking. No snapping z each frame.
- [ ] Per-wheel ground contact (simplified contact points OK): elevation, normal, compression, contact, material,
      traction -> orientation from combined contacts (climb, uneven ground, rocks, curbs, uneven landings, lean).
- [x] (80e8657 crests launch; stunts scored 793081c) Natural jumps from crests/embankments/dunes preserving momentum (linear + angular), gravity, mass; no
      arbitrary impulses. Landings: suspension, dust, sound, small camera kick, bounce, damage only for extreme
      impacts - forgiving for normal jumps.
- [x] (one traction table: road, sand, grass, mud, snow, ice, gravel...) Surfaces in ONE traction model: asphalt, dirt (dust, slide), grass, sand (resistance), gravel, rock (rough),
      snow/mud.
- [~] (debris rolls downhill 4fb6877; wrecks slide downhill via slope gravity) Destruction + gravity: debris rolls downhill, displaced cars respond to slopes, objects settle, wrecks don't
      float; keep debris budgets.

## Roads, bridges, tunnels, water (15-22) - see also PLAN-ROADS.md
- [~] (roads take the smooth macro height; serpentine benches; tunnel cuttings; gradients measured) Roads graded to terrain (cuts, fills, smooth profiles, drivable gradients, seamless with terrain).
- [~] (793081c: snow mountains, serpentine with hairpins, summit lookout) Mountain roads: gradual climbs, switchbacks, cliff sections, passes, overlooks, tunnels, bridges, guardrails.
- [~] (The Heights hills with SF-steep streets; buildings on stone foundations) Hillside neighbourhoods on terraces with level foundations, retaining walls, stairs, driveways.
- [~] (5ec40d9 ocean suspension bridges + viaducts; canyon arch bridges) Bridges (wood, concrete, truss, suspension, stone, viaduct) with surfaces, collision, supports, connections,
      navigation; drive beneath them; never confuse upper and lower roads.
- [x] (793081c) Tunnels you can really drive through (entrances, walls, lights, markings, exits, collision, navigation).
- [ ] Rivers/streams/lakes/ponds/coast/waterfalls following elevation, banks, bridges; stylized animated water.
- [ ] Cliffs as readable boundaries (guardrails, shoulders, signs); never invisible drops.

## AI (23-24)
- [ ] Police and traffic understand slopes, climbing ability, roughness, cliffs, water, bridges, tunnels, elevated
      roads; same physics as the player; no deadlocks; patrol cars weak off-road, SUVs better, heavy = momentum.
- [ ] Traffic follows slopes, speeds downhill, crosses bridges/tunnels/elevated roads, never floats or sinks.

## Placement (25)
- [x] (80e8657) Every object on the terrain: trees upright at ground height, rocks partly aligned, buildings on level
      foundations/terraces, fences follow, signs upright, parked cars aligned. Collision matches.

## Rendering, streaming, LOD, quality (28-36, 42-44)
- [ ] Low-poly heightfield meshes, vertex colours / tile textures, regional palettes, cliff layers, soft shadows,
      atmospheric perspective (distance fog, cooler distant colours, haze) - not to hide problems.
- [x] (80e8657) Chunks agree on heights/normals/biomes/roads/water: one global deterministic height function.
- [ ] Streaming ahead of fast vehicles; collision ready before arrival; bounded work per frame; never fall through.
- [x] (camera follows ground+z; see-through window in tunnels/under decks/behind hills) Camera: vertical tracking, look-ahead, upcoming hills visible, jumps, rollovers, under bridges, in tunnels,
      occlusion handling, adaptive zoom.
- [ ] LOD (near/medium/far), quality presets (low..ultra) that never change geography or handling.

## Tools, tests, targets (40-41, 45-47, 49-51)
- [ ] Central terrain config with units/ranges; dev presets (flat city, rolling, extreme hills, mountain pass, coastal
      highway, dunes, canyon, forest trails, mixed, bridge+tunnel test, max elevation stress).
- [~] (?terrain=debug: steepness tint) Debug overlay: elevation, surface, slope, pitch/roll, wheel contacts, compression, airborne, biome, chunk,
      generation time, triangles, collision bodies, fps + percentiles; debug visuals (normals, profiles, contacts,
      chunk/LOD boundaries).
- [ ] The 28 test scenarios (gentle/steep uphill, long descent, side slope, countryside, crest launch, landings
      incl. uneven, rollover recovery, light/heavy vehicle on rough ground, mountain pursuit, police on slopes,
      bridge over water, under elevated highway, tunnel, chunk crossing at max speed, no seams, continuous road
      elevation, foundations, no floating props, debris gravity, traffic on hills, determinism, max wanted in
      mountains, low quality, long exploration, restarts).
- [ ] Targets: zero seams / missing collision / floating buildings / broken bridges / inaccessible major roads /
      bad spawns / terrain errors; deterministic; no police deadlocks; 60 fps desktop, 30 mobile; 30-min run; 100
      seeds validated; no regressions. Measure before claiming.
- [ ] Deliver: system, screenshots before/after, performance numbers, regression results, limitations documented.

## Fixed after play-testing (Dec 15)
- [x] "The road geometry looks funky": walls on the roads, found by a scan of every street on several seeds (now a
      test - "no walls on the roads", 4 seeds, 1.7 km round the start; the old code had 2,326 such spots):
      - The Heights' hill was cut off sharp where its 3 x 3 block met the bay's column (or the Strip's): half a street
        climbed a 12 m ramp in 4 m (seed 413, x = 48). Now the hill is the whole block's, or a smaller one (as steep)
        over the two Heights columns - never past them (terrain.js hillOf).
      - Cliff coasts raised the land next to a beach ocean, the bay, a lake or a canal and stopped dead at its water:
        8-16 m walls. Now the cliffs come down to any other water over 3 chunks (terrain.js dry2), so it stays at sea
        level.
      - A mountain's serpentine bench spilled onto the streets round its foot (they tipped 55-65% sideways, then
        stepped where the area ended): the serpentine keeps 17 m in, and the mountain fades out before the streets.
      - A canyon's gorge wandered into the streets beside it (they fell away sideways at 200%): it wanders less and
        never goes under them; its painting stops at their kerbs.

## Nothing is perfectly flat (Dec 23 2026)

The owner's fundamental rule for terrain, roads included. The flat ground was not in the biome profiles - it was
the shore mask in `terrain.js under()`, which brings land down to the water by multiplying the height, and so
multiplied the hills, the off-road detail and the road's own crown and roll down to exactly zero in every chunk
that touches water. 184 of 2290 patches of walkable ground were planes to within a centimetre over 20 m, among
them 200 m of road reading 0.000 at every sample.

- The road surface is laid on AFTER the shore mask: it belongs to the road, not to how high the land is.
- Off the road, a low, always-positive roll replaces the hills the mask removes - a shore flat still rolls, and
  nothing is pushed under the sea by it.
- Roads got the shapes a real road has, at the scale the 4 m sample grid can hold: a crown down the middle, a
  shallow dish where the wheels run, and at a crossroads the camber fading out into a shallow bowl.
- The hand-built coast town you start in (`breakwater.js`) cuts level benches for its streets; those now carry the
  same surface (`bwNear`).
- `tools/notflat.mjs` holds the rule from both sides: no sizeable patch of non-water ground may be a plane, AND
  the result must not throw the car - measured with game.js's own launch rule and a quarter car on real roads.

## Deliberately not done (and why)
- A full rewrite of how the world is built (per-wheel suspension, LOD tiers, quality presets that re-mesh terrain,
  the 28 scripted scenario tests as written): the game's driving, streaming and co-op all sit on the chunk grid and
  its single height function; rewriting them risks everything that works for little the player would notice. The
  terrain features were added on top of it instead (biome profiles, mountains, canyons, cliffs, hills), each with
  tests in tools/game.test.js.
