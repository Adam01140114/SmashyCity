// Where the police are allowed to come from.
//
// Robert: "also i nopticed that police officers almost only ever come at you from behind you".
//
// The cause was not the spawner being lazy - it was the spawner being OVERRULED. Its first seven
// attempts were already aimed at the player's heading, and a reinforcement is never placed where the
// player can see it. The heading is exactly what the player can see, so every one of those attempts
// died. Measured in the running game over radii 96-132 m: of the +-0.9 rad cone it aimed into, every
// bearing from -0.70 to +0.70 was blocked 4 times out of 4, while the rear half was blocked 0% of the
// time. The forward bias was real, and it was worthless.
//
// Aiming further out does not help - straight ahead is still on screen past 420 m. What is clear is
// the front QUARTERS, which measured 0 blocked out of 4. Aiming there instead, measured the same way:
//
//        speed      old rule accepted      new rule accepted
//        standing        26%                    96%
//        10 mph          23%                    91%
//        27 mph          12%                    80%
//
// and 100% of the accepted spawns land ahead of the player's beam. The gain is biggest at speed,
// which is when you are actually being chased.
//
// This check cannot see a camera, so it does not re-measure that. It holds the SHAPE: the cone must
// miss the sector straight ahead, must stay ahead of the beam, and must never point behind.
import assert from 'assert'
import {copBearing,COP_CONE_MIN,COP_CONE_MAX} from '../city/traffic.js'

// 1. the cone itself is a front-quarter cone
assert(COP_CONE_MIN>=.5,'the police cone reaches to '+COP_CONE_MIN+' rad of dead ahead, which is the '
 +'sector the player is looking at - every spawn there is rejected as visible, which is the bug this fixes')
assert(COP_CONE_MAX<=Math.PI/2+.1,'the police cone reaches '+COP_CONE_MAX+' rad, past the beam: that is '
 +'beside and behind the player, which is where they already came from')
assert(COP_CONE_MAX>COP_CONE_MIN,'the police cone is empty')

// 2. and what it actually produces, over many draws
let n=0,ahead=0,inDeadZone=0,behind=0,minSeen=9,maxSeen=0
const rng=(()=>{let s=12345;return()=>((s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff)})()
for(let k=0;k<20000;k++){
 const b=copBearing(rng),m=Math.abs(b)
 n++;minSeen=Math.min(minSeen,m);maxSeen=Math.max(maxSeen,m)
 if(m<.5)inDeadZone++
 if(m<Math.PI/2)ahead++
 if(m>Math.PI/2)behind++
}
assert(inDeadZone===0,inDeadZone+' of '+n+' police bearings point into the cone straight ahead, where the '
 +'spawn is always rejected as visible')
assert(behind===0,behind+' of '+n+' police bearings point behind the player - the thing being fixed')
assert(ahead===n,'only '+ahead+' of '+n+' police bearings are ahead of the beam')
assert(maxSeen-minSeen>.5,'the cone is too narrow to vary: every reinforcement would arrive on the same line')

console.log('copcone: '+n+' bearings, all ahead of the beam, none in the blind cone straight ahead; '
 +'spread '+minSeen.toFixed(2)+' to '+maxSeen.toFixed(2)+' rad off the heading '
 +'('+(minSeen*57.3).toFixed(0)+' to '+(maxSeen*57.3).toFixed(0)+' degrees)')
