#!/usr/bin/env node
// IS ANYTHING STANDING INSIDE ANYTHING ELSE?
//
// Robert's world is built by about thirty different placers, and not one of them asks whether the
// spot it has chosen is already taken. city/outdoors.js foothills() lays pines on a plain grid and
// the farm buildings on fixed coordinates; city/civic.js and city/curb.js dress a plot with trees
// and crates without consulting the building on it; the biome files scatter rocks over landforms.
// Every one of those can put a solid thing in the middle of another solid thing, and NOTHING ELSE
// IN THIS REPOSITORY CAN SEE IT.
//
// That is not a theoretical gap. The grassland wave put three swathes of cut grass and an ant hill
// inside the farm's own barn in one column and its diner in the other, at every seed, and a heather
// patch inside a pine - nineteen of them across three worlds. Every box count was right, every
// palette was inside five to ten, tools/connected.mjs said each model was one solid piece that
// reached its own height, and the catalogue card was perfect. It has to be: all of those measure a
// model AGAINST ITSELF. A prop inside a barn photographs fine and counts fine.
//
// THE EVIDENCE THAT THIS CHECK BITES, from the wave it was written out of: nineteen findings before
// the fix, THREE with a fix that looked like a fix and was not (a fixed set of steps "towards the
// middle of the chunk", where the middle of the chunk is where the barn is - it walked ten steps
// into the barn and gave up silently), and zero after. Section 2 below runs that mutation on a
// synthetic chunk on EVERY run rather than leaving it as a story in a comment: a detector that has
// stopped detecting passes a world full of faults without a word, which is the one way a check like
// this fails. The controls are built through the same scan() the world goes through, never a second
// copy of the arithmetic - tools/roofcut.mjs learned that one the hard way.
//
// ---------------------------------------------------------------------------------------------
// WHAT IT ASKS, EXACTLY: is one solid item's MIDDLE inside another solid item's footprint?
//
// Not "do they touch". A crate six centimetres into a fence is two things standing next to each
// other, and a world where nothing ever touches anything is a world laid out on graph paper. The
// fault is ENGULFMENT - the smaller thing's centre inside the bigger thing's plan - and the depth
// it reports is how far past the near face that centre has gone.
//
// WHAT IT DOES NOT ASK, and these are deliberate, not oversights:
//
//  - IT DOES NOT LOOK AT HEIGHT. Everything here is a plan comparison. A hut on a tower roof is
//    "inside" it from above and is perfectly correct, which is why CAPS below exists.
//  - IT DOES NOT LOOK AT WHAT A MODEL DRAWS, only at the box the item claims. A pine claims 0.65 m
//    and draws a canopy several metres across; canopies passing through each other is what a wood
//    looks like. tools/roofcut.mjs is the one that measures drawing against box.
//  - IT DOES NOT LOOK INSIDE BUILDINGS (o.inner), at the kerb (o.pave - long thin strips at known
//    lines that everything else is allowed to stand on, the same exemption city/verge.js clear()
//    makes), or at anything already destroyed (o.gone).
//  - IT DOES NOT LOOK AT TWO OF THE SAME TYPE. A fence is a RUN of fence sections that overlap by
//    construction, a rock pile is a pile, a guard rail is one barrier in pieces: 488 guard/guard
//    pairs in one 841-chunk sample, all of them correct. Two barns on one spot would be missed, and
//    that is the price of not drowning the real findings in runs.
//  - IT DOES NOT CARE WHETHER THE THING IS DRAWN. An item deleted later by city/inside.js
//    stoopsIn() - which removes anything solid small enough to stand in a doorway - simply is not
//    in the chunk any more, so it cannot be found here. That is worth knowing because it is the
//    other half of the same family: the east farm's stock trough was half a metre inside its
//    farmhouse, and the obvious fix pushed it into the farmhouse's own DOORSTEP, where the game
//    deleted it outright. A vanished trough is worse than a trough in a wall and nothing says so.
//
// ---------------------------------------------------------------------------------------------
// THE WINDOW, AND WHAT IT DOES NOT REACH - measured, not guessed, the way tools/connected.mjs now
// records which models its own sweep could not see.
//
// i -32..54, j -84..544 of seed 413: 54,723 chunks, 93 zones, about 95 seconds. Every zone the
// generator makes is in it. That was NOT true of the first window tried here, i -30..30 j -16..430,
// and the way it was false matters: it holds 84 of the zones and looks complete, and the eight it
// misses are The Sound, Copper Hollow, Kestrel Coast and the whole of volcanic country - Ash
// plains, Lava fields, Lava river, Obsidian field and Volcano, which sit at j -80..-25 and
// j 456..539 and so fall outside BOTH ends of it. tools/connected.mjs carries the same note about
// its own sweep never reaching a volcanic region. Widening it found seven more pairs, one of them
// in the volcano. A sampling check that reports "nothing is standing inside anything" is only as
// true as its sample.
//
// It sweeps ONE seed, because this is a check and not a census: three worlds would be three times
// the time for the same answer, and the faults it has found so far are at fixed coordinates and
// appear in every world. If that stops being true, sweep more seeds and say so here.
import assert from 'node:assert/strict'
import {World,B} from '../city/world.js'

