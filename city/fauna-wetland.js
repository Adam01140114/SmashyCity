// THE WETLAND - TEN ANIMALS OF FRESH WATER AND ITS EDGES, AND THE ONE IDEA BEHIND ALL OF THEM.
//
// (city/fauna.js for the shape of a fauna file. city/fauna-insects.js for the worked example and for
// the size calibration every number here is measured against. city/fauna-water.js for the heron and
// the swan, which are on this same water and are deliberately not re-done. city/fauna-coast.js for
// the SALT water, which is somebody else's.)
//
// A WETLAND ANIMAL IS READ BY WHERE THE WATERLINE CUTS IT. That is the whole brief and it is not a
// turn of phrase - it is the thing that makes these ten different from the birds, the herds and the
// insects, every one of which is read by an outline against the ground.
//
// There is no outline here. The water is a flat plane at a fixed height and it does not part, so an
// animal in it is not a silhouette, it is a FRACTION of a silhouette - and which fraction is the
// identification:
//
//   MOSTLY UNDER  the otter is a dark back and a tail and nothing else. No legs are drawn at all
//                 while it swims, because you cannot see an otter's legs, and the moment it hauls
//                 out onto the mud it grows four of them. Same animal, twice as many boxes.
//   HALF AND HALF the moorhen, the coots and the grebe ride ON the line. Everything below the
//                 waterline simply is not drawn, so a coot is a black lump and a white face, and
//                 the thing that tells you it is a bird and not a float is the wake behind it.
//   WHOLLY ABOVE  the bittern stands IN the water and is read entirely against the reeds behind it.
//                 It is a vertical streak among vertical streaks. That is the only animal in this
//                 game whose camouflage is modelled rather than described.
//   AND THEN GONE the grebe and the water vole are defined by the frames in which they are not
//                 there. An empty patch of water that had a bird on it four seconds ago is a
//                 stronger read than any bird, and it costs nothing to draw.
//
// Each animal's own comment says WHAT THE PLAYER ACTUALLY SEES, in those terms, the way
// fauna-insects.js does. If that sentence cannot be written honestly the animal is not in the file -
// see THE ONE I LEFT OUT at the bottom, which is the snipe, and why.
//
// ----------------------------------------------------------------------------------------------
// THE HASH RESIDUES THIS FILE TAKES. A RESIDUE IS A SHARED RESOURCE AND IT HAS COST TWO ANIMALS.
//
// The giant panda drew in 0 chunks of 2,809 because the deer fallback had its residue first. The
// crow mob drew in 2 because goats landed on its residue in four of its zones, earlier in the chain,
// and the comment explaining why that residue was safe was true on the day it was written.
//
//   EVERY ANIMAL IN THIS FILE IS ON A DISTINCT RESIDUE OF 13, and nothing else in city/fauna-*.js
//   uses modulo 13 at all. Swept with
//     `for f in city/fauna-*.js; do grep -o "n%[0-9]*===*[0-9]*" $f | sort -u; done`
//   before choosing: the moduli in use across the other fourteen files are 2, 3, 4, 5, 7, 8, 10 and
//   ALL ELEVEN RESIDUES OF 11 (fauna-insects.js took the whole modulus, which is what gave me the
//   idea). 9, 13, 17 and 19 were free. 13 was taken rather than 9 because 9 shares a factor with
//   modulo 3 - n%9===0, 3 and 6 all lie wholly inside n%3===0, which is the stray cat - and 13 is
//   prime and coprime with every modulus above, so a residue of 13 cuts every one of them evenly
//   instead of nesting inside one.
//
//   n%13===0   lapwings      n%13===5   beaverDam     n%13===9   waterVole
//   n%13===1   mink          n%13===6   free          n%13===10  moorhen
//   n%13===2   free          n%13===7   coots         n%13===11  grebe
//   n%13===3   bittern       n%13===8   curlew        n%13===12  free
//   n%13===4   marshHarrier
//
//   WHICH RESIDUE GOT WHICH IS MEASURED, NOT ALPHABETICAL. Counting the free chunks of this file's
//   own zones per residue of 13 over +-60 of seed 413, after every earlier link in the chain has
//   taken what it wants (bank / open water / damp ground):
//
//     res  0  8/ 6/36    res  4  9/10/38    res  8  2/ 0/24    res 12  3/ 3/30
//     res  1  8/ 5/37    res  5  7/ 5/43    res  9 10/ 9/51
//     res  2  3/ 3/41    res  6  5/ 4/30    res 10  9/ 4/41
//     res  3  4/ 2/41    res  7  9/ 5/40    res 11  7/ 8/53
//
//   So the five animals that need a BANK sit on 1, 5, 9, 10 and 3 (eight to ten chunks each, bar the
//   bittern's four); the two that need OPEN water sit on 6 and 7; the three that only need DAMP
//   ground sit on 0, 4 and 8, which are the residues with the least water on them and so the ones
//   it costs least to spend. The moorhen was on residue 2 in the first draft and drew in three
//   chunks of the whole world; it is on 10 now, which has three times the bank.
//
//   THE TABLE ABOVE WAS MEASURED IN A WORLD THAT NO LONGER EXISTS, and that is the second lesson of
//   this file after the first one. When it was written, city/streets.js skipped every b.lake chunk
//   before eventArt, so the whole 'Lake' zone was dead ground and none of these numbers counted it.
//   Three agents found that gate the same night and it is fixed - 617 of 3,721 chunks, 16.6% of the
//   world, were never being painted at all - so the lakes are live, this file is back on them, and
//   five claims that were asked before it (heron, swan, kingfisher, and fauna-small.js's otter and
//   beaver) flooded into the same water. RE-MEASURED over +-60 with the lakes alive:
//
//     res  0  7/ 5/35    res  4 12/16/28    res  8  4/ 7/23    res 12  6/ 8/34
//     res  1  8/ 9/25    res  5  4/ 5/38    res  9  5/ 7/27
//     res  2  4/ 4/20    res  6  4/ 3/13    res 10 10/ 7/30
//     res  3  4/ 6/28    res  7  9/ 5/26    res 11  7/12/53
//
//   THE GREBE MOVED FROM RESIDUE 6 TO RESIDUE 11 ON THE STRENGTH OF THAT. On 6 it had three chunks
//   of open water in the whole sweep and drew in two; on 11 it has twelve. Residue 11 was being held
//   free as a gift to whoever came next, and I took it, because a claim sitting at two chunks is one
//   merge away from the panda's nought and a gift nobody has accepted yet is worth less than an
//   animal that is actually in the world. 6, 2 and 12 are free now and their numbers are above:
//   12 is the good one, 2 is middling, 6 is the thinnest of the thirteen.
//
// WHICH ZONES THIS FILE TAKES, written down because the brief asked for the zones and not only the
// residues. MARSH (below) is the whole of it: Lake, Alder Lake, Grand canal, Canal town, Glasswater
// Falls, Amber Falls, River, Chocolate river, Oasis and Polder farm, plus - for the three birds that
// want damp open ground rather than water - Fields, Tulip fields and Windmills. Nothing else. In
// particular NOT one salt chunk and NOT one chunk of the sea: Bluewater Bay, Breakwater, The Sound,
// Pelican Bluffs and Moss Landing between them hold 297 water chunks in the sweep window and this
// file does not touch one of them.
//
// WHAT THIS DOES NOT PROTECT AGAINST, measured rather than predicted. A chunk on a residue of 13 is
// still one chunk in five on n%5===0 (the heron), n%5===3 (the swan) and n%5===4 (the kingfisher),
// and all three of those are asked BEFORE this file - so roughly three fifths of the Lake chunks on
// any residue of mine are already spoken for by the time I am asked. That is not a bug and it is not
// worth fighting: measured over the freshwater zones in +-26, 1,214 of 2,809 chunks in the world
// already hold an animal, and of the waterside chunks left over each residue of 13 gets between one
// and seven. The counts in the per-animal comments are the counts that come out of that, and they
// were measured with a car-free sweep of seed 413, not estimated.
// ----------------------------------------------------------------------------------------------
//
// NOTHING IN THIS FILE RUNS AWAY FROM A CAR, AND THAT IS A DECISION, NOT AN OVERSIGHT.
//
// Six of these ten vanish - the otter dives, the vole plops, the grebe goes under, the harrier
// passes, the lapwings lift, the moorhen scuttles into the reeds. Every one of those is driven by
// g.t ALONE. Not one of them reads s.hitNear, s.threats, the player's position or the distance to
// anything.
//
// The reason is written in the brief that asked for this file, and it has cost this repository two
// animals already: a flee that is a function of distance can never be caught. "The animal is still
// on the ground" and "the car is still far away" become the same statement, so the knock-down is
// unreachable code in a file whose header says the animal can be hit. tools/knockdown.mjs cannot see
// it - it checks that the CALL exists, not that it can ever fire.
//
// A grebe that dives every fourteen seconds is both the truer animal and the catchable one: it is
// under water when it is under water, the car arrives when it arrives, and the two have nothing to
// do with each other.
//
// WHERE THE PROOF IS, because none of the checks in tools/ can give it. A car at 20 m/s was put on
// every square metre of all 110 chunks this file claims in +-44 of seed 413, at eight clock times
// apiece, and the knock-downs were counted - 1,775,200 car positions, every one of them on ground a
// car can actually be on (points over open water were thrown out, because a hit from the middle of
// a canal proves nothing). 36,527 of them knocked something over:
//
//   otter 349 hits   beaverDam 937   waterVole 395   moorhen 312   bittern 376
//   coots 46         lapwings 29,724   curlew 1,811   marshHarrier 2,577
//
//   ... nine of the ten catchable, eight of them in EVERY chunk they claim at every one of the eight
//   clock times, and the coots in three chunks of four - a raft on a canal is within reach of the
//   towpath, which is a nice thing to have found out.
//
//   grebe 0 of 41,072.  IT IS NOT REACHABLE, and that is said plainly rather than rounded off.
//
// The grebe is the one animal here that lives on OPEN water, which openAt() defines as three metres
// of water in every direction - so being out of a car's reach is not a bug in it, it is the
// definition of where it is. A car's footprint plus struck()'s margin reaches about 2.6 m, and three
// metres of water is three metres of water. The same is true of the swan and the ducks that were
// already in this game, and city/fauna-coast.js says it of a swimming seal ("a seal swimming is a
// nose in the sea").
//
// It is still wired to knocked(), every box of it, and it does go down: driven to its own drawn
// positions with the water ignored - which is precisely the question tools/faunanan.mjs asks - it
// takes 267 hits. So the knock-down is not dead code, it is code that needs a boat. What is NOT
// claimed is that you can run a grebe over, because you cannot.
//
// EVERY BOX IN THIS FILE GOES THROUGH knocked(), INCLUDING THE HARRIER'S, and that last one needed
// deciding rather than assuming. city/fauna-sky.js exempts the bats in words because a bat eight
// metres up cannot be touched by the tallest vehicle in the game, and reactions.js struck() is a
// FLAT test - it compares the car's footprint with an x,y and never looks at z - so a bird routed
// through knocked() at any height at all is knocked out of the sky by a car passing underneath it.
// That is why the skein of geese 26 m up calls s.box directly.
//
// The harrier is not that bird. Its whole identity is that it quarters LOW: its body is drawn
// between 2.10 and 3.00 m over the ground and the tip of a raised wing reaches 3.25 m, against a
// tallest drivable vehicle of about 3.3 m (city/fauna-birds.js measures the skein's 26 m as "eight
// times the height of the tallest thing you can drive", which is where that number comes from). So
// the harrier is in contested air ON PURPOSE - it is the one bird in this world a tanker can
// genuinely clip - and it goes through knocked() like everything else here. That is the honest
// answer and it is also the one tools/faunanan.mjs demands. Measured: 2,577 knock-downs from
// drivable ground across its 27 chunks, so this is not a theory.
//
// EACH MEMBER HAS ITS OWN knocked() KEY at its own drawn position, never one key for the group: a
// raft of nine coots keyed once at its centre would have eight metres of birds that a car sitting
// among them does not touch, which is the half-toppled sheep fault with more boxes.
//
// NOTHING HERE CALLS s.box DIRECTLY, so this file is not in the register in tools/drawn.mjs - that
// scan looks for the literal `s.box(` and finds none. Same as fauna-herds.js, fauna-water.js and
// seven others. Drawing through the handed-in put() is the reason, not an oversight.
//
// ----------------------------------------------------------------------------------------------
// HOW BIG THINGS ARE DRAWN HERE, lifted straight off fauna-insects.js rather than re-learnt the
// expensive way: NOTHING IS DRAWN SMALLER THAN ABOUT 0.2 M in its largest dimension, whatever the
// animal really measures, because at the thirty metres you see a bank from, anything under that is
// less than a pixel. A water vole is 20 cm nose to tail in life and is drawn at 34; a moorhen chick
// is 8 cm and is drawn at 20. The otter (1.1 m), the beaver (0.8 m), the bittern (0.75 m standing)
// and the harrier (1.35 m span) are all close to life size, because a wetland is full of animals
// that are genuinely big enough to see - which is exactly why this file could be ten real shapes
// where the insects had to be ten clouds and structures.
// ----------------------------------------------------------------------------------------------

