# A city game with countryside between the cities (plan, Dec 22 2026)

**What Robert asked**, in his words:

> "you know how we make the forrest floor more detailed by adding grass and flowers? you know how the
> city looks so vibrant and colorful and filled with life? we want that to be the aesthetic everywhere
> in the game. also lets ensure most of the procedurely generated chunks are cities. i love the nature
> zones but they should mainly serve as a break/transtion from the main envirment of the game which is
> the different cities."

Two requests, and they are the same request twice. **The world should be denser than it is, and the
city should be the default rather than one of the options.**

---

## 1. The goal of the game, stated plainly

Earlier he put the target as "a cubey version of GTA 6", and gave the test I have been working to since:

> You should be able to turn the police off, hide the HUD, and spend thirty minutes driving around
> purely because you are curious what is round the next corner.

Everything below serves that one sentence. A world passes it when **the next corner is reliably worth
turning**, and fails it when you can predict what is coming for the next two minutes. That is the only
measure that matters, and it is worth saying what it rules out as well as in: more square kilometres do
not help, more zone NAMES do not help, and a prettier sky does not help. Only what is in front of the
car on the next street helps.

---

## 2. What the world is actually made of today

Measured over 3,509 chunks (a 29 x 121 sweep of seed 413):

| | chunks | share |
|---|---|---|
| urban (any kind of town or city) | 991 | **28%** |
| water | 938 | **27%** |
| nature (forest, desert, snow, farmland, mountain) | 1,580 | **45%** |

**Nature is the main environment of this game and water is nearly as common as cities.** That is the
whole of Robert's second point, in one table. Driving a straight line, you are in countryside about
half the time and crossing or running beside water another quarter.

The 59 zones are also not evenly interesting: The Sound alone is 357 chunks - more than Downtown, Old
town and Sunset Strip put together - and until this week it contained nothing whatsoever.

---

## 3. The aesthetic principle, generalised

The forest fix worked for a reason worth naming, because it generalises to everywhere:

> A city chunk is full of things that were each worth modelling - signs, stalls, parked cars, markings,
> awnings, people. A rural chunk got a 4x4 grid of trees with a third of them skipped, standing on one
> flat colour. **The trees were never the problem. What was missing was everything underneath them.**

So the rule for every zone in the game:

**Every chunk should have detail at three distances.**

| | what it is | city example | what the countryside had |
|---|---|---|---|
| **Far** (100 m+) | the silhouette - what tells you where you are | skyscrapers, a crane, a water tower | hills, tree tops |
| **Middle** (20-80 m) | the things you drive past and between | buildings, parked cars, signage, stalls | trees, and nothing else |
| **Near** (0-20 m) | what fills the ground your wheels are on | kerbs, markings, bins, hydrants, litter | **nothing at all** |

The near layer is the one that was missing everywhere outside cities, and it is the layer that decides
whether a place feels made or generated. Grass, flowers, ferns, logs and stones fixed it for woodland
and farmland. The same gap exists in the desert, the snow, the volcanic zones and the industrial areas,
and the same answer applies: **what grows or lies on the ground follows the GROUND, not a list of zone
names.** One rule, every zone - the `no-hard-coding` habit this project already works to.

---

## 4. The plan

### Stage A - make the city the default (the composition change)

Target: **urban 55-60%, nature 25-30%, water 12-15%.**

Not 90% city. He said nature should "serve as a break/transition", and a break only works if there is
something to break FROM - a world of nothing but streets is as monotone as a world of nothing but
trees, just louder. The shape to aim for is: long stretches of city, with a forest or a desert run
between them that lasts about a minute and makes the next skyline feel like arriving somewhere.

How:
1. `zone(seed,i,j)` in `world.js` decides this. The urban zones are already there and already good -
   this is re-weighting the choice, not writing new places.
2. **Water is the bigger cut.** 27% is a quarter of the world you cannot drive on. Narrow The Sound
   and the Bay to river and harbour width rather than open sea, keeping the coast roads and bridges
   (which are good) and losing the open water (which is empty by definition).
3. Keep every zone that exists. Rarity is what makes the Castle, the volcano and the Western town feel
   like finds; they should stay rare, just surrounded by more city than countryside.

**Verified by**: a check that sweeps thousands of chunks and asserts the three shares are in range, and
that no single zone exceeds a cap. That check is also the regression guard - it fails if a later change
quietly turns the world back into fields.

### Stage B - the near layer, everywhere

`groundcover.js` already does this for grass, dirt, sand and snow. What it does not yet cover:

- **Streets.** The city has the best middle layer and the *worst* near layer: bare tarmac between the
  kerbs. Litter, drain covers, patched asphalt, cones, oil stains, leaves in the gutter, cigarette
  ends outside a bar.
- **Industrial ground.** Freight yards and the airport are large flat expanses with pallets, chains,
  painted bay markings and puddles.
- **Volcanic, candy, military** - each has a ground type with nothing on it.

**Verified by**: extend `groundcover.mjs` to assert a minimum density and colour spread for every
ground type the world produces, not just the four it covers now. A new ground type with no cover
should fail the check rather than quietly ship bare.

### Stage C - the middle layer in the countryside

Even at 25% of the world, a forest minute has to be worth driving. The woods need what a street has:
things placed for a reason. Barns, fences with gates, a tractor in a field, a logging truck pulled
over, a fire lookout, a roadside stall, a parked camper, a rusting car in a hedge.

**Verified by**: `drawn.mjs` already registers every per-frame drawing function and fails when one
appears unregistered or loses half its geometry. Extend the same idea to placed items per zone.

### Stage D - the city's own variety

If the city is 60% of the world it has to be more than one city. Districts already exist (Downtown,
Old town, Sunset Strip, The Heights) but read similarly at speed. Each needs a distinct **road**
signature, not just distinct buildings: boulevards and tram lines downtown, narrow one-ways and
cobbles in the old town, wide beachfront strips, steep switchbacks in the heights.

**Verified by**: a check that samples road geometry per district and asserts they differ measurably -
width, block size, junction spacing - rather than trusting that they look different.

---

## 5. Order, and why

**A before B before C.** The composition change is the one Robert asked for most directly, it is the
cheapest to make, and it changes what every later stage is worth doing: there is no point detailing
woodland ground cover for 45% of a world that is about to be 25% woodland. D is last because it is the
largest piece of work and the least broken thing today.

## 6. What I will not do

- **Not delete zones.** The variety is the game's best feature; the problem is the ratio, not the list.
- **Not add zones** until the existing ones have all three layers. A new named place with a bare floor
  makes the world bigger and emptier, which is the opposite of the ask.
- **Not tune numbers without measuring first.** Three times this week a confident guess about a cause
  was wrong (the map, twice, and the glow occlusion). Every stage above starts with a measurement and
  ends with a check that would fail on today's build.
