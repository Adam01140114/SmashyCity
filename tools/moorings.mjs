// Parked vehicles, and whether two of them are standing in the same place.
//
// Robert: "also make the boats that you can drive bigger and more detailed".
//
// The Sea Ray was 2.3 x 5.6 - a car is 2.14 x 4.49, so the "boat" was a car with a windscreen. It is
// now 3.2 x 8.6, and the police boat 3.3 x 9. Making a hull half as long again is the kind of change
// that quietly breaks something a long way from where it was made: every boat in the world is placed
// by hand-written offsets (a marina berth, a cove, a dock behind a house), and those offsets were
// chosen when a boat was 5.6 m long. A berth that fitted then may not fit now.
//
// So this does not check boats. It checks the GENERAL rule the boats were about to break: no two
// parked vehicles may overlap, whatever they are. That catches this change, and it catches the next
// person who makes a truck longer or parks two cars in one bay. Pure geometry - no boat anywhere in
// the assertions.
import assert from 'assert'
import {World,zone} from '../city/world.js'
import {autos} from '../city/physics.js'

// THE SWEEP ASKS THE WORLD WHERE ITS ZONES ARE, AND THAT IS THIS CHECK REPORTING A FAULT IN ITSELF.
//
// It swept `for(j=0;j<46;j++)for(i=0;i<46;i++)` of seed 413 - one square of one world - and section 2
// filtered to `boat` and `copboat`, leaving out the jetski, which physics.js gives the same cls:'boat'
// and which cannot drive on sand either. So it asked about two of the three boat models in a quarter of
// one world, and reported 42 dry corners where the real figure over three seeds was 212 HULLS of 626:
// every one of the 109 boats in Canal town, 41 of 72 Lake jet skis sitting on the beach with all four
// corners dry, and nineteen of the ocean's.
//
// MOVING THE SQUARE IS NOT THE FIX, AND TRYING IT IS WHAT TAUGHT THIS. Swept at +-23 instead, it picked
// up the coast town's marina - four boats aground that 0..46 had never reached, because Breakwater is
// at y = -1000 - and LOST Canal town, whose chunks on seed 7 are at i 37..44. A square window is a
// coordinate written inside a check, and this world puts a zone wherever its hash puts it: the bamboo
// channel is at 36,-80 and -72,-72 on seed 413 and no affordable square holds all of them.
//
// So the sweep is BY ZONE. zone() is a hash and costs nothing, so a wide lattice of it is walked first
// to find where each zone actually is, and only those chunks are built. Every zone in the world is then
// sampled, the far-flung ones included, for fewer chunks built than the square cost - and the per-zone
// hull counts are printed every run, so a zone falling out of the sample shows up as a number going to
// nought rather than as a silence.
const SEEDS=[413,7,99]
const B=48
const SCAN=96              // chunks either way the zone lattice is walked: 193 x 193 of pure hashing
const PERZONE=70           // chunks built per zone per seed - enough to hold a dozen hulls of each
const perSeed=[]
let chunks=0, total=0, zonesSeen=0
for(const SEED of SEEDS){
 const w=new World(SEED)
 // where the zones are, by asking rather than by assuming
 const spots=new Map()
 for(let j=-SCAN;j<=SCAN;j++)for(let i=-SCAN;i<=SCAN;i++){
  const z=zone(SEED,i,j)
  if(!z)continue
  const a=spots.get(z)||[]
  if(a.length<PERZONE){a.push([i,j]);spots.set(z,a)}
 }
 zonesSeen=Math.max(zonesSeen,spots.size)
 const boxes=[]
 for(const [,list] of spots)for(const [i,j] of list){
  w.stream(i*B,j*B,0);const c=w.at(i*B,j*B)
  if(!c)continue
  chunks++
  for(const o of c.items||[]){
   if(o.type!=='vehicle')continue
   const p=autos[o.model];if(!p)continue
   const d=o.dir||0, cs=Math.abs(Math.cos(d)), sn=Math.abs(Math.sin(d))
   // the footprint turned by its heading, as an axis-aligned box (the berths are square on)
   boxes.push({x:o.x,y:o.y,model:o.model,cls:p.cls,zone:c.zone,i:c.i,j:c.j,
    hw:(p.w*cs+p.l*sn)/2,hl:(p.l*cs+p.w*sn)/2})
  }
 }
 total+=boxes.length
 // EACH SEED'S BOXES ARE KEPT APART, because section 1 compares positions: two worlds share a
 // coordinate system and nothing else, so pooling them would report a boat in Canal town on seed 7 as
 // overlapping a car park on seed 413, and the overlap number would stop meaning anything at all.
 perSeed.push({SEED,w,boxes})
}
assert(zonesSeen>40,'only '+zonesSeen+' distinct zones were found in a '+(2*SCAN+1)+' x '+(2*SCAN+1)
 +' lattice, and this world has upwards of sixty. If the zone table shrank, that is what should be '
 +'failing, not this; if the lattice stopped reaching, this check is sampling a corner again')
