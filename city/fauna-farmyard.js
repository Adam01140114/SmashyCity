// The farmyard - goats on the old country's walls and broken ground, and a line of geese on a bank.
// (city/fauna.js is the shape of this work; city/fauna-herds.js is the worked example.)
//
// THE FARMED COUNTRY ALREADY HAD TWO ANIMALS AND THEY BOTH IGNORE YOU. fauna-herds.js puts sheep on
// every medieval zone but the river and Friesians on the polder, both on `n%4===1`, and both of them
// stand still with their heads down whatever drives past. That is right for what they are - the deer
// are the thing that moves, so the sheep and the cattle have to be the thing that does not - but it
// means the whole of this landscape reads the same way from a car. These two are chosen against that:
//
//   GOATS GO UP. Nothing else in this game stands on top of anything. A goat on the capstones of a
//   dry stone wall is a silhouette against the sky at the exact height your eye is already at, and it
//   is the one animal here you meet at windscreen level rather than down in the grass. So the goats
//   are not on the flat pasture the sheep have - they are on the broken ground of the fields, the oak
//   wood and the castle, and on the walls that are already standing there.
//
//   GEESE LOOK BACK. Every other farm animal in this world is scenery that happens to breathe. A
//   flock of geese is the one that reacts: `s.hitNear` in the context is true when a car is within
//   80 m of this chunk, and at that the whole line's necks come up, the wings come half out and the
//   file breaks. At 40 m/s that is about two seconds' warning, which is long enough to read and
//   short enough to feel like you caused it.
//
// WHAT EACH PREDICATE LEAVES OUT, AND WHY - the part of fauna-herds.js worth copying.
//
// GOATS: 'Fields', 'Oak wood', 'Castle' and 'Orchards', on n%4===3.
//   * n%4===3, NOT 1. The sheep (`flock`), the cattle (`cattle`) and the generic deer (`herd`) are
//     all on n%4===1, and the chain is asked in order, so a goat on residue 1 in a medieval zone
//     would simply never be reached - fauna-herds.js is ahead of this file in CHAIN. Nothing would
//     error and nothing would look wrong in the diff; the goats would just not be in the game. That
//     is the failure city/fauna.js and tools/faunasplit.mjs exist to catch, and the cheapest way to
//     not have it is to not share a residue with the file in front of you.
//   * 'River' is left out. It is the medieval water column - the staithes and the rowing boats are
//     in it (city/chocolate.js) and the middle third of the chunk is the river itself.
//   * 'Village' is left out, and that is the one real omission. A goat tethered on a village green
//     would be lovely, but a village chunk is half-timbered houses, market stalls, a well and banners,
//     and a fauna painter has no `clear()` to place against the way city/verge.js does - it would be
//     a goat standing inside somebody's front room about a third of the time. The geese below DO
//     clearance-test, because their line is long enough to be worth saving; four goats scattered off
//     a hash are not, so they stay out of the built chunks entirely.
//   * 'Orchards' is in: it is the one zone outside the medieval family that is genuinely browsing
//     country on a slope (world.js: "mid slopes, gentle - fruit grows on a hillside, not on a cliff"),
//     and a goat in an orchard is what a goat is for. It has no dry stone walls, so the goats there
//     are the ground half of this - which is the point of reading b.items rather than assuming.
//   * 'Peach Hollow' is NOT in, and not by oversight: it is a region name out of city/mesa.js used
//     for signage and birdsong, never a value of b.zone, so a branch for it would be dead code.
//     (Swept: 2,809 chunks of seed 413, no chunk has b.zone==='Peach Hollow'.)
//
// GEESE: 'Canal town', 'Grand canal', 'River' and 'Polder farm', on n%4===2.
//   * n%4===2 for the same reason - residue 1 in these zones is already the cattle and the deer.
//     Residue 3 is the goats above; the two never share a zone either way, but keeping them on
//     different residues means neither can be made unreachable by someone widening the other.
//   * 'Tulip fields' and 'Windmills' are left out. They are dry: the tulip fields are beds the whole
//     way across (city/ground.js) and the windmill chunks are the cattle's pasture. Geese away from
//     water are just ducks that got big.
//   * 'Polder farm' is in and draws nothing in the swept window of seed 413, because that window
//     happens to contain no polder chunk at all (54 windmill-country chunks: 21 Canal town, 18 Tulip
//     fields, 9 Windmills, 6 Grand canal, 0 Polder farm). It is a real zone - WIND in world.js picks
//     it one time in six - and the farmyard is the other half of what geese are about, so it stays.
//     tools/faunasplit.mjs only asks that the CLAIM draws somewhere, which Canal town sees to.
import {MEDS,WINDS} from './world.js'
import {CH} from './hydrology.js'

