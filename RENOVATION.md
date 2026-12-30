# Renovating a model

**Read this before you change any model's shape.** Several agents work on this at once, and the one
thing a swarm cannot produce by itself is a consistent look. This is the definition of done that
makes six people's work look like one game.

Robert asked for it in one sentence: *"i want every 3d model to become more detailed, still cubey and
keeping our cartooney, vibrant color artstyle, but more cubey."*

Read that last clause again. **More cubey, not less.** The answer to "make it more detailed" in this
game is never a smoother curve or a rounder edge - it is MORE BOXES. A tree gets another tier of
canopy, not a bevelled one. A car gets a wing mirror and a door line, not a filleted roof.

---

## The five rules

**1. More boxes, not smaller faces.** Detail means parts you can name: a chimney, a door, a sill, a
wheel arch, a gutter, a crate on the roof. If you cannot say what a new box IS, it is noise and it
costs frames for nothing.

**2. Every box earns its place at the distance it is seen from.** A doorknob on a skyscraper is
wasted; a doorknob on a cabin you walk up to is not. Before adding a part, ask how close the player
ever gets to this model, and look at the answer in the game rather than guessing. The model catalogue
([`models.html`](models.html), reachable from the pause menu) tells you how many of each there are
and how big they are - a model that appears 1249 times is a model whose box count matters.

**3. Five to ten colours per model.** Vibrant, and enough of them that the parts read as different
things rather than as one object with seams. Pick them so the model reads from a distance as a
silhouette and up close as parts. Never shade a face by hand - the Mesher already darkens a box's
sides for you, which is why a flat-coloured box still reads as three dimensional, and a hand-shaded
one reads as dirty.

Below five and a renovated model tends to come out as one colour with detail scratched into it;
above ten it stops reading as one object. If a model genuinely wants more than ten - a market stall,
a fairground - say so where you write it rather than quietly going over.

**4. Nothing is perfectly flat, perfectly straight, or perfectly uniform.** This is Robert's standing
rule and it applies to models as well as to ground. Two of the same building on one street must not
be identical: vary by a hash of the position, never by `Math.random()` (it changes every frame and
the chunk mesh is built once - see `AUDIT.md`, "What a chunk mesh can and cannot do").

**5. Proportional to the player.** The player is about 1.7 m tall. A door is 2.1 m. One storey is
3.2-3.6 m to the eaves. Check your model against the player in the game, not against the model next
to it - that is how a whole street ends up half scale together and looks fine until you walk into it.

---

## What "done" means for one model

1. It has more nameable parts than it had, and you can list them.
2. It reads correctly at the distance it is actually seen from - **you looked at it in the game**,
   not only in the catalogue.
3. It is the right size against the player.
4. Two of them side by side are not identical.
5. The frame cost is measured, not assumed, if you added more than a handful of boxes.
6. `tools/typenames.mjs` still passes - one thing, one name.

## The traps that have each cost a session here

- **A chunk mesh is built once and kept.** Appearance that depends on WHERE works; appearance that
  depends on WHEN does not. Animation lives in `happenings.js`, not in the model.
- **`looseGeo` builds props at x:0, y:0** and is only for debris knocked flying. Do not reason about
  static models from it.
- **World coordinates in metres must go through `mix()`** from `region.js` before you use them as a
  hash. A hand-rolled hash that ends in a multiply leaves the low bits unmixed, and `% 4` reads
  exactly the bits a multiply cannot mix.
- **Two model functions claiming one type name** is not an error - it is one of them silently never
  drawing again. `tools/typenames.mjs` is the only thing that catches it.
- **A hole is dug downwards and a model is not.** A box drawn inside another box is never seen, so
  the wet floor of a wallow, the water in a trough, the sprinkles on cotton floss and the water in a
  roundabout fountain were all drawn and all invisible. Every count passed. If something is meant to
  sit *in* a hollow, the rim carries the relief and the contents stack upwards from the floor - and
  a shallow lightening a body of water must sit *above* the water, not at the same z, or it is
  buried in it.
