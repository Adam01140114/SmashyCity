// Local driving only. The hunt owns sightings, routes and search goals.
// Nothing here can move a car, set its yaw, change grip or roll a crash.
import {clamp} from '../drive.js'
import {gearbox} from './dynamics.js'
import {roadLimit} from './physics.js'

// Keep clutch timing without playing the player's shift sound or touching
// their tachometer. A removed cruiser takes its transmission state with it.
const boxes=new WeakMap()
export function policeGearbox(a,h){
 let box=boxes.get(a)
 if(!box){
  box={gear:1,rpm:900,shift:0,emit(){}}
  boxes.set(a,box)
 }
 box.shift-=h
 gearbox(box,a,h)
}

// GETTING BOXED IN. Robert: "we need to make getting boxed in/arrested less forgiving, right now its
// away to easy to be surrounded by cops and just get away by doing bare mimum movments to reset the
// boxed in thing".
//
// He was describing a SWITCH. A cruiser alongside while you were under 3.2 m/s filled the bar; a
// single metre per second more and the fill stopped dead and the bar drained at .86 a second, two and
// a half times faster than it had ever filled. So the way out of a four-car box was to rock back and
// forth inside it. You never escaped and you were never taken - the bar just breathed.
//
// Two changes, and the second is the one that matters. Being hemmed in is now a MATTER OF DEGREE:
// shuffling at 5 m/s inside a ring of cars still counts, just more slowly, and it takes a real run -
// 8.6 m/s, about 31 km/h - before it stops counting at all. And the bar only drains quickly once you
// are genuinely CLEAR of them; while they still have you it ebbs at a fifth of that, so wriggling
// buys a little and breaking out buys the rest. More cars on you also fills it faster, which it
// never did past the second one.
export const BOX_SLOW=3.2, BOX_FREE=8.6, SHAKE=.22, CLEAR=.74
export function captureDelta(cops,v,walker=false,bust=1){
 const slow=walker?1.2:BOX_SLOW, free=walker?3:BOX_FREE
 const hold=cops>0?Math.max(0,Math.min(1,(free-v)/(free-slow))):0
 if(hold<=0)return -(cops>0?SHAKE:CLEAR)
 return (.23+.12*Math.min(4,cops))*(walker?1.6:1)*bust*hold
}

// HOW FAST A CRUISER IS ALLOWED TO WANT TO GO.
//
// Robert: "we need to make the cops spawning harder, right now 1-4 stars is really easy. lets make
// the cops speed faster".
//
// He is describing an arithmetic fact rather than a feeling. A chasing cruiser's goal speed was
// `a.p.speed * a.nerve` - the car's STAT, times a timidity factor of .77 to .99. A patrol's stat is
// 35 m/s, so it asked for 27 to 34.6. The player's car is not capped by that stat at all:
// physics.js roadLimit brings everything on four wheels to at least 44 m/s, and an ordinary saloon
// comes out at 49.8. The police were asking for two thirds of what you were doing, so on any
// straight you simply left, and no amount of driving skill was involved.
//
// So a cruiser is held to the SAME number the player's car is - its roadLimit - scaled by how
// serious the level is. One star is deliberately beatable in a quick car (.86 of it, about 42 m/s
// against a saloon's 49.8); by four stars they match you and past that they have the edge, which is
// what the last two stars are FOR. Nerve still varies a driver, but over a tenth of the range
// rather than a quarter: a nervous officer drives differently, he does not drive a slower car.
// HOW FAST THE POLICE DRIVE, as a multiple of what their own car will do on a road.
//
// Robert: "make the cops harder to avoid right now stars 1-3 are still way too easy." Measured, he was
// describing arithmetic: at one star a cruiser chased at 42.5 m/s while an ORDINARY sedan does 49.8,
// so the player was 17% faster than the law and escaping was holding the throttle down in a straight
// line. Two stars was 4.8 m/s slower, three was 2.4. Only at four did the police match a mid car.
//
// So the whole curve goes up and the bottom of it goes up most: one star is 48.4 now, which is a shade
// under a sedan and over a van, and the gap you have to open has to be opened by driving rather than
// by waiting. The top is still escapable in the quick cars - six stars is 55.8 against a Nova's 57.9 -
// because a chase you cannot ever win is not a chase, it is a timer.
// ...and on to ten. The climb per star eases off at the top rather than running away: the police at
// ten are 1.22 of their own road limit, which is quick enough that nothing in the game outruns them
// in a straight line and slow enough that a good line through traffic still loses them. Past that it
// stops being a chase and becomes a timer with sirens.
export const PURSUIT_PACE=[0,.98,1.01,1.04,1.07,1.10,1.13,1.16,1.185,1.205,1.22]
export function chaseSpeed(a,level){
 const k=PURSUIT_PACE[Math.max(0,Math.min(PURSUIT_PACE.length-1,level|0))]??1
 return roadLimit(a.p)*k*(.93+.07*(a.nerve??.88))
}

export function sideways(a){
 return a.v>5&&Math.abs(a.tireAngle||0)>.98&&!a.air
}

