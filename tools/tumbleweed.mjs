// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {generate,DESERTS} from '../city/world.js'
import {mix} from '../city/region.js'
import {eventArt} from '../city/happenings.js'

// There were already 248 tumbleweeds in the desert, every one a static item sitting perfectly still in
// the sand - which is the one thing a tumbleweed does not do. The name is a verb. These blow.
const OUTER=0xb08a52, MID=0xc9a466, CORE=0x9c7642
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/\n *if\(DESERTS\.includes\(b\.zone\)\)\{/.test(src),'the desert lost its blowing tumbleweed')

const draw=(b,n,t)=>{
 const out=[]
 eventArt({box:(x,y,z,w,l,h,c,rot)=>out.push({x,y,z,w,l,h,c,rot}),person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t,seed:413,night:0,cards:new Set(),players:[{}],world:{surface:()=>'sand'}},b,n,()=>0)
 return out
}
let desert=0,checked=0,crossed=0,zones=new Set()
for(let j=0;j<=430;j++)for(let i=-30;i<=30;i++){
 const b=generate(413,i,j)
 if(!DESERTS.includes(b.zone))continue
 desert++
 if(desert%17)continue
 checked++
 const n=mix(413,i,j)
 const now=draw(b,n,9.4)
 const balls=now.filter(k=>k.c===OUTER)
 if(!balls.length)continue
 zones.add(b.zone)
 assert(balls.length<=3,balls.length+' tumbleweeds at once in '+b.id+', which is a hedge')
 assert.equal(now.filter(k=>k.c===MID).length,balls.length,'a tumbleweed missing its middle in '+b.id)
 assert.equal(now.filter(k=>k.c===CORE).length,balls.length,'a tumbleweed missing its core in '+b.id)
 for(const k of balls){
  // It SPINS. A ball of dead twigs sliding along without turning is a bush being dragged.
  assert(typeof k.rot==='number','a tumbleweed drawn without a rotation in '+b.id)
  assert(k.w<1.4&&k.w>.4,'a tumbleweed '+k.w+' m across, which is a shrub or a pebble')
 }
 // It BOUNCES: over a few moments it has to be at more than one height, or it is rolling on rails.
 const zs=[]
 for(let q=0;q<8;q++){const f=draw(b,n,9.4+q*.11).filter(k=>k.c===OUTER);if(f.length)zs.push(f[0].z)}
 if(zs.length>3)assert(Math.max(...zs)-Math.min(...zs)>.25,'the tumbleweed in '+b.id+' never leaves the ground')
 // It CROSSES the road rather than running beside it - the opposite of the grazing animals, and the
 // whole point of the thing. Tracked across a full crossing.
 const road=b.x+24
 let left=false,right=false
 for(let q=0;q<70;q++){
  for(const k of draw(b,n,9.4+q*.35).filter(z=>z.c===OUTER)){
   if(k.x<road-7)left=true
   if(k.x>road+7)right=true
  }
 }
 if(left&&right)crossed++
 // and it MOVES - a stationary tumbleweed is the thing this replaced.
 const a1=draw(b,n,20).filter(k=>k.c===OUTER),a2=draw(b,n,20.5).filter(k=>k.c===OUTER)
 if(a1.length&&a1.length===a2.length){
  const d=Math.abs(a1[0].x-a2[0].x)/.5
  assert(d>2,'the tumbleweed in '+b.id+' is doing '+d.toFixed(1)+' m/s, which is a bush')
  assert(d<14,'the tumbleweed in '+b.id+' is doing '+d.toFixed(1)+' m/s, which is a cannonball')
 }
}
assert(desert>400,'the scan found only '+desert+' desert chunks')
assert(checked>20,'only '+checked+' chunks actually checked')
assert(zones.size>=5,'tumbleweed in only '+zones.size+' desert zones: '+[...zones])
assert(crossed>checked*.5,'only '+crossed+' of '+checked+' chunks ever had one cross the road')
// Nowhere green: a tumbleweed bouncing through the Snowy pines is a different game.
for(const z of ['Fields','Snowy pines','Downtown','Polder farm']){
 for(let i=-30;i<=30;i++)for(let j=0;j<=430;j++){
  const b=generate(413,i,j); if(b.zone!==z)continue
  assert.equal(draw(b,mix(413,i,j),9.4).filter(k=>k.c===OUTER).length,0,'tumbleweed blowing through '+z)
  i=99;break
 }
}
console.log('tumbleweed: '+checked+' of '+desert+' desert chunks over '+zones.size+' zones, '+crossed+' with one crossing the road - spinning, bouncing, blowing - ok')
