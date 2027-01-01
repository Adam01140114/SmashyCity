import {ROAD_EDGE} from './roadwidth.js'
import * as heights from './hills.js'
import {TUNE,onTune,switchOf} from './tune.js'
import {diag} from './roads.js'
import {roadDistance,lattice,logical,corridor,useGround,PLATFORM,REACH} from './alignment.js'
import * as mesa from './mesa.js'
import * as alder from './alder.js'
import * as frontier from './frontier.js'
import * as northCoast from './scenic.js'
// (the surveyor's vertical curve - a run-in, a constant grade, a run-out - used for the shore mask below.
//  It is C2 and peaks at 1/(1-k) of its average instead of a smoothstep's 1.5x, so the same climb over the
//  same ground is a fifth less steep at its worst. One copy, in the file that worked it out.)
import {ramp} from './scenic.js'
import {relief as divideHeight} from './divide.js'
import {valleyHeight} from './earth.js'
// Terrain (PLAN-TERRAIN.md; design in PROGRESS-LOOP.md): one height for every point of the world, worked out from the
// seed alone - the same whichever chunk loads first, so neighbours always agree at their edges.
//
//   ground(seed,x,y)   the height of the ground at (x, y), metres: what's drawn AND what's driven on - both use the
//                      same 13 x 13 grid of samples per chunk (4 m cells), split into the same triangles
//   height(seed,x,y)   the smooth function those samples come from
//   slope(seed,x,y)    [dh/dx, dh/dy] of the ground there
//
// How the height is made (no high-frequency noise: cars mustn't bounce on an ordinary road):
//  - each biome has a profile (TERRAIN): the hills roads follow (amp metres over wave metres) and, away from the
//    roads, a little more (detail; dunes in the desert). Profiles blend smoothly across the middle of the ground
//    between region centres - no step where one region meets the next;
//  - a very slow "hilliness" makes some parts of a region flatter, others hillier;
//  - water is decided FIRST and the land comes down to it (city/hydrology.js): still water - the ocean, the sound,
//    the bay, the lakes - is the datum 0, and everything that flows stands above it and runs down to it, so near
//    any chunk with water in it the land slopes down to that watercourse's own surface rather than to zero.
import {passHeight} from './pass.js'
import {massif,mtnHeight} from './mountain.js'
import {gorge,gorgeDepth} from './canyon.js'
import {cliffHeight,cliffs} from './coast.js'
import {hydro,holdWater,natural,naturalAt,STILL} from './hydrology.js'
import {CH} from './channels.js'
import {B,REG,OC,biome,zone,SHORE,waterNear} from './world.js'
// (the railway's earthworks - cut, fill and the cess drain. Imported from a module this one is in a
//  cycle with, which is safe for the same reason world.js's own imports are: railGround is a function
//  declaration and is only ever CALLED, never read at the top level.)
import {railGround} from './rail.js'
import {aptGround,aptBasinAt} from './airport.js'
// (and the Skyway's: the bench across the deck's width at its two ramp feet, where the deck meets the
//  street and so cannot lift itself clear of a cross slope. Same cycle, same reason, same arrangement -
//  it is handed baseHeight so it cannot ask the height field it is being called from.)
import {skyGround} from './skyway.js'

// (units: metres. amp = the rise and fall of the hills roads follow; wave = how far between hilltops. A value-noise
//  octave of amplitude A over a lattice of L metres reaches 1.5*A/L of grade at its steepest, so amp/wave is the knob
//  that sets how steep the roads get; detail = extra bumps off the road.)
//
// GEOGRAPHY.md's four scales, and which column here carries each of them:
//
//   macro         800-3000 m   swell     which neighbourhood sits above which
//   INTERMEDIATE    80-300 m   mid,fine  a street that climbs, crests, and drops away out of sight
//   local            15-60 m   detail    embankments, sloped lawns (off the road only)
//   micro             2-12 m   ROAD      crown, rut, heave - done, and nothing more goes here
//
//   swell [wave, amp]  the district scale: 0..amp, aperiodic
//   mid   [wave, amp]  80-300 m, grained and warped - the scale the city never had
//   braid fraction     how much of mid is a second octave at 42% of its wavelength: ridges with spurs off them
//   fine  [wave, amp]  the short end of the same band, isotropic - the octave that actually puts a CREST on a
//                      street rather than one long ramp, and the one that costs the ride, so it is the smallest
//   vary  wave         how far apart two neighbourhoods differ in HOW HILLY they are
//
// The city used to have mid and fine missing entirely and swell written as 6*(1+sin(x/82)*cos(y/86)) - one swell of
// 5 m over 520 m plus a chessboard of identical hills 515 m apart, in every city, in every seed. Measured over a
// 49 x 49 chunk sweep of seed 413 it came to 1.0 crests per km of road and a median 368 m before anything ahead of
// you was hidden, which is the "giant flat tabletop" in numbers: you never crest anything and the horizon sits still.
//
// A windmill plain being broad and open is real geography, so it is not made hilly - it is given a very long swell
// and almost nothing else, so the horizon moves and the mills on the next rise come and go, and it is still a plain.
// The military depot wants its aprons level and its surroundings not; desert, snow and volcano are already at the
// top of the gradient budget, so they get the same aperiodic swell their sine lattice used to give them, at the same
// amplitude, and only a modest mid on top.
const HILL=15
const LAND=1.5    // the soft floor the land eases onto: half of this above the water at the lowest
export const TERRAIN={
 city:{amp:5,wave:520,detail:.6,swell:[1250,9],mid:[280,24],braid:.32,fine:[96,6.4],vary:1150},
 desert:{amp:38,wave:500,detail:3,dunes:true,swell:[640,10],mid:[330,14],braid:.34,vary:1250},
 snow:{amp:78,wave:900,detail:2,swell:[640,10],mid:[360,16],braid:.34,vary:1400},
 windmill:{amp:1.4,wave:600,detail:.25,swell:[1700,8],mid:[340,7],braid:.3,vary:1300},
 volcano:{amp:36,wave:700,detail:2.4,swell:[640,16],mid:[330,14],braid:.34,vary:1250},
 candy:{amp:28,wave:440,detail:1.2,swell:[1100,10],mid:[280,18],braid:.34,fine:[100,6],vary:1150},
 military:{amp:9,wave:600,detail:.7,swell:[1450,10],mid:[320,12],braid:.32,fine:[105,4],vary:1200},
 medieval:{amp:38,wave:540,detail:1.6,swell:[1150,10],mid:[300,16],braid:.34,fine:[110,5],vary:1200},
 // THE BAMBOO FOREST is monsoon hill country, and the terraces are the reason for every number here.
 // A paddy terrace exists because the slope is too steep to farm flat, so this biome must have real
 // relief or its headline zone is a lie - but limestone karst is a valley FLOOR with towers standing
 // out of it, not a mountain range, so the hill has to be medium-tall and closely spaced rather than
 // snow's 78 m of mountain. amp 30 with a 460 m wave gives a slope that turns over every couple of
 // chunks: a terraced hillside on one side of the road and the next valley visible from the top of
 // it. `detail` 1.8 and the extra `fine` term are what keep the hillsides from reading as smooth
 // ramps, which is what a terraced slope must never look like. Between candy (28/440) and medieval
 // (38/540) on purpose - this is the gentlest of the three genuinely hilly families.
 bamboo:{amp:30,wave:460,detail:1.8,swell:[980,11],mid:[260,17],braid:.34,fine:[104,6],vary:1180},
 // THE SHORE: the land comes down to the water over amp/6 chunks, at least this many, at most 8 - and the
 // distance is measured from THE WATER'S OWN EDGE (see the mask in under()), not from the edge of the
 // chunk the water is in. The floor was 3 while it meant 'three chunks past the chunk', which for a bay
 // is 162 m from the water: a waterfront street 18.5 m out got 4% of the hill behind it and the whole
 // coast read as a table. 1.5 chunks from the water's edge is 72 m, and the amp/6 rule still gives the
 // desert 6.3 and the snow its full 8, so only the flat biomes - city, windmill, military - take the
 // floor. Measured over seeds 413 and 4242 (tools/geography.mjs, tools/notflat.mjs): shore roads went
 // from 0.00% median gradient and 72% of them benched to 0.62% and 28%, the longest level run on a
 // shore from 816 m to 248 m, p99 road gradient 22.60% -> 19.95% (gentler, not steeper, because the
 // steep part of the mask now sits on the beach rather than under the street), and the ride 0.473g ->
 // 0.543g rms against a 0.6 limit with take-offs still at 0.00 per km. Shortening it further is what
 // spends the rest of that margin: 1.25 measured 0.547g and started breaking the coast town's jetty.
 shore:[1.5,8,6],
 cells:12,         // samples per chunk side - 1 (4 m cells)
 // THE ROAD'S HALF WIDTH, from the chunk edge - and NOT a number any more. It was a literal 6.6 here
 // and a literal 6.6 in city/alignment.js, two files that had to agree about how wide a road is and
 // nothing but a comment holding them together. A getter onto alignment.js's ROAD_EDGE is the whole
 // fix: there is now exactly one place in this repository where the width of a road is decided, and
 // this is not it. (A getter rather than a value because this file and alignment.js are a cycle -
 // see platform and detailFrom below, which have the same reason.)
 get roadEdge(){return ROAD_EDGE},
 // The street section, out from the chunk edge. Robert: "make all sidealks be 2 car widths wide. with
 // oen grass/tree section that is one car length wide". A car is 2.14 wide and 4.49 long, so that is
 // 4.28 of pavement and 4.49 of planting - 8.77 m on EVERY side of a 48 m block that already has a road
 // down all four edges. That leaves 16.8 m of interior, and a city chunk's 2x2 grid of 12 m shops needs
 // 25. The pavement is the thing you walk and look along, so it gets its full 2 car widths; the planting
 // strip gets the 2.6 m that is left once the buildings have somewhere to stand. Buildings shrank to
 // suit (world.js) rather than the pavement being quietly cut to fit the buildings.
 // outer face of the kerb stone: where the footway starts. The kerb stone is 0.25 m of stone laid
 // AGAINST the carriageway, so this follows the carriageway rather than sitting at a number of its
 // own - a literal 6.85 left behind by a widening would have put the kerb 3.3 m inside the tarmac,
 // which is the failure the brief for this change called "the kerb in the middle of the road".
 get kerb(){return ROAD_EDGE+.25},
 footway:4.28,     // the pavement itself, against the kerb: 2 car widths, as asked
 verge:2.6,        // the planted strip BEHIND it - street trees, grass - before the building line
 // WHERE THE OFF-ROAD GROUND BEGINS, AND IT IS THE BACK OF THE STREET SECTION, NOT THE KERB OF THE
 // CARRIAGEWAY. Both of these are alignment.js's own numbers - GRADE.platform, "carriageway, kerb and
 // footway: the built platform, all at the road's level", and REACH, the far toe of the earthworks -
 // because two files disagreeing about how wide a road is put the pavement on the batter: the
 // earthworks held 11.2 m of level platform while this file started handing the ground back to the
 // hillside at 6.6 m and had it two thirds handed over by the back of the footway. Measured over the
 // 6,144 cross-sections of a 19 x 19 sweep of seed 413, gradient across the strip: the footway was
 // 3.36% at the median and 19.86% at p99 before the overhaul and 4.35 / 42.45 after it, against a
 // carriageway that stayed where it was. The fade now runs over exactly the band the earthworks grade.
 //
 // GETTERS, not values, and that is not style: this file and alignment.js are a cycle (alignment ->
 // world -> terrain -> alignment), so whichever is imported first runs the other's body before its own
 // consts exist, and a const read here at module-body time would be in its temporal dead zone. The same
 // trap alignment.js's own `var natural` records. A getter is read when the ground is, long after both
 // bodies have run.
 get platform(){return PLATFORM},   // the built platform: off-road detail and the bench start here
 get detailFrom(){return REACH},    // ...and are fully handed over at the earthworks' far toe
 blend:[.3,.7],    // profiles blend over this part of the way between two region centres
}
// WHICH DISTRICTS ARE WATER - ASKED OF THE FILE THAT DECIDES WHERE THE WATER IS, not listed here.
//
// This was a typed list of twelve names, and it was exactly hydrology.js's own two declarations added
// together: STILL (the datum - ocean, sound, bay, lakes, oasis) and the keys of CH (every channel).
// Every name except one. 'Stone bridge river', the bamboo forest's river, was added to CH and never
// here, so to this file those chunks were DRY LAND: the ring field never found the water, maskDist
// came back with the distance to some other water chunks away, and the mask that brings the land down
// to meet its river did not run at all. The monsoon highland stood at its own 40 m right up to a river
// whose surface is 1.65 m, and the bank between them was a 29.66 m step over the 4 m between two
// samples of the ground mesh - 741% out of the water, every one of the 52 wall-steep banks in the
// world and the only place tools/flowline.mjs could find one (seed 413 at -3441,-3144).
//
// A list of what is water, kept by hand, in the file that is not the one deciding what is water, is a
// list that goes stale the next time a biome is added. Derived, a new channel in CH is water here the
// moment it exists. (Breakwater is deliberately in neither: breakwater.js brings the coast town's land
// down to its own harbour - see the note further down this file, and city/world.js.)
//
// LAZILY, not at this file's top. terrain.js, world.js and hydrology.js are a cycle, so whichever is
// imported first runs the others' bodies before its own finishes and a const read up here would be in
// its temporal dead zone - the trap alignment.js's `var natural` records. `watery()` memoises per
// chunk, so the build happens once and the extra call is nothing.
let WATERS=null
const WATERY=()=>WATERS||(WATERS=new Set([...STILL,...Object.keys(CH)]))

