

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