- **A hash runs out of bits.** `vary(n,k,amp)` reads bit *k* of one 32-bit hash and JavaScript shifts
  modulo 32, so a nine-course stack asking for bit 35 silently gets bit 3 again and two courses move
  together for ever. A renovated model has more nameable parts than a hash has bits: re-mix the hash
  with each part's own index instead of shifting further.
- **`tools/connected.mjs` and `modelsplit.mjs`'s palette census read `city/models-*.js` BY FILENAME.**
  A model still drawn in the file that places it - `verge.js`, `civic.js`, `tulips.js`, `hills.js` -
  is outside both, and two real defects sat in that gap for as long as those models existed: a hedge
  wreck that was two separate objects at 801 of 1,600 world positions, and a tulip bed that was one
  flat 33 m slab of earth laid across ground that falls a metre. Moving a model into a category file
  is what puts it under the instruments.
- **Parts pinned to the claimed box rather than to the wall they sit on.** A seabird ledge rung round
  `l*.5` stands 40 cm clear of a wall that has tapered in to `l*.41`; scree with a radius clamp wider
  than the rock scatters chips out into the desert. Place a part off the course or face it belongs
  to, worked out first, not off a fraction of `w`, `l` or `h`.

- **A scree radius fails in BOTH directions, and the number in between does not exist.** The clamp
  above - a chip's distance pulled in to the body's edge along its own bearing - is right for a
  boulder, which is round at the foot, and wrong for anything that is not. Pass a radius under the
  body and every chip lands INSIDE it, where the base course swallows it whole: 26 buried chips across
  ten new rock models, every box count, colour count and height green, and nothing in any check that
  could see them. Pass one over it and the chip stands in the grass on its own, which is
  `tools/connected.mjs` reporting the model in several pieces. There is no radius that does both,
  because the aprons, grit banks and fallen blocks these models bank against their own FACES reach
  further out than the base course on those faces and not on the others. **Hang the chips on the
  CORNERS of the base course instead** - everything else is centred on a face, so a corner has the
  course to touch and nothing out there to bury it - and measure the reach in each axis against the
  chip's own dimension on that axis, because a chip that is `c` wide and `c*.82` long may hang off by
  different amounts on x and y. Six centimetres short on a four-metre rock is three separate pieces.

- **Write the buried-box detector, and make it about FACES.** Twenty lines, and it found every fault
  above plus a crack inset into a slab, a lichen patch under the slab above it and a shadow block
  dropped inside the shim under it. The first version asked what fraction of a box's VOLUME lay inside
  other boxes and was useless: a quartz vein 20 cm wider than the block it crosses is 95% inside that
  block and is a band you can read from a car. What you see of a box is its SURFACE. Sample a grid
  just outside each of its five visible faces (not the floor - nothing here is looked at from below
  ground) and ask whether that point is inside another box; a box whose every face sample is covered
  cannot be seen from any angle. Then mutation-test it: sink one part into its neighbour on purpose
  and watch it go red.

- **A flat model on flat ground is a doormat, and only standing on it tells you.** The player's
  camera looks DOWN, so what reaches the screen of a low model is its PLAN. A salt marsh whose turf
  stood 24 cm proud of its own mud, with 60 cm creeks between the hummocks, and a mussel bed on a
  20 cm platform, were an olive rectangle and a grey rectangle lying on the sand - every box, colour
  and height count green. Relief on a flat model is not decoration, it is the model: 40-54 cm of
  turf and 85 cm creeks is a shadow you can see from a car.
- **A model the colour of the ground it stands on is invisible.** `#ead9ad` and `#c9b183` are the
  beach's own sand to within a few per cent, and five models in `models-n-coast.js` dissolved into
  it. The five-to-ten colours have to give contrast INSIDE the model *and* against what it stands on.