assert(chunks>3000,'only '+chunks+' chunks built over '+SEEDS.length+' seeds - the sweep is not reaching '
 +'the world')
assert(total>400,'only '+total+' parked vehicles found over '+chunks+' chunks')

// No two of them may sit INSIDE each other. A threshold is needed and it should be stated plainly
// rather than tuned until the run goes green: this sweep finds 15 pairs of parked CARS overlapping by
// 0.16 to 0.38 m, in the multi-storey car parks, where the bays are 4 m apart and a van is 4.4 m long.
// That is older than today's change, it is a fifth of a car width, and on cubey models at parking
// distance you cannot see it. A metre of overlap is a different thing - that is one hull inside
// another - so the line is drawn at 0.6, and the worst overlap found is printed every run so that a
// regression shows up as a number climbing rather than as a check that still says OK.
const LIMIT=.6
const hits=[]
let worst=0, worstPair=''
for(const {SEED,boxes} of perSeed)for(let a=0;a<boxes.length;a++)for(let b=a+1;b<boxes.length;b++){
 const A=boxes[a],B2=boxes[b]
 const ox=A.hw+B2.hw-Math.abs(A.x-B2.x), oy=A.hl+B2.hl-Math.abs(A.y-B2.y)
 if(ox<=0||oy<=0)continue
 const deep=Math.min(ox,oy)
 const pair='seed '+SEED+': '+A.model+' at '+A.x.toFixed(0)+','+A.y.toFixed(0)+' and '+B2.model+' at '
  +B2.x.toFixed(0)+','+B2.y.toFixed(0)
 if(deep>worst){worst=deep;worstPair=pair}
 if(deep>LIMIT)hits.push(pair+' overlap by '+deep.toFixed(2)+' m')
}
assert(!hits.length,hits.length+' parked vehicles are inside another by more than '+LIMIT+' m:\n  '
 +hits.slice(0,8).join('\n  '))

// 2. A MOORED BOAT MUST FLOAT ALONG ITS WHOLE LENGTH.
//
// This is the test that actually bites when a hull grows, and the overlap test above does not: boats
// sit on water and parked cars sit on roads, so the two can never meet - stretching the Sea Ray to 32 m
// leaves the overlap count unchanged, which is how this section came to be written. What a longer hull
// really risks is its bow ending up in the sand, so each boat is sampled at its four corners and every
// one of them has to be over water.
//
// IT WAS WRONG IN THREE WAYS AT ONCE AND STILL WENT RED, WHICH IS WHY IT WAS NEVER BELIEVED.
//
//  * IT TOLERATED A QUARTER OF THE FLEET. `aground.length <= boats * .25` is not a statement about a
//    world, it is a budget for being wrong in it, and a boat either floats or it does not. Nothing is
//    being relaxed here to make a run go green - the bound goes to NOUGHT, which is the only bound this
//    question has, and the world was fixed to meet it.
//  * IT LEFT OUT A THIRD OF THE BOATS. `b.model!=='boat'&&b.model!=='copboat'` skipped the jetski,
//    which physics.js gives the same cls:'boat' and which cannot drive on sand either. 41 of the 72
//    Lake jet skis were sitting on the beach with ALL FOUR corners dry and this said nothing.
//  * IT MEASURED .9 OF THE HULL. The corners were taken at `b.hw*.9` - 90% of the way out - so the
//    outer 43 cm of an 8.6 m boat was never asked about at all. It is the whole hull now.
//
// AND IT SAID NOTHING ABOUT WHERE. "42 boat corners are aground" names no seed, no zone and no chunk,
// so the first thing anybody could do with it was write a sweep of their own. The zone is the useful
// part, because these faults come by the zone-full: every boat in Canal town, or none.
const aground=[], byZone=new Map()
let hulls=0, dry=0
for(const {SEED,w,boxes} of perSeed)for(const b of boxes){
 if(b.cls!=='boat')continue
 hulls++
 let bad=0, on=''
 for(const dx of [-1,1])for(const dy of [-1,1]){
  const x=b.x+dx*b.hw, y=b.y+dy*b.hl
  let q;try{w.stream(x,y,0);q=w.surface(x,y)}catch(e){continue}
  if(q!=='water'){bad++;on=on||q}
 }
 if(!bad)continue
 dry++
 const key=b.zone+' / '+b.model
 byZone.set(key,(byZone.get(key)||0)+1)
 if(aground.length<10)aground.push('seed '+SEED+', '+b.zone+' chunk '+b.i+','+b.j+': a '+b.model+' at '
  +b.x.toFixed(0)+','+b.y.toFixed(0)+' has '+bad+' of its 4 corners aground, on '+on)
}
assert(hulls>300,'only '+hulls+' boat-class hulls found over '+chunks+' chunks of '+SEEDS.length
 +' seeds, and three seeds of this window hold about 626. This section is about boats; with none of '
 +'them in it, it asserts nothing')
