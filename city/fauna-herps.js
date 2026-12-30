// THE REPTILES AND AMPHIBIANS, AND WHY A STILL ANIMAL IS THE HARD CASE.
//
// (city/fauna.js for the shape of a fauna file and what an animal owes; city/fauna-insects.js for
// the size calibration and the surface() rule, both of which this file is built on; and
// city/fauna-desert.js for the worked example of a small ground animal drawn box by box.)
//
// A DEER IS A SILHOUETTE. A SNAKE IS A PLACE AND A POSE. That is the whole difference between this
// file and the herds, and it decided every one of the ten below. You cannot tell a gopher snake from
// a rat snake at 40 m/s and nobody is asking you to; what you can read, instantly, is
//
//   WHERE IT IS      - coiled on a rock, out on the tarmac, hauled onto a log, flat on a hot slab,
//                      stuck to a wall two metres up. Half of these animals are DEFINED by the thing
//                      they are lying on, and five of them draw that thing themselves, because
//                      without it they are a brown smudge on a brown field.
//   WHAT POSE IT IS IN - a coil, a push-up, a gape, splayed legs on a vertical wall, a dome. A
//                      reptile holds one shape for minutes at a time, and that shape is all you get.
//
// So the scales, the patterning and the species are not where the boxes went. The boxes went on the
// rock, the log, the lily pad, the wall, and on the one piece of each animal that moves.
//
// Each animal below says, in its own comment, WHAT THE PLAYER ACTUALLY SEES. Three of the thirteen
// the brief offered are not here; THE THREE I LEFT OUT at the bottom says which and why.
//
// ----------------------------------------------------------------------------------------------
// THE HASH RESIDUES THIS FILE TAKES. A residue is a shared resource and agents have already
// collided on one here twice (fauna-herds.js records the panda losing every chunk it asked for).
//
//   EVERY ANIMAL IN THIS FILE IS ON A DISTINCT RESIDUE OF 13, and nothing else in city/fauna-*.js
//   uses modulo 13 to place anything at all. Swept before choosing, across every city/fauna-*.js in
//   main AND in the three sibling worktrees that were live while this was written: the moduli in
//   use for placement are 2, 3, 4, 5, 7, 8, 9 (two residues of it) and ALL of 11. 13 and 17 were
//   free; this file takes 13 whole.
//
//   n%13===1   rattlesnake      n%13===6   tortoise      n%13===10  hotSkinks
//   n%13===2   roadSnake        n%13===7   logTerrapins  n%13===11  lilyFrog
//   n%13===3   desertIguana     n%13===9   mudCroc
//   n%13===4   monitorLizard
//   n%13===5   wallGeckos
//   (0, 8 and 12 are deliberately left free for whoever comes next. The frog is on 11 rather than
//   on the 8 it started on: see its predicate below, which records the sweep that moved it.)
//
//   One modulus for the file and one residue of it per animal means (a) no two of these ten can
//   ever contest a chunk, however many zones they share - and they share a lot of them, because
//   'The Heights' is the warmest big zone in the near world and four of these want it - and (b) the
//   next agent has one line to grep rather than ten.
//
// WHAT THIS DOES NOT PROTECT AGAINST, said plainly rather than discovered later. herpsFauna is LAST
// in the chain, so every file before it wins a chunk it also wants. The one that matters is the
// deer: fauna-herds.js is first and its herd predicate is a FALLBACK over every rural chunk that is
// not lava, sand or sweets, on n%4===1. A quarter of my residue-13 chunks are also n%4===1, and in
// the green zones the deer simply have them. That is not worth fighting with a pile of n%4!==1
// clauses - a tortoise is not rarer for a field having deer in it, it is somewhere else - but it
// does mean the counts in each animal's comment are the counts you actually get, and they were
// MEASURED on seed 413 after the rest of the chain had taken what it wanted, not predicted.
// ----------------------------------------------------------------------------------------------
//
// HOW BIG A REPTILE IS DRAWN. Read off city/fauna-insects.js, which got this wrong first and found
// it by looking: NOTHING IS DRAWN SMALLER THAN ABOUT 0.2 M IN ITS LARGEST DIMENSION, whatever the
// animal really measures, because a bat's body is 10 cm in life and city/fauna-sky.js draws it at
// 34 cm, and that is the smallest thing in this game that reads at all.
//
// Applied here, animal by animal, so the next person can check the arithmetic rather than the look:
//
//   gecko          12 cm in life, drawn 0.30 m nose to vent      2.5x
//   skink          18 cm                 0.30 m                  1.7x
//   frog            8 cm                 0.34 m                  4x
//   desert iguana  40 cm                 0.95 m with the tail    2.4x
//   tortoise       30 cm shell           0.62 m shell            2x
//   terrapin       20 cm shell           0.44 m shell            2.2x
//   rattlesnake   1.2 m                  a 0.95 m coil           -  (a coil is shorter than a snake)
//   gopher snake  1.8 m                  2.4 m                   1.3x
//   monitor       1.9 m                  1.95 m                  1x
//   crocodile     4.2 m                  3.8 m                   1x
//
// The pattern in that table is the rule, not an accident: THE SMALLER THE ANIMAL THE MORE IT IS
// EXAGGERATED, and the two big ones are drawn life size because at two metres they finally do not
// need the help. A life-size gecko is an empty wall.
//
// ----------------------------------------------------------------------------------------------
// ASK THE WORLD WHAT IS UNDERNEATH, NEVER A FIXED OFFSET FROM THE CHUNK EDGE. This is the lesson
// city/fauna-insects.js paid for and wrote down - its fireflies were hanging over four lanes of dual
// carriageway because an offset lands wherever it lands - and this file needs it more than any other,
// because EVERY animal here is defined by its surface. A snake basking on tarmac is a snake; a
// tortoise standing on tarmac is a rendering fault. So:
//
//   sunAt()   dry warm ground to bask on          sand, stone, gravel, grass, mud (per animal)
//   bankAt()  the last water before dry land      the log, the crocodile, and which way is dry
//   roadAt()  road, AND WHICH WAY IT RUNS         the only animal in the game that uses the tarmac
//   wallAt()  a wall of a building in this chunk  the geckos, off b.items rather than off surface()
//   roomAt()  HOW FAR IT MAY MOVE from there      the three that walk, and the second iguana
//
// roomAt is the one of the five that was not obvious, and it is written up where it is defined: a
// surface test on the spot an animal is PLACED at says nothing about the ground it walks onto, and
// three of these animals walk.
//
// Each caches its answer on the chunk under a key of its own (b.herpSun, b.herpBank, b.herpRoad,
// b.herpWall - NOT the insects' b.bugSoft, which is a different question), so it runs once per
// stream rather than once a frame. `false` is a real answer and is cached too: a chunk that is all
// tarmac and water has nowhere for a tortoise, and the right number of tortoises there is none.
//
// ----------------------------------------------------------------------------------------------
// EVERY BOX IN THIS FILE GOES THROUGH knocked(), AND ONE THING HAD TO BE ADDED TO MAKE THAT TRUE.
//
// tools/knockdown.mjs lets a file opt out in words and this one does not: a snake on the road is the
// most run-over-able animal in the game, and nine of the other ten are between ground level and
// about half a metre, which is under the nose of every vehicle there is. The geckos are two metres
// up a wall, which a tanker reaches.
//
// THE PROBLEM A LONG ANIMAL HAS, which cost nothing to find only because the crocodile is four
// metres long and the fault was obvious at that size. knocked() tests the car against ONE point, and
// reactions.js struck() accepts a hit only within the car's own box - about 2.5 m of its centre. A
// 3.8 m crocodile keyed once, at its shoulder, is a crocodile whose TAIL you can drive straight over
// with nothing whatever happening, and the same goes for the 2.4 m snake, the 1.95 m monitor and the
// 3.4 m log. So `lengthwise()` below asks at three or four points ALONG the animal and the first one
// that has been hit takes the whole animal down.
//
// That is the opposite of what fauna-insects.js does with a swarm, and deliberately: a swarm is
// twenty independent members and a car in the middle of it should take down the part it is in, so
// each bee is keyed where it flies. A snake is ONE BODY. Running over its tail and having the head
// go on cruising would be the half-toppled sheep again with better scales.
//
// NOTHING IN THIS FILE CALLS s.box DIRECTLY, which is why it is not in the register in
// tools/drawn.mjs - that scan looks for the literal `s.box(` and finds none here. Same as
// fauna-herds.js, fauna-water.js, fauna-insects.js and five others. Drawing through put() is the
// reason, not an oversight. The cost, stated because it decided several shapes below: the put that
// knocked() returns and the plain() handed in BOTH take seven arguments and drop the eighth, so
// there is no yaw available through either of them. Everything here is axis-aligned, which is why
// the coil is a ring of little cubes, the crocodile lies along an axis and the lily pads are square.
// Cubey is the house style; this is not a compromise anybody will see.
// ----------------------------------------------------------------------------------------------
// LOOKING AT THIS IN THE GAME, AND THE HOUR IT COSTS IF NOBODY TELLS YOU.
//
// tools/look.mjs photographs http://127.0.0.1:5502 and nothing else. On this Mac that port has been
// held since 23 December by a `python3 -m http.server` whose working directory is the MAIN checkout,
// /Users/platnm/Documents/SmashyCity - so from a worktree every picture it takes is of somebody
// else's tree, with none of your work in it, and it is a perfectly sharp, perfectly convincing
// photograph of the wrong code. Four before/after pairs came back identical here before that was
// noticed, which is exactly the Python-server trap AGENTS.md already warns about, wearing a
// different hat: it is not only the stale cache, it is the wrong DIRECTORY.
//
// What to do instead, without killing anybody's server:
//
//     node tools/serve.mjs 5571 &                       # your tree, no-store
//     sed 's|127.0.0.1:5502|127.0.0.1:5571|' tools/look.mjs > tools/.look-herps.mjs
//     node tools/.look-herps.mjs --name mine --at X,Y --clock noon --out-of-car
//
// And the cheap way to prove a painter in this file really ran, which beats hunting for a 30 cm
// animal in a screenshot: every finder here caches under a `herp*` key on the chunk, so
//
//     --js "await new Promise(r=>setTimeout(r,3000));
//           console.log(JSON.stringify([...__dev.g.world.chunks.values()]
//            .filter(b=>Object.keys(b).some(k=>k.startsWith('herp')))
//            .map(b=>b.id+' '+b.zone)))"
//
// prints every nearby chunk this file has painted, with the anchor it chose. Note the `await` - run
// it before the first frame and every answer is empty, which looks exactly like a painter that
// never runs.
// ----------------------------------------------------------------------------------------------
import {DESERTS,BAMBOOS} from './world.js'

