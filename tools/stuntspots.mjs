// DOES THE WORLD GIVE A CURIOUS DRIVER JUMPS TO FIND?
//
// tools/ramps.mjs holds the SHAPE of a ramp - four sides, one formula, the same launch from every
// direction. It says nothing about whether there is a ramp anywhere near you, which is the thing
// Robert actually asked for: "Add in a lot more opportunities for stunt jumps."
//
// So this check measures OPPORTUNITY, and it measures it three ways:
//
//   1. HOW MANY. Jumps per square kilometre, swept over three seeds. There is a FLOOR on this, and
//      the floor is the point of the check: placement in city/stunts.js reads the land, and a later
//      change to the land, to the scoring, or to the zone appetite could quietly thin the jumps back
//      out to the ten-lines-of-`if(r()<.115)` world this replaced. On that world this check reads
//      94 per km2 and says so by name.
//   2. HOW FAR APART. From a standing start anywhere in the world, how far to the nearest jump; and
//      from a jump, how far to the next one. The first is the number a driver feels.
//   3. WHETHER THEY WORK. A car driven at a sample of them, at a street speed, through the REAL
//      code - move(), rampRide(), rampOff(), axlePose(), slopePush() and crestLift() out of
//      city/physics.js, stepped exactly as game.js steps them - has to LEAVE THE GROUND and COME
//      DOWN SOMEWHERE SURVIVABLE. Not an idea of the physics: the physics.
//
// The third is the one that cost the thought. A ramp that throws you into a hillside, into a wall,
// into water or off a cliff is not a stunt jump, it is a crash with a ramp in front of it, and a
// density check on its own would happily pass a world full of those. So every sampled ramp is driven
// from ALL FOUR of its sides and scored on each - deliberately NOT on the direction stunts.js picked,
// because a check handed the placer's own opinion is a check watching itself.
import assert from 'node:assert/strict'
import {car,move,clamp,rampRide,rampOff,axlePose,slopePush,crestLift} from '../city/physics.js'
globalThis.window={THREE:{}}
const {generate}=await import('../city/world.js')
const {ground}=await import('../city/terrain.js')
const {hydro}=await import('../city/hydrology.js')

const SEEDS=[413,7,4242]
// THE SWEEP, in chunks. Widened on 2026-12-29: jumps went from 264-352 per km2 to 53-59 when Robert
// asked for them to be rare, and the old window held only three stunt-chosen jumps - a sample where
// one refusal is 33% and this check swings red and green on noise. Rarity is the point now, so the
// window has to grow to keep measuring the same number of jumps.
const I0=-16,I1=16,J0=-10,J1=40
const B=48, AREA=(I1-I0+1)*(J1-J0+1)*B*B/1e6      // km2 of one seed's sweep
const H=1/120                                     // the step game.js runs the cars at
const SPEED=22                                    // a street speed: fast enough to use a lip, not a rocket
// A BIG DROP IS A GOOD JUMP, not a bad one, and the first version of this check had that backwards.
// A car in this game takes a hard landing by scrubbing speed and compressing its springs (physics.js
// move(), the `settle` window) - it is not hurt by the fall - and game.js pays Big air for exactly
// this. So the bar is set where a landing stops being a landing: past about this, the car is coming
// down off a cliff face rather than onto ground it can drive away from.
const CLIFF=16
const AWAY=4                                      // and it has to be able to drive away at this
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}

// ---------------------------------------------------------------- 1. how many, and where
const blocks=new Map(), ramps=new Map()
for(const seed of SEEDS){
 const list=[]
 for(let i=I0;i<=I1;i++)for(let j=J0;j<=J1;j++){
  const b=generate(seed,i,j)
  blocks.set(seed+':'+i+','+j,b)
  for(const o of b.items)if(o.type==='ramp'&&!o.gone)list.push(o)
 }
 ramps.set(seed,list)
}
const density=SEEDS.map(s=>ramps.get(s).length/AREA)
const total=SEEDS.reduce((n,s)=>n+ramps.get(s).length,0)
console.log('stuntspots: '+total+' ramps over '+(AREA*SEEDS.length).toFixed(2)+' km2 of three seeds · '
 +SEEDS.map((s,k)=>s+': '+ramps.get(s).length+' ('+density[k].toFixed(0)+'/km2)').join(' · '))

