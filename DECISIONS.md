# Open decisions for Robert

Everything here is **measured and costed**. None of it is a question about what is broken — it is
work where the choice is yours, not mine. Each one says what it would buy, what it would cost, and
what happens if you do nothing.

Nothing here is blocking anything else. The game is in a working state. Counted by `tools/suite.sh`'s
own rule on 2026-12-31 there are **263 checks** (`tools/railshore.mjs` added that day, green); the one
red is item 1. The "260" this line used to carry was stale — it was never re-counted as checks were
added, so it is now derived by the same rule the suite uses rather than written down again.

---

## 1. The level quay — the one red check

**What it is.** `geography` asks that there be no long stretch of ordinary road that never changes
height, because dead-flat road is a sign the ground has stopped being terrain. It has found one: a
**410 m waterfront quay**, which is level because a quay is level.

**Why it is still open.** Three routes, all costed, and none is cheap:
- Two terrain fixes, each of which breaks something else that is currently right.
- An exemption for quays — **ruled out by measurement**: no version of it covers this stretch without
  also covering about a tenth of the entire street network, which would permanently hide a class of
  bug that has already happened once.

**The real cause**, found while costing it: the bay is a dead-straight, one-chunk-wide channel, so the
road beside it has a constant distance to water and cannot rise or fall. That is item 4.

**If you do nothing:** one check stays red and everyone has to remember why.

---

## 2. The airfield fix spent most of a safety margin

**What happened.** Siting airfields only where the land can hold one removed **15.6% of every road
cliff in the game** and left it with more working airfields than before (12% fewer places called an
airfield, a third more that are actually flat).

**What it cost.** The game has a rule that cities should lead countryside by at least 12 points. That
lead was 14.2 and is now **12.8**.

**Worth knowing:** it was **21** when that rule was written. The world has been drifting toward
countryside for weeks; this change is not what thinned the margin, but it is what makes it thin
enough to notice. There is no cheaper way to pay — the fix already keeps every eligible site.

**The decision:** is 12.8 against a bar of 12 comfortable, or should the bar itself be re-thought now
the world is a different shape?

---

## 3. The railway runs down a 1-in-1 hillside into the water

**What it is.** For the last 200 m of every run, the line descends a slope no railway could climb.
**60 of 372 rail chunks are steeper than 20%, the worst is 100.2%.** (It was 59 and 103.8% before the
shore gate of item 5 went in: bringing the formation down to the water takes the worst chunk down and
puts one more over 20%, because at the shore the line now follows the land instead of standing on
fill. Both measured the same day, on the same tree, by `tools/rail.mjs`.)

The track itself now holds together at any gradient, and the check can see all of it — that is fixed.
What is not fixed is the line being there at all.

**Why it is yours.** Making it sane needs a viaduct or a tunnel, and this railway has neither. That is
**new scenery, not a repair**, and nobody asked for it. Say the word and it becomes a real job.

---

## 4. It is not the bay. It is how wide a road is levelled, against how close the streets are.

**This item used to say the bay was the largest single source of cliffs, at 82%. That was measured
correctly and it pointed at the wrong thing.** Re-derived on 2026-12-31 against the current world:

- **82% was proximity to the LATTICE, not to a channel.** Every ninth column is where a channel *may*
  be; the sound, the ocean, the districts and the preserve take many of those columns first, and the
  hilly biomes put their channel on every eighteenth. Counting only columns that really are a
  channel, it is **58%**, not 82%.
- **A road running ALONG the bay's lip is 111 of 1,989 samples — 5.6%.** The rest of what is near a
  channel is a road **crossing** it (646), an airfield (255) or a rail formation (144).
- **The bank is not what is steep.** With the road-levelling knob at 0 (`TUNE.roadFlat`, the slider
  you already have) the bay's west bank at seed 4242 is a steady **33–35%** from the street down to
  the water — under the ceiling. Shipped, the same ground reads 21%, then **88%**, then a level quay.

