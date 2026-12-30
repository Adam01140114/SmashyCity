// THE ARCTIC AND THE TUNDRA, AND THE ONE PROBLEM THAT DECIDED EVERY ONE OF THESE TEN.
//
// (city/fauna.js for the shape of a fauna file; city/fauna-insects.js for the worked example this
// one follows most closely - the size calibration, the surface() rule and the modulus-of-its-own
// are all lifted from it; city/fauna-snow.js for the wolves and the moose, which are the
// neighbours; city/fauna-herds.js for the reindeer, which were here first.)
//
// WHITE ON WHITE. That is the whole brief and it is not a bug to be papered over, it is the thing
// this country is actually like. The snow these animals stand on is drawn [.93,.955,.99] - a cold
// blue-white, city/distance.js SNOW - and an arctic hare in winter coat is, honestly rendered, the
// same colour. At noon, which is when most people play, a correctly coloured arctic hare on a
// correctly coloured snowfield is NOTHING AT ALL. city/fauna-sky.js's barn owl gets away with white
// because it flies at night, when white is the brightest thing in the world; there is no equivalent
// escape here, because these are daytime animals on the ground.
//
// So every animal below says how it answers it, and the answers are deliberately DIFFERENT answers
// rather than one trick applied ten times. There are four tools in the box:
//
//   1. THE BLUE SHADOW. Snow shadows are blue, properly and visibly blue, which is the one fact
//      about snow that a cube renderer can use. A pale blue-grey slab lying on the snow beside a
//      white animal gives it a ground contact and an outline where its own colour gives it none -
//      and because it is OFFSET to one side rather than tucked underneath, you see the shadow
//      before you see the animal. `shade()` below is the shared helper and seven of the ten use it.
//   2. A DARK ANCHOR ON THE ANIMAL ITSELF. The black ear tip of a hare, the black tail tip of an
//      ermine, the black wing tips of a snow goose, a nose, an eye. A white animal with one black
//      mark on it reads as an animal; a white animal with none reads as a gap in the terrain. This
//      is not a cheat - it is why those marks are the field marks in a real bird book.
//   3. SOMETHING DARK TO BE ON. The owl's post, the raven's carcass, the husky team's sled and
//      harness, the rock a ptarmigan stands on. The dark thing is what you see at two hundred
//      metres, and the white thing on it is what you see at thirty.
//   4. A WARM WHITE, NOT A COLD ONE. The ground is blue-white; every coat in this file is drawn
//      CREAM - 0xece5d2 against 0xedf3fc - which is about a 5% warm shift and is the difference
//      between a shape and a hole. Measured by eye in the game, not asserted: see the note at the
//      bottom about what was looked at.
//
// And two of the ten do not have the problem at all, which is worth saying rather than hiding: the
// LEMMINGS are ginger-brown and the WALRUS is cinnamon, and brown on white is the highest contrast
// available anywhere in this game. They are in the file partly to be the relief from nine pale
// animals - a biome where everything is the same colour is a biome you stop looking at.
//
// ----------------------------------------------------------------------------------------------
// WHERE THE ARCTIC ACTUALLY IS, AND THE ZONE THAT NOBODY HAD FOUND.
//
// `SNOWS` (city/world.js) is what every snow animal before this one used: Snow village, Snowy
// pines, Frozen lake, Ski hill, Frozen river and Mountain. In seed 413 within +-26 chunks of the
// origin that is FORTY-ONE CHUNKS in total, which is not enough country for ten animals - the
// reindeer, the wolves and the moose already have most of it.
//
// 'Snowcap Divide' is not in SNOWS, and it is thirty-six more chunks sitting right there. Measured:
// 89% of its ground is snow (the highest of any zone in the game), it is rural, and it holds 3.0
// placed items a chunk against Ski hill's 28.9 - it is the emptiest snow in the world. city/divide.js
// builds it as the high pass of the river divide and city/groundcover.js already knows it as "HIGH
// SNOW COUNTRY"; what it has never had is an animal. Only city/fauna-birds.js reaches it at all, and
// only through CRAGS for the golden eagle.
//
// It is also 100% `over` and 100% `valley` in that window, which is why this file does NOT exclude
// either flag where city/fauna-snow.js does. Excluding them would have deleted the best half of this
// file's country and nothing would have said so - the same conclusion city/fauna-insects.js and
// city/fauna-birds.js reach about `over` in the woods, and for the same measured reason.
//
// So the country here is SNOWS plus Snowcap Divide: 77 eligible chunks in +-26, and 801 out at +-60
// where the snow regions of seed 413 actually sit.
//
// ----------------------------------------------------------------------------------------------
// THE HASH RESIDUES THIS FILE TAKES. A residue is a shared resource and it has now cost two
// animals: the giant panda drew in 0 chunks of 2,809 because the deer fallback had bamboo, and the
// crow mob fell to 2 because goats landed on its residue earlier in the chain.
//
//   EVERY ANIMAL IN THIS FILE IS ON A DISTINCT RESIDUE OF 13, and nothing else in city/fauna-*.js
//   uses modulo 13 at all. Swept before choosing (grep 'n%' over all fourteen fauna files): the
//   moduli in use are 2, 3, 4, 5, 7, 8, 10 and the whole of 11. 9 was free but has only nine
//   residues and this file needs ten; 13 was free, has thirteen, and is the densest of the free
//   ones - 17 and 19 would have made every animal here a third rarer for no gain.
//
//     n%13===0   arcticHares     n%13===4   ptarmigan     n%13===8   ermine
//     n%13===1   huskies         n%13===6   lemmings      n%13===9   snowyOwl
//     n%13===2   walrus          n%13===7   snowGeese     n%13===12  ravenKill
//     n%13===3   arcticFox
//     (5, 10 and 11 are deliberately left free for whoever comes next.)
//
//   THE ZONES EACH ONE TAKES, written down, because "which residues" is only half the answer and
//   the crow mob is the proof: its residue was genuinely free and the collision was in its ZONES.
//
//     arcticHares  all seven            ermine       all seven
//     arcticFox    all seven            ravenKill    all seven
//     lemmings     all but the two ice zones         ptarmigan  Divide, pines, Mountain, Ski hill
//     snowyOwl     the five open zones  huskies      all but Mountain
//     snowGeese    Divide, Ski hill, Frozen lake, Snow village
//     walrus       wherever surface() says ICE - in practice Frozen lake and Frozen river
//
//   WHAT THIS DOES NOT PROTECT AGAINST, measured rather than predicted. This file is asked LAST in
//   the chain, so everything above it wins a contested chunk, and three claims reach into this
//   country: the reindeer (n%4===1, SNOWS less Frozen river), the wolves (n%4===3), the moose
//   (n%8===6) and the golden eagle (n%7===5, which includes Snowcap Divide and Mountain). A chunk on
//   n%13===3 is still one chunk in four on n%4===1. That is not worth guarding against with a pile
//   of n%4!== clauses - an arctic fox is not rarer for a herd of reindeer being in the next valley,
//   it is simply somewhere else - but it does mean the per-animal counts below are MEASURED after
//   the rest of the chain has taken what it wants, and they are smaller than the predicate suggests.
//
// WHAT EACH ONE ACTUALLY GETS, MEASURED rather than predicted: seed 413, +-26 chunks (2,809 of
// them), through the real chain with everything above this file taking what it wants first. The
// box count is the most any one chunk of that claim draws, over its whole cycle.
//
//     arcticFox    7 chunks,  24 boxes      ermine       3 chunks,  15 boxes
//     arcticHares  7 chunks,  66 boxes      snowGeese    2 chunks, 108 boxes
//     lemmings     5 chunks,  58 boxes      snowyOwl     1 chunk,   18 boxes
//     ptarmigan    4 chunks,  68 boxes      walrus       1 chunk,   36 boxes
//     huskies      4 chunks,  75 boxes
//     ravenKill    4 chunks,  37 boxes
//
// 38 chunks of 2,809 in all. The owl and the walrus are the rare ones and both are honest rather
// than broken: the owl wants the five OPEN zones and loses two of its three near chunks to the
// golden eagle and the reindeer, and the walrus needs ICE, of which there are six chunks inside
// +-26 and 195 out at +-60. Both are above the median rarity of the claims already in this chain
// (panda 1, locustSwarm 1, caravan 2, reindeer 2, moose 2, redPanda 2, coyote 3, fox 3). The snow
// geese are the heaviest claim in the whole game at 108 boxes, just past the starling murmuration's
// 104, and that is the budget they were trimmed to rather than a number that happened.
//
// ----------------------------------------------------------------------------------------------
// AN ANIMAL MAY GAIN BOXES WHEN IT IS RUN OVER AND MAY NEVER LOSE THEM.
//
// tools/faunanan.mjs enforces it and this file broke it: the ptarmigan's feet were wrapped in
// `if(!down&&!lift)`, so a covey a car caught drew 60 boxes against 68 standing. Being run over was
// SHRINKING the bird rather than flattening it. Four other animals in the chain were fixed for the
// same thing the same night - the swan's raised plumes, the magpies' feet, the otter's throat and
// forepaws, and a turkey whose fan folded to fewer feathers.
//
// THE RULE THIS FILE NOW WORKS TO, which is stronger than the check asks for: EVERY CLAIM HERE
// DRAWS THE SAME NUMBER OF BOXES IN THE SAME ORDER IN EVERY STATE - calm, alarmed, airborne, down a
// burrow, sat up, and knocked flat. Measured over 1,200 moments of each claim's cycle in both
// states; all ten are constant. Nothing is ever gated on `!down`; what `down` changes is a
// POSITION or a dimension, never whether a box is emitted.
//
// Three things in this file had to change for that, and two of them were not the one that failed:
//   * the ptarmigan's feet and the hares' hind feet now tuck and travel instead of disappearing.
//   * the ermine was an `if(up>.4){7 boxes}else{14 boxes}` - so for 15% of its life, measured, a
//     sitting-up stoat had no ears and no legs. faunanan is quiet about that one because being hit
//     zeroes the periscope and sends it to the 14-box arm, i.e. it GAINS, which is allowed. It is
//     the same fault wearing a different hat, and the check samples one instance at one moment, so
//     a pose only some animals are in is never looked at. One list of fourteen now, `up` moves them.
//   * the lemmings used to `continue` for the third of their cycle spent underground. That is the
//     subtlest of the three: faunanan drives a car to every box of the STANDING animal, so a
//     lemming that was below ground when the car came through was never passed to knocked() at all,
//     and half a second later it popped out of a flattened colony standing up and untouched.
//     Measured: two of thirteen, every time. They are drawn at the mouth and sunk beneath it now.
//
// THE ORDER MATTERS AS MUCH AS THE COUNT. The checks pair standing against knocked BY INDEX, so a
// box that is skipped shifts every later one and the comparison silently comes apart.
//
// ----------------------------------------------------------------------------------------------
// HOW BIG THINGS ARE DRAWN. Straight off city/fauna-insects.js, which paid for this lesson by
// drawing a field of life-sized butterflies that were invisible: NOTHING IS DRAWN SMALLER THAN
// ABOUT 0.2 M in its largest dimension. A lemming is 12 cm in life and is 26 cm here; an ermine's
// black tail tip is 4 cm in life and is 20 cm here, because it is the one mark that has to carry
// the animal. A bat's body is 10 cm in life and city/fauna-sky.js draws it at 34.
//
// EVERY BOX IN THIS FILE GOES THROUGH knocked(), and every member has its OWN key at its OWN drawn
// position - not one key for the group. A group keyed once at its centre has animals that a car
// standing in the middle of them does not touch. Nothing here calls s.box directly, which is why
// this file is not in the register in tools/drawn.mjs (that scan looks for the literal `s.box(`);
// same as fauna-herds.js, fauna-insects.js, fauna-water.js and six others. Drawing through put() is
// the reason, not an oversight.
//
// AND THE FLEES ARE CAPPED AT 1.2 M, which is the thing this file would otherwise have got wrong.
// Written as "step away from the car, further the closer it is", a flee is a function of distance
// alone - so the animal keeps the same daylight at every distance, a car can never reach it, and the
// knocked() call is dead code in a file whose header promises it can be hit. city/fauna-birds.js
// records exactly this, twice, and measured it: a car at 20 m/s through every square metre of a
// magpie chunk recorded no hit. 1.2 m is inside the 2.58 m half-length of an ordinary car's box, so
// aiming at one gets it. PROVEN, not asserted - a car was driven over every square metre of every
// fleeing claim in this file and the hits were counted; the numbers are in the report.
// ----------------------------------------------------------------------------------------------
import {SNOWS} from './world.js'

