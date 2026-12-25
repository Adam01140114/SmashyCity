// THE STUNT CINEMATIC. Robert: "Going through a stunt jump in high speed will slow down the camera
// in a cinamatic way just like the new gta 6 does it".
//
// Take a ramp fast enough and the world drops to a fraction of its speed while the camera swings out,
// wide and a little low, and orbits round the car for the length of the arc - then hands you back the
// controls at normal speed for the landing. It is a REWARD, so it has to be short, it has to be rare,
// and above all it has to END. A stuck slow motion is the worst thing this feature could do, so every
// number that bounds it is in this file and every exit is in one function.
//
// WHY THIS IS A MODULE AND NOT A BLOCK INSIDE third.js. AUDIT.md: "the camera's own geometry had
// nowhere to be checked, so none of it ever was" - the numbers that decide where an eye goes lived
// inside a render method that needs a browser, a GPU and a running game before it would say anything.
// city/eyeline.js is the precedent: the geometry taken out where a check can ask it a question. So is
// this. The state machine (what arms it, what ends it) and the eye placement are both pure functions
// of plain numbers here, and tools/stuntcam.mjs drives them over the real physics with no browser.
//
// WHAT DECIDES. Two gates, measured at the moment the car leaves the ground, and the car has to pass
// BOTH:
//
//   speed          how fast it is travelling over the ground
//   hang time      how long it will be in the air, worked out from its climb rate and its height
//
// Hang time rather than height, because height alone cannot tell a car that is about to drop six
// metres from one that is already falling. Worked out, not watched: the camera has to commit at the
// lip - a cinematic that begins half a second into the arc has missed the arc. The prediction is
// exact to a hundredth of a second against the real physics (tools/stuntcam.mjs measures it).
//
// AND THE TWO GATES ARE DIFFERENT DEPENDING ON HOW YOU GOT UP THERE. A ramp lip is a thing somebody
// put in the world for you to jump off, so the bar is "real speed, real air". Any other way into the
// air - a crest, a kerb, a bank, the lip of a deck - has not been declared a jump by anyone, so it
// has to be unmistakable before the game takes the controls off you: half as much speed again and a
// third as much air again. A cinematic that fires when you clip a verge at 30 mph is worse than no
// cinematic at all.
export const STUNT={
 // --- what qualifies, off a ramp's lip ----------------------------------------------------------
 V:20,                // m/s over the ground (72 km/h, 45 mph). A sedan's road limit is 44 m/s.
 HANG:.95,            // s of predicted airtime
 // --- ...and any other way into the air ---------------------------------------------------------
 V_AIR:26,
 HANG_AIR:1.25,
 // --- how slow, and for how long ----------------------------------------------------------------
 // .34 is what a near miss uses (city/motorists.js) for 0.16 s. A jump is nearer a second and a half,
 // so .34 would be four and a half seconds of the player's life - that is a punishment, not a reward.
 RATE:.45,
 EASE_IN:.13,         // REAL seconds to come down into it, so it does not snap
 // GAME seconds of predicted flight left when it starts handing time back. A FULL SECOND, not a
 // moment: every real ramp in this world taken flat out gives about 1.47 s of air (measured), so a
 // short hand-back would hold the world at .45 for nearly all of it and cost the player three and a
 // half seconds - which is the punishment Robert's brief warns about. Handing it back progressively
 // over the second half means the deep slow is at the APEX, where the arc is, and the speed is
 // already most of the way back by the time the wheels touch.
 EASE_OUT:1,
 // --- and the hard ceilings, because it must end --------------------------------------------------
 // These are a SAFETY NET, not the normal path: an ordinary ramp jump ends on its own landing at about
 // 2.5 s of wall clock, well inside both. tools/stuntcam.mjs fails if a ceiling is what ends an
 // ordinary jump, because then the ceiling is the feature and nothing is testing the exits.
 MAX_REAL:3.2,        // wall-clock seconds. Whatever else happens, this is the longest it can last.
 MAX_GAME:1.8,        // game seconds - a car that never lands (off a cliff, into the sea) hits this
 // --- the shot ------------------------------------------------------------------------------------
 WIDE:.42,            // how much further back the eye goes, as a fraction of the chase distance
 DROP:1.7,            // m: how much lower, so the arc reads against the sky instead of down at a roof
 DROP_AT:3.4,         // m of height at which the full drop applies - faded out below it
 ORBIT:.2,            // rad the eye has swung round by the time it is fully in
 ORBIT_RATE:.42,      // rad/s it keeps swinging
 ORBIT_MAX:.62,       // rad (35 degrees) - past this the car's own roof starts hiding the landing
 CLOSER:5,            // m nearer the car the camera aims, so the orbit does not push it out of frame
 LOWER:.55,           // m lower it aims, which puts the landing ground in the bottom of the frame
 // DEGREES OF LENS, AND IT IS NEGATIVE ON PURPOSE. The chase camera already widens with speed - 83
 // degrees at 36 m/s - and a wide lens on top of a camera that has just pulled back 16 m leaves the
 // car a dot in the middle of a townscape. Photographed and looked at: that is what the first version
 // did. A stunt shot is a LONG lens. It compresses the distance, keeps the car its proper size while
 // the eye pulls away, and makes the orbit read as the world turning rather than as the car shrinking.
 FOV:-10,
 G:18,                // gravity, as physics.js move() applies it
}
// How long a body will stay up: it rises for vz/G, then falls from (its height + what it gained).
// Solving s = -G t^2/2 + vz t + z for t = 0 gives this. z is height above whatever it will land on.
export const hangTime=(vz,z)=>{
 const u=Math.max(0,vz||0),h=Math.max(0,z||0)
 return (u+Math.sqrt(u*u+2*STUNT.G*h))/STUNT.G
}
// Is this car, right now, doing something worth a cinematic? Returns a reason string when it is not,
// so a check (and a developer) can be told WHICH gate stopped it rather than just "no".
export function stuntWhyNot(a,fromRamp){
 if(!a||!a.p)return 'no car'
 const cls=a.p.cls
 if(cls!=='car'&&cls!=='bike')return 'not a car'
 if(a.hp<=0)return 'wrecked'
 if(a.flip)return 'barrel rolling'          // (aftermath.js already has its own thing to say)
 if((a.wet||0)>.05)return 'in the water'
 if(a.inside)return 'indoors'
 if(!(a.air>0)&&!((a.vz||0)>1))return 'on the ground'
 const v=Math.hypot(a.vx||0,a.vy||0)
 const hang=hangTime(a.vz,(a.z||0)-(a.floor||0))
 const minV=fromRamp?STUNT.V:STUNT.V_AIR,minH=fromRamp?STUNT.HANG:STUNT.HANG_AIR
 if(v<minV)return 'only '+v.toFixed(1)+' m/s, and '+(fromRamp?'a ramp':'a bump')+' wants '+minV
 if(hang<minH)return 'only '+hang.toFixed(2)+' s of air, and '+(fromRamp?'a ramp':'a bump')+' wants '+minH
 return ''
}
// Arm it. Called at a ramp's lip (city/game.js, off the back of rampOff) and once a step for a car
// that got into the air some other way (stuntTick below).
//
// `g.stuntOK` is set by city/main.js from the same conditions the near-miss slow motion uses -
// prefs.crashSlow, not prefs.reduce, nobody online, one player - and it is re-read every tick rather
// than captured, so turning the setting off or a second player joining ends a cinematic in flight.
// Nothing here looks at prefs or at the network: this module cannot see them, which is the point.
export function stuntArm(g,a,fromRamp){
 if(!g||!g.stuntOK||g.stunt||g.end||g.freeze||g.cinema)return false
 if(!a||!g.mine||!g.mine(a))return false
 if(a.stuntLock)return false                // one cinematic per flight, no matter how it got there
 if(stuntWhyNot(a,fromRamp))return false
 a.stuntLock=true
 const v=Math.hypot(a.vx||0,a.vy||0)
 g.stunt={
  car:a,
  ramp:!!fromRamp,
  v0:v,
  hang:hangTime(a.vz,(a.z||0)-(a.floor||0)),
  left:hangTime(a.vz,(a.z||0)-(a.floor||0)),
  game:0,                                   // game seconds since it armed
  real:0,                                   // wall-clock seconds since it armed
  k:0,                                      // 0..1, how deep into the slow motion
  // which way the eye swings. Away from the way the car is already turning, so the body rotates
  // against the camera and you can read the spin; to the right when it is not turning at all.
  side:(a.omega||0)>.05?-1:(a.omega||0)<-.05?1:1,
  over:'',
 }
 return true
}
// Every step: end it if anything says it should, or arm one for a car that is in the air and was not
// launched off a ramp. ONE place, so there is no exit that somebody forgot.
export function stuntTick(g,h){
 const a=g.p
 // wheels down: the next jump may arm. This is the only thing that clears the per-flight lock, so a
 // cinematic cut short by a ceiling cannot re-arm itself halfway through the same arc.
 if(a&&!(a.air>0)&&(a.vz||0)<=1)a.stuntLock=false
 const s=g.stunt
 if(!s){
  // not off a ramp: a crest, a bank, the ground falling away under a car at speed. Watched every step
  // rather than only at the instant it left the ground, because driving off a cliff leaves the ground
  // with no climb at all and only becomes a jump as the land drops away beneath it.
  // (the per-flight lock is stuntArm()'s business, not repeated here. It WAS repeated here, and a
  //  mutation that removed it from stuntArm still passed tools/stuntcam.mjs because this copy caught
  //  it - a rule enforced twice is a rule nothing can test.)
  if(a&&a.air>0&&!a.ramped)stuntArm(g,a,false)
  return
 }
 s.game+=h
 const b=s.car
 const why=
  !b||b!==g.p ? 'the player is not in that car any more' :
  !g.stuntOK ? 'slow motion is off, or this is no longer a solo game' :
  g.end||g.freeze||g.cinema ? 'the run ended' :
  b.hp<=0 ? 'the car was wrecked' :
  (b.hit||0)>0 ? 'it hit something' :
  (b.wet||0)>.05 ? 'it went into the water' :
  !(b.air>0) ? 'it landed' :
  s.game>=STUNT.MAX_GAME ? 'the '+STUNT.MAX_GAME+' s ceiling on game time' : ''
 if(why){s.over=why;g.stunt=null;g.stuntOver=s;return}
 s.left=hangTime(b.vz,(b.z||0)-(b.floor||0))
}
// How fast the world should run this frame, 1 being normal. city/main.js multiplies its frame time by
// this, exactly as it already does by .34 for a near miss - so the PHYSICS is untouched: the same
// fixed 1/120 s steps, just fewer of them per real second. Braking distance, spin rate and the air
// steering authority are all unchanged in game terms, and the player gets more real time to use them.
//
// dt is REAL seconds. The ease in is in real time (it is about what the eye sees); the ease out is
// keyed on how much flight is left, so time is already back to normal by the time the wheels touch.
//
// This is also where the wall-clock ceiling lives, because this is the only part of the feature that
// knows what a second of the player's life is. main.js does not call it while the game is paused or a
// menu is open, so a pause does not burn the ceiling down.
export function stuntRate(g,dt){
 const s=g.stunt
 if(!s)return 1
 s.real+=Math.max(0,dt||0)
 if(s.real>=STUNT.MAX_REAL){s.over='the '+STUNT.MAX_REAL+' s ceiling on real time';g.stunt=null;g.stuntOver=s;return 1}
 const inK=Math.min(1,s.real/STUNT.EASE_IN)
 const outK=Math.min(1,Math.max(0,(s.left==null?9:s.left)/STUNT.EASE_OUT))
 s.k=Math.min(inK,outK)
 return 1-(1-STUNT.RATE)*s.k
}
// THE SHOT, as offsets on the chase camera rather than a camera of its own - so the hillside sweep,
// the building sweep, the ground-clearance lift and the floor clamp in third.js chase() all still
// apply to it, and a cinematic cannot put the eye somewhere the ordinary camera would have refused.
//
// e is the blend, 0..1, eased by third.js so the shot arrives and leaves smoothly whatever ends it.
// k is seconds since it armed, which is all the orbit needs.
//
// airZ is how high the car is above what it will land on. THE DROP IS SCALED BY IT, and that is not a
// nicety: a low angle is what makes an arc read against the sky, and the arc is at the TOP of the
// jump. Near the ground it buys nothing and costs a lot - measured over real flights over real
// terrain, a flat 1.7 m drop put the eye 0.64 m UNDERGROUND on the back half of a long jump coming
// down onto a rising hillside, where the ordinary chase camera still had 1.9 m of daylight. Fading
// the drop out as the wheels come down also makes the hand-back look deliberate rather than abrupt.
export function stuntFrame(e,k,side=1,airZ=9){
 const b=Math.max(0,Math.min(1,e||0))
 if(!b)return {yaw:0,dist:1,up:0,closer:0,lower:0,fov:0,e:0}
 const orbit=Math.min(STUNT.ORBIT_MAX,STUNT.ORBIT+Math.max(0,k||0)*STUNT.ORBIT_RATE)
 const high=Math.min(1,Math.max(0,(airZ==null?9:airZ)/STUNT.DROP_AT))
 return {
  yaw:(side<0?-1:1)*orbit*b,      // rad the EYE swings round the car (the aim stays on the car)
  dist:1+STUNT.WIDE*b,            // multiplier on the chase distance: it only ever grows
  up:-STUNT.DROP*b*high,          // metres, negative: the eye comes down
  closer:STUNT.CLOSER*b,          // metres nearer the car it aims, so the orbit keeps it in frame
  lower:STUNT.LOWER*b,
  fov:STUNT.FOV*b,
  e:b,
 }
}
// Where the eye goes, in the game's own coordinates (x, y, z up). The cinematic's WHOLE contribution
// to the camera's position is this one function, which is what lets tools/stuntcam.mjs assert that it
// never ends up underground, inside a building or inside the car's own bodywork - over a real flight,
// over real terrain, at every chase distance the game can produce.
export function cineEye(x,y,eyeZ,yaw,dist,F){
 const d=dist*(F?F.dist:1),a=yaw+(F?F.yaw:0)
 return {x:x-Math.sin(a)*d,y:y-Math.cos(a)*d,z:eyeZ+(F?F.up:0),dist:d}
}