// Only use this on a visible target. Approach a rear quarter from the side the unit already
// occupies, without crossing through the car. Six: the second unit leaves braking room and takes
// over if the first misses.
//
// FROM THREE STARS, NOT FIVE. Robert: "also make it harder to get away from the cops ... these cops
// are just too easy right now". Measured before changing anything, the thing that made a low-star
// chase feel like a parade was that NOBODY EVER CLOSED. This function is the only code in the game
// that puts a cruiser on your rear quarter, and it began at five - so at one to four stars the
// police followed you, at whatever speed, and never once tried to do anything about it. More cars
// and more pace had both already been tried (the two long notes above) and the complaint survived
// both, which is what a missing BEHAVIOUR looks like from the outside.
//
// Three is where the chase is a chase: it is also where the roadblocks start, for the same reason.
// What stays at six is the two-car version below, where a second unit hangs back with braking room
// and takes over if the first misses - that is a coordinated manoeuvre and it belongs at the top.
//
// WHY THIS IS NOT "BEING RAMMED WITH NO COUNTERPLAY". It is a POSITION, not a shunt: it asks for a
// point off the rear quarter, only above 9 m/s, only inside 42 m, only from a side the unit is
// already on, and only where world.clear() says it can go without driving through you. Whatever
// contact happens is still the two cars' own physics. And the counterplay is the one the whole
// pursuit runs on - put something between you, or open the gap.
export const PRESSURE_FROM=3
export function pressureLine(g,a,p,goal,d){
 if(g.level<PRESSURE_FROM||p.walker||p.v<9||d>42||p.deck||a.deck)return goal
 const s=p.vx/p.v,c=p.vy/p.v
 const gap=(p.x-a.x)*s+(p.y-a.y)*c
 if(gap<2||Math.cos(a.a)*c+Math.sin(a.a)*s<.58)return goal
 const side=Math.sign((a.x-p.x)*c-(a.y-p.y)*s)||(a.id%2?1:-1)
 const backup=g.level>=6&&g.cars.some(b=>{
  if(b===a||b.who!=='police'||b.hp<=0||sideways(b)||b.reverse>0||Math.abs(b.z-a.z)>2)return false
  const lead=(p.x-b.x)*s+(p.y-b.y)*c
  return lead>0&&lead<gap-2&&Math.abs((p.x-b.x)*c-(p.y-b.y)*s)<5&&b.v>6
 })
 if(!backup&&d>24)return goal
 const offset=side*(backup?3.4:clamp((gap-3)*.29,.65,2.8))
 const behind=backup?11:1.4
 const x=p.x+c*offset-s*behind,y=p.y-s*offset-c*behind
 if(!g.world.clear(a,{x,y},a.r)||!['road','bridge'].includes(g.world.surface(x,y)))return goal
 a.line=backup?'Cover':'Quarter'
 return {x,y,speed:backup?Math.min(goal.speed,Math.max(5,p.v+(gap-behind)*.9)):goal.speed}
}

// Steering decisions are sampled at each officer's normal reaction interval.
// A late decision at speed can carry a locked rear axle past the exit.
export function policeDrive(g,a,delta,goal,turn,speed,obstructed){
 const chasing=a.state==='Pursuing'||a.state==='Intercepting'
 const level=chasing?g.level:0
 const beta=a.tireAngle||0,slip=Math.abs(beta),bend=Math.abs(delta)
 const nerve=clamp(((a.nerve??.88)-.77)/.22,0,1)
 const now=g.t
 const pedals=(wheel,gas,brake,hand=false)=>({turn:wheel,gas,brake,hand,lock:true})
 // A committed driver may miss the recovery window on a hairpin.
 const committed=now<a.pivotUntil&&nerve>.72&&level>=3&&!obstructed
 if((sideways(a)&&!committed)||(a.recovering&&slip>.15&&a.v>4)){
  a.recovering=true;a.maneuver='Recover';a.pivotUntil=0
  return pedals(a.forward>2?-Math.sign(beta)*.85:0,0,.45)
 }
 a.recovering=false
 if(level<3)a.pivotUntil=0
 if(!level||obstructed||a.air||a.deck||a.forward<3){
  a.pivotUntil=0;a.maneuver='Brake'
  return pedals(turn,clamp((speed-a.forward)*.47,0,1),clamp((a.forward-speed)*.24,0,1))
 }
 // A patrol lifts and brakes before turning. From two stars, brake
 // into the turn and use the loaded front tires for a tighter line.
 const straight=Math.max(0,goal.speed-a.p.speed)*clamp(1-bend/.18,0,1)
 const corner=Math.max(6,(a.p.speed+straight)/(1+(level===1?2.65:1.55)*bend))
 const target=Math.min(goal.speed,corner)
 const hard=bend>.88&&a.v>15&&Math.abs(turn)>.74
 if(level>=3&&hard&&now>=(a.nextPivot||0)&&slip<.28){
  const hairpin=clamp((bend-1.35)/1.1,0,1)
  const duration=.19+.17*nerve+hairpin*(.18+.73*nerve)*clamp((a.v-14)/12,0,1)
  a.pivotUntil=now+duration
  a.nextPivot=now+duration+1.15
  a.direction=Math.sign(delta)
 }
 if(now<a.pivotUntil&&bend>.32&&a.direction===Math.sign(delta)){
  a.maneuver='Pivot'
  return pedals(a.direction,level>=4?.68:.12,0,true)
 }
 a.pivotUntil=0
 if(slip>.105&&a.v>9&&a.forward>0){
  // Use throttle to carry an arc only while the exit is still ahead.
  const carry=level>=4&&delta*beta>0&&bend>.24&&slip<.53
  a.maneuver=carry?'Power slide':'Catch'
  return pedals(-Math.sign(beta)*(carry?.14:.86),carry?.92:.08,0)
 }
 a.maneuver=a.line||(level===1?'Follow':'Trail brake')
 const brake=clamp((a.forward-target)*.23,0,1)
 if(level===1&&brake)turn*=1-.45*brake
 return pedals(turn,clamp((target-a.forward)*.47,0,1),brake)
}
