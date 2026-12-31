// On foot: a crew member out of the car (city/game.js makes one when you get out, or walk away from a wreck).
// They run where you push (relative to the screen), face the way they aim, and shoot the Acorn Blaster: a hit
// dents a car (a police car wrecks at 0, its crew bails), breaks light things, scares traffic. Cars hurt them
// (a hit at speed knocks them flying); deep water drowns them; coins and repair kits work on foot too.
import {autos,clamp,distance,smooth} from './physics.js'
import {shotFoot,hurtFoot,scareDogs} from './foot.js'
import {ignite,shed} from './destruction.js'
import {impact} from './dynamics.js'
import {U,V} from './models.js'
import {ground as groundAt} from './terrain.js'
import {CHARS} from '../characters.js'
const TAU=Math.PI*2
// Base running speed, before terrain and character modifiers. Robert: "make the character able to
// run faster."
//
// 12.75 -> 15.5 on the flat (+22%), and the sprint multiplier 1.7 -> 1.95, so a sprint goes 21.7 ->
// 30.2 m/s (+39%). Both were raised rather than just one: lifting only the sprint would have left
// ordinary running - which is most of the time you spend on foot - exactly as it was, and lifting
// only the base would have made the sprint button matter less.
//
// For scale: a mid-range car's top speed is about 39 in these units and a fast one 53, so on foot
// you now move at about 40% of a car instead of 33%, and a sprint is comfortably quicker than city
// traffic. That is the point - the gap was wide enough that being on foot felt like a punishment.
//
// Nothing in tools/ pins this number: tools/footmove.mjs tests the TURN_ constants and the gait, not
// the speed, so this is free to tune. What it must not break is the gait's footfall timing, which is
// a function of speed - see gait() below.
export const RUN=15.5,SHOT=.17,RANGE=34,DAMAGE=9
// How far a shot reaches a thing that FLIES. This is the real reason Robert could not shoot a plane
// down even after the aim became three-dimensional: a shot reached 34 m, a police helicopter cruises
// at 14 m and is usually further than that away across the ground, so the bullet stopped short of it
// however well he aimed. Pointing the shot at the thing was necessary and not sufficient.
//
// Ground range stays 34 m - through a street, with walls and traffic in the way, that is a deliberate
// limit and changing it would change every fight on foot. This applies only to things in open sky.
export const AIR_RANGE=110   // see the note above: the police helicopter's own gun reaches 115 m
// sprint: 1.7 times a run, off a stamina bar that holds SPRINT seconds of it; the moment you stop sprinting it
// starts filling again (full in 12 s: REFILL a second); run it dry and you're out of breath till there's a little
// back (BREATH seconds' worth)
export const SPRINT=30,SPRINT_X=1.95,REFILL=2.5,BREATH=3
// DEEP WATER. There was a comment here saying "deep water: you can swim a little, not for long" over
// a line that read `w.wet=0`, and `w.wet` was never anything else - so you could swim to the far side
// of the ocean and arrive fresh. Robert: "what means drowning if you dont swim".
//
// So swimming costs BREATH, and running out of it is what drowns you. It is deliberately not a trap:
//
//   AIR       seconds of swimming on one lungful at the surface. A long way - you can cross the bay.
//   DIVE_AIR  the extra cost per second of being UNDER the surface: diving is three times as dear.
//   AIR_BACK  breath back per second once you are out of the water (full again in about seven).
//   DROWN     hit points a second once the breath is gone. 100 hp and 11 a second is nine seconds of
//             warning you can still swim through - there is no frame in which the game kills you.
//   AIR_WARN  the share of the breath left when the game says so out loud.
//
// `w.wet` is the number the HUD already draws: main.js shows a red "Deep water!" bar at w.wet/2.6 for
// anyone on foot, and it was drawing 0 for ever. It is filled here, after a few seconds' grace so that
// wading out and back does not flash a warning at you.
export const AIR=26,DIVE_AIR=2.2,AIR_BACK=3.8,DROWN=11,AIR_GRACE=.22,AIR_WARN=.42,WET_FULL=2.6
// How deep you can get, and how fast. Hold the jump key (or look down and swim) to go under; let go
// and you float back up, because a body does. Out of breath you sink whether you like it or not.
export const DIVE_MAX=5.2,DIVE_DOWN=2.5,DIVE_UP=2.1,SINK=1.35
// what each fighter is good at (characters.js CHARS[].power)
export const perks=ch=>({hp:ch===1?250:100,run:ch===3?1.3:1,guns:ch===2?2:1,coins:ch===0?2:1,bust:ch===4?.5:1,lives:ch===5?1:0,hop:ch===6})
export function walker(id,x,y,a,ch,pal=0){
 const k=perks(ch)
 return {id,who:'player',walker:true,ch,pal,x,y,z:0,vx:0,vy:0,vz:0,a,aim:a,v:0,forward:0,r:.42,ext:0,hp:k.hp,maxHp:k.hp,hit:0,
  p:{mass:85,w:.8,l:.8,armor:1,name:CHARS[ch]?.name||'On foot',speed:RUN*k.run},phase:0,moving:false,cool:0,surface:'road',wet:0,inv:0,air:AIR,dive:0,under:false,swim:false,warned:0,
  drift:0,age:0,flip:0,down:0,ctrl:{},perk:k,stam:SPRINT,sprint:false,tired:false}
}
// the screen's directions on the ground: right is (U, V), up the screen is (-V, U) (models.js)
export const screenDir=(right,up)=>({x:U*right-V*up,y:V*right+U*up})

