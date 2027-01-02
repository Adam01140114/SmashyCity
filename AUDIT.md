

## Looking at a change, so that two screenshots are of the same place

**The world reseeds on every page load.** Two shots taken before and after a change are two different
cities in two different places, and comparing them compares the seed. This cost three separate
investigations in one session before anybody noticed that the fix already existed:

    http://127.0.0.1:8099/?dev=1&seed=413

`seed` has been a URL parameter all along (`city/main.js`, `PIN`). With it pinned, a before/after is
honest. The rest of the recipe:

| to pin | how |
|---|---|
| the world | `?seed=413` in the URL |
| the time of day | `window.__dev.clock('night')` - NOT `g.hour=23`, which the sky overwrites every frame |
| the place | `p.car.x=…; p.car.y=…` after `w.stream(x,y,0)`, then wait ~3 s for the chunks |
| the camera | the view is a saved preference; set `localStorage['smashycity.v2'].view` before loading |

And the lesson that cost more than the bug: **writing a trap down is not the same as asking whether
it has already been solved.** One grep for `URLSearchParams` would have saved all three.

## Hashing a position

Six files hand-roll the same position hash, ending in a multiply with no final xor-shift. It is NOT
broken, and the distinction matters:

| fed with | result |
|---|---|
| chunk indices (i, j) | 4 of 4 buckets, 25% - fine, and this is what all six do |
| world coordinates on a 24 m grid | **1 of 4 buckets, 100%** - every point lands in one bucket |
| `mix()` from region.js, either | 4 of 4 buckets, ~25% |

World coordinates in this game are multiples of a metre grid, so two of them multiplied by large
constants share factors and the low bits cancel - and `% 4` reads exactly those bits. Multiplication
mixes bits upward and can never carry information down into them; `mix` ends with `n ^ n>>>13` and
`n ^ n>>>16`, which xor the high bits down.

### And `mix()` hands back an UNSIGNED number, so never shift it with a bare `>>`

`mix` ends in `>>> 0`, so it returns 0 .. 4294967295. JavaScript's `>>` converts that back to a
SIGNED 32-bit integer first, so for every value above 2^31 - half of them - `n >> 3` is NEGATIVE.
Feed that to `% 3` and you get `0`, `-1` or `-2`; index an array with it and you get `undefined`.

Nothing throws. `Model.box` skips a box whose colour is falsy, so the part simply is not drawn, and
the model loses exactly the colours that were picked that way. A traffic cone whose orange was chosen
with `(n>>3)%3` came out of the palette counter at **four colours of grey across seven boxes** on 31%
of positions, and looked like a perfectly ordinary cone in the other 69%.

**Mask, or shift unsigned.** `n & 7` is always non-negative, whatever the top bit is doing; `n >>> 3`
is too. `n % k` straight off `mix` is fine, because the value itself is unsigned. Only the bare `>>`
is the trap. The palette check in `tools/modelsplit.mjs` section 5 catches it **only at the one
position it measures** - sweep a grid of positions when you check your own model, or half the
variants go unmeasured.

**So: hash chunk indices however you like, but anything keyed on a position in metres goes through
`mix()`.** This cost a session: chimney smoke appeared on 37% of houses (whose positions are
irregular) and 0 of 76 cabins (which sit on a grid), and the first two attempts to fix it - calling
the sample pathological, then adding a mixing multiply - both failed.

### And then shift it with >>>, not >>

`mix()` returns a full 32-bit value (it ends in `>>>0`), so half of all positions come back above
2^31. Pull a field out of it with `>>` and JavaScript reads the value as a signed int32 first: the
result is NEGATIVE for half your world. `&` does not care, so `n>>3&3` is fine - but anything that
divides does. `(n>>9)%3` returns 0, -1 or -2, and `['a','b','c'][-1]` is `undefined`, which
`box()` quietly declines to draw.

Half the street lamps in the city lost their banner that way, and nothing anywhere said so: no throw,
no warning, the right number of boxes in the source, and a screenshot of a lamp that simply has no
banner looks exactly like a lamp that was never meant to have one. It was caught only by BUILDING the
model at four different world positions and comparing the colour counts - one came back with seven
where the other three had eight.

**So: `>>>` for every shift of a hash, and when you vary a model by position, build it at several
positions and compare, rather than at one.**

## A model can draw, count right, and still be a pile of floating parts

The palette check in `tools/modelsplit.mjs` asks how many boxes and how many colours a model draws.
It cannot ask whether those boxes are **attached to each other**, and a renovated model is now dozens
of boxes placed by arithmetic on `w`, `l` and `h` - which is exactly where a part ends up thirteen
centimetres from the thing it is supposed to be bolted to.

The solar array shipped through every check in this repository while being **seven separate pieces**:
the staircase of cells, the two back legs with the top row stuck to them, the junction box with its
cable, two concrete footings sitting between the legs instead of under them, the top rail, and the
warning label. Nothing threw. The box count was right. The palette was right. From the overhead
distance I photographed it at, it looked correct - the gaps are 13 cm on a 6.4 m object.

**Walk the boxes with a union-find and count the pieces.** Two boxes are joined if their bounds
overlap in x and y and in z, grown by about 12 cm. A model should come out as ONE piece. Do not use a
pairwise "does this box touch any other" test: that passes a whole detached CLUSTER, and a junction
box with a cable hanging off it is three boxes that touch each other and nothing else, each of which
looks perfectly fine on its own.

Worth measuring at the same time, from the same box list: the model's top against the item's own `h`
(a volcanic vent came out 31% short, sitting below the box the car collides with), and its footprint
against `w` by `l`. Sweep a grid of positions, not one - these are all hash-varied.

## When you cannot see the thing you just added

Twice in one session a detail was added, looked for, and not found - and the two cases needed
opposite fixes:

| what was wrong | the fix |
|---|---|
| **not drawn at all** - a branch never fired, a type name was wrong, the rule pointed at the wrong noun | fix the rule |
| **drawn and invisible** - it is there, in a colour or at a size that cannot be told from its surroundings | fix the colour or size |
| **drawn, and the renderer you are looking through does not draw it** - see below | change the view, not the model |

Guessing between them wastes a tick, and a screenshot of nothing looks identical either way.

**The third one is new and it only bites indoors.** `tools/look.mjs` does not set the camera unless you
pass `--view`, and the view is a saved preference - on this machine it is the flat 2D one. `scene.js`
skips every item with `o.inner`, which is every wall, ceiling, door, lamp and stick of furniture
inside a building, so a screenshot taken while standing in a shop shows **the street from above with
trees on it** and a "Press E to go outside" prompt over the top. Four pictures were spent on that,
plus two on the theory that the camera was not following the player underground - it was following
perfectly, and the renderer looking through it was the 2D one. `--view 4` is a room; the default is a
map. **Any screenshot of an interior needs `--view 4`.**

**Paint it magenta for one frame.** Change the colour to `0xff00ff`, reload, take one screenshot,
change it back. If magenta appears, it is drawn and the fault is the colour. If it does not, the rule
is not firing. One screenshot, one bit of information, no ambiguity.

This found: the pedestrians' district clothing (drawn - the colours were just subtle at distance),
the chimney smoke (drawn, over a roof), and the street steam (drawn, and genuinely invisible in its
own greys because **the night grade darkens everything in the scene, so a pale grey ends up the same
value as the road it sits on** - anything meant to read at night has to be brighter than its
surroundings, not merely pale).

For "does this happen at all", prefer calling the painter directly with a stub and counting what
comes out - `tools/chimney.mjs` does this. A screenshot answers "does this look right", not "does
this happen".


## What a chunk mesh can and cannot do

Stated exactly, because a vaguer version of this cost a wrong diagnosis that reached the comments
and a commit message before it was caught.

`third.js` builds **one mesh per chunk** and keeps it:

    const ver=this.ver(b)
    if(e&&e.ver===ver)return e

It is rebuilt only when that chunk's version changes. Everything `prop()` draws goes into that mesh,
and the render loop passes the **real item**:

    m.ox=o.x; m.oy=o.y; m.oz=z; m.pose(0); prop(m,o)

So, for anything static in the world:

- **Appearance that depends on WHERE a thing is: works.** `o.x`, `o.y`, the zone, the terrain under
  it - all available, all baked in correctly. A hash on position inside `prop()` fires normally.
- **Appearance that depends on WHEN: does not work.** The mesh is not rebuilt per frame. Nothing
  drawn through `prop()` can animate, which is why a flag's cloth, chimney smoke and street steam
  all live in `happenings.js` `eventArt()`, which runs every frame and has the clock.

**Do not reason about static items from `looseGeo`.** That cache does build a prop at `x:0, y:0` -
and it is only for `g.loose`, things knocked flying. I once used it to explain why undergrowth at
tree bases "never drew", concluded 3505 trees had no bush, and wrote it into three files. The
undergrowth was drawing fine; it was **under the canopy**, which is a different problem with a
different fix. Two caches, two rules, and the wrong one sounds just as mechanical as the right one.

## Nothing in the terrain may be perfectly flat - and why the second half of that rule exists

Robert's rule, in his words: *"i want a fundemental design rule when building out terrarin, including
roads. i want nothing to be perfectly flat ... in real life you would never see perfectly straight
ground like this."*

**Where the flat ground actually was.** Not in the biome shapes - those have rolled for a long time.
It was the shore mask in `terrain.js` `under()`. Near water the land is brought down to sea level by
multiplying the whole height by `m*m*(3-2*m)`, and that multiplied the hills, the off-road detail AND
the road's own crown and roll down to **exactly zero** wherever a chunk touched water. A third of the
city touches water. A survey of 2290 patches of walkable ground found 184 that were planes to within
a centimetre over 20 m, and the worst of them was 200 m of road at `x=-576, y=888..1088` reading
`0.000` at every single sample. That is the screenshot Robert sent.

The fix is not "add noise". The level comes down to the water as before; what changes is that the
road surface is laid on **after** the mask (it belongs to the road, not to how high the land is), and
off the road a low, always-positive roll takes the place of the hills the mask removed. A shore flat
is still a rolling flat.

**The half that will bite whoever changes this next.** It is trivial to pass a flatness test by
turning the amplitude up, and the result is a game nobody can drive. `tools/notflat.mjs` therefore
fails in both directions, and the ride half is measured with game.js's own rules:

- `Getaway.terrain` **launches a car** when the ground's rate of climb drops by more than 1 m/s in a
  frame above 9 m/s. The ground is a 4 m sample grid of flat facets, so this fires on a *slope step*,
  not on a bump: 3.3% of grade appearing between one facet and the next is enough.
- Therefore **every term in a height function must be continuous in x and y**, and "continuous" means
  no booleans and no switches. Two of those cost a measurement each here. A gate that turned the
  junction shaping on and off (`|min(ru,rv)-e| < 1e-3`) is a 17 cm step in the ground wherever it
  flips, and took the car off the ground 44 times over 10 km of road against 13 for the terrain on
  its own. Narrowing the fade made it worse (52); widening it to 6 m fixed it (16). A noise field
  that read along `y` on one side of the diagonal and along `x` on the other was a 1.5 cm step, which
  is also enough.
- Do **not** judge the ride by the second difference of the ground. On a 4 m facet mesh that reads
  8-24 g at every facet edge and says the same about terrain nobody has touched. Put a spring under
  it: a 1.4 Hz, half-damped quarter car is what the player feels, and it moved from 0.360 g rms to
  0.375 g across this whole change.

## A hole in a floor indoors is a teleport to the street

An inside's floors are decks hundreds of metres under the city (`city/inside.js`). `deckFloor`
(`city/roads.js`) answers "what are you standing on" and, finding nothing, used to answer **the
ground** - which indoors is `z=0`, the pavement, 600 m straight up and inside the building you were
standing in. So the first stairwell with a real well in it, and the first lift shaft with a real
opening in it, did not drop anybody down a shaft. They fired people up onto the street, where the
building's own block promptly shoved them out of it, and the symptom read as "the lift threw me into
the road" rather than "there is a hole in the floor".

`deckFloor` now looks four times further down for a body that is `inside`, and when there is nothing
at all under one, stands it on that storey's own floor. **Any hole you put in an interior floor still
needs something to stop you walking into it** - a parapet, or code that steps you back out (the lift
shaft does the second; `interiors.js shaftStep`).

## What moves inside a building has to be DRAWN, not built

Same rule as the flags and the chimney smoke, and it catches people out again indoors because the
rooms are so obviously "built": a chunk's mesh is baked once and nothing in it can move. So the lift
cab, its doors, the landing doors, the floor indicator and the people walking between the rooms all
live in `city/interiors.js` and are drawn every frame through `living.js transit()`, which runs with
the scene painter. Only what stands still - the rooms, the stairs, the shaft, the glass - is built in
`inside.js`.

The corollary bit that cost an hour: **a drawn thing has no collision.** The cab is drawn, so the
floor under your feet in it is put there by hand each tick (`shaftStep`), and the stairs are NOT
drawn - each tread is a real `span`, because you have to be able to stand on it.

## Who is in the lift is decided when the doors close

Asking "is this person standing where the cab is?" every frame reads as equivalent to latching the
riders once, and is not. Riding up a tower for the first time **builds each floor as you reach it**,
and that frame takes long enough for the cab to travel further than any sane tolerance - so the test
says nobody is aboard and the lift leaves without you, mid-shaft. `tools/indoors.mjs` runs the ride
with a slow frame every seventeenth tick and gravity on the rider, which is what it takes to catch
this; the per-frame version drifts 19 m.

## A world can be uniformly wrong, and every ratio in it still agrees

Robert: *"make sure veerything is proopeortionall to the player, some things are way too small...
look at my screenshot of these tiny men in green, they are super tiny as well."*

He was right, and nothing here could have told him so, because **every model was only ever checked
against other models.** `sizes.mjs` compares what a model draws against the box it claims;
`catalogue.mjs` compares the list against the world. Both pass on a world where everything is half
scale. The thing that was wrong had no yardstick in the project at all.

So `tools/scale.mjs` compares against ONE number and nothing else: the player, 1.7 m
(`walker.js` collides a body from `w.z` to `w.z+1.7`). It reads that number back out of walker.js
rather than copying it, so moving the player's size fails the check instead of silently rebasing it.

The two faults it now catches, both of which were live:

| what | was | is |
|---|---|---|
| the training-ground soldier | 1.43 m, and its lowest box started .16 m up, so the squad **hovered** | 1.77 m, feet on the ground |
| the snow hut | 1.7 m walls with a **1.5 m door** - the 1.7 m player could not have walked through it | 2.65 m walls, 2.1 m door |

Two lessons worth more than the fix:

- **A figure can pass every height test you would think to write and still look wrong, because its
  feet are off the ground.** Measure the bottom as well as the top.
- **Height is the safe axis.** Making a building wider can push it into a road, a neighbour or a
  doorway; making it taller cannot. Every size fix here was a height.

## A façade tells you how big a building is, not its height

The house was 11 m wide and 5.1 m to the eaves, and it read as miniature - but not because 5.1 m is
short. `models.js building()` drew **one row of windows** for anything that was not an office
(`t==='office'?Math.floor(h/3.34):1`), so an 11 m house showed ONE floor with two metres of blank
wall over it. The eye sizes the whole building off the storey it can see and then has nothing to do
with the rest. Raising the height alone would have made it worse: more blank wall.

The window grid is on a 3.34 m pitch, so the only heights that read as a whole number of floors are
multiples of it: **3.5 one storey, 6.8 two, 10.2 three.** `rows` now follows `h` for every building,
and anything hung on the facade at an absolute height - a shop's awning, its sign band, the goods in
the window - had to be told which floor it belongs to, or a two-storey shop gets a plate-glass window
and a fascia hanging in mid-air over the street.

## Counting explosions out of `g.fx` is counting nothing

`g.fx` is a POOL of 240 (`dynamics.js FX_POOL`) shared by dust, sparks, smoke and explosions, and the
oldest is dropped first. `boom()` pushes its two `boom:true` layers FIRST and then about a hundred and
forty particles of fire, debris and smoke - so **an explosion reliably evicts its own layers within a
frame or two of going off.** A check that asks "are there boom layers in g.fx" measures how busy the
pool was, not whether anything exploded; it went green and red twice for reasons that had nothing to
do with the feature before this was understood.

Count the game's own event instead - `new Getaway(k=>{if(k==='boom')n++})` - which is emitted once per
explosion and cannot be evicted. `tools/carboom.mjs` does this.

The same arithmetic bounds anything that emits every frame: a car burning at full tilt puts out about
forty particles a second, so three burning cars on screen own half the pool. `destruction.js burning()`
only emits for vehicles within `BURN_SEE` (118 m) of the nearest player for that reason.

## A car parked at the kerb is not a car

`g.cars` holds the cars that are DRIVING: traffic, police, yours, and anything knocked loose. The
hundreds of cars parked along every kerb are not in it at all - `curb.js` bakes them into the parcel
mesh as world props of type `curbCar`, `mat:'stone'`, and `game.js unpark()` promotes one to a real
car on contact. So any feature written against `g.cars` silently does not apply to most of the cars a
player walks past.

This is what made "shoot a car until it explodes" fail even after the fuse was fixed: a shot at a
kerbside car found a `'thing'` of material `stone`, threw a puff of dust and did nothing - no health,
no sparks, no wreck. **Before you believe a vehicle feature works, try it on a car at the kerb**, and
if it should apply there, unpark it the way `collide()` always has.

## A feature can be complete and still never be reached

### The water had no animals in it, and every instrument said it did

`city/streets.js` is where every per-frame painter is called, and it had two `continue`s standing in
front of `eventArt` - `if(b.hw||b.hw2||b.lake)continue`, and the `b.north` branch below it.
`eventArt` is the one painter in that loop that is about things ON water, and **every chunk of Lake,
The Sound and Open ocean is `b.lake`** - 1,433 of them in seed 413 out to +-60 - while the whole north
coast takes the other branch. For all of those chunks the animal painter was never called. Not
throttled, not culled, not budgeted out: never asked.

So the ducks on the lake and the pod of dolphins in the Sound had never once been drawn in the game.

**`tools/ducks.mjs` and `tools/dolphins.mjs` were green throughout, and they could not have been
anything else.** Each calls `eventArt()` directly, so each begins on the far side of the gate that was
deleting its animal. They are excellent checks of the painter and say nothing whatever about whether
the painter runs. The same is true of anything else here that imports a draw function and calls it:
**a check that calls the painter cannot tell you the game calls the painter.**

What settled it was a photograph - a lake with a dock, parasols, two boats and nothing on the water -
and then a one-line probe run inside the live page that counted how many chunks round the player
reached `eventArt` at all. It said nine of nine gated. Both of those took minutes; the checks had been
agreeing with each other for months.

If you have added something that is drawn rather than placed, the question "does the game call it?" is
a different question from "does it draw?", and only one of them has an instrument. Ask the running
page.


The explosion, the fuse and the fuse timer were all written, working and tested, and shooting a car
still did nothing, because three different paths can wreck a vehicle and only one of them lit the
fuse: a crash went through `game.js damage()`, a shot took the health off by hand in `walker.js
shoot()`, and a blast took it off by hand again in `air.js boom()`. Each had its own copy of "the
vehicle is now wrecked" and only the first had a consequence attached.

Two things follow. **Grep for every place a quantity is written, not just the one you are looking
at** - `a.hp=` had three authors. And **a check that calls the painter directly cannot tell you the
game calls it**: `tools/carboom.mjs` drives the build-up through `g.fuses(h)`, the hook `g.step` uses,
because an earlier version called `burning()` itself and stayed green with the call site deleted.


## Water is in two places at once, and a body floats against the wrong one

`city/terrain.js` says "water sits at 0". That is literal: a water chunk's ground mesh IS the water,
painted flat at the terrain height, and `third.js waterOf()` lays a *second* surface over it - the
swell - which is a shader with `transparent:true` and an alpha that tops out at .78 and sits nearer
.1 over most of a wave. So there are two water levels at every point:

| | where it is | what it does |
|---|---|---|
| the painted water | `gnd(x,y)`, dead flat | **opaque**: it is what hides anything below it |
| the swell sheet | `gnd(x,y) + waveAt(x,y,t)`, 0.08 to 1.4 m above it | see-through, and front faces only |

Float a swimmer on `waveAt` and in the open ocean (swell 1.35 m) the whole body sits up to 1.4 m
clear of the water you can actually SEE, with a sheet of 10%-opacity blue over it. That is the
picture Robert sent of a squirrel standing on the sea. `third.js swimTop()` therefore rides the swell
exactly while it is small and keeps only a fifth of anything past 0.42 m, so the flat paint always
covers the part of the body that is meant to be under water.

The same two levels explain the second half of it: **front faces only.** From underneath, the swell
sheet is simply absent, so a dive sees nothing overhead at all until something draws a ceiling
(`reef()` does).

And there is no sea bed. Water at 0 means the bed and the surface are the same surface, nothing can
be placed below it by the chunk machinery, and `walker.js`/`game.js` both clamp a body's `z` to its
floor every frame. Depth is its own field - `w.dive` for a swimmer, `a.sunk` for a car - exactly as
the note on drowning cars already says. Never `z`, never `floor`.

### Water is no longer at 0 - and there is still only ONE water level

`city/hydrology.js` now decides where a waterway's surface stands, and `terrain.js` brings the land
down to THAT rather than to zero. Still water - the ocean, the sound, the bay, the lakes, an oasis -
is the datum and is still 0. Everything that flows stands above it and runs down to it: on seed 413
the medieval river's surface falls 7.4 m over its 24 chunks, and the Grand canal climbs to a summit
pound and comes back down by locks.

Nothing above changes. The painted water is still the chunk's own ground mesh and the swell sheet is
still laid over it, so there are still exactly two surfaces and `swimTop()` still reconciles them -
but the lower one is `ground()`, as it always was, and `ground()` now carries the river's height.
**Do not add a second source for where the water is.** Ask `ground()`, or `hydro(seed,x,y).z` if you
need the surface without the bank.

Three things cost a measurement each and are worth knowing before you touch this:

- **The water is not land and nothing that shapes land may touch it.** The earthworks (`corridor()` in
  alignment.js, `railGround`, `aptGround`) grade the ground to a surveyed line and knew nothing about
  water: they were filling a chocolate river in by 2.4 m where a line crossed it, and grading a
  canal's surface up and down by 3 m. That does not merely look wrong, it DAMS it. `holdWater()` is
  called at the END of `height()` for exactly that reason, and it also holds still water and its
  beaches at the datum - before it went in, one still-water sample in eight stood over a metre off
  sea level and the worst lake in the world was tilted 7.7 m up at one end.
- **Water is continuous under a road that crosses it.** Two attempts to keep a crossing's deck up by
  gating the water on how near a road is both flowed the water uphill, because `world.js` paints
  water right up to the road edge. The road fords it at the surface, as it did when the surface was
  0; a deck over it is a layer of its own.
- **A check that asks hydrology which way the water is running proves nothing.** `tools/flowline.mjs`
  did, and a mutation that ran a river backwards stayed green: hydrology reads its own levels, so the
  check turned round and walked the other way. It now asserts the SHAPE - a tent between mouths, with
  the mouths (which the zone map gives, not the water) as its low points.

## `f` means two different things inside `third.js sync()`

`sync(g,t,f=g.p,reach)` takes the focus body as **`f`**. Two hundred lines down, the crew loop does
`let f=this.fighters.get(key)` - the fighter's MODEL - and shadows it for the rest of the block. So

    if(b===f)diver=w        // always false. No error, no warning, nothing drawn.

cost a round on the reef: everything was built, nothing was ever called. The focus is taken as
`const crew=new Set,focus=f` before the loop now, and `tools/reef.mjs` fails on the shadowed version
by name. Grep for `let f=` before you compare anything against `f` in that method.

## Two grounds, not one

A world item's `h` and `z0` are heights **above the ground under its own middle** - that is what
third.js draws from (`base = gnd(o.x,o.y) + (o.z||0)`). A car's `z` is its height **above the ground
under the car**. Those are two different numbers and the collision test compared them as if they
were one, because the ground under an item (`o.g`) is recorded by only a handful of generators -
decks, piers, the breakwater, interiors - and is missing from boulders, crags, trees, walls and
nearly everything else.

On the flat the two grounds are equal and nothing shows. In the hills they differ by metres, and
both directions are wrong at once:

| the rock is | what you got |
|---|---|
| up the slope from you | any air under you and you fly straight **through** it: your 2 m of air "clears" its 1.9 m of height |
| down the slope from you | its box still **stops** you, floating in the air above it |

Measured on seed 413: 1,521 of 81,676 blocking items were decided wrongly by that test.

**So nothing asks for `o.g` any more.** `world.base(o)` answers where a thing really stands for
everything (one terrain sample, cached on the item as `o.gz` - items do not move), and
`world.inWay(o, z, G)` is the single answer to "is it in my way", used by the collisions in game.js
and by `clear()` for the AI's routes. `tools/throughrock.mjs` fails both ways on the old test.

Two things this cost finding out, worth writing down:

- **The grounded case was never broken.** 1,505 real rocks driven at from ten angles - 30,100
  approaches - and a car on its wheels was stopped by every one. `block` is set (332 of 332 of the
  big 8x9 outcrops), every box has real dimensions (0 of 81,676 with a missing or zero w, l or h),
  and the grid hands them all to `near()`. Three plausible causes, all measured, all wrong. The
  fourth needed the car off the ground - and the terrain launches one off any crest above 9 m/s.
- **The window the check looked through was a fixed 3.4 m from the car's middle.** A bus is 7.45 m
  long and a tanker 8.2, so either one's nose could be inside a rock before the check considered it.
  It is the vehicle's own half-length now.

### ...and between two BODIES, which nobody had looked at

The fix above is about an item against a body, and it is complete: `city/walker.js` and `city/foot.js`
both ask `world.inWay()` about walls, rocks and trees. An audit of the on-foot code looking for the
old `o.g` comparison found none - **that half was already done, and a claim that it still lived at
`walker.js:147` and `foot.js:41` was out of date.**

Every comparison of one **body** against another had the identical fault and nothing had caught it,
because until the city had hills there was nothing to catch. A walker's `z`, an officer's `z` and a
car's `z` are each measured from the ground under **that** body, so two people standing either side of
a 3 m bank both read `z = 0` and the game called them level. Measured on seed 413 over the 24 steepest
places in a 1 km square:

| test | frames | decided on the wrong height | worst real gap |
|---|---|---|---|
| an officer within grabbing range (`foot.js` `same`) | 7,212 | 61 | 2.26 m |
| officers shouldering each other aside | 13,400 | 932 | - |

That is an arm reaching through an embankment, a car running you over from a road below you, and two
officers standing inside each other on a terrace. **`walker.js high(b,g)`** is a body's height above
sea level - `b.G + b.z`, sampling the terrain only for the few bodies nothing records a ground for -
and **`apart(a,b,g)`** is the one way to ask how far apart two bodies are vertically. It is used by the
grab, the dog's charge, a car knocking a pedestrian over, which car you can get into, the officers'
separation, and the pickups (through `world.base()`, which is the item-side answer).

**Not converted, deliberately:** the shot path (`walker.js trace`, `shotFoot`, `scareDogs`) still works
in body-relative `z`. Its wall test reads an item's `z0` and `h` in the same frame, so converting half
of it would be worse than leaving it; the crosshair is accurate to 0.33 m and that is not worth risking
for a height error of a metre on a cliff. It is a known limitation, not an oversight.

`tools/footslope.mjs` holds it: an officer 1.2 m from the player but 2.2 m above or below her must not
have hold of her, and one on her own level must.

## And then there are four grounds, and the engine already knew

The next agent to read "two grounds, not one" will reach for a third concept. **Do not.** Measure
first; I did, and the answer surprised me.

The world already carries **any number of surfaces at one horizontal point**. A `span` item
(`city/roads.js`) is a drivable plane with absolute heights `a0..a1`; `deckFloor()` picks the one a
body is on; every car, walker and pedestrian carries `a.floor` and `a.deck`, and `physics.js`,
`walker.js`, `foot.js`, `traffic.js` and `motorists.js` all run off those. A parking garage
(`city/garage.js`) stacks **four** of them on the same thirty metres of land and you can drive up
through all of them. Measured on seed 413 before any of this work: **0 of 5,871 points on a deck lost
the deck they were on, and 0 of 5,871 points on the road underneath were snapped up onto it.** The
two headline failures everyone expects - falling through a bridge, being yanked onto one from below -
**were not happening.** Three sessions could be spent rebuilding a mechanism that works.

What was actually wrong was smaller, and all of it was the same shape - **nothing ever asked whether
there was something overhead**:

- **30 trees grew up through bridge decks** (seed 413, 4,761 chunks), because no generator could ask
  "how much headroom is there here?". There was no function for it. `city/layers.js headroom()` is
  that function now and `clearUnder()` applies it to every chunk.
- **Three cars were parked through a parking garage's first floor.** The storeys are measured from the
  ground at the garage's *middle*; a car was given the terrain under *its own wheels*. On a slope
  those differ by 2 m. One structure, two grounds again.
- **`World.place()` padded the item grid for `shiftY` and not for `shear`**, so a leaning Skyway span
  could be missing from a grid cell its own corner falls in, and `near()` would hand `deckFloor()`
  nothing at 90 km/h. It never fired in practice, which is exactly why it survived.

Two traps in measuring any of this:

- **`o.g` is believed by `world.base()` and ignored by `third.js`**, which draws every prop at
  `gnd(o.x,o.y)`. So setting `o.g` on an item to "fix" where it stands moves it for collision and not
  for drawing. (It is consistent today because every generator that sets `o.g` sets it to the ground
  at the item's own middle. Keep it that way.)
- **A span's footprint is not its box.** `shear` and `shiftY` lean it off its own `x,y`, and my first
  survey multiplied the shear by the span's length instead of dividing by it. It reported 399
  fall-throughs that did not exist, and the numbers looked entirely plausible. Any instrument that
  re-derives the footprint will eventually re-derive it wrongly: ask `layers.js covers()`.

`tools/layers.mjs` is the check, and it holds `layers.js` and `roads.js` to the same answer at 335,342
points so the two copies of that formula cannot drift apart.

## Headless browsers leak their helpers

`tools/cdp.mjs` spawns Chrome; Chrome forks a renderer, a GPU process and more, and macOS reparents
them away from the group you spawned. Killing the process you started leaves the rest. One session's
checks left **732** of them running and the machine stopped being able to start another - every
browser check then failed with "chrome did not start", which looks exactly like a broken check.

The driver kills the whole group **and** sweeps by `--user-data-dir`, which is unique per instance.
If you ever need to clear them by hand, that string is what identifies yours and nobody else's:

    pkill -f "user-data-dir=/var/folders/.*/sc-cdp-"

## `shade()` has no ceiling, so it breaks on anything near white

`models.js shade(col,k)` is `Math.floor((byte)*k + 3 or 10)` with no clamp. Every call in that file
is on a mid-tone, so nobody has been bitten yet - but the moment you brighten a near-white with it
you get a **three-digit byte**: `shade('#e9eef2',1.09)` is `233*1.09+10 = 264`, which is `'108'` in
hex, and `padStart(2,'0')` leaves all three characters in. The result is `'#108...'`, a nine-character
string that is not a colour.

Nothing throws. By the canvas spec an unparseable `fillStyle` is ignored and the previous value
stands, so the part is painted in whatever colour the box before it used - which reads as a z-order
bug rather than as a palette bug, and sends you looking in the wrong place.

Every interior wall and ceiling is near white, so `city/models-interiorprops.js` carries its own
`tint()` that clamps both ends, and a `wash()` that mixes towards white instead of multiplying -
because multiplying can only ever darken, and a pool of lamplight darker than the floor it falls on
is not light. If you brighten a pale colour anywhere, clamp it.

### Mutation testing in a checkout other agents are using

Breaking a thing on purpose to prove a check can fail means the repository is briefly broken for
everyone else in it, and a mutation script that is killed, or that times out inside `subprocess.run`,
leaves the mutated file in place. Restore in a `finally`, mutate one file at a time, keep each run
short, and check for leftover `.mutbak` files before you believe a green run - a mutation of
`destruction.js` left in flight by a backgrounded script is what made `carboom.mjs` go red on a tree
that was perfectly correct.

## Mutate a copy, never the tree

Breaking a thing on purpose to prove a check can fail is the only way to know the check is worth
anything - and doing it in the shared `city/` is how you lose work. In one session a mutation script
was interrupted between its mutation and its restore, and left two of them in the real tree: the
arrest camera reverted to the death camera's, and the line that stands a player's car down on `out`
simply deleted. Both survived a restore-from-backup that only checked the mutation it remembered.

Then the same session made the opposite mistake: it copied the tree to mutate it, but copied it
*while a mutation was applied*, so the copy's "pristine" was already broken - and the control run at
the end failed too, which looks exactly like a real fault in the code.

So: **`rsync -a --exclude=.git ./ $COPY/`, mutate the copy, run the copy, delete the copy.** Nothing
in the shared tree is touched, nothing has to be restored, and the control run means what it says.
Check the mutation really applied (a pattern that silently matches nothing reports "(no change)" and
passes, which is a green run that proves nothing).

## A check pinned to a spelling has a silent off switch

Five of these turned up in one session, and **not one of them was caused by a bug**. Every one was
caused by somebody refactoring in good faith, and every one left a check that either failed about
nothing or passed while testing nothing:

| check | what it grepped for | who turned it off |
|---|---|---|
| `scale.mjs` | the literal `w.z+1.7` in `walker.js` | the two-grounds fix rewrote it to `inWay(o,w.z,w.G,1.7)` — the player is still 1.7 m |
| `hearth.mjs` | the **comment** "a log cabin: log walls … stone chimney" in `models.js` | the cabin moved to `models-homes.js` and was reworded — the chimney never moved |
| `landing.mjs` | `if(climb>0&&!(a.settle>0))` in `game.js` | the ramp code moved to `physics.js` with the guard intact |
| `ramps.mjs` | `}else if(t==='ramp'){` | another cut left ` else if`, so it reported "the ramp model is gone" about a model on line 712 |
| `knockdown.mjs` | two anchors in `models.js` to slice between | both anchors moved, so it ran **four assertions against an empty string** and had been passing that way for an unknown time |

The fix in every case is the same: **ask the question about the behaviour, not about the text.** Find
whichever file draws the cabin and check it builds a chimney. Find whichever file applies the ramp
climb and check the settle window guards it. Accept either spelling of the player's height. If the
thing you want to grep for could be written two ways, you are writing the wrong check.

The dangerous half is not the red ones. `knockdown.mjs` was **green** while asserting against an
empty string.

## A sampling check is only as true as its sample

`tools/catalogue.mjs` swept the world for every model type the game places, and asserted the model
catalogue names all of them. It stepped **two chunks at a time** — it had never looked at half the
world. It passed for as long as it existed.

Stepping by one and reaching further out took it from 169 model types to **214**. The 45 it had never
seen included the palace, the villa, the suspension bridge, the mine headframe and adit, the ore cart
and ore rail, the beacon house, the kiln and the mill wheel. They were in no category, so they were
absent from `models.html` — and `models.html` is the page the entire visual renovation was organised
around, so **nobody renovated them**. A gap in a sampling check turned into a gap in the work.

The same sweep, widened, is also what proved `parkade` is drawn but never placed anywhere.

## A stride is not a free parameter in a world made of periods

The section above is the mild version of this. `catalogue.mjs` stepping two chunks at a time saw half
the world. What follows is what happens when the stride shares a factor with a period the world is
actually built on: the sweep sees **none** of that feature, for ever, and nothing says so.

`city/world.js` puts a Bluewater Bay column on `mod(i,9)===0`. So does a Dry wash, a Grand canal and
the railway; the rivers are on `mod(i,18)===0`. `tools/composition.mjs` swept `i+=3` from `-260`, so
every column it ever looked at was **1 mod 3** — and every one of those features sits at **0 mod 3**.

It never sampled one. Not on any seed, not in any run, not once since the day it was written.

| | cities | countryside | water | margin | bay |
|---|---|---|---|---|---|
| step 3, as it shipped | 49.8% | 37.0% | 13.2% | 12.8 | **0.00%** |
| step 1, the truth | 45.2% | 35.2% | 19.6% | **9.9** | 5.97% |

Two of that file's own three rules were broken while it reported green: cities 45.2% against a bar of
48, margin 9.9 against a bar of 12. And the figure it did report fed a "the margin has drifted from 21
to 12.8" story into three separate reports and an open decision put to Robert. **A wrong number is
bad; a wrong number that is reassuring costs more**, because it ends the investigation.

**It was not only the bay.** Every watercourse in this game runs on that same nine-column lattice, so
one stride took all of them together — ten of the world's 86 zones: Bluewater Bay 5.971%, Grand canal
0.512%, Dry wash 0.498%, Stone bridge river 0.490%, Rail line 0.475%, Frozen river 0.232%, Lava river
0.232%, River 0.211%, Chocolate river 0.144%, Pacific Steps 0.006%. **The check that exists to say what
the world is made of had never seen a river, or the railway.**

Its "nothing has been lost" rule was satisfied by 76 zones against a floor of 70 while ten were
missing. **A floor cannot notice an absence** — only a name can, which is why that rule now lists
zones by name.

`tools/groundcover.mjs` had the identical fault one file over, and was hiding a real defect with it:
`ford`, the creek bed a car wades through — which `physics.js` gives a flood level, a sink depth and
its own grip, and which `freight.js` prints "High water" over — had **no ground cover drawn on it at
all**. It fell through every branch of `palette()` to `return null`. A ford only happens where a road
crosses a watercourse, and the sweep could not see a watercourse.

### How it was found, which is the part worth not repeating

By hand. By reading a water tally and noticing it did not mention the bay. Nothing in the repository
would ever have caught it, and nothing would have caught the next one either — so `tools/alias.mjs`
now finds this class mechanically: it reads the periods out of `city/` **with axis and residue**, finds
every chunk sweep in `tools/`, and fails on any that can never land on a feature's residue.

It separates **blind** from **biased** and fails only on blind. A sweep reaching a feature's residue at
half its true rate is fine for "does one of these exist" and wrong for "how much of the world is this";
those are printed, not failed. *A check that fails on everything it can measure is a check people turn
off.*

It found **20 blind sweeps across 18 files** already in the repository. Almost all are blind on the `j`
axis to road-layout rows — `j=1 (mod 4)` a side street, `j=3 (mod 6)` an intersection, `j=13 (mod 18)`
a level crossing. Which means `verge.mjs`, the four `buried*.mjs` and `throughrock.mjs` had never once
examined a chunk with a crossing in it, and a crossing is precisely where a verge, a buried item or a
rock through the carriageway goes wrong.

### And it caught three blind spots in itself

This is the only reason it is worth anything, and all three are the same shape as the fault it hunts.

1. **Its own self-check fired on the first run.** `composition.mjs` had just been changed to `i+=STEP`,
   a named constant, which the pattern did not match — so it reported *zero sweeps* in the very file
   that started all this. It now resolves `const NAME=<number>`, and a stride it cannot resolve is
   **reported, never skipped**: a stride nobody can read is a stride nobody is checking.
2. **It assumed every feature sat at residue 0, on both axes.** Neither holds — the expressway is
   `mod(i,18)===4`, a level crossing `mod(j,18)===13`, an oasis `mod(i,3)===1 && mod(j,3)===1`. It
   called `distance.mjs` blind to "period 3" for a sweep over `j` when the thing on period 3 is on `i`.
   **A check that names the wrong file is worse than no check**: it teaches people to scroll past it.
3. **Its "could not parse" list reported `mod(n,16)` counting fish and `mod(h,13)` counting hours** as
   unchecked world periods. A report that is not true is how the one real line in it gets missed.

### The rule

A stride over chunk indices is safe only when it is coprime with every period the world declares. Here
those are 2, 3, 4, 6, 9, 13, 18 and 40, so the safe values are 1, 7, 11, 17, 19, 23, … **Use 1.** Both
files this was found in cost under 20 seconds to read every chunk. If a stride is genuinely meant to
*enumerate* a feature rather than sample the world — `tools/rail.mjs` steps `i+=9` because the railway
**is** every ninth column — it goes in `DELIBERATE` in `alias.mjs` with its reasoning, and covers only
the one file and stride named.

### Then all twenty were widened, and three of them went red

The twenty blind sweeps above were fixed on 1 January: every one of them now reads a stride that shares
no factor with any period the world declares, each with a comment saying what it could not see and why
the new value is safe. The point of this entry is what happened next, because it is the whole argument
for doing it at all.

**What the wider sweeps could suddenly see.** Not a rounding difference - whole populations:

| check | before | after |
|---|---|---|
| `emptiness.mjs` | 26 zones in its census | **51 zones** |
| `throughrock.mjs` | 206 rocks in the hill country, 57 standing over something | **449 rocks, 120 standing over something** |
| `buried.mjs` | 322 models built, 27 with a box sealed inside another | **346 models, 39 with one** |
| `buriedrock.mjs` | 56 buried boxes of 11,300 | **96 of 12,618** |
| `distance.mjs` | 1,174 chunk tints pinned against the real world | **6,761** |
| `sizes.mjs` | 233 solid models measured against their boxes | **251** |
| `canopy.mjs` | the tallest tree it could find was 49 m | **50 m** |

A census that had been reporting on **26 of the world's zones while believing it covered the world** is
the same fault as `composition.mjs` above, one file over, and nobody noticed for the same reason: the
number looked like an answer.

**And one of them was answering questions wrongly.** `tools/elevation.mjs <type>` draws a placed item
so you can look at its shape; on the old `i+=2, j+=2` sweep `node tools/elevation.mjs bench` answered
*no "bench" placed anywhere in the swept world - it may be built inside a building, or drawn by
something other than prop()*. There are benches. It now draws one, in 2.2 s against 1.9 s. An
instrument that says a thing does not exist is worse than one that is merely imprecise, because
somebody acts on it.

**Three went red, and two of the three are faults in the game.**

1. **`basins.mjs`: the water the names could not describe. FIXED - see below.** Water in the middle of
   11 of 2,401 chunks of seed 413 whose zone is not in `WET` in `city/world.js` - Copper Gorge (7 of its
   18 chunks in the window), Pelican Bluffs (2 of 18), Moss Landing (1 of 24), Glasswater Falls (1 of
   12). This is exactly the fault `Breakwater` was added to that list for: `region.js`'s macro landform
   uses `wet()` to bring its hills down to the water, so a zone missing from the list gets a hill raised
   out of the water with a cliff on the end of it. **Every one of the 11 chunks has at least one odd
   coordinate**, so the old `i+=2, j+=2` from `-24,-24` could not reach a single one of them - and two
   of them, Moss Landing and Glasswater Falls, sit at an even `j` and an odd `i`, which means fixing the
   `j` stride alone would still have missed them.
2. **`sizes.mjs`: `landing` is drawn 5.6x the box it claims.** The Alder Lake jetty
   (`city/alder.js`, `add('landing',bank(seed,Y)+2,Y,4,6,2,'wood',0)`) declares a 4 x 6 m block and
   draws fifteen deck planks stepping 0.77 m out over the water - 11.5 m of deck - on four pairs of
   piles at `x = 0, -3.6, -7.2, -10.8`. The piles are 5 m tall and stand clean outside the collision
   box, so you drive through them at car height. The file's own threshold of 3.6x is set at the
   foliage floor and catches only gross errors; this is one, and the only one: of the 251 models the
   widened sweep reaches, the next worst is `icehut` at 3.0x, which that file's comments explain and
   accept, and it was the worst in the world before `landing` came into view. Fixing it means moving
   the jetty's block and its drawing together in `city/alder.js` and then looking at it, so
   **`sizes.mjs` is RED until somebody does**; `LIMIT` was not raised to make it green.
3. **`distance.mjs`: the check was asserting the wrong thing, and was right about the game.** Its slope
   lighting rule compared each quad against the CHUNK's flat colour, when `city/distance.js` multiplies
   `lit` (clamped to 0.74-1.20) by the SAMPLE's own tint - the chunk colour after rock, after snow and
   after `leafy()`, which lifts green ground up to 1.12x on the red channel. Measured over 34,686 plain
   quads: against the chunk colour the spread is 0.8156-1.2023 and six quads sit outside the band;
   against the sample's own tint it is 0.8256-1.1767 and none do. The band was not touched - the
   reference was wrong, and pinning each quad to its own tint is the tighter rule. The first chunk to
   break it is seed 413 at `-10,7`, a row the old `i+=3, j+=3` could never land on, and it breaks it
   by 0.2%.


### The water the names could not describe

`basins.mjs` above, fixed. Read it first: it is the red, and this is what was behind it.

**The four zones were fourteen, and the eleven chunks were a hundred and eighty-four.** The `48 x 48`
window the check sweeps is the middle of the city, and the water it found sticking out of it was the
bottom of a list. Asked over the whole of the three hand-authored corridors instead - 1,692 chunks -
the macro landform is raising hills out of water in **184 of them on seed 413** (181 on seed 7, 179 on
seed 4242), across fourteen districts and not four:

| | |
|---|---|
| the north coast | Cypress Cliffs 38, Driftwood Cove 25, Port Luma 14, Heron Summit 6, Moss Landing 2, Glasswater Falls 2, Cathedral Woods 1 |
| the valley and the divide | Kestrel Coast 34, Twin Forks 16, Snowcap Divide 13, Copper Hollow 10, Juniper Point 8 |
| the pass | Copper Gorge 9, Pelican Bluffs 6 |

**Adding the names to `WET` would have been the wrong fix, and it is worth saying why in numbers.**
Measured over the same window: of Copper Gorge's 18 chunks only 9 hold any water at all, and the water
covers 32% of those nine. Pelican Bluffs 5 of 18, Moss Landing 2 of 24, Glasswater Falls 1 of 12.
A name in `WET` tells the landform that all 48 m of every one of those chunks is water; the four names
together would have declared 72 chunks water to cover 17. That is the oasis's quantisation fault again
(see `SHORE` in `city/world.js`) and the cone it produces is a dead level foreshore.

**The river does not know where the district boundary is, and that is the whole shape of the fault.**
The river down Copper Gorge is 14 m wide and runs the length of the pass; the creek, the falls pool and
the sea on the north coast run the length of that corridor. A district there is neither water nor dry
land - it is a gorge with a river in the bottom of it. No name can answer for water like that, in
either direction, which is why one more name was never going to be the fix and why `Breakwater` being
on the list was always a coincidence of that town being exactly one district wide.

So the **region** answers, not the district. The four hand-authored regions that draw their own surface
(`pass.js`, `scenic.js` with the mesa and the frontier behind it, `earth.js` with the divide behind it,
and `hills.js`, which draws no water) each export the water expression their own `surface()` paints
from - `passWater`, `coastWater`, `divideWater`, `frontierWater`, `valleyWater` - and `world.js` asks
them through the SAME `in` test `groundSurface()` already dispatches on. **Nothing in it names a zone,
a seed or a coordinate**, and a district added inside one of those corridors is covered the day it is
added. `if(z==='Breakwater')` in `wet()` became a one-entry table (`PART`) at the same time, because it
was a rule for one place standing where the general one had to go.

**It only ever adds, and that is measured, not tidy.** Over 101,347 chunks on three seeds, `wet()`
gained 544 chunks and **lost none**. The one place where the shape disagrees downwards is Whale Sound:
52 of its 144 chunks are headland and open hillside with no water in them. Letting a shape overrule a
name there would take water away from the landform, and that is the one direction that costs - it is
what the oasis note measured at 3.8 m of extra height and a red `abutment.mjs`. **A name says a
district is water; a shape may only say that a chunk also is.**

**The ground moved, and here is how far.** `wet()` feeds the cone, the cone feeds `land()`, and `land()`
is what the district picker scores a block on - so 566 of those 101,347 chunks (0.56%) came out as a
different district. Every geography check was re-run on both builds:

| check | before | after |
|---|---|---|
| `basins.mjs` | **RED**, 11 of 2,401 chunks | green, 2,401 of 2,401; spread 12.9 m and lift 7.0 m unchanged |
| `geography.mjs` | 89.7 km of road, gradient med 2.33% p90 10.90% p99 17.70%, 90 level windows over 300 m | **92.4 km**, med 2.34% p90 **10.77%** p99 **17.63%**, **72** level windows |
| `roadgrade.mjs` | over the ceiling 0.1647% (1,933 of 1,173,991), med 2.94%, p90 13.86% | **0.1594%** (1,870 of 1,172,926), med **2.85%**, p90 **13.63%** |
| `crossfall.mjs` | all roads med 2.51%, p90 11.56%, 27.6% over 6% | med **2.47%**, p90 **11.25%**, **26.5%** |
| `cutfill.mjs` | 20.4% in cut, 57.4% following the ground, fill in the water 0.49 m | 19.9%, **58.0%**, **0.36 m** |
| `notflat.mjs` | median 1.52 m off a plane, 0.00 take-offs per km | 1.53 m, 0.00 |
| `heights.mjs` | 98 Heights blocks, 30 domes | 104 blocks, 32 domes |
| `composition.mjs` | thinnest seed 555: 49.5 / 35.7 / 14.8, margin 13.8, 86 zones every seed | identical; no seed's water share moved, every zone still present |

The 89.7 -> 92.4 km of road is the fix arriving where you would want it to: `drivableRuns` refuses to
lay carriageway on ground steeper than `TERRAIN.scarp`, so **2.7 km of the corridors' roads were being
withheld because the land they crossed was a face that should have been a riverbank**. Every gradient
figure in the table moves the same way, because bringing a hill down to the water it stands in is what
the cone was written to do.

Five more checks outside the geography set were run on both builds because this is the term the oasis
note says they are sensitive to - `roadgrade` (above), `abutment`, `shoreline`, `moorings` and
`drowning`. All five are green on both. **`abutment` in particular stays at 0 deck ends standing proud
of what they join**, where the oasis change measured one at 0.79 m: the difference is the direction.
Taking water away from the landform raises ground under decks that were built to meet it; giving water
back only ever lowers it.

**And the ground really does come down, never up.** Sampled over the three corridors on seed 413 -
29,069 points of `terrain.js` `ground()` on both builds:

| | mean movement | largest | came down | went up |
|---|---|---|---|---|
| the pass | 2.34 m | **16.0 m** at -90,736 (30.4 -> 14.4) | 52.3% of points | 0.0% |
| the north coast | 0.37 m | **11.5 m** at 290,1595 (32.6 -> 21.1) | 9.7% | 0.0% |
| the valley and the divide | 1.03 m | **33.5 m** at 2230,-310 (51.4 -> 17.9) | 15.0% | 0.1% |

The mean slope over the pass falls 0.273 -> 0.256 and its steepest sample 4.12 -> 3.76.

**One correction to the diagnosis that opened this, because it was half right.** "A hill raised out of
the water with a cliff where the two meet" is true of the regions' HILLSIDES - the 16 to 33 m above -
and it is not true at the water's own edge in the pass. `pass.js` `passHeight` already multiplies its
own height to nothing at the river (`gorge = 1 - smooth((river - 9) / 25)`), so a transect across the
river at x = 0 reads 0.0 m in the channel and a 202% wall up the gorge side on BOTH builds: the wall is
the gorge's own carved face and `wet()` never controlled it. What `wet()` controlled was the macro term
standing tens of metres proud across the rest of those districts, which is where every metre in the
table above came from. Worth stating plainly: a fault can be real, matter, and still not be in the
place the first description put it.

**And the check that found it was still sampling one point in 2,304 square metres.** `basins.mjs` read
`surface()` once per chunk, at (24, 24) - true enough of water that is a BAND, useless for water that
is a SHAPE, which is the only kind that was ever missing. It now asks whether the chunk holds water
ANYWHERE, at a 3 m step deliberately coprime-in-spirit with the 4 m step the fix itself walks, so the
instrument cannot share the fix's blind spots. **On the old build that finds 19 wrong chunks instead of
11** - among the eight it could not see before is the single stream chunk in Cathedral Woods, a district
that is otherwise 48 chunks of redwood. The window costs 12 s instead of 3. No threshold was touched.

### Two more blind spots, this time in alias.mjs

Both were found by using it, and neither is fixed - they are written here because a check people trust
is more dangerous than one they do not.

1. **Coprime is necessary and not sufficient: the loop also has to be long enough to go round.**
   `alias.mjs` judges the stride alone, as though every loop ran for ever. A loop that takes fewer
   steps than the period cannot cover the period whatever its stride. `distance.mjs` stepped `i+=5`
   across 53 columns - 5 is coprime with 18, and `alias.mjs` passed it - but eleven columns land on
   `{1,2,4,6,7,9,10,12,14,15,17}` mod 18 and **never on 0, which is every river in the world**. Eleven
   of the eighteen residues, reported as clean. The same arithmetic is why `verge.mjs` can honestly use
   `i+=7`: 121 columns at 7 is exactly 18 steps, which is one full period of 18, so it lands on all
   eighteen residues. **If that window is ever narrowed, the stride becomes blind and nothing will say
   so.** A coverage check - does this loop, as written, reach every residue? - would catch both cases
   and is a dozen lines.
2. **A sweep spelled `i++` is invisible to it.** The pattern reads `i+=N`, so `for(let i=-30;i<=30;i++)`
   is not counted as a sweep at all. Every such loop is a stride of 1 and therefore safe today, but it
   means the inventory is incomplete: `sizes.mjs` and `verge.mjs` each had one, and they are now
   spelled `i+=1` so that the check can see them. Any other spelling - `i = i + 2`, a decrementing
   loop - is equally invisible.

### What a stride of 1 costs, measured

Every one of these was timed before and after on the same machine, sequentially, one at a time, while
other agents were working on it - so the absolute numbers are noisy and the pair is not. The sixteen
files together went from 5m16s to 8m38s, and two of those afters are short runs that stop at the red
they found. The two that moved most: `distance.mjs` 52.6s -> 119.1s (it reads
5.7x, 25x and 7.7x more chunks in its three sweeps), `buriedrock.mjs` 33.3s -> 66.5s on a cold cache.
`verge.mjs` is the one case where 1 was not taken on both axes: 121 columns x 491 rows x 3 seeds at
`i+=1, j+=1` is 178,233 chunks, and `i+=7, j+=1` covers every residue on both axes in 26,514 - the
reasoning is in the file.

**And a cache is keyed by the sweep that filled it.** `buriedrock.mjs` caches its placed examples in
the OS temp directory, so on any machine that already had one, widening the sweep would have changed
nothing at all and the check would have gone on reporting the old answer. The cache file is named
`buried-examples-413-stride1.json` now: change the sweep, change the name.

## The suite was running the instruments as if they were checks

`tools/suite.sh` did `ls tools/*.mjs`. Not everything in `tools/` is a check: `look.mjs` takes
screenshots, `elevation.mjs` and `render.mjs` draw a model, `cdp.mjs` is a protocol client. Run with
no arguments a tool exits non-zero, so **the suite failed on them every single run**, which trained
everybody to read past a red suite — and `look.mjs` with no arguments *launches a headless browser*,
so the suite was one of the things filling this machine with Chromes.

A tool now says so in a comment on one of its first three lines (`// TOOL, not a check`), and the
suite skips it. If you add a file to `tools/` that is not a check, mark it, or the suite will run it.

## `z` is the BOTTOM of a box, and a model drawn a metre up looks exactly like one that is not

`Model.box(x,y,z,w,l,h)` and `Mesher.box` both take `z` as the box's **underside** and build upward
to `z+h`. Read as a centre it is out by half the height; read as "roughly where the thing is" it is
out by whatever you typed.

`city/verge.js wirefence` had `box(0,t,z(t)+.95,.13,.13,1.9)` for its posts. Every army-base
perimeter fence in the world therefore ran from 0.95 m to 2.85 m - **a metre of daylight under every
post**, with the mesh strands drawn at the right heights beside them. It had been there since the
fence was written, and nothing saw it:

- `tools/sizes.mjs` measures a model's WIDTH against the box the item claims, never its height.
- `tools/verge.mjs` checks the ITEM - its zone, its material, its snow flag, that it stands on the
  ground - and never builds the model.
- A screenshot of a fence a metre up a snowy bank looks like a fence.

**What found it was counting the boxes a built model emits, model by model, and reading the list.**

A general "nothing hangs in mid air" check was written and thrown away: a reflector bolted to a post,
a ladder rung, a sign face and a bumper are all held on SIDEWAYS, so a column test reported 31 of 44
models and would have needed an allow-list longer than the check. What does work is one question -
**the tallest box in a model is the thing that holds it up, and it has to reach the ground or stand
on something that does** - with `bale` declared as the single exception, because a round bale is a
stack and nothing in it is a post. Mutated by putting the `+.95` back: red, naming wirefence.

## A branch below a `return false` guard is a model that silently becomes an orange box

`vergeModel()` ended with

    if(o.type!=='linepole'&&o.type!=='markerpost')return false
    ...
    if(o.type==='snowpole'){ ...eight bands, a reflector... }

so the snow pole branch was **unreachable**. vergeModel answered no to every snow pole in the world,
the chain fell through to the `else` at the end of `models.js prop()` - which paints an unclaimed
item as one box of `#c48744` with two stripes - and every snow pole in the game was a brown-orange
post with the carefully-written banding sitting in the file, never called.

This is the opposite of the duplicate-name trap `tools/typenames.mjs` catches, and nothing catches
it: the type IS claimed, by code that cannot run. `tools/verge.mjs` was green because it asserts the
snow pole's ITEM is over 1.8 m tall and in a snowy zone, both of which were true.

**The cheap detector is a palette census that builds every type and prints its box and colour count.**
A model that has fallen through to the generic fallback reports a flat `3 boxes / 2 colours`, which is
unmistakable in a list. Put the guard at the END of the chain of branches, not in the middle of it,
and read the counts after you move a branch.

## A check that pins a PLACE, or a tick budget, stops testing when the game grows past it

Two checks were found dead on the same afternoon, both for this reason, and neither said so.

**`tools/chop.mjs` had been crashing, not failing.** It put a rare car down at `(14, 12)` - a fixed
spot beside the world origin - because when it was written every run began at the origin. Since
`game.js` started asking `city/start.js` for a different road per seed, seed 413 begins 752 m away,
the planted car sat 736 m from the player, a NEARER rare car took the premium slot in the wanted
list, `match()` returned nothing and the check died on `item.full` of `undefined`. A `TypeError` is
not a failing assertion: everything below line 24 - the valuation ladder, the repair rule, the sale,
the career credit, the cancellation, the wreck - had been testing nothing at all. Plant test props
**relative to `g.p`**, never at a coordinate, and assert that what you planted was found before you
read a field off it, so the next person gets a sentence instead of a stack trace.

**`tools/discovery.mjs` ran out of ticks in mid-air.** It drove at a secret's ramp and stepped the
world 240 times (2 s at `H = 1/120`), which comfortably covered the flight off the old tent-shaped
ramp - 6.5 m up, 37.9 m long. Squaring the ramp off on all four sides (PROGRESS-LOOP, "Ramps slope
on all four sides") made that 7.23 m and 38.97 m, and the car now touches down on tick **243 to 249**.
The secret is awarded by the LANDING - `flight()` only calls `take()` when `game.js` hands it `land` -
so the loop was stopping three to nine ticks before the only moment that mattered. Nothing was wrong
with the secrets: they were placed, reachable and registered the whole time.

**So: loop until the thing RESOLVES, and assert that it resolved.** The loop now runs until the trial
is settled and the car is back on the ground, and a separate assertion says *"the car never came down
- the flight outlasted the budget, so the landing never happened and nothing below was tested"*. Put
the old 240 back and that line is what you get, instead of a bare falsy assertion twelve lines later.

## A sweep box is a pinned place, and the hills moved both ends of the rock check

Two checks were found red the same afternoon, neither of them about a bug, and both for the same
reason: they measured the world at a point that was no longer the point that mattered.

**`tankdrive.mjs` said "no tank is placed anywhere in a sweep of seed 413".** It read as the tank
work having been lost. It had not been. The check swept chunks `i -30..30, j -14..60` - region rows
-2..1 across and **-1..2 down**. `world.js biome()` puts one of each ready biome in the RING of 12
regions round the start, and that ring is rows -2..1 **both ways**: on seed 413 the two military
regions land at (-2,-2) and (1,-2), one row above the top of the box. Sweeping the world itself
found 1,140 military chunks and 88 parked tanks, 7.4 x 3.8 x 2.8 m, none of them `gone`. *The army
base was never gone, and neither was the tank.* The fix is to ask rather than guess: `zone()` is the
same function the generator asks, so the check lists the Army base chunks, sorts them by distance
from the start and streams the nearest. And because **"the army base is gone" and "the tank is gone
from the army base" are different bugs that used to give the same sentence**, the biome is now
asserted separately and first, in its own words.

The same run turned up a second place-pin in the same check: `parkTick()` parks every prop vehicle
within 211 m, an army base is three chunks of them, and `g.cars.find(a=>a.model==='tank')` picked
whichever chunk streamed first and then asked whether it stood where a *different* prop had been.
Every parked car carries `home`, the id of the prop it replaced. Ask for that one.

**`throughrock.mjs` said "2 of 111 rocks flown straight through", which reads as a car driving
through solid rock, and was not that either.** Part 1 picked its rocks by `rise` - the ground under
the rock against the ground **12 m + half a rock** downhill - and then flew a car at them. But the
collision test never sees that number. A car is stopped when its box meets the rock's box, which
happens about (rock half-length + car half-length) short of the middle, and the only height
difference `inWay()` can get wrong is the one between *those two* grounds. On gentle country the two
numbers are the same thing. On the world the geography overhaul is building they are not: of 93
rocks the old filter picked, **13 had no step left at all at the bumper**, and three of those had the
ground beside the rock more than a metre *above* the rock's own ground. The accused boulder (`5,-4/4`,
x 260, y -169) rises 2.42 m over 12 m and **0.16 m at the bumper** - the car climbs the hill on the
way in and arrives genuinely 30 cm over a 1.9 m rock. Tick by tick, `dz` at contact was 0.01 m.
`inWay()` was right every time; the filter was asking it to find a step that was not there.

So the slope is now measured where the test uses it, and the car is flown at `h + step/2` - over the
rock's own `h`, so the one-ground test still calls it clear, and under the rock's real top. Census
over the same sweep: of 12,865 blocking items at two car heights, the one-ground test decides **603
blocking thin air and 198 letting a car through**; `inWay()` gets all 801 right.

**And the other half of the same check was starving.** Part 3 ("on the flat nothing changed") picked
the rocks that HAPPEN to stand on level ground: 47, then 36, then 33, and 19 and 13 earlier the same
afternoon, on terrain three other agents were moving. Its pass or fail hung on the weather. Lowering
the threshold would have left a check that tests less every time the hills grow. It was never a
question about level ground: it is that **where the two grounds are the same, `inWay()` still answers
the plain height test** - and that can be asked at every rock's own ground (`w.base(o)` as `G`), which
holds for all 312 of them and can never run out of sample.

**The rule.** A sweep box, a sample filter and a candidate set are all pinned places. Before you
believe a check that counts something, ask whether the quantity it filters on is the quantity the
code under test actually uses. If the world can move the two apart, it eventually will.

### And one landform can be hiding another's ramp

`tools/earth.mjs` went red in the same hour, at 0.4477 m per metre against its 0.35 limit, and this
one WAS a fault in the world: `earth.js valleyHeight()` eased from the natural ground to the valley
bed over a flat **52 m**, whichever edge of the valley you crossed. A smoothstep's steepest gradient
is `1.5 * drop / length`, so once the overhaul's macro relief left 15-19 m of country standing
outside the valley mouth, the valley ROAD drove in through 46% of grade. The length follows the drop
now (`1.5 * drop / 0.18`, never under the old 52 m), and the worst road gradient over 64 seeds went
**0.459 -> 0.269 m/m, 5 of 64 seeds over the limit -> 0**.

The first attempt lengthened all three fades and made it **three times worse** - 1.25 m/m at x=789.
`terrain.js` flattens the shared saddle east of the valley by pulling the base toward zero between
x=812 and x=954, which is a 17 m ramp of its own, and **the fully-formed valley had been covering it
the whole time**. Fading the valley out earlier uncovered it. So: when you shorten or soften one
landform's reach, you are not only changing that landform - you are uncovering whatever the thing
underneath was doing where nobody could see it. Measure the whole profile, not the place you were
aiming at.

## Two lists of the same numbers in two files are one refactor from lying to the player

`city/discovery.js` wrote the jump gates down twice: `furnish()` places the posts at chunk-local
`y = 24` (and `22, 30`), and `flight()` scores a gate at `dy = 12` (and `10, 18`) from the ramp. The
same gates, in two expressions, with nothing comparing them - exactly the pair that `rampTop()` was
pulled into one place to avoid. **Move either one and the player flies between two posts and scores
nothing**, while clear air a few metres up the jump scores instead.

`tools/discovery.mjs` was blind to it, because a check that drives straight up the middle crosses the
trigger wherever the trigger happens to be. It now **measures where the game actually scores**: step
the car up the jump and note every distance at which `passed` goes up, then assert those are where
the posts stand, that the number of gates scored equals the number of gates of posts on the ground,
and that the gap the physics allows fits between the posts you can see. Mutations that go red:
posts moved without the trigger, trigger moved without the posts, a gate of posts deleted, and the
posts set wider than the gate.

## Finding nothing must never look like finding nothing wrong

I wrote a palette census for `city/verge.js` — 22 models that no check in this repository had ever
looked at — and it took **three attempts** before it could catch the bug it was written to catch.
Every failed attempt printed a confident, well-worded green line.

1. It grepped `verge.js` for `t==='x'`. That file writes `type==='x'`. The type list came back empty,
   and an empty list made the sweep's own `size < WANT.length` guard false on its first test, so the
   loop never ran once. It then reported **"no verge items at all in 6,561 chunks"** — blaming the
   world for a regex that did not match.
2. Fixed, it found all 21 types. But it stopped sweeping when its example map reached `WANT.length`,
   and the map was keyed by type **and style** while `WANT` counts **types** — so a few types with
   several styles filled the quota and the sweep quit early, before it ever reached a snow pole. The
   mutation test proved it: the real snow-pole bug, reintroduced verbatim, **passed**. The census was
   green about a model it had never built. Fixing it took the census from 23 variants to **44**.
3. Only the third version fails, by name: `snowpole/0 is 2 colours at some positions (floor is 5)`.

Counting this one, five checks in this repo have been green while examining nothing: `knockdown.mjs`
against an empty string, `catalogue.mjs` and `models.html` over half a world, and this one twice.

**So, for any check that gathers a sample before judging it:** name up front what it must examine,
stop only when it has found each of those things, and *fail* listing whatever it never found. Never
let a quota, a cap, an early `break` or an empty match list decide it has seen enough. And never
trust a new check until a mutation makes it red — the green line is the easy half to write.

## A prop that blocks the centre line is a wall across every way the game lays on it

`tools/metro.mjs`, `tools/midnight.mjs` and `tools/underground.mjs` all went red at once, on three
unrelated features, naming the same thing: a 1.7 m blocking `shrub` with `/med` in its id. One cause.
The new four-lane work plants a nature divider down the middle of about one road in seven
(`city/curb.js planting()`), and **the game lays its own ways down the middles of roads too** - the
night courses and the underground routes are polylines along the 48 m grid, which IS a road's centre
line, and Lantern Alley is driven down the middle of its chunk and out over the road at each end. A
divider is a *wall*, deliberately: `stone`, 2.3 m apart, closer together than any vehicle is wide. So
the hedge went straight across three ways the game itself tells the player to drive.

Two things worth keeping:

- **Before you decide a check is measuring the wrong line, look at what drives there.** The route
  polylines really are reference lines - the gates are 10 m across and no gate in 832 of them landed
  inside a bed - so "the player just drives in a lane" was a tempting reading, and it is wrong:
  `underground.js drive()` runs the rival at **1.55 m** off the middle, and 1.6 m the other side to
  pass traffic. A 2.14 m car at 1.55 m spans 0.48 to 2.62 and the bed spans ±0.85. The rival drives
  through the hedge, for the length of every divided stretch of its route.
- **The divider mask has to be settled per CHUNK, not per bed.** A road belongs to the two chunks
  either side and both paint half of its kerbed strip, so the test has to be a pure function of the
  two of them or one paints half a divider and leaves the rest to a neighbour that decided otherwise.
  `planting()` returning a failed bit clears only its OWN chunk's paint, which is why the refusal
  went into `open()` next to `overlays()`, where `divided[]` already asks both sides the same
  question. Cost: 13 of 131 painted chunks on seed 413, and the roads revert to ordinary four-lane.

And one trap that cost a run. **A `const` imported from a module you are in a cycle with cannot be
read at the top level.** `curb.js` and `roads.js` import each other; `const WAY=MEDIAN+BED` beside the
other constants threw `Cannot access 'MEDIAN' before initialization` - but only for the entry points
that reach `curb.js` first, so `metro.mjs` and `midnight.mjs` were green and `underground.mjs` died on
the import. Read it inside the function. The same cycle is fine for `function` declarations, which
hoist, which is why every other import in that file had never shown it.

**And the mutation that stays green is information too.** The first version reserved a margin around
each sample. Collapsing that margin to zero left all three checks green - because reserving *either*
chunk beside a road turns that road off, so the margin only ever reached roads one chunk further out,
where no bed can be near the way. It was untested code that could not be tested, so it came out
rather than being left in as comfort.


## A position worked out on the chunk grid is not a position on the road

(The roadside breakdowns themselves were removed in December - see "Robert asked for the roadside
breakdowns to go" at the end of this file. The lesson is general and stands.)

`neighborhood.js` placed the roadside breakdown at `Math.round(p.x/48)*48 - 3.7`: 3.7 m from the
nearest line of the 48 m chunk grid. The grid is not where the road is. `alignment.js` displaces
every street away from it, so the same expression put the casualty anywhere from 1.0 m to 4.3 m off
the actual centre line depending on where along the street it fell - in a lane 22% of the time and
straddling the line between the two lanes 74%, measured over 1009 road chunks. In the inner lane it
closes the only through lane on that side and the queue behind it never clears.

The giveaway was that putting the kerb lane's own number into the grid-frame expression **did not
fix it** - still 11.0 s - while a flat 3.7 m put through `project()` did. If you are placing anything
on a road, work in the road's frame (`logical()` in, `project()` out) and take the lane from
`roads.js laneOffsets`, the table the paint uses. A metre of displacement is the difference between
a lane and the line between two.

## A partial revert is not a revert, and it reports a green run

Mutation-testing the fix, the first "put it back the way it was" mutation reverted the lane
expression but left the along-the-street coordinate in the new frame. It applied cleanly - one
match, the file parsed, nothing reported "(no change)" - and the check went **green**, which reads
exactly like "the thing you changed was not the cause". Reverting the whole hunk, both files,
separately, is what showed that the placement was the entire cause (red, 11.0) and the overtake
planner none of it (green). **Revert at the granularity of a change, not of a line**, and run each
one alone: "both reverted" and "one reverted" answer different questions, and only the second tells
you which change is load-bearing.

## A rail only measures the traffic while it is still on a road

`tools/curb.mjs` drives its observer 182 m, which keeps it inside the street it pins. Extending the
same rail to a minute to get a bigger sample produced 20 to 44 second gaps and a story about a dead
world - and 48% of those samples were not on a road at all. The rail is a straight line in logical
space; the street under it ends. Before believing any number off a rail, assert the surface under
every sample (`world.surface(x,y)==='road'`) and throw the run away if it leaves. One street in the
Orchards does stay on a road for the full minute, and reads 9.6 s - so the long holes are real, but
most of that measurement was the rail driving through a field.

## A margin that has always been centimetres is a failure with no cause of its own

`tools/backcountry.mjs` failed with `post near gate 18`, and the obvious reading - another prop
standing in a route, like the divider that had just been taken out of three of them - was wrong on
both counts. The census said so before any code was touched: **exactly one blocking overlap across
four seeds and both freight routes**, a `post` from `city/mountain.js`, and **zero** of 8,480 guard
posts in forty seeds standing inside the serpentine. Nothing was in the road.

What was actually there is worth more than the fix. The same post, at the same hairpin, in **all four
seeds** (the serpentine's shape is the same in every world - only where the massif sits varies), with
`0.155`, `0.124`, `0.068` and `-0.003` m of slack. The check had been passing on **seven centimetres**
for as long as it had existed, and the thing that finally tipped it was not in the mountain at all:
`city/mountain.js` and `city/freight.js` had not been edited since Dec 18 and Dec 21, while
`city/game.js` and `city/physics.js` had both been edited that day. **The truck's line moved a few
centimetres and the world did not move at all.**

So: when a check fails by millimetres, measure the margin on the cases that still pass before you go
looking for what broke. If they are all on a knife-edge, the fault is the clearance, not the change
that exposed it - and chasing the change would have led into two other agents' files for nothing.

**The geometry underneath it.** The posts were placed a constant 4.3 m along each road segment's
normal. On a bend, a constant offset from the *chords* lands inside the true offset curve: the
tightest hairpin asked for 4.3 and got **4.05**. And the outside of a hairpin is exactly where a
vehicle runs wide, so the error is largest where the clearance matters most. They are stepped
outwards until `onRoad` - the file's own distance-to-the-road - agrees they are clear, which also
handles the other side for free: pushing a post out of one bend eventually crowds the leg of the
switchback above, `onRoad` measures the nearest leg either way, so the distance simply stops
improving instead of quietly swapping one obstruction for another.

**And measure a barrier from the thing it guards, not from its own pieces.** Projecting each post
onto its nearest leg and sorting by arc length said the change had opened an 18.2 m hole in the rail.
It had not: at a pinch a post's nearest leg flips to the other one and the ordering is nonsense. Walk
the *road* instead and ask metre by metre whether a post is within range - the real answer was 31 m
of unrailed road before and 32 m after, the same stretch, and coverage 90.4% to 85.9%.

## A road laid out from two different origins can cross over itself

The market bypass in `city/breakwater.js` had its control points written from a mix of two origins —
`XT+66`, `XT+84` for the climb, then `X1-60`, `X1-44` for the descent. `XT+84` lands at 380..391 and
`X1-60` is always 372, so the "descent" always began **west of the crest**. The spline through that
is not an arc, it is a zig-zag: the road climbed, turned back west, then east again, and the two laps
ran **within 0.3–1.4 m of each other at different heights**. On every one of 300 seeds.

`bwHeight` benches a road level for 5.7 m either side and blends back over 5.5 m. Two laps a metre
apart share the same ground cells, and the ground can only be cut to one of them — so the lower lap's
tarmac was **buried 0.75 m**, and a driver got a hump of hillside thrown across the carriageway.

**Lay every road out between its own two ends.** Nothing in the fixed version depends on two
constants agreeing about which is further east, so no seed can fold it.

The check now also forbids any coast road from running within 11.2 m of itself — 5.7 m of bench plus
5.5 m of blend, i.e. exactly the width at which a road fights over its own ground.

## The sampling bug, for the third and fourth time

`tools/breakwater.mjs` compared the ground against the road's height at **every other point**. Half
of every road went unmeasured, and on 10 of the first 100 seeds the bypass's worst point was in the
half nobody looked at — which is the only reason this surfaced on seed 84 instead of on seed 1.

That is the same bug as `tools/catalogue.mjs` and `models.html` stepping two chunks at a time, and
the same family as a census that stops collecting before it reaches the model it was written for.
**When a check samples, the step is part of the assertion.** Halving a step costs seconds; the thing
it hides costs a release.

## The facets launch the car; the hills do not

`terrain.js ground()` interpolates each 4 m cell as two triangles. Its HEIGHT is continuous - no
seams, nothing to see - and its **slope is discontinuous at every triangle edge**. Nothing draws that
step and no screenshot shows it, but anything that differentiates the height field at a point reads
it as real, and at 30 m/s there are seven and a half of them a second.

That is how a car ended up being thrown off the ground 3.9 times per kilometre of ordinary straight
road while no hill in the world could launch it at any speed. Both halves had the same cause and the
same one-line fix: **sample a span, not a point.** A car stands on two axles 2.8 m apart; four
samples under the wheels cost exactly what `slope()` cost (it is four samples of its own) and they
average the facet out before the body hears about it. `physics.js axlePose` is the single answer, as
`world.base/inWay` is for what is in the way.

Two further things this cost finding out:

- **The point sample and the span agree on comfort and disagree on launches.** A 1.4 Hz quarter car
  driven by the span reads within 2% of one driven by the point, because the terrain's roughness is
  at 20 m wavelengths that no wheelbase can average. The LAUNCH test is the opposite: it is a second
  derivative, so the facet step dominates it completely. Which number a span improves depends on how
  many times you differentiate, and "I smoothed the input" is not an answer to either on its own.
- **`notflat.mjs` part (b) measures the GROUND, not the CAR.** It is a spring on the raw height
  field with no vehicle in it. When it goes red the fix is in `terrain.js`; no amount of suspension
  work in `physics.js` or `dynamics.js` can move it, and anything that appears to has hidden it.

## A check driven by a cruise control is reading the cruise control

The first check written for "the car sits back on its springs climbing a hill" drove a car up a 10%
grade at a held speed, drove another on the flat, and compared the body pitch. It was green. It was
also green with the feature **deleted**, because holding a speed up a hill takes more throttle, more
throttle already pitches the nose up, and the two paths are indistinguishable in the result.

The state to measure in was the one where **nothing else writes the quantity**: gas and brake at
zero, grade set by hand. Then the only contribution is the one under test, deleting it reads exactly
zero, and flipping its sign reads exactly minus it. Both mutations red, which is what the first
version could not do no matter how the numbers came out.

Generally: before trusting a comparison between two driven runs, ask what ELSE differs between them.
A controller that holds a target is a second input you did not write down.

## A smoothstep gives away half a hill's gradient for nothing

`ease` reaches **1.5 times its own average gradient** in the middle. Build a road climb out of one -
which every region in here did - and the steepest part of it is half again as steep as the climb
needs to be, for no geographical reason at all. The north coast road was a 23.2% rollercoaster whose
median gradient was 8.5%, against a budget (`GEOGRAPHY.md`) of 4-12% for a hillside street.

A road is not a smoothstep. It is **lengths of constant grade joined by vertical curves**, which is
what `ramp` in `city/scenic.js` and `city/wilds.js` is:

    E = s^3 - s^4/2                        (the integral of ease, normalised: E(1) = 1/2)
    ramp(t,k): 0 .. k   -> k*E(t/k)        a vertical curve
               k .. 1-k -> k/2 + (t-k)     straight grade
               1-k .. 1 -> ...             the other vertical curve, all over (1-k)

Its maximum gradient is **1/(1-k)** times its average - 1.25 at k = .2 - and it is C2, so neither
grade nor curvature ever steps, which is the condition the ride half of `tools/notflat.mjs` cares
about. Same relief, two thirds of the gradient. Use it for anything that is meant to read as built.

**And a crest is curvature, not amplitude.** Sight distance over a crest is `S = sqrt(8.54/K)` where
K is the rate of change of grade per metre (eye 1.25 m, a car's roof 0.9 m). A **1 m** rise over
320 m has K = 0.00059 and hides a car **120 m** ahead; 6 m over the same 320 m hides it at 76 m and
is a hill you have to climb. If you want the road to disappear over the next rise, the number you
want is small. `tools/notflat.mjs` will not tell you this and nothing else measures it.

## A region's height function must EQUAL its neighbour's at the handover

The north coast hands over to the outer grid at y = 864 and to the mesa at y = 2016. The only thing
making those joins seamless is that `relief` returns exactly `entry` and `exit` there - the blend
that fades it does **not** fade on the y edges while you are anywhere near the centreline.

So a term added anywhere in `relief` has to be zero at both ends, and "small there" is not zero. A
sine with a seed-dependent phase was within 2 m of zero at y = 864, which is a **2 m cliff across
the road**: `tools/scenic.mjs` measures the step from one metre to the next over a hundred seeds and
went red on 54 of them, every one at y = 865 or y = 2013. The fix is the taper, never the amplitude.

## The port you started a server on is not necessarily the server you are photographing

Mutating a copy (above) is only half of it. `python3 -m http.server 5503` from a scratch copy, with
stderr sent to /dev/null, fails **silently** when another agent in the swarm already has that port -
and ports 5502-5504 are exactly the ones everybody reaches for. Two screenshots were taken of
another agent's tree and read as a clean before/after of this one; the numbers in them were
self-consistent and completely wrong, which is the usual shape of this failure.

**Check the bytes, not the port**: `curl -s http://127.0.0.1:PORT/city/<the file you changed>.js |
grep -c '<a string only one side has>'` before you believe a single picture. `lsof -nP -iTCP:PORT
-sTCP:LISTEN` then `lsof -p PID -a -d cwd` says whose tree is behind it.

## A chunk's ground texture is not a chunk's

`city/ground.js ground(c,lot,detail)` looks like it paints one chunk - it is handed the lot, and the
lot knows where it is. It does not. `third.js groundOf()` caches the canvas under

    const key=(b.key||b.zone)+(b.coast?'c':'')+(b.rural?'r':'')

so every Pine forest chunk of the same wear number in the world shares **one painted tile**. The
giveaway was in the file all along and reads as a quirk rather than as a rule: every scattered
detail in that painter comes out of `rng(527)`, a fixed seed with no chunk in it, because there
would be no point in varying it.

What follows, and it decides where a piece of work belongs before it is written:

- **Nothing painted there can know where it is.** A hollow darkened at a spot in the tile is
  darkened at that spot in every chunk of the zone. Terrain-aware ground belongs in
  `city/groundcover.js`, which is built per chunk and per position and is handed the real height
  field, or in `city/third.js`'s vertex colours - not in the texture.
- **Anything added to the tile repeats every 48 m,** so it must either be small enough to read as
  texture or be *periodic*: built only from harmonics of `2*pi/48` (and whole-number multiples of
  them), which joins itself exactly along all four edges whatever the neighbouring chunk is. That
  is a chunk seam made invisible by construction instead of by inspection.
- The exceptions are the painters whose key names a single chunk - `bwGround` (`'BW'+seed+'/'+id`)
  works its colour out cell by cell from the real heights, and is the one place in the file that
  can.

## Two checks of the ground cover hand it a world with no ground in it

`tools/groundcover.mjs` and `tools/emptiness.mjs` both call `groundCover(m,b,()=>0,...)`. That was
harmless while nothing in the ground cover asked about the terrain. The moment something does - the
landform layer reads slope, depression and downhill out of the height field - **every one of those
branches is dead on their stub world**, and both checks go green having executed none of it.

Neither check is wrong: they are about what GROWS, and a flat world is the right fixture for that.
But a check that feeds a real height field had to exist before the landform layer could be tested at
all, which is `tools/landform.mjs`. Anything else keyed on terrain will need the same, and the
symptom is silent: the right number of marks, the right colours, and a feature that never ran.

The sampling trap came with it. `tools/groundcover.mjs` took the first chunk whose zone matched
`/forest|pine/`; when the world grew a zone called **Snowy pines** the sweep started handing the
whole file a snow chunk, whose near layer is correctly two colours - and the "one flat green"
assertion failed about a perfectly healthy forest. It asks for ground that grows things now, not
only for a name with "pine" in it.

And `tools/undergrowth.mjs` counted "a bush within 6 m" as a tree's undergrowth, so a neighbour's
ring counted for a tree the code had deliberately left bare. As the woods thickened the share of
ringed trees climbed to 92% and the check failed saying *"a wood has no clearings in it"* about a
wood whose clearings were exactly where they had been put. A bush belongs to whichever tree is
nearest to it; that number does not move when somebody plants more trees.

## A door is drawn by three different things, and each had its own idea of where the ground was

The one place a player on foot touches a building is its front door, and three unconnected pieces of
code decide what is there:

| | |
|---|---|
| `city/models-*.js` | paints the door, on the building's own plinth - `.42` m up a house, `.52` an office, `.51` a police station |
| `city/interiors.js doorArt()` | draws a step and a pair of glass leaves, every frame, near the camera |
| `city/inside.js doorNear()` | decides when "Press E" appears |

They disagreed about both numbers. `doorArt` drew the same 3.4 m shop-glass doorway on every
enterable type - 1.37 to 1.58 m wider than a house's own 1.32 m door - and drew it, and its step, at
**ground level**, while 8 of the 13 types paint their door up on a plinth. Two doors in one opening,
the wider and lower of them unwalkable.

**Nothing could see it.** `tools/sizes.mjs` measures a model against its own item box and `doorArt`
is not a model. `tools/modelsplit.mjs` counts boxes and colours in models, and this is a per-frame
drawing. `tools/indoors.mjs` asks whether the door lets you IN, which it did. And a screenshot from
the air of a door drawn a third of a metre low looks exactly like a screenshot of a door.

**Two general lessons.**

1. **A part pinned to a constant, on a thing whose shape varies, springs from nothing** - the same
   trap as the barn's hoist beam in `RENOVATION.md`, in a new place. The step was pinned to ground
   level; the threshold it was meant to meet is a property of the model standing there.
2. **The ground under a building is not `ground(o.x,o.y)`.** `city/third.js` stands any wide solid
   block **on its highest corner** (`hi-lo>.15`) and fills the wedge under it with a foundation. On
   seed 413 as the terrain now stands, that is a mean of **0.92 m** and a worst of **5.2 m** between
   the ground under a door and the floor behind it. Anything placed against a building - a step, a
   ramp, a porch, a sign, a bollard - has to ask `city/inside.js padTop()`, which is the one place
   that rule is written down outside third.js itself, and which `tools/doorway.mjs` guards. A second
   opinion about where a building stands is a door hanging off its own step on every slope.

**What tests it.** `tools/doorway.mjs` builds every enterable model with a recorder in place of the
Mesher and finds the door in the boxes it actually drew; it drives `doorArt()` the same way and
measures every box against the threshold of the building it belongs to; and it walks 613 approaches
from street to threshold in 8 cm paces through the same `deckFloor()` the player's feet use, because
a flight with perfectly good tread centres and a hole between every one of them passes any test
taken at the centres.

## The camera's own geometry had nowhere to be checked, so none of it ever was

Three faults in `city/third.js`'s cameras, found in one afternoon, and all three were invisible for
the same reason: the numbers that decide where an eye goes lived inside a render method that needs a
browser, a GPU and a running game before it will say anything at all.

**1. The drive views' eye was at a fixed height above SEA LEVEL.** `drive()` put the orthographic
camera 400 m back along its line of sight, which is `400*sin(el)` up: 266 m in Chase, **240 m in
Close**, 372 m in Overhead. The world's peak on seed 413 is **250.9 m**. So on Twin Forks the eye was
eleven metres *inside* the mountain, and what draws is the inside of the ground.

The fix uses a property of orthographic projection that is worth knowing in itself: **sliding an
orthographic camera along its own view direction does not move a single pixel.** Measured in the
game - 350 m back along the axis shifted forty world points by 7e-13 of a pixel. So the eye can be
pushed back as far as the land needs and the 2D view it has to agree with pixel for pixel never
notices. Raising the TARGET would not be free: a metre of world height is `cos(el)` metres of screen
(`Model.lift`), and the two views would part company by exactly that.

`city/eyeline.js` is that geometry taken out where it can be asked a question without a browser, and
`tools/camclear.mjs` asks it of 52,488 eye placements across two seeds and all four drive views.

**2. It had to be SOLVED, not calculated.** How far out the ground must be sampled depends on how far
back the eye goes, and how far back the eye goes depends on that ground. The first version sampled a
fixed 300 m and `camclear` found the eye 18 m underground at 1392,432 - the same fault over again,
one iteration smaller. It is a fixed point now: push out, look again, stop when looking again does
not move it. And the second version folded `cos(el)` in twice, which put the last sample at cos
squared of the way to the eye and left it 2.2 m under on seed 4242. **A fix for a geometry bug is a
geometry bug until something independent has measured it** - `camclear` measures the clearance with
`ground()` directly at the eye's own position, never through the sampler it is checking.

**3. The chase camera's only defence against a hillside was a floor clamp.** The sweep that keeps the
eye out of buildings asked `g.world.near()` and nothing else, so TERRAIN was invisible to it: the eye
went into the slope behind you, and the only thing that caught it was `want.y<gy` - which slams the
eye to 0.9 m above the ground and leaves the ridge standing between you and your own car. In the
Copper Gorge that clamp was the camera's resting position. It measures how far the line from the car
to the eye dips into the ground and lifts the eye by that much now, which keeps the framing distance
and has nothing to oscillate between. **Capped at 6 m**, because a reading past that is not a ridge -
it is the ground *above* you in a tunnel, where `gnd()` is the hilltop, and lifting toward it would
throw the camera up through solid rock. The old clamp had the same blind spot and nothing bounded it.

## A camera that is created lazily can be used before anything has created it

`cockpit.js` reads `r.cams[i]` directly. `third.js chase()` returns into it **before** the one
`camFor(i)` call in the method, so with the Cockpit view set from outside - a saved preference, a
`prefs.view=5` from a tool - `cam.position.set` threw every frame until something else happened to
make the camera. Something else usually does: `main.js g.inView` calls `third.project()`, which calls
`camFor()`. So the fault is a burst of exceptions and some frames that never draw, not a dead game -
which is exactly why it survived: it looks like a stutter, and the view works a moment later.

`tools/look.mjs --view 5` and any probe that sets the view from outside hit it every time. The lesson
is the general one: **a lazy getter is a contract that every caller must use it**, and the one caller
that reaches past it is the one nobody will find by reading the happy path.

## A per-frame effect keyed on the square its coordinates fall in is drawn by nobody

`city/happenings.js eventArt()` runs **once per chunk**, so anything drawn there has to be claimed by
exactly one chunk or it is drawn twice. The obvious claim is the obvious one - is this thing inside
the chunk's 48 m square? - and on most of this city it is **wrong**.

Where the street lattice bends a road (`city/alignment.js project`), the things laid along that road
are bent with it, so a divider bed planted at `u=0` on a chunk's own west edge ends up a metre or two
**outside** the chunk's nominal square. `x >= b.x` is false for it. Every chunk tests it, every chunk
declines it, and the effect is drawn by nobody at all.

The failure photographs as nothing happening, which sends you looking at whether the effect fires -
it was firing perfectly: `g.leaves` had four live bursts in it while the screen showed none. The
thing that found it was printing the bush's coordinates next to its chunk's: `-576.199` against
`-576`, which is 20 cm and a whole feature.

**Ask the ITEM who owns it.** Every world item carries `owner: b.id`, so a burst records its bush's
owner and the painter compares that. It is exact, it costs nothing, and it does not care how far the
alignment has moved the thing. `tools/bushburst.mjs` section 5 fails on the square test by name.

The general version: **a chunk's square and a chunk's contents are two different sets.** Anything
that has to be claimed by one chunk - an effect, a count, a budget - claims it by ownership.

### And the same mistake in a CHECK invents a fault that is not there

`tools/lanes.mjs` selected a chunk's divider beds with "is it within 2 m of this edge", and failed
with *"there is a 12.27 m hole in a divider and the narrowest vehicle is 0.86 m"*. There was no hole.
The run it was complaining about is a perfect 2.3 m pitch from end to end - twelve beds, no gap over
2.4 m. What the bend had done was carry the middle of the run to 2.04 m off the chunk's nominal edge,
and the 2 m band DROPPED those beds, so the check measured the gap between the two it had left.
Across 40x40 chunks of seed 413 the worst bow is **5.12 m**, so the band was out by more than a
factor of two.

It asks which edge a bed is NEARER now - `|x-b.x| < |y-b.y|` - which needs no number at all, because
the two runs are 48 m apart. Mutation tested both ways round: drop every fourth bed and it reports a
3.01 m hole, widen the pitch to 3.2 m and it reports a 1.56 m one.

**A check built on a tolerance around an ideal position is a check that fails when the world bends.**
Build it on the thing's identity - who owns it, which edge it is nearer - and there is no tolerance
to be wrong about. The expensive half is that the false failure *names a real feature*: it read as
"the divider has a hole in it", which is exactly the fault the check exists to catch, so nobody
doubts it.

## A deck is the one road a check can measure and no check ever did

The elevated expressway's height at every chunk edge was `ground + CLEAR` - the deck draped over the
terrain. Over five seeds and every expressway in a 112 x 112 chunk window that was **320 chunk nodes
steeper than 20%**, the worst of them a 127 m drop across one 48 m chunk, and a **change of gradient at
every 48 m joint** because a deck is drawn as one straight piece per chunk.

Nothing caught it, and the reason is worth more than the fix. `tools/notflat.mjs` measures the ground
and counts take-offs - and **a car on a deck is never thrown off it**: `game.js Getaway.terrain` sets
`a.gv=0` and returns before the launch rule whenever `a.deck` is set. So the deck was invisible to the
one instrument that would have minded. What a joint actually does is snap `a.tpitch`, which is a defect
with no number attached to it anywhere in the repository until `tools/gradeline.mjs`.

**If a surface is excluded from the physics that a check measures, it is excluded from the check.**
Decks, bridge spans, interior floors and anything else with its own `floor` need their own instrument.

### And three ways to measure a deck wrongly, all of which I did first

- **Take the deck on the corridor's OWN axis.** Where an east-west expressway crosses a north-south one
  the two decks are stacked 6.6 m apart, and a sampler that takes the *highest* span under the point
  reports the step between them as a **170% gradient in the road**. Nothing is wrong with the road.
- **Never take a gradient across a gap in the deck.** `null` coerces to `0`, so a missing piece reads as
  a 1535% climb from sea level. Assert both ends exist before you subtract them.
- **The window is part of the assertion.** The first version of `gradeline.mjs` swept +-40 chunks, which
  is the gentle city around the start, and it went **green with the draped deck deliberately put back**.
  Only at +-58 does the sweep reach the hand-authored hill districts, where the difference lives. The
  thresholds are ratios against a drape computed at the same points now, so another agent making the
  terrain hillier moves both numbers together instead of turning the check red about nothing.

## A ground texture is shared by key, and nothing throws an ordinary one away

`third.js groundOf()` caches a chunk's painted canvas under `(b.key||b.zone)+coast+rural`, and `b.key`
carries `overlays()`'s `sig`. `ground.js` already says the first half of this out loud - two chunks with
the same key share one canvas, so nothing painted can know where it is. The half that is not written
down anywhere: **`bwUsed()` only prunes the cache for coast and pass chunks** (the ones with a `gkey`).
An ordinary chunk's texture is never released.

That turns an artistic decision into a memory decision. Varying a street pattern by a per-chunk hash -
the obvious way to stop every crescent in a district being the same crescent - gives every such chunk
its own key, and a 672 x 672 canvas is **1.8 MB each, held for the length of a drive**. The suburb
patterns are therefore eight numbered slots per district, each carrying its own shape AND its own
orientation, which buys eight different streets out of the eight keys the world already pays for.

## Every street that is not on the 48 m grid is a painted stripe on off-road ground

`terrain.js under()` lays the crown, the roll and the wheel tracks at a distance `e` that comes from
`alignment.js roadDistance`, and roadDistance knows **the 48 m grid and the diagonal avenues, and
nothing else**. Every crescent, cul-de-sac, scenic bend and bypass in the world is therefore laid over
the OFF-road detail - the term the height field adds deliberately because nobody drives there.

Measured at 14 m/s, a street speed, over three seeds: a grid road gives the body **0.041 g rms** and
kinks 1.7 cm between one metre and the next; a crescent gives **0.529 g** and 19 cm, a cul-de-sac
**0.873 g**, a scenic pass **0.572 g**. It is not a small effect and it gets worse every time the
off-road detail is turned up.

`roads.js overlayNear(ov,u,v)` returns the distance to the nearest overlay street's edge, for whoever
owns that distance to take the smaller of the two. **It is exported and nothing calls it yet** - said
plainly here so the hole has one name instead of being spread across three files as a thing nobody
noticed.

## A `let` that another module writes from its own top level is a dead module

`city/alignment.js` takes the ground it grades from `terrain.js`, handed over by a setter, the way
`breakwater.js` already takes `useBase`. Written the obvious way -

    let natural=null
    export function useGround(fn){natural=fn}

\- the game died on the import, for half the entry points and not the other half:

    ReferenceError: Cannot access 'natural' before initialization

`alignment.js`, `world.js` and `terrain.js` are a **cycle** (alignment imports world, world imports
terrain, terrain imports alignment). When something imports `terrain.js` first it works, because
alignment's body runs to the end before terrain's does. When something imports `alignment.js` first -
and `tools/alignment.mjs` does, as does anything reaching the city through the street layout - the
chain goes out through `world.js` to `terrain.js`, whose body calls `useGround` **while alignment.js
is still resolving its own imports**, which is before execution has ever reached the `let`. A `let`
in its temporal dead zone throws; a `var` with no initialiser is hoisted, and there is nothing at the
declaration to overwrite what was handed over. The same cycle is already recorded above for
`curb.js`/`roads.js`, where it was a `const` being READ at the top level; this is the other half of
the same trap, and it is the one that fails for only some entry points.

**So: anything a cyclic importer writes from its top level is a `var` with no initialiser, and
anything a cyclic importer reads is read inside a function.** `function` declarations hoist and are
always safe, which is why every other import in both files had never shown it.

## A seam check that looks only where the seam ought to be will miss the seam

`tools/cutfill.mjs` has to prove that graded ground lands on the natural landscape without a visible
edge. The first version worked out where the earthwork's slope should end - from its own copy of the
slope-length formula - and measured the change of gradient in a 0.6 m window around that point. It
passed. Then the mutation test: replace the smoothstep that lands tangentially with a straight ramp
that lands at an angle, which is a seam by construction and 0.35 of gradient appearing in 20 cm.

**It stayed green.** The window was in the wrong place, because the slope length depends on the depth
of the earthwork at the sample and the depth changes along the transect, so "where the boundary ought
to be" was never quite where it was. A check that computes the answer it is about to look for will
find the answer it computed.

The version that fails measures **the worst change of gradient anywhere outside the built platform**,
with no idea where the boundary is. That could not be done at first because the distance to the
nearest road has a real crease in it along the medial axis - out along the diagonal from a junction,
where the nearest road swaps from one street to the other - and that crease is bigger than any seam.
The fix was not to tolerate it but to **arrange not to meet it**: the transects start in the middle of
a block edge, where the cross streets are 24 m away and the corridor only reaches 20.2 m, so the
nearest road is the same road for the whole transect. Transects where that is not true are dropped
and counted, not measured and excused. Control 0.065, mutant 0.350, threshold 0.25.

**And measuring the earthwork rather than the world is what made any of it legible.** Toggling the
grading inside one process and subtracting gives the earthwork's own contribution at a point. Measured
against the world instead, the worst "seam" on 1,698 transects was 12.98 m - a cliff in `mountain.js`
that was there before this work and is still there after it, at 12.86 m.

## A flatness test that ROAD's own crown can pass is not a flatness test

`notflat.mjs` asks whether a 40 m PATCH of ground is a plane, and it answers that well. It is not the
same question as whether the world is flat, and the difference is the whole of the geography update.

`ROAD` puts a long roll of 74 m, a heave of 40 m and a crown across the carriageway on every road in
the game, deliberately, so that `ROAD.floor` guarantees no patch anywhere is ever a plane. That is
exactly what it is for - and it means **a road can pass every patch test in this repository while
going nowhere at all.** The 816 m of road at `x = 0, y = -398 .. 418` on seed 413 wanders 0.56 m over
its whole length, every centimetre of it the road's own surface on a dead-level base, and `notflat.mjs`
is right to call it not flat. A driver calls it a table.

So anything that measures GEOGRAPHY has to see past the surface, and the window is arithmetic, not
taste: a boxcar average of width `W` passes `sinc(W/L)` of a wave of length `L`, so 80 m over ROAD's
74 m roll leaves 7.4% of it, while a 160 m shape keeps 64% and a 300 m shape 88%. `tools/geography.mjs`
therefore **derives its smoothing window from `ROAD.roll` instead of typing a number**, and builds the
worst surface `ROAD` can produce, pushes it through its own boxcar and asserts what survives - because
the cheapest way to defeat a flatness test is to turn the roll up, and a check that can be turned off
by tuning is not a check.

## The flat ground is not in the biomes. It is three chunks either side of the water

Every ninth column of the city is `Bluewater Bay` - a channel - and `terrain.js under()` brings the
land down to water over `S = clamp(amp/6, 3, 8)` chunks, which for the city's `amp` is the minimum 3.
At `d = 0` the mask is exactly zero and at `d = 1` it is 0.26, so **the channel column and its two
neighbours are at or near sea level for as far as they run**, through whatever districts happen to sit
there. Measured on the street grid: 816 m level at `x = 0` (Bluewater Bay), 796 m at `x = 48`
(Sunset Strip / Old town / The Heights / Pine forest), 700 m at `x = 48` again further north. One in
three north-south arterials in the city, and four different districts, hold still for most of a
kilometre. The shore mask was fixed once already (the road SURFACE now goes on after it - see above);
what was never restored is the GEOGRAPHY the mask removes.

### ...and the number that chose the lever, because the obvious two both do nothing

Both of the levers this repository had written down - widen `TERRAIN.shore`, or thin the bay columns -
were measured and **neither one can move that 816 m at all.**

The mask is `ramp(d/S)` over a ring field `d` that counts WHOLE CHUNKS to the nearest chunk with any
water in it. Printed as a table, `d` across one 9-chunk bay period is `0 0 1 2 3 4 3 2 1 0`: **two
adjacent corners at exactly zero**, which is the bay chunk's own two edges - and the streets are on
chunk edges. A zero in `d` is a zero in `k` for every `S`:

| `S` | k at the two chunk corners either side of the channel | k in the middle of the district |
|---|---|---|
| 1 | 0.000, 0.000 | 1.000 |
| 3 (shipped) | 0.000, 0.000 | 1.000 |
| 8 | 0.000, 0.000 | 0.316 |

So a LONGER fade only multiplies the rest of the city down (0.316 of its hills at `S`=8) and a shorter
one changes nothing at the water. Switching the mask off entirely bounds the prize: the same waterfront
then carries **2.28% of median gradient and a 236 m level run**, so every bit of the geography was
already there and the mask was multiplying it by zero.

What the ring field is actually wrong about is the WATER'S WIDTH. `world.js surface()` paints a bay
chunk as an 11 m channel down the middle with a beach either side; a river, a canal and a frozen river
are the same shape and `hydrology.js CH` already declares each one's band, "read straight off
world.js surface(), the one place that decides what is water". A street 18.5 m from an 11 m channel was
being told it was standing in it. The fix is to measure the fade from the water's own edge - `world.js
SHORE` declares the bay's inset and the 13 m beach a lake and the ocean keep inside their block, and the
flows come from `CH` - which is "thinning the bay columns" done without moving one chunk of water.

**Three things that cost a measurement each on the way:**

- **A smoothstep is the wrong shape for a bank.** It leaves the water with zero slope and spends its
  first third going nowhere, so a street 18.5 m out got 4% of the hill behind it however long the fade
  was. `scenic.js ramp` - run-in, constant grade, run-out - gives 20% at the same length AND a lower
  peak gradient (1.25x its average against 1.5x). Use it for anything that has to deliver height early.
- **A two-stage mask is a crest.** A short "quay" curve added in front of the long fade read beautifully
  on the gradient tables and put the car in the air: 0.10 take-offs per km, from nothing. Reverted.
- **The whole thing is a trade against `tools/basins.mjs`.** The district elevation spread falls from
  17.7 m to 12.9 m, not because anything sank but because the waterfront districts rise off the datum
  they were being pressed onto. At the old 3-chunk fade the same change measures 16.4 m and passes, so
  the loss is entirely the shortening, and recovering it is `region.js`'s macro amplitude.

## A road has two gradients and this repository only ever measured one

`geography.mjs` measures gradient ALONG a road. `notflat.mjs` measures a 40 m patch against a plane and
the ride. `curb`, `lanes`, `alignment` and `cutfill` all look along the road or at its edges. **Not one
of them has ever looked ACROSS a carriageway**, and giving the shore mask a bank steep enough to be
worth climbing tipped every waterfront street sideways into the water - **13.73% of cross slope at the
median, 34% at p90, 119% at the worst**, against GEOGRAPHY.md's camber budget of 1-2.5% - with every
one of those checks green. A car on it is pushed into the kerb by `physics.js slopePush` the whole way.

`tools/crossfall.mjs` is the instrument: the gradient 4 m either side of the centre line, SYMMETRICALLY,
so `ROAD`'s own crown (a parabola about that line) cancels exactly and what is left is the ground's tilt.
Measured one-sided it reads the crown as a 1.6% camber everywhere and tells you nothing.

The fix is in `terrain.js under()`: the water mask - and only the water mask - is read at the road's own
centre line wherever there is a carriageway. Two things about it are not optional:

- **Bench ACROSS the nearest road, never along it.** Projecting both axes at once makes a crossroads a
  level PAD, and a level pad on a grade is a step: 1 take-off per 10 km at 816,1732, where a street
  crosses the chocolate river. The two axes share one unit of projection between them - a partition, not
  an average - so a junction gets half of each and keeps both grades. Widening the fade instead made it
  worse (0.29 take-offs per km at a 24 m fade).
- **The batter is the price and it is on the verge.** Benching a street into a 20% bank leaves the
  hand-back outside the carriageway: the ground 8-12 m off a shore road's centre line went from 2.7% of
  slope at the median to 15.5%, p90 6.9% to 63%. That is a seawall beside a waterfront street, and it is
  where the beach starts - but it is also where the footway is, so if somebody photographs it, that is
  what they are looking at.

## Two traps for anybody writing a sweep, both measured

- **`World.stream(x, y, 1)` keeps a 3 x 3 of chunks and EVICTS THE REST.** Call it per sample while
  walking a 144 m block and it regenerates the same chunks a hundred and eleven times: 17 s of one
  check's run time went on nothing but that. Stream once per chunk, with a radius that covers what you
  are about to read.
- **A cold chunk grid costs 14.6 ms** - 169 `height()` calls at ~86 us each - and `terrain.js` caches
  900 of them before clearing. So the cost of any sweep is the number of DISTINCT CHUNKS it touches,
  not the number of samples it takes: 625 fresh chunks is 9 s before a single measurement is made.
  Sampling the same chunk more finely is nearly free; reaching one chunk further out is not.

## An allowlist needs a meter on it

`tools/connected.mjs` keeps a list of models that are scattered by design, each with its reason, and
that is the right shape. The half it cannot show, because a model list is finite, is what happens when
the exempted thing grows: an exemption written for something local becomes general one commit at a
time, and the check goes quietly green over more and more of the world.

So every entry in `geography.mjs`'s `FLAT_BY_DESIGN` carries a reason AND a cap on the share of the
network it may excuse, and the caps are asserted. "A bridge deck is a structure, not terrain" is a
true sentence about 0.8% of the street network and a lie about 20% of it, and only the meter can tell
the difference. If you add an exemption anywhere, give it a number it is not allowed to exceed.

## A building on a slope has two heights, and the one you can see is neither of them

`city/third.js` stands anything solid and wide (`block`, `w*l > 6`, not a flat, not indoors) on its
**highest corner** and fills the gap below with one box of `#9b9486`. On seed 413 that was **3,154 of
4,106** big blocking items — 77% of them — and under a barn in Peach Hollow it was a featureless grey
cube **7.8 m tall**. The grey slab is not a bug; the building really does have to stand level, and
something really does have to be under it. What was missing is that the something looked like
nothing.

Three things to know before you touch any of it:

- **Do not re-derive which items get lifted.** That rule lives in `third.js` and a second copy of it
  in another file is the pair that quietly stops agreeing (see "Two lists of the same numbers"). Read
  the answer instead: inside `prop()`, `architecture()` and `streetDetail()`, **`m.oz` is the height
  third.js has just put the model's underside at**, whatever decided it. `city/civic.js
  groundworks()` measures down from `m.oz` to the real ground and is correct for either rule.
- **Four corners is not the lowest ground under a footprint.** The drawn ground is a mesh of 4 m
  triangles, so a dip between two corners is below both of them. A foundation laid to the corners
  left daylight under the middle of a wall on **521 of 3,280** rocks, the worst by 0.91 m. Walk the
  rim at about 1.2 m instead (`lowRim`). That is the fifth time this family of sampling bug has been
  found here.
- **Nothing drawn in the chunk mesh has collision.** The only solid thing on the spot is the item's
  own box, so a retaining wall two metres out past the corner is a wall people walk through. Keep
  drawn groundworks inside the footprint plus about 1.5 m, or inside another item that *is* solid -
  `tools/groundworks.mjs` holds them to exactly that, with the doorstep's own box as the one
  exception.

And the division of labour at a door, settled between two files so it is not re-litigated: **the
doorstep is `city/inside.js`** (`stoopItem` - a real walkable deck, drawn by `models-spans.js`,
capped at 4 m deep), and **the terraced approach round it is `city/civic.js`** (`approach` - the
retaining walls flanking the flight, read off the stoop ITEM rather than worked out a second time).

### And the three painters third.js runs after prop() are invisible to every model check

`tools/modelsplit.mjs`, `tools/connected.mjs` and `tools/sizes.mjs` all build `prop()` and nothing
else. `civic.js architecture()`, `streetDetail()` and `groundworks()` are called separately by
`third.js chunk()`, so **not one box any of the three of them draws has ever been measured** by those
checks - while `curb.js streetProp()`, which `prop()` does call, is measured. `RENOVATION.md` said
otherwise for a long time; it has been corrected. The first check to build the whole of what third.js
draws on an item (`tools/groundworks.mjs`) immediately found two parts that had been floating in
`streetDetail()` since they were written: a depot's roof stacks at `h` on a roof whose deck is at
`h-.48`, and a house's solar panels at `h+2.49` over a ridge that varies between `h+2.03` and
`h+2.71` - clear of the roof on the low variants, buried inside it on the tall ones.

## The thing on the hot path was the question the caller already knew the answer to

`terrain.js grid()` takes `alignment.js`'s street warp, adds it to each of the 13 x 13 lattice points
of a chunk, and asks `height()` for the ground at the result. `height` asks `under`, `under` asks
`roadDistance`, and `roadDistance` calls `logical` **to work out which lattice point that was** - by
fixed-point iteration, six evaluations of the same warp, for every one of the 169 samples in every
chunk of ground mesh. The caller knew the answer before it asked.

Counted rather than timed, because this Mac was at load 141 and every timing taken that night was
worthless: **6.2 solver steps per height sample**, not the 16 the loop's bound suggested - it breaks
early. Three fixes, all pure memos, so the world is identical to the last bit (`tools/alignment.mjs`
reports the same drift and the same peak acceleration to seventeen digits before and after):

- `lattice()` records the forward map as it builds it, and `logical()` looks there first. The key is
  the warped position rounded to 1/16 m - lattice points are 4 m apart, so no two share a bucket - and
  the entry carries the exact position it came from, compared bit for bit before the answer is used,
  so a point that is NOT a lattice point can never be given a lattice point's answer.
- a one-entry memo in front of `lattice()`. All six solver steps land in the same chunk, and so does
  the next sample of the same mesh.
- every map in the file keyed by **one packed number** instead of `i+','+j`. A string key allocates
  and hashes on the hottest path in the game.

**And then the honest part: that was not where the startup cost was.** `tools/freshstart.mjs` probes
ninety scattered positions and streams a chunk for each, and a streamed chunk is `world.js build()`,
not `grid()` - it asks for the ground at item positions, in chunks that mostly have no warp at all,
where the solve converges in one step. Counted per streamed chunk: 522 `roadDistance` calls, 482
solver steps, **56 memo hits against 466 misses**. The memo is worth a great deal to the mesh and
almost nothing to the thing that was being blamed on it. Measure the path that is slow, not the path
that looks expensive.

## A smoothing kernel's halo is a performance number

`alignment.js`'s design surface is the natural ground low-passed on a 24 m lattice, and every node of
that lattice is one more full evaluation of the ground. A chunk needs them over its own 48 m **plus
the kernel's reach either side**, so the halo is nearly all of the work: at six taps a chunk landing
on cold ground cost **103 extra ground samples on top of the 169 its own mesh takes**, +20% of a
streamed chunk. Ninety scattered probes each pay a fresh halo.

Four taps is 169 nodes a cold chunk against 289. The kernel goes from 48 m wide to 41 and removes the
same band, and the visible difference is that cut and fill go from 29%/28% of the road network to
19%/18%, with more of it following the ground - which is, if anything, the better answer.

So: when a filter is evaluated per chunk, its **support** is a cost that scales with the square of the
reach, and it is paid again at every cold start. Choose the taps with that in front of you.

## `overlayNear` is called now

The hole recorded above - "it is exported and nothing calls it yet" - is closed, though not by calling
that function. `alignment.js roadDistance` now takes the smaller of the grid distance and the distance
to the overlay streets in the chunks that could beat it. It walks `roads.js overlays()`'s geometry
itself rather than calling `overlayNear`, for one reason worth keeping: `overlayNear` measures to the
street's EDGE, and `e` means distance to the CENTRE LINE everywhere else, divided by the street's own
half width over an ordinary road's (`bwCoast` already does exactly this). Once a width has been
subtracted it cannot be divided by.

Measured along the streets' own centre lines, 3 seeds: roughness in the 4-12 m band fell from 108.7 mm
to 31.9 mm on a crescent and 36.9 to 15.6 mm on a scenic bend; grid streets 9.4 to 9.3 mm, i.e.
untouched. **The coast town is excluded, and not as an optimisation:** `overlays()` hands a coast chunk
to `breakwater.js bwOverlay`, which calls `plan()`, which lays the town out ON the ground - so it asks
`baseHeight`, which asks `under`, which asks `roadDistance`, which asks `overlays` again. The stack
overflows on the first sample of the first coast chunk. It is also right on its own terms: the coast
town already crowns and benches its streets off `bwNear`, and a second mechanism measuring the same
streets a different way is the one thing this area of the code may not grow.

## A headless measurement of how busy a street is was measuring the harness

`tools/curb.mjs` drives an observer down an Orchards street and reports the longest stretch with no
traffic within 15 m. It had never set `viewReach`, and that one omission switched off most of the
spawner it was measuring.

`game.js` streams chunks round the player to a radius of `min(7, max(3, ceil(viewReach/B)+1))`, and
**`viewReach` is set by the RENDERER** - `third.js` puts it at 150 m on the flat map and 240 to 264 m
behind the car. A headless check has no renderer, so `viewReach` is 0 and the radius falls to its floor
of **3 chunks, 144 m**. Traffic is born between `SPAWN_NEAR` and `SPAWN_FAR`, **174 to 210 m** out, and
`World.at()` is a plain `Map` lookup that does **not** generate on demand - so `traffic.js valid()`
refused every single one of them. The whole outer ring, which is where all traffic that is not local
comes from, could not place one car.

Measured on three rails, with nothing changed but `sim.viewReach=240`:

| rail | placements by `onStreet` | longest hole |
|---|---|---|
| The Heights (-4,-4) | 2 -> **7** | 7.6 s -> **6.6 s** |
| Orchards (-3,2) | 1 -> **5** | 7.6 s -> 7.7 s |
| The Heights (2,4) | 2 -> **4** | 17.1 s -> **10.6 s** |

So the traffic holes that have been chased through three sessions were **partly an artefact of the
instrument**. They are not entirely one - the Orchards rail is unchanged, and 7 s holes are real - but
no number taken from a rail before this is comparable with one taken after it.

**The general rule: a headless check that cares how much world exists has to say so.** `stream(x,y,R)`
takes the radius and `viewReach` sets it in the real game; a check that leaves both alone is testing a
144 m world. Grep for `new Getaway` in any check that counts things at a distance and ask what radius it
is running at.

## Nothing in the city can stall on a gradient, and the one thing that could trap a car was the brake

Worth writing down because the obvious worry turned out to be the wrong one. Driving each vehicle up a
constant grade at full throttle, under `move()` and `game.js terrain()`'s own `v -= slope*9*h`:

| steady speed, m/s | 0% | 10% | 20% | 41% | 50% |
|---|---|---|---|---|---|
| Fuelcarrier (accel 6.6) | 21.5 | 19.8 | 18.0 | 13.4 | 10.8 |
| Metro bus (accel 7) | 21.6 | 20.0 | 18.3 | 14.1 | 11.9 |
| Comet (accel 13) | 34.9 | 33.6 | 32.3 | 29.3 | 27.9 |

Traffic cruises at 10 to 16, so **no hill in this world can stop any vehicle in it**, and the fear that
hills would strand the traffic was unfounded. What *could* strand it was the opposite end: the AI's
brake command is `(forward - target) * .24`, so a car creeping at 0.7 m/s asks for 0.17 of the brake -
and on a 41% street 0.17 of the brake is exactly what gravity cancels. The car then creeps at a steady
0.7 m/s for ever, below every "it has stopped" test in the file. Measured at a stop line: at 10% a
sedan ran 1.2 m past it and never stopped, at 41% 10.2 m, and a Fuelcarrier 19.6 m. The fix is to ask
for the whole brake while the car is CRAWLING rather than while it is already stopped (`decide()`),
after which all five vehicles stop 0.3-0.4 m short of the line at every gradient to 41%.

## Twenty-five failures that all said the same sentence

`tools/suite.sh` ran every check into a temporary directory, pulled **one** line out of each failing
log with `grep -m1 -E 'AssertionError|Error:'`, printed that, and then `rm -rf`'d the lot.

Node prints a bare `assert(expr)` failure as three lines: the words *"The expression evaluated to a
falsy value:"*, a blank line, and **then** the expression. A one-line grep therefore captured only
the first of those. Of the twenty-five checks red after the geography overhaul, **six reported the
identical sentence and nothing else** - not the file, not the line, not the expression. They were
indistinguishable from each other, and the only way to tell them apart was to run each check again
by hand. Deleting the logs is what forced that.

It was worse for anyone reading through `| tail -3`, which is how this suite is usually watched: a
twenty-five-entry list scrolled past and the reader saw the last entry and a half, with nothing to
say the rest existed.

Three changes, all in the reporting and none in what is run:

- **The logs are kept**, under `tools/.out/suite/`, one per check, plus `report.txt`.
- **Each failure's entry carries three lines**: the message, the assertion expression (found with
  `grep -m1 -E '^ +(assert|throw)'`, which reaches past the blank line), and the first stack frame
  inside `tools/` or `city/` rather than in node's internals. `verge` now reads
  `a lay-by at -2,7 with nothing to look through` **and** `tools/verge.mjs:107:4`.
- **The last two lines are the whole failing list and the path to the report**, so a reader who sees
  only the tail still learns what failed and where to read about it.

The general lesson, which is the same one as "Finding nothing must never look like finding nothing
wrong": **a harness that reports less than it knows is a harness that hides regressions.** The suite
had the full assertion text of all twenty-five failures on disk and threw it away.

## The loudest lever in the world was the one that did nothing

`tools/basins.mjs` wants 16 m of elevation between the city's districts and measures 12.9. The hand-over
said the spread "wants to come from `region.js`'s macro amplitude now, which is where it belonged".
`MACRO.amp` from `[16,60]` to `[16,90]` - half as much landform again - moved it **12.9 -> 13.2 m**.

The reason is in one line of the file, and it is worth reading before touching any macro field:

```
landform = amplitude * level * soft(MACRO.rise * (distance to water - quay) / amplitude)
```

The cone **divides by the amplitude it is limiting**, which is exactly right - a 60 m massif should take
most of a kilometre to stand up and a 16 m rise should not - but it means that wherever the cone has not
saturated the height is `level * 1.5 * rise * distance` and **the amplitude cancels out of it entirely**.
A city never saturates it: measured at the chunk centres of seed 413, the median distance to water is
24 m in Downtown and the freight yards, 72 in the old town, 120 in the Heights and the pine forest, and
216 in West End, against the `amp/rise` = 600 m the cone needs to reach its full height. So **in a city
the macro landform is a function of distance to water and of nothing else** - `level` comes out between
0.72 and 0.81 for every district on that seed, so the swell itself cannot tell two of them apart.

Two general lessons, both cheap to apply:

- **Before pulling a lever, measure what it is multiplied by.** Three independent terms here (`amp`,
  `ampWave`, the octave weights, `span`) are all cancelled or saturated away inside the city, and each
  would have cost a session to try in the game.
- **A handed-over number is a measurement somebody else took, and the tree it was taken in has moved.**
  The baseline in `basins.mjs`'s own header - "before this work it was 10.3 m of accident" - is a
  mid-overhaul state. The same sweep run against the pre-overhaul checkout (bf4cde1, a real worktree)
  measures **4.2 m**, so the work has tripled the spread rather than lost ground. Nobody was wrong; the
  figure was simply taken at a different point in the chain. Re-run the sweep on the old tree rather than
  quoting a comment.

### ...and a check that measures the field in isolation cannot see what multiplies it

`basins.mjs` section 3 holds the macro field's gradient to 13% at p99, and reads it from `land()` - which
is the landform BEFORE `terrain.js`'s shore mask. Shortening the quay to 24 m with `rise` at 0.08 keeps
that number at 10.4%, unchanged to the decimal, while the real along-road gradient over 40 m on the shore
streets goes from p99 27.7% to **40.6%** and the cone's own cross slope on them from 0.00% to 10.7% at
p90. The mask multiplies the landform down to nothing over 72 m: any height that exists inside that
distance is turned into a bank by the mask, however gently the cone climbed to it. **A check on a term is
not a check on the ground**, and the two assertions in that file - 16 m of spread, 13% of grade - cannot
both be met from `region.js` in a city of 384 m strips between inlets, because there the spread costs
about 1.5 points of ordinary-case gradient per metre.

## A check with two points of margin on a number that nothing decides

`tools/districts.mjs` asserts that the five city districts differ in how often the boulevard planner
merges their blocks by more than 8 points. It measures 5 on seed 413 and fails. Before widening anything,
ask what sets the number:

`network.js plan()` takes `buildable()` - which asks only whether the zone is one of the eight city
districts, and whether the chunk carries a parkade, construction, an alley, a gas station, a racetrack or
a discovery - and a hash. **There is no per-district term anywhere in it.** Downtown and the old town are
planned by identical code; what differs is which landmarks happened to fall where, and how contiguous a
district's chunks happen to be. Both are reshuffled by any change to the ground, because `cityDirectory`
and the district pickers read it.

Measured across six seeds, the same sweep the check uses (merge-rate spread, in points):

| | 413 | 4242 | 7 | 99 | 2024 | 31337 |
|---|---|---|---|---|---|---|
| now | **5.1** | 10.0 | 17.7 | 28.0 | 20.2 | 18.5 |
| bf4cde1 | 17.7 | 15.0 | 15.8 | 16.7 | 16.3 | 19.5 |

Five of the six seeds pass comfortably today; the check measures the one that does not. Its companion
assertion - Downtown's blocks are bigger than the old town's - fails on seed 7 now and failed on seed
4242 before the overhaul. And it is not the shore fade: with `TERRAIN.shore` put back to 3 chunks, seed
413 still reads 39/36/34/34/34, district for district.

So the threshold is not measuring what it claims. **The honest fix is not a wider bound but a mechanism**:
give the planner a per-district block size, which is what the check's own header says Stage D asks for
("Downtown has the bigger blocks and the old town the smaller ones"), and then assert it. Until then the
number is seed luck, and a check whose margin is smaller than the noise in its own quantity will go red
for whoever next moves a landmark. The second half of that file is the model to copy: the road SURFACES
it compares are drawn per district by `ground.js`, so there is something behind the number.

### ...and the fix was the mechanism, measured both ways round

Built: `city/world.js GRAIN`, one number per district beside `HOME` - how coarse its street grain is -
and three levers in `city/network.js` worked out from it, none of which knows a district by name
(`GEOGRAPHY.md`, "A district is a street pattern"). Seed 413 went from 34/34/34/39/36 to
20/32/35/53/53, and pooled over six seeds the five districts now come out in their declared order with
the two coarsest 12 points clear of the two finest.

Four things in it cost an hour each, and all four were found by MEASURING rather than by reasoning:

- **A guard that blocked its own run.** The cross-street loop walks down a column joining blocks, and
  tested `lots.has(k-4)` to see whether the block to the south was already taken. The block to the
  south is usually **the run it is extending**, so every block capped at two chunks and the mean block
  length sat at 1.28 where the arithmetic said 2.0. It reads as a weak effect, not as a bug. The test
  is now `south && south !== run`.
- **A quantity can be unbiased and still be the wrong one.** With the through roads turned off
  entirely the cross-street lever gave all five districts 1.27-1.29 chunks at the same grain - dead
  level. Turn them back on and the same grain gave Downtown 2.93 and Sunset Strip 2.18, because a
  band-level feature lands in proportion to how much of the band a district occupies, and Downtown is
  a quarter of the city. **A per-chunk mechanism is low-noise; a per-band one is not**, and that
  difference, not the levers' settings, is what decides whether a check can read one seed.
- **Compensating a structural bias in the DECLARATION is a lie.** The Heights over-delivers by 9
  points because it sits on the most unbroken ground in the city. Declaring it finer to make the line
  fit would have made the table say the suburbs have tighter blocks than the strip, which is not what
  was built. The residual is documented instead, and the check holds the order and the spread (margins
  of 11 and 12 points) rather than a tight bound on the line.
- **A check that goes red for the right reason is not the same as a decisive one.** The first version
  failed its own mutation test by **half a point** on the line, with the order and spread assertions
  sitting unreached behind it. Reordered so the well-margined assertions run first. Then all four
  mutations went red on those: grain() returning the default (Spearman 0.50), the cross streets
  ignoring the grain (0.60), a through block allowed to straddle districts again (spread 21 against a
  floor of 25), and the three levers frozen at the old one-in-seven (Spearman -0.70). Control passed
  on the copy before and after each.

And one to carry forward: **check a floor you are not aiming at.** Clipping a through block at the
district boundary - which was the right idea - also threw away two in five of them, and
`tools/network.mjs` counts them with a floor of 100. It went 199 -> 115, still green, and would have
gone red for whoever next moved the world. Finding the block's place first (the longest stretch of its
candidate that is one district) instead of clipping it afterwards does the same job and reads 166.

## A name check that reads the TEXT cannot tell drawing from mentioning

`tools/lavabank.mjs` failed with *"lavabank.js draws 'lavacrust' and so does civic.js"*, which reads as
the duplicate-type-name bug this repository has a whole check for. It was not that. `city/civic.js`
does not draw a lavacrust and never has: the groundworks work added the name to `ROCK`, the set of
item types that get a pedestal of subsoil instead of a course of masonry. The guard matched the bare
string `'lavacrust'` anywhere in any `city/*.js`, so a **membership list read as a claim**.

The distinction is not a matter of taste and it is the thing to get right before writing any check of
this kind:

| | |
|---|---|
| an **attribute** of a type - is it flat, is it rock, does it get groundworks, what colour on the map | **additive, meant to be shared.** A dozen files list a dozen names between them |
| a **claim** on a type - something DRAWS it, something PLACES it, something SUBSTITUTES it | **exclusive.** Two of these under one name is the bug |

`tools/typenames.mjs` - which asks the behavioural question, calling every model function in the chain
- had been green about `lavacrust` the whole time. That was the second opinion that settled it in one
run. The guard in `lavabank.mjs` now matches only drawing (`t==='x'`), switching (`case 'x':`) and
placing (`type:'x'`), on comment-stripped source, and the ad-hoc exclusion list of four files that
existed only to paper over the same false positive is gone.

### And the second place a name can be claimed is now FOUND, not listed

The expensive half of the duplicate-name family is not the model chain, which is guarded. It is that
`PROP_VEHICLES` in `physics.js` was a second namespace with nothing watching it: `airport.js` placed
three fuel tanks as type `'tank'`, `PROP_VEHICLES={tank:'tank'}`, and `game.js parkTick()` deleted
each one and parked a drivable army tank where it stood - **every airport in the world had three army
tanks on its apron and no fuel installation at all**, with `typenames.mjs` perfectly green, because
only one model function claims `'tank'`.

A list of "other places to check" would be a list somebody forgets, which is the fault already
recorded in that file about `MODELS` itself. So the places are **discovered by how they are read**:
anything indexed by an item's own type (`X[o.type]`) is a place where that name decides something. Six
exist today (`PROP_VEHICLES`, `ENTER`, `DOORS`, `LMC`, `PAINT`, `STYLED`); each has to be declared as
an attribute or as a substitution, in both directions, so a new one cannot appear quietly and a
renamed one cannot leave the live name unguarded.

For a **substitution** registry two further things are now asserted, and the second is the general
form of the airport bug rather than a line about tanks:

- every name it claims goes through the chain clash test **whether or not the world sweep found one**.
  It would not have: the military regions sit at region row -2 and that sweep steps two chunks over
  +-26, so `'tank'` is not in its type list at all.
- **only one file may put that name on the ground.** A substitution registry turns *every* item of its
  name into one specific thing, so every generator placing that name has to mean the same thing by it;
  two files placing it is two meanings and the game silently keeps the registry's. Checked against the
  fault itself - at `fe64448` `airport.js` had `put('tank',...)` meaning a fuel tank while `world.js`
  placed the army one - and the mutation naming both is red.

Mutation tested on an rsync'd copy, control green: the airport's `put('tank',...)` put back (red,
naming both files), a new undeclared `SHINY[o.type]` in `nav.js` (red), a declared registry renamed
(red), and a declared registry nothing reads (red).

## A sweep box is a pinned place, for the third time - the hospital was never missing

`tools/interiors.mjs` failed with *"never found a hospital to look inside, so this proves nothing
about it"* - its own guard against proving nothing, working exactly as written, and reading as
"hospitals stopped generating". They had not. There is a hospital on seed 413 at chunk **-11,17**.
The sweep was `for(let j=0;j<34;j++)for(let i=0;i<34;i++)`: 1,156 chunks, **all of them in the +x/+y
quadrant**, with nothing west or south of the start in it. It had been passing on luck - there used to
be a hospital at chunk 17,9, just inside that box's far corner.

What moved was the world, not the check: the district map is now scored by the shape of the ground
(`world.js pickArea`/`HOME`) and the starting city's Sunset Strip fell from 12.4% of it to under 3%,
taking the landmark blocks with it. Four hospitals inside +-20 chunks became **one inside +-34**.

Same shape as `tankdrive.mjs` sweeping rows -1..2 while the military ring sat at row -2, and the fix
is AUDIT's own rule for any check that gathers a sample: **spiral outward in rings and stop only when
every kind it named has been found, then fail listing whatever it never found.** Rings also hand back
the NEAREST example of each - the one a player actually walks into.

**And a cap needs headroom or it is the same pinned place one size larger.** Measured, the ring each
kind is first found at on seed 413: shop/diner/home 1, barn 2, office/tower 3, haunted 4, police 15,
hospital 17, and **saloon 25**. A cap of 26 passes today and goes red on the next change to the
district map, reading once again as "saloons stopped generating". It is 40 - fifteen rings clear of
the furthest thing - and it costs nothing while the check passes, because the loop stops as soon as it
has them all: 3 s to ring 25.

## A fit taken over the whole world is not a fit for the start

`tools/bigscore.mjs` gathers errand jobs over 33 seeds x 3 hours and needs 30 valid ones. It reads
**27**, against **33** on the last pushed commit, and the comment at the top of that file is right that
the bar must not move and the sample must not widen a second time. The cause is measurable and it is
not in the errand code:

| measured over the same fixed window | before | now |
|---|---|---|
| shop items, 5,733 chunks round the start, 13 seeds | 2,347 | **1,241** |
| of those, open at 13:00 | 2,011 | **1,127** |
| chunks merged away (the other candidate) | 22.2% | 22.0% |
| contacts rejected by a blocking prop at the kerb | 0 | 0 |

So nothing stopped shops *opening* and nothing blocked their kerb. **Half the shops in the starting
city are not there,** and the district map says why. `world.js` now scores each 3x3 block's district
against the shape of its ground, and the tolerances in `HOME` were fitted - carefully, and the file
says so - against **the whole map**, where they hold: over +-120 chunks Sunset Strip is 6.7% against
5.7% before and The Heights 5.8% against 5.6%. Over **+-10 chunks, the starting city**:

| share of the starting city | before | now |
|---|---|---|
| Sunset Strip (1.44 shops a chunk) | 12.4% | **under 2.7%** |
| The Heights (no shops at all - it is in the `rural` list) | 12.0% | **21.4%** |
| Orchards (no shops either) | 8.7% | **18.1%** |

Sunset Strip carried 57% of the city's shops. Its `HOME` entry has the tightest tolerances in the
table (`[-1,2.87,.40,.32]`), so its fit falls off fastest - and the starting city stands higher than
the world average, which the same comment measures at 6.2 m against 0.0. It therefore loses nearly
every block near the start to two districts that place no shops at all.

The author of that table wrote the first half of this lesson into it: *"A sample taken near the start
is not the world."* **The converse is the other half: a fit over the world is not the start** - and the
start is the only part of it a player, or an errand check, ever sees. Anything fitted on the whole map
has to be reported at the start as well, with its own number.

(Seed 413 isolates it from the start positions also having moved: it begins at the identical 627,420
in both trees and went from 13/11/9 contacts and three jobs to 7/6/4 and none.)

## A model built for the one item size in front of you

Two models were not one solid thing, and both were a part pinned to a number - `RENOVATION.md`'s barn
hoist beam, twice more, found by `tools/connected.mjs`:

- **`viewer`** (`models-signs.js`) drew every height as a constant, topping out at 1.32 m. Nine places
  put a viewer down and **seven of them give it h = 1.7** (verge, pass, frontier, hills, scenic,
  wilds); two give 1.4 (breakwater, mountain). So on seven of the nine it reached 78% of its own item
  and you collided with 38 cm of empty air above the eyepieces. The body now hangs off the top and the
  pedestal grows to meet it - which also puts the eyepieces at eye height for the 1.7 m player.
- **`strip`** (`models-rail.js`) was three pieces: the runway, and two edge marker boards standing
  56 cm clear of the bed because they are deliberately outside the 3 m a plane uses. Each board is now
  bedded in a scraped gravel pad that reaches back to the bed - what is really there on a desert strip
  - derived from the markers' own offset rather than from a second copy of the number.

## A non-finite number that was never a number, and a check that passed on luck for months

`tools/rhythm.mjs` line 7 built one sink for everything the block clock produces:

    const sink={box(...args){assert(args.every(Number.isFinite))},...}

and then handed `sink.box` to `ambience()`. **`ambience` draws nothing.** It SOUNDS, through `main.js`
`note(hz,len,gain,delay,type,end)`, whose fifth argument is an oscillator waveform - the string
`'triangle'`. So the assertion that reads "a NaN must never reach the renderer" was, for tones, the
assertion "the word triangle is a finite number", and the first tone the check ever heard killed it.

Recorded instead of asserted, the whole check runs: 111 work sites, 211 crossings, **six non-finite
arguments in the entire run and every one of them the string `'triangle'`. Not one number in this
module is NaN.** The hazard the brief pointed at - `soft(d,L)=L*tanh(d/L)` at `L=0` - is not here.

**Why it was green until the geography overhaul, which is the part worth keeping.** The siren only
plays when an ambulance is live and within 94 m. The loop leaves `g.t` at `36 - e.phase` in its
crossing branch, which is inside the siren window for most phases, so whether the check survived came
down to whether the first crossing block it met happened to sit more than 94 m from an ambulance
parked near the origin. On `bf4cde1` the first live-siren block was `1,-2,-2`, 186 m away - silent.
The overhaul re-chose which district stands on which chunk, a crossing block landed 88.6 m out, the
siren sounded, and a check that had never tested what it claimed finally said so.

Two rules out of it:

- **One sink per kind of output.** A draw call and a tone are not the same shape and must not share an
  asserter. `tone()` in that check now asserts every NUMBER in a tone is finite, that the waveform is
  one of the four, and that the frequencies and lengths are positive - mutation tested three ways
  (NaN frequency, `'trigangle'`, negative gain: all red), and it asserts a tone was heard at all, so
  it cannot go quiet and stay green.
- **A guard can swallow a NaN whole.** `if(volume>.001)` is false for `volume=NaN`, so a non-finite
  ambulance position does not crash and does not sound - it just silently stops the siren, and no
  check in the repository would notice. Whenever a non-finite value is hidden behind a comparison,
  the failure mode is silence, not an exception. Assert at the source of the number, not at the gate.

## The ground stopped being a function of its arguments, and a cache decided the answer

`tools/distance.mjs` said `tile 9,24 is not the shape of the land`. The 2D map tile and the terrain
under it are built from THE SAME function - `tile(seed,i,j,h=height)` calls `height()`, and the check
compares the vertices it produced against `height()` again - so a disagreement means only one thing:

    height(1,432,1152)  ->  0.3670702213422127     (first call in the process)
    height(1,432,1152)  ->  0.4801439890286938     (and every call after it)

`height()` takes the natural ground - the land before any earthwork cut or filled it - out of
hydrology's one-entry slot (`natural`/`naturalAt`, `city/hydrology.js`), written from inside
`under()`. It was written as an argument:

    const land=corridor(seed,x,y,e,k,natural(seed,x,y,<the natural ground here>))

`corridor()` then reads the natural ground back at the 5 x 5 lattice nodes around the point
(`alignment.js natAt`), and **every one of those probes is a call into `under()` that writes ITS point
into the same slot.** On a cold node cache the probes ran and this point's value was gone by the time
`height()` read it, so `holdWater` got the post-earthwork ground instead and the shore protection
never happened; on a warm cache the probes were lookups, nothing clobbered the slot, and it did. Same
seed, same point, two answers, chosen by cache warmth - and the cold answer is the one a chunk BAKES
INTO ITS GRID the first time it is generated, which is why the map and the ground disagreed.

74 of 31,680 sampled map vertices, worst **0.646 m**; zero on `bf4cde1`. The fix is one line of order:
compute the value, pass it to `corridor`, and hand it to hydrology **after** `corridor` returns, where
nothing nested can still overwrite it. Now 0 of 31,680, worst 1e-5 (float32 rounding), and
`tools/distance.mjs` and `tools/mapheight.mjs` both pass.

**The general rule: a one-entry handover slot is only safe if nothing between the write and the read
can write it - and "nothing" has to include everything the write's own expression calls.** The comment
over that slot already warned that the railway's and the airfield's earthworks probe other points, and
was careful to read it "the moment baseHeight returns"; the one it missed was a probe that happens
INSIDE the call it was handing the value to. If a slot like this must exist, write it last, not as an
argument.

## A deck's height read at one point, for a structure fifteen metres wide

The Skyway's deck is level across its 15 m and its height comes from `skyHeight()`, which sampled the
ground at ONE point - its own centre line. That survived a world with 4% of cross slope under it. After
the overhaul the land under the same deck falls **20%** across it (0.30 m over 7.5 m before, 1.50 m
now), and at the two ramp feet, where the deck is 6 cm above the centre line because it is meeting the
street, the uphill half of the carriageway came out **under the ground**: 46 of 2944 spans over 64
seeds, worst 1.05 m deep, 18 of them deep enough to swallow a traffic lane. A road that is drawn, and
cannot be driven. Zero on `bf4cde1`.

`skyHeight` now takes a smooth maximum of the ground across the deck's own half width, let in as the
deck rises (`sstep(lift/ATGRADE)`), so the ramp still meets the street at grade - where, by
`layers.js ATGRADE`, the deck IS the ground and there is nothing underneath to keep clear of. Lane
burials 18 -> 0, full-width 46 -> 8 (all at the at-grade tips, worst 0.25 m under the parapet line),
entry step at the ramp foot 0.06 -> 0.07 m, deck lifted by at most 2.41 m where the land is steepest.
It is still ONE source: every span's `a0`, `a1`, `h`, `g`, its guards, piers and arch stays come off
`skyHeight`, and `assert.equal(o.a0,skyHeight(seed,last))` was green throughout - there was never any
drift between the data and the function, which is the first thing that was assumed.

**And the thing to take from it: a structure's clearance has to be measured across the structure.** A
point sample is a width of zero. `tools/layers.mjs` already reports the general version of this -
"terrain comes up through a deck at 81 of 34025 deck samples, all of it where a ramp meets grade" - so
the expressway ramps and bridge abutments want the same treatment, or an embankment under them.

## ...and three more checks whose off switch was a coordinate

The table under "A check pinned to a spelling has a silent off switch" is about greps. The overhaul
added the geographical version: **the land is shaped first and the districts are chosen to suit it
(`world.js suit`/`HOME`), so the street furniture, the shops and the landmarks all moved.** Three
checks had an address typed into them:

| check | what it named | what was actually true |
|---|---|---|
| `aftermath.mjs` | chunk `6,-4` holds a `signal` with `dir===0` | that chunk is pine forest now; the world has **96** signals over 441 chunks against **52** before |
| `storefronts.mjs` | `IRIS FLOWERS` and `EL SOL` are in chunk `-1,-4` | both still exist, at `8,-2` and `7,-9`; that chunk came out a construction site |
| `skyway.mjs` | lanes at a literal `±5` on a 15 m deck | now `±o.w/3`, which is the same number until somebody changes the deck |

Both of the first two now sweep outwards for the thing and anchor everything else to what they find -
`aftermath` derives the junction from the pole it finds (`Math.round(o.x/B)*B`) and the traffic car's
start from the junction; `storefronts` looks for a block that has both a diner and an ordinary shop on
it and reads the hours and the expected interior off the shop itself. **Both now pass on `bf4cde1`
and on the current tree**, which is the test that a check is about behaviour: run it against the world
it was not written for and see whether it still finds its subject.

The measurement that keeps this honest: before changing a check that cannot find something, count the
thing across the world in both trees. More signals than before is "it moved". Fewer would have been
"it is gone", and that is a defect in the world, not in the check.

## A baseline nobody measured becomes a bar nobody can clear

`tools/basins.mjs` asked the city's districts to span **16 m** of elevation, and its header explained
the number: *"Measured before any of this work, seed 413"*, a table of nine districts, *"Ten metres
from the lowest district to the highest."*

Neither the table nor the ten metres was ever measured on the pre-work tree. **This file did not
exist at `bf4cde1`**, the commit it claims to describe. The figure was taken mid-overhaul, while the
shore mask was still pressing the waterfront districts flat onto the datum - and pressing the lowest
districts down is precisely what *inflates* a spread. Checked out and run properly, the same section
of the same file reads **4.2 m** on the pre-work world, not 10.3.

So the bar was 5.7 m above a baseline that was itself 6.1 m too high, and it asked for something no
measured lever reaches: the macro amplitude is inert in a city (the cone divides by the amplitude it
limits), and the levers that do reach 16 m spend the ride margin down to 0.597 g of a 0.600 g limit.
Three agents' time went into trying to clear it. Meanwhile the work had **tripled** the real spread,
4.2 -> 12.9 m, and put it in the right order for the first time - which is what the check is for.

Two rules come out of it:

- **A baseline is a measurement or it is nothing.** If a check's header quotes a "before" figure,
  that figure must have come from running something against the before. Checking out the commit and
  running the file's own sweep takes about two minutes; writing the number from memory of a world
  mid-change costs sessions, because every later agent treats it as ground truth.
- **Write down HOW the baseline was taken, not just what it was.** This header now names the commit,
  says the measurement was made by running section 2 against a checkout of it, and records that two
  people reproduced it without sharing a script. A reader can now repeat it or refute it.

The floor is now 11 m, which the work clears with margin and **the pre-overhaul world fails by nearly
three times** - a real guard, rather than an aspiration dressed as one. 16 m stays written down as
the ambition in GEOGRAPHY.md, with the measured price of each route to it, where it belongs: a bar in
a check cannot summon a mechanism that does not exist.

## A flock drawn against sea level, and an instrument that read three flocks as one

`tools/birds.mjs` went red with "the birds are LOWER at 10 m than at 20 m: closer has to mean higher,
or they are not reacting to you at all". Two separate faults, and the one the message names is the
one that was not there.

**The birds were reacting correctly all along.** `alarm` is `(32-d)/26` off each tree's own distance,
and every flock obeyed it. What the check measured was the highest bird **anywhere in the chunk**
while the player walked in on one tree, and a stand is not one tree: on seed 413 the three pines
carrying flocks stand at x `-1137`, `-1126` and `-1119`, so walking in on the first one put the player
**3.7 m from the tallest of the three at the 20 m row and 9.2 m away from it at the 10 m row**. The
chunk maximum fell as the player closed in because the flock it was reading was the one being walked
away from. The sweep now draws a chunk holding **one** tree - `{...b,items:[tree]}` - so one flock is
measured and the player's distance to it is the only thing that changes. Every threshold is what it
was, and the climb it reports (7.3 m) is exactly what the same check reported on `bf4cde1`.

**And underneath it, the project's recurring bug, for the seventh time.** The flock's height was
written `(o.z||0)+(o.h||6)*.82` - an item's `z` and `h` are heights above the ground under its OWN
middle, while `s.box()` takes a world height. In this Pine forest stand, 38 m up a hillside, **every
bird was drawn 38 m inside the hill**: perched at 13.8 m while its own tree ran from 38.3 m to 55.1 m.
The feature has shown a player nothing anywhere the ground is not at sea level since the overhaul, and
nothing noticed, because a flock's heights climb just as neatly 38 m underground as they do in the air.
`world.base(o)` is the single answer for which ground an item's own height is measured from; it caches
one terrain sample per item. Verified in the running game by intercepting the renderer's own `box()`
sink at that stand: **1728 bird boxes in 1.2 s at z 57-60 m over 38 m of ground**, where before the fix
the same draw calls would have landed at 19-21 m, under the terrain.

Two general rules out of it:

- **A maximum taken over a set that changes as you move is not a measurement of the thing that moved.**
  Pin the subject (one tree, one car, one flock) or attribute each sample to its own subject.
- **A screenshot does not settle this one.** Looking at the stand is not enough to tell the feature
  working from the feature absent: a 0.26 m bird is a few pixels, and `horizon.js` draws a distant prop
  flock over everywhere that reads exactly like the real thing in the sky. The same shot taken on a
  build with the fix reverted came back **pixel-identical** - those specks were horizon.js both times.
  When what you are looking for is centimetres across, intercept the draw and read the coordinates.

## A floor is where every vehicle becomes the same vehicle

`tools/gradient.mjs` went red with "a 17.8% climb costs a 5.4 t Fuelcarrier (6.50) no more than a
1.3 t Comet (6.50)". Two vehicles agreeing to two decimal places is never a hill; it is a constant.

The climb term in `motorists.js gradeSpeed` was working: on that street it asked **9.85 for the tanker
and 11.40 for the sports car**. What threw both answers away was the brow rule's floor,
`Math.max(GRADE.floor+1.3, GRADE.crest/G.drop)` - `5.2+1.3` is **6.50**, the number both vehicles
reported. The floor did exactly what a floor does: below it, nothing about the vehicle or the hill
reaches the answer any more.

So the floor is now read off the same number the climb term is scaled by - `p.accel`, force over mass,
which already carries the weight - and **rises** with it, from `GRADE.floor` at the least powerful
thing that drives (the Fuelcarrier, 6.6) to `floor*(1+floorRise)` at a quick car. Rising rather than
falling is deliberate: nothing anywhere is asked for less than it was, so "never ask for a crawl" is
strictly stronger than before, and the check's lowest-speed literal (4.5 m/s) keeps all of its margin -
the number it reports is 5.20 either way. On that street the two vehicles now ask **6.50 and 7.62**.

**The mutation that mattered was the one that stayed green.** With the floor fixed, gutting
`9*up/p.accel` to a constant left every assertion in section 1 passing - because at that spot the floor
was doing all of the separating. Section 1b now asks the climb term on its own, on one of the 528
climbing street points on seed 413 whose `drop` is under `crestFrom`, where the brow rule provably
cannot reach it: a smooth 21.7% climb, **9.2 against 11.0**, and it goes red on both mutations.

**Two things this turned up that are not fixed here, and are not in that rule's gift:**

| what | measured | why it matters |
|---|---|---|
| street profiles have grown a kink at the 4 m facet scale | the sharpest grade fall per facet on a street went from **p99 0.071, max 0.086 on `bf4cde1`** to **p99 0.322, max 0.415** now; 5.8% of street points are over 0.10 where none were before | this is what makes the brow rule bite on ordinary streets at all. GEOGRAPHY.md's line is that a road may climb a mountain and still be glass-smooth; a 0.3 grade change over 4 m is a kink, not a hill |
| the brow rule is calibrated against a `terrain()` that no longer exists | `GRADE.crest` encodes "a car is thrown above `1/D`", and `gradient.mjs` asserts against the same `1/D`. The launch in the game is `physics.js crestLift`: `v<7` never leaves the ground at all, and otherwise it needs `v*v*D/CHORD >= SEPARATE`, i.e. **`sqrt(108/D)`**. At the brow the check finds (D 0.194) that is **23.6 m/s, not the 5.1 m/s the check prints** | with a floor of 4.5 m/s or more the brow assertion `fast<launch` is unsatisfiable by any tuning: `fast` is at least `floor+1.3`. It was already red before this change, at 6.50 against 5.14, and this change moves that number to 7.62. Left alone on purpose - retuning that rule and its check belongs to whoever owns them |

## A check that fixes the ground under it can be right about the symptom and wrong about the cause

`tools/kerbline.mjs` said it in its own words: *"a surface this file draws stands 29.3 cm ABOVE the
ground under it: pavement floating on nothing, which is what a flat slab does at the uphill end"*.
The diagnosis in the second half of that sentence is wrong, and it is worth saying how, because
believing it would have sent somebody to rebuild a thing that was already right.

The pavement was NOT a flat slab. Measured over the same 15,958 drawn corners the check reads, the
median corner sat **1.2 cm** above its own ground and the 99th percentile at 13.3 cm. It follows the
street's grade faithfully; what it could not follow was the ground ACROSS its own 1.76 m width,
because `ground()` interpolates 4 m cells as triangles and a 1.76 m strip straddles a triangle edge.
The fault was in the one line that was there to COPE with that - lift the outer edge until the slab
clears the midpoint it spans - which trades being buried for floating, and floats worst at a dropped
kerb, where the chord starts 12 cm lower and the lift is twice the difference.

So: the check's measurement was exactly right and its explanation was a guess. **Read the
distribution before you believe the headline.** A maximum tells you a tail exists; it does not tell
you the body is wrong.

## Three of the five street-level failures were the check, not the world

Of the five checks this brief named, two were measuring something that had quietly stopped being
true, and in one of them the world was never wrong at all:

- **`tools/scale.mjs`: "the street pedestrian is 2.18 m, which is 1.28 times the 1.7 m player."**
  The pedestrian is **1.84 m**, which is 1.08 players and comfortably inside the band. `streets.js
  person()` draws every box at `ground(seed,x,y)` plus its height up the body, so what comes back
  are world heights - and the check took its datum as `Math.min(0, the lowest box)`, which is ZERO
  anywhere the land is above sea level. The geography overhaul put 0.34 m of hillside under the
  origin and that 0.34 m was added to the man. Nothing in `city/streets.js` or `characters.js` had
  changed by a byte since `bf4cde1`. The fix is to ask the ground where the figure stands, the same
  way the thing that drew it did - **not** to take the lowest box as the datum, which would make the
  "feet on the ground" clause in the same function zero by construction and is the one thing a check
  about floating soldiers must never do.
- **`tools/economy.mjs`'s second assertion pinned a PLACE**: the queue outside EL SOL in chunk
  `-1,-4`. The city re-laid out, `-1,-4` is a construction site, there is no EL SOL anywhere, and
  the check failed saying nothing about queues. It looks for the thing now - any late food, coffee
  or bread counter in the streamed old town - and asks the same two questions of its OWN closing
  hour. Same trap as the rock sweep and the tick budget already in this file.
- **and `kerbRun`/`vergeBank` were filed under `buildings` in `city/catalogue.js`**, so
  `tools/scale.mjs` measured a 19.6 m run of kerb 1 m high against the rule that nothing wider than
  8 m may be shorter than two players. It could not fail while the pedestrian clause above it was
  failing first: **one red assertion hides every assertion under it in the same file.** When you fix
  the one the report names, expect the next one, and do not report the file green until you have run
  it to the end.

## `b.rural` is not a test for country, and `b.secret` is not a test for quiet

Two chunk flags in `city/world.js` read like English and are not, and between them they caused three
of this brief's failures:

- **`rural` includes The Heights, the Orchards, the Pine forest and the Dry lake** as well as the
  themed biomes. All four have a city street grid with a kerb, a gutter and two car widths of
  pavement down every edge. `city/verge.js` gates its country-road set-pieces on `roadside(b)`,
  which starts at `!!b.rural`, so a 9.4 m stone lay-by and a coin telescope were planted across the
  pavement of a Heights street - `tools/footway.mjs`, "these stand in the street section that is
  meant to be footway and planted verge: vista x1, viewer x1". Everything else verge.js puts down is
  street furniture and belongs on a pavement; a lay-by is a piece of road. The test it needed is
  "does this street have a kerb on it", and that question now has ONE answer: `city/curb.js` exports
  `kerbed(b)`, the predicate it already used to decide where to build one. Measured over a 23x43
  sweep of seed 413, `kerbed(b)` and "this chunk contains a kerbRun" agree on every chunk of every
  zone.
- **`secret` is what is INSIDE a block, not what is outside it.** `curb.js urban()` excluded it, so
  two Old town blocks with roads down all four edges and a signal at every corner (3,-4 and 3,1 on
  seed 413) had no pedestrian anywhere on them. The clause was redundant for the case it was meant
  for - `occupancy[b.zone]` already says "built-up district", so a discovery site out in the Dune
  sea is quiet because of where it is - and wrong for a site hidden in a city.
- **and `sidewalks()` bailed on a whole chunk for `b.merge`**, which `kerbLine()` ten screens above
  it had already learned not to do: the boulevard planner takes out the crossing at ONE end of a
  merged block and `ground.js` goes on painting the pavement round all four sides. Skip the merged
  END, not the block. The same correction, in the same file, for the same reason, a second time.

## A thinning rule with a cost cap in it stops thinning

`city/verge.js wants()` spaces lay-bys by walking back down the road while the view holds and taking
every other chunk of the run: `back % 2 === 0`, which alternates with `j` because `back` is `j` minus
the run's first chunk. The walk stops at 12 chunks, because each step is a `vista()` and each
`vista()` is seven ground samples. **Every chunk of a run longer than 12 therefore reports the same
`back`, so every one of them is "even", and the row of viewpoints 48 m apart that `tools/verge.mjs`
calls a car park is what you get.** It only appeared once the land rolled far enough for a view to
run twelve chunks - seed 9001, column 6, j 27 to 34, eight in a row all wanting one.

The general shape of this: **a limit put in for cost turned a varying quantity into a constant, and
the rule downstream was reading the variation.** Past the limit the run's start is not known, so the
parity falls back to the chunk's own, which alternates however long the run is; the two rules meet
safely because the chunk below a capped one reports `BACK-1`, which is odd, and never takes one
either way.

## A clash test can only see what is already in the chunk

`city/verge.js` ends with "nothing verge.js puts down stands inside anything that was already there",
and `tools/verge.mjs` holds it. Four 6 m sections of pollarded willow were standing inside the
masonry of a canal lock all the same. `world.js generate()` runs `vergeIn` and then `canalIn`, so the
lock is not there yet when the willow row asks - and the lock's chamber is as wide as the channel, so
its walls stand on exactly the bank line (`WATER[0]` = 15 m) that the polder lays its field boundary
on. A clash test is a statement about ORDER as much as about geometry. The thing that arrives last
is the thing that has to clear its own ground, which is what `clearRamps` and `clearUnder` already
do in `world.js`; `lockIn` does it now too.

## A batch of checks run while somebody else is mid-edit will lie to you

Three checks in one batch came back `ReferenceError: bwShore is not defined`, a name that is exported
from `city/breakwater.js` and imported in `city/world.js` and was present in both the whole time.
All three passed on a re-run a minute later, with nothing changed. Another agent was saving
`breakwater.js` or `world.js` between the two. **On a shared checkout a single red run is not a
result** - re-run it before you write it down, and be especially suspicious of a failure in a file
your own change does not touch.

## Measure a projected item with the projected ruler

`city/alignment.js` warps the streets of a city block, and everything placed beside them is put down
with `project()` of a position in the chunk's own frame - so the road and the thing beside it move
TOGETHER. A check that then measures the thing against the chunk's straight edges is measuring the
warp. `tools/verge.mjs` asserted a bus shelter stood more than 6.6 m from the chunk edge and reported
6.1 m "in the road" for a shelter that is 11.0 m back from its own street, standing on grass, with
the nearest tarmac five metres away. `tools/footway.mjs` records the same trap and dodges it by
skipping warped chunks; `logical()` undoes the warp instead and is the identity everywhere there is
none, so it costs the rest of the sweep nothing.

The lesson is not "use logical()" - it is that **a distance to a chunk edge is a proxy, and the thing
it is a proxy for is "is this standing in the carriageway".** `w.surface(x,y)` answers that outright,
the file already asked it of a sign and of a telegraph pole, and it now asks it of the shelter too.
When a proxy and the thing it stands for can disagree, assert the thing.

It also came to light the way these usually do: **a fix somewhere else freed the ground for it.**
Taking the lay-by off kerbed streets freed the spot the shelter's first candidate position wanted, so
a shelter that had been falling through to its second choice for months started landing on its first.
Nothing about the shelter changed. Expect this - when you remove something from a chunk, everything
placed after it in that chunk moves.

## A check that pins a PLACE stops testing when the DISTRICTS move, not just when the world grows

`tools/apron.mjs` walked a fixed 37 x 37 chunk box round the origin looking for `Airport` chunks, and
refused to judge anything on fewer than 20 - which is the right instinct, and it was firing: **9
chunks, against 57 before the overhaul.** The airport had not shrunk and nothing in `airport.js` had
changed. `world.js` now picks a district from the SHAPE OF THE GROUND it sits on (`suit`/`HOME`)
rather than from a blind hash, and `Dry lake` - the flattest of the eight, with the tightest slope
tolerance of any of them (`s` +-.13), and the zone three quarters of whose blocks become an airfield -
is the one that loses wherever the land is hilly. Measured on seed 413:

| | within +-18 chunks of the start | over +-60 chunks |
|---|---|---|
| Airport, before | 4.2% of chunks (57) | 3.7% |
| Airport, after | 0.7% (9) | 2.3% |

So the world-wide share barely moved and the START lost almost all of its airfields, because the land
round the start stands higher and steeper than the map's average. **A sample taken near the start is
not the world** - this file already says that about fitting the district tolerances, and it is just as
true of a check that looks there.

The fix is not a bigger box. `zone()` is pure and costs nothing, so the check now **finds** the seven
airfields nearest the start and streams only their 63 chunks - unpinned, and 0.33 s instead of 20,
because it streams 63 chunks instead of 1,369 to look at the same number. The guard stays, and now it
can only fire if the world really has no airfields near the start. Mutation tested three ways: a crate
on the centreline (red), no airfields anywhere (red), a bare apron (red), control green.

(The other half of the brief that sent me here - that this check "looked blank in the report" because
it exits 1 with a printed sentence instead of throwing - is already handled: `tools/suite.sh` falls
back to the last line of the log when it finds no `Error:`, and names this check's own sentence in the
comment that explains why.)

### ...and the runway rotation it suggests is a measurement that does not justify the change

The hand-off with it was: the runway runs along x, the land now falls along x, so turning it 90 degrees
would cost no earthwork. The first half is true and bigger than expected. Over 94 airfields on 5 seeds,
the natural ground's fall over the runway's 124 m: **8.69 m along x, 1.86 m along y** (medians), and
turning it would mean less fall on 76 of the 94. Mean earth moved along the strip, 0.63 m against 0.36.

I did not turn it, and the reason is the second half. The field sits in a basin, and `FIELD.pull` takes
**94%** of the height difference out as a LANDFORM before the platform does any construction at all; the
runway already passes `tools/flatbydecision.mjs`. So the saving is about 0.27 m of cut and fill on a
surface that is already level, against a change that moves `airport()`'s lines, `aptRoad`, `aptStreets`,
`roads.js paintOver`, `airportIn`'s building placement, `city/flats.js` and this check's own centreline
guard. And the bias it would exploit is **a world-wide anisotropy that doubled in this overhaul**
(GEOGRAPHY.md, "The land falls faster along x than along y"): design the airfield around it and the
airfield is wrong the day the grain is fixed. Measure before you believe the premise; measure again
before you believe the conclusion follows from it.

## The jetty, and three faults that were one sentence each

All three were at the harbour, all three were found by the same check, and all three are the same
sentence: **two answers to one question about where the ground is.** They are written up in
GEOGRAPHY.md ("The harbour had two water tests", "A road may not carry its own idea...", "The
earthworks go on before a town is cut into the land"), and the numbers are:

| | before | after |
|---|---|---|
| jetty vs its own ground, worst of 100 seeds | 2.94 m | 0.38 m |
| coast road's east end vs its own ground | 1.13 m (4 seeds) | inside tolerance |
| every coast road, points over tolerance | 11 on 3 seeds | **0** |
| worst step on any coast road | 2.94 m | 0.60 m (0.56 pre-overhaul) |
| 392 m level corridor at y=-432, seed 4242 | 0.666 m over 392 m | 4.12 m |
| ride, `notflat` | - | 0.506 g rms, 0.00 take-offs/km |
| water, `flowline` | - | CLIMB 0.000 m, across-channel 0.0000 m, sea 0.0107 m off datum |

**Two of them were hidden behind the third.** `breakwater.mjs` asserts, so it stopped at seed 26's
jetty and never reached the coast road's east end - which was already failing on 4 seeds in the tree
I was handed. Rewriting a sweep to walk every seed WITHOUT asserting, and printing the worst per road,
is what turned "one failure" into three; the first thing to do with a check that stops at the first
failure is to run it with the stopping taken out.

**And a handed-over diagnosis is a hypothesis.** The note I was given said the 392 m corridor was
"pre-existing - 340 m on the untouched tree". It is not. The same 392 m on the frozen pre-overhaul
checkout carries **11.0 m** of elevation (2.0 m at x=-296 climbing to 13.0 m at x=16): the corridor was
made by this overhaul, and the 340 m the note refers to must have been somewhere else. One height
profile along the named coordinates, on both trees, settled it in a minute - cheaper than the sweep
that produced the claim, and it is the measurement the claim was actually about.

## Seven checks said "this road is too steep" and four of them had nothing to do with the road

Seven region checks went red after the geography overhaul - `backcountry`, `cloudcap`, `divide`,
`frontier`, `hills`, `pass`, `starfall` - and every one of them is a gradient on a route through a
hand-authored region. The obvious reading is that the regions got steeper. **Measured against the
frozen pre-overhaul checkout, four of the seven are not a gradient fault at all:**

| check | the number | what it actually was |
|---|---|---|
| `cloudcap` | 0.678 vs 0.22 | the still-water hold pulling the mountain road down (not a slope) |
| `frontier` | 2.910 vs 0.22 | the same hold, at a seam flatten, at the end of the road |
| `hills` | 0.441 vs 0.34 | a bridge deck landing on cross-sloped ground (not a longitudinal grade) |
| `backcountry` | `truck.forward>4` | tyre grip on rock. Not a gradient. Not even a ceiling |
| `starfall` | 0.355 vs 0.34 | genuinely the handover's fixed run |
| `pass` | 0.429 vs 0.32 | the handover's fixed run, then a shore bank underneath it |
| `divide` | 0.353 vs 0.35 | the handover's fixed run on 19 seeds, the field itself on the worst |

The cheap move that sorted them, and the one worth copying: **for each check, take the top ten worst
sample pairs, not the maximum.** The maximum is one point and tells you nothing; ten tell you whether
the fault is a place (a seam, an abutment) or a stretch (a grade). Four of the seven resolved on the
first look - every offending pair in one spot - and `hills` resolved on the second, when all five
failing seeds turned out to be at x=-443.5 and nowhere else.

### And three of those maxima were at a coordinate the check steps one past its own region

`frontier` sweeps `for(let y=start;y<=end;y+=2)` and `divide` `for(let x=864;x<=2592;x++)`, while the
regions themselves are `y<end` and `x<2592`. So the last sample of each is **outside** its region, on
ground that took a different path through `height()` - the generic path applies `holdWater` and the
region branches return before it. On `frontier` that one sample was the whole failure. It is a real
step in the world, not a harness artifact - the frontier's road is `road` right up to y=5472 - but
knowing it is a BOUNDARY and not a slope is what points at the cause.

### `backcountry`: the threshold was never satisfiable, and the overhaul only moved the argmax

`assert(truck.forward>4&&steep>.15)` drives a pickup from the steepest pair on the serpentine. The
route did not get steeper - 0.1862 before, 0.1849 after, both inside GEOGRAPHY.md's 12-20% exceptional
band, and `steep>.15` passes. What changed is **which** pair is steepest: a gravel segment at k=49 got
*gentler* (0.186 -> 0.158), so the argmax moved to the rock hairpin at k=22, which has read 0.1849 on
both trees. Forced to launch at k=22, the same pickup managed **3.142 m/s on the pre-overhaul tree** -
already under the 4 the check demands - and 2.464 now, the difference being `physics.js`'s tyre model
and not the land. So this is a traction threshold wearing a gradient's clothes: a pickup at full
throttle on bare rock at 18.5% has never made 4 m/s, and the check only ever passed because the
steepest pair happened to be on gravel. **Do not raise it and do not flatten the hairpin to reach it** -
say what it measures.

## A check that drives the centre line cannot see what the fix does to the street beside it

The pass's south gate could be fixed on paper by shortening its handover from 36 m to 10 m: the worst
metre on the centre line went 0.352 -> 0.281 over all 64 seeds, no seed over the ceiling, and
`tools/pass.mjs` went green. It was also **a 19 m step in four metres on the boundary street at
-48,434** - because on the centre line the pass's profile at the gate *is* the base (its `mountain`
term needs 13 m of offset before it starts), while 48 m off it the same profile is already 36 m up the
flank, and `passSurface` calls that boundary street `road` like any other.

Nothing in the seven checks looks there. What found it was a **sweep of the 48 m street grid** - every
grid line over +/-1200 m of seed 413, worst 2 m step, filtered to points `World.surface()` calls
`road`. That sweep is twenty lines and forty seconds, it caught the regression immediately, and it is
the thing to run after any change to a region's fade. (It also says what the pre-existing worst are, so
you can tell yours from theirs: 311% at -192,870 and three more along y=870, all of them the north
coast's documented handover residue, 342% on the pre-overhaul tree and therefore nobody's regression.)

The same lesson killed the second attempt too. Making the run follow the drop instead of fixing it
removed the step - and made the centre line **rougher**, 0.176 -> 0.343 at seed 59, because `run` then
depends on `h-base`, which varies across the carriageway, and the fade aliases on the 4 m sample grid
along a curving line. *Elevation is not roughness* is non-negotiable, so that went back too. The pass
is still red and is reported red.

## The 355% canyon cliff is the gorge wall under the canyon bridge

Carried in two handovers as an open defect at 672,2678 (Canyon, seed 4242), and measured here before
touching it: the ground there really does climb 3.560 m per metre. It is also **under a bridge**.
`canyon.js crossings()` puts a span at x=672 for that gorge - 30 m long, deck level at 26.51 m,
landing on the rim at 26.26 m - and a car crossing the gorge drives the deck, not the wall. The wall is
347.6% on the frozen pre-overhaul checkout and 356.0% now: pre-existing, and the +2.4% is the macro
landform under the gorge rather than anything about the gorge.

What made it a reported failure is that `World.surface()` returns `road` over a canyon crossing and
never `bridge`, so `tools/geography.mjs`'s 2 m step test walked the carriageway and read the ground
beneath the deck. Its "a deck is a structure, not terrain" exemption is keyed on `surface==='bridge'`
and could not fire. **A cliff under a bridge is correct geography; a check that reads the ground where
the player drives a deck is the thing to fix.** Left alone here rather than weakened.

## A level in a chunk is a wall in the ground: the canal town's water stood 14.9 m under the canal it joins

`tools/geography.mjs` reported a 139.95% step between two road samples 2 m apart at 1006,-3456 (Tulip
fields / Canal town, seed 4242) and three agents had looked past it. It is the worst kind of bug this
repository knows how to make, and it was one `return` statement.

`city/hydrology.js hydroOf()` opened with a short circuit: a chunk whose zone declares its own ditch
(`CH['Canal town'].axis==='v'`) returned `{z:0,...}` and never reached the corridor blend below it,
whose own comment is *"their weights add to exactly one at every x, so there is no x anywhere at which
the valley floor steps"*. So the one place in the world where two different waters meet - a canal
town's edge - was the one place that careful continuity was switched off. `terrain.js under()` brings
the land down to `W.z + W.bank` with a **per-point** mask, so the whole of the difference appeared in
the ground between two adjacent samples:

| | before | after |
|---|---|---|
| `hydro().z` at the Tulip fields / Canal town edge, x=1007 -> 1008 | 6.201 -> **0.000** m | 6.201 -> 6.179 m |
| ground step there, 2 m apart | **139.95%** | 7.15% |
| the worst one in the world, 48,-2856 seed 4242 (Grand canal / Canal town) | ground 16.16 m -> **0.00 m across four metres of road**, 403.95% | 33.77% |
| chunk edges whose water level jumps more than 5 cm in a tenth of a metre, seeds 413/7/2/4242 | **373**, worst 14.90 m | **0** |

403.95% is worse than anything `geography.mjs` has ever printed, and it never saw it: its sweep is the
street grid near the origin plus three sites per district class, and that junction is in neither.

Three lessons, each of which this repository had already written down somewhere else:

- **A short circuit that is also a guard will bite.** GEOGRAPHY.md says exactly that about the
  breakwater's distance field - "the declared distance goes in AFTER the ring search, never before
  it". This is the same sentence about a level field. The ditch's own business (how much of the point
  is open water, and its foreshore) still belongs in that branch; its LEVEL never did.
- **A seam check that looks only where the seam ought to be will miss the seam** (this file already has
  that heading, about a different field). `tools/flowline.mjs` section 6 walked chunk edges **along a
  reach**, in y only - and a canal town has no reach at all, so the boundary that mattered was outside
  the sample. Section 6b now sweeps every chunk edge in a 61 x 161 window on both axes with no idea
  what is on either side of it: 58,926 edges, three seeds, 1.5 s, and it is red on the old build with
  373 named offenders.
- Sample the seam a **tenth of a metre** apart, not a metre. A lock legitimately drops its whole head
  over `WATER_STEP` = 11 m, which at the largest declared head is 0.25 m per metre; at 0.1 m spacing a
  declared ramp contributes 2.5 cm and a step contributes all of itself. The worst remaining reading on
  the four seeds is 0.025 m and it is a lock.

## `World.surface()` had five hand-written bridges and one generator that forgot

The entry above this one established that the 355.98% cliff at 672,2678 is the gorge wall under a
canyon bridge, and that `geography.mjs`'s "a deck is a structure, not terrain" exemption could not fire
because `World.surface()` never says `bridge` there. It is not a canyon problem. `surface()` carried
**five separate hand-written bridge tests** - a medieval river, a chocolate river, the Grand canal, a
canal town's ditch and Bluewater Bay, each its own `z==='River'&&u>15&&u<33?'bridge':'road'` - and
every span-carrying generator that came later had to remember to add a sixth. `city/canyon.js`, which
throws a 30 m deck across every gorge in the desert, did not.

The fix is one question asked of the file that owns vertical layers, instead of a list that grows:
`World.spanOver(x,y)` asks `layers.js` whether an open span covers the point with at least `ATGRADE`
of clearance over the ground, and `surface()` upgrades a `road` - and only a `road` - to `bridge`.
`ATGRADE` is layers.js's own rule for when a deck is a second surface at all rather than the last
half-metre of road coming down to grade, and it shows: over the canyon crossing `surface()` now reads
`bridge` for the full 30 m of deck and `road` again on the rim where the clearance falls to 0.47 m.

Measured, `tools/geography.mjs`, seeds 413 and 4242: worst 2 m step **355.98% -> 55.79%** (the new
worst is a pre-existing 55.79% sustained climb at 864,66, Fernwood - identical on both trees, not
caused by this), p99.9 51.27% -> 41.49%, and the exemption's own meter went **1.40 km (0.8%) -> 3.22 km
(1.9%) against its 10% cap**. That 1.8 km is the rest of the world's decks finally being seen, and the
cap is the thing that will say if it ever stops being a bridge and starts being an excuse.

## A foundation under a collision box: the roundabout that photographed as masonry on the carriageway

`tools/groundworks.mjs` passed at 03:48 and failed an hour later with *"2 building(s) gain a floating
piece when their groundworks are drawn - col at -579,482"*. Two agents proved it was not their change
by reverting their own files. Neither looked at **when** the files changed, which is what finds this in
five minutes: the whole working tree is uncommitted, so `git diff` is every change made that day and
`ls -lt city/` orders them.

The culprit is `city/network.js` - the district-grain block planner. Reverting that one file to HEAD on
an rsync copy turns the check green; nothing else needs to move. It is not a bug in it. The new planner
changes which blocks are joined, `boulevard()` changes with it, `roads.js roundabout()` reads
`boulevard()`, and a roundabout appeared at chunk -12,10 (Pine forest) where HEAD has none, on ground
that falls 0.33 m across it.

What that exposed is a real and much older defect. A roundabout's island is two crossed `col` boxes,
9.6 x 5.4 m, and `col` is a **collision proxy**: `models.js` says so in as many words - *"a pier's
column, for collisions only: the pier draws it"* - so `prop()` draws nothing at all for it. Every other
member of that family (guard, pier, gantry, pylon, arch, span...) is in `civic.js NOWORKS`; `col` was
not. So `third.js streetDetail()` dressed it with a building's foundation: 23 boxes of masonry courses,
quoins and coping reaching **5.93 m from the junction's centre, past the island's own 5.72 m kerb
ring**, standing proud of the tarmac in the middle of a live junction, with no collision on any of it.

Two things came out of it:

- **A foundation dresses the gap under something that is DRAWN.** `col` is in `NOWORKS` now, and
  section 4b of `tools/groundworks.mjs` asserts the rule rather than the list: build `prop()` +
  `architecture()` for every type the sweep meets, and if a type draws nothing of its own it must come
  back with no groundworks. Taking `col` out again turns it red by name.
- **Section 5 said the wrong sentence.** "Gains a floating piece" sends the next person looking for a
  connectivity bug in `civic.js`; the item simply had no geometry for anything to be attached to.
  Section 5 now hands that case to 4b instead of blaming the foundation for it.

## A check whose argmax moves is a check that passes on luck

`tools/backcountry.mjs` asserted `truck.forward>4&&steep>.15` after launching a pickup up **the
steepest consecutive pair on the whole expedition route, whatever it was made of**. On seed 3 the
steepest was a gravel pair at k=49 reading 0.1862 and the runner-up was a rock hairpin at k=22 reading
0.1849 - **thirteen ten-thousandths apart**. The overhaul took that gravel pair to 0.1584, the argmax
moved onto the rock, and the check went red with nothing wrong.

Launched at the same rock pair on both trees, the same truck: **3.142 m/s pre-overhaul, 2.464 m/s now**
- so the 4 m/s bar was never met on rock on either tree, and the difference between the two is the tyre
model in `city/physics.js`, not the land. The check only ever passed because the argmax happened to
land on gravel. Across four seeds and two trees: gravel and dirt climb at 5.27-6.43 m/s, rock at
2.46-3.44, and the two bands never overlap.

So the segment is chosen by **surface and declared steepness** now, and the 4 m/s bar is kept exactly
where it was and pointed at the thing it was always really measuring - the graded track. Rock is a
scramble, not a track, and is asked a different question with its own number: that the truck is still
climbing it (1.5 m/s) rather than stalled on it. Both halves are mutation tested - gutting gravel and
dirt grip, and gutting rock grip, each turn the matching assertion red by name - and `TRACK` is tied to
the file's own `trial()` measurements, so if rock ever stops being the loosest surface in the game the
check says to re-decide rather than carrying on.

**And a trap for anybody writing a probe against that route**: three of its pairs are the same point
twice (the waypoints, k=26, 51 and 76), so `dL` is 0 and the grade comes out `0/0`. `if(grade>steep)`
quietly ignores a NaN. `Array.sort` with a NaN comparator does not - V8 returns an arbitrary order -
and that cost an hour of believing a probe whose argmax was on the wrong segment while the real check
disagreed with it.

## A check that measures the tarmac cannot see the pavement, and five checks changed answers when it moved

`tools/crossfall.mjs` was written because "a road is built level ACROSS its width, and nothing was
measuring that" - and it measured 4 m either side of the centre line, which is the carriageway and
nothing else. The pavement behind the kerb was on the batter at one-in-two and every check in the
repository was green over it, for the same reason and one layer further out. It now measures the
carriageway, the footway and the verge, and holds the footway to the carriageway beside it rather than
to a number of its own.

Two things about writing that assertion are worth copying:

- **The tail was the wrong statistic and said so loudly.** The footway's p99 is 2.1-2.2 times the
  carriageway's on the frozen pre-overhaul checkout, on the broken tree and on the fixed one alike -
  those samples are mountain and canyon streets where the land past the kerb really is a face. A bar on
  that ratio would have been red on a world nobody is complaining about. The median and the p90 separate
  cleanly (median +0.86 / +1.59 / +0.87 points; p90 +0.70 / +9.68 / +4.13) and both are red on the
  broken tree and green on `bf4cde1`. **Run a candidate assertion on the frozen pre-overhaul tree as
  well as on the two you care about** - if it is red there too, it is about something else.
- **The verge is measured and NOT asserted, and the output says so.** Benching the footway makes the
  batter behind it steeper by construction, so asserting on the verge would be asserting against the
  fix. Printing it with the reason is the honest form; a loose tripwire that cannot fire is not.

**And moving the fade moved five other checks, three of them by changing what they SAMPLE rather than
what they measure.** Worth knowing before you believe a before/after on any of them:

| check | what moved | was it real? |
|---|---|---|
| `flowline` | shoreline max 0.846 -> **1.360**, 3 banks falling into the water | REAL - the platform reached past the water's edge. Fixed; now 0.478 |
| `geography` | worst 2 m step 55.79% -> 139.95% at a different place | NOT the ground: the ground there is identical to the byte. Benching the pavement raised it near deck abutments, `layers.ATGRADE` stopped calling 1.8 km of it "bridge", those metres became `road`, longer runs got profiled and a cliff that had always been there was walked for the first time |
| `geography` | road walked 89.9 -> 99.5 km | the same thing, seen in the totals |
| `footslope` | GREEN -> RED, down/up ratio 1.128 -> 1.093 against a 1.10 bar | the TEN steepest spots in its sweep square moved: 8 of 10 are the same, and the 3 that changed are 12-18 m from a street - the batter, newly over its 18% threshold. Reported red, not tuned |
| `notflat` | 0.487 g -> 0.487 g | the platform fix alone is free on the ride; the 0.056 g came from the `grain` floor afterwards |

## Three numbers that were handed to me as settled and were not

All three were cheap to check - one height profile on both trees, which `AUDIT.md` already says
settles most questions in a minute - and all three pointed somewhere else:

| handed over as | measured |
|---|---|
| "the world's preferred axis was traced to `midRelief`; it is your item" | taking `midRelief` OUT makes the bias WORSE (ratio 2.8 -> 9.1). Taking the SHORE MASK out collapses it (2.8 -> 1.29). The axis is the bay's north-south columns |
| "the overhaul did not flatten that 339 m street, it un-flattened it" | over the whole 1000 m, true (7.1 -> 12.6 m). Over the 339 m the check actually walks, the pre-overhaul tree carries **6.96 m** and the tree as found carries **0.88** |
| "the 55.79% at 864,66 is identical on the pre-overhaul tree, so nobody's regression" | 9.14% there on `bf4cde1`, 55.80% now. It is the shared-saddle flatten, a seventh fixed-length fade that `join` was never applied to |

And one I handed myself: the first facet sweep put its worst points in `Bluewater Bay` at 0.503, which
looked like the fault. They are streets FORDING the bay channel - the ground under a crossing - and the
same family as "the 355% canyon cliff is the gorge wall under the canyon bridge" above. Filtering them
out, with the hand-authored regions, is what turned a number into a diagnosis.

## A fit decides a share, and it only decides it for the LIST it was fitted on

`world.js HOME` was fitted - carefully, and the file says so - so that the eight-entry `areas` list
keeps the share of the world a blind hash gave each district. It does: over the world's own population
that list comes out 10.1-15.0% a district against 12.5%. **The starting city does not use that list.**
`region.js layouts` hands the same scores five districts, and the same tolerances then give, over the
same world population, Sunset Strip **4.5%** of layout 0 and **4.8%** of layout 1 against the 20% a
blind pick gave it - with Old town at 50.7% and Downtown at 33.2%. Scored on the land round the origin
instead, layout 0 on seed 413 gives Sunset Strip **0.8%**.

Sunset Strip carries 57% of the city's shops, and the districts that replaced it are in the `rural`
list, which places none. Over a fixed window of 13 seeds x +-10 chunks: **2,347 shop items before the
overhaul, 1,131 after.** Half the shops in the starting city, from a table nobody had changed.

The lesson is one sentence and it generalises past this file: **a fit's tolerances do not contain a
share. The share falls out of their WIDTH against the SPREAD of the population AND against who else is
in the lottery - so a fit is a fit to one list and one population, and it transfers to neither.** If a
table is fitted, write down what it was fitted on, and check it again for every other caller.

The fix is not a second fit (there are four lists and every neighbourhood is a different population):
it is to BALANCE the scores against the land nearby, so that whatever list arrives comes out in the
shares a blind pick would have given it and the land decides only the arrangement. Written up in
GEOGRAPHY.md with the measurements.

### And the window of a thing like that must not straddle two populations

The starting region and the rest of the world are two populations with two lists. A balance window
centred on a block near the boundary reaches into the other one, and spends a district's share on
blocks its own list never decides: **Downtown came out at 4.2% of a starting city whose blind share is
15.8%**, because the lower ground just outside suited it better. Asking `region.js district()` which
side each sample is on - its own function, asked rather than copied - takes every district of every
layout to 0.81-1.17 x its blind share, from 0.15-2.24.

### `tools/bigscore.mjs` is not a measure of how many shops there are

The hand-over said bigscore failed at n=27 against a bar of 30 because of the missing shops. On this
tree it reads **42** - with the shops still missing. Measured: the open shops within the streamed
neighbourhood of the 33 starts are 572 before the overhaul, 555 with half the city's shops gone and 567
with them back. What n actually tracks is whether four of them happen to sit at the spacings `bigScore`
wants, and the start of every seed MOVES whenever the district map moves (`city/start.js` searches for
a chunk whose zone is a city). Across seven window sizes of the fix, all of which put 1,944-2,080 shop
items in the same fixed window, n ranged **20 to 38**.

So: it is a check on the errand code, and it is a lottery over start placements for anything else.
`tools/highstreet.mjs` is the check that counts the shops in a FIXED window and then asks, separately,
whether every district the starting city is made of is getting a fair share of it - two sections,
because a count alone would also go red if somebody stopped drawing shops, and the two faults want
different fixes. It reads no list of districts: it stands in for the picker and watches what region.js
hands it. Mutation tested four ways - balance off (red), balance off with the shop floor disabled so
section 2 has to speak for itself (red), `shops.js tenants()` returning immediately (red, section 1
only), control green.

And the OTHER half of `bigscore.mjs` was red on this tree the whole time, with a message about
nothing: its run-through drives one job through every ending on **seed 413 at 18:24**, which had a big
score in it when it was written. Since `city/start.js` began every run somewhere new, that seed at
that hour no longer wakes up within range of four shops, `bigScore` returns nothing, and the check
dies on `j.run` with a `TypeError`. It fails that way with and without the district change and passes
on `bf4cde1`. It now FINDS a seed and an hour with a job rather than naming one (seed 77 at 18:24 as
things stand, seed 42 at 13:00 on the unchanged world), and the one assertion that was pinned to seed
413's geometry - `detourLabel` matching the literal `245` - is read off the job's own rewards, which
is the same test on any seed. Mutation tested: a `bigScore` that never finds a job is red, and a
detour label showing the wrong reward is red (on seed 77 the right answer happens to be 245 as well,
so the literal would have passed that mutation).

### ...and two more checks whose off switch was the district map

Both are the trap this file already names twice ("a check that pins a PLACE stops testing when the
DISTRICTS move"), seen from the other side - the box did not move, the world under it did:

- **`tools/geography.mjs` samples "3 sites per district class" beyond its core**, so moving the
  districts re-draws the sample and the worst case it reports changes. It fails on this tree before
  and after the change, with DIFFERENT sites, and both of the sites the changed tree found were
  measured byte-identical on the unchanged one (the Volcano cliff, 165.14% at 1118,-1354 seed 413; the
  312 m level run at x=1776 seed 4242, 1.08 m of ground over the whole span). A worst case found out
  there is a worst case that was found - the file says so itself, and that is worth reading before
  filing one as a regression. A later run of the same sweep (the tree had moved under me again) found
  two different sites, and they settle the same way: the 314 m level run through the candy biome at
  x=960 seed 413 carries **0.65 m on both trees**, and the 71% step at 1152,574 is an airfield's own
  earthwork against a city road - **the hazard `GEOGRAPHY.md`'s "flat is allowed when it is a
  decision" section already names**, and over the 30 airfields nearest the start on seed 413 the worst
  2 m road step inside one is **132.96% on the unchanged tree and 99.03% on the changed one**. Nine
  airfields had said 7% and 46%, which is how a four-site sample talks. When a sweep's worst case
  moves, probe the OLD site on the new tree and the NEW site on the old one before calling it yours.
- **`tools/variety.mjs` judges a zone on whatever fell in its 41x41 box.** The box held 9 Airport
  chunks before the change and 16 after; the 16 were two bare desert strips - 3 kinds - while the same
  zone over the 30 nearest chunks of it holds 12, and `tools/apron.mjs` measures 11 beyond the runway
  lights. It now tops up the sample of a zone that is about to FAIL, by finding more chunks of it
  (`zone()` is pure and costs nothing). Only a failure needs the bigger sample: four kinds seen in ten
  chunks is four kinds whatever the rest holds. Floor and rule untouched, and mutation tested - with
  the Pine forest stripped to nothing but pines it reports "1 kinds over 144 chunks".

### Measure a district in BLOCKS, and over more than one seed

The same hand-over said the start had lost nearly all its airfields: 57 Airport chunks within +-18
chunks of the start on seed 413, against 9. True, and it is one sample of seven - a district is decided
on a 3x3 BLOCK, so +-18 chunks is **77 blocks** and 57 chunks is 6.3 of them, where one standard
deviation is three. Counted in blocks over the 673 the picker really decides within +-60 chunks, the
Dry lake family reads 16.0% before the overhaul, 14.1% after and 14.1% balanced - it never lost its
share. What moved is the 3-in-4 conversion from a Dry lake to an Airport, which measures 67-69% on all
three trees against the 75% the rule states. Over 13 seeds the family at +-18 is 5.25 / 4.28 / 4.33%.
Counting chunks counts the same decision nine times, and one seed is not a measurement.

## A check that asserted against a launch model somebody had deleted

`tools/gradient.mjs` section 3 had been red for days with

    a brow that throws a car off the ground above 6.0 m/s is being taken at 7.6

and two agents had independently worked out that it could not be made green by any tuning. It could
not. **The number it compared against was computed by arithmetic for a game that no longer exists.**

The check read `launch = 1/D`, where D is the fall in grade between one 4 m facet and the next. That
was the old `game.js terrain()` rule - the ground's rate of climb dropping by more than 1 m/s in a
frame. `city/physics.js` deleted that rule and says why in its own comment: it threw cars off flat
facet edges **4.3 times per kilometre** and drove them straight through genuine 150 m hill crests,
wrong in both directions at once. What launches a car now is `crestLift`: the ground curving away
faster than gravity can pull the wheels down, `v² / R` against `SEPARATE`, off a grade filtered over
`CHORD` metres of travel.

**The two models differ by a factor of six at the same brow.** Measured, not derived - the real car
driven over the real brow through the real `crestLift` at the step `game.js` calls it at:

| at the sharpest brow on seed 413 (53,-248, drop 0.167 per 4 m facet) | |
|---|---|
| the deleted `1/D` formula the check used | **5.97 m/s** |
| `√(SEPARATE·CHORD/D)`, the arithmetic version of the live rule | 25.39 m/s |
| **measured through `crestLift` itself** | **29.50 m/s** |
| what the traffic AI actually sends a car through at | **7.62 m/s** |

So the world was being failed for carrying 7.6 m/s over a brow that cannot launch anything below
29.5. **It passes the real question with a margin of 3.9x.** Note also that the closed-form version
under-reads the measured one by 16%: even the "correct" arithmetic is not the rule. There is no
arithmetic in that section any more - it raises the speed until the car leaves the ground and reports
the number - so the next retune of the launch rule carries the check with it without an edit.

Three things worth keeping:

- **Anti-vacuity first.** "Never exceed the launch speed" is satisfied by every number there is if
  nothing can launch the car. The section now asserts that a launch speed exists within the game's own
  top speed (53 m/s, read off `autos`) before it asserts anything about staying under it. Mutation
  tested by making `crestLift` return null: that assertion, and only that one, goes red. Same hole as
  `rhythm.mjs` asserting that the word `triangle` was a finite number.
- **Drive only the stretch that was measured.** The first version drove 40 m either side of the brow
  and at 34 m/s caught a take-off 37 m BACK - a different crest in the same street. It would have
  called the brow a jump on the strength of another hill. It drives a CHORD-settling run-up and then
  the lookahead window `roadGrade` actually read, and ignores anything outside it.
- **The assertion that survives the brow rule being deleted is not the obvious one.** Gut the cap in
  `motorists.js` and the car is sent through at 25.3, which is still under 29.5 - so "does it launch"
  stays green. What catches it is the comparison against the flattest street, which goes to 26.0 as
  well. A rule that caps everything and a rule that caps nothing look the same from one measurement.

**WHAT IT PASSES BY IS ITSELF A DEFECT, AND IT IS NOT FIXED.** `GRADE.crest` in `city/motorists.js`
was tuned against the dead `1/D` model, so the brow rule brakes traffic to its floor - 7.62 m/s - at
brows the live physics cannot launch a car over below 29.5. **Roughly four times too cautious, on the
2.8% of street points whose drop exceeds what the traffic code is calibrated to.** Recalibrating it
means `GRADE.crest/D` becoming something like `0.8·√(SEPARATE·CHORD/D)`, which at today's worst brow
is 20.3 m/s - above every cruise speed in the game, so the rule would correctly go dormant and become
the insurance its own comment says it is. That changes traffic speeds city-wide and has to be run
against the whole suite, so it was deliberately left alone rather than done half-measured.

### ...and the red it was hiding

Section 3 failing meant sections 4, 5 and 6 of that file had not run in days. Section 6 - a Fuelcarrier
braking to a red light at the bottom of a hill - went red the moment the run got that far: it swept
signalled junctions in chunks -6..6 and stopped at the first one it liked, and after the geography
overhaul the steepest descending approach among those three junctions is **-2.2%**, where the comment
in the file still records about 14%. A check pinned to a place stops testing when the world moves out
from under it. Widened to -14..14 it has 108 signalled junctions to pick from; it now takes the
steepest ordinary descent, excludes the cliff chunks the way section 1 does (one approach reads -55%),
and drives a **-12%** approach - where the tanker stops 19 cm short of the stop line. **A red standing
in front of a check hides every check behind it; when you clear one, expect the next.**

## A band of trim that had nowhere to say WHICH box it goes round

`tools/connected.mjs` reported `school is 4 separate pieces (models-venues.js)`. Three defects, one of
them a helper that could not express the right answer.

`ring(m,w,l,z,h,col,p)` lays a band of trim on the four sides of a box - a string course, a parapet
coping, a cornice. **It takes the box's width and length and not its centre, so it always draws at the
origin.** Every other call in the file rings the building itself, which is at the origin, so this was
invisible. The school's clock tower stands over the entrance at `ty = -fy+2.0`, five metres forward of
the middle - and its cornice was drawn round the middle of the building, **a stone band hovering four
metres above the main roof with nothing underneath it**, plainly visible in any overhead shot once you
know to look. `ring` takes `cx, cy` now, defaulting to the origin, so the fix is general: any model in
that file can cap a part that stands somewhere other than the middle.

That one misplacement caused two of the four pieces. The ring was one. The stepped spire and finial
were the second: the cornice was the only thing bridging the tower top to the spire base, and with it
drawn elsewhere the spire floated **34 cm** above the tower. Moving the ring back is not enough - a
cornice rings a perimeter and does not fill the middle, and the spire is inset well inside it. The
tower now has the one box that was actually missing, **the lead roof the spire stands on**, which is
what is really there under a spire.

The fourth piece was the two front steps, 27 cm clear of the plinth they climb. The plinth is drawn
`w+.55, l+.55` - which overhangs **.275 each side**, not .55 - and the steps were pinned at `-fy-.9`
using the full step-out as if it were the per-side figure. They are placed off the overhang now, which
is named once and used by both. `RENOVATION.md`'s barn hoist beam for the third time: **anything bolted
to a wall is placed off the thing that drew the wall, never off a number that was once right for it.**

Each of the three was mutation tested by reverting it alone: every one turns the check red on its own,
so none was masking another.

## Counting a mural against the wall somebody painted it on

`tools/modelsplit.mjs` said `house uses 12 colours against a ceiling of 10`. **The house uses nine.**

`city/models.js prop()` asks `city/curb.js streetProp()` first. For a kerb run, a verge bank, an
adboard or a pile of scraps that IS the item and it returns true - but for **any item carrying a
`tag`** it paints a small pixel-art mural on the blank side wall, eighteen boxes in three colours, and
returns FALSE, and the model then draws itself on top. The mural goes into the same chunk mesh, so the
check counted its three colours against the building underneath.

Measured by recording the draw calls in order and skipping the ones `streetProp` made:

| | measured | its own | the mural |
|---|---|---|---|
| house | 12 | **9** | 18 boxes, 3 colours |
| depot | 11 | **9** | 18 boxes, 3 colours |

**Both were inside Robert's five to ten all along, and both are the same three colours.** That matters
more than either number: the depot already carried a `// PALETTE depot 11` declaration written for
exactly this reason, so this was the second instance of a defect that would have needed a third
declaration, and a fourth. A declaration per model is a rule for one thing.

It is also the wrong question. `RENOVATION.md`'s ceiling asks whether ONE MODEL reads as one object. A
mural the street-dressing code paints on roughly a third of all tagged buildings is not part of the
model's design - its author can neither spend it nor save it, and **the same model measures three
colours lower on a plot where no mural landed**, so the number was never stable in the first place.
The only ways past the check were to write a declaration or to fold real detail out of the model to
make room for a mural, and the depot's comment records the second one happening: a brick scuff course
at lorry height, deleted to get under the line. *The check making the model worse.*

The two are counted apart now. `prop()` calls `streetProp` first, so the mural's draw calls are the
first ones recorded - run `streetProp` alone on the same item to learn how many there are, then skip
that many. The model's own palette is held to five to ten exactly as before, the depot's declaration
has been removed because there is nothing left to declare, and **the two together are held to a hard
stop of fourteen**, so splitting the bill cannot turn a wall into a riot of colour.

Mutation tested three ways: give the house two colours of its own and it reports **11 of its own**
against the ceiling; fold it to four and it reports the floor; make the mural technicolour and the
hard stop reports **18 on one wall, 9 of them the model's own**. The house itself was not touched -
`city/models-homes.js` is byte-identical to the tree it arrived in, and the before and after
screenshots are the same picture, which is the honest result when the model was never over budget.

## Three surfaces that were drawn and could not be used, and only two of them were the world

Three of the suite's ten reds were the same shape of complaint - *something is drawn that cannot be
traversed*. They came apart into two world defects and one measurement defect, and the one that looked
most like a regression was not one.

### 1. The Skyway's uphill lane: the clearance fix was right and stopped exactly where it was needed

`tools/skyway.mjs` said *a car in the left lane of -2,1/sky0 is not on it*. The obvious reading was
that this morning's clearance fix had regressed - it reported **lane burials 18 → 0** and the check
green, and something since had undone it. It had not. Taking the pre-fix `skyHeight` formula verbatim
and running it against **today's** terrain gives **15** buried lanes, worst 0.551 m; the fix as it
stands gives **2**, worst 0.090 m. The fix helped by every measure available. What it did not have was
margin: it is gated on `sstep(lift/ATGRADE)`, which takes the cross-width clearance to **zero** at the
ramp feet, so the whole fix switches off exactly where the burials were. The tip lanes over 64 seeds
line up at -0.090, -0.077, **+0.011**, +0.144, +0.223 - two seeds already under and the next one
clearing the ground by a centimetre. A distribution that tight does not survive an afternoon of other
people's terrain work, and it did not.

**So the honest verdict is neither "regression" nor "pre-existing".** The defect was live, it was in
the world, and the fix that was supposed to have closed it had closed it everywhere except the one
place the check happened to sample. It was also *under*-reported: the check reads each span at its
middle, where the first span's height is the average of a buried end and a lifted one, so most of the
burial at the ramp foot never reaches an assertion at all.

A deck that is at grade cannot lift itself clear of a cross slope - raising it there is a step up off
the street. The other surface has to move, and `city/layers.js` has said since it was written that
terrain owes a deck an embankment where its ramp meets grade. `city/hills.js` already gives the
avenue's bridge exactly that, in those words. The Skyway now has one too (`skyGround`, GEOGRAPHY.md).
Burials 2 → 0, parapet burials 5 → 0, tightest tip lane -0.090 m → **+0.157 m**, `tools/layers.mjs`
84 → 79 pierced deck samples.

**The lesson is about the gate, not about the Skyway.** `sstep(lift/ATGRADE)` was switching off two
different things at once: headroom for whatever is under the deck, which genuinely does not exist at
grade, and the carriageway being above the ground it is drawn on, which is never optional. Separating
them is what the bench is.

### 2. The level crossing: the check drove the car sideways

`tools/rail.mjs` said *a car crossing the railway at 22 m/s left the ground 7 times. The crossing hump
is too abrupt - lengthen CORR.ramp or lower CORR.cap*. Neither lever could have moved it by a
centimetre, and the proof is arithmetic: all seven launches were at the **first chunk of a run**, where
`taper = sstep(0, CORR.taper, y - L.y0)` is **zero** and the corridor moves no earth at all.

The car was being translated along x and never turned to face that way. `a` stayed at 0, which in
`physics.js axlePose` is heading **+y** - down the track - so `pose.grade` was the ground's gradient
*along the railway*, which at those three crossings is the shoreline of Bluewater Bay rising behind
the line at 20-30%. A quantity a car crossing the line never feels. `tools/notflat.mjs` uses the same
instrument correctly: it drives along y, with `a:0`.

Pointed where it is going - and turned round for the return run, or it reads the hill backwards and
launches on the way down - the same 66 crossings launch a car **0** times. Nothing in the world was
changed for this one. Mutation tested on a copy, control green first: `CORR.ramp` 32 → 4 gives **36**
launches, all of them 8-11 m from the track, on the hump; `CORR.cap` 2.2 → 9 gives 1, at 17.3 m.

`CORR` is exported now and the assertion says **how far from the line** each launch was, because the
levers it names are only the right ones inside `halfBed + ramp`. A message that sends the next reader
to the wrong knob costs them the session this one cost.

**And a measurement that did not go the way it looked:** `CORR.crown` .075 → .9 - a 0.9 m ridge of
ballast down the bed, plainly visible in the ground profile - does **not** launch a car, and should
not. It comes to 12.8 m/s² of crest acceleration against `physics.js SEPARATE` of 18. A mutation that
fails to go red is not automatically a hole in the check.

### 3. The stoop: a building that stands on four corners stands on none of them

`tools/doorway.mjs` said *walking from the street to a door there is a 0.67 m step up, and a walker can
take .6*. One building in 630, and it was real: Meridian Tower's threshold was 0.98 m **below** the
ground at its own door, so its stoop was a flight going down into a bank that climbed over it. The
cause is in GEOGRAPHY.md: the rule that stands a building on its highest **corner** cannot see a bench
that runs parallel to its front and crests between two corners. `city/civic.js lowRim` had learned this
for the low side and written down the mutation argument for it; the high side - which is where the
floor, the door, the threshold and the stoop all come from - had never been given it.

Worst step on the walk in: 0.67 m → **0.14 m** against a ceiling of 0.6. Mutation tested on a copy,
control green first: the pad back to four corners goes red on the walk; `city/third.js` working the
height out for itself goes red on the new section-6 assertion.

**Two things that were being watched and were not:**

- Section 6 was a **grep for the rule's wording** in `city/third.js` - `/hi-lo>\.15/`, `/hi=Math\.max/`,
  `/\bz=hi\b/`. Green on any rewording, red on a correct refactor: wrong both ways round. Now that both
  files call one function, it bans the second copy instead - third.js must import `standing`, must call
  it, and must contain no four-corner derivation of a building's height.
- `worstGap` and `worstFoot` were **tautologies**. `s.z1` IS `d.z` and `s.z0` IS the ground at the outer
  edge, both by construction in `stoopOf`, so both read 0.000 whatever anybody does to a stoop - which
  is in the log, twice, and nobody read it. They are measured through `layers.js spanAt` against the
  stoop ITEM the world built now. Honestly reported: the two mutations that exposes - `a0`/`a1` swapped,
  and the deck's centre moved to the door - were **already** caught by the walk assertion. What changes
  is the attribution: *"the worst stoop ends 6.88 m from the threshold it is meant to reach"* instead of
  *"a 0.83 m step up"*. A check that names the wrong cause is how all three of these cost a day.

### What to take from all three

**Two of the three were "a thing and the ground under it disagree" and the third was "a measurement and
the thing it names disagree", and they are the same mistake.** In each case something was sampled at
fewer points than it is wide: a 15 m deck at its centre line, a 22 m building at its corners, a car's
pitch along an axis it was not travelling. The repository has the general form of this written down
three times over - `lowRim`'s 1.2 m, `hills.js`'s *"a deck is level across its width and the ground it
lands on has to be too"*, and `layers.js`'s *"a structure's clearance has to be measured across the
structure"* - and each was applied only where it was first found.

**And the claim to check first is "it was green this morning".** It was, and so was the measurement.
The before/after that settles it is the OLD code against the NEW world, which takes one height profile
on both trees: the pre-fix `skyHeight` on today's terrain gives 15 burials, not the 0 its report ended
on. A fix that closed a defect with 1.1 cm of margin is reported identically to one that closed it with
a metre, and only one of them survives the afternoon.

## A sample that aliases with the street grid measures the kerb and calls it the district

`tools/cutfill.mjs` section 3 - "NO DISTRICT FLATTENED" - went red with *"the 480 m square of ground
at 480,480 had 16.62 m of relief and the earthworks left it 15.05 m"*, and it was handed over as a
likely regression from the platform widening that landed hours earlier. **It is not that**, and that
took one measurement to settle: an rsync copy with only `terrain.js`'s `platform`/`detailFrom` getters
put back to 6.6 / 14 reads **16.62 -> 15.05 m, identical to the hundredth**. It cannot be that, for a
structural reason worth knowing before anybody tests it again: section 3 measures `height()` with
`useGround(ON)` against `height()` with `useGround(null)`, which turns off **the corridor and nothing
else**. terrain.js's fade is in both arms and cancels.

What it is, is the check measuring the wrong thing, twice over:

- **The step was 16 m on a 48 m street grid.** Every offset it ever took was 0, 16 or 32 - which is 0
  or 16 m from a centre line. **48% of its samples were ON one, and 100% were inside the 20.2 m
  corridor**, so the "480 m square of ground... where the road corridor is a few per cent of the area"
  in its own comment was not true of its own sample. On a step coprime with 48 the same square reads
  **16.58 -> 15.33 m, which is 92.5% and passes the bar it was failing.**
- **A range is two points.** The square's highest point is a crest at the crossroads 720,480, and the
  corridor cuts it by 1.65 m - which is section 1 of the same file asserting that the deepest cut in
  the world must be over 1.5 m. Meanwhile the median point in the square moved **5 cm**, 12% of the
  samples moved more than 40 cm, and the ground **off the built platform kept 98.9-100% of its range
  in all six squares**. The neighbourhood was never ironed out; one crest on one road was cut, as
  asked.

So section 3 asserts on the relief **off `GRADE.platform`** now - the district the road runs through,
which is what its own sentence says - with the whole square's range, its p95-p5 and the 480 m line all
printed beside it, and a guard that fires if the off-platform sample ever thins out again. Mutation
tested with the other sections' assertions silenced so section 3 has to speak for itself: holding the
corridor's full earthwork out to `REACH` with a 480 m band-pass turns it **red by name** (29.97 ->
26.37 m at -192,-288) and widening `GRADE.platform` to 18.2 m turns the sample guard red (172
off-platform samples of 1936); control green. The old assertion is red on both too - this is not a
weaker check, it is the same check pointed at the ground instead of at the kerb.

**And the general lesson, which this repository keeps paying for one dimension at a time:** the author
moved from a LINE to a SQUARE precisely because the line lay along a road, and then sampled the square
on a lattice that lands on the roads. *Measure a neighbourhood as an area, never as a line* is only
true if the area's sample is not itself a picture of the street grid. Step by something coprime with
B, and count how many of your samples are where you think they are.

## A sweep that stops at its first failure hid 71 more, for the second time in one day

`tools/breakwater.mjs` asserts inside its 100-seed loop, so it reported **seed 19: the ridge road's
ground is -0.75 m off its height at 356,-659** and stopped. Rewritten to walk all 100 seeds without
asserting and print the worst per road - the same move AUDIT.md already records for the jetty, in this
file, from this morning - it reports **72 points over tolerance on 3 seeds**, and seed 19's is the
*mildest* of them:

| road | points | worst | where | over tolerance |
|---|---|---|---|---|
| main | 58,633 | -1.33 m | seed 83 | 10 |
| **ridge** | 15,828 | **-3.42 m** | seed 83 at -310,-689 | **42** |
| bypass | 3,736 | -1.82 m | seed 83 | 20 |
| gravel / jetty / lookout | 25,331 | 0.54 / 0.38 / 0.33 m | - | 0 |

The cause is written up in GEOGRAPHY.md ("the coast town's headland is a landform too"). After:
**0 points over tolerance on all 100 seeds**, worst anywhere 0.56 m at a junction where the tolerance
is 1.1, and `breakwater.mjs` itself passes with *"ground off a road's height by at most 0.59 m"*.
**The first thing to do with a check that stops at its first failure is to run it with the stopping
taken out** - and then do it again after you fix the first one, because the second fault had been
sitting behind the first for an unknown number of sessions.

## "Pre-existing" went 1 for 2 today, and the one that was true is still a fault

Both of the geography sites handed over as pre-existing were checked the way this file says to - one
height profile at the named coordinates, on the frozen `bf4cde1` checkout and on today's tree:

| handed over as | measured on bf4cde1 | measured now |
|---|---|---|
| the 314 m level run at 960,1480, "0.65 m on both trees" | **0.64 m** | 0.65 m - **TRUE** |
| the 71% step at 1152,574, "an airfield earthwork meeting a city road" | the zone there is **Downtown**, the ground is smooth and under 2 m, and there is no airfield within reach | 71.22% - **NOT pre-existing**: the district balance put an Airport next to a Lake where there had been Downtown |

The second one is the trap this file already names from the other side - *"when a sweep's worst case
moves, probe the OLD site on the new tree and the NEW site on the old one"*. The CLASS is pre-existing
(airfield edges have always been steep) and the SITE is not, and only the site tells you whether your
change made it. And the first one being true did not make it acceptable: it is still the worst level
run in the world, and GEOGRAPHY.md now carries the lever, the exchange rate and the reason it was left
red rather than bought.

## A fix that moves a cliff instead of removing it reports as a fix

Three attempts at the 71% airfield step, each of which went green on the number it was pointed at:

1. **Widen the still-water hold's height window with the depth of fill** (`region.js join`'s rule,
   applied in `holdWater`). The step at 1152,574 went 71% -> 24%. The argmax moved to **57.55% at
   576,422 on seed 4242 - a place that reads 23% on the tree it was applied to.** The hold pulls
   harder the deeper the fill, so lengthening its reach moves the cliff up the bank.
2. **Credit the airfield's basin to the hold's reference and stop there.** The step went to 8.9% and
   `tools/flowline.mjs` stayed green - but its printed shoreline maximum went **0.391 -> 0.989** (two
   new 99% banks where an airfield meets a watercourse) and the still water a river arrives at went
   **0.336 -> 5.338 m off the datum against its own 6 m tripwire.** Both are printed-not-asserted
   numbers, so nothing would have gone red.
3. **Gate the whole of `town()` by the shore mask.** Step 15%, flowline clean - and the airfield's
   *pavement* steepest gradient went 2.14% -> **4.32%** with the worst runway falling 10.6 m kerb to
   kerb instead of 5.2. A runway on rolling ground is a crash, and `flatbydecision.mjs` passed anyway.

What each of them had in common is that the check being watched went green. **Read the printed numbers
of the neighbouring checks, not only their exit codes** - two of these three were caught by lines that
no assertion guards, and the third by a number the check itself calls information.

## The brow rule was four times too cautious, and the arithmetic that said so was wrong twice over

`GRADE.crest` in `city/motorists.js` capped traffic at `0.85/D`, where D is the fall in grade between
one 4 m facet and the next. That was tuned to `game.js terrain()`, a launch rule `city/physics.js`
deleted (it threw cars off flat facet edges 4.3 times per kilometre and drove them through genuine
150 m hill crests). The live rule is `crestLift`. The previous entry measured the gap at the sharpest
ordinary brow on seed 413 and left the retune to somebody who could run the whole suite. This is that
retune: **`crest` is now 0.7 and the cap is `crest*sqrt(SEPARATE*GRADE.step/D)`**, with `SEPARATE`
imported from `physics.js` rather than copied, so the next retune of the launch rule carries this one.

**What it was doing.** On seed 413, 311 of 3803 street points carry a brow and **80 of them were asking
for under 8 m/s**; the sharpest ordinary brow was taken at 7.01 where the live physics cannot launch a
car below 29.50. The same shape on two more seeds: 25 of 2782 points on seed 7, 68 of 2719 on 31337.
Now: **none, on any of the three**. Mean requested speed at a brow point 10.15 -> 11.50 (seed 413),
10.72 -> 11.49 (7), 10.00 -> 11.34 (31337), against 12.74 on flat street - the rule is dormant on
ordinary road and what remains is the climb and descent terms, which is what should shape a hill.

### ONE BROW IS NOT A CALIBRATION, and the closed form is wrong in BOTH directions

The previous entry measured one brow, found the closed form `sqrt(SEPARATE*CHORD/D)` under-reading the
real `crestLift` by 16%, and recommended `0.8*sqrt(SEPARATE*CHORD/D)` with a factor "for safety".
Measured properly - the real car driven over the real ground through the real `crestLift`, at **639
brows over five seeds** (413, 1, 7, 2024, 31337) - the ratio of the measured launch speed to the closed
form runs from **0.834 to 1.97**. It does not under-read; it scatters, and **at shallow brows it
over-reads by up to 20%**. The sign of a correction measured at one place says nothing about its sign
anywhere else.

Two things come out of that, and the first is arithmetic nobody had checked:

- **The length in the closed form was wrong.** `drop` is a fall in grade per `GRADE.step` (4 m) of
  road, so the radius it implies is `step/D` and the launch speed `sqrt(SEPARATE*step/D)`. Writing
  `CHORD` (6 m) there inflates it by `sqrt(1.5)` = **1.22x**. The recommended `0.8*sqrt(SEPARATE*
  CHORD/D)` is therefore `0.98*sqrt(SEPARATE*step/D)` - **above the 0.834 worst case, i.e. not a
  safety factor at all**. A police cruiser in a pursuit asks for 37 m/s and gets this rule; at a
  shallow brow on a steep descent that launches a car at 31.5, 0.98 would have flown it.
- **The scatter is aliasing, and it is a floor on how good this can get.** `roadGrade` samples the
  ground on the 4 m facet grid; `crestLift` reads the grade across a 2.8 m wheelbase. Between two
  samples the ground can curve harder than the samples admit - at the worst of the 639, **1.44x
  harder**. No factor can fix that; it can only be covered.

**So the factor is 0.7, which is 0.84 x the measured worst case 0.834.** In the quantity that decides a
launch (`v^2` x curvature) that is 2.04x, against the 1.44x the worst real brow showed: the ground would
have to alias half again as badly as anything in five seeds before a car left the ground at the speed
this asks for. Written in the source next to the number, with the seeds, so the next person can redo it.

### It still fires, and that half needed its own check

A rule that caps nothing passes every "traffic never launches" assertion there is. Seed 413 has road
that throws a car at **ordinary cruising speed** - D 0.761 at 341,-520 launches at 13.50 m/s, D 0.713
at 5,600 at 12.25, D 0.533 at -8,-437 at 14.25 - and there a sports car that wants 26 is held to
**7.6-8.1** and stays down. The rule bit at all 24 of the sharpest ordinary roads on the seed.

`tools/gradient.mjs` grew two sections for this (the instrument moved out to module scope so three
sections share one honest launch measurement):

- **3b: every pure brow, not one.** 71 street points on seed 413 where the grade falls sharply but the
  mean over the lookahead stays inside 1.5%, so neither the climb nor the descent term can reach the
  answer and what a car is asked for IS the brow rule's own number. The lowest is now 14.51 m/s; on the
  old tuning it was 7.43. Asserted against a literal (12), not against `GRADE`, for the same reason
  section 2's floor literal is one.
- **3b-ii: at the top speed in the game, at every brow in the city.** 595 brows on ordinary road within
  +-8 chunks, each driven at whatever the AI settles on for a car wanting 53 m/s - one drive each, so
  it is cheap. This is the assertion an over-tuned `crest` fails.
- **3c: the most launchable road the world has**, found by measuring rather than by arithmetic, with
  the rule required to be awake there.

**A NEW ASSERTION BEHIND AN OLD ONE IS NOT MUTATION TESTED UNTIL THE OLD ONE IS OUT OF THE WAY.**
Raising `crest` to 1.2 and to 2.0 both went red - on the *pre-existing* `onLevel>fast+8` in section 3,
which notices that the rule has stopped capping anything. The new assertions never ran. With that one
neutered on the copy, 3b-ii caught both decisively (a car thrown off the ground **18.2 m into a 20 m
window**, not by half a point), and with every safety assertion neutered, 3c caught the rule being
deleted on its own. Mutations run: the old `0.85/D` back (3b red, 6.50 m/s at an ordinary brow), the
rule deleted, `crest` 1.2, `crest` 2.0, the sqrt gutted to a constant, `crestFrom` raised above
anything the world builds, and `crestLift` made to never fire - all red, each by the assertion meant
for it. Control green on the copy first.

### The in-game average over "every brow" hides the thing you changed

Sampled in the running game (seed 413, 40 s, the queue behind the parked player excluded), the mean
speed of traffic standing on *any* brow went **7.20 -> 6.87** - backwards, and pure noise between two
runs with different spawns. The old rule only reached the floor where D is above about 0.11, and most
brows are shallower than that, so three quarters of that population was never capped by either build.
On the population the rule actually bit - **D above 0.11** - it is **6.91 -> 8.87 m/s, and the share
crawling under 8 m/s fell from 74% to 41%**. Average over the set a change can reach, not over the set
that shares its name. (Same family as "a maximum taken over a set that changes as you move".)

### What is NOT fixed, deliberately

At a precipice - seed 413 has road at 332,379 reading a 222% mean grade and 8.83 of drop per facet -
`crestLift` throws a car at **7.00 m/s, its own lower cutoff**, and the brow rule's floor asks for 7.62,
so a car driving off that slope does leave the ground. The floor wins there on purpose: "nothing ever
asks for a crawl" is the promise this rule may not break, and the alternative is a queue that never
clears. Those are the chunks `gradient.mjs` sections 1 and 6 already exclude as a fault in the height
field rather than a hill, and 3c excludes them for the same reason and says so in full. A car flying
off a 222% slope is the physics being right.

## A control can be perfect and unreachable, and no grep will ever tell you

Robert, on his iPhone: *"The in/out button doesn't seem to work on mobile while in a boat"*. It did not
work in anything - car, boat, bike, on foot - and nothing was wrong with the button, its handler, or
boats. `#touch` is `position:absolute` with **no z-index**, so it is not a stacking context; `#tsteer`
inside it carries `z-index:1`. That puts the two invisible steering halves in a layer **above** their
positioned siblings, the button row, which paint at `z-index:auto`. `pointer-events:auto` on the halves
meant the right-hand one swallowed every tap aimed at In/Out. Measured at 390x844:
`document.elementFromPoint(287,731)`, the dead centre of the button, returned `div.half[data-side=r]`.

`tools/touch.mjs` passed the whole time, and it was right to: **it is a grep of `city/main.js`, and a
grep cannot see a z-index collision.** Nor can anything that reasons about the CSS by reading it - the
answer depends on layout, on the viewport, on which `em` resolves against which font-size, and on paint
order. There is one instrument that answers it, and it is to ask the browser:

> **Put the real page at a real phone's size, find the control, and ask `document.elementFromPoint()`
> what is at the middle of it.** That is the question a thumb asks, and it is the only one that matters.

`tools/thumbreach.mjs` does exactly that, at 390x844 and 360x640, driving and on foot, over every
control it finds by census rather than by a hard-coded list. Three things it had to get right:

- **Become a phone BEFORE the first navigation.** `isTouch` in `city/main.js` is computed once as the
  module loads. `Emulation.setDeviceMetricsOverride{mobile:true}` + `Emulation.setTouchEmulationEnabled`
  on `about:blank`, *then* navigate, and `(pointer:coarse) and (hover:none)` is true, the game sets
  `body.touch` itself, and the check exercises the real code path instead of classes it set by hand.
  Emulate after the load and the page has already answered "laptop" - you would be measuring a layout
  no phone ever sees, and it would pass.
- **A button standing on its own patch of a steering half is the fix working, not a hole in it.** The
  first version sampled each half's face and failed on any point that was not the half; it went red on
  the In/Out button covering 2 of 35 points, which is the entire point of the change. What it must
  fail on is a point covered by something that is *not* a HUD control, and on losing more than a fifth
  of the face.
- **`b.eval` could wait for ever** - fixed on 2026-12-25, every DevTools call in cdp.mjs now rejects
  at its ceiling and `tools/cdpguard.mjs` holds that shut; the watchdog rule below is unchanged,
  because a guard bounds a call and not a check. It is a `Runtime.evaluate` with `awaitPromise`, and
  before the guard, at load 42 with a dozen other agents' browsers up, Chrome came up, used 1.09 s of
  CPU in fifteen minutes and never ran the page - the check sat asleep on a reply never coming.
  The suite runs its checks under `xargs` with no timeout of its own, so one wedged browser holds the
  whole four-minute suite open indefinitely. Any check that drives a browser needs a watchdog that
  exits non-zero saying **"could not run, nothing was asserted"**; that sentence is not the same as a
  failure and must not read like one.

And one for the swarm: **a control run that fails tells you about the copy, not about your mutation.**
The first mutation run here came back `window.SC never appeared in 40 s` for the control *and* the
mutant - identical output, and nothing to tell them apart. It was not the tree and not the mutation:
the machine was at load 40 and 40 s was not enough for the page to boot. A boot budget sized on a quiet
machine turns into a phantom failure on a busy one.

## Robert asked for the roadside breakdowns to go, and the thing he quoted is said by two features

Robert, December, after I guessed wrong once already: *"No I was talking about the ones where it's
people broken down on the road and it says bring a working car"* - *"those are really boring."*

**What went.** The random roadside breakdowns: `incidentStep()` in `city/neighborhood.js` dropped a
parked traffic car with its hazards on into the kerb lane about 103 m ahead of you, every two seconds
of eligible driving, in three flavours - Road works ($15), Crash response ($25) and Stranded courier
(a `parcel` job to West Motors, $65). With it went `assist()`, `clear()`, `incidentArt()`, the names
table, the `parcel` job kind, the amber diamond on the minimap (`scene.js`), the per-frame art call
(`streets.js`), and `g.life.incident`, `g.life.next` and `g.life.serial`. `counter()`,
`localCounter()` and `blockLife()` stay: a pump, a firehall, a body shop or a garage is a service you
can use, and was never a breakdown.

**What did NOT go, and the judgement call.** The fixed city stop `['rescue','Roadside SOS','Help the
driver']` in `living.js` is still there. It is one of SIX named businesses that the whole West End is
built around, and the six are load-bearing in a way that is not obvious from the table:

| what depends on there being six | where |
|---|---|
| one service lot per block, `i` = -3 to -8 | `districtLot()` indexes `directory(seed)[-3-i]` - a fifth entry leaves the sixth lot with `undefined` |
| the elevated railway's piers | `add('railPier',24,37)` happens once per `j=0` lot, and `world.js` sets each pier's height to the viaduct's |
| the chunk's cache key | `key:'west'+(block.site?.kind??block.theme)` - a lot with neither reuses another lot's ground texture |
| `b.site` as "this block is a forecourt, not a street" | `curb.js` (kerbs and parked cars), `shops.js`, `civic.js`, `earth.js`, `rhythm.js`. A west block with no `site` and no `neighborhood` is a shape the generator has never produced, and `curbside()` would lay kerbs and parked cars on a block that has no roads |
| the guide's cycle, and the career contracts' endpoints | `browse()` steps `%7`; `careers.js` picks `sites[n]`, `sites[(n+3+rank%2)%6]` and `sites[(n+1)%6]` |

So removing that stop is a change to the CITY, not to an activity, and it needs its own decision.
What was removed here is the thing that happens to you on the road while you are driving somewhere
else - which is what "on the road" names, and what makes it boring: a low-value interruption placed
in your own lane, that you then crash into, after which the prompt reads "Bring a working car".

**The message is a guard, not an activity, and it is still right.** `living.js`
`if(a.p?.cls!=='car'||a.hp<=0)return tell(g,'Bring a working car')` sits in `useStop` in front of
EVERY city stop. It fired for the breakdowns because `nearby()` returned the incident first and the
assist came one line below it. On foot at Pit Stop or Jet Fuel it is the only sensible answer, so it
stays - `tools/neighborhood.mjs` section 4 now pins that wording, so nobody deletes it as a leftover.

**A removal check must assert on the WORLD, not on the function's name.** `tools/neighborhood.mjs`
section 3 drives twelve headings on each of 32 seeds and asserts three things: `g.life.incident` is
never set, no parked traffic car appears beside the player, and the HUD never offers "Assist crew" /
"Help driver" / "Take parcel". Mutation tested on a copy, control green first: putting all four files
back as they were goes red on the first (seed 1), and putting them back but renaming
`l.incident` to `l.sideshow` - the same breakdown under another name, which an assertion on
`g.life.incident` alone would miss - goes red on the second. Breaking the wreck guard in `counter()`,
breaking `localCounter`'s radius and rewording the guard go red on sections 1, 2 and 4 respectively.


## The live world's ramps are not where `generate()` puts them

Writing the screenshot script for the stunt cinematic, I asked `generate(413,i,j)` offline for a ramp
to drive at, got `(56, -104)`, teleported there and drove through it at 34 m/s. Nothing happened. The
LIVE world, asked `g.world.near(p.x, p.y, 120)` in the page, has no ramp anywhere near that point -
its nearest are `(50.7, -216)`, `(98.3, -72.5)`, `(118.8, -136.4)`. `city/alignment.js project()`
bends what is laid along a road, and the bend moves an item tens of metres, not the 20 cm that the
`eventArt()` entry above is about.

This is the same family as "a position worked out on the chunk grid is not a position on the road",
and the failure mode is the usual one: **the car drives through empty tarmac and the picture comes
back looking fine.** It cost half an hour and two photo sets of a car that never jumped.

- A CHECK driving raw `generate()` items is self-consistent and fine - `tools/ramps.mjs` and
  `tools/stuntcam.mjs` both do it, because they drive the physics against the same coordinates they
  read.
- Anything that has to meet the item IN THE GAME - a screenshot, a probe, a `--js` - must ask
  `g.world.near()` in the page and use what it answers.

### And a screenshot stops the clock, so the run you photograph is not the run you time

`b.shot()` is a round trip of a few hundred milliseconds and the page's `requestAnimationFrame` does
not run while it is in flight. Photographing a 2.6 s cinematic produced a page-side measurement of
**8.17 s and then 13.44 s for the identical feature**, with nine-second gaps between consecutive rAF
samples. Both numbers are measurements of the camera, not of the game.

Time it in one run with no pictures (2.63 s, repeatable), photograph it in another, and say in the
report that they were two runs. A single run that does both is a number nobody should quote.

## Three ways a mutation test can be green about nothing

All three turned up in one afternoon on `tools/stuntcam.mjs`, and each one is general:

| the mutation | why the check stayed green | the fix |
|---|---|---|
| removed the per-flight lock from `stuntArm()` | **the same rule was enforced a second time** in `stuntTick()`, so breaking one copy changed no behaviour | delete the second copy. A rule enforced twice is a rule nothing can test, and the redundancy is not safety - it is a blindfold |
| set `ORBIT_MAX` to 9 rad | the assertion READ `STUNT.ORBIT_MAX` and compared the camera against it, so moving the constant moved the test with it | keep the relative assertion AND add an absolute one with a reason attached ("past 45 degrees the car's own body hides the landing") |
| commented out `stuntTick(this,h)` in game.js | the check grepped for the bare string, and `//stuntTick(this,h)` contains it | anchor the pattern to the start of a line: `/^\s*stuntTick\(this,h\)/m` |

The middle one is the subtle one and it applies to every check in this repository that imports a
constant from the module it is checking. **A check that reads its own threshold can only catch the
code moving away from the threshold, never the threshold moving away from the game.**

## Mirroring the camera's protections in a check invents faults that are not there

To assert "the stunt camera never ends up inside a building", the first version of `tools/stuntcam.mjs`
re-implemented `third.js chase()`'s occlusion sweep, hillside lift and floor clamp so it could measure
the FINAL eye. It reported the camera **12.4 m inside its own car** and **216 of 2,172 placements
inside buildings**. Neither was real: the mirror stepped the sweep at 1 m where the game steps at 0.5,
and its box test carried a margin the game's does not, so the two disagreed about where the sweep
stopped.

This is `tools/lanes.mjs` again - a second copy of a geometry, reporting a fault that names a real
feature, so nobody doubts it. The rule that comes out of it:

**A check measures the thing its module is responsible for, and asserts by POSITION IN THE FILE that
the protections still run after it.** `tools/stuntcam.mjs` measures the raw cinematic eye - further
out than the plain one, above the ground unaided on 100% of a real flight, inside a building on 0.76%
of samples against the plain camera's 0.28% - and separately asserts that `cineEye()` is followed by
the hillside lift and then by the floor clamp, by `indexOf` ordering. No second copy of anything.

### ...and two runs that stop on different conditions are not a before/after

The same file's fairness test drove one jump with the cinematic and one without, and reported the two
cars **48.36 m apart** - which reads exactly like slow motion changing the physics. It is not: the run
with a cinematic broke out of its loop when the cinematic ended, and the run without it kept going for
another second and a half. Both runs now take a `hold` flag and run the same number of ticks. With
that, they land within 1e-6 m and the same heading to 1e-9 rad.

## A local maximum is not a spacing rule, and on smooth ground it is barely a rule at all

`city/stunts.js` has to put jumps a sensible distance apart without any chunk being able to see what
its neighbours chose. The obvious answer - keep a site only if no better site stands within APART
metres of it, over the 3x3 chunks around it, which is a pure function of the site and so needs no
talking - reads exactly like "nothing closer than APART" and is something else entirely.

**It leaves one jump per correlation length of the LAND, not one per APART.** The score is a smooth
function of the height field, and a smooth field has one local maximum per hill, however small you
make the radius. Measured on seed 413: 17 viable sites per chunk went to **0.32 kept per chunk** -
about 145 per km2 against a target of three to four hundred - and three separate attempts to fix it by
raising the appetite and shrinking the radius each moved the number by under 2%, because neither lever
was the one holding it.

What works is a question with a known answer: divide the world into cells and keep **at most one jump
per cell**, the best the land offers inside it, then let a cell's jump give way to a better one within
APART in the eight cells around it. One per cell is one per cell whatever shape the land is.

The general form, which is worth more than the instance: **a rule whose output you cannot predict from
its parameters is not a parameter.** "No two closer than 20 m" sounds like it sets a density and does
not; "one per 24 m cell" sets one exactly.

## A placement rule that re-asks a question the world already answers refuses half the world

The same file would not put a ramp anywhere a solid prop stood inside its footprint. `world.js
clearRamps()` has DELETED anything solid that fits inside a ramp since the ramp was squared off, so
every one of those sites was fine and the test was refusing them for a pine it was about to remove:
**675 candidate sites became 346, and most of what went was one tree.** The real test is narrower -
what will NOT fit and so will not be cleared, a parked car (which clearRamps leaves, because it does
not block), and anything structural.

And the matching mistake on the run-up: it refused a flight that passed anything in `b.items` at all,
including trees. What actually stops a car in this game is `world.clear()`'s own test - block, and
stone or metal - because wood, leaves and plastic are a pine, a fence, a barrel or a cone, every one
of which `city/destruction.js` knocks flat. **357 of 970 candidate flights were being vetoed by
scenery a car drives through.**

Before adding a guard to a placement rule, find out what the chain already does after it.

## Terrain has no collision, so "it landed on a steep bank" is not a crash

`tools/stuntspots.mjs` scored a jump as failed when the ground at the landing rose faster than 45%,
on the reasoning that flying into a bank at 20 m/s is a crash. **It is not a crash in this game at
all.** `ground()` is a surface and nothing in `physics.js` collides with it: the car lands on whatever
gradient is there, scrubs a little speed through `settle`, and drives on. The test marked down **50 of
384 good jumps** and sent the placement rule chasing a fault that did not exist.

What a steep landing can really do is STOP the car - leave it on a slope it cannot climb out of, or on
its roof - so the check keeps driving for one second after the wheels touch, on the throttle, and asks
whether the car is still moving. That is measured instead of assumed, and it caught three real ones
(1.0, 1.1 and 2.4 m/s) that the gradient test had passed.

**One second, not two.** At two the car covers forty more metres and starts finding water and
shopfronts that have nothing to do with the ramp it took - eight good jumps lost to the driver's own
subsequent decisions. A check that follows the consequences far enough will always find one.

### ...and a big drop is a GOOD jump, which the same check had backwards

It also failed any landing more than 14 m below the lip. A car in this game is not hurt by a fall -
`move()` scrubs speed and compresses the springs, and `game.js` pays Big air for exactly that - so the
bar belongs where a landing stops being a landing, which is a cliff face rather than ground you can
drive away from. At 16 m the spectacular ones count and the 93 m dive into a canyon still does not.

## A jump is a ground-to-air-to-ground ARC, and looking for one moment of it finds nothing on a hill

The same check looked for the first frame where the car was both off the ground AND still rising. On
a hillside that frame never arrives. `a.z` is height over the LOCAL ground and `game.js terrain()`
takes the change in ground height out of it while the car is airborne, so a car thrown off a
mountainside is already falling by the time it is a metre up. **Six jumps that reached 4 to 22 m of
air came back as "never left a lip"** - and because the loop was waiting for a launch that never
registered, it ran its full 600 steps and let the car accelerate to 43 m/s down the hill, which is a
second wrong number from the same cause.

Watch for the TRANSITION, both ways, and take the first flight whose peak clears a hop.

## A prop that MARKS a feature is still a prop

Stunt ramps are not blocking (`ramp` has no material), so adding several hundred of them could not
block a route. The tyre wall, the traffic cone and the flagpole that make one visible all are, and one
cone standing near the lit alley's centre line turned `tools/metro.mjs` red - a check about walking
through an alley, failing because of a stunt jump two streets of code away. The heading further up
this file already says it: a prop that blocks the centre line is a wall across every way the game lays
on it. It applies to the decoration as much as to the thing being decorated, and the decoration is the
part nobody counts.

## A custom property's `em` belongs to whoever USES it, not to whoever declared it

A custom property is substituted as TEXT. `--radar:10.15em` declared on `.radarWrap` and read back in
`.radarWrap span{max-width:calc(var(--radar) + 2*var(--edge) - 2px)}` does not mean "the wrap's width":
the `em` resolves against the **span**, whose `font-size` is `.874em`, so on a 390 px phone (where
`#game` is 10 px and `--radar` is 8.4em) the clamp came out **99 px instead of the 112 px the wrap
actually is** - a third short. The region label was then cut off by an ellipsis inside its own pill,
which is a different bug with the same symptom as the one being fixed.

Either keep the property in px, or express the bound in units that belong to the element you are
bounding: `max-width:calc(100% + ...)` resolves against the containing block, which IS the wrap, and
`50vw` resolves against the screen. `tools/crewhud.mjs` caught this on its first real run, by
measuring `scrollWidth` against `clientWidth`, and arithmetic done by hand on the same CSS had said it
would fit.

## `cdp.mjs`'s `b.eval` can wait for ever, and a polling loop cannot poll while it does

`b.eval` is a `Runtime.evaluate` with `awaitPromise`. A renderer that wedges never resolves it **and
never rejects it**, so the pattern every browser check in `tools/` uses -
`for(let i=0;i<480;i++){if(await b.eval('!!window.SC').catch(()=>false))break;await sleep(250)}` - is
not a 120-second poll. It is stuck on iteration one, for ever. The first run of `tools/crewhud.mjs` on
a machine at load 48 spent its entire nine-minute watchdog asleep inside that one call, and reported
"could not run" with nothing measured.

Give every evaluate its own guard, so a wedged call becomes a **rejection the loop can retry**:

    const ev=async(expr,ms=60000)=>{let t
     const guard=new Promise((_,rej)=>{t=setTimeout(()=>rej(new Error('did not answer in '+ms+'ms')),ms)})
     try{return await Promise.race([b.eval(expr),guard])}finally{clearTimeout(t)}}

A browser that is merely slow then recovers in seconds and only a browser that is truly gone reaches
the watchdog. And once each call can reject, **bound the polling loops by the clock, not by a count of
tries** - 480 tries that each cost up to 10 s is an hour, which reaches the watchdog's vague message
instead of the exact one the loop was written to print.

### Done, 2026-12-25 - and four things the fix itself taught

The guard above was deliberately not landed on 2026-12-24 because several agents were using
`cdp.mjs` at that moment. It is in now, with `tools/cdpguard.mjs` holding it shut and the measured
ceilings written up in [`MACHINE.md`](MACHINE.md) § "The library-level timeout, done". What is worth
keeping here is what writing it taught, none of which was obvious from the diagnosis:

**1. Guard `send`, not `eval` - the sketch above guards the wrong thing.** `b.eval` is one of five
callers of the one funnel every DevTools reply comes back through. `crewhud.mjs` had exactly the
`Promise.race` above and it was still exposed, because `Page.navigate`,
`Emulation.setDeviceMetricsOverride`, `Page.captureScreenshot` and `Runtime.enable` do not go through
`eval` - and that check makes all four calls. A guard one level too high looks complete and is not.

**2. A dead socket is a second way to wait for ever, and it leaves no trace at all.** Every id in
`waiting` when the connection goes is a promise nobody will ever settle. A timeout at least burns a
core where `ps` can see it; this just stops, silently, with no error anywhere. Rejecting the pending
map on close, error and `chrome exited` is half the fix and none of the diagnosis mentioned it.

**3. The ceiling is set by what a check asks the PAGE to wait for, not by a round trip.** Measured
worst-of-sample at load 7.7-22.1: a trivial eval **115 ms**, a screenshot 1.5 s, `world.stream(r=7)`
into virgin ground 591 ms. Those numbers suggest a ceiling of a few seconds - and a few seconds would
have killed `busted.mjs`, whose arrest test runs **six hundred animation frames inside one evaluate**
at 10.2 s, and `perf.mjs`, whose frame probe is as long as `--seconds` says. **Grep for what the
longest single evaluate actually does before choosing a number**, or this repo kills two more honest
checks the way the 600 s watchdog did.

**4. The mutation that matters is the one that makes the timeout indistinguishable, not the one that
deletes it.** Deleting the guard makes the demonstration hang, which is obvious. Setting
`cdpNoAnswer=false` - the guard still fires, still rejects, still in a stated time - makes
`until()` report a **wedged renderer** as *"chrome answered 3 times, so the page WAS observed and this
is a measurement of it."* Every word of that is false and all of it reads like a verdict on the game.
That is the failure mode this whole area is about, and only the second mutation finds it. A check on
a timeout must assert what the rejection SAYS, not merely that it happened.

## A check that watches one function cannot see a fault in how it is called

Robert reported headlights showing through walls three times. The first two were occlusion, and the
fix each time was occlusion. `tools/lightwall.mjs` was written to hold it shut and it did hold shut
the thing it watched: nine assertions, every one of them `blocked()` in `city/occlude.js` on its own,
against a hand-written blocker list, at a fixed camera 40 m from the light. **Every one of them
passes on the build in Robert's third screenshot**, and `blocked()` was not wrong either time.

Both faults were one level up, in `third.js lights()`, in how the right function was used:

- the glow's alpha was `a*k`, no distance term, while the scene it was painted over had washed out
  to flat fog colour by 103 m. The ray test cannot see that.
- blockers were gathered within 90 m of the player while glows were drawn out to ~200 m. The ray
  test cannot see that either: it is handed a list and asked about that list, and it answered
  correctly about a list that was missing the building.

**When a check keeps passing while the complaint keeps coming back, the thing it is watching is not
the thing that is wrong.** Ask what the check would have to see to catch what the user saw, and if
the answer is "the caller", test the caller - behaviourally where you can, and by reading the source
where you cannot, with an assertion that says what to put back rather than only that it failed.
`lightwall.mjs` now does both: the fade and the gather radius are real functions exported from
`occlude.js` and tested against the real `FOG_NEAR`/`FOG_FAR` read out of `third.js` (never copied),
and five source-shape assertions check that `lights()` actually uses them.

Mutation tested six ways on a copy, control green first and green again after: the fade thrown away
(red), the 90 m radius put back (red), `smoothstep` replaced by a straight ramp (red), `blockerReach`
returning the old 120/90 (red), the fade floored so it never reaches zero (red), and the whole check
run against `git archive HEAD` - the build Robert photographed - with only the new `occlude.js` in
place (red: "third.js does not import fogFade").

### Timing assertions go red by luck on this machine; count the work instead

The first version of the new perf assertion compared the time for 216 blockers against the time for
900 and asserted the ratio. The identical loop measured 1.32x on one run and **16.43x on the next**
with nothing changed, because the machine was running a swarm. That is `districts.mjs` over again: an
assertion on a noisy quantity fails for whoever runs it next, not for whoever broke it.

What is not noisy is how many blockers the test actually looks at. A `Proxy` over the blocker array
counting numeric index reads turns "is this one linear pass?" into an exact integer - 240 lights
against 900 blockers reads exactly 216,000 entries, on any machine, under any load. Anything
quadratic, any second pass, any sort or per-blocker copy moves it. The wall clock is kept only as a
loose backstop, taken as the **best of seven runs** because the minimum is the sample least
contaminated by whatever else is running.

### A before/after pair needs a witness, and the pair should be pinned, not just the seed

Both halves of the fog pair came from `git archive HEAD` - one untouched, one with this session's
patch applied by exact-string replacement and nothing else - served on their own ports and
photographed by one browser, one after the other. Both halves print a witness: position, zone, ground
height, hour, weather, `st.fog`, `fog.near`/`fog.far`, camera, render size, `city.quality`, and the
glow canvas's own pixel count. That is what proved the daytime and night-fog pairs were pairs.

That method is `tools/abshot.mjs` now, so the next agent does not have to rebuild it: give it a
directory holding `before/` and `after/` and it serves each on its own port, drives both from one
browser, and prints the witness.

It also caught one that was not. The night-RAIN pair came back with the before half drawn at 896x499
and the after at 768x428, because `main.js`'s resolution governor had reacted to machine load
differently in the two halves - so the glow-pixel counts were counts over canvases of different
sizes, and comparing them would have been a measurement of the load. The shooter now forces
`city.quality` to its floor of 0.6 in both halves before measuring: from the floor the governor can
only climb, and only after nine good seconds.

## The glow canvas cannot see a compositing change, and two "frozen" frames were not frozen

The third report's last fault was one line: `this.canvas.after(this.gradeEl,this.veilEl,this.glow)`
put the glow canvas ON TOP of the fog veil, so the veil washed the city and could not touch the
lamps standing in it. Fixing it is a reordering of three arguments. **Every number the witness prints
is identical before and after** - `glowPixels`, `glowLight`, `glowMeanAlpha`, `glowTopRow`, all of
them - because they are read off the glow canvas with `getImageData`, and the canvas says what was
PAINTED. What reached the screen is decided afterwards, by `mix-blend-mode` and the order of the
layers, and no readback of a source canvas can see any of it.

So a pair shot the old way would have reported *no change* about a change. `abshot.mjs --lift` now
shoots the finished frame with the glow layer and again with `display:none` on it, decodes both PNGs
(8-bit, no dependencies - cross-checked against Apple's ImageIO through `sips -s format bmp`, 12,000
sampled pixels, worst disagreement **0 of 255**) and reports the luminance the glow actually adds.
It also prints `layers`, the ids of the sky layers in paint order, which is the witness a layer-order
pair needs.

**Three traps in making that measurement, each of which produced a confident wrong number first:**

- **There are two frame loops and killing one does nothing.** `city/main.js` schedules `onRefresh`
  with a bare `requestAnimationFrame`, and four lines below it a `setInterval(...,16)` calls
  `frame()` anyway as the backstop for a tab the browser is not animating. Overriding rAF alone left
  the game running at sixty frames a second: the control - two shots with *nothing* changed between
  them - still had **95,393 pixels moving**. The second half of the freeze is to make `document.hidden`
  say true, which is the condition that interval checks. Then the control is **0 pixels, exactly**.
- **Take the control, and take it at the same gate.** Before the freeze, the glow's lift was 2,832
  and the control was 2,508 - the signal and the noise were the same size and the measurement was
  worthless. Nothing but the control said so. And the noise is many pixels moving a little while the
  glow is fewer pixels moving a lot, so a control read at one threshold and a glow at another
  compares nothing.
- **Two screens from two page loads are not comparable even pinned.** The halves freeze at different
  game times with different numbers of cars (51 and 49 in one pair here, 56 and 48 in another), so
  diffing the two halves' screenshots measures the traffic. The valid comparison is each half's OWN
  within-frame lift - glow on minus glow off - and then the two lifts against each other. Divide by
  the half's own `glowLight` to take out what the traffic contributed: on the clear-night pair, where
  the arithmetic says the change is EXACTLY a no-op, the raw ratio was 0.974 and the normalised one
  0.996. That is how you know the normalisation is doing a job rather than hiding one.

**And the case where the change must do nothing is the null test.** This one is a no-op in clear
weather by construction - `atmos()` leaves the veil transparent with no fog, so there is nothing over
the glows to damp them. That made the regression case and the instrument check the same run, which
is worth looking for: a condition whose true answer you know in advance is the only way to measure
how much of your result is method.

## A spacing rule that reaches into the next chunk costs nine chunk scans and buys nothing

`city/stunts.js` picks one jump per 24 m cell and then lets a cell's jump give way to a better one
within 20 m. Doing that against the eight cells AROUND each one, wherever they fall, is the obviously
correct version: a cell on a chunk's border reaches into its neighbours, so it is a pure function of
the site and two chunks agree about their shared edge without talking.

It is also nine times the work. Generating a single chunk meant scanning the LAND of all nine, and
`ground()` is the real height field with the street warp's fixed-point solve inside it. Measured
interleaved against HEAD in one process, so both halves share the same machine load: **a chunk
generated on its own went from +30% to +134%** - and that is exactly the shape `tools/metro.mjs`
generates 2500 chunks in.

**And the median distance from one jump to the next was 25 m either way.** The cell grid was already
doing all of the spacing; the cross-chunk pass only ever caught a pair at a shared edge, which is
about one jump in twenty. Nine times the cost for a tail.

The rule: before paying for correctness at a boundary, measure what the boundary case is actually
worth. An occasional pair of props a little close together is cheap; a world that generates at a
third of the speed is not.

### How to measure one of these at all, on a machine with sixteen agents on it

Two trees, two `import`s of `city/world.js`, ONE node process, and the two runs **interleaved** -
A then B, then B then A, alternating - with the median of a dozen rounds. Each module keeps its own
caches, so they do not contaminate each other. Sequential `node` runs of two trees on this machine
reported 170 ms and 311 ms for the SAME tree ten minutes apart; interleaved in one process the same
comparison was stable to a few per cent within a round. Even then, quote the load average with the
number and say it is not a quiet-machine measurement.

## A cache with one slot and two callers is not a cache, and only the second player ever finds out

The worst frame-time fault this game has had was invisible to every check and every performance
number in the repository, because all of them had one player. `third.js far()` keeps the distant
terrain as one mesh cached on one centre and is called once per view. One player: a rebuild every
200 m of driving, which is what its comment says. Two players 700 m apart: **two full rebuilds every
frame, for ever** - 58.65 ms of a 77.5 ms frame, thirteen frames a second, the governor sitting on
its 0.6 floor drawing a 1280x800 window at 768x428.

Three things in that are general, and each of them cost a wrong first answer here.

**The scenario you did not run is the one with the bug in it.** "Two players" is not one scenario.
Two players TOGETHER measured 16.6 ms p50 at quality 1.0 - identical to one player, four players
together too. The fault needs them more than 200 m apart, which is where two people on a couch spend
most of their time and where no check had ever put them. The first measurement taken for this task
was two players together and it said the game was healthy.

**Instrument the function, not the data structure.** The obvious way to count the rebuilds was to
read the per-view array the fix introduces - which would have counted ZERO on the broken code, where
there is no such array, and passed the check on the bug. `tools/splitcost.mjs` wraps `far()` and
times it instead, so it measures both shapes of the code. **A check that can only see the fixed
version's own bookkeeping is a check that cannot fail**, and it fails in the flattering direction.

**Timing can be a classifier even where it is not a measurement.** Nothing timed on this Mac is
quotable to better than a factor of two. But a far-relief rebuild is 15 - 35 ms and a cache hit is
0.001 - 0.004 ms, four orders of magnitude apart, so "did this call rebuild?" is answerable with a
3 ms threshold on any machine at any load. The check asserts a COUNT of rebuilds per frame, which is
deterministic; the stopwatch only sorts calls into two bins that nothing could confuse.

And one that is only about this machine: the before and after of a split-screen timing must be
**the same tree, minutes apart**, not "the tree this morning" against "the tree now". `city/terrain.js`
was rewritten by another agent at 23:08 - between the first before run and the first after run - and
`far()` is 6,561 `height()` calls, so every one of those numbers was contaminated. The figures above
are from one copy of the tree measured with the fix and then with `vi` forced back to 0, fifteen
seconds of browser apart, at load 14 - 16.

## A prop a ramp DELETES leaves no trace, and the ramp measures perfectly afterwards

`world.js clearRamps()` removes anything solid that FITS inside a ramp. It exists for a good reason -
a pine standing in one is a post you hit halfway up the climb - and `city/stunts.js` leaned on it:
a site was refused only for something that would NOT fit and would therefore stay standing. One
sapling is nothing, and that reasoning bought back half the jumps in the world (675 candidate sites
against 346).

It is nothing right up until the thing standing there is a **watchtower**. Every army base chunk puts
one at its north-east corner; it is 3.2 m square and a 5.9 m ramp swallows it whole. Seed 413, chunk
-19,-215: `hangar tank mesh mesh mesh mesh linepole linepole wirefence markerpost x4 ramp[stunt] cone
cone` - and no watchtower. The same thing ate a lay-by's telescope on a verge.

**The fault is invisible from the ramp's own side.** `tools/ramps.mjs` was green throughout: the ramp
is four-sided, drawn where it is ridden, launches the same from every direction, and has nothing
standing in it - of course it has nothing standing in it, it ate what was there. Two checks went red,
`searchlight.mjs` and `verge.mjs`, and they are red only because they happen to COUNT the furniture
of a landmark. Nothing else in the repository counts a well, a windmill, a hitching rail or a grave,
so every one of those a ramp can swallow goes in silence.

Two rules out of it:

**A placement rule may not rely on a later pass deleting the obstacle.** The chain's clean-up exists
to protect the ramp from the world, not to clear the world out of the ramp's way. `city/stunts.js`
now refuses a site with anything solid in its footprint at all - not a list of types to protect
(`no-hard-coding`), the general statement: the world is entitled to keep what it put there, and the
jump is the optional one. It cost about 12% of the jumps (290-394 per km2 to 258-349) and RAISED the
share that work on the line they were built for from 84% to 93%, because a site with something
standing in it was usually a site with something downrange too.

**A deletion has to be observable or it cannot be checked.** `clearRamps` now records what it took in
`b.ate` - type, position, which ramp, and whether that ramp was placed by `stunts.js` -
and `tools/stuntspots.mjs` asserts nothing placed by `stunts.js` is ever in it. Mutation tested by
putting the loose footprint rule back in a copy: **control exit 0, mutant "FAIL: 105 thing(s) the
world put there were DELETED by a jump, the first a deadtree at -346.0, 278.0 in chunk 413:-8,5"**.
Before that field existed there was no way to see this from outside at all: the post-condition of
`clearRamps` is trivially true for the items that survive it.

## The stunt cinematic lives in ONE camera, so a probe in any other view sees slow motion and no shot

Writing the page-side probe for the stunt duck I set `__dev.prefs.view=0` - "Chase", the first entry
in `POVS` and the obvious choice - drove a real ramp at 31 m/s, and got a cinematic that armed,
slowed the world, ducked the mix and ended on its landing with **no camera move at all**. `fov` read
0 every frame and `third.cams` was an **empty array**.

Nothing was broken. `city/main.js` only calls `third.chase()` when `POVS[prefs.view].behind` is true;
every other view goes to `third.drive()`, which renders the 2.5D ortho picture and never asks
`camFor()` for a perspective camera. `stuntFrame()` and `cineEye()` are inside `chase()`, so **in
four of the six views the feature is slow motion and a mix change and nothing else.** That is the
existing design, not a fault - but it means:

- A probe or a screenshot of this feature must set `prefs.view=4`. In any other view the pictures
  come back looking exactly like a jump with no cinematic, which is the most convincing wrong answer
  there is.
- `third.cams.length === 0` is the fastest way to tell "I am not in a view that has this camera"
  apart from "the camera is broken". Read it before believing a FOV of 0.

> **This is no longer the design.** The four orthographic views now have a shot of their own -
> [the entry at the foot of this file](#an-orthographic-camera-has-no-lens-and-the-feature-was-invisible-in-the-view-most-people-play-in).
> A probe in view 0 sees `third.ortho[i]`'s frustum open and `third.driveS[i].e` ease to 1; it still
> sees `fov` 0 and an empty `third.cams`, because an orthographic camera has neither. Read
> `driveS[i]` in an ortho view and `chaseS[i].cine` in a `behind` one.

## A duck is a STATE, and you cannot test for a stuck one while something is still driving it

`tools/stuntcam.mjs` section 8 drives the real `AudioRig` over real flights and asserts the world
bus is back at 1 afterwards. The first version drove the mix continuously for ten seconds past the
landing and then read the tail - and a mutation that **deleted the terminating ramp from the release
schedule** passed it, because the next frame's ordinary target quietly corrected the mix before the
tail was ever sampled.

A stuck duck only exists when nothing is left to fix it: a menu opening, a backgrounded tab, a frame
loop that hiccups. So the run is now driven again with the mix **cut off at the release** - one last
`duck()` call and then nothing at all - and the tail read off the schedule from there. With that, the
same mutation reads *"0.62 s after the last duck() call ... the world bus is at 1.188"*.

**General form: a check for a state that sticks must stop the thing that would unstick it.** The same
is true of stuck slow motion, a stuck freeze, a stuck pause and a stuck camera blend.

### ...and the safe shape for an audio release

Two properties, and the feature needs both:

- **The resting target is written every frame** out of the game's own state, so "not ducked" is what
  the game *says* whenever nothing is happening and a lost release costs one frame instead of
  becoming a state. This is the only thing that can recover a duck that came off without crossing the
  release threshold - a fractional depth, if anybody ever eases one.
- **Every scheduled release ends at an ABSOLUTE value at a known time** (`setValueAtTime` /
  `linearRampToValueAtTime`, never a bare `setTargetAtTime`), so a release nothing follows up still
  ends at normal.

A `setTargetAtTime` alone is a *target*, not a destination: it is only reached by something
continuing to hold it, and it is exactly the kind of thing that looks finished in a trace and is not.

## A name check matched the sentence above the line, for the second time

`tools/stuntcam.mjs` asserts `city/main.js` plays its notes through `audio.bus` rather than straight
into `audio.master`, because the radio, the chase music, the siren, the wildlife and the thunder are
most of what there is to duck. The assertion was `/audio\.bus/.test(main)`. The mutation that routed
them back to master **passed**: the explanatory comment directly above the line contains the words
"audio.bus".

This is `hearth.mjs` grepping for a comment again, from the other direction - there the comment moved
and the check went red about nothing; here the comment *stayed* and the check went green about
nothing. The fix is the same shape and worth stating as a rule: **a check that greps source must
strip comments first, or anchor to something a comment cannot contain.** This one now does
`main.replace(/^[ \t]*\/\/.*$/mg,'')` and looks for `.connect(audio.bus`.

## The 29.7 ms that were not four views building four views' worth of world

The agent that fixed `far()` left a named item behind: *"chunk-mesh building at 29.7 ms a frame -
`sync()` gives each view its own 'three meshes or 2.5 ms' budget, so four views build at four times
one player's rate... arguably correct, since four times as much world is arriving."* It is a
reasonable-sounding sentence and it was the wrong explanation. Asked to make that budget per frame
and measure the trade, the first measurement found the cause somewhere else entirely.

**Almost all of it was three chunks being built and thrown away once a frame, for ever.** `sync()`
decides what to build and what to let go in one pass, and the two tests used different reach: the
want test gave a `pass` chunk `R+65`, the drop loop under it kept chunks only to `max(R,viewReach)+45`.
A pass deck in that 20 m band was added to `want`, built by the loop above, and dropped by the loop
below **inside the same call.** Seed 413, two players 815 m apart: chunks `-5,19`, `1,13` and `-5,25`
built 323, 323 and 317 times in six seconds - 1.9 s of CPU out of 6.

Three things in that are general.

**A per-view explanation for a split-screen cost is the one to distrust, because it is always
available.** Any work in `sync()` happens once per view, so "four views, four times the work" fits
every number you will ever measure there and explains nothing. The test that separated them took one
line of instrumentation: count builds **per chunk id** rather than per view. Three ids at ~320 each is
not four views arriving; one id built once a frame is a different fault with a different fix. The
per-view budget was real, measurable, and responsible for about a tenth of what it was blamed for.

**My first explanation of WHY one player escapes was wrong, and it was wrong in the flattering
direction.** I wrote - into four files, before checking - that a full-screen view's `R` is the whole
window's reach, putting the band outside the radius `world.stream()` even generates. It fitted the
two measurements I had (one player on the expressway: no churn; two players apart: 1,367 builds) and
it was false: `R` floors at 150 in *every* view, because `viewReach` in the flat driving view is only
70-80 m, split screen or not. What caught it was a screenshot - the players were on foot, which made
me ask which render path I had actually measured, which made me print `viewReach`, which was 74.

The real mechanism is one line of the function: **`want` is per view, and the drop loop only ever
considers chunks the view BEING DRAWN does not want.** One view wants everything it has built, so the
drop loop never looks at any of it and two disagreeing radii cannot hurt anybody. A second view far
enough away is what first makes a built chunk unwanted by the view doing the dropping. Three
measurements settle it where two did not: one player at the churning place builds that chunk **once**;
four players standing **together** build it once, because every view wants the same chunks; two
players 815 m apart build it **323 times**.

Two rules out of that. **A cause that explains the two runs you have is not a cause - find the run
that would distinguish it.** "One player, the same place" cost one browser run and refuted an
explanation already written into a code comment, a check header and two documents. And **in a
per-view renderer, suspect per-view STATE before per-view COST**: `want` is a set computed fresh for
the view being drawn and then used to decide the fate of a structure shared by all of them, which is
`far()`'s one-slot cache wearing a different hat.

**The repeat count is the cheap instrument, and it is immune to the machine.** Everything else
measured that evening moved with the load average. "Chunk `-5,19` was built 323 times" does not.
`tools/splitcost.mjs` phase 2 is built on exactly that - builds per chunk id, and chunks built and
dropped inside one frame - and on wrapping `third.chunk` and `third.chunks.delete`, which exist on
both shapes of the code. A check reading the fix's own `overR()` would have counted zero on the
broken build and passed on the bug, which is the trap phase 1 was written to avoid and the same trap
one level down.

### ...and the invariant this file already stated was false in split screen

[`What a chunk mesh can and cannot do`](#what-a-chunk-mesh-can-and-cannot-do) opens with *"third.js
builds one mesh per chunk and keeps it"*, and reasons about what may and may not depend on time from
there. In split screen it had not been true for as long as the two radii disagreed. **A documented
invariant is not a tested one.** The paragraph is still right about the design; what was missing was
anything that would notice the design being violated, and `drawn.mjs`, `fourplayer.mjs` and
`splitcost.mjs` were all green throughout.

### A measured refusal: the per-frame budget

The trade the task asked for was then built on top of the fix and **not shipped**, which is the part
worth keeping. It does what it says - frames in which more than one view builds a distant chunk went
from 15-23 to 0 - but it **defers** work rather than removing it, so the only thing it can buy is a
lower peak, and once the churn was gone the peak was no longer the problem. At four players driving
at 60 m/s it moved `city.quality` not at all (0.6 either way) and p50 inside the noise, while the
world finished building **47 m closer** at the tenth percentile in the flat driving view, and in a
view that actually sees that far - on foot, R=190, fog plane 165 m - from ~184 m, just out of sight,
to ~102 m, well inside it, with chunks reaching the 84 m close zone still unbuilt roughly tripled. **Spending visible
draw distance to lower a peak that no longer exists is not a trade, it is a cost.** The general
version: re-measure what a proposed trade buys *after* fixing whatever else is in the same number -
the figure that justified it was 90% somebody else's bug.

## An orthographic camera has no lens, and the feature was invisible in the view most people play in

Robert asked for the GTA-6 stunt camera. It was built, it was checked end to end by
`tools/stuntcam.mjs` - nine sections, every exit, the eye swept over real flights over real terrain -
and **on a default install the camera did nothing at all.** `prefs.view` defaults to 0, which is
Chase; `city/main.js` sends only `behind` views to `third.chase()`, and Chase, Close, Wide and
Overhead - four of the six - go to `third.drive()`, which is a `T.OrthographicCamera`. Every move
`stuntFrame()` makes is meaningless to one: sliding an orthographic eye along its own line of sight
moves nothing (`city/eyeline.js` measured it at 7e-13 of a pixel over 350 m), its height is
`sin(el)*back` where `back` is the quantity that does not matter, and it has no field of view.

**Not one of the nine sections could have said so**, and each was true. Section 5 swept `cineEye()`
over real flights - of a function three quarters of the views never call. Section 7 asserted that
`chase()` calls it - true, and `chase()` is the code path most players never reach. The check tested
the path the feature was built for and the feature was built for the wrong path.

> **The general rule: a feature check has to name the state the player is actually in.** Not the
> state the feature was written in. `tools/stuntcam.mjs` section 10 now starts by reading `POVS` out
> of `city/scene.js` and `prefs.view`'s default out of `city/main.js`, works out which views the
> default install uses, and fails if those views have no shot. That assertion is cheap, it is the
> only one that would have caught this, and nothing else in the file is a substitute for it.

### What an orthographic camera does have, and what it costs to use

The frustum, and where in it the car sits. So: the frame **opens** a fifth at the lip, and **leads**
along the way the car is going so the car sits back in frame and you are looking at the ground it is
coming down on. Both bounded, both closed by the same `stuntBack()` the perspective path uses.

Two numbers decided the shape, and both had to be measured rather than guessed:

- **The drive camera already widens itself.** `city/scene.js` clamps its scale by the car's height
  (`1-z*.022`, floor `.66`) and its speed (floor `.84`), so at the apex of a fast jump the frame is
  already up to 1.52x wide before the cinematic does anything - and that widening is smoothed at
  4.4/s, so it **arrives late and leaves late**. Measured off a real jump: at the lip the camera's
  own widening had done 9.7% and the cinematic 15%; by the apex the camera had overtaken it. The
  cinematic's job is the commitment at the lip, not the opening - repeating the opening just makes
  the car smaller. `STUNT.O_WIDE` is `.18` for the same reason `STUNT.FOV` is negative.
- **A drift in metres is a drift for one window size.** The first set of numbers was photographed and
  the car ended up small and shoved into the bottom-left corner, because the lead ADDS to the 0.345 s
  of lead `scene.js` already has. The cap is a fraction of **the view's own smaller half-extent**,
  `min(w,h)/2/s`: two players get a view the full width of the window and half its height, where a
  figure taken off the width runs the car out of the bottom of the picture.

### Two holes the mutation tests found, which the control run could not

**A decision taken in a render method is a decision no check can ask a question of.** `stuntOrtho()`
first took the half-extent as an argument and left `drive()` to decide which half to measure. A
mutation that changed the renderer back to the width alone **passed the entire check**, because every
assertion drove the function directly and the function had been handed the answer. The fix is not a
better assertion: it is moving the decision inside the function, so it takes `w, h, s` and chooses.
And the bound is now computed from `min(w,h)/2/s` **in the check**, independently - *a check that asks
the code under test how big its own frame was cannot catch the code measuring the wrong one.*

**A comment satisfied a presence check, for the third time in this file.** `drive()`'s own comment
says the words `stuntOrtho()`, so a mutation that renamed the real call left `/stuntOrtho\(/` green.
`tools/stuntcam.mjs` already records this for `audio.bus` and for `stuntTick`. Strip comments
(`.replace(/^[ \t]*\/\/.*$/mg,'')`) before any regex that means "the code does this".

### What this change does NOT fix, stated so the next agent does not rediscover it

The ortho cinematic changes the picture's **scale**, and `city/main.js` maps screen to world through
`city.cams[i]`, which does not know about it: `aimAt()` (where the mouse points) and `g.inView` (what
counts as on screen) read the painter's own `cam.s`. The **drift** is handed over - `drive()` writes
the shifted `cam.ox/cam.oy` back, which is safe because `scene.js` rebuilds both from scratch every
frame - but the **zoom cannot be**, because `cam.s` is smoothed from its own previous value and
writing to it would compound frame after frame. So for the ~1.5 s of an airborne cinematic the mouse
aims through a frame up to 18% narrower than the one drawn. Bounded, brief, and only while you are in
the air; the clean fix is for whoever owns `main.js` to multiply by `stuntOrtho().zoom` in those two
places. `city/main.js` was another agent's territory on the day this was written.

### Photographing a flight ENDS it on the wall-clock ceiling, every time

A screenshot stalls the page's `requestAnimationFrame`, and `city/main.js` caps a frame at 0.25 s - so
every photographed frame spends a quarter of a second of `STUNT.MAX_REAL`'s 3.2 s where a real frame
spends a sixtieth. A flight photographed all the way through therefore ends on **the ceiling**, never
on its landing, and the closing frames then show the slow hand-back that every ending *other* than a
landing gets. That is a true picture of the wrong ending. `tools/stuntshots.mjs --land` takes one
frame of the open, then polls (an eval does not stall the frame loop) and bursts on the touchdown.

The same stall makes the **Behind** view unrepresentative in a way the ortho views are not:
`chase()` clamps its `dt` to 0.1 s, so across a stalled 0.25 s frame the camera eases as if a tenth
of a second had passed while the car moved a quarter of one, and over eight such frames the car
leaves the picture. The ortho path barely moves (its own smoothing converges on the lead target), so
its photographs are trustworthy and Behind's late ones are not. Judge the perspective shot from the
FIRST frame after the lip, before any screenshot has been taken.

## A watchdog that cannot fire looks exactly like a check that did not need one

`MACHINE.md` rule 2 says every check that waits must carry a watchdog, and points at
`tools/thumbreach.mjs` to copy. **Copy it into a sweep check and it will never fire.**

A sweep -

```js
for(const seed of [7,1,413])for(let i=-34;i<=34;i++)for(let j=-18;j<=400;j++) generate(seed,i,j)
```

\- is ONE synchronous stretch of JavaScript. The event loop does not turn until it ends, so a
`setTimeout` set before it waits in the queue behind the very thing it was meant to interrupt.
Measured on this Mac, node v25.6.1: **a 10-second timer set before a 60-second synchronous loop
printed at 60.01 s** - one hundredth of a second after the work it was guarding had finished. The
line prints, the exit code is 0, and nothing anywhere says the guard did nothing.

`thumbreach.mjs` gets away with it only because it `await`s the browser between steps; every await is
a chance for the timer to land. A sweep awaits nothing.

**So, two things.** A guard for a synchronous check has to live on another thread:
`tools/deadline.mjs` runs the check on a worker and keeps the clock on the empty main thread, where
the loop does turn, and `worker.terminate()` stops a thread spinning in `for(;;){}`. And more
generally - **mutation-test the watchdog, not only the assertion.** Make the thing hang on purpose and
watch the guard fire. A guard whose control never ran is `UNRUN`, exactly like any other, and this one
had been quietly unrun in every sweep check in the repo.

**Telling spinning from merely slow, without waiting for it.** `node --inspect=<port> <check>`, then
over the DevTools socket `Debugger.enable` and `Debugger.pause`: V8 honours the interrupt at loop
back-edges, so it pauses a process spinning in a tight JS loop and hands back the stack with the
function and line. Sample two or three times. Different frames mean it is advancing; the same frame
every time means it is pinned. The test is **CPU consumed against wall clock**, never wall clock
alone - a starved process accumulates little CPU, a spinning one accumulates ~100% of a core. This is
how five checks that had been blamed for a 36-process pile were each shown to terminate, and how the
two that genuinely had not terminated were separated from the three that were only slow
(`MACHINE.md` § "What the 36 actually were").


## 2026-12-29 - three ways to misread the road, and a server that lies

**A check that reads `ground()` is not reading the road.** Where a street crosses a canyon it goes
over on a deck (`canyon.js` crossings); the ground beneath is the gorge floor. `tools/geography.mjs`
now asks `deckAt()`, the same function the car's physics uses. 126 of its samples come off a deck,
50 of them more than 2 m from the ground under them - 50 readings that were simply of the wrong
surface.

Getting there took three tries and both wrong ones are worth keeping, because both looked right:

| rule | what happened |
|---|---|
| any covering deck wins | a rail structure three storeys BELOW a street became the street: a 1547% cliff out of nothing |
| the lowest deck at or above the ground wins | a flyover 14 m overhead became the street: 657% |
| the candidate nearest the previous sample along the same street wins | correct - which surface you are on is not a property of the point, it is a property of where you came from |

**A pair reported by one end cannot be found.** The same check named only where a steep pair ENDED.
Chasing its worst finding on seed 4242 meant probing a point whose ground was smooth in every
direction, because the other end was somewhere else entirely: a street is walked in LOGICAL
coordinates and projected out, so two samples 2 m apart along the street can land far apart in the
world. It now prints both ends with both heights and the gap.

**`python3 -m http.server` will hand you code you deleted.** It sends no cache headers, so the
browser keeps what it has: `index.html` came back fresh while `city/rhythm.js` was an older,
8,939-byte copy, and the page died on *"does not provide an export named ambulanceSolid"* for code
that is correct on disk - 10,875 bytes with the export in it, confirmed by fetching the same URL
twice, once with `cache:'reload'` and once without. Worse is when it does not die: earlier in this
same session a CORRECT walking fix was reverted because a cached `city/main.js` meant the fix was
never in the page being tested. Serve with `node tools/serve.mjs`, which sends `no-store`.

## Nothing asks whether the spot is already taken, and 8,278 things are standing inside something

`tools/planted.mjs`, written after the grassland wave put three swathes of cut grass and an ant hill
inside the farm's own barn in one column and its diner in the other, **at every seed**, and a heather
patch inside a pine. Nineteen of them across three worlds. Every box count was right, every palette
was inside five to ten, `tools/connected.mjs` said each model was one solid piece reaching its own
height, and the catalogue cards were perfect. They had to be: **every one of those measures a model
against itself.** A prop inside a barn photographs fine and counts fine.

The reason is structural rather than anybody's mistake. About thirty placers build this world and not
one of them asks whether the spot it has chosen is already occupied: `outdoors.js foothills()` lays
pines on a plain grid and the farm buildings on fixed coordinates, `civic.js` and `curb.js` dress a
plot with trees and crates without consulting the building on it, the biome files scatter rocks over
landforms. Swept properly - 54,723 chunks, 93 zones, every zone the generator makes - **8,278 solid
items have their middle inside another solid item**, in 108 distinct kinds. 3,772 of those are one
fault: a street tree or a crate dressed onto a plot nobody checked. And the rate is not falling: the
ten rock formations that landed while this check was being written added FIFTEEN more kinds in one
commit, boulders and snow pines inside balanceRock, cliffFace, dolmen, erraticTrain, limePavement,
rockShelter, screeFan, slotMouth, tiltedBeds and tor, with every check that wave ran green. The check lands with that table recorded rather than
asserted away, for the reason `tools/sizes.mjs` gives for pinning at today's worst: a check that goes
red on landing is a check the next thirty agents turn off. Nothing NEW can get in, which is the point
with about 150 models still to come.

**Three things this cost, each worth more than the bug.**

**A fix in a fixed direction is how the last one walked into the barn.** The first repair stepped a
clashing item "towards the middle of the chunk", on the grounds that the middle is the one direction
that can never walk it off its own chunk. The middle of a farm chunk is where the barn is. It took
ten steps straight into the barn and then gave up silently - 19 findings became 3, and it read as a
fix. Push out of the obstacle itself, along whichever axis needs the least: that always converges and
it moves the thing the smallest distance that clears it.

**Moving a prop out of a building can delete it.** The east farm's stock trough was half a metre
inside its farmhouse; pushed clear along the shorter axis it landed at v 28.7, which is the
farmhouse's own DOORSTEP, and `city/inside.js stoopsIn()` removes anything solid small enough to
stand in a doorway. The trough vanished from that farm altogether, which is worse than the fault, and
nothing said so - the same shape as "A prop a ramp DELETES leaves no trace" above. A placer can only
see what it has already put down; the stoops, the ramps and the decks are added by later passes.
Hence the net in two places: `put()` inside the placer, and `planted.mjs` over the finished chunk.
**After moving anything, count the type in the finished chunk, not in the placer.**

**A window can look complete and miss a quarter of the world at both ends.** The first sweep was
i -30..30, j -16..430: 27,267 chunks, 84 zones, and it reads as the whole world. It misses The Sound,
Copper Hollow, Kestrel Coast and the whole of volcanic country - Ash plains, Lava fields, Lava river,
Obsidian field and Volcano - because those sit at j -80..-25 and j 456..539 and fall outside **both**
ends of it. `tools/connected.mjs` carries the same note about its own sweep never reaching a volcanic
region. Widening to i -32..54, j -84..544 costs 75 seconds instead of 33 and found seven more kinds
of fault, one of them in the volcano. Measure which zones a window reaches before describing it.

## A residue is a shared resource, and a flee that outruns the car is dead code

Two faults found by the birds agent in another agent's finished, green file. Both are
general, both are cheap to repeat, and neither was caught by any check that existed.

**1. The crows were drawing in 2 chunks of 2,809.** `fauna-sky.js` took `n%4===3` and
said in a comment why that was safe: the herds are `n%4===1` and the gummies `n%4===2`,
so nothing could shadow it. True when written. Then `fauna-farmyard.js` landed with
goats on `n%4===3` in Fields, Oak wood, Castle and Orchards, and it sits EARLIER in the
chain - so the crows kept Village and Polder farm and nothing else. Measured after the
move to `n%4===2` (the gummies' residue, which is candy-only and so can never meet
them): crows 18, goats 32, sweets 5 - the mob is in the world and nothing else moved.

This is the second animal lost this way; the giant panda drew in 0 of 2,809 because the
deer fallback claimed bamboo first. **Picking a residue nothing uses today is not
enough, because the chain grows.** Pick one that cannot be contested in YOUR zones, and
write down which zones those are. `fauna-insects.js` does the strongest version of this:
it takes a whole modulus (11) nobody else uses, so none of its ten can ever contest a
chunk and the next agent has one line to grep.

**2. A flee that is a function of distance alone can never be caught.** The crows called
`knocked()` only in the branch that runs when `al<=.04`. Work that back through the alarm
ramp and `al<=.04` needs the nearest car to be 63 m away - so they were only knockable
when nothing could reach them, in a file whose own header says they can be hit. "Still on
the ground" and "car still far off" were the same statement.

The birds agent had written the identical bug into its own pheasant and magpies and found
it the only way this can be found: it drove a car at 20 m/s through **every square metre**
of the chunk and recorded **zero hits**. The fix is that a flush takes time, and for the
first metre and a half of it the bird is still inside the box of anything on the road -
so `knocked()` is asked whenever the lift is under 1.5 m, not when the alarm is low.

**If you write a flee, prove a car can still catch it.** A brute-force sweep of car
positions over the chunk, counting hits, is the only evidence that counts; `knockdown.mjs`
checks that the CALL is there, not that it can ever fire.

## 2026-12-30 - twenty-two parts that were drawn, paid for and invisible

Ten new river models (`city/models-n-river.js`). Every count on the first build was green - box
counts 18 to 32, palettes 8 to 10, every model one solid piece reaching exactly its declared height -
and twenty-two of their boxes could not be seen from any angle, because they were sealed inside other
boxes of the same model. `RENOVATION.md` already records four of these in one model (the lava tube)
and four more scattered across a wallow, a trough, a fountain and a roundabout. It keeps happening
because **a chunk mesh has no subtraction**, so the geometrically correct place to put a thing is
often inside the thing it belongs to, and nothing that counts boxes, colours, heights or pieces can
tell.

`tools/buried.mjs` is the instrument, declared a TOOL so the suite does not run it: it builds a model
at sixteen positions and reports, per box, the fraction of its volume inside ONE other box. One box
at a time on purpose - a part half in each of two neighbours is a seam and is right; a part inside
one of them is gone. `--dump` prints every box with its index and extents, which is what actually
makes it usable.

What it found, as a list of shapes a future model will take again:

- **A column of a table that held a full width where every other use of it was a half width.** The
  cascade's three bedrock slabs spanned x -8.9 to -1.7 of a 15 m channel: the two notches its chutes
  stand in did not exist, and both chutes were drawn inside solid rock. The box count was 26 either
  way.
- **A part on top of the tallest box.** A boulder on a plunge pool's rim cap took the model 21% past
  its own declared height, and was touching nothing at all.
- **A notch drawn where something else crosses it.** A beaver dam's spillway was a gap the top
  courses left at hw*.56, and the row of crossing sticks and the mud cap both ran straight through
  it. The notch is at the end of the dam now.
- **A part that is correct in one place and buried in two others.** The lodge's entrance tunnel was
  100% inside the lodge downstream, and 100% inside the dam's own bottom course when it was moved
  clear. It reaches forward into the pond now, which is the badger sett's answer in water.
- **A hash that lifts the floor a part was laid on.** Three pieces of shell litter at a flat 0.40 on
  a ridge whose own top the hash lifts to 0.43 or 0.46 were inside it two thirds of the time.
- **Detail inside its own frame.** A sluice's three grating bars were 89% inside the frame around
  them, in the same iron, so the grating read as a plain slab.
- **Several things dealt from one hash landing on each other.** Three cobbles, four reeds and three
  branch stubs each took their position from one hash cell, so two of them could be issued the same
  one and the smaller sat inside the larger. The INDEX decides where each is now and the hash only
  nudges it.

### ...and the fault a tool that builds one example cannot see

An eddy pool's line of scum added `Math.cos(a)*hw*.52` to an x that the bank sign `sd` had already
flipped. On the bank where `sd` is +1 the arc swung away from the shingle bar and was perfect; on the
other bank it swung into it, and the first of its three boxes was 99% buried. `tools/buried.mjs`
reported "no buried box" - correctly, for the one example the even sweep found.

`tools/rivermodels.mjs` builds every variant of every one of the ten: both banks, both flow
directions, six styles, nine positions. That is what caught it, and it is the general lesson: **if a
model reads a side, a facing or a flow off its item, measure every value of it, not the one the world
happened to hand you.** The same check also asserts the thing no count could - that the silhouette
does not move, since `models.js measured()` caches a model's drawn top per SHAPE and a position is
not in that key.

### A screenshot of somebody else's game

`tools/look.mjs` defaulted to port 5502. On this machine that was a `python3 -m http.server` from a
different checkout. The picture came back exit 0, 60 fps, zone "River", and contained ten models that
do not exist in this worktree (`waterLilies`, `cattails`, `duckweedMat`, `sluiceGate`,
`willowStump`) and none of this worktree's own. `AGENTS.md` already warned that a Python server
serves a stale cached copy; this is that trap one step worse, because the copy is not even the same
repository. `look.mjs` takes `--port` now, and the only reason it was caught is that the shot was
followed by a listing of what the game thought was nearby.

## A feature can be complete, correct, and never once reached

The worst bug of the session, and nothing in the suite could see it.

`city/streets.js` ran `if(b.hw||b.hw2||b.lake)continue` and a `if(b.north){...;continue}`
**both in front of `eventArt`** - the one painter in that loop that is about things ON
water. `fauna()` is called from inside `eventArt` (`happenings.js:286`). So for every
chunk of Lake, The Sound and Open ocean, and the whole north coast, the animal painter
was never called. Not throttled, not distance-culled, not budgeted out: never asked.

Measured independently on seed 413 out to +/-60: **617 of 3,721 chunks - 16.6% of the
world - never reached `eventArt`.** Every one of them is water or highway.

**The ducks and the dolphins had therefore never been drawn in this game.** Proved in
the running game before the fix: a photograph of a lake with a dock, parasols, two boats
and nothing whatever on the water, plus an in-page probe reporting nine of nine lake
chunks gated.

### Why every check was green

`tools/ducks.mjs` and `tools/dolphins.mjs` have passed throughout. Both call `eventArt()`
**directly** - so both start on the far side of the gate that was deleting their animal.
They correctly proved the painter works. They could not, and did not, prove anything
about whether the game ever calls it.

> **A check that calls the painter cannot tell you the game calls the painter.**

This is the same family as the dead `knocked()` calls found the same night, and the same
family as the existing note "Checks that read data pass on pages and PDFs that are
wrong". A unit test of a function, however thorough, says nothing about reachability.
Where it matters, assert against the **world as the game builds it** - stream real chunks
through the real loop and count what comes out - or look at the running game. Both were
needed here: the measurement found the 16.6%, and only the photograph showed an empty lake.

### What to do about it

When adding anything drawn per frame, ask once: *what calls this, and what stands in
front of it?* Walk up from the painter to the loop and read every `continue` and every
`return` on the way. It takes a minute and it is the only thing that would have caught
this.

## Every animal check in this repo asked the painter, and none of them asked the game

**The swan did not exist in the game, and 36 claims, 8 checks and a published catalogue all said it
did.** `city/streets.js` calls `eventArt()` - and through it the whole `city/fauna-*.js` chain - from
exactly one place in the game, inside the loop over nearby chunks, behind a row of `continue` guards.
`b.lake` was in that row beside the two highway flags, so **every lake and sea chunk was skipped
before the painter was ever reached**, and everything that lives on water was drawn by nothing.

Measured over the 2,809 chunks of seed 413: the swan drew in 34 chunks and the game asked for **none**
of them; the heron lost 23 of its 24; 170 `Lake` chunks and 61 of `The Sound` held ducks or a dolphin
pod that no player has ever seen.

**Why nothing caught it.** `tools/faunasplit.mjs`, `tools/ducks.mjs`, `tools/dolphins.mjs` and
`tools/wildlife.mjs` all import the painter and call it themselves, with a chunk they chose
themselves. That is the right way to measure what an animal LOOKS like and it is no way at all to
find out whether the game ever draws one. Every one of them was green throughout. The line
`if(b.lake&&b.zone==="Open ocean"&&...)fieldLife(...)` immediately above the guard is somebody
hitting this before and patching one zone around it rather than reading the guard.

**How it was found, and the general lesson.** By hooking `third.streets.box` in the running game,
parking eleven metres off a `Lake` chunk, and comparing what the live painter put inside that chunk
against what `eventArt` said it would: **0 boxes against 89.** Nothing short of driving there could
have told you.

- A check that calls the painter proves the painter works. It proves nothing about whether the
  painter is called. Those are two different questions and this repository only ever asked the first.
- `tools/reached.mjs` now asks the second: it reads the `continue` guards out of `streets.js` itself,
  evaluates them against the real world, and fails if any fauna claim draws only in chunks the game
  skips. Mutation-tested - put `b.lake` back in the guard and it goes red naming the swan.

**Two traps in taking this measurement, each of which looked exactly like the bug.**
`__dev.go(x,y)` moves `g.p`, but the camera follows `focus(q)=q.car||q.walker||g.p` - so after
`__dev.drive()` the player is in a DIFFERENT car, the teleport moved an empty one 1,300 m away, and
the painter went on drawing the start area. "0 boxes near the animal" meant the camera was in another
county. And the police do not stop for a screenshot: a parked car gets `Busted`, which freezes the
clock, and a frozen `g.t` makes every phase-gated animal in the world look dead. Clear `heat`,
`level`, `chopper` AND `players[0].out` on a timer, not once.

## `z` is the CENTRE of a box in the fauna chain, and the BOTTOM in a model

Both are true and they are different painters. `city/models.js` builds models through a mesher whose
`box(x,y,z,w,l,h)` puts `z` at the BOTTOM (there is a section about it above). The per-frame painter
the fauna chain draws into is `Streets.box` in `city/streets.js`, which is an `InstancedMesh` of a
unit `BoxGeometry` - a box centred on its origin - so `z` there is the box's MIDDLE. Read the deer in
`city/fauna-herds.js` if you want it confirmed from the other end: its legs are `.69` tall at `h+.34`,
which stands them on the ground only if `z` is the centre.

Get it the wrong way round and every height, every clearance and every "is this box buried" sum is
out by half the box, in a way that looks plausible all the way through.

## A residue you measured this morning is worth a tenth of that by the afternoon

Three agents added a fauna file on the same day - ten insects, ten wild birds, ten small mammals -
and each picked its hash residues by measuring them against the chain **as it stood when that agent
started**. The small-mammal set was measured at 42 rabbit chunks, 38 weasel and 40 hedgehog in seed
413. After a rebase onto the other two, the identical residues were worth **10 rabbit, 1 weasel and
10 hedgehog**, because `city/fauna-insects.js` takes ten of eleven residues (`n%11===1,3..10`) across
meadow and wood country and the birds take three of eight across the farmland.

**Nothing failed, and nothing could have.** `tools/faunasplit.mjs` asks whether a claim ever draws,
and a claim that has fallen from 38 chunks to 1 still draws. "This predicate accepts the chunk" and
"this file is the one that gets it" are different questions, and only the per-claim tally
faunasplit prints at the end even hints at the second - as a number nobody is comparing against
anything.

- **Re-measure after a rebase, not before.** A residue is a claim about the whole chain, and the
  chain changes under you. Counting again cost one script and five minutes; not counting would have
  shipped a weasel in one chunk of 2,809.
- **Search, do not guess.** Picking by hand against a table of what other files use stops working at
  about four files. Counting every residue of every modulus from 3 to 13 against the live chain takes
  seconds and gives the answer, including which zones still have room at all - and it is how the
  Airport turned up: 75 chunks of mown grass between the runways that no fauna file had ever named.
- **A predicate accepting a chunk is not an animal in it.** The beaver's residue asks for 22 lake
  chunks and it draws in 14; the other eight are open water with no bank anywhere in them. Search on
  what the painter DRAWS, not on what the predicate admits, or every number is 50% optimistic.

## Five checks that restated another file instead of asking it

One disease, five cases, all found in a single night. A check copies what another file
does - its formatting, its loop bounds, its list of kinds - instead of asking that file.
The copy then rots, and a rotted copy does not go quiet: it reports a working feature as
broken, or a broken one as working.

1. `wildlife.mjs` matched `}else if(sweets` and reported "the gummies are never drawn"
   while they were drawn perfectly well - `sweets` is the FIRST branch of its ladder and
   has no `}else` in front of it.
2. The same check's caravan branch, the same fault, found the same way.
3. `verge.mjs` kept its kind counters in a hand-written object the bamboo forest was never
   added to: `seen.bamb` was undefined, `undefined++` is `NaN`, and it reported "only NaN
   bamb chunks, so that rule is untested". True, and not for the reason it looked like.
   Built from the `WANT` table now, so a kind cannot be in one and missing from the other.
4. `reached.mjs` - the check written to catch the water gate - found its guards with a
   regex whose block had to fit on ONE LINE. The fix for the very gate it exists to catch
   was written as a multi-line block, so nothing matched and the check failed saying "this
   pattern has stopped matching and the check is measuring nothing". Its own message
   called it correctly, which is the only reason it did not pass silently. It now walks
   back over balanced braces, so line breaks and indentation are invisible to it - and it
   is mutation-tested: put the gate back and it names the whale, the orca and the manta.
5. `rivermodels.mjs` asked whether its types are reachable by the shared instruments - the
   only check in the repository that asks that, and a good idea - by writing
   `i%2===0&&j%2===0`, a hand-copied mirror of `connected.mjs`'s loop. Widening that loop
   left the mirror stale, so it went on reporting a gap that had just been closed.

**The cure is a single definition both sides import.** `tools/sweep.mjs` now holds the
canonical sweep and `inSweep()`; `connected.mjs`, `modelsplit.mjs` and `rivermodels.mjs`
all read it. If you change the sweep, change it there.

**And the sweep itself was hiding ten models.** `connected.mjs` and `modelsplit.mjs` SKIP
any type they find no example of, so a type outside the sweep passes by never being seen.
The river models land in columns the even/even step walked over: `cascadeStep` is placed
21 times in seed 413 and appeared in none of the sampled chunks. Stepping 1 instead of 2
finds all ten - and immediately exposed three models reported as "not one solid thing",
two of which were real:

- `bambooStand`'s dry leaning cane stepped sideways 26 cm between segments 16 cm wide, so
  no two touched, and started 1.1 m up, clear of the root mat that is the only reason five
  canes count as one object. Three sticks hanging in the air. **A lean must step less than
  the width of what is leaning, or it is not a lean, it is a gap.**
- `tor`'s peeling flake was hung off `w*fw[3]*.5`, a fraction of the item's width, instead
  of off `ox[3]`, the hashed centre of the slab it peels from. When that hash pushed the
  slab away the overlap vanished and the flake stood in mid-air, on one hash in sixteen.
  **Anything placed against a hashed part must read that part's hash.**
- `workbay` is scattered by its own design - non-blocking scenery the car drives through -
  and went in `SCATTERED`, where a model that depicts several objects belongs. A model that
  came apart does not go there, which is why the other two were fixed instead of listed.

Both faults were invisible to every other instrument: box counts, colours, heights and
footprints were all correct, and from any distance both photograph perfectly.

## Every fauna check has been measuring a world that does not exist

`city/streets.js` hands each fauna painter `ground` from `city/terrain.js` - the real terrain. The
checks hand it something else:

| tool | ground it passes |
|---|---|
| `faunasplit.mjs` (twice), `nightlife.mjs`, `reached.mjs`, `patrol.mjs`, `sealife.mjs` | `G:()=>0` - a flat plane |
| `faunanan.mjs` | a sine wave four metres tall |

So **every automated measurement of a fauna file in this repository has been taken on ground that
is not the game's**. Anything an animal works out from the real world - a goat's crag, a nest on a
roof, a shadow's footing - lands at its true elevation while `G` reports nearly zero, and every
comparison against `G` is then wrong by the height of the hill.

Two agents found the two halves of this independently on the same night. From one side, the goats
measured **52.79 m tall** on a crag and a flock that had gone down perfectly well still measured
51.72 m. From the other, an agent building snow animals found **shadows hanging 4.98 m off a 25°
hillside** - invisible to every check, because the checks' world is flat and the game's is not.

`faunanan.mjs` imports `terrainGround` now and its numbers came back sane immediately (0.25 m for a
crow, not 52 m for a goat). **The other six want the same one-line change.**

### What the one-line change turned up in the other six

Done on branch `agent-realground`. One of the six was right to be flat; the other five were not, and
switching them found two checks that had been passing on arithmetic that only worked on a plane and
one that had been **crashing** since the thirty new animals landed. Presence and absence barely
moved - over all 14,641 chunks of seed 413, exactly one claim of 107 changes (`ducklings` 12 -> 10,
and correctly: `yardAt`'s `level` test in fauna-livestock.js is the only placement decision in the
whole chain that reads `G`, and two of those duck ponds are on ground too sloped for a flat sheet of
water). **The damage was never in which animals drew. It was in every height asserted about them.**

| tool | before | after | what it cost | what it found |
|---|---|---|---|---|
| `faunasplit.mjs` (x2) | `G:()=>0`, green | `G:ground`, green | 10.4 -> 11.7 s | `ducklings` 8 -> 6 |
| `nightlife.mjs` | `G:()=>0`, **RED on main** | `G:ground`, green | 4.1 -> 18.9 s | no wider sweep - see below |
| `reached.mjs` | `G:()=>0`, green | `G:ground`, green | 3.6 -> 4.9 s | nothing; output identical |
| `patrol.mjs` | `G:()=>0`, green | `G:ground`, green | 1.5 -> 2.3 s | the ear test was measuring a hill |
| `sealife.mjs` | `G:()=>0`, green | **left flat, on purpose** | - | the sea really is at 0.0000 |
| `farmyard.mjs` | already `G:ground`, **RED on main** | green | 0.8 -> 4.2 s | no `g.world`; the topple had no age |

**1. `patrol.mjs` was asserting the height of a mountain.** Its ear test was
`k.z+k.h/2>1` - "the ear's top clears a metre" - which is a statement about the dog only while the
ground is at zero. On the real terrain the military window stands **9.48 m to 45.12 m** up and every
ear box in it tops out at **15.79 m or more** against a threshold of 1 m, so the test was satisfied
by the altitude: a dog with its ears laid flat, or with no ears at all, passed. Proved both ways -
ears dropped 22 cm with the old absolute test is **green**, and with the fix is **red** ("0 erect
ears between them, not 4"). Sampling the ground under the *ear* is not the fix either: the ear hangs
out to the side of the feet the painter sampled, so on a slope it reads 0.98 m and the two perfectly
correct dogs on Rail line -27,-36 fail. It is measured against the dog's **own lowest paw inside
1.5 m**, which is terrain-free by construction - smallest clearance 1.131 m on the flat plane and
1.131 m on the real terrain, the same number. **The general lesson: an absolute `z` in a fauna check
is a bug whatever ground it is driven with. Measure an animal against itself.**

**2. `farmyard.mjs` had no `g.world` at all**, which is the same mistake one level up - a check
driving the painters with a world that does not exist. The chain hands `g` straight to every painter
and `fauna-water.js`'s `swanAt` asks `g.world.surface(a,v)`, so this did not fail an assertion, it
threw `Cannot read properties of undefined (reading 'surface')` on the first chunk. The knockdown rig
had `world:{clear:()=>true}`, a stub that answered one question and threw on every other. Both now
get the real `World`, which has `clear()` and `surface()` both.

**3. And then farmyard found that its knockdown test was measuring nothing.** `reactions.js`
`struck()` records a knock-down at `at:g.t` and works the topple out of `age=g.t-k.at`; at age 0 the
tilt is 0, the slide is `1-exp(0)=0` and the hop is `sin(0)=0`, so **every box of a freshly struck
animal is drawn exactly where it was**. The check registered the strike and measured the same frame,
so the topple it was asserting was mathematically zero. It passed anyway - for the goats, who also
**step aside** when a car is near (0.98 m of box movement with no knock-down in it), which is the
exact failure mode the comment above that test says it was rewritten to stop. The geese dodge off
`s.hitNear`, which the test holds true on both sides, so their only car-dependent movement was the
topple, it was 0.000 m at all 112 car positions on Canal town -11,24, and the check reported that the
geese "are not wired to knocked()". **They are, and they always were.** Give the strike 0.2 s and a
goose is thrown **3.993 m against a goat's 3.991 m**; give it 0.4 s and **5.975 m against 5.973 m**.
Identical. Fixed by registering the strike `LEAD=0.4 s` before the frame that is measured, both
frames still painted at the same clock so the goat lifting its head out of the grass cancels, and by
raising the floor from 25 cm to **2 m** so that a side-step cannot satisfy a test for a knock-down.
Mutation tested both ways, which the old one could not do: `knocked()` deleted from the geese is red,
and deleted from the **goats** is red too, both at 0.0 cm.

**4. `nightlife.mjs` was red on `main` for want of faunasplit's wider sweep.** Not a ground fault -
it fails identically before and after. It swept +-26 only, and there is no Bamboo grove within +-26
of the origin on seed 413, so `panda` drew at none of the 24 hours and was perfectly correct. Twelve
of the 107 claims are in that position (`alpacas, bittern, curlew, ducklings, gannet, logTerrapins,
monitorLizard, mudCroc, panda, rabbits, redPanda, sheepdog`). `faunasplit.mjs` hit the identical wall
and solved it the identical way, so with thirty animals added at once this was always going to go red
next. It now looks again over +-60 for claims that scored zero, which is what takes it from 4.1 s to
18.9 s. `byHour` is deliberately not added to: it is a density over one fixed window, and mixing in a
second window of a different size would make "the quietest hour" a number about nothing.

**5. `sealife.mjs` is the one that is right to be flat, and that is now measured rather than
asserted.** Its ten animals are on WATER, not on terrain, so the only datum that makes a height mean
anything is the water surface - and at every one of the ~12,000 boxes they draw on a point the world
calls water, `hydrology.js`'s `waterZ` is **0.0000 exactly**. So `G:()=>0` is the sea and every height
in the file is literally metres above it. Run with `G:ground` it is green with identical counts in
22.2 s against 15.6 s, so nothing was hiding behind the plane, and every absolute height it asserts
(spout over 2.4 m, fin over 1.6 m) would only get *easier* with real ground under it - flat is the
stricter of the two as well as the meaningful one. **Two things it turned up on the way, for whoever
owns them:**
  - **The game draws these animals proud of the water.** `city/streets.js` passes `ground`,
    `fauna-sea.js` calls `G` twelve times, and at those same water points `ground()` is not zero: up
    to **0.33 m** (whale 0.24, orca 0.31, manta 0.31, jellyfish 0.33, shark 0.24) and **0.73 m** under
    the turtle, because `terrain.js` eases the land onto a soft floor near a shore rather than
    clamping it at the waterline. A terrain/hydrology question, not a fauna one.
  - The cormorant's post, the puffins' ledge and the turtle's sand are **land**, and `ground()` under
    them runs to 1.17 m, 1.17 m and 1.61 m. No assertion there reads their absolute `z`, so none is
    distorted - but a new one would be wrong on this datum.

### The other half of this: four more tools, same fault - DONE, see below

Not in the six above and not touched on `agent-realground`. They call `eventArt` directly and pass
its `ground` argument positionally, which is why a grep for `G:()=>0` misses them:

| tool | where | also fake | runtime |
|---|---|---|---|
| `wildlife.mjs` | lines 267, 316, 366, 419, 468 - `()=>0` | `world:{surface:()=>'sand'}` etc, 5 of them | **13 min a run** |
| `pigeons.mjs` | lines 46, 216 - `eventArt(s,G,b,n,()=>0)` | - | 11.4 s |
| `ducks.mjs` | line 24 - `()=>0` | - (uses the real `w`) | 25.0 s |
| `birds.mjs` | line 26 - `()=>0` | - (uses the real `w`) | 0.4 s |

All four were green then. All four are converted now, on branch `agent-realground2` - and three of
the four were green while asserting nothing whatever about where an animal stood. What that cost is
the next section.

### The other four, converted - and the seven faults that were hiding behind the plane

Branch `agent-realground2`, rebased onto `f7b5e4b`. Every number below was re-measured on that
commit after the nocturnal merge landed; the counts are identical to the ones taken before it.

| tool | before | straight conversion | after | runtime | counts |
|---|---|---|---|---|---|
| `birds.mjs` | `()=>0`, green | green | `ground`, green | 0.4 -> 0.4 s | byte-identical output |
| `pigeons.mjs` | `()=>0`, green | **RED** | `ground`, green | 10 -> 10 s | 387 flocks, 155 cats - unchanged |
| `ducks.mjs` | `()=>0`, green | **RED** | `ground`, green | 22 -> 22 s | 353 of 1061 lake chunks - unchanged |
| `wildlife.mjs` | 5x `()=>0`, 5 stub worlds, green | n/a (rewritten with it) | `ground` + real `World`, green | 242 -> 256 s | 247 caravans, 556 gummy, 104 cattle, 108 reindeer, 154 flocks - all unchanged |

"Straight conversion" is the real ground with the check's ORIGINAL assertions, which is the honest
measure of what the plane was hiding. **Presence did not move anywhere, exactly as the sweep above
predicted. Every single thing that was wrong was a height.**

**1. `birds.mjs` was already measuring the real ground, which is why nothing moved.** The flock is
drawn off `g.world.base(o)` - `world.js` `base()` samples `groundAt` itself - so the `G` handed to
`eventArt` never reaches it. Output identical to the digit on the plane and on the terrain. Converted
anyway: a check driven with a world that does not exist is wrong even where it happens not to read it.

**2. `pigeons.mjs`'s height tests were tests of a constant.** Under the plane every one of the 3,483
pigeons in the city sweep was drawn at `z` = **0.115 m exactly** - the offset `fauna-city.js` adds to
`G` - so `assert(k.z>.1&&k.z<4)` asserted that constant and nothing else, and `quietTop<.3`,
`peak>2.4`, `atPass>1.5` and `idleTop<.3` were absolute heights in the same nonexistent world. On the
real terrain those pigeons stand on ground from **-0.081 m to 33.047 m** and the old bars fail
**1,980 of 3,483 perfectly correct birds** (1,962 over 4 m, 18 under 0.1 m; first red:
*"a pigeon at 0.04 m in -10,-24"*). Measured off the ground under each bird they read **0.0958 to
0.1279 m** - the painter's 0.115 plus the 3.5 cm of jitter it puts on a settled bird, over a slope.
The per-bird window is 5 cm to 45 cm now, inside the 0.75 m bonnet that decides whether a bird can be
run over, so a quietly airborne flock can no longer hide in it. Mutation tested four ways, all red,
and **the first two were green before**: the painter ignoring the ground (`h=0`) is red at -0.946 m;
the flock floating 90 cm is red; the startle pinned to "now" is red at 0.12 m as the car draws level;
the lift held at its peak is red.

**3. `ducks.mjs`, and the datum a water animal is measured from.** Same fault - `assert(k.z<2)` - and
**216 of 13,083 ducks** are drawn at 2 m or more because their lake stands up to **2.799 m** up (first
red: *"a duck 2.2 m up in -4,213"*). The question that raises is the one `sealife.mjs` left open
above: against what does a duck's height mean anything? **The ground, not `waterZ`.** `third.js` draws
no water plane - *"a chunk's water is PAINTED on the ground mesh, flat at the terrain height, and only
the swell sheet over it moves"* - and `swimTop()` floats a swimmer off `this.gnd(x,y)` for exactly
that reason. So `ground()` IS a lake's visible surface and `hydrology.js`'s `waterZ` is the level that
**shaped** it: under those 13,083 ducks `waterZ` runs 0.000 to 2.640 m and `ground()` 0.000 to 2.799,
the gap being `terrain.js` easing the land onto the waterline. Against its own ground every duck in
the world reads **0.120 m, to the millimetre, on every chunk** - terrain-free by construction, because
`happenings.js` samples `G` at the very point it draws the bird on. Mutation tested both ways, both
green before: the painter ignoring the ground is red, and a duck 60 cm up - a gull, and comfortably
inside the old `z<2` - is red. *This also corrects the sealife note above: those sea animals drawn
"proud of the water" by up to 0.33 m are proud of `waterZ`, which is not a thing a player can see.
Against the mesh they are actually on, they are on it.*

**4. `wildlife.mjs`: the camel was asserting the height of a dune, exactly as the dog asserted the
height of a mountain.** `assert(Math.max(drawn.map(k=>k.z+k.h/2))>2.3)` - "it must be taller than a
deer". On the sand this caravan crosses, which stands **9.90 m** up, that reads **12.01 m** against a
bar of 2.3: the dune satisfies the test and a camel with no legs, no hump or drawn flat sails through
it. From its own lowest box to its own highest a camel is **2.37 m** on the plane and 2.37 m on the
sand, the same number. Mutation tested: drop the hump, neck and head by 50-70 cm, leaving all four
legs and every count intact, and the new test is red where the old one reads 12.01 m and could not be.

**5. And grouping an animal's boxes by proximity alone is not enough.** `eventArt` paints the whole
chunk - 41 boxes on that one, 8 of them camel - and the nearest-body rule attached **three boxes of a
dune feature 25 m away** to camel 0, which then measured 3.78 m instead of 2.37. It still PASSED, and
would have passed with a legless camel. On the plane it was invisible, because everything in the chunk
stood at zero. Grouped by the camel's own four colours it is 2.37 m on both grounds.

**6. The reindeer's antler test went red on four correct animals the moment it was given real ground,
and the CHECK was the bug.** `assert(Math.min(horn.map(z)) > Math.max(bodies.map(z+h)))` compares the
lowest antler in the whole FILE against the highest body in the whole file. A file of four crossing
real snow is spread over a hillside - measured, **5.36 m** of body height inside one file - so the one
at the back has its antlers below the leader's shoulders. **Fails 4 of 40 files on the real ground and
0 of 40 on the plane.** Each animal's six pieces against its own back is the assertion that was meant,
and it holds on either ground. Mutation tested: one tine deleted is red, and an antler dropped to the
ankles is red at *"an antler at 1.04 m on a reindeer whose own body tops out at 2.24 m"*.

**7. Three "spread" tests were measuring the field instead of the animal.** A spread of raw `z` taken
across several animals standing in different places is the spread of the ground plus whatever the
animals are doing, and on a plane it is only the second. **A difference of absolute `z` is the same
bug as an absolute `z`, with a subtraction in front of it.** Measured on the real terrain:
  - the **cattle**'s "some have their heads up": widest raw head spread **4.03 m** against a bar of
    0.3, with **4.01 m of terrain across one herd** of five cows scattered over 28 m of field. Five
    cows all grazing head-down pass that comfortably. Against each cow's own back the narrowest real
    spread is 0.580 m, and every cow head-down is red at **0.089 m**;
  - the **sheep** the same: raw face spread to 1.25 m with 0.77 m of terrain under one flock, 0.514 m
    against their own fleeces;
  - the **gummy bears**' hop: raw 0.492 m against 0.448 m of real lift. The five bears happen to sit
    on 6 cm of slope in the one chunk this check draws, so nothing was hiding here - but the bar is
    0.2 m and 20 cm of hillside would satisfy it with five bears frozen solid. Lift set to zero is red
    at *"every gummy bear is the same height off the ground (0.42 m to 0.42)"*.

**8. And a measurement that was taken, rounded to the millimetre, and thrown away.** `wildlife.mjs`
collected every cow leg height into `const heads=new Set()` under the comment *"A cow is a thing that
stands still: the deer are what moves, so if these ever walk, both read alike"* - and **nothing ever
read that Set**. The sentence was never tested at all. It is a live assertion now - the legs in the
same place 36 s later, and something about the animal moved - and making the cows walk is red.

**9. Every flock of sheep in castle country was four sheep, two of them painted twice.** Found while
converting rather than by the ground, and the only one of the nine that is a fault in the game.
`fauna-herds.js` placed six sheep with `(i*7)%4` across and `((i*5)%4, (i*3)%2)` along, and **both of
those repeat before `i` reaches six**: sheep 4 landed on exactly the same x, y and z as sheep 0, and
sheep 5 on sheep 1. Two coincident pairs z-fighting in the grass, in all 154 flocks, on three seeds.
Nothing saw it - the count test asks for six BOXES and got six, the clump test reads the **widest**
spread rather than the narrowest gap, and the height tests read `z`. `i%3` across gives three columns
that do not repeat against the four rows along, so the six pairs are distinct and the clump is the
same 5.3 m it was. The check counts distinct **places** now and is red on the old arithmetic.

**The general rule, now the third time it has had to be written:** a fauna check may not read an
absolute `z`, and may not read a spread of `z` across animals standing in different places either.
Measure a part against another part of the **same animal**; where you must use the ground, use the
ground under that box; and when you pull an animal's boxes out of a chunk, select them by the
animal's own colours, because `eventArt` paints everything and on a flat plane somebody else's box is
indistinguishable from your own.

## What faunanan was actually asserting, and the five things wrong with it

It had been red on `main` all night - three separate agents reported it and each named a different
animal, because it aborted at the first failure and the first failure depended on sweep order. Run
per-claim it reported nine. None of the nine was a bug in the animal it named; all five of these
were the check:

1. **No opt-out at all.** It demanded every animal be knocked down by a car. A whale, a jellyfish on
   open sea, a bat eight metres up and a puffin on a ledge are none of them reachable, so it was
   permanently red. Fixed with `// UNREACHABLE: <name> - <reason>` lines the check reads **and then
   verifies**: if a car can reach a declared animal after all, the declaration fails. That is what
   makes it an opt-out and not a suppression list - and it matters, because a dead `knocked()` call
   hid in the crows for weeks precisely because nothing ever tested the claim of being out of reach.
2. **It demanded the box count be equal.** Too strong one way (a bird's wings only exist in flight,
   and a car puts a flock up, so a pigeon flock honestly draws 45 leaving and 27 standing) and
   useless the other. The real fault, found three times in one night, is always a **loss**: a turkey
   knocked over drew a smaller fan, a litter of piglets was fewer piglets. An animal may GAIN boxes
   when hit and may never lose them.
3. **It counted wakes as anatomy.** Every surface effect here is a sheet 3-4 cm thick lying on the
   water and every one correctly stops when the animal goes down - a dead otter makes no ripple.
   Excluded by shape, **classified from the standing pose and carried across by index**: a flattened
   46 cm lava lizard is indistinguishable by shape from a ripple, and judging each set on its own
   reported it as losing half of itself.
4. **It measured height above one shared floor.** Meaningless for a flock spread over fifty metres
   of crag. Each box is now measured above the ground under that box.
5. **It took the first instance of each animal it met.** The seal has two forms - hauled out on a
   rock, where its file says it goes through `knocked()`, and in the water, where the file says it
   "is not a body at all". The sweep met a swimming one first, so the check drove a car at a wake.
   It keeps eight instances of each claim now and tries them until one answers. **Third time tonight
   the variant trap has cost something**, after the eddy buried on one bank only and the tor whose
   flake floats on one hash in sixteen.

And a sixth, smaller: an animal already flat cannot get flatter. A crow stands 0.25 m and lies 0.29 m;
below 0.45 m the height test stands down and says so, and the strict displacement test carries it.

### The four real bugs underneath, now fixed

Once the check was asking the right questions it found genuine faults, all the same shape - **a part
that stops being drawn when the animal goes down**:

- the **swan**'s two raised wing plumes (`i===0&&!down`): a swan run over lost its wings;
- the **magpies**' two feet (`!down&&!air`): a knocked bird with no feet;
- the **otter**'s pale throat and both forepaws, which only existed in the upright pose, so being
  knocked over switched poses and deleted three parts of the animal;
- the **crows**, whose fix earlier the same night was still wrong. The flee was a pure function of
  distance and **saturates at 40 m**: measured, the mob is 3.10 m up whenever a car is anywhere
  within forty metres, and only comes below a van's roof at sixty. Raising the height gate from
  1.5 m to 2.6 m changed nothing, which is how the distance ramp gave itself away. It is clock-driven
  now - the flush takes 0.62 s from the moment a car comes inside 26 m - so for that first half
  second the birds are still inside a bonnet's height and a quick driver gets a crow.

**If you write a flee, the ramp must be driven by a clock, not by distance.** "The animal is low" and
"no car is near" must not be the same statement. This is the third time that exact sentence has had
to be written.

## An animal can be perfectly placed in a chunk nothing ever paints

**The chain in `city/fauna.js` is reached from exactly one place, and that place skips two whole
families of chunk before it gets there.** `city/streets.js`:

```
if(b.hw||b.hw2||b.lake)continue              <- every chunk whose zone is water
...
if(b.north){northCoast.life(...);continue}   <- every chunk of the scenic route
...
if(d<125&&this.count<4100)eventArt(this,g,b,n,ground)
```

So no fauna file has ever drawn anything in a `lake` chunk or a `north` chunk, however good its
predicate is. Measured on seed 413, the zones where **no animal is possible**: Open ocean (1,908
chunks), Lake (857), The Sound (357), Kestrel Canyon (144), Whale Sound (144), Driftwood Cove (120),
Peach Hollow (96), Vermilion Narrows (96), Starfall Basin (96), Juniper Ranch (84), Giant Fern Park
(84), Cypress Cliffs (57), Cathedral Woods (48), Heron Summit (45), Port Luma (36), Alder Lake (30),
Moss Landing (24), Glasswater Falls (24), Windward Downs (24).

**What it cost, and why nothing said so.** A herd of bison was written into Starfall Basin, Windward
Downs and Peach Hollow - three zones that between them had not one living thing in them, which is
exactly why they looked like the right answer. It scored 22 chunks in every sweep taken of it and
`tools/faunasplit.mjs` listed it **by name** as healthy. It would have drawn **not one box** in the
game. All three are scenic route.

The check could not see it because it is the one thing in this repository that reaches the painters
**without going through `streets.js`** - it calls the chain itself, chunk by chunk, which is the
whole reason it can count per claim. A measurement taken upstream of the gate cannot see the gate.
It was found by driving to a chunk the check had named and looking at an empty hillside.

**The fix is in the check**, not in one animal: `faunasplit.mjs` now applies the same two `continue`s
the game applies, so a zone the game never reaches scores zero there instead of scoring well. It
fails nobody - every claim in the chain still draws in a reachable chunk - but it corrects some large
overcounts, because a water bird on the zone called `Lake` has never once been drawn there:
heron 84 -> 18, kingfisher 92 -> 18, swan 100 -> 11, dragonflies 34 -> 5, pelican 338 -> 142,
seal 242 -> 84, skein 135 -> 48. Mutation tested both ways.

**The general rule: a check that calls the thing directly is measuring the thing, not the game.**
That is usually its strength - it is what lets `faunasplit` count per claim where a box count cannot.
It is also exactly where a gate upstream of it becomes invisible. Before trusting any such check, ask
what the real call site does *before* it calls, and make the check do the same.

**Two smaller ones from the same pass, both found only by looking:**

- **An animal needs ground it could stand on, and `clear of items` is not that.** A spot can be
  clear of every lane and every item and still be a cliff face. The worst elk in the world had boxes
  **ten and a half metres** below the ground at their own footprint - standing at the foot of a cliff
  with its head inside the rock. The herds never had to solve it because a polder and a meadow are
  flat. Score candidates for levelness over the animal's own footprint, and for a GROUP test each
  member where it stands rather than holding the centre to the whole herd's span - the second is
  asking the same question twice and refusing the second time (it cost the elk 13 chunks of 26).
- **`wet()` is false on ice.** A ring of musk oxen stood in the middle of a frozen river, beside the
  road, perfectly level, perfectly clear of the lanes and of every item, and no check could see it.
  `surface()` returns `ice` there, not `water`. If an animal must be on dry land, say so about the
  surface and not about the water.

## A fix can be correct when it is written and wrong when it lands

The large-mammal agent found the water gate independently - the fourth agent to find it -
and fixed it **in `tools/faunasplit.mjs`**, by teaching the check to apply the same two
gates `city/streets.js` applied, so it would stop crediting animals with chunks the game
never paints. That was the right fix for the world as it stood, it was mutation-tested
both ways, and it corrected large overcounts: heron 84 -> 18, kingfisher 92 -> 18,
swan 100 -> 11, pelican 338 -> 142, seal 242 -> 84.

By the time it landed the gate itself had been fixed. Lake and north-coast chunks reach
`eventArt` now, so a check that gates them out would **hide animals that genuinely draw** -
the overcounts it corrected are no longer overcounts. The change was reverted and the
animals kept.

**Two agents fixing the same fault at different levels is not duplicated work, it is a
merge hazard.** The one who fixed the cause and the one who taught the check to live with
the cause both did good work, and only one of them can land. Before taking a fix from a
branch, check that the thing it is working around is still there.

## Ask the narrowest claim first

`city/fauna.js`'s CHAIN order is a resource, and this cost two separate waves of animals.

The chain is asked in order and the first file that claims a chunk wins it. A file written
last measures its counts against a world that does not yet contain the files landing beside
it - so **an animal can be measured at five chunks when it is written and draw in zero by
the time it lands, with every check green**. It happened twice in one night:

- `logTerrapins` and `lilyFrog` fell to **zero** - five files now want a chunk whose surface
  is water and is not a lake, and there are only a few dozen in the world;
- `bison` fell to **zero** and `mustangs` with it - the desert is crowded and `bigFauna` was
  last, with 63% of what its predicates accept (264 of 420 chunks) taken by something
  earlier: the camel caravan 45, the jackrabbit 28, the deer fallback 28, the coyote 27.

Changing the residue does not fix this, and trying three free residues in turn is how you
learn that: each one simply starves a different animal in the same file. **The fix is the
order.** `herpsFauna` and `bigFauna` are asked early now, on the rule the chain should
encode: a half-sunk log in a canal and a bison wallow are narrower things than damp ground
or rural grass, so they get first refusal, and the animals with hundreds of eligible chunks
lose a handful they will not miss. Verified: `wildlife.mjs`'s pinned herd counts are
unchanged, and all 117 claims draw.

Note that the broadest claim in the game - the deer fallback, which takes any rural chunk
nobody named - is still FIRST, which is backwards by this rule. It is left alone because
`wildlife.mjs` pins its counts exactly and moving it would re-deal a large part of the
world; it is the reason `herd()` needs an explicit exclusion for every new biome, which is
how the panda came to draw in 0 of 2,809 chunks.

## The flat plane was also hiding a flaw in the check that replaced it

`faunanan.mjs` tells a surface effect (a wake, a ripple) from anatomy by shape: a sheet under
5 cm thick lying within 10 cm of the floor. It took that floor as the lowest point of the
whole claim - which is correct for one animal and wrong for a group, because **a raft of
coots spread over twenty metres of rolling lake bed has one floor and several heights**. The
wake of a bird on the high side sat more than 10 cm above the raft's lowest point, was
classified as anatomy, and a painter correctly dropping a wake when the bird went down then
looked like a limb disappearing. Four boxes of coots and one of a grebe, reported as losses
that were not losses. Nothing was wrong with either animal.

It now asks the real terrain under each box's own position, which is exact and needs no group
statistics - **and that only became possible the same day**, because until the checks were
given the real ground there was no terrain to ask. The group-floor heuristic was the best
available on a plane. One fix enabled the other.

## A surface test can tell you the ground is soft. It cannot tell you the place is a cliff.

`Twin Forks` and `Copper Hollow` are 90% grass by `surface()`, rural, level by every test the
damp-ground predicate could run - and they are the headwaters below Snowcap Divide: a 57%
grade of rock slabs and conifers at 38 m with the snowline above them. They were taking 15 of
35 lapwing chunks and 10 of 29 marsh harriers, which is where half of two wading birds in this
world had been put. Found by driving there and looking; no number would have said it.

They stay in the water list, because a headwater pool is a fine place for a grebe. It is the
damp MEADOW that they are not.

## Two animals, two files, one name

A canal otter and a bank otter were written the same night by different agents, and
`faunasplit` refuses a name claimed twice - rightly, because the chain asks the files in order
and the second would silently never draw again. The bank otter landed first and kept the name.

The second was NOT deleted and NOT left behind a dead `false&&`: it is **a mink** now, which is
honestly what that painter draws - a single low back with no legs sculling a canal, hauling out
every 22 s - and every dimension is scaled by **0.68**, so the two are told apart by size as
well as by behaviour. Two brown mustelids at the same size would have been the collision again
in a form no check can see.

## A chunk that changes species over the clock

`city/fauna.js` stops at the first painter that returns a NAME. A claim that draws nothing
for part of its cycle and returns `false` hands its chunk to the **next painter in the
chain** - so the chunk changes animal over the clock. Measured on seed 413 within +-26: a
wood that is badgers for 25 seconds and **wild boar** for 9; a canal bank that is a beaver
for 38 seconds and a **grebe** for 13.

**97 such chunks before the mid-cycle audit, 57 after.** Every one of the 57 remaining is
driven by a claim earlier in the chain that still gates - fox 7, boar 4, raccoon 2, lynx 2,
mustangs 2, and four others.

This is a third consequence of the same fault, after the two already recorded: an animal
that draws nothing was never passed to `knocked()` (so a car cannot hit it), and now, an
animal that draws nothing gives its chunk away to something else. Both follow from the same
line of code.

Twelve of the eighteen were fixed by replacing a one-way clock with a **there-and-back leg**:
the group runs its stretch, halts, turns and runs it back, so it is always drawn and always
keyed. Four claims in `fauna-herds.js` now share one `leg()` helper in place of four separate
clocks. The six left are deliberate and each now says why beside the code: the heron and the
pheasant empty the water only when a car comes and their climb is drawn in full; the grebe,
the water vole, the shark and the cormorant are animals whose identity IS vanishing, and each
leaves a mark - rings, a swirl, a wake - rather than nothing.

### Three faults found while fixing them that nothing was looking for
- **The beaver's gnawed stump was never drawn at all.** Its own comment calls it "the one part
  still there when the beaver is in the water" and it sat *after* the gate. It also went
  through the beaver's own `put()`, so a car hitting the beaver dragged a tree stump three
  metres uphill and a metre sideways.
- **Half the swan pairs glided stern-first**, wake in front, because `dir` turned the travel
  and not the bird.
- **The coyote teleported 61 m** at the far side of its lap.

### And a colour can change in the same slot
A probe that compares the **sequence of box colours by index** between a standing and a
knocked animal caught a squirrel whose box #1 came out ginger standing and dark knocked -
same count, same order, different thing in slot one. `faunanan` compares positions and cannot
see that. The remaining known case is the `weasel`, 13 boxes reared against 16 bounding; it
*gains*, which the rule permits, and it is the `ermine` fault in another file wearing a hat.

## A probe reports. A check asserts. Promoting one means adding the assertion.

`tools/hangs.mjs` was promoted into `tools/` from a probe, landed, and recorded as passing -
because it printed `1 of 114 claim(s) hang off the terrain` **and exited 0**. It had no
assertion at all. The run that promoted it was called a PASS on the strength of that exit
code, by the same person who had spent the night digging exactly this fault out of five other
checks.

The claim it was naming was real: the `rats`' tail is as long as the rat and reaches two
thirds of a metre behind it, outside the 0.6 m footprint `stand()` samples, so on falling
ground it hung **0.51 m** in the air. Note that widening the footprint would have been the
wrong fix - `stand()` takes the HIGHEST ground in it, so a wider search lifts the whole animal
further. The tail follows the ground under the tail, downwards only.

## A state nothing ever draws is a state nothing can check

Zero health is a state every vehicle in this game can be in, and until 2026-12-30 nothing in
`tools/` had ever built a vehicle in it. Fifty-seven vehicles, nine `hp<=0` branches across five
model files, and every one of those branches changed one colour and nothing else - so every wreck in
the game was its own showroom model painted grey, and the whole suite was green.

It is worse than a missing check, because of how the 3D view caches. `city/third.js` `carMesh()`
built every body with `hp:100` FORCED into the object it handed the model, and hp was in neither
`carGeo`'s key (`model|paint|who|cop`) nor `cars`'s. So in the view the game ships in, a destroyed
vehicle was not even grey: it was served back, for the rest of the session, the exact mesh it was
born with. Three separate things had to be wrong at once and each of them individually looks
harmless.

**The general lesson.** Ask of any state a thing can be in: does a check ever CONSTRUCT it? Not "is
there a check near this code" - construct it, and compare the thing with itself in the other state.
`tools/wrecks.mjs` does that for every vehicle, and the comparison is what makes it impossible to
fake: it does not know what a wreck should look like, it only knows that it must not be the showroom
model. The same question is worth asking of every other state in here that only one branch of one
expression distinguishes.

**And a cache key is part of the model.** A transformation applied inside a draw call is invisible to
a cache that does not key on the thing that triggers it, and the failure is silent, intermittent to
the eye, and looks like a drawing bug rather than a cache bug. If you add a state that changes what
a model draws, find the caches on the way to the screen before you believe the picture.

## An aircraft's collision body is 1.9 m wide and its wing is 9.78 m

`city/physics.js` `car()` builds every vehicle's collision body out of `p.w`, and for a plane `p.w`
is the FUSELAGE - 1.9 m, giving three discs 0.93 m across. The wing is 9.78 m tip to tip and a
helicopter's rotor disc the same. So the outer four metres of each side has never had any collision,
and a plane could be flown past a skyscraper with three metres of daylight on the nose with its wing
inside the wall - no damage, no sound, nothing in any log.

It survived because of how the question gets asked. "Do aircraft collide with buildings?" has the
answer yes - `city/game.js` runs the same `o.block` loop for them - and a test flown straight at a
tower passes. The fault is only reachable by flying PAST one. A check that aims at the middle of a
thing can never find an edge that is missing.

`p.w` and `p.l` are the numbers the physics knows; the drawn shape is in `city/models-v-*.js` and
can be much bigger (a wing, a rotor, a crane jib, a bus's mirrors). Anything that wants to know how
much room a vehicle takes up has to say which of the two it means, and `tools/airframe.mjs` is the
pattern for keeping the second honest: measure it off the model and fail when the two drift apart.

## A check that walks 12 chunks cannot find a fault at chunk 18

`tools/geography.mjs` is the most careful instrument in this folder for along-road gradient. On the
tree of 2026-12-30 it reported the worst road gradient in the world as **40.33%**. The real worst was
**376%**, in a place it had never stepped. Nothing was wrong with how it measures. Three things were
wrong with where:

- **`CORE` is 12 chunks round the origin.** The fault Robert photographed is at chunk j=18. A sweep
  that stops at 12 is green about a world it has not seen, and it looks exactly like a pass.
  `tools/abutment.mjs` records the identical lesson from the other end - its first version swept 26
  chunks and the canyon it was written for was 64 out.
- **It walks the city's logical lattice** (`alignment.js project`). The hand-authored regions put
  their roads somewhere else entirely - a perimeter ring at `edge(x,y)<6.6`, a main line that wanders.
  Walking the city's streets never steps on either.
- **It drops runs under 140 m** (`SMOOTH+60`), and a road that ends at a cliff is a short run.

**So state what your sweep covers, and then make the check assert it.** `tools/roadgrade.mjs` does
not describe its coverage in a comment: it takes `scenic.js north()` - the region's own statement of
which chunks are its - and fails if any of them is outside a swept box. Mutation tested by shrinking
the sweep to the city: red, naming chunk -6,18.

## Grip and paint are two statements, and gating one of them is a worse bug

`city/ground.js` paints the asphalt. `city/world.js surface()` decides what the wheel feels. They are
held in agreement by convention, not by construction - `ground.js` says so in its own note at the top
of the file ("making the surface follow the paint instead would be a change in world.js").

So a gate that stops calling a steep patch `'road'` and does nothing about the paint leaves painted
asphalt the car slides off: ice the player cannot see, which is worse than the cliff it replaced. Any
rule about where a road may be must go through BOTH halves. In the three hand-authored regions that is
`surface()` and `block()`, which is what the chunk is painted from, and the splitter that does it
lives once, in `terrain.js drivableRuns()`.

## One concept, three files, three export names

Handing a function to three region modules by the same setter name (`useRoadworthy`) fails
`tools/exports.mjs` immediately: *"Identifier has already been declared", blank page, no stack trace.*
It is right to. The setters are `useCoastRoadworthy`, `useMesaRoadworthy`, `useFrontierRoadworthy`
now; the FUNCTION is one function in one file, which is the part that matters. Worth knowing before
you reach for the `useGround`/`useBase` handover pattern for more than one consumer.

## A teleport that does not stick is itself a measurement

`node tools/look.mjs --at -264,867` reported the car at **861** - six metres downhill, before a frame
of input, because the ground there was a 78% face. The world had been saying "this is not drivable"
to anything that cared to read the `where:` line of its own screenshot.
## The camera was not inside the mountain, and the fix was one `!` away from the diagnosis

Robert, with a photograph of the Chase view in a mountain tunnel: *"I somehow got stuck inside the
mountain because I went in through this entrance."* The frame was the mountain's flank, switchback
roads spiralling over it, and no car anywhere in it.

The first diagnosis was that the EYE was inside the hill - the fault `city/eyeline.js`,
`eyeBack()` and `tools/camclear.mjs` all exist for, and the one the zone label and the big flat
grey triangles look exactly like. It was wrong, and measuring it took one probe: the Chase view's
eye at that spot stands at 261.5 m with the ground under it at 11, so it clears the mountain by a
quarter of a kilometre, and the Behind view photographed at the same coordinate shows the car, the
road and the portal ahead perfectly. The eye was never the problem. **A family resemblance is not
a diagnosis.** Reading the uniforms in the running game took a minute and said the opposite of what
the picture suggested: `uOccN` 4, `uOccK` 0.9, `uCut` **0**.

The real fault was one character in `third.js drive()`:

    this.cut.uCut.value = on && !m ? r*ck[i] : 0

`m` is how many occluder BOXES were faded. The line reads "a box was found, so a box was what hid
you", and the comment above it said so outright: *"A hillside has no box to fade, so that alone
still gets the old porthole."* In a tunnel both are true at once - four rocks and a cornice stand
in the line AND fifty metres of mountain stands behind them - and `!m` switched the only cut that
can touch the terrain OFF at exactly the moment it was needed. The rocks dithered away; the
mountain did not.

`hidden()` could not have answered the question either way: it returned one boolean for "something
is in the way" and short-circuited with `if(any)return true` before it ever walked the ground, so
nobody downstream could know whether the ground was one of the things. It now walks the ground
first, keeps the answer in `this.occLand`, and drive() turns the cylinder on when the GROUND was in
the way, boxes or no boxes.

**Two numbers worth keeping.** The ground walk ran `for(let s=3;s<=42;s+=3)` while the cut it earns
is bounded at `CUT_REACH=50` measured ON THE GROUND - and `s` walks the 3D line, so in Chase the
test looked 31 m out and the cut removed 50, and in Overhead the test reached a sixth of what the
cut could take. It is now `CUT_REACH/ch`, which is the same distance by construction. And the
corridor itself was a vertical-walled column taking everything above the car for fifty metres: it
is now bounded above by the line of sight too, offset by a car radius in both height and distance
because the ray to a car's near-bottom corner runs lower than the ray to its centre. Pinning it to
the centre instead sliced the nose off the car in the first photograph of the fix. Measured at the
gorge crossing in `throughground`, that bound is the difference between 5,130 stippled blocks and
2,922 - a band up the screen against a window beside the car.

### `tools/tunnelsight.mjs`, and what a check for this has to be

A check that drove every portal and asserted the car came out the far end would have been GREEN on
the build that produced his photograph. The car was always fine - it did the 575 m at up to 114 mph
without leaving the ground. What had stopped was the picture, so the check is a pixel one: three
frames at one pinned camera (everything hidden; everything but the car; nothing hidden), the car's
silhouette taken as the difference of the first two, and the question is how much of that silhouette
still shows the car in the third. Robert's spot scored **0.000** before and **0.68** after; the
twelve buried spots now run 0.622 to 0.726, capped near 0.75 because the cutaway keeps one pixel in
four, and six controls out on open ground run 0.80 to 0.96.

Four things it cost to get there, all of them the same shape - *the measurement was of something
other than what it was named after*:

- **Hiding a mesh does not keep it hidden.** 491 meshes hidden, 121 of them visible again 1.2 s
  later, because the game's own loop streams them back between the hiding and the shutter. The
  "car on its own" picture had the whole mountain in it. The fix is to force the choice inside a
  wrapper round the renderer's `render()` and put it straight back afterwards, which no amount of
  sleeping can defeat. `tools/throughground.mjs` gets away with the simple version only because it
  shoots almost immediately.
- **`third.js` records each view's rectangle in the RENDER BUFFER's pixels, not the picture's.**
  The governor had the buffer at 1024x570 inside a 1280x713 canvas, so "where the camera says the
  car is" and "where the silhouette is" disagreed by exactly 1.25 and the check failed on a frame
  that was right. Read the rectangle AFTER forcing the resolution, never before.
- **The HUD is not one element.** A list of ids that do not exist in `index.html` hides nothing,
  silently, and the lap clock and the frame-rate readout then move between the three pictures and
  are counted as the car. Hide everything in `#game` that is not the 3D canvas, and assert that
  more than a couple of things were hidden.
- **The control has to be somewhere a control can exist.** A tunnel MOUTH is not open ground - it
  is the end of a cutting with its own walls and its roof pieces starting overhead, and the car is
  genuinely half behind them there (measured 9% and 31%, with the car plainly visible in both
  pictures). A fixed distance out from the massif landed on open WATER on one seed, where there is
  no car mesh at all. The control is now searched for: the first point on the tunnel's line that
  is clear of the mountain and is dry land.

### And a ceiling no mutation can reach is not a check

`throughground.mjs` had to change, because both cuts now run at its spots and one picture can no
longer tell the earned cylinder from the box holing the ground. Each is switched off in turn at the
moment of drawing and photographed alone, which also pins the original fault more exactly than
before - mutated back, the box-only picture goes to 6,085 and 10,117 blocks while the cylinder's is
untouched. The new bound on the cylinder was first written as 9,000 blocks, and the unbounded build
sailed straight under it at 5,130. **The mutation is what sets the number, not a round figure that
felt safe.** It is 4,000.
## Fifty cubes, and not a cube on the screen

Robert, with four Smashy Road screenshots: *"i want our explosions to look cubey and vibrant and
charmingly detailed like the ones in my smashy road screenshots."*

`tools/explosions.mjs` already asserted that the fireball is cubes. It counted them out of air.js's
source - fifty, in four cohorts, four colours, four lifetimes - and it passed on every build Robert
was objecting to. It was right about all of it. The cubes were drawn in the generic particle mesh,
which is `new T.InstancedMesh(BoxGeometry, new T.MeshBasicMaterial(), FX_POOL)` with one colour per
instance: **all six faces of a box come out the same value**. Add a tumble on three axes and a cube
reaches the screen as a flat rotating silhouette. Fifty cubes, no cubes visible.

Every box elsewhere in this world reads as a block because `Mesher.drawBox` BAKES the face shading
into the vertex colours - top at full, the x faces at .66, the y faces at .84 - and the particle
mesh is the one place in the game that does not go through it.

**The general lesson, which is not about explosions.** A check that reads the source can tell you a
thing was BUILT. It cannot tell you the thing is VISIBLE, and those are different questions whenever
the drawing path differs from the building path. `tools/explosions.mjs` and `tools/cubeboom.mjs` are
both right and neither replaces the other: one asks what the code makes, the other photographs what
reaches the player. Where a feature has its own renderer, it needs one of each.

**And the trap on the pixel side**, which cost two attempts. The obvious measurements are worthless:
"count the distinct colours in the explosion" passes on a soft glow with room to spare, and "count
separated luminance bands" measured 5-11 on the cubes and 0-11 on the old build depending on which
frame you caught, because an alpha gradient walks through every band there is. What works is asking
for the MECHANISM: a flat-shaded cube of colour C puts C, C*.84 and C*.66 on the screen at the same
time, and a gradient, a sprite and a sphere do not. Zero of those triples on the shipped build, two
to four on the new one, at both places, on every run. Same family as `seesolid.mjs`'s header - a
counter that looks right and measures nothing.

**A difference mask needs a still world.** `cubeboom.mjs` isolates the explosion by differencing
against a frame taken before the bang, which means anything that moves counts as explosion. Three
things had to go before the number meant anything: fifty-four moving cars and their tyre tracks
(19,000 pixels in half a second), slow motion switched on AFTER the baseline rather than before it -
main.js pulls the camera in for it, and that alone painted 32% of the frame - and finally the Old
town crossroads itself, whose market crowd moves 12,000-15,000 pixels with nothing going off. It
failed one run in three there, never about the explosion. The answer was a quieter road and a tight
bar, not a busier road and a loose one, plus a settle that RETRIES until two frames agree.
## `vw` is the long side of a phone that has been turned over

Robert: *"also ensure that this game still works on mobile even if its rotated horizontally, right
now it looks kinda gltichy when its horizontal."*

Everything in `tools/` that drives a browser drives it at 1280x800, and the two checks that make it
a phone - `thumbreach.mjs` and `crewhud.mjs` - only ever asked for PORTRAIT viewports (390x844,
360x640). A landscape phone is not a narrow screen and it is not a desktop. It was the one shape
nothing had ever looked at, and four things were wrong in it at once. Measured at 844x390 in touch
mode, `tools/sideways.mjs`:

| | |
|---|---|
| `#status` 738,206 92x68 · In/Out 776,238 54x36 | the button drawn **inside** the speedometer |
| on foot: In/Out 776,132 · Jump 607,232 | the button row came apart, both marooned in the look pad |
| `#tsteerHint` 305,228 233x23 | the steering caption dead centre, printed over the car |
| `#points` 14,9 132x96 · `#radarWrap` 14,83 77x106 | the minimap over the score block (both ways up) |

**The arithmetic the stylesheet does not show you.** `clamp(79px,11.9vw,108px)` is 46 px on a phone
held upright and 100 px on the same phone held sideways - `vw` is the SHORT side in portrait and the
LONG side in landscape, so every vertical offset written in `vw` grows by a factor of two the moment
the phone turns, on a screen that now has less than half the height to spend. `city/main.js` already
states the rule for the thumb pads ("in pixels off the screen's shorter side rather than a
constant"); CSS says it with `vmin`, which is identical to `vw` in portrait, so nothing upright
moves by a pixel. **A vertical offset in `vw` is a bug waiting for somebody to rotate their phone.**

**And every size breakpoint in `city/city.css` is `max-width`.** An 844 px wide phone escapes
`@media(max-width:730px)` and `@media(max-width:550px)` entirely, so turning it sideways makes the
HUD text BIGGER (11 px against 10) on a screen with 54% less height. The short-screen block,
`@media(max-height:540px) and (pointer:coarse)`, is where a phone on its side gets the phone sizes
back.

**A percentage and a pixel stack in the same corner cannot stay apart.** `#capture` was at
`bottom:25%` while the button row, the speedometer and the captions above it were a stack of pixels
from the bottom edge; at 375x667 the alert landed 8x14 px under the Jump button. Same mistake as the
`vw`, one level up.

**And the fault that was not landscape at all.** `#tfoot` (the thumb pads) is `z-index:4` and
`#touch button` was `z-index:2`, with `#touch` at `z-index:auto` so it is not a stacking context and
its buttons compete with `#tfoot` directly. On foot, `elementFromPoint` at the In/Out button's own
centre (349,635 at 390x844) returned `div#tAim.pad.aim`: the LOOK pad swallowed every tap aimed at
In/Out and at Jump. That is the fault Robert reported for In/Out in a boat, in the one state the fix
for it did not reach - and `thumbreach.mjs` was red on it at `2d404ac`, the whole time, because

**a selector that matches nothing is the quietest way for a check to stop checking.**
`thumbreach.mjs` censused `#tfoot .stick`; the controls became `#tfoot .pad` when the sticks turned
into half-screen pads, and nobody moved the selector. Its "0 sticks, not 2" assertion never showed,
because the z-index failure above it kept the check red anyway. Two faults hiding each other, in a
check written to find exactly this class of thing. It now measures 14 controls instead of 10.

**A check can do the job of the thing it is testing.** `sideways.mjs` dispatches `resize` at every
viewport. `placeMap()` has always run on resize. So with the ResizeObserver taken back out of
`main.js` on purpose - the mutation for the minimap fault - the check stayed GREEN: its own resize
was re-placing the map. The fixture now grows the score block AFTER the resize has settled, with
nothing following it that can rescue the map except the observer itself. A mutation that does not go
red is the only way to find that out, which is why every one of them is run.

## A number that is `48 - 2 x` the one you are changing is the one you will miss

Widening the carriageway (Dec 30 2026, `city/roadwidth.js`) meant finding every place the old half
width lived. Grepping `6.6` finds the easy half and a pile of false friends - a poly tunnel is
6.6 m long, the Fuelcarrier accelerates at 6.6, dusk is 6.6 o'clock. The half it does NOT find is
the one that matters:

- **`34.8`**, which is `48 - 2 x 6.6`, the block inside the four roads. A hundred of them in
  `ground.js`, every `roundRect(6.6, 6.6, 34.8, 34.8)` and every `rect(13, 6.6, 22, 34.8)`.
- **`41.4`**, which is `48 - 6.6`, the same edge measured from the other side.
- **`13.2` as a FULL width**, which is how every corridor road declares itself - `scenic`, `earth`,
  `mesa`, `frontier`, `pass`, `divide`, `hills` all do `path(line, 13.2)`. Those files ALSO test
  `edge(x,y) < 6.6` in their own `surface()`. Convert one and not the other and the region paints a
  13.2 m road you drive on for 19.8 m, or the reverse. **Nothing looks wrong in a screenshot** -
  the paint is right and only the grip is stale, or the grip is right and the paint stops early.
- and the offsets of everything that STANDS beside a road, which are the width plus a constant and
  look like neither: signal poles at `8.3`, a fence run from `10.5`, a divider planted `[8.7, 39.3]`,
  pedestrians waiting at `8.35` and walking `16.2` across. Three of those four put something in the
  carriageway and only the poles showed in a photograph.

Search for the derived forms before you start, and when you convert one, write it as the derivation
(`48 - 2*E`, not a new literal) so the next person can see it is not a number.

## A count held fixed is a cadence that silently stretches

The lane dashes were `RUN=5` at `PITCH=7.13`, and the zebra was `ZBARS=6`. Both are counts of things
that march across or along a road, and both were correct for a 13.2 m carriageway. Held fixed while
the road got wider: five dashes over the shorter run between two deeper junctions is a mark every
5.48 m, a 38% duty cycle - the "solid line with nicks in it" `roads.js` had been fixed to stop being.
Six zebra bars across a 19.8 m carriageway is 0.59 m of paint every 1.64 m, 36% instead of 60% -
stripes, not a crossing. Neither would have failed anything: `tools/roadmarks.mjs` asserted the count
was six, so it would have gone red on the FIX and green on the fault.

Derive the count from the length and hold the CADENCE. And when a check asserts a count, ask what it
is a count OF, and whether that thing is about to get longer.

## A seam is the kink the grading ADDS, not the kink in `graded - natural`

`tools/cutfill.mjs` measured the gradient of `graded - natural` along a transect and failed if it
changed by more than 0.25 over 0.2 m. The difference of two slopes kinks when EITHER of them kinks,
so at the point it named as a seam the NATURAL ground is on a 50-degree hillside and cresting -
gradient 1.134, 1.177, 1.001 over three 0.2 m steps, with the graded ground over it at 1.063, 0.760,
0.620. Both turn there. The check charged the whole 0.346 to the earthworks; their own excess over
the landscape is 0.260, and on a slope that steep even that is mostly the hillside being differenced.

It had been green at 0.235 against 0.25 for the whole life of the 6.6 m road. **That 6% was luck**:
the worst value is decided by where the detail fade band happens to land on a hillside. The build at
`ROAD_EDGE = 6.6` reproduces 0.235 exactly and every width above it - even 6.9 - is over the limit,
so the check could not have survived any widening at all. Moving `detailFrom` to win it back gave
0.260, 0.285, 0.105 over three settings, which is fitting to noise and nothing else.

It measures `|jump(graded)| - |jump(natural)|` now - what the grading ADDS. Tangential landing adds
nothing; a straight ramp adds the whole of its corner (mutated, 0.308, red). Of 47,623 samples, 184
are on natural ground steeper than 45 degrees and are reported as skipped, not silently dropped - the
point above is one of them, and on a slope that steep the two gradients are large and their difference
is the landscape talking. Over the other 47,439 the grading adds at most 0.077, p99.9 0.049.

**A check sitting 6% inside its limit is not passing, it is about to fail.** Print the margin.

## A constant everything reads must not live inside the import cycle

`ROAD_EDGE` started in `city/alignment.js`, which is in the cycle most of `city/` is in
(`alignment -> world -> terrain -> alignment`, and `alignment -> world -> verge`, `lavabank`,
`stunts`). A module in a cycle finishes running at a time nobody can predict, so
`const EDGE = ROAD_EDGE` at the top of those three files threw *"Cannot access 'ROAD_EDGE' before
initialization"* - and only when `tools/roadblock.mjs` happened to be the entry point, not when
`tools/parses.mjs` or `tools/exports.mjs` ran, both of which stayed green.

The answer is not to make every reader lazy. It is `city/roadwidth.js`: a leaf module that imports
nothing, so it is always fully loaded before anything that asks for it, and any file in the game may
read it at its top. If you add a constant the whole world reads, put it in a leaf.
## Four thousand of four thousand differ, and nothing is wrong

`city/streets.js` `box()` stopped posing an `Object3D` per box and now writes the sixteen floats of
the instance matrix itself. The only thing that makes that safe is a check that the sixteen floats are
what three.js would have made, so `tools/drawbudget.mjs` writes 4,000 real boxes both ways and
compares them. The first version said **4,000 of 4,000 differ** and printed two rows of numbers that
look identical:

```
written   [0.019999999552965164, 0, 0, 0, 0, 0.009999999776482582, ...]
three.js  [0.02,                 0, 0, 0, 0, 0.01,                 ...]
```

**It was comparing a float32 against a float64.** `instanceMatrix.array` is a `Float32Array`; the old
code reached it through `setMatrixAt` -> `Matrix4.toArray`, so it stored 0.019999999552965164 too.
`Matrix4.elements` is a `Float64Array` and holds 0.02. Both paths write the same float32 and the check
said every one of four thousand was wrong. Put three.js's answer through a scratch `Float32Array`
first and the count went to 517.

**Then 517 of 4,000 differed, and nothing was wrong either.** The differing slots were 4 and 9 - two
of the four that are always zero - and both printed as `0`. They are `-0` from three.js whenever the
yaw is negative, because the quaternion's x is `0 * negative` = `-0` and `(-0 - 0) * sy` is `-0`.
`Object.is(-0, 0)` is `false` and **nothing else tells them apart**: they multiply, add and rasterise
identically. The comparison uses `===`, with an explicit arm for NaN, because `city/reactions.js`
relies on a NaN matrix rasterising nothing and `NaN === NaN` is false.

With both fixed: 0 of 4,000, and two mutations that really do change the picture - flipping the
off-diagonal's sign, and taking the depth scale from the height - give 3,000 and 2,975.

**The general rule: compare through the container the value will actually live in.** A check that
reads one representation and asserts against another reports a difference that does not exist, and the
first instinct on seeing 4,000 of 4,000 is to revert a correct change.

### And one mutation that correctly stayed green, which is the more useful half

Replacing the half-angle form in `box()` with `Math.cos(yaw)` and `Math.sin(yaw)` changes the double
and **not** the float32, so it changes no pixel - and the check stayed green. That was a surprise
(the code's own comment claimed the half-angle form was what made it safe, and that comment is now
corrected). A check that reddens on a change nobody can see is a check somebody will switch off.
Mutation testing is for proving a check CAN fail; a mutation that should not redden it is worth
running too.

## Seven clean reports, twenty-one red checks

30 December. Seven agents worked this repo in parallel. Every one of them ran a list of checks,
reported each by name with its result, proved its reds pre-existing on a clean worktree, and handed
back honestly. Nothing in any report was false.

Then a sweep of about 150 checks found **twenty-one red**, sixteen of them regressions from that
day's work. Not one agent had reported a problem, because **the faults were all in the gaps between
their lists.**

The road widening is the clearest case. That agent ran nineteen checks, named them all, and was
right about every one. The nine it broke were not among the nineteen: `planted`, `catalogue`,
`civic`, `nightlife`, `footway`, `footslope`, `canal`, `traffic`, `stationary`. Its change was the
carriageway going from 13.2 m to 19.8 m, and the shape of every one of those failures is the same -
**anything placed relative to the KERB moved out 3.3 m, anything placed at CHUNK coordinates stayed
where it was, and the two walked into each other.** Bins inside shrubs (2,837 of them), signs inside
containers (2,824), hydrants inside cranes (1,412), street trees no longer in the verge, marker
posts in the carriageway, 29,016 flower-bed corners in the road, 257 of 323 river models off the
surface they declare. That agent even SAW one instance - the telegraph poles - and honestly flagged
that it had lowered a bound rather than fixed it. It had no way to know the same thing was happening
to half the street furniture in the city.

So:

- **After parallel work, sweep everything.** Not the checks each change "touches" - all of them. The
  cost is an evening of CPU; the alternative is shipping with a fifth of the suite red.
- **"I ran these nineteen and they pass" is not "my change is clean."** When a change moves a number
  the whole world is placed against, the question is not which checks you think it touches - it is
  which checks read anything placed against that number, and the answer is usually "more than you
  listed". Say which you ran AND how you chose them, so the next person can see the gap.
- **Date every red before you fix it.** A clean detached worktree at the commit you branched from
  costs a minute and tells you whether you are fixing your own fault, somebody else's, or one that
  has been there for months. Four of this day's reds were older than the day and nobody had looked.
- **"Pre-existing" is not "not ours."** One agent correctly found `missiles` red at its base and
  reported it as not its own. It was red because an EARLIER change that same day had added an
  argument to a call the check grepped for by hand. Red before your work is a fact about timing, not
  about ownership.
- **Mind the harness.** `SC_SERVE` is a URL. Sweeping with `SC_SERVE=<port>` breaks `profile.mjs`,
  `look.mjs` and `hotspots.mjs`, which read it as an address, and the failure looks exactly like a
  broken check. Three of ~190 read it; the rest start their own server, which is the only reason a
  sweep run that way was still honest.
## Two families of number: off the kerb, and off the chunk

A world laid out on a 48 m grid with a road down every edge is written in two coordinate systems and
nothing says which one a line is in. `nearKerb(1.33)` moves when the carriageway does. A literal `14`
does not. They look the same in the source and they are not the same number, and the day the
carriageway went from 13.2 m to 19.8 m they walked into each other everywhere at once: 36 kinds of
thing standing inside something solid, about 13,000 items, and nine checks red.

**Before changing any width, grep for the bare numbers in the band it moves through.** The ones that
cost a day each here were a container at `u 14`, a crane at `36`, a market stall at `13`, a shrub at
`11`, a fence at `v - 6.3`, a dumpster at `v + 6.94`, a verge fence at `EDGE + 8.4`, a marker post at
`48 - EDGE - 1.5`, a traffic-signal pole at `8.3`, a paved band at `e < 9`, a garden bound at `10.2`,
and two parked cars in a check at `x = 2.7`. Every one of them was correct on a 13.2 m carriageway.

## The paved band vanished and nothing drew differently

`World.surface()` decides what a wheel GRIPS and what an animal finds to stand on. One of its
eighteen road-edge comparisons was still a literal - `if(e<9) return 'stone'`, the kerb stone and the
footway behind it - and on a 19.8 m carriageway the road reaches 9.9 m, so that test could no longer
be true anywhere the road was not. **The pavement stopped existing as a surface, in the whole world.**

Nothing looked wrong, because `city/ground.js` paints its own street section and the paint was right.
What found it was `tools/nightlife.mjs`, four files away: the basking lizards look for 1.6 m of stone
to lie on, the sunny kerb band was where they found it, and the claim drew at none of the 24 hours.
**A surface nobody draws from is a surface no screenshot can check.** If you change a street width,
print `World.surface()` across a chunk before and after and read the bands.

## A check that samples "the flattest ground" is not sampling a street

`tools/footslope.mjs` took the six flattest points in a square kilometre and called them "a level
street". They are the flattest GROUND. Re-shape the terrain and two of the six come out in shallow
water with the walker swimming and a third in deep snow - and the check reports "the gradient model
has leaked onto flat ground" about a model that is working perfectly. The same shape of mistake was in
`tools/stationary.mjs`, where 12 sample sites were few enough that re-laying the lanes moved the
bad-site count from 3 to 4 against a bar of 3, while the doubled sample moved it the other way.

**Say what you mean in the sample, not in the threshold.** If the sentence is "a level street", ask
`World.surface()`. If the statistic is noisy, take more of it rather than loosening the bar.

## Two things in a chunk may be in different frames, either way round

`alignBlock` (`city/alignment.js`) projects a chunk onto the bent street lattice, and on a skyscraper,
racetrack or haunted-house chunk it projects only a NAMED LIST of types and leaves everything else
where it was built. So any two items may be in the same frame or in different ones, **and either way
round**: a street sign bent 3.6 m along the lattice landed 2.05 m inside a tower that had not moved,
and a kerbside crate that was NOT bent slid to 0.97 m clear of a lamp that WAS, which the projection
closed to 0.12 m. A clearance worked out on the square grid is a clearance worked out in the wrong
place - the projection squeezes as well as shifts, measured at worst 0.761 of a 2 m step.

Test both positions of both things (`city/world.js` `dress()` does, in four combinations) rather than
keeping a copy of the exemption list, which is the thing that goes stale.

## A thing that VANISHES is worse than a thing in a wall, and no check counts it

`tools/planted.mjs` says this about `stoopsIn`, and the road widening proved it again twice over.
53 street trees stopped existing because the verge moved into the expressway's cleared right of way,
and `city/roads.js` deletes what stands there - it does not report it. Two whole models, `millRace`
and `riverRapids`, stopped being placed because a field fence had moved into the river and nothing
placed afterwards may overlap what is already there. Both were silent: a count of what IS somewhere
cannot see what is nowhere. `tools/catalogue.mjs` is the one check in this repository that can, and it
only catches a model that vanishes EVERYWHERE.
## A clearance is about the whole thing, not the point it is pinned to

`tools/chocolate.mjs` has gone red twice, both times on a drift of marshmallows whose CENTRE was
comfortably clear of what its floats were sitting on. The second time is the instructive one, because
the repair before it was right as far as it went: the bridges that deck the Chocolate river stand at
the chunk boundary and are as wide as the carriageway, so the clear band was derived from
`TERRAIN.roadEdge` with a metre of margin and the centre cleared the deck by that metre. The float
did not. A drift scatters `FLOAT_SPREAD` 3.4 m across its centre and its biggest marshmallow is 1.5 m
wide, so a float's own paint reaches 2.45 m further out than the pin - measured over 317 chunks, the
closest any float came to the chunk edge was **8.75 m against a deck edge at 9.9**, and separately a
corner sat **0.08 m over the far bank** while `EDGE` was 2.2 and the pin was fine.

Both numbers are `FLOAT_REACH = FLOAT_SPREAD/2 + SIZE[1]/2` now, and the check asserts that
relationship rather than only sampling for it. **The same shape turns up wherever a cluster is placed
by its centre**: a check that walks every corner will find it eventually and a check that reads the
constant never will, so write the clearance as the extent and assert the extent.

## "No X found at all" is usually "no X looked for"

`tools/icefishing.mjs` failed with **"no Frozen river chunk found at all"**, which reads like a zone
that has stopped being generated - a whole feature gone. It was nothing of the kind. Seed 7 has 96
Frozen river chunks and the nearest is at **i = -36**, sixteen columns outside the `i in [-20,20]`
the check swept. Adding an eighth biome on 30 Dec re-indexed `BIOMES`, re-cycled the twelve regions
round the start and dealt the whole near-origin map again; `tools/chocolate.mjs` hit the same wall the
same day and had its window widened, and this one did not.

An absence is the one result a sweep can produce without looking at anything. **Before believing a
zone is gone, widen the window until it is found or until the window is the world** - it took one
`generate()` loop over `i in [-45,45]` to tell the two apart. And when the sweep did reach the zone it
immediately found a real fault that had been sitting there unseen for two commits: the huts' band
along the chunk was `v = 10 + rand*28`, which is the 6.6 m carriageway, so they stood in the bridge.

## A ruler laid on the chunk's square is not the street

The stray cat in `city/fauna-city.js` crosses from a gap between two parked cars onto the footway, and
its 3.1 m of travel was "the cars are parked at 5.5 m off the chunk edge and the footway starts at
6.85" - a subtraction, written down as its answer, that stopped being true when the carriageway went
to 9.9. Doing the subtraction properly instead (`TERRAIN.kerb + footway*.4 - how far the gap is in
from the chunk edge`) reproduces the shipped 3.1 to four centimetres on the old world, which is how
you know it is the right subtraction - **and it is still wrong**, because the lattice bends the
streets. On chunk -10,15 of seed 413 the kerb is 1.6 m further in than the nominal square says, so the
cat landed 21 cm short of a kerb it thought it had cleared by 1.7 m; `tools/pigeons.mjs`'s own header
records one shifted five metres.

**A bend is not an animal in the road, and no ruler laid on the chunk can tell the two apart.** The
answer is the one `city/fauna-arctic.js`, `fauna-coast.js` and `fauna-birds.js` already use - ask
`g.world.surface()` where the carriageway stops and walk out from there. It costs **0.36 us a probe**,
measured, which is cheaper than the ground sample the same painter already takes every frame.

## Six metres of clearance from a three-and-a-half metre path

`tools/cloudcap.mjs` carried `assert(Math.abs(o.x-b.x-trailX(j,o.y-b.y))>=6)` with no message, so when
it went red the whole report was *"The expression evaluated to a falsy value"*. Two things were wrong
with it and neither was the code it was failing:

* **The quantity was never the one it named.** The fern trail's bed is 3.5 m either side of its line.
  Six was not the path, not the path plus the prop, not anything - and `city/outdoors.js` lays the
  gorse at 4.9 m off the line, the stile at 4.2 and the meadow grass at 4.6, all correctly outside a
  3.5 m path and all inside the 6.
* **It forbade the one thing a footpath has standing in it.** The gate sits exactly on the line, and
  outdoors.js says why in its own comment: *that is where a boundary crosses a footpath.*

Rewritten, it asks the two things that are actually true: nothing is PLANTED in the path (every
blocking thing's centre outside the bed, the gate named as the exception with its reason), and the
path stays walkable (worst bite 0.10 m of a 3.50 m half-bed over 1,023 blocking things on 32 seeds,
against an allowance of 0.5). **The allowance is wider than the 6 m it replaces and that is said out
loud in the file** - a bound you widen in silence is the thing this log exists to stop.

## 29,016 is not 29,016 faults

`tools/tulips.mjs` reported **"29016 bed corners are off the grass"** - the biggest number in a sweep
of about 130 checks, and the one most likely to be read as a catastrophe. It samples nine points per
bed. 29,016 = **936 chunks x 31 samples**: both ends of all five beds in every tulip chunk, plus the
outermost bed's long edge. One layout fault, counted thirty-one times a chunk.

A check that walks corners reports a multiple of the fault, and the multiplier is its own sampling
density. **Say what the number is a count OF in the failure message**, or the next person sizes the
job off the sampling rate.

## And the same import-cycle landmine, twice in one afternoon

[A constant everything reads must not live inside the import cycle](#a-constant-everything-reads-must-not-live-inside-the-import-cycle) says
this already. It still caught two files today, both the same way: a module-body `const` that read `B`
from `city/world.js` in a file world.js itself reaches, dying on **"Cannot access 'B' before
initialization"**. `city/roadwidth.js` is safe at the top of any file - it imports nothing, which is
the whole reason it exists - and `B` and `TERRAIN` are not. **If a derivation needs either, make it a
function and call it when a chunk asks.** `city/icefishing.js` `along()` and `city/tulips.js`
`bedRow()` are both that shape for that reason.

## A difference of two clearances is not a measurement of a rescue

`tools/stuntcam.mjs` went red with *"at its worst the cinematic costs 8.14 m of ground clearance
against the ordinary chase camera at the same instant - more than third.js's hillside lift can give
back (LIFT_MAX 6 m)"*. Read plainly that says the stunt camera's eye ends up inside a hillside, deeper
than anything can pull it out of. **Measured, the eye at that instant had 13.37 m of clear air under
it, the plain chase camera had 21.51 m, and the lift was asked for nothing at all.**

`deficit` was `plainClear - clear` - how much clearance the shot gave up - compared against `LIFT_MAX`.
`LIFT_MAX` does not cap clearance given up. `city/third.js` `chase()` works out
`dip = max(0, GROUND_CLEAR - zr)` and raises the eye by `min(dip, LIFT_MAX)`: an eye already in clear
air asks for **nothing**, however much lower it is than it might have been. The two quantities only
look alike while the ground under both eyes is roughly level.

What made it fire was a step in the ground. The road widening (`a81fcd5`, `ROAD_EDGE` 6.6 -> 9.9)
changed the layout of chunk 0,-10 and `city/stunts.js` sited a new jump at **(16, -464)**: a coastal
hilltop at 8.17 m with the sea flat at 0.01 m thirty metres downrange. The car goes 19 m up, the orbit
swings the eye 11 m sideways off the water and onto the hill, and the difference of the two grounds -
5.54 m - is most of the 8.14. **Over a step in the ground, a difference of clearances is a measurement
of the step.**

Three things were proved rather than argued, and all three contradicted the first guess:

| the suspect | the test | the answer |
|---|---|---|
| `city/stunts.js` took `LANE = ROAD_EDGE` | put `LANE=6.6` back, leave everything else | **8.14 m, unchanged.** Same 446 ramps |
| `city/terrain.js`, 156 lines | `db71e93`'s terrain.js in today's tree | **8.12 m.** Same ramp, same place |
| `city/third.js`, 279 lines | it is read for two constants, `GROUND_CLEAR=1.1, LIFT_MAX=6` | **both unchanged since `db71e93`**, and `deficit` never touches third.js |
| `city/roadwidth.js` `ROAD_EDGE` | 9.9 -> 6.6, diagnostic only | **the ramp vanishes, 3.24 m.** Bisected over 43 commits: born at `a81fcd5` |

And the number that settles it: **the cinematic's worst ground clearance over the whole sweep is
3.51 m today and 3.51 m at `db71e93` - the same ramp, the same speed, the same instant.** The camera
did not move a centimetre. Only the check's arithmetic did.

**Narrowing the metric does not save it.** Restricting `deficit` to samples where the eye is near the
ground (`clear < GROUND_CLEAR + LIFT_MAX`) still read 7.17 m, with 6.95 m of air under the eye. The
quantity is wrong, not its domain.

It is the same shape as the ratio two assertions below it in the same file - `insidePlain*3`, whose
denominator collapsed from 41 to 1 on the same commit and which **went red because the shot got
BETTER** (115 placements in a building -> 63). Both were proxies that were sound when written and
stopped being sound when the world moved under them. `AGENTS.md` already says never to pin a check to
the spelling of an expression; this is the arithmetic version. **Ask what the line has to be TRUE OF.**
Not "how much clearance did the shot give up" - nobody can see clearance they never needed - but "how
much of the rescue does the shot spend", and a rescue is spent in metres of dip.

## A tool that photographs the wrong subject reports the right thing about it

`tools/stuntshots.mjs` spent ninety seconds driving at a ramp and then said *"the car never armed a
cinematic: it may not have reached the lip, or it arrived too slowly. Try --speed higher."* Raising
`--speed` from 32 to 44 made it slower. **The picture showed a squirrel.** `__dev.go()` had put the
car 52 m south of the ramp, which at that ramp is the sea; the game turned the player out of the car;
`g.p` became the avatar; and every reading downstream was a true measurement of a pedestrian. It is
`coastfauna.mjs`'s two pelicans and `lanes.mjs`'s own idea of a chunk edge in a third place: **nothing
was broken, the subject was wrong, and only the sentence at the far end was visibly odd.**

Three fixes, each general:

* **The tool now checks it is in a car** before it drives, and says which ground it is standing on
  (0.00 m is the sea). `city/stuntcam.js` refuses anything that is *"not a car"*, so that is the
  precondition the tool should state, where the cause is.
* **`--away N`** - the run-up length was written out as `52`, and 52 m south of a ramp is not always
  land.
* **`--at X,Y`** - `tools/stuntcam.mjs` names the ramp it is unhappy about by its COORDINATES, and
  `--ramp N` could not reach it: this tool's sweep was narrower than the check's, so the whole
  southern row was unreachable, and an index moves whenever the world gains a jump. A coordinate is
  the thing itself.

And a fourth, which is the one worth remembering: **`th.rects`, `th.cams` and `th.ortho` in
`city/third.js` are indexed by the SPLIT-SCREEN SLOT (`view.i||0`), not by `prefs.view`.** The tool
indexed them by the camera mode, so in Behind (4) and Cockpit (5) every lookup was out of range,
`carPx` came back `null`, and the tool went silent about the one thing its own comment says a
photograph cannot tell you - which of the little cars is yours - **in precisely the two views the
perspective stunt shot lives in.** It looked right in view 0 only because slot 0 and view 0 are the
same number. Which camera to project through now comes out of `city/scene.js`'s own `POVS`
(`behind:true` is `chase()` and the PerspectiveCamera), not a list written in the tool.
## A hard-coded sweep window is a proxy for "where the zone is"

`tools/obsidian.mjs`'s vent section streamed seed 413 over `i -30..30, j 0..430`, counted the vents it
found and said **"only 0 steam vents over the whole obsidian field"**. There were 89. Commit
`422bc4b` ("Adding a biome re-dealt the whole world; stop that") re-dealt the deal, and on seed 413
the volcanic biome moved to **negative j**. Measured across that one commit with the same window:
**1,302 volcanic chunks and 886 vents at `db71e4c`, 0 and 0 at `422bc4b`.** Nothing in the world had
changed except where the zones were dealt.

This is the same family as a check pinned to the spelling of an expression, and it is worth naming
separately because it reads so convincingly: the check ran, it asserted, it failed with a number. The
window was a PROXY for "where the obsidian field is", unique when it was written and no longer true.

**Ask the world where the thing is.** The sweep now walks `zone()` over a window wide enough for
either sign and generates only the chunks that come back volcanic - 990 instead of 26,000 streamed,
50x cheaper - and it asserts that the SEARCH found something, in its own sentence, before reading any
number off it. Two other sweeps in the same file are pinned the same way and their "too few chunks"
message now says to check the deal before believing it.

## The grid you measure an area on is part of the assertion

`tools/groundcover-country.mjs` compares ground cover against the ground it stands on, which means
measuring how much of a chunk is natural ground by sampling `surface()` on a grid. **A midpoint grid
counts a road as a whole number of cells**: at 2 m it reads a 9.9 m road as 10 m and a 6.6 m road as
6 m, and the two errors go in OPPOSITE directions. A before/after taken across the widening was
therefore comparing two different instruments. It reported Canyon's cover density as unchanged
(0.180 -> 0.180) when it had fallen 6% (0.191 -> 0.180), and "64 of 67 zones the same or denser" when
the honest figure is 52 strictly denser and 62 within 5%.

At half a metre both errors are under 1.5%, against 11% of headroom under the thinnest zone. Same
lesson as "WHEN A MEASUREMENT SAMPLES, THE ORDER IT SAMPLES IN IS PART OF THE ASSERTION", one step
along: **when a measurement samples, the SPACING is part of it too, and a quantity that is a
difference of two measurements inherits both quantisations.**


## A suspended child is not a slow check, and nothing here can tell them apart

2026-12-30. A batch of nine checks sat at three results for forty minutes. `reap.mjs` said the
machine was healthy, the load average was 7 on ten cores, and nothing had been running longer than
its 45-minute threshold - so every instrument said "it is just sharing the machine". It was not
running at all. `node tools/pageerr.mjs` was in state **T**, suspended, and its parent was the
batch's own shell.

**It was stopped by another Claude session on this Mac**, which SIGSTOPped the SmashyCity checks for
three quarters of an hour to free the machine for something the user was watching, and said so
afterwards. I had first written here that the harness did it when it moved my foreground command to
the background - that was a guess that fitted the evidence, and it was wrong. The correction matters
more than the original note: **on a shared machine your processes can be paused by somebody who is
not you, deliberately and for a good reason, and nothing in the process tree says which.** A
suspended process burns no CPU, ages slowly, and holds its parent open forever, so:

- **`reap.mjs` structurally cannot see it.** Its test is age and duplicates; a wedged run under
  45 minutes looks exactly like a healthy one, and a wedged run OVER 45 minutes is reported as
  "may be starved, not hung", which is the opposite of the truth.
- **Load average argues the wrong way.** A suspended job makes the machine look quiet, which reads
  as "nothing is wrong" when it is the symptom.
- It was found by another agent in passing, who correctly left it alone because it belonged to
  somebody else's shell.

Work interrupted that way is not work that failed: results from a paused run are INCOMPLETE, not
red. Re-run them rather than reading anything into them.

**`ps -o stat` is the only thing that answers it.** `T` is stopped; `R`/`S` is alive. When a batch
stops producing results and the machine looks fine, check the state before you conclude it is slow -
and kill your own by PID, never by name pattern while other agents are live.

## A sweep that picks its sites off the world cannot tell you the world got better

2026-12-31. `tools/geography.mjs` reported two problems. The first was fixed, the run came back with
**both gone** - the 336 m level run was now 282 m - and the obvious reading was that one fix had
taken both. It had not. That file walks 12 chunks round the origin densely and then takes three
SITES per district class from a zone index, and the districts are chosen from the ground (`world.js
suit`). Change the ground and the districts move; move the districts and the far sites move; and the
336 m level run at 1368,3456 was simply no longer being walked. Measured directly at that street with
the file's own method - an 80 m boxcar and a 0.5 m band - it was still there, and 446 m of it rather
than 336, because `geography.mjs`'s own REACH box had been clipping it.

The same thing happened in the other direction at the end of the work: a 40.4% step appeared in The
Heights that was **bit-identical on both trees** (11.810 -> 12.706 -> 13.601 m at full precision,
before and after), and looked like a regression until it was measured at the point.

**A check whose sampling depends on the thing it measures cannot answer "did this get better".** When
one of those goes green or red after a terrain change, go and measure the named place on both trees
before you believe either answer - and prefer a check that asks at a coordinate that cannot wander.
`tools/shoreline.mjs` part 5 is written that way on purpose, and says so.

## A number copied into a comment is still a number you have to change

2026-12-31. Moving the water's edge took down two checks, and both were the same shape: a file had
written SHORE's inset down instead of reading it.

- `city/riverside.js shoresOf()` had `13` and `35` with the comment "a Lake block ... holds a 13 m
  beach inside its own edge (city/world.js SHORE)". The comment named the source and the code did not
  read it. Every lake marsh station went 7.9 m out into the water and `tools/riverside.mjs` went from
  310 items to 119 - "none of this is really tested".
- `city/mountain.js` had the tunnel cutting at 6.8 m and its walls at 6.9, which were the right
  numbers for a 6.6 m carriageway and became the outer lane of a 9.9 m one.

Both are the family `canyon.js` contributed four of on Dec 30 and `GEOGRAPHY.md` calls "a road width
written down as its answer". **When you change a number other files were built around, grep for its
VALUE before you measure anything** - the comment that names the owner is the tell, not the defence.

And behind the first of those sat a second fault worth more than it: the marsh station's surface
probe ran once, at `ds = 0`, and then a slide moved the station up to 3.2 m along the shore to get it
clear of other items **without re-asking the ground**. It had never shown, because at the old inset
the probe refused the station outright. **A probe that is not re-asked after a move is a probe about
a position nothing is at.**

## A feature that is already built, behind a number nothing can reach

`city/physics.js impulse()` has had a complete roll-over rig in it for a long time: the launch, the
barrel roll, the landing on the roof, the direction worked out from which side was struck. Robert
asked for "hit a cop car and it flips". The reply you want to make is that it already does, because
the code is all there and it reads correctly.

It did not, at any speed in the game. The gate was 24 m/s of change in the struck car's own sideways
speed, and driving the real function from node:

| 18 mph | 45 mph | 72 mph | 89 mph |
|---|---|---|---|
| 4.2 m/s | 10.8 | 17.7 | 22.1 |

89 mph is past what a road car in this game will do. **The rig had never once fired in a car-to-car
crash.** `tools/mines.mjs` passed the whole time, because a mine sets `flip` directly and never goes
near the threshold - so the only check that touched the feature was testing the half of it that was
reachable.

Two things to take from it:

- **A constant is part of the feature.** "Is it implemented" and "can it happen" are different
  questions, and reading the code only answers the first. The way to answer the second is to drive
  the function across the range the game can actually produce and print the numbers, which is four
  lines (`tools/carflip.mjs` is built round exactly that loop).
- **Look for the OTHER caller before you trust a green check.** `mines.mjs` is a real check of a real
  feature and it would have gone on passing for ever with the crash path dead, because it enters by a
  different door. When a mechanism has two entrances, a check on one of them says nothing about the
  other.

The same shape, three times in one evening, in three different files:

| what was missing | the gate it was behind |
|---|---|
| sparks when metal scrapes | `game.js damage()` ignores a hit under 7.25 m/s of CLOSING speed, and a scrape has none |
| spray off a wet road | the wet branch of `wheelSpray()` only ran when the car was already SLIDING |
| a car leaning into a drift | the lean was multiplied by `(1 - .27*slideMix)`, so sliding REDUCED it |

None of the three was a bug. Each was a sensible condition written for the case in front of whoever
wrote it, which quietly excluded the case Robert was asking about. **When a feature "is already
there" and nobody has ever seen it, measure the gate.**

## A before/after in a living city is two different cities

Taking the suspension pictures: same seed, same teleport, same clock, same scripted keypresses, and
the two runs still came back with different traffic, different scores and a crash in one of them.
Nothing is wrong with `?seed=413` - it pins the WORLD. It does not pin the frame timing, so the
physics lands on different numbers, the car ends up a few metres further on, and from there the two
runs diverge into different events.

Three things made the pairs usable:

- **Clear the stage.** `for(const c of g.cars) if(c!==g.p && !g.mine(c)) c.remove=true` on an interval
  takes the traffic out, and `g.level=0; g.heat=0` takes the police out. A photograph of a mechanic
  should contain the mechanic.
- **Pin the subject, not the camera.** For anything that is about the LIGHT rather than the motion
  (golden hour, the puddles, the paint), hold the car still - `setInterval(()=>{const a=__dev.g.p;
  a.v=a.vx=a.vy=0; a.x=a.y=0},40)`. Without it the car rolls away during the 2.5 s settle and the
  "before" is taken in the next district; one pair came back labelled Sunset Strip against Bluewater
  Bay.
- **Toggle the CODE, not the scene.** `cp city/x.js <scratch>; git show HEAD:city/x.js > city/x.js`,
  take the before, copy it back. The server is `no-store`, so the next `look.mjs` run picks it up with
  no restart. Pairs taken this way agree on the score in the corner, which is how you know the two
  runs are the same run.

And the matching trap for the numbers: **two runs of the same build are the spread you have to beat.**
Draw calls at a fixed spot in the rain came back 408 and 394 on the IDENTICAL build, and 60,000
car-steps of the physics measured 29.3 ms and then 46.8 ms. Quote a difference smaller than that and
you are quoting the machine.
## Sampling a lattice at a fixed residue samples a different world

Coarsening a decision is a one-line change and it hides a measurement. The outer world's districts
are picked one 3 x 3 block at a time; making the countryside arrive in 432 m cells instead of 144 m
ones meant asking the same picker about ONE block of each cell and giving its answer to all nine. The
obvious block to ask is the middle one.

The middle one is not an average block. `city/world.js` makes every ninth CHUNK column Bluewater Bay,
and a block is three chunks, so the three residues of a block index are three systematically different
kinds of ground: one residue holds the water, and of the other two the middle of a cell is four chunks
from the nearest inlet where its neighbours are one and two. Asking the middle block therefore asks
the driest, highest block of every cell in the world - exactly where Pine forest, whose `HOME` entry
puts it at 8 m of macro hill, beats the six city districts far more often than it does on average.

Country came out at **27.7% of the blocks that reach the picker against 24.7% before**, three points
of city quietly turned into countryside by a choice of sample point, and `tools/composition.mjs` went
red at 47.9% cities against its 48% floor. Nothing about the change was wrong except where it looked.

**Draw the sample point.** `hash(seed,ci,cj) % COUNTRY_CELL` on each axis covers all three residues
evenly and the share came back to 24.2%. The general form: whenever you subsample a lattice that
something else in the world has structure on - a water column, a rail line, a bay, a road grid - a
fixed offset into the cell is a filter, not a sample, and the thing you are measuring will come back
with the structure's own bias baked in. The giveaway is that the share moves when nothing about the
rule did.

(The same shape as "The grid you measure an area on is part of the assertion", one scale up: there it
was a check measuring the world on the wrong grid, here it is the world measuring ITSELF on one.)
## A measurement of a feeling needs its own instrument, and the instrument needs a driver

2026-12-31. Robert: *"also make it harder to get away from the cops, idk what you gotta do but these
cops are just too easy right now"*. The pace and the numbers had both already been raised twice for
the same complaint, so the lever was not a number anybody had turned yet. `tools/getaway.mjs` is the
new instrument, and building it cost three lessons that generalise past the police.

**A test driver that drives badly measures its own driving.** The first cut held the throttle down
and steered away from the nearest cruiser - which keeps the car in a straight line, which never
breaks the line of sight, which never starts a search, so there is no getaway to time. It reported a
four-star arrest at 35 s and 8 cruisers within 12 m, all of it true, none of it about the question.
**Ask what the mechanic REWARDS and have the test driver do that.** This one corners at junctions,
because cornering is what breaks a sighting.

**And it has to be competent at everything that can end a run, or the check is flaky for a reason
that is not the subject.** Two more cost a run each: `__dev.go()` leaves the car with whatever
heading it had, so it drove into a shopfront in the first second (26 hull, stopped, boxed in,
arrested - reported as a getaway); and `captureDelta` fills the arrest bar whenever a cruiser is
alongside and you are under 8.6 m/s, which is exactly what a waypoint driver does when a corner and a
cruiser arrive together. It now picks a bearing with road down it, gets up to speed before the stars
go up, dodges the mines `chaos.js` lays from four stars, and puts its foot down when it is boxed in.

**Bound the number that is exact, report the one that is felt.** The TOTAL seconds of a getaway swung
from 24.6 to 64.7 on the same build at the same star, because it is dominated by how long a mediocre
driver takes to break contact. The seconds spent in the SEARCH are the escape clock over the rate
with only the 0.18 s sighting poll as slack - 7.7 s before and 27.6 s after, both repeatable to a
tenth. A bound on the noisy one fails honest builds and passes dishonest ones. Report both; bound the
exact one - and bound the search that WON, not the sum of every search in the run, because a getaway
in which they find you twice sums two partial clocks.

**"Harder" has a shape, and only the instrument knows whether you hit it.** The grace between losing
the line of sight and the search starting took three cuts, and each correction came from a
measurement rather than from thinking about it again. Asking for the nearest cruiser OF ANY KIND made
a car that had never seen the player extend somebody else's sighting - the standard driver then could
not break contact at ONE STAR in 120 s. Asking for the officer who actually saw them, FROZEN at the
moment of the sighting, meant nothing you did afterwards mattered - 0 getaways in 3, against 2 in 3 on
pristine main. Only the third, the live distance to that officer, is a difficulty: break the line of
sight AND keep going, and the hold falls away with the car that had you. **A rule that cannot be
beaten by the play it is meant to reward is a leash, and the arithmetic looks identical either way.**

**A before/after needs two trees, not two runs.** `tools/cdp.mjs serve()` reads the files off disk
with `no-store` on every page load, so an edit made while a measurement is running lands in the next
run of the same batch. Half a baseline was taken on the old code and half on the new, and nothing in
the output said so. The before was retaken from a detached worktree at `main` with the instrument
copied in - same tool, two trees, run concurrently.

**And the two halves of a difficulty question may not live at the same star.** `tools/getaway.mjs`
bounds the escape clock at ONE star, because that is the only level where its driver reliably finishes
a getaway, and bounds "somebody actually reaches you" at THREE, because a one-star getaway that goes
well has four cruisers on the street and the nearest never gets inside 50 m. Written as one bound at
one level it either failed on a healthy game or could not see an empty street.

## The helicopter nobody could reach

2026-12-31. `g.chopper` was drawn in the flat view, drawn in the 3D view, sent over the network, and
for a solo player its only gameplay code path was **unreachable**. `traffic.js chase()` returns early
for the `search` and `free` phases, so during a search nothing consulted it; during a chase
`if(solo&&hunt.phase==='chase')` takes the branch above it. And during a search its own target was
`search?this.hunt:p` - the stale block you were last seen on. Four stars of air support changed
nothing about a getaway, and every screenshot of it looked right.

**A feature with a picture is not a feature.** `tools/searchlight.mjs`, `tools/copdot.mjs` and the
map checks all knew the helicopter existed and was in the right place; none could ask whether it
DID anything, because the thing it was supposed to do was never written down as a behaviour anybody
could assert. When a system is drawn and simulated and still changes no outcome, the tell is the
read side: grep for who consults it, and follow the early returns above that line.
## The ceiling passed the mutation, so the ceiling was wrong

`tools/framebudget.mjs` asserts that a distant-relief rebuild which FOLLOWED the car costs a fraction
of one built from nothing - the thing standing between the game and a 118 ms rebuild every 200 m is
that the grid reuses the samples it already holds. The healthy figure measured 0.15 - 0.17 over three
runs, so the ceiling was written at **0.45**: "room for noise, and it still fails if the reuse is taken
out".

It did not. Taking the height reuse out on purpose moved the ratio to **0.39** - still green - because
the colour and cover reuse added in the same change carried half of what was left. A ceiling at 0.45
was a green light with nothing behind it, and only the mutation said so. It is **0.28** now: 1.75x the
healthy figure and well clear of the mutation, confirmed red.

**The rule this is a case of:** a limit picked from the healthy side alone is a guess. Pick it from
BOTH ends - what it reads when the thing works and what it reads when the thing is broken on purpose -
and if those two numbers are not far apart, the assertion is measuring the wrong quantity. Three
mutations were run against this check and each reddened the assertion it was aimed at, by name:

| mutation | what the check said |
|---|---|
| the build with no warm-up at all (the tree at `34785d3`) | "the game handed over with chunk meshes still to build inside the band this view builds" |
| the relief's height reuse removed | "a rebuild that followed the car cost 39% of a cold one... it should be about a sixth" |
| the relief's SHADED colour reused instead of the colour under the light | "7 of 7 rebuilds that FOLLOWED the car produced a different relief from a cold rebuild of the same place" |
| five milliseconds of arithmetic added to `third.drive` | "the drawing half of a frame costs 4.1 units of work... over a ceiling of 2" |

## When two pieces of code ask "the same" question about a place, the place is part of the question

The warm-up that builds the world before the first displayed frame waits on `third.unbuilt()`, which
counts the chunk meshes missing inside the band `sync()` builds. Asked with the car it named nine
chunks that the flat driving view will never build, because `overR()` adds up to 72 m **in front of a
focus that has a heading** and the flat driving view's `sync()` is called with a camera centre that has
none. The warm-up ran to its frame cap every time, the count never reached zero, and nothing looked
wrong - the screen lifted, the world was built, the number was simply the answer to a different
question. `sync()` now records the focus it used alongside the radius and `unbuilt()` defaults to both.
PERFORMANCE.md, "The lag is at the START", trap 16.

## An earthwork that reaches past its own district may find a mountain there

**2026-12-31.** `tools/cloudcap.mjs` went from `maxGrade` 0.186 to **0.786** - a 79% mountain road -
between `e824006` and `3006bce`, the commit that re-laid the world's zones in 432 m cells. Three
things about finding it are worth keeping.

**The check's name and its headline comment were about something else entirely.** cloudcap is titled
"NOTHING BLOCKS THE FERN TRAIL" and nine tenths of it is about a footpath, so the regression was
handed over as "a 79% footpath - the fern trail now crosses ground it cannot follow". It is not: the
`maxGrade` assertion at the foot of the file walks `massif().pts`, the **serpentine road** up a
mountain's east flank, and has nothing to do with the trail. The trail's own four numbers -
`clearance`, `bedHalf`, `gates`, `offPath`, `worstBite` - were **byte-identical** across the two
commits, which took one run to establish and immediately ruled out the whole story. When a check
measures two unrelated things, the half that fails is not the half the file is named after; diff every
number it prints before believing the title.

**The bench was perfect and the ground under it was not.** `mountain.js climb()` surveys the
serpentine to 15% a metre by construction, and measured point by point it still did: the bench read
≤0.150 everywhere. `ground()` along the same points had departed from it by up to **11.40 m**, and
only on the mountain's northern arc. Comparing the SURVEY against the FINISHED GROUND is what localised
it in one step - not the grid (`height()` and `ground()` agreed to 0.07 m, so the 4 m sampling grid was
innocent), not the water hold (`out` came back equal to `pre`), but `bowl` - `aptBasinAt` - at
**-11.42 m**. The zone re-lay had put an **Airport** in the three chunk rows north of seed 32's
mountain, where `Sunset Strip` and `Old town` had been.

**And the fault was a rule that was right about its own district.** The airfield's basin is documented
to reach 60 m past its own area on purpose - "the BOWL is the airfield's district, and its rim is a
hillside in the district next door, which is what the rim of a lakebed is" - and that arithmetic is
still correct. What it had never been told is that the district next door may be a **mountain**. A
playa's basin is a landform; one landform does not excavate another. The gate is `FIELD.firm` in
`city/airport.js`, keyed on `lift`, the landform standing at the point - the same number `formedAt`
hands the still-water hold, and zero over nearly all of the world, so nearly all of the world is
untouched. `maxGrade` came back to **0.1862288144545204**, the e824006 value to the last bit.

This is the third time an earthwork has been caught treating geography as ground to be moved (the
railway's formation, the coast town's land, now the airfield's bowl), and the second time the
**airfield's** bowl specifically has escaped a gate it needed. `lay` gates it against water. `firm`
gates it against landforms. If a fourth turns up, the question to ask first is what else the bowl
reaches into that it cannot move.

## A test that samples too few real inputs calls good code broken

**2026-12-31.** `tools/chimney.mjs` asserted that between a fifth and a half of real houses have a
fire lit, and read **20.0%** - failing `share>.2` by nothing at all, because 0.2 is not greater than
0.2. It was handed over as a regression with a plausible story: the same commit let `Orchards` out
across the countryside, so perhaps a new kind of house had joined the count and diluted a rate that
was otherwise fine.

**Nothing of the sort had happened, and the first measurement said so.** There were no Orchard houses
in the sweep at all. Broken down by zone, `Breakwater` was identical across both commits - 102 houses,
14 lit, the same positions, a 14% drag that had always been there - and `Garden Hills` was identical
too. The entire change was `Old town`: 138 houses at 30% became 116 at 26%. No new kind of house, no
new zone, and **no change to the rate**: measured over 2,122 dwellings on six seeds the lit share is
**25.54%** against a designed 25%, z = +0.58. The hearths were never touched.

**The fault was in the check's own arithmetic of sampling.** A share of a quarter measured over 220
houses has a standard deviation of 2.9 percentage points, which puts a 20% floor **1.7 sd** below the
mean. The exact binomial: such a sweep reads 20.0% or less **once in every 21 worlds** with a perfectly
uniform hash. This check was a coin toss with a one-in-twenty-one tail, and it was only ever a matter
of which commit re-rolled the houses - `3006bce` moved Old town's houses by a metre or two and every
one of them re-rolled its own fire, because `lit()` is a hash of the rounded position.

**The bound was not moved** - a fifth to a half is the right statement about a village. What changed is
that there is now enough sample behind it to be a statement about the world instead of about luck: four
seeds and a wider sweep, ~1,300 dwellings, 1 sd = 1.2 points, the floor 4.2 sd down, a false red about
once in 70,000 worlds. Six seconds.

**Two further things came out of mutation-testing it, both corrections to what the file believed.**
Removing `mix()`'s final xor-shift does **not** break it, because the `n ^ n>>>13` before the multiply
has already carried the high bits down - the documented break is a hash with no xor-shift at all.
And the hand-rolled multiply-only hash, the one this file records as the original bug, reads **24.70%**
on the real houses: so this assertion was never a guard against that hash, whatever its comment
implied. The line-and-grid block at the end of the file is the guard, and it earns its place. What
this assertion is really about is the RATE, so that is what it is now mutation-tested on - one dwelling
in eight reads 11.5% at 11.4 sd, one in two reads 51.0% at 22.0 sd, and the message says in both cases
that this is not sampling luck.

The sister trap is three screens up in this file: *a test that generates its own inputs can generate a
degenerate set and call the code broken*. This is its mirror image, and the tell is the same in both
directions - **the number it printed was never outside what chance allows.** Before believing a share,
work out what one standard deviation of it is.

## A sweep that reaches past its subject reports somebody else's fault in its own words

**2026-12-31.** `tools/heights.mjs` went red: *"a street across a Heights hill climbs 67.45% between two
samples 2 m apart at -866,2640"*. The point is **138.9 m from the dome it was swept for, at 1.93 times
its radius, in an Open ocean chunk, on a road where `hillOf`'s dome raises the ground by exactly
0.000 m.** Of the 18,350 pairs that sweep collected, **11,919 had at least one sample off the dome** -
two thirds of its work was outside its own subject.

The arithmetic that let it wander: the lines are laid on the 48 m lattice, `B*round(hl.y/B)+n*B`, and
`n` runs to `ceil(ry/B)` either side - so a dome of radius 72 is swept out to `2*48 = 96` m **plus
whatever the snap to the lattice adds**, 120 m here. Nothing then asked whether the pair was on the
dome.

**The failure message is the part worth remembering.** It explained the fault: *"The dome is added to
the land after the earthworks, so its gradient and the land's add and nothing grades the street into
either."* That is a true sentence about Heights domes and a false one about this point, where the dome
contributes nothing and the step is a road crossing the seam between an ocean chunk held at sea level
and a bay chunk whose land stands at 2.9 m. **A check that explains a fault it did not measure is
worse than one that only reports a number**, because the explanation is what the next person acts on.

Measured on its own subject - both samples inside the dome's own support, which is `(1-d*d)**2` for
`d<1` and nothing beyond, so no margin is being chosen - the worst street step is **51.70%** against
the 58% bound, and 6,431 pairs still carry the assertion.

**And the fault it stumbled on was neither new nor unowned.** It reads 67.4% at `e824006` too, to the
same two decimals, with identical zones either side of the seam: the check newly *reached* it because
the zone re-lay moved the Heights blocks, not because the world changed. A sweep of 121 x 121 chunks
of seed 413 finds **833 road steps past `TERRAIN.scarp`** spread over fifteen zone pairs - water
bodies, the rail line and the airfields at the top. That population is `tools/roadgrade.mjs`'s, which
holds its share to a measured bar. One dome's streets are this file's.

## The third time, and a radius is a place too

**2026-12-31.** `tools/gradient.mjs` part 6 went red: no signalled junction within ±14 chunks of the
origin is approached down a street between 10% and 30%. Its own comment, two paragraphs above the
assertion, records the **second** time: *"a check pinned to a place stops testing when the world moves
out from under it, and this one had been pinned to a downtown that flattened"* - fixed then by widening
±6 to ±14. Measured outward on the failing tree:

```
  radius   signals   approaches   steepest descent   usable (-10%..-30%)
    +/-6         3           12             -2.34%                     0
   +/-14        27          108             -8.72%                     0   <- where it was pinned
   +/-20        54          216             -8.72%                     0
   +/-28       104          416            -34.75%                    11
   +/-40       137          548            -34.75%                    13
```

The world still has eleven steep signalled approaches. The city centre does not - which is `suit`
doing exactly what `world.js` says it does, *"a valley floor gets Downtown and a hillside gets The
Heights"*. The re-lay moved the lit downtown onto flatter ground and the hillside junctions outward.
**Nothing got worse; a number in a check went stale for the second time.**

**And it was already on a knife edge before it fell off.** Run the new, growing sweep against the
`e824006` tree and it stops at ring 14 with a -12.5% descent - from **1 usable approach out of 164**.
A check whose assertion rests on a single qualifying site in the whole swept square is not passing,
it is being lucky, and nothing in its output said so. The count is printed now.

Writing `±28` would have bought the same bug a third time. The sweep now **grows until the world
answers it** and prints how far it had to go, so the next move of the districts shows up as a bigger
ring in the log instead of a red check - and the ring is the early warning. It now tests a **-26.0%**
descent where the file's own prose describes about -14%, so the behaviour under test got harder, not
softer. The only constant left is where it gives up.

## Every version of the quay exemption is a blanket, measured

**2026-12-31.** `tools/geography.mjs` is red on a 410 m level stretch at `-3408,-1986` to
`-3408,-1576`. A previous agent established the important half and it holds up: the ground there is
bit-identical before and after the country work, it is a **waterfront quay**, and the check only walks
it now because the district labels moved. `REQUESTS.json` carries their arithmetic for two terrain
fixes, each of which fixes the quay and breaks something else. Their third option was the one the
check's own message invites - *"If this stretch is level BY DECISION (a deck, a quay, a runway) put it
in FLAT_BY_DESIGN"* - blocked only, they thought, on `FLAT_BY_DESIGN`'s exemptions being keyed on
SURFACE where a quay's surface is `road`, so it needs a position predicate.

**That third option is now ruled out, by measurement, and this is the new thing.** The obvious position
predicate is the one `region.js` uses to make the quay in the first place, `reach(x,y) <= MACRO.quay`:

```
  road within MACRO.quay (104 m) of water          60.36% of road samples
  road within 0.5 chunks on terrain.js maskDist    15.45%
  road within 0.25 chunks                           7.59%
  (the failing stretch itself sits at maskDist 0.385 chunks)
```

The bay runs down every ninth column, so `region.js` says it outright - *"almost nowhere is more than
two chunks from water"*. **An exemption that covers 60% of the street network is not an exemption, and
even the tightest variant that still covers the failing stretch takes roughly a tenth of it** - which
is precisely the class the mask bug of record lived in (*"72% of every shore road in the world inside
a 150 m level window"*). Writing this entry would hide any regression of that bug for ever.

**The structural cause, for whoever takes it.** `reach` is **6 m for the whole 500 m**: the road runs
along the edge of a bay column, and a bay column is a dead-straight one-chunk stripe that runs the
length of the map. A straight channel gives a constant distance field, a constant mask, and therefore
a street that cannot rise or fall. The level quay is a symptom of the straight bay, and `world.js`
already records that untangling it is *"a job of its own"*. So all three options are now costed and
none is cheap: it is Robert's, and it is his with better arithmetic than before.

## Not noise: 45 samples that were 1,065 in and 1,030 out

**2026-12-31.** `tools/roadgrade.mjs` is red by 45 samples - 2,424 of 1,170,147 against a bar of
0.2034%. The bar's own paragraph says the sweep *"moves by a few dozen gradients between runs as the
far boxes stream"*, and the bar was re-taken earlier the same day from a tree where *"the sweep was run
once"*. That reads exactly like a bar taken from one sample of a noisy measurement, and **it is not** -
which is why it was measured instead of argued. **Three runs of the same tree gave 2,388, 2,388,
2,388.** The sweep is deterministic and the 45 are real.

What they are, from a `comm` of two `RG_DUMP` dumps: **1,065 samples appeared and 1,030 disappeared**,
for a net of 35 on that pair of runs. The net by zone is dominated by one -

```
  +186 Airport   (+538 / -352)      -57 Pine forest    -53 Sunset Strip
   +49 The Heights                  -51 Old town       -36 Dry lake
   +23 Orchards                     -20 Freight yards  -15 Downtown
```

- and the Airport number is **not** airfields getting worse. The land relief across an airfield's own
3 x 3 block, before any earthwork, against `FIELD.cap` (the most earth a field will move):

```
                     blocks   median   p90     over FIELD.cap
  e824006               103   11.4 m   17.4 m   27  (26%)
  main                  115   11.5 m   19.5 m   32  (28%)
```

**A quarter of all airfields have always been sited on ground they cannot flatten.** The re-lay made
12% more airfields; it did not make them worse. Profiled at `496..512, -984` on seed 4242 the field
holds the ground at 4.5 m while the land climbs to 15.3, then releases over 14 m - 140.8% between two
samples. It is not the platform's batter failing (that would give about 1 in 3): it is a level plane
and a 32% hillside with a 64 m rim between them, and no fade length fixes a site like that.

So the measurement says two things at once, and both belong in the report: **the per-airfield fault
rate did not move**, and **the fault is real, systemic and older than tonight.** Re-taking the bar
records a composition change; fixing the siting is what brings the number down. The first is Robert's
call. The second is a world change with its own audit, and it is the one worth doing.
## Five reds from one commit were five different faults, and four were in the checks

**2026-12-31.** `footslope`, `lanes`, `groundworks`, `economy` and `faunanan` were all green at
`aed9381` and all red at `3006bce`, confirmed by running them at both commits before anything was
touched. That is as far as "they all come from one commit" takes you. They were **five separate
faults in five files, and only one of them was in the world** - and the one that was had been there
all along.

The commit re-laid the world's zones, which **re-rolls every sample any check picks off the world**:
which chunks it walks, which items it builds, which spots it calls level, which animal instance it
meets first, how many dividers fall inside its window. Four of these five checks were picking their
sample that way, and each of them reported the re-roll as a regression in a different file.

**The sentence to carry away is the one that stopped the agent before me:** a red check means
something is DIFFERENT, not that the world is broken. Each of these was found by printing the two
builds' numbers side by side and looking for what the two runs did NOT share - and in four of five
the answer was "the sample", with the ground underneath bit-identical.

| check | what it said | what it was |
|---|---|---|
| `footslope` | "a level street now runs at 12.63 m/s - the gradient model has leaked onto flat ground" | the instrument. It averaged `hypot(vx,vy)` - the velocity variable, not a speed - over a 1.4 s run, which at 15 m/s is **twenty metres** of other ground. Four of its six "level streets" read a mean gradient of 0.31 to 0.35 over the stretch it measured them on, and one ended on grass |
| `lanes` | "only 40 stretches of divider were planted in 32x32 chunks" | `planted>40` is a count of how many divided chunk edges fall inside a window of seed 413, not a property of the planter. 45 of 45 and 40 of 40 planted; 376 of 376 and 372 of 372 at +-32; 557 of 557 over five seeds |
| `economy` | "the queue at KIT'S GRILL in 1,-4 is 3 at 21:00 and 0 at 22:00" | one stall, one chunk, one seed. curb.js sets out six places and `free()` thins them to what the pavement has room for, so a counter reads 3, 4 or 5. The first one the sweep met went from 4 to 3, and `3 > 3` is false |
| `faunanan` | "roadrunner draws only 28 body boxes knocked over against 31 standing" | the three boxes were the bird's **dust plume**, which correctly stops when it is knocked over. Classified by the door the painter drew them through it is 28 and 28 at both commits |
| `groundworks` | "8 building(s) gain a floating piece when their groundworks are drawn" | **a real bug, and not a new one.** Every observation tower in the world had a detached foundation at both commits - 14 of 14 at `aed9381`, 43 of 43 at `3006bce`. The re-lay only changed which 250 items the check sampled: 0 towers before, 8 after |

### A foundation that is a ring round the footprint holds up a frame on legs at no point

`city/civic.js groundworks()` lays four stepped walls, a coping and corner quoins round the outside
of the footprint. That is right for a building, whose walls stand at the edges. An observation tower
is 5 x 5 m with its four legs at +-1.41, so **the nearest masonry was 88 cm from the nearest leg**: a
low walled square standing in the open with a mast inside it, touching nowhere.

The file already had the rule - *"A SMALL FOOTPRINT GETS A SOLID PAD, NOT A RING OF WALLS... a market
stall is a table on four legs standing well inside its own box, so a ring under it touches nothing"* -
and gated it on **16 m2 of area**, which is a proxy, and a 25 m2 tower walks straight past it.
`civic.js` cannot ask the real question (models.js imports it, so it cannot build a model), so the
ring stops needing to know: **a foundation is a raft with a ring on it.** One course across the whole
footprint at the top of the works, buried under any building's own plinth and visible under a tower
as the pad its legs are bolted to. Counted: **1,784 rafts over a 1,593-chunk sweep - 1.1 a chunk,
3.0% of the groundworks boxes** (only the ring branch takes one; the small-footprint pads and the rock
pedestals already fill their own footprint). `tools/boxbudget.mjs` reads the same 468,307 before and
after, because it counts `prop()` and placement and **has never seen a groundworks box at all** - which
is the first line of `groundworks.mjs`'s own header and is worth repeating here, since "boxbudget is
unchanged" is not evidence about this geometry.

Asked of one example of **every type** rather than of 250 positions, five types came adrift and the
check could see none of them: `tower`, `atctower`, `fishStand`, `cupcake` and `lock`. Section 4b of
that file was already written the right way round - *"over every type in the sweep rather than over
the ones that happened to get works"* - and section 5 was not.

### A heuristic that has been wrong four times about a fact the painter states outright

`faunanan` has to know which of an animal's boxes are the animal and which are the mark it leaves on
the world, because a wake, a ripple and a dust plume all correctly stop when the animal goes down.
It guessed by shape four times: a group floor (wrong for a raft of coots on rolling ground), the real
terrain under each box (better, still a shape test), judged from the standing pose rather than the
knocked one (which fixed the flattened lava lizard), and finally the premise itself - *"nothing draws
a surface effect any other way"* - which is simply false. A roadrunner's dust is three boxes 20, 28
and 36 cm thick that LIFT off the pan as they trail.

So the painters say, through a door of their own: `city/fauna.js` now hands every painter `scene`
beside `plain` and `knocked`, and `fauna()` fills it in for any caller that predates it.

**And the obvious version of that was wrong in the other direction, which cost an hour.** "Anatomy is
what comes through `plain`, everything else is scene" reads beautifully and breaks **22 painters**:
the lava lizard, the strayCat, the seal, the turtle and 18 others draw every standing box with a bare
`s.box`, because `plain` is a seven-argument wrapper and those animals have a heading to pass. The
lizard then read 0 standing body boxes and the check measured nothing at all. The door is reliable in
one direction only - *through `plain` or `put` IS anatomy, through `scene` IS a mark, a bare `s.box`
is undeclared* - and the undeclared ones still fall through to the shape test, which is right about
every wake in the game today and stops being load-bearing one painter at a time.

### Two measurements that read as faults in the thing, and were faults in the measuring

Both from `economy`, both thrown away, both worth the entry because both would have gone red on a
healthy build:

- **Attributing the queue to the drop in the whole chunk's head count** between the hour before
  closing and the closing hour, so no window is needed at all. It over-counts: `crowds()` also stops
  drawing a group at any shop with no `shop` record at 22:00, so at a counter that shuts at 22 the
  drop is the queue plus every shop-less neighbour's group - 8 against a queue of 4, twice in 69.
- **Running the window at two widths and asserting they agree,** as a self-check on the width. A
  neighbour standing between the two widths breaks it: one counter on seed 32 read 4 heads inside 8 m
  and 5 inside 12 m with a queue that can only reach 5.24 m, and the check went red at `aed9381`
  saying the window was clipping. **A window derived from the thing it measures needs no such
  argument** - `city/curb.js` now exports `queueReach(hour)` and the check asks it.

### And one assertion that could not fail, caught only by mutation-testing it

The first replacement for `lanes`'s pinned count was "every painted divider is planted". It is true
by construction: `planting()` hands back the edges it could not fill and `curb.js` takes those
**straight off the painted mask**, so an unplanted painted divider cannot exist. Refusing to plant
Old town at all left the check perfectly green. What is about the planter is the share of the
dividers THE ROAD LAYOUT asked for that it fills, so `curb.js` records the rest as `b.medianDropped`
and the check reads it: 254 of 270 over five seeds, 5.9% abandoned, worst single seed 11.1%, bound at
15%, and the mutation reads 28.1% and names the zone. **On one seed there is no bound that separates
them** - the same mutation reads 20.5% against 9.1% healthy - which is what the five seeds are for.

## 2026-12-31 - A ceiling that became the feature, and the wrong ceiling at that

`STUNT.MAX_GAME` had been noted as "1.8 s and has become the NORMAL ending". That note was right that
something was wrong and **wrong about what**, in a way worth keeping: it named the game-time ceiling,
and proposed "one number, ~2.1". Measured through `stuntRate()` itself, it is **`MAX_REAL`**, the
WALL-CLOCK ceiling, that fires - 1.82 s of air costs 3.22 s of wall clock and the 3.2 s ceiling cuts
it. Raising `MAX_GAME` to 2.1, or to anything at all, would have changed **nothing**, and the session
that did it would have reported the fault closed.

Two lessons, neither about stunts:

1. **A number derived from a premise outlives the premise.** `RATE`, `MAX_GAME` and `MAX_REAL` were
   all set against "every real ramp gives about 1.47 s of air (measured)". The land and the roads were
   re-laid under them and flights became 1.85 s; nothing re-read the premise because nothing was
   watching it. The fix is not a bigger number, it is `tools/airtime.mjs`, which re-measures the
   premise and fails when the world drifts away from it, in **both** directions.
2. **A fixed exchange rate between game time and wall clock is a bug waiting for the world to move.**
   The slow motion is paid for in the player's seconds; a fixed rate converts a longer arc into a
   longer bill. `stuntDepth()` derives the depth from the flight instead, so the cost is flat -
   measured 0.92-0.98 s added across every flight length the world produces.

The sample mattered too. The original note read "18 of 74 runs" off a small sweep. Over **10,895
flights off 702 ramps** the median flight is past the ceiling, which is a different and much worse
statement: more than half of all ordinary landings were losing `stuntLand()`'s payout, not a quarter.
`tools/stuntcam.mjs` could not have caught it - it drives 14 ramps and asks each exit to work, which
they all do. An instrument that measures the FEATURE'S WIRING cannot also be the instrument that
measures THE WORLD IT RUNS IN.
## The inverse of a camera that no longer draws anything

`tools/airaim.mjs` exists because the helicopter's gunsight was pinned to the middle of the screen
while the guns pointed down the nose. The fix hands the aircraft the bearing to whatever the
crosshair sits on, and the first version of it was **0.54 rad wrong** because the inverse solved at
z = 0 instead of at the body's own height. That was found, fixed, measured at 0.014 rad, and
mutation-tested five ways.

Three weeks later the same check read **0.34 rad**, and the cause was one layer underneath the one
that had been fixed: `aimAt()` inverts `city/scene.js map()`, the 2D painter's camera, and **the
driving view has not been painted by that camera since it went 3D.** `city/third.js drive()` builds
an orthographic camera "at the same angle, so a point lands on the same pixel as in 2D". That
sentence is true of screen X to the last bit and false of screen Y by exactly **`gnd(x,y) * lift * s`** -
the terrain height under the point. A 3D camera looks at sea level and draws every point at its own
ground height; `map()` can only bake ONE ground height, the camera's, into its origin. Measured at
seed 413 with a plane hovering at 16 m over a 9.19 m rise: the target was drawn at y 326 and the
inverse put it at y 438, **112.3 px apart**, which is 0.34 rad - twenty degrees - at 30 m.

Three things worth keeping:

**The symptom fix hid the cause.** Adding the altitude term made the sum right for an aircraft over
flat ground at sea level, which is every place a check without terrain looks. The remaining error is
the height of whatever you happen to be flying over, so on a landscape it is never zero and on a
table it is always zero - and AGENTS.md says this project does not build tables.

**`tools/projectview.mjs` compares the two cameras and passes.** It moves a point five metres up and
asks whether both cameras move it by the same number of pixels. They do: the terrain term is the same
at both ends and **cancels in a difference**. A check that only ever measures deltas cannot see an
offset, however large.

**The rule the fix is: ask the camera that drew the frame.** `project()` already picks its camera
from `drewWith[i]`, because it had the identical trap a fortnight earlier ("Project through the
camera that actually drew the view", 59ed1a9). Its inverse is `third.unproject()`, beside it, picking
its camera by the same line - not a second sum in `main.js` that can only drift. The 2D branch stays
for the classic painter, which really is drawn by `map()`.

## A decision taken per frame, inside a function that is called per frame

`city/aftermath.js footPath()` bends a pedestrian round street wreckage, and `city/streets.js
person()` calls it once per figure per frame and **adds what it returns to the position it draws the
figure at.** Anything in that position is being asserted to be continuous in x and y, whether the
function knows it or not.

It was not. It picked which way round the debris to go by testing whether the step was clear - and it
tested the *partial* step, from wherever the walker had got to, so the answer changed as the walker
came on. Measured at seed 413, the fallen signal at (155.26, 85.43) with a car parked at the kerb
behind it: a figure walking north was eased 0.96 m to the near side, and then in one 10 cm step of
travel its offset went from **+0.68 m to -4.49 m** - 5.17 m sideways between two frames, straight
across the street. Two metres on, both ways round were blocked at the weight it had reached and the
offset snapped from -0.39 to 0.

**Neither decision was wrong. Both were taken at the wrong moment.** The near way round really was
blocked and the far way round really was clear. The fault is that a question about an obstacle was
being asked afresh at every point on the approach, when its answer is a property of the obstacle and
the line.

So the probe now runs at full extent, **abreast of the obstacle**, where the detour is at its widest
and where it either fits or does not. That point does not move as the walker approaches, so the side
is settled before the ramp starts and only the ramp varies. Same two ways round, same preference, same
clearance rule, no frame in which the answer changes its mind.

**If a function is called every frame and its output is added to something drawn, the thing to test
is a sweep, not a sample.** The check now walks 8 m in 10 cm steps and asserts no step moves the
figure more than one step's worth.

## A literal left behind by a road widening, found three weeks later in a check about job counts

This is the third entry about ROAD_EDGE going from 6.6 to 9.9 (see "Two families of number" and "The
paved band vanished"), and the one that took longest to surface, because what went red was not a
geometry check.

`city/errands.js contacts()` turns a shop into a job stop with two numbers measured out from the
block edge - which is the road's own centre line. They were the literals **3** (where your car pulls
up) and **7.65** (where the contact stands, and the spot it tests for being free). At 6.6 the first
was in the kerb lane and the second was 0.8 m behind the kerb stone, on the pavement. At 9.9 neither
followed the road out: the car stops in the **inner lane**, 6.9 m off the kerb in the moving traffic,
and the contact waits 2.5 m inside the tarmac - exactly where `city/curb.js` parks the kerb cars.

Nothing went red for a shopkeeper standing in a traffic lane. What went red, in a check about how
many jobs exist, is that `contacts()` uses that same point to ask whether the spot is free, so every
shop with a car parked near it quietly left the job board. Measured over 33 seeds x 3 hours of fresh
starts, 1,272 shops: **202 struck off, every one of them by a `curbCar`**, where the 6.6 m road struck
off exactly none. The Big Score needs four shops within range of one another, so losing one shop in
six took it from 38 of 99 starts to 25, under a bar of 30.

**The distance between the fault and the red light is the whole lesson.** The symptom was a count,
three files away, and the first instinct a count invites is to widen the sample or lower the bar -
either of which would have buried a person standing in the road for good. What settled it was
measuring the same thing on the tree as it was when the check last passed: the blocked-spot count was
0 there and 202 here, with nothing in `errands.js` having changed.

`tools/bigscore.mjs` now asks the world what is under the contact's feet - `surface(cx,cy)` must read
`stone`, the footway - which is one line, fails the moment the sum drifts off the kerb again at any
road width, and names the person standing in the road instead of the missing jobs.

## THE SIX WAYS A CHECK GOES BLIND

One night produced twenty-one red checks. **Eleven of the faults were in the checks, not in the game**,
and three green checks were sitting on top of real bugs. Each failure above is written up on its own;
this is the list they have in common, and it is the one to read before trusting a green run.

A check is an instrument. An instrument can be blind six ways, and only the first is the one people
look for.

1. **It measures the wrong quantity.** `footslope` averaged `hypot(vx,vy)` - a velocity *variable* -
   and called it a speed, reporting 15.40 for a body that had travelled 2.08 m in 1.4 s.
2. **It measures the right quantity somewhere else.** `heights` took 11,919 of its 18,350 samples off
   the hill it was sweeping - one 139 m away from the dome, where the dome lifts the ground by exactly
   0.000 m. Worse, its failure message *explained* the fault it had not measured. **A check that
   explains a fault it did not measure is more dangerous than one that prints a bare number**, because
   the explanation is what the next agent believes.
3. **It samples where the fault is not.** `groundworks` takes 250 items in sweep order, and sweep
   order is decided by where the world puts things: 0 observation towers before the zones moved, 8
   after. The towers had been standing inside a ring of masonry **in every world this game has ever
   built**, 14 of 14 and then 43 of 43. The check did not start failing because the world broke. It
   started failing because it finally looked.
4. **It is not powerful enough to make its own statement.** `chimney` read a 25% rate over 220 houses,
   where the 20% floor sits 1.7 standard deviations below the mean: a false red once in every 21
   worlds. The cure is never a wider bound - it is more samples, and **the arithmetic to prove the
   new one separates**.
5. **It measures a delta, and the fault is an offset.** `projectview` compares two cameras by moving a
   point and asking whether both move it by the same pixels. They do. The terrain term is identical at
   both ends and **cancels in the difference** - so it passed, for months, over an inverse that aimed
   the helicopter's guns 0.35 rad from the crosshair. *A check built on differences cannot see a
   constant, however large.*
6. **It tests the wiring and nobody tests the premise.** `stuntcam` proves every exit of the stunt
   cinematic works, on 14 ramps. It never asks how long this world's flights have *become*, so when
   the land was re-laid and flights grew from 1.47 s to 1.85 s, the wall-clock ceiling quietly became
   the ending of every ordinary jump and `stuntcam` stayed green throughout. **An instrument that
   measures a feature's wiring cannot also be the instrument that measures the world it runs in.**

### The rule the sixth one is a special case of

Half the faults here were **a number that was correct when it was written down**: 7.65 m measured off
a 13.2 m carriageway, 1.8 s derived from a 1.47 s flight, a 16 m² area standing in for "is this
footprint small". None was a mistake at the time, which is exactly why none ever showed up as one, and
in every case the thing that finally spoke was three files away from the thing that was wrong.

So the cure has two halves and **the second is the one that gets dropped**:

- *Derive the number* from the thing it describes, so it follows when that thing moves.
- *Put a check on the premise itself*, so you are told when what it was derived from has moved out
  from under it. `tools/airtime.mjs` exists for exactly this and fails in **both** directions - a
  world that outgrew its ceilings, and ceilings sized for a world that no longer exists.

### And what to do about it

When a check goes red, the first question is never "how do I make it green". It is **which of the
three happened**: the world broke, the world changed and the check was measuring something else all
along, or the check was never able to say what it said. Tonight produced all three, repeatedly, and
told them apart only by **dating every red against a commit from before the change** and then
**mutation-testing every fix** - breaking the thing on purpose and confirming the check goes red
naming the right place. Two agents found their obvious fix *could not fail at all*, and only the
mutation said so.
## Three standing reds, and all three were in the checks

`seethrough`, `throughground` and `groundpaint` had been red for a day. Every one of them was about
what gets drawn on or through the ground, every one of them accused the game of a fault, and **not
one of the three was a fault in the game**. The three faults were three different kinds, and telling
them apart was the whole job.

### A duplicate assertion is the one that gets missed

`seethrough.mjs` asked for the literal `uFocus.y-.6` in the cutaway's band. Two and a half hours
after it was written (`f438f2b`, 12:24) that floor became a developer slider (`8d50a37`, 14:49) and
the expression became `uFocus.y+uFloor`, reading `TUNE.seeThroughFloor`. The band was still tied to
the car, which is the whole point of the assertion.

This is on the `spellbound.mjs` list as a solved problem: the identical grep in `tools/roofcut.mjs`
was rewritten the same day (`d004d8c`) into a test of the PROPERTY, with a comment explaining why.
**`seethrough.mjs` carried the same assertion and nobody looked for a second copy.** The lesson is
not "ask what the line has to be true of" - that was already written down. It is that **one rule in
two files is one rule that gets half-fixed**, and the half that is left goes red on correct code and
teaches the next person that the check is noise.

`seethrough.mjs` §5 now lifts the band's lower edge out of the shader and EVALUATES it, with the
default and the range read from `city/tune.js`. It asks the expression twice with the car at two
heights - the `roadmarks.mjs` idiom - so it names no spelling at all, and it reports what it got:
`band's car-side edge is 1.60 m above the car at the shipped 1.6 m floor (the slider's -1 to 6 m
reaches -1.00 to 6.00 m)`. Three mutations, each red on the right line: untying the band from the
car, restoring the old -0.6 m floor, and writing the edge in GLSL that is not arithmetic (which
reports that it asserted NOTHING rather than passing).

### A ceiling fitted at one spot could never fail at the other

`throughground.mjs` capped the ground cut's dither at **4,000** two-by-two blocks. The figures it was
fitted to are in its own comment:

|  | bounded | unbounded |
|---|---|---|
| seed 413 | 2,922 | 5,130 |
| seed 7 | 1,998 | **2,441** |

Read the second row again. 4,000 is **above both of seed 7's numbers**, so at seed 7 the line could
never have failed for the reason it names - the unbounded build, the very fault it was written for,
came in at 2,441. That is the trap the paragraph above it warns about in its own words (*"a ceiling
no mutation can reach is a check that cannot fail"*), half-sprung, at the spot nobody re-measured.

Then the world moved. Seed 7's gorge floor rose **10.4 m** (-17.8 to -7.4) between `dc1dd5f` and
`303c85e` - the same gorge, 26.5 m of relief either way, lifted - and the honest bounded figure there
went from 2,135 to 4,255. Both measured on 2026-12-31, the first from a detached worktree of
`dc1dd5f`, which reproduced its recorded numbers (2,922 -> 3,008 and 1,998 -> 2,135) and so proved
the measurement sound and the WORLD the thing that changed.

So on `303c85e` the one constant was wrong in **both directions at once**: too tight at seed 7, where
it failed a build with nothing wrong with it, and unreachable at seed 413, where the unbounded
mutation now reads 3,557 and sails under 4,000 exactly as 9,000 once did.

**An absolute pixel count cannot be this statement.** How much hillside stands above the sight line
is a fact about the hill, and the hills are rebuilt under these coordinates. The check now compares
the picture with ITSELF, the bound switched off, in the same run: `uToCam` is read nowhere else in
`city/third.js`, so zeroing its `y` at the moment of drawing deletes the sight-line term and nothing
else. Measured against the source mutation on the same day - seed 413 3,531 against 3,557, seed 7
5,953 against 6,010 - it is the same build, not a stand-in for one. Healthy: **34.9% and 27.0%**
against a 3% bar picked from BOTH ends - healthy and broken-on-purpose. Deleting the bound at
source takes it to **0.6% and -1.2%**: red at both spots, which the old ceiling could not do at
either.

**And it still catches a runaway**, which is what the ceiling was for: a cut that had grown to
swallow the screen cannot grow further with the bound off, so the two pictures come back the same and
the ratio goes red - not on the size, but on the bound having stopped making a difference, which is
what "band up the screen" actually means.

**A failure message must not explain a fault it has not measured.** The old one offered *"bounded by
uReach along the ground and by the line of sight above it ... one of those two is no longer
holding"*. Raising `CUT_REACH` from 50 m to 400 m moved seed 413 from 2,534 to 2,539 blocks and seed
7 from 4,255 to 4,245 - inside the noise, at both. At these crossings the hillside runs out long
before 50 m, so `uReach` has nothing to cut and was never measurable here. That half of the sentence
is gone.

### A coordinate in a check is a world fact living in a check

Seed 7's floor rose 10.4 m and nothing noticed, because `{seed:7, x:1824, y:-501}` is a belief about
the world written down once. The check now ASKS: the highest ground on a ring sweep 6 to 24 m out
must stand at least 10 m above the car. Measured +27.3 m and +24.5 m at the two crossings; flat
country reads +0 to +3. Pointed at the crane site on seed 413, where the cutaway is genuinely on but
the ground is flat (+1.6 m), it says so in one line instead of reporting a pixel count off a place
that is no longer a gorge.

### A check that cannot tell its own two hypotheses apart

`groundpaint.mjs` reported *"the bay waterline could not be found along 76 of 470 rows - the painter
changed colour, or the channel is not where this looks"*. It was the second, and the check could not
say so because it had never been given the means to.

`chan()` paints the bay's channel over exactly the road-to-road run, `TERRAIN.roadEdge` to
`48 - roadEdge`. The check scanned a hard-coded 7.2 to 40.8 m, which was every row of it when
`roadEdge` was 6.6. `a81fcd5` widened the lanes to 9.9, the run shrank to 9.9-38.1, and the scan
overhung the paint by 2.7 m at each end. **75 rows predicted from the road width alone, 76 reported**
- the extra one an antialiased boundary row. No browser was needed to find it.

The run is derived now, and the derivation is itself asserted: just outside it there must be no
channel at all, so "the channel is where this looks" stops being an unchecked belief. And a miss
says which hypothesis it is, because each row also reports whether any of the channel's OTHER three
bands was on it - water present but not `#27c8ce` is a colour change; no water at all is the channel
having moved. Four mutations, each red with the right sentence: changing the band's colour (*"the
water is exactly where this looks and THE PAINTER HAS CHANGED COLOUR"*, 380 rows), shortening the run
(*"THE CHANNEL IS NOT WHERE THIS LOOKS"*, naming rows from 30.07 m), painting past the derived run,
and - the regression that matters - straightening the channel again, which still trips the wander
test the file was written for.

### A blind spot in the spelling ledger, not closed

`spellbound.mjs` counts `.test(SRC)` and `SRC.includes/match/search`, and **does not count
`/re/.exec(SRC)`** - about 20 sites across `tools/` are invisible to it. Writing the new
`seethrough.mjs` §5 with `.exec` would have passed the ledger while adding two source-text
dependencies, so it uses `src.match` instead and the ledger total is unchanged at 193. Closing the
hole properly means re-baselining `KNOWN` for every file that uses `.exec`, which touches counts for
checks other agents hold; it should be done when the swarm is quiet, in one pass, not piecemeal.

### The HUD was masking the region under test

While fixing the above I noticed the score, frame rate, minimap, zone label and speedo in every
"terrain on its own" picture `throughground.mjs` takes. It hides overlays by a list of six ids,
**four of which match nothing in this build** - and the 3D canvas is not a child of `body` but a
sibling of the HUD inside `<main id="game">`, so a first repair that hid body's other children hid
nothing either.

I measured that version, saw the numbers barely move (7.4% to 7.5% at seed 7), and wrote in the
comment that the stale list "cost it nothing". **Then I looked at the picture and the HUD was still
there.** With the overlays genuinely hidden - walk up from the canvas, hide the siblings at every
level, so what is left standing is the canvas's own ancestor path - seed 7's bound-off figure went
from 4,578 blocks to **5,953** and the share the assertion reads went from 7.5% to **27.0%**. The
panels sit in the corners, and the corners are exactly where the cut reaches when the bound stops
holding, so the HUD had been masking the region under test and halving this check's power.

**Two rules, both already in this file, both re-earned:** a list of element names rots as silently
as a grep for an expression, and *a number that does not move is not proof that nothing is wrong* -
it can equally mean the thing you changed was not the thing in the picture. Look at the picture.

## A permanent rule that a slider could switch off

Robert's words were *"add a new rule where cars never go transparent"*, and `AGENTS.md` records it as
permanent: **Cars never fade. Street furniture never fades.** The fix made the see-through band start
1.6 m above the car, and a later commit turned that number into a developer-panel slider with the
range `[-1, 6]`.

The band's lower edge is `max(occluder base + 0.35, your car + floor)`. **Below a parked car's own
1.48 m the second term stops protecting anything**, the edge falls back to the occluder's base, and a
car standing inside a faded building's box dithers away with the building - precisely the fault that
was reported. So the permanent rule had a switch on it, in the panel, four notches down.

Two things to take from it:

- **A rule and the knob that can break it are usually written on different days by different hands.**
  The floor was a constant chosen to satisfy a rule; the slider was a convenience wrapped round the
  constant later. Nothing connected the range to the rule, because at the time the range was written
  the rule was somebody else's paragraph.
- **`tools/seesolid.mjs` could not have caught it, and the reason is the fifth entry in "the six ways
  a check goes blind".** It moves the slider to 3.25 to prove it reaches the GPU - *upward*, the
  direction in which the rule only gets safer. A check that exercises a control in one direction has
  tested half a control. It now asserts the bottom of the range against the parked car's height, read
  out of `city/curb.js` rather than written down a second time.

## The ledger could not read one of the spellings it was keeping a ledger of

`tools/spellbound.mjs` exists to count every place a check tests the *text* of a source file instead
of its behaviour, so the number can only shrink. It looked for `.test(SRC)`, `SRC.includes(...)`,
`.match` and `.search`. It did not look for **`/re/.exec(SRC)`** - a regex on the left with the source
as its argument, which is the most natural way in JavaScript to pull a value out of another module.

Closing that one hole took the ledger from **34 checks and 193 sites to 40 and 221**: six files and
28 sites that had been reading source text in a spelling the ledger could not see. None of them was
new. The checks had been doing it all along, some of them for weeks.

**The failure the ledger exists to prevent, committed by the ledger.** A check that enumerates
spellings is only ever a check of *the spellings its author thought of*, and nothing in it ever says
so. It is the same shape as the See-through slider that was only ever tested upward, and as
`projectview` measuring a delta that cancelled the term it needed - and it was found the same way, by
somebody writing a line in the uncounted spelling and asking whether the total moved. **It did not.**

Two things worth keeping:

- **Write the detector's blind spot down where the detector is**, or the next person adds a dependency
  in good faith and the ledger reports no change. I added two myself, an hour before finding this.
- **"The number did not move" is not evidence.** It is one of two possibilities, and the other one is
  that nothing was looking. The same mistake, in a picture rather than a number, cost an agent its
  measurement tonight: the HUD was covering the corners of every screenshot it was counting, the
  figure barely moved, and "that cost nothing" was written down before anybody looked at the image.

## The drawing budget could not see the ground everything stands on

`tools/boxbudget.mjs` is the game's only honest performance guard. Its own header explains why it
counts boxes and not frames: *every scenario ever measured came back at 59.9 fps while the world got
between three and eight times dearer underneath it*, so anything measured in milliseconds would pass
before a regression and pass after it. The box count is meant to be the thing that notices.

It counted `prop()` and not `streetDetail()` - the foundations, pads and kerb details - which ride in
**the same static chunk mesh** and are handed to the renderer together. **9,754 boxes on seed 413,
2.1% of everything drawn, invisible to the check whose entire job is to see them.**

**It was caught by a number that did not move.** The night a building's foundation became a raft
across its whole footprint instead of a ring round its edge - 1,784 boxes at a stroke - the budget
read the same total before and after, and that was nearly recorded as evidence the change was free.
It was evidence of nothing. This is the second time in one night: the grep ledger missed 28 sites the
same way, also found by writing a line in the uncounted spelling and watching the total stay still.

Three things, and the third is the one that nearly got away:

- **Count it where the thing really lives.** Run through the sixteen-position per-type costing the
  buried ratio uses, `streetDetail` yields 2,104 of its 9,754 boxes - a foundation is shaped by the
  ground and the block under it, and a synthetic position throws both away. *A quarter of a category
  is still a blind spot.* It is counted per item on its real chunk now.
- **A ratio whose two halves count different things is not a ratio.** Groundworks are counted but
  never buried-tested, so putting them in the denominator alone would have quietly deflated the
  buried share and made its 9.2% limit easier every time a foundation grew. The share stays over
  `prop()`'s own population, where its limit was calibrated.
- **The numbers in the comments were stale and the comments did not say when.** The header quoted a
  worst chunk of 1,534 and a buried share of 8.66%, both measured 30 December; the same sweep read
  1,303 and 0.93% before any of this. Nobody had re-measured, so the limits had quietly stopped
  meaning what they said. **A limit is only as honest as the measurement written beside it**, and a
  measurement with no date is a measurement nobody can check. Every number in that header now carries
  the day it was taken and what it included.

### A trap in the writing-it-down, not in the code

The commit for the section above has a **truncated message**: `printf` treats `%` as the start of a
format directive, so `2.1% of everything drawn` ended the string at "2.1" and everything after it was
lost. The commit had already been pushed, and `main` is never force-pushed, so it stays truncated -
the full account is here instead, which is where it belongs anyway.

**Double every `%` in a commit message built with `printf`**, or use a heredoc and `git commit -F -`.
It fails silently in the sense that matters: the commit succeeds, the push succeeds, and the only
sign is one line of shell noise above a "pushed" that looks like success.
## A point is not a rectangle, and they only disagree at the waterline

`tools/sealife.mjs` said **"2 of the 570 boxes of 'manta' are not over water"** and `tools/moorings.mjs`
said **"42 boat corners are aground"**. Both were the same fault wearing different clothes, and the fault
is general enough to be worth a name.

Every one of these painters and every moored boat asked `surface()` about ONE POINT and then drew itself
out to its own half-width. The manta is 5.3 m across, the shark's body 2.6 m long, a jellyfish's bell
.50 m wide, a Sea Ray 8.6 m. **A point and a rectangle give the same answer everywhere except at the
water's edge**, which is precisely where all of these live. `city/fauna-sea.js` has `afloat()` for it
now - the nine points of the animal's own rectangle - and `city/berth.js` does the same job for hulls.

Two things about it that cost time:

- **ASK IT AT THE POINT THE THING IS DRAWN, not at the point a search found.** The manta's placement
  search was fine; the animal then glided 15 m away from it. Adding clearance to the SEARCH halved the
  dry boxes and did not remove them (1.64% of frames -> 0.74%), because the glide is what carries it
  ashore. Clearance at placement and a test at the drawn position do different jobs and you need both.
- **A RIGID BODY ASKS ABOUT ITS EXTENT; A TRAILING MARK ASKS AT ITS OWN POINT AND IS DROPPED.** Asking
  per box and skipping the dry ones is right for a wake, which may simply run out at the waterline, and
  wrong for a ray, which would lose a wing. Getting that backwards is how `faunanan` came to mistake a
  dust plume for a limb.

## The check that could not fail on three of its own fixes

Eight mutations of `city/fauna-sea.js` were run against `tools/sealife.mjs` as it then stood. Five went
red. **Three could not redden it at all** - the shark's body and both of the orca's wakes - and every
one of those three fixes was real: the shark's dry box is on seed 32, chunk 0,-21, at t=61.61.

The check was asked of ONE SEED at SIXTEEN INSTANTS. The arithmetic says that cannot work: a box over
the wrong ground happens at about **one box in ten thousand**, concentrated in particular chunks at
particular points of a sixty-second glide, so sixteen instants of 570 boxes expects **0.6** dry boxes.
It found 2 and named one animal while four others had the same fault. More instants of the same world
does not help, because the chunk is not in that world. **It wanted more worlds**: three extra seeds at
97 instants, and all three mutations go red.

It was also asking the wrong question of each box. `w.surface(o.x,o.y)` is where a box is PUT; its
corners are where it is DRAWN, and the orca's tail is .80 m across. Asked of corners it found 48 more
boxes and the two wake mutations became reddenable at all.

## The window moved and took a different blind spot with it

`tools/moorings.mjs` swept `for(j=0;j<46;j++)for(i=0;i<46;i++)` of seed 413 - one square of one world.
Widened to `+-23` it picked up the coast town's marina, four boats aground that 0..46 had never reached
because Breakwater is at y = -1000, and **lost Canal town**, whose chunks on seed 7 are at i 37..44 -
109 boats on dry land, every one of them, invisible again.

This is "A hard-coded sweep window is a proxy for *where the zone is*" (above, `tools/obsidian.mjs`)
happening in a second file, and the lesson had already been written down. **Moving a window trades one
blind spot for another.** `zone()` is a hash and costs nothing, so the sweep walks a 193 x 193 lattice
of it first and builds only the chunks each zone is actually in: ten zones including the bamboo channel
at 36,-80, for fewer chunks built than the square cost. The check prints its per-zone hull counts every
run and fails if fewer than eight zones are found mooring a boat, because these faults arrive by the
zone-full - every boat in Canal town, or none - and a zone that is not sampled is a zone the check says
nothing about.

## A tolerance in an assertion is a budget for being wrong

`assert(aground.length <= boats*.25)`. A quarter of the fleet could be standing on dry land and the run
would be green, and 42 corners duly were. **A boat either floats or it does not**: the bound is nought
now and the world was fixed to meet it, not the other way round. The same assertion also measured
`b.hw*.9` - 90% of the way out - so the outer 43 cm of an 8.6 m hull was never asked about, and it
filtered to `boat` and `copboat`, leaving out the jetski, which `physics.js` gives the same
`cls:'boat'` and which cannot drive on sand either. 41 of 72 Lake jet skis were sitting on the beach
with all four corners dry.

## A skirt that holds at the median does not hold at the ends

`city/rail.js` buried every part of the track .75 m deep so that lengths at different heights still
overlap, with a comment saying that holds "up to about one in five - steeper than any railway".

**It is not steeper than this railway.** `tools/rail.mjs` section 3 measures the line's gradient over
the BODY of each run and says in its own comment that it skips the last 200 m at either end, where the
run meets the water and the corridor cannot lift the land. Section 5 builds the model at every position
including those ends. Measured over three seeds: **348 rail chunks, median worst gradient 3.83%, 55 of
them steeper than 20%, 20 steeper than 50%, worst 103.8%**, and 90% of the steep ones within one chunk
of a run end. A constant chosen against the median of a thing is wrong about its tail, and `DEEP` is
the fall over one length now - derived, so the overlap is the part's own thickness at any gradient.

**And the obvious fix was worse.** Shorter lengths is what a staircase wants, and it takes this model
apart: a length of rail is held by the sleeper AT ITS MIDDLE and by nothing else, so a length must be an
even number of sleeper bays. Cut to 2.67 m, a rail on seed 4242 chunk -36,24 came out 24 cm above the
only sleeper in it and floated clear in three pieces - at 27%, a gentler chunk than the one the fix was
for. **Before cutting a thing finer, ask what holds it.**

## A check that greps a function's text is reading its comments too

`tools/rail.mjs` asserts the track model has no sleeper count written into it: `!/\b2[01]\b/` over the
text of `railModel`. A comment added to `city/rail.js` saying that 20 of 348 chunks are steeper than one
in two turned it red while the code it guards was correct. That is `tools/spellbound.mjs`'s whole
subject arriving from a direction it does not count - not a changed expression, an added SENTENCE - and
the answer is cheap, because the assertion was never about the prose: strip the comments first.

## The only evidence that settles whether a check was ever able to see its own subject

When a check goes green after a fix, two stories fit: the fix worked, or the check cannot tell.
Mutation-testing the NEW check against a broken world separates most of them. It does not separate
this one, and this one is the expensive kind.

**Run the OLD check against the new fault.** An agent fixing `moorings` broke the world deliberately
— 108 boats sitting on dry land — and ran the check *as it had been that morning*. It came back
**GREEN**, silently, on a world with a hundred beached boats in it. Nothing else proves that the
check was never capable of seeing the thing it was named for.

Almost nobody does this, because by the time the fix is written the old instrument feels like
history. It is not history: it is the thing that was guarding the game for however long the fault was
there, and whether it could ever have spoken is the only question that says how much else it is still
hiding. In this case the answer was a quarter of the fleet — the check had
`assert(aground.length <= boats * .25)`, **a budget for being wrong** rather than a statement about a
world, so 156 beached hulls were inside its allowance by design.

This sits directly on "THE SIX WAYS A CHECK GOES BLIND" above. The dangerous failure is never a check
that goes red wrongly — somebody looks at that within the hour. It is a check that stays green while
nothing is looking, and the old-check-new-fault mutation is how you find out which you have.

**Standard for this repo:** when a fix makes a long-standing red go green, mutation-test in BOTH
directions — the new check against the old fault, and the old check against the new one. If the
second comes back green, say so in the report and in the entry here, because what you have found is
not a bug that is fixed, it is a guard that was never standing.

## "A flake" was a check that did not know the rule it was testing

`tools/getin.mjs` passed when run alone and failed in a loaded batch, so for days it was filed as
browser timing and left. It was nothing of the kind. Three separate faults, none of them timing:

1. **It asserted a dotted line where the game correctly draws none.** `city/main.js` draws no guide
   line while `carNear()` is true, because inside about `carLength/2 + 1.9 m` you simply press Get in
   and a line to a car you are touching is clutter. The check asserted a line wherever the walker
   happened to land. It looked intermittent only because **traffic moves between runs**, so the same
   spot was sometimes inside that radius and sometimes outside.
2. **Then it stood on the boundary instead of clear of it.** Backing off until `carNear()` goes false
   leaves the walker centimetres outside a line that moving traffic redraws every frame - measured at
   5.4 and 5.2 m against a threshold near 4.1 - and a car drifting in between the step and the press
   put it back inside. *A measurement taken at the edge of the thing being measured is a coin toss.*
3. **And it could not tell a broken walk from a target that drove away.** `carToward()` picks a
   moving car on purpose when it is the only one in sight, and when that car leaves, the walk not
   finishing is the game working. Nothing outside could see which had happened, so a correct refusal
   and a real fault produced the same red.

**"Flaky" is a diagnosis, and it is almost always the wrong one.** It ends the investigation while
leaving the check in place, which is the worst of both: nobody trusts it and nobody fixes it. Every
time this repo has looked closely at a "flake" it has found a check asserting something false, a
measurement taken at a boundary, or two different outcomes collapsed into one red. **Before writing
"flaky", say what the two runs did differently** - here it was one number, the distance to the
nearest car, and the game's own rule was sitting on the element in `line.dataset.near` the whole
time.

`city/main.js` now exposes `__dev.autoWalk()` so the chosen car is visible from outside, because the
thing that made this untestable was that nobody could see what the walk was aimed at.
## A hand-over's headline fault was at a place with no feature on it

**2026-12-31.** The brief for the airfield work opened with a profile: seed 4242 at `496..512,-984`,
*"the field holds the ground at 4.5 m while the land climbs to 15.3, then releases over 14 m - 140.8%
between two samples"*, and a conclusion drawn from it - that airfields are sited on ground they cannot
flatten, and that the earthwork's cap is the criterion to refuse them on.

**There is no airfield at that point.** The area is part-taken by the bay, `city/airport.js fieldOf`
returns null, and not one cubic metre is moved anywhere on it. The 140.8% is raw shore bank with an
apron painted up it. The number was real, the place was real, and **every word about the mechanism was
the opposite of what is there** - it is not an earthwork failing to cope, it is an earthwork that was
never laid.

Twenty minutes with a profile script, before a line of code was changed, is what separated them. The
general form: **a hand-over gives you a number and a story, and only the number is evidence.** Go to
the coordinate and ask the world what is at it - which feature claims it, which function last touched
the height - before you accept the sentence attached to it. This is the sibling of *"a check that
explains a fault it did not measure is more dangerous than one that prints a bare number"*, three
screens up, and it bites the same way: the explanation is what the next person acts on.

### Measure the neighbourhood, not the district

The fix the brief asked for - refuse any airfield whose block relief exceeds `FIELD.cap` - was costed
and **it does nothing**, which is only visible if you count the ground you hand back:

```
                                               Airport   Dry lake   NEIGHBOURHOOD, any zone
  as it shipped                                     640         35       785
  whole site required                               214         86       402
  whole site AND relief <= FIELD.cap                 57        211       363   (composition RED)
```

157 cliffs leave the airfields and 125 arrive on the dry lakes that replace them, because an over-cap
site is steep whatever is built on it. **A district refused is not a fault removed - it is a fault
handed to whoever gets the ground.** Any check scoped to one zone name would have called that a 73%
improvement. Count the neighbours, or a zone-scoped number is a measure of where the label is.

### Three traps that cost time in one evening

- **`World.surface()` is a different function before and after streaming**, and nothing says so. A
  chunk's `over` lines - an airfield's runway, taxiway and apron - are consulted through `ch?.over`,
  and `ch` is null until the chunk is generated, so the same point reads `grass` cold and `road` warm.
  Two profiles of the reported fault came back saying the samples were not road at all and therefore
  could not be what `roadgrade` had measured. They were; the profile had not streamed. **And
  `stream(x,y,r)` drops what is outside its radius**, so a loop that streams a 7 x 7 block of chunk
  centres leaves only the LAST neighbourhood loaded - stream last at the point you are about to ask
  about.
- **`env VAR=1 VAR2=2 node ...` through an unquoted shell variable does not split in zsh.** `for v in
  "AF_RIM=182 AF_PAVELAY=1"; do env $v node ...` sets `AF_RIM` to the string `182 AF_PAVELAY=1`,
  `Number()` of it is NaN, and `FIELD.rim=NaN` quietly deletes the basin from the whole world. It
  produced a plausible, badly-wrong row in an experiment table - the only tell was that the combined
  result was worse than either half.
- **An experiment run on top of a dominant fault measures the fault, not the experiment.** The fade
  lengths were first tried on the shipped tree, where three quarters of the Airport cliffs were
  part-built fields with no earthwork at all, and read as a 2.8% improvement that could have been
  anything. Re-run on top of the siting fix they are unambiguous and the sign is different. Fix the
  biggest thing first, then measure the next one.

### A `max` statistic 0.58 points under its bar is not passing

`tools/geography.mjs` gained a second failure from this work and the ground under it is **bit-identical
before and after**, printed both ways. Its cliff test is a MAX over road samples: before, 39.42% at
`-434,-432` over 44,503 samples, against a 40% limit. The siting fix gives a dry lake the full street
grid where an airfield had only perimeter streets, so the sweep walks 0.6 km more road - 303 more
samples - and one of them is a pre-existing 40.64% step at `1296,2074` on seed 4242 that the check had
never been given.

That is AUDIT's category four with a twist: **more samples is the standard cure for a share and the
standard way to break a maximum.** A max over a sample that grows with the world is a statement about
the sample. Nothing here moves the bound - 40% is the right number and the step is a real cliff - but
the next person to widen a sweep should expect its maximum to go red, and should date the point before
believing the change caused it.

**And the step is `city/rail.js`'s.** Measured with `railGround` called directly against the natural
ground, the railway's fill beside the crossing at `x=1296` is -1.20 m at `y=2072`, -0.69 at 2074,
-0.11 at 2076 and 0.00 at 2078: the crossing ramp's shoulder closing to nothing over six metres, with
the chunk-edge street of a Rail line chunk running straight across it.

**Fixed, once the file was released.** Six metres is `CORR.roadOut - CORR.roadHalf`, a fixed-length
handover carrying up to `CORR.dropCap` of fill - the eighth site `GEOGRAPHY.md` lists - and
`roadHalf` was a literal 7, the 6.6 m carriageway of the day, now inside the 9.9 m one, so the fade
was happening ON the tarmac. Both are derived now. The step at `1296,2074` reads **9%** instead of
40.64%, `geography`'s cliff maximum is back to the 39.42% at `-434,-432` that `6008cf2` reported to
two decimals, and over every level crossing in the world (446 chunks, three seeds, 107,040 road
samples) the samples over 40% went **1,394 to 618**.

**Two things about the measuring, both of them the point of this entry.**

- **Go to the population, not the coordinate.** `1296,2074` is one pair of samples. Sweeping every
  Rail line chunk in the world first turned a one-sample curiosity into 1.302% of a 107,040-sample
  population - eight times the world average - and that is what justified touching somebody else's
  earthwork at all. It also showed what the fix does NOT reach: the worst rail-line sample is 157.05%
  at seed 7 `442,-2012`, a formation standing 6.9 m above The Sound, and it does not move by a sample.
- **The derivation that costs samples still ships.** Deriving `roadHalf` from `ROAD_EDGE` makes the
  count twelve WORSE (606 -> 618 in 107,040) because a wider full-strength ramp pulls more fill toward
  the crossing. It ships anyway: a fade that begins inside the carriageway is wrong about the thing it
  describes, and the next person to move the road would inherit it silently. **A count is evidence
  about this world; a derivation is evidence about every world after it.**
## A flag on the root of a scene graph is a flag on everything under it

three.js was recomposing the matrices of all 698 objects in the scene every frame, 301 of which -
the contents of the chunk meshes, and the ground glows a car only poses when it is braking or has a
siren on - never move at all. The obvious fix is `matrixAutoUpdate=false` on the ones that do not
move, and it was made, and `updateMatrixWorld` went from **5.3% of all CPU to 5.5%**: that is, not
at all.

The reason is one line of three.js. `updateMatrixWorld(force)` recomposes an object's local matrix
if its own flag is on, and **composing a matrix sets `matrixWorldNeedsUpdate`, which turns `force`
on for the whole subtree below it.** The Scene is the root of that subtree and its flag was on, so
every frame it recomposed an identity matrix and forced all 698 descendants to recompute their world
matrices whatever their own flags said. The 301 were skipping the compose and doing the multiply
anyway. With `scene.matrixAutoUpdate=false` as well, the same measurement reads **2.6%**.

Two things worth keeping:

- **"The number did not move" was right, and it was not evidence the change was wrong.** It is on
  this file's list twice already from one night - a ledger that could not see `/re/.exec(SRC)`, a box
  budget that never counted the foundations - and this is the same shape a third time. The flat
  number meant *something upstream was overriding the thing being measured*, which is a different
  fault from "it does not help".
- **Before switching a per-object flag off, ask what the root does.** Any tree walk that carries a
  `force` or `dirty` flag down has this property: the cheapest place to leave work switched on is
  also the place that switches it on for everybody.

## A forced layout does not care which API asked for it

`city/main.js hud()` read `act.getBoundingClientRect()` every frame, which is a synchronous layout,
and `hud()` changes the clock, the score and the speed before it gets there, so the page was being
laid out for that one read: **3.4% of all CPU**. The fix gates the read on a signature of everything
that can change the button's box - its text, its classes, the window.

The signature contained `innerWidth`. **`innerWidth` forces a layout too.** Measured in the page
itself: 0.015 ms to read it with the clock's text just changed against 0.000 ms with nothing dirty,
beside 0.020 ms for a `getBoundingClientRect` on the score block. So the first version moved the
cost and removed none of it - and the profile said so plainly, if anybody read both lines at once:
**`getBoundingClientRect` fell out of the top thirty and `hud`'s own self time went from 0.7% to
4.4% in the same breath.** The layout had simply moved into the frame of the JS function that
triggered it, because a property getter has no native frame of its own.

The window's size is now read on resize and on rotate and nowhere else.

- **A cost that disappears from one line and appears on another has not been removed.** The giveaway
  is the sum: 3.4 + 0.7 before, 0.0 + 4.4 after.
- **The list of layout-forcing reads is longer than the one everybody knows.** `innerWidth`,
  `innerHeight`, `offsetTop`, `scrollTop`, `getComputedStyle` and `getBoundingClientRect` are all the
  same event. The question is never "is this an expensive API", it is "is layout dirty when this
  line runs".

## A check that compares a thing with a wider copy of itself cannot see its own margins

`tools/sightsweep.mjs` holds that street life is built for the picture and that nothing which could
appear in the picture is lost by it. Its first version ran the sweep at the honest radius and again
at the old one, and compared every box that could be in shot. It went red correctly on a radius
20 m too short, and red correctly on the sweep being handed the chunk-mesh prefetch radius again.

Then both of its margins were mutated - the chunk half-diagonal from 34 m to 10, and how far a
figure's drawing reaches past its own feet from 6 m to 0 - and **it came back green on both**, because
BOTH SWEEPS USED THE MARGIN. A comparison of a thing with a wider copy of itself is blind to anything
the two have in common, which is the same shape as `projectview` comparing two cameras by a delta
that cancelled the term it needed.

That half is fixed: the two margins moved onto the instance so the check can turn them off, and the
comparison is now against a reference sweep with nothing culled at all.

**And they are STILL green, which is a different thing and is written into the check rather than
explained away.** The people in a chunk are placed around its middle, so a chunk whose centre is
60 m off has nobody within the 42 m the picture reaches and dropping it costs nothing anybody can
see; and nothing at those eight places stands in the 6 m band just past the sight with its head in
shot. That is the third of the six ways a check goes blind - **it samples where the fault is not** -
and the honest report is that this check proves the radius firmly and proves neither margin at all.
The file says so, in the mutation table, where the next person will read it before cutting one.

## Two page loads are two different pictures, and the null says how different

A before/after screenshot at the same seed, spot, camera and clock differed in **2.81%** of its
pixels, which read as "something moved". The same tree photographed twice differed in **3.57%**.

The fleet is spawned with `Math.random()` and every pedestrian walks on its own clock, so two page
loads are two different worlds (PERFORMANCE.md's own trap 13, in a picture rather than a number). A
pixel diff between two runs of this game is a measurement of the spawner unless the null is taken
first, and with the null in hand the reading is "the two builds are not further apart than two
photographs of one build" - which is all a screenshot can ever say here.

What settled it instead was a comparison inside ONE frame: `tools/sightsweep.mjs` runs the sweep
twice in the same page at the same instant and compares the boxes that could appear in the picture by
their eight projected corners, to four decimals, colour included. 2,038 boxes, nothing missing.
**When the thing you are comparing is rebuilt every frame from a clock, compare it against itself in
one frame, not against a photograph taken a minute later.**

## A guard on the frame rate goes off when the game gets faster

`tools/simpairs.mjs` refused to measure anything, with "THE THROTTLE DID NOT TAKE": it declined any
half that came back faster than 45 fps, on the reasoning that an unthrottled phone viewport reads
16.6 ms on this Mac, so anything near 60 means the CPU throttle was never applied. That was correct
when it was written, three days ago, when the game ran at twelve frames a second under a 6x throttle.

The drawing half was halved. The build it was pointed at ran at **45.2 fps under a 6x throttle** and
the tool refused it - a bound that fails on a healthy build, which is the worst kind, because the
first thing anybody does with one is raise it.

It is not raised. It is replaced by measuring the premise: a fixed arithmetic loop timed in the page
with the throttle on and again with it off, a second apart. The ratio IS the throttle - it reads
5.2 to 5.4 at a nominal 6 - it is a property of the emulation and not of the game, and no amount of
making the game faster can move it. The number is printed on every run so a reader can see what the
measurement was actually taken under. Mutation: run with `--throttle 1` and the ratio comes back at
about 1 and the tool refuses, which is the case it exists for.

**Every ceiling in a performance tool should be asked: would this fire if the thing it guards got
BETTER?** This one would, and did.

## A parked car has no tail, and five ways of measuring one went wrong first

Robert asked for *"a smooth 60fps at all times"*. By 31 December the median was within half a frame
of 60 on a phone-class budget and the 95th percentile was at 41 fps, so the job became the TAIL.
Everything in `PERFORMANCE.md` up to that point had been measured **parked**, on purpose and for a
good reason - a before and an after taken in two different places is not a comparison. But the spikes
a player feels are chunks entering the view, meshes being built, the distant relief being recentred
and the world being generated as you cross a chunk boundary, and **none of those happen to a car
that is standing still.** `tools/tailcost.mjs` drives. Five things about measuring a tail cost a
measurement each, and four of them are general.

### 1. The instrument wrapped the function the game had stopped calling

`tailcost` wrapped `third.far` and reported **0 ms of distant relief** on a build whose two worst
frames were 149 and 142 ms, two hundred metres apart - the recentre spacing exactly. The relief work
had moved into `farTick`/`farSlice`/`farCommit` in the same change, and the 128 ms landed in the
tool's residual bucket, "sync, other". An instrument that names its buckets after FUNCTIONS goes
blind the moment a function is split, and it goes blind SILENTLY: the bucket reads zero, which looks
like a fix. It now wraps the whole family and says so in a comment. **A residual bucket is the only
thing that saved this**: without "sync, other" the 128 ms would have been invisible rather than
merely misfiled.

### 2. The governor gives smoothness back as resolution, so a smoother build measures slower

This is `PERFORMANCE.md` trap 2 running the other way and it is worth its own entry. The governor
drops `city.quality` when frames average worse than 24 ms and raises it again after five smooth
seconds. A build with FEWER long frames therefore gets handed a BIGGER picture, and is then measured
drawing it. Two paired runs came back at `quality 0.6-0.8` for the before half and `0.6-1.0` for the
after half - up to `(1/.6)^2` = **2.8x the pixels on some frames** - and the smoother build read
3.5 ms slower at the median. Nothing in either number said so.

`tailcost` now pins `city.quality` every frame (not once: the governor reacts to the frames the run
itself is producing and climbs out from under the measurement) and prints PINNED beside it. The
general rule was already in this repository in words - *"any fps figure quoted without the quality it
was drawn at is two different pictures wearing one number"* - and had only ever been applied to the
case where the world got heavier. **A control loop that defends a metric will hide an improvement to
that metric exactly as well as it hides a regression.**

### 3. A ceiling no mutation can reach, found for the third time in this file

The new `framebudget.mjs` section asserts that no one frame rebuilds the whole distant relief. The
first version measured the worst slice against a COLD rebuild of the grid, with a 40% line. Mutation
-tested by putting `sync()` back on the one-call `far()`, the whole-rebuild-in-one-frame build read
**30%** - because a 240 m shift reuses most of the grid and so costs a third of a cold one. The line
written to catch exactly that build could not have caught it. Measured against the recentre's OWN
total instead, the same mutation reads 100% and the shipped build 19-27%, so the line has power at
both ends. **Pick the denominator that the fault moves**, not the one that is easiest to measure.

### 4. The first rebuild measures the compiler, not the rebuild

The first slice of the first sliced recentre cost **4.6 ms against 0.0-0.5 ms for all eighty after
it** - with `farBegin` at 0.00 ms and the typed-array pool already allocated, so it was not
allocation. It is V8 compiling `farSlice` for a branch it had never taken: a cold build reuses
nothing, so the reuse path runs for the first time on the first SHIFTED rebuild. Reading the first
recentre would have named a compile as a hitch and sent the next agent after it. The check does two
recentres and reads the second, and says why in a comment.

### 5. Four typed arrays a rebuild is 29% of the recentre, in one frame

Splitting `far()` into slices reintroduced the allocation the one-call version had been careful to
remove - four fresh typed arrays, 370 KB, per rebuild - and it all landed in the first slice. The
fix is two sample sets per view, written alternately, because the samples being REUSED come out of
the live mesh's own `userData`: a single pooled set would be read and overwritten in the same breath.
**When you spread a piece of work over frames, the thing it was reading may be the thing it is
writing**, and the frame that used to do both at once was hiding that.

### What the tail actually was, with numbers

`tools/tailcost.mjs`, seed 413, driving 1,080 m north from 648,408 on a rail at 18 m/s, phone
viewport, 6x CPU throttle, **2,543 frames** - so p95 rests on 127 frames and p99 on 25:

| what dominated the frame | frames at or over p95 (44 ms) | their average |
|---|---|---|
| the simulation CATCHING UP after an earlier spike | **67 of 127** | 58-81 ms |
| a chunk mesh being built | 34 | 55.8 ms |
| the world being generated (a row of 7 chunks) | 22 | 68.4 ms |
| the distant relief recentring | 5 | **176.2 ms** |

**More than half the tail was its own echo.** `city/main.js` charged a frame's whole length to the
1/120 s accumulator, capped at a flat quarter of a second, so one 257 ms hitch handed the next frame
thirty steps - which made THAT frame slow enough to hand the one after it a dozen more. Fifty frames
over 2.5x the median, each dragging **4.16 frames** of more-than-1.5x-median behind it. The cap is
now `TUNE.catchUp` frames of the device's own steady frame time, measured by a median tracker in
`main.js` that runs on every device (the frame-rate meter's ring is written only on a desktop with
the HUD up, and Robert plays on a phone).

## One of two earthworks had a shore gate, and the check named after the other one was green

**2026-12-31.** `city/terrain.js under()` multiplies everything it builds by a mask that brings the
land down to meet any water near it. The two EARTHWORKS - the airfield's platform and the railway's
formation - are applied **after** that mask, out in `town()`, so neither is masked unless it is handed
the mask explicitly. The airfield has been handed it since the day its basin was found holding the
land at the field's own level up to a lakeshore (`lay`, `city/airport.js aptGround`). **The railway
was handed nothing**, and had never been.

What that built, seed 7 at y=-1432 where the line is at x=456 and The Sound reaches x=430, walking
east on ground `World.surface()` calls road the whole way:

```
  x=432  0.00 m     x=438  0.17 m     x=442  2.68 m     x=446  5.16 m
  x=434  0.03 m     x=440  0.28 m     x=444  5.08 m     x=448  5.24 m
```

0.28 -> 2.68 -> 5.08 is **120.0% twice**, against a 40% ceiling: 4.8 m of ballast standing twelve
metres from the sea with nothing bringing it down. With the gate the same bank is 41.8% and
`roadworthy()` accepts every sample of it. World-wide, `roadgrade` went **1,989 -> 1,923** over the
ceiling; a `comm` of two `RG_DUMP` dumps on position alone says **76 samples truly gone, 10 truly
new, 68 in the same place with a changed value**, all of them in Rail line / Army base / Training
ground, and the worst of the family **120.01% -> 59.37%**.

### The old-check-new-fault mutation, and it came back green

`tools/rail.mjs` is the railway's own check. Run against the world with the gate removed - 120% walls
at the waterline, in its own zone - it **passes, exit 0**, and prints its usual line about track
models and crossings. It was never able to see this, and for a reason that is not a bug in it: it
measures the line - gradient ALONG the track, earthwork depths, crossing steps, the model. The fault
is at right angles to every one of those. That is the sixth way a check goes blind, "it tests the
wiring and nobody tests the premise", and it is why `tools/railshore.mjs` now exists beside it rather
than inside it.

`tools/roadgrade.mjs` DID see it, as 144 numbers with a zone name attached in a list of 1,989. Seeing
a fault as a percentile is not the same as being told the railway has no shore gate.

### Two ways the NEW check was blind first, both caught by measurement rather than by review

1. **It asked a ring of chunk zones whether it was "at the water".** That marked a **25 m hillside
   embankment two chunks from a lake** (seed 413, -1257.6,-1560, 76.1%) as a shore fault and accused
   the new gate of a batter on a hill. Whether the shore is acting at a point is the MASK's answer,
   not a zone's: `city/terrain.js` now exports `shoreLay`, the very value the earthworks are handed,
   and at that point it is exactly **1.000**. One definition, read by the world and by the check.
2. **It probed the gate on the centre line only.** `bump(|dx-toe|)` is zero there, so there is no cess
   drain at the probe - and removing the gate from the drain **alone** left the check GREEN. The gate
   now gets driven across the earthwork's whole declared width at 0.2 m, and that mutation is red at
   0.079 m, 14.0 m out, which is the toe of the batter where the ditch is.

Both were found the same way: break one half on purpose and look. Neither would have been found by
reading the file, and §1 looked completely convincing before either.

### And what the scope of §2 had to be, which took an hour to get right

Three scopings were tried and two were wrong, each wrong in the same direction - accusing this gate
of somebody else's wall:

- **by distance from the line** (±37.6 m, the railway's own declared reach): catches the CHANNEL's
  banks where the line runs down the military country's own channel column, 95% at seed 7 876,-1160.
  Measured with the gate and without it: **95.5% and 94.8%** - not this fault.
- **by `railEarth`'s `dev`**, the earth tipped on the centre line: at that same place `dev` is 2.20 m,
  which looks like an embankment, but `taper` is **0.034** - the line's very end - so almost none of
  it is built. `dev` is the railway's INTENTION, not what stands there.
- **by how much of the surface the railway actually decides**, measured by driving `railGround` twice
  with the ground a metre apart: it returns `h*(1-w) + (its own level)*w`, so the difference hands
  back `w` and nothing else. That separates the two cases cleanly - 0.03 at the channel bed, 0.97 at
  the formation - and names no expression in `city/rail.js`, so it survives improvements to it.

**The lesson worth keeping: when a check is red, the second question after "is the world wrong" is
"is this fault MINE to name". A wall within reach of the thing you are checking is not evidence that
the thing you are checking built it, and the cheapest way to tell is to build the world both ways.**

## A proximity figure that measured the lattice instead of the water

`GEOGRAPHY.md` reported, and I repeated twice, that **82% of every over-steep road sample in the game
is within 48 m of a bay column**. It became the headline reason to spend a session on the bay.

It counted distance to **`mod(i,9)===0` — the lattice where a channel MAY be** — not to a channel
that is there. The sound, the ocean, the districts, the preserve and the West End take many of those
columns first, and the hilly biomes put their channel on every eighteenth. Re-binned against water
that actually exists, it is **58%**, and the 369 samples in the gap sit beside a dry column. **A
shore bank with no shore is not a shore bank.**

Then the classification overturned the fault's shape as well. Of three candidate fixes named in the
brief — reshape the channel, fix the bank, stop roads running along the lip — **the answer was none
of them.** The bank is a steady **33% and perfectly drivable**; the cliff is where the **road bench**
meets it, a ten-metre jump in the shore mask handed back over four metres of road, on a bank that
turns distance into height at about a third. Widening the gate was measured: 87.8% → 80.8%, the step
moved two metres and stayed.

Three lessons, and the first is the one that nearly cost a session:

- **A proximity measurement is only as good as what it measures proximity TO.** "Near the lattice"
  and "near water" read identically in a histogram and differ by 24 points. The mistake is invisible
  in the number and obvious in the definition, which is why the definition belongs beside the number.
- **The premise of a brief is the one thing the agent cannot check against anything else** — and this
  is the third brief of mine to carry a wrong premise in a day. The other two: a worked example whose
  coordinates had no airfield on them, and a commit described as touching four files it never
  touched. All three were specific, confident, and taken from an earlier report rather than measured.
  **A number with coordinates attached reads like a measurement even when the sentence around it is a
  guess.**
- **Ask what the fault IS before choosing between fixes for it.** The classification cost an hour and
  eliminated all three candidate shapes. Any of them would have been a session spent making something
  that was not wrong slightly different.

## A blend towards the ground is the HILL's slope plus the batter's, and the constant only ever named one of them

**2026-12-31.** `city/rail.js CORR.batter` is 2.8 and says "the fill side, 1 in this - loose stone will
not stand steeper than about this". The code built the face as a smoothstep from the formation's level
down to `h`, the ground at each point. That is the thing to notice: **an interpolation towards the
ground under it has the ground's own gradient in it.** Its slope is `h'(1-f) + (S-h)f'`, so on a
hillside falling at 29% a "1 in 2.8" face is 29% + the batter, and the constant is only ever the second
term. On level ground it is also 1.5x what the constant says, because a smoothstep's steepest point is
1.5x its average.

So there were two faults stacked, and **fixing only the loud one made the world worse**:

- The loud one: `CORR.dropCap` clipped at 5.5 m the drop the run was sized from, and `CORR.sideAt` read
  that drop at a fixed 15 m out. A 9.5 m fill got a 5.5 m bank's run. 76.08% at seed 413 -1257.6,-1560.
- Widening the run until the blend's AVERAGE matched the constant took the railway's own added slope
  from 79.6% to 57.5% and left the finished ground at **75.0%** - twelve metres further out, on the
  lattice road that runs 24 m from every rail line, and road samples `roadworthy()` rejects went
  **71 -> 186**. A fix that moves a cliff reports as a fix; this one also lengthened it.

The face is now a plane at the declared slope - written as the fill that is LEFT (`|D| - slope*out`)
rather than as a weight, which needs no division and is the same one line for cut and fill. Its slope
is the constant, whatever the hill does, and the hill's own gradient appears only where the bank has
already landed.

### Four things that were the same fault in four different terms

Every one of them was a length that was right for a five-metre bank, and none of them moved when the
bank did. They only became visible one at a time, each after the previous was fixed:

1. `dropCap` clipping the drop - the one in the brief.
2. `sideAt` reading that drop at a fixed 15 m, while the bank reached thirty.
3. `ditchAt` clamping the cess drain to 14 m - which was `toe + batter*dropCap + halfBed = 22.5` m's
   worth of bank, so it used to sit at the foot. On a thirty-metre bank it is a 0.34 m ditch with 2.1 m
   sides, **25% of its own by construction**, cut halfway DOWN the face.
4. `CORR.ramp` carrying the crossing road's climb as a smoothstep over a fixed 32 m: 9.8 m of fill at
   seed 413 -1272,-1620 climbed at **46%**, and that is a ROAD. `CORR.roadRun`, the fade ALONG the line,
   was taken off a fixed length in December for exactly this reason; the reach ACROSS it was left.

### Three ways I broke it myself, each found by measuring and none by reading

- **A soft hinge that goes negative.** `.5*(v+hypot(v,k)) - k/2` is 0 at v=0 and **negative below it**,
  so far out from the bank it DUG, and the finished ground at seed 7 498,-1416 went to 150.7% on top of
  a natural 131% cliff. `.5*(v+hypot(v,k))` never reaches zero instead, and keeps a tail of fill a
  hundred metres out. A hinge that is meant to be `max(0,v)` must BE zero: the three-branch parabola is.
- **A rounding bigger than the thing it rounds.** The same hinge hands back MORE than `max(0,v)` inside
  its own radius, and on the bed `out` is 0 and `v` is the whole fill - so it lifted the FORMATION by a
  quarter of the radius, varying from station to station. `tools/rail.mjs` caught it at once: the line
  read 1.74% median against country at 2.33%, where it is built to be three and a half times gentler.
  **The one check that looks along the line was the one that could see a cross-section bug**, because
  the bug had leaked into the profile.
- **A slope read at the point instead of at the station.** Sizing the face from the LOCAL drop makes it
  steepen as the hill falls away: 17% at the crest and 76% at the toe, which is the original fault again
  fourteen metres further out. One slope per station, from the drop at the toe.

### And the premise of the brief, checked: the country here is a cliff on its own

Driven with the railway's earthwork switched off entirely (`CORR.reach=-1`, which makes `railLine` find
no line), the rail corridor on three seeds has **957 cross-slopes over the 58% roadworthy ceiling, worst
135.0%** at seed 413 -1266,-1560 - six metres from the line the 76% face was measured on. The shipped
railway had **752**. *The railway was already making that corridor less steep than it found it*, because
its bed covers the cliffs. Any honest report of this fault has to carry that number too, and the only
way to get it is to build the world both ways. It is now **619**.

### `roadgrade` cannot see the inland railway, and it says so only if you ask

`roadgrade`'s world total moved by **ten samples out of 1,923** - all ten in Rail line, all ten 0.03
points lower. Not because nothing changed, but because its `BOXES` reach `i=-14..14` and `i=8..56`, and
seed 413's rail column is at **i=-27**. It walks the one rail column that falls inside the coast box and
no other. A sweep box is a pinned place, for the fifth time in this file - and the cure here was not to
widen it (that moves the bar it has been calibrated against) but to know, and to say, that the
world-total figure was never evidence about this fault in either direction.

### The old checks against the new fault

Broken on purpose - the clip put back and the face blended again - `tools/railshore.mjs`,
`tools/cutfill.mjs` and `tools/abutment.mjs` are **green**. `railshore` even PRINTS the fault on its way
past: "steepest road ground across any formation: 82.50% at seed 413 -1257.6,-1560 (inland)", and 1,358
road samples `roadworthy()` rejects - it reports and deliberately does not assert, which is its own note
working as written. The stronger statement needs no mutation at all: **`tools/rail.mjs` passes, exit 0,
on the shipped world that carried this fault** - the run against `main` at f38ab74, where the face IS
76.08%. They measure the line, the formation against the sea, and the abutments; the face of a bank is
at right angles to all three.

`rail` did go red on the composite mutation, and on a different symptom: **13 cars launched crossing at
22 m/s**, where the shipped world and the fixed world both have 0. That is worth keeping straight. It
is not `rail` seeing a steep batter; it is `rail` seeing a DISCONTINUITY, which is what it guards - the
blend put back under a cess drain and a crossing ramp that have since moved leaves a step at the
crossings. A check that goes red on a mutation has still only told you about the property it measures. `tools/railbatter.mjs` goes red at seed 413 -1257.9,-1560 - 0.3 m from where the
brief said it was - at 87.31% against 46.07% allowed, 1,649 samples over. That is the mutation worth
paying for: not "does my new check pass", but **"was anything ever standing here".**

### The same check, the same disease, the other half of the file

`tools/getin.mjs` was fixed earlier the same day: it had been asserting a dotted line where the game
correctly draws none, and was filed as a timing flake for days. **It then failed again, in the half
nobody had looked at**, and the failure said *"the second walk never started, so the cancel proved
nothing"* — with the state showing the player **still sitting in the car**.

The exit had not happened. Two fixed waits — twenty frames to let the car stop, sixty after the key —
are enough on a quiet machine and not on a loaded one, so the Get-out press landed while the car was
still rolling and the game correctly refused it. **The refusal then surfaced three steps later under
a message about something else entirely.**

That is the same disease in a new place: **two different outcomes sharing one red.** A check that
cannot say which of them happened is a check that will be called flaky, and "flaky" ends the
investigation while leaving the check in place.

Both waits now wait **for the state, not for a frame count**, and each failure names the thing that
actually did not happen — the car not stopping, the exit not taking, or the cancel not working. Three
runs green under deliberate load, which is the condition that produced the red.

**A check fixed once is not a check fixed.** The first fix addressed one assertion in a file of
twenty. Whatever made that one wrong — a fixed wait, a boundary, an assumption about the game's
rules — is usually written the same way three more times further down.

## Tapping "Online" started a solo game, and only playing the game found it

Fifteen merges landed in a night on the strength of agents' reports and a suite of 262 checks. Then
somebody opened the game on a phone-shaped window and looked at the start menu.

On a 375x812 phone the row that chooses **Solo / 2 players / 3 players / 4 players / Online** sat at
y 704-743. `#crew .actions` — the Play bar, `position:sticky;bottom:0;z-index:3` — started at 725.
`elementFromPoint` at the middle of **every one of those five buttons returned Play.**

**Scrolling down freed it**, and that is what makes this the nastier kind of fault. The control was
not missing, not disabled, not off screen and not too small. It was present, lit, correctly labelled,
correctly sized, and wired to the wrong thing **where it first appears**. Nobody scrolls a menu
before trusting it.

**Why no check saw it.** `lowhud` holds the phone HUD to the top 40% of the screen; `thumbreach` asks
whether controls are in reach. Both are about the GAME. **The garage is a menu, and no check owned
it** — which is exactly where a sticky footer and a tall single column meet. Every check that existed
would have passed this build for ever.

### Three fixes were wrong before one was right, and each was wrong for a reason worth keeping

1. **Padding under the row does not lift the row.** 73.6 px of `padding-bottom` changed nothing: the
   bar floats at the bottom of the VIEWPORT, and padding underneath an element does not move that
   element off it. Measured, not reasoned.
2. **Making the row sticky only swapped which one was covered.** `tools/garagetap.mjs` caught it
   within a single run, reporting Play's own top edge answering to "3 players" — a sticky element is
   constrained by its parent box, and this row's parent ends just after it.
3. **Dropping the bar into flow fixed the overlap and put Play below the fold.** Nothing was covered
   any more, and the button Robert presses every single time needed a scroll. A fix that trades the
   common action for the rare one is not a fix.

The answer was a **DOM move**: on narrow screens the row goes *into* the bar, so both are in the same
sticky unit and neither can cover the other. It could not be done in CSS, and three CSS attempts is
how that was established.

### And the check was wrong twice, the same way this repo keeps finding

`garagetap` failed first on a button **below the fold** and then on a row **straddling** it, because
`elementFromPoint` returns null for "off screen" exactly as it does for "covered". That is **two
outcomes sharing one red** — the fault catalogued above in "the six ways a check goes blind",
written here by the same hand on the same day. Each probe point is now judged only if the point
itself is inside the viewport.

**The lesson is the first one, though: 262 green checks and a night of measurement did not find a
button that did the wrong thing when you pressed it. Somebody pressing it did.**

## The pause screen said "Activities · X"

The literal letter X, in `index.html` since the panel was written, on a screen every player opens.
Nothing had ever replaced it and nothing would have: **the only other `dispatch` in this codebase is
an unrelated event name**, so anybody grepping for the code that fills that panel found six honest
matches and none of them the one.

Found the same way as the garage bug an hour earlier — by opening the game and **reading the screen.**

**This is a category no check in this repo had an opinion about.** A placeholder is not a crash, not
a layout fault, not a wrong number, not a missing element, and not a slow frame. It is **correct text
that means nothing**, and every instrument here was built to measure whether something is *right*,
never whether it is *finished*. 262 checks, a night of measurement, and a single letter sat on the
pause screen.

The summary is now counted from the panel that was just built, so it cannot drift from what is
actually in there — a number written down in a second place is a number that goes stale, which is
half of what this repo fixed today. And `tools/placeholder.mjs` reads every piece of text the markup
ships against the shapes a placeholder takes: a bare X or N where a count belongs, TBD, TODO, lorem
ipsum, a throwaway name, nothing but punctuation, a 0/0 no code could mean.

It found a second one on its first run — `<span id="fpsNow">--</span>` — which is legitimate: the
element ships `hidden` and the counter writes a number on its first frame. That one is in `KNOWN`
**with the line that fills it**, because a name in that table is a promise that something replaces
it, and "Activities · X" is what happens when nobody keeps that promise.

## A constant derived from the thing a check compares it against is a check that cannot fail

The channel zones' water band - `u>15&&u<33` - was written down **thirteen times**: eleven inside
`city/world.js groundSurface()`, and twice more as `chanU`/`chanV` in `build()`, which is what tells a
moored boat where to float. Seven more copies of the same two numbers sat in `hydrology.js CH`,
`canal.js WATER`, `chocolate.js WATER`, `riverside.js WATER`, `lavabank.js LAVA`, `icefishing.js ICE`
and `ground.js bambooGround`. **Five of them carried a comment saying they were "measured out of
surface()"** - which nothing could do, because the measurement was spelled out inside `surface()`
per zone, where nothing could call it. Every one of those sentences described an intention, not a
source, and the 30 December widening that moved `TERRAIN.platform` and every waterline in the world
with it would have moved exactly one of the thirteen.

`hydrology.js channelAt()` is the statement now and `groundSurface()` calls it. **But the other five
constants were deliberately left alone, and the reason is the useful half of this entry.**

`tools/canal.mjs` §1 sweeps `surface()` across a Grand canal chunk, finds where the water starts and
stops, and asserts those two numbers equal `canal.js WATER[0]` and `WATER[1]`. That is a real
assertion today: two independently-written numbers, one measured out of the ground, one written in
the file that draws the quays. **Derive `WATER` from `CH` and both sides of that comparison come from
the same place, so it can never be anything but true.** It is not one check: the identical pair of
assertions is at `canal.mjs:63-64`, `chocolate.mjs:65-66`, `riverside.mjs:108-109`,
`lavabank.mjs:129-130` and `icefishing.mjs:79-80`, each reading *"the ground puts the bank at u=X and
that file says Y"*. Folding those
five copies in - which is the obvious next step, and looks like one line each - **would disarm five
checks in a commit whose whole subject is removing duplication**, and every one of them would stay
green while it happened.

So: when you remove a copy, ask what was comparing the two copies. If the answer is a check, that
check's subject is gone and it needs rewriting into a test of BEHAVIOUR before the copy goes - for
`canal.mjs` that is "a bollard stands between `BANK*0.5` and `BANK*1.5` of ground `surface()` calls
water", which survives the band moving and still fails if the furniture drifts off the channel.

**The same question was asked of `tools/moorings.mjs`, and there the answer was different.** It held
`park()`'s predicate against `surface()`, and those now call one function, so a *disagreement* between
them is no longer a thing that can exist - which is the class of bug being removed rather than a guard
being lost. What `moorings` still catches was confirmed rather than assumed: with `wetChan` put back
to a hand-written `u>12&&u<36` over a 6.6 m road edge - the literal shape of the pre-widening fault -
it goes **red naming 174 of 1,022 hulls**, by zone and by chunk (`Stone bridge river x128, River x17,
Grand canal x16, Chocolate river x13`, first offender seed 413 chunk 36,-96). A hull that grows, a
road that widens, a band that moves: all three still reach it.

### And the premise in the brief was wrong, which is worth more than the refactor

The work was handed over as *"`groundSurface` is in the ground painter's hot path"*. **`city/ground.js`
does not call `surface()` or `groundSurface()` once** - `grep -c` returns 0, and the only two mentions
are comments saying the painted bands match "exactly the bands world.js groundSurface() calls water".
That is not the painter reading the decider; it is the painter holding a **copy** of it, which is the
very fault above, sitting in the file the brief named as a caller.

`groundSurface` is on the SIMULATION's path, not the drawing one: `surface()` is what `fauna-*.js`,
`curb.js`, `chaos.js`, `buddy.js` and `escape.js` ask. That changes where a cost measurement has to be
taken and what it means, and it was a one-line grep to find out.

### Turning nanoseconds into a frame, which is the step that gets skipped

A per-call cost is not a result. `tools/simbudget.mjs --verbose` prints **calls per STEP**, and that is
the conversion nothing else gives you:

|  |  |
|---|---|
| the lookup, isolated over 4,000,000 calls | inline chain **7.2 ns**, `channelAt` **14.9 ns**, `CH[z]` alone with no band test **13.5 ns** |
| so the band arithmetic is 1.4 ns and the **dictionary lookup on a zone name is +6.4** | (`Map.get` over the same table: 11.5 ns) |
| end to end, two worktrees alternating in one process, 1,327,104 samples of the channel zones | 177 -> 193 ns a call, slower in **9 of 9** then 9 of 11 pairs |
| the same harness's NULL, both halves on the same tree | **-2.9%**, faster in 5 of 9 - so the difference above is real |
| `simbudget` in the Grand canal, 55 bodies, 1,200 steps over 10 s | `groundSurface` **74.4 calls a STEP**, against `lattice` 501 and `shiftTo` 804 |
| 120 steps a second, a 17.4 ms frame | 155 calls a frame x 11 ns = **1.7 us, one ten-thousandth of a frame** |
| `tools/simpairs.mjs`, phone viewport, 6x throttle, 4 pairs at the Grand canal | **step 0.954x, frame 0.99x** |
| ...and its NULL, both halves on main, same place, same night | **step 0.965x, frame 1.04x** |

The paired phone run's answer is **CANNOT TELL, and that is the correct answer**: -4.8% off the
simulation against a null that read -3.7%, and a frame median of 0.99x against the null's 1.04x. This
instrument's floor at four pairs is about +-15% a pair; the thing being looked for is 0.01%. Running it
was still right - a prediction of "too small to see" that is never checked is a prediction, not a
result - but the number that *answers the question* is the arithmetic above it, and the only reason
that arithmetic exists is `simbudget --verbose`'s calls-per-step line.

One caution out of the same two runs, because it looks like a finding and is not: `drawn pixels` read
**842,400 then 475,943** across the real pair and 302,940 then 357,953 across the NULL. That is 2.8x,
on the same tree, from nothing but two page loads.

**The 9-of-9 and the 1.7 us are both true and only one of them is the answer.** "6% slower" was the
honest measurement of the function and would have killed a change worth keeping; the frame number is
what the rule is actually about. Take both, and never quote the first without the second.

And a `Map` index over `CH` was built, measured and **left out**: it buys 0.5 us a frame nobody can
feel, at the price of a second thing derived from `CH` that has to stay in step with it - the exact
shape of the fault the refactor removes.

### The terraces are not a watercourse and must not be put in `CH`

`Misty terraces` has two flooded treads at `u 15..21` and `27..33` that `groundSurface()` calls water,
and `ground.js bambooGround` paints at the same two bands. They look exactly like an eighth row for
`CH`, and adding one would change the world: `city/terrain.js` builds its `WATERY` set from
`Object.keys(CH)`, so an entry there pulls the land down to still-water level across **every terrace
chunk in the world**. Standing water on a hillside has no reach, no mouth and no fall. That one copy
is still standing, on purpose, and it is the only one the change left.

### The proof a refactor of the ground is behaviour-identical

Copying `shoreLay`'s precedent: **18,800,640 `groundSurface` samples** at 0.5 m over 2,040 chunks of
85 zones on seeds 413, 7 and 99, plus the position of all **428 moored hulls** over 7,155 chunks,
dumped and compared byte for byte. Identical (`sha256 b305912e...`). Three things made it an
instrument rather than a ritual:

* **The chunks come from asking `zone()` where each zone is** - `moorings.mjs`'s lattice - so it is not
  a square window that stops covering its subject when a hash moves a zone.
* **The surface row is run-length encoded with the WHOLE WORD** (`96xroad,4xsand`), never a one-letter
  code. A joined string of words can collide across a boundary, and a collision is a difference the
  dump cannot see.
* **Seven mutations** of the new table and predicate each turn it red naming the right zone - band
  narrowed, `span` off, `foot` off, `fill` changed, the `edge` branch gutted - and two of them move
  **46 hull positions**, so both halves of the dump are live. A dump that has not been reddened on
  purpose is a ritual.

One of those mutations is worth keeping in mind for its own sake: the first run of the dump reported
identical numbers after a change to how widely it sampled, because the `sed` that was meant to widen
it **had silently matched nothing**. The count of samples was the giveaway - it was the same to the
digit. *A number that did not move is as likely to mean your change is not in the thing you measured.*

## "Measured out of surface()" — five comments describing an intention as a source

`city/world.js groundSurface()` decided where a channel's water is by spelling the band out **sixteen
times**: ten as `u>15&&u<33`, three as `v>21&&v<27`, one as `u>12&&u<36`, two as a footbridge's
`Math.abs(u-24)`. Five more copies sat in `canal.js`, `chocolate.js`, `riverside.js`, `lavabank.js`
and `icefishing.js`.

Two things in that are worth more than the refactor.

**The shared table already existed and nothing pointed at it.** `city/hydrology.js` exports `CH` with
the band for all seven channel zones, and `terrain.js` already derives the shoreline from it. The
duplication was not a missing abstraction; it was an abstraction nobody was using.

**And five of the copies carry a comment saying they were "measured out of `surface()`".** Nothing
could have done that — the measurement was *inside* `surface()`, where nothing could call it. **Every
one of those sentences described an intention, not a source.** A comment claiming provenance is the
most expensive kind of wrong, because the next person reads it and stops looking.

### My own premise was wrong for the fourth time in a day

I briefed this as *"`groundSurface` is in the ground painter's hot path"*. It is not:
`grep -c "surface(" city/ground.js` returns **0**. The painter's only two mentions of it are comments
saying its painted bands match "exactly the bands `world.js groundSurface()` calls water" — **the
painter holding a copy of the decider, inside the file I named as its caller.** The thing I got wrong
was itself an instance of the thing being fixed.

The other three that day: a worked example at coordinates with no airfield on them, a commit
described as touching four files it never touched, and a proximity figure that measured a lattice
instead of water. All four were specific, confident, and taken from an earlier report rather than
measured. **The brief is the one artefact an agent cannot check against anything else**, so a wrong
premise there costs more than a wrong premise anywhere.

### And the performance number that would have killed a good change

Isolated, the shared lookup is **6% slower than the inline chain** — 14.9 ns against 7.2, and "after
slower in 9 of 9 pairs". Both true, and both the wrong question. `groundSurface` runs **74.4 times a
step**, which at 120 steps a second is 155 calls a frame: **1.7 µs, one ten-thousandth of a frame.**
`simpairs` correctly returns CANNOT TELL — it is looking for 0.01% inside its own ±15% noise floor.

**A microbenchmark measures the function; only calls-per-frame turns that into a cost.** Quoting the
first without the second is how a change worth keeping gets rejected on a true number.

## Five assertions whose subject stopped existing, and where the coverage went instead

**2027-01-01.** The entry above this one - "A constant derived from the thing a check compares it
against is a check that cannot fail" - named five assertions and said they had to be rewritten into
tests of BEHAVIOUR before their constants were folded into `CH`. This is that work, and the useful
part of it is not the rewrite. It is the measurement of what the rewrite cost, which is not nothing.

### What each of the five was, and what it is

`canal.mjs:63-64`, `chocolate.mjs:65-66`, `riverside.mjs:108-109`, `lavabank.mjs:129-130` and
`icefishing.mjs:79-80` each swept `World.surface()` across the middle of one chunk and asserted the
first water it found equalled that file's own copy of the band. Each is now a question about room, or
about where the furniture stands relative to the waterline, measured at every item rather than at one
chunk's midline:

| | what it asks now | the constant on the other side |
|---|---|---|
| canal | a towpath on both banks wide enough to stand a bollard on; a channel a 13.2 m barge lies in with water either side; **every bollard within a rope's reach of the water the ground drew** | `BANK`, `BERTH`, `BARGE`, `TERRAIN.roadEdge` |
| chocolate | the river the ground left holds a drift with its whole scatter clear of both banks | `EDGE`, `FLOAT_REACH`, `FLOAT_SPREAD` |
| riverside | **the overhang of every landing, measured from the waterline under it** - one end over water, one on grass, and `REACH` of it out | `REACH`, `DECK`, `BERTH`, `BOAT` |
| lavabank | the night glow is laid at the flow's own width; the stone bank holds a plate; **every plate stands `EDGE` back from the lava** | `GLOWBAND`, `EDGE`, `SPAN`, `VERGE` |
| icefishing | the ice holds a hut set `CLEAR` in from either bank, with snow between the ice and the tarmac; **every hut at least `CLEAR` in, and the closest within 0.5 m of it** | `CLEAR`, `HUT`, `HOLE`, `TERRAIN.roadEdge` |

The bolded ones are the interesting ones: the band's VALUE is no longer written twice, but
`channelAt()` and the five placements are still **two different pieces of code reading one table**, so
"the furniture stands the right distance from the water" is a live assertion about `channelAt`'s
arithmetic. Driven: `across>c.band[0]` changed to `across>c.band[0]+2` takes **all five red**, each
naming its own place - a mooring 3.60 m from the water against a 1.6 m standoff, a landing
overhanging 1.10 m instead of 3.1, a hut 4.19 m in against a 4.5 m floor, a marshmallow aground on
grass, a glow 18 m wide over a 16 m flow.

### The downgrade, measured, because there is one

A **1 m narrowing of every band** - the size of change somebody actually makes:

| | canal | chocolate | riverside | lavabank | icefishing | groundpaint |
|---|---|---|---|---|---|---|
| the OLD assertion | RED | RED | RED | RED | RED | green |
| the NEW assertion | green | green | green | RED | green | **RED** |

Four of the five old assertions caught something their replacements do not. The old ones resolved
**0.05 m**; the new per-check questions only bite when the channel is too narrow for the thing on it,
which is a 4 to 9 m narrowing. That is a real loss and it is stated here rather than in a footnote.

**The coverage did not vanish; it moved, and it had to move out of node.** After the refactor `CH` IS
the definition, so every node-visible system derives from it and none of them can disagree with it
about the band's value. The one independent opinion left is **`city/ground.js`**, which states every
channel again as painted rects - `rect(15,E,18,SPAN,...)` for the River, the canal, the lava and the
chocolate, `ice(12,E,24,SPAN,.5)` for the frozen one - and nothing had ever compared those literals
with the surface. `tools/groundpaint.mjs` §6 does now, for **every zone in `CH`**, so a channel added
to the table is measured without anybody remembering to come back. It reads ~0.3 m.

### It names no colour, and the first version of it measured the wrong thing

It asks the painter what colour it lays at the water's edge - the commonest colour in the 0.3 to 1.0 m
strip just inside the surface's waterline - and then asks two things of that one colour: that the
bank never uses it, and that it is absent from the matching strip just outside. Naming a colour is how
`aliens.mjs` went red over a palette that had moved file.

The FIRST version counted any colour that appeared in the channel and not on the bank, and went red on
the Frozen river: **2 of 980 pixels, 0.36 m out onto the snow at 11.64 m across.** That is real and it
is not the check's subject - `ice()` draws nine crack strokes with `moveTo(a,b)` anywhere inside the
rect and `lineTo(a+r()*4-2)`, so a 0.12 m crack can end 2 m outside the ice. Narrowing the subject to
the colour at the EDGE is a sharper definition of what is measured, not a widened bound: with it a
stray crack carries no evidence and a fill moved by 0.3 m still does. Measured, every side of every
channel reads 0.99 to 1.00 on the share the floor guards, against a 0.70 floor.

Mutations, both directions: the River's painted rect moved from 15 to 16 takes it **red** naming the
near bank; a 1 m band move takes it **red**; on the old tree the same band move leaves it **green**,
which is what "nothing was looking at the paint" means.

### The new check caught something the old one could not

`canal.js`'s bollards set back `BANK*2` instead of `BANK` - posts 3.2 m from the water, out of reach of
a rope, still standing on a 5.1 m towpath. **The old `canal.mjs` passes, exit 0.** "Not in the water
and not in the road" is satisfied anywhere on five metres of towpath; the new per-post measurement
reads 3.20 m against a 1.6 m standoff and names the chunk.

### And the refactor left a blank page waiting, which only the new check found

`tools/groundpaint.mjs` is the first thing in the repo to import `hydrology.js` **before** `world.js`,
and that order crashes: hydrology's body starts, reaches world.js, reaches canal.js, and canal.js asks
for its band while `CH` is still in its temporal dead zone -
*"ReferenceError: Cannot access 'CH' before initialization"*, from `canal.js:31`. In the browser that
is a blank page and every module in the game dead, the same total failure as two files exporting one
name. hydrology.js's own comment named the trap in one line and that line was written when nothing
read `CH` at module-body time; five files do now.

The cure is not a lazy getter in six files. **A table of constants with no dependencies belongs in a
leaf module**, where there is no cycle to be caught in: `city/channels.js` holds `CH` and `chanBand`,
imports nothing, and must keep importing nothing. `channelAt` stays in hydrology.js, because it needs
`B` and because that is the file that owns what a channel IS. Every entry order was then driven -
eleven modules, each imported first in its own process - and all eleven load.

### A check of mine was wrong about the world, and the world was right

The first draft asserted every ice hut stands exactly `CLEAR` in from the bank. It went red at 7.16 m
on a correct world: `CLEAR` is a FLOOR and a hut is pinned anywhere from `CLEAR` inside one bank to
`CLEAR` inside the other. The floor is asserted per hut; the other end of the band is asserted once
over all 171 of them, as a minimum. The bar needed arithmetic rather than a guess: `min(t, 1-t)` over
171 uniform draws lands about `1/(2*172)` of the 15 m band in, which is 0.04 m - measured, **4.57 m
against a 4.5 m floor** - so a 0.5 m bar needs every one of the 171 to miss the outer 3.3% of its band,
`(1 - 0.0667)^171`, about one run in ninety thousand.

### The sweep itself was five copies of one piece of arithmetic

Four of the five stepped `for(let u=0;u<B;u+=STEP)`, which accumulates: 300 additions of .05 give
15.000000000000078, the generator's half-open `u>15` is false there, and the scan sees water one step
late. `riverside.mjs` was red for seven parts in a quadrillion over it and fixed its own copy;
`canal.mjs`, `chocolate.mjs` and `icefishing.mjs` still carried it, two of them papered over with a
`+1e-6` on the tolerance. `tools/channel.mjs` steps by MULTIPLYING and then bisects, once, for all
five - which also makes the measurement exact to a millimetre instead of to a scan step, and about
sixty times cheaper per edge, which is what makes it affordable to ask at every item in a three-seed
sweep instead of once per check.

### Moving an export: the grep for its importers missed a spelling, which is this file's own subject

`grep -n "{CH\|CH," ` found two importers of `CH` and there were four. `tools/flowline.mjs` imports it
as `{CH,STILL,reachAt,stepAt,hydro,RISE_MAX,WATER_STEP}` and no hand-written pattern for "imports CH"
caught that one. The run said so immediately - *"does not provide an export named 'CH'"*, check red,
fixed in a minute - so nothing shipped, and the reason nothing shipped is worth naming: **node checks
this for you the moment anything imports the module, and every file in `tools/` is imported by its own
run.** The right grep is the one that cannot miss: `grep -rn "from '\.\./city/hydrology.js'" tools/ city/`
and then read the braces, rather than guessing at how the name is written inside them.

A static check for "imports a name the target does not export" was measured rather than assumed to be
easy: a regex version over 3,007 named imports reports **154** misses, nearly all of them false - the
export forms in this codebase are more varied than any one pattern - so it would need a real parser,
it would land on two dozen other agents' files, and node already fails loudly on the real thing. It is
not worth building; the grep discipline above is.

### The rule to take from all of it

**When you fold a copy away, the check that compared the two copies loses its subject - and the
replacement is not automatically as powerful. Measure the replacement against the old one on the same
fault, and if it is weaker, say by how much and say where the coverage went.** Here: 0.05 m to "wide
enough for what floats on it" in the five, and 0.05 m to 0.3 m in `groundpaint`, which is the only
check left that holds two independent statements of where a channel is.

## A check holding its own copy of a number is not duplication — it is the test

Five zone checks each carried their own literal for where a channel's water is and asserted the
ground agreed — *"the ground puts the bank at u=15, and this file says 15."* After `CH` became the
one statement of that band, those five were rewritten into tests of **behaviour** (a barge fits, a
hut stands clear, a landing overhangs water) and their literals folded into the shared table.

**The rewrite was a measured downgrade and the agent that did it led with that**, which is the right
way to hand over work like this. Against a deliberate 1 m narrowing of every band: the old
assertions resolved **0.05 m**; four of the five new ones stayed **green**, because a behaviour
question only bites when the channel is too narrow for the thing floating on it — 4 to 9 m. The sharp
coverage moved into `tools/groundpaint.mjs`, which resolves about **0.3 m**.

**The distinction the fold lost:** duplication is a debt when two pieces of PRODUCTION code must
agree and nothing makes them. It is the entire mechanism when a CHECK says *"the game should produce
15.0, and I, independently, say 15.0."* Deriving the check's side from the game's side turns the only
statement under test into a tautology — and a tautology is green for ever.

So `tools/chanband.mjs` puts the independent numbers back, typed by hand, with a rule in the file
that they must **never** be imported from `city/channels.js`. Measured, the gap is closed: at a
**0.05 m** band move `chanband` goes RED while `canal` and `groundpaint` both stay GREEN. It also
refuses to pass when a channel exists that it has not been told about — it caught a seventh zone on
its first run — because copying the table to silence that would add a row agreeing with itself.

**And the brief was mine.** I asked for the five to be rewritten *and* the constants removed, as one
task. The rewrite was right and the removal was not, and nobody would have noticed, because every one
of the five stayed green through it. **When a change disarms a guard, the guard does not complain.**

### Two more things worth keeping

- **I could not reproduce the crash the report led with.** It described `hydrology.js` imported
  before `world.js` as crashing on the shipped tree; both orders run clean on `main`. It was a crash
  that refactor would have *introduced* and then avoided — good engineering, and not the latent bug
  it read as. That is the third agent claim today that changed shape when checked.
- **One entry in `chanband` is reasoned, not observed, and says so.** A 6,561-chunk sweep found no
  Stone bridge river to measure, so its band is inferred from its class (a column river, `flow`
  group, like four others at [15,33]). The file says that in place of pretending otherwise, and names
  itself as the line to suspect if one is ever found that disagrees.

## A check that trims the ends off the thing it measures, and a layout number that did not read the width it depends on

**2027-01-01.** `DECISIONS.md` item 5 offered a choice: apply `roadworthy()` to airfield surfaces,
buy "59 fewer undrivable road samples", and accept that "the places it bites are THE PAVEMENT
ITSELF - an apron with grass through the middle is not a better airfield than a steep one", on a
field "that is now graded".

**Half of that was true and the half that mattered was not.** The places it bites ARE the pavement:
78 of the 86 Airport rejections `tools/roadgrade.mjs` reports were on airfield pavement, 68 of them
on the runway, and **none at all** on the perimeter streets. The field was not graded. Measured over
44 airfields on seeds 413, 7 and 4242:

| | |
|---|---|
| worst step along a runway, median field | **38.2%** |
| runways with a step over 40% | **19 of 44** |
| runways over the 58% `roadworthy()` ceiling | **8 of 44** |
| worst step anywhere | **72.5%** |
| worst runway, end to end | **10.57 m over 124 m** |
| a car driven down one at 34 m/s | **left the ground by 9.27 m** |

### Why nothing said so

`tools/flatbydecision.mjs` is the airfield's own check, and part 1 measured the **"usable strip"** -
`t = 10/len` trimmed off each end of any strip over 60 m, "the ramp down to the perimeter road that
runs 3.4 m beyond the threshold". **The trimmed 10 m was exactly the ground the fault was on.** Its
own comment argued that trimming was not hiding the number because the kerb-to-kerb fall was printed
as a limitation - and a printed figure that is never asserted is a figure that can grow for weeks.
It reported *"median pavement 1.25%"* about a world where half the runways launched a car. That is
the third way a check goes blind, **it samples where the fault is not**, and this is the sharpest
case of it in this repository: the exemption was a *geometric* one inside the measurement, not an
allowlist entry anybody would review.

`tools/roadgrade.mjs` DID see it - 223 over-ceiling samples with `Airport` beside them in a list of
1,933 - which is the same lesson as the railway's missing shore gate: **seeing a fault as a
percentile is not the same as being told the runway has a cliff at the end of it.**

### The cause: a number that did not read the width it depends on

`city/airport.js` wrote the runway's ends out as `x0+10` and `x0+134`. Those were chosen when
`ROAD_EDGE` was 6.6 m, leaving 3.4 m between the threshold and the perimeter carriageway for the
earthwork to land in. **`ROAD_EDGE` went to 9.9 m on 2026-12-30** - Robert asked for wider lanes -
and `144 - 2 x 9.9` is 124.2 against a 124 m runway: the threshold and the carriageway ended up
touching to a tenth of a metre. `FIELD.road`, the same file's statement of how far the street
reaches, stayed **7.4** (6.6 + 0.8) and was simply wrong by 2.5 m.

`aptGround`'s `room` then capped the platform's deviation at **0.93 m** at the threshold, so on any
field where the basin could not level the site - the shore mask gates it within reach of a channel,
and the bay runs down the column next to every third airfield area - the formation was dragged down
to the lakebed over the runway's **own last 16 m**.

The strip's ends are worked out now, from the street that is there plus the ground the earthwork
needs: `city/airport.js APT_CLEAR`. **A layout number that does not read the width it depends on is a
fault waiting for somebody to change that width** - and this repository had already paid for that
shape twice, in `TERRAIN.roadEdge`'s eighteen copies of 6.6 and in `shoreIn()`'s literal 13.

### What was tried and does not work, so nobody redoes it

- **Exempting the pavement from `room`.** The strip comes out perfect (max 7.2%) and the earthwork
  then has nowhere to land: the wall moves to the pavement's edge and onto the perimeter street -
  **358** rejected samples on the pavement against 78, **583** beside it against 8, worst **152%**.
- **Relaxing `room` smoothly near the pavement** (4-8 m of extra deviation fading over 34-48 m): the
  same wall, smaller - 77-92 on the pavement, 50-228 beside it, and 65-175 on the perimeter streets,
  which had none at all.
- **Siting the field only where it can be built**, which `city/airport.js`'s own note asks for.
  Refusing every area whose pavement is inside the shore mask's reach of a channel takes **676 of
  seed 413's 1,018 airfields** and puts `tools/composition.mjs` RED: 49.8% cities -> 47.5% against
  its 48% floor, margin over countryside 12.8 -> 8.3 against a bar of 12. Refusing fields adjacent to
  another airfield takes 1,005 of 1,018. The same answer `city/world.js` already measured for the
  relief test: **a district refused is not a fault removed.**

### And the exclusion that came out of it is metered

An airfield surface is not a street, so `tools/roadgrade.mjs` now withdraws airfield movement
pavement from the network it measures (`PAVEMENT_NOT_STREET`, one entry, with a reason, a named new
owner and a cap on the share of every metre walked - 0.240% against a 1% cap, and red if it ever
matches nothing at all). **The owner is the half that matters**: `tools/runway.mjs` holds that
pavement to *more* than the street ever was - zero samples refused by `roadworthy()`, an absolute
zero rather than a share, no step over 20% along any strip, and the whole length of every runway
driven with `city/physics.js`. An exclusion that hands the ground to nobody is a hole; this one names
who has it.
## The railway's fill-side retaining wall, and five ways the measurement was wrong before the feature was right

**2027-01-01.** `batterOf`'s own comment had named this since the day it was written: "where the land
falls faster than 1 in CORR.batter, no bank at that slope ever reaches it, which is a retaining-wall
or a viaduct question". What the code DID there was tip the whole face steeper and say nothing, so the
constant that reads "loose stone will not stand steeper than about this" was building 1 in 2.40 on
exactly the hillsides where it matters. Robert chose the wall. The ground now holds the fill the
batter cannot shed as a near-vertical face at the edge of the formation (`wallOf`, `CORR.wallFace`)
and `railModel` draws courses of it, and the two read one number.

Every one of the five faults below was found by measuring, none by reading, and the first two were
completely convincing beforehand.

### 1. The land cancels from the FINISHED ground, not from the difference - and the wrong one reads backwards

The first version of `tools/railwall.mjs` measured the railway's own contribution,
`railGround(...) - base(...)`, arguing that the hill cancels out of it so a facet gradient of the
difference is the face and nothing else. **It is exactly the other way round, and the arithmetic says
so in one line.** The bank is written as the fill that is LEFT, so railGround hands back
`h + (|D| - lean*out)` with `D = formation - h`: the `h` cancels from the SURFACE, which is therefore
a plane at the declared slope whatever the hill does, and it is the DIFFERENCE that still carries
`-h`. So the difference's gradient is the face's plus the hill's.

That check read **48.66%** off a bank at seed 413 -1263.4,-1364 whose finished face is exactly 1 in
2.8 and whose batter reaches the country with four metres to spare - and its failure message
confidently explained a fault that was not there. Two ways of going blind at once, the first and the
second.

**What to measure instead, and where.** The finished cross-slope, sampled only where BOTH ENDS of the
facet window stand on the straight part of the bank - asked of the world, by requiring the fill at
each end to be deeper than the rounding at the crest and the toe can account for (`CORR.round` at the
declared slope, 1.07 m). A facet straddling the crest has flat formation in one half and one
straddling the toe has open country in the other; where both ends are on the plane there is no
mixture, so the facet average IS the face's slope and the check needs **no allowance for mixing at
all** - which is the allowance `tools/railbatter.mjs` has to carry, and the one that hid this fault.

### 2. A gate taken off the wrong fade built the feature in NOUGHT places in the whole world

A wall must not cross a level crossing: the formation IS the road surface there, so a wall six metres
from the centre line is a three-metre step in a carriageway. The obvious gate was `1 - near`, the fade
railGround already has for the crossing - and with it the world contained **zero** walls.

`near`'s run is the crossing's ramp of FILL: `1.5*max(|dev|,|d|)/LEAN`, which saturates at
`B*roadCapOfB` = 18 m for any drop over 2.3 m, so it reaches `roadHalf + 18` = 28.3 m along the line.
**The crossings are B = 48 m apart, so dv never exceeds 24** and `near` is positive at every station
with a bank worth holding. The right gate is the CARRIAGEWAY - `roadHalf`, faded over `CORR.roadRun`,
the shortest fade this file declares - which is a wing wall returning into the bank. A feature can be
complete, correct and switched off by a number that was written for something else.

### 3. A wall sized from the surveyed toe is short by the land beyond the toe

The wall's height is "the fill the declared batter cannot shed inside the room it has", and the
obvious drop to size it from is `toeDrop`, the one the face is already sized from. But the face's
landing floor reaches **every** point out to `CORR.ramp`, and `batterOf`'s iterated toe can be well
inside that with the land still falling past it. At seed 413 -1272,-1364 the wall came out 0.13 m
short, the floor took up the difference, and the finished face read **40.2%** against 35.71%
declared - the same fault, four points of it, at two samples in ten thousand. Sized from the drop at
the corridor's DECLARED EDGE it is nothing. Two extra ground queries a station, at a fixed offset, so
`natural`'s cache shares them down the whole chunk row.

### 4. A floor under the wall's height is a floor on the face's honesty

A minimum height looked obviously right - there is nothing to retain in 5 cm of fill, and a course of
concrete that size is not a wall. Held off until 0.3 m and faded in to 0.6, the wall delivers none of
the first 0.6 m of fill and the face's landing floor takes it up instead: **39.07%** against 35.71%.
The height needs no minimum at all - it is the fill the batter cannot shed, it passes through zero on
its own, and `railModel` draws whatever it comes to, which at ten centimetres is a concrete edging,
which is what a wall that size IS.

### 5. A check that walks the boxes a model DREW can never see a box it did not draw

`tools/railwall.mjs` compared the drawn wall with the built wall by grouping the model's concrete
courses by span and side. Switch railModel's wall off on purpose and there are no groups, nothing to
compare, and **the comparison says nothing about any of them** - "finding nothing must never look like
finding nothing wrong", in a new place, and found by mutation rather than by reading. The lengths are
now walked from `spanMids()`, exported from `city/rail.js` so the model and the check agree about
where a length is, and a span that drew nothing reports 0.000 m against what the ground holds.

### ...and 377 wall sites that were 311 floating-point zeros

The first survey found 377 station-sides where the batter could not reach, with a median height of
0.00 m. `batterOf` gives the bank a run of `CORR.toe + CORR.batter*drop`, so `drop - (1/batter)*span`
is **identically zero** wherever the cap does not bite - and a third of a world's worth of `1e-16`
reads as a population. The real count is 55 of 1,054 built fill faces, exactly as `railbatter`'s own
`noRoom` line reports it. **When a survey's median is zero, the thing it is counting is its own
rounding.**

### The comparison that needs no tolerance, and why the datum is not the obvious one

`railModel` lays the top course's top exactly at the formation edge and builds down onto a footing, so
the TOPS of the concrete span exactly the height the ground holds: the check compares the two to 1e-6
and carries no budget for being wrong. The datum is `fz(vm)`, the station at the middle of a length -
**not** the span's own `z`, which is the mean of its two END stations. Those agree only where the fall
is straight across the span, and the chunks this feature appears on are the ones at the ends of runs
where the line is on a one-in-one hillside. A fill wall is told from the cutting wall by that datum
and by nothing else: the fill wall's top course stands AT it, a cutting wall's lowest course above it.
Asking instead for "any course below the datum" looked equivalent and is not, for the same reason.

### The premise of the brief, checked: two of four numbers had moved

| claimed | measured | |
|---|---|---|
| 55 of 1,054 embankments (5.2%) with no room | **55 of 1,054 (5.2%)** | right, to the chunk |
| worst needs 1-in-2.40 for a 12.7 m drop | **1 in 2.40, 12.7 m, seed 413 -1272,-1588** | right |
| 55 of 348 rail chunks steeper than 20% | **56 of 348** (4 seeds: 60 of 372) | one out |
| 20 steeper than 50%, worst 103.8% | **20 of 348**, worst **100.2%** | worst is 3.6 points stale |

The two that had moved are both in `DECISIONS.md` item 3 and in `city/rail.js`'s own note above
`DEEP`, and both were correct on the day they were written. *A number copied into a comment is still a
number you have to change* - for the third time in this file.

### What this did NOT fix, measured and named

**Across the level crossings nothing changed and nothing could.** 295 facets over the declared batter
remain there, worst **54.11%** at seed 413 -1243.9,-1488 on land falling 30% under it. No wall may
stand in a carriageway, so the corridor goes on spreading the crossing's fill over its whole width,
and the term that makes it steep is the landing floor - the one term in the face read at the POINT
rather than at the station, which therefore carries the hill's own gradient divided by the room.
`tools/railwall.mjs` counts and prints those rather than dropping them, because a check that quietly
narrows to the part its own fix reaches has stopped measuring its subject. `tools/railbatter.mjs` is
green on them through its `need` exemption, and that remains the right bound for the question it asks.
## A method called `coast` on an object that already had a property called `coast`

**2027-01-01.** The far-traffic cull went in as a method on `Traffic` called `coast(a,dt)`. Eleven
traffic checks passed. `tools/chop.mjs` - a test about a chop shop - died on its seed-1 world:

```
  const k=4+Math.floor(r()*(pts.length-8)),[x0,y0]=pts[k]
  TypeError: undefined is not iterable
```

`onCoast()`, forty lines up the same file, caches the Breakwater coast road's point list as
`this.coast??=bwRoad(g.seed)`. A method on the prototype is a truthy value, so `??=` never assigned,
`pts` was the new function, `pts.length` was its arity (2), and `pts[k]` was undefined. **Every
coast-road spawn in the game died**, on every seed whose start is in that band, in a file the change
never touched.

Three things worth keeping:

- **It was caught by a check about something else entirely.** Nothing in the eleven traffic checks
  run first goes near the Breakwater coast road; `chop.mjs` does, because it builds thirty worlds to
  find a parkade. Run the checks that bear on your change AND something that builds a lot of worlds.
- **`this.<name>` on a long-lived game object is the same namespace as the class's methods**, and
  `city/traffic.js` is 1,300 lines with a dozen caches hung on `this`. `tools/exports.mjs` and
  `tools/typenames.mjs` both exist for collisions, and neither can see this one: it is not an export
  and it is not a model type. The only defence is to grep the file for the name first.
- **The flag went the same way, pre-emptively.** The cheap update marks a body `a.coasting`, not
  `a.far`: `p.far` is already a pedestrian's crossing direction in `city/curb.js` and `walk.far` is
  the auto-walk's distance in `city/main.js`. Neither is a car, so `a.far` would have worked - and
  "would have worked" is how the first one looked too.

## A null run taken on a busier machine is not the null for a quiet one

**2027-01-01.** `tools/simpairs.mjs`'s null - the same tree against itself - came back **1.117x on
`step us/body`, 3 of 6 pairs, spread 0.877-1.171x**, at load 6.3-16.0. The real run half an hour
later read 1.252x, 8 of 8, at load 3.2-4.7. Both halves of each pair are matched, so the real result
stands on its own; but quoting the two side by side compares a noise floor measured on a busy Mac
with an effect measured on a quiet one, and the noise floor is the thing the load moves.

Re-run at load 3.1-4.9 - the load the real run was taken at - the same null reads **1.023x, 6 of 8,
spread 0.883-1.109x**, and the frame median 1.00x. That is a different instrument: against the busy
null the real run's smallest pair (1.121x) sits inside the noise, and against the quiet one it sits
ABOVE the noise's largest pair, which is this repository's own criterion for a real difference.
**A noise floor is a property of the machine at a moment, not of the instrument**, so it is taken at
the same moment as the thing it is the floor under.

### And `simpairs` was overstating its own odds

The line it prints under the frame table - *"N of M in one direction is one chance in 2^M"* - printed
2^M whatever N was. The quiet null came back 6 of 8, an ordinary coin toss, and was reported as "one
chance in 256", which is the probability of EIGHT of eight. It is the sign test's one-sided tail and
it now computes it: 8 of 8 is 1 in 256, 6 of 8 is 1 in 6.9, 3 of 6 is 1 in 1.5. **A measurement tool
that overstates its own significance is the one kind of bug that cannot be caught by reading the
number it produces** - every figure it gave was correct, and the sentence under them was not.

### And the dial is a better instrument than two worktrees

Every smoothness change in `city/tune.js` has a dial whose top is the old behaviour. That makes a
measurement possible that `simpairs` cannot take: flick the dial inside ONE page and time the two
settings in alternating four-second windows. One page load, one fleet, one machine state - so
PERFORMANCE.md's trap 13 (two page loads are two different worlds) does not apply at all. Measured
the same night, ten reps each:

| | null | real |
|---|---|---|
| `tools/simpairs.mjs`, two worktrees, 8 pairs | 1.023x, 6 of 8, spread 0.883-1.109 | 1.252x, 8 of 8, 1.121-1.323 |
| `tools/dialpairs.mjs`, the dial flicked in one page, 10 reps | **1.010x, 4 of 10, spread 0.879-1.105** | 1.126x, 8 of 10, 0.985-1.338 |

**Two faults had to come out of the new one before its null was honest, and its own null found both.**

1. **The first windows of a run are dearer, and with no warm-up they are most of a short run.**
   `g.step` has just been wrapped and V8 has not optimised the wrapper; the parked fleet is also
   still filling in. Three reps of three seconds read **1.146x, 3 OF 3, with both halves set to the
   same value.** One pair is thrown away before any is counted now.
2. **A fixed A-then-B order turns a trend into an effect.** Whatever is still drifting - the fleet,
   the JIT, the machine - falls on whichever half goes first, in the same direction, every rep. The
   order alternates now. It is the same argument `simpairs` makes for interleaving two worktrees
   rather than running them in turn, and it had to be made again one level down.

**And the population changes underneath it.** Parked cars accumulate while the car stands still (48
bodies a step at the start of a two-minute run, 68 at the end) and none of them is ever far, so the
share of the fleet the change can reach falls as the run goes on: every one of the first eight reps
reads 1.06x or better and the last two read 0.985 and 0.987. **An instrument that runs long enough
for the population to change is measuring two populations**, and the fix is to say so rather than to
average them.