const mod=(v,n)=>(v%n+n)%n
const clamp=v=>v<0?0:v>1?1:v

// ---------------------------------------------------------------- where they are
//
// SNOWS plus the Divide, de-duplicated because SNOWS lists Snow village and Snowy pines twice (the
// zone table weights them, city/world.js SNOW) and `includes` does not care but a reader would.
const ARCTIC=[...new Set([...SNOWS,'Snowcap Divide'])]
// The flag policy, once, for all ten. Off the military ground, off both highway corridors, off the
// bridleway and off a trail - a walrus across six lanes of motorway reads as a rendering fault. NOT
// off `over` and NOT off `valley`: see the note at the top, those two are the whole Divide.
const ok=b=>b.rural&&ARCTIC.includes(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.trail
// The open country: no canopy, nothing to hide behind. What an owl hunts over and geese land on.
const OPEN=['Snowcap Divide','Ski hill','Snow village','Frozen lake','Frozen river']
// The high windswept ground, where rock comes through the snow. A ptarmigan's actual habitat.
const HIGH=['Snowcap Divide','Snowy pines','Mountain','Ski hill']
// Flat ground a flock can stand on in numbers. The Mountain is out (it is a slope) and Snowy pines
// is out (geese do not land in a wood); the frozen river is out because 24 m of ice between two
// banks is not a field.
const FLAT=['Snowcap Divide','Ski hill','Frozen lake','Snow village']
// Dry land: everything but the two ice sheets. A lemming does not burrow through a frozen lake.
const DRY=z=>z!=='Frozen lake'&&z!=='Frozen river'
// Somewhere a sled team can run. Off the Mountain, which is the one snow zone with no runnable line
// through it - city/mountain.js gives it a single switchback road and 43.9 items a chunk.
const RUNNABLE=z=>z!=='Mountain'

const arcticHares=(b,n)=>ok(b)&&n%13===0
const huskies=(b,n)=>ok(b)&&RUNNABLE(b.zone)&&n%13===1
const walrus=(b,n)=>ok(b)&&n%13===2
const arcticFox=(b,n)=>ok(b)&&n%13===3
const ptarmigan=(b,n)=>ok(b)&&HIGH.includes(b.zone)&&n%13===4
const lemmings=(b,n)=>ok(b)&&DRY(b.zone)&&n%13===6
const snowGeese=(b,n)=>ok(b)&&FLAT.includes(b.zone)&&n%13===7
const ermine=(b,n)=>ok(b)&&n%13===8
const snowyOwl=(b,n)=>ok(b)&&OPEN.includes(b.zone)&&n%13===9
const ravenKill=(b,n)=>ok(b)&&n%13===12

// ---------------------------------------------------------------- where in the chunk
//
// ASK THE WORLD, DO NOT TRUST AN OFFSET. This is city/fauna-insects.js's hardest-won lesson and
// city/fauna-snow.js's as well, and the two of them are different halves of the same answer:
//
//   * the insects found their fireflies hanging over four lanes of dual carriageway, because a
//     fixed offset from the chunk's near edge lands wherever it lands and half of a hillside chunk
//     in this world is tarmac. Nothing in this repository could have caught it: faunasplit counts
//     boxes, nightlife counts hours, knockdown reads the source, and not one of them knows what is
//     underneath an animal. So: `g.world.surface(x,y)` has to say snow (or ice).
//   * the snow found its moose standing INSIDE a log cabin, because Snow village is the one snow
//     zone with buildings in it. So: score the candidates by how far they are from the nearest
//     placed item and take the roomiest.
//
// This does both at once, for every animal in the file, and it is one function rather than ten
// because a rule for one animal is not a rule (AGENTS.md). Fourteen candidates spread over the
// chunk, off the chunk hash so the spot is the same every time the chunk streams back in; the first
// acceptable one wins unless something is standing on it, in which case the roomiest acceptable one
// does. A chunk with no acceptable ground anywhere in it answers `false` and the painter draws
// NOTHING, which is right: there are no arctic hares in a car park either.
//
// An ALLOWLIST and not a denylist, deliberately - there are a few natural surfaces and twenty made
// ones, the made list grows every time somebody adds a landmark, and a denylist that falls behind
// puts a walrus on a ski jump.
const SNOWY=['snow'], ICY=['ice']
// AND THE THIRD THING, WHICH ONLY THE GAME COULD HAVE TOLD ME: HOW STEEP IT IS.
//
// Snow country is mountain country. The Snowcap Divide is the side of a mountain, the Mountain zone
// is a mountain, and the ski hill is a hill - so a spot that is snow, and is clear of every cabin in
// the chunk, can still be a 25-degree face. Standing a flock of geese on one looks wrong before you
// can say why, and the shadow under it has nowhere flat to lie (see shade()). The fix belongs HERE
// and not in the shadow: pick flatter ground in the first place, for every animal in the file at
// once, rather than teaching ten painters about slopes.
//
// It is a PREFERENCE and not a requirement, deliberately. Some of this country has no flat ground in
// it at all, and an animal that refuses to stand on a hillside would simply vanish from the Mountain
// zone - which is worse than a reindeer on a slope, and the reindeer have been standing on these
// slopes since long before this file. So the score is room minus eight times the fall, the flattest
// roomy spot wins, and if everything is steep the least steep one still gets the animal.
const FALL=[[2.2,0],[-2.2,0],[0,2.2],[0,-2.2]]
// A GROUP NEEDS A PATCH, NOT A POINT, AND THIS IS THE THIRD TIME THE SAME MISTAKE WAS MADE HERE.
//
// Validating the anchor was enough for the arctic fox, which stands on it. It is not enough for
// anything that SCATTERS: the hares sit in 3.4 m lanes over a 9 m patch, the lemmings dig three
// burrows 2.6 m apart, the covey of ptarmigan walks about over 9 m. Measured by asking
// world.surface() under every box the real painter draws, over its whole cycle: 31% of the arctic
// hares were sitting on tarmac, 20% of the lemmings and 14% of the ptarmigan. The anchor was always
// on snow. Every member round it was wherever it landed.
//
// So `spread` is how far the group reaches, and a ring of eight points at that radius is sampled
// and scored. SCORED, not required - a chunk whose only snow is a narrow strip between two roads
// should still get its hares, sitting in the strip, rather than losing them silently. The ring
// dominates the score because being on the right ground matters more than elbow room or a level
// stance, and a claim with spread 0 behaves exactly as it did before.
const RING=[[1,0],[.71,.71],[0,1],[-.71,.71],[-1,0],[-.71,-.71],[0,-1],[.71,-.71]]

// EVERY SPOT THIS CHUNK OFFERS, SCORED, BEST FIRST - and ONE list, used by both of the placers
// below. tools/planted.mjs's own header is about why: a control built out of a second copy of the
// arithmetic measures the second copy. The first version of runAt() took spotAt()'s single best
// answer and then chose a direction from it, and the two decisions fought - measured, the sled
// team's road time went UP from 7% to 13% when the spot got better, because the best patch of snow
// in a chunk is not the best place to START A 44 M RUN from. They have to be chosen together, so
// the candidates are generated once here and each placer picks from the whole list.
function candidates(g,b,n,want,G,spread){
 const R=spread||0, out=[]
 for(let k=0;k<14;k++){
  const a=b.x+6+mod(n*13+k*31,36), v=b.y+6+mod(n*19+k*23,36)
  if(want.indexOf(g.world.surface(a,v))<0)continue
  // THE PATCH: the ground a group actually covers is the ground it wants. Two rings, at the full
  // reach and at half of it, because a doughnut of snow round a roundabout is not a field.
  let good=1, seen=1
  if(R>0)for(const [dx,dy] of RING)for(const f of [1,.55]){
   seen++
   if(want.indexOf(g.world.surface(a+dx*R*f,v+dy*R*f))>=0)good++
  }
  // how far this spot is from the nearest placed item, measured to the item's own footprint rather
  // than to its anchor: a cabin is eight metres across and a snow pole is twenty centimetres
  let near=1e9
  for(const o of b.items||[]){
   const dx=Math.abs(o.x-a)-(o.w||0)/2, dy=Math.abs(o.y-v)-(o.l||0)/2
   near=Math.min(near,Math.max(dx,dy))
  }
  if(near>8)near=8                       // past eight metres, roomier stops being better
  // how far the ground falls across four metres here. G is `()=>0` in the headless checks, which
  // makes every spot perfectly flat there - correct, and the reason the hanging shadow at shade()
  // could never have been found by one of them.
  let lo=1e9,hi=-1e9
  for(const [dx,dy] of FALL){const q=G(g.seed,a+dx,v+dy);if(q<lo)lo=q;if(q>hi)hi=q}
  out.push({a,v,sc:(good/seen)*40+near-(hi-lo)*8})
 }
 out.sort((p,q)=>q.sc-p.sc)
 return out
}

// A GROUP NEEDS A PATCH, NOT A POINT, AND THIS IS THE THIRD TIME THE SAME MISTAKE WAS MADE HERE.
//
// Validating the anchor was enough for the arctic fox, which stands on it. It is not enough for
// anything that SCATTERS: the hares sit in 3.4 m lanes over a 9 m patch, the lemmings dig three
// burrows 2.6 m apart, the covey of ptarmigan walks about over 9 m. Measured by asking
// world.surface() under every box the real painter draws, over its whole cycle: 31% of the arctic
// hares were sitting on tarmac, 20% of the lemmings and 14% of the ptarmigan. The anchor was always
// on snow. Every member round it was wherever it landed.
//
// `spread` is how far the group reaches, and it is SCORED, not required - a chunk whose only snow is
// a narrow strip between two roads should still get its hares, sitting in the strip, rather than
// losing them silently.
function spotAt(g,b,n,want,key,G,spread){
 const slot='arc'+key
 if(b[slot]!==undefined)return b[slot]
 b[slot]=false
 // no world to ask (a stub harness, as in tools/faunasplit.mjs): the middle of the chunk, so a
 // check is never silently empty and a claim is never reported dead when it is fine.
 if(!g.world||!g.world.surface){b[slot]={a:b.x+24,v:b.y+24};return b[slot]}
 const c=candidates(g,b,n,want,G,spread)
 if(c.length)b[slot]={a:c[0].a,v:c[0].v}
 return b[slot]
}

// AN ANIMAL THAT TRAVELS NEEDS A PATH, NOT A POINT - AND THIS WAS MEASURED, NOT ASSUMED.
//
// The husky team runs 44 m along a bearing and the ermine quarters 17 m along one. Taken straight
// off the chunk hash, THE TEAM SPENT 35% OF ITS RUN ON TARMAC and the ermine 26%, sampled over 61
// sled teams and 53 ermines out to +-60 chunks: a sled team galloping down the middle of the
// mountain road, which reads as a bug rather than as wildlife. Exactly the fault
// city/fauna-insects.js records about its fireflies over the dual carriageway.
//
// So the START AND THE DIRECTION ARE CHOSEN TOGETHER - every candidate spot against twelve bearings,
// each pair scored by how much of the path stays on the ground this animal belongs on, with the
// spot's own score as the tie-break. If every pair is bad the least bad one still runs: an animal
// that refuses to exist is worse than one that clips a verge.
function runAt(g,b,n,want,key,reach,G,spread){
 const slot='arcRun'+key
 if(b[slot]!==undefined)return b[slot]
 b[slot]=false
 if(!g.world||!g.world.surface){b[slot]={a:b.x+24,v:b.y+24,ux:1,uy:0};return b[slot]}
 const c=candidates(g,b,n,want,G,spread)
 if(!c.length)return b[slot]
 let best=null
 for(const sp of c)for(let k=0;k<12;k++){
  const ang=mod(n*29+k*30,360)*Math.PI/180
  const ux=Math.cos(ang), uy=Math.sin(ang)
  let good=0,tot=0
  for(let m=-reach;m<=reach;m+=reach/6){
   tot++
   if(want.indexOf(g.world.surface(sp.a+ux*m,sp.v+uy*m))>=0)good++
  }
  const sc=(good/tot)*100+sp.sc
  if(!best||sc>best.sc)best={sc,a:sp.a,v:sp.v,ux,uy}
 }
 b[slot]={a:best.a,v:best.v,ux:best.ux,uy:best.uy}
 return b[slot]
}

// THE NEAREST MOVING CAR to a point. s.threats is what city/reactions.js fills with every car near
// the player doing more than 6 m/s, so a parked car never flushes anything. Lifted from
// city/fauna-birds.js, which is where the shape of this belongs.
function threat(s,a,v){
 let nd=1e9,nx=0,ny=0
 for(const q of s.threats||[]){
  const dd=Math.hypot(q.a.x-a,q.a.y-v)
  if(dd<nd){nd=dd;nx=q.a.x;ny=q.a.y}
 }
 return nd<1e8?{d:nd,x:nx,y:ny}:null
}
// HOW FAR ANYTHING IN THIS FILE GETS OUT OF THE WAY, and the cap is the whole point of it. See the
// header. 1.2 m, away from the car, and nothing in this file is allowed to use a different number.
const STEP=1.2
function dodge(s,a,v){
 if(!s.hitNear)return null
 const th=threat(s,a,v)
 if(!th)return null
 const f=clamp((46-th.d)/28)
 if(f<=0)return null
 const d=th.d||1
 return {f, ax:(a-th.x)/d*STEP*f, ay:(v-th.y)/d*STEP*f}
}

// ---------------------------------------------------------------- the colours
const COAT=0xece5d2        // winter white, WARMED. The ground is 0xedf3fc; this is the 5% that reads
const COATLIT=0xf4eee0     // the lit top of it
const COATDIM=0xd8d0bc     // the shaded flank, which is what gives a white animal an edge
const SHADE=0xa9bacd       // THE BLUE SHADOW a white animal casts on snow
const DARK=0x15120f        // the nose, the eye, the ear tip, the tail tip - the dark anchor
const TIMBER=0x4a3d2e, TIMBERTOP=0x5c4c39                  // the owl's post
const OWLBAR=0x6c6354, OWLEYE=0xe8b722
const HAREGREY=0xc9c6bd                                     // a hare's summer grey, still on its back
const PTARBROWN=0x7a6342, PTARMOTTLE=0x9c8358, PTARCOMB=0xc2342a
const LEM=0xa8722f, LEMDARK=0x5e3c1a, LEMPALE=0xc99a52, BURROW=0x2a241d
const GOOSEPINK=0xd8826e, GOOSETIP=0x1a1a1f
const BLUEMORPH=0x5c5a56, BLUEBACK=0x46443f                 // the blue-morph snow goose
const WAL=0x8a5438, WALDARK=0x6b3d26, WALPALE=0xa8744e, TUSK=0xe8e2cf
const HUSKY=0x4b4e55, HUSKYPALE=0xd9d7cf, HUSKYDARK=0x2b2d32
const SLED=0x6b4f30, SLEDRAIL=0x8a6a44, LINE=0x3a3630, PARKA=0x2f4e63, FUR=0x8d7a5e
const RAVEN=0x0e0e11, RAVENGLOSS=0x24242e, RAVENBILL=0x08080a
const CARCASS=0x6e3c33, RIB=0xd8cfb8, HIDE=0x4a352a

// THE BLUE SHADOW, the shared answer to white on white.
//
// OFFSET, not tucked underneath, and that is the entire trick. A shadow directly below a white
// animal is hidden by the animal and does nothing; a shadow thrown to one side is a dark shape on
// the snow that you see from further away than you see the animal, and when you get close the white
// thing standing beside it resolves. The offset is a fixed bearing because the light in this game
// comes over your left shoulder (city/distance.js works its ground lighting out that way), so every
// shadow in the file falls the same way and they read as one landscape rather than ten accidents.
//
// It goes through put() like everything else: knocked over, `bz-ground` is 0.03, so the shadow
// barely tilts and stays lying on the snow where a shadow belongs.
// A SHADOW LIES ON THE GROUND, AND THE GROUND HERE IS NEVER FLAT. FOUND BY LOOKING.
//
// The first version of this took the animal's own ground height, added 3 cm and drew one flat slab
// at it. Driven to on the Snowcap Divide - which is a 25-degree snow face, because a divide is the
// side of a mountain - the snow geese's shadow was a PALE BLUE PLATE HANGING FIVE METRES OFF THE
// HILLSIDE. Measured afterwards at the same spot: the slab's lowest corner stood 4.98 m clear of the
// ground under it and its highest was 5.14 m inside the hill. It did not look like a shadow, it
// looked like a rendering fault, and it is exactly what AGENTS.md means by the dust plume that
// passed every check it had while drawing a seven-metre cube in front of the car.
//
// Not one check in this repository could have said so. tools/faunasplit.mjs builds the world with
// `G:()=>0`, so in every automated measurement in this file's history the ground was a plane and a
// flat slab on a plane is perfect. The fault only exists where the terrain does.
//
// Two things fix it and both are general:
//   * the ground is sampled under the SHADOW'S OWN MIDDLE, not under the animal 0.4 m away;
//   * a shadow bigger than about a metre is laid as a GRID OF TILES, each one dropped onto the
//     ground under itself, so the whole thing follows the slope instead of spanning it. One tile
//     covers nearly every animal here; only the carcass is big enough to need four.
//
// AND NOTHING IN THIS FILE DRAWS A SHADOW BIGGER THAN IT HAS TO. The snow geese used to share three
// 5.2 m slabs between them - which is how the plate got to be 5 m across in the first place, and it
// was done to save boxes. Thirteen small shadows, one under each bird, cost the same and cannot do
// this. Sharing a shadow is an optimisation that is only correct on a billiard table.
// AND A TILE SITS ON ITS LOWEST CORNER, NOT ITS MIDDLE, which is the second half of the same fix.
// Dropping a flat box to the ground under its CENTRE still leaves its downhill edge in the air -
// measured at 0.70 m on the steepest ground this file reaches, which is a visible lip. Dropping it
// to the LOWEST ground under its own footprint can only ever sink it into the hill, and a box sunk
// into the terrain is invisible, which is exactly what a shadow on a slope should be. Floating is
// the fault; sinking is not.
function floorOf(G,seed,x,y,w,l){
 let lo=1e9
 for(const dx of [-w/2,0,w/2])for(const dy of [-l/2,0,l/2]){
  const q=G(seed,x+dx,y+dy); if(q<lo)lo=q
 }
 return lo
}
const TILE=1.05
function shade(put,G,seed,a,v,w,l){
 const sa=a+.34, sv=v-.26                                   // thrown to one side: see the note above
 const nx=Math.max(1,Math.round(w/TILE)), ny=Math.max(1,Math.round(l/TILE))
 const tw=w/nx, tl=l/ny
 for(let p=0;p<nx;p++)for(let q=0;q<ny;q++){
  const tx=sa-w/2+tw*(p+.5), ty=sv-l/2+tl*(q+.5)
  // 4% overlap between tiles so a seam never opens on a slope
  put(tx,ty,floorOf(G,seed,tx,ty,tw,tl)+.03,tw*1.04,tl*1.04,.05,SHADE)
 }
}

// CLAIMS: arcticFox snowyOwl arcticHares ptarmigan lemmings ermine snowGeese walrus huskies ravenKill
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true - tools/faunasplit.mjs counts per claim, and
// a boolean cannot tell it whether a claim ever actually put a box anywhere.
export function arcticFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 const thin=!!(s.sky&&s.sky.reduce)                 // half the group on the low detail setting
 // one helper, because every one of the ten wants the same thing: this member's own put, keyed to
 // this member's own position, so a car in the middle of a group takes down the part it is in.
 const at=(key,a,v)=>knocked(s,g,b.id+'/'+key,a,v,G(g.seed,a,v))||plain

 if(arcticFox(b,n)){
  // WHAT THE PLAYER SEES: a cream-coloured dog-shaped thing standing dead still on the snow with a
  // dark nose and a blue shadow beside it, that suddenly rears up and dives head-first into the
  // drift, tail over, and comes up again. The LEAP is the animal. Nothing else in this world jumps
  // straight up and lands nose-down, and the arc is readable at any distance at which you can see
  // the fox at all - which, because the arc is against the sky rather than against the snow, is
  // considerably further than you can see the fox standing.
  //
  // WHITE ON WHITE, solved four ways at once because this is the animal the problem is worst for:
  // the warm cream coat against cold snow, the blue shadow offset to the side, a black nose and two
  // black eyes and dark ear backs, and - the one that actually carries it at distance - the mousing
  // leap putting the whole animal 1.2 m into the air where it is seen against sky and hillside.
  //
  // MEASURED, seed 413, +-26: 7 chunks, which is the joint commonest claim in this file. 24 boxes.
  const sp=spotAt(g,b,n,SNOWY,'fox',G,2)
  if(!sp)return false
  // THE MOUSING CYCLE, 7.4 s: four seconds listening with the head cocking, a second of crouch, a
  // second and a half of leap, and a beat in the snow at the end of it. Slow enough that the leap
  // is an event you catch rather than a flicker, and `n%17` means two neighbouring foxes are not
  // in step.
  const ph=mod(t*.93+n%17,7.4)
  const crouch=ph>4&&ph<5?(ph-4):ph>=5&&ph<6.5?1:0
  const leap=ph>=5&&ph<6.5?(ph-5)/1.5:0
  const arc=leap>0?Math.sin(leap*Math.PI):0
  // it goes forward as well as up - a mousing fox lands about a metre ahead of where it took off
  const fwd=leap>0?leap*1.05:0
  const a=sp.a, v=sp.v+fwd
  const put=at('afox',a,v)
  const down=put!==plain
  const h=G(g.seed,a,v)
  const rise=down?0:arc*1.2
  // NOSE DOWN ON THE WAY IN. The pitch is faked with offsets rather than a yaw, because s.box's
  // eighth argument turns a box about the vertical axis only (city/streets.js box()) - there is no
  // pitch available, so a nose-down animal is one whose head boxes are LOWER than its hips. On the
  // second half of the leap the head drops 0.5 m relative to the body, which is what reads as a
  // dive.
  const dive=leap>.5?(leap-.5)*2:0
  const squat=down?0:crouch*.14
  const hz=h+.46+rise-squat
  shade(put,G,g.seed,a,sp.v,1.05,.72)                              // the shadow stays where the fox took off from
  put(a,v,hz,.34,.76,.32,COAT)                              // the body: compact, low, deep-furred
  put(a,v,hz+.14,.3,.66,.12,COATLIT)                        // its lit back
  put(a,v-.34,hz+.02,.33,.3,.3,COATDIM)                     // the haunch, shaded - the edge of the animal
  put(a,v+.36,hz+.04,.32,.28,.3,COAT)                       // the chest
  // THE HEAD, which is where every dark mark in the animal is, and it goes down on the dive.
  const hd=hz+.2-dive*.5, hy=v+.56+dive*.22
  put(a,hy,hd,.26,.3,.24,COAT)
  put(a,hy+.16,hd-.03,.15,.18,.14,COATLIT)                  // the short blunt muzzle
  put(a,hy+.25,hd-.04,.1,.09,.08,DARK)                      // THE BLACK NOSE
  for(const d of [-1,1]){
   put(a+d*.07,hy+.12,hd+.05,.06,.06,.06,DARK)              // two black eyes
   // the ears: small and round, which is what tells an arctic fox from a red one at any distance,
   // and dark on the back so there are two more dark marks on the skyline
   put(a+d*.1,hy-.02,hd+.17,.12,.09,.14,COAT)
   put(a+d*.14,hy-.03,hd+.17,.05,.08,.12,DARK)
  }
  // THE TAIL: enormous, a third of the animal, and it goes OVER on the leap. A fox's brush is the
  // second thing you read after the shape, and on a white fox it is the only part with a silhouette
  // of its own.
  const brush=down?0:arc*.5
  put(a,v-.78,hz+.04+brush,.26,.56,.26,COAT)
  put(a,v-1.04,hz+.08+brush*1.4,.2,.3,.2,COATLIT)           // the pale tip of it
  // FOUR SHORT DARK-FOOTED LEGS. Short is the point - an arctic fox is a fox with the legs taken
  // off - and the feet are the lowest dark mark on the animal, which is what keeps it sitting ON
  // the snow rather than floating over it.
  for(const d of [-1,1])for(const k of [-1,1]){
   const swing=down?0:crouch*.06+arc*.1*k
   put(a+d*.13,v+k*.26+swing,h+.2+rise,.11,.13,.4,COATDIM)
   put(a+d*.13,v+k*.26+swing,h+.04+rise,.12,.14,.08,DARK)
  }
 }else if(snowyOwl(b,n)){
  // WHAT THE PLAYER SEES: a dark fence post standing alone on open snow with a white lump on top of
  // it, and the lump has two yellow eyes that are always pointing at you. Then the head turns -
  // right round, further than a head should go - and the eyes are pointing somewhere else.
  //
  // WHITE ON WHITE: THE POST SOLVES IT ENTIRELY. This is the one animal in the file that needed no
  // cleverness, and it is the reason it is in the file - a snowy owl hunts from a perch, the perch
  // is dark weathered timber, and a white bird on a dark post 1.5 m above an empty snowfield is the
  // most visible animal in snow country. city/fauna-birds.js's barn owl reaches the same answer for
  // the same reason, and this one drives its own post because the open zones plant nothing to sit
  // on - the same thing fauna-sky.js does for the bat colony's snag and fauna-birds.js for the
  // kingfisher's stake.
  //
  // THE BARS ARE THE SECOND ANSWER. A snowy owl in its first years is heavily barred brown-grey on
  // white, and that is what is drawn here rather than the pure-white old male, because the barring
  // IS contrast and the pure-white bird would be the thing this file exists to avoid.
  const sp=spotAt(g,b,n,SNOWY,'owl',G,1)
  if(!sp)return false
  const a=sp.a, v=sp.v
  const h=G(g.seed,a,v)
  const put=at('owl',a,v)
  const down=put!==plain
  // THE HEAD TURN. Eighteen seconds of slow sweep, then a fast snap back - an owl holds its head
  // still and then flicks it, it does not pan smoothly like a camera. The snap is the quarter
  // second at the end, eased, so it is a movement rather than a jump cut.
  const hc=mod(t*.22+n%19,4)
  const yaw=hc<3.5?(hc/3.5-.5)*2.1:((1-(hc-3.5)/.5)-.5)*2.1
  // it bobs when it is interested, which is the other owl thing - a slow vertical bob, not a sway
  const bob=down?0:Math.sin(t*1.3+n%7)*.03
  const post=h+(down?.1:.78)
  put(a,v,post,.17,.17,1.56,TIMBER)                         // THE POST, which is what you see first
  put(a,v,h+1.58,.24,.24,.07,TIMBERTOP)                     // its weathered cap
  shade(put,G,g.seed,a,v,.9,.44)                                   // and the post's own long shadow
  const bz=h+(down?.3:1.84)+bob
  put(a,v,bz,.36,.3,.46,COAT)                               // the body: upright, barrel, no neck
  // THE WHITE BREAST, on the FRONT of the body and standing 0.06 m proud of it. This started as a
  // lit cap laid on top of the body at bz+.14, where it was sealed inside the body and drew nothing
  // at all - 1 of the claim's 18 boxes wasted - and there is no room to cap the body either, because
  // the head sits straight on it. A breast is the better box anyway: the pale front is what you see
  // of a perched owl from the road, and the barred back below is what you see from behind it.
  put(a,v+.17,bz-.04,.3,.08,.34,COATLIT)
  // THE BARS. Three dark slabs across the back and flanks, which is the whole second half of this
  // bird's visibility, and they are drawn proud of the body rather than inside it so they are not a
  // box nobody can see (tools/buried.mjs).
  for(let k=0;k<3;k++)put(a,v-.16,bz+.1-k*.14,.3,.04,.06,OWLBAR)
  for(const d of [-1,1])put(a+d*.19,v,bz,.04,.26,.4,OWLBAR)  // and down each folded wing
  // THE HEAD, round, set straight on the shoulders, and turned. The facial disc is a flat pale
  // plate on the front of it - that is what makes an owl face read at distance, not the eyes.
  const hz2=bz+.38
  // The facing vector of the turned head is (sin yaw, -cos yaw) and the across vector is
  // (cos yaw, sin yaw); everything on the face is placed along those two so it turns with the head.
  // The DEPTHS matter and are the reason this reads: the head's half-depth is 0.15, so the disc sits
  // at 0.17 and the eyes at 0.23 - each one standing clear in front of the one behind it rather than
  // sunk into it. At 0.14 and 0.16 the eyes were inside the disc and invisible.
  const fx=Math.sin(yaw), fy=-Math.cos(yaw), cx=Math.cos(yaw), cy=Math.sin(yaw)
  put(a,v,hz2,.34,.3,.3,COAT,yaw)
  put(a+fx*.17,v+fy*.17,hz2,.3,.08,.26,COATLIT,yaw)                           // the facial disc
  for(const d of [-1,1])                                                      // the yellow eyes, the
   put(a+fx*.23+cx*d*.08,v+fy*.23+cy*d*.08,hz2+.04,.07,.06,.07,OWLEYE,yaw)    // one hot colour here
  put(a+fx*.24,v+fy*.24,hz2-.08,.06,.08,.07,DARK,yaw)                         // the small dark bill
  put(a,v-.22,bz-.26,.2,.3,.2,COAT)                         // the short tail, over the back of the post
  for(const d of [-1,1])put(a+d*.08,v+.06,bz-.26,.08,.1,.1,OWLEYE)            // the feathered yellow feet
 }else if(arcticHares(b,n)){
  // WHAT THE PLAYER SEES: a line of paired dimples in the snow - tracks, going somewhere - and at
  // the end of them three white lumps with BLACK EAR TIPS, sitting absolutely still. When you get
  // close one of them bolts, and because it is white you track it by the two black dots.
  //
  // THE TRACKS ARE THE ANSWER TO WHITE ON WHITE, and they are the best answer in the file. A white
  // animal on white ground is invisible; a TRAIL is not, because a trail is a dark regular line and
  // there is no other regular line on a snowfield. You read the tracks from two hundred metres, you
  // follow them with your eye, and the animal is at the end of them. That is how you actually find a
  // hare in snow, and it is the one case here where the honest answer and the readable answer are
  // the same answer.
  //
  // The dimples are drawn as shallow blue slabs - the same blue the shadows are, because a print in
  // snow IS a small shadow - in PAIRS, offset side by side and spaced at a bounding stride, because
  // a hare moves both hind feet together and that paired print is what a tracker reads.
  // the trail's direction is CHOSEN to stay on snow (runAt), not taken off the hash: a line of ten
  // paired prints laid across a road is not a track, it is litter
  const sp=runAt(g,b,n,SNOWY,'hare',11,G,5)
  if(!sp)return false
  const many=thin?2:3
  // WHERE THE LEAD HARE IS, worked out before the trail is drawn rather than after. The trail has to
  // END somewhere specific and the only place worth ending it is at the animal that made it - the
  // first version ran it to the GROUP'S anchor instead, and the last print came down underneath the
  // lead hare's own shadow slab, where it was a box inside a box (measured; it is the same colour as
  // the shadow, so looking at it would never have told me). It stops 0.95 m short now, which is
  // clear of the shadow and is also the right picture: the prints run up to the hare's feet.
  // THE HARES SIT IN THE CORRIDOR THE TRAIL WAS CHOSEN FOR, not in a patch across it. runAt() picks
  // the start and the line together and checks the ground 11 m each way along it; the first version
  // then placed the hares in lanes along the WORLD's x axis, which is nothing to do with that line -
  // so the group spilled out of the only ground that had been validated and 14% of the claim was
  // measured sitting on tarmac. Everything below is in the line's own frame: `along` runs up the
  // trail and `across` spreads the three of them either side of it.
  const hpos=i=>{
   const along=mod(n*11+i*37,9)-4, across=(i-1)*3.4+mod(n*7+i*29,3)-1
   return [sp.a+sp.ux*along-sp.uy*across, sp.v+sp.uy*along+sp.ux*across]
  }
  const lead=1, [lx,ly]=hpos(lead)
  // THE TRAIL, because it is the thing the whole claim is for. Nine strides leading in from about
  // 11 m away on a slight curve - a hare does not travel in a straight line. Through put() like
  // everything else and keyed once: a car across the trail wipes the prints, which is right.
  //
  // WORKED OUT ONCE PER CHUNK, NOT ONCE PER FRAME, and that is not only a saving. Every print in
  // this file is dropped onto the lowest ground under its own footprint (floorOf), which is nine
  // terrain samples each - eighteen prints a frame would be 162 ground() calls every frame for as
  // long as the chunk is on screen, to re-derive numbers that cannot change. The trail is a function
  // of the chosen line and the chunk hash alone, so it is computed on the first draw and kept.
  //
  // AND A PRINT THAT LANDS ON TARMAC IS NOT DRAWN. Measured over every hare claim within +-26: 30 of
  // 144 prints - one in five - were lying on the mountain road, which is the longest reach of any
  // claim here meeting a zone that is a third road. Skipping them is not a dodge, it is the truth:
  // a road in snow country is ploughed, so there are no prints on it. A trail that runs up to the
  // verge, stops, and picks up again on the far side is exactly what tracks crossing a road look
  // like - and it is the general rule, not a rule about hares.
  if(b.arcTrail===undefined){
   const pts=[]
   for(let k=0;k<9;k++){
    const f=k/9
    // back down the chosen line from the hare, with a slight sideways drift: a hare does not travel
    // in a straight line, and the bend is what makes it read as a track rather than as a dashed line
    const back=.95+(1-f)*10, side=Math.sin(mod(n,11)*.3)*(1-f)*4.2
    const ta=lx-sp.ux*back-sp.uy*side, tv=ly-sp.uy*back+sp.ux*side
    if(g.world&&g.world.surface&&g.world.surface(ta,tv)!=='snow')continue
    for(const d of [-1,1]){
     const px=ta+d*.22
     pts.push([px,tv,floorOf(G,g.seed,px,tv,.22,.3)+.025])
    }
   }
   b.arcTrail=pts
  }
  const tp=at('tracks',lx,ly)
  for(const [px,pv,pz] of b.arcTrail)tp(px,pv,pz,.22,.3,.04,SHADE)
  for(let i=0;i<many;i++){
   // THE BOLT. One hare in the group - the one the hash picks - breaks when a car is near, and it
   // breaks on the capped 1.2 m step. The other two sit, which is what hares do: they freeze and
   // trust the camouflage until the last moment, and that freezing is why they are drawable at all.
   // SPREAD SO THEY CANNOT LAND ON EACH OTHER. Two independent hashes over a 7 x 9 m patch put two
   // hares in the same half metre often enough to measure - one hare's head boxes ended up sealed
   // inside another hare's body, and what was drawn there was one lump instead of two animals. So
   // each hare gets its OWN 3.4 m lane with only a metre of jitter inside it: a group with daylight
   // between its members, which is also how hares sit (they are not a huddle, they are scattered).
   const [ha,hv]=hpos(i)
   const dg=i===n%many?dodge(s,ha,hv):null
   // the hop: a 1.3 s cycle, in the air for the first third, and only while something is near. A
   // hare sitting is a hare sitting - it does not bounce on the spot.
   const cyc=dg?mod(t*.77+i*.41,1):0
   const air=cyc&&cyc<.34?Math.sin(cyc/.34*Math.PI):0
   const a=ha+(dg?dg.ax:0), v=hv+(dg?dg.ay:0)
   const put=at('hare'+i,a,v)
   const down=put!==plain
   const h=G(g.seed,a,v)
   const hop=down?0:air*.26
   shade(put,G,g.seed,a,v,.72,.52)                                 // the shadow, which is how you see it sitting
   const bz=h+.26+hop
   // A SITTING HARE IS A BALL. That is the silhouette and it is worth not over-drawing: a crouched
   // arctic hare is a round white lump with the ears laid along its back, and the moment it is
   // drawn as a rabbit with a long body it stops reading as one.
   put(a,v,bz,.32,.42,.34,COAT)                             // the body, round
   put(a,v,bz+.15,.28,.36,.12,COATLIT)                      // its lit top
   put(a,v-.2,bz+.04,.3,.22,.3,HAREGREY)                    // THE GREY SADDLE still on its back: an
   put(a,v+.24,bz+.08,.24,.2,.24,COAT)                      // arctic hare is never quite pure white
   put(a,v+.36,bz+.04,.14,.12,.12,COATLIT)                  // the blunt face
   put(a,v+.44,bz+.02,.08,.07,.07,DARK)                     // a dark nose
   put(a,v-.3,bz-.04,.16,.14,.14,COATLIT)                   // the short white scut
   for(const d of [-1,1]){
    // the eye, out on the SIDE of the head (half-width 0.12) rather than on its front, where it was
    // inside both the head and the face and showed 1.5 cm of itself
    put(a+d*.14,v+.3,bz+.12,.05,.05,.05,DARK)
    // THE EARS, and the black tips are the field mark this animal is built on. Laid back along the
    // body while it sits, up and forward the moment it bolts - so the animal changes SHAPE when it
    // moves, which is a second cue on top of the movement itself.
    //
    // THE LAID-BACK POSE IS THE ONE THAT HAD TO BE MEASURED. Lying along the back at bz+.2 the ear
    // and its black tip were both inside the body's lit top (which reaches bz+.21) - so the sitting
    // hare, which is the pose it is in nearly all of the time, had no ears and no black tips at all,
    // which is to say it was a white lump on white ground and nothing else. They lie at bz+.26 now,
    // clear above it. This is the single most important box in the claim and it was drawing nothing.
    const up=air>0?1:0
    put(a+d*.09,v+(up?.2:-.08),bz+(up?.34:.26),.07,up?.1:.32,up?.3:.08,COAT)
    put(a+d*.09,v+(up?.26:-.26),bz+(up?.5:.26),.07,up?.09:.1,up?.1:.08,DARK)
   }
   // THE BIG HIND FEET, in every state, for the reason written at the ptarmigan's feet below. This
   // one faunanan had not caught: it samples one instance per claim, and a hare only loses its feet
   // in the half-second of a bound or when a car has hit it. They rise with the body on the hop.
   for(const d of [-1,1])
    put(a+d*.11,v+.08,h+.05+hop,.09,.22,.1,COATDIM)
  }
 }else if(ptarmigan(b,n)){
  // WHAT THE PLAYER SEES: four hen-shaped birds walking about on the snow, each of them half white
  // and half brown in blotches, with a black tail and a red comb over the eye. They are the one
  // thing in this file that solves white on white BY BEING HALF-CHANGED, and that is also the
  // truest thing about them.
  //
  // THE MOULT IS THE ANIMAL, and it is a function of the chunk hash. A ptarmigan is brown in summer
  // and white in winter and spends weeks being both; which week this chunk's covey is at is
  // `mod(n,9)/9`, so the birds on one hillside are nearly white and the birds on the next are
  // nearly brown, and you can see the change happening across the country. Deterministic, so a
  // chunk looks the same every time it streams back in - and it means NO TWO COVEYS IN THE WORLD
  // ARE THE SAME COLOUR, which is a thing no other animal in this game can say.
  //
  // It also means the claim can never be invisible: at the white end of the moult the bird still
  // has its black tail and red comb, and at the brown end it is brown on snow.
  const sp=spotAt(g,b,n,SNOWY,'ptar',G,5)
  if(!sp)return false
  const white=mod(n,9)/9                                    // 0 = still brown, 1 = full winter white
  const body=white>.5?COAT:PTARBROWN
  const patch=white>.5?PTARMOTTLE:COATDIM
  const many=thin?2:4
  for(let i=0;i<many;i++){
   const pa=sp.a+mod(n*17+i*23,9)-4, pv=sp.v+mod(n*29+i*13,11)-5
   // THE FLUSH. A ptarmigan explodes off the ground almost vertically and that is its one
   // unmistakable behaviour - but it is capped at the same 1.2 m as everything else in this file,
   // because a bird that gets out of the way as a function of the car's distance can never be hit.
   // What is NOT capped is the height: it goes up, and up is not away.
   const dg=dodge(s,pa,pv)
   const burst=dg?dg.f:0
   const a=pa+(dg?dg.ax:0), v=pv+(dg?dg.ay:0)
   const put=at('ptar'+i,a,v)
   const down=put!==plain
   const h=G(g.seed,a,v)
   // the climb, and the wingbeat that goes with it. Both die away with the car, so the covey
   // settles again rather than being permanently in the air.
   const lift=down?0:burst*burst*.9
   const beat=down?0:burst?Math.abs(Math.sin(t*14+i*2.1)):0
   // walking and pecking while it is on the ground: a 5 s cycle, head down for a second of it
   const peck=down||burst?0:Math.max(0,Math.sin(mod(t*.6+i*1.7+n%11,5)*1.4)-.8)*2.2
   // and its shadow, which stays on the ground UNDER it rather than vanishing when it flushes -
   // same rule as the feet, and a bird in the air casting no shadow was wrong anyway
   shade(put,G,g.seed,a,v,.52,.46)
   const bz=h+.22+lift
   put(a,v,bz,.26,.36,.26,body)                             // the body: a hen, plump, horizontal
   put(a,v,bz+.12,.22,.3,.1,white>.5?COATLIT:PTARMOTTLE)    // its lit back
   // THE MOULT BLOTCHES, and the first version of them could not be seen at all.
   //
   // They were three small slabs laid ON the back at bz+.1, 0.13 wide against a body 0.26 wide - so
   // every one of them was sealed inside the body and the lit back, in all four birds, and the
   // mottling that is the ENTIRE POINT of this animal was drawing nothing. Found by measuring (4 of
   // 56 boxes never visible from any angle), not by looking: at this size a missing blotch and a
   // present one are the same screenshot.
   //
   // So they are WIDER THAN THE BIRD and sit across the top of it - 0.3 across a 0.22 back, standing
   // 0.04 proud each side and clear above the back's top face. That is better mottling as well: a
   // moulting ptarmigan is blotchy across its spine and flanks, not freckled down the middle.
   for(let k=0;k<3;k++)
    put(a,v-.11+k*.13,bz+.2,.3,.1,.06,patch)
   // the head, which goes down to peck and comes up again - the single movement that says this is a
   // bird feeding rather than a stone
   const hz=bz+.18-peck*.26, hy=v+.24+peck*.1
   put(a,hy,hz,.17,.17,.17,body)
   put(a,hy+.11,hz-.02,.07,.09,.06,DARK)                    // the short dark bill
   for(const d of [-1,1]){
    put(a+d*.06,hy+.05,hz+.05,.05,.05,.05,DARK)             // the eye
    put(a+d*.07,hy+.02,hz+.1,.07,.06,.05,PTARCOMB)          // THE RED COMB over it - the one hot
   }                                                        // colour on a white bird on white ground
   // THE BLACK TAIL. A ptarmigan's tail is black in every plumage, summer and winter both, and on a
   // white bird in the snow it is the whole silhouette. Cocked up when it flushes.
   put(a,v-.26,bz+.02+lift*.1,.16,.22,.1,DARK)
   if(beat)for(const d of [-1,1])                           // the wings, only while it is up
    put(a+d*.22,v,bz+.04+beat*.12,.34,.26,.06,white>.5?COATLIT:PTARMOTTLE)
   else for(const d of [-1,1])
    put(a+d*.14,v,bz,.05,.3,.2,patch)                       // folded, a dark edge down each side
   // THE FEATHERED WHITE FEET, DRAWN IN EVERY STATE. These were wrapped in `if(!down&&!lift)`, so a
   // ptarmigan that a car caught lost its feet - eight boxes across the covey - and being run over
   // SHRANK the bird instead of flattening it (tools/faunanan.mjs). The rule, and it is the same one
   // the swan's plumes, the magpies' feet, the otter's forepaws and the turkey's fan were all fixed
   // to: draw the part in every state and change WHERE it is, never whether it exists. A flushing
   // bird's feet go up with it and trail; a bird on its side still has feet.
   for(const d of [-1,1])
    put(a+d*.06,v+.06-lift*.12,h+.08+lift,.06,.08,.16,COATLIT)
  }
 }else if(lemmings(b,n)){
  // WHAT THE PLAYER SEES: three dark holes in a snow bank with a dozen GINGER-BROWN specks boiling
  // in and out of them, never still, vanishing one at a time and popping up somewhere else.
  //
  // NO WHITE-ON-WHITE PROBLEM AT ALL, and that is why this one is here. Ginger on snow is the
  // highest contrast available anywhere in this game - higher than the raven, because warm against
  // cold beats dark against light - and after nine pale animals the eye needs somewhere to land. It
  // is also simply true: a lemming does not turn white, it stays brown and lives under the snow.
  //
  // WHAT YOU READ IS THE BOILING, not a lemming. Twelve of them at 26 cm are twelve specks; what
  // makes them alive is that the population of visible specks CHANGES - they go into the holes and
  // come out of them, so the group flickers rather than mills. That is the insects' "a movement"
  // answer (city/fauna-insects.js) applied to something with legs.
  const sp=spotAt(g,b,n,SNOWY,'lem',G,4)
  if(!sp)return false
  // THE HOLES, which are the structure the colony belongs to - the same argument fauna-insects.js
  // makes about the hive and the ant mound. Three dark mouths in the snow, each with a spoil ring
  // of kicked-out snow round it, and they are drawn at every moment whether a lemming is out or
  // not: a colony you arrive at between bursts should still be a colony.
  // the three mouths, and their floors kept so the lemmings below can sink BENEATH them rather than
  // into them - nine terrain samples each, worked out once here instead of once per animal per frame
  const holes=[]
  for(let k=0;k<3;k++){
   const ha=sp.a+(k-1)*2.6, hv=sp.v+mod(n*7+k*13,5)-2
   const hh=floorOf(G,g.seed,ha,hv,.62,.62)      // the mouth sits on the lowest ground it covers
   holes.push({ha,hv,hh})
   const hp=at('burrow'+k,ha,hv)
   hp(ha,hv,hh+.07,.62,.62,.14,COATLIT)                     // the spoil heap round the mouth
   hp(ha,hv,hh+.1,.3,.3,.12,BURROW)                         // THE HOLE: dark, and the darkest thing
  }                                                         // on an empty snowfield
  const many=thin?7:13
  for(let i=0;i<many;i++){
   // WHICH HOLE this one belongs to, and whether it is above ground at all. A 3.1 s cycle per
   // animal, out for about two thirds of it - so at any moment four of thirteen are underground and
   // the group keeps changing shape.
   // GOING DOWN THE HOLE IS A POSITION, NOT A `continue`, AND THAT IS THE WHOLE FIX HERE.
   //
   // This used to skip a lemming outright for a third of its cycle. Two things were wrong with it,
   // and only the second is obvious. tools/faunanan.mjs drives a car to every box of the STANDING
   // animal and then looks half a second later: a lemming that was underground when the car came
   // through was never offered to knocked() at all, so its key could not be recorded - and half a
   // second later it popped out of a burrow that had just been run over, standing up, untouched,
   // in the middle of a flattened colony. Measured: two of thirteen, eight boxes, every time.
   //
   // It is also the same rule as the ptarmigan's feet and the turkey's fan one level up: an animal
   // may gain boxes when it is hit and may never lose them, and the way you guarantee that is to
   // emit every box in every state and move it instead. So all thirteen are always drawn and always
   // keyed; the ones that are down the hole are drawn AT the mouth and SUNK below the ground, where
   // the terrain hides them exactly as it hid them before.
   //
   // It is a better animation as well. A lemming used to blink out and blink back in somewhere
   // else; now it slides down into the hole and comes back up out of it, which is what the burst
   // actually looks like and what the colony was always meant to read as.
   //
   // It costs the claim 16 boxes a frame (42 to 58) for animals that are under the ground at that
   // moment. That is the price of the rule and it is paid on purpose.
   const home=i%3
   const cyc=mod(t*.32+i*.237+mod(n,29)/29,1)
   const inHole=cyc<=.68?0:Math.sin((cyc-.68)/.32*Math.PI)  // down the mouth and back up it
   const run=cyc>.68?0:cyc/.68
   const H=holes[home], ha=H.ha, hv=H.hv
   // out and back: it leaves the hole, goes a couple of metres, and returns to it, which is what
   // keeps the whole colony anchored to the holes rather than drifting off across the snow
   // NEVER EXACTLY AT THE HOLE. `Math.sin(run*PI)` alone starts and ends the trip at the burrow's
   // own centre, where the animal is standing inside the spoil heap and its nose is inside the hole -
   // one sealed box, measured, and a lemming briefly drawn as a lump of snow. 0.45 m of clearance
   // puts it at the lip instead, which is where a lemming actually appears from.
   // 0.55 m of clearance, not 0.45: the body's back edge then stands clear of the 0.31 m spoil heap
   // on the squashed axis as well as the round one.
   const away=.55+Math.sin(run*Math.PI)*1.9
   const bear=mod(i*53+mod(n,13)*29,360)*Math.PI/180
   const a=ha+Math.cos(bear)*away, v=hv+Math.sin(bear)*away*.88     // `away` is already in metres
   const put=at('lem'+i,a,v)
   const down=put!==plain
   const h=G(g.seed,a,v)
   // HOW FAR UNDER, and it is measured from the burrow's own floor rather than being a fixed drop.
   // A fixed 0.3 m worked on the flat and failed on a slope: a lemming standing uphill of its hole
   // sank to a height that was still INSIDE the spoil heap, two boxes of it sealed in there where
   // nothing could ever see them. The heap's underside is the only honest reference, so the animal
   // goes to 0.3 m below whichever is lower, its own ground or the mouth's.
   // Not applied when it is down - a lemming a car has hit is on the surface, not in a hole.
   const hid=down?0:inHole
   const bustle=down?0:Math.abs(Math.sin(t*9+i*1.7))*.035
   const top=h+.13+bustle, deep=Math.min(h,H.hh)-.3
   const bz=top+(deep-top)*hid
   // IT FACES THE WAY IT CAME OUT. The head and nose used to be offset in world +y whatever
   // direction the animal had run from its hole, so a lemming that went out southwards had its head
   // pointing back AT the burrow - 0.16 m back up a 0.45 m trip, which put the head and the nose
   // inside the spoil heap, where neither could ever be seen. Found by measuring, not by looking: a
   // lemming is 26 cm and a missing head at that size is not something you notice.
   const fx=Math.cos(bear), fy=Math.sin(bear)
   put(a,v,bz,.17,.26,.16,LEM)                              // the body: a sausage, 26 cm long
   put(a,v,bz+.07,.14,.22,.06,LEMPALE)                      // a paler back, so it is not one blob
   put(a+fx*.16,v+fy*.16,bz,.13,.12,.13,LEMDARK)            // the blunt dark head, out in front
   put(a+fx*.22,v+fy*.22,bz-.01,.06,.06,.05,DARK)           // and a nose on the end of it
  }
 }else if(ermine(b,n)){
  // WHAT THE PLAYER SEES: almost nothing - and then a BLACK DOT bounding across the snow in a line
  // of arcs, and when you look hard there is a faint cream thread of an animal in front of it.
  //
  // THE BLACK TAIL TIP IS THE ANIMAL. This is the most honest answer in the file to white on white,
  // because it is the answer evolution came to: a stoat in winter ermine is pure white except for
  // the last three centimetres of its tail, which stay jet black. In life that is thought to be a
  // decoy for hawks. In a cube renderer it is the only part of the animal you can see, and that is
  // not a compromise - what you track across the snow is the dot, exactly as a hawk would.
  //
  // IT IS DRAWN AT FIVE TIMES LIFE SIZE: 4 cm of black tail tip in life, 20 cm here, which is the
  // size calibration in the header being spent where it matters most. Everything else about this
  // animal is drawn at honest scale; the dot is not, because the dot is the whole thing.
  //
  // THE BOUND is the second half of it. An ermine does not run, it bounds - back arched, both hind
  // feet together, a flat parabola every 0.55 s - and that bouncing line of dots is unmistakable at
  // any distance. Nothing else in snow country moves like it.
  // the line it quarters is CHOSEN to stay on snow, not taken off the hash - see runAt(), which
  // measured 26% of this animal's beat running down a road before it existed
  const sp=runAt(g,b,n,SNOWY,'erm',8.5,G,2)
  if(!sp)return false
  // it works a line across the chunk, back and forth, because a hunting stoat quarters ground
  const run=mod(t*2.1+mod(n,23),34)
  const leg=run>17?34-run:run                               // out and back along the same line
  const a=sp.a+sp.ux*(leg-8.5), v=sp.v+sp.uy*(leg-8.5)
  const put=at('ermine',a,v)
  const down=put!==plain
  const h=G(g.seed,a,v)
  // THE BOUND, THE PERISCOPE, AND WHY THEY ARE ONE EMISSION AND NOT TWO BRANCHES.
  //
  // These were an `if(up>.4){...}else{...}` with seven boxes in one arm and fourteen in the other,
  // so for 15% of its life - measured, 135 moments in 900 - a sitting-up ermine had no ears and no
  // legs. tools/faunanan.mjs is quiet about it because knocking the animal down zeroes `peri` and
  // sends it to the fourteen-box arm, so it GAINS boxes when hit, which the rule allows. It is the
  // same fault all the same, and the coordinator was right to ask: the check samples one instance,
  // and a pose only some animals are in at that instant is not measured at all.
  //
  // So there is one list of fourteen boxes in one order, and `up` moves them. A stoat sitting up
  // still has ears and still has legs; it is the same animal in a different shape, which is the
  // discipline the turkey's fan and the magpie's feet were fixed to. It also removes the hard cut
  // at up>.4 - the animal now rises into the periscope and sinks out of it.
  const peri=down?0:Math.max(0,Math.sin(mod(t*.33+mod(n,11),9)*1.2)-.86)*7
  const up=clamp(peri)
  // the bound dies away as it sits up: a stoat does not do both at once
  const cyc=mod(t*1.8+mod(n,7),1)
  const air=down?0:Math.sin(cyc*Math.PI)*(1-up)
  const arch=air*.09
  const bz=h+.14+air*.2+arch
  const ux=sp.ux, uy=sp.uy                                  // the chosen line: it faces the way it runs
  shade(put,G,g.seed,a,v,.6,.34)
  // `lo` is the bounding value and `hi` the upright one; `P` places a box in the animal's own frame,
  // `fwd` along the line it runs and `side` across it.
  const L=(lo,hi)=>lo+(hi-lo)*up
  const P=(fwd,side,z,bw,bl,bh,col)=>put(a+ux*fwd+uy*side,v+uy*fwd-ux*side,z,bw,bl,bh,col)
  P(0,0,L(bz,h+.3),L(.13,.14),L(.42,.16),L(.12,.46),COAT)             // the body: a thread, or a post
  P(L(0,.09),0,L(bz+.07+arch,h+.36),L(.12,.13),L(.3,.1),L(.08,.22),COATLIT)  // THE ARCH, or the chest
  P(L(.26,0),0,L(bz+.02,h+.6),L(.12,.13),L(.16,.14),L(.12,.14),COAT)  // the head: out in front, or on top
  P(L(.36,.11),0,L(bz,h+.6),.07,.08,.06,DARK)                         // the nose
  for(const d of [-1,1]){
   P(L(.3,.07),d*L(.05,.075),L(bz+.06,h+.645),.05,.05,.05,DARK)       // eyes
   P(L(.22,0),d*L(.06,.075),L(bz+.1,h+.69),.06,.05,.05,COATDIM)       // tiny round ears
  }
  P(L(-.3,-.16),0,L(bz,h+.14),.1,.3,.1,COAT)                          // the tail: out behind, or a prop
  P(L(-.52,-.34),0,L(bz,h+.07),.2,.2,L(.18,.12),DARK)                 // THE BLACK TIP. This is the animal.
  for(const d of [-1,1]){                                             // the short legs, both pairs
   P(L(.14,.08),d*L(.06,.085),L(h+.07+air*.2,h+.34),.06,.07,.16,COATDIM)
   P(L(-.12,0),d*L(.06,.085),L(h+.07+air*.2,h+.09),.06,.07,.16,COATDIM)
  }
 }else if(snowGeese(b,n)){
  // WHAT THE PLAYER SEES: a field with sixty-odd birds standing in it, mostly white, every one of
  // them with a BLACK WING TIP, and four or five dark slate-grey birds scattered through the white
  // ones. A low pink haze at ground level where all the legs and bills are. Heads go down and come
  // up; when you get close a ripple of heads comes up together.
  //
  // THREE ANSWERS TO WHITE ON WHITE IN ONE CLAIM, which is what a flock lets you do:
  //   1. THE BLACK WING TIPS. A snow goose is white with black primaries, and in a standing flock
  //      those tips all line up at the same height and point the same way - so the flock reads as a
  //      row of dark dashes before it reads as birds at all.
  //   2. THE BLUE MORPH. One snow goose in several really is dark slate with a white head, and
  //      those birds are the ones that give the flock its tone. Drawn here at about one in five -
  //      which is high for the species and deliberate, because without them a distant flock is a
  //      field of faint dashes and with them it is clearly a crowd of something.
  //   3. THE PINK. Bills and legs are a warm salmon pink, the only pink in snow country, and in a
  //      flock of this many it adds up to a visible haze along the ground.
  //
  // AND THE NUMBER IS THE POINT. One snow goose is nothing; a field of them is one of the loudest
  // things in nature. So this is the biggest claim in the file, and the detail setting halves the
  // birds rather than thinning each one - thirteen geese is a flock, six is a mistake.
  //
  // HOW BIG THIS CLAIM IS ALLOWED TO BE, measured against the rest of the chain rather than guessed.
  // The first version drew sixteen birds at eleven boxes each and came to 164 boxes in one chunk -
  // the heaviest claim in the whole game, half as much again as the starling murmuration (104), and
  // nothing in this repository would have told me. A flock is worth being the heaviest thing in the
  // chain; it is not worth being 60% heavier than the heaviest.
  //
  // THE FIRST ATTEMPT AT THAT TRIM WAS A FAULT, and it is written up at shade() above: the saving
  // was made by sharing three big shadow slabs between all the birds, and a 5.2 m slab on the
  // 25-degree face of the Snowcap Divide hung five metres off the hillside. Twelve birds with a
  // small shadow each cost the same 108 boxes, cannot do that, and are the right picture anyway.
  const sp=spotAt(g,b,n,SNOWY,'geese',G,8)
  if(!sp)return false
  const many=thin?6:12
  for(let i=0;i<many;i++){
   const ga=sp.a-7+mod(n*11+i*19,15)+mod(i*7,3)*.6
   const gv=sp.v-9+mod(n*23+i*31,19)
   const blue=i%5===2                                       // one in five is a blue morph
   const dg=dodge(s,ga,gv)
   const a=ga+(dg?dg.ax:0), v=gv+(dg?dg.ay:0)
   const put=at('goose'+i,a,v)
   const down=put!==plain
   const h=G(g.seed,a,v)
   // GRAZING. Each bird on its own phase of a 6 s cycle, head down for a third of it. A few are
   // SENTINELS - neck straight up, not feeding - because a real flock always has some, and a flock
   // where every head is down looks asleep. When a car comes, every head comes up: that is the
   // ripple, and it is the flock's alarm without any of them leaving the ground.
   const sentinel=i%7===3
   const alarm=dg?dg.f:0
   const feed=sentinel||alarm>.2?0:Math.max(0,Math.sin(mod(t*.5+i*1.31+mod(n,13),6)*1.05))
   shade(put,G,g.seed,a,v,.56,.4)
   const bz=h+.32
   put(a,v,bz,.28,.52,.28,blue?BLUEMORPH:COAT)              // the body
   put(a,v-.06,bz+.13,.24,.4,.1,blue?BLUEBACK:COATLIT)      // the back
   // THE BLACK WING TIP, out behind on each side, which is the field mark and the reason the flock
   // is visible. Proud of the body, not inside it.
   for(const d of [-1,1])put(a+d*.14,v-.3,bz+.06,.1,.22,.09,GOOSETIP)
   // the neck: up for a sentinel, down for a feeder, and the length of it is what you read
   const nl=.3+(1-feed)*.26
   const nz=bz+.16+nl*.5-feed*.1
   // COAT whichever morph it is, and that is the point of the blue one: a blue-morph snow goose has
   // a dark slate body and a WHITE head and neck, so the dark birds in the flock still have a pale
   // head on top. That two-tone bird is the most readable thing in the whole field.
   put(a,v+.2+feed*.18,nz,.12,.12,nl,COAT)
   const hz=nz+nl*.5-feed*.12, hy=v+.26+feed*.3
   put(a,hy,hz,.13,.18,.13,COAT)                            // the head
   put(a,hy+.13,hz-.02,.08,.12,.08,GOOSEPINK)               // THE PINK BILL
   // the legs as ONE box across, not one each: at 6 cm apart two boxes are the same two pixels as
   // one and this claim has no boxes to spare (see the note on its size above)
   put(a,v+.14,h+.08,.2,.1,.16,GOOSEPINK)
  }
 }else if(walrus(b,n)){
  // WHAT THE PLAYER SEES: two or three enormous cinnamon-brown slabs lying on white ice, hardly
  // moving, with white tusks hanging off the front of them. The biggest animal in snow country
  // after the moose and the one that does the least.
  //
  // NO WHITE-ON-WHITE PROBLEM, AND IT IS THE OPPOSITE PROBLEM: this is the most visible animal in
  // the file by a long way - a 2.4 m brown mass on a flat white sheet with nothing else on it. It
  // is in the file as the anchor. A biome of ten pale animals needs one thing you can see from the
  // other side of the lake, and the ice is the emptiest ground in the game.
  //
  // IT HAS TO BE ON ICE, AND IT ASKS. The zone list will not do it - Frozen lake is 42% ice, 33%
  // road and 25% snow, so a fixed offset puts a walrus on the lakeside road one time in three.
  // spotAt(..., ICY) finds real ice or answers false and this draws nothing, which is why the
  // measured count is the lowest in the file and why that is correct rather than a fault: there are
  // only 6 chunks with ice in them within +-26 of the origin in seed 413, and 195 out at +-60.
  //
  // WHAT MOVES: almost nothing, and that is the animal. A slow breathing swell through the whole
  // mass, and every twenty seconds one of them lifts its head and puts it down again. A walrus that
  // did anything more would be a sea lion.
  const sp=spotAt(g,b,n,ICY,'wal',G,4)
  if(!sp)return false
  const many=thin?2:3
  for(let i=0;i<many;i++){
   // HAULED OUT SIDE BY SIDE, AND THE FIRST VERSION HAD THEM INSIDE EACH OTHER.
   //
   // "Walruses lie touching" was the idea, and it was implemented as three of them scattered over a
   // 5 x 4 m patch at independent random yaws. A walrus is 2.9 m long. Three 2.9 m animals pointing
   // in three directions inside 5 m DO NOT TOUCH, THEY INTERSECT - measured, ten of the claim's
   // thirty-six boxes were sealed inside another box and could never be seen from any angle, and the
   // worst of them were the TUSKS, which are the only piece of silhouette the animal has. A box
   // count, a colour count and a screenshot all agree with that; nothing in this repository would
   // have said a word (tools/buried.mjs builds placed model types and cannot see a painter at all).
   //
   // So they lie PARALLEL, in a row, 2.3 m apart across the body and staggered a little along it,
   // with no more than 14 degrees between them - which is what a haul-out actually looks like,
   // because they all face the water. The claim went from ten sealed boxes to none.
   const lay=mod(n*17,360)*Math.PI/180                       // one bearing for the whole haul-out
   const yaw=lay+(i-1)*.25                                   // 14 degrees between neighbours
   const lx=Math.sin(lay), ly=-Math.cos(lay)
   const a=sp.a+ly*(i-1)*2.3+lx*(mod(n*13+i*41,3)-1)*.7
   const v=sp.v-lx*(i-1)*2.3+ly*(mod(n*13+i*41,3)-1)*.7
   const put=at('walrus'+i,a,v)
   const down=put!==plain
   const h=G(g.seed,a,v)
   const ux=Math.sin(yaw), uy=-Math.cos(yaw)                 // which way this one is pointing
   // the breathing swell, slow - 5.5 s a breath, and they are not in step with each other
   const breathe=down?0:Math.sin(t*1.14+i*2.3)*.035
   // and the head lift: 20 s, up for about three of them
   const look=down?0:Math.max(0,Math.sin(mod(t*.31+i*7+mod(n,19),20)*1.1)-.88)*8
   const lift=clamp(look)*.3
   const bz=h+.52+breathe
   // THE BODY, and it is huge: 2.9 m of it, which is longer than a hatchback. Drawn as three boxes
   // of decreasing size rather than one, because a walrus tapers hard from the shoulders back.
   put(a,v,bz,1.1,1.5,.98,WAL,yaw)
   put(a-ux*1.1,v-uy*1.1,bz-.1,.9,1.1,.76,WALDARK,yaw)       // the hind half, darker
   put(a-ux*1.9,v-uy*1.9,h+.26,.62,.7,.4,WALDARK,yaw)        // and the tail flippers, flat on the ice
   put(a,v,bz+.46,.9,1.2,.16,WALPALE,yaw)                    // the sun-reddened back
   // THE HEAD AND THE TUSKS. The head is small for the animal and set low, and the tusks hang
   // straight DOWN off it - which is the one piece of silhouette a walrus has and the only white
   // thing on a brown animal. Drawn long, because at 0.2 m they would not be there at all.
   const hz=bz+.2+lift, hy=1.35
   put(a+ux*hy,v+uy*hy,hz,.74,.68,.6,WAL,yaw)                // the head
   put(a+ux*(hy+.38),v+uy*(hy+.38),hz-.04,.56,.3,.42,WALPALE,yaw)   // the heavy whiskered muzzle
   for(const d of [-1,1]){
    // THE TUSKS, hanging clear BELOW the muzzle rather than through the head: dropped 0.68 m so the
    // bottom 0.5 m of each is out in the open, which is where the only white on the animal has to be
    put(a+ux*(hy+.34)-uy*d*.17,v+uy*(hy+.34)+ux*d*.17,hz-.68,.12,.12,.68,TUSK,yaw)
    // the small eyes, pushed out to the SIDE of the head (half-width .37) so they are on its surface
    put(a+ux*(hy+.1)-uy*d*.37,v+uy*(hy+.1)+ux*d*.37,hz+.14,.08,.08,.08,DARK,yaw)
    // the fore flippers, which it is propped up on
    put(a+ux*.5-uy*d*.56,v+uy*.5+ux*d*.56,h+.16,.4,.72,.26,WALDARK,yaw)
   }
  }
 }else if(huskies(b,n)){
  // WHAT THE PLAYER SEES: a line of six dark dogs strung out two abreast, running flat out across
  // the snow, with a sled and a figure in a blue parka behind them. The only straight line of
  // moving animals in the world, and the only one with a MACHINE on the end of it.
  //
  // WHITE ON WHITE IS NOT A PROBLEM HERE AND THE REASON IS WORTH STATING: nothing in this claim is
  // white. The dogs are slate grey and near-black with white masks, the sled is brown timber, the
  // gangline is a dark thread, the musher is a dark blue parka. The whole claim is a DARK LINE on
  // white ground, which is the single most visible arrangement available - the same reason the
  // raven below works. It is in a file about white animals as the proof that the answer to white on
  // white is sometimes to not be white.
  //
  // THE LINE IS THE SILHOUETTE. You read six dark shapes in a row at the same spacing before you
  // read a dog, and the rig behind them is what says this is a team rather than a pack of wolves -
  // which matters, because city/fauna-snow.js already has five grey animals in a loose file and
  // these must not be mistaken for them. A pack straggles and bends; a team is straight, evenly
  // spaced, paired, and attached to something.
  // The run. 44 m of travel before it loops, so a team you see leaving comes back - a claim you can
  // only catch for two seconds of every minute is a claim nobody sees. The LINE is chosen to stay on
  // snow (runAt): measured, 35% of this team's run used to be on the mountain road.
  const sp=runAt(g,b,n,SNOWY,'husky',22,G,3)
  if(!sp)return false
  const ux=sp.ux, uy=sp.uy, bear=Math.atan2(uy,ux)
  const run=mod(t*4.6+mod(n,37),44)-22
  const bx=sp.a+ux*run, by=sp.v+uy*run
  // THE TEAM: six dogs in three pairs, 1.6 m between pairs, 0.75 m apart across. Even spacing is
  // the thing being drawn.
  for(let i=0;i<6;i++){
   const row=Math.floor(i/2), sidew=(i%2)?1:-1
   const lead=2.1+row*1.6                                    // how far ahead of the sled this dog is
   const a=bx+ux*lead-uy*sidew*.38, v=by+uy*lead+ux*sidew*.38
   const put=at('husky'+i,a,v)
   const down=put!==plain
   const h=G(g.seed,a,v)
   // THE GALLOP. Every dog on the same gait but a different phase, which is what a team looks like -
   // not in step, but the same rhythm. The back rises and falls once a stride and the legs reach
   // fore and aft, the same bound city/fauna-snow.js gives the wolves.
   const bound=down?0:Math.sin(t*9.2+i*1.1)
   const hz=h+(down?0:Math.max(0,bound)*.09)
   const reach=down?0:bound*.19
   const bz=hz+.42
   // EIGHT BOXES AND A LINE EACH, and the trim is deliberate. Six dogs plus a sled is the second
   // heaviest claim in the chain and a dog at fifteen boxes put it there; what a team reads as is
   // SIX EVENLY SPACED DARK SHAPES, so the boxes go on the things that make the row - the long low
   // body, the level neck and head, the pale mask, the high curled tail and the legs - and the
   // separate lit back, haunch and nose came out. At thirty metres they were never there.
   put(a,v,bz,.3,.8,.3,i%3===1?HUSKYDARK:HUSKY)              // the body: long, low, driving
   put(a,v+.34,bz+.02,.28,.26,.28,HUSKY)                     // chest and shoulders
   put(a,v+.58,bz+.04,.22,.3,.22,HUSKYDARK)                  // the neck, carried LEVEL - a running
   put(a,v+.8,bz+.05,.2,.28,.2,HUSKY)                        // dog's head is out in front, not up
   put(a,v+.93,bz+.02,.16,.16,.14,HUSKYPALE)                 // THE WHITE MASK on the face, and
   put(a,v-.52,bz+.1,.14,.34,.14,HUSKYPALE)                  // THE PALE TAIL carried high and curled:
   for(const d of [-1,1]){                                   // the two marks that say husky, not wolf
    put(a+d*.13,v+.3+reach,hz+.18,.1,.12,.36,HUSKYDARK)      // forelegs, reaching
    put(a+d*.14,v-.28-reach,hz+.18,.1,.12,.36,HUSKYDARK)     // hind legs, pushing
   }
   // THE GANGLINE: the thread from this dog back towards the sled. Thin, dark, and the thing that
   // makes six dogs one team. A line of dogs with no line between them is six dogs.
   put(a+uy*sidew*.19-ux*.5,v-ux*sidew*.19-uy*.5,hz+.4,.05,1.1,.05,LINE,bear+Math.PI/2)
  }
  // THE SLED AND THE MUSHER, which are the man-made geometry: straight edges and a right angle,
  // which nothing else out here has.
  {
   const put=at('sled',bx,by)
   const down=put!==plain
   // THE SLED IS A RIGID 1.5 M OBJECT AND THE GROUND UNDER IT IS NOT FLAT.
   //
   // This took the ground at the sled's anchor point and laid a 1.4 m runner on it. A box cannot be
   // pitched - s.box's eighth argument turns it about the vertical axis only - so on a slope the
   // runner cannot follow the hill, and measured on the Snowcap Divide the downhill end of it stood
   // 0.52 m clear of the snow: a sled visibly flying. Found by the terrain probe, not by eye, and
   // not findable by any check that drives the painters over a flat plane.
   //
   // The whole rig therefore sits on the LOWEST ground under its own footprint, bed, runners,
   // handlebar, load and musher together, because they are one object and have to move as one. It
   // beds into the snow at the high end instead of flying at the low one, and a sled sunk a hand's
   // breadth into snow is what a sled looks like. Same trade as the shadows at shade() above:
   // sinking is invisible, hanging is the fault.
   const h=floorOf(G,g.seed,bx,by,1.5,1.5)
   const rock=down?0:Math.sin(t*5.1)*.03                     // the sled rocks over the snow
   put(bx,by,h+.26+rock,.62,1.5,.1,SLED,bear+Math.PI/2)      // the bed
   put(bx,by,h+.1,.52,1.4,.07,SLEDRAIL,bear+Math.PI/2)       // the runners under it
   put(bx-ux*.5,by-uy*.5,h+.62+rock,.56,.1,.62,SLEDRAIL,bear+Math.PI/2)   // the handlebar at the back
   put(bx+ux*.5,by+uy*.5,h+.46+rock,.5,.12,.46,SLED,bear+Math.PI/2)       // the brush bow at the front
   put(bx,by,h+.42+rock,.44,.9,.22,FUR,bear+Math.PI/2)       // the fur-wrapped load on the bed
   // the musher, standing on the runners behind it, leaning with the sled
   const lean=down?0:Math.sin(t*.9)*.05
   put(bx-ux*.72,by-uy*.72,h+.72,.34,.3,.78,PARKA,bear+Math.PI/2)         // the parka
   put(bx-ux*.72+lean,by-uy*.72,h+1.22,.22,.22,.22,FUR,bear+Math.PI/2)    // the fur hood
   for(const d of [-1,1])
    put(bx-ux*.6-uy*d*.14,by-uy*.6+ux*d*.14,h+.22,.12,.12,.42,PARKA,bear+Math.PI/2)
  }
 }else if(ravenKill(b,n)){
  // WHAT THE PLAYER SEES: a dark red-brown heap on the snow with pale ribs standing out of it and
  // two jet-black birds on top of it, hopping and HAULING - pulling back hard, wings half out for
  // balance. One of them lifts off, circles a metre, and settles again.
  //
  // THE HIGHEST CONTRAST IN THE FILE, and it is why this is the tenth animal. Black on white is the
  // most visible thing it is possible to draw in snow country, and a carcass gives the raven
  // somewhere to be that is also dark - so the claim is visible at two hundred metres as a dark
  // patch, at eighty as a dark patch with things moving on it, and at thirty as two ravens on a
  // kill. Three readings at three distances is as much as a claim in this game can ask for.
  //
  // IT IS ALSO THE ONE PIECE OF STORYTELLING IN THE FILE. There are wolves in these zones
  // (city/fauna-snow.js) and there are reindeer (city/fauna-herds.js), and a reindeer carcass with
  // ravens on it a chunk or two from either of them is a thing that happened. fauna-snow.js makes
  // the same argument about a wolf pack near a herd being worth more than either on its own.
  const sp=spotAt(g,b,n,SNOWY,'raven',G,3)
  if(!sp)return false
  const a=sp.a, v=sp.v
  const h=G(g.seed,a,v)
  const yaw=mod(n*43,360)*Math.PI/180
  const ux=Math.sin(yaw), uy=-Math.cos(yaw)
  // THE CARCASS. Not a lump - a lump is a rock. What makes it read as a dead animal is the RIBCAGE:
  // five pale arcs standing clear of a dark mass, which is the single most recognisable shape in
  // nature and reads at any distance. Drawn proud of the body so none of them is a buried box.
  {
   const put=at('carcass',a,v)
   put(a,v,h+.24,.78,1.5,.44,CARCASS,yaw)                    // the dark body cavity
   put(a-ux*.9,v-uy*.9,h+.16,.56,.6,.3,HIDE,yaw)             // the hide, pulled back off the hind end
   // THE RIBS, and they have to be WIDER than the body, not just taller. Looked at in the game from
   // 7 m they were invisible: at 0.66 against a 0.78 body they only showed above its top face, and
   // that is exactly where the ravens stand - so the one shape that makes a carcass a carcass was
   // covered by the birds feeding on it. At 0.9 they stand out of the hide on BOTH FLANKS as well,
   // which is where a ribcage actually shows, and no bird can be in the way of all five.
   for(let k=0;k<5;k++)
    put(a-ux*(k*.26-.4),v-uy*(k*.26-.4),h+.52,.9,.1,.3,RIB,yaw)
   put(a+ux*1.0,v+uy*1.0,h+.2,.3,.56,.3,HIDE,yaw)            // the neck, stretched out on the snow
   put(a+ux*1.34,v+uy*1.34,h+.18,.26,.34,.26,CARCASS,yaw)    // and the skull at the end of it
   shade(put,G,g.seed,a,v,1.6,1.9)                                  // a big shadow, which is what you see first
  }
  const many=thin?2:3
  for(let i=0;i<many;i++){
   // THE HAUL. A 2.4 s cycle: the bird leans in, grips, and pulls BACK - the whole body travels
   // 25 cm backwards and the head comes up with it. That backward jerk is what a corvid on a
   // carcass does and it is the behaviour, not the bird, that you recognise.
   const cyc=mod(t*.42+i*.37+mod(n,11)/11,1)
   const haul=cyc<.45?Math.sin(cyc/.45*Math.PI):0
   // and one of them is airborne for a stretch of a longer cycle - up, round, and back on
   const fly=i===mod(n,many)?Math.max(0,Math.sin(mod(t*.21+mod(n,13),11)*1.1)-.78)*4.5:0
   const air=clamp(fly)
   const ra=a+ux*(.3-haul*.25)+uy*(i-1)*.52+air*.5
   const rv=v+uy*(.3-haul*.25)-ux*(i-1)*.52
   const put=at('raven'+i,ra,rv)
   const down=put!==plain
   const rh=G(g.seed,ra,rv)
   // it stands ON the carcass, which is 0.46 m up, unless it is in the air
   const bz=rh+(down?.12:.58+air*1.1)
   const beat=air>0?Math.abs(Math.sin(t*11+i)):0
   put(ra,rv,bz,.22,.46,.24,RAVEN)                           // the body
   put(ra,rv-.04,bz+.11,.19,.36,.08,RAVENGLOSS)              // the gloss along its back
   // THE WEDGE TAIL, which is what tells a raven from a crow and is worth its own box
   put(ra-ux*.38,rv-uy*.38,bz+.02,.18,.3,.06,RAVEN)
   // the head, up on the haul - a bird pulling at a carcass has its head HIGHER than its back, which
   // is the opposite of a bird feeding peacefully, and that is the whole read
   const hz=bz+.14+haul*.16
   put(ra+ux*.3,rv+uy*.3,hz,.17,.2,.17,RAVEN)
   put(ra+ux*.46,rv+uy*.46,hz-.02,.1,.22,.1,RAVENBILL)       // THE BILL: heavy, long, a raven's
   put(ra+ux*.26,rv+uy*.26,hz-.1,.16,.14,.1,RAVENGLOSS)      // the shaggy throat hackles
   if(beat)for(const d of [-1,1])                            // wings, out and beating
    put(ra+uy*d*.34,rv-ux*d*.34,bz+.08+beat*.2,.58,.3,.06,RAVEN,yaw)
   else for(const d of [-1,1])                               // or half open for balance on the haul
    put(ra+uy*d*.14,rv-ux*d*.14,bz+.04,.07,.34,.2+haul*.08,RAVEN)
   // NO LEG BOXES WHILE IT IS ON THE CARCASS, and that is a decision rather than an omission. Two
   // 16 cm legs drawn at rh+.5 sat inside the ribcage and the body cavity - measured, 2 sealed boxes
   // of 40 - because the bird's belly is at rh+.46 and the carcass's top is at rh+.46 as well: there
   // is no air between them to put a leg in. Which is also what a bird standing on a carcass looks
   // like, legs sunk in it to the hock. The two boxes went to the wing instead.
  }
 }else return false

 return arcticHares(b,n)?'arcticHares':huskies(b,n)?'huskies':walrus(b,n)?'walrus'
  :arcticFox(b,n)?'arcticFox':ptarmigan(b,n)?'ptarmigan':lemmings(b,n)?'lemmings'
  :snowGeese(b,n)?'snowGeese':ermine(b,n)?'ermine':snowyOwl(b,n)?'snowyOwl':'ravenKill'
}

// ----------------------------------------------------------------------------------------------
// WHAT I LEFT OUT, AND WHY. The brief offered eleven ideas and asked for ten, and the swap is worth
// recording because it is the same judgement city/fauna-insects.js made about the pond skater.
//
//   A POLAR BEAR AND A MUSK OX are not here on purpose: a large-wild-mammal agent was working in
//   parallel and both belong to them. If neither lands, this country wants a musk ox badly - a
//   standing brown wall with a skirt of hair to the snow, which would be the moose's opposite
//   number on the Divide - and it should go on n%13===5, 10 or 11, which this file leaves free for
//   exactly that.
//
//   A SNOW HARE'S TRACKS were listed as a separate animal from the arctic hares. They are the same
//   animal and splitting them would have been a name in the catalogue for nothing: the tracks ARE
//   how the hares are made visible, so they are drawn as part of that claim rather than as an
//   eleventh. See arcticHares above - the trail is the first thing drawn and the largest part of
//   the reason the claim works.
// ----------------------------------------------------------------------------------------------