// WHERE THE WATER IS, ASKED RATHER THAN ASSUMED. city/hydrology.js already holds the one table that
// says which strip of a chunk is a watercourse - {band:[a,b],axis:'u'|'v'} - and it is the table the
// ground, the surface and the boats all read. Geese have to stand on the BANK and not in the canal,
// so they read the same table instead of carrying a second copy of the same two numbers: widen the
// Grand canal tomorrow and the geese step back with it. GAP is how far behind the water's edge the
// line waddles - far enough to be on grass, near enough that the water is behind them in frame.
// 1.4 m, which is close - and it has to be. A canal town's QUAY is only about three metres wide: the
// gable house fronts stand at v 18 and the water starts at v 21.4 (city/canal.js TOWNV, TOWNHALF),
// so a line of geese 3.4 m back from the water is a line of geese in somebody's front room. Measured
// at 3.4: one of seven birds on a clear spot in every canal town chunk in the swept window. Geese
// stand at the water's edge anyway, which is the reason this is right rather than merely tuned.
const GAP = 1.4
// HOW FAR A BIRD EVER GETS FROM ITS PLACE IN THE LINE: the slow drift of the whole file plus the step
// it takes when a car alarms it. One constant, used BOTH to move them and to clear the ground they
// will move over, so the drift cannot be widened without the clearance test widening with it - which
// is the only way a goose can never appear or vanish halfway through a startle.
const DRIFT = .55, SPLAY = .45, WANDER = DRIFT + SPLAY
// The polder has no entry in CH, because its water is not a watercourse: it is the pair of drainage
// ditches city/ground.js paints across every polder and windmill chunk at v 16 and v 32. Written in
// the same shape as a channel so the bank arithmetic below is ONE piece of code rather than a special
// case - the two ditches are the two edges of the strip, exactly as the two banks of a canal are.
const POLDER = {band: [16, 32], axis: 'v'}
// How far apart the birds stand in the file, and how many of them. Seven at 1.72 m is a line about
// eleven metres long, which is most of the clear length of a canal town's quay.
const FILE = 7, STEP = 1.72

// THE TOP OF A DRY STONE WALL, which is the one number a goat standing on one depends on.
//
// Not drawnTop() from city/models.js: that is a BOUNDING height for the whole 6 m run and includes
// the full fall of the ground under it, so on a level wall it is 1.53 m where the stones are 0.92,
// and a goat placed on it floats half a metre in the air. The wall is drawn by vergeModel() in
// city/verge.js as two courses of stones with a course of capstones set on edge across the top at
// local z(t)+0.82, each about 0.10 thick - so 0.92 above the item's own base, at the point along the
// wall where you are standing, plus that point's share of the run's fall.
//
// `rise` is the item's own field: groundAt(fy+3) - groundAt(fy-3), the fall across the whole 6 m, so
// a point t metres from the middle is rise*(t/l) up it. tools/farmyard.mjs measures the gap between
// a goat's feet and the stones under them and fails if it ever opens past 6 cm, so this is a number
// being enforced rather than a number somebody typed.
const COPE = .92
const capstone = (o, t) => o.g + (o.rise || 0) * (t / (o.l || 6)) + COPE

