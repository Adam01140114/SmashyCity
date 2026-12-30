# Making the world feel alive: the audit, and the plan

Robert: *"lava and water and nature in general should feel alive, it should move and be 3d not
just a lazy 2d plane."*

Section 1 is the audit; section 2 is the plan. Every number was measured on seed 413. A plan
built on a wrong catalogue is worse than no plan, so the facts come first and the opinions are
marked as opinions.

---

## 1. What the audit found, and how it changes the brief

### 1.1 Lava is the rarest ground in the game

3,721 chunks swept on a 1 m grid - 8,573,184 samples of `surface()`:

| surface | share of all ground | share of chunks with it in draw reach |
|---|---|---|
| grass | 31.1% | 93.4% |
| **water** | **10.9%** | **78.6%** |
| stone | 6.4% | 82.6% |
| sand | 3.9% | 70.4% |
| snow | 2.9% | 12.8% |
| ice | 0.18% | 2.2% |
| **lava** | **0.052%** | **2.2%** |

**Lava is 0.052% of the world's ground and within sight of 2.2% of chunks. Water is within
sight of 78.6%.** A plan that spends itself on lava fixes the screenshot and changes almost
nothing about the game.

Two more facts worth having plainly:

- **Ash plains contains no lava at all** - its ground is 37.6% gravel. The HUD names the chunk
  you stand in, not the one you look at, so the orange in that screenshot was a neighbouring
  Lava fields or Lava river chunk.
- **There is no gradient in the lava.** The pool is four concentric `arc()` fills at radii
  10.5 / 9 / 6 / 3. At the chase camera's angle those read as the gradient described.

### 1.2 The volcano is flat because it is EMPTY, not because it is painted

Ground-cover boxes per chunk:

| zone | boxes/chunk | | zone | boxes/chunk |
|---|---|---|---|---|
| **Ash plains** | **23.6** | | Lollipop forest | 573 |
| **Lava fields** | **23.9** | | Oak wood | 769 |
| **Volcano** | **25.0** | | Cathedral Woods | 1,102 |
| **Lava river** | **31.2** | | Redwood Hollow | 1,102 |

The volcanic biome has **one fortieth** of a wood's furniture. It is the one country carried
by neither layer: flattest paint AND emptiest ground. That, not the colour, is why it reads as
a lazy 2D plane - and it is the real answer to the question that was asked.

### 1.3 There is plenty of budget, and most of it is exactly where the lava is

The per-frame box cap is **5,200** (`streets.js:103`), reset to zero each frame. Measured
live, max over 90 consecutive frames:

| place | max boxes | headroom |
|---|---|---|
| Downtown | 2,142 | 3,058 (59%) |
| Old town | 2,070 | 3,130 |
| Lollipop forest | 1,206 | 3,994 |
| **Lava fields / Volcano** | **436** | **4,764 (92%)** |
| **Ash plains** | **216** | **4,984 (96%)** |

The interim gates (`<3950`, `<4100`, `<3900`) never bite at these counts. **The busiest place
in the game uses 41% of the cap.** ~4,760 free boxes a frame in the volcano, ~176 free
particle slots of 240.

But `city.quality` is **already 0.9 in Downtown and Old town** and 1.0 everywhere else: the
governor is already paying in resolution in the city before anything is added. So geometry
goes where the headroom is - water, volcano, snow - and **never into the city**.

### 1.4 The water already moves, and it is invisible for a measurable reason

`third.js:1126 waterOf()` builds a **24x24 displaced sheet (1,152 triangles) over every water
chunk** with a three-wave vertex shader plus glint, crest, trough and foam, driven every
frame. It costs at most ~22k triangles in a coastal scene - 3.5-7% of a frame. It is
affordable and it works.

**Its wavelengths are 37 m, 126 m and 37 m.** A 0.80 m rise over 37 m is a **2% slope**.
Nobody sees a 2% slope. What you see moving is the white specks of the glint term.

Small water is pinned lower still: `swell.js` holds Grand canal, Canal town, Chocolate river,
Oasis, Twin Forks, Snowcap Divide, Moss Landing, Glasswater Falls and Cathedral Woods at a
**0.08 m** floor - an 8 cm heave on a 37 m wave.

### 1.5 One outright bug, and it is most of the second screenshot

`groundcover.js:93` picks a ground-cover palette with a **regex over the zone name**:

    /forest|wood|pines|cedar|redwood|cypress|hollow/i

**"Lollipop forest" matches.** The candy biome is dressed as a wood: brown leaf litter, ferns,
logs, moss and mushrooms on pink candy. The khaki rectangles in that screenshot are forest
leaf-fall. Nobody wrote that down as a design decision.

