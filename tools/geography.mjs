#!/usr/bin/env node
// IS THIS A LANDSCAPE WITH A CITY ON IT, OR A TABLE WITH BUILDINGS ON IT?
//
// GEOGRAPHY.md is the standard. tools/notflat.mjs already asks the two questions it was written for -
// is any PATCH of ground a plane, and does the result still drive - and it answers both well. Neither
// is the question this file asks. A patch is 40 m across; a car covers that in a second and a third.
// What GEOGRAPHY.md calls "THE MISSING ONE" is the scale above it: 80-300 m of wavelength and 4-18 m
// of amplitude, "a street climbing, cresting, and dropping away". A road can pass every patch test in
// this repository and still be a painted stripe on a tabletop, because ROAD's own crown, roll and
// heave guarantee that no 40 m patch is ever a plane while saying nothing whatever about whether the
// road goes anywhere.
//
// So this file measures the world at the scale a driver experiences:
//
//   1. LEVEL RUN         how far can you drive before the height changes? The single most telling
//                        number here, and the first thing the brief asks for.
//   2. GRADIENT BUDGET   the distribution of along-road gradient per district class, against the
//                        budget table in GEOGRAPHY.md. A FLOOR as well as a ceiling: too flat fails.
//   3. CURVATURE         how straight the network is horizontally. Guarded at both ends - a grid of
//                        perfect straights is as artificial as a street nobody can steer.
//   4. NEIGHBOURHOOD     the relief across a 144 m (3 x 3 chunk) block of each district. A district
//      RELIEF            at one elevation is the failure GEOGRAPHY.md names in so many words.
//   5. PROPERTIES        the ground height between a building and its nearest neighbour.
//   6. ROADSIDE          the ground beside a road against the road itself. "Elevation is not
//                        roughness": the verge may be rough, the tarmac may not.
//   7. SEAMS             two chunks must agree at a shared edge WITHOUT TALKING TO EACH OTHER. That
//                        is the whole promise of a deterministic height field; a step there is a
//                        total failure of it, not a cosmetic one.
//
// WHAT STOPS THIS FILE BEING GREEN ABOUT NOTHING. AUDIT.md lists seven checks in this repository that
// were green while examining nothing - one asserting against an empty string, two sweeping every
// other chunk, one comparing ground to road height at every other point, one probing a stale
// coordinate. Those sections are about files like this one, so:
//
//  - EVERY STEP IS STATED AND NONE OF THEM SKIPS. Chunks are indexed one at a time, roads are walked
//    at 2 m, ground is sampled on the 4 m grid it is drawn on, chunk edges are read every metre.
//  - THE SWEEP NAMES WHAT IT MUST FIND BEFORE IT LOOKS (MUST, below) and fails listing whatever it
//    never found. No quota, cap or break decides it has seen enough: the per-class site cap limits
//    how many EXAMPLES of an already-found class get measured, never whether the class was found.
//  - EVERY ZONE NAME THE SWEEP MEETS MUST BE CLASSIFIED. Add a district to world.js and this check
//    says "I do not know what kind of place 'Harbour Flats' is" rather than quietly measuring it
//    against the wrong budget, or against none.
//  - NOTHING IS GREPPED. Every number comes from calling ground(), grid(), surface() and the
//    generators, so a refactor that renames something either keeps working or throws. It cannot leave
//    a check asserting against an empty string.
//  - EVERY NUMBER IS PRINTED BEFORE IT IS JUDGED, pass or fail, so a red run is a measurement and not
//    merely a complaint.
//  - EVERY EXEMPTION IS METERED. See FLAT_BY_DESIGN: an allowlist entry carries a reason AND a cap on
//    how much of the network it may excuse, so no exemption can grow into excusing the world.
//  - THE SMOOTHING WINDOW IS DERIVED FROM ROAD, NOT TYPED, so turning the road's own roll up cannot
//    blind the flatness test - and if ROAD stops being shaped the way the arithmetic assumes, the
//    guard at the bottom of the file says so instead of the file measuring surface texture all day.
import assert from 'node:assert/strict'
import {ground,grid,ROAD,TERRAIN} from '../city/terrain.js'
import {B,World,zone,generate as genChunk} from '../city/world.js'
import {project} from '../city/alignment.js'
import {deckAt} from '../city/roads.js'
import {waterZ} from '../city/hydrology.js'

// WHAT THE PLAYER DRIVES ON IS NOT ALWAYS THE GROUND. Where a street crosses a canyon it goes over on
// a deck (canyon.js crossings, models-spans.js), and the ground beneath that deck is the gorge floor,
// twenty metres down. Reading ground() there measures the canyon, not the road: on seed 413 it called
// the bridge at -1392,1210 a 536% gradient - a 21 m fall across 4 m of carriageway - when the deck
// over it is level with the street at either end. 162 road samples on that seed were being read this
// way, and the fix is not to exempt them but to ASK THE RIGHT SURFACE: the same deckAt() the car's own
// physics uses (city/roads.js), over the same span items the world placed.
//
// A deck is an item, so this walks the chunks once and keeps the spans. Anything this misses falls
// back to the ground, which is the conservative direction - a missed deck reads as a cliff and fails.
const decks=new Map()
const decked=[0,0]   // samples taken off a deck, and of those the ones over 2 m from the ground
function spansIn(w,seed,ci,cj){
 const key=ci+','+cj;let v=decks.get(key)
 if(v===undefined){
  let b=null;try{b=w.chunk?w.chunk(ci,cj):null}catch{}
  if(!b){try{b=genChunk(seed,ci,cj)}catch{b=null}}
  v=b&&b.items?b.items.filter(o=>o.type==='span'&&o.a0!==undefined):[]
  decks.set(key,v)
 }
 return v
}
// THE DRIVABLE HEIGHT, FOLLOWING THE ROAD YOU ARE ON. A point can have several surfaces stacked over
// it - the ground, a bridge deck across a canyon, a flyover passing overhead - and which one you are
// driving on is not decided by the point. It is decided by where you came from.
//
// Both wrong answers were measured here. Take any covering deck and a rail structure three storeys
// BELOW the street becomes the road: a 1547% cliff out of nothing. Take the lowest deck at or above
// the ground and an overpass 14 m overhead becomes the road: 657%. Take the candidate nearest the
// height of the previous sample along the same street and both go away, because that is what
// "continuous with the road you are on" means.
function drive(w,seed,x,y,prev){
 const ci=Math.floor(x/B),cj=Math.floor(y/B),g=ground(seed,x,y)
 if(prev===undefined||prev===null)return g
 let best=g,gap=Math.abs(g-prev)
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)
  for(const o of spansIn(w,seed,ci+di,cj+dj)){
   if(Math.abs(x-o.x)>o.w/2||Math.abs(y-o.y)>o.l/2)continue
   const z=deckAt(o,x,y),q=Math.abs(z-prev)
   if(q<gap){gap=q;best=z;decked[0]++;if(Math.abs(z-g)>2)decked[1]++}
  }
 return best
}

const SEEDS=[413,4242]
const STEP=2                 // metres along a road. A car at 30 m/s covers 2 m in 67 ms - four frames.
const CELL=B/TERRAIN.cells   // 4 m: the grid the ground is DRAWN on. Finer than this measures the
                             // interpolation between samples, not the world.
const CORE=12                // chunks either side of the origin walked in full, every line, step 1
const FAR=72                 // chunks either side indexed by zone(), step 1, to find the outer classes
const SITES=3                // examples measured per district class ONCE IT HAS BEEN FOUND (see above)
const REACH=6                // chunks either side of such a site that its two streets are walked

