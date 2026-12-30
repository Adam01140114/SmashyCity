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

// 3. AND THEY LAND FAR ENOUGH UP THE ROAD TO BE MET. Robert, after the cone was already aimed
//    ahead: "right now all the cops seem to be chasing behind me, and i rarely ever get a cop
//    coming right at me from the front."
//
//    The bearing was never the whole question. What decides whether you MEET a car is its LEAD -
//    how far up your own road it lands, cos(bearing) x radius. At the wide end of the cone that is
//    a twelfth of the radius: 11 m at 96. A car 11 m ahead of you at 40 m/s is a car you have gone
//    past before it finishes turning, and a tail for the rest of its life.
//
//    So the cone tightens with speed and the radius grew. Measured here as seconds of lead, which
//    is the thing that matters: three seconds is about what it takes one to get into your road and
//    turn to face you.
{
 const RAD_MIN=118,RAD_MAX=192                 // traffic.js spawn(): kind?118+r()*74
 const lead=(v,q)=>{
  const out=[]
  for(let k=0;k<20000;k++)out.push(Math.cos(copBearing(rng,v))*(RAD_MIN+rng()*(RAD_MAX-RAD_MIN)))
  out.sort((a,b)=>a-b)
  return out[Math.floor(out.length*q)]
 }
 // standing still, the cone is wide and it does not matter: you are not outrunning anything
 const still=lead(0,.5)
 assert(still>50,'a reinforcement lands only '+still.toFixed(0)+' m up the road even at a standstill')
 // at speed it has to be a real lead, and the WORST tenth has to be a real lead too - the median
 // can look healthy while a third of them still arrive beside you
 for(const [v,med,p10] of [[20,70,40],[30,95,70],[40,100,80]]){
  const m=lead(v,.5),t=lead(v,.1)
  assert(m>med,'at '+v+' m/s the median reinforcement lands '+m.toFixed(0)+' m ahead, wanted over '+med)
  assert(t>p10,'at '+v+' m/s the worst tenth land '+t.toFixed(0)+' m ahead, wanted over '+p10)
  assert(m/v>2.2,'at '+v+' m/s that is only '+(m/v).toFixed(1)+' seconds of lead - not long enough to get in front of you')
 }
 // and the cone really does tighten: if it did not, none of the above would be speed-dependent
 const wide=lead(0,.5),fast=lead(40,.5)
 assert(fast>wide*1.25,'the cone does not tighten with speed - lead at 40 m/s ('+fast.toFixed(0)+
  ' m) is no better than at a standstill ('+wide.toFixed(0)+' m)')
}

// ---------------------------------------------------------------- straight down the road ahead
// Robert, a second time: "i feel like cops still never spawn directly in front of you in the road
// your going... id like to be able to drive in a straight line and have cops spawn at the very end
// of the road where my render distance stops."
//
// The cone above deliberately leaves the dead-ahead wedge empty, and that was right for the reason
// it was written: a cruiser at 118 m dead ahead appears INSIDE the fog (third.js FOG_FAR is 165 m),
// which is a car popping into existence in your windscreen. The rule should have been "never
// straight ahead WHERE YOU CAN SEE IT" - past the fog there is nothing to see, so that is where one
// may be put, and the first you know of it is headlights coming out of the haze the other way.
{
 const {COP_AHEAD,COP_AHEAD_CONE,COP_AHEAD_NEAR,SPAWN_FAR}=await import('../city/traffic.js')
 const {FOG_FAR}=await import('../city/third.js').catch(()=>({FOG_FAR:165}))
 assert(COP_AHEAD_NEAR>FOG_FAR,'a head-on cruiser is placed at '+COP_AHEAD_NEAR+' m and the world is '
  +'visible out to '+FOG_FAR+' - it would pop into existence in the middle of the windscreen, which '
  +'is exactly why the dead-ahead wedge was empty in the first place')
 assert(COP_AHEAD_NEAR<SPAWN_FAR-10,'head-on cruisers are placed past the spawn radius and will '
  +'never be accepted')
 assert(COP_AHEAD>=.25&&COP_AHEAD<=.6,COP_AHEAD+' of reinforcements come head-on: under a quarter '
  +'and you still never meet one, over a half and nothing ever comes from behind')
 assert(COP_AHEAD_CONE<.3,'"dead ahead" is '+COP_AHEAD_CONE+' rad wide, which is the old cone again')

 // and the whole distribution, replayed the way the spawn site builds it
 const R=()=>Math.random()
 let head=0,inFog=0,lead=[]
 for(let i=0;i<20000;i++){
  const ahead=R()<COP_AHEAD
  const a=ahead?(R()-.5)*2*COP_AHEAD_CONE:copBearing(R,40)
  const rad=ahead?COP_AHEAD_NEAR+R()*(SPAWN_FAR-6-COP_AHEAD_NEAR):118+R()*74
  if(Math.abs(a)<.2)head++
  if(Math.abs(a)<.35&&rad<FOG_FAR)inFog++
  lead.push(Math.cos(a)*rad)
 }
 assert(head/20000>.2,'only '+(100*head/20000).toFixed(0)+'% of reinforcements land within 11 degrees '
  +'of dead ahead - driving in a straight line still never meets one')
 assert.equal(inFog,0,inFog+' cruisers were placed near enough to dead ahead to be seen arriving')
 const med=[...lead].sort((x,y)=>x-y)[10000]
 assert(med>125,'the median lead up your own road is '+med.toFixed(0)+' m: at 40 m/s that is three '
  +'seconds, and under it they are behind you before they have finished turning')
}

console.log('copcone: '+n+' bearings, all ahead of the beam, none in the blind cone straight ahead; '
 +'spread '+minSeen.toFixed(2)+' to '+maxSeen.toFixed(2)+' rad off the heading '
 +'('+(minSeen*57.3).toFixed(0)+' to '+(maxSeen*57.3).toFixed(0)+' degrees); lead at 40 m/s '
 +(()=>{const o=[];for(let k=0;k<20000;k++)o.push(Math.cos(copBearing(rng,40))*(118+rng()*74));o.sort((a,b)=>a-b)
   return o[10000].toFixed(0)+' m median, '+o[2000].toFixed(0)+' m worst tenth'})())
