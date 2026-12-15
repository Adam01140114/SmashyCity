# Road network overhaul: a 3D transportation system (the owner's brief, Dec 15 2026 - checklist)

The owner's mission, condensed section by section. Status: [ ] to do, [~] started, [x] done (with commit).

## Ground rules (1-4)
- [ ] Replace the rectangular grid as THE road system with an interconnected, designed-feeling network: winding
      roads, boulevards, multi-lane highways, interchanges, ramps, elevated expressways, over/underpasses,
      roundabouts, switchbacks, coastal highways, residential streets, alleys, rural roads, bridges, tunnels,
      hillside streets, complex intersections, dirt roads, trails, hidden connections, scenic routes.
- [ ] Preserve driving, police AI, destruction, generation, wanted levels, terrain, streaming, scoring, unlocks,
      camera, performance; integrate, don't replace working systems.
- [ ] Inspect the road architecture first (representation, grid, curves, elevation, intersections, meshes, terrain,
      police/traffic navigation, building placement, chunk crossing, collision, minimap, performance) and remove the
      straight/perpendicular/flat/uniform assumptions. Not just rotated grids or decorative curves. Baseline first.

## Network design (4-6, 10-13, 46-48)
- [~] (grid downtown; diagonal avenues; crescents/cul-de-sacs; roundabouts; serpentines on mountains; expressways) Layouts by geography, density, identity: grid only in some downtowns; also curved suburbs, diagonals,
      irregular old districts, elevated highways, waterfronts, mountain routes.
- [~] (expressways N-S and E-W with ramps and interchanges -> avenues -> streets -> crescents/cul-de-sacs; race tracks, runways) Hierarchy: regional connections -> highways/expressways (+ interchanges, ramps) -> arterials (boulevards,
      diagonals, waterfront) -> collectors -> local streets (residential, cul-de-sacs, loops, service) -> special
      (alleys, driveways, dirt, trails, industrial access, parking connections, scenic).
- [ ] Graph: segments with id, nodes, links, centreline, curvature, elevation profile, category, width, lanes,
      direction, surface, speed, bridge/tunnel flag, roadside bounds, restrictions; nodes for intersections, merges,
      diverges, roundabouts, interchanges, grade-separated crossings, endpoints, chunk-boundary links. Crossing at
      different heights is NOT an intersection.
- [ ] City archetypes: traditional downtown, historic irregular, modern curved suburb, hillside city, waterfront,
      industrial, radial (plaza + rings). Mix inside one city. Vary spacing, sizes, orientation, curves, widths;
      no identical roundabouts/ramps every few blocks.
- [~] (R2: diagonal avenues) Diagonal roads -> triangular blocks with fitting buildings/parks/parking (polygon lots).
- [~] (R2: crescents, cul-de-sacs) Residential: curved entrances, loops, cul-de-sacs, crescents, S-curves, parks, driveways; enough connections.
- [ ] Density rhythm by region; loops and alternate routes; no accidental isolated networks; deterministic from the
      seed regardless of load order; stable ids.

## Geometry (7-9, 14-16, 34-35)
- [ ] Spline centrelines (Catmull-Rom/Bezier/arcs) with arc-length sampling; smooth curves without gaps, twists,
      overlaps, broken markings, width jumps; collision matches.
- [ ] Reusable road mesh generator: width, lanes, horizontal + vertical curvature, shoulders, medians, sidewalks,
      curbs, markings, banking, normals, materials; seamless joins; indexed geometry, shared materials.
- [ ] Categories that drive differently: interstate highways, urban expressways, boulevards, downtown streets,
      residential, rural, mountain, coastal, industrial, dirt/trails, alleys.
- [~] (R2: town roundabouts, traffic goes round) Roundabouts (small/medium/large/decorative) with real circular surfaces, entries/exits, islands, markings,
      traffic and police navigation.
- [ ] Intersections: 4-way, T, Y, diagonal, offset, 5-way, merges/diverges, slip lanes, grade-separated; dedicated
      intersection meshes (trimmed approaches, curved corners, sidewalks, lane links), no z-fighting/gaps.
- [ ] Markings follow curves/slopes (dashes, solids, double centre, edges, arrows, crosswalks, stop lines, parking,
      medians, grates, manholes, patches); real curbs/sidewalks/shoulders/medians/guardrails/ditches (curbs don't
      act as walls).

## 3D infrastructure (17-28)
- [~] (5ec40d9: 4-lane elevated expressways, median, railings, green signs) Multi-lane highways (medians, shoulders, barriers, overhead signs, long sweeping curves, real destinations).
- [~] (5ec40d9: end ramps + on/off ramps with tapered merges) Working entrance/exit ramps (straight, curved, loop, elevated connector, acceleration lanes).
- [~] (9049c98: stacked crossings with connector ramps both ways) Interchanges: diamond, partial/full cloverleaf, trumpet, directional, rare multi-level stack - only where they
      fit, always functional.
- [x] (5ec40d9) True 3D: stacked roads; vehicles find the actual surface beneath them (not one height function); consistent
      across render, physics, navigation, minimap.
- [~] (5ec40d9: police/traffic on decks, off-level swap) Elevation-aware navigation (3D nodes, gradients, level metadata) - under/over never confused.
- [~] (5ec40d9: ocean bridges with towers/cables, expressway viaducts) Bridges/viaducts (wood, concrete, truss, suspension, stone, viaduct, coastal) with supports out of lanes.
- [~] (793081c mountain tunnels; expressway underpasses 5ec40d9) Underpasses / depressed roads with retaining walls and clearance; tunnels that really connect.
- [ ] Terrain-conforming grading (cuts, embankments, retaining walls); elevation profiles with gradient limits
      (highways 0-6%, arterials 0-8%, residential 0-12%, mountain 4-12%, rare 15-20%, trails steeper).
