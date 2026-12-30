// THE DARK AND THE UNDERGROUND, AND THE ONE PROBLEM THAT DECIDED EVERY ONE OF THESE TWELVE.
//
// (city/fauna.js for the shape of a fauna file and for what an animal owes; city/fauna-insects.js
// for the worked example this one follows closest - the size calibration, the surface() rule and the
// modulus-of-its-own are all lifted from it; city/fauna-arctic.js for the habit of naming one hard
// visual problem per animal; city/fauna-birds.js's BARN OWL, which is the model for the whole file
// and is explained below.)
//
// ----------------------------------------------------------------------------------------------
// MOST OF THIS GAME IS PLAYED IN DAYLIGHT, SO AN ANIMAL THAT ONLY EXISTS AT NIGHT IS AN ANIMAL
// NOBODY MEETS.
//
// That is the brief, and it is also what the instruments say. tools/faunasplit.mjs builds the world
// with `const g={t:7.3,seed:413,night:0,...}` and NO HOUR IN IT AT ALL, which every painter in this
// family reads as one o'clock in the afternoon; tools/faunanan.mjs does the same and then drives a
// car through whatever it finds. So a claim that draws nothing at hour 13 is not merely unseen by
// players - it is invisible to the two checks that matter most, and the second of them will never
// once test the knock-down of an animal that is only out after dark.
//
// city/fauna-birds.js solved this and the solution is copied wholesale: the BARN OWL sits hunched on
// a fence post by day and quarters the field after dark, so you meet the same bird twice and it is
// doing two different things. Every animal below does some version of that. NOT ONE of these twelve
// is night-only in the sense of drawing no box at hour 13, and two of them are not night-only in any
// sense at all.
//
// The honest version of the distinction, said per animal rather than hidden in a helper:
//
//   NIGHT-ONLY ANIMAL, DAYTIME WORKS       the animal itself is out only after dark; what you find
//                                          by day is what it has BUILT, which for a burrowing animal
//                                          is most of what there is to see anyway
//     ghostCrabs   nine black holes and nine fans of sorted sand on an empty beach
//     toad         the road is clear by day; the toads are under the kerbstone on the verge
//     skunk        asleep in a ball against its own diggings
//     armadillo    its back end filling the mouth of its burrow, which is where it sleeps
//     scorpion     a flat stone on dry ground with a dark crack under it
//
//   NIGHT-DIFFERENT                        out at both, doing something different at each
//     mole         the hills are there at every hour; after dark the heave comes twice as often
//     rats         one rat at the sack by day, the whole run strung along the kerb after dark
//     nightjar     a piece of bark lying on a log by day; up, churring and hawking after dark
//     porcupine    a quilled rump jammed in a hollow log by day, out gnawing bark at night
//     tawnyOwl     pressed against its snag and asleep by day, a calling duet at night
//
//   NEITHER, AND THAT IS THE POINT        in the world and active at EVERY hour
//     burrowingOwl standing on its spoil heap in broad daylight. Put in deliberately as the one
//                  animal here a daytime player cannot miss, because a file of twelve nocturnal
//                  animals needs at least one that is simply THERE.
//     sandMartins  THE INVERSE OF THE WHOLE FILE and in it for that reason: a colony of burrows that
//                  is busiest at noon and silent at midnight. It is underground without being
//                  nocturnal, which is the other half of this file's subject.
//
// Measured, not asserted: tools/nightlife.mjs prints the 24-hour band for every claim, and all twelve
// of these are '########################' - in the world at every hour of the day. The hour changes
// what they are DOING, never whether they exist.
//
// ----------------------------------------------------------------------------------------------
// WHAT I REJECTED, AND WHY. Most of the obvious list for this file is already in the game, and
// finding that out before writing anything was worth more than any of the code below.
//
//   hedgehog, badger, fox        all three in city/fauna-small.js and city/fauna-woods.js. A badger
//                                sett with animals emerging was the first idea in the brief and it
//                                is a second badger; an urban fox at a bin is a second fox.
//   bats                         city/fauna-sky.js. 'Bats leaving a roost' is a different reading of
//                                the same animal and would have been the same twelve boxes.
//   barnOwl, snowyOwl            city/fauna-birds.js and city/fauna-arctic.js.
//   moths at a street lamp       `mothCloud` in city/fauna-insects.js, lamp post and all.
//   glow-worms in a bank         `fireflies` in city/fauna-insects.js. A glow-worm IS a firefly -
//                                the wingless female of the same family - and at the size an insect
//                                is drawn here the two are one animal.
//   stoat                        `ermine` in city/fauna-arctic.js. A stoat in winter coat is an
//                                ermine; it is the same animal under two names.
//   polecat, pine marten         `weasel` and `ermine` already carry the mustelid silhouette, and a
//                                third long low brown animal is not a third animal.
//   wild boar                    `boar` in city/fauna-woods.js, rooting a wood floor, which was
//                                going to be my night-time rooter.
//   cougar, lynx                 city/fauna-big.js, and the cougar is already the file's nocturnal
//                                cat. A third creeping feline would be the stray cat with longer legs.
//   marmot, tortoise, geckos     `marmot`, `tortoise` and `wallGeckos` - the three other burrowers
//                                and crevice-dwellers already placed.
//   flying squirrel              `squirrel` is in city/fauna-small.js. The glide is a genuinely
//                                different read and this was the eleventh animal for an hour, but a
//                                second squirrel wants a better argument than I could make for it.
//   kangaroo rat, jerboa         `jackrabbit` (city/fauna-outpost.js) already bounds across the same
//                                sand; two desert hoppers is one desert hopper.
//   crayfish                     a second crustacean, and the ghost crabs are the better one.
//
// So of the brief's own suggestions only the mole, the nightjar and the rat run survived. The other
// nine were found by asking what is nocturnal or underground and NOT already here: a skunk, a
// porcupine, an armadillo, a burrowing owl, a toad crossing, a tawny owl pair, ghost crabs, a sand
// martin colony and a scorpion. There is no crab and no arachnid BODY anywhere in the other 117
// claims - city/fauna-insects.js has a spider's WEB and no spider in it.
//
// ----------------------------------------------------------------------------------------------
// THE HASH RESIDUES THIS FILE TAKES, AND THE ZONES IT TAKES THEM IN.
//
// A residue is a shared resource and it has now cost four animals - the giant panda drew in 0 of
// 2,809 chunks because the deer fallback had bamboo, the crow mob fell to 2 when goats landed on its
// residue earlier in the chain, a weasel measured at 38 chunks was worth 1 after a rebase, and a
// bison drew in none at all. So:
//
//   EVERY ANIMAL IN THIS FILE IS ON A DISTINCT RESIDUE OF 17, and nothing else in city/fauna-*.js
//   uses modulo 17 to PLACE anything. Swept before choosing (`grep -oh 'n%[0-9]*' city/fauna-*.js`):
//   the moduli in use for placement are 2, 3, 4, 5, 7, 8, 10, the whole of 11 (insects) and the whole
//   of 13 (arctic). 9 has too few residues for twelve animals. 17 and 19 appear only as PHASE
//   OFFSETS - `mod(t*.5+n%17,17)` in fauna-small.js, `n%19` in fauna-birds.js - which shifts an
//   animal's clock and never decides where it is, so neither can contest a chunk. 17 is the denser of
//   the two and is taken whole; 19 is left for whoever comes next.
//
//     n%17===0   burrowingOwl   n%17===4    nightjar     n%17===8   tawnyOwl
//     n%17===1   scorpion       n%17===5    skunk        n%17===9   ghostCrabs
//     n%17===2   toad           n%17===6    porcupine    n%17===10  sandMartins
//     n%17===3   armadillo*     n%17===7    rats         n%17===15  mole
//     (*12 - see below. 3, 11, 13, 14 and 16 are deliberately left free.)
//
//   THE RESIDUES WERE NOT PICKED BY HAND, AND THEY WERE NOT PICKED OFF A PREDICATE EITHER.
//
//   Picking by hand against a list of what the other files use stops working at about four files, and
//   this is the twenty-second. The first attempt here counted, for each zone set, the chunks the
//   predicate ACCEPTS that nothing earlier in the chain has taken. That is the measurement AUDIT.md
//   warns is 50% optimistic ("search on what the painter DRAWS, not on what the predicate admits"),
//   and it was: it promised the ghost crabs 15 chunks and they drew in ONE, because most of the coast
//   it accepted has no sand anywhere in it.
//
//   So the table was measured with the real painter instead. Seventeen copies of this file were made
//   with every residue shifted by the same d - which keeps the twelve disjoint - and the whole chain
//   was run over the +-26 sweep for each, giving each animal's true drawn count at all seventeen
//   residues. The twelve were then assigned to maximise the thinnest animal first and the rest in
//   order. That is also why this file does not restate anybody's predicates in a tool of its own:
//   five checks in this repository rotted by copying another file instead of asking it.
//
//   Armadillo sits on 12 rather than 3 because 3 is its only residue worth having (its ceiling over
//   all seventeen is three chunks in this window - see below) and the shift above happens to order
//   the printed table that way; the code is the authority, not the table.
//
//   AND THE ZONES, written down, because "which residues" is only half the answer - the crow mob's
//   residue was genuinely free and the collision was in its ZONES:
//
//     armadillo     the seven desert zones            toad      the damp woods and the wet coast
//     burrowingOwl  the desert, the Airport, the Heights, the three military grounds
//     ghostCrabs    the six salt-water zones          rats      the fifteen city zones
//     mole          eleven zones of mown or grazed grass        skunk  the city zones plus two
//     nightjar      the pine, heath and pass country  porcupine, tawnyOwl  the eight woodland zones
//     sandMartins   the coast, the lakes and the three canalised rivers
//     scorpion      the desert, the Heights, and the dry rock of the coast and the gorges
//
//   WHAT THAT DOES NOT PROTECT AGAINST, measured rather than predicted. This file is asked LAST in
//   the chain, so everything above it wins a contested chunk - and in the city that is most of it:
//   city/fauna-city.js takes `n%3===0` for the pigeons and `n%3===1` for the stray cat, which is two
//   thirds of every street in the world. A chunk on n%17===5 is still one chunk in three on n%3===0.
//   That is not worth guarding against with a pile of n%3!== clauses; what it means is that the
//   counts below ARE the counts, and they were taken by running the whole chain and asking what came
//   back, not by counting what the predicates accept. See THE MEASUREMENT at the bottom.
//
// ----------------------------------------------------------------------------------------------
// EVERY BOX IN THIS FILE GOES THROUGH knocked(), AND THERE IS NO UNREACHABLE LINE IN IT.
//
// tools/faunanan.mjs lets an animal opt out with `// UNREACHABLE: <name> - <reason>` and then checks
// the claim: a declared animal that a car CAN knock down fails on the declaration. The opt-out is
// not taken anywhere here, and that is a fact about this file rather than a virtue - these are
// animals of the GROUND and the ground is where cars are. The highest thing in the file is a sand
// bank, which is a cliff you can drive into; the next is a tawny owl 2.5 m up its snag; everything
// else is under a metre.
//
// Three consequences, each of which cost somebody a session before it was written down:
//
//   * THE WORKS GO DOWN WITH THE ANIMAL. A molehill, a spoil heap, a burrow mouth, a crab's fan of
//     sorted sand, a hollow log, a flat stone and a bank full of nest holes are all drawn through
//     put() too. Driving over a molehill and having it sit there untouched is exactly the fault
//     city/fauna.js calls "the one thing this game must never do", and a molehill is loose soil - of
//     everything in this file it is the one that SHOULD scatter. tools/faunanan.mjs is strict about
//     this: any box still within half a metre of where the standing animal had it fails, so a hill
//     drawn straight to s.box would have failed the moment it was written.
//   * EACH PART HAS ITS OWN KEY AT ITS OWN DRAWN POSITION. `at()` below. A run of six rats keyed
//     once at its centre would be four metres of rat that a car standing on one of them does not
//     touch.
//   * NOT ONE put() CALL IS GATED ON WHETHER THE ANIMAL IS DOWN. An animal may GAIN boxes when it is
//     knocked over and may NEVER lose them, and the checks pair standing against knocked BY INDEX,
//     so one omitted box shifts every later one and reports the whole animal as having moved
//     nowhere. Four real bugs of that shape were found in one night here - a swan that lost its
//     wings, a magpie its feet, an otter its throat and forepaws, a turkey whose fan folded to fewer
//     feathers - and every one of them was a part wrapped in `if(!down)`. So the rule this file works
//     to is absolute: every part is drawn in every state and in the same order, and what changes is
//     WHERE IT IS, never whether it exists. A crab down its hole is drawn at the bottom of the hole.
//     A nightjar's open wing and its closed wing are the same two boxes in different places. There is
//     no `down` flag anywhere in this file, because there is nothing for one to decide.
//
// NOTHING HERE CALLS s.box DIRECTLY, which is why this file is not in the register in tools/drawn.mjs
// - that scan looks for the literal `s.box(` and finds none. Same as fauna-herds.js, fauna-insects.js
// and six others. Drawing through put() is the reason, not an oversight.
//
// AND THERE IS NO FLEE IN THIS FILE EITHER, which is worth saying because two of these twelve do
// answer a car. `// FLEES:` is for an animal that answers a car by LEAVING rather than by falling,
// and tools/faunanan.mjs reads it as "half a second after being run over this thing is HIGHER than it
// was standing". The rats bolt and the armadillo jumps, and neither of those is leaving:
//
//   * both are driven by a CLOCK and not by a distance. The crows' ramp saturated at 40 m - the mob
//     was 3.1 m up whenever a car was anywhere within forty metres, so "the animal is low" and "no
//     car is near" were the same statement and knocked() could never fire. Here the bolt and the
//     jump each start from the moment a car first came inside range and run on g.t from there, so
//     the first stretch of both is spent inside the box of anything on the road.
//   * the rats bolt SIDEWAYS, into the kerb. They are never higher and never further than 1.2 m from
//     where they started, so a car over the run still takes one.
//   * the armadillo's jump is not an escape - it is the thing an armadillo actually does, which is
//     to go a metre straight up and come straight back down on the same spot, and it is the funniest
//     animal in this game for exactly that reason. It is MORE hittable in the air than out of it,
//     because struck() (city/reactions.js) tests the car's footprint IN PLAN and never asks how high
//     anything is - which is also why the real ones get hit.
//
// Proved the only way it can be, because tools/knockdown.mjs checks that the CALL is there and not
// that it can ever fire: a car was driven at 20 m/s over every square metre of a rat chunk and an
// armadillo chunk and the hits counted. The numbers are at the bottom of this file.
//
// ----------------------------------------------------------------------------------------------
// HOW BIG THESE ARE DRAWN. Read off city/fauna-insects.js, which paid for the calibration: a bat's
// body is 10 cm in life and city/fauna-sky.js draws it at 34 cm, and NOTHING drawn by s.box reads
// below about 0.2 m in its largest dimension at the thirty metres you actually see a verge from.
//
// That matters more here than in most of this family, because half of this file is small: a toad is
// 8 cm, a scorpion 7, a ghost crab's carapace 5, a rat's body 25 and a mole's 14. Every one of them
// is drawn two to ten times life size and NOT ONE BOX IN THIS FILE IS UNDER 0.2 M in its largest
// dimension. An owl's eye and a crab's eye-stalks would both have been 6 cm honestly drawn, so
// neither is a box of its own: the owl's eyes are one dark mask across the face and the crab's stalks
// are one bar across the top of the shell. A thing too small to draw is drawn as the mark it makes,
// or not at all.
//
// ----------------------------------------------------------------------------------------------
// AND WHERE IN THE CHUNK, WHICH IS THE PART THAT IS NOT NEGOTIABLE.
//
// city/fauna-insects.js found this by driving to it at midnight: a group placed at a fixed offset
// from the chunk's near edge put the fireflies of The Heights over four lanes of dual carriageway
// with their resting beetles on the white line, with every check in the repository green, because
// half of a hillside chunk in this world is tarmac. So nothing here is placed at an offset. Every
// animal ASKS `g.world.surface(x,y)` for the ground it needs - turf for a molehill, flagstone for a
// rat run, sand for a crab - and if the chunk has none of it the painter draws NOTHING and returns
// false, which is right. There are no molehills in a car park.
//
// The toad is the exception and it is the exception on purpose: what it wants is the ROAD, because
// a toad crossing is a thing that happens on a wet road at night and nowhere else.
//
// ----------------------------------------------------------------------------------------------
// GROUND. `G` is the real terrain (city/terrain.js ground, handed down by city/streets.js), and it
// is asked PER BOX at that box's own x,y. Six of the eight fauna checks in this repository pass
// `G:()=>0` - a flat plane - so anything an animal works out from the real world measures wrong in
// every one of them: an agent building the snow country found shadows hanging 4.98 m off a 25 degree
// hillside with every check green, and the goats measured 52.79 m tall on a crag. Nothing in this
// file holds a height of its own, computes a floor once for a group, or compares anything to zero.
// ----------------------------------------------------------------------------------------------
import {DESERTS,MILS} from './world.js'

