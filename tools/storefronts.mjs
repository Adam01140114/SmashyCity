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
g.world.stream(-24,-180)
const stores=g.world.chunks.get('-1,-4').items.filter(o=>o.shop)
q.car.v=0;g.eject(q,false)
for(const [name,kind] of [['IRIS FLOWERS','shop'],['EL SOL','diner']]){
 const o=stores.find(o=>o.shop.name===name)
 assert(o)
 assert.equal(openAt(o,18.4),kind==='diner')
 g.hour=23;g.enter(q,o);assert(!q.walker.inside)
 g.hour=12;g.enter(q,o);assert.equal(q.walker.inside.title,name)
 assert.equal(q.walker.inside.kind,kind)
 g.hour=23;g.leave(q);assert(!q.walker.inside)
}
console.log({names:names.size,kinds:kinds.size,night,services})