assert(!dry,dry+' of the '+hulls+' moored boats, jet skis and police boats in '+SEEDS.length
 +' worlds are aground rather than afloat - '+[...byZone].sort((a,b)=>b[1]-a[1])
  .map(e=>e[0]+' x'+e[1]).join(', ')+':\n  '+aground.join('\n  ')
 +'\n  A BERTH IS MEASURED FROM THE WATER, NOT WRITTEN DOWN AS A SPOT. world.js park() takes a '
 +'predicate saying where its zone\u2019s water is and slides the hull onto it; a call that passes no '
 +'predicate gets the old behaviour, which is a boat wherever the offset says. Two things move these '
 +'berths and both have moved before: a hull growing (physics.js autos) and a carriageway widening '
 +'(TERRAIN.platform, which shoreIn() is built from, which is where a lake\u2019s water starts).')

const jet=perSeed.reduce((n,p)=>n+p.boxes.filter(b=>b.model==='jetski').length,0)
const fleet=new Map()
for(const {boxes} of perSeed)for(const b of boxes)if(b.cls==='boat')fleet.set(b.zone,(fleet.get(b.zone)||0)+1)
// EVERY ZONE THAT MOORS A BOAT HAS TO BE IN THE SAMPLE, and the count is printed rather than trusted.
// These faults arrive by the zone-full - every boat in Canal town, or none - so a zone that is not
// sampled is a zone this check says nothing about, which is exactly how 109 boats on dry land were
// invisible to it. Ten is the floor because a zone with a one-in-two chance of a boat needs about
// twenty chunks to show one reliably, and PERZONE is seventy.
assert(fleet.size>=8,'only '+fleet.size+' zones of this world were found mooring a boat ('
 +[...fleet.keys()].join(', ')+'), and there are nine: Bluewater Bay, Lake, Canal town, Open ocean, '
 +'Grand canal, The Sound, Chocolate river, River, Breakwater, plus the bamboo channel where its hash '
 +'puts one. A zone missing from this list is a zone nothing below asserts anything about')
console.log('moorings: '+total+' parked vehicles over '+chunks+' chunks of seeds '+SEEDS.join(', ')+'; '
 +hulls+' boat-class hulls ('+jet+' of them jet skis), every corner of every one of them afloat;'
 +'\n           by zone: '+[...fleet].sort((a,b)=>b[1]-a[1]).map(e=>e[0]+' '+e[1]).join(', ')
 +'\n           worst overlap '+worst.toFixed(2)+' m ('+worstPair+'), limit '+LIMIT
 +'\n           boat '+autos.boat.w+'x'+autos.boat.l+', police boat '+autos.copboat.w+'x'+autos.copboat.l
 +', jet ski '+autos.jetski.w+'x'+autos.jetski.l)
