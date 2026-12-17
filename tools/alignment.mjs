import assert from 'node:assert/strict'
import {project,logical,lattice,roadDistance,trace} from '../city/alignment.js'
import {World,generate} from '../city/world.js'
import {grid,ground} from '../city/terrain.js'
import {Traffic} from '../city/traffic.js'
import {car} from '../city/physics.js'

let count=0,peak=0,drift=0,curves=0
for(let seed=1;seed<=24;seed++){
 const world=new World(seed)
 assert.equal(lattice(seed,0,0),null)
 for(let i=-6;i<=6;i++)for(let j=-5;j<=6;j++){
  if(!lattice(seed,i,j))continue
  const b=generate(seed,i,j)
  assert(b.aligned)
  const mesh=grid(seed,i,j)
  for(let k=0;k<=12;k++){
   const u=i*48,v=j*48+4*k,[x,y]=project(seed,u,v)
   const [X,Y]=logical(seed,x,y)
   assert(Math.hypot(X-u,Y-v)<.00005)
   assert(roadDistance(seed,x,y)<.00005)
   assert(Math.abs(ground(seed,x,y)-mesh[k*13])<.0001)
   assert.equal(mesh[k*13],grid(seed,i-1,j)[k*13+12])
   if(x!==u){
    drift=Math.max(drift,Math.abs(x-u))
    if(k>=2&&k<=10)assert.equal(world.surface(x,y),'road',JSON.stringify([seed,i,j,k,x,y,b.zone,world.at(x,y)?.over?.rb]))
    count++
   }
   // Sample both directions at the tire mesh spacing, including shared junctions.
   for(const f of [t=>project(seed,u,v+t)[0],t=>project(seed,u+4*k+t,j*48)[1]]){
    const acc=Math.abs(f(-4)+f(4)-2*f(0))*30**2/(4**2*9.81)
    peak=Math.max(acc,peak)
    if(acc>.005)curves++
   }
  }
 }
}
assert(count>1000&&curves>2000&&drift>1&&peak<.45)
const seed=413,world=new World(seed),ai=Object.assign(Object.create(Traffic.prototype),{g:{seed,world,t:1,hour:13,cars:[],players:[]}})
const [x,y]=project(seed,-192+2.7,153)
const a=car(1,'traffic','sedan',x,y,0,10)
ai.route(a);a.preferred=12;a.planned=true
const target=ai.civil(a),[lane]=logical(seed,target.x,target.y)
assert(Math.abs(lane+192-2.7)<.001)
const path=trace(seed,[[-192,96],[-192,240]])
assert(path.length>5&&path.some(([x])=>Math.abs(x+192)>.5))
console.log({samples:count,curves,drift,peakGat30:peak})
