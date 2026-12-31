// THE LIVESTOCK - the animals a FARM keeps, as against the animals that live on farmland.
//
// (city/fauna.js is the shape of this work. city/fauna-herds.js is the worked example and the place
// the residue argument is first written down. city/fauna-farmyard.js is the nearest neighbour - the
// goats and the geese - and city/fauna-insects.js holds the size calibration every small animal in
// this game has to obey.)
//
// WHAT WAS ALREADY HERE, AND WHY THAT DECIDED ALL TEN. The farmed country of this world is not
// empty: fauna-herds.js grazes Friesians on the polder and a flock of sheep on every medieval zone
// but the river, fauna-farmyard.js stands goats on the dry stone walls and files geese along the
// canal banks, happenings.js ties horses to the hitching rails of the Western town, and the props
// are there too - the trough, the scarecrow, the hay, the bales and the barns of the Orchards. Every
// one of those is a big, four-square, mid-brown-to-cream animal or object standing still in grass.
//
// So the test each of these ten had to pass was not "is it a farm animal" - it was CAN YOU TELL IT
// FROM THE ONES ALREADY THERE AT THIRTY METRES, which is the only distance that matters. The ten
// that got in, and the one line of each that does the telling:
//
//   hens        a loose SCATTER of small bodies, heads snapping down and up out of time with
//               each other. Nothing else in the farmed world is small AND jerky.
//   cockerel    ONE bird up on a gatepost at windscreen height, with a scythe of a tail. The only
//               single animal in the file, and the only one above a metre off the ground.
//   turkeys     four heavy dark bodies, and a PALE FAN standing up behind one of them.
//   guineaFowl  a tight grey LINE scurrying with its heads up - the geese are a line too, but they
//               are white, twice the size, standing still, and on a canal bank with water behind
//               them. These are in the middle of a field and running.
//   pigs        a long low PINK body with a black wallow under it and a row of tiny ones alongside.
//               The only animal here whose belly is nearly on the ground.
//   donkeys     two small grey animals standing NOSE TO TAIL with enormous vertical ears. The ears
//               and the pairing are the whole silhouette (and see the note on the horses below).
//   alpacas     three tall pale COLUMNS with tiny heads, all pointed the same way. The tallest
//               thing in the file and the only vertical one.
//   sheepdog    a tight knot of sheep CROSSING the field with a low black-and-white streak swinging
//               behind them. See THE DOG AND THE FLOCK below - this one is deliberately built out
//               of an animal that is already in the game.
//   rabbits     a wooden hutch on legs with three small pale animals beside it, one sitting bolt
//               upright. The hutch is what you read first and it is unlike anything else out here.
//   ducklings   a dark pond with one white bird on it and a WAVERING TRAIL of five small ones
//               behind her. Nothing else in this world has young following a parent.
//
// AND THE THREE THAT WERE TURNED DOWN, because the reason is worth more than the list: a PONY, a
// BULL and a pen of CALVES. All three are real farm animals and all three read, at thirty metres, as
// the horse, the cow and the cow this game already has. An eleventh thing that reads like one of the
// ten already there does not add an animal, it makes the one that was there mean less.
//
// (A FARM CAT was written and taken out again. fauna-city.js already has strayCat, and a cat is
//  0.46 m long: on a bale it would have been a speck on a lump, and in the open it would have been
//  the city's cat in a field. The cockerel does the "animal up where your eye already is" job here,
//  and does it with a red comb and a tail you can see from the road.)
//
// ----------------------------------------------------------------------------------------------
// THE HASH RESIDUES THIS FILE TAKES. A residue is a shared resource and this repository has already
// paid for a collision twice - fauna-herds.js records the giant panda losing every chunk it asked
// for to the deer, and fauna-water.js records the swan losing the whole oasis to the camels.
//
//   EVERY ANIMAL IN THIS FILE IS ON A DISTINCT RESIDUE OF 13, and nothing else in city/fauna-*.js
//   claims a chunk on modulo 13 at all. Swept before choosing (grep 'n%' over city/fauna-*.js): the
//   moduli used to CLAIM chunks are 2, 3, 4, 5, 7, 8 and all eleven residues of 11. The only other
//   appearances of 9, 13 and 17 are animation phase offsets - fauna-farmyard.js line 288 is
//   `Math.sin(t*.23 + n%13)*DRIFT`, the drift of the goose line along its bank, which claims nothing
//   and contests nothing. 9 has only nine residues and this file needs ten, so 13 it is.
//
//   n%13===1   hens         n%13===5  pigs       n%13===8   sheepdog
//   n%13===2   cockerel     n%13===6  donkeys    n%13===9   rabbits
//   n%13===3   turkeys      n%13===7  alpacas    n%13===10  ducklings
//   n%13===4   guineaFowl
//   (0, 11 and 12 are deliberately left free for whoever comes next.)
//
// WHAT THAT DOES NOT BUY, AND THE MEASURED PRICE. Taking a modulus of its own means no two of these
// ten can ever contest a chunk. It does nothing at all about the files AHEAD of this one in the
// chain, and on this file's ground those files are thick: n%4===1 is the sheep, the cattle and the
// deer, and n%4===3 is the goats and the crows, so HALF of every medieval and orchard chunk is spoken
// for before this file is asked, and the insects hold six residues of 11 over the same fields.
//
// WHAT EACH OF THEM ACTUALLY GETS, MEASURED AFTER THE OTHER THIRTEEN FILES HAVE TAKEN WHAT THEY
// WANT. Seed 413, +-26 (2,809 chunks, which is the window tools/faunasplit.mjs reports) and +-60
// (14,641 chunks, which is the honest figure - a claim on one residue of thirteen over zones that
// are a few hundred chunks in the near window is at the mercy of which residue fell where):
//
//     claim        +-26   +-60   boxes a chunk   where the +-60 ones are
//     hens            3     27        63         Village 9, Windmills 8, Fields 3, Canal town 3
//     cockerel        2     35        19         Village 14, Windmills 10, Castle 4, Fields 4
//     turkeys         3     44        52         Village 13, Fields 7, Windmills 7, Oak wood 6
//     guineaFowl      2     13        78         Windmills 8, Castle 3, Fields 1, The Heights 1
//     pigs            3     13        63         Fields 6, Oak wood 4, The Heights 2, Orchards 1
//     donkeys         3     40        42         Village 13, Windmills 11, Castle 5, Fields 5
//     alpacas         2     16        33         Windmills 9, Fields 5, The Heights 1
//     sheepdog        3     11        62         Fields 4, The Heights 3, Castle 3, Oak wood 1
//     rabbits         1     30        40         Village 8, Windmills 8, Canal town 5, Fields 4
//     ducklings       2     20        30         Village 7, Windmills 6, Fields 3, Canal town 2
//
// 249 chunks of 14,641 in all. The thinnest in the near window, the rabbits at 1, is simple bad luck
// with which residue landed where - over the wider sweep they are the fourth most common of the ten.
// That is left alone rather than tuned: a residue picked because it happens to be rich in seed 413 is
// a residue that means nothing in seed 414, and every count here would be a different count in a
// different world. The company it is in: panda 1, locustSwarm 1, caravan 2, crows 2, reindeer 2.
//
// THIS FILE IS LAST IN THE CHAIN ON PURPOSE. Put in beside fauna-farmyard.js it would have won those
// contests instead of losing them, and winning them means quietly deleting a share of ten insects
// and the crows that are already landed, measured and written up. The price of going last is paid
// below in the per-animal counts - which are MEASURED, after the other twelve files have taken what
// they want, and not predicted.
//
// ----------------------------------------------------------------------------------------------
// HOW BIG THINGS ARE DRAWN, read off city/fauna-insects.js rather than rediscovered: NOTHING IS
// DRAWN SMALLER THAN ABOUT 0.2 M IN ITS LARGEST DIMENSION, whatever it really measures, because a
// box under that is less than a pixel at the thirty metres you see a field from. The smallest things
// in this file are a duckling (0.26 m long) and a hen's comb (0.14 m), and the existing animals are
// the ruler: fauna-herds.js draws a Friesian 1.44 m long and 1.22 m to the top of its head, and
// fauna-city.js draws a cat 0.46 m long. A hen here is 0.36 m long and 0.6 m to the top of its comb.
//
// AND WHERE THINGS STAND IS ASKED, NOT ASSUMED. Also out of fauna-insects.js, which records what a
// fixed offset from the chunk corner cost it: beetles standing on the white line of a road, with
// every check in the repository green, because no check knows what is underneath an animal. So
// yardAt() below asks the world's own surface() for ground that grows things, and then asks
// b.items whether anything is standing on it - a farm chunk is the one kind of chunk with a
// thirteen-metre barn in it, and an animal placed off a hash lands inside it about once in nine.
//
// EVERY BOX IN THIS FILE GOES THROUGH knocked(), the structures included. Four of these ten bring
// their own piece of geometry - the cockerel's gatepost, the pigs' sty wall, the rabbits' hutch and
// the ducks' pond - and fauna-insects.js has already made the argument for putting those through it
// too: a hutch a car has driven through that stands there untouched is "the one thing this game must
// never do", and a hutch lying on its side with three rabbits still sitting in mid-air beside it is
// worse than either half. So the anchor has its own key at its own place, and anything standing ON
// an anchor comes down to the ground when the anchor goes - the same rule fauna-farmyard.js uses for
// a goat on a wall.
//
// NOTHING HERE CALLS s.box DIRECTLY, which is why this file is not in the register in tools/drawn.mjs
// - that scan looks for the literal `s.box(` and finds none. Same as fauna-herds.js, fauna-insects.js
// and six others. Drawing through put() is the reason, not an oversight: a box that skips put() is a
// box left standing when the rest of the animal falls, which is the half-toppled sheep in
// fauna-herds.js and the thing tools/faunanan.mjs exists to find.
//
// ----------------------------------------------------------------------------------------------
// THE DOG AND THE FLOCK, which is the one animal here built on top of another animal.
//
// A sheepdog on its own is a dog in a field. What makes it a sheepdog is the SHEEP, so this claim
// draws its own flock of six - and that is deliberate duplication, not an oversight. The sheep
// fauna-herds.js draws are GRAZING: scattered loose, heads down, standing still whatever drives
// past, and that is right for what they are. These six are the opposite in every way that reads at
// speed: bunched to two and a half metres, heads UP, crossing the field at three quarters of a metre
// a second, and LEANING AWAY from whichever flank the dog is on. The dog runs a wide arc behind
// them, and the flock's sideways offset is computed from the dog's, so the two cannot drift out of
// agreement - that one number is the relationship, and it is the whole reason this animal is here.
//
// THE DONKEYS AND THE HORSES. happenings.js puts horses at the hitching rails of the Western town,
// which is a DESERTS zone; these donkeys are on the medieval fields, the orchards and the hill
// grazing. The two are never in sight of one another in any world. Even so the donkey is drawn to be
// told apart on its own: two ears 0.44 m long standing straight up off a head a quarter that size,
// grey with the dark cross over its shoulders, two thirds of the horse's bulk, and standing in a
// nose-to-tail pair rather than tied to a rail. If this file ever shares a zone with the horses,
// those are the four things carrying it.
import {MEDS,WINDS} from './world.js'