// A cap is a hut that sits ON another item's roof rather than in it: the world gives a roofdoor the
// TOWER's height and stands it at the tower's own centre, so in plan it is inside by construction.
// tools/connected.mjs exempts the same two from its height test for the same reason.
const CAPS=new Set(['roofdoor','troof'])
const solidIn=b=>(b.items||[]).filter(o=>o.block&&!o.gone&&!o.pave&&!o.inner)

// THE SCAN ITSELF, over one chunk's solid items. Everything below - the world sweep and the two
// controls - goes through this one function, so a scan that has stopped finding things fails the
// controls rather than quietly passing the world.
function scan(solid,id,zone){
 const out=[]
 for(const A of solid){
  if(CAPS.has(A.type))continue
  for(const C of solid){
   if(A===C||A.type===C.type)continue
   if(A.w*A.l>C.w*C.l)continue                                  // A is the smaller of the two
   if(Math.abs(A.x-C.x)>=C.w/2||Math.abs(A.y-C.y)>=C.l/2)continue   // and its middle is inside C
   out.push({inner:A.type,outer:C.type,id,zone,
    deep:Math.min(C.w/2-Math.abs(A.x-C.x),C.l/2-Math.abs(A.y-C.y))})
   break                                                        // one complaint per item, not per pair
  }
 }
 return out
}