// A BAND, AND ROBERT HAS ASKED FOR BOTH EDGES OF IT.
//
// First: "Add in a lot more opportunities for stunt jumps" - and this was a FLOOR of 200 per km2,
// against a world that measured 264-352 and a sparse one before it at 94-98.
//
// Then, 2026-12-29: "im noticing there are areas that are packed with ramps, we cant have that ramps
// should be rare and spaced apart." The same world he asked to be filled had become one he could not
// drive through. So the floor comes down and a CEILING goes up beside it, and both numbers stay, so
// that neither instruction can be lost by somebody tuning in one direction and not reading the other.
//
// The world measures 53-59 per km2 now (413, 4242, 7) under the two rules that did it: the 3 x 3
// rarity draw in city/stunts.js and the shared spacing gate in city/world.js. That is a jump about
// every 130 m of open country, which is rare enough to be a thing you notice and often enough to be
// a thing you can look for. tools/ramps.mjs holds the spacing itself.
const FLOOR=25, CEILING=110
for(const [k,seed] of SEEDS.entries()){
 if(density[k]<FLOOR)
  fail('seed '+seed+' has '+density[k].toFixed(0)+' jumps per km2, under the floor of '+FLOOR+'. Rare '
   +'is what Robert asked for; absent is not, and a stunt car needs something to jump off. '
   +ramps.get(seed).length+' ramps in '+AREA.toFixed(2)+' km2.')
 if(density[k]>CEILING)
  fail('seed '+seed+' has '+density[k].toFixed(0)+' jumps per km2, over the ceiling of '+CEILING+'. '
   +'Robert: "im noticing there are areas that are packed with ramps, we cant have that ramps should '
   +'be rare and spaced apart." At this density a drive through open country is a slalom of them.')
}

// ---------------------------------------------------------------- 2. how far apart
// Nearest neighbour from each jump, and - the number a driver actually feels - how far it is to the
// nearest jump from an ordinary place in the world, sampled on a lattice over dry land.
const near=(list,x,y,skip)=>{
 let d=Infinity
 for(const o of list){if(o===skip)continue;d=Math.min(d,Math.hypot(o.x-x,o.y-y))}
 return d
}
const gaps=[],reach=[]
for(const seed of SEEDS){
 const list=ramps.get(seed)
 for(const o of list)gaps.push(near(list,o.x,o.y,o))
 for(let i=I0+1;i<I1;i+=2)for(let j=J0+1;j<J1;j+=2){
  const x=i*B+24,y=j*B+24,g=ground(seed,x,y)
  if(g<=hydro(seed,x,y).z+.35)continue              // the sea is nobody's approach road
  reach.push(near(list,x,y,null))
 }
}
const mid=a=>{const s=[...a].sort((p,q)=>p-q);return s[Math.floor(s.length/2)]}
const p90=a=>{const s=[...a].sort((p,q)=>p-q);return s[Math.floor(s.length*.9)]}
console.log('stuntspots: between one jump and the next '+mid(gaps).toFixed(0)+' m (median), '
 +p90(gaps).toFixed(0)+' m at p90 · from an ordinary place on dry land to the nearest jump '
 +mid(reach).toFixed(0)+' m (median), '+p90(reach).toFixed(0)+' m at p90, over '+reach.length+' places')

