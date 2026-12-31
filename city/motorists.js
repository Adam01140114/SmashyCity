import {project,logical} from './alignment.js'
import {mix} from './region.js'
import {laneOffsets,MEDIAN} from './roads.js'
import {ground} from './terrain.js'
import {SEPARATE,CHORD} from './physics.js'

// TWO LANES EACH WAY ON AN ORDINARY STREET.
//
// The carriageway is 13.2 m and is marked as four lanes (city/roads.js laneMarks), so the middle of a
// lane is 1.65 m or 4.95 m right of the centre line - lane 0 against the middle of the road, lane 1
// against the kerb. On a road with a planted divider the strip takes 1.1 m and the lanes shuffle out to
// 2.48 and 5.23. Both come from the same place the paint comes from, so a car is always in a painted
// lane and not beside one.
//
// KEEP RIGHT, and the kerb lane is where a car belongs. It pulls out into the inner lane for exactly two
// reasons - something is parked or dumped in the kerb lane ahead, or it is about to turn left across the
// road - and goes back afterwards. Racers and the impatient hold the inner lane, which is why you see
// traffic in both of them on an empty road rather than one obedient file.
//
// The hold after a change is what stops a car weaving: having moved, it stays for a beat whatever the
// lane it left is doing. Without it a car beside a line of parked cars changes lane at every gap.
export const lanes=med=>laneOffsets(med)
export function streetLane(g,a,{med=0,blocked=false,left=false}={}){
 const L=lanes(med)
 a.laneIx??=1
 const hold=a.driver==='racer'||a.driver==='aggressive'
 const want=blocked||left||hold?0:1
 if(want!==a.laneIx&&g.t>=(a.laneUntil||0)){
  a.laneIx=want
  a.laneUntil=g.t+(want?2.4:1.2)
  a.indicator=want?1:-1;a.blinkUntil=g.t+.9
 }
 return L[a.laneIx]
}
export {MEDIAN}

const quick=new Set(['sport','bolt','thunder','rocket','cometGT','nova','viper','phantom','aurora'])
// Keep the world's random stream independent of driver decisions.
export function assignDriver(g,a){
 const n=mix(g.seed,a.id,37)%100
 const racing=quick.has(a.model)&&mix(g.seed,a.id,38)%100<(g.night>.45?56:23)
 const careful=a.model==='bus'||a.model==='truck'||n>=79
 a.driver=racing?'racer':careful?'cautious':n<16?'aggressive':n<36?'impatient':'commuter'
 a.headway=racing?.48:careful?.94:n<16?.52:n<36?.59:.71
 a.preferred*=racing?1.48:careful?.87:n<16?1.19:n<36?1.08:1
 if(racing){
  a.react=.064
  a.paint=['#ff3976','#53eed7','#b6ee36','#ff792a'][n%4]
 }
}