**What is actually happening.** A road is levelled across its width by reading the shore mask at the
road's centre line. That bench reaches **14.5 m** either side. Where a diagonal avenue runs parallel
to a grid street **16 m** away — which is ordinary in Downtown — two 14.5 m benches meet across a
16 m gap and leave no ground at all for the bank between the two terraces, so the 5.5 m they differ
by falls in whatever is left. The 88% is that. **The level quay of item 1 is the same mechanism seen
from the other side**, which is why they have always moved together.

**Why nothing was changed here.** Three levers were tried and measured, and all three only move the
step rather than remove it: widening the gate (87.8% → **80.8%**, the step moved 2 m and stayed),
narrowing it (sharper), and teaching the bench where the diagonal's centre line is (then *both*
streets are level at their own heights and the step sits on the watershed between them).

**The decision, and it is a real one.** The fix is to make the bench's reach give way to how close
the next street is — which changes the ground under **every road in the world**, not just at the
water, and will move `geography`, `heights`, `crossfall`, `cutfill`, `notflat` and the composition
margin together. That is a session of retuning, not a patch, and it is worth knowing before it starts
that it is **the same job as item 1**. The arithmetic is in `GEOGRAPHY.md`, "The bank is 33%. The
cliff is the road bench's gate."

**What did get done:** the rail formation's missing shore gate, item 5's first row — 1,989 → 1,923
over the ceiling world-wide. See `AUDIT.md`.

---

## 5. Three smaller pieces, each costed and each its own job

| | what it buys | why it was not just done |
|---|---|---|
| ~~**A shore gate for the railway's earthwork**~~ **— done, 2026-12-31** | it was 120.0% at seed 7 440,-1432, not 157%; now **41.8%**, and **1,989 → 1,923** over the ceiling world-wide | `railGround` had no shore gate where the airfield has one. `tools/railshore.mjs` now holds it, and `tools/rail.mjs` — run against the fault on purpose — came back **green**, so nothing was guarding it |
| **`roadworthy()` on airfield surfaces** | 59 fewer bad road samples, free | on a graded field it bites **the pavement** — an apron with grass through the middle is not a better airfield than a steep one. Doing it honestly means cutting the runway into drivable stretches, which changes how the place reads |
| **One shared rule for where the water is** | removes a class of bug rather than an instance | the canal and river decide this with arithmetic nothing else can call. The boats now work around it safely and a check watches for the two disagreeing |

---

## 6. 60 fps on a phone — the median is solved, the tail is the question

**Where it started.** 12 fps on a phone. **Where it is now:** **57.5–58.5 fps** at a 6x throttle,
three runs on a quiet machine. That is 4.8x, and the median is within half a frame of 60.

I also owe you a correction: I told you 60 fps was unreachable on a phone-class device. That was true
when measured and is not true now — it rested on the simulation costing 694 ms of every second, which
has since roughly halved.

**What actually did it.** The game was building street life in a **114.9 m radius around a picture
that reaches 52 m**. Only 19.8% of those boxes ever landed on screen. Four fifths of the people,
bins and benches in the world were being built every frame for nobody.

**What is left, and it is the half you asked for.** You said *smooth* 60 at all times, and that is a
statement about the worst frames, not the typical one:

```
  median      17.4 ms   =  57.5 fps     essentially there
  1 in 20     24.4 ms   =  41 fps       a visible hitch
  1 in 100    27-41 ms
  worst       40-51 ms
```

**The median and the tail are different problems**, and every remaining idea on the costed list is
median work. Those figures are also all taken **parked** — the spikes that matter happen while you
are driving and the world is filling in ahead of you. That is being measured now.

**The decision, when it comes:** the two biggest remaining levers are dropping the physics rate and
letting traffic stop behaving when it is out of sight. **Both change how the game behaves, not just
how fast it runs**, so neither is mine to take. If the tail cannot come down without one of them, I
will bring you the trade with the numbers rather than quietly spending it.