// A CEILING on the second one, for the same reason the floor exists. A world can hold the density up
// and still hide every jump in three valleys - that is what this catches, and it still does.
//
// Raised from 90 m to 190 m on 2026-12-29, with the density band above and for the same reason: "ramps
// should be rare and spaced apart". Rare and evenly spread means the walk to the nearest one gets
// LONGER, and 90 m was a number written when the world held six times as many. It measures 100 m
// now. What the ceiling is still for is bunching: if every jump ends up in three valleys this goes
// past 190 m long before the density band notices anything is wrong.
const SPREAD=190
if(mid(reach)>SPREAD)fail('from an ordinary place on dry land the nearest jump is '+mid(reach).toFixed(0)
 +' m away at the median, past the '+SPREAD+' m this check allows: the jumps are bunched, so most of '
 +'the world still has none.')

// ---------------------------------------------------------------- 3. do they work
// Everything standing within reach of a flight, gathered from the chunks around it rather than from
// the ramp's own, because a 40 m flight crosses a chunk edge most of the time.
function roundabout(seed,x,y){
 const out=[]
 const i=Math.floor(x/B),j=Math.floor(y/B)
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
  const b=blocks.get(seed+':'+(i+di)+','+(j+dj))||generate(seed,i+di,j+dj)
  for(const o of b.items)if(o.block&&(o.mat==='stone'||o.mat==='metal')&&!o.gone)out.push(o)
 }
 return out
}
// ONE STEP OF THE REAL GAME LOOP, for one car, over the real height field. This is game.js's own
// order - a.G, move(), then the ramp, then the terrain - and the terrain part is the same arithmetic
// game.js terrain() does: airborne, the change in ground height is taken out of `z` so the car keeps
// its height over the WORLD while the land falls away under it; on the ground, gravity pulls it along
// the slope and crestLift decides whether the ground has curved out from under it.
function step(seed,a,cmd,o){
 a.G=ground(seed,a.x,a.y)
 const gh=a.gh??a.G
 const land=move(a,cmd,'road',H)
 if(o)rampRide(a,o)
 if(o&&rampOff(a)){a.vz=clamp(a.vz,3,10.2);a.ramped=null;a.nextJump=a.age+.4}
 const G=ground(seed,a.x,a.y);a.gh=G
 const dG=G-gh
 if(a.z>.02||a.vz>.01){a.z=Math.max(0,a.z-dG)}
 else{
  const pose=axlePose(a,(x,y)=>ground(seed,x,y),G)
  const lift=crestLift(a,pose.grade,a.v,H)
  if(lift!==null){a.vz=lift;a.z=.03;a.air=0}
  else slopePush(a,pose.grade,pose.cross,H)
 }
 return land
}
// Drive one ramp from one side and say what happened.
//
// A JUMP IS A GROUND-TO-AIR-TO-GROUND ARC, and the first version of this looked for one moment
// instead - the first frame the car was both off the ground AND still rising. On a hillside that
// frame never arrives: `a.z` is height over the LOCAL ground, and while the car is in the air the
// land falling away under it pushes `a.z` up (game.js terrain() takes the change out of it), so a car
// thrown off a mountainside is already falling by the time it is a metre up. Six jumps that reached
// 4 to 22 m of air were reported as "never left a lip", and the loop then ran its full 600 steps and
// let the car accelerate to 43 m/s down the hill. So: watch for the TRANSITION, and take the first
// flight that gets properly airborne, whatever threw it - the lip usually, the brow sometimes.
function run(seed,o,ang){
 const sx=Math.sin(ang),sy=Math.cos(ang)
 const a=car(1,'player','sedan',o.x-sx*20,o.y-sy*20,ang,SPEED)
 a.vx=sx*SPEED;a.vy=sy*SPEED
 const solid=roundabout(seed,o.x,o.y)
 let lip=null,peak=0,hit=null,air=false
 for(let k=0;k<600;k++){
  const land=step(seed,a,{turn:0,gas:1,brake:0},o)
  const up=a.z>.12
  if(up&&!air){air=true;peak=0;hit=null;lip=[a.x,a.y,ground(seed,a.x,a.y)+a.z,a.age]}
  if(air){
   peak=Math.max(peak,a.z)
   // did it fly into something solid? the same question inWay() asks: the box is in the way if the
   // car is inside its footprint and under its top
   if(!hit)for(const q of solid){
    const base=q.g!=null?q.g+(q.z||0):ground(seed,q.x,q.y)+(q.z||0)
    if(Math.abs(a.x-q.x)<q.w/2+a.r&&Math.abs(a.y-q.y)<q.l/2+a.r&&ground(seed,a.x,a.y)+a.z<base+q.h)
     hit=q.type
   }
   if(Math.hypot(a.x-lip[0],a.y-lip[1])>240)return {lip,peak,air:a.age-lip[3],hit,gone:true}
  }
  if(!up&&air){
   air=false
   if(peak<.8)continue                 // a kerb, a rut, a hop over a facet: not a jump, keep driving
   const g=ground(seed,a.x,a.y)
   const out={lip,peak,air:land||a.age-lip[3],hit,
    dist:Math.hypot(a.x-lip[0],a.y-lip[1]),drop:lip[2]-g,
    wet:g<=hydro(seed,a.x,a.y).z+.35}
   // AND THEN DRIVE AWAY FROM IT, which is the only honest test of "survivable" in this game.
   // Terrain here has NO collision - `ground()` is a surface and the car always lands on it, however
   // steep - so a gradient at the landing is not a crash, and measuring one as if it were marked down
   // 50 of 384 good jumps. What a steep landing can really do is STOP the car: leave it on a slope it
   // cannot climb out of, or on its roof. So keep driving for one more second, on the throttle, and
   // ask whether the car is still going.
   //
   // ONE second, and nothing it meets in that second counts against the jump. At two, the car covers
   // forty more metres and starts finding water and shopfronts that have nothing to do with the ramp
   // it took: that is the driver's business, not the world's, and it cost eight good jumps.
   for(let m=0;m<120;m++)step(seed,a,{turn:0,gas:1,brake:0},null)
   out.away=a.v;out.flip=a.flip>0
   return out
  }
 }
 return air?{lip,peak,hit,stuck:true}:{none:true}
}
// A SAMPLE, spread evenly through the sweep rather than taken off the front of it: the first chunks
// of a sweep are one district, and a sample of one district is a sample of nothing (AUDIT.md, "a
// sampling check is only as true as its sample").
//
// THREE NUMBERS, because they answer three different questions and only one of them is about design:
//   the LINE IT WAS BUILT FOR  city/stunts.js writes the way it meant a jump to be taken onto the
//                              item (jx, jy): down the fall line, with the landing it checked. This
//                              is the jump the world is claiming to offer, and it is the one that
//                              has to work. It is NOT a circular test - stunts.js never sees the
//                              physics, never sees a neighbouring chunk's items and never simulates
//                              anything, and all three of those are in here.
//   ANY SIDE AT ALL            a ramp is four-sided, so the opportunity exists if any approach works.
//   ALL FOUR SIDES             reported, and held to a low floor only. Driving at a ramp from the
//                              side it was not built for and flying into a shop is the driver picking
//                              the line, not the world being wrong, and a check that demanded all
//                              four would force every jump out into open country.
const PER=32
let launchable=0,sampled=0,flights=0,good=0,aimed=0,aimedOk=0
const trouble=new Map(), note=t=>trouble.set(t,(trouble.get(t)||0)+1)
const beef=new Map(), gripe=t=>beef.set(t,(beef.get(t)||0)+1)
const airs=[],lens=[]
// Why a flight was refused, or null if it was a good one.
function judge(r){
 if(r.none)return 'never left a lip'
 if(r.peak<.8)return 'barely left the ground'
 if(r.stuck||r.gone)return 'never came down'
 if(r.wet)return 'landed in water'
 if(r.hit)return 'flew into a '+r.hit
 if(r.drop>CLIFF)return 'landed '+r.drop.toFixed(0)+' m below the lip'
 if(r.flip)return 'landed on its roof'
 if(r.away<AWAY)return 'could not drive away ('+r.away.toFixed(1)+' m/s)'
 return null
}
for(const seed of SEEDS){
 const list=ramps.get(seed)
 const stride=Math.max(1,Math.floor(list.length/PER))
 for(let n=0;n<list.length&&sampled<(SEEDS.indexOf(seed)+1)*PER;n+=stride){
  const o=list[n]
  sampled++
  let any=false
  for(const ang of [0,Math.PI,Math.PI/2,-Math.PI/2]){
   const r=run(seed,o,ang)
   if(!r.none)flights++
   const why=judge(r)
   if(why){note(why);continue}
   good++;any=true;airs.push(r.air);lens.push(r.dist)
  }
  if(any)launchable++
  // ...and the line it was built for, where there is one
  if(o.jx!=null){
   aimed++
   const why=judge(run(seed,o,Math.atan2(o.jx,o.jy)))
   if(why)gripe(why);else aimedOk++
  }
 }
}
const list=m=>[...m].sort((p,q)=>q[1]-p[1]).map(([t,n])=>n+' '+t).join(', ')
console.log('stuntspots: '+sampled+' jumps driven at '+SPEED+' m/s · on the line it was built for '
 +aimedOk+' of '+aimed+' work ('+(aimedOk/aimed*100).toFixed(0)+'%)'
 +(beef.size?' · refused there: '+list(beef):'')) 