### 1.6 The ceiling on everything

`TERRAIN.cells = 12` - **4 m cells**. The terrain mesh cannot express relief finer than 4 m.
That is why `waterOf` built its own sheet at 2 m rather than displacing the ground, and why
"make the lava 3D" means a second mesh, not a change to the terrain.

### 1.7 What is flat and genuinely does not matter

The scenic region painters measure as the **flattest paint in the game** - Copper Gorge,
Pelican Bluffs and Snowcap Divide are **100% one colour**, 0% of adjacent pixels differing.
They are also the most furnished chunks in the world at 780-1,102 cover boxes. Photographed,
they read as a furnished forest floor. **Fixing them would be invisible work.** Their ponds
are worth fixing; their ground is not.

### 1.8 Two constraints any animation must respect

- **Ground textures are cached and never repaint.** `third.js:875 groundOf()` caches by zone
  key and nothing evicts it; **2.6 chunks share one key on average** (Lake: 17). Anything that
  animates by repainting a tile animates **every chunk of that key in lockstep** - every lava
  pool in the world would pulse together. Animation must be geometry or shader, never repaint.
- **`city/scene.js`, the 2D classic view, calls the same painter** with a 10-entry LRU at
  960x960. Per-frame repainting is far more expensive there than in 3D.

---

## 2. The plan

Ordered by what a player sees per unit of cost. Steps 0-2 are the ones to do if only three
things are ever done.

### Step 0 - Stop dressing the candy biome as a forest *(a bug, not a feature)*

- **Change:** replace the zone-name regex in `groundcover.js:93` with an explicit palette per
  biome. A name test that finds "forest" inside "Lollipop forest" is the same class of fault
  as the four checks this repository has already lost to regexes pinned to spelling.
- **Cost:** none. It changes which palette is chosen, not how much is drawn.
- **Verify:** photograph a Lollipop forest chunk; brown leaf litter must be gone.
- **Check:** the mapping is a table, and the table is complete for every zone `world.js` can
  produce.

### Step 1 - Give the swell a wavelength you can see *(largest visible win in the plan)*

- **Change:** add a fourth, short, steep term to the vertex shader in `waterOf`. The three
  present terms are 37 m, 126 m and 37 m; add one in the **3-6 m** band at a few centimetres.
  Raise `swell.js`'s 0.08 m floor for canals and ponds while there.
- **Cost:** **zero new geometry.** The sheet is already 2 m cells - four times finer than the
  ground - so it can express a 4 m wave today and simply is not asked to.
- **Why first:** water is in sight of **78.6%** of chunks. Nothing else here touches three
  quarters of the world for free.
- **Check:** assert the shortest wavelength stays under ~8 m and amplitude above a floor, so a
  later tidy-up cannot quietly flatten it.

### Step 2 - Break the straight shoreline

- **Change:** `lakeGround`'s `band()` paints beach / foam / shallow / deep as **dead-straight
  parallel stripes along chunk edges**, so every coast is rectilinear. Perturb the band edges
  with the same position hash the rest of the world uses.
- **Cost:** texture only, painted once and cached forever. **Free at runtime.**
- **Check:** sample the painted tile and require the band boundary to vary.

### Step 3 - Lava as a surface that moves *(the thing that was asked for)*

- **Change:** copy `waterOf`. Give lava its own displaced sheet at 2 m cells over chunks with
  `surface()==='lava'`, a slow vertical heave and an emissive crust-crack term. Then, following
  `earth.js cascade()` - **the only water in this game that visibly moves, 155 boxes a frame in
  one place** - draw a dozen crust plates as real boxes that rise, tilt and sink on a clock.
- **Cost:** ~1,152 triangles on roughly **1 chunk in 400**, and the volcano has **4,764 free
  boxes a frame**. The cheapest geometry in the plan, because it lands where the world is
  emptiest.
- **Also:** `lavabank.js`'s glow quads go through the night-lighting path and are **invisible
  by day**. Lava should glow at noon.
- **Check:** the lava surface's height varies over time, and its boxes stay inside the painted
  radius that `world.js:1580` and the painter already agree on.

### Step 4 - Furnish the volcanic ground

- **Change:** raise volcanic cover from 23.6 boxes/chunk toward the 200-500 other biomes
  carry: cooled crust plates, spatter cones, vents, ash drifts, basalt columns, bombs.
  `terrain.js` already gives the volcano `amp:36` - **the relief is in the mesh and nothing is
  using it.**
- **Cost:** 92-96% of the budget is free there; even 400 boxes a chunk leaves headroom.
- **Why it may matter more than Step 3:** Ash plains has **twice as many chunks as Lava
  fields**, 23.6 boxes in a 48 m square, and nothing that moves at all - and no lava to blame.