// WHAT A HILL DOES TO A DRIVER, which until this update was nothing at all.
//
// The world has real gradients now (GEOGRAPHY.md), and the traffic was driving them as if it were still a
// table. Measured at full throttle under the game's own law - move() for the drivetrain and game.js
// terrain()'s  v -= slope*9*h  for gravity along the slope - NOTHING in the city is slowed by a hill:
//
//   steady speed, m/s, at full throttle      0%    10%    20%    41%
//     Fuelcarrier (accel 6.6, 5.4 t)       21.5   19.8   18.0   13.4
//     Comet       (accel 13,  1.3 t)       34.9   33.6   32.3   29.3
//
// Traffic cruises at 10 to 16, so every vehicle in the game has the whole hill in hand and a tanker climbed
// a 41% street at exactly the speed a sports car did. The gradient cannot stall anything and cannot deadlock
// anything - which is worth knowing, because "a car stuck forever on a slope is worse than a flat world" -
// but it also means a hill was invisible from inside the traffic.
//
// What makes a loaded van climb differently from a sports car is not the ceiling, it is that nobody floors
// it: a driver holds a throttle and a heavy vehicle bleeds speed on the slope. So the gradient goes into
// what the driver ASKS FOR, scaled by the vehicle's own power-to-weight (p.accel, which is metres per second
// squared), and the same on the way down, where a driver eases off rather than riding the brakes.
//
// Three rules, all continuous in the gradient - a step in a speed target is a car that brakes for no reason,
// and the same argument as the one about steps in the height field (AUDIT).
//
//   up     hold 1 - 9*grade/accel, so 20% costs a Fuelcarrier 27% of its cruise and a Comet 14%
//   down   hold 1 - 1.3*grade, the same for everyone: it is the driver, not the car
//   crest  never carry so much speed over a brow that the ground falls away faster than the car can
//          follow it - measured against THE LAUNCH RULE THAT IS ACTUALLY IN THE GAME. It is written out
//          in full under CREST below, because the first version of it was tuned to a rule somebody had
//          since deleted and spent months braking the traffic to a crawl for no reason at all.
//
// FLOOR is the half of this that matters more than the tuning. Nothing here may ever ask for a crawl: a
// target that falls towards zero on a steep street is how you get a queue that never clears, which is the
// one thing this update is not allowed to reintroduce.
//
// BUT A CONSTANT FLOOR IS A CLAMP, AND A CLAMP IS WHERE EVERY VEHICLE BECOMES THE SAME VEHICLE. That is
// the whole point of the three rules above undone: wherever the floor bites, the hill stops reaching the
// driver and the vehicle stops mattering. It bit, and not rarely - on a 17.8% climb on seed 413 the brow
// rule's floor (floor+1.3) was lower than either vehicle's climb target, so a 5.4 t Fuelcarrier and a
// 1.3 t Comet BOTH asked for exactly 6.50 m/s, which is what tools/gradient.mjs caught. Two different
// vehicles agreeing to two decimal places is never a hill; it is a constant.
//
// So the floor is per vehicle, off the same number the climb rule is scaled by - p.accel, force over mass,
// which already carries the weight (a 5.4 t vehicle with a sports car's accel would climb like one). What
// counts as a crawl is not a constant either: 5.2 m/s in a laden tanker is a tanker working, and 5.2 in a
// quick light car is a car that looks broken. The floor therefore RISES with power-to-weight and never
// falls below the old constant, so nothing anywhere is asked for less than it was and the queue argument
// holds unchanged for everything that drives - floorRise and floorAt are the whole of the new tuning.
//
// CREST: THE ONE RULE HERE THAT IS NOT ABOUT COMFORT. The other two shape what a driver asks for; this one
// is insurance against the ground throwing a car into the air, and it is the only one that is allowed to
// ignore what the driver wants. It therefore has to be tuned against the launch rule that is in the game,
// and for months it was not.
//
// WHAT IT USED TO SAY. `crest/D`, with crest 0.85 - "game.js terrain() launches a car when the ground's
// rate of climb drops by more than 1 m/s in a frame, the rate of climb is grade*v, so a grade falling by D
// between one facet and the next throws the car above 1/D". That rule was DELETED. city/physics.js took it
// out and says why in its own comment under LEAVING THE GROUND: it threw cars off flat facet edges 4.3
// times per kilometre and drove them straight through genuine 150 m hill crests, wrong in both directions
// at once. Nothing recalibrated this line when it went, and the comment above it went on quoting the dead
// rule as justification - so the tuning outlived its own reason by months, which is the whole lesson
// (AUDIT: "a check that asserted against a launch model somebody had deleted").
//
// WHAT LAUNCHES A CAR NOW is physics.js crestLift: the ground curving away from under the wheels faster
// than gravity can pull them down, v*v/R against SEPARATE, where the radius is read off a grade filtered
// over CHORD metres of travel. A brow whose grade falls by D between one GRADE.step facet and the next is
// a radius of step/D, so the ground throws a car at sqrt(SEPARATE*step/D) - and SEPARATE is imported from
// physics.js rather than copied, so a retune of the launch rule carries this one with it.
//
// THE TWO MODELS DIFFER BY A FACTOR OF FOUR, and the old one was the cautious one in exactly the wrong
// place. At the sharpest ordinary brow on seed 413 (53,-248, D 0.167) the dead formula says a car flies
// above 5.1 m/s; driven over the real brow through the real crestLift it flies at 29.50. So the rule was
// braking traffic to its floor - 7.62 m/s, a crawl - on every brow in the city, at four times the caution
// the physics asks for, and the geography overhaul made streets hillier and spread it wider: 311 of the
// 3803 street points on seed 413 carry a brow and 80 of them were asking for under 8 m/s. That is what
// made cars crawl on hilly streets.
//
// SO `crest` IS NOW A FRACTION OF THE MEASURED LAUNCH SPEED, not a numerator over D, and 0.7 of it is a
// measurement rather than a choice. The closed form above is NOT the rule - `drop` is sampled on the 4 m
// facet grid and the real crestLift reads the grade across a 2.8 m wheelbase, so the ground can curve
// harder between two samples than the samples admit. Driven through crestLift at 639 brows over five seeds
// (413, 1, 7, 2024, 31337), the measured launch speed divided by sqrt(SEPARATE*step/D) runs from 0.834 to
// 1.97, median 1.30 - the worst case is a 20-26% descent with a shallow D, where the real ground curves
// 1.44 times harder than D says. 0.7 sits 16% in speed under that worst case, which is 2.04x in curvature:
// the ground would have to alias half again as badly as the worst of 639 real brows before a car got off
// the ground at the speed this asks for. Raise it only with that measurement redone (tools/gradient.mjs
// section 3 does it on the sharpest brow, and 3b over every brow the city has).
//
// IT IS STILL INSURANCE AND IT STILL FIRES. Seed 413 has road that throws a car at 12-16 m/s, which is
// ordinary cruising speed: D 0.761 at 341,-520 launches at 13.50, D 0.713 at 5,600 at 12.25 and D 0.533 at
// -8,-437 at 14.25. A sports car that wants 26 is held to 7.6-8.1 there and stays on the ground, which is
// a hard brake and the right one. Dormant on ordinary streets, awake on a real crest - which is what this
// comment claimed all along and did not do.
//
// WHERE IT IS OVERRULED, and this is unchanged: at a 220% precipice (seed 413 has road reading 8.83 of
// drop at 332,379) crestLift throws a car at 7.00 m/s, its own lower cutoff, and the floor below asks for
// 7.62 - so on ground like that nothing short of stopping would keep a car down and the floor deliberately
// wins. Those are the chunks tools/gradient.mjs excludes as a fault in the height field rather than a hill.
//
// AND THE CLOSED FORM IS GONE: THE BROW IS MEASURED THE WAY THE PHYSICS READS IT. Everything above is
// still true about WHY this rule exists; what is new is that it no longer guesses. `drop` used to be the
// fall in grade between one 4 m facet and the next, and sqrt(SEPARATE*step/drop) turned that into a
// launch speed - which is where the fudge factor came from, because crestLift does not read 4 m facets.
// It reads the grade under the AXLES, filtered over CHORD metres of travel, so the ground can curve
// harder between two facet samples than the samples admit. Measured at 890 brows on seed 413, driving
// each through the real crestLift to find the speed it really flies at: the real launch speed divided by
// the old closed form ran from 0.609 to 2.497 - BELOW ONE, which means the old estimate was optimistic at
// the worst brows and no safety factor short of 0.6 covered it, and 0.6 brakes ordinary traffic to a
// crawl (tools/gradient.mjs section 3b fails at 11.3 m/s against its floor of 12).
//
// So `drop` is now 1/R IN THE SAME SUM crestLift DOES, and the sum is worth writing out because it is the
// whole of the fix. crestLift keeps a grade filtered over CHORD metres of travel and reads
// curve = (grade - filtered)/ds, which for ds under CHORD is (grade - filtered)/CHORD. Over a long, gentle
// brow the filtered grade lags by the full CHORD and that comes out as the brow's own curvature. Over a
// SHORT, sharp one it cannot: the lag is limited by how much grade the brow has to give, so the curvature
// the physics sees SATURATES at (fall in grade)/CHORD however sharply the ground actually turns. A local
// reading has no way to know that, and that is why one fudge factor could never fit both ends.
//
// `drop` is therefore the largest fall in grade over ANY window up to CHORD metres long, divided by CHORD.
// Measured over 1,035 brows on seed 413, each driven through the real crestLift to find the speed it
// really flies at, real launch / sqrt(SEPARATE/drop) runs from 1.114 to 2.124, median 1.469 - a spread of
// 1.9x, where a purely local reading over a 2 m chord spread 1.05 to 16.2 and the old facet form spread
// 0.609 to 2.497. The estimate is conservative at EVERY brow in the city and never by more than a factor
// of two, which is what lets one margin be both safe at 53 m/s and dormant at 26.
//
// The chain of samples starts BEHIND the car, by the whole CHORD: a brow at the car's own wheels is the
// one that throws it, and a window that starts at the bumper cannot see the grade it is falling from -
// measured, a forward-only chord's worst case was 0.799, i.e. optimistic again. A shorter lookahead misses
// brows outright, which is worse than mis-estimating one: a 14 m lookahead lost 12 of 890.
//
// WHAT IT COSTS: 29 ground() samples where the old one took 6. gradeSpeed below re-reads the profile at
// most once every 0.28 s or 6 m per car, so that is about 100 ground lookups a second for a car on a
// hill, against the 64,000-92,000 city/alignment.js logical() calls a second the same frame already
// pays for. tools/simcost.mjs and tools/simbudget.mjs are what hold that claim.
export const GRADE={step:4,look:5,floor:5.2,up:1,down:1.3,upMax:.46,downMax:.34,
 // the margin under the estimate above. 1.0 asks for exactly the speed the sum says the ground throws a
 // car at, and because that sum is conservative at every one of the 1,035 brows measured - worst 1.114 -
 // that is already 11% of speed (24% of curvature) under the slowest real launch in the city. It is a
 // MARGIN now and not a correction: raise it only with the 1,035-brow measurement redone, which
 // tools/gradient.mjs sections 3b and 3b-ii do over every brow the city has.
 crest:.87,
 // a fall in grade shallower than this is not a brow: the old 0.04 per 4 m facet, in the new per-metre
 // units. At 0.01 the rule's own estimate is sqrt(18/0.01) = 42 m/s, above anything the traffic asks
 // for on a street, so the rule is dormant below it by arithmetic and not only by the threshold.
 crestFrom:.01,
 floorFrom:6.6,floorAt:17,floorRise:.35}
