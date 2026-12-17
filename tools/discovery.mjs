// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {hideouts} from '../city/world.js'
for(const seed of [413,41,1])for(const n of [3,4]){
const g=new Getaway(()=>{},{mode:'Cruise',seed,density:0})
const {i,j}=hideouts(seed).find(s=>s.n===n)
g.world.stream(i*48,j*48)
const b=g.world.chunks.get(i+','+j),o=b.items.find(o=>o.type==='ramp'),a=g.p
g.cars=[a];g.traffic.step=()=>{}
Object.assign(a,{x:o.x,y:o.y-10,v:21,vy:21,vx:0,a:0})
let pass=-1
for(let k=0;k<240&&a.y-o.y<56;k++){
g.step(a.y<o.y+3?{gas:1}:a.z>0?{}:{brake:1})
if(a.trial)pass=a.trial.passed
}
assert.equal(a.hp,100);assert(g.found.has("secret"+n));assert.equal(pass,n-2)
}
import {generate} from '../city/world.js'
import {secrets,explore,flight,launch} from '../city/discovery.js'
import {garage} from '../city/physics.js'
for(let seed=1;seed<=250;seed++){
 const list=hideouts(seed)
 assert.equal(new Set(list.map(s=>s.n)).size,5)
 for(const {n,i,j} of list){
  const b=generate(seed,i,j)
  assert.equal(b.secret.n,n)
  assert(!b.items.some(o=>o.block&&Math.abs(o.x-b.secret.x)<o.w/2+2&&Math.abs(o.y-b.secret.y)<19))
  if(n<2){
   const v=b.items.find(o=>o.type==='vehicle')
   assert(v.model===secrets[n].model&&garage.includes(v.model))
  }
 }
}
const g=new Getaway(()=>{},{mode:'Cruise',seed:413}),a=g.p
for(const {n,i,j} of hideouts(413)){
 g.world.stream(i*48,j*48)
 const b=g.world.chunks.get(i+','+j),before=g.coins
 Object.assign(a,{x:b.secret.x,y:b.secret.y,v:10})
 explore(g)
 if(n===2)assert.equal(g.coins,before)
 a.v=0;explore(g);explore(g)
 if(n<3)assert.equal(g.coins,before+secrets[n].cash)
 else{
  const r=b.items.find(o=>o.type==='ramp')
  launch(g,a,r);a.y=r.y+12;a.z=0;flight(g,a,0,false)
  assert(!a.trial)
  launch(g,a,r);a.z=2;a.x=r.x+4;flight(g,a,0,false)
  assert(!a.trial);a.z=0
  assert.equal(g.coins,before)
 }
}
console.log('250 seeds, six clean jumps, missed gates and one-time rewards passed')