// ---------------------------------------------------------------- the clock
//
// HOW DARK IT IS, 0 to 1, off the hour alone - built on city/sky.js's own numbers, the same way
// fauna-insects.js `nightly` and fauna-birds.js `hunt` are, so a painter here and the sky over it
// are telling one story. Night is full from 20.6 to 4.8 and the shoulders are the dusk and the dawn.
const dark=h=>h>=20.6||h<4.8?1:h>=18.9?(h-18.9)/1.7:h<6.2?1-(h-4.8)/1.4:0
const clamp=v=>v<0?0:v>1?1:v
const md=(v,m)=>(v%m+m)%m
// smoothstep, for anything that should start and stop rather than slide at a constant rate
const ease=p=>{const q=clamp(p);return q*q*(3-2*q)}

// ---------------------------------------------------------------- where they are
//
// The flag policy, once, for all twelve. Off the military ground for the eleven that are not
// military, off both highway corridors and off a trail: a rat run down six lanes of motorway reads as
// a rendering fault rather than as wildlife.
//
// NOT off b.over, and that is measured rather than lazy. The Airport is 100% `over` in seed 413, so
// is Fernwood, and so are five of the eight woodland zones - a predicate that excluded it would
// delete the mole's best country, both owls' and the nightjar's outright and nothing would have said
// so. fauna-insects.js, fauna-birds.js and fauna-arctic.js all reach the same conclusion about `over`
// for the same reason, and that is the precedent being followed.
const ok=b=>!b.mil&&!b.hw&&!b.hw2&&!b.trail
// and the water version, for the three that live on a shore: a lake or sea chunk is the POINT for
// them, and city/streets.js no longer skips those (AUDIT.md, "Every animal check in this repo asked
// the painter, and none of them asked the game" - the swan drew in 34 chunks the game never asked for)
const okWet=b=>!b.mil&&!b.hw&&!b.hw2&&!b.trail

// THE CITY, all fifteen zones of it. Named rather than derived because `b.rural` is false for a
// handful of things that are not streets, and these two animals want streets.
//   Downtown, Sunset Strip, Old town, Freight yards  the four big ones, and 509 of their 1,265
//                                                    chunks are still free after the whole chain
//   Bluewater Bay, Canal town                        waterfront streets, which is where rats are
//   the eight small districts                        a chunk or two each, and they cost nothing
const CITY=['Downtown','Sunset Strip','Old town','Freight yards','Bluewater Bay','Canal town',
 'West End','Crown Heights','Ribbon Street','Old Quarter','Ironworks','Garden Hills','Foundry Row',
 'Civic Square','The Arcade']
const urban=b=>CITY.includes(b.zone)&&ok(b)
const rats=(b,n)=>urban(b)&&n%17===7
// The skunk is the city's edge as much as its middle, so it gets the two seaside commons as well -
// Moss Landing is 91% grass and 24 chunks of it, which is a park with bins in it.
const skunk=(b,n)=>(urban(b)||b.zone==='Moss Landing'||b.zone==='Pelican Bluffs')&&ok(b)&&n%17===5

// MOWN OR GRAZED GRASS, for the mole. A molehill needs turf with worms under it, which in this world
// is short grass that somebody or something keeps short.
//   'Airport'       75 chunks of mown grass between the runways, 64% grass and 7.5 items a chunk -
//                   the emptiest big zone in the near world and the one with the fewest animals
//   'The Heights'   114 chunks of hillside pasture right beside the start
//   'Pine forest'   162 chunks, 47% grass: the rides and the clearings, not the timber
//   'Breakwater'    204 chunks of coastal turf, 3.7 items a chunk
//   'Fernwood', 'Cathedral Woods', 'Glasswater Falls', 'Moss Landing'  91-96% grass, all of them
//   'Orchards', 'Pelican Bluffs', 'Pacific Steps'  orchard grass and cliff-top turf
// Left out, and this is the part worth copying: 'Fields' and 'Village' are castle country and ALL 51
// of their chunks in the sweep are already taken by the sheep, the goats and the geese - naming them
// would have bought nothing and read as greed.
const TURF=['Airport','The Heights','Moss Landing','Fernwood','Pelican Bluffs','Orchards',
 'Pine forest','Breakwater','Cathedral Woods','Pacific Steps','Glasswater Falls']
const mole=(b,n)=>TURF.includes(b.zone)&&ok(b)&&n%17===15

// THE WOODS. The porcupine and the tawny owl want standing timber; they are on different residues so
// they never contest a chunk, and they are deliberately the two ends of a wood - one on the floor,
// one in the canopy.
const WOOD=['Cathedral Woods','Oak wood','Redwood Hollow','Fernwood','Cedar Pass','Lupine Valley',
 'Pine forest','Copper Gorge']
const wooded=b=>WOOD.includes(b.zone)&&ok(b)
const porcupine=(b,n)=>wooded(b)&&n%17===6
const tawnyOwl=(b,n)=>(wooded(b)||b.zone==='Heron Summit')&&ok(b)&&n%17===8
// The nightjar is not a woodland bird, it is a HEATH and FOREST-TRACK bird, which is the open ground
// and the young plantation rather than the closed wood - so it gets the pine and the pass country and
// not the broadleaf.
const HEATH=['Pine forest','The Heights','Cedar Pass','Copper Gorge','Heron Summit','Fernwood']
const nightjar=(b,n)=>HEATH.includes(b.zone)&&ok(b)&&n%17===2

// DAMP GROUND AND A ROAD THROUGH IT, for the toad. A toad crossing happens where a wood or a wet
// coast has a road cut through it; the road is found by asking, below.
const DAMP=['Pine forest','Fernwood','Cathedral Woods','Glasswater Falls','Amber Falls',
 'Lupine Valley','Breakwater','Moss Landing','Pacific Steps','Heron Summit']
const toad=(b,n)=>DAMP.includes(b.zone)&&ok(b)&&n%17===4

// THE DRY COUNTRY. DESERTS is the whole desert family (city/world.js). The armadillo is a
// southern-scrub animal and gets the desert; the burrowing owl gets the desert AND the short grass,
// because a burrowing owl's actual favourite place in the world is an airfield and the Airport is 75
// chunks of exactly that; the scorpion gets the desert AND the dry rock of the coast and the gorges,
// because what a scorpion wants is a flat stone to be under and those are everywhere it is dry.
const dusty=b=>(DESERTS.includes(b.zone)||b.zone==='Dry lake')&&ok(b)
const armadillo=(b,n)=>dusty(b)&&n%17===12
// MILS is named here so the military grounds are not excluded for this one animal: a burrowing owl
// colony on a disused range is right, and `ok()` would have thrown it away. 'Rail line' is left out -
// that is the biome's river channel with a freight train down it, not a range.
const burrowingOwl=(b,n)=>(dusty(b)||b.zone==='Airport'||b.zone==='The Heights'
 ||(MILS.includes(b.zone)&&b.zone!=='Rail line'))&&!b.hw&&!b.hw2&&!b.trail&&n%17===0
const STONY=['The Heights','Breakwater','Copper Gorge','Ash plains','Obsidian field']
const scorpion=(b,n)=>(dusty(b)||(STONY.includes(b.zone)&&ok(b)))&&n%17===1

// SALT WATER AND SAND, for the ghost crabs. b.lake is NOT excluded - the beach is the point.
// 'The Sound' and 'Bluewater Bay' are the open coast; 'Breakwater' is the run along the west beach.
// Every one of these still has to produce SAND when asked, below, and most of Breakwater does not:
// 37 of its 204 chunks have any in them at all, which is why the measured count is below the count
// the predicate accepts. A predicate accepting a chunk is not an animal in it.
const SHORE=['Bluewater Bay','Breakwater','The Sound','Moss Landing','Pelican Bluffs','Pacific Steps']
const ghostCrabs=(b,n)=>SHORE.includes(b.zone)&&okWet(b)&&n%17===9
// The sand martins want a CUT BANK, which is the coast, the lake shores and the three canalised
// rivers of this world - anywhere water has taken a bite out of soft ground. Same sand test.
const BANKS=[...SHORE,'Lake','Dry lake','River','Grand canal']
const sandMartins=(b,n)=>BANKS.includes(b.zone)&&okWet(b)&&n%17===10

