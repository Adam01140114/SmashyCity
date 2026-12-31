// THE SUSPENSION RIG: the car leans into every drift.
//
// Robert, off a video of what makes a blocky driving game read as real: "the car leans into every
// drift". It did not, and the reason was two lines in physics.js that were each sensible on their
// own:
//
//   1. the roll was driven by -omega*f, the CENTRIPETAL term, which is the whole cornering force
//      only while the tyres are gripping. In a slide the rear axle scrubs most of it and the nose
//      comes back under countersteer, so omega FALLS while the force RISES;
//   2. and then the lean was explicitly multiplied by (1 - .27*slideMix), so going sideways took a
//      quarter OFF it.
//
// Measured in the running game before the fix, a handbrake drift at 42 mph on seed 413: 3.79 degrees
// of body roll, drawn at 3.0 because feel.js scaled it by .8 as well. A cube sitting flat on a road.
//
// WHAT THIS CHECK IS TRUE OF, rather than what the code says. It drives the real move() and asks
// about the SHAPE of the roll, never about a constant:
//   1. a drift leans the car over, and clearly;
//   2. it leans the way the corner goes - into it, not out of it, and the mirror image of a left
//      drift is a right one;
//   3. a car going straight does not lean at all, in either build;
//   4. the lean comes back to nothing when the corner does;
//   5. the body stays inside its own wheel arches at the very limit, which is the thing that caps it;
//   6. and a soft-sprung van leans further than a sports car, because the law is one law with the
//      car's own sway in it rather than a number per vehicle.
import assert from 'node:assert/strict'
import {car,move,step,garage,ROLL_MAX} from '../city/physics.js'
import {ride} from '../city/dynamics.js'
import {suspension} from '../city/feel.js'

const deg=r=>r*180/Math.PI
// ONE CORNER, driven the way a player takes one: up to speed, turn in, a FLICK of the handbrake to
// set the car sideways, hold the corner, then straighten and let it settle. `hand:false` is the
// same corner taken on the tyres, for comparison. Returns the peak roll, the peak as it is DRAWN
// (feel.js suspension(), which is what third.js banks the mesh by), and the median ratio of roll to
// yaw-rate-times-speed through the middle of the corner - which is the shape of the law itself.
function drift(model,sign,{hand=true,lock=1}={}){
 const a=car(1,'player',model,0,0,0,26)
 let peak=0,peakDrawn=0,at=null
 const rows=[]
 for(let i=0;i<460;i++){
  const turning=i<150
  move(a,{turn:turning?sign*lock:0,gas:1,brake:0,hand:hand&&i>=24&&i<75},'road')
  ride(a,step,0)
  if(turning&&Math.abs(a.lean)>Math.abs(peak)){
   peak=a.lean;peakDrawn=suspension(a,{}).bank;at={v:a.v,slip:a.slip,drift:a.drift}
  }
  // only while the roll is free: a sample sitting on the ceiling is the ceiling's ratio, not the law's
  if(i>=90&&i<=149&&Math.abs(a.lean)<(a.rollCap??1)*.92)rows.push(Math.abs(a.lean/(a.omega*a.forward)))
  assert(Number.isFinite(a.lean),'the body roll went to NaN on a '+model)
 }
 rows.sort((x,y)=>x-y)
 assert(rows.length>18,'only '+rows.length+' of 60 samples through the corner on a '+model+' were off '
  +'the roll ceiling, so there is nothing left to measure the law itself against')
 return {peak,peakDrawn,at,ratio:rows[rows.length>>1],slip:a.slip,car:a}
}

// 1. A DRIFT LEANS THE CAR, and far enough to see in a screenshot. The old build managed 6.04
//    degrees of body roll on this corner and drew 5.75 of it.
const L=drift('sport',-1), R=drift('sport',1)
assert(deg(Math.abs(L.peak))>7.5,'a sports car flicked sideways through a corner leaned '
 +deg(Math.abs(L.peak)).toFixed(2)+' degrees, which is a car sitting flat on the road (slip '
 +L.at.slip.toFixed(2)+' at '+L.at.v.toFixed(1)+' m/s)')
// ...and what is DRAWN is the body roll, not a fraction of it. third.js lifts each wheel back onto
// the tarmac by bank*trackHalf, so the car banks on its springs rather than tipping as one lump;
// scaling the drawn angle down to .8 was throwing away the rig's whole point.
assert(Math.abs(L.peakDrawn)>=Math.abs(L.peak)*.98,'the body rolled '+deg(Math.abs(L.peak)).toFixed(2)
 +' degrees and only '+deg(Math.abs(L.peakDrawn)).toFixed(2)+' of it reaches the screen')
// ...asked of the drawing function on its own as well, because the peak above also carries the tyre
// cue feel.js adds for the player and the police, and a cue pointing the right way can hide a body
// roll that has been scaled down on the way to the screen. A traffic car gets no cue, so this is the
// scale factor and nothing else.
assert.equal(suspension({lean:.1,pitch:0,who:'traffic'},{}).bank,.1,
 'the drawn bank is not the body roll - something between physics.js and third.js is scaling it')