console.log('stuntspots: '+launchable+' of '+sampled+' work from at least one side · '+good+' of '
 +flights+' approaches from all four sides good ('+(good/flights*100).toFixed(0)+'%) · median '
 +mid(airs).toFixed(2)+' s of air, '+mid(lens).toFixed(0)+' m long'
 +(trouble.size?' · refused: '+list(trouble):''))

// 82% today, and the bar is 75 rather than 100 for a reason worth writing down: every one of the
// remaining failures is something standing in a NEIGHBOURING chunk - a lamp post, a guard rail, a
// parked car, a boulder - and city/stunts.js cannot see those. A flight is 56 m and a chunk is 48 m,
// so looking would mean generating all nine chunks around every chunk in the world, which is a nine
// times dearer world for the last sixth of a measurement. What it CAN read is the land, and it reads
// all of it: the fall, the rise, the cliff, the sudden edge, the bank under the landing and the water.
if(aimedOk/aimed<.75)fail('only '+aimedOk+' of '+aimed+' jumps work on THE LINE THEY WERE BUILT FOR '
 +'('+(aimedOk/aimed*100).toFixed(0)+'%). city/stunts.js chose that direction because it read the fall '
 +'and the landing there, so when it does not work the reading is wrong. Refused: '+list(beef))
if(launchable/sampled<.9)fail('only '+launchable+' of '+sampled+' sampled jumps can be taken cleanly '
 +'from any side at all. A ramp that cannot be launched off, or that throws the car into something, '
 +'is not an opportunity.')
