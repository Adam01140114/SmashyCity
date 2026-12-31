import assert from 'node:assert/strict'
import {car,garage,move,step,setWet,impulse} from '../city/physics.js'
import {gearbox,ride,wheelSpray} from '../city/dynamics.js'
import {chaseLead,profile} from '../city/feel.js'
const cmd=(turn=0,hand=false)=>({turn,hand,gas:1,brake:0})
function slide(model,sign){
 const a=car(1,'player',model,0,0,0,24)
 const samples=[]
 for(let i=0;i<300;i++){
  move(a,cmd(sign*(i<52?1:i<78?-.65:0),i>=18&&i<52),'road')
  ride(a,step,0)
  assert(Number.isFinite(a.lean+a.pitch+a.v))
  assert(Math.abs(a.lean)<.25&&Math.abs(a.pitch)<.19)
  if(i===11||i===51||i===77)samples.push({...a})
 }
 assert(a.slip<.05&&Math.abs(a.lean)<.01)
 return samples
}
for(const wet of [0,1]){
 setWet(wet)
 for(const model of garage.filter(m=>m!=='moto')){
  const l=slide(model,-1),r=slide(model,1)
  assert(Math.abs(l[2].x+r[2].x)<1e-6)
  assert(r[1].slip>.3)
 }
}
setWet(0)
const [initial,peak,catching]=slide('sport',1)
assert(initial.omega>.85&&catching.slip<.65)
assert(slide('thunder',1)[2].slip>catching.slip)
assert(profile(peak.p).tone>profile(car(2,'player','van',0,0).p).tone)
// A stand-in for the game: the effect pool and the world's decoration rng, which is what
// wheelSpray() draws on to decide whether to throw the extras (the lingering drift cloud, the
// spray off a wet road). A fixed 0.5 keeps this deterministic without turning any branch off.
const g={fx:[],decoration:()=>.5,spray(x,y){this.fx.push({x,y,vx:0,vy:0,vz:1})}}
wheelSpray(g,peak)
// THE TWO TYRE TRAILS come first and come from two different wheels - that is what is being tested
// here, not the total. Anything wheelSpray throws after them (the cloud a drift leaves standing in
// the road) is its own business and dynamics.js measures it.
assert(g.fx.length>=2,'a car sliding on tarmac threw '+g.fx.length+' puffs, so it is not laying a trail off each rear wheel')
assert(Math.hypot(g.fx[0].x-g.fx[1].x,g.fx[0].y-g.fx[1].y)>1)
const camera={}
assert(chaseLead(camera,peak,24,.05,false)>0)
assert.equal(chaseLead(camera,peak,24,.05,true),0)
const a=car(1,'player','sport',0,0),shifts=[]
const box={gear:1,rpm:900,shift:0,emit(k,e){shifts.push(e.up)}}
for(let i=0;i<1500;i++){
 move(a,i<1000?cmd():{gas:0,turn:0,brake:1,lock:true},'road')
 box.shift-=step;gearbox(box,a,step)
 assert(a.rev<=1&&Number.isFinite(a.rev))
}
assert(shifts.includes(true)&&shifts.includes(false)&&box.gear===1)
const b=car(2,'traffic','truck',0,0)
a.vy=20
impulse(a,b,{nx:0,ny:-1,x:0,y:1,speed:20,depth:0})
assert(Math.abs(a.vy*a.p.mass+b.vy*b.p.mass-20*a.p.mass)<.001)
assert(a.pitchV<0&&a.springV<0)
console.log('Dry and wet handling, steering recovery, tire trails, camera, transmission and momentum passed')