// THE SCALES, AND WHY THE SMOOTHING WINDOW IS WHAT IT IS.
//
// GEOGRAPHY.md's four scales are Macro (800-3000 m), Intermediate (80-300 m), Local (15-60 m) and
// Micro (2-12 m, "already done by ROAD - crown, rut, heave. Do not add more"). This file is about the
// Intermediate scale, so it has to see PAST the two below it. ROAD's long roll is a 74 m wave: a
// boxcar average 80 m wide passes sinc(80/74) = -0.074 of it, i.e. it removes 93% of the one shape
// most easily mistaken for geography. Anything genuinely in the Intermediate band comes through - a
// 160 m wave keeps 64% of its amplitude, a 300 m wave 88%.
const ROLL=Array.isArray(ROAD.roll)?ROAD.roll[0]:NaN
const SMOOTH=Math.max(80,ROLL*1.08)
// The band a stretch of road may wander inside and still count as LEVEL. 0.5 m is below the Local
// scale's own floor (GEOGRAPHY.md: 0.5-3 m), and over the 300 m limit below it works out at 0.17% of
// grade - a sixth of the gentlest gradient in the budget table. A road inside this band is a bench.
const BAND=.5
// How far an ordinary road may run level. The Intermediate scale tops out at 300 m of wavelength, so
// a road carrying that scale cannot hold still for 300 m. This is a GROSS limit, not a knife edge: it
// is six chunks of city, and every legitimate flat in GEOGRAPHY.md's own list - foundation, interior
// floor, loading dock, junction surface, bridge deck, parking structure - is local by definition. The
// widest of them in this game is a junction (ROAD.cross, 17 m) and the longest flat thing a street can
// run along is the airport's runway - 92 m, and derived rather than typed: city/airport.js APT_CLEAR works
// the strip's ends out from the perimeter street's own width, so read 3*B-2*APT_CLEAR rather than a number.
const LEVEL_MAX=300
// A shorter window, for the flatness the long test misses: a network of many 150 m benches never
// trips LEVEL_MAX and is still a tabletop with steps cut in it.
const BENCH=150, BENCH_SHARE=.3
// THE SMALLEST WAVE THE STANDARD ASKS FOR, straight off GEOGRAPHY.md's own table ("Intermediate,
// 80-300 m, 4-18 m"). Change the table and change this with it.
const AMP_MIN=4
// HOW FAR EITHER SIDE COUNTS AS "THE LAND AROUND THEM" (third FLAT_BY_DESIGN entry). Half of the
// Intermediate band's longest wavelength: a hillside whose own wave is 240 m across shows AMP_MIN of
// itself within 120 m of its flank. Narrower and a genuine contour road on a broad hill is missed;
// wider and a flat district with a mountain somewhere on the horizon starts excusing itself.
const CROSS=120

// WHAT KIND OF PLACE EACH DISTRICT IS. Every zone name world.js can produce is here - 86 of them, from
// zone() over seven seeds at 301 x 301 chunks each, the hand-authored coast, pass, divide, valley,
// mesa and frontier districts included. The sweep FAILS naming any name it meets that is not listed,
// because a district measured against no budget is a district nobody is measuring.
//
// THE BAMBOO FOREST'S FIVE WERE MISSING, and this list is why the failure says what it says rather
// than being silent: the monsoon-highland biome (TERRAIN.bamboo) shipped with five districts of its
// own and this table was never extended, so 2,281 chunks of the world were walked, measured against no
// budget and counted towards nothing. Each is placed by what city/ already says it is, not by its
// name: Bamboo grove is 9 culms a chunk of forest floor (city/distance.js), so rural with Pine forest;
// Misty terraces is flooded paddy on an open hillside and yak pasture with Mountain and Snowcap Divide
// (fauna-big.js YAKRANGE), so hillside; Karst pillars is bare limestone towers, the golden eagle's
// crag alongside Mountain, Copper Gorge and Pelican Bluffs (fauna-big.js CRAGS, all three hillside),
// so hillside; Tea village is the settlement people live in (fauna-bamboo.js, fauna-birds.js), so
// suburban with Village; Stone bridge river is water between stone quays and brown-bear water
// alongside River (fauna-big.js BEARWATER, shore), so shore.
const CLASS={
 downtown:['Downtown','Sunset Strip','Old town','Ribbon Street',
  'Old Quarter','The Arcade','Civic Square'],
 suburban:['West End','Orchards','Garden Hills','Snow village','Gingerbread town','Village','Canal town','Western town',
  'Polder farm','Port Luma','Moss Landing','Twin Forks','Fernwood','Juniper Point','Juniper Ranch',
  'Peach Hollow','Driftwood Cove','Giant Fern Park','Tea village'],
 rural:['Pine forest','Dry lake','Dune sea','Pyramids','Oasis','Snowy pines','Tulip fields','Windmills',
  'Lava fields','Ash plains','Obsidian field','Lollipop forest','Ice cream park','Oak wood','Fields',
  'Castle','Cathedral Woods','Lupine Valley','Starfall Basin','Windward Downs','Bamboo grove'],
 hillside:['The Heights','Crown Heights','Pacific Steps','Cedar Pass','Mountain','Cupcake hills','Ski hill',
  'Copper Hollow','Heron Summit','Copper Gorge','Redwood Hollow','Amber Falls','Canyon','Volcano',
  'Snowcap Divide','Cypress Cliffs','Pelican Bluffs','Kestrel Canyon','Vermilion Narrows','Glasswater Falls',
  'Misty terraces','Karst pillars'],
 industrial:['Freight yards','Airport','Army base','Solar farm','Training ground','Rail line',
  'Ironworks','Foundry Row'],
 shore:['Bluewater Bay','Breakwater','Lake','Grand canal','River','Chocolate river','Lava river',
  'Frozen river','Frozen lake','Dry wash','The Sound','Kestrel Coast','Whale Sound','Stone bridge river'],
 openwater:['Open ocean'],
}
const classOf=new Map()
for(const [k,v] of Object.entries(CLASS))for(const z of v){
 assert(!classOf.has(z),z+' is in two district classes at once - '+classOf.get(z)+' and '+k)
 classOf.set(z,k)
}
// GEOGRAPHY.md's gradient budget, as percentages:
//
//   ordinary cross slope (camber) 1-2.5%   downtown 0.5-4%   suburban 1-6%
//   rural 1-8%   hillside street 4-12%   exceptional steep street 12-20%
//
// lo is the number that matters here: a district below its own floor IS the flat world this update
// exists to remove. hi is reported against but not asserted, because the table is explicitly "tuning
// references, not engineering law" and a real downtown does contain a few San Francisco blocks; what
// is asserted at the top end is STEEPEST, the point past which a street is a wall.
//
// hillside is the one entry not applied to the median. A hillside DISTRICT contains the valley floor
// it climbs out of, so its median is not a hillside STREET; GEOGRAPHY.md's 4% is a claim about the
// street, so it is tested on the steeper quarter and the median is held to the suburban floor.
// industrial and shore are given downtown's gentle floor for the reason in FLAT_BY_DESIGN: a yard, an
// apron and a quay are graded on purpose. They are NOT exempt - 0.5% over 300 m is still 1.5 m.
const BUDGET={
 downtown:{lo:.5,hi:4},suburban:{lo:1,hi:6},rural:{lo:1,hi:8},
 hillside:{lo:1,hi:12,p75:4},industrial:{lo:.5,hi:4},shore:{lo:.5,hi:4},
}
// The ceiling, and why it is not 20. GEOGRAPHY.md's steepest named category is "exceptional steep
// street, 12-20%", but that is a number about a STREET, measured along it; this is the 99th percentile
// of an 80 m least-squares fit over a 4 m facet mesh, which carries the facets' own slope on top of the
// geographic grade. And the measurement has sat within two tenths of a percent of 22 while this file
// was being written, which is exactly the knife edge AUDIT.md warns about: a check that fails by a
// rounding error is a check people learn to ignore. The sharp instrument for "this road is a wall" is
// CLIFF below, measured between samples 2 m apart; this is a backstop, so it is set with room.
const STEEPEST=25
// And the same question at the resolution the ground is actually drawn at. The mesh is 4 m facets, so
// a 2 m step can read one facet's whole slope; a street at GEOGRAPHY.md's 20% ceiling plus the crown
// and the wheel settle on top of it is still well under this. Past it the road is crossing a cliff.
const CLIFF=40

