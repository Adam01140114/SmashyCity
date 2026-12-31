// WHERE A MOORED BOAT ACTUALLY GOES
// ---------------------------------------------------------------------------------------------------
// One function, used by everything in this world that ties a boat up: city/world.js park() for the
// lake, the sound, the ocean, the canals and the rivers, and city/breakwater.js for the coast town's
// marina and its cove. It exists because those two files cannot import each other - world.js imports
// breakwater.js, and breakwater.js is deliberately kept down to one import - and because the rule
// itself must be ONE rule rather than two that drift apart.
//
// THE FAULT IT IS FOR. Every moored boat in this world was placed by a hand-written offset and nothing
// ever asked the world whether there was water under it. Those offsets were right when a boat was 5.6 m
// long and a carriageway's half width was 6.6 m, and both changed: the Sea Ray is 8.6 m now, and the
// 30 December widening took TERRAIN.platform to 14.5, which moved every waterline in the world 3.3 m
// inland with it, because shoreIn() is platform + BEACH and that is where a lake's water begins. The
// offsets did not move. Measured over three seeds: 212 of the world's 626 boat-class hulls had a corner
// on dry land, including every one of the 109 boats in Canal town and 41 of 72 Lake jet skis with all
// four corners on the sand. tools/moorings.mjs saw 42 corners of it, because it swept one quadrant of
// one seed and skipped the jet skis.
//
// WHAT IT PROMISES, AND WHAT IT DOES NOT. Given where the water is, it returns a place NEAR the one
// asked for at which the whole hull floats, or nothing at all. It does not promise to find one: a boat
// that cannot be moored is better missing than standing in a car park, and over the seeds tested not
// one is missing - 626 hulls before, 626 after, every corner of every one of them afloat.
//
// THE CALLER SAYS WHERE THE WATER IS, and it must say so with the same function the game answers
// surface() with - lakeSurface, oceanSurface, bwSurface - or with an expression over the same
// constants, never with a copy of a number. tools/moorings.mjs is what holds the two together: it asks
// World.surface() about every hull in the world, so a predicate that drifts from surface() comes back
// as a named boat in a named chunk rather than as a wrong picture nobody notices.

// How much clear water a moored hull keeps between its end and the water's edge. Not a tolerance on a
// measurement - a boat tied up with its bow touching the sand is aground the first time the swell moves,
// and third.js lays a second water surface 0.08 to 1.4 m above the painted one.
export const MOOR = 1.1

// The footprint of a hull of w x l lying on heading `dir`, as an axis-aligned half-width and half-length
// with the mooring clearance already in it. The berths are square on, so this is exact for them and
// generous for anything at an angle, which is the safe way round.
export const hull = (p, dir = 0, pad = MOOR) => {
 const cs = Math.abs(Math.cos(dir)), sn = Math.abs(Math.sin(dir))
 return [(p.w * cs + p.l * sn) / 2 + pad, (p.l * cs + p.w * sn) / 2 + pad]
}

// A BERTH. `wet(x, y)` answers whether that point is water, in whatever coordinates x and y are given
// in. The hull is tested at its four corners, its four edge middles and its centre - the same nine
// points city/fauna-sea.js afloat() asks about, for the same reason: a point and a rectangle only ever
// disagree at the waterline, which is precisely where a boat is moored.
//
// The search goes OUT FROM where the caller wanted it, a metre at a time in eight directions, so the
// nearest berth wins and a boat stays by its own dock rather than wandering to the middle of the lake.
// `inside` lets the caller keep it somewhere - world.js keeps it in its own chunk, so that a chunk's
// items stay inside the chunk that made them.
export function berth(hw, hl, x, y, wet, reach = 16, inside = null) {
 const fits = (a, b) => {
  if (inside && !inside(a, b)) return false
  for (const du of [-hw, 0, hw]) for (const dv of [-hl, 0, hl]) if (!wet(a + du, b + dv)) return false
  return true
 }
 if (fits(x, y)) return [x, y]
 const RING = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]
 for (let k = 1; k <= reach; k++) for (const [du, dv] of RING) {
  const a = x + du * k, b = y + dv * k
  if (fits(a, b)) return [a, b]
 }
 return null
}