if(good/flights<.55)fail('only '+good+' of '+flights+' approaches ('+(good/flights*100).toFixed(0)
 +'%) end in a jump the driver survives, taking every ramp from every side. Refused: '+list(trouble))
if(mid(airs)<.55)fail('the median jump is '+mid(airs).toFixed(2)+' s of air: that is a bump, not a stunt')

// ---------------------------------------------------------------- 4. and they are not invisible
// A jump you can SEE before you reach it is worth ten you find by accident, so something stands
// beside one: tyre walls off the carriageway, cones on it, a flagpole on the best of them.
let marked=0,flags=0,placed=0
for(const seed of SEEDS)for(const o of ramps.get(seed)){
 if(!o.stunt)continue                              // the hand-placed ones are their landmark's furniture
 placed++
 const b=blocks.get(seed+':'+o.owner)
 if(!b)continue
 const beside=b.items.filter(q=>q!==o&&['tires','cone','flag'].includes(q.type)
  &&Math.hypot(q.x-o.x,q.y-o.y)<11)
 if(beside.length)marked++
 if(beside.some(q=>q.type==='flag'))flags++
}
console.log('stuntspots: '+placed+' of the '+total+' jumps were placed by the land · '+marked
 +' of those have something standing beside them ('+(marked/placed*100).toFixed(0)+'%), '+flags
 +' of them a flagpole')
