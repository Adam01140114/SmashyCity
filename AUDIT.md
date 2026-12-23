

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

