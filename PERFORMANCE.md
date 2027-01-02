# What this world costs to draw, and what can honestly be measured about it

**Read this before you quote a performance number from this project.** It is the baseline for the
geography overhaul (brief section 32), the account of how it was taken, and - more useful than the
numbers themselves - the list of which numbers mean something on this machine and which do not.

| | |
|---|---|
| The instrument | `tools/perf.mjs` (a TOOL, not a check - the suite skips it) |
| Take a measurement | `node tools/perf.mjs --repeats 4 --label "after terrain"` |
| Compare two of them | `node tools/perf.mjs --compare perf/baseline-before-terrain.json perf/after.json` |
| Generation only, no GPU | `node tools/perf.mjs --cheap --repeats 4` (usable when the machine is too busy for frame rate) |
| The saved runs | `perf/*.json` (`baseline-before-terrain.json` is always the latest) |
| The screenshot tool | `tools/look.mjs` - also reports ground height, local gradient, and three fps samples rather than one |

---

## The headline, in one paragraph

**On this build, at 1280x800, the frame rate is pinned to the vertical refresh in every scenario and
therefore cannot be used to detect anything.** Every scenario measured - ordinary driving, high-speed
driving, dense traffic, a complex intersection, a police pursuit - came back at 59.9 fps with a
median frame time of 16.6 ms, which is 1/60th of a second to three figures, and the frame-rate
governor never dropped the resolution. There is headroom, and until something consumes all of it the
frame rate will keep reading 60 however much heavier the world gets. By the third capture the world
HAD got heavier - generation cost had gone up several times over - and the frame rate still read
~59, while `city.quality` quietly fell to 0.7 - 0.9. The cost was real and the frame rate never
mentioned it. So a report that says "the new
terrain is free, the frame rate did not move" has said nothing at all. The numbers that will move
first, and that repeat well enough to be believed, are **world-generation time**, **chunk-mesh build
time**, **draw calls**, **triangle count**, **the 99th-percentile and worst frame times**, and - the
canary nobody thinks of - **`city.quality`**, because the governor spends resolution to defend the
frame rate before the frame rate ever changes.

---

## How to tell whether a measurement here means anything

Four rules, each of which cost something to learn.

1. **One number is not a measurement.** `tools/look.mjs` reported 40 fps and then 54 fps on the
   identical shot of the identical build. Every figure in this file is a median with the full range
   beside it and a count of how many repeats produced it.
2. **A difference inside the noise is not a difference.** `--compare` will only call a change real
   when the two runs' ranges do not overlap, and it reports the size of the change as the gap
   between the nearest ends of those ranges, not between the medians. Where they overlap it says
   "CANNOT TELL", which is the correct answer and the one worth writing down.
3. **Measure the machine while you measure the game.** Every run times a fixed arithmetic loop in the
   page. If that moved between runs, the machine moved, and nothing else in the run is comparable.
   With ~16 agents on one Mac this is the difference between a result and a coincidence.
4. **Say which build you measured.** Every run records the sha `.git/HEAD` points at and a hash over
   every source file's size and modification time. Fifteen agents were editing `city/` while this
   baseline was taken; a run that cannot say what it measured is not a baseline.

---

## The baseline

**What it is of, honestly.** This is the *earliest trustworthy capture*, not a pristine pre-overhaul
state. The geography work had already begun landing in the working tree when the first measurement
succeeded, and no untouched state is reachable without git. So read it as: the world as it stood
early on 24 December 2026, with the overhaul partly in flight.

- build: `.git/HEAD` -> `bf4cde1f9f20` on `refs/heads/main`, source tree hash `a6721323`, 442 source files
- machine: 10 cores, 16 GB, load average 11.8, 2.2 GB free, 3.8 GB already in swap, one other headless browser up
- seed 413, pinned. Without it every reload is a different city and a before/after compares two places.
- 2 good repeats of 3 attempted, 6 s per moving sample, behind-the-car camera (view 4), noon
- raw numbers: `perf/baseline-2026-12-24-run1.json`
- **one caveat on this file specifically**: it was taken before trap 3 below was found, so its draw
  call and triangle figures were read 190 - 240 m down the road from the point named, not at it.
  They are marked `~` in the table for that reason and are indicative of the scenario rather than
  exact for the coordinate. Every other figure in it - generation, streaming, fps, the frame-time
  percentiles, quality - is unaffected, because those come from the moving sample or from pure
  arithmetic. A later run of `tools/perf.mjs` takes the standing sample first and its geometry
  figures are exact for the coordinate; compare geometry against *that* run, not this one.

### World generation - the trustworthy half

Pure arithmetic: no GPU, no vsync, no compositor. These are the numbers the terrain work will move
most and measure most reliably, and they are the ones to compare first.

| what | median | range | repeats | confidence |
|---|---|---|---|---|
| cold world boot (`new World(413)`, the opening 7x7 of chunks) | **6.25 ms** | 6.0 - 6.5 | 2 | ±8% |
| warm world boot (the same, caches populated) | 2.70 ms | 2.63 - 2.77 | 2 | ±5% |
| **72 chunks generated cold** | **84.0 ms** | 82.5 - 85.5 | 2 | **±4%, firm** |
| the same 72 chunks again, warm | 2.40 ms | 2.40 - 2.40 | 2 | exact |
| **per chunk, cold** | **1.17 ms** | 1.15 - 1.19 | 2 | **±3%, firm** |
| one chunk's whole mesh (`third.chunk`) | 5.68 ms | 5.35 - 6.00 | 2 | ±11% |
| one chunk's ground mesh (`third.groundOf`) | 0.25 ms | 0.25 - 0.25 | 2 | exact |
| ground-mesh triangles per chunk | 288 | - | - | 13x13 grid, indexed |

Within a single run the per-chunk cost is not uniform and should not be averaged into one figure:
**p50 0.4 ms, p95 1.9 ms, worst 14.5 ms** over 144 chunks. That spread is the *world* - a castle
chunk costs more than a field - not the measurement.

### Arriving somewhere new - `world.stream(x,y,3)` into virgin territory

This is the number behind a hitch when you crest a hill into a district you have not been in.

| place | median | range | confidence |
|---|---|---|---|
| The Heights (-360, 600) | 14.75 ms | 14.1 - 15.4 | ±9% |
| expressway (216, 24) | 2.65 ms | 2.6 - 2.7 | ±4% |
| Downtown (648, 408) | 3.10 ms | 2.6 - 3.6 | ±32%, unusable |
| the signalled junction (168, 264) | 20.0 ms | 19.4 - 20.6 | ±6% |

### The five gameplay scenarios

Frame figures are from six seconds of held throttle; geometry figures are from a standing sample at
the fixed point. All at 912,640 drawn pixels, `city.quality` 1.0 throughout - the governor never
intervened, in any scenario, in any repeat.

| scenario | fps | p50 | p95 | p99 | worst frame | draw calls | triangles | traffic |
|---|---|---|---|---|---|---|---|---|
| ordinary driving (The Heights) | 59.92 | 16.6 | 20.2 | 22.4 | 24.6 | ~325 | ~579k | 43 cars |
| high speed (the expressway) | 59.93 | 16.6 | 20.5 | 23.6 | 28.6 | ~417 | ~560k | 41 cars |
| dense traffic (Downtown, density 2) | 59.92 | 16.6 | 18.8 | 21.1 | 31.7 | ~412 | ~508k | 70 cars |
| complex intersection (signalled) | 59.94 | 16.6 | 20.1 | 23.0 | 26.6 | ~339 | ~623k | 52 cars |
| police pursuit (wanted level 5) | 59.85 | 16.7 | 19.4 | 22.2 | 25.7 | ~450 | ~507k | 64 cars, 2-6 police |

Memory, where the browser would report it: 150 - 280 MB of JS heap, which varied by **45% between
two repeats of the same scenario** and is therefore not a measurement. Geometry counts moved by up to
59% between repeats for the same reason - both depend on what has been streamed in and what the
collector has got round to.

### The instrument measuring itself

`noise` is the `cruise` scenario run a second time, unchanged, in the same browser. Whatever
separates the two is the harness, not the game:

| | gap between two runs of the same thing |
|---|---|
| fps | 0.01% |
| p95 frame time | 4.6% |
| triangles | 1.4% |
| draw calls | 13.5% |

**A later change smaller than those gaps is not something this tool can see on this machine.**

### The three captures, and what happened between them

The baseline could not be taken once and left alone, because the overhaul was landing while it was
being taken. Three captures survive, and the differences between them are the most useful thing in
this file.

| | run 1 | run 3 | run 4 |
|---|---|---|---|
| file | `perf/baseline-2026-12-24-run1.json` | `perf/baseline-2026-12-24-run3-loaded.json` | `perf/baseline-2026-12-24-run4.json` |
| source tree hash | `a6721323`, 442 files | `cbbaa6c9`, 453 files | `eada0f45`, 455 files |
| machine load / free RAM / swap | 11.8 / 2.2 GB / 3.8 GB | 34.5 / 116 MB / 4.9 GB | 30.3 / 305 MB / 5.3 GB |
| cpu probe (fixed arithmetic loop) | 1.15 ms | 2.1 ms | 1.4 ms |
| good repeats | 2 of 3 | 4 of 4 | 3 of 3 |

Run 2 is not in the table: **all four of its attempts died because the page threw**, on three
different half-applied edits to `city/` inside ten minutes. See trap 5.

### The finding: world generation got between three and eight times dearer during the day

Comparing run 1 with run 4 by the CPU-normalised figures - each metric divided by that repeat's own
arithmetic probe, so the share of the Mac this process was getting divides out - **every one of
seven independent CPU-bound measurements moved in the same direction, and not one of the ranges
overlaps.** That is the criterion this file sets for calling a difference real, and it is met
comfortably.

| metric (dimensionless: ms per ms of probe) | run 1 | run 4 | at least |
|---|---|---|---|
| cold chunk generation, per chunk | 0.95 - 1.08 | 5.46 - 8.13 | **5.1x dearer** |
| cold world boot | 5.00 - 5.91 | 24.6 - 26.0 | **4.2x dearer** |
| one chunk's whole mesh | 4.67 - 6.09 | 13.7 - 21.6 | **2.2x dearer** |
| one chunk's ground mesh | 0.250 - 0.273 | 0.39 - 0.50 | **1.4x dearer** |
| streaming into The Heights | 11.8 - 14.0 | 119 - 149 | **8.5x dearer** |
| streaming into the junction | 16.2 - 18.7 | 56.6 - 72.9 | **3.0x dearer** |

In raw milliseconds, generating 72 chunks cold went from **84 ms to 703 ms**, and building one
chunk's mesh from **5.7 ms to 26 ms**.

**And the fixed coordinates stopped naming the same places.** The point used for ordinary driving,
(-360, 600), reported zone `The Heights` in run 1, `Downtown` in run 3 and `Dry lake` in run 4 -
three different districts at one coordinate inside ninety minutes. The district layout is being
rewritten as this is written, so **any comparison pinned to a coordinate across this period is
void**, and `--compare` says so explicitly when a zone changes. Generation, mesh and streaming costs
are not pinned to a coordinate and survive; draw calls and triangles at a named point do not.

**What this does and does not establish.** It is not a controlled experiment: the two runs are
seventy minutes and thirteen source files apart, and the second was taken with 305 MB free and
5.3 GB in swap against 2.2 GB free and 3.8 GB. Normalising by the cpu probe cancels CPU *share*; it
does not cancel memory pressure or cache misses, so some of the factor is the machine. But the probe
itself moved only 1.2x while these moved 3x to 8x, consistently, across seven measurements that do
not share a failure mode. **Something in the world generation genuinely got several times more
expensive, and it has not yet been looked at.** That is a flag for whoever owns `terrain.js`, not a
verdict - and it is exactly the sort of thing a baseline exists to catch.

What it has **not** cost, as far as anything here can tell: the frame rate. Still ~59 fps median
with p50 at 16.6 ms. But `city.quality` now drops to 0.7 - 0.9 under load where it sat at a flat 1.0
in run 1, which is the governor paying for the extra work in resolution. **That is the frame-rate
cost, and it is invisible in the frame rate.**

---

## Which metrics to trust, and why

| metric | trust | why |
|---|---|---|
| cold generation per chunk, 72-chunk batch | **high** | pure arithmetic, no GPU, no vsync; repeats to ±3% |
| chunk-mesh and ground-mesh build time | **high** | same, on a cached object; ±11% and exact respectively |
| streaming into virgin territory | **good** | arithmetic, but one place varied ±32% under load |
| triangles, standing at a fixed point | **good** | geometry is deterministic given a place and a camera |
| draw calls, standing at a fixed point | **fair** | ±13% even measuring the same thing twice |
| `city.quality` and drawn pixels | **high** | exact, and the first thing a heavier world will move |
| p99 and worst frame time | **fair** | the only frame figures with any room to move |
| **fps, p50 frame time** | **none, on this build** | pinned to the refresh rate; no headroom to show a cost |
| JS heap, geometry and texture counts | **none** | ±45% and ±59% between repeats of the same scenario |

The general rule: **prefer counts to times, and arithmetic to anything the GPU or the compositor
touches.** A triangle count is a property of the world; a frame rate on this Mac is a property of
what fifteen other agents were doing at the time.

---

## Traps found while building this, each of which produced a wrong number first

**1. `terrain.js` caches, so generating a chunk twice is 35 times cheaper than generating it once.**
`corners`, `wet`, `hills`, `grids` and `ends` are module-level Maps keyed on seed and chunk, holding
up to forty thousand entries. The first version of this harness timed a 72-chunk batch three times
and kept the fastest - the standard way to shake out noise, and exactly wrong here. It reported
**0.026 ms per chunk against a true cold cost of 1.17 ms**: a 45-fold error, in the flattering
direction, on the metric this whole report leans on. Cold measurement now uses a **fresh module
graph** (`import('./city/world.js?cold=' + Math.random())`), which is the only way to get empty
caches more than once in one page. Both numbers are reported, because the warm one is real too - it
is what re-entering a district you have already driven through costs.

**2. The frame-rate governor spends resolution to defend the frame rate.** `city/main.js` drops
`city.quality` in 10% steps down to 60% when frames average worse than 24 ms. A heavier world
therefore need not show up as a lower frame rate at all - it shows up as a *smaller picture at the
same frame rate*. Any fps figure quoted without the quality it was drawn at is two different
pictures wearing one number. `quality` and `pixels` are reported beside every fps figure, and a
sample whose quality moved while it was being taken is marked void rather than averaged.

**3. A "standing" sample taken after six seconds of held throttle is not standing anywhere.** The
first run took the geometry sample after the motion sample, and the car had travelled 190 - 240 m:
the high-speed scenario started on the expressway at (216, 24) and had its "still" geometry read at
(215, 211), in a different zone. Draw calls and triangles are only deterministic **at a fixed place
with a fixed camera**; read wherever the car coasted to, they are as noisy as frame rate while still
printing "exact" next to themselves. The standing sample is now taken first, before any throttle.

