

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

**So: hash chunk indices however you like, but anything keyed on a position in metres goes through
`mix()`.** This cost a session: chimney smoke appeared on 37% of houses (whose positions are
irregular) and 0 of 76 cabins (which sit on a grid), and the first two attempts to fix it - calling
the sample pathological, then adding a mixing multiply - both failed.

## When you cannot see the thing you just added

Twice in one session a detail was added, looked for, and not found - and the two cases needed
opposite fixes:

| what was wrong | the fix |
|---|---|
| **not drawn at all** - a branch never fired, a type name was wrong, the rule pointed at the wrong noun | fix the rule |
| **drawn and invisible** - it is there, in a colour or at a size that cannot be told from its surroundings | fix the colour or size |

Guessing between them wastes a tick, and a screenshot of nothing looks identical either way.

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
