// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {Traffic} from '../city/traffic.js'
import {car,move} from '../city/physics.js'
import {footPath,drawSites,remains,rollOver} from '../city/aftermath.js'
import {debrisStep} from '../city/destruction.js'
const g=new Getaway(()=>{},{seed:413,mode:'Cruise'}),w=g.world
w.stream(288,-192)
const block=()=>w.chunks.get('6,-4')
const pole=()=>block().items.find(o=>o.type==='signal'&&o.dir===0)
const o=pole()
Object.assign(g.p,{x:o.x,y:o.y-g.p.ext-g.p.r+.12,a:0,v:24,vx:0,vy:24,z:0})
g.collide(g.p,o)
assert(o.gone)
const patch=structuredClone(o.siteDamage)
const render=()=>{const boxes=[];drawSites(w,g.t,o,(...args)=>boxes.push(args));return boxes}
g.t=3
const before=render()
assert(before.length>=12)
w.stream(1900,1900)
assert(!block()&&!w.sites.size)
g.t=640;debrisStep(g)
for(let i=0;i<8300;i++)w.update({id:'extra'+i},{gone:true})
w.stream(288,-192)
assert(pole().gone)
assert.deepEqual(pole().siteDamage,patch)
assert.deepEqual(render(),before)
const a=car(1,'traffic','sedan',290.7,-222,0,12)
const ai=Object.create(Traffic.prototype)
ai.r=()=>.5;ai.g={cars:[a],players:[],world:w,t:0}
ai.route(a);a.preferred=13
let min=100,states=new Set()
for(let i=0;i<960&&a.y< -195;i++){
 ai.g.t=i/120
 if(i%12===0)ai.decide(a)
 states.add(a.state)
 move(a,a.ctrl,'road')
 if(Math.abs(a.y-o.y)<2.5)min=Math.min(min,o.x+patch.dx-a.x-a.p.w/2-patch.r)
}
assert(states.has('Avoiding debris')&&a.y>-195&&min>.2&&min<2)
let peak=0,prev=0
for(let k=-40;k<=40;k++){
 const d=footPath(w,o.x,o.y+k/10,1)?.dx||0
 assert(Math.abs(d-prev)<.1)
 if(!k)assert(d>.85)
 peak=Math.max(peak,d);prev=d
}
assert.equal(prev,0)
Object.assign(g.p,{x:o.x+patch.dx,y:o.y,v:9,springV:0,z:0})
rollOver(g,g.p)
const kick=g.p.springV
assert(kick<0)
rollOver(g,g.p)
assert.equal(kick,g.p.springV)
const kinds=new Set()
for(const b of w.chunks.values())for(const item of b.items){
 if(!['lamp','hydrant','stall'].includes(item.type)||kinds.has(item.type))continue
 w.break(item,g.t)
 assert.deepEqual(w.sites.get(item.id),remains(item,g.t))
 kinds.add(item.type)
}
assert(kinds.has('lamp')&&kinds.has('hydrant')&&kinds.has('stall'))
const count=w.sites.size
w.stream(0,0);w.stream(288,-192)
assert.equal(w.sites.size,count)
g.reset({seed:413})
assert.equal(g.world.sites.size,0)
console.log({min,peak,kinds})