// A dry stone wall this chunk actually has, or null. b.items is the list of what the world REALLY
// placed - a wall is only there on chunks city/verge.js found room for one on, which is most of the
// medieval ones and none of the orchards - so it is looked up rather than assumed, and a chunk with
// no wall simply gets the ground half of the herd.
//
// Only a run laid along y: `rise` is measured along y by verge.js, and every drystone in the world is
// placed with w .52 and l 6, so the long axis IS y. A hypothetical one laid the other way would have
// its fall applied down the wrong axis, so it is skipped rather than guessed at.
const wallIn = (b, n) => {
 const runs = []
 for (const o of b.items || []) if (o.type === 'drystone' && !o.gone && o.l > o.w) runs.push(o)
 return runs.length ? runs[n % runs.length] : null
}

// Is there room to stand here? The geese line is 11 m long and crosses whatever the chunk already
// carries - mooring posts, a moored cruiser, the willow column, a house front - so each bird asks,
// the way city/verge.js's clear() does for everything it places. A blocked one is simply not drawn;
// a file of five geese reads as a file of geese exactly as well as seven does.
const free = (b, px, py, r) => {
 for (const o of b.items || []) {
  if (!o.block || o.gone) continue
  if (Math.abs(o.x - px) < (o.w || 0) / 2 + r && Math.abs(o.y - py) < (o.l || 0) / 2 + r) return false
 }
 return true
}

// Written as the FAMILY less what it leaves out, not as a list of four names: MEDS and WINDS are
// where world.js says which zones these countries have, so a zone added to either arrives here on
// its own. 'Castle', 'Fields' and 'Oak wood' is what MEDS is once the river and the village are out;
// 'Canal town', 'Polder farm' and 'Grand canal' is what WINDS is once the dry half of it is.
const GOATY = z => (MEDS.includes(z) && z !== 'River' && z !== 'Village') || z === 'Orchards'
const goats = (b, n) => b.rural && GOATY(b.zone) && !b.valley && !b.mil && !b.hw && !b.hw2 && !b.bw
 && !b.over && !b.lake && !b.trail && n % 4 === 3
const BANKSIDE = z => (WINDS.includes(z) && z !== 'Tulip fields' && z !== 'Windmills') || z === 'River'
const geese = (b, n) => b.rural && BANKSIDE(b.zone) && !b.valley && !b.mil && !b.hw && !b.hw2 && !b.bw
 && !b.over && !b.lake && !b.trail && n % 4 === 2

// Coats. Goats are not one colour the way a Friesian is - a hillside of them is piebald, and that
// mixture is half of what tells them from the sheep two fields over, which are all one cream.
const COATS = [0xe6e0d2, 0x8b6a47, 0x3b3630, 0xc3a584, 0x6f5a46]
const HORN = 0x6b5f4e, HOOF = 0x4a443c, MUZZLE = 0xd9cfbd

