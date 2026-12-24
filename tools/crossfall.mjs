#!/usr/bin/env node
// IS THE ROAD LEVEL ACROSS ITS WIDTH?
//
// tools/geography.mjs measures gradient ALONG a road and tools/notflat.mjs measures how a patch of
// ground sits against a plane. Neither of them ever looks ACROSS a carriageway, and that gap shipped a
// real thing: giving the shore mask a bank steep enough to be worth climbing tipped every waterfront
// street sideways into the water - 13.73% of cross slope at the median and 119% at the worst, against
// GEOGRAPHY.md's camber budget of 1-2.5% - and geography, notflat, curb, lanes and alignment were all
// green over it. A car on it is pushed into the kerb by physics.js slopePush the whole way along.
//
// Elevation is not roughness and it is not camber either. The land beside a road may be as steep as the
// landscape wants; the strip the wheels are on is BUILT, and a built road is cut into the hillside
// rather than draped over it.
//
// WHAT STOPS THIS BEING GREEN ABOUT NOTHING:
//  - the gradient is taken 4 m either side of the road's centre line, SYMMETRICALLY, so ROAD's own
//    crown - a parabola about that line - cancels exactly and what is left is the ground's own tilt.
//    (Measured one-sided it reads the crown as a 1.6% camber everywhere and tells you nothing.)
//  - the game's own surface() decides what is road, at every sample, so a line of water or a bridge
//    deck cannot be counted as tarmac.
//  - every number is printed before anything is judged, and the sample counts are asserted, so a run
//    that reached nothing says so instead of passing.
//  - the thresholds are the ones a mutation moves: putting the shore mask back on the point instead of
//    the road's centre line takes the shore median from 0.97% to 13.73% and the whole network's median
//    from 2.44% to 3.64%. Both are asserted. Verified red on that mutation, green without it.
import assert from 'node:assert/strict'
import {ground,TERRAIN} from '../city/terrain.js'
import {B,World,zone} from '../city/world.js'
import {project} from '../city/alignment.js'

const SEEDS=[413,4242]
const CORE=12          // chunks either side of the origin: every street line in the square, both ways
const STEP=4           // metres along the line
const ARM=4            // metres either side of the centre line - clear of the 1.2 m ruts, inside the kerb
// GEOGRAPHY.md's gradient budget: "ordinary cross slope (camber) 1-2.5%". That is what a built road has.
// A street is held to it AT THE MEDIAN rather than everywhere, because a junction on a slope cannot have
// both roads' cambers and both roads' grades at once - the geometry forbids it - and because a hillside
// town's streets really are laid over ground this file has no business flattening.
const CAMBER=2.5
// The tail, where the real failure lives. A road at 15% of cross slope is a road you slide off; the
// budget's own "exceptional steep street" is 12-20% and that is a number about climbing, not tipping.
const TIP=15
// ...and the whole network, which carries the hillside districts too and so sits higher than a city street.
const NET=3
const SHORE=new Set(['Bluewater Bay','Breakwater','Lake','Grand canal','River','Chocolate river','Lava river',
 'Frozen river','Frozen lake','Dry wash','The Sound','Kestrel Coast','Whale Sound'])