// ---------------------------------------------------------------- asking the world for its ground
//
// fauna-insects.js softAt(), generalised to take the surfaces the caller wants, because the twelve
// animals here want six different kinds of ground and a shared 'anything soft' would put a ghost
// crab on a lawn. Fourteen candidates off the chunk hash; the first that is standing on the right
// stuff is where the animal goes; the answer, `false` included, is cached on the chunk so this runs
// once per stream rather than once a frame.
//
// An ALLOWLIST and not a denylist, for the reason that file gives: there are five natural surfaces
// and twenty made ones, the made list grows every time somebody adds a landmark, and a denylist that
// falls behind puts a hedgehog on a racetrack.
function spotAt(g,b,n,tag,kinds){
 const key='night_'+tag
 if(b[key]!==undefined)return b[key]
 b[key]=false
 // no world to ask (a stub harness): the middle of the chunk, so a check is never silently empty
 if(!g.world||!g.world.surface){b[key]={a:b.x+24,v:b.y+24};return b[key]}
 for(let k=0;k<36;k++){
  const a=b.x+6+((n*11+k*29)%36), v=b.y+6+((n*17+k*41)%36)
  if(!kinds.includes(g.world.surface(a,v)))continue
  b[key]={a,v}
  return b[key]
 }
 return b[key]
}

// WHERE THE ROAD ENDS, for the toad and for nothing else.
//
// The same march fauna-water.js's heronAt and fauna-insects.js's marginAt use, pointed the other
// way: find a point that IS road, then step outward until it stops being road. That gives the
// carriageway, the verge, and the direction between them - and it does it without knowing anything
// about where a kerb is, which matters because the lattice bends the streets and a chunk's local
// coordinates are not its world ones (city/fauna-city.js records a kerb shifted five metres inward
// on chunk 15,-13 of seed 413, which made a correctly placed flock read as a flock in the road).
const PROBE=[[1,0],[-1,0],[0,1],[0,-1]]
function crossingAt(g,b,n){
 if(b.nightCross!==undefined)return b.nightCross
 b.nightCross=false
 if(!g.world||!g.world.surface)return false
 for(let k=0;k<32;k++){
  const a=b.x+5+((n*7+k*37)%38), v=b.y+5+((n*13+k*23)%38)
  if(g.world.surface(a,v)!=='road')continue
  for(const [dx,dy] of PROBE){
   for(let m=1;m<=16;m++){
    const sf=g.world.surface(a+dx*m*.7,v+dy*m*.7)
    if(sf==='road'||sf==='bridge')continue
    // not onto water: a toad walking off a bridge parapet is a toad in the sea
    if(sf==='water')break
    // the verge is one step past the last road; dx,dy points AT the verge, which is the way the
    // toads are walking and the way the ones already across are facing
    b.nightCross={a,v,ex:a+dx*m*.7,ey:v+dy*m*.7,dx,dy,span:m*.7}
    return b.nightCross
   }
  }
 }
 return b.nightCross
}

// ---------------------------------------------------------------- the colours
//
// THE PROBLEM THIS FILE HAS INSTEAD OF THE ARCTIC'S WHITE-ON-WHITE: BROWN ON BROWN, IN THE DARK.
// Ten of these twelve are some shade of earth and so is the ground they are on, and after dark the
// renderer takes most of the value out of everything. city/fauna-small.js reaches the same place and
// its answer is the one followed here - the CONTRAST INSIDE THE ANIMAL has to be higher than the
// contrast between the animal and the ground. So every one of these carries one hard pale mark and
// one near-black: the skunk's stripe, the porcupine's quill tips, the owl's yellow eye-mask and its
// white throat, the rat's bare tail, the mole's pink snout, the crab's black burrow against its own
// pale shell, the nightjar's wing flashes, the black holes in a pale sand bank. Those are the field
// marks in a real bird book for exactly this reason.
const EARTH=0x5c4834, EARTH_D=0x40321f, EARTH_F=0x76603f   // soil: packed, shadowed, freshly thrown
const MOLE=0x35303a, MOLE_P=0xd9a39c, MOLE_H=0xe6d9c6      // the pink snout and the shovel paws
const RAT=0x4b423a, RAT_D=0x312b26, RAT_T=0xad978d, SACK=0x2d3238, SPILL=0xb8ae9c
const NJ=0x6b5c45, NJ_D=0x463c2f, NJ_P=0xa29372, NJ_F=0xf4f1e6, SNAG=0x6c5d49, SNAG_D=0x4e4232
const SKU=0x1b181a, SKU_W=0xf2eee2, SKU_N=0x8d8378
const PORC=0x3b3128, PORC_L=0x5d4e3d, QUILL=0xeae2ce, QUILL_D=0x241e17
const ARM=0x938878, ARM_D=0x6b6255, ARM_P=0xb8ad9c, ARM_E=0xc4a89a
const BOW=0x8b7554, BOW_D=0x5e4f39, BOW_P=0xeae3d1, BOW_L=0xc9b899, BOW_EYE=0xefc636
const TOA=0x6f6248, TOA_D=0x4a4132, TOA_P=0x9b8c60, TOA_E=0xcda63e, KERB=0x8e8b83
const TAW=0x6d5944, TAW_D=0x4a3c2d, TAW_P=0xc3b293, TAW_M=0x201b15, TAW_T=0xf1eadb
const CRAB=0xded5bf, CRAB_D=0xb0a58a, CRAB_E=0x272320, HOLE=0x332e26, PELLET=0xe8dec8
const BANK=0xcbbb9b, BANK_D=0x9d8f73, MART=0x3e4148, MART_W=0xe8e4d8
const SCO=0xc9a86f, SCO_D=0x96783e, SCO_S=0x2a2118, SLAB=0x92897c, SLAB_D=0x5b5349

// ---------------------------------------------------------------- how a car is felt
//
// HOW LONG AGO A CAR FIRST CAME INSIDE RANGE, in seconds, or -1 if none has. This is the whole of
// trap four and it is why it is a function of its own rather than three lines inlined twice.
//
// A REACTION THAT IS A FUNCTION OF DISTANCE ALONE CAN NEVER BE CAUGHT. The crows' alarm ramp
// saturated at 40 m: the mob was 3.1 m up whenever a car was anywhere within forty metres, so
// raising the height gate from 1.5 m to 2.6 m changed nothing at all, and the only branch that
// called knocked() was the one that ran when the nearest car was 63 m away - they were knockable
// only when nothing could reach them. "The animal is low" and "no car is near" must not be the same
// statement.
//
// So what is recorded is a MOMENT, kept on g.life under the chunk's own key, and everything the
// animal does afterwards is read off g.t minus that moment. For the first stretch of the reaction
// the animal is still exactly where it was, which is what makes it catchable; the car that triggered
// it is still arriving. Lifted in shape from fauna-city.js `startled`, which is the pigeons' version.
//
// The trigger re-arms once the reaction has played out AND the car has gone, so a car that parks on
// top of a rat run does not hold the rats in a permanent crouch - they settle, and the next car
// starts them again.
function sinceCar(s,g,key,x,y,range,span){
 if(!g.life)return -1
 const near=(s.threats||[]).some(v=>{
  const dx=x-v.a.x,dy=y-v.a.y
  return Math.abs(dx)<=range&&Math.abs(dy)<=range&&dx*dx+dy*dy<=range*range
 })
 const at=g.life[key]
 if(at===undefined||at===null){
  if(!near)return -1
  g.life[key]=g.t
  return 0
 }
 const age=g.t-at
 // played out and nothing there any more: forget it, so the next car is a new event
 if(age>span+1.4&&!near){g.life[key]=null;return -1}
 if(age<0){g.life[key]=g.t;return 0}          // the clock went backwards (a chunk restreamed)
 return age
}

// A LITTLE FRAME, so an animal can face along a direction without a yaw.
//
// `knocked()` returns a put of SEVEN arguments and throws the eighth away, so nothing drawn through
// it can be rotated - which is the right trade (a toppled animal is rotated by the knock-down
// instead) and means a line of rats has to be built out of axis-aligned boxes. This is
// fauna-small.js `frame()`: it swaps the across/along measurements by which axis the animal is
// pointing down, so one body is written once and reads correctly either way round.
// WHAT AN ANIMAL STANDS ON, WHICH IS NOT THE GROUND UNDER ITS MIDDLE.
//
// Every animal here is one rigid set of boxes hung off a single base height, and that base used to be
// `G(seed, a, v)` at the animal's centre. On a slope that buries whatever end of it is uphill: the
// buried probe at the bottom of this file found an armadillo's tail 0.27 m under the sand, a
// porcupine's rump quill 0.39 m under a wood floor and a scorpion's tail under the dirt, all with
// every check in the repository green - which is trap five exactly, one height for a group being one
// height too few. Six of the eight fauna checks hand the painters a FLAT PLANE, so not one of them
// could ever have seen it.
//
// The fix is the standard one and it keeps the animal rigid: stand it on the HIGHEST ground under its
// own footprint. At worst the downhill end floats a few centimetres, which nothing can see; buried is
// the failure that costs you the box.
// AND IT IS CLAMPED, WHICH IS THE OTHER HALF AND WAS FOUND THE SAME WAY. Taking the plain maximum
// launched animals off cliff edges: measured, a skunk standing beside a city retaining wall came out
// with a box 4.48 m above the ground under it and a sand bank's lip 15.54 m up, because within 60 cm
// of a vertical face the "highest ground under the footprint" is the top of the face. So the lift is
// capped at 0.2 m above the ground under the animal's own middle. 0.45 was tried first and is too
// much: it is a fifth of a metre of free height on every box, which made this file's animals measure
// half a metre taller than city/fauna-small.js draws a badger - and a badger and a porcupine are the
// same size of animal. 0.2 still clears every burial the probe found and keeps the two files to one
// scale.
const FOOT=[[1,0],[.71,.71],[0,1],[-.71,.71],[-1,0],[-.71,-.71],[0,-1],[.71,-.71]]
const LIFT=.2
function stand(g,G,a,v,r){
 const mid=G(g.seed,a,v)
 let h=mid
 for(const [dx,dy] of FOOT){const q=G(g.seed,a+dx*r,v+dy*r);if(q>h)h=q}
 return h>mid+LIFT?mid+LIFT:h
}

const frame=(put,ox,oy,oz,fx,fy)=>{
 const sx=-fy, sy=fx, yy=Math.abs(fy)>=Math.abs(fx)
 return (du,dv,dz,ac,al,h,c)=>put(ox+fx*dv+sx*du,oy+fy*dv+sy*du,oz+dz,yy?ac:al,yy?al:ac,h,c)
}

// CLAIMS: mole rats nightjar skunk porcupine armadillo burrowingOwl toad tawnyOwl ghostCrabs sandMartins scorpion
//
// No `// UNREACHABLE:` lines and no `// FLEES:` lines, and both of those are deliberate - see the
// header. Every animal here is on or near the ground, every box of every one of them goes through
// knocked(), and the two that react to a car (the rats' bolt, the armadillo's jump) stay inside
// reach for the whole of the reaction.
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true - tools/faunasplit.mjs counts per claim, and
// a boolean cannot tell it whether a claim ever actually put a box anywhere. It also returns FALSE
// when it accepted the chunk and then found nowhere in it to stand, because a claim that returns its
// name having drawn nothing is a claim faunasplit cannot tell from a live one.
export function nightFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 // THE ORDER IS THE SCARCITY ORDER. These twelve are on disjoint residues of 17 so no two of them
 // can ever accept the same chunk, which means the order below cannot cost anybody anything - but it
 // is written scarcest-first anyway, so that if somebody later widens a zone list the file degrades
 // the way fauna-small.js's does rather than silently losing its rarest animal.
 const hour=g.hour??((g.night||0)>=.5?23:13)
 const night=dark(hour)
 // one helper, because all twelve want the same thing: this PART's own put, keyed to this part's own
 // drawn position, with the real ground under that part as the pivot.
 const at=(key,a,v)=>knocked(s,g,b.id+'/'+key,a,v,G(g.seed,a,v))||plain

 if(armadillo(b,n))     return doArmadillo(s,g,b,n,G,t,at,night)
 if(burrowingOwl(b,n))  return doBurrowingOwl(g,b,n,G,t,at,night)
 if(porcupine(b,n))     return doPorcupine(g,b,n,G,t,at,night)
 if(nightjar(b,n))      return doNightjar(g,b,n,G,t,at,night)
 if(ghostCrabs(b,n))    return doGhostCrabs(g,b,n,G,t,at,night)
 if(tawnyOwl(b,n))      return doTawnyOwl(g,b,n,G,t,at,night)
 if(scorpion(b,n))      return doScorpion(g,b,n,G,t,at,night)
 if(sandMartins(b,n))   return doSandMartins(g,b,n,G,t,at,night)
 if(toad(b,n))          return doToad(g,b,n,G,t,at,night)
 if(mole(b,n))          return doMole(g,b,n,G,t,at,night)
 if(skunk(b,n))         return doSkunk(s,g,b,n,G,t,at,night)
 if(rats(b,n))          return doRats(s,g,b,n,G,t,at,night)
 return false
}