// FLAT IS ALLOWED WHEN IT IS A DECISION - GEOGRAPHY.md. Read this as the argument it is, not as a list
// of holes. Each entry says what it excuses, WHY, and - the part that matters - how much of the
// network it may excuse before the exemption has become the thing it was excusing. An allowlist with
// no meter on it is how a check stops being a check.
const FLAT_BY_DESIGN=[
 {id:'a deck is a structure, not terrain',
  why:'a bridge, a viaduct or an expressway deck is built level on purpose and carries its own surface. '
     +'The land under it is measured where it comes back down to earth. notflat.mjs exempts the same thing.',
  surface:s=>s==='bridge', cap:.10},
 {id:'water is not ground',
  why:'the sea, a lake, a canal, a frozen river and a lava flow are level because a liquid is level. '
     +'Their SHORES are measured, and the shore class is held to a gradient floor like every other.',
  surface:s=>s==='water'||s==='ice'||s==='lava', cap:1},
 // A ROAD ALONG A CONTOUR. Not a surface: a SHAPE, measured across the road rather than along it. This
 // entry carries `window` instead of `surface` and is read by the level-run test alone.
 //
 // GEOGRAPHY.md licenses this in the paragraph under its own scale table, in so many words: "some
 // streets climb their whole length, some fall into a valley, SOME STAY LEVEL WHILE THE LAND AROUND
 // THEM DOES THE WORK." A road cut along the contour of a hillside is level for the same reason a
 // railway is: that is what following a contour means. Failing it is failing the one case the
 // standard wrote down as legitimate.
 //
 // WHAT WAS MEASURED, and two wrong answers before it. Seed 413 at -3408, y -1986 to -1576.
 //   * DECISIONS.md called it a waterfront quay, then a road bench meeting a channel bank. Neither:
 //     hydro() there returns {z:0,wet:0,bank:0} - no watercourse at all, just the sea datum.
 //   * I then wrote an entry excusing land "too low to hold a wave" (under 4 m above the water). That
 //     was WRONG AND IT WAS MY OWN REASONING, not an inherited claim: land near water can always rise.
 //     Closeness to the sea prevents relief downward and nothing else, so nothing physical stops a 4 m
 //     dune on a shore flat. The cap caught it too - the predicate covered 18.4% of the network
 //     against a 6% cap - but the cap caught a bad argument, not a bad number, and raising it would
 //     have shipped the bad argument.
 //   * What it actually is: baseHeight() along that line varies 0.61 m and ground() varies 0.61 m, so
 //     the ROAD flattens nothing - the height field is already level along y there. A transect ACROSS
 //     it at y=-1800 reads 15.0 m at x=-3600, 0.04 m at x=-3425 and 12.6 m at x=-3300. The land falls
 //     15 m to the sea on one side and climbs 12 m on the other, inside 300 m. The road is on its
 //     bench, running along the contour.
 //
 // SO THE TEST ASKS THE LAND, NOT THE ROAD. A level stretch is withdrawn only where the ground beside
 // it, measured perpendicular out to CROSS metres and ignoring anything under water, moves by at least
 // the smallest amplitude the standard asks for. A level road through level country is untouched by
 // this - that is the tabletop, and it still fails. This does not remove a measurement; it adds one.
 //
 // WHAT IT DOES NOT EXCUSE. The gradient budget INCLUDING ITS FLOOR, the 150 m bench share, the
 // roadside roughness comparison, the step-grade cliff test, the neighbourhood relief and the seams all
 // still measure every metre of this road. Only "how far can you drive before the height changes" is
 // withdrawn, and only where the answer is "the hillside it is cut into".
 {id:'a road along a contour is level because the contour is',
  why:'GEOGRAPHY.md: "some stay level while the land around them does the work". Withdrawn only where '
     +'the land within '+CROSS+' m either side moves at least '+AMP_MIN+' m. Level-run test only, metered.',
  surface:()=>false, window:relief=>relief>=AMP_MIN, cap:.06},
]
// Considered and deliberately NOT given an entry, with the arithmetic, so nobody has to redo it:
//  - the airport runway, taxiway and apron (city/airport.js). An aircraft needs a level strip and gets
//    one, and surface() calls all of it 'road'. The runway is 92 m, the taxiway 80 m, the apron 44 m:
//    every one is inside LEVEL_MAX with room to spare, so the exemption would never fire. If somebody
//    builds a longer airfield this is the entry to add, capped at the length of the strip.
//    (The pavement IS withdrawn from tools/roadgrade.mjs - see PAVEMENT_NOT_STREET there - because that
//    file asks whether a street is drivable and a runway is not a street. This file asks a different
//    question, how a street is GRADED, and the arithmetic above is why it does not need the same entry.
//    Both withdrawals, here and there, are metered and capped; neither is a blanket one.)
//  - a junction surface. ROAD.cross is 17 m across. Same arithmetic.
//  - a building foundation or a loading dock. Neither is on a road, and the neighbourhood-relief test
//    samples 1,369 points across 144 m, where one graded pad is a handful of them.

// WHAT THIS SWEEP MUST EXAMINE. Not "some roads": these, by name, and the run fails listing any it
// never reached. A class counts as examined when the sweep has walked MIN_KM of road THE GAME ITSELF
// CALLS ROAD inside it - a chunk whose zone says Downtown but whose streets are all water has been
// looked at and not measured, and that difference is the whole reason this list exists.
const MUST=['downtown','suburban','rural','hillside','industrial','shore']
const MIN_KM=.4

// MEASUREMENT PRIMITIVES, all O(n) over a profile: an O(n^2) boxcar over 60 km of road is the
// difference between this file running inside the suite and being switched off.
function boxcar(s,z,W){              // centred moving average, window W metres
 const n=s.length,out=new Float64Array(n);let a=0,b=0,sum=0
 for(let k=0;k<n;k++){
  while(b<n&&s[b]<=s[k]+W/2){sum+=z[b];b++}
  while(s[a]<s[k]-W/2){sum-=z[a];a++}
  out[k]=sum/(b-a)
 }
 return out
}
function fitGrade(s,z,W){            // slope of the least-squares line through a W metre window, per metre
 const n=s.length,out=new Float64Array(n)
 let a=0,b=0,N=0,Ss=0,Sz=0,Sss=0,Ssz=0
 for(let k=0;k<n;k++){
  while(b<n&&s[b]<=s[k]+W/2){N++;Ss+=s[b];Sz+=z[b];Sss+=s[b]*s[b];Ssz+=s[b]*z[b];b++}
  while(s[a]<s[k]-W/2){N--;Ss-=s[a];Sz-=z[a];Sss-=s[a]*s[a];Ssz-=s[a]*z[a];a++}
  const den=N*Sss-Ss*Ss
  out[k]=den>1e-9?(N*Ssz-Ss*Sz)/den:0
 }
 return out
}
// the longest stretch starting at each sample whose SMOOTHED height stays inside BAND. Two pointers
// with monotonic deques for the running max and min, so the whole thing is linear: the obvious
// double loop is O(n^2) and a level road is the worst case for it, which is the one case that matters.
function levelSpans(s,sm,i0,i1){
 const end=new Int32Array(i1+1)
 const maxQ=[],minQ=[];let b=i0-1
 for(let a=i0;a<=i1;a++){
  if(b<a-1){b=a-1;maxQ.length=0;minQ.length=0}
  while(b+1<=i1){
   const nb=b+1,v=sm[nb]
   const hi=Math.max(maxQ.length?sm[maxQ[0]]:-Infinity,v),lo=Math.min(minQ.length?sm[minQ[0]]:Infinity,v)
   if(hi-lo>BAND)break
   while(maxQ.length&&sm[maxQ[maxQ.length-1]]<=v)maxQ.pop()
   maxQ.push(nb)
   while(minQ.length&&sm[minQ[minQ.length-1]]>=v)minQ.pop()
   minQ.push(nb)
   b=nb
  }
  end[a]=Math.max(a,b)
  if(maxQ.length&&maxQ[0]===a)maxQ.shift()
  if(minQ.length&&minQ[0]===a)minQ.shift()
 }
 return end
}
// stream() rebuilds a key string and walks its chunk map on every call. At one call per 2 m sample
// that is most of the run time, and nothing it does can change until the sample crosses into another
// chunk - so ask it once per chunk. (It keeps a 3 x 3 neighbourhood loaded, so a sample anywhere in
// the middle chunk is covered; crossing an edge streams again.)
let lastW=null,lastI=NaN,lastJ=NaN
function visit(w,x,y){
 const i=Math.floor(x/B),j=Math.floor(y/B)
 if(w===lastW&&i===lastI&&j===lastJ)return
 lastW=w;lastI=i;lastJ=j
 w.stream(x,y,1)
}
const pct=(arr,q)=>{if(!arr.length)return NaN;const s=Float64Array.from(arr).sort();return s[Math.min(s.length-1,Math.max(0,Math.round(q*(s.length-1))))]}
const rms=arr=>Math.sqrt(arr.reduce((a,b)=>a+b*b,0)/Math.max(1,arr.length))
const fx=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'--'

// =============================================================================================
// THE SWEEP
const seen=new Set(), unclassified=new Map(), meter=new Map()
const perClass=new Map()
const cls=z=>{
 seen.add(z)
 const c=classOf.get(z)
 if(!c)unclassified.set(z,(unclassified.get(z)||0)+1)
 return c
}
const bucket=c=>{
 if(!perClass.has(c))perClass.set(c,{km:0,grade:[],level:0,levelAt:null,bench:0,benchOn:0,
  relief:[],prop:[],zones:new Set(),blocks:0})
 return perClass.get(c)
}
let levelWorst={len:0,at:null,cls:null,zones:null,seed:null}
const gradeAll=[],stepGrade=[],curv=[],roadHP=[],sideHP=[],roadBand=[],sideBand=[],smoothResid=[]
let runs=0,roadMetres=0,sideMetres=0
const VERGE=20   // metres off the centre line: clear of the 6.6 m carriageway, the 6.85 m kerb and the
                 // 4.28 m footway, out where TERRAIN.detailFrom (14 m) has the off-road detail fully
                 // in. On a 48 m block that is the middle of a parcel - a garden, not a gutter.