const mod=(v,n)=>(v%n+n)%n

// ----------------------------------------------------------------------------------- where they go
//
// WRITTEN AS THE FAMILIES LESS WHAT THEY LEAVE OUT, the way fauna-farmyard.js writes GOATY and
// BANKSIDE, so a zone added to MEDS or WINDS arrives here on its own rather than being missed.
//
// THE YARD - where a farmstead actually is in this world, which is a thing worth measuring rather
// than assuming. 'Orchards' is the farm: 56 chunks in the swept window carrying 40 barns, 43
// troughs, 41 scarecrows and 226 hay stacks. 'Fields' is the arable: 45 chunks, 91 hay stacks, 225
// fence sections and 201 runs of dry stone wall. 'Village', 'Canal town' and 'Castle' are built and
// come in anyway, because a yard bird belongs behind a house and the clearance test below is what
// makes that safe - fauna-farmyard.js kept its goats out of the Village for exactly the opposite
// reason, that four goats off a hash were not worth a clearance test, and said so.
//   'Windmills' is in: polder pasture with the farmstalls and cow props on it.
//   'Grand canal' and 'River' are OUT. They are water columns - a third of the chunk is the
//   watercourse and the quays are the geese's.
//   'TULIP FIELDS' IS OUT, and I had it in until I drove out to look at a rabbit hutch and found it
//   standing in the middle of a pink bed. The beds are not items - city/ground.js PAINTS them, the
//   whole way across the chunk - so b.items cannot see them and surface() calls them grass, and
//   nothing in this file or any check in the repository would ever have said a word. Both the files
//   that got here first already knew: fauna-herds.js keeps the cattle out ("the tulip fields are
//   beds the whole way across") and fauna-farmyard.js keeps the geese out of them too. It cost about
//   a sixth of this file's chunks and it is not arguable - a tulip field is a flower crop, and you
//   do not keep rabbits on the crop.
const YARD=z=>z==='Orchards'||z==='Castle'||(MEDS.includes(z)&&z!=='River'&&z!=='Oak wood')
 ||(WINDS.includes(z)&&z!=='Grand canal'&&z!=='Tulip fields')
// THE GRAZING - open worked ground wide enough to put three alpacas or a pair of donkeys in.
// 'The Heights' is in and is the reason the counts below are liveable: 114 chunks of hill pasture
// right beside the start carrying 114 sections of field boundary, which is what says it is grazed
// rather than wild, and fauna-insects.js already records it as the emptiest big zone in the near
// world. 'Oak wood' is out - standing timber, no room for a line of animals - except for the pigs.
const GRAZE=(z,b)=>z==='Orchards'||hill(b)||(MEDS.includes(z)&&z!=='River'&&z!=='Oak wood'
 &&z!=='Village'&&z!=='Castle')
 ||(WINDS.includes(z)&&z!=='Grand canal'&&z!=='Canal town'&&z!=='Tulip fields')
// PANNAGE - turning pigs out into the oak wood for the acorns, which is what an English wood was for
// before it was scenery, plus the muddy arable they wallow in. Measured: every sample of the 'Fields'
// zone's ground comes back from surface() as 'mud', so the one zone in this world that is literally
// mud is the one the pigs are in.
const PANNAGE=(z,b)=>z==='Oak wood'||z==='Fields'||z==='Orchards'||hill(b)
// SHEEP COUNTRY, for the dog to work them on: where fauna-herds.js's own flock lives, less the
// village (houses, stalls, a well and banners - no room to drive a flock through it) and plus the
// orchard and hill grazing, which is where a smallholder's sheep actually are.
const SHEEPLAND=(z,b)=>(MEDS.includes(z)&&z!=='River'&&z!=='Village')||z==='Orchards'||hill(b)

// The flags, once. Same list fauna-farmyard.js and fauna-herds.js use, and for the same reasons:
// off the highways, off the bay's water, off the trails, out of the military ground and out of the
// valley columns, every one of which has its own furniture laid across the whole chunk.
const ok=b=>b.rural&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail

// A ZONE IS ADMITTED BY NAME OR BY EVIDENCE, AND EVIDENCE HAS TO BE PRODUCED PER CHUNK.
//
// Every zone named above is farmed country because the generator says so - 'Fields' is arable,
// 'Orchards' carries this world's barns and troughs, 'Polder farm' is dairy. 'The Heights' is the one
// in these lists admitted on evidence instead: it is 114 chunks of hill right beside the start, and
// what says it is GRAZED hill rather than wild hill is its 114 sections of field boundary. But those
// are spread over about a quarter of it, and the rest of it is pine, boulders, a cemetery and a
// haunted house.
//
// I found that by looking rather than by measuring, which is the point. Every count in this file was
// green and every box was in the right place, and the first pair of donkeys I drove out to see was
// standing in a graveyard between the headstones and the haunted house. So a zone let in on the
// strength of its field boundaries has to show one in the chunk: a boundary, a hay stack, a bale, a
// trough, a barn, a scarecrow, a farm stall - one of the things somebody put there to work the land.
// It costs six chunks of thirty-four across the swept window and it is worth all six.
const HUSBANDRY=['fieldfence','drystone','fence','willowrow','hay','bale','trough','barn','scarecrow',
 'farmstall','windpump','silo','roadbarn','cow','tulipbed','cotton']
const worked=b=>(b.items||[]).some(o=>!o.gone&&HUSBANDRY.includes(o.type))
// 'The Heights' by name, and only where the land is worked. Everywhere else the zone's own name is
// the evidence, so this is one test and not a list of exceptions.
const hill=b=>b.zone==='The Heights'&&worked(b)

const hens=(b,n)=>ok(b)&&YARD(b.zone)&&n%13===1
const cockerel=(b,n)=>ok(b)&&YARD(b.zone)&&n%13===2
const turkeys=(b,n)=>ok(b)&&(YARD(b.zone)||b.zone==='Oak wood')&&n%13===3
const guineaFowl=(b,n)=>ok(b)&&(YARD(b.zone)||GRAZE(b.zone,b))&&n%13===4
const pigs=(b,n)=>ok(b)&&PANNAGE(b.zone,b)&&n%13===5
const donkeys=(b,n)=>ok(b)&&(GRAZE(b.zone,b)||b.zone==='Village'||b.zone==='Castle')&&n%13===6
const alpacas=(b,n)=>ok(b)&&GRAZE(b.zone,b)&&n%13===7
const sheepdog=(b,n)=>ok(b)&&SHEEPLAND(b.zone,b)&&n%13===8
const rabbits=(b,n)=>ok(b)&&YARD(b.zone)&&n%13===9
// A DEW POND IS A HILLTOP THING, which is why 'The Heights' is in here and not only the yard: a
// dew pond is a scrape somebody dug on high ground precisely BECAUSE there is no stream up there
// to water stock at, and hill grazing with a pond in the corner of it is the most ordinary place
// in England to find farm ducks. It is also what keeps this claim from being the thinnest in the
// file: residue 10 is the leanest of the thirteen over the yard zones of this particular window
// (4 chunks of 167, against a mean of 12.8), and the answer to that is a zone with a reason behind
// it rather than a residue chosen to suit one seed - a count tuned to seed 413 is a count that
// means nothing in seed 414.
const ducklings=(b,n)=>ok(b)&&(YARD(b.zone)||hill(b))&&n%13===10

// ------------------------------------------------------------------- is there room, and is it soil
//
// IS ANYTHING ALREADY STANDING HERE. Lifted in shape from fauna-farmyard.js's clear test for the
// goose line, with two exemptions taken from tools/planted.mjs because that file has already worked
// out which items everything else in the world is allowed to stand on: `pave`, the long thin kerb
// strips at known lines, and `inner`, the furniture inside a building, which is not out here at all.
// Everything else that blocks is a thing an animal must not be inside - and on this file's ground
// that list includes a 13 x 11 m barn, the gable fronts of a canal town, a tudor house, the guard
// rails of the hill roads and 516 pines.
const free=(b,px,py,r)=>{
 for(const o of b.items||[]){
  if(!o.block||o.gone||o.pave||o.inner)continue
  if(Math.abs(o.x-px)<(o.w||0)/2+r&&Math.abs(o.y-py)<(o.l||0)/2+r)return false
 }
 return true
}

