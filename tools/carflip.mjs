// THE CRASH RIG: hit a car hard in the side and it goes over.
//
// Robert, off a video of what makes a blocky driving game read as real: "hit a cop car and it flips".
// The machinery for it had been in physics.js impulse() all along - the launch, the barrel roll, the
// landing - behind a threshold of 24 m/s on the struck car's OWN sideways speed change. Driven here
// before the fix, a player's car hitting a stationary patrol car square on the flank produced:
//
//    18 mph -> 4.2 m/s      45 mph -> 10.8      72 mph -> 17.7      89 mph -> 22.1
//
// 89 mph is past what any road car in this game will do. So nothing a player could do in a car ever
// reached it, and the only thing in the world that flipped anybody was a mine (tools/mines.mjs).
//
// This check drives the real impulse() and asks three things of it, which is what the feature IS:
//   1. a hard square broadside turns a car over,
//   2. a shunt does not, at any speed - nose to tail there is no sideways force to tip anything,
//   3. and a glancing blow does not either, because the force is scaled by how square the hit was.
//
// It does NOT name the threshold or read the source. It drives the function and measures what comes
// out, so lowering 11 to 10 or raising it to 12 leaves it green and deleting the rig turns it red -
// which is the distinction AGENTS.md asks for (never pin a check to the spelling of an expression).
import assert from 'node:assert/strict'
import {car,impulse} from '../city/physics.js'

// One crash: `me` at `speed` straight up the +y axis into `them`, sitting still, turned `turn`
// radians off dead ahead. turn = PI/2 is a square broadside; 0 is nose to tail.
function smash(speed,turn,model='patrol',mine='sport'){
 const me=car(1,'player',mine,0,0,0,speed)
 me.vx=0;me.vy=speed
 const them=car(2,'police',model,0,6,turn,0)
 them.vx=0;them.vy=0
 const was={vx:them.vx,vy:them.vy}
 impulse(me,them,{nx:0,ny:1,x:0,y:5,speed,depth:0})
 return {flip:them.flip>0,up:them.vz||0,dv:Math.hypot(them.vx-was.vx,them.vy-was.vy),them}
}
const SQUARE=Math.PI/2, mph=v=>Math.round(v*2.237)

// 1. A HARD BROADSIDE PUTS IT OVER, and the car leaves the ground to do it.
const hard=smash(26,SQUARE)
assert(hard.flip,'a patrol car hit square on the flank at '+mph(26)+' mph stayed on its wheels - the '
 +'crash rig is out of reach again (its sideways speed changed by '+hard.dv.toFixed(1)+' m/s)')
assert(hard.up>4,'the car rolled over without leaving the road (vz '+hard.up.toFixed(1)+') - a flip '
 +'that never gets airborne is a car spinning on its floor')
assert(hard.them.flipRate>0&&Number.isFinite(hard.them.flipRate),'nothing set the rate of the roll, '
 +'so physics.js move() will never advance it and the car will land on its roof and stay there')

// 2. ...AND SO DOES THE PLAYER'S OWN CAR, hit the same way. The rig is one law for every vehicle,
//    not a rule about police cars (AGENTS.md: never write a rule for one thing).
const onMe=(()=>{
 const me=car(1,'player','sport',0,0,SQUARE,0)      // standing still, broadside to the traffic
 me.vx=me.vy=0
 const them=car(2,'traffic','truck',0,-6,0,26);them.vx=0;them.vy=26
 impulse(them,me,{nx:0,ny:-1,x:0,y:-5,speed:26,depth:0})
 return me.flip>0
})()
assert(onMe,'a truck broadsiding the PLAYER at '+mph(26)+' mph left the player flat on the road - '
 +'the crash rig only applies to other people')

// 3. A SHUNT NEVER FLIPS ANYBODY, at any speed the game can produce. There is no sideways force in
//    a nose-to-tail hit, so this one is about the rig reading the geometry rather than the speed.
for(const v of [20,30,40,46])assert(!smash(v,0).flip,
 'a nose-to-tail shunt at '+mph(v)+' mph flipped the car in front - a crash rig that fires on a '
 +'rear-ender turns every queue of traffic into a pile of roofs')

// 4. A GLANCING BLOW DOES NOT EITHER. 70 degrees off square at 58 mph is a sideswipe.
const glance=smash(26,SQUARE-70*Math.PI/180)
assert(!glance.flip,'a 70-degree sideswipe at '+mph(26)+' mph flipped the car, so the rig is reading '
 +'the closing speed and not how square the hit was')

// 5. AND THERE IS A FLOOR UNDER IT. A town-speed tap may not put a car on its roof.
for(const v of [6,9,12])assert(!smash(v,SQUARE).flip,
 'a square hit at '+mph(v)+' mph flipped a patrol car - at town speeds that is a fender bender')

// 6. WHAT IT TAKES, reported rather than asserted, so the next person can see the band move.
let found=0
for(let v=6;v<=46;v+=.25)if(smash(v,SQUARE).flip){found=v;break}
assert(found>=12&&found<=30,'a square broadside turns a patrol car over from '+mph(found)+' mph, '
 +'which is outside the 27-67 mph band this is meant to live in: below it every crash is a flip, '
 +'above it nothing in the game is fast enough to reach it')

// 7. A HEAVIER CAR RESISTS. Same hit, same speed, a truck instead of a patrol car.
const vans=[]
for(let v=6;v<=46;v+=.25){if(!vans[0]&&smash(v,SQUARE,'truck').flip)vans[0]=v}
assert(vans[0]>found,'a truck goes over at the same speed as a patrol car ('+mph(found)+' mph) - '
 +'the rig is not reading the struck vehicle\'s mass at all')

console.log('crash rig: a square broadside turns a patrol car over from '+mph(found)+' mph and a '
 +'truck from '+mph(vans[0])+' · a shunt never flips anybody, nor a 70-degree sideswipe at '
 +mph(26)+' · the player\'s own car goes over on the same law')