// ---------------------------------------------------------------- where they are
//
// THE SINGLE MOST IMPORTANT LINE IN THIS FILE IS `!b.lake`, AND HERE IS WHAT IT COST TO FIND.
//
// city/streets.js, in the loop that paints everything alive within 125 m of you:
//
//     for(const {b,d} of nearby){
//       ...
//       if(b.hw||b.hw2||b.lake)continue          <-- line 306
//       ...
//       if(d<125&&this.count<4100)eventArt(this,g,b,n,ground)
//
// A CHUNK WITH b.lake SET NEVER REACHES eventArt, SO IT NEVER REACHES THE FAUNA CHAIN AT ALL. The
// whole of the 'Lake' zone has that flag - 170 chunks of 170 in +-26 of seed 413, measured - and so
// does 'The Sound' and 'Open ocean'. An animal placed there is drawn in exactly nobody's game.
//
// NOT ONE CHECK IN tools/ CAN SEE THIS, and that is the part worth writing down rather than the
// line number. faunasplit.mjs, faunanan.mjs, knockdown.mjs, nightlife.mjs and every sweep anybody
// writes call `fauna(...)` DIRECTLY on a chunk they stream themselves. They never go through
// streets.js, so they never meet line 306. The first draft of this file put eight of its ten animals
// in the 'Lake' zone, every check was green, faunasplit counted 49 chunks across the ten claims -
// and standing in the game at the exact coordinates of the bittern there was nothing there.
//
// It was found by standing there, and only by standing there: a headless browser, the real page, a
// probe run in the live game that asked the real `g.world.at()` for the real chunk and got
// `lake=YES` back. That is what "you looked at it in the game" is for.
//
// WHAT IS NOT FIXED HERE, said plainly rather than left to be discovered. The same line means the
// heron and the swan in city/fauna-water.js, the dragonflies in city/fauna-insects.js and the
// kingfisher in city/fauna-birds.js lose every 'Lake' chunk they are credited with, and so do the
// ducks still painted in happenings.js ("Ducks on the lake"). That is their files' business and a
// one-line change to a file five agents are working around, so it is reported rather than done.
//
// So: `ok()` excludes b.lake, and the zone list below is only zones the painter actually reaches.
//
// THE FRESHWATER ZONES, measured over +-60 of seed 413 (14,641 chunks) for exactly one reason: the
// near window is dominated by the one dead lake, and the question "where will a player meet this"
// has to be asked of the world rather than of the first 2,809 chunks of it. Chunks with a bank in
// them, after b.lake, b.hw and b.hw2 are taken out:
//
//   'Canal town'   87   a town built along a canal - the best water in the game for this file, and
//                       nothing else alive has a claim on it
//   'Grand canal'  72   and every one of those 72 has open water in it too
//   'River'        42   all 42, bank and open both
//   'Chocolate river' 24   the candy biome's river. fauna-water.js and fauna-insects.js both name it
//                       and so does this; the water test is what decides
//   'Oasis'        14 bank, 25 open, and 204 chunks of damp ground for the waders
//   'Twin Forks'    9   where the headwaters meet, up on the divide
//   'Copper Gorge'  9   IN, and it was out of the first draft. A rock gorge with fast water is not
//                       bittern country and I left it out on those grounds - which was a luxury
//                       affordable only while I thought I had 144 lake chunks. An otter belongs in
//                       a gorge anyway, and the margin test decides whether anything stands there
//   'Alder Lake'    6 bank, 9 open - a real lake that is NOT flagged b.lake, and is therefore drawn
//   'Copper Hollow' 4
//   'Cathedral Woods' 1, 'Glasswater Falls' 1   a stream under the redwoods, and the pool below the
//                       falls. Both named knowing they produce almost nothing
//   'Amber Falls'   0 bank and no surface()==='water' anywhere in the zone at all - its cascade is
//                       scenery, exactly as fauna-water.js records. It is in the list for the three
//                       birds below that want DAMP GROUND, which it has in quantity, and it is the
//                       commonest place in this world to meet the curlew
//   'Polder farm'   reclaimed marsh cut with ditches, which is where every wader here would be
//
// LEFT OUT, and the near misses are the part worth copying:
//   'Lake', 'The Sound', 'Open ocean'   b.lake. See above. 'Lake' alone is 170 chunks of water in
//                       the near world and this file cannot use one of them.
//   'Misty terraces' 27 bank, 'Stone bridge river' 12   both genuinely fresh, both standing water,
//                       and both the BAMBOO biome's. That biome has its own two animals and a tone
//                       of its own, and fauna-insects.js leaves it alone for the same reason. A
//                       paddy terrace is honestly good bittern ground and this is the one exclusion
//                       in the file I would argue with.
//   'Frozen river', 'Frozen lake'   ice.
//   'Bluewater Bay' 546, 'Breakwater' 35, 'Kestrel Coast' 10, 'Cypress Cliffs' 9, 'Port Luma' 7,
//                       'Juniper Point' 2, 'Pelican Bluffs' 2, 'Moss Landing' 2   SALT, every one.
//                       630 chunks of paintable waterline that this file does not touch. The coast
//                       has the pelican and the seal, and the open sea is another agent's.
const FRESH=['Lake','Grand canal','Canal town','River','Chocolate river','Alder Lake','Oasis',
 'Glasswater Falls','Amber Falls','Twin Forks','Copper Hollow','Copper Gorge','Cathedral Woods',
 'Polder farm']
// MARSH COUNTRY for the three that want damp OPEN ground rather than water: the freshwater zones
// that have a sky over them, plus the flat wet farmland. 'Fields' (282 paintable damp chunks in
// +-60) is medieval arable with wet headlands; 'Tulip fields' (210) and 'Windmills' are the polder
// country, which is drained marsh and still behaves like it.
//
// TWO OF THE FRESHWATER ZONES ARE SUBTRACTED AGAIN HERE, and the measurement is why. 'Cathedral
// Woods' and 'Copper Gorge' earn their place in FRESH on one stream bank and nine gorge banks - but
// between them they also hold 66 chunks of damp GROUND, and on the first measurement of this list
// they took four of the nine curlews and four of the ten lapwings in the near world. A curlew under
// the redwoods and a lapwing flock at the bottom of a rock gorge are both wrong in the same way:
// these three birds are birds of the OPEN, and the one thing a wood and a gorge have in common is
// that there is no horizon in either. The water's edge in them is still fine, so they stay in FRESH.
// 'Orchards' is out for the same reason with mud of its own - trees - and the bees and the storks
// are already there.
// 'Twin Forks' and 'Copper Hollow' JOINED THIS LIST AFTER A SCREENSHOT, not after a measurement,
// and that is the point of them being here. Both are 90% grass by surface() and both passed every
// test this file has; driven to, Twin Forks is a 57% GRADE of rock slabs and scattered conifers at
// 38 m with the snowline above it, and Copper Hollow is the same valley further down - they are the
// headwaters below Snowcap Divide (city/divide.js names them in that order), not marsh. Between
// them they were taking 15 of the 35 lapwing chunks, 10 of the 29 harriers and 5 of the 26 curlews.
// A flock of lapwings on a mountainside is the fireflies-over-the-dual-carriageway fault again: a
// surface test can tell you the ground is soft and cannot tell you the place is a cliff. They stay
// in FRESH, because a headwater pool is a perfectly good place for a grebe or a water vole and the
// gorge river is a good place for a mink - it is the three birds of the OPEN that do not belong.
const CLOSED=['Cathedral Woods','Copper Gorge','Twin Forks','Copper Hollow']
const WETLAND=[...FRESH.filter(z=>!CLOSED.includes(z)),'Fields','Tulip fields','Windmills']
// The flags, once, for all ten.
//   b.mil           the military ground
//   b.hw, b.hw2     both highway corridors - and streets.js skips those for the same reason, so
//                   this clause is belt and braces rather than news
//   b.trail         a hiking trail
// NOT b.over: on the north coast and through Canal town the road overlay is set on every chunk of
// the zone, so excluding it would delete those zones outright, and surface() consults that overlay
// itself, so the water and ground tests below already keep every animal off the tarmac. Both
// fauna-water.js and fauna-coast.js reach the same conclusion and record it; this is the precedent
// being followed, not a new argument.
const ok=b=>!b.mil&&!b.hw&&!b.hw2&&!b.trail
const marginal=b=>FRESH.includes(b.zone)&&ok(b)
const marshy=b=>WETLAND.includes(b.zone)&&ok(b)

// The ten, one residue of 13 each. See the table at the top of the file.
const minkHere=(b,n)=>marginal(b)&&n%13===1
const beaverHere=(b,n)=>marginal(b)&&n%13===5
const voleHere=(b,n)=>marginal(b)&&n%13===9
const moorhenHere=(b,n)=>marginal(b)&&n%13===10
const bitternHere=(b,n)=>marginal(b)&&n%13===3
const cootsHere=(b,n)=>marginal(b)&&n%13===7
const grebeHere=(b,n)=>marginal(b)&&n%13===11
const lapwingsHere=(b,n)=>marshy(b)&&n%13===0
const curlewHere=(b,n)=>marshy(b)&&n%13===8
const harrierHere=(b,n)=>marshy(b)&&n%13===4

