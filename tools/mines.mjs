// Driving over a mine.
//
// Robert: "make it so that when you drive over a mine, your car can sometimes flip in the air but it
// almost always lands back on its wheels. a car with full healht can survive 3 mines".
//
// TWO things, and the first is arithmetic he could feel without being able to see it. A mine is the
// one explosion you are guaranteed to be at the dead CENTRE of - you drove over it - so the distance
// falloff that softens every other blast does nothing for you. Every explosion in the game took 60 off
// a car at its centre, so a mine took exactly half your car and two of them killed you.
//
// The second is the flip, and the pleasing part is that the game already knew how to do it. A
// COMMITTED roll (dynamics.js ride) turns a whole 2*PI over a set time, so wherever it starts it
// finishes upright. "Almost always lands back on its wheels" is not luck or a righting force - it is
// a roll that is a whole number of turns. The "almost" is the rare half-turn, which lands on its roof.
import assert from 'assert'
import {readFileSync} from 'fs'
import {MINE_HURT} from '../city/chaos.js'
import {ride} from '../city/dynamics.js'
import {car} from '../city/physics.js'

const air=readFileSync(new URL('../city/air.js',import.meta.url),'utf8')
const chaos=readFileSync(new URL('../city/chaos.js',import.meta.url),'utf8')

// 1. three mines are survivable and four are not. Measured off the blast formula in air.js rather
//    than off a number repeated here, so changing the formula breaks this rather than sliding past it.
{
 const m=air.match(/const k=1-d\/R;a\.hp=Math\.max\(0,a\.hp-k\*(\w+)\)/)
 assert(m,'could not find the blast damage in air.js')
 assert(m[1]==='hurt','the blast still does a fixed amount to every car ('+m[1]+'), so a mine cannot '
  +'be softer than a tanker going up')
 const HP=100                                      // a car's full health
 // you drive over the mine, so d=0 and k=1: you take the whole of it
 const perMine=MINE_HURT
 assert(HP-3*perMine>0,'three mines take '+(3*perMine)+' of '+HP+' health - you do not survive three')
 assert(HP-4*perMine<=0,'four mines take only '+(4*perMine)+' of '+HP+' health - you survive four, and '
  +'three was supposed to be the limit')
 // and surviving three should be close, or "three" is not a limit, it is just a number
 const left=HP-3*perMine
 assert(left<=18,'you come out of the third mine on '+left+' health, which is not a near thing')
}

// 2. the mine actually passes its own damage, rather than the default applying anyway
{
 assert(/boom\(g,m\.x,m\.y,0,[\d.]+,MINE_HURT\)/.test(chaos),'the mine does not pass its own damage to '
  +'boom(), so it still takes the default off your car')
}

// 3. a committed roll lands upright. This is the whole mechanism behind "almost always lands back on
//    its wheels", so it is checked by running it rather than by reading it.
{
 const step=1/60
 for(const dir of [1,-1]){
  const a=car(1,'player','sport',0,0,0,24)
  Object.assign(a,{air:.2,z:3,vz:6,ctrl:{turn:0,hand:false},
   jump:{x:0,y:0,a:0,turn:0,rollDir:dir,elapsed:0,duration:.78,turns:1}})
  for(let i=0;i<120;i++)ride(a,step,0)
  assert(a.jump.rolled,'a committed roll never finished')
  // a whole turn, so the car is back where it started: upright
  const off=Math.abs(a.roll-dir*2*Math.PI)
  assert(off<.001,'after a full roll the car is '+off.toFixed(3)+' rad off upright, so it lands on its '
   +'side however the game dresses it up')
  assert(!a.flip,'a whole-turn roll put the car on its roof')
 }
}

// 4. and the "almost": a half-turn does NOT land upright, and the game knows it
{
 const step=1/60
 const a=car(1,'player','sport',0,0,0,24)
 Object.assign(a,{air:.2,z:3,vz:6,ctrl:{turn:0,hand:false},
  jump:{x:0,y:0,a:0,turn:0,rollDir:1,elapsed:0,duration:.78,turns:.5}})
 let peak=0
 for(let i=0;i<120;i++){ride(a,step,0);peak=Math.max(peak,Math.abs(a.roll))}
 assert(Math.abs(peak-Math.PI)<.001,'a half-turn roll turned '+peak.toFixed(3)+' rad, not half a turn')
 assert(a.flip>0,'the car came to rest half a turn over and the game thinks it is still on its wheels')
}

// 5. the mine throws you often enough to be a thing that happens, and rarely enough to be a surprise;
//    and when it does, it is overwhelmingly a whole turn
{
 const m=chaos.match(/const r=Math\.random\(\)\s*\n\s*if\(r<([\d.]+)&&/)
 assert(m,'the mine never rolls the car at all')
 const chance=+m[1]
 assert(chance>.15&&chance<.55,'a mine flips the car '+(chance*100).toFixed(0)+'% of the time, which '
  +'is either never worth seeing or no longer a surprise')
 const half=+(chaos.match(/turns:r<([\d.]+)\?\.5:1/)||[])[1]
 assert(half!==undefined&&!Number.isNaN(half),'every mine flip is a whole turn, so "ALMOST always '
  +'lands back on its wheels" is really "always"')
 const ofFlips=half/chance
 assert(ofFlips>.03&&ofFlips<.2,(ofFlips*100).toFixed(0)+'% of flips land on the roof - "almost '
  +'always lands back on its wheels" wants that rare but real')
}

console.log('mines: '+MINE_HURT+' damage each, so three leave you on '+(100-3*MINE_HURT)
 +' health and four do not; a mine throws the car into a roll '
 +(+chaos.match(/if\(r<([\d.]+)&&/)[1]*100).toFixed(0)+'% of the time, and '
 +(+(chaos.match(/turns:r<([\d.]+)\?\.5:1/)[1])/+chaos.match(/if\(r<([\d.]+)&&/)[1]*100).toFixed(0)
 +'% of those are the half-turn that lands on the roof')