// WALKING A STREET. Streets here are the 48 m lattice displaced by alignment.js, so the walk is done
// in LOGICAL coordinates and projected out, which is how roads.js, the paint and the nav graph all
// work. The authority on whether a sample is on a road is the game's own surface(), asked at EVERY
// sample: AUDIT.md's rail drove 48% of its samples through a field before anybody asked it.
//
// A run is broken by anything that is not road, which is how the bridge and water exemptions actually
// take effect - and every broken metre is counted against that exemption's meter, so an exemption
// that starts swallowing the network says so out loud.
function walk(w,seed,vertical,line,from,to){
 const out=[];let cur=null
 for(let t=from;t<=to;t+=STEP){
  const [x,y]=vertical?project(seed,line,t):project(seed,t,line)
  visit(w,x,y)
  const sf=w.surface(x,y)
  meter.set('*walked*',(meter.get('*walked*')||0)+STEP)
  if(sf!=='road'){
   for(const e of FLAT_BY_DESIGN)if(e.surface(sf))meter.set(e.id,(meter.get(e.id)||0)+STEP)
   cur=null;continue
  }
  if(!cur){cur={x:[],y:[],z:[],s:[],zone:[]};out.push(cur)}
  const n=cur.s.length
  cur.x.push(x);cur.y.push(y);cur.z.push(drive(w,seed,x,y,cur.z.length?cur.z[cur.z.length-1]:null))
  cur.s.push(n?cur.s[n-1]+Math.hypot(x-cur.x[n-1],y-cur.y[n-1]):0)
  cur.zone.push(zone(seed,Math.floor(x/B),Math.floor(y/B)))
 }
 return out
}

// HOW MUCH DOES THE LAND BESIDE THIS STRETCH MOVE? Perpendicular to the stretch's own direction, at
// STATIONS points along it and OFFS offsets either side, ignoring anything at or under water - the sea
// is level and counting it would hand every coast road a free 15 m of "relief". Returns the spread of
// the land, and how many of the probes found land at all.
//
// THE NUMBER IS THE MINIMUM ACROSS THE STATIONS, not the maximum and not the mean. A 400 m level run
// that passes ONE hillock at one end is not a contour road; a contour road has the hillside beside it
// the whole way. Taking the maximum would let a single station excuse the other nine.
const STATIONS=8, OFFS=6
function crossRelief(seed,x,y,a,b){
 const dx=x[b]-x[a],dy=y[b]-y[a],L=Math.hypot(dx,dy)
 if(!(L>1))return {relief:0,land:0,probes:0}
 const nx=-dy/L,ny=dx/L
 let worst=1/0,land=0,probes=0
 for(let i=0;i<=STATIONS;i++){
  const k=a+Math.round((b-a)*i/STATIONS)
  let lo=1/0,hi=-1/0,here=0
  for(let o=-OFFS;o<=OFFS;o++){
   const d=o*(CROSS/OFFS)
   const px=x[k]+nx*d,py=y[k]+ny*d
   const g=ground(seed,px,py);probes++
   if(g<=waterZ(seed,px,py)+.05)continue      // under water: level because it is liquid
   here++;land++
   if(g<lo)lo=g;if(g>hi)hi=g
  }
  const sp=here>=2?hi-lo:0                    // a station with one land probe has measured nothing
  if(sp<worst)worst=sp
 }
 return {relief:worst===1/0?0:worst,land,probes}
}
// Which entry, if any, withdraws this stretch from the level-run test.
const withdrawn=(seed,x,y,a,b)=>{
 let r=null
 for(const e of FLAT_BY_DESIGN){
  if(!e.window)continue
  if(!r)r=crossRelief(seed,x,y,a,b)
  // HALF THE PROBES MUST HAVE FOUND LAND. Otherwise a causeway across a bay, with land at two probes
  // and water at the rest, qualifies as a road on a hillside.
  if(r.land>=r.probes/2&&e.window(r.relief))return {id:e.id,relief:r.relief}
 }
 return null
}
let levelExcused={len:0,at:null,id:null,seed:null,relief:0}   // the longest withdrawal, reported
// HOW CLOSE IS THE LIMIT TO BEING HIT, and how much is the exemption carrying? Reported, not asserted.
// The headline number alone cannot tell "the world has one 300 m run and a lot of 140 m ones" from
// "half the network sits at 298 m and the next commit fails this check", and those want different
// reactions from whoever reads a green run.
const overLimit={seen:0,withdrawn:0,reliefs:[]}
const levelTop=[]   // every distinct over-290 m window length kept, to show the shoulder of the limit

function profile(seed,run){
 const {x,y,z,s,zone:zs}=run
 const L=s[s.length-1]
 if(!(L>=SMOOTH+60))return                 // a centred window needs SMOOTH/2 of margin at each end
 const S=Float64Array.from(s),Z=Float64Array.from(z)
 const sm=boxcar(S,Z,SMOOTH),gr=fitGrade(S,Z,SMOOTH),near=boxcar(S,Z,30)
 const b12=boxcar(S,Z,12),b40=boxcar(S,Z,40)   // the 12-40 m band: where off-road detail lives
 let i0=0;while(i0<S.length&&S[i0]<SMOOTH/2)i0++
 let i1=S.length-1;while(i1>0&&S[i1]>L-SMOOTH/2)i1--
 if(i1-i0<20)return
 runs++;roadMetres+=S[i1]-S[i0]
 // 1. level runs, and the share of road sitting inside a BENCH-long level window
 const end=levelSpans(S,sm,i0,i1)
 const inBench=new Uint8Array(i1+1);let marked=i0-1
 const excusedAt=new Uint8Array(i1+1)
 for(let a=i0;a<=i1;a++){
  const b=end[a],len=S[b]-S[a]
  // THE WITHDRAWAL IS ASKED ONLY OF A STRETCH THAT WOULD ACTUALLY FAIL - longer than LEVEL_MAX - and
  // that is a decision about what the METER MEANS, not a shortcut. An earlier version asked it of any
  // window that broke the running record, which on a long run is most of the early ones, and reported
  // 12.4% of the network "excused" when almost none of that road was in danger of failing anything.
  // A cap over a number like that governs nothing. What an exemption costs is the road it SAVES FROM
  // FAILING, so that is what is counted here, and the cap is set against it. It is also cheaper: the
  // perpendicular probes are paid on the handful of windows that are over the limit.
  const excused=len>LEVEL_MAX?withdrawn(seed,x,y,a,b):null
  if(len>LEVEL_MAX){overLimit.seen++;if(excused){overLimit.withdrawn++;overLimit.reliefs.push(excused.relief)}}
  if(len>LEVEL_MAX-10&&!excused)levelTop.push(len)
  if(excused){
   if(len>levelExcused.len)levelExcused={len,at:[x[a],y[a],x[b],y[b]],id:excused.id,seed,relief:excused.relief}
   // METERED ON THE UNION, NOT PER WINDOW. These windows overlap heavily - every sample starts one -
   // so adding each one's length would report several times the road that exists and make the cap
   // meaningless in the lenient direction as often as the strict one. Mark the samples; count them once.
   for(let k=a;k<=b;k++)if(!excusedAt[k]){excusedAt[k]=1;meter.set(excused.id,(meter.get(excused.id)||0)+STEP)}
  }
  if(len>levelWorst.len&&!excused){
   const zz=[...new Set(zs.slice(a,b+1))]
   levelWorst={len,at:[x[a],y[a],x[b],y[b]],
    cls:[...new Set(zz.map(q=>classOf.get(q)||'?'))].join('/'),zones:zz.join(' / '),seed}
  }
  const c=classOf.get(zs[(a+b)>>1])
  if(c&&!excused){const e=bucket(c);if(len>e.level){e.level=len;e.levelAt=[x[a],y[a],x[b],y[b],zs[(a+b)>>1],seed]}}
  if(len>=BENCH&&b>marked){for(let k=Math.max(a,marked+1);k<=b;k++)inBench[k]=1;marked=b}
 }
 // 2. gradient and texture, charged to the district the sample is actually standing in
 for(let k=i0;k<=i1;k++){
  const c=cls(zs[k]);if(!c)continue
  const e=bucket(c)
  e.grade.push(Math.abs(gr[k])*100);e.km+=STEP/1000;e.zones.add(zs[k])
  e.bench+=STEP;if(inBench[k])e.benchOn+=STEP
  gradeAll.push(Math.abs(gr[k])*100)
  roadHP.push(Z[k]-near[k]);roadBand.push(b12[k]-b40[k]);smoothResid.push(Z[k]-sm[k])
  // and the grade between THIS sample and the last one, 2 m back. An 80 m fit averages a cliff away;
  // a wall across a carriageway is a 2 m number and nothing else in this file would see it.
  const d=S[k]-S[k-1]
  // BOTH ENDS, not just one. A pair is reported by where it ENDED, and chasing the worst one on seed
  // 4242 cost an hour of probing a point whose ground was perfectly smooth in every direction: the
  // other end of the pair was somewhere else entirely, because a street is walked in LOGICAL
  // coordinates and projected out, so two samples 2 m apart along the street can land far apart in the
  // world when the lattice warp moves between them. A number you cannot go and look at is a number you
  // cannot fix.
  if(k>i0&&d>.5)stepGrade.push({g:Math.abs(Z[k]-Z[k-1])/d*100,x:x[k],y:y[k],z:zs[k],seed,
   from:[x[k-1],y[k-1]],to:[x[k],y[k]],za:Z[k-1],zb:Z[k],gap:d})
 }
 // 3. curvature, from the projected line itself: heading change over a 20 m chord either side
 for(let k=i0+10;k<=i1-10;k++){
  const h1=Math.atan2(y[k]-y[k-10],x[k]-x[k-10]),h2=Math.atan2(y[k+10]-y[k],x[k+10]-x[k])
  let d=h2-h1;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI
  const len=(Math.hypot(x[k]-x[k-10],y[k]-y[k-10])+Math.hypot(x[k+10]-x[k],y[k+10]-y[k]))/2
  if(len>.5)curv.push(Math.abs(d)/len)
 }
}