// The slowest this vehicle may ever be asked for: GRADE.floor at the least powerful thing that drives
// (the Fuelcarrier, accel 6.6) up to floor*(1+floorRise) at a quick car (accel 17 and above). Written
// here, above every call site, on purpose.
export function gradeFloor(a){
 const pw=a?.p?.accel||GRADE.floorFrom
 const t=Math.max(0,Math.min(1,(pw-GRADE.floorFrom)/(GRADE.floorAt-GRADE.floorFrom)))
 return GRADE.floor*(1+GRADE.floorRise*t)
}
// the road's profile ahead of a car: the gradient under it, the mean over the lookahead, and the sharpest
// fall in gradient along it (a brow, as a fall in grade PER METRE - see CREST above).
//
// ONE CHAIN OF SAMPLES, a metre apart, from a metre behind the car to a metre past the end of the
// lookahead, and every number here comes off it. `now` and `ahead` are read over GRADE.step and over the
// whole run exactly as they were, so the crown and the ruts still average out of them; the brow is read
// over GRADE.chord, which is the span the car's own axles and the CHORD filter see it over, because that
// is the curvature crestLift fires on. The chain starts BEHIND the car deliberately: a brow at the car's
// own wheels is the one that throws it, and a measure that starts at the bumper missed it - over the same
// 890 brows a forward-only chord's worst case fell from 1.418 to 0.799, i.e. back to optimistic.
export function roadGrade(seed,a,look=GRADE.look){
 const s=Math.sin(a.a),c=Math.cos(a.a),st=GRADE.step,run=look*st
 const h=[]                                           // a metre apart, from CHORD+1 behind to 1 past the run
 for(let k=-CHORD-1;k<=run+1;k++)h.push(ground(seed,a.x+s*k,a.y+c*k))
 const at=d=>h[d+CHORD+1]
 const g=[]                                           // the grade at each metre, over 2 m
 for(let d=-CHORD;d<=run;d++)g.push((at(d+1)-at(d-1))/2)
 let drop=0
 for(let d=0;d<=run;d++){
  let hi=g[d+CHORD]
  for(let L=1;L<=CHORD;L++){const q=g[d-L+CHORD];if(q>hi)hi=q}
  const c1=(hi-g[d+CHORD])/CHORD
  if(c1>drop)drop=c1
 }
 return {now:(at(st)-at(0))/st,ahead:(at(run)-at(0))/run,drop}
}
// Fold the gradient into what this driver is asking for. Police get the brow rule only: a pursuit is not
// the place for a comfortable speed, but a cruiser launched off a hilltop is not driving either.
export function gradeSpeed(g,a,goal,cop=false){
 if(!goal||a.deck||a.hw||a.inside||(a.z||0)>.4||!g.world)return
 // SIX TERRAIN SAMPLES, not sixty. decide() runs at the driver's reaction interval - about ten times a
 // second each - and six ground() lookups times ten times every car on the road is the one part of this
 // that could show up in a frame time. The gradient under a car doing 11 m/s moves about three metres in
 // a quarter of a second and the profile is metres long, so re-reading it that often buys nothing: the
 // answer is kept until the car has had time to drive somewhere else. (A caller with no clock - a check -
 // gets a fresh read every time, which is what a check wants.)
 const cached=a.gradeRead
 const G=(cached&&g.t!=null&&g.t-cached.t<.28&&(a.x-cached.x)**2+(a.y-cached.y)**2<36)?cached.G:(()=>{
  const G=roadGrade(g.world.seed,a)
  a.gradeRead={t:g.t??0,x:a.x,y:a.y,G}
  return G
 })()
 a.grade=G.now
 const base=cop?goal.speed:(a.preferred||goal.speed)
 const fl=gradeFloor(a)
 if(!cop){
  const up=Math.max(0,G.ahead),down=Math.max(0,-G.ahead)
  if(up>.015)goal.speed=Math.min(goal.speed,Math.max(fl,base*(1-Math.min(GRADE.upMax,9*up*GRADE.up/Math.max(4,a.p.accel)))))
  if(down>.015)goal.speed=Math.min(goal.speed,Math.max(fl,base*(1-Math.min(GRADE.downMax,down*GRADE.down))))
 }
 // the brow: a fraction of the speed the ground itself would throw the car at (see CREST above).
 // v*v/R against SEPARATE, with 1/R the fall in grade per metre - the same sum crestLift does, off a
 // measurement taken the same way, so `crest` is a margin and not a correction. See CREST above.
 if(G.drop>GRADE.crestFrom)goal.speed=Math.min(goal.speed,
  Math.max(cop?9:fl+1.3,GRADE.crest*Math.sqrt(SEPARATE/G.drop)))
}

