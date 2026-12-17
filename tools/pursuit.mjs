import assert from 'node:assert/strict'
import {policeGearbox,sideways,pressureLine} from '../city/pursuit.js'
import {car,move,step,setWet,units} from '../city/physics.js'
import {gearbox,ride} from '../city/dynamics.js'
import {Traffic} from '../city/traffic.js'

// Open skid pad, no contacts. The target has just taken a turn and the
// officer is ten metres back. Replay the controls in a player car too.
function chase(level,speed,deg,nerve=.98,react=.13,model='patrol',wet=0){
 setWet(wet)
 const p=car(0,'player','sport',0,4,deg*Math.PI/180,18)
 const a=car(1,'police',model,0,-6,0,speed)
 const replay=car(2,'player',model,0,-6,0,speed)
 const box={gear:1,rpm:900,shift:0,emit(){}}
 Object.assign(a,{nerve,react,role:'Lead',last:{x:0,y:4},seen:0})
 const g={t:0,p,level,players:[{car:p}],nearest:()=>p,world:{clear:()=>true,surface:()=> 'road'},cars:[p,a]}
 const ai=Object.assign(Object.create(Traffic.prototype),{g,r:()=>.5})
 let peak=0,low=speed,maxY=0,beta=0
 const modes=new Set()
 for(let i=0;i<360;i++){
  g.t=i*step
  if((a.think-=step)<=0){ai.decide(a);a.think=react;modes.add(a.maneuver)}
  for(const b of [a,replay]){
   b.ctrl={...a.ctrl}
   move(b,b.ctrl,'road')
   ride(b,step,0)
  }
  policeGearbox(a,step)
  box.shift-=step;gearbox(box,replay,step)
  assert(Math.hypot(a.x-replay.x,a.y-replay.y,a.a-replay.a,a.v-replay.v)<1e-8,model)
  assert.equal(a.spin,0,'no scripted angular impulse')
  p.x+=p.vx*step;p.y+=p.vy*step
  beta=Math.abs(Math.atan2(a.vy*Math.sin(a.a)-a.vx*Math.cos(a.a),a.forward))*180/Math.PI
  if(a.v>4)peak=Math.max(peak,beta)
  if(i<200){low=Math.min(low,a.v);maxY=Math.max(maxY,a.y)}
 }
 return {peak,low,maxY,gap:Math.hypot(p.x-a.x,p.y-a.y),beta,modes}
}
const wide=chase(4,30,90),slow=chase(4,18,90)
assert(wide.maxY>slow.maxY+6&&wide.gap>slow.gap+6)
assert(wide.peak>25&&wide.beta<5&&wide.modes.has('Catch'))
const spin=chase(4,30,160),careful=chase(4,30,160,.77)
assert(spin.peak>90&&spin.low<5&&spin.modes.has('Recover'))
assert(careful.peak<50&&careful.low>9)
for(const [i,name] of ['Follow','Trail brake','Pivot','Power slide','Quarter'].entries())
 assert(chase(i+1,30,90).modes.has(name),name)

// At maximum heat an officer leaves space for the first driver, then
// closes up when that car loses control. No new unit is spawned.
const p=car(0,'player','sport',0,0,0,22)
const lead=car(1,'police','patrol',0,-7,0,24)
const wing=car(2,'police','chase',2,-19,0,25)
const g={level:6,cars:[lead,wing,p],world:{clear:()=>true,surface:()=> 'road'}}
const target={x:0,y:5,speed:36}
const cover=pressureLine(g,wing,p,target,19)
assert(wing.line==='Cover'&&cover.y<lead.y)
lead.tireAngle=1.3
assert(sideways(lead))
const push=pressureLine(g,wing,p,target,19)
assert(wing.line==='Quarter'&&push.y>lead.y&&push.speed>cover.speed)
g.world.clear=()=>false
assert.equal(pressureLine(g,wing,p,target,19),target)
let runs=0
for(const m of units)for(const wet of [0,1])for(const sign of [-1,1])for(const level of [1,2,3,4,5,6]){
 const result=chase(level,30,sign*160,.98,.13,m,wet)
 assert(Number.isFinite(result.gap))
 runs++
}
setWet(0)
console.log({runs,slowGap:slow.gap,fastGap:wide.gap,spin:spin.peak,minSpeed:spin.low,careful:careful.peak})

// Use the cruiser's gearing only on a visible, receding straight.
const fastCar=car(0,'player','sport',0,36,0,46)
const cruiser=Object.assign(car(1,'police','patrol',0,0,0,36),{nerve:.85,role:'Lead'})
const road=Object.assign(Object.create(Traffic.prototype),{g:{
 t:5,level:1,players:[{car:fastCar}],nearest:()=>fastCar,
 world:{clear:()=>true,surface:()=> 'road'},cars:[fastCar,cruiser]
}})
assert(road.chase(cruiser).speed>44)
fastCar.vy=-46
assert(road.chase(cruiser).speed<=cruiser.p.speed)
