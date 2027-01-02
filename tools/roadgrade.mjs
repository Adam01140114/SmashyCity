#!/usr/bin/env node
// CAN YOU DRIVE UP IT? The longitudinal gradient of every road the game says you can drive on.
//
// Robert, with a photograph of a street at the southern edge of Cathedral Woods:
//   "how can a road just turn into a hill?"
//
// He was looking at seed 413 around (-192, 868). `World.surface()` calls that point 'road'. The
// ground there climbs 10.61 m across the 6.6 m width of the carriageway - 13.38 m at y=864 to 23.99
// at y=870 - and goes on climbing to 117.88 m by y=892. Between two samples 2 m apart it rises
// **318%**. The carriageway and the hillside look continuous in his photograph because over those
// last six metres the hillside IS the carriageway.
//
// It was not one spot. The same wall runs the whole 576 m frontage of the north coast region, on
// every chunk column from x=-288 to x=+288, because what stands there is not a hillside at all: it
// is the region's own relief being handed back to the ordinary world over a FIXED 28 m
// (`scenic.js relief`, `blend`), and off the region's centre line that relief reaches 104 m.
// GEOGRAPHY.md has a section called "A handover is as long as the height it hands back" listing six
// earlier sites of the same fault. This was the seventh, and the largest.
//
// ============================== WHY NOTHING HERE COULD SEE IT ==============================
//
// `tools/geography.mjs` is the check that measures along-road gradient, and on the broken tree its
// worst step between two road samples was 40.33% at 294,576 - two percent over its own limit, and
// nowhere near 318%. Three reasons, each of which this file is built not to repeat:
//
//  1. ITS DENSE WALK IS 12 CHUNKS ROUND THE ORIGIN (`CORE`). The fault is at chunk j=18. A sweep
//     that stops at j=12 cannot find a fault at j=18 however carefully it measures, and it goes
//     green looking like a pass. The same trap cost `tools/abutment.mjs` its first version, which
//     swept 26 chunks and missed a canyon 64 chunks out.
//  2. IT WALKS THE CITY'S LOGICAL LATTICE (`project`). The north coast region's roads are not on
//     that lattice - its perimeter ring is `edge(x,y)<6.6` in `scenic.js surface()` and its main
//     road is `scenic.js line()`. Walking the city's streets never steps on either.
//  3. IT DISCARDS SHORT RUNS. `profile()` returns early on any run under `SMOOTH+60` = 140 m.
//
// So this file does not try to know where the roads are. It walks the world on the 4 m lattice the
// GROUND MESH ITSELF IS BUILT ON, in both axes, and asks the game's own `World.surface()` at every
// sample. A road 6.6 m wide cannot hide between lines 4 m apart, whichever generator put it there
// and whatever lattice it is on.
//
// ============================== WHAT MAKES A GRADIENT LONGITUDINAL ==============================
//
// A road has a length and a width, and they are held to completely different numbers: GEOGRAPHY.md
// allows 12-20% along a street and 1-2.5% across it. `tools/crossfall.mjs` owns the width. This file
// owns the length, so it must not report one as the other - and walking a lattice line across a
// north-south street would do exactly that, handing back its camber as if it were a hill.
//
// The separation is made by the RUN, not by guessing a direction: walking one axis, a maximal
// unbroken stretch of 'road' is collected, and a stretch shorter than the widest carriageway in the
// world cannot be a road's length - it is a road's width, crossed. `alignment.js REACH` (20.2 m) is
// that width: it is the furthest the earthworks may reach from a centre line, and every built
// surface in the game - the 6.6 m carriageway, the 11.2 m platform, scenic.js's 13.2 m route - fits
// inside it. Runs at or past it are driven; runs under it are crossings and are counted and dropped.
//
// On the fault that is not a technicality. At x=-192 the north-south street is 'road' for hundreds
// of metres and ends at y=870.6, so the 318% step at y=868->870 sits inside a long run and is
// measured. The east-west border strip is 'road' right across the frontage, so its own worst
// longitudinal gradient - 73% at x=-34 - is measured too. Both are real; both are a road's length.
//
// ============================== A DECK IS NOT A ROAD LYING ON THE GROUND ==============================
//
// Where a street crosses a canyon it goes over on a deck and the ground beneath is the gorge floor
// twenty metres down; reading the ground there invents a cliff. This file does not invent a second
// rule for that. It asks the two that already exist:
//
//  - `World.surface()` returns 'bridge', not 'road', wherever `spanOver()` finds a deck genuinely
//    above the ground (world.js, through `layers.js` OPEN/spanAt and its own ATGRADE). A 'bridge'
//    sample is not a road sample: it breaks the run and is metered.
//  - For a sample that IS road but sits at a deck's at-grade end, the height is taken by the rule
//    `tools/geography.mjs drive()` settled on after two wrong answers - the candidate surface
//    NEAREST THE PREVIOUS SAMPLE along the same run wins, because which surface you are on is not a
//    property of the point, it is a property of where you came from. Taking any covering deck made a
//    rail structure three storeys down into the street (1547%); taking the lowest deck at or above
//    the ground made a flyover overhead into the street (657%).
//
// Both need the chunks to exist, so the sweep streams each chunk once as it enters it. An unstreamed
// world has no spans in it and every deck reads as a cliff.
//
// ============================== WHAT STOPS THIS BEING GREEN ABOUT NOTHING ==============================
//
//  - THE COVERAGE IS ASSERTED, NOT CLAIMED IN A COMMENT. Every chunk the hand-authored regions
//    declare as theirs - `scenic.js north()`, which is the whole north corridor out to j=113, the
//    mesa and the frontier included - is checked to lie inside a swept box. Extend a region past the
//    sweep and this check fails saying so, instead of quietly measuring less of the world.
//  - EVERY STEP IS STATED AND NONE OF THEM SKIPS: lines every 4 m, samples every 2 m, every box
//    walked in full, no cap or quota deciding it has seen enough.
//  - NOTHING IS GREPPED. Every number comes from calling World.surface(), ground() and the region
//    modules' own predicates, so a rename either keeps working or throws.
//  - EVERY NUMBER IS PRINTED BEFORE IT IS JUDGED, pass or fail.
//  - THE EXEMPTIONS ARE METERED, in metres, so an exemption that starts swallowing the network says
//    so out loud rather than growing into excusing the world.
import assert from 'node:assert/strict'
import {budget} from './deadline.mjs'
const clock=await budget('roadgrade',900,'the road-gradient sweep')
import {ground,TERRAIN} from '../city/terrain.js'
import {B,World,zone,generate as genChunk} from '../city/world.js'
import {REACH} from '../city/alignment.js'
import {roadworthy,scarp} from '../city/terrain.js'
import {RAMP_CHEEK} from '../city/physics.js'
import {deckAt} from '../city/roads.js'
import * as northCoast from '../city/scenic.js'
import {aptPave} from '../city/airport.js'