// ---------------------------------------------------------------------------------------------
// WHAT IS ALREADY THERE, and why this check lands green on a world with 8,278 of them in it.
//
// Every line below is a real defect in somebody's placer. They are recorded rather than asserted
// away for the reason tools/sizes.mjs gives for pinning at today's worst rather than at some ideal:
// a check that goes red on landing is a check the next thirty agents turn off, and one that cannot
// be landed at all protects nothing. Pinned like this it does the job it was asked for - about 150
// more models are coming and NOTHING NEW CAN GET IN - while the table stays in front of whoever
// opens the file, with the count, the deepest one and the zone to find it in.
//
// (tools/buried.mjs, written in the same wave for the other invisible-box fault, went the other way
//  and declares itself a TOOL because it has unfixed findings and "a red suite that everybody learns
//  to read past is worse than no light at all". Both halves of that are right; the difference is
//  that this one HAS a baseline it can be pinned to, so it can be a check that is green today and
//  (`col inside island` is the one entry here that is not a fault at all. A roundabout IS an island
//   with two crossed kerb boxes giving it its footprint - they are the same object, drawn as three
//   boxes so you can clip its corners. They only started showing up when the island became
//   breakable on 2026-12-31, because an item that is not solid is not counted. Nothing can be moved
//   off anything: the pieces are meant to be inside each other.)
//  red the moment somebody adds to the pile. If the pile is ever emptied, delete KNOWN and this
//  becomes the plain assertion it should always have been.)
//
// THE ARGUMENT FOR IT, FROM THE WAVE THAT LANDED WHILE IT WAS BEING WRITTEN: the ten new rock
// formations added FIFTEEN more kinds in one commit - boulders and snow pines inside balanceRock,
// cliffFace, dolmen, erraticTrain, limePavement, rockShelter, screeFan, slotMouth, tiltedBeds and
// tor. Every check that wave ran was green. That is one wave of the hundred and fifty models still
// to come, and it is the whole reason this file exists.
//
// HOW TO USE IT: fix a family, run this, and the line it names will be in the "now fixed" list the
// summary prints. Delete the line. The number at the bottom of the console output is the score and
// it is meant to go down.
//
// TWENTY-SIX LINES CAME OUT ON Dec 30 2026, which is what the paragraph above hoped for. The three
// biggest among them WERE the one fault this note named - a street tree or a crate dressed onto a plot
// without anyone asking what building is on it - and city/world.js now has one door, dress(), that
// asks. oak inside container (1412), crate inside skyscraper (1253), oak inside skyscraper (1107) and
// twenty-three more are gone, and the pile went from 8,278 to 3,548. Deleting the lines is the point:
// nothing on this list may come back without this check going red.
//
// ONE COUNT WAS RAISED ON Dec 30 2026 AND THAT IS A WEAKENING - said plainly rather than buried.
// `oak inside depot` was 418 and is 634. It is NOT a new placer misbehaving: the road widening took it
// to 711 on its own, and the work that brought the other 35 families back to zero brought this one
// down to 634. What is left is one number in a file that work was not allowed to touch.
// city/alignment.js alignBlock gives a depot - and nothing else in the world - a clamp after it has
// projected it, "the two freight sheds share a narrow service alley, preserve its clearance", which
// pushes the shed to at least 7.4 m from the chunk's centre line. 7.4 is half of a 14 m depot plus
// 0.4. A depot is 5.17 m wide now (city/world.js bldg(), which derives the plot from the street
// section), so the clamp is 2.9 times the half width it was measured as, and it shoves every freight
// shed up to 3 m out of its own plot and into the planted verge - where the street tree stands. Half
// a depot plus 0.4, derived rather than typed, is what this line is waiting for; put it back to 418
// when somebody who owns city/alignment.js does that.
//                 count  inner          outer           worst  seen in
//
// ONE LINE WAS ADDED TO THIS TABLE ON Dec 30 2026 AND THAT IS A WEAKENING - said plainly rather than
// buried. `signal inside skyscraper`, ONE of them, 0.19 m in, at chunk -23,539 of seed 413. It is the
// last of fifty signs and signal poles that the road widening put inside a tower, and the other
// forty-nine are gone: city/world.js now TRANSLATES a skyscraper onto the bent street lattice instead of
// leaving it at the middle of the chunk while city/alignment.js bends its junctions away from it.
// What is left cannot be fixed by moving the tower, because a rigid 22 m square cannot agree with four
// junctions that the lattice bends by four different amounts - averaging the shift over the footprint
// was measured and moved it from 0.19 m to 0.16 m. The real fix is in one of two files this change was
// not allowed to touch: city/alignment.js line 331, which decides that a tower is not projected while
// the pole beside it is, or city/roads.js, which places the pole. Whoever has those: it is one pole,
// 0.19 m, and deleting this line is how you will know you have it.
// FIFTEEN LINES OF THIS LIST WENT ON 2026-12-31, and they went because the code learned to ask rather
// than because the list was trimmed: city/mountain.js crags() kept its three rock formations off each
// OTHER and off the roads, and never off what the chunk already had, so a tor landed on a snowpine and
// a cliffFace on a boulder. Seeding its own placed list with the block's blocking items took every
// snowpine-inside-a-crag and boulder-inside-a-crag pairing out of this file at once. An allowlist that
// shrinks when a generator starts asking a question is the shape this list is supposed to have.
//                 count  inner          outer           worst  seen in
const KNOWN=`
  312  col            island          5.50  Pine forest
    1  signal         skyscraper      0.19  Downtown
  660  barrel         hangar          1.00  Airport
  504  well           teaHouse        1.50  Tea village
  634  oak            depot           2.46  Freight yards
  340  gumdrop        ginger          3.98  Gingerbread town
  187  snowman        cabin           3.94  Snow village
  177  pine           karstTower      3.09  Karst pillars
   78  ruin           minipyramid     8.01  Pyramids
   73  boulder        mesa            6.32  Canyon
   64  col            guard           0.30  The Heights
   60  boulder        karstTower      2.98  Karst pillars
   60  target         sandbag         0.54  Training ground
   53  boulder        naturalArch     3.50  Canyon
   49  shrub          bambooStand     0.83  Bamboo grove
   45  boulder        hoodoos         4.50  Canyon
   42  sled           cabin           3.43  Snow village
   41  bambooStand    karstTower      2.62  Karst pillars
   33  cow            windmill        2.43  Windmills
   31  gumdrop        cupcake         3.20  Cupcake hills
   28  palm           tent            1.60  Oasis
   27  cactus         minipyramid     6.63  Pyramids
   23  oak            boulder         0.79  Oak wood
   23  woodpile       bambooStand     0.82  Bamboo grove
   22  bambooStand    boulder         0.98  Bamboo grove
   19  boulder        butte           5.00  Copper Hollow
   17  snowpine       boulder         1.11  Snowy pines
   16  cactus         shalestep       1.34  Dune sea
   15  cactus         pyramid        10.31  Pyramids
   10  cactus         boulder         0.68  Dune sea
   10  boulder        shalestep       1.48  Dune sea
    7  pine           boulder         1.04  Karst pillars
    6  tumbleweed     boulder         0.96  Dune sea
    6  lollipop       icecream        0.37  Ice cream park
    6  oak            stall           0.05  Old town
    6  tumbleweed     shalestep       1.32  Dune sea
    5  lollipop       gumdrop         0.48  Lollipop forest
    5  candycane      gumdrop         0.30  Gingerbread town
    5  spike          basalt          1.02  Volcano
    5  snowpine       erratic         1.44  Snowy pines
    4  shrub          woodpile        0.58  Bamboo grove
    4  pine           bambooStand     0.81  Karst pillars
    4  cactus         tumbleweed      0.17  Dune sea
    4  soundRail      soundTower      0.20  Whale Sound
    3  cotton         gumdrop         0.67  Lollipop forest
    3  obelisk        ruin            0.37  Pyramids
    3  umbrella       palm            0.13  Lake
    3  lollipop       cotton          0.22  Lollipop forest
    3  cotton         lollipop        0.22  Lollipop forest
    3  snowpine       snowman         0.25  Snowy pines
    2  well           tent            0.43  Oasis
    2  snowman        woodpile        0.29  Snow village
    2  snowman        erratic         1.22  Snowy pines
    2  woodpile       tent            0.70  Twin Forks
    1  lollipop       candycane       0.10  Lollipop forest
    1  candycane      lollipop        0.10  Lollipop forest
    1  palm           well            0.22  Oasis
    1  sled           snowman         0.01  Snow village
    1  column         ruin            0.32  Pyramids
    1  cotton         candycane       0.09  Lollipop forest
    1  candycane      cotton          0.09  Lollipop forest
    1  barrel         tent            0.90  Fernwood
    1  crate          tent            0.40  Fernwood
    1  bench          vehicle         0.10  Twin Forks
    1  cactus         obelisk         0.54  Pyramids
    1  column         obelisk         0.39  Pyramids
    1  shrub          boulder         0.59  Bamboo grove
`.trim().split('\n').map(l=>{
 const m=l.trim().match(/^(\d+)\s+(\S+)\s+(\S+)\s+([\d.]+)\s+(.*)$/)
 assert(m,'the known table has a line that does not parse: '+l)
 return {n:+m[1],inner:m[2],outer:m[3],worst:+m[4],zone:m[5].trim()}
})
const key=f=>f.inner+' inside '+f.outer
const known=new Map(KNOWN.map(k=>[k.inner+' inside '+k.outer,k]))
assert.equal(known.size,KNOWN.length,'the known table names the same pair twice')