const mod=(v,n)=>(v%n+n)%n
const clamp=v=>v<0?0:v>1?1:v
const smooth=u=>u*u*(3-2*u)
// HOLD, THEN GO. The shape of almost every movement in this file: a reptile is motionless for most
// of a cycle and then crosses half a metre in a fifth of a second. `hold(p,f)` is 0 for the first
// (1-f) of each turn of p and eases 0 to 1 over the rest, so the animal spends its life still - and
// the stillness is what makes the dart read when it comes.
const hold=(p,f)=>smooth(clamp((mod(p,1)-(1-f))/f))
// abs(sin): the rattle, and the only genuinely fast thing in the file
const buzz=p=>Math.abs(Math.sin(p))

// ---------------------------------------------------------------- where they are
//
// The flag policy, once, for all ten. Off the military ground, off both highway corridors and off a
// trail - a tortoise on six lanes of motorway reads as a bug in the renderer, not as wildlife.
//
// NOT off b.over, following city/fauna-insects.js and city/fauna-water.js rather than
// city/fauna-desert.js, and for the measured reason those two give: the scenic road's lines are set
// on EVERY chunk of several zones (Fernwood, Cathedral Woods, Redwood Hollow, Lupine Valley and
// Amber Falls are 100% `over` in seed 413), so excluding it would delete whole zones for no
// difference anybody could see. The surface tests below are what actually keep these animals off the
// tarmac, and they are a better guard than a flag because they ask about the metre the animal is on.
const ok=b=>!b.mil&&!b.hw&&!b.hw2&&!b.trail
const wet=b=>ok(b)&&!b.lake

// HOT, DRY, OPEN - the basking country. DESERTS is the whole desert family (it already contains
// 'Dry lake' and 'Dry wash'); 'The Heights' is 114 chunks of sun-facing hillside right beside the
// start and the emptiest big zone in the near world, which is why four of these ten want it.
const hot=b=>(DESERTS.includes(b.zone)||b.zone==='The Heights')&&ok(b)
const rattlesnake=(b,n)=>hot(b)&&n%13===1
// Sand only, and only the true desert: a desert iguana on a Californian hillside is a different
// lizard. 'Western town' stays IN - a lizard doing push-ups in a dusty street is right - and the
// surface test keeps it out of the saloons.
const desertIguana=(b,n)=>DESERTS.includes(b.zone)&&ok(b)&&n%13===3
// The tortoise wants dry ground with something growing on it as well as bare sand: it is the one
// animal here that is as much a farm-track animal as a desert one.
const TORT=['Fields','Orchards']
const tortoise=(b,n)=>(hot(b)||TORT.includes(b.zone)&&ok(b))&&n%13===6
// STONE, not sand, and the zone list was MEASURED rather than reasoned. The first version of this
// line said Breakwater, Pacific Steps and Copper Gorge - a sea wall and two passes, which is where
// you would put a lizard if you were thinking about rock rather than about this world. Swept: of
// 204 Breakwater chunks only 27 have ground that answers 'stone' or 'gravel' anywhere in them (it is
// grass, sand and water), and city/fauna-coast.js is asked before this file and takes the ones that
// do for the pelicans and the seals. Eight eligible chunks returned two skinks. So those three came
// out and the hot dry zones went in, where the sunny kerb band IS stone: of 114 'The Heights'
// chunks 110 have it and of 54 'Dry lake' 49 do.
const SKINKY=['Canyon','Dry wash','Karst pillars','Pyramids','Western town','Dry lake',
 'The Heights']
const hotSkinks=(b,n)=>SKINKY.includes(b.zone)&&ok(b)&&n%13===10

// THE ROAD. The snake is the only animal in this game that wants the tarmac, and it wants it in
// zones where a road is a single carriageway through open country rather than a street: a snake
// crossing Downtown would be run over before you saw it, and a chunk of Downtown has a snake's worth
// of cover nowhere in it.
const CROSS=['Fields','Orchards','Oak wood','Village','Pine forest','Lupine Valley','The Heights']
const roadSnake=(b,n)=>(DESERTS.includes(b.zone)||CROSS.includes(b.zone))&&ok(b)&&n%13===2

// WARM WET. The monitor is a water monitor: a lake shore, a paddy bank, an oasis. BAMBOOS is the
// whole bamboo family, which is monsoon hill country and exactly its weather.
const MONITORY=['Oasis','Lake','Alder Lake']
const monitorLizard=(b,n)=>(BAMBOOS.includes(b.zone)||MONITORY.includes(b.zone))&&wet(b)&&n%13===4
// FRESHWATER, for the terrapins and the frog. The same list city/fauna-water.js uses for the heron
// and the swan and city/fauna-insects.js for the dragonflies, and for the same reason: it is every
// zone in this world that holds standing or slow fresh water. b.lake is NOT excluded - a lake chunk
// is the point - and 'Amber Falls' is named knowing it will probably never produce one, exactly as
// those two files name it: that zone has no surface()==='water' anywhere in it, its cascade is
// scenery, and the water test is what decides.
const FRESH=['Lake','Alder Lake','Grand canal','Glasswater Falls','Amber Falls','River',
 'Chocolate river','Oasis']
const logTerrapins=(b,n)=>FRESH.includes(b.zone)&&wet(b)&&n%13===7
// RESIDUE 11, NOT 8, AND THE SWAP IS MEASURED. The frog started on 8 with the rest of the file in
// order, and once `wet()` had taken the un-paintable lake chunks away it drew in ZERO chunks of the
// whole world: all thirteen eligible ones went to something earlier in the chain (the swan 2, the
// dragonflies 1, the roadrunner 2, the coyote 1, the grasshoppers 1 and so on). Residue 8 of 13 and
// the residues those files hold simply overlap badly on the little fresh water that is left outside
// the lakes. Swept the three residues this file had left free, counting chunks nobody else claims:
// 0 -> 19, 11 -> 23, 12 -> 12. So the frog took 11 and 8 went back in the spare pile.
const lilyFrog=(b,n)=>FRESH.includes(b.zone)&&wet(b)&&n%13===11
// THE CROCODILE IS DELIBERATELY RARE AND DELIBERATELY NOT IN THE LAKE. Four zones, all of them
// warm water, and the nearest of them to the start of seed 413 is the oasis. Putting it on 'Lake'
// would have given it 170 chunks of the near world and a crocodile in a temperate boating lake, and
// a crocodile you meet by accident on the way to the shops is worth less than one you drive out to
// find. Measured consequence in the per-animal note below; this is the one claim in the file that
// tools/faunasplit.mjs has to widen its sweep to see, and that is the honest answer rather than a
// zone list stretched until the check went quiet.
const CROCCY=['Oasis','Chocolate river','Stone bridge river','Misty terraces']
const mudCroc=(b,n)=>CROCCY.includes(b.zone)&&wet(b)&&n%13===9
// WALLS WITH THE SUN ON THEM. Old plaster, adobe, gingerbread, rammed earth. 'Sunset Strip' was in
// this list and came out again: at 343 chunks it is the biggest zone in the near world and it would
// have made the geckos twice as common as anything else in the file, in the one place where a wall
// is a shop front rather than somewhere warm to sit.
const GECKOY=['Western town','Gingerbread town','Village','Tea village','Canal town','Old town',
 'West End','Castle']
const wallGeckos=(b,n)=>GECKOY.includes(b.zone)&&ok(b)&&n%13===5