export function rush(hour=13){
 return Math.max(0,1-Math.min(Math.abs(hour-8),Math.abs(hour-17.5))/2.5)
}

// Two lanes per direction on the wide north/south expressways. Reserve the
// destination before moving, checking both the rear closing rate and the lead.
export function highway(g,a,k){
 const d=k.d,center=a.deck?.x
 const race=a.driver==='racer',fast=race||a.driver==='aggressive'
 let speed=race?37:a.preferred*1.7
 const look=Math.max(13,Math.min(23,a.v*.68))
 if(!(a.deck?.w>=14)||Math.abs(a.x-center)>8)return {x:k.lane,y:a.y+d*look,speed}
 const inner=(k.lane-center)*d<4
 const target=center+d*(inner?5.7:2.1)
 let clear=true,slower=false,open=Infinity,emergency=false
 for(const b of g.cars){
  if(a===b||Math.abs(b.z-a.z)>3)continue
  const gap=(b.y-a.y)*d
  if(gap>67||gap< -61)continue
  const v=b.vy*d
  if(b.who==='police'&&v>12&&gap<0&&gap> -40&&Math.abs(b.x-k.lane)<2.5)emergency=true
  if(gap>0&&gap<Math.max(30,a.v*(fast?1.95:1.5))&&Math.abs(b.x-k.lane)<2.3&&v<speed-2)slower=true
  if(Math.abs(b.x-target)>2.35&&!(Math.abs(b.hw?.lane-target)<1||Math.abs(b.hw?.intent-target)<1))continue
  const margin=(a.p.l+b.p.l)*.5+4
  if(gap>0)open=Math.min(open,gap)
  if(gap>=0?gap<margin+Math.max(4,(a.v-v)*1.4): -gap<margin+Math.max(5,(v-a.v)*1.7))clear=false
 }
 const pass=slower&&(!inner||fast||a.driver==='impatient')
 const returnRight=inner&&!slower&&open>40
 if(clear&&(emergency||pass||returnRight)&&!(g.t<k.cool)&&Math.abs(a.x-k.lane)<.85){
  if(k.intent!==target){k.intent=target;k.start=g.t}
  a.indicator=inner?1:-1;a.blinkUntil=g.t+1.25
  if(g.t-k.start>=(race?.28:.52)){
   k.lane=target;k.cool=g.t+(fast?1.7:3.2);k.intent=null
  }
 }else if(k.intent!=null){k.intent=null;a.blinkUntil=0}
 if(emergency)speed*=.88
 a.state=k.intent!=null?'Signalling':Math.abs(a.x-k.lane)>.85?'Changing lanes':race?'Street racing':'Cruising'
 return {x:k.lane,y:a.y+d*look,speed}
}

