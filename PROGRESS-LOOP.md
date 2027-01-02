# Progress loop

## The world's systems as of Dec 21 — read this before adding to them

Nine modules went in over one evening and they lean on each other. The order here is the order a view is
built, from your bonnet to the sky, because that is the order the seams appear in.

| What | Where | Reaches |
|---|---|---|
| Detailed chunks: roads, buildings, real trees | world.js, ground.js, third.js | ~150–260 m |
| Verge furniture: poles and wire, fences, gates, signs, lay-bys | **city/verge.js** | with the chunk |
| Distant objects: buildings and trees as boxes | horizon.js `proxies` + **distance.js `TREED`** | 90 m – FAR |
| Coarse land: terrain, water, rock, snow, canopy | **city/distance.js** | NEAR – FAR (624 m) |
| Skyline ridge, read from real terrain | **distance.js `skyline`** + horizon.js | 660 / 830 m |
| Sky dome, stars, moon, clouds, flocks | horizon.js | fixed to the camera |

Rules that cut across all of it:
- **city/alpine.js** owns height and steepness: the snow line, the treeline under it, and rock on steep faces.
  Three consumers - the ground shader, the coarse land, and `generate()` felling trees above the timber line -
  and the GLSL is *built from* the JS constants so the two cannot drift.
- **city/wildlife.js** owns what is alive: seven voices by region and hour, silent in town and in tunnels.
- `FAR` in distance.js is the one number that says how far the world goes. The coarse land, the distant objects
  and the ridge all read it. Changing it moves all three together, which is the point.

Things that will bite you, all of them learned the hard way tonight:
1. **Never take an item type name without checking.** `vergeModel` sits in models.js's dispatch chain, so naming
   a type `fence` silently replaced every existing fence in the world. Nothing failed. tools/verge.mjs now reads
   verge.js and fails if any type it draws is used by another module.
2. **horizon.js cannot be imported headlessly** - it reads `window.THREE` at module scope. Anything in it that
   wants a check has to move into distance.js first.
3. **Measure warmed.** A cold timing run reported 0.965 ms a tile against a true 0.172, and looked like a
   six-fold regression that was not there.
4. **The three methods find different things.** The headless check caught poles standing in a carriageway; only
   counting the output caught the hijacked type name; only a screenshot caught a sign with no lettering and a
   call banner that would not clear. None of the three would have found the other two.
5. **Colour cannot tell a tree from a lawn.** Tried and thrown away: it calls an airport and a polder farm
   wooded and does not notice Cathedral Woods. `TREED` is measured from generated chunks instead, and the check
   regenerates the world and fails if the table has drifted.
6. **Name your exceptions, do not count them.** A tolerance of "up to two surprises" let an invented region sit
   beside the one real outlier. Naming Amber Falls in the assertion closed it.


The owner (Dec 15): "/loop keep working until everything I've asked for is implemented into the game". Each loop
iteration reads this file first, does the next piece, tests it (tools/game.test.js on an rsync snapshot + screenshots
looked at), pushes to main, runs `sh tools/refresh-live.sh`, rebuilds the Adam Arcade copy, and updates this file.

## The list
1. [x] PLAN-WORLD stage 1: every biome + city landmarks (f687e4d, 18bffe7, 1b9bc5b)
2. [x] 3D driving view (0dadd88, default b028e3b) - the foundation for real elevation (see the decision below)
3. [~] Terrain overhaul - PLAN-TERRAIN.md (v1 80e8657, sea level f35ad3a; mountains/cliffs/tunnels later)
4. [x] (f35ad3a) The map menu as a real 3D geographic map of the area; move about / zoom with the sticks (owner, Dec 15)
5. [~] Road network overhaul - PLAN-ROADS.md (R1 expressways + ocean bridges 5ec40d9; R2 roundabouts/avenues/crescents next commit; R3 mountain roads + tunnels and R4 signage/lanes later)
6. [x] (8095b57) PLAN-WORLD stage 2: go inside buildings and pyramids, cops on foot follow you in, police dogs
7. [x] (4430169) PLAN-WORLD stage 3: skyscrapers with elevators and stairs, cops follow you up

## Decision: the driving view moves to three.js (city/third.js)
The driving view is a 2D canvas painter (city/scene.js): everything stands on one flat ground plane, drawn back to
front. Real hills, roads that climb, bridges you drive under, tunnels, overpasses and a 3D map need a depth buffer.
The on-foot view already renders the same city in three.js through the Mesher (models.js box/poly calls -> triangles,
same colours and side shading), so the driving view becomes that scene through an orthographic camera at the 2D
view's angle (k = sin(elevation), U/V yaw) - same look, real 3D. The 2D renderer stays as a fallback setting until
the 3D one matches it (shadows, glows, sirens, particles, labels, occlusion cut-away, snow, split screen), checked
side by side in screenshots.

## Notes per iteration
(newest last)
- Dec 15, iteration 1: plans committed (3112cd2). 3D driving view behind `?view3d=1` (prefs.view3d): scene.js works
  out the camera (view.camOnly returns before drawing), third.js drive() renders the same scene through an
  orthographic camera at asin(k) from (V, -U) with the frustum fitted to cam.ox/oy/s - lands pixel-for-pixel on the
  2D view (shots v-start-2d/3d). Ported to 3D: shadows (shadowsOf, the 2D shapes), black/siren/brake glows under cars,
  signs (Mesher.text -> textMesh planes), particles (instanced boxes), loose debris. Still 2D-only: cash glow, healed
  glow/pluses, P1/P2 labels, snow overlay, hit vignette, nav pin in the drive view, heli rotor/plane prop spin,
  windmill sails turning, occlusion fade of tall things in front of you (3D needs a cut-away shader).
  Next: those, then make 3D the default (2D stays a setting), then terrain heights.
  Also: the occlusion cut-away (itemMat shader: 3 pixels in 4 dropped within 7.5 m of the line from you to the camera,
  above knee height, chunk things only) and the pin beam in the drive view. Known difference kept: the 2D painter
  draws a building's accent plinth top over its wall (a coloured wash on the lower wall); 3D shows the real thin
  plinth.
- Iteration 2 (in progress): pushed 0dadd88 (3D view behind ?view3d=1, ALL OK). Then: overlay canvas (#over3d: snow,
  hit flash in 3D), heli rotor + plane prop as spinning child meshes (models.js a.bare skips them in the built
  body), pitch/lean on 3D vehicles, and 3D made the DEFAULT (Settings "Classic 2D view" = prefs.classic2d; ?view3d=0/1
  forces). Suite running on it.

## Terrain design (iteration 3 onward) - city/terrain.js
- One global deterministic height h(x,y) (seed): value-noise fbm. Region biome profiles blended bilinearly between
  the 4 nearest region centres (no seams at region edges): city ~1.5 m gentle, windmill ~.5 (polder), military ~2,
  desert ~6 + dunes, candy ~6, medieval ~7, volcano ~8, snow ~14; a low-frequency "hilliness" noise varies it
  inside regions. Roads get only the smooth macro part (gradients kept drivable on the 48 m grid); off-road adds
  detail (dunes, bumps) faded in by distance from the road edge.
- Water at 0: per chunk-corner mask = 0 if any of the 4 chunks round it has water (bay, lake, ocean, river, pond,
  canal, lava/chocolate rivers), else 1; bilinear between corners, smoothstep -> banks slope down to the water.
- Chunks keep a height grid (13 x 13, 4 m cells) made when generated; the 3D ground mesh is that grid (same tile
  texture, hill-shaded vertex colours by slope vs the sun) and physics samples the SAME triangles - collision = what
  you see; neighbours share edge samples -> no seams.
- Vehicles: a.z stays "height above the ground"; drawn at h + z. Grounded cars follow the ground; when the ground falls
  away faster than they can follow (a crest at speed) they leave it with the vertical speed they had - natural jumps;
  gravity along the slope speeds you downhill / slows you uphill; pitch/roll for drawing from the ground gradient.
  Walkers, props (trees at their base height; buildings on a foundation block from the lowest corner), shadows,
  particles, coins all at h. Cameras follow h + z. The classic 2D view stays flat (physics still uses h).
- Iteration 3: b028e3b pushed (3D default, ALL OK). Terrain v1 (city/terrain.js): TERRAIN profiles (amp/wave/detail,
  dunes), region blending, water mask scaled by hill size (shore [3,8] chunks = amp/6), hilly biomes' rivers every 18
  chunks (world.js zone fns), dry washes not water. Measured (seed 413, 40k road samples): road grade p99 <= ~12%,
  max ~15%; heights +-10..20 m in hilly biomes. 3D: ground = chunk height grid (same triangles as ground()), hill-
  shaded; items on ground (solid wide ones level on the highest corner + stone foundation); shadows/glows/cars/
  fighters/particles/tracers/booms/loose/chopper/pin/project at ground+z; camera follows ground (view.ground).
  Physics: game.terrain(a,h): slope gravity 9*slope, crest launch when the ground's vertical speed drops > 1 m/s in
  a step at v>9, airborne z tracks the ground, teleports (|dG|>3) reset; tpitch/troll for drawing. Aircraft keep
  relative altitude (terrain following). Next: stronger hill shading in the drive view, dust on landing, then the 3D map.
- Iteration 4: 80e8657 pushed (terrain v1, ALL OK). Then: land rises from sea level (macro 0..amp*hilly, amps
  raised: heights 0..~30 m in hilly biomes; volcano roads p99 ~17% near lava rivers - the road overhaul should route
  mountain roads properly), stronger hill shading, landing dust. The 3D MAP (city/map3d.js): heightfield of the area
  (EX=2.5) under the 2D map's own painting (nav.js paintChunks/paintArea, north up), lit instanced blocks for
  buildings/landmarks, cones for pyramids/volcanoes/turrets, arrows/cop dots/pin posts; MapScreen's cx/cy/s (drag,
  wheel, sticks) drive it, taps pick the ground (map3d.pick); "2D map" button = prefs.map2d. r128 trap hit again:
  setColorAt before count=0.

## Next: stage 2 design (going inside, cops on foot, dogs)
- Doors: each enterable building type knows its door (front face middle at ground: pyramid south foot, saloon,
  cabin, tudor, ginger, shop/diner/house (city building), policehq, hospital, school, haunted, mart; skyscraper lobby
  in stage 3). On foot within ~2.5 m: "Press [act] to go in" (the enterTip system).
- Inside = a mode, not a place in the world: q.inside = {o (the building), room} - an interior built by
  city/inside.js per building type (rooms, walls as rects, furniture, a way out at the door): pyramid = torch-lit
  corridors to a treasure chamber (cash stacks, a sarcophagus); shop/saloon/store = counter, shelves, tables;
  police station = desks + cells; hospital = beds (heals); haunted = dark hall, cobwebs, a ghostly glow; house/
  cabin = rooms. The walker moves in room coordinates against the room's wall rects (walker.js step gets the room's
  blocks instead of g.world.near); third.js renders the room's own scene (camera over the shoulder, same as outside).
- Cops: when you go in during a chase, the nearest police cars pull up at the door; officers (city/officer.js:
  walker-like, chase, bust you if beside you while you're still, can be shot down) get out and come in after a few
  seconds, following you room to room. Dogs: K9 police cars let a dog out - fast, follows your trail (in through the
  door too), knocks you down when it reaches you; shoot near it to scare it off.
- Leave by the door (or a back door where there is one); cops left outside surround the door.

## Road overhaul plan (PLAN-ROADS.md), in steps that each ship
- R1 stacked roads: 'deck' items (a drivable surface at absolute heights a0..a1 along its axis) + 'guard' blocks with
  a bottom (z0) + pillars. Cars/walkers get a floor (a.floor: the highest deck surface they're at or just under);
  physics.js lands on the floor instead of 0; block collisions respect z0 (pass under). Used for: elevated
  expressways (city regions, corridor chunk columns i = 4 mod 18, 4 lanes + median, ramps at the ends and mid
  interchanges, cross streets pass under, green signs naming the next district) and high bridges across the oceans
  (boats under, two towers + cables). Map: highways drawn as thick orange lines.
- R2 street patterns: diagonal avenues + roundabouts + curved suburb streets as surface overlays on the grid
  (polylines per chunk; items clear of them; triangular lots), traffic keeps to the grid for now.
- R3 mountain roads: switchbacks/tunnels in the snow + volcano biomes; cuts/embankments.
- R4 highway traffic + police that use the ramps; signage and markings.

- Iteration 5: f35ad3a pushed (3D map). R1 stacked roads pushed 5ec40d9 (roads.js: span decks with absolute heights,
  a.floor in physics.js/walker.js, guards with z0, deckFloor, expressway corridors i=4 mod 18 in city regions, ocean
  bridges on row 9 of each ocean, traffic/police onDeck spawns + hw lanes, cops off-level >5 s removed, clear() z-aware,
  cutaway focus at gnd+z). R2 street patterns (roads.js overlays: roundabouts 1 in 10 town crossroads with an island
  + 2 col blocks, traffic circulates anticlockwise (traffic.js civil a.rb); diagonal avenues i-j=0 / i+j=8 mod 16;
  crescents/cul-de-sacs in suburbs; painted by paintOver into ground tiles (key += sig), surface via overAt, maps
  draw them; the start blocks i -2..1, j -3..1 stay plain). Next: PLAN-WORLD stage 2 (the owner's own words: open
  doors, go inside buildings/pyramids, cop dogs follow) before more road/terrain refinement.

- Iteration 6: R2 pushed 51f0126. Stage 2 pushed 8095b57: inside.js (insides built lazily 300 m under the building as
  chunk items: room spans with o.floor = floors (deckFloor accepts negative floors only for o.floor decks, window
  z-3..z+step), iwall/iceil/idoor/ifurn/iglow, cash coins with o.z; layouts per kind, rooms spread by S; rec = {rooms,
  links, entry, exit, beds}; roomAt/via for pathing); game.enter/leave/act; foot.js officers (shepherd critters,
  crew.js officer()) + K9 dogs (crew.js k9()), spawn from slow police cars near walkers (a.k9 from 2 stars), chase,
  grab -> busted, dogs knock down, shots down officers / scare dogs, follow through doors; net.js ft + walker inside id.
  Traps: node --check on .js here doesn't parse ESM - copy to .mjs to check; null vs undefined for inside; police cars
  flattened their own officers.
- Stage 3 (in progress): skyscrapers (roofOf: roof span o.roof, roofdoor hut, parked heli with z), tower levels
  (inside.js kind 'tower', build(world,o,level), lift/up/down points, climb in game.js), helis use deck floors
  (physics.heli fl), auto parachute when falling >9 m, officers route lobby->lift->stairs->roof (foot.js route()).
  Collisions now compare real heights where items know their ground (o.g vs body.G: game/walker/foot) - fixes roofs.
- Iteration 7: stage 3 pushed 4430169. Mountains (mountain.js: 'Mountain' zone = half the Snowy pines 3x3 areas;
  peak via terrain height; tunnel = carved trench + troof items, the cut-away now also on ground materials;
  serpentine = overlay + carved bench; summit lookout), traffic lights + street signs (roads.js signal/light,
  traffic.js stops at red, 'Waiting' doesn't count as stuck), stunt scoring (game.js a.jump) pushed 793081c.
  Canyons (canyon.js: gorge through Canyon areas, bridges = spans + guards + arch) and 3D touches (turning sails,
  cash glow, heal glow, P1/P2 sprites: third.js marks) in test. Next: drivable parking garages, coastal cliffs,
  then perf check in the heaviest places.
- Iteration 8: mountains/lights/stunts pushed 793081c. Then (in test): canyons (canyon.js), 3D touches, drivable
  parking garages (garage.js: 3 decks + roof, ramps alternating sides), cliff coasts (coast.js: 1 ocean in 3,
  clifftop ring road 16 m, land rising over 120 m), debris rolls downhill, ?terrain=debug steepness tint, and the
  stage-1 leftovers found missing: race tracks (Dry lake landmark, kart oval overlay, lap timing in game.js), airports
  (airport.js: half the city Dry lake areas, runway overlay with markings, terminal/tower/hangars/planes, interior
  streets closed), sandstorms (game.js storm/stormK/windA, overlays in third.js/scene.js, 'Sandstorm!' notice).
  Teleport detection is now only gx===undefined or a big jump (steep ground under decks is real).
  Rule kept from here: only one headless Chrome of mine at a time - no screenshot scripts while a suite runs.

## Where the loop ended up (Dec 15)
Everything the owner asked for in their own words is in, each piece tested (tools/game.test.js) and pushed:
- 3D view default (b028e3b), terrain (80e8657), the 3D map menu with stick pan/zoom (f35ad3a)
- Roads: expressways N-S (5ec40d9) and E-W stacked over them (e73c80d) with interchanges (9049c98), ocean bridges
  (5ec40d9), roundabouts/avenues/crescents (51f0126), traffic lights + street signs (793081c), tunnels and serpentines
  (793081c), canyon bridges, parking garages (4fb6877), guardrails on drops (next commit)
- Terrain: biome hills, mountains (793081c), canyons, cliff coasts (4fb6877), hilltop neighbourhoods (417e25d),
  stunt scoring (793081c), debris rolling downhill, ?terrain=debug (4fb6877)
- Going inside + police on foot + K9 dogs (8095b57), skyscrapers with lifts/stairs/roof helicopters (4430169)
- Stage 1 leftovers: race tracks, airports, sandstorms (4fb6877)
The briefs' remaining items are documented in PLAN-ROADS.md / PLAN-TERRAIN.md under "Deliberately not done".

## Iteration 15 (Dec 21) - the phone
Pulled the six commits from the other agent (storms, north routes, Street Legends, cockpit, Alder Lake, The Hills)
and went looking for the biggest GTA pillar still missing rather than adding to one of those. Vehicles (48),
weather, races, interiors and the radio were all covered. Nobody had a phone.

city/phone.js: five contacts, each doing exactly one thing, and each ringing you when that one thing is what you
need. Mo (mobile garage, repairs where you stand, bill scales with damage, will not come out mid-chase), Lenny
(clears the stars, fee rises per star and tops out at six), Hale of Atlas Recovery (tows a stranded car back to the
nearest road, snapped square to the grid), Dash (brings a Street Legends rival alongside), Nan (free, talks, and
says something different as the day turns). Dialled from the pause menu's Phone panel (toolbar handset, or expand
it by hand); they ring you in the street on the existing Y/K prompt, and **answering costs 40% less than calling**,
which is the whole reason to pick up. State lives on g.phone and is cleared by Getaway.reset.
tools/phone.mjs covers all of it over 48 worlds; 9 deliberate breakages, all caught.

Things this cost, written down so the next one is cheaper:
- **`toggle` is fired asynchronously and coalesced.** A `<details>` that is already open, set to false and back to
  true inside one task, never fires `toggle` - so a panel reopened through its own button showed the previous
  run's prices. The buttons that open the Phone and Activities panels now draw them directly; `ontoggle` is only
  for the player expanding one by hand. KeyX had the same bug and is fixed with it.
- **A button the player must press has to sit above the steering halves.** `#tsteer` covers the screen while you
  drive, so on a phone `elementFromPoint` over "Y Answer" returned `.half` and the tap just steered. `#localGuide`
  now carries `z-index:7`, like `.tools`. This had been true of the existing "Y Use" button too - it was
  untappable while driving on a touch screen, and nothing caught it. Check a new on-screen button with
  `elementFromPoint` at its centre, at phone size, in the state it appears in.
- **Serve the game with `Cache-Control: no-store` when testing by hand.** `python3 -m http.server` does not, and a
  plain reload kept serving the old CSS and JS for several rounds - the fix looked like it had no effect twice.
  `tools/harness.js` already sends no-store; copy that, or revalidate with `fetch(url,{cache:'reload'})` before
  reloading.
- **Cooldowns measured against `g.t` must be cleared when the run restarts**, or every contact reads as busy until
  the clock passes where the last run stopped. game.js needs a browser to import, so tools/phone.mjs pins that one
  line by reading the source of `reset()`.
- The old lessons held again: the run starts **on foot** (board through `g.cars`), auto gas drives an unattended
  car into traffic within seconds (press T, or do the whole measurement in one call while the menu has it paused),
  and `window.SC` is the way into the live game - there is no global `g`.

## Iteration 16 (Dec 21) - giving the world a horizon
The owner's words: the world you drive through, more depth and character - "disable the police, turn off the HUD,
and spend 30 minutes driving around purely because you're curious about what's around the next corner."

Went looking for what stops that, and found it by standing on a hill and taking a screenshot. The world ended in
mid-air. Streets are built in detail for about 150 m; past that horizon.js stands distant blocks and trees up as
plain boxes - but on nothing, because no ground was ever drawn out there. In the city the boxes hide it. In open
country the land stops in a dead straight line with a band of bare sky under the mountains. From a hilltop half the
view was empty. Nothing invites you over a ridge you cannot see.

Two things were wrong, and both had to go for either to help:
- **No distant ground.** city/distance.js now skins the gap with the same terrain, one flat-shaded quad every 16 m
  out to 624 m, skipping any chunk that already has a detailed mesh. horizon.js holds it in one pooled mesh with a
  slot per chunk - a view full of open country is one draw call, not seven hundred - and builds six chunks a frame.
- **The painted ridge floated.** `sky.position.copy(cam.position)` carried the whole ring, clouds and all, up with
  the camera, so from any hilltop its skirt sat level with your eye and the real land ended underneath it. It now
  follows you across the map but not up it. On its own the coarse land barely showed; with the ridge anchored the
  view closed up completely.
- The haze also stopped at 555 m while the land now runs to 624, so the far half of every open view washed out to
  flat colour before it ended. 108 -> 790.

Measured, not guessed: heights come from `height()`, not `ground()`. ground() carves the roads into the hillsides
and costs **60.7 us a sample against 3.86** - 4.9 ms for one chunk's worth, a third of a frame on a phone, for
scenery half a kilometre away. The two agree to within 2 m everywhere but 0.05% of the world, all of it road
cuttings, and SINK=2 is what that is for. 0.76 ms a tile became 0.155. Driving at 90 mph across open country on a
375x812 screen: median 16.7 ms, p95 19.2, 7488 triangles. Performance mode keeps a horizon, just a nearer one
(0.62x) - the land is what makes an open view worth looking at, so it is shortened rather than dropped.

tools/distance.mjs, 9 deliberate breakages all caught. The one worth keeping: **landTint is pinned to the real
world.** scene.js paints the minimap `b.radar || (b.rural ? ... : ...)`, and the distant land has to reach the same
answer without generating the chunk; the check compares the two over 500 real generated chunks across four seeds.
It caught four special cases I had no idea existed - Airport, the Dry lake (a desert zone with no desert ground),
and the two halves of the hand-built west district - and it will catch the next person who recolours a zone in
world.js and forgets this file.

Also: the phone no longer rings in quiet free roam. Quiet means the speed, the map and the route, and a call
banner is exactly the thing the owner's 30-minute benchmark rules out.

Things this cost, for the next one:
- **The Claude desktop browser pane caches ES modules through `location.reload()` and through `no-store`.**
  `performance.getEntriesByType('resource')` showed horizon.js at transferSize 0 while the file on disk and the
  file being served were both correct, and I spent four rounds convinced my edit had no effect. The fix that works
  is a **different port each time** - the cache is keyed by origin. `?v=2` on index.html does not help, because the
  modules it imports keep their own URLs.
- **Look before you diagnose.** My first read of this was "the fog is 150 m, there is no horizon at all". There was
  a horizon, with a sky dome, painted ridges, clouds and distant block proxies. The actual fault was narrower and
  nothing like what I would have fixed. One screenshot from a hilltop was worth more than an hour of reading.
- **A/B by toggling the thing at a fixed camera.** Monkey-patching `horizon.ground` to a no-op and screenshotting
  twice is the only way to tell a real improvement from a different time of day. Park on a road first: a car left
  on a hillside rolls, falls in the sea, or ends up inside a building between the two shots.

## Iteration 17 (Dec 21) - the world knows how high it is
Took the owner's words again - depth and character in the land you drive through - and this time looked first,
instead of guessing. Four screenshots along the north road: a red suspension bridge over a gorge, a forest town,
a blossom valley, a rainy basin of rock pillars. The world is not short of variety. What it was short of was
**consequence**: nothing in it knew its own altitude. A mountain in a green region was green to the summit, trees
grew at any height, and the only way to tell you had climbed a thousand feet was the number in the corner of the
screen. Climbing meant nothing, so there was no reason to climb.

city/alpine.js is one rule about height, applied everywhere:
- **A snow line** that wanders. Three slow sine waves move it up and down by about twenty metres over a few
  hundred, because a snow line at a constant height draws a contour round a hill like a bathtub ring, which is the
  one thing real snow never looks like.
- **A treeline** eighteen metres under it, with a twenty-two metre band where the trees get stunted first. So a
  climb reads as forest, then scrub, then bare rock, then snow.

Applied in three places from the one module:
- the ground shader (third.js cutShader, `lift>0` so it is the ground and not the world's things) - it mixes
  toward snow using `vColor`, which already carries the slope shading, so the cover is lit the same way the rock
  under it is instead of going flat white;
- the distant land (distance.js) - the same line, so a white peak seen from the next valley is still white when
  you reach it. This is what pairs it with last iteration's horizon;
- every chunk, however it was built (world.js `generate` now wraps `build` and calls `alpineIn`), so the rule
  reaches the mountain somebody adds next year as much as the ones here now.

**Numbers picked from the world, not from taste.** 1.5% of the ground stands above 78 m and 2.4% above 60 m, so
the line at 78 means snow-capped summits and a bare shoulder under them - rare enough to be worth driving to.
Measured after: snow touches 1.7% of the world, 2.5% loses its trees, 1.9% is stunted. Roads do reach it: the
highest is gravel at 114 m in Vermilion Narrows. 60 fps at 90 mph, no console errors.

tools/alpine.mjs, 8 deliberate breakages all caught, including the two that matter most: a flat contour line, and
the shader drifting out of step with the JS. The three sine waves live in one exported string (`SNOW_GLSL`) that
third.js builds its shader from, and the check holds third.js to using it - two handwritten copies of the same
three waves is exactly the sort of thing that drifts apart unnoticed.

The existing distance check earned its keep immediately: snow times the slope lighting came out at 1.116, over
white, and it failed on the first run.

Not done, on purpose: snow does not change grip, and the 2D classic view does not have it.

For the next one:
- **Look before you diagnose, again.** I was two steps into designing roadside power lines before checking: the
  functions that would have had to place them (`center()` for the arterial, chunk-edge road tests) turned out to
  track the actual road only about half the time, because rural roads bend, break and change surface. Fifteen
  minutes of sampling `world.surface` saved building the wrong thing.
- `vColor` is available in the fragment shader wherever `vertexColors:true` is set, and on the ground it already
  carries the per-vertex slope lighting. Mixing toward a colour times `vColor` keeps a flat-shaded look lit.
  Vertex colours are a multiplier, so they can only darken - anything that needs to go lighter needs the shader.

## Iteration 18 (Dec 21) - steep ground is rock
Second half of the same idea as the snow line: the shape of the land should decide how it looks. Height was done;
steepness was not. Every hillside, cliff and canyon wall had the region's flat tile stretched over it, so a
sixty-degree face was grass with the same markings as the field it rose out of.

city/alpine.js gains one more rule. Past about a one-in-three the soil has gone and what shows is the rock under
it - but **not a grey from a palette**: the ground's own colour with a third of the life taken out of it, times
faint bands by height. A red canyon stays red; a green hill goes to its own grey-green; strata are what make a
face read as rock rather than as a steep lawn. Numbers from the world again: a fifth of the ground is steeper than
one in ten, but only a twentieth steeper than ROCK0, so this picks out the cliffs and faces and leaves the fields
alone. Measured after: 2.9% full rock, 3.0% part.

The ground mesh already worked out its own steepness for the slope lighting, so that number is now also written
into a `grade` attribute and carried to the fragment shader. The same rule runs over the distant land per quad.

**The shader strings are now built from the constants** rather than typed again beside them, so the JS and GLSL
copies of each rule cannot drift apart at all - `ROCK_GLSL` interpolates ROCK0, ROCK1, BARE and the strata
frequency, and SNOW_GLSL interpolates LINE and BAND. That came out of the first attempt, where the check failed
because JS writes `0.35` and the handwritten GLSL said `.35`. Both files now share `BARE` too.

First pass desaturated by .55, which put a grey streak down a red canyon wall - visible in one screenshot and
fixed to .34. Checked both after: the canyon keeps its red, the Heron Summit cliff reads as banded rock with the
trees stopping on top, the city is untouched, 60 fps at 90 mph.

tools/alpine.mjs and tools/distance.mjs between them: 7 more deliberate breakages, all caught. The distance check
now works from one `expected()` that applies ground colour, rock and snow in the order distance.js does, so one
helper covers every blend instead of a special case per effect.

## Iteration 19 (Dec 21) - the side of a country road
Towns have kerbs, bins, parked cars and street furniture (city/curb.js). Out of town the verge was bare: tarmac,
grass, and whatever the region grows, for mile after mile. Nothing marked the road as a made thing somebody built
and maintains, and nothing led the eye along it.

city/verge.js: a line of poles carrying wire down one side, marker posts down the other. Both are what you
actually look at from a car for most of a drive - the poles give the road a spine and a sense of speed as they go
past, and they carry on over the hill, which is the whole point of them. Longest unbroken line in a world: 13
poles, about 290 m.

**Finding the road was the hard part, and the first answer was wrong.** Sampling `world.surface` along chunk edges
said only 15% of rural chunks had a road, which nearly killed the idea. The real figure is 100% - once the lakes,
landmarks, overlays, highways and secret sites are left out, 21 of 21 rural chunks had a road all the way down
their west edge. The 15% was measuring chunks that were never going to have one.

Three things the check caught that a screenshot would not have:
- **A pole standing in the carriageway.** The first spacing put one six metres along the chunk, which is inside
  the *cross* street running along the other edge. Poles are now at 12 and 36, twelve metres clear of both, and
  the span is 24 m whether the next pole is in this chunk or the next.
- **An 18 cm kink in the wire** wherever an aligned chunk met an unaligned one. city/curb.js's `at()` branches on
  the asking chunk's own `aligned` flag; `project()` already returns a point unchanged where there is no street
  lattice, so the branch is not needed and is wrong when you ask about a point in the *next* chunk. verge.js calls
  `project` directly and the two poles now agree to the last decimal place.
- **A broken guarantee I introduced myself.** Letting a blocked pole step aside 1.7 m made the lines denser but
  left its neighbour's wire ending where no pole stood. Reverted: a pole stands on the line or not at all, and a
  gap where a tree is, is what a real line does anyway.

Each pole carries half a span each way, ending at the midpoint, which both poles can work out because everything
here is a function of position. Where the line goes on, the halves meet exactly; where a run ends, the wire stops
in mid-span and reads as a line going out of sight rather than a cut cable hanging off the last pole.

61 checks. 60 fps at 85 mph.

## Iteration 20 (Dec 21) - what grows on the distant land
Looked out from 185 m over a peak: snow on the tops, rock on the faces, water in the bay - and in between, sheets
of flat green paper. The distant land had everything the shape of the ground decides and nothing of what grows on
it, so the middle distance of every long view was one colour a chunk.

distance.js now breaks each patch up by what grows on it, at two scales - patches a hundred and seventy metres
across with grain inside them, so a hillside reads as canopy rather than as a lawn. **How much a patch varies is
taken from how green its own colour is**, so the forests break up, the pasture breaks up a little, and the sand,
the snow, the tarmac and a river's cyan are left alone. No list of which zones have trees in them: the colour
already knows.

The first greenness measure compared green against the *average* of red and blue, which scores a river's cyan as
green and painted a canopy over the water. It now has to beat both channels separately.

The blending is shared: `leafy()` is exported and the check runs the same arithmetic the tiles do, then asserts
what should come out of it - wooded ground varies over forty ways, ground that grows nothing comes out one colour,
the swing stays within a quarter of the ground's own colour, rock has none on it, and the same spot gives the same
answer every time (or the hills would crawl as you drove past).

4 of 6 mutations caught; the other two turned out to be no-ops, because the greenness rule already excludes grey
ground and open water, so removing the guards in front of it changes nothing. Worth knowing rather than worth
"fixing".

Cost: 0.172 ms a tile against 0.155 before, so about 1 ms for the six built in a frame. **Measure warmed.** The
first reading said 0.965 ms and looked like a six-fold regression; it was a cold start, with the JIT and
terrain.js's own caches both empty for fresh coordinates. Run a few hundred tiles first, then take the best of
several runs.

## Iteration 21 (Dec 21) - the road says where you are
This world is full of good names - Vermilion Narrows, Glasswater Falls, Cathedral Woods, Peach Hollow - and every
one of them only ever appeared in the corner of the screen. The owner's benchmark is curiosity about what is round
the next corner, and the thing that turns curiosity into a turn of the wheel is a sign at the side of the road.

verge.js now puts a board where the country changes its name. The zone is a pure function of the chunk, so the
boundary is simply where this chunk's name differs from the one behind it; one post carries the name ahead on the
face you meet and the name behind on the other, like the expressway gantries in roads.js. Across three worlds: 44
signs naming 22 different places.

**The first one was a blank green board.** Built it 0.3 m wide and 5.4 m long - a panel lying along the road
instead of facing the driver - so the lettering went on a thirty-centimetre edge nobody can see. models.js draws a
street sign's blade the other way round, wide across x and thin along y, and so does this now. Nothing in the
headless check could have found that: the text was being drawn, on a surface, in the right place. Only the
screenshot showed a sign the width of the road with nothing on it.

4 mutations, all caught, including the two that matter: a sign naming the wrong neighbour, and a sign in the
middle of a region rather than at its edge.

## Iteration 22 (Dec 21) - somewhere to pull over
A view is only a view if somebody built a place to look at it from; an empty verge over a drop is just a verge.
verge.js now puts a lay-by - a drystone wall, a bench and one of the coin telescopes from the headlands - where
the road has earned it.

**Everything about this one was tuned by counting, not by taste.** The land falls away more than 18 m within 220 m
beside about a twentieth of the country road, which sounded right and produced *two lay-bys in three worlds* - not
worth the code. At 13 m there are ten. Below 11 the number stops moving, because what limits it then is finding a
clear spot rather than finding a view.

Then two bunching bugs, each found by looking at the output rather than by the check:
- **A ridge runs for several chunks** and every one has the same view, so the first version built three in a row -
  a car park, not a viewpoint. Counting how far back the view goes and taking every other chunk of it fixed that.
- **A ridge runs across the road as well.** Three more turned up 48 m apart in neighbouring columns of the same
  escarpment, which is the same car park turned sideways. `wants(seed,i,j)` is now pure and takes a chunk rather
  than a block, so a chunk can ask the same question about its neighbour and the westernmost of a row takes it.
  The check's scan was widened from 15 columns to 23, because the three test seeds happened not to contain the
  case that the browser found immediately.

Also: the wall was half a metre high, which is invisible from the only place anybody ever sees it from - the
driving seat. Waist height now, with a marker at each end.

Honest about what this is: roughly two a world, and subtle. It is the right rarity for a thing you come across
rather than a thing you are shown, but it is not the headline of the evening.

## Iteration 23 (Dec 21) - the field boundary, and a name I should not have taken
After the poles, a fence is the other line a road in open country is drawn with, and there was nothing at all
between the verge and the horizon. One run a chunk now, laid on the plain grid rather than on the bent street
line - a road wanders and a field boundary does not, which is exactly how the two look beside each other in real
country. Posts every three metres, two rails, following the fall of the land across the run, and a gate in one
chunk in seven.

**The bug worth remembering: I called it `fence`, and this world already had one.** The orchards and the old town
place their own `fence` items, and `vergeModel` sits in models.js's dispatch chain - so taking the name quietly
replaced every one of them with a 48 m field boundary. Nothing failed. The check passed. The only reason I found
it was counting the output: 285 chunks had a fence where only 146 were roadside, and 1021 fences stood on 285
chunks. The item **ids** gave it away - the extras were in `make()`'s own `id+'/'+index` form, not mine.

tools/verge.mjs now reads verge.js, pulls out every type it draws, and fails if any other module in city/ uses
that name. The one deliberate exception is `viewer`, which is meant to be the headland telescope.

It is one item for the whole 48 m rather than sixteen posts, so it cannot be solid - a single box that long would
be a wall - and you pass through it. A fence you can smash is worth doing later, as posts.

## Iteration 24 (Dec 21) - a fence you can put a hole in
Last iteration shipped the field boundary as one 48 m item and said so: cheaper, but a box that long cannot be
solid without being a wall, so you drove through it as though it were painted on. In a game called Smashy City
that was the wrong trade, and it is now five six-metre sections, each solid wood.

Wood in game.js's materials table has 14 points of strength, so a section comes down when you hit it at speed and
its neighbours stand. Measured in the running game: drove at 24 m/s into the section at y=119, and afterwards
107, 113, 125 and 131 were still there while 119 was `gone`, with the smash counter and the score both up.

The sections run from 7.5 m to 37.5 m along the chunk, stopping short of the cross street at each end - which is
what a field boundary does at a junction, and is also the only way they stay out of the carriageway. The first
spacing started at 3 m and put two sections in the cross street.

**A check that was asking the wrong question.** It asserted `surface()` under each section is not road, which
failed on a Dry lake: a lakebed calls its whole surface road because you can drive anywhere on it, and a fence
10.5 m from the chunk edge is perfectly clear of the carriageway. The invariant is distance from the road along
the chunk edge, not what surface() says, and that is what it checks now.

Also pinned: the telegraph poles are solid wood too, which nothing had asserted. They always were; now a change
that quietly made them scenery would fail.

Night was checked first and did not need the work - the city has lamps, headlights and lit windows, and on a
country road the sign and the poles come up out of the dark in the beam. Worth knowing before changing anything.

## Iteration 25 (Dec 21) - something alive out of the window
acoustics.js already gives every region its own air: a band of filtered noise with gusts, a resonance, an echo in
the tunnels. What it had no notion of was anything being alive, so a pine forest and a dry lake were the same
weather at different pitches - which is the one thing open country never is. The country is loud, and most of it
is animals.

city/wildlife.js: seven voices, and the hour decides which are awake. Birds from five, loudest to eleven, with a
busier dawn voice on top of them before eight; cicadas in the heat; crickets after dark; gulls on the coast at any
hour; an owl now and then at night; frogs by the falls. Each place has its own, keyed to the same regions
acoustics.js gives air to, and anywhere unnamed falls back on open country. Nothing is a tune: a call is two or
three chirps a fraction of a second apart at a pitch that moves each time, and most quarter-seconds have nothing
in them at all - a dawn wood is 80% silence, midday 92%, the small hours 99%.

**The mutation test earned its place.** Turning off the "stay quiet this time" gate changed the output not at all,
which should have been impossible - and the reason was that the hash behind it was written with plain `*` instead
of `Math.imul`. Two 32-bit multiplies run past 2^53 and silently drop their low bits, and the result never came
out above .62, so the gate never fired once and every scheduled call was made. Nothing in the sound would have
told me. The check now asserts the roll is spread evenly over the ten tenths of 0 to 1, and fails on the old hash.

Verified in the running game by counting oscillators, the way the radio was: a pine forest against a city block at
the same hour and the same speed, which isolates the voices from the engine. Wood 10, city 6 at noon; wood 4, city
0 at night. Nothing calls in a tunnel, and the voices fade out as you speed up.

What I could not verify: how it actually sounds. The gains are a tenth of the radio's on purpose - this is the
background, and the moment you notice it as sound it has gone wrong - but whether the balance is right is a thing
only ears can settle.

## Iteration 26 (Dec 21) - the mountains on the horizon are the mountains out there
The ridge painted on the sky dome was three sine waves of nothing in particular - fine while the ground stopped at
150 m and there was nothing to compare it to. Four iterations ago the real land started running out to 620 m, and
from then on the far half of every view was a painting hung in front of the thing it was a painting of: a uniform
sawtooth ring, the same shape in every direction, in front of real country.

`skyline(seed,cx,cy,r,lift)` in distance.js reads the actual terrain at each bearing - the highest ground over a
band of distance, because a ridge is the top of everything behind it and not the height of one point on a circle -
and horizon.js rebuilds the ring from it every 140 m of travel. Heights are lifted (1.5x on the near ring, 2.1 on
the far) because a 120 m hill half a kilometre off is about three degrees of sky and reads as nothing.

Measured before choosing: 1.44 ms to rebuild both rings at 96 segments, 1.82 at 144, 2.25 at 192. Took 144 - half
again the silhouette for a third more of a cost paid once every three or four seconds at speed. **Warmed**, per
the note from iteration 20.

The maths lives in distance.js rather than horizon.js because horizon.js reads `window.THREE` at module scope and
cannot be imported headlessly at all. Worth knowing: anything in there that wants a check has to move out first.

4 mutations, all caught - a skyline that ignores the bearing, one that is a flat ring again, one that only looks
at the nearest band (so a mountain behind a hill would not show), and a ring that no longer closes on itself.

## Iteration 27 (Dec 21) - a gate to somewhere, and one idea abandoned
**The idea I did not build, and why.** The plan was distant trees on the coarse land: horizon.js stands tree boxes
for four named zones, which misses most wooded country, so the general rule looked obvious - use the greenness of
a chunk's own colour, the same measure the canopy mottle uses (iteration 20). Measured it against the world before
writing any of it: of the eight zones that measure says are wooded, three are (Pine forest, Orchards, The
Heights) and five are grass (Canal town, Windmills, Polder farm, Airport, Dry lake) - and Cathedral Woods, which
plainly is a wood, does not register at all. **Colour cannot tell a tree from a lawn**, in either direction, and
the hard-coded list the general rule was meant to replace is doing something colour cannot. Abandoned, ten minutes
in, with nothing written.

What got built instead: a gate is a gate to *somewhere*. The one boundary in seven that has one now has the rest
of the smallholding - a post box on a leaning stake out at the road, with the flag up or down, and three round
bales stacked by the gateway. All wood, all solid, so all of it comes apart when you hit it, which is the point.
The check holds the whole thing together: nothing of it stands anywhere there is no gate, nothing more than 12 m
from one, and every piece is solid wood on the ground and clear of the carriageway.

## Iteration 28 (Dec 21) - the distant country gets its trees, from a table that cannot lie
Last iteration abandoned this because colour cannot tell a tree from a lawn. The answer was not a cleverer rule
but a measurement: generate every chunk of five worlds and count what actually grows. Amber Falls has 19 trees a
chunk, Redwood Hollow 17, Pelican Bluffs 9, Cathedral Woods and Cedar Pass 8 - and horizon.js stood distant trees
for four regions. Twenty-eight do now, which is most of the wooded country, and the mid-distance mountainsides
have forest on them instead of bare colour.

TREED is derived data, so it is checked against what it was derived from: tools/distance.mjs regenerates three
worlds, counts the trees, and fails if the table is out by more than two thirds - in either direction. Put trees
in a new region and it tells you to come and say so; name a region that grows none and it says that too.

Getting that check right took three goes, which is the interesting part:
- dropping a wooded region from the table - caught;
- overstating one - caught;
- giving every region trees - caught;
- **naming a region that does not exist - missed twice.** First because the "does not invent woods" loop only
  looked at regions with 14+ chunks in the sample, then because a count-based tolerance (`unseen.length<=2`)
  quietly absorbed the invented name beside the one real outlier. Amber Falls is real but lies outside the band
  this sweep covers, so it is now **named** in the assertion rather than tolerated by a count. A count would have
  let the next invented name in beside it.

## Iteration 29 (Dec 21) - an audit instead of a feature, and the last seam
Twelve additions in one evening is enough to have broken something quietly, so this round checked rather than
built. The specific worry was real: iteration 28 took distant trees from four regions to twenty-eight, and they
share a pool capped at 6400 instances with the distant buildings. If that cap were being hit, far-off towns would
be silently losing their skylines.

Measured: 1045 of 6400 in the city, 484 in the woods, 295 in a canyon - about a sixth. No starvation. Frame times
after everything: 16.5-16.7 ms median in country, city and mountains, p95 19.7-24.3. Nothing has crept.

That headroom then paid for the last seam. The distant objects stopped at 560 m while the coarse land runs to 624
and the ridge sits at 660, so trees and buildings ended sixty metres before the ground they stand on - visible on
any long view. Both now use FAR. Re-measured after: 1199 of 6400 in the city, still 16.4 ms.

Worth keeping as a habit: after a run of feature work, spend one round measuring the things the features share.
The cap was the right thing to be suspicious of even though it turned out fine - and finding that out cost ten
minutes and bought the confidence to widen the range.

## Iteration 30 (Dec 21) - birds you can see, and a banner that would not go away
wildlife.js put birds in the air five iterations ago and you could only hear them. Three flocks of a dozen now,
each wheeling about its own centre at its own rate, riding the same ring as the clouds so they move with you and
never arrive - a bird you can catch up with is a prop. Three separate groups rather than one, because one mesh
turning as a whole is a mobile and not a flock. They go home at dusk, which is the cheapest way to make the
daytime sky mean something.

**And the screenshot found a bug in my own work from two hours ago.** Quiet free roam is meant to show the speed,
the map and the route and nothing else, and iteration 15 made the phone obey that - by having game.js skip
`ringStep` entirely while quiet. Which means a call already ringing when quiet starts is never stepped, never
expires, and sits on the HUD for the rest of the drive. There it was in the corner of a screenshot taken for an
entirely different reason. The rule now lives in phone.js where it belongs: quiet hangs up, rather than game.js
declining to ask.

Worth noticing: three iterations in a row have turned up something only one method could find. The check caught
poles in a carriageway, counting the output caught a hijacked item type, and a screenshot taken for another
purpose caught this. None of the three would have found the other two.

## Iteration 31 (Dec 21) - somewhere to wait, and the clearance bug it uncovered
A country road had poles, a fence, a gate to somebody's field, and nothing at all saying people live along it.
One road in five now has a shelter with a bench and a flag on a pole, set back on the near verge, in wood so it
comes apart like the rest.

**The interesting part is the check that went in with it.** The first mutation - "bus stops built on top of
things" - was missed, because nothing verified that what verge.js puts down is clear of what was already there.
Adding that one assertion for all nine of its item types immediately failed on existing work: *a fence section
standing inside a barn*.

`clear()` had been copied from city/curb.js's `free()`, which measures the candidate against **the other item's**
half width only. That is right for a bin and wrong for a six-metre fence section, which can clear a barn's centre
by a metre and still have three metres of itself inside the building. Both sizes go in now, and the two mutations
that put it back are caught.

Fixing it honestly cost coverage, which is the correct trade: lay-bys fell from 10 to 5 and fence sections from
5 a run to 2, because they really had been overlapping things. Lay-bys now try three spots along the chunk (7),
and fences run with no pad at all - a fence goes right up to what it meets, it just must not be inside it (3.5 a
run). The numbers are lower than before and they are now true.

## Iteration 32 (Dec 21) - closing the gap I left myself, then a sweep
The overlap assertion added last iteration skipped verge items colliding with each other. They do not - each
placement tests `b.items`, which by then holds the ones already put down - but that held by the order they happen
to be placed in, and nothing said so. It says so now, and a placement that stops checking is caught.

Then a sweep rather than a sixteenth feature: three regions at three times of day, driven and looked at. Cypress
Cliffs at noon - coast road, lighthouse on the point, snow on the range across the bay, birds overhead. Vermilion
Narrows at golden hour - red canyon walls keeping their colour, cacti, a town below. Freight yards at night -
headlights on the road, lamps through the trees. Nothing broken, nothing out of place.

A note for whoever reads this next: after a long run of additions, the useful closing move is not another
addition. Two of the last four iterations found real bugs (a fence inside a barn, a call banner that would not
clear) and neither was found by building something new.

## Iteration 33 (Dec 21) - the birds you see are the birds you hear
The flocks went up two iterations ago at fixed offsets round the camera: three shapes that followed you
everywhere, over a wood or a city or a lava field alike. wildlife.js already knew what lives where and when it is
awake, so the sky now asks it. `flying(zone,hour)` returns the kinds that are both at home here and awake now,
and only the two that fly in flocks - a cricket is not a thing you watch wheeling over a wood. A wood gets birds,
the bay gets gulls (paler and lower), a city gets an empty sky, and so does everywhere after dark.

Checked in the running game: Old town at noon, nothing aloft, no flocks drawn. Sunset Strip at eleven at night,
the same. Open country at noon, birds.

And that check turned up a judgement error of my own: a **volcano** was getting songbirds, because an unnamed
region falls back on open country and the volcanic zones had never been named. They are listed as silent now, the
way the city blocks are - lava fields with a dawn chorus is worse than lava fields with nothing.

## Iteration 34 (Dec 21) - auditing the one table nothing was holding to account
Last iteration's volcano - songbirds over a lava field - was not a one-off. It was the open-country fallback
doing what a sensible default does: being right for the common case and wrong wherever nobody looked. Every other
table built this evening is pinned to something (`landTint` to the minimap's own colours, `TREED` to chunks the
check regenerates and counts), and wildlife's `HOME` was pinned to nothing at all.

Counted it: **40 of the world's 56 regions were falling back**, among them **Open ocean, which is 477 chunks of
this world and had a dawn chorus and crickets over it**. Also the lakes and canals, the pyramids and the dry
washes, every wood that was getting crickets at night instead of an owl, and the six west-district neighbourhoods
- Foundry Row, Civic Square, Ironworks and the rest - which are city blocks and should have been as silent as
Downtown.

Named them all. Fifteen regions still fall back, covering villages, fields, farms, tulip fields and the Heights,
and birds by day with crickets after dark is right for every one of them.

The check now pins the properties rather than the entries: the fallback must stay a minority of regions, water
has gulls or frogs and never a cricket, every city block including the west district is silent, dry country gets
cicadas and not a dawn chorus, and the badlands have nothing. Three mutations - the sea back to songbirds, the
airport back to the default, songbirds over the pyramids - all caught.

## Iteration 35 (Dec 21) - snow lies on things, not only on the ground
The snow line (iteration 17) whitened the ground and left everything standing in it bare: a fence in a snowfield
was the same wood as a fence in an orchard, and the region sign on a mountain pass looked as though it had been
put up that morning. Everything verge.js places now carries whether it is standing in snow - a snowfield at any
height (SNOWS, which have their own white ground whatever the altitude) or anywhere above the line - and the
models cap the posts, the top rail, the crossarm, the shelter roof, the bales and the sign.

65 things in the world have snow on them against 4364 that do not, which is about right: it is the mountain
passes and the snowfields and nowhere else. The check holds both directions - bare in green country, capped in
the snow - and both mutations are caught.

**And the first version was invisible.** The cap on the region sign was placed at z=3.3 on a board whose base is
at 2.55 and which is 1.5 tall, so it sat *inside* the board. Everything else was right; this one was buried. The
check could not have known - a cap is drawn either way - and at a glance in the screenshot the sign looked like
it might have a thin white edge. It took zooming in on it to see there was nothing there. Worth remembering that
"looks about right in the screenshot" is not the same as looking at the thing.

## Iteration 36 (Dec 21) - nothing in dry country is baled
Chased the same shape of bug one more time, since it keeps paying: a rule that is right for the common case and
nonsense where nobody looked. The verge builds a smallholding at every gate - post box, three round bales - and
the gate goes in every rural region, so there were **hay bales in the Dune sea, the Pyramids, the dry washes and
the Dry lake**. Nothing there grows enough to bale.

The gate and the post box stay, because a desert ranch has both; only the hay goes. Measured after: 0 bales in
dry country against 65 in green, and the twelve desert gates kept their post boxes. Two mutations caught - the
dry test disabled, and the bales pushed regardless.

That is three in a row from the same question, and it is worth writing down as a question to ask rather than a
bug to remember: **for every rule that applies everywhere, name the three oddest places in the world and go and
look at what it did there.** The lava field, the open ocean and the dune sea have between them found songbirds at
sea, a dawn chorus on a volcano, and hay in the desert.

## Iteration 37 (Dec 21) - the sun actually lights the world now
The owner asked for photorealism. That is not reachable here and would be the wrong goal: every object in this
world is a `MeshBasicMaterial`, which is to say unlit flat colour; cars are about twenty boxes; the ground is
hand-painted 48 m canvas tiles. Photoreal means replacing every asset with high-poly PBR geometry and photographic
texture sets, plus shadow maps, GI and post-processing - and then it will not run on the phone, which is where
this is actually played. It would also delete what the game is: "a cubey version of GTA 6", in the owner's words.

But the request pointed straight at a real gap. **Nothing in this world was lit.** A box showed the same flat
colour on all six faces and read as a sticker rather than a solid, which is the single biggest reason it looked
like a cartoon rather than a lit 3D scene.

The fix needed no new geometry, no vertex normals and no change to a single model: the face normal comes from the
screen-space derivatives of the world position (`cross(dFdx(vWorld),dFdy(vWorld))`), which is exact for
flat-shaded geometry, turned to face the camera with `gl_FrontFacing`, then lit against `uSun` - a uniform that
already existed and already tracks the time of day. A sky term off the normal's y keeps the shaded side from
going flat, and the sun term damps out at night so nothing is lit by a sun that is not there.

Items only: the ground already carries its own slope shading in the vertex colours, baked when the mesh is built.
Gated on WebGL2, where derivatives are core.

Cost: nothing measurable. 16.7 ms median at 90 mph, p95 26.5 - the same as before it went in.

## Iteration 38 (Dec 21) - 678 poles that cast no shadow, and a filmic curve that was wrong
Two things, one kept and one thrown away.

**Kept.** Adding `linepole` to `UP` last night was a mistake: `UP` has exactly one use in the whole file, and it
is the list the shadow caster skips, for things standing on a deck or a bridge that must not drop a shadow on the
ground far below. A telegraph pole stands on the ground. So all 678 of them cast nothing. Removed, and the long
golden-hour shadows now fall across the road where the line crosses it.

**Thrown away.** ACES filmic tonemapping, the standard "make it look rendered" move. A/B'd at one spot in The
Heights, same frame, curve on and off - and it is plainly worse. The greens went pale and yellow, the red car
washed to light orange, the amber building lost its richness, the mountains flattened. The reason is simple once
seen: a filmic curve exists to roll off highlights that go past white, and this palette has none. Nothing here is
HDR. All the curve can do to flat colours authored to be punchy is desaturate them.

Worth recording as a general one, because it will come up again: **a technique that makes a realistic renderer
look better can make a stylised one look worse, and the only way to know is to put the two frames side by side.**
The comment left in `third.js` says not to add it again without doing that.

## Iteration 39 (Dec 21) - the hillsides know where the sun is
Iteration 37 lit the world's objects and left the ground out. So a hillside above a sunset was no brighter than
the one with its back to it: the terrain carries an undirected slope darkening baked into its vertex colours,
which gives shape but says nothing about where the light is coming from.

Same derivative trick as the objects, with one addition that matters: the term is **centred on what a flat patch
receives**. On level ground `dot(tn,sdir)` is exactly `sdir.y`, so the multiplier is exactly 1.0 and every road,
pavement and level field comes out pixel for pixel what it was. The painted road tiles stay as drawn; only ground
that slopes brightens or darkens by how it faces the sun. Alder Lake, 135 m of relief in one chunk, now reads as
an actual valley at golden hour.

Cost: median 16.8 ms at 90 mph, unchanged.

**A process bug cost most of this iteration and is worth writing down.** The mutation-test shell idiom took its
backup with `cp city/third.js /tmp/th.bak` chained behind `&&` after a check that failed - so the backup never
updated - and then the unconditional restore line put back a copy two iterations old. That silently reverted the
ground lighting *and* re-broke the pole shadows committed minutes earlier. The same shape bit twice in a row,
because `grep -c` exits non-zero on zero matches and swallowed the next command in another `&&` chain.

**Take the backup unconditionally and on its own line, never behind `&&`, and never chain an edit after a `grep -c`.**
Both failures were silent: the edit simply did not happen and everything downstream reported success on the old file.

## Iteration 40 (Dec 21) - the cars were the last flat thing in a lit world
Lighting the world in 37 and the ground in 39 left an inconsistency I had made myself: `cutShader` reaches the
ground and the items, and nothing else. Cars are drawn with `coated`, their own paint shader, so every building
in the street had a lit side and a shaded one while the car in front of it kept one flat colour per face.

The fix was already half-written. `coat()` computes `cross(dFdx(vPaint),dFdy(vPaint))` and has `uSun` - it was
spending both on a faint specular behind an `if(uTier>.5)`, so on anything but high graphics the sun did nothing
to a car at all. Added the same diffuse term the rest of the world uses, before the reflections so they layer on
lit paint. Checked by turning the car: facing away from the sun its back panel is bright orange, facing into it
the same panel is deep red.

A check now asserts the paint and the world light to the same numbers, so the two cannot drift apart.

Counted what is left: of 65 vehicles, 42 are cars and lit; the others are 10 bikes, 11 boats and 2 helicopters,
all on the plain `flat` material with no shader. No buses or trucks - those are `car` - so the remaining
inconsistency is small and spatially separated (boats on water, helicopters in the sky). Bikes share the road
with cars and are the one real gap. Left for the next pass rather than widened into `flat`, which also carries
the pickups and the loose debris and would want its own decision.

## Iteration 41 (Dec 21) - one sun rule, and the last unlit vehicles
Finished what 40 left: the 10 bikes, 11 boats and 2 helicopters drawn with the plain `flat` material, which has
no shader at all, so the sun did nothing to them while every car and building around them was lit. They get a
`litFlat` of their own through a new `sunlit()`. Plain `flat` is deliberately left alone - it also carries the
pickups and the loose debris, and those are their own decision rather than something to sweep along. The police
helicopter, which is built separately, was switched too.

The better part of this one is not the bikes. The lighting numbers had been written out three times - items in
`third.js`, car paint in `coat()`, and now a third place - and the check I added in 40 asserted the three copies
matched. **Asserting that duplicates agree is a worse answer than not duplicating them.** There is now one
`sunDiffuse(n)` in `finish.js` and three users that interpolate it, and the check asserts there is exactly one
definition and that each user takes it from there. The drift it was guarding against is now impossible rather
than merely detected.

Four mutations caught, including both vehicle paths reverting to the unlit material.

## Iteration 42 (Dec 21) - the ground is darker where a thing meets it
Only the six types in `big` ever had a soft dark patch under them. Every tree, pole, sign, fence and bin had the
stretched footprint shadow and nothing at its foot, which is what leaves a thing looking placed on the grass
rather than standing in it.

The trick is that the shade material is transparent and writes no depth, so a second quad laid over the footprint
in **the same buffer** simply reads darker where they overlap - no new draw call, no material, no per-object mesh
(which for every tree in a chunk would have been hundreds of them). Sized from the object's own footprint, so it
needs no list of which types deserve one.

Measured rather than guessed, in Old town: shadow geometry 412 -> 529 vertices a chunk, +28%; frame time 16.6 ms
median and p95 20.7, the best p95 of the night and unchanged within noise. A baseline run on the previous build
at the same spot is how the 412 was obtained - a vertex count on its own says nothing.

**Reported honestly: the effect is subtle.** It is clearly visible in a wide shot of Old town as dark patches
under the trees, the market stalls and the pedestrians, and it is physically right - ground a thing shades is
darker. But I could not get the chase camera close enough to a tree foot for a convincing close-up pair, so this
is kept on the strength of the wide shot, the physics and the zero cost, not on a demonstration. If a later pass
finds it does not earn its 28%, that is a fair call to reverse.

## Iteration 43 (Dec 21) - what edges a road depends on the country
Went looking for where the world is dull and measured it instead of guessing: along a long drive, only **9% of
road-bearing chunks** have one kind of scenery or none, so the roadside is in good shape. But the bare ones
clustered - **8 of 14 were Lava river** - and chasing that turned up something worse than dullness.

**Iteration 36 was incomplete and I said it was done.** "Stop baling hay in the desert" gated the bales at a
gate and left the field fence alone, so there were still **1,245 sections of wooden farm fence in the deserts
and 1,233 across the lava fields** - 2,478 in all, against the 65 bales I had just removed. The commit message
was true and the work was half of what it claimed.

What goes there instead is not nothing, because a road still wants an edge:
- **Desert**: a slatted sand fence - pale sun-bleached uprights with daylight between them, which is what really
  holds drifting sand off the tarmac, and lower than a fence meant to keep stock in. 1,219 of them now.
- **Lava fields**: a low steel guard rail with an orange reflector on each post, which is what is actually there
  on a road over cooled lava and the only warning you get at night. 1,202 of them. Metal, so it takes more than
  a fence post to flatten, but it still goes - an unbreakable `stone` wall at the roadside would be wrong in a
  game called Smashy City.
- The gate stays a **wooden gate** whatever the country, so the post box and the smallholding still read.

**The check was worse than the bug.** Four mutations, two missed. Putting farm fences back across the lava
fields was not caught at all, because the scan window (i -11..11, j -6..36) never reaches volcanic country -
it sits at **j 126..167, six to eight kilometres north**, and seed 1 has none anywhere. The rule was asserted
over a region the check had never once visited. The gate mutation was missed because the gate was `continue`d
past. Both fixed, and the fix carries its own coverage assertion: `sawVolc>150` and `sawDesert>20`, so a window
that stops reaching the case fails loudly instead of passing quietly. All four caught now.

That is the second time tonight the same lesson has come back. **A green check over a case it never visits is
indistinguishable from a green check that works**, and the only way to tell them apart is to make the check
count what it actually looked at.

## Iteration 44 (Dec 21) - nobody waits for a bus on a lava field
Kept asking last iteration's question of the rest of the verge kit, and the answer was sitting in the code's own
comment. The bus stop was added so the road has something that "says people live along it and wait here" - and
**121 of the 458 stops in the world were on lava fields, ash plains and obsidian flows, more there than in any
other region.** With them, 60 post boxes and the farm gates they belong to. Gone: 458 -> 331 stops, 254 -> 185
boxes, zero of either in volcanic country. The deserts keep theirs, because Western town and the Oasis are lived
in and a remote desert ranch gate is a real thing - the rule is about lava, not about dryness, and the check now
asserts the deserts still have theirs so it can catch the rule being over-applied, not only under-applied.

**The measurement stopped me building the wrong thing.** The principled fix looked like deriving "people live
here" from whether a region contains dwellings, rather than naming regions. Measured it first: **58 regions have
no dwelling items at all**, including Fields, Tulip fields, Windmills, Oak wood and Castle - classic inhabited
countryside where a bus stop is exactly right. That derivation would have stripped stops from the best places
for them while leaving the question of lava untouched. A derived signal is only better than a list when it
actually measures the thing you mean.

**A mutation-testing bug that invented four passes.** The shell helper wrote its strings with `printf "$1"`, so
a `%5===0` in the code was read as a format directive and the string was truncated. `mut.py` then replaced a
partial line, the file stopped parsing, the check failed, and all four mutations were reported **caught** - for
the wrong reason entirely. Redone with `printf '%s'` plus a `node --check` on the mutated file, so a mutation
that breaks syntax now reports SKIPPED instead of masquerading as a pass. All four are genuinely caught.

Three nights of lessons now point one way: **the tool that reports success is the one to distrust.** A backup
that never wrote, a scan window that never reached the case, and now a mutation that never compiled - each
reported green.

## Iteration 45 (Dec 21) - the freight train had no rails
Asked a new question this time: **does a region named after a thing contain that thing?** Windmills has 253
windmills and Solar farm has 2,088 panels, so those deliver. **Rail line had 114 chunks and not one rail item** -
nothing but the same farm fence and marker posts as the fields either side.

And it was worse than an empty name. The world had already built everything *except* the track:
- `surface()` returns **gravel across u 16..32**, a sixteen-metre ballast bed down the middle of every Rail line
  chunk. The bed has always been there.
- `happenings.js` runs a **moving freight train** along it, draws five wagons at `b.x+24`, collides it as a solid
  thing with a prescribed velocity so it shoves cars off the crossing, and slows the traffic when it is near.
- world.js's own comment promises "a rail line with a passing freight train".

So a freight train has been running over bare gravel, through 114 chunks, for as long as the region has existed.

`city/rail.js` lays the track: 21 sleepers and two rails a chunk, each cut into ten pieces so they follow the
fall of the ground rather than hanging over a dip. One item a chunk, not one a sleeper. It does not block - a
track you cannot cross would cut the world in half down every ninth column - and it is in `FLATS` so it does not
cast its own 3.6 x 48 m footprint back over itself.

**The invariant that matters is alignment**, and it is pinned against `happenings.js` *source*, not a copy of the
number: the check reads where the train is drawn and where it is collided, and fails if either stops matching
`CENTRE`. If one moves without the other the freight runs beside its own rails and nothing in the game complains.
42 rail line chunks over three seeds, a track in every one, 84 of 84 rail samples landing on gravel.

Five mutations: three caught, one skipped, **one missed and worth recording** - changing `TIES` from 21 to 15.
The check imports `TIES`, so it moves with the code and cannot see it change. Sleeper spacing is a free choice,
so that is not a defect; but the real failure mode is the two users of `TIES` falling out of step, which would
have the model read past the end of the height array and lay the last sleepers flat. That one is now pinned at
source and both mutations of it are caught. **A check that imports the constant it asserts against is only
testing itself.**

## Iteration 46 (Dec 21) - the Grand canal had nothing on it
Same sweep as the Rail line, same answer. Of every region with 24 chunks or more, two had **nothing of their
own at all**, and the Rail line was one of them until last iteration. The other: **Grand canal, 96 chunks**,
whose only furniture was the same farm fence and marker posts as the fields either side - while the ground had
already cut an eighteen-metre channel down the middle and boats already ran on it.

`city/canal.js` gives it moorings and something tied to them: six iron bollards a chunk, three a bank, and a
painted narrowboat in about one chunk in three - hull, gunwale band, cabin with portholes, chimney and tiller,
in four liveries. Mid-chunk, which is as far from the bridges at the chunk ends as the corridor gets.

**Three things the check caught that nothing else would have.**

1. **The channel is at u 15..33, not 16..34.** I had read it off a probe that stepped by 2 m and inferred the
   edges. The check measures the water out of `surface()` at 5 cm and compares - and failed on the first run.
   Everything was a metre off: the moorings a metre too far back, the boats a metre too close to the bank.
   **Measuring the thing is not the same as measuring a thing near it.**
2. **`bollard` was already taken** - scenic.js adds them in Port Luma and alder.js draws them - and `canalModel`
   sits in the same dispatch chain, so taking the name would have quietly replaced every one of them. This is
   the *third* time tonight: the field boundary did it to `fence` in the orchards, and that fix is what made me
   write the guard into the verge check. Renamed to `mooring`, and the canal check now refuses any name the
   rest of the city already uses.
3. A boat that **just fits** is a boat wedged against a bridge. The check asks for open water three metres past
   each end, and for the hull to be clear of the bank side-on.

Six mutations caught, one honestly not a defect: a 26 m boat. There are 34.8 m of open water between bridges,
so it genuinely fits - and a 34 m one is caught. **A mutation that passes is only a gap in the check if the
thing it describes is actually wrong.**

## Iteration 47 (Dec 21) - a region called Tulip fields with no tulips
Third time the same question has paid: **45 chunks named 'Tulip fields' and not one tulip in them.** The only
things standing there were the farm fence, the marker posts and the telegraph line every other field in the
country has, plus a windmill every third chunk. The ground was plain grass from the road out.

The thing worth getting right is what a bulb field actually looks like *from a road*: you never see a flower.
You see **long parallel strips of flat solid colour**, one colour to a strip, running away to the far hedge.
So the beds are strips, not flowers - five a chunk, 3.8 m wide on a 4.4 m pitch so a line of grass shows
between them, each one block of bloom sitting in a slightly wider block of leaf, in six colours. They do not
block: ploughing through a bulb field at seventy is the entire point of driving past one.

**A bug the first measurement caught.** Neighbouring beds must never share a colour or the stripes stop being
stripes, and my first attempt compared each bed's *raw roll* against its neighbour's raw roll - not against the
colour the neighbour actually ended up with after its own bump. Five pairs matched across 45 chunks. Worked out
in order against the real previous value: zero across 279 chunks, and the colours still come out even.

Six mutations, all caught, including a bed laid over the fence and a bulb field you cannot drive through.
16.8 ms median at 90 mph, p95 25 - unchanged.

Also deleted a dead assertion I had just written: a `sameAdj` counter asserted to be zero that nothing could
ever increment, because the repeat is caught inline the moment it happens. **A counter that cannot rise is the
same shape of lie as a scan window that never reaches the case** - it is green either way.

## Iteration 48 (Dec 21) - crust on the banks of the Lava river
The third corridor, and the same story a third time. The Rail line had a ballast bed and no rails; the Grand
canal had a channel and nothing on it; the **Lava river has seventeen metres of molten rock down the middle of
it and carried eight rocks across twenty-four chunks.** Standing on the bank of a river of lava, the only thing
telling you where you were was the sign.

What is actually at the edge of a flow is crust: the surface chills black against the air and the lava moving
underneath cracks it, so you get broken plates of near-black basalt with the glow coming up through the gaps.
Eight plates a chunk, four a bank, in sizes and heights that vary, none overlapping. They do not block - the
hazard rail already stands between the road and the bank, and a wall of rock along a river you are meant to
look at would only stop you looking.

**Two bugs, both found by measuring before looking.**

1. **4,170 slab corners in the road.** I had placed the plates against the road that parallels the river and
   forgotten that the roads run across the chunk as well as along it, so four plates a chunk sat in the tarmac
   at the ends. Fixed - and then **1,047 were still in it**, because the jitter was added *after* the bounds
   were worked out instead of inside them. Clamped.
2. **The glow was where nobody looks.** The first version put fissures across the top of each plate: exactly
   right for a photograph taken standing over it, and invisible from a car, where you see a plate's side and
   almost none of its top. It goes at the foot of the lava-facing side now - light leaking out from under the
   crust, which is both what happens and what you can see at seventy. This is the blank sign again, and it is
   the one class of bug **no headless check can find**: the geometry was correct and pointed away from the eye.

Six mutations, all caught - including the clamp, the glow turning inland, and plates wider than the bank.

**Reported and not fixed: at night the Lava river does not glow at all.** The whole flow goes dull brown-olive
like any other ground, because the lava surface is painted, not emissive, and the sun term damps everything at
night. That is pre-existing and nothing to do with these plates, but it is the single oddest thing left in the
world after dark, and it is the obvious next thing to look at.

## Iteration 49 (Dec 21) - tried to light the lava at night, and threw it away
Last iteration reported that the Lava river goes dull brown after dark: the flow is painted, not emissive, so
the one thing in the world that is actually incandescent reads as mud. This went after it and **failed three
times, so nothing shipped.** The reasoning is worth more than the code would have been.

The plan was the pattern this codebase already uses - `roadLight` finds asphalt by its colour in the shader, so
find lava the same way. Measured first, in linear: the flow is `r-g` .86 and its core .62, while the brightest
road marking in the world only reaches .38. Clean separation.

1. **The difference test never fired.** By the point in the shader where the term sits, everything has already
   been scaled down; at night the lava had been dimmed until its `r-g` fell under a threshold measured on the
   raw paint. **A number measured before a transform cannot be a threshold applied after it.**
2. **The ratio test fired but looked wrong.** `(r-g)/r` is invariant to that scaling, and the flow came back
   orange - but tan rather than molten, because scaling every channel by the same number keeps whatever the
   night had already done to the hue. Incandescence is a colour, not a level.
3. **Pulling the hue back broke something else.** Mixing toward the flow's daytime colour made the river read
   better and lit up a **tan chevron panel painted on the tarmac** as though it were molten. The test was never
   specific enough; it only looked specific against the paints I happened to measure.

Reverted, whole. The honest conclusion: **detecting lava by colour cannot work here**, because the colour at
that point in the pipeline is not the colour that was painted, and the ground carries other warm paint that is
not lava. The real fix is for the shader to *know* where the lava is rather than guess - the Lava river is at a
known place (every eighteenth column, u 15..33) and the lava fields' cracks are not, so it wants a mask or a
flag passed in with the chunk, which is a bigger change than one pass.

**The world still goes brown after dark down the Lava river.** It is the right thing to fix and this was the
wrong way to fix it.

## Iteration 50 (Dec 22) - the lava glows at night, the right way round
Last iteration failed three times trying to find the lava by colour in the ground shader, and reverted. The
conclusion written down then was "the real fix is for the shader to **know** where the lava is rather than
guess" - and the game already had the mechanism, which I had walked past twice.

Every chunk builds a **second, emissive geometry** (`facade` in nightlife.js) drawn with an additive material
whose opacity follows how dark it is. Lit windows use it. A sheet of it over the flow glows at night, is
switched off entirely by day, and **cannot possibly touch anything that is not the lava river, because it is
placed by position rather than recognised by colour.** That is the whole difference between this and the three
attempts that failed: one knows where the lava is; the others were guessing from pixels.

**Two bugs on the way, both found by looking rather than reasoning.**

1. **The whole screen went black.** `lavaGlow(lights,b,this.gnd)` - passing a method as a bare function loses
   its `this`, and it threw on every frame in a lava chunk. Obvious in the console, invisible in any check.
2. **It drew, correctly, and could not be seen.** The geometry was there - 7 chunks, 240 vertices each, the
   material visible at 0.84 opacity - and the frame was identical with it on and off. The sheet sat 5 cm over
   `gnd()`, and **the ground mesh does not sit exactly where `gnd()` says the terrain is** (the road-carved
   height and the smooth height differ), so it was under the ground and depth-tested away. Proved by raising
   the built geometry a metre in the live page and watching the flow light up. 24 cm clears it.

That second one is worth keeping: **"the geometry exists and the material is visible" is not "you can see it".**
The only thing that settled it was an A/B with the layer switched off, and then moving it.

Day is provably untouched - at noon the layer reports `visible:false, opacity:0`. 16.6 ms median driving the
river at night, p95 22.6. Three mutations caught, including the unbound accessor and the glow sinking back
under the ground.

## Iteration 51 (Dec 22) - the lava fields' pools, and a colour bug worth the name
The emissive layer from last iteration was built for the Lava river's 24 chunks. The lava *fields* are 342, and
ground.js paints a pool in 162 of them: concentric circles at the middle of the chunk, crust at 10.5 m, lava at
9, hotter at 6, white hot at 3 - and world.js independently keeps the rocks twelve metres clear of the same
spot. The position is written down twice and guessed nowhere, which is exactly what last iteration said the fix
needed. The rings go straight into the emissive layer.

`pond` is also set on the desert chunk that holds the oasis. An oasis glowing orange after dark would have been
memorable; the glow checks the country, and the check asserts both that it reaches 100+ lava pools and that it
sees oasis ponds to skip.

**The bug worth the name: additive layers stack, and clipping moves the colour.** Grading the rings hotter
toward the middle - which is how the ground paints it - summed to **linear red 1.30**. Red clips at 1.0 while
green keeps climbing, so the hottest part of a lava pool came out **yellow-green**. Nothing about any one of
those three colours looks wrong; the fault only exists in the sum, and only where all three overlap.

It took three goes because I kept reasoning about it instead of measuring the sum. Then I wrote the assertion -
stacked linear red must stay under 1.0, and green must stay under .4 of red - and **it immediately failed on the
colours I had just shipped**, which were still at 1.12 and only looked better because their green was low.
Scaled to .95 and it is a clean orange disc with a brighter core.

A check written after the fix caught the fix. Four mutations caught, including the oasis glowing and the rings
stacking past the clip.

## Iteration 52 (Dec 22) - built a glow for things that were never dark, and reverted it
Carried on with the emissive layer and went after the next thing that "goes dark at night": a volcano is drawn
with lava running down its faces and a glowing crater at the top, and the crust plates are drawn with light
leaking out from under their lava-facing edge. Put both into the emissive layer, matching the model's own
numbers so the glow would sit exactly on the painted shapes.

It worked - the crater needed lifting clear of the cone's own top face first, the same coplanar trap the river's
sheet fell into - and then the A/B killed it. **Switching the whole emissive layer off at distance left the
frame identical.** The orange streaks I had been admiring were the painted model colours all along.

The arithmetic says why, and I should have done it first. The item shader's night term is
`.62 + .3*sky + .44*lam*(1-uNight*.82)`, so **an item keeps at least 62% of its paint after dark, and 92% on an
upward face.** Items barely dim at night. It is the **ground** that goes dark - which is exactly why the lava
river and the pools needed the glow and got so much out of it, and why a volcano's crater never needed it.

Reverted. The whole premise - "this glows by day and goes dark at night" - was true for the ground and false
for everything standing on it, and I never checked which the volcano was. **Two reverts tonight, both from
assuming something was broken without measuring whether it was.** The lava river's dull-brown flow was real and
I had seen it; the volcano's cold crater I inferred by analogy, and analogy is not a measurement.

## Iteration 53 (Dec 22) - Glasswater Falls gets its falls, and the sweep gets corrected
The region-name sweep pointed at two more: **Amber Falls** and **Glasswater Falls**, 54 and 72 chunks whose only
items are pines. After two reverts in a row from assuming something was missing, this one checked first - and
**Amber Falls already has its waterfall.** `earth.js` draws a cascade at a fixed place in the valley, and I went
and looked at it before writing a line. It is there, it is animated, and it is beautiful.

**That is a real flaw in the sweep, not a near miss.** The census I have been running counts a region's *items*,
and a region whose signature feature is **drawn** rather than placed looks empty to it. The Rail line's freight
train was the same - drawn by `happenings.js`, invisible to the census - and I only found the missing track
because I went and looked. Any conclusion of the form "this region has nothing of its own" from that sweep is
worth exactly one visit to the place before acting on it.

Glasswater Falls passed both tests: no falls items, and no module drawing one. So it got one.

The site picked itself, which is the nicest part. The scenic district is a pure function of j, so this stretch is
always at y 1152..1248, and the ground there goes from **6 m at the coast road to 125 m in the 48 m east of it**
- a wall, not a slope, and it holds on every seed (98-120 m). The water runs down the fall line to the road at
its foot, five strands, following the real ground at every step rather than hanging on an invented cliff.

The check measures the terrain, because that is what the water hangs on: the drop on six seeds, the fall line
monotonic all the way down (water does not run uphill, and a bump would leave the sheet buried for one step and
sticking out the next), the foot at road level, and the draw gate reaching far enough to see all of it.

**One mutation missed and worth keeping:** commenting out the draw call left the text in the file, and a check
that matched the text went on passing. It matches a *live line* now. That is the same shape as the scan window
that never reached volcanic country and the counter that could not rise - a check that cannot fail is not a check.

## Iteration 54 (Dec 22) - timber on the River, and a bug I invented then "fixed"
Rebuilt the region census with the correction from last iteration: list each region's own item types **and
every file that names it**, so a region whose signature feature is drawn rather than placed stops looking empty.
It immediately sorted the list properly - Redwood Hollow, Amber Falls and Lupine Valley all turn up as "named in
earth.js", which is where their cascades and meadows come from.

What was left at the top with nothing either way: **River, 192 chunks**, the medieval country's river, carrying
the farm fence and marker posts of the fields either side and nothing else. Its cross-section is the Grand
canal's **exactly** - road to 6.65, grass to 15, eighteen metres of water, grass and road again - so the shape
of the answer was known and only the furniture had to change. A canal gets iron bollards and painted
narrowboats; a river past a castle, a village and an oak wood gets timber: a staithe on posts reaching out over
the water, a rowing boat tied alongside, in about one chunk in three.

**A check worth keeping: the models are measured, not looked at.** `riversideModel` only ever calls `box()`, so
a stub that records those calls gives the built extent of a model without the real mesher, which lives inside
third.js and wants THREE. The check asserts each model is built to the size and **on the axis** its item
declares - and caught both "the landing is built turned ninety degrees" and "the boat is built across instead
of along". **That is the blank sign, catchable at last**, and it generalises to every model in the game.

**And the part worth owning.** My first placement test labelled the ends of a landing using `face`, which says
which *bank* it is on, not which *direction* the water lies. It reported 112 landings with "the shore end on
water" - so I flipped a sign and declared it fixed. The mutation test then refused to fail when I flipped it
back, and the arithmetic says why: the deck is 5.6 m long and offset only .3 m, so it straddles the bank either
way. The real difference is 3.1 m of overhang over the water versus 2.5 m. **The landings were never broken; my
test was, and I changed code on the strength of it.** The comment claiming posts in the river is gone, the
overhang is pinned now, and the mutation is caught.

## Iteration 55 (Dec 22) - 3,285 wooden farm fences in candy country
The same bug a third time, and much the biggest instance of it. Candy country - Gingerbread town, Lollipop
forest, Cupcake hills, Ice cream park and the Chocolate river, 822 chunks - was carrying **3,285 sections of
wooden farm fence and 159 hay bales**. The deserts and the lava fields together held 2,478. Every one of those
places is built out of sweets, and the road through them was edged like a sheep field in Wales.

Barley-sugar posts - white with a red twist - and a liquorice rail. The twist is three short bands rather than
a spiral, because a spiral on a 15 cm post is invisible from a car and three bands read as one stripe from any
distance. 4,810 of them now; zero farm fence, zero hay. The wooden gate and its post box stay, as they do
everywhere, so a smallholding still reads as one.

Four mutations caught, including candy fences turning up in the Dune sea - the check now refuses the rule being
over-applied as well as under-applied, which is the habit that has caught two real misses tonight.

**Three regions' worth of the same mistake, found by asking the same question three times.** The farmland
defaults were written for the green country they were designed in, and every region added since has inherited
them silently. The deserts, the lava fields and now candy country are all the same sentence: *this is what a
road is edged with, everywhere, because nobody asked what it was edged with here.* The question to keep asking
is not "is this code right" but "where does this code apply that nobody looked at".

## Iteration 56 (Dec 22) - the sweep finished, and a mutation harness that was lying
Measured every region group against the farmland defaults at once, rather than finding them one at a time:

    group        chunks  farm fence  bales
    MEDS           1692        6862    405   correct - medieval countryside is fenced in wood
    SNOWS          2030        6178    316   correct - snowy farmland, and the caps already work
    WINDS           891        2625    161   fair enough - polder country
    MILS            392        1096     52   WRONG - army bases, training grounds, solar farms, railway
    green         12152        1063     40   correct, by definition

**Military country was the last one.** Every place in it - an army base, a training ground, a solar farm, a
railway - is fenced with wire in the real world, and all four were edged with wooden farm fence and had hay
bales by the gate. 1,890 chain-link sections now: steel posts, top and bottom rails, a few strands between,
and a cranked arm leaning out over the verge with two more on it. Drawn as the wires you actually see from a
car rather than as a solid panel, which at this scale reads as a wall.

That is the sweep done: **desert, volcanic, candy and military all have their own edging, and the three groups
that keep the wooden fence keep it because it is right there.**

**And the harness was lying to me.** Adding the military coverage assertion made `verge.mjs` fail for its own
reason - the main scan window sees **zero** military chunks, just as it saw zero volcanic ones - and the
mutation runner reported all four mutations **caught** anyway, because a check that is already failing fails
with the mutation too. I had built a syntax guard for the mutated source and never checked the one thing that
matters: **that the baseline passes before a single "caught" is believed.** The runner does that now and says
so out loud.

The fix was also the right one for the check: the three separate band scans are one pass over j 0..240 that
visits every kind of country and asserts how much of each it saw - volcanic at j 126..167, military at 48..239,
candy at 24..240, none of them anywhere near the window the rest of the check uses.

## Iteration 57 (Dec 22) - the last empty corridor, and a model check that finally bites
Five corridor regions, each eighteen to twenty-four metres of something down the middle of a column, each with
nothing on it when the night started. **Rail line** got its track, **Grand canal** its moorings and narrowboats,
**Lava river** its crust and its glow, **River** its staithes and rowing boats - and the **Frozen river**, the
widest of them at twenty-four metres of ice, was the last.

What is on a frozen river in winter is people fishing through it: a painted board hut, a hole cut beside it,
the auger spoil piled round the hole and a stool to sit on. 95 huts across 253 chunks, out on the ice and well
clear of both banks, and you can drive out to them - the ice is a drivable surface.

**Two things the check caught that the eye would not have.**

1. The hut built **turned ninety degrees** - and the first version of that assertion *missed it*, because the
   roof overhangs and the door stands proud, so those two go on defining the outer extent whatever the walls
   do. The fix is to stop measuring the silhouette and assert the body box itself: one of the boxes the model
   draws must be exactly the size the item declares. That version catches it.
2. **Absolute bounds as well as relative ones.** Every assertion comparing the model to `HUT` moves with the
   code, because the check imports `HUT` - so shrinking the hut to 0.7 m passed. A hut is a thing a person sits
   inside out of the wind, so now it has to be between 1.7 and 3 m tall whatever the constant says. That is the
   third time tonight the same trap has appeared (`TIES`, `REACH`, now `HUT`), and the answer is always the
   same: **a relative check pins the relationship, an absolute one pins the thing.**

## Iteration 58 (Dec 22) - 44% of the world's deer were grazing where nothing grows
Asked the question that has paid five times tonight of the one system left unchecked: the **events** in
`happenings.js`. A deer herd appears where `herd(b,n)` says, and that predicate starts with `b.rural` - which
means *not city*, not *a deer could live here*, and is true of the lava fields, the Dune sea and the Lollipop
forest alike.

**964 of the world's 2,183 herd chunks - 44% of every deer in it - were on cooled lava, on a dune or between
the gumdrops.** Lava fields 153, Ash plains 109, Dry lake 72, Lollipop forest 73, Volcano 69, Gingerbread town
60, Dune sea 58, Pyramids 54 and on down. Exactly the dawn chorus over a volcano, in the one place I had not
looked.

Volcanic, desert and candy country are now barren for this purpose. Snow country keeps its 312 herds, which
were never the problem and are the best of them. The check both reads the predicate and re-runs it against the
real world, asserts it saw enough barren chunks for the rule to mean anything, **and asserts the fix was not
over-applied** - the mutation that empties the whole world of deer is caught by the snow count.

The other event predicates were checked while I was there and are fine: a festival needs a town square, and
treasure requires `!b.rural`, so both are city-only by construction.

**Said plainly: this takes life out of those regions and puts none back.** Wrong life is worse than none - a
deer on a lava flow breaks the place harder than an empty lava flow does - but 964 chunks are quieter tonight
than they were, and the honest follow-up is wildlife those regions could actually hold.

## Iteration 59 (Dec 22) - camels on the sand, and a model measured instead of looked at
The follow-up I owed from last iteration. Taking the deer out of the deserts left **340 chunks of sand with
nothing alive on them**, and a desert with no life at all is bleaker than one with the wrong life. What crosses
a dune is a camel, and it crosses in a line - which is also the cheapest thing to draw well.

234 caravans of four over the six sandy regions, plodding at .62 against the deer's 1, because nothing hurries
out there. **Not the Western town**, which is a desert region with a main street in it; the check asserts that
specifically, and the mutation that lets camels down the main street is caught.

**The model is measured, not looked at.** I drove out to a caravan and got a middle-distance shot of four
animals walking in line - and then it walked out of phase before I could get closer, which is the exact failure
mode a screenshot has: it depends on distance, on the light, and on the thing still being there when you
arrive. `eventArt` draws straight into the scene with `s.box()`, so a stub that records the calls measures the
animal instead. Every camel must have **a hump above its body**, four legs of the right length below it, and the
whole thing must top out above deer height - which is the entire reason it reads as a camel at fifty metres.
Both mutations caught: the humps removed, and the legs cut to deer length.

That is the third place tonight the recording-stub trick has paid (`riversideModel`, `iceFishingModel`, now
`eventArt`), and it is the only answer I have found to the blank sign: **if you cannot get the camera there,
measure the geometry where it is made.**

## Iteration 60 (Dec 22) - gummy bears, and the last of the deer debt paid
Candy country lost 209 chunks of deer when the barren rule went in, and nothing in a land made of sweets should
have been a deer in the first place. What lives there is a gummy bear: five of them bouncing across in a loose
line, each a fifth of a beat behind the one in front so a wave runs down the line, the hop an `abs(sin)` so they
land and spring rather than float, and a squash at the bottom of the bounce which is what makes a thing read as
rubber. 157 chunks over the four sweet regions - not the Chocolate river, which is a corridor and has its own
furniture now.

That closes the debt from iteration 58: **everything the barren rule emptied has something of its own back** -
camels on the sand, gummy bears among the sweets - and volcanic country stays empty, which is correct, because
nothing lives on a lava flow.

Five mutations, four caught first time. The miss is the instructive one: **turning every gummy bear black got
through**, because the colour assertion compared the head to the body and that holds perfectly well when both
are black. A sweet is brightly coloured - that is most of what a sweet *is* - so the check asserts the colour
itself now, and both black and grey are caught. Comparing two things to each other says nothing about either.

## Iteration 61 (Dec 22) - marshmallows on the Chocolate river
The last of the five corridors to get anything on the water itself. The Rail line had its track, the Grand canal
its moorings and narrowboats, the River its staithes and rowing boats, the Lava river its crust, the Frozen
river its fishing huts - and the Chocolate river had a candy fence on the bank and nothing between the banks.

692 marshmallows in drifts, on 82 of 86 chunks, clear of both banks and of the bridges at the chunk ends. Pale
against brown by design: this is the one corridor whose water is dark, so whatever floats on it has to be light
or it is not there at all. The check asserts that colour directly, and catches marshmallows painted the colour
of the chocolate.

**The self-reference trap for the fourth time.** "Marshmallows standing up like buoys" got through, because the
bound was `RISE*2` and the check imports `RISE`, so it moved with the code. The absolute bound catches it, and
catches them sunk flat as well. Four times tonight - `TIES`, `REACH`, `HUT`, now `RISE` - the same shape:
**anything checked only against the constant that defines it is checked against nothing.**

That completes the five corridors, which is where this stretch of work started: every one of them had a thing
down the middle of it that the region was named for, and nothing on it.

## Iteration 62 (Dec 22) - the frame times I have been quoting all night measured the wrong thing
Went to audit the cumulative cost of everything added tonight - twelve new modules across a dozen regions,
measured one at a time but never together. The sweep came back at **33.5 ms median in every single region**,
ten regions inside 0.4 ms of each other.

That uniformity is the tell. Ten different places with different geometry do not land on the same number; a
clamp does. `document.visibilityState` said **"visible"** and `document.hidden` said **false** - and rAF was
delivering **19 Hz**. The page believes it is on screen; the compositor throttles it anyway because the window
is not being looked at. The session is not open in any window right now, so there is no way to turn that off.

**The measurement I have been quoting all night is the frame INTERVAL, which is capped by rAF delivery.** When
somebody is watching, rAF runs at 60 Hz and the interval reads 16.6 ms whatever the game costs - so "16.6 ms
median, unchanged" was a true statement that *we are still hitting vsync*, and would have read exactly the same
if a change had taken the render from 8 ms to 15. It could never have shown me the headroom I kept claiming.

What is immune to the throttle is the **duration of the frame callback**, not the gap between callbacks. Timing
that instead, across the ten regions:

    Chocolate river  p95 10.0 ms      Lollipop forest  8.9      Rail line  9.1
    Army base         6.3             Dune sea         6.1      Frozen river 6.2
    River             5.9             Lava river       5.3      Tulip fields 5.3   Grand canal 5.0

Against a 16.6 ms budget that is real headroom, and the two heaviest are exactly where the most geometry went -
692 marshmallows and a 48 m track in every chunk. **The conclusion I had been reporting was right; the evidence
I had for it was not.** Frame interval tells you whether you are hitting the cap. Only frame work tells you how
close to it you are.

## Iteration 63 (Dec 22) - making the correction reusable
Last iteration found that every frame-time number quoted tonight measured the rAF delivery interval rather than
the render cost, and that the throttle lies about itself - `document.visibilityState` reports **"visible"** and
`document.hidden` is **false** while rAF delivers 19 Hz, because the window is off screen.

Writing that down in prose is not the same as making it hard to repeat. `tools/frame-work.js` is the method,
ready to paste: `rafRate()` to find out whether the page is being throttled at all (check the rate, never the
flag), and `frameWork()` to time the duration of each frame callback, which no throttle can touch. Read its
**p95**, not its median - the median is diluted by every small callback in the page, which is why the medians
came out at 0.5 ms and meant nothing.

It is a `.js`, not a `.mjs`, so the suite runner leaves it alone: 70 checks still, all passing.

## Iteration 64 (Dec 22) - glass in the Obsidian field
159 chunks named after volcanic glass with **exactly one kind of thing in them**: 739 spikes, and otherwise
the same marker posts and guard rail as every other volcanic road. The region is named for the glass and had
none - only the rock it comes out of.

What obsidian looks like on the ground is a flow that chilled too fast to crystallise: low black sheets with
conchoidal breaks across them, lying in the stone rather than standing out of it. 1,347 of them now, five to a
chunk, clear of the roads both ways, and not blocking - a 20 cm sheet is something you drive over.

**The bright edges are the whole reason this was worth adding, so the check asserts them.** The spikes are
already black and already vertical; a second black vertical thing would have read as more of the same. These
are horizontal and they glint, because a fresh break in glass is a mirror. The check requires at least two
bright breaks a facet, requires them to be actually bright, requires the glass itself to be actually dark -
and the mutation that paints the breaks black is caught, as is the one that turns the obsidian pale.

Five mutations, five caught, 71 checks. That is the last region on the "one kind of thing" list that had a
clear answer; what remains on it - Cupcake hills, Training ground, Ice cream park - all deliver on their names
already, they are simply built from two or three kinds of thing each, which is a different complaint.

## Iteration 65 (Dec 22) - snow poles, and a viewpoint check that found nothing wrong
Two things, and the first is the one I did not build.

**Checked before building, found nothing to do.** The lay-bys and viewpoints went in early tonight, before the
world had waterfalls, lava rivers and bulb fields in it, so I went to see whether a viewpoint actually
overlooks anything any more. 254 of them, every one on 50-56 m of relief. The placement rule measured terrain
prominence when it was written and still does. Nothing to fix - which is the right outcome of a check, and the
third time tonight that looking first has saved building something that was already there.

**Snow country is the largest region group in the world - 2,030 chunks - and its roads carried the same
metre-high marker post as a lane in the Fields.** A ploughed road is marked with snow poles: tall enough to
stand above the banks the plough throws up, banded so they read against white, with an orange reflector near
the top, because when the verge has gone that is the thing you steer by. 15,066 of them now, 2.35 m against
the marker post's 1.05, none outside snow country and no plain posts left inside it.

Eight bands rather than one stripe, for the same reason the candy fence got three: a stripe on a 14 cm pole is
a smudge at any distance you would actually see it from. Three mutations caught, including a snow pole only
1.2 m tall - which is to say, a marker post with a different name.

## Iteration 66 (Dec 22) - 77% of the world had no sound in it
Two systems checked and found already right - the viewpoints still overlook 50 m of relief, and the ground
painters already drift snow along a snow verge and sand along a desert one - and then a third that was not.

`acoustics.js` has a table of ambient air per region: band centre, level, gust period, resonance. It names
**nineteen** regions. The world has **eighty-two**, and the fallback is `[500,0,4,1]` - a level of **zero**,
which is silence. **63 regions and 20,366 of the world's 26,529 chunks had no air sound at all.** The Open
ocean (6,101 chunks), the lava fields, the Dune sea, the Lollipop forest, Snow village, the Army base, the
Fields. Driving through three quarters of this world, the only thing you could hear was your own engine.

Exactly the shape of the wooden farm fence in candy country: a system written for the places it was designed
in, inherited as nothing by everything added since.

Naming sixty-three more regions by hand would go stale the next time one is added, so the fallback goes by
**country**, off the group lists world.js already keeps - surf for water, a low slow roar off the lava, dry
wind over sand, something thin and high for snow, barely-there sugar for the sweets. The nineteen hand-tuned
entries still win where they name a region. Checked through the real `scene()` path, not just the table: Lava
fields 255 Hz, Dune sea 719, Snow village 1198, Lollipop forest 1786, all with gain above zero.

**What I cannot tell you is whether it sounds right.** The levels are in the same range as the hand-tuned
nineteen and the bands are where they should be relative to each other - the check asserts the sea is pitched
below the sweets and the lava below the snow - but only ears can settle whether a lava field at 255 Hz is
atmospheric or a drone. Three mutations caught, including the one that returns the whole world to silence.

## Iteration 67 (Dec 22) - finding the unpinned constants on purpose instead of by luck
The self-reference trap bit four times in one night - `TIES`, `REACH`, `HUT`, `RISE` - and every one was found
*by accident*, while mutation-testing something else. A check that compares a measured value against the same
constant that produced it moves with the code and can never fail. So: find them all at once instead.

A static scan was useless - 91 assertions mention an imported constant twice, and almost all of them are fine
(an absolute bound names its constant, and so does its error message). What distinguishes a real one is
behaviour, so the audit is behavioural: **triple every exported scalar in a module and report the ones its
check does not notice.** `tools/constant-audit.sh`.

First run, over the ten modules written tonight: **nine unpinned constants.**

    rail       GAUGE 1.52 -> 5.26      a five-metre railway gauge
    rail       RAILTOP .2 -> 1.3       rails standing waist-high off the sleepers
    rail       SPANS 10 -> 30.7
    canal      BANK 1.6 -> 5.5         moorings out of reach of a rope
    chocolate  EDGE 2.2 -> 7.3
    obsidian   EDGE 7.4 -> 22.9        and FACETS 3 -> 9.7
    glasswater FALLY 1180 -> 3540      the waterfall moved 2.4 km

**That last one is the real catch.** Every assertion in the glasswater check measures the ground *wherever
FALLY happens to be* - the drop, the monotonic fall line, the foot at road level - so moving the fall two and
a half kilometres up the coast passed all of them. It simply found another cliff. The check never said
*where*. It does now: the chunk at the fall line has to be in Glasswater Falls.

All nine pinned with absolute bounds, re-audit comes back clean, 71 checks pass. **The lesson is not "watch
out for self-reference" - I knew that by the second time and it still happened twice more. It is that a trap
you keep falling into by accident is one to go looking for on purpose.**

## Iteration 68 (Dec 22) - pointing the audit at everything
Ran `tools/constant-audit.sh` across the whole codebase rather than just tonight's ten modules. **The older
code came back clean** - every exported scalar in it is already pinned by something. Only two more turned up,
both in `distance.js`, which I wrote earlier tonight.

Both matter, and both were invisible for the same reason: **the check only tested one direction.**

- `SINK` is how far the coarse distant land passes *under* the detailed ground so the seam does not show.
  The check asserted it does not poke through - which a **larger** sink only makes more true. Tripling it
  passed every assertion, and would have dug a visible trench at the join. Now both directions are measured,
  with an absolute bound either side.
- `NEAR` is where the coarse land starts. The check asserted chunks fall inside `[NEAR, FAR]` - a range that
  moves with `NEAR`, so it could never notice. The invariant it could not state is that the coarse land has
  to begin **inside the radius the world streams detail to**, or there is a ring of nothing between them.

That is the same shape as the glasswater `FALLY` catch: a check that measures *whatever the constant points
at* rather than asserting what the constant should be. Both now clean, and the audit over the whole codebase
reports nothing.

## Iteration 69 (Dec 22) - regional traffic, measured, reverted
The road and the traffic on it are the two things always in frame, and one of them said nothing about where
you were: `streetModel(u)` picks from one flat list of sixteen models with **no region input at all**, so the
same mix meets you in Downtown, the Dune sea, the Lollipop forest and the Army base.

Gave each country a shortlist it leans toward. Then **`tools/stationary.mjs` failed** - a check that stands at
a roadside and measures how long you wait before traffic passes. It allows 10 s. My change produced 14.5.

Three attempts, each measured:

1. **The heavy models.** A shortlist is a *weighting*, and I had put `bus`, `van` and `summit` together, so
   `bus` went from 1 in 16 of the pool to 1 in 7. Took the heavy ones off - still 16.5 s.
2. **The size mix.** Measured every model's footprint and top speed and rebuilt each list to sit within
   1.6 m2 and 2.4 km/h of the pool it replaces. Still 16.5 s, and *identical across three runs*, so not noise.
3. **Isolated the cause.** Set the bias to zero, which makes the model choice equivalent to before: gap drops
   to 8. At .3 it is 9.1, at .5 it is 16.5. **Any concentration of the distribution thins the traffic**, with
   size and speed held constant, and I do not know why after three goes.

Reverted. A feature that only works at a setting where it barely does anything is not worth shipping with a
density cost I cannot explain. **What the next attempt needs is the answer to why**: something in `add()` or
the placement retry must reject repeated models more often than varied ones, and until that is understood any
regional weighting will quietly cost traffic.

The check that caught it was not mine and not new. It has been standing at that roadside all night.

## Iteration 70 (Dec 22) - two hypotheses killed, question still open
Went after the *why* left open last iteration: concentrating the traffic model distribution lengthens the gaps
`tools/stationary.mjs` measures at a roadside, with footprint and top speed held constant. Two theories, both
measured, **both wrong** - which is worth writing down, because it is two fewer places for the next attempt to
look.

**1. Correlated placement rejection.** `spawn()` picks a fresh model on every retry and `add()` rejects one that
does not fit, so a concentrated list should mean a rejected model is followed by another of the same size and
the whole spawn fails. Measured it with a probe over the same five seeds:

    without bias   180 failed / 332 approved   35.2%   253 cars
    with bias .5   176 failed / 343 approved   33.9%   255 cars

**Identical.** Placement is not it, and the world holds the same number of cars either way.

**2. Taxis stopping.** The check only counts cars moving above 2 m/s, and a taxi has `nextFare` behaviour that
stops it. My city list roughly doubled them. Took `taxi` out of the list entirely: **14.5 s**, still failing.

So: the cars exist, in the same numbers, and placement is not rejecting them - but fewer of them pass a given
point. What is left is how they *move*: `preferred` speed is model-independent except for bus and taxi, so the
remaining suspect is per-model acceleration (`autos[k].accel`), which decides how fast a car gets back above
2 m/s after a junction. That is the next thing to measure, and it is a measurement, not a guess.

Nothing shipped, nothing changed, 71 checks pass. **Two refuted hypotheses are a real result** - the next
attempt starts three steps along instead of at the beginning.

## Iteration 71 (Dec 22) - the check was wrong, and so was my fix to it
Chased the traffic-gap question to the end and the answer is not what two iterations assumed.

**The check was measuring noise.** Reversing `trafficModels` - the same sixteen models at the same frequencies,
consuming the same number of `r()` calls, so the distribution is **provably identical** - moved the worst gap
from 5.3 s to 12 and failed `tools/stationary.mjs`. It was never measuring whether the roads are busy; it was
measuring which model happened to land where. **So the regional-traffic feature reverted two iterations ago
was probably never a regression.** `max over five short runs` is a high-variance statistic and should not have
been carrying an assertion.

Rewrote it over twelve sites asserting on the median and on how many sites are bad. Main passes at median
5.3 s; the neutral reshuffle now passes too, which is the test that matters.

**Then I tried to give it teeth and got it wrong in the way I had already written a guard against.** The old
check computed `close.size` - distinct cars past the site - printed it and never asserted on it, so I did. Three
mutations came back caught: traffic capped at twenty cars, at eight, barely moving. All three were **false**.
My threshold failed on main as well, so everything "failed with the mutation" - the exact false-caught trap
from iteration 56, with the baseline-first harness sitting unused two directories away because I ran the
mutations by hand.

Measured properly, `close.size` is **5 on main, 5 capped at twenty, 5 capped at eight, 5 barely moving**. It
separates nothing, because the spawner keeps cars near the player whatever the global cap is. Nothing measured
from a parked car can tell a busy world from an empty one.

Shipped: the rewrite without the assertions that do not work, documented as a smoke test rather than a density
guarantee. **Knowing the check cannot do the job is worth more than a check that pretends to.**

## Iteration 72 (Dec 22) - calibrating the check against controls, and the feature really does cost something
Retried the regional traffic feature on the rewritten check, and this time did the thing that should have come
first: **established the noise band with controls.** Four permutations of `trafficModels` - as-is, reversed,
rotated eight, shuffled - all of which change nothing about the distribution:

    main        median 5.3 s   2 sites over 12 s
    reversed    median 3.7     2
    rotated 8   median 8.1     2
    shuffled    median 3.3     2
    -- feature  median 6.9     4

Two things fall out. **The median is noise** - it ranges 3.3 to 8.1 across changes that mean nothing, so the
`median<8` threshold I wrote last iteration would have failed on the rotated permutation. Loosened to 11 and
demoted to a backstop. **The count of bad sites is the discriminator**: every neutral control gives exactly 2,
and the feature gives 4.

So the check is now calibrated against controls rather than against main alone, and all four neutrals pass
while the feature fails. **Which means the feature really does cost something** - the conclusion two
iterations ago was right, the evidence for it was not, and now both are.

Dropped the feature again, this time on evidence I believe. What it would take to ship it: understanding why a
different *mix* of models - not a different number, not a different size, not a different speed - leaves twice
as many roadsides waiting. That question is still open and the three obvious answers are already ruled out.

## Iteration 73 (Dec 22) - castle country gets a dry wall, the polder gets its willows
Back to the world. Looked for the pattern that keeps paying - *which code applies where nobody checked* -
and found it in the same place as before: `verge.js` picks the road boundary by country, and the chain ends
`:['fieldfence',...]`, so **every** country that is not desert, lava, sweets or army inherits farmland
fencing. Two of them had never been looked at:

    medieval  1,206 chunks  4,888 sections of modern wooden field fencing
    polder      928 chunks  2,831

Castle, Village, Fields and Oak wood edged like an English smallholding, and Tulip fields, Windmills and
Canal town behind the same fence. Now:

- **Castle country gets a dry stone wall** - fourteen stones in two courses plus capstones, each a little
  proud or shy of the line and shaded from one of three greys, following the fall of the ground. 3,932 of
  them. A wall built of one box at one colour reads as a kerb, which is why it is built of twenty-four.
- **The polder gets pollarded willows** - short fat trunk, the knuckle where it has been cut back to the
  same place for fifty years, and a crown of thin shoots. Two to a six-metre run, 2,748 of them. The one
  thing that says Netherlands from a moving car.

**A dry wall needed a material of its own.** `stone` in game.js is `Infinity` strength, so a stone wall down
every rural road would be an unsmashable barrier - against the explicit reason the fence was cut into six-
metre sections in the first place. A dry wall has no mortar and genuinely collapses, so `drystone` is
`[.5,22]`: heavier than wood, and you still go through it.

**The breakability check was wrong and had never been tested.** It said `o.mat==='wood'` - but the lava
fields' steel rail and the army base's wire are metal, and both are outside that check's window, so the rule
had only ever seen wood. A drystone wall in castle country was the first thing to reach it. It now reads the
strength out of game.js's materials table and requires it finite, with a guard that the table parsed.

Five mutations, **baseline verified first this time**: wall removed, willows removed, wall made of `stone`,
drystone strength set to Infinity, polder given castle walls. All five caught.

**And I looked at it**, which needed a way in: nothing could reach the world from outside, so `?dev=1` now
puts the game on the window with `__dev.go(x,y)`. Castle country reads as old Europe - tower, castle wall,
stone boundary along the verge. The polder has a windmill, brick terraces and a receding row of willows.

## Iteration 74 (Dec 22) - dairy cattle in the polder, and two things I only found by driving there
Two avenues checked and **correctly abandoned before building anything**: the world already has aerial
perspective (`third.js` sets scene fog, near 70 far 150), and windmill sails already turn in 3D - third.js
builds them as their own mesh round the hub and spins them every frame. The comment in `models.js` saying
"the 3D city's are still" was **stale**, and would have sent the next agent chasing a fixed bug. Corrected.

Then the farmland default again, this time in `happenings.js`: `herd` is `b.rural && !barren`, and `rural`
means *not city*, so the Dutch polder - the landscape drained and diked for dairy - was getting the same
deer as everywhere else. It now has **Friesian cattle**: five to a herd, white with black patches, standing
still with their heads down. The deer are the thing that moves, so the cattle had to be the thing that does
not, or at that distance they read the same.

**Two flaws the headless check could not see, both found by driving to it.**

1. I placed the herd on `b.x+24` - which is the **road's centre line**. The deer start there because the
   event *is* them crossing it. Five cows standing in the carriageway. Now 9 to 14 m out into the field,
   all on one side, and the distance from the centre is pinned by the check.
2. The first pasture was the whole windmill country, so the herd turned up in **Canal town**, between the
   canal houses and the beach. `b.rural` was the right test and it was not enough - some Canal town chunks
   come back rural. Narrowed to the two zones that are unambiguously grazing, Polder farm and Windmills.

Five mutations, baseline verified first, all caught - including one that only started failing after I
**anchored a source-match regex to the end of its line**: it had been matching as a prefix, so adding a
third zone to the pasture left the matched text intact and the check passed on it.

56 herds over 208 chunks. The `?dev=1` handle earned itself twice over in one iteration.

## Iteration 75 (Dec 22) - delineator posts down the mesa, and a metric that was wrong twice
Made the inherited-default hunt systematic: a census of every item type by country. It came back **clean**
- the only things in all seven countries are gameplay pickups, power line poles and zone signs, and the
farmland fencing that still shows up outside farm country is the *gate* section, which stays wooden
everywhere by design. The previous iterations closed that seam.

So I went looking for thin regions by counting distinct item kinds per zone, and **the metric was wrong
twice.** Peach Hollow, Vermilion Narrows and Starfall Basin came back as 96 chunks with 4-5 kinds each,
next to 34-40 in the cities. They are not thin: 653 blooms and 73 barns, 748 mesa rocks and cacti, 249
boulders with 169 crystals and radio telescopes. Kind count is not density, and mesa.js is a *terrain*
module - the ridge road, the lower bypass and the cliffs between them are the content. Driving there at
night, Vermilion Narrows is one of the best-looking places in the game.

What it *was* missing was visible the moment I looked instead of counted: **nothing marks the edge of
either road.** The standard verge never reaches the mesa - mesa.js builds its own items and verge.js does
not run here - so there is no marker post, no fence and no rail, and at night the tarmac just ends in the
dark. Added **965 delineator posts** down both roads, amber on the left of travel and white on the right,
in plastic so they flatten. They catch the headlights and give the canyon road an edge and a scale.

**Two bugs, both caught by checks rather than by me.**

1. My own new check caught a post **4.1 m from the middle of a road** - the ridge road and the bypass
   converge, so a post set off one of them lands in the other's carriageway. Both roads have to be clear.
2. `tools/starfall.mjs` caught the bypass posts the moment they existed: this region **already has a
   clearance rule** of 6.6 m from the middle of either road, for every item. I had used the bypass's own
   half-width, 5.3. The bypass is the narrower road; the rule is still one number. Both at 7.5 now.

Six mutations, baseline verified on both checks first, all caught. 72 checks pass.

## Iteration 76 (Dec 22) - a tour of eight regions, three ideas abandoned, reindeer in the snow
Took last iteration's lesson - looking at a region beats counting it - and toured eight of them with the
`?dev=1` handle: Juniper Ranch, Heron Summit, Airport, Cypress Cliffs, Giant Fern Park, Cathedral Woods,
Vermilion Narrows, Frozen lake. **They all hold up.** Cathedral Woods has dappled tree shadows across the
road; Cypress Cliffs has the coast and the birds; Juniper Ranch has blossom and poles and traffic.

**Three ideas checked and abandoned before building anything**, which is most of what this iteration was:

- The Airport looked like a flat green void - but it has 98 runway lights, hangars, terminals, towers and
  windsocks. I was standing in the grass infield, which is empty because an airfield's infield *is*.
- Weather already works. Pinning a storm turned the woods into headlights in fog and it looks good.
- **Wet roads already reflect the lights.** `third.js`'s `lights()` draws reflections streaking down under
  every lamp, window and headlight when `st.rain` is up. I was about to build it a second time.

What was left undone was the snow: **411 chunks over six zones, second-biggest named country, and 94 of
its herds were the same brown deer that run through the orchards.** It has **reindeer** now - four in a
file, nose to tail, plodding at .47 against the deer's 1, because a deer bolts from a car and a reindeer
does not care about one. The antlers are two branched sweeps over the head, and they are most of what you
see of one at the speed you pass it.

Five mutations, baseline first. **Two missed and both were my assertions being lazy**: six antler pieces
an animal cleared a threshold of four with one deleted, and a MAX over the pieces stayed high while a
single antler sat at the ankles. Exact count, and the minimum height, and all five are caught.

402 files over 1,851 snow chunks. 72 checks pass.

## Iteration 77 (Dec 22) - the cities hold up, and the trap caught me a second time
Toured Downtown, Sunset Strip, The Heights and Old town. They hold up - Sunset Strip has lit neon over
the storefronts, Downtown has the towers and the traffic. Checked whether traffic thins out at night:
**it already does**, 0.62 at 4am against 1.40 at the 8am rush.

Then went looking for a level crossing on the Rail line, found none in `rail.js` - which makes exactly one
item type, `railtrack` - and **built one.** 156 signal posts, placed, modelled, counted.

It already existed. The signals, the alternating lamps and the striped barrier are **drawn every frame in
`happenings.js`**, not placed as items, so grepping rail.js for what it makes shows a track and nothing
else. This is the *same trap* already written down after Amber Falls: an item-only search is blind to
drawn features. Knowing it was not enough. **Four times this iteration and the last I nearly rebuilt
something that was already there** - aerial perspective, the windmill sails, wet-road reflections, and
now this - and every one of them was a drawn feature that an item search cannot see.

Reverted the duplicate. What was actually wrong was two things, and both are fixed:

- **The crossing had no test at all.** That is how a drawn feature stays invisible to the next agent: it
  is in neither the item list nor the checks. It has one now, with the recording stub, covering the posts,
  the lamps dark when the line is clear, lit when the train is near, and the barrier.
- **Both lamps flashed in step.** A real crossing alternates, and that back-and-forth *is* the signal; a
  pair blinking together reads as the hazards on a stalled lorry. One lights on the even quarter-second
  and the other on the odd, so exactly one of the two is lit at any moment - which the test now pins.

Five mutations, baseline first, all caught. Watched a freight come through a crossing to confirm it.
72 checks pass.

## Iteration 78 (Dec 22) - a register of what the world draws, and sheep behind the wall
Did what I said I would: **inventoried the drawn features before touching anything.**

There are **29 per-frame drawing functions across 23 modules**, 179 `s.box` calls, under names like `life`,
`prop`, `eventArt`, `blockArt`, `cityLife`, `streetLife`, `habitat`, `nightCrowd`, `visuals`, `advance`.
No wonder an item search misses them - there is no naming convention to grep for and most have no comment
saying what they draw. `tools/drawn.mjs` is now that list, pulled out of the code rather than described by
hand: module, function, box count, and the zones and item types each keys on. The check fails when a new
drawing function appears unregistered, and when a registered one loses half its geometry. Both proved by
mutation.

It also records the blind spot it cannot see itself - the things drawn by something other than `s.box`:
`third.js` `lights()` (the glows and the wet-road reflections), the ground and item shaders (the sun rule,
contact shade, aerial perspective), `third.js` `turning` (the windmill sails), `horizon.js`, and the lava
glow. **Those are exactly the four things I nearly rebuilt.** They are in the file now.

Used the register to check two more hunches and both were already there: traffic thins at night (0.62 at
4am against 1.40 at the 8am rush) and rain draws as slanting streaks.

What the register *did* show missing: castle country got a dry stone wall last week and nothing to put
behind it. It has **sheep** now - six to a flock, clumped about 5 m across, cream with dark faces and
dark legs, heads down. The clump is the point: the cattle are spread, the reindeer are a line, and the
flock is a huddle, which is the shape you read before you can see the animal at all. That is what the
check pins, along with the lesson the cattle taught - off the carriageway.

Five mutations, baseline first, all caught. 165 flocks over 732 chunks. 73 checks pass.

## Iteration 79 (Dec 22) - kestrels in Kestrel Canyon
Used the register from last iteration to run the census it makes possible: for every zone, does ANY
registered drawing layer fire in it? The first pass asked only `eventArt` and came back saying half the
map was dead - Ash plains, Lava fields, Alder Lake, Cypress Cliffs. **All wrong**: those are covered by
`earth.js:fieldLife`, `alder.js:life` and `scenic.js:life`. The register caught my own mistake within a
minute of making it, which is exactly what it is for.

Counting every layer, the deadest zone by a distance: **Kestrel Canyon. 144 chunks of red rock, stone
arches and cactus, named after a bird of prey, with nothing alive in it** - the only thing aloft was the
distant flock `horizon.js` puts over everywhere.

It has kestrels now. A kestrel is the opposite of a flock: it hunts by holding one spot in the air with
its head dead still and everything else working, and that hover is the whole silhouette. Two to a chunk,
wings beating at about 1.5 Hz, tail fanned down to brake, slipping to a new station every 11 seconds.

**The check caught three different ways of putting a bird over the carriageway**, one after another:
1. I used the middle of the chunk. The road here is `line(seed,y)`, a curve.
2. I clamped the result back into the chunk - which shoves the bird onto the road wherever the road runs
   near a chunk edge.
3. I interpolated x and y in a straight line between two stations while the road curved between them, so
   it drifted across mid-slip. The slip is interpolated in road-relative terms now, and each bird keeps
   to one side so its offset never passes through zero.

Seven mutations. **Two missed first time, both my assertions**: the sample was every 37th chunk and a
mutation that moved only some birds over the road slipped through all eleven of them; and the wing-beat
test measured wing height against the GROUND, so a wing welded to a bobbing body still passed with the
beat set to zero. Every 7th chunk, and measured against the body. All seven caught.

74 checks pass. Verified headlessly over 61 chunks; the canyon itself is beautiful in 3D, but I did not
manage to get a kestrel in frame for a photograph.

## Iteration 80 (Dec 22) - a sleeper count nothing was watching, and lights on the watchtowers
Two things, one of them found by accident.

**The sleeper count was not pinned.** Proving the new parallel runner could report a failure, I set
`TIES=21` to `4` in rail.js - a 48 m track with four sleepers, one every sixteen metres - and the suite
said all pass. Not a blind runner: `tools/rail.mjs` deliberately treats TIES as a free choice and only
checks that the two places using it agree, which is right as far as it goes. But it is not free to be
*any* number. The spacing is bounded absolutely now, 1.2 to 4 m, so the bound cannot drift with the
constant it is judging. Caught at 4, at 2 and at 61.

**The army base had nothing in it that moved.** 249 chunks, 324 parked tanks, 306 barracks, 249
watchtowers - all of it scenery. A watchtower with nobody in it is a shed on stilts; a watchtower with a
light going round is the reason the tower is there. Each one sweeps on its own phase off its position,
so three towers on one base do not look like three hands on one clock, and the beam widens and drops
away as it goes out, which is as close to a cone as a box world gets.

**Night only**, and not to save work: a searchlight in daylight is an unlit lamp on a pole, and a beam
lying across a sunlit parade ground is worse than no beam at all. The check pins that in both directions.

Six mutations, baseline first, all caught - including the sweep, which is sampled across a full turn
rather than at two moments, because two moments a half-turn apart look identical.

75 checks, 92 s. Verified headlessly over 22 base chunks; I saw the base and a watchtower at night but
did not get a clean photograph of a beam.

## Iteration 81 (Dec 22) - making the look cheap, and a false claim caught in my own comment
Set out to photograph last iteration's searchlights and spent the whole tick on the going rather than the
arriving - which turned out to be the useful part.

Checking a feature that only shows **in one country at one time of day** took ten calls: scan for the
zone, teleport, move the on-foot avatar too, pin the clock, change the mode, retry the map, change the
camera. Get any one wrong and the look is wasted - and twice the police caught the parked car mid-scan,
because Classic mode does not stop for a screenshot. `__dev.at('Army base',{night:true,needs:'watchtower',
back:34})` is the whole thing now: find the zone, stand off a named item in it, pin the clock, report
where it put you.

**And it caught me writing something false.** My first version of the comment said pinning the clock
"takes effect at once"; the call then reported hour 16 right after asking for night, which looked like
proof it did not work. Both were wrong in different directions: `skyState` does read `prefs.tod` every
frame, so it works - but `g.hour` is still the old value when the call *returns*, because no frame has
run yet. Reading it back a moment later gives 23. The call reports what was asked for now, and the
comment says what was measured. The mode is genuinely not live and still needs a retry, which is written
down rather than guessed at.

The searchlights: the watchtower stands clear against the night with a tank in front of it, and the beam
reads as **a pale swathe of light moving across the ground** at the tower's foot rather than a shaft in
the air. Subtler than I had pictured, and defensible - but that is what it looks like, not what I meant
to build, and worth saying plainly.

75 checks, 92 s.

## Iteration 82 (Dec 22) - three goes at one beam
Last iteration I said plainly that the searchlight read as a pale pool on the ground rather than a beam.
Acting on my own observation rather than leaving it in a report: **three versions, and the first two were
wrong in ways only a look could show.**

1. Nine thin plates stepping down to the ground. From a car: a pool of light lying on the dirt.
2. Tall boxes instead of thin ones. From a car: a horizontal **bar** - because the beam runs diagonally
   and an axis-aligned box does not, so what you see is the staircase, not the light.
3. Each box **turned to lie along the beam** - `s.box` takes a rotation as its eighth argument, which
   mesa.js's drifting petals already use - and made longer than the 3.6 m step between them so they
   overlap into one shaft.

The third reads as a wedge of light sweeping out from the tower across the base, and it moves between
frames. That is what I meant to build the first time.

Worth noting what did *not* change: the check passed on all three. It pins that the beam comes out of the
tower, goes down and away, widens, reaches far enough, sweeps, and is dark by day - and every one of
those was true of the pool and the bar as well. **A check can hold a feature to everything you thought to
measure and still not tell you it looks wrong**, which is the whole reason the "use it the way the user
will" step exists and is not negotiable.

75 checks, 92 s.

## Iteration 83 (Dec 22) - a squad on the range, and a helper that draws nothing
The training ground: 168 chunks, 840 sandbags, 504 targets, nobody to use any of it. A range with no one
on it is a field of posts. It has a squad doubling round the perimeter now - six in file, nose to tail,
off the carriageway, which is the lesson the cattle taught.

**Built it with `s.person` first, and could not see a single one of them in the game.** `s.person` is a
method of the STREET renderer (`streets.js` `Streets`): it runs `footPath()` to detour a figure onto a
pavement and `react()` to make it flinch from traffic. It is a pedestrian helper. A firing range has no
pavement. Drawn with boxes instead - the same idiom as the cattle, the reindeer and the sheep, all three
of which I have stood and watched.

**And the check passed on the version that drew nothing**, because it counted the *call* rather than
anything that reaches a screen. It counts the torso box now. That is the same lesson as the searchlight
one iteration ago, sharper: a check can confirm a feature is invoked perfectly and still be measuring
something that never arrives.

Two smaller things, both from friction that kept costing whole runs:
- `__dev.at` **clears the heat** before it scans. The scan takes a few seconds and the police do not stop
  for a screenshot - they caught the parked car three times across two iterations.
- **Every recording stub answers `person` now**, not just `box`. The moment the training ground drew
  people, `tools/searchlight.mjs` threw on its "nowhere else" loop. A stub has to answer everything
  `eventArt` might call, not only the part its own check cares about.

76 checks, 92 s. **Not yet seen with my own eyes**: I switched implementations precisely because the
first drew nothing, and I ran out of tick before getting the second in frame. The mechanism is the one
the animals use, so I expect it is there - but expecting is not seeing, and that is the first job next
iteration.

## Iteration 84 (Dec 22) - seen, at last, and the reason I could not see them
Last iteration shipped the squad flagged **"not yet seen with my own eyes"**. This one went and looked,
and the looking found the bug.

**They were running at 6.9 m/s** - 25 km/h, a flat sprint - because `lap` advanced at 2.3 and each phase
step was 3 m. The whole file crossed a chunk in about two seconds. That is why three attempts at a
photograph came back empty: position, wait, screenshot, and they were two chunks away. Now `.95 * 3` =
2.85 m/s, which is doubling pace, and they stay in frame long enough to be seen.

**The movement check was happy with the sprint**, because it only asked whether they moved at all. It
now measures the pace and holds it between 1 and 5 m/s - and the first attempt at *that* reported
16.9 m/s for a file doing 2.85, because it compared `min(y)` across a second and a half while members
join at the back and drop off the front, so it was timing two different soldiers. Measured over a
quarter second, matched pairwise, only when the same number are drawn.

Two things about looking, learned the hard way across three iterations:
- **On foot you cannot aim the camera.** Setting `g.p.a` or `g.foot[0].a` does nothing; the view is
  wherever the avatar faces. Three of my empty screenshots were simply pointed the wrong way.
- The overhead camera does not care about heading, which is how both this and the searchlight were
  finally confirmed.

The squad is real: olive fatigues, dark helmets, legs mid-stride, sandbags and wire behind them, gone
from frame five seconds later. 76 checks, 92 s.

## Iteration 85 (Dec 22) - the tumbleweed finally tumbles
248 tumbleweeds already existed in the desert, and **every one was a static item sitting perfectly still
in the sand** - which is the single thing a tumbleweed does not do. The name is a verb. They blow now:
three to a chunk across seven desert zones, spinning as they go, bouncing rather than rolling because a
ball of dead twigs skips.

They cross the road, which is the **opposite** of every animal added here. The cattle, sheep and
reindeer are all kept off the carriageway because a grazing animal standing there would be hit; a
tumbleweed crossing in front of you is the entire point of one. Both rules are pinned by their checks,
in opposite directions.

Six mutations, baseline first, all caught: stops bouncing, stops moving, becomes a cannonball, slides
without turning, blows through the whole world, loses the core of the ball. 77 checks, 92 s.

**Not photographed.** The mechanism is the same `s.box` path that drew the squad I watched last
iteration and the cattle, sheep and reindeer before it, and the check pins the spin, the bounce, the
pace both ways and the crossing - but I did not get one in frame, and that is a weaker thing than seeing
it.

The blocker is now written into `city/main.js` where the next agent will hit it: **after a teleport the
player is ON FOOT, and on foot the camera cannot be aimed.** `g.p.a` and `g.foot[0].a` both do nothing.
The overhead camera ignores heading, which is how the searchlight and the squad were confirmed. Getting
back into the car is the real fix and is not solved - pressing E flips `foot[0].inside` and the HUD still
says ON FOOT. That is the first job next iteration, because it has now cost parts of four.

## Iteration 86 (Dec 22) - the dial I had been turning was not connected to anything
Said last iteration that fixing the camera came before new content, because it had cost parts of four.
It took one grep.

**On foot the camera is `looks[0].yaw` - the mouse-look - not the avatar's heading.** `g.p.a` and
`g.foot[0].a` are real properties that accept a value and do nothing to the view. Every one of those
empty screenshots was me turning a dial that was not connected to the camera. `__dev.face(x,y)` points
it at a place now, and `at()` calls it, so standing somewhere and looking at the thing is one call.

Proved it before believing it: two shots from the same spot, one facing the wooden town and one facing
the candy country across the road.

**And I broke the game doing it** - named `looks` in the `__dev` object literal, which is declared
further down the file, so the whole thing died in the temporal dead zone and the page hung on its
loading spinner. Caught in the next screenshot, which is the argument for taking one.

With the camera working, the tumbleweed from last iteration: a tan ball moving steadily across the sand
between three frames while the fence and the crates beside it hold still. Confirmed.

77 checks, 92 s.

## Iteration 87 (Dec 22) - sail on the bay
64 chunks of Bluewater Bay, **a fifth of it open water, and nothing on it.** Boats already exist in this
world twice over - as a class you can drive and as a collectible parked at the marina - but the water
itself was a blue field. There are sailboats on it now: two to a chunk, hull and coachroof and mast and
two sails, heeled to their heading, working a long slow reach across the bay and back.

**Every boat asks the world whether it is actually afloat before it draws.** The bay is a coastline -
the same chunk holds promenade, sand and sea - and a yacht sitting on the car park would be the one
thing worse than an empty bay. The check pins that: every hull, in every chunk, at fourteen moments,
must be standing on water.

Seven mutations, baseline first, all caught: sails up the beach, the fleet moored, speedboats, the mast
below the waterline, the mainsail gone, the hull floating sideways, yachts beating across the whole
world.

Confirmed by eye with the new `face()`: the probe put a hull 92 m out on a given bearing, I turned to it,
and a white sail was standing on the water exactly there. **That is the first feature this session where
looking at it took one call instead of a tick and a half** - which is the whole return on last
iteration's camera fix.

78 checks, 92 s.

## Iteration 88 (Dec 22) - the solar farm catches the sun
1,944 panels over 81 chunks, **every one a fixed dark blue rectangle at the same angle whatever the
hour** - which is the one thing a field of glass never is. A real array is almost black at noon and a
sheet of white fire when the sun is low enough to come off the face of it, and the whole field lights at
once, because every panel is set at the same tilt.

The panels are items baked into the chunk mesh, so they cannot be turned to track the sun the way a real
array does. The **glare** can be drawn over them, and that is the part you would notice from a car
anyway. Full an hour either side of sunrise and sunset, nothing at midday, nothing after dark.

Six mutations, baseline first, all caught: glares all night, glares at noon, never reaches full
brightness, is at full brightness from the first moment, spills past the panel it sits on, glares over
the whole world.

Confirmed by eye, and this one has a **real before and after** rather than a single ambiguous frame:
the same spot at noon is a field of solid dark blue rows; at golden hour every row carries a pale band
along its upper face. Two calls - `clock('noon')` and `clock('golden')` - with no repositioning in
between.

79 checks, 92 s.

## Iteration 89 (Dec 22) - ducks on the lake, and a duck-sized mistake
54 chunks of Lake, **58% of it open water**, docks and parasols round the edge and nothing on the
surface. A lake with nothing on it is a mirror. Five drakes to a chunk now - brown body, dark green
head, the white collar that names the bird, one of the five with its head down feeding - drifting at
0.18 m/s, each dragging a wake of three marks that widen astern.

**Built them life-size first, and that was wrong.** A real mallard is .3 m across; from the road that is
about four pixels, which is to say nothing at all. This world is not built at that scale - the sheep are
.52 across and read fine at twenty metres - so the ducks are sized to match them and the wake widened
with them. **The wake is the thing that carries**: at the distance you pass a lake you do not see a
duck, you see a V behind something small and dark, and the zoom confirms it - pale streaks lying on the
teal where the birds are.

**And the drift measurement lied to me twice**, both times in ways I had already been taught:
- Pairing `A[k]` with `B[k]` times two different ducks, because birds drop out of the list the moment
  they drift off the water. **Reported 8.9 m/s for a raft doing 0.18** - the training-ground squad's
  bug, made again.
- The drift cycle wraps, jumping every bird in the chunk at once. **Reported 2.7.** Fixed by taking the
  smallest reading across nine samples, since a wrap can only ever inflate one.

Seven mutations, baseline first, all caught: ducks up the beach, a raft of decoys, speedboat pace, the
wake narrowing astern, the collar gone, ducks on every water in the world, the wake as a plank.

80 checks, 92 s.

## Iteration 90 (Dec 22) - steam on the glass, and the inheritance gap in reverse
The obsidian field was the last zone the census flagged as having nothing alive in it, and the fix
turned out to be two lines rather than a feature: **it was the only one of the six volcanic zones with
no steam in it.** 57 chunks of volcanic glass - lava that cooled fast - sitting between the lava fields
and the ash plains, giving off nothing at all, while 170 vents steamed away either side of it.

The vent and its plume **already existed**: `game.js` sprays steam off any item of type `vent`, and
there is a model for one. They had simply never been placed here. Twenty-four now, and deliberately
fewer than the ash plains get, because a glass field is older ground.

This is the inheritance gap running the other way, and worth naming as its own shape. Every one of these
I have found so far was a *farmland default turning up where it does not belong* - hay on a lava flow,
a bus stop in the Dune sea, deer on the sweets. This is the opposite: a volcanic default that **never
arrived**, in a zone that was added to the volcanic group later than the rule was written. Both are the
same underlying thing - a list and a zone that disagree - but they look nothing alike from the inside,
and only one of them shows up when you go looking for things that are out of place.

The check now asserts that **all four** volcanic zones steam, and that the glass field steams less than
the ash plains. Two mutations, both caught: the steam taken away again, and the glass field out-steaming
the ash plains.

Confirmed by eye: a pale column standing on the black glass with the vent's base beneath it, lava
glowing in the cracks around it.

80 checks, 92 s.

## Iteration 91 (Dec 22) - hunting the other shape, and a half-truth caught by its own test
Last iteration named a second kind of inheritance gap: not a default turning up where it does not
belong, but **one that never arrived**. Built a census for it - for each region group, a type most of
its zones carry that exactly one zone has none of - and it produced sixteen candidates.

Most are deliberate and the census cannot tell: a ski hill has no snowmen because people are skiing it,
a solar farm has no bus stop because nobody lives there, the polder farm has no field fence because I
gave it willows three iterations ago. **One stood out: Canal town, 64 chunks, every one of them rural,
and zero power poles** - against Village 33 of 33, Snow village 127 of 129, Windmills 47 over 24. A
town with no electricity.

It is correct, and the reason is worth writing down so nobody "fixes" it: a canal town puts `gable`
houses - the narrow brick kind that front straight onto the street - across the full width of the
chunk, and two of them land exactly where the poles go. `clear()` refuses, rightly. From the road it
reads fine because of the half-span wire already in the code: the line runs up to the town and stops in
mid-span like a line going out of sight, rather than ending on a bare pole.

**And I nearly committed a half-truth.** My first note said the gables sit on the pole spot - true, but
I had not checked whether that was the whole reason. The mutation test refused to fail: moving the poles
to the far side of the road still produced none, because the town is built right across, eight houses to
a chunk. The note now says what I actually measured, and the check bites on the mutation that genuinely
would produce poles - removing the `clear()` guard, which drives 128 poles through the front rooms of 64
canal houses.

Three things measured, nothing shipped to the world this iteration. 80 checks pass.

## Iteration 92 (Dec 22) - boats in the canal town, and three checks that caught me
Last iteration's census turned up Canal town as a town with no power, and the answer was that it is
correct. Looking at it again for a different reason found the real gap: **64 chunks, 512 gable houses
fronting onto the water, 64 footbridges over it - and not one boat.** The Grand canal has 156 moorings
and its narrowboats; the town that is named for canals had nothing tied up in it. A Dutch canal town is
houses, a bridge and a line of boats in front of them; take the boats away and it is a street with a
ditch down it.

448 moorings and 30 boats now. Its canal runs east-west, the other way from the Grand canal's, so the
same barge model lies both ways off one `along` flag rather than a second copy.

**Three checks caught things I would otherwise have shipped:**
1. `tools/verge.mjs` - *a willowrow is standing inside a mooring*. The Grand canal's corridor is its own
   and nothing else is in it, so its moorings go down unconditionally. The town's banks already carry
   what the verge planted. Both the moorings and the boat check before they place now.
2. `tools/canal.mjs`'s own new block - **every one of the 64 boats was being refused** and I had not
   noticed, because a 13.2 m narrowboat does not fit this canal: the usable water is ~34 m with a willow
   column at u 15 and the bridge at u 24 across it, so the longest clear gap is under ten metres. It
   moors a 7 m cruiser now, which is the right boat for a town anyway.
3. A check I wrote this iteration because a mutation walked through: **nothing compared what the model
   DRAWS against the box the item CLAIMS.** Dropping the `small` flag left a 7 m collision box with a
   13 m boat drawn inside it and every existing check passed - you would have driven through half a
   hull. It also caught a real flaw in the shipped model: five portholes at a fixed 1.5 m spacing span
   six metres, which hangs .77 m off each end of a 7 m boat. Spaced off the cabin's own length now.

And two old assertions had to be widened honestly rather than deleted: 'canal furniture anywhere but the
Grand canal' was written when that was the only canal, and the Grand canal's geometry checks were
measuring the town with the wrong ruler.

80 checks, 92 s. Confirmed by eye: stepped gables, the canal between them, a red boat alongside with its
cream gunwale band, bollards on the quay, the footbridge beyond.

## Iteration 93 (Dec 22) - what the model draws against the box it claims, for every model
Last iteration's boat turned up a class of bug nothing was looking for: **the geometry a model draws and
the collision box its item claims are two separate statements of one size, and nothing compared them.**
Ran that comparison over every solid model in the game - 143 of them.

**The naive version is useless.** It reports a power pole at 52x, because the pole claims .46 m and
draws 24 m of wire to the next one; a pine at 6.7x, because that is the canopy; a lamp at 11.6x for its
arm. All correct, and all the normal shape of things here: a slim base you hit under a wide top you
drive beneath.

Measured only at **car height** - below 1.6 m, which is the part the car actually meets - the whole
world comes in under 3.4. The leaders are foliage, where low branches reaching past the trunk is the
point: you brush through leaves. `tools/sizes.mjs` now pins that at 3.6 so a new model that is grossly
out gets caught; a hydrant drawn six metres wide is caught, and the check says so in its own text.

**And it says what it does NOT catch**, which matters more: the 13 m boat in a 7 m box that started all
this is 1.9x, well under the foliage floor, and is caught by `tools/canal.mjs` comparing that one model
against its own box to a tenth of a metre. A per-model check will always beat a world-wide one. This is
the net for everything nobody wrote a per-model check for.

One thing left on the list for when there is room: **icehut draws 6.9 m wide at car height in a 2.3 m
box**, 3.0x, and it is one of mine from earlier in the session. Under the foliage floor, so this guard
passes it, and it is not foliage.

81 checks, 92 s.

## Iteration 94 (Dec 22) - the icehut was not a bug, and saying so is the work
Left `icehut` on the list last iteration as the one flagged model that was not foliage: 6.9 m drawn at
car height in a 2.3 m box, 3.0x, and one of mine. Went to fix it and there was nothing to fix.

**The hut is 2.3 x 2.8 and so is its box.** What reaches 6.9 m is the fishing HOLE cut in the ice beside
it, the spoil piled round the hole, and a stool - ground clutter drawn with the hut and deliberately
outside its collision box, because a hole in the ice is a thing you drive over, not into. Exactly the
same category as the foliage that sets this check's floor.

The only arguable piece is the stool: .44 m tall, outside the box, so you pass through it. That is a
smaller thing than the check's threshold could ever separate from a bush, and not worth a special case.

Written into `tools/sizes.mjs` where the next person will read it before investigating, because the
cost of this one was not the fix - there was no fix - it was the looking, and that cost is paid again by
everyone who sees 3.0x next to a model name and wonders.

Nothing shipped to the world. 81 checks pass.

## Iteration 95 (Dec 22) - smoke from the cabins, and two sampling errors in one sitting
319 log cabins in the snow village, **every one modelled with a stone chimney and not one of them lit.**
A cabin in the snow means somebody inside keeping warm, and from a road the smoke is the only way you
can tell. They are lit now, off the same spray the volcano vents use - thinner and slower, because a
hearth is not a vent, and hung off the volcanic branch as an `else` so a lava field never gets cosy
chimney smoke.

Four mutations, baseline first, all caught: lava fields smoking too, smoke out of every object in the
snow, the hearth widened to a volcano vent, the cabins going cold again.

**And I twice told myself it was broken when it was not.** Looking for the plume in the particle buffer
I sampled `slice(0,2)` and got footfall dust, and concluded the branch was not firing. Then I listed the
types near the player with `slice(0,12)` and did not see 'cabin', and took that as confirmation. Both
were my own truncation. Asking the buffer the actual question - count by colour - found **47 plumes at
8 to 10 m**, which is above the roofline and out of the frame I had been staring at.

Worth naming because it is the mirror of the false-caught trap: there I believed a passing check, here I
believed a failing sample. The fix in both cases is the same - ask the question you actually mean, and
do not let a convenient slice answer it for you.

82 checks, 92 s. Seen: pale wisps over the cabins against a sunset sky.

## Iteration 96 (Dec 22) - horses at the rails
105 chunks of Western town with **210 hitching rails in them and nothing ever tied to one.** A rail with
no horse at it is a fence with delusions. 141 horses now, standing AT the rail rather than anywhere in
the chunk - that placement is the whole point of the object - with heads that dip to the rail and lift
again, and tails that swish.

Five mutations, baseline first, all caught: horses loose in the street, heads that never lift, a horse
standing inside the rail, horses across the whole world, horses without tails.

**The head-dip check failed on a perfectly good horse first.** It sampled t=2 and t=6.6, which for a
.7 rad/s wave are 3.2 radians apart - half a turn - and sin(x+PI) is -sin(x), so the two readings agree
exactly whenever the wave sits near its midpoint. Sampled across the whole cycle now. Two moments is
never enough to prove a thing moves; it is the same shape as the searchlight sweep, which needed a full
turn for the same reason.

83 checks, 92 s.

## Iteration 97 (Dec 22) - the user's list: see-through buildings, whole column
Robert sent a list of eight things mid-session. Banked the horses first, then started on it in his order.

**1 and 2 - the see-through building, roof included, and the same for trees and rocks.** One cause, one
fix. The cut in `third.js` tested a 3D cylinder round the line from you to the camera: `length(v -
uToCam*al) < uCut`. A wall crossing that line at car height is inside the cylinder and goes; the ROOF of
the same building is four metres above the line, outside the cylinder, and stays - so you get a hole
punched through the wall with the roof floating over it. A tree's canopy sits off the line for the same
reason and never went at all.

Measured in the **ground plane** now: anything standing in the vertical column between you and the
camera goes, roof included, whatever its height. Guarded for the top-down view, where the line to the
camera is nearly vertical and its horizontal part is too short to give a direction.

Trees and rocks needed no separate work - buildings, trees and rocks all share `itemMat`, so they were
always running this same shader and failing it the same way.

**Not seen with my own eyes**, and I want to be plain about why: the cut only runs in the driving view,
the per-frame sync overwrites `uCut` so it cannot be forced from the console, and I still cannot get
back into a car from the dev handle. The shader compiles - no console errors, world renders - and the
geometry of the fix follows from the cause. Robert will see it the moment he drives behind a building.

`__dev.third` added for that attempt, as a GETTER: `third` is declared below `__dev`, and naming it
directly is the temporal dead zone that killed the whole game when I did it with `looks`.

Still on the list: lights through walls, minimap teammates, controller buttons, action prompts, 4-player
couch co-op. 83 checks pass.

## Iteration 98 (Dec 22) - auto-drive to mobile only, and mines you can dodge
Two more off Robert's list, both small and both exactly as described.

**Auto-drive is mobile-only now.** `autoGas` was already gated on touch, but the arcade ASSIST next to
it - `gas`, the thing KeyT toggles - held the throttle wide open on every platform. That assist is for a
phone, where there is no pedal to hold and both thumbs are busy steering; on a keyboard or a pad you
have a throttle of your own, and a car that drives off by itself is a car you spend the whole game
fighting. The badge that announces it goes too, since on a desktop it was reporting something that was
no longer happening.

**Mines are dodgeable.** They were laid as a LINE: the k-th mine stepped evenly across ten metres of
road while the jitter ran along it, so a drop put a wall in front of you and the only choice left was
which mine to hit. Strung out down the road now - a drop of five covers 59 m with about 15 m between
neighbours and only 4 m of lateral scatter - so they arrive one at a time and every one can be steered
round.

Left on the list: lights through walls, minimap teammates, controller buttons, action prompts, 4-player
couch co-op, bigger explosions, bounce handling. 83 checks pass.

## Iteration 99 (Dec 22) - lights that stop at walls, and what the routing screenshot actually shows
**Headlights and brake lights shone through walls because the glows are not 3D at all.** They are
painted onto a 2D canvas laid over the finished scene and composited with `lighter`, so nothing
depth-tests them - a light on the far side of a building projects to the same pixel whether or not
anything stands between.

There is no depth buffer to consult at that point, so the blockers are gathered **once a frame** - solid
items over a metre tall within 90 m, since a kerb does not hide a street lamp - and each light is
ray-walked against them before it is drawn. Gathered once because the alternative is asking the world
per light per frame and there are dozens of lights.

**And Robert's routing screenshot is not the bug it looks like.** The game has a real road router: an
A* search over the network in `routes.js`. What the picture shows is its FAILURE FALLBACK - the search
gives up past 2400 m or 450 steps, and the map then draws a plain bearing line from the car to the pin.
That line is not claiming to be a route; it just looks exactly like one that is, which is worse than
drawing nothing.

So that item is two: let the search reach further and work harder, **and** make a failed route look
failed. Raising the budget alone only moves the distance at which it lies to you.

83 checks pass.

## Iteration 100 (Dec 22) - the map stops telling you to drive through water
Robert's screenshot showed a straight blue line from his car across a bay to the pin. It is not a
broken router - there is a real A* road search in `routes.js`. It is the router's FAILURE FALLBACK:
past 2400 m or 450 search steps it returns null, and the caller then draws a plain bearing line that is
pixel-for-pixel identical to a real route.

Two halves, because either alone is not enough:
- **Reach**: 2400 m / 450 steps gives up on anything across water. Now 6200 m / 2600 steps. This does
  not fix the lie, it only makes it rare.
- **Honesty**: `nav.direct` marks a bearing, and the map draws it dashed, thinner and dimmed
  (`#dfe6ef`/`#7aa6d8` against the route's `#ffffff`/`#2f86ff`). A line that says "this is the
  direction, no way worked out" is worth more than a confident line through a bay.

`tools/bearing.mjs` holds both. It paints through a stub canvas and reads what was actually stroked,
so it is testing the drawing rather than the constant. Mutation-tested three ways - draw the bearing
like a route, put the reach back to 2400, stop setting the flag - all three caught, baseline verified
passing first.

84 checks pass.

## Iteration 101 (Dec 22) - a minimap each, and the trap a source-read cannot see
There was ONE radar. It was pinned to the corner of the whole window and always drawn for the first
view, so in split screen one player had a map and the other did not - and which player got it depended
on whether the split ran down the middle or across.

Now it is built from the view list: a radar per view, parked in the corner of that player's own half,
drawn from their own car and their own pins. Nothing in the loop asks whether a player is up, so a
downed player keeps their map and still has it the moment they are revived - it was never taken away.
Built from `vs.length` rather than a fixed pair, so players three and four get one too.

**The part worth writing down.** The first version passed its check and was still wrong. The radar's
CSS was keyed to `#radarWrap`, `#radar` and `#region` - IDs. A second radar is a clone with a
different id, so it matched NONE of those rules: it laid out as an unstyled 820px block across the top
and its canvas drew at its intrinsic 300px over the middle of both halves. The check read main.js and
saw a correct per-view loop; the loop WAS correct. Only looking at the game found it.

So the rule is now in the check: **nothing that styles a cloned element may be an id selector.**
`tools/minimaps.mjs` fails on `#radarWrap`, `#radar{` or `#region{` surviving in the CSS, and on the
page's radar losing its class. Mutation-tested five ways (draw for vs[0] only, hide a downed player's
map, drop the id-renaming, and put each of the two CSS rules back on its id) - all caught, baseline
verified passing first.

Seen in the running game in split screen: p1 [11,694,96,96], p2 [421,694,96,96] - identical maps, one
per half, with P1 down and still holding theirs.

85 checks pass.

## Iteration 102 (Dec 22) - a teammate off the edge of the map still shows
The radar already drew the other players as dots - but in WORLD units, so a friend beyond its reach
(about 69 m) simply fell outside the circle and vanished. That is the exact moment you need them, and
above all when they are down and counting.

Anyone past the rim is pinned TO the rim now: a wedge aimed their way, in their own colour, flashing
red while they are down, with the distance beside it. So "they are 256 m that way" instead of nothing
at all.

The clamp is `rimMark()`, lifted out of `radar()` and exported, because building a world just to check
that an arrow points the right way is how a check ends up measuring nothing. `tools/teammate.mjs`
tests it over 25 off-map positions across 5 headings: on the rim, aimed at the teammate, turning with
the radar, carrying the distance. Mutation-tested four ways - flip a sign so it points wrong, stop
clamping, drop the distance, mark a teammate who is standing next to you - all caught.

An arrow on the rim pointing the wrong way is worse than no arrow: it sends you away from a friend who
is bleeding out. That is why the check measures the ANGLE rather than the presence of a wedge.

86 checks pass.

## Iteration 103 (Dec 22) - a turbo on every car
Held forward while you are already moving, the turbo empties over about four seconds and gives you a
quarter again of top speed and nearly twice the shove to get there; off the throttle it fills back over
about fourteen. The gap between those two numbers is the whole feel of it - a burst you spend and earn
back, not a button you hold. All 44 models have one. On a pad it is also B / Circle, because the
trigger is already pinned for ordinary driving and a boost you cannot choose is not a boost.

The bar is the one already on screen: STAMINA on foot, **TURBO** in a car, same place either way, so
there is nothing new to look for when you get in and no second element to keep in step. Blue-white
while it fires, amber low, red when spent.

Flames out of the back, placed along the car's own axis so they trail correctly whichever way you are
pointing, tied to `boost` (which eases) rather than to the button, so they grow and die with the shove.

**Three things this cost, all worth writing down:**
1. `game.js` whitelists the command object field by field. `boost` was not in it, so the turbo was
   wired end to end and silently never fired. The check now fails if it is dropped again.
2. The first flames used `spray(...,smoke:false)`, which is DEBRIS - it flies out sideways at 13 m/s
   and falls - so the car left a trail of little cubes lying on the road like dropped confetti. The
   smoke kind barely moves sideways and rises. Only looking at it found this.
3. The check caught a real bug before it shipped: the gate was `Math.abs(a.v)>4.5`, a magnitude, and
   braking from a standstill rolls the car BACKWARDS - so the turbo lit while reversing and shoved you
   harder the wrong way. It is `a.forward` now, the signed speed along the car's own nose.

Also added `__dev.drive()`, which boards a car through the game's own `board()`. Teleporting next to a
car and pressing E does not work - `carNear()` checks height and floor, and the walker's own collision
shoves it back between the teleport and the keypress. That cost most of an iteration.

`tools/turbo.mjs` drives real cars through the real physics rather than reading the constants, because
a bar that counts down correctly while the car goes no faster is not a turbo. Mutation-tested five ways
- all caught. Seen running: 1 -> 0.135 in four seconds, refilled to 1, 135 mph, 115 flame particles.

87 checks pass.

## Iteration 104 (Dec 22) - landings that settle, and explosions worth the name
Robert: "when the car bouces its hard to cotnrol it and it sometimes boucnes way too many times ina row
which makes it unrelaistic". Two separate faults behind that.

**It could be flung again the instant it landed.** A landing now sets `settle`, a sixth to half a second
depending on how hard you came down, and `ramp()` will not re-launch inside it. Down a street full of
kerbs that was the pogo: you never got a wheel down long enough to steer. A hard landing also scrubs a
little speed and compresses the suspension, which is what makes it read as a landing rather than the
car teleporting onto the road.

**And in the air there was no control at all.** The grip block only runs with the wheels down, so a car
that got flung kept whatever spin it left with. Now the spin bleeds, and after a quarter second off the
ground you can steer - a fifth of a radian over three quarters of a second, enough to straighten up for
the landing, not enough to fly it.

**Explosions.** The fireball was 6.5 m and gone in 1.15 s; it is 8.4 m for 1.5 s now, with more fire,
a proper smoke column after it and half again the shake. And a MINE - the one thing that detonates
directly under your car - was going off at scale 0.75, **smaller than an ordinary explosion**. It is
1.6 now.

**Two things this cost, both caught by checks rather than by me:**
1. `driver` in physics.js is not "the human": it is player, legend AND police, because they share the
   good handling model. Air steering went to all of them, and `legends.mjs` caught the LEGEND RACERS
   wobbling - the race check measures the rival's line, and it went from 6 m off centre to 11. Air
   steering is a player assist. Gated, and the gate is now its own assertion.
2. My first spin-damping assertion passed with the damping deleted. The threshold was .78 of the
   starting spin, and the game's OWN decay already takes 3 rad/s to 1.20 over that flight without any
   help; the damping takes it to 0.83. A bound has to sit between what the code does and what the
   absence of it does, or it measures nothing. This is the loose-threshold trap again.

Also learned: a single seeded race is chaotic. Sweeping the air authority gave deviations of 8, 14 and
11 for 0.35, 0.6 and 0.9 - not monotonic. Tuning a number like that until it goes green is fitting
noise. The real answer was that the feature was reaching cars it had no business reaching.

88 checks pass.

## Iteration 105 (Dec 22) - every action says how to do it
Robert: "we should also have like UI elements which tell you what you can do liek when you go up to a
car and it says 'Press A to steal' we should apply that to any action that can be done".

The floating prompt knew about exactly ONE thing: a car. But E on foot also takes you out of a
building, up or down a tower, and in through a door - all of them silent, so you had to already know
they were there. `actionHere()` now answers for all four, in the same order `act()` tries them, so the
prompt always names the thing the button will actually do: enter / steal the police car / ride / board
/ fly / go outside / take the lift / go up / go down / go inside.

**Controller buttons.** `actKey` and `fireKey` already named the right face button per pad brand
(PlayStation, Nintendo, Xbox). The camera and the new turbo had no label anywhere, so on a pad nothing
told you those buttons existed: `viewKey` and `boostKey` now match. And the turbo announces itself once
the first time you are driving with a full bar, because nothing else on screen would have told you a
brand new mechanic was there.

**The check caught three of my own mistakes, and the third is a repeat offender:**
1. Testing that a finder is MENTIONED is not testing that it feeds a prompt. `const out=null;void
   _exitNear` passed happily - the name was still in the file and the action was still silent. Each
   branch is now matched as call-then-return.
2. Same trap one level down: finding a door and never returning a prompt for it also passed.
3. **A fixed-size window over source ran off the end of the function.** `main.slice(at,at+340)` for
   `viewKey` reached into `boostKey`, which still had the pad check - so a pad-blind `viewKey` read as
   fine. This is the THIRD time this session: the radar block, and now this. Bound a slice at the
   thing's own end, never at a character count.

**Not seen on screen.** I could not get the floating label to appear in my harness - and nor could I
for the CAR case that already worked, which puts it on the harness (teleporting leaves the camera
mid-blend, and the walker's own collision undoes a teleport) rather than on the change. The data is
right: standing 0.7 m from a barn, `doorNear` returns it and `carNear` returns nothing.

89 checks pass.

## Iteration 106 (Dec 22) - cars that actually drown
Robert: "amke it so that cars actually have a dornwing animation like 'deep water' thing is not enough
on its own". He was right: a car went into deep water, slowed down, the words "Deep water!" appeared,
and then you were simply ejected. The car itself never moved.

Now it goes under. A sheet of water off the nose as it hits, then down nose-first over about two
seconds, bubbles coming up, and a dull slap and hiss to go with it. By the time you are ejected the
car is gone beneath the surface. A car that clips through water and makes it out comes back up.

**The thing that cost a round of looking at the game.** I first sank it by dropping the car's FLOOR to
-2.4, reasoning that the physics settles a car onto its floor. The numbers said it worked - `floor:
-2.4`, fully under - and the car sat on the surface exactly as before. The terrain follower clamps a
car's height at zero on every single frame (`a.z=Math.max(0,a.z-dG)`), so there is no way to push a car
below the ground through the physics at all. `sunk` is its own field, read by the renderer, and it
leaves the physics alone.

**And a smaller one in the same block.** The water test was `!a.z`. Once a car starts sinking its
height is no longer zero, so `!a.z` is false and the sinking would stop on its second frame. It is
`a.z<=.02`. Both of these are in the check.

Also learned: a drowned car is taken out of the world entirely, so it cannot be used to test the
resurface. That case needs a car that got out in time - which is the case that matters anyway, since a
car permanently buried to the windows is the bug you would actually see.

Mutation-tested four ways - never sink, renderer ignores it, back to `!a.z`, splash every frame - all
caught. Seen running: splash on entry, sunk 2.4 m, car gone from view.

90 checks pass.

## Iteration 107 (Dec 22) - four players on one couch
Robert: "also make the game be up to 4 players couch coop not just 2". Almost none of this needed new
ideas. What it needed was finding every place that had quietly written down **2**.

Three or four players get a quarter of the screen each. Three players take the top two and the bottom
left and the fourth quarter is simply not drawn - stretching one player across the bottom would give
them a different field of view from everyone else, which matters when you are racing each other to
things. Two players still split the long way, as before.

Players three and four play on gamepads: there is no room for a third and fourth set of keys on one
keyboard. A player with no pad plugged in sends nothing and stands still, which is better than
silently handing them somebody else's controls.

**The hard pairs, and how each one failed - they were all different:**
- `navs` was `[new Nav,new Nav]`. Player three's was undefined and the frame **threw on every tick**.
- The 2D scene had `cams=[{},{}]` and the 3D view had two `PerspectiveCamera`s. Three quarters stayed
  **black**.
- `cpuP2()` - the computer-buddy option - was `players.length>1`, so with four people it turned the
  split screen **off entirely** and everyone shared one view.
- `KEYMAP[i]` for player three is undefined: the first key read **throws**.
- `looks`, `previous`, `sprintOn`, `zoomed`, `prefs.zoom`, `seats`, and three `for(let i=0;i<2;i++)`
  HUD loops - these did not throw, they **silently gave two players the same state**, which is the
  worse kind.

Both renderers make a camera **on demand** now rather than holding a fixed set, because how many views
there are is decided in main.js and a fixed array can only ever fall behind it again.

**And one I did to myself.** I spliced `camFor` into the middle of the constructor, which closed it
early - `this.booms` and everything after it stopped being set up and the entire 3D view went black.
The check now asserts `this.booms` is still initialised before `camFor` appears, because "the
constructor still finishes" turns out to be a thing worth testing.

Mutation-tested six ways - all caught. Seen running: four quarters, four minimaps, four turbo bars,
four sat-navs, revive prompts across all of them, **zero errors in three seconds**.

91 checks pass.

## Iteration 108 (Dec 22) - the other two player counts still work
Four players touched the layout, the cameras, the HUD loops and seven per-player arrays, so solo and
two-player were checked in the running game rather than assumed:

- **Solo**: 1 player, full screen, one radar with the other three correctly hidden, **0 errors in 2.5 s**.
- **Two**: 2 players, split down the middle, two radars, the teammate rim marker and revive prompt both
  working, **0 errors in 2.5 s**.
- **Four**: four quarters, four of everything, **0 errors in 3 s**.

**And one thing I broke and would not have caught from the code.** Adding "3 players" and "4 players"
pushed the crew-choice row past the width of the garage panel, and a plain flex row does not give:
"Online" was cut off mid-word. The row wraps now and each button may shrink; checked at 820 px and at
375 px (a phone), five choices on one line, nothing clipped. `fourplayer.mjs` fails if the wrap is
removed, because the next person to add a sixth choice should not have to find this the way I did -
by looking at a screenshot and noticing a word ended in "Onli".

91 checks pass.

## Iteration 109 (Dec 22) - dolphins in The Sound
A census of all 59 zones put The Sound at the top: **357 chunks in a sweep of the map**, more than
Downtown, Old town and Sunset Strip together, and the only thing in it was water. You drive the coast
road beside it for minutes looking at flat blue.

Pods of three now, arcing across it. The thing that makes it read as a leap rather than a plank
skipping along is that each segment of the body reads the arc at its **own** point: the nose is already
rising while the tail is still down, and on the way back in the nose is under while the tail is still
up. A splash at both ends, or a dolphin blinks into existence and out again.

**Two lessons, one of them about my own tools.**

1. **`(sd*7 + k*5) % 5` is the same number for every k** - the k term is a multiple of the modulus and
   vanishes. So the whole pod swam nose to tail on one exact line, which reads as a mechanism rather
   than as animals. No check would have found it: three dolphins on one line is perfectly valid
   geometry. **Printing the boxes found it.** The check now measures the stagger *inside* a pod -
   across the whole chunk is not the measure, because two unstaggered pods still show two lines.
2. **My mutation harness lied to me twice.** `grep "AssertionError:"` does not match
   `AssertionError [ERR_ASSERTION]:`, so a caught mutation was reported as uncaught - and I "fixed"
   the check twice in response to a failure that was not happening. The second fix was a real
   improvement, the first was not. **A harness that reports "not caught" is a claim, and it needs
   checking like any other.**

Also worth recording: the other water checks sweep j from 0 upward, and The Sound lies SOUTH of the
start. The first run of this check found zero chunks of the biggest zone in the game, and would have
passed a version that drew nothing at all if the count assertion had not been there.

Mutation-tested five ways - flat body, never surface, no splash, pod back to one line, no water check -
all caught, baseline verified first. Measured across 31 sampled Sound chunks: a pod up in all 31, a
curved body in all 31, 1221 splashes, 1.2 m from the water to the top of a leap.

**Not photographed.** The numbers are thorough but I did not get a clean picture of one - on foot the
player fills the frame and the pods are out on the water.

92 checks pass.

## Iteration 110 (Dec 22) - a laptop is not a phone, and birds off the trees
**Robert's bug first.** "how come im playing on my laptop and yet the car still moves forward on its
own? i thought we said that was for mobile only". He was right, and the auto-throttle gate I added was
not the problem - the TOUCH TEST under it was:

    matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0

The second half is true on **any** laptop with a digitiser, and it was an OR, so one touchscreen was
enough to convince the game it was a phone: on-screen controls, auto-throttle and all.

A touch-FIRST device is the one whose PRIMARY pointer is coarse and where nothing can hover. A finger
cannot hover; a trackpad can. A touchscreen laptop reports fine+hover for its primary pointer even
though `maxTouchPoints` is 5. Both conditions now, not either. Checked in the browser both ways: a
phone emulation still reports touch (coarse, no hover, 5 points), and the laptop-with-touchscreen case
flips from true to false - which is exactly Robert's machine.

**And birds off the trees.** Nothing in this world reacted to YOU except traffic and people on the
pavement; you could drive through a forest at a hundred and it took no notice. Trees are in **25
zones**, so this is worth more than any single zone's life.

It is stateless, which is what makes it possible at all: a drawn feature is a pure function of the time
and the chunk, with nowhere to remember that a bird was startled. So alarm is read straight off the
DISTANCE - closer means higher - and driving at a stand of trees sends them up ahead of you. Measured:
7.0 m at 60 m away, 15.1 m when you are on top of them, 8.1 m of climb.

**Two things worth writing down:**
- The first version picked trees by ITEM index (`(k+n)%6`), and a stand of six pines among ten items
  can easily have no index that satisfies it: whole woods got no birds while dense chunks got plenty.
  Counting TREES fixes it. Found by printing the indices, not by reasoning.
- `s.sky` and `b.items` are not guaranteed: `progression.mjs` calls `eventArt` with neither, and a hard
  read threw. Every other feature in this file happens to run after them.

94 checks pass.

## Iteration 111 (Dec 22) - a version number, and trees are not poles
**A version by the logo**, because Robert reported a fix that was already pushed and neither of us
could tell whether he was running it. `tools/stamp.mjs` writes `city/version.js` before each commit;
it shows as `v2026-12-22.NNN` beside SMASHY CITY in the garage and the pause menu.

**And two faults of mine, from a screenshot of him buried under Cathedral Woods at night.**

1. **Headlights through foliage.** A 13 m pine's ITEM BOX is `0.65 x 0.65` - the trunk. The canopy you
   actually look at is modelled, not boxed. My glow occluder took the item at its word, so a headlight
   was only ever blocked by a 65 cm pole and shone straight through the leaves. Trees are widened to
   their canopy for the occluder now: that pine blocks 5.0 m instead of 0.65.
2. **Trees not going see-through.** My own guard. When I made the cut handle roofs I added
   `if(reach>.12)` for the top-down case - and a dense wood pushes the camera almost straight up, so
   `reach` is tiny and the cut **skipped itself entirely**. Looking down, the right answer is not "no
   cut": it is a plain cylinder round you, because every direction is equally in the way.

Both are the same mistake in different clothes: **trusting a number instead of asking what it
describes.** An item's box is for driving into things, not for what you can see.

Mutation-tested three ways, all caught. Measured with the real world: a 13 m pine, 0.65 m claimed,
5.0 m of light blocked.

**Also measured, not yet fixed** - the map. Panning it: the per-frame render averages **32 ms and peaks
at 126 ms**, and a rebuild of the built area costs **113 ms**. So both the frame cost and the rebuild
are real, and the "parts disappear" is the rebuild: the ground mesh only covers the built patch, and
panning past its edge shows nothing until the next rebuild snaps it in.

96 checks pass.

## Iteration 112 (Dec 22) - the turbo on its own button, and Robert's numbers
**Off the throttle.** Robert: "instead of making turbo button be the forward button, lets instead make
it the the 'b' button on controller or clicking and holding on computer". He is right - a boost you
cannot help triggering is not a boost, it is just the top speed.

Held CLICK on a computer, B / Circle / A on a pad. Click is the shoot button on foot, so it only means
turbo while you are DRIVING, and a held click no longer shoots from a car - one button cannot do two
things at once, and a turbo is a driving thing. Q still shoots from a car, and so does RB.

**His numbers.** Ten seconds of boost from full, twenty to earn it back. The gauge is drawn as what he
described - it reads `TURBO 10` and counts down one a second, so the bar and the clock are the same
thing. The drain being ten seconds is why: one second of holding it is one off the gauge.

Seen running: holding forward for 3.5 s left the gauge at 10 and boost at 0 - it really is off the
throttle - and then four seconds of held click took it 10 -> 6.0 at 91 mph with the flames out the
back. Mutation-tested five ways, all caught.

96 checks pass.

## Iteration 113 (Dec 22) - the map: two guesses, both wrong, and what the numbers actually said
Robert: the map is laggy to pan, and parts of it vanish and come back. I measured before touching it -
32 ms a frame, 126 ms peak, 113 ms per rebuild - and then got the diagnosis wrong twice.

**Guess 1: the markers.** Every frame the map threw away all its markers and built new ones - a new
Mesh AND a new MeshBasicMaterial per player and per pin, none ever disposed. That looked like the
cost. Pooled them, then measured the same way on both versions, on frames with no rebuild in them:

| | median | max |
|---|---|---|
| before (new meshes every frame) | 0.4 ms | 0.6 ms |
| after (pooled) | 0.3 ms | 1.2 ms |

**No difference.** A few dozen allocations a frame is nothing. The pooling stays, because creating a
material every frame and never disposing it is a genuine leak - but it is a leak fix, not a speed fix,
and saying otherwise would be inventing a result.

**Guess 2: a wider patch.** The ground mesh only covers the built patch, so panning past its edge
shows nothing until a rebuild catches up. Obvious answer: build more of it. Measured:

| | rebuild |
|---|---|
| patch 2.4x the camera distance | 113 ms |
| patch 3.6x | **615 ms** |

Five times worse - a freeze instead of a seam. Reverted.

**What the numbers actually say.** The frame cost is not the problem: a plain frame is 0.3 ms. The
whole of the lag and the whole of the vanishing are the same thing - the 113 ms rebuild, and the fact
that the edge of the patch is reachable before it happens. The answer is to make rebuilds cheaper or
incremental, not to make the patch bigger or the frame leaner. That is the next piece of work, and it
is a real one rather than a tweak.

Two guesses, two measurements, two reversals. The measurement cost far less than shipping either.

96 checks pass.

## Iteration 114 (Dec 22) - grass, flowers, ferns and fallen logs
Robert put two screenshots side by side - the city, and Cedar Pass - and the difference is not
artistic, it is structural. A city chunk is full of things each worth modelling: signs, stalls, parked
cars, markings, awnings. A rural chunk gets a 4x4 grid of trees with a third of them skipped, standing
on one flat green. **The trees were never the problem. What was missing is everything under them.**

`city/groundcover.js` grows it: clumps of grass in five greens, flowers in six colours, ferns with
fronds leaning out from a centre, fallen logs with moss along the top, half-sunk stones, and toadstools
in twos and threes. 414 pieces in a forest chunk, 224 of them standing over half a metre - anything
shorter than that disappears into the ground at driving speed.

**Drawn into the chunk's own mesh**, beside the roadside walls and the masonry, rather than added as
items: built once with the chunk, nothing per frame, and nothing added to `b.items` - which matters
because the birds walk that list every frame.

**What the zone grows follows the GROUND, not a list of zone names.** Sand grows scrub, snow grows
something greyer, dirt grows dry stalks, and grass grows either meadow flowers or - under trees - ferns
and logs and moss. One rule, every zone, which is the `no-hard-coding` habit paying off again.

**Measured before cranking it up**, and that is the whole reason it is this dense: a forest chunk ran
at 60 fps on 40k triangles and 70 draw calls, which is nothing. At 240 clumps a chunk it is 57k
triangles and **still 16.6 ms a frame**. The headroom was there; sparse scatter would have read as
litter rather than cover.

**A check caught my own lazy measure.** The first version asserted "at least five colours", which
passes even when every plant is painted identically - logs, moss, stone and toadstools are fixed
colours and nine of them survive. It counts the colours of the growing things now. Mutation-tested
five ways, all caught.

97 checks pass.

## Iteration 115 (Dec 22) - you can shoot upward now, and a shot looks like a shot
Robert: "no matter what i do i cant shoot the police helicopter right above me, im aiming my cross hair
right at it and yet the bullets dont go there."

**He could not, and no amount of aiming would ever have worked.** `aim` is a COMPASS DIRECTION and
nothing else. The camera's pitch - where the crosshair actually points - was worked out, drawn on
screen, and then **thrown away before the shot was fired**. Every bullet in the game left horizontally.
On top of that the shot only considered targets within 2.5 m of the shooter's own height, so a
helicopter at fourteen metres was not even a candidate to be hit.

Proved both ways in a live test rather than by reading the code: a flat shot at a helicopter 14 m
overhead leaves it on 100 hp; aimed at it (84 degrees up) it takes 12.6. A shot aimed at the sky no
longer hits a car at your feet, and walls are walked in 3D too, so aiming over a fence clears it
instead of stopping dead against it.

**And the look of it.** "it looks cheap cause its just a straight line coming out" - it was one thin
pale line, because the renderer read neither the colour nor the width of a tracer: a rifle shot, a
cannon round and a muzzle flash were drawn identically. Now a shot is a white core, a warm halo behind
it, a short fat muzzle flash at the barrel, sparks thrown out of the port and a wisp of smoke. The
renderer reads `col` and `wide`, with materials kept per colour rather than made per tracer.

**A mutation I could not catch, and what it taught me.** "An aircraft gets a bigger target box" at
2.6 m was barely wider than the 2.17 a helicopter's own width already gave it - deleting it changed
nothing measurable. A difference too small to measure is a difference too small to FEEL, so the
allowance is 4 m now: about five degrees of aim at thirty metres, which is what tracking a moving
helicopter by eye is actually worth. Then the mutation failed properly.

Mutation-tested six ways, all caught. 98 checks pass.

## Iteration 116 (Dec 22) - the map, properly this time
Two guesses failed in iteration 113. This one started from a profile instead, and the profile named the
culprit immediately: **the rebuild walks every chunk in the patch - 1,225 of them, holding some 25,000
items - and that is essentially the whole cost.**

|  | chunk lookups | generating | total |
|---|---|---|---|
| first build on opening the map | 1225 | 213.4 ms | **237.3 ms** |
| panning into ground nobody has seen | 1225 | 78.6 ms | **103.6 ms** |
| panning back over ground already seen | 1225 | 0.7 ms | **29.0 ms** |

Three fixes, each aimed at a line of that table:

1. **A block bank.** Each chunk's drawable blocks are worked out once and kept. A rebuild copies
   numbers instead of re-reading 25,000 items. (The drawn HEIGHT is deliberately not banked: it comes
   from the patch's own grid, which moves, so banking it would leave buildings floating after a pan.)
2. **A budget on making new ground.** A rebuild spends at most 6 ms generating chunks nobody has seen;
   past that it leaves the rest out, marks the patch `short`, and the next frame carries on. The far
   corner of the patch arrives a frame or two late, which nobody can see, instead of the whole map
   freezing, which everybody can.
3. **Warming.** A few chunks a frame are made in a ring just outside the patch - the ground you are
   about to pan onto - on a 3.5 ms budget, so a pan rarely meets raw ground at all.

**Result: a rebuild is a 23 ms median, 45 ms worst, down from 237 / 103.**

**And only then the vanishing.** The ground mesh ends at the patch, so panning past its edge showed
nothing. The fix was never a bigger patch - measured in 113, that made the rebuild **five times
worse**. The fix is a rebuild cheap enough to run SOONER: at .14 of the patch width instead of .22, the
new patch is in place long before the old edge comes into view. Seen: the map fills the panel to all
four edges while panning.

**A bug I made and caught by measuring.** My first version finished a `short` patch in the same frame
that had just rebuilt it - two builds and two repaints in one frame. Build time improved and *frame*
time got worse (median 86 ms, worst 264). It is an `else` now. The check fails if the two can ever run
together again.

What is left, honestly: a frame containing a rebuild still costs 60-110 ms, and most of that is now the
GPU upload of the new ground geometry and texture rather than anything on the CPU. Removing that needs
the patch split into tiles that are uploaded once each - a bigger piece of work, and worth doing next
if it still bothers him.

Mutation-tested six ways, all caught. 99 checks pass.

## Iteration 117 (Dec 22) - ramps that work from either end
Robert: "make all ramps go both ways, i dont like how one side is angled and the other side is flat".

He was describing a **wedge**, which is what it was: a slope up one face and a sheer wall on the other.
Hitting it from behind was running into a brick, and the code had to dress that up as a separate
"kerb flick" branch so you got *something* rather than a dead stop.

It is a **hump** now - rising from both ends to a ridge in the middle - so the model and the physics
share one rule instead of two: the surface is a tent, and you ride it whichever way you came. Chevrons
are painted on both approaches, because one side still looking like the back of a ramp would be half
the complaint. Measured: from the south 12.3 m/s of lift and 6.4 m up, from the north 12.8 m/s and
7.0 m - **within 4%**.

**The anti-pogo guard moved rather than disappeared.** The settle window used to live on the kerb-flick
branch; with that branch gone it now guards the one thing that can still fling you - the rising ground
under a ramp. Land on a ramp and you ride it, but it will not throw you again until you have landed
properly. `landing.mjs` caught me dropping it, which is exactly what it was written for.

Mutation-tested four ways, all caught. 100 checks pass.

## Iteration 118 (Dec 22) - the map is a discovered map now
Robert, after the last round: "the map issue is still happening ... if i drag the map to the right,
then the left part of the map beocmes invisible while it laods more chunsk to the right. the maps needs
to work like a real map where areas ive discorved in the map are always there ... the mapo should only
show you chunks you have actually driven through so there should be no lag when viewing the map sicne
it doesnt have to come up with naything new."

**He was right, and his design is better than the one that was there.** The old map built ONE patch
around wherever you were looking and rebuilt it as you panned - so panning generated world (the lag)
and threw the old patch away (the vanishing). Last round I made that rebuild five times faster, 237 ms
down to 23. **It never touched either cause.** A faster wrong design is still the wrong design, and he
had to tell me twice before I stopped tuning it.

Now:
- **The game remembers where it has been.** A set of chunk keys, grown as the crew drives, in a ring of
  2 chunks - you see further than the square you are standing on, and a map drawn from single squares
  would be a thread through the world rather than a region you explored.
- **The map is fixed tiles on a fixed grid**, 384 m square, each built once and KEPT. Panning builds
  nothing and discards nothing.
- **A tile is built only where the player has driven**, and ground inside a tile they have not reached
  is painted back out - so driving into one corner does not reveal 384 m you never saw. A tile is
  repainted when you explore more of it, and otherwise never.
- One tile of work a frame, and the map asks for another frame while any remains.

| | before | now |
|---|---|---|
| panning over explored ground | 60-110 ms a frame | **1.0 ms median, 1.5 ms worst, 0 tiles built** |
| making new ground visible | one 103-237 ms rebuild | one tile, 1.4-20.6 ms |
| the ground you panned away from | thrown away | kept |

**A bug the design itself revealed.** One tile a frame meant ONE TILE EVER: the map only redraws when
something marks it dirty, so it drew once, built a tile, and was never asked again. It asks for another
frame while work remains.

**And `tools/map3d.mjs` is deleted.** It held the moving-patch design in place - a generation budget, a
chunk warmer, a patch size, a rebuild threshold - and every one of those was a way of making a wrong
design cheaper. A check for a design that has been deleted is not a check. The two rules worth keeping
moved into `discovered.mjs`.

100 checks pass.

## Iteration 119 (Dec 22) - cubey explosions, tankers, and a helicopter you can see hitting
**The explosion was literally an orange circle.** Two spheres, a fixed yellow one inside a fixed orange
one, growing and fading TOGETHER. However large you draw that, it is one circle - and from a camera
that never changes angle, a sphere IS a circle. Robert said so twice, and the second time named the
fix: "it should be a real 3d cubey explosion".

So the fireball is made of the same stuff as the rest of the world: **64 tumbling boxes at scale 1**,
in five cohorts - a white-hot heart that goes first, yellow fire, orange thrown furthest, a dull red
edge, and smoke that outlives all of it. Cohorts rather than one fading colour, because a particle
keeps the colour it was born with and the eye reads the overlapping lifetimes as fire cooling. A
sphere is kept for exactly two things: the white flash (a sixth of a second; light has no corners) and
the shockwave ring along the ground, which is what gives the thing a scale.

**Explosions happen now.** Only mines and aircraft ever exploded; a wrecked car just sat there smoking.
Wreck one and it catches, then goes up about a second later - you see it crumple, THEN it goes, because
instantly reads as the explosion being the crash rather than its consequence.

**The tanker.** 8.2 m, slow, soft, and carrying several tonnes of fuel: shoot it twice or ram it over
13 m/s and it goes at nearly three times a car's blast. Under that it springs a leak, which is the
warning. It is in ordinary traffic, not the rare pool - the point is meeting one on a street you are
already driving down. With it: a Viscount and a Sprint GT, the two kinds of expensive.

**And the helicopter, where the cause was not what it looked like.** "i see no visual indication on the
helicopter that its been hit" - the damage was landing fine. The SPARKS were the problem: `spray` takes
a height and the hit code never passed one, so every hit threw its sparks at **ground level**. Shooting
a helicopter put sparks on the road forty feet beneath it. Now: sparks at the hit, more and brighter
for an aircraft, smoke from two-thirds health that thickens as it drops, fire near the end, and a fall
that SINKS and winds up its spin rather than dropping like a stone - then a 2.1x blast where it lands.

**Three checks caught me**, all of them rules worth having: every car must be in the garage
(`progression`), every car must have a tyre profile (`oversteer`), and the garage cap. I checked why
the cap was 40 before raising it - the list's only other use is the "owned / total" counter, so it is
a guard against thoughtless growth rather than a format limit, and raising it with that noted is
honest where raising it silently would not be.

Mutation-tested seven ways, all caught. 101 checks pass.

## Iteration 120 (Dec 22) - the city is the world now, and what that cost
Stage A of PLAN-CITY-FIRST.md. Measured before and after, over 30,276 chunks:

| | before | after |
|---|---|---|
| cities | 28% | **55.1%** |
| countryside | 45% | 31.2% |
| water | 27% | 13.7% |

All 73 zones still appear. Three changes did it, and the measurement named each one:
- **Open ocean was one region in THREE**, and a region is 18x18 chunks: a third of the world was sea,
  more than every city district put together. One in eleven now.
- **A distant region was city 2 times in 9.** Sixteen in twenty-three now - every other biome keeps a
  share, so each still turns up about one region in twenty-three. Often enough to meet, rare enough to
  be a change.
- **Inside a CITY region only 41% of chunks were urban.** A third of the rotation was countryside, and
  a dry lake bed in the middle of a city never made sense: three in four are the airport now.

**And then the fallout, which is the part worth writing down.** A world change of this size breaks
things that quietly depended on the old shape, and telling a real break from a sampling artefact took
the whole iteration:

- **Eight checks swept a fixed window** and found fewer of their subject. Each was verified first -
  every zone they scan still occurs in quantity - then the instrument was widened with every threshold
  untouched.
- **A blanket substitution was a mistake.** Widening every narrow sweep at once also widened
  `hills.mjs`, whose window SIZE is part of its assertion (12 bridge spans, which became 36). Reverted.
  A find-and-replace across checks is not a safe operation.
- **Glasswater Falls broke, and the fix was not the one I reached for.** Thinning the ocean left the
  waterfall ending 16 m above the road. Which ocean frequencies broke it was chaotic - 1-in-5 and
  1-in-11 did, 1-in-3, 4, 6 and 7 did not - so choosing one that passed would have been fitting noise.
  The real fault was the landmark only READING the ground under it. `terrain.js` guarantees its foot
  now, which is what let the ocean number be chosen for the world rather than for the landmark.
- **The bay spacing went back.** Moving the bay from every ninth column to every seventeenth put a
  cliff under the Snowcap Divide road - its steepest grade went from 0.24 to 4.0. Bisecting the four
  changes found it. It was the smallest by value and the only one coupled to a hand-placed route.
  Reverting it also **improved** the composition, which is a useful reminder that the levers interact.
- **Two checks were too brittle to survive honest change**: the road camber read the first three roads
  it found (now a convex hillside, which a two-sided average cannot cancel - it reads the typical road
  across all of them now), and the canopy check took the first tree it stumbled on (a 5 m sapling
  instead of a 50 m pine - it takes the tallest now, which is also the worst case for what it tests).
- **One real find.** Lupine Valley plants 11.5 trees a chunk and was missing from the distant-horizon
  table entirely, so it read as bare ground until you arrived. Found only because the sweep widened.

**Also fixed, from Robert**: "i still cant shoot down a plan even in version 218". He meant the police
helicopter, and the aim was no longer the problem - **a shot reached 34 metres**. The helicopter's own
gun reaches 115. It could shoot him from more than three times the distance he could shoot back. Air
range is 110 m now, chosen against its gun so you can fight back at roughly the range you are being
shot at while it keeps the edge; ground range is untouched at 34 m, since every fight on foot is
balanced around it. An aircraft is also sized by its LENGTH now - a plane's width is 1.9 m, which is
its fuselage, not its wingspan.

102 checks pass.

## Iteration 121 (Dec 23) - pavements you could actually walk down
Robert: "also make all sidealks be 2 car widths wide. with oen grass/tree section that is one car
length wide".

**What was there**, measured per chunk side: asphalt to 6.6 m, a 0.25 m kerb stone, a footway from
6.85 to 9 - **2.15 m, almost exactly ONE car width** - and then the block. There was no planting strip
at all; the row of street trees stood at 9-10 m, which is to say on the ground BEYOND the pavement,
because there was no verge for them to stand in.

**What it is now**, every number from TERRAIN so the paint, the things standing on it and the checks
read one source:

| | |
|---|---|
| 0.00 - 6.60 | carriageway |
| 6.60 - 6.85 | kerb stone |
| 6.85 - 11.13 | **footway, 4.28 m = 2 car widths** (a car is 2.14 wide) |
| 11.13 - 13.73 | **planted verge, 2.6 m**, with the street trees moved into it |
| 13.73 - | the block |

The footway got slab courses across it as well as along it - at twice the width, one line of seams read
as planks rather than paving.

**The verge is 2.6 m and not the 4.49 m car length that was asked for, and that is a real shortfall
rather than something to bury.** A 48 m block with a road down all four edges cannot carry 8.77 m of
footway and verge on EVERY side and still hold buildings: it leaves 16.8 m of interior, and the 2x2
grid of 12 m shops needs 25. The footway is the thing you walk and look along, so it got its full two
car widths; the verge got what was left once the buildings had somewhere to stand. **The buildings
shrank to suit - 12 m to 8.5 - rather than the pavement being quietly trimmed to clear them.** The
honest fix for the rest is a bigger city block, which is its own job.

**Where the time actually went.** Changing the street section moved every block in the city, and six
checks fell over - each one a thing that had quietly copied a number out of the old layout:

- **The city lost every courtyard, playground, patio and parking court.** `civicPlan` looked for an
  empty building pad "more than 7 m from the middle of the block", and 7 was a copy of the old column
  offset. The columns moved out, the test matched nothing, and all four kinds of court silently stopped
  existing. Nothing crashed. It now asks the block where its columns are.
- **`civic.js` looked for the street-facing shop with `o.y-b.y<=17`.** Same fault, same cause: the
  near row moved past 17 and every storefront in the game lost its clerk.
- **The gap between the two building columns had to be MEASURED, not derived.** An aligned chunk
  projects its items onto a curved street grid, and the projection SQUEEZES as well as shifts - over
  60 seeds the worst case eats 2.65 m. The first two attempts (1.34 m, then 2.6 m) both put a shop
  corner through its neighbour's wall by about 2 cm: invisible in a screenshot, obvious when you drive
  into it. At 3.6 m the worst projected gap is 0.85 m and nothing is under 0.4. The courtyard's garden
  beds had the identical problem at a smaller scale and got the identical treatment.
- **The alley landmark could not move with the rest.** It keeps a walkable gap down its middle that
  `metro.mjs` pins, so its 2x2 clears the footway and goes no further in.
- **One latent bug came out of hiding.** A lay-by's telescope chose its spot BEFORE the lay-by was
  laid, so `clear()` never tested it against the lay-by itself. Every candidate spot overlaps the
  hardstanding across the road's width, so only the gap ALONG it ever kept them apart - and no lay-by
  had happened to land where the first candidate was inside it, until the trees moved. The hardstanding
  goes down first now and the telescope is tested against it like anything else.

**The new check, `tools/footway.mjs`**, holds three things: the footway is two car widths measured
against the car rather than against a number typed into the check; the verge is actually planted, with
street trees standing IN it; and nothing solid stands on the footway or in the verge except the street
furniture that belongs there. Four mutations, all caught - and the fourth only after the check was
widened to guard the verge as well as the pavement, because deleting the building clamp put buildings
in the planting strip without touching the pavement.

**A gap the check names rather than hides**: 393 of 455 city chunks are ALIGNED, and this check holds
only the 62 that are not. ~~An aligned chunk projects its items onto a curved grid while ground.js
paints the street section as straight rings, so the painted kerb and the lamp post standing on it are
in two different coordinate systems, and items land up to ~4.6 m from where the paint says the kerb
is.~~ **That was wrong - see iteration 122.** scene.js bends the ground texture too; the 4.6 m was the
projection itself, which the paint follows. The check skips aligned chunks for a duller reason: it
measures against the chunk's straight edges, and in an aligned chunk the paint and the furniture have
both moved off those edges together.

103 checks pass. Looked at in the running game at a plain Downtown block: wide footway with pedestrians
on it, lamp and hydrant standing on it, palms in the strip behind, then the shop fronts.

## Iteration 122 (Dec 23) - the paint follows the street exactly now
Robert: "fix the aligned chunk mismatch so paint and furniture line up".

**First, a correction, because I got the diagnosis wrong last iteration and wrote it into three places.**
I said the ground was painted as straight rings while items were projected onto a curve, and that the
two disagreed by up to 4.6 m. That was wrong, and reading `scene.js` before writing it would have
caught it: **the ground texture is bent too.** scene.js paints the straight tile into a source canvas
and then redraws it through the same projection, one triangle at a time, into a cached `bent` tile. The
4.6 m I measured was the projection itself - which the paint follows - not a gap between them. The
claim is struck out above and in `tools/footway.mjs`.

**The real fault was smaller, and exactly locatable.** The bent tile was built on **8 m** triangles,
with the inside of each triangle filled by an affine map between its three projected corners. But the
displacement field is sampled on a **4 m** lattice (`alignment.js`, now `CELL`) and interpolated
linearly between those nodes, and items are projected off that lattice point by point. An 8 m triangle
therefore spans two lattice cells and straightens the kink between them: **the paint cut the corner
that the street actually turns.** Measured over 131 aligned chunks, worst gap **0.20 m** - the kerb
line not quite under the lamp post, worst exactly where a street bends most, which is why it showed up
as "the city looks slightly off on a bending road".

Painting at the lattice's own spacing does not merely reduce the error, it **removes** it: an affine
map across one lattice cell reproduces a piecewise-linear field exactly. Measured worst gap over the
same 120 chunks, on streets that bend up to 5.2 m: **0.000 m**.

**What it costs.** 72 triangles a tile become 288. Timed in the browser, isolated: a tile build goes
from **0.10 ms to 0.34 ms**, cached per block. Invisible in the frame - over 650 frames of hopping
across fresh city, both builds give a 16.7 ms median and an 18.7 ms worst. A first run on the old build
showed a 52 ms spike, and re-running it on fresh ground showed the same 18.7 as the new one, so that
was startup, not the triangulation. Two runs that agree can agree on the same mistake; one run that
disagrees with itself is just noise.

**The check caught me doing the thing the project keeps warning about.** `tools/bentpaint.mjs` first
measured my own copy of scene.js's triangulation - and putting `8` back in the painter still passed,
because the check never read the painter. It reads it now: it finds the bent-tile loop by matching the
loop itself rather than by line number, and requires the step to be the imported lattice constant
rather than any number typed in. Four mutations - painter back to 8 m, painter at twice the spacing,
spacing typed in instead of imported, lattice constant wrong - all caught. Before the fix, only the
last one was.

104 checks pass. Looked at in the running game on the bendiest aligned chunk in the world (Downtown,
5.2 m of bend): kerb, crossing and planting strip all run true against the furniture, and the finer
triangles leave no seams.

## Iteration 123 (Dec 23) - a dust cloud you can actually see
Robert: "when youre driing off road like in the grass or smthn we should have like a dirt cloud visual
effect".

There WAS one, which is why it had to be measured instead of assumed: a single puff off each rear
wheel, the same size at 7 m/s and at 30, and the PLAYER'S alone - every other car got one weak puff
from its middle, so a cruiser coming through a field behind you threw nothing. A plume has three parts
and only the first was there: grit off the tyre, the body that billows up behind the car, and what
hangs in the air after you have gone. All three scale with speed now, and every car near enough to see
throws them.

**Four things went wrong on the way, and three of them would have shipped silently.**

1. **I built a firehose.** The first version threw 385 puffs a second into a pool of 240 that is shared
   with sparks, smoke and explosions, and the oldest is dropped first - so the 2.7 s cloud it claimed
   to leave behind actually vanished in half a second, and a gunfight in a field would have had nothing
   left to draw with. A plume reads from SIZE, not from count. The emission rates are a budget now, and
   the check does that arithmetic.
2. **The dust was invisible, and every number still passed.** Grass threw `#759447`, which IS grass
   green: a car tearing across a green field made a green cloud over it. Measuring 22 live particles
   behind the car told me nothing at all - only the screenshot did. What a wheel throws up is the soil
   UNDER the surface, not the colour the surface is painted. Every loose surface was recoloured, and
   the check now compares each one against the ground colours ground.js actually paints, so it cannot
   drift back. Snow is excluded on purpose and says why: snow spray on snow is white on white, and it
   reads by the shading on the boxes rather than by hue.
3. **I tuned the rate against a cadence the game does not use.** game.js runs the whole wheel-effects
   loop on its own `interval` of 0.05 s, not every frame. My rig called wheelSpray 60 times and called
   it a second, so every rate was wrong by exactly three and the plume came out a third of its intended
   density - which is what the screenshot kept showing while the numbers said it was fine. The cadence
   is `FX_TICK` now, exported beside `FX_POOL`, and the check reads it instead of assuming 60.
4. **The browser was running code that was not on disk.** `python3 -m http.server` sends no cache
   headers, so a `?cb=` on the page URL busts the PAGE and not the ES modules it imports. The game came
   up stuck on a syntax error about an export that had been on disk for an hour. Worse, it means an
   earlier screenshot may have been of code that was not the code I had written. `tools/serve.py`
   serves `no-store` now. **A verification you cannot trust is worse than none**, and this one nearly
   cost two of them.

`tools/dustplume.mjs` holds it: the three layers checked band by band (a plume missing a whole layer
still has a big particle and a long-lived one somewhere, which is how the first version of the check
passed with two of the three deleted), the scaling with speed, the pool budget, the colour contrast,
and that traffic throws less than you do. Seven mutations, all caught - three of them only after the
check was rewritten to look at the bands rather than at maxima.

105 checks pass. Looked at in the game on open grass at 52 mph: a tan plume stretching back across the
field behind the car, 56 live particles.

## Iteration 124 (Dec 23) - running people over
Robert, twice: "ALSO YOU SHOULD BE ABLE TO RUN OVER NPC'S AND WILDLIFE AND SEE THEM FALL OVER/RAG
DOLL", and then plainly, "im running over npcs and police with my car but they do not fall over or
ragdoll".

**He was right about the crowds and I was wrong about the police**, and I said so with the wrong
confidence first: I told him nothing in the game had a knock-down at all. Foot officers have had one
for a long time - `foot.js` sets `down=6` when a car hits them and `third.js` lays them flat. What
could never be touched is the pavement CROWDS, and they are most of what you drive past.

The reason is architectural rather than a missing feature: **the crowds are drawn, not simulated.**
There is no entity to knock over - only an index `n` and a position handed to the renderer each frame.
A car passed straight through them while they politely dodged, because dodging is all the state there
was (`reactions.js` keeps a small `frights` map keyed by that index).

So a knock-down is kept the same way: a `struck` record keyed by the same index, holding when the
figure was hit, which way the car was going, and which side of the bonnet caught them. The renderer
topples the figure out of it - the whole body pivots about its feet, so height becomes distance ALONG
the ground in the direction it was thrown, which at tilt zero is exactly the old upright line and at
tilt PI/2 is lying flat pointing down the road. It slews as it goes, hops off the bonnet in proportion
to the speed, slides to a stop, and gets up after four seconds so a street you drove down once is not
strewn with bodies for the rest of the run. Same rule as the top of that file - **local visual state
only**, nothing moving a car or consuming the world's RNG, so the second viewport in split screen
recomputes the same fall rather than disagreeing with the first.

A hit needs 7 m/s behind it. Below that a car NUDGES somebody, and a street where everyone falls over
when a taxi rolls past looks broken rather than dangerous.

**Three of the seven mutations only failed after the check was fixed**, and each was a familiar shape:
- **The speed floor was untested.** The check used a 3 m/s car - but `prepare()` only counts a car as
  a threat above 6 m/s, so at 3 the car was not in the list and the floor was never consulted. It
  needed a car at 6.6: a threat, but under the floor.
- **Only one of the two releases was tested.** A figure still on screen releases itself next time it
  is drawn. A figure hit and then never drawn again - you drove on, the chunk left the view - is only
  released by the sweep in `prepare()`, and without it the map grows for the whole run.
- **The check never read the renderer.** `const hit=false` in streets.js passed everything. It reads
  person() now and requires it to ask for the knock-down, to use the tilt, and to apply where the body
  was thrown - the same fault, and the same fix, as `bentpaint.mjs` two iterations ago.

106 checks pass. In the running game, driving along a Downtown pavement at 20 m/s knocks down four
people in a pass, and the screenshot catches one pitched over beside the car.

**Not done, and still owed**: wildlife, and motorcycle riders being ejected. The riders are drawn as
part of the bike rather than as figures, so they need their own handling.

## Iteration 125 (Dec 23) - the rest of what was owed: riders and wildlife
Finishing the two things iteration 124 left: "CRASHING INTO SOMEBODY ON A MOTORCYLE SHOULD CAUSE THEM
TO GET EJECTED OFF THE HIKE AND RAG DOLL", and wildlife.

**The rider.** A traffic rider is not a body in the world - it is three boxes (jacket, helmet, visor)
drawn WITH the bike in `models.js moto`. So there is nothing to throw, and what gets recorded is
simply that the rider has LEFT: `game.js damage` sets `a.ejected` with when, how hard, and which way
they spin, and the model draws them leaving. In the bike's own frame forward is +y, so they go over
the bars, arc up, come down ahead of the bike and land flat - the boxes swap their long axis as they
hit, which is a ragdoll in a game made of cubes. They come off at 11 m/s of impact, well below the
speed that wrecks the bike: **you part company with a motorcycle long before it is finished.**

**Wildlife.** The animals had exactly the problem the pavement crowds had - drawn from the clock and
the chunk index every frame, with no entity to knock over - so they borrow the crowds' answer. The new
`knocked()` in happenings.js returns a replacement for `s.box` that pivots every box of ONE animal
about its feet, so a species gets this by naming itself and passing its own ground height. No geometry
per species, and the check refuses the helper if it mentions a species by name: a general rule, not a
deer rule (`no-hard-coding`). Deer and sheep are wired up; the other species still stand, and the
check says which are wired rather than implying all of them are.

**The register caught me.** `tools/drawn.mjs` failed the moment `knocked` drew its first box: every
per-frame drawing function has to be listed with what it draws, because that register is how the next
agent finds a feature they would otherwise have to go looking for. That is the repo's own rule working
exactly as intended, on me.

Five more mutations, all caught - deer unhittable, sheep unhittable, the helper ignoring the tilt
while naming a species, the rider bar raised to a speed nothing reaches, and the bike drawing its
rider seated regardless.

106 checks pass. In the running game: ramming a traffic motorcycle at 38 m/s ejects the rider at full
force, and holding the pose 0.3 s into the arc shows them thrown clear ahead of the bike.

## Iteration 126 (Dec 23) - police roadblocks
Robert: "make sure we have police bacracades too where like 3-4 cop cars park in a way to try and
block a road."

There was already a `gate()` - two wooden rails thrown across the road ahead - but a pair of rails is
a hazard, not a roadblock. What makes one read as POLICE is the shape: **three patrol cars stopped
nose-out across the carriageway**, angled rather than square on, near enough touching to be a wall,
with a fourth sitting behind the line. They go in 118 m ahead, which at 30 m/s is about four seconds -
a decision rather than an ambush. Above four stars it is mostly these instead of the rails.

They are **real police units with the brakes on**, not scenery: you can shunt one aside, wreck it, or
take the gap - and once you are through they are already police cars sitting on the road behind you,
which is the whole reason for making them cars instead of rails. They hold position until you are
among them or 26 seconds pass, then they are ordinary units again.

**It did not work at all, and said nothing about it.** `roadblock()` returned false every single time,
with no error and no cars placed. Two separate faults, both found by measuring instead of reading:

1. **The cars rejected each other.** Placing one put it in `g.cars`, and the next car - 3.15 m away -
   was inside the 4.4 m "is something already here" test. So the block never reached three and
   silently gave up, every time. Only the cars that were ALREADY on the road count as being in the
   way; a roadblock is allowed to be made of cars standing close together.
2. **And the spacing would not have survived anyway.** A patrol car angled 0.45 rad sweeps
   2.14*cos + 4.49*sin = **3.96 m** of the road's width. At 4.3 m apart that is 0.42 m of clearance,
   and the first thing to touch them shoves them apart - which is exactly what the live game showed:
   a block measured 22 m across after a few seconds when it was laid out 8.6 m wide. At 4.9 m there is
   0.94 m between them, three span 13.8 m of a 13.2 m road, and a FOURTH across would span 18.6 - two
   cars parked on the pavement either side, which is a car park and not a roadblock. The fourth goes
   behind the line, where the second rank belongs.

Finding fault 1 took replicating the builder's guards in the live page and watching them all pass
while the real function still returned false. The guards were fine; the loop was eating itself.

`tools/roadblock.mjs` reads the spacing and angle out of the builder rather than repeating them, and
holds: the cars clear each other but not by so much you can drive between them; three span the road
without parking on the pavement; a fourth goes behind rather than on the kerb; they are police units,
turned to face the way you are coming, held on the brake, and released by BOTH how close you are and a
timeout - `if(false) delete a.blocking` reads the same as the real thing to a check that only looks
for the text, so the release condition itself is inspected.

Seven mutations, all caught, two of them only after the check was tightened.

107 checks pass. In the game: built on the first attempt, three cars, 8.3 m across, 60 m ahead.

## Iteration 127 (Dec 23) - mines: three you can take, and a flip that lands right
Robert: "make it so that when you drive over a mine, your car can sometimes flip in the air but it
almost always lands back on its wheels. a car with full healht can survive 3 mines".

**The damage was arithmetic he could feel without being able to see it.** Every explosion in the game
took 60 off a car at its centre - and a mine is the one explosion you are *guaranteed* to be at the
dead centre of, because you drove over it, so the distance falloff that softens every other blast does
nothing for you. A mine took exactly half your car and two of them killed you. `boom()` takes its
damage as an argument now, so each kind of explosion says what it does instead of all of them sharing
one number, and a mine says 31. Three leave you on **7 health**; four do not leave you. Verified
against the live game by firing the real call four times: 100, 69, 38, 7, 0.

**The flip turned out to be free**, which was the nice part. The game already knew how to roll a car
and land it right: a COMMITTED roll (`dynamics.js ride`) turns a whole 2*PI over a set time, so
wherever it starts it finishes upright. "Almost always lands back on its wheels" is not luck and not a
righting force - **it is a roll that is a whole number of turns.** A mine throws the car into one
about a third of the time, and one flip in nine is given a half-turn instead, which comes down on the
roof. That is the "almost", and it is the only part of this that needed new code: `turns` on the roll,
and the car knowing it has landed wrong.

`tools/mines.mjs` reads the blast formula out of air.js rather than repeating it, so changing the
formula breaks the check instead of sliding past it; it refuses a fixed per-blast number outright. The
roll assertions RUN `ride` rather than reading it - a whole turn must end within a thousandth of a
radian of upright and must not flip the car, and a half-turn must do neither. Seven mutations, all
caught, including the two that matter most: a mine back at 60, and every flip being a whole turn so
that "almost always" quietly means "always".

Also fixed on the way: `tools/landing.mjs` matched the mine's blast scale with a regex that assumed
`boom()` ended there, and broke the moment it took another argument. Its bar is untouched; it just
stops assuming the argument is last.

108 checks pass.

## Iteration 128 (Dec 23) - Q takes a screenshot, and a check that the game still parses
Robert: "make it so that pressing q copies a screenshot fo the game at that moment to your clipboard,
pauses the game, and shows you a preview".

All three, and the interesting parts were not the ones I expected.

**The view is not one canvas.** It is a stack: the 2D city, the WebGL city over it, the screen effects
over that, a colour grade and a veil (plain tinted divs, not canvases), and the night lights added on
top. A screenshot has to composite them in that order or it is a picture of one layer.

**But the timing mattered more than the compositing.** A WebGL canvas created without
`preserveDrawingBuffer` - which this one is, because preserving it costs frames - is **blank the
moment its frame is over**. Read it from a keypress handler and you get the 2D city with a hole
punched where the 3D was. So Q only raises a flag, and the capture happens at the end of the very next
completed draw. Verified rather than assumed: the preview has **zero transparent pixels**.

**Q was already the shoot key.** `fire:['KeyQ','KeyJ']`. Robert asked for Q, so Q it is, and shooting
keeps J and the mouse rather than losing anything. The on-screen hints changed with it.

**And then Q did nothing at all**, because unbinding it from KEYMAP was only half the job: `KeyQ` was
also in the list of gameplay keys that are swallowed by an early return before any single-press
handler sees them. A key has to come out of both.

### The check this needed, which is not about screenshots
**A syntax error reached the browser twice in one session and the suite was green both times.** The
first was a stray `export` left by a careless replace. The second looked harmless - a `//` comment
added INSIDE an array literal, which ate the rest of the line, closing brace and all:

    fire:['KeyJ']   // (Q takes a screenshot),sprint:['ShiftLeft']},

Both times the game came up as a blank page with a spinner, and both times the only way I found out
was looking at it. Nothing headless could catch them: the browser-only modules (main.js, third.js,
scene.js, streets.js) touch `window` at import time, so no check could ever import them, and nothing
was reading them at all.

`tools/parses.mjs` compiles **every** module in city/ plus the entry points - parsing only, evaluating
nothing - so the browser-only files are covered exactly like the rest. `node --check` was tried first
and is not good enough: it exits 0 on some ESM syntax errors in a .js file, because without
`"type":"module"` it decides what it is looking at by trial. A real module parse needs a flag the
suite does not pass, so the check spawns one child that has it. All three real bugs are caught,
including one planted in third.js, which no other check in the repo can see.

109 checks pass. In the game: Q pauses, previews the full layered view, and says "Copied to your
clipboard".

## Iteration 129 (Dec 23) - helicopter missiles
Robert: "if you are piloting a helicopter, then you should be able to main and shoot missles".

**What was there was worse than nothing being there.** Flying DID have a weapon - `guns()` in air.js,
two tracers firing in turn - but the loop that looks for something to hit skips anything that is not
`air` or `ufo`. So from a gunship you could shoot down a police helicopter and do **nothing whatever
to the city underneath you**. The fire key worked; it just could not touch the world.

A helicopter fires missiles now, and they borrow the tank shell's flight (chaos.js) rather than growing
a second physics: a thing with a velocity that falls and goes off against the first car, wall or patch
of ground it meets. What makes them missiles rather than faster bullets is the rest of it - alternating
pods so the airframe rocks between them, a trail the whole way down, a blast half again as big, and a
fall at a quarter of a shell's rate, because one fired from 25 m up with a shell's arc plants itself in
the road well short of whatever you aimed at. A plane keeps the guns: it is going too fast for a weapon
you have to aim and wait for.

**And then they hung in the air and never came down.** `chaos()` is skipped entirely in Cruise mode -
which is what **Free roam** is called inside the game - so everything stepped in there simply stops
existing in that mode. That was invisible while the only thing in flight was a tank's shell, because
Free roam has no tanks either. It is not acceptable once the PLAYER fires something: a weapon you fire
yourself cannot depend on whether the mode spawns tanks. Everything in flight is stepped by its own
`flying()` from game.js now, every mode - and the check refuses both the gate coming back AND `chaos()`
stepping them a second time, which would make everything in flight move at double speed in the modes
where both run.

This is also the explanation for something from two iterations ago that I let go: the mines I injected
by hand in Free roam never detonated, and I moved on and verified the damage another way. Same cause.

Five mutations, all caught, including the mode gate.

110 checks pass. In the game: a helicopter at 30 m firing a salvo, three missiles in the air at once
with 197 trail particles behind them, each descending and going off on what it hits.

## Iteration 130 (Dec 23) - the aliens
Robert: "the aliens need an overhaul".

**What was there was scenery with a beam.** A saucer hovered over you, lifted a car now and then, and
fired a green LINE at the nearest POLICE car. Read that back: everything it did, it did to somebody
else. You could park underneath it and watch.

**Now it shoots at you.** Not a hitscan line either - green plasma, lobbed on an arc, slow enough
(38 m/s) to see coming and drive out from under. It is the only weapon in the game you **out-drive
rather than out-run**, which is a different thing to ask of a car, and the reason for making it slow.
It leads where you are going rather than where you were, so holding a straight line is not an answer.
The police are still fair game - it shoots whatever is nearest, and you first when you are in range -
so the street does not become entirely about you.

**It rides the same flight as everything else.** A tank's shell, a helicopter's missile and a saucer's
plasma are now one `flying()` list with three sets of numbers, not three systems. Each falls at its
own rate because each is thrown differently: a tank lobs, a gunship fires flat from above, and a
saucer drops its bolt on an arc worked out at launch.

**And it burns the wrong colour.** An alien blast is the SAME explosion through the same code with a
green palette - white-green heart, bright green fire, deep green edge - while the smoke, the debris
and the shockwave stay as they were, because what it throws up off the road is still road. "Not ours"
reads before you have worked out what hit you.

**One mutation slipped and the fix is worth remembering**: the check looked for the saucer *working
out* where the player is, which a mutation that computed `prey` and then shot the police anyway passed
cleanly. Computing something proves nothing. It reads the target expression itself now, and requires
the player to come BEFORE the police in it - `const t=cop||prey` is caught too.

Five mutations caught, plus the one that needed the check tightened.

Three existing checks needed updating, none weakened: the fireball's colours moved into a table so the
alien palette can go through the same four cohorts, and two checks had the colours as literals in
their regexes. One of them - `explosions.mjs` - would otherwise have read "1 cohort" and failed
honestly, which is the check working.

111 checks pass. In the game at six stars: a green fireball on the road with green debris, dark smoke
above it, and the saucer still overhead.

## Iteration 131 (Dec 23) - why the trees never went transparent
Robert, twice: "the trees dont go fully transparent so i cant see myself or the surrounding cops", and
before that "we are still having that gltich where the player is using the chase camera and they drive
into the forrest and the car cannot be seen because the trees are blocking it".

**I "fixed" this twice without ever finding it.** Both earlier fixes were real changes to real code,
and both were completely useless:
- widening how much of a tree counts as an obstacle (trunk to canopy),
- giving the shader more to work with.

Neither could have helped, because of one line in the occluder scan:

    if(r[0]<=r[1]){found.add(k);return true}

**The scan returned on the first box the ray met.** `found` never held more than one thing, however
many were in the way and however many slots were waiting for them. Drive into a wood and one trunk
faded while the canopy over you - a dozen more boxes on the same line - stayed solid. Which looks
precisely like the fade not working at all, which is what he reported, twice.

Measured in the running game: `uOccN` read **1 at 31 of 36 positions in a redwood stand, and never
more**. After the fix it reaches 2 and above. That measurement takes a minute and would have found
this the first time; instead I twice changed something adjacent, looked at a screenshot that happened
to have the car in a gap, and called it done. **A screenshot of a case that was never broken is not a
verification.**

Two more things were wrong behind it, both found only because I went looking properly:
- **A second hard-coded 4.** `keep()` kept four occluders however many were found - independent of the
  four in the shader, so fixing one did nothing. Both read one constant now.
- **The fade was 58%**, which leaves 42% of every trunk on screen. That is a tree you can see
  perfectly well. It is 90% now: enough to know a tree is there, little enough to see through it.

Also corrected: my first attempt at reproducing this was wrong too. I cycled to view 4 and found the
bonnet filling half the screen - but view 4 is "Behind", and seeing your own bonnet is what that
camera is for. The complaint is about seeing YOURSELF, which is the Chase view.

`tools/seethrough.mjs` holds the scan gathering rather than returning, one constant for how many fade,
the shader testing exactly as many slots as are filled, and a fade deep enough to see through.
Five mutations, all caught - including the original one-line bug.

112 checks pass. In Redwood Hollow: the car plainly visible under the canopy.

## Iteration 132 (Dec 23) - why a building's roof stayed solid while its walls faded
Robert, with a screenshot of a helipad seen through see-through walls: "Why is the roof of the
building not transparent here?"

**I measured before touching anything, and the measurement killed my first explanation.** I had
assumed the roof sat outside the box being faded. It does not: the renderer had already found the
roof deck AND already had it inside a faded box - two occluders, one spanning 59.9-60.5 m, the deck
at 60.5. The fade was being asked for. Something was refusing it.

That something is one guard in the shader, with its reason written beside it:

    if(uOccN>.5 && uLift<1.)      // the ground shares this shader and must never be holed under a building

A building's **walls** are world items (uLift -0.4), so they fade. A **roof deck is a `span`**, drawn
with the GROUND'S material (uLift 2.5) - so this guard skipped the fade for it outright. Walls
see-through, roof solid, every time. The guard's reasoning is sound and still holds; its reach was
too wide. **A roof sixty metres up is not the ground.**

Ground-type surfaces now fade too, but only where they are ABOVE you. The road under your car never
is; a deck over your head always is. Checked both ways: the helipad stipples through and you can see
the helicopter underneath it, and standing on the ground beside that tower the only occluder box runs
y 8.7-68.7 with the "above you" line at 15.3 - so road at y~0 **cannot** satisfy either arm. The
stippled patch on the road in that screenshot is the building's shadow, not this.

Two mutations caught: the roof excluded again, and the ground holed under the car.

### Two things about running the checks, both my own mess
- **I stacked three suite runs.** Each new one competed with the last, and one "took twenty minutes".
- **Killing them left zombies.** `pkill -f suite.sh` kills the shell, not its node children: wildlife
  .mjs was still grinding 21 minutes later and there were two kestrel.mjs. Every later run fought
  them. Kill the children, not the runner.
- And a diagnostic that lied: I timed each check with `timeout 60 ...` and got ten instant failures.
  macOS has no `timeout`, so every one was `command not found`. I nearly reported a crisis that did
  not exist. The thing that caught it was reading the actual error text instead of exit codes.

**The real number, measured alone on a quiet machine: `wildlife.mjs` takes 283 s and `kestrel.mjs` 83.**
The suite runs in parallel, so its floor is the slowest check - about five minutes. That is the honest
cost and it is worth attacking: a suite people will not wait for is a suite that stops being run. Not
yet known whether this session made wildlife slow (it exercises the animal path, where the knock-down
call was added) or whether it always was. That is the next measurement, and it needs a quiet machine.

112 checks pass.

## Iteration 133 (Dec 23) - a retraction, and what measuring on a busy machine is worth
I told Robert the wildlife check had got 61% slower because of the knock-down call I added to the
animal path: 93 s without it, 150 s with it. **I was wrong, and the evidence could never have
supported the claim.**

What happened next is the useful part. I "fixed" the allocation it seemed to be doing and measured
140 s - barely better. I tried a second version that does strictly less work and measured **175 s -
worse**. So I ran the SAME code three times:

    129 s   124 s   112 s

**A 15% spread between identical runs**, on a machine also running a dev server and a browser. My
93-against-150 was one sample against one sample across that noise. It is not a measurement, it is
two draws from the same hat, and the "61% regression" was never there to find.

That is the third form of the same error in one day, and worth writing down together:
- a screenshot of a case that was never broken, accepted as proof a fix worked (the trees),
- `timeout 60 ...` on macOS, where there is no `timeout`: ten checks reported instant failure that
  was really `command not found`,
- and single-run timings treated as measurements.

All three are the same mistake: **one observation, of a thing that varies, believed.** The repo
already says "two fill runs that agree can agree on the same mistake". The other half belongs beside
it: one run that disagrees with another is usually telling you about the machine, not the code.

The two changes made while chasing this are kept, because they are right on their own terms and not
because they are faster - which is not known:
- `plain` is built once per chunk draw rather than once per animal per frame,
- and "is any car near enough to run something over?" is answered once per chunk (`s.hitNear`)
  instead of once per animal, which is the same answer computed a hundred times fewer.

**What a real answer needs**, and is now its own task rather than a tail on a feature: the browser and
dev server shut down, five runs each way, medians compared. Until then the honest statement is that
the cost of the knock-down call in the animal path is unknown.

112 checks pass.

## Iteration 134 (Dec 23) - there was nobody in any building
Robert: "also make the city building interiors more detailed and true to life... thats lazy game desing
we cant have that... the details are where this game really shines".

**Every interior in the game contained zero people.** Not sparse - none. Every office floor, every
lobby, every shop back room: furniture in an empty room. You could walk up forty storeys of a working
skyscraper at midday and meet nobody. That reads like a showroom, not a building, and it is exactly
the gap he meant.

There are people in them now. A lobby has a receptionist actually behind the reception desk and three
people crossing the floor; an office floor has workers at most desks - **not all**, because a floor
with every seat filled looks as staged as an empty one, and `hash(id+level+desk)` decides which, so
the same desk has the same person every time you come back up.

Two things worth keeping about how it is built:
- **No new model and no new renderer.** Interior furniture is already generic `parts` boxes
  (`ifurn`), so a seated worker is six of them and a standing one is seven. Nothing else had to learn
  what a person is.
- **The same palettes as the street.** Shirt and skin come from the tables `streets.js person` uses,
  so the people indoors look like the people outside rather than like a different game.

Measured in the LIVE game, not headlessly: a Downtown skyscraper's lobby holds 4 people and floor 2
holds 6, read back out of the running game's own interior record.

**What I did not manage: a clean photograph of one.** I got inside the lobby and saw the room, but the
on-foot camera sits 3.3 m behind your shoulder and the character fills a third of the frame; placing
the walker by raw coordinates put me outside the building instead, because an interior lives 300 m
below ground and needs its z as well. So this is verified by data and by standing in the room, not by
a picture of a worker at a desk. Worth a better way in for the next agent: `g.place(w,rec,point)` does
work - it is finding a spot with a view that is awkward.

112 checks pass.

## Iteration 135 (Dec 23) - a check for the people, and the survey that showed how little I had fixed
`tools/interiors.mjs` holds the thing that is easy to lose and hard to notice going - that the rooms
are PEOPLED - and the two judgements behind it, because both would read as bugs if they drifted:
a floor where every desk is taken looks as staged as an empty one, and the same desk must hold the
same person each time you come back, or a building reshuffles itself every time you take the lift.

Four mutations caught: office floors empty again, an unstaffed lobby, every desk taken, and a floor
that reshuffles on a second visit.

**One slipped first time and the reason is worth keeping.** I counted "chairs" as any two-part piece
of furniture, which quietly swept up the lamps and the pot plants - so "every desk taken" measured 8
of 10 and passed. A desk is a TABLE: a top and four legs. Counting the thing you mean beats counting
the thing that happens to have the right shape.

**And then a survey that put the last iteration in its place.** Every interior kind, built and counted:

| kind | people |
|---|---|
| tower | 4 |
| shop, diner, saloon | 0 |
| office, police, hospital | 0 |
| home, barn, haunted, tomb | 0 |

**I had fixed one of eleven.** The skyscraper has people in it; every other interior in the game is
still furniture in an empty room - a shop with no shopkeeper, a diner with nobody behind the counter,
a police station with no officers. The tomb and the haunted house should stay empty, which is the
point of them. The other eight exist *because* people are in them.

That is the next edit, and it is driven by the table rather than by which rooms felt bare to me. The
pieces already exist: `seated` and `standing` work anywhere, so staffing a shop is placing one behind
the counter, not writing anything new.

Also recorded, because it cost real time: the interior camera. `g.place(w,rec,{x,y})` is the way in
and it sets z ITSELF - relative to the interior floor, which is 0. Setting z by hand to the absolute
world height (around -363) puts you adrift of the room and the fog washes the whole frame out. That
is what the hazy office screenshot is; the renderer is fine.

113 checks pass.

## Iteration 136 (Dec 23) - the other eight rooms
The survey one iteration ago found the tower peopled and ten other interior kinds with nobody at all.
Eight of those exist BECAUSE people are in them. They are staffed now:

| kind | people |
|---|---|
| police | 5 |
| tower | 4 |
| office, hospital | 3 |
| saloon | 2 |
| shop, diner, home, barn | 1 |
| **tomb, haunted** | **0** - correctly: being empty is the point of them |

A shopkeeper behind the till, a cook behind the diner counter and somebody eating, a barkeep and a
drinker, an officer at the front desk with most of the squad room worked at, a nurse at hospital
reception with somebody waiting and a patient in one of the beds that were already there. All of it
from the two figures the tower needed - `seated` and `standing` - so eight rooms cost no new geometry.

**The survey corrected me about my own edit, again.** I added a worker to what I was sure was the
office branch; the table came back with the HOME and the BARN peopled and the office still empty. I
had read the wrong `}else if`. Without the survey I would have reported the office as staffed, and
been wrong in writing. That is twice in two iterations that counting the result caught a mistake that
reading the code did not.

The check now holds the whole table rather than the tower alone, including that the tomb and the
haunted house STAY empty - otherwise these rooms go quiet again one refactor later and nothing
notices. Two more mutations caught: a shop losing its shopkeeper, a hospital emptied.

**One loose end, stated rather than buried**: the diner took one figure where I placed two, and I do
not know which branch swallowed the second. The room is not wrong - there is somebody behind the
counter - but "I don't know why" is where the next bug lives, and it is the first thing to pull next.

113 checks pass.

## Iteration 137 (Dec 23) - the loose end was the instrument, again
Last iteration left one thing unexplained and said so: the diner took one figure where two were
placed. The diner was fine. **The survey - and then the CHECK - were labelling rooms by a rule the
game does not use.**

`build()` does not trust the type table. An item carrying a `shop` has its kind recomputed:

    o.shop ? (['food','coffee'].includes(o.shop.kind) ? 'diner' : 'shop') : ENTER[o.type]

So a `diner` ITEM whose shop sells anything but food or coffee is built as a **shop**. I was looking
at a shop, calling it a diner, and counting its one shopkeeper. By the rule the game actually uses,
the diner has 2, exactly as placed.

**The check had inherited the same mislabelling and passed anyway**, which is worse than failing: it
was making confident assertions about rooms it had misnamed, so "a diner has people in it" was never
tested at all. It reads the computed kind now.

**And the claim was proved rather than repeated.** I said twice that the old check could not have
caught an emptied diner. Rather than say it a third time: old lookup restored, diner emptied, run -
**it passes**. The blindness is real and now demonstrated. (Had it caught the mutation, my whole
explanation would have been wrong, which is the point of checking.)

Two more mutations against the fixed check: diner emptied, saloon emptied - both caught.

**Three times in one day the instrument was the fault**: a `timeout` that did not exist, single-run
timings across a 15% noise floor, and now a survey keyed to the wrong rule. All three looked like
findings about the game. The rule worth keeping: *a measurement that agrees with you is not evidence
until you have checked it is measuring what you named.*

113 checks pass.

## Iteration 138 (Dec 23) - the cliff roads: measured, misdiagnosed once, found
Robert, with a screenshot: "also fix this gltich where roads can generate in wierd slopes like this".

**Measured first, and it is systemic.** Walking every road in a 46x46 sweep - 2116 chunks:

    643 stretches steeper than 18%.  Worst: a 930% grade in Twin Forks.

930% is a 9:1 wall. A motorway tops out near 6%; the steepest street anyone actually drives is about
31%. So this is not a near-miss, it is roads painted up cliff faces.

**My first fix was wrong and I shipped nothing.** I assumed the road simply draped over the raw land,
and wrote 42 lines to GRADE it - pulling the corridor toward the straight line between its two
junctions, the way a real road is cut and filled. Re-measured: **643 stretches, same 930% worst.**
Identical. Reverted it rather than keep a no-op that adds a cache and forty lines.

**Two instrument doubts on the way, both checked rather than assumed.** First I suspected my ruler was
walking the straight chunk edge while the road is BENT in aligned chunks - a real worry, and today's
recurring fault. Re-measured in logical space, projecting each step to where the road really is: same
numbers. So the ruler was right this time, which is worth knowing.

**What it actually is.** Sampling the worst spot by hand:

    y= 4   h 26.70
    y= 6   h 32.41
    y=10   h 56.72
    y=14   h 84.52
    y=16   h 93.72   <- and dead level from here on

The land climbs 67 m in twelve, then stops flat. That is a **mesa** - a flat-topped butte whose
vertical sides are deliberate - with a road grid line running up its face. And mesas (and the
mountains) are applied AFTER the base shape in `height()`, which is exactly why grading the base shape
could not touch them.

So the fix is not "smooth the terrain". It is one of: keep these features off the road lines, or cut a
pass through them where a road must cross - and it belongs where the feature is applied, not where
the land is shaped. That is the next tick, now that it is aimed at the right code.

113 checks pass (nothing shipped this iteration but the finding).

### Iteration 138b - three wrong guesses, and the fact that ends them
Carrying on from the cliff roads. I guessed the cause three times and was wrong three times. Each
guess was plausible and each died to one cheap measurement, so here are the measurements rather than
another story.

**Verified, at the worst spot (1632, 0..24), zone Twin Forks, biome candy:**

| | |
|---|---|
| on the road? | `roadDistance` = **0.00** at every sample - these points are the road, not a hillside beside it |
| the climb | ground 26.6 -> 38.1 -> 93.7 over 16 m |
| **the base land under it** | **`under()` = 17.9 -> 17.7 -> 17.5 -> 17.2. Flat.** |
| a mesa? | no - mesas only exist for `abs(x)<288`, and this is x=1632 |
| a hill (`hillOf`)? | no - `hillAt(413,34,0)` returns none |
| a mountain (`massif`)? | no - none over that chunk |

**So the land is flat and something downstream of `under()` raises the road 67 m.** That is why my
40-line grading of the base shape changed nothing: it graded a surface that was already level.

Caveat worth keeping, because it is the next thing to rule out: `ground()` reaches `height()` through
`logical()` and the warped `grid()`, so `under(x,y)` and `ground(x,y)` are not the same point in an
aligned chunk. The flatness above may be real, or may be me comparing two different places - and that
is exactly the instrument error that has caught me three times today. **Settle that first**: sample
`under()` at the LOGICAL coordinates `ground()` actually used, and only then go looking for the
feature that lifts it.

What this iteration is worth: the search space went from "the terrain is steep somewhere" to a single
verified contradiction with four candidate causes eliminated by name. Nothing shipped, and nothing
claimed that was not measured.

### Iteration 139 - the instrument doubt settled, and the lift pinned to one function
Picking up the caveat left last time: was `under()` being compared against `ground()` at the same
point? **Settled - yes.** At (1632, y) the logical and world coordinates are identical (no lattice
warp in that chunk), so the comparison was sound.

With that cleared, the numbers pin the lift to a single stage:

| y | `under()` | `height()` | `ground()` |
|---|---|---|---|
| 0 | 17.9 | 26.6 | 26.6 |
| 8 | 17.7 | 38.1 | 38.1 |
| 16 | 17.5 | **93.7** | 93.7 |
| 24 | 17.2 | **93.7** | 93.7 |

`ground()` **is** `height()` to the decimal, so nothing is added by the grid or the warp. The entire
67 m appears **inside `height()`**, between its call to the base land and its return.

And every named branch in there tests FALSE at this point:

    soundChunk(34,0)      false
    heights.inside(34,0)  false
    Glasswater            needs -330 < x < -250, this is x=1632
    y 820-864 / 1920-2112 / 3050+   none match y=0..24
    massif(413,34,0)      none
    hillOf via hillAt     none
    gorge                 subtracts, cannot add 76

**So there is a branch in `height()` I have not read yet.** That is the whole remaining search: the
function is longer than the window I looked at, and the answer is in the part past it. Not guessing a
fourth time - the next step is to read `height()` end to end and find which line owns x=1632.

Four guesses have died to measurement now (draped land, mesa, hill, mountain). The cost of each was
one cheap probe; the cost of shipping any of them would have been a fix that did nothing, which is
exactly what the first one was before it was reverted.

### Iteration 140 - found, by reading the function end to end
The branch I had not read owns it. `height()` spans lines 160-213; the window I had been looking at
stopped around 180. Line 204:

    if(x>864&&x<2592&&Math.abs(y)<288) return divideHeight(seed,x,y,h)

x=1632, y=0..24 is inside that. **It is the Snowcap Divide.** Five of the eight worst spots in the
whole world are in its region; the other three are elsewhere and still to be identified.

So the cliff roads are the Divide's own relief, and the north-south grid roads crossing it climb its
flanks at up to 930%. Which also explains why nothing I tried earlier could touch them: every one of
those attempts worked on the base land or its overrides, and this branch **returns before any of that
matters** - `divideHeight` replaces the height outright.

Worth noting against the session's own history: `tools/divide.mjs` already guards the Divide's OWN
road, and earlier today it caught a bay-spacing change that put a cliff under it (steepest grade 0.24
-> 4.0). It never covered the grid roads that CROSS the Divide, which is exactly where this lives. A
check that guards one road through a mountain does not guard the mountain.

**Five guesses died to measurement before one read of the whole function found it.** The lesson is not
"measure more" - the measurements were right every time and eliminated four causes by name. It is that
measurement narrows and reading identifies, and I kept reaching for another probe when the honest next
step was to read the function to its end.

Next: decide between cutting passes where grid roads cross the Divide, or grading those crossings -
in `divideHeight`, which is where the height is actually decided.

### Iteration 141 - CORRECTION: the headline number was wrong, and so was the culprit
**Retracting two iterations of my own reporting.** I said "643 road stretches steeper than 18%, worst
a 930% grade", twice, and then "it is the Snowcap Divide". Both are wrong.

Before touching `divideHeight` I checked one last thing - whether a road is actually THERE:

    (1632, 0)  surface = grass
    (1632, 8)  surface = grass
    (1632,16)  surface = grass
    (1632,24)  surface = grass

**Grass.** No road at all. My sweep walked every chunk edge assuming a road on each, and inside the
Divide - and other special regions - there is none. I was measuring mountainsides and calling them
roads. A mountain being steep is not a defect; it is a mountain.

Re-measured with `world.surface()` gating every sample:

| | before (wrong) | properly measured |
|---|---|---|
| road points | assumed | **80,110 real ones** |
| steeper than 18% | 643 | **1000** |
| worst | 930% "Twin Forks" | **526% in Canyon** |

So **the defect is real** - 1000 stretches, 1.2% of all road, and 526% is still a 5:1 wall - but it
lives in the canyon, not the Divide, and the number was larger than I said, not smaller. Everything I
wrote about `divideHeight` being the cause stands retracted; the Divide branch is simply where the
*terrain* at my bogus sample points came from.

**This is the sixth instrument error in one day, and the worst, because it propagated.** The others
were caught within a tick. This one survived three iterations, shaped five hypotheses, and got
reported to Robert twice as fact. The one question that killed it - "is there actually a road here?" -
is the first thing I should have asked of a tool whose entire job is to measure roads.

**The rule, stated so the next agent does not rediscover it**: an instrument that *assumes* where its
subject is will confidently measure something else. Gate on the thing itself - ask the world what is
at that point - never on where you believe it should be.

Next, now aimed correctly: the canyon's road grades, in canyon.js.

### Iteration 142 - a real one, verified: roads fall into the canyon
Applying the rule from the correction immediately - gate on the thing itself - the canyon's worst spot
holds up. Walking the road at x=2112 by hand, surface checked at every step:

    y=1640  road  h=  3.1
    y=1642  road  h= -7.4
    y=1644  road  h=-17.9      <- 21 m down in 4 m
    y=1648  road  h=-18.6      <- and on along the gorge floor
    y=1658  road  h=-17.1      <- climbing out the far side

It is `road` the whole way. **The road does not climb a cliff - it falls off one**, drops 21 m into
the gorge, runs along the bottom and climbs out. A canyon is being cut straight through a road with
no bridge, no ramp and no barrier.

That is a genuine defect, it is driveable-into, and it is exactly the kind of thing Robert's original
screenshot was about. Unlike the five hypotheses before it, every step of this one was checked against
`world.surface()` rather than assumed.

The fix is one of three, and the choice is a design call rather than a bug fix:
- **bridge it** - the canyon already has bridges elsewhere, and a road meeting a gorge is what a
  bridge is for,
- **ramp it** - cut a graded descent so the road genuinely drops into the canyon and back out,
- **stop it at the rim** - a dead end with a barrier, which is honest but makes the grid a maze.

Bridging is almost certainly right: it keeps the grid intact, it is what the canyon does elsewhere,
and a gorge you drive over is better scenery than one you fall into. That is the next tick.

113 checks pass. Nothing shipped this iteration but a correction and a verified target.

### Iteration 143 - the canyon crossing is MISSING ITS BRIDGE
Checked the obvious trap first, having been caught by it six times: a bridge is a DECK, an object
above the ground, so `ground()` under one reads the gorge floor and a sweep would call that a road
falling into a hole. If a bridge were there, my finding would be another instrument error.

It is not there.

    canyon.crossings() for this area  ->  bridges belong at x = 2064 and x = 2112
    x=2112 is a declared crossing     ->  true
    decks/spans within  6 m of (2112,1644)  ->  0
    decks/spans within 15 m                 ->  0
    decks/spans within 40 m                 ->  0
    what IS there: guard, linepole, boulder, sandfence, markerpost

**The canyon declares a bridge at x=2112 and no bridge exists.** The road runs to the rim complete
with its guard rails and marker posts - the furniture of a road that is meant to carry on - and then
drops 21 m into the gorge, runs along the floor, and climbs out the far side.

So this is not a terrain-shaping problem at all, which is what I spent five hypotheses assuming. It is
a missing object: `crossings()` says where the bridges go and something in `canyonIn()` is not placing
this one. That is a narrow, findable bug.

Next: why `canyonIn` places no deck for a declared crossing - and whether 2064 is missing too, or only
this one.

The trap avoided this time is worth naming: **before calling a measured hole a bug, check whether
something is meant to be standing over it.**

### Iteration 144 - RETRACTION: the bridge is there. So is the road. There is no canyon defect.
One tick ago I wrote the rule "before calling a measured hole a bug, check whether something is meant
to be standing over it" - and then checked it wrongly and reported a missing bridge. Building the
chunks directly instead of querying the streaming cache:

    chunk 43,34:  span at (2112,1652)  deck height a0 = 3.5
    chunk 43,34:  arch at (2112,1652)

**The bridge exists, at the exact crossing, at deck height 3.5 m** - which is the rim height (3.1-3.6)
I had measured. The road crosses the gorge on it. The -18.6 m I found is the gorge FLOOR, 21 m below
the deck, exactly as designed.

Why I missed it twice:
- the bridge is owned by the **neighbouring chunk** (`canyonIn` places it from the street's west side),
  so querying the chunk containing the drop finds nothing;
- and when I streamed the neighbour to fix that, the world's bounded cache **evicted** the chunk I was
  inspecting, so `near()` returned 0 objects - which I could have read as "even the guard rails are
  gone" and did not.

**So there is no canyon defect, and by extension no demonstrated steep-road defect anywhere.** The
1000 "stretches steeper than 18%" are overwhelmingly terrain under bridges and decks: `ground()` does
not know a deck is above it, and a sweep that reads `ground()` will keep finding cliffs under every
bridge in the world.

**Honest tally for this thread: seven instrument errors, zero real bugs found.** Every candidate
dissolved on inspection. The terrain is not broken; my ruler was, in seven different ways.

**What a correct instrument needs** - written down so the next attempt starts here rather than
repeating this:
1. gate on `world.surface()` being road (done - iteration 141),
2. **and subtract decks**: `deckFloor()` from roads.js gives the surface a car actually drives on.
   Measure THAT, never `ground()`,
3. build chunks with `generate()` rather than `near()`, which is at the mercy of cache eviction,
4. and remember a feature can be owned by a neighbouring chunk.

Robert's original screenshot may still show something real. I have not found it, and I am no longer
going to claim I have.

### Iteration 145 - a ruler that works, and a candidate that is not yet a claim
Built the instrument with all four corrections (gate on surface, subtract decks, `generate()` not
`near()`, gather spans from the eight neighbours). Over the canyon area:

| | before | deck-aware |
|---|---|---|
| road points | - | 6,990 |
| steeper than 18% | hundreds | **6** |

**Subtracting decks removed ~99% of them.** That settles it: the "1000 steep stretches" were bridges,
and every number I reported before this was measuring the gorge under them.

**The six survivors are worth a look, and one is interesting.** Walking the worst by hand at x=1968:

    y=1930  road  ground  2.8            <- approaching the gorge
    y=1932  road  ground  2.8   DECK 6.2  <- the bridge begins
    y=1940  road  ground -18.4  DECK 6.2  <- gorge floor far below

The deck is at **6.2** and the road leading onto it is at **2.8**: a **3.4 m step up onto the
bridge**. `deckFloor` lets a car climb onto a deck only within `step=.7`, so on the face of it a car
cannot get onto this bridge at all - it would meet the end of the deck like a wall.

Why it could happen: `canyonIn` sets the deck height from `ground()` at the span's two ENDS, which sit
out where the rim is higher, while the road arrives lower.

**This is a candidate, not a finding.** Seven instrument errors in one thread have earned that
caution. What would make it real: drive at it in the running game and see whether the car mounts the
bridge or stops dead. That is the next tick, and it is a test the game itself answers rather than one
I can reason my way to.

### Iteration 146 - driven at it: the car does not get on the bridge
The test the game answers. Car lined up south of the crossing at x=1968, full throttle, running start:

    y=1914  z=0.2  v=24
    y=1919  z=3.9  v=15     <- launches off the rim
    y=1923  z=4.9  v=15     <- airborne, near deck height
    y=1929  z=0.3  v=7
    y=1932  z=0.0  v=8      <- where the DECK is (6.2 m). onDeck = false
    y=1943  z=0.0  v=12     <- still not on it

**`a.deck` is false for the whole run.** The car never mounts the bridge. It launches off the rim,
comes down past it, and carries on at the height of whatever floor is under it - and the ground
through there is the gorge floor at -18 m.

So the candidate survives its first real test: **a car driving the road at this crossing does not end
up on the bridge.** That matches the 3.4 m step measured between the approach (2.8) and the deck
(6.2), and `deckFloor`'s 0.7 m limit for climbing onto a deck.

**Caveat held open, because it is the difference between a finding and an eighth error**: `a.z` is
height above the car's current floor, so `z=0` means "on its floor", not "at sea level". It is
consistent with the car being on the gorge floor, but it does not prove it on its own. The clean way
to settle it is the car's absolute world height, or simply looking at it - which is the next step and
is cheap.

What is already solid regardless: `onDeck` false across the whole crossing is measured, not inferred,
and a bridge nobody can drive onto is a bridge that is not doing its job.

### Iteration 147 - parking the cliff-road thread, honestly
The absolute-height probe failed too: `a.floor` reads 0 at every point, so `floor + z` is 0 everywhere
and tells me nothing. Teleporting the car without letting the physics settle does not give a usable
height.

**Calling it here.** This thread has run about fifteen iterations and shipped nothing. What it
produced:

**Solid, measured, reusable:**
- A working deck-aware instrument (`slope4` pattern): gate on `world.surface()`, subtract decks with
  `deckAt`, build chunks with `generate()`, gather spans from the eight neighbours. It cuts the
  canyon's "steep road" count from hundreds to six.
- **`a.deck` is false across the whole crossing** while driving it at speed. That is measured in the
  running game and it is the one fact here I would defend.
- Seven instrument errors catalogued with what each one taught, in the entries above.

**Not established:** that this is a defect a player would ever meet. The car behaved oddly at the
crossing - it launched off the rim rather than stopping dead - which is not what "a 3.4 m wall" would
look like. I do not know what it is, and three more probes have each cost a tick.

**For whoever picks this up**: the cheap decisive test is to LOOK at it - put the camera on the
crossing and see whether the bridge deck sits above the road or at it. Every numerical probe I tried
measured something relative to something else. A screenshot does not have that problem. I should have
done that five iterations ago instead of reaching for another number.

Moving on to work that ships. The queue still holds: boats with real wave physics, police spawning
ahead of you, and the "Press Y to interact" prompt positioned over its target.

### Iteration 148 - starting the police measurement, and the setup note that cost two attempts
Measuring Robert's "police almost only ever come at you from behind" before changing anything.

**Two failed setups, recorded so the next attempt skips them:**
1. Reusing the game state left over from the bridge tests - no police, because the run had ended.
2. A clean run - still no police, because **the default mode is Free roam, which has none by design**
   ("Explore without police"). `g.level` is pinned to 0 for it at construction, and setting `g.heat`
   does not raise it.

**To measure police behaviour the run must be started in Classic mode.** That is the whole note, and
it would have saved two attempts.

The measurement itself is ready and is the right shape: drive under heat, and every tenth frame
classify each cop within 140 m as ahead or behind by the sign of its offset along the player's
heading. If Robert is right, the "ahead" share will be near zero.

Worth stating: the source already spawns police ahead - `traffic.js` puts the first seven attempts
within +-0.9 rad of the player's heading. So if they still arrive from behind, the cause is not where
they SPAWN but what they do next: a cop met head-on turns and follows, and from then on it is behind
you forever. That is a hypothesis, and this time it gets measured before anything is changed.

### Iteration 149 - the police measurement runs, but n=1
Classic mode set from the `#mode` select before starting (the note from last time worked - `mode:
Classic, level: 1`), drove under pursuit for 900 frames, classified every cop within 160 m as ahead or
behind by the sign of its offset along the heading, and recorded where each was the FIRST time it was
seen - which is what "they come at you from behind" is really about.

    level 1   cops seen: 1   samples: 90   ahead share: 1.00   first appearance: ahead

**One cop. The number is 1.00 and it means nothing.** At one star the game sends a single car, so
ninety samples of the same vehicle is one observation repeated ninety times - the same mistake as the
single-run timings earlier today, wearing a different hat.

**What the next attempt needs**: heat held at 3-4 stars so several units are out at once, and a long
enough drive that cops arrive, are lost, and are replaced. The classification code itself is right and
worth keeping - in particular `firstSeen`, which answers the real question (where does a cop first
appear) rather than the easier one (where are cops now, which is dominated by whichever one has been
following longest).

Honest note on the session: the last several iterations have been diagnosis without delivery. The
instrument lessons are real and written down, but Robert asked for a more detailed world and has had
none from me for a while. Next tick: take the police measurement properly if it is quick, and
otherwise go and build something that ships.

### Iteration 150 - the police measurement will not be forced, and I said I would stop
Held `g.level` at 4 for 1500 frames. Still **one** police car, exactly as at level 1.

So the spawner does not take orders from `g.level` alone: `traffic.spawn` also wants an `active`
pursuit, its own `spawn` timer, a unit budget and `used` accounting. Forcing the number that gates
the DIFFICULTY does not manufacture the STATE. Another instrument that does not measure what its
name suggests.

**Stopping here, as promised last tick.** What the next attempt needs is a genuine chase - earn the
stars by driving badly rather than by setting a variable - and the classification code is already
written and correct, including `firstSeen`, which asks where a cop FIRST appears rather than where
cops are now.

### Where this session stands
Shipped and checked: wider pavements with a planted verge, the paint following the bent street
exactly, off-road dust that reads as dust, people knocked down by cars, riders ejected from
motorcycles, police roadblocks, mines you can survive three of, Q for a screenshot, helicopter
missiles, aliens that shoot at YOU, trees and roofs that go see-through properly, and people in every
building that should have them. 113 checks, all passing.

Not shipped: the cliff-road thread (fifteen iterations, seven instrument errors, no demonstrated
defect) and the police question (three setups, no usable sample).

The honest lesson of the back half of this session is one line, and it is already in the entries
above: **an instrument that assumes where its subject is, or that forces a number instead of the
state behind it, will confidently measure something else.** Six of the seven errors were that.

### Iteration 151 - the interact prompt is already built
Went to build Robert's "the thing saying 'Y use' should be positioned on top of the thing youre
interacting with and it should say smthn like 'Press Y to interact'" - and found it already done,
earlier in this same session:

- `actionHere(g,q)` (main.js) returns the TARGET's x, y and z - a car, a door, a lift, a stairwell,
  the way out - with the right verb for each: enter, ride, board, fly, go inside, take the lift.
- the prompt is projected to that point with `third.project(i,a.x,a.y,a.z)` and reads
  `Press <kbd>E</kbd> to enter`, kept inside the player's own view when the target is near a screen
  edge.

So the queue item is closed. **Worth more than the feature: I nearly rebuilt something that already
existed.** Checking the source before writing cost one grep; rebuilding it would have cost an
iteration and produced a second, competing prompt.

Not yet confirmed by eye: pressing E in the browser did not put the player on foot within the wait I
gave it, so the prompt stayed hidden and I have the code's word rather than a picture. That is the one
thing left - stand next to a car on foot and look at where the prompt sits.

### Iteration 152 - the prompt confirmed from the live page, and the beach confirmed by eye
Reloaded, drove, pressed E and read the prompt element straight from the running page:

    text: "Press E to board"   left: 11.17%   top: 48.21%   hidden: true

The wording is Robert's, and the percentages are a projection onto the TARGET - a moored boat off to
the left of the screen, not a fixed corner of the HUD. The element is hidden in that frame because the
player had got back into a car by the time it was read, so this is the element's last state rather
than a picture of it on screen. Said plainly: the position and the words are confirmed from the live
page, the pixels are not.

What the screenshot DID confirm is worth more. Bluewater Bay, unplanned, straight off a reload:
palms, loungers, parasols in red, blue and orange, a timber pier, a boat at its mooring, the beach
running between two coast roads with traffic on both and people walking the sand. Nobody placed that
scene; the generator did. It is the "drive round the corner and want to see what is there" test
passing without being asked to.

Lesson, again, and cheap this time: **reading the live element beat reasoning about the source.** The
grep last tick told me the feature existed; the page told me what it actually says and where it
actually sits.

### Iteration 153 - the boats, and a check that had to be rewritten before it was worth anything
Robert: "also make the boats that you can drive bigger and more detailed".

**Bigger.** The Sea Ray was 2.3 x 5.6. A sedan is 2.14 x 4.49 - so the "boat" was a car with a
windscreen, which is exactly why it did not read as a boat. Now 3.2 x 8.6, and the Harbor Patrol
3.3 x 9.

**More detailed.** 12 boxes became 35 lines: the hull in four steps so the bow narrows to a stem
instead of ending in a flat wall; a vee below the waterline, which is the part actually in the sea; a
boot stripe and a rubbing strake down each side; a teak aft deck and cockpit sole with coamings round
them; a cabin trunk with portholes and a raked windscreen; a helm console, wheel and two bucket seats;
a bench across the transom; a radar arch on four posts; a bow rail, side cleats, red and green
navigation lights; an outboard, a swim platform and a boarding ladder.

**The check, which is the part worth reading.** A hull half as long again risks breaking things far
from where the change was made - every boat in the world sits at a hand-written offset chosen when a
boat was 5.6 m. So `tools/moorings.mjs` checks the general rule rather than the boats: no two parked
vehicles may sit inside each other.

It failed on its first run with 15 overlaps - all CARS, 0.16 to 0.38 m, in the multi-storey car parks
where the bays are 4 m apart and a van is 4.4 m long. Pre-existing, a fifth of a car width, invisible
on cubey models. The limit is 0.6 m and the worst overlap is printed every run, so a regression shows
as a number climbing rather than a check that still says OK.

**Then the mutation test, which is the only reason any of this is worth keeping.** Stretched the boat
to 16 m: check still passes. To 32 m: still passes. The check could not fail for boats at all - boats
sit on water and parked cars on roads, so the two can never meet. I had written a check that proved
nothing about the thing I wrote it for, and only the mutation test said so.

So a second section went in: a moored boat must FLOAT along its whole length, sampled at its four
corners against `world.surface()`. That one bites - clean at 8.6 and at 16, 76 corners aground at 32 -
and the margin it reports is useful in itself: the berths were drawn with room for a hull about twice
the new length.

**Looked at it.** Boarded one at Bluewater Bay and ran it out at 38 mph: teak deck, coamings, cabin,
arch and a wake, under a sunset. 114 checks pass.

### Iteration 154 - the ocean overhaul, and three instrument errors caught before they shipped
Robert, a while back: "also give the coeans an overhaul, i want real water/wave typa physics".

**What was already there.** A full swell system - three travelling sine waves, a displaced water mesh,
whitecaps, ripples, sun glints - and boats, jet skis and swimmers already riding it, lifting with the
surface and pitching along their length and rolling across their beam. Nearly everything the request
asked for existed. Worth writing down before the next person rebuilds it.

**What was actually wrong.** One line. `waveAmp` returned exactly `.1` unless the point sat inside one
of the rare "ocean regions", where it ramped to `.55`. Measured over a 4800 m square: only **4.3%** of
the world ever got more than that `.1`. So the open Atlantic, the sound, every lake, every river and
every canal all heaved by the same **9 cm** - on an 8.6 m boat, nothing. The waves were not missing;
they were the same size everywhere, which reads as no waves at all.

**The change.** The swell now comes from two things true of the water itself:
  - WHAT IT IS - the zone name, which already exists: an ocean heaves, a sound rolls, a lake ripples,
    a canal barely moves.
  - HOW OPEN IT IS - how much water rings the chunk. Swell needs fetch, so water ringed by water gets
    its full height and water tucked against a beach or a quay stays calm. That also keeps the surface
    from heaving up through piers and sand, which is what the old region ramp was really for.

Measured, one world, every kind of water in it: **1.35 m at open ocean, 0.80 the Sound, 0.34 a lake,
0.30 a breakwater, 0.11 a river, 0.08 a canal.** Before: 0.1, all of them.

Cost: a per-chunk cache makes it 0.062 ms on a miss and 0.0003 ms on a hit - about 190x - so a chunk
build pays it once and a boat pays nothing.

**Three instrument errors, all caught before anything was claimed.**
1. The first "before" measurements sampled (23,-300) and (-600,-1400) as "offshore" and "deep ocean".
   They were **Sunset Strip and a Volcano** - dry land. I had assumed where the sea was instead of
   asking. Printing the zone alongside the number is what caught it.
2. Two scans of "the same" point disagreed, one calling it Open ocean and the other Bluewater Bay.
   **The seed is fresh on every page load.** Coordinates do not survive a reload, so any before/after
   comparison across one is meaningless. This is a trap for every future measurement in this game.
3. The change as first written gave **three lakes a 1.45 m swell, the same as the open Atlantic**,
   because the ocean-region ramp lifted them without regard to what they were. The maximum looked
   perfectly correct the whole time. It was caught only by printing the swell for EVERY zone rather
   than the biggest - and the fix caps the lift at what that kind of water is worth.

**Made checkable.** The swell lived in third.js, which cannot load without a renderer, so nothing could
test it. It uses no renderer at all - only the world and its seed - so it moved to `city/swell.js` and
third.js calls in. `tools/swell.mjs` now holds the shape rather than the numbers: the water is graded
at all, the open sea is the liveliest thing in the world, and nothing sheltered heaves past what that
kind of water is worth. Mutation-tested both ways - drop the zone cap and it catches the lake bug,
flatten it to one number and it catches the sea this replaced.

Looked at it: out at open ocean at 45 mph, whitecaps, a cable-stayed bridge and palm islands on the
horizon under a sunset. 115 checks pass.

### Iteration 155 - why the police only ever came from behind, measured at last
Robert: "also i nopticed that police officers almost only ever come at you from behind you".

Three earlier attempts at this failed on setup - no police in Free roam, one police car at level 1,
and forcing `g.level` to 4 which spawns nothing because the spawner wants a real pursuit, not a
number. The fourth attempt worked by **not needing a chase at all**: the question is geometric, so ask
the geometry.

**The cause, read then measured.** The spawner was never lazy - it was OVERRULED. Its first seven
attempts were already aimed at the player's heading (`j<7`), and `traffic.js:160` refuses to place a
reinforcement anywhere the player can see (`g.inView`). Your heading is exactly what you can see. So
every forward attempt died, and the only ones that could ever land were behind you.

Measured in the running game, radii 96-132 m, bearings every 5 degrees:

    forward half blocked:  49%          rear half blocked:  0%
    within the +-0.9 rad cone it aims into: every bearing from -0.70 to +0.70 blocked 4/4

The forward bias was real, deliberate, and completely worthless.

**Why the obvious fix does not work.** Spawn them further ahead? Straight ahead is still on screen
past **420 m** - measured out to that and it never left the viewport. The forward cone is simply
always visible.

**What is clear is the front QUARTERS.** +-0.79 and +-0.87 rad measured 0 blocked out of 4. So that is
where they come from now - off one shoulder or the other, out of sight, converging on you. Same
visibility rule, untouched; only the aim changed. Measured again, old rule against new, same radii:

           speed        old accepted      new accepted
           standing          26%              96%
           10 mph            23%              91%
           27 mph            12%              80%

and 100% of accepted spawns land ahead of the player's beam. The gain is biggest at speed, which is
exactly when you are being chased.

**Made checkable.** The bearing was an inline expression; it is now `copBearing` with `COP_CONE_MIN`
and `COP_CONE_MAX` exported, and `tools/copcone.mjs` holds the shape - the cone must miss the blind
sector straight ahead, must stay ahead of the beam, must never point behind, and must be wide enough
that reinforcements do not all arrive on one line. Mutation-tested both ways: set it back to the old
+-0.9 and it fails on the dead-ahead sector; point it backwards and it fails on the beam.

116 checks pass. Four ticks to get here, three of them wasted on trying to stage a chase before
noticing the question never needed one.

### Iteration 156 - step out of the car and keep the camera you were driving with
Robert: "also try making it so that when you exit the car, it trys to stay on the default POV AND HAVE
IT LOOK NORMAL".

**What it did.** Getting out threw you into the mouse-look camera behind your shoulder, whatever view
you had been driving in - it swooped down over 0.6 s (`blend=0`) and never came back. Every walker
went into that camera, unconditionally: `solid=vs.filter(v=>v.q.walker&&!v.q.out)`.

**Why it was not a one-line change.** On foot your heading WAS the camera yaw - `main.js:258`, `if
(!q.car) return -looks[q.idx].yaw` - and the yaw only moves when the mouse does. Change the camera
without changing the controls and you can no longer turn round. Three other things hung off that same
`solid` list too: the look-camera render, the interact prompt (projected through three.js) and the
crosshair.

**What it does now.**
  - Only the two over-the-shoulder views (Behind, Cockpit) take the look camera - `lookCam()`. In the
    others you step out and keep the camera you were driving with, and there is no swoop to wait for.
  - In a flat view the KEYS point you, screen-relative, exactly as the phone's left stick already
    worked: `walkHeading(f,r)=atan2(r,f)-ISO`, where ISO comes from the projection itself.
  - The prompt follows whichever camera the player is on - three.js for the look camera, the painter's
    own `map()` for the flat one. Confirmed live: "Press E to enter" at 39.96%, 52.32%, over the van.
  - The crosshair is hidden in a flat view, which is right - there is no mouse aim to show.

**Measured in the running game**, heading at the end of each key held, pushed through the projection:

    W -> screen  0.00,-1.00      A -> screen -1.00, 0.00
    S -> screen  0.00, 1.00      D -> screen  1.00, 0.00

dead on the axes.

**A fourth instrument error, caught in seconds this time.** The first attempt measured the walker's
SCREEN displacement with `city.map` before and after - and reported W and S going the same way. The
camera follows the walker, so that measured camera lag, not direction. It was obvious because the
answer was absurd; the fix was to measure the heading against the projection's fixed basis instead.

**Made checkable.** `scene.js` reaches `characters.js`, which wants a `window`, so nothing in it can
be tested outside a browser - the same wall as the swell. The flat view's geometry is pure maths, so
it moved to `city/flatview.js` and scene.js re-exports it. `tools/onfoot.mjs` pushes each key through
the real mapping and the real projection and insists it lands on the right screen axis, and that
opposites are opposite and the pairs square. Mutation-tested twice - drop the rotation and W goes
0.70,-0.72; rotate the wrong way and it goes 0.96,-0.29. Both caught.

117 checks pass.

### Iteration 157 - the other three animals, and a list that stops this happening again
Robert: "ALSO YOU SHOULD BE ABLE TO RUN OVER NPC'S AND WILDLIFE AND SEE THEM FALL OVER/RAG DOLL".

The knock-down had been wired **animal by animal**, and only two were ever done: sheep and deer. A
truck through a herd of Friesians went straight past and not one of them moved. Measured by reading:
`knocked(s,g,b.id+'/...')` appeared exactly twice in happenings.js, for `ewe` and `deer`.

Now all five land species topple - **camels, reindeer and cattle** joined them. Each follows the
pattern the first two already set: take the drawing function `knocked()` returns, draw every box of
the animal through it instead of `s.box`, and stop the idle animation while it is down (a cow knocked
over does not go on bobbing its head, and a camel does not go on swaying). The cow's head also comes
down with it rather than staying up grazing at an angle.

Ducks are deliberately not in it: they are on water, where there is nothing to drive.

**The part that matters is not the three animals, it is why only two were done.** Nothing anywhere
said "every animal that stands on the ground can be run over" - it was a thing you had to remember,
and whoever added the camels did not. So the rule is written down now: `GROUND_ANIMALS` in
happenings.js, and `tools/knockdown.mjs` reads the source and insists every name on it is actually
wired. Add a species to the world, add it to the list, and the check fails until it falls over like
the rest.

Mutation-tested twice, including the subtle one:
  - a species listed but never wired -> "goat can be driven through without falling over"
  - a species that CALLS knocked() but goes back to drawing with s.box -> "cow calls knocked() but
    still draws itself with s.box, so it is hit and never moves"

That second one is the failure that would otherwise have shipped: the call is there, the check looks
satisfied, and the animal is still a statue.

117 checks pass.

### Iteration 158 - the world really is new every run now, and the seed was never the problem
Robert: "also lets make sure the world is truly new everyt ime, right now every single time i reload
the page and go straight i end up on the bridge that takes me to alder lake and the whole world just
looks the same on every run".

**He was right, and the obvious suspect was innocent.** The seed HAS been fresh on every reload all
along - two loads this session gave 3343735 and 5986115. Anyone looking for a stuck seed would have
found a perfectly good one and stopped. Measured across six seeds instead:

    0-120 m from the start:   64% of the ground identical in EVERY world
    120-300 m:                 2%
    straight north:            450 m Cedar Pass, 600 m Copper Gorge, 750 m Pelican Bluffs,
                               900 m Cathedral Woods - the same four, in the same order, every seed

The hand-built districts are pinned to fixed chunk coordinates, which is right: their geometry
depends on where they are, and they are the best-looking things in the game. **The player was pinned
too** - `car(..., i?-2.72:2.72, -12, ...)`, hard-coded, every run since the beginning. One fixed slice
of a large world was the only slice anyone ever saw.

**So the start moves.** `city/start.js` picks a different road for every seed, preferring a town, and
insisting you can actually drive away from it (the road has to continue for 84 m). The districts stay
exactly where they are; you just arrive at them from somewhere new, or never find that one and find
another. Measured after:

    6 of 6 distinct starts, 6 of 6 distinct drives north, at most 4 places tried
    413 The Heights > Lake > Freight yards > Gingerbread town ...
      7 Sunset Strip > Gingerbread town > Cupcake hills > Lollipop forest ...
    20260101 Downtown > Downtown > Tulip fields > Polder farm ...

**Then four checks failed at once, and they were right to.**
`bigscore`, `curb`, `economy` and `legends` all broke. The first guess - that the search was evicting
the chunk cache - was wrong, and the fix for it changed nothing. The baseline said 49 chunks and
31 jobs of 39; the new code said 1 chunk and 0 jobs of 39. **One chunk.**

`world.stream(x,y,R=3)` takes a RADIUS IN CHUNKS and prunes everything outside it. The probes pass 0
on purpose - one chunk is all a surface test needs - but that left the world holding a single chunk
where it normally holds 49, so there were no shops to find, no parked cars and nobody on the
pavements. **A defaulted argument is a decision somebody already made; overriding it without reading
what it means is how you make that decision again, badly.** The chosen spot is now streamed at the
radius the game actually runs with.

That took jobs from 0 to 15 of 39 - against a baseline of 31. The rest is honest: the old start sat
in a shop-dense corner, and a start in a quiet zone, or at an hour when the shops are shut, really has
no four open shops in range. So `bigscore` keeps its bar of 30 valid jobs and widens its sample from
13 seeds to 33 to reach it - the same number of jobs, drawn from across the world instead of from one
street corner. That is a stronger check than it was.

`curb`, `economy` and `legends` are about parked cars, crowded pavements and race lines, not about
where a run begins, so they now pin the start outright (a new `start` option on Getaway that nothing
in the game passes). What they gave up - "is the place you wake up any good?" - moved to
`tools/freshstart.mjs`, which insists every seed wakes up on a road it can drive away from, somewhere
different, with a neighbourhood that actually has things in it.

**And one more instrument lesson.** freshstart first asserted the search takes under 400 ms. It
failed at 516 in the suite, where 118 checks run at once, while the same code took 27-55 ms alone.
Raising the number until it went green would have been agreeing with the noise. The bar is now the
WORK - how many places the search tries before it settles, which is deterministic - with a loose
4-second guard left only to catch a loop.

Looked at it: two reloads back to back gave Downtown at (912,612) and Bluewater Bay at (-864,372),
two completely different streets. 118 checks pass.

### Iteration 159 - Stage B: the street gets a near layer
With the backlog nearly clear, back to the standing ask - more detail, more worth driving through -
and to the plan's own next step. Stage B says it plainly: "The city has the best middle layer and the
WORST near layer: bare tarmac between the kerbs."

That was exactly true. `palette()` in groundcover.js returned null for anything that was not soil, so
roads, bridges, stone and gravel got nothing at all - the city was full of signs, stalls, awnings and
parked cars standing on a surface with not one mark on it.

The street now has its own wear, all of it flat (15 to 35 mm, nothing to drive over):
repairs where the road was dug up and filled in, oil down the middle of a lane, drain covers against
the kerb, manholes, the ghosts of worn-off markings, cracks, and leaves and litter banked in the
gutter - which is where they would actually collect, so the gutter items only appear within about a
metre of the kerb line.

**The first attempt was wrong and the screenshot said so.** It used the same density as open grass -
n:1, about 190 marks on a 48 m chunk, half of them patches - and the road came out BLOTCHY. Not worn:
spotted, like a rash. Cut to a tenth (n:.12, roughly 22 marks a chunk, about seven of them patches)
and the repairs made smaller - a repair is the size of a trench, not of a lane - it reads as a road
that has been dug up a few times, which is what a street looks like. **The number came from looking at
it, not from taste**, and both the before and the after are in the file.

**The check got sharper, not weaker.** `groundcover.mjs` used to assert that NOTHING appears on
tarmac, which was right when the only thing it could draw was a plant. It now asserts two things:
nothing GROWS there (no green, nothing over 20 cm) and something IS there (more than 4 marks, fewer
than 70). Mutation-tested three ways:
  - roads get nothing again -> "0 marks on it: that is the bare asphalt the near layer exists to fix"
  - back to the first attempt's density -> "238 marks on one chunk - that reads as a rash"
  - grass allowed on tarmac -> "871 things grow out of the tarmac"

Looked at it from above and from the chase camera at 46 mph: subtle at speed, legible up close, and
the drain covers read properly. 118 checks pass.

### Iteration 160 - Stage B finished: every ground type the world makes has something on it
The plan's Stage B named three things after the streets: industrial ground, and "volcanic, candy,
military - each has a ground type with nothing on it". Rather than work from that list, the world was
asked what it is actually made of. Every value `surface()` returns, with how often it comes up over a
3264 m square:

    road 1959 · grass 1670 · stone 751 · water 660 · gravel 427 · sand 243 · snow 188 · mud 120
    bridge 83 · ice 13 · lava 9 · ford 1 · dirt 1

After the streets went in, exactly three were still bare: water, which should be, and **ice and
lava**, which should not.

**Industrial ground got its own character.** A freight yard, an airfield apron and a depot were
getting the same marks as a high street, which is wrong - a yard is painted into bays, things are
stacked on it, and it holds water where it settled. Stone and gravel inside an industrial zone now
get bay markings in long straight lines, stacked pallets, crates left out, standing water, patched
apron and oil. Roads keep street wear even inside a yard, because a road is a road.

**Ice.** A frozen lake was flat white from shore to shore. It now has pressure cracks running across
it in long lines, snow drifts where the wind left it, dark patches of thin ice and lumps of broken
ice. Looked at: the cracks are the thing that reads.

**Lava.** One flat orange. It is now mostly black crust - plates of cooled lava - with the heat
showing through the cracks between them, and clinker standing proud. Looked at: it reads as cooling
rather than as a colour.

**The check asks the world, not a list.** `groundcover.mjs` now sweeps for every ground type the world
produces and insists each one has something on it, with water the single stated exception. That is
Stage B's own criterion - "a new ground type with no cover should fail the check rather than quietly
ship bare" - and it holds for ground types nobody has written yet. Mutation-tested: take ice's cover
away and it says "ice (as in Frozen lake)" by name.

Looked at all three: freight yards from overhead, a frozen lake, and the lava fields. 118 checks pass.

### Iteration 161 - Stage C: things somebody put there
Measured before writing anything, items per chunk and how many kinds:

    Old town        30.3 items   32 kinds        Cathedral Woods  6.3   2
    Freight yards   31.5         29              Fernwood         4.6   6
                                                 Twin Forks       1.5   2

The countryside was never empty - pines, marker posts, drystone, field fencing - but almost nothing
in it had been **put** there by anyone. A road through farmland with no barn on it is scenery; a road
with a barn, a stack of cut logs and somebody's dead car in the hedge is a place where people live.

Five roadside set-pieces now appear on country roads, chosen by what the country is: a **barn** and a
**produce stall** on farmland, a **log stack** and a **fire lookout** in the woods, and a **car nobody
came back for** anywhere that is not desert, lava, sweets or army. One every 8.8 country-road chunks -
about 420 m of country driving, which is an event rather than wallpaper.

**Three things went wrong, and all three are worth more than the barns.**

**1. Four of the five names were already taken.** The first version called them barn, logpile,
lookout, stall and wreck. `barn` exists in eight files, `stall` in TWELVE, `lookout` in three,
`wreck` in one. It was caught because the sweep reported 175 stalls where only 53 had been placed -
the count had quietly swept up every market stall in every city. Taking a name that is already in use
does not error; it means something else somewhere you are not looking. The warning about exactly this
is forty lines below where I typed it, about `fence`, and I walked straight into it anyway. They are
now roadbarn, logstack, firetower, farmstall, hedgewreck.

**2. The denominator was a claim, and it was wrong.** "One every 30 chunks" counted all 1225 chunks
swept - including every city chunk, where none of this can apply. Against the 430 chunks that are
actually country roadside it is one every 8.8, which is the rate it was designed for. The first
number would have had me tripling the density of something already correct.

**3. A barn was standing in the road, and the suite said so by name.** The setback tried up to 24 m
back from the verge regardless of the thing's own size; a 9.4 m barn at 24 m back has its far wall 41
m across a 48 m chunk, which is inside the carriageway on the OTHER side. `network.mjs` failed with
`"-9,-7/s27"` - my own id format - on a point that has to be drivable. The setback is now bounded by
the width of the field that actually exists between the two roads.

Also looked at and fixed: the barn roof was three steps and read as a ziggurat from beside it; five
thinner ones read as a pitch both near and far.

`tools/stagec.mjs` holds the rule: every kind must actually appear somewhere, the spacing must be
between one in 3.5 and one in 16 country-road chunks, and no single kind may be 60% of them.
Mutation-tested three ways - nothing placed, one thing repeated, and the setback unbounded (which
fails network.mjs, not this one, which is the right check failing).

119 checks pass.

### Iteration 162 - one thing, one name: a check for the mistake I made last tick
Last tick four of five new item names were already in use, and the only reason it was caught was a
count that looked wrong. That is luck, not method, so it is now a check.

**What the check does.** Items are drawn by a chain of model functions, each asked in turn whether it
knows the type; the first to say yes wins and the rest are never asked. Two functions claiming one
name is therefore not an error - it is one of them silently never drawing again. So: ask every model
function about every type the world actually makes, and insist at most one answers.

**It took two attempts, and the second one is the point.** The first version asked the six regional
model functions, passed cleanly, and caught a synthetic collision between two of them. Then I tried
the REAL historical bug - vergeModel claiming 'stall' - and it said nothing was wrong. The city's
market stall is not drawn by any chained model; it is drawn in the big body of `prop()` itself, which
runs last and handles whatever the chain declined. A check that cannot catch the bug it was written
for is decoration, and only trying the real case showed it. The body names its types in source, so
those names are now read and compared too. Re-tested: "stall is drawn by vergeModel AND the main body
of prop()".

**And it found a real one on its first proper run.** `barn` is claimed by the mesa AND by the main
body. The chain runs first, so every barn in the world gets the mesa's model and the main body's barn
branch - which colours it as a house - never runs.

What was established: 10 barns in a 3264 m sweep, **all of them in Orchards**, none on a mesa. What
was NOT established: whether a mesa barn looks wrong standing in an orchard. The one I drove to was
in night rain and I could not tell, so it is recorded as known rather than claimed either way, and
the check still fails on any new collision.

One instrument check worth keeping: before believing the barn finding, the probe was tested against
nonsense names - `northCoast.prop('zzzNotAThing')` returns false, `('barn')` returns true - because a
function that says yes to everything would have made this a false alarm.

120 checks pass.

### Iteration 163 - the orchard barn, in daylight, and Stage D measured honestly
**The barn, settled.** Last tick's check found that `barn` is drawn by the mesa AND by the main body
of prop(), and I recorded that I could not tell whether it mattered because the one I drove to was in
night rain. Went back at one in the afternoon: it is a **red barn with a dark pitched roof and a big
pale door**, and it stands in an orchard perfectly well. So the collision is real, the main body's
barn branch really is dead, and the result is not wrong. Worth saying plainly rather than leaving as
a suspicion in a comment.

**Stage D, measured before touching anything.** The plan says the districts "read similarly at
speed" and each needs a road signature of its own. Over 1183 city chunks:

    district          chunks   road%   carriageway half-width   blocks merged
    Downtown            405     46%          7.11 m                 44%
    Freight yards       237     46%          6.71 m                 41%
    Sunset Strip        205     49%          7.32 m                 31%
    Old town            187     51%          7.35 m                 26%
    The Heights         139     50%          7.12 m                 32%

The plan is right, and the numbers say how right: **the carriageway is the same width everywhere to
within 0.64 m, and the share of a chunk that is road the same to within 5 points.** Drive from
Downtown into the Old town and the road itself does not change at all.

One thing already differs and is worth not losing: how often neighbouring blocks merge - 44% downtown
against 26% in the old town. Downtown has the bigger blocks and the old town the smaller ones, which
is the right way round.

**What this tick does NOT do is Stage D.** The carriageway width is `TERRAIN.kerb`, one number that
the ground painting, the item placement, the verge, the kerbs and the physics all read; the footway
work earlier in this session showed how far a change to it travels. Rushing that at the end of a long
tick is how a session ends with something broken, so it is next tick's work with a clear target.

What it does do is pin the baseline so that change is provably real: `tools/districts.mjs` holds the
block-size difference that already exists (and that Downtown's blocks stay the bigger ones), and
bounds the carriageway spread at 3 m with a note saying that when that bound fails, Stage D has
happened and the check should be rewritten as the new signature rather than deleted.

121 checks pass.

### Iteration 164 - Stage D: the districts get roads of their own
Last tick measured the problem and deliberately did not fix it: the carriageway is the same width
everywhere to within 0.64 m, and `TERRAIN.roadEdge` has about seventy literal uses across eight files,
so changing the WIDTH per district is a refactor rather than a tick's work. That is still true.

**What could change safely is the surface, and it is what you actually look at.** `ground()` paints
each chunk's tile and already knows its zone, so three districts now have a road of their own:

  - **Old town: cobbles.** Small irregular stones, four shades a few percent apart, over the whole
    carriageway. The point is the texture rather than any one stone.
  - **Downtown: a painted median** - double yellow with hatching between, down the middle of each
    carriageway, which is what makes an avenue an avenue.
  - **Sunset Strip: sun-bleached asphalt**, paler and patchier than the rest of the city.

Looked at it: standing at an Old town junction you can see the district boundary **in the road** -
stone on two sides, smooth asphalt on the third. That is the thing Stage D asked for and it reads
without being told.

**Checked the only honest way.** `tools/districts.mjs` now paints each district's tile into a counting
canvas and compares what came out:

    Old town 2112 marks · Downtown 1132 · Sunset Strip 1090 · a plain district 1004

and insists each is louder than a plain district AND that the three differ from each other, so three
signatures cannot quietly collapse into one repeated. Mutation-tested both ways: take the branch away
and it reports "1004 against 1004 - the districts read the same at speed again"; give every district
the same new road and it reports "2112, 2112, 2112 - they are not three signatures, they are one
repeated".

The width baseline from last tick is still there and still bounded, with its note: when that bound
fails, the geometric half of Stage D has happened.

121 checks pass.

### Iteration 165 - all five districts, and the promised look from the driver's seat
**Verified what I said I would.** Last tick's cobbles were only ever seen from above, and the whole
claim is that a district reads AT SPEED, so they were checked from the chase camera at ground level:
the old town road carries a visible stone texture where every other street in the game is smooth.
Subtle rather than shouty, which is the right side to be on.

**The last two districts got roads of their own.**
  - **The Heights: poured concrete.** A hill road is poured, not laid, because asphalt creeps
    downhill - and concrete comes in slabs with a joint between each one. Those transverse lines
    going by are most of what a concrete road looks like from a car. Looked at it: they read clearly
    from the driver's seat, near and far.
  - **Freight yards: worn lanes.** Four dark ruts where every lorry has run, and the oil between them
    thicker than anywhere else in the city.

    Old town 2112 marks · Downtown 1132 · The Heights 1096 · Sunset Strip 1090 · Freight yards 1040
    (a district with no signature: 1004)

**The control had to move, which is worth noticing.** The Heights was the "plain" district the first
version of this check compared everything against. It has a road of its own now, so leaving it as the
control would have meant comparing two signatures and calling one of them nothing. The control is a
district that has NOT been given one.

**And the number is a proxy, which is now said in the file.** Freight yards paints only 36 marks more
than the control and yet its road reads clearly, because four long ruts cover a lot of ground with
very few fills; the old town paints a thousand more and each is a cobble the size of your hand. The
check can say a signature is PRESENT and that no two have collapsed into one. It cannot say whether
one looks good - that is what looking is for, and two of the five have now been looked at from the
car. Downtown's median, Sunset Strip's bleaching and the freight ruts have not, and that is stated
rather than implied.

121 checks pass.

### Iteration 166 - looked at the other three, and one of them did not work
Last tick ended by saying which three district roads had NOT been looked at from the car. Went and
looked. Two were fine and **one was not**, which is the whole reason for saying it out loud rather
than letting a passing check stand in for a picture.

**Downtown: fine.** The double yellow with hatching runs away down the middle of the road and reads
from the driver's seat immediately.

**Sunset Strip: it did not work.** The bleached asphalt was a pale wash at 13% alpha, and from the
car the road was indistinguishable from any other street in the city. A signature you cannot see is
not a signature. The fix was to stop making the asphalt paler and ask what actually marks a road by
the sea: **sand blown onto it**, banked at the kerb and thinning across the carriageway. That reads
at once, and the bleaching underneath went up to a weight that can be seen at all.

**Freight yards: the first look settled nothing, twice.** The car was parked on grass in the rain,
and the second attempt reported "Freight yards on road" while the HUD said **The Heights** - the
chunk I searched and the chunk the car ended up in were not the same place. Fixed the instrument
rather than the picture: check the zone under the CAR, not under the point that was searched, and
retry until they agree. Then the worn lanes are there - dark ruts running down each carriageway where
every lorry has been.

All five district roads have now been looked at from the driver's seat:

    Old town cobbles · Downtown median · The Heights concrete joints
    Sunset Strip sand · Freight yards worn lanes

121 checks pass.

### Iteration 167 - why the headlights still went through walls after being fixed
Robert reported this twice. First: "theres a gltich where headlights and brake lights appear to go
through the walls like i can see them even though im on the other side of the wall". Then, after it
had supposedly been fixed: "also headlights keep appearing to project throuhg solid materials".

**The second report is the one worth understanding.** The occlusion HAD been written, and the reason
for it was right: glows are painted on a 2D canvas over the finished scene, so there is no depth
buffer to consult and each light has to be ray-tested against the solid things nearby.

But the test **walked the ray in six fixed steps** - s = .12, .28, .44, .60, .76, .92 - and asked
whether any sample landed inside a box. Six samples spread across the whole ray means the gap between
them is a sixth of the distance: **for a glow 40 m away, 6.4 m of unexamined space between one sample
and the next.** A wall had to be 6.4 m THICK to be noticed. Buildings were hidden. Walls, fences and
billboards were not. He was right both times, and the fix had only ever covered the big things.

Replaced with the exact slab intersection (`city/occlude.js`, which loads without a renderer so it
can be checked). It is not only correct but CHEAPER than six samples against the same box - about
twelve operations instead of twenty-four - so there was never a reason to approximate it.

`tools/lightwall.mjs` holds the cases: a building, a half-metre wall, a 15 cm fence and a wall at
90 m all hide a light; a wall running alongside the ray, a lamp standing above a roof, and a blocker
behind the light do not; and 20000 tests against 80 blockers must stay under a second. **Mutation-
tested by putting the old six-sample walk back**, which fails on exactly the right case: "a headlight
behind a WALL half a metre thick shines straight through it".

**My own test was wrong first, and the code was right.** The first version put the camera 10 m up and
asserted a 2.2 m fence hides a brake light 20 m beyond it. It failed - because from 10 m up the sight
line passes over the fence at 3.3 m and the light really is visible. The camera is 3.2 m up in the
chase view, which is the one anybody uses. A test that is wrong about the world will have you
"fixing" code that works.

Looked at it: pinned night with the dev clock, put a lit car two metres behind a solid building, and
there is no glow through it. (Pinning night needed `d.clock('night')` rather than setting `g.hour` -
the sky reads prefs every frame and overwrites it. A previous session had already written that trap
down three lines from where I hit it.)

122 checks pass.

### Iteration 168 - the emptiest places in the game are the best-looking ones
With the backlog clear, went looking for where the world is thinnest and found something sharper than
expected. Items per chunk, thinnest first:

    Twin Forks 1.2 · Snowcap Divide 1.9 · Breakwater 2.9 · Airport 4.2 · Fernwood 4.3
    Glasswater Falls 5.9 · Heron Summit 6.0 · Pacific Steps 6.1 · Alder Lake 6.5
                                               ...against Old town 30.3

**Every one of the ten thinnest zones is 0% "roadside"**, which is the gate on all the verge
furniture - the gates, poles, zone signs, lay-bys, and this session's barns and log stacks. So the
best-named places in the game are the only ones that get none of it.

That is not a bug in the gate. Asked why, and the answer is structural: those districts are
hand-built landscapes where the road **wanders**, and the verge machinery attaches to a chunk EDGE.
Measured it rather than assumed - road on the west edge: Snowcap Divide 1%, Heron Summit 4%, Twin
Forks 0%. There is nothing for it to attach to.

**What they are instead is enormous and uniform**: Glasswater Falls 94% grass, Heron Summit 94%,
Twin Forks 87%, Snowcap Divide 84% snow - with 5 to 7% road threading through. A near layer of
blades and flowers, and nothing at eye height at all.

So open upland now gets what open upland has standing in it: **boulders the size of a car**, lichened
on top, with smaller stones at their feet, and **low outcrops breaking the turf**. Drawn into the
chunk mesh like the rest of the ground cover, so it costs nothing per frame, and keyed on the chunk's
own flags (`hills`, `north`, `valley`, `pass`, `bw`, `landmark`) rather than on a list of district
names - a district added later is covered without anybody remembering.

Looked at it: Heron Summit is a hillside with rock breaking through the grass between the pines,
where it was a bare meadow. 34 boulders and outcrops a chunk; farmland gets none, which is right.

Mutation-tested both ways - take it away and the check reports the empty meadow by its numbers; give
it to everywhere and it reports that upland has no more in it than farmland.

122 checks pass.

### Iteration 169 - high snow country, which was the barest ground in the game
Snowcap Divide: 84% snow, **1.9 items in a whole chunk**, and snow had the thinnest near layer of any
surface in the world - n of .35 against 1 for open grass.

**And that was defensible, which is why it had survived.** What GROWS in snow is almost nothing, so a
cover system built around things that grow correctly produced almost nothing. The reasoning was
sound and the result was a white sheet with a road across it.

What high ground actually has is **rock coming through the drift**, with snow lying on top of it, and
**the snow itself carved into ridges by the wind**. Neither of those grows, so neither was there.
Both are in now, along with dark rock scoured bare where the wind keeps the snow off, and the snow
scrub that does grow went from .35 to .55.

    high snow: 398 marks a chunk, 16 of them rock through the drift, 18 wind ridges

Looked at it: a slope of snow-capped boulders with wind ridges sweeping across it between the laden
pines, where it was flat white. Mutation-tested: take the rock away and the check says "high ground
is rock with snow on it, not snow all the way down".

**Worth keeping from this and the last tick**: the two emptiest kinds of place in the game were empty
for two different, individually sensible reasons - the uplands because the furniture attaches to a
chunk edge and their roads wander, the snowfields because the cover system grows things and nothing
grows there. Neither was a bug. Both needed somebody to ask what that ground actually HAS on it
rather than what the existing machinery was able to put there.

122 checks pass.

### Iteration 170 - re-measured, and the picture had reversed
Said last tick that I would re-measure rather than assume the last two ticks worked. Did, and the
first thing the measurement did was correct the metric: **ground cover is not items.** It is drawn
into the chunk's mesh, so items-per-chunk - the number that started this whole thread - could not
have moved at all. Measuring it again would have shown nothing and proved nothing.

Marks per chunk against items per chunk, which is the pair that matters:

    Cathedral Woods  954 marks   6.3 items        Downtown       338   22.1
    Fernwood         951         4.6              Old town       304   31.0
    Glasswater Falls 881         5.3              Bluewater Bay  164   36.2
    Heron Summit     873         7.0              Freight yards   81   32.3

**The picture reversed.** The districts that were thinnest in items are now the richest in ground,
and the districts richest in items are the thinnest in ground. That was not planned - two ticks of
work aimed at the empty places happened to land as the complement of what the cities already had -
but it is the right shape: a city carries its interest in things standing on tarmac, a hillside in
what is drawn across the ground, and both read as full from a car.

**And the two thinnest places left are thin for a correct reason**, which the numbers say rather than
me: The Sound is **94% water** and Lake is **69%**. Nothing stands on water. Freight yards is low on
ground marks for the same kind of reason - 94% of it is hard surface - and carries 32 items instead.

So `tools/emptiness.mjs` now holds the rule the whole thread was really about: **no place may be poor
in both** - nothing drawn into its ground AND nothing standing on it - with "mostly water" the one
exception, decided by measuring how wet a zone is rather than by naming it. It also insists the two
layers keep telling you different things: the zone richest in ground must not also be the one richest
in furniture, or they have collapsed into one measurement.

Mutation-tested by taking the cover away from grass: it reports "Breakwater: 12 marks and 2.1 items a
chunk, and only 41% of it is water".

123 checks pass.

### Iteration 171 - traffic that belongs where it is, and a fix that almost did nothing
Robert asked for a world "filled with life and different biomes and cars". The cars were already
varied - nineteen street models and eleven rarer ones - but `streetModel(u)` was a **uniform draw
that knew nothing about where it was happening**. The same mix drove through a freight yard, a
beachfront, a ski village and the middle of downtown. Thirty models shuffled identically everywhere
reads as one kind of traffic however many are in the bag, which is how a world can be full of cars
and still feel the same all over.

Seven kinds of place now lean on the cars that belong to them - haulage in the yards, cabs and buses
downtown, surf campers and bikes on the coast, small old cars in the old town, pickups on the farms,
anything with grip in the snow, buggies in the desert - about two thirds of the time, because a town
where EVERY car is a pickup is as wrong as one where none is. Matched on the zone's name by pattern,
so a district added later is covered.

**And then the live measurement said it barely worked.**

    biased by the SPAWN POINT:   Freight yards 24% haulage · Downtown 18% town cars
    (the draw itself produces 64-74%)

Traffic appears 96 to 183 m from the player, which is routinely outside a district a few chunks
across. So nearly every car was drawn against a DIFFERENT zone and then drove in. The draw was
working perfectly and almost none of it was reaching the road the player was on.

Traffic exists to populate the player's surroundings, so the player's surroundings are what it should
be drawn against. Re-measured the same way, clearing the traffic and letting it refill:

    biased by WHERE THE PLAYER IS:   Freight yards 52% · Downtown 54%

Roughly tripled. Neither reaches the draw's own 64-74% and neither should - cars travel, and some of
what you meet came from the next district, which is true of real traffic too.

**The unit check would never have caught this.** It tests the draw, and the draw was right both
times. Only driving to a freight yard and counting what was actually around the car showed that the
right answer was being thrown away before it reached the player. That is now written at the top of
the check so the next person does not trust it further than it goes.

One more thing the suite caught: the first version read a variable `w` that is not in scope at the
second call site. Two checks failed with `ReferenceError: w is not defined` within a minute.

124 checks pass.

### Iteration 172 - the people had the same fault as the cars, and an A/B settled it
The traffic lesson generalises, so I went looking for the same shape elsewhere and found it
immediately: **everyone in the world wore the same seven shirts.** One palette, indexed by the
figure's own number, whether they were on a beach, in a freight yard or downtown at night. Plenty of
variety, none of it meaning anything about where you are - the traffic problem in different clothes.

Since two things now wanted the same question answered, the classification moved to `city/places.js`
and both read it. A world where the cars know where they are and the people do not is half a world.

Seven kinds of place, two thirds of the time: hi-vis and boiler suits in the yards, swimwear and sun
colours on the coast, coats and office shirts downtown, parkas in the snow, pale clothes in the
desert, worn greens and browns on the farms. The other third stays ordinary on purpose - a yard where
every single person is in hi-vis is a safety video, not a place.

    67% hi-vis in the yards · 67% beachwear on the strip · 33% of the yard still in ordinary clothes

**And then I could not see it.** Drove to the Strip and to a freight yard and the figures are a few
pixels across at driving distance; the zoom tool crops rather than magnifies, so two attempts settled
nothing either way. The unit check proves the PALETTE picks correctly - it does not prove the palette
reaches the screen, which after the traffic tick is exactly the gap worth worrying about.

So: set the coast palette to magenta, reloaded, drove to the Strip, and **the pedestrians were
magenta**. Restored it and re-ran. One screenshot settled what two zooms could not, and it tested the
whole chain - zone lookup, cache, palette, the shirt actually drawn - rather than any one link.

Also this tick: the extraction of `placeOf` sliced through the following comment and left a bare
fragment of prose as a statement. `tools/parses.mjs` had it inside a minute.

124 checks pass.

### Iteration 173 - what a vehicle is painted, and the check that was happy while the yard was pink
Third time this session the same shape turned up, so I went looking for it: **the same eight pastels
painted everything on the road.** A Fuelcarrier in lilac, a Metro bus in pink, a flatbed in mint -
each fine on its own, and together they say nothing on the road has a job.

Working vehicles are now painted by the firm that owns them - white, grey, a company blue or green,
the odd maroon - and fast cars are painted to be looked at. Keyed on the vehicle's KIND from the
table in physics.js rather than a list of model names, so a vehicle added later is painted by what it
is.

**Then the live count found two things the unit check could not.**

Drove to a freight yard, cleared the traffic, let it refill, and counted the working vehicles:

    6 in company colours · van:#ffba30 · wrecker:#f96451 · bus:#26bdae · bus:#26bdae

1. **A coral-pink wrecker.** The Atlas is a tow truck whose KIND is "pickup", so keying only on kind
   painted it like somebody's runabout. The unit check was perfectly happy, because it only ever
   asked about kinds - it could not see a model whose kind lies about its job. Fixed with a short
   by-model list for exactly those cases, and the check now names the wrecker.

2. **The coast spawner had been missed entirely** and was still using the general palette - and it
   spawns vans and flatbeds, which is precisely where a mint-green lorry shows up.

The buses and that van are their own table defaults (#26bdae is the Metro's own teal), which reads as
a livery rather than a fault, so they are left alone and that is a judgement rather than a
measurement. Parked cars keep their separate twelve-colour palette, which is already muted and suits
a kerb.

124 checks pass.

### Iteration 174 - two more roadside pieces, and four faults that only looking found
Measured the skyline first: 11.1% of chunks are a landmark, but **69% of those are one of two kinds**
(terminal 143, skyscraper 141), with the distinctive ones rare - haunted house 35, hospital 10,
police HQ 5, fire hall 4. Rather than re-balance structural placement, added two things that read
from a long way off and belong where the world is thinnest: a **grain silo** and a **windpump**.

Checked the names first, and `watertower` was already taken in two files - the lesson from two ticks
ago applied before it cost anything. `silo` and `windpump` were free.

**Then four faults, every one found by looking rather than by a check.**

1. **The check was counting the old list.** The sweep reported the total DROPPING from 49 to 33 with
   both new kinds at zero - which looks exactly like a placement bug and was a counting one. The
   pieces were being placed perfectly and taking slots from the kinds the check still listed.

2. **A windpump on a mountain.** `farm` was written as "not desert and not wooded", which is most of
   the world. Drove to one and it was standing on a Mountain, with others in a snow village.
   `city/places.js` already answers that question precisely - the module built two ticks ago for the
   traffic and reused for the clothing - so it answers it here too.

3. **A silo in a lava field.** "Lava fields" and "Solar farm" both match the farm pattern on the word
   inside them. Lava is nobody's farm and a solar farm has no barn, so both now match earlier
   patterns of their own.

4. **And then the countryside became one thing repeated.** With farm meaning farm and wood meaning
   wood, 1060 of 1639 country-road chunks are neither - and they had nothing but the rusting car,
   which came out as **62% of every set-piece in the world**. Cut wood and a roadside stall are
   plausible on any country road, so they fill it with nothing new drawn.

    263 set-pieces over 1630 country-road chunks, one every 6.2
    logstack 82 · farmstall 66 · hedgewreck 64 · roadbarn 17 · silo 16 · firetower 10 · windpump 8

Looked at it: a silo standing in the tulip fields between two windmills, visible well before the farm
is. 124 checks pass.

### Iteration 175 - the city at night, and why two screenshots could not settle it
Half the time you spend driving is after dark and I had only glimpsed it, so I went and looked.
Rural night is right - dark, with a village of lit windows ahead and a city glowing on the horizon.
**Downtown at eleven was not**: dark masses with the odd lit window, which is not what a city looks
like at eleven.

Three numbers were doing it, all in one line of `third.js`: buildings below a threshold were skipped
outright, a lit one reached only .22 alpha with the dim end falling to a sixth of that, and a
forty-metre tower got four lights up each face - so it read as four dots rather than as a lit
building.

**And a like-for-like screenshot was impossible**, which is worth saying because it would have been
easy to fake. The world reseeds on every page load, so the "before" and "after" shots are two
different cities in two different places. Measuring the picture would have been measuring the seed.

So the rule itself was measured, 200000 samples, which is deterministic:

    fully dark            33% -> 25%      (I had written "a quarter"; it was a third - comment fixed)
    mean glow when lit    .155 -> .205
    lights up a tower     4 -> 6 a face   (a low block is unchanged at 4)

A quarter still dark is deliberate: people go to bed. And since every one of these is a radial
gradient painted on a 2D canvas, the frame was timed either side, 200 frames each, standing downtown
at night: **median 16.6 -> 16.7 ms, p90 17.8 -> 18.2** - inside the noise and still vsync-bound, so
the city is brighter for nothing.

124 checks pass.

### Iteration 176 - the fix I needed had been in the codebase the whole time
Last tick I wrote that a like-for-like night screenshot was impossible, because the world reseeds on
every page load. I had hit that three separate times this session - comparing coordinates across
loads, comparing before and after shots, and comparing the lighting - and each time I wrote the trap
down and worked around it.

**`?seed=413` has been a URL parameter all along.** `main.js:56`: `const PIN=Math.floor(+new
URLSearchParams(location.search).get('seed'))||0`. The problem I documented three times was already
solved, and I never once asked whether it was.

That is worth more than the screenshots. Writing a trap down is cheap and feels like progress;
checking whether the tool already exists costs one grep. I did the cheap thing three times.

**So the comparison I called impossible:** `?dev=1&seed=413`, the same downtown corner at (-2597,
1400), the same hour, old lighting against new. The left-hand block's windows go from a dim grey
grid to warmly lit - a visible difference, and a moderate one, which is exactly what the measured
numbers said (mean glow .155 -> .205, a third brighter). The picture and the number agree, which is
the first time this session they have been able to.

**Written into the docs** rather than only into this log, under "how to look at a change": pin the
seed, pin the clock with `d.clock('night')`, teleport to a fixed coordinate, and the two shots are
then of the same place.

### Iteration 177 - re-checking a judgement that was made on bad evidence
With the seed pin in hand, the first thing worth doing was not new work but **going back over a
decision that had been made badly**.

Iteration 159 tuned the street near-layer by eye: a screenshot at the vegetation density called
"blotchy", the number cut to a tenth, a second screenshot called better. Those two screenshots were
**of two different cities**, because the world reseeds on every load. The number that is in the game
today was chosen by comparing two unrelated streets.

Redone properly - `?seed=413`, the same Downtown corner at (-2597, 1400), the same hour, the two
densities:

- **n=1**: visibly mottled. Distinct dark rectangles scattered across the tarmac, reading as spots
  rather than as wear - exactly what the original note claimed.
- **n=.12**: clean, with the lane paint and the median carrying the road and the marks sitting under
  them.

**The judgement was right.** That is worth saying plainly, and so is the fact that it was right by
luck rather than by method: the evidence it rested on could not have supported it either way. A
conclusion that happens to be correct from an invalid comparison is still a conclusion you did not
earn, and the next one might not land the same way.

Nothing changed in the game this tick. The number stands, and now it stands on something.

### Iteration 178 - chimney smoke, and a test that generated its own broken evidence
The world had **no ambient smoke at all** - the only smoke in the game came out of explosions. A
house with a fire lit is the cheapest possible sign that somebody lives there, and unlike a barn or
a boulder it MOVES, which is what the eye picks up from a moving car.

So: about a third of houses, drawn in the per-frame chunk painter from `g.t` with no entity and no
particle pool, four puffs rising and swelling and paling, the column leaning downwind, each house on
its own phase so a street does not pulse in time with itself. And only when you would actually light
a fire - after five, before eight, or any hour at all up in the cold.

**Three attempts to photograph it failed** - twice the teleport put the car inside a building, once
it left a pale smudge above a roof that could not be told from a cloud. The decisive test was to call
the painter directly and count what came out, which is what I should have reached for first: a
screenshot is the right tool for "does this look right" and the wrong one for "does this happen".

**Then the check reported 100% of houses were smoking, and the check was wrong.** It walked a
synthetic line of positions - x=5k, y=11k - and both terms of the hash share the factor k, so the low
bits cancel and every point lands in the same bucket. Against the houses the world actually makes it
is 88 of 239, **37%**. The hash is fine. The sample was pathological, and a test that generates its
own inputs can generate a degenerate set and then call working code broken.

The check now sweeps real houses. Mutation-tested: take the smoke away and it says so; make every
house smoke at midday and it says that too.

One more for the pile: a full-width digit got into the source in an edit (`.２6`), and
`tools/parses.mjs` had it before anything else ran.

125 checks pass.

### Iteration 179 - the bug I dismissed as a bad test, which was real after all
Went back to photograph the chimney smoke and ended up finding two faults, one of them a conclusion
I had already published as safe.

**First: the cold branch had never fired once.** The rule read `house` and `farmhouse`. A sweep of
168 cold chunks found **76 cabins and no houses at all** - snow villages do not use the `house` type.
The rule was right and pointed at the wrong noun, which is only visible if you go and ask what those
places are actually made of rather than assuming the word you used is the word the world uses.

**Second, and worse: the hash.** Last tick a synthetic sample along x=5k, y=11k came out 100% lit, I
checked the real houses at 37%, and I wrote that "the hash is fine; the sample was pathological".
Then the real cabins came out **0 of 76** - because unlike houses, cabins sit on a grid. The signal I
had dismissed was true, and I had dismissed it in writing.

Fixing it took two goes and the second is the instructive one:

  - **Added the mixing multiply** that every other hash in this codebase ends with. **No change at
    all** - still 0 of 76, still 100% on the line.
  - Multiplication mixes bits **upward**. It can never carry information down into the bottom two
    bits, and `% 4` reads exactly those. Measured across shifts: at `>>>0` both pathological layouts
    give 100%; from `>>>8` upward they settle at 21-27%.

Reading from bit 13: **100 of 394 dwellings (25%), cabins 13 of 76.** The quarter that was wanted all
along.

The check now tries the layouts that broke it - a straight line and two grids - rather than trusting
one sample of real data, and insists a cabin in the snow smokes. Mutation-tested with the original
hash: "100% of houses on a straight line have a fire lit".

And the smoke was finally photographed: magenta for one frame, over a roof in the Old town at night.
It renders. In its real grey it is subtle at night, which is correct, and the daylight case it was
written for is the cold one - which is exactly the case that had never worked.

125 checks pass.

### Iteration 180 - checking whether the bug was everywhere, and finding it was not
Said last tick I would look for the same low-bit pattern elsewhere. Six files hand-roll the same
position hash, all ending in a multiply with no final xor-shift, and several read it with an even
modulus - `%100`, `%628`, `%4`. That looked like a bug waiting in half the world.

**Measured, and the conclusion flipped:**

    the codebase's hash on CHUNK INDICES   4 of 4 buckets, 25%    fine
    the same hash on a 24 m grid           1 of 4 buckets, 100%   broken
    the same hash on a 48 m grid           1 of 4 buckets, 100%   broken
    mix() on a 24 m grid                   4 of 4 buckets, 26%    fine

The hash family is not broken, and the other five copies are safe: **they all hash chunk indices**,
where it behaves perfectly. What broke the smoke was feeding one of them WORLD COORDINATES, which in
this game are multiples of a metre grid - so both products share factors and the low bits cancel.

That is a better answer than "the hash is bad" and it was one measurement away. I would have been
within my rights, going on last tick's evidence, to go and "fix" five files that were already
correct.

**The real fix** is to use `mix` from region.js, which was there all along and ends with `n ^ n>>>13`
and `n ^ n>>>16` - the xors that carry high bits DOWN into the low ones. On every layout that broke
the hand-rolled version it gives 25%, 25%, 25%. The lesson is not about bit arithmetic: **do not
hand-roll a hash in a codebase that already has a good one.**

Written into AUDIT.md as a rule with the numbers behind it: hash chunk indices however you like,
but anything keyed on a position in metres goes through `mix()`.

125 checks pass.

### Iteration 181 - steam out of the road, and a colour that was right and invisible
The city's half of the chimney idea: smoke says somebody lives here, a plume out of a manhole says
the city has machinery under it. Both are pure movement, which is what the eye picks up from a
moving car, and both cost nothing per frame beyond a handful of boxes computed from the clock.

A third of city chunks (243 of 747) get a vent, in the carriageway a metre off the kerb where a
manhole actually is, and only when the air is cool - after eight, before nine. Steam in the afternoon
sun is a burst main, not a city. Keyed on the CHUNK INDICES through `mix()`, which is the safe way
round after the week it has been.

**And the first colour was right and invisible.** It used the greys a photograph of steam would
have - `b8bcc4` through `e8ebef` - and at night the road was indistinguishable from the steam on it.
Painted magenta for one frame it was obviously there, two clear plumes on the tarmac; painted its own
colour, nothing. **The night grade darkens everything in the scene, so a pale grey ends up the same
value as what it is sitting on.** Steam has to be brighter than its surroundings to read as steam,
so it is near-white now, and a little smaller to pay for it.

That is the second time this session a detail has been correct and unseeable - the Sunset Strip's
bleached asphalt was the first - and both times the magenta frame is what separated "not drawn" from
"drawn and invisible". Those need completely different fixes, and guessing between them wastes a
tick.

125 checks pass.

### Iteration 182 - a flag that moves, and the method written down
**The flag never moved once.** A single flat box hanging off a pole - the most obviously wrong static
object a game can have, because a flag's whole character is that it ripples.

The reason it was static turned out to be structural and worth knowing: **props are cached as
geometry** (`third.js` keeps a `looseGeo` per type), so the painter that draws them has no clock and
nothing in that path can animate. That is why the deer, the ducks, the smoke and now the flag all
live in `eventArt` instead - the painter that runs every frame.

So the pole stayed a cached prop and the cloth moved: three panels down the length, each a little
further behind the last, so the ripple travels outward from the pole rather than the whole sheet
flapping as one board. Measured: **the tip swings 3.5x as far as the end against the pole.**

Mutation-tested both ways - freeze it and the check says it is "a painted board on a stick"; make
every panel swing together and it says the sheet "is flapping as one board".

**And the session's most reusable lesson went into AUDIT.md**, because it has now cost two ticks:
when you add something and then cannot find it, "not drawn at all" and "drawn and invisible" look
identical in a screenshot and need opposite fixes. **Paint it magenta for one frame.** If magenta
appears, the rule is fine and the colour is wrong; if it does not, the rule never fired. One
screenshot, one bit, no ambiguity - and for "does this happen at all", call the painter directly with
a stub and count, which is what `tools/chimney.mjs` does.

125 checks pass.

### Iteration 183 - the flag, confirmed, after three screenshots that proved nothing
Three plain screenshots of the flag settled nothing: twice the car drifted out of the district during
the settle, and the third time it was in the right place and the flag was simply too small to pick
out among the cars and signs at that zoom.

Two fixes, both of them things already written down this session and not applied soon enough:

1. **Re-pin the car immediately before the picture.** It drifts during the three seconds the chunks
   take to stream, which is what put it in another district - and the zone under the CAR is the only
   thing worth checking, not the zone of the chunk that was searched.
2. **Paint it magenta.** One frame, and the flag was unmistakable at the top of its pole in a car
   park beyond the junction. In its own blue it is a dozen pixels among a hundred other dark specks
   at that camera height, which is fair for an 8 m flagpole seen from fifty metres up.

So: it renders, it is in the right place, and the check already had the motion - 6 pieces of cloth,
the tip swinging 3.5x the root. **The ordering lesson is the keeper: when a thing is small, reach for
the magenta frame FIRST, not after three pictures of maybe.**

Nothing changed in the game. 125 checks pass, and the tree is clean.

### Iteration 184 - the flag works and almost nobody will see it
Counted them, which should have been the first thing rather than the last:

    10 flags over 3721 chunks - ONE EVERY 372 CHUNKS
    Sunset Strip 5 · Old town 3 · Breakwater 1 · Mountain 1

That is about one flag in every eighteen kilometres of driving. The ripple is right, the check holds
it, and the audience for it is almost nobody.

**The lesson is about ordering again, and it is the same one as the magenta frame.** Before spending
a tick making something better, count how often it appears. A detail seen once an hour is worth less
than a dull thing seen once a minute - the street wear, the district road surfaces and the ground
cover all earn their keep because every chunk has them. A flagpole is a fine thing to animate and a
poor thing to animate FIRST.

**The obvious next step, written down rather than started:** flags belong on civic buildings, the
airport, marinas and the army base, and there is placement code for all of those. Adding them is a
small change and it is deliberately not being started with four percent of the context left - the
risk of leaving the repository half-edited is worse than the delay.

Nothing changed in the game. 125 checks pass, the tree is clean, and everything this session is
pushed.

### Where to pick up (written at the end of a long session, for whoever is next)
Everything below is measured, not guessed, and nothing is half-done. The tree is clean and 125 checks
pass.

**Start here, in this order:**

1. **Flags on civic buildings, the airport, marinas and the army base.** The cloth now ripples
   (happenings.js, with the pole still a cached prop in models.js) but there are only **10 flags in
   3721 chunks** - one every 372. Placement code exists for all four of those. This is the
   highest-value small change on the board: the work is already done, it just needs an audience.
2. **Stage D's geometric half.** `tools/districts.mjs` pins the baseline and says so in its own
   comment: when the carriageway-width bound fails, Stage D has happened and the check should be
   rewritten as the new signature rather than deleted. `TERRAIN.roadEdge` has ~70 literal uses across
   eight files, so this is a refactor and wants a whole context, not the end of one.
3. **Suite runtime.** 125 checks, and `wildlife.mjs` alone is most of the floor. Never measured
   properly on a quiet machine - 15% noise between identical runs, so it needs 5 runs each way and
   medians, not one timing.

**Read before touching anything:** `AUDIT.md` gained three sections this session - how to take an
honest before/after (`?seed=413`, the dev clock, re-pin the car), what to do when you cannot see the
thing you just added (paint it magenta for one frame), and how to hash a position (chunk indices
however you like; anything in metres goes through `mix()`).

**The three habits that paid, in the order they paid:**
- Measure before changing, and check the instrument before believing it.
- Look at the real thing - but reach for the magenta frame first when it is small.
- Count how often a thing appears before spending a tick improving it.

### Iteration 185 - the flags get an audience, and I stop being over-cautious
Two ticks were spent holding because the context was nearly full. That was over-cautious and
contrary to how this harness works: it summarises and carries on, so work does not need wrapping up
early. The holds were honest but they were not free, and the right call was to get on with it.

**So: the flag work got an audience.** It rippled correctly and almost nobody would ever have seen
it - 10 flags in 3721 chunks, one every 372.

Counting where those ten were explained itself: `policehq` and `school` already added one, and they
are exactly the 5 and 3 the earlier sweep found. **A fire station and a hospital both fly a flag in
real life and neither did here**, so they do now. That doubled it to 24, one every 155.

Then the lever that mattered: the **skyscraper is the commonest landmark in the game** - 141 in the
same sweep, against 10 hospitals and 4 fire stations. A third of them now fly one in the plaza. A
third rather than all, because a flag on every single office block is a parade rather than a city.

    10 flags, one every 372 chunks  ->  77 flags, one every 48

The ripple was always right. It is just now something you will pass roughly every two kilometres
instead of every eighteen.

125 checks pass.

### Iteration 186 - one wind for the whole world
Having counted the flags, the obvious next question was what else moves. The answer was: almost
nothing, and the few that do were each leaning whichever way their author happened to write.

**Trees cannot sway, and that is correct.** They are drawn through `prop()` in models.js, which is
cached as geometry - the same structural limit the flag had. With 830-odd pines in a 3721-chunk
sweep, that caching is exactly why the game runs, so trees stay still. Worth writing down so the
next agent does not spend a tick discovering it.

**So the three things that DO move now share one wind.** Chimney smoke, steam out of the road and
the flag all read `windAt(t)` - two sines of different periods, wandering rather than sweeping.

The point is coherence, not any one effect. Each looked fine alone; what was wrong was that a single
street could have the smoke drifting east, the steam west and the flag north. That reads as three
animations standing near each other. One shared direction reads as weather happening TO the street.
Cheap on purpose: two sines per frame for the entire game, not per item.

**`tools/wind.mjs`, and it needed two passes.** Eight mutations, and the first version was blind to
two of them:
- Compared `windAt(t)` to `windAt(t+600)` to catch a clock hand. A steady sweep never repeats its
  NUMBER even though it returns to the same DIRECTION every 2 pi. Fixed by comparing the bearing
  vector, which is what the world actually sees.
- Then a FAST clock hand still slipped through, because sampling once a minute aliases straight past
  a twenty-second spin. Fixed by bounding how fast the direction may turn - the invariant that
  actually distinguishes weather from a weathervane in a gale.

Both were found by mutation testing and neither by reading the check, which is the argument for
mutation testing in one paragraph.

126 checks pass.

### Iteration 187 - 3505 trees, not one bush: a detail that was never drawn
Looking for what else could be made prettier, I found undergrowth code at the foot of every pine,
oak and palm - bushes and a few flowers - that **has never once appeared.**

**Why.** third.js caches a loose prop as geometry under `type|style%4|w>l`, and builds it with
`prop(m,{...o,x:0,y:0})`. The position is zeroed on purpose: one piece of geometry serves every tree
of that type. The undergrowth keyed off `Math.floor(o.x*17+o.y*23)%3`, and at the origin that is 0 -
the one value it excluded. So every tree in the game drew the bare branch.

**How it hid, which is the part worth keeping.** Reading `o.x`/`o.y` straight out of the world said
**32% bare**, a healthy-looking number, and it was the wrong question: it described the DATA, not
the drawing. The only honest way to see this was to run `prop()` the way third.js runs it and count
the pieces that came out - 5 at the origin against 12 at a position the hash liked. This is the
`AUDIT.md` trap "checks that read data pass on pages and PDFs that are wrong", in the renderer.

Keyed off `style` instead, which IS part of the cache key: **2483 of 3505 trees (71%) now have a
bush at the foot, up from zero.**

**Three wrong turns on the way, all caught by measuring:**
- A per-type offset put oak and palm entirely in the planted set - 11 variants of 12. Not dead any
  more, but no longer varying. Style alone gives an even three-in-four per kind.
- `parses.mjs` passed a build where `key` was referenced but no longer declared. A parse check reads
  syntax, not names; only running it found that.
- "More than 6 pieces means undergrowth" called 11 of 12 planted, because **a palm is 105 pieces
  before any undergrowth** where a pine is 5. Absolute thresholds across kinds are meaningless -
  `tools/undergrowth.mjs` compares each kind against itself across styles.

And the check's source guard fired on its own explanation, because the comment in models.js contains
the words "o.x or o.y" while explaining why they must not be used. It strips comments now. A check
that reads prose as code fails on good documentation.

Four mutations, including the exact original hash, all caught. 127 checks pass.

### Iteration 187b - looking at it, and what the look cost
Having fixed the undergrowth, I went and looked at it in the game: seed 413 pinned, clock pinned to
noon, car re-pinned immediately before the shot, in a Pine forest.

**The first screenshot nearly fooled me.** There were small green tufts near the tree bases and I was
a sentence away from calling that the undergrowth - but groundcover.js draws grass tufts anyway, so
those pixels were not evidence of anything. **Painted magenta, the truth came out: a handful of
specks poking from the smallest trees and nothing at all under the big ones.** The bushes sit .75 m
from the trunk and a 9 m pine's lowest skirt is about 2.4 m of radius, so they were drawn directly
beneath the canopy. From a camera that looks down, that is the same as not drawing them.

Reaching for magenta FIRST is the rule I wrote two iterations ago and did not follow here either.
This time it only cost one screenshot instead of three.

**Moving them to the drip line worked, and broke something real.** `tools/sizes.mjs` failed:
"drawn far wider at car height than the box it claims, so you drive through it: palm 9.7x, pine
9.0x". That check is right, and the tension is genuine: **a pine's item box is TRUNK-sized, about
.7 m**, its canopy living above the 1.6 m band the check measures. Clearing the skirt needs ~2.4 m;
the box allows ~1.0 m. No radius satisfies both.

So the radius change came out and the reason is written where the next person will hit it. The
undergrowth belongs in the per-chunk ground-cover painter, which draws decoration nobody claimed was
solid - that is the next piece of work, named rather than bodged around the check.

**What shipped:** the real fix, undergrowth that exists at all rather than being dead in the cache,
visible on the smaller and thinner-canopied trees. **What did not:** making it visible under big
pines, which needs the move to groundcover.js.

Also worth keeping: my own test harness called a pine `w:3` when the real item is about .7 m wide.
It did not affect the fix, but it is the third instrument error this session, after ">6 pieces means
undergrowth" and "32% bare". Checking the instrument is not a one-off step.

127 checks pass.

### Iteration 188 - undergrowth moved to where it can work
The piece named last tick, done. The undergrowth now lives in `groundcover.js`, drawn into the chunk
mesh at real world coordinates, and the copy inside the tree model is gone with a note saying why it
must not come back.

**Both of its deaths are cured by the move, and they were independent:**
- Inside `prop()` it keyed on `o.x`/`o.y`, which third.js zeroes when it caches a tree as one mesh.
- Keyed on style instead, it was still under the canopy; moved to the drip line, it failed
  `sizes.mjs`, because a pine's item box is trunk-sized and the check rightly objects to a model
  drawn wider at car height than the thing you can hit.

Ground cover has neither problem: real positions, and nothing there ever claimed to be solid.
**120 of 150 trees on plantable ground are ringed, 96% of it outside the canopy**, and the ring
radius comes from the same expression the pine canopy uses rather than a number per species.

**The check was blind to three of five mutations on the first pass, including deleting the feature
outright.** The reason is worth more than the fix: it asked "is anything drawn within 6 m of a
trunk at ground level", and the ordinary grass and flowers are also near trees. **That is exactly
the mistake I made with my eyes an hour earlier** - reading green tufts in a screenshot and nearly
calling them the new bushes. A thing in the right place is not the thing you added. It now matches
the undergrowth's own palette and size: grass blades are .07 wide, these are .62.

**And the denominator was wrong too.** "Share of all trees" mixed a deliberate clearing with a tree
whose drip line is tarmac, and the two cases sat at 51% against 63% - too close to call. Counting
only trees with ordinary grass near them separates them cleanly: **80% against 100%.** Third time
this session a denominator has been the whole argument.

Seven mutations, all caught. Looked at it with the magenta frame FIRST this time, which is the
ordering lesson finally applied on the same day it was written.

127 checks pass.

### Iteration 189 - the airport was a field with a shed in it
Stopped guessing where the world was thin and ranked every zone by items per chunk. The airport came
third from the bottom: **57 chunks - one of the largest driveable areas in the game - at 4.2 items
each, and 166 of those were runway edge lights.** A terminal, a tower, two hangars, a windsock and
two planes, spread over 140 by 100 metres.

Three guesses before that were all wrong, and each took one measurement to kill: birds (three global
flocks already ride the horizon ring), shadows (thorough already - stretched footprint, contact
shade at the foot, canopy ellipses), and rural parked cars (already pickups and summits via a
separate country list). **This codebase has had a lot of passes; ranking beat intuition three times
in a row.**

Furnished it out of types that already existed - fuel tanks and drums by the hangar doors, a row of
freight containers along the back of the apron, floodlights down the terminal frontage, a perimeter
fence, a second windsock at the far approach, a baggage tug and a bowser nosed in to the terminal.
**4.2 to 7.5 items a chunk.** No new models: the airport was not short of ideas, it was short of
things put on the ground.

**`typenames.mjs` caught me placing a `beacon`:** the name is claimed by BOTH `landmark()` and the
main body of `prop()`, and landmark returns first, so whichever you meant you get its lighthouse.
That check exists because this cost a session once. The beacon is left out with a note - fixing the
duplicate name is its own job, not a line in the airport.

**`tools/apron.mjs`, and its important half was blind.** The check guards the runway, because an
airfield is the one place where "put something here" and "never put anything here" sit ten metres
apart, and nothing else in the suite knows the strip is special. First version: **containers parked
on the centreline passed.** `o.y` is ALREADY a world coordinate - `put()` hands `add()` a
chunk-relative offset and `add()` converts - so `b.y+o.y` double-counted the origin and every
distance was nonsense. Fourth instrument error this session, after "32% bare", ">6 pieces" and a
pine declared 3 m wide when it is .7.

Both runway mutations caught now. The two "delete one prop type" mutations still pass and that is
deliberate: at 7.5 items and 11 kinds against thresholds of 6 and 6, losing one decorative type
should not fail a check whose job is "furnished, and the strip is clear". Pinning every item would
break on the next rebalance.

128 checks pass.

### Iteration 190 - Fernwood Camp had one tent, and a check that screamed about the whole world
Five more guesses died to measurement before this one landed. **Rain exists** (clear/fog/rain/storm,
wet roads with less grip, lightning, runoff). **Breakwater's 153 chunks are 66 water and 87 land**,
and a sea wall is legitimately sparse. So the ranking's real floor was Fernwood: the emptiest zone
in the game, and the place the map calls **Fernwood Camp held one tent and one campfire**.

The four sites along fifteen hundred metres of trail are about right for backcountry - the sites
themselves were thin. Each tent site is now a camp: three tents set back and not in a line, log
seats on the two sides of the fire you would actually sit, the woodpile beside it, a water barrel,
a trail post where the path leaves. And a fifth site, **a camper pulled over** - a van on the verge
with a fire and a chair out, which the plan has wanted for a while. A vehicle stopped in the middle
of nowhere says more about a road than another boulder does.

**Two things went wrong, and the second is the one to remember.**

**A malformed item broke a global check.** The camper went in with `b.items.push({type:'vehicle',
x,y,model,dir})` and **no w or l**. `moorings.mjs` came back with *"14028 parked vehicles are inside
another by more than 0.6 m"* - one item with undefined dimensions turned every comparison in that
check into NaN and condemned the entire world's parking. The alarm was deafening and the fault was a
single van. **A check that reads a size needs the size to exist**, and the blast radius of one bad
item is the whole check, not the item.

**And something on that trail I could not explain.** Camp gear lands or vanishes in a pattern that
is not the chunk edge and not a strip: a barrel at x=976 lands, one at 976.6 does not; a bench at
977.4 lands beside a crate at 976.6 that does not; probing along x landed at 980, 978, 976 and 962
and nowhere between. `add()` is a plain bounds check and the coordinates are inside the chunk, so
something outside it is dropping them. **I stopped and wrote that down rather than inventing a
reason.** The camp is built from positions OBSERVED to work, and the crate is left out rather than
written in and silently absent - an item nobody can see is worse than no item, because the next
person reads the code and believes it. Worth a session of its own: it affects every site on the
trail.

128 checks pass.

### Iteration 191 - the items were added and then deleted
Chased last tick's unexplained vanishing. The answer was not where I was looking, and the way it was
found matters more than the answer.

**`add()` was innocent.** I had been reading it, re-reading it and probing coordinates around it for
most of a tick. Counting the array at each stage settled it in two probes:

    right after the sites loop: 8 barrels
    at return:                  2 barrels

**They are added and then DELETED.** `populate()` in wilds.js does `b.items=b.items.filter(...)`
after the site is built, on terrain tests - shore and water among them - that nothing in divide.js
can see. No amount of staring at the adder would ever have shown that.

**I also blamed the wrong clause first.** That filter clears solid items near a gravel side path, and
I wrote that up confidently - then checked: `paths` is `[1112,2130]` and both camps are hundreds of
metres from either. So the mechanism is that filter, the exact clause is still unpinned, and the
code and the check now say exactly that rather than a tidy story. **A located mechanism with an
honest gap beats a complete explanation that is wrong.**

Gear is placed where it is OBSERVED to survive, which differs per site - at one camp the safe side
is +x, at the camper site it is -x. The crate is back in, and the camper's van, bench and woodpile
now cluster by the tent that lives. All five pieces of the camper site arrive.

**`tools/trailgear.mjs` asserts the OUTCOME, not the rule** - camp gear must actually reach the
world - because I cannot state the rule honestly. It was blind twice, both from asking "at least one
of each" when the trail has two camps: cutting a camp to a single tent still left tents in the
world, and so did moving a crate. **Counts, not presence.** A count is the difference between "the
feature exists somewhere" and "the camps are intact".

One more worth recording: the crate mutation yields a crate either way, so it was never a blind
spot - it was an **inert mutation**, and calling it blind would have been wrong. A mutation that
does not change the output cannot be caught by anything.

129 checks pass.

### Iteration 192 - dense and identical is not full
The best finding of the session, and it came from changing the QUESTION rather than looking harder.

`emptiness.mjs` asks how MUCH is in a zone. That found the airport, which was genuinely bare. It
could never have found these:

    Redwood Hollow   2 kinds   18.1 items/chunk
    Amber Falls      2 kinds   18.6 items/chunk
    Lupine Valley    2 kinds   13.1 items/chunk

**Two kinds of thing each: pine and vergeBloom.** Three hundred pines and thirty flowers per
eighteen chunks. They scored *mid-table* on items per chunk - denser than most of the city - which
is exactly why counting never showed it. Dense and identical is not full. Driving through one was
trees, trees, trees.

One in five trees is now something off the forest floor: a dead standing trunk, a fallen log, or a
thicket. The three things actually under a conifer canopy, all three with models already. Sized
small so they read as understory rather than a second storey - the repetition that matters is at
eye level, where the driver is. **Two kinds to five, in all three valleys.** The same went into the
backcountry trail generator, keyed on the forest gate that was already there rather than on zone
names, so a wooded stretch added later gets it without anyone remembering.

**And I put the understory in the wrong file first.** Added it to divide.js, measured, and the three
valleys were unchanged - they come from earth.js. The divide change was worth keeping on its own
merits, but the lesson is that measuring immediately after a change is what separates "done" from
"done somewhere else".

**`tools/variety.mjs`** asks the other question for good. It is a floor, not a target: a pine forest
SHOULD be mostly pines, it just should not be ONLY pines. It judges only zones with something in
them, because open water and bare desert are supposed to be empty and a check that fires on those
becomes noise somebody turns off.

One mutation of three survives - swapping dead trees for more pines still leaves four kinds - and
that is the check working as designed rather than a blind spot. A floor is not a pin on every type.

130 checks pass.

### Iteration 192b - the understory is there, and my magenta frame was not
Went to look at the new forest floor in Amber Falls, seed 413, clock and car pinned.

**The data is unambiguous.** Eighteen understory pieces stand within seventy metres of that camera
against ninety-two pines, and running `prop()` on each type shows all three draw real geometry:
deadtree in greys, woodpile in browns, shrub in greens. The change is real and it was in frame.

**The magenta frame did not take effect, and I do not know why.** All three types are drawn in the
main body of `prop()` through the same `B` I overrode, the browser reloaded, and nothing appeared in
magenta. Possible shadowing of `B` further down the function, possible module caching - I checked
neither, because the honest answer at that point was that the data had already settled the question
and more probes were spending the user's tokens on my own curiosity.

**What I nearly did instead was worse.** The first screenshot showed grey shapes scattered among the
trees and I was ready to call them the new dead trees. Then I switched the understory OFF and took
the same shot: **the grey shapes were still there.** They are boulders, and deadtree happens to be
grey too. That is the third time this session a thing in the right place was not the thing I added -
the grass tufts at the tree bases, the check that counted grass as undergrowth, and now this.

The A/B with the feature switched off is what settled it, and it is cheaper than it looks: same
seed, same spot, one flag. **When a new thing resembles an old thing, the only honest test is to
turn it off.**

Tree clean, nothing left patched, 130 checks pass.

### Iteration 193 - the same change, in the third place that needed it
Cathedral Woods still had four kinds after the last tick: 234 pines, 26 boulders, 16 flowers, 2 oaks.
I had put the understory in two generators and assumed that covered the woods.

**I stopped guessing which file and read the item's id.** Every item carries one - `4,18/n0`, with
the chunk key `north413` - so the pine told me its own maker: `scenic.js`. That took one query where
the previous two attempts had been a file each. **An id that encodes its origin is a debugging tool;
it only helps if you remember to look at it.**

Cathedral Woods: **four kinds to six**, sixty pieces of forest floor.

**Two conditions came out, both of them guesses wearing caution's clothes:**
- `forest>.25` in divide.js, on a branch only reached where a pine was about to go. "Is this wooded"
  had been decided one line above; repeating it only meant Cathedral Woods sat outside the forest
  ramp's x range and kept its two kinds while the valleys next door got five. **A condition that
  repeats a decision already made is not caution, it is a second place to be wrong.**
- `v<1630` in scenic.js. Measured with and without: no difference in any zone. Gone.

**Pelican Bluffs is still 170 pines and almost nothing else** - its trees come from a fourth
generator. Said plainly and left for a later tick rather than guessed at a fourth time; it clears
the variety floor at 5 kinds, so nothing is failing, it is just thin.

130 checks pass.

### Iteration 194 - the fourth generator, found the same way in one query
Pelican Bluffs: `2,17/p0`, key `pass413` - `pass.js`. One query again, no file-opening.

**Pelican Bluffs five kinds to eight. Cedar Pass six to nine.** Four generators now put something on
the forest floor, across thirty zones.

**Worth saying about the shape of this:** the same twelve lines went into four different files
because four different generators each grow their own trees. That is not duplication to be factored
out on sight - they have different scatter loops, different `add()` signatures and different
coordinate conventions, and the one thing they share is the decision "a pine goes here". If there is
a refactor, it is a helper that answers *what grows at this spot*, called from four places. Writing
that down rather than doing it now, because the change that is already shipped is worth more than
the tidier version of it that is not.

The two zones still at the floor are **Lake (4) and Ribbon Street (4)**, and neither is a wood -
Lake is palms, parasols, docks and boats, which is a coherent resort rather than a monotony, and
Ribbon Street is ten chunks. The variety check holds the line at four for both.

130 checks pass.

### Iteration 195 - a correction, and the understory sized to be seen
**I got a diagnosis wrong three iterations ago and shipped it into the comments.** Correcting it
here, in the code, and saying so plainly.

I claimed the undergrowth at tree bases was "dead in the cache": that third.js builds a tree once at
`x:0,y:0`, so anything keyed on `o.x`/`o.y` never fires, and that **3505 trees had not one bush.**
The cache I cited, `looseGeo`, is real - and it is only for `g.loose`, **things knocked flying.**
Static chunk items go down a different path:

    m.ox=o.x; m.oy=o.y; m.oz=z; m.pose(0); prop(m,o)

The real item, real coordinates. **The hash worked all along.**

What was actually true is the SECOND thing I found and then buried under the wrong first one: a bush
.75 m from the trunk sits under a 9 m pine's skirt, and this camera looks down. **Drawn and hidden,
not never drawn.** The move to groundcover.js is still right, for the reason that survives: at the
drip line where it can be seen, a bush inside the tree's model fails `sizes.mjs`. Corrected in
`groundcover.js`, `models.js` and `tools/undergrowth.mjs`.

**How I caught it:** chasing a different question entirely - why the forest floor made no visible
difference - I read the static render loop and saw it pass the real `o`. The wrong explanation had
sat unchallenged because it *sounded* mechanical and I never re-read the code after writing it.

**And the thing I was actually chasing.** Two screenshots, understory on and off, were identical.
Not caching: a fresh origin on another port gave the same picture, and the browser's own world
reported 20 pieces on and 4 off. **I scaled the understory to 8x8x40 and it was unmistakable** - so
rendering was never in doubt; the pieces were simply too small to pick out from driving height. A
detail you cannot see adds nothing, so they are now 1.1 m trunks, 3.4 m log piles and 2.6 m
thickets, and they read.

**That change exposed a wart:** the woodpile's top layer was snow, unconditionally, because the only
woodpile in the game used to stand beside a cabin in a snow village. Log piles on temperate and
autumn forest floors were all snow-capped in high summer. Snow now needs saying - `o.snow` - and the
snow villages set it: **47 snow-capped, 296 tarped.**

130 checks pass.

### Iteration 196 - checking the rest of the claim, then leaf litter
**First, I went back over the other claims the wrong diagnosis might have infected.** "Props are
cached, so nothing in this path animates" - the reason the flag's cloth, the chimney smoke and the
street steam all live in `eventArt` - turned out to be **true, but true for a different reason than
the one I had in mind.** `third.js` keeps one mesh per chunk and rebuilds it only when the chunk's
version changes. So:

- **Appearance that depends on WHERE a thing is: works.** The render loop passes the real item, so
  `o.x` and `o.y` inside `prop()` are real. A position hash fires normally.
- **Appearance that depends on WHEN: does not.** The mesh is not rebuilt per frame.

That is now stated exactly in `AUDIT.md` and at the flag, with an explicit warning not to reason
about static items from `looseGeo`, which is for debris only. **A vague rule is what produced the
error; the fix is a precise one, not a more careful reading of the vague one.**

**Then the content.** Leaf litter under every tree: flat patches of fallen needles, spread wider
than the bushes and lying on the ground rather than standing on it. A forest floor is mostly litter
and the bushes are the exception. Being flat they read from above, where anything upright at that
radius would be hidden under the canopy - the exact trap that hid the undergrowth for three
iterations, now used deliberately. **One edit in groundcover.js, and it reaches every tree in the
game** regardless of which of the four generators grew it.

**And a name collision caught by running it:** I declared `const LITTER` forty lines below an
existing `const LITTER` - street litter, paper and card and a cup. The file would not load, which is
the cheap version of this mistake. The expensive version is a name that collides silently, which is
why `isOptions` is in this project's list of traps that each cost a session.

Checks that read wildflowers and road shoulders first: both already vary - four flower colours, and
gravel roads already draw a wider edging stroke. **Eight guesses disproved by measurement this
session; the ones that survive are the ones I measured before believing.**

130 checks pass.

### Iteration 196b - litter that reads as litter
Looked at the leaf fall in Cedar Pass, seed 413, and the first version was wrong in a way only
looking would show: **1.5 to 2.7 m patches laid flat on open grass read as door mats.** A rectangle
that size does not say "fallen leaves", it says "tilled soil" - the shape was right for the data and
wrong for the eye.

Four small scatters instead of two big ones, each .6 to 1.3 m, with a second offset square on top of
some of them. **Two overlapping quads read as a drift; one reads as a tile.** That is the trick for
breaking a flat rectangle in a cubey game without adding geometry worth counting.

The forest floor now has four things on it - litter, thickets, log piles and dead trunks - where a
week ago it had grass.

130 checks pass.

### Iteration 197 - five things Robert could see, and the measurements that found each one

Five reports in one go, every one of them about something he was looking at. All five turned out to
be a number set in one file disagreeing with a number set in another, and in every case both files
were internally consistent - which is why every check in the suite passed throughout.

**The dust cloud was four times too big and one colour.** "the big dirt cloud behind us is too big
and blocks off a lot of the charcters car... right now its all one color so it all blends in
together." The spawn size was 3.3 m, which sounded reasonable. But a smoke particle GROWS as it ages
(`third.js`: `size*(1+age*2.25)`), so halfway through its two and a half seconds it passed **seven
metres across** - a cube wider than the road, parked between the chase camera and the car.
`tools/dustplume.mjs` had measured the plume against ITSELF for a year (is the trail bigger than the
body?) and never once against the car it was trailing off. It now measures `widest`, the size on
screen over a particle's whole life, against the 2.14 m width of a sedan. Live in the game: **1.65 m
where it used to be about 7.**

The colour had a second trap in it. Five shades, all lifted toward the light, read beautifully on
grass - and did **nothing at all** on sand, whose dust is `#fff6e0`: five lifts of a near-white are
five near-whites. The shades now run away from whichever end the colour already sits against, pale
dust taking shadow and tilting cool, everything else taking light. The check that caught it reads
every surface's palette, not the one I happened to try.

**The bust was a switch with a hair trigger.** "its away to easy to be surrounded by cops and just
get away by doing bare mimum movments to reset the boxed in thing." Under 3.2 m/s with a cruiser
alongside the bar filled; one metre per second more and it stopped filling AND drained two and a
half times faster than it had ever filled. Rocking back and forth inside a four-car box was a
complete answer to being surrounded. Being hemmed in is a matter of degree now - it takes 8.6 m/s to
break the hold at all - and the bar only drains quickly once you are genuinely CLEAR of them, at
0.74/s against 0.22/s while they still have you. `tools/boxedin.mjs` plays the exploit rather than
checking the constants: ten seconds of shuffling inside four cruisers is now an arrest in 0.8 s.

**On foot you could only run eight ways.** "its like they are limitsed to just up down left right
and diagnolly. we need to have this be professionally done." Forward was 1 or 0 and sideways was 1
or 0, so the pair could only ever name the eight corners of a square. Every angle between them
existed in the maths and no keyboard could reach one. The keys now drive a virtual stick, each axis
travelling toward what is held - and crucially the ramp is applied to the DIGITAL half only, because
a thumb on a real stick is already giving a continuous value and ramping it too would have read as
fixed in a screenshot while putting 190 ms of treacle between a controller and the game. The body
also turns now instead of cutting, and a side-step is 0.82 of a stride where a back-step is 0.62.
Measured in the running game: holding W and tapping A sweeps the walker's real velocity from 107 to
152 degrees through ten directions, seven of them angles a keyboard could not previously name.

**The shot did not go where the crosshair was.** "its like the bullet isnt going dirtectly where the
crosshair is." Nothing about the heading was wrong, which is exactly why every angle check in
`tools/shooting.mjs` passed while he watched his shots land beside what he was pointing at. The
crosshair is the centre line of a camera **4.4 m behind the shoulder and 1.25 m to the right of it**;
the gun is at the shoulder. Two parallel lines a metre apart never meet, so the miss was the same
metre at every range - which reads as the game ignoring you rather than as a miss. The gun now looks
down the camera's line first, finds the POINT the crosshair is on, and fires at that. Live in the
game: the crosshair was on a wall 8.75 m away and the shot landed **0.33 m from it, where the bare
heading landed 7.74 m away.**

**And cars appeared out of nothing.** "i never wanna see cars spawning out of thin air right in front
of me." Two files had to agree and nothing made them: `third.js` washed the world out at 150 m,
`traffic.js` was born at 117 and recycled at **198** - so a car appeared in plain sight ahead of you,
and the same car could be deleted behind you at a distance it was perfectly willing to be created at.
Traffic is now born at 174-210 m, past the far edge of the fog, and kept to 222. The ring got 26%
deeper, so the cap went 52 -> 64 to hold the density - a draw-distance change that quietly thinned
the streets would not have been the ask. Measured live: **30 cars born over twelve seconds, every
one between 175 and 209 m, at 60 fps.**

`tools/popin.mjs` is the one I would keep if I could keep only one. It is a check that reads two
files and holds them to each other, and the fault it catches is the kind every single-file check in
this repository is blind to by construction.

133 checks pass.

---

## Ramps slope on all four sides

Robert: *"also lets make the ramps have diagnol walls on all 4 sides not just the 2."*

The ramp was a tent. It rose along y from both ends to a ridge across the middle, and the two sides
along x were **sheer triangular walls**. What made that worse than it sounds: **a ramp is not a solid
block.** `block:!!mat` in `world.js`, and a ramp has no material - so driving at one of those walls
did not stop the car. `ramp()` planted the car on whatever height was under its nose, and from the
side that height was already the full 1.55 m. Measured, driving a sedan at 24 m/s at the old ramp:

| from | what the old ramp did |
|---|---|
| south | 10.2 m/s of lift, 6.5 m up, 37.9 m of air - the one approach that worked |
| north | 3 m/s and nothing else. Touching the north lip set `ramped`, and the launch test (`a.y - o.y > l/2`) was true on the spot, so **arriving** fired the launch and then forgot the ramp |
| east, west | **teleported 1.55 m upward in a single tick**, no lift, no jump |

It is a low four-sided mound now - up from every edge to a 1.06 m square lip - and the box is square,
**5.9 x 5.9 x 1.55** (was 4.2 x 5.9), so the climb is the same whichever way you come at it. Through
the new code, from all four sides at 24 m/s: **10.2 m/s, 7.23 m up, 38.97 m long, identical to the
centimetre.** At 8 m/s off the throttle: **3 m/s, 2.11 m up, 3.23 m**, again all four the same. The
climb the slope is worth is 0.64 m per metre travelled, where the tent's ends were 0.53 and its walls
were a vertical metre and a half.

**One formula, in one place.** `rampTop()` in `city/physics.js` is the surface; `models.js` builds its
four faces out of it and `game.js` rides it. That mattered because the old pair could drift: the model
drew a tent and the physics described a tent, in two separate expressions, and nothing compared them.
`tools/ramps.mjs` now paints the ramp into a recorder, turns the triangles it gets into a height field,
and compares that field with `rampTop()` over 1681 points - **agreement to 0.03 m**. A regex can only
say the right words are in the file. Seven mutations were tried against it and all seven go red,
including "put the box back to 4.2 x 5.9", which the jump numbers alone miss: the launch clamps lift
into 3..10.2 m/s and at road speed that hides a side slope 40% steeper than the end slope. The check
measures the gradient itself as well as the jump.

**And a pine in the middle of a ramp is a post you hit halfway up.** 17 of 106 ramps in a sweep of
seed 413 had something solid standing in them, 14 of them pines - squaring the box off would have made
that worse. `generate()` in `world.js` now clears a ramp's own footprint of anything that fits inside
it; a 6 m guard rail crossing one is a railing along a drop and stays.

The model: four sloped faces instead of two, nine treads each with a pale nosing line along every step,
chevrons on **all four** approaches instead of two, orange kerbs up the four hip ridges, a flat lip
plate on top to aim at, and an apron of paint round the foot. 196 triangles where the tent was about
50. Eight variants by `mix()` of the position - stripe phase, two or three chevron rows, lip colour -
so two ramps on one street are not the same ramp.

## Shoot a car for long enough and it blows up

Robert: *"also if you shoot at a car for long enought then it should explode and cause an explosion."*

**It did not, and none of the machinery was missing.** The explosion (`air.js boom`), the fuse
(`a.blowAt`) and the timer that fires it (`game.js fuses`) all worked, and a CRASH lit them. Measured
in the running game first, because guessing at this would have had me rebuilding something that was
already there: holding the fire button took a parked saloon from 100 health to 0 in **1.6 seconds,
eight rounds** - and then it sat in the road, undented, unsmoking, looking exactly as it had at full
health. `blowAt` was never set.

The cause is that three different paths can wreck a vehicle and each had its own copy of "it is dead
now": `game.js damage()` for a crash, `walker.js shoot()` for a shot, `air.js boom()` for a blast.
Only `damage()` had a consequence attached. The tanker was the only vehicle in the game gunfire could
blow up, and only because it has a leak path of its own.

And a second fault underneath it, which would have made the fix look broken anyway: **a car parked at
the kerb is not in `g.cars` at all.** `curb.js` bakes them into the parcel mesh as props of material
`stone`; a shot found a "thing", threw a puff of dust and did nothing. Those are most of the cars a
player walks past.

So:

- **One fuse, in `destruction.js ignite()`**, and all three paths call it. It covers any vehicle with
  wheels or a hull, not just `cls==='car'` - a motorbike and a speedboat have a tank too. Aircraft are
  left out on purpose: `air.js` already smokes them, spins them down and blows them where they land,
  and a ground fuse would go off under one still flying.
- **Shooting a kerbside car unparks it**, exactly as driving into one always has.
- **The damage builds.** A car at 12 health used to look like a car at 100. Now the bullet crumples
  the panel where it went in and the car sheds its bumper, then its door, then a wheel - the same
  `impact()` and `shed()` a crash uses - and `burning()` paints the rest: a pale wisp at half health,
  black smoke and the first flames at a third, properly alight at a sixth, burning hard once the fuse
  is lit. You can see you are winning, and you can see when to get clear.
- **The blast is sized by what is going up** - `.52 + length * .095`, so a bus goes up bigger than a
  mini and nothing needs a rule of its own. The tanker keeps its 2.6.
- **It chains.** A blast that wrecks a vehicle gives it a fuse whatever killed it, and a VEHICLE going
  up also sets alight anything it leaves burning. `curb.js` parks cars 5.6-7.9 m apart, so `CATCH`
  (12, about an eighth of a car) was chosen to reach **6.8 m**: a pair genuinely parked close goes one
  after the other, a roomier pair does not, and a chain cannot run down a block.
- **A mine is not a burning fuel tank.** `boom()` takes a `fire` argument now, like `hurt` before it,
  and only a vehicle exploding passes it. Without that, driving over one mine would set a healthy car
  alight and "three mines are survivable, four are not" would have quietly become "one is a kill".

**The balance is unchanged on purpose.** `DAMAGE` is still 9, so a civilian car still takes **eight
rounds** and a police car ten (its driver gives
up first, and the car it leaves behind takes the heavier civilian hit) - about one and a half seconds of continuous fire, during
which you are standing still in the open. The explosion is the payoff, not a shortcut, and it is its
own risk: the fireball reaches 8.5 m, takes up to 40 health off anyone on foot inside it and knocks
them flat. The gun did not get stronger; the consequence got real.

Live in the game, on foot with the behind-the-shoulder camera: the dent appears on the first round,
the bumper leaves at the third, the door at the fifth, a wheel at the seventh, smoke is up before
that - and the car goes up a second later. A second car parked 6 m away caught, and went **1.78
seconds after the first**, which is the gap that makes it read as a chain rather than one big bang.

`tools/carboom.mjs` fires real shots from the real gun at real vehicles and watches all of it: the
round count, the fuse, the explosion, the three stages of the build-up, the damage and shove on a car
3 m away, a car 30 m away untouched, the player knocked flat, the 6 m chain and the 8 m non-chain, a
mine that does not spread fire, bikes and boats and buses and tanks all catching, aircraft never, and
nothing going up twice. Sixteen mutations were run against it; every one goes red.

## Four lanes on every road

Robert: *"lets make it so that all roads have 4 lanes totoal, two going up two going down, with an
occasional nature divider like bushes or flowers or smthn. similar to the real smashy road."* He sent
a Smashy Road screenshot with it: a wide dark road, a solid white line down each outer edge, yellow
dashes on every lane boundary, nothing else on the asphalt.

**The road did not need widening, and that was the surprise.** A grid road is `TERRAIN.roadEdge`
either side of the chunk edge it runs along, which is **13.2 m**, and a car is 2.14 m wide. Four
lanes of that road are **3.3 m** each: a lane and a half to a car, generous rather than tight, which
is the proportion in the picture. What was missing was the paint and the traffic, not the tarmac.
(Widening was not available anyway. `tools/districts.mjs` already records why: `TERRAIN.roadEdge` has
about seventy literal uses across eight files, `city/ground.js` and `city/world.js` among them, so the
width is a refactor rather than a marking change. Two of those files belonged to other agents this
tick.)

So the change is three things.

**The paint.** `city/roads.js laneMarks()` draws one half of a road's markings in a frame where the
centre line is the chunk edge and the chunk is inside it: nine centre dashes, eight staggered dashes
on the boundary between this side's two lanes, and a solid white line 5.94 m out, just inside the
kerb. Every biome's ground calls the same function for each of its four edges - thirteen one-line
sites in `ground.js` that each used to draw their own centre dashes - so the markings are defined
once and a road in the desert is marked like a road downtown. The run stops 8.7 m short of each
corner, which is the junction, exactly as the old dashes did.

Two things were found by looking rather than by reasoning. The staggered lane dashes ran 1.16 m past
the end of the run into the junction, because half a pitch of stagger needs one dash fewer. And **a
district's road signature is painted over the whole carriageway**, so the Old town's cobbles and the
Strip's blown sand buried the markings underneath them - drive through the Old town and there were no
lane lines at all, and there had been none before this either. Paint is the last thing that goes onto
a road, so it is painted again after the surface.

**The traffic.** `city/motorists.js` holds the two lane middles (`lanes(med)`, from the same
`laneOffsets` the paint uses) and `streetLane()`, which keeps right: a car sits in the kerb lane
unless something is parked in it or it is about to turn left, and racers and aggressive drivers hold
the inner one, which is why you see traffic in both on an empty road. Every "2.7" home lane in
`traffic.js` - `civil()`, `bypass()`, `avoidSite()`, the roundabout exit, both spawners - now reads
`a.lane`.

**The lesson that cost the most here:** parked cars sit 5.39 m from the centre line and the kerb
lane's middle is 4.95, so a car that simply kept right would drive into the back of every parked car
in town. The traffic looks ahead along its own lane four times a second and moves over. Getting that
probe right took two goes and `tools/lanes.mjs` found both: the first version added the lane offset to
the CAR's position instead of the road's, which put the probe at twice the offset - out in the verge,
finding trees and bins and calling the lane blocked. The second looked only forwards, so a car drew
level with a parked one, lost sight of it and swung back in with its own back half still beside it.
The probe now runs from the junction back down the road, and the nearest sample is 4 m BEHIND the car.

**The divider.** `city/network.js median()` settles it per road and per block of six chunks - 288 m at
a time, about one road in seven - and `city/curb.js` plants it: bushes 2.3 m apart with flower beds
between them, on a kerbed strip 1.1 m either side of the middle that the paint draws instead of a
centre line. It is `stone`, not `leaves`, because a divider you can smash through in a hatchback is a
painted line with twigs on it, and because `world.clear()` - which is how the traffic decides whether
a path exists - only counts stone and metal. The lanes on a divided road shuffle out to 2.48 and 5.23
and it gets no kerb parking, because a parked car would be standing in the moving lane.

Three things about it had to be learned the hard way, all three caught by `tools/lanes.mjs` measuring
the widest hole in the world and failing on one a vehicle could fit through:

- **Skipping a bed leaves a hole you can drive through.** Where a crescent crossed the road the beds
  were skipped one by one and left a 13.6 m opening. A stretch that cannot be planted end to end is
  abandoned instead, and the road is left as an ordinary one.
- **Spacing is a distance on the ground, not along the chunk's own ruler.** Where the street lattice
  bends a road, stepping by `t` stretched the beds to 1.43 m apart, and the narrowest thing in the
  game is a 0.86 m motorbike.
- **The junction opening is measured to where the junction IS**, which on a bent street is not the
  chunk's nominal corner.

**What this moved that had nothing to do with lanes.** `tools/curb.mjs` rails an observer up an
Orchards street and asserts a car passes it at least every 7 s. It railed at 2.7 m from the centre -
which used to be the lane and is now the painted line between two lanes, where nothing drives - and
read 7.3 s from there against 6.5 from the kerb lane. It rails in a lane now. `tools/alignment.mjs`
and `tools/roadplan.mjs` both asserted the lane was 2.7 exactly; they hold it to the lane table
instead, and roadplan measures the car holding the kerb lane to within **5.6 cm** over 144 m.

`tools/lanes.mjs` checks the lot: the markings on all four edges of a chunk, that the traffic's lanes
are the middles of the painted ones and wide enough for a car with room, that dividers are occasional
and run in stretches, that the planting blocks and opens at every junction, and that a car gives up
the kerb lane for a parked car and takes it back afterwards. Thirteen mutations were run against it and
every one goes red.


# Water you can drown in, and a reef under it

Robert, with two screenshots: "i dont like how even if they are in the water and not moving they just
stay in this stupid pose with their arms out. also the cops dont even swim they just walk on water. we
need this water to actually be realsitc. what means drowning if you dont swim and also being able to
swim under water and see fish and coral and stuff like that. i want the water sections to be
3dimensial and filled with life."

Four faults, and they were four different files.

**The treading pose** (`city/crew.js`). The still branch of `swimPose` set both arms to a fixed Euler
that - worked out rather than eyeballed - put each HAND ABOVE ITS OWN SHOULDER. It was a T, with a
0.35 rad wobble on it, and `m.body.position.y=0` every frame, so nothing on the body moved at all.
There was also no blend: `moving` picked one pose or the other, so the first frame of a key press
threw the body from a crucifix into a racing dive. `swimPose` now returns 0..1, travels at
SWIM_BLEND a second, and interpolates every number across it - including the two the renderer needs,
how far the body is tipped and how deep it floats. The hands scull low and forward in a flat figure
of eight and never break the surface; the legs run an eggbeater; the body rises and falls 11 cm on
the swell. A squirrel's tail is laid back along the water instead of standing up out of it like a
sail - at 1.02 rad upright and **2.62** in the crawl, because the body is itself pitched 1.12 forward
by then and mixing toward the upright figure stood a transparent tail straight up out of the sea.

**How deep it floats** (`third.js`, the swimmer block). 0.88 m on a 1.15-scale fighter leaves the
chest, the hips and both feet in the air. It is 1.02 treading and 0.46 in the crawl now, which puts
the waterline under the chin, and there is a ring of foam where the body breaks the surface - without
it a swimmer reads as hovering, because this water is clear enough to see straight through. See the
new AUDIT.md note on the two water levels: that is the whole reason the old depth looked fine in a
lake and absurd in the ocean.

**The police** (`city/foot.js`). They had no notion of water whatsoever - `footStep` asked the world
for a floor and the sea was one. They SWIM now, at 42% of their walking speed, low in the water, in
the same crawl the crew use. Swimming rather than turning back at the shoreline was a choice: turning
back looks fine from the beach and would make every stretch of water in the world a place the police
cannot follow you to, which is a free parking space two steps from any chase. Nobody cuffs anybody in
open water, though - the grab and the dog only work when both of you are dry, so what the water costs
you is breath, not freedom.

**Drowning** (`city/walker.js`). There was a comment saying "deep water: you can swim a little, not
for long" directly over the line `w.wet=0`, and `w.wet` was never anything else - so you could swim to
the far side of the ocean and arrive fresh. `w.wet` turns out to be the number `main.js` already draws
the red **"Deep water!"** bar from, for anyone on foot, at `w.wet/2.6`; it was drawing zero for ever.
Now: 26 s of breath at the surface, 2.2x that under it, the bar starts to fill after the first fifth
of a lungful, the game says so out loud twice, and the breath running out drains 11 hp a second. A
full fighter therefore gets 15 s before the first warning, 11 s between the warning and the first
harm, and 9 s of swimming after that - and no single step ever takes more than a tenth of a hit
point. Out of the water the breath comes back in about seven seconds.

**Underwater.** Hold the jump key (or look down and swim) and you go under, to 5.2 m; let go and you
float back up, because a body does. Out of breath you sink whether you like it or not. The camera goes
with you, the horizon and the sky stop being drawn, and `city/sea.js` grows a reef: a sand bed 8.2 m
down, coral in six kinds and six palettes, weed that sways, starfish, shoals of fish circling, specks
drifting up past you, the surface seen from beneath, and two domes that decide how far you can see.
The outer dome is **solid**: a transparent one at .93 still left a ghost of the city on the shore
hanging over the reef, because the chunk meshes know nothing about being underwater.

None of the reef is a world item and none of it is streamed - there is no sea bed in this world to put
it on (AUDIT.md) - so it is generated from the seed and the position in `city/sea.js`, which needs no
renderer, and `tools/reef.mjs` can therefore inspect every piece of it. Nothing on the bed is wider
than a 1.9 m fighter, which is what makes the diver look the size they are.

`tools/swimming.mjs` (15 mutations, all red) and `tools/reef.mjs` (10 mutations, all red). The one
worth naming: `sync()`'s focus body is `f`, and the crew loop declares its own `f` for the fighter
model - so `b===f` was false every frame and the reef was built and never drawn, silently. Both the
AUDIT.md note and `tools/reef.mjs` now fail on it by name.

---

## The country road's twenty-two models, renovated (city/verge.js)

Everything `vergeModel()` draws, which is every made thing beside a road out of town: the edging
(fieldfence, drystone, sandfence, candyfence, wirefence, hazardrail, willowrow), the furniture
(markerpost, snowpole, linepole, zonesign, busstop, postbox, bale, vista) and the set-pieces
(roadbarn, silo, windpump, firetower, logstack, farmstall, hedgewreck). Measured over 2,401 chunks of
seed 413: **10,681 boxes before, 25,831 after** - 4.4 per chunk to 10.8, which is where
`models-barriers.js` left the barriers (11.1). Worst chunk 181 -> 268. Of the 44 type/style variants,
**eighteen were under Robert's five-colour floor** before this and none are now; the whole range is
5 to 10 with the snow cap counted.

**The box budget, because this category is the one where it bites.** `models-barriers.js` worked the
same trade out and spent six boxes on each of 3,493 concrete parapets and twenty-six on each of 130
graveyard railings. Here the repeated units are the marker post (808 in the sweep), the field fence
(427) and the power pole (316), and they got **8, 12 and 13** - while the things there are a handful
of got 21 to 38. The marker post is the interesting one: at 808 it sits between the parapet and the
railing, but unlike a parapet it is the thing the car passes **within a metre of**, five times a
chunk, so it is worth eight - and what actually fixes eight hundred identical posts is not the eighth
box, it is that no two of them are the same eight.

**What it costs in frames: measured, not assumed.** On the country road at seed 413 (1158,-1100,
Fields - drystone wall, marker posts and a pole line in view) the renderer draws **448,194 triangles
a frame at 60 fps**; the city centre at 0,0 draws 377,316 at 52. The renovation added 187,182
triangles across 2,401 chunks, which is 78 a chunk, or about **3,800 of those 448,194 - under 1% of
the frame**. `look.mjs`'s fps is too noisy on a swarm machine to read finer than that: the identical
shot of Lollipop forest came back 40 and then 54 on the same build.

**Nothing is drawn from one recipe any more.** Every model varies by `H(o,k)` = `mix()` of the
position on a quarter-metre grid, with every field pulled out using `>>>`. `drystone` is the one to
look at: it already had 30 boxes and 5 colours and passed the standard, and all 83 walls in the world
were nevertheless THE SAME WALL, because each stone's grey, height and set-back came off `k`, its
index in the run. Stone 7 of every wall was the same grey, the same height, the same amount proud of
the line. Meeting the standard and being identical are different things, and only one of them is
checkable by counting.

**Two engine bugs found by counting boxes, both written up in AUDIT.md.** The wire fence's posts were
drawn from 0.95 m to 2.85 m - `z` is the bottom of a box - so every army-base perimeter fence had a
metre of daylight under it. And the snow pole's branch sat BELOW `vergeModel`'s
`if(o.type!=='linepole'&&o.type!=='markerpost')return false`, so it never ran: every snow pole in the
game was being painted by the generic `else` at the end of `prop()` as one brown-orange box with two
stripes. Both were invisible to every check in the repository, and both showed up instantly in a
census that builds each type and prints its box and colour count.

Four mutations, all red: the `>>` trap on drystone's grey (32 boxes -> 25-31, stones silently
undrawn), the whole field-fence palette folded to one timber (7-9 colours -> 1), the snow pole's
guard put back (13-15 boxes -> 3), and the wire fence's posts floated again (caught by name). Worth
recording: **folding only the three timber colours of the field fence left it at 5 colours and would
have passed a five-colour floor.** Once a model has a dozen parts the palette floor stops being a
sensitive detector; the box count and the per-position colour UNION are what catch a regression.


## The nature divider was planted across three of the game's own ways

`tools/metro.mjs`, `tools/midnight.mjs` and `tools/underground.mjs` were all red, on three features
that have nothing to do with each other, and all three named the same offender: a blocking `shrub`
1.7 m across with `/med` in its id. A census over the route polylines put numbers on it - **699
blocked samples on the midnight courses and 17,714 on the underground street route across 64 seeds,
and every single one a shrub** - plus **56 of 500 seeds** whose Lantern Alley had one standing in the
corridor `metro.mjs` walks.

One cause: the divider from the four-lane work. `city/curb.js planting()` lays a kerbed hedge down the
centre line of about one road in seven, and the centre line of a road is a chunk edge - which is
exactly where `midnight.js course()` and `underground.js route()` lay their polylines, and where the
alley landmark's own through-way meets the road at each end.

**It is a placement bug, not a check that drifted, and the thing that settles it is the rival.**
`underground.js drive()` holds its non-contact rival at **1.55 m** off the middle, and swings to 1.6
the other side to pass traffic. A 2.14 m car at 1.55 m spans 0.48 to 2.62 m; a bed spans ±0.85. The
rival drives through the hedge for the length of every divided stretch. (The tempting opposite reading
- that the polyline is only a reference and the player drives in a lane - survives the gates, which
are 10 m across and none of 832 of which landed in a bed, but not that.)

The fix is the escape hatch the feature already has. A stretch that cannot be planted end to end is
abandoned and the road goes back to being an ordinary four-lane road, because a divider with a
car-sized hole in it is worse than no divider. That refusal now also covers a chunk one of the game's
own ways runs through - the city stops from `cityDirectory()` and the night routes from their own
generators, never a list of names typed out here. It sits in `open()` beside `overlays()` rather than
inside `planting()`, because `divided[]` is deliberately a pure function of the two chunks either side
of a road: both of them paint half of the same kerbed strip, and `planting()` returning a failed bit
clears only its own chunk's half. Cost on seed 413: **131 painted chunks to 118, 1033 beds to 955** -
one divider in ten given up, and `tools/lanes.mjs` still counts 67 planted stretches.

Four mutations. The way test taken out of `open()` - the code as it stood - turns all three red. The
night routes dropped, keeping the city stops: midnight and underground red, metro green. The city
stops dropped, keeping the routes: metro red, the other two green. Both halves are load-bearing and
each is caught by the check it belongs to.

**The two things learned the hard way**, both now in `AUDIT.md`: a `const` imported across a module
cycle cannot be read at the top level (`const WAY=MEDIAN+BED` beside the other constants threw
`Cannot access 'MEDIAN' before initialization`, but only for entry points reaching `curb.js` first -
so two of the three checks were green and the third died on the import); and a mutation that stays
green is information. The first version reserved a margin round each sample; collapsing it to zero
left all three green, because reserving *either* chunk beside a road turns that road off. It was code
nothing could test, so it came out instead of being left in as comfort.


## The Orchards went quiet because the breakdown was parked on the chunk grid, not on the road

`tools/curb.mjs` drives an observer 182 m down the kerb lane of an Orchards street and records the
longest stretch with nothing passing within 15 m. The limit is 7.0 s and it had been reading **11.0**
- which is the whole sample window: on seed 413 not one moving car came within 15 m of the observer
in eleven seconds.

**The obvious reading was that four lanes had thinned the traffic**, the same cars spread over twice
as many lanes, and it is wrong. Suppressing nothing but the roadside incident (`g.life.next` held
out of reach) on the tree as it stood took the same street from 11.0 s to **6.0** - and 6.5 is the
number the check's own comment records from the kerb lane when it was written. Nothing was wrong with
the spawn rate, the cap or the lane assignment. Doubling the traffic target and the cap on the broken
tree does drag the reading down to 6.7, which is worth knowing: traffic density can MASK a jam, and a
reading that responds to density is not thereby a density problem.

**What was actually wrong.** `neighborhood.js incidentStep()` placed the stricken car at
`Math.round(p.x/48)*48 - 3.7` - 3.7 m from the middle of the **undisplaced chunk grid**, used
straight as a world position. Two separate things were stale in that one line. 3.7 m was one lane's
width on a two-lane road and is the painted line between the lanes on a four-lane one; and the grid
is not the road - `alignment.js` displaces every street away from it, by a couple of metres here and
there. Measured over 1009 road chunks across all eight street zones, the old line put the casualty
**in a lane 22% of the time and across the line between the two incoming lanes 74%**, and on the
streets the check samples it landed anywhere from 1.0 m to 4.3 m off the centre line. 1.0 m is the
**inner lane** - the through lane - and the kerb lane beside it is where the cars are parked, so
there was nowhere to go: the queue behind it never cleared and that side of the street stood still.
Fixed offsets, projected onto the road, show the same thing from the other end: a casualty at 1.65 or
2.7 m reads 8.1 s and fails, at 3.3 to 4.95 m reads 5.0 s and passes.

So the incident now stands in the **kerb lane**, from the same table the paint comes from
(`roads.js laneOffsets` by way of `motorists.js lanes`, so a divided road gets that road's kerb lane),
and the position goes through `project()` like every other road position in the game. It lands in a
lane on 100% of those 1009 chunks and across the line on none of them. The response van goes 10 m
along the same lane in the same frame. It is placed exactly as often as before - 13 incidents over
480 s of driving on eight streets, both ways - so the feature did not get rarer, it got put where a
car with its hazards on belongs. **This was never an Orchards problem**: the placement is the same
line of code in every zone, Downtown included, and the sweep above is every street zone.

While in there, the overtake planner had the same two-lane number in it. `traffic.js bypass()` only
considered a car within 1.6 m of **2.7** and only looked for an obstruction at 2.7, which on a
two-lane road meant "in its lane" and "in my path" at once and now means neither: a car in the kerb
lane at 4.95 was 2.25 m outside the window and **could never plan a pass at all**. It now asks whether
the car is anywhere on its own carriageway (the kerb being the kerb lane plus half a lane, off the
same table) and whether the obstruction is in that car's own path. Over six 30-second runs that took
passes planned from **2 to 13**, ten of the thirteen from the kerb lane, and cars left standing at the
end from 33 to 26. It does not move the check either way - reverting it alone leaves the check green -
so it is here on its own measurement, not on this one.

**Mutations, each on an `rsync` copy, each confirmed to have applied.** Control green. The placement
back in the grid frame: red, 11.0 s - and back in the grid frame *with the kerb lane number*: still
red, 11.0, which is what proves it was the frame and not only the offset. The casualty moved to the
inner lane: red, 8.1. Half the traffic: red, 8.0. No incident at all: green, so the check is not
simply allergic to the feature. The overtake planner back on 2.7: green.

**Tried and dropped.** Teaching `civil()`'s kerb-lane probe to see stopped CARS as well as parked
props sounds like the general form of this and measures worse: cars left standing went 26 to 33,
passes planned 13 to 9, and two detours crossed the middle where none had before. It pulls cars out of
the kerb lane for anything stationary - a car at a light, the queue itself - and leaves them out of
lane, where the pass planner cannot help them. Also dropped: letting a car that has already stopped
closer than 13 m plan its way out. It does unstick cars, but `tools/traffic.mjs` holds the opposite
rule over three gaps on purpose - pulling out from beside a standing car is how you scrape it - and
the game's answer to that deadlock is the 8-second stuck-and-reverse in `decide()`.

**Two things found and not fixed.** `local()`'s comment says drawing one lane and giving up on it
measured a 5.2 s gap becoming 7.7; with the loop cut back to one lane today the check reads 5.0 and
6.4, so that mitigation is now worth nothing by this measurement and the comment's numbers no longer
reproduce. And the hole is not gone from the world: over 47 rails that stay on a road the whole 13 s,
seven still read 7.0 s or worse and the worst is 8.9 - before the fix it was nine of 47 and the same
8.9. The check samples two streets; those two are now 5.0 and 6.3.


## The mountain's guard posts, moved off the road they guard

`tools/backcountry.mjs`: `post near gate 18`. It arrived labelled as more of the divider work - a prop
standing in a route - and it was neither the same generator nor, in the end, a prop standing in a
route. The census came first: **one** blocking overlap across four seeds and both freight runs, a
`post` from `city/mountain.js` (id `7,6/m15`), and **0 of 8,480** guard posts in forty seeds standing
inside the serpentine. The divider fix was reverted to be sure, and the check failed identically with
it gone.

What the measurement actually showed: the truck was **2.70 m** from a 6 m road's centre line - on the
road, at its outer edge, on a hairpin - and the post was **4.05 m** out. All four seeds squeeze past
that same post with 0.155, 0.124, 0.068 and **-0.003** m of slack. The check's cushion is `o.w/2+1`
from the car's *centre*, which for a 2.14 m truck is 7 cm tighter than the truck's own body, so seven
centimetres of slack was seven centimetres from a real collision. `mountain.js` and `freight.js` had
not changed since Dec 18 and Dec 21; `game.js` and `physics.js` had changed that day. **The world did
not move - the truck's line did**, onto a margin that had never been more than a few centimetres.

The fix is in the placement, and it is two things. The shoulder is derived rather than typed: a post
stands clear of the carriageway by its own half-width, plus half the widest car in the game, plus half
the post, so nothing a car can be - the tank included - can touch one while using the full width of
the road. And it is a distance to **the road**, measured with `onRoad`, not a distance along a
segment's normal: a constant offset from the chords lands inside the true offset curve, so the 4.3 m
that was asked for came out as 4.05 at the tightest bend, which is precisely where a vehicle runs
wide. Each post steps outwards until `onRoad` agrees, and is dropped only if it cannot be made clear -
and because `onRoad` measures the nearest leg, that one test also stops a post being pushed out of one
bend into the switchback above.

Result: the binding post moved from 4.05 m to 4.97 m, and the worst slack across the four seeds went
from `-0.003 … 0.155` m to **`0.639 … 0.897`** m. The rail is not holed by it: walking the road metre
by metre, the longest unrailed run is 31 m before and 32 m after - the same stretch, pre-existing -
and coverage goes 90.4% to 85.9%, for 132 posts out of 2,544.

Mutations, control first (the original placement restored verbatim: red, as it must be):

- the step-out loop removed, the post placed at the new distance along the normal and never measured -
  **red**. This is the half that matters: enlarging the number is not what fixes it, *measuring* is.
- the clearance taken from the narrowest car instead of the widest - **green**, and reported as green.
  Anything from about 4.1 m up passes; the original failed at 4.05. The derivation earns its keep by
  saying what the number means and by moving if the road or the cars do, not by being load-bearing.
- the road-clearance test put back behind `M.alpine`, as it was - **green**, because `preserve()` is
  the whole of a massif's existence condition, so **every massif in this world is alpine**: 60 of 60
  sampled. The `M.alpine?6:7` road width and the non-alpine branch of the overlay above it are
  unreachable code that no check can exercise. Worth knowing before anyone trusts a green run there.

## Feeling the geography: the ground under the wheels

The world got hills. The car could not feel them, and it could feel something that was not there.

`game.js Getaway.terrain()` took **one terrain sample under the middle of the car** and got three
things out of it: how the body sits, gravity along the slope, and whether the car has left the
ground. `ground()` interpolates 4 m cells as triangles, so its slope steps at every triangle edge -
7.5 of them a second at 30 m/s - and the launch rule was *the per-frame change in the ground's rate
of climb*, which is exactly the speed times that step. Measured over 34 real straight roads:

| seed 413 + 4242, 34 straight roads, 30 m/s | before | after |
|---|---|---|
| take-offs per km (the real loop) | **3.92** | **0.00** |
| take-offs per km on the hills this update added (notflat's own walk) | **10.59**, 1 on gentle ground | **0.78**, 0 on gentle ground |
| at 42 m/s | 7.54 | 0.78 |
| body pitch rate, rms | 0.105 rad/s | **0.064** |
| what the suspension does on tarmac | **0.000 g - dead still** | 3.7 mm rms, 9 mm peak |
| the smallest single slope step that launches you at 30 m/s | 3.3% | **15%** |
| a 90 m crest between two 11% grades | never launches, at any speed | 42 m/s |
| terminal speed up / down a 10% grade | 47.9 / 51.6 | **46.8 / 51.8** |

Three functions in `physics.js` now, called once from `terrain()`: `axlePose` (the contact plane
under the four wheels), `slopePush` (gravity, 14 along the car and 9 across it - the climb is free to
steer against and the camber is not), `crestLift` (v squared over the radius of the crest against
gravity; it keeps the vertical speed it had and arcs, instead of being punched upward by the size of
a slope step). Same number of terrain samples as before; 1.10x the cost of the block it replaced,
which is 0.17% of a core at 60 bodies.

`dynamics.js ride()` had nothing to do on tarmac at all - `loose` has no entry for a road - so the
body sat still on every paved surface in the game. It now breathes on the **change** in `axleLift`,
the axle chord rising and falling against the point under the middle, with the slow mean taken out
and the rest clamped to 2 cm. Millimetres downtown, centimetres on a rolling country road, and
nothing at all knows which is which. Off the tarmac, `GRIT` gives each loose surface its own
rattle instead of the one figure they shared.

And on a grade the car's own weight now sits on the downhill springs - nose up climbing, nose down
descending, 2.3 degrees across a 10% hill, on top of the tilt it already takes from the road. The same
angle is what `feel.js drivingSound` reads for engine load, so the engine sounds like it is working on
the way up without one line anywhere that knows about hills. The first check written for it **passed
with the feature deleted**: it drove each grade at a held speed, climbing needs more throttle, and
more throttle pitches the nose up by itself - so it was reading the cruise control. It measures with
the throttle shut now, which is the only state where nothing else writes the pitch target.

`tools/notflat.mjs` had a longhand **second copy of the launch rule** in it. It calls the real one
now. `tools/ridefeel.mjs` is new and holds the car's side of all of it; seven mutations, control
green first and again after, each one red and naming the right thing.

## The map learned that the world has height in it (city/relief.js)

The terrain overhaul gave the world real intermediate-scale hills, and left every map in the game
drawing it as a flat plan. That is worse than an out-of-date map: you glance at the minimap, see a
street, drive at it and meet a hillside. Measured at seed 413, the paper map over The Heights was
covering ground with 61 m of relief in it and showing not one pixel of difference.

`city/relief.js` is now the single place that turns height into map ink, and all three map surfaces
read from it:

- **The minimap** gets hillshade plus a weak height tint, and a badge saying how high you are with a
  chevron when the road under you is climbing or dropping. The tint is deliberately weak there
  (`tint:.34`): everything inside a 138 m circle is at much the same height, so a full-strength ramp
  is a flat wash that buys nothing and costs the block-against-street contrast you navigate by.
- **The paper map** gets hillshade, the full tint, contour lines every 10 m, and a legend with
  numbers on it, so a player can read a height off the map and see one district sitting below another.
- **The 3D map's painted ground** gets the tint and the contours but NOT the hillshade - that ground
  is a real heightfield with its own sun on it, and a second hillshade painted into the texture reads
  as dirt rather than as depth.

Three things in it are worth keeping if anyone rewrites it.

**Highlights are weaker than shadows (`RELIEF.lit`).** The first version used a symmetric hillshade
and the minimap came back washed out: white laid over a dark road lifts it far more, in proportion,
than it lifts a pale block, so a symmetric shade quietly flattens the one contrast a player actually
uses. Shadows at full strength, highlights at 0.55, and the road grid came back.

**A map seam is the same bug as a mesh seam.** Tiles are baked once and kept, and they have to agree
where they meet without talking to each other. Three things make that true: the texels sit on a
global lattice so the boundary texel belongs to both tiles; every texel's slope is a central
difference, which needs a sample one cell OUTSIDE the tile (drop that and the edge texels use a
one-sided slope and the map grows a faint grid of lines down every chunk edge); and the image is
drawn half a cell proud and clipped back, so the outermost half-texel - the only part a canvas clamps
rather than interpolates - is never the part you see. `tools/mapheight.mjs` compares the shared rows
byte for byte, and the mutation that removes the margin is caught on the first tile it tries.

**Bigger tiles are cheaper both ways.** The first cut was one tile per chunk; the minimap paid 36
clipped drawImages a frame and 0.2 ms. Two chunks a tile took it to 16 and 0.1 ms, AND cost fewer
height() samples per unit area, because the one-cell margin every tile needs is a smaller share of a
big tile (1.41x overhead at 16 cells against 1.89x at 8).

Measured, seed 413 at 240,240, against the same tree with the three call sites removed:

| | before | after |
|---|---|---|
| minimap draw, settled | 0.1 ms | 0.2 ms |
| minimap draw, worst of 20 on arriving somewhere new (5 places) | 0.5 ms | 0.9 ms |
| paper map, first draw | 3.4 ms | 3.8 ms |
| paper map, redraw | 2.3 ms | 2.8 ms |
| paper map, zoomed out and panned 4 km (first / redraw) | 4514 / 8.2 ms | 4685 / 8.6 ms |
| 3D map, steady state while panning | 0.8 ms | 0.8 ms |
| 3D map, a tile build | 40-124 ms | 75-137 ms |

The minimap redraws 25 times a second, so +0.1 ms settled is about 2.5 ms a second, and the worst
single draw stays under 1 ms because tile builds are budgeted to two a draw. The 4.5 second
zoomed-out map draw is the existing chunk generation and was there before.

## The railway stops lying on the land: cut, fill and a ruling gradient

Robert's note on the reference screenshot was that the **railway tracks lack meaningful geographical
integration**, and he was right in the most literal way: `city/rail.js` sampled the ground under each
sleeper and laid the track on it. A railway is the one thing in a landscape that never does that. A
road is laid *on* the country; a railway *reshapes* it, because a loaded freight will not pull much
over one in fifty, so the vertical alignment is decided first and the earth is moved to meet it.

**What was built.** `railGround(seed,x,y,h,base)` in `city/rail.js`, called from one line at the end
of `terrain.js height()`:

- **The profile.** The land along the centre line, low-passed through a 140 m Gaussian. A surveyor's
  ruling gradient *is* a low-pass filter, and the arithmetic says how much: smoothing a wave of
  length L with a window of sigma multiplies it by `exp(-2*PI^2*sigma^2/L^2)`, so military country's
  600 m roll keeps 29% of itself and its gradient is divided by three and a half.
- **Cut and fill.** `dev = formation - natural`, soft-capped at 2.2 m with `tanh` (a hard clamp puts
  a kink in the profile where it bites, and a kink in the ground launches a car). Positive is an
  embankment, negative is a cutting. The ground is then *lerped* toward the formation across the bed
  rather than offset by it, so the 11.2 m formation is level across - with its own 7.5 cm ballast
  crown, because nothing here is a plane - and the natural cross-fall is left outside the batters.
- **Batters sized off the DROP, not off the cut and fill.** This was worth a measurement. On a
  hillside the line benches in, so the formation can be two metres above the ground on its own centre
  line and seven above the ground fifteen metres downhill. Sized off the two metres the low side came
  out at **1 in 1.1** - a wall of ballast steeper than the hill it was built into. Sized off the drop
  it is about one in three. The cut side is steeper than the fill side (1 in 1.5 against 1 in 2.8),
  which is the difference between digging and tipping.
- **A cess drain** at the toe, culverted away under each crossing.
- **The line comes out of the land** over 72 m at each end of a run, so no run boundary is a step.

**Why the cap exists, and what it costs.** A road crosses this line every 48 m. A real railway
answers that with a bridge or an underpass; this one has neither, so the deviation is capped and the
crossing road is carried onto the formation on a **ramp of its own fill** - a ridge of road
embankment at right angles to the line, which is exactly what a level crossing on an embankment looks
like. The price is at the ends of a run: the Rail line replaces the bay's channel, so a run is
bounded by ocean at both ends, and the shore mask brings the land down ~30 m in ~170 m. No cut or
fill of that size is possible without a viaduct, so the last 200 m at each end is the line following
the country. That is a real limitation and it is the obvious next piece of work.

**Measured, seed 413 / 7 / 4242, over the body of 22 runs** (`tools/rail.mjs`, sections 3-5):

| | the railway | the roads beside and across it |
|---|---|---|
| median grade | **0.80%** | 1.51% |
| p90 | **2.29%** | 16.15% |

**The level crossing is one surface, and the step is zero rather than small.** It is not a tolerance:
the formation the sleepers sit on and the carriageway the car drives on are *the same height field*,
so the difference is between a number and itself. The check reads it through both paths the game
reads it through - the item's own `fall`, which is what the model draws the sleepers on, and
`ground()`, which is what the car stands on - and requires 0.000. It also samples across each
crossing at a centimetre looking for a discontinuity, and drives a car over it at 22 m/s through
`physics.js crestLift`, the same instrument `notflat.mjs` uses rather than a second copy of the rule.

**The track itself was relaid.** The sleepers used to sit ON the ground with the rail above them, so
the whole assembly stood 26 cm proud of the gravel - a model-railway ladder on a board, and 26 cm of
lip at every crossing. Ballasted track is laid IN the stone: the sleepers are now flush, 3 cm proud,
and only 12 cm of railhead stands clear. That one change is what makes a level crossing work.
Around it: a cess either side, concrete cable troughs down one of them (which side is a hash of the
chunk, so the line keeps its handedness), a shoulder kerb down the other, a drainage channel, a
retaining wall at the toe of the cut where the country really stands over the line, timber crossing
panels with check rails, and a milepost, gradient post or relay cabinet one to a chunk. 258-271
boxes, 9 colours.

**Two things this cost finding out.**

- **The first retaining wall was 4.6 m out, standing on the flat of the bed with nothing to retain.**
  The numbers were all fine; the screenshot showed a row of concrete slabs in the six-foot. A wall
  belongs at the toe of the slope it holds up, partly buried in it.
- **A model drawn in lengths comes apart on a gradient**, and no count can see it: each length sits at
  its own height, so one length's top is below the next one's bottom. Eleven pieces on the steepest
  chunk of seed 413, with the right box count and the right palette - the exact failure AUDIT.md
  describes for the solar array. Everything buried is now buried three quarters of a metre deep,
  which costs nothing to look at and holds the model together past one in five.

**Performance.** The corridor is a cached longitudinal profile (one per run) plus a cache of the
centre-line ground keyed by y - which matters because the ground mesh reads 13 x 13 samples a chunk
and all thirteen in a row share a y. Without that cache a rail chunk cost **708 ms** against 133 ms
before any of this existed; with it, rail chunk generation is **indistinguishable from the baseline**
(median of three runs of 24 chunks: 2081 ms with, 2371 ms without, on a machine running a swarm).
60 fps in every screenshot taken.

---

# The way in: a door at a height a person can walk through, on ground that is no longer level

**The door was drawn by three different things and each had its own idea of where the ground was.**
`city/models-*.js` paints a door on the building's own plinth; `city/interiors.js doorArt()` draws a
step and a pair of glass leaves every frame; `city/inside.js doorNear()` decides when "Press E"
appears. Measured on seed 413 before this pass:

| | |
|---|---|
| the painted door, by type | sill .42 m on a house, .34 gable, .30 tudor, .40 cabin, .44 haunted, .52 office, .51 police station, .31 shop |
| what `doorArt` drew | a **3.4 m** shop-glass doorway, with its step, at **ground level**, on **every** enterable building |
| the gap | **8 of 13 types** had the painted door and the step at different heights, worst **.51 m**. On houses the drawn door was **1.37-1.58 m wider** than the one you walk through |

On level ground that is a cosmetic fault you only see on foot. With the terrain this update gives the
city it stops being cosmetic: `city/third.js` stands any wide solid block **on its highest corner**
and fills the wedge under it, so a building's floor is above `ground(o.x,o.y)` by its whole corner
spread - **a mean of 0.92 m and a worst of 5.2 m** across 613 enterable buildings on seed 413. A step
pinned to ground level under a threshold that high is not a step, it is a wall.

### One answer, which everything else asks

`city/inside.js` now holds the whole of "where is the door and how do you get to it":

- **`padTop(seed,o)`** - the top of what the building stands on. It mirrors third.js's highest-corner
  rule exactly, including the `hi-lo>.15` test, and adds **`o.plinth`** - the metres city/civic.js
  records when it raises a building on a foundation. That property is the interface between the two
  files: civic.js writes it, nothing here needs to know how the foundation was built.
- **`DOORS`** - every enterable type's sill, clear width and clear height, as its own model draws it,
  with `glass` for the one case where the model deliberately leaves the opening empty (a **let**
  shopfront, whose middle bay is a gap for leaves that slide).
- **`doorway(seed,o)`** - that table turned into absolute metres for one building.
- **`stoopOf` / `stoopItem` / `stoopsIn`** - the steps the ground in front of the door demands.

`doorArt()` now draws leaves **only** where the model leaves the opening empty, at the size and the
height the table gives. On every other building the model's own door is the door. Two doors in one
opening, which is what it was doing on 309 shops, 115 houses and everything else, is gone.

### The stoop is generated from the ground, not assumed

One item per enterable building: a deck (`type:'span'`) ramped from the ground at its outer edge to
the threshold at the wall, with the treads, nosings and cheek walls drawn on it by
`city/models-spans.js`. The ramp under the treads is why the climb is smooth; the treads are why it
reads as a flight of steps. A riser is 17.5 cm, so a **stoop gets deeper as the climb gets taller
rather than steeper** - pinned to one depth it turns into a ladder the moment a site asks for more
than a kerb's worth of climb. Capped at 4 m out, because past that what a site really wants is a
terraced approach with retaining walls, which is civic.js's work and not a longer staircase.

Measured after, same sweep: **467 of 468 buildings have a way in** (one was already flush), the step
meets its threshold to **0.000 m**, the foot of the flight meets the ground to **0.000 m**, the worst
riser is **0.26 m**, and walking from the street to the door in 8 cm paces **through the same
`deckFloor()` the player's feet use** the worst step up anywhere is **0.08 m**, where a walker can
take 0.60. (The count moves between runs - 613, then 468, with the mean climb 0.92 then 0.88 - because
the terrain and the city are being rebuilt under this work by other agents in the same swarm. The
numbers that matter here are the ones that are zero whatever the world does.)

### Four things this cost finding out

- **A nosing drawn level with its own tread is a staircase of stripes.** Twenty treads with the
  nosing inside the tread's footprint and its top face in the same plane: z-fighting right down the
  flight, invisible from above and unmistakable at eye level. It overhangs the riser below now, a
  centimetre under the tread's top.
- **43 of 214 stoops had something standing in them** - 18 crates, 16 oaks, 5 fences. A flight of
  steps is a thing you walk UP, so `stoopsIn` clears what fits inside one, exactly as
  `world.js clearRamps` does for a ramp. None now, and a neighbouring building that merely overlaps
  one is left where it is.
- **Half of every pyramid had its only door on the wrong face.** `models-venues.js` drew the doorway
  at `side*(l/2)` with `side` hashed off the position, and `inside.js` walks you in at the middle of
  -y. The same fault `models-homes.js` records at the top of its file, and the same answer: the
  extras may move with the hash, the door may not.
- **A shop with a tenant is a different building from an empty one.** `models.js building()` paints a
  solid door panel in an empty shopfront's middle bay and leaves it empty once the shop is let. So
  whether a model draws its own door is decided by `o.shop`, not by the type - and a check that built
  one state and reasoned about the other was wrong about both.

`tools/doorway.mjs` holds all of it: it builds every enterable model and finds the door in the boxes
it actually drew, it drives `doorArt()` with a recorder for a scene and measures every box it lays
down, it walks 613 approaches through `deckFloor()`, and it is a tripwire on third.js's
highest-corner rule - if that changes, `padTop` has to change with it or every step in the game comes
loose from its door.

## People who can walk the new geography (city/walker.js, city/foot.js, city/nav.js)

The terrain gained real hills and **nothing on two legs noticed**. Measured first, on seed 413, over
the forty steepest places in a 1 km square - an officer on foot ran:

| direction | before |
|---|---|
| up a gradient over 15% | 7.13 m/s |
| up 5-15% | 7.13 m/s |
| on the level | 6.99 m/s |
| down 5-15% | 7.15 m/s |
| down over 15% | 7.18 m/s |

Uphill was faster than level, by the rounding. The player on foot was the same: 11.74 m/s up a slope
of 20-40% against 10.17 on the flat. A hillside that a car labours up and a person strolls up at a
constant 12.75 m/s is a painted hill, and no amount of terrain work fixes that.

**What the measurement also said, which is the part worth keeping:** the other three failures this
work was sent to find **were not happening.** 31,902 frames of officers on the steepest ground in the
world, and the worst any of them was off the floor beneath him was **0.000 m**. Nobody floats, nobody
sinks, nobody wades through a hillside. The player on foot was the same - mean 1.7 mm over 37,851
frames, and every one of the 111 frames further off than 5 cm was a body in the air after a car hit
it. The "two grounds, not one" fix for people on foot had already been made: `walker.js` and
`foot.js` both ask `world.inWay()`, and the claim that the old comparison still lived at
`walker.js:147` and `foot.js:41` was out of date. Three plausible failures, all measured, all absent -
the same shape as the rock-collision hunt in `AUDIT.md`.

What was really missing was the gradient, and one thing nobody had looked at at all.

- **`walker.js slopePace`** is Tobler's hiking function: a gentle downhill optimum, falling away
  exponentially either side, with two exponents because a climb costs far more than a descent of the
  same angle. 4% costs 8% of a walk, 12% costs 23%, 20% costs 36%, a 45 degree face 88% - and the
  floor is never zero, so a cliff is impractical rather than a trap. It reads the hill out of the
  `tpitch`/`troll` that `game.js terrain()` has already measured for the body (that matrix is its own
  inverse), so a pedestrian costs no extra terrain sample, a deck's ramp counts as the hill it is, and
  walking along the contour is free. After: officers 1.1 m/s up the steepest ground against 5.5 m/s
  along the same contour; the player 7.34 m/s up a 10-20% street against 9.53 down it. A dog is
  charged half the gradient an officer is (`foot.js DOG_LEGS`), because four legs take a hill better.
- **Two grounds, not one, BETWEEN TWO BODIES** - see `AUDIT.md`. Every body-against-body height test
  compared two `z` values each measured from the ground under its own body, so two people either side
  of a 3 m bank both read 0. 61 of 7,212 grabbing-range frames and 932 of 13,400 officer-separation
  frames were decided on the wrong height, by as much as 2.26 m. `walker.js high()` / `apart()` is the
  answer. The shot path was deliberately left alone.
- **`nav.js` measured every route in plan view.** A route that climbs is longer than its map length;
  over 160 straight 288 m runs the sat-nav was understating by 1.6% on average and by 37 m on 288
  (13%) at worst. `routeLength()` walks the polyline and adds what the ground does along it, sampled
  every 24 m - 0.41 ms for a 5 km route, against the 0.35 s between recomputes.

`tools/footslope.mjs` is the check. Mutation tested; the full table is in the swarm report.

**Two traps it cost to find, both the same shape - a measurement that reads as "no effect":**

- **`footStep` lets officers out of patrol cars while you are measuring.** They arrive wherever their
  car is, standing still, on quite different ground. Averaged in, the speed uphill and the speed along
  the contour both came out at exactly 3.15 m/s, which looks precisely like a gradient model that does
  nothing. Mark the officer you put there and average only that one.
- **An officer in `hunt.phase === 'search'` or `'free'` is not chasing you** (`foot.js lost`): every
  one of them runs to one remembered point instead, so whichever way the quarry is put they all go the
  same way and the two directions measure the same thing. The pursuit drifts into `search` during any
  long run, so a check that drives the game first must say `chase` before it measures a chase.
- And a third, from working in a swarm: **do not build a check on a constant of the terrain while
  another agent is reshaping it.** The steepest gradient in a 1 km square of seed 413 went from 1.6 to
  0.9 between two runs and a finished check started failing on a tree nobody had touched. Set the
  height you are testing on the body (which is where `G` lives anyway) and treat the real ground as a
  bonus case.


## Flat because somebody decided it would be: the airfield, and the list of exceptions

The counterweight agent on the geography overhaul. Everybody else was making the world less flat;
this was the job of making sure the places that MUST be flat still are, and for a stated reason.

**The airport was the casualty nobody was watching.** `city/airport.js` hands roads.js a 124 m line
and roads.js paints a runway on whatever the height field is doing there. That was fine on a height
field with 5 m of swell over 520 m. It is not fine now. Measured over the 124 m of strip, before this
change and with the swarm's terrain in place: **25 of 27 airfields on seed 413 fell more than 2.5 m
end to end, median 14.2 m, worst 35.6 m - a 29% gradient down the runway.** A runway on rolling
ground is a crash.

**The thing that did NOT work, and why it is worth knowing.** The obvious answer is a level platform:
fit a plane to the field, grade to it, batter out. It takes the runway to a 1.8 m median - and it puts
**230% gradient steps on the perimeter roads**, because a 124 m runway in a 144 m area leaves 10 m at
each end and the city's own road is in that 10 m. There is no batter that fits in 3.4 m. Capping the
earthwork by the room available fixes the roads and gives the runway back: on a 27 m hillside the
platform can do almost nothing. **A 3 x 3 chunk area cannot contain the earthworks for a runway that
fills it.** That is arithmetic, not tuning.

**What works is that the zone is called Dry lake.** A playa is a basin, and desert airfields are built
on playas BECAUSE a lakebed is already the flattest ground for miles. So the field does not fight the
hill with a platform - it sits in a shallow bowl centred on its own area, pulling the land 94% of the
way to the field's own plane across the field and fading to nothing 60 m past the area's edge. The
rim is a HILLSIDE, not a kerb, and it is a landform rather than a construction flat. Inside the bowl
the platform then has almost no earth left to move. Measured, seed 413 and 4242, 66 fields:

| | before | after |
|---|---|---|
| runway, usable 104 m | median 4.0 m, worst 14.5 m | **median 1.3 m, worst 3.8 m** |
| taxiway, 112 m | median 4.1 m | **median 1.4 m** |
| apron, 44 m | median 2.0 m | **median 0.55 m** |
| steepest 1 m step on a perimeter road | 26.9% | **10.7%** - the bowl fixed roads that were already on a cliff |

**Three traps, each of which cost a measurement.**

1. **`max(|u|,|v|)` creases along the diagonals.** A square basin keyed on the Chebyshev radius has a
   slope discontinuity down each diagonal of the area, and a change of SLOPE launches a car exactly as
   a step does. `(|u|^8+|v|^8)^(1/8)` is a rounded square, smooth everywhere, two pow calls.
2. **Two adjacent airfields resolved by "take the nearer one" is a seam.** 176% on the perimeter road,
   measured. Union the bowls the way rail.js unions its reaches - `1-(1-a)(1-b)` - and average the
   levels they pull toward. No kink anywhere.
3. **An airfield whose area is partly another district cannot be graded at all.** The hand-authored
   districts take whole columns of chunks back, and `height()` returns through THEIR relief function
   before it ever reaches the airfield - so grading the rest of the area put a 3.7 m step down the
   chunk boundary. Half the airfields are like this. They are left on natural ground on purpose, and
   `tools/flatbydecision.mjs` prints the count so the exclusion cannot quietly become the population.

**`tank` meant two things.** `city/airport.js` placed three items of type `tank` meaning fuel tanks.
`physics.js PROP_VEHICLES` turns every `tank` into the drivable military one, so the airport had three
army tanks on its apron and no fuel farm. `tools/typenames.mjs` could not see it - only one model
function claims the name; the clash is in PROP_VEHICLES, which is a SECOND place a name can be
claimed. The fuel farm is `fueltank` now, with its own model in `city/models-industrial.js`.

**And the list.** `city/flats.js` (`FLAT_BY_DECISION`) is the allowlist-with-reasons for every flat in this world that is
there on purpose - what it is, why, whether it is terrain or structure, and **how far the flattening
extends beyond the thing that needs it**, which is the only number that answers "did you flatten the
county". It is a data module with no side effects so `tools/geography.mjs` and `tools/notflat.mjs` can
read it without running anything, and `flatAt(seed,x,y)` tells a check whether a patch is a declared
exception. Add to that list rather than loosening a check.

## Bushes you drive through, and the bush going everywhere

Robert: *"the green nature road dividers should be bushes that you can drive through and it would
have a cool visual effect as you drive through it showing that the bush went everywhere after being
collided"*.

**The divider no longer blocks.** One line in `city/curb.js planting()`: a bed is `block:false,
mat:'leaves'` where it was `block:true, mat:'stone'`. That is the whole of "it must not feel like a
collision" - `city/game.js` only resolves a contact against an item whose `block` is set, so there is
no speed loss, no push-out, no yaw and no camera shake, because there is no collision to soften.
`tools/lanes.mjs` asserted the exact opposite until now; the specification changed, the check was not
wrong, and it asserts the new one in the same place.

**The burst is additive: the bush stays standing.** This was the architecture decision and it was
settled with a number. A bush is baked into its chunk's mesh, so it cannot be flattened or regrow
(AUDIT.md, "What a chunk mesh can and cannot do"); the alternative is to draw the divider's plants
per frame, and on seed 413 there are **45 divider bushes within the 125 m the street painter reaches,
81 at the worst spot, at 13 boxes each** - 585 boxes a frame typically and over a thousand at worst,
out of the 4,100 the whole of street life is allowed, paid every frame forever so that the one you
actually hit can lie down. So the bush shrugs it off and throws 30 pieces of itself. That has a
second virtue worth more than an honestly flattened bush: it is **repeatable**, which is the point of
something a player aims at.

**What it is made of.** `destruction.js leafBurst()`: 18 leaves, 6 twigs, 4 clumps of bush and 2
flower heads, thrown the way the car was going, tumbling, under a gravity of 17 m/s² so they fall
rather than float, landing with two quick hops and shrinking away at 2.4 s. The colours are not a
palette of its own - it asks `models-planting.js shrubPalette()` with the bush's own position and
gets back the four greens, the bloom and the twig brown **that bush is drawn in**, which is what
keeps it from reading as the dust plume. Nothing is stepped: each piece is a closed form of its own
age, so the painter running once per chunk rather than once per frame does not matter.

**Two call sites, one burst.** `happenings.js brushThrough()` notices a car's own footprint sweeping
a plant that does not block (which is how the divider is met), and `destruction.js wreck()` bursts
any plant smashed anywhere else in the world. Both call the same function, so a bush on a verge and a
bush on a divider come apart the same way.

**The first version was drawn by nobody, and it was not the effect's fault** - see AUDIT.md, "A
per-frame effect keyed on the square its coordinates fall in". **And the leaves were too small:** 13
to 26 cm is the right size for leaves and it photographed as confetti. A quarter of a bush is 46 cm,
and a bush coming apart into quarters is what "the bush went everywhere" looks like from a car.

`tools/bushburst.mjs` holds all of it, and eleven mutations of it were tested on a copy - the divider
blocking again, nothing noticing the pass-through, the painter not drawing, the square test, one
colour of mine, no gravity, no cooldown, three leaves instead of thirty, no tumble, no fade - and all
eleven went red.


---

## Water decides first: `city/hydrology.js`

**The problem, measured.** `terrain.js` said "water sits at 0" and meant it literally - near any chunk
with water in it the land was pulled down to zero, and the chunk's own ground mesh, painted blue, WAS
the water. So every river, canal and lake in the world stood at exactly the same height, and a river's
surface was whatever the off-road roll happened to do to it. On seed 413 the medieval river's surface
wandered between -0.445 m and +0.508 m over its 1,152 m length and CLIMBED 6.96 m in total. It had no
downstream end. Nothing in the repository had ever asked whether it did.

That is backwards from how a landscape forms, and it is a large part of why the world read as a plate
with wet patches in it. Water is what a landscape is legible BY: rivers run downhill, they collect in
basins, and everything civilisation does afterwards is a response to where the water already was.

**The shape of the answer.** One new module decides where water stands, and `terrain.js` brings the
land to meet it. Still water - ocean, sound, bay, lakes, oasis - is the datum, 0. Everything that flows
stands above it and runs down to it.

A watercourse's profile is built by ACCUMULATING POSITIVE FALLS away from its mouths, never by
evaluating a curve, and that is the whole safety argument: there is no arrangement of the seed that can
make the result run uphill. The level at a node is how far it is, in fall, from the nearest mouth - and
a mouth is a fact about the world (a chunk of the column adjoining still water), not a number. One rule
produces every case:

- one mouth, and the water climbs away from it the whole length: a river;
- two, and the two climbs meet - a DIVIDE, which is what a corridor crossing a watershed really holds:
  two rivers running opposite ways to two different seas, with a col between them;
- two, and a canal, whose falls are all at locks: the same shape is a staircase of level pounds climbing
  to a summit pound, which is how a canal crosses a watershed;
- none, and the seed picks which end it sinks into.

Rivers get pools and riffles (the fall per chunk runs from a quarter of the average to one and three
quarters of it) and about one chunk in seven takes its fall at a weir. Canals hold a dead level for five
or six chunks and give up 2.2 m at a lock. Both now have the structure standing in them - `canal.js`
draws the lock, `riverside.js` the weir - because a step in open water with nothing explaining it is the
same unexplained thing as a flat plain.

**Measured after, same instrument, seeds 413, 7 and 2 (41 watercourses):** 338 m of fall downstream,
**0.000 m of climb**, worst single 4 m step 0.0000 m. Water level across its own width to 0.0000 m.
Median fall per reach 5.67 m at a median gradient of 0.487%. 80 locks and weirs, heads 0.71 to 2.20 m.
Shorelines: 97% rise out of the water, median 21% over the first 4 m, max 39% - a bank, where before
there was no bank at all. Chunk seams agree to 0.000036 m.

**Three things that each cost a measurement**, and are written up in `AUDIT.md` so the next agent does
not pay for them again: the earthworks were filling rivers in and tilting lakes; water has to stay
continuous under a road that crosses it; and a check that asks the water which way it is running proves
nothing at all. The last one is the one worth remembering - `tools/flowline.mjs` asserted the direction
hydrology gave it, and a mutation that ran every river backwards stayed green.

## Buildings stand ON the landscape, not on a grey block (city/civic.js)

**What it looked like before.** `city/third.js` stands anything solid and wide on its highest corner
and fills the gap below with one box of `#9b9486`. On seed 413 that is **3,154 of 4,106** big
blocking items — 77% — and in the hills it is enormous: a barn in Peach Hollow stood on a blank grey
cube **7.8 m tall**, a gingerbread house on a grey band a metre and a half high wrapped round all
four sides, every mesa rock on a grey column. The slab itself is right; what was wrong is that
civilisation looked like it had been dropped onto the hill rather than built on it.

**What it looks like now.** `civic.js groundworks()`, called first from `streetDetail()`, dresses
that gap, and only when there is a gap to dress (under 20 cm of fall it draws nothing at all):

- **Stepped footings.** Each face is split into stretches of about 2.4 m and each stretch goes down
  to the lowest ground along it *and a little outboard of it*, so the foundation steps with the hill
  instead of being a straight-bottomed wall.
- **Courses, a coping, quoins, airbricks and buttress piers.** How deep each course stands, which of
  the two tones starts the wall and where the airbricks fall come off `mix()` of the position; the
  quoins turn each corner where the fall is over 45 cm, the airbricks appear over 1.15 m and the
  piers over 2.2 m. Eight kits — dressed stone, brick, concrete, sandstone, volcanic, snow, timber
  and biscuit — chosen by biome and zone, so Gingerbread town gets a biscuit plinth and the Narrows
  sandstone.
- **Wing walls** carrying the line of the front and back walls past the corner, but only where the
  land really keeps falling past it — otherwise a retaining wall holding back nothing.
- **A solid pad** rather than a ring of walls under anything under 16 m², because a market stall is a
  table on legs standing well inside its own box and a ring under it touches nothing.
- **A subsoil pedestal** under natural rock instead of masonry. The first version used the masonry
  kit and put a pale grey block halfway up a terracotta mesa: the rock's colours are the model's, a
  plinth that tries to join in and misses is worse than the grey slab, and keeping a copy of
  `models-rock.js`'s palettes here is the two-lists trap. Dark subsoil never fights a palette it
  cannot see.
- **A terraced approach** at a door — the retaining walls flanking the doorstep where the climb is
  over 1.8 m, read off the stoop ITEM `city/inside.js` already puts there rather than worked out
  again. The doorstep itself is theirs; that file says in as many words that the terraced approach
  is civic.js's, and the first pass at this ignored it and drew a second staircase beside the real
  one.

**Measured.** 3,397 items in a 27 x 59 chunk sweep get groundworks, 15.8 boxes each, 53,536 boxes;
**+8.6% boxes across everything third.js draws on items** in that sweep. Four to six colours per
foundation.

**Three things found by building it rather than by looking at it**, all of which photograph
perfectly:

- A foundation laid to the four corners left daylight under the middle of a wall on **521 of 3,280**
  rocks, the worst by 0.91 m. The ground mesh is 4 m triangles and a dip between two corners is below
  both. The rim is walked at 1.2 m now. Fifth time for this family of bug here.
- `streetDetail()` had been hanging a depot's **roof stacks at `h`** since they were written — the
  depot's roof deck is at `h-.48`, so two five-box chimneys floated over every depot — and a house's
  **solar panels at `h+2.49`** over a ridge that varies between `h+2.03` and `h+2.71`, so they were
  clear of the roof on the low variants and buried inside it on the tall ones. Neither is reachable
  by `tools/connected.mjs`, which builds `prop()` only.
- The `>>` trap, now guarded: every colour here is picked with `>>>` or a mask, and the check builds
  3,397 items and fails if any one of them draws a box whose colour is not a colour.

**Eleven mutations, control green twice:** the per-frame door drawn at ground level, drawn on every
building, drawn 3.4 m wide; the table disagreeing with the model; a stoop that stops short of the
threshold; one giant step instead of a flight; a stoop starting off the ground; a door under 1.95 m
clear; treads thin enough to stop touching; and a whole flight raised 22 cm above the surface a
walker is really carried on. Every one red, and the last two only after the check grew the section
that could see them.

**Two of those runs were red for a reason that was not the mutation.** The shared checkout was
caught mid-edit twice - once with a const declared twice in `world.js`, once with `hydrology.js` and
then `terrain.js` recursing for ever - and every mutation measured after it was worthless. The
harness takes ONE snapshot, runs the control on it, and only goes on when the control is green; on a
checkout a dozen agents are writing to, that loop is not optional.

**What it cost in frames:** nothing measurable. `stoopsIn` is **0.02 ms a chunk**, 0.1% of the
generation it is part of (median of five runs of 169 chunks, on a machine running the swarm), and it
adds **one item per enterable building** - 0.4 to 0.8 a chunk. 60 fps in every screenshot taken.


## Two red checks that were not two bugs: the army base and the rocks

Picked up as unowned failures while the geography overhaul was landing. **Neither was a fault in the
game.** Both were checks measuring the world at a point that had stopped being the point that
mattered, which is the same shape as the five "pinned to a spelling" checks and the two "pinned to a
place" ones already in `AUDIT.md`.

**`tankdrive.mjs` - "no tank is placed anywhere in a sweep of seed 413".** The army base is there.
Sweeping the military region itself: **1,140 military chunks (567 Army base) and 88 parked tank
props**, 7.4 x 3.8 x 2.8 m, none of them `gone`, inside region (-2,-2) alone. The check swept a box
of chunks that covered region rows **-1..2** down, while `biome()` puts the ring of biomes round the
start at rows **-2..1**; on seed 413 both military regions sit at row -2, one row above the top of
the box. It now asks `zone()` - the generator's own function - for the Army base chunks and takes the
nearest to the start, so it works on any seed and cannot be aimed off by the world moving. The
drivable tank it finds stands at **1234, -1321**, photographed from the air with its barracks and
watchtower. A second pin in the same check: `parkTick()` parks every prop vehicle within 211 m, so
`find(a=>a.model==='tank')` was picking some other chunk's tank and then asking whether it stood
where *this* prop had been; it asks for the car whose `home` is this prop now.

And the check's first question is now "is the military biome still in the ring at all", in its own
words - because *"the army base is gone"* and *"the tank is gone from the army base"* are very
different bugs and used to produce the same sentence.

**`throughrock.mjs` - "2 of 111 rocks flown straight through".** That reads as a car driving through
solid rock, the exact complaint Robert raised with a screenshot. It is not happening. The one case
reproducible today (`boulder 5,-4/4`, x 260 y -169, h 1.9) rises **2.42 m over the 12 m the filter
measured and 0.16 m at the bumper where the collision actually happens** - the car climbs the hill on
the way in and arrives genuinely 30 cm over the rock. Traced tick by tick, `dz` at contact was 0.01 m
and `inWay()` was right to let it by. Of the 93 rocks the old filter picked, **13 had no step left at
the bumper at all** and three had the ground beside them more than a metre *above* their own ground.
Part 1 measures the step where the test uses it now, and flies the car at `h + step/2`.

The census the fix is worth, over the same sweep: of **12,865 blocking items at two car heights, the
one-ground test gets 801 wrong - 603 blocking thin air, 198 letting a car through**. `inWay()` gets
all of them right. (The old audit's figure was 1,521 of 81,676 on a flatter world; the arithmetic
has got harder, as GEOGRAPHY.md said it would.)

**The level-ground half was starving, and was re-aimed rather than relaxed.** Part 3 picked the rocks
that happen to stand on level ground - 47, 36, 33 on three runs within the hour, and 19 and 13
earlier the same afternoon, on terrain three other agents were moving. Lowering the 20 would have
left a check that tests less every time the hills grow. The question was never about level ground: it
is that **where the two grounds are the same, `inWay()` still answers the plain height test**, and
that is asked at every rock's own ground (`w.base(o)` passed as `G`). It holds for all 312 rocks and
cannot run out of sample. The count of naturally level rocks is still printed, as information.

**Mutations, on rsync'd copies, control green on each copy first.** Old one-ground `inWay` -> part 1
red, 72 of 94 flown through. `inWay` refusing to block when the two grounds are exactly equal -> part
3 red, 339 of 339, with parts 1 and 2 still green. `military` dropped from `READY` -> tankdrive part 2
red in its own words. `parkTick` blind to prop vehicles -> tankdrive part 3 red. No mutation stayed
green.

## Districts at different heights - the macro scale (city/region.js, city/world.js)

**The measurement that started it.** Seed 413, mean ground under each district over a 57 x 57 chunk
square: Pine forest 4.5 m, Downtown 4.6, Freight yards 4.6, Airport 4.6, Sunset Strip 4.8, Old town
5.2, The Heights 7.1. **Two and a half metres between the lowest district and the highest, and no
order to it** - a hash picked the district and the ground was the same everywhere underneath. That is
what "a flat plate with different buildings on different parts of it" means as a number.

**The architecture, in one sentence: the land is worked out first and the districts are chosen to
suit it.** `region.js` grew a macro landform (three octaves at 2400 / 1150 / 620 m, an amplitude that
drifts over 4.8 km) which reaches the world through `relief(seed,x,y)` - the term `terrain.js` was
already adding to every point before the shore mask and the mountains go on, so **terrain.js needed no
change at all**. `world.js suit()` then scores the eight city districts against the shape of the ground
at each 3 x 3 block and picks a weighted winner. Downtown and the freight yards want the waterfront
flats; The Heights and Pine forest want the high ground.

**After, same instrument, same seed:** Freight yards 2.7 m, Downtown 3.0, Sunset Strip 4.0, Dry lake
5.1, Airport 6.9, Old town 7.0, Orchards 10.2, Pine forest 11.7, The Heights 12.6, West End 19.8.
Nine point nine metres between the lowest ordinary district and the highest, against 2.6 - and in the
right order, which is the part a player feels. `tools/basins.mjs` holds both: the spread, the order,
and the gradient that keeps a road able to reach them.

**Four things this cost finding out, each of them a measurement.**

- **The shore mask turns a hill into a wall.** `terrain.js` multiplies everything this file returns by
  a mask that brings the land to the water over three chunks. A 40 m landform with no fade of its own
  took the 90th percentile of city road grade from 10.9% to 24.0%. The fix is not a gentler hill: it
  is that the landform must come down to the water on **its own** schedule, and start from nothing.
- **It is a cone, not a fade.** A fixed-length fade long enough to be safe under a 60 m hill left the
  outer city with 0.9 m of relief at the median, because the bay runs down every ninth column and
  almost nowhere is more than two chunks from water. A cone - climb away from the water at a fixed
  grade, stop at the hill's full height - gives low country its full height a few chunks from the
  shore and makes a 60 m massif take most of a kilometre.
- **A level quay is worth more than any amount of care with the slope.** The mask's steepest point is
  about a chunk and a half out, so a hill that has already left the ground by then is multiplied into
  a cliff however gently it climbs. Holding it at nothing for the first 104 m fixed what tuning could
  not: p90 of city road grade is 12.6% against 11.2% for the terrain without any of this, and **p99 is
  23.3% against 24.7% - better than before.**
- **Smoothstep on a distance field is a trampoline.** Interpolating the per-chunk water distance with
  smoothstepped bilinear threw the car off the ground **2.96 times a km** (the terrain on its own does
  1.3). The slope was fine; the CURVATURE was not - a smoothstep turns a one-cell step into a second
  derivative of 6/cell², the mesh reads one height every 4 m, and 5% of grade between one facet and the
  next is a kerb at 108 km/h. A quadratic B-spline spreads the same step over two cells at 2/cell² and
  is still C1 everywhere: **0.00 launches per km at full 48 m resolution.**

**And one that cost a red check.** The district scores were first fitted on a window round the start,
where the land is drier and stands higher. Carried out to the whole map that put Downtown and Sunset
Strip at about 19% of the world each - `tools/composition.mjs` fails any zone over 22%, and two fifths
of the world being one district would undo the variety this update exists to serve. Refitted on
composition's own 521 x 521 sweep, every district keeps the share a blind hash gave it (Downtown 24.6%
against 25%, the rest 12.4-12.6% against 12.5%). **A sample taken near the start is not the world.**

**What this cannot do, and the number that says why.** The bay runs down every ninth column and the
land comes down to it over three chunks, so a generic city district is a 384 m strip between two
inlets and nowhere in it is more than 4 chunks from water. At a hillside street's gradient that is
about 9 m of macro relief and no more. The starting city, which has no inlets through it, carries 20-40 m.
Raising the ceiling means widening `TERRAIN.shore` for the city profile or thinning the bay columns;
it is not something more cleverness in `region.js` can fix. See GEOGRAPHY.md.

**And `tools/lanes.mjs` was reporting a hole in the divider that does not exist.** It picked a
chunk's beds with a 2 m band round the chunk's nominal edge; alignment bows a run up to 5.12 m off
it, so the band dropped the bowed middle of a run and then measured the gap between the beds it had
kept - 12.27 m, on a run that is a perfect 2.3 m pitch end to end. It asks which edge a bed is nearer
now, which needs no tolerance at all. That failure was in the tree before this work started and had
nothing to do with the divider; it is in AUDIT.md because it is the same mistake as the one above,
made in a check instead of in a painter.

**And one real world fault, found on the way: the valley mouth was a 46% road.** `earth.mjs` was also
red, at 0.4477 m per metre against its 0.35 limit, and that one was not a check problem.
`valleyHeight()` eased from the natural ground to the valley bed over a flat 52 m; a smoothstep's
steepest gradient is `1.5 * drop / length`, so once the overhaul's macro relief left **15-19 m of
country standing outside the mouth** (10.4 m on seed 413), the valley road drove in through 46% of
grade. The fade now follows the drop - `1.5 * drop / 0.18`, never shorter than the old 52 m, so a
shallow valley is exactly what it was. Worst road gradient over 64 seeds **0.459 -> 0.269 m/m, and 5
of 64 seeds over the limit -> 0**. Put the 52 m back and `earth.mjs` is red again, which is the
mutation.

The first attempt lengthened the side and east fades too and made it **three times worse**, 1.25 m/m
at x=789: `terrain.js` flattens the shared saddle by pulling the base toward zero between x=812 and
x=954, a 17 m ramp the fully-formed valley had always covered, and fading the valley out earlier
uncovered it. Only the west mouth's fade is lengthened. That one is in `AUDIT.md` too.

## Traffic and police that can drive the hills (city/traffic.js, motorists.js, pursuit.js)

The geography overhaul gave the city real gradients. The AI driving them was written for a table, and
the first thing measured was that **a hill was completely invisible from inside the traffic**: at full
throttle, under `move()` and `game.js terrain()`'s own `v -= slope*9*h`, a 5.4 t Fuelcarrier holds
13.4 m/s up a 41% street and a 1.3 t Comet 29.3. Traffic cruises at 10 to 16, so every vehicle had the
whole hill in hand and a tanker climbed a hillside street at exactly the speed a sports car did. Good
news for the one thing this update is not allowed to reintroduce - **no gradient in this world can stall
a vehicle, so no gradient can deadlock the traffic** - and the reason nothing looked heavy on a climb.

What makes a laden vehicle climb differently is not the ceiling, it is that nobody floors it. So the
gradient now goes into **what the driver asks for** (`motorists.js gradeSpeed`), scaled by the vehicle's
own power-to-weight: a 13% climb costs a Fuelcarrier 1.9 m/s of its cruise and a Comet 1.0; a descent
eases everyone off by the same 1.3 per unit of grade; and a brow is never taken fast enough for
`terrain()` to throw the car off the ground. All three are continuous in the gradient, and all three sit
on a floor - **nothing may ever ask for a crawl**, because a crawling queue is permanent and a hop is not.

**The bug that would have ruined it** was not the climb at all. The AI's brake command is
`(forward - target) * .24`, so a car creeping at 0.7 m/s asks for 0.17 of the brake, and on a 41% street
0.17 of the brake is exactly what gravity cancels. The car crept at a steady 0.7 m/s for ever, under
every "it has stopped" test in the file. At a stop line: at 10% a sedan ran 1.2 m past and never stopped,
at 41% 10.2 m, a Fuelcarrier 19.6 m - through the red light and into the junction. Asking for the whole
brake while a car is CRAWLING rather than once it has stopped puts all five vehicles 0.3 to 0.4 m SHORT
of the line at every gradient to 41%.

Alongside that: the stop-line ramp allows for the hill (without it a Fuelcarrier still ran 0.33 m past
the line at 12%, which is what `tools/gradient.mjs` catches), a car that has stopped and stayed stopped
for 26 s out of sight is taken away and replaced so no shunt on a hill can hold a lane shut, and
`onStreet()` draws some of the traffic onto the road the player is actually on rather than the five
others in the spawn ring.

**Measured, 48 validated rails on seeds 413 and 42** - an observer held in the kerb lane for 364 m, every
sample checked to be on a road, the same world either side and only `traffic.js`/`motorists.js` changed:

| | before | after |
|---|---|---|
| worst hole per rail, hilly streets, mean | 8.26 s | **7.31 s** |
| hilly rails with a hole of 10 s or more | 4 of 16 | **2 of 16** |
| worst hole per rail, all, mean | 7.53 s | **7.36 s** |
| rails with a hole of 10 s or more | 10 of 48 | **7 of 48** |
| cars left standing 4 s or more, per rail | 2.21 | **1.63** |
| cars left standing 10 s or more | 2 | **0** |

**And the instrument was wrong**, which is the part worth remembering and is written up in `AUDIT.md`.
Every headless traffic measurement in this repository, `tools/curb.mjs` included, ran with `viewReach`
unset - so `game.js` streamed chunks to its floor of 3, a 144 m world, while traffic is born 174 to
210 m out and `World.at()` does not generate on demand. **The entire outer spawn ring could not place a
single car.** Setting `viewReach` on three rails took placements from 2, 1 and 2 to 7, 5 and 4 and the
worst hole on the worst of them from 17.1 s to 10.6. No gap number taken before that is comparable with
one taken after it.

Two claims handed on from the previous agent were checked and **one of them was false**: the comment
saying the two-lane retry in `local()` was worth "a 5.2 s gap becoming 7.7" does not reproduce - over 48
rails it is 7.4 against 7.8, the same number twice, and the single-rail figure it quoted was the random
stream being reshuffled. The other, that the `2.7` constants in `laneOf()` and the coast and valley spawn
offsets were stale like the one in `bypass()`, is **not true either**: an avenue is 11 m wide and a
scenic line 9.4 to 13.2, none of them is marked in four lanes, nothing on them drives at 1.65 or 4.95,
and the path and the driver already agree at 2.7. Both comments now say so.

---

## The shore mask: the land came down to the CHUNK the water was in, not to the water

The biggest single piece of flat world left after the geography overhaul was diagnosed twice from
different directions, and both diagnoses named the same two levers - widen `TERRAIN.shore`, or thin the
bay columns. **Measured, neither one can move it by a centimetre**, and finding that out is most of
the work this entry records.

`terrain.js under()` masks the land by `k = fade(d/S)`, where `d` is a ring count to the nearest chunk
with any water in it. Across one 9-chunk bay period that count reads `0 0 1 2 3 4 3 2 1 0` - **two
adjacent corners at exactly zero**, which are the bay chunk's own two edges, and the city's streets run
along chunk edges. A zero in `d` is a zero in `k` at every `S` from 1 to 8; all `S` changes is how much
of its hills the REST of the city keeps (0.316 of them at `S`=8). With the mask switched off entirely
the same waterfront carries 2.28% of median gradient and a 236 m level run, so none of the geography was
ever missing. The mask was multiplying it by zero, for 816 m at a time, on one in three north-south
arterials.

What the ring count is actually wrong about is **how wide the water is**. `world.js surface()` paints a
Bluewater Bay chunk as an 11 m channel down the middle with a beach either side; a lake and the ocean
keep a 13 m beach inside their block; every river and canal is a band that `hydrology.js CH` already
declares, "read straight off world.js surface(), the one place that decides what is water". A street
18.5 m from an 11 m channel was being told it was standing in it. So `world.js` now exports `BAY` and
`SHORE` - the same numbers `surface()` paints with, hoisted rather than copied - and the mask measures
its fade from the water's own edge. That is "thin the bay columns" done without moving one chunk of
water: `tools/flowline.mjs` still measures 0.000 m of climb over 41 watercourses and 0.0000 m out of
level across every channel.

Three things cost a measurement each:

- **A smoothstep is the wrong shape for a bank.** It leaves the water with zero slope and spends its
  first third going nowhere, so a street 18.5 m out got 4% of the hill behind it however long the fade
  was. `scenic.js ramp` - the surveyor's run-in, constant grade, run-out - delivers 20% at the same
  length and has a LOWER peak gradient (1.25x its average against 1.5x). It is exported now.
- **A two-stage mask is a crest.** A short quay curve in front of the long fade read well on every
  gradient table and put the car in the air: 0.10 take-offs per km, from nothing.
- **Nothing in this repository had ever measured a road ACROSS its width.** The bank that makes the
  waterfront interesting tipped every waterfront street into the water - 13.73% of cross slope at the
  median and 119% at the worst, against a 1-2.5% camber budget - while `geography`, `notflat`, `curb`,
  `lanes` and `alignment` stayed green, because all of them look along a road or at a patch.
  `tools/crossfall.mjs` is the new instrument (4 m either side of the centre line, symmetric, so the
  crown cancels) and the mask is now read at the road's own centre line, which benches the carriageway.
  Benching BOTH axes at a crossroads makes a level pad on a grade, which is a step, which launched the
  car at 816,1732 - so the two axes share one unit of projection between them.

**Where it ended up**, seeds 413 and 4242: the worst level run in the world 816 m -> 392 m (and the one
that is left is not a shore - see below); shore roads 0.00% -> 0.61% of median gradient, 72% -> 28%
benched, longest shore level run 816 m -> 248 m; cross slope on the whole network better than before at
every percentile but the last (median 2.59% -> 2.44%, p90 13.34% -> 11.79%); 0.00 take-offs per km
kept, body 0.473g -> 0.543g rms against a 0.6 limit, wander over 300 m 5.0 m -> 2.4 m; chunk seams
unchanged at 0.00e+0 m over 32,500 shared grid nodes.

**And what it cost, because this is a trade and not a free win.** `tools/basins.mjs` measures the spread
of elevation between city districts and it falls from 17.7 m to 12.9 m, under its 16 m floor. Nothing
sank: the waterfront districts ROSE, Downtown from 2.2 m to 7.2 m, because about five metres of that
spread was never landform - it was the mask pressing the districts nearest the water flat onto the
datum. At the old three-chunk fade the same change measures 16.4 m and passes, so the whole of the loss
is the shortening, and the ceiling GEOGRAPHY.md describes has gone up by the same amount: the spread
wants to come from `region.js`'s macro amplitude now, which is where it always belonged.
`tools/districts.mjs` also went red, by a different route and at every fade length: the Old town's
boulevard merge rate moved 29% -> 34% because a landmark moved, because `cityDirectory` reads the
ground, and that check asks the five districts' merge rates to differ by more than 8 points when they
differed by 10. Both are in `region.js`/`roads.js` territory, not the mask's.

## The In/Out button on a phone, and the end of the Drift button

Robert: *"The in/out button doesn't seem to work on mobile while in a boat also get rid of the drift
button"*.

**It was never about boats.** The In/Out button was unreachable in every vehicle and on foot, and the
button was not the problem: `#touch` is `position:absolute` with no z-index, so it is not a stacking
context, and `#tsteer` inside it has `z-index:1`. The two invisible steering halves therefore paint
*above* the button row, which sits at `z-index:auto`, and `pointer-events:auto` means the right-hand
half ate the tap. `document.elementFromPoint` at the dead centre of the button, 287,731 on a 390x844
phone, returned `div.half[data-side=r]`. One line fixes it - `#touch button{z-index:2}` - and it is
written for every button in the HUD, present and future, rather than for In/Out.

**The Drift button is gone, and jumping is not.** The same `data-control="Space"` button was the
handbrake in a vehicle and JUMP on foot, relabelled every frame by `hud()`. Deleting it would have
taken jumping away from every phone player, so it is a Jump button only now: `hidden` while driving,
there on your feet. A button that vanishes under a thumb never gets its `pointerup` - `hidden` is
`display:none!important` and that releases no pointer capture - so `hud()` clears `Space` out of the
`touches` registry by hand whenever it hides it, or the handbrake would stay locked on for the rest of
the drive.

**And In/Out moved to the corner in BOTH states** (`.act{right:0}`, Jump at `5.2em` beside it). It used
to sit inboard of Drift; losing Drift would have left it beside an empty corner while driving and moved
it every time you got out of the car. A control that changes place between states is worse on a phone
than one that is always under the same thumb.

`tools/thumbreach.mjs` is the new check and the reason this shipped broken in the first place is worth
keeping: `tools/touch.mjs` greps `city/main.js`, and **a grep cannot see a z-index collision**. The new
one loads the real page in headless Chrome at 390x844 and 360x640, makes it a phone before the first
navigation so the game's own `isTouch` comes out true, gets out of the car by pressing E, and asks
`document.elementFromPoint()` at the centre of every control it finds - 14 of them across both
viewports and both states. Mutation tested on an rsync'd copy, control green first: put the z-index
back and it names the button and `div.half[data-side=r]` with the whole stacking chain; bring the Drift
button back and it names that. See `AUDIT.md`, "A control can be perfect and unreachable".

Honest gap: `#touch .fire` is dead CSS. No element has that class - shooting on foot is the right
stick now (`stick('tAim',...,true)`) - so there was no fire button to line up. The census would pick
one up the day it came back.

## The roadside breakdowns are gone (December)

Robert: *"get rid of the activities where youre supposed to bring a working car, those are really
boring"*, and then, correcting a wrong guess: *"No I was talking about the ones where it's people
broken down on the road and it says bring a working car"*.

That is `incidentStep()` in `city/neighborhood.js`: while you drove, the game parked a traffic car
with its hazards on in the kerb lane about a hundred metres ahead of you, every couple of seconds,
and asked you to stop for it - Road works ($15), Crash response ($25), or a courier's parcel to run
to West Motors ($65). Driving somewhere, being interrupted, pressing one button for fifteen dollars.
Gone, with its artwork, its minimap diamond and the `parcel` job it handed out.

**Do not put it back,** and do not put back a version of it under another name. `tools/neighborhood.mjs`
section 3 drives 32 worlds and fails on either - on `g.life.incident` being set, and separately on a
parked traffic car simply appearing beside the player.

**Kept on purpose:** the `Roadside SOS` city stop. The reasoning is in AUDIT.md - the West End is six
service lots, and the sixth lot, the railway's piers, the chunk cache keys and five modules' `b.site`
tests all assume one business per block, so dropping one is a change to the city rather than to an
activity. If that one should go too it is its own job, and the AUDIT.md entry lists exactly what has
to move with it.

Also kept, because none of them is a breakdown: `counter()` / `localCounter()` (a pump, firehall,
body shop or garage you can use), `blockLife()`, the Atlas tow (that car IS broken, which is the
point), the barn finds and the Chop Shop.

## The stunt cinematic

Robert: *"Going through a stunt jump in high speed will slow down the camera in a cinamatic way just
like the new gta 6 does it"*.

Take a ramp fast enough and the world drops to 45% speed while the camera pulls back, drops low,
swings round the arc on a longer lens, and hands the car back at full speed before the wheels touch.
It is one new file - `city/stuntcam.js` - plus three small wirings: `game.js` arms it at the ramp's
lip and ticks it at the end of every step, `main.js` multiplies the frame's time by `stuntRate()`
exactly where it already multiplies by `.34` for a near miss, and `third.js chase()` places the eye
through `cineEye()` instead of inline.

**Why a module and not a block inside `third.js`.** AUDIT.md's entry "the camera's own geometry had
nowhere to be checked" is the whole argument: numbers that decide where an eye goes, living inside a
render method, can only be tested by looking at a screen. `city/eyeline.js` is the precedent. The
state machine and the eye placement are both pure functions of plain numbers now, and
`tools/stuntcam.mjs` drives them over the real `move()`/`rampRide()`/`rampOff()` with no browser.

**What qualifies**, measured rather than guessed. Off a ramp's lip: 20 m/s over the ground (45 mph)
AND 0.95 s of predicted hang. Any other way into the air - a crest, a bank, the land falling away -
has to clear 26 m/s and 1.25 s, because nobody declared it a jump. Hang time is PREDICTED at the
launch instant from the climb rate and the height, which matches the real flight to a hundredth of a
second; the camera has to commit at the lip, because a cinematic that starts half a second into the
arc has missed the arc. Measured on a real ramp: 6 m/s gives 0.33 s of air, 12 gives 0.78, 18 gives
1.11, and everything from 24 m/s up gives 1.47 because `rampOff` clamps the lift to 10.2 m/s.

**How long.** A 1.57 s flight costs the player 2.63 s of wall clock, measured in the real page. The
first version held .45 for the whole arc and would have cost 3.5 s - the punishment Robert's brief
names - so the hand-back starts a full second of game time before the landing and the speed is most
of the way back by the time the wheels touch. The ceilings (1.8 s of game time, 3.2 s of wall clock)
are a safety net for a car that never lands, not the normal path, and `tools/stuntcam.mjs` fails if a
ceiling is what ends an ordinary jump.

**The lens goes LONG, not wide, and only a photograph could have said so.** The first version widened
the FOV by 5 degrees on top of a chase camera already at 83 degrees at 36 m/s, with the eye pulled
back 16 m. Every numeric check passed; the picture showed the car as a dot in a townscape. It is -10
degrees now, the pull-back is 42% rather than 52%, and the car is its proper size while the orbit
reads as the world turning.

**And the drop is scaled by how high the car is.** A flat 1.7 m drop put the eye 0.64 m UNDERGROUND
on the back half of a long jump coming down onto a rising hillside, where the ordinary chase camera
still had 1.9 m of daylight. Fading it out below 3.4 m of height puts the low angle where the arc is
and makes the hand-back look deliberate. The cinematic eye now clears the ground unaided on 100% of a
real flight, worst 2.22 m against the plain camera's 1.90.

Gated on `prefs.crashSlow`, solo, offline, not `prefers-reduced-motion` - the same four conditions the
near-miss slow motion uses, read fresh every tick so turning the setting off ends one in mid-air. The
physics is untouched: the same fixed 1/120 s steps, fewer of them per real second, so braking distance
and spin rate are unchanged in game terms and the player gets MORE real time to point the car.

---

## WHERE THE JUMPS ARE - `city/stunts.js`

Robert: "Add in a lot more opportunities for stunt jumps."

The shape of a ramp was finished work and none of it changed: `physics.js` still owns
`rampTop`/`rampClimb`/`rampRide`/`rampOff`, `game.js` still scores the air, and `tools/ramps.mjs`
still holds all of it shut. What was missing was OPPORTUNITY. A ramp was a coin flip on a typed-in
spot, one line per zone - `if(r()<.115)add('ramp',2.72,24)` and nine more like it - so the land a ramp
stood on had no say in whether a jump was there or whether it was any good. **69 ramps per square
kilometre on seed 413, and a driver standing on dry land was a median 23 m from one only because the
measurement did not exist yet.**

`city/stunts.js` asks one question of every chunk in the world - where would a jump work HERE? - and
answers it from the height field. At each site on an 8 m lattice it reads the FALL (how far the ground
drops over the next 16 m, in whichever of four directions drops fastest), the LANDING (the whole 56 m
of the flight, refused if the ground climbs back above the lip, falls past 9 m, drops 3.5 m in one
stride, banks up under the landing, or is water), the RUN-UP, and the SIGHT LINE to the nearest
street. Two ways a site is taken, and both are about the land: a kicker the land makes (the fall does
the work and the ramp costs nothing), or a kicker somebody built (level open ground with nothing
downrange, which is a yard, a lot, a dry lake or waste ground). The ZONE only sets an appetite - how
many a place of that character would have at all - and the land decides how many exist and where.

**Measured in `tools/stuntspots.mjs`'s own 1.14 km2 sweep per seed: 107 / 110 / 111 ramps before and
419 / 447 / 329 after, which is 94-98 per km2 against 290-394. The "before" is not from memory - it is
the MUTATION of the check, with `stuntsIn` lifted out of `generate()` in a copy of the tree. Median
distance from one jump to the next 25 m (47 at p90); from an ordinary place on dry land to the nearest
one, 21 m (53 at p90). In a 60-degree, 160 m camera frustum taken from a ramp and pointed eight ways,
the WORST case went from 10 ramps to 22, and the whole item count in that frustum is 279 of every
kind, so the jumps are a tenth of it. 23.4 items per chunk against 22.0.**

**What it costs to generate, interleaved against HEAD in one process so the load is shared: a
`stream(x,y,3)` of 49 contiguous cold chunks - what the game actually does when you arrive somewhere -
is 23-40% dearer across runs on a machine at load 25-50, and a chunk generated entirely ON ITS OWN is
14-30% dearer. Neither is a quiet-machine number and both should be taken again when one is available.**

Four things in it are decisions rather than tuning, and each cost a measurement:

**Spacing is a CELL, not a local maximum.** The first version kept a site only if no better site stood
within 34 m of it in the 3x3 chunks around it. That reads as a spacing rule and is not one: the score
is a smooth function of the land, so its local maxima are spaced by the LAND's correlation length and
not by the radius at all. It left 0.32 jumps per chunk - 145 per km2, barely more than the world it
replaced. The world is divided into 24 m cells now and at most one jump stands in each.

**...and the cell comparison stops at the chunk's own edge, which is a performance decision with a
measurement under it.** Comparing against the eight cells around each one wherever they fell meant
that generating ONE chunk scanned the land of all nine, and a chunk generated on its own went from
+30% to +134% against HEAD. What it bought was nothing: the median distance from one jump to the next
is 25 m with it and 25 m without, because the cell grid was already doing the spacing. The price is an
occasional pair of jumps a little close together across a chunk edge.

**A chunk cannot see its neighbour's items, so it reads the SHAPE OF THE LAND those items stand on.**
A flight is 56 m and a chunk is 48 m, so most landings are in somebody else's chunk, and looking would
mean generating all nine chunks around every chunk in the world. Three substitutes, all pure functions
of (seed, i, j): a sudden edge (3.5 m in one 8 m stride) is a gorge rim, a sea cliff or a retaining
wall, and every one of those has a stone guard rail on it; `expressway`, `expresswayEW`, `bridgeRow`
and `gorge` say which chunks their builders line with railings; and in a town block - `b.rural` is
world.js's own word for the other kind - the flight has to run inside the CARRIAGEWAY for its whole
length, because the kerb line is where the parked cars, the lamp posts and the hydrants are.

**A jump never deletes anything, and getting that wrong is invisible from the ramp's own side.**
`world.js clearRamps()` deletes anything solid that FITS inside a ramp, so the first version of this
file let a site stand over a sapling: it is simply cleared, as it has been for every ramp in the game,
and refusing them turned 675 good sites into 346. That is fine until the thing standing there is a
WATCHTOWER (3.2 m square, one on every army base chunk) or a LAY-BY TELESCOPE. Both fit. Both were
eaten in silence - `tools/ramps.mjs` stayed green throughout, because the ramp really does have
nothing standing in it once it has swallowed it - and `tools/searchlight.mjs` and `tools/verge.mjs`
went red only because they happen to count that furniture. So the rule is the general one: nothing
solid may stand in a jump's footprint. It costs about 12% of the jumps and RAISES the share that work
on the line they were built for from 84% to 93%. `clearRamps` now records what it took in `b.ate`,
and `tools/stuntspots.mjs` asserts nothing stunts.js placed is ever in that list.

**What stops a car on the run-up** is `world.clear()`'s own test - block, and stone or metal - because
wood, leaves and plastic are a pine, a fence, a barrel or a cone, all of which this game knocks flat.
Vetoing a jump over a sapling it can drive through cost 357 of 970 candidate flights.

**A marker is a prop.** Off the carriageway a jump gets a tyre wall each side and, on the best of them,
an 8 m flagpole whose cloth moves - the one thing in the catalogue you can pick out from a street
away. ON the carriageway it gets traffic cones instead, because `tires` and `flag` are metal and
blocking and `world.clear()` - what traffic and the police navigate with - refuses a route through
anything blocking made of stone or metal. The same fact is why no jump goes in an alley block at all:
`tools/metro.mjs` refuses any blocking prop near the lit alley's centre line, and a cone marking a
ramp turned it red. 99% of land-placed jumps have something standing beside them.

## One car list per start screen, and a region name that is on the screen

Robert, looking at a two-player start screen: *"when playing with 2 or more players, get rid of the
'CAR COLLECTION ...' thing and just integrate it into where we show the cars here"*, and of the HUD:
*"put the name of the location fully below the minimap instead of clipping the bottom of it."*

**The catalogue was on that screen three times.** Once in `#collection`'s grid and once in every seat's
`.rides` - 123 car tiles with two players. The panel is `display:none` for 2+ players now and
everything it was the only source of moved into the seat (`seatShop()` in `city/main.js`): the state
line on each tile (✓ Driving / Owned / Legend / **the price**), the focused car's name and spec, the
hint, and a live buy control per seat. A tile you do not own is **pressable** now - that is how you see
what it costs, and it was a dead tile before, because the panel was where you looked at a car you could
not afford. Solo keeps the panel: there is one seat, `.rides` is `display:none` there anyway, and the
panel is the only place in the game to browse and buy. Two seats share one `prefs.owned` and one
`prefs.bank`, so the line above the seats says so in words - *"one garage and one bank between you"* -
and either player may spend it.

**The region label hung outside its own box.** `position:absolute;bottom:-.94em` meant the wrap's
height was the circle's height, and since the wrap is pinned by `bottom` the pill stuck out past the
bottom of the screen. It is a flex item in the column now, so the wrap's height includes it and the
circle moves up by exactly the label's height. It is aligned to the wrap's **left** edge rather than
centred, and that is forced rather than taste: the wrap sits at `left:var(--edge)`, so a centred pill
has only `--radar + 2*--edge` of room before it crosses the left edge of the screen, and in landscape
on a phone (`--radar:7em`) the longest name the game has, *Twin Tides Bridge*, needs about 112 px
against 105 px of room. Left-aligned it starts at `--edge` and grows into open space, so no name is
ever cut and nothing ever leaves the screen.

Two traps came out of this and are written up in `AUDIT.md`: a custom property's `em` resolves against
whoever **uses** it (the first clamp was a third short, and hand arithmetic on the same CSS said it
would fit), and `cdp.mjs`'s `b.eval` can hang for ever, which makes every `for(...){await b.eval(...)}`
polling loop in `tools/` a one-iteration loop against a wedged renderer.

## Headlights through solid objects, the third report: the glows were never fogged

Robert, with a daytime fog screenshot of Old town - the world washed out to pale blue-grey, bright
soft white blobs sitting on top of the buildings in the middle distance: *"i feel like there is still
an issue in which when its foggy the headlights just start to appear through solid objects"*.

**The first two reports were occlusion and both fixes were occlusion. This one is not.** `blocked()`
in `city/occlude.js` is right, and `tools/lightwall.mjs` was proving it was right, over and over,
while the complaint stayed true - because every assertion in that file tested `blocked()` **on its
own, against a hand-written blocker list, at a fixed 40 m camera**. Neither fault was in `blocked()`.
Both were in how `lights()` used it, and a check that watches one function cannot see a fault in how
that function is called.

**Fault A: nothing in the glow layer consulted the weather.** The glows are painted on a 2D canvas
with `lighter` blending after the scene is finished, and a glow's alpha was `a*k` - no distance term
of any kind. `r=...size*h/p[2]` shrinks a distant glow but never fades it. Meanwhile the scene's own
fog in thick fog starts at 26 m and has washed the world to flat fog colour by 103 m. So a headlight
at 120 m was painted at exactly the strength of one at 20 m, in front of a fog bank with nothing
behind it. That is what "appearing through solid objects" looks like: the object is not being seen
through, it is simply gone, and the light in front of it is not.

**Fault B: the blocker list was shorter than the glow list.** Blockers within 90 m of the player -
"further than any glow is legible anyway", which was a guess - while glows were drawn for every chunk
within 170 m with no distance cap at all. Anything from 90 m out could only be hidden by something
inside 90 m. On seed 413 at the spot in the screenshots the case is a **92 m skyscraper standing 96 m
away, squarely in front of a street lamp at 172 m**, not in the list, blocking nothing.

**The fix copies the scene's arithmetic rather than inventing a second opinion about fog.** Grepped
out of the exact `three.min.js` `index.html` loads (r128, `fog_fragment.glsl`):

    fogFactor = smoothstep( fogNear, fogFar, fogDepth )
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor )

Two things there are easy to get wrong and both of them matter. **It is smoothstep, not a straight
ramp** - the ramp is out by up to .096 of the picture a fifth of the way in (79% of the world's own
colour left against the scene's 89%). And **`fogDepth = -mvPosition.z` is view depth**, the distance
along the camera's forward axis, not the straight-line distance to the camera; at the edge of a 66
degree view those differ by nearly 40%, so a glow faded by its radial distance is visibly less fogged
at the screen edge than the wall behind it. `at()` now returns both - `p[2]` the straight-line
distance, which is what the glow's RADIUS wants, and `p[3]` the view depth, which is what the fog
wants - and reading the depth out costs nothing, because `project()` is those same two matrices in
that order. The ortho (2.5D driving) view is exempt and that is not a shortcut: `drive()` renders it
with `this.scene.fog=null`, so there is no fog there to be out of step with.

With the fade in front of it the glow's reach is exactly the fog's far plane, so the blocker gather
is no longer a guess either: `blockerReach(fog.far)` out to the far plane, plus `CHUNK_SPAN` (34 m,
the corner of a 48 m chunk) on the chunk sweep so an item inside the radius is not dropped for being
in the wrong chunk. **Thick fog pulls the far plane in to 103 m, so bad weather makes this cheaper
rather than dearer.**

**Measured, seed 413, Old town at -744,-648 looking south, thick fog**, counting the glows `lights()`
would paint: **65 painted before, 44 of them at or past the 103 m where the world has ended; 21
painted after, none past it.** Additive light laid down over the picture 65.0 -> 9.3. In clear
weather (fog 74..165 m): 65 -> 40 painted, of which **8 are now hidden by buildings between 90 and
165 m that the old gather could not see**, and light laid down 65.0 -> 28.8. Blocker list 216 -> 312
in thick fog, 216 -> 855 clear.

**And measured in the running game, off the glow canvas itself**, on a before/after pair pinned to
`git archive HEAD` with my patch applied to one half and nothing else different, both halves shot in
one browser one after the other with a witness line each (identical to the digit on position, zone,
ground, hour, fog, fog.near/far, camera, render size and quality):

| | lit glow pixels | light laid down | mean alpha | topmost lit row |
|---|---|---|---|---|
| daytime fog, before | 18,755 | 1,216 | 16.5 | 53 |
| daytime fog, after | 11,602 | 651 | 14.3 | **90** |
| night fog, before | 35,187 | 4,117 | 29.8 | 47 |
| night fog, after | 20,335 | 1,917 | 24.0 | **82** |
| night rain, before | 35,902 | 5,377 | 38.2 | 47 |
| night rain, after | 32,552 | 3,695 | 28.9 | **82** |
| clear night, before | 35,940 | 4,243 | 30.1 | 47 |
| clear night, after | 26,922 | 2,930 | 27.7 | **82** |

The row number is the one that matters: the topmost lit pixel drops 37 rows of 428 in the day and 35
at night. That is the blobs coming off the skyline - the high, far glows over the buildings, which
are the ones Robert photographed.

The clear night is the regression check rather than the fix, and it is the one to look at twice: a
clear night still fogs between 74 and 165 m, so lights out there now fade the way the geometry beside
them fades - 31% less light laid down. The picture still reads as a lit city (`clearnight2-after.png`
against `clearnight2-before.png`: lamp halos, the warm pool on the road, shop fronts, lit tower
windows, all there), because what went is the far half of the range, which is where the buildings had
already half gone. The ORTHO 2.5D driving view is untouched by design and measured to be: view 0 in
the same fog, 820 -> 717 light laid down and the topmost lit row identical at 35, the small drop being
the chunk sweep going 120 -> 124 m so that an item 90 m away in the corner of its chunk is no longer
dropped for being in the wrong one.

**Frame cost.** The gather is 0.138 -> 0.226 ms a frame at that spot (888 blockers against 216), and
the ray tests 0.33 -> 0.39 ms worst case, which is the case where nothing blocks anything so every
list is scanned whole. Against that, every glow past `fog.far` is now skipped BEFORE its ray test and
before its radial gradient - 44 gradients of 155 at that spot in fog. On this machine, with a swarm
on it, none of these numbers is quotable to better than a factor of two; what they say is that the
change is in the noise either way, not that it is free.

**A third thing, found and deliberately not changed.** `this.canvas.after(this.gradeEl,this.veilEl,
this.glow)` puts the glow canvas ON TOP of the fog veil, so the veil that washes the scene in fog -
`rgba(222,228,234,fog*.3)` - cannot touch the glows. That is the structural reason the DAYTIME case
looked worst: `k=max(night,gold*.42,(fog+rain)*.35)` turns the whole layer on at .35 with the sun up,
and `lighter` blending onto an already near-white background is pure additive white, which is exactly
"soft white blobs". The fog fade cuts that case by 46% of the light laid down and the after picture
no longer shows blobs, so `k` has been left alone - retuning it would be a second change chasing the
same symptom. The layer order is a one-line change in the constructor, outside this task's territory,
and worth a look by whoever owns it next.

---

## Two-player lag: one cache, two cameras, and 58 ms a frame

Robert: *"this game is lagging quite a bit on local 2 player please fix that."*

It was not two views costing what two views cost. **Two split-screen players more than 200 m apart
rebuilt the whole distant-terrain relief twice every frame, for ever.**

`third.js far()` draws the land beyond the built chunks as one big relief mesh - 81 x 81 height
samples on a 16 m grid, 12,800 triangles - and kept ONE of them, cached on ONE centre, rebuilt when
the camera got 200 m away from it. It is called once per view. With the players apart, view 0 threw
away the relief built round player 1 and rebuilt it round player 0; view 1 threw that away and
rebuilt it round player 1; and the next frame did it again. Each rebuild is 6,561 `height()` calls,
6,561 `zone()`/colour lookups and a brand new `BufferGeometry` uploaded to the GPU.

The fix is one relief per view (`far(g,cx,cy,vi)`, `sync(...,vi)`), the same per-view-index idiom the
file already uses for `cams`, `ortho`, `rects`, `reachV`, `cutK` and `occHold`. Half a megabyte each.
Only the view being drawn has its own visible, because two reliefs of two places would fight for the
same distance. And each view's own previous samples are back in reach, which is what made the
"rebuilt round you every 200 m" comment above `far()` true again.

Measured in Chrome at 1280x800, seed 413, both cars stopped, the same tree with and without the fix
minutes apart, **machine load average 14 - 16** (quoted because nothing on this Mac is quotable
without it):

| two players, 700 m apart | one shared relief | one per view |
|---|---|---|
| p50 frame time | **77.5 ms** | **16.7 ms** |
| p95 / p99 | 90.9 / 105.4 ms | 18.9 / 22.4 ms |
| animation frames a second | 13.3 | 60.1 |
| `city.quality` | 0.6 - the floor | 1.0 |
| pixels drawn | 768 x 428 | 1280 x 713 |
| `far()` per call | 15.54 ms | 0.001 ms |
| `far()` per frame | 58.65 ms | 0.00 ms |
| whole render (`drive`) per frame | 67.51 ms | 3.87 ms |

Four players in four districts: p50 **145.2 ms -> 18.7 ms**, 7.4 -> 50.3 fps.

**Robert was seeing both halves of it.** 77.5 ms a frame is thirteen frames a second - those are
dropped frames, and plenty of them. And the governor had spent everything it had defending the frame
rate it could not defend: `city.quality` on its 0.6 floor, a 1280x800 window drawn at 768x428. So the
game was juddering AND blurry, and the fps counter would have told you about neither.

**What two views actually cost, now that this is out of the way**, at the same place and load:
one player 16.7 ms p50 at quality 1.0; two players together 16.6 ms at quality 1.0; two players
700 m apart 16.7 ms at quality 1.0. Two views are two views - 324 draw calls become 792 - and there
is headroom for them. Nothing was traded away to get this: the after picture is the same world at
1280x713 instead of 768x428 (`tools/.out/split2-before.png`, `tools/.out/split2-after.png`).

**What is left, named rather than fixed.** Four players in four districts still dips to quality 0.8,
and the biggest item is chunk-mesh building at 29.7 ms a frame. `sync()` gives each view its own
"three meshes or 2.5 ms" build budget, so four views build at four times the rate of one player -
which is arguably right (there is four times as much world arriving) and is transient, since a built
chunk is kept. Making the budget per frame instead of per view would smooth the arrival at the cost
of slower pop-in in split screen: a trade, and not one to make without asking.

`tools/splitcost.mjs` holds it: two players 700 m apart in a real browser, counting rebuilds of the
far relief per frame. Mutation tested - with `vi` forced back to 0 it says *"the far relief was
rebuilt 196 times in 98 frames ... 2.00 whole terrain reliefs a frame, 38.6 ms of every frame"*.


---

## The third fog fault: the veil was painted underneath the lights

Robert, for the third time: *"when its foggy the headlights just start to appear through solid
objects"*. Two faults were fixed and shipped in 543872e - the glows were never fogged at all, and
the blocker list was shorter than the glow list. A **third** was found while doing that, measured,
and deliberately left because it sat outside that agent's territory: `this.canvas.after(this.gradeEl,
this.veilEl,this.glow)` put the glow canvas **on top of the fog veil**, so the wash that puts fog
over the picture - `rgba(222,228,234,fog*.3)` - was underneath the lights and structurally could not
touch them. It washed the city and left the lamps standing in it at full strength.

### Measured BEFORE changing anything, because "leave it" was a real answer

The brief was explicit that the right outcome might be no change at all, so the shipped build was
measured first. **It is nearly fixed already.** On 543872e, seed 413, Old town at -744,-648, noon,
thick fog, view 4, the glow layer lifts the finished frame by **at most 20 of 255 anywhere in it**,
**3.4 on average**, and only **0.12% of the frame by more than 8**. The amplified difference image
(`tools/.out/fogday-before.png` against `fogday-before-noglow.png`) shows the lights sitting on the
shops and lamps at street level with **nothing above row 151 of 713** - no blobs on the skyline. The
fade and the blocker gather had done the job; what was left of the third fault was small.

It was still changed, for two reasons that are not "it looked a bit bright": it is an
**inconsistency** - everything else in the view is behind the veil, so a light has to be too - and
the fix costs the regression cases **nothing by construction**, because `atmos()` leaves the veil
transparent when there is no fog. One line:

    this.canvas.after(this.gradeEl,this.glow,this.veilEl)

`k` was NOT retuned, and that was the other candidate. At noon in fog
`k=max(night,gold*.42,(fog+rain)*.35)` is **0.35** - a daylight glow is already painted at a third
of its midnight strength on the canvas, and on screen it is a twentieth, because `#glow3d` is
`mix-blend-mode:screen` and a screen layer has almost no headroom left over a near-white fog bank.
`k` also gates the whole layer (`k<.04`) and the shop neon tubes (`k>.1`), so turning it down in fog
turns headlights off in the weather they exist for. `tools/lightwall.mjs` now pins it from both
sides: at most half of midnight, at least a fifth of it.

### What the change is worth, predicted and then measured

The prediction comes from the CSS compositing spec rather than from a screenshot - a `screen` layer
of alpha a and colour Cs over an opaque backdrop Cb gives `R = Cb + a*Cs*(1-Cb)`, and a normal layer
over that gives `R*(1-av) + av*Cv`, so the glow's lift is `a*Cs*(1-Cb)` and the only questions are
which backdrop it sees and what happens to it afterwards. Both halves of every pair came from
`git archive HEAD` (cb85557) with **one line** different, served on their own ports and photographed
by one browser, with the game **frozen** so that the two shots differ by nothing but the glow layer
(control: **0 pixels**, exactly, in every pair).

| | predicted keep | measured keep | lift before -> after |
|---|---|---|---|
| **daytime fog**, view 4 | 80.7% | **81.4%** | 492 -> 399 |
| **night fog**, view 4 | 93.8% | **92.3%** | 2713 -> 2528 |
| **night rain**, view 4 | 98.6% | **99.2%** | 5067 -> 5032 |
| **clear night**, view 4 | 100% | **99.6%** | 5352 -> 5215 |

"Measured keep" divides each half's own within-frame lift by that half's `glowLight`, because the
two halves are different frames with different traffic in them. The clear-night row is why that
normalisation is trustworthy rather than convenient: there the true answer is known to be exactly
1.000, and the raw ratio reads 0.974 while the normalised one reads 0.996.

**Night is dimmed, and by how much is worth saying plainly rather than rounding to zero: night fog
loses 6.8% of the light the glows put on the screen (7.7% once normalised), night rain 0.7%, and a clear night nothing
measurable.** The pictures still read: `tools/.out/clearnight-after.png` has the lamp halo, the warm
pool on the road, lit shop fronts, lit tower windows and house windows, all of them. Blobs at the
gate that tracks them (a lift over 8 of 255) go 1050 -> 733 pixels in the day and 1879 -> 1687 at
night, and the topmost lit row does not move in any weather - that part was already won by the fade.

**The 2.5D view is NOT untouched, and the brief expected it to be.** `drive()` renders it with
`scene.fog=null` so it has no scene fog, and its glow CANVAS is indeed identical - the same radii,
13,288 against 13,068 lit pixels, topmost lit row 34 in both halves. But the veil is a screen-space
layer that covers the view whatever camera drew it, so in thick daytime fog it now damps the ortho
glows too: lift **566 -> 482 on a pair matched to 1.8%, 13% less light** (view 0, same spot, same
hour). That is the same consistency argument rather than an exception to it - the ortho picture IS
veiled, so the lights in it should be - but it is a change to that view and it is not what the brief
predicted, so it is written here rather than left for somebody to find.

Two earlier ortho pairs were thrown away before that one: their halves held 54 and 56 cars against
51, their glow canvases differed by 39% and 13%, and the ratios they reported were 1.019 and 0.682.
**The ortho view carries far more traffic in frame than the chase view** - it draws headlights AND
tail lights for every car rather than one set - so its lift swings with where the cars happen to be,
and the normalisation that works at 1% of canvas mismatch does not work at 39%. Three pairs to get
one, and the two that disagreed were discarded rather than averaged.

### What the instruments learned

The first night-fog pair was thrown away: its halves had 56 and 48 cars and their glow canvases
differed by 9%, so the lift ratio it reported (0.839) was partly a count of traffic. Re-shot matched
to 1%, it reads 0.932. A pair whose halves disagree is not a pair, even when every world field in
the witness matches.

Three things went into `tools/abshot.mjs` and one into the machine's rules; all four are written up
in `AUDIT.md` and `MACHINE.md`. The short version: the glow canvas cannot see a compositing change
at all, so `--lift` reads the finished screen instead; freezing the game needs the 16 ms
`setInterval` in `city/main.js` closed as well as `requestAnimationFrame`, or the control still has
95,393 pixels moving in it; and a tool that holds a socket has to exit on purpose, or it finishes
its work and then sits until its watchdog calls it a hang.

---

# The stunt cinematic, finished: the mix, the landing, and a setting of its own

The camera and the slow motion shipped in 543872e, and the agent that built them said plainly what
was missing. Robert agreed, in the sense that counts: he told the coordinator off for calling the
request done. Three things, all of them now in.

## 1. The sound

The judgement the last agent left behind, and it is the right one: *"GTA's version ducks the music,
drops a filter over it and punches back in on the landing. That is most of why theirs reads as 'the
game is doing something for you' rather than 'the game got slow'."*

**What this codebase actually has.** There are no music stems to duck. Everything is synthesised
live: `sound.js` holds the engine harmonics, the tyres, the wind, the weather, the surf, the turbo
and the passing cars as persistent nodes, and `city/main.js` plays the radio, the chase score, the
siren, the wildlife, the thunder and the deck joints as one-shot oscillators through `note()`. There
is no "music bus" to reach for, and the only shared point in the whole graph is `master`, which is
the mute button's own control.

**So the treatment is a world bus.** `sound.js init()` now builds a gain and a lowpass between every
one of those voices and `master`:

```
everything the world makes ──► bus (gain) ──► veil (lowpass) ──► master ──► limiter ──► out
the engine  motor ──► lp ─────────────────────────────────────► master
```

- The **engine does not go through it.** You are still in the car, and the car is the one thing that
  should stay with you while the world steps back. Ducking it makes a jump sound like the sound card
  gave up. (Its tunnel echo *is* ducked, which is right - the echo is the tunnel, not the car.)
- **`master` is above both**, so the mute button still takes everything to silence and the duck can
  never fight it or outlive it. `duck()` is asserted never to schedule anything on `master.gain`.
- `city/main.js`'s `voice()` now connects to `audio.bus`, so the radio and the score duck with
  everything else - they were the loudest thing there was to duck.

**And the depth is NOT the slow motion's `k`.** That was the thing worth getting right. `stuntRate()`
hands time back over the last game-second of the flight, so by the wheels touching `k` is already 0 -
an envelope that followed it would have faded the world back up *before* the landing and left nothing
to punch. So the duck is full depth for as long as the cinematic is running and lifts on the instant
it ends: **down on the launch, held through the air, punched back on the landing**, which is the
shape the brief named.

Measured on the real page, seed 413, the ramp at (344, 200), 272 animation frames, `prefs.view=4`:

| | world bus gain | lowpass |
|---|---|---|
| at rest | 1.000 | 19 000 Hz |
| +0.23 s after the launch | 0.312 | 1 014 Hz |
| held, the whole 2.41 s flight | **0.280** | **420 Hz** |
| +0.11 s after touchdown | **1.205** | 18 767 Hz |
| +0.30 s after touchdown | 1.000 | 19 000 Hz |

The punch is **earned**: `stuntLand()` returns 0 for every ending that is not a landing, so a crash,
the water, a wreck, the run ending and both ceilings all release straight to normal. Punching the mix
back up after going into the sea would be the game applauding you for crashing.

**A stuck duck is the audio twin of stuck slow motion**, so the release is built so it cannot happen
two ways over: the depth is a pure function of whether a cinematic is running and is written every
frame, and the punch - the only scheduled thing - ends at an absolute 1 at a known time. Neither on
its own is enough, and `AUDIT.md` now has the entry explaining why.

## 2. The landing

*"It ends by simply being over."* It did: `S.cine` eased back at 3.4 per second whatever had
happened, so the touchdown - the thing the whole shot is framed around - had nothing of its own, and
the wide low long-lens shot was still unwinding **1.71 s** after the interesting part finished.

- `stuntBack()` now says how fast the shot comes back. A landing: **15 per second, 0.39 s**. Every
  other ending keeps the old 3.4 and its 1.71 s, because a crash is not a punctuation mark - there
  you are being handed the car back, not shown anything.
- `stuntTick()` kicks the camera on a landing, scaled by the jump: `.4 + .3 x speed + .35 x air`,
  times `SHAKE` of .44. Measured on the page: **0.426** at touchdown, decayed under .02 within half a
  second. An ordinary Big air landing gives .16 and the heaviest crash in the game gives .82, so this
  sits where a reward should: unmistakable, nothing like a wreck. It is a `max()` over whatever
  `game.js` already awarded, so a stunt landing is never quieter than the landing it would have had.

## 3. Its own setting

`g.stuntOK` read `prefs.crashSlow`, whose label is **"Near miss slow motion (solo)"** - so a player
who turned off the thing that happens TO them in traffic silently lost a reward for doing something
well. `prefs.stuntSlow` now exists beside it, defaulting ON, with its own box in `index.html` and its
own entry in the save list in `city/main.js` (the easy one to miss: without it the box ticks, the
setting works for the rest of the session and is gone on the next reload). The three conditions both
kinds share - reduced motion, nobody online, one player - stay shared, in one `const solo`.

## What the check does now

`tools/stuntcam.mjs` gained two sections rather than a new file, because this is the same feature.
Section 8 builds a **recording `AudioContext`** - it records what `sound.js` schedules on each
`AudioParam` and replays the automation curve - and runs the **real `AudioRig`** over the real
physics, once per rendered frame, exactly as `main.js` drives it. It asserts the routing by walking
the graph (the engine reaches `master` without the bus; every world voice cannot), the envelope over
every one of the seven exits, that nothing is ducked before a cinematic arms or when the setting is
off, that the mute button still wins, and that the mix is flat again **with the frames cut off at the
release**. Section 9 holds the landing: the kick, who earns it, and how fast the shot comes back.

**26 mutations, 26 red** - after two of them came back green and had to be fixed first. Both are in
`AUDIT.md`: a tail read while something was still driving the mix could not see a release that never
terminated, and a `/audio\.bus/` grep was satisfied by the comment above the line it was checking.

---

## Split screen, part two: the chunk a view asked for and the same view threw away

Robert, again: *"this game is lagging quite a bit on local 2 player please fix that."*

The far-relief fix above took two players 700 m apart from 77.5 ms a frame to 16.7. What it left
behind was named rather than measured: *"the biggest remaining item is chunk-mesh building at 29.7 ms
a frame - `sync()` gives each view its own 'three meshes or 2.5 ms' budget, so four views build at
four times one player's rate."* That reading was wrong, and the way it was wrong is the interesting
part: **almost none of those 29.7 ms were four views building four views' worth of world. They were
the same three chunks being built and thrown away, once a frame, for ever.**

### What it was

`sync()` decides what to build and what to let go in one pass, and the two tests did not agree:

| | reach |
|---|---|
| want: `if(d>R+(b.pass!=null?65:0)+72*front/d)continue` | R + 65 for a pass deck, + up to 72 dead ahead |
| drop: `Math.hypot(...)<Math.max(R,g.viewReach||0)+45` | R + 45, flat |

So an expressway or mountain-pass chunk in the 20 m band between `R+45` and `R+65` was **added to
`want` and built by the loop above, then dropped by the loop below, inside the same call.** Next
frame, the same. `AUDIT.md` states the invariant this breaks in so many words - *"third.js builds one
mesh per chunk and keeps it"* - and in split screen that sentence had been false for as long as the
two radii have disagreed.

**One player never meets it, and the reason is not the one I wrote down first.** My first explanation
was that a full-screen view's `R` is bigger, putting the band outside the streamed world. That was
wrong - `R` floors at 150 in every view, split screen or not, because `viewReach` in the flat driving
view is only 70-80 m. The real reason is simpler and is the same family as `far()`: **`want` is per
view, and the drop loop only ever considers chunks the view BEING DRAWN does not want.** With one
view, everything that has been built is wanted, so the drop loop never looks at any of it and the
mismatch between the two radii cannot fire. A second player far enough away is what makes view 1's
`want` exclude the chunk view 0 has just built - and then the keep test is the only thing between it
and the bin.

The three measurements that settle it, all on seed 413:

| | chunk `-5,19` (a pass deck ~200 m from the player at (-360,1080)) |
|---|---|
| one player, that same place | built **once** in six seconds |
| four players standing together | no chunk built more than once - every view wants the same chunks |
| two players 815 m apart | built **323 times** in six seconds (with `1,13` at 323 and `-5,25` at 317) |

That is 1.9 s of CPU out of 6, for three chunks nobody had moved. And it is **ordinary chunks too**,
not only pass decks, in any view whose focus carries a heading: the flat driving view passes a camera
centre with no heading, so its want radius is just `R`, but the chase and on-foot views pass the body
itself and the front term takes them to `R+72` - 222 m against a keep radius of 195.

That is the same shape of fault as `far()` one level down, and it hid in the same place: a
one-player measurement cannot see it, and a check that counts work *per view* calls it correct.

### The fix

One function, two call sites, so the two radii cannot drift apart again:

    const overR=(b,dx,dy,heading,d)=>(b.pass!=null?65:0)
     +(heading==null?0:72*Math.max(0,dx*Math.sin(heading)+dy*Math.cos(heading))/Math.max(1,d))

The want test is `d>R+overR(b,dx,dy,f.a,d)`; the drop test keeps anything within
`max(R,viewReach)+45+overR(b,dx,dy,a.a,d)` of any player - the same reach plus 45 m of hysteresis. It
keeps exactly what some view could ask for next frame and nothing more, so no extra meshes are held.

Measured on one copy of the tree with and without the patch, interleaved so machine drift falls on
both halves, seed 413, **load average 6-15** (quoted because nothing here is quotable without it):

| | before | after |
|---|---|---|
| 2 players 815 m apart, parked: chunk-mesh ms a frame | **5.68** | **0.90** |
| ... far-chunk builds in 8 s | 1,367 | 49 |
| ... chunks built more than 3 times | 3 | 0 |
| 4 players in 4 districts, arriving: p50 frame | **24.1 ms** | **16.6 ms** |
| ... chunk-mesh ms a frame | 9.6 | 1.15 |
| 2 players apart, driving 22 m/s: chunk-mesh ms a frame | 5.06-5.61 | 0.65-0.94 |
| ... chunks built more than 3 times | 34 and 9 | 0 and 0 |
| **4 players apart, driving 60 m/s: p50 frame** | **69-85 ms** | **21-25 ms** |
| ... chunk-mesh ms a frame | 9.1-10.4 | 2.3-4.5 |
| 1 player, any of the above | no change | no change |

Four players driving at speed is the honest headline: **69-85 ms a frame became 21-25.** One player
is untouched in every configuration, which is what a split-screen fix should look like.

### And the trade that was NOT made

The per-frame budget the last agent described was then built, measured on top of this fix, and **not
shipped.** It works exactly as advertised - with the budget shared, the number of frames in which
more than one view builds a distant chunk goes from 15-23 to 0 - but with the churn gone there is
nothing left for it to buy, and what it costs is the one thing Robert has already ruled out. The
numbers are in `PERFORMANCE.md`; the short version is that it defers work rather than removing it,
so the world finishes building **47 m closer** at the tenth percentile in the flat driving view
(152 m to 105 m) and, in a view that actually sees that far - on foot, R=190, with the fog plane at
165 m - from about 184 m, just out of sight, to about **102 m, well inside it**. Chunks arriving in
the 84 m close zone still unbuilt roughly triple, and `city.quality` at four players does not move at
all: 0.6 either way.

`tools/splitcost.mjs` grew a second phase to hold the churn shut: it counts, it counts by wrapping
`third.chunk` and `third.chunks.delete` - which exist on both shapes of the code, so it would have
gone red on the broken build rather than reading a structure only the fix has - and it refuses to
believe a clean count unless a pass deck is actually streamed in the band, because a check pinned to
a place stops testing when the districts move. Three mutations, three red.

---

## Nothing in `tools/` waits for ever any more (2026-12-25)

The root cause of 2026-12-24 - thirty-six check processes hung for five to twenty-three hours, half of
every node process on this Mac, load average 42, Chrome refusing to start - was one line of library
code and one habit built on top of it. `b.eval` is a `Runtime.evaluate` with `awaitPromise`, so a
wedged renderer **never resolves it and never rejects it**, and
`for(let i=0;i<480;i++){await b.eval(...).catch(()=>false)}` is therefore not a 120-second poll. It is
iteration one, for ever. It was left alone that day because several agents were driving `cdp.mjs` at
that moment; this is the quiet window being taken.

**Measured before choosing a number**, because this repo has already killed two honest checks with a
watchdog set from a stale comment. Worst of every sample, at load 7.7-22.1 with three headless
browsers up: trivial eval 115 ms, small DOM read 134 ms, screenshot 1.5 s, `world.stream(r=7)` into
virgin ground 591 ms, chrome launch to page-ready 3.7 s. The ceiling is not set by any of those: it is
set by the calls that deliberately ask the *page* to wait, and the longest is `busted.mjs`'s arrest
test, **six hundred animation frames inside a single evaluate, 10.2 s**. So `CALL_MS` is 120 s - 80x
the worst round trip, 12x the worst honest wait - and `PROBE_MS`, for the inside of a poll, is 10 s.
Callers that knowingly ask for longer pass their own budget.

**What changed.** The guard is on `send`, the funnel every reply comes through, not on `eval`:
`crewhud.mjs` already had a `Promise.race` around its evals and was still exposed, because
`Page.navigate`, `Emulation.setDeviceMetricsOverride` and `Page.captureScreenshot` do not go through
`eval` and it makes all three calls. A dying socket - every pending id a promise nobody will settle -
now rejects too, which was a second road to for-ever that the diagnosis had not noticed. A non-answer
is its own type (`CdpTimeout`, `CdpGone`, both true to `noAnswer()`); a page that *throws* stays a
plain `Error`, because that is an answer. And all **fifteen** count-bounded polls - fourteen across
`look.mjs`, `thumbreach.mjs`, `crewhud.mjs`, `splitcost.mjs`, `abshot.mjs`, `perf.mjs` and one in
`cdp.mjs` itself - are bounded by the clock through `until()`, which reports *"the page said no"* and
*"chrome never answered"* as the different things they are.

**Shown on a real wedge**, not on a deleted line: a page blocked in `for(;;){}`, so Chrome genuinely
cannot answer. Before, the repo's own polling loop was still on **iteration 1 of 480 after ninety
seconds**. After, each call rejects naming what did not answer, and a clock-bounded loop gives up at
its own deadline saying nothing was asserted.

**`tools/cdpguard.mjs`** holds both halves shut in about 50 s and is a check, so the suite runs it. It
asserts the shape - no count-bounded loop in `tools/` may poll the page through an evaluate, which
**fails on the old build in fourteen places at once** - then six properties of the guard against a
genuinely wedged renderer. Mutation tested: control green, the timeout deleted (red, by its own
watchdog, which is the lesson - without a guard the only way to discover the guard is missing is to
hang), the old loop put back in one tool (red, naming the file), and `cdpNoAnswer=false` so the
rejection still fires but no longer declares itself a non-answer (red).

**That last mutation is the one worth remembering.** With it, a wedged renderer is reported as
*"chrome answered 3 times, so the page WAS observed and this is a measurement of it."* Every word is
false and all of it reads like a verdict on the game. Deleting a timeout makes a demonstration hang,
which is obvious; making a timeout indistinguishable from a verdict is how a check starts lying, and
only the second mutation finds it.

**Still true, and written into MACHINE.md rather than only here:** the guard bounds a *call*, not a
*check*, so every check that waits still needs its own watchdog; a wedged renderer now burns a core
for up to `CALL_MS` per call instead of for ever, which is the price of a ceiling generous enough
never to fire on honest work; and none of this reaps anything, so the cap and `reap.mjs` matter
exactly as much as they did.

---

## The stunt cinematic, in the view most people play in

Robert's brief was *"Going through a stunt jump in high speed will slow down the camera in a cinamatic
way just like the new gta 6 does it"*. The slow motion worked, the audio duck worked, and **the camera
move did not happen on a default install.** `prefs.view` defaults to 0 - Chase - and `city/main.js`
only calls `third.chase()` for a view with `behind` set, so Chase, Close, Wide and Overhead (four of
the six) are drawn by `third.drive()` through a `T.OrthographicCamera`. Everything `stuntFrame()`
produces - a dolly out, a drop, an orbit, a change of lens - that camera either ignores or cannot do.

So the four orthographic views have a shot of their own now: **the same state machine, a second
presentation of it.** `g.stunt`, `stuntArm`, `stuntTick`, `stuntRate`, `stuntBack` and every exit are
untouched; what is new is `stuntOrtho()`, `stuntOrthoOn()` and `stuntBlend()` in `city/stuntcam.js`,
and about thirty lines in `drive()` that apply them.

**The move.** An orthographic camera has no lens and nothing to gain from an eye that moves, but it
has a frustum and a position in it:

- **the frame opens** - the frustum widens by `O_WIDE` (.18), eased in at the lip
- **the frame leads** - the picture slides `O_LEAD` (.28 s) of the car's own travel ahead, so the car
  sits back in frame and what you are looking at is the ground it is coming down on

The drift is capped at `O_FRAME` (.3) of **the view's own smaller half-extent**, which is what keeps
the car inside its own picture whatever the window and whatever the split.

**Why the opening is modest, which is the part that needed measuring.** `city/scene.js` already
shrinks the drive camera's scale with the car's height (floor .66) and its speed (floor .84), so at
the apex of a fast jump the frame is up to 1.52x wide of its own accord - and that widening is
smoothed at 4.4/s, so it arrives late. Photographed off a real ramp: **at the lip the camera's own
widening had done 9.7% and the cinematic 15%; by the apex the camera had overtaken it.** The
cinematic's job is the commitment at the lip. Repeating the camera's own opening just makes the car
smaller, which is the bug the perspective version shipped and had to take back.

**The numbers were set by looking.** The first set (.22 / .45 s / .32, capped off the view's *width*)
was photographed through a real jump with the new `tools/stuntshots.mjs`, and at the apex the car was
small and shoved into the bottom-left corner - because the lead ADDS to the 0.345 s of lead
`scene.js` already applies. Trimmed to .18 / .28 s / .3 and re-shot.

**Per view, deliberately.** The blend lives in `this.driveS[i]` beside `this.ortho[i]` and
`this.reachV[i]`, and `stuntOrthoOn()` asks about *this view's* car rather than about the game.
`g.stuntOK` is false in split screen today, so this guards a case that cannot arise - which is
exactly why it is a guard and not a comment: `AUDIT.md`'s one-cache-two-callers fault cost 58 ms of a
77 ms frame and was invisible to every check in the repository because all of them had one player.

**`tools/stuntcam.mjs` section 10** is the assertion that would have caught the gap: it reads `POVS`
out of `scene.js` and `prefs.view`'s default out of `main.js`, works out which views a default
install uses, and fails if they have no shot. Then: the identity at blend 0, that it is a shot at
all, two bounds on the opening (an absolute one, and one against `scene.js`'s own floors read out of
`scene.js`), the drift capped by the frame and driven by the speed, nine real flights for the
envelope, the close on the landing against the slow hand-back after a crash, and the per-view gate.
Nineteen mutations, each red with its own sentence.

**Two of those mutations found holes in the check rather than in the game**, and both are in
`AUDIT.md`: a decision taken inside `drive()` could not be tested at all until it moved into
`stuntOrtho()`, and `drive()`'s own *comment* satisfied the regex asking whether `drive()` calls
`stuntOrtho()`.

**`tools/stuntshots.mjs`** is new: one page, one real jump, a burst of screenshots through the
flight, each labelled with the blend, the frustum in metres and where the car actually lands on
screen. It is a TOOL, so the suite skips it. Its honest limitation is written into its header and
into `AUDIT.md`: a screenshot stalls `requestAnimationFrame` and `main.js` caps a frame at 0.25 s, so
photographing a whole flight always ends the cinematic on its 3.2 s wall-clock ceiling rather than on
its landing - `--land` exists for that, and photographs the touchdown without stalling the flight.

---

## The pure-node hangs, diagnosed - and the tidy story taken back (2026-12-25)

Three places in this repo said the pile of 2026-12-24 had one root cause and that the cause was
`cdp.mjs` never timing anything out. `MACHINE.md`'s opening, this file's own entry above
(*"was one line of library code"*), and `tools/reap.mjs`'s header all said it. **Of the processes
anybody named in that pile - acoustics six times over, discovery at 23 h, midnight at 22 h, metro
seven times, a perf.mjs at 20 h - exactly one drives a browser.** The rest never import `cdp.mjs`.
That fix would have bounded one of thirty-six. All three places now say so.

**How the five were measured, because running one and waiting is what made the pile.** Each was run
under node's own inspector (`node --inspect=<port> <check>`) and paused periodically with
`Debugger.pause`, which interrupts a spinning JS loop and names the function and line. Repeated
samples at different places mean it is advancing; the same frame every time means it is pinned. One
check at a time, load average 4.9-8.2.

| check | wall | CPU | verdict |
|---|---|---|---|
| `midnight.mjs` | 12.2 s | ≈ wall, 90-95% | terminates, and is fast |
| `discovery.mjs` | 17.4 s | ≈ wall | terminates, and is fast |
| `acoustics.mjs` | 242.2 s | 3 m 45 s, 89-91% | terminates; honestly slow; ~1 GB resident |
| `kestrel.mjs` | 450.9 s | ≈ wall, 94% | terminates; honestly slow |
| `wildlife.mjs` | 637.4 s | ≈ wall, 93% | terminates; the slowest check here |

**And then the same two against the tree of that night** (`git archive bf4cde1`, which was HEAD for
the first half of the window those processes were started in): `discovery.mjs` **2.0 s**,
`midnight.mjs` **2.7 s**. So the discovery found at 23 hours was a two-second check and the midnight
found at 22 hours was a three-second one - a factor of about **forty thousand**. The worst contention
ever measured on this Mac (SWARM.md, load 158) stretched a check twelve to twenty times. Contention
is not within four orders of magnitude of explaining those two.

**So, in three parts, and the third one is an admission.**

1. **The duplicates are explained and are not a bug at all.** `acoustics` honestly takes four
   minutes. **This harness backgrounds a foreground command at 120-180 s**, so a check that honestly
   runs for minutes never returns to the agent that started it: the agent gets no result, cannot tell
   slow from hung, and starts it again. `reap.mjs` already said *nobody chose to run it five times*
   without naming the mechanism. Six copies at ~1 GB each is ~6 GB of the 13.6 GB that filled this
   Mac. (This was watched happening live while doing the work: three commands here were backgrounded
   at 120 s, and two checks started by accident had to be killed by PID.)
2. **`metro`'s seven** already had their cause written down in MACHINE.md rule 3a.
3. **The two long singletons are NOT explained, and the evidence is gone.** `discovery` at 23 h with
   1,133 minutes of CPU burnt was spinning rather than starving - a starved process accumulates
   little CPU - but both committed states on either side of that window terminate in seconds, the
   working tree of the moment (several agents mid-swarm, uncommitted) cannot be recovered, and the
   raw `ps` census was never saved. Rule 3a's shape fits, and so does a half-written module imported
   mid-edit from the shared checkout. **Neither can be shown, so neither is claimed.** Better a gap
   in the account than a second story that has to be withdrawn.

**The `Math.ceil(dist/0)` family was swept across `city/` and `tools/`.** Nothing is reachable from
any seed or world state. `city/distance.js:167` (`R=Math.ceil(far/B)` used as a loop bound) is the one
unguarded member and spins only if a mutation sets the chunk size to zero; `city/relief.js:180` has
the same shape and is already bounded by `count<24`; `city/rail.js:123` throws rather than spinning;
`city/routes.js:72` is already written `Math.sign(...)||1`. **None was changed**, deliberately: a
clamp turns a mutation's hang into a silent wrong answer, which is worse than either. The general
protection is the budget, which bounds every such site at once including the ones the sweep missed.

### What was built: `tools/deadline.mjs`, and why the obvious version does not work

**A `setTimeout` watchdog cannot guard a sweep, and MACHINE.md used to tell you to copy one.** A
sweep is one synchronous stretch of JavaScript; the event loop does not turn until it ends, so the
timer waits in the queue behind the thing it was meant to interrupt. Measured, node v25.6.1: a
10-second timer set before a 60-second synchronous loop printed at **60.01 s**. That is very probably
why none of these checks ever had a watchdog - the advice on offer did not work and would have looked
like it did.

So the check runs on a **worker thread** and the empty main thread holds the clock. An empty main
thread still turns its loop, and `worker.terminate()` stops a thread spinning in `for(;;){}` through
the same V8 interrupt that lets DevTools pause an infinite loop - measured, terminated at **5.00 s**
of a 5-second budget. A budget checked *inside* the loop fires only between iterations and would have
been blind to exactly the `metro` failure. It is still one process: worker threads live inside the
process that made them, so `ps`, `reap.mjs` and `budget.sh` see what they always saw. Progress goes
through a `SharedArrayBuffer` rather than a message, because the thread that has to report where it
is, is the thread about to stop turning its loop - the first version throttled messages and reported
*"world 29 of 64"* for a spin that was in world 30.

A fired budget prints **NOTHING WAS ASSERTED**, names how far it got, prints the load average, and
exits **3**. `tools/run-one.sh` now files a 3 under `timedout` beside the 137 of its own SIGKILL, so
the suite reports it as TIMED OUT and never as a failure.

**Mutation tested, control first, on an `rsync` copy** (`--exclude=.git --exclude='tools/.out'`):

- control on the copy, twice: `Passed 64 worlds: both courses, clearance, ghost, retries, rewards and exit`, exit 0.
- a spin of the `metro` shape (`Math.ceil(100/0)`) inside **one iteration**, on seed 30:
  `midnight: OUT OF BUDGET after 20.0 s of a 20 s budget ... NOTHING WAS ASSERTED past this point ... it got as far as: world 30 of 64`, **exit 3**. It names the exact input.
- the same mutation with the budget **taken back out**: never terminates. Sampled at 45 s and 100 s,
  pinned on the same frame both times (`course @ city/midnight.js`), 1 m 32 s of CPU in 100 s of
  wall, killed from outside. That is the counter-control, and it is what the old build does.
- a genuine fault (stage-one reward 40 -> 39): `AssertionError ... 39 !== 40` with the file and line,
  **exit 1**, filed by `run-one.sh` under `failed`. The wrapper does not swallow a verdict.
- the fired budget through `run-one.sh`: filed under `timedout`, log ends
  `[suite] ran out of its OWN budget (exit 3) - NOTHING WAS ASSERTED by this check`.

Budgets: `midnight` 300 s, `discovery` 300 s, `acoustics` 1000 s, `kestrel` 1800 s, `wildlife`
2400 s - about four times each measured runtime, floored at 300 s and kept under the 45 minutes at
which `reap.mjs` would collect them. `SWEEP_BUDGET=<secs>` raises one on purpose. **The cost, named
rather than hidden:** four times is not generous against load 158, so under that contention these
will fire on honest work - but a budget **exits**, and one extra live process is not an accumulating
pile. Seventeen minutes ending in an honest *nothing was asserted* beats twenty-three hours ending in
nothing at all.

Also corrected while in here: MACHINE.md rule 3 still claimed *"the slowest legitimate check in this
repo is `wildlife.mjs` at 43 seconds"* and drew the conclusion that *"anything running for more than
a few minutes is hung, not busy"* - two paragraphs above its own correction of that same figure. It
is 637 s. That sentence would have had somebody reap an honest `wildlife` every time.

**Generation itself was fuzzed too**, since these checks are mostly `generate()`: 6,864 chunks timed
one by one across 572 seeds and a 140 x 900 chunk window - median **18 ms**, p99 **116 ms**, worst
**258 ms** (seed 2059, chunk -68,140), **nothing over a second**. No seed or chunk in that sample
fails to terminate. By-product worth keeping: that is ~6x a sweep's 2.8 ms a chunk, because a sweep
walks neighbours and hits the `terrain.js` memos while random access misses every one. **A per-chunk
cost measured by jumping about is not the cost a sweep pays.**

**Still not budgeted, named so it is a known gap:** twenty-five more checks in `tools/` have the same
shape - `canal`, `chocolate`, `cockpit`, `composition`, `dolphins`, `ducks`, `frontier`, `hearth`,
`hills`, `horses`, `icefishing`, `lavabank`, `obsidian`, `rail`, `reef`, `riverside`, `sailboat`,
`scale`, `searchlight`, `sizes`, `solar`, `squad`, `tulips`, `tumbleweed`, `verge`. Wiring one is two
lines; **setting its number is the work**, and it must be measured rather than guessed, a few at a
time. MACHINE.md carries the list.

---

## Ten agents on the nature models, and what merging them cost

Robert: *"set up 10 subagents who wioll be tasked with making all of the nature and terrain 3d
models more detailed. then also to add more variety i want 20 more 3d models added to the nature and
terrain."*

**What landed.** All 32 nature types renovated and 22 new ones, so the category went from 32 to 54.
Box counts roughly doubled to tripled across the board - volcano 55 -> 137, seaStack 5 -> 39, basin
4 -> 42, tulipbed 8 -> 48, canopy 30 -> 62, oak 16 -> 38. Every new type is really placed in the
world, which `tools/catalogue.mjs` is what proves: it fails on a catalogue entry nothing makes.

**The split is what made ten agents possible.** One `city/models-*.js` per group, one owner per
file, `tools/modelsplit.mjs` holding the line that no type is claimed twice and none is left behind.
Seven new files came out of this round: `models-trees2`, `models-landform`, `models-volcanic`,
`models-shore`, `models-farm`, `models-garden`, `models-groundcover`, `models-alpine`. Four models
moved out of the file that PLACES them (`verge.js`, `civic.js`, `tulips.js`, `hills.js`) and two of
those four turned out to be broken the moment they came under the instruments - see below.

**What the merge cost, honestly.** Ten branches off one base, merged one at a time. The shared files
- `catalogue.js`, `models.js`, `typenames.mjs` - conflicted on nearly every merge, always the same
way: two agents appending to one list. Trivial but not automatic, and one of them was committed with
conflict markers still in it because a `tail -12` hid the conflict line. **Check `grep -rn
"<<<<<<<"` before every merge commit, not the merge tool's summary.**

**Four of the new models were in pieces and only `tools/connected.mjs` could see it.** snowDrift,
birchstand, fallenlog and fungusStump each had a part placed by its own hash that ended up past the
half-extent of the thing it was bolted to. Right box count, right colours, right height, perfect
photograph, two or three separate objects. `connected` was not in the list of checks the agents were
asked to run, which was my omission, not theirs. Four new traps went into RENOVATION.md out of this
round: a hole is dug downwards and a model is not; a hash runs out of bits at 32; `connected.mjs`
and the palette census read `city/models-*.js` **by filename**, so a model drawn in its placer is
outside both; and a part belongs to the face it sits on, not to a fraction of `w`.

**Three regressions the full suite caught after everything was merged**, none of which any single
branch could have seen:
- `models-volcanic.js` exported `VERGE` and so does `lavabank.js`. Two files in `city/` exporting one
  name kills every module the moment something imports both (`tools/exports.mjs`).
- 110 lava tubes stood in the carriageway of the expressway's ground approach. A placer that keeps
  clear of the roads at the chunk EDGES says nothing about an overpass coming down through the
  middle (`tools/skyway.mjs`).
- A cattle trough took the spot `verge.js` wants for a telegraph pole, and verge.js skips a pole
  whose footprint is taken: seventeen chunks lost one (`tools/verge.mjs`).

**The lesson for the next swarm.** Give every agent the checks that guard the SHAPE of a model
(`connected`, `sizes`, `roofcut`) as well as the ones that count it, and run the full suite once
after all the branches land - not after each one. Three of the six failures in that run were
interactions between branches, which is exactly the class of fault a per-branch check cannot reach.

---

## Snow country gets a wolf pack and a moose (`city/fauna-snow.js`)

The snow had the reindeer and nothing else, so every snow chunk with anything alive in it looked the
same. Two animals that read completely differently now share it: five low grey wolves in a file at a
lope, and one enormous dark moose that does not go anywhere. Both are `n % 4` against the reindeer's
`n%4===1` and so cannot land on a reindeer chunk; `tools/snowfauna.mjs` asks both painters about
every snow chunk in the sweep and fails if any chunk is claimed twice, which is the fault the chain
makes silent (the second painter asked simply never draws, and `faunasplit` stays green because the
first one still draws everywhere else).

**Three things found by driving to them, after every number had already agreed.**

1. **Every animal in this game that was run over vanished instead of falling over.**
   `reactions.js struck()` identifies a figure by `n` and varies the throw with `n % 4`. For a
   pavement figure `n` is an index. For an ANIMAL it is a NAME - `'3,4/deer0'` - because the animals
   are drawn rather than simulated and a name is the only stable handle they have. `'3,4/deer0' % 4`
   is `NaN`, so `push` was `NaN` and the animal was thrown to `NaN, NaN`: a mesh with no coordinates.
   Deer, sheep, camels, reindeer and cattle all had it, on `main`, for as long as animals have had a
   knock-down. `tools/knockdown.mjs` could not see it because it reads the SOURCE for the wiring
   rather than driving a car through one. Fixed in one place with a `vary()` that hashes a string and
   passes a number through untouched, so no pedestrian moves by a millimetre.
   **The shape of the trap is worth more than the fix:** the topple itself was perfect, because
   `tilt` does not go through the arithmetic that broke. A check that measured only how far the top of
   the animal came down went green on it - mine did, until it was mutation tested against the bug it
   had just found. It now asserts every number is a number.
2. **A moose stood inside a log cabin.** Snow village is the only snow zone with BUILDINGS in it, and
   no existing herd had ever had to solve that - the cattle are in the polder and the sheep in a
   meadow. A fixed offset off the chunk corner is fine in an empty field and wrong in a village. The
   moose now picks its spot: a dozen candidates off `n`, scored against `b.items` by the item's own
   footprint, roomiest wins. Deterministic, and it works in a village, a forest or on a mountain
   without being told which it is in.
3. **Bone-white antlers are invisible in snow.** The palmate rack is the whole of a moose at the
   distance you pass one, and it was drawn the ivory an antler is in a museum - against white ground
   that is nothing, leaving a dark body on pale legs and no moose. Brown now. No measurement could
   ever have caught this: a box's width does not know what is behind it.

**Two things left failing, both older than this work and both about the fauna split** (`4c242d8`):
`tools/knockdown.mjs` still reads `happenings.js` for the deer and the sheep, which moved to
`fauna-herds.js`, so it fails on `main`. And `tools/drawn.mjs` fails on `main` because
`fauna-herds.js:herdsFauna` is not in its register - while `fauna-snow.js` is INVISIBLE to that
register, because it draws only through the `put`/`plain` it is handed and the register finds
painters by grepping for `s.box(`. Registering it as it stands would fail the other way. Both want
one fix across the whole chain rather than ten, and belong with whoever merges the chain.

**Screenshots: use Cruise.** `main.js` already says so and it is still the single biggest time sink -
in Classic the police bust a parked car within seconds of a teleport, three times in this session
before the mode was changed.

---

## `tools/planted.mjs` - is anything standing inside anything else?

Built after the grassland wave, out of an instrument that was in a scratchpad and should not have
been. The grassland placement put three swathes of cut grass and an ant hill inside the farm's own
barn in one column and its diner in the other, **at every seed**, and a heather patch inside a pine -
nineteen across three worlds, with every box count, every palette, `connected`, `roofcut`, `sizes`
and the catalogue cards green throughout. They had to be: all of those measure a model against
itself. **A prop inside a barn photographs fine and counts fine.**

Swept properly the fault is everywhere, because about thirty placers build this world and not one of
them asks whether the spot is taken: **8,278 solid items have their middle inside another, in 108
kinds, over 54,723 chunks and all 93 zones.** 3,772 of them are a single fault - a street tree or a
crate dressed onto a plot without anyone asking what building is on it (`civic.js`, `curb.js`). The
check lands with that table RECORDED rather than asserted away, for the reason `sizes.mjs` gives for
pinning at today's worst: a check that is red on landing is a check thirty agents learn to read past.
A new pair fails; a known one multiplying fails; anything deeper than anything in this world has ever
been fails. The table is the score and it is meant to go down - the summary names any line that can
no longer be found so it can be deleted.

**The argument for it arrived while it was being written.** The ten rock formations that landed in
the same wave added fifteen more kinds in one commit - boulders and snow pines inside `balanceRock`,
`cliffFace`, `dolmen`, `erraticTrain`, `limePavement`, `rockShelter`, `screeFan`, `slotMouth`,
`tiltedBeds` and `tor` - with every check that wave ran green. There are about a hundred and fifty
models still to come.

Mutation-tested five ways, and the controls for two of them run on every pass rather than living in a
comment: a crate in the middle of a barn must be found and the same crate beside it must not, both
through the same `scan()` the world goes through. The other three were run by hand - the real fault
put back (fires, naming type, zone, chunk and depth), a recorded count moved (fires), the window
narrowed (fires on the chunk floor).

Three things it cost, all in [`AUDIT.md`](AUDIT.md): a fix in a fixed direction walked an item into
the barn it was escaping; moving a prop out of a building pushed it into the building's DOORSTEP,
where `inside.js stoopsIn()` deleted it outright; and the first sweep window looked complete while
missing volcanic country at both ends. The trough that caused the second of those now stands at
u 19 v 25, which clears the farmhouse, its doorstep and the roadside fence line at once - 752 poles,
261 fence sections and every bus stop, post box, lay-by and sign in three worlds, exactly `main`.

## 2026-12-30 - the river does something

The medieval river is 192 chunks of one shape: road, grass bank, eighteen metres of flat teal, grass
bank, road. Everything in it was man-made - a timber landing in one chunk in three, a rowing boat
beside most of those, and a weir wherever `hydrology.js` takes the fall all at once. **Nothing the
river itself does was in the game at all.** A river is the most legible thing in a landscape: it
falls, it breaks white over rock, it eats one bank and builds the other, it piles timber against a
snag, and it leaves a line of grass in a tree fork two metres above where it is today.

So: `city/models-n-river.js`, ten models, placed by `city/riverside.js riverNature()` at four spots a
chunk. They were chosen to be ten different READINGS rather than ten pools - the game already has
`tidePool`, `basin`, `frozenPool`, the ford in `models-n-woodland.js` and the cascade in `earth.js`,
and an eleventh of any of those would have been wasted. The one VERTICAL water (`cascadeStep`), a
bowl you look down into (`plungePool`), broken white in open channel (`riverRapids`), water that is
NOT moving (`eddyPool`), a tangle of timber (`logJam`), architecture built by an animal
(`beaverDam`), the only vertical earth (`cutBank`), graded ground you drive over (`gravelSpit`),
masonry and iron (`millRace`), and the only thing on the river above your head (`floodWrack`).

**The fact that decided every one of them:** on a water tile, z = 0 IS the water surface. Measured at
chunk -36,-20, `ground()` returns exactly `waterZ` to three decimals at every u across the channel,
because `terrain.js` brings the land down to the water and the chunk's own painted ground mesh is the
river. There is no "under the water" to draw in, so deep water is a darker box standing PROUD of the
river, a plunge pool is a RIM with its water stacking up from a floor inside it, and a cascade's pool
is higher than the river rather than its tailrace being lower. Written up in `RENOVATION.md`.

**`tools/buried.mjs`, and the twenty-two parts that were drawn and invisible.** A box sealed inside a
bigger box is a draw call you paid for and can never see, and no count can see it - `RENOVATION.md`
had four of these in one model and this is the tool for it. On the first build of these ten it found
twenty-two, every count green: a chute drawn inside the rock it pours through (because one column of
a table held a full width where every other use of it was a half width, so the two notches the chutes
stand in did not exist at all), two sticks inside the white water in a dam's spillway, a beaver's
entrance inside its own lodge and then inside the dam when it was moved clear, shell litter inside
the ridge it lay on, a grating 89% inside its own frame.

**And the hole buried.mjs cannot close by itself**, which is the part worth keeping: it builds the ONE
example the sweep finds. An eddy's line of scum added `cos(a)*r` to an x the bank sign had already
flipped, so on one bank it swung into the shingle bar and was 99% buried - and on the other bank it
was perfect. buried.mjs found the good side and said nothing. `tools/rivermodels.mjs` builds every
variant (both banks, both flow directions, six styles) and caught it.

**Asking what is under a model.** `riverNature()` cannot ask `world.surface()`: `world.js` says so
over `parapets()` and means it - surface() asked mid-generation reaches into neighbours that do not
exist yet - which is why the parapets are a second pass. So the generator asks the water itself
(`hydrology.waterZ` against `terrain.ground`, the two things that DECIDE where the river is) and
`tools/rivermodels.mjs` asks `world.surface()` afterwards, per item, in a built world. A guard that
silently drops an item is worse than no guard, so that check counts what was placed per kind as well,
and insists every kind turns up in the chunks `connected.mjs` and `modelsplit.mjs` actually sample.

**Two checks were already failing on `main` at `e210dc1` and are left failing.** `tools/riverside.mjs`
stops at line 82: its own scan walks u in 0.05 steps, the step that should land on 15 lands on
15.000000000000078, `b.x + that` at x0 = -1728 rounds back to exactly -1713, so `mod(x,48)` is 15.0,
`u>15` is false, the scan first sees water one step late at 15.05, and `15.05-15` evaluates to
0.05000000000000071 against a bar of `<= 0.05`. That is the check's arithmetic and not the world, and
relaxing a bar to go green is not this agent's call to make. `tools/flowline.mjs` fails identically
before and after this work - "a shoreline rises at 741% out of the water, which is a wall" - and is
terrain, nothing to do with models. Both were confirmed by running them in a worktree at `e210dc1`.

**And a screenshot that was of somebody else's game.** `tools/look.mjs` connected to port 5502, which
on a shared machine is whoever started first - tonight a `python3 -m http.server` from a different
checkout. The picture came back green at 60 fps, in the right zone, containing ten models that are
not in this worktree and none of this worktree's own. `look.mjs` takes `--port` now, and `AGENTS.md`
says to serve your own worktree and name it.

## Ten sea animals, and the gate that was deleting every animal on the water

`city/fauna-sea.js`: a whale blowing and sounding, a line of orcas with their fins up, a manta under
the surface, a smack of jellyfish, one shark fin and its wake, a cormorant drying its wings on a post,
oystercatchers lifting off the tide line, a turtle basking and swimming, a row of puffins on a ledge,
and a gannet dropping straight down into the sea. `tools/sealife.mjs` is the check behind them.

**The thing worth more than the animals.** `city/streets.js` had two `continue`s standing in front of
`eventArt` - `if(b.hw||b.hw2||b.lake)continue` and the `b.north` branch - and `eventArt` is the one
painter in that loop that is about things ON water. Every chunk of Lake, The Sound and Open ocean is
`b.lake` (1,433 of seed 413 out to ±60), and the whole north coast takes the other branch. For all of
them **the animal painter was never called.** Not throttled, not culled: never asked.

So **the ducks and the dolphins have never been drawn in this game**, and `tools/ducks.mjs` and
`tools/dolphins.mjs` have been green the entire time - they call `eventArt()` directly and therefore
start on the far side of the gate that was deleting their animal. The photograph is the proof: a lake
with a dock, parasols, two boats and not one duck on the water; the same lake after the fix has ducks
and wakes all over it. AUDIT.md already names this shape ("a feature can be complete and still never
be reached") and it still cost a session to find, because every instrument agreed the ducks were fine.

**Four lessons that each cost real time here:**

1. **A placement search that walks a LINE is not a search of a chunk.** Both searches in this file
   started as `b.x+mod(n*7+k*13,40)` beside `b.y+mod(n*11+k*29,40)` - a and v advancing together, so
   twenty-four tries walk one diagonal. That found no cliff waterline in *any* chunk of Cypress
   Cliffs, Pelican Bluffs or Juniper Point, and raising the number of tries changed nothing, because
   more steps along one line is still one line.
2. **And a LATTICE is not either.** Replacing it with a 6×6 lattice found the cliffs and then lost the
   bay: 23 oystercatcher chunks became 3, because a tide line is a strip a few metres wide and a 7.4 m
   lattice steps straight over it. A waterline is a one-dimensional thing inside a two-dimensional
   chunk and no sampling pattern is aimed at it. It is found by taking any point of SEA - which a
   lattice is good at, because sea is an area - and walking outward until the ground stops being water.
3. **A box that SQUASHES swallows its own children.** The jellyfish bell is `.22/pu` tall, so it is
   tallest exactly when it is narrowest, and at the bottom of its pulse it contained both of its
   trailing strands - 140 buried boxes in one sample. Then two oystercatchers .19 m apart, one bird's
   head wholly inside the other's body, 83 of them; then the shark's fin sinking into its own shadow.
   `tools/buried.mjs` could not have found any of these: it walks the types the world PLACES, and
   these are painted per frame off the hash and the clock, and they bury themselves at ONE point of a
   cycle. Driving the chain over the world AND over the clock is what finds them.
4. **A floor measured on one frame is hostage to the duty cycles.** The first version of the check
   sampled a single instant and reported 10 cormorant chunks where there are 22: the bird dives for 20
   to 40 seconds at a time. Shortening a dive by a second would then have failed honest work.

**Residues.** This file owns `n%4===3` and nothing else, which is the one set `fauna-coast.js`'s
pelican (every even n) and seal (`n%4===1`) can never take; the dial is `mod(n,16)` so that it stays
coprime with `fauna-city.js`'s `n%3`, whose pigeons reach Bluewater Bay. On mod 12 three of the four
inshore animals would have had no Bluewater Bay at all. `tools/sealife.mjs` asserts the invariant
against the world rather than trusting the comment.

**Also:** `tools/look.mjs` now takes `SC_SERVE` for the server origin. Port 5502 was found holding a
`python3 -m http.server` rooted at the **main** repo, so an agent working in a worktree got a flawless,
exit-0 photograph of somebody else's code - uncached, which AGENTS.md already says has cost two
sessions. You cannot tell that from the picture.

**Looked at in the game**, seed 413, headless at 60 fps: the puffins at rest and whirring off the
ledge, the orca pod, the whale's spout, the shark's fin and wake, the jellyfish drift, the manta, the
cormorant's spread-wing cross and its periscope swim, the gannet gliding with black wingtips over its
own plume, and the turtle basking. The oystercatchers were confirmed through the running game's own
module graph (63 boxes on dry sand, at rest at 0.50 m, lifted to 1.84–2.15 m with a car near) but
never cleanly photographed: the only vantage that frames the flock parks the avatar and the car on top
of it.

## Cultivated and garden planting: ten models laid out in rows

`city/models-n-garden.js` and `city/gardens.js`. Ten new nature models on one theme - planting that
somebody PUT there: vineyard rows on wires, a laid hedgerow, a clipped yew, a formal bed in blocks of
colour, an allotment plot, a greenhouse, a polytunnel, an espaliered apple on a wall, a pleached
avenue and a nursery of young trees in tubes.

The theme is ORDER, and that is the whole argument for it. Every other plant in this game is a mass -
the shrub, the gorse, the bramble, the fern, the heather, the reed bed, the thistle - and order is the
one reading none of them can give. It also makes the wild growth read better by contrast, and it makes
the LAND read: a vineyard is interesting because it is dead straight across a curved hill, and the
hill is more obviously a hill for having a straight line laid over it. So nothing in the file wanders.
What varies is which row, how tall this plant, where the gap is, which post leans - never the line.

They go in four zones, placed by a pass of its own: the Orchards above the starting city, the hillside
smallholdings of The Heights (the steepest ground any of this stands on), the medieval Fields and the
Polder farms. A chunk gets two parallel lanes of up to four plots each, and WHICH kinds come up steps
through the ten from a per-chunk offset rather than being drawn independently - the ford trap in
RENOVATION.md, where ten independent draws of a tenth each left one kind out of every sampled chunk
and outside every instrument with the run green.

Three things it cost, all now in [`RENOVATION.md`](RENOVATION.md):

- **35% of the gardens were on a road** and every check was green, because a carriageway is terrain
  and this pass was only looking at items. Found by driving to one. It asks `overAt(b.over,...)` and
  the 48 m grid through `logical()` now, which is what `World.groundSurface()` asks; measured with
  `World.surface()` over 41 x 41 chunks on two seeds, 0 of 189 gardens touch road, bridge or ford.
- **Five models came apart on a hill.** A row cut into flat courses is a staircase with gaps in it and
  `tools/connected.mjs` joins boxes only within 12 cm. Every course is drawn down to the ground at its
  own low end now, and every long run between two posts is as tall as the fall it spans.
- **A greenhouse drawn as open glazing bars was fifteen separate objects**, which is what the
  buried-box rule turns into if you follow it past the point where a roof stops being a roof. You see
  into both the greenhouse and the polytunnel from the SIDE - open frame above the staging, and the
  tunnel's side vent rolled up on its eaves rail, which is what a grower does with one in summer.

Measured: 571 boxes over the ten (32 to 97 each), 8 or 9 colours each, 0 buried, every one a single solid piece that
reaches its own height, no new pair in `tools/planted.mjs` (8278 before and after), and every type
found in all three sweeps the instruments use on seeds 413, 7 and 99.

## Every wreck in the game was the showroom model painted grey

Robert: *"there is a glitch where when a plane crashes and explodes, the plane model still stays there
instead of becoming like a broken ash exploded version or something. audit where else this happens
and fix it."*

The audit's answer was: everywhere. All five vehicle category files did exactly one thing at zero
health - swapped the paint for `#514854` - and not one of them changed shape:
`models-v-aircraft.js` twice, `models-v-bikes.js` once, `models-v-boats.js` twice,
`models-v-cars.js` once, `models-v-exotic.js` three times. A burnt-out saloon was a showroom saloon
in grey, and a plane that had exploded was an intact plane in grey.

**In the 3D view it was not even grey**, and that is the half nobody had looked at.
`city/third.js` `carMesh()` forced `hp:100` into the object it handed the model, and hp was in
neither of its two cache keys - so a vehicle that died was served back the mesh it was born with,
showroom paint and all, for the rest of the session. The 3D view is the view the game ships in.

**One transformation, not fifty-one new shapes** (`city/wreck.js`). Every vehicle is drawn through
one door - `Model.auto()` plus the `heli()`/`plane()` delegations - and every model file draws
through `m.box`. So `Model.box` is now a dispatcher: when `this.wr` is set, each box the model asks
for goes through `wreckBox()` on its way to the painter. `Mesher` (3D) and `Tallest` (the height
recorder) override `drawBox`, not `box`. What it does, in order:

* **the trim goes first** - three in eight of the parts under 34 cm (lights, handles, hubcaps,
  aerials, wing ribs, mirrors) are gone, and one in eight of those is thrown flat on the road beside
  the hull as debris. The box count goes DOWN, never up.
* **the fold** - everything above a 52 cm sill line comes down to `.46 x armor` of its height, with
  the bottom AND the top of each box through the same curve so panels that met still meet. A tank
  keeps four fifths of its height, a saloon just under half, a motorbike 42%.
* **the slump and the spring** - the hull leans a few degrees to one side as it goes up, and every
  box moves a few centimetres of its own and changes size a little, so no two edges line up. This is
  what stops the fold reading as a squashed toy.
* **the char** - the hue goes, the value is pulled most of the way to one of six burnt greys, and a
  quarter of what the panel was worth is kept, so a cream roof comes out pale ash and a tyre stays
  black. One box in sixteen is rust. Six values rather than one for the same reason the explosion's
  smoke needs four: overlapping boxes of a single value merge into a slab with no edges in it.

Eight wreck variants per model, picked off the vehicle's id, and the VARIANT (not the id) is the
seed for everything and the tag in the geometry cache key - so a row of burnt-out cars is not a row
of identical ones, and the 3D view can still share one hulk between every wreck that looks the same.
No `Math.random()` anywhere: a vehicle mesh is rebuilt every frame in the 2D view.

Three things it reaches that a box transformation cannot: the player car's four tyres are flat on a
wreck (they are third.js's own meshes), the brake lights are out (game.js holds a dead vehicle on
full brake, which used to leave two red lamps glowing under a burnt-out hull), and a helicopter's
rotor and a plane's propeller are gone - in both views, asked of `wreckOf()` in both places, so a
machine still spinning its way to the ground keeps its blades and the hulk in the street does not.

`tools/wrecks.mjs` builds all 57 vehicles intact and destroyed through the real Mesher and asks
whether the shape changed, whether it is lower, whether the paint is gone, whether it builds the
same twice, whether it costs more triangles, whether the garage is untouched, and whether the 3D
view rebuilds on death. Mutation tested three ways: transform off, `hp:100` forced back into
`carMesh`, and the wreck taken out of both cache keys.

## A plane's collision body is its fuselage, and the wing is four metres wider on each side

Robert: *"add a game mechanic where the player cant crash into buildings with the plane or else the
plane will explode, that makes flying it through the city more risky."*

An aircraft was never outside the collision system - `city/game.js` runs the same `o.block` loop for
it that it runs for a car. What it runs with is `city/physics.js` `car()`'s body, three discs
`p.w*.49` across down the centre line: 0.93 m for a plane whose wing is 9.78 m from tip to tip, and
1.18 m for a helicopter whose rotor disc is the same. **The outer four metres of each side had no
collision at all.** Fly past a tower with three metres of daylight on the nose and the wing went
clean through the wall, every time, with no damage and no sound. And where the fuselage did hit, it
only stopped: the plane hung in mid-air grinding against the stonework, losing health every 0.39 s,
and when it finally died it dropped without ever exploding, because `destruction.js` `flammable`
excludes aircraft and the explosion in `air()` only fires for something that was SHOT down.

`city/air.js` `flewInto()` tests seven points in the aircraft's own frame - nose, tail, middle and
four out along the wing (the rotor disc's radius fore and aft as well, for a helicopter) - against
every world item that **blocks, is built of stone, and stands at least 4 m**. Stone is the game's own
word for "you cannot smash through this" (`materials` gives it infinite mass and infinite health,
where wood, metal, plastic, glass and drystone can all be broken), so it is already the set of things
a vehicle is simply stopped by. The 4 m bar keeps the stone things that are not structures out
without naming any of them: a boulder tops out at 1.9 m, a gravestone at 1.1, a garden wall at 2.1,
a parked car at 1.5.

`crashInto()` puts a fireball on the stonework where it went in, takes its way off it so it drops
against the wall instead of gliding on through, and sets `shot` - which is how the rest of `air.js`
already knows an aircraft is coming down. It glides down at 7 m/s trailing smoke and fire, goes up
properly where it lands, and leaves the hulk. The words on the screen are **WASTED / FLEW INTO A
BUILDING**, through a new `downBy` rather than the old "Shot down".

Three judgement calls, all of them Robert's to overturn:

* **A speed bar per class** - 18 m/s for a plane, 14 for a helicopter. A plane cannot stay in the air
  below 26 m/s at all, so 18 means "any plane that is really flying". A helicopter is landed
  deliberately, next to things, and is the one aircraft here you are MEANT to park on a roof; 14 is
  about forty per cent of its top speed. Below the bar nothing new happens - the fuselage is stopped
  by the wall the way it always was.
* **Buildings and stone structures only.** Trees (wood), street lamps, traffic signals, cranes,
  gantries, masts and hoardings (metal), the ground, bridge DECKS (`span` items, which do not block
  at all) and water are all deliberately out. He said buildings. Cranes and gantries are the obvious
  next candidates if he wants them.
* **Police helicopters are exempt.** `fly()` has no obstacle avoidance whatever - it takes the
  straight line to you and holds it - so this rule applied to them would quietly delete the air war
  over downtown, which is the one part of the map where it matters.

`tools/airframe.mjs` measures the span and height `models-v-aircraft.js` actually draws and fails if
`SPAN`/`AIRFRAME_H` have drifted from them, then flies the real plane at the real tower four ways:
squarely in, wing-only on each side, and clear. Mutation tested three ways: the reach put back to the
fuselage, the speed bar removed, and SPAN drifted from the drawing.
## The water you can actually see move, and lava and ice that move at all

Robert, at a screenshot of the sea: *"lava and water and nature in general should feel alive, it
should move and be 3d not just a lazy 2d plane."*

The sea was not a plane. `third.js waterOf()` had been laying a 24x24 displaced sheet over every
water chunk - 1,152 triangles, a three-wave vertex shader, driven every frame - for a long time, and
it worked exactly as written. The fault was arithmetic, and `tools/swell.mjs` could not see it
because it asserted amplitude and amplitude was never the thing the eye reads.

The three swells travel 48.2, 45.1 and 32.7 m. (ALIVE.md 1.4 says 37 / 126 / 37: those are 2*pi over
a single COMPONENT of each wavevector, the wavelength along an axis rather than along the direction
of travel, and the middle one is out by nearly three. The audit's conclusion stands and is slightly
understated.) The biggest amplitude anywhere in the world is 1.35 m. Spread a metre over fifty and
the steepest the surface ever tilts is about three degrees, which at a chase camera's angle is a
plane with sparkles on it - the sparkles being the glint term, the only part of it anybody could see.

So: a fourth and fifth term at 6.5 and 6.9 m, a few centimetres high, at the speed deep water waves
of that length actually travel. **Zero new geometry** - the sheet's cells are already 2 m, four
times finer than the terrain mesh, and it simply was not being asked for anything that short. Not
the 3-6 m ALIVE.md asked for: 4 m on a 2 m grid is exactly the Nyquist limit and comes out flat or
as aliasing, so 6.5 m is the shortest wave this mesh can carry.

Measured on seed 413 over 1,296 water points, the peak slope of a facet of the sheet:

| | before | after |
|---|---|---|
| the stillest water in the world | 0.7% | 2.9% |
| typical | 1.3% | 5.2% |
| the open ocean at its worst | 1.6% | 6.6% |

Every zone improved by between 3.8x and 6.1x. The chop also feeds the glint and the crest in the
fragment shader, because a highlight that sits still on a moving surface is most of what read as
paint.

`SWELL_FLOOR` went from .08 to .20 - the canals, the chocolate river, the oasis and every scenic
pond sat on it, and an 8 cm heave over a 48 m wave is a slope of two tenths of one per cent. Grand
canal, Canal town and Oasis had their own entries raised with it, because a cap under the floor is a
contradiction and `tools/swell.mjs` asserts both ends. The whitecap gate in the water shader moved
from .1 to .21 to compensate: an ungated one would have put foam on every garden pond in the world.

**Lava** now has a sheet of its own, copied from `waterOf`. It is not slower water: molten basalt
does not carry waves, it skins over, and the crust breaks into plates that rise, tilt and sink with
the glow coming up through the cracks - which is what `lavabank.js` already wrote down for the
river's banks. Plates are 6 m, three cells, with a constant height across each and a step at its
edge, phased off a hash of the plate's cell so no two neighbours are in step, on a 26 second clock.
The cracks are drawn in the fragment shader off the interpolated world position: a plate-local
coordinate jumps at the boundary, so interpolating it paints the plate's middle colour in the middle
of the crack.

And it **glows at noon**. `lavabank.js`'s glow quads go into the emissive layer with the lit windows,
and that layer is `visible=false` whenever `lamps<=.04`, so the one incandescent thing in the world
was lit after dark and dead at midday. Those quads are untouched - a night bloom over molten rock is
right, and `tools/lavabank.mjs` asserts their wiring - and the daylight glow is the sheet's own.

**Ice** got one too. It was 98% one colour and, because `surface()` calls it 'ice' rather than
'water', it was the one wet surface in the game with no sheet at all. It is a lid you drive on, so
the heave is 5.7 cm over waves 85 m and longer; the interest is at the shore, where it buckles into
pressure ridges, and in the thin margin inside that where the bed shows through. Every vertex needs
to know how far it is from the edge of the ice for that, which the 0/1 attribute cannot say, so the
sheet samples a grid two cells wider than itself and `swell.js edgeField()` chamfers it. **Sampling
only its own grid reads every chunk boundary as a shore** and lays a welt of pressure ridges along a
48 m lattice across an unbroken lake; `tools/seastate.mjs` feeds `edgeField` an all-ice grid and
asserts nothing inside it comes back near an edge.

All three sheets are built from the tables in `city/swell.js` through `waveGLSL()`, so the
coefficients live in exactly one place. Before this they were written twice - once in `swell.js` and
once as literal text inside a template literal 1,100 lines away in a file that cannot be loaded
without a renderer, with a comment asking the reader to keep them in step by hand.

`tools/seastate.mjs` is the new check: wavelength under 8 m and over Nyquist, an amplitude floor
that no canal can fall through, the measured facet slope and its ratio against the three swells
alone, that the terms are ADDED to `pos.y` and not merely computed, that the gates still agree with
`world.js surface()` on four seeds (**seed 413 has no volcano at all** - a one-seed sweep finds no
lava and looks like a broken gate), that the lava crust never dips under the ground mesh it is drawn
over, and that it is not drawn with the night-only material.

### Two things only the photographs found

Both of these passed every assertion in `tools/seastate.mjs` and both were wrong on screen, which is
the whole reason the house rule says to look at it.

**The geometry moving is not the same thing as the picture changing.** Photographed on the Grand
canal, the before and the after were two identical flat blue rectangles - with the chop in the
vertex shader and the measured facet slope five times what it had been. Every term in the water
fragment shader is gated either on `oc`, the open-water strength, or on `vH`, the long swell, and on
a canal both are near zero; the sheet came out at an alpha of about .05 and the painted ground
underneath was the whole picture. The chop now has a term of its own that nothing gates. The check
asserts it reaches the alpha expression, because a sheet that moves invisibly is exactly as useful
as one that does not move.

**A lattice in world coordinates reads as a tiled floor.** The lava crust's first build laid 6 m
plates on `floor(p/6)` and a second crack set on a 2 m lattice at the same angle. Photographed on
the Lava river it was a bathroom floor: two sets of dead-straight cracks running the length of the
flow. The plate coordinate is now bent by a pair of sines before the lattice is taken, which turns
the squares into irregular polygons, and the second set runs on a lattice turned 31 degrees - two
lattices at the same angle make a grid whatever you do to their spacing. The fragment shader draws
the cracks off the same warped coordinate the vertex shader stepped the plates on, so the glow still
lands in the step rather than beside it.

---

## A run only declares the ground it builds on, and 455 of the 503 were never a hole

`tools/abutment.mjs` was green against a ceiling of 503, with a note saying every one of the 503 was
an expressway run stopping at the edge of a hand-authored region. Classified end by end - each one
labelled by what lies in the chunk beyond it and by the width of the deck that ends - that sentence
was true of five of them. This is what the 503 actually were, and all three are now closed.

### 43 of them were the check's own outer rim

The two-pass design in `abutment.mjs` exists so that "what is beyond this end" is never asked of a
world that stops at the window's edge. It fixed every window edge inside the sweep and left the
sweep's own outer rim, which is the same cliff: the deck in the last chunk HAS a neighbour, the
neighbour was simply never collected, so it reads as a drop to the ground. Measured in a controlled
pair - same measured square, margin on and off - the rim was 5 of 56 over-step ends on a two-seed
40-chunk sweep, and on the four-seed sweep it supplied **five of the worst eight**, every one a
mid-ocean bridge deck 15 to 31 m up with an identical deck carrying on past it. The check now
collects one window ring beyond the square it measures. It measures 1,168 MORE ends than before and
reports 8 fewer faults, which is the shape an honest fix has.

### 455 were the nose of a merge lane, and they were NOT a fall

A merge lane runs beside the mainline at the mainline's height and stops where its taper closes it -
but the pavement ran six to ten metres past that point and ended square, 9 to 17 m up. It looks
exactly like the bridge Robert fell through and it is not one. Driven in the shipped build with the
new `tools/deckdrive.mjs` - the real car, full throttle, up the inner line at x=225.5 and the outer
line at x=229.5 of seed 4242's chunk 4,14, at 28 mph and again at 70 mph - **every run is stopped
dead by the taper's first railing at y=709 to 713, ten metres short of the end.** The taper is a wall
for a car. It was pavement nobody could reach.

The check could not tell, and the reason is worth keeping: `shut` probes 0.2 to 1.6 m BEYOND an end,
because that is where a garage parapet sits, and a merge taper is a diagonal fence well back up the
lane. **Widening that probe to look back along the deck would have excused a real canyon abutment
with a pier standing on it** - so the geometry was closed instead of the test loosened. A guardrail
across the nose, which a motorway gore has anyway, and the existing probe finds it exactly as it
finds a parapet. The mainline is untouched: driven past the new nose at 54 mph, 154 of 154 samples
on the deck.

### 5 were real, and they are the fault this was all written for

`expressway()` walks out j0..j1, `expresswayEW()` walks out i0..i1, `bridgeRow()` names two shores -
and every chunk between is supposed to build its piece of deck in `roadsIn()`. **Chunks that a
hand-authored region builds never call `roadsIn()` at all.** `world.js build()` hands the Heights,
the north coast, the valley and the Divide, Cedar Pass, the West End and the ridge preserve to their
own builder and returns before roadsIn() is reached. So the deck stopped dead at the boundary with
the painted road carrying on at ground level underneath, and `world.surface()` says 'road' at both.

**The run stops at the edge of its own territory.** Not the region carrying the expressway on: these
regions lay their own roads and their own ground, roadsIn() clears a 19 m corridor through whatever
stands in it, and making six other files cooperate would put an expressway through the Heron Summit
coast road. And it is decided in the ANSWER - a new `!authored(seed,i,k)` term in `ok()` - not where
the decks are placed, for the reason the `switchOf('overpass')` gate above it already gives in as
many words: a dozen things ask these functions where the highway is, and shortening the run at the
answer means every one of them agrees it stops there.

Nothing else was needed to bring the deck down. `roadsIn()` has always ramped a run's two ends to
`ground(...)+.04` inside the end chunk; shortening the run turns an abutment in mid-air into one of
those. Cedar Pass, seed 413 row 13, driven at 54 mph both ways:

```
before   x=-144.50  z=5.33  ground=13.89  onDeck=1  mph=54     <- last metre of deck
         x=-143.50  z=5.36  ground=13.85  onDeck=0  mph=54     <- 27 m through the air
after    x=-152.32  z=0.26  ground=13.96  onDeck=1  mph=54     <- ramped to grade
         x=-147.31  z=0.00  ground=13.94  onDeck=0  mph=54     <- on the ground, still 54
```

`authored` is NOT folded into `city()`, and that matters: `city()` is asked of k-2 and k+2 as well,
which is the corridor's two chunks of clearance from another biome or the sea. A region needs no
clearance - the deck is at grade 8 m inside its own last chunk - and folding it in cost two further
chunks at every boundary and deleted runs that were only short because of it. The same walk trims
`bridgeRow()`'s two shores to the first chunk that builds, which puts the abutment on the real
coastline; `span()` reads its shore heights from `ground()` at x0 and x1, so it needs no other help.

The expressway network barely moves for it: over four seeds in a 120-chunk window, 996 to 937
north-south deck chunks on seed 413 and 1110 to 1068 east-west, with the run count unchanged at 69
and 76. What goes is chunks that declared a deck and never built one.

### What guards it now

`tools/abutment.mjs` is at a ceiling of **zero**: 0 of 24,700 deck ends over four seeds, from 495 of
24,710 at `b9b28e2` with the same check. And `tools/runedge.mjs` is new and cheap - about a second,
no world generated - asserting the CAUSE rather than the symptom: that every chunk a run declares is
one `roadsIn()` will be called for, and that roads.js's `authored` still consults every chunk kind
`world.js build()` skips roadsIn for, both lists read out of the files that own them. It is the one
that will catch this coming back, because the regions sit at FIXED chunk ranges and whether a given
seed's streets happen to run an expressway into one is luck. Mutation tested at `b9b28e2`: red with
392 declared-but-unbuilt chunks; and red on part one when a predicate is dropped from `authored`.
## A road that turned into a hill, and the sweep that could not see it

Robert, with a photograph: *"how can a road just turn into a hill?"* Seed 413, the southern edge of
Cathedral Woods. `World.surface(-192,868)` returned `'road'` on ground rising **318%** between two
samples 2 m apart, and the wall it stands on runs the whole 576 m frontage of the north corridor -
581% at its worst.

The full account, with the arithmetic and the cost, is in `GEOGRAPHY.md`, "How can a road just turn
into a hill? - paint is not a survey". The short version is three things worth carrying forward.

**The fault was not where the previous pass thought it was.** It had been written up as
`alignment.js corridor` failing to grade a steep street. It is not: `corridor` runs there and does
what it can (0.28 m of earthwork), and the road at that point is not a street at all. It is a 6.6 m
ring that `scenic.js surface()` paints round the region's own perimeter - and `terrain.js` has never
known that ring exists, because the only `d` it measures in that band is the distance to the region's
MAIN line. Paint and height field had simply never been introduced. `mesa.js` and `frontier.js` do the
same thing on their own perimeters, so it was one fault in three files.

**The remedy was a choice between the land and the road, and the arithmetic chose.** Lengthening the
handover is the declared fix for a fixed-length blend (`region.js join`), and it does not reach this
one: 104 m at `LEAN = .19` wants 821 m of run inside a region 1152 m long, and the region's own side
edges cannot satisfy the cap at any run length because it is a 100 m plateau 576 m wide. So the land
stays and the road stops: `terrain.js roadworthy()`, ceilinged at `physics.js RAMP_CHEEK` - the
steepest surface the game ever asks a car to climb. Measured over three seeds, the region's main line
fails that test at **zero** of its ~1,000 samples, so connectivity cost nothing; the perimeter ring
loses 17.6-22.5%, over 25-29 chunks a seed.

**Gating the grip without gating the paint would have been a worse bug.** `city/ground.js` keeps its
own statement of where the asphalt is and says so at the top of the file. A gate on `surface()` alone
leaves painted road the car slides off - invisible ice. Both halves go through one predicate, and the
route splitter that does it lives once, in `terrain.js`, rather than in three copies.

### Two things only the photographs showed

Numbers said 318% for a week and nobody could picture it. The isometric and on-foot cameras cannot:
they look DOWN, and a 104 m wall 20 m away is just a green rectangle. What works is the chase-behind
camera (`--view 4`) standing ON the boundary strip and looking ALONG it, at -264,867 facing east. In
that frame the carriageway and its yellow kerb line run away east, and on the left the same asphalt,
lane markings and all, rears up into the sky. After the fix the asphalt stops at the kerb and the
slope beyond it is ground. That pair is in the report; the recipe is here because the next person will
want it.

The second thing: teleporting a car onto the strip does not leave it there. `look.mjs --at -264,867`
reports the car at **y=861** - six metres downhill of where it was put, before a frame of input. The
world was already telling us the surface was not drivable.

### The sweep is the check, not the measurement

`tools/roadgrade.mjs` is new. `tools/geography.mjs` measures the same quantity with more care and
reported a world maximum of 40.33% on the same tree, because its dense walk is 12 chunks round the
origin and the fault is at j=18, it walks the city's logical lattice where none of the region's roads
are, and it drops runs under 140 m. The new one walks the 4 m lattice the ground mesh is built on in
both axes and asks `World.surface()` at every sample, so it does not need to know where any generator
put a road - and its coverage is asserted against `scenic.js north()` rather than claimed in a
comment, so a region that outgrows the sweep fails the check instead of silently shrinking it.

Mutation tested both ways: with `roadworthy()` forced true it goes red at 1,508 against its bar of
1,318, naming 284,1718 in Cypress Cliffs at 376.2%; with the sweep shrunk to the city box it goes red
on the coverage assertion, naming chunk -6,18.
## You can see your own car inside a mountain

Robert drove into the tunnel through seed 413's massif and sent a photograph of the Chase view with
the mountain filling the frame and no car in it: *"I somehow got stuck inside the mountain because I
went in through this entrance."*

He was not stuck and neither was the camera. The car drives the whole 575 m of that tunnel and comes
out the far end at up to 114 mph; `terrain.js` carves a real cutting the whole way; the Chase view's
eye stands a quarter of a kilometre above the summit, and the Behind camera at the same coordinate
shows the car, the road and the portal ahead. What had gone was the one thing that lets you see
through a hillside: the ground's cutaway, the bounded cylinder punched along the line from the car
to the camera.

`third.js drive()` switched it on with `on && !m` - `m` being how many occluder boxes were being
faded - on the reasoning that a box being in the way meant a box was what hid you. Inside a mountain
both are in the way at once: a few rocks and a cornice standing in the line, and fifty metres of
mountain behind them. Finding the rocks turned the cut off, so the rocks faded and the mountain did
not, and the player was left looking at a hillside with their own car somewhere inside it.

Three things changed, all of them general:

- `hidden()` now walks the ground even when a box has already said yes, and keeps the answer, so
  drive() can ask the question it was guessing at: **was the ground one of the things in the way?**
  The cylinder comes on whenever it was, boxes or no boxes.
- The ground walk goes as far as the cut it earns can reach, `CUT_REACH/cos(elevation)`, instead of
  a flat 42 m. The two had never agreed: in Chase the test looked 31 m out and the cut removed 50;
  in Overhead the test reached a sixth of it.
- The corridor is bounded above by the line of sight, not just by a height over the car. It used to
  take the whole column of hillside above itself for fifty metres, most of which was never hiding
  anything - a stipple band up the screen rather than a window beside the car. The bound is offset
  by a car radius in height and in distance, because the ray to a car's near-bottom corner runs
  lower than the ray to its centre; pinned to the centre it sliced the nose off the car.

`tools/tunnelsight.mjs` is the new check and it had to be a pixel one. A check that drove every
portal and asserted the car came out would have passed on the broken build, because the car was
never the problem. It finds every massif in a sweep of three seeds, takes the tunnel line through
each, keeps the points where `terrain.js` says the sight line is buried in rock, and at each one
photographs the frame three times - everything hidden, everything but the car, nothing hidden - to
measure how much of the car's own silhouette still reaches the screen. Robert's spot: 0.000 before,
0.68 after. Twelve buried spots now run 0.62 to 0.73, against six open-ground controls at 0.80 to
0.96. Put `!m` back and it goes red at the first spot it reaches, naming the seed, the coordinate
and the line.

`tools/throughground.mjs` now photographs the two cuts apart - each switched off in turn inside the
renderer - because at its own canyon spots the gorge wall genuinely hides the car too, so both cuts
are correctly on there now and one picture can no longer tell the earned cylinder from an occluder's
box holing the ground. The box half is the original assertion, unchanged in meaning and sharper in
practice; the cylinder half is new, and its ceiling was set by mutation rather than by eye after the
first value turned out to be one the fault could pass under. `AUDIT.md` has the four ways the new
check measured the wrong thing before it measured the right one.

## Explosions you can see the cubes in

Robert, with four Smashy Road screenshots: *"compare these screenshots of how the explosions look in
smashy road with how our explosions look currently. i want our explosions to look cubey and vibrant
and charmingly detailed like the ones in my smashy road screenshots."*

### What the reference is, written down before anything changed

Off the four pictures, not off a description of them. The fireball is a cluster of SOLID CUBES, each
one opaque and hiding what is behind it. They are AXIS-ALIGNED with the world like every other box in
the game, a handful turned a few degrees, none of them tumbling. Each one shows three faces at three
different brightnesses. The palette is four saturated oranges and reds - nothing white, nothing pale
yellow. NEAR-BLACK cubes sit below and behind the fire, in the same cube language, outliving it and
giving the thing a base. Small dark cubes arc outward on VISIBLE DOTTED TRAILS - a line of shrinking
cubes marking where each has been, which is the "charmingly detailed" part. And it has GAPS: the road
shows through between the cubes, so the silhouette reads at a glance.

### What ours was

A pair of see-through spheres of radius 11 and 16 metres, growing to 1.25x that - a flat gold disc
over a quarter of the street for half a second - and behind it fifty cubes in the generic particle
mesh. That mesh is a `MeshBasicMaterial` with one colour per instance, so all six faces of a box came
out the same value; each one tumbled on three axes at `age*5, age*4, age*7`. White and pale yellow at
the heart, mid purple-grey smoke that merged into one slab. `tools/explosions.mjs` counted the fifty
cubes correctly on every run of that build.

### What it is now

`city/blast.js` holds the reference, the palette, the size steps and the trail maths.
`city/third.js shadedCubeGeo()` bakes Mesher's own .84/.66 face shading into one unit cube and
`drawBlast()` instances it - every explosion on screen in ONE draw call, opaque, depth-written,
lined up with the world and keeping the single yaw it was born with. `city/scene.js` draws the same
thing in the flat view through `Model.box`, which already shades the same way.

Measured on one blast at a pinned place, against the quiet frame (46 draw calls, 119,796 triangles):

| | peak draw calls | peak triangles | live fx records |
|---|---|---|---|
| before | +5 | +3,360 | 186 |
| after  | +6 | +2,916 | 142 |

**One extra draw call, 444 fewer triangles and 44 fewer particles to step.** The flash's blended
wash - the part that costs a phone, because it is alpha-blended fragments over the whole scene -
falls from 118,746 pixels of a 1280x800 frame to 25,700.

### What guards it

`tools/cubeboom.mjs`, in pixels, at two places: a flat-shaded cube of colour C puts C, C*.84 and
C*.66 on the screen at once and nothing else does. Zero of those triples on `db71e93`, two to four
on this build. Mutation tested three ways - the face shading flattened, the flash radii put back,
and the whole change absent. `AUDIT.md` "Fifty cubes, and not a cube on the screen" has why the
obvious pixel measurements were worthless and what a difference mask needs before it means anything.

### Asked for and not added here

A `blastCubes` knob for the developer menu - `city/tune.js` was being edited by another agent at the
time, so the code reads `TUNE.blastCubes` defensively and falls back to 1 while the entry is absent.
It wants: `blastCubes:1`, kind `view`, range `[0,2]`, label *Explosion cubes* / "how many cubes an
explosion is built of - 0 is none at all, 1 as shipped, 2 is twice as many". Verified end to end by
poking the value in at runtime: 0 pushes 0 cubes and draws 0, 0.5 draws 66, 1 draws 120, 2 draws 166.
---

## Dec 30 2026 - the road is twice the lane it was, and the width now lives in one file

Robert: *"i like what you did with the roads but they are still too thin. make the lanes wider like
double the width. i like the designs on the ground though thats cool."*

The carriageway was 13.2 m - four lanes of 3.30 m - and had been since `terrain.js` was written; it
had never once moved. It is 19.8 m now, four lanes of 4.95 m. `tools/lanes.mjs` before and after:

    carriageway 13.2 m, four lanes of 3.30 m at 1.65 and 4.95 m either side of the middle
    carriageway 19.8 m, four lanes of 4.95 m at 2.48 and 7.43 m either side of the middle

**Why 9.9 and not the 13.2 that "double" would have been.** Two limits, both measured, and they land
within half a metre of each other. The 48 m chunk spends `2 x (ROAD_EDGE + kerb + footway + verge)` on
street section and keeps the rest for buildings (`world.js bldg()`): an 8.47 m building at 6.6, 5.17 m
at 9.9, **1.87 m at 13.2**. And `REACH` - the far toe of the earthworks - is `ROAD_EDGE + 13.6`, which
has to stay under the 24 m from a road to the middle of its block or every point in every city block
is inside some road's corridor and the whole city is benched flat; that caps ROAD_EDGE at 10.4. So
9.9 is the widest road this grid carries that still has a city on it and still has hills under it.
A 26.4 m carriageway needs a wider grid, which traffic, the police, the sat-nav, streaming and every
ground tile are built on (PLAN-ROADS.md, "Deliberately not done").

**Where the width lived, really.** The brief for this work said it had been centralised to one
constant. It had been centralised for the GRIP - `world.js groundSurface` reads `TERRAIN.roadEdge`
for all eighteen of its road tests - and nowhere else. Counted off the diff of this change, in live
code with the comments excluded: **208 literal numbers across 26 files** that were really the road's
width, or 48 minus it. A hundred of them are in `ground.js` alone. They came in four kinds, and each
kind had to be told apart from the others by hand:

- the half width, spelled `6.6` - the region surfaces, the kerb, the verge, the stunt lanes, the
  minimap, and `ground.js` painting "the block inside the four roads" over and over;
- `34.8` and `41.4`, which are not numbers at all but `48 - 2 x 6.6` and `48 - 6.6`;
- `13.2` as a FULL width, which is how every corridor road declares itself (`scenic`, `earth`,
  `mesa`, `frontier`, `pass`, `divide`, `hills`) - half of those would have become grass that drove
  like road, or road that drove like grass, and a screenshot would have shown neither;
- and about fifty more `6.6`s that are a poly tunnel, a vehicle's acceleration, an hour of the day
  or the length of a parking bay, and must not move.

`ROAD_EDGE` lives in **`city/roadwidth.js`** now, a leaf module that imports nothing, and
`TERRAIN.roadEdge` is a getter onto it. The leaf is not tidiness: `alignment.js` is inside the import
cycle most of `city/` is inside, so `const EDGE = ROAD_EDGE` at the top of `verge.js`, `lavabank.js`
and `stunts.js` threw *"Cannot access 'ROAD_EDGE' before initialization"* depending only on which
file node loaded first. A module with no imports of its own is always loaded before anything that
asks for it.

**Which marking numbers are the road's and which are the world's.** The paint is the half Robert said
he liked, so this mattered more than the width did. A dash is 2.08 m of paint with a 5.05 m gap
(MUTCD 3B.04) on a lane and on a motorway alike; so are the 0.15 m double yellow, the 0.22 m lane
line, the 0.30 m edge line, the 0.40 m stop bar, the 0.59 m zebra bar and the 1.88 m a crossing is
deep. All of those are still written out. What follows the road is where the markings START - the
junction mouth is as wide as the road - and that is the crossing, the stop bar, the arrows and the
painted run. Every derivation reproduces the shipped number exactly at 6.6: `FROM` 8.70, five dashes
at 7.1300, the run 8.70 to 39.30, crossings at 6.66-8.54 and 39.46-41.34, six bars, stop bar at 9.00.

And one that is neither, which was the trap: **a count held fixed while the thing it counts across
gets longer is a cadence that silently stretches.** Five dashes over a 24.00 m run is a mark every
5.48 m - a 38% duty cycle, the "solid line with nicks in it" this file was fixed to stop being. Six
zebra bars across a 19.8 m carriageway is 36% paint instead of 60% - stripes, not a crossing. Both
counts are derived from the length now and the CADENCE is what is held.

**Four things stood in the road afterwards, and three of them no check would have shown.**

| what | was | is |
|---|---|---|
| the traffic signal poles and street sign | 8.3 m from the crossroads - 1.85 m INSIDE the new tarmac | `TERRAIN.kerb + 1.45` |
| the planted centre divider | `PLANT=[8.7,39.3]`, 1.1 m inside the junction mouth | `roads.js markRun()`, the same span the paint uses |
| the rural fence run | 5 sections from 10.5 m, ending 2.4 m inside the far junction | start `EDGE+3.9`, as many sections as fit |
| pedestrians at a crossing | waited at 8.35 m and walked 16.2 m across a 19.8 m road - stopping on the tarmac, three metres short of the far kerb, every time | `roadEdge+1.75` and `roadEdge+1.5` |

The poles were the one a photograph showed. The other three came out of checks, and the pedestrian
one came out of neither - it was found by reading `curb.js` for numbers that were secretly the road.

**A police roadblock stopped blocking.** Three patrol cars 4.9 m apart span 13.8 m, which blocked the
13.2 m carriageway and leaves 6 m of open tarmac at each end of a 19.8 m one: you would drive round
the outside of it without lifting off, and it still looks exactly like a police roadblock in a
screenshot. The count is the carriageway over the spacing now, never fewer than the three Robert
asked for - three on the old road, four on this one. `tools/roadblock.mjs` caught it and now asserts
the line spans the road and is the FEWEST that does.

### `tools/cutfill.mjs` was measuring the landscape and calling it a seam

This is the one worth remembering. The seam test failed at 0.346 against a limit of 0.25. Walked by
hand, the point it named is on a natural hillside falling at **1.18 - about 50 degrees - and cresting
there**: the natural gradient goes 1.134, 1.177, 1.001 across three 0.2 m steps, and the graded ground
over it goes 1.063, 0.760, 0.620. Both turn. The check measured the gradient of `graded - natural`,
and the difference of two slopes kinks when EITHER of them kinks, so it charged the whole 0.346 to the
earthworks when the earthworks' own excess over the landscape is 0.260 - and the landscape there is a
cliff, where two large slopes are being differenced and the result is mostly the hillside talking.

The proof it was the metric and not the width: the whole new build at `ROAD_EDGE = 6.6` reproduces
the old 0.235 exactly, and **every width above it - even 6.9 - is over 0.25.** The check could not
have survived any widening at all. It had been sitting 6% inside its limit on a quantity whose worst
value is decided by where the fade band happens to land on a hillside; tuning `detailFrom` to win it
back moved the number 0.260 -> 0.285 -> 0.105 over three settings, which is fitting to noise.

What it measures now is the kink the GRADING ADDS: `|gradient change in the graded ground|` minus
`|gradient change in the natural ground at the same place|`. A tangential landing adds nothing. A
straight ramp - the failure the check was written for - adds the whole of its corner, and the
mutation proves it: replace the smoothstep with `w=1-t` and it goes red at 0.308. Of 47,623 samples,
184 are on natural ground steeper than 45 degrees and are reported as skipped rather than silently
dropped - the point above is one of them. Over the other 47,439 the grading adds at most **0.077**
against the 0.25 limit and p99.9 is 0.049, so the check is nowhere near its threshold any more.

`cutfill.mjs` also asserts a second thing now, which is the one with teeth: `GRADE.platform` has to
cover the carriageway, the kerb stone and the footway that `terrain.js` lays on it. The platform was
a literal `11.2` and the street section added up to `11.13`; widening the road moved the second and
would have left the first behind, with the outer 3.3 m of the tarmac riding the hillside while the
middle of it was level. It is `ROAD_EDGE + 4.6` now.

## Twelve frames a second on a phone, measured and halved

Robert: *"make sure the game can run on a smooth 60fps cause rn im expeirnceing like 12 fps."*

### The twelve were reproducible, and that was the whole first half of the job

PERFORMANCE.md's headline is that the frame rate on this Mac is pinned to the refresh and detects
nothing, which is true and is a statement about HEADROOM. Put the game at a landscape phone viewport
(844x390 at device pixel ratio 2, touch emulation on) with the renderer's CPU slowed six times and it
reads **12.05 frames a second, median of six runs** - the number he reported, on this machine, at one
player. Everything after that is arithmetic rather than guesswork. The instrument is
`tools/phonecost.mjs`; the full account, the conditions, and the three ways the harness got it wrong
first are in PERFORMANCE.md, "Twelve frames a second on a phone".

### What was costing it

A CPU profile at that viewport, read as inclusive shares: `step` in `game.js` **46%**, `drive` in
`third.js` **24-30%**, `logical` in `alignment.js` 13% with nine tenths of that under `step`. Inside
`drive`: chunk-mesh building 7.5%, the street-life sweep 6-10%, three.js's own render 4-6%. Not the
shader count (12 programs in the whole scene), not the draw calls (62-88), and not unaccounted GPU
time.

And one thing nobody had looked for: **the game renders nearly twice for every frame it shows.**
`city/main.js` has a `setInterval(...,16)` beside `requestAnimationFrame` that calls `frame()` again
whenever the last one took 29 ms or more. At 60 fps it never fires and the ratio is exactly 1.00;
slowed six times it is 1.74 and slowed ten times 1.50. The simulation is not duplicated - `g.step`
runs off an accumulator and the step rate held at 120 a second throughout - but every bit of the
drawing half is. That is `main.js`, which was another agent's file this session, so it is written
down with its number rather than fixed.

### The four changes

All in the drawing files, none of them a trade, and the first one provably cannot change a pixel.

1. `city/streets.js` `box()` writes the instance matrix and the linear colour straight into the
   buffers instead of posing an `Object3D` and parsing a colour per box: **71 ns a box to 21 ns**,
   interleaved in one page, nine runs each, ranges disjoint. The half-angle form is kept rather than
   `Math.cos(yaw)` so the sixteen floats are bit for bit what `updateMatrix` made; `tools/drawbudget.mjs`
   checks 4,000 real boxes against three.js every run and the answer is 0 different.
2. Only the slots in use go to the GPU. three.js sends an attribute whole unless `updateRange` names a
   part - so the street batch sent all 5,200 matrices and colours and the far-lot batch all 6,400,
   every render, and the coarse-land buffer sent 492 KB whenever one chunk of it changed.
3. `city/third.js` `sync()` builds chunk meshes to **`min(150, reach + 34)`** instead of a flat 150 m.
   The view the game starts in sees 43 m of ground - `reach` is 72 m, worked out ten lines above the
   call from the very frustum being drawn - so the flat floor built, kept, traversed and drew four
   times the area on screen, and the `graphics: 'low'` setting the governor turns on by itself could
   not touch it because `Math.max` swallowed it. 34 m is a chunk's half-diagonal, which is why nothing
   that was ever on screen stops being drawn.
4. No multisampling on a phone - four samples a pixel across 843,000 pixels of a long fragment
   shader - with `?aa=1` and `?aa=0` to force it either way. It belongs on a slider in `TUNE`; a
   context's sample count is fixed when the context is made, and `city/tune.js` was another agent's
   file. The key to add is `antialias: 'auto' | 'on' | 'off'`, and the menu has to say it needs a reload.

### What it bought

Paired and interleaved between a worktree at `db71e93` and one with the change, one browser at a time,
same place, car pinned so the world cannot move between the halves, load printed with every row:

| | before | after |
|---|---|---|
| frame p50, median of 6 | **84.3 ms (12.05 fps)** | **31.1 ms (32.5 fps)** |
| paired ratios | 2.55, 2.14, 2.24, 1.98, 1.30, 4.12 - all six the same way | |
| `city.quality` | 0.6-0.9 | 0.6-1.0 (so not bought with resolution) |
| bytes a render | 525.6 KB | 383.3 KB |
| chunk meshes the view keeps | 36-39 | 21-23 |

**Still a long way from 60**, and the rest of the distance is mostly in files this did not own: the
simulation half, and `main.js`'s duplicate frame.

### What guards it

`tools/drawbudget.mjs`, a check rather than a tool: a ceiling on the bytes one render hands the GPU, a
ceiling on the chunk meshes the default driving view keeps, and an assertion that the hand-written
instance matrix is still bit for bit three.js's. Mutation tested all three ways - take `updateRange`
off and it reads 881 KB; put the flat 150 m floor back and the mesh count doubles; use `Math.cos(yaw)`
in `box()` and half the writes differ. Counts, not frame rates, for the reason the top of
PERFORMANCE.md gives: a check pinned to a frame rate on this Mac would pass after a regression.

---

## The nine checks the road widening took down with it (Dec 30 2026)

Widening the carriageway from 13.2 m to 19.8 m was right and it stays. What it did on the way is one
fault with one shape, and it appeared in nine different checks: **the world is built out of two
families of number that nobody had ever had to tell apart.** One family is measured off the KERB and
moved 3.3 m outward on every side when the kerb did. The other is written as a CHUNK coordinate - a
container at u 14, a crane at 36, a market stall at 13, a shrub at 11 - and did not move at all. The
two walked into each other across the whole city.

`tools/planted.mjs` found 36 kinds of thing standing inside something solid that were not before,
about 13,000 items. Every one of the nine checks below is that, or a number that encoded the old
width, or a check sampling a world that had moved under it.

### What the three families turned out to be, with the numbers

| | what moved | what did not | examples |
|---|---|---|---|
| **A. kerb-relative furniture into chunk-placed landmarks** (26 of the 36) | bin, sign, hydrant, lamp, cone, crate, the street trees - all at `kerb + c`, so all +3.3 m | a 26 m school at the chunk's middle, a 22 m skyscraper, an 8 m container at u 14, a 3 m crane at 36, a market stall at 13 | hydrant 39.9 -> 36.6 into a crane at 36; bin 7.84 -> 11.14 into a school spanning 11 to 37 |
| **B. plot dressing squeezed between the rows** (7) | both ends moved, but the GAP between them shrank: `bldg().step` fell 12.07 -> 8.77 m while the offsets stayed at a typed 6.3 and 6.94 | - | 989 garden fences inside the shop in front, 183 dumpsters inside the depot behind |
| **C. kerb-relative furniture into water-relative things** (3, plus two whole models) | the verge's field boundary at `EDGE + 8.4` (15.0 -> 18.3 m) and its marker-post line at `48 - EDGE - 1.5` (39.9 -> 36.6 m) | the river channel, a fixed band 15 to 33 m across a chunk; the canal town's canal at v 24 | 1,411 sections of dry stone wall standing IN the river; and because nothing may overlap them, the river's own `riverRapids` and `millRace` could never be placed at all |

### The nine, and what each one really was

1. **`planted`** - all three families. 36 -> 1.
2. **`catalogue`** - 8 models the world never placed. Six (`basin`, `gardenBed`, `parasol`,
   `planterRow`, `playset`, `roseArch`) were court fittings and went with `civic` below; two
   (`millRace`, `riverRapids`) were family C.
3. **`civic`** - `0 !== 4`: **not one courtyard in the world was being built.** `civicPlan` recognised
   a vacant lot by counting the solid items inside a 6 m by 5 m box, and at the new width the street
   tree in the verge fell inside that box too, so the count came to five instead of four and it bailed
   every time. It asks WHICH LOT now, off a tag the lot's own four pieces carry.
4. **`footway`** - 91 street trees in the verge became 38. Every one of the 53 is on an expressway
   chunk: `city/roads.js` clears its viaduct's right of way to 14.07 m either side, and at the new
   width the planted verge (13.83 to 17.63 m) is entirely inside that. Taking those chunks out of the
   sample, it is 38 trees on 11 chunks BEFORE AND AFTER, so the bar went UP, from one tree a chunk to
   three of the four a chunk really plants.
5. **`canal`** - 49 boats where it wants 128. The marker-post line walked into the canal town's water
   and a 7 m cruiser will not berth within reach of a bollard. 162 now.
6. **`nightlife`** - `hotSkinks` drew at none of the 24 hours. The basking lizards look for 1.6 m of
   stone to lie on and the sunny kerb band was where they found it; `World.surface()` had `if(e<9)
   return 'stone'` - the ONE of its eighteen road-edge comparisons that was never converted to read
   `city/terrain.js` - and on a 19.8 m carriageway the road reaches 9.9 m, so **the paved band
   disappeared from the whole world.** 4,483 stone samples in The Heights and 2,605 in the Dry lake
   became 0 and 0, and nothing looked wrong, because `city/ground.js` paints its own street section.
7. **`footslope`** - "a level street now runs at 10.73 m/s". It took the six flattest points in a
   square and called them a level street; the ground moved, and two of the six landed in shallow water
   with the walker swimming at 8.52 m/s and a third in deep snow at 7.30. Nothing had leaked anywhere.
8. **`traffic`** - the two cars sat at a literal x = 2.7, which was about a lane out on a 13.2 m road
   and nothing in particular on a 19.8 m one; the car under test slid 4.7 m sideways out from under the
   van it was meant to be stuck behind. Off `laneOffsets()` they share a lane at any width.
9. **`stationary`** - 4 of 12 sites quiet against a bar of 3. On a DOUBLED sample it is 7 of 24 before
   the widening and 6 of 24 after: three of twelve was the small sample's own noise, and the permutation
   experiment that established it could not show that, because permuting a model list leaves every car
   where it was.

### The general answers, rather than 36 particular ones

- **`dress()` in `city/world.js`** - one door for street furniture. It keeps the distance from the kerb
  that is the whole of what its position means and SLIDES ALONG THE STREET until it is clear, stepping
  off the box it is actually in rather than a fixed number of fixed steps; where a landmark fills the
  whole frontage it is not placed at all. It tests all four combinations of built-and-drawn positions,
  because `alignBlock` projects some types on a landmark chunk and not others.
- **Every offset derived from the street section** rather than typed: the plot dressing off
  `bldg().room`, the garden fence and the yard dumpster off `bldg().step/2`, the market stalls and the
  tutorial crates off `nearKerb`/`farKerb`, `gardens.js`'s field bounds off `TERRAIN`, and
  `surface()`'s paved band off `kerb + footway`.
- **One water guard at one door in `city/verge.js`**, asking `hydrology.js` - the file that decides
  where the water is - so the verge and the bank cannot hold two opinions about it.
- **A skyscraper is TRANSLATED onto the bent street lattice** the way `alignBlock` already translates a
  secret launch lane, instead of standing at the middle of the chunk while its own junctions are bent
  away from it. 50 signs and signal poles inside towers became 1.
- **The village layouts are placed off `offPoleLine()`**, exported from `city/verge.js` where the
  telegraph line's own position lives, so a tudor, a cabin or a gingerbread house keeps off the wire at
  any carriageway width. That is the piece of work `tools/verge.mjs` lowered its bound for and wrote
  down as "the real fix"; **the bound is back at 1.6** - 777 poles over 446 chunks, 1.742 a chunk,
  better than the 1.670 of the 13.2 m carriageway it was set against.

### What it came to

| | before (main's tip) | after |
|---|---|---|
| kinds of thing standing inside something that were not before | **36** | **1** (recorded, with its reason and the file that would fix it) |
| items with their middle inside another, over 54,723 chunks | 8,278 | **3,532** |
| lines deleted from `planted`'s recorded table | - | **26**, including the three biggest: oak inside container (1412), crate inside skyscraper (1253), oak inside skyscraper (1107) |
| courtyards built in the world | **0 of 4 kinds** | 4 of 4 |
| models the catalogue names and the world never places | **8** | 0 |
| street trees in the verge, on chunks that have a verge | 38 of 38 | 38 of 38 (the 53 lost ones are all under an expressway viaduct) |
| boats moored in the canal town | 49 of 321 | **162** |
| telegraph poles | 685 over 445 | **777 over 446** |

### What is left, and whose it is

Two numbers in files this work was not allowed to touch, both of them the same fault as everything
above - a constant that encoded the 13.2 m carriageway:

1. **`city/alignment.js`, the depot clamp, `7.4`.** It pushes a freight shed to at least 7.4 m from the
   chunk's centre line to keep the service alley clear. 7.4 is half of a **14 m** depot plus 0.4; a
   depot is **5.17 m** wide now, so the clamp is 2.9x the half width it was measured as and shoves
   every shed up to 3 m out of its own plot into the planted verge. **634 street trees stand inside a
   depot** because of it (711 before this work, 418 before the widening). Half a depot plus 0.4,
   derived rather than typed, is the fix.
2. **`city/alignment.js` line 331 / `city/roads.js`'s signal pole.** `alignBlock` bends a junction's
   signal pole onto the street lattice and leaves the tower beside it where it was built. Translating
   the tower fixed 49 of the 50 that resulted; the last one is a pole **0.19 m** inside a tower at
   chunk -23,539 of seed 413, and a rigid square cannot be made to agree with four junctions the
   lattice bends by four different amounts.
## Seven red checks dated and fixed, and two that need a file somebody else is holding

A sweep of the whole `tools/` set after seven agents had worked in parallel left a pile of red. These
nine were mine. Every one was dated first, in a clean detached worktree at the commit it names.

### Four that the road widening broke (all dated to `a81fcd5`)

| check | what was actually wrong | what it is now |
|---|---|---|
| `mesa` | a delineator post set at a literal `7.5` from the road's centre line, chosen to sit 0.9 m outside a 6.6 m carriageway. At 9.9 all 965 of them stood 2.4 m inside the asphalt. The guard that keeps a post out of the OTHER road was a literal `9`, inside the tarmac for the same reason | `ROAD_EDGE + .9`, and the same number for the other road. 1,228 posts, 0.90 m past the edge - the margin it always had |
| `starfall` | the same marker posts, found from the other side (`\|line - o.x\| > o.w/2 + TERRAIN.roadEdge`) | fixed by the same change - one fix for both, not two |
| `pigeons` | the stray cat's 3.1 m from the gap onto the footway was a subtraction written down as its answer. The footway moved to 10.15 and the 3.1 did not, so the end of its crossing that is MEANT to be pavement was tarmac | the cat asks `g.world.surface()` where the carriageway stops and steps a third of a pavement past it. See AUDIT.md - deriving it from the chunk's nominal square was the first repair and still wrong, because the lattice bends the streets by up to five metres |
| `tulips` | `FIRST 19 / BEDS 5 / LONG 33` are the 6.6 m carriageway in disguise. `city/verge.js` moved its field boundary and marker posts with the road and the beds did not, so the field narrowed from 24.9 m to 18.3 while the beds still occupied 21.4 | `bedRow()` centres the row in the field and lays as many whole beds as fit: four now, five again if the road narrows. Fed 6.6 the same expressions give `LONG` 32.6 against the shipped 33 and the first bed at 18.7 against 19 - which is the test that they are derivations and not new numbers |

### One that was correct code failing a check pinned to spelling

`aliens` wanted a four-colour array literal followed by `// an alien weapon` inside `boom()`'s body in
`city/air.js`. Rebuilding the explosion out of cubes (`d556425`) moved both palettes to
`city/blast.js` as `FIRE_CUBE` and `ALIEN_CUBE` - four colours each, with `boom()` picking between
them. The alien fireball was never broken. The check drives `boom()` twice now, once with
`hot='alien'` and once without, and compares the cubes: same count, same number of colours, **no
colour in common** (which is the only way a cohort with its colour typed in can be caught), and all
four of the alien ones green. Five mutations, all red with a named message.

### Three older reds that predate today

* **`chocolate`** - red since `422bc4b`, when an eighth biome re-dealt the world. A clearance derived
  for the drift's CENTRE while the floats scatter 1.7 m off it and are 0.75 m wide. Both clearances
  are `FLOAT_REACH` now. 317 chunks, 2,536 marshmallows, every corner on chocolate.
* **`icefishing`** - "no Frozen river chunk found at all" was the sweep not reaching the zone, not the
  zone being gone: seed 7 has 96 of them and the nearest is at `i=-36`, outside the `i in [-20,20]`
  it swept. Widened to the window `chocolate.mjs` already uses, **and the first thing it then found
  was a real fault nobody had seen for two commits** - the huts' band along the chunk was
  `10 + rand*28`, the 6.6 m carriageway, so they stood in the bridge deck. 425 chunks, 171 huts.
* **`cloudcap`** - a bare `assert` with no message demanding 6 m of clearance from a 3.5 m footpath,
  failing a gorse bush, a stile and a field gate that `city/outdoors.js` places deliberately and says
  so in its own comment. Rewritten as the two things that are true: nothing planted in the bed (the
  gate excepted, by name and with its reason, and the exception is asserted to be exercised), and the
  path stays walkable. The allowance it now gives is wider than the 6 and the file says so out loud.

### `elevation` is not a check and never was

It exits 2 on a usage line because it is a TOOL that takes arguments - `// TOOL, not a check` on its
second line, and `suite.sh` skips every file that declares itself that way. `node tools/elevation.mjs
lollipop` draws the lollipop in 27 boxes and 8 colours. Nothing to fix.

### And two the fix is not ours to make

**`gradient`**, dated to `a81fcd5`, is a real finding and the fix is in `city/terrain.js` /
`city/alignment.js`. The ground did not change: at 343,408 on seed 413 the grade break per 2 m
measured by distance from the centre line is 0.008 at 1-4 m and 0.24 / 0.47 / 0.46 / 0.80 at 5 / 6 /
7 / 9 m, and **those readings are identical before and after the widening**. What moved is the lane -
`lanes(0)[1]` from 4.95 to 7.425 - onto ground the road's vertical smoothing never reached. Across
+-8 chunks the outer lane's samples with a break over 0.10 per 2 m went from 5.2% to 7.2%, and at
343,408 a 1.0 m step in 2 m reads as `drop 0.072` on `roadGrade`'s 4 m facet, so the brow rule allows
22.14 m/s and `crestLift` launches the car 0.8 m in. **The road platform has to smooth the full
`ROAD_EDGE` carriageway.** Lowering `GRADE.crest` is not the answer: 0.60 would be needed and
section 3b's `lowest>=12` fails at 11.3.

**`roadgrade`** is red with 2,802 road samples over 40% against a bar of 1,318, byte-identical at
`c46600f` with nothing of ours applied. Same family - `roadworthy()` painting road on a cliff.

Both are logged in `REQUESTS.json` under `known_red_checks` with the measurements.
## Three red checks: a distance from a road written as a chunk coordinate, and two checks reading the wrong thing

Dated first, each in a clean detached worktree, because a regression and a check that was born red want
opposite fixes.

| check | `db71e93` | `2c9c68d` (before the widening) | `a81fcd5` (the widening) | `main` |
|---|---|---|---|---|
| `rivermodels` | green, 504 models | green, 504 models | **red, 257 of 323** | red, 257 of 323 |
| `volcfauna` | red, same message | - | - | red, same message |
| `waterbirds` | red, same message | - | - | red, same message |

So one regression and two checks that have never passed. `volcfauna` and `waterbirds` both arrived at
`e3c44c4`; neither has ever been green, which is why nothing about today's parallel work explains them.

### 1. `rivermodels` - the road moved and the river's furniture did not

**A number that is a distance from a road, written as a chunk coordinate, is a stale constant the moment
the road moves.** That is the whole of it, and it is worth saying as a rule because it is the second
family of stale thing found this week - the first was a check pinned to the spelling of an expression.

`city/riverside.js` had `SPOTS=[10,18,30,38]`, where along a 48 m chunk the river's own ten models stand,
and a bank guard reading `u-w/2<7||u+w/2>41`. Both were correct for a 13.2 m carriageway: the road
reached 6.6 m in from each end, so 10 and 38 held the longest model (l = 5) and its 0.3 m of jitter clear
of it with 0.6 m to spare, and 7 and 41 were 6.6 and 41.4 with a margin. `ROAD_EDGE` is 9.9 now. The
bridge deck at each end of a river chunk grew with it and 10 and 38 ended up UNDER IT: measured on seed
413, every one of the 24 misplaced models in that sweep was at v = 10 or v = 38 and none anywhere else.

Both are derived now. `spotsAlong()` puts the outer two `max(l)/2 + jitter + 0.6` inside the band the
road leaves and the inner two at two sevenths and five sevenths along it, which is where 18 and 30 sat in
a 6.6 m road's band - so the river that shipped comes back to the metre at the old width and the next
widening carries itself. The bank guard became a CLAMP: `at` says where a bank model wants to stand, and
the strip of grass between the water and the carriageway (8.4 m at 6.6, 5.1 m at 9.9) says what it can
have. `SPOTS` is worked out on FIRST USE and not at module level, because it needs `B` and `city/world.js`
is inside this file's own import cycle - the first draft died on "Cannot access 'B' before
initialization", which is the trap `city/roadwidth.js` exists to write up.

The marsh went the same way and nobody noticed, because it fails SAFE: `marshIn`'s river stations read
`[11,18,32,38]`, the probe at 11 and 38 came back ROAD, and the item was simply not placed. Counted on
seed 413, **257 marsh items over 60 river chunks where the same sweep used to find 360** - a margin
missing nearly a third of its reeds with no check anywhere saying so. Derived the same way, it is 360
again. A guard that silently drops an item is worse than no guard; that sentence was already in this
file's comments and it was true of its own stations.

**Still red, and this is the part that is not mine.** `city/verge.js` lays the fields' boundary at
`EDGE+8.4`, which at 6.6 was u = 15.0 - exactly the river's west waterline - and at 9.9 is u = 18.3,
three metres INTO an eighteen metre channel. Measured on seed 413 over 121x181 chunks, against the same
sweep in a worktree at `2c9c68d`:

| | before the widening (u = 15.0) | now (u = 18.3) |
|---|---|---|
| sections of road edging in water or lava | **377** of 29,186 | **2,068** of 22,860 |
| zones affected | Canal town, Oasis | those two and River, Grand canal, Misty terraces, Chocolate river, Stone bridge river, Lava river, Lava fields |
| in the River itself | **none** | **329**, 321 of them dry stone wall |

Four 6 m sections of wall a chunk, running v = 9 to 33, plus 442 pollarded willows standing in the Grand
canal and 166 guard rails in a lava pool. Three of the river's ten models span the channel (15 m of an 18 m river), so
they overlap in x with everything and `clear` can only give them room along y - and a wall down two
thirds of the water leaves them one spot in four. Over three seeds `cascadeStep` and `riverRapids` fell
to none placed anywhere and `beaverDam` to one. Put the wall back on the bank and the identical sweep,
with the spots above unchanged, places **480 models over 262 river chunks with all ten kinds present**.
The fix belongs in `city/verge.js`, which another agent holds, and not in another guard in `riverside.js`.

What `rivermodels` could do about it, and does now, is **ask the real question instead of a symptom**. It
used to report this as "not one cascadeStep was placed anywhere", which is four assertions downstream of
the cause and says nothing about it. There is a new assertion above that one: **nothing city/riverside.js
did not place may stand in the river's water.** It is a rule about PROVENANCE rather than a list of
villains - everything the river puts down asks the water first, through `wetAt`/`dryAt` and
`shoreSurface()`, both pinned to `surface()` by the assertion above it, so anything else in the channel
was put there by a file that does not know the river is there. The set it allows is read out of
`riverside.js`'s own exports, so an eleventh model in `RIVER` is covered without touching the check.

Measured on the check's own sweep - three seeds, 81 x 461 chunks - against the same sweep at `2c9c68d`
and against a worktree with the wall put back on the bank:

| | before the widening | now | wall back on the bank |
|---|---|---|---|
| in the river, and not the river's own | **86** | **1,130** | **111** |
| | bale 86 | drystone 987, bale 56, fieldfence 31, hedgewreck 26, farmstall 20, logstack 10 | bale 55, hedgewreck 26, farmstall 20, logstack 10 |

**All 1,044 of the new ones come from `city/verge.js`** - the field boundary and its gate at `EDGE+8.4`,
and the roadside landmarks (`hedgewreck`, `farmstall`, `logstack`) it places from the same measurement.
The hay bales of the gate's smallholding were in the water at BOTH road widths, so they are not this
week's regression - they are the same fault, older, and they want the same fix: **`verge.js` should ask
the ground before it lays a field boundary, a landmark, or the smallholding beside its gate.** It is one
file and one question, and it clears both.

### 2. `volcfauna` - the check named the wrong boxes, and said the opposite of what it measured

The assertion is right and important: an animal built on a bearing and drawn through one of the
seven-argument wrappers comes out with its OFFSETS turned and its BOXES square. But it was handed three
box INDICES per animal, and the vulture's were wrong from the day it was written. The lizard draws body,
head and tail at 0, 2 and 4; the bird's head is box 1 and its square tail is box 2, so
`look(vultureChunks,0,2,3,...)` read the tail as the head and the LEFT WING as the tail. That line is 51
degrees across the body BY CONSTRUCTION - no correct drawing of a bird with wings could satisfy it - and
the message it printed said "its boxes are square to the world" about a bird whose every box was turned
to 6.64 rad. Measured in chunk -13,-96: the real head-to-tail line lies 0.0 degrees off the body's axis.
Photographed both ways (`tools/.out/vulture-AFTER.png`, and `vulture-BEFORE-as-the-check-claimed.png`
taken with the yaw deliberately dropped): the real birds are clean crosses, the mutated ones are kinked.

A numbered part is the same trap as the spelling of an expression. It now asks what the line has to be
TRUE OF: the animal is the boxes that share the first box's yaw within 2.2 m of it, and its head and tail
are simply the two ends of that cloud along the axis those boxes declare. Mutation tested - drop the yaw
and it reads 0.00 and 20 degrees, red.

### 3. `waterbirds` - a minimum is the wrong statistic for anything that turns round

It took the SMALLEST of eight two-second windows, reasoning that "a wrap in the glide can only ever
inflate one". The swan does not wrap - this file was written not to - it TURNS ROUND at each end of its
lane, and a two-second window with a turn in the middle of it has almost no net displacement in it
however fast the bird is going. Seed 413 chunk -12,22 turns at t = 5.0, the window sampled was 4 to 6,
and the check called a bird gliding at a steady half a metre a second an ornament.

It now takes contiguous quarter-second steps across a whole cycle. Both bounds keep their numbers and
both got STRICTER: 0.02 m/s is asked of nineteen windows in twenty instead of the luckiest one, and
1.6 m/s of every window over a quarter of a second rather than two.

**And the new bound found a real teleport.** The pair's lateral wander ran off the sawtooth `u`, which is
continuous everywhere except the one place that matters - at the end of the cycle `u` drops from `cycle`
to 0 and the sine does not come back to where it started. Measured in chunk 23,-24, both birds stepped
sideways 0.46 and 0.49 m between two frames 0.125 s apart: 3.7 m/s, and the old two-second window
averaged it to 0.26 and passed. Off `lead` it cannot happen - `lead` is 0 at both ends of the cycle and
meets itself at the turn - so the pair retraces its own winding line back down the lane. Every pair on
seed 413 now reads a median of 0.500 m/s and a fastest single step of 0.500 m/s. Both mutations go red.
## Four red checks: a bank the road ate, a wallow in mid-air, a pelican that was never wrong, and a tool nobody could run

Four of the twenty-five red checks from the post-widening sweep. Two were regressions, one was older
than anybody had looked, and one was not a check at all. What they had in common is worth more than
any one of the fixes: **three of the four were red about code that was right, and the fourth was red
about a measurement nobody had taken.**

### `tools/lavabank.mjs` - the crust plates no longer fit on the bank (REGRESSION)

The carriageway went from 13.2 m to 19.8 m, so `TERRAIN.roadEdge` went 6.6 -> 9.9 and the strip of
stone between the road and the lava went from **8.4 m to 5.1 m**. `city/lavabank.js` asked for a plate
set back 1.4 m from the lava and up to 5.4 m wide, which needs 6.8 m of bank. The 5.4 was a number
that had only ever made sense on the old road.

Fixed by DERIVING the plate size from the bank instead of writing it out: `BANK = LAVA[0] - ROAD_EDGE`,
a plate set back `EDGE` from the lava and the same `EDGE` from the road, and the rest is how wide it
may be. The proportion between the smallest and largest plate (0.59) is kept, because that is what the
hand-written pair was really saying. At 9.9 m that is 1.36-2.30 m against 3.2-5.4. **The plates really
are smaller, and no arithmetic was going to avoid that**: 5.1 m of stone cannot hold a 5.4 m slab. What
the derivation buys is that the next change to the road's width moves the plates rather than standing
them in the tarmac. 54 chunks, 432 plates, every corner on stone.

(`BANK` is deliberately NOT exported - `city/canal.js` already exports one, and `tools/exports.mjs`'s
rule is that no name may join that list.)

### `tools/hangs.mjs` - the pigs' wallow hanging 0.73 m off an Oak wood bank (REGRESSION, and older than it looked)

Not the ground cover. `city/groundcover.js` has a written-down decision to leave its soil marks hanging
and let `tools/groundcover-country.mjs` own them; this was a different thing in a different file -
`city/fauna-livestock.js`, a 3.7 x 2.9 m muck pan laid at the height of the one point in the middle of
it. At `db71e93` it scored **0.45 m, which is the threshold to the last centimetre**: it was never
green, it was tied. The widening moved the ground under it and it went to 0.73.

Two halves, both of which the file already knew and neither of which the pigs had been given:

1. **A flat pan needs level ground.** `yardAt()` has had a `level` argument since the duck pond needed
   one, and the comment said "nothing else here needs it". The wallow is the same object as the pond -
   one level sheet laid on a field that is not level - and it was being put on the second-steepest of
   the chunk's sixteen candidate spots (2.23 m of fall) while nine of the other fifteen were under
   0.30 m. The pigs now ask for the same 0.28 m the pond asks for.
2. **A flat pan sits on the lowest ground it covers**, not on the ground under its middle (`panFloor`,
   nine samples - the same answer `city/fauna-arctic.js` gives its shadow plates). Sinking is
   invisible; floating is the fault.

Either one alone leaves half the fault. Together: **0.73 m -> 0.00 m**, and the pan cannot float again
on any chunk at any slope.

While measuring it: the pig claim's own comment said "3 chunks in +-26 and 13 in +-60". Re-counted
through the chain, it is **1 and 1** - one chunk in a 14,641-chunk sweep, against 9 to 19 for every
other claim in that file. Something upstream has squeezed it. Recorded in the file rather than left as
a number that reads as evidence and is not.

### `tools/coastfauna.mjs` - "a pelican with a 7.21 m wingspan - that is an airliner" (OLDER, and the bird was never wrong)

The pelican is **2.10 m** and has been since the day it was written: a body at x with a 0.86 m wing at
x +- 0.62. Not one line of its drawing has changed since `db71e93`. Photographed before and after, the
two pictures are the same picture.

The check was measuring TWO BIRDS. It gathered the frame's wing boxes within 0.6 m of the lead glider's
y and measured across whatever came back - and four frames in six, the FOLDED wing of the pelican
hunched on a dock post is at that same y. At chunk 9,4 t=23.15 it pooled a glider's two 0.86 m wings
with a perched bird's two 0.10 m ones and got 7.21 m.

This is the third shape of the rule AGENTS.md already has about checks pinned to the spelling of an
expression: **a check that identifies a thing by a PROXY which was unique when it was written and
stopped being unique when the world grew.** A radius alone did not fix it either - at 9,12 the dock
post stands directly under the glide lane and a perched bird's wings are 0.32 m from a gliding bird's
body. What separates them is the POSE, and that is a sentence rather than a number: a wing held out is
a flat plank (thinner than it is broad in both directions); a folded wing is a tall narrow fin. The
count is now ASSERTED rather than tested with `if`, so a future mixture says so instead of being
measured.

**And behind it were four more faults, each hidden by the one in front** - this file was landed as
"work in progress, committed when the swarm was paused" and had never been green:

* `hauls>200` with 162 in the world (186 before the widening, so it had never passed). The seals were
  not scarce because the coast has few beaches: `haulOut` probed for water in ONE direction per
  candidate, cycling with the candidate index, under a comment claiming that "finds the same
  waterline". Measured, it does not: one direction finds an anchor in 47 of 249 seal chunks, all four
  find one in 115. Cost 14.0 -> 18.0 `surface()` calls for a seal chunk, once per stream. **162 -> 288
  hauled out.**
* Which immediately put seals on CLIFFS - dry rock with the sea 4 m away horizontally and many metres
  down - and `hangs.mjs` named it in one line (seal 0.91 m, 10.1 m of ground fall under the claim).
  The surface type never said whether a point was a rock or a rock face. `liesFlat` asks the ground at
  the five places the colony will actually lie: 0.25 m keeps 99 of the 115 anchors and throws away
  exactly the sixteen on a cliff. **Same sentence as the pond and the wallow, arrived at from a third
  direction: anything that lies flat has to be put on ground that is flat.**
* `headsUp > withSeals*.5` compared a count that can only come from a haul-out against a denominator
  that includes every swim-only chunk. A swimming seal is a nose and a wake; it has no head box to
  lift. The bar asked for 50% when the ceiling was 46%.
* And the knock-down proof, which had **four** separate things wrong with it and reported all of them
  as the vaguest sentence it owns, "the knock-down is asserted nowhere": a hand-built threat
  `[{a:car}]` missing the `speed`/`x`/`y` that `prepare()` puts there, which slipped past
  `v.speed<KILL` (undefined compares false) and drew **every box of the seal at NaN**; the pose read at
  the instant of the hit, when `knocked()`'s tilt is 0 by construction; a 2.5 m window narrower than
  the 4.6 m `reactions.js` throws an animal; and only one draw, so the seals were keyed at the frame
  they were read in and `age` came out 0. Every one of those now ASSERTS in its own sentence, and a
  NaN guard over the whole frame would have named the first in one line.

### `tools/stuntshots.mjs` - exits 2, at `db71e93` and now

**It is not a check.** Line 2 says `TOOL`, and that is the word `tools/suite.sh` reads off line 2 to
leave it out of the suite. Run with no arguments it prints its usage and exits 2, which is every tool
in here declining to invent a filename - not a check that has been asserting nothing. Its message now
says so in its first sentence, so a sweep that runs it learns that from the output.

But it had a real defect worth the trip: it was pinned to `http://127.0.0.1:5502`, which is the port
trap AGENTS.md has a paragraph about - 5502 is whoever started first, and on this Mac that has already
been a `python3 -m http.server` from a different checkout. **A tool pinned to a shared port cannot tell
you whose world it photographed, and that is worse than not running, because the pictures look right.**
It now serves its own worktree on an ephemeral port (`cdp.mjs serve()`), with `--port`/`SC_SERVE` to
drive somebody else's, which is what `look.mjs` grew for the same reason. Run: 7 frames, 6 with the
cinematic live, off its own server on port 63098.

### And the thing the fix broke, which is the best part of it

Putting the seals on flat ground at the waterline put them somewhere a car can get to, and
`tools/faunanan.mjs` said so within the hour: *"seal is declared UNREACHABLE but a car driving through
it at 20 m/s DID knock it down."* `city/fauna-coast.js` had carried `// UNREACHABLE: seal` since the
day it was written, on the strength of a sweep that drove at every seal it could find and struck
none - **a true measurement of a buggy world.** The one-direction water probe had not only found 19%
of the beaches, it had found the wrong 19%.

The declaration goes, not the seals. A seal you can run over is what was asked for, the colony is
already drawn through `knocked()`, and `tools/coastfauna.mjs` now proves a car rolls one in two
chunks by driving at it. The lesson is the mechanism rather than the seal: **an opt-out that is itself
checked turns "this cannot happen" into "this has not happened yet", and the day it does happen you
get a sentence instead of an animal quietly becoming unhittable.**

## The stunt camera never moved: a check that measured a step in the ground and called it a shot

`tools/stuntcam.mjs` was red with a sentence that reads like the feature breaking - *"at its worst the
cinematic costs 8.14 m of ground clearance against the ordinary chase camera ... more than third.js's
hillside lift can give back (LIFT_MAX 6 m). Past that cap there is no rescue left"* - and the framing
handed over with it was: either tune `city/stuntcam.js` down (reduce the orbit or the pull-back,
i.e. take back a feature Robert asked for in order to pass a number) or change `city/third.js`.

**Neither. The camera is untouched and nothing in `city/` changed at all.** Both halves of the framing
were wrong, and so was the named cause.

### What it actually was

The check compared **a difference of two clearances** against a cap on **metres of lift**. `third.js`
`chase()` does not look at clearance given up: it works out `dip = max(0, GROUND_CLEAR - zr)` and
raises the eye by `min(dip, LIFT_MAX)`. An eye in clear air asks for nothing. At the worst sample the
cinematic eye had **13.37 m** of air under it and the plain chase camera **21.51 m** - the 8.14 m was
the difference between the ground under two points eleven metres apart, at a coastline.

The road widening (`a81fcd5`, `ROAD_EDGE` 6.6 -> 9.9) changed chunk 0,-10 and a new jump appeared at
**(16, -464)**, on a coastal hilltop: 8.17 m at the lip, 0.01 m of sea thirty metres downrange. The
orbit swings the eye off the water and onto the hill, and the check read the hill.

### How it was proved, rather than argued

Each suspect was reverted on its own in today's tree and the number re-measured:

| | |
|---|---|
| `city/stunts.js` `LANE = ROAD_EDGE` (the suspect named in the hand-over) | `LANE=6.6` back: **8.14, unchanged**, same 446 ramps |
| `city/terrain.js`, 156 lines | `db71e93`'s file in today's tree: **8.12**, same ramp |
| `city/third.js`, 279 lines | read for two constants only; both unchanged since `db71e93` |
| `city/roadwidth.js` `ROAD_EDGE` 9.9 -> 6.6 (diagnostic) | **ramp gone, 3.24.** Bisected over 43 commits to `a81fcd5` |

The ramp the hand-over had diffed - `(-210,-121)` -> `(-213,-134)` - is real but is not in the camera
sweep at all. Seven ramps were added and five moved; exactly one of them matters.

And the measurement that ends the argument: **the cinematic's worst ground clearance anywhere in the
sweep is 3.51 m today and 3.51 m at `db71e93`** - same ramp, same speed, same instant - against the
plain chase camera's 2.13 m. The shot clears the ground unaided on **100.00%** of 8,586 placements and
asks the hillside lift for **0.00 m**. There was never anything to rescue.

### What changed

Only `tools/stuntcam.mjs` and `tools/stuntshots.mjs`.

* **5b(iii) now measures the lift the shot asks for**, not clearance it gave up:
  `max(0, GROUND_CLEAR - clear)` minus the same for the plain camera, against `LIFT_MAX`. Same bound,
  right quantity.
* **5b(i) was RAISED from 90% to 99.5%** - said out loud in the file - because (iii) losing its reach
  had to be paid for somewhere, and the shot has never spent a penny of the old budget: 100.00% today,
  at `db71e93`, and under the 1.7 m / .42 shot it replaced. It is now the clause that catches a greedy
  drop (`DROP` 1.3 -> 4 reads 95.78%) and the historic flat drop (the `DROP_AT` fade killed, 99.85%),
  **neither of which anything in this section caught before.**
* **5b-ii's ratio clause is gone**, also said out loud. The paragraph directly under it already
  explained why a ratio against the plain camera's count cannot work; the fix had been half landed and
  the ratio left in place above its own obituary. The widening collapsed the denominator exactly as
  predicted - the plain camera went 41 placements inside a building -> **1** - while the cinematic got
  **better**, 115 -> 63. `insidePlain*3` meant "no more than three in 8,586", and it went red because
  the shot improved. The absolute backstop and the excess-in-points clause carry it, and both bite:
  `WIDE` .38 -> 1.2 and `DROP` 1.3 -> 2.0 are red on the excess.

Every bound mutation tested, including the new one in isolation (`DROP` 8 asks for 10.32 m of lift and
goes red; `DROP` 4 asks 2.32 and is caught upstream by (i)).

### And the picture, which is the part the numbers cannot do

Photographed with `tools/stuntshots.mjs` at the very ramp the check complained about, Behind view, the
same instant of the same jump (t = 4.55 s, 19.5 m up, 79 mph):

* `tools/.out/AFTER-16-464-4.png` - **what ships.** The car is dead centre, large, three-quarters on:
  you see its flank and roof turned against the seafront, with the ground it is coming down on filling
  the lower half of the frame. It reads as the world turning under the car.
* `tools/.out/BEFORE-cutdown-4.png` - **what passing the old check would have cost.** To bring the old
  `deficit` under 6 m takes `WIDE` .38 -> about .12 and `ORBIT_MAX` 35 degrees -> about 12 - roughly a
  third of each, measured, not guessed. The car is square-on from behind, tail-lights only, the frame
  is flat townscape to the horizon. The car is still perfectly visible; the SHOT is gone. It is the
  ordinary chase camera with the world slowed down.

**Nothing was traded away.** The cinematic is unchanged and `tools/seesolid.mjs` - "you can always see
your car" - is unchanged and green.

### Four defects in the instrument, found by using it

`tools/stuntshots.mjs` could not photograph the ramp in question and then lied about why. It drove at
it for ninety seconds and reported *"the car never armed a cinematic ... try --speed higher"*; raising
the speed made it slower; **the picture was of a squirrel.** `__dev.go()` had put the car in the sea
52 m south of a coastal ramp and the game turned the player out of it. Fixed: it checks it is in a car
and names the ground it is on (0.00 m is the sea); `--away N` replaces the written-out 52; `--at X,Y`
finds the ramp by the coordinates the check prints, over the same wider sweep the check flies, because
an index moves whenever the world gains a jump. And `carPx` had been `null` in Behind and Cockpit for
as long as it has existed: `th.rects`, `th.cams` and `th.ortho` are indexed by the **split-screen
slot**, not by `prefs.view`, so the tool was silent about which of the little cars is yours in exactly
the two views the perspective shot lives in. Which camera to project through now comes out of
`city/scene.js`'s own `POVS`.

### Left open, measured, and NOT mine to change quietly

`STUNT.MAX_GAME` is 1.8 s and its own comment says the ceilings are *"a SAFETY NET, not the normal
path"*. Driven over the world's own ramps at 24, 32 and 40 m/s, **18 of 74 runs now end on a ceiling
instead of on the landing** - and so did **14 of 73 at `db71e93`**, so this is older than today and not
a regression. At most of them the ceiling fires about 0.01 s before the wheels touch (flights are
~1.81 s against a 1.8 s ceiling), which costs the landing its punctuation: `stuntLand()` returns 0, so
no shake and no punch on a jump the player did land. At (16, -464) it fires ~0.2 s out. The premise the
1.8 was set on - *"every real ramp in this world taken flat out gives about 1.47 s of air (measured)"* -
has moved to 1.81. The fix is one number, `MAX_GAME` 1.8 -> about 2.1, derived from the longest
ordinary flight the world now produces; `MAX_REAL` 3.2 s still bounds the player's lost wall clock
either way. It is a SAFETY ceiling on the one feature that is unrecoverable if it fails to end, two
other agents are moving the terrain under these flights this hour, and it is a different fault from
the one this change was for - so it is written down here with its numbers rather than widened in
passing.
## Three old reds: a road width written down as its answer, a bar that was measuring the road, and a gate that was right

Three of the twenty-five reds from the post-widening sweep, none of them dispatched on the day, all
three older than the agents who found them. **Not one was a fault in the thing it named.** One was a
number that encoded the old road width, one was a bar whose units were wrong, and one was a check
failing about a decision two other files had already taken and written down.

### `tools/obsidian.mjs` - `flows kept 7.4 m off the chunk edge reach the road`

`city/obsidian.js` kept its glass flows `EDGE=7.4` m off the chunk edge. 7.4 is `ROAD_EDGE + 0.8` at
the 13.2 m carriageway the file was written against: **a road width recorded as its answer.** The
road went to 19.8 m and 7.4 did not follow it out, so every flow's near edge was 2.5 m inside the
tarmac. Measured across three seeds and 153 obsidian chunks: **732 flow corners lying in the road**,
and photographed - two black sheets with their bright breaks on the carriageway, one of them across
the yellow centre line.

Fixed by DERIVING it: `EDGE = ROAD_EDGE + CLEAR`, where CLEAR is the 0.8 m of bare stone the
hand-written 7.4 was really expressing. A road reaches exactly `ROAD_EDGE` in from the edge it runs
along - measured, the obsidian chunks read road for the first 9.9 m and stone from there to 38.1 m in
both axes - so the clearance is `EDGE - ROAD_EDGE` and it moves with the road at any width.

**The check's line was two different failures under one message**, `EDGE>roadEdge && EDGE<16`, with
the 16 having nothing behind it. They are two sentences now: clear of the road (with the overlap in
the message), and not pinned to the middle - *the largest sheet must be able to wander by more than
its own width inside the band that is left*, which is the smallest statement of "scattered" that
names no number of its own. Both mutation tested. And the line below them read
`EDGE>roadEdge+SPAN[1]/2-SPAN[1]/2`, which cancels to `EDGE>roadEdge` - **a second copy of a bound
cannot fail where the first one passes**, so it had never been a check. Deleted, with a note saying so.

**And behind it, the steam vents, red since 00:27 that morning.** The vent sweep streamed seed 413
over `i -30..30, j 0..430` and counted what it found: 0, and it said "only 0 steam vents over the
whole obsidian field". The world had not lost a vent. Commit 422bc4b ("Adding a biome re-dealt the
whole world; stop that") re-dealt the deal and on seed 413 the volcanic biome moved to **negative j**.
Measured across that commit, the same window held **1,302 volcanic chunks and 886 vents at db71e4c
and 0 and 0 at 422bc4b**. A HARD-CODED WINDOW IS A PROXY FOR "WHERE THE ZONE IS", and like every
other proxy in AGENTS.md's list it stopped being true when the world grew. The sweep now asks
`zone()` which chunks are volcanic and generates those - 990 chunks instead of 26,000 streamed, 50x
cheaper - and says IN ITS OWN SENTENCE if the search comes back empty. 89 vents in the obsidian
field, 231 in the ash plains, every volcanic zone steaming.

### `tools/groundcover-country.mjs` - "8 natural zones carry less than 150 pieces in a 48 m chunk"

**A bar whose units were a road width.** Every chunk has a road down all four edges, so widening the
carriageway TOOK THE GROUND OUT OF THE CHUNK: the surface that is neither road nor water went from
1,225 m2 to 784 m2 on an ordinary country chunk and from 595 m2 to 280 m2 on a river one. Nothing
lost any cover. Measured per square metre of the ground that is actually there, **52 of the 67
natural zones came out strictly DENSER after the widening than before it, and 62 of the 67 are within
5% or denser** - Stone bridge river 193 -> 106 a chunk but 0.325 -> 0.379 a square metre, Grand canal
230 -> 148 but 0.387 -> 0.527, Oak wood 817 -> 561 but 0.667 -> 0.715.

**And the grid you measure it on is part of the assertion.** The first pass took the ground on a 2 m
midpoint grid, which counts a 9.9 m road as 10 m of cells and a 6.6 m one as 6 - so a before/after
across the widening was comparing two different instruments, and it said Canyon's density was
unchanged when it had fallen 6%. At half a metre both errors are under 1.5% and the numbers above are
the ones that survived it.

Dated: green at `2c9c68d` (thinnest zone 193 a chunk), six zones under at `a81fcd5`, which is the
widening itself and nothing else, eight by `622fe6d`. **The widening did it, in one commit.**

The bar is now 0.124 pieces per square metre of natural ground, which is the same physical
requirement said about the right thing: 150 pieces over the 1,211 m2 a 48 m country chunk held at the
carriageway the 150 was measured on. **It is not a lowered bound** - on the pre-widening tree the
thinnest zone per square metre was Snowcap Divide at 0.151 and on this one it is Dry lake at 0.138,
both above it, and the old volcano's 24 boxes on 1,225 m2 is 0.020, which it fails by a factor of
six. The old mutation (volcanic density back to the street's 0.07) still goes red, naming all five
volcanic zones at 0.043 to 0.065. The old bar also asked different things of different zones for no
reason anybody chose: 150 over a river chunk's ground was 0.252 a square metre, twice what it asked
of an ordinary one.

Five zones really did thin per square metre and are written into the file rather than left to be
rediscovered: Bluewater Bay 0.345 -> 0.235 (its chunks lost their grass surface outright, BLADES
35 -> 0 and BUSH 20 -> 0), Pine forest 0.364 -> 0.255 (six of its 32 trees went with the wider road
and the leaf-fall halved with them, 102 -> 53), Dry lake 0.161 -> 0.138, Orchards 0.307 -> 0.285,
Canyon 0.191 -> 0.180. All five are the surface MIX changing under a wider road, not the palette
thinning, and all five sit between 1.1x and 2.3x the floor.

### `tools/backcountry.mjs` - `fieldGate near gate 3`

The gate was exactly where it is meant to be. `city/outdoors.js` stands a field gate ON the fern
trail - *"that is where a boundary crosses a footpath"* - and `tools/cloudcap.mjs` asserts that it is
there (`gates>=32`) while forbidding everything else in the bed: *"only the gate you walk through
belongs in the middle of a footpath"*. Two files had decided this and a third was failing the build
over it.

The assertion was a proximity test - no blocking prop within the truck's box plus a metre, anywhere
on either route - standing in for "the player is stuck". Censused over four seeds and both routes the
truck reaches three things and no others: the gate on the trail at v=40, the stile beside it at v=41,
and the serpentine's marker posts at gates 20 and 21, which it clears by 0.87 m or more. **What
matters about a gate across a track is whether a pickup gets through it, and in this game it does** -
`collide()` breaks any non-stone prop whose material cannot absorb the impact, and 14 hp of wood
against a pickup at 9 m/s is not close. So the check ASKS THE GAME: it resolves the contact with
`physics.js resolve()`, hands it to `g.collide()`, and then looks at whether the thing is still
standing. No second copy of the contact window and no second copy of the material table. Anything the
truck bounces off survives and fails by name with the speed in it, which is the real trap this is for.

**And behind it, a trap nothing had ever reached.** With the gate no longer aborting the run, the
drive loop got to the end for the first time and found that on **seed 2 the peak expedition cannot be
started**: the first leg, Mica Mine to Timber fork, 22 m apart, climbs 5.20 m, and the pickup stalls
dead on a 65% slope 18 m short. Dated: at `2c9c68d` that leg's steepest metre was **61.4% and the
route completed on all four seeds**; at `a6fab0b` it is **95.0%** and it does not. The population of
road approaches barely moved (13.9% -> 14.5% steeper than 35%, 4.0% -> 4.1% steeper than 60% over
16,820 samples), so this is **one clearance that was always marginal tipping over**, not a new
general fault - the same shape as `post near gate 18`, where the thing that tipped was centimetres.

Left unfixed, and here is the arithmetic. The bank is the ground under the grove track, which is a
SURFACE PAINTED ON UNBENCHED LAND: `city/terrain.js` does not contain the words `trail`, `outdoors`,
`creek` or `ridgeI`, so nothing benches a backcountry track anywhere in the game. Where the climb
comes from a road's own earthworks the numbers do not work either: `corridor()` lays its toe as a
smoothstep, whose steepest point is 1.5x its average, and `GRADE.toe = [5,4,2.5]` gives
`5 + 4*tanh(depth/2.5)` - **saturating at 9 m however deep the fill**. Holding a 5.20 m fill under
60% needs `1.5*5.20/0.60 = 13.0 m` of toe, which puts REACH at `platform 14.5 + 13 = 27.5 m` against
the 24 m half-block `city/roadwidth.js` records as the limit (`REACH < 24 needs ROAD_EDGE < 10.4`).
**At the 19.8 m carriageway a 5 m fill cannot be graded to something a pickup can climb inside the
block** - the same answer as the 5.4 m crust plate on the 5.1 m bank. The fix is in
`city/terrain.js` or `city/alignment.js`, both held elsewhere.

The check reports it rather than dying on it: the stalls are collected across all four seeds and both
routes and asserted together ("1 of 8 expedition runs could not be finished"), with the marker, the
distance short, the speed, the surface and the leg's steepest metre in the message. The old line was
a bare `assert.equal(g.life.job,null)`, which printed five hundred lines of car state and not one
word about where or why.
---

## Six red checks in the terrain, and the four faults under them

Six checks were left red after the day's sweep: `gradient`, `roadgrade`, `geography`, `divide`,
`flowline`, `pass`. They turned out to be four faults, three of them the same KIND of fault, and one
of them a measurement that had been guessing at the physics.

### 1. A list of what is water, kept in the file that does not decide what is water

`city/terrain.js` held `WATERY`, twelve district names, and it was exactly
`hydrology.js STILL + Object.keys(CH)` written out by hand - every name except one. The bamboo
forest's `Stone bridge river` had been added to `CH` and never here, so to the shore mask those
chunks were DRY LAND: the ring field never found the water, and the monsoon highland stood at its own
40 m right up to a river whose surface is 1.65 m. `tools/flowline.mjs` found 52 wall-steep banks in
the world and **every single one of them was that river**, worst 741% over the 4 m between two samples
of the ground mesh. The same stale-list fault had a twin in `tools/geography.mjs`, whose `CLASS` table
had never heard of the bamboo forest's five districts either, so 2,281 chunks were measured against no
budget at all.

**Derive the list, do not keep it.** `WATERY` is now built from hydrology's own two declarations, so a
channel added to `CH` is water in the terrain the moment it exists.

### 2. ...and a list that says a whole district is water when a ninth of it is

The same idea one scale up. An oasis's pool is an 11 m disc in the MIDDLE chunk of each 3 x 3 oasis
area, and the mask took the district's NAME for it and pulled all nine chunks down to pool level - a
144 m tabletop with a street down each side. `tools/geography.mjs` measured 424 m of road on seed 413
that never changed height by half a metre, against its limit of 300. `city/world.js SHORE` entries can
now declare `has`, which chunks of a district hold any water, the way `Breakwater` already answered
for itself by name; `wet()` and the shore mask both ask it. The land round every oasis in the world
came up about eleven metres, which is the point of it.

### 3. Numbers that were a road width written down as their answer

Robert's wider lanes (6.6 m half width -> 9.9) left four behind in `city/canyon.js`, all of them
"where the road is" written as a number: the gorge's keep-off from the streets along its rim (7.4),
its own half width (13), its bridge deck (13 m on a 19.8 m carriageway) and that bridge's railings
(6.75 - inside the tarmac). The gorge's 22 m wall was cut straight across the outer lane of the street
on its rim, and where a street crossed the gorge the outer 3.4 m of tarmac hung over the drop with
nothing under it. That was `tools/roadgrade.mjs`'s steepest road sample in the world: **541%** between
two samples 2 m apart on seed 7. All four are derived now.

`tools/roadgrade.mjs`'s own bar was the same fault in a check: 1,318 was a COUNT of over-ceiling
samples, and the sweep walks every road there is, so the count is proportional to how much road the
world has. The same tree measures exactly 1,318 at the old width and 2,721 at the new one - the bar
failing about a road width, not about a world. It is a SHARE now.

### 4. A rule tuned against a closed form instead of against the physics

`motorists.js` brakes traffic at a brow so the ground cannot throw it, and it estimated the launch
speed from `sqrt(SEPARATE*step/drop)` with `drop` read off the 4 m facet grid - then multiplied by a
fudge factor, because `crestLift` does not read 4 m facets. Driven through the real `crestLift` at 890
brows, the real launch speed divided by that closed form ran **from 0.609 to 2.497**: below one, so no
safety factor short of 0.6 covered it, and 0.6 brakes ordinary traffic to a crawl.

The fix is to do the same sum the physics does. `crestLift` reads `curve = (grade - filtered)/CHORD`,
so over a long gentle brow it sees the brow's curvature and over a short sharp one it **saturates** at
(fall in grade)/CHORD, however hard the ground really turns. `drop` is now the largest fall in grade
over any window up to `CHORD` metres, divided by `CHORD`, off a chain of samples a metre apart that
starts a whole CHORD BEHIND the car. Over 1,035 brows the ratio is 1.114 to 2.124 - conservative
everywhere and never by more than a factor of two - which is what lets one margin be both safe at
53 m/s and dormant at 26. The sharpest brow on seed 413 is now taken at 16.6 m/s where the old tuning
asked for 7.6.

### What is still open

- **tools/geography.mjs is still red at one place**: the Pyramids district on seed 4242 stands about
  15 m below the dune sea around it and hands that back over 36 m, whose worst facet is 40.8% against
  the 40% ceiling (it was 42.5%). With the shore mask switched off the whole stretch stands at 27-28 m,
  so the pad is the mask's doing and not the biome's - but it is a district seam, which is
  `city/region.js`'s business and a piece of work of its own.
- **The shore mask's one ramp length serves two opposite needs.** A road running ALONG a shore wants it
  short or the road is level for half a kilometre; a road running INTO the water wants it long or the
  road is a 38% descent. Deriving the length from the height it hands back - GEOGRAPHY.md's own rule -
  was built and measured and then taken out again: it fixed the divide's east end (0.378 -> 0.282) and
  cost `geography`'s worst level run 352 m -> 408 m. The ease fraction was the part worth keeping, and
  `city/terrain.js` has the table.
- **The widening put a third of the carriageway where several of the world's benches stop.** Within
  the city box, over-ceiling road samples are three and a half times commoner in the 6.6-9.9 m band
  than in the two inner ones. The massif's serpentine bench is one of them (flat for 4.2 m, handed back
  by 9.7); widening it to the carriageway was tried and made the count seven times WORSE, so it is not
  a local change.

## The water was in the wrong place, in four different ways (2026-12-31)

`tools/geography.mjs` had two findings left and they turned out to be the same subject: **nothing in
this world agreed about where the water is.** Three files answer that question - `world.js surface()`
paints it, `terrain.js`'s shore mask brings the land down to it, `region.js`'s cone grows the macro
landform away from it - and where two of them disagree, the land is not at the water's level where
the water is drawn. Every finding below was that disagreement, found as a gradient or as a level run
and traced back to it. `tools/shoreline.mjs` is the new check that holds all of it.

### 1. The sound was a half plane and is drawn as a rectangle

`geography.mjs`: *the ground drops 94.72% between two road samples 2 m apart at -1100,-1200 (Ski
hill, seed 413)*.

`breakwater.js shores().sea` had `max(d, yS(x)-y)` - "the sound is everything south of y = -1000" -
with **no bound on x at all**, while `world.js` draws the sound as exactly the chunk rectangle `SEA`.
`bwShore` clamps to `BW_REACH` (672 m), so the disagreement came out as a step: on seed 413 the chunk
corner at x = -1056 said the water was **0 m** away and the corner 48 m west of it said **205 m**. The
shore mask reads that at chunk corners and interpolates, so the ground 1 km west of the sound, in the
Ski hill's snow, fell **31 m in 44 m** and then stood at 0.6 m for 250 m. Photographed before and
after: the car was nose-down on a dark grey cliff face at 2 mph with the snow village on the skyline
above it and the city flat below; it is now a snow-country crossroads with a zebra crossing on it.

The reasoning in `bwShore`'s own comment - "past `BW_REACH` it is Infinity, and that is not a step,
because both callers have already saturated" - was right about distance and wrong about fact: out
there `sea` returned POSITIVE (in the water), so `d = -sea` was 0 and not 672.

### 2. A still water started inside the street beside it

`geography.mjs`: *a 336 m stretch of ordinary road ... 1368,3456 to 1704,3456*.

A lake and the ocean held a 13 m beach inside their block, and 13 was right when the carriageway's
half width was 6.6: the tarmac stopped at 6.6 and 6.4 m of sand ran out to the water. The Dec 30
widening took the half width to 9.9 and left 13 alone, so **the sea came within 3.1 m of the tarmac
and the whole built platform stood in it**. `terrain.js`'s own guard - "THE BUILT PLATFORM STOPS AT
THE WATER", which exists so a benched platform cannot build a wall out of a channel - then handed the
seaward half of the carriageway back to the beach. The street came out 1.14 m above the sea with a
**12% cross fall into it**, and 446 m of it never changed height by half a metre. It was not the land
that was missing: a beach is level because a beach is level, and the street was on the beach.

`world.js shoreIn()` is now the built platform plus `BEACH`, read by the SHORE table AND by
`oceanSurface`, `lakeSurface` and the sound, so there is one shoreline and not two. 446 m -> 260 m.

### 3. The ring field returned a ring COUNT, not a distance

The polder road at x = -1152 was level for 366 m with the mask's `k` reading **0.256 to three
decimals** the whole way. `terrain.js rings()` walked square (Chebyshev) rings and returned the INDEX
of the first one holding water, so a lake two chunks north and two east was "2" exactly like one two
chunks due north - and a water laid out on a LATTICE put every corner for miles at the same ring. The
oasis pools are one chunk in nine. Every wet chunk a ring holds is measured now, as a real distance
from the corner to that chunk's own box plus the water's inset, and the search runs on until the ring
index passes the best distance found. 366 m -> 164 m.

The oasis also got the inset it never had (`in: 0` said an 11 m pool filled its 48 m chunk), which is
the same "ask the water where it is" the bay's channel got.

### 4. ...and the tunnel's cutting was the carriageway's old width

Not one of `geography.mjs`'s findings - it is outside every sweep box in the repository - but it was
the steepest thing in the world: **320% between two samples 2 m apart at -666,-1788**, on tarmac.
`mountain.js` held the tunnel's cutting flat for 6.8 m either side of its line and ran the rock face
up over the next 3.7, and 6.8 was the right number for a 6.6 m carriageway. At 9.9 **the outer 3.1 m
of each lane was standing on the face of the cut**, with the tunnel's own walls at 6.9 m - inside the
tarmac - and a 15 m roof over a 19.8 m street. All of it comes off `GRADE.platform` now. The wall
itself was never the fault: a tunnel's cutting is a rock face by definition, and handing 53 m of
mountain back at a drivable gradient would need 418 m of run inside an area 144 m across. What a face
may not do is start inside the road.

### What it cost, measured

A 3.6 km box on seed 413 walked on the 4 m lattice the ground mesh is built on, sampled every 2 m
along both axes, keeping only pairs where `World.surface()` calls both ends road and dropping
anything under a deck - 1.48 million pairs:

| | before | after |
|---|---|---|
| steeper than 40% | 5,561 | **2,882** |
| steeper than 60% (a pickup at full throttle stops) | 2,108 | **780** |
| steeper than 1 in 1 | 632 | **56** |
| steepest anywhere | **320%** at -666,-1788 | **151%** at 1740,282 |

`tools/roadgrade.mjs`, which follows the deck you are driving on over three seeds and 1.17 million
gradients, went **0.2323% -> 0.2034%** of road samples over its ceiling (2,727 -> 2,389), so its bar
was re-taken DOWNWARDS as its own paragraph asks for - that paragraph names this very piece of work
("the benches that stop short of the carriageway") as the one it was waiting for. `geography.mjs`'s worst 2 m step over its own sweep went 94.72%
-> 37.95% and its longest level run 336 m -> 282 m. Over 16,459 samples of a 3.6 x 2.6 km box the
ground moved at all at 33% of them, by 3.2 m at the mean and 32 m at the worst - that is the land
that had been pulled down to a sea that was not there, standing up again.

### Three things it broke, and what they were

- **`tools/riverside.mjs`**: the marsh went from 310 items to 119. `shoresOf()` had `13` and `35`
  written into it - a copy of SHORE's number - so every lake station stood 7.9 m out in the water and
  `wetAt` refused it. Derived; and a second fault showed behind it, which is the one worth keeping:
  the station's surface probe ran once at `ds = 0` and the slide that gets it clear of other items
  then moved it up to 3.2 m **without re-asking the ground**, so a sphagnumMound walked onto the
  lake's ring road. A probe that is not re-asked after a move is a probe about a position nothing is
  at. 531 marsh items now.
- **`tools/backcountry.mjs`**: the expedition's Timber fork marker moved, because its legs got
  GENTLER (71% -> 56%) and the search takes the gentlest - and the new line passed 0.54 m from a
  boulder that has been there all along. The search asked how steep a leg was and never what was
  standing on it. It asks both now, through `g.unshiftable()` so there is no second copy of game.js's
  material table.
- **`tools/cloudcap.mjs`**: the tunnel's walls, moved out to the cutting's real edge, came within
  1.69 m of the serpentine - the switchbacks swing to 55 m and the tunnel's line is 24 m from the
  summit, so the road really does cross the cutting. A wall segment now asks `onRoad` first, the same
  question the marker posts ask.

### And The Heights, which was not this fault at all

With the four above in, `geography.mjs` had one finding left: **40.4% at -789,3121**, pre-existing and
newly visible only because the check picks its far sites off the DISTRICTS and the districts move when
the ground does. `terrain.js hillOf()` puts a dome in every 3 x 3 block of The Heights and
`baseHeight()` adds it AFTER everything else - and `useGround` hands the earthworks
`under(seed,x,y,1e4)`, "the ground before any mountain, hill or gorge on it", so **no street across one
of these domes is ever graded into it** even though a 96 m dome is squarely inside the 48-150 m band
the earthworks exist to cut through. Harmless while a district was a coin toss; not harmless since
`suit` started choosing The Heights FOR hillside ground. The land climbs out of a bay channel at
19-24% and the dome adds its own 16% over the same 48 m.

Nothing local reaches it - a 144 m shore fade on the dome costs the crest 4 of its 7.9 m and still
leaves 34.7%, a 60 m one makes it WORSE (48.9%, because a fade is itself a gradient), and deriving the
shore mask's run from the height it hands back moves it by one point. So the hill asks what is already
there: where the land's own relief across the footprint already reaches the dome's height, the dome is
not built. 13 of the 46 domes on three seeds go; the worst street across one of the rest went
**87.52% -> 47.12%**. `tools/heights.mjs` holds it, bounded by `TERRAIN.scarp` - the steepest surface
the game ever asks a car to drive up - and reports against `geography.mjs`'s 40%, which it does NOT
meet. The residue is the land under the dome and it wants the street routed round it, which
GEOGRAPHY.md has been saying about the 52% at 864,64 since Dec 24.

---

## 2026-12-31 - Eight prompts from a video, done the way this game looks

Robert sent a TikTok of ten "prompts" that turn a blocky driving game into a photoreal one and said
*"implement all of these to ensure our game looks realistic"* - in the same message as *"ensure it
still runs at a smooth 60fps at all times"* and *"right now I'm experiencing some game lag"*.

**Two of the ten were refused on purpose and that decision is worth keeping.** The video's premise is
"make it look like GTA 6". *Kitbashing* - replacing the boxes with real car models - is the exact
opposite of what this game is, and Robert has asked for the cubey Smashy Road look repeatedly this
week, down to the explosions and the favicon. Full photoreal rendering goes with it, for the same
reason and because it would cost the frame rate he asked for in the same breath. *Traffic paths* was
not done either, but for a different reason: it lives in `city/traffic.js`, which another agent held
while this was being written.

The other eight were taken as **descriptions of a feeling, not of a renderer**. A wet road that
catches the neon can be cubey. A car that leans into a drift is cubey. Sparks are cubey.

### 1. The suspension rig - "the car leans into every drift"

It did not, and two lines were each sensible on their own:

- the roll was driven by `-omega*f`, the CENTRIPETAL term. That is the whole cornering force only
  while the tyres are gripping. In a slide the rear axle is scrubbing several tonnes of lateral speed
  away and the nose has come back under countersteer, so **omega falls while the force rises**;
- and then the lean was multiplied by `(1 - .27*slideMix)`, so going sideways took a quarter OFF it.

Measured in the running game, seed 413, a handbrake drift at 42 mph: **3.79 degrees** of body roll,
drawn at 3.0 because `feel.js suspension()` scaled it by .8 as well. A cube sitting flat on a road.

`physics.js move()` now MEASURES the lateral acceleration instead of modelling it a second time. In
the body frame `a_y = dl/dt + omega*f`, and the two lines that rotate the velocity under the car are
exactly the `-omega*f` of a turning frame - so everything the tyres do to `l` after them IS the
lateral acceleration, in m/s^2, with its own sign. One subtraction (`lRot`), one smooth, and it is
right for a car on its tyres, a car sliding, and a car being caught.

`ROLL_GAIN` is 0.0048 rad per m/s^2 - **4.6 degrees per g**, an ordinary road car on its springs,
against the 1.5 the old line worked out to. `feel.js` draws the bank 1:1 rather than at .8, because
`third.js` lifts each wheel back onto the road by `bank*trackHalf`: the car banks ON ITS SPRINGS
rather than tipping as one lump, and scaling the drawn angle down threw the rig's whole point away.

**The ceiling is geometry, not taste.** The outer sill drops by about half a track times the angle,
and a body floats `r - .16` over the road. `rollCeiling(p)` works each car's own limit out from those
two numbers, keeps 2 cm, and undoes the .031 rad of tyre cue and the spring's 13% overshoot before
handing it back. It matters for exactly one shape, which is why it is not a constant: **the tanker is
as wide as a truck and as low as a saloon**, and a ceiling that keeps a sports car clear puts the
tanker's sill 3 cm INTO the road.

| | body roll | drawn |
|---|---|---|
| sports car flicked through a corner, before | 6.04 deg | 5.75 |
| ...after | **8.34** | **10.11** |
| the same corner on the tyres, before / after | 7.08 / **11.56** | 6.22 / **12.15** |
| camper van / track special, after | 11.58 / 6.22 | 13.35 / 7.99 |

In the game on seed 413, same corner, same place: **3.79 -> 8.58 degrees**.

`tools/leanrig.mjs`. Six mutations go red, including both files put back as they were on `main`.

### 2. The crash rig - "hit a cop car and it flips"

It never did, and nothing was broken: the number was out of reach. The launch, the barrel roll and
the landing have been in `impulse()` all along behind a threshold of 24 m/s on the struck car's own
sideways speed change. Driven before the fix, a player's car square on a stationary patrol car's
flank:

| 18 mph | 45 mph | 72 mph | 89 mph |
|---|---|---|---|
| 4.2 m/s | 10.8 | 17.7 | **22.1** |

89 mph is past what any road car in the game will do, so **nothing a player could do in a car ever
reached it** and the only thing in the world that flipped anybody was a mine. `ROLL_OVER` is 11, which
is about 50 mph square on - a smash, not a shunt. The figure is multiplied by how square the hit was,
so a nose-to-tail shunt at any speed and a 70-degree sideswipe at 58 mph still leave it on its wheels,
and a truck needs 73 mph where a patrol car needs 46.

`tools/carflip.mjs`. Four mutations red; a fifth (`v.vz=clamp(0...`) is a no-op, because 6.6 is the
clamp's floor.

### 3. Particles - "sparks, smoke, spray"

Three things, and in each case the reason the game had none of it was the same shape: **the only code
that could have made it was gated on something the event does not have.**

- **Sparks.** `game.js damage()` ignores a hit under 7.25 m/s of CLOSING speed, and a scrape has
  almost none by definition. You could hold a car against a crash barrier at 70 mph down a whole
  street and the game drew **nothing whatever**. `impulse()` now leaves the rub on the car - the speed
  ALONG the contact, which is `(-ny,nx)` - and `dynamics.js scrape()` empties it and throws cubes.
  Emptying rather than decaying is what makes a grind continuous and a clout a single shower.
  Measured: a second of grinding at 56 mph throws 160 cubes in 4 heats; before, 0.
- **Spray.** The wet branch of `wheelSpray()` only fired when the car was already SLIDING, so driving
  through a rainstorm in a straight line threw no water at all. Two seconds at 58 mph now throws 33
  sheets off the arches, and none on a dry road or under 18 mph.
- **Smoke that lingers.** Every tyre puff died in under three quarters of a second and went with the
  car. One fat slow puff is now dropped a car's length BACK and lives four times as long - the dust
  plume's own trick, applied to tarmac. Rain puts it out.

All three answer one developer dial, `TUNE.sparks`. `tools/scrapes.mjs`; seven mutations red.

### 4-6. Golden hour, the puddle mask, clearcoat

All three in `city/finish.js`, which is where the shader strings live - no new pass, no new texture,
no new uniform, and every term multiplied by something that is already zero at the wrong time.

- **Golden hour** was a tint on the lit faces and nothing else, and the eye reads a filter as a
  filter. What a low sun does is SPLIT the picture: the faces it reaches go warm and hard, and
  everything else is lit by a BLUE sky and goes cool at the same moment. The warm key is about twice
  what it was and the shade loses 7% of its red and 4.5% of its green - a blue cast made by
  subtraction, which costs one multiply.
- **The puddle mask** had one smooth product of two sines, which puts standing water everywhere in an
  even wash, and made a puddle BRIGHTER than the road - which is a wet sheen, not a pool. A second
  finer term breaks the edges up, and a puddle now takes 30% of the light out of the tarmac before it
  gives the sky, the buildings and the neon back at a grazing angle.
- **Clearcoat** was one layer: a wide reflection and one specular at power 48, which is satin. Paint
  is TWO surfaces, so there is now a second highlight at power 320 (the lacquer itself - a hard
  little glint that slides along a wing as the car turns), a Fresnel sheen at the silhouette, and the
  sun's own colour in the highlight at golden hour.

### 7. The crowd system - "people walk the beach"

They did not. `curb.js crowds()` is gated on `urban(b)`, and a coast chunk is not urban - so the
seafront, the one place in the world a crowd would actually BE, got the two people every block's
pavement gets and **nobody at all on the sand**. Measured against the real world on seed 413 before
the change: zero figures on any beach.

**Where they stand is asked of the ground, not written down.** A coast chunk is not a rectangle of
beach: the sand is a band between the road and the water and it runs a different way in every chunk.
So hashed darts look for the FIRST foothold on sand, probe 4, 8 and 14 m along each axis to find how
far the sand runs - the longer axis is the shore - and the group is laid out in a line down it from
there. Scattering independent darts over the chunk was the first version and it is not a crowd: it
puts one person here and one forty metres away, and most of the darts land on the road, in the sea
or on a parasol.

Bounded hard, because another agent is fighting for 60 fps on a phone tonight: **7 to a chunk, 62 m**
(tighter than the 96 the city crowds use - a beach has nothing standing on it to hide anybody), the
spots worked out ONCE per chunk and kept in a `WeakMap`, and the whole thing off after dark and in
the rain, which is both what a beach does and the cheapest thing it can do for the frame rate on the
night the weather turns. On seed 413 the bay's own beach draws 4 to 8 figures depending where you
stand - the sand there is a narrow band and the parasols already have most of it.

`tools/beachlife.mjs`, which tests it twice over: against a made-up map (they stay on the sand, they
walk along the shore and not into the sea, a two-metre ribbon between a road and the water gets
nobody, an east-west beach is read as an east-west beach) and against the real `Getaway` world on
seed 413. Seven mutations red.

### What it did not reach

**Traffic paths** - "taxis and lane changes" - is the eighth of the eight and was not done. It lives
in `city/traffic.js`, which another agent held for the whole of this work.

### What it cost

**Nothing in boxes.** `tools/boxbudget.mjs` says 463,029 both before and after - none of this adds
geometry. The particles go into the one instanced mesh the effect pool already allocates
(`FX_POOL` = 240 slots, one draw call however many are alive), and the shader work is arithmetic
inside branches that already ran, still gated behind `uTier > .5`.

**Nothing measurable in milliseconds, and the honest version of that is that it is under this
machine's noise floor.** Draw calls and triangles at a fixed spot, night, in the rain: 384/472,978
before and 395/475,958 after - but the SAME build run twice gives 408/478,458 and 394/475,504, a
wider spread than the difference. 60,000 car-steps of the physics: the same build measured 29.3 ms
and then 46.8 ms on two runs. What was added is one subtraction, one exponential smooth and one
clamp per car per 1/120 s step; at 60 cars that is 28,800 extra floating-point operations a second.

The beach crowd is the one thing here that does cost something to draw, because it is figures rather
than arithmetic: up to 7 people a chunk inside 62 m, each one drawn by the same `person()` every
pavement already uses, and all of it inside the shared figure budget `streets.js` already caps
`crowds()` with (`this.count >= budget` breaks the loop). It is zero after dark and zero in the rain.

Every screenshot in this entry was taken at **60 fps** on `tools/look.mjs`.

### One thing that was already red

Two checks were red before any of this and are still red, both of them identically on `main`:

- `tools/aftermath.mjs` at `assert(Math.abs(d-prev)<.1)` (line 64);
- `tools/planted.mjs`: *col inside island - 312 of them, worst 5.50 m in, in Pine forest at chunk
  -30,362* - the same count, the same worst case and the same chunk on both.

Neither is this work and neither was fixed here.

And one that is not red and looks it: **`tools/verge.mjs` takes over 150 seconds**, so a 150 s
watchdog kills it and prints an empty failure. A check that was killed asserted nothing. Given its
own time it passes: 447 lines of 776 poles, 1,971 marker posts, 1,028 fence sections.
## A car fits between the shops, and the country is in one piece (2026-12-31)

Two requests from Robert that turned out to be one subject seen twice - **there was nowhere to go**:

> "Also make sure the spaces between stores and sruff like that is wider so a car can easily drive in
> between them. Also prioritize adding in large open relatively flat nature areas with lots of wild
> life and trees to make escaping cops easier once you get outside the city."

### 1. The gap between two shops was 1.60 m, and 3.6 was never the number that reached the player

Measured first, over the 841 chunks of seed 413 at +-14: the gap between two of a city block's
buildings **as drawn** ran 1.60 m to 11 m with a median of 3.60, and **57 of 413 pairs were narrower
than 3.2 m**, which is the widest thing in `city/physics.js autos` that drives on a road. A Cruiser
had 35 cm either side at the median and a tank could not get in at all.

The nominal gap in `city/world.js bldg()` was 3.6 m and the plots 5.17 m square, and the reason the
two numbers do not meet is the one worth keeping:

**The projection squeezes the CENTRES, not the gap.** A chunk is laid out on the square 48 m grid and
then projected onto the bent street lattice (`city/alignment.js alignBlock`). Over four seeds and
43,808 samples the local scale of that projection runs **0.763 to 1.237** - and it acts on the 8.77 m
between two plot centres while the boxes keep their size. At k = 0.763 that is 6.69 m of centres
less a 5.17 m plot: **1.52 m of gap out of a nominal 3.6**. Widening the nominal gap alone is a
losing trade at that leverage, because every metre of gap costs half a metre off each building and
buys only (1 + k)/2 of a metre back - at the worst scale a 4.8 m alley would need a nominal 6.9 and
leave a 3.5 m shop.

So **the gap is measured where it is drawn**. `ALLEY()` is the clear width an alley must give, read
off `autos` rather than typed - the widest car plus half its own width, 4.80 m for a 3.2 m tank, and
it moves on its own if a wider vehicle is ever added. `plotRoom()` asks `project()` where this
chunk's two plot centres actually land, gets the bend's local scale from it, and solves
`k(interior - room) - room >= gap` for the plot; the building is then pushed back out so its near
face stays exactly on the building line and the whole of the shrink comes off the alley side.

| | before | after |
|---|---|---|
| narrowest gap between two block buildings | **1.60 m** | **4.74 m** |
| median | 3.60 | 4.80 |
| pairs a 3.2 m car cannot enter | 57 of 413 | **0** |
| the city shop | 5.17 m across | 4.57 m (3.40 at the worst-bent chunk in the world) |

(The two 4.00 m gaps left in the world are the starting city's own layout, below.)

Three quarters of the city is at k >= 1 and keeps the full plot. `tools/alleys.mjs` holds it, reading
the chunks the world really builds rather than the text of any file, and mutation-tested by halving
`ALLEY()` (544 of 564 gaps go red).

`city/world.js` now has one door, `lot(type,k,m)`, that stands a building on one of a block's four
plots, so there is one place where a plot is worked out.

**THE STARTING CITY IS NOT PUT THROUGH IT, AND THAT IS A DECISION.** `city/living.js districtLot`
stands its own shops, offices and houses at a typed 16 and 32 m across the chunk, which is a street
section ago: a 12 m shop at 16 m spans 10 to 22, so it **covers the whole 4.28 m footway and stops
15 cm short of the tarmac** - `tools/footway.mjs` has never sampled those twelve chunks - and it
leaves 4.0 m between the pair. Routed through `lot()` both faults go, and it was built, measured and
photographed: the houses go from 11 x 10 to 4.57 square, because two buildings and a car cannot share
13.94 m of block any other way, and the Garden Hills block becomes two cottages in a large empty
yard. 4.0 m still clears the widest car by 40 cm a side, so the starting city is passable as it
stands and shrinking its buildings by 60% to meet a standard it already nearly meets is thinning the
city out, which is the one thing this piece of work was told not to do. What those twelve chunks
really want is FEWER, BIGGER buildings, and that is a design decision rather than a measurement.

### 2. The countryside was 24% of the world in 47 patches averaging half a kilometre square

`areas` - the eight the outer world is made of - has been picked **one 3 x 3 block at a time, 144 m
square**, since it was written. Two of the eight are country, so the countryside arrived in 144 m
patches with a city block on either side of each. Measured outside the city box on seed 413: 23.5% of
it open country, in 36 pieces averaging 8.9 chunks, and from the middle of a piece you could drive
**208 m** at the median before water, an unshiftable thing or ground too steep stopped you.

Robert's other standing instruction pulls the opposite way and is still live - *"lets ensure most of
the procedurely generated chunks are cities"*, which `tools/composition.mjs` holds at cities >= 48%
and 12 points clear of the countryside, a margin of 2.8 points today. **So the country got a coarser
grain and not a larger share.** `COUNTRY_CELL` blocks square - 432 m, nine times the area - decided by
the SAME eight-entry picker asked about one block of the cell, so country wins a cell exactly as often
as it won a block and the six urban districts share out what they always had: Downtown 2 of 6 of 75%
= 25%, the rest 12.5% each, to the figure.

**Which block of the cell is asked is itself drawn, and that is not decoration.** Asking the cell's
MIDDLE block - the obvious thing, and what this did first - asks the driest, highest block of every
cell in the world, because the bay runs down every ninth chunk column, which is every third BLOCK,
so the three residues of a block index are three systematically different kinds of ground. Country
came out at **27.7% of the blocks that reach the picker against 24.7% before**: three points of city
turned into countryside by a choice of sample point, and `composition.mjs` red at 47.9% cities.
Drawing the block covers all three residues evenly and the share comes back (24.2%).

**'Orchards' got the flat half of the wooded country.** It has existed since the first version of this
game and had never been allowed outside the starting region's layouts and the nature preserve - 18
chunks of a 2,000-chunk sweep - while every file in the world already knew what it was:
`groundcover.js` calls its ground open, `distance.js` grows it five trees a chunk, `gardens.js` plants
it, and eight of the `fauna-*.js` files place a goat, a tortoise, a shrike, a butterfly or a glow-worm
in it **by name**. Inside a country cell the woods now choose between Pine forest and Orchards off the
ground - HOME puts Pine forest at 8 m of hill against Orchards' 0 - so the pines take the shoulders
and the orchards the flat, which is Robert's "relatively flat" decided by the land rather than by a
switch. It cost nothing and nobody has to learn a new biome.

### 3. ...and what stood in it was stone

A pine is wood and `city/game.js`'s material table lets a car through it. A boulder is **stone**,
which that table makes unshiftable: it stops a cruiser dead at any speed. One draw in six of the
open-country scatter was a boulder, in every rural zone there is, and a boulder was the second
commonest thing that ended a straight drive across country - 147 stops against 'steep' 286.

`countryOf()` (city/groundcover.js) already classifies every zone in the world as wood, open, rock,
yard, candy, volcanic or water, and it is the table the ground under the wheels is painted from. Bare
rock and lava keep their boulders, because a boulder field is what that country IS; grass and woodland
get an erratic now and then and the draws that were boulders become trees.

**And the trees got the whole block.** The scatter started at the building line (18.2 m in) because it
shares its door - `dress()` - with the street furniture, which leaves an **11.5 m square of plantable
ground in the middle of a 48 m chunk**; everything else is carriageway, kerb, pavement and verge. In
open country there is no shopfront for the pavement to serve, so the trees stand right up to the back
of it: 19.1 m across instead of 11.5, **2.75 times the ground**. That is what pays for a 5 x 5 scatter
instead of 4 x 4 - 25 spots over 19.1 m are 4.4 m apart where 16 over 11.5 m were 3.5 - so the country
gets about six more trees a chunk AND stops crowding its own scatter. The pavement stays clear
(`tools/footway.mjs`) and so does `city/verge.js`'s telegraph line at ROAD_EDGE + 2.6 = 12.5 m.

| seed 413, i and j -20..20, outside the city box | before | after |
|---|---|---|
| open country | 23.5% | **28.9%** |
| pieces / mean size | 36 / 8.9 chunks | **29 / 13.5** |
| largest piece | 97 chunks | 100 (a coast corridor - all but unchanged) |
| straight drive across country, median | 208 m | **264 m** |
| stopped by a boulder | 147 | **62** |
| trees a chunk, Pine forest | 6.0 | **10.0** (tools/distance.mjs's own census, three seeds, +-60) |

`tools/openland.mjs` holds all of it and is red on the build before this one.

**WHAT IT COSTS TO DRAW, said plainly, because somebody else is fighting for 60 fps on a phone.**
`tools/boxbudget.mjs`: the world draws **463,029 boxes before and 468,307 after, +1.1%**. The
heaviest chunk in the world **did not move** - 1,303 boxes in Old town against a limit of 1,700 -
because nothing was added to a city chunk. A rural chunk went from a mean of 355 boxes to 394 (+11%)
and the heaviest rural chunk from 928 to 1,031, still a quarter below the city's own worst.

The first version of this cost **+3.8%** and took the heaviest rural chunk to 1,141, because the
denser scatter went into every zone this branch dresses - including 'The Heights', which is rural to
the generator and 1,566 chunks of the tree census, and which `countryOf` calls city. Reading the
class rather than the branch gave three quarters of the saving back and cost the open country
nothing: it is woodland and grazing that grow trees.

### What is still open

- **The bay caps how wide open country can ever be.** `mod(i,9)===0` makes every ninth chunk column
  Bluewater Bay across the whole map, so no piece of country anywhere can be more than eight chunks -
  **384 m** - wide, whatever the picker does, and water is the second commonest thing that ends a
  straight drive (133 stops). Moving it is not a `world.js` change in practice: the bay column carves
  the terrain channel that the Snowcap Divide road runs on, and the last attempt to move it (every
  seventeenth) took that road's steepest grade from 0.24 to 4.0. It wants the channel decoupled from
  the route first.
- **`rocks` and `grid` in the open-country scatter are not sliders.** Every number that changes how
  the world is built belongs in `city/tune.js`, and `city/tune.js` was held by another agent while
  this was written. Two lines: a `TUNE` dial for how much of the country is rock, and one for the
  scatter's density.
- **The `steep` stop is the commonest of all** (281 of about 700) and it is the world's own mountains
  and gorges doing their job. It is reported by `tools/openland.mjs` rather than chased.

### Two faults the measurement walked into, both general

- **A roadside set-piece was bounded by the room beside its own road and not along it.**
  `city/verge.js` sets a log stack, a roadside barn or a silo back from its own carriageway by a
  distance bounded by `maxBack` - the account there is of a barn whose far wall ended up in the road
  on the other side of the chunk - but the position ALONG the road was a bare point test. A 5.6 m log
  stack offered at along = 36 put 0.7 m of itself over the far kerb, and at 14 lay across the cross
  street's pavement. `tools/footway.mjs` found exactly one, which is how a fault one number wide
  usually presents. The clearance is now the piece's own setback, `EDGE + 6`, asked in both
  directions; 24 joins the along list because without it the window is 16.2 m and a roadbarn is
  13.2 m long, so the biggest set-piece in the countryside could not have stood anywhere.
- **A shopfront's door was a proportion, not a door.** `city/models.js building()` drew the
  ground-floor leaf as `(w - 1)/5 - 0.23`: 0.60 m on the 5.17 m shop the city had, 0.48 m on the
  4.57 m shop the alley now leaves room for - and `tools/doorway.mjs` reads anything under 0.55 m as
  not a person-sized opening, so the shop's only front door stopped being one while `city/inside.js`
  went on walking you in at it. The leaf now never goes under the narrowest this model has ever
  drawn. (The first theory was wrong and is worth recording: sizing the plot's two axes
  independently makes a shop a RECTANGLE for the first time in this game's life, which looked like
  the obvious culprit. It was not - the door was already too narrow at every square size under 5 m -
  but a plot is square again anyway, because every model in the game was built on the quiet
  assumption that it is.)

### The one check left red, and the measurement that says whose it is

`tools/geography.mjs`: *there is a 410 m stretch of ordinary road you can drive without the ground
changing height by more than 0.5 m: -3408,-1986 to -3408,-1576, through Downtown / Freight yards*,
against its 300 m limit.

**The ground there is identical before and after this change.** Walked at 2 m along x = -3408 from
y = -2200 to -1400 in both builds, the longest window the ground stays inside 0.5 m is **452 m in
both, over exactly the same stretch** (-1962 to -1510). It is a waterfront quay: the column at
x = -3456 is Bluewater Bay in both builds, and `city/region.js MACRO.quay` holds the macro landform
at nothing for 104 m from the water plus a 96 m soften, so a road running ALONG a shore is level for
as far as the shore runs. PROGRESS-LOOP already records that as open ("the shore mask's one ramp
length serves two opposite needs": a road running along a shore wants it short, a road running into
the water wants it long).

What moved is the CHECK'S SAMPLE. `geography.mjs` takes `SITES` examples per district class off a
scan of the world, so which roads it walks is decided by where the districts are - and the districts
moved, as they do for any change to the picker. On the stretch it now reports, the district label
went Freight yards -> Downtown for four chunks and the ground did not move at all. This is the entry
AUDIT.md already carries as "A sweep that picks its sites off the world cannot tell you the world
got better", met from the other side: a sweep that picks its sites off the world cannot tell you the
world got worse either.

It is a real 452 m level quay and it wants fixing - in `city/terrain.js`'s shore mask or in
`MACRO.quay`, both of which reach every coast in the world and want the full suite behind them. It
was not touched here because this change was not allowed `terrain.js` and because re-tuning the
foreshore at the end of a session is how a world gets broken quietly.
## Getting away from the police was waiting, not driving (2026-12-31)

Robert: *"also make it harder to get away from the cops, idk what you gotta do but these cops are
just too easy right now"* - a statement about a FEELING, with the means left open. The pace they
drive at and the number of them had each been raised twice already (the two long notes in
`city/pursuit.js`, the one over `caps`/`budget` in `city/traffic.js`) and the complaint survived
both, which is what a missing *behaviour* looks like from the outside. So the first thing built was
an instrument.

### `tools/getaway.mjs` - how hard is a getaway, in seconds

Nothing in `tools/` asked. There were checks that the police drive well (`pursuit.mjs`), that a
manhunt can be won and that the switch decides it (`escape.mjs`, `noescape.mjs`), and that anybody is
dispatched at all (`manhunt.mjs`) - and not one that asked how long the whole thing takes or whether
anyone ever reaches you.

It drives a real getaway in a real browser at a given star level and reports the seconds from the
first sighting to the moment the hunt goes `free`, how many distinct cruisers came within 12 m, the
closest any got, what won it, and how many police were on the street. The autopilot replaces the
player's **hands** and nothing else - it is substituted into the `cmds` `city/main.js` already hands
to `g.step` every tick, so the physics, the police, the hunt, the streaming and the world are the
game's own. It drives junction to junction on the same 48 m lattice the police use for their own
goals, choosing the next one the way a player escaping chooses: away from the nearest cruiser, away
from the centre of a search, no U-turn at speed.

Three things it cost to get right, all of them worth keeping:

- **A driver that only holds a straight line never breaks the line of sight**, so it never starts a
  search and there is no getaway to time. The first cut did exactly that and reported a four-star
  arrest. Cornering is the point.
- **`go()` drops the car with whatever heading it had.** Facing a shopfront, it drove into it in the
  first second - 26 hull gone at 1.1 s, stopped, boxed in, arrested - and that was reported as a
  four-star getaway. It picks a bearing with road down it now, and gets up to speed before the stars
  go up.
- **The total time is the wrong number to bound.** It swung from 24.6 s to 64.7 s on the same build
  at the same star, because it is dominated by how long a mediocre driver takes to break contact. The
  seconds spent in the SEARCH are exact - the escape clock over the rate, with only the 0.18 s
  sighting poll as slack - so the two halves are reported apart and only the search half carries a
  bound.

### What actually made it easy, measured

**1. The search was won by waiting, and nothing else.** `s.left` was `6 + .85*level` and the rate for
being merely unseen was 1.0, so a four-star search was over in 9.4 s and a one-star one in 6.85 -
and the measured getaways came back with style **"lost"**, meaning no cover, no car swap, and still
inside the circle. The three things the HUD celebrates were garnish worth 1.4x to 2.5x on a clock
that ran out on its own.

**2. The circle you are told to leave was smaller than police eyesight.** `34 + 4*level` is 50 m at
four stars; `sees()` reaches 74 m. At every star below ten, "leave the circle" asked LESS than "stay
out of sight", which you had already done to get there.

**3. Breaking the line of sight was free.** The grace between losing sight and the search starting was
a flat **1.45 s at any distance**. A cruiser eight metres off the bumper lost you behind one street
tree. At 48 m/s one corner buys 70 m and a building, and that was the whole of a getaway.

**4. The helicopter was scenery.** From four stars `g.chopper` exists, is drawn in the flat view
(`scene.js`) and the 3D one (`third.js`) and is sent over the network (`net.js`) - and for a solo
player its only gameplay code path was unreachable. `traffic.js chase()` returns early for the
`search` and `free` phases, so during a search nothing consulted it at all; during a chase
`if(solo&&hunt.phase==='chase')` takes the branch before it. And during a search its own target was
`search?this.hunt:p` - **the stale block you were last seen on**, not you. The picture was a police
helicopter hovering over the wrong street while the player waited out a clock a hundred metres away.

**5. Nobody closed on you below five stars.** `pressureLine()` is the only code in the game that puts
a cruiser on your rear quarter, and it began at `g.level<5`. At one to four stars the police followed
you, at whatever speed, and never once tried to do anything about it.

And one thing that looked like a cause and measured as not one: the **patrol gap**, a free six-second
hole in reinforcements every 25-38 s, handed out precisely when the pursuit is going your way
(`pressure<.48 && p.v>13`). It gates `spawn`, and at two stars and up the street is already AT its
cap - 6 to 13 cruisers in every measured run - so the gap mostly has nothing to hold back. It is a
lever at one star and nowhere else. Left alone.

### What changed

| | was | is |
|---|---|---|
| how long they look for you | `6 + .85*level` | `11 + 2.1*level` |
| the search circle | `34 + 4*level` (50 m at 4 stars, inside 74 m of eyesight) | `68 + 9*level` (104 m at 4 stars, clear of it at every star) |
| hiding in a garage or tunnel | 1.85 | **2.3** |
| driving clear of the circle | 1.4 | **1.25** |
| unseen in the open, same block | 1.0 | **.55** |
| swapping cars | +.65 | **+.9** |
| grace after losing sight | 1.45 s at any distance | `graceOf(gap, level)`: 1.45 s past 52 m, up to 3.2 s on your bumper, scaled by `HOLD_BY_STAR`, and `gap` is the LIVE distance to the officer who actually saw you |
| the helicopter | drawn, read by nothing a solo player can reach | re-centres the search on what it last radioed while overhead and you are uncovered; flies at 57 m/s; cover defeats it; says so on the radio and on the HUD |
| somebody closes on you | 5 stars | **3 stars** (`PRESSURE_FROM`) - the two-car "Cover" version stays at six |

The ordering is the point, and it is the opposite of what it was: **deliberate play is now the fast
way out and waiting is the slow one.** At four stars a garage takes 8.4 s, a car swap 6.1, driving
clear of the circle 15.5, and parking out of sight on the block they are combing 35.3. Every one of
them still wins, at every star - a manhunt with no way out is a timer, not a chase - and
`tools/escape.mjs` asserts that for all ten.

### Three cuts of the grace, and what each measurement said

The grace is the part that took three goes, and every correction came from the instrument rather than
from thinking about it harder. All three were "make breaking the line of sight cost something"; the
difference between them is what *gap* means.

1. **The nearest cruiser of any kind, 4.8 s at the near end.** Fails on its own terms: police spawn
   AHEAD of the player as well as behind, so with a dozen on the street somebody is always inside
   52 m, and a car that had never seen the player was extending a sighting made by a car that was two
   streets away and gone. **Measured: the standard driver could not break contact at ONE STAR in
   120 s, with a cruiser inside 12 m for 75 of them.** That is a leash, not a difficulty.
2. **The officer who actually saw you, frozen at the moment of the sighting.** Fairer and still
   unbeatable with company: once a cruiser on your bumper had you, nothing you did afterwards
   mattered for the next five seconds. **Measured: 0 getaways in 3 at one star, against 2 in 3 on
   pristine main.**
3. **The officer who actually saw you, measured LIVE, with the near end at 3.2 s.** The play is the
   one the chase should always have been about - break the line of sight AND keep going - and the hold
   falls away with the car that had you. A wrecked or culled officer holds nothing. 3.2 s is two
   corners: at 48 m/s one corner buys about a second and a half, which is what the old flat fuse was
   worth, and which is why a getaway used to be one corner. **Measured: 2 getaways in 3 at one star,
   the quickest search 10.5 s against the bar of 9.**

`HOLD_BY_STAR` came out of the first of those too: with the full hold at every star the bottom of the
ladder was not the level you can get out of. It is the same shape as `caps`, `budget` and
`PURSUIT_PACE` - the low stars get a share, the top half gets all of it. One star adds 0.96 s of hold,
ten stars 1.75.

### Before and after, measured

The same getaway on both trees - seed 413, the second start point, identical down to the second of
hull damage (35.0 at 43.2 s on both):

| one star, the search that won it | before | after |
|---|---|---|
| won by driving clear of the circle | **4.9 s** and **5.4 s** | **10.5 s** and **11.6 s** |
| won by sitting unseen in the open | **7.7 s** (twice) | **27.6 s** |
| and the whole getaway, the same run | 51.1 s | 72.5 s |

Every one of those is the arithmetic to a tenth - the clock over the rate, with only the 0.18 s
sighting poll as slack - so they repeat: 6.85/1.4 against 13.1/1.25, and 6.85/1.0 against 13.1/.55.
A garage at one star is 13.1/2.3 = **5.7 s**, so a player who actually plays now gets out FASTER than
the old build's do-nothing 6.85 s. That is the whole shape of the change in one comparison.

The thing a person feels is the other end of it: on pristine main the instrument recorded a complete
one-star getaway **won in 7.3 s with the nearest cruiser 72 m away**, and the same check run against
this tree fails on main with *"the police gave up looking after 4.9 s of searching"*.

At two stars the pursuit stops being a parade: the standard driver, which was arrested in all three
runs on pristine main, now survives 120 s without ever breaking contact, with **13 cruisers inside
12 m**, 86 s of the run with one of them inside 12 m, and four barriers met.

### The cost, counted

**No new police cars.** `caps`, `budget` and `costs` are untouched and the peak on the street is what
it was (4 to 13, at or near the cap, on both trees). Four of the five changes are arithmetic on
numbers that were already being read every tick. The fifth, `PRESSURE_FROM` at three, runs
`pressureLine` for two more star levels: per qualifying cruiser per DECISION (`a.react`, 7-15 a
second, not per frame) that is one `world.clear` over a short segment and one `surface` call, and
only for a unit inside 42 m with the player over 9 m/s. `chase()` already spends four or five
`world.clear` calls per decision on its junction search, so this is a fraction of what the chase
planner costs, in the same loop, with no new bodies to simulate or draw. The helicopter was already
being stepped and drawn; it now does arithmetic instead of nothing.

### What holds it

- `tools/getaway.mjs` - the instrument. Three bounds, across TWO star levels, because the two halves
  of the question cannot be asked at the same star. At ONE star: contact must be breakable at all,
  and the longest the police would then have kept looking - the escape clock over the rate the
  player is earning, read out of the running game - must be at least 9 s. At THREE stars: at least
  one cruiser must get within 12 m (one star has four cars on the street and a getaway that goes
  well never sees one closer than 50 m, so asking for contact there fails on a healthy game).
  Mutation-tested by running the same file against pristine main, where it fails with *"at 1 stars
  the longest the police would have kept looking, at the rate the player was earning, was 6.8 s. The
  bar is 9 s"*. On this tree it reports *"contact is broken in 4 of 4 getaways and the police would
  then keep looking for up to 23.8 s, the quickest completed one taking 11.6 s out of a 20 s
  getaway; at 3 stars 7 cruisers reach 12 m of the player, closest 2.1 m"*.

  It does NOT bound "a getaway was won", though it reports it. That bound was written first and it
  flaked: whether this deliberately mediocre driver survives an arrest is a coin toss it lost about
  half the time, and two honest batches in a row came back red for a reason that was about the
  driver. Winnability is held in `tools/escape.mjs` instead, driven through `updateHunt`, where every
  route out can be asserted at all ten stars exactly. **A bound on a number that needs luck is not a
  stricter check, it is a check that teaches the next person to ignore it.**
- `tools/escape.mjs` - the arithmetic and the behaviour, driven through `updateHunt`: the grace falls
  off with distance and climbs with the stars, the circle clears eyesight at all ten, the three ways
  out are ordered AND spaced (an order with no gap in it is a clock that runs out however you play -
  the old four were in the same order), and the helicopter spots, is defeated by a roof, and can be
  left behind. Five mutations tried, five red.
- `tools/pursuit.mjs` - `PRESSURE_FROM <= 3`, and driven: a cruiser eleven metres off the rear
  quarter closes at three stars and does not at two. Putting it back to five fails it.
- `tools/noescape.mjs` - stopped holding its own copy of the escape clock. It had `34 + g.level * 4`
  and `6 + g.level * .85` written out, which is `city/escape.js`'s own arithmetic in a second place,
  so the day the clock was re-tuned it went red about a game that was working. It reads
  `searchPlan()` and `OPEN_RATE` now.
- `tools/escape.mjs` stopped counting fiftieths of a second. Every wait in it was a tick count
  hand-computed from the old clock; they are `until(condition, seconds)` now, so the file asserts
  that the phase turns over rather than when somebody once worked out that it would.

### What is Robert's to decide, not mine

- **`city/tune.js` is held by another agent tonight**, so none of these numbers became a slider, which
  is what AGENTS.md asks for ("every number a player might want to feel is a slider"). They are all
  exported from the files they live in - `SEARCH_BASE`, `SEARCH_STEP`, `RING_BASE`, `RING_STEP`,
  `HIDE_RATE`, `OUT_RATE`, `OPEN_RATE`, `SWAP_RATE`, `HOLD_NEAR`, `HOLD_FAR`, `HOLD_RANGE`,
  `HOLD_BY_STAR`, `CHOPPER_EYE`, `CHOPPER_SPEED` in `city/escape.js`, `PRESSURE_FROM` in
  `city/pursuit.js` - so wiring any of them to a dial is one line each once that file is free. The
  two worth a dial first are how long they search for and how long a close cruiser holds you, because
  those are the two a person would want to feel out by hand.
- **The patrol gap** (`city/game.js`: six free seconds of no reinforcements every 25-38 s, announced
  on the radio, handed out when `pressure < .48` and you are moving) measured as not a cause and was
  left alone - at two stars and up the street is already at its cap so the gap holds nothing back.
  It is a lever at one star. Whether a breather that arrives when the chase is going YOUR way is the
  rhythm he wants is a design question, not a measurement.
## The lag was at the start, on every machine, and it is a loading screen now (2026-12-31)

Robert: *"Also ensure it still runs at a smooth 60fps at all times. Right now I'm experiencing some
game lag especially at the start. It's okay if we need to add a loading screen before the game starts
or smthn but we can't have the user lagging."*

### The first thing measured was the thing he actually said

Every phone measurement in PERFORMANCE.md before tonight was taken with the car PARKED, and parked is
not the game he was playing. Parked at Downtown under a 6x CPU throttle reads 32.5 frames a second;
**driving away from the start reads 12.0.** Then the same twenty seconds at five CPU speeds, with the
throttle applied before Play so the click itself is slow:

| slowed | median fps, first 10 s | worst frame | frames over 100 ms in 20 s |
|---|---|---|---|
| 1x | 59.9 | **117 ms** | **1** |
| 2x | 59.9 | **233 ms** | **1** |
| 3x | 59.9 | 350 ms | 3 |
| 4x | 30.0 | 333 ms | 5 |
| 6x | 12.0 | 517 ms | 63 |

**At full speed on this Mac the game drives at a flat 59.9 fps for twenty seconds with exactly one
frame over 100 ms, and it is in second zero.** The hitch he reported is in the first frame, on every
machine, and it grows in proportion to how slow the machine is. A parked measurement could never have
found it, and neither could a frame rate quoted as an average.

### What that frame was doing, and what it does now

Play used to hand the first frame a district with no chunk meshes in it: that one frame built every
mesh inside the view's reach, built the distant relief, constructed the street-life batch and compiled
the shaders - and then the frame clock handed the simulation the quarter of a second it had just
spent, which is thirty steps of physics, in the same frame.

`city/main.js warmUp()` now holds the loading screen that was already in `index.html` and calls **the
game's ordinary frame** with the clock stopped - `last` is set to `now`, so the frame's own `diff` is
zero, no step runs and no game time passes - until `third.unbuilt()` says the band this view builds is
complete. The real drawing path, doing the real work, with nobody looking. It is bounded three ways
(the count, a frame cap, a wall clock), because a loading screen that never lifts is worse than a
stutter.

Counted on a phone viewport: **0 meshes built before the first displayed frame became 5, the meshes
standing at handover went 10 to 15, and the builds left for the first three seconds of driving went 20
to 15.** The hold goes from 0.1-0.4 s to 0.4-0.7 s at full speed and to 1.4-2.0 s under a 6x throttle.

Paired and interleaved against the old tree, one browser at a time: at full speed both halves are
59.9 fps with no frame over 100 ms either way, so all the change does there is replace a 117 ms
stutter with a third of a second more spinner. **Under a 6x throttle the worst frame goes from a
median of 483 ms to 283 ms, three of four pairs the same way, with the two biggest frames of the whole
experiment (483 and 517 ms) both on the old build** - while the median frame rate does not move at all
and is reported as CANNOT TELL.

### And the arithmetic for 60, because it is not reachable at 6x by anything in the drawing files

Twenty seconds of driving at 6x with every big piece wrapped and summed per second of wall clock:
**`g.step` 648 ms, the whole of `third.drive` 231 ms, everything else about 120.** The simulation is
**65% of the clock**, it runs at a fixed 120 steps a second whatever the frame rate, and at 5.78 ms a
step that is 694 ms of every second before a pixel is drawn. Sixty frames would have to fit in the
remaining 5.1 ms each, and three.js's own `render` alone measured 6.3 ms a frame. **Delete every line
of drawing code in this repository and 60 fps is still out of reach at 6x.**

The curve says that is the wrong question, though: at 1x, 2x and 3x this build already holds a flat
59.9 fps with the start fixed. The speed where 60 stops being reachable is between 3x and 4x of this
Mac's single core, and the four options past that - a 60 Hz phone simulation, a cheaper `ground()`,
fewer bodies stepped out of sight, and spreading the relief's recentring over frames - are costed one
by one in PERFORMANCE.md, "The lag is at the START". Three of the four are in files this agent did not
own. None of them is taken without Robert saying so.

### The distant relief: identical to the last bit, and not a frame saving

`third.far()` keeps the ground's kind, its colour before the light and its cover depth beside the
heights it already kept, works the SHADING out every time (that one reads neighbours through a clamp,
so a point on the old grid's border was lit against a copy of itself), and shares one index buffer
built once for the life of the page instead of 38,400 array pushes and a fresh upload per rebuild.

**It is worth 20.1 ms to 18.5 ms on a shifted rebuild and the ranges overlap completely - CANNOT
TELL**, and it is written up that way. What the work did buy is the check: a shifted rebuild and a
cold one at the same place are now compared bit for bit, over all 19,683 positions and 19,683 colour
components, and the HEIGHT reuse that was already there - worth a genuine 6x - has something holding
it for the first time. The relief was also dumped from both trees and hashed: identical cold, shifted,
and cold again at the shifted place. The first attempt was not, and the reason is in `far()`'s
comment: a `Float32Array` for the pre-shading colour rounds twice where the original rounded once.

### What holds the line

`tools/framebudget.mjs`, a check rather than a tool. Counts and ratios only, never a frame rate, for
the reason at the top of PERFORMANCE.md **and** for a new one measured tonight: at a 6x throttle on a
Mac at load 20-32 the same build read 3.7, 6.7, 4.3 and 29.9 frames a second in four runs of one
configuration. It asserts the game hands over built, that a relief rebuild which followed the car is a
fraction of a cold one and identical to it, and that the drawing half of a frame is inside a budget
expressed in units of a fixed arithmetic loop timed in the same page. All four mutations tested red by
name - including one that found the ceiling had been guessed too loose to fail (AUDIT.md, "The ceiling
passed the mutation, so the ceiling was wrong").

**And the loading screen had the HUD floating on top of it.** `#load` has been in the markup since the
beginning and had no `z-index`, because until now it only ever covered a page with nothing on it. The
HUD does have one - the button row is 5, the invisible steering halves 1, the on-foot layer 4, the
wasted banner 30 - so the first photograph of the warm-up, taken at a phone viewport with the frame
loop held so the screen could not outlive the shot, had the map, camera and pause buttons, the In/Out
prompt and the steering hint all sitting on the spinner, and the spinner and its caption pushed to
opposite ends of the screen by a two-row grid stretching to full height. `z-index:40` and
`align-content:center`. **The only reason it was found is that somebody looked at it**, which is why
AGENTS.md's "done" has that step in it: every number in this entry was green while the screen looked
broken.

---

# 2026-12-31 - Two of the sweep's reds: an airfield that excavated a mountain, and a check that was a coin toss

A sweep of all 252 checks over tonight's four merges found five red, two of them dated as regressions
between `e824006` and `3006bce` ("A car fits between the shops, and the country comes in one piece").
Both were confirmed by running them at both commits before anything was touched, and **both handed-over
diagnoses turned out to be wrong**, in opposite directions: one blamed the wrong object entirely, the
other blamed the world when the fault was in the check.

### cloudcap: a 79% road, and it was not the footpath

The regression was described as "a 79% footpath - the fern trail now crosses ground it cannot follow",
with the reading that the trail was laid where it always was but the zone under it had moved. The
trail had not moved and nothing about it had changed - its five numbers are byte-identical at both
commits. `cloudcap`'s `maxGrade` assertion is not about the trail at all; it walks the **serpentine
road** up a mountain's east flank, and that road is routed, not drawn hopefully in a straight line:
`mountain.js climb()` surveys it to 15% a metre and, measured point by point, still delivered exactly
that.

What had changed was underneath it. The zone re-lay put an **Airport** in the three chunk rows north of
seed 32's mountain. An airfield's basin reaches 60 m past its own area by design - its rim is meant to
be a hillside in the district next door - and on this seed the district next door was a mountain, so
the bowl cut **11.42 m** out of a road benched 17 to 42 m up the flank. One seed of 32, many points
along it, worst 0.786 against a 0.22 ceiling.

The fix is a second gate on the basin, `FIELD.firm`, exactly parallel to the `lay` gate that already
stops it running into water: **a playa's basin is a landform, and one landform does not excavate
another.** It is keyed on `lift`, the landform standing at the point, which is the same number
`formedAt` already hands the still-water hold and is zero over nearly all of the world. `maxGrade` came
back to `0.1862288144545204` - the pre-regression value to the last bit. The pavement is deliberately
not gated: a runway stays level whatever is beside it.

This is the third earthwork caught treating geography as ground to be moved, and the second escape by
this particular bowl. Written up in AUDIT.md with the question to ask if a fourth turns up.

### chimney: the hearths were fine, the check was a one-in-twenty-one coin toss

20% of houses with a fire lit, against a bound of "more than a fifth" - failing by nothing, since 0.2
is not greater than 0.2. The suggested cause was that `Orchards` now spread across the countryside and
had brought houses that never light a fire, diluting the rate.

There were no Orchard houses in the sweep. Zone by zone, `Breakwater` (102 houses, 14% lit) and
`Garden Hills` were identical at both commits; the whole difference was `Old town` going from 138
houses to 116. And the rate itself had not moved at all: **25.54% over 2,122 dwellings on six seeds**
against a designed 25%, z = +0.58.

The fault was the check's sample. A quarter measured over 220 houses has a standard deviation of 2.9
points, so a 20% floor sits 1.7 sd below the mean and the exact binomial says such a sweep reads 20.0%
or less **once in every 21 worlds** with a perfect hash. `3006bce` moved Old town's houses a metre or
two, every one re-rolled its own fire (the hash is of the rounded position), and the dice landed.

**The bound was not moved.** A fifth to a half is the right statement about a village; it now has
~1,300 dwellings over four seeds behind it, 1 sd = 1.2 points, the floor 4.2 sd down - a false red once
in 70,000 worlds rather than once in 21, for about six seconds. Cabins are counted, because
`happenings.js` lights everything somebody lives in and a snow village is exactly the village the
assertion is about.

Mutation-testing it corrected two things the file believed: removing `mix()`'s final xor-shift does not
break it (the `n ^ n>>>13` before the multiply already carries the high bits down), and the
hand-rolled multiply-only hash reads 24.70% on the real houses - so this assertion was never the guard
against that hash it implied it was. The line-and-grid block at the end of the file is that guard. This
assertion is about the rate, and is now mutation-tested on the rate: one in eight reads 11.5% at 11.4
sd, one in two reads 51.0% at 22.0 sd.

### Both bare asserts now say where

`cloudcap`'s `assert(maxGrade<.22)` and `assert(clearance>3)` had no messages, so the first red said
only "The expression evaluated to a falsy value" and it took a bisect plus an instrumented height field
to learn that the number was 0.786, on one seed of 32, on the north flank of a mountain. Both now name
the seed, both coordinates, both heights, the run between them and the zone, and `maxGrade`'s message
says the thing that would have saved the session: the bench is surveyed to 15% by construction and
cannot produce such a number, so compare `mtnHeight(...)` against `ground(...)` and look at the
earthworks that go on after it. Mutation-tested: with the gate removed it prints
*"the serpentine mountain road climbs 78.6% of grade on seed 32, between (356.9,386.1) at 40.86 m and
(356.4,384.2) at 42.41 m - 1.56 m over 1.98 m of road, in a Mountain chunk."*

### What the bisect says about the rest of the sweep

Every red dated to tonight - the two above plus `footslope`, `heights`, `gradient`, `lanes`,
`groundworks`, `economy`, `faunanan` and `roadgrade` - was run here at `aed9381` and at `3006bce`, and
every one of them is green at the first and red at the second. **They all come from that one commit**,
which did two separable things: it re-laid the zones and it widened the roads. They are not therefore
one fault, and `footslope` reporting a speed in m/s rather than a gradient is the first sign of that.

**And there is an eleventh that the sweep did not report: `geography`.** It is green at `aed9381`, red
at `3006bce`, and red at `main` with and without the fix above, failing identically every time - *"a
410 m stretch of ordinary road you can drive without the ground changing height by more than 0.5 m:
-3408,-1986 to -3408,-1576 on seed 413, through Downtown / Freight yards"*.

That failure is worth putting next to the others, because it points the same way twice. `geography`
says a Downtown road is now **too flat** for 410 m and `gradient` says no signalled junction has a
steep enough approach left to test, while `heights` says a street across a Heights hill climbs
**67.45%**. Three checks are not disagreeing about one world; they are reporting that the zone re-lay
has sorted the districts onto different ground. `hillOf` in `terrain.js` already carries the warning
this would trip - *"every one of these domes now stands on a slope by construction, and the two
gradients add"* - which makes "the re-lay changed which blocks `suit` picks for The Heights and for
Downtown, so the domes landed on steeper land and the flat districts on flatter" the first hypothesis
to test for that group. **It is a hypothesis and it has not been tested here**; it is written down so
whoever takes those checks starts from a lead rather than from the top.

---

# 2026-12-31 - The terrain four: two checks fixed, two measured down to a decision

`geography`, `roadgrade`, `heights` and `gradient`, all four green at `aed9381` and red at `3006bce`.
**Not one of them turned out to be the world getting worse.** Two were checks measuring something
other than their own subject and are fixed here; two are real, older than tonight, and are written up
with the arithmetic that makes them decidable. **No file under `city/` is changed by this work**, so
the world is bit-identical and nothing else can have moved.

### heights - two thirds of its samples were not on a hill

It reported a 67.45% street "across a Heights hill" at a point **138.9 m from the dome, at 1.93 times
its radius, in an Open ocean chunk, where the dome lifts the ground 0.000 m**. Its sweep lines are laid
on the 48 m lattice and run `ceil(ry/B)` chunks either side, so a 72 m dome was swept out to 120 m, and
11,919 of its 18,350 pairs had a sample off the dome.

Worse than the number was the message, which explained the fault as the dome's gradient adding to the
land's - true of a Heights dome, false of that point. Pairs are now measured only where **both** samples
stand inside the dome's own support, which leaves 6,431 of them and a worst step of **51.70%** against
the 58% bound. Mutation-tested two ways: `hillOf`'s rule removed takes part 1 red as its comment
promises, and a taller dome takes the *restricted* part 2 red at 81.42% - naming, now, the radius on
the dome and the metres it lifts.

The 67.4% step is real, reads the same at `e824006`, and is one of **833 road steps past `TERRAIN.scarp`
in a 121 x 121 chunk sweep of seed 413**. That population belongs to `roadgrade`. One dome's streets
belong here.

### gradient - a radius is a place, and this is the third time

No signalled junction within ±14 chunks had a 10%-30% descent. The file's own comment records the
second time, in the same words. Measured outward: ±14 has 27 junctions and a steepest descent of
-8.72%; ±28 has 104 and eleven usable ones at up to -34.75%. The world has not lost its hills - `suit`
put Downtown on the valley floors, which is what it is for, and the hillside junctions moved out.

It was already on a knife edge: run the new growing sweep against the `e824006` tree and it stops at
ring 14 with a -12.5% descent, from **1 usable approach out of 164**. An assertion resting on a single
qualifying site was passing by luck, and nothing printed said so. The count is printed now.

And the restriction is not tuned to tonight's world - the new `heights` run against `e824006` reports
**47.12% at -1336,384**, which is the old check's own reading there, to the digit. It removes only the
samples that were never its business.

So the sweep **grows until the world answers it** and prints the ring it needed. When the districts
move again this logs a bigger ring instead of going red. It now drives a **-26%** approach where the
prose describes about -14%. Mutation-tested by pinning it back to ±14: it fails with the measurement
the old message asked for and could not produce.

### geography - the quay exemption is a blanket, and now that is a number

A previous agent had this right: a real 410 m waterfront quay, ground bit-identical, visible only
because the labels moved. Their third option was the one the check invites - a `FLAT_BY_DESIGN` entry
for a quay. **Measured, that option is dead:** `reach <= MACRO.quay` covers **60.36%** of road samples,
and the tightest variant that still covers the failing stretch covers about a tenth - the same class as
the mask bug of record, which had 72% of shore road inside a 150 m level window. An exemption over a
tenth of the street network would hide that bug's return for ever.

The structural cause is new here and worth having: `reach` is **6 m for the whole 500 m**, because the
road runs along a bay column and a bay column is a dead-straight stripe the length of the map. A
straight channel gives a constant distance field, a constant mask, and a street that cannot rise.
Robert's, with all three options now costed.

### roadgrade - the 45 are real, and they are twelve per cent more airfield

The bar was re-taken this morning from a tree where "the sweep was run once", and the same file says
the total moves by a few dozen between runs. That reads like noise and **it is not: three runs of the
same tree gave 2,388, 2,388, 2,388.**

A dump of every over-ceiling sample at each end, diffed: **1,065 appeared, 1,030 disappeared**, net 35,
dominated by Airport at +186. And the airfields are not worse - the share sited on ground whose relief
exceeds `FIELD.cap` went **26% to 28%**, median relief 11.4 m to 11.5 m. There are simply **115
airfield blocks where there were 103**. A quarter of all airfields have always stood on ground they
cannot flatten; profiled on seed 4242 the field holds 4.5 m while the land climbs to 15.3 and releases
over 14 m, 140.8% between two samples - a level plane against a 32% hillside, which no fade length
fixes.

Re-taking the bar would record a composition change. Fixing the siting is what brings the number down,
and that is a world change with its own audit. `RG_DUMP=<path>` is left in `roadgrade.mjs` so the next
person gets that diff in two runs instead of an afternoon.
# 2026-12-31 - Five of the sweep's reds, four of them in the checks and one tower in every world

The night's sweep dated eleven regressions to `3006bce` ("A car fits between the shops, and the
country comes in one piece"). Five of them were mine: `footslope`, `lanes`, `groundworks`, `economy`
and `faunanan`. Confirmed first, by running each at `aed9381` and at `3006bce` before touching
anything: green at the first, red at the second, every one.

**They were five different faults, and four of them were in the checks.** What they share is not a
cause but a trigger: the commit re-laid the world's zones, and a zone re-lay re-rolls every sample a
check picks off the world - which chunks it walks, which items it builds, which spots it calls level,
which animal instance it meets first, how many dividers fall inside its window. Four of these five
were picking their sample that way.

**And the brief I was handed had the commit wrong in a way worth recording.** It said `3006bce`
touched `physics.js (+112)`, `dynamics.js (+86)`, `curb.js (+83)` and `finish.js (+74)` as well as
`world.js (+255)`. It did not. `3006bce` is one commit directly after `aed9381` and it touched four
source files: `city/world.js` (+255), `city/distance.js`, `city/models.js` and `city/verge.js`. Those
other four were `ea3f992`, two commits earlier, and the road widths were `a81fcd5`, thirty-odd commits
back. `git show --stat` is two seconds and it ruled out half the hypotheses in the brief, including
the one about road widths that `lanes` looked like it was about.

## groundworks: a real bug, in every world, that the re-lay only let the check SEE

`civic.js groundworks()` lays a ring round the outside of a building's footprint - four stepped walls
following the ground, a coping, quoins at the corners. An observation tower is 5 x 5 m with its four
legs at **+-1.41**, so the nearest masonry stood 88 cm from the nearest leg. A low walled square in the
open with a mast inside it, touching at no point, drawn under every tower in the game.

It was not new. Measured at both commits: **14 of 14 towers adrift at `aed9381`, 43 of 43 at
`3006bce`.** What changed is that section 5 of the check samples 250 items **in sweep order**, and
sweep order is decided by where the world puts things - 0 towers in that sample before the re-lay, 8
after. The eight it then found were handed over as a regression in a commit that never opened
`civic.js`.

Asked of one example of **every type** instead, five types come adrift, at both commits: `tower`,
`atctower`, `fishStand`, `cupcake` and `lock`. The check could see none of them.

The file already held the right rule and had gated it on the wrong quantity. *"A SMALL FOOTPRINT GETS
A SOLID PAD, NOT A RING OF WALLS... a market stall is a table on four legs standing well inside its own
box, so a ring under it touches nothing"* - gated on `o.w*o.l < 16`, which is a **proxy for the real
property** and one a 25 m2 tower walks straight past. The property is "is there anything at the edge
for the ring to hold up", and `civic.js` cannot ask it: `models.js` imports `civic.js`, so this file
cannot build a model.

**So the ring stops needing to know. A foundation is a raft with a ring on it**, the way a real one
is: one course across the whole footprint at the top of the works, just under the underside of
whatever is standing there. Under a building it is buried by the building's own plinth and nobody
will ever see it. Under a tower it is the pad the legs are bolted to. Either way the works are one
solid piece with anything that comes down ANYWHERE inside the footprint, for every model in the game
and every model added after this, with no list to keep. **1,784 boxes over a 1,593-chunk sweep - 1.1
a chunk, 3.0% of the groundworks boxes** (only the ring branch takes one; the small-footprint pads and
the rock pedestals already fill their own footprint). `tools/boxbudget.mjs` reads 468,307 either way,
and that is NOT evidence: it counts `prop()` and placement and has never seen a groundworks box, which
is the first thing `tools/groundworks.mjs` says about itself.

| | before | after |
|---|---|---|
| types whose foundation comes adrift (one example of each) | **5 of 62** | 0 |
| tower positions adrift in a 27 x 59 chunk sweep | 43 of 43 | 0 |
| groundworks boxes in that sweep | 55,820 | 59,915 |
| types the connectivity section examined at all | whichever of 250 positions the world offered | **all 62** |

Mutation-tested: with the raft taken out the check names 12, `lock`, `fishStand`, `cupcake` and
`atctower` among them - all four of which the old 250-position sample had never built.

## footslope: the instrument was reading twenty metres of other ground

The red said *"a level street now runs at 12.63 m/s - the gradient model has leaked onto flat
ground"*. It had not leaked anywhere.

`runFor()` let the body run free for 1.4 s and averaged `hypot(vx,vy)` over the back half. Two faults,
pulling opposite ways:

- **`hypot(vx,vy)` is not a speed.** It is the velocity the integrator holds, and the collision pass
  that steps a body round a wall runs after it. At (200,250) - a level city street - the body
  travelled **2.08 m in 1.4 s**, which is 1.5 m/s, and this reported **15.40**.
- **1.4 s at 15 m/s is twenty metres.** Four of the six "level streets" read a MEAN GRADIENT of 0.31
  to 0.35 over the stretch they were measured on, against the 0.013 of the point that had been
  picked. One of them ended on grass.

And the red itself was the sample moving. One spot's own gradient crossed the 0.015 line
(**0.0142 -> 0.0191**), so a 16.13 left the six and an 11.56 came in; the mean went 13.31 -> 12.63 and
the bar it is compared against - the mean of 28 more world-picked samples - went up. **The ground at
every spot the two builds agreed on was bit-identical.**

So the body is **pinned**: put back on its own spot after every frame. The hill it is charged for is
then the hill at that spot, the collision pass has nothing to step round, and what comes out is the
pace the game applies rather than an obstacle course.

| seed 413, 28 hillsides of 18% or more | free-running | pinned |
|---|---|---|
| straight up the fall line | 9.20 m/s | **6.08** |
| along the contour | 13.61 | **14.74** |
| straight down | 12.45 | **9.35** |
| up as a share of the contour (bound: under 82%) | 68% | **41%** |
| down over up (bound: over 1.1) | 1.35 | **1.54** |

Both bounds are the ones the check already had. The level-street claim is now asked of **every** level
street in the square in all four directions - 27 spots, 108 runs, not six averaged - and says two
exact things: the hill the body reads there is the hill that is there (worst disagreement 0.0059), and
the speed it settles at is its own top speed times the pace the curve gives for that hill (worst gap
well inside 2%). The worst a level street costs is **3.0% of a walk**, which is `slopePace(.015)` -
the curve's own answer for the steepest ground this sample calls level, so the floor is derived and
not a tolerance.

Mutation-tested four ways, each red by the right assertion: `slopePace` always 1; the body reading a
gradient 0.1 bigger than the ground's; a 0.9 factor slipped in between `slopePace` and the body; and
`grade()` taking the absolute value so a hillside taxes every direction equally.

## lanes: a count of the world, pinned inside a check

`assert(planted>40)`. 40 is not a property of `city/curb.js`; it is how many divided chunk edges
happen to fall inside a 32 x 32 window of seed 413. The re-lay moved which chunks carry a median, the
count went 45 -> 40, and the check went red by one. **Every painted divider was planted at both
commits and on five seeds**: 45/45 and 40/40 at +-16, 376/376 and 372/372 at +-32, 557/557 across
seeds 413, 32, 7, 1234 and 99. `planted>40` would have failed on seed 32 - 24 edges at +-16 - on every
build this repository has ever had.

**The first replacement could not fail, and only mutation-testing said so.** "Every painted divider is
planted" is true by construction: `planting()` returns the edges it could not fill and `curb.js` takes
those straight off the painted mask. Refusing to plant Old town altogether left the check green.

What is about the planter is the share of the dividers **the road layout asked for** that it fills, so
`curb.js` now records the rest as `b.medianDropped` - until now nothing anywhere could tell that a
divider had been asked for and abandoned. Measured over five seeds: **254 of 270 filled, 5.9%
abandoned, worst single seed 11.1%.** The bound is 15%, from both ends: 2.5x the healthy figure, and
the Old-town mutation reads **28.1%** and names the zone in its message (*"Old town 0/66"*). On seed 413
alone that mutation reads 20.5% against 9.1% healthy and no bound separates them, which is what the
five seeds are for.

## economy: one stall, one chunk, one seed, and a window too small for the line it counted

*"the queue at KIT'S GRILL in 1,-4 is 3 at 21:00 and 0 at 22:00"*, against `queue(end-1)>3`. `curb.js`
sets out six places at that hour and `free()` thins them to whatever the pavement has room for, so one
counter reads 3, 4 or 5. The re-lay moved Old town's shops a metre or two, the first counter the sweep
met went from MILO'S GRILL at 4 to KIT'S GRILL at 3, and 3 is not greater than 3. This is the second
time this assertion has been pinned to one place; the first was `EL SOL` by name, in a chunk that
became a construction site.

**And the window it counted in was a number written down as its answer.** +-5 m in x, against a queue
whose sixth place stands at `QUEUE_FIRST + 5*QUEUE_PITCH + QUEUE_SWAY` = **5.24 m**. The last person in
the line was outside the box counting the line, worth half a head a counter (3.42 against 3.92).
`curb.js` exports `queueReach(hour)` now and the check asks it.

It is **53 counters across the old town of five seeds**, each asked of its own closing hour: a queue at
every one of them (mean 3.92, smallest 2), nobody left standing at any of them the hour it shuts, and
the attribution asserted rather than assumed - all 53 are the only item in their chunk whose open state
changes between the two hours.

Two measurements tried and thrown away on the way, both of which went red on a healthy build and are
written up in AUDIT.md: attributing the queue to the drop in the whole chunk's head count (it
over-counts, because `crowds()` also drops every shop-less neighbour's group at 22:00), and running the
window at two widths as a self-check (a neighbour standing between the widths breaks it).

## faunanan: the dust was not a limb, and the obvious fix broke 22 painters

*"roadrunner draws only 28 body boxes knocked over against 31 standing - 3 box(es) vanish."* The three
were the bird's **dust plume**, which it correctly stops kicking when it is knocked over. Classified
properly it is 28 standing and 28 knocked, at both commits. The red was which clock the sweep met
first: at `aed9381` both birds happened to be stopped, at `3006bce` one was running.

The check guessed anatomy from wakes **by shape**, and had now been wrong four times doing it - the
coots' group floor, the thickness test itself, the flattened lava lizard, and finally its own premise,
*"nothing draws a surface effect any other way"*, which the dust disproves: three boxes 20, 28 and 36
cm thick that LIFT off the pan as they trail. No thickness test will ever see them.

The painters never had to be guessed at. `city/fauna.js` hands every painter a fourth door, **`scene`** -
the mark the animal leaves on the world rather than a part of it - and `fauna()` fills it in for any
caller that predates it, so nothing else had to change. `fauna-desert.js` draws the dust through it,
with the comment that was already there made true: *"Drawn with scene() and not put(): the dust is not
part of the animal and must not topple with it."*

**And the clean version of that was wrong in the other direction.** "Anatomy is what comes through
`plain`, everything else is a mark" reads beautifully and breaks **22 painters**: the lava lizard, the
strayCat, the seal, the turtle and 18 more draw every standing box with a bare `s.box`, because
`plain` is a seven-argument wrapper and those animals have a heading to pass. The lizard came back with
**0 standing body boxes** and the check measured nothing. The door is reliable one way only - through
`plain` or `put` IS anatomy, through `scene` IS a mark, a bare `s.box` is undeclared - and the
undeclared ones keep falling through to the shape test, which is right about every wake in the game
today and stops being load-bearing one painter at a time.

Mutation-tested both ways: drawing the dust through `plain()` again reddens it at once (*"31 standing
came 31 through plain, 0 through scene"* - the message now says which door the boxes came through), and
dropping the bird's crest when it is down reddens it too.

## What was run

All five are now **green at `aed9381` and green at `3006bce`**, with the source changes copied into both
detached worktrees so the only difference between the trees is the world. None of those five source
files changed between `aed9381` and `main`, so that is a clean comparison. That is the real proof of
this work: they no longer flip when the zones move.

# Three standing reds on the gameplay path: the aim, the aftermath and the job board

Three checks that had been red for a while and belonged to nobody. Two of them failed with *"The
expression evaluated to a falsy value"* and no message at all, which is a check that has told you
nothing and charged you an hour for it. Every bare assertion in both files has a message now - the
place, the numbers, the seed, and what it expected - and the two that were failing say outright what
to look at next.

## airaim: the sight and the shot disagreed by twenty degrees, and the camera was the reason

*"the aim the guns were given is 0.35 rad away from the bearing of the thing the crosshair was
sitting on."* It is the fault `airaim` was written for, back in a new coat, and the coat is the
interesting part: the previous fix was correct and treated a symptom.

`city/main.js aimAt()` inverts `city/scene.js map()` - the 2D painter's camera. **The driving view
has not been painted by that camera since it went 3D.** The orthographic camera `city/third.js
drive()` builds agrees with `map()` on screen X to the last bit and differs on screen Y by exactly
the terrain height under the point: a 3D camera looks at sea level and draws everything at its own
`gnd(x,y)`, while `map()` bakes one ground height - the camera's - into its origin. Seed 413, a plane
at 16 m over a 9.19 m rise: the target drawn at y 326, the inverse solving at y 438. 112 px, 0.34 rad,
ten metres of miss at thirty.

The fix is a rule rather than a sum: **ask the camera that drew the frame.** `third.project()` already
picks its camera from `drewWith[i]` - it had this same trap a fortnight ago. `third.unproject()` sits
beside it and picks by the same line, so a frame drawn with the chase camera is inverted with the
chase camera and the two cannot drift apart. `aimAt()` keeps its own sum for the classic 2D view,
which really is drawn by `map()`.

Flown in the game, not only in the check: a parked helicopter found in the world, boarded, taken up
on W, the pointer put on a traffic car. The crosshair and the car are drawn on the same pixel
(284, 197), the aim handed to the pods is 0.11 rad off the car's true bearing, and the rocket leaves
on that bearing. Before, in the same scene, 0.34.

Mutation-tested three ways: the old 2D inverse (red, 0.34 rad), `unproject()` through the perspective
camera instead of the drawn one (red, 1.64 rad), and solving at sea level instead of the body's
height (red, 0.76 rad).

**And a note on why no check saw it.** `tools/projectview.mjs` compares the two cameras and passes:
it moves a point five metres up and asks whether both move it by the same number of pixels. They do.
The terrain term is identical at both ends and cancels in a difference. A check that only measures
deltas cannot see an offset.

## aftermath: a pedestrian jumped five metres sideways between two frames

`city/aftermath.js footPath()` is called once per figure per frame and what it returns is added to
the position the figure is DRAWN at, so its output has to be continuous. It chose which way round the
wreckage to go by testing the partial step from wherever the walker had got to, so the choice could
flip mid-approach. Seed 413, the fallen signal at (155.26, 85.43) with a car parked at the kerb: the
offset went +0.68 m to **-4.49 m** in one 10 cm step of travel, and later snapped from -0.39 to 0.

Both decisions were right; both were taken at the wrong moment. Which way round is a property of the
obstacle and the line, not of how far along it you are, so the clearance probe runs at full extent,
abreast of the obstacle. The side is settled before the ramp starts and only the ramp varies.

**Can it happen in play?** Yes, and it is the kind a player sees rather than measures:
`city/streets.js person()` applies it to every figure drawn within 12 m of wreckage, and there are
112 traffic signals and 1,290 parked cars in 961 chunks of seed 413 to make the pairing with.

## bigscore: a literal left behind by the road widening, surfacing in a count

25 of 99 fresh starts had a Big Score in them, against a bar of 30. The temptation with a count is to
widen the sample or lower the bar. The same sweep on the tree as it was when this check last passed
reads **38**, so something had changed in the world.

`city/errands.js contacts()` had two literals measured from the road's centre line: **3** for where
your car pulls up and **7.65** for where the contact stands - and 7.65 is also the spot it tests for
being free. Both were written for the 13.2 m carriageway. On the 19.8 m one, the car stops in the
inner lane and the contact waits 2.5 m inside the tarmac, where `city/curb.js` parks the kerb cars.
So "has the contact got somewhere to stand on the pavement" had quietly become "is a car parked on
this patch of road", and it very often is: **202 of 1,272 shops struck off, every one by a `curbCar`,
where the 6.6 m road struck off none.**

Both derived off `TERRAIN` now, both giving back their old number at 6.6 to the centimetre - the
discipline `city/curb.js` already wrote down for the parked cars themselves. 44 of 99 starts, and the
car stops in the kerb lane where "Stop at curb" says it does.

The check asks the world what is under the contact's feet now - `surface(cx,cy)` must read `stone` -
which goes red on the old build naming the person standing in the road, instead of going red three
files away about missing jobs.

## What was run

`parses`, `exports`, `pageerr`, `determinism`, `boxbudget`, `spellbound`, `airaim`, `aftermath`,
`bigscore`, and the checks that read the four files touched: `flightdeck`, `missiles`, `shooting`,
`turbo`, `projectview`, `fourplayer`, `cockpit`, `wrecks`, `economy`, `drawn`, `knockdown`,
`activities`, `reached`, `pedestrians`, `patrol`, `carboom`, `scale`.
---

# Three standing reds about the ground, and the game was right every time

`seethrough`, `throughground` and `groundpaint` had been red for a day. All three are about what
gets drawn on or through the ground. **All three were faults in the checks.** The full account,
with the numbers and the mutations, is in AUDIT.md, "Three standing reds, and all three were in the
checks"; this is what it means for the game.

## The road does not go transparent, and has not since `8d50a37`

Robert's report was *"theres a gltich where the road can become transparent even though youre
driving on it"*, and `seethrough` said it was back. It was not. The check asked for the band's floor
by its old spelling, `uFocus.y-.6`; the floor had become the `seeThroughFloor` slider and the
expression `uFocus.y+uFloor`. The band has been tied to the car the whole time, and at the shipped
1.6 m it starts **1.6 m above** the car rather than 0.6 m below it - further from the road than when
the assertion was written.

Looked at in the game, at the Freight yards crane on seed 413 at 521,-905, Chase camera, two boxes
fading and the ground's own porthole off (`uOccN=2, uOccK=0.90, uCut=0.00`) - so what is on screen
is the box cut alone, which is the cut Robert's report is about. Against the same build with the
band untied from the car:

| | the band at the box's base (the fault) | the band at the car (what ships) |
|---|---|---|
| the road under the car | stippled through to the tarmac, yellow markings and kerb dissolving | solid |
| the parked car on it | a ghost | a solid car |
| the site frame and barriers | dotted away from the ground up | solid |
| the container beside them | almost entirely gone | solid to about 1.6 m, dithered above |
| the crane's jib overhead | dithered | dithered |

The last row is the feature. The rest is the rule in AGENTS.md - *almost nothing goes see-through*,
cars never, street furniture never - and the shipped build keeps it.

**Robert's to decide, not mine:** the `seeThroughFloor` slider runs from -1 to 6 m. At its minimum
the car-side term sits 1.00 m BELOW the car, and the only thing left holding the band off the kerbs,
the bins and your own car is the occluder's own base plus 0.35 m. That is the old behaviour,
reachable from the developer panel. The range was not touched - moving it is his call - but the
check now prints what the slider reaches, every run, so it cannot be forgotten again.

## The gorge at seed 7 rose ten metres, and only a fitted number noticed

`throughground`'s ground-cut ceiling was a single absolute pixel count, 4,000 blocks, fitted to one
build. Seed 7's gorge floor rose from -17.8 m to -7.4 m between `dc1dd5f` and `303c85e` - the same
gorge, the same 26.5 m of relief, lifted bodily - and the honest figure there went from 2,135 to
4,255. The cut is doing exactly what it was asked to: *you can see your own car inside a mountain*,
and there is now ten metres more mountain in the way.

Nothing in the game changed. The check compares the picture with itself, the bound switched off, so
the statement travels with the world instead of being re-fitted after each move. While in there I
found it had also been photographing the HUD over the terrain it was measuring - it hides overlays
by a list of ids, four of six of which match nothing any more, and the panels sit in the corners the
cut reaches. With them genuinely hidden the check's margin at seed 7 went from 7.5% to 27%.

## The bay's channel is fine; the check was looking 2.7 m past the end of it

`groundpaint` could not find the bay waterline on 76 of 470 rows. `chan()` paints the channel over
the road-to-road run, and when the lanes were widened in `a81fcd5` that run shrank from 34.8 m to
28.2 m. The check's scan window was written out in metres and did not move with it. **75 of those 76
rows are predicted by the road width alone** - no browser needed. With the window derived from
`TERRAIN.roadEdge`, 393 of 393 rows read, nothing is painted outside the run, the channel still
wanders 1.50 m with 0.43 m of standard deviation, and it still meets its bridge at exactly
18.00/18.00 m at both ends.

## What was run

Every check below was run by name on this branch and is reported with its result in the hand-back.
Nothing in `city/` was changed by this work - the three fixes are entirely inside `tools/` - so the
game at `303c85e` and the game on this branch are byte-identical.
# 2026-12-31 - Three standing reds: `sealife`, `moorings`, `rail`

Three checks had been red for a while and none of them was from the night's work. All three were about
things meant to sit on a surface that did not. **All three were real world faults, every one of them
bigger than the check that found it, and all three checks were too weak to say so.**

| | the check said | what was really there |
|---|---|---|
| `sealife` | 2 of 570 manta boxes not over water | **five** animals drawing on land, 46+ boxes over five seeds |
| `moorings` | 42 boat corners aground | **212 of 626 hulls** over three seeds, whole zones of them |
| `rail` | the track comes apart into 2 pieces | 6 pieces on the worst chunk; 55 of 348 rail chunks steeper than 20% |

## sealife and moorings were the same fault, and the shape of it is worth naming

**A point is not a rectangle, and the two only ever disagree at the waterline.** Every animal in
`city/fauna-sea.js` and every moored boat in the world asked `surface()` about ONE point and then drew
itself out to its own half-width. That answer is right everywhere except at the water's edge - which is
exactly where a manta glides, a jellyfish drifts and a boat is tied up.

It was NOT one animal asking one question for all its parts, which is what the brief guessed and what
the shark's wake was fixed for last night. The manta's parts were drawn from the right point; the point
itself was just not big enough to be an animal. Confirmed before anything was changed, by asking every
manta on five seeds at sixty instants: **11 frames of 2,623 had a box on sand, on three of the five
seeds** - a real fault, not a sampling artefact, which was the first thing to settle because "2 of 570"
is exactly the size of number that can be either.

`fauna-sea.js` has **`afloat()`** now, beside `wet()`: the nine points of the rectangle an animal
occupies, asked AT THE POINT IT IS BEING DRAWN rather than at the point a search found earlier. Five
animals needed it and only the manta had been reported:

- **the manta** (28 dry boxes over five seeds) - 5.3 m across, placed on a bare point and then carried
  15 m from it by its glide. It gets a BERTH now - `seaBerth()`, the same lattice search asked to hold
  the whole animal - and its run is centred on that berth instead of starting 14 m behind it, so that
  the one place it is certain to fit is on its own path. Where the sea runs out, the glide is **held at
  the last point the whole ray still floats** rather than the ray blinking out: that mattered, because
  gating the draw would have made it flicker 24 frames in 89 on the worst chunk of five seeds.
- **the jellyfish** (17) - a .50 m bell on a point 25 cm from the sand.
- **the shark** - its body asked about two points on a centre line and not its .55 m width; its wake
  and its tail tip asked about their own points and not their own boxes.
- **the orca** (48 boxes whose CENTRES were in the water and whose CORNERS were on the sand) - the
  .80 m tail and the eye patches .415 m outboard.
- **the gannet** (20 boxes over grass) - and this one is a fix of a fix. Its dive SPOT was pinned last
  time precisely so a bird could not fold over a cliff, and then it was left circling 4.5 m out from
  that spot with nothing asked about the ring. Nine metres of altitude does not make that harmless,
  because the nine is measured from the SEA: a bird that high over a cliff foot is inside the rock. The
  turn is pulled in to the water that is there now, which is what a bird quartering a channel does.

**The boats are the same sentence about placement.** Every moored boat in this world is put down by a
hand-written chunk offset and nothing ever asked whether there was water under it. Those offsets were
right when a boat was 5.6 m long and a carriageway's half width was 6.6 m. Both changed - the Sea Ray
is 8.6 m, and the 30 December widening took `TERRAIN.platform` to 14.5, which moved every waterline in
the world 3.3 m inland with it, because `shoreIn()` IS `platform + BEACH`. The offsets did not move.

`city/berth.js` is the one rule now, shared by `world.js park()` and `breakwater.js`, which cannot
import each other. A caller says WHERE ITS WATER IS - with `lakeSurface`, `oceanSurface` or `bwSurface`,
the very functions `surface()` answers with, or with one expression over `TERRAIN.roadEdge` - and the
berth search reads the hull from `physics.js`, turns it by its heading and slides it to the nearest
place it floats. **626 hulls before, 626 after, every corner of every one of them afloat**, and a hull
twice as long (17.2 m) is still afloat everywhere, because the berths are measured rather than written.

## rail: the skirt was a constant, and the line it was right for is not the line

Each part of the track is drawn in lengths that each sit at their own height, so on a gradient one
length ends below the next begins; `DEEP` is the skirt that holds them together and it was `.75`, with
a comment saying that holds "up to about one in five - steeper than any railway".

**It is not steeper than this railway.** `tools/rail.mjs` section 3 measures the line's gradient over
the BODY of each run and says in its own comment that it skips the last 200 m at either end, where the
run meets the water and no cut or fill without a viaduct can lift the land. That carve-out is right.
Section 5, which builds the model, does not skip it - and the ends are where the ground really is one
in one. Measured over three seeds: **348 rail chunks, median worst gradient 3.83%, but 55 steeper than
20%, 20 steeper than 50%, the worst 103.8%, and 90% of the steep ones within one chunk of a run end.**
At 104% a 4.8 m length sits 2.49 m above the sleeper at its end and nothing reaches anything.

So `DEEP` is **the fall over one length**, derived: the two boxes then overlap by the part's own
thickness at any gradient the world can produce. **372 rail chunks over four seeds are one piece,
worst 1, where the worst was 6.**

**And cutting the lengths finer was tried first and is wrong**, which is worth writing down because it
is the obvious answer. A length of rail is held by the sleeper AT ITS MIDDLE and by nothing else - the
rails are at x = ±.76 and the only other box that reaches there is a baseplate on a sleeper - so a
length must be an EVEN number of sleeper bays. `(TIES-1)/SPANS` is 2, already the finest even division
there is. Cut to 2.67 m instead and a rail on seed 4242 chunk -36,24 came out 24 cm ABOVE the only
sleeper in it and floated clear in three pieces, at 27% - a GENTLER chunk than the one the fix was for.

## All three checks were underpowered, and that is half the work

- **`sealife` counted at one instant.** A box is over the wrong ground only at the waterline, which
  these animals reach for a few seconds of a sixty-second glide; at the measured rate one instant of
  570 boxes expects **0.6** dry boxes. It was a coin toss on whether it saw anything at all - and on
  413 it came up 2 while the same fault stood in four other animals. It counts over the sixteen
  instants it was already painting (expectation 0.6 -> 10), it asks about a box's CORNERS rather than
  its centre, and it runs the same question over **three more seeds at 97 instants**, because three of
  the eight mutations could not redden it on 413 alone (the shark's body is on seed 32, chunk 0,-21, at
  t=4.44, and 4.44 is simply not one of sixteen).
- **`moorings` swept one square of one world and skipped a third of the boats.** `j=0..46, i=0..46` of
  seed 413, and `b.model!=='boat'&&b.model!=='copboat'` left out the jetski, which `physics.js` gives
  the same `cls:'boat'`. It also measured .9 of the hull and **tolerated a quarter of the fleet
  aground**. Moving the square is not the fix and trying it is what taught this: at ±23 it found the
  coast town's marina (4 boats nobody had seen) and LOST Canal town, whose chunks on seed 7 are at
  i 37..44. The sweep walks `zone()` now and builds only the chunks the zones are actually in - **ten
  zones, 1,023 hulls, 15,311 chunks** - and the bound is nought.
- **`rail` sampled every third chunk and stopped at the 26th model.** 26 of 372. The fault it exists to
  catch lives at the ends of runs, which are one chunk long, so a sweep stepping three at a time steps
  over them: it said "worst 2 pieces" where a full sweep finds 6.

**None of the three bounds was widened.** `sealife` is still nought, `rail` is still one piece, and
`moorings` went from a quarter of the fleet to nought.

## What was run

`parses`, `exports`, `pageerr`, `determinism`, `boxbudget`, `sealife`, `moorings`, `rail`, and every
check that reads the four source files, by name, in the report for this work. Sixteen mutations across
the three subjects: **thirteen go red naming the right animal, zone or chunk.** The three that do not
are written up rather than filed as a pass:

- the orca's two wake guards. Its BODY gate asks about clear water 2.42 m astern and its wake reaches
  2.95 m, so a wake box can never find dry land before the animal itself is refused. They are kept
  because they are the shark's rule - which IS load-bearing and does redden `sealife` - and because
  loosening the body gate would make them matter with no warning. Both facts are in the check.
- growing the Sea Ray to 17.2 m leaves `moorings` green, and that is the fix working rather than the
  check sleeping: the berths are measured from the water now, so a hull twice as long is moored
  further out and still floats. The same check goes red the moment a placement stops asking.

# 2026-12-31 - The airfields nobody could build

## The premise was wrong, and the first measurement said so

The brief was that **28% of the world's airfields are sited on ground they cannot flatten** - block
relief over `FIELD.cap` - and that the fix was to refuse those sites. It came with a worked example:
seed 4242 at `496..512,-984`, where *"the field holds the ground at 4.5 m while the land climbs to
15.3, then releases over 14 m - 140.8% between two samples"*.

**There is no field there.** The area at (3,-7) has the bay down its west column, so
`city/airport.js fieldOf` returns null and not one cubic metre of earth is moved anywhere on it. The
140.8% step is the bay's own shore bank, raw, with an airfield's apron painted up it. Twenty minutes
of profiling, before any code was touched, and the headline fault of the hand-over turned out to be
the opposite of what it said: not an earthwork that cannot cope, but an earthwork that was never
laid.

## What the fault actually is

`zone()` named an airfield; `world.js` built it - runway, taxiway, apron, terminal, tower, hangars,
parked planes, perimeter streets; and `aptGround()` then declined to grade any of it, because
`fieldOf` requires all nine chunks of the 3 x 3 area and one of them belongs to the bay. The two
files have always disagreed, and `airport.js` says so in its own comment - *"fixing those properly
means either world.js not siting an airfield in a part-taken area, or the field being laid out to
its real extent, and both of those are outside this file."*

**All 466 part-taken areas on seed 413 are taken by the bay, always the west column, always all
three rows.** It is two lattices that were never aligned: the bay is `mod(i,9)===0` and an area is
`floor(i/3)`, so one area index in three has a sea-level channel through it and can never hold an
airfield. 38% of airfields, structurally, for ever.

Road cliffs over every Airport chunk of `roadgrade`'s boxes on seeds 413, 7 and 4242, against the
Dry lake blocks - the same ground, split off by a hash that knows nothing about the land:

```
                                       chunks   road samples   over 40%    rate
  Airport, part-taken, relief > cap         36          4,542        298   6.561%
  Airport, part-taken, relief <= cap        68          8,930        184   2.060%
  Airport, whole site,  relief > cap        78         11,526        108   0.937%
  Airport, whole site,  relief <= cap       81         11,736         50   0.426%
  Dry lake, no airfield at all             111         22,734         35   0.154%
```

Three quarters of every over-ceiling Airport road sample in the game - 482 of 636 - was on a field
nobody had graded. And read the last two rows the other way round: where the earthwork DOES run it
makes the site three to seven times better than no airfield at all. The earthwork was never the
problem.

## The fix: an airfield is sited where one can be built

`city/world.js airfieldSite` asks the nine chunks BEFORE the zone is named. Nine `zone()` calls,
once per area, cached, with the same re-entrancy guard `region.js probing` uses - no ground probe at
all, which is a tenth of what the costed version wanted.

**And the three-in-four hash is gone with it.** Refusing 38% of the airfields and keeping that hash
moves 1.2% of the world from cities to countryside, which is 2.4 points off a margin
(`tools/composition.mjs`: cities must lead countryside by 12) that had 2.2 to give. The share that
keeps it green is all of them: every dry-lake area that can hold a field is one. 62% of dry lakes
against 75% before, margin 12.8 against its 12.

```
                          airfield areas    of them graded     composition margin
  as it shipped                      129                85              14.2
  sited where buildable              113               113              12.8
```

**The world has 33% MORE working airfields than it had**, and 12% fewer places called one. What is
left as plain Dry lake is the areas with the bay through them and the ones out in the desert - a
playa down by the water and a playa in the sand, which is what a dry lake is.

## What was measured and rejected, so nobody pays for it twice

Everything below was run as an in/out diff over the same population, and every one of them is
written into the file it belongs to rather than only here.

- **A relief gate** - refuse a site whose block relief exceeds `FIELD.cap`, the criterion the
  hand-over was built on. It takes 157 more cliffs off the airfields and puts 125 back on the dry
  lakes that replace them, because an over-cap site is steep whatever stands on it and a dry lake's
  streets cross the same ground. 39 samples in 785, for a fifth of the world's airfields, and
  `composition` goes red. **A district refused is not a fault removed - it is a fault handed to
  whoever gets the ground.** The over-cap rate is therefore unchanged by this work: 27% before, 29%
  after, and that is deliberate.
- **A longer rim** (`FIELD.rim` 136 -> 182 -> 240, the `join(drop,run)` idea). The airfield's own
  number falls from 214 to 163 and the world's does not move - 402 to 412, slightly worse. The cliff
  walks into the district next door. The previous agent believed no fade fixes this and said it had
  not tested it; it has now been tested three ways and the belief holds.
- **Weakening the bowl near water** - a stronger shore gate, a smaller full-strength core. Worse in
  both columns, every variant, up to 737 and 936. The bowl is what flattens the site.
- **Making the airfield's surfaces ask `roadworthy()`** - the rule `scenic.js`, `mesa.js` and
  `frontier.js` already follow, and the one generator left that does not. It is worth 59 samples on
  top of the siting fix (402 -> 343) at no cost in composition, and it is NOT in this change: on a
  field that is now graded, the places it bites are the pavement itself, and an apron with grass
  through the middle of it is not a better airfield than a steep one. Taking the paint off as well
  as the grip - which the rule requires, grip and paint are one statement - means cutting the runway
  into drivable stretches. That is a real piece of work with a visible result and it wants its own
  look.

## What it bought

`tools/roadgrade.mjs` went from **2,424 of 1,170,147 (0.2072%), red against a 0.2034% bar**, to
**2,047 of 1,173,991 (0.1744%), green** - every road in six boxes on three seeds, 15.6% fewer cliffs
in the whole world. In the airfields' own neighbourhood, 785 over-ceiling samples became 402.

`tools/flatbydecision.mjs` now asserts the part-taken count is zero, with the arithmetic. It fails on
`6008cf2` at 33 of 88 fields, and mutation-tested by making `airfieldSite` return true it is red at
44 of 117, naming the first area and its seed.

## And the thing that is bigger than the airfield

While classifying the cliffs: **82% of every over-ceiling road sample in the game - 1,988 of 2,424 -
lies within 48 m of a bay column, which is 25% of the dry land.** For the airfields it was 95%. The
bay is a dead-straight, one-chunk-wide, sea-level channel down every ninth column, and the land
beside it has to come down to it in 48 m. `GEOGRAPHY.md` and `city/world.js` already record that
untangling it is a job of its own, and `AUDIT.md`'s quay entry costed three ways of doing it and
found none cheap. This is the arithmetic for how big it is, and it is Robert's.

## And then the step the airfield work exposed turned out to be worth more than the airfield

`city/rail.js` was another agent's while the airfield work ran, so the 40.64% step at `1296,2074`
(seed 4242) that `tools/geography.mjs` newly sampled was handed over with its measurement. The file
was released; this is the fix.

**Two numbers in one line, both written in metres, both right on the day.**

```
 roadHalf:7,      // the crossing road's ramp of fill is this half-width...
 roadOut:13,      // ...fading to nothing by here, measured along the line
```

A road crosses the line on the level and `railGround` fills the ground beside it up to the formation
so the road can climb on, fading that fill out along the line between those two.

1. **7 was the carriageway.** 6.6 m of half width plus 0.4 of shoulder. Robert widened the lanes to
   9.9 on Dec 30 (`city/roadwidth.js`) and the literal stayed, so **the ramp was narrower than the
   road it exists to carry** and the fade - the steepest part of the whole earthwork - happened on the
   tarmac rather than beyond it. It is `ROAD_EDGE + 0.4` now.
2. **Six metres was a fixed-length handover**, the eighth site `GEOGRAPHY.md` lists. The fade carries
   whatever fill the crossing needed, up to `CORR.dropCap` = 5.5 m; a smoothstep's steepest point is
   1.5x its average, so 1.2 m over 6 m is a 30% wall. The run follows the drop now, at `region.js
   LEAN`, off **the same quantity the batter is already sized from** - the larger of the earth moved
   on the centre line and the drop to the country beside it - capped at three eighths of a chunk so
   the ramps of two crossings 48 m apart cannot meet and turn the line into one continuous widened
   embankment. The cap costs nothing measurable (618 over at 18 m, 618 at 30 m, 622 with no cap) and
   what it buys is the shape.

**Measured over every level crossing in the world**, not one coordinate - 446 Rail line chunks on
seeds 413, 7 and 4242, every road sample on the 4 m lattice:

```
                                   road samples over 40%     p99       max
  as it shipped                          1,394  (1.302%)   45.5%   157.05%
  roadHalf derived only                  1,292  (1.207%)   43.9%   157.05%
  run following the drop only              606  (0.566%)   31.6%   157.05%
  both (shipped here)                      618  (0.577%)   32.3%   157.05%
```

The run does nearly all of the work and the derivation costs twelve samples in 107,040 - **and the
derivation ships anyway**, because a fade that begins inside the carriageway is a fault of principle
whatever this week's count says, and it is the one that comes back the next time somebody moves the
road. `tools/cutfill.mjs` holds both now, beside the two road-width agreements it already held, and
both are mutation tested: putting the literal 7 back is red naming the carriageway, and capping the
run until it bites is red naming `dropCap`.

`tools/geography.mjs` is back to its single standing failure - the `-3408,-1986` quay, which is
Robert's - and its cliff maximum is back to **39.42% at -434,-432**, the same figure to two decimals
that `6008cf2` reported. `tools/roadgrade.mjs`: 2,047 -> **1,989 of 1,173,991 (0.1694%)**, so the two
changes together take the world's road cliffs from 2,424 to 1,989, **down 18.0%**.

**What it does NOT touch.** Inside the bed the ramp cannot show at all: `onBed` is 1 for `|dx| <
halfBed`, so `f = taper` whatever `near` does - which is also why the left and right sides may size
their run differently without a seam down the middle, the same guarantee the batter's own note makes.
Measured anyway over 211,850 cross-section samples: the worst slope change within half a bed of the
centre line is 0.03 per half metre, which is the ballast crown's own curvature. Across the corridor
47% of the ground moved by more than a centimetre, mean 0.15 m, worst 4.65 m - and the worst one,
photographed before and after, is a ledge beside the track that becomes a continuous shoulder.

**Still open, and sized rather than started:** the worst rail-line road sample in the world is
**157.05% at seed 7, 442,-2012** and this does not touch it. It is a railway formation standing 6.9 m
above The Sound with a crossing road climbing onto it in four metres: `railGround` has no shore gate
at all, where `aptGround` has `lay`. That is the same water-handover family as the bay above, it wants
the same answer, and it is a piece of work with its own audit.

## The tail, not the median (31 December)

Robert asked for *"a smooth 60fps at all times"*. By the end of 30 December the median on a
phone-class budget was within half a frame of 60 and the 95th percentile was at 41 fps, so the job
stopped being the median and became the TAIL - and every measurement this project had was taken
PARKED, where there is no tail: a parked car builds no chunk meshes, generates no world and never
recentres the distant relief.

`tools/tailcost.mjs` drives, on a rail so two runs cross the same chunk boundaries at the same
metres, and attributes every frame. Over 2,543 frames at a 6x CPU throttle it said that **67 of the
127 frames at or over the 95th percentile were not doing any work of their own** - they were the
simulation replaying world time charged to the accumulator by an EARLIER slow frame. Fifty spikes in
a minute, each dragging 4.16 slow frames behind it. The other three causes, with numbers, were a
chunk mesh being built (34 frames), a row of seven chunks being generated at a boundary crossing (22)
and the distant relief recentring (5 frames, averaging 176 ms, and the two worst frames in the run).

Three changes, none of which removes anything from the picture, all three sliders in `city/tune.js`
with the OLD behaviour at the top of each range:

* `city/main.js` caps how much world time one slow frame may replay at `TUNE.catchUp` (3) frames of
  the device's own steady frame time, instead of a flat quarter of a second. A device whose ordinary
  frame is 83 ms or worse is unaffected.
* `city/third.js` recentres the distant relief `TUNE.reliefRows` (2) rows a frame. It is bit-for-bit
  the same relief - `framebudget.mjs` hashes all 19,683 positions and colour components - and the
  mesh on screen is untouched until the last slice. The relief sits 440 m beyond the fog, so unlike
  the chunk budget there is no draw distance to pay.
* `city/world.js` generates `TUNE.chunkRate` (2) chunks a frame when the per-frame streaming asks,
  and leaves the rest pending. Every other caller is unrationed and synchronous, as all of them
  expect.

Measured driving, before and after, alternating, at four throttle rates: the worst frame of a minute
fell 1.2x / 1.6x / 2.0x / 2.0x at 1x / 2x / 3x / 4x, p99 fell in all four, frames over 33 ms halved
at 3x and 4x, and p50 and p95 did not move - which is what a peak-only change should look like. The
device speed where the median stops holding 60 has moved from between 3x and 4x to past 4x.

**It is not "smooth 60 at all times" and PERFORMANCE.md says so with the arithmetic.** Even
unthrottled, 1.9% of driving frames miss 60 and the worst is 41 ms, and that band has no JavaScript
frame in it - it is collection, the compositor and missed vsyncs. At 3x and above the named cause is
one chunk mesh, and the only ways past it cost pop-in, physics feel, or traffic that stops behaving
out of sight. Those are in `REQUESTS.json` as blocked, because they are his call.

Five ways of measuring a tail went wrong first and are in `AUDIT.md` - the governor handing a
smoother build a bigger picture and so measuring it slower is the one most likely to catch the next
person.

---

## The bay: what the 82% actually was, and the one gate that was missing (2026-12-31)

**The brief** was that the bay — the dead-straight, one-chunk-wide, sea-level channel down every ninth
column — is the largest single source of road cliffs left in the world, at 82% of them within 48 m of
a bay column, and to choose between three shapes of fix by measurement: meander the channel, fix the
bank, or keep roads off its lip.

**Measured, it is none of the three.**

**1. The 82% counted the lattice, not the water.** `mod(i,9)===0` is where a channel *may* be. The
sound, the ocean, the districts, the preserve and the West End take many of those columns first, and
the hilly biomes put their channel on every eighteenth. Binned both ways over the same 1,989 samples:
**76.7% within 48 m of a lattice column** (which reproduces the old figure — the world moved 18%
underneath it overnight) and **58.1% within 48 m of a channel that is actually there.**

**2. A road running ALONG the lip is 5.6% of the world's cliffs.** Classified by asking the world —
`railLine` for a formation, `aptField` for an airfield, the run's own axis for crossing versus along —
the 1,156 samples near a channel are 646 crossing it, 255 airfield, 144 rail formation, 111 along it.
So the third shape of fix is nearly empty.

**3. The bank is 33% and the cliff is the road bench.** With `TUNE.roadFlat` at 0 the bay's west bank
at seed 4242, y=5104 is a steady 33–35% from the street to the water — under the 40% ceiling. Shipped,
the same ground is 21%, then **88%**, then a level quay at 4.5 m. Instrumented, `onGrid` goes 0.003 →
1.000 between x=422 and x=426 and the point the shore mask is read at jumps 422 → 432: **ten metres of
mask distance handed back over four metres of road.** The cause is that `under()`'s bench knows only
the 48 m grid, and at x=416 there is an 11 m **diagonal avenue** (`roads.js overlays` for chunk 8,106)
16 m from the grid street — two 14.5 m benches across a 16 m gap, with no ground left for the bank
between the terraces. Widening the gate was tried: **87.8% → 80.8%, the step moved 2 m and stayed.**
That is a fourth shape of fix — the bench's reach against the street spacing — it is the same job as
the level quay, and it changes the ground under every road in the world. `DECISIONS.md` item 4.

**What was fixed.** Of the two earthworks applied *after* the shore mask, the airfield has been handed
the mask since its basin was caught holding the land up to a lakeshore; **the railway never had one**.
Seed 7 at y=-1432: 4.8 m of ballast standing twelve metres from The Sound, **120.0% twice** on ground
the world calls road. `railGround` now takes `lay` and gates the formation, its batters, its crossing
ramps and its cess drain with it. That bank is **41.8%** and `roadworthy()` accepts all of it.

**World-wide, not just the subject's:** `roadgrade` **1,989 → 1,923** over the ceiling (0.1694% →
0.1638%); on position alone, **76 samples gone, 10 new, 68 changed in place**, every one of them in
Rail line / Army base / Training ground; worst of the family **120.01% → 59.37%**. Composition did not
move (49.8% cities / 37.0% countryside, the 12.8 lead unchanged). The railway's own line got one more
chunk over 20% (59 → 60) and a gentler worst chunk (103.8% → 100.2%), because at the shore it now
follows the land instead of standing on fill — `DECISIONS.md` item 3 already holds that question.

**`tools/railshore.mjs`** is new and holds it. `tools/rail.mjs`, run on purpose against the broken
world, **passes** — the old-check-new-fault mutation, and what it proves is that nothing was guarding
this. The new check was itself blind twice before it was right (a chunk-zone ring that called a 25 m
hillside embankment "at the water"; a centre-line probe that could not see the cess drain's half of
the gate). `city/terrain.js` now exports **`shoreLay`** so "is the shore acting here" has one
definition, read by the world and by the checks. Both in `AUDIT.md`.

---

## The embankment `CORR.batter` already declared

**2026-12-31.** `city/rail.js` says the fill side of a railway embankment is **1 in 2.8** — "loose stone
will not stand steeper than about this" — and it did not build that. Reproduced before anything was
changed: **76.08%** at seed 413 `-1257.6,-1560`, on ground `World.surface()` calls road, with the shore
mask at exactly **1.000** there so the gate closed last week had no part in it.

**It was a population, not a site.** Over seeds 413, 7 and 4242 there are 4,277 fill faces standing more
than half a metre proud; **770 of them — 18.0% — had `CORR.dropCap` biting**, and between them the clip
had taken **4.7 km of batter** out of the world. Measured by building the world twice, with the railway's
earthwork on and off, and joining the two on position: **649 points** of cross-section where the railway's
own added slope beat its own constant, worst **79.6%** on country running at 4.9%.

**What `dropCap` was protecting, which is nowhere written down.** `toe + batter*dropCap + halfBed` comes
to **22.5 m**, and the rail column sits at chunk-local 24, so there is a lattice road **24 m from every
rail line on both sides**, its near edge 14.1 m out. 5.5 m is almost exactly the largest fill whose bank
stops before the far half of that road. It is a real constraint and the cap was a real answer to it —
just not the one the constant beside it claimed.

**Why widening alone is not the fix, measured.** Sizing the run from the true drop took the railway's own
added slope from 79.6% to 57.5% and left the finished ground at **75.0%**, because a batter built as a
*blend towards the ground* carries the hillside's gradient as well as its own — and it moved the steep
part twelve metres further out, across that road: road samples `roadworthy()` rejects went **71 → 186**.
The face is now a **plane at the declared slope**, which is what the sentence in the comment describes.

**And the country here is a cliff without any railway in it.** Switched off entirely, the rail corridor
has **957** cross-slopes over the 58% ceiling, worst **135.0%** six metres from where the 76% was
measured. The shipped railway had 752 — it was already covering more cliff than it made.

| seeds 413/7/4242, rail corridor | no railway | shipped | now |
|---|---|---|---|
| cross-slopes over the 58% ceiling | 957 | 752 | **619** |
| road samples `roadworthy()` rejects | — | 71 | **23** |
| `railshore`'s own figure | — | 476 | **21** |
| its worst inland face | — | 76.08% | **61.74%** |
| earth moved | — | 277.9k m³ | **262.0k m³** |
| boxes drawn, world-wide | — | 473,136 | **473,136** |

At the brief's own station the face runs **34–42% from dx=14 to dx=36** where it ran 61, 73, **84**, 78,
72%. `rail.mjs` reads the line's own profile unchanged to three figures (1.53% median, 5.14% p90).

**Three more of the same fault came out with it**, each a length that was right for a five-metre bank:
the cess drain clamped to 14 m, so it cut a 25%-sided ditch halfway down a thirty-metre face; the
crossing ramp as a smoothstep over a fixed 32 m, giving a crossing ROAD a 46% climb onto a tall
formation; and `tools/cutfill.mjs` asserting against `CORR.dropCap` as "the fill a crossing hands back",
which it never was — measured it is 5.32 m, and that assertion had 0.08 m of room.

**`roadgrade`'s world total is unchanged at 1,923 of 1,173,991**, and that is not evidence: its boxes
reach `i=-14..14` and `i=8..56`, and seed 413's rail column is at **i=-27**. It never walks there. Ten
samples moved, all in Rail line, all 0.03 points lower.

**`tools/railbatter.mjs`** is new and holds it, driving `railGround` over `city/terrain.js baseHeight` —
now exported, because until it was, a check could only ask for the finished ground, where a bank and the
hill under it are one number. `railshore`, `cutfill` and `abutment` are all **green** against the fault
put back on purpose, and `rail` reports its usual line: this was at right angles to every one of them.
The whole account, including the three ways I broke it myself first, is in `AUDIT.md`.

**Robert's call, not mine:** 55 of 1,054 banks (5.2%) are on country that falls faster than 1 in 2.8 can
follow inside the corridor's 37.6 m — worst needs 1 in 2.40 for a 12.7 m drop at seed 413 `-1272,-1588`.
A bank cannot lie back there; a **retaining wall on the fill side or a viaduct** is the real answer, and
`DECISIONS.md` item 3 already holds that question. The model draws a retaining wall in a tight cutting
today and nothing on the fill side.

## Re-read, after the night's merges: every thing Robert asked for still holds

Fifteen changes landed on the world in one night - airfield siting, the bay's shore gate, embankment
batters, the street-life cull, the catch-up governor. **The measurements behind his own requests were
taken before all of that**, and tonight's recurring lesson is that a number nobody re-reads goes
stale. So they were re-read, on the merged tree, not assumed:

| what he asked for | then | now |
|---|---|---|
| *"spaces between stores wide enough a car can drive between them"* | narrowest gap 1.60 m, 57 impassable pairs | **narrowest 4.00 m** against a 3.20 m widest car, median 4.92, **0 impassable** |
| *"large open relatively flat nature areas"* | 23.5% open country, median straight run 208 m | **29.0%**, median **264 m**, 28 pieces, largest 0.23 km² |
| *"lots of wildlife"* | - | 7 voices over a day, flocks that match them, quiet in tunnels |
| *"make it harder to get away from the cops"* | 1-star getaway 51 s, 7.7 s to sit unseen | first unit on scene in 0 s, **11 units within 30 s at 4 stars**, a 104 m search circle against 74 m of eyesight, **35.3 s of hiding** to wait one out |
| *"the timestamp should include the time in cali time"* | - | `v2026-12-31.614 (Dec 31, 2026 · 7:50pm PST)`, read off the running game |
| *"on mobile have the 10 stars be in 2 rows"* | - | measured in the page: 10 stars, **2 rows, 5 each** |
| *"a smooth 60fps"* | 12.05 fps on a phone | **57.5 fps** median at a 6× throttle; the tail is the half that is left |

**Nothing regressed.** That is the point of writing it down: these are the only requirements in this
repo that came from the person who plays the game, and every other number here exists to protect
them. A world change that quietly undid one of them would be a worse outcome than any red check.

## Where the water is, said once instead of thirteen times

`city/world.js groundSurface()` decided where a channel zone's water was with arithmetic nothing else
could call - `u>15&&u<33`, eleven times in that one function - and everything else that needed to know
kept a copy. Thirty lines up, `build()` had two more as `chanU` and `chanV`, which is what tells a
moored boat where to float; `hydrology.js`, `canal.js`, `chocolate.js`, `riverside.js`, `lavabank.js`,
`icefishing.js` and `ground.js` held seven more. **Five of those carried a comment saying they were
"measured out of surface()"**, which nothing could do. Nothing is wrong with any of the numbers today.
The point is that the 30 December widening, which moved every waterline in the world, would have moved
one of thirteen.

`city/hydrology.js channelAt()` is the one statement now - over `CH`, the table that file already
owned - and `groundSurface()` and `park()` both call it. `CH` gained the three facts `surface()` needed
and it never said: what the channel holds (`fill`), whether the rim road crosses it on a bridge
(`span`), and the footbridge over a canal town's ditch (`foot`, which was a hand-written
`Math.abs(u-24)<1.5` in two places). `chanU` and `chanV` collapse into one `wetChan`, and **the zone
picks the axis** rather than the call site - which was the half that was really wrong, because a call
site that names the axis is a call site that can name the wrong one.

**Behaviour-identical, shown rather than asserted.** 18,800,640 `groundSurface` samples at 0.5 m over
2,040 chunks of 85 zones on seeds 413, 7 and 99, plus the position of all 428 moored hulls over 7,155
chunks: **byte for byte the same** before and after. Seven mutations redden that dump, each naming the
right zone, two of them moving 46 hulls. `moorings` was mutation-tested in the other direction too -
`wetChan` put back to a stale hand-written band goes **red on 174 of 1,022 hulls**, by zone and chunk.

**What it costs, which is the question that nearly killed it.** `channelAt` is 14.9 ns a call against
the old inline chain's 7.2, and `CH[z]` alone with no band test is 13.5 - the dictionary lookup is the
whole of it. End to end, two worktrees alternating in one process over 1.33 M samples of the channel
zones, `groundSurface` went 177 -> 193 ns and the refactored half was slower in **9 of 9** pairs, on a
null that read -2.9% and 5 of 9. Real, and "6% slower" would have been reason to drop it. **Then
`tools/simbudget.mjs` said `groundSurface` is asked 74.4 times a STEP** - against `lattice`'s 501 -
which at 120 steps a second is 155 calls in a 17.4 ms frame: **1.7 microseconds, one ten-thousandth of
a frame**, and nothing in the city pays any of it, because a city chunk never reaches the six blocks
that ask. A `Map` index was built, measured at 0.5 us a frame better, and left out. The paired phone
run was taken anyway and says **CANNOT TELL**, correctly: `simpairs` at the canal read step 0.954x and
frame 0.99x, on a **null** - both halves on main, same place, same night - of 0.965x and 1.04x.

**Robert's call, not mine, twice over:**

* **The five remaining copies** (`canal.js WATER` and its four siblings) are *not* folded in, and
  folding them is not one line. `tools/canal.mjs` asserts that `WATER` equals the water edge it
  measures out of `surface()` - two independently written numbers - so deriving `WATER` from `CH`
  turns that into a tautology and **disarms five checks inside a commit about removing duplication**.
  Each needs rewriting into a test of behaviour first.
* **`Misty terraces` stays out of `CH`.** Its two flooded treads look like an eighth row, but
  `terrain.js` builds `WATERY` from `Object.keys(CH)`, so an entry there would pull the land down to
  still-water level across every terrace chunk in the world. That is a visible change to the ground,
  not a refactor.

And the brief this came in on said `groundSurface` was in the ground painter's hot path. **It is not** -
`city/ground.js` never calls it, and its two mentions are comments saying the painted bands match the
ones `groundSurface` decides. That is the painter holding a copy of the decider, which is this whole
entry's subject, sitting in the file named as a caller.

---

## The five copies folded in, and what it cost to fold them — 2027-01-01

The entry above left five copies of the channel band standing (`canal.js WATER`, `chocolate.js WATER`,
`riverside.js WATER`, `lavabank.js LAVA`, `icefishing.js ICE`) because five live assertions were
comparing each against the ground, and deriving them from `CH` would have turned all five into
numbers agreeing with themselves. Each is rewritten into a question about behaviour and the copies are
gone. `AUDIT.md`, "Five assertions whose subject stopped existing, and where the coverage went
instead", has the measurements; the short version is three things.

**What the five ask now is about ROOM and about STANDOFF.** A towpath wide enough to stand a bollard
on and a channel a 13.2 m barge lies in with water either side; a river that holds a drift of
marshmallows with its whole scatter clear of both banks; the overhang of every landing measured from
the waterline underneath it; a night glow laid at the flow's own width and a stone bank that holds a
plate; ice that holds a hut set back from either bank. Every number on the other side of those
comparisons is the zone's own furniture or the road's half width - things `CH` cannot produce - so
they stay comparisons of two independent things. And because `channelAt()` and the five placements are
two different pieces of code reading one table, "the furniture stands the right distance from the
water" is still live: breaking `channelAt`'s band test by two metres takes **all five red**, each
naming its own place.

**The sharp half of the coverage had to leave node, and it went to the paint.** After this there is no
node-visible system that can disagree with `CH` about the band's value, because `CH` is the value.
`city/ground.js` is the last independent opinion - every channel stated again as painted rects - and
nothing had ever compared those literals with the surface. `tools/groundpaint.mjs` now does, for every
zone in `CH`, asking the painter what colour it lays at the water's edge rather than naming one. On a
1 m band move the five old assertions were all red and the new ones are not; `groundpaint` is, and on
the old tree it was green. **0.05 m became 0.3 m and moved one file.** That is the price, and it is
written down rather than glossed.

**And the fold found a blank page waiting.** `groundpaint` is the first thing in the repo to import
`hydrology.js` before `world.js`, and that order crashed on `canal.js` reading `CH` while it was still
in its temporal dead zone - in the browser, every module in the game dead. `CH` and `chanBand` are in
`city/channels.js` now, a leaf that imports nothing; `channelAt` stays in `hydrology.js`. Eleven
modules were each imported first in their own process to prove it.

One new tool, `tools/channel.mjs`: the five hand-rolled sweeps were also five copies of one piece of
arithmetic, four of them accumulating `u+=STEP` (the fault that once made `riverside.mjs` red by seven
parts in a quadrillion, and which two of the others were still papering over with `+1e-6`). It steps by
multiplying and bisects, so an edge is exact to a millimetre rather than to a scan step - and cheap
enough to ask at every item in a three-seed sweep instead of once at one chunk's midline.

## The runway had a cliff at the end of it, and the airfield's own check trimmed that bit off

`DECISIONS.md` item 5 was the last costed piece: put `roadworthy()` on airfield surfaces, buy "59
fewer undrivable road samples", and accept that doing it honestly "means cutting the runway into
drivable stretches". Robert's answer was that it does not: *"an airfield surface is not a street, and
the answer is NOT to cut the runway into drivable stretches. Pavement should be judged as
pavement."* The runway, taxiway and apron stay fully drivable; they stop being counted in the
population that measures whether ORDINARY ROAD is drivable; the ground around the field is held to
`roadworthy()` like everywhere else.

**Measuring the claim first changed the job.** The biting places really are the pavement - 78 of the
86 Airport rejections, 68 of them on the runway, none on the perimeter streets. But the field was not
"now graded": over 44 airfields on three seeds, the worst step along a runway was a **median 38.2%**,
**19 of 44** were over 40%, **8 of 44** over the 58% ceiling, the worst **72.5%**, and a car driven
down one at 34 m/s **left the ground by 9.27 m**. The runway was a cliff you could launch off, on
half the airfields in the game.

`city/airport.js` wrote the strip's ends out as `x0+10` and `x0+134` back when a road's half width
was 6.6 m, which left 3.4 m for the earthwork to land in. `ROAD_EDGE` became 9.9 m when Robert asked
for wider lanes, and `144 - 2 x 9.9 = 124.2` against a 124 m runway: threshold and carriageway
touching. `room` then allowed the platform **0.93 m** at the threshold and the formation was dragged
to the lakebed over the runway's last 16 m. The strip's ends are derived now - `APT_CLEAR` = the
perimeter street's reach, plus half the strip's width (the paint is a capsule and overruns its own
centre line), plus the ground a 2.5 m earthwork needs. 26 m, so a 92 m strip.

**The before and after,** `tools/roadgrade.mjs` over its six boxes on seeds 413, 7 and 4242:

| | road samples `roadworthy()` rejects | of which Airport | over the 40% ceiling | of which Airport |
|---|---|---|---|---|
| before | 10,472 of 2,204,015 | **86** | 1,933 of 1,173,991 | **223** |
| the fix alone | 10,392 of 2,201,951 | **0** | 1,749 of 1,171,751 | **37** |
| fix + the exclusion | 10,392 of 2,184,738 | 0 | 1,749 of 1,163,449 | 37 |

Read the middle row before the last one: **the fix removes every one of them, and the exclusion then
removes nothing at all** - it only takes 17,213 road samples and 8,302 gradients out of the
denominators. The 37 Airport samples still over the ceiling are identical in both rows, so not one of
them is on pavement: they are the field's perimeter streets and its access road, which stay in and
are measured as the streets they are.

`tools/runway.mjs` is new and is the other half of the trade - an exclusion that hands ground to
nobody is a hole. It holds the pavement to zero `roadworthy()` refusals (an absolute zero, not a
share), no step over 20% along any strip, and drives the whole length of every runway with
`city/physics.js`, both ways, at 18 and 34 m/s. 113 airfields, 16,046 samples, 452 drives; the car
never leaves the ground. It is **red on the old build, exit 1, on all four counts**, and so is
`tools/flatbydecision.mjs` now that part 1 measures the whole strip instead of the "usable" middle of
it - *"the runway falls 10.57 m over 124 m, a 8.5% gradient, against the 5.0% an airfield is
allowed"*.

The three cheaper things that do not work are written up in `city/airport.js` and `AUDIT.md` with
their numbers, including the one this file and `airport.js` had both been asking for: siting the
field only where it can be built takes two thirds of the world's airfields and puts
`tools/composition.mjs` red.
---

## The railway's fill-side retaining wall (2027-01-01)

`city/rail.js` has carried a note about this since the corridor was built. `batterOf`: *"where the land
falls faster than 1 in CORR.batter, no bank at that slope ever reaches it, which is a retaining-wall or
a viaduct question"*. What the code did there was simply make the face steeper - `faceSlope` is the
larger of the declared batter and the slope the room forces - so on the hillsides where it matters the
constant reading "loose stone will not stand steeper than about this" was quietly building 1 in 2.40.
Robert's decision, which was his and not this repo's to take, is a **retaining wall on the fill side**,
not a viaduct: the wall reuses the model vocabulary the file already has, a viaduct is new scenery.

**Both halves had to land or neither means anything.** A wall in the model over the old ground is a row
of slabs in the air, which is exactly what `railModel`'s cutting wall did before somebody moved it to
the toe of the slope it holds up; ground shaped for a wall with nothing drawn is a bare cliff.

**The ground.** `wallOf` is the fill the declared batter cannot shed inside the run the face really
has - `CORR.ramp - 2*CORR.round`, because `out` is hinged in `CORR.round` at the crest and `dip` only
reaches zero `CORR.round` past where the straight part would have met the ground. It is sized from the
drop at the corridor's DECLARED EDGE, not at the surveyed toe, and it is exactly zero wherever the
batter reaches - 49 of 8,898 station-sides on four seeds, which is the whole of the rule "a wall
appears only where the batter genuinely cannot reach". `railEarth` hands the height out as `wall`, per
side, per station, and `railGround` takes it off the drop BEFORE the face is sized from it: `faceSlope`
and the landing floor both get the fill that is LEFT, so both fall back to the slope the constant
declares. The face is then the upper of two straights - the wall's own near-vertical plane at
`1 in CORR.wallFace`, and the batter starting `wall` metres lower. With `wall` at nought the second
plane is below the first at every `out` and it is the single plane it has always been, to the bit.

No wall crosses a level crossing: the formation IS the road surface there. It is gated off the
CARRIAGEWAY over `CORR.roadRun` - a wing wall returning into the bank - and **not** off `near`, whose
run is the crossing's ramp of fill and reaches 28 m where the crossings are 48 m apart. Gated on
`near`, the world contained nought walls.

**The model.** `wallAlong` asks `railEarth` for the same number at the item's nine stations and
multiplies it by the taper and the shore gate, so the model draws the wall railGround BUILT and not
the one railEarth wants - `railIn` is handed `baseHeight` and `shoreLay` for it. `railModel` lays
courses of `CORR.course` down from the formation edge onto a footing, stepping outward as a gravity
wall does, in the same place and with the same concrete as the cutting wall. Its courses' TOPS span
exactly the height the ground holds, which is what lets `tools/railwall.mjs` compare the two with no
tolerance at all.

**Measured, seed 413, the line at x=-1272, y=-1560, where the land beside the formation is almost
level.** The railway's own contribution to the ground used to fall at 31-41.5% from the edge of the
bed to the far side of the corridor. It now runs **27.8-35.4%** with **2.18 m** of wall at dx 6-8.5.

| | before | after |
|---|---|---|
| steepest facet the railway adds to the land (`railbatter`) | 40.58% | **35.87%**, against 35.71% declared |
| cross-slopes over the declared batter (`railbatter`, of 68,510) | 3,040 | **2,037** |
| steepest bank face clear of the crossings (`railwall`, of ~10,700 facets) | 45.77% | **36.87%**, bar 39.96% |
| retaining walls built | 0 | **49 station-sides**, median 0.67 m, tallest 2.18 m |
| lengths of formation with a wall in the ground / drawn by the model | 0 / 0 | **66 / 66**, to 1e-6 |

`tools/railwall.mjs` is the new check and it was watched failing: on the tree before this change it
exits 1 naming the fault, and three mutations of the model half and one of the ground half each go red
naming the right place. `tools/rail.mjs`, `tools/railbatter.mjs` and `tools/railshore.mjs` are green.

**What is not fixed, and is named rather than glossed:** across the level crossings, 295 facets are
still over the declared batter, worst 54.11% at seed 413 -1243.9,-1488 on land falling 30%. No wall may
stand in a carriageway, and the term that makes it steep is the landing floor, the one term in the face
read at the point rather than at the station. `railwall` prints those every run.
## Traffic you cannot see drives itself cheaply — 2027-01-01

Robert wants a smooth 60 fps at all times. The median is already there on a phone-class budget; what
is left is the tail, and `PERFORMANCE.md` has carried a costed list of four ways to shorten it for a
week. He picked the third — **stop stepping cars far from the player** — and ruled out the other
three by name, including spreading a chunk mesh over frames, because that is pop-in in front of the
car. He added the condition that makes this different from what was costed: **do not freeze them.**

So nothing here freezes. A car the player cannot see still reads its own route every sixth of a
second — its lane, its junction, its turn, its red light, its roundabout, the gap to the car in front
— and drives along it at its own acceleration and its own yaw rate. What it stops paying for is the
rest of a full physics body step: the ground under its middle, the four ground samples under its
wheels, the suspension pose, the deck search, the weather contact and the two collision sweeps. Drive
a loop and the traffic is where traffic would be, not parked in a row where you left it.

**The radius is not a number anybody picked.** `city/third.js` is the only thing that knows how far
it draws, so it publishes it: `viewReach` is the distance to the furthest corner of the picture plus
six tenths of a chunk of prefetch, taken over every live view. The flat drive view's is 60–82 m; the
chase camera's is 264, and at 264 nothing is ever far, so in that camera the change switches itself
off. On top of that the renderer's own on-screen test, `g.inView`, has the last word — and it is
needed, because a camera lags: measured in the running game, a car read as on screen at **100 m**
while `viewReach` was 82. With nothing drawing at all the radius is undefined and every body keeps
the full step, which is exactly the old behaviour.

**What it bought, paired, with the null run first.** `tools/simpairs.mjs`, phone viewport, 6× CPU
throttle, car pinned at Old town:

| | microseconds of CPU in `g.step` per body | pairs won, and the spread |
|---|---|---|
| null — the old tree against itself, at the real run's own load | 1.023× | 6 of 8, **0.883–1.109×** |
| real — the old tree against this | **1.252× (20.1% off the simulation)** | **8 of 8, 1.121–1.323×** |

**The real run's worst pair is better than the null's best one**, which is this project's own test for
a difference that is really there, and eight of eight in one direction is one chance in 256. The
frame median moved the same way in all eight, 28.9 ms → 22.5 ms against a null of 1.00×, **at
identical drawn pixels and an identical number of cars** — so it was not bought with a smaller
picture or a thinner city. (The first null was taken at load 6–16 and read 1.117×; a noise floor is a
property of the machine at a moment, so it was re-taken at the load the real run ran at.) And because `TUNE.farCoast`'s top is the old
behaviour by construction, the same thing can be measured inside ONE page by flicking the dial, where
the noise floor is its own: **1.010× null (4 of 10) against 1.126× real (8 of 10)**. That is
`tools/dialpairs.mjs`, and it works for any dial whose top is the old behaviour.

**The count behind it, which no machine can flatter.** `tools/farcars.mjs` counts full body steps per
body per simulation step — 1.00 before, **0.73** after, 0 frames in 1,380 where a car on the cheap
update was on screen, and the cars left out of sight for four seconds or more drove a median of 92–118
m at 8.7–10.2 m/s and all came back standing on a road. It is red on the old build and was watched
going red three ways: the old tree, a build that sets the flag and does the work anyway, and a build
whose far cars freeze.

`TUNE.farCoast` in the developer menu is the dial — the radius as a multiple of how far the view
draws. Turn it up and every car in the world is stepped exactly as it was before.

**Two things cost a run each and are in `AUDIT.md`.** The cheap update was first a method called
`coast()`, and `this.coast` was already the Breakwater road's cached point list forty lines up the
same file — every coast-road spawn in the game died, and a check about a chop shop found it. And the
re-measured baseline overturned one of the three figures this work was started on: "more than half
the remaining hitches are the game's own echo" was true before the `catchUp` fix and is not true now
(41 of 144). The tail's leading cause today is **building a chunk mesh**.