// ---------------------------------------------------------------- 1. the mole
//
// WHAT THE PLAYER SEES: a line of seven fresh brown heaps across a mown green field, going somewhere
// - and every few seconds the turf at the working end of the line HEAVES, a crumb of soil rolls off
// it, and a pink snout and two flat white paws break the surface for a moment and go back down.
//
// THE HARD PROBLEM: THE ANIMAL IS UNDERGROUND AND HAS TO BE AN ANIMAL ANYWAY. A mole spends its
// whole life out of sight, so what the game can show is the HILLS - and a hill is scenery, not
// wildlife. The answer is that the hills are a LINE and the line has a working end: seven heaps in a
// row says a tunnel, and a tunnel says something is at the end of it digging. The heave is what
// makes the difference between a field with lumps in it and a field with a mole in it, and the pink
// snout is the only warm colour anywhere in the picture.
//
// NIGHT-DIFFERENT, and honestly so. A mole does not keep our hours - it works four hours and sleeps
// four, round the clock - so the hills are there at every hour and the animal surfaces at every
// hour. What the dark buys is FREQUENCY: earthworms come to the surface at night and the mole follows
// them, so the heave comes about twice as often after dark. By day you will drive past a field of
// molehills; at night you are twice as likely to see one move.
//
// THE HILLS GO THROUGH put() TOO, and of everything in this file this is the one that most obviously
// should: a molehill is a pile of loose soil a car scatters. Of all the mistakes available here,
// drawing it straight to s.box and having it sit there as a car goes over would be the worst.
function doMole(g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'turf',['grass'])
 if(!sp)return false
 // the line of hills, laid along a direction off the chunk hash - a tunnel runs somewhere, it does
 // not wander, so this is a straight line with a slight wobble rather than a scatter
 const ang=(n%29)/29*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 const HILLS=7
 // WHICH HILL IS THE WORKING END, and how far through the heave it is. A 9.2 s round by day and a
 // 4.6 s round after dark, which is the frequency doubling; the mole is up for the first 2.1 s of it.
 const round=night>.5?4.6:9.2
 const cyc=md(t*(1/round)+(n%13)/13,1)*round
 const up=cyc<2.1?Math.sin(cyc/2.1*Math.PI):0        // 0 to 1 to 0: it comes up and goes back down
 for(let i=0;i<HILLS;i++){
  // 2.4 m apart along the tunnel, with a 0.5 m wobble across it, which is what a real run looks like
  const d=i*2.4, off=((i*7)%5-2)*.25
  const a=sp.a+fx*d-fy*off, v=sp.v+fy*d+fx*off
  const h=G(g.seed,a,v)
  const put=at('hill'+i,a,v)
  // the heap. 0.62 m across and 0.26 high - a real molehill is about that, and it is one of the few
  // things in this file that is drawn at life size because life size already reads.
  // The working hill is SWOLLEN while the mole is under it, which is the tell you catch at speed.
  const swell=i===HILLS-1?up*.1:0
  put(a,v,h+.13+swell,.62+swell,.56+swell,.26+swell*2,EARTH)
  // the fresh crown: the soil thrown up last, lighter because it has not weathered
  put(a,v,h+.27+swell*2,.34,.3,.16,i===HILLS-1?EARTH_F:EARTH_D)
 }
 // THE MOLE ITSELF, at the end of the line. Four boxes and all four of them are drawn at every
 // moment: when it is under, they are BELOW the turf (negative against the ground), not deleted.
 // That is the rule of this file - change where a part is, never whether it exists - and it is also
 // what the knock-down check pairs by index.
 const wa=sp.a+fx*((HILLS-1)*2.4), wv=sp.v+fy*((HILLS-1)*2.4)
 const wh=G(g.seed,wa,wv)
 const f=frame(at('mole',wa,wv),wa,wv,stand(g,G,wa,wv,.5),fx,fy)
 const lift=up*.34-.18                                // 0.18 m under the turf to 0.16 m above it
 f(0,.3,.3+lift,.26,.3,.2,MOLE)                       // the head, which is all of it you ever see
 f(0,.46,.26+lift,.16,.22,.16,MOLE_P)                 // THE PINK SNOUT - the one warm colour here
 for(const sd of [-1,1])f(sd*.19,.24,.2+lift,.2,.24,.12,MOLE_H)   // the two flat shovel paws
 return 'mole'
}

// ---------------------------------------------------------------- 2. the rats
//
// WHAT THE PLAYER SEES: after dark, six dark bodies running nose to tail along the foot of a wall,
// hugging the line of it, each one a low smooth streak with a BARE PALE TAIL AS LONG AS ITSELF
// trailing behind. By day there is one rat sitting up at the torn sack they come to, and five dark
// lumps under it. Drive at them and the run does not scatter - it compresses into the kerb and keeps
// going, which is what rats do and is nothing like the pigeons going up off the same pavement.
//
// THE HARD PROBLEM: A RAT AND A HEDGEHOG AND A SQUIRREL ARE ALL ONE BROWN LUMP AT FORTY METRES. The
// answer is the TAIL and the LINE. Nothing else in this game has a tail as long as its body, and
// nothing else in this game moves nose-to-tail in single file along a straight edge. One rat is
// unreadable; six in a line with the tails behind them is unmistakable, and that is why there are six.
//
// NIGHT-DIFFERENT. The sack and all six animals are drawn at every hour - what changes is whether
// they are strung out along the kerb or piled at the sack. Rats are perfectly happy by day in a city
// and the ones you see by day are the bold ones, which is the single rat sitting up.
//
// THE BOLT IS CLOCK-DRIVEN, for the reason in the header. From the moment a car first comes inside
// 22 m the run has 0.75 s of crouch-and-compress, and it never moves more than 1.2 m or goes any
// higher, so a car over the run still takes a rat - proved by brute force, see the bottom of the file.
function doRats(s,g,b,n,G,t,at,night){
 // a pavement, a yard or a quay: stone and gravel are the city's made ground, and grass is its verge
 const sp=spotAt(g,b,n,'paved',['stone','gravel','grass'])
 if(!sp)return false
 const ang=(n%31)/31*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 const RUN=6
 // THE SACK, which is the thing the run goes to and from, and is there at every hour of the day.
 const sa=sp.a, sv=sp.v, sh=G(g.seed,sa,sv)
 const sk=frame(at('sack',sa,sv),sa,sv,stand(g,G,sa,sv,.5),fx,fy)
 sk(0,0,.21,.52,.66,.42,SACK)                         // the bag itself, slumped
 sk(.1,-.4,.09,.42,.34,.18,SPILL)                     // what has come out of the bottom of it
 // how hard a car is on them NOW. Asked once for the run and not once per rat: the run is one thing.
 const age=sinceCar(s,g,'rat'+b.id,sa,sv,22,.75)
 const bolt=age<0?0:ease(age/.75)                     // 0 to 1 over three quarters of a second
 for(let i=0;i<RUN;i++){
  // BY NIGHT: strung out along the wall, flowing. BY DAY: piled at the sack, which is the same six
  // animals at a tenth of the spacing. `out` is which of the two, and it slides between them.
  const out=night
  // 1.3 m clear of the sack at the near end: a beat that passes through it drew a rat INSIDE the
  // bag, which is a box you have paid for and can never see (found with the buried probe, below).
  const march=1.3+md(t*1.5+i*1.15+(n%17)*.37,7.4)      // where this rat is along its beat
  // by day they are PILED AT the sack, not inside it: 0.34 m apart starting 1.5 m clear of the bag
  const along=march*out+(1.5+i*.72)*(1-out)
  // by day they fan round the sack in three lanes rather than queue nose to tail, which put three
  // tails inside three bodies - a heap is right, a heap of boxes nobody can see is not
  const side=(((i*5)%3)-1)*.26*out+(((i*7)%3)-1)*.34*(1-out)
  // the bolt: into the kerb and shortened, never away from it and never upward
  const a=sa+fx*along-fy*(side-bolt*.5)
  const v=sv+fy*along+fx*(side-bolt*.5)
  const h=G(g.seed,a,v)
  // THE TAIL IS AS LONG AS THE RAT AND REACHES OUTSIDE THE GROUND THE RAT STOOD ON.
  // stand() takes the HIGHEST ground in a 0.6 m footprint, which keeps the feet out of a rise; but
  // the tail runs 0.44 m behind the body and 0.44 m long, so its far end is two thirds of a metre
  // back - outside what was sampled - and on falling ground it hung 0.51 m in the air. tools/hangs.mjs
  // named it with the box and the coordinate. Widening the footprint is the WRONG fix here, because
  // a wider search for the highest point lifts the whole animal further.
  // The tail follows the ground under the tail, and only ever downwards: sinking is invisible,
  // floating is the fault.
  const oz=stand(g,G,a,v,.6)
  const tailDrop=Math.min(0,G(g.seed,a+fx*-.66,v+fy*-.66)-oz)
  const f=frame(at('rat'+i,a,v),a,v,oz,fx,fy)
  // the gait: a rat does not bound, it pours - a low continuous run with the shoulders working
  const step=Math.sin(t*9+i*1.9)*.03*out
  const sit=i===0&&out<.5?1:0                         // the bold one, up on its haunches by day
  const crouch=bolt*.04
  f(0,0,.17+step+sit*.08-crouch,.2,.46,.17,RAT)                 // THE BODY: long, low, smooth
  f(0,.36,.22+step*.5+sit*.14-crouch,.2,.22,.2,RAT_D)           // the head, pushed forward
  f(0,-.44,.12+sit*.04-crouch+tailDrop,.1,.44,.1,RAT_T)         // THE TAIL - as long as the body
 }
 return 'rats'
}