// A siren approaching from behind or debris ahead prompts a short, bounded
// move toward the curb. Never override the signal phase or an active bypass.
export function makeRoom(g,a,goal,others){
 if(a.deck||a.hw||a.curve||a.rb||a.pass||a.stopUntil>g.t||a.state==='Waiting'||!a.node)return
 const s=Math.sin(a.a),c=Math.cos(a.a)
 if(Math.min(Math.abs(s),Math.abs(c))>.19)return
 const [u,v]=logical(g.world.seed,a.x,a.y),dx=Math.round(s),dy=Math.round(c)
 const to=(a.node.x-u)*dx+(a.node.y-v)*dy
 if(to<11||to>39)return
 let incident=false,pursuit=false,blocked=false
 for(const b of others){
  if(a===b||Math.abs(a.z-b.z)>2.6)continue
  const dx=b.x-a.x,dy=b.y-a.y
  if(Math.abs(dx)>40||Math.abs(dy)>40)continue
  const gap=dx*s+dy*c,side=dx*c-dy*s
  if(side>.6&&side<4.6&&gap> -7&&gap<16)blocked=true
  if(Math.abs(side)>4.1)continue
  if(gap<0&&gap> -35&&b.who==='police'&&b.vx*s+b.vy*c>a.v+2)pursuit=true
  if(gap>3&&gap<26&&(b.hp<=0||g.t-b.collision<2))incident=true
 }
 if(incident){goal.speed=Math.min(goal.speed,7);a.hazardUntil=g.t+1.15}
 if(pursuit)a.yieldUntil=g.t+1
 if(!(a.yieldUntil>g.t))return
 goal.speed=Math.min(goal.speed,8)
 if(blocked||incident)return
 const [x,y]=project(g.world.seed,a.node.x+dy*4.6-dx*(to-9),a.node.y-dx*4.6-dy*(to-9))
 if(g.world.surface(x,y)==='road'&&g.world.clear(a,{x,y},a.r)){
  goal.x=x;goal.y=y;a.state='Pulling over';a.indicator=1;a.blinkUntil=g.t+.65
 }
}

