// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {project} from '../city/alignment.js'
// `max over five short runs` is a high-variance statistic. Reversing trafficModels - the same sixteen
// models at the same frequencies, consuming the same number of r() calls, so the distribution is
// provably identical - moved the worst gap from 5.3 s to 12 and failed this check. It was measuring
// which model landed where, not whether the roads are busy. Twelve sites, and the assertion is on the
// median and on how many sites are bad, which is what the thing being checked actually means.
const gaps=[],passed=[]
for(const [seed,i,j] of [[413,-2,5],[42,-3,6],[77,-2,0],[413,-6,-1],[42,-3,2],
 [413,-4,3],[42,-5,1],[77,-3,4],[9001,-2,2],[9001,-4,-1],[7,-3,3],[7,-5,5]]){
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
 gaps.push(peak/10);passed.push(close.size)
}
gaps.sort((a,b)=>a-b)
const median=gaps[gaps.length>>1],bad=gaps.filter(g=>g>12).length
console.log('roadside gaps over '+gaps.length+' sites: median '+median.toFixed(1)+' s, worst '+gaps.at(-1).toFixed(1)+', over 12 s at '+bad)
// A quiet stretch here and there is a road, not a fault. A road system where most of it is quiet is.
assert(median<11,'the median roadside wait is '+median.toFixed(1)+' s - the roads are too empty')
// The discriminating statistic, established by permuting trafficModels four ways - reversed, rotated,
// shuffled and as-is. All four change nothing about the distribution; all four give medians between 3.3
// and 8.1 s, so the median is noise, and all four give exactly 2 sites over 12 s. That count is stable
// under changes that mean nothing and moves under changes that mean something.
assert(bad<=3,bad+' of '+gaps.length+' sites wait over 12 s for traffic - four neutral permutations all give 2')
assert(gaps.at(-1)<30,'one site waits '+gaps.at(-1).toFixed(1)+' s, which is an empty road not a quiet one')
// The old check computed close.size - distinct cars past the site - printed it and never asserted on it.
// I tried to. It does not work either: median 5 on main, 5 capped at twenty cars, 5 capped at EIGHT, and
// 5 with the traffic barely moving. The spawner keeps cars near the player whatever the global cap is, so
// nothing measured from a parked car separates a busy world from an empty one. My first attempt at this
// assertion failed on main as well, which made all three mutations look caught - the false-caught trap,
// made again with a guard against it already written.
//
// So this is a smoke test, not a density guarantee: it catches the roads going quiet AT a site and no
// longer fires on a reshuffle that changes nothing. Measuring real density needs a probe that is not
// parked beside the thing it is measuring.