- **A base course may not grow out of the box the item claims.** The first answer to "this base
  reads as a hard rectangle" was a spur drawn off each one - and measured, all ten then drew 1.5 to
  2.4 times the LENGTH the world had reserved, which is a thing you drive through and a thing the
  next item gets placed on top of. Break the outline with what STANDS on the base, and vary the base
  itself off the position hash, inside the claim.
- **A model made bigger crowds its neighbours off the map, and only a count of what the world
  actually placed says so.** A 9.1 m dune placed 9 m up a 12 m beach left no clearance for the
  wrack line 6.5 m along the shore, and four of the five wrack lines on seed 413 were silently
  dropped. Count the placements per type after any size change, not just before.

## On water, z = 0 IS the water, and there is nothing below it

Measured on seed 413 at chunk -36,-20, across the medieval river: `surface()` says `water` and
`ground()` returns exactly `hydrology.waterZ` **to three decimals** at every u from 16 to 32.
`terrain.js` brings the land down to meet the water and the chunk's own ground mesh, painted
`#3b8fb0` (`ground.js`), IS the river. So on any water tile a box at a negative z is inside an opaque
mesh and can never be seen - **there is no "under the water" to draw in.**

That turns three familiar instincts into bugs. Deep water is not a darker box sunk into the river, it
is a darker box standing PROUD of it. A plunge pool is not a hole, it is a RIM that stands out of the
river with the water stacking up from a gravel floor inside it. And a cascade's tailrace is not lower
than the river - the pool ABOVE the lip is higher, by as much as the step. The bank beside it,
measured the same way, rises 0.30 m at u=15, 0.57 at 14 and 1.09 at 12, which is what a bank model's
own earth face has to meet.

## A tool that builds ONE example cannot see a fault of one side

`tools/buried.mjs` (new, a TOOL so the suite does not run it) builds a model at sixteen positions and
reports, for every box, what fraction of its volume lies inside ONE other box - 1.0 is a part you can
never see from any angle, and anything over 0.85 is a visible sliver thinner than the edge shading.
It found **twenty-two** of these in the first build of the ten river models, in models whose box
counts, palettes, heights and piece counts were all green: a chute drawn inside the rock it was
supposed to pour through, two sticks inside the white water standing in a dam's spillway, a beaver's
entrance tunnel inside its own lodge and then inside the dam when it was moved clear, three pieces of
shell litter inside the ridge they lay on, and a grating whose bars were 89% inside their own frame.
Run it on anything you write: `node tools/buried.mjs <type> --dump`.

**But it builds the ONE example the sweep happens to find**, and that is a hole it cannot close by
itself. An eddy pool's line of scum added `cos(a)*r` to an x that the bank sign had already flipped,
so on one bank the arc swung the wrong way and the first of its three boxes was 99% inside the
shingle bar - and on the other bank it was perfect. buried.mjs said "no buried box", because the
example it found was the good side. `tools/rivermodels.mjs` builds every variant - both banks, both
flow directions, six styles - and that is what caught it. **If a model reads a side, a facing or a
flow off its item, measure every value of it, not the one the world happened to hand you.**

## Two ways a model comes apart that the box count never shows

Both of these were found by `tools/connected.mjs` after the renovation, in models whose counts were
perfect, and both were caused by an agent making the model *better*.

**A band is only connected to a box of its own dimensions.** `band()` lays its strips flush against
the box it is GIVEN. Ring `w+.24` round a `w` wall and every strip stands 12 cm clear of it — a
parapet floating off its own roof, and whether the building stayed in one piece came down to a
floating-point comparison landing on `<=`. If you ring a box, ring the box.

**A band of trim goes round the box you name, not round the model.** `ring()` in `models-venues.js`
and its three copies take a box's width and length and — until the school was fixed — not its centre,
so they always drew at the origin. Every call that rings the building itself is fine, because the
building is at the origin; the school's clock tower stands five metres forward of the middle and its
cornice was drawn as a stone band hovering four metres above the main roof. The venues copy takes
`cx, cy` now. **If you ring a part, pass the part's centre**, and remember a cornice rings a perimeter
and does not fill the middle — the spire inside it still needed the roof box it stands on.