// A KEY IS ON OR OFF. A STICK IS NOT.
//
// Robert, on the chase camera: "right now it feels lazy cause you cant go in all directions, its like
// they are limitsed to just up down left right and diagnolly". He was right, and it was not the
// camera: forward was 1 or 0 and sideways was 1 or 0, so the pair could only ever name the eight
// corners of a square. Every angle between them existed in the maths and no keyboard could reach one.
//
// So the keys drive a VIRTUAL STICK: each axis travels toward what is held rather than snapping to
// it, which means pressing W and then A sweeps the vector through every angle between straight ahead
// and the diagonal, and releasing A sweeps it back. A real stick is already analog and is barely
// touched by this, because the rates are faster than a thumb: 0 to full in 130 ms pushing, 75 ms
// letting go or reversing, which is quicker than any of the three ways a human can move a stick.
// (named analogStick, not stick: main.js already has a `stick` of its own for the phone's on-screen
//  thumbsticks, and two things of one name in one file is a whole session - see AGENTS.md on isOptions)
export const STICK_RISE=5.2,STICK_FALL=9.5
export function analogStick(s,f,r,h){
 const to=(cur,want)=>{
  const step=(Math.abs(want)>Math.abs(cur)&&want*cur>=0?STICK_RISE:STICK_FALL)*h
  return Math.abs(want-cur)<=step?want:cur+Math.sign(want-cur)*step
 }
 s.f=to(s.f||0,clamp(f,-1,1));s.r=to(s.r||0,clamp(r,-1,1))
 return s
}
// What main.js actually asks for. The ramp is for KEYS - a thumb on a real stick is already giving a
// continuous value and has every right to be obeyed the instant it moves - so the two kinds of input
// are kept apart and only the digital half is ramped. Ramping both would have been the lazy version
// of this fix and would have put 190 ms of treacle between a controller and the game.
export function moveAxes(s,digital,analog,h){
 analogStick(s,digital.f,digital.r,h)
 return {f:clamp(s.f+analog.f,-1,1),r:clamp(s.r+analog.r,-1,1)}
}
// the shortest way round from one heading to another
export const turnTo=(from,to,rate,h)=>{
 const d=((to-from+Math.PI)%TAU+TAU)%TAU-Math.PI,m=rate*h
 return from+(Math.abs(d)<=m?d:Math.sign(d)*m)
}
// A person does not back-pedal or side-step as fast as they run. Scaled by the angle between where
// you are pointed and where you are going: full ahead, four fifths across, three fifths backwards -
// and every angle between those is its own speed, which is the other half of what a full analog
// direction is worth. With eight directions it could only ever have been three numbers.
export const BACKSTEP=.62,SIDESTEP=.82
export function gait(a,mx,my){
 const n=Math.hypot(mx,my)
 if(!n)return 1
 const d=(Math.sin(a)*mx+Math.cos(a)*my)/n              // 1 straight ahead, 0 across, -1 behind
 return d>=0?SIDESTEP+(1-SIDESTEP)*d:SIDESTEP+(SIDESTEP-BACKSTEP)*d
}
// How fast the body comes round. Quick on the spot, lazier at a run - a sprinting person turns in an
// arc, they do not pivot. AIM is the body following the camera when you are aiming: near enough to
// instant to feel direct, slow enough that a flick of the mouse swings the shoulders round rather
// than teleporting them. The SHOT is not smoothed - that goes exactly where the crosshair is.
export const TURN_STILL=15,TURN_RUN=6.4,TURN_AIM=17

// A GRADIENT COSTS A PERSON SPEED. The world gained real hills and nothing on two legs noticed: an
// officer measured over the steepest ground on seed 413 ran 7.13 m/s up a slope of more than 15% and
// 6.99 on the level - uphill was FASTER, by the rounding. The player on foot was the same. A hillside
// that a car labours up and a person strolls up at a constant 12.75 m/s is a painted hill.
//
// The shape is Tobler's hiking function, which is the measured thing rather than a guess: speed falls
// off exponentially either side of a gentle DOWNhill optimum, because a descent costs a person
// something too once it is steep enough to have to brake against. Two exponents rather than Tobler's
// one, because a climb is much dearer than a descent of the same angle and one exponent cannot say so.
//
//   BEST   the gradient a person is quickest on - gently downhill, as Tobler has it
//   UP     how fast the cost climbs on an ascent     DOWN  the same on a descent
//   MIN    the floor. On a 45 degree cliff face this is 1.5 m/s - impractical, deliberately, so a
//          cliff reads as a cliff and you go round it; never zero, so nothing is ever STUCK on one.
//   MAX    the gain on that gentle downhill. Small on purpose: a run downhill should feel loose, not
//          like a speed boost.
//
// Measured against seed 413's street grades: 4% (downtown's steepest) costs 8%, 12% (a hillside
// street) costs 23%, 20% (an exceptional steep street) costs 36%.
export const SLOPE_BEST=-.05,SLOPE_UP=2.2,SLOPE_DOWN=1.5,SLOPE_MIN=.12,SLOPE_MAX=1.12
const SLOPE_NORM=Math.exp(SLOPE_UP*SLOPE_BEST)          // so that a level walk is exactly 1
export const slopePace=S=>{
 const d=S-SLOPE_BEST
 return clamp(Math.exp(-(d>0?SLOPE_UP:SLOPE_DOWN)*Math.abs(d))/SLOPE_NORM,SLOPE_MIN,SLOPE_MAX)
}
// The gradient the body is standing on, [dh/dx, dh/dy] - taken back out of the pitch and roll that
// game.js terrain() has ALREADY measured for it this frame, so a pedestrian costs no extra terrain
// sample. game.js sets tpitch = atan(sx*sin a + sy*cos a) and troll = atan(sx*cos a - sy*sin a); that
// matrix [[sin a, cos a],[cos a, -sin a]] is its own inverse, so the same multiplication undoes it.
// On a deck this is the DECK'S slope, which is right: a bridge ramp is a hill to walk up as well.
export function groundSlope(b){
 const s=Math.sin(b.a||0),c=Math.cos(b.a||0),p=Math.tan(b.tpitch||0),r=Math.tan(b.troll||0)
 return [p*s+r*c,p*c-r*s]
}
// ...and the gradient along a direction of travel: + climbing, - descending, 0 along the contour.
// Walking ACROSS a slope has to be near enough free, or a hillside becomes a tax on every direction
// rather than a shape with an easy way up it.
export function grade(b,mx,my){
 const n=Math.hypot(mx,my)
 if(!n)return 0
 const [sx,sy]=groundSlope(b)
 return (sx*mx+sy*my)/n
}

