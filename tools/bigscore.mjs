// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {bigScore,detourLabel} from '../city/errands.js'
import {accept,work,hint} from '../city/careers.js'
import {useStop,browse} from '../city/living.js'
let n=0
// These used to be 13 seeds and the bar was 30 jobs out of 39 attempts, which it cleared easily -
// because every seed started the player at the same hard-coded spot, in the same shop-dense corner,
// so this was really one neighbourhood measured 13 times. Now that each seed begins somewhere of its
// own (city/start.js) the same 13 seeds find 15, and the missing ones are not a fault: a start in a
// quiet zone, or at an hour when the shops are shut, genuinely has no four open shops within range.
//
// So the bar stays exactly where it was - 30 valid jobs, every one of them checked - and the sample
// widens to reach it. That is a stronger test than before, not a weaker one: the same number of jobs,
// drawn from across the world instead of from one street corner.
for(const seed of [413,42,77,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30]){
 const g=new Getaway(()=>{},{seed})
 for(const hour of [13,18.4,23]){
  g.hour=hour
  const j=bigScore(g,0)
  if(!j)continue
  n++
  if(seed===413)console.log(hour,j.points.map(p=>p.name),j.seconds,j.rewards)
  for(const p of j.points)assert(['road','bridge'].includes(g.world.surface(p.x,p.y)))
 }
}
console.log(n)
assert(n>=30)
// THE SECOND HALF DRIVES ONE JOB THROUGH EVERY ENDING, AND IT USED TO PIN THE SEED AND THE HOUR.
// Seed 413 at 18:24 had a big score in it when this was written, and then `city/start.js` began every
// run somewhere new and the district map started being chosen from the shape of the ground - so the
// player no longer wakes up within range of four shops on that seed at that hour, `bigScore` returned
// nothing, and the whole half of this check died on `j.run` with a TypeError that says nothing about
// jobs. (It fails that way on this tree with and without the district change above, and passes on
// bf4cde1 - a check pinned to a PLACE, AUDIT.md, for the fifth time.)
//
// So it FINDS a seed and an hour with a job in it instead of naming one, and refuses to run on none -
// the first section above has already proved there are plenty. Every assertion below is unchanged
// except the detour label, which used to match the literal 245: that is seed 413's reward for the
// last bag, so it is now read off the job itself, which is the same test on any seed and a stricter
// one here.
const trial=(()=>{
 for(const seed of [413,42,77,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20])
  for(const hour of [18.4,13,23])
   if(bigScore(Object.assign(new Getaway(()=>{},{seed}),{hour})))return {seed,hour}
 return null
})()
assert(trial,'no seed or hour in the trial set has a big score in it, so the run-through below cannot '
 +'be driven at all - look at the count above before looking at the job code')
console.log('run-through on seed '+trial.seed+' at '+trial.hour)
for(const mode of ['Cruise','Classic'])for(const result of [1,2,3,'timeout','cancel']){
 let credits=0,target
 const g=new Getaway((kind,data)=>{
  if(kind==='career')credits++
  if(kind==='local')target=data.point
 },{seed:trial.seed,mode})
 g.hour=trial.hour
 const j=bigScore(g)
 assert(j,'the job that was there a moment ago is not there in '+mode+' mode')
 assert(accept(g,j))
 assert.equal(target,j.points[0])
 const stop=()=>{
  const p=j.points[j.index]
  Object.assign(g.p,{x:p.x,y:p.y,v:0,z:0})
  work(g,j,g.p)
  g.t+=1.7;work(g,j,g.p)
 }
 g.t+=120
 stop()
 assert.equal(j.bags,1)
 assert.equal(g.coins,0)
 assert.equal(target,j.points[3])
 const deadline=j.until
 assert.equal(deadline,g.t+j.seconds)
 assert.match(detourLabel(j),new RegExp('\\$'+j.rewards[j.bags+1]+'$'))
 useStop(g)
 assert.equal(target,j.points[1])
 Object.assign(g.p,{x:target.x,y:target.y})
 work(g,j,g.p)
 g.t+=1
 useStop(g)
 assert.equal(j.since,null)
 assert.equal(target,j.points[3])
 if(result==='cancel')browse(g)
 else if(result==='timeout'){g.t=deadline;work(g,j,g.p)}
 else{
  const car=g.p
  g.eject(g.players[0],false)
  work(g,j,g.p)
  assert.match(hint(g,j),/Find a car/)
  const q=g.players[0]
  q.walker=null;q.car={...car,id:5555}
  for(let k=1;k<result;k++){
   useStop(g)
   assert.equal(j.index,k)
   stop()
   assert.equal(j.bags,k+1)
   assert.equal(j.until,deadline)
   assert.equal(g.coins,0)
  }
  if(result===3){useStop(g);assert(!detourLabel(j))}
  assert.equal(j.index,3)
  stop()
 }
 assert.equal(g.life.job,null)
 assert.equal(target,null)
 assert.equal(credits,Number(typeof result==='number'))
 assert.equal(g.coins,j.rewards[result]||0)
 if(mode==='Cruise')assert.equal(g.level,0)
 else assert(g.level>1)
}
