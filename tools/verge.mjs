import assert from 'node:assert/strict'
import {World,B} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {project} from '../city/alignment.js'
import {roadside,vergeIn} from '../city/verge.js'

const EDGE=6.6
let lines=0,poles=0,posts=0,checked=0
const runs=[]
for(const seed of [1,413,9001]){
 const w=new World(seed)
 const line=new Map()
 for(let i=-7;i<=7;i++)for(let j=-4;j<=34;j++){
  w.stream(i*B,j*B,0)
  const b=w.at(i*B,j*B)
  if(!b)continue
  checked++
  const mine=b.items.filter(o=>o.type==='linepole')
  const mark=b.items.filter(o=>o.type==='markerpost')
  // Only the roadside gets any of it. A lake, a landmark or a town verge is left exactly as it was.
  if(!roadside(b)){
   assert.equal(mine.length+mark.length,0,'furniture appeared on a chunk with no country road: '+b.zone+' '+b.id)
   continue
  }
  if(!mine.length)continue
  lines++;poles+=mine.length;posts+=mark.length
  for(const o of mine){
   line.set(Math.round(o.x)+','+Math.round(o.y),o)
   // standing on the ground, clear of the carriageway, and not in the middle of the road
   assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a pole is not standing on the ground')
   assert(!['road','bridge'].includes(w.surface(o.x,o.y)),'a pole at '+o.x+','+o.y+' is standing in the carriageway')
   let near=false
   for(let d=1;d<=9&&!near;d++)for(const [sx,sy] of [[d,0],[-d,0],[0,d],[0,-d]])
    if(['road','bridge','gravel'].includes(w.surface(o.x+sx,o.y+sy)))near=true
   assert(near,'a pole at '+o.x+','+o.y+' is nowhere near a road')
   // and carrying a wire to somewhere real
   assert(Number.isFinite(o.nx+o.ny+o.nz+o.px+o.py+o.pz),'a pole carries no span either way')
   for(const [dx,dy,dz] of [[o.nx,o.ny,o.nz],[o.px,o.py,o.pz]]){
    const span=Math.hypot(dx,dy)
    assert(span>14&&span<34,'a half span is '+span.toFixed(1)+' m')
    assert(Math.abs(dz-(ground(seed,o.x+dx,o.y+dy)-o.g))<1e-6,'the wire does not reach the next pole\'s foot')
   }
   // the two halves run opposite ways down the same line. The road bends, so they are not exactly
   // opposite - measured worst case is 3.3 m over the 48 m between the two neighbours.
   assert(Math.hypot(o.nx+o.px,o.ny+o.py)<7,'a pole\'s two spans do not lie along one line')
  }
  for(const o of mark){
   assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a marker post is not standing on the ground')
   assert(o.block!==true,'marker posts must not be solid - you would bounce off the verge')
  }
  // poles on one side, posts on the other, or the road has a line down both verges and none of the kerb
  if(mine.length&&mark.length){
   const pm=mine.reduce((p,o)=>p+o.x,0)/mine.length, mm=mark.reduce((p,o)=>p+o.x,0)/mark.length
   const py=mine.reduce((p,o)=>p+o.y,0)/mine.length, my=mark.reduce((p,o)=>p+o.y,0)/mark.length
   assert(Math.hypot(pm-mm,py-my)>12,'the poles and the posts are down the same side of the road')
  }
 }
 // The line joins up across the chunk join: where a pole says the next one stands, one stands - and the
 // two agree exactly about where the wire between them runs. A run that ends just stops; what matters is
 // that the ones which do carry on are seamless, and that the world has long lines in it somewhere.
 let joined=0,longest=0
 for(const o of line.values()){
  const next=line.get(Math.round(o.x+o.nx)+','+Math.round(o.y+o.ny))
  if(!next)continue
  joined++
  assert(Math.hypot(next.px+o.nx,next.py+o.ny)<1e-6,'two poles disagree about where the wire between them runs')
  assert(Math.abs((next.g+next.pz)-o.g)<1e-6,'two poles disagree about the height of the wire between them')
 }
 // follow the wire from each pole and see how far it gets
 for(const start of line.values()){
  let n=1,o=start
  const seen=new Set()
  while(true){
   const key=Math.round(o.x+o.nx)+','+Math.round(o.y+o.ny)
   if(seen.has(key))break
   seen.add(key)
   const next=line.get(key)
   if(!next)break
   n++;o=next
  }
  longest=Math.max(longest,n)
 }
 runs.push(longest)
 assert(joined>=line.size*.4,'only '+joined+' of '+line.size+' poles reach the next one')
}
assert(Math.max(...runs)>=10,'the longest unbroken line is '+Math.max(...runs)+' poles - it should reach at least ten, about 240 m')
assert(lines>20,'only '+lines+' chunks got a line of poles across three worlds')
// Two a chunk nominally; a few are left out where a tree or a building stands on the spot.
assert(poles>lines*1.6,'the lines are too short: '+poles+' poles over '+lines+' chunks')
assert(posts>poles,'fewer marker posts than poles')
assert(lines<checked*.25,'the poles are everywhere ('+lines+' of '+checked+' chunks) - this is meant to be country roads')

// vergeIn takes nothing it should not, and is the same answer twice.
{
 const plain={i:0,j:0,x:0,y:0,rural:true,items:[],id:'0,0'}
 const town={i:0,j:0,x:0,y:0,rural:false,items:[],id:'0,0'}
 const lake={i:0,j:0,x:0,y:0,rural:true,lake:{},items:[],id:'0,0'}
 vergeIn(1,town,()=>0);assert.equal(town.items.length,0,'a town verge got country furniture')
 vergeIn(1,lake,()=>0);assert.equal(lake.items.length,0,'a lake got country furniture')
 vergeIn(1,plain,()=>0)
 assert(plain.items.length>0,'a plain country chunk got nothing')
 const again={i:0,j:0,x:0,y:0,rural:true,items:[],id:'0,0'}
 vergeIn(1,again,()=>0)
 assert.deepEqual(plain.items.map(o=>[o.type,o.x,o.y]),again.items.map(o=>[o.type,o.x,o.y]),'the same chunk came out different twice')
 // nothing lands on top of what was already there
 const busy={i:0,j:0,x:0,y:0,rural:true,id:'0,0',items:[{type:'house',x:9.2,y:6,w:8,l:8,h:5}]}
 vergeIn(1,busy,()=>0)
 assert(!busy.items.some(o=>o.type==='linepole'&&Math.abs(o.x-9.2)<4&&Math.abs(o.y-6)<4),'a pole was put through a house')
}
console.log('verge: '+lines+' lines of '+poles+' poles and '+posts+' marker posts, joined across chunks - ok')