// TWO GROUNDS, NOT ONE - BETWEEN TWO BODIES.
//
// AUDIT.md records this fault for a world item against a car: the item's `h` is measured above the
// ground under ITSELF, the car's `z` above the ground under IT, and comparing the two directly is
// only right on the flat. `world.inWay()` is the answer to that, and it is used everywhere it should
// be - city/walker.js and city/foot.js both ask it about walls, rocks and trees.
//
// Every comparison of one BODY against another had exactly the same fault and nothing had caught it,
// because until the city had hills there was nothing to catch. An officer's z and yours are each
// measured from the ground under that body, so two people standing either side of a 3 m bank both
// read z = 0 and the game called them level. Measured on seed 413 over the 24 steepest places in a
// 1 km square: in 61 of 7,212 frames with an officer inside grabbing range the old test said "level"
// while the two of them were as much as 2.26 m apart in real height, and 932 of 13,400 frames of
// officers shouldering each other aside were decided on the wrong height. That is an arm through an
// embankment, a car running you over from a road below you, and two officers standing in each other
// on a terrace.
//
// `high(b,g)` is a body's height above sea level, the one number two bodies can be compared in. It
// costs nothing in the game: every car, walker and officer already carries the ground under it as
// `b.G`, sampled this frame by game.js and foot.js. The fallback samples the terrain, and is there
// for the few bodies nothing records a ground for (an aircraft, the UFO) and for a body stepped
// outside the main loop - never silently zero, which would read as sea level on a mountainside.
export const high=(b,g)=>(b.G??(g?.world?groundAt(g.world.seed,b.x,b.y):0))+(b.z||0)
export const apart=(a,b,g)=>Math.abs(high(a,g)-high(b,g))
export function step(g,w,cmd,h){
 w.age+=h;w.hit=Math.max(0,w.hit-h);w.cool-=h;w.down=Math.max(0,w.down-h);w.inv=Math.max(0,w.inv-h)
 if(w.downed){cmd={};w.down=Math.max(w.down,1);w.inv=Math.max(w.inv,1)}     // (downed: lying there, nothing touches you)
 // (inside a building: a floor - inside.js)
 const ground=w.inside?'road':g.world.surface(w.x,w.y);w.surface=ground
 // in deep water you swim: slower, head and shoulders above it, the gun kept dry. Swim too long and you
 // drown (see AIR above); hold the jump key to dive under it (and see what is down there - third.js).
 const wasSwim=w.swim
 w.swim=ground==='water'&&w.z<.3
 if(w.swim&&!wasSwim)g.spray(w.x,w.y,'#eafcff',9,.2,false,.3)
 water(g,w,cmd,h)
 // lava burns: you don't last long in it
 if(ground==='lava'&&w.z<.3&&!w.downed){w.hp=Math.max(0,w.hp-h*70);w.hit=.3;if(Math.random()<h*25)g.spray(w.x,w.y,'#ff7a2a',1,.35,true,.6)}
 // moving: the stick (or keys) in screen terms; knocked down, you lie there a moment
 // (the 3D view sends where to go on the ground already - mx, my - relative to its camera; the 2D one, screen terms)
 let mx=0,my=0
 if(!w.down){if(cmd.mx!=null){mx=cmd.mx;my=cmd.my}else{const d=screenDir(cmd.turn||0,(cmd.gas||0)-(cmd.brake||0));mx=d.x;my=d.y}}
 const n=Math.hypot(mx,my);if(n>1){mx/=n;my/=n}
 // sprinting: while you run (not swimming, not knocked down), as long as there's breath left
 if(w.stam==null)w.stam=SPRINT
 if(cmd.sprint&&n>.15&&!w.down&&!w.swim&&!w.tired&&!w.chute&&w.stam>0){w.sprint=true;w.stam=Math.max(0,w.stam-h);if(w.stam<=0)w.tired=true}
 else{w.sprint=false;w.stam=Math.min(SPRINT,w.stam+h*REFILL);if(w.tired&&w.stam>=BREATH)w.tired=false}
 // (under a parachute you steer it gently, at half a run)
 const speed=w.p.speed*(w.swim?(w.under?.5:.55):ground==='sand'||ground==='mud'||ground==='snow'?.8:1)*(w.sprint?SPRINT_X:1)*(w.chute&&w.z>0?.5:1)
 // (on ice your feet slide: slow to get going, slow to stop)
 const grip=w.z>(w.floor||0)+.05?.6:ground==='ice'?2.2:n>.15?9.5:12.5
 // THE HILL YOU ARE WALKING UP (slopePace above). Only with your feet on something: swimming, falling
 // and hanging under a parachute all happen over a slope that has nothing to do with how you move.
 w.grade=w.swim||w.chute||w.z>(w.floor||0)+.05?0:grade(w,mx,my)
 // a step across or backwards is shorter than a stride forward (gait), measured against where the
 // body is actually pointed - so turning to face your run is itself a little acceleration
 const pace=speed*gait(w.a,mx,my)*slopePace(w.grade)
 w.vx=smooth(w.vx,mx*pace,h*grip);w.vy=smooth(w.vy,my*pace,h*grip)
 w.moving=n>.15&&!w.down
 // THE BODY TURNS, it does not cut. Both of these used to be assignments, so the shoulders snapped
 // from one heading to the next between frames - which is the other half of why running on foot read
 // as eight fixed directions even once the stick could name all of them.
 if(cmd.face&&cmd.aim!=null&&!w.down)w.a=turnTo(w.a,cmd.aim,TURN_AIM,h)
 else if(w.moving)w.a=turnTo(w.a,Math.atan2(mx,my),TURN_STILL-(TURN_STILL-TURN_RUN)*Math.min(1,w.v/Math.max(1,w.p.speed)),h)
 // facing: where you aim if you are aiming, else where you run
 w.aim=cmd.aim!=null?cmd.aim:w.a
 w.lift=cmd.lift!=null?cmd.lift:0
 if(cmd.aim!=null&&!w.moving)w.a=turnTo(w.a,cmd.aim,TURN_AIM,h)
 w.phase+=h*Math.hypot(w.vx,w.vy)*1.6
 // One jump per press. The duck keeps the higher leap.
 // (w.floor: a deck under you - roads.js - or 0, the ground)
 const fl=w.floor||0
 if(cmd.hand&&!w.jumpHeld&&w.z<=fl+.04&&!w.down&&!w.downed&&!w.swim&&!w.chute){w.vz=w.perk.hop?7.2:6;w.z=fl+.01}
 w.jumpHeld=!!cmd.hand
 w.x+=w.vx*h;w.y+=w.vy*h;w.vz-=20*h
 // a parachute (out of an aircraft up high: city/game.js eject): down at 3.5 m/s at most, and no hard landing
 if(!w.chute&&!w.inside&&w.vz<-6&&w.z-fl>9)w.chute=true
 if(w.chute)w.vz=Math.max(w.vz,-3.5)
 w.z+=w.vz*h
 if(w.chute&&w.z<=fl){w.chute=false;g.spray(w.x,w.y,'#d9c7a6',6,.25)}
 // landing: a long fall hurts (from about 6 m up), a very long one can kill you; deep water breaks the fall
 if(w.z<=fl||w.deck&&w.z<=fl+.3&&w.vz<.5){
  if(w.vz<-14&&(ground!=='water'||fl>0)&&!w.downed){
   const dmg=(-w.vz-14)*6.5;w.hp=Math.max(0,w.hp-dmg);w.hit=.6;w.down=Math.max(w.down,.6+Math.min(1,dmg*.012));w.inv=Math.max(w.inv,1.5)
   w.vx*=.3;w.vy*=.3;g.spray(w.x,w.y,'#c9b18c',10,.3);g.emit('hit',{force:clamp(dmg*.02,.2,.8),who:w})
  }
  w.z=fl;w.vz=0
 }
 w.v=Math.hypot(w.vx,w.vy);w.forward=w.v
 // walls, trees, posts: step round them
 //
 // TWO GROUNDS, NOT ONE - the same fault the cars had, which is why you could jump through a boulder
 // standing up the slope from you and be stopped by one floating in the air down the slope. A thing's
 // h and z0 are heights above the ground under ITS OWN middle; your z is your height above the ground
 // under YOU. They are only equal on the flat, and `o.g` - which is what this used to compare - is
 // recorded by a handful of generators and missing from boulders, crags and trees, which is to say
 // from everything in the hills where the two differ by metres. world.inWay() samples the ground
 // under the thing itself and is the one answer the cars, the rockslides and the AI's routes all use.
 for(let o of g.world.near(w.x,w.y,2.5)){
  if(!o.block||!g.world.inWay(o,w.z,w.G,1.7))continue
  const dx=w.x-clamp(w.x,o.x-o.w/2,o.x+o.w/2),dy=w.y-clamp(w.y,o.y-o.l/2,o.y+o.l/2),d=Math.hypot(dx,dy)
  if(d<w.r){
   if(d>1e-4){w.x+=dx/d*(w.r-d);w.y+=dy/d*(w.r-d)}
   else{const ex=o.w/2-Math.abs(w.x-o.x),ey=o.l/2-Math.abs(w.y-o.y);if(ex<ey)w.x+=Math.sign(w.x-o.x||1)*(ex+w.r);else w.y+=Math.sign(w.y-o.y||1)*(ey+w.r)}
  }
 }
 // (the wake you push: a little spray off your shoulders as you go)
 if(w.swim&&w.moving&&Math.random()<h*6)g.spray(w.x-Math.sin(w.a)*.75,w.y-Math.cos(w.a)*.75,'#eafcff',1,.11,true,.2)
 // cars: a slow one pushes you aside, a fast one runs you over
 // (invulnerable after a hit: cars - parked or moving - pass straight through you)
 if(w.inv<=0&&w.z-fl<1.5)for(let a of g.cars){     // (up in the air - a parachute, a jump - cars pass under you)
  if(a.hp<=0&&a.v<1)continue
  if(Math.abs(a.x-w.x)>4||Math.abs(a.y-w.y)>4||apart(a,w,g)>1.2)continue   // (real heights, not z against z: `high` above)
  const s=Math.sin(a.a),c=Math.cos(a.a),lx=(w.x-a.x)*c-(w.y-a.y)*s,ly=(w.x-a.x)*s+(w.y-a.y)*c
  const hx=a.p.w/2+w.r,hy=a.p.l/2+w.r
  if(Math.abs(lx)>=hx||Math.abs(ly)>=hy)continue
  // (run over: only by a car that is itself moving, toward you - walking into a parked car doesn't knock you down)
  const dd=Math.hypot(w.x-a.x,w.y-a.y)||1,closing=(a.vx*(w.x-a.x)+a.vy*(w.y-a.y))/dd,rel=Math.max(0,closing)+a.v*.25
  // (after a hit you can't be hit again for a while - 2.5 s, flickering: time to get up and get away)
  if(a.v>5.5&&closing>3&&!w.down&&w.inv<=0){
   // (it hurts, but you can take several: at most 18 a hit - five or six from police cars at full speed)
   const dmg=clamp((rel-4)*1.1,2,18);w.hp=Math.max(0,w.hp-dmg);w.hit=.6;w.down=.9;w.inv=2.5
   w.vx=a.vx*.8+(w.x-a.x)*2;w.vy=a.vy*.8+(w.y-a.y)*2;w.vz=4+rel*.12;w.z=fl+.05
   g.spray(w.x,w.y,'#ffcb3c',10);g.emit('hit',{force:clamp(dmg*.02,.2,.8),who:w})
   if(a.who==='police'&&g.level)g.heat+=.4
  }
  // out of its way: along whichever side is nearer
  if(Math.abs(lx)/hx>Math.abs(ly)/hy){const push=(hx-Math.abs(lx))*Math.sign(lx||1);w.x+=c*push;w.y-=s*push}
  else{const push=(hy-Math.abs(ly))*Math.sign(ly||1);w.x+=s*push;w.y+=c*push}
 }
 // coins and repair kits
 for(let o of g.world.near(w.x,w.y,1.6)){
  if(o.type==='coin'&&Math.abs(high(w,g)-g.world.base(o))<1.9){g.world.break(o);g.coins+=w.perk.coins;g.score+=50*w.perk.coins;g.spray(o.x,o.y,'#8dff9e',7,.14);g.emit('coin')}
  else if(o.type==='repair'&&w.hp<w.maxHp&&Math.abs(high(w,g)-g.world.base(o))<1.9){g.world.break(o);w.hp=Math.min(w.maxHp,w.hp+40);g.award(50,'Patched up');g.emit('repair');g.healed?.(w)}
 }
 // the Acorn Blaster
 if(cmd.fire&&w.cool<=0&&!w.down&&!w.swim){
  w.cool=SHOT
  for(let gun=0;gun<w.perk.guns;gun++)shoot(g,w,w.aim+(gun?.06:0)+(w.perk.guns>1?-.03:0),gun,w.lift||0)
 }
}
// WATER, BREATH AND DROWNING - everything that happens to a body in deep water, in one place so that
// tools/swimming.mjs can run it without a renderer.
//
// The depth is its own field, `w.dive`, and NOT `w.z`. This is the same trap tools/drowning.mjs
// records for cars: the terrain follower clamps a body's height at its floor every frame
// (`w.z=fl` in step above), so there is no way to push anything below the ground through the physics,
// and an hour was lost to a "sunk" car that sat on the surface. The renderer subtracts `dive`.
export function water(g,w,cmd={},h=0){
 if(w.air==null)w.air=AIR
 if(w.dive==null)w.dive=0
 if(!w.swim){
  // out of it: your breath comes back, and you are at the surface
  w.air=Math.min(AIR,w.air+h*AIR_BACK)
  w.dive=Math.max(0,w.dive-h*DIVE_UP*2.5)
  w.wet=Math.max(0,(w.wet||0)-h*WET_FULL*.85)
  w.under=false
  if(w.air>AIR*AIR_WARN)w.warned=0
  return
 }
 // DOWN while you hold the jump key - or look down and swim, which is what a mouse wants to do - and
 // UP the moment you let go, because a body floats. Knocked down, or out of breath, you have no say.
 const spent=w.air<=0
 const want=w.downed||w.down>0?0:cmd.hand?1:(cmd.lift||0)<-.45&&w.moving?1:0
 if(spent)w.dive=Math.min(DIVE_MAX,w.dive+h*SINK)
 else if(want)w.dive=Math.min(DIVE_MAX,w.dive+h*DIVE_DOWN)
 else w.dive=Math.max(0,w.dive-h*DIVE_UP)
 w.under=w.dive>.55                      // the head is below the surface: no air, and the reef view
 w.air=Math.max(0,w.air-h*(w.under?DIVE_AIR:1))
 // the HUD's "Deep water!" bar (main.js reads w.wet/2.6): nothing for the first few seconds, then it
 // fills steadily for the rest of the lungful, so the warning arrives with time left to act on it
 const used=1-w.air/AIR
 w.wet=used<=AIR_GRACE?0:WET_FULL*Math.min(1,(used-AIR_GRACE)/(1-AIR_GRACE))
 // said out loud as well, once each per swim - a bar you have never seen before is not a warning
 const step=spent?2:w.air<=AIR*AIR_WARN?1:0
 if(step>(w.warned||0)){
  w.warned=step
  g.emit?.('dispatch',{text:step>1?'Out of breath! Get to shore - you are drowning':'Running out of breath - head for the shore'})
 }
 // DROWNING. Not a death: a drain, at DROWN a second, so a full fighter has nine seconds of swimming
 // left after the warning and reaching any shore in that time saves them. game.js turns hp 0 on foot
 // into the ordinary Wasted, so there is one death in the game and it already has a camera.
 if(spent&&!w.downed){
  w.hp=Math.max(0,w.hp-h*DROWN);w.hit=Math.max(w.hit,.25)
  if(Math.random()<h*10)g.spray?.(w.x+(Math.random()-.5)*.6,w.y+(Math.random()-.5)*.6,'#dff2fb',1,.2,true,.45)
 }
 // bubbles off you while you are under
 if(w.under&&Math.random()<h*(5+(w.moving?6:0)))
  g.spray?.(w.x+(Math.random()-.5)*.5,w.y+(Math.random()-.5)*.5,'#dff2fb',1,.14,true,.3)
}
// The first thing a line meets: a car, an officer, or something solid in the world. Run twice for
// every shot - once down the CAMERA'S centre line, to find out what the crosshair is actually sitting
// on, and once from the muzzle, which is where the bullet really leaves from. `min` skips the stretch
// of the camera's line that runs through you and past your own shoulder.
function trace(g,x0,y0,z0,sx,sy,sh,wz,min=0){
 let best=AIR_RANGE,hit=null,kind=''
 for(let a of g.cars){
  if(a.who==='player'&&!a.parked)continue
  const dx=a.x-x0,dy=a.y-y0,dz=(a.z||0)+ (a.who==='air'?1.6:.6) - z0
  // how far along the shot this thing lies, and how far off the line it sits - in THREE dimensions, so
  // something above you is found by looking up at it rather than ignored
  const along=dx*sx+dy*sy+dz*sh
  if(along<min||along>best)continue
  const ox=dx-sx*along, oy=dy-sy*along, oz=dz-sh*along
  const off=Math.hypot(ox,oy,oz)
  // an aircraft is a big target and a long way off, so it gets a little help; a car on the road does not
  const flies=a.p.cls==='plane'||a.p.cls==='heli'||a.who==='air'
  if(!flies&&along>RANGE)continue                       // ground targets keep the old 34 m
  // a plane's `w` is 1.9 m - the FUSELAGE, not the wingspan. Its length is the honest measure of how
  // big a thing it is to hit while it crosses the sky.
  const room=flies?Math.max(a.p.l*.55,5):a.p.w*.55+.3
  if(off<room){best=along;hit=a;kind='car'}
 }
 // (the police on foot: foot.js)
 {const [b,f]=shotFoot(g,x0,y0,sx,sy,wz,best);if(f&&b>=min){best=b;hit=f;kind='foot'}}
 // walls and things, now walked in three dimensions as well: a shot angled up over a fence clears it
 // instead of stopping dead against it, which is what you expect when you are aiming over something.
 // walls only ever need checking over the ground range: a shot into open sky meets nothing
 for(let d=Math.max(1,min);d<Math.min(best,RANGE);d+=.6){
  const x=x0+sx*d,y=y0+sy*d,z=z0+sh*d
  const o=g.world.near(x,y,.8).find(o=>o.block&&o.type!=='ramp'&&Math.abs(x-o.x)<o.w/2+.15&&Math.abs(y-o.y)<o.l/2+.15&&(o.z0||0)+o.h>z&&(o.z0||0)<z)
  if(o){best=d;hit=o;kind='thing';break}
 }
 return {best,hit,kind}
}
// one shot: at whatever the crosshair is on, from the gun, to the first car, thing or wall it meets
export function shoot(g,w,aim,gun=0,lift=0){
 // A shot goes where the CROSSHAIR points, up as well as along. `aim` is only a compass direction; the
 // camera's pitch used to be thrown away here, so every bullet left flat and a police helicopter
 // directly overhead was literally unhittable - you could put the crosshair dead on it and the shot
 // would leave horizontally.
 //
 // The lift is clamped: looking straight down should not put a bullet through your own feet.
 const up=Math.max(-.9,Math.min(1.35,lift))
 const ch=Math.cos(up)
 let sx=Math.sin(aim)*ch,sy=Math.cos(aim)*ch,sh=Math.sin(up)
 const side=gun?-1:1
 const x0=w.x+sx*.7+Math.cos(aim)*.25*side,y0=w.y+sy*.7-Math.sin(aim)*.25*side
 const z0=(w.z||0)+1.05
 // THE PARALLAX, which is what made a shot land beside what you were pointing at. The crosshair is the
 // centre line of a camera 4.4 m behind your shoulder and 1.25 m to the right of it (third.js). Firing
 // along the same HEADING from the muzzle draws a line parallel to that one - a metre to its left and
 // most of a metre below it, at ten metres and at thirty alike. Nothing about the heading was wrong,
 // which is why looking at the angles never found it.
 //
 // So: look down the camera's line first and find the POINT the crosshair is on, then fire the gun at
 // that point. Dead on at every range, which is what every third-person shooter does and what the
 // player has every right to expect. Without an eye - a flat view, or the crew and the tests, which
 // call this straight - the shot keeps its heading exactly as before.
 const eye=g.eye&&g.eye[w.id]
 if(eye&&g.t-(eye.t||0)<.3){
  const gap=Math.hypot(eye.x-w.x,eye.y-w.y,eye.z-(w.z||0)-1.05)
  const look=trace(g,eye.x,eye.y,eye.z,sx,sy,sh,eye.z-1.05,gap+.6)
  // what it is on, or - pointed at open sky - a point far enough out that the gun lines up with it
  const d=look.hit?look.best:RANGE*2.4
  const vx=eye.x+sx*d-x0,vy=eye.y+sy*d-y0,vz=eye.z+sh*d-z0,n=Math.hypot(vx,vy,vz)||1
  sx=vx/n;sy=vy/n;sh=vz/n
 }
 let {best,hit,kind}=trace(g,x0,y0,z0,sx,sy,sh,w.z)
 // A CAR PARKED AT THE KERB is not one of g.cars at all: it is a world prop with mat 'stone', so every
 // shot at one threw a puff of dust and did nothing - no health, no sparks, no wreck, no explosion.
 // The streets are full of them, so "shoot a car until it blows up" failed on nearly every car a
 // player walks past. Driving into one has always turned it into a real car (game.js collide ->
 // unpark); shooting it does the same now, and everything below then treats it as the car it is.
 if(kind==='thing'&&hit&&hit.type==='curbCar'&&!hit.gone&&g.unpark){hit=g.unpark(hit);kind='car'}
 const x1=x0+sx*best,y1=y0+sy*best,z1=z0+sh*best
 // THE SHOT ITSELF. It used to be one thin line and nothing else, which is why it read as cheap.
 // Now: a bright core with a wider warm halo behind it, a muzzle flash at the barrel, and sparks and
 // smoke thrown out of the ejection port - the things you actually see when a rifle goes off.
 g.fx.push({x:x0,y:y0,z:z0,x1,y1,z1,tracer:true,air:true,age:0,dur:.055,col:'#ffffff',wide:true})
 g.fx.push({x:x0,y:y0,z:z0,x1,y1,z1,tracer:true,air:true,age:0,dur:.11,col:'#ffd27a'})
 // the flash: a short, fat stub of light right at the muzzle
 g.fx.push({x:x0,y:y0,z:z0,x1:x0+sx*1.5,y1:y0+sy*1.5,z1:z0+sh*1.5,tracer:true,air:true,age:0,dur:.045,col:'#fff6d0',wide:true})
 // sparks out of the barrel and the port, and a wisp of smoke after them
 for(let k=0;k<4;k++)g.spray(x0+sx*.5+(Math.random()-.5)*.3,y0+sy*.5+(Math.random()-.5)*.3,
  Math.random()<.5?'#ffd24a':'#ff8a2a',1,.1,false,z0+sh*.5)
 if(Math.random()<.5)g.spray(x0+sx*.3,y0+sy*.3,'#b9b4ac',1,.3,true,z0+.1)
 g.emit('shot',{who:w})
 scareDogs(g,x1,y1,w.z)
 if(kind==='foot'){hurtFoot(g,hit);g.spray(x1,y1,'#ffcb3c',4,.12,false,z1)}
 if(kind==='car'){
  const a=hit
  // sparks AT the hit, not on the ground under it. An aircraft gets more of them, and brighter: it is
  // further away, and a hit you cannot see is a hit that did not happen as far as the player knows.
  const air=a.p.cls==='plane'||a.p.cls==='heli'||a.who==='air'
  g.spray(x1,y1,'#ffcb3c',air?9:4,air?.2:.12,false,z1)
  if(air){
   g.spray(x1,y1,'#fff3c4',4,.16,false,z1)
   g.spray(x1,y1,'#8d8a92',3,.4,true,z1)      // a puff of smoke off the panel
  }
  // through the glass: a car's cabin (near the middle of it, as the shot sees it) - the windscreen cracks, and the
  // driver may be hit: twice, and they're down (the car swerves off and rolls to a stop, empty: easy to take)
  if(a.p.cls==='car'&&a.hp>0){
   const off=Math.abs((a.x-x0)*sy-(a.y-y0)*sx),front=(Math.sin(a.a)*(x0-a.x)+Math.cos(a.a)*(y0-a.y))/(Math.hypot(x0-a.x,y0-a.y)||1)
   if(off<a.p.w*.36){
    const face=front>.45?'front':front<-.45?'back':'side'
    a.glass=Math.min(1,(a.glass||0)+(face==='front'?.34:.22));g.spray(x1,y1,'#d8f4ff',6,.12)
    if((a.who==='traffic'||a.who==='police')&&Math.random()<(face==='front'?.6:face==='side'?.4:.15)){a.driver=(a.driver??100)-55;if(a.driver<=0)driverDown(g,a)}
   }
  }
  if(a.hp>0&&a.p.tanker&&!a.blowAt){
   // a hit on the tank: fuel out, and a short fuse. Shooting it again shortens it.
   a.leak=(a.leak||0)+1
   g.spray(x1,y1,'#e8e2c8',5,.2,false,(a.z||0)+.7)
   if(a.leak>=2)ignite(g,a,Math.max(.35,1.4-a.leak*.3))
  }
  if(a.hp>0){
   const was=a.hp
   a.hp=Math.max(0,was-DAMAGE*(a.who==='police'?1:1.4));a.hit=.2
   // The panel crumples WHERE the bullet went in, and the car sheds its bumper, then its door, then a
   // wheel on the way down - the same marks a crash leaves, through the same two functions. A shot
   // used to leave nothing but sparks, so a car one shot from gone looked exactly like a car nobody
   // had touched. (A deltaV of 0: a bullet dents a panel, it does not bend the steering rack.)
   if(a.p.cls==='car'){impact(g,a,{x:x1,y:y1},was,0);shed(g,a,was)}
   if(a.who==='traffic'){a.scared=g.t;a.preferred=24}
   if(g.level&&a.who!=='police')g.heat+=.15
   if(!a.hp){
    g.spray(a.x,a.y,a.paint,8,.48);g.spray(a.x,a.y,'#626478',6,.6,true)
    if(a.who==='police'){g.award(150,'Cop car down');g.heat+=1.2}else g.award(40,'Wrecked it')
    // AND IT GOES UP. Robert: "if you shoot at a car for long enought then it should explode". The
    // absence of this one call was the whole bug - the fuse and the explosion were both already here,
    // and a crash lit them while sustained gunfire did not.
    ignite(g,a)
   }
  }
 }else if(kind==='thing'){
  const o=hit
  if(o.mat&&o.mat!=='stone'&&(o.mobile||['glass','plastic','leaves'].includes(o.mat)||(o.hp??99)<12)){
   g.world.break(o,g.t);g.spray(o.x,o.y,'#cb844f',8,.22);g.smashed++;g.award(10,'Shot it')
  }else{g.spray(x1,y1,'#d8d0bc',3,.1);if(o.mat&&o.mat!=='stone')g.world.update(o,{hp:(o.hp??30)-6})}
 }
}
// a driver shot: the car's theirs no more - it swerves off (a dead foot on the gas a moment), then rolls to a stop
export function driverDown(g,a){
 const was=a.who
 Object.assign(a,{driver:100,who:'parked',parked:true,coast:2.4,coastTurn:(Math.random()<.5?-1:1)*(.35+Math.random()*.4),coastGas:a.v>4?.3:0,goal:null})
 g.award(was==='police'?150:40,was==='police'?'Cop down':'Driver down');if(g.level)g.heat+=was==='police'?1.2:.6
 g.emit('driverdown',{was})
}
// the nearest car a crew member on foot could get into (and its driver kicked out)
// THE CAR THE DOTTED LINE POINTS AT, and the one the big button walks you to.
//
// Robert: "a dotted line will be drawn to the nearest car and clicking the big 'get in' icon will
// auto walk you to it". carNear() below answers a different question - is one close enough to climb
// into RIGHT NOW, within about two metres - and it is the right question for the key press. This is
// the one you can SEE from where you are standing.
//
// Same rules about what may be taken, so the line can never point at a car the button would refuse:
// not a legend's, not a wreck, not someone else's moving player car, nothing on another floor. A
// parked kerb car counts, exactly as it does for carNear, because taking one is how most runs start.
export const REACH=46
export function carToward(g,w,R=REACH){
 if(!w||w.inside)return null
 // A CAR THAT IS DRIVING AWAY IS A WORSE TARGET THAN A PARKED ONE TWICE AS FAR, because you walk
 // at about 9 m/s and traffic does forty. Walking at a moving car mostly ends in the walk timing
 // out somewhere you did not want to be, so one that is moving is scored as if it were further
 // off - by how fast it is going - rather than being refused outright: on an empty road at night
 // the only car in sight IS a moving one, and the walk should still try.
 let best=null,bd=R*R
 for(const a of g.cars){
  if(a.who==='legend'||a.hp<=0||(a.who==='player'&&!a.parked)||a.z-(a.floor||0)>.5)continue
  const dx=a.x-w.x,dy=a.y-w.y
  const d=Math.hypot(dx,dy)+Math.min(R,Math.abs(a.v||0)*1.6)
  if(d*d<bd){bd=d*d;best=a}
 }
 // a parked kerb car is never moving, so it competes on its honest distance and usually wins
 if(Math.abs(w.z||0)<.9)for(const o of g.world?.near?.(w.x,w.y,R)||[]){
  if(o.type!=='curbCar'||o.gone)continue
  const dx=o.x-w.x,dy=o.y-w.y,d2=dx*dx+dy*dy
  if(d2<bd){bd=d2;best={...o,p:autos[o.model],z:0,parked:true,who:'parked',source:o}}
 }
 return best
}
export function carNear(g,w){
 let best=null,bd=1e9
 for(let a of g.cars){
  if(a.who==='legend'||a.hp<=0||(a.who==='player'&&!a.parked)||apart(a,w,g)>.9||a.z-(a.floor||0)>.5)continue
  const d=distance(a,w);if(d<a.p.l/2+1.9&&d<bd){bd=d;best=a}
 }
 if(!w.inside&&Math.abs(w.z||0)<.9)for(const o of g.world?.near?.(w.x,w.y,5)||[]){
  if(o.type!=='curbCar'||o.gone)continue
  const p=autos[o.model],d=distance(o,w)
  if(d<p.l/2+1.9&&d<bd){bd=d;best={...o,p,z:0,parked:true,who:'parked',source:o}}
 }
 return best
}