// GROUND THAT GROWS THINGS. An allowlist and not a denylist, for the reason fauna-insects.js gives:
// there are a handful of natural surfaces and a score of made ones, the made list grows every time
// somebody adds a landmark, and a denylist that has fallen behind stands a pig on a racetrack.
const SOFT=['grass','sand','snow','mud']

// IS THIS SPOT STANDABLE - soft ground AND nothing already standing on it. BOTH questions, because
// asking only one of them is how an animal ends up correctly clear of the barn and standing on the
// road (fauna-insects.js's beetles on the white line) or correctly on grass and inside a tudor house.
//
// EVERY MEMBER OF EVERY GROUP ASKS THIS, not only the spot the group is centred on. That was the
// first version of this file and it was not enough: a brood spreads four metres off its centre and a
// file of guinea fowl ran seventeen, and measured over seed 413 the first version put 61 boxes of
// guinea fowl inside a village tudor and 221 of them on a made surface, with every check in this
// repository green - because no check in this repository knows what is underneath an animal. A member
// that cannot stand is simply not drawn: a brood of five hens reads as a brood of hens exactly as
// well as seven does, which is the answer fauna-farmyard.js gives for a goose whose place in the line
// is inside a mooring post.
// THE SURFACE IS ASKED OVER THE WHOLE FOOTPRINT, five points and not one. An alpaca is 0.4 m from
// its own centre to its own hooves, and asking only about the middle of it put two feet of one on a
// paved path in The Heights and the folded tail of a turkey out over the canal at Canal town - one
// animal each, and both found by measuring rather than by looking, which is the point. `r` is the
// radius the caller already passes for the room test, so the two questions are asked about the same
// patch of ground by construction. Five surface() calls a member is in the same country as
// fauna-water.js's heron, which spends up to sixty of them finding a bank.
const firm=(g,b,a,v,r)=>{
 if(!free(b,a,v,r))return false
 if(!g.world||!g.world.surface)return true
 const q=r*.75
 for(const [dx,dy] of [[0,0],[q,0],[-q,0],[0,q],[0,-q]])
  if(!SOFT.includes(g.world.surface(a+dx,v+dy)))return false
 return true
}

// THE LOWEST GROUND UNDER A FOOTPRINT, nine samples of it, for anything this file lays FLAT.
//
// A box cannot be pitched. A pan laid at the height of the ground under its own MIDDLE stands clear of
// the ground at its downhill end by however far the ground falls between the two, and that is the one
// of the two possible errors you can see: dropping the pan to the lowest ground it covers can only ever
// sink it into the hill, and a pan sunk into the hill is invisible. Floating is the fault; sinking is
// not. tools/hangs.mjs says the same sentence, and it is already what city/fauna-arctic.js lays its
// shadow plates with and what city/groundcover.js lays every flat mark with.
//
// THE DUCK POND DELIBERATELY DOES NOT USE THIS, and that is the other legitimate answer rather than an
// oversight: its rim is 0.44 m deep on purpose, so the rim reaches down past whatever the field does
// and its edge is buried at both ends without the pan having to move. A thing can be made deep enough
// to hide its own edge, or laid on the ground it covers. The wallow's mud is 0.10 m thick and cannot
// be the first, so it is the second.
const panFloor=(G,seed,x,y,w,l)=>{
 let lo=1e9
 for(const dx of [-w/2,0,w/2])for(const dy of [-l/2,0,l/2]){
  const q=G(seed,x+dx,y+dy); if(q<lo)lo=q
 }
 return lo
}

// WHERE IN THE CHUNK THE FARM IS. Sixteen candidates off the chunk hash, well inside the square; the
// first one that is standing on something soft AND has `need` metres of room round it is the answer,
// and the answer is kept on the chunk so this costs sixteen surface() calls once per stream rather
// than once per frame.
//
// ONE SLOT, b.stockSpot, AND THAT IS SAFE because a chunk draws exactly one claim: the chain returns
// the name of the group that drew and two names cannot come back down one return, so no two callers
// with different `need` can ever reach this on the same chunk.
//
// `false` - a chunk that is all road, stone, water or barn - means the painter draws NOTHING there,
// which is right. There are no hens in a car park either.
// `level`, when given, is how much FALL the spot may have across it, in metres, measured four ways
// off the real ground function. EVERY CLAIM HERE THAT DRAWS A FLAT PAN ASKS FOR IT, and that is the
// general rule rather than a note about ponds. A pan is one level sheet - a pond's water, a wallow's
// mud - so it can only go where the field is level: put on a slope it sits at one height while the
// ground round it does not, and one end of it is in the air while the other is inside the hill.
// MEASURED over seed 413 the pond did it first (two ducklings 0.84 m under the hillside they were
// swimming on, invisible inside the terrain mesh, with every other count in this file green), and the
// pigs' wallow did it second - tools/hangs.mjs, 0.73 m of a 3.7 m mud pan standing clear of the ground
// on an Oak wood bank. The pigs had the pond's problem and had not been given the pond's answer; the
// wallow was being laid on the second-steepest of the chunk's sixteen candidate spots, 2.23 m of fall
// across the pan, when nine of the other fifteen were under 0.30 m.
//
// An animal that merely STANDS somewhere needs none of this: it reads the ground under its own feet
// and follows whatever the field does, which is the whole reason G is passed to a painter. The test is
// not "is this animal big" - it is "does this claim lay a level sheet".
function yardAt(g,b,n,need,level,G){
 if(b.stockSpot!==undefined)return b.stockSpot
 b.stockSpot=false
 // no world to ask (a stub harness): the middle of the chunk, so a check is never silently empty
 if(!g.world||!g.world.surface){b.stockSpot={a:b.x+24,v:b.y+24};return b.stockSpot}
 for(let k=0;k<16;k++){
  const a=b.x+9+((n*11+k*29)%30), v=b.y+9+((n*17+k*41)%30)
  if(!firm(g,b,a,v,need))continue
  if(level){
   const z0=G(g.seed,a,v)
   let fall=0
   for(const [dx,dy] of [[1.5,0],[-1.5,0],[0,1.2],[0,-1.2]])
    fall=Math.max(fall,Math.abs(G(g.seed,a+dx,v+dy)-z0))
   if(fall>level)continue
  }
  b.stockSpot={a,v}
  return b.stockSpot
 }
 return b.stockSpot
}

// THE GATEPOST THE COCKEREL STANDS ON, and it is the world's own where the world has one.
//
// city/verge.js hangs a five-bar gate in one field boundary in seven, and its hanging posts are the
// one piece of roadside timber in this game whose top is a FIXED number rather than a hash: 0.26 m
// square, 1.52 m of post with an 0.08 m sawn cap on it, so the cap's top is 1.60 m above the item's
// own base at that point along the run, plus that point's share of the run's fall (`rise`, measured
// along y over the 6 m length, the same field fauna-farmyard.js reads for the dry stone walls).
// Anything hash-driven - the plain section's `top`, which is 1.26 m plus up to 0.105 m off bits of
// H(o,0x3f) - would need a copy of verge.js's own hash in here to stand on, and a copy of somebody
// else's hash is a thing that goes wrong silently the day they change it.
//
// Most chunks have no gate (16 of the 167 yard chunks in the swept window), so where there is none
// the painter stands a post of its own - which is the same answer fauna-farmyard.js gives for a goat
// in an orchard with no wall to climb.
const GATEPOST=1.6
function gateIn(b,n){
 const runs=[]
 for(const o of b.items||[])if(o.type==='fieldfence'&&o.style===1&&!o.gone&&o.l>o.w)runs.push(o)
 if(!runs.length)return null
 const o=runs[n%runs.length]
 const end=((n>>>3)&1)?3:-3                        // which of the two hanging posts
 return {x:o.x, y:o.y+end, z:o.g+(o.rise||0)*(end/(o.l||6))+GATEPOST}
}

// --------------------------------------------------------------------------------------- the paint
//
// THE POULTRY. Russet, buff, speckled and white - a yard of hens is never one colour, and that
// mixture is half of what tells a brood from the one cream flock of sheep in the next field.
const HEN=[0xa8582c,0xd8a35e,0x3a332c,0xefe9da,0x8c5f3a]
const COMB=0xc23a2e, BEAK=0xe0a93a, SHANK=0xd4a258
// The cockerel is NOT one of the hens with a comb on: he is a different bird at a distance, and the
// green-black body with a gold hackle and a slate sickle tail is what makes that true.
const COCKBODY=0x23301f, HACKLE=0xd4932a, SICKLE=0x2b3a42, COCKBREAST=0x8e3524
// Turkeys: bronze, with the pale-tipped fan and the bare red-and-blue head that is the whole bird.
const BRONZE=0x4a3a28, BRONZE2=0x5c4834, FANTIP=0xcdbb95, CARUNCLE=0xb3453a, FACE=0x5b7fa6
// Guinea fowl: slate grey with white pearling, a bald pale head and a bony casque on top of it.
const PEARL=0x4b535c, SPOT=0xc9d1d8, BALD=0x9fb0bd, CASQUE=0x8a6f52, GWATTLE=0xc2504a
// Pigs. A saddleback - dark with a pale band over the shoulders - because a plain pink pig and a
// plain dark pig both read as one lump, and the band is a line across the middle of the animal.
const PORK=[0xd9a493,0x4a3f3a,0xc08977], BAND=0xeadbd2, SNOUT=0xc98a84, WALLOW=0x3a2e24, MUCK=0x5e4b36
const STY=0x9e9887, STY2=0x8b8575
// Donkeys. Grey, with the pale muzzle and eye rings that every donkey has and the dark cross over
// the shoulders that no horse has.
const ASH=[0x8e8a84,0x6f6b66,0xa39d95], PALEMUZZLE=0xd8d2c6, CROSS=0x3f3a35, HOOF=0x4a443c
// Alpacas. Fleece colours, and the point of them is that they are PALE against a green field: three
// cream columns read from the road and three brown ones do not.
const FLEECE=[0xece3cf,0xd2b58e,0x8a6a4c,0x3b3630], ALPFACE=0x5a4f42
// The dog, and the sheep it is driving. The fleece is fauna-herds.js's own cream on purpose: these
// are the same sheep, moving instead of grazing, and a different white would read as a different
// animal and lose the joke.
const COLLIE=0x24262a, COLWHITE=0xf2efe6, COLTAN=0x9a6a3e
const WOOL=0xeae4d6, WOOLSHADE=0xe4ddcd, SHEEPFACE=0x47423c, SHEEPLEG=0x4a443d
// Rabbits, and the hutch. One white with dark points, one grey, one brown.
const BUN=[0xefeae0,0x8d8a85,0x7a5a3e], BUNEAR=0x4a423c, BUNEYE=0xc9b7a8
const HUTCH=0x8a6b4c, HUTCHDARK=0x4e3b28, FELT=0x3f4247, MESH=0x9aa3ae
// The ducks. White farm ducks, not mallards: fauna-water.js has the wild ones, and a white bird
// with an orange bill is the farmyard's.
const DUCK=0xf4f1e8, DUCKWING=0xdcd6c6, BILL=0xe0892b, DOWN=0xd8bf6e, DOWNDARK=0x8a6f3a
const POND=0x3c5560, PONDRIM=0x6b5c45