**4. A fractional count is a count of the wrong thing.** The ground-mesh triangle probe divided
`position.count` by three and reported **56.33 triangles per chunk** for every chunk in the world.
The ground mesh is *indexed*: 13 x 13 = 169 grid vertices (the `terrain.js` sample grid) drawn as
12 x 12 x 2 = 288 triangles through an index buffer, and 169/3 = 56.33. An indexed geometry's
triangle count lives in its index. **A count that comes out fractional should never be written down.**

**5. "The game never started" has two causes and they need telling apart.** Three of four repeats of
the second baseline attempt died with `window.SC` never appearing, and the first reading was "the
machine is too busy". It was not: the page had *thrown*, on three different half-applied edits to
`city/` within ten minutes - `kerbLine is not defined`, then `missing ) after argument list`, then
`Cannot access 'natural' before initialization`. None was a fault in the game; each was a file caught
between two saves and gone again within a minute. The harness now reports what the page threw, so a
broken tree is never reported as a slow machine, and it **retries** a failed repeat instead of
quietly returning one sample and calling it a baseline.

**6. A run of one repeat has no range, so every comparison against it looks significant.** With one
repeat the low and high are the same number, every pair of points is formally disjoint, and
`--compare` would have announced "WORSE by 0.4%" about pure noise. It now refuses to conclude
anything from a run with fewer than two repeats.

---

**7. A frame with zero draw calls is not a frame that drew nothing - it is a frame the game
skipped.** `main.js` only renders when more than 6 ms have passed since the last frame, so on a busy
machine some animation frames go by with the renderer untouched. Counting those as "0 draw calls"
dragged the median to zero and a baseline printed `draw calls [0 .. 463]`, which reads as a
catastrophic regression and is in fact the renderer being asked nothing. Skipped frames are now
excluded from the geometry figures and counted separately.

**8. Reading `renderer.info` from a rAF callback reports only the LAST render of the frame.**
three.js resets `info` at the start of every `render()` while `autoReset` is on, and this game
renders the world and then the chase camera over it. The probe switches `autoReset` off, resets once
per frame itself, and puts it back afterwards - so `calls` is the whole frame rather than its tail.

**9. One player is not a small split screen, and "two players" is not one scenario.** Everything in
this file was measured with one player, and all of it missed the worst performance fault in the game.
Two split-screen cameras share one renderer and one scene, so every cache in `third.js` that is kept
between frames and keyed on WHERE THE CAMERA IS gets asked from two places a frame - and a cache with
one slot and two callers is not a cache, it is a rebuild. `far()`'s distant-terrain relief was exactly
that: 58.65 ms of every frame, 77.5 ms per frame, `city.quality` pinned to its 0.6 floor, with two
players 700 m apart (PROGRESS-LOOP.md, "Two-player lag"). **And it only appears when they are APART.**
Two players standing together, and even four, measured 16.6 ms p50 at quality 1.0 - indistinguishable
from one player. A two-player measurement that does not separate "together" from "far apart" would
have reported the game as healthy, which is what every number in this file did.

So any performance claim about this game states the player count AND how far apart they are, and
`tools/splitcost.mjs` is the check that holds the far relief to one rebuild per view per arrival.
Before adding a kept-between-frames cache keyed on a position to `third.js`, give it one slot per
view index - the file already does this for `cams`, `ortho`, `rects`, `reachV`, `cutK` and `occHold`.

**10. The governor's floor hides the difference you came to measure.** `city.quality` is the canary,
but on a Mac at load 25 - 50 it sits at 0.6 in EVERY configuration, one player included, because the
governor is reacting to the machine and not to the game. At load 14 - 16 the same runs separated
cleanly: 1.0 for one player and for two together, 0.6 for two apart. A quality reading is only a
statement about the game when the machine is quiet enough for an idle configuration to reach 1.0 -
say what the load was, and if nothing in the run reached 1.0, say that the canary was not breathing.

---

## Measuring anything at all on a machine running sixteen agents

The single most useful idea in this harness is the smallest one: **divide the thing you are
measuring by a fixed arithmetic loop measured at the same moment.** Chunk generation is arithmetic;
the probe is arithmetic; the ratio is "how much work this is, in units of work", and whatever share
of the Mac the process was getting cancels out. Raw milliseconds from two runs taken an hour apart
are not comparable on this machine. The ratios are - imperfectly, but by a wide enough margin to
turn "I cannot tell" into "at least five times dearer, and here is why I believe it".

It cancels CPU share only. Swap pressure, memory bandwidth and GPU contention do not divide out, so
the report states the free memory and swap for both runs and leaves the reader to discount
accordingly. `--compare` prints the normalised figures above the raw ones for this reason.

---

## What changed in `tools/look.mjs`, the shared screenshot instrument

Three things, all of them about not handing somebody a picture or a number that is quietly of the
wrong thing:

1. **`--at` now stands the car on the deck, not under it.** `__dev.go()` sets x and y and nothing
   else, so a teleport to a point with a bridge, overpass, skyway or expressway deck over it landed
   at GROUND level - underneath the thing you came to look at. The game's own rule
   (`roads.js deckFloor`) only finds a deck within three metres of where the car already is, because
   it is answering "what am I standing on" for a car that drove up a ramp; a teleport has no ramp, so
   the deck was never found. `look.mjs` now asks the other question - what is the highest drivable
   surface over this point - and stands the car on it. It **always prints which surface it chose**,
   so a picture is never silently of the wrong layer, and `--layer ground` gets the old behaviour for
   anyone who came to photograph what is underneath. The proof is a pair of shots at the identical
   coordinate on the identical build: `tools/.out/perfagent-deck-top.png` (on the expressway, city
   below) and `tools/.out/perfagent-deck-under.png` (in the grass between the piers). The second is
   what `--at` produced every time before this.
2. **The frame rate is three samples and a spread, not one number.** It used to print one figure, and
   that figure was 40 on one run and 54 on the next with nothing changed. It now takes three
   one-second counts, prints all of them, and when they disagree by more than 12% it says in words
   that the number is not quotable and points at `tools/perf.mjs`. It also prints `city.quality`,
   because a frame rate held up by drawing a smaller picture is not a frame rate anybody should
   quote.
3. **It reports the ground height and the local gradient.** Fifteen agents are working on elevation
   at once and every one of them is about to ask a screenshot "is this bit flat?" - which a still
   answers badly, since a gentle 2% grade and dead level look identical. The `where:` line now
   carries `groundM`, the car's `z`, and the gradient over 24 m each way as a percentage, in the same
   units as `GEOGRAPHY.md`'s gradient budget.

Unchanged and not to be undone: it waits for `window.SC` before clicking Play, verifies the teleport
actually took before photographing, clears police heat first, and counts real animation frames.

---

## Taking the "after" measurement

```
node tools/perf.mjs --repeats 4 --label "after terrain" --json perf/after-terrain.json
node tools/perf.mjs --compare perf/baseline-before-terrain.json perf/after-terrain.json
```

Read the comparison in this order:

1. **The cpu probe.** If it differs between the two runs, the two runs were taken on two different
   machines and nothing below it is a comparison. Re-take one of them.
2. **The tree hashes.** Identical means either nothing changed or the "after" run measured the
   "before" build. `--compare` says so.
3. **Generation and mesh times.** These are where terrain work lands and where it can actually be
   seen.
4. **Draw calls, triangles, quality, pixels.** A heavier world shows here before it shows anywhere else.
5. **p99 and worst frame.** The only frame figures with room to move.
6. **fps.** Last, and expect it to say nothing. If it *has* moved, something is badly wrong, because
   it was pinned to the refresh rate with headroom to spare before.

And if the comparison says "CANNOT TELL" on everything you care about, **that is a result**: write it
down as "I could not measure a difference", not as "it was free".

---

## Split screen, measured properly: what four players cost after the chunk churn was fixed

Trap 9 says a performance claim about this game must state the player count AND how far apart they
are. This section is what that looks like when the numbers are taken that way. Everything here is
seed 413 in a real Chrome at 1280x800, the flat chase camera, police off, noon, clear - and every
configuration was measured on **one copy of the tree with and without the patch, interleaved**, so
machine drift falls on both halves rather than on one. Load average is quoted with every row because
nothing on this Mac is quotable without it. The instrument is in the session scratchpad rather than in
`tools/` - it wraps `third.chunk` and `third.sync`, counts builds per chunk id, and samples the
distance to the nearest chunk the world has not finished building.

### The fix: the want test and the drop test must use the same reach

`sync()` wanted a `pass` chunk out to `R+65` and kept chunks only to `max(R,viewReach)+45`, so a pass
deck in the band between the two was built and thrown away inside the same call, once a frame, for
ever. `AUDIT.md`, "The 29.7 ms that were not four views building four views' worth of world".

| configuration | metric | before | after | load |
|---|---|---|---|---|
| 1 player | chunk-mesh ms a frame | 0.29 | 0.28 | 6-7 |
| 1 player | `city.quality` | 1.0 | 1.0 | 6-7 |
| 2 players 815 m apart, parked | chunk-mesh ms a frame | **5.68** | **0.90** | 6-7 |
| 2 players 815 m apart, parked | far-chunk builds in 8 s | 1,367 | 49 | 6-7 |
| 4 players, 4 districts, arriving | p50 frame | **24.1 ms** | **16.6 ms** | 11-12 |
| 4 players, 4 districts, arriving | chunk-mesh ms a frame | 9.6 | 1.15 | 11-12 |
| 2 players apart, driving 22 m/s | chunk-mesh ms a frame | 5.06-5.61 | 0.65-0.94 | 12-14 |
| 2 players apart, driving 22 m/s | worst chunk-build frame | 32.5 ms | 9.5-16.1 ms | 12-14 |
| **4 players apart, driving 60 m/s** | **p50 frame** | **69-85 ms** | **21-25 ms** | 8-12 |
| 4 players apart, driving 60 m/s | chunk-mesh ms a frame | 9.1-10.4 | 2.3-4.5 | 8-12 |

One player does not move in any row, which is what a split-screen fix should look like.

### The per-frame build budget: measured, and not shipped

Making `sync()`'s "three meshes or 2.5 ms" a budget per FRAME rather than per VIEW was built on top of
that fix, with the frame's first claim rotating between the views so none can be starved, and measured
the same way: six runs of each half, three places, paired place by place, four players driving at
60 m/s - the only configuration in which the budget ever binds at all.

| | per view (shipped) | per frame (not shipped) |
|---|---|---|
| frames where >1 view built a distant chunk | 15-23 | **0** |
| chunk-mesh ms a frame (median of 6 runs) | 5.5 | 3.4 |
| worst chunk-build frame | 13-18 ms | 7-8 ms |
| p50 frame | 18-100 ms, median 27 | 18-28 ms, median 24 |
| **`city.quality`, 4 players** | **0.6** | **0.6** |
| nearest unbuilt chunk AHEAD, median | 174 m | 167 m |
| **nearest unbuilt chunk AHEAD, 10th percentile** | **152 m** | **105 m** |
| chunks built inside the 84 m close zone, per 10 s run | 18 (median) | 49 (median) |

Read it in this order. **`quality` does not move**, and `quality` is the canary this file exists to
promote - the governor had been spending resolution long before the frame rate noticed, and it spends
exactly as much either way. The p50 ranges overlap, so by this file's own rule that is CANNOT TELL.
What is left on the buying side is a halved peak - a real thing, worth about one dropped frame when
the world arrives in a lump.

And the cost is not noise. The count that confirms the distances independently is the last row:
chunks that reached the 84 m close zone **still unbuilt** roughly tripled, which is the frontier
falling back far enough that the world is finishing its build inside the zone meant to be already
done.

**Whether the player SEES that depends on the camera, and the table above is the camera that sees
least.** The flat split-screen driving view draws about 45 m of ground - `reachV` measures 70-80 m,
which is its corners plus six tenths of a chunk - so neither a 152 m frontier nor a 105 m one is in
shot there. The views that do see that far are the chase camera (`reach` 238, `reachV` 264) and the
on-foot over-the-shoulder view (`reach` 190, `reachV` 240), where the world is drawn out to the fog
plane at `FOG_FAR`=**165 m** and anything unbuilt inside it shows as flat relief with no buildings on
it. Measured there, four players, 60 m/s, two runs each, paired by place:

| nearest unbuilt chunk AHEAD, on-foot view (R=190) | per view | per frame |
|---|---|---|
| median | 186, 184, 180, 184 m | **106, 100, 108, 95 m** |
| chunks built inside the 84 m close zone, per run | 100-286 | 182-332 |
| chunks built beyond 84 m, per run | 76-169 | 11-25 |

Per view the world finishes building at ~184 m, just past the fog plane - out of sight, which is
where it belongs. Per frame it finishes at ~102 m, **63 m inside the fog plane**, and almost all the
building has been pushed into the close zone. Robert has already ruled that out in another file's
words - *"i never wanna see cars spawning out of thin air right in front of me, that takes away from
the realism"* - and `tools/popin.mjs` exists to hold the spawner to that line.

**One caveat on those four runs, stated rather than buried:** four players at 60 m/s in a 240 m view
renders at about three frames a second on this Mac, so the absolute metres are a stress case, not a
figure to quote about ordinary play. Both halves ran in that same configuration, paired place by
place, and all four runs moved the same way; it is the direction that is being read, not the value.

**So: a lower peak that `quality` cannot see, paid for in draw distance that two of the three cameras
can. Not shipped.**

The general lesson is trap 11.

**11. A deferral is not a saving, and the figure that justifies a trade may be mostly somebody else's
bug.** The per-frame budget was proposed against "29.7 ms a frame of chunk-mesh building", and about
nine tenths of that number was a build-and-drop oscillation in the same function. With that gone
there was nothing for the budget to buy: capping work per frame does not remove the work, it moves it
later, so the only thing it can reduce is the peak - and peaks were no longer what was wrong. **Fix
everything else inside a number before you spend anything to improve it.**


---

## 15.6% of every box this world draws can never be seen

Measured 30 December, with `tools/buried.mjs` (written by the rock-formation agent) weighted by how
many of each model the world actually places, over 961 chunks of seed 413:

| | |
|---|---|
| boxes drawn by placed models | 253,157 |
| of those, sealed inside another box and never visible from any angle | **39,537 (15.6%)** |

It is concentrated, which is the good news. Three models are 28,000 of the 39,500:

| waste | model | |
|---|---|---|
| 12,930 | oak | 15 buried boxes x 862 placed |
| 8,520 | pine | 10 x 852 |
| 6,505 | shrub | 5 x 1,301 |
| 1,988 | boulder | 7 x 284 |
| 920 | hay | 8 x 115 |

**These boxes are not junk - they are the renovation.** The oak's fifteen are its boughs, its
under-skirt clumps and its acorn clusters: the detail Robert asked for, drawn correctly, and
swallowed by the canopy tiers above them. So the fix is to MOVE them until they can be seen, not to
delete them, and that is per-model geometry work with a judgement in it rather than a sweep.

Two things make this the best performance lead in the file. It is deterministic, so it can be
measured on a loaded machine, which almost nothing else here can. And it is pure waste: every one of
those boxes costs a phone its triangles and its fill and returns nothing at all, at any distance,
from any angle.