// value noise: smooth, -1..1, one random value per whole-number lattice point
const rnd=(s,i,j)=>{let h=Math.imul(s^Math.imul(i,374761393)^Math.imul(j,668265263),1274126177);h^=h>>>13;h=Math.imul(h,1103515245);return((h^h>>>16)>>>0)/4294967296}
function vnoise(s,x,y){
 const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy)
 const a=rnd(s,i,j),b=rnd(s,i+1,j),c=rnd(s,i,j+1),d=rnd(s,i+1,j+1)
 return (a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*2-1
}
// A value-noise octave with a one-cell memo, and the reason every slow field here is built from one.
// Counted exactly - by counting lattice hashes, not by timing anything on a Mac with sixteen agents on
// it - one height sample off the plain field asks for 32.6 hashes; with the district swell and the
// street-scale layer added it asked for 84.6. Every one of those fields is slower than a chunk is wide,
// so the 169 samples of a chunk's height grid land in the same lattice cell over and over and ask for
// the same four corner values: hundreds of hashes where four would do. With the memo it is 16.6, which
// is half of what the field cost BEFORE any of this went in.
//
// This is a CACHE, not an approximation. It is keyed on the cell and the seed, and rnd(s,i,j) depends on
// nothing else, so it hands back exactly the number the arithmetic would: the field is unchanged, the
// world is the same world, and two neighbouring chunks still agree at their shared edge without talking.
// Two call sites that alternate must not share one, which is why there is an instance per field rather
// than one memo inside vnoise - sharing the swell's two memos with the warp's cost all of the benefit.
//
// SIXTEEN SLOTS AND NOT ONE, and the reason is a hole in how the first version was measured. A single
// slot is perfect for grid(), which walks a chunk row by row so every sample lands in the cell the last
// one did - and that is the walk the first hash count used, so it reported the whole change costing 8%.
// But grid() is not the only caller: props, roads and placement ask for heights at scattered points,
// and a one-slot memo misses on every one of those AND adds a compare. Counted on both walks:
//
//                              before these layers   one slot   sixteen slots
//   row by row, as grid() walks        21.9            25.5         20.2
//   scattered, as props ask            47.5            94.7         47.6
//
// So the one-slot version doubled the cost of every scattered height in the world while the number I
// had quoted said 8%. The lesson is the one AUDIT.md keeps repeating in other words: when a measurement
// samples, the ORDER it samples in is part of the assertion. Measure the access pattern the code has,
// not the one that flatters the cache.
function octave(){
 const S=16,M=S-1
 const ki=new Int32Array(S).fill(0x7fffffff),kj=new Int32Array(S),ks=new Float64Array(S)
 const va=new Float64Array(S),vb=new Float64Array(S),vc=new Float64Array(S),vd=new Float64Array(S)
 return (s,x,y)=>{
  const i=Math.floor(x),j=Math.floor(y),h=(i*7+j*13)&M
  let a,b,c,d
  if(ki[h]===i&&kj[h]===j&&ks[h]===s){a=va[h];b=vb[h];c=vc[h];d=vd[h]}
  else{a=rnd(s,i,j);b=rnd(s,i+1,j);c=rnd(s,i,j+1);d=rnd(s,i+1,j+1)
       ki[h]=i;kj[h]=j;ks[h]=s;va[h]=a;vb[h]=b;vc[h]=c;vd[h]=d}
  const fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy)
  return (a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*2-1
 }
}
const nHilly=octave(),nMacro1=octave(),nMacro2=octave(),nSwell1=octave(),nSwell2=octave(),nGrain=octave(),
      nDir=octave(),nMid=[octave(),octave()],nBraid=[octave(),octave()],nFine=octave(),
      nWarpX=octave(),nWarpY=octave(),nDetail1=octave(),nDetail2=octave()
const smooth=(e0,e1,x)=>{const t=Math.min(1,Math.max(0,(x-e0)/(e1-e0)));return t*t*(3-2*t)}
const mod=(x,n)=>(x%n+n)%n