**A part pinned to a constant, on a thing whose shape varies, eventually springs from nothing.** The
barn's hoist beam sat at `wh+2.3`; by that height the gambrel has stepped in a metre and a half, so
the beam started in mid-air. Anything bolted to a wall must be placed off the function that drew the
wall, not off a number that happened to be right for the barn you were looking at.

**A box sealed inside a bigger box is a part you paid for and cannot see.** `tools/buried.mjs` is the
instrument for this now, and it exists because this paragraph kept being read and then re-implemented
from scratch in a scratch directory by every agent that needed it. `node tools/buried.mjs
models-n-alpine.js` (or a list of type names, or nothing for every model in the game) builds each
model at nine positions off real placed examples, samples every box's six faces just outside the
surface, and names any box no sample point can see. It is a TOOL, so the suite does not run it; it
exits non-zero when something is buried. Two things it was worth building rather than reasoning
about: on ten new alpine models strict containment found NINE buried boxes and face sampling found
SIXTY-TWO, and the last one it found was a lichen patch written with a constant where a height should
have been, which no amount of reading the code had revealed. It also prints the least-visible box as
an early warning - a part showing 4% of its surface is a part about to vanish when the hash moves it.

 A chunk mesh has no
subtraction, so there is no such thing as drilling a hole: a hole is made by NOT DRAWING the roof
where the hole is. The lava tube's whole point was a collapsed skylight you look down into, and the
first version drew the shaft, the glowing floor and the white of it exactly where they belong
geometrically - all four of them inside the courses around them, invisible from every angle, four
draw calls for nothing. The same fault put a crust plate's shadow gap inside the plate and a sulphur
seep's gas hole inside its own terrace. **Every box you add has to end up on the OUTSIDE of whatever
it sits in** - proud of a face, on top of a deck, or standing in a gap the model deliberately left -
and a box count that agrees with your intention says nothing about it. Check it by looking.

## Your model is not the only thing drawn on your building

`city/civic.js architecture()`, `streetDetail()` and `groundworks()`, and `city/curb.js
streetProp()`, draw into the same chunk mesh as the building they stand on — the advertising hoarding
bolts onto about a third of all depots, and anything on sloping ground gets a foundation under it.
**Measure the model box by box before you fold a colour to get under ten**, and remember that folding
a list the model picks ONE entry from changes no count at all — it only costs you the variety between
two sheds on one street.

Which of them `tools/modelsplit.mjs` can actually see is worth being exact about, because this
paragraph used to say "all of them" and that is wrong in the direction that costs you work:

| drawn by | called from | counted by connected / sizes | counted in the PALETTE |
|---|---|---|---|
| `curb.js streetProp()` | `models.js prop()` | **yes** | **no, since the mural** — see below |
| `civic.js architecture()`, `streetDetail()`, `groundworks()` | `third.js chunk()`, after `prop()` | **no** — those checks build `prop()` and nothing else | no |

**The palette column used to say yes, and that cost two models real detail.** `streetProp()` paints a
small pixel-art mural on the blank side wall of any item carrying a `tag` — eighteen boxes in three
colours — and then returns false so the model draws on top. Counting those three against the building
under them put the house at 12 and the depot at 11 when **both use nine of their own**, and the only
ways past were a per-model declaration or folding real detail out to make room for somebody else's
mural. The same model also measured three colours lower on a plot where no mural landed, so the number
was never stable. `tools/modelsplit.mjs` counts the two apart now (it runs `streetProp` alone to learn
how many draw calls to skip, since `prop()` calls it first) and holds the model's own palette to five
to ten, with a hard stop of fourteen on the wall as a whole. **So your palette budget is your own
boxes.** See AUDIT.md, "Counting a mural against the wall somebody painted it on".