// ---------------------------------------------------------------- 3. the nightjar
//
// WHAT THE PLAYER SEES BY DAY: nothing, and that is the animal. A dead-looking flake of grey bark
// lying lengthwise along a fallen log beside a forest track, which does not move while you watch it,
// because a nightjar on its day roost sits ALONG a branch rather than across it and trusts you not to
// see it. AFTER DARK the same bark is UP on the end of the log with its bill open, churring - the
// long dry mechanical rattle that is the sound of a summer heath - and every twenty seconds it goes
// off the log in a short soft glide over the track with its wings held up in a V and TWO WHITE
// FLASHES showing near the tips.
//
// THE HARD PROBLEM: AN ANIMAL WHOSE ENTIRE DEFENCE IS BEING INVISIBLE. Every other animal in this
// family is drawn to be read at speed. This one cannot be, by day, without lying about it - so it is
// not: by day it is a 0.78 m brown box lying on a 1.9 m brown log, and the only reason you will ever
// pick it out is that it is the wrong shade of brown and it is lying the wrong way. That is exactly
// what finding one is like. The white wing flashes exist ONLY at night, which is also true: they are
// under the closed wing by day, so the same two boxes sit at the wing tips in the wing's own brown
// and come out white when the wings open.
//
// NIGHT-DIFFERENT, and the most different of the twelve. Same boxes at every hour; by day they are a
// log with a mark on it and after dark they are a bird.
function doNightjar(g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'track',['grass','dirt','gravel','sand'])
 if(!sp)return false
 const ang=(n%23)/23*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 const la=sp.a, lv=sp.v, lh=G(g.seed,la,lv)
 // THE LOG. There at every hour, it is what the bird roosts along, and it is drawn through put()
 // like everything else - a fallen log a car hits does move.
 const lg=frame(at('log',la,lv),la,lv,stand(g,G,la,lv,1),fx,fy)
 lg(0,0,.15,.3,1.9,.3,SNAG)
 lg(.04,.5,.26,.2,.7,.14,SNAG_D)                      // the split along the top of it
 // THE SALLY: off the log for about 5 s in every 21 once it is dark, so there is a churring bird on
 // the log to see as well as a bird in the air. Phase-offset per chunk so two neighbouring birds are
 // not synchronised, which is the one thing that reads as machinery rather than wildlife.
 const cyc=md(t*(1/21)+(n%19)/19,1)*21
 const fly=night*(cyc<5?Math.sin(cyc/5*Math.PI):0)
 // where it is: along the log by day, up on the end of it churring at dusk, out over the track in the
 // sally. All three are the same boxes at different offsets - nothing appears and nothing goes away.
 const perch=night*(1-fly)
 const dv=.62*perch+fly*(2.2+Math.sin(t*1.1+n%7)*1.9) // forward along the log, then out over the track
 const du=fly*Math.cos(t*.9+n%5)*2.1
 // ON TOP OF THE LOG, NOT IN IT. The roosting height used to be zero, so by day the whole bird was
 // drawn inside the 0.3 m log it is supposed to be lying along - eleven boxes nobody could ever
 // see, found by the buried probe at the bottom of this file and by nothing else.
 const dz=.33+.1*perch+fly*(1.2+Math.sin(t*2.3+n%11)*.3)
 const a=la+fx*dv-fy*du, v=lv+fy*dv+fx*du
 const bh=G(g.seed,a,v)
 const f=frame(at('njar',a,v),a,v,stand(g,G,a,v,.6),fx,fy)
 // the body: LONG and FLAT, which is the whole silhouette of a roosting nightjar and nothing like
 // any other bird here. It tilts up as it starts to churr and levels out again in the air.
 const tilt=perch*.12
 f(0,0,.21+dz,.26,.78,.15+tilt,NJ)
 f(0,.06,.3+dz+tilt,.2,.52,.1,NJ_D)                   // the mottled grey back - the bark pattern
 f(0,.44,.24+dz+tilt*1.6,.22,.24,.14,NJ_P)            // the big flat head, no neck under it
 f(0,.56,.23+dz+tilt*1.6,.2,.2,.2,NJ_D)               // the enormous gape, which is where the churr is
 f(0,-.56,.2+dz,.2,.42,.2,NJ_P)                       // the long tail
 // THE WINGS. Folded flat along the body (and so inside the body's own outline, which is what a
 // closed wing is), swung out and up into a V in the sally. Same two boxes either way.
 for(const sd of [-1,1]){
  const spread=fly*.42
  // OUTBOARD OF THE BODY, not inside it. A wing tucked at 0.1 against a 0.26 body is a wing inside
  // the bird; 0.17 lays it along the flank where you can see it is a folded wing.
  f(sd*(.17+spread),.04,.23+dz+fly*.26,.2+fly*.2,.56,.2,NJ)
  // the white flash: at the wing tip, and in the wing's own brown while the wing is shut
  f(sd*(.2+spread*1.7),-.04,.26+dz+fly*.36,.2,.22,.2,fly>.25?NJ_F:NJ)
 }
 return 'nightjar'
}

// ---------------------------------------------------------------- 4. the skunk
//
// WHAT THE PLAYER SEES: the only black-and-white animal on the ground in this game. A low black body
// with ONE BROAD WHITE STRIPE down the length of its back and a white plume of a tail held up behind
// it, nose down in the grass at the edge of a street, working along a line of little conical pits it
// has dug for grubs. By day it is asleep in a ball against the same pits. And when a car comes at it
// IT DOES NOT RUN: it stamps its front feet, turns its back on you and puts the tail straight up.
//
// THE HARD PROBLEM: BROWN ON BROWN, SOLVED BY NOT BEING BROWN. This is the one animal in the file
// with no camouflage problem at all, and it is in the file partly for that - eleven earth-coloured
// animals is a file you stop looking at. 0x1b181a against 0xf2eee2 is the highest contrast anywhere
// in this family, and it is also, honestly, what a skunk looks like.
//
// NIGHT-ONLY ANIMAL WITH DAYTIME WORKS: strictly nocturnal, so by day it is curled asleep - which is
// still a black-and-white lump you can see from a long way off, and is where it really would be.
//
// IT IS THE ONE THING HERE THAT ANSWERS A CAR BY NOT LEAVING, which is why there is no FLEES line for
// it. The tail going up is a threat, not an escape, and it is the last thing a lot of them ever do.
function doSkunk(s,g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'verge',['grass'])
 if(!sp)return false
 const ang=(n%19)/19*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 // THE DIGGINGS. Three little cones of thrown soil, there at every hour - this animal's works, the
 // same way the mole has hills and the crabs have fans, and the reason there is something to find in
 // the middle of the afternoon.
 for(let i=0;i<3;i++){
  const d=i*1.3+.6
  const a=sp.a+fx*d-fy*((i%2)*.7-.35), v=sp.v+fy*d+fx*((i%2)*.7-.35)
  const h=G(g.seed,a,v)
  at('pit'+i,a,v)(a,v,h+.07,.36,.34,.14,SKU_N)
 }
 const al=sinceCar(s,g,'sku'+b.id,sp.a,sp.v,24,1.1)
 const threat=al<0?0:ease(al/1.1)                     // the stamp and the tail, over 1.1 s
 // where it is: asleep at the pits by day, walking the line of them after dark
 const walk=night*md(t*.42+(n%11)/11,1)
 const d=walk*3.4
 const a=sp.a+fx*d, v=sp.v+fy*d
 const h=G(g.seed,a,v)
 const f=frame(at('skunk',a,v),a,v,stand(g,G,a,v,.6),fx,fy)
 const curl=1-night                                   // 1 asleep in a ball, 0 walking
 const step=Math.sin(t*5.4+n%7)*.025*night
 // the body. Shorter and rounder asleep, longer and lower walking - the same box either way.
 f(0,0,.19+step,.3,.56-curl*.18,.26+curl*.06,SKU)
 // THE STRIPE, which is the animal: two boxes end to end down the spine so it reads as a line and
 // not a patch, in white, on top, where a low camera sees it.
 f(0,.14,.33+step,.2,.3,.2,SKU_W)
 f(0,-.14,.33+step,.2,.26,.2,SKU_W)
 // the head, tucked right under in the ball and out in front when walking; the white cap over it
 f(0,.3-curl*.26,.16+curl*.08+step,.24,.24,.2,SKU)
 f(0,.34-curl*.26,.26+curl*.08+step,.2,.2,.2,SKU_W)
 f(0,.44-curl*.3,.12+curl*.08,.2,.2,.2,SKU)           // the long digging snout
 // THE TAIL. Down and curled round it asleep, out behind it walking, and STRAIGHT UP when a car
 // comes - which is the pose, and it is three boxes so the plume has some body to it.
 const up=threat*(1-curl)
 for(let k=0;k<3;k++){
  const o=.3+k*.22
  f(0,-o*(1-up*.86),.18+k*.07+up*(.2+k*.3),.22+k*.04,.26,.2+k*.05,k?SKU_W:SKU)
 }
 return 'skunk'
}

// ---------------------------------------------------------------- 5. the porcupine
//
// WHAT THE PLAYER SEES: by day, a dark quilled RUMP filling the mouth of a hollow log on a wood
// floor - which is backwards, and is exactly how you find one, because a porcupine dens tail-first
// and what is pointing at the world is the business end. After dark the whole animal is out at the
// foot of a trunk with its back to you, a slow waddling pincushion with a band of WHITE-TIPPED QUILLS
// raised along it, gnawing bark.
//
// THE HARD PROBLEM: A PINCUSHION IS NOT A SILHOUETTE, IT IS A TEXTURE, and texture is the one thing
// a cube renderer cannot do. So the quills are not drawn as quills - they are drawn as a RAISED BAND
// of nine pale-tipped blocks standing proud of a dark body, which at thirty metres is a dark animal
// with a white comb on it, and nothing else in this world has one. The white tips are the field mark
// and they are doing all the work; a correctly coloured brown porcupine on a brown wood floor would
// be a stone.
//
// NIGHT-DIFFERENT. The log and every box are there at every hour; by day the animal is reversed into
// the log and only the quill band shows, and at night it is out on the floor.
//
// IT STAYS AT GROUND LEVEL, and that is a decision worth recording. The first version had it four
// metres up in the fork of a tree by day, which is where porcupines genuinely spend a lot of their
// time - and it would have made the daytime animal unreachable by a car while the night-time one was
// not. tools/faunanan.mjs only ever looks at hour 13, so a `// UNREACHABLE:` line for it would have
// been accepted on the strength of a day form while the night form was being knocked over, which is
// a declaration that is true to the check and false about the game. A hollow log at ground level is
// just as real a den, so it is the one that got built.
function doPorcupine(g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'floor',['grass','dirt','mud'])
 if(!sp)return false
 const ang=(n%37)/37*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 const la=sp.a, lv=sp.v, lh=G(g.seed,la,lv)
 const lg=frame(at('den',la,lv),la,lv,stand(g,G,la,lv,.9),fx,fy)
 lg(0,0,.21,.5,1.6,.42,PORC_L)                        // the hollow log it dens in
 lg(0,.76,.21,.34,.22,.34,PORC)                       // the dark mouth of it, at the near end
 // out of the log after dark, 2.2 m to the foot of a trunk; reversed into it by day
 const outAt=night*ease(md(t*.3+(n%13)/13,1)*1.6)
 const dv=.7+outAt*2.2
 const a=la+fx*dv, v=lv+fy*dv
 const h=G(g.seed,a,v)
 const f=frame(at('porc',a,v),a,v,stand(g,G,a,v,.7),fx,fy)
 const sway=Math.sin(t*2.6+n%5)*.04*night             // the slow waddle; nothing hurries a porcupine
 // DRAWN AT LIFE SIZE, which the first version was not. A porcupine's back is 35 to 40 cm off the
 // ground; this was a 55 cm animal, half as tall again as the thing it is a picture of, and the
 // size showed up as a measurement rather than by eye - see the note under the quill band.
 f(0,0,.2,.4,.72,.3,PORC)                             // the body: a big round barrel
 f(0,.44,.15,.26,.26,.22,PORC_L)                      // the small blunt head on the front of it
 f(0,.56,.11,.2,.2,.2,PORC)                           // the nose, down in the bark
 // THE QUILL BAND. Nine blocks along the spine, alternating dark and white-tipped, raised a little
 // more towards the rump - which is where the long ones are. This is the animal.
 for(let k=0;k<9;k++){
  const o=.3-k*.085
  f(((k%3)-1)*.1,o,.35+(k>5?.05:0)+sway,.2,.2,.2,k%2?QUILL:QUILL_D)
 }
 // clear of the barrel in front of it and of the quill band over it: a tail tucked inside either
 f(0,-.64,.26+sway,.26,.36,.28,QUILL)                 // the thick quilled tail, held out behind
 // TWO MORE QUILLS RATHER THAN TWO LEGS. The first version drew a pair of back legs at the body's
 // own width, and the buried probe found both of them sealed inside the barrel above - a real
 // porcupine's legs ARE hidden under it, which is why they were invisible rather than wrong. The
 // boxes are spent on the rump quills instead, where they can be seen.
 for(const sd of [-1,1])f(sd*.17,-.3,.35+sway,.2,.2,.22,QUILL)
 return 'porcupine'
}