// ---------------------------------------------------------------------------------------------
// THE NUMBERS, AND WHERE EACH COMES FROM

// The seeds. 413 is the world Robert photographs and the one every coordinate in this repo's docs
// refers to; 7 and 4242 are the other two the terrain checks use, so a fault that needs a particular
// street layout still has two more chances.
const SEEDS=[413,7,4242]

// Metres between samples along a line. A car at 30 m/s covers 2 m in 67 ms - four frames - so this
// is the resolution at which a gradient is something a driver meets rather than a statistic.
const STEP=2

// Metres between lines. The ground mesh is built on TERRAIN.cells samples to a 48 m chunk, and this
// is that spacing, read from the module that owns it rather than typed. Walking the lattice the
// ground is DRAWN on means no road can lie between two lines: the narrowest carriageway in the game
// is 6.6 m (TERRAIN.roadEdge) and no generator may paint one narrower without this check crossing it.
const LINE=B/TERRAIN.cells

// The shortest run along one axis that is a road's LENGTH rather than its width. See the long note
// above. Read from alignment.js, which owns how far anything built may reach from a centre line.
const DRIVEN=REACH

// THE CEILING, and why it is 40 and not GEOGRAPHY.md's 20.
//
// GEOGRAPHY.md's steepest named category is "exceptional steep street, 12-20%". That is a budget for
// how a street SHOULD be graded, and `tools/geography.mjs` already holds the distribution of
// along-road gradient to it, per district class, with a floor as well as a ceiling. This file is not
// a second opinion on that budget. It asks the sharper question underneath it: is this a road at
// all, or is it paint on a cliff face?
//
// So the ceiling is set where a carriageway stops being one. 40% between samples 2 m apart is twice
// GEOGRAPHY.md's exceptional ceiling, which leaves room for everything legitimately on top of the
// geographic grade at this resolution - the 4 m facets' own slope (the mesh is read as triangles, so
// a 2 m step can carry a whole facet's pitch), ROAD's crown, its wheel ruts and its heave. It is the
// same number `tools/geography.mjs` calls CLIFF for the same judgment, deliberately: two checks
// asking "is this a cliff" must not answer with two different numbers. What this file adds is not a
// stricter limit, it is a sweep that can actually reach the cliffs.
const CLIFF=40

// WHAT THE WORLD ITSELF NOW REFUSES TO BUILD A ROAD ON, and the one number behind it. `terrain.js
// roadworthy()` is the test a generator asks before it lays a carriageway, and its ceiling is
// `physics.js RAMP_CHEEK` - the slope of the steep END of a stunt ramp, so the steepest surface the
// game ever deliberately asks a car to drive up. The two files declare it separately (physics.js
// imports terrain.js, so a shared import would be a cycle), which means they can drift, so this check
// holds them together. Nothing else would notice.
assert(TERRAIN.scarp===RAMP_CHEEK,'terrain.js TERRAIN.scarp is '+TERRAIN.scarp+' and physics.js '
 +'RAMP_CHEEK is '+RAMP_CHEEK+'. They are the same number for a reason - the steepest thing the game '
 +'asks a car to climb is the steepest thing a road may be laid on - and one of them has moved '
 +'without the other.')

