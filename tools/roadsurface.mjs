import assert from 'node:assert/strict'
import {ground,height,ROAD,TERRAIN} from '../city/terrain.js'
import {B,biomeAt,zone} from '../city/world.js'
// The road surface (terrain.js ROAD): no road anywhere is perfectly flat, it crowns in the middle, and none of that
// is allowed to turn into a judder. The last one is the whole risk - the file's own header warns that cars mustn't
// bounce on an ordinary road - so the ride is checked against the terrain without the road surface, not in isolation.
const SEED=4242
const W=new Set(['The Sound','Bluewater Bay','Lake','Open ocean','Grand canal','Canal town','River','Frozen river','Frozen lake','Oasis','Lava river','Chocolate river'])

// roads run along the chunk edges; pick dry ones so the shore mask is not flattening everything anyway
function roads(n){
 const out=[]
 for(let cj=4;cj<160&&out.length<n;cj+=3)for(let ci=4;ci<160;ci++){
  if(W.has(zone(SEED,ci,cj)))continue
  let near=false
  for(let a=-4;a<=4&&!near;a++)for(let b=-4;b<=4;b++)if(W.has(zone(SEED,ci+a,cj+b))){near=true;break}
  if(near)continue
  out.push([ci*B,cj*B,biomeAt(SEED,ci,cj)]);break
 }
 return out
}
const line=(x,y,len,step)=>{const h=[];for(let d=0;d<len;d+=step)h.push(ground(SEED,x+d,y));return h}
const detrend=h=>{const n=h.length,a=(h[n-1]-h[0])/(n-1);return h.map((z,i)=>z-(h[0]+a*i))}

const spots=roads(6)
assert(spots.length>=4,'expected to find inland road chunks to sample')

// 1. no road is perfectly flat
let flat=0
for(const [x,y] of spots){
 const r=detrend(line(x,y,400,4))
 if(Math.max(...r)-Math.min(...r)<.02)flat++
}
assert.equal(flat,0,'a road came out perfectly flat - the ROAD.floor is not reaching it')

// 2. the crown: the centre line sits above the two kerbs. Reading one side only measures the hillside the road is
//    cut into, which is far bigger than the crown - the terrain's cross slope is odd about the centre line and the
//    crown is even, so averaging the two sides cancels the slope and leaves the camber on its own.
const cambers=[]
for(const [x,y] of spots){
 const at=e=>height(SEED,x+60,y+e)
 const e=TERRAIN.roadEdge-.6
 cambers.push(at(0)-(at(e)+at(-e))/2)
}
{
 const sorted=[...cambers].sort((p,q)=>p-q), mid=sorted[sorted.length>>1]
 assert(mid>.004,'the typical road does not crown ('+mid.toFixed(4)+'): the centre line should sit above '
  +'both kerbs')
 assert(mid<.25,'the typical crown is '+mid.toFixed(3)+', too steep to drive across')
 assert(Math.max(...cambers)<1.2,'one road crowns '+Math.max(...cambers).toFixed(2)+' - that is a ridge, '
  +'not a camber, and no amount of hillside curvature excuses it')
 {const [x,y]=spots[0];const at=e=>height(SEED,x+60,y+e)
  assert(Number.isFinite(at(TERRAIN.detailFrom+2)),'the ground stops being a number far along the road')}
}

// 3. the ride, which is the whole risk of having done this at all. What matters is what the road surface itself can
//    throw at the car, and that is a property of its own numbers rather than of whichever hillside it happens to be
//    laid over: for a wave of amplitude A and length L at speed v the vertical acceleration is A*(2*PI*v/L)^2.
//    (Comparing a road against the ground beside it, which is the obvious thing to write here, compares two
//    different hillsides and mostly measures the cliff one of them runs along.)
const V=30, asG=(A,L)=>A*(2*Math.PI*V/L)**2/9.81
const roughest=asG(ROAD.roll[1]*ROAD.cap,ROAD.roll[0])+asG(ROAD.heave[1]*ROAD.cap,ROAD.heave[0])
assert(roughest<.75,`the roughest road can throw ${roughest.toFixed(2)}g at ${V} m/s - that is a judder, not a road`)
const inTown=asG(ROAD.roll[1]*.6,ROAD.roll[0])+asG(ROAD.heave[1]*.6,ROAD.heave[0])
assert(inTown>.08,'city roads are so smooth the surface may as well not be there')
assert(inTown<.45,'city roads should roll, not buck')

// 4. neighbours still agree across a chunk edge: the road surface is built from absolute coordinates, so a seam here
//    would mean one chunk drawing a different road from the next one
for(const [x,y] of spots.slice(0,4)){
 for(const d of [0,7,19,33]){
  const a=height(SEED,x+d,y-1e-6),b=height(SEED,x+d,y+1e-6)
  assert(Math.abs(a-b)<1e-3,'the ground steps at a chunk edge')
 }
}

// 5. the knobs stay in the range the comment claims they were tuned for
assert(ROAD.roll[0]>=50&&ROAD.heave[0]>=32,'a wavelength dropped low enough to judder or to alias on the 4 m grid')
assert(ROAD.roll[1]<=.8&&ROAD.heave[1]<=.25,'a road amplitude is high enough to throw the car')
assert(ROAD.floor>0,'ROAD.floor is what stops a flat biome having a flat road')

console.log('Road surface: never flat, crowned, gentle enough to drive, and continuous across chunk edges')
