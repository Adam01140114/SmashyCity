import assert from 'node:assert/strict'
// what share of an ordinary car's road speed the police must manage at EVERY star, and the fewest
// cars the low stars may field
const KEEP_UP=.95, LOW_CARS=5
import {policeGearbox,sideways,pressureLine,chaseSpeed,PRESSURE_FROM} from '../city/pursuit.js'
import {car,move,step,setWet,units,roadLimit,autos,garage} from '../city/physics.js'
import {gearbox,ride} from '../city/dynamics.js'
import {Traffic,caps} from '../city/traffic.js'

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
// A COMMITTED OFFICER CAN STILL LOSE IT IN A HAIRPIN, and get it back. This was one scenario -
// level 4, 30 m/s, 160 degrees - and it spun there reliably while a chasing cruiser's goal speed
// was its car's STAT (a patrol: 30.8 m/s). Now that a cruiser is held to its ROAD LIMIT the same
// way the player's car is (pursuit.js chaseSpeed, 49.4 m/s at four stars), 30 m/s into that corner
// is no longer near the limit: it asks for more throttle, the power slide carries it, and it comes
// out tidy. Measured across the entry speeds, the loss of control is exactly where it was:
//
//   24 m/s  peak 70 deg, down to 5.0 m/s, recovers     <- still there
//   30 m/s  peak 25 deg                                <- the old scenario, now a stable window
//   36 m/s  peak 23 deg      42 m/s  peak 29 deg
//   48 m/s  peak 53 deg      54 m/s  peak 62 deg, recovers
//
// So the assertion sweeps rather than standing on one point, which is the stronger statement
// anyway: the model must be ABLE to lose the car and recover, not lose it at one speed.
const entries=[22,24,26,28,50,54,58]
const spins=entries.map(v=>chase(4,v,160)).filter(r=>r.peak>60&&r.low<9&&r.modes.has('Recover'))
assert(spins.length>0,'no entry speed from '+entries[0]+' to '+entries[entries.length-1]+
 ' m/s makes a committed officer lose the back end in a 160 degree corner and recover: '+
 entries.map(v=>{const r=chase(4,v,160);return v+'->'+r.peak.toFixed(0)+'deg'}).join(' '))
// and a nervous one is tamer at the speed that spins a committed one
const sv=entries[entries.findIndex(v=>{const r=chase(4,v,160);return r.peak>60&&r.low<9&&r.modes.has('Recover')})]
const spin=chase(4,sv,160),careful=chase(4,sv,160,.77)
assert(careful.peak<spin.peak,'a nervous officer ('+careful.peak.toFixed(0)+' deg) slides as far as a '
 +'committed one ('+spin.peak.toFixed(0)+' deg) at '+sv+' m/s - nerve has stopped mattering')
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