// THE VERGE, beside the same street. Sampled as contiguous segments and flushed whenever the ground
// stops being ground, so a high pass never reaches across a river.
function verge(w,seed,vertical,line,from,to){
 let zs=[],ss=[]
 const flush=()=>{
  if(zs.length>=30){
   const SS=Float64Array.from(ss),ZZ=Float64Array.from(zs)
   const near=boxcar(SS,ZZ,30),b12=boxcar(SS,ZZ,12),b40=boxcar(SS,ZZ,40)
   for(let k=8;k<zs.length-8;k++){sideHP.push(zs[k]-near[k]);sideBand.push(b12[k]-b40[k]);sideMetres+=STEP}
  }
  zs=[];ss=[]
 }
 for(let t=from;t<=to;t+=STEP){
  const [x,y]=vertical?project(seed,line+VERGE,t):project(seed,t,line+VERGE)
  visit(w,x,y)
  const sf=w.surface(x,y)
  let skip=sf==='bridge'
  for(const e of FLAT_BY_DESIGN)if(e.surface(sf))skip=true
  if(skip){flush();continue}
  zs.push(drive(w,seed,x,y,zs.length?zs[zs.length-1]:null));ss.push(t)
 }
 flush()
}

// CAN THIS INSTRUMENT STILL SEE PAST THE ROAD SURFACE? Not an opinion: build the worst road surface
// ROAD can produce - its long roll and its heave at the largest amplitude any biome asks for - push it
// through the SAME boxcar the real profiles go through, and measure what comes out the other side. If
// somebody turns the roll up or lengthens it, this number rises and the guard below fails by name
// instead of the file quietly reporting surface texture as geography for the rest of its life.
const ROUGHEST=Math.min(ROAD.cap,Math.max(ROAD.floor,...Object.values(TERRAIN).map(v=>v&&v.detail||0)))
const survives=(()=>{
 const n=800,ps=new Float64Array(n),pz=new Float64Array(n)
 for(let k=0;k<n;k++){
  ps[k]=k*STEP
  pz[k]=ROAD.roll[1]*ROUGHEST*Math.sin(2*Math.PI*ps[k]/ROAD.roll[0])
      +ROAD.heave[1]*ROUGHEST*Math.sin(2*Math.PI*ps[k]/ROAD.heave[0]+1.1)
      +ROAD.crown
 }
 const sm=boxcar(ps,pz,SMOOTH)
 let lo=Infinity,hi=-Infinity
 for(let k=0;k<n;k++){if(ps[k]<SMOOTH||ps[k]>ps[n-1]-SMOOTH)continue;if(sm[k]<lo)lo=sm[k];if(sm[k]>hi)hi=sm[k]}
 return hi-lo
})()

const t0=Date.now()
for(const seed of SEEDS){
 const w=new World(seed)
 // (a) index EVERY chunk within FAR, one at a time, by the district it is. zone() needs no streaming.
 const sites=new Map()
 for(let i=-FAR;i<=FAR;i++)for(let j=-FAR;j<=FAR;j++){
  const z=zone(seed,i,j),c=cls(z)
  if(!c||c==='openwater')continue
  if(!sites.has(c))sites.set(c,[])
  sites.get(c).push([i,j])
 }
 // (b) the core: EVERY street line within CORE chunks of the origin, walked end to end, step 1 chunk,
 //     both directions. There is no every-other here; the whole square is crossed twice over.
 const plan=[]
 for(let i=-CORE;i<=CORE;i++){
  plan.push([true,i*B,-CORE*B,(CORE+1)*B])
  plan.push([false,i*B,-CORE*B,(CORE+1)*B])
 }
 // (c) and the classes the core cannot reach - the deserts, the snow, the sound, the mountains. SITES
 //     examples each, strided across the index so three neighbouring chunks are not counted as three.
 for(const c of MUST){
  const list=(sites.get(c)||[]).filter(([i,j])=>Math.abs(i)>CORE||Math.abs(j)>CORE)
  if(!list.length)continue
  const stride=Math.max(1,Math.floor(list.length/SITES))
  for(let k=0,n=0;k<list.length&&n<SITES;k+=stride,n++){
   const [i,j]=list[k]
   plan.push([true,i*B,(j-REACH)*B,(j+REACH+1)*B])
   plan.push([false,j*B,(i-REACH)*B,(i+REACH+1)*B])
  }
 }
 for(const [vertical,line,from,to] of plan){
  for(const run of walk(w,seed,vertical,line,from,to))profile(seed,run)
  verge(w,seed,vertical,line,from,to)
 }
}
const roadTime=Date.now()-t0

// =============================================================================================
// 4. NEIGHBOURHOOD RELIEF, 5. PROPERTIES, 7. SEAMS - a pass over whole chunks rather than along lines.
const t1=Date.now()
// What counts as a property. Every one of these is a building a player can stand in front of and see
// the ground at. If a generator starts drawing a new kind of home, it will not be in this list - so
// the count of buildings found is asserted below, and the per-class pair counts are printed, which is
// what catches a list that has gone stale.
const BUILDINGS=new Set(['house','shop','office','barn','farmhouse','diner','gable','cabin','villa','palace',
 'mart','depot','workbay','shuttered','haunted','skyscraper','tower','hut','lodge','chalet','cottage',
 'townhouse','terrace','bungalow','store','warehouse','hangar','terminal','firehall','hospital','school',
 'policehq','parkade','garage'])
