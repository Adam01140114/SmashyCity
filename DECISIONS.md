# Open decisions for Robert

Everything here is **measured and costed**. None of it is a question about what is broken — it is
work where the choice is yours, not mine. Each one says what it would buy, what it would cost, and
what happens if you do nothing.

Nothing here is blocking anything else. The game is in a working state: 260 checks, 259 green.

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
**55 of 348 rail chunks are steeper than 20%, 20 steeper than 50%, the worst is 103.8%.**

The track itself now holds together at any gradient, and the check can see all of it — that is fixed.
What is not fixed is the line being there at all.

**Why it is yours.** Making it sane needs a viaduct or a tunnel, and this railway has neither. That is
**new scenery, not a repair**, and nobody asked for it. Say the word and it becomes a real job.

---

## 4. The bay is now the largest single source of cliffs in the game

**The number.** Of every remaining road sample too steep to drive, **82% are within 48 m of a bay
column — on 25% of the dry land.** The bay is a dead-straight, one-chunk-wide, sea-level channel down
every ninth column, and almost every cliff left in the world is on its shore bank.

**Why it is not started.** It is coupled to hand-placed routes: a trial that changed the spacing took
one road's gradient from 0.24 to 4.0. It is also the root cause of item 1.

**This is the biggest remaining piece of world work, and it is sized rather than guessed.**

---

## 5. Three smaller pieces, each costed and each its own job

| | what it buys | why it was not just done |
|---|---|---|
| **A shore gate for the railway's earthwork** | the single worst road sample in the world, 157% | `railGround` has no shore gate at all where the airfield has one; same family as item 4 |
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
