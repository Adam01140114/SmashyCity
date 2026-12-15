# The loop: everything the owner asked for, in order (started Dec 15 2026)

The owner (Dec 15): "/loop keep working until everything I've asked for is implemented into the game". Each loop
iteration reads this file first, does the next piece, tests it (tools/game.test.js on an rsync snapshot + screenshots
looked at), pushes to main, runs `sh tools/refresh-live.sh`, rebuilds the Adam Arcade copy, and updates this file.

## The list
1. [x] PLAN-WORLD stage 1: every biome + city landmarks (f687e4d, 18bffe7, 1b9bc5b)
2. [ ] 3D driving view - the foundation for real elevation (see the decision below)
3. [ ] Terrain overhaul - PLAN-TERRAIN.md
4. [ ] The map menu as a real 3D geographic map of the area; move about / zoom with the sticks (owner, Dec 15)
5. [ ] Road network overhaul - PLAN-ROADS.md
6. [ ] PLAN-WORLD stage 2: go inside buildings and pyramids, cops on foot follow you in, police dogs
7. [ ] PLAN-WORLD stage 3: skyscrapers with elevators and stairs, cops follow you up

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
