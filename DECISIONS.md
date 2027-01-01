# Open decisions for Robert

Everything here is **measured and costed**. None of it is a question about what is broken — it is
work where the choice is yours, not mine. Each says what it would buy, what it would cost, and what
happens if you do nothing.

**The game is in a working state: 266 checks, 265 green.** The one red is item 1.

*Rewritten after a long run of work — three items below moved, and one of them was wrong in the
version you were handed earlier. Corrections are marked.*

---

## 1. The level quay — and it is the same job as the biggest one

**What it is.** `geography` asks that no long stretch of ordinary road be dead flat, because flat
road means the ground has stopped being terrain. It has found a **410 m waterfront quay**, which is
level because a quay is level.

**What changed since you last saw this.** It is no longer a quay problem. Dissecting it found the
real fault: the bank beside a channel is a perfectly drivable **33%**, and what is steep is where the
**road bench** meets it — a ten-metre jump in the shore mask handed back over four metres of road.
Widening that gate was measured: the step moved two metres and stayed.

**The fix is the bench's reach against how close the next street is.** That moves the ground under
**every road in the game**, not just at the water, and will move `geography`, `heights`, `crossfall`,
`cutfill`, `notflat` and the composition margin in item 2 together. It is a session of retuning and
it **subsumes this item** — fix that and the quay goes with it.

**If you do nothing:** one check stays red and everyone has to remember why.

---

## 2. The airfield fix spent most of a safety margin

Siting airfields only where the land can hold one removed **15.6% of every road cliff in the game**
and left it with more working airfields than before — 12% fewer places called an airfield, a third
more that are actually flat.

The game has a rule that cities should lead countryside by at least 12 points. That lead was 14.2 and
is now **12.8**. It was **21** when the rule was written: the world has drifted toward countryside
for weeks, this change is not what thinned the margin, but it is what makes it thin enough to notice.
There is no cheaper way to pay — the fix already keeps every eligible site.

**The decision:** is 12.8 against a bar of 12 comfortable, or should the bar be re-thought now the
world is a different shape? Item 1 will spend more of it.

---

## 3. The railway runs down a 1-in-1 hillside into the water

For the last 200 m of every run. **55 of 348 rail chunks are steeper than 20%, 20 steeper than 50%,
worst 103.8%.** The track itself now holds together at any gradient and the check sees all of it —
that is fixed. The *line being there* is not.

Since you last saw this: **55 of 1,054 embankments (5.2%) sit on country that falls faster than the
declared slope can follow inside the corridor** — worst needs 1-in-2.40 for a 12.7 m drop. A bank
cannot lie back there at any width. The real answer is a **retaining wall on the fill side** (the
model draws one in a tight cutting today and **nothing** on the fill side) **or a viaduct**.

**Why it is yours:** that is new scenery, not a repair, and nobody asked for it.

---

## 4. The bay — CORRECTED, and smaller than I told you

**I told you 82% of the game's road cliffs were near a bay channel. That was wrong and it was my
number.** It measured distance to the **lattice** — every ninth column, where a channel *may* be —
not to water that is there. Many of those columns are taken by the ocean, the districts and the
preserve; the hilly areas put their channel on every eighteenth. **Against real water it is 58%**,
and the 369 samples in the gap sit beside a dry column.

The classification that followed also overturned the shape of it: the bank is fine, the **road
bench** is the fault — which is item 1. **The bay is not a separate job.** What remains of it is
subsumed there.

---

## 5. One piece left, costed, and visible

| | what it buys | why it was not just done |
|---|---|---|
| **`roadworthy()` on airfield surfaces** | 59 fewer undrivable road samples, **at no cost in composition** | on a field that is now graded, the places it bites are **the pavement itself** — an apron with grass through the middle is not a better airfield than a steep one. Doing it honestly means cutting the runway into drivable stretches, which changes how the place reads |

*(The railway's missing shore gate and the shared water rule, both listed here last time, are done.)*

---

## 6. 60 fps — the median is solved, the tail is the trade

**12 fps → 57.5 fps** on a phone at a 6× throttle. I also owe you the correction that I once called
60 fps unreachable; that rested on a simulation bill which has since roughly halved.

Driving, the worst frame went **262 ms → 148 ms**, and the device speed at which the game stops
holding 60 moved from between 3× and 4× out past 4×. **More than half the hitches were the game's
own echo** — a slow frame handed the next one all its catch-up work at once.

**What is left needs a trade, and all three are yours:**

- **Spread a chunk mesh over frames** — that is pop-in in front of the car, which you have ruled on.
- **60 Hz physics** — about 6 ms a frame back, changes the feel, risks tunnelling.
- **Stop stepping far-away cars** — traffic stops behaving out of sight.

At a 6× throttle the work is **1,210 ms per 1,000 ms of real time**. No rearrangement closes that;
one of the three has to give, or the tail stays as it is. **The median is already there.**