**121 of 284 models have at least one.** The detector is `node tools/buried.mjs` (a TOOL, not a
check - it would redden the suite on work that predates it by months), and `--all` lists every box
with its colour and position.

### The trees are done, and the paragraph above was wrong about how

Measured 30 December, `city/models-trees.js` and `city/models-trees2.js`, every model `buried.mjs`
names in either file. The eleven of them drew **62 invisible boxes** between them; they now draw
**4**, and the world draws **9,530 fewer boxes a sweep**:

| | before | after |
|---|---|---|
| boxes the world places (`tools/boxbudget.mjs`, 961 chunks) | 520,643 | **511,113** |
| of those, sealed and never visible | 45,085 (8.66%) | **19,172 (3.75%)** |
| oak | 38 boxes, 15 buried | 33 boxes, 1 |
| pine (fir) | 34 boxes, 10 buried | 30 boxes, 0 |
| canopy / snowpine / splitTrunk / cypressHill / fallenlog / willowrow | 8, 7, 6, 5, 4, 2 buried | **0 each** |

**"So the fix is to MOVE them, not to delete" was half right and it is the expensive half.** Moving
a box keeps its cost: it buys a detail you can see, which is worth paying for, but only if you can
actually see it afterwards. Of the 62, **22 were deleted** - four oak branchlets inside a canopy two
tiers deep, four pine cones 28 cm across inside a metre of needles, five upper trunk segments inside
the foliage that starts below them, a downpipe shoe inside the base plate it stands on. Nothing a
photograph can find was lost, and only those 22 took the box count down, which is the point. The
other 30 or so moved, and every one of those bought something: the forecourt canopy's white stripe,
which its own palette note calls out as what a driver reads, had been drawn **inside** the red
fascia at every gas station in the game.

**Two general faults came out of it, and both are worth looking for in any model:**

1. **A ring round an axis-aligned model is a SQUARE, not a circle.** A part placed at radius r on a
   circle sits only `r*cos45 = 0.71r` from the rim it has to stand proud of, so the ones the hash
   turns onto the axes poke out and the ones it turns onto the diagonals are swallowed - same model,
   same box count, half of them visible depending on which way the ring happened to be turned. It
   buried a third of the pine's sprigs, two of the fallen log's four mushrooms and two of the fungus
   stump's five gills. `rim()` in `city/models-trees.js` is the fix: keep the bearing the hash chose,
   put the part on the square rim at it. It also makes the footprint constant across hashes, which is
   what `tools/roofcut.mjs` measures.
2. **A part written to fill a gap, in a model whose tiers overlap, is a part filling nothing.** The
   oak's "three sprays filling between the tiers" and the pine's "four sprigs filling the gaps
   between the skirts" were written against canopies whose tiers overlap by more than half their
   depth. There are no gaps. Check the arithmetic of the thing you are filling before you fill it.

**And a trap: moving a box out can detach it.** `tools/connected.mjs` caught a fungus stump in two
pieces the moment its gills moved from the stump's side to under the shelf they belong to - what had
been holding a toadstool on was the very root buttress it was buried in. Run `connected.mjs` after
any of this work, not only `buried.mjs`.

**What is left in the trees, and why.** Four boxes, all of them partly visible rather than sealed:
the oak's upper trunk (71% of builds - but on a stunted alpine oak it is the only thing joining the
canopy to the base, and a trunk is in the middle by definition), the oak's burl at the fork (32%),
one birch scar swallowed by the neighbouring trunk's crown in a stand (11%), one toadstool stem
inside a root buttress (13%), and the palm's second crown course (14%). Each is one box and each
reads on most of the trees that draw it.

`node tools/buriedtrees.mjs` is the instrument this was done with - `buried.mjs` keeps ONE example
per type, and `pine` has three completely different bodies, so it was measuring whichever of the
three the sweep met first. This builds every variant the world places, counts how many of each there
are so the waste can be weighted, and `--lines` says which source line drew each buried box and in
what share of builds. That last number is the one the decision turns on: 100% means delete it, less
than that means its placement is wrong rather than its existence.

---

## This Mac can be made to measure after all: slow the renderer down

Everything above is true and the headline is still the most important sentence in this file: at one
player, 1280x800, the frame rate here is pinned to the vertical refresh and detects nothing. But that
is a statement about HEADROOM, not about the instrument. There is simply more machine than there is
game. Measured 30 December with `tools/hotspots.mjs`, which reads the two halves of a frame the game
has always kept and nothing outside `main.js` could ever see (`window.SC.perf()`):

| place | `city.quality` | frame p50 | simulation p50/p95 | drawing p50/p95 | draw calls | triangles |
|---|---|---|---|---|---|---|
| The Heights | 1.0 | 16.7 ms | 1.1 / 2.3 | 1.6 / 4.3 | 63 | 113k |
| Downtown | 1.0 | 16.6 ms | 1.2 / 2.1 | 2.4 / 3.3 | 80 | 192k |
| the signalled junction | 1.0 | 16.6 ms | 1.2 / 1.6 | 2.7 / 5.1 | 62 | 143k |
| Pine forest | 1.0 | 16.8 ms | 1.1 / 1.8 | 1.8 / 3.9 | 44 | 134k |

**Three to four milliseconds of a sixteen-millisecond frame, and the governor at 1.0 in all eight
places swept.** One player on this Mac is not struggling and cannot be made to struggle by anything
short of breaking the game. So the honest reading of a flat 59.9 fps was never "the game is fine" - it
was "ask a different machine".

**So take the headroom away.** `--throttle N` on `tools/hotspots.mjs` and `tools/profile.mjs` sets
CDP's `Emulation.setCPUThrottlingRate`, which slows the renderer's CPU by N times and nothing else. At
6x, on a quiet machine, the same point reads:

| | unthrottled | slowed 6x |
|---|---|---|
| frame p50 | 16.7 ms | **25.6 ms** |
| frame p95 / p99 / worst | 19.6 / 21.6 / 24.5 | **91.8 / 128.6 / 139.3** |
| simulation p50 / p95 | 1.1 / 2.3 | **9.8 / 31.7** |
| drawing p50 / p95 | 1.6 / 4.3 | **11.4 / 42.9** |
| `city.quality` | 1.0 | **0.6-0.7, at and near its floor** |

The frame rate comes off the ceiling and starts reporting; the canary this file exists to promote
starts moving. That is Robert's phone, near enough to be worth measuring on - and it is the only
configuration on this Mac in which a one-player change can be seen at all.

**Two rules come with it.** A throttled number is NOT a number about this Mac and must never be quoted
as one; say the rate beside it every time. And the throttle multiplies whatever the machine is already
doing: the same sweep taken at load 26 gave frame p50 of 137-440 ms, which is 6x on top of 26 agents
and is not a measurement of anything. Take throttled numbers at load 15 or under, and say the load.

### The profiler this repository never had

`tools/profile.mjs` takes a sampling CPU profile of a real frame loop and aggregates it by function
and by file. Every optimisation in this project before it was found by reading code and guessing, and
trap 11 records what that cost. **Read it as shares, not milliseconds**: a share of samples is a ratio,
so the machine's share divides out of it, which is why this works at all on a Mac running sixteen
agents.

Unthrottled, one player, two places, 8 s each - and the first line is the finding:

| | The Heights | Downtown |
|---|---|---|
| **(idle)** | **55.9%** | **68.0%** |
| `logical` (alignment.js) | 3.1% | 3.3% |
| `step` (game.js) | 2.2% | 1.4% |
| `sync` (third.js) | 1.3% | 1.2% |
| `draw` (streets.js) | 0.8% | 1.0% |

The main thread is idle for more than half of every frame. Slowed 6x the idle disappears and the
ranking is of a machine that is actually struggling:

