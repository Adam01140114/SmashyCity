import assert from 'node:assert/strict'
import {readFileSync} from 'fs'
import {car,move} from '../city/physics.js'

// Robert: "make all ramps go both ways, i dont like how one side is angled and the other side is flat".
//
// He is describing a wedge, which is what it was: a slope up one face and a sheer wall on the other.
// Hitting it from behind was running into a brick, and the code had to dress that up as a separate
// "kerb flick" branch so you got *something* rather than a dead stop.
//
// It is a hump now - rising from both ends to a ridge in the middle - so there is one rule instead of
// two: the surface is a tent, and you ride it whichever way you came at it.
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const game=readFileSync('city/game.js','utf8')
const models=readFileSync('city/models.js','utf8')

// --- the shape ------------------------------------------------------------------------------------------
const shape=models.slice(models.indexOf("}else if(t==='ramp'){"),models.indexOf("}else if(t==='dock'){"))
if(!shape)fail('the ramp model is gone')
if(!/const up=y=>h\*Math\.max\(0,1-Math\.abs\(y-peak\)\/\(l\/2\)\)/.test(shape))
 fail('the ramp surface is not a tent any more - it is a wedge again, flat on one side')
if(/m\.poly\('#954b37',2\.1,-2\.95,0,2\.1,2\.95,0,2\.1,2\.95,h\)/.test(shape))
 fail('the old wedge side panel is back: a right triangle with a vertical back face')
if(!/for\(const sgn of \[-1,1\]\)/.test(shape))
 fail('the chevrons are only painted on one approach, so one side still looks like the back of a ramp')

// --- the physics ------------------------------------------------------------------------------------------
const phys=game.slice(game.indexOf(' ramp(a,o){'),game.indexOf(' ramp(a,o){')+1400)
if(/a\.vy<-1\.5&&a\.z<o\.h\*\.8/.test(phys))
 fail('the kerb-flick branch is back - that only existed because the far side was a wall')
if(!/const at=y=>o\.h\*Math\.max\(0,1-Math\.abs\(y\)\/hl\)/.test(phys))
 fail('the physics does not use a tent surface, so it disagrees with the shape that is drawn')
if(!/if\(climb>0&&!\(a\.settle>0\)\)a\.vz=Math\.max\(a\.vz,climb\)/.test(phys))
 fail('nothing throws the car when the ground under it is rising')

// --- and it has to behave the same from both ends -----------------------------------------------------------
// drive a car at a ramp from each side and compare what it gets
const RAMP={x:0,y:0,w:6,l:8,h:2.2,type:'ramp',block:true}
const hump=y=>RAMP.h*Math.max(0,1-Math.abs(y)/(RAMP.l/2))
const run=dir=>{
 const a=car(1,'player','sedan',0,-dir*8,dir>0?0:Math.PI,22)
 a.vy=dir*22;a.vx=0
 let top=0,lifted=0
 for(let i=0;i<180;i++){
  // the ramp's own rule, applied the way game.js applies it
  const dy=a.y-RAMP.y, hl=RAMP.l/2
  if(Math.abs(dy)<=hl+a.ext){
   const nose=dy+Math.cos(a.a)*a.p.l*.32*Math.sign(a.vy||1)
   const surf=hump(Math.max(-hl,Math.min(hl,nose)))
   if(a.z<=surf+.6){
    a.z=Math.max(a.z,surf)
    const climb=-Math.sign(nose)*Math.abs(a.vy)*RAMP.h/hl
    if(climb>0)a.vz=Math.max(a.vz,climb)
   }
  }
  move(a,{turn:0,gas:1,brake:0},'road',1/120)
  top=Math.max(top,a.z);lifted=Math.max(lifted,a.vz)
 }
 return {top:+top.toFixed(2),lift:+lifted.toFixed(2)}
}
const north=run(1),south=run(-1)
if(north.lift<1)fail('coming from the south the ramp threw the car only '+north.lift+' m/s - it is not a ramp')
if(south.lift<1)fail('coming from the NORTH the ramp threw the car only '+south.lift+' m/s: that is the flat '
 +'side Robert is complaining about')
const gap=Math.abs(north.lift-south.lift)/Math.max(north.lift,south.lift)
if(gap>.25)fail('the two approaches differ by '+(gap*100).toFixed(0)+'%: '+north.lift+' m/s one way and '
 +south.lift+' the other. A ramp that works both ways has to work the SAME both ways.')

console.log('ramps: a tent in the model and the same tent in the physics · from the south '+north.lift
 +' m/s and '+north.top+' m up, from the north '+south.lift+' m/s and '+south.top+' m - within '
 +(gap*100).toFixed(0)+'%')
