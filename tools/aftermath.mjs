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
import {generate,B} from '../city/world.js'
const g=new Getaway(()=>{},{seed:413,mode:'Cruise'}),w=g.world
// FIND THE SIGNAL, DO NOT ASSUME WHICH CHUNK HOLDS ONE. This check used to name chunk 6,-4, which held
// the police HQ block on seed 413 and its four signals. Which district stands on which chunk is decided
// by the shape of the land now (world.js suit/HOME), so 6,-4 came out as pine forest and the check died
// on `o.x` of undefined - while the world had MORE signals than before, not fewer (96 against 52 over
// the same 441 chunks). A check pinned to a coordinate is a check with a silent off switch: AUDIT.md.
let at=null
for(let r=0;r<=12&&!at;r++)for(let i=-r;i<=r&&!at;i++)for(let j=-r;j<=r&&!at;j++){
 if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
 if(generate(413,i,j).items.some(o=>o.type==='signal'&&o.dir===0))at={i,j,id:i+','+j}
}
assert(at,'no traffic signal in 625 chunks of seed 413 - signals are gone, not moved')
w.stream(at.i*B+B/2,at.j*B+B/2)
const block=()=>w.chunks.get(at.id)
const pole=()=>block().items.find(o=>o.type==='signal'&&o.dir===0)
const o=pole()
assert(o,'the signal is in generate() but not in the streamed chunk '+at.id)
// the junction the signal stands at, on the 48 m street grid - the check's own anchor, derived from the
// pole rather than typed in, so it follows the pole wherever the districts put it
const JX=Math.round(o.x/B)*B,JY=Math.round(o.y/B)*B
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
w.stream(at.i*B+B/2,at.j*B+B/2)
assert(pole().gone)
assert.deepEqual(pole().siteDamage,patch)
assert.deepEqual(render(),before)
const a=car(1,'traffic','sedan',JX+2.7,JY-30,0,12)
const ai=Object.create(Traffic.prototype)
ai.r=()=>.5;ai.g={cars:[a],players:[],world:w,t:0}
ai.route(a);a.preferred=13
let min=100,states=new Set()
for(let i=0;i<960&&a.y<JY-3;i++){
 ai.g.t=i/120
 if(i%12===0)ai.decide(a)
 states.add(a.state)
 move(a,a.ctrl,'road')
 if(Math.abs(a.y-o.y)<2.5)min=Math.min(min,o.x+patch.dx-a.x-a.p.w/2-patch.r)
}
assert(states.has('Avoiding debris')&&a.y>JY-3&&min>.2&&min<2)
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
w.stream(0,0);w.stream(at.i*B+B/2,at.j*B+B/2)
assert.equal(w.sites.size,count)
g.reset({seed:413})
assert.equal(g.world.sites.size,0)
console.log({min,peak,kinds})