// THE BAR, AND WHY IT IS A CEILING RATHER THAN A ZERO.
//
// A zero here would be a lie about what this repository can currently do, and a check nobody can ever
// run green is a check people learn to switch off. Two different faults put road samples over CLIFF,
// and only one of them is fixed:
//
//  1. A REGION'S PERIMETER RING, laid on raw hillside. The three hand-authored regions of the north
//     corridor each draw a 6.6 m road round their own edge, and terrain.js never surveyed any of it -
//     the only `d` it measures in those bands is the distance to the region's main line. Where a
//     region's relief is handed back to the ordinary world at its boundary, that ring was painted
//     straight up the scarp. THIS IS FIXED: scenic.js, mesa.js and frontier.js now ask roadworthy()
//     before they call a point road and before they lay the paint over it.
//  2. ORDINARY STREETS CROSSING GROUND THEY CANNOT CLIMB. GEOGRAPHY.md's "What is still open" names
//     this one and the arithmetic behind it: the earthworks' design surface is a BAND PASS of the
//     land, so on a slope broader than its kernel the design and the land are the same surface and
//     there is nothing for the corridor to correct - and the corridor saturates at 3.6 m anyway. Its
//     own conclusion is that no local operator fixes it: "the fix is to route streets around ground
//     they cannot climb - grid warping or switchbacks in alignment.js - and that is a piece of work
//     of its own". It is not this one.
//
// So the bar is the count AFTER (1) was fixed, measured, with (2) still standing and every district
// of it printed above. It fails on the build (1) came from - 1,508 against 1,318 - and it fails on
// anything that makes the world worse. When somebody does (2), this number comes DOWN and the comment
// comes with it. It is a measurement to be RE-TAKEN, never loosened: a change elsewhere in the terrain
// that moves it is a change that wants looking at, which is the whole point of a bar.
// ...AND IT IS A SHARE, NOT A COUNT, because a count is a road width written down as its answer.
//
// 1,318 was the number of over-ceiling samples on the tree this bar was taken from, and the sweep walks
// every road the world has - so the count is proportional to HOW MUCH ROAD THERE IS. Robert then asked
// for wider lanes and city/roadwidth.js went from a 6.6 m half width to 9.9: the carriageway is half as
// wide again, the sweep's lattice lines that lie on it went up with it, and the gradients measured went
// from 725,211 to 1,173,897 - 1.62x. A count bar cannot survive that, and it did not: the same tree
// measures exactly 1,318 at the old width and 2,721 at the new one, which is the bar failing about a road
// width and not about a world. (That was checked by setting ROAD_EDGE back to 6.6 on this very tree and
// running this sweep: 1,318 of 725,211, to the sample.)
//
// What the bar has to be TRUE OF is the SHARE of the world's road that is a cliff with paint on it, and
// that is what it says now. 0.18174% is the share the 1,318 was: 1318 / 725,211, re-derived rather than
// retyped, so the two can never disagree about what the old measurement was.
//
// AND THE SHARE IS NOT WIDTH-INVARIANT EITHER, WHICH IS THE PART WORTH KNOWING. The widening did not add
// road evenly: it added a third of the carriageway on each SIDE, and the outer third is where the world's
// benches stop. Measured over 17 x 17 chunks on three seeds, over-ceiling samples by how far the sample
// lies from the road's centre line:
//
//   0 - 3.3 m    21 of 67,099   0.0313%
//   3.3 - 6.6 m  20 of 81,826   0.0244%
//   6.6 - 9.9 m  56 of 58,813   0.0952%      <- the band the widening added
//
// So the share goes up with the width too, by about the amount that band is worse. 0.1817% at 6.6,
// 0.2323% at 9.9, on the same tree. THE BAR IS THEREFORE RE-TAKEN AT THE NEW WIDTH AND IT WENT UP, which
// its own paragraph above says it must not do quietly - so: it went up, from 0.1817% to 0.2323%, and the
// reason is the carriageway Robert asked for and not a regression. The like-for-like is the test: with
// city/roadwidth.js set back to 6.6 this tree measures 1,333 of 725,205 - 0.1838% - against the 1,318 of
// 725,211 the bar was taken as. Fifteen samples in 1,318, which is the gorge being re-sized off the
// carriageway (city/canyon.js) and the oasis being given its real water (city/world.js SHORE `has`);
// everything else in this family that moved, moved down.
//
// Re-take it DOWNWARDS after the next one. The next one is written up in PROGRESS-LOOP.md: the benches
// that stop short of the carriageway, which is what the third row of that table is.
// Held as the MEASUREMENT - how many of how many - rather than as a decimal, and compared as a ratio of
// integers. The sweep's total moves by a few dozen gradients between runs as the far boxes stream, and a
// share rounded to four places then lands a sample either side of its own measurement.
// AND IT WAS RE-TAKEN DOWNWARDS ON 2026-12-31, which is what the paragraph above asked for: "the next
// one is written up in PROGRESS-LOOP.md: the benches that stop short of the carriageway, which is what
// the third row of that table is". That was done - the shore mask's own distance field, the still
// waters' inset and the tunnel's cutting all come off the road or off the water now - and the same
// sweep over the same three seeds measures 2,389 of 1,174,735, which is 0.2034% against the 0.2323%
// this bar stood at. Taken from the tree being committed, not nudged: the work was finished and then
// the sweep was run once.
// =============================================================================================
// A SURFACE THE WORLD CALLS ROAD THAT IS NOT A STREET - and the meter on saying so.
//
// Robert: "an airfield surface is not a street, and the answer is NOT to cut the runway into drivable
// stretches. Pavement should be judged as pavement... Those pavements stop being counted in the
// population that measures whether ORDINARY ROAD is drivable, because they are not ordinary road and
// the street budget was never written for them."
//
// He is right about this sweep in particular. Everything above is written for a CARRIAGEWAY: the
// lattice it walks is the 48 m street grid, DRIVEN comes out of city/alignment.js REACH, the cliff
// bar is a share of that network, and the whole argument for the bar is about benches, corridors and
// streets "crossing ground they cannot climb". A runway is not routed through a landscape, it is
// built on one - it has no alignment, no junctions and no verge, and city/airport.js moves up to 14 m
// of earth to put it where it is.
//
// WHAT IT TAKES OUT, MEASURED. Before the airfield fix that went in beside this, 25,259 of the
// 2,204,015 road samples this sweep walked were airfield movement surface - 1.15% of its road and
// 0.352% of every metre it walked. 78 of the 86 Airport rejections were on that pavement, 68 of them
// on the runway; NONE were on the perimeter streets, which stay in and are measured here. With the
// strip's ends now worked out from the street beside it (city/airport.js APT_CLEAR) the pavement is
// shorter, and this sweep withdraws 34.43 km - 0.240% of every metre it walks.
//
// AND IT IS NOT A HOLE, WHICH IS THE HALF THAT MATTERS. tools/runway.mjs now owns this pavement and
// holds it to MORE than the street ever was: zero samples refused by roadworthy() - an absolute zero,
// not a share - no step over 20% along any strip, and the whole length of every runway driven with
// city/physics.js. The entry below names that file, and tools/runway.mjs asserts that `aptPave` still
// matches the lines city/airport.js lays, so the exclusion and its new owner cannot come apart.
//
// THE CAP, AND WHAT IT MEASURES. AUDIT.md, "An allowlist needs a meter on it": an exemption written
// for something local becomes general one commit at a time, and only a number stops it. So this
// carries a cap on the SHARE OF EVERY METRE WALKED, the same quantity tools/geography.mjs caps
// FLAT_BY_DESIGN on, and the run fails if it is passed.
//
// 1% against a measured 0.240%, so it is passed if the airfield pavement in this sweep a little more
// than quadruples. Where that figure comes from rather than a round number: an airfield is a whole
// 3 x 3 chunk area and every dry lake that can hold one is one, so the honest question is not "could
// this creep" but "could airfields become a big part of the world". Four times today's pavement needs
// four times the airfields or four times the pavement on each field, and either is a change to the
// world somebody should have to come back to this file and argue for - which is the entire point of
// putting a number on it. It is deliberately NOT set to "whatever the world does today": a cap with no
// daylight fails on somebody else's tuning and gets deleted, and a cap raised to fit is not a cap.
// The other half of the meter is below and matters as much: if the entry ever matches NOTHING, that is
// red too. An exclusion nobody can see firing is an exclusion nobody can see growing.
const PAVEMENT_NOT_STREET=[
 {id:'a runway is pavement, not a street',
  why:'The runway, taxiway and apron of an airfield (city/airport.js). They are built rather than '
     +'routed - graded to an aircraft\'s gradients on up to 14 m of moved earth - so the street budget '
     +'this file holds, which is about alignment and benches, was never written for them. The airfield\'s '
     +'ACCESS ROAD is not in this: city/airport.js marks that line `road:true` because it joins the '
     +'public street at the street\'s own height, and all four perimeter streets are measured here too. '
     +'So is every metre of grass around the field.',
  heldBy:'tools/runway.mjs - zero samples refused by roadworthy(), no step over 20% along any strip, '
     +'and every runway driven end to end with city/physics.js.',
  at:(seed,x,y)=>aptPave(seed,x,y), cap:.01},
]
// BOTH HALVES OF THE METER ARE MUTATION TESTED, because a cap nobody has watched fail is a comment.
// Cap dropped to 0.01%: red, "now covers 8.320% of every metre this sweep walks, past its 0.01% cap"
// (on a five-chunk box round one airfield, where the share is naturally high). Predicate replaced by
// `()=>false`: red, "matched no sample at all". Both name the entry and what to suspect.
// ...AND RE-TAKEN DOWNWARDS AGAIN ON 2027-01-01, by the airfield work. Two things moved it and the
// order matters, because only one of them is an improvement to the world:
//
//   before                       1,933 of 1,173,991   0.1647%
//   the airfield fix alone       1,749 of 1,171,751   0.1493%     <- 184 samples really gone
//   ...and the withdrawal        1,749 of 1,163,449   0.1503%     <- 8,302 gradients out of the total
//
// The fix is city/airport.js APT_CLEAR: the runway's thresholds were laid out against a 6.6 m road
// half width and the road became 9.9 m, so the formation had nowhere to land and was dragged down to
// the lakebed over the strip's last 16 m. Airport went from 223 over-ceiling samples to 37. The
// withdrawal is PAVEMENT_NOT_STREET above, and it takes nothing else with it: the 37 are IDENTICAL
// in the middle row and the bottom one, so not one of them is on pavement. The bar is taken from the
// bottom row, which is the tree being committed.
const ALLOWED_WAS=[1318,725211]                       // the measurement the bar was first taken at
const ALLOWED_AT=[1749,1163449]                       // ...and the one it stands at now

