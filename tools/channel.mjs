// TOOL, not a check: the shared instrument the five corridor checks measure a channel with.
//
// WHY THIS FILE EXISTS. canal.mjs, chocolate.mjs, riverside.mjs, lavabank.mjs and icefishing.mjs each
// swept World.surface() across the middle of one chunk and asserted the first water it found equalled
// THAT FILE'S OWN COPY of the band - "the ground puts the bank at u=15 and chocolate.js says 15". Two
// independently written numbers, which is a real test for exactly as long as the two are written
// independently. city/hydrology.js channelAt() is the one statement of where a channel's water is now,
// so deriving those five copies from it would have turned five live assertions into five arithmetic
// identities - green forever, inside a change whose subject was removing duplication. AUDIT.md, "THE
// SIX WAYS A CHECK GOES BLIND" and "The only evidence that settles whether a check was ever able to
// see its own subject".
//
// So the five ask a different question now, and this is what they ask it with: not "where does the
// ground say the edge is" but "how much room has the ground actually left for the thing this file puts
// on the water" - a measurement of the ground against a constant that is NOT the band (a rope's reach,
// a barge's beam, a hut and its hole, a crust plate, a drift's spread, a landing's overhang). Those
// constants cannot be derived from CH, so the assertion stays a comparison of two independent things.
//
// THE FIVE SWEEPS WERE ALSO FIVE COPIES OF ONE PIECE OF ARITHMETIC, AND IT HAD ALREADY BITTEN TWICE.
// Four of them stepped `for(let u=0;u<B;u+=STEP)`, which accumulates: 300 additions of .05 give
// 15.000000000000078, the generator's half-open `u>15` is false there, and the scan sees the water one
// step late. riverside.mjs was red for seven parts in a quadrillion because of it and fixed its own
// copy; canal.mjs, chocolate.mjs and icefishing.mjs still carried the fault, two of them papered over
// with a `+1e-6` on the tolerance. Stepping by MULTIPLYING (k*STEP) is exact at every step that
// matters, and it is written once here.
//
// And because an edge found by bisection is exact to a millimetre rather than to a scan step, these
// measurements are SHARPER than the assertions they replace, not looser. A bisection is ~15 probes
// against the 960 a 0.05 m sweep takes, so it is also about sixty times cheaper per edge, which is
// what makes it affordable to ask at every item in a three-seed sweep instead of once per check.
import {B} from '../city/world.js'

// How fine an edge is resolved. Not a tolerance: a bisection halves the bracket every step, so this is
// the width of the bracket it stops at. 1 mm over an 18 m channel is one part in eighteen thousand.
export const FINE = .001

// EVERY RUN OF ONE SURFACE ACROSS A CHUNK, in the chunk's own coordinates, along u at a given v (or the
// other way round for a channel that lies across v). Returns [{s, a, z}] - the surface, where the run
// starts and where it ends - with `z` the first sample that is NO LONGER that surface, so `z - a` is
// the run's width to within one step. Used where a check needs the whole cross-section (the lava
// river's two stone banks) rather than one run of it.
export function runsAcross (w, b, at = B / 2, step = .05, axis = 'u') {
 const runs = []
 let cur = null
 for (let k = 0; k * step < B; k++) {
  const q = k * step
  const s = axis === 'v' ? w.surface(b.x + at, b.y + q) : w.surface(b.x + q, b.y + at)
  if (!cur || cur.s !== s) { if (cur) runs.push(cur); cur = { s, a: q, z: q + step } }
  else cur.z = q + step
 }
 if (cur) runs.push(cur)
 return runs
}

// THE RUN OF ONE FILL ACROSS A CHUNK, measured to a millimetre. The coarse sweep finds it; the two
// edges are then bisected against the ground, so `a`, `z` and `width` are the waterline itself and not
// the nearest multiple of the scan step. Returns null where the chunk holds none of that fill at all -
// the caller says what that means, because "no water in the river" and "no ice on the lake in summer"
// are different sentences.
export function fillSpan (w, b, fill, at = B / 2, axis = 'u') {
 const runs = runsAcross(w, b, at, .05, axis)
 const run = runs.find(r => r.s === fill)
 if (!run) return null
 const on = q => (axis === 'v' ? w.surface(b.x + at, b.y + q) : w.surface(b.x + q, b.y + at)) === fill
 const a = bisect(on, run.a - .05, Math.min(run.a, run.z - .001))
 const z = bisect(on, run.z, Math.max(run.z - .05, run.a))
 return { a, z, width: z - a, runs }
}

// THE WATERLINE NEAREST A POINT, in metres, looking in one direction. `dir` is +1 or -1 along the axis;
// `wet` is the predicate for "this is the channel" (usually a surface name). Returns the signed
// distance from (x, y) to the boundary - positive outward in `dir` - or null if no boundary is found
// within `reach`. This is what lets a check ask its question AT EVERY ITEM the world placed instead of
// once at the middle of one chunk, which is the third of the six ways a check goes blind: it samples
// where the fault is not.
export function edgeFrom (w, x, y, dir, wet, reach = B / 2, axis = 'u') {
 const at = d => {
  const s = axis === 'v' ? w.surface(x, y + dir * d) : w.surface(x + dir * d, y)
  return typeof wet === 'function' ? wet(s) : s === wet
 }
 const here = at(0)
 let lo = 0, hi = null
 for (let d = .05; d <= reach; d += .05) if (at(d) !== here) { hi = d; lo = d - .05; break }
 if (hi === null) return null
 // bisect between a sample that agrees with (x,y) and one that does not
 for (let i = 0; i < 24 && hi - lo > FINE; i++) { const m = (lo + hi) / 2; if (at(m) === here) lo = m; else hi = m }
 return (lo + hi) / 2
}

// the bracket [outside, inside] narrowed until it is FINE wide, returning the boundary
function bisect (on, outside, inside) {
 let a = outside, b = inside
 if (on(a) === on(b)) return (a + b) / 2
 for (let i = 0; i < 24 && Math.abs(b - a) > FINE; i++) { const m = (a + b) / 2; if (on(m)) b = m; else a = m }
 return (a + b) / 2
}

// THE FIRST CHUNK OF A ZONE IN A WINDOW. Five copies of this loop too, each with its own window, each
// of which went stale the day a biome was added and re-dealt the regions round the origin - "no Frozen
// river chunk found at all", on a seed with 96 of them sixteen columns outside the window. The window
// is the caller's, because each check's sweep bounds are its own; what is shared is the walk.
export function firstChunk (generate, seed, zoneName, i0, i1, j0, j1) {
 for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
  const c = generate(seed, i, j)
  if (c.zone === zoneName) return c
 }
 return null
}