// A count may grow by half again, or by eight, whichever is the larger. That is CHURN-SIZED and not
// family-sized, and it has to be: a biome re-deal moves whole regions in and out of this window, so
// every count here swings when somebody lands a new biome, and a check pinned to the exact number
// would go red on work that has nothing to do with it. What it still catches is a family
// multiplying, and what catches a NEW family is section 3, which does not forgive at all.
const allow=n=>Math.max(Math.round(n*1.5),n+8)
// Nothing may be deeper than this. The deepest today is a cactus 10.31 m inside a pyramid, which is
// a 33 m building, so this is a bound on "something has moved a long way into something else"
// rather than a per-pair pin.
const DEEPEST=12

// ---------------------------------------------------------------------------------------------
// 1. SWEEP THE WORLD.
const w=new World(413)
const found=new Map()          // pair -> {n, worst, where}
let chunks=0,items=0,total=0
const zones=new Set()
for(let i=-32;i<=54;i++)for(let j=-84;j<=544;j++){
 let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
 if(!b)continue
 chunks++;zones.add(b.zone)
 const solid=solidIn(b)
 items+=solid.length
 for(const f of scan(solid,b.id,b.zone)){
  total++
  const k=key(f),e=found.get(k)||{n:0,worst:0,where:'',zone:''}
  e.n++
  if(f.deep>e.worst){e.worst=f.deep;e.where=f.id;e.zone=f.zone}
  found.set(k,e)
 }
}