// The district scale: 0..amp over a very long lattice, with a second octave at 43% of it so the rises are not all the
// same size. It replaces a product of two sines, which is the one shape a landscape may never be made of - a product
// of sines is a chessboard, with a hilltop at a predictable interval for ever in both directions.
function swell(s,P,x,y){
 if(!P.swell)return 0
 const [L,A]=P.swell
 return ((nSwell1(s^0x4c2b,x/L,y/L)*.62+nSwell2(s^0x1f07,x/(L*.43),y/(L*.43))*.38)*.5+.5)*A
}
// THE INTERMEDIATE SCALE - 80 to 300 m, the length of a block or four, the scale at which a street climbs, crests and
// drops away out of sight. It is the one scale the city never had, and the reason the world read as a flat tabletop
// with buildings standing on it however much elevation the profile table claimed.
//
// Three things stop it from being one artificial world in place of another (the brief forbids identical repeating
// hills, predictable intervals, uniform bumps, and one noise function per road segment):
//
//  - GRAIN. The land is grained in one of three directions, blended by fields slow enough that a whole neighbourhood
//    shares one: its valleys run one way, the district next door's another. A street across the grain climbs its
//    whole length; the street at right angles to it stays level while the land either side does the work. The angles
//    are FIXED and only their weights move with position - an angle that turned with position would give the
//    gradient a term proportional to |x|, which is a cliff on the far side of the map.
//  - WARP. The sample point is displaced by a slower noise, so crests meander and nothing lands on a lattice.
//  - THE RELIEF ITSELF VARIES. A slow field decides how much of this a neighbourhood gets at all - from none, a
//    genuinely level plain, which is honest geography and which notflat.mjs needs a pool of to measure the ride on,
//    to the full amplitude. Flat is allowed when it is a decision; what is not allowed is flat by default.
//
// Every term is smooth in x and y, and that is not a style note. The ground is drawn and driven on as 4 m facets and
// game.js launches a car when the ground's rate of climb drops by more than 1 m/s in a frame, so a CREASE in the
// slope is a ramp - which rules out the obvious way to make a sharp ridge line. Ridged noise (1-|n|) is a crease by
// construction and may not be used on a road; the dune term below gets away with it only because it is off-road.
// For the same reason there is no Math.max or Math.min of a height here, and no boolean: smooth() clamps with zero
// slope at both ends, a bare clamp does not.
const GRAIN=[[.42,2.7],[1.94,2.2]]   // the two ridge directions, and how much longer along one than across
const SINK=.40                       // where in 0..1 of the noise "the level of the land around here" sits
// THE LEAST OF THIS SCALE ANY NEIGHBOURHOOD MAY GET, and it is not zero any more.
//
// `grain` below decides how much of the intermediate scale a neighbourhood gets at all, over a 1150 m
// lattice, and it used to reach zero - "a plain, on purpose". A plain IS honest geography inland, where
// the macro landform still carries the district scale. It is not honest beside water, and that is where
// it was landing: region.js's cone holds the macro landform at EXACTLY nothing for the first 104 m from
// any shore (MACRO.quay, which is what keeps a waterfront street level across its width and is
// immovable), so within a block of the water this layer is the only thing left that can make a street
// climb. Where `grain` was also near zero there was nothing at all.
//
// Measured, seed 4242, the street at x=384 - 67 m from the Bluewater Bay channel, which geography.mjs
// walks as ordinary road: `grain` reads 0.09-0.26 along it against 0.43-1.00 on the hill 200 m north,
// and a city profile declaring mid:[280,24] delivered 0.88 m over 339 m - the worst dead-level run in
// the world and the one failure geography.mjs reported about the city itself. The same 339 m carries
// 6.96 m on the pre-overhaul checkout (bf4cde1), so this was a regression and not an old flat.
//
// With the floor at 0.35 that run carries 1.74 m and the longest level run anywhere falls from 339 m to
// 274 m against the 300 m limit. The price is the one SINK exists to watch - a higher mean is a steeper
// bank on every coast - and it was real, so SINK is RAISED from 0.34 to 0.40 to pay it back. Measured,
// floor alone then floor with SINK 0.40, against the tree as found:
//
//   crossfall, all roads      2.45% -> 2.59% -> 2.49%   (limit 3%)
//   notflat, body             0.487g -> 0.543 -> 0.517  (limit 0.6)
//   tools/pass.mjs worst      0.352 -> 0.373 -> 0.341   (ceiling 0.32, red on all three)
//   4 m facet kink, p99       0.126 -> 0.130 -> 0.116
//   basins, district spread   12.8 m -> 12.8 -> 12.4    (floor 11)
//
// SINK pays for the floor in every column but one. It costs 0.4 m of district spread and 1.4 m of seed
// 413's mean ground, and buys back two thirds of the ride and the whole of the shore-bank steepening -
// which is what the mean was ever about. (The hand-off that found the grain gate said to LOWER SINK to
// pay for the floor; it is the other way round. SINK is where in 0..1 of the noise the surrounding land
// sits, so raising it takes height off.)
//
// The variation is still varied - 0.35 to 1 is a neighbourhood three times hillier than its neighbour -
// and a flat that is wanted is declared in city/flats.js, which is where a flat by decision belongs.
const LEAST=.35
function midRelief(s,P,x,y){
 if(!P.mid)return 0
 const [L,A]=P.mid,[Lf,Af]=P.fine||[0,0],V=P.vary||1200,o2=P.braid||0
 const grain=LEAST+(1-LEAST)*smooth(.06,.5,nGrain(s^0x6b3d,x/V,y/V)*.5+.5)
 const k=L*.13                                   // the warp, kept well under the wavelength it displaces
 const px=x+nWarpX(s^0x51e3,x/(L*2.3),y/(L*2.3))*k, py=y+nWarpY(s^0x7a05,x/(L*2.3)+9.4,y/(L*2.3)-6.1)*k
 // Which way the land is grained here: a PARTITION OF UNITY between the two directions - mostly all of
 // one or all of the other, turning over a district's width. It has to be a partition and not an average,
 // and getting that wrong cost a measurement. Averaging three independent noise fields, which was the
 // first thing tried, throws two thirds of the amplitude away because three fields rarely agree: the
 // blend only ever came out between 0.14 and 0.44 of its range, so a 9.5 m layer delivered under 3 m of
 // relief, and all the change did was raise the mean and steepen every shore in the world.
 const a=smooth(.30,.70,nDir(s^0x3b17,x/(V*1.7),y/(V*1.7))*.5+.5)
 let h=0
 for(let g=0;g<2;g++){
  const [ang,q]=GRAIN[g],ca=Math.cos(ang),sa=Math.sin(ang),u=(px*ca+py*sa)/(L*q),v=(py*ca-px*sa)/L
  // two octaves along the same grain - a ridge with spurs off it, which is what puts a crest on a street
  // instead of one long ramp. One octave alone reads as a hillside; this reads as hill country.
  //
  //
  // THE WAVELENGTHS HERE ARE A RIDE/SIGHTLINE TRADE AND BOTH SIDES OF IT ARE MEASURED. What a shorter
  // wavelength costs the car goes as amplitude over wavelength SQUARED - the ground's vertical
  // acceleration at speed v is v^2 * h'' - while what it buys the driver goes as the amplitude alone,
  // because what hides the road ahead is the HEIGHT of a crest, not how often one comes. So lengthening
  // looks free and is not: taking `fine` from 96 m to 135 m and the braid from 0.42 to 0.54 bought
  // 0.479g rms instead of 0.595 - and cost the thing this whole layer exists for. Measured on ordinary
  // inland city streets, same tree, same seed, with the layers in and out:
  //
  //        96 m / 0.42   hidden at 188 m, 2.18 crests/km, 10.4% of streets never hide anything
  //       135 m / 0.54   hidden at 228 m, 1.80 crests/km, 16.9% - WORSE than no layer at all (204 m)
  //
  // The same amplitude spread over a longer wavelength is a hillside and not a hill. Shorten before
  // you reach for more amplitude, and check the ride with tools/geo-ride.mjs rather than assuming.
  const n=nMid[g](s^(0x9d2b+g*0x7919),u,v)*(1-o2)+(o2?nBraid[g](s^(0x51af+g*0x3d7b),u/.42,v/.42)*o2:0)
  h+=(g?a:1-a)*(n*.5+.5)
 }
 // Measured from the level of the land around it (SINK), not from the bottom of its own range. A layer
 // that only ever adds height jacks the whole city up by half its amplitude, and the water mask brings
 // whatever height it finds down to the water over a fixed distance - so a higher mean is a steeper bank
 // on every coast in the world, which is where the steepest tarmac in this game has always been.
 return grain*((h-SINK)*A+(Lf?(nFine(s^0x2c7f,px/Lf,py/Lf)*.5+.5-SINK)*Af:0))
}
// one biome's height at a point (before the water and the blending)
// HOW FAR THE LAND MAY RISE, with the huge-mountains switch off (city/tune.js bigMountains).
//
// Capped, not retyped. The tallest biome is snow at 78 m and the second is 38, so this is "nothing
// climbs further than ordinary hill country already does" rather than "snow becomes 38" - a biome
// added later with an amp of 90 is covered by the first sentence and not by the second.
const MOUNT_CAP=38
function shape(seed,bio,x,y,e){
 const P=TERRAIN[bio]||TERRAIN.city,s=seed^0x7e44,f=1/P.wave
 const hilly=.55+.9*(nHilly(s^0x1111,x/1700,y/1700)*.5+.5)
 // (0..amp: the land rises from sea level - valleys don't sink below the water and look flooded. Every term added to
 //  it below is 0..amp for the same reason, so no layer of this can push a shore under the sea.)
 let macro=((nMacro1(s,x*f,y*f)*.75+nMacro2(s+77,x*f*2.03,y*f*2.03)*.25)*.5+.5)*P.amp*hilly
 // The district scale and the street scale, faded in clear of the tutorial block - the 280 m around the origin that
 // alignment.js also leaves off the street warp, and that the sine lattice this replaces was faded out of too.
 const fade=smooth(75,280,Math.hypot(x,y))
 if(fade)macro+=fade*(swell(s,P,x,y)+midRelief(s,P,x,y))
 // ...and then the land eases onto a soft floor rather than being CLAMPED at the water. A clamp is a
 // crease in the slope, and a crease is a ramp the car takes off over; this is smooth everywhere and its
 // derivative is between 0 and 1, so it can only ever make a gradient gentler. Below it the lowest ground
 // in a biome sits half a metre up instead of at the water line.
 macro=(macro+Math.sqrt(macro*macro+LAND*LAND))*.5
 const wild=bio==='volcano'||bio==='desert'||bio==='snow'
 const off=smooth(TERRAIN.platform,TERRAIN.detailFrom,e)
 if(!off)return macro
 let d=(nDetail1(s+3,x/55,y/55)*.7+nDetail2(s+5,x/23,y/23)*.3)*P.detail
 // dunes: long ridges across the wind, crisp on top
 if(P.dunes){const r=1-Math.abs(vnoise(s+9,x/70+y/160,y/38));d+=(r*r-.4)*P.detail*1.6}
 if(wild){
  const knoll=smooth(7,22,e)
  const mass=vnoise(s+811,x/72,y/72)
  d+=knoll*Math.max(0,.32+mass)*(bio==='volcano'?7:3)
 }
 return macro+d*off
}
// The road surface itself. A real road is never a flat plane: it settles over the years, it gets resurfaced in
// patches, and it is built with a crown down the middle to shed water. A road with none of that reads as a painted
// stripe laid over the hills, which is what these were.
//
// The warning at the top of this file still stands, and it is the whole difficulty of doing this: the amplitude has
// to fall as the wavelength falls. Thirty centimetres over seventy metres is a crest you float over and feel in your
// stomach. The same thirty centimetres over seven metres is a car bouncing off its bump stops. So the long roll
// carries nearly all of the height, the short heave is a quarter of it, and nothing here is shorter than the 4 m
// sample grid could draw anyway - below that it would only alias.
//
// floor is the point of the exercise: even in a biome with almost no relief the road still rolls this much, so there
// is no perfectly flat road anywhere in the world. cap keeps a desert road from turning into a rally stage.
// Tuned by what a car actually feels, not by what the numbers look like. For a wave of amplitude A and length L at
// speed v the vertical acceleration is A*(2*PI*v/L)^2, so the short wave is the dangerous one: at 30 m/s a 26 m wave
// needed only 13 cm to throw half a g, which is a judder, not a road. Lengthening it to 40 m buys back the amplitude.
// City roads land around a quarter of a g at speed; the roughest back roads about half. cap is what stops a desert
// road becoming a rally stage.
//
// The rest of the knobs shape the road rather than roughen it, and they are read where they are used below:
// crown (the camber), settle and rut (the dish the wheels wear, and how far out it sits), dip and cross (the bowl
// at a crossroads and how wide it is), flatten (how much of the crown that crossroads takes away) and gate (how
// widely the junction shaping fades out where the road is not on the plain street grid).
export const ROAD={roll:[74,.45],heave:[40,.12],crown:.09,floor:.55,cap:1.1,settle:.03,rut:4.2,dip:.05,cross:17,flatten:1,gate:[.5,6]}
function roadSurface(s,P,x,y,e,on,crownK=1){
 if(on<=0)return 0
 const rough=Math.min(ROAD.cap,Math.max(ROAD.floor,P.detail))
 const [wr,ar]=ROAD.roll,[wh,ah]=ROAD.heave
 const roll=(vnoise(s^0x2d10,x/wr,y/wr)*ar+vnoise(s^0x5a21,x/wh,y/wh)*ah)*rough
 // the crown: highest along the centre line, falling away to the gutters - a parabola, as it is on the real thing
 const t=Math.min(1,e/TERRAIN.roadEdge)
 return (roll+ROAD.crown*(1-t*t)*crownK)*on
}
// What the 4 m sample grid can and cannot hold is the whole shape of this function, so say it plainly: the mesh and
// the physics read one height every 4 m, which means a wheel rut 1.2 m across - the real thing - cannot be drawn at
// all. It would alias into noise and the car would judder on it. What a 13.2 m road CAN hold is the sample on the
// centre line and the one 4 m out, so the lane reads as a shallow dish between the crown and the kerb: the settle.
// That is where a road wears - under the wheels, not in the middle and not in the gutter - and it deepens and eases
// along the road over about 70 m, the way a road resurfaced in patches does.
//
// At a crossroads the two roads' crowns cannot both win. A real junction flattens its camber and settles into a
// shallow bowl the gutters drain into, so here the crown fades out over the corner (crownK) and the bowl takes its
// place: a dip you feel through the car, not a pothole. Both shapes are smooth and periodic across the chunk grid,
// so neighbouring chunks draw the same junction.
const bowl=(u,v)=>{const t=Math.hypot(u,v)/ROAD.cross;if(t>=1)return 0;const q=1-t*t;return q*q}
// (every term here is continuous in x and y, and that is not a style note: game.js launches a car when the ground's
//  rate of climb drops by more than 1 m/s in a frame, so a step of a centimetre and a half - a noise field that
//  switched from reading along x to reading along y at the diagonal, say - is a kerb the car takes off over. That
//  one cost a measurement: 13 take-offs over 10 km became 44.)
function roadWear(s,x,y,u,v,on){
 if(on<=0)return 0
 const c=Math.min(u,v)
 const dish=Math.exp(-(((c-ROAD.rut)/2.4)**2))*(.55+.45*(vnoise(s^0x4f19,x/70,y/70)*.5+.5))
 return -(bowl(u,v)*ROAD.dip+dish*ROAD.settle)*on
}
// The roll that is left where the shore mask has taken the hills away. Long, low, and never negative: it only ever
// lifts the land, so no beach is pushed under the sea by it.
function coastRoll(s,x,y,D){
 // three octaves, not two: two can come out near enough to a straight line over any one patch of ground, and a
 // patch of ground that happens to be a plane is the thing this whole file exists to prevent. The shortest is the
 // same 21 m scale the ordinary off-road detail already uses, and it is off-road only, so it is nothing a car
 // meets on a road.
 const a=(vnoise(s,x/58,y/58)*.55+vnoise(s+131,x/33,y/33)*.3+vnoise(s+977,x/21,y/21)*.15)*.5+.5
 return a*Math.min(.45,Math.max(.22,D*.6))
}
// the water mask at a chunk corner: how many chunks out the nearest water is (0 when a chunk touching the corner has
// some), over TERRAIN.shore, 0..1 (cached; the chunks' zones are cached too)
const corners=new Map,wet=new Map,corners2=new Map,wet2=new Map
// ...and a district whose water is in only SOME of its chunks is asked which (world.js SHORE `has`):
// eight chunks in nine of an oasis are dry sand, and taking the district's name for it put 424 m of
// level road beside one. See the note on SHORE in city/world.js.
const hasWater=(seed,i,j,z)=>{const S=SHORE[z];return S&&S.has?S.has(seed,i,j):true}
const watery=(seed,i,j)=>{const k=seed+':'+i+','+j;let v=wet.get(k);if(v===undefined){const z=zone(seed,i,j);v=WATERY().has(z)&&hasWater(seed,i,j,z);if(wet.size>60000)wet.clear();wet.set(k,v)}return v}
// (...and the same for the water the cliffs must come down to: any but a cliff coast's own ocean - coast.js)
const low=(seed,i,j)=>{const k=seed+':'+i+','+j;let v=wet2.get(k);if(v===undefined){v=watery(seed,i,j)&&!(zone(seed,i,j)==='Open ocean'&&cliffs(seed,Math.floor(i/OC),Math.floor(j/OC)));if(wet2.size>60000)wet2.clear();wet2.set(k,v)}return v}
// WHERE THE WATER ACTUALLY IS INSIDE A WET CHUNK, AND WHY THE MASK HAS TO KNOW.
//
// A Bluewater Bay chunk is 48 m across and the water in it is an 11 m band down the middle (world.js
// BAY.water), with a beach either side and a street along each chunk edge. A lake and the ocean hold a
// 13 m beach inside the edge of their block. Every river and canal is a band too - channels.js CH
// declares each one's, "read straight off world.js surface(), the one place that decides what is water".
//
// The mask took none of that: a chunk with water anywhere in it counted as water all over, so BOTH
// streets along a channel's chunk sat at the water's own level for as far as the channel ran. Measured
// on seed 413: 816 m of road at x = 0 and 796 m at x = 48 that never changed height by half a metre,
// through four districts, and 72% of every shore road in the world inside a 150 m level window - one in
// three north-south arterials in the city. The hills were never missing; the mask multiplied them by
// exactly zero. (Measured with the mask switched off altogether: the same waterfront carries 2.28% of
// median gradient and 236 m of level run. It was all there under the water.)
//
// So the land comes down to the WATER'S OWN EDGE now. `in` is how much further out that edge is than
// the chunk's; `axis` is 'u' for a band across a chunk (its ends are more water, so nothing tapers
// along it) and 'block' for water that fills whole chunks and keeps a beach wherever its block meets
// dry land. A chunk declaring neither is exactly what it was.
const shoreOf=z=>{
 const S=SHORE[z];if(S)return S
 const b=CH[z]&&CH[z].band
 return b?{in:B/2-(b[1]-b[0])/2,axis:CH[z].axis}:null
}
const bands=new Map
function bandAt(seed,i,j){           // {in, axis} for this chunk's own water, or null
 const k=seed+':'+i+','+j;let v=bands.get(k)
 if(v===undefined){
  v=watery(seed,i,j)?shoreOf(zone(seed,i,j)):null
  if(bands.size>60000)bands.clear();bands.set(k,v)
 }
 return v
}
const insetAt=(seed,i,j)=>{const b=bandAt(seed,i,j);return b?b.in:0}
// How far THIS POINT is from the water inside its own chunk, in metres, 0 on the water and `in` at the
// chunk edge where the ring field takes over. Both rules are a distance to a rectangle, so both land on
// the chunk's own edge with the same unit gradient the ring field has - the two meet with no crease.
function inside(seed,ci,cj,x,y,b){
 if(b.axis==='u'){const q=x-ci*B-B/2;return Math.min(b.in,Math.max(0,Math.abs(q)-(B/2-b.in)))}
 if(b.axis==='v'){const q=y-cj*B-B/2;return Math.min(b.in,Math.max(0,Math.abs(q)-(B/2-b.in)))}
 // 'block': the beach stands only on the sides that face dry land, so a chunk in the middle of a lake
 // has none and one on its rim has it on the rim side. The sides are read from the neighbours, which
 // is what keeps this the same answer from either chunk of a shared edge.
 const a=b.in
 const x0=ci*B+(watery(seed,ci-1,cj)?0:a),x1=(ci+1)*B-(watery(seed,ci+1,cj)?0:a)
 const y0=cj*B+(watery(seed,ci,cj-1)?0:a),y1=(cj+1)*B-(watery(seed,ci,cj+1)?0:a)
 const dx=Math.max(0,x0-x,x-x1),dy=Math.max(0,y0-y,y-y1)
 return Math.min(a,Math.hypot(dx,dy))
}
// HOW FAR THE WATER IS FROM ONE POINT, in chunks: the ring field between chunk corners, and then the
// band inside a banded chunk taken off it. Written as a function because `under()` asks it twice near
// a shore - once at the road's own centre line, which is what benches the carriageway, and once at the
// point itself, which is what stops that bench reaching into the water (see "THE BUILT PLATFORM STOPS
// AT THE WATER" below). Away from water it is asked once, as it always was.
function maskDist(seed,px,py){
 const mi=Math.floor(px/B),mj=Math.floor(py/B),u=px/B-mi,v=py/B-mj
 const d=dry(seed,mi,mj)*(1-u)*(1-v)+dry(seed,mi+1,mj)*u*(1-v)+dry(seed,mi,mj+1)*(1-u)*v+dry(seed,mi+1,mj+1)*u*v
 // ...and inside a banded chunk, back down to the band itself. Every corner of such a chunk carries its
 // inset, so this takes the whole of it off at the water and none of it at the chunk's own edge - where
 // the ring field takes over with exactly the same unit gradient, so the two meet with no crease in the
 // ground. What comes out is one continuous distance to the water, in chunks: zero on the channel,
 // 18.5 m at the street along the chunk edge, and the ring count beyond.
 const own=bandAt(seed,mi,mj)
 return own?Math.max(0,d-(own.in-inside(seed,mi,mj,px,py,own))/B):d
}
function rings(seed,ci,cj,S,wetAt,cache,inset,exact){
 const k=seed+':'+ci+','+cj;let v=cache.get(k)
 if(v===undefined){
  v=S
  // A RING COUNT IS NOT A DISTANCE, and for a long time this returned one.
  //
  // The search walks square (Chebyshev) rings out from the corner and used to stop at the first ring
  // holding any water, returning that ring's INDEX plus the water's inset. So a lake two chunks north
  // and two chunks east was "2", exactly like one two chunks due north, when it is 2.83 away; and -
  // the part that shows - a water laid out on a LATTICE puts every corner for miles at the same ring.
  // The oasis pools sit in one chunk in nine, so every corner of the column at x = -1152 on seed 413
  // was at ring 1 to the last bit, the mask held the land at 0.256 of its height for the whole of it,
  // and 366 m of the polder road never changed height by half a metre (tools/geography.mjs calls 300
  // a tabletop). The land was there - the mask multiplied it by a constant, because its only input
  // was a constant.
  //
  // So every wet chunk a ring holds is measured: the distance from this corner to that CHUNK'S OWN
  // BOX, in chunks, plus whatever inset its water declares. Euclidean distance is never smaller than
  // the Chebyshev ring it was found in, so a hit at ring r can still be beaten by one at a further
  // ring - the search therefore runs on until the ring index passes the best distance found, which is
  // one or two extra rings and no more. (Still O(ring^2) per corner over a handful of rings, and a
  // corner is cached and shared by the four chunks that meet at it: this is paid once per corner of
  // the world, not once per sample. Counted over a 19 x 19 chunk sweep of seed 413, 1.9% more wetAt
  // lookups, every one of them a cache hit after the first.)
  //
  // The whole of a ring is scanned rather than stopped at the first hit, because two chunks in one
  // ring can be two different waters: a bay channel 18.5 m inside its chunk and a lake that fills its
  // own. The nearest water wins.
  for(let r=0,stop=S;r<S&&r<=stop;r++)
   for(let a=-1-r;a<=r;a++)for(let b=-1-r;b<=r;b++)
    if((Math.max(-1-a,a)===r||Math.max(-1-b,b)===r)&&wetAt(seed,ci+a,cj+b)){
     // the corner is at (0,0) and the chunk at (a,b) covers [a,a+1] x [b,b+1] in chunk units
     const dx=Math.max(0,a,-(a+1)),dy=Math.max(0,b,-(b+1))
     const q=Math.hypot(dx,dy)+(inset?inset(seed,ci+a,cj+b):0)/B
     if(q<v){v=q;stop=Math.ceil(q)}
    }
  // ...and then a water that declares a SHAPE rather than a band, which answers the whole distance
  // itself from this corner (world.js SHORE, waterNear). The ring count cannot see into a chunk that
  // is mostly dry land - the bay-channel fault again, on a coast with no single inset, since the
  // harbour's chunks hold quay, beach, town and headland as well as water. The nearest water wins,
  // as it does between two rings.
  // AFTER the loop, never before it: the loop runs while `v===S`, so setting v first switched the ring
  // search off altogether. Measured on seed 413 at -568,-256, where a lake sits one chunk west: the
  // bank it climbs went from 12.4 m over 56 m to 8.7 m over 8 m - a 180% step between two road samples
  // 2 m apart - because the lake was never looked for at all. A short circuit that is also a guard is
  // the kind of thing that only shows up where two waters are near each other.
  if(exact){const q=exact(seed,ci*B,cj*B)/B;if(q<v)v=q}
  if(cache.size>40000)cache.clear();cache.set(k,v)
 }
 return v
}
// A DISTRICT THAT SHAPES ITS OWN GROUND IS NOT SHAPED BY THIS MASK. That is already why 'Breakwater'
// is not in WATERY above - breakwater.js brings the coast town's land down to its own harbour, and a
// second fade over the top is two answers to one question (measured: letting it in put the coast road's
// ground 1.93 m off its own height on 63 of 100 seeds). So the declared harbour distance is used for
// the country OUTSIDE the coast, which had no answer at all, and the coast keeps its own. The two meet
// without a step because this is read at chunk CORNERS and the corner row along the boundary is shared,
// and because the city's fade is 1.5 chunks - long saturated at any distance a boundary corner sees.
const outside=(seed,x,y)=>coastChunk(Math.floor(x/B),Math.floor(y/B))?Infinity:waterNear(seed,x,y)
const dry=(seed,ci,cj)=>rings(seed,ci,cj,TERRAIN.shore[1],watery,corners,insetAt,outside) // (chunks to the water's edge, 0..8)
const CLIFF_OFF=3                                                               // (cliffs: gone this many chunks from other water)
const dry2=(seed,ci,cj)=>rings(seed,ci,cj,CLIFF_OFF,low,corners2)
// The Heights' hill in block (bx, by) (3 x 3 chunks), or null: the whole block when it's all The Heights; two of its
// columns when the third isn't (the bay's column, the Strip's) - a smaller hill, as steep; none where an expressway
// runs through (its deck keeps level - roads.js). The hill never reaches past the Heights chunks: nothing steps up to it.
const hills=new Map
function hillOf(seed,bx,by){
 const k=seed+':'+bx+','+by;if(hills.has(k))return hills.get(k)
 const hx=bx*3,hy=by*3;let h=null
 if(![0,1,2].some(k=>mod(hx+k,18)===4||mod(hy+k,18)===13)){
  const c=[0,1,2].map(a=>[0,1,2].every(b=>zone(seed,hx+a,hy+b)==='The Heights'))
  if(c[0]&&c[1]&&c[2])h={x:(hx+1.5)*B,y:(hy+1.5)*B,rx:72,ry:72,top:HILL}
  else if(c[1]&&(c[0]||c[2]))h={x:(hx+(c[0]?1:2))*B,y:(hy+1.5)*B,rx:48,ry:72,top:HILL*48/72}
  // THE LAND FIRST, THEN WHAT IS BUILT ON IT - and a block that is already a hill does not need a
  // second one laid on top of it.
  //
  // This dome goes on in baseHeight() AFTER everything else, and `useGround` hands the earthworks
  // `under(seed,x,y,1e4)` - "the ground before any mountain, hill or gorge on it" - so no street
  // across it is ever graded into it: its gradient is added WHOLE to whatever the land was already
  // doing. That was harmless while a district was a coin toss, which is what world.js pickArea used
  // to be. It stopped being harmless when `suit` started choosing The Heights FOR hillside ground
  // (world.js, "THE LAND FIRST, THEN WHAT IS BUILT ON IT"): every one of these domes now stands on a
  // slope by construction, and the two gradients add.
  //
  // Measured on seed 413, the block at chunks (-18..-16, 63..65): its western column is a bay, so
  // this is the narrow variant, 10 m over a 48 m radius. The land climbs out of the bay channel at
  // 19-24% and the dome adds its own 16% over the SAME 48 m, so the street up it reads 40.4% between
  // two samples 2.2 m apart - past the 40% tools/geography.mjs calls a cliff, and 42.3% measured
  // straight along y=3120. No local operator touches it: a shore fade on the dome long enough to
  // help (144 m) costs the crest 4 of its 7.9 m and still leaves 34.7%, a SHORT one makes it worse
  // (48.9% at 60 m, because a fade is itself a gradient), and deriving the shore mask's own run from
  // the height it hands back moves it by one point. GEOGRAPHY.md reached the same conclusion about
  // the 52% at 864,64: nothing local reduces a sustained grade between two fixed endpoints.
  //
  // So the hill asks what is already there, the way the railings and the markers learned to. Over the
  // footprint, if the land's own relief already reaches the hill's full height, the hill is not
  // built: the district keeps its character from the land, which is giving it MORE relief than the
  // dome would have. Measured over a 81 x 111 chunk sweep of seeds 413 and 4242, the land's relief
  // across a Heights footprint runs 4.5 to 18.9 m against tops of 10 and 15, so this drops 3 of the
  // 11 hills on seed 413 and 7 of the 21 on 4242 and leaves every other one exactly as it was. The
  // hillside class's 144 m relief barely moves with them (median 27.8 -> 26.4 m, minimum 6.3 either
  // way) because that relief was never the dome's.
  //
  // IT CANNOT STEP THE GROUND. The dome is (1-d*d)^2 and so is zero WITH zero slope at d=1, which is
  // its own block boundary: taking one away changes nothing at its rim, whatever the neighbouring
  // block decided.
  //
  // AND IT IS PAID ONCE PER HILL. hillOf is cached per 3 x 3 block, so this is 21 ground samples per
  // Heights block in the world and none anywhere else - against the 1,521 that block's own mesh takes
  // (+1.4%, and only on the first chunk of it to stream). `under(..., 1e4)` is the same call
  // `useGround` already makes: past every road fade, so it reads the LAND and not a benched street.
  // (It samples the footprint every half radius - 24 x 36 m. This is a relief, not a gradient; the
  //  only thing a finer grid would add is the road surface, which is not the land's.)
  if(h){
   let lo=1/0,hi=-1/0
   for(let a=-1;a<=1;a+=.5)for(let b=-1;b<=1;b+=.5){
    if(Math.hypot(a,b)>1)continue
    const v=under(seed,h.x+a*h.rx,h.y+b*h.ry,1e4)
    if(v<lo)lo=v;if(v>hi)hi=v
   }
   if(hi-lo>=h.top)h=null
  }
 }
 if(hills.size>20000)hills.clear();hills.set(k,h);return h
}
export const hillAt=(seed,ci,cj)=>hillOf(seed,Math.floor(ci/3),Math.floor(cj/3))
import {relief,join} from './region.js'
import {coastChunk,soundChunk,bwHeight,bwLand,bwNear,useBase} from './breakwater.js'
// the height at (x, y): the coast south of the start (breakwater.js) works its own out from the town's round it; the
// sound beyond it is all water
// THE SEAM FLATTENS, which were three copies of one shape with one fault in it.
//
// A hand-authored region hands over to the procedural field at a fixed height - 12 m, the height the
// north coast's, the mesa's and the frontier's own profiles are all built to equal at their ends -
// and these bands bring the surrounding land to meet it. Each was a smoothstep of FIXED length: 38 m
// either side of y=864, 80 m either side of y=2016, 93 m either side of the frontier's two ends.
// A smoothstep's steepest point is 1.5 * drop / length, and while the country outside those seams
// stood at 2-5 m the drop was 2-3 m and the bands were gentle. The macro landform left 15-40 m of
// country standing there and did not touch one of those lengths. Measured on the pass's own approach
// road, seed 36: the drop at y=864 went from 2.33 m over 29 m to 4.31 m over the same 29 m, and the
// road from 20% of grade to 43%. The mesa's north gate went 25% -> 35% (tools/starfall.mjs, seed 1).
// It is the same fault earth.js valleyHeight() had at the valley mouth, at three more sites.
//
// So the RUN follows the drop (region.js join) and nothing else changes: `hold` is how much of the
// band is held dead level at the seam itself, `run` the fade that was written here, `axHold`/`axRun`
// the same two sideways. With a 2 m drop join gives back `run` exactly, so a seam in gentle country
// is the band that has always shipped. Switching the bands OFF, for comparison, measures 1.03 at the
// pass, 1.13 at the mesa and 0.79 at the frontier - they were always doing most of the work.
const seamFlat=(h,s,hold,run,ax,axHold,axRun)=>{
 if(ax>=axHold+axRun)return h
 const r=hold+join(12-h,run)
 return s>=r?h:h+(12-h)*smooth(r,hold,s)*smooth(axHold+axRun,axHold,ax)
}
const ends=new Map(),northEnds=new Map()
// HUGE MOUNTAINS, ON OR OFF (city/tune.js bigMountains). Robert, with a photograph of a towering
// white slope: "add a checkbox for huge mountains like this".
//
// IT WRAPS THE WHOLE ANSWER, and that is the only place it could have gone. I tried it twice
// further in and both were wrong, each in a way that read correctly and changed no pixel:
//   - capping the biome's `amp` did nothing, because the macro term is one of three and the swell
//     and mid relief carry most of the procedural relief;
//   - compressing `shape()`'s output did nothing EITHER, proved by setting it to zero and watching
//     the 212 m peak at 1560,-120 not move a centimetre. The tall ground in this world is not
//     procedural at all: it comes from the hand-built ranges - the divide, the pass, the mesa, the
//     frontier, the north coast - each of which returns its own height from height() below.
// So the cap asks the only question that covers all of them at once: how high is this ground, in
// the end, whoever built it.
//
// tanh and not a clamp: this file says a few lines down that a clamp is a crease in the slope and a
// crease is a ramp a car takes off over. Under the ceiling the land is itself to within a hair,
// above it it bends over; there is no corner anywhere, and sea level is untouched because
// tanh(0)=0, so no shoreline moves.
const MOUNT_CEIL=46
// THE SHORE GATE THE EARTHWORKS ARE HANDED, and the only definition of it. 1 where the shore mask has
// no say, falling to 0 at the water's edge, over the SHORTEST run the mask itself ever takes
// (TERRAIN.shore[0]) - so an earthwork has finished handing over before the land has and there is no
// second bank in it. Exported because "is the shore acting at this point" is a question a check has to
// be able to ask: tools/railshore.mjs asked it with a ring of chunk zones instead and marked a 25 m
// hillside embankment two chunks from a lake as "at the water", which is AUDIT.md's second way a check
// goes blind - the right quantity, measured somewhere else.
export const shoreLay=(seed,x,y)=>ramp(maskDist(seed,x,y),0,TERRAIN.shore[0],.2)
// (TDZ: this sits above height() deliberately - terrain.js, world.js and hydrology.js are a cycle and
//  height() runs while this module body is still executing, the trap the WATERY note further up records.)
export function height(seed,x,y){
 const h=heightRaw(seed,x,y)
 if(switchOf('bigMountains')||!(h>0))return h
 return MOUNT_CEIL*Math.tanh(h/MOUNT_CEIL)
}
function heightRaw(seed,x,y){
 const ci=Math.floor(x/B),cj=Math.floor(y/B)
 if(soundChunk(ci,cj))return 0
 // Flatten the shared saddle on both sides of the chunk seam. The
 // surrounding procedural region can have a different mountain at y=864.
 let h=(y>892&&y<1988&&Math.abs(x)<234)?0:baseHeight(seed,x,y)
 // the natural ground at THIS point, taken now: the earthworks below probe baseHeight at other points
 // and overwrite hydrology's slot (city/hydrology.js naturalAt)
 // ...and the landform it stands on, read in the same breath, because the earthworks below probe
 // baseHeight at OTHER points along their line and each of those overwrites both slots.
 const nat=naturalAt(seed,x,y),lift=formedAt(seed,x,y),raw=h
 // the pool at the foot of Glasswater Falls: guaranteed flat, whatever the terrain round it does
 if(Math.abs(y-1180)<46&&x>-330&&x<-250){
  const k=smooth(46,10,Math.abs(y-1180))*smooth(-330,-300,x)*smooth(-250,-272,x)
  h*=1-k
 }
 if(heights.inside(ci,cj))return heights.relief(seed,x,y,h,baseHeight)
 // TWO-SIDED, like the y=2016 band below it. The comment at the top of this function has always
 // said "on BOTH sides of the chunk seam" and this band did not: it ramped up from 820 and stopped
 // dead at 864, so the flatten held the ground at 12 m up to the line and the north coast started
 // wherever its own profile happened to be on the far side. Measured before this change: seed 4242
 // at x=52 went 12.6 m to 29.7 m across two metres - an 8.58 m step in a single metre, and seed 413
 // at x=-44 a 4.03 m one. That cliff has been shipping. The macro-landform work made it worse (to
 // 37.5 m) rather than causing it, which is how it finally got looked at.
 //
 // WHAT THIS DOES NOT FIX, measured so nobody assumes it did. Over 7 seeds x 26 columns the worst
 // 1 m step across this handover is still 6.29 m (seed 84, x=-84), median 1.49, p90 4.44. Widening
 // or lengthening this band does not touch those - tried 968/150 against 908/105 and the worst went
 // 6.29 to 6.33, i.e. nothing. So the residue has a different cause, somewhere in scenic.js's own
 // profile or the mountains behind it, and it wants its own investigation rather than a bigger
 // hammer here. What this band is responsible for, it now does on both sides.
 //
 // scenic.js's own blend deliberately does not fade on this edge: it relies on its profile equalling
 // 12 at the centreline, which it does not. Carrying the flatten across the line is what makes that
 // assumption true from the other direction, and it is exactly what the 2016 handover already does.
 h=seamFlat(h,Math.abs(y-864),6,38,Math.abs(x),48,57)
 h=seamFlat(h,Math.abs(y-2016),16,80,Math.abs(x),140,100)
 h=seamFlat(h,Math.min(Math.abs(y-frontier.start),Math.abs(y-frontier.end)),15,93,Math.abs(x),130,95)
 if(y>=frontier.start&&y<frontier.end&&Math.abs(x)<288){
  const d=frontier.distance(seed,x,y)
  return frontier.relief(seed,x,y,h)+roadSurface(seed^0x174,TERRAIN.city,x,y,d,smooth(3168,3220,y)*smooth(5472,5420,y)*smooth(ROAD_EDGE+6.4,ROAD_EDGE,d))
 }
 if(y>=2016&&y<mesa.end&&Math.abs(x)<288){
  const d=mesa.distance(seed,x,y)
  return mesa.height(seed,x,y,h)+roadSurface(seed^0x731,TERRAIN.city,x,y,d,smooth(2016,2050,y)*smooth(mesa.end,mesa.end-34,y)*smooth(ROAD_EDGE+7.4,ROAD_EDGE,d))
 }
 if(y>864&&y<2016&&Math.abs(x)<288){
  if(!northEnds.has(seed)){
   if(northEnds.size>64)northEnds.clear()
   northEnds.set(seed,[12,12])
  }
  const [a,b]=northEnds.get(seed)
  const main=northCoast.line(seed,y),d=Math.min(Math.abs(x-main),Math.abs(x-alder.lane(seed,y,main)))
  const on=smooth(864,910,y)*smooth(2016,1970,y)*smooth(ROAD_EDGE+7.4,ROAD_EDGE,d)
  return northCoast.relief(seed,x,y,h,a,b)+roadSurface(seed^0x7e44,TERRAIN.city,x,y,d,on)
 }
 // Flatten the shared saddle so the outgoing road cannot inherit an unrelated regional ridge.
 if(x>=772&&x<=974&&Math.abs(y)<108){
  const saddle=h*(1-smooth(772,812,x)*smooth(974,954,x)*smooth(108,32,Math.abs(y)))
  return x<=864?valleyHeight(seed,x,y,saddle):divideHeight(seed,x,y,saddle)
 }
 if(x>864&&x<2592&&Math.abs(y)<288)return divideHeight(seed,x,y,h)
 if(x>432&&x<864&&Math.abs(y)<144)return valleyHeight(seed,x,y,h)
 if(y>432&&y<864&&Math.abs(x)<144){
  if(!ends.has(seed)){
   if(ends.size>128)ends.clear()
   ends.set(seed,[baseHeight(seed,0,432),12])
  }
  return passHeight(seed,x,y,h,ends.get(seed)[y>648?1:0])
 }
 // the railway's earthworks: the line is surveyed to its own gentle gradient and the ground is cut and
 // filled to meet it (city/rail.js railGround, which is handed baseHeight so it cannot recurse in here)
 // ...and the airfield's: the one deliberately flat thing in the landscape, graded to its own plane
 // and cut and filled back down to the land over a batter that is as long as the earthwork needs and
 // no longer (city/airport.js aptGround, handed baseHeight for the same reason railGround is)
 // (the ground BEFORE those earthworks, which is also what holdWater needs to tell a shore that has been
 //  filled in from one that was always high - city/hydrology.js)
 // THE EARTHWORKS GO ON BEFORE THE COAST TOWN IS CUT INTO THE LAND, NOT AFTER IT. They used to go on
 // after, over a ground that bwHeight had already benched to the coast's own roads - so an airfield's
 // basin, which reaches 60 m past its own area, filled the coast's edge street by up to 0.91 m AFTER
 // the coast road's end had been pinned to the height of the land without it. Done in this order the
 // town is cut into the land the earthworks left, `town` below is what breakwater.js is handed (useBase)
 // and pins its junctions to, and the two cannot disagree. They also fade out with the town's own blend
 // rather than being applied to it: an airfield next door shapes the city street at the town's edge and
 // not the harbour behind it.
 // THE REFERENCE THE STILL-WATER HOLD IS ENTITLED TO: the ground before the EARTHWORKS, which is the
 // natural field plus everything GEOGRAPHY has since put on this point - the landform it stands on
 // (`lift`) and the seam flatten that brings the country to meet a region's handover (`h-raw`), and
 // pointedly not the railway's or the airfield's fill, which is what `pre` now carries and what the
 // hold exists to detect. Without those two terms the hold reads a benched mountain road, or 12 m of
 // made-up ground at the end of the frontier road, as fill standing on a beach and pulls it back down
 // to the water: the frontier's last metre fell 11.64 m in one step on seed 14 (tools/frontier.mjs,
 // 291% of grade against a 22% ceiling, on ground the world calls 'road' right up to it). Where there
 // is no landform and no seam - most of the world - lift and h-raw are both zero and this is exactly
 // the natural ground the hold has always been handed.
 // ...and the airfield's BASIN and the coast town's own land, which are landforms too (city/flats.js
 // calls the playa one outright) and belong in the same sum as the mountain and the seam. The bowl is
 // READ AT ONCE, before bwHeight() goes on to lay the coast town out over base() at other points and
 // overwrite the slot it came from - the same ordering trap formedAt and naturalAt both record.
 // AN EARTHWORK THAT GOES ON AFTER THE SHORE MASK ESCAPES IT, and the airfield's basin did. under()
 // multiplies everything it builds - the macro landform included - by the mask that brings the land down
 // to the water; town() is applied out here, over the finished ground, so the bowl held the land at the
 // field's own level right up to a lakeshore and a lava channel. What stood between that and a wall was
 // hydrology.js's still-water hold, and its gate is a FIXED 0.6 m of natural height - ten metres of
 // ground on a 6% shore - so the whole of the basin came off over six metres: a 71% drop between two
 // road samples at 1152,574 on seed 413 (tools/geography.mjs). Measured, taking the bowl out of the
 // hold's way ALONE is not the answer either: the bowl then stands, and the bank out of seed 7's lava
 // channel goes 32% -> 99% over four metres (tools/flowline.mjs). Both readings say the same thing - the
 // earthwork needs the mask, not a rescue after the fact. `lay` is the mask's own shape (scenic.js ramp)
 // over its SHORTEST declared run, TERRAIN.shore[0]: never longer than the run the land itself got, so
 // the earthwork has finished handing over before the land has and there is no second bank in it. Of
 // the airfield it gates the BASIN only (city/airport.js) - the pavement has to stay level whatever is
 // beside it. Of the railway it gates the whole formation (city/rail.js), because a railway has no
 // equivalent of a runway's right to be level at the point where it runs into the sea.
 const lay=shoreLay(seed,x,y)
 if(coastChunk(ci,cj)){
  const b=town(seed,x,y,h,lay,lift),bowl=aptBasinAt(seed,x,y)
  const pre=bwCoast(seed,x,y,bwHeight(seed,x,y,b))
  // ...and the coast town's own land is a landform too: the headland, the ridge and the spur that
  // bwHeight raises before it cuts the town's roads into them (bwLand). Left out of the sum, the hold
  // read the ridge road benched 26 m up the headland - over a generic field standing at 0.9 m, just
  // inside the hold's own 0.95 m gate - as 25 m of made-up ground on a beach and dragged it back down:
  // 42 points of the ridge road over tolerance on seeds 19, 83 and 100, worst 3.42 m (tools/breakwater).
  // ONLY WHERE IT STANDS ABOVE THE GROUND THE FIELD GIVES, AND ONLY ON LAND, and both halves were paid
  // for: handing the hold bwLand outright instead took the quay's own reference DOWN to the harbour's
  // land and dropped the main road's ground 0.50 m at 18,-500 on seed 46, and crediting it over open
  // water stood one of cutfill.mjs's 1,300 water samples 1.7 mm proud of the waterline.
  const lie=Math.max(0,bwLand(seed,x,y,b)-b)*(1-hydro(seed,x,y).wet)
  return holdWater(seed,x,y,pre,Number.isNaN(nat)?pre:nat+lift+(h-raw)+bowl+lie)
 }
 const pre=town(seed,x,y,h,lay,lift),bowl=aptBasinAt(seed,x,y)
 return holdWater(seed,x,y,pre,Number.isNaN(nat)?pre:nat+lift+(h-raw)+bowl)
}
// The coast town's own surface. Its streets come out of bwHeight as level benches, so they get the same crown and
// roll as every other road in the world, measured in ITS road's half width rather than a city street's. Off the
// road the ground rolls too - but only once it is clear of the water, because the town tells sand from sea by
// height (bwSurface), and a foreshore nudged up by a hand's breadth would come out as sand standing in the harbour.
// The road itself needs no such care: a point within a road's width is that road's surface whatever its height.
function bwCoast(seed,x,y,h){
 const n=bwNear(seed,x,y),e=n?n.d*TERRAIN.roadEdge/Math.max(3,n.w/2):TERRAIN.detailFrom
 const off=smooth(TERRAIN.platform,TERRAIN.detailFrom,e)
 return h+roadSurface(seed^0x7e44,TERRAIN.city,x,y,e,1-off)
  +off*smooth(.35,1.6,h)*coastRoll(seed^0x3c71,x,y,TERRAIN.city.detail)
}
// THE TOWN'S OWN GROUND, AS THIS FILE REALLY BUILDS IT - the earthworks and the water hold included,
// and not just the height field under them. breakwater.js lays its roads out on this, and pins the two
// ends of its coast road to it where they meet the city's edge streets, so whatever it is handed here
// is what the junction is claimed to be. baseHeight alone is not that: the railway's and the airfield's
// earthworks go on AFTER it (just above), and an airfield's basin reaches 60 m past its own area, so a
// field in the block next door filled the coast's own edge street by up to 0.91 m while the road's end
// still said what the bare height field said. Measured over 100 seeds: the coast road's east end was up
// to 1.13 m off its own ground on 4 of them, which is the same fault as the jetty's hard-coded quay -
// a road's height taken from a different function than the one that decides where the ground is.
// No recursion: none of the three earthworks calls height() - they are each handed baseHeight, which
// stops at under().
// `lift` is the LANDFORM standing at this point - the same number formedAt hands the still-water hold,
// and it is carried in here for a relative of the same reason: the hold has to tell a mountain from an
// embankment, and so does the airfield's bowl, which reaches 60 m past its own area and may find a
// mountainside there (city/airport.js FIELD.firm). It must be read BEFORE town() is entered, because
// railGround and aptGround both probe baseHeight at other points along their line and each of those
// overwrites formedAt's one slot - the ordering trap this file records in three other places.
// (`lay` goes to BOTH earthworks now. It used to reach only the airfield's, so the railway's formation
//  was the one thing in this world that `under()`'s shore mask did not bring down to the water - see
//  city/rail.js railGround for the measurement that found it.)
function town(seed,x,y,h,lay=1,lift=0){return skyGround(seed,x,y,aptGround(seed,x,y,railGround(seed,x,y,h,baseHeight,lay),baseHeight,lay,lift),baseHeight)}
useBase((seed,x,y)=>{const h=baseHeight(seed,x,y);return town(seed,x,y,h,1,formedAt(seed,x,y))})
// (and the earthworks - alignment.js - ask for the ground as if no road had ever been built here, which is
//  `under` sampled past every road fade. e is the only thing that fades, so a huge one is "nowhere near a road")
useGround((seed,x,y)=>under(seed,x,y,1e4))
// the ground before any mountain, hill or gorge on it (mountain.js lays its road on this: under)
export function under(seed,x,y,e=roadDistance(seed,x,y,diag)){
 // the four nearest region centres' biomes, blended
 const R=REG*B,fx=x/R-.5,fy=y/R-.5,i=Math.floor(fx),j=Math.floor(fy)
 const tx=smooth(TERRAIN.blend[0],TERRAIN.blend[1],fx-i),ty=smooth(TERRAIN.blend[0],TERRAIN.blend[1],fy-j)
 const b00=biome(seed,i,j),b10=biome(seed,i+1,j),b01=biome(seed,i,j+1),b11=biome(seed,i+1,j+1)
 let h,A,D
 if(b00===b10&&b00===b01&&b00===b11){h=shape(seed,b00,x,y,e);A=(TERRAIN[b00]||TERRAIN.city).amp;D=(TERRAIN[b00]||TERRAIN.city).detail}
 else{
  const w=[(1-tx)*(1-ty),tx*(1-ty),(1-tx)*ty,tx*ty],bs=[b00,b10,b01,b11],seen={};h=0;A=0;D=0
  for(let k=0;k<4;k++){if(!w[k])continue;const b=bs[k];seen[b]??=shape(seed,b,x,y,e);h+=w[k]*seen[b];A+=w[k]*(TERRAIN[b]||TERRAIN.city).amp;D+=w[k]*(TERRAIN[b]||TERRAIN.city).detail}
 }
 // water: the land comes down to it - over more ground the bigger the hills (shore), so banks stay drivable
 const ci=Math.floor(x/B),cj=Math.floor(y/B),[s0,s1,per]=TERRAIN.shore,S=Math.min(s1,Math.max(s0,A/per))
 // A ROAD IS BUILT LEVEL ACROSS ITS WIDTH, AND THE SHORE IS WHERE THAT STOPS BEING FREE.
 //
 // A bank steep enough to be worth climbing is a bank steep enough to tip a car sideways off the street
 // that runs along it. Measured across the carriageway, 4 m either side of the centre line so the crown
 // cancels (tools/crossfall.mjs): with the bank read at the point itself, shore roads went from 0.15% of
 // cross slope at the median to 13.73%, p90 34%, against GEOGRAPHY.md's camber budget of 1-2.5%. That is
 // not a camber, it is a street laid along a hillside without being cut into it.
 //
 // So the WATER MASK - and only the water mask - is read at the road's own centre line wherever there is
 // a carriageway, which benches the street and leaves the batter outside it. The projection is per axis
 // and faded by how much of a road this point is on, so a junction reads at the junction's middle and
 // open ground reads at itself; nothing switches, so there is no kerb in the ground anywhere. Gated on
 // `onGrid` for the same reason the junction and the wheel tracks are (below): off the plain street grid
 // this file does not know where a centre line is. It costs no extra work - the mask is still evaluated
 // once, at a point a few metres from the one asked for.
 const ru=Math.abs(x-B*Math.round(x/B)),rv=Math.abs(y-B*Math.round(y/B))
 const off=smooth(TERRAIN.platform,TERRAIN.detailFrom,e),on=1-off
 const onGrid=1-smooth(ROAD.gate[0],ROAD.gate[1],Math.min(ru,rv)-e)
 // THE ROAD-LEVELLING KNOB (tune.js). `bench` is how much a point is read at the road's centre
 // line instead of at itself, which is exactly "how hard is this road levelled into the land": at 0
 // every point reads at itself and the street follows the hillside across its width, at 2 it is
 // benched past the platform. Clamped at 1 inside the projection itself, because reading further
 // away than the centre line is not "flatter", it is the ground on the far side of the road.
 const bench=Math.min(1,on*TUNE.roadFlat)*onGrid
 // ACROSS THE NEAREST ROAD, not along it. Benching both axes at once makes a crossroads a level PAD, and
 // a level pad on a grade is a step: it put the car in the air at 816,1732 (tools/notflat.mjs). So the
 // two axes share one unit of projection between them - a partition, not an average - and at a junction
 // each gets half, which takes out half of each camber and none of either grade.
 // (7 m: a touch wider than a carriageway's half width, so the hand-over from one road's bench to the
  //  other's happens inside the junction and not on the approach to it. Measured over seeds 413 and
  //  4242: at 5 m the worst cross slope in the world was 101.7%, at 7 it is 87.7%, at 9 it is 75.1%
  //  but half a point more of the network is over 6% - 7 is the bottom of that curve.)
 const near=smooth(-7,7,rv-ru)
 const sx=bench*near*(1-smooth(TERRAIN.platform,TERRAIN.detailFrom,ru)),sy=bench*(1-near)*(1-smooth(TERRAIN.platform,TERRAIN.detailFrom,rv))
 const mx=sx?x+(B*Math.round(x/B)-x)*sx:x, my=sy?y+(B*Math.round(y/B)-y)*sy:y
 let d=maskDist(seed,mx,my)
 // THE BUILT PLATFORM STOPS AT THE WATER, and until it did, widening it built a wall.
 //
 // The bench reads the mask at the road's centre line for every point of the platform, so a point at the
 // back of the footway is given the height the land has at the centre line - which is further from the
 // water. Where the water is closer than the platform is wide that is a retaining wall rather than a
 // street: on seed 413 at 879,1176 a river channel starts 15 m from the centre line, the platform
 // reaches 11.2, and the ground went from 0.98 -> 4.36 m over the four metres out of the water (85%)
 // to 1.85 -> 7.30 (136%). tools/flowline.mjs calls a bank over 120% a wall and it is right: the
 // earthworks already refuse to fill water (tools/cutfill.mjs, "no fill in the water") and this is the
 // same rule for the mask.
 //
 // So the benched distance is blended back towards the point's OWN distance over the last platform's
 // width of room. It costs a second reading of the mask, and only within two platforms of water - past
 // that the projection cannot be more than a platform long, so the room is already more than a
 // platform and the blend is exactly 1. That makes the test continuous as well as cheap: at the point
 // it switches on, it changes nothing.
 if(bench&&d*B<2*TERRAIN.platform){
  const room=maskDist(seed,x,y)
  const t=smooth(0,TERRAIN.platform/B,room)
  d=t*d+(1-t)*room
 }
 // (and cliff coasts - coast.js - up from the water after it; they come down again to any other water near them -
 //  a beach ocean, the bay, a lake, a canal - over CLIFF_OFF chunks, so that stays at sea level with no wall up to it)
 let cl=cliffHeight(seed,x,y)
 // (the cliffs are read at the point itself, not at the benched one: a sea cliff is not a street.)
 if(cl>0){const cu=x/B-ci,cv=y/B-cj,q=dry2(seed,ci,cj)*(1-cu)*(1-cv)+dry2(seed,ci+1,cj)*cu*(1-cv)+dry2(seed,ci,cj+1)*(1-cu)*cv+dry2(seed,ci+1,cj+1)*cu*cv,f=Math.min(1,q/CLIFF_OFF);cl*=f*f*(3-2*f)}
 // ...and the mask itself: a surveyor's bank rather than a smoothstep. A smoothstep leaves the water with
 // ZERO slope and spends the first third of its run going nowhere, which is why a street 18.5 m from the
 // bay sat at 4% of the hill behind it however long the fade was. `ramp` eases in over the first `k` of
 // its length, holds a constant grade, and eases out again - the same shape scenic.js lays a road to - so
 // the bank starts climbing where the beach ends and arrives at the top without a crest to fly off. Its
 // worst gradient is 1/(1-k) of its average against the smoothstep's 1.5x, so this is the GENTLER of the
 // two at the same length. Both are C2 at the water, which is what stops the shoreline being a crease.
 //
 // THE EASE FRACTION WAS TRIED AT 0.1 AND PUT BACK, which is written down so the next person does not
 // spend the afternoon finding out. It decides how much of its average gradient the MIDDLE of the bank
 // carries - 1.25x at 0.2, 1.11x at 0.1 - so halving it makes every bank gentler where a road crossing
 // it meets its worst gradient, and six numbers moved the right way: the steepest 1 m step on the
 // divide's spine 0.378 -> 0.325, the worst 1 m step along the pass 0.341 -> 0.285, tools/geography.mjs's
 // worst level run anywhere 282 m -> 276 and downtown's own 408 -> 258, the share of shore road inside a
 // 150 m level window 27% -> 23%, shore's median gradient 0.66% -> 0.77%.
 //
 // AND TWO MOVED THE WRONG WAY, which is why it is 0.2. The ease is spent nearer the water, so the ground
 // in the ramp's foot moves - by up to 0.7 m, measured - and two things in this world are pinned to the
 // ground and read at a metre's resolution. The pass's west viaduct stands on its own ground at 8 m
 // stations (city/pass.js), and the approach at -96,528 on seed 2024 steepened from 42% to 51%, which put
 // one of tools/abutment.mjs's 24,812 deck ends 0.79 m over the surface beyond it against a ceiling of
 // ZERO such ends; and a lay-by at chunk 6,33 lost its view (tools/verge.mjs, 11.1 m of fall against 13).
 // Six numbers better and two checks red is not a trade to take on the way past - especially when the two
 // it buys were both ALREADY red before any of this session's work, at 0.378 and 0.341 against bounds of
 // 0.35 and 0.32, and both of those bounds were a third and a fourth answer to a question this repository
 // already answers at 40% (tools/divide.mjs and tools/pass.mjs each say so at their assertion now).
 const k=ramp(d,0,S,.2)
 // A road's surface belongs to the road, not to how high the land is - and the shore mask used to iron it flat
 // along with the hills. Every block beside a lake, a canal or the bay came out as one sheet of glass with a
 // painted stripe on it, which is exactly what Robert was looking at: 200 m of road at height 0.000 with nothing
 // on it at all. So the surface goes on AFTER the mask, and off the road a low roll takes the place of the hills
 // the mask removed. A shore flat is still a rolling flat.
 // (the junction and the wheel tracks are shaped off the street grid, so they go on only where the nearest road
 //  IS a grid road at these coordinates: on a diagonal avenue, or in a block whose streets are warped off the
 //  grid - alignment.js - e is a distance to a line this one knows nothing about, and the crown and the roll,
 //  which are measured from e itself, are all the road gets. Asking alignment.js for the logical position here
 //  would be the obvious fix and it deadlocks: logical -> lattice -> landmark -> cityDirectory -> under.
 //  Faded in over the disagreement rather than switched on it, and faded WIDELY: a boolean here is a 17 cm step
 //  in the ground wherever it flips and the car takes off over it, and a narrow fade is the same step with a
 //  ramp on it. Measured, at 30 m/s over 10 km of straight road: a boolean gate took the car off the ground 44
 //  times, a 55 cm fade 38, a 7 cm fade 52, and this one 16 - against 13 for the terrain before any of this
 //  existed. Wider is smoother; the cost is that where the nearest road is a diagonal avenue the junction is
 //  shaped at the grid corner instead, which is two centimetres in the wrong place.)
 // (ru, rv, off, on and onGrid are all worked out above, where the bench needs them.)
 // (and then the earthworks: the ground is CUT through high ground and FILLED over low ground where a road
 //  needs it to be, and left alone where it does not - alignment.js corridor. The road's own surface still
 //  goes on top of whatever comes back, off the same e, so the two cannot disagree about where the road is.)
 // WATER FIRST (city/hydrology.js). The mask above is the land coming down to the water; W.z is what it
 // comes down TO. Until this went in that was the constant 0 - every river, canal and lake in the world
 // stood at one height and a river had no downstream end, so a landscape that water is supposed to
 // EXPLAIN read as a plate with wet patches in it. Three things, and they are deliberately all one term
 // so that there is still exactly one water level in the world (AUDIT.md, "Water is in two places at
 // once"): the surface itself, the bank the land stands on beside it, and - through (1-wet) - the fact
 // that neither the bank nor the off-road roll goes on the open channel, because water is level across
 // its width and glassy along it.
 // How much of this point is open water - and NOT gated on how near a road is. Two gates were tried and
 // both flowed the water uphill: world.js paints water right up to the road edge, so anything that lets
 // the land's shaping back in before then leaves the earthworks grading a canal's surface, which they did
 // by 2.2 m at one crossing. The water is continuous UNDER a crossing, as it has to be - a road is not a
 // dam - and the road fords it at the surface, exactly as it did when that surface was 0. A deck over it
 // is a layer of its own and belongs to whatever builds bridges; it lands on the banks, at W.z + W.bank.
 const W=hydro(seed,x,y),wet=W.wet
 // (the natural ground, before the earthworks cut and fill it - handed to hydrology.js, which needs to
 //  be able to tell a shore that was always low from one that has been filled in; this is the only place
 //  that still has it)
 // THE RELIEF KNOB (tune.js). It scales the LAND's height and nothing else: the water level, the
 // cliffs' own base and the road's surface are left exactly where they are, so at 0 the world is a
 // table with the sea still at the sea's height and the roads still crowned, and at 2 the same
 // hills twice as tall. Applied to the shaped ground before the water mask, which is where "how
 // much hill is there" is decided; after it would scale the shore blend too and tear the coast.
 const nat=((h+relief(seed,x,y))*TUNE.relief)*k+cl+(1-k)*(W.z+W.bank)
  +off*(1-k)*(1-wet)*coastRoll(seed^0x3c71,x,y,D)*TUNE.relief
 const land=corridor(seed,x,y,e,k,nat)
  +roadSurface(seed^0x7e44,{detail:D},x,y,e,on,1-onGrid*bowl(ru,rv)*ROAD.flatten)
  +onGrid*roadWear(seed,x,y,ru,rv,on)
 // HAND IT OVER AFTER THE EARTHWORK, NOT BEFORE IT. corridor() reads the natural ground back at the
 // lattice nodes around this point (alignment.js natAt), and every one of those is a call into under()
 // that writes ITS point into hydrology's one slot. Written before the call, this point's value
 // survived only when that node cache happened to be warm, so height() got the shore protection on a
 // warm cache and not on a cold one: the same point came out 0.65 m apart on two calls, and what a
 // chunk baked into its grid differed from what the map drew over it (tools/distance.mjs, AUDIT.md).
 natural(seed,x,y,nat)
 // A WATER SURFACE IS NOT LAND. Over the open channel the ground IS the water, so nothing that shapes
 // land may touch it - not the road crown, not the wheel ruts, not the off-road roll, and not the
 // earthworks, which were grading the canal's surface up and down by three metres until this blend went
 // in (and so flowed it uphill: tools/flowline.mjs caught 718 m of climb across the world). `off` keeps
 // a road that CROSSES the water on its own deck instead of diving to the surface.
 return holdWater(seed,x,y,land)
}
// A LANDFORM IS NOT AN EARTHWORK, and holdWater's still-water hold has to be able to tell them apart.
//
// That hold asks "is the ground here, before anything graded it, already down at the shore's own
// level? then still water near it keeps it there" - and the ground it is handed is the one under()
// recorded, which is the field BEFORE the mountain, the hill and the gorge below are put on it. So a
// serpentine benched 18 m up the east face of a massif whose foot stands at 0.6 m read as 18 m of
// fill on a beach, and the hold dragged it back down: on seed 20 the mountain road came out 18.28 m
// at one sample of it and 15.54 m at the next, and tools/cloudcap.mjs read 67.8% of grade across that
// pair against its 22% ceiling - where the serpentine's own survey (mountain.js climb) is held to 15%
// by construction and cannot produce such a thing.
//
// A mountain is geography. So the delta these landforms add is recorded here, one point at a time -
// the same one-slot hand-over hydrology.js uses, for the same reason: this is the only place that has
// it, and a second height system for it would be a second answer to where the ground is.
//
// ...and it PUTS THE NATURAL GROUND BACK while it is here, which is the other half of the same
// problem and was a determinism bug in its own right (tools/determinism.mjs). under() leaves this
// point's pre-earthwork ground in hydrology's one slot and height() reads it back the moment
// baseHeight returns - but mountain.js climb() surveys the WHOLE serpentine the first time any point
// of a massif is asked for, 96 calls into under(), each writing ITS point into that same slot. On that
// first call height() found the slot pointing elsewhere, fell back to the finished ground, and the
// hold never ran; on every call after it climb() was memoised, the slot survived, and the hold did.
// The same point came out 13.7890 m cold and 1.6802 m warm (seed 31337 at 1931,-1315; seed 7 at
// -1305,929 went 1.8580 -> 0.1114), and the cold answer is the one a chunk bakes into its collision
// grid the first time it is generated. Same family as the ordering fix in under() below, at a second
// site, an order of magnitude larger.
//
// (climb()'s memo itself is a pure cache: dropped and recomputed it gives the same 96 heights to the
//  last bit, checked on both failing seeds, so mountain.js's cache.clear() and this file's are
//  harmless. The bug was never the memo. It was the slot.)
let fSeed=NaN,fX=NaN,fY=NaN,fV=0
const formed=(seed,x,y,out,nat0,v)=>{
 fSeed=seed;fX=x;fY=y;fV=v-out
 if(nat0===nat0)natural(seed,x,y,nat0)
 return v
}
// (0 for a point with no landform on it, which is most of the world: there the reference in height()
//  is exactly the natural ground and the hold behaves precisely as it always did.)
export const formedAt=(seed,x,y)=>(seed===fSeed&&x===fX&&y===fY)?fV:0
// THE LAND WITH NO EARTHWORK ON IT, which is the one thing a check of an earthwork has to be able to
// ask for. The three earthworks - the airfield's platform, the railway's formation, the skyway's piers -
// are each HANDED this function (town(), below) precisely so they cannot recurse into the height field
// they are being called from, so it is already the input each of them was built against. Until it was
// exported, a check could only ask for the FINISHED ground, where a bank and the hillside under it are
// one number and nothing can tell them apart: tools/railbatter.mjs needs to know how much of a face the
// railway built, and tools/railshore.mjs had to settle for driving railGround over ground() - the
// finished surface, railway and all - because there was nothing else to hand it.
// It is exported READ-ONLY in the sense that matters: it is a pure function of (seed, x, y), and the
// ordering trap in its own body (naturalAt and formedAt are single slots that the landforms below
// overwrite) is about calls made INSIDE one height() query, not about a check asking for a point.
export function baseHeight(seed,x,y){
 const out=under(seed,x,y),ci=Math.floor(x/B),cj=Math.floor(y/B)
 // taken NOW, before any landform below probes under() somewhere else (see formed, above)
 const nat0=naturalAt(seed,x,y)
 // a mountain (mountain.js): the peak, its tunnel's cutting, its road's bench
 const M=massif(seed,ci,cj)
 if(M)return formed(seed,x,y,out,nat0,mtnHeight(M,x,y,out,seed))
 // (The Heights - a hill of its own, its streets steep as San Francisco's, a crest to fly off at the top: hillOf)
 const hl=hillOf(seed,Math.floor(ci/3),Math.floor(cj/3))
 if(hl){const d=Math.hypot((x-hl.x)/hl.rx,(y-hl.y)/hl.ry);if(d<1)return formed(seed,x,y,out,nat0,out+hl.top*(1-d*d)**2)}
 // a canyon's gorge (canyon.js)
 const Gz=gorge(seed,ci,cj)
 // ...and a point with NO landform on it still goes through `formed`, which is not tidying: hillOf
 // above now probes under() elsewhere the first time it meets a Heights block, and every one of those
 // probes writes ITS point into hydrology's one slot (city/hydrology.js natural). Returning `out`
 // raw left the slot pointing at a sample 70 m away, so height()'s water hold read the wrong natural
 // ground - exactly the fault this file's note above records at the other two sites. formed() with
 // the same height in and out records no landform (0, as it should for most of the world) and puts
 // the slot back.
 return formed(seed,x,y,out,nat0,Gz?out-gorgeDepth(Gz,x,y):out)
}
// the per-chunk sample grids (what the ground mesh is built from and what physics stands on)
const grids=new Map
// THE DEVELOPER'S KNOBS (city/tune.js). Terrain is cached per chunk, so a knob that changes the
// ground has to throw those away or the world is half old and half new - and the halves meet at a
// chunk edge, which is a cliff. Registered once, here, where the cache lives.
// ...and for the switches too: turning the overpass off changes the GROUND, because the bench it
// stands on is part of the land (city/skyway.js). A cached chunk grid from before the switch is a
// chunk of a different world, and two of those meet at a seam.
// (setSwitch shares setTune's listeners, so a switch arrives here too - bigMountains changes the
// ground itself, so every cached grid has to go with it)
onTune((k)=>{if(k==='relief'||k==='roadFlat'||k==='overpass'||k==='bigMountains'){grids.clear();lastG=null}})