// ---------------------------------------------------------------- what is underneath
//
// DRY WARM GROUND, cached on the chunk. Fourteen candidates off the chunk hash, the first one
// standing on something the animal would actually bask on is where it goes. An ALLOWLIST per animal
// and never a denylist: there are a handful of natural surfaces and twenty made ones, the made list
// grows every time somebody adds a landmark, and a denylist that falls behind puts a tortoise on a
// racetrack. If a chunk has no such ground anywhere in it the answer is false and nothing is drawn,
// which is right.
// What counts as ground rather than as something somebody built. An allowlist, not a denylist, for
// the reason given above: the made list grows every time anybody adds a landmark.
const NATURAL=['grass','sand','mud','gravel','stone','snow']
const PROBE=[[1,0],[-1,0],[0,1],[0,-1]]
function sunAt(g,b,n,want,margin=0){
 if(b.herpSun!==undefined)return b.herpSun
 b.herpSun=false
 // no world to ask (a stub harness): the middle of the chunk, so a check is never silently empty
 if(!g.world?.surface){b.herpSun={a:b.x+24,v:b.y+24};return b.herpSun}
 for(let k=0;k<14;k++){
  const a=b.x+7+mod(n*11+k*29,34), v=b.y+7+mod(n*17+k*41,34)
  if(!want.includes(g.world.surface(a,v)))continue
  // AND THE SAME GROUND AS FAR OUT AS THE ANIMAL REACHES. A point is not a place: the rattlesnake's
  // rock is 1.26 m wide and the skinks' slab 1.6, so a point found 0.5 m from a kerb puts half a
  // slab on the carriageway. Measured before this clause went in: 1.1% of rattlesnake boxes and
  // 5.1% of skink boxes were standing on tarmac, which is a small number and a very visible fault -
  // what you see is a kerbstone-sized rock half sunk in the road.
  if(margin&&PROBE.some(([dx,dy])=>!want.includes(g.world.surface(a+dx*margin,v+dy*margin))))continue
  b.herpSun={a,v}
  return b.herpSun
 }
 return b.herpSun
}

// HOW FAR IT CAN WALK BEFORE THE GROUND STOPS BEING GROUND, AND WHY THIS EXISTS.
//
// FOUND BY LOOKING, NOT BY A CHECK, AND NOTHING IN THIS REPOSITORY COULD HAVE CAUGHT IT. sunAt()
// above finds one square metre of the right surface to stand on, which is the whole answer for the
// seven animals here that sit still - and NOT the answer for the three that walk. The tortoise
// crosses 9 m of lane, the monitor 12 and the iguana sprints 3; a chunk of 'The Heights' is half
// tarmac; so the first version of this file placed a tortoise perfectly on grass and then walked it
// into the middle of a carriageway. It was found by printing the surface under each animal's own
// middle rather than under the point it was placed at, and every check was green: faunasplit counts
// boxes, faunanan drives a car at them, knockdown reads the source, and not one of them knows what
// is underneath an animal. This is city/fauna-insects.js's fireflies-on-the-dual-carriageway all
// over again, one step further on - it is not enough to ask where you PUT an animal, you have to
// ask about everywhere it GOES.
//
// So the lane is measured and not assumed: step out along the walking axis in both directions until
// the ground stops being something the animal would be on, and cap the lane at the shorter side. An
// animal with nowhere to walk gets a lane of zero and stands where it is, which is both honest and
// what a reptile mostly does anyway.
function roomAt(g,b,key,want,a,v,far){
 if(b[key]!==undefined)return b[key]
 b[key]={x:0,y:0}
 if(!g.world?.surface){b[key]={x:far,y:far};return b[key]}
 const reach=(ux,uy)=>{
  let out=0
  for(let m=1;m<=Math.ceil(far/.8);m++){
   if(!want.includes(g.world.surface(a+ux*m*.8,v+uy*m*.8)))break
   if(!want.includes(g.world.surface(a-ux*m*.8,v-uy*m*.8)))break
   out=m*.8
  }
  return Math.min(far,out)
 }
 b[key]={x:reach(1,0), y:reach(0,1)}
 return b[key]
}

// THE WATER'S EDGE, and which way dry land is. Lifted in shape from city/fauna-water.js's heronAt
// for the reason that file records: the bank is NOT at the chunk boundary - a lake holds its beach
// 13 m inside its block, the canal's channel is 18 m down the middle of 48, the oasis is a pond of
// radius 11 in the middle of the chunk - so it has to be found by asking. `a,v` is the last water
// before land and `dx,dy` points inland, which is the direction a crocodile hauls out along and the
// direction a log lies across.
function bankAt(g,b,n){
 if(b.herpBank!==undefined)return b.herpBank
 b.herpBank=false
 if(!g.world?.surface){b.herpBank={a:b.x+24,v:b.y+24,dx:0,dy:1};return b.herpBank}
 for(let k=0;k<10;k++){
  const a=b.x+4+mod(n*7+k*37,40), v=b.y+4+mod(n*13+k*23,40)
  if(g.world.surface(a,v)!=='water')continue
  for(const [dx,dy] of PROBE){
   for(let m=1;m<=8;m++){
    const here=g.world.surface(a+dx*m*.7,v+dy*m*.7)
    if(here==='water')continue
    // AND THE DRY SIDE HAS TO BE GROUND. The canal and the bay carry their road right up to the
    // water - surface() answers 'road', or 'bridge' where a deck is over it - and a log of basking
    // terrapins hauled onto a quayside carriageway is the fault this whole file is built to avoid.
    // Measured before this line: 5.1% of logTerrapins boxes were on a bridge deck.
    if(!NATURAL.includes(here))break
    b.herpBank={a:a+dx*(m-1)*.7, v:v+dy*(m-1)*.7, dx, dy}
    return b.herpBank
   }
  }
 }
 return b.herpBank
}

// THE SHALLOWS, for the lily pads - and WHY IT IS NOT OPEN WATER, which is where this started.
//
// The first version of this asked for a point with water 1.8 m all round it, laid the raft of pads
// there, and drew nothing in the game ANYWHERE. The reason is one line in city/streets.js:
//
//     if(b.hw||b.hw2||b.lake)continue          // ...and eventArt() is called after it
//
// eventArt() is what asks the fauna chain, so a chunk carrying `b.lake` is never asked about any
// animal at all. Every chunk in this world with 1.8 m of open water round a point is part of a lake
// body and carries that flag, so 20 of 20 lilyFrog claims were on chunks the game never paints.
// tools/faunasplit.mjs says the claim draws - it calls fauna() directly and never goes through
// streets.js - and it is RIGHT about what it measures and silent about what matters.
//
// So the pads moved to the shallows, which is both where the game will paint them and where water
// lilies actually grow: they root in the mud and need their leaves at the surface, so a lily in the
// middle of a lake is the botanically wrong picture as well as the invisible one. `wet()` above now
// keeps all four water animals off `b.lake` outright, so the claim count and the drawn count are
// the same number.
//
// Measured for the rest of the chain while finding this, and reported rather than fixed here
// because the fix is in somebody else's file: the swan loses 87% of its claims to that line, the
// heron 79% and the dragonflies 85%.
//
// The finder is bankAt() above, not one of its own, and that is the second half of the lesson. The
// first shallows finder asked for a bank within 2.6 m of a random water point and found almost
// nothing: outside the lakes this world's fresh water is CHANNELS - the grand canal's is 18 m wide
// and the medieval river's the same - so a point dropped in one is nowhere near a bank and a fixed
// probe distance never reaches it. bankAt already walks outward until it runs out of water, which is
// the question both animals are actually asking, so there is one of it rather than two.

// THE ROAD, AND WHICH WAY IT RUNS. A crossing only means anything if it goes ACROSS, so finding
// tarmac is half the job: the other half is working out which axis it is on, which is done by asking
// rather than by assuming the near-edge road. A carriageway is 13.7 m wide (terrain.js TERRAIN.kerb
// is 6.85 m either side of the centre line), so a point 9 m ALONG a road is still road and a point
// 9 m ACROSS one is not - which is the whole test. If both directions answer the same the point is a
// junction, a forecourt or a yard, there is no crossing to make there, and the next candidate is
// tried. `dx,dy` is the CROSSING direction, perpendicular to the traffic.
function roadAt(g,b,n){
 if(b.herpRoad!==undefined)return b.herpRoad
 b.herpRoad=false
 if(!g.world?.surface){b.herpRoad={a:b.x+24,v:b.y+24,dx:0,dy:1};return b.herpRoad}
 for(let k=0;k<16;k++){
  const a=b.x+5+mod(n*5+k*31,38), v=b.y+5+mod(n*23+k*17,38)
  if(g.world.surface(a,v)!=='road')continue
  const alongX=g.world.surface(a+9,v)==='road'&&g.world.surface(a-9,v)==='road'
  const alongY=g.world.surface(a,v+9)==='road'&&g.world.surface(a,v-9)==='road'
  if(alongX===alongY)continue
  b.herpRoad={a,v,dx:alongX?0:1,dy:alongX?1:0}
  return b.herpRoad
 }
 return b.herpRoad
}