let seamEdge={d:0,at:'(nowhere)'},seamInside={d:0,at:'(nowhere)'},seamNode={d:0,at:'(no two chunks disagreed anywhere)'}
let seamPts=0,nodePts=0,blocksJudged=0,blocksSkipped=0,propPairs=0,buildings=0
for(const seed of SEEDS){
 const w=new World(seed)
 // (a) relief across a 3 x 3 chunk block - 144 m, the top of the Intermediate band. Sampled on the 4 m
 //     grid the ground is DRAWN on: 37 x 37 = 1,369 points, every one of them. A block must be at
 //     least 70% dry to be judged, because a lake is level on account of being a lake.
 const nb=Math.floor(CORE/3)
 for(let bi=-nb;bi<=nb;bi++)for(let bj=-nb;bj<=nb;bj++){
  const z=zone(seed,bi*3+1,bj*3+1),c=cls(z)
  if(!c||c==='openwater')continue
  // once, with a radius that covers the whole block and its edges: stream(x,y,1) keeps only the 3 x 3
  // around the sample and EVICTS the rest, so asking it per sample regenerates the same chunks a
  // hundred times over - 17 s of the first version's run time went on exactly that.
  w.stream((bi*3+1)*B,(bj*3+1)*B,3)
  let lo=1/0,hi=-1/0,dry=0,all=0
  for(let a=0;a<=36;a++)for(let b=0;b<=36;b++){
   const x=bi*3*B+b*CELL,y=bj*3*B+a*CELL
   all++
   const sf=w.surface(x,y)
   let flat=false
   for(const e of FLAT_BY_DESIGN)if(e.surface(sf))flat=true
   if(flat)continue
   dry++
   const g=ground(seed,x,y)
   if(g<lo)lo=g;if(g>hi)hi=g
  }
  if(dry<all*.7){blocksSkipped++;continue}
  blocksJudged++
  const e=bucket(c);e.relief.push(hi-lo);e.blocks++
  e.reliefWorst=(e.reliefWorst===undefined||hi-lo<e.reliefWorst.r)?{r:hi-lo,x:(bi*3+1.5)*B,y:(bj*3+1.5)*B,z,seed}:e.reliefWorst
 }
 // (b) properties. w.base(o) is where a thing REALLY stands (world.js): the pad where a generator
 //     graded one, the terrain where it did not. That is the height a player sees the building at, and
 //     it is the number that answers "do these two houses occupy different elevations".
 const props=[]
 for(let i=-CORE;i<=CORE;i++)for(let j=-CORE;j<=CORE;j++){
  w.stream(i*B,j*B,2)
  const ch=w.at(i*B+1,j*B+1);if(!ch)continue
  for(const o of ch.items||[])if(BUILDINGS.has(o.type)&&!o.inner&&!o.gone)
   props.push({x:o.x,y:o.y,z:w.base(o),zone:ch.zone||zone(seed,i,j)})
 }
 buildings+=props.length
 for(const p of props){
  let best=1/0,q=null
  for(const r of props){if(r===p)continue;const d=Math.hypot(r.x-p.x,r.y-p.y);if(d>1&&d<best){best=d;q=r}}
  if(!q||best>40)continue             // a building across a 48 m block is not a next-door neighbour
  const c=cls(p.zone);if(!c)continue
  bucket(c).prop.push(Math.abs(q.z-p.z));propPairs++
 }
 // (c) SEAMS. Two different questions, and both have to be asked.
 //
 //     THE GRIDS. Chunk (i,j)'s last column of samples and chunk (i+1,j)'s first column are the SAME
 //     world points, worked out by two chunks that never spoke to each other. They must be identical,
 //     not close. That is the entire reason the height field is a pure function of the seed and the
 //     thing the whole streaming design rests on.
 //
 //     THE SURFACE. ground() picks its chunk by floor(x/B) and un-warps through alignment.js's
 //     logical() before interpolating, so the two sides of a boundary are reached by two different
 //     code paths. A step there is measured against THE WORST STEP IN THE MIDDLE OF A CHUNK over the
 //     same sweep - a control taken from the same world, so a world that gets steeper cannot look
 //     like a world that grew a seam, and a world gone flat cannot pass by having nothing in it.
 const n=TERRAIN.cells,E=1e-4
 for(let i=-CORE;i<=CORE;i++)for(let j=-CORE;j<=CORE;j++){
  const a=grid(seed,i,j),rt=grid(seed,i+1,j),up=grid(seed,i,j+1)
  for(let k=0;k<=n;k++){
   const dv=Math.abs(a[k*(n+1)+n]-rt[k*(n+1)]),dh=Math.abs(a[n*(n+1)+k]-up[k]);nodePts+=2
   if(dv>seamNode.d)seamNode={d:dv,at:'x='+((i+1)*B)+' y='+(j*B+k*CELL)+' seed '+seed}
   if(dh>seamNode.d)seamNode={d:dh,at:'y='+((j+1)*B)+' x='+(i*B+k*CELL)+' seed '+seed}
  }
  for(let t=1;t<B;t++){           // every metre along every shared edge in the core. Not every other.
   const y=j*B+t,bx=(i+1)*B,x=i*B+t,by=(j+1)*B
   const de=Math.abs(ground(seed,bx+E,y)-ground(seed,bx-E,y))
   const dn=Math.abs(ground(seed,x,by+E)-ground(seed,x,by-E))
   seamPts+=2
   if(de>seamEdge.d)seamEdge={d:de,at:'x='+bx+' y='+y+' seed '+seed}
   if(dn>seamEdge.d)seamEdge={d:dn,at:'y='+by+' x='+x+' seed '+seed}
   // the control: the same 0.2 mm step taken inside the same chunk, on the 4 m grid and off it
   for(const [cx,cy] of [[i*B+24,j*B+t],[i*B+t+.5,j*B+24.5]]){
    const dc=Math.abs(ground(seed,cx+E,cy)-ground(seed,cx-E,cy))
    if(dc>seamInside.d)seamInside={d:dc,at:cx.toFixed(1)+','+cy.toFixed(1)+' seed '+seed}
   }
  }
 }
}
const blockTime=Date.now()-t1

// =============================================================================================
// THE SCORECARD. Printed before anything is judged, so a red run hands over a measurement rather than
// an opinion, and so a green run can be read for whether it measured anything at all.
const fail=[]
const need=(ok,msg)=>{if(!ok)fail.push(msg)}
const cliff=stepGrade.length?stepGrade.reduce((a,b)=>b.g>a.g?b:a):{g:NaN,x:NaN,y:NaN,z:'(nothing)',seed:'-'}
const walked=meter.get('*walked*')||0
const straightShare=curv.length?curv.filter(k=>k<1/2000).length/curv.length:NaN
const tightest=curv.length?1/Math.max(...curv):NaN

console.log('=== geography: is this a landscape, or a table with buildings on it? ===')
console.log('seeds '+SEEDS.join(', ')+' | '+(walked/1000).toFixed(1)+' km of street line walked at '+STEP
 +' m, '+(roadMetres/1000).toFixed(1)+' km of it road in '+runs+' runs long enough to profile'
 +' | smoothing '+SMOOTH.toFixed(0)+' m (from ROAD.roll '+ROLL+' m) | '+(roadTime/1000).toFixed(1)+' s')
console.log('what the player drives on: '+decked[0]+' samples taken off a bridge deck rather than the '
 +'ground under it, '+decked[1]+' of them more than 2 m apart - a street crossing a canyon is on the '
 +'deck, and the ground there is the gorge floor')
console.log('the core - every street line within '+CORE+' chunks of the origin, step 1 - is a census; '
 +'beyond it, '+SITES+' sites per district class, '+REACH+' chunks of street each way, are a SAMPLE of the '
 +'far world and are not claimed to be more. A worst case found out there is a worst case that was found.')
console.log('')
console.log('district      km road  blocks  pairs | grade%: med  p75  p90  p99  (budget)  | level run | benched')
for(const c of MUST){
 const e=perClass.get(c);if(!e)
  {console.log(c.padEnd(12)+'  NOT FOUND - no road in it was measured at all');continue}
 const bg=BUDGET[c]
 console.log(c.padEnd(12)
  +fx(e.km,1).padStart(8)+String(e.blocks).padStart(8)+String(e.prop.length).padStart(7)+' |'
  +fx(pct(e.grade,.5)).padStart(8)+fx(pct(e.grade,.75)).padStart(5)+fx(pct(e.grade,.9)).padStart(6)
  +fx(pct(e.grade,.99)).padStart(6)+'  '+(bg?(bg.lo+'-'+bg.hi+'%'):'n/a').padStart(9)+'  |'
  +(fx(e.level,0)+' m').padStart(8)+'  |'+(e.bench?fx(100*e.benchOn/e.bench,0)+'%':'--').padStart(6))
}
console.log('')
for(const c of MUST){
 const e=perClass.get(c);if(!e)continue
 const r=e.reliefWorst
 console.log(('  '+c).padEnd(14)+'144 m relief: min '+fx(Math.min(...e.relief),1)+' med '+fx(pct(e.relief,.5),1)
  +' max '+fx(Math.max(...e.relief),1)+' m'+(r?'  (flattest block '+r.x.toFixed(0)+','+r.y.toFixed(0)+' '+r.z+' seed '+r.seed+')':''))
 console.log(''.padEnd(14)+'neighbour property step: med '+fx(pct(e.prop,.5))+' p90 '+fx(pct(e.prop,.9))
  +' max '+fx(e.prop.length?Math.max(...e.prop):NaN)+' m, identical '
  +(e.prop.length?Math.round(100*e.prop.filter(d=>d<.01).length/e.prop.length):'--')+'%')
 console.log(''.padEnd(14)+'longest level stretch '+fx(e.level,0)+' m'
  +(e.levelAt?' at '+e.levelAt[0].toFixed(0)+','+e.levelAt[1].toFixed(0)+' -> '+e.levelAt[2].toFixed(0)+','
   +e.levelAt[3].toFixed(0)+' ('+e.levelAt[4]+', seed '+e.levelAt[5]+')':''))
}
console.log('')
if(levelExcused.len)console.log('longest level run WITHDRAWN as a contour road: '
 +levelExcused.len.toFixed(0)+' m at '+levelExcused.at[0].toFixed(0)+','+levelExcused.at[1].toFixed(0)
 +' to '+levelExcused.at[2].toFixed(0)+','+levelExcused.at[3].toFixed(0)+' seed '+levelExcused.seed
 +' - the land beside it moves '+levelExcused.relief.toFixed(1)+' m (needs '+AMP_MIN+') at its THINNEST '
 +'station within '+CROSS+' m. Every metre of it is still measured by the gradient budget, the bench '
 +'share, the roadside test and the relief test')