// ============ SOMEBODY CLOSES ON YOU, AND FROM WHICH STAR ============
//
// Robert: "also make it harder to get away from the cops ... these cops are just too easy right
// now". pressureLine is the ONLY code in the game that puts a cruiser on your rear quarter, and it
// began at five stars - so at one to four the police followed you, at whatever speed, and never
// once tried to do anything about it. More cars and more pace had both already been tried (the two
// long notes in city/pursuit.js) and the complaint survived both, which is what a missing BEHAVIOUR
// looks like from the outside. Three stars is where the chase is a chase, and where the roadblocks
// already start.
//
// Mutation-tested: putting PRESSURE_FROM back to 5 fails the second assertion.
assert(PRESSURE_FROM<=3,'nobody closes on the player until '+PRESSURE_FROM+' stars, so a chase below '
 +'that is cars following you about')
{
 const engages=level=>{
  const you=car(0,'player','sport',0,0,0,24)
  const unit=car(1,'police','patrol',2.4,-8,0,26)
  const w={level,cars:[unit,you],world:{clear:()=>true,surface:()=> 'road'}}
  const want={x:0,y:6,speed:34}
  const out=pressureLine(w,unit,you,want,11)
  return out!==want
 }
 for(let n=1;n<=10;n++)assert.equal(engages(n),n>=PRESSURE_FROM,'at '+n+' stars a cruiser eleven '
  +'metres off the rear quarter '+(engages(n)?'closed on the player':'did not close on the player')
  +', which is not what PRESSURE_FROM='+PRESSURE_FROM+' says')
 assert(engages(3),'at three stars nothing closes on the player')
 assert(!engages(2),'two stars is meant to be the level where they only follow')
}
let runs=0
for(const m of units)for(const wet of [0,1])for(const sign of [-1,1])for(const level of [1,2,3,4,5,6]){
 const result=chase(level,30,sign*160,.98,.13,m,wet)
 assert(Number.isFinite(result.gap))
 runs++
}
setWet(0)
// ---------------------------------------------------------------- can you just drive away from them?
// Robert, twice: "lets make the cops speed faster", and then "make the cops harder to avoid right now
// stars 1-3 are still way too easy". The second time he was describing arithmetic. At one star a
// cruiser chased at 42.5 m/s while an ORDINARY sedan does 49.8 - the player was 17% faster than the
// law, so escaping was holding the throttle down in a straight line and waiting. Two stars was 4.8 m/s
// slower than a sedan, three was 2.4, and only at four did the police match a mid car.
//
// A chase where the fleeing car is simply faster is not difficulty, it is a countdown. So: at every
// star the police have to be able to STAY WITH a mid-range car, and the quick cars are what a high
// star is for. This is the check that was missing both times he had to ask.
{
 const mid=roadLimit(autos['sedan'])
 const cop={p:autos['patrol']||autos['cruiser'],who:'police',nerve:.88}
 for(let L=1;L<=6;L++){
  const c=chaseSpeed(cop,L),share=c/mid
  assert(share>=KEEP_UP,'at '+L+' star'+(L>1?'s':'')+' the police chase at '+c.toFixed(1)+' m/s against '
   +'an ordinary sedan\'s '+mid.toFixed(1)+' - '+(share*100).toFixed(0)+'%, under the '+(KEEP_UP*100)
   +'% a chase needs. A player who is faster in a straight line does not have to drive, they have to '
   +'wait, and that is what "stars 1-3 are way too easy" means in numbers.')
 }
 for(let L=2;L<=6;L++)assert(chaseSpeed(cop,L)>chaseSpeed(cop,L-1),
  'the police at '+L+' stars are no faster than at '+(L-1)+': the stars have stopped meaning anything')
 // THE FASTEST CAR IN THE ROSTER, found rather than named. Naming one means the next car added can
 // quietly become the fastest and this stops meaning what it says.
 let quick=null
 for(const id of garage){const a=autos[id];if(!a||a.cls!=='car')continue
  if(!quick||roadLimit(a)>roadLimit(autos[quick]))quick=id}
 const fast=roadLimit(autos[quick])
 assert(chaseSpeed(cop,6)<fast,'at six stars the police chase at '+chaseSpeed(cop,6).toFixed(1)
  +' m/s and the quickest car in the game ('+quick+') does '+fast.toFixed(1)+'. That makes the chase '
  +'a timer: there is no driving that gets you out of it.')
 for(let L=1;L<=3;L++)assert(caps[L]>=LOW_CARS,'at '+L+' star'+(L>1?'s':'')+' the police may field '
  +caps[L]+' cars. Below '+LOW_CARS+' the low stars are one cruiser and an empty road.')
 console.log('pursuit: police keep up at every star - '+[1,2,3,4,5,6].map(L=>L+'star '
  +(100*chaseSpeed(cop,L)/mid).toFixed(0)+'%').join(', ')+' of a sedan, caps '+caps.slice(1).join('/'))
}

console.log({runs,slowGap:slow.gap,fastGap:wide.gap,spin:spin.peak,minSpeed:spin.low,careful:careful.peak})

// Use the cruiser's gearing only on a visible, receding straight.
const fastCar=car(0,'player','sport',0,36,0,46)
const cruiser=Object.assign(car(1,'police','patrol',0,0,0,36),{nerve:.85,role:'Lead'})
const road=Object.assign(Object.create(Traffic.prototype),{g:{
 t:5,level:1,players:[{car:fastCar}],nearest:()=>fastCar,
 world:{clear:()=>true,surface:()=> 'road'},cars:[fastCar,cruiser]
}})
// THE OPEN-ROAD BOOST IS STILL ONLY FOR A RECEDING STRAIGHT. This used to read
// `speed<=cruiser.p.speed` - at most the car's STAT, 35 m/s - because the base goal WAS that stat
// and the boost was the only thing that could lift it. The base is the car's road limit now
// (pursuit.js chaseSpeed), so an absolute of 35 is asserting the old design rather than this one.
// What it was really saying survives as a comparison: running away buys them speed, coming at
// them does not.
const away=road.chase(cruiser).speed
assert(away>44,'a cruiser on an open receding straight only asks for '+away.toFixed(1)+' m/s')
fastCar.vy=-46
const toward=road.chase(cruiser).speed
assert(toward<away-3,'a cruiser asks for '+toward.toFixed(1)+' m/s with the car coming AT it and '
 +away.toFixed(1)+' with it running - the open-road boost is not conditional at all')
assert(toward<=chaseSpeed(cruiser,1)+.01,'with the car coming at it a cruiser asks for '+
 toward.toFixed(1)+' m/s, past its level pace of '+chaseSpeed(cruiser,1).toFixed(1)+' - it is still boosted')