// AND NOTHING STUNTS.JS ADDS MAY BLOCK A ROUTE. Six other checks in this repository forbid a blocking
// prop near a line something runs along, each about a different one - a street's centre line, the
// coast town's roads, the Divide spine, the valley bend, the fern trail, a freight route - and this
// file cannot see most of those. The jumps are safe by construction (a ramp has no material, so it
// never blocked anything) and the markers are made safe on purpose, so assert it here where it is one
// line, rather than finding out from the far end six checks at a time. Every one of those six went red
// at once when the markers were blocking.
// A JUMP NEVER EATS ANYTHING. `world.js clearRamps()` deletes any solid prop that FITS inside a ramp
// - the rule that keeps a ramp from being a climb with a pine halfway up it - and a jump placed on
// top of a landmark therefore removes it and LEAVES NO TRACE. The ramp measures perfectly from all
// four sides; the chunk just quietly no longer contains what its builder put there. That is how an
// army base lost a watchtower and a verge lost its lay-by telescope: `tools/searchlight.mjs` and
// `tools/verge.mjs` went red naming a chunk, and they are the only two checks in the repository that
// happened to be counting that kind of furniture. Everything else a ramp can swallow goes in silence.
//
// So clearRamps records what it took in `b.ate`, and this is where it is read. Nothing with
// `stunt:true` may ever appear in it - city/stunts.js refuses a site with anything solid in its
// footprint, and the ten hand-placed ramps keep clearRamps as their own safety net.
let eaten=null,eatenBy=0
for(const [key,b] of blocks)for(const q of b.ate||[]){
 if(!q.stunt)continue
 eatenBy++
 if(!eaten)eaten=q.type+' at '+q.x.toFixed(1)+', '+q.y.toFixed(1)+' in chunk '+key+' (ramp '+q.ramp+')'
}
if(eaten)fail(eatenBy+' thing(s) the world put there were DELETED by a jump, the first a '+eaten
 +'. world.js clearRamps() removes anything solid that fits inside a ramp, so a jump placed over a '
 +'watchtower, a telescope, a windmill or a well takes it away and leaves nothing to find: the ramp '
 +'still measures right from all four sides. city/stunts.js must refuse a site with anything solid '
 +'standing in its footprint - the world is entitled to keep what it put there, and the jump is the '
 +'optional one.')

let solidMark=null
for(const [key,b] of blocks)for(const o of b.items)
 if(o.mark&&o.block&&!solidMark)solidMark=o.type+' at '+o.x.toFixed(1)+', '+o.y.toFixed(1)+' ('+key+')'
if(solidMark)fail('a jump marker is a BLOCKING prop: '+solidMark+'. Traffic, the police and every '
 +'route in the game go round anything blocking made of stone or metal (world.clear), and six checks '
 +'refuse one standing near a road, a trail, a spine, a bend or an alley. A marker is there to be '
 +'SEEN - city/stunts.js clears `block` on all of them, and that has to stay true.')
let rampsBlock=0
for(const seed of SEEDS)for(const o of ramps.get(seed))if(o.block)rampsBlock++
if(rampsBlock)fail(rampsBlock+' ramps are blocking props. A ramp is a thing you drive AT, from any of '
 +'its four sides; made blocking it is a wall, and '+total+' of them would close the world up.')

if(marked/placed<.8)fail('only '+marked+' of '+placed+' land-placed jumps ('
 +(marked/placed*100).toFixed(0)+'%) have anything beside them: nothing marks them, so a driver only '
 +'finds one by driving over it. A jump you can SEE before you reach it is worth ten you do not.')