- **Check:** a floor on cover density per biome, so no zone can be left at 24.

### Step 5 - Ice should not be a sticker

- **Change:** ice is **98% one colour** over the block - one rounded rectangle, six streaks,
  nine cracks - and is not `'water'`, so it gets no sheet at all. Give it one with a very slow
  heave, pressure ridges along the shore, and refraction where it is thin.
- **Cost:** 58 chunks in the measured world. Negligible.

### Step 6 - The small inland water

- **Change:** canals, rivers, the chocolate river, oasis and scenic ponds are each one flat
  `rect()` plus 6-12 static ripple rects at the 0.08 m floor. Raise the floor and let the
  ripples move. Step 1 covers the wavelength.

### Step 7 - `landWash`'s rectangles *(biggest flat thing, hardest step)*

- **Change:** `landWash` is **49.8% of all non-road ground** and its only primitive is `rect()`
  - axis-aligned rectangles on a 1.5-3.6 m lattice. At the chase camera that is exactly the
  "flat colour blocks" complaint. Replace the lattice with irregular shapes.
- **Cost:** texture only, so free at runtime - but it touches every biome and 19 call sites and
  is the step most likely to make things worse before better.
- **Why last:** Step 0 removes the worst offender from the candy screenshot for free. Do this
  when the cheap steps are done and measured, not before.

### Not doing, deliberately

- **The scenic region painters** - flattest in the game, measured invisible. See 1.7.
- **The far relief** (`third.js far()`) - distant water is a flat `#3fb3d6` and never moves,
  but reads as haze at that distance.
- **Roads, kerbs and hard standing** - correctly flat. Changes here are regressions.

### Where the budget comes from, if more is needed

`PERFORMANCE.md` records **39,537 boxes drawn per frame that can never be seen** - 15.6% of
everything - with 28,863 in five models (oak 12,930, pine 8,520, shrub 6,505, boulder 1,988,
hay 920). Deterministic, so measurable on a loaded machine, and the recorded fix is to **move**
them until they can be seen rather than delete them. Roughly 25x an entire Ash plains chunk.

### The rule that governs all of it

**Add geometry where the headroom is, never in the city.** `city.quality` is already 0.9 in
Downtown and Old town and 1.0 in the volcano, the snow and on the water. Every step above
lands outside the city on purpose.

---

## What the implementation taught us

Written after Steps 2 and 7 landed (`city/ground.js`, commit "Curve the shoreline and break up
the flat ground patches"). Each of these cost someone a wrong turn.

- **A shoreline's period and its phase are two separate requirements, and a check that proves
  the first can silently claim the second.** The offset must be built from pure sines of whole
  harmonics of 2 pi / 48: the whole harmonics make the curve close over the tile, and the
  absence of a phase makes *every* shore edge in the world start at the same depth - which is
  the only reason two neighbouring chunks with different wear meet without a step. A test that
  only asks "is the shore back where it started by the far end of the tile" passes a phased
  harmonic perfectly. `tools/groundpaint.mjs` now measures the spread across edges instead.
- **Read the first water pixel, not the last sand pixel.** A painted shoreline's last grain of
  sand sits one speck's width further out than the band's true edge, which cost a false 0.43 m
  failure before anyone noticed what was being measured.
- **The paint must never claim ground the surface calls water.** `world.js lakeSurface()` (13 m)
  and `BAY` (18.5-29.5 m) are hard numbers and are what the car actually drives on. So the
  harmonic offset is normalised to peak at exactly 1 and then has 1 subtracted: it is never
  positive, the shore only ever retreats inland, and every painted grain of sand is sand you
  can drive on. The cost is a strip of painted shallows over hard bottom - up to 2.5 m at a
  lake, 1.5 m at the bay. That is the benign direction, and it is what the edge of a real beach
  looks like. Making the *surface* follow the paint instead is a `world.js` change and is the
  obvious next step if anyone wants it.
- **Scale a replacement patch to the area it replaces, or flatness comes back while every shape
  gets better.** Swapping `landWash`'s rectangles for heptagons without the 1.42x scale handed
  3-9 points of each block back to the base colour in several biomes.
- **Index the patch shape off the jitter, not off `n`.** `n` picks the tone; indexing the shape
  with it too would give every dark patch in the world one handful of silhouettes.
- **No `Math.random` in a painter.** The 2D and 3D views paint the same chunk independently, and
  they would disagree.
- **Exclude the scenic painters by painter, never by zone name.** Reading the lot the way
  `ground()`'s own dispatch reads it is the only safe test. A name test is exactly how "Lollipop
  forest" came to be dressed as a wood.