// WHERE THE SWEEP GOES, and why each box is in it. Chunk indices, inclusive.
//
// A box is here because something in the world is there, named. The total is printed, and the
// coverage assertion below checks the boxes really do contain the regions that declare themselves.
const BOXES=[
 {name:'the city and its seams',i:[-14,14],j:[-14,14],
  why:'downtown, the grid, the Heights, the freight yards, the airport, the expressway decks and '
     +'every district seam the city itself has. This is the area geography.mjs walks densely too.'},
 {name:"the pass and the north coast's southern frontage",i:[-8,8],j:[14,30],
  why:'y=864 is the chunk row where the pass hands over to the north coast and the north coast hands '
     +'over to the outer grid. THE REPORTED FAULT IS AT j=18, which is why this box exists: a sweep '
     +'that stops at the city finds nothing here and looks like a pass.'},
 {name:'the north coast and the mesa',i:[-8,8],j:[30,68],
  why:'Heron Summit, Cypress Cliffs, Port Luma, Windward Downs and the mesa gate at y=2016, which '
     +'GEOGRAPHY.md records as still blending over a fixed 90/75/125 m.'},
 {name:'the frontier',i:[-8,8],j:[66,116],
  why:'the frontier road and its two ends, the third fixed-length handover in terrain.js.'},
 {name:'the valley and the divide',i:[8,56],j:[-8,8],
  why:'Snowcap Divide and the valley, the two districts with the most relief in the world, and the '
     +'saddle they share at x=864.'},
 {name:'the coast and the sound',i:[-14,14],j:[-30,-14],
  why:'the coast town, the breakwater and the Sound crossing - the waterfront roads, where a bench '
     +'across a shore bank is the fault that has shipped before.'},
]