// ---------------------------------------------------------------- 6. the armadillo
//
// WHAT THE PLAYER SEES: a grey armoured dome with a stiff tapering tail, nose buried in the dirt,
// trundling in a dead straight line across the desert and completely deaf to the world - and then,
// when you are nearly on it, IT GOES A METRE STRAIGHT UP, all four feet off the ground, and comes
// straight back down on the same spot and carries on. There is a dark half-moon of a burrow mouth
// with a fan of spoil in front of it a few metres back, which is there at every hour.
//
// THE HARD PROBLEM: AN ARMOURED ANIMAL IS A GREY LUMP, and this world is full of grey lumps - it has
// boulders, erratics, shale steps and basalt. What makes this one an animal is the BANDS: five plates
// stepped across the back, each a little narrower than the last, which is a regular repeat no rock in
// this game has. The second thing is the jump, and the jump is worth more than the bands.
//
// NIGHT-ONLY ANIMAL WITH A DAYTIME BURROW: out at night, and by day its back end is filling the
// mouth of the burrow, which is where it sleeps for sixteen hours.
//
// THE JUMP IS A CLOCK, NOT A DISTANCE, and it is not a flee. See the header: a reaction built as a
// function of how far away the nearest car is can never be caught, because "the animal is out of the
// way" and "no car is near" become the same statement. This one starts from the moment a car first
// came inside 22 m and runs 0.6 s on g.t: up for the first quarter of a second, down for the rest,
// back where it started. It is MORE hittable in the air than out of it, because struck() is a test of
// the car's footprint in plan and never asks how high anything is - which is also why the real ones
// get hit. There is no FLEES line and there should not be one.
function doArmadillo(s,g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'dust',['sand','grass','dirt'])
 if(!sp)return false
 const ang=(n%41)/41*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 // THE BURROW. A dark mouth under the lip of a bank with a fan of thrown sand in front of it.
 const ba=sp.a, bv=sp.v, bh=G(g.seed,ba,bv)
 const bu=frame(at('burrow',ba,bv),ba,bv,stand(g,G,ba,bv,.5),fx,fy)
 bu(0,0,.16,.56,.44,.32,ARM_D)                        // the spoil bank the hole is cut into
 bu(0,.22,.13,.34,.24,.26,HOLE)                       // the hole itself: the darkest thing in a desert
 bu(0,.56,.05,.72,.5,.2,ARM_P)                        // the fan of sorted sand it has thrown out
 const al=sinceCar(s,g,'arm'+b.id,ba,bv,22,.6)
 // up in a quarter of a second and down over the next third: a real armadillo's startle is faster
 // than you expect and that is the joke
 const jump=al<0?0:al<.25?Math.sin(al/.25*Math.PI*.5):al<.6?Math.cos((al-.25)/.35*Math.PI*.5):0
 // out of the burrow and away in a straight line after dark; reversed into the mouth by day
 const dv=.5+night*md(t*.22+(n%17)/17,1)*4.6
 const a=ba+fx*dv, v=bv+fy*dv
 const h=G(g.seed,a,v)
 const f=frame(at('arma',a,v),a,v,stand(g,G,a,v,.9),fx,fy)
 const air=jump*.95                                   // a metre straight up, which is about right
 const trot=Math.sin(t*7+n%5)*.02*night*(1-jump)
 // THE BANDS. Five plates across the back, stepped - the one repeating pattern in this animal and
 // the only reason it is not a rock. ALL FIVE ARE THE SAME WIDTH and the dome is made out of their
 // HEIGHTS, which is not a style choice: the first version narrowed each plate by 3.5 cm as it
 // overlapped the one behind, and a box that is narrower AND shorter than the box it overlaps has
 // every face inside it. Equal widths make that impossible whatever the hash does with the angle.
 for(let k=0;k<5;k++)f(0,.24-k*.17,.26+air+trot,.42,.22,.32-k*.035,k%2?ARM:ARM_D)
 f(0,.42,.2+air+trot,.3,.2,.22,ARM)                   // the head, low and pointed
 f(0,.56,.14+air,.2,.2,.2,ARM_D)                      // the long snout, in the dirt
 for(const sd of [-1,1])f(sd*.12,.46,.3+air,.2,.2,.2,ARM_E)   // the two tall mule ears
 // the stiff tapering tail: three boxes, because the taper is the point and one box has no taper
 for(let k=0;k<3;k++)f(0,-.54-k*.4,.24+air+k*.04,.22,.26,.24,k%2?ARM_D:ARM)
 for(const sd of [-1,1])f(sd*.17,-.04,.1+air*.7,.2,.22,.2,ARM_D)   // the legs, off the ground mid-jump
 return 'armadillo'
}

// ---------------------------------------------------------------- 7. the burrowing owl
//
// WHAT THE PLAYER SEES: a small owl STANDING ON THE GROUND, in broad daylight, on absurdly long bare
// legs, on a low heap of its own spoil at the mouth of a hole - and bobbing. Not shuffling: bobbing,
// straight up and down, which is what they do when they are looking at you. Nothing else in this game
// is a bird standing on bare earth at knee height, and nothing else bobs.
//
// THE HARD PROBLEM FOR THE FILE, NOT FOR THE ANIMAL. This one is here to solve the file's problem
// rather than one of its own: twelve nocturnal animals is a file a daytime player never meets, so one
// of them is CREPUSCULAR and visibly, unmissably awake at noon. A burrowing owl's day is a real day -
// they hunt at dusk and dawn and stand at the burrow in between - so nothing is being fudged to get
// it there. It is the animal you will actually see first out of these twelve, and that is on purpose.
//
// THE OTHER HARD PROBLEM, which is real: IT IS A SMALL BROWN BIRD ON BROWN DIRT. Three answers, all
// field marks. The LEGS: 0.3 m of pale bare leg under a 0.4 m bird is a proportion no other bird here
// has, and it is what tells you it is not a thrush. The EYE: 0xefc636, a hard yellow, the only
// saturated colour in the whole file, in a face mask of near-black. And the white BROW BARS over
// them, which is the one thing about a burrowing owl's face that carries at distance.
//
// NEITHER NIGHT-ONLY NOR NIGHT-DIFFERENT: it is in the world and doing something at all 24 hours. The
// hour decides whether it is standing on the mound or down on the flat running after beetles - and a
// running owl is also real and is also a thing nothing else here does.
function doBurrowingOwl(g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'bare',['grass','sand','dirt','gravel'])
 if(!sp)return false
 const ang=(n%43)/43*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 const ma=sp.a, mv=sp.v, mh=G(g.seed,ma,mv)
 const mnd=frame(at('mound',ma,mv),ma,mv,stand(g,G,ma,mv,.6),fx,fy)
 mnd(0,0,.13,.9,.8,.26,BOW_D)                         // the spoil heap it stands on
 mnd(0,.52,.12,.3,.26,.24,HOLE)                       // the burrow mouth, cut proud of its face
 mnd(0,.62,.05,.6,.4,.2,BOW_L)                        // the scrape in front, trodden bare
 // WHERE IT IS. On the mound most of the time; off it and running on the flat in the dusk and the
 // dawn and through the night. `hunt` is the fraction of that, and it does not simply equal `night` -
 // the bird is busiest at the shoulders of the day, which is the definition of crepuscular.
 const hunt=night*.8+.1
 const cyc=md(t*(1/17)+(n%23)/23,1)*17
 const off=hunt*(cyc<7?Math.sin(cyc/7*Math.PI):0)     // off the mound for 7 s in 17 when it is hunting
 const dv=off*(1.4+Math.sin(t*1.3+n%7)*1.1)
 const du=off*Math.cos(t*1.1+n%5)*1.3
 const a=ma+fx*dv-fy*du, v=mv+fy*dv+fx*du
 const h=G(g.seed,a,v)
 const f=frame(at('bowl',a,v),a,v,stand(g,G,a,v,.4),fx,fy)
 const onTop=(1-off)*.26                              // the mound's own height, when it is on it
 // THE BOB. Straight up and down, twice a second, and only when it is standing - which is the one
 // movement people actually recognise a burrowing owl by.
 const bob=(1-off)*Math.sin(t*4.4+n%9)*.07
 // and the run: short legs working hard. A burrowing owl runs rather than hops.
 const gait=off*Math.sin(t*11+n%7)*.05
 // THE LEGS, which are the field mark. Two of them, pale, bare, and far too long.
 for(const sd of [-1,1])f(sd*.07,gait*sd,onTop+.16+bob,.2,.2,.3,BOW_L)
 f(0,0,onTop+.49+bob,.26,.2,.36,BOW)                  // the upright body
 f(0,.1,onTop+.46+bob,.22,.2,.3,BOW_P)                // the pale barred front of it
 f(0,-.14,onTop+.4+bob,.2,.2,.24,BOW)                 // the short tail, cocked
 const hz=onTop+.74+bob
 const turn=Math.sin(t*.7+n%11)*.3*(1-off)
 f(turn*.16,.02,hz,.28,.24,.22,BOW)                   // the flat-topped head
 f(turn*.2,.14,hz-.01,.28,.2,.2,TAW_M)                // THE MASK: near-black, across the whole face
 f(turn*.21,.17,hz+.03,.24,.2,.2,BOW_P)               // the white brows over it
 for(const sd of [-1,1])f(sd*.07+turn*.2,.19,hz-.02,.2,.2,.2,BOW_EYE)  // THE YELLOW EYES
 return 'burrowingOwl'
}

// ---------------------------------------------------------------- 8. the toad
//
// WHAT THE PLAYER SEES: on a damp night, SEVENTEEN SQUAT BROWN TOADS CROSSING THE ROAD, strung out in
// a ragged line from one verge towards the other, crawling rather than hopping, with the ones that
// have made it sitting up on the far side. By day the carriageway is completely clear and there are
// three of them in the gap under a kerbstone on the verge.
//
// THE HARD PROBLEM, AND WHY THIS IS THE BEST IDEA IN THE FILE: THIS IS THE ONE ANIMAL IN THE GAME
// THAT IS ON THE ROAD. Everything else in this family is placed by asking the world for soft ground
// and staying off the tarmac - fauna-insects.js records what it cost to get that wrong. The toad
// inverts it deliberately: a toad crossing is a thing that happens on a wet road after dark and
// nowhere else, it is why roads have signs for it, and it is the only animal here you will hit
// without trying. It asks crossingAt() for the carriageway rather than spotAt() for the verge, and it
// is the exception that the rest of the file is written to make visible.
//
// THE SECOND HARD PROBLEM: A TOAD IS 8 CM AND HAS NO SILHOUETTE. So there are seventeen of them and
// what you read is the LINE, the same way fauna-insects.js reads a drift of butterflies rather than a
// butterfly - a scatter of small dark lumps strung across two lanes, all going the same way. Each is
// two boxes at three to four times life size and that is as honest as it gets.
//
// NIGHT-ONLY ANIMALS WITH A DAYTIME HOME: the kerbstone and all seventeen toads are drawn at every
// hour. By day every one of them is at the stone.
function doToad(g,b,n,G,t,at,night){
 const cr=crossingAt(g,b,n)
 if(!cr)return false
 // the verge end, and the direction across the carriageway (which is the way they are walking)
 const vx=cr.dx, vy=cr.dy
 const ka=cr.ex+vx*.8, kv=cr.ey+vy*.8                 // the stone sits back on the verge
 const kh=G(g.seed,ka,kv)
 const ks=frame(at('kerb',ka,kv),ka,kv,stand(g,G,ka,kv,.8),vx,vy)
 ks(0,0,.14,1.3,.44,.28,KERB)                         // THE STONE they live under
 ks(0,-.3,.07,.9,.26,.2,TOA_D)                        // the damp gap beneath it
 const TOADS=17
 for(let i=0;i<TOADS;i++){
  // how far across this one is, 0 at the stone and 1 at the far verge. Each toad has its own pace and
  // its own start, so the line is ragged - a crossing is not a parade.
  // EVERY TOAD IN ITS OWN LANE AND ITS OWN PART OF THE CYCLE. The first version used seven lanes and
  // start phases 0.059 apart, which put most of the crossing in one heap - the buried probe found up
  // to eight of them sealed inside each other at one spot. 17 is coprime with 17, so (i*7)%17 and
  // (i*11)%17 each visit all seventeen values once and no two toads share either.
  const pace=.05+((i*7)%17)*.004
  const own=md(t*pace+((i*11)%17)/17+(n%29)/29,1)
  const across=night*own
  // along the crossing, and spread out to either side of the line of march
  const d=-1.1+across*(cr.span+2.4)
  // A CONSTANT LANE WIDTH. This was scaled by `across`, so near the verge the seventeen lanes
  // collapsed to 12 cm apart and the toads were inside one another; the spread is the same all the
  // way over now, which is also what a crossing looks like.
  const side=(((i*7)%17)-8)*.6
  const a=ka-vx*d-vy*side, v=kv-vy*d+vx*side
  const h=G(g.seed,a,v)
  const f=frame(at('toad'+i,a,v),a,v,stand(g,G,a,v,.3),vx,vy)
  // the crawl: a toad walks, it does not hop, so this is a slight roll and not a bounce
  const roll=Math.sin(t*4+i*2.1)*.015*night
  f(0,0,.14+roll,.26,.3,.2,i%4===1?TOA_D:TOA)         // the squat body
  f(0,.22,.21+roll,.22,.22,.2,i%3===2?TOA_P:TOA_E)    // the head, with the eye ridge over it
 }
 return 'toad'
}