console.log('how close the limit is: '+overLimit.seen+' level window(s) over '+LEVEL_MAX+' m were found, '
 +overLimit.withdrawn+' of them withdrawn as contour road'
 +(overLimit.reliefs.length?' (land beside them moves '+Math.min(...overLimit.reliefs).toFixed(1)+'-'
  +Math.max(...overLimit.reliefs).toFixed(1)+' m)':'')
 +'; '+levelTop.length+' unexcused window(s) within 10 m of the limit')
console.log('worst level run anywhere: '+levelWorst.len.toFixed(0)+' m, limit '+LEVEL_MAX+' m'
 +(levelWorst.at?'\n  from '+levelWorst.at[0].toFixed(0)+','+levelWorst.at[1].toFixed(0)+' to '
  +levelWorst.at[2].toFixed(0)+','+levelWorst.at[3].toFixed(0)+'  seed '+levelWorst.seed
  +'\n  through: '+levelWorst.zones+'  ['+levelWorst.cls+']':''))
console.log('gradient over the whole network: med '+fx(pct(gradeAll,.5))+'%  p90 '+fx(pct(gradeAll,.9))
 +'%  p99 '+fx(pct(gradeAll,.99))+'%  p99.9 '+fx(pct(gradeAll,.999))+'%  max '+fx(Math.max(...gradeAll))+'%')
console.log('curvature: '+(100*straightShare).toFixed(1)+'% of road is dead straight (radius > 2 km), '
 +'median radius '+(pct(curv,.5)>0?fx(1/pct(curv,.5),0)+' m':'over 100 km (the median street is a ruler)')+', tightest '+fx(tightest,0)+' m, '+curv.length+' samples')
console.log('roughness, high passed at 30 m: road '+fx(rms(roadHP),3)+' m rms ('+roadHP.length+' samples), '
 +'verge '+VERGE+' m out '+fx(rms(sideHP),3)+' m rms ('+sideHP.length+') - ratio '+fx(rms(sideHP)/rms(roadHP)))
console.log('   ...and in the 12-40 m band alone, where the off-road detail lives: road '+fx(rms(roadBand),3)
 +' m rms, verge '+fx(rms(sideBand),3)+' m rms - ratio '+fx(rms(sideBand)/rms(roadBand))+' (reported, not asserted)')
console.log('step grade between samples '+STEP+' m apart: p99 '+fx(pct(stepGrade.map(q=>q.g),.99))+'%  p99.9 '
 +fx(pct(stepGrade.map(q=>q.g),.999))+'%  max '+fx(cliff.g)+'% at '+fx(cliff.x,0)+','+fx(cliff.y,0)+' ('+cliff.z
 +', seed '+cliff.seed+'), limit '+CLIFF+'%')
console.log('instrument: ROAD\'s own roll and heave survive the '+SMOOTH.toFixed(0)+' m smoothing by '
 +fx(survives,3)+' m peak to peak (must stay under half the '+BAND+' m level band). What the smoothing '
 +'leaves on the real profile, macro curvature and all, is '+fx(rms(smoothResid),3)+' m rms.')
console.log('chunk seams: '+nodePts+' shared grid nodes, worst disagreement '+seamNode.d.toExponential(2)
 +' m ('+seamNode.at+')')
console.log('             '+seamPts+' points across chunk edges, worst step '+(seamEdge.d*1000).toFixed(3)
 +' mm ('+seamEdge.at+'); the same step inside a chunk '+(seamInside.d*1000).toFixed(3)+' mm ('+seamInside.at+')')
console.log('blocks judged '+blocksJudged+' (+'+blocksSkipped+' skipped as mostly water), buildings '+buildings
 +', neighbour pairs '+propPairs+'  |  '+(blockTime/1000).toFixed(1)+' s')
const walkedKm=walked/1000
console.log('exemptions used (share of the '+walkedKm.toFixed(1)+' km walked):')
for(const e of FLAT_BY_DESIGN)
 console.log('  '+((meter.get(e.id)||0)/1000).toFixed(2)+' km  '+(100*(meter.get(e.id)||0)/Math.max(1,walked)).toFixed(1)
  +'% (cap '+(e.cap*100)+'%)  '+e.id)
console.log('')

// =============================================================================================
// NOW THE JUDGEMENT.

// 0. DID IT LOOK AT ANYTHING? Every one of these fails by naming what was not examined.
need(Number.isFinite(SMOOTH)&&SMOOTH>ROLL,'ROAD.roll is no longer a [wavelength, amplitude] pair, so the '
 +'smoothing window could not be derived from it (ROLL='+ROLL+', SMOOTH='+SMOOTH+'). Everything below would '
 +'be measuring the road surface texture instead of the geography. Fix the derivation, do not type a number.')
need(unclassified.size===0,'the sweep met '+unclassified.size+' district(s) this check has no class for, so '
 +'they were measured against no gradient budget and counted towards nothing: '
 +[...unclassified].map(([z,n])=>z+' ('+n+' chunks)').join(', ')
 +'. Add each to CLASS at the top of this file with the kind of place it is.')
const missing=MUST.filter(c=>!perClass.has(c)||perClass.get(c).km<MIN_KM)
need(missing.length===0,'the sweep never measured '+missing.length+' of the '+MUST.length+' district classes '
 +'it exists to measure: '+missing.map(c=>c+' ('+fx(perClass.get(c)?.km??0,2)+' km of road, needs '+MIN_KM+')').join(', ')
 +'. Finding nothing is not finding nothing wrong - widen FAR, or work out why those districts have no road in them.')
need(runs>=60,'only '+runs+' road runs were long enough to profile. That is not a survey of a city.')
need(roadMetres>40000,'only '+(roadMetres/1000).toFixed(1)+' km of road was profiled.')
need(seen.size>=40,'only '+seen.size+' distinct districts were seen at all - the index is not reaching the world.')
need(blocksJudged>=40,'only '+blocksJudged+' neighbourhood blocks were judged ('+blocksSkipped+' skipped as water).')
need(propPairs>=120,'only '+propPairs+' neighbouring-property pairs out of '+buildings+' buildings - either the '
 +'world has no houses in it or BUILDINGS at the top of this file has gone stale against the generators.')
need(seamPts>=50000&&nodePts>=5000,'only '+seamPts+' edge points and '+nodePts+' grid nodes checked for seams.')
need(curv.length>=5000,'only '+curv.length+' curvature samples.')
need(stepGrade.length>=20000,'only '+stepGrade.length+' step-grade samples - the cliff test has nothing in it.')
need(sideHP.length>=5000,'only '+sideHP.length+' verge samples - the roadside comparison has nothing in it.')
need(survives<=BAND/2,'ROAD\'s own surface shape survives the '+SMOOTH.toFixed(0)+' m smoothing to the tune of '
 +fx(survives,3)+' m peak to peak - more than half the '+BAND+' m level band. The level test can no longer tell a road that '
 +'goes nowhere from a road with a crown on it, so every number it reports is worth nothing. Raise SMOOTH above '
 +'the longest wavelength in ROAD (and say why here) rather than widening BAND.')

// 1. LEVEL RUN - the headline.
need(levelWorst.len<=LEVEL_MAX,'there is a '+levelWorst.len.toFixed(0)+' m stretch of ordinary road you can '
 +'drive without the ground changing height by more than '+BAND+' m: '
 +(levelWorst.at?levelWorst.at[0].toFixed(0)+','+levelWorst.at[1].toFixed(0)+' to '+levelWorst.at[2].toFixed(0)
  +','+levelWorst.at[3].toFixed(0)+' on seed '+levelWorst.seed+', through '+levelWorst.zones:'')
 +'. The limit is '+LEVEL_MAX+' m, which is six chunks. GEOGRAPHY.md\'s Intermediate scale - 80-300 m of '
 +'wavelength, 4-18 m of amplitude - cannot be present on a road that holds still for longer than its own '
 +'longest wave. If this stretch is level BY DECISION (a deck, a quay, a runway) put it in FLAT_BY_DESIGN '
 +'with the reason and a cap; if it is level because the generator ran out of ideas, that is the bug.')
for(const c of MUST){
 const e=perClass.get(c);if(!e||!e.bench)continue
 const share=e.benchOn/e.bench
 need(share<=BENCH_SHARE,'in '+c+', '+(100*share).toFixed(0)+'% of the road examined is inside a '+BENCH
  +' m stretch that never leaves a '+BAND+' m band (limit '+(100*BENCH_SHARE)+'%). A district paved in benches '
  +'passes the long test and is still a tabletop with steps cut into it.')
}