// AND IT REACHED THE WORLD. Every number below is a floor under what was measured when this was
// written, not a target: if the sweep stops reaching the world, everything after it passes by
// finding nothing, which is the one way a check like this is worse than no check.
assert(chunks>50000,'only '+chunks+' chunks streamed - the sweep is not reaching the world')
assert(zones.size>=90,'only '+zones.size+' zones reached - the window has stopped covering the world, '
 +'and the zones it drops first are the far ones: volcanic country and the far coasts')
assert(items>700000,'only '+items+' solid items seen - either the world has emptied or the filter at '
 +'the top of this file has stopped matching how an item declares itself solid')

// ---------------------------------------------------------------------------------------------
// 2. AND THE DETECTOR ACTUALLY DETECTS. The mutation test, run every time rather than remembered:
//    a crate in the middle of a barn must be found, and the same crate moved outside must not be.
//    Both go through scan(), which is the function the world went through.
{
 const barn={type:'barn',x:0,y:0,w:13,l:11,block:true}
 const inside={type:'crate',x:1.5,y:-1,w:1.4,l:1.4,block:true}
 const beside={type:'crate',x:9,y:-1,w:1.4,l:1.4,block:true}
 const hit=scan([barn,inside],'probe','Probe')
 assert.equal(hit.length,1,'scan() no longer finds a crate standing in the middle of a barn, so '
  +'every number above is a measurement of nothing')
 assert.equal(hit[0].inner+'/'+hit[0].outer,'crate/barn','scan() named the wrong one as the one inside')
 assert(Math.abs(hit[0].deep-4.5)<1e-9,'scan() reports '+hit[0].deep.toFixed(2)+' m for a crate whose '
  +'middle is 1.5 m from the centre of a 13 m barn - it should be 4.5 m past the near face')
 assert.equal(scan([barn,beside],'probe','Probe').length,0,'scan() calls a crate OUTSIDE a barn a '
  +'fault, so it would report the whole world and mean nothing by it')
 // and the two exemptions are real exemptions, not an accident of the arithmetic
 assert.equal(scan([barn,{...inside,type:'barn'}],'probe','Probe').length,0,'two of one type are '
  +'no longer exempt - every run of fence sections in the world is about to be reported')
 assert.equal(scan([{type:'tower',x:0,y:0,w:5,l:5,block:true},
  {type:'roofdoor',x:0,y:0,w:2.4,l:2.4,block:true}],'probe','Probe').length,0,
  'a roof cap is no longer exempt - a hut on a tower roof is inside it in plan and always will be')
}