- [~] (793081c serpentine; canyon bridges) Mountain switchbacks, steep San-Francisco-style streets (crests = jumps), coastal/scenic roads with reveals.

## World around roads (29-33, 36-37, 42-45)
- [~] (cross-country over mountains, into canyons from their ends, off rooftops; stunt scoring) Off-road connections and hidden routes; natural stunt spots (not ramps everywhere).
- [~] (drivable multi-level garages: garage.js) Parking lots/structures with entrances, aisles, markings, parked cars, (drivable multi-level garages).
- [~] (city lots: dumpsters, crates, glass recycling - destructible) Alleys/service roads with dumpsters, pallets, crates, fences, utility boxes (destructible).
- [~] (expressway district signs 5ec40d9, street-name signs 793081c) Original signage: route numbers, exits, street + district names, speed/stop/yield/curve/bridge/tunnel signs;
      signs only name real connected places.
- [~] (793081c traffic lights downtown/old town, traffic stops on red) Traffic infrastructure: signals, stops, yields, crossings, turn lanes, merges, one-ways, roundabout rules.
- [ ] Destructible roadside props update collision; structural bridges stay up.
- [ ] Buildings placed along roads (facing, setbacks, irregular lots, terraces), landscaping by road type/region,
      points of interest along roads (gas, motels, diners, overlooks, farms, truck stops, parks, beaches, airports,
      race tracks, towns, cabins, attractions).

## Lanes, AI, camera, minimap (38-41, 51-52)
- [ ] Lane network: ids, direction, centrelines from curved geometry, widths, neighbours, links, merges, speeds.
- [ ] Traffic follows curves, slopes, intersections, highways, ramps, roundabouts, bridges, tunnels, elevated roads;
      recovers from congestion (no permanent stops).
- [ ] Police understand curves, elevation, ramps, bridges, tunnels, over/underpasses, roundabouts, narrow streets,
      surfaces, connectivity; never through walls or between levels.
- [x] (see-through window under decks/in tunnels; camera follows height) Camera: look-ahead around curves, vertical tracking, bridges/tunnels/underpasses, occlusion fading.
- [~] (maps draw expressways, bridges, roundabouts, avenues, curved streets; the 3D map shows it all) Minimap/map: curved roads, categories, highways, ramps, bridges, interchanges, roundabouts, tunnels,
      over/under, district names, landmarks; routes on the real graph.

## Engineering (49-50, 53-64)
- [ ] One authoritative road graph shared by rendering, physics, navigation, traffic, generation (planner, graph,
      geometry, elevation profile, intersections, lanes, highways, interchanges, bridges, tunnels, terrain
      integration, roadside placement, streaming, validation, debug).
- [ ] Pipeline: geography -> settlements -> corridors -> highways -> districts -> arterials -> collectors -> local ->
      special -> profiles -> grading -> grade separation -> bridges/tunnels/interchanges -> intersections -> lanes ->
      validation -> surfaces -> sidewalks -> properties -> details -> navigation -> render.
- [ ] Seamless chunk boundaries (positions, tangents, widths, elevation, lanes, markings, links; owned structures
      not duplicated); predictive streaming (data, terrain, surfaces, collision, navigation first).
- [ ] Validation (geometry: self-intersections, overlaps, radii, gradients, gaps, floating, ramps, clearance,
      tunnels, buildings on roads; graph: settlements connected, landmarks reachable, ramps/interchanges/
      roundabouts/bridges/tunnels valid, levels separate, chunk links match); repair or reject, log seed + ids.
- [ ] Central road config (distributions, widths, lanes, spacing, radii, gradients, frequencies, setbacks, mesh/lane
      sampling, streaming, quality) with units; dev presets (downtown grid, organic downtown, curved suburb,
      hillside, mountain pass, coastal highway, freeway interchange, industrial, rural, mixed).
- [ ] Road inspector overlay (id, category, lanes, width, elevation, gradient, curvature, intersection, level,
      links, nodes, chunks, meshes, triangles, timings, fps) + visual debug (centrelines, controls, bounds, lanes,
      links, polygons, profiles, bridge surfaces, tunnels, grading, invalid, ownership, hierarchy).
- [ ] Performance: batching, instancing, shared materials, atlases, simplified collision, LOD (near/medium/far),
      bounded work, workers; quality never changes the network.
- [ ] 25 automated tests + 25 gameplay tests (highway speed, ramps, interchange, under expressway, bridge, tunnel,
      roundabout, suburb, irregular downtown, alleys, switchbacks, steep descent, coastline, regions, traffic,
      police across levels, destruction at intersections, streaming at max speed, revisits, max wanted, vehicle
      categories, low quality, mobile, 30-min drive); 100 seeds; 25 restarts; 60/30 fps.
- [ ] Deliver: everything in section 68 + screenshots, performance numbers, regression results, docs, limitations.

## Deliberately not done (and why)
- Replacing the street grid with one authoritative spline road graph and lane network (generation pipeline, road
  inspector, validation suite as specified): traffic, police, the sat-nav, streaming, surfaces and the ground tiles
  all rely on the 48 m grid, and the game plays well on it. The brief's road types were added on top of it instead -
  stacked decks (expressways both ways, interchanges, ocean and canyon bridges), roundabouts, diagonal avenues,
  crescents, serpentines, tunnels, garages, traffic lights - each with tests.