// A WALL, OFF b.items RATHER THAN OFF surface(). The geckos are the one animal here that is not on
// the ground at all, and surface() cannot help: it answers what you would drive on, and a wall is
// not that. What the chunk DOES know is everything standing in it, with a position and a size - so
// the wall is picked out of b.items, and the face chosen is the one looking at the chunk's near edge,
// because the near edge is where the road is and therefore where the player is. A gecko on the back
// wall is a gecko nobody will ever see.
function wallAt(g,b,n){
 if(b.herpWall!==undefined)return b.herpWall
 b.herpWall=false
 const up=(b.items||[]).filter(o=>o.block&&o.h>=2.6&&o.w>=2.4&&o.l>=2.4&&Number.isFinite(o.x))
 if(!up.length)return b.herpWall
 const o=up[mod(n*7,up.length)]
 b.herpWall={a:o.x, v:o.y-o.l/2, w:o.w, h:o.h}
 return b.herpWall
}

// ---------------------------------------------------------------- the colours
//
// CONTRAST WITH WHAT IS UNDERNEATH, because at this size that is the only thing that carries. The
// rule the insects wrote down - pale against green, dark against sand - needs one more clause here,
// which is that half of these animals are on something this file DRAWS: the rock, the slab, the log,
// the pad. So those four are coloured first, as a ground to read the animal against, and the animal
// is then coloured against its own perch rather than against the zone.
const ROCK=0x9a9287, SLAB=0x8e8779, LOG=0xa4927a, LOGWET=0x6b5f4c
const PAD=0x4e9c46, PADDARK=0x35702f, RIPPLE=0xbfd6d9
// the rattler: a dusty pink-tan snake with hard dark saddles, on grey rock
const RATTLE=0xc0a079, SADDLE=0x6a5236, RATTLETIP=0xe6dcc0
// the snake on the road: olive with cream bands, which is the strongest contrast available against
// tarmac - a dark snake on dark asphalt is nothing at all
const SNAKE=0x5d6b32, SNAKEBAND=0xd8cfa4, SNAKEHEAD=0x3e4522
// the desert iguana: a touch darker than the sand it is standing on, with a pale dorsal line
const IGUANA=0xb6a07c, IGUANAPALE=0xe8dcc2, IGUANADARK=0x6d5c42
// the monitor: slate with the yellow rosettes, which is the one thing you read on it at distance
const MONITOR=0x4a4b46, MONITORSPOT=0xc8b24e, MONITORPALE=0x8d8a7d, TONGUE=0x8e3b4a
// the tortoise: dark olive shell with pale scute centres, sandy skin
const SHELL=0x6b5c38, SCUTE=0xa8924f, TORTSKIN=0x9a8a6c
// the terrapins: near-black wet shells with the yellow neck stripe
const TERRA=0x2f3a2c, TERRAPALE=0xd3c24e, TERRASKIN=0x4a5340
// the frog: the brightest green in the game, on a green pad, so the pad is darkened to carry it
const FROG=0x76c23a, FROGDARK=0x3f7a24, FROGTHROAT=0xf0eac6
// the crocodile: dark olive back, pale belly, darker ridge - and the gape, which is the animal
const CROC=0x55603f, CROCRIDGE=0x3a4229, CROCPALE=0xa89f7c, GAPE=0xd8a4a0
// the skinks: three stripes built as three boxes, and the blue tail nothing else in this world has
const SKINK=0x3a3228, SKINKSTRIPE=0xd9c89a, SKINKBLUE=0x3f6fc4

