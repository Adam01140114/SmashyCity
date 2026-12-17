// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {project} from '../city/alignment.js'
let worst=0
for(const [seed,i,j] of [[413,-2,5],[42,-3,6],[77,-2,0],[413,-6,-1],[42,-3,2]]){
 const g=new Getaway(()=>{},{seed,mode:'Cruise',density:1})
 const [x,y]=project(seed,i*48+2.7,j*48+24),a=g.p
 Object.assign(a,{x,y,a:0,v:0,vy:0,vx:0})
 g.cars=[a];g.world.stream(x,y);g.hour=17;g.t=5;g.inView=(u,v)=>Math.hypot(x-u,y-v)<48
 let wait=0,peak=0,close=new Set()
 for(let k=0;k<120*24;k++){
  g.step({lock:true})
  if(k%12||g.t<9)continue
  const near=g.cars.filter(c=>c.who==='traffic'&&c.v>2&&Math.hypot(c.x-x,c.y-y)<15)
  for(const c of near)close.add(c.id)
  wait=near.length?0:wait+1
  peak=Math.max(peak,wait)
 }
 console.log(seed,i,'near',close.size,'gap',peak/10)
 worst=Math.max(worst,peak)
}
assert(worst<100)