// 2. GRADIENT BUDGET.
for(const c of MUST){
 const e=perClass.get(c),bg=BUDGET[c];if(!e||!bg||e.km<MIN_KM)continue
 const med=pct(e.grade,.5)
 need(med>=bg.lo,c+' roads have a median gradient of '+fx(med)+'%, under GEOGRAPHY.md\'s floor of '+bg.lo
  +'% for that kind of place. '+(e.levelAt?'Flattest stretch found: '+e.levelAt[0].toFixed(0)+','+e.levelAt[1].toFixed(0)
  +' ('+e.levelAt[4]+', seed '+e.levelAt[5]+'). ':'')+'A street that climbs nothing is the flat world.')
 if(bg.p75!==undefined){
  const p=pct(e.grade,.75)
  need(p>=bg.p75,c+' roads reach only '+fx(p)+'% on their steeper quarter, where GEOGRAPHY.md asks a hillside '
   +'street for '+bg.p75+'-'+bg.hi+'%. A hillside district whose streets never climb is a suburb with a view.')
 }
}
const steep=pct(gradeAll,.99)
need(steep<=STEEPEST,'the 99th percentile of road gradient is '+fx(steep)+'%, past the '+STEEPEST+'% this check '
 +'allows ("exceptional steep street" in GEOGRAPHY.md tops out at 20%). Elevation is not roughness and it is '
 +'not a wall either: one percent of the network is a kilometre of road nobody can climb.')

need(!(cliff.g>CLIFF),'the ground drops '+fx(cliff.g)+'% between two road samples at '
 +(cliff.from?fx(cliff.from[0],0)+','+fx(cliff.from[1],0)+' ('+fx(cliff.za)+' m) and '
   +fx(cliff.to[0],0)+','+fx(cliff.to[1],0)+' ('+fx(cliff.zb)+' m), '+fx(cliff.gap)+' m apart, '
  :fx(cliff.x,0)+','+fx(cliff.y,0)+' ')
 +'('+cliff.z+', seed '+cliff.seed+'), past the '+CLIFF+'% this check allows. '
 +'An 80 m gradient fit averages a cliff away; this is the number that sees one. A road is a road all the way '
 +'across - if the land there wants to be a cliff, the road has to be benched into it or routed round it.')

// 3. CURVATURE, both ends.
need(straightShare<=.85,(100*straightShare).toFixed(1)+'% of the road network is dead straight (radius over '
 +'2 km). A city laid entirely on a ruler reveals everything from the first junction; alignment.js exists to '
 +'bend it and something has stopped it reaching the streets.')
need(!(tightest<35),'the tightest bend on an ordinary street has a radius of '+fx(tightest,0)+' m. A 4.49 m car '
 +'at any speed cannot take that, and it will read as a kink rather than a curve.')

// 4. NEIGHBOURHOOD RELIEF.
for(const c of MUST){
 const e=perClass.get(c);if(!e||e.blocks<3)continue
 const lo=Math.min(...e.relief),med=pct(e.relief,.5)
 need(lo>=1.5,'a 144 m block of '+c+' has only '+fx(lo,1)+' m of relief across it'
  +(e.reliefWorst?' ('+e.reliefWorst.x.toFixed(0)+','+e.reliefWorst.y.toFixed(0)+', '+e.reliefWorst.z
   +', seed '+e.reliefWorst.seed+')':'')+'. A whole neighbourhood at one elevation is exactly what '
  +'GEOGRAPHY.md forbids: flat is allowed when it is a local decision, never across a district.')
 need(med>=4,'the median 144 m block of '+c+' has '+fx(med,1)+' m of relief, under the 4 m floor of '
  +'GEOGRAPHY.md\'s Intermediate band (4-18 m over 80-300 m). The scale a driver actually notices is missing.')
}

// 5. PROPERTIES.
for(const c of MUST){
 const e=perClass.get(c);if(!e||e.prop.length<20)continue
 const med=pct(e.prop,.5),same=e.prop.filter(d=>d<.01).length/e.prop.length
 need(med>=.15,'in '+c+', the median building stands within '+fx(med)+' m of its nearest neighbour\'s ground '
  +'height. Properties are meant to occupy believable individual elevations, not one shared platform.')
 need(same<=.4,'in '+c+', '+(100*same).toFixed(0)+'% of neighbouring buildings stand at the SAME height to the '
  +'centimetre. That is a platform with houses on it.')
}

// 6. ROADSIDE AGAINST ROAD - GEOGRAPHY.md's "elevation is not roughness", from both sides.
//
// WHAT A MUTATION SHOWED ABOUT THIS NUMBER, so nobody over-reads it. Zeroing shape()'s off-road detail
// AND both coastRoll terms - i.e. switching the off-road detail off completely - moved the verge's
// 30 m high pass from 0.716 to 0.701 m rms and left this check GREEN. The ratio is therefore dominated
// not by the fine detail but by the fact that a road is a benched, crowned ribbon while the verge
// follows the land: it detects a verge that has been PAVED, which is the failure that matters for
// "buildings are constructed upon the landscape", and it does NOT detect a detail term that has been
// turned off. The 12-40 m band printed above is the number that would, and it is reported rather than
// asserted because nothing in GEOGRAPHY.md says how much detail a field ought to have.
const rr=rms(roadHP),rs=rms(sideHP)
need(rs/rr>=1.4,'the ground '+VERGE+' m off the road is only '+fx(rs/rr)+'x as uneven as the tarmac ('
 +fx(rs,3)+' m rms against '+fx(rr,3)+'). The verge is an extension of the carriageway: a field, a lawn and '
 +'a bank are meant to be rougher than a paved surface, which is what makes a road read as built ON something.')
need(rr<=.45,'the road surface itself carries '+fx(rr,3)+' m rms of texture under 30 m of wavelength. '
 +'GEOGRAPHY.md: a highway can climb a mountain and still be glass-smooth - geographical depth must never be '
 +'bought with surface roughness. (notflat.mjs measures what that does to the car; this measures the road.)')

// 7. SEAMS.
need(seamNode.d<=1e-6,'two neighbouring chunks disagree by '+seamNode.d.toExponential(3)+' m about the height of '
 +'a sample they SHARE ('+seamNode.at+'). The height field is a pure function of the seed precisely so that two '
 +'chunks never have to talk to produce the same edge; a disagreement here is a visible seam in the mesh and a '
 +'step the car drives over, and it means something in the chain reads a per-chunk value it should not.')
const allow=Math.max(.004,5*seamInside.d)
need(seamEdge.d<=.02,'the ground steps '+(seamEdge.d*1000).toFixed(1)+' mm across a chunk boundary at '+seamEdge.at
 +'. That is a kerb laid along the chunk grid: game.js launches a car when the ground\'s rate of climb drops by '
 +'more than 1 m/s in a frame, and AUDIT.md puts the threshold at a centimetre and a half.')
need(seamEdge.d<=allow,'the step across a chunk boundary ('+(seamEdge.d*1000).toFixed(2)+' mm at '+seamEdge.at+') is '
 +fx(seamEdge.d/Math.max(seamInside.d,1e-12),1)+'x the worst step inside a chunk ('+(seamInside.d*1000).toFixed(2)
 +' mm) measured over the same sweep. The boundary is special when it should be invisible.')

// 8. THE EXEMPTIONS HAVE NOT EATEN THE WORLD.
for(const e of FLAT_BY_DESIGN){
 const used=(meter.get(e.id)||0)/Math.max(1,walked)
 need(used<=e.cap,'the exemption "'+e.id+'" now covers '+(100*used).toFixed(1)+'% of the street network, past its '
  +(100*e.cap)+'% cap. It was written to excuse something local ('+e.why+') and it has become general. Either the '
  +'world has grown a lot of it or the exemption is wrong; do not simply raise the cap.')
}

if(fail.length)assert.fail(fail.length+' geography problem(s), first: '+fail[0].split(/(?<=\.)\s/)[0]
 +'\n\n  - '+fail.join('\n\n  - ')
 +'\n\nGEOGRAPHY.md is the standard these numbers are taken from. The scorecard above is the measurement; '
 +'this list is only the part of it that is outside the standard.')
console.log('Geography: '+(roadMetres/1000).toFixed(1)+' km of road across '+MUST.length+' district classes and '
 +seen.size+' named districts - longest level run '+levelWorst.len.toFixed(0)+' m (limit '+LEVEL_MAX+'), median '
 +'gradient '+fx(pct(gradeAll,.5))+'%, '+(100*straightShare).toFixed(0)+'% straight, verge '+fx(rs/rr)+'x rougher '
 +'than the tarmac, '+blocksJudged+' neighbourhoods all above '+'1.5 m of relief, '+propPairs+' property pairs, '
 +'and '+seamPts+' chunk-edge points with no seam over '+(seamEdge.d*1000).toFixed(1)+' mm.')