The three civic.js painters are free of the palette too — but they are also unmeasured by every check
this file mentions, which is why
`tools/groundworks.mjs` exists and why it builds the whole of what `third.js` draws on an item. Two
real floating parts were sitting in `streetDetail()` when it was written: a depot's roof stacks
standing at `h` on a roof whose deck is at `h-.48`, and a house's solar panels pinned at `h+2.49`
above a ridge that varies from `h+2.03` to `h+2.71` — floating on the low variants and buried in the
tall ones, from one constant.

## A model placed too thinly is a model no check ever measures

`tools/connected.mjs`, `tools/modelsplit.mjs` and `tools/modelcards.mjs` all begin by sweeping the
world for ONE PLACED EXAMPLE of each type, and every one of them **skips a type it cannot find** —
`if(!o)continue`, "not placed in the swept area; nothing honest to measure". The sweeps are coarse on
purpose (connected and modelsplit walk every SECOND chunk), so a model that occurs a dozen times in a
whole region can miss all of them and be in the game, in the catalogue, and outside every instrument,
with every check green and nothing in any log to say so.

That is how a ford went in: ten new woodland models placed by ten independent draws of about 2% each,
and nine of them turned up in the sampled chunks. The tenth did not, and the only reason anybody
noticed is that it was missing from the LIST modelsplit prints at the end — not from any assertion.

**So when you place a new model, do not draw its kind independently per item.** Step through the kinds
from an index that varies within the chunk, offset once per chunk (`city/earth.js` does this with
`turn`): a chunk then gets several DIFFERENT kinds rather than a random handful of the same one, and
no kind can be systematically absent from a sample of chunks. Then prove it — count your types in the
sweep the checks actually use (`i,j` from -20 to 20 step 2), on more than one seed, before you believe
a green run means your model was looked at.

## Two assertions in one check, and only the first one is telling you anything

`tools/groundworks.mjs` §2 (nothing outside the footprint) aborts the run before §3 (the colour band)
ever executes. Three stray blocks under a lava tube were therefore hiding a second, unrelated fault in
the same check on the same type — 23 of 85 pedestals measuring under their colour floor — and fixing
the first is what revealed the second. This has now happened twice in that file, which its own comments
say ("the only thing hiding it was an earlier failure in the same check"). **After you turn a failing
check green, run it again and read what it says next**: a check that stops at its first failure has
only ever told you about one.

The lava tube's own cause is worth keeping, because it is the scree trap in a new disguise: the blocks
round the foot of a rock pedestal were scattered on one radius `(o.w+o.l)*.2`, the MEAN of two axes.
That is correct for a square item and wrong for every long one — on a 3.1 x 9.3 m tube the long axis
decided how far the short axis threw, and put a 1.2 m block 1.5 m out in the open ash. A scatter goes
on an ellipse round the real footprint, `o.w*.4` by `o.l*.4`, never on one radius off both.

## Three more, from the deadwood models (`city/models-n-dead.js`)

`tools/buried.mjs` found **31 sealed boxes across the ten of them on its first run**, and only three of
those were a new kind of mistake. The other twenty-eight were the two faults this file already names,
in new clothes — which is itself the point: they are not exotic, they are what arithmetic on `w`, `l`
and `h` does to you every time.

**A ground part under a ground part is a ground part you cannot see.** A leaf-litter mat, an ash
floor, a bed of chips — anything you lay flat to connect a model's pieces together — stands from
about −.16 to +.06, and it swallows every other flat thing drawn in the same place. Eleven of the
thirty-one were exactly this: root runs, scorch patches, spore dust and a second litter mat, each one
at the right place in the right colour and sealed under the litter it was meant to be lying in. Pick
one number for how high a thing has to clear the mat, name it, and place every ground part off that
number rather than off a guess. **And lay one mat, not two** — a second mat laid over half the first
to be sure something was reached is three more boxes nobody will ever see.

**A part pinned to a constant while its parent moves by hash.** This file already says it about the
barn's hoist beam. It happened twice more here in one afternoon: nine firewood billets each shoved up
to 5 cm along their own axis by their own hash, with all nine pale sawn faces drawn at the same fixed
`-bl*.5`, so the ones that moved forward had their end buried inside the log it was the end of; and a
fence staple at `xTop[k]*.6` on a post head that has leaned the full `xTop[k]`. Work the parent's
offset out ONCE into a variable and have both boxes read it.