// ONE HEN. The peck is the animal: a hen scratches, snaps its head to the ground, stands up and
// looks round, and does all of that in jerks rather than smoothly. So the head's height is a STEP
// function of the clock and not a sine - a smooth bob reads as breathing, and breathing is what a
// scarecrow does.
function hen(put,a,v,h,t,i,col){
 const q=mod(t*1.5+i*2.3,4.6)
 const down=q<1.5                                  // head in the dirt
 const look=q>3.4                                  // and up, having a look round
 const hz=down?h+.17:look?h+.54:h+.44
 const lean=down?.08:0                             // the whole bird tips forward onto its beak
 put(a,v-.02,h+.3+lean*.4,.26,.36,.26,col)                        // the body
 put(a,v+.15,h+.34,.23,.2,.24,col)                                // the breast
 put(a,v+.18+lean,hz,.16,.18,.18,col)                             // the head
 // THE COMB, which is the one thing that says chicken, so it is drawn 0.22 m long rather than the
 // 0.14 it started at - the rule this file works to is that a TELL is never under about 0.2 m,
 // whatever it really measures (fauna-insects.js). It also sits clear ON TOP of the head instead of
 // half inside it: at hz+.14 its five visible faces were covered by the head and the breast on the
 // frames the bird has its head down, which is 63 invisible boxes over the swept window.
 put(a,v+.18+lean,hz+.17,.06,.22,.17,COMB)
 put(a,v+.3+lean,hz+.02,.07,.12,.06,BEAK)                          // the beak, clear of the wattle
 // The wattle. Out in FRONT of the chin and not under it: tucked under the head it was visible from
 // directly below the bird and from nowhere else at all.
 put(a,v+.29+lean,hz-.14,.08,.1,.11,COMB)
 put(a,v-.22,h+.42,.14,.16,.2,col)                                // the tail, cocked up
 // The feet. One foot goes BACK when it scratches - a hen rakes the ground before it looks at it,
 // and that one box moving is most of what the brood is doing from a moving car.
 for(const d of [-1,1]){
  const rake=(down&&d<0)?-.11:0
  put(a+d*.07,v+.02+rake,h+.08,.055,.07,.2,SHANK)
 }
}

// THE COCKEREL, once, on something a metre and a half up. What has to survive the road, in order:
// the TAIL - three boxes arching back and up off the rump, which no other bird in this game has -
// the COMB and wattles, and the gold hackle round the neck. The crow is a nine-second cycle: he
// stretches, throws his head back and up, and holds it for half a second.
function cock(put,a,v,h,t,crow){
 const lift=crow*.16, back=crow*.13
 put(a,v-.04,h+.42,.3,.42,.36,COCKBODY)                           // the body
 put(a,v+.17,h+.56+lift*.5,.28,.24,.34,COCKBREAST)                // the breast, up and forward
 put(a,v+.19-back,h+.78+lift,.17,.18,.26,HACKLE)                  // the hackle, which is the collar
 put(a,v+.2-back*1.6,h+.98+lift,.17,.2,.2,COCKBODY)               // the head
 put(a,v+.2-back*1.6,h+1.14+lift,.06,.2,.16,COMB)                 // THE COMB, tall and serrated
 put(a,v+.31-back*1.6,h+.97+lift,.06,.12,.07,BEAK)                // the beak
 for(const d of [-1,1])
  put(a+d*.05,v+.25-back*1.6,h+.86+lift,.05,.07,.12,COMB)         // two wattles hanging under it
 // THE SICKLE TAIL. Three boxes, each further back and higher than the last, which is a scythe in
 // silhouette and is the thing you can read from the far side of a field.
 put(a,v-.27,h+.6,.11,.3,.12,SICKLE)
 put(a,v-.45,h+.76,.1,.26,.11,SICKLE)
 put(a,v-.58,h+.9,.09,.2,.1,COCKBODY)
 for(const d of [-1,1]){
  put(a+d*.08,v+.02,h+.14,.06,.08,.3,SHANK)                       // two legs
  put(a+d*.08,v+.14,h+.01,.07,.14,.05,SHANK)                      // and the feet gripping the post
 }
}

// A TURKEY, and the fan is the point. `fan` is 0 to 1: closed it is two boxes of folded tail behind
// the bird, open it is seven standing up in an arc half as wide again as the bird is long. A turkey
// that never displays is a dark boulder with legs.
function turkey(put,a,v,h,t,i,fan){
 const bob=Math.sin(t*.9+i*1.8)*.03
 put(a,v,h+.56,.44,.64,.44,BRONZE)                                // the body, heavy
 put(a,v+.26,h+.6,.38,.26,.4,BRONZE2)                             // the breast
 put(a,v+.3,h+.82+bob,.15,.16,.3,CARUNCLE)                        // the bare red neck
 put(a,v+.32,h+1.02+bob,.15,.2,.17,FACE)                          // the blue head
 put(a,v+.42,h+1.0+bob,.06,.1,.06,BEAK)
 put(a,v+.44,h+.94+bob,.05,.06,.14,CARUNCLE)                      // THE SNOOD hanging off the beak
 // THE FAN, AND IT IS ALWAYS FIVE BOXES. Folded they lie in a flat row across the back of the bird,
 // which is what a folded tail is; opened they swing out and stand up. It was `if(fan>.04)` round
 // seven feathers with a single slab for the closed pose, and that is a painter that draws a
 // DIFFERENT NUMBER OF BOXES depending on its state - which tools/faunanan.mjs rejects outright (36
 // boxes knocked over against 42 standing), because a painter that cannot be compared with itself
 // box for box is a painter that can leave half an animal standing and have nobody notice. Five and
 // not seven so that the folded row does not overlap itself: 0.1 m feathers at 0.11 m centres touch,
 // where seven would have buried the inner three.
 for(let k=0;k<5;k++){
  const off=(k-2)/2
  put(a+off*(.22+fan*.5),v-.34-Math.abs(off)*.06*fan,h+.5+fan*(.3-Math.abs(off)*.07),
   .1,.08+(1-fan)*.18,.2+fan*(.42-Math.abs(off)*.14),k%2?BRONZE2:FANTIP)
 }
 for(const d of [-1,1])put(a+d*.12,v+.04,h+.2,.08,.1,.44,SHANK)   // two long legs
}

// A GUINEA FOWL. Heads UP on a short vertical neck, which is the opposite of the hens, and the body
// pearled with white - at a distance the pearling is what makes it grey-AND-white rather than grey,
// and grey-and-white moving in a line is the whole animal.
//
// BUILT ALONG A DIRECTION VECTOR, like fauna-city.js's cat and the collie below, rather than facing
// +v like the camels and the reindeer do. It has to be: this file shuttles the line up its lane and
// back down again, and a bird facing +v on the way back is a bird running backwards.
//
// THE PEARLING IS DRAWN PROUD OF THE BODY and not on it. Measured: at 0.09 m off the centre of a
// body 0.28 m wide, both pearl boxes were ENTIRELY INSIDE it - 94 invisible draw calls over the
// swept window, every count and colour green, and in the game a plain grey bird. A box inside
// another box is never drawn (tools/buried.mjs), and that applies to an animal's own boxes as much
// as to a rock's.
function guinea(put,a,v,h,t,i,run,nx,ny){
 const ox=-ny, oy=nx
 const stride=Math.sin(t*6+i*1.4)*.05
 const P=(fwd,side,dz,w,l,d,c)=>put(a+nx*fwd+ox*side,v+ny*fwd+oy*side,h+dz,w,l,d,c)
 P(0,0,.34,.28,.44,.32,PEARL)                                      // the hunched body
 P(-.08,0,.51,.24,.28,.08,SPOT)                                    // the pearling: over the back,
 P(.02,.17,.32,.1,.26,.12,SPOT)                                    //   and proud of each flank, where
 P(-.06,-.17,.3,.1,.24,.12,SPOT)                                   //   it can actually be seen
 P(.2,0,.52,.14,.15,.22,BALD)                                      // the bare neck, upright
 P(.21,0,.68,.14,.17,.15,BALD)                                     // the small bald head
 P(.21,0,.79,.05,.09,.11,CASQUE)                                   // THE CASQUE, the horn on its head
 P(.3,0,.68,.05,.08,.05,BEAK)
 for(const d of [-1,1])P(.26,d*.05,.62,.04,.05,.09,GWATTLE)        // two red wattles
 P(-.3,0,.3,.14,.16,.16,PEARL)                                     // the short tail, pointing down
 for(const d of [-1,1])P(.02+(run?stride*d:0),d*.06,.1,.05,.07,.24,SHANK)
}

