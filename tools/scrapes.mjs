// SPARKS, SPRAY AND LINGERING SMOKE - the three things a car throws that it did not throw before.
//
// Robert, off a video of what makes a blocky driving game read as real: "sparks, smoke, spray". The
// game had tyre smoke and an off-road dust plume and neither of the other two, and in each case the
// reason was the same shape: the only code that could have made them was gated on something the
// event does not have.
//
//   SPARKS   game.js damage() ignores a hit under 7.25 m/s of CLOSING speed, and a scrape has almost
//            none by definition. A car could be held against a crash barrier at 70 mph down a whole
//            street and the game drew nothing whatever.
//   SPRAY    the wet branch of wheelSpray() only ever fired when the car was already SLIDING, so
//            driving through a rainstorm in a straight line threw no water at all.
//   SMOKE    every tyre puff died in under three quarters of a second and went with the car, so a
//            long drift left a thin white dash on the tarmac and nothing standing behind it.
//
// Each of the three is driven here through the real functions and counted. All three are also
// wired to the one developer dial (city/tune.js `sparks`), and the last section holds that: at 0
// they stop, at 2 there are more, and NONE of the three may be the only one that listens.
import assert from 'node:assert/strict'
import {car,impulse,SCRAPE_FLOOR} from '../city/physics.js'
import {scrape,wheelSpray,FX_TICK} from '../city/dynamics.js'
import {SPARK_CUBE} from '../city/blast.js'
import {TUNE,setTune} from '../city/tune.js'