**A palette of four near-whites cannot carry a big model, whatever the course order is.** The birch
timber family had `bark #d6cfbe`, `punk #efe9da`, `cut #f6e8bd` and a `dark` of `#9b9384` — five to
ten colours by the count, and a 3.6 m hollow log drawn out of it came out of `models.html` as one pale
crate. The Mesher's side shading carries a 40 cm box and does not carry a 3.6 m one. Two fixes, both
needed: give the family a `dark` that is actually dark, and **step the cross-section** — a sole, two
haunches, two shoulders set in half a plank, and a narrower roof is a six-sided log where a sole, two
flanks and a roof at one width is a cuboid with a hole in the end. More cubey is not the same as a
cuboid.

**And the connectivity cousin of the mat:** sticks thrown over a heap have to sit inside the heap's own
`z` span. A brash pile's top course stepped at `core*.2 + lay*core*.52` cleared the top of the core by
18 cm, and `tools/connected.mjs` reported the model as three separate pieces — 26 boxes, 8 colours,
right height, and a photograph of a brash pile from any distance.

## A ROAD IS NOT AN ITEM, and a placement pass that only looks at items drives straight onto one

Everything above is about one model. This is about where it stands, and it is the one fault in ten new
garden models that nothing in this file's instruments could have shown.

`city/gardens.js` places its ten in four tended zones. It runs late in the `generate()` chain, so it
can see the farm buildings, the oaks, the hay, the telegraph poles and the KERB RUNS already in the
chunk, and it pushes clear of all of them the way `city/outdoors.js put()` does. Every check was
green: ten types in the catalogue, every one placed, nothing buried, nothing in pieces, no new pair in
`tools/planted.mjs`. Then a car was teleported into an Orchards garden to look at it and was parked on
a carriageway with the bedding beside it.

**The carriageway is terrain, not an item.** The kerb runs along a road ARE items, which is exactly
what made it look as though the pass was keeping clear; the road itself is in `b.over`, the overlay
`city/roads.js` builds, and in the 48 m grid the chunk edges sit on. Measured with `World.surface()`
over a 41 x 41 chunk sweep afterwards: **93 of 266 gardens - 35% - had road, bridge or ford under some
part of them**, on a run where every other number was right.

So ask the two questions `World.groundSurface()` asks, with the same functions rather than a second
copy of where the roads are:

- `overAt(b.over,u,v,pad)` — every avenue, crescent, bend, bypass and roundabout through the chunk.
  `city/roads.js patternsIn()` already clears items off these with `pad = 2.2 + max(w,l)/2`; use that.
  This alone caught **92 of the 93**.
- the 48 m grid at the chunk edges — under 6.6 m is carriageway, under 9 m is kerb and footway. On an
  **aligned** chunk that grid is warped, so the test has to go through `logical()` from
  `city/alignment.js`. That is the 93rd: one placement, real, and invisible to any amount of reading.

Two things follow. **Refusing a spot is not enough on its own** — a fixed lane whose chunk happens to
have a bypass through it then places nothing at all, and the road test cost 54% of all placements
before the lanes were made to walk outward from the hash's preference until they found open ground.
And **the only reason this was found is that somebody drove to it**: "you looked at it in the game" is
in `AGENTS.md`'s definition of done because this keeps happening, not as a courtesy.

## Two more things a long model on a hill gets wrong

**A course has to reach down to the ground at its own LOW end.** A row cut into flat courses that each
sit on their own mean ground is a staircase with gaps in it: two neighbouring courses 30 cm apart in z
are two OBJECTS, because `tools/connected.mjs` joins boxes only within a 12 cm pad. Draw each course
from `min(ground at its two ends) - a little` up to `mean + its own thickness` and it meets the field
at both ends AND overlaps its neighbour, whatever the hill does. The same arithmetic catches a wire, a
binder or a coping run between two posts: its height is `thickness + |fall|`, never thickness alone.