// ---------------------------------------------------------------------------------------------
// COVERAGE, ASSERTED
//
// `scenic.js north()` is the north corridor's own statement of which chunks belong to it - the coast,
// the mesa and the frontier, out to j=113. If a chunk it claims is not in a box, this sweep is not
// measuring the region the reported fault is in, and saying so here is the difference between a
// check and a decoration.
const inBoxes=(i,j)=>BOXES.some(b=>i>=b.i[0]&&i<=b.i[1]&&j>=b.j[0]&&j<=b.j[1])
{
 const missed=[]
 for(let i=-20;i<=20;i++)for(let j=-40;j<=130;j++)if(northCoast.north(i,j)&&!inBoxes(i,j))missed.push(i+','+j)
 assert(!missed.length,'the hand-authored north corridor (scenic.js north) claims '+missed.length
  +' chunk(s) this sweep never walks, first '+missed[0]+'. A sweep that does not cover the region a '
  +'fault lives in is green about nothing - widen BOXES rather than deleting this assertion.')
}

// ---------------------------------------------------------------------------------------------
// THE DRIVABLE HEIGHT, following the road you are on. This is `tools/geography.mjs drive()`, the
// same rule, because the brief for this work was explicit that a second rule for deck-exempt road is
// not wanted. A deck is an item on a chunk, so the chunks are walked once and their spans kept.
const decks=new Map()
function spansIn(w,seed,ci,cj){
 const key=seed+':'+ci+','+cj;let v=decks.get(key)
 if(v===undefined){
  let b=null;try{b=w.chunk?w.chunk(ci,cj):null}catch{}
  if(!b){try{b=genChunk(seed,ci,cj)}catch{b=null}}
  v=b&&b.items?b.items.filter(o=>o.type==='span'&&o.a0!==undefined):[]
  if(decks.size>40000)decks.clear()
  decks.set(key,v)
 }
 return v
}
let decked=0
function drive(w,seed,x,y,prev){
 const ci=Math.floor(x/B),cj=Math.floor(y/B),g=ground(seed,x,y)
 if(prev===undefined||prev===null)return g
 let best=g,gap=Math.abs(g-prev)
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)
  for(const o of spansIn(w,seed,ci+di,cj+dj)){
   if(Math.abs(x-o.x)>o.w/2||Math.abs(y-o.y)>o.l/2)continue
   const z=deckAt(o,x,y),q=Math.abs(z-prev)
   if(q<gap){gap=q;best=z;decked++}
  }
 return best
}

// stream() walks a chunk map on every call and nothing it does can change while the walk stays
// inside one chunk, so it is asked ONCE for each chunk, from the chunk's middle, before its lines are
// walked. stream(x,y,1) keeps the 3 x 3 neighbourhood loaded, which is both what spansIn looks at and
// what covers the far-edge sample of every line - that sample lies in the next chunk along, and it is
// there deliberately, so the gradient pair across a chunk boundary is measured rather than skipped.
//
// Asking it per SAMPLE instead, with the obvious "only when the chunk index changes" memo, is what
// the first version did, and the memo does not help: every line crosses into the neighbour at its far
// edge and the next line crosses straight back. That is 26 streams a chunk rather than one, and on
// the full sweep it was the difference between eleven seconds a seed and five and a half minutes.
const enter=(w,ci,cj)=>w.stream(ci*B+B/2,cj*B+B/2,1)

// ---------------------------------------------------------------------------------------------
const pct=(a,q)=>{if(!a.length)return NaN;const s=Float64Array.from(a).sort();return s[Math.min(s.length-1,Math.max(0,Math.round(q*(s.length-1))))]}
const fx=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'--'