// ---------------------------------------------------------------- 9. the tawny owl
//
// WHAT THE PLAYER SEES: two round dark birds in a wood, one on a snag on each side of a ride,
// ANSWERING EACH OTHER. The answering is the animal and it is visible rather than only audible: the
// one that is calling puffs a WHITE THROAT out under its chin - a box that swells - and the other
// turns its head to look at it, and then they swap. By day both are pressed flat against their snags
// with their heads down, which is what a roosting tawny owl is: a brown lump on a branch.
//
// WHY THIS IS NOT THE BARN OWL AGAIN, said plainly because it is the one call in this file that could
// be challenged. city/fauna-birds.js's barn owl is WHITE, ALONE, and QUARTERING AN OPEN FIELD; this
// is DARK, A PAIR, and SITTING IN A WOOD, and the behaviour it is built around is a duet rather than
// a hunt. They do not share a zone list - the barn owl wants a fence post on farmland, this wants
// timber - and city/wildlife.js has had an `owl` in its voice lists for a long time with nothing to
// show for it: the hoot has been in this game longer than almost anything, and there has never been a
// bird under it. This is that bird.
//
// THE HARD PROBLEM: AN OWL AT REST IS A FEATURELESS LUMP, and at night it is a featureless lump you
// cannot see. Three answers. The PAIR - two of them, spaced, is a composition and one is a knot on a
// branch. The WHITE THROAT, which is the brightest thing in a night wood and is the only part that
// moves. And the MASK: one near-black box across the whole face, because two 6 cm eyes would be below
// the scale this game can draw and a dark face with a pale rim round it is what you actually see.
function doTawnyOwl(g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'ride',['grass','dirt','mud','gravel'])
 if(!sp)return false
 const ang=(n%47)/47*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 // WHO IS CALLING. They alternate on a 9 s round with a long overlap of silence, which is what a pair
 // answering each other across a wood actually sounds like - call, pause, answer, pause.
 const round=md(t*(1/9)+(n%13)/13,1)*9
 for(let k=0;k<2;k++){
  // one each side of the ride, 7 m apart, at slightly different heights - a pair is not symmetrical
  const side=k?1:-1
  const pa=sp.a+fx*(k*1.6)-fy*(side*3.5), pv=sp.v+fy*(k*1.6)+fx*(side*3.5)
  const ph=G(g.seed,pa,pv)
  const top=1.9+((n>>(k*3))%5)*.22                    // 1.9 m to 2.8 m up: a snag, not a canopy
  const sg=frame(at('snag'+k,pa,pv),pa,pv,stand(g,G,pa,pv,.4),fx,fy)
  sg(0,0,top*.5,.3,.3,top,SNAG)                       // the standing snag
  sg(0,.3,top-.1,.26,.5,.22,SNAG_D)                   // the stub it sits on
  const f=frame(at('owl'+k,pa,pv),pa,pv,stand(g,G,pa,pv,.4),fx,fy)
  // calling: owl 0 from 0 to 2.2 s, owl 1 from 4.5 to 6.7 s, silence between
  const win=k?round-4.5:round
  const call=night*(win>0&&win<2.2?Math.sin(win/2.2*Math.PI):0)
  // by day it is hunched: head down into the shoulders and pressed to the trunk
  const tuck=(1-night)*.12
  const lean=.26-tuck*.5
  const z=top+.1-tuck
  // and the LISTEN: the one that is not calling turns its head towards the one that is
  const other=k?round>0&&round<2.2:round-4.5>0&&round-4.5<2.2
  const look=night*(other?.34:0)
  f(0,lean,z,.3,.26,.42-tuck,TAW)                     // the body: round, upright, no neck
  f(0,lean+.15,z-.02,.3,.2,.34,TAW_P)                 // the pale barred front
  // THE THROAT. White, under the chin, and it SWELLS when the bird calls. The only moving part.
  f(0,lean+.15,z+.2-tuck,.2+call*.14,.2,.2+call*.1,TAW_T)
  const hz=z+.34-tuck*1.4
  f(-look*.2,lean+.02,hz,.3,.28,.26,TAW)              // the big round head
  f(-look*.24,lean+.16,hz,.28,.2,.2,TAW_M)            // THE MASK across the face
  f(-look*.25,lean+.2,hz+.02,.24,.2,.2,TAW_P)         // the pale rim over it
  f(0,lean-.24,z-.1,.22,.26,.3,TAW_D)                 // the short square tail, down the trunk
  for(const sd of [-1,1])f(sd*.08,lean+.08,z-.24,.2,.2,.2,TAW_D)   // the feet on the stub
 }
 return 'tawnyOwl'
}

// ---------------------------------------------------------------- 10. the ghost crabs
//
// WHAT THE PLAYER SEES BY DAY: an empty beach with NINE BLACK HOLES in it, each with a neat fan of
// sorted sand pellets beside it. That is all, and it is enough - a beach riddled with holes is a
// thing you notice and a thing no other beach in this world has. AFTER DARK the holes have crabs
// beside them: nine pale square shells standing high on their legs with a bar of eye-stalks across
// the top, and they move SIDEWAYS, in sudden bursts of half a metre, and then freeze dead.
//
// THE HARD PROBLEM: SIDEWAYS. Everything else alive in this game faces the way it is going. A crab
// does not, and that one fact is the whole animal - a pale blob that slides two feet to the left
// without turning is instantly a crab and cannot be anything else. So the burst-and-freeze is built
// the way fauna-insects.js builds the dragonfly's hover-dash: a smoothstep that spends most of its
// time at the ends, so what you catch is the stillness and then the jump.
//
// THE SECOND HARD PROBLEM: PALE ON PALE. A ghost crab is the colour of dry sand on purpose - that is
// what the name means - so honestly coloured it is nothing at all, which is the arctic file's problem
// in a hot climate. The answer here is the HOLE. 0x332e26 beside 0xded5bf is the hardest edge in the
// file, the holes are there whether the crabs are or not, and you read the holes first and the crabs
// against them. The arctic uses a dark anchor the same way; this is the same trick on a beach.
//
// NIGHT-ONLY ANIMAL, DAYTIME WORKS. Every box is drawn at every hour: by day the nine crabs are
// pressed flat on the sand at their own hole mouths, pale on pale, and what you actually read is the
// nine black holes. After dark the same nine stand up on their legs and start moving. That is the
// rule of this file rather than a flourish - a part may move and may not stop existing - and it is
// also the one place the rule had to be argued with, twice: see the note on the pose below.
function doGhostCrabs(g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'beach',['sand'])
 if(!sp)return false
 const CRABS=9
 for(let i=0;i<CRABS;i++){
  // scattered over about 11 m of strand, off the chunk hash - a colony, not a row
  const ha=sp.a-5+((n*7+i*29)%11), hv=sp.v-5+((n*13+i*37)%11)
  const hh=G(g.seed,ha,hv)
  const hp=at('hole'+i,ha,hv)
  hp(ha,hv,hh+.1,.28,.28,.2,HOLE)                     // THE HOLE - the dark the crab is read against
  // the fan's OWN ground, not the hole's: 34 cm of a steep strand is 0.8 m of height in this world,
  // and measured against the hole's it was drawn under the beach (the buried probe found it)
  hp(ha+.34,hv+.1,G(g.seed,ha+.34,hv+.1)+.1,.42,.34,.2,PELLET)
  // BURST AND FREEZE. `leg` is which hop it is on, `ph` how far through; the easing is hard so most
  // of the time is spent stopped, which is the whole effect.
  const beat=2.6+((i*7)%4)*.5
  const leg=Math.floor(t/beat+i*1.3), ph=md(t/beat+i*1.3,1)
  const jump=ease((ph-.78)/.22)
  const f0=((leg*41+i*53)%9)-4, f1=(((leg+1)*41+i*53)%9)-4
  const g0=((leg*29+i*61)%5)-2, g1=(((leg+1)*29+i*61)%5)-2
  // SIDEWAYS: the x offset is the one that moves far and the y one barely at all, so the animal
  // travels across its own body rather than along it.
  const a=ha+.5+(f0+(f1-f0)*jump)*.42*night
  const v=hv+(g0+(g1-g0)*jump)*.14*night
  const ch=G(g.seed,a,v)
  const cp=at('crab'+i,a,v)
  // FLAT AT THE MOUTH of the hole by day, UP ON ITS LEGS at night. This was 0.3 m down the hole and
  // then 0.16, and the buried probe killed both: the rule of this file is that a part may move and
  // may not stop existing, and a part moved somewhere nothing can see it has stopped existing in
  // every way that matters - at 0.3 m three shells were completely under the beach, and at 0.16 the
  // leg banks still were, because a leg drawn at the 0.2 m this game can resolve is as deep as the
  // shell is. So the daylight pose is a crab pressed flat on the sand at its own hole mouth, which is
  // where they really are when they are not out, and the night pose is the same animal standing high
  // and bursting sideways. The holes do the work of saying which it is; they always did.
  const z=ch+night*.22
  cp(a,v,z+.14,.34,.3,.2,CRAB)                                  // the square shell
  cp(a,v+.02,z+.32,.26,.2,.2,CRAB_E)                            // the bar of eye-stalks on top of it
  // each leg bank on the ground under ITSELF, for the reason above
  for(const sd of [-1,1]){const lx=a+sd*.26
   cp(lx,v,G(g.seed,lx,v)+(night*.22-.3*(1-night))+.12,.2,.44,.2,CRAB_D)}
 }
 return 'ghostCrabs'
}

// ---------------------------------------------------------------- 11. the sand martins
//
// WHAT THE PLAYER SEES: a vertical face of pale sand cut into a bank, with TWENTY BLACK HOLES bored
// into the top of it in rough rows, and a scatter of small dark birds pouring in and out - each one
// crossing fast, stopping dead at a hole and vanishing into the hillside.
//
// THE BANK IS THE ANIMAL. That is the whole design and it is the reason this is not a second
// `swallows`. fauna-insects.js makes the same move with the spider: the claim is a WEB strung between
// two posts and there is no spider in it, because at the scale this game draws, a structure reads and
// a 2 cm animal does not. A swallow in city/fauna-birds.js is a VELOCITY - four fast scythes cutting
// across a field at head height, which is what you read and all you read. This is a WALL FULL OF
// HOLES, and nothing else in this world has a facade of holes in it. You will see the bank from two
// hundred metres and never resolve a bird at all, and that is correct.
//
// THE INVERSE OF THE REST OF THE FILE, and in it for that reason. Everything else here is quiet at
// noon and busy at midnight; a sand martin colony is busy at noon and silent at midnight, with the
// holes still black. A file about the underground that only contained nocturnal animals would be
// making a claim about burrows that is not true - most of what lives in a hole is out in the day -
// and this is the animal that says so. It is also, with the burrowing owl, one of the two here that a
// player who never drives at night will certainly meet.
//
// THE HARD PROBLEM: A VERTICAL FACE IN A GAME WITH NO VERTICAL FACES. Everything in this file sits on
// the ground; this has to stand UP out of it, and a slab standing on a beach reads as a wall somebody
// built unless it is cut back into the slope. So it is drawn as three stepped boxes leaning into the
// hill with the holes bored into the TOP course only, which is where they really are - martins nest
// just under the lip, out of reach of a fox.
function doSandMartins(g,b,n,G,t,at,night){
 // ON THE STRAND, WATERLINE AND ALL, AND THAT IS A DECISION RATHER THAN AN OVERSIGHT. A bank set at
 // the water's edge measures 6.85 m from its lip to "the ground under it", because under the water
 // the beach keeps dropping - and that is the sea bed, not a float. tools/faunanan.mjs skips boxes
 // over water in its strict test for exactly this reason. Requiring sand with no water within four
 // metres was tried and measured: it moved the lip to 5.57 m and cost a THIRD of the animal's chunks
 // (6 down to 4 in the +-26 sweep), which is a bad trade for a number that was not a fault.
 const sp=spotAt(g,b,n,'beach',['sand'])
 if(!sp)return false
 // SQUARE TO AN AXIS, AND ONLY THIS ONE. frame() swaps the across and along measurements rather
 // than rotating, so a six-metre face set on a diagonal is still drawn as an axis-aligned slab while
 // its offsets are read diagonally - which is how twenty nest holes finished up sealed inside the
 // course they were bored into. The small animals keep their free angles, where a few centimetres of
 // mismatch over a 70 cm body costs nothing; the wall takes one of four quarters off the hash.
 const q=n%4
 const fx=[1,0,-1,0][q], fy=[0,1,0,-1][q]
 const ba=sp.a, bv=sp.v
 // A FOUR-METRE FACE CANNOT STAND ON ONE SAMPLE, and it cannot stand on the mean of three either.
 // stand() is for a body under a metre long; over this span its clamped maximum left the low end of
 // the bank 2.2 m in the air on a coast slope. The mean was tried next and the buried probe found the
 // answer: on a steep rise three of the twenty nest holes finished up INSIDE THE HILL, because half
 // the face was below the ground it was cut into.
 //
 // So the face stands on the HIGHEST ground along its own length and the footing is 2.6 m deep
 // instead of 1 m. That is what a cut bank is - dug into the slope, with its face clear all the way
 // along and its footing buried at the high end - and burying a footing is right where floating a
 // face is not.
 const e1=G(g.seed,ba-fy*2.2,bv+fx*2.2), e2=G(g.seed,ba+fy*2.2,bv-fx*2.2)
 const bh=Math.max(e1,e2,G(g.seed,ba,bv))
 // ONE FRAME FOR THE WHOLE COLONY, AND THE WORLD POSITION READ BACK OUT OF IT.
 //
 // The first version placed the courses through frame() and then worked out the holes' and the birds'
 // world positions by hand, as `ba-fy*du-fx*.4`. Two things were wrong with that and the buried probe
 // found both. The sign: the courses step BACK into the hill at negative dv, so the outward direction
 // is POSITIVE dv, and every hole was bored into the hillside behind the face. And the mapping:
 // frame() does not rotate - it SWAPS the across and along measurements by which axis the direction
 // mostly points down - so on a diagonal bank a hand-computed offset and a framed one are different
 // places, and the holes finished up inside the course they were meant to be cut into. So the offsets
 // are now all in frame coordinates and `pos` converts them with the frame's own arithmetic, which is
 // the only way the two can agree.
 const pos=(du,dv)=>[ba+fx*dv-fy*du, bv+fy*dv+fx*du]
 const bk=frame(at('bank',ba,bv),ba,bv,bh,fx,fy)
 // THE FACE: three courses stepping back into the slope, 3 m high in all. Drawn through put() like
 // everything else - a sand bank a car drives into comes down, which is what sand banks do.
 bk(0,0,-.3,4.4,1.1,2.6,BANK_D)
 bk(0,-.45,1.5,4.4,.9,1,BANK)
 bk(0,-.85,2.5,4,.8,1,BANK)
 // THE HOLES. Twenty of them in two rough rows under the lip, which is where martins put them -
 // just below the top, out of reach of anything that can climb.
 //
 // FLUSH WITH THE FACE, AND THAT TOOK LOOKING AT IT. The first version put them 0.15 m proud of the
 // top course and spread over 2.5 m to 2.9 m, which is at and above its lip - and driven to in the
 // game that is not a bank with holes in it, it is a row of black blocks standing along the top like
 // a parapet. Nothing could have caught it: the box count was right, the colours were right, and the
 // buried probe passes a box that is proud of everything, which is exactly what was wrong with it.
 // A hole is a dark square ON a face, so the box is sunk until its front is level with the face (the
 // top course's is at dv -0.45) with two centimetres showing, and both rows sit well inside the
 // course's own 2.0 m to 3.0 m rather than over its lip.
 for(let i=0;i<20;i++){
  const du=-1.8+(i%10)*.4+((i*7)%3)*.08
  const dz=2.25+((i/10)|0)*.43+((i*5)%3)*.05
  const [a,v]=pos(du,-.58)
  frame(at('hole'+i,a,v),ba,bv,bh,fx,fy)(du,-.58,dz,.3,.3,.26,HOLE)
 }
 // THE BIRDS. Eight of them on fast loops OUT IN FRONT of the face, each one closing on a hole and
 // stopping dead at it - which is the movement, and it is the one thing you might resolve. After dark
 // they are in the holes: the same sixteen boxes, at the hole mouths, still.
 const day=1-night
 for(let i=0;i<8;i++){
  const beat=3.4+((i*7)%4)*.4
  const ph=md(t/beat+i*.37,1)
  const home=ease((ph-.72)/.28)
  const swing=Math.sin(ph*6.28318)
  const du=-1.7+i*.48+swing*2.6*(1-home)*day
  const dv=-.1+(1-home)*day*6.9                       // out in front of the bank, and back to a hole
  const [a,v]=pos(du,dv)
  // AND NEVER BELOW THE GROUND IT IS FLYING OVER. The bank's own base is one height for a 7 m loop,
  // and the beach in front of it is not level with it - so the height is held clear of the terrain
  // under the bird rather than of the terrain under the bank.
  const clear=G(g.seed,a,v)-bh+.5
  const dz=Math.max(clear,2.5+((i*5)%3)*.42+Math.sin(ph*12.6+i)*.9*(1-home)*day)
  const f=frame(at('mart'+i,a,v),ba,bv,bh,fx,fy)
  f(du,dv,dz,.22,.34,.2,MART)                         // the small dark body
  f(du,dv-.26,dz,.2,.24,.2,MART_W)                    // the pale rump, the only mark on it
 }
 return 'sandMartins'
}