**A greenhouse cannot both have a roof and be seen into from above, so see into it from the SIDE.**
The buried-box rule says every box must end up on the outside of whatever it sits in, and the first
answer to it here was to draw the greenhouse roof as twelve separate glazing bars with daylight
between them — which made `tools/connected.mjs` report the model as FIFTEEN SEPARATE OBJECTS, because
a bar 10 cm wide 26 cm from the next one is bolted to nothing. The two rules meet in the walls: a
proper stepped roof, glazing only where the staging is in the way of seeing through it anyway, and
open frame from the staging up. The player's camera is behind and above a car, not overhead.

## A model has a destroyed state, and until 2026-12-30 not one of the 57 vehicles had one

Every `hp<=0` branch in `city/models-v-*.js` did the same single thing - swapped the paint for
`#514854` - so "wrecked" was a colour and never a shape. Nine branches across five files, and the
reason none of them went further is that wrecking fifty-one cars by hand is not work anybody would
start.

**So a destroyed vehicle is a TRANSFORMATION, not a second model** (`city/wreck.js`). It folds the
height above the sill line, slumps the hull to one side, springs every panel a few centimetres out
of true, chars the paint to one of six burnt greys keeping a quarter of each panel's own value, and
knocks three in eight of the small named parts off - one in eight of those landing on the road
beside it as debris. The box count goes down. One piece of code wrecks every vehicle in the game and
whatever anybody adds next.

Three things to know if you touch a model after this:

* **`Model.box` is a dispatcher now and the painters are `drawBox`.** A subclass that overrides `box`
  has silently opted itself out of every wreck in the game. `Mesher` and `Tallest` override
  `drawBox`.
* **Vary a wreck by VARIANT, never by vehicle id.** The 3D view caches a body by look and shares it
  between every vehicle that looks the same, so a wreck keyed on the id needs its own geometry per
  wreck. Eight variants, chosen by the id, seeded by the variant, with the variant in the cache key.
* **Anything your model does not draw is not wrecked.** A helicopter's rotor in the 3D view, a
  plane's propeller, the player car's four tyres and the brake-light glows are all `city/third.js`'s
  own meshes hung onto the body, and the transformation never sees them. Each had to be told
  separately. If you hang a mesh on a vehicle, decide there and then what it does when the vehicle is
  destroyed.

## A detail cut onto a CIRCLE is swallowed at the corners of the box it sits on

From clearing every buried box out of `city/models-farm.js`, `-garden.js`, `-sweets.js` and
`-campfire.js` (55 of them across 15 models, 30 December). Two faults did most of it, and both will
happen again to anybody scattering small parts over a big one.

**One: a ring of detail laid out on a circle.** A cupcake's eighteen sprinkles and a gumdrop's eight
sugar crystals were both placed at `(cos a, sin a) * r`, with `r` picked to sit on the thing below
them. But the thing below them is a BOX. A circle of radius `r` inscribed in a box of half-width `r`
touches its faces at the four compass points and is `r*(1-1/sqrt 2)` - a third of a metre on a 7 m
cupcake - INSIDE it at the corners. So the detail at 0, 90, 180 and 270 degrees reads perfectly and
the ones on the diagonals are sealed in, which is the worst way for a fault to look: the model
photographs as if it works. Divide the direction by its own largest component and the part walks out
to the face it is nearest, corner included:

```js
const ux=Math.cos(a),uy=Math.sin(a),mx=Math.max(Math.abs(ux),Math.abs(uy))
B(ux/mx*r, uy/mx*r, ...)          // on the SQUARE, not on the circle
```

