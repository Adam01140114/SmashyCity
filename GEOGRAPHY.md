# The world is a landscape with a city on it, not a table with buildings on it

**Read this before changing anything that decides where the ground is.** It is the standard for the
geography overhaul, and it exists so that a dozen agents working at once build one world rather than
twelve. `RENOVATION.md` is the equivalent standard for how models look; this is for where things sit.

## The rule

> All terrain, transportation infrastructure, and environmental development must incorporate
> geographically coherent three-dimensional elevation variation. Perfectly flat surfaces require
> deliberate architectural or gameplay justification. Roads must support longitudinal elevation
> profiles, appropriate cross slopes, smooth vertical curvature, and natural integration with
> surrounding terrain. Visual geometry, collision geometry, navigation, and environmental placement
> must remain consistent. This requirement applies to all existing and future world-generation
> systems.

## What is already built — do not rebuild it

Measure before you write. These exist and work:

- **`city/terrain.js ground(seed,x,y)`** is a real deterministic height field: one height per point,
  worked out from the seed alone, so neighbouring chunks agree at their edges without talking. 13x13
  samples per chunk on 4 m cells, and the same samples are drawn AND driven on.
- **`ROAD={roll:[74,.45],heave:[40,.12],crown:.09,rut:4.2,dip:.05,flatten:1}`** already gives roads a
  crown, a cross slope, long roll, gentle heave, ruts, and camber that flattens into a junction
  because two crowns cannot both win. **Road cross-section is done.** Tune it; do not replace it.
- **`city/hydrology.js`** decides where every waterway's surface stands, BEFORE the land is shaped:
  still water (ocean, sound, bay, lakes, oasis) is the datum 0, and everything that flows stands above
  it and runs down to it, by a profile built out of positive falls so that it cannot turn uphill.
  Canals hold a level between locks; rivers get pools, riffles and the odd weir. `terrain.js` brings
  the land down to that surface rather than to zero, and `holdWater()` keeps the earthworks off it.
  **Nothing in world generation may assume water is at 0 any more**, and nothing may introduce a
  second answer to where it is - ask `ground()`, or `hydro(seed,x,y).z`. `tools/flowline.mjs` measures
  it: every watercourse downhill end to end, level across its width, glassy along it, and the
  shoreline a slope rather than a clip.
- **`tools/notflat.mjs`** already measures patches of ground against a plane, and ride quality.
- **`city/relief.js`** turns that height field into map ink, and every map surface reads from it: the
  minimap, the paper map and the 3D map's painted ground. Hillshade (sun in the north-west, slopes
  exaggerated), a compressed hypsometric tint whose first half is the 0-60 m band the city lives in,
  and contour lines on the big map. Baked into cached tiles on a global lattice, so neighbouring
  tiles agree byte for byte at the edge they share without talking - a map seam is the same bug as a
  mesh seam. **If you add a new map, view or overview, paint it from here rather than drawing a flat
  plan.** `tools/mapheight.mjs` holds it: the ink follows the ground, the edges agree, the picture is
  pure in seed/level/position, and the maps actually call it.
- **`city/region.js MACRO`** is the **macro scale**: the landform a city is built on, and the thing the
  districts are chosen from. It reaches the world through `relief(seed,x,y)`, the one term `terrain.js`
  already adds to every point before the shore mask and the mountains go on, so it needed no change in
  `terrain.js` at all. Three octaves (2400 / 1150 / 620 m), an amplitude that itself drifts over 4.8 km,
  and - the part that matters most - **a cone that limits how fast the land may climb away from water**
  (`rise`), after a strip of level foreshore (`quay`). Read the comments in that file before touching
  any of it: every constant is a measurement, and two of them (the B-spline on the distance field, and
  the quay) exist only because the obvious version threw the car off the ground.
  **`world.js suit()`/`HOME`** is the other half: which district belongs on which shape of ground.
  **The order is the principle - the land is worked out first, and the districts are chosen to suit it.**
  Never offset a district by a constant: a plateau with vertical sides is not geography.
- **What caps the macro scale in a city, measured, so nobody spends a session rediscovering it:** the
  bay runs down **every ninth column** of the map (`world.js zone`, `mod(i,9)===0`) and `terrain.js`
  brings the land down to the water over **three chunks**. So a city district is a 384 m strip between
  two inlets, nowhere in it is more than 4 chunks from water, and a hill that has to reach sea level at
  both ends has about 192 m to do it in. At the 10-12% a hillside street can take that is **9 m of
  macro relief in the generic city, and no more** - against 20-40 m in the starting city and anywhere
  the land is genuinely wide. Raising that ceiling means widening `TERRAIN.shore` for the city profile
  (one line, `terrain.js`) or thinning the bay columns (`world.js`, and read the warning already in
  that function first). It is not something more cleverness in `region.js` can fix.