// ---------------------------------------------------------------- 12. the scorpion
//
// WHAT THE PLAYER SEES BY DAY: a flat slab of stone on dry ground with a dark crack under it. After
// dark the slab's occupant is out on the open dirt in front of it - a pale segmented thing with TWO
// PINCERS HELD OUT IN FRONT and a TAIL ARCHED UP OVER ITS OWN BACK with a dark bead at the tip, which
// walks a few deliberate paces, stops, and twitches the tail.
//
// THE HARD PROBLEM: SCALE, AND IT IS THE WORST CASE IN THE FILE. A scorpion is 7 cm long. The
// calibration in fauna-insects.js is that nothing under about 0.2 m reads at all, and that file draws
// a firefly's flash at nearly ten times life for exactly that reason. This is the same multiplier: the
// whole animal is about 0.9 m from pincers to sting, which is ten times life and is frankly enormous.
// It is the right call and it is the same call the insects made - at 7 cm this is an empty patch of
// dirt, and the one thing a scorpion has that nothing else in this game has is the ARCH, which is a
// SHAPE, and a shape needs size to be a shape. A life-sized scorpion is not realism, it is nothing.
//
// WHY AN ARACHNID IS IN THE NIGHT FILE AND NOT IN city/fauna-insects.js, which owns the small
// invertebrates: because being nocturnal is the whole of what a scorpion is. It is under its stone
// for sixteen hours a day, it comes out in the dark, and the thing worth driving out to see only
// happens after sunset - which is this file's subject and not that one's. That file has a spider's
// WEB and no spider body in it at all; this is the only arachnid anatomy in the game.
//
// NIGHT-ONLY ANIMAL, DAYTIME WORKS: the slab and every box of the animal are drawn at every hour, and
// by day the animal is in the crack under the slab - which is to say, under 0.2 m of stone, where you
// can just see a claw.
function doScorpion(g,b,n,G,t,at,night){
 const sp=spotAt(g,b,n,'stony',['sand','dirt','gravel','grass'])
 if(!sp)return false
 const ang=(n%59)/59*6.28318
 const fx=Math.cos(ang), fy=Math.sin(ang)
 const ka=sp.a, kv=sp.v, kh=G(g.seed,ka,kv)
 const sl=frame(at('slab',ka,kv),ka,kv,stand(g,G,ka,kv,.9),fx,fy)
 sl(0,0,.21,1.5,1.1,.22,SLAB)                         // THE SLAB it lives under
 sl(0,.1,.07,1.1,.8,.2,SLAB_D)                        // the dark crack beneath it
 // out from under the stone after dark, up to 2.6 m, then back. Deliberate: a scorpion does not
 // hurry anywhere, it goes a few paces and stops, which is what the easing is for.
 const cyc=md(t*(1/23)+(n%31)/31,1)
 const walk=night*ease(Math.sin(cyc*3.14159)*1.4)
 const step=ease(md(t*.38+(n%7)/7,1)*1.7)             // the pace-and-stop, on its own clock
 const dv=.75+walk*(1.1+step*1.5)
 const a=ka+fx*dv, v=kv+fy*dv
 const h=G(g.seed,a,v)
 const f=frame(at('scorp',a,v),a,v,stand(g,G,a,v,.8),fx,fy)
 // under the slab by day: the animal is drawn down inside the crack rather than deleted
 // at the mouth of the crack, not under the middle of the slab: deep enough to be in shadow under
 // the stone and shallow enough that the claws and the arch of the tail still clear its edge
 const sunk=(1-night)*.08
 // THE BODY: four segments, widest at the shoulders where the pincer arms come out.
 for(let k=0;k<4;k++)f(0,.24-k*.32,.18-sunk,.34-k*.02,.24,.24,k%2?SCO:SCO_D)
 // THE PINCERS, held out in front - two arms and two claws, and the claws are what you see first.
 for(const sd of [-1,1]){
  f(sd*.2,.34,.12-sunk,.2,.3,.2,SCO)                  // the arm
  f(sd*.26,.56,.12-sunk,.24,.26,.2,SCO_D)             // the claw on the end of it
 }
 // THE TAIL, ARCHED OVER THE BACK. Five segments rising and curling forward, with the sting at the
 // top - this is the animal, and it is the only reason the whole thing is drawn at ten times life.
 for(let k=0;k<5;k++){
  const p=k/4
  f(0,-.86+k*.26,.3+p*.66-sunk*(1-p*.5),.22,.3,.24,k%2?SCO_D:SCO)
 }
 f(0,.1,.98-sunk*.3,.24,.24,.24,SCO_S)                // the dark sting, over its own head
 // the legs: four blocks a side, which at this size is a fringe rather than eight legs
 for(const sd of [-1,1])for(let k=0;k<2;k++)
  f(sd*(.3+k*.06),.16-k*.34,.1-sunk,.2,.28,.2,SCO_D)
 return 'scorpion'
}

// ----------------------------------------------------------------------------------------------
// THE MEASUREMENT.
//
// Seed 413, +-26 chunks (2,809 of them), with the WHOLE CHAIN asked in order and this file last -
// which is the only number that means anything. "This predicate accepts the chunk" and "this file is
// the one that gets it" are different questions, and a weasel measured at 38 chunks against the chain
// as it stood one morning was worth 1 by that afternoon. These are what nightFauna actually returned:
//
//   skunk 38   rats 29   mole 18   toad 13   porcupine 11   nightjar 10   tawnyOwl 10   scorpion 10
//   burrowingOwl 8   ghostCrabs 6   sandMartins 6   armadillo 3
//
// And over +-60 (14,641 chunks), which is where this seed actually keeps its deserts, its military
// ground and its open coast:
//
//   rats 76   burrowingOwl 76   skunk 73   scorpion 36   mole 29   nightjar 19   armadillo 18
//   toad 18   porcupine 14   sandMartins 13   tawnyOwl 13   ghostCrabs 9
//
// WHAT IS THIN AND WHY, said rather than hidden, because "do not quietly accept one chunk" is the
// rule and three of these are under ten:
//
//   armadillo (3)    THE WHOLE DESERT within +-26 of the origin is 69 chunks, 29 of them still free
//                    after the chain, and 13 of those have ground this animal can stand on. Its
//                    CEILING across all seventeen residues is three. Chain order cannot help it and
//                    nor can a different residue: it is geography, and seed 413 keeps its sand at
//                    +-60, where the armadillo draws in 18.
//   ghostCrabs (6)   39 drawable chunks across all seventeen residues, ceiling 6, and the limit is
//                    SAND: Moss Landing, Pelican Bluffs and Pacific Steps have none at all, and only
//                    37 of Breakwater's 204 chunks do. Again a ceiling, not a choice.
//   sandMartins (6)  the same sand, on a different residue; ceiling 7.
//
// SO: SHOULD THIS FILE MOVE EARLIER IN THE CHAIN? Measured, and no. The rule is right - ask the
// narrowest claim first, which is how the bison went from 0 chunks to a real number - but it does not
// apply here, because these three are not being outbid, there is simply nothing to bid on. Of the
// coast chunks that HAVE sand, the ones an earlier claim took (pelican, seal, turtle, cormorant) are
// worth two or three chunks a residue to the crabs; against that, moving twelve residues of 17 to the
// front of the chain takes ground off twenty-one files whose counts were all measured with this one
// last. The trade is not close. If somebody does move it, re-measure everything above it.
//
// AND THE TWO REACTIONS, proved the only way they can be. tools/knockdown.mjs checks that the CALL to
// knocked() is there, not that it can ever fire, and the crows hid a dead one for weeks behind
// exactly that gap. So a car was driven at 20 m/s across every square metre of one chunk per claim,
// on a half-metre grid (9,216 positions), held there through 1.4 s of the reaction clock in tenths of
// a second, and the hits counted. Every one of the twelve is caught, at both hours, and no position
// that hits has a window longer than about a second in which it does not - the rats' bolt and the
// armadillo's jump move the animal, they do not take it out of reach. The numbers are in the report.
//
// AND THE BURIED BOXES, because tools/buried.mjs walks PLACED MODEL TYPES and cannot see a painter,
// so its method had to be applied here by hand - three agents each wrote that probe for their own
// work in one night and each found real faults in it. This one found thirty, over twelve claims, six
// chunks and six clock times each, at two hours: a nightjar drawn inside its own log, twenty nest
// holes bored into the back of the bank instead of the front, six rats inside the sack they gather at,
// a porcupine's legs sealed in its own body, three crab shells under the beach, and five chains of
// boxes - the armadillo's bands and tail, the scorpion's body and tail - whose segments narrowed as
// they overlapped and so sat inside one another. All of those are fixed. What is left is the scorpion
// under its own slab by day, which is the animal.
