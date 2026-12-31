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
 // THE DEEPEST the game clock is allowed to crawl, for a flight of HANG_REF seconds. Longer flights
 // are slowed LESS - see stuntDepth() and BUDGET below - because a cinematic's real cost is wall clock
 // and the player's patience is measured in seconds of their life, not in game seconds of arc.
 RATE:.45,
 // The flight length RATE was chosen against. Measured, and it has MOVED once already: the comment
 // under EASE_OUT was written when every real ramp gave about 1.47 s of air, and over 10,895 flights
 // off 702 of the world's own ramps at four speeds the median is now 1.85 s and the longest 2.78 s.
 // Ramp siting moves with the road and the land, so this number is a reference point that stuntDepth()
 // measures FROM, not a premise the rest of the table silently rests on. tools/airtime.mjs re-measures
 // it, and fails when the world has drifted away from it.
 HANG_REF:1.5,
 // WALL-CLOCK SECONDS THE SLOW MOTION ADDS to a flight. This is what the depth above actually buys,
 // and it is near enough constant by construction: measured through stuntRate() itself at 0.96 s on a
 // 1.46 s flight, 0.98 s on the 1.85 s median and 0.92 s on the longest flight the world produces. It
 // is also the number Robert has approved - the shipped cinematic charged 2.42 s for a 1.46 s flight
 // and he kept it - which is why the depth is derived to hold it rather than to hold a fixed rate.
 ADDS:1,
 // THE LONGEST ORDINARY FLIGHT the world's own ramps produce, in game seconds. MEASURED, not chosen:
 // 10,895 flights off 702 ramps across three seeds at 22/28/34/40 m/s, every ramp from every side and
 // on the line it was built for. Median 1.85, p99 2.38, longest 2.78. The two ceilings below are
 // DERIVED from it, so that re-laying the land cannot quietly turn a safety net into the normal exit
 // the way it did once already. tools/airtime.mjs re-measures it and fails if the world outgrows it.
 HANG_MAX:2.8,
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
 // Both were set when every real ramp gave about 1.47 s of air. The land and the roads moved under
 // them, flights became 1.85 s, and MAX_REAL - not MAX_GAME, which is the trap in this - became the
 // ending of every ordinary jump from the median up: 1.82 s of air cost 3.22 s of wall clock and the
 // wall-clock ceiling cut it, so the landing kick, the audio punch and stuntLand()'s whole payout were
 // lost on jumps the player HAD made. Raising MAX_GAME alone would have changed nothing. They are
 // derived now, with a fifth of headroom, so the next time the world moves this fails loudly in
 // tools/airtime.mjs instead of quietly eating the feature.
 MAX_REAL:0,          // DERIVED below from HANG_MAX and ADDS - a literal cannot read its own siblings
 MAX_GAME:0,          // and a knob the derivation does not read is a knob that lies.
 // --- the shot ------------------------------------------------------------------------------------
 WIDE:.38,            // how much further back the eye goes, as a fraction of the chase distance
 // DROP and WIDE came down (1.7 -> 1.3, .42 -> .38) when the jumps moved. Ramps are rare and spaced
 // now, so the ones that remain are the ones the LAND makes, and the land makes them on hillsides and
 // at the edges of blocks - the cinematic's eye was inside a building on 1.54% of its placements
 // against the ordinary chase camera's 0.48%, and its worst flight cost 6.83 m of ground clearance
 // against a 6 m rescue. These two numbers are the shot paying for that itself rather than third.js
 // being asked for a bigger rescue, because a shot that lives inside its rescue is framed by it.
 DROP:1.3,            // m: how much lower, so the arc reads against the sky instead of down at a roof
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
 // --- ...AND THE SAME SHOT IN THE FOUR ORTHOGRAPHIC VIEWS (stuntOrtho() at the foot of this file) --
 // Everything above this line is read only by city/third.js chase(), which runs in Behind and Cockpit
 // alone - two of the six views. prefs.view DEFAULTS TO 0, which is Chase, and Chase, Close, Wide and
 // Overhead are drawn by third.js drive() through an orthographic camera that has no field of view to
 // change and nothing to gain from an eye that moves. These four numbers are that camera's own shot.
 // AND THEY WERE SET BY LOOKING, not by taste. The first set (.22 / .45 s / .32) was photographed
 // through a real jump off the ramp at -103,-161 with tools/stuntshots.mjs, and at the apex the car
 // was small and shoved into the bottom-left corner - because the drift ADDS to the 0.345 s of lead
 // scene.js already has, and at 38 m/s those two together put the car 30 m behind the middle of a
 // 105 m frame. The lead is a nudge that reveals the landing, not a shove that corners the car.
 O_WIDE:.18,          // how much wider the frustum goes at full blend
 O_LEAD:.28,          // s of extra travel the frame looks ahead by, ON TOP of scene.js's own 0.345
 O_FRAME:.3,          // ...but never more than this much of the view's own SMALLER half (see below)
 EASE_UP:6,           // blend/s the shot arrives at. third.js chase() has the same figure inline, and
                      // tools/stuntcam.mjs reads it back out of third.js so the two cannot part.
 G:18,                // gravity, as physics.js move() applies it
 // --- WHAT THE SOUND DOES (sound.js duck(), handed stuntMix() by city/main.js every frame) --------
 // The camera and the clock were only half of the brief. GTA's version ducks the music, drops a
 // filter over it and punches back in on the landing, and THAT is most of why theirs reads as "the
 // game is doing something for you" rather than "the game got slow". So the world's own sound - the
 // weather, the tyres, the passing traffic, the radio, the city, the surf - comes down and a lowpass
 // closes over it for the length of the flight. The ENGINE is not on that bus: you are still in the
 // car, and it is the one thing that should stay with you while everything else steps back.
 //
 // AND THE DEPTH IS NOT `k`. The slow motion hands time back over the last second of the flight, so
 // by the wheels touching k is already 0 - an envelope that followed it would fade the world back up
 // BEFORE the landing and leave nothing to punch back from. The duck is full depth for as long as the
 // cinematic is running and lifts on the instant it ends, which is the shape the brief asks for: down
 // on the launch, held through the air, punched back on the landing.
 DUCK:.72,            // how far the world's own sound comes down: a little over a quarter is left
 VEIL:420,            // Hz the lowpass closes to - a hand over the world, not a mute
 OPEN:19000,          // Hz = wide open. Above hearing, so at rest the filter is doing nothing at all
 PUNCH:.22,           // how far ABOVE normal the world comes back on a landing, at full strength
 PUNCH_FOR:.3,        // real seconds the punch lasts before it settles back to normal
 // --- AND WHAT THE LANDING DOES -------------------------------------------------------------------
 // "It ends by simply being over." The shot used to ease back over about a second and a half whatever
 // had happened, so the touchdown - the thing the whole shot is framed around - had nothing of its
 // own. A short shake and a fast return close it.
 SHAKE:.44,           // camera shake on a full-blooded stunt landing (an ordinary Big air gives .16)
 SNAP:15,             // blend/s the shot comes back at, once the wheels are down...
 EASE_BACK:3.4,       // ...against this for every other ending. third.js chase() reads both from here.
}
// How long a body will stay up: it rises for vz/G, then falls from (its height + what it gained).
// Solving s = -G t^2/2 + vz t + z for t = 0 gives this. z is height above whatever it will land on.
export const hangTime=(vz,z)=>{
 const u=Math.max(0,vz||0),h=Math.max(0,z||0)
 return (u+Math.sqrt(u*u+2*STUNT.G*h))/STUNT.G
}
// Is this car, right now, doing something worth a cinematic? Returns a reason string when it is not,
// so a check (and a developer) can be told WHICH gate stopped it rather than just "no".
// The two ceilings, derived. One tenth is rounded away so they read as numbers rather than as noise.
// Raise HANG_MAX (with the measurement behind it) and both of these follow; there is no third place to
// remember, which is the whole point - the last time these drifted apart from the world, the ceiling
// silently became the feature.
STUNT.MAX_REAL=Math.ceil((STUNT.HANG_MAX+STUNT.ADDS)*1.1*10)/10
STUNT.MAX_GAME=Math.ceil(STUNT.HANG_MAX*1.15*10)/10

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
  !(b.air>0) ? LANDED :
  s.game>=STUNT.MAX_GAME ? 'the '+STUNT.MAX_GAME+' s ceiling on game time' : ''
 if(why){
  s.over=why;s.landed=why===LANDED
  g.stunt=null;g.stuntOver=s
  // THE LANDING, PUNCTUATED. The shot comes back fast (stuntBack), the mix punches back through
  // normal (stuntMix), and the car thumps. Set HERE because this is the one place in the game that
  // knows a cinematic has just ended and which ending it was - and max() because game.js has already
  // awarded the ordinary Big air shake earlier in this same step, so a stunt landing can never be
  // quieter than the landing it would have had with no cinematic at all.
  const p=stuntLand(s)
  if(p>0)g.shake=Math.max(g.shake||0,STUNT.SHAKE*p)
  return
 }
 s.left=hangTime(b.vz,(b.z||0)-(b.floor||0))
}
// The one ending that is a SUCCESS, named once so the message the player's check reads and the test
// the punctuation makes cannot drift apart. AUDIT.md has the entry for a CHECK pinned to a spelling
// having a silent off switch; this is the same trap inside the code, and `s.landed` is how it is
// avoided - nothing downstream of here ever compares a string.
const LANDED='it landed'
// HOW HARD THE LANDING LANDED, 0 to 1, and 0 for a cinematic that ended any other way. A crash, the
// water, a wreck, the run ending or a ceiling has nothing to punctuate: punching the mix back up and
// kicking the camera after one of those would be the game congratulating you for being in the sea.
export function stuntLand(s){
 if(!s||!s.landed)return 0
 const v=Math.min(1,Math.max(0,((s.v0||0)-STUNT.V)/22))    // the gate is 20 m/s; flat out is about 42
 const air=Math.min(1,Math.max(0,(s.hang||0)/1.6))         // a real ramp taken flat out gives ~1.47 s
 return Math.min(1,.4+.3*v+.35*air)
}
// HOW FAST THE SHOT COMES BACK, in blend per second, read by city/third.js chase(). Every ending
// other than the landing eases back over about a second and a half, which is the right shape for
// something having gone wrong - you are being handed the car back, not shown anything. A LANDING is
// the end of the story and wants to be over: the lens, the width and the drop come back in about four
// tenths of a second, under the shake, so the touchdown CLOSES the shot instead of the shot quietly
// expiring half a second after the interesting part finished.
export function stuntBack(g){
 return (g&&g.stuntOver&&g.stuntOver.landed)?STUNT.SNAP:STUNT.EASE_BACK
}
// WHAT THE MIX DOES, as plain numbers, every frame. city/main.js hands the result to sound.js duck().
//
// The property that matters most is the one that would be easiest to lose: with no cinematic running
// this returns the IDENTITY - full gain, filter wide open, no punch. The target is written every
// frame out of the game's own state, so an un-ducked mix is what the game SAYS whenever nothing is
// happening, and every exit in stuntTick() above releases the mix for free without knowing the mix
// exists. A stuck duck is the audio twin of a stuck slow motion, and the way you make one impossible
// is to stop treating the release as an event that something has to remember to send.
//
// `top` is where the world goes THROUGH on its way back up, and it is earned: only a landing gets it,
// and only in proportion to the speed and the air. Everything else releases straight to normal.
export function stuntMix(g){
 const k=(g&&g.stunt)?1:0
 const p=k?0:stuntLand(g&&g.stuntOver)        // what the LAST cinematic earned on its way out
 return {k,gain:1-STUNT.DUCK*k,hz:k?STUNT.VEIL:STUNT.OPEN,top:1+STUNT.PUNCH*p,hold:STUNT.PUNCH_FOR,punch:p}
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
// HOW DEEP THE SLOW MOTION GOES, for a flight of this many game seconds.
//
// A FIXED RATE IS A BUG WAITING FOR THE WORLD TO MOVE, and it has already bitten once. RATE was set
// against flights of about 1.47 s; the land and the roads were re-laid under it and flights became
// 1.85 s, and because a fixed rate turns game seconds into wall clock at a fixed exchange, the
// player's cost went from 2.42 s to over the 3.2 s MAX_REAL ceiling - so EVERY ordinary jump from the
// median up stopped ending on its own landing and started ending on a ceiling. The ceiling became the
// feature, which the comment above MAX_REAL says in as many words it must never be.
//
// So the depth is derived from the budget instead. A flight at HANG_REF gets the full RATE, exactly as
// before; a longer one is slowed proportionally less, so the wall-clock cost stays near BUDGET however
// long the world's ramps throw the car. Shorter flights are NOT slowed more - RATE is a floor on the
// rate, i.e. a ceiling on the slow - because a brief hop deepened into a crawl reads as a stutter.
export function stuntDepth(hang){
 const h=Math.max(STUNT.HANG_REF,hang||0)
 return Math.min(1,1-(1-STUNT.RATE)*(STUNT.HANG_REF/h))
}
export function stuntRate(g,dt){
 const s=g.stunt
 if(!s)return 1
 s.real+=Math.max(0,dt||0)
 if(s.real>=STUNT.MAX_REAL){s.over='the '+STUNT.MAX_REAL+' s ceiling on real time';g.stunt=null;g.stuntOver=s;return 1}
 const inK=Math.min(1,s.real/STUNT.EASE_IN)
 const outK=Math.min(1,Math.max(0,(s.left==null?9:s.left)/STUNT.EASE_OUT))
 s.k=Math.min(inK,outK)
 return 1-(1-stuntDepth(s.hang))*s.k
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
// ====================================================================================================
// THE SAME SHOT, FOR A CAMERA WITH NO LENS.
//
// Everything above is consumed by city/third.js chase(), and city/main.js only calls chase() for a
// view with `behind` set - which is Behind and Cockpit, two of the six. prefs.view DEFAULTS TO 0,
// which is Chase, and Chase, Close, Wide and Overhead all go to third.js drive(), which renders them
// with a T.OrthographicCamera. So on a default install the slow motion worked, the duck worked, and
// THE CAMERA DID NOTHING AT ALL - which is the headline of the brief, invisible in the view most
// people play in. Every move stuntFrame() produces is either meaningless or free to one of these:
//
//   the dolly out  sliding an orthographic eye along its own line of sight moves NOTHING. city/eyeline.js
//                  measured it: 350 m back along the axis shifts forty world points by 7e-13 of a pixel.
//   the drop       the eye's height is sin(el) * back, and `back` is the thing that does not matter.
//   the orbit      the view's direction is pinned to the isometric axes (U, V). Turning it would part
//                  company with the sprites, the minimap, the mouse and the 2D painter, all of which
//                  share those two numbers - so the one move an ortho camera could make is the one it
//                  must not.
//   the lens       an orthographic camera has no field of view.
//
// WHAT IT DOES HAVE is the frustum - how many metres of world fit across the screen - and where in
// that frustum the car sits. Two moves, and they are the two the shot is actually made of:
//
//   THE FRAME OPENS  (zoom) the frustum widens, so the arc and the ground it is coming down on are in
//                    the same picture. MODEST, and that is the part that needed measuring rather than
//                    guessing: the drive camera already widens with height on its own account -
//                    scene.js clamps its scale by 1-z*.022 down to a floor of .66, so a car 15 m up
//                    is looking at a frame 1.52x as wide before this function has done anything - and
//                    it widens with speed as well. The cinematic is not there to repeat that. It is
//                    there to COMMIT AT THE LIP, where the car's height is still nothing and the
//                    camera's own widening has not begun (it is smoothed at 4.4/s, so it arrives late
//                    and leaves late). A sixth of the frame, arriving in an eye-blink and gone on the
//                    landing, reads as a shot. Half the frame, on top of the 1.52x the camera is about
//                    to add by itself, is the car as a speck in a townscape - which is the bug the
//                    perspective version shipped, was photographed, and had to take back. STUNT.FOV
//                    is negative for exactly the same reason, and tools/stuntcam.mjs holds this one to
//                    the camera's OWN floors so the two cannot gang up.
//   THE FRAME LEADS  (drift) the picture slides along the way the car is travelling, so the car sits
//                    back in frame and what you are looking at is the ground it is coming down on.
//                    This is the move that costs nothing - no apparent size, no clearance, no lens -
//                    and it is what makes the arc readable rather than merely smaller. The camera
//                    already leads by 0.345 s of travel (scene.js `look`); the shot adds O_LEAD more.
//
// AND THE DRIFT IS CAPPED BY THE FRAME ITSELF, never by a number of metres. A figure that frames a
// jump beautifully at 1280 px in Chase puts the car off the edge of a split-screen quarter; Close is
// half again as tight as Chase at any size; and TWO players get a view the full width of the window
// and HALF ITS HEIGHT, where a drift sized off the width would run the car out of the bottom of the
// picture. So the cap is a fraction of this view's own SMALLER half - min(w, h)/2 in metres - which
// keeps the car inside its own picture at every view, every window and every split, and is per-view
// for free, because that half is.
//
// (The smaller half is the one that binds whichever way the car is going: in the isometric projection
// a metre of travel is about 0.54 of a metre across the screen and 0.56 down it, near enough the same,
// so the tighter of the two screen dimensions decides.)
//
// IT TAKES THE VIEW'S PIXELS AND SCALE, NOT THE HALF-EXTENT, and that is deliberate. The first version
// took the half-extent and left third.js to decide WHICH half to measure - and a mutation that changed
// the renderer back to the width alone passed the whole check, because the check could only drive this
// function and this function was handed the answer. AUDIT.md: "a check that can only see the fixed
// version's own bookkeeping is a check that cannot fail". So the choice lives in here, where it can be
// asked a question: w and h are the view's size in canvas pixels, s is pixels per metre.
export function stuntOrtho(e,vx,vy,w,h,s){
 const b=Math.max(0,Math.min(1,e||0))
 if(!b)return {zoom:1,dx:0,dy:0,lead:0,e:0}
 const zoom=1/(1+STUNT.O_WIDE*b)                    // multiplier on pixels-per-metre: under 1 widens
 const half=Math.min(w||0,h||0)/2/Math.max(1e-6,s||0)
 const wide=Math.max(0,half)/zoom                   // that half-extent once it HAS widened
 const v=Math.hypot(vx||0,vy||0)
 const lead=Math.min(STUNT.O_LEAD*v,STUNT.O_FRAME*wide)*b
 const n=v>1e-6?lead/v:0
 return {zoom,dx:(vx||0)*n,dy:(vy||0)*n,lead,half:wide,e:b}
}
// WHOSE CAMERA MOVES. Each view asks about ITS OWN car, never about the game: one player's jump must
// not move everybody's camera. g.stuntOK is false in split screen anyway (city/main.js: solo, nobody
// online, not reduced motion), so this guard protects a case that cannot arise today - which is the
// reason it has to be a guard and not a comment. AUDIT.md: "a cache with one slot and two callers is
// not a cache, and only the second player ever finds out" - 58 ms of a 77 ms frame, invisible to every
// check in the repository because all of them had one player.
//
// `reduce` is the view's prefs.reduce. It suppresses the move here for the same reason it suppresses
// the orbit, the bank and the lead on the perspective path: somebody who asked the system for less
// motion did not ask for a camera that swings about.
export const stuntOrthoOn=(g,car,reduce)=>!!(g&&g.stunt&&car&&g.stunt.car===car&&!reduce)
// HOW FAR INTO THE SHOT THIS VIEW IS, eased, 0..1. Kept here rather than in the renderer so a check can
// drive it over a real flight with no browser: the whole reason city/stuntcam.js exists as a module is
// that "the camera's own geometry had nowhere to be checked, so none of it ever was".
//
// `back` is stuntBack()'s answer, so a landing closes the shot in about four tenths of a second and
// every other ending hands the car back quietly over a second and a half - the ortho shot ends the way
// the perspective one does, out of the same function, rather than out of a number typed twice. dt is
// REAL seconds: the move is about what the eye sees, and the game clock is crawling at RATE.
export const stuntBlend=(e,on,dt,back)=>{
 const k=(e||0)+((on?1:0)-(e||0))*Math.min(1,Math.max(0,dt||0)*(on?STUNT.EASE_UP:back||STUNT.EASE_BACK))
 return k<.003?0:k
}