- **...and what the mask actually cost, measured, because the paragraph above named the wrong two
  levers.** The ring field the mask is built on is quantised to WHOLE CHUNKS - a chunk with any water
  in it counts as water all over - and the bay's channel is an 11 m band down the middle of its 48 m
  chunk. So the two streets along that chunk's edges, 18.5 m from the water, were pinned to the water's
  own level for as far as the channel ran: **816 m of road at x=0 and 796 m at x=48 on seed 413, 72%
  of every shore road in the world inside a 150 m level window, and a shore median gradient of 0.00%.**
  Neither named lever moves any of that. `TERRAIN.shore` cannot: the mask is EXACTLY ZERO at those two
  chunk corners for every value of it from 1 to 8, because the zero is in the ring field and not in the
  fade. Thinning the bay columns cannot either, in the sense of moving or shortening them: a road
  beside level water is level whatever else is true, and `world.js`'s own warning about moving those
  columns still stands. What works is **measuring the fade from the water's own edge** (`world.js
  SHORE` and `channels.js CH` declare where that is, per kind of water) and shaping it like a bank
  rather than a smoothstep (`scenic.js ramp`). With `TERRAIN.shore` then shortened to **1.5 chunks from
  the water's edge** - which is 90 m from the street, against 162 m before - shore roads went to 0.62%
  of median gradient, 28% benched, and a longest level run of 248 m.
- **The price of that, so the next person weighs it rather than rediscovering it:** `tools/basins.mjs`
  measures the spread of elevation between city districts, and it fell from 17.7 m to 12.9 m (its floor
  is 16). Nothing sank - the waterfront districts ROSE, Downtown from 2.2 m to 7.2 m - because about
  five metres of that spread was never landform at all: it was the mask pressing the districts nearest
  the water flat onto the datum. The ceiling this bullet is about has gone up; the spread has to come
  from the macro landform now rather than from the mask - though NOT from its amplitude, which the next
  bullet measures and finds inert. At the old 3-chunk fade the same mask change measures 16.4 m and
  passes, so the whole of the loss is the shortening.
- **Raising `MACRO.amp` does not raise the spread, and the arithmetic says why - measured, so nobody
  spends another session on it.** Verified first: 12.9 m today, 16.4 m with `TERRAIN.shore` put back to
  3 chunks, and **4.2 m on the pre-overhaul checkout** (bf4cde1, the same sweep as `basins.mjs` section
  2 - the "10.3 m of accident" in that file's header is a mid-overhaul state, not the starting one, so
  the work has already tripled the spread). Then: taking `MACRO.amp` from `[16,60]` to `[16,90]` moves
  the spread **12.9 -> 13.2 m**. The cone DIVIDES by the amplitude - `landform = amp*level*soft(rise*w/amp)`
  - so wherever it has not saturated the height is `level*1.5*rise*w` and the amplitude cancels out, and
  in a city it never saturates. Metres to the nearest water at a district's chunk centres, seed 413:
  Downtown 24 (median), Freight yards 24, Dry lake 60, Old town / Sunset Strip / Airport 72, Orchards
  108, The Heights 120, Pine forest 120, West End 216; the largest anywhere in the city is 288.
  **So city relief is a function of distance to water and of nothing else** - `level` comes out 0.72 to
  0.81 for every district on that seed, so the swell does not tell two districts apart at all. Reweighting
  the octaves towards 620 m and raising `span` to 2.4 change it by tenths of a metre.
- **What DOES raise it is the cone, and the exchange rate is about 1.5 points of ordinary-case gradient
  per metre of spread.** Measured on seed 413, spread against `basins.mjs`'s own macro-grade p99:
  nothing 12.9 m / 10.4%; a shoulder past the quay (climb 1.3x once clear of the foreshore) 14.6 / 12.6;
  1.6x 15.8 / 14.7; 2.0x 16.8 / 17.3; `quay` 104 -> 56 m 17.9 / 12.4; `quay` 24 with `rise` 0.08
  18.1 / 10.4. The 16 m floor needs about 17% where section 3 of the same check caps the ordinary case
  at 13%, so **sections 2 and 3 of `basins.mjs` cannot both be satisfied from this file in this city
  geometry.** The two `quay` rows look cheap and are not: section 3 reads `land()`, which is the macro
  field in ISOLATION, and cannot see the shore mask multiplying it - the quay-24 world keeps a 10.4%
  macro p99 while its real shore-road gradient over 40 m goes from p99 27.7% to 40.6%.
- **The quay is what keeps a waterfront street level ACROSS its width, and that is what makes it
  immovable.** The cone's own cross slope on shore streets is **exactly 0.00% at p99 today** - the quay
  holds the hill at nothing until past them - and **10.69% at p90 with the quay at 56 m**, which is the
  whole of the rise in total shore cross slope there (p90 6.19% -> 11.03%, p99 22.3% -> 32.2%). It is
  the "road built level ACROSS its width" bullet below, measured again from the other end. `terrain.js`
  benches a street against the WATER MASK only, so the cone arrives unbenched, and `crossfall.mjs`'s own
  header records 2.44% of network median against its 3% limit to absorb it with. And the ride: `notflat`
  on the quay-56 world - the one configuration that clears the 16 m floor - reads **0.597 g rms against
  the 0.600 g limit**, with take-offs still 0.00 per km and wander 3.0 m, against the 0.543 g the suite's
  own log (`tools/.out/suite/notflat.mjs.log`) records for the tree as it stands. The spread is buyable
  there and it costs the whole of the ride margin.
- **And a picker cannot find 16 m in this land either, which is worth knowing before anyone tunes
  `suit`.** Hand seed 413's 1042 city chunks out strictly by road height, in `basins.mjs`'s own order,
  each district keeping the number of chunks it has now: **14.9 m**, against the 12.9 the pickers get.
  The land under the city already spans 1.1 to 28.7 m chunk to chunk (p1 1.7, median 11.1, p99 25.9) -
  the district means average it away, because the three biggest districts hold about a fifth of the city
  each. So there is 2 m in the picker and no more; the rest has to come from the mask, from smaller
  districts, or from benching the cone across a street so the quay can shorten.
- **A road is built level ACROSS its width, and nothing was measuring that.** Giving the shore a bank
  worth climbing tipped every waterfront street into the water - 13.73% of cross slope at the median
  and 119% at the worst, against the 1-2.5% camber in the budget below - and `geography`, `notflat`,
  `curb`, `lanes` and `alignment` were all green over it, because every one of them measures ALONG a
  road or over a patch. `tools/crossfall.mjs` is the instrument now, and `terrain.js` reads the water
  mask at the road's own centre line so the carriageway is benched and the batter is left outside it.
  **Bench ACROSS the nearest road, never along it**: doing both axes at a crossroads makes a level pad,
  and a level pad on a grade is a step - it put the car in the air at 816,1732 on the first try.
- `city/hills.js`, `mountain.js`, `canyon.js`, `coast.js`, `pass.js`, `divide.js` are hand-authored
  landform districts that override the field in their own area. They are the proof the field can be
  overridden locally; they are not the general system.
- **`city/rail.js railGround`** is the worked example of infrastructure that MOVES THE EARTH rather
  than following it, and the pattern to copy for anything else that should (a canal, a motorway, a
  runway). The line is surveyed to its own gentle profile - the natural ground low-passed over 140 m,
  which is what a ruling gradient is - and the ground is cut and filled to meet it, with batters sized
  off the real drop to the country beside it, a cess drain, and the crossing roads carried over on
  ramps of their own fill. Measured over seed 413/7/4242: **0.80% median and 2.29% at p90, against
  1.51% and 16.15% for the roads in the same places**, which is the rail row of the gradient budget
  below. `tools/rail.mjs` sections 3-5 hold it there. Do not give the railway a second height system.
- **`city/alignment.js corridor`** is the same idea for ORDINARY ROADS, and the two are deliberately
  separate because a railway and a street are surveyed to different rules - but neither may grow a
  second height system, and this one is wired into `terrain.js under()` in one place, under the same
  `e` the crown and the roll are measured from, so the earthwork and the road surface cannot disagree
  about where the road is. Where the land does not suit a road it is CUT through high ground, FILLED
  over low ground, or simply followed, and which of the three is decided by the land: the design
  surface is a band pass of the natural ground between about 48 m and 150 m, and how much of it is
  used comes off the natural gradient over 48 m - nothing at all under 5.5%, everything over 15%. On
  seed 413 that is **19% of the road network in cut, 18% on embankment and 63% following the ground**,
  the deepest cut 3.1 m and the tallest embankment 1.9 m, with a drainage channel at the toe of a cut
  and none beside an embankment. Relief over a 480 m SQUARE of district is unchanged to within 1.7%
  (31.7 -> 31.1 m, 146.2 -> 146.2 m); along a single 480 m LINE it falls where that line lies on a
  road, which is the work doing its job - measure a neighbourhood as an area, never as a line.
  Three things about it are structural rather than tuned, and worth knowing before you change any of
  it. The design surface is a **field over the plane, not a profile belonging to a road**, so two
  roads that pass close to each other agree about the ground between them instead of benching it twice
  (the bug below, in the market bypass) and the two streets at a crossroads are continuous by
  construction. The corridor **cannot reach past `REACH`** from a centre line against a 48 m street
  grid - 20.2 m while the carriageway was 13.2 m, 23.5 m now it is 19.8 m (Dec 30 2026). `REACH` is
  `ROAD_EDGE + 13.6` and the half-chunk is 24 m, so the carriageway cannot go past a 10.4 m half
  width without the corridors of two facing roads meeting in the middle of the block and benching it
  grid, so no road can grade past the middle of its own block: "do not flatten a neighbourhood for one
  road" is geometry here, not vigilance. And the graded slope lands **tangentially** on the ground it
  meets at both ends, which is the whole of "no seam" - measured at 0.065 of gradient change over
  20 cm against 0.350 for a version deliberately built to land at an angle.
  `tools/cutfill.mjs` holds all of it.
- **`alignment.js roadDistance` knows where the curved streets are now, and until it did they were
  painted stripes on off-road ground.** `terrain.js under()` lays a road's crown, roll and wheel tracks
  at the distance that function returns, and it knew the 48 m grid and the diagonal avenues and nothing
  else - so every crescent, cul-de-sac, sweep, scenic bend and bypass rode the OFF-road detail, the
  term the height field adds precisely because nobody drives there. It was getting worse with every
  improvement to the terrain's grain. Measured along the streets' own centre lines, roughness in the
  4-12 m band - the body's resonance at a street speed - fell from **108.7 mm to 31.9 mm** on a
  crescent and 36.9 to 15.6 mm on a scenic bend, with grid streets unchanged to the tenth of a
  millimetre. The geometry comes from `roads.js overlays()`, which is already in the logical frame;
  the distance is to the CENTRE line and divided by the street's own half width, as `bwCoast` does.
  **The coast town is deliberately not asked** - it crowns its own streets off `bwNear`, and asking
  `overlays` for a coast chunk calls `plan()`, which lays the town out on ground that does not exist
  yet: the stack overflows on the first sample.

## The measured problem (seed 413, before any of this work)

A 480 m straight run, elevation range, by zone:

| zone | range over 480 m |
|---|---|
| **Downtown** | **14.4 m** |
| **Sunset Strip** | **14.4 m** |
| The Heights | 10.1 m |
| West End | 9.7 m |
| Cathedral Woods | 82.4 m |
| Snowcap Divide | 130.2 m |

And the profile table that causes it:

| biome | amp | wave | max grade |
|---|---|---|---|
| **city** | **5** | **520** | **2.9%** |
| **windmill** | **1.4** | **600** | **0.7%** |
| military | 9 | 600 | 4.5% |
| desert | 38 | 500 | 22.8% |
| medieval | 38 | 540 | 21.1% |
| snow | 78 | 900 | 26.0% |

**The city is not flat because elevation is missing. It is flat because the city's only elevation is
ONE swell of 5 m spread over 520 m.** A change that slow is invisible from a car: you never crest
anything, nothing is ever hidden, and the horizon sits still. The fix is not simply a bigger `amp` —
that makes one bigger invisible swell. It is **more scales of variation**, which is what sections 3
and 24 of the brief are about.

## The four scales, and what each is for

Combine them; never apply unrestricted noise to vertices.

| scale | wavelength | amplitude | what the player notices |
|---|---|---|---|
| **Macro** | 800–3000 m | 20–120 m | which district is above which; a skyline seen from a ridge |
| **Intermediate** | **80–300 m** | **4–18 m** | **a street climbing, cresting, and dropping away. THE MISSING ONE.** |
| **Local** | 15–60 m | 0.5–3 m | embankments, sloped lawns, a depressed yard, a raised property |
| **Micro** | 2–12 m | 0.01–0.1 m | already done by `ROAD` - crown, rut, heave. Do not add more. |

Variation must itself be varied: some streets climb their whole length, some fall into a valley,
some stay level while the land around them does the work. If every street is a sine wave you have
replaced one artificial world with another.

## Gradient budget

Tuning references, not engineering law. Smooth every transition between gradients - an abrupt change
in slope launches a car, and `tools/notflat.mjs` counts take-offs for exactly that reason.

| road | gradient |
|---|---|
| ordinary cross slope (camber) | 1–2.5% (built: `crown:.09`) |
| downtown | 0.5–4% |
| suburban | 1–6% |
| rural | 1–8% |
| hillside street | 4–12% |
| exceptional steep street | 12–20% |
| rail | gentler than any road it crosses |

## Elevation is not roughness

**This distinction is non-negotiable and it is the easiest way to ruin this update.** A highway can
climb a mountain and still be glass-smooth. Increasing geographical depth must never increase
surface roughness on a paved road.

| surface | elevation | roughness |
|---|---|---|
| highway | broad, sweeping | very smooth |
| downtown street | subtle, continuous | very smooth |
| residential | gentle, varied | smooth |
| countryside | rolling, pronounced | slightly uneven |
| mountain road | dramatic | smooth to moderate |
| dirt road | organic, irregular | moderate |
| field, forest floor | naturally varied | rough |

## The ground is not the only surface — `city/layers.js`

`ground(seed,x,y)` answers ONE height per point. The world has more than one: 345 places on seed 413
have a second drivable surface over the first — an expressway deck, an ocean bridge, the Skyway, a
pier, the arch over Copper Gorge — and a parking garage has **four**, stacked on the same thirty
metres of land. They are `span` items (`city/roads.js`), and `roads.js deckFloor()` is what puts a
body on one of them: every car, walker and pedestrian carries `a.floor` (the surface height, above the
ground under it) and `a.deck` (which surface), and `physics.js`, `walker.js`, `foot.js`, `traffic.js`
and `motorists.js` all run off those two. **So the engine stacks surfaces. Do not build a second
mechanism for it.**

`city/layers.js` is the single authority on everything *around* that answer, and it is where a new
question about vertical layers belongs:

| | |
|---|---|
| `covers(o,x,y,pad)` | is this point inside a deck's footprint — the same test as `deckFloor` |
| `spanAt(o,x,y)` | the absolute height of its surface there — the same as `deckAt` |
| `deckGrade(o)` | the deck's **own** gradient, which has nothing to do with the slope of the ground under it |
| `stack(items,x,y,G)` | **every** surface over a point, lowest first, the ground included |
| `headroom(items,x,y,G)` | how much open air there is over the ground — `Infinity` under open sky |
| `pierces(o,decks,gnd)` | does this thing stand on the lower ground and grow up through a deck |
| `clearUnder(b,gnd)` | the generation-time rule that stops it, run on every chunk by `world.js generate()` |

Three rules that come with it:

- **Ask `headroom()` before you put something tall anywhere.** Nothing did, which is why 30 trees on
  seed 413 grew through a bridge deck. `clearUnder` now stunts them at generation time, the same move
  `alpine.js` already makes at the treeline, but a generator that asks first makes a better world than
  one that gets corrected afterwards.
- **A deck is a second surface only where something could be under it** (`layers.GRADE`, 1.5 m). Every
  deck comes down to meet the road at both ends; over that last stretch it *is* the ground, and the
  kerbs, coins and grass at an abutment belong to the same grade as the deck.
- **One formula, one place.** The shear/shiftY footprint algebra used to exist in four copies that each
  re-derived it, and one of them — `World.place()` — had the x pad missing, so `near()` could drop a
  leaning Skyway span at a grid-cell boundary. `tools/layers.mjs` asserts `layers.js` and `roads.js`
  still agree point for point, so they cannot drift apart silently.

`tools/layers.mjs` is the check. It also **measures and reports what is not fixed**: a deck's height is
interpolated between samples taken on its *centre line*, while the ground under it is a full
two-dimensional field with its own cross slope, so where a ramp comes down to grade the land still cuts
up through the last metre of road. That needs an embankment under the ramp, which is `terrain.js`'s to
give.

## Flat is allowed when it is a decision

Building foundations, interior floors, loading docks, a junction surface, a bridge deck, a parking
structure. Each one local. One flat construction requirement must never propagate across a district.

**Write it down or it is a loophole.** Every deliberate flat is listed in [`city/flats.js`](city/flats.js)
as `FLAT_BY_DECISION`, with what it is, why it is level, whether it is terrain or structure, and - the number that actually
matters - **how far the flattening extends beyond the thing that needs it**. A runway has to be level;
the county does not have to be level because there is a runway on it. It is a data module with no side
effects, so `tools/notflat.mjs` and `tools/geography.mjs` can read it without running anything, and
`flatAt(seed,x,y)` says whether a patch of ground is a declared exception. `tools/flatbydecision.mjs`
holds both halves: that the declared flats ARE flat, and that ordinary terrain just outside them is
still ordinary terrain. **Add an entry with its reason rather than loosening a check.**

The airfield is the worked example, and the one that proves the "each one local" clause is not
decoration: the strip fills its 3 x 3 chunk area, and a batter has to fit between the threshold and
the city's own road. A level platform with no room for one puts a 230% step on that road. What works
is that the airfield sits in a dry lakebed - a basin, which is a LANDFORM and not a construction
flat - and only the pavement itself is engineered level.

**And the strip's length is worked out from the street beside it, never typed** (`city/airport.js`
`APT_CLEAR`). It was written out as 10 m in from each edge when a road's half width was 6.6 m, leaving
3.4 m for the batter; `ROAD_EDGE` went to 9.9 m on 2026-12-30 and those two numbers stayed, so the
threshold and the carriageway ended up touching to a tenth of a metre. `room` then refused the
platform any deviation in the strip's last 10 m and the formation was dragged down to the lakebed
over the runway's own last 16 m: 19 of 44 runways with a step over 40%, the worst 72.5%, and a car
driven down one at 34 m/s left the ground by 9.27 m. **A layout number that does not read the width
it depends on is a fault waiting for somebody to change that width.** `tools/runway.mjs` is what
watches it now.

## What "done" looks like for a piece of this work

1. The thing you changed is **measured**, before and after, with numbers in your report.
2. **Visual geometry and collision geometry agree.** If the ground moved, what the car drives on
   moved with it, and so did everything standing on it - buildings, props, traffic, pedestrians,
   spawn points, collectibles.
3. **Chunk edges still agree.** The height field is deterministic from the seed for a reason: two
   neighbouring chunks must not need to talk to produce the same edge. No seams, no steps.
4. You **drove it** - `tools/look.mjs`, street level, not only from above, and at night as well as
   noon. An aerial screenshot cannot show you what this update is about.
5. Performance measured against the baseline, not assumed.
6. `./tools/suite.sh` is the manager's job, not yours; run the checks named in your brief.

## How the car meets the ground (built - do not rebuild it)

Three things decide whether the geography is **felt** rather than merely seen, and they live in
`city/physics.js`, called once from `game.js Getaway.terrain()`:

| | |
|---|---|
| `axlePose(a,gnd,G)` | the contact plane under the WHEELS: body pitch and roll, the grade along the car and across it, and `lift` - how far the axles sit above the point under the middle |
| `slopePush(a,grade,cross,h)` | gravity along the surface. `CLIMB_PULL` 14 along the car, `GROUND_PULL` 9 across it - the climb is free to steer against and the camber is not, which is why they are not one number |
| `crestLift(a,grade,v,h)` | leaving the ground: v squared over the radius of the crest against gravity (`SEPARATE` 18), and when it goes it keeps the vertical speed it had, v times the grade, and arcs |

**Every one of those reads a SPAN, not a point.** That is where "elevation is not roughness" is
enforced, and it is not a detail. `ground()` interpolates 4 m cells as triangles, so its height is
continuous and its **slope steps at every triangle edge** - seven and a half of them a second at
30 m/s. A sample under the middle of the car reads those steps as real. A car standing on two axles
2.8 m apart does not, and neither does anything that asks `axlePose`.

The rule this replaced read the per-frame change in the ground's rate of climb, which is the speed
times that step in slope. Against the hills this update put in, it would throw a car off an ordinary
straight road **10.6 times per kilometre at 30 m/s**, one of them on a road whose ground is gentle -
while a 90 m hill crest taken at 94 mph did nothing at all. Measured, both ways round, on seed 413.

So: **make the world as hilly as the four scales allow. Do not make a road's surface rougher to do
it.** `tools/notflat.mjs` holds the world's half of that and `tools/ridefeel.mjs` holds the car's.

---

## The intermediate scale, as built (city/terrain.js)

The table at the top of this file said the city's missing scale was 80–300 m. It is in now. What it is
made of, and the three measurements that shaped it, because each one was a wrong turn first:

| layer | what it does | where |
|---|---|---|
| `swell [wave, amp]` | the district scale, 0..amp, aperiodic | `swell()` |
| `mid [wave, amp]` | 80–300 m, grained and warped: a street climbs, crests, drops out of sight | `midRelief()` |
| `braid` | a second octave at 42% of `mid`'s wavelength, along the same grain - ridges with spurs | `midRelief()` |
| `fine [wave, amp]` | the short end of the band, isotropic | `midRelief()` |
| `vary` | how far apart two neighbourhoods differ in HOW HILLY they are | `midRelief()` |

**A product of sines is the one shape a landscape may never be made of.** What the city had was
`6*(1+sin(x/82)*cos(y/86))`: a chessboard of identical hills 515 m apart, in every city, in every
seed, with nothing else between 5 m and 520 m. The elevation was never the problem.

**Blend grain directions with a PARTITION OF UNITY, never an average.** Averaging three independent
noise fields to pick a ridge direction throws two thirds of the amplitude away, because three fields
rarely agree: measured, the blend only ever came out between 0.14 and 0.44 of its range, so a 9.5 m
layer delivered under 3 m of relief. All that version did was raise the mean and steepen every shore.

**Measure the new layer from the level of the land around it, not from the bottom of its own range.**
A layer that only ever adds height jacks the whole city up by half its amplitude, and the water mask
brings whatever height it finds down to the water over a fixed distance - so a higher mean is a
steeper bank on every coast in the world, and a shore bank is already the steepest tarmac there is.
`SINK` is where in 0..1 of the noise "the surrounding level" sits; the land then eases onto a soft
floor (`LAND`) rather than being clamped at the water, because a clamp is a crease in the slope and a
crease is a ramp.

**Slow fields must be memoised per lattice cell, or the field costs five times what it did.** Counted
exactly, by counting lattice hashes rather than timing anything: a height sample was 15.3 hashes
before these layers, 76.6 with them, and 16.6 with a one-cell memo per field (`octave()`). Every one
of these fields is slower than a chunk is wide, so the 169 samples of a chunk's height grid land in
the same cell over and over and ask for the same four corner values. The memo is a cache and not an
approximation - `rnd(s,i,j)` depends on nothing but its arguments - so the world is unchanged. Two
call sites that alternate must not share one: sharing the swell's memos with the warp's cost all of
the benefit.

### Elevation is not roughness, and here is how to tell them apart

Do not argue about it - take a spectrum. `scratch: spectrum.mjs` samples the height along the same
straight roads `notflat` drives, removes the straight line (that is GRADE, not roughness), and reports
millimetres rms per wavelength band, with a layer in and out of the same tree. Over 34 roads, these
layers against no layers:

| band | without | with | change |
|---|---|---|---|
| 4–12 m | 128.1 mm | 127.5 mm | −0.6 |
| **12–30 m** (the 1.4 Hz body resonance at 30 m/s) | **199.0 mm** | **198.4 mm** | **−0.6** |
| 30–60 m | 321.6 mm | 322.7 mm | +1.1 |
| 60–140 m | 458.9 mm | 471.4 mm | +12.5 |
| 140–400 m | 1743.9 mm | 1507.0 mm | −236.8 |

That is what a geography layer should look like: nothing in the band the car resonates at, a little at
the scale a street crests on, and less at the scale the sine lattice used to fill. If a new layer puts
millimetres into 12–30 m, it is a road surface and not a landscape, whatever the amplitude says.

## Buildings are built ON the landscape (section 12), and what that means in code

A building is never tilted to match a slope. It stays upright and the LAND is made up to meet it -
which is what foundations, plinths, stepped footings, quoined corners, retaining walls and terraced
approaches are for. `city/third.js` stands anything solid and wide on the highest ground round its footprint and
fills the gap with a plain grey slab; `city/civic.js groundworks()` dresses that gap, and
`tools/groundworks.mjs` holds it to four things that each photograph perfectly when they are wrong:

1. **No daylight under it.** Measured against the lowest ground round the WHOLE rim of the footprint,
   walked at about 1.2 m - not at the four corners.
2. **No gap at the top.** Whatever the stack of courses or tiers comes out as, the last one has to
   reach the underside of what it holds up, by construction rather than by arithmetic that happens to
   land there.
3. **Nothing outside the footprint.** Nothing drawn in a chunk mesh has collision.
4. **Varied, and the same twice.** Keyed on `mix()` of the POSITION, so two foundations on one street
   are not the same wall - and a pure function of it, because a chunk mesh is built once and kept.

Adjacent properties do not share a ground height and nothing makes them: every height comes from a
`ground()` sample at the point it is drawn at. In chunk 7,48 of seed 413 (Sunset Strip) the four
shops on one block stand at **13.5, 13.1, 11.2 and 10.9 m**, with a market stall at 10.0 between
them - four levels inside 48 m, each with its own plinth making up the difference to the pavement.

### The HIGH side of that rule was still four corners, and the bench ran between them

Point 1 above says it in as many words - *"the lowest ground round the WHOLE rim of the footprint,
walked at about 1.2 m - not at the four corners"* - and `city/civic.js lowRim` carries the mutation
argument for it. **Only the low side had ever been given it.** The height the building is SET at, which
is where its floor, its threshold, its stoop, its door art and its "press E" prompt all come from, was
the maximum of four corner samples, written out twice: `city/third.js` where it builds the mesh and
`city/inside.js padTop` where the door is placed.

Four corners survived a flat world. It does not survive a benched one. The street-level work put a
bench along the building line **parallel to a building's front**, so the crest of that bench lies
BETWEEN the two front corners and the four-corner maximum never sees it. Measured on seed 413 over the
630 enterable buildings in `tools/doorway.mjs`'s sweep, as *the ground at a building's own door, less
the floor that door is cut into*:

| | worst | doors above their own floor | over 0.3 m |
|---|---|---|---|
| four corners, `bf4cde1` | 0.052 m | 17 | 0 |
| four corners, today | **0.979 m** | 45 | 6 |
| the whole perimeter at 1.2 m | 0.112 m | 4 | 0 |

The worst was Meridian Tower at 360,552 - 22 m square, level to a centimetre on its four corners, with
the ground at its own front door **0.98 m above the floor**. Its threshold was below grade, so
`stoopOf` built a flight going DOWN while the ground climbed over it: a walker following the steps
sank into the bank and stepped **0.67 m** back up at the wall, which is what `tools/doorway.mjs` was
red about. Worst step on the walk in is **0.14 m** now, against a ceiling of 0.6.

One function answers it: `city/inside.js standing(seed,o)` returns `{z, lo}` - the floor and the lowest
ground under the rim - cached on the item, and `city/third.js` imports it rather than working it out
again. `padTop` is its top. The predicate is `levelStanding`, which is `third.js`'s own, every term of
it; `padTop`'s copy had been missing `o.block` and the flat-topped types, which agreed on the enterable
buildings it was ever asked about and would have agreed on nothing else.

## Street level: the pavement is part of the road, and it was not benched with it

A carriageway benched across its width leaves a street section that is not. Measured over the 6,144
cross-sections of the city chunks in a 19x19 sweep of seed 413, gradient across the strip, against
`bf4cde1` (before the overhaul):

| strip | median | p90 | p99 | worst |
|---|---|---|---|---|
| carriageway (chunk edge to `roadEdge`) | 2.74% -> **2.68%** | 10.22 -> 10.49% | 18.21 -> 16.48% | 25.85 -> 40.23% |
| **footway** (`kerb` to `kerb+footway`) | 3.52 -> **4.33%** | 10.69 -> **16.64%** | 19.29 -> **51.56%** | 26.11 -> **72.49%** |
| **verge** (behind the footway) | 3.21 -> **5.30%** | 10.27 -> **19.73%** | 17.81 -> **34.55%** | 26.14 -> **49.57%** |

The carriageway is where it was. The pavement behind it is on the batter: at the 99th percentile it
fell from a one-in-five to a one-in-two. That is the number behind "pavement floating on nothing" in
`tools/kerbline.mjs`, and it is worth knowing where it comes from, because **two files already
disagree about how wide a road is**:

- `city/alignment.js GRADE.platform` is **`ROAD_EDGE + 4.6`**, 14.5 m today and 11.2 m before the road
  was widened - "carriageway, kerb and footway: the built
  platform, all at the road's level". The earthworks hold the whole street section.
- `city/terrain.js under()` starts the off-road detail AND the water-mask bench fading at
  `TERRAIN.roadEdge` = **9.9 m** (it was 6.6 until Dec 30 2026), and has them fully handed over by `TERRAIN.detailFrom` = 14 m. At
  the back of the footway (11.13 m) the bench is already two thirds gone.

So where the alignment corridor is doing nothing - which is 63% of the network, the land that is
gentle enough to be followed - the footway rides the hillside while the tarmac beside it is level.

**FIXED.** `terrain.js` now fades the off-road detail and the water-mask bench over `PLATFORM` ..
`REACH` - 11.2 m to 20.2 m - and both of those are **alignment.js's own numbers**, exported from the
file that already owned them, so there is no third answer to how wide a road is. They are read through
GETTERS on `TERRAIN` (`platform`, `detailFrom`) because the two files are an import cycle and a const
read at module-body time would be in its temporal dead zone - the same trap `alignment.js`'s own
`var natural` records.

Measured over the same 19 x 19 sweep, seeds 413 and 4242, before the overhaul / with the disagreement /
now:

| p99 cross slope | pre-overhaul | the disagreement | now |
|---|---|---|---|
| carriageway | 18.61 / 17.39% | 18.85 / 17.09% | 17.56 / 17.20% |
| **footway** | 19.86 / 18.07% | **42.42 / 23.43%** | **26.50 / 20.04%** |
| verge | 19.69 / 17.10% | 31.65 / 30.31% | 35.24 / 33.47% |

Three things came with it, and each cost a measurement:

- **The verge is the price, and it is the right price.** The planting strip sits at 11.13-13.73 m -
  OUTSIDE `GRADE.platform`, which is carriageway + kerb + footway. By the earthworks' own definition
  it is the top of the batter, and benching the footway makes the batter steeper: the bench now holds
  the centre line's value out to 11.2 m instead of 6.6, so there is 70% more to give back over a run
  that only grew 22% (7.4 m to 9 m). The run cannot grow further - `REACH` is the furthest the
  earthworks may reach, and 24 m is the middle of the block.
- **The built platform has to stop at the water, or widening it builds a wall.** The bench reads the
  mask at the centre line for every point of the platform, which is fine until the water is closer than
  the platform is wide. Seed 413 at 879,1176: a river channel starts 15 m from the centre line, so the
  back of the footway was given the height the land has 15 m from the water and the bank out of the
  river went from 0.98 -> 4.36 m over four metres (85%) to 1.85 -> 7.30 (136%). `tools/flowline.mjs`
  calls a bank over 120% a wall and went red. The benched distance is now blended back towards the
  point's OWN distance over the last platform's width of room; it costs a second reading of the mask
  and only within two platforms of water, where the blend is exactly 1 at the point it switches on.
  After: the worst bank in the world is **0.478**, against 0.846 before any of this and 1.360 with the
  platform widened and no guard, and the three banks that had started falling INTO the water are gone.
  `tools/cutfill.mjs`'s "no fill in the water" went 0.15 m to 0.03 m with it.
- **Nothing was measuring the pavement, which is why this shipped.** `tools/crossfall.mjs` measured 4 m
  either side of the centre line - the carriageway and nothing else. It now measures the carriageway,
  the footway and the verge, and holds the footway to the CARRIAGEWAY rather than to a number of its
  own, because the point is that they are one platform. The tail is not the statistic: the footway's
  p99 is 2.1-2.2 times the carriageway's on every version of this world including the pre-overhaul one,
  because those samples are mountain streets where the land past the kerb really is a face. The median
  and the p90 separate cleanly - footway minus carriageway, median +0.86 pre-overhaul, +1.59 with the
  disagreement, +0.87 now; p90 +0.70, +9.68, +4.13 - and both bars are red on the tree as it was and
  green on the frozen `bf4cde1` checkout.

### What IS fixed, and the rule that comes out of it

**A pavement follows the ground across its width as well as along its length.** `city/curb.js`
drew the edge course behind the kerb as a single chord from the kerb's top to its own ground 1.76 m
back. `ground()` reads the 4 m sample grid as triangles, so its slope steps at every grid line and a
1.76 m strip straddles one: the chord is buried at the middle. The old answer lifted the outer edge
until the slab cleared the midpoint, which bought that at the price of floating it - up to **29.3
cm** above its own ground over 1,992 kerb runs on seed 413, worst of all at a dropped kerb, because
a crossing or a drive starts the chord 12 cm lower and the lift is twice the difference.

Subdividing ACROSS, by the same error-driven rule the run already used along its length, takes the
worst float to **11.2 cm** and the 99th percentile from 13.3 cm to 8.1 cm. It is nearly free: 1,846
of the 1,992 runs are level enough for one bay and are exactly the geometry they were, 44 take two
and 102 take four, which is 25% more pavement quads over the sweep. Four is where the ladder stops,
measured: eight bays buy 11.2 cm down to 10.1 and cost another fifth of the quads, because what is
left at that point is not the width of a bay - the edge course starts at the kerb's TOP, 15 cm above
the road, so where the land behind the kerb has already fallen that far the pavement's inner edge
stands above its ground by the height of the kerb. That is a kerb, not a floating slab.

## The harbour had two water tests and both were wrong about it, in opposite directions

The coast town south of the start (`city/breakwater.js`) is the one piece of water in the world that
is neither a band across a chunk nor a block of chunks: it is a bay with a headland, a cove, a
breakwater across its mouth, and - on the third of seeds whose `region().kind` is 0 - a channel
running north into the town. There are two fields in this repository that ask "how far is the water",
and before this work **neither of them knew where that harbour was**:

| | what it thought | what follows |
|---|---|---|
| `terrain.js` shore mask (`WATERY`) | there is NO water in the coast town at all | the city's hills stood at their full height right at the harbour's rim |
| `region.js` cone (`world.js WET`) | the WHOLE 17 x 12 chunk town is water | `reach` was 23-31 m across the first street inland, so `cone` was 0 and the macro landform was **exactly** 0 for as far as the coast ran |

Measured, seed 4242, the first street back from the town (`y = -432`, `x = -296..96`): **0.666 m of
elevation over 392 m** - a dead-level corridor, and the longest one left in the world once the bay's
816 m had been fixed. Seed 26, the same street at its west end: **20.70 m of ground 169 m from the
harbour**, against 3-7 m before the overhaul.

Both are now one declaration. `world.js SHORE` already said where each kind of still water starts
inside its chunk (`in`/`axis`); it now also accepts a **free shape** (`at`), a function that answers
the distance itself, and `breakwater.js bwShore` is that function. `world.js waterNear()` is the one
place that asks it, and **both** ring fields read it: `terrain.js rings()` and `region.js ring()`.
`world.js wet()` asks `bwWet` which of the town's chunks really hold water instead of saying "all of
them". After: the same 392 m carries **4.12 m** and the geography sweep's worst level run is no longer
anywhere near the coast.

Four things about it that are not obvious and each cost a measurement:

- **The distance is read at chunk CORNERS only, and that is what makes it safe.** `sea()` is a
  minimum of distances to the shore curves, so it has creases where the minimum changes hands, and a
  crease in a distance field is a crease in the mask is a ramp the car takes off over. Both ring
  fields already sample at 48 m corners and interpolate, so the creases fall between lattice points
  and are smoothed exactly as every other water's are. Do not hand an analytic shoreline straight to
  a per-point mask.
- **The declared distance goes in AFTER the ring search, never before it.** The loop runs while
  `v===S`, so pre-setting `v` switches the ring search off. On seed 413 at `-568,-256`, where a lake
  sits one chunk west, that made the lake invisible and turned a 12.4 m bank over 56 m into **8.7 m
  over 8 m** - a 180% step between two road samples 2 m apart, 71% before. A short circuit that is
  also a guard will bite.
- **A district that shapes its own ground is not shaped by the mask.** `bwHeight` already brings the
  town's land down to its own harbour, which is why `Breakwater` is not in `terrain.js WATERY`. Letting
  the mask in as well is two answers to one question: 512 road points over tolerance on 63 of 100
  seeds. So `terrain.js` wraps `waterNear` in a test that stops at the coast; `region.js` does not,
  because a *distance* must be continuous everywhere even where some callers ignore it.
- **The cap is `14 * B`, and that is not a round number.** It is exactly `region.js MACRO.reach` and
  more than `terrain.js TERRAIN.shore[1]`, so both callers have already saturated by the time the
  function stops answering. A cap that is not one of those is a step in the ground at the cap.

### A road may not carry its own idea of where the road it leaves is

`breakwater.js` has always said "a branch starts and ends at the main road's own height where it
leaves it", and applied it to the ridge road and the gravel track. The **jetty** was outside that
list: it began at the constant quay height `Q = 2.2`. That only ever agreed with the main road while
the town's edge street was low enough for the coast road to get down to the quay inside its 12%
limit. With the city behind it standing 20 m up, the road arrived at the junction at 4.8 m and the
jetty still said 2.2 - and the ground can only be benched to one of them, so it **buried the other's
tarmac by 2.94 m**. The rule now runs over every branch and tests whether the end is actually on the
main road (within 10 m), so nothing can be left out of it again. Measured over 100 seeds: the jetty's
worst was 2.94 m, now 0.38 m - the pre-overhaul figure to the centimetre.

### The earthworks go on before a town is cut into the land, not after it

`terrain.js height()` used to run `railGround` and `aptGround` over a ground that `bwHeight` had
already benched to the coast's own roads, while `breakwater.js` was handed `baseHeight` - the bare
height field, before those earthworks - to pin its junctions to. An airfield's basin reaches 60 m past
its own area, so a field in the block next door **filled the coast's edge street by up to 0.91 m after
the coast road's end had been pinned to the land without it**: 1.13 m of disagreement on 4 of 100
seeds, hidden behind the jetty's assertion. The earthworks now go on first, `town()` is the one place
that applies them, and `useBase` hands breakwater.js that same function - so the height the file
builds and the height the town lays its roads on are the same arithmetic rather than two copies of it.

### The land falls faster along x than along y, world-wide, and this overhaul doubled it

Not the coast's, and not fixed here, but measured while evaluating whether the airfield's runway
should be turned 90 degrees. Over 196 mid-block places on a 144 m lattice, the natural ground's fall
over 124 m (`under` with `e=1e4`, so no road surface in it):

| seed | along x | along y | before the overhaul |
|---|---|---|---|
| 413 | 4.00 m | 2.06 m | 2.34 / 1.78 |
| 4242 | 3.66 m | 1.47 m | 2.19 / 1.83 |

A landscape should have no preferred axis. **It is not `midRelief`, and that was worth four minutes to
settle rather than carrying the guess on.** Measured by taking each layer out of the tree in turn, seed
413 / 4242, the same one-sided fall over 124 m:

| | along x | along y | ratio |
|---|---|---|---|
| as it stands | 6.27 / 6.07 m | 2.21 / 1.87 m | 2.8 / 3.2 |
| `midRelief` OFF | 5.19 / 4.67 | 0.57 / 0.81 | **9.1 / 5.8 - worse** |
| the macro landform OFF | 4.59 / 3.36 | 1.72 / 1.38 | 2.7 / 2.4 |
| the district swell OFF | 5.03 / 4.77 | 1.76 / 1.35 | 2.9 / 3.5 |
| **the shore mask OFF** | **3.21 / 2.50** | **2.49 / 2.24** | **1.29 / 1.12** |

Taking `midRelief` out makes the bias WORSE, because it is the near-isotropic layer that was diluting
it. Taking the shore mask out collapses it. **The preferred axis is the water's**: the bay runs down
every ninth COLUMN of the map (`world.js zone`, `mod(i,9)===0`) and the land climbs away from water and
is level along it, so a world whose still water runs north-south falls along x and not along y. The
overhaul doubled it because the overhaul gave the land something to climb with - the same 15-40 m that
made every fixed-length fade in the world into a wall.

That makes it a question about the MAP, not about the noise: a bias in `midRelief` would be a corduroy
grain and this is a drainage pattern, which is what a landscape with parallel inlets has. Fixing it
means breaking the bay's column rule into something that runs both ways - and `world.js`'s own warning
about moving those columns still stands. **Do not reach for `midRelief`'s GRAIN angles for it**: they
are near enough perpendicular (0.42 and 1.94 rad), the partition between them is about even, and the
measurement above says they are not what is doing it. **And do not design anything around the bias
while it is there** - see the runway note in `AUDIT.md`.

---

## A region's handover is a gradient, and every one of them was a fixed length

**Read this before changing any hand-authored region's fade, and before reaching for `join`.**

Every hand-authored region ends the same way: `base + (own profile - base) * fade(distance from the
boundary)`. The fade is a smoothstep over a **fixed** run - 36 m at the pass's gates, 90 m at the
divide's, 85 m at the frontier's ends, 38 m and 80 m at `terrain.js`'s own seam flattens, 26 m across
the Heights' cutting, 52 m at the valley mouth. A fade is a gradient: a smoothstep's steepest point is
**1.5 x drop / run**. While the country outside a region stood at 2-5 m and the region's own road at
12, every one of those runs was right.

The macro landform (`region.js MACRO`) left **15-40 m** of country standing outside the same seams and
touched none of those numbers, so each became a wall. `earth.js valleyHeight()` was the first one found
(46% at the valley mouth, fixed by making the run follow the drop, worst 0.459 -> 0.269). It was not
one bug. It was six sites of one bug:

| site | before overhaul | after | ceiling | what fixed it |
|---|---|---|---|---|
| `terrain.js` seam flatten, y=864 (pass's north gate) | 0.283 | **0.429** | 0.32 | run follows drop |
| `terrain.js` seam flatten, y=3168 (mesa's north gate) | 0.252 | **0.355** | 0.34 | run follows drop |
| `terrain.js` seam flatten, frontier's ends | 0.195 / 0.267 | **2.910** | 0.22 / 0.30 | the hold's reference (below) |
| `hills.js` cutting, bridge abutment | 0.303 | **0.441** | 0.34 | cross-bench the deck's ground |
| `divide.js` east gate | 0.237 | **0.353** | 0.35 | nothing - see below |
| `earth.js` valley mouth | - | 0.459 | 0.35 | run follows drop (already done) |

`region.js join(drop, run)` is the one statement of the fix: the run grows with the drop at a declared
`LEAN` of 0.19 and is **never shorter** than it was, so a region over gentle country is exactly the
region that has always shipped. LEAN sits at the top of the 12-20% exceptional band on purpose - a pass
that tops out at 19% is a better road than one at 8%.

### Two things `join` is not, both paid for

- **It is not a cure for a steep NEIGHBOUR.** Lengthening a fade cuts the handover's own gradient
  (`(h-base) * fade'`) and at the same time **exposes more of the ground it fades into** (`base' *
  (1-fade)`). Where that ground is itself steep, a longer run is worse. The pass's SOUTH gate is that
  case: `under()` alone climbs **0.345 m per metre** out of Bluewater Bay at (0, 436) on seed 59, with
  the pass's own profile at 1% weight, and no run length can hide it. Shortening the run to 10 m does
  hide it on the centre line (0.352 -> 0.281) **and puts a 19 m step in four metres on the boundary
  street at -48,434** - which `tools/pass.mjs` cannot see, because it drives the centre line.
  *Measure a neighbourhood as an area, never as a line* applies to the fix as well as to the fault.
- **It needs a drop that varies SLOWLY with position.** `run` appears inside the fade, so the fade
  carries a term in `d(run)/dx`. `divide.js`'s `bed` carries that region's 113-170 m peaks at
  wavelengths of 19-76 m, and the field outside it carries a 10 m hill in 14 m. Measured, three ways:
  joining every edge took the worst metre from 0.353 to **5.072** (seed 61, x=1725); the east edge
  alone to **1.188** (seed 6, x=2459, where `run` swings 143 m -> 224 m across fourteen metres);
  gating the drop by `(1-ridge)` so the peaks cannot reach it, to **2.733** (seed 14, x=965), which is
  earth.js's own warning about the shared saddle at the west gate arriving exactly as written.
  **`divide.js` therefore does not use `join`, and must not.**

### A landform is not an earthwork, and the water hold has to be able to tell

`hydrology.js holdWater()`'s still-water hold asks *"is the ground here, before anything graded it,
already down at the shore's own level? then still water near it keeps it there."* The ground it is
handed is the one `under()` recorded - **the field before the mountain, the hill and the gorge are put
on it**. So a serpentine benched 18 m up a massif whose foot stands at 0.6 m read as 18 m of fill on a
beach and was dragged back down (seed 20: 18.28 m at one sample of the mountain road, 15.54 m at the
next - 67.8% of grade on a road whose own survey is held to 15% by construction), and 12 m of seam
flatten at the end of the frontier road read the same way and fell 11.64 m in a single metre (seed 14,
291%, on ground the world calls `road` right up to it).

`terrain.js` now hands that hold **the natural ground plus what geography has since added**: the
landform delta (`formedAt`) and the seam flatten (`h-raw`), and pointedly not the railway's or the
airfield's fill, which is the thing the hold exists to detect. Where there is no landform and no seam -
most of the world - both terms are zero and the hold behaves exactly as it did.

### A deck is level across its width and the ground it lands on has to be too

`hills.js` reads its `toe` at the sample's own y, which is what makes the block's east and west
boundaries seamless - and what carries the field's **cross** slope at those boundaries right along the
block. That was 2% of crossfall before the macro landform and **13.5%** after it, and the avenue's
bridge is surveyed on its centre line and cannot follow a cross slope: off the east abutment, in the
near wheel track, the deck stood 0.165 m above the ground beside it (44.1% across a 0.5 m sample pair,
5 seeds in 64, every one of them at x=-443.5 and not one anywhere else). The carriageway is benched
**across** its width where the bridge lands, faded out in x clear of both abutments so the block's
boundaries still hand over at the field's own height. `buried` went -0.157 m to 0 with it. This is the
embankment under the ramp that the `city/layers.js` section above says terrain owes a deck.

### ...and the Skyway's two ramp feet are the second place that owed one

The Skyway's deck was given a cross-width clearance earlier today: `skyHeight` takes a smooth maximum
of the ground across the deck's own half width, let in as the deck rises (`sstep(lift/ATGRADE)`). That
is right wherever the deck is **in the air** and it cannot work where the deck is **at grade**, which
is where the burials were: at a ramp foot the deck meets the street, so the gate takes the clearance
to nothing and the height falls back to the ground under the centre line of a structure 15 m across.
On the 6-9% of cross slope the land under those two ramps now carries, that is up to half a metre of
uphill lane inside the hill. It reported *lane burials 18 → 0* and it was true at that moment with no
margin at all: the tightest lane in 64 seeds cleared the ground by **1.1 cm**, and terrain work since
pushed two seeds 8 and 9 cm under.

Measured over 64 seeds, 2,944 spans, at the lane offsets the check uses:

| | buried lanes | worst | buried at the parapet line | tightest tip lane |
|---|---|---|---|---|
| no clearance, no bench | 15 | 0.551 m | — | — |
| clearance only (as found) | 2 | 0.090 m | 5 | **-0.090 m** |
| clearance + bench | **0** | — | **0** | **+0.157 m** |
| `bf4cde1`, before the overhaul | 0 | — | 0 | — |

The bench is `city/skyway.js skyGround`, in terrain.js's earthworks chain beside `railGround` and
`aptGround` and handed `baseHeight` for the same reason they are. It adds the difference between the
base field on the deck's centre line and the base field here - identically zero on the centre line, so
it puts no step down the middle of the carriageway and keeps whatever crown, roll and detail the point
already carried. Its weight is `city/layers.js benchWeight`: **1 across the deck, battered out over
5 m, and 1 where the deck is at grade, gone by the time it stands `ATGRADE` clear.** That is exactly
complementary to the deck's own `sstep(lift/ATGRADE)` - where the deck declines to lift itself clear,
the ground levels itself instead - so one number governs both ends of the handover.

Two numbers that decided the shape:

- **The apron is 8 m, not 10.** It has to reach past the end stations, because a deck flush with a
  cross-sloping street is a step in the kerb lane for a car arriving on it. Ten would put the far end's
  fade at y=434, and `terrain.js` hands the land over to the mountain pass at **y=432** and returns
  before the earthworks run at all - a bench still fading there is a step in the ground on a region
  line, which is the one thing a bench must never leave behind. Eight closes the window at 432 and 48.
- **The bench changes no measured smoothness.** Worst 1 cm step over its own slope through the whole
  corridor: 0.00248 m with the bench and 0.00248 m without it, the same sample. Worst along-y grade
  break over 1 m: 1.0935 either way, the same sample, and outside the window. Across x the bench adds
  0.008 to a pre-existing 0.4975. `tools/layers.mjs` went 84 → 79 pierced deck samples.
- **It costs about 4% of a chunk grid, inside its band only.** `skyGround` runs once per vertex of
  every chunk grid with `y` in 48..432, right across the world, and the corridor is 25 m of that. Five
  alternating pairs on a shared machine: +2.3 to +5.1%, 1.38 → 1.45 ms a chunk grid quiet, 1.61 → 1.68
  busy; nothing outside the band. A cheaper column test in front of `skyX` was tried twice and thrown
  away - once inside the noise, once (with the per-seed bound memoised in a mutable object) **slower
  than doing the work**. Benchmark both halves of a guard before keeping it.

The remaining 79 are the expressway ramps and the bridge abutments, which `city/layers.js` has been
naming as owed the same treatment since it was written. They are still owed it.

### A terrain change finer than 4 m is not a change

`terrain.js ground()` interpolates a lattice of `TERRAIN.cells` per chunk - **4 m triangles**. Nothing
written into `height()` survives below that: the mutation that cut the Skyway bench's batter from 5 m
to 1 cm, which ought to be a wall round the deck, came back with the corridor's worst step and worst
grade break **identical to the unmutated tree to five decimal places**, because the mesh samples the
vertices either side and draws a straight line between them. The same lattice is why a road's grade is
constant in 4 m runs and changes in steps at the facet edges, which is what `tools/gradient.mjs` means
by *"grade falls 0.167 per 4 m facet"*. Two consequences worth keeping:

- A shape narrower than about 8 m cannot be relied on to appear in the ground a car drives.
- A mutation test on a terrain term has to mutate its **magnitude**, not its **sharpness**. Sharpness
  is thrown away before anything can measure it.

## A district is a street pattern, not only a place on the hill

`HOME` in `city/world.js` says what GROUND each district likes to sit on. It had no counterpart
saying what each district is BUILT like, and the consequence was measurable: `city/network.js
plan()`, which decides how big a city block is, had **no per-district term in it at all**. Downtown
and the Old town were planned by identical code. What differed between them was only which landmarks
happened to fall where and how contiguous a district's chunks happened to be - and both of those are
reshuffled by any change to the ground, because the district pickers read the ground.

So there is now a second table beside `HOME`, read the same way:

```
GRAIN   Old town .12 | Downtown .22 | Sunset Strip .38 | Pine forest .44 | The Heights .47
        Orchards .50 | Dry lake .60 | Freight yards .76        (anything else: .35)
