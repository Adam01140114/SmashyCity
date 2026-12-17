import assert from 'node:assert/strict'
import {car,garage,move,setWet,step} from '../city/physics.js'
import {gearbox,ride} from '../city/dynamics.js'
import {tires} from '../city/tires.js'

// Signed body heading minus travel heading. No dependency on the smoke
// or skid intensity, which is deliberately filtered for the renderer.
function angle(a){
 const delta=a.a-Math.atan2(a.vx,a.vy)
 return Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI
}
function trial(model,mode='balanced',dir=1,speed=27){
 const a=car(1,'player',model,0,0,0,speed)
 const box={emit(){}}
 const tick=(turn,hand,gas=1)=>{
  a.ctrl={turn:dir*turn,gas,hand,brake:0}
  move(a,a.ctrl,'road')
  ride(a,step,0)
  box.shift-=step
  gearbox(box,a,step)
  assert(Number.isFinite(a.v+a.a+a.pitch+a.lean))
  return dir*angle(a)
 }
 // Turn in, pull the handbrake for 200 ms and compare the same entry.
 for(let i=0;i<48;i++)tick(1,i>=24)
 const entry=a.v,peak=dir*angle(a)
 let total=0,low=Infinity,high=-Infinity,exit90
 for(let i=0;i<240;i++){
  const turn=mode==='wide'?1:mode==='keys'?(i<12?-1:0):i<10?-.65:mode==='trim'?-.24:-.12
  const beta=tick(turn,false,mode==='partial'?.8:1)
  if(exit90==null&&dir*Math.atan2(a.vx,a.vy)>=Math.PI/2)exit90=a.v
  if(i>=120){
   total+=beta
   low=Math.min(low,beta)
   high=Math.max(high,beta)
  }
 }
 const exit=a.v
 // Opposite lock until aligned, then center. Require 250 ms in the
 // recovery band so a fleeting zero crossing doesn't count.
 let steady=0,catchTime
 for(let i=0;i<180;i++){
  const beta=tick(dir*angle(a)>4?-1:0,false)
  if(Math.abs(beta)<4)steady++
  else steady=0
  if(steady===30){catchTime=(i-28)*step;break}
 }
 return {entry,peak,held:total/120,low,high,exit,exit90,catchTime}
}
// One model-specific setup per garage slot, including the bike and tank.
assert.deepEqual(Object.keys(tires).sort(),[...garage].sort())
const dry={}
let slowest=0,trials=0
for(const wet of [0,1]){
 setWet(wet)
 for(const v of [18,27,36,43])for(const m of garage){
  const right=trial(m,'balanced',1,v),left=trial(m,'balanced',-1,v)
  assert(Math.abs(right.held-left.held)<1e-6&&Math.abs(right.exit-left.exit)<1e-6,m)
  assert(right.catchTime<=.32&&left.catchTime<=.32,m+' failed to straighten')
  slowest=Math.max(slowest,right.catchTime,left.catchTime)
  trials+=2
  if(!wet&&v===27)dry[m]=right
 }
}
setWet(0)
const good=dry.sport,bad=trial('sport','wide'),keys=trial('sport','keys')
assert(good.low>18&&good.high<26&&good.high-good.low<3)
assert(good.catchTime>=.1&&good.catchTime<=.24)
assert(keys.low>20&&keys.high<30,'a 100 ms key tap should catch and hold')
assert(trial('sport','trim').held<good.held-2)
assert(trial('sport','partial').held<good.held-5)
assert(bad.entry===good.entry&&bad.held>good.held+10)
assert(good.exit90>bad.exit90*1.2&&good.exit90>good.entry*.9)
assert(dry.thunder.low>28&&dry.thunder.catchTime>good.catchTime)
assert(dry.aurora.held>9&&dry.aurora.held<good.held-5)
assert(Math.abs(dry.mini.held)<3)
assert(Object.values(dry).filter(r=>r.low>10).length>=20)

// Acceleration, trail braking and roll feed back into steering. Test
// opposing load states at the same speed and steering input.
function turnIn(pitch){
 const a=car(1,'player','sport',0,0,0,27)
 a.pitch=pitch
 for(let k=0;k<12;k++)move(a,{turn:1,gas:0,brake:0},'road')
 return a.omega
}
assert(turnIn(-.08)>turnIn(.08)*1.08)
function launch(m){
 const a=car(1,'player',m,0,0)
 for(let k=0;k<120;k++)move(a,{turn:0,gas:1,brake:0},'road')
 return a.v/a.p.accel
}
assert(launch('lynx')>launch('rocket')*1.25)
console.log({trials,slowest,comet:good.held,thunder:dry.thunder.held,keys:keys.held,
 recovery:good.catchTime,balancedMph:good.exit90*2.23694,wideMph:bad.exit90*2.23694})
