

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