**Two: a part cut against the model's own centre line rather than against the part it sits on.** A
hay stack's courses are each nudged off square by up to 6% of the width; its cut ends, its twine and
a green stalk were cut at `w/2`, so a course nudged 12 cm swallowed a part standing 2.5 cm proud.
The cow's nostrils and eyes were cut against the cow and were inside the muzzle; the cupcake's
sprinkles were cut against the cupcake and were under the next course of frosting. Work out where
the neighbouring part's face actually IS - including its hash nudge, its inset and its own variant -
and hang the detail off that. Where a part spans several others, take the outermost face of all of
them.

**Three, which is not geometry: a part inside a box cannot be rescued by moving it a little.** A
pallet's bearers under its deck and inside its straw litter, a planter's 2 cm inner rebate inside a
solid board of the same timber, a wrecked car's steering wheel and seat back inside a solid cabin
with a solid caved roof over it - a mesh has no subtraction, so there is no hole for any of them to
be seen through, and the honest fix is to delete them and say so in the header. Six of the 55 went
that way; the other 49 moved, because a sprinkle, a cut end, a collar or a brass bell is the model's
character and is worth the box once it can be seen.

And one that only showed up because the detector builds at sixteen positions: **a model with a turn,
a mirrored part or a style has variants, and a fix proved on one of them is not a fix.** The cow's
two ear linings are the same two lines of code, and whether each was visible came down to which way
the hash turned her head - the far ear swung back inside the neck box, which stands taller than the
head does. `tools/buried.mjs` found it because it builds at sixteen positions; building at one would
have called it fixed.
## Digging a buried box out: on a FACE, and still touching

`node tools/buried.mjs` names the boxes a model draws that no camera can ever reach. Twenty-three
models across the six wild-planting files drew eighty-eight of them, and clearing the lot taught
three things that will be true of every other model on that list.

**A circle does not clear a box. A face does.** Almost every renovated model puts its detail on a
circle of fixed radius - the rule that stops a hash widening a silhouette - and almost every mass
those details hang on is an AXIS-ALIGNED BOX. A box is widest on its diagonal, so a circle wide
enough to clear it on the axes is still inside it at 45 degrees, and the detail the hash sends to a
diagonal is the one that disappears. Three models in a row were fixed on a wider circle and came
back with one box still buried - the diagonal one. What works is to keep the angle the hash picked,
decide from it which of the four faces the part belongs on, and offset it along THAT axis:

```js
const skin=(a,hx,hy,g)=>{const c=Math.cos(a),si=Math.sin(a)
 return Math.abs(c)>=Math.abs(si)?[(c<0?-1:1)*(HALF_X+g-hx),si*R]:[c*R,(si<0?-1:1)*(HALF_Y+g-hy)]}
```

`g` is the clearance the part's OUTER FACE keeps, and the part is set back from it by its own
half-depth - pass that half-depth per axis, because one offset for both leaves a part that is 4 cm
proud on x 2 cm sunk on y, which is one buried box out of sixteen positions and looks like bad luck.

**Out far enough to be seen, in far enough to be attached.** `tools/connected.mjs` caught every
overshoot here, three times, and would have caught nothing if the parts had been deleted instead.
A part is attached only if it overlaps the mass in x, y AND z: a berry on the right lobe's face at a
height of its OWN is in mid-air, because outside the crown there is nothing at that height to touch.
Give a decoration the lobe's angle, the lobe's height and the lobe's face, and it cannot come off.
Run `connected.mjs` after every buried-box fix - the two checks pull in opposite directions and only
passing both means anything.

**Half of them are not geometry at all, they are a stack in the wrong order.** A shallow at the same
z as its water, a lily pad at the same z as the mud ridge it roots in, a flame's core inside the
flame, a crest inside the course under it, a stalk at the same centre as the spike over it: the
model's own comment usually says the part sits ON something, and the number says it sits IN it.
Write the stack down in centimetres in the comment and the fault stops being invisible.

**And when a buried box is named for its own fault, delete it.** "Chaff shaken down INTO the tangle",
"a green sucker shooting up through it", a second scuff of dust drawn inside the first: those are not
detail that failed to show, they are detail that was never going to. Deleting is the only option that
lowers the box count, which is the point - moving keeps the cost, so it has to buy a photograph.