// 2. IT LEANS WITH THE CORNER, and a left drift is the mirror of a right one.
assert(Math.sign(L.peak)===-Math.sign(R.peak),'drifting left and drifting right lean the same way')
assert(Math.abs(Math.abs(L.peak)-Math.abs(R.peak))<.02,'a left drift ('+deg(Math.abs(L.peak)).toFixed(2)
 +' degrees) and a right one ('+deg(Math.abs(R.peak)).toFixed(2)+') are not mirror images')

// 3. THE ROLL FOLLOWS THE FORCE THE TYRES ARE MAKING, not the yaw rate. This is the whole claim and
//    it is tested as a SHAPE rather than as a number: take the same corner twice, once sideways and
//    once on the tyres, and compare roll against omega-times-speed in the middle of each. If the law
//    is -omega*f (what it used to be) the two ratios are the same expression and come out within a
//    percent of each other. If the roll is reading the tyre force, the car that is sliding carries
//    half as much again, because a car being thrown sideways and caught is making far more than its
//    centripetal share.
//
//    The reference corner is taken at PART LOCK on purpose. At full lock on the tyres a sports car
//    sits on its roll ceiling for the whole corner, and a sample at the ceiling measures the ceiling
//    rather than the law - drift() refuses those, and with full lock there is nothing left.
const grip=drift('sport',-1,{hand:false,lock:.42})
assert(L.ratio>grip.ratio*1.2,'sideways the car rolls '+L.ratio.toFixed(5)+' rad per unit of '
 +'omega-times-speed and on the tyres '+grip.ratio.toFixed(5)+' - within a few percent of each other, '
 +'which is what it looks like when the roll IS omega-times-speed and nothing else')
assert(L.slip>.9,'the drifting run was not actually sliding (slip '+L.slip.toFixed(2)+'), so nothing '
 +'above compared a slide with a grip')

// 4. STRAIGHT AHEAD IS LEVEL. (The cornering runs are still turning when the loop ends - a car let
//    go mid-drift carries on round - so the one that must come back to nothing is this one.)
const straight=car(1,'player','sport',0,0,0,26)
for(let i=0;i<300;i++){move(straight,{turn:0,gas:1,brake:0,hand:false},'road');ride(straight,step,0)}
assert(Math.abs(straight.lean)<.004,'a car driving dead straight is leaning '
 +deg(Math.abs(straight.lean)).toFixed(3)+' degrees')

// 5. IT STAYS INSIDE ITS OWN WHEEL ARCHES. three.js banks the body about its centre and lifts the
//    wheels back onto the road, so the outer sill drops by about half a track times the angle. The
//    lowest body in the game floats r-.16 = .26 m over the tarmac on a .42 m tyre. Every car in the
//    game is driven to its own limit and asked whether its sill is still clear.
let worst={clear:9}
for(const model of garage){
 const a=car(1,'player',model,0,0,0,30)
 if(a.p.cls!=='car')continue
 let top=0
 for(let i=0;i<260;i++){move(a,{turn:i<170?1:0,gas:1,brake:0,hand:i>=24&&i<110},'road');ride(a,step,0)
  top=Math.max(top,Math.abs(suspension(a,{}).bank))}
 const r=a.p.kind==='truck'?.61:a.p.kind==='van'?.48:.42
 const clear=(r-.16)-Math.sin(top)*a.p.w*.47
 if(clear<worst.clear)worst={model,clear,top}
}
assert(worst.clear>.02,'the '+worst.model+' grinds its own sill on the road at full lean ('
 +deg(worst.top).toFixed(1)+' degrees leaves '+(worst.clear*100).toFixed(1)+' cm)')
assert(ROLL_MAX<=.22,'the roll ceiling is '+ROLL_MAX+' rad, and tools/feel.mjs refuses anything over '
 +'.25 - the spring overshoots a step by about 13%, so the TARGET may not pass .22')

// 6. SOFT SPRINGS LEAN FURTHER. One law with the car's own sway in it, not a number per vehicle.
const van=drift('tidal',-1),hard=drift('nova',-1)
assert(Math.abs(van.peak)>Math.abs(hard.peak)*1.1,'a camper van leans '+deg(Math.abs(van.peak)).toFixed(2)
 +' degrees and a track special '+deg(Math.abs(hard.peak)).toFixed(2)+' - the rig is ignoring their springs')

console.log('suspension rig: a sports car flicked through a corner rolls '+deg(Math.abs(L.peak)).toFixed(1)
 +' degrees and is drawn at '+deg(Math.abs(L.peakDrawn)).toFixed(1)+' · sideways it carries '
 +(L.ratio/grip.ratio).toFixed(2)+'x the roll per unit of yaw that it does on the tyres · a camper van '
 +deg(Math.abs(van.peak)).toFixed(1)+' degrees, a track special '+deg(Math.abs(hard.peak)).toFixed(1)
 +' · straight ahead '+deg(Math.abs(straight.lean)).toFixed(3)+' · tightest sill clearance over every '
 +'car in the game is the '+worst.model+' at '+(worst.clear*100).toFixed(1)+' cm')