```

One number per district, 0 to 1: **how coarse its street grain is** - how much of it is built as
blocks joined to the next one along, with the cross street between them never cut. `network.js` is
the only reader and works three levers out of it, none of which knows a district by name:

- `span` - the longest a through block may run, which is also **how a candidate is scored**, so the
  band's through road goes to the district that wants one rather than to wherever the longest
  buildable stretch happened to fall. That scoring is the part that makes the grain a property of
  the district instead of an accident of the landmarks.
- `gate` - how willing a district is to carry a through road at all. A district that declines it
  does not cost the band its road: it **passes to the next candidate**, so the grain decides where
  the long blocks are without changing how many there are. `tools/network.mjs` counts them with a
  floor of 100 and there is not much room above it - 166 now, 199 before any of this.
- `joins` - the chance the cross street between two blocks is never cut, decided **per street** down
  each column, so consecutive uncut streets run three and four blocks together. This is the
  low-noise half: a district has hundreds of cross streets and only a handful of through blocks.

**A long block belongs to one district.** It is laid in the longest stretch of its candidate that is
one district, and does not run on past the boundary. That single leak was most of what used to make
every district merge at the same rate: a block starting in the freight yards carried the freight
yards' block size 300 m into the old town, and put about a quarter of the old town's blocks inside
somebody else's long block.

Measured, six seeds, 6,448 city blocks (`tools/districts.mjs`, which asserts all of it):

| district | grain | blocks joined | mean block |
|---|---|---|---|
| Old town | 0.12 | 16% | 1.27 chunks (61 m) |
| Downtown | 0.22 | 30% | 1.71 (82 m) |
| Sunset Strip | 0.38 | 34% | 1.69 (81 m) |
| The Heights | 0.47 | 50% | 2.59 (124 m) |
| Freight yards | 0.76 | 54% | 2.41 (115 m) |

Before this existed the same sweep read 34, 34, 34, 39, 36 on seed 413.

**The grain is the intent, not the share.** The share follows it along one line, `rate = 14 + 59 x
grain`, to within about nine points - and the residual is real rather than something to tune away: a
district's blocks also have to fit between the water, the highway rows and the landmarks, so the
same grain buys a different number of joined blocks on different ground. The freight yards are cut
up by the bay and under-deliver; The Heights sits on the most unbroken ground in the city and
over-delivers. That is why the check asserts the ORDER and the per-seed spread as the mechanism, and
holds the line only as a slack calibration guard.

**It moves no district.** The grain is read after a chunk's district is decided and feeds nothing
that decides one: over 13 seeds and 5,733 blocks within 10 chunks of the origin, the count of blocks
per district is identical, district for district, with the grain in and with it out. Changing `HOME`
or `suit` is a different job with different checks (`composition`, `basins`, `geography`), and the
two tables are independent on purpose.

---

## The water level is a FIELD, and a field may not step at a chunk edge

`hydrology.js` decides where every waterway's surface stands and `terrain.js under()` brings the land
down to `W.z + W.bank` with a **per-point** mask. That makes the water level exactly as dangerous as
the distance field the breakwater section above is about: anything that steps in it is a wall in the
ground, at full height, between two adjacent samples.

`hydroOf()` opened with a short circuit - a chunk whose zone declares its own ditch (`CH['Canal
town']`, `axis:'v'`) returned `{z:0}` and never reached the corridor blend, whose own comment promises
*"there is no x anywhere at which the valley floor steps"*. So the one boundary in this world where two
different waters meet was the one place that promise was switched off. Measured, seed 4242: the Tulip
fields / Canal town edge went `6.201 -> 0.000 m` across one metre and the ground fell 139.95% between
two road samples; at 48,-2856 a Grand canal standing at 14.90 m met a canal town's ditch at 0.00 and
the road **dropped 16.16 m in four metres - 403.95%**, which is worse than anything `geography.mjs` has
ever reported and is outside its sweep window. Over seeds 413, 7, 2 and 4242 there were **373 chunk
edges** carrying a jump of more than 5 cm in a tenth of a metre; there are now none, and the worst
reading left is 0.025 m, which is a lock.

The rule that comes out of it, and it is general:

- **A declared local value goes in AFTER the continuous field, never before it.** The ditch's own
  business - how much of a point is open water, and its foreshore - still belongs in that branch. Its
  LEVEL never did: a canal town sits IN the valley its neighbours are in, and now reads the same blend
  they do. Where a canal town is itself on a waterway column, that column's kind is `town`, which has
  no reach, so `colZ` is 0 and the level is the sea's exactly as before.
- **Sweep every chunk edge, not the ones you expect to be interesting.** `tools/flowline.mjs` section 6
  walked chunk edges *along a reach*, in y only - and a canal town has no reach, so it never looked.
  Section 6b sweeps 58,926 edges on both axes over three seeds in 1.5 s and knows nothing about what is
  on either side of them.
- **Sample it a tenth of a metre apart.** A lock drops its whole head over `WATER_STEP` = 11 m, which
  at the biggest declared head is 0.25 m per metre. At 1 m spacing a legitimate lock and a 25 cm step
  look the same; at 0.1 m the lock contributes 2.5 cm and a step contributes all of itself.

## A deck is a `bridge` everywhere now, and `surface()` asks `layers.js` rather than keeping a list

`World.surface(x,y)` used to carry five hand-written bridge tests - a medieval river, a chocolate
river, the Grand canal, a canal town's ditch, Bluewater Bay - each of the form
`z==='River'&&u>15&&u<33?'bridge':'road'`, and every span-carrying generator written afterwards had to
remember to add a sixth. `city/canyon.js crossings()`, which throws a 30 m deck across every gorge,
did not: a canyon bridge came back as `road`, so `tools/geography.mjs`'s "a deck is a structure, not
terrain" exemption - keyed on `surface==='bridge'` - could never fire at one, and it reported the gorge
wall 30 m under the deck as a 355.98% cliff on the road.

`World.spanOver(x,y)` asks `layers.js` the one question instead: does an open span cover this point
with at least `ATGRADE` (1.5 m) of clearance over the ground? `surface()` upgrades a `road` - and only
a `road` - to `bridge`. Every span-carrying generator is covered at once, including ones written
tomorrow. `ATGRADE` is doing real work: over the crossing at 672,2678 the answer is `bridge` for the
full 30 m of deck and `road` again on the rim, where the clearance has fallen to 0.47 m and the deck
IS the ground.

Measured over seeds 413 and 4242: worst 2 m step on a road **355.98% -> 55.79%**, p99.9 51.27% ->
41.49%, and the exemption's own meter 1.40 km (0.8%) -> **3.22 km (1.9%), cap 10%**. Watch that meter
rather than the rule: if it climbs towards the cap, the thing being excused has stopped being bridges.

## The last level run in the world is the `grain` gate, not the mask

`tools/geography.mjs`'s worst level run is 339 m at 380,-45 -> 383,293 (Freight yards, seed 4242) -
0.82 m of height change over a third of a kilometre, against a 300 m limit. Measured on both trees and
decomposed, because it has been handed on twice as a mystery:

| | pre-overhaul (bf4cde1) | now |
|---|---|---|
| that 339 m | 6.97 m | 0.82 m |
| **the same street over 1000 m** (383, y=-300..700) | **7.08 m, and 2.0-2.9 m flat for 900 m of it** | **11.85 m** |

So the overhaul did not flatten this street - it un-flattened it, from a kilometre of dead level at
2.3 m to a real profile with a 15.5 m hill in it. What is left is the residue, and two things make it:

- **Shortening `TERRAIN.shore` from 3 chunks to 1.5 removed the bank, not the plain.** The plain was
  always level: it was the water mask pressing the land onto the datum, and what broke the run into
  192 m was the 6.8 m bank falling into it. Put `shore` back to `[3,8,6]` and the 339 m reads 4.38 m
  again, with the same level plain underneath. The point is 67 m from the Bluewater Bay channel in the
  next chunk column but one - this run is a shore road in all but name, the same family as the bay's
  816 m that this work fixed, and it is NOT inland.
- **With the mask out of the way the natural field is what is left, and there it is nearly flat.**
  `k` is 0.99, `relief()` is **exactly 0** (the macro cone's `quay` holds it at nothing within ~104 m
  of water - "city relief is a function of distance to water and of nothing else", above), and
  `midRelief`'s own `grain` gate reads **0.09 to 0.26** along the run against 0.43 to 1.00 along the
  hill 200 m further north. `grain` multiplies the whole intermediate layer, and its own comment says
  what a low value is for: *"exactly what the rest would give: a plain, on purpose"*. A city profile
  declaring `mid:[280,24]` delivered 1.16 m over 339 m there.

**So the lever is `grain`, and it is in `city/terrain.js midRelief()`, one line.** Both obvious moves
were measured on a copy and both cost the same thing - they raise the city's mean, because `grain`
multiplies `(h-SINK)*A` whose mean is positive, which is the "a higher mean is a steeper bank on every
coast in the world" trap `SINK` exists for:

| | the 339 m | the same 1000 m | the city's mean along it |
|---|---|---|---|
| as it stands | 0.82 m | 11.85 m | ~8.5 m |
| `grain` floored at 0.35 | 1.69 m | 11.96 m | ~11.2 m |
| `vary` 1150 -> 520 for the city | 4.38 m | 15.86 m | ~15.0 m |

Whoever takes it: raise the floor under `grain` **and lower `SINK` to pay for it**, so the layer gets
its amplitude back without the city rising, and re-measure `notflat`, `geography`, `crossfall`,
`basins` and `flowline` before believing it. `vary` at 520 breaks the run properly and is the bigger
change to the world's character. Neither was applied here - the file belongs to the terrain work.

**And the worst 2 m step is now a real one.** 55.79% at 864,66 (Fernwood, seed 4242) - a road climbing
1.1 m every 2 m for forty metres. Identical on the pre-overhaul tree, so it is nobody's regression, and
it is a road that wants benching or routing round.

### ...and the `grain` gate now has a floor, with SINK raised to pay for it

The section above is right about the cause and wrong about the remedy in one word: it says to **lower**
`SINK` to pay for the floor, and `SINK` is where in 0..1 of the noise the surrounding land sits, so
lowering it RAISES the mean. It has to go up. Applied and measured, floor alone then floor with SINK at
0.40, against the tree as it was:

| | as found | `grain` floored at 0.35 | ...and SINK 0.34 -> 0.40 |
|---|---|---|---|
| the 339 m run (seed 4242, x=384) | 0.88 m | 1.74 m | 1.84 m |
| `geography` worst level run anywhere | **339 m (RED)** | 274 m | **282 m, limit 300** |
| `crossfall` all roads, median | 2.45% | 2.59% | 2.49% |
| `notflat` body | 0.487 g | 0.543 | 0.517 (limit 0.6) |
| `tools/pass.mjs` worst metre | 0.352 | 0.373 | **0.341** |
| `tools/divide.mjs` steepest | 0.3533 (RED) | - | **0.3407 - GREEN, limit 0.35** |
| 4 m facet kink on city streets, p99 | 0.126 | 0.130 | 0.116 |
| `basins` district spread | 12.8 m | 12.8 | 12.4 (floor 11) |

`LEAST = .35` in `midRelief()` is the floor, written as `LEAST + (1-LEAST)*grain` so the hilliest
neighbourhood is exactly the one that always shipped and the flattest is a third as hilly as its
neighbour rather than dead. The floor costs the ride 0.056 g and SINK gives two thirds of it back; it
costs `basins` 0.4 m of district spread and seed 413's mean ground 1.4 m, and it buys the end of the
last dead-level run in the world and - unexpectedly - a green `divide.mjs`, because raising SINK takes
height off the country standing outside that region's gate.

**What this does NOT buy is the 4 m facet kink**, and the next section says why not.

## The 4 m facet kink is a shore bank read by a benched carriageway at a crossroads

The sharpest fall in grade between one 4 m facet and the next, along the lane the traffic drives
(`motorists.js roadGrade`, the function the brow rule reads), on ORDINARY city streets - the
hand-authored regions, the water crossings and the Heights' own hill taken out and named, because every
one of those is a cliff on purpose and reads the same on the pre-overhaul tree:

| | pre-overhaul (bf4cde1) | as found | now |
|---|---|---|---|
| median | 0.005 | 0.006 | 0.006 |
| p90 | 0.015 | 0.025 | 0.025 |
| **p99** | **0.032** | **0.139** | **0.116** |
| max | 0.096 | 0.235 | 0.278 |
| over 0.063 (motorists.js's own calibration) | 0.1% | 3.1% | 2.8% |

**It is the water mask, and nothing else.** Taking the mask out of the tree puts p99 back to 0.034 and
over-0.063 to 0.0%; taking the macro landform out changes it by nothing at all; `midRelief` and the
district swell only matter through the height the mask multiplies.

**And the mechanism is a bump at every crossroads on a street near water.** `terrain.js` reads the mask
at the road's own centre line wherever there is a carriageway - that is what benches the street - and at
a junction the partition between the two axes lets the sample point slide back towards its own x. On a
street 5 m off the centre line that is 5 m further from the water, so the mask is bigger and the land is
higher. Measured along the street at x=-384, seed 4242 (`d` is the mask's distance in chunks):

```
  y      ground   grade    d       sx    sy
  452    3.140           0.385   1.00  0.00      mid block: read at the centre line
  468    3.147    0.00   0.385   1.00  0.00
  480    4.703    0.15   0.484   0.06  0.95      the junction: read at its own x
  492    3.190   -0.07   0.385   1.00  0.00
```

A **1.5 m hump, 16 m long, at every junction**, and 0.287 of grade change across one facet. The same
shape at 53,-248 on seed 413 is exactly the brow `tools/gradient.mjs` names.

**It is geometry, not a bug to find.** A carriageway benched level across its width, meeting at a
crossroads a cross street that must climb the same bank, cannot have both: the junction either takes the
main street's level (and the cross street gets a pad and a step as it leaves) or its own (and the main
street gets this hump). The size of either is `the offset from the centre line` x `the bank's gradient`,
and the bank out of a bay is 35%.

**Four levers were measured and all four are blocked. Do not spend a session re-measuring them:**

| lever | what it does to the kink | why not |
|---|---|---|
| project both axes fully (no partition) | p99 0.139 -> **0.262** | worse: it trades the hump for a step leaving the junction, which is the 816,1732 launch the partition was written for |
| blend the two axes' mask VALUES instead of their positions | 0.139 -> 0.139 | identical: the compromise is in the distance, not in where it is evaluated |
| widen or narrow the partition's 14 m run | 0.139 -> 0.157 at best, max 1.86 | the displacement grows with the run |
| `TERRAIN.shore` 1.5 -> 2.5 chunks (a gentler bank) | 0.139 -> **0.094**, crossfall 2.44 -> 2.14, basins 12.8 -> **15.6** | and `geography` goes red three ways: a **524 m** level run at x=0, 58% of shore road benched against a 30% limit, shore median gradient 0.25% against a 0.5% floor. It is the bay's 816 m coming back. |

So the kink is proportional to the shore bank's gradient, the bank's gradient is set by how much land
has to come down to the water in 72 m, and 72 m is what keeps the waterfront streets from being a
tabletop. **`tools/gradient.mjs` is red and stays red**: its brow rule goes green only below about 0.154
of drop, the world's worst ordinary street brow is 0.167 (it was 0.194 before this work), and the only
lever that reaches it fails three
other tests the other way. Reported, not hidden, and no threshold moved.

The 48 m grid-line sweep AUDIT.md asks for after any change to a fade or a bench says the same thing
from the other side: every grid line over +/-1200 m of seed 413, worst 2 m step, filtered to road -
median 2.60% -> 2.55%, p99 32.3% -> 29.9%, and the ten worst places are the same ten (the north
coast's documented handover residue at y=870, 342% on the pre-overhaul tree and 311% now). **No step
was introduced on the street grid by any of this.**

### The 55.79% at 864,66 is NOT pre-existing - it is the seventh site of the `join` bug

Carried here as "identical on the pre-overhaul tree, so it is nobody's regression". It is not. The same
four metres, seed 4242, `ground()` at x=864, y=64..68:

| | heights | worst 2 m step |
|---|---|---|
| pre-overhaul (bf4cde1) | 1.97 2.06 2.15 2.24 2.33 | **9.14%** |
| now | 11.27 11.83 12.39 12.95 13.50 | **55.80%** |

x=864 is the seam between the valley and the divide, and the shape there is `terrain.js height()`'s
shared-saddle flatten: `h*(1-smooth(772,812,x)*smooth(974,954,x)*smooth(108,32,|y|))`. The y taper
brings about 28 m of country to nothing over 76 m, and 1.5 x 28 / 76 = 0.55 - the measured number to two
places. It is the same fixed-length fade as the six sites `join` already fixed, at a seventh site nobody
listed, and it only became a wall when the macro landform left 15-40 m of country standing there.

**It is not fixed here, and the reason is worth writing down rather than rediscovering.** The taper's
run cannot simply grow: `|y|<108` is also the gate that routes a point into `valleyHeight` or
`divideHeight`, so lengthening the taper inside the gate puts a step at the gate, and lengthening the
gate changes which region owns hundreds of metres of ground on both sides of the saddle. The fix is to
lift the flatten OUT of that branch and apply it to `h` before the region routing, the way the y=864 and
y=2016 seam flattens already are, and then give it `join`. That is a change to a shared interface two
hand-authored regions read, and it wants its own session with `earth.mjs` and `divide.mjs` in front of
it.

---

## A fit decides a share, and it only decides it for the list and the land it was fitted on

**Read this before touching `HOME`, `fit` or `suit` in `city/world.js`.** `HOME` says what ground each
district likes; `fit` turns that into a score; `suit` draws one district out of a weighted lottery. The
part that was not obvious, and that cost half the starting city's shops, is that **a district's SHARE
is not in that table at all** - it falls out of the WIDTH of its tolerances measured against the SPREAD
of the ground it is scored over, and against WHO ELSE is in the lottery. Change either and the shares
move, with the table untouched.

Both of them were changed, and nobody noticed because the check that would have caught it was watching
something else.

**1. A fit for one option list is not a fit for another.** The tolerances were fitted on `world.js`'s
eight-entry `areas`, and over the world's own population that list is good: 10.1-15.0% a district
against the 12.5% a blind pick gave (Downtown 25%, it is in the list twice). **The starting city does
not use that list.** `region.js layouts` hands the same scores five districts, and over the same world
population those lists come out:

| list | measured share, scores read raw | blind |
|---|---|---|
| layout 0 | Sunset Strip **4.5%**, Old town 50.7%, Pine forest 12.9%, Orchards 22.6%, The Heights 9.4% | 20% each |
| layout 1 | Sunset Strip **4.8%**, Downtown 33.2%, Old town 20.2%, The Heights 17.7%, Orchards 24.0% | 20% each |
| layout 2 | Old town 38.9%, Freight yards 15.6 x2, Downtown 16.9%, Dry lake 12.9% | 20% each |

Nothing about the land does that. The narrowest tolerances in the table lose whenever the field changes.

**2. A fit over the world is not a fit for the start.** Score the same lists over the land round the
origin instead of the world's and layout 0 on seed 413 gives Sunset Strip **0.8%**; layout 1 on seed 77
gives The Heights **59.6%**. The start stands higher and steeper than the map - the hill's own gradient
is 0.083 at p85 there against 0.050 world-wide - and the tightest tolerances fall off fastest.

Together those cost the starting city **half its shops**: 2,347 shop items over a fixed window of 13
seeds x +-10 chunks before the overhaul, **1,131** after it. Sunset Strip carries 57% of the city's
shops and the districts that replaced it are in the `rural` list, which places none.

### What fixes it: balance the scores against the land nearby, do not refit the table

Refitting `HOME` cannot work - there are four option lists and every neighbourhood in the world has a
different population, so one table of absolute tolerances cannot give all of them the right shares. So
`suit` now **balances**: for whatever list it is handed, it works out the multipliers that make that
list come out over the 81 blocks round this one in **the shares a blind pick would have given it**, and
then lets the land decide which of those blocks each district gets. Repeated proportional fitting, 60
rounds, one loop over the one table; no district is named in it.

What that buys, and why it is the right shape rather than a patch:

- **The arrangement is still the land's.** Inside the window the ordering by height and by slope is
  untouched, so Downtown still takes the valley floor and The Heights still takes the hillside. The
  elevation spread between districts (`tools/basins.mjs`) went **12.4 -> 13.2 m** with the order
  unchanged, because each district now concentrates on the ground it likes instead of several piling
  onto the same band.
- **Every district turns up everywhere in its own proportion, however the ground falls** - a hilly
  region's flattest blocks become its airfield and its strip, a flat region's steepest become its
  Heights. "Nothing is ever lost" stops being a hope.
- **It cannot rewrite what the world is made of**, which is what the fit was there to protect:
  `tools/composition.mjs`'s biggest single zone went **15.2% -> 13.9%** against its 22% ceiling,
  towards the 12.5% a blind pick gives rather than away from it.

### The window must not straddle two populations

The starting region and the rest of the world are two populations with two different lists, and a
window that crosses the boundary spends a district's share on blocks its own list never decides.
Measured: with the boundary ignored, **Downtown came out at 4.2% of a starting city whose blind share
is 15.8%**, because the lower ground just outside suits it better and the balance handed it that
instead. The window therefore counts only samples on its own side of `region.js district()`'s boundary -
region.js's own function, asked rather than copied - and falls back to the whole window where too
little of its own kind is in reach. Pooled over 33 seeds, every district of every layout then holds
0.81 to 1.17 times a blind pick's share of its starting city, against 0.15 to 2.24 without it.

### The numbers that chose the window

`step` is 3 chunks because that is the lattice the generic picker decides a district on, so the sample
IS the population for that path - and a block centre is `3k+1` chunks, which is never the every-ninth
column the bay runs down. An earlier 5-chunk step did sample it, and a ninth of the window being water
that no picker is ever asked about inflated the narrow districts: **Sunset Strip came out at 31% of the
city.** `reach` was measured over the same fixed window, and against the errand contacts at the 33
starts `tools/bigscore.mjs` reads:

| window | shop items | errand contacts |
|---|---|---|
| +-432 m | 2,055 | 182 |
| **+-576 m (built)** | **2,080** | **233** |
| +-864 m | 1,944 | 230 |
| before the overhaul | 2,347 | 195 |
| scores read raw | 1,131 | 241 |

It costs nothing a player can feel: cold chunk generation is 2.6-3.1 ms a chunk with the balance and
2.6-3.2 ms without, which is the same number on a machine running a swarm. A bare `zone()` sweep with
nothing else in it is 6.6x slower, and that is the figure to quote at a check, not at the game.

### ...and the airfields, which turned out not to be the same story

The hand-over said the start had lost nearly all its airfields - `Dry lake` has the tightest slope
tolerance of the eight and three quarters of its blocks become an airfield. Measured per BLOCK rather
than per chunk (a district is decided on a 3x3 block, so counting chunks counts the same decision nine
times), over the 673 blocks the generic picker decides within +-60 chunks of the start on seed 413:

| | Dry lake family | Airport alone |
|---|---|---|
| before the overhaul | 16.0% | 10.4% |
| scores read raw | 14.1% | 6.7% |
| balanced | 14.1% | 6.8% |

**The family holds its share; what moved is the split between a Dry lake and an Airport**, and that is
`zone()`'s own 3-in-4 conversion, which measures 67-69% on all three trees against the 75% the rule
states. The +-18 chunk figures that made it look dramatic (57 Airport chunks before, 9 after) are
**77 blocks** - one sample of seven, where one standard deviation is three blocks. Over 13 seeds the
whole airfield family at +-18 reads 5.25% before, 4.28% raw and 4.33% balanced. Measure a district in
blocks, and measure it over more than one seed.

---

## An earthwork that goes on AFTER the shore mask escapes it

`under()` multiplies everything it builds by the mask that brings the land down to the water - the
macro landform included. `terrain.js height()` then applies `town()` - the railway's and the
**airfield's** earthworks - on top of the finished ground, outside that multiplication. So an
airfield's basin held the land at the field's own level right up to a lakeshore, and the only thing
between that and a wall was `hydrology.js holdWater()`'s still-water hold, whose gate is a **fixed
0.6 m of natural height**. On a 6% shore that is ten metres of ground, so the whole of a 3.9 m basin
came off over six: **a 71.22% drop between two road samples 2 m apart at 1152,574 on seed 413**
(`tools/geography.mjs`'s own worst, and its argmax).

Three things were measured before the fix, and two of them are wrong turns worth not repeating:

| | the 71% step | `flowline` shoreline max | `flatbydecision` pavement |
|---|---|---|---|
| as found | **71.22%** | 0.391 | steepest 2.14% |
| widen the hold's own window with the drop (`join`'s rule, applied in `holdWater`) | 24.5% here, but the argmax moved to **57.55% at 576,422** - it pulls harder the deeper the fill, so it moves the cliff up the bank instead of removing it | - | - |
| credit the bowl to the hold's reference and nothing else | 8.9% | **0.989**, and still water at a river mouth 0.336 -> **5.338 m** off the datum (its own tripwire is 6) | 2.14% |
| gate the whole of `town()` by the mask | 15.4% | 0.391 | **4.32%**, and the worst runway kerb-to-kerb 5.2 -> 10.6 m |
| **gate the BASIN only, inside `aptGround`** | **15.4%** | **0.391** | **1.72%** |

**The basin is a landform and the pavement is an earthwork, and the fix is that distinction.**
`city/flats.js` already says it in as many words - *"a playa is a basin, and a basin is a LANDFORM,
not a construction flat"* - and GEOGRAPHY.md says the same about a mountain's peak. So:

- `airport.js aptGround(seed,x,y,h,base,lay)` takes the mask as a term. `lay` multiplies the basin's
  weight only. The **pavement is not gated**: a runway has to be level, so the platform below simply
  has more of the difference left to make up, capped by `room` exactly as it always was. That is why
  the pavement's own steepest gradient came out 2.14% -> **1.72%** rather than worse.
- `lay` is the mask's own shape (`scenic.js ramp`) over the mask's **shortest declared run**,
  `TERRAIN.shore[0]` = 1.5 chunks. Never longer than the run the land itself got, so the earthwork has
  finished handing over before the land has: **there is no second bank in it**, which is what
  "a two-stage mask is a crest" warns about.
- The basin is also handed to the hold as a landform (`aptBasinAt`, a one-slot hand-over like
  `formedAt`), so the hold stops trying to remove the part that is left.

Measured over seeds 413 and 4242 (`tools/geography.mjs`): worst 2 m road step **71.22% -> 56.98%**,
p99.9 42.64 -> 42.39%, network gradient median / p90 / p99
unchanged to the hundredth. `flowline` unchanged in every line. `notflat` 0.00 take-offs/km, 0.517 g
rms, wander 4.7 m - all three identical. `crossfall` median 2.50%, footway +0.87 / +4.16 against
1.20 / 6.50 - unchanged. `basins` 13.2 m. The 48 m grid-line sweep over +-1200 m of seed 413: worst
2 m step median 2.43 -> 2.40%, p90 14.61 -> 14.59%, p99 29.59 -> **29.03%**, max identical and the
same ten places. **No step was introduced on the street grid.**

**And the new worst is the pass's own west flank, which is pre-existing and better than it has ever
been.** 56.98% at 128,528 (Cedar Pass, seed 413) is one 2 m pair of a sustained 50-57% climb up the
gate's flank. The same two samples on the frozen pre-overhaul checkout read 11.37 -> 9.80 m, which is
**78.5%**. `tools/geography.mjs` stays red on its 40% cliff rule and should: the world has several
banks over 40% and the check reports only the worst of them, and this one is a hand-authored pass's
flank - the family `tools/pass.mjs` is already honestly red about. No threshold moved.

### ...and the coast town's headland is a landform too

The same sentence at the harbour. `bwHeight` raises the town's land to its own profile before it cuts
its roads into it, and that rise never reached the hold either - so a **ridge road benched 26 m up the
headland, over a generic field standing at 0.9 m (just inside the hold's own 0.95 m gate), read as 25 m
of made-up ground on a beach** and was dragged back down. `breakwater.js` has a `bwLand()` now - the
first line of `bwHeight`, called rather than copied - and `terrain.js` adds `max(0, bwLand - base)` to
the hold's reference, **on land only**.

Both clamps were paid for, so leave them in:

- Handing the hold `bwLand` **outright** instead of as a credit takes the quay's own reference down to
  the harbour's land, and the main road's ground fell **0.50 m at 18,-500 on seed 46** (against 0.07).
- Crediting it **over open water** stood one of `cutfill.mjs`'s 1,300 water samples **1.7 mm proud of
  the waterline**, which is the "no fill in the water" assertion doing its job at a millimetre.

Measured over all 100 seeds, every point of every coast road: **72 points over tolerance on 3 seeds
-> 0**, worst **-3.42 m -> 0.56 m** (and that 0.56 is at a junction, where the tolerance is 1.1).
The jetty's 0.38 m - the pre-overhaul figure to the centimetre - is untouched.

## The 314 m level run at 960,1480 IS pre-existing, and the only lever that reaches it costs more than it buys

Verified first, because three "pre-existing" claims in one day were wrong: the same 314 m on seed 413,
`ground()` at 2 m, carries **0.65 m now and 0.64 m on the frozen pre-overhaul checkout** (bf4cde1).
Pre-existing, confirmed, and it is still the worst level run in the world.

Decomposed, both levers measured on copies:

| | the 314 m |
|---|---|
| as it stands | 0.65 m |
| `midRelief`'s `grain` gate forced to 1 everywhere (`LEAST=1`) | **0.65 m - identical to the bit** |
| `TERRAIN.shore` fade cut to 1.5 chunks everywhere | **5.45 m** |

**It is the shore mask and nothing else**, and it is not the `grain` gate that owned the last one.
x=960 is 80 m from a **Chocolate river** channel in a `candy` biome, whose `amp` is 28, so
`S = amp/6` is 4.67 chunks = **224 m of fade**: at 80 m out `k` is about 0.36, and the land's own
5.5 m of relief over the run arrives multiplied by that. A river terrace, pinned.

The only lever is the fade's length, `TERRAIN.shore[2]`, and the exchange rate is measured on seed 413:

| `S =` | the 314 m run | worst level run anywhere | network grade p99 / p99.9 / max | worst 40 m road grade on that bank |
|---|---|---|---|---|
| `amp/6` (built) | 0.65 m | **314 m - RED** | 19.06 / 29.92 / 39.36% | 20.4% |
| `amp/7` | 0.91 m | **282 m - green** | 18.97 / 30.43 / 43.32% | 23.1% |
| `amp/8` | 1.12 m | - | - | 25.2% |
| `amp/10` | 1.70 m | - | - | 31.4% |

`amp/6` implies a shore bank of `1.25 * amp / (amp/6 * 48)` = **15.6%** at the biome's full amplitude;
`amp/7` implies 18.2% and `amp/8` 20.8%, against GEOGRAPHY.md's own 12-20% "exceptional steep street".
So the budget would just carry `amp/7` - **and it was not applied**, because what it does to the rest
is worse than what it buys: the worst 2 m step on a road goes **56.98% -> 60.53%** (at 1056,-1694,
Obsidian field - a 50% bank on today's tree and dead level at 15 m on bf4cde1), the worst 80 m gradient
39.36 -> 43.32%, and every shoreline in every biome with `amp` over 9 - desert, snow, candy, volcano,
medieval - gets 14% steeper to buy 32 m off one level run that is 14 m over its limit.
**Reported red, with the lever named and priced, and no threshold moved.**

If somebody does take it: the next worst run is **282 m** at 48,-112 -> 48,170, so there is 18 m of
room behind it and this check is marginal world-wide. The better lever is probably not the length at
all but the SHAPE: the mask multiplies the land's relief by `k` as well as its level, so a terrace
80 m from a river loses two thirds of its street-scale relief to buy a bank it does not need there.
Separating the level the mask brings down from the relief it should leave alone means splitting
`shape()`'s return, which is terrain.js's own to do and wants its own session.

## A handover is as long as the height it hands back

A region that shapes its own ground - the pass, the mesa, the coast town - has to give that height
back to the ordinary world at its edge. Done over a FIXED distance, the handover is a cliff exactly
where the region stands tallest, and it is a cliff with a road on it, because a region's own road
leaves by its edge.

Measured: `pass.js` handed back over 36 m whatever it stood at. At y = 528 on seed 413 it stood
13.8 m over the country outside, and a smoothstep delivers up to 1.5x its average - 57% across
ground the world calls 'road' the whole way. It was the worst gradient `tools/geography.mjs` could
find on that seed, and it is what a raised road with a drop off the side of it looks like from the
car. The run is now `max(36, give / HANDOVER)` with `HANDOVER = .17`, so the ceiling the ground
actually meets is 1.5 x .17 = 25%. Cedar Pass measures 29% end to end now, against 57%.

**Any region with a `blend` at its edge owes the same arithmetic.** `mesa.js` still blends over a
fixed 90/75/125 m.

**An eighth site, 2026-12-31, and it was not a region's edge at all.** `city/rail.js` fills the ground
beside a level crossing up to the formation so the road can climb on, and fades that fill out ALONG the
line over a fixed six metres (`CORR.roadHalf` 7 to `roadOut` 13). The fill is whatever the crossing
needed - measured over every crossing in the world, up to 5.3 m - so the fade carried up to 1.2 m at the place
`tools/geography.mjs` reports, which at 1.5x the average is a 30% wall across the carriageway on top of
whatever the land was doing. The run follows the drop now, at `region.js LEAN`, off the same quantity
the batter is sized from, capped at three eighths of a chunk so two crossings' ramps cannot meet.
Measured over every level crossing in the world - 446 Rail line chunks on seeds 413, 7 and 4242,
107,040 road samples - **road samples steeper than 40% went 1,394 to 618 and p99 went 45.5% to 32.3%**.

**A ninth site was the other half of that same crossing, found the same day and not fixed with it:** the
reach ACROSS the line was still a fixed `CORR.ramp` = 32 m, and a smoothstep over it, so a tall formation
gave the crossing ROAD a **46%** climb onto the embankment (9.8 m of fill at seed 413 `-1272,-1620`). The
fade along the line and the climb across it are the same handover seen from two directions, and only one
of them was taken off a fixed length. Both follow the height they hand back now; `CORR.dropCap` is gone
with them, because it never bounded the crossing's fill at all - it clipped the drop the BATTER was sized
from, three terms away. `tools/cutfill.mjs` measures that fill instead of reading a constant for it.

**And its OTHER number was a width in metres that stopped being true.** `roadHalf` was 7: the 6.6 m
carriageway of the day plus 0.4 of shoulder. The lanes were widened to 9.9 on Dec 30 and the literal
stayed, so the ramp was narrower than the road it exists to carry and the fade - the steepest part of
the whole earthwork - happened ON the tarmac. It is `ROAD_EDGE + 0.4` now and `tools/cutfill.mjs`
holds it, beside the two road-width agreements it already holds.

## A check that reads the ground is not reading the road

Where a street crosses a canyon it goes over on a deck (`canyon.js` crossings): the ground beneath
is the gorge floor, twenty metres down. `tools/geography.mjs` now asks `deckAt()` - the same
function the car's own physics uses - and 126 of its samples come off a deck, 50 of them more than
2 m from the ground under them.

Getting that right took three tries, and the two wrong ones are worth keeping:

- **Any covering deck wins** -> a rail structure three storeys BELOW a street became the street:
  a 1547% cliff invented out of nothing.
- **The lowest deck at or above the ground wins** -> a flyover 14 m overhead became the street: 657%.
- **The candidate nearest the previous sample along the same street wins** -> correct, because
  which surface you are on is not a property of the point. It is a property of where you came from.

## Three files decide where the water is, and they have to agree

**Read this before you touch anything that brings the land down to a water.** `tools/geography.mjs`
passed for the first time on 2026-12-31, and all four of the faults it took were one subject: three
different files answer "where is the water", and where two of them disagree the land is not at the
water's level where the water is drawn.

| | who answers | what it is |
|---|---|---|
| the paint | `world.js surface()`, `oceanSurface`, `lakeSurface`, the sound's rectangle | where the water, the beach and the shore road are DRAWN |
| the mask | `terrain.js maskDist()` -> `rings()` -> `SHORE`'s inset, and `breakwater.js bwShore` | how far the water is, so the land can come down to it |
| the cone | `region.js reach()` -> the same `wet()` and `waterNear` | how far the macro landform may climb away from it |

Four ways they disagreed, all now fixed and all now held by `tools/shoreline.mjs`:

- **A water modelled as a half plane and drawn as a rectangle.** `breakwater.js shores().sea` made
  the sound everything south of y = -1000 with no bound on x; `world.js` draws it as the chunk
  rectangle `SEA`. `bwShore`'s clamp turned that into a 205 m step between two chunk corners 48 m
  apart, and the ground 1 km west of it fell 31 m in 44 m (94.72% on tarmac at -1100,-1200).
- **A water starting inside the street beside it.** A lake and the ocean held their water 13 m inside
  their block, which left 6.4 m of beach past a 6.6 m carriageway and 3.1 m past a 9.9 m one - so the
  built platform stood in the sea and `terrain.js`'s "the built platform stops at the water" guard
  handed the seaward half of the carriageway back to the beach. The street was level for 446 m with a
  12% cross fall into the water. The inset is `world.js shoreIn()` now: the platform plus `BEACH`,
  read by the paint and the mask alike.
- **A distance field that was a ring COUNT.** `terrain.js rings()` returned the index of the first
  square ring holding water, so a water on a LATTICE - the oasis pools, one chunk in nine - put every
  corner for miles at the same ring and the mask became a constant. 366 m of level polder road.
- **A landform whose own width was the old carriageway's.** `mountain.js`'s tunnel cutting was flat
  for 6.8 m either side of its line with the rock face over the next 3.7, so the outer 3.1 m of each
  lane stood on the face: 320% at -666,-1788, the steepest thing in the world on these seeds.

**A ring count under-states a distance, so this work RAISED the land near every water in the world.**
Three of `tools/tune.mjs`'s seven fingerprint heights moved and every one moved up; the marsh got
richer (310 -> 531 items) because there is more wet ground to put it on; and two checks went red for
numbers that were copies of `SHORE`'s own (`riverside.js shoresOf`, which had `13` and `35` written
into it). When you change where the water is, grep for its number before you measure anything.

## What is still open

`tools/geography.mjs` was committed on 2026-12-24 already failing - it was a target, not a regression
- and it passes as of 2026-12-31. What is left is recorded against the checks that measure it:

- **A street across a Heights dome reaches 47.12%** (seed 413, -1336,384), against the 40% ceiling
  `geography.mjs` calls a cliff. `tools/heights.mjs` holds it to `TERRAIN.scarp` (58%, the steepest
  surface the game ever asks a car to drive up) and reports the 40% as the target it does not meet.
  The excess is the LAND under the dome, not the dome: see "A hill is added to the land" below.
- **~52% on a street at 864,64 (Fernwood, seed 4242)**, and 0.1694% of road samples over 40%
  (`tools/roadgrade.mjs`, 1,989 of 1,173,991 over three seeds - it was 0.2323% on 2026-12-30, 0.2034%
  when the bar was last re-taken, and 0.2072% on `6008cf2`, where the check was red).
- **314 m of road inside a 0.5 m window** at 960,1480 (seed 413), against a 300 m limit.

These two pull against each other and neither yields to the levers that exist. Measured, against
the 52% case: the earthwork's depth (3.6, 6, 9 m - no change), its foreshore gate (forced open: 53%
-> 69%, WORSE), the shore bank's length, and a design lattice widened on steep ground (the design
nodes went 15.6% -> 7.7% and the ground did not move). The reason is structural: the design surface
is a BAND PASS of the land, so on a slope broader than its kernel the design and the land are the
same surface and the earthwork has nothing to correct.

Benching the carriageway along itself does fix it - 53% -> 29%, a ramp instead of a step - but a
mean is a smoother, and it took the longest level run from 330 m to 388 m. Gating that bench by
grade does not work either: read at the bench's own reach the gate rises and falls across the very
escarpment it is easing, and a smoother whose strength changes that fast SHARPENS it (29% -> 56%);
read over the hill instead, a 12 m step inside 140 m of flat averages to 10% and the gate never
opens. A clamp toward the mean cannot do it at all - a straight ramp IS its own mean.

No local operator reduces a sustained gradient between two fixed endpoints. A real road does not
try: it takes a longer path. **The fix is to route streets around ground they cannot climb** - grid
warping or switchbacks in `alignment.js` - and that is a piece of work of its own, not a constant.

### And where those samples ARE, counted - the bay is the fault, not the districts on it

**2026-12-31.** Classifying every over-ceiling road sample `roadgrade` finds, by how far it lies from
the nearest bay column:

```
  on the bay column itself       394
  within 12 m of it              816
  12 - 24 m                      346
  24 - 48 m                      432
  48 - 96 m                      124
  further than 96 m              312
```

**1,988 of 2,424 - 82% - are within 48 m of a bay column**, and the dry land within 48 m of one is
96 m of every 384, **25% of the land**. For airfields it was 95% of 636. The bay runs down every
ninth chunk column (`city/world.js zone`), it is one chunk wide, dead straight, and its water is at
sea level, so every strip of land in the world has to come down 10-20 m to sea level at both of its
edges in a hundred metres or so. That is the shore bank, and almost every cliff in the game is on it.

This file and `city/world.js` already record that moving the bay is coupled to hand-placed routes -
the Snowcap Divide road went from 0.24 to 4.0 of grade when the spacing was tried at seventeen - and
`AUDIT.md`'s quay entry costs three ways of untangling it and finds none of them cheap. What is new
here is only the size of it: it is not several faults in several districts, it is one fault with a
district name attached wherever you happen to stand on it.

### Re-measured the next day: 82% was the LATTICE, and the fault is the bench, not the channel

**2026-12-31, later.** The paragraph above was re-derived on a tree where `roadgrade` reads **1,989**
over-ceiling samples rather than 2,424, and two things came out of it that change what the work is.

**First, the 82% counted proximity to the lattice, not to a channel.** `mod(i,9)===0` is where a
channel *may* be; whether one *is* there is `zone()`'s answer, because the sound, the ocean, a
district, the preserve and the West End all take that column first, and the hilly biomes put their
channel on every EIGHTEENTH column, not every ninth. Binned both ways over the same 1,989 samples:

```
                              nearest LATTICE column      nearest real CHANNEL
  on the column itself              330                          94
  within 12 m of one                773                         694
  12 - 24 m                         161                         149
  24 - 48 m                         261                         219
  48 - 96 m                         124                          88
  further than 96 m                 340                         745
                              ---------------------      --------------------
  within 48 m                   1,525  =  76.7%            1,156  =  58.1%
```

So the lattice figure reproduces (76.7% against 82% - the world moved 18% under it overnight), and
**the honest figure is 58%.** The 369 samples in the gap are beside a column with no water in it, and
a shore bank with no shore is not a shore bank. This is AUDIT.md's second way a check goes blind
arriving in a measurement rather than a check: the right quantity, read somewhere else.

**Second, and this is the one that matters: within 48 m of a real channel, here is what the samples
ARE.** Classified by asking the world - `railLine` for a formation, `aptField` for an airfield, and
the run's own axis for whether the road crosses the channel or runs along it:

```
                                           <=12 m   12-24   24-48   |  all
  road CROSSING the channel (along x)         427      44     175   |   646
  on an airfield                              152      90       9   |   255
  on a rail formation                          82       0       0   |   144
  road ALONG the channel (along y)             33      15      35   |   111
```

**A road running along the bay's lip is 111 samples - 5.6% of the world's cliffs.** The thing
everybody has been calling the bay's fault is a road CROSSING it, on the 12 m immediately outside the
channel chunk, and on this tree **all 427 of those are Bluewater Bay**: not one is on a river, a
canal, a wash, a lava river or a chocolate river. So of the three shapes of fix that were on the
table - meander the channel, fix the bank, keep roads off the lip - **the third is nearly empty and
the first two are aimed at the wrong thing**, because the bank is not what is steep.

### The bank is 33%. The cliff is the road bench's gate.

Dissected, seed 4242 at y=5104 crossing the bay's west bank (the channel column is 432..480, its
water 450.5..461.5), walking east on ground `World.surface()` calls road the whole way:

```
         shipped (TUNE.roadFlat = 1)        no bench (TUNE.roadFlat = 0)
  x=414   10.01 m   -20.9%                   9.75 m   -33.4%
  x=418    9.11 m   -23.5%                   8.40 m   -34.1%
  x=422    6.80 m   -87.8%   <-- cliff       7.02 m   -34.7%
  x=424    5.09 m   -85.2%   <-- cliff       6.33 m   -34.7%
  x=428    4.31 m   -20.1%                   4.95 m   -34.5%
  x=432    4.48 m     4.4%   <-- quay        3.62 m   -33.1%
  x=440    3.93 m   -15.9%                   0.93 m   -32.3%
```

**With the bench off the bank is a steady 33-35% all the way down to the water - under the ceiling.**
The bank was never the fault and neither was the channel's shape. What is steep is the step onto the
level quay, and the quay and the step are the same mechanism: `under()`'s road bench.

Instrumented at the same points, `onGrid` (the gate that decides whether the shore mask is read at a
chunk-edge centre line instead of at the point) and `mx` (the point it is read at):

```
  x=420   e=2.79  ru=12   onGrid 0.000   mx=420.0
  x=422   e=4.19  ru=10   onGrid 0.003   mx=422.0
  x=424   e=5.59  ru= 8   onGrid 0.722   mx=429.8
  x=426   e=6.00  ru= 6   onGrid 1.000   mx=432.0
```

**Ten metres of mask distance handed back over four metres of road**, on a bank whose mask turns
distance into height at about a third. That is 83%, and it is the measured 88%.

And the reason the gate is there at all is the reason it cannot simply be widened. `e` is the
distance to the nearest road as `alignment.js roadDistance` knows it, and at x=416 it is **0.10 m**:
there is an **11 m diagonal avenue** there (`roads.js overlays` for chunk 8,106 is one line,
`[[48,0],[0,48]]`, width 11). `under()`'s bench knows only the 48 m grid, so it benches the quay road
at x=432 and cannot bench the diagonal 16 m behind it - and the step is where the two regimes meet.
Widening the gate was tried and **measured: 87.8% -> 80.8%, the step moved from x=422 to x=420 and
did not go away.** Widening moves the watershed outward; narrowing sharpens it; and teaching the
bench where the diagonal's centre line is does not help either, because then BOTH streets are benched
level at their own heights and the step simply sits on the watershed between them.

**The real statement: the bench reaches `PLATFORM` = 14.5 m either side of a road, and these two
parallel streets are 16 m apart.** Two 14.5 m benches across a 16 m gap leave no ground at all for
the bank between the terraces, so the 5.5 m of height they differ by is crammed into whatever the
gate leaves over. No gate between "benched" and "not benched" can be anything but a step on such a
bank. That is a piece of work of its own - the bench's reach against the street spacing - and it is
a FOURTH shape of fix, not one of the three that were on the table.

## "How can a road just turn into a hill?" - paint is not a survey

Robert, with a photograph of the southern edge of Cathedral Woods. He was looking at seed 413 around
(-192, 868): `World.surface()` calls that point **'road'**, and the ground there climbs 10.61 m across
the 6.6 m width of the carriageway - 13.38 m at y=864 to 23.99 at y=870 - then on to 117.88 m by
y=892. Between two samples 2 m apart it rises **318%**. The carriageway and the hillside look
continuous in his photograph because over those last six metres the hillside **is** the carriageway.

It is not one spot. The same wall runs the entire 576 m frontage of the north corridor's southern
boundary, on every chunk column from x=-288 to x=+288, worst 581% at x=-192, y=878. Only two places
on it are sound: x=0, where the region's `bank` term is zero (18%), and |x|=288, where the blend's
own x-taper kills it.

### Two faults, one place

**The land.** `scenic.js relief()` hands the region's own relief back to the ordinary world over a
FIXED run: `blend = ease((288-|x|)/54) * ease(border/28 + ...)`. Off the centre line that relief
reaches **104 m**, handed back in **28 m**. This is the seventh site of the fault in "A handover is as
long as the height it hands back", and much the largest.

**The road.** The three hand-authored regions of the north corridor - `scenic.js`, `mesa.js`,
`frontier.js` - each paint a 6.6 m road ring round their own PERIMETER (`edge(x,y)<6.6`, and
`|x|>281.4` / `min(end-y,y-start)<6.6` in the other two). **`terrain.js` has never surveyed one metre
of it.** The only `d` it measures in those bands is the distance to the region's main line, so the
ring gets no bench, no camber, no earthwork and no crown - it is the one road in this world laid
directly on raw hillside. Painted up a 104 m scarp, that is exactly what Robert photographed.

### Why the land was not the thing fixed, with the arithmetic

`region.js join` is the declared instrument for a fixed-length handover, and it does not reach this
one. At `LEAN = .19` a 104 m drop needs `1.5 * 104 / .19` = **821 m** of run, in a region that is
1152 m long end to end: 71% of it would be handover, and Cathedral Woods - which this file's own table
measures at 82.4 m of relief over 480 m - would become a glacis.

Worse, no run length can satisfy the region's SIDE edges at all. The region is a plateau about 100 m
high and 576 m wide; `100 / .19` = 526 m against a half width of 288. **The thing that would have to
change is the region's macro design, not its blend** - a 100 m massif does not begin at a 13 m city's
kerb - and that is a piece of work of its own.

### What was fixed: a road is only a road on ground a road could be on

`city/terrain.js roadworthy(seed,x,y)` is the question no generator was asking, and
`drivableRuns()` beside it lays a route over only the stretches of it that pass. The ceiling is the
game's own: **`physics.js RAMP_CHEEK` = 0.58**, the slope of the steep END of a stunt ramp, and so the
steepest surface the game ever deliberately asks a car to drive up. Its own comment records why it
exists - Robert, three times, about ramps whose ends were sheer: *"it was about not promising a wall
and delivering a teleport."* A street steeper than the steepest stunt ramp in the game is that same
broken promise. It sits far above the 12-20% budget above on purpose: the budget decides how a street
should be graded, this decides whether a street may be there at all.

**Both halves of a road go through it.** Grip and paint are two separate statements in this codebase -
`city/ground.js` keeps its own and says so at the top of the file - so gating `surface()` alone would
have left painted asphalt the car slides off, which is a trap the player cannot see and is worse than
the cliff it replaced. The three regions ask in `surface()`, which is what the wheel feels, and in
`block()`, which is what the chunk is painted from.

### What it cost, measured

| | seed 413 | seed 7 | seed 4242 |
|---|---|---|---|
| region's MAIN line failing `roadworthy` | **0 of 999** | **0 of 1003** | **0 of 1005** |
| perimeter ring failing it | 350 of 1556 (22.5%) | 324 (20.8%) | 274 (17.6%) |
| chunks where a perimeter SAMPLE stops being road | 25 | 26 | 29 |
| chunks whose drawn perimeter LINE changes, of the 252 that carry one | 19 (7.5%) | 13 (5.2%) | 10 (4.0%) |
| of those, chunks that lose the perimeter line entirely | 4 | 2 | 1 |

**The main line never fails, on any seed** - which is why the gate needs no exception for it, and why
the corridor stays connected to the city exactly as it was. Driven road in the north corridor goes
25.80 -> 22.86 km (-11.4%); world-wide, over the 11,958 chunk sweep, 1450.4 -> 1447.0 km (-0.23%).
Not one of the three regions' MAIN routes changes by a point: generating 768 chunks of the corridor on
two seeds and comparing every overlay line against the tree before this work, 19 differ and every one
of them is a perimeter ring.

Longitudinal gradient over that sweep (seeds 413, 7, 4242), before -> after:

| | before | after |
|---|---|---|
| road samples over 40% | 1,508 | **1,318** |
| steepest anywhere | **376.2%** | 225.0% |
| Cathedral Woods | 104 over, worst 374.2% | **4 over, worst 49.6%** |
| Cypress Cliffs | 2 over, worst 376.2% | **none** |
| Driftwood Cove | 4 over, worst 290.8% | **none** |
| Windward Downs | 76 over, worst 97.5% | **4 over, worst 47.9%** |

### The check, and why nothing here could see this before

`tools/roadgrade.mjs`. Its worst finding on the broken tree was 376%; `tools/geography.mjs`, which
measures the same quantity, found 40.33% and called that its maximum. Three reasons, all of them
about the SWEEP rather than the measurement:

- **its dense walk is 12 chunks round the origin** (`CORE`) and the fault is at chunk j=18;
- **it walks the city's logical lattice** (`project`), and none of the region's roads is on it;
- **it discards runs under 140 m** (`SMOOTH+60`).

So `roadgrade.mjs` does not try to know where the roads are. It walks the world on the 4 m lattice the
ground mesh itself is built on, in both axes, and asks `World.surface()` at every sample: a road 6.6 m
wide cannot hide between lines 4 m apart. A run shorter than `alignment.js REACH` is a road's WIDTH,
crossed, and is dropped - that is what keeps this from reporting camber as if it were a hill, which is
`tools/crossfall.mjs`'s subject and not this one. Its coverage is **asserted, not claimed**: every
chunk `scenic.js north()` declares as the region's must lie inside a swept box, so a region that grows
past the sweep fails the check instead of quietly shrinking it.

### Still open, measured and not fixed

- **A 9 m notch in the road at the frontier's northern seam.** Seed 413 at 96,5492 (Canal town): the
  road runs 11.20 -> 6.70 -> 2.20 -> 6.50 -> 10.81 m over eight metres, **225%** each way. That is a
  trench across the carriageway, not a scarp, and it is a different fault with a different cause. It
  is the steepest thing left in the world on these three seeds.
- **4,491 road samples of 1,649,693 (0.272%) still stand on ground `roadworthy()` rejects**, worst
  398% at 342,1808 (Mountain, seed 4242). Those are the generators that do not ask yet. The predicate
  is general and exported; adding the question to one is two lines, and the paint has to go through
  the same gate or it is a worse bug than the one it fixes.

## The carriageway's width is bounded by this file, not by taste

Robert asked for lanes "like double the width" on Dec 30 2026 and got 1.5x, because two of this
document's own rules decide how wide a road on a 48 m grid may be, and they agree with each other to
within half a metre:

- **The corridor may not reach the middle of a block.** `REACH` is `ROAD_EDGE + 13.6` and the
  distance from a road to the middle of its block is 24 m. Past a 10.4 m half width every point in
  every city block is inside some road's corridor, and the whole city is benched flat - which is the
  one thing "the world is a landscape, not a table" forbids outright.
- **The block has to hold a building.** `world.js bldg()` gives `(48 - 2*face - 3.6)/2`, where `face`
  is the carriageway plus the kerb, the footway and the verge: an 8.47 m building at a 6.6 m half
  width, 5.17 m at 9.9, and **1.87 m at 13.2**.

So 9.9 m is the widest carriageway this grid carries. A genuinely doubled 26.4 m road needs the 48 m
grid itself to grow, and `PLAN-ROADS.md` records why that has not been done.

## A hill is added to the land, so it has to know what the land is doing

`terrain.js hillOf()` puts a dome in the middle of every 3 x 3 block of The Heights, and
`baseHeight()` adds it AFTER everything else. `useGround` hands `city/alignment.js`'s earthworks
`under(seed,x,y,1e4)` - **"the ground before any mountain, hill or gorge on it"** - so the dome, every
mountain peak and every gorge are outside the earthworks by construction. A 96 m dome sits squarely
inside the 48-150 m band `corridor()` exists to cut through, and it is never offered to it: no street
across one is graded into it, and its gradient is added WHOLE to whatever the land was already doing.

That was harmless while `world.js pickArea` was a coin toss. It stopped being harmless when `suit`
started choosing The Heights FOR hillside ground - "the land first, then what is built on it" - because
every dome now stands on a slope by construction. Seed 413, the block at chunks (-18..-16, 63..65):
the land climbs out of a bay channel at 19-24% over 48 m, the dome adds its own 16% over the same 48 m,
and the street up it reads 42.3% along y=3120.

**Nothing local reaches it, and here is the arithmetic so nobody redoes it.** A shore fade on the dome
long enough to help (144 m, which is the length `region.js`'s cone would ask for) costs the crest 4 of
its 7.9 m and still leaves 34.7%. A SHORT one makes it worse - 48.9% at 60 m - because a fade is itself
a gradient. Deriving the shore mask's own run from the height it hands back moves it by one point.
Sizing the dome by the land's own GRADIENT instead of its relief reaches 41.09% and drops five more
domes, which buys six points for a sixth of the district's landform. This is the same wall GEOGRAPHY.md
already describes at 864,64: no local operator reduces a sustained gradient between two fixed endpoints.

**What was done** is the question, not the gradient: a block whose land already rises further than the
dome would have raised it does not get the dome. Measured over 102 Heights blocks on three seeds, 46
carried a dome and 33 still do; the worst street across one went **87.52% -> 47.12%**, and the hillside
class's own 144 m relief barely moved (median 27.8 -> 26.4 m) because that relief was never the dome's.
`tools/heights.mjs` holds both halves and says out loud which of its two numbers is a bound and which
is a target.

## The railway holds its fill behind a wall where the batter cannot reach - BUILT, do not rebuild it

**2027-01-01.** 55 of the 1,054 fill faces the railway builds standing proud of the ground - 5.2%, and
the worst needing 1 in 2.40 for a 12.7 m drop - are on country that falls faster than
`city/rail.js CORR.batter` can follow inside the corridor. A bank at the angle of repose cannot land
there at any width, and what the code did was tip the face steeper than the constant beside it.

It now holds the difference as a **fill-side retaining wall**: `wallOf` in `city/rail.js` is the fill
the declared batter cannot shed within `CORR.ramp - 2*CORR.round`, measured from the drop at the
corridor's declared edge, gated off the carriageway so none stands in a level crossing, and exactly
zero wherever the batter reaches. `railGround` takes it off the drop before the face is sized, so the
face is at the declared slope and the excess is a near-vertical plane at `1 in CORR.wallFace` inside
the crest's own rounding; `railModel` draws courses of it in the same place as the cutting wall, from
the same number. **Nothing here is a coordinate, a seed or a district.**

Measured over four seeds: the steepest facet the railway adds to the land it is handed went
**40.58% to 35.87%** against 35.71% declared, and the cross-slopes over the declared batter went
**3,040 to 2,037** of 68,510. `tools/railwall.mjs` holds it, in both halves - the ground's face and the
model's courses - and `tools/railbatter.mjs` and `tools/railshore.mjs` are unchanged and green.

**Still open here, measured:** across the level crossings, 295 facets are over the declared batter,
worst 54.11% at seed 413 -1243.9,-1488. A wall cannot stand in a carriageway; what makes those steep is
the face's landing floor, which is read at the point rather than at the station and therefore carries
the hill's own gradient divided by the room. `tools/railwall.mjs` counts and prints them every run.
