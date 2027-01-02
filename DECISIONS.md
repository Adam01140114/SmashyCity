# Decisions

Robert, 1 Jan 2027: *"i dont want anything waiting on me ever, make the decisions yourself using your
best judgment."*

So this file is no longer a list of questions. It is a record of what was decided, by me, and why —
kept so the next person can see the reasoning and overrule it, rather than rediscover it.

**Every item that was waiting on Robert has been decided and closed.** Three of the five turned out not
to need the change they were filed for: they were the measurement being wrong, not the game.

---

## 1. The level quay → it was a contour road, and the check was wrong  · CLOSED

**Filed as:** a 410 m dead-level road at `-3408,-1986` on seed 413; the one red check in the suite.
Diagnosed twice before, both times wrongly — first as a waterfront quay, then as "the road bench
meeting a channel bank", with a fix described as moving *the ground under every road in the game*.

**What it actually is.** `hydro()` there returns `{z:0,wet:0,bank:0}` — no watercourse at all, just
the sea datum. `baseHeight()` along the line varies 0.61 m and `ground()` varies 0.61 m, so **the road
flattens nothing**; the height field is already level along that axis. A transect *across* it reads
15.0 m, 0.04 m and 12.6 m inside 300 m. The land falls to the sea on one side and climbs on the other.
It is a road on a bench, running along the contour.

**Decided:** the test asks the road and should be asking the land. GEOGRAPHY.md licenses this in the
paragraph under its own scale table — *"some stay level while the land around them does the work."* A
level stretch is now withdrawn only where the ground perpendicular to it, out to 120 m, moves at least
the 4 m the standard asks for, **at its thinnest station**, ignoring anything under water and only
where half the probes found land. That is a measurement added, not one removed.

**I got it wrong once on the way**, and it was my own reasoning rather than an inherited claim: I first
wrote an exemption for land "too low to hold a wave". Land near water can always rise — closeness to
the sea prevents relief *downward* and nothing else. The cap caught it at 18.4% against 6%, but a cap
catching a bad argument is luck, not design.

**Cost to the world: nothing.** No terrain changed. Exemption reach 0.78 km, 0.5% of the 165 km walked.
All 90 over-limit windows in the world are contour roads with 6.9–8.9 m of land beside them; told to
judge at 140 m instead of 300, the predicate **refuses 99 of 1,617 candidates** and fails at 236 m — so
it discriminates rather than excusing whatever it is shown.

## 2. The composition margin → the number was never real  · CLOSED

**Filed as:** "cities lead countryside by 12.8 against a bar of 12, and it was 21 when the rule was
written — is the bar still right?"

**The bar is fine. The number was measured through an aliased sweep and had never been true.** The
check stepped `i+=3` over a world whose bay, canals, rivers and railway all sit on `mod(i,9)`, so it
had never sampled one of them. True figures: cities 45.2% not 49.8%, margin 9.9 not 12.8 — **both below
their own bars**, green for weeks. Full account in AUDIT.md, *"A stride is not a free parameter in a
world made of periods"*.

**Decided:** read every chunk, judge ten seeds on the **worst** of them (seed 413 was the fourth worst
of ten — the check was protecting a better world than it reported), and move Bluewater Bay out of
`WATER`. A bay chunk is 48 m across with an 11 m channel, a beach either side, a street along each edge
and a bridge over it; you drive the length of one. The third rule says in so many words *"that much of
it is not drivable"*, and a bay chunk is. The file had already set that standard itself when it moved
Canal town and Dry lake out for the same reason.

**With the measurement honest the world needs no change:** worst of ten seeds is 49.5% cities, 35.7%
countryside, 14.8% water, margin 13.8. Every bar clear on every seed.

**The bar stays at 12.** Robert asked for cities to be the main environment *and*, later, for large
open nature to escape the police into. If the margin ever does get thin, take it from **water**, not
from countryside — the failure message says so in place of leaving it to taste.

## 3. The railway down a 1-in-1 hillside  · DECIDED — build the wall

55 of 348 rail chunks steeper than 20%, and embankments sitting on country that falls faster than the
declared batter can follow inside the corridor. `city/rail.js` already draws a retaining wall where a
*cutting* is tight, and nothing at all on the fill side.

**Decided: a fill-side retaining wall, not a viaduct.** The wall reuses a model vocabulary the file
already has, and the ground code already names this case in its own comments. A viaduct is new scenery
nobody asked for. Both halves have to land together — the ground must know a wall is there so the fill
face can stand near-vertical, and the model must draw it. A wall with the old ground under it floats;
ground shaped for a wall that is not drawn is a cliff.

## 4. The bay  · CLOSED, subsumed

Filed as "82% of road cliffs are near a bay channel", corrected once to 58% against real water, and now
closed entirely: the classification that followed pointed at the road bench, and item 1 shows the road
bench was never the fault either. Nothing here is outstanding.

## 5. `roadworthy()` on airfield surfaces  · DECIDED — pavement is not street

**Decided:** an airfield surface is not an ordinary street, and the answer is **not** to cut the runway
into drivable stretches. The runway, taxiway and apron stay fully drivable by car — a hard requirement,
since players drive onto them — but they come out of the population that measures whether *ordinary
road* is drivable, because the street budget was never written for them. The airfield's surrounding
**ground** is held to `roadworthy()` like everywhere else. The exclusion is metered and capped,
following the `FLAT_BY_DESIGN` pattern in `tools/geography.mjs`.

## 6. The 60 fps tail  · DECIDED — far traffic stops paying full physics

The median is solved: 12 → 57.5 fps on a phone at a 6× throttle, worst driving frame 262 → 148 ms.
Three ways to close the tail were costed — spreading a chunk mesh over frames (**Robert ruled this
out**: pop-in in front of the car), 60 Hz physics (changes the feel, risks tunnelling), or stopping the
far-away cars.

**Decided: the far cars — but they are not frozen.** A car the player cannot see keeps advancing along
its route on a cheap kinematic update at a reduced rate; it stops paying for suspension and collision
out of sight, not for existing. Traffic still behaves, and is where traffic would plausibly be when you
come back. The radius comes from the existing culling distance rather than a guess: a car on screen
always gets the full step.

---

## The thread running through three of these

Items 1, 2 and 4 were all filed as faults in the world. All three were faults in the **measurement**,
and two had been green for weeks while the thing they measured was broken. The cost was not only the
bugs: three separate reports and one open decision put to Robert were built on a number nobody had ever
measured.

`tools/alias.mjs` now finds that class of fault mechanically, and found **20 more sweeps already blind
to part of the world** — mostly blind to the rows where level crossings are, which is exactly where
verges and buried items go wrong. AUDIT.md has the account.
