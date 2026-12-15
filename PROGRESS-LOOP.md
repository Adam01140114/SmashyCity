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