const grades=[]                       // every longitudinal gradient, as a percentage
const worst=[]                        // the ones over CLIFF, with where and what
const meter=new Map()                 // metres of each kind of sample
const add=(k,m)=>meter.set(k,(meter.get(k)||0)+m)
const zonesWithRoad=new Map()         // zone name -> metres of driven road in it
let drivenM=0,crossM=0,runsDriven=0,runsCrossed=0,samples=0
// HOW MUCH ROAD IS LAID ON GROUND THE WORLD'S OWN TEST REJECTS. Reported, not asserted: it is the
// direct measure of the gap between "surface() says road" and "terrain.js roadworthy() says a road
// could be here", which is the gap Robert photographed. The three regions this work fixed now ask the
// question themselves, so what is left in this number is every generator that does not yet.
let roadSamples=0,unworthy=0,worstScarp={g:0,at:null,zone:null,seed:null}
const unworthyBy=new Map(),roadBy=new Map()

// One maximal run of 'road' along one axis, already collected. Measure it only if it is a road's
// length; otherwise count it as the crossing it is.
function measure(seed,run){
 const n=run.t.length
 const len=n?run.t[n-1]-run.t[0]:0
 if(!(len>=DRIVEN)){crossM+=len;runsCrossed++;add('a crossing, not a drive: a run shorter than REACH',len);return}
 drivenM+=len;runsDriven++
 for(let k=1;k<n;k++){
  const ds=run.t[k]-run.t[k-1],dz=run.z[k]-run.z[k-1]
  const g=Math.abs(dz)/ds*100
  grades.push(g)
  const z=run.zone[k]
  zonesWithRoad.set(z,(zonesWithRoad.get(z)||0)+ds)
  if(g>CLIFF)worst.push({g,seed,
   from:[run.x[k-1],run.y[k-1],run.z[k-1]],to:[run.x[k],run.y[k],run.z[k]],zone:z,axis:run.axis})
 }
}

// Walk one lattice line. `axis` is the direction travelled.
//
// THE WALK IS CHUNK-MAJOR, AND THAT IS A MEASUREMENT, NOT A STYLE. The first version walked whole
// lines across a box, which crosses a chunk edge every 48 m and so re-entered - and re-streamed -
// every chunk once per line. Measured: about 290,000 stream() calls a seed at roughly a millisecond
// each, five and a half minutes a seed, heading straight for this file's own deadline with nothing
// asserted. Walking a chunk at a time streams each chunk exactly ONCE (3,986 a seed), and each line
// is walked from the chunk's own edge to the far edge INCLUSIVE, so the sample pair that straddles
// the boundary is still measured - by one chunk or the other, never by neither. The only thing lost
// is that a run ends at a chunk edge, and 48 m is more than twice DRIVEN, so a road's length is
// still a road's length.
function walkLine(w,seed,axis,line,from,to){
 let cur=null
 for(let t=from;t<=to;t+=STEP){
  const x=axis==='x'?t:line, y=axis==='x'?line:t
  const sf=w.surface(x,y)
  samples++
  add('*walked*',STEP)
  if(sf!=='road'){
   // 'bridge' is world.js's own answer for a deck genuinely above the ground: a structure, not a
   // road lying on the land, and measured by tools/abutment.mjs instead. Everything else that is
   // not road simply ends the run.
   if(sf==='bridge')add('a deck is a structure, not terrain',STEP)
   else add('not a road at all (grass, water, sand, gravel, stone, mud...)',STEP)
   if(cur)measure(seed,cur)
   cur=null;continue
  }
  // ...and the same for a surface the world calls road that is not a STREET. One entry today, metered
  // and capped: see PAVEMENT_NOT_STREET above. It ends the run exactly as 'bridge' does, so the
  // samples leave both this sweep's populations - the gradient distribution and the roadworthy count -
  // rather than only the one somebody remembered.
  {let excused=null
   for(const e of PAVEMENT_NOT_STREET)if(e.at(seed,x,y)){excused=e;break}
   if(excused){
    add(excused.id,STEP)
    if(cur)measure(seed,cur)
    cur=null;continue
   }}
  roadSamples++
  const sc=scarp(seed,x,y)
  const zhere=zone(seed,Math.floor(x/B),Math.floor(y/B))
  roadBy.set(zhere,(roadBy.get(zhere)||0)+1)
  if(!roadworthy(seed,x,y)){
   unworthy++
   unworthyBy.set(zhere,(unworthyBy.get(zhere)||0)+1)
   if(sc>worstScarp.g)worstScarp={g:sc,at:[x,y],zone:zhere,seed}
  }
  if(!cur)cur={x:[],y:[],z:[],t:[],zone:[],axis}
  const prev=cur.z.length?cur.z[cur.z.length-1]:null
  cur.x.push(x);cur.y.push(y);cur.t.push(t)
  cur.z.push(drive(w,seed,x,y,prev))
  cur.zone.push(zone(seed,Math.floor(x/B),Math.floor(y/B)))
 }
 if(cur)measure(seed,cur)
}

