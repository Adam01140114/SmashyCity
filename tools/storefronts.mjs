// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {generate} from '../city/world.js'
import {openAt,shutter} from '../city/shops.js'
const names=new Set(),kinds=new Set()
let night=0,services=0
for(const seed of [413,42,77])for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
 const shops=()=>generate(seed,i,j).items.filter(o=>o.shop).map(o=>o.shop)
 const list=shops()
 if(!list.length)continue
 assert.deepEqual(shops(),list)
 for(const shop of list){
  const o={shop},{start,end}=shop
  names.add(shop.name);kinds.add(shop.kind)
  if(end===24){
   services++
   for(let h=0;h<24;h++){assert(openAt(o,h));assert.equal(shutter(o,h),0)}
   continue
  }
  if(end<start){night++;assert(openAt(o,0))}
  assert(!openAt(o,start-.1));assert(openAt(o,start));assert(!openAt(o,end))
  assert.equal(shutter(o,start+.0625),.5)
  assert.equal(shutter(o,end-.0625),.5)
  assert.equal(shutter(o,start+1),0);assert.equal(shutter(o,end+1),1)
 }
}
assert(names.size>=16&&kinds.size>=6&&night&&services)
const g=new Getaway(()=>{},{seed:413,mode:'Cruise'}),q=g.players[0]
// FIND A STREET WITH SHOPS ON IT, DO NOT NAME ONE. This used to walk into IRIS FLOWERS and EL SOL in
// chunk -1,-4 of seed 413. Both shops still exist (8,-2 and 7,-9) - what moved is the DISTRICT: the land
// is shaped first and the districts are chosen to suit it now, so -1,-4 came out as a construction site
// and `assert(o)` failed about a shop that had simply moved. A name and a chunk id are two coordinates,
// and a check pinned to a coordinate has a silent off switch (AUDIT.md). So: sweep outwards for a block
// that has both kinds of shop on it, and test the rule rather than the address.
const food=o=>['food','coffee'].includes(o.shop.kind)   // inside.js's own rule for which interior you get
let pair=null
for(let r=0;r<=12&&!pair;r++)for(let i=-r;i<=r&&!pair;i++)for(let j=-r;j<=r&&!pair;j++){
 if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
 const list=generate(413,i,j).items.filter(o=>o.shop&&o.shop.end!==24)
 const a=list.find(food),b=list.find(o=>!food(o))
 if(a&&b)pair={i,j,id:i+','+j}
}
assert(pair,'no block in 625 chunks of seed 413 has both a diner and a shop on it')
g.world.stream(pair.i*48+24,pair.j*48+24)
const stores=g.world.chunks.get(pair.id).items.filter(o=>o.shop&&o.shop.end!==24)
q.car.v=0;g.eject(q,false)
let entered=0
for(const o of [stores.find(o=>!food(o)),stores.find(food)]){
 assert(o,'the shop is in generate() but not in the streamed chunk '+pair.id)
 // a diner inside for a diner, a shop inside for everything else (city/inside.js), and the shop's own
 // hours decide whether the door opens - both read off the shop, so moving it cannot switch them off
 const kind=food(o)?'diner':'shop',name=o.shop.name
 const shut=(o.shop.end+1)%24,open=(o.shop.start+1)%24
 assert(!openAt(o,shut)&&openAt(o,open),name+' is open when it is shut')
 g.hour=shut;g.enter(q,o);assert(!q.walker.inside,'walked into '+name+' while it was shut')
 g.hour=open;g.enter(q,o);assert.equal(q.walker.inside.title,name)
 assert.equal(q.walker.inside.kind,kind)
 g.hour=shut;g.leave(q);assert(!q.walker.inside)
 entered++
}
assert.equal(entered,2)
console.log({names:names.size,kinds:kinds.size,night,services,block:pair.id})