// THE SOW. Her belly is nearly on the ground and that is the silhouette: everything else out here
// stands on legs you can see daylight under. Rooting is the movement - the head goes down into the
// mud and swings side to side, which is what a pig does all day.
function sow(put,a,v,h,t,i,col,root){
 const swing=Math.sin(t*1.3+i*2.1)*.1*root
 put(a,v,h+.5,.6,1.16,.52,col)                                    // the barrel
 put(a,v+.5,h+.52,.56,.34,.5,col)                                 // the shoulders
 put(a,v+.04,h+.74,.56,.9,.12,BAND)                               // THE SADDLE, a band over the back
 put(a+swing,v+.74,h+.44-root*.12,.42,.36,.34,col)                // the head, down in it
 put(a+swing,v+.94,h+.38-root*.14,.26,.16,.2,SNOUT)               // the flat snout
 for(const d of [-1,1])
  put(a+swing+d*.15,v+.8,h+.6-root*.1,.16,.2,.1,col)              // two ears, forward over the eyes
 put(a,v-.6,h+.6,.09,.12,.16,col)                                 // the tail
 put(a+.07,v-.66,h+.7,.08,.1,.08,col)                             // and the curl on the end of it
 for(const d of [-1,1])for(const k of [-1,1])
  put(a+d*.2,v+k*.42,h+.15,.14,.16,.32,col)                       // four short legs
}

// A PIGLET, AND IT DRAWS THE SAME NINE BOXES EITHER WAY. Asleep it is flat on its side with its legs
// out; awake it is up on them. The first version drew three boxes asleep and nine awake, which
// tools/faunanan.mjs rejects (31 boxes knocked over against 49 standing) - and rightly, because a
// piglet a car has hit is drawn asleep, so being run over SHRANK the litter instead of flattening it.
function piglet(put,a,v,h,t,i,col,asleep){
 const jig=asleep?0:Math.sin(t*3.1+i*2.6)*.03
 const z=asleep?.13:.24+jig                        // flat on its side, or up on its feet
 const l=asleep?.42:.34, w=asleep?.3:.22, d=asleep?.22:.22
 put(a,v,h+z,w,l,d,col)                                            // the body
 put(a,v+.26,h+(asleep?.12:.26+jig),asleep?.2:.17,.16,.18,col)     // the head
 put(a,v+(asleep?.4:.32),h+(asleep?.1:.22+jig),.1,.1,.1,SNOUT)     // the snout
 for(const d2 of [-1,1])
  put(a+d2*.07,v+.25,h+(asleep?.2:.38+jig),.07,.09,.07,col)        // two ears, proud of the skull
 for(const d2 of [-1,1])for(const k of [-1,1])
  // asleep, the four trotters are out sideways on the ground rather than under the body
  put(a+d2*(asleep?.19:.08),v+k*.12,h+(asleep?.05:.07),asleep?.14:.06,.07,asleep?.07:.16,col)
}

// A DONKEY. The ears, and then the cross. `turn` is which way the head is pointing - a nose-to-tail
// pair faces opposite ways, which is the shape of the pair and also what donkeys do, standing head
// to tail in the summer to keep the flies off each other's faces.
function donkey(put,a,v,h,t,i,col,turn){
 const nod=Math.sin(t*.6+i*1.9)*.035
 const flick=Math.sin(t*2.2+i*3.1)                                 // the tail, keeping the flies off
 const swivel=Math.sin(t*.8+i*2.4)*.05                             // one ear forward, one back
 const f=turn                                                      // +1 head at +v, -1 head at -v
 put(a,v,h+.8,.48,1.02,.5,col)                                     // the barrel
 put(a,v-f*.1,h+1.06,.44,.76,.08,CROSS)                            // THE DORSAL STRIPE down its back
 put(a,v+f*.3,h+1.04,.5,.1,.08,CROSS)                              //   and the CROSS over the shoulder
 put(a,v+f*.46,h+.96+nod,.34,.36,.42,col)                          // the neck
 put(a,v+f*.08,h+1.12,.14,.58,.12,CROSS)                           // the hogged mane along it
 put(a,v+f*.7,h+1.2+nod,.26,.46,.28,col)                           // the head, long
 put(a,v+f*.92,h+1.14+nod,.2,.16,.18,PALEMUZZLE)                   // the pale muzzle
 for(const d of [-1,1]){
  // THE EARS. 0.44 m standing straight up off a head 0.28 m deep - four times the length of any
  // other ear in this game, and the only reason this animal is not a small horse.
  put(a+d*.09+swivel*d,v+f*.56,h+1.54+nod,.1,.11,.44,col)
  put(a+d*.09+swivel*d,v+f*.56,h+1.72+nod,.08,.08,.12,CROSS)       // the dark tips
 }
 put(a,v-f*.56,h+.84,.1,.12,.3,col)                                // the tail
 put(a+flick*.05,v-f*.6,h+.6,.09,.1,.2,CROSS)                      //   and its tufted end
 for(const d of [-1,1])for(const k of [-1,1])
  put(a+d*.17,v+k*.38,h+.38,.12,.14,.7,col)                        // four legs
 for(const d of [-1,1])for(const k of [-1,1])
  put(a+d*.17,v+k*.38,h+.05,.13,.15,.12,HOOF)                      //   and four black hooves
}

// AN ALPACA. A woolly barrel on long thin legs with a VERTICAL neck on top - the only animal in this
// file that is taller than it is long, which is what makes three of them read as a row of columns.
// `stare` is 0 going about its business and 1 with a car coming: the neck goes bolt upright and the
// head comes round to face the road. Every alpaca in a field does this at once and it is unmistakable.
function alpaca(put,a,v,h,t,i,col,stare){
 const chew=Math.sin(t*2.4+i*1.6)*.02
 const graze=stare?0:Math.max(0,Math.sin(t*.31+i*2.2))             // head down to the grass, then up
 const lean=graze*.34
 put(a,v,h+.88,.5,.78,.54,col)                                     // the fleece barrel
 put(a,v-.4,h+.9,.46,.2,.46,col)                                   // the woolly rump
 put(a,v+.34+lean*.5,h+1.26-lean*.26,.28,.3,.56,col)               // THE NECK, vertical
 put(a,v+.4+lean*1.3,h+1.54-lean*.62,.2,.3,.22,col)                // the head
 put(a,v+.52+lean*1.4,h+1.5-lean*.64+chew,.15,.14,.14,ALPFACE)     // the dark face
 for(const d of [-1,1])
  put(a+d*.06,v+.36+lean*1.3,h+1.68-lean*.6,.05,.05,.17,col)       // two banana ears
 for(const d of [-1,1])for(const k of [-1,1])
  put(a+d*.19,v+k*.3,h+.4,.1,.11,.72,col)                          // four long thin legs
}

// THE DOG. Low, long, and carried head-down and forward, which is a collie working and not a dog
// standing about. The tail streams out behind at hock height; a collie never lifts it at the sheep.
function collie(put,a,v,h,t,i,dx,dy){
 const gait=Math.sin(t*9+i)*.05
 // Which way it is going, as a unit vector - the dog's body points along its own arc, and because
 // s.box takes no yaw through plain() the body is built out of boxes offset ALONG that vector
 // rather than rotated, the same construction fauna-city.js's cat uses.
 const l=Math.hypot(dx,dy)||1, nx=dx/l, ny=dy/l, ox=-ny, oy=nx
 put(a,v,h+.32,.2,.52,.22,COLLIE)                                  // the body, long and low
 put(a+nx*.26,v+ny*.26,h+.34,.21,.22,.24,COLWHITE)                 // the white chest and shoulders
 put(a+nx*.42,v+ny*.42,h+.3,.15,.26,.16,COLLIE)                    // the head, carried LOW
 put(a+nx*.52,v+ny*.52,h+.28,.07,.12,.12,COLWHITE)                 // the white blaze down the muzzle
 // The tan. NOT a spot on the cheek, which is where this started: a 6 cm box inside a 15 cm head is
 // seven invisible draw calls and no colour at all. Two eyebrow spots proud on top of the skull,
 // which is what a tricolour collie has and which read as the dog looking at you.
 for(const d of [-1,1])
  put(a+nx*.46+ox*d*.045,v+ny*.46+oy*d*.045,h+.38,.05,.07,.05,COLTAN)
 for(const d of [-1,1])
  put(a+nx*.38+ox*d*.07,v+ny*.38+oy*d*.07,h+.42,.05,.05,.1,COLLIE) // two pricked ears
 put(a-nx*.38,v-ny*.38,h+.24,.07,.34,.08,COLLIE)                   // the tail, streamed out low
 put(a-nx*.58,v-ny*.58,h+.22,.06,.16,.07,COLWHITE)                 //   with the white tip
 for(const d of [-1,1])for(const k of [-1,1])
  put(a+nx*(k*.16+gait*k)+ox*d*.07,v+ny*(k*.16+gait*k)+oy*d*.07,h+.13,.06,.07,.26,COLLIE)
}

// A DRIVEN SHEEP. The same cream as fauna-herds.js's grazing flock, deliberately, and everything
// else about it the opposite: the head is UP and forward instead of down in the grass, and the legs
// are striding instead of planted.
function driven(put,a,v,h,t,i){
 const stride=Math.sin(t*4.4+i*1.7)*.07
 put(a,v,h+.44,.5,.84,.46,WOOL)                                    // the fleece
 put(a,v+.3,h+.5,.42,.3,.4,WOOLSHADE)                              // the shoulders
 put(a,v+.54,h+.62,.26,.3,.26,SHEEPFACE)                           // the dark face, UP
 put(a,v+.66,h+.76,.3,.16,.1,SHEEPFACE)                            //   and its ears
 for(const d of [-1,1])for(const k of [-1,1])
  put(a+d*.17,v+k*.29+stride*k,h+.1,.1,.11,.34,SHEEPLEG)           // four dark legs, striding
}