// ---------------------------------------------------------------------------------------------
let chunksSwept=0
for(const seed of SEEDS){
 const w=new World(seed)
 for(const box of BOXES){
  for(let ci=box.i[0];ci<=box.i[1];ci++){
   clock.at('seed '+seed+', '+box.name+', chunk column '+ci)
   for(let cj=box.j[0];cj<=box.j[1];cj++){
    chunksSwept++
    enter(w,ci,cj)
    const x0=ci*B,y0=cj*B
    // every lattice line of this chunk, both ways, each walked to the far edge inclusive
    for(let a=0;a<TERRAIN.cells;a++){
     walkLine(w,seed,'y',x0+a*LINE,y0,y0+B)                 // north-south
     walkLine(w,seed,'x',y0+a*LINE,x0,x0+B)                 // east-west
    }
   }
  }
 }
}

// ---------------------------------------------------------------------------------------------
// THE REPORT. Printed before anything is judged.
console.log('ROAD GRADIENT, ALONG THE ROAD - seeds '+SEEDS.join(', '))
console.log('  swept '+chunksSwept.toLocaleString()+' chunk-visits in '+BOXES.length+' boxes, '
 +'lines every '+LINE+' m, samples every '+STEP+' m')
for(const b of BOXES)console.log('    i '+b.i.join('..')+'  j '+b.j.join('..')+'   '+b.name)
console.log('  '+samples.toLocaleString()+' samples; road driven '+(drivenM/1000).toFixed(1)+' km in '
 +runsDriven.toLocaleString()+' runs; '+runsCrossed.toLocaleString()+' crossings dropped ('
 +(crossM/1000).toFixed(1)+' km of road width, measured by tools/crossfall.mjs instead)')
console.log('  '+decked.toLocaleString()+' sample heights taken off a deck rather than the ground')
console.log('  longitudinal gradient: med '+fx(pct(grades,.5))+'%  p90 '+fx(pct(grades,.9))
 +'%  p99 '+fx(pct(grades,.99))+'%  p99.9 '+fx(pct(grades,.999))+'%  max '+fx(pct(grades,1))+'%'
 +'   (ceiling '+CLIFF+'%)')
console.log('  districts with driven road in them: '+zonesWithRoad.size)
console.log('  road samples on ground terrain.js roadworthy() rejects: '+unworthy.toLocaleString()
 +' of '+roadSamples.toLocaleString()+' ('+(100*unworthy/Math.max(1,roadSamples)).toFixed(3)+'%)'
 +(worstScarp.at?', steepest '+fx(worstScarp.g*100,0)+'% at seed '+worstScarp.seed+' '
  +worstScarp.at[0]+','+worstScarp.at[1]+' ('+worstScarp.zone+')':'')+'  [reported, not asserted]')
console.log('  ...roadworthy() rejections by district, worst first:')
for(const [z,n] of [...unworthyBy].sort((a,b)=>b[1]-a[1]).slice(0,20))
 console.log('    '+String(n).padStart(5)+' of '+String(roadBy.get(z)||0).padStart(7)+' road samples  '+z)
console.log('  surfaces withdrawn as not-a-street (share of every metre walked):')
for(const e of PAVEMENT_NOT_STREET)
 console.log('    '+((meter.get(e.id)||0)/1000).toFixed(2)+' km  '
  +(100*(meter.get(e.id)||0)/Math.max(1,meter.get('*walked*')||1)).toFixed(3)+'% (cap '+(e.cap*100)+'%)  '
  +e.id+'  -> held by '+e.heldBy)
console.log('  metres by kind of sample:')
for(const [k,m] of [...meter].sort((a,b)=>b[1]-a[1]))
 console.log('    '+(m/1000).toFixed(2).padStart(9)+' km  '+(100*m/(meter.get('*walked*')||1)).toFixed(1).padStart(5)+'%  '+k)

worst.sort((a,b)=>b.g-a.g)
// RG_DUMP=<path> writes every over-ceiling sample, one a line, as
// seed|fromX,fromY|toX,toY|axis|zone|percent. Left here deliberately: when this check goes red the
// first question is always "which samples are new", and the answer is a `comm` of two dumps rather
// than an afternoon. On 2026-12-31 it turned "45 samples over the bar" into "1,065 appeared and
// 1,030 disappeared, net +35, of which Airport is +186" in two runs - see AUDIT.md. Costs nothing
// when the variable is unset.
if(process.env.RG_DUMP){const fs=await import('node:fs');fs.writeFileSync(process.env.RG_DUMP,
 worst.map(v=>v.seed+'|'+v.from[0]+','+v.from[1]+'|'+v.to[0]+','+v.to[1]+'|'+v.axis+'|'+v.zone+'|'+v.g.toFixed(2)).join('\n'))}