// ---------------------------------------------------------------- where in the chunk
//
// ASK THE WORLD, NEVER TRUST AN OFFSET. This is the lesson fauna-insects.js paid for and wrote down,
// and it is the single most important line in this file: the bank is NOT at the chunk boundary. A
// lake holds its beach 13 m inside its block, the canal's channel is 18 m down the middle of 48, the
// oasis is a pond of radius 11 in the middle of one desert chunk, and half of a hillside chunk in
// this world is tarmac. An animal placed at `x+side*15, y+22` lands wherever that lands, and the
// fireflies of The Heights were hanging over four lanes of dual carriageway with every check in this
// repository green, because not one of them knows what is underneath an animal.
//
// So all three of these ask g.world.surface(x,y), and all three cache on the chunk - the shoreline
// does not move while a chunk is streamed, and finding a bank costs up to sixty surface() calls. It
// is not state in the sense the no-Math.random rule is about: each search is a pure function of the
// chunk and its hash and finds the same point every time the chunk streams back in. `false` is a
// real answer and is cached too.
const PROBE=[[1,0],[-1,0],[0,1],[0,-1]]

// 1. THE MARGIN: water with dry land within three and a half metres of it, which is the only
//    definition of "the water's edge" available in a world with no depth. Lifted in shape from
//    fauna-water.js heronAt, including the thing that file had to learn: it MARCHES OUT from each
//    water candidate to look for the bank, rather than asking whether the bank happens to be exactly
//    a stride away. The oasis is the proof - the band of water within one stride of its edge is 4%
//    of the chunk, so scattered candidates almost never land in it, and the heron got nothing there
//    until it marched. Returns the LAST WET STEP, and the direction the dry land lies in, so an
//    animal can be put in the water, on the bank, or straddling the line between them.
function marginAt(g,b,n){
 if(b.marshEdge!==undefined)return b.marshEdge
 b.marshEdge=false
 if(!g.world?.surface)return false
 for(let k=0;k<12;k++){
  const a=b.x+4+((n*7+k*37)%40), v=b.y+4+((n*13+k*23)%40)
  if(g.world.surface(a,v)!=='water')continue
  for(const [dx,dy] of PROBE){
   for(let m=1;m<=6;m++){
    if(g.world.surface(a+dx*m*.6,v+dy*m*.6)==='water')continue
    const back=m-1
    b.marshEdge={a:a+dx*back*.6, v:v+dy*back*.6, dx, dy}
    return b.marshEdge
   }
  }
 }
 return b.marshEdge
}

// 2. OPEN WATER: a point with three metres of water all round it, which is what keeps the raft and
//    the diver out on the surface instead of nosing the bank where everything else in this file is.
//    Same shape and same reason as fauna-water.js swanAt.
function openAt(g,b,n){
 if(b.marshOpen!==undefined)return b.marshOpen
 b.marshOpen=false
 if(!g.world?.surface)return false
 for(let k=0;k<12;k++){
  const a=b.x+6+((n*11+k*29)%36), v=b.y+6+((n*5+k*31)%36)
  if(g.world.surface(a,v)!=='water')continue
  let clear=true
  for(const [dx,dy] of [[3,0],[-3,0],[0,3],[0,-3]])
   if(g.world.surface(a+dx,v+dy)!=='water'){clear=false;break}
  if(clear){b.marshOpen={a,v};return b.marshOpen}
 }
 return b.marshOpen
}

// 3. DAMP GROUND: somewhere a wader can stand. An ALLOWLIST, not a denylist, for the reason
//    fauna-insects.js gives: there are five natural surfaces and twenty made ones, the made list
//    grows every time somebody adds a landmark, and a denylist that falls behind puts a curlew on a
//    racetrack. 'mud' first in the list because it is what these three birds are actually for, but
//    grass and sand count - a lapwing flock on a lake beach is a lapwing flock.
const DAMP=['mud','grass','sand']
function dampAt(g,b,n){
 if(b.marshDamp!==undefined)return b.marshDamp
 b.marshDamp=false
 // no world to ask (a stub harness): the middle of the chunk, so a check is never silently empty
 if(!g.world?.surface){b.marshDamp={a:b.x+24,v:b.y+24};return b.marshDamp}
 for(let k=0;k<14;k++){
  const a=b.x+7+((n*11+k*29)%34), v=b.y+7+((n*17+k*41)%34)
  if(!DAMP.includes(g.world.surface(a,v)))continue
  b.marshDamp={a,v}
  return b.marshDamp
 }
 return b.marshDamp
}

// 4. HOW FAR AN ANIMAL MAY WALK OR SWIM FROM ITS OWN SPOT, and this is not an optional refinement.
//
// Finding one good point is not the same as placing an animal. Five of these ten MOVE - the otter
// swims along the bank, the moorhen works a beat, the curlew paces twelve metres of mud - and a run
// measured from a good point lands wherever it lands. MEASURED IN THE GAME BEFORE THIS EXISTED: a
// lapwing flock in a Windmills chunk had its centre of mass on TARMAC, because the flock spreads
// nine metres either side of its damp point and half that chunk is road. That is exactly the fault
// city/fauna-insects.js records about the fireflies of The Heights, and it is as invisible to every
// check here as it was there - faunasplit counts boxes, knockdown reads the source, and not one of
// them knows what is underneath an animal.
//
// So an animal that travels asks HOW FAR IT MAY GO before it goes: the longest half-run, out of six
// metres down to one, whose two ends are both on ground it belongs on. Nought is a real answer and
// means it stands still, which is right - a curlew on a two-metre spit of mud does not pace.
//
// ONE CACHE SLOT FOR ALL FIVE, and that is safe for exactly one reason: the ten animals here are on
// ten distinct residues of 13, so no chunk is ever claimed by two of them, so no chunk ever asks
// this question twice with different arguments. If anybody ever puts two of these on one residue,
// b.marshRun is the first thing that breaks and it will break silently.
const REACHES=[6,4,2.5,1.2]
function reachOf(g,b,ax,ay,a,v,test){
 if(b.marshRun!==undefined)return b.marshRun
 b.marshRun=REACHES[0]
 if(!g.world?.surface)return b.marshRun
 for(const r of REACHES)
  if(test(g.world.surface(a+ax*r,v+ay*r))&&test(g.world.surface(a-ax*r,v-ay*r))){b.marshRun=r;return r}
 b.marshRun=0
 return 0
}
const isWater=su=>su==='water'
const isDamp=su=>DAMP.includes(su)
const isEither=su=>su==='water'||DAMP.includes(su)

// ---------------------------------------------------------------- the colours
//
// A WETLAND IS BROWN, BLACK AND WHITE, and that is a problem rather than a palette: brown on brown
// mud reads as nothing at all. So every animal here carries ONE high-contrast mark and it is always
// the mark the bird is identified by in life - the moorhen's red shield, the coot's white face, the
// lapwing's white belly, the bittern's pale throat stripe. At thirty metres that mark is the animal.
//
// None of the five colours tools/ducks.mjs keys the ducks on is used (0x6b5540, 0x1f4a32, 0xf2efe6,
// 0xdfeef2, 0xcfe4ea), none of the four tools/dolphins.mjs keys the pod on, and not the kingfisher's
// 0x1397d4 - so every one of those checks goes on measuring what it was measuring.
const MINK=0x3d2b1e, MINKPALE=0x8f7d66, MINKWET=0x241a12
const BEAVER=0x5a3b24, BEAVERTAIL=0x2b231d, STICK=0x7a6243, STICKPALE=0x9b8460, STILL=0xc9dde2
const VOLE=0x57432e, VOLEPALE=0x8f7a5e, RING=0xcfe0e4
const HEN=0x23262b, SHIELD=0xcc3822, HENPALE=0xf4f1e7, LEGGREEN=0xa5b24e
const COOT=0x1d2024, COOTFACE=0xf2f0e6, COOTWAKE=0xd6e6ea
const GREBE=0x3b3024, GREBECAP=0x1b1713, GREBEPALE=0xe8e2d2, GREBERUST=0xa8552c
const BITTERN=0xa8884d, BITTERNBAR=0x5c4624, BITTERNPALE=0xe3d8b4, REED=0x8f9456, REEDHEAD=0xb0a070
const LAPWING=0x1f2b2a, LAPWINGGLOSS=0x2c4a3c, LAPWINGPALE=0xf5f3ea, CREST=0x16191c, RUST=0xb0763f
const CURLEW=0x9b835d, CURLEWBAR=0x6a563a, CURLEWPALE=0xded2b6, BILLDARK=0x2e261e
const HARRIER=0x6b5436, HARRIERPALE=0xc4ae82, HARRIERHEAD=0xe6dcc0, HARRIERTIP=0x2c241b
const LEGDARK=0x3a332b