// A stand-in world: the shared effect pool and the decoration rng, which is all these touch. Pass a
// number for a FIXED draw (to pin a branch open or shut) or nothing for a repeatable stream - the
// emitters roll against their own probability, so a constant .1 says yes to every rate and makes
// "more at speed" unmeasurable.
const world=fixed=>{
 let seed=20261231
 return {fx:[],decoration:()=>fixed??((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),
  spray(x,y,col,n,size,smoke,z){for(let i=0;i<n;i++)this.fx.push({x,y,col,size,smoke,z,vx:0,vy:0,vz:0})}}
}

// ONE SECOND of a car's flank held against a wall at `speed`, in the body's own frame: the contact
// is re-made every physics step (120 Hz) and the effects tick runs at FX_TICK.
function grind(speed,{rate=1,along=true}={}){
 const g=world(.5),a=car(1,'player','sport',0,0,0,speed)
 const steps=Math.round(1/FX_TICK)
 let thrown=0
 for(let t=0;t<steps;t++){
  for(let i=0;i<120*FX_TICK;i++){
   a.vx=along?1.1:speed;a.vy=along?speed:1.1
   impulse(a,{x:1.4,y:0,w:4,l:400},{nx:1,ny:0,x:.9,y:t,speed:.5,depth:.08},Infinity)
  }
  thrown+=scrape(g,a,rate)
 }
 return {thrown,g}
}

// 1. GRINDING THROWS SPARKS, and a car creeping against a kerb does not.
const fast=grind(25)
assert(fast.thrown>40,'a second of grinding a car down a wall at 56 mph threw '+fast.thrown+' sparks')
assert(grind(SCRAPE_FLOOR*.6).thrown===0,'a car rubbing a kerb at walking pace is throwing sparks')
// harder is more
assert(grind(25).thrown>grind(SCRAPE_FLOOR+3).thrown,'a 56 mph grind throws no more than a 16 mph one')

// 2. THEY ARE SPARKS AND NOT FLAMES: every one comes out of the spark palette, they are small, and
//    none of them is flagged as smoke (a smoke particle GROWS as it ages in third.js, and a spark
//    that swells is a flare).
const sample=fast.g.fx
assert(sample.every(f=>SPARK_CUBE.includes(f.col)),'something in the shower is not a spark colour')
assert(new Set(sample.map(f=>f.col)).size>2,'the whole shower is one colour, so it has no heat in it')
assert(sample.every(f=>!f.smoke&&f.size<.2),'a spark is being drawn as a growing smoke puff')

// 3. A CONTACT IS SPENT ONCE. The rub is emptied rather than decayed, so a single clout is one
//    shower and a sustained grind is a continuous one - and nothing keeps throwing sparks after the
//    car has left the wall.
const once=world(.5),solo=car(1,'player','sport',0,0,0,25)
solo.vx=1.1;solo.vy=25
impulse(solo,{x:1.4,y:0,w:4,l:40},{nx:1,ny:0,x:.9,y:0,speed:.5,depth:.08},Infinity)
assert(scrape(once,solo,1)>0,'one hard contact threw nothing')
assert(scrape(once,solo,1)===0,'the same contact is still throwing sparks on the next tick')

// 4. A CAR IN THE AIR MAKES NO SPARKS off anything, because nothing is touching the road.
const flying=car(1,'player','sport',0,0,0,25);flying.vx=1.1;flying.vy=25;flying.air=.4
impulse(flying,{x:1.4,y:0,w:4,l:40},{nx:1,ny:0,x:.9,y:0,speed:.5,depth:.08},Infinity)
assert(scrape(world(.5),flying,1)===0,'a car flying through the air is grinding on something')

// 5. SPRAY: four wheels rolling fast on a wet road throw water, in a straight line, without sliding.
function rain(wet,v){
 const g=world(),a=car(1,'player','sport',0,0,0,v)
 Object.assign(a,{surface:'road',rainGrip:wet,slip:0,air:0,flip:0,v,forward:v})
 for(let t=0;t<40;t++)wheelSpray(g,a,1)
 return g.fx.length
}
assert(rain(1,26)>12,'a car at 58 mph through a rainstorm threw '+rain(1,26)+' puffs of water in two seconds')
assert(rain(0,26)===0,'a car on a dry road is throwing spray')
assert(rain(1,3)===0,'a car crawling at 7 mph is throwing a bow wave')
assert(rain(1,26)>rain(1,10),'spray does not grow with speed')

// 6. SMOKE THAT LINGERS. A drifting car leaves a puff standing in the road that outlives the ones
//    off its tyres several times over, and rain puts it out.
function slide(wet){
 const g=world(.05),a=car(1,'player','sport',0,0,0,24)
 Object.assign(a,{surface:'road',rainGrip:wet,slip:.95,air:0,flip:0,v:24,forward:24})
 wheelSpray(g,a,1)
 return g.fx
}
const puffs=slide(0)
const cloud=f=>f.smoke&&f.size>.5           // the thing left standing, as against the trails off the tyres
assert(puffs.length>2,'a drifting car threw only the two trails off its tyres and nothing behind it')
assert(puffs.some(cloud),'nothing a drift leaves behind is big enough to read as a cloud')
// In the rain it throws spray instead, so the test is that no CLOUD is left - not that nothing is.
assert(!slide(1).some(cloud),'a car drifting through heavy rain is still leaving smoke standing in the road')

// 7. ALL THREE ANSWER THE ONE DIAL. Robert's rule: a number a player might want to feel is a slider.
try{
 setTune('sparks',0)
 assert(grind(25).thrown===0,'turning the sparks dial to zero still throws sparks')
 assert(rain(1,26)===0,'turning the sparks dial to zero still throws spray')
 assert(!slide(0).some(cloud),'turning the sparks dial to zero still leaves smoke standing in the road')
 setTune('sparks',2)
 const twice=grind(25).thrown
 setTune('sparks',1)
 assert(twice>fast.thrown*1.5,'the dial at 2 threw '+twice+' sparks against '+fast.thrown+' at 1')
}finally{setTune('sparks',1)}
assert.equal(TUNE.sparks,1,'the dial was left somewhere other than its default')

console.log('sparks: a second of grinding a wall at 56 mph throws '+fast.thrown+' cubes in '
 +new Set(sample.map(f=>f.col)).size+' heats and a kerb at walking pace throws none · two seconds at '
 +'58 mph through a rainstorm throws '+rain(1,26)+' sheets of water and none on a dry road · a drift '
 +'leaves '+puffs.filter(cloud).length+' cloud(s) standing in the street, and none in the rain · all three stop '
 +'at sparks=0')