// CLAIMS: rattlesnake roadSnake desertIguana monitorLizard wallGeckos tortoise logTerrapins lilyFrog mudCroc hotSkinks
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true - tools/faunasplit.mjs counts per claim, and
// a boolean cannot tell it whether a claim ever actually put a box anywhere.
export function herpsFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 const thin=!!s.sky?.reduce                      // fewer of the groups on the low detail setting

 // ONE MEMBER, ONE KEY, at its own drawn position - the ordinary case, and what a group of small
 // separate animals wants: four skinks on a slab are four animals and a car takes down the ones it
 // touches.
 const at=(key,a,v)=>knocked(s,g,b.id+'/'+key,a,v,G(g.seed,a,v))||plain

 // ONE ANIMAL, SEVERAL KEYS - see the essay at the top. knocked() tests the car against one point
 // and the car reaches about 2.5 m, so anything longer than that needs asking at more than one place
 // along itself or its far end is untouchable. The first point that has been hit takes the WHOLE
 // animal down: the pivot is shared, so the body goes over as one piece instead of folding in half.
 const lengthwise=(key,pts,gh)=>{
  for(let i=0;i<pts.length;i++){
   const put=knocked(s,g,b.id+'/'+key+i,pts[i][0],pts[i][1],gh)
   if(put)return put
  }
  return plain
 }

 if(rattlesnake(b,n)){
  // WHAT THE PLAYER SEES: a flat grey rock beside the road with a tight pink-and-brown ring sitting
  // on it, one head standing up out of the middle of the ring looking at you, and a tail tip just
  // off the coil that is BLURRED - it is the only thing in the frame moving fast, and at thirty
  // metres you read the blur before you read the snake.
  //
  // THE RING IS THE ANIMAL AND THE ROCK IS WHY YOU SEE IT. A snake lying out straight in the sand is
  // a stick; a coil is a shape nothing else in this world makes, and the rock under it is a flat
  // pale plate that catches the sun and frames the whole thing. Ten little cubes round a tightening
  // spiral, 0.95 m across - a 1.2 m rattlesnake coils to about 0.4 m in life, so this is the one
  // animal in the file drawn larger than life BY BEING LOOSER rather than by being scaled up.
  //
  // THE RATTLE IS THE MOVEMENT, and it is the right one: a basking rattlesnake does not move, it
  // buzzes. The tip's width swings between 9 and 19 cm about five times a second, which at this
  // scale reads as a thing vibrating rather than a thing changing size - the same trick the
  // butterflies' wingbeat uses in city/fauna-insects.js, run four times faster.
  // MEASURED, seed 413: 3 chunks in +-26 and 41 in +-60 (Western town 11, Dry lake 10, The Heights
  // 7, Dune sea 6, Canyon 3, Oasis 2, Pyramids 1, Dry wash 1) at 16 boxes each. Thin near the start,
  // and that is the chain rather than the predicate: of the nine eligible 'The Heights' chunks in
  // +-26, two go to the deer, four to the insects and one to the bees - the cost of being last in
  // the chain, which is written up at the top of this file.
  const sun=sunAt(g,b,n,['sand','stone','gravel'],.75)   // the rock is 1.26 m wide
  if(!sun)return false
  const a=sun.a, v=sun.v, h=G(g.seed,a,v)
  const f=mod(n>>>5,2)?1:-1                       // which way the head faces
  const put=at('rattler',a,v)
  const down=put!==plain
  put(a,v,h+.11,1.26,1.1,.22,ROCK)                // the rock it is on, drawn first and widest
  // the coil: ten segments round 340 degrees of a tightening spiral, so it reads as one open ring
  // rather than a pile. Alternating saddles, because the BANDING is what says rattlesnake.
  for(let i=0;i<10;i++){
   const ang=i*.66, r=.46-i*.02
   const bx=a+Math.cos(ang)*r, bv=v+Math.sin(ang)*r
   put(bx,bv,h+.3,.24,.24,.16,i%2?SADDLE:RATTLE)
  }
  // the head, up out of the middle of the ring - the centre is clear inside 0.16 m, so this stands
  // in the hole rather than inside the coil (tools/buried.mjs is the check for getting that wrong)
  const sway=down?0:Math.sin(t*.6)*.045
  put(a,v+sway*.4,h+.38,.17,.17,.2,RATTLE)        // the neck, rising
  put(a,v+f*.12+sway,h+.52,.2,.26,.14,SADDLE)     // the flat wedge head
  put(a,v+f*.25+sway,h+.5,.12,.12,.09,RATTLE)     // the snout on the end of it
  // and the rattle, held clear of the coil and buzzing
  const bz=down?0:buzz(t*31)
  put(a+.56,v-.1,h+.36,.11,.11,.17,RATTLE)        // the last inch of tail, standing up
  put(a+.56,v-.1,h+.5,.09+bz*.1,.09+bz*.1,.13,RATTLETIP)
  return 'rattlesnake'
 }

 if(roadSnake(b,n)){
  // WHAT THE PLAYER SEES: a two-and-a-half metre olive-and-cream snake out on the tarmac, side on,
  // moving across your lane in a slow S - and the S TRAVELS DOWN IT while the snake goes forward,
  // which is the one movement in this game nothing else makes. You have about two seconds to decide
  // whether to swerve, and if you do not, it goes under the wheels and is flattened and dragged,
  // because every box of it is on one knock-down.
  //
  // THE ROAD IS THE ANIMAL. Everything else in this file is hiding on something; this one is out in
  // the open on a hard dark surface with a cream-banded body, and that contrast is the whole reason
  // you see it at all. It is also the only animal in the game you can run over by accident while
  // driving normally, which is exactly what a snake crossing a road is.
  //
  // THE WAVE IS A STANDING WAVE IN SPACE, not a wave in the body - `sin(sPos*2.1)` where sPos is
  // where that segment has got to. The snake advances THROUGH a fixed sine laid along the road, so
  // each segment arrives at the same lateral offset the one in front had, and the result is true
  // lateral undulation: the body flows along its own track. A sine of time instead would have been a
  // snake wagging like a flag, which is what a snake looks like only when it has been picked up.
  // MEASURED: 15 chunks in +-26, 90 in +-60 (Pine forest 21, Village 14, The Heights 12, Dry lake 7,
  // Oasis 6 and eight more zones) at 10 boxes each - the commonest animal in this file, which is
  // right: a snake on a road is the one of these ten you are MEANT to meet without looking.
  const r=roadAt(g,b,n)
  if(!r)return false
  const gh=G(g.seed,r.a,r.v)
  const dir=mod(n>>>5,2)?1:-1
  // 0.9 m/s across a 13.7 m carriageway with a long gap between crossings, so you meet one on the
  // road rather than a conveyor belt of them. It enters 7 m before the kerb and leaves 7 m after.
  const span=28
  const prog=mod(t*.9+mod(n,37)*.77,span)-7
  const SEG=10
  // the crossing direction, and the road direction, which for axis unit vectors is the components
  // swapped
  const cx=r.dx, cy=r.dy, ax=r.dy, ay=r.dx
  const put=lengthwise('snake',[0,4,9].map(i=>{
   const sp=prog-i*.26
   return [r.a+cx*dir*sp+ax*Math.sin(sp*2.1)*.5, r.v+cy*dir*sp+ay*Math.sin(sp*2.1)*.5]
  }),gh)
  const down=put!==plain
  for(let i=0;i<SEG;i++){
   const sp=prog-i*.26
   const lat=Math.sin(sp*2.1)*(down?.12:.5)
   const bx=r.a+cx*dir*sp+ax*lat
   const bv=r.v+cy*dir*sp+ay*lat
   // the head end is thicker and the tail tapers, which is the only way a chain of cubes reads as
   // having a front
   const w=i===0?.26:i>7?.17:.22
   put(bx,bv,gh+(down?.05:.09),w,w,.15,i===0?SNAKEHEAD:i%2?SNAKEBAND:SNAKE)
  }
  return 'roadSnake'
 }

 if(desertIguana(b,n)){
  // WHAT THE PLAYER SEES: two pale lizards out on bare sand, standing HIGH on straight legs with
  // their bellies clear of the ground, doing press-ups - a quick bob three or four times, then
  // dead still for several seconds, then a three-metre sprint and dead still again. The press-up is
  // the thing: you cannot see a 40 cm lizard, but you can see something small bobbing in the middle
  // of an empty sand chunk, and once you have seen it bob you look at it.
  //
  // THE LEGS DO THE PUSH-UP, not the body. The first version raised the body and left the feet
  // where they were, and it read as hovering. Here the legs' HEIGHT grows with the bob and their
  // feet stay planted, so the animal pushes itself up off the sand - which is both what the real
  // movement is and the thing that makes four boxes read as legs rather than as posts.
  // MEASURED: 5 chunks in +-26, 43 in +-60 (Dune sea 15, Dry lake 10, Western town 8, Oasis 4,
  // Canyon 3, Pyramids 2, Dry wash 1) at 24 boxes for the pair.
  const sun=sunAt(g,b,n,['sand'],.5)
  if(!sun)return false
  // THE SECOND LIZARD IS INSIDE THE MEASURED ROOM, NOT AT A FIXED OFFSET FROM THE FIRST. It used to
  // sit at sun.a+1.9, sun.v-1.3 whatever was there, and that one line put 21% of this animal's
  // boxes on tarmac - far more than any other animal in the file - because a companion placed
  // blind is a second animal with no surface test at all behind it.
  // AND THE LANE IS SHORT OF ITS OWN NOSE. roomAt measures where the animal's MIDDLE may go; a
  // lizard that is 0.95 m long from snout to tail tip hangs half a metre past that, so its own
  // reach comes off both ends. Without this the sprint ended with the head over the kerb - 6.6% of
  // this animal's boxes, down from 21% but still a lizard with its nose in the road.
  const room=roomAt(g,b,'herpRoom',['sand'],sun.a,sun.v,3.1)
  const dash=Math.max(0,room.y-.6)
  for(let i=0;i<2;i++){
   const run=hold(t*.11+i*.37+mod(n,13)*.08,.14)*dash     // a sprint about every nine seconds
   const f=mod(n>>>(3+i),2)?1:-1
   const a=sun.a+(i?Math.min(1.9,room.x):0)
   const v=sun.v+(i?-Math.min(1.3,room.y):0)+f*run
   const h=G(g.seed,a,v)
   const put=at('iguana'+i,a,v)
   const down=put!==plain
   // three or four bobs every four seconds, and nothing at all in between
   const beat=mod(t*.9+i*2.3,4)
   const pump=down?0:beat<1.3?Math.abs(Math.sin(beat*7.4))*.07:0
   const leg=.19+pump
   const z=h+leg+.07
   put(a,v,z,.18,.44,.14,IGUANA)                           // the body, held CLEAR of the hot sand
   put(a,v,z+.08,.1,.32,.03,IGUANAPALE)                    // the pale line down its back
   put(a,v+f*.3,z-.01,.14,.16,.12,IGUANA)                  // the neck
   put(a,v+f*.43,z,.15,.18,.11,IGUANA)                     // the head
   put(a,v+f*.54,z-.01,.09,.09,.07,IGUANADARK)             // the blunt snout
   // the tail, as long again as the body, banded and tapering
   for(let k=0;k<3;k++)
    put(a,v-f*(.36+k*.26),z-.03-k*.012,.11-k*.02,.26,.09-k*.015,k%2?IGUANAPALE:IGUANA)
   // four legs, elbows out, feet planted: the height is what the push-up moves
   for(const q of [-1,1])for(const d of [-1,1])
    put(a+d*.15,v+q*f*.16,h+leg/2,.07,.09,leg,IGUANA)
  }
  return 'desertIguana'
 }

 if(monitorLizard(b,n)){
  // WHAT THE PLAYER SEES: a two-metre lizard walking across a paddy bank or a lake shore, slowly,
  // with its elbows OUT and its tail dragging a line behind it, and a long dark tongue that flicks
  // out and back about every two seconds. It is the biggest thing alive in its zone and it does not
  // care that you are there. The silhouette is the sprawl: a dog's legs go down, this one's go out
  // and then down, and that single difference is what makes it a monitor rather than a big dog from
  // forty metres.
  //
  // THE TONGUE IS WORTH A BOX OF ITS OWN. 26 cm out and 6 cm in, which at the scale note's floor is
  // only readable close up - but this is an animal you can get close to, because it walks instead
  // of bolting, and the flick is the one thing that tells you it has noticed you.
  //
  // IT WALKS A LANE AND TURNS ROUND AT THE END OF IT. 12 m out, 12 m back, at half a metre a second.
  // Not a wrapping lap, which is how most of the walkers in this chain are built: a wrap teleports
  // the animal back to the start of its lane, and at this size you see it happen.
  // MEASURED: 6 chunks in +-26, 11 in +-60 (Alder Lake 3, Tea village 3, Misty terraces 2, Oasis 2,
  // Stone bridge river 1) at 25 boxes. It had 42 before `wet()` took the lake chunks away - 31 of
  // those were 'Lake' and not one of them would ever have been painted. See shallowAt's note.
  const sun=sunAt(g,b,n,['grass','mud','sand'],.8)       // it is a metre across the legs
  if(!sun)return false
  // less its own reach: 1.08 m to the tongue at the front and 2.4 m to the tail tip behind
  const lane=Math.max(0,roomAt(g,b,'herpRoom',['grass','mud','sand'],sun.a,sun.v,6).y-1.1)
  const cyc=mod(t*.5+mod(n,31)*.9,48)
  const out=cyc<24
  const off=((out?cyc:48-cyc)/12-1)*lane                   // -lane to +lane, measured not assumed
  const f=(mod(n>>>6,2)?1:-1)*(out?1:-1)
  const a=sun.a, v=sun.v+off, h=G(g.seed,a,v)
  const put=lengthwise('monitor',[[a,v],[a,v-f*.9],[a,v+f*.7]],h)
  const down=put!==plain
  const step=down?0:Math.sin(t*2.2)                        // just over one stride a second
  const z=h+.3
  put(a,v,z,.42,.98,.3,MONITOR)                            // the barrel of it
  put(a,v+f*.1,z+.17,.2,.78,.07,CROCRIDGE)                 // the dark ridge along the spine
  for(const k of [-1,0,1])                                 // the yellow rosettes, three a side
   for(const d of [-1,1])put(a+d*.21,v+k*.3,z+.02,.03,.16,.1,MONITORSPOT)
  put(a,v-f*.06,z-.13,.36,.8,.07,MONITORPALE)              // the pale belly, which you see under it
  // the neck and the long wedge head
  put(a,v+f*.62,z-.02,.24,.34,.24,MONITOR)
  put(a,v+f*.85,z-.04,.2,.3,.17,MONITOR)
  put(a,v+f*.99,z-.05,.13,.14,.1,MONITORPALE)              // the pale jaw line
  const fl=mod(t*.5+mod(n,7)*.14,1)<.13?1:0
  put(a,v+f*(1.08+fl*.1),z-.04,.04,.06+fl*.2,.03,TONGUE)   // the flick
  // the tail: four boxes, tapering, and it DRAGS - the last two are on the ground, not carried
  for(let k=0;k<4;k++)
   put(a,v-f*(.62+k*.42),z-.07-k*.05,.26-k*.05,.44,.22-k*.04,k%2?MONITOR:CROCRIDGE)
  // four legs, elbows out: an upper segment going OUTWARD and a foot going down under it. Front
  // left swings with rear right, which is what a walk is.
  for(const q of [-1,1])for(const d of [-1,1]){
   const sw=(q===d?1:-1)*step*.1
   put(a+d*.3,v+q*f*.3+sw,z-.12,.26,.14,.12,MONITOR)       // out to the side
   put(a+d*.42,v+q*f*.3+sw,h+.11,.11,.13,.22,MONITOR)      // and down to the mud
  }
  return 'monitorLizard'
 }

 if(wallGeckos(b,n)){
  // WHAT THE PLAYER SEES: three small pale shapes stuck flat to the sunny face of a wall, a metre or
  // two up, head-up, legs SPLAYED right out to the sides - and every few seconds one of them
  // skitters half a metre sideways in a blink and freezes again. Nothing else in this world is on a
  // vertical surface. That is the entire idea: a gecko on the ground is a lizard, a gecko on a wall
  // is unmistakable, and you do not need to see a toe pad to know what it is doing.
  //
  // THE SPLAY IS THE SILHOUETTE AND IT COSTS FOUR BOXES EACH. A body, a head and a tail on a wall is
  // a smear; four stubby limbs sticking out square is a gecko. That is where the budget went, and it
  // is why there are three of them rather than six.
  //
  // THE WALL IS NOT DRAWN BY THIS FILE - it is a building in the chunk's own mesh - so each gecko is
  // set 1 cm proud of the face and is 12 cm deep, which puts the whole box outside the wall rather
  // than half inside it. A box buried in another box is a draw call you can never see from any angle
  // (tools/buried.mjs), and a gecko sunk into plaster is the version of that nobody would notice.
  // MEASURED: 8 chunks in +-26, 49 in +-60 (Old town 14, Western town 11, Village 8, Canal town 5,
  // Gingerbread town 5, Castle 3, Tea village 2, West End 1) at 24 boxes for the three.
  const wall=wallAt(g,b,n)
  if(!wall)return false
  const gh=G(g.seed,wall.a,wall.v)
  const many=thin?2:3
  for(let i=0;i<many;i++){
   // held still, then half a metre sideways in a fifth of a second
   const skit=hold(t/(4.4+mod(i*7,3))+i*.37,.12)*.55*(mod(n*11+i*5,2)?1:-1)
   const a=wall.a+(mod(n*5+i*13,101)/101-.5)*Math.min(wall.w-1,3.2)+skit
   // up the wall, but never through the top of it
   const up=Math.min(.95+mod(n*3+i*7,171)/100,wall.h-.45)
   const v=wall.v-.08                                      // 1 cm proud of a 12 cm deep animal
   const z=gh+up
   const put=at('gecko'+i,a,v)
   const down=put!==plain
   const zz=down?gh+.1:z                                   // knocked off the wall, it is on the floor
   put(a,v,zz,.13,.12,.3,SKINKSTRIPE)                      // the body, head up the wall
   put(a,v,zz+.21,.16,.13,.13,SKINKSTRIPE)                 // the head, wider than the neck
   put(a,v+.01,zz-.21,.09,.1,.2,SKINK)                     // the tail, darker
   put(a,v+.01,zz-.37,.07,.09,.14,SKINKSTRIPE)             // and its pale tip
   for(const q of [-1,1])for(const d of [-1,1])            // four limbs, straight out sideways
    put(a+d*.15,v+.01,zz+q*.12,.15,.09,.07,SKINK)
  }
  return 'wallGeckos'
 }

 if(tortoise(b,n)){
  // WHAT THE PLAYER SEES: a dome. A dark olive dome about the size of a football helmet crossing
  // bare ground at walking-away pace, with a head that pumps in and out of the front of it every
  // step and four stumpy elephant feet underneath. From any distance it is a rock that is in a
  // different place than it was, which is exactly how you notice a real one.
  //
  // THE SHELL IS THE WHOLE ANIMAL, and it is three stacked slabs rather than one box: 0.62 m wide,
  // then 0.46, then 0.3, each 9 cm tall. That is how you build a dome out of cubes, and the stepped
  // profile also gives the scutes somewhere to be - the pale middle slab is the only pattern on it
  // and it is the thing that stops the dome being a stone.
  //
  // THE HEAD PUMP IS OFF THE STRIDE, NOT OFF THE CLOCK, the way the coyote's bob is in
  // city/fauna-desert.js: an animal whose head nods at a rate unrelated to its feet looks mechanical.
  // MEASURED: 4 chunks in +-26, 49 in +-60 (The Heights 10, Dune sea 9, Dry lake 9, Western town 7,
  // Fields 5, Oasis 4, Dry wash 2, Canyon 2, Orchards 1) at 10 boxes - the fewest of any claim here
  // and deliberately so. One dome, one head and four feet IS a tortoise.
  const sun=sunAt(g,b,n,['sand','gravel','grass','mud'],.6)
  if(!sun)return false
  // 0.22 m/s, 9 m out and 9 m back: a minute and a half for the round trip, which is right for the
  // slowest animal in the world after the dung beetle.
  const lane=Math.max(0,roomAt(g,b,'herpRoom',['sand','gravel','grass','mud'],sun.a,sun.v,4.5).y-.5)
  const cyc=mod(t*.22+mod(n,41)*1.3,82)
  const out=cyc<41
  const off=((out?cyc:82-cyc)/20.5-1)*lane
  const f=(mod(n>>>8,2)?1:-1)*(out?1:-1)
  const a=sun.a, v=sun.v+off, h=G(g.seed,a,v)
  const put=at('tortoise',a,v)
  const down=put!==plain
  const pace=down?0:Math.sin(t*1.9)
  put(a,v,h+.17,.62,.7,.1,SHELL)                           // the rim of the shell
  put(a,v,h+.26,.46,.56,.1,SCUTE)                          // the pale band of scutes
  put(a,v,h+.35,.3,.4,.1,SHELL)                            // and the crown of the dome
  put(a,v,h+.09,.5,.58,.06,TORTSKIN)                       // the plastron, seen from the side
  // the head, pumping out of the front of the shell with each step
  const out2=.3+pace*.05
  put(a,v+f*out2,h+.16,.14,.18,.13,TORTSKIN)
  put(a,v+f*(out2+.14),h+.16,.17,.14,.14,TORTSKIN)         // the blunt face
  // four stumpy legs, front and back out of step with each other
  for(const q of [-1,1])for(const d of [-1,1])
   put(a+d*.22,v+q*f*(.2+(q===d?1:-1)*pace*.05),h+.07,.13,.15,.14,TORTSKIN)
  return 'tortoise'
 }

 if(logTerrapins(b,n)){
  // WHAT THE PLAYER SEES: a half-sunk log lying along the waterline with four near-black shells in a
  // row on it, all of them tipped the same way with their necks stretched out into the sun, and one
  // more out in the water beside it showing nothing but a wet back and a head. The ROW is the whole
  // thing - four lumps in a line on a log is animals, and a lump on a log on its own is a knot.
  //
  // THE LOG IS DRAWN BY THIS FILE, like the beehive in city/fauna-insects.js and for the same
  // reason: terrapins hauled out on nothing are four lumps floating at the edge of a lake. It is
  // 3.4 m of pale driftwood with a dark wet end where it goes into the water, so it reads as half-in
  // from any angle, and it is the piece you see from furthest away.
  //
  // THE TIP IS THE POSE AND IT CANNOT BE A ROTATION. A basking terrapin tilts its shell up to the
  // sun, and there is no yaw-in-a-vertical-plane through put() (see the top of this file) - so each
  // shell is a WEDGE of two boxes, the front one higher than the back. Cubey, and at thirty metres
  // indistinguishable from a tilt.
  // MEASURED: 1 chunk in +-26, 5 in +-60 (Grand canal 3, River 2) at 34 boxes, which is the most of
  // any claim in this file - the log and five animals. 13 'Lake' claims came off when `wet()` went
  // in; they were never painted, so this is a truer number rather than a smaller one.
  const bk=bankAt(g,b,n)
  if(!bk)return false
  // along the shore is across the inland direction, which for axis unit vectors is the components
  // swapped
  const ix=bk.dx, iy=bk.dy, sx=bk.dy, sy=bk.dx
  const a0=bk.a+ix*.5, v0=bk.v+iy*.5
  const h=G(g.seed,a0,v0)
  // w and l depend on which axis the log lies along, so they are chosen rather than written
  const LW=(u,acr)=>sx?[u,acr]:[acr,u]
  const put=lengthwise('log',[-1,0,1].map(k=>[a0+sx*k*1.2,v0+sy*k*1.2]),h)
  const down=put!==plain
  for(const k of [-1,0,1]){
   const [lw,ll]=LW(1.26,.38)
   put(a0+sx*k*1.2,v0+sy*k*1.2,h+.19,lw,ll,.38,k<0?LOGWET:LOG)
  }
  const many=thin?3:4
  for(let i=0;i<many;i++){
   const k=(i-(many-1)/2)*.78
   const a=a0+sx*k, v=v0+sy*k
   const f=mod(n+i,2)?1:-1                                 // half of them face the other way
   const z=h+.38
   // the neck comes out and goes back, each on its own slow beat - a terrapin that holds its neck
   // out for ever is a statue of a terrapin, which is the seal's lesson in city/fauna-coast.js
   const beat=mod(t*.22+i*1.7,6)
   const neck=down?0:beat<2.4?Math.sin(beat/2.4*Math.PI)*.17:0
   const [bw,bl]=LW(.44,.5)
   const [tw,tl]=LW(.3,.36)
   put(a,v,z+.07,bw,bl,.14,TERRA)                          // the back of the shell, low
   put(a+ix*.1,v+iy*.1,z+.16,tw,tl,.16,TERRA)              // the front of it, tipped up to the sun
   put(a,v,z+.02,bw*.9,bl*.9,.05,TERRAPALE)                // the pale rim under the edge
   put(a+ix*(.26+neck),v+iy*(.26+neck),z+.14,.16,.16,.13,TERRASKIN)   // the neck, out in the sun
   put(a+ix*(.38+neck),v+iy*(.38+neck),z+.15,.12,.12,.09,TERRAPALE)   // the yellow-striped head
   for(const d of [-1,1])                                  // two front feet hooked over the log
    put(a+sx*d*.22+ix*.14,v+sy*d*.22+iy*.14,z-.02,.12,.12,.08,TERRASKIN)
  }
  // and the one still in the water, which is what tells you the rest came out of it
  const wa=bk.a-ix*1.1, wv=bk.v-iy*1.1
  const wh=G(g.seed,wa,wv)
  const bob=down?0:Math.sin(t*1.1)*.025
  const wput=at('swimmer',wa,wv)
  const [ww,wl]=LW(.4,.46)
  wput(wa,wv,wh+.08+bob,ww,wl,.12,TERRA)                   // a wet back, barely out of the water
  wput(wa+ix*.24,wv+iy*.24,wh+.12+bob,.14,.14,.11,TERRASKIN)
  wput(wa,wv-iy*.5,wh+.02,.5,.5,.03,RIPPLE)                // the ring it is sitting in
  return 'logTerrapins'
 }

 if(lilyFrog(b,n)){
  // WHAT THE PLAYER SEES: five bright green squares floating on dark water, and on one of them a
  // small, very green frog sitting absolutely still with its throat going in and out. Every six
  // seconds it JUMPS - a flat arc to the next pad, landing in a fifth of a second - and then sits
  // still again. The pads are what you see from the road; the jump is what makes you look twice.
  //
  // THE PADS ARE THE STRUCTURE, exactly as the hive is for the bees and the lamp for the moths. A
  // 34 cm frog on open water is nothing; a frog on a bright green disc is a picture. They are also
  // the only strong green against dark water anywhere in this game, which is why the pad colour is
  // DARKENED from the frog's - two greens that close together would have lost the frog on the pad,
  // and the animal has to win that contest, not the furniture.
  //
  // THE THROAT IS THE STILLNESS'S MOVEMENT. A box that swells from 14 to 24 cm about once a second
  // under the jaw. It is the only thing moving for five seconds out of six, and a frog that does not
  // do it is a green pebble.
  // MEASURED: 1 chunk in +-26, 5 in +-60 (Grand canal, River, Chocolate river, Oasis) at 11 boxes.
  // The 20 it had before were every one of them 'Lake' and every one of them unpaintable.
  const op=bankAt(g,b,n)
  if(!op)return false
  const h=G(g.seed,op.a,op.v)
  // five pads in the band off the bank: `ix,iy` points at the land, so the raft is laid along the
  // shore and pushed a metre or two out into the water, never up it
  const ix=op.dx, iy=op.dy, sx=op.dy, sy=op.dx
  const PADS=[]
  // SPREAD, AND THE REASON IT IS THIS WIDE. The first raft put five pads inside a 2.4 m square and
  // in the game they overlapped into one green blob - five pads that read as one pad. A lily raft is
  // read as SEPARATE ROUND THINGS on dark water, so the spread is now 4.4 m along the shore against
  // a pad 0.9 to 1.5 m across, which leaves daylight between most of them. Found by looking at it on
  // the chocolate river, not by any check: an overlap is not a buried box and nothing reports it.
  for(let k=0;k<5;k++)
   PADS.push([op.a+sx*(mod(n*7+k*53,441)/100-2.2)-ix*(.3+mod(n*5+k*17,190)/100),
              op.v+sy*(mod(n*13+k*47,441)/100-2.2)-iy*(.3+mod(n*5+k*17,190)/100)])
  for(let k=0;k<5;k++){
   const [pa,pv]=PADS[k]
   const put=at('pad'+k,pa,pv)
   const down=put!==plain
   const r=.44+mod(n*3+k*11,30)/100
   const lift=down?0:Math.sin(t*.9+k*1.3)*.015
   put(pa,pv,h+.04+lift,r*2,r*2,.05,k%2?PAD:PADDARK)
  }
  // the frog, hopping pad to pad every six seconds
  const q=t*.167+mod(n,23)*.3
  const leg=Math.floor(q), ph=q-leg
  const from=PADS[mod(leg,5)], to=PADS[mod(leg+1,5)]
  const j=hold(ph,.2)
  const a=from[0]+(to[0]-from[0])*j
  const v=from[1]+(to[1]-from[1])*j
  const put=at('frog',a,v)
  const down=put!==plain
  const arc=down?0:Math.sin(j*Math.PI)*.5
  const f=mod(n>>>7,2)?1:-1
  const z=h+(down?.06:.17)+arc
  const gul=down?0:.14+Math.abs(Math.sin(t*1.4))*.1        // the throat
  put(a,v,z,.3,.34,.16,FROG)                               // the body
  put(a,v+f*.08,z+.09,.26,.2,.09,FROGDARK)                 // the dark line over the back
  put(a,v+f*.22,z,.24,.18,.13,FROG)                        // the head, eyes high on it
  put(a,v+f*.2,z-.08,gul,.14,gul*.7,FROGTHROAT)            // the throat, pumping
  for(const d of [-1,1])                                   // the haunches, folded and high
   put(a+d*.17,v-f*.12,z+.02,.11,.22,.14,FROGDARK)
  return 'lilyFrog'
 }

 if(mudCroc(b,n)){
  // WHAT THE PLAYER SEES: nearly four metres of crocodile lying on a mudbank with its tail still in
  // the water, pointing up the slope, NOT MOVING. The mouth is open and held open - a pink gap
  // between two jaws - and once in a while the end of the tail flicks. It is the biggest animal in
  // this game and the stillest, and those two facts together are the whole effect: everything else
  // alive out here is doing something, and this is a four-metre log that is looking at you.
  //
  // THE RIDGE IS THE SILHOUETTE. Five raised scutes down the spine, which is what turns a long low
  // box into a crocodile from the side and from above - and from a car you only ever get those two
  // angles. The gape is second: a crocodile holds its mouth open to cool, so the open mouth is the
  // resting pose rather than a threat, and it is drawn as the upper jaw lifted 13 cm off the lower
  // one with the pink of the mouth between them. It closes slowly every twenty seconds or so and
  // opens again, so it is not a jammed hinge.
  //
  // IT IS KEYED AT FOUR POINTS ALONG ITSELF. See the essay at the top of the file - this is the
  // animal that made `lengthwise()` necessary. Keyed once at the shoulder, the back two metres of it
  // could be driven over with nothing happening at all.
  // MEASURED, AND THIS IS THE RAREST CLAIM IN THE WHOLE CHAIN: 0 chunks in +-26 and 3 in +-60
  // (Misty terraces 1, Stone bridge river 1, Chocolate river 1) at 22 boxes. tools/faunasplit.mjs
  // finds it only in its wider sweep. The oasis is in the zone list and produced none: the pond is
  // drawn only in the middle chunk of each 3 x 3 oasis area, so eight oasis chunks in nine have no
  // water in them at all and bankAt correctly refuses them. Left exactly as it is rather than tuned
  // - see the zone list above for the argument, which is that a crocodile met by accident on the
  // way to the shops is worth less than one you drove to the bamboo country to find.
  const bk=bankAt(g,b,n)
  if(!bk)return false
  const ix=bk.dx, iy=bk.dy, sx=bk.dy, sy=bk.dx              // inland, and along the shore
  const a0=bk.a+ix*1.1, v0=bk.v+iy*1.1                      // mostly out, tail still wet
  const h=G(g.seed,a0,v0)
  const put=lengthwise('croc',[-1,.4,1.3,2].map(k=>[a0+ix*k,v0+iy*k]),h)
  const down=put!==plain
  // The crocodile lies ALONG an axis, so which of w and l is its length depends on which axis that
  // is. LW picks: `u` is the measurement along the animal, `acr` the one across it. Written as a
  // two-line helper rather than inline, because getting it the wrong way round once gives you a
  // crocodile lying broadside across the mud and every check in this repository passes on that.
  const LW=(u,acr)=>sx?[u,acr]:[acr,u]
  // the body, in two lengths
  for(const k of [.2,1.15]){
   const [w,l]=LW(.96,.66)
   put(a0+ix*k,v0+iy*k,h+(down?.1:.26),w,l,.3,CROC)
  }
  {
   const [w,l]=LW(1.9,.56)
   put(a0+ix*.68,v0+iy*.68,h+(down?.06:.09),w,l,.08,CROCPALE)   // the pale belly under the edge
  }
  // the ridge: five scutes down the spine, which is the thing you read
  for(let k=0;k<5;k++){
   const [w,l]=LW(.2,.3)
   put(a0+ix*(.1+k*.38),v0+iy*(.1+k*.38),h+(down?.14:.44),w,l,.12,CROCRIDGE)
  }
  // the head: a long flat skull with the mouth held open
  const gape=down?0:clamp(Math.sin(t*.31+mod(n,17))*2+.4)*.13
  {
   const [nw,nl]=LW(.5,.56)
   put(a0+ix*1.86,v0+iy*1.86,h+(down?.1:.24),nw,nl,.26,CROC)    // the neck
   const [jw,jl]=LW(.86,.42)
   put(a0+ix*2.5,v0+iy*2.5,h+(down?.06:.1),jw,jl,.1,CROC)       // the lower jaw, on the mud
   put(a0+ix*2.5,v0+iy*2.5,h+(down?.1:.17+gape*.5),jw*.96,jl*.96,.07,GAPE)  // the pink inside it
   put(a0+ix*2.5,v0+iy*2.5,h+(down?.14:.25+gape),jw,jl,.12,CROC)            // the upper jaw, lifted
   for(const d of [-1,1])                                       // the eyes, up on top of the skull
    put(a0+ix*2.08+sx*d*.16,v0+iy*2.08+sy*d*.16,h+(down?.18:.4),.1,.1,.09,CROCPALE)
  }
  // the tail: four boxes, tapering, the last two at water level
  for(let k=0;k<4;k++){
   const wag=down?0:Math.sin(t*.45+k*.5)*.04*k                   // a slow idle, more at the tip
   const flick=down?0:hold(t*.07+mod(n,11)*.09,.08)*.5*k*.08     // and a flick every fifteen seconds
   const [w,l]=LW(.62,.5-k*.09)
   put(a0-ix*(.5+k*.6)+sx*(wag+flick),v0-iy*(.5+k*.6)+sy*(wag+flick),
    h+(down?.06:.2-k*.03),w,l,.24-k*.04,k%2?CROCRIDGE:CROC)
  }
  // four legs, sprawled right out the way a hauled-out crocodile's are
  for(const q of [0,1])for(const d of [-1,1]){
   const k=q?.25:1.5
   const [w,l]=LW(.26,.34)
   put(a0+ix*k+sx*d*.48,v0+iy*k+sy*d*.48,h+(down?.06:.13),w,l,.14,CROC)
  }
  return 'mudCroc'
 }

 if(hotSkinks(b,n)){
  // WHAT THE PLAYER SEES: a flat slab of rock with four small striped lizards pressed absolutely
  // flat on it, soaking up the heat - and every couple of seconds one of them darts thirty
  // centimetres and stops dead. They are dark with cream racing stripes down the back and a TAIL
  // THAT IS BRIGHT BLUE, which is the only electric blue on any living thing in this world and the
  // reason you can pick one out on grey stone at all.
  //
  // THE STRIPES ARE GEOMETRY, NOT DECORATION, and this is the one real decision in the animal. A
  // stripe painted as a thin box on top of the body would be 2 cm tall, which is a third of a pixel
  // and is simply not there (the mistake city/fauna-insects.js records making with 2 cm spider
  // silk). So the body is THREE long boxes side by side - dark, cream, dark - and the stripe is the
  // middle one. It costs two extra boxes an animal and it is the difference between four lizards and
  // four dashes of dirt.
  //
  // THEY ARE PRESSED FLAT. 7 cm tall over a 30 cm body, which is the pose: a basking skink has its
  // belly and its whole underside on the hot rock and its legs splayed out flat beside it. That also
  // means the slab has to be there, because a thing 7 cm tall lying on open ground is invisible, and
  // on a pale slab it is a dark mark that moves.
  // MEASURED: 3 chunks in +-26, 21 in +-60 (The Heights 15, Dry lake 6) at 25 boxes for the slab
  // and the four of them.
  const sun=sunAt(g,b,n,['stone','gravel'],.95)          // the slab is 1.6 m wide
  if(!sun)return false
  const a0=sun.a, v0=sun.v, h=G(g.seed,a0,v0)
  const slab=at('slab',a0,v0)
  slab(a0,v0,h+.1,1.6,1.3,.2,SLAB)                          // the hot stone
  const many=thin?2:4
  for(let i=0;i<many;i++){
   const go=hold(t/(3.2+mod(i*7,3))+i*.41,.1)*.38*(mod(n+i,2)?1:-1)
   const a=a0+(mod(n*5+i*17,101)/101-.5)*1+go
   const v=v0+(mod(n*9+i*23,101)/101-.5)*.8
   const z=h+.2                                             // on top of the slab, not in it
   const f=mod(n*3+i,2)?1:-1
   const put=at('skink'+i,a,v)
   const down=put!==plain
   const zz=down?h+.04:z+.04
   // the body: three slivers side by side, which IS the stripe
   put(a-.055,v,zz,.055,.3,.07,SKINK)
   put(a,v,zz+.005,.055,.3,.07,SKINKSTRIPE)
   put(a+.055,v,zz,.055,.3,.07,SKINK)
   put(a,v+f*.2,zz,.14,.12,.07,SKINK)                       // the head
   put(a,v-f*.22,zz-.005,.08,.2,.05,SKINKBLUE)              // the blue tail
   put(a,v-f*.38,zz-.01,.06,.16,.04,SKINKBLUE)              // and the tip of it
  }
  return 'hotSkinks'
 }

 return false
}