if(worst.length){
 console.log('  OVER THE CEILING: '+worst.length+' of '+grades.length.toLocaleString()+' gradients ('
  +(100*worst.length/Math.max(1,grades.length)).toFixed(4)+'%). Steepest, worst first:')
 for(const v of worst.slice(0,14))console.log('    '+fx(v.g,1).padStart(7)+'%  seed '+v.seed+'  along '
  +v.axis+'  '+v.from[0]+','+v.from[1]+' ('+fx(v.from[2])+' m) -> '+v.to[0]+','+v.to[1]+' ('+fx(v.to[2])
  +' m)   '+v.zone)
 // ...AND THE SAME FAILURES GROUPED BY DISTRICT, because the list above is a list of the steepest
 // and not a picture of the fault. On the broken tree the fourteen worst are all one region's
 // perimeter, which reads as four sites; grouped, it is plainly the whole of one boundary.
 const byZone=new Map()
 for(const v of worst){
  let e=byZone.get(v.zone);if(!e)byZone.set(v.zone,e={n:0,max:0,at:null})
  e.n++;if(v.g>e.max){e.max=v.g;e.at=v}
 }
 console.log('  ...by district, worst first:')
 for(const [z,e] of [...byZone].sort((a,b)=>b[1].max-a[1].max))
  console.log('    '+String(e.n).padStart(5)+' over  worst '+fx(e.max,1).padStart(7)+'%  at seed '
   +e.at.seed+' '+e.at.from[0]+','+e.at.from[1]+'   '+z)
}else console.log('  OVER THE CEILING: none.')

// ---------------------------------------------------------------------------------------------
// WHAT MUST HAVE BEEN FOUND. A sweep that walked no road in the region the fault is in has not
// passed, it has not looked - and the metre count is the honest test of that, because a chunk whose
// zone says Cathedral Woods but whose every line is grass has been visited and not measured.
const MUST_KM=.4
const mustFind=[
 {what:'the city street grid',zones:z=>['Downtown','Sunset Strip','Old town','West End','The Heights'].includes(z)},
 {what:'the north coast corridor (where the reported fault is)',
  zones:z=>['Cathedral Woods','Moss Landing','Glasswater Falls','Heron Summit','Cypress Cliffs','Port Luma','Windward Downs','Alder Lake'].includes(z)},
 {what:'the mesa',zones:z=>['Peach Hollow','Vermilion Narrows','Starfall Basin'].includes(z)},
 {what:'the divide and the valley',zones:z=>['Snowcap Divide','Lupine Valley','Copper Gorge','Copper Hollow','Cedar Pass','Amber Falls','Twin Forks','Fernwood','Redwood Hollow'].includes(z)},
 {what:'the waterfront',zones:z=>['Breakwater','Bluewater Bay','The Sound','Lake','River','Grand canal'].includes(z)},
]
const notFound=[]
for(const m of mustFind){
 let km=0
 for(const [z,v] of zonesWithRoad)if(m.zones(z))km+=v/1000
 console.log('  found '+fx(km)+' km of driven road in '+m.what)
 if(km<MUST_KM)notFound.push(m.what+' ('+fx(km)+' km, needs '+MUST_KM+')')
}

const problems=[]
// THE EXEMPTION HAS NOT EATEN THE SWEEP. AUDIT.md: "An allowlist needs a meter on it."
for(const e of PAVEMENT_NOT_STREET){
 const used=(meter.get(e.id)||0)/Math.max(1,meter.get('*walked*')||1)
 if(used>e.cap)problems.push('the exemption "'+e.id+'" now covers '+(100*used).toFixed(3)+'% of every metre '
  +'this sweep walks, past its '+(100*e.cap)+'% cap (0.240% when it was written, and 0.352% before the strip was shortened). It was taken out of '
  +'the street network on the grounds that it is a small, built thing held to a stricter standard of its own ('
  +e.why+'), and it has become general. Either the world has grown a great deal of it or the predicate is '
  +'wrong; do not simply raise the cap.')
 if(used<=0)problems.push('the exemption "'+e.id+'" matched no sample at all, so either this sweep no longer '
  +'walks an airfield or city/airport.js aptPave() has stopped recognising its own pavement. An exclusion '
  +'nobody can see firing is an exclusion nobody can see growing.')
}
if(notFound.length)problems.push('the sweep never walked '+MUST_KM+' km of road in: '+notFound.join('; ')
 +'. It has not passed, it has not looked.')
const ALLOWED=Math.floor(ALLOWED_AT[0]*grades.length/ALLOWED_AT[1])
if(worst.length>ALLOWED){
 const v=worst[0]
 problems.push(worst.length+' road samples of '+grades.length.toLocaleString()+' are steeper than '+CLIFF
  +'% along the road - '+(100*worst.length/grades.length).toFixed(4)+'% - against a measured bar of '
  +(100*ALLOWED_AT[0]/ALLOWED_AT[1]).toFixed(4)+'% ('+ALLOWED+' samples at this much road; the bar was first taken as '
  +ALLOWED_WAS[0]+' of '+ALLOWED_WAS[1].toLocaleString()+', which is '
  +(100*ALLOWED_WAS[0]/ALLOWED_WAS[1]).toFixed(4)+'%). The steepest: the ground climbs '+fx(v.g,1)+'% between two road '
  +'samples '+STEP+' m apart along '+v.axis+', at '+v.from[0]+','+v.from[1]+' ('+fx(v.from[2])+' m) -> '
  +v.to[0]+','+v.to[1]+' ('+fx(v.to[2])+' m) in '+v.zone+' on seed '+v.seed+'. That is not a gradient, '
  +'it is a cliff with paint on it. Either the road must not be there or the land must not be - and '
  +'city/terrain.js roadworthy() is the question a generator asks to find out which.')
}
for(const p of problems)console.log('  - '+p)
assert(!problems.length,problems.length+' road-gradient problem(s), first: '+problems[0])
console.log('roadgrade: OK')