// A RABBIT. `up` sits it bolt upright on its haunches, which is the pose that reads - a rabbit flat
// in the grass is a stone. The ears are 0.22 m and are the animal.
// A RABBIT, EIGHT BOXES EITHER WAY. `up` sits it bolt upright on its haunches, which is the pose that
// reads - a rabbit flat in the grass is a stone - and the ears are 0.22 m and are the animal. The two
// poses draw the same eight parts in different places, not six and eight: tools/faunanan.mjs caught
// that (40 boxes knocked over against 38 standing) and the rule behind it is fauna-herds.js's, that a
// painter which cannot be compared with itself box for box can leave half an animal standing.
function rabbit(put,a,v,h,t,i,col,up){
 const twitch=Math.sin(t*7+i*2.2)*.012                             // the nose, which never stops
 const ear=Math.sin(t*1.1+i*1.8)*.04
 // the body: a vertical column sitting up, a long low loaf crouched
 put(a,v,h+(up?.3:.2),up?.22:.24,up?.2:.34,up?.4:.22,col)
 put(a,v+(up?.04:.2),h+(up?.54:.22),up?.17:.18,up?.17:.16,.18,col) // the head
 put(a,v+(up?.13:.29)+twitch,h+(up?.5:.19),.09,.08,.09,BUNEYE)     // the nose
 for(const d of [-1,1])
  // TWO EARS: straight up when it is sitting up, laid back along the body when it is flat
  put(a+d*.05+(up?ear*d:0),v+(up?.02:.1),h+(up?.74:.32),.06,up?.06:.2,up?.22:.07,BUNEAR)
 put(a,v-(up?.12:.2),h+(up?.12:.19),up?.14:.1,up?.14:.1,up?.2:.1,up?col:BUN[0])  // haunches, or scut
 for(const d of [-1,1])
  put(a+d*.1,v-(up?-.1:.04),h+.07,.06,.18,.14,col)                 // the long back feet
}

// THE DUCK AND HER DUCKLINGS. The duckling is 0.26 m long, which is above the floor this game can
// draw, and five of them in a line that WAVERS is the only thing in this world where one animal is
// following another.
function duckHen(put,a,v,h,t,tip){
 put(a,v,h+.26,.3,.5,.3,DUCK)                                      // the body
 put(a,v-.06,h+.42,.3,.36,.1,DUCKWING)                             // the folded wing
 put(a,v-.28,h+.34,.14,.16,.12,DUCK)                               // the tail
 // THE UP-END. A duck that is feeding is a tail in the air and no head at all, and it is the one
 // movement nothing else here makes. `tip` is 0 to 1.
 const neck=.34-tip*.5
 put(a,v+.2,h+.4+neck*.4,.14,.15,.22,DUCK)                         // the neck
 put(a,v+.26,h+.52+neck,.15,.19,.16,DUCK)                          // the head
 put(a,v+.38,h+.5+neck,.08,.14,.07,BILL)                           // the orange bill
 // THE TAIL, and it is drawn at every moment rather than only when she is up-ended - a box that
 // comes and goes with the animal's state is a box that goes missing the frame a car hits her, and
 // tools/faunanan.mjs is the check that insists the two can be compared.
 put(a,v-.3-(1-tip)*.02,h+.3+tip*.26,.13,.14+(1-tip)*.1,.16+tip*.14,DUCK)
 // No feet. A duck ON WATER has none showing, and the two that were here were 5 cm boxes under the
 // body with every face covered by it - six invisible draw calls a chunk saying nothing.
}

function duckling(put,a,v,h,t,i){
 const paddle=Math.sin(t*5+i*1.9)*.015
 put(a,v,h+.17,.2,.26,.18,DOWN)                                    // the body
 put(a,v-.02,h+.26,.17,.16,.06,DOWNDARK)                           // the dark down on its back
 put(a,v+.14,h+.24+paddle,.13,.13,.13,DOWN)                        // the head
 put(a,v+.24,h+.235+paddle,.06,.13,.055,BILL)                      // the bill, proud of the head
}

