// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
const {expedition,freightStep,freightHint}=await import('../city/freight.js')
const {massif}=await import('../city/mountain.js')
const {ridgeI}=await import('../city/outdoors.js')
const {ground}=await import('../city/terrain.js')
const {car,move,step}=await import('../city/physics.js')
function trial(model,surface){
 const a=car(1,'player',model,0,0)
 for(let k=0;k<360;k++)move(a,{gas:1,turn:0,brake:0},surface)
 const b=car(2,'player',model,0,0,0,15)
 for(let k=0;k<1200&&b.v>.3;k++)move(b,{gas:0,turn:0,brake:1,lock:true},surface)
 const c=car(3,'player',model,0,0,0,15)
 for(let k=0;k<90;k++)move(c,{gas:1,turn:.45,brake:0},surface)
 return {mph:Math.round(a.v*2.237),stop:+b.y.toFixed(2),slide:+c.drift.toFixed(2)}
}
for(const model of ['sport','pickup']){
 const data=Object.fromEntries(['road','gravel','mud','rock','dirt','ford'].map(s=>[s,trial(model,s)]))
 console.log(model,data)
 assert(data.rock.stop>data.gravel.stop&&data.gravel.stop>data.road.stop)
 assert(data.dirt.slide>data.gravel.slide&&data.mud.mph<data.dirt.mph)
 assert(data.ford.mph<data.gravel.mph)
}
assert(trial('pickup','mud').mph>trial('sport','mud').mph*1.5)
const {Nav}=await import('../city/nav.js')
for(const seed of [413,1,2,3])checkRoute(seed)
function checkRoute(seed){
 const g=new Getaway(()=>{},{seed}),i=ridgeI(g.seed),M=massif(g.seed,i,6)
 g.world.stream(i*48+72,288,4)
 const surf=(x,y)=>g.world.surface(x,y)
 assert.deepEqual(new Set(M.pts.map(([x,y])=>surf(x,y))),new Set(['rock','gravel','dirt']))
 for(const peak of [false,true]){
  expedition(g,peak)
  const j=g.life.job
  const before=g.coins
  if(!peak)assert.deepEqual(j.points.slice(0,4).map(p=>surf(p.x,p.y)),['gravel','mud','ford','dirt'])
  for(const p of j.points){
   Object.assign(g.p,{x:p.x,y:p.y,v:0})
   if(!j.index||j.index===j.points.length-1){
    g.p.v=8;const at=j.index
    freightStep(g,j,g.p);assert.equal(j.index,at);assert.equal(g.life.job,j)
    g.p.v=0
   }
   freightStep(g,j,g.p)
   if(j.index===1){
    const nav=new Nav(),q=j.points[1]
    nav.add(q.x,q.y,q.name);nav.update(g,g.p,1)
    assert.equal(nav.next,'');assert(nav.route.length>=2)
    g.t+=600;g.p.hp-=10
    freightStep(g,j,g.p);g.p.hp+=10;freightStep(g,j,g.p)
    assert.equal(j.health,80);assert(freightHint(g,j).includes('$'))
   }
  }
  assert.equal(g.life.job,null)
  assert.equal(g.coins-before,peak?236:95)
 }
 let steep=0,launch
 for(let k=1;k<M.pts.length;k++){
  const [x,y]=M.pts[k-1],[u,v]=M.pts[k]
  const grade=(ground(g.seed,u,v)-ground(g.seed,x,y))/(M.L[k]-M.L[k-1])
  if(grade>steep){steep=grade;launch=[x,y,Math.atan2(u-x,v-y)]}
 }
 const truck=car(4,'player','pickup',...launch)
 for(let k=0;k<120;k++){
  move(truck,{gas:1,turn:0,brake:0},surf(truck.x,truck.y))
  g.terrain(truck,step)
 }
 assert(truck.forward>4&&steep>.15)
 console.log({steep,v:truck.v,advance:Math.hypot(truck.x-launch[0],truck.y-launch[1])})
 // Drive between markers using the live terrain, steering and tyre model.
 for(const peak of [false,true]){
  expedition(g,peak)
  const j=g.life.job,p=j.points[0],a=car(9,'player','pickup',p.x,p.y,peak?Math.PI/2:0)
  g.cars.push(a)
  for(let tick=0;tick<24000&&g.life.job;tick++){
   const q=j.points[j.index],dx=q.x-a.x,dy=q.y-a.y,d=Math.hypot(dx,dy)
   const delta=Math.atan2(dx,dy)-a.a,err=Math.atan2(Math.sin(delta),Math.cos(delta))
   const target=!j.index?0:j.index===j.points.length-1?Math.min(6,d*.86):Math.max(3.8,10-6*Math.abs(err))
   const cmd={gas:Math.min(1,Math.max(0,(target-a.v)*.45)),turn:Math.max(-1,Math.min(1,err*1.8)),brake:a.v>target+.25?.53:0,lock:true}
   move(a,cmd,surf(a.x,a.y));g.terrain(a,step)
   if(tick%12===0)for(const o of g.world.near(a.x,a.y,5))if(o.block)assert(Math.abs(o.x-a.x)>=o.w/2+1||Math.abs(o.y-a.y)>=o.l/2+1,o.type+' near gate '+j.index)
   g.t+=step
   freightStep(g,j,a)
  }
  console.log({peak,index:j.index,x:a.x,y:a.y,health:j.health})
  assert.equal(g.life.job,null)
 }
}