// Shared by the flat and instanced renderers. 2 denotes both sides.
export function lamps(a,t){
 if(a.who!=='traffic'||(t*1.45+a.id*.37)%1>=.54)return 0
 if(a.stopUntil>t||a.hazardUntil>t||a.hp<=0)return 2
 return a.blinkUntil>t?a.indicator:0
}

export function closePass(g,a,b){
 const d2=(a.x-b.x)**2+(a.y-b.y)**2
 if(d2<3.74**2){
  if(b.nearBy!==a.id||g.t-b.near>.34)b.minGap=Infinity
  b.nearBy=a.id;b.near=g.t;b.minGap=Math.min(b.minGap,d2)
  return
 }
 if(b.nearBy!==a.id||!(g.t-b.near<.34))return
 b.passed=true;g.near++
 const gap=Math.max(0,Math.sqrt(b.minGap)-a.r-b.r)
 const fast=a.v>=30,tight=gap<.8
 if(g.hunt?.phase==='chase'&&fast&&tight&&g.t>=g.hunt.missAt&&g.t>g.slowUntil+2){
  g.slowUntil=g.t+.16;g.hunt.missAt=g.t+9
 }
 const count=a.passUntil>g.t?a.chainPass+1:1
 a.chainPass=count;a.passUntil=g.t+4
 const cash=(fast?2:0)+(tight?1:0)+(count%3===0?Math.min(count,12):0)
 g.coins+=cash
 g.award((75+(fast?50:0)+(tight?50:0))*Math.min(count,5),'Close pass')
 g.emit('flyby',{v:a.v,dx:b.x-a.x,dy:b.y-a.y,gap,close:true})
 a.passCash=cash
}