// ONE ENTRY IN FRONT OF THE MAP, because the key costs more than the lookup.
//
// `ground()` calls this once, and the simulation calls `ground()` 681 times a step - 82,000 times a
// second on a phone - so `seed+':'+ci+','+cj` is a string allocated and hashed eighty-two thousand
// times a second. city/alignment.js had already found exactly this in itself and left the note: "A
// key of i+','+j allocates a string and hashes it every time; a number does neither."
//
// Nearly all of those calls are for the chunk the last one was for - four wheels of a car are
// centimetres apart - so a single remembered entry catches them before the key is ever built.
// Measured by the agent that found it, interleaved twelve passes against a clean tree: ground()
// 28.9 ms to 25.9 with the rest of its work, and to 23.2 with this as well. A quarter off the most
// expensive question in the game, two thirds of it from here, with the checksum identical.
//
// `lastG` is cleared wherever `grids` is, because a stale remembered chunk is a chunk of a
// different world and two of those meet at a seam.
let lastK=-1,lastCi=0,lastCj=0,lastG=null
export function grid(seed,ci,cj){
 if(lastG&&lastK===seed&&lastCi===ci&&lastCj===cj)return lastG
 const k=seed+':'+ci+','+cj;let g=grids.get(k)
 if(!g){
  const n=TERRAIN.cells,c=B/n;g=new Float32Array((n+1)*(n+1))
  const warp=lattice(seed,ci,cj)
  for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){
   const k=a*(n+1)+b
   g[k]=height(seed,ci*B+b*c+(warp?.[k*2]||0),cj*B+a*c+(warp?.[k*2+1]||0))
  }
  if(grids.size>900){grids.clear();lastG=null}
  grids.set(k,g)
 }
 lastK=seed;lastCi=ci;lastCj=cj;lastG=g
 return g
}
// the ground at (x, y): the grid's triangles (each cell split corner (0,0)-(1,1), as the mesh is)
export function ground(seed,x,y){
 if(lattice(seed,Math.floor(x/B),Math.floor(y/B)))[x,y]=logical(seed,x,y)
 const n=TERRAIN.cells,c=B/n,ci=Math.floor(x/B),cj=Math.floor(y/B),g=grid(seed,ci,cj)
 const lx=(x-ci*B)/c,ly=(y-cj*B)/c,b=Math.min(n-1,Math.floor(lx)),a=Math.min(n-1,Math.floor(ly)),u=lx-b,v=ly-a,N=n+1
 const h00=g[a*N+b],h10=g[a*N+b+1],h01=g[(a+1)*N+b],h11=g[(a+1)*N+b+1]
 return u>=v?h00+(h10-h00)*u+(h11-h10)*v:h00+(h01-h00)*v+(h11-h01)*u
}
export function slope(seed,x,y){const e=.75;return [(ground(seed,x+e,y)-ground(seed,x-e,y))/(2*e),(ground(seed,x,y+e)-ground(seed,x,y-e))/(2*e)]}