// ONE GOAT, so the four of them are one shape drawn four times rather than four shapes that drifted.
//
// What has to survive being passed at 40 m/s, in order: the HORNS, two swept back flat over the neck
// where a sheep has none and a deer's branch upwards; the BEARD under the chin; and the TAIL cocked
// UP, which is the quickest tell of all - every other animal in this game lets its tail hang.
// `rear` draws the same goat up on its hind legs with its forefeet on the wall: the rump stays down,
// the chest and neck step up, and the forelegs stand vertically up the face of the stones. It is the
// SIDEWAYS REACH to those forefeet, in metres and signed, not a flag - a goat reared against a wall
// has its feet ON the wall, and the caller is the only thing that knows which way the wall is and how
// far off it the animal is standing. 0 is a goat with all four feet on the ground.
//
// `tilt` is the fall of whatever it is standing on, in metres per metre along +v - the share of a dry
// stone wall's own `rise` under THIS goat. Every box takes its own place on that slope, so a goat on a
// wall that drops a metre over its six stands ALONG the wall instead of half in it and half above it:
// four hooves on the stones rather than an average of four. Without it, three of the forty-six walled
// chunks in seed 413 had part of a goat 3.4 cm inside the stones - every one of them a steep run, and
// tools/farmyard.mjs is what says so.
function goat(put, a, v, h, col, t, i, face, rear, tilt) {
 const sway = Math.sin(t * .9 + i * 1.9) * .022          // weight shifting from one side to the other
 const graze = Math.sin(t * .37 + i * 2.2)               // head down in the grass, then up for a look
 const head = rear ? 1.24 : graze > .4 ? .88 : .26
 const rump = rear ? .42 : .46
 const chest = rear ? .78 : .5
 const up = rear !== 0
 // every box in the goat's own frame: dz is above the ground under the GOAT, and dv its own share of
 // the slope is added here so no part of the drawing can forget it
 const P = (dx, dv, dz, w, l, d, c) => put(a + dx, v + dv, h + dz + tilt * dv, w, l, d, c)
 P(sway, -.22, rump, .42, .5, .44, col)                       // the hindquarters
 P(sway, .24, chest, .4, .54, .42, col)                       // the chest, stepped up to rear
 P(sway, .5, chest + .3, .26, .26, up ? .5 : .3, col)         // the neck
 P(sway, .58, head, .24, .4, .26, col)                        // the head, long and narrow
 P(sway, .78, head + .03, .18, .14, .16, MUZZLE)              // the pale muzzle
 P(sway, .66, head - .17, .09, .11, .19, COATS[2])            // THE BEARD
 for (const d of [-1, 1]) {
  P(sway + d * .11, .5, head + .2, .07, .3, .07, HORN)        // horns, swept BACK
  P(sway + d * .13, .26, head + .3, .06, .24, .06, HORN)      // and their second length
  P(sway + d * .15, .6, head + .1, .13, .1, .07, col)         // ears, out sideways
 }
 P(sway, -.46, rump + .3, .1, .12, .18, col)                  // THE TAIL, cocked up
 // The legs. Rearing, the front pair stands straight up the wall face and the back pair holds the
 // ground; otherwise all four are down and the two on the far side trail a little with the sway.
 for (const d of [-1, 1]) {
  P(d * .15, -.34, .04, .1, .12, rump - .04, HOOF)            // hind legs
  if (rear) P(rear + d * .05, .62, .62, .09, .11, .5, HOOF)   // forefeet up on the stones
  else P(d * .15 + face * d * sway, .36, .04, .1, .12, chest - .04, HOOF)
 }
}

// Geese. White bodies, grey backs and necks, orange bills and feet - a line of seven of those on a
// green bank is unmistakable at any distance where you can see them at all.
const GOOSE = 0xf3f0e7, WING = 0x9aa1a6, NECK = 0x7d858b, CROWN = 0x6f767c
const BILL = 0xe0892b, FOOT = 0xd0792a, TAILF = 0x5f666b

// ONE GOOSE. `alarm` is false going about its business and true with a car inside 80 m: the neck goes
// from down in the grass to straight up and the wings come half out of the body. `rock` is the waddle,
// which is the whole of how a goose moves - a side-to-side lean about twice a second with the weight
// going onto one foot and then the other, and the foot that is not carrying it coming off the ground.
function goose(put, a, v, h, t, i, alarm) {
 const rock = 0
 const peck = alarm ? 0 : Math.max(0, Math.sin(t * 1.3 + i * 2.1))
 const neck = alarm ? .62 : .34 - peck * .26                   // how much neck is above the back
 const lean = rock * .035
 put(a + lean, v, h + .2, .3, .62, .3, GOOSE)                              // the body
 put(a + lean, v - .04, h + .46, .32, .46, .11, WING)                      // the grey back
 put(a + lean, v - .38, h + .3, .17, .17, .12, TAILF)                      // the tail
 put(a + lean, v + .2, h + .44, .16, .17, neck * .6, NECK)                 // the neck, lower half
 put(a + lean, v + .24 + neck * .22, h + .44 + neck * .6, .15, .16, neck * .5, NECK)
 const hz = h + .44 + neck * 1.1
 put(a + lean, v + .26 + neck * .34, hz, .16, .22, .17, CROWN)    // the head
 put(a + lean, v + .42 + neck * .34, hz + .03, .09, .16, .08, BILL)  // the orange bill
 put(a + lean, v + .3 + neck * .34, hz + .06, .17, .1, .05, GOOSE)   // the white cheek
 // THE WINGS, out of the body only when something has alarmed them - which is the whole of why these
 // are geese and not decoration. Half open, not flying: a goose that has seen a car lifts them and
 // shouts at it.
 if (alarm) for (const d of [-1, 1]) {
  put(a + lean + d * .22, v - .02, h + .3, .12, .5, .22, WING)
  put(a + lean + d * .3, v - .14, h + .42, .1, .3, .14, GOOSE)
 }
 for (const d of [-1, 1]) {
  const lift = rock * d > 0 ? .07 : 0                                      // one foot up, then the other
  put(a + lean + d * .09, v + .04, h + .02 + lift, .07, .09, .2 - lift, FOOT)
  put(a + lean + d * .09, v + .12, h + .02 + lift, .11, .14, .04, FOOT)     // the webbed foot
 }
}