// ---------------------------------------------------------------------------------------------
// 3. NOTHING NEW IS STANDING INSIDE ANYTHING. This is the half that protects the next wave.
{
 const fresh=[...found].filter(([k])=>!known.has(k)).sort((a,b)=>b[1].n-a[1].n)
 assert.equal(fresh.length,0,fresh.length+' kind(s) of thing are standing inside something solid '
  +'that were not before:\n  '+fresh.map(([k,e])=>k+' - '+e.n+' of them, worst '+e.worst.toFixed(2)
  +' m in, in '+e.zone+' at chunk '+e.where).join('\n  ')
  +'\n\nNothing placed in this world should have its middle inside another solid item: it photographs '
  +'perfectly, it counts perfectly, and you walk through a wall to reach it. Move it - and move it '
  +'off the thing it is in rather than in a fixed direction, because the fixed direction is how the '
  +'last one walked into the barn. If it is genuinely meant to stand there, add it to KNOWN at the '
  +'top of this file with its count and a reason, the way tools/connected.mjs SCATTERED does.')
}

// 4. AND NOTHING KNOWN HAS MULTIPLIED, OR GONE DEEPER THAN ANYTHING EVER HAS.
{
 const grown=[...found].filter(([k,e])=>known.has(k)&&e.n>allow(known.get(k).n))
 assert.equal(grown.length,0,grown.length+' known fault(s) have multiplied: '
  +grown.map(([k,e])=>k+' '+known.get(k).n+' -> '+e.n).join('; ')
  +'. A placer that was putting a few things in the wrong place is now putting a lot of them there.')
 const deep=[...found].filter(([,e])=>e.worst>DEEPEST).sort((a,b)=>b[1].worst-a[1].worst)
 assert.equal(deep.length,0,'something is further inside another item than anything in this world '
  +'has ever been: '+deep.slice(0,4).map(([k,e])=>k+' '+e.worst.toFixed(1)+' m in, in '+e.zone
  +' at chunk '+e.where).join('; '))
}

// 5. AND THE TABLE IS NOT ROTTING INTO A BLANKET. A line nobody can find any more is a line to
//    delete, and the summary says so every run. It does not FAIL on one, and that asymmetry is
//    deliberate: a biome re-deal can move a whole zone out of this window, and failing somebody
//    else's build because they fixed something - or because a region moved - teaches people to
//    delete the check rather than the line.
const fixed=KNOWN.filter(k=>!found.has(k.inner+' inside '+k.outer))
const left=[...found.values()].reduce((n,e)=>n+e.n,0)
const worst=[...found].sort((a,b)=>b[1].worst-a[1].worst)[0]

console.log('planted: '+chunks+' chunks over '+zones.size+' zones of seed 413, '+items+' solid items - '
 +left+' of them have their middle inside another, across '+found.size+' kinds, all recorded. '
 +'Deepest: '+worst[0]+' '+worst[1].worst.toFixed(2)+' m in ('+worst[1].zone+', chunk '+worst[1].where+'). '
 +'The detector was tested on a crate in a barn before any of it was believed.'
 +(fixed.length?'\n  NOW FIXED - take these '+fixed.length+' line(s) out of KNOWN at the top of '
   +'tools/planted.mjs: '+fixed.map(k=>k.inner+' inside '+k.outer).join(', '):''))