// CLAIMS: mink beaverDam waterVole moorhen bittern coots grebe lapwings curlew marshHarrier
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true - tools/faunasplit.mjs counts per claim, and
// a boolean cannot tell it whether a claim ever put a box anywhere.
//
// NOTHING IS CLAIMED THAT IS NOT DRAWN, with one deliberate exception. The chain stops at the first
// painter that returns a name, so a painter that claims a chunk and draws nothing in it kills that
// chunk for everybody after it. This one returns false wherever the PLACE does not exist - no water,
// no bank, no damp ground - so a chunk it cannot use is left for the rest of the chain. The
// exception is the grebe, which is UNDER WATER for four seconds in every fourteen and draws nothing
// at all while it is: that is the phase-gating faunasplit.mjs explicitly allows, and it is harmless
// here because wetlandFauna is the LAST link in CHAIN - there is nobody after it to starve.
//
// ----------------------------------------------------------------------------------------------
// WHY NOT ONE BOX IN THIS FILE IS ROTATED, AND THE TRAP THAT DECIDED IT. Found by reading
// happenings.js, and nothing in tools/ can see it.
//
// s.box takes an EIGHTH argument, a yaw, and city/fauna-birds.js turns every goose with it. This
// file cannot, because it never touches s.box. happenings.js hands every fauna painter
//
//   const plain=(bx,by,bz,w,l,d,col)=>s.box(bx,by,bz,w,l,d,col)
//
// which has seven parameters and drops the eighth on the floor, and the put() that knocked() returns
// has seven too. An animal built on yaw is therefore drawn SQUARE ON in the game - and every check
// rig in tools/ writes its stand-in as `const plain=(...a)=>s.box(...a)`, which passes the yaw
// straight through. So a rotated animal measures perfectly in faunasplit, faunanan, knockdown and
// every sweep anybody writes, and is wrong in the one place that matters. The first draft of this
// file was built that way and all ten animals were turned the wrong way in the game.
//
// So every animal here faces one of the FOUR AXIS DIRECTIONS, and instead of being turned it has its
// width and its length swapped. `lay` is that swap and it is the only drawing call below:
//
//   across  shoulder to shoulder            along  nose to tail
//
// marginAt's (dx,dy) is already one of the four - it is a PROBE step - so everything on the water's
// edge gets its facing for free. The four that have no bank to take it from (the coots, the grebe,
// the lapwings, the harrier) pick one of the four off the chunk hash, which is also what keeps a
// raft of coots from being nine birds all pointing the same way.
export function wetlandFauna({s,g,b,n,G,t,x,y,plain,knocked,mod}){
 const thin=!!s.sky?.reduce                    // fewer bodies on the low detail setting
 // one helper for all ten: this member's own put, keyed to this member's own drawn position, so a
 // car in the middle of a group takes down the part of it that it is in.
 const at=(key,a,v)=>knocked(s,g,b.id+'/'+key,a,v,G(g.seed,a,v))||plain
 // and the only drawing call: one box in the animal's own frame, with no yaw. See above.
 const lay=(put,ax,a,v,z,across,along,hh,col)=>put(a,v,z,ax?along:across,ax?across:along,hh,col)
 // the four facings, for the animals that have no bank to take one from
 const AXES=[[0,1],[1,0],[0,-1],[-1,0]]

 if(minkHere(b,n)){
  // WHAT THE PLAYER SEES: a dark wet back, a blunt head and a thick tail sculling along the edge of
  // the water with a widening V of pale wake behind it - AND NO LEGS ANYWHERE, because you cannot see
  // a swimming mustelid's legs. Every twenty-two seconds it climbs out onto the mud, sits up on its
  // haunches with the water running off it, and slides back in. THE LEGS ARE THE TELL: on the bank it
  // has four of them and a belly you can see under it, in the water it has none at all, and it is the
  // same animal. That is this whole file's idea in one claim - the waterline is doing the drawing.
  //
  // THIS WAS AN OTTER AND IT IS A MINK NOW, and the reason belongs here rather than tidied away.
  // city/fauna-small.js landed an otter the same night this file landed one, and tools/faunasplit.mjs
  // refuses a name claimed twice - rightly, because the chain asks files in order and the loser
  // silently never draws again. That file's otter is a BANK otter and says so: three humps nose to
  // tail going down a slide with a fourth periscoping behind, 28 chunks of it, and it was there
  // first. Mine is the animal IN the water - one body, no legs, a wake - which is a different reading
  // of a different habit, so it did not want deleting, it wanted its own name.
  //
  // A mink is what that animal is. It is the mustelid you actually meet on a canal, it swims where an
  // otter hauls out, and it is two thirds the size - which is why every dimension below was scaled by
  // 0.68 rather than left alone. Two brown mustelids at the same size would have been the collision
  // again with no check able to see it; at 0.68 the family of three humps on a bank and the one low
  // back crossing a canal are told apart by size as well as by behaviour.
  // MEASURED over +-60 of seed 413 (14,641 chunks), after the rest of the chain has taken what it
  // wants: 7 chunks - Lake 5, Canal town 2 - at 7 boxes in the water and 9 on the bank, and they are
  // a different seven. Residue 1 is unchanged, so these are the chunks the
  // otter had plus the lake water that opened up when streets.js stopped skipping it.
  const m=marginAt(g,b,n)
  if(!m)return false
  // THE CYCLE, off g.t alone and nothing else - see the note at the top about why there is no flee
  // anywhere in this file. 22 s: 16 swimming, 2 climbing out, 4 up on the bank.
  const cyc=mod(t+n%22,22)
  const land=cyc>16
  // ALONG the waterline, not across it: the margin is a line, and an animal swimming along it stays
  // in water the whole way where one crossing it is beached inside a second.
  const px=-m.dy, py=m.dx
  // and only as far along it as there IS water: see reachOf above for what that cost in Windmills
  const run=Math.sin(cyc*.21+n%7)*reachOf(g,b,px,py,m.a,m.v,isWater)
  // which way it is actually travelling - the derivative of its own run, so the head leads
  const dir=Math.cos(cyc*.21+n%7)>=0?1:-1
  const fx=px*dir, fy=py*dir, AX=fx!==0
  // on the bank it is a metre and a half in from the last wet step, which is dry by construction:
  // marginAt marched outwards until surface() stopped saying water.
  const inland=land?Math.min(1,(cyc-16)/2)*1.5:0
  const a=m.a+px*run-m.dx*inland, v=m.v+py*run-m.dy*inland
  const h=G(g.seed,a,v)
  const put=at('mink',a,v)
  const down=put!==plain
  if(land){
   const rear=Math.max(0,Math.sin((cyc-16)*.9))        // 0 flat out, 1 sitting up on its haunches
   const bz=h+.15+rear*.2
   lay(put,AX,a,v,bz,.23,.68,.2,MINK)                                    // the long low body
   lay(put,AX,a+fx*.45,v+fy*.45,bz+.07+rear*.23,.18,.2,.16,MINK)         // the head, lifted when up
   lay(put,AX,a+fx*.58,v+fy*.58,bz+.04+rear*.23,.14,.1,.1,MINKPALE)      // pale muzzle, out in front
   lay(put,AX,a-fx*.46,v-fy*.46,h+.1,.16,.45,.11,MINKWET)                // the thick tapering tail
   // THE FOUR LEGS, which only exist ON THE BANK - and `land` is a function of the clock, never of
   // whether a car has hit it, so they are drawn in both states and only their POSE changes. They
   // used to sit inside `if(!down)`, which meant a mink run over on the mud lost four of its eight
   // body boxes the instant it was hit: being run over SHRANK it instead of flattening it. The same
   // fault as the swan's raised wings and that other otter's throat and forepaws, and
   // tools/faunanan.mjs refuses it now. Knocked, they splay - wider, flatter, still there.
   for(const d of [-1,1])for(const f of [-.2,.2])
    lay(put,AX,a+fx*f-fy*d*(down?.19:.14),v+fy*f+fx*d*(down?.19:.14),
     h+(down?.05:.07),.1,.11,down?.08:.14,MINK)
   lay(put,AX,a,v,h+.02,.41,.95,.03,RING)                                // wet mud under it
  }else{
   // IN THE WATER. The back box is 0.12 m deep where the same animal on the bank is 0.2, because
   // most of it is under a surface that does not part.
   const roll=Math.sin(t*1.6+n%5)*.03
   lay(put,AX,a,v,h+.08+roll,.2,.61,.12,MINKWET)                         // the back, barely proud
   lay(put,AX,a+fx*.42,v+fy*.42,h+.12+roll,.18,.23,.14,MINK)             // the head, held up
   lay(put,AX,a+fx*.57,v+fy*.57,h+.1+roll,.14,.1,.08,MINKPALE)           // the pale throat
   lay(put,AX,a-fx*.45,v-fy*.45,h+.05,.12,.34,.07,MINKWET)               // the tail, just under
   // THE WAKE, and on a swimming otter it is most of what you read at speed. It stops at the bank:
   // a pale flat mark lying on grass is a plank, which is the fault tools/waterbirds.mjs found
   // behind the swan and fauna-water.js records.
   // THE WAKE IS COLLAPSED, NOT SKIPPED, and that distinction cost two more claims before I believed
   // it. A wake is not anatomy and it is right that it stops when the animal does - a mink that has
   // been run over is not making one - and tools/faunanan.mjs tells the two apart by SHAPE rather
   // than by a list of names: a sheet under 5 cm thick lying within 10 cm of the STANDING animal's
   // floor is a surface effect and is allowed to vanish.
   //
   // "The floor" is the lowest box of the whole claim, and for a group spread over twenty metres of
   // rolling ground that is one number for animals standing at different heights. Measured: the
   // coots lost four boxes and the grebe one, because the wake of a bird on higher ground sits more
   // than 10 cm above the raft's lowest point, so it was being read as a body part and skipping it
   // looked like losing a limb. Nothing was wrong with the animal; the shape test simply cannot see
   // a surface effect that is not at the surface it was measured from.
   //
   // So nothing here is skipped. The box is always emitted and shrunk to 4 cm when the animal is
   // down, which is the discipline city/fauna-small.js writes up for its otter's ripple: a painter
   // emits the same boxes in the same order every frame, and what changes is their size and place.
   // It also keeps the emission ORDER stable, which the index pairing in every one of these checks
   // depends on - one omitted box shifts every later one and misaligns the whole comparison.
   for(let k=1;k<=3;k++){
    const wa=a-fx*(.8+k*.62), wv=v-fy*(.8+k*.62)
    if(g.world?.surface&&g.world.surface(wa,wv)!=='water')break
    lay(put,AX,wa,wv,h+.03,down?.04:.18+k*.2,down?.04:.4,.03,RING)
   }
  }
  return 'mink'
 }

 if(beaverHere(b,n)){
  // WHAT THE PLAYER SEES: A WALL. A low ragged dam of sticks shoved right across the water with three
  // stakes standing proud of it and flat pale water held up behind it - and it is THE ONLY STRAIGHT
  // LINE IN A WETLAND, which is why you see it from further off than any animal in this file. The
  // beaver is the small dark thing towing a branch towards it, and you notice the branch first,
  // because a stick travelling across water under its own power is not a thing anything else in this
  // game does.
  //
  // THE DAM IS THE POINT AND IT IS WHY THIS CLAIM EXISTS AT ALL. An animal you cannot see is not an
  // animal; a structure is there at every hour, from every angle, whether or not the beaver is up.
  // The bee hive and the lamp post in fauna-insects.js are the same argument and that file says so.
  // MEASURED, +-60: 7 chunks - Lake 2, Chocolate river 2, Grand canal 1, Copper Gorge 1, Alder
  // Lake 1 - at 12 to 18 boxes (the beaver is out of the chunk for part of its run; the dam is not).
  const m=marginAt(g,b,n)
  if(!m)return false
  // the dam lies ALONG the bank line and across the water, with its ends in the mud, which is how a
  // dam lies. (px,py) is that line; m.dx,m.dy is the way the dry land is.
  const px=-m.dy, py=m.dx, DX=px!==0
  const h=G(g.seed,m.a,m.v)
  // SEVEN STICKS, AND THEY POINT UPSTREAM, NOT ALONG THE DAM. That is how a beaver builds and it is
  // also the only way this draws: sticks laid end to end along the dam line overlap each other by
  // two thirds of their length, so the short ones have their centres inside the long ones and A BOX
  // WHOSE CENTRE IS INSIDE ANOTHER BOX IS NEVER DRAWN - six of the seven courses were invisible in
  // the first version and the dam was one smooth kerb. Turned ninety degrees they are 0.52 m wide on
  // a 0.62 m pitch, so every one of them is its own object with a gap either side, and the ragged
  // edge comes from their LENGTHS instead, which is where a real dam's raggedness is anyway.
  for(let k=0;k<7;k++){
   const off=((n*13+k*29)%7-3)*.14
   const a=m.a+px*(k*.62-1.86)-m.dx*off, v=m.v+py*(k*.62-1.86)-m.dy*off
   lay(at('dam'+k,a,v),m.dx!==0,a,v,h+.14+((n+k*5)%3)*.07,.52,1.5+((n*7+k*11)%5)*.16,.26,
    k%3===1?STICKPALE:STICK)
  }
  // three stakes out of the top of it, which is what stops it reading as one dropped log
  for(let k=0;k<3;k++){
   const a=m.a+px*(k*1.7-1.7), v=m.v+py*(k*1.7-1.7)
   lay(at('stake'+k,a,v),DX,a,v,h+.52,.14,.14,.68,STICK)
  }
  // THE POND ABOVE IT: two flat pale marks on the upstream side. The water a dam makes is flatter and
  // brighter than the water below it, and that difference is half of what says the thing is holding
  // something back rather than lying in the mud. They stop where the water does.
  for(let k=1;k<=2;k++){
   const sa=m.a-m.dx*k*1.9, sv=m.v-m.dy*k*1.9
   if(g.world?.surface&&g.world.surface(sa,sv)!=='water')break
   lay(at('pond'+k,sa,sv),DX,sa,sv,h+.02,1.6,6.4,.03,STILL)
  }
  // THE BEAVER, towing its branch in towards the dam over 24 s, drawn at the waterline the way the
  // otter is: a back, a head, a flat tail and no legs.
  const cyc=mod(t*.5+n%24,24)
  const near=Math.abs(cyc-12)/12                    // 0 at the dam, 1 away at the far end
  const bx=-m.dx, by=-m.dy, BX=bx!==0               // facing out from the land, i.e. at the water
  // IT STOPS THREE METRES SHORT, and that is a drawing constraint rather than animal behaviour: the
  // branch is held 1.6 m out in front, so a beaver that swims right up to its own dam puts the
  // branch's centre inside a dam stick and the branch - the thing you actually read - is not drawn.
  // 3.4 m out leaves the branch clear of the longest stick with its nudge, measured.
  const ba=m.a+px*(near*9-4.5)-m.dx*(3.4+near*3.2)
  const bv=m.v+py*(near*9-4.5)-m.dy*(3.4+near*3.2)
  if(!g.world?.surface||g.world.surface(ba,bv)==='water'){
   const bput=at('beaver',ba,bv)
   const bdown=bput!==plain
   const swim=Math.sin(t*2.2+n%9)*.025
   lay(bput,BX,ba,bv,h+.12+swim,.34,.72,.2,BEAVER)                      // the back
   lay(bput,BX,ba-bx*.56,bv-by*.56,h+.17+swim,.26,.26,.2,BEAVER)        // the blunt head
   lay(bput,BX,ba+bx*.56,bv+by*.56,h+.06,.3,.42,.07,BEAVERTAIL)         // the flat paddle tail
   // THE BRANCH, held out ahead and swinging as it swims - which is the thing you actually read.
   // Set well clear of the head: a box with another box's centre inside it never draws that box.
   // AND IT KEEPS HOLD OF IT WHEN IT IS HIT. The branch sat inside `if(!bdown)`, so a beaver run
   // over dropped the one box you actually read it by - out of existence, not into the water. A
   // 1.5 m stick 0.14 m thick is nothing like a wake, so faunanan counts it as the body part it
   // visually is. Knocked, it swings round beside the animal instead of out in front.
   const wag=bdown?1.5:Math.sin(t*1.7+n%6)*.3
   lay(bput,BX,ba-bx*(bdown?.2:1.6)-by*wag,bv-by*(bdown?.2:1.6)+bx*wag,h+.1,.16,1.5,.14,STICKPALE)
   // collapsed, not skipped - see the mink's wake above for the measurement that settled this
   for(let k=1;k<=2;k++){
    const wa=ba+bx*(.9+k*.8), wv=bv+by*(.9+k*.8)
    if(g.world?.surface&&g.world.surface(wa,wv)!=='water')break
    // 0.06 and not 0.03: the beaver swims over its own pond film, and two 3 cm plates at the same
    // height are one plate with the smaller one lost inside it.
    lay(bput,BX,wa,wv,h+.06,bdown?.04:.3+k*.3,bdown?.04:.6,.03,RING)
   }
  }
  return 'beaverDam'
 }

 if(voleHere(b,n)){
  // WHAT THE PLAYER SEES: a small dark lump sitting on the mud right at the waterline with something
  // in its paws, its head working - and then a PLOP. The lump is gone, three rings spread out from
  // where it was, and then for two and a half seconds there is nothing there at all. THE VANISHING IS
  // THE ANIMAL. It is the only thing in this game that goes from present to absent and leaves a mark
  // behind, and that mark is what makes you certain you saw something.
  //
  // 20 cm nose to tail in life and drawn at 34, per the size note at the top. At life size it was a
  // speck; at this size it is a thing you can pick out against pale mud at thirty metres.
  // MEASURED, +-60: 8 chunks - Lake 2, Grand canal 2, and one each in Twin Forks, Copper Gorge,
  // Alder Lake and Canal town. FOUR boxes while it sits, which is the fewest of any claim in the
  // whole fauna chain bar the dung beetle and deliberately so - one vole is one vole - then eight for
  // the rings, and then none at all.
  const m=marginAt(g,b,n)
  if(!m)return false
  // ON the line: half a metre in from the last wet step, so the water is at its feet, which is the
  // only place a water vole ever is. It faces the water, which is the way it will go.
  const a=m.a-m.dx*.55, v=m.v-m.dy*.55
  const fx=-m.dx, fy=-m.dy, AX=fx!==0
  const h=G(g.seed,a,v)
  // 11 s: 7 sitting, 1.6 s of rings, 2.4 s of nothing. Off g.t alone.
  const cyc=mod(t+n%11,11)
  if(cyc<7){
   const put=at('vole',a,v)
   const chew=Math.sin(t*6.1+n%5)*.015            // its head works, the only motion a sitting vole has
   lay(put,AX,a,v,h+.16,.26,.34,.26,VOLE)                            // the round body
   lay(put,AX,a+fx*.26,v+fy*.26,h+.28+chew,.2,.2,.18,VOLE)           // the blunt head
   lay(put,AX,a+fx*.44,v+fy*.44,h+.25+chew,.14,.12,.1,VOLEPALE)      // the pale muzzle, out in front
   lay(put,AX,a-fx*.3,v-fy*.3,h+.1,.1,.3,.08,VOLEPALE)               // the short furred tail
  }else if(cyc<8.6){
   // THE RINGS, out in the water from where it was sitting. Tight and bright, then spreading, which
   // is the whole of a plop.
   // A RING IS FOUR BARS, NOT A DISC, and that is not a stylistic choice. Concentric flat plates
   // bury each other by definition - the small one's centre is inside the big one, so it is never
   // drawn, and three plates render as one - which is what the first version of this did. Four thin
   // bars round a square leave the middle empty, so the second ring is visible INSIDE the first,
   // which is the only way a spreading ripple reads at all.
   const age=(cyc-7)/1.6
   const ra=m.a+m.dx*.2, rv=m.v+m.dy*.2
   const rh=G(g.seed,ra,rv)+.03
   for(let k=0;k<2;k++){
    const r=.35+age*1.6+k*.65
    if(r>2.6)continue
    const put=at('ring'+k,ra,rv)
    for(const d of [-1,1]){
     put(ra+d*r,rv,rh,.16,r*2,.03,RING)
     put(ra,rv+d*r,rh,r*2,.16,.03,RING)
    }
   }
  }
  // cyc >= 8.6: NOTHING. Two and a half seconds of empty mud, which is the point of the animal.
  //
  // AND THAT WAS CHECKED RATHER THAN TAKEN ON TRUST, because a claim that draws nothing for part of
  // its cycle is usually a bug: knocked() is only ever asked about an animal that is being DRAWN, so
  // an animal that is not drawn has no key recorded, a car cannot hit it, and it comes back standing
  // out of a group a car has flattened. That is city/fauna-arctic.js's lemmings, and thirteen claims
  // across the chain were fixed for it. THIS ONE IS RIGHT, and for reasons that are its own:
  //
  //  * THE VOLE IS KEYED AND HITTABLE FOR THE SEVEN SECONDS IT IS SITTING, which is 64% of its cycle
  //    and is the only part of it a car could ever reach - 395 hits in the sweep at the top of this
  //    file. Nothing is lost by not being keyed while it is under the water.
  //  * IT LEAVES A MARK. The whole point of the fault is an animal that is STILL THERE and not drawn;
  //    this one is gone, and the three rings say so. An animal that vanishes and leaves evidence is
  //    the opposite of one that is quietly skipped.
  //  * THE CHUNK IS STILL THE VOLE'S - it returns 'waterVole' in every branch, so nothing after this
  //    file in city/fauna.js's chain can take the bank while the vole is under. (It would not matter
  //    here, since wetlandFauna is last, but it is why this is safe and the beaver's gate in
  //    city/fauna-small.js was not: that one returned false and the bank turned into a grebe.)
  return 'waterVole'
 }

 if(moorhenHere(b,n)){
  // WHAT THE PLAYER SEES: a black bird with a bright red blaze on the front of its face picking along
  // the very edge of the water, and behind it FOUR BLACK BALLS in a line, each one weaving a little
  // off the line of the one in front so the whole string snakes. The chicks are what you read and
  // they are what says this is not a duck: ducklings are pale and travel in a raft, these are soot
  // black and travel in single file. The white flick under the tail is the other half of it - a
  // moorhen flicks it every couple of seconds, and it is the only white on a black bird on dark water.
  // MEASURED, +-60: 11 chunks - Canal town 5, Lake 4, Copper Gorge 1, Chocolate river 1 - at 15
  // boxes. It was on residue 2 to begin with and drew in THREE chunks of the whole world; moving it
  // to residue 10, which has three times the bank on it, trebled that without changing a line of the
  // animal. The residue table at the top of the file is why that was a two-minute fix and not a
  // guess, and it is why the grebe's move later was another one.
  const m=marginAt(g,b,n)
  if(!m)return false
  const px=-m.dy, py=m.dx                        // along the waterline
  // the hen works up and down a beat, half in and half out of the water - and no further along the
  // bank than there IS bank, which reachOf settles once per chunk
  const run=Math.sin(t*.22+n%13)*reachOf(g,b,px,py,m.a,m.v,isEither)*.75
  const dir=Math.cos(t*.22+n%13)>=0?1:-1
  const fx=px*dir, fy=py*dir, AX=fx!==0
  const ha=m.a+px*run-m.dx*.25, hv=m.v+py*run-m.dy*.25
  const h=G(g.seed,ha,hv)
  const put=at('hen',ha,hv)
  const down=put!==plain
  const bob=Math.sin(t*2.4+n%7)*.03               // the head-nodding walk, which is a moorhen
  lay(put,AX,ha,hv,h+.2,.26,.44,.28,HEN)                                   // the body
  lay(put,AX,ha+fx*.27,hv+fy*.27,h+.36+bob,.16,.16,.2,HEN)                 // the neck
  lay(put,AX,ha+fx*.43,hv+fy*.43,h+.47+bob,.17,.2,.16,HEN)                 // the head
  lay(put,AX,ha+fx*.6,hv+fy*.6,h+.46+bob,.1,.16,.12,SHIELD)                // THE RED SHIELD AND BILL
  // the white undertail, flicked. Two thirds of the time it is tucked flat; when it goes up it is
  // twice the size, which at thirty metres is a white spark appearing on a black bird.
  // 0.26 and 0.12, not 0.30 and 0.14, and the reason only appeared when the checks were given REAL
  // GROUND instead of a four-metre sine hill. On a slope the chicks sit at their own terrain height
  // rather than the hen's, and the first chick's red bill was ending up inside this white undertail
  // - two samples in sixty-nine, and invisible on flat test ground. The undertail is shorter and the
  // chicks trail further back; between them there is 10 cm of daylight on the worst slope measured.
  const flick=Math.max(0,Math.sin(t*1.3+n%9)-.6)*2.5
  lay(put,AX,ha-fx*.26,hv-fy*.26,h+.28+flick*.12,.18,.12,.1+flick*.12,HENPALE)
  // THE HUGE GREEN LEGS, drawn whether it is up or down. They are half of why a moorhen reads as a
  // rail rather than a duck, and they used to be inside `if(!down)`: run the bird over and two of its
  // seven body boxes stopped existing. Knocked they fold under it, which is where a bird's legs go.
  for(const d of [-1,1])
   lay(put,AX,ha-fy*d*(down?.08:.17),hv+fx*d*(down?.08:.17),h+(down?.04:.06),
    .07,down?.16:.26,down?.08:.12,LEGGREEN)
  // THE CHICKS, astern in a line, each lagging further back and weaving wider. 8 cm in life, drawn at
  // 20, per the size note - at life size there was nothing there at all.
  const chicks=thin?3:4
  for(let i=0;i<chicks;i++){
   const lag=(i+1)*.58
   const weave=Math.sin(t*1.9-lag*1.7+n%5)*.16
   const a=ha-fx*lag-fy*weave, v=hv-fy*lag+fx*weave
   if(g.world?.surface){
    const su=g.world.surface(a,v)
    if(su!=='water'&&!DAMP.includes(su))continue
   }
   const cput=at('chick'+i,a,v)
   const ch=G(g.seed,a,v)
   lay(cput,AX,a,v,ch+.14,.2,.22,.2,HEN)
   lay(cput,AX,a+fx*.16,v+fy*.16,ch+.16,.1,.1,.08,SHIELD)                  // a red speck of a bill
  }
  return 'moorhen'
 }

 if(bitternHere(b,n)){
  // WHAT THE PLAYER SEES: a reed bed - nine pale brown stems standing in the shallows - AND ONE STEM
  // THAT IS WRONG. It is fatter than the others, it has a dark bar down the front of it instead of
  // being plain, and there is a bill on top of it pointing dead straight up at the sky. The bird is a
  // vertical streak among vertical streaks and the only reason you resolve it is that it is the
  // thickest one.
  //
  // AND IT SWAYS WITH THE REEDS. The same frequency, the same phase and the same amplitude as the
  // stems around it - one number, `sway`, used eleven times - which is exactly what a bittern does in
  // life and is the only camouflage in this game that is modelled rather than described. Stop the car
  // and watch it and you will lose it again.
  //
  // THE REEDS ARE PART OF THE CLAIM, not scenery borrowed from another file. A vertical streak
  // against open water is a post; against nine other verticals it is a bittern. They also give the
  // claim something a car demolishes, and when they go down the bird goes down with them - a bird
  // standing bolt upright in a flattened reed bed is worse than either half of that.
  // MEASURED, +-60: 3 chunks - Lake 2, Canal town 1 - at 22 to 24 boxes, which is eight or nine
  // reeds and one bird, so the reeds are two thirds of the claim. The thinnest claim in the file by
  // some way, and residue 3 is why: four chunks of bank in the whole sweep is what that residue has,
  // and the big mammals arriving in the chain took one of them. They are not
  // decoration; see above. This is the thinnest claim in the file and residue 3 is the reason - four
  // chunks of bank in the whole sweep is what that residue has.
  const m=marginAt(g,b,n)
  if(!m)return false
  const px=-m.dy, py=m.dx
  // the sway, shared by every stem and by the bird. This is the joke, so it is one function.
  const sway=p=>Math.sin(t*.9+p)*.09
  const base=n%17
  // WHERE THE BIRD STANDS IS DECIDED FIRST, and then no reed is allowed to stand there. A reed stem
  // is 1.1 m tall and 0.1 m square and the bird's body is 0.26 by 0.22 - so a stem that lands on the
  // bird has its centre inside that body and IS NOT DRAWN, which cost a reed in a quarter of the
  // samples before this guard. Worse than losing the reed: the bird is identified by being the
  // thickest stem in a row of thin ones, so the row has to actually be there.
  const bia=m.a+px*(((n%5)-2)*.3+.15), biv=m.v+py*(((n%5)-2)*.3+.15)
  for(let k=0;k<9;k++){
   const off=((n*11+k*23)%13-6)*.3
   const back=((n*7+k*31)%9)*.22
   const a=m.a+px*off+m.dx*(.2-back*.3), v=m.v+py*off+m.dy*(.2-back*.3)
   if(Math.abs(a-bia)<.4&&Math.abs(v-biv)<.4)continue
   if(g.world?.surface){
    const su=g.world.surface(a,v)
    if(su!=='water'&&!DAMP.includes(su))continue
   }
   const hh=G(g.seed,a,v)
   const put=at('reed'+k,a,v)
   const tall=1.1+((n*5+k*13)%5)*.16
   const lean=sway(base+k*.7)*tall
   // a stem is square in plan, so it needs no facing - it leans by being DRAWN leaning, which in a
   // world with no yaw means its top is offset from its foot.
   put(a+px*lean*.5,v+py*lean*.5,hh+tall/2,.1,.1,tall,REED)
   put(a+px*lean,v+py*lean,hh+tall+.14,.09,.09,.26,REEDHEAD)
  }
  // THE BIRD, standing in the water among them. Everything about it is vertical: the neck goes
  // straight up off the shoulders and the bill carries on in the same line, so foot to bill-tip it is
  // one column 1.37 m tall and 0.22 m wide - which is a reed's proportions and nothing else's.
  const a=bia, v=biv
  const fx=-m.dx, fy=-m.dy, AX=fx!==0
  const h=G(g.seed,a,v)
  const put=at('bittern',a,v)
  const down=put!==plain
  const lean=sway(base+2.1)
  // the legs, standing in the water - and still drawn when the bird is in it sideways. Inside
  // `if(!down)` they were two of its eight body boxes vanishing on impact.
  for(const d of [-1,1])
   lay(put,AX,a-fy*d*(down?.05:.09),v+fx*d*(down?.05:.09),h+(down?.06:.17),
    .07,down?.3:.07,down?.09:.34,LEGDARK)
  lay(put,AX,a+px*lean*.5,v+py*lean*.5,h+.52,.22,.26,.42,BITTERN)          // the body, held upright
  // the dark bar, set in FRONT of the body rather than inside it, so it is actually drawn
  lay(put,AX,a+px*lean*.5+fx*.19,v+py*lean*.5+fy*.19,h+.52,.18,.1,.4,BITTERNBAR)
  lay(put,AX,a+px*lean*.9,v+py*lean*.9,h+.86,.15,.15,.3,BITTERN)           // THE NECK, straight up
  // the pale throat stripe, in front of the neck for the same reason
  lay(put,AX,a+px*lean*.9+fx*.12,v+py*lean*.9+fy*.12,h+.86,.07,.08,.28,BITTERNPALE)
  lay(put,AX,a+px*lean*1.15,v+py*lean*1.15,h+1.07,.14,.16,.16,BITTERN)     // the head
  lay(put,AX,a+px*lean*1.3,v+py*lean*1.3,h+1.26,.06,.07,.26,BITTERNBAR)    // the bill, dead vertical
  return 'bittern'
 }

 if(cootsHere(b,n)){
  // WHAT THE PLAYER SEES: a RAFT. Nine sooty black birds packed into four or five metres of open
  // water, every one of them with a white face, all drifting the same way at the same speed - and one
  // of them at any moment is running flat out across the surface at another with its head down. The
  // raft is the read from the road: the swan is one white thing, the ducks are a loose drift, and
  // nine black dots in a tight clump is neither of those.
  //
  // THE WHITE FACE IS THE WHOLE IDENTIFICATION and it gets a box of its own on every bird, set in
  // FRONT of the head rather than on it so it is actually drawn. A black lump on dark water is
  // nothing; a black lump with a white spot on the nose of it is a coot.
  // MEASURED, +-60: 5 chunks - Lake 3, Twin Forks 1, Copper Gorge 1 - at 30 boxes. The second most
  // expensive claim in this file after the lapwing flock, and the one that reads from furthest away,
  // which is the trade being made.
  const o=openAt(g,b,n)
  if(!o)return false
  const many=thin?5:9
  // the whole raft drifts as one thing, on one slow wander, which is what makes it a raft rather than
  // nine birds that happen to be near each other
  const dx=Math.sin(t*.13+n%11)*2.6, dy=Math.cos(t*.11+n%7)*2.2
  // AND ONE OF THEM IS ALWAYS CHASING, and it is always one of the OUTER three. A coot charging out
  // of the middle of the raft crosses two or three other birds on the way, and a bird whose head is
  // inside another bird's body is a head that is not drawn - one sample in 64 before this. From the
  // edge it runs out into open water and over nobody, which is also the way the chase reads better:
  // you see it leave the raft.
  const bully=many-1-(Math.floor(t/9+n%5)%3)
  for(let i=0;i<many;i++){
   // A SUNFLOWER PACKING, not rings. The first version put the nine on three concentric rings and
   // several of them landed on each other - a coot's head inside another coot's body is a head that
   // is never drawn. The golden angle with a sqrt radius is the one arrangement that guarantees a
   // minimum spacing, and here that spacing is about 0.9 m against a 0.44 m body, so every bird is
   // its own object however the raft drifts. It is also what a tight raft looks like.
   const arm=i*2.39996+n%6, rad=.92*Math.sqrt(i)
   // the charger faces the axis nearest to straight out of the raft; the rest face off the hash,
   // which is what keeps nine birds from all pointing one way.
   const [fx,fy]=i===bully
    ?(Math.abs(Math.cos(arm))>Math.abs(Math.sin(arm))
      ?(Math.cos(arm)>0?[1,0]:[-1,0]):(Math.sin(arm)>0?[0,1]:[0,-1]))
    :AXES[(i*5+n)%4]
   const AX=fx!==0
   let a=o.a+dx+Math.cos(arm)*rad+Math.sin(t*.5+i*1.3)*.13
   let v=o.v+dy+Math.sin(arm)*rad+Math.cos(t*.44+i*1.1)*.13
   let rush=0
   if(i===bully){
    // THE CHARGE. A coot runs at another one across the surface with its head down, and it is the
    // one fast movement on this water. 2.4 s of the 9, and it goes OUT of the raft rather than
    // through it - a charge across the middle ends with the charger inside somebody.
    const ph=mod(t/9+n%5,1)*9
    rush=ph<2.4?Math.sin(ph/2.4*3.1416):0
    a+=fx*rush*1.9; v+=fy*rush*1.9
   }
   if(g.world?.surface&&g.world.surface(a,v)!=='water')continue
   const h=G(g.seed,a,v)
   const put=at('coot'+i,a,v)
   const down=put!==plain
   const roll=down?0:Math.sin(t*1.1+i*1.7)*.02
   // 0.2 m and not 0.15: a coot rides high, and at 0.15 the bottom of the body was 2 cm off the
   // ground, which is inside the 3 cm wake film - so a wake drifting under a neighbouring bird was a
   // box inside a box and never drawn.
   lay(put,AX,a,v,h+.2+roll,.3,.44,.26,COOT)                                   // body on the waterline
   lay(put,AX,a+fx*.3,v+fy*.3,h+.33+roll-rush*.09,.16,.18,.18,COOT)            // the head
   lay(put,AX,a+fx*.46,v+fy*.46,h+.32+roll-rush*.09,.12,.12,.14,COOTFACE)      // THE WHITE FACE
   // the wings go UP, not out level: at 0.35 a raised wing passing over a neighbouring bird had its
   // centre inside that bird's body on the one frame it mattered. 0.44 clears it however the two of
   // them are rolling, and a coot in a charge really does hold its wings above its back.
   // the half-open wings of the charge. `rush` is a function of the clock alone, so a bird that is
   // charging goes on charging when a car catches it - and the wings have to still be drawn, out
   // flat, or being hit takes two boxes off it.
   if(rush>.2)for(const d of [-1,1])
    lay(put,AX,a-fy*d*(down?.38:.3),v+fx*d*(down?.38:.3),h+(down?.06:.44)+roll,.32,.4,.07,COOT)
   // collapsed, not skipped. A raft is spread over several metres of rolling lake bed, so the
   // wake of a bird on the high side sits above the floor the shape test measures from and is read
   // as anatomy; skipping it looked like the raft losing four boxes on impact. Measured.
   if(i%3===0||rush>.2){
    const wa=a-fx*.9, wv=v-fy*.9
    if(!g.world?.surface||g.world.surface(wa,wv)==='water')
     lay(put,AX,wa,wv,h+.03,down?.04:.5+rush*.6,down?.04:.7,.03,COOTWAKE)
   }
  }
  return 'coots'
 }

 if(grebeHere(b,n)){
  // WHAT THE PLAYER SEES: a small neat bird sitting high on open water - dark back, white front, a
  // rusty throat, a fine straight bill - and then it tips forward and IS SIMPLY GONE. No splash. Two
  // rings close over the spot, and then for nearly five seconds there is nothing on that water at
  // all. It comes back up ten metres off, which is further than you expect.
  //
  // THE ABSENCE IS THE ANIMAL, and it is free to draw. Everything else alive in this world is either
  // in front of you or has left; this is the only thing that is still in front of you and not there.
  //
  // AND IT IS NOT THE FAULT IT LOOKS LIKE, which is worth saying here because the whole chain was
  // swept for that fault and this claim is one of the ones that reaches zero. The fault is an animal
  // that is not passed to knocked() while it is out of frame: its key is never recorded, a car cannot
  // hit it, and it reappears standing out of a group a car has flattened (city/fauna-arctic.js's
  // lemmings). A GREBE CANNOT BE HIT IN ANY PHASE AND THIS FILE HAS THE NUMBER: 0 of 41,072 car
  // positions, because openAt() puts it on three metres of water in every direction and struck()
  // reaches 2.6 m. There is no key being lost. It leaves two closing rings rather than nothing, the
  // tip-forward is drawn in full so the player sees it go, and every branch returns 'grebe', so no
  // later painter can take the water while it is under - which is what makes this different from the
  // beaver's gate in city/fauna-small.js, measured turning one of these canal banks into a beaver and
  // back every 51 seconds.
  //
  // A CLAIM THAT DRAWS NOTHING FOR FIVE SECONDS IN FOURTEEN. tools/faunasplit.mjs allows exactly that
  // - it asks whether a claim EVER draws, not whether it draws in every chunk at one moment - and it
  // is harmless to the chain because wetlandFauna is the LAST link in it, so there is nobody after
  // this file to starve of the chunk. If this file is ever moved up the chain that sentence stops
  // being true, and this animal is the reason to stop and think about it.
  // MEASURED, +-60: 13 chunks - Lake 9, Copper Hollow 2, Copper Gorge 1, Alder Lake 1 - at 0 to 8
  // boxes, depending entirely on which second of the fourteen you catch it in. It was TWO chunks
  // before it moved to residue 11; a diving bird needs open water and residue 11 has four times as
  // much of it. This is the claim the residue table earned its keep on.
  const o=openAt(g,b,n)
  if(!o)return false
  // 14 s: 8 up, 1.2 s of rings closing over it, 4.8 s under. Off g.t alone - a grebe that dived
  // because a car was coming would be a grebe nobody could ever hit, which is what the note at the
  // top of this file is mostly about.
  const cyc=mod(t+n%14,14)
  // it surfaces somewhere else every time, so over a minute the bird genuinely crosses the water
  // instead of bobbing in one place
  const dive=Math.floor((t+n%14)/14)
  const ga=o.a+((dive*37+n*11)%23-11)*.5, gv=o.v+((dive*53+n*7)%23-11)*.5
  const [fx,fy]=AXES[(dive*3+n)%4], AX=fx!==0
  if(cyc<8){
   if(g.world?.surface&&g.world.surface(ga,gv)!=='water')return 'grebe'
   const h=G(g.seed,ga,gv)
   const put=at('grebe',ga,gv)
   const down=put!==plain
   const roll=down?0:Math.sin(t*1.3+n%5)*.025
   // THE TIP-FORWARD. For the last second before it goes the whole bird pitches nose down, and that
   // is the cue that makes the disappearance read as a dive rather than as a bird being deleted.
   const tip=Math.max(0,cyc-7)
   lay(put,AX,ga,gv,h+.16+roll-tip*.06,.28,.46,.26,GREBE)                     // the dark back
   // the white front, set AHEAD of the back rather than inside it: a dark body with a white box in
   // front of it is a grebe, and a white box inside a dark one is nothing at all.
   lay(put,AX,ga+fx*.3,gv+fy*.3,h+.12+roll-tip*.1,.24,.2,.18,GREBEPALE)
   const nz=h+.38+roll-tip*.16
   lay(put,AX,ga+fx*.38,gv+fy*.38,nz,.13,.14,.24,GREBEPALE)                   // the neck
   lay(put,AX,ga+fx*.46,gv+fy*.46,nz+.16,.14,.17,.15,GREBECAP)                // the dark cap
   lay(put,AX,ga+fx*.54,gv+fy*.54,nz+.02,.1,.12,.12,GREBERUST)                // the rusty throat
   lay(put,AX,ga+fx*.64,gv+fy*.64,nz+.15,.05,.18,.05,BILLDARK)                // the fine bill
   {  // collapsed, not skipped - same reason as the coots' wake above
    const wa=ga-fx*.8, wv=gv-fy*.8
    if(!g.world?.surface||g.world.surface(wa,wv)==='water')
     lay(put,AX,wa,wv,h+.03,down?.04:.44,down?.04:.6,.03,COOTWAKE)
   }
  }else if(cyc<9.2){
   if(g.world?.surface&&g.world.surface(ga,gv)!=='water')return 'grebe'
   // four bars round a square, not a disc - see the water vole's rings for why a concentric plate
   // is a box that is never drawn.
   const age=(cyc-8)/1.2, rh=G(g.seed,ga,gv)+.03
   for(let k=0;k<2;k++){
    const r=.4+age*1.4+k*.55
    const put=at('dimple'+k,ga,gv)
    for(const d of [-1,1]){
     put(ga+d*r,gv,rh,.16,r*2,.03,COOTWAKE)
     put(ga,gv+d*r,rh,r*2,.16,.03,COOTWAKE)
    }
   }
  }
  // cyc >= 9.2: nothing at all. Four and three quarter seconds of empty water.
  return 'grebe'
 }

 if(lapwingsHere(b,n)){
  // WHAT THE PLAYER SEES: a dozen birds scattered over wet ground, dark green-black above and hard
  // white below, each with a thin wispy CREST curling up and back off its head - and a third of them
  // are in the air at any moment on broad round wings, flapping in a loose, floppy, unhurried way
  // that nothing else in this game flies like. THE FLAP IS THE ANIMAL. Every other bird in these
  // files beats fast and straight; a lapwing looks like it is being carried.
  //
  // The white belly is what carries the flock at distance and it is why the flyers matter: a standing
  // lapwing is dark-side-up and nearly invisible on wet ground, and the moment it turns in the air
  // the white flashes. Half a flock flickering white against brown IS the read. The belly is drawn
  // BELOW the back rather than inside it, so it is a white underside and not a wasted box.
  // MEASURED, +-60: 20 chunks - Windmills 8, Oasis 4, Glasswater Falls 3, and one each in Canal
  // town, Lake, Tulip fields, Alder Lake and Chocolate river - at 21 to 84 boxes: seven apiece for
  // twelve birds where the field is whole, fewer where a lane crosses it and the birds standing on
  // it are left out. It was 35 before Twin Forks and Copper Hollow were taken out of the damp list;
  // fifteen of those chunks were a flock of lapwings on an alpine slope. See CLOSED above. That makes this the most expensive claim in
  // the file by a long way: level with the farmyard geese (84) and below the starling murmuration
  // (104), so it is not out of family, and a flock IS its number of bodies. 'Fields' is in the zone
  // list and produced none of the 36 - its damp chunks are thoroughly spoken for by the medieval
  // sheep and the goats, both of which are asked long before this file.
  const d=dampAt(g,b,n)
  if(!d)return false
  const many=thin?7:12
  for(let i=0;i<many;i++){
   // loose over about eighteen metres - a lapwing flock on the ground is scattered, not a huddle
   const ba=d.a-9+((i*29)%19), bv=d.v-9+((i*23)%19)
   // EVERY BIRD ASKS WHAT IT IS STANDING ON. The flock is the one group here that spreads further
   // than reachOf can guard, because it spreads in two directions at once - so each bird is tested
   // where it actually is and simply left out if that is tarmac, a quay or a roof. It loses two or
   // three of the twelve in a chunk with a lane through it, which is what a real flock does anyway:
   // they stand in the field, not on the road.
   if(g.world?.surface&&!DAMP.includes(g.world.surface(ba,bv)))continue
   const [fx,fy]=AXES[(i*7+n)%4], AX=fx!==0
   // a third of them up, and which third rotates on a 13 s cycle so the flock never settles
   const upPhase=mod(t/13+i*.41+n%7,1)
   const flying=upPhase<.34
   const fly=flying?Math.sin(upPhase/.34*3.1416):0
   const a=ba+fx*fly*3.2+Math.sin(t*.7+i*2.1)*fly*1.4
   const v=bv+fy*fly*3.2+Math.cos(t*.62+i*1.7)*fly*1.4
   const h=G(g.seed,a,v)
   const put=at('lap'+i,a,v)
   const down=put!==plain
   const z=h+(down?.12:.22+fly*2.6)
   // THE FLOPPY BEAT, slow on purpose: 2.1 rad/s against the heron's 7.4, and deep - the wings swing
   // through nearly half a metre, which is what makes it look laboured rather than quick.
   const beat=flying?Math.sin(t*2.1+i*1.9)*.42:0
   lay(put,AX,a,v,z,.2,.34,.2,LAPWINGGLOSS)                                   // the dark glossy back
   lay(put,AX,a,v,z-.14,.19,.3,.1,LAPWINGPALE)                                // THE WHITE BELLY, under
   lay(put,AX,a+fx*.26,v+fy*.26,z+.06,.14,.16,.14,CREST)                      // the black head
   // the crest: a thin wisp standing up and curling BACK off the head, which is the one piece of
   // outline a lapwing has that no other bird in this world does.
   lay(put,AX,a+fx*.16,v+fy*.16,z+.26,.04,.16,.2,CREST)
   lay(put,AX,a-fx*.26,v-fy*.26,z-.04,.14,.2,.1,RUST)                         // rusty under the tail
   // TWO LIMB BOXES, ALWAYS, AND THE POSE IS WHAT CHANGES. `flying` is a function of the clock and
   // the bird's own index, never of whether it has been hit, so a bird in the air stays in the air
   // and one on the ground stays on the ground. What used to change on impact was whether the limbs
   // existed at all, because BOTH branches were inside `!down` - twelve birds losing two boxes each
   // is 24 boxes off the flock the moment a car reaches it.
   if(flying)for(const sd of [-1,1])
    // BROAD AND ROUND, not pointed: the wing is wider across the span than it is long in the chord,
    // which is the opposite of every other wing in these files and is why this flock reads as
    // lapwings and not as gulls. Knocked, it is spread flat and still - a downed bird's wings are out.
    lay(put,AX,a-fy*sd*(down?.34:.4),v+fx*sd*(down?.34:.4),z+(down?0:beat),.46,.34,.06,
     !down&&beat>0?LAPWINGPALE:LAPWINGGLOSS)
   else for(const sd of [-1,1])
    lay(put,AX,a-fy*sd*.11,v+fx*sd*.11,h+(down?.04:.07),.05,down?.13:.06,down?.06:.14,LEGDARK)
  }
  return 'lapwings'
 }

 if(curlewHere(b,n)){
  // WHAT THE PLAYER SEES: one tall streaky brown wader walking slowly over wet ground with A BILL
  // THAT CURVES DOWN ALMOST AS LONG AS ITS BODY - and every few seconds it drives that bill straight
  // into the mud up to the hilt and the whole head goes down with it. THE BILL IS THE ANIMAL. There
  // is nothing else in this game with a curve on the front of it, and at thirty metres you read the
  // curve before you read the bird.
  //
  // THE CURVE IS THREE BOXES STEPPED DOWN AND FORWARD, which is how you draw an arc in a world of
  // right angles - the same trick the heron's kinked neck uses in fauna-water.js. One long box would
  // be a straight bill, and a straight bill is a godwit.
  // MEASURED, +-60: 21 chunks - Oasis 5, Tulip fields 5, Lake 3, Polder farm 3, Canal town 2,
  // Amber Falls 2, Windmills 1 - at 10 boxes. AMBER FALLS IS THE ONE WORTH WRITING
  // DOWN: city/fauna-water.js names that zone in its own list knowing it will never produce a bird,
  // because it has no surface()==='water' anywhere in it at all - the cascade is drawn as scenery.
  // This bird does not need water, it needs DAMP GROUND, which that zone has in quantity. The two
  // tests are different questions and they get different answers.
  const d=dampAt(g,b,n)
  if(!d)return false
  // a slow walk back and forth over as much damp ground as there is - up to twelve metres of it, and
  // none at all where the chunk holds only a patch. A curlew moves about as slowly as anything in
  // this world bar the dung beetle, and the slowness is half of what makes it read as a wader.
  const span=reachOf(g,b,1,0,d.a,d.v,isDamp)
  const walk=mod(t*.6+n%20,20)
  const leg=(walk<10?walk:20-walk)/10
  const fx=walk<10?1:-1, fy=0, AX=true
  const a=d.a-span+leg*span*2, v=d.v+Math.sin(walk*.3+n%5)*Math.min(1.2,span*.24)
  const h=G(g.seed,a,v)
  const put=at('curlew',a,v)
  const down=put!==plain
  // THE PROBE: every 4.4 s the head goes down and the bill goes in. 0 standing, 1 buried to the hilt.
  const probe=Math.max(0,Math.sin(mod(t*.227+n%9,1)*6.2832)-.45)*1.8
  const stride=Math.sin(t*2.6+n%7)*.08
  // THE LONG GREY LEGS, and they are half the bird's height - which is why losing them on impact was
  // the worst of these: a curlew run over used to be a body with no undercarriage at all. Down, they
  // lie out behind it instead of standing under it.
  for(const sd of [-1,1])
   lay(put,AX,a,v+sd*(down?.13:.1),h+(down?.05:.2)+(sd>0?stride:-stride)*.3,
    .07,down?.4:.07,down?.08:.4,LEGDARK)
  lay(put,AX,a,v,h+.52,.24,.54,.26,CURLEW)                                   // the streaky body
  lay(put,AX,a,v,h+.36,.22,.44,.1,CURLEWPALE)                                // paler underside, below
  lay(put,AX,a-fx*.34,v,h+.5,.12,.2,.14,CURLEWBAR)                           // the barred tail
  const nz=h+.74-probe*.3
  // the neck sits 0.32 m ahead of the body's centre against a half-length of 0.27, so it is clear of
  // it AT EVERY POINT OF THE PROBE. At 0.2 it was clear while the bird stood up and inside the body
  // at the bottom of the stab, which is the one frame the animal is about.
  lay(put,AX,a+fx*.32,v,nz,.15,.16,.26,CURLEW)                               // the neck
  lay(put,AX,a+fx*.44,v,nz+.16-probe*.08,.15,.18,.15,CURLEW)                 // the head
  // and the bill, three boxes stepping down and forward to make the curve. The whole of it swings
  // down and buries itself on a probe.
  const bz=nz+.13-probe*.2
  lay(put,AX,a+fx*.6,v,bz-probe*.06,.05,.2,.05,BILLDARK)
  lay(put,AX,a+fx*.74,v,bz-.09-probe*.16,.05,.18,.05,BILLDARK)
  lay(put,AX,a+fx*.85,v,bz-.24-probe*.3,.05,.16,.06,BILLDARK)
  return 'curlew'
 }

 if(harrierHere(b,n)){
  // WHAT THE PLAYER SEES: a big brown hawk sliding along two or three metres over the ground with its
  // wings held UP IN A SHALLOW V, rocking from one side to the other, hardly ever flapping - and it
  // goes along one line, turns, and comes back along the next one over. IT IS SEARCHING, and the
  // search is the readable thing: watch three or four passes and you can see the pattern it is
  // cutting over the marsh.
  //
  // THE V AND THE ROCK ARE THE ANIMAL. Every other bird in these files holds its wings flat; this one
  // holds them above the horizontal in two steps - inner wing, outer wing higher, dark tip higher
  // still - and tips from one side to the other. That is what a harrier does and it is the whole of
  // the identification at a distance where the colour has gone.
  //
  // WHY IT IS DRAWN LOW ENOUGH TO HIT. reactions.js struck() is a FLAT test with no z in it, so any
  // bird routed through knocked() is knocked out of the sky by a car passing underneath it.
  // fauna-sky.js exempts the bats in words for that reason and fauna-birds.js's skein, 26 m up, calls
  // s.box directly instead. This bird's whole identity is that it quarters LOW, so it is drawn
  // between 2.1 and 3.3 m - and the tallest thing you can drive in this game is about 3.3 m, which
  // fauna-birds.js measures the same way. So the harrier is in contested air on purpose: it is the
  // one bird in this world a tanker can genuinely clip, and every box of it goes through knocked()
  // like everything else here. That is the honest answer and it is also the one faunanan.mjs wants.
  // MEASURED, +-60: 19 chunks - Lake 9, Canal town 4, Polder farm 3, and one each in River,
  // Glasswater Falls and Chocolate river - at 10 boxes. Lake 9 is the whole story of this round: with
  // the lakes painted again the harrier quarters the one habitat that actually has reed beds in it,
  // where before it was mostly working mountainsides it had no business on.
  const d=dampAt(g,b,n)
  if(!d)return false
  // THE QUARTER, which is a boustrophedon and not a circle: along, turn, back one lane over, along.
  // 26 m of run and six lanes 3.4 m apart, so a full sweep takes a minute and a half and you never
  // see the same line twice in the time it takes to drive past.
  const span=26, lanes=6
  const cyc=mod(t*7+n*31,span*lanes)
  const lane=Math.floor(cyc/span)
  const along=cyc%span
  const fwd=lane%2===0?1:-1
  const fx=fwd, fy=0, AX=true
  const a=d.a-13+(fwd>0?along:span-along)
  const v=d.v-((lanes-1)/2)*3.4+lane*3.4
  const h=G(g.seed,a,v)
  const put=at('harrier',a,v)
  const down=put!==plain
  // THE ROCK. A slow roll that moves the two wings in opposite directions, which is what reads as
  // rocking rather than as flapping. It was .3 and is .16, and the reason is in the wings below.
  const rock=Math.sin(t*2.1+n%11)*.16
  const z=h+(down?.14:2.1+Math.sin(t*.8+n%7)*.45+.45)
  lay(put,AX,a,v,z,.24,.72,.2,HARRIER)                                       // the body
  lay(put,AX,a+fx*.46,v,z+.03,.17,.22,.16,HARRIERHEAD)                       // the pale head
  lay(put,AX,a+fx*.62,v,z+.01,.07,.1,.07,BILLDARK)                           // the small hooked bill
  lay(put,AX,a-fx*.58,v,z-.01,.2,.46,.08,HARRIERPALE)                        // the long tail
  // THE WINGS ARE DRAWN WHETHER IT IS FLYING OR DOWN, and they are six of its ten boxes. Inside
  // `if(!down)` a harrier clipped by a tanker lost both wings in the air - the one thing a bird
  // knocked out of the sky visibly still has. Hit, the roll goes to nought and the V opens out flat.
  for(const sd of [-1,1]){
   // THE V, AND IT IS SHALLOW ON PURPOSE - this is the one thing in the file I had to look at twice.
   //
   // Each wing is three boxes, each further out and each held a little higher, so the two sides make
   // an angle instead of one flat plank. Written with a 0.30 m step between them and a 0.3 rock, the
   // outer box stood 0.58 m above the inner at full roll - 29 degrees - and photographed from a
   // verge in the game THE BIRD WAS FOUR SEPARATE TAN FLAKES HANGING OVER A ROAD. Nothing joined up:
   // the pieces are 6 cm thick, so a 30 cm vertical gap between two of them is five times their own
   // depth and the eye reads gaps, not a wing.
   //
   // So the rise is 0.13 m over a 0.95 m half span, which is about eight degrees and is what a
   // harrier actually holds - and the three boxes OVERLAP both ways. Along the span: 0.08 to 0.52,
   // 0.46 to 0.86, 0.80 to 1.10. In HEIGHT, at full roll, the three mid-planes sit about 0.09 m
   // apart while the boxes are 0.10, 0.09 and 0.08 thick, so they still touch - and that is the
   // number that had to be worked out rather than guessed, because the worst case is exactly what
   // you end up photographing. The lesson is the one this whole file keeps running into: a shape
   // made of separated boxes is not a shape, and the only thing that can tell you is looking at it.
   const tilt=down?0:rock*sd
   lay(put,AX,a,v+sd*.3,z+.03+tilt*.3,.44,.4,.1,HARRIER)
   lay(put,AX,a,v+sd*.66,z+.08+tilt*.55,.4,.32,.09,HARRIERPALE)
   lay(put,AX,a,v+sd*.95,z+.13+tilt*.75,.3,.24,.08,HARRIERTIP)
  }
  return 'marshHarrier'
 }

 return false
}