// CLAIMS: goats geese
//
// Returns the NAME of what it drew (city/fauna.js, and the essay in fauna-herds.js): a boolean cannot
// tell tools/faunasplit.mjs whether a claim ever actually put boxes on the ground, and a check that
// settles for "something in this chunk moved" passes on a dead painter because flags and level
// crossings move too.
export function farmyardFauna({s, g, b, n, G, t, x, y, plain, knocked}) {
 if (goats(b, n)) {
  // FOUR GOATS, and the wall decides what they are doing. A chunk with a dry stone wall in b.items
  // gets one standing on the capstones and one reared up against the face of it; the other two are
  // on the ground at its foot. A chunk without one - every orchard, and the medieval chunks verge.js
  // found no room on - gets four on the broken ground, which is what a goat does the rest of the time.
  const o = wallIn(b, n)
  const side = (n % 2) ? 1 : -1
  // THE FALL OF THE WALL, as a gradient along y: verge.js gives every run a `rise`, the drop across
   // its whole length, measured along the same axis the run lies on. A goat standing on it stands on
   // that slope. The ones in the grass get 0 - the terrain under them falls too, but sampling the
   // ground at each of a goat's fourteen boxes is fourteen height samples a goat and no other animal
   // in this game pays for it; a wall is 6 m long and its fall is a single number already worked out.
  const fall = o ? (o.rise || 0) / (o.l || 6) : 0
  for (let i = 0; i < 4; i++) {
   let a, v, h, tilt = 0, rear = 0, onWall = false
   if (o && i === 0) {
    // ON TOP. The sway is along the wall rather than across it - a goat on a 52 cm wall shifts its
    // feet lengthwise, it does not lean off the side - and it is bounded well inside the 6 m run so
    // it can never walk off the end of the stones it is standing on.
    const tOff = ((n >>> 3) % 5 - 2) * 1.05 + Math.sin(t * .5 + n % 7) * .28
    a = o.x; v = o.y + tOff; h = capstone(o, tOff); tilt = fall; onWall = true
   } else if (o && i === 1) {
    // REARED UP against the face, on whichever side the rest of the herd is. Its forefeet are on the
    // stones, so it stands half a metre off the wall rather than at the foot of it.
    const tOff = ((n >>> 7) % 4 - 1.5) * 1.2
    a = o.x + side * .62; v = o.y + tOff; h = G(g.seed, a, v); rear = -side * .34
   } else if (o) {
    a = o.x + side * (2.1 + (i % 2) * 1.6); v = o.y + ((i * 5) % 5 - 2) * 1.35
    h = G(g.seed, a, v)
   } else {
    // No wall: scattered over the chunk off a cheap hash, the way the cattle are - broken ground, so
    // they are spread rather than in a line or a huddle.
    a = x + side * (7 + ((i * 5) % 3) * 3.4); v = y + 9 + ((i * 7) % 4) * 5.5
    h = G(g.seed, a, v)
   }
   const put = knocked(s, g, b.id + '/goat' + i, a, v, h) || plain
   // Knocked over, a reared goat is on the ground like any other and a goat on a wall comes off it.
   const down = put !== plain
   goat(put, a, v, h, COATS[(n + i * 3) % COATS.length], t, i + (onWall ? 4 : 0), side,
    down ? 0 : rear, tilt)
  }
 } else if (geese(b, n)) {
  // A FILE OF SEVEN ON A BANK. Where the bank is comes out of hydrology.js's channel table rather
  // than out of this file: the band is the water, the axis says which of u and v it is measured in,
  // so the line runs ALONG the water at GAP metres back from its edge, and the polder's two ditches
  // are written in the same shape so there is one piece of arithmetic and not three.
  const ch = CH[b.zone] || POLDER
  const alarm = !!s.hitNear
  // The whole file shuffles slowly up and down its stretch of bank and breaks apart when something
  // alarms it - each bird stepping out from the middle of the line.
  const drift = Math.sin(t * .23 + n % 13) * DRIFT
  // WHERE A BIRD STANDS: `q` is the bank, a line of constant u or constant v, and `along` is how far
  // down that line it is. The file is centred on the middle of the chunk along its own axis.
  const spot = (q, along) => ch.axis === 'u'
   ? [b.x + q, b.y + 24 + along]
   : [b.x + 24 + along, b.y + q]
  // WHICHEVER BANK HAS ROOM, and it is not always the one the hash wants.
  //
  // The Grand canal's near bank is HEDGED: city/verge.js lays the polder's field boundary - a column
  // of pollarded willows - at u 15, which in that zone is the water's own edge (canal.js WATER[0]),
  // so there is no bank on that side to stand a bird on. Measured: every Grand canal chunk the hash
  // sent to the near side drew nothing at all, and the first version of this file shipped three empty
  // ones. The polder has the same problem from the other direction, a farmhouse across the near ditch.
  // So both banks are tried, the hash only chooses between them when both will do, and a flock is
  // never quietly deleted by what somebody else put on the ground.
  const room = q => {
   let c = 0
   for (let i = 0; i < FILE; i++) {
    const [px, py] = spot(q, (i - (FILE - 1) / 2) * STEP)
    if (free(b, px, py, .45 + WANDER)) c++
   }
   return c
  }
  const near = ch.band[0] - GAP, away = ch.band[1] + GAP
  const first = ((n >>> 5) & 1) ? away : near
  const second = first === near ? away : near
  const bank = room(first) >= 3 ? first : room(second) >= 3 ? second : first
  for (let i = 0; i < FILE; i++) {
   // TWO POSITIONS, and the clearance test is on the first of them. `rest` is where this bird belongs
   // in the line; `along` is where it is this instant, drifted and - if a car is near - stepped out of
   // the file. Testing the one it is standing on this frame would have a goose BLINK OUT as it
   // startled, because the step sideways can put it inside a mooring post that its place in the line
   // was clear of: tools/farmyard.mjs caught exactly that - 36 boxes calm and 32 alarmed, a flock
   // that got SMALLER when it was frightened. The radius covers the whole of the wander instead.
   const rest = (i - (FILE - 1) / 2) * STEP
   const along = rest + drift + (alarm ? (i - (FILE - 1) / 2) / 3 * SPLAY : 0)
   const [hx, hy] = spot(bank, rest)
   // A goose whose PLACE IN THE LINE is inside a mooring post, a moored cruiser or a house front is
   // not drawn at all. b.items is what the world really placed, so this is asked rather than
   // designed around. A file of five geese reads as a file of geese as well as seven does.
   if (!free(b, hx, hy, .45 + WANDER)) continue
   const [a, v] = spot(bank, along)
   const h = G(g.seed, a, v)
   const put = knocked(s, g, b.id + '/goose' + i, a, v, h) || plain
   goose(put, a, v, h, t, i, alarm)
  }
 } else return false
 return goats(b, n) ? 'goats' : 'geese'
}