const all=[],sh=[]
// AND THE REST OF THE STREET SECTION, which nothing in this repository was measuring.
//
// alignment.js GRADE.platform says the carriageway, the kerb and the footway are ONE BUILT PLATFORM,
// all at the road's level, and the earthworks hold all 11.2 m of it. terrain.js used to start handing
// the ground back to the hillside at the 6.6 m kerb, so the pavement rode the batter while the tarmac
// beside it was benched level - and every check in here measured the tarmac. Measured over a 19 x 19
// sweep of seeds 413 and 4242, cross slope at the 99th percentile, before the geography overhaul /
// with the disagreement / with the fade moved out to the platform:
//
//   carriageway   18.61 / 17.39   ->  18.85 / 17.09  ->  17.56 / 17.20
//   FOOTWAY       19.86 / 18.07   ->  42.42 / 23.43  ->  26.50 / 20.04
//
// The pavement is held to the CARRIAGEWAY rather than to a number of its own, because what it is for
// is that the two are one platform: a pavement that tilts twice as hard as the road beside it is on
// the batter, whatever the absolute figure is. One strip further out it may carry a little more, so
// the bar is a factor of two at the tail and a point of gradient at the median - both of which the
// disagreement fails on seed 413 (2.25x, +1.05 points) and both of which the pre-overhaul tree passes
// (1.07x, +0.59). Mutation tested by putting terrain.js's fade back to TERRAIN.roadEdge on a copy.
//
// The VERGE behind it is measured and printed and NOT asserted, and that is deliberate: the planted
// strip is outside GRADE.platform - it is the top of the batter by the earthworks' own definition -
// and benching the footway makes the batter steeper, because the same drop is given back over a
// shorter run. It went 19.69 / 17.10 -> 31.65 / 30.31 -> 35.24 / 33.47 at p99 and that is the price.
const fw=[],vg=[],cw=[]
let seen=0
const t0=Date.now()
for(const seed of SEEDS){
 const w=new World(seed)
 let li=NaN,lj=NaN
 // stream() keeps a 3 x 3 and evicts the rest, so it is asked once per chunk and not once per sample
 // (AUDIT.md, "Two traps for anybody writing a sweep")
 const visit=(x,y)=>{const i=Math.floor(x/B),j=Math.floor(y/B);if(i!==li||j!==lj){li=i;lj=j;w.stream(x,y,1)}}
 for(let i=-CORE;i<=CORE;i++)for(const vertical of [true,false]){
  for(let t=-CORE*B;t<=(CORE+1)*B;t+=STEP){
   const [x,y]=vertical?project(seed,i*B,t):project(seed,t,i*B)
   visit(x,y)
   if(w.surface(x,y)!=='road')continue
   const a=vertical?ground(seed,x+ARM,y):ground(seed,x,y+ARM)
   const b=vertical?ground(seed,x-ARM,y):ground(seed,x,y-ARM)
   const g=Math.abs(a-b)/(2*ARM)*100
   all.push(g);seen++
   if(SHORE.has(zone(seed,Math.floor(x/B),Math.floor(y/B))))sh.push(g)
   // the strips, one side at a time, each measured across itself (no crown out here to cancel)
   const at=o=>vertical?ground(seed,x+o,y):ground(seed,x,y+o)
   const K=TERRAIN.kerb,F=TERRAIN.footway,V=TERRAIN.verge
   for(const side of [1,-1]){
    cw.push(Math.abs(at(side*TERRAIN.roadEdge)-at(0))/TERRAIN.roadEdge*100)
    fw.push(Math.abs(at(side*(K+F))-at(side*K))/F*100)
    vg.push(Math.abs(at(side*(K+F+V))-at(side*(K+F)))/V*100)
   }
  }
 }
}
const pct=(a,q)=>{const s=Float64Array.from(a).sort();return s[Math.min(s.length-1,Math.max(0,Math.round(q*(s.length-1))))]}
const row=(n,a)=>console.log(n.padEnd(14)+String(a.length).padStart(7)+' samples   med '+pct(a,.5).toFixed(2)
 +'%  p75 '+pct(a,.75).toFixed(2)+'%  p90 '+pct(a,.9).toFixed(2)+'%  p99 '+pct(a,.99).toFixed(2)
 +'%  max '+pct(a,1).toFixed(1)+'%   over 6%: '+(100*a.filter(v=>v>6).length/a.length).toFixed(1)+'%')

console.log('=== crossfall: is the road level across its width? ===')
console.log('seeds '+SEEDS.join(', ')+' | every street line within '+CORE+' chunks of the origin, both ways, step '
 +STEP+' m | gradient taken '+ARM+' m either side of the centre line, so the crown cancels | '
 +((Date.now()-t0)/1000).toFixed(1)+' s')
row('all roads',all)
row('shore roads',sh)
console.log('budget (GEOGRAPHY.md): camber 1-2.5%. Held at the median, '+TIP+'% at p90 - a junction on a '
 +'slope cannot have both roads\' cambers and both their grades, so the tail is a junction, not a bug.')