// ----------------------------------------------------------------------------------------------
// THE ONE I LEFT OUT, AND WHY. The brief offered a dozen and asked for ten. This is the refusal, and
// it is here rather than quietly dropped because the reason is a rule, not a preference.
//
//   THE SNIPE. It would have read, and that is what makes it worth writing down: a snipe's whole
//   identity is the FLUSH - it sits invisible in the marsh until you are almost on it and then goes
//   up underfoot, zig-zagging hard, calling. That is a terrific thing to drive past.
//
//   It is left out because the flush is a function of the car's distance and nothing else, and a
//   flee written that way can never be caught. The bird would be on the ground only while the car
//   was far away and in the air only while it was close, so knocked() would be unreachable code in
//   an animal whose header claimed it could be run over - and tools/knockdown.mjs would pass,
//   because it checks that the call exists and not that it can ever fire. That has cost this
//   repository two animals this week.
//
//   There is a version of it that works - a snipe that flushes on a timer, like the grebe's dive -
//   but a snipe that goes up for no reason is not a snipe, it is a small brown bird that jumps. The
//   lapwings cover the same wet fields with the same white flash and are honest about being a flock
//   that is always half in the air, so they went in and the snipe did not.
//
// THE DRAGONFLY LARVA was offered too and is not here for a simpler reason: it lives under the
// water, which in this world is an opaque plane. There is nothing to see.
// ----------------------------------------------------------------------------------------------