// =================================================================================================
// IS THIS GROUND A ROAD COULD BE ON? - and the answer no generator was asking.
//
// Robert, with a photograph of the southern edge of Cathedral Woods on seed 413:
//   "how can a road just turn into a hill?"
//
// Because nothing ever asked. A generator decides where its roads go from GEOMETRY - a 48 m lattice,
// a region's perimeter, a distance from a centre line - and the height field decides where the ground
// is, and until this function there was no question either of them could ask the other. At
// (-192, 868) the two disagree completely: `scenic.js surface()` calls the point 'road' because it is
// within 6.6 m of the region's boundary, while the ground there climbs 10.61 m across those 6.6 m and
// goes on to 117.88 m by y=892. Between two samples 2 m apart it rises 318%. The carriageway and the
// hillside look continuous in his photograph because over that stretch the hillside IS the carriageway.
//
// THE CEILING IS THE GAME'S OWN, NOT A NUMBER TYPED HERE. `city/physics.js RAMP_CHEEK` is 0.58: the
// slope of the steep END of a stunt ramp, and so the steepest surface the game ever deliberately asks
// a car to drive up. Its own comment records why it exists - Robert, three times, about ramps whose
// ends were sheer: "that rule was never about how many sides slope. It was about not promising a wall
// and delivering a teleport." A STREET steeper than the steepest stunt ramp in the game is that same
// broken promise, so that is where the line goes. It is deliberately far above GEOGRAPHY.md's
// "exceptional steep street, 12-20%": this is not a second opinion on the gradient budget, which
// tools/geography.mjs already holds the whole distribution to. It is the question underneath it - is
// this a road at all, or is it paint on a cliff face? The budget decides how a street should be
// graded; this decides whether a street may be there.
//
// (The constant is declared here rather than imported, because physics.js imports this file and a
//  cycle between the two would put one of them in its temporal dead zone - the same trap `alignment.js
//  var natural` and `curb.js` both record. tools/roadgrade.mjs asserts the two numbers are equal, so
//  they cannot drift apart silently.)
TERRAIN.scarp=.58
// MEASURED ON THE MESH THE GROUND IS DRAWN AND DRIVEN ON, which is the only resolution at which this
// question is honest. `ground()` reads the per-chunk 4 m sample grid as triangles, so a car meets the
// facets' own pitch, not some smoothed idea of the hillside; reading the gradient over a span wider
// than a facet would average Robert's cliff away, and reading it narrower would measure the
// interpolation inside one triangle instead of the world. The samples come straight out of the cached
// grid every other reader of the ground already uses, so asking this costs what asking for the height
// costs - which matters, because `surface()` is asked once per paint cell and once per wheel.
export function scarp(seed,x,y){
 const e=B/TERRAIN.cells
 const gx=(ground(seed,x+e,y)-ground(seed,x-e,y))/(2*e)
 const gy=(ground(seed,x,y+e)-ground(seed,x,y-e))/(2*e)
 return Math.hypot(gx,gy)
}
// ...and the question itself, for a generator deciding whether to put a road somewhere. TRUE means
// ordinary ground a road may lie on; FALSE means a face, and a face is not a carriageway.
//
// A generator that asks this must ALSO leave the paint off the same ground. Grip and paint are two
// separate statements in this codebase (city/ground.js keeps its own, and says so in its own note at
// the top), and a gate applied to one of them alone is worse than no gate at all: painted asphalt you
// slide off is a trap the player cannot see. city/scenic.js is the worked example - it asks this both
// in surface(), which is what the wheel feels, and in block(), which is what the chunk is painted from.
export const roadworthy=(seed,x,y)=>scarp(seed,x,y)<=TERRAIN.scarp
// LAYING A ROUTE ONLY OVER THE GROUND THAT CAN CARRY IT - one formula, in one place.
//
// The three hand-authored regions of the north corridor (scenic.js, mesa.js, frontier.js) each draw a
// route the same way: a polyline in chunk-local metres, pushed into the chunk's overlay lines, which is
// what the chunk is painted from. Each also draws a 6.6 m ring round its own PERIMETER, and that ring
// is the one road in the world nothing surveys - the only `d` this file measures in those bands is the
// distance to the region's own main line, so the perimeter gets no bench, no camber and no earthwork.
// Painted up the 104 m scarp at the north coast's southern boundary, that ring is what Robert
// photographed and asked "how can a road just turn into a hill?" about.
//
// So a route is cut into the stretches of it that are drivable, and a stretch that is not is simply not
// laid. The carriageway STOPS at the foot of the slope instead of running up it. This lives here, once,
// rather than in three copies in the three regions, because GEOGRAPHY.md already records what happens
// when one piece of footprint algebra exists in four places that each re-derive it.
//
// Split at the 4 m the ground mesh is built on: finer would paint detail the ground does not have,
// coarser would leave paint over a facet the wheel rejects. `w` is the route's own width, and a
// surviving piece shorter than that is a dab of paint rather than a road, so it is dropped - without
// that, a facet that happens to pass the gate inside a cliff leaves a 4 m postage stamp of tarmac
// hanging on the face, which is the same broken promise in miniature.
export function drivableRuns(seed,x0,y0,pts,w){
 const CELL=B/TERRAIN.cells,out=[]
 let run=null,rejected=false
 for(let k=1;k<pts.length;k++){
  const [ax,ay]=pts[k-1],[bx,by]=pts[k],seg=Math.hypot(bx-ax,by-ay)
  const n=Math.max(1,Math.ceil(seg/CELL))
  for(let m=0;m<n;m++){
   const t0=m/n,t1=(m+1)/n
   const p0=[ax+(bx-ax)*t0,ay+(by-ay)*t0],p1=[ax+(bx-ax)*t1,ay+(by-ay)*t1]
   if(roadworthy(seed,x0+(p0[0]+p1[0])/2,y0+(p0[1]+p1[1])/2)){
    if(!run)out.push(run=[p0])
    run.push(p1)
   }else{run=null;rejected=true}
  }
 }
 // A ROUTE THAT LOSES NOTHING IS THE ROUTE IT ALWAYS WAS, point for point. Without this line the walk
 // above hands back the same route resampled onto its own 4 m step - thirteen collinear points where
 // there were two. That is identical ground and a different object: more work for the paint's polyline
 // stroke on every chunk of every region, in exchange for nothing.
 //
 // Measured, by generating 768 chunks of the north corridor on seeds 413 and 7 and comparing every
 // overlay line against the same chunks built from the tree before this work: WITHOUT this line 218
 // of the 768 differed, and all but 19 of those differed only by that resampling. WITH it, 19 differ
 // and not one multi-point route line changes at all - the coast road, the mesa road and the frontier
 // road come out byte for byte as they were, and the whole of the difference is the perimeter rings.
 // A fix that also rewrites what it does not change cannot be told from a fix that breaks something.
 if(!rejected)return [pts]
 return out.filter(r=>{
  let L=0;for(let k=1;k<r.length;k++)L+=Math.hypot(r[k][0]-r[k-1][0],r[k][1]-r[k-1][1])
  return L>=w
 })
}
// ...handed to the generators that decide where their roads go. The same handover shape as useBase and
// useGround above, and for the same reason: those files and this one are a cycle, so the function is
// pushed to them rather than imported by them. This line is at the very bottom of the file because
// `roadworthy` is a const and anything above it would be in its temporal dead zone.
northCoast.useCoastRoadworthy(roadworthy,drivableRuns)
mesa.useMesaRoadworthy(roadworthy,drivableRuns)
frontier.useFrontierRoadworthy(roadworthy,drivableRuns)