// ----------------------------------------------------------------------------------------------
// THE THREE I LEFT OUT, AND WHY. The brief offered thirteen and asked for ten. These are the three,
// and the reasons are of two different kinds, which is worth separating.
//
//   NEWTS. Left out because they CANNOT BE MADE TO READ, and I could not find a way round it. A
//   newt is a 10 cm soft brown thing in shallow water under weed, seen from a road ten to forty
//   metres away. Everything that works in this file works because it is a pose (the coil, the gape,
//   the splay), a structure (the log, the pads, the slab) or a movement with a direction (the snake
//   crossing). A newt has no pose you can see, nothing to stand it on that is not already the
//   terrapins' log, and its movement is a wriggle under the surface, which from above is a dark
//   smudge on water - and a dark smudge on water reads as dirt on the texture or as z-fighting where
//   the boxes meet the surface, which is actively WORSE than nothing because it looks like a bug.
//   That is the same reason city/fauna-insects.js refused the pond skater, and it was the right call
//   there too.
//
//   TOADS AT A POND EDGE. These WOULD read - a dozen squat lumps with ballooning throats at the edge
//   of a puddle at dusk is a real and visible thing. They are left out for a different reason: the
//   frog above is already a body with a pumping throat sitting beside fresh water, and a toad would
//   be the same answer a second time with duller colours. Variety of ANSWER is what makes ten of
//   these feel like ten animals rather than one animal with ten skins, and the crocodile and the
//   wall geckos went in instead because each is a kind of answer nothing else here gives - the
//   biggest still thing in the game, and the only thing on a vertical surface.
//
//   THE CHAMELEON. Refused on honesty rather than on geometry. The whole point of a chameleon is
//   that it changes colour to match what it is on, and s.box takes a flat colour with no way to ask
//   what is behind it - so a chameleon here would be a green lizard with a curled tail, which is to
//   say a worse monitor. The one thing it is famous for is the one thing this renderer cannot do,
//   and an animal whose headline feature is absent is a name in the catalogue rather than a thing in
//   the world.
// ----------------------------------------------------------------------------------------------