assert(seen>8000,'only '+seen+' road samples - this check reached almost no road.')
assert(sh.length>500,'only '+sh.length+' shore road samples - the thing this check was written for is not in it.')
assert(pct(sh,.5)<=CAMBER,'the median shore street has '+pct(sh,.5).toFixed(2)+'% of cross slope, past '
 +'GEOGRAPHY.md\'s camber budget of '+CAMBER+'%. A waterfront street is BUILT into its bank, not draped over it: '
 +'at this tilt physics.js slopePush pushes the car into the water the whole way along.')
assert(pct(sh,.9)<=TIP,'a tenth of every shore street has more than '+pct(sh,.9).toFixed(2)+'% of cross slope '
 +'(limit '+TIP+'%). That is a road you slide off, not a road you drive along.')
assert(pct(all,.5)<=NET,'the median road in the world has '+pct(all,.5).toFixed(2)+'% of cross slope (limit '
 +NET+'%). Whatever has been done to the land, the strip the wheels are on is meant to be built level.')
// ===================================================== THE REST OF THE STREET SECTION
row('carriageway',cw)
row('footway',fw)
row('verge',vg)
console.log('the footway is part of the built platform (alignment.js GRADE.platform = '+TERRAIN.platform
 +' m) and is held to the carriageway beside it; the verge behind it is the top of the batter and is '
 +'measured, not asserted.')
assert(fw.length>16000,'only '+fw.length+' footway samples - the street section was barely looked at.')
// THE TAIL IS NOT THE STATISTIC HERE, and that is worth writing down rather than discovering twice:
// the 99th percentile of the footway is a cliff in every version of this world - 54.10% on the frozen
// pre-overhaul checkout against 63.98% with the disagreement and 48.61% now, all of them 2.1-2.2 times
// the carriageway beside them. Those samples are mountain and canyon streets where the land past the
// kerb really is a face. The MEDIAN and the p90 are what separate a pavement on the platform from a
// pavement on the batter, measured on the same sweep over seeds 413 and 4242:
//
//   footway minus carriageway    pre-overhaul   with the disagreement   with the fade at the platform
//     median                       +0.86 pts          +1.59                    +0.87
//     p90                          +0.70 pts          +9.68                    +4.13
//
// so both bars below are red on the tree as it was and green on the pre-overhaul one.
const fwMed=pct(fw,.5)-pct(cw,.5), fw90=pct(fw,.9)-pct(cw,.9)
console.log('footway against the carriageway beside it: median +'+fwMed.toFixed(2)+' points (limit 1.20), '
 +'p90 +'+fw90.toFixed(2)+' (limit 6.50), p99 '+(pct(fw,.99)/pct(cw,.99)).toFixed(2)
 +'x (printed, not asserted - it is the mountain streets)')
assert(fwMed<1.2,'the median pavement carries '+fwMed.toFixed(2)+' points more cross slope than the median '
 +'carriageway ('+pct(fw,.5).toFixed(2)+'% against '+pct(cw,.5).toFixed(2)+'%) - not a tail, the whole '
 +'network. The kerb, the footway and the carriageway are ONE built platform (city/alignment.js '
 +'GRADE.platform): a pavement tilting that much harder than the road is on the batter, which means '
 +'terrain.js and alignment.js have stopped agreeing about how wide a road is.')
assert(fw90<6.5,'a tenth of the pavement in the world carries '+fw90.toFixed(2)+' points more cross slope '
 +'than the carriageway beside it ('+pct(fw,.9).toFixed(2)+'% against '+pct(cw,.9).toFixed(2)+'%). Same '
 +'cause as the line above, seen on the shoulder of the distribution rather than at its middle.')
console.log('Crossfall: '+seen+' road samples, median '+pct(all,.5).toFixed(2)+'% across the whole network and '
 +pct(sh,.5).toFixed(2)+'% on the shore, p90 '+pct(sh,.9).toFixed(2)+'% on the shore.')