// CLAIMS: hens cockerel turkeys guineaFowl pigs donkeys alpacas sheepdog rabbits ducklings
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true: tools/faunasplit.mjs calls the chain itself
// and counts per CLAIM, so a claim that has been wired up and draws nothing fails there. A boolean
// cannot carry that, and a check that settles for "something in this chunk moved" passes happily on
// a dead painter, because flags, level crossings and sailboats move too.
export function livestockFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 // HOW MUCH ROOM THIS CLAIM NEEDS, asked before the spot is chosen rather than after. A pair of
 // donkeys wants three metres; a brood of hens spread over four wants rather more.
 const need=sheepdog(b,n)?2.2:pigs(b,n)||hens(b,n)||ducklings(b,n)?3.4:2.6
 // THE CLAIMS THAT LAY A FLAT PAN ASK FOR LEVEL GROUND - the duck pond's water and the pigs' wallow.
 // Same number for both: the pan may not sit more than 0.28 m off the ground it covers, which is what
 // the pond was measured to need and there is no reason a wallow needs anything different.
 const pan=ducklings(b,n)||pigs(b,n)
 const spot=yardAt(g,b,n,need,pan?.28:0,G)
 if(!spot)return false                          // all road, all stone, or all barn - nothing stands here
 const sx=spot.a, sy=spot.v
 // one helper, because every animal here wants the same thing: this member's own put, keyed to this
 // member's own position, so a car in the middle of a brood takes down the birds it actually hit.
 const at=(key,a,v)=>knocked(s,g,b.id+'/'+key,a,v,G(g.seed,a,v))||plain
 // the same, for an animal whose SURFACE is not the terrain under it - the pond is level and the
 // field it is scraped out of is not, so the ducks topple onto the water rather than onto the hill
 const at2=(key,a,v,gz)=>knocked(s,g,b.id+'/'+key,a,v,gz)||plain
 const alarm=!!s.hitNear
 // HOW MANY OF THE GROUP ACTUALLY GOT DRAWN. Every member of a scattered group can be turned away
 // by firm(), and on one donkey chunk of seed 413 both of them were - which left the chain reporting
 // 'donkeys' for a chunk with no donkey in it, and with the old happenings.js ladder skipped behind
 // it. A claim that draws nothing hands the chunk back instead.
 let drew=0

 if(hens(b,n)){
  // MEASURED, seed 413: 3 chunk(s) in +-26 and 27 in +-60, 63 boxes each - Village, Windmills, Fields, Canal town.
  // WHAT THE PLAYER SEES: seven small birds scattered loose over four metres of yard, each one
  // snapping its head down into the dirt, raking a foot back and standing up to look round, and all
  // seven doing it out of time with each other. You read the SCATTER and the SNAP.
  for(let i=0;i<7;i++){
   const a=sx-2+((i*7)%5)*1.05, v=sy-2+((i*11)%5)*1.08
   if(!firm(g,b,a,v,.45))continue                // a bird with no soil or no room is simply not drawn
   const h=G(g.seed,a,v)
   const put=at('hen'+i,a,v)
   // ALARMED, the brood stops pecking and stands up - the step function is forced to its top. Not a
   // scatter: a hen's answer to a car is to freeze with its head up and then run the wrong way, and
   // freezing is the half of that which reads.
   hen(put,a,v,h,alarm?0:t,alarm?8:i,HEN[(n+i*3)%HEN.length])
   drew++
  }
 }else if(cockerel(b,n)){
  // MEASURED, seed 413: 2 chunk(s) in +-26 and 35 in +-60, 19 boxes each - Village, Windmills, Castle, Fields.
  // WHAT THE PLAYER SEES: one bird, a metre and a half up on a gatepost at the field's edge, black
  // and gold with a red comb and a tail like a scythe, who every nine seconds stretches up and
  // throws his head back. He is the only animal in this file you meet at windscreen height.
  const gate=gateIn(b,n)
  // THE POST. The world's own gatepost where the chunk has a five-bar gate hung in its boundary;
  // otherwise one of this painter's own, stood on the clear ground yardAt found. Either way the
  // cockerel's feet are at the top of it, and the post goes through knocked() like everything else -
  // a post a car has driven through has to go down, and the bird on it has to come down with it.
  const px=gate?gate.x:sx, py=gate?gate.y:sy
  const pg=G(g.seed,px,py)
  const postPut=at('cockpost',px,py)
  const postDown=postPut!==plain
  let top=gate?gate.z:pg+1.34
  if(!gate){
   postPut(px,py,pg+.66,.26,.26,1.32,HUTCH)                        // the post
   postPut(px,py,pg+1.36,.31,.31,.08,0x9c8362)                     // its sawn cap
   postPut(px,py+.3,pg+1.0,.08,.5,.1,HUTCH)                        // the stub of rail off the side
   postPut(px,py,pg-.06,.5,.5,.16,MUCK)                            // the soil rammed round the foot
  }
  // Knocked over, or standing on a post that has been, he is on the ground: the same rule
  // fauna-farmyard.js uses to bring a goat off a wall.
  const bird=at('cockerel',px,py)
  const down=bird!==plain||postDown
  const crow=down?0:(mod(t*1+n%9,9)<.62?1:0)
  cock(bird,px,py,down?pg:top,t,crow)
  drew++
 }else if(turkeys(b,n)){
  // MEASURED, seed 413: 3 chunk(s) in +-26 and 44 in +-60, 52 boxes each - Village, Fields, Windmills, Oak wood.
  // WHAT THE PLAYER SEES: four heavy bronze birds walking a slow line across the stubble, and one of
  // them with a pale fan standing up behind it that opens and shuts over seven seconds. The fan is
  // the animal; the other three are what tells you it is a flock of them.
  const dir=(n%2)?1:-1
  for(let i=0;i<4;i++){
   const a=sx+dir*(i*1.25-1.9), v=sy+((i*5)%3)*1.3-1.3
   if(!firm(g,b,a,v,.6))continue
   const h=G(g.seed,a,v)
   const put=at('turkey'+i,a,v)
   const down=put!==plain
   // one bird displays, and a car coming makes every one of them do it - a turkey's answer to
   // anything at all is to put its tail up
   const show=i===((n>>>4)%4)
   const fan=down?0:alarm?1:show?Math.max(0,Math.sin(t*.9+i))**.6:0
   turkey(put,a,v,h,t,i,fan)
   drew++
  }
 }else if(guineaFowl(b,n)){
  // MEASURED, seed 413: 2 chunk(s) in +-26 and 13 in +-60, 78 boxes each - Windmills, Castle, Fields, The Heights.
  // WHAT THE PLAYER SEES: six small slate-grey birds pearled with white, scurrying nose to tail in a
  // tight single file with their heads up - the line running up the field, turning at the end of it
  // and scurrying back. The geese two fields over are a line as well; these are half the size, grey,
  // and they do not stop.
  //
  // WHICHEVER LANE HAS ROOM, and not the one the hash wants - the same construction the flock below
  // uses and the same lesson fauna-farmyard.js learned with the geese and the hedged canal bank. A
  // line that runs twenty metres is too long to clearance-test where the birds are standing THIS
  // frame (a bird that blinks out mid-stride is worse than a bird in a tree), so the LANE is tested
  // once at seven points for soil and for room, and a chunk where neither lane will do gets no file.
  const lane=lx=>{
   let c=0
   for(let k=0;k<7;k++)if(firm(g,b,lx,b.y+12+k*3.6,1))c++
   return c
  }
  const first=((n>>>5)&1)?b.x+15:b.x+33
  const second=first===b.x+15?b.x+33:b.x+15
  const lx=lane(first)>=6?first:lane(second)>=6?second:null
  if(lx===null)return false
  // THE SHUTTLE. The head of the file swings nine metres up the lane and nine back on a sine, and
  // the file's FACING is that sine's own derivative, so the birds turn round when the line does
  // instead of spending half the beat running backwards. Both are read off one phase, which is why
  // they cannot fall out of step.
  const ph=t*.36+n%7
  const head=b.y+24+Math.sin(ph)*9
  const dy=Math.cos(ph), dl=Math.abs(dy)||1
  const ny=dy/dl                                 // +1 up the lane, -1 back down it
  for(let i=0;i<6;i++){
   // 0.86 m apart, which is twice a bird's own length - the first version spaced them 0.42 m and
   // stood six guinea fowl inside each other, which is what the buried-box count was telling me.
   const a=lx+Math.sin(t*1.1-i*.8)*.3           // the waver down the line
   const v=head-ny*i*.86
   const h=G(g.seed,a,v)
   const put=at('guinea'+i,a,v)
   guinea(put,a,v,h,t,i,put===plain,0,ny)
   drew++
  }
 }else if(pigs(b,n)){
  // MEASURED, seed 413: 1 chunk in +-26 and 1 in +-60, 63 boxes each - Oak wood. (This line used to say
  // "3 chunk(s) in +-26 and 13 in +-60, Fields, Oak wood, The Heights, Orchards" and that has not been
  // true for a while: re-counted through the chain itself, the pig claim now wins exactly ONE chunk in a
  // 14,641-chunk sweep, against 9 to 19 for every other claim in this file. Something upstream - which
  // zones count as pannage, or which file in the chain gets to those chunks first - has squeezed it, and
  // that is worth someone's attention on its own. It is recorded here rather than left as a number that
  // reads as evidence and is not. It also means this claim is a thread: tools/faunasplit.mjs wants every
  // claim to draw SOMEWHERE, and there is one chunk in the world holding that up.)
  // WHAT THE PLAYER SEES: a long low pink-and-dark sow standing in a black wallow with her snout in
  // it, five piglets along her flank - two of them flat out asleep - and, where there is a farm
  // rather than a wood, a low stone sty wall behind the lot of them.
  const a0=sx, v0=sy
  // THE PAN SITS ON THE LOWEST GROUND IT COVERS, not on the ground under its own middle, and that is
  // the whole of the hanging fix. A box cannot be pitched: a 3.7 m by 2.9 m sheet laid at the height
  // of the point in the middle of it stands clear of the ground at its downhill end by however far
  // the ground falls between the two, and on seed 413's Oak wood bank at chunk -25,-9 that was
  // measured at 0.73 m of mud floating in the air (tools/hangs.mjs). Dropping it to the lowest ground
  // under its own footprint can only ever SINK it into the hill, and mud sunk into the hill is
  // invisible, which is what the uphill lip of a scrape looks like anyway. Floating is the fault;
  // sinking is not. (Same answer, same nine samples, as the arctic shadow plates in
  // city/fauna-arctic.js, and the same sentence groundcover.js lays every flat mark with.)
  //
  // yardAt() has already refused any spot with more than 0.28 m of fall across it, so the sink this
  // can produce is small by construction: the levelness test stops the pan being cut into a bank, and
  // this stops it hanging off one. Either on its own leaves half the fault behind.
  const h0=panFloor(G,g.seed,a0,v0,3.7,2.9)
  // THE WALLOW, which is what makes this a sty and not a pig standing in a field. Three flat dark
  // boxes just proud of the ground with a trodden muck rim, through knocked() with the rest.
  const mudPut=at('wallow',a0,v0)
  mudPut(a0,v0,h0+.03,3.1,2.3,.12,WALLOW)
  mudPut(a0+.9,v0-.7,h0+.04,1.5,1.3,.1,WALLOW)
  mudPut(a0,v0,h0-.01,3.7,2.9,.1,MUCK)
  // The sty wall, only where there is a farmstead. A wall in the middle of an oak wood would be a
  // wall in the middle of an oak wood.
  if(YARD(b.zone)){
   const wallPut=at('sty',a0,v0-2)
   for(let k=0;k<3;k++)
    wallPut(a0-1.6+k*1.6,v0-2.1,h0+.3,1.58,.42,.6,k%2?STY:STY2)
   wallPut(a0,v0-2.1,h0+.63,4.8,.5,.1,STY2)                        // the coping along the top of it
  }
  const col=PORK[n%PORK.length]
  // THE WHOLE FAMILY STANDS ON THE WALLOW'S OWN LEVEL, not on the terrain under each pig. A wallow is
  // a scrape - somebody's pigs have trodden it flat - so the pan is drawn flat, and a pig sampling
  // the hillside under itself stands in mid-air over its own mud or sinks through it. Measured: on
  // one of the six chunks a sleeping piglet's snout was INSIDE the wallow pan, which is what the
  // buried-box count was pointing at. Same argument as the ducks on the pond below, and the same
  // at2() - knocked() still keys each pig at its own place, with the pan as what it falls onto.
  // THE PIGS STAND ON THE MUD, NOT IN IT. The pan's own top is h0+0.09, and a pig drawn from h0 has
  // its feet inside it - measured, all eight trotters of the two sleeping piglets were entirely
  // within the pan box, 32 invisible draw calls a chunk, and a box inside another box is never drawn
  // whether the box round it is a barn or the animal's own wallow.
  const hm=h0+.09
  const sowPut=at2('sow',a0,v0,hm)
  sow(sowPut,a0,v0,hm,t,n%5,col,sowPut===plain?1:0)
  drew++
  for(let i=0;i<5;i++){
   // 0.55 m apart along the sow's flank and kept inside the pan rather than scattered 2.3 m off it:
   // the first version spaced them 0.5 m, which had piglets standing inside each other, and then
   // 0.74 m, which walked the far one off the mud.
   const a=a0+.6+((i*7)%3)*.55, v=v0-.8+((i*5)%4)*.55
   const h=hm
   const put=at2('piglet'+i,a,v,hm)
   // two of the five asleep, and a piglet a car has hit is down whatever it was doing
   piglet(put,a,v,h,t,i,i%3===2?BAND:col,i<2||put!==plain)
  }
 }else if(donkeys(b,n)){
  // MEASURED, seed 413: 3 chunk(s) in +-26 and 40 in +-60, 42 boxes each - Village, Windmills, Castle, Fields.
  // WHAT THE PLAYER SEES: two small grey animals standing NOSE TO TAIL, each with its head beside the
  // other's rump, ears straight up and swivelling, tails going. They are standing still, like the
  // cattle in the polder, because the thing that moves out here is the deer - but the ears move.
  const side=(n%2)?1:-1
  for(let i=0;i<2;i++){
   const a=sx+side*(i?.9:-.9), v=sy+(i?1.1:-1.1)
   if(!firm(g,b,a,v,.9))continue
   const h=G(g.seed,a,v)
   const put=at('donkey'+i,a,v)
   // facing opposite ways, which is the shape of the pair and the reason they stand like this
   donkey(put,a,v,h,t,i,ASH[(n+i)%ASH.length],i?-1:1)
   drew++
  }
 }else if(alpacas(b,n)){
  // MEASURED, seed 413: 2 chunk(s) in +-26 and 16 in +-60, 33 boxes each - Windmills, Fields, The Heights.
  // WHAT THE PLAYER SEES: three tall pale columns in a row with tiny heads on top, all facing the
  // same way - and when a car gets inside eighty metres, every neck in the row goes bolt upright at
  // once and every head comes round to look at it. That is what alpacas do and it is the whole joke.
  for(let i=0;i<3;i++){
   const a=sx-1.7+i*1.7, v=sy+((i*5)%3)*.9-.9
   if(!firm(g,b,a,v,.8))continue
   const h=G(g.seed,a,v)
   const put=at('alpaca'+i,a,v)
   alpaca(put,a,v,h,t,i,FLEECE[(n+i*3)%FLEECE.length],put===plain&&alarm?1:0)
   drew++
  }
 }else if(sheepdog(b,n)){
  // MEASURED, seed 413: 3 chunk(s) in +-26 and 11 in +-60, 62 boxes each - Fields, The Heights, Castle, Oak wood.
  // WHAT THE PLAYER SEES: a tight knot of six sheep crossing the field with their heads up, and a
  // low black-and-white streak swinging in a wide arc behind them - out to one flank, back across
  // and out to the other. When the dog is out on the left the knot slides right, and that one number
  // is the entire animal: without it this is a dog and some sheep that happen to share a field.
  //
  // WHICHEVER LANE HAS ROOM, and not the one the hash wants - fauna-farmyard.js learned this with the
  // geese and the hedged canal bank. The flock runs twenty-six metres up the chunk, which is too
  // long to clearance-test per frame and too long to test where the animals are standing THIS frame
  // (a sheep that blinks out mid-stride is worse than a sheep in a tree). So the whole lane is tested
  // once, at seven points, and if neither of the two will do the chunk simply gets no flock.
  const lane=lx=>{
   let c=0
   for(let k=0;k<7;k++)if(firm(g,b,lx,b.y+10+k*4.3,1.8))c++
   return c
  }
  const first=((n>>>5)&1)?b.x+15:b.x+33
  const second=first===b.x+15?b.x+33:b.x+15
  const lx=lane(first)>=5?first:lane(second)>=5?second:null
  if(lx===null)return false
  const dir=(n%2)?1:-1
  // the flock walks the lane and wraps round, slower than a deer runs and faster than a cow grazes
  const travel=mod(t*.75+n%26,26)
  const fy=dir>0?b.y+10+travel:b.y+36-travel
  // THE DOG'S ARC, and the flock's lean out of it. `sweep` is where the dog is across the lane, a
  // slow swing six and a half metres each way; `lean` is the flock's own offset, computed FROM it,
  // so the two can never disagree about which side the dog is on.
  const sweep=Math.sin(t*.5+n%7)*6.4
  const lean=-sweep*.1
  for(let i=0;i<6;i++){
   const a=lx+lean+((i*7)%3)*.85-.85, v=fy+((i*5)%3)*.9-.9
   const h=G(g.seed,a,v)
   const put=at('driven'+i,a,v)
   driven(put,a,v,h,t,i)
   drew++
  }
  // the dog, seven and a half metres behind the knot and out on its arc, running the way it is going
  const da=lx+sweep, dv=fy-dir*(7.5+Math.abs(sweep)*.16)
  const dh=G(g.seed,da,dv)
  const dogPut=at('collie',da,dv)
  // Which way it is pointing: along its own arc, worked out from where it was a fifth of a second
  // ago rather than from a guess, so the dog always faces its own travel.
  const was=Math.sin(t*.5-.1+n%7)*6.4
  collie(dogPut,da,dv,dh,t,n%5,sweep-was,dir*.9)
 }else if(rabbits(b,n)){
  // MEASURED, seed 413: 1 chunk(s) in +-26 and 30 in +-60, 40 boxes each - Village, Windmills, Canal town, Fields.
  // WHAT THE PLAYER SEES: a wooden hutch up on legs with a mesh front and a felt roof, a low wire run
  // beside it, and three small animals on the grass - one sitting bolt upright with its ears straight
  // up, one crouched flat, one between the two. The hutch is what you read first.
  const a0=sx, v0=sy
  const h0=G(g.seed,a0,v0)
  const hp=at('hutch',a0,v0)
  drew++
  hp(a0,v0,h0+.78,1.14,.72,.52,HUTCH)                              // the box itself
  hp(a0,v0,h0+1.08,1.24,.82,.1,FELT)                               // the felt roof, overhanging
  hp(a0+.3,v0+.34,h0+.78,.44,.06,.4,HUTCHDARK)                     // the dark doorway at one end
  for(let k=0;k<3;k++)
   hp(a0-.46+k*.14,v0+.35,h0+.78,.03,.05,.4,MESH)                  // the mesh front at the other
  for(const d of [-1,1])for(const k of [-1,1])
   hp(a0+d*.48,v0+k*.28,h0+.26,.09,.09,.52,HUTCHDARK)              // four legs off the wet ground
  // the run: four corner posts and two low rails, which is enough to say "run" and nothing more
  const rp=at('run',a0+1.6,v0)
  for(const d of [-1,1])for(const k of [-1,1])
   rp(a0+1.6+d*.9,v0+k*.7,h0+.22,.07,.07,.44,HUTCHDARK)
  for(const d of [-1,1])rp(a0+1.6+d*.9,v0,h0+.4,.05,1.4,.05,MESH)
  for(let i=0;i<3;i++){
   const a=a0+.9+((i*7)%3)*.62, v=v0-.5+((i*5)%3)*.52
   const h=G(g.seed,a,v)
   const put=at('rabbit'+i,a,v)
   // the upright one goes flat when a car comes, and flat when it has been hit - a rabbit's whole
   // answer to anything is to get low
   rabbit(put,a,v,h,t,i,BUN[(n+i)%BUN.length],i===1&&!alarm&&put===plain)
  }
 }else if(ducklings(b,n)){
  // MEASURED, seed 413: 2 chunk(s) in +-26 and 20 in +-60, 30 boxes each - Village, Windmills, Fields, Canal town.
  // WHAT THE PLAYER SEES: a dark pond about two metres across in the corner of a muddy field, one
  // white duck on it, and a wavering trail of five ducklings strung out behind her. Nothing else in
  // this world has young following a parent, and the waver is what makes them young.
  //
  // THE POND IS DRAWN HERE, and that is honest rather than a dodge: this world's farm country has no
  // standing water in it at all (measured over the swept window - Canal town and the Grand canal are
  // the only farm zones with any surface()==='water', and those are the geese's bank). A dew pond in
  // a field corner is what a farm actually keeps ducks on, and it is scraped out rather than natural,
  // so drawing one is drawing a piece of the farm. It sits just proud of the ground inside its own
  // trodden rim, which is what hides the edge of a flat box on sloping mud.
  const a0=sx, v0=sy
  const h0=G(g.seed,a0,v0)
  const pp=at('pond',a0,v0)
  drew++
  // THE RIM IS DEEP, 0.44 m of it, and most of that is under the ground. A pond is one flat sheet,
  // the field it is scraped out of is not, and a thin pan laid on a slope shows daylight under its
  // downhill edge. A deep rim reaches down into whatever the field does and only the top 0.12 m of
  // it is ever above the grass - which is why yardAt's levelness test can be a sane 0.28 m rather
  // than something that rules out every hillside in the game.
  pp(a0,v0,h0-.1,2.9,2.4,.44,PONDRIM)                              // the trodden rim, mud and all
  pp(a0,v0,h0+.09,2.2,1.8,.1,POND)                                 // the water in it
  pp(a0-1.3,v0+.5,h0+.08,.5,.6,.16,PONDRIM)                        // the scrape where they get out
  // the family swims a slow circuit of the pond, the duck leading
  const lap=mod(t*.42+n%13,13)
  const ang=lap/13*Math.PI*2
  // 0.86 m out, and the family is spaced by ARC LENGTH rather than by angle. The first version put
  // them 0.3 radians apart on a 0.62 m radius, which is 19 cm of arc between animals 26 cm long:
  // measured, 36 boxes of duckling a chunk were entirely inside the duckling in front, and what the
  // player would have seen is one smeared yellow lump rather than a line.
  const rad=.86, GAP=.56
  const da=a0+Math.cos(ang)*rad, dv=v0+Math.sin(ang)*rad*.8
  // EVERY ONE OF THEM IS DRAWN AT THE POND'S OWN GROUND, not at the ground under itself. They are
  // floating on water and water is level - sampling the terrain under each bird put two ducklings
  // 0.84 m below the pond they were supposed to be swimming in, on the chunks where the field falls
  // away. knocked() is keyed at the bird's own place, as it must be, with the pond's level as the
  // surface it topples onto.
  const mother=at2('duck',da,dv,h0)
  // the up-end: head under, tail in the air, four seconds in every thirteen
  const tip=mother===plain?(mod(t*1+n%11,11)<1.4?1:0):0
  duckHen(mother,da,dv,h0+.1,t,tip)
  for(let i=0;i<5;i++){
   // THE WAVER, and it grows down the line: the fifth duckling is further off the mother's track
   // than the first, because a duckling follows the duckling in front and each one of them is late.
   const back=ang-(i+1)*(GAP/rad)
   const wob=Math.sin(t*1.8-i*.9)*.03*(i+1)
   const a=a0+Math.cos(back)*(rad+wob), v=v0+Math.sin(back)*((rad+wob)*.8)
   const put=at2('duckling'+i,a,v,h0)
   duckling(put,a,v,h0+.1,t,i)
  }
 }else return false
 if(!drew)return false                          // claimed, but nowhere in it anything could stand
 return hens(b,n)?'hens':cockerel(b,n)?'cockerel':turkeys(b,n)?'turkeys'
  :guineaFowl(b,n)?'guineaFowl':pigs(b,n)?'pigs':donkeys(b,n)?'donkeys'
  :alpacas(b,n)?'alpacas':sheepdog(b,n)?'sheepdog':rabbits(b,n)?'rabbits':'ducklings'
}