| | share of all CPU |
|---|---|
| `(program)` (V8's own) | 17.6% |
| **`logical` alignment.js** | **10.1% - 16.2% depending on the district** |
| `step` game.js | 8.7% |
| `frame` main.js | 4.2% |
| `ground` terrain.js | 2.5% |
| `sync` third.js | 2.4% |

**`logical` is the most expensive function in this game**, by more than twice the next one, in every
profile taken at every place at every throttle. It is first by a margin no amount of noise accounts
for.

### What `logical` was doing, counted rather than guessed

Instrumented in a running game, throttle held, two districts, 5 s each:

| | The Heights | Downtown |
|---|---|---|
| calls a second | 64,518 | 92,473 |
| solver steps per call | 6.62 | 8.57 |
| `shift()` calls a second | 2.1 million | 4.0 million |
| hits in the `back` lattice memo | **0** | **0** |
| **calls repeating a position already solved, bit for bit** | **39.9%** | **40.3%** |

The `back` memo added for `terrain.js` never fires for these callers at all - they are traffic, not
ground mesh. And four calls in ten ask for a position the function has already solved exactly, because
`traffic.js` alone asks about the same car from thirteen places in one step and `nav.js`,
`motorists.js`, `errands.js`, `gardens.js` and `civic.js` ask again about the same bodies.

### The fix, and the version of it that was slower

A direct-mapped table of 16,384 slots in five flat `Float64Array`s: the hash picks a slot, the slot
carries the exact seed and position it was solved for, compared bit for bit before the answer is used.
Paired runs, interleaved, 14 s each, both trees at 110-113% of one core:

| `logical`, share of all CPU | before | after |
|---|---|---|
| five runs | 15.8, 16.2, 16.7, 15.4, 18.2% | 12.1, 11.2, 12.7, 12.4, 12.4% |
| range | **15.4 - 18.2%** | **12.4 - 12.7%** |

The ranges do not overlap, which is this file's own criterion for a real difference, and the gap
between their nearest ends is **2.7 points - at least 17%, and about 22% at the medians, off the most
expensive function in the game, or roughly 3.5% of the whole CPU budget.** The spread also collapses,
from 2,386-2,869 ms to 1,912-1,981 ms, and a narrower spread is fewer long frames.

**THE FIRST VERSION WAS A `Map` AND IT WAS SLOWER IN ALL FOUR PAIRED RUNS, and that is the useful half
of this section.** A `Map` entry is a RETAINED allocation: fifty thousand four-element arrays a second,
promoted out of the nursery, costs the collector more than the two-element arrays the solve used to
throw away, which scavenging collects for almost nothing. The memo was never the win. **Making the memo
allocate nothing was the win.** Before adding a cache to a function called 90,000 times a second, ask
what it will ALLOCATE, not what it will save.

**And the world is identical.** 103,902 samples of the street warp, its inverse and the height field
across three seeds, compared bit for bit against a clean worktree at `366c64f`: not one differs. A
replay of 172,086 real `logical` calls captured out of a running game gives the same checksum to six
decimals on all four variants tried. Two screenshots at the same coordinate are the same picture.

### What could NOT be measured, and is therefore not shipped

Removing the two-element array `shift()` allocates on every one of its two to four million calls a
second is obviously an optimisation. Over six interleaved passes of a 172,086-call replay it measured
96, 186, 81, 153, 185, 254 ms against the original's 112, 116, 98, 253, 374, 193 - ranges that overlap
almost completely. **CANNOT TELL**, at load 26 with the cpu probe itself swinging 3.3 to 12.3 ms. It is
in the shipped change only because it is on the path `logical` was measured on and comes with it; on
its own evidence it buys nothing this machine can see. A 100 ms benchmark cannot resolve 10% on a Mac
that jitters on a 100 ms scale - use the in-game profile share instead, which is a ratio and survives.

---

## The world's drawing budget, in boxes - and the worst place in it

`tools/boxbudget.mjs` is a CHECK, not a tool. It counts in boxes because **anything pinned to a frame
rate would pass today and pass after a regression**, which is worse than no check: this file's whole
first half is the record of a world getting several times dearer while fps read 59.9 throughout. A box
count is a property of the world, identical on a loaded machine, a quiet one, and Robert's phone.

Measured 30 December, seed 413, 961 chunks, 196 model types placed:

| | |
|---|---|
| boxes placed | 520,643 |
| sealed inside another box, never visible from any angle | 45,085 (**8.66%**) |
| **the heaviest chunk in the world** | **1,534 boxes, chunk (-8,8), Old town** |
| the hollowest model actually placed | oak, 16 buried boxes |

**The buried-box finding still holds and is now larger in absolute terms**, though smaller as a share:
PERFORMANCE.md recorded 39,537 of 253,157 (15.6%) on 30 December; the same sweep now reads 44,620 of
520,643 (8.57% at `buried.mjs`'s finer sampling). The world has roughly doubled the boxes it draws
since that measurement and the waste grew more slowly than the detail did. It remains concentrated:

| waste | model | |
|---|---|---|
| 15,344 | oak | 16 buried x 959 placed |
| 12,080 | pine | 8 x 1,510 |
| 5,796 | shrub | 7 x 828 |
| 2,807 | boulder | 7 x 401 |
| 1,808 | hay | 8 x 226 |

**Three models are 33,220 of the 44,620 - three quarters of it.** And it falls on the districts Robert
has spent this session adding to: Copper Gorge 19.7% of its boxes invisible, Cedar Pass 18.7%,
Orchards 16.2%, Mountain 14.4%, Pine forest 12.5%, against Sunset Strip's 2.5% and Civic Square's 0%.

### The heaviest places, which are not where the frame rate said

| district | chunks | mean boxes | worst chunk | buried |
|---|---|---|---|---|
| Bluewater Bay | 56 | **957** | 1,056 at (9,-11) | 5.4% |
| Civic Square | 1 | 845 | 845 at (-4,1) | 0% |
| **Old town** | 119 | 793 | **1,534 at (-8,8)** | 8.5% |
| Freight yards | 29 | 769 | 1,339 at (11,-9) | 8.6% |
| Downtown | 59 | 760 | 1,229 at (-12,-5) | 8.7% |
| Pine forest | 135 | 390 | 1,092 at (-15,5) | 12.5% |

**Bluewater Bay is the densest district on average and Old town holds the single worst chunk.** Neither
is Downtown, which is where everybody measures.

### What the check holds, and the subset that nearly got the limit wrong

1. **No chunk over 1,700 boxes** (worst today 1,534).
2. **No more than 9.2% of all placed boxes invisible** (8.66% today). A RATIO deliberately, so detail
   that CAN be seen never reddens it and detail that cannot always does - proven by the mutation below,
   which added twenty visible boxes to the shrub and drove the share DOWN, from 8.66% to 8.39%.
3. **No single model burying more than 24 boxes** (oak, 16, is the worst placed). `volcano` buries 46
   and is placed nowhere in seed 413; if it ever is, this reddens, and that is correct.

**Limit 2 is only asserted over the whole world, and finding that out cost a wrong limit.** A
225-chunk pass (`SWEEP=7`) reads 9.31% on the identical build - not because anything is worse, but
because the inner chunks are a different mix of districts and the nature districts are the hollow ones.
**A subset is a different population, not a cheaper look at the same one.** A reduced sweep now reports
the share and does not judge it; limits 1 and 3 are maxima, and a subset can only find a smaller one.

**Mutation tested**, which is the rule for anything that reports a fault:

| mutation | what the check said |
|---|---|
| an oak's trunk drawn six times too fat, swallowing its own boughs | 8.66% -> **11.05%**, red by name; oak 16 -> 29 buried |
| twenty extra visible boxes on the shrub (the worst chunk holds fifteen) | heaviest chunk 1,534 -> **1,834**, red by name - and the buried share FELL to 8.39% |
| both reverted | green, 520,643 boxes, 8.66%, no limit passed |

It runs in sixteen seconds over the whole world, so it is cheap enough to be a check rather than a tool.

---

## Twelve frames a second on a phone: where they actually go

Robert, 30 December: *"make sure the game can run on a smooth 60fps cause rn im expeirnceing like
12 fps."* Everything above this line was measured at one player on this Mac and says, correctly, that
the frame rate here detects nothing. This section is the first measurement taken at something shaped
like his phone, and the first one in which the twelve frames a second are reproducible.

| | |
|---|---|
| The instrument | `tools/phonecost.mjs` (a TOOL) - phone viewport, phone pixel ratio, touch emulation, CPU throttle |
| The check that holds it | `tools/drawbudget.mjs` (a CHECK) - bytes a render, chunk meshes a view, and the hand-written instance matrix |
| Conditions for every number below | seed 413, one player, view 0 (the view the game starts in), 844x390 at device pixel ratio 2, touch emulation on, `Emulation.setCPUThrottlingRate` 6, load average 9-16, parked and pinned |

**A throttled number is not a number about this Mac.** Say the rate and the load every time.

### The configuration, and why it is believable

`tools/hotspots.mjs --mobile --throttle 6` at Downtown reads **frame p50 103 ms - 9.7 fps** with
`city.quality` at 0.6-0.7. That is Robert's twelve, reproduced, on this machine, at one player. The
same point unthrottled at the same phone viewport reads 16.6 ms at quality 1.0 with 1.1 ms of
simulation and 2.3 ms of drawing, which is this file's headline all over again: there is more machine
here than there is game, and the throttle is what takes the headroom away.

Three things the harness had to learn the hard way, each of which produced a wrong number first:

1. **Set the phone viewport BEFORE the page loads.** `city/third.js` decides whether to ask for
   multisampling when the renderer is constructed, which is during page load. An override applied
   after the game is up measures a DESKTOP renderer in a phone-shaped window.
2. **A phone holds its own throttle down.** `autoGas` in `city/main.js` is on for every touch device,
   so a "parked" sample still carried the car 43 m in eight seconds. Five paired runs of the same
   coordinate reported zone Downtown, Sunset Strip and Bluewater Bay, with street-life box counts from
   1,056 to 2,754. That is not a before and an after, it is two different places (trap 3, and
   MACHINE.md's "worthless if the world moved between the halves"). The tool now puts the car back
   each frame; the traffic, the clock, the streaming and the camera are untouched.
3. **`window.SC.perf()`'s sim and draw rings are not cleared when the throttle goes on.** They hold
   300 samples, so a ten-second run at twelve frames a second is still mostly unthrottled frames.
   Read the frame deltas the tool takes itself, not those, unless the run is long enough to replace
   all 300.

### The finding nobody had looked for: the game renders nearly twice per frame it shows

`city/main.js` has, beside `requestAnimationFrame`, a `setInterval(..., 16)` that calls `frame()`
again whenever the last frame took 29 ms or more. At 60 fps it never fires. On anything slower it
fires constantly, and `frame()` draws the whole world. Counted by wrapping `WebGLRenderer.render` and
`game.step` in a running game, one player, phone viewport:

| | renders per animation frame | steps a second |
|---|---|---|
| unthrottled, 60 fps | **1.00** | 120 |
| CPU slowed 6x (8.7 fps) | **1.74** | 120 |
| CPU slowed 10x (2.2 fps) | **1.50** | 94 |

**The simulation is not duplicated** - `g.step` runs off an accumulator, so its total per second is
fixed - but everything in the drawing half is: `third.drive`, `sync`, the street-life sweep, the
chunk-mesh budget, the sky state, the navigation update, the HUD. At twelve frames a second that is
about 16 ms of drawing done per extra call, roughly eleven extra calls a second: **of the order of a
sixth of the wall clock spent drawing frames that are never shown.** The browser presents one frame
per refresh; the rest is thrown away.

It is in `city/main.js` and was not this agent's file to change. The measurement is here so that
whoever owns it can.

### Where the rest of it goes: a CPU profile at the phone viewport

`Profiler` at 200 us, 12-16 s, Downtown, CPU slowed 6x, read as INCLUSIVE shares (a share is a ratio,
so the machine's share divides out - see "Measuring anything at all on a machine running sixteen
agents"). `(idle)` is 0.7%, so the main thread really is saturated, which is the whole point of the
throttle.

| | share of all CPU | whose file |
|---|---|---|
| `frame` main.js | 84.7% | main.js |
| **`step` game.js** | **46.1%** | game.js, physics.js, traffic.js, alignment.js, terrain.js, world.js |
| **`drive` third.js** | **24-30%** | third.js |
| &nbsp;&nbsp;`sync` third.js | 17.6-20.7% | third.js |
| &nbsp;&nbsp;&nbsp;&nbsp;`chunk` third.js | **7.5%** | third.js |
| &nbsp;&nbsp;&nbsp;&nbsp;`draw` streets.js | 5.9-10.5% | streets.js |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;`eventArt` happenings.js | 25% of streets.draw | happenings.js |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;`sidewalks` + `crowds` curb.js | 26% of streets.draw | curb.js |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;`person` streets.js | 12% of streets.draw | streets.js |
| &nbsp;&nbsp;`render` three.min.js | 4.4-6.5% | three.js |
| `logical` alignment.js | 13.2%, nine tenths of it under `step` | alignment.js |

**The simulation is the bigger half of a phone frame and it is not in the drawing files.** `logical`
is still the single most expensive function even after being cut by 17%, and three quarters of what it
is asked is asked by `step`, not by anything that draws.

### What is not the problem

Worth writing down, because all three were on the suspect list and all three were checked:

* **Shader and material count.** 12 programs in the whole scene. A phone GPU hates state changes and
  there are barely any to hate.
* **Draw calls.** 62-88 at Downtown. The world is merged per chunk into one buffer geometry with
  vertex colours and street life is one `InstancedMesh`, so the box count never becomes a call count.
* **Unaccounted GPU time.** The frame was 103 ms while the game's own two halves came to 44, which
  looked like 59 ms of GPU wait. It is not: `perf()`'s halves are PER `frame()` CALL and there are
  1.74 of those per animation frame. 1.74 x 44 is 77 ms, and the navigation update, `controls()`,
  `net.tick` and the HUD are in neither half. The frame is CPU bound and accounted for.

### The one thing this Mac cannot measure, stated rather than guessed

`Emulation.setCPUThrottlingRate` slows the renderer's main thread. **It does not slow the GPU.** No
configuration reachable from this machine is fill-rate bound, so nothing here can measure what a
mobile GPU pays for the fragment shader `city/third.js` compiles - and that shader is a long one, with
two `discard`s in it (the cutaway and the occluder dither) that stop tile hardware from rejecting
hidden pixels early, several `sin` and `exp` per fragment unconditionally, and up to ten slab
intersections wherever a headlight falls. A phone at quality 1.0 draws about 843,000 pixels of it.
Anything said about that from here is reasoning, not measurement, and should be said as such.

### What was changed, and what it bought, measured the same way twice

Four changes, all of them in the drawing files, none of them a trade:

1. **`city/streets.js` `box()` writes the instance matrix and colour itself.** It used to pose an
   `Object3D` - `position.set`, `scale.set`, `rotation.y`, `updateMatrix` - which is four trigonometric
   calls for the Euler-to-quaternion conversion and a full compose, for a box that can only turn about
   one axis; and `Color.set(value).convertSRGBToLinear()`, which is a string parse for the ones that
   are strings and three `Math.pow` for all of them. 3,300-3,800 boxes a sweep, 40,000 a second in a
   phone frame. Interleaved in one page, 62,400 boxes a run, nine runs each: **4.2-8.0 ms before,
   1.2-1.5 ms after - 71 ns a box down to 21 ns**, ranges disjoint. The sixteen floats are BIT FOR BIT
   what three.js produced (the half-angle form is kept for exactly that reason), so the picture cannot
   have changed; `tools/drawbudget.mjs` asserts it over 4,000 real boxes every run.
2. **Only the slots in use are uploaded.** three.js sends a buffer attribute whole unless
   `updateRange` names a part, and resets the range after every upload - so the street batch sent all
   5,200 matrices and colours, and the far-lot batch all 6,400, every single render.
3. **`city/third.js` `sync()` builds chunk meshes to the view's own reach, not to a flat 150 m.** The
   view the game starts in sees 43 m of ground; a flat floor built, kept, traversed and drew four
   times that. The floor is now `min(150, reach + 34)` - a chunk's half-diagonal, because `d` is
   measured to a chunk's centre - so nothing that was ever on screen stops being drawn, and every
   other caller of `sync()` (150, 190, 238, 264) is untouched.
4. **No multisampling on a phone.** `antialias:true` gets four samples a pixel (measured: `SAMPLES`
   = 4); a phone at quality 1.0 draws ~843,000 pixels of a long fragment shader. Off where the device
   pixel ratio is 2.5 or more, or the pointer is coarse and cannot hover. `?aa=1` / `?aa=0` overrides
   it on any device. `stencil` is no longer asked for; nothing draws one.

**The deterministic half, from `tools/drawbudget.mjs` at Downtown, view 0, standing still** - these
read the same on a loaded Mac, a quiet one and a phone:

| | before (`db71e93`) | after |
|---|---|---|
| bytes handed to the GPU per render | **525.6 KB** | **383.3 KB** |
| &nbsp;&nbsp;of which the street batch | 385.9 KB | 243.3 KB |
| chunk meshes the driving view keeps | **36-39** | **21-23** |
| street-life boxes in the batch | 3,727-3,806 | 3,154-3,444 |
| draw calls / triangles | 78 / 179,812 | 78 / 175,348 |
| instance writes differing from three.js | 0 of 4,000 | 0 of 4,000 |

**The frame, paired and interleaved.** Six pairs, alternating between one worktree at `db71e93` and
one with the change, one browser at a time, same place, car pinned, 8 s each, phone viewport, CPU
slowed 6x, load average 5.7-25.1 and printed with every row:

| pair | before p50 | after p50 | ratio | load before / after |
|---|---|---|---|---|
| 1 | 71.7 ms (13.9 fps) | 28.1 ms (35.6 fps) | 2.55x | 7.7 / 5.7 |
| 2 | 72.9 ms (13.7 fps) | 34.0 ms (29.4 fps) | 2.14x | 10.6 / 25.1 |
| 3 | 54.1 ms (18.5 fps) | 24.1 ms (41.5 fps) | 2.24x | 20.3 / 9.7 |
| 4 | 95.7 ms (10.4 fps) | 48.3 ms (20.7 fps) | 1.98x | 11.0 / 7.2 |
| 5 | 109.7 ms (9.1 fps) | 84.7 ms (11.8 fps) | 1.30x | 8.8 / 7.6 |
| 6 | 106.0 ms (9.4 fps) | 25.7 ms (38.9 fps) | 4.12x | 8.9 / 7.9 |
| **median** | **84.3 ms (12.05 fps)** | **31.1 ms (32.5 fps)** | **2.19x paired** | |

**Read the pairs, not the ranges.** The raw ranges overlap, because one "after" run came in at 84.7 ms
on a machine that was not obviously busier - so by this file's own rule the ranges alone say CANNOT
TELL. The PAIRED comparison does not: all six pairs moved the same way and the smallest of them is
1.30x. Six of six in one direction is one chance in sixty-four.

And **`city.quality` did not buy it.** It read 0.6-0.9 before and 0.6-1.0 after, at the same 302,940
drawn pixels - so the faster frame is not a smaller picture, which is the one way a frame-rate figure
in this project has lied before.

### How far from 60 it still is

**A median of 12.05 frames a second became a median of 32.5, under conditions that reproduce what
Robert reported.** That is a little over half way, and the remaining distance is mostly not in the
drawing files: at the phone viewport `step` in `game.js` is 46% of all CPU against `drive`'s 24-30%,
and `city/main.js`'s extra `frame()` call is still throwing away of the order of a sixth of the wall
clock on frames nobody sees. Neither was this agent's file. The next two places to look, with the
measurements that say so, are those.

### Which of the four changes did it: NOT SEPARABLE, and that is the honest answer

The 2.19x is paired, interleaved and six of six. **Attributing it to one of the four changes failed,
twice, and by this file's own rule both attempts say CANNOT TELL.**

| isolation, same harness, interleaved pairs in one tree | result |
|---|---|
| multisampling forced on against forced off, 4 pairs | 31.4/27.5, 62.5/26.0, 70.0/55.6, 48.5/66.4 - three pairs favour off, **one reverses** |
| `sync()`'s floor flat at 150 m against `min(150, reach+34)`, 3 pairs | 53.4/57.1, 26.6/27.1, 71.9/41.5 - **two of three favour the FLAT floor** |

The GPU here is real hardware - `ANGLE Metal Renderer: Apple M4`, not SwiftShader - and
`setCPUThrottlingRate` does not touch it, so four samples across 303,000 pixels costs this machine
almost nothing and the multisampling split was never going to resolve on it. The chunk-mesh radius is
justified by a count that does not move with the machine (36-39 meshes down to 21-23, and the same
again in kept geometry, scene-graph objects and chunk builds a metre travelled) rather than by a
frame time this Mac can see.

**So: the four together are worth 2.19x at a phone viewport under a 6x CPU throttle, and nothing here
can say which one.** Anyone picking this up should keep all four, and should not quote any of them
individually.

---

## The other half of the phone frame: the simulation

The section above is the DRAWING half, and it halved a phone frame - 84.3 ms (12.05 fps) to 31.1 ms
(32.5 fps). It ends by naming where the rest of it is: *"at the phone viewport `step` in `game.js` is
46% of all CPU against `drive`'s 24-30%"*. This section is that half, measured 30 December at the same
phone viewport under the same 6x CPU throttle, branched from `348c4fd`.

**The short version: the simulation's cost is not in one place, it is in one QUESTION asked six times
per body per step, and three quarters of the saving available in it is in files this agent did not
own.** What was changed is worth about 4% of all CPU - real, measured twice, 12 of 12 interleaved
passes - and the whole-frame number says CANNOT TELL, which on this machine at that effect size is
the correct answer and is the most useful thing in this section.

| | |
|---|---|
| Where a frame's CPU goes, inside `step` | `tools/simcost.mjs` (a TOOL) - phone viewport, throttle, INCLUSIVE call tree, `--callers` |
| How many questions the simulation asks | `tools/simbudget.mjs` (a CHECK) - `ground`, `logical` and `lattice` calls per body-step, with ceilings |
| Paired before/after at a phone viewport | `tools/simpairs.mjs` (a TOOL) - two worktrees, two ports, one browser, alternating |

### Where the simulation's time actually goes

`tools/simcost.mjs`, 14 s, seed 413, one player parked at 648,408 (Old town), 48-61 cars, CPU slowed
6x, load 4.4, `(idle)` 0.1% so the main thread is genuinely saturated. Read as INCLUSIVE shares - a
caller carries its callees, so the rows do not add up to 100%.

| | share of all CPU |
|---|---|
| `frame` main.js | 83.5% |
| **`step` game.js** | **42.9%** (9.0% of it in its own body) |
| `drive` third.js | 31.6% - done, the section above |
| **`ground` terrain.js** | **13.8%** |
| `logical` alignment.js | 13.5%, 12.4% of it self |

Inside `step`: `terrain` 10.6% (of which `axlePoseTo` 7.7%), `traffic.step` 5.4% (`decide` 4.6%),
`surface` 2.9%, `move` 2.3%, `ringStep` 2.1%, `near` 2.0%, `sceneCollision` 1.6%.

**And then `--callers`, which is the finding.** `ground()` is the single most expensive thing in the
game and this says who asks for it:

| share of all CPU | asks `ground()` from |
|---|---|
| **5.9%** | `axlePoseTo` physics.js - the four wheel samples, per body, per step |
| 2.2% | `groundUnder` game.js - the body's own ground, per body, per step |
| **2.0%** | **`person` streets.js** - the street-life sweep (NOT the simulation) |
| 1.0% + 0.9% + 0.4% | **`gnd`, `put`, `shadowsOf`/`blocked`/`waterOf`/`at` third.js** (NOT the simulation) |
| 0.3% | `terrain` game.js |
| 0.3% | `roadGrade` motorists.js |

Counted rather than profiled, with V8 precise coverage (`tools/simbudget.mjs --verbose`), 1,201 steps
over ten seconds, 48.8 bodies a step: **`ground()` 681 calls a step, `logical()` 856, `lattice()`
4,963, `shiftTo()` 4,282.** That is 82,000 calls to `ground` and 596,000 to `lattice` every second.

### What was changed, and what it bought

All six are bit-for-bit identical: 139,200 values of `height`, `ground`, the street warp, its inverse
and the axle pose, across six seeds, compared against a clean worktree at `348c4fd` - not one differs.

1. **`game.js groundUnder`: the reading at the top of a body's step is the one `terrain()` already
   took.** `terrain()` ends every step by writing down the ground and the point it read it at, and
   after that almost nothing moves a body again. Measured over 720 real steps and 33,555 body-steps,
   **86.9% of bodies arrive at the top of the next step at exactly the position their last reading was
   taken at.** `ground` is pure - that is what `tools/determinism.mjs` asserts - so when the seed and
   both coordinates compare equal the remembered answer IS the answer.
2. **`alignment.js shiftTo` reads `lattice`'s one-entry memo at the call site instead of calling
   `lattice` to read it.** A solve's five or six iterations all land in one 48 m chunk, so five in six
   calls were a function frame built to compare three numbers and return. `lattice` builds 13x13 grids
   and populates the inverse map, so it is far too big for V8 to inline. **4,963 calls a step became
   677** - 520,000 fewer calls a second.
3. **`alignment.js data()` keeps the last seed in a scalar** in front of a `Map` lookup made 109,000
   times a second. Cleared by the eviction it could otherwise outlive, because `back`'s warmth decides
   whether a lattice point gets the exact pre-image or the iterated one - see the note in the file.
4. **`physics.js axlePoseTo` writes a shared `POSE`** instead of building a five-field object per body
   per step, and `game.js` builds its ground callback once per world instead of once per body per
   step. `axlePose` still returns an object, because `ridefeel`, `notflat`, `stuntcam` and `rail` read
   one.
5. **The phone's "who would ring you" state machine is polled eight times a second, not 120.** Normally
   that is four cheap predicates - but while the phone IS ringing, `phone.js ringStep` re-quotes the
   caller every step, and Hale the tow truck's quote runs `kerb()`, a search of up to fifteen rings of
   thirty-two points for a road to drop you on, every point a `surface` call and so a `logical` solve.
   **2.1% of all CPU, and it falls hardest on a player who is already stuck - which is when Hale
   rings.** `surface` went from 145 calls a step to 70. The cost: a call can start, or stop being
   offered, up to an eighth of a second later.
6. **The car-to-car sweep rejects a pair on a constant before working out the exact reach.** 1,100 to
   1,800 pairs a step, 1.6% of all CPU measured by V8 position ticks. Same pairs, same order - the
   bound is a strict over-estimate of `reach` and the exact test is still made.

**Measured interleaved, in node, where the noise is a tenth of the browser's** - 80,000 real
`logical()` calls a pass and 75,000 `ground()` calls a pass, shaped like a car's four wheel samples
advancing 12.5 cm a step, 12 alternating passes, checksums identical:

| | before | after | |
|---|---|---|---|
| `logical()`, median of 12 | 25.8 ms | 22.0 ms | **1.17x, 12 of 12 passes, ranges disjoint** |
| `ground()`, median of 12 | 28.9 ms | 25.9 ms | **1.11x, 12 of 12 passes** |

`ground` is 13.8% of all CPU and `logical` 13.5%, so that is **about 4% of the whole game**, before
counting the phone poll and the pair sweep.

### And the whole frame says CANNOT TELL - which is the honest answer

`tools/simpairs.mjs`, 8 alternating pairs, 10 s each after 10 s of warm-up thrown away, one browser,
car pinned, same place, load 4.6-6.4:

| | before | after | |
|---|---|---|---|
| microseconds of CPU in `g.step` per body in it | 58.67 | 59.53 | 0.986x, **4 of 8 pairs each way** |
| frame p50 | 40.5 ms (24.7 fps) | 42.5 ms (23.6 fps) | 0.95x, 3 of 8 pairs |

**By this file's own rule that is CANNOT TELL, and the reason is measured rather than guessed.** The
null run of the same tool - `--before` and `--after` on the SAME tree - came back 0.97x at the medians
with the wins split 3 of 6, but with pairs of 0.74x, 1.89x, 1.20x, 0.93x. **The instrument's own
spread is +-90% per pair and a 4% change cannot be seen through it.** Four per cent of all CPU is
about 1.6 ms of a 40 ms frame; it is real, and this harness is the wrong instrument for it.

### Three things that cost this agent a measurement each

**12. A paired instrument has to be run against itself before it is believed, and two designs failed
it.** Sampling immediately in one browser gave 0.87x, 0.99x, 0.88x on identical trees - zero of three
pairs to the "after", because the half loaded SECOND into a browser that had already built and torn
down a WebGL context and a few hundred chunks ran about 10% slower, every time. A fresh browser per
half removed the bias and the variance exploded - 79.8 ms then 30.6 ms on the same tree in
neighbouring runs, which is a brand new Chrome starting its GPU process and JITting the game. The
shipped design is one browser with a ten-second warm-up sample thrown away in every half.

**13. Two page loads are two different worlds, and that is most of the noise in any phone measurement
here.** The fleet is spawned with `Math.random()`, so one run carries 48 cars and the next 70. The
per-body sweep that `step` mostly IS is 45% bigger in the second before anything is changed, and no
frame median can see past that. `tools/simpairs.mjs` prints the bodies a step on every row for this
reason, and its headline figure is per BODY-step. If a before/after of the simulation does not divide
by the fleet, it is a measurement of the spawner.

**14. A parked car looks STRANDED, so parking the car to hold the place turns on code that would not
run while driving.** `physics.js move()` sets `a.surface`, and a car with `v < 2.5` on anything that
is not road, bridge or stone is "stranded" to `phone.js` - which is what makes Hale ring, which is
what runs the 480-point road search. Pinning the car is still right (PERFORMANCE.md's own second phone
trap: a "parked" car drives 43 m in eight seconds), but a share measured parked is not automatically
a share a driver pays. Here it cut both ways: the 2.1% was partly an artifact of the pose AND a real
fault that a genuinely stuck player pays in full.

**And one tool bug worth naming, because it produced a confident wrong reading.** The first version of
`simcost.mjs`'s `--under` tree keyed a node's children on their own name plus the indentation, so two
different parents' children that shared a name and a depth were summed and printed under whichever
parent came first. It read `groundSurface` as a child of the phone's ring poll when it was a sibling,
under `surface`. **A tree printed from a profile has to carry the path or it is not a tree.**

### What is left, where it is, and the number that says so

**60 fps is not reachable from here by simulation work alone, and the arithmetic is short.** At this
operating point `g.step` is 43-45% of the wall clock. A 40 ms frame contains about 3.8 simulation
steps and 17 ms of `step`. **Remove the entire simulation and the frame is 23 ms - 43 fps.** The
remaining distance is in both halves or in neither.

Inside the simulation, what is left is not loose change, it is one question asked six times per body
per step, and four of the six are `axlePoseTo`'s wheel samples at **5.9% of all CPU**. They cannot be
deduplicated (four distinct points), they cannot be memoised across steps (a wheel moves 12.5 cm a
step and `logical`'s memo is keyed to 1/16 m), and they cannot be seeded from each other's answers:
`logical` is a fixed-point solve, so starting it from a neighbour's answer changes the result in its
last bits and makes `ground` depend on the ORDER it was asked in. `tools/determinism.mjs` exists
because that purity was broken once before, by a one-entry handover slot, and 74 map vertices went
wrong. **So the remaining saving in the per-body sweep needs either a lower sampling rate - a change a
player can feel - or a cheaper `ground()`.**

**[CORRECTED 2026-12-31: the memo described below WAS added, on 2026-12-30, and is in `grid()` now.
Everything in this section is still true of the tree it was measured on; it is no longer true of
this one. Left standing because the measurement is good and the lesson - that a string key allocates
and a number does not - still applies elsewhere. The remaining string key is only paid on a cache
MISS.]**

**The biggest single thing left is in `city/terrain.js`, which this agent did not own, and it is
measured, not guessed.** `grid(seed,ci,cj)` is called once for every `ground()` call - 681 times a
step, 82,000 a second - and builds its key as a STRING: `seed+':'+ci+','+cj`. That allocates a string
and hashes it, every time. `alignment.js` already fixed exactly this in itself and left the note
explaining why: *"A key of `i+','+j` allocates a string and hashes it every time; a number does
neither."* Measured by putting a one-entry memo in front of `grid()` in a scratch worktree and running
the same interleaved `ground()` replay:

| `ground()`, median of 12 interleaved passes | ms | |
|---|---|---|
| `348c4fd` | 28.9 | |
| with this agent's changes | 25.9 | 1.11x, 12 of 12 |
| **with a one-entry memo in front of `grid()` as well** | **23.2** | **1.25x, 12 of 12, checksum identical** |

**A quarter off `ground()`, which is 13.8% of all CPU - about 3.5% of the whole game - and two thirds
of it is one line in a file nobody has looked at.** The second-biggest is `person` in
`city/streets.js` at 2.0% of all CPU asking `ground()` from the street-life sweep, and third.js's own
ground probes (`gnd`, `put`, `shadowsOf`, `blocked`, `waterOf`, `at`) at 2.4% between them. All three
are the DRAWING half asking the simulation's most expensive question.

---

## The lag is at the START, and it is at the start on every machine

Robert, 31 December: *"Also ensure it still runs at a smooth 60fps at all times. Right now I'm
experiencing some game lag especially at the start. It's okay if we need to add a loading screen
before the game starts or smthn but we can't have the user lagging."*

Every phone measurement above this line was taken **parked**. This one is taken **driving away from
the start spot**, which is what he was doing, and the two are not the same game: parked at Downtown
reads 32.5 fps under a 6x CPU throttle, driving away from the start reads **12.0**. Streaming is the
difference, and no parked measurement can see it.

| | |
|---|---|
| The instrument | `tools/framebudget.mjs` (a CHECK) - the handover, the relief's reuse, and the drawing half in units of work |
| Conditions | seed 413, one player, view 0, 844x390 at device pixel ratio 2, touch emulation on, the phone viewport set BEFORE the first navigation, driving (the phone drives itself - `autoGas`) |
| Load average | printed with every figure below. Nothing here is quotable without it |

### The throttle curve: the hitch is in second zero at every speed

Twenty seconds of driving from the start, the build at `34785d3`, one run at each rate, the rate
applied before Play so the click itself is slow:

| slowed | median fps, first 10 s | p50, whole run | worst frame | frames over 100 ms | `city.quality` | load |
|---|---|---|---|---|---|---|
| **1x** | 59.9 | 16.7 ms | **117 ms** | **1** | 1.0 flat | 9.8 |
| **2x** | 59.9 | 16.7 ms | **233 ms** | **1** | 1.0 flat | 8.3 |
| **3x** | 59.9 | 16.7 ms | **350 ms** | 3 | 0.6 - 1.0 | 12.1 |
| **4x** | 30.0 | 16.7 ms | 333 ms | 5 | 0.6 - 1.0 | 15.5 |
| **6x** | 12.0 | 66.7 ms | 517 ms | 63 | 0.6 - 1.0 | 5.5 |

**Read the 1x and 2x rows first.** On this Mac at full speed the game drives at a flat 59.9 fps for
twenty seconds with **exactly one frame over 100 ms in the whole run, and it is in second zero.** At
2x the same: one hitch, at the start, and nothing else. At 3x the start costs three frames and the
rest is still 60. At 4x and 6x the start becomes a ramp - 8 to 13 seconds of 150-250 ms frames
before it settles - and at 6x it never settles.

So "lag especially at the start" is not a phone-only symptom and it was never going to be found by
measuring a parked car. **It is the first frame, on every machine, and it gets worse in proportion to
how slow the machine is.**

### What that one frame was doing

Clicking Play hands the first frame a district with no chunk meshes in it. That frame builds every
mesh inside the view's reach, builds the distant relief, constructs the street-life batch and
compiles the shaders - and then `frame()`'s own clock hands the simulation the quarter of a second it
has just spent, which is **thirty steps of physics in the same frame as all of that**. Counted on a
phone viewport at full speed, over the first three seconds of driving, with `third.chunk` wrapped:

| | before | after |
|---|---|---|
| chunk meshes standing when the game is handed over | 10 (the start screen's own) | **15** |
| meshes built before the first displayed frame | **0** | **5** |
| time from Play to a playable frame | 100 - 383 ms | 433 - 717 ms (1.4 - 2.0 s under a 6x throttle) |
| chunk meshes built in the first 3 s of driving | 20 | 15 |

`city/main.js warmUp()` holds the loading screen that was already in the markup and calls the
**ordinary frame** with the clock stopped - `last` is set to `now` first, so the frame's own `diff` is
zero, no step runs and no game time passes - until `third.unbuilt()` says the band this view builds is
complete. It is the real drawing path doing the real work with nobody looking, not a second code path
that might build something subtly different.

### What it bought, paired and interleaved

Two worktrees, one browser at a time, alternating, same place, the clock started at the frame the
loading screen lifts so the screen cannot flatter the frames behind it.

**At full speed, 4 pairs, 12 s of driving each, load 10.7 - 26.3:** both halves 59.9 fps, p50 16.7 ms,
worst 33.4 ms, **zero frames over 100 ms either way**. The only thing that moves is the hold: 183-383
ms (median 233) before, 583-700 ms (median 700) after. On a fast machine the change replaces a 117 ms
stutter with a third of a second more spinner, and nothing else.

**Under a 6x CPU throttle, 4 pairs, load 6.9 - 13.6:**

| | before | after |
|---|---|---|
| median fps, first 10 s | 10, 7.5, 6, 5.5 -> **7.5** | 7.5, 12, 5, 6.7 -> **7.5** |
| p50 | **150 ms** | **150 ms** |
| worst frame | 266, 483, 366, 516 -> **483** | 283, 200, 316, 283 -> **283** |
| frames over 250 ms | 1, 6, 7, 6 | 2, 0, 5, 3 |
| the hold | 417 - 550 ms | 750 - 900 ms |

**The frame rate: CANNOT TELL**, identical medians and ranges that cover each other. **The worst
frame: three pairs of four favour the change, and the two biggest frames in the whole experiment
(483 and 517 ms) are both on the old build.** That is what this change is: it takes the spikes off
the start, it does not make the game faster.

### Where a driving frame actually goes on a phone-class budget - and the arithmetic for 60

Twenty seconds of driving from the start, 6x throttle, load 10, with `g.step`, `third.drive`,
`third.sync`, `third.chunk`, `third.far`, `third.groundOf`, `third.shadowsOf` and
`WebGLRenderer.render` each wrapped and summed **per second of wall clock**:

| | ms per second of wall clock | share |
|---|---|---|
| **`g.step` (the simulation)** | **648** | **65%** |
| `third.drive` (the whole drawing half) | 231 | 23% |
| &nbsp;&nbsp;of which `sync` | 165 | |
| &nbsp;&nbsp;&nbsp;&nbsp;of which chunk-mesh building | 64 | |
| &nbsp;&nbsp;&nbsp;&nbsp;of which the street-life sweep | 45 - 90 | |
| &nbsp;&nbsp;&nbsp;&nbsp;of which the distant relief | 16, as **two 155 ms spikes** | |
| &nbsp;&nbsp;of which three.js's own `render` | 53 | |
| everything else (controls, navigation, the sky, the HUD, `net.tick`, `mix`) | ~120 | 12% |

The run delivered 168 frames in 20 s - 8.4 a second - so **a frame was 77 ms of simulation and 27.5 ms
of drawing.** The simulation ran 2,245 steps, **112 a second**, which is the fixed 120 Hz accumulator
in `city/main.js` doing its job: **5.78 ms per step at this throttle.**

**So, the arithmetic, and it is short.** The step rate does not depend on the frame rate, so the
simulation's bill is 120 x 5.78 = **694 ms of every second** before a single pixel is drawn. That
leaves 306 ms a second for everything else. Sixty frames a second would have to fit in **5.1 ms each**
- and `WebGLRenderer.render` alone, with the game's own drawing code taken to zero, measured 53 ms a
second over 168 frames, which is **6.3 ms a frame.**

> **At a 6x throttle, 60 fps is not reachable even if every line of drawing code in this repository
> were deleted.** The ceiling with free drawing is 1000 / (694 + 60 x 6.3) = about **46 fps**, and the
> ceiling with free *simulation* is 1000 / 27.5 = about **36 fps**. Neither half reaches it alone and
> the two together do not either.

### THAT CONCLUSION IS OUT OF DATE, AND IT WAS MINE. Re-measured 31 December.

The paragraph above rests on one number - a simulation bill of **694 ms of every second** - and that
number has roughly **halved** since it was taken. `tools/phonecost.mjs` on the same seed, spot and
6x throttle now reads **21.8 ms a frame, 45.9 fps**, against the 12.05 fps this file was opened to
explain. The arithmetic above predicted 46 fps as the ceiling *with drawing deleted*; the game is at
45.9 fps **with the drawing still in it**, which is the clearest possible sign that the premise moved
rather than the prediction being clever.

`tools/simcost.mjs`, same conditions, says which half is now the binding one:

```
  84.7% incl   frame     main.js
  43.3% incl   drive     third.js      <- the DRAWING path
  28.2% incl   step      game.js       <- the SIMULATION
  25.0% incl   sync      third.js
  18.2% incl   draw      streets.js
```

**The halves have swapped.** When the paragraph above was written, simulation was the floor nothing
could get under and drawing was the part with room in it. It is now the other way round: the
simulation is about 300 ms a second, not 694, and *drawing is the larger half*. Sixty frames a second
at this throttle needs about **5 ms a frame** off 21.8, and the place with 5 ms in it is the draw
path - which the old arithmetic had written off as already free.

**The lesson is this file's own, turned on its author.** A conclusion is only as live as the
measurement under it, and "not reachable" is the most expensive kind of stale conclusion there is,
because it stops anyone looking. This one stood for a day and would have stood indefinitely: nothing
re-measured it, because the sentence read like a fact about the engine rather than a reading taken on
a Tuesday. **Every "impossible" in this file should carry the date of the number that makes it so.**

**But the throttle curve says that is the wrong question.** At 1x, 2x and 3x this build already holds
a flat 59.9 fps for twenty seconds of driving with the start fixed. The device speed where 60 fps
stops being reachable is **between 3x and 4x of this Mac's single core**, and what to do about a phone
slower than that is a decision with a price on it. The options, each with the measurement behind it:

| option | what it buys | what it costs | whose file |
|---|---|---|---|
| **Step the simulation at 60 Hz on a phone** (`step` is `1/120` in `city/physics.js`) | halves the 694 ms/s; 60 fps becomes arithmetically reachable at 6x | the physics feel changes, collision tunnelling at speed, `tools/determinism.mjs` and every tuned constant want re-checking. Wants a `TUNE` dial and Robert's word | `city/physics.js`, `city/tune.js` |
| ~~**A cheaper `ground()`**~~ - **DONE, and this row was stale when it was written.** The one-entry memo the 1.25x was measured with has been in front of `grid()` in `city/terrain.js` since 2026-12-30; the agent who filled in this table measured against a tree without it and read the paragraph above as outstanding work. What is LEFT is only the string key on a cache MISS, which the memo already reduces from 82,000 a second to about one per chunk change - a fraction of the win quoted here. Measure it before spending a session on it. | | | `city/terrain.js` |
| **Fewer bodies stepped far from the player** | `g.step` is a per-body sweep; the fleet is 48-70 cars | traffic that stops behaving out of sight | `city/traffic.js` |
| **Spread the distant relief's recentring over frames** | takes a 155 ms spike every 200 m down to about 20 ms a frame for eight frames. The relief being prepared sits 440 m beyond anything the fog lets you see, so unlike the chunk budget there is no draw distance to pay | about 80 lines in `far()`: the grid has to be double-buffered, because the mesh being replaced is the one on screen. A peak-only change - PERFORMANCE.md trap 11 | `city/third.js` |

### The distant relief, taken apart

`far()` lays an 81x81 relief over the land past the chunks and recentres it every 200 m. Timed in one
page, alternating a cold rebuild with a 200 m-shifted one at the same place, seven passes, medians:

| | cold | shifted 200 m | ratio |
|---|---|---|---|
| `34785d3` | 118.3 ms | 20.1 ms | 0.17 |
| with the colour and cover reuse | 122.8 ms | 18.5 ms | 0.15 |
| **with the HEIGHT reuse taken out on purpose** | 94.1 ms | **37.1 ms** | **0.39** |

**The height reuse that was already there is worth about 6x and is the thing worth guarding.** The
colour and cover reuse added on top of it is worth 20.1 ms -> 18.5 ms, and the ranges overlap
completely (15.8-26.1 against 14.2-27.9): by this file's own rule that is **CANNOT TELL**. It is kept
because it allocates nothing where it used to allocate two 19,683-element arrays and three
`BufferAttribute`s a rebuild, because it stopped rebuilding and re-uploading a 38,400-entry index
buffer that depends on nothing but the grid size - and because the bit-for-bit test it made possible
is now the check. **It is not a frame saving and must not be quoted as one.**

It is also proved not to have changed a pixel: the relief was dumped from both trees at the same seed
and the same centres - cold, after a 200 m shift, and cold again at the shifted place - and hashed
over all 19,683 positions and all 19,683 colour components. **Identical in all three, in both trees.**
The first attempt was NOT: keeping the pre-shading colour in a `Float32Array` rounds `c.r` and then
rounds the product, where the original rounded the product once, and every colour differed in its last
bits (0.4156879485 against 0.4156879187). The array is `Float64Array` for that reason and the comment
in `far()` says so.

### Two things that cost this agent a measurement each

**15. At a 6x throttle this machine stops measuring at about load 15, and tonight it was at 20-32.**
Four interleaved pairs of one configuration read 3.7, 6.7, 4.3 and **29.9** frames a second on the
SAME build - an eightfold spread inside one half, which no difference between halves can be seen
through. The same instrument on the same trees at load 6.9-13.6 gave 10, 7.5, 6, 5.5. A 6x throttle
multiplies whatever the machine is already doing, so with three other agents running it is 6x on top
of them. Take throttled numbers at load 15 or under, say the load, and when the spread inside one half
is bigger than the gap between the halves, **say CANNOT TELL and mean it**.

**16. `overR()` adds up to 72 m in front of a focus that HAS A HEADING, and the flat driving view's
focus has none.** The warm-up asks `third.unbuilt()` whether the world round the start is built; asked
with the car - which has a heading - it named nine chunks that the flat driving view, whose `sync()`
is called with a camera centre and no heading, will never build. The warm-up therefore ran to its
frame cap every single time and the count it was waiting for never reached zero, while the band it was
actually waiting on had been complete since frame five. Nothing looked wrong: the screen lifted, the
world was built, the number was simply the answer to a different question. **`sync()` now writes down
the focus it used as well as the radius (`syncAt`, `reachR`) and `unbuilt()` defaults to both**, so the
two cannot drift apart. The general shape: *when two pieces of code ask "the same" question about a
place, the place is part of the question.*

---

## Four fifths of the street life was being built off screen (31 December, later the same day)

The correction above ends by naming the draw path as the larger half and asking for about **5 ms a
frame** off 21.8. This is what was found there, what it bought, and - because the honest answer is
less than 5 - the arithmetic for what is left.

| | |
|---|---|
| Conditions for every figure below | seed 413, one player, view 0, 844x390 at device pixel ratio 2, touch emulation, `Emulation.setCPUThrottlingRate` 6, parked and pinned at 648,408 (Old town) |
| The instruments | `tools/phonecost.mjs` (the headline), `tools/simpairs.mjs` (paired), `tools/simcost.mjs` (shares), `tools/sightsweep.mjs` (the new check) |
| Load average | printed with every figure. Nothing here is quotable without it |

### The finding: 19.8% of the boxes

`city/third.js drive()` works out two distances from the frustum it is about to draw: the **sight**,
the distance to the furthest corner of the picture, and the sight **plus six tenths of a chunk**,
which is how far chunk MESHES are built. The margin between them is prefetch - a mesh takes frames
to build, so it has to be started before it is wanted.

`sync()` was handing the second number to the STREET-LIFE sweep, which then adds a chunk's
half-diagonal of its own (correctly: its tests measure to a chunk's centre). Measured in the running
game: the picture's furthest corner is **52.1 m** away and the sweep was being made to **114.9 m**.

Street life is rebuilt from the clock and the chunk's hash every frame. **It has nothing to build,
so it needs no prefetch at all.**

Counted by wrapping `Streets.box` and projecting every box through the very camera that draws the
view, 1.8 s of frames:

| | boxes written | inside the picture |
|---|---|---|
| as shipped | 355,701 | **70,473 (19.8%)** |
| sight instead of prefetch | 283,521 | 68,421 (24.1%) |

And a chunk is 48 m square while its people stand around its MIDDLE, so even the honest chunk
radius hands the sweep hundreds of figures that are nowhere near the picture. `person()` now asks,
once, whether the figure itself can be in shot before it draws anything - after the knock-downs and
the flinches, so a pedestrian off screen is still run over and still flinching when the camera comes
round; only the drawing is skipped. Of **200 figures a sweep**, about three quarters go.

| street boxes a sweep, in the running game | before | after |
|---|---|---|
| `tools/phonecost.mjs`, three runs each | 3,257 / 3,348 / 3,436 | **1,635 / 1,647 / 1,693** |
| triangles | 147,708 / 152,844 / 154,330 | 127,470 / 129,086 / 135,112 |

### Three more, all of them waste rather than work

**The HUD laid the page out twice a frame.** `hud()` read `act.getBoundingClientRect()` every frame
to tell the stylesheet how wide the action button had ended up. A `getBoundingClientRect` is a
SYNCHRONOUS LAYOUT, and `hud()` changes the clock, the score and the speed before reaching it, so
layout was always dirty: **3.4% of all CPU, the fourth most expensive leaf in the game, and `hud`
5.6% - more than the whole street sweep spends on pedestrians.** The button's width is a function of
its text, its classes and the window, all of which are in hand, so it is read only when one of them
changes.

> **And the first version of that fix moved the cost rather than removing it.** The signature it
> compared contained `innerWidth` - and `innerWidth` forces a layout exactly as
> `getBoundingClientRect` does. Measured in the page: 0.015 ms with the clock just changed against
> 0.000 ms with nothing dirty, beside 0.020 ms for a `getBoundingClientRect`. `getBoundingClientRect`
> fell out of the profile's top thirty and **`hud`'s own self time went from 0.7% to 4.4% in the same
> breath**. The window's size is now read on resize and on rotate, and on nothing else.

**The scene recomposed 698 matrices a frame, 301 of which never move.** three.js walks the whole
graph before every render and, for every object whose `matrixAutoUpdate` is on, composes its local
matrix and multiplies it by its parent's - about ninety multiplications each, moved or not. 368 of
the 698 were the contents of the 21 chunk meshes standing round the car, placed when the chunk was
built; 255 more were the five ground glows each car owns, of which two are posed on an ordinary
frame and three are a police light and a brake light it does not have.

> **Freezing the 301 moved the number NOT AT ALL - 5.3% to 5.5% - and the reason is one line.** three.js
> walks the graph with a `force` flag, and an object that recomposes its own matrix turns that flag on
> for everything below it. **The Scene is the root and its flag was on**, so every frame it recomposed
> an identity matrix and forced all 698 to recompute their world matrices whatever their own flags
> said. With `scene.matrixAutoUpdate=false` as well, `updateMatrixWorld` went **5.3% -> 2.6%**. A
> scene graph has one root, and a flag on it is a flag on everything.

**`models.js measured()` built an eleven-part string key on every call.** It answers "how far does
this item's drawing reach past the box it claims", for every item within 30 m of the car, twice
each, every frame. The shape of an item cannot change, so the record is remembered on the item
itself through a `WeakMap` and the eleven fields compared instead of joined. `hidden` went
**3.9% -> 2.2%**; `measured` left the top thirty. This is the THIRD file in which this file has
recorded the same fault - `alignment.js`, then `terrain.js grid()`, now this - and `streets.js
wearZone()` was the fourth, found while looking at the others.

### What it bought

**Paired and interleaved**, two worktrees, one browser, alternating, car pinned, 8 pairs of 10 s
after 10 s of warm-up thrown away (`tools/simpairs.mjs`):

| | before | after | |
|---|---|---|---|
| frame p50 | 28.0 ms (35.7 fps) | **24.9 ms (40.2 fps)** | **1.13x, 6 of 8 pairs**, smallest 0.87x, largest 1.49x |
| `g.step` us per body - the control | 54.73 | 56.95 | 0.96x, 1 of 8 - **flat to slightly against**, which is what a change in the drawing half should do to the simulation |
| drawn pixels | 302,940 | 302,940 | identical: the frame was not bought with a smaller picture |
| throttle, measured | 5.29x | 5.24x | a fixed arithmetic loop in the page, throttled against free |

**`tools/phonecost.mjs`**, the instrument the 21.8 ms came from, three runs each:

| | p50 | load |
|---|---|---|
| before | 20.9 / 25.2 / 22.5 ms - **median 22.5 (44.4 fps)** | 2.8 - 3.1 |
| after | 22.3 / 20.1 / 20.3 ms - **median 20.3 (49.3 fps)** | 5.2 - 11.0 |

The "after" runs were taken on a BUSIER machine than the "before" ones, which makes that comparison
conservative; the paired run is the one to read, and it says 1.13x.

### Nothing was lost from the picture, and that is measured rather than argued

`tools/sightsweep.mjs` is the new check. In ONE frame it runs the sweep three times - at the sight,
at the old prefetch radius, and at the sight with both culls turned off - and compares every box
that could appear in the picture by its own EIGHT CORNERS projected through the camera that draws
the view, to four decimals, colour included, as a multiset. Four places on each of two seeds:

| | |
|---|---|
| boxes in the picture, culled against unculled | **2,038, identical, nothing missing** |
| boxes the sweep writes | **24.6% to 72.5% fewer** - 3,154 down to 1,573 at Old town |
| the instrument against itself (two sweeps at one radius) | clean at all 8 |

And the pictures. A before/after screenshot at the same seed, spot, camera and clock differs in
**2.81%** of its pixels at 1280x800 - but **the same tree photographed twice differs in 3.57%**,
because two page loads are two different worlds (the fleet is spawned with `Math.random()` and every
pedestrian is on its own clock). At the phone viewport the before/after pair differs in **1.48%**,
again less than the null. The box-for-box comparison above is the real evidence; the pixel diff only
says the pictures are not further apart than two photographs of the same build.

**One thing DID change in the picture and it is an improvement rather than a loss, so it is written
down rather than buried:** the sweep shares one instance budget spent nearest first, so boxes it
stops making for chunks off screen are boxes the NEAR chunks can have instead. Detail where the
player can see it can only go up. `sightsweep.mjs` prints that number (`extra`) and deliberately does
not fail on it.

### Is the 5 ms there? No. Here is the arithmetic, and what the real ceiling is

**About half of it.** At the 21.8 ms operating point the correction above was taken at, 1.13x is
**19.3 ms (51.8 fps)**. Sixty frames a second is 16.7 ms, so **2.6 ms are still missing** - another
1.16x on top of what has just been taken.

Where the frame now stands (`tools/simcost.mjs` on the finished tree, same conditions, load 2.5,
inclusive shares - `(idle)` 1.6%, so these are diluted by about that much):

| | share of all CPU | before any of this |
|---|---|---|
| `drive` third.js - the whole drawing half | 43.8% | 42.0% |
| &nbsp;&nbsp;`draw` streets.js | 17.1% | 18.0% |
| &nbsp;&nbsp;&nbsp;&nbsp;`crowds` curb.js | 5.0% | 3.3% |
| &nbsp;&nbsp;&nbsp;&nbsp;`person` streets.js | **3.4%** | **5.3%** |
| &nbsp;&nbsp;&nbsp;&nbsp;`sidewalks` curb.js | 2.9% | 2.8% |
| &nbsp;&nbsp;&nbsp;&nbsp;`eventArt` happenings.js | 2.9% | 3.5% |
| &nbsp;&nbsp;`render` three.js | 12.9% | 11.1% |
| &nbsp;&nbsp;&nbsp;&nbsp;`updateMatrixWorld` | **2.6%** | **5.3%** |
| &nbsp;&nbsp;`hidden` third.js | below the top 22 | 3.9% |
| `hud` main.js | **out of the top 22** | **5.9%**, of which 3.6% `getBoundingClientRect` |
| `step` game.js - the simulation | 28.0% | 29.4% |
| `(program)` - V8's own, and the browser's layout | 15.9% | 14.0% |

**Read the right-hand column as composition, not as a saving.** A share is a ratio: when work leaves
the frame every other share RISES, which is why `drive` and `render` read higher after a change that
made the frame faster. The shares say WHERE the work went; the paired table above says HOW MUCH.

**Take every line of drawing code in this repository to zero and the frame is about 11 ms - 88 fps.**
So unlike the "not reachable" this file carried for a day, 60 fps IS arithmetically reachable now,
and the question is only what the next 2.6 ms costs. The candidates, each with the measurement that
names it rather than a guess:

| where | how much is there | what it would cost |
|---|---|---|
| `person()` and the painters round it, still 17.4% of all CPU after halving the boxes | the biggest single item left in the draw path | the work is making 1,650 boxes that ARE on screen. Cheaper per box, not fewer boxes |
| `free()` in `city/curb.js` - a linear scan of a chunk's 37 items for every candidate spot, ~500 times a frame | `crowds` 5.4% and `sidewalks` 3.1% of all CPU, most of it this | a per-chunk spatial index, and a check that it answers identically |
| three.js `render` 11.6% for 85 draw calls over 698 scene objects, 614 of them meshes | the renderer walks all 698 to find the 85 | fewer objects: the 255 car ground glows are five meshes a car and could be one batch |
| `(program)` 18.2% | unknown, and that is the honest word for it | it is native code with no JS frame - V8's own runtime and the browser's layout. Nothing here has taken it apart |
| the simulation at 28.9% | 5.6 ms of a 19.3 ms frame | still the costed list above: 60 Hz physics wants Robert's word, fewer bodies far away changes behaviour |

**And the throttle curve has not been re-measured since this.** The row that matters for Robert is
not this operating point at all - it is "the device speed where 60 fps stops being reachable", which
was between 3x and 4x of this Mac's single core before any of today's work. Whether it has moved to
4x or 5x is the question his phone actually asks, and it wants a fresh run of the curve in
"The throttle curve" above, driving rather than parked.

## The phone frame on a quiet machine, 31 December

The section above was measured while this Mac was at load 5–11, and said so. Re-taken at **load 3.1–3.4**,
`tools/phonecost.mjs`, same seed, spot, viewport and 6× throttle, three runs:

```
  frame p50 17.4 / 17.1 / 17.4 ms   =  57.5 / 58.5 / 57.5 fps
  p95       24.9 / 24.2 / 24.4 ms   =  about 41 fps
  p99       41.3 / 27.1 / 29.3 ms
  worst     51.1 / 40.3 / 49.1 ms
  street boxes 1,604 (was 3,257-3,436)
```

**Against the 12.05 fps this file was opened to explain, that is 4.8× — and the median is within
half a frame of 60.** For the record of how far the reasoning moved: a day earlier this file
concluded 60 fps was *not reachable at this throttle even with every line of drawing code deleted*,
on a simulation bill that has since halved.

### But "60 fps at all times" is about the TAIL, and the tail is not there yet

Robert's words were *"a smooth 60fps at all times"*. A median of 57.5 is not that:

- **1 frame in 20 takes 24 ms** (41 fps).
- **1 frame in 100 takes 27–41 ms**, and the worst frame in a run is 40–51 ms.

A 41 ms frame is a visible hitch, and a player feels the hitch, not the median. **The median and the
tail are different engineering problems** — the median is the steady cost of drawing a frame, and the
tail is whatever happens occasionally: a chunk mesh being built, a relief being recentred, a garbage
collection. The costed candidates listed above are all median work; none of them is aimed at p99.

**So the honest statement of where this stands is two numbers, not one:** the median is essentially
at 60 and the 95th percentile is at 41. Anyone quoting a single fps figure for this game is quoting
the half of it that is already solved.

## The tail, measured DRIVING (31 December, later still)

The section above ends by saying the median is essentially at 60 and the 95th percentile is at 41,
and that *"the median and the tail are different engineering problems"*. This is the tail, and the
first thing to say about it is that **nothing above this line could have measured it**, because
everything above this line was measured parked. A parked car builds no chunk meshes, generates no
world, recentres no relief and spawns no traffic. `tools/tailcost.mjs` drives.

| | |
|---|---|
| The instrument | `tools/tailcost.mjs` (a TOOL) - drives, attributes EVERY frame to `g.step`, `world.stream`, `third.drive/sync/far/chunk`, the street sweep, `render` and the horizon, and reports how many frames each percentile rests on |
| The check that holds it | `tools/framebudget.mjs` sections 3 and 4 - the relief may not rebuild in one frame, no frame may replay more than 12 physics steps, and no chunk cell inside the build radius may be missing |
| Conditions | seed 413, one player, view 0, 844x390 at device pixel ratio 2, touch emulation, 6x CPU throttle, **driving 1,080 m north from 648,408 on a rail at 18 m/s**, 60 s a run |
| Why a rail | two runs of held throttle diverge at the first kerb and then measure two different routes. On the rail both halves cross the same chunk boundaries at the same metres. `--real` holds the throttle instead, for when the point IS the driving |

### What the long frames were doing

2,543 frames, so **p95 rests on 127 frames and p99 on 25** - stated because a p99 over 100 frames is
one frame and is not a p99.

| what dominated the frame | frames at or over p95 (44 ms) | their average |
|---|---|---|
| **the simulation CATCHING UP after an earlier spike** | **67 of 127** | 58-81 ms |
| a chunk mesh being built (`third.chunk`, one mesh) | 34 | 55.8 ms |
| the world being generated - a row of 7 chunks (`world.stream`) | 22 | 68.4 ms |
| the distant relief recentring (`third.far`) | 5 | **176.2 ms**, and the two worst frames in the run |
| three.js's own `render` | 1 | 56.2 ms |

**More than half of the tail was its own echo**, and that is the finding. `city/main.js` charged a
frame's whole length to the 1/120 s accumulator, capped at a flat 0.25 s, and then stepped until it
was spent. One 257 ms hitch therefore handed the NEXT frame thirty steps - about 100 ms of them at
this throttle - which made that frame slow enough to hand the one after it a dozen more. Counted:
**50 frames over 2.5x the median, each dragging 4.16 frames of >1.5x median behind it.**

### The three changes, and what each is

None of them removes anything from the picture. Two of the three are peak-only changes and say so -
`PERFORMANCE.md` trap 11 - which is the right shape for tail work and the wrong shape for a median.

1. **`city/main.js`: a slow frame may replay `TUNE.catchUp` frames of world, not a flat quarter of a
   second.** The cap is `catchUp` (3) times this device's own steady frame time, tracked by a median
   estimator that steps 3% of its value towards each frame - so sixty ordinary frames pull it and one
   250 ms frame moves it three per cent. On a device holding 60 fps the cap is 50 ms; on a device
   whose ORDINARY frame is 83 ms or worse it clamps at the old 0.25 s and nothing changes, so a
   genuinely slow phone still keeps real time exactly as before. **The trade, named: during a hitch
   the world advances less than the wall clock, by at most the length of the hitch, once.** Nothing
   about the step SIZE changes, so physics, collision and `tools/determinism.mjs` are untouched.
2. **`city/third.js`: the distant relief recentres two rows a frame.** `far()` is kept as the
   one-call entry every check uses; `farTick()` runs the same rows a few at a time and leaves the
   mesh on screen alone until the last. The relief being prepared sits 440 m beyond anything the fog
   lets you see, so **unlike the chunk budget there is no draw distance to pay**: 81 frames is 1.6 s,
   which is 30 m at 18 m/s against 640 m of cover. If the car ever outruns a rebuild by 300 m the
   job is finished in one frame, which is the old behaviour where it is the right one.
3. **`city/world.js`: a row of chunks is generated `TUNE.chunkRate` (2) a frame, not all at once.**
   Crossing a boundary brings seven into range and they were all generated inside the step that
   noticed. The row arrives 144-192 m ahead and no view builds a mesh past 150 m, so a chunk has
   about a hundred frames between being generated and being wanted. Only the per-frame streaming is
   rationed - the World's constructor, a teleport, `start.js`'s probes and the developer handles set
   no budget and are generated whole and synchronously, as all of them expect. Nothing is skipped and
   the generate loop keeps its order, so the order items reach the grid in cannot change.

All three are sliders in `city/tune.js` (`catchUp`, `reliefRows`, `chunkRate`) and **the TOP of each
range is the old behaviour**, deliberately, so the change can be turned off from the developer panel.

### What it bought: PAIRED, picture pinned, 6x throttle, driving

Three pairs, alternating, one 60 s run each, `city.quality` **pinned at 0.6 in both halves** - see
`AUDIT.md`, "The governor gives smoothness back as resolution", for the two runs that were thrown
away to learn that. Load printed with every row because nothing here is quotable without it.

| pair | load | p50 | p95 | p99 | **worst frame** | most steps in one frame |
|---|---|---|---|---|---|---|
| A before | 9.1 | 24.6 | 72.9 | 118.4 | **262.4** | 30 |
| A after | 9.3 | 29.1 | 77.1 | **101.3** | **150.5** | 18 |
| B before | 16.5 | 21.5 | 43.9 | 68.2 | **249.5** | 30 |
| B after | 6.8 | **19.2** | **41.7** | **59.3** | **144.1** | 10 |
| C before | 5.0 | 20.2 | 43.0 | 67.7 | **295.3** | 30 |
| C after | 4.7 | 22.8 | 50.2 | 76.5 | **148.1** | 11 |

Read it in this order, and read the PAIRS rather than the ranges.

- **The worst frame: 3 of 3, and not close.** 262/250/295 ms became 150/144/148 - a **1.7x to 2.0x**
  lower ceiling on the single worst frame of a minute's driving. The 170-180 ms relief rebuilds are
  gone from the list of worst frames entirely.
- **p99: 2 of 3 favour the change** (118 -> 101, 68 -> 59, 68 -> 77).
- **p95 and p50: 1 of 3, which by this file's own rule is CANNOT TELL.** The before halves alone
  spread 20.2 - 24.6 ms at p50 on an identical build, and the after halves 19.2 - 29.1: the
  instrument's own spread between runs is bigger than the difference being read at the median. Do not
  quote a median from this table.
- **The accumulator is doing what it was changed to do**, and that one is not a frame time at all:
  the most steps any frame ran went from **30 in every before half** - the 0.25 s cap, exactly - to
  10, 11 and 18.

**And the honest reading of p95 not moving is that two of the three changes are redistributions.**
The relief's total cost over a run is unchanged - 755 ms before, 742 ms after - it is the same work
spread from five frames into four hundred. That necessarily lowers the peak and necessarily raises
the body, and p90 is where the body shows: it went the wrong way in two pairs of three. A 250 ms
lurch every ten seconds against three hundred frames that are three milliseconds dearer is a trade
worth making for "smooth", but it is a trade and not a saving, and anybody quoting this work as
"faster" is quoting the wrong thing.

### The throttle curve, re-measured DRIVING - which is the question Robert's phone actually asks

The section before this one ends: *"the throttle curve has not been re-measured since this ... it is
'the device speed where 60 fps stops being reachable', and it wants a fresh run of the curve driving
rather than parked."* Here it is, driving, 60 s a run, `city.quality` left to the governor so this is
the picture a player is actually handed, before and after, alternating, load printed.

| slowed | build | p50 | p90 | p95 | p99 | **worst** | frames over 33 ms | spikes | load |
|---|---|---|---|---|---|---|---|---|---|
| **1x** | before | 16.7 | 17.9 | 18.6 | 22.2 | 48.6 | 5 of 3,597 | 2 | 4.5 |
| **1x** | after | 16.7 | 18.3 | 18.8 | **21.1** | **40.8** | **2 of 3,598** | **0** | 4.4 |
| **2x** | before | 16.6 | 19.0 | 20.3 | 27.1 | 88.0 | 9 of 3,590 | 6 | 6.6 |
| **2x** | after | 16.6 | 19.1 | 20.2 | **24.3** | **54.1** | **6 of 3,596** | **3** | 5.9 |
| **3x** | before | 16.6 | 19.8 | 21.7 | 32.0 | 133.3 | 33 of 3,564 | 12 | 5.7 |
| **3x** | after | 16.6 | 19.6 | 21.3 | **29.0** | **66.8** | **16 of 3,584** | **5** | 5.9 |
| **4x** | before | 17.0 | 23.3 | 27.8 | 44.8 | 169.0 | 99 of 3,260 | 36 | 10.8 |
| **4x** | after | **16.6** | **21.0** | **24.9** | **37.0** | **86.0** | **57 of 3,478** | **12** | 8.1 |

"spikes" is frames over 2.5x the median - the things a player feels as the game catching.

**Eight rows, four pairs, and the after half is better on the worst frame and on p99 in all four.**
The worst frame falls 1.2x, 1.6x, 2.0x and 2.0x; frames over 33 ms halve at 3x and 4x; the spike
count falls by half or more at every rate. p50 and p95 are flat to within a tenth of a millisecond at
1x, 2x and 3x, which is what a peak-only change should do to them. The 4x pair is the only one where
the load was not matched (10.8 before against 8.1 after) - but it is also the only pair where the
governor intervened, and it intervened on the BEFORE half (`quality 0.8-1.0` against a flat 1.0
after), so that half was part of the time drawing a smaller picture. Both of those make the 4x row
conservative in the same direction, which is worth saying plainly.

**The device speed where the median stops holding 60 has moved from between 3x and 4x to past 4x**:
4x now reads p50 16.6 ms where it read 17.0, with the governor no longer needing to spend resolution.

### Is the tail under 16.7 ms? No. Here is the arithmetic and the trade

**At no throttle, including none at all, does every frame come in under 16.7 ms**, and that is the
honest answer to *"a smooth 60fps at all times"*:

- At **1x** - this Mac's full speed, which is faster than any phone - 68 of 3,598 driving frames
  (1.9%) take more than 20 ms and the worst is 40.8 ms. The p95 band there is dominated by
  **unaccounted** time - no JavaScript frame of the game is in it - which is garbage collection, the
  compositor and missed vsyncs. Nothing in this repository can take that to zero.
- At **3x and 4x**, where Robert's phone plausibly sits, the p95 band has one name and it is
  **building a chunk mesh**: 85 of 179 frames at 3x, 97 of 174 at 4x, averaging 27 and 32 ms. One
  chunk mesh is about 9 ms of work unthrottled; at 4x it is 36 ms and there is no frame budget into
  which that fits.
- At **6x** the median itself is 19-29 ms while driving. Sixty frames a second at 6x would need
  1,000 ms of wall clock to hold 324 ms of simulation (120 steps at ~2.7 ms), 546 ms of drawing
  (60 x 9.1 ms measured) and 340 ms of everything else (60 x 5.7 ms measured) - **1,210 ms of work in
  1,000 ms.** It is 1.21x away, and no arrangement of the same work closes that.

**What it would take, and why each is Robert's call rather than mine:**

| to remove | the work | what it costs |
|---|---|---|
| the chunk-mesh frames (the named p95 cause at 3x and up) | build one chunk's mesh over several frames instead of all at once | a chunk that is half-built is half-DRAWN. That is pop-in, in front of the player, and Robert has already ruled on pop-in once: *"i never wanna see cars spawning out of thin air right in front of me"* |
| the same, without pop-in | make `third.chunk()` several times cheaper | median work, open-ended, and `PERFORMANCE.md`'s first half is the record of what happens when somebody guesses at that |
| ~6 ms a frame at 6x | step the physics at 60 Hz instead of 120 (`city/physics.js`) | the feel changes and tunnelling at speed; wants a `TUNE` dial and his word. Already on the costed list |
| some of `g.step` | stop stepping bodies far from the player | traffic that stops behaving out of sight. Already on the costed list |

The three changes in this section were chosen because **not one of them takes anything out of the
picture**: the relief is bit-for-bit identical (`framebudget.mjs` hashes all 19,683 positions and
19,683 colour components), the world is generated in the same order and only later, and the
accumulator change does not touch the step size. The four in the table above all cost something a
player can see or feel, and so none of them is taken here.

## The merge did not regress the median — and the proof is why paired measurement exists

After the tail work landed, `tools/phonecost.mjs` read **24.8 fps**, against **57.5 fps** measured on
the same tree hours earlier. On the face of it that is a catastrophic regression, and the agent had
flagged honestly that two of its three changes are **redistributions** which lower the peak and raise
the body — so there was a real reason to believe it.

It was the machine. `tools/simpairs.mjs`, two worktrees, one browser, alternating:

```
  null   (same tree both halves)   1.07x at the medians, 1 of 3 pairs    <- the noise floor
  real   707c038 vs current main   1.04x at the medians, 5 of 8 pairs
```

**1.04× is inside a 1.07× noise floor**: the median is unchanged, which is exactly what a peak-only
change should do. Both halves read **25–26 fps** on that run — *including the tree that had measured
57.5* — because this Mac was at load 14 instead of load 3.

**Three things worth keeping from it:**

- **An absolute frame rate on a shared machine is not a measurement, it is a mood.** The same build
  read 57.5 fps and 24.8 fps four hours apart with no code change between them. Every unpaired fps
  figure in this file should be read with the load average printed beside it, and that is why
  `phonecost` prints one.
- **Run the null first, always.** Without it, "5 of 8 pairs" looks like a result. With it, 1 of 3 on
  an identical tree tells you 5 of 8 is barely outside the noise, and the median claim collapses into
  "no change" — which is the true answer.
- **The scare was worth having.** The agent had already written down that its change could raise the
  body of the distribution. Believing that warning and measuring it properly is cheaper than
  discovering it from a player.

## Traffic nobody can see: the cheap update, and why it is not a freeze (2027-01-01)

The section above leaves four ways to shorten the tail with a price on each, and one of them is
*"stop stepping bodies far from the player — traffic that stops behaving out of sight"*. Robert
chose it, with a condition that changes what it is: **do not freeze them.** A car the player cannot
see keeps advancing along its route on a cheap kinematic update; it just stops paying for the
suspension, the ground and the collision sweeps. A player driving a loop must not be able to tell.

| | |
|---|---|
| The change | `city/traffic.js` `coastStep()` and `unseen()`, the skip in `city/game.js step()`, the radius published by `city/third.js sync()` |
| The dial | `TUNE.farCoast` in `city/tune.js`, the radius as a multiple of how far the live views draw. At 8 nothing is ever cheap - the old behaviour, as for `catchUp`, `chunkRate` and `reliefRows` |
| The check | `tools/farcars.mjs` - counts, and a behaviour test that drives away and comes back |
| Conditions | seed 413, one player, view 0, 844x390 at device pixel ratio 2, touch emulation, `Emulation.setCPUThrottlingRate` 6. Load printed with every figure |

### The three figures this work was started on, re-measured first

The brief carried three numbers from an earlier session. Re-taken with `tools/tailcost.mjs` on
`99cb32c`, driving the 1,080 m rail north from 648,408 at 18 m/s, 2,871 frames, quality pinned at
0.6, load 3.3:

| claimed | measured | |
|---|---|---|
| 1,210 ms of work asked for per 1,000 ms at a 6x throttle | **1,172 ms** | holds. 327 ms/s of simulation (7,155 steps x 2.74 ms), 60 x 8.35 ms of drawing, 60 x 5.72 ms of everything else |
| worst driving frame 148 ms | **128.2 ms** | same ballpark; a worst frame is ONE frame and this file's own rule is that an absolute is a mood |
| more than half the remaining hitches are "the game's own echo" | **NO - 41 of 144** (28.5%) | that figure was taken BEFORE the `catchUp` fix, which is what removed it. The biggest single cause of the tail now is **building a chunk mesh, 59 of 144** |

The third is the one worth carrying forward: **the accumulator fix worked, and the tail's leading
cause has moved on.** Nothing had re-measured it, which is this file's own standing complaint about
itself ("every impossible in this file should carry the date of the number that makes it so").

### Where the radius comes from

Not from a number anybody picked. Two tests, and both have to say nobody can see the car:

1. **`g.inView(x,y,z)`** - `city/main.js` builds it every frame out of the cameras actually being
   drawn. `traffic.js` already trusts it for recycling and stranding.
2. **`g.coastFrom`** - `city/third.js sync()` publishes it out of `viewReach`, the distance to the
   furthest corner of the picture plus six tenths of a chunk of prefetch, maximised over every live
   view. Measured in the running game, view 0's is **60-82 m** and the chase camera's is 264.

(1) alone is not enough and that is measured rather than assumed: over 1,717 frames a car read as in
view at **100 m** while `viewReach` was 82, because `inView` measures from the camera's own smoothed
centre, which lags the car. So the ring is the margin on top - `(the car's speed + the player's) *
COAST_MAX`, plus the car's own length. `COAST_MAX` is not new either: it is the longest a far car
already goes between decisions (`a.react` x 1.65).

**The ring is asked FIRST and `inView` second, and that is a cost and not a preference.** In the
behind-the-car views `inView` runs a full projection per live camera, and this question is asked of
every street car on every one of the 120 steps a second.

### What it bought: paired, with the null first

`tools/simpairs.mjs`, 844x390 dpr 2, 6x throttle, car pinned at Old town, 8 s a sample after 10 s of
warm-up thrown away.

| | `step` us/body | pairs, and its spread | frame p50 | pairs |
|---|---|---|---|---|
| **NULL** (`99cb32c` against itself), 6 pairs, load **6.3-16.0** | 59.06 -> 52.89, **1.117x** | 3 of 6, 0.877-1.171x | 26.6 -> 20.6 ms, 1.29x | 3 of 6 |
| **NULL again**, 8 pairs, load **3.1-4.9** - the load the real run was taken at | 54.21 -> 52.97, **1.023x** | **6 of 8, 0.883-1.109x** | 25.8 -> 25.8 ms, **1.00x** | 6 of 8 |
| **REAL** (`99cb32c` against this change), 8 pairs, load **3.2-4.7** | 59.70 -> 47.70, **1.252x** | **8 of 8, 1.121-1.323x** | 28.9 -> 22.5 ms, **1.28x** | **8 of 8** |

**Read the pairs, and read them against the null taken at the same load.** The first null was taken
on a Mac at load 6-16 and its spread is the machine's, not the instrument's; the second is the one to
compare against, and against it the result is as clean as this file's own criterion asks for:
**the real run's SMALLEST pair (1.121x) is above the null's LARGEST (1.109x)** - disjoint ranges -
and eight of eight in one direction is one chance in 256 against the null's six of eight, which is
one in seven. The frame median says 1.28x against a null of 1.00x. And it was not bought with a
smaller picture or a thinner city: **302,940 drawn pixels in both halves, 120 steps a second in both,
52.5 cars against 52.**

### And a tighter instrument, because the dial makes one possible

`simpairs` compares two page loads, and two page loads are two different worlds (trap 13). A TUNE
dial is an off switch by construction, so the two halves can be the SAME page, the SAME fleet and the
SAME second: flick it and time `g.step` per body-step in each four-second window. That is
`tools/dialpairs.mjs` (a TOOL), and it works for any dial whose top is the old behaviour.

| 10 reps, one page, 6x throttle, load 3.9-6.0 | median | reps the cull won | spread |
|---|---|---|---|
| **NULL** (1 against 1) | **1.010x** | **4 of 10** | 0.879 - 1.105x |
| **REAL** (8 against 1) | **1.126x** | **8 of 10** | 0.985 - 1.338x |

**Two things had to be built into it before its null was honest, and its own null found both.** A
first version with a fixed A-then-B order and no warm-up read **1.146x, 3 of 3, on a null where both
halves were the same setting** - because `g.step` has just been wrapped and V8 has not optimised the
wrapper, and because the parked fleet is still filling in. Whatever is drifting always lands on
whichever half goes first. It now throws one pair away and alternates the order, which is the same
argument `simpairs` makes for interleaving two worktrees instead of running them in turn.

Its median is lower than `simpairs`'s 1.252x, and the reason is in its own output: **a parked car is
a full physics body and they accumulate.** The fleet grows from 48 bodies a step to 68 over the two
minutes the run takes, as `parkTick` fills in every `vehicle` item within 211 m, and not one of them
is ever coastable. Over the first eight reps (48-66 bodies) every ratio is 1.06x or better, median
1.16; over the last two (67-68 bodies) they are 0.985 and 0.987. **How much this change is worth
depends on how much of the fleet is standing still**, and anybody quoting one number for it should
say which.

### The count, which no machine can flatter or slander

`tools/farcars.mjs` counts **full body steps per body per simulation step** - `game.js step()` calls
`this.terrain(a,h)` once for every ground body it runs a full step on, so wrapping that one method
counts exactly the bodies that paid. It is a ratio of two counts, so it reads the same on a loaded
Mac, a quiet one and Robert's phone:

| driving out 170 m and back, 1,380 frames | |
|---|---|
| as shipped | **0.726 - 0.737 full body steps per body per step** |
| `farCoast` at the top of its range | **0.9998 - 1.0002** |
| frames in which a car on the cheap update was on screen | **0 of 1,380** |
| cars left out of sight for 4 s or more | drove **92-118 m median at 8.7-10.2 m/s**, all of them on road |

**27% of the per-body sweep is gone and 20% of the simulation's time with it** - the gap between the
two being the part of `g.step` that is not the per-body sweep, and the cheap update's own cost.

### The parked cars are the next thing in this number, and nobody has looked at them

Counted in the running game while driving: of **53-55 bodies** the simulation steps, **23-26 are
parked cars** - vehicles spawned from the world's own `vehicle` items, standing still, each paying
for its ground, its four wheel samples, its suspension pose, its deck search, its weather contact and
two collision sweeps, 120 times a second, for ever. They are not in this change's scope because
`keep()` holds them to 134 m, which is inside anything the player can see, and a parked car you can
see is one you can crash into. **But a motionless body whose wheels are on ground that cannot move
does not need a suspension solve at all**, and that is a bigger population than the far traffic this
section is about.
