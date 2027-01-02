import * as heights from './hills.js'
import {BACK} from './start.js'
import {policeDrive,pressureLine,chaseSpeed} from './pursuit.js'
import {TUNE} from './tune.js'
import {through,median} from './network.js'
import {trace,project,logical} from './alignment.js'
import * as northCoast from './scenic.js'
import {assignDriver,highway,makeRoom,rush,streetLane,lanes,gradeSpeed,MEDIAN} from './motorists.js'
import {exitBlocked} from './civic.js'
import {bend} from './earth.js'
import {divert} from './happenings.js'
import {flow,streetGoal,ambulance} from './rhythm.js'
import {crossing} from './roadtrip.js'
import {car,clamp,distance,rng,units,roadLimit,autos} from './physics.js'
// HOW FAR OUT TRAFFIC LIVES. Robert: "i never wanna see cars spawning out of thin air right in front
// of me, that takes away from the realism". He was watching exactly that: cars were born 117 m away
// and the world only washes out at 165 (third.js FOG_FAR), so every one of them arrived in plain
// sight. Worse, they were RECYCLED at 198 m - further out than they were born - so the same car
// could pop in ahead of you and vanish behind you while you could still see both.
//
// So traffic is now born past the far edge of the fog, where there is nothing to see it appear out
// of, and kept until it is comfortably past where it could ever be born. KEEP sets how much world is
// being simulated at once, so the cap moves with it: the ring got 26% deeper, and 52 cars spread
// over it would have been a thinner city than before, which was not the ask.
// tools/popin.mjs holds these three and third.js's fog to each other.
export const SPAWN_NEAR=174,SPAWN_FAR=210,KEEP=222,TRAFFIC_CAP=64,STRAND=26
import {skyX} from './region.js'
import {exits} from './routes.js'
import {sweep,sees,intercept} from './escape.js'
import {nearest,B} from './world.js'
import {deckAt,roundabout,signal,light} from './roads.js'
import {ground as groundAt,TERRAIN} from './terrain.js'
import {inner,bwRoad,X0,X1,Y0,Y1} from './breakwater.js'
import {placeOf} from './places.js'
const trafficModels=['mini','pickup','sedan','van','sport','moto','taxi','bus','summit','bolt','tidal','rocket','estate','finch','dune','sable','tanker','viscount','sprint']
const specials=['hopper','thunder','viper','phantom','aurora','lynx','marlin','wrecker','cometGT','nova','arrow']
// TRAFFIC THAT BELONGS WHERE IT IS.
//
// Robert asked for a world "filled with life and different biomes and cars". The cars were already
// varied - nineteen street models and eleven rarer ones - but the draw was uniform and knew nothing
// about where it was happening, so the SAME mix drove through a freight yard, a beachfront, a ski
// village and the middle of downtown. Thirty models shuffled the same way everywhere reads as one
// kind of traffic, however many models are in the bag.
//
// So each kind of place leans on the cars that belong to it. The lean is partial on purpose - about
// two thirds local, a third anything - because a town where EVERY car is a pickup is as wrong as one
// where none is, and you still want the occasional Fuelcarrier downtown and the odd Cab in a village.
//
// THE LEAN GOES BY WHERE THE PLAYER IS, not where the car appears, and that was not the first guess.
// Biasing by the spawn point is the obvious thing and it barely worked: measured in the running game,
// downtown came out 18% town cars against the 64% the draw produces on its own. Traffic appears 96 to
// 183 m away, which is often outside a district the size of a few chunks, so most of the cars you
// meet were drawn against somewhere else and then drove in. Traffic exists to populate the player's
// surroundings, so the player's surroundings are what it should be drawn against.
const LOCAL={
 yard:['van','tanker','pickup','truck','viscount','wrecker','bus'],        // freight, airport, army
 city:['taxi','bus','sedan','sport','mini','estate','bolt'],               // downtown and midtown
 coast:['tidal','sport','moto','dune','sable','estate'],                   // beachfront and the strip
 old:['mini','sedan','van','moto','bolt','finch'],                         // narrow older streets
 farm:['pickup','truck','estate','tanker','van','badlands'],               // fields, orchards, polder
 snow:['summit','pickup','van','estate','truck'],                          // anything with grip
 desert:['dune','badlands','pickup','summit','truck'],                     // sand country
}
// u is the draw, zone is where the lean comes from. Without a zone this is exactly what it was.
export {placeOf}
export const streetModel=(u,zone)=>{
 const key=placeOf(zone), local=key&&LOCAL[key]
 // two draws out of three come from the local set, and they come from the SAME u, so a caller that
 // passes the same number twice still gets the same car
 if(local&&u<.64)return local[Math.floor(u/.64*local.length)%local.length]
 return u<.92?trafficModels[Math.floor(u/.92*trafficModels.length)]:specials[Math.min(specials.length-1,Math.floor((u-.92)/.08*specials.length))]
}
const node=(x,y)=>({x:nearest(x),y:nearest(y)})
function junctionGoal(seed,n,dx=0,dy=0){
 const [x,y]=project(seed,n.x+B*dx,n.y+B*dy)
 return {x,y}
}
const dirs=[[0,1],[1,0],[0,-1],[-1,0]],roles=['Lead','Wing','Shadow','Flank','Reserve']
const colors=['#f96451','#ffd440','#efefe4','#5d9ee5','#48b5a3','#b897e9','#426485','#e684b6']

// WHAT A VEHICLE IS PAINTED, which until now was the same eight pastels for everything on the road.
//
// It is the third time this session the same shape has turned up: plenty of variety in the bag, and
// the bag shaken the same way for every case. A Fuelcarrier in lilac, a Metro bus in pink and a
// flatbed in mint are each individually fine and together they say that nothing on the road has a
// job. Working vehicles are painted by the firm that owns them - white, grey, a company blue or
// green, the odd maroon - and fast cars are painted to be looked at.
//
// Keyed on the vehicle's KIND from the table in physics.js, not on a list of model names, so a
// vehicle added later is covered by what it is.
const WORK=['#eceae2','#d8d4c8','#9aa6b4','#3f6f9c','#4a7a52','#8c4b42','#c8752e','#5a5f6a']
const FAST=['#e03b2e','#f2c200','#1d1f24','#f4f1ea','#2f6fe0','#d8d4c8','#7a2f8c']
// Keyed on KIND first, because that is what a vehicle is. A few models need naming anyway: the Atlas
// is a tow truck whose kind is "pickup", so it was being painted like somebody's runabout - found by
// counting the working vehicles in a freight yard and seeing a coral-pink wrecker among them.
const PAINT={tanker:WORK,truck:WORK,viscount:WORK,van:WORK,
 sport:FAST,muscle:FAST,sprint:FAST}
const BY_MODEL={wrecker:WORK,badlands:WORK,bolt:FAST,nova:FAST,rocket:FAST,cometGT:FAST}
export const paintFor=(model,kind,u)=>{
 const set=BY_MODEL[model]||PAINT[kind]
 if(set)return set[Math.floor(u*set.length)%set.length]
 return colors[Math.floor(u*colors.length)%colors.length]
}
const localRoad=(g,p)=>{
 const b=g.world.at(p.x,p.y)
 return !p.deck&&!p.inside&&(b?.aligned||b?.site||b?.neighborhood||b?.coast)
}
// Where a reinforcement is aimed, relative to where you are pointing: your front QUARTERS, off one
// shoulder or the other, never the cone dead ahead and never the mirror. The numbers are measured,
// not chosen - see the long note at the spawn site. Exported so tools/copcone.mjs can hold the rule.
export const COP_CONE_MIN=.62, COP_CONE_MAX=1.48
// AND IT TIGHTENS AS YOU GO FASTER. Robert: "right now all the cops seem to be chasing behind me,
// and i rarely ever get a cop coming right at me from the front."
//
// The cone was already aimed ahead - that is not where this went wrong. What decides whether you
// MEET a car is not its bearing but its LEAD: how far up your own road it lands, which is
// cos(bearing) x radius. At the wide end of the cone, 1.48 rad, that is a twelfth of the radius -
// 11 m at 96. A car 11 m up the road when you are doing 40 m/s is a car you have passed before it
// has finished turning, and from then on it is behind you for the rest of its life. Every
// reinforcement was a tail because every reinforcement was placed abeam.
//
// So at a standstill the cone is what it was, and by 34 m/s it has closed to .62-.80 - the two
// bearings the live measurement found completely clear of the screen (see tools/copcone.mjs). With
// the longer radius below that is 108-126 m of lead: about three seconds, which is the time it
// takes one to get into your road and turn to face you.
export const COP_CONE_FAST=.80
// How often a reinforcement is put dead ahead instead, how wide "dead ahead" is, and the radius it
// has to be at to be out of sight when it arrives - past FOG_FAR, where the world is pure fog.
// 174 is third.js's FOG_FAR (165) plus a margin. NOT imported: city/third.js is the renderer and
// pulling it in here would drag real THREE into every check that reads a traffic number.
// tools/copcone.mjs holds the two in step instead, which is the job a check is for.
export const COP_AHEAD=.45, COP_AHEAD_CONE=.16, COP_AHEAD_NEAR=174
export const copBearing=(r,v=0)=>{
 const tight=Math.max(0,Math.min(1,(v-12)/22))
 const max=COP_CONE_MAX+(COP_CONE_FAST-COP_CONE_MAX)*tight
 return (COP_CONE_MIN+r()*(max-COP_CONE_MIN))*(r()<.5?-1:1)
}

// HOW MANY, HOW SOON, AND HOW MUCH THEY ARE WORTH. Robert: "we need to make the cops spawning
// harder, right now 1-4 stars is really easy."
//
// The pace they drive at is the bigger half of that and it is in pursuit.js. This is the other
// half: at one star TWO cars could ever be on you, and the next one took 3.1 seconds to be called
// even when the road was clear. Two cars that cannot catch you is not a police force, it is a
// cutscene. Every level now carries one more car than it did and calls the next one sooner, and
// the budget moves with the caps so the extra car can actually be a car rather than the level
// hitting a spending limit nobody can see. The last two stars move least - they were never the
// complaint, and they are bounded by TRAFFIC_CAP and by the frame rate.
//
// was: budget [0,2,5,9,15,21,29]  caps [0,2,3,5,7,9,11]  spawn [0,3.1,2.6,2,1.65,1.36,1.22]
// ...and how MANY of them, which is the other half of "1-3 are too easy": one star used to buy three
// points of police and a cap of three cars, so a single cruiser you had already outrun was the whole
// of the law. The low stars get numbers now as well as speed; the top is where it was.
export const OPEN_ROAD=.075   // how much over its own road limit a cruiser will spend to close on an open road
// TEN STARS. Robert: "make the maximum 10 stars and think of ways to make the gameplay even more
// intense and crazy as you go past 5 stars and into 10 stars."
//
// Six was the old ceiling and the content stopped there too - mines at four, tanks at five, a UFO at
// six, and nothing after. Stretching the same six over ten would be ten stars of the same chase with
// a longer bar, so the thresholds climb the way they always did while the TOP HALF gets its own
// escalation (city/chaos.js): tanks in numbers, the mines laid faster, roadblocks you cannot drive
// round, and the aliens held back to nine so there is somewhere left to go.
//
// The thresholds past six grow faster than the ones below it. Six used to be the end of the game and
// most players never saw it; ten has to be a thing you hear about rather than a thing you reach by
// driving badly for a minute.
export const STARS=10
export const costs=[1,2,2,3,5,3],
 budget=[0,6,10,15,19,25,31,38,46,55,66],
 caps=[0,5,6,8,9,11,12,14,15,17,18],
 levels=[0,0,33,88,170,300,476,720,1050,1500,2100]
export const pace={Classic:1,Relaxed:.64,Hardcore:1.55,Mayhem:3.7,Cruise:0}
export function valid(w,cars,c){
 return w.at(c.x,c.y)&&['road','bridge'].includes(w.surface(c.x,c.y))&&!cars.some(a=>distance(a,c)<9)&&
 !w.near(c.x,c.y,4).some(o=>o.block&&Math.abs(o.x-c.x)<o.w/2+(o.type==='curbCar'?1.4:2.8)&&Math.abs(o.y-c.y)<o.l/2+(o.type==='curbCar'?1.4:2.8))
}
const tip=(a,n,dir=0)=>({x:a.x+Math.sin(a.a+dir)*n,y:a.y+Math.cos(a.a+dir)*n})
// A CURVED ROAD's points (routes.js: an avenue's, the coast road's) moved into the lane on the right, 2.7 m
// off the middle (both ways used to share the middle and meet head on); from: where it starts (the junction).
//
// 2.7 HERE IS NOT THE STALE CONSTANT the one in bypass() was, and it was handed on as if it were. The bug
// there was a mismatch: on a grid road cars drive at the lane offsets the paint uses (roads.js laneOffsets -
// 1.65 and 4.95 on a 13.2 m carriageway) and a window written round 2.7 m excluded them. A curved road is a
// different road. An avenue is 11 m wide (roads.js overlays, w:11) and a scenic line 9.4 to 13.2; none of
// them is marked in four lanes, nothing on them drives at 1.65 or 4.95, and civil() steers them to the same
// 2.7 m this builds the path at. Path and driver agree, so no car is outside any window. Measured, not
// assumed: the widths are in roads.js overlays, scenic.js surface() and earth.js valleySurface(), all of
// them TERRAIN.roadEdge either side of their centre line.
//
// SO THE +-2.7 HAS TO BE A FRACTION OF THE ROAD AND NOT A NUMBER. Those two roads are two-lane, not
// four, and 2.7 m was 41% of the way out to the old 6.6 m edge - about the middle of a lane on a road
// marked for two. Held at a literal 2.7 while the carriageway was widened to 19.8 m it would have put
// every car on the coast road and every car in the valley within 2.7 m of the centre line, nose to
// nose with the oncoming traffic, with seven metres of empty tarmac between them and the kerb. Nothing
// would have failed: they would still have been on asphalt, still in single file, still at the right
// speed, and the picture would have been of two lanes of traffic sharing the crown of a wide road.
// Move it only together with civil()'s coast and valley branches and the offsets in spawn().
export function laneOf(path,from){
 return path.map((p,k)=>{const a=k?path[k-1]:from,b=path[Math.min(path.length-1,k+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [p[0]+dy/l*2.7,p[1]-dx/l*2.7]})
}
// how fast round what's coming on a curve: slower the more it bends over the next stretch
const bendSpeed=(path,fast)=>{if(path.length<8)return 10;const a=path[0],b=path[3],c=path[4],d=path[7],t=Math.abs(((Math.atan2(d[0]-c[0],d[1]-c[1])-Math.atan2(b[0]-a[0],b[1]-a[1]))%6.283+9.425)%6.283-3.1416);return Math.max(7,fast-t*14)}
// how far off a two-lane corridor road's centre line its traffic drives, as a fraction of the road's
// half width: 0.409 is the 2.7 m it has always been on a 6.6 m half width.
const CORRIDOR=.409

// ================ TRAFFIC NOBODY CAN SEE: THE CHEAP UPDATE, NOT A FREEZE ======================
//
// Robert: "a smooth 60fps at all times". The median is within half a frame of 60 on a phone-class
// budget; what is left is the TAIL, and one of the costed ways to shorten it has always been "stop
// stepping bodies far from the player" (PERFORMANCE.md, "Is the tail under 16.7 ms?"). The reason
// nobody took it is written next to it: *traffic that stops behaving out of sight*. A row of cars
// parked where you left them, that all start moving again as you come back round the block, is
// worse than a dropped frame - and a player driving a loop would see it every lap.
//
// SO NOTHING HERE FREEZES. A car the player cannot see keeps driving its route: it still reads
// civil() - its lane, its junction, its turn, its red light, its roundabout - and still advances
// along it, at its own acceleration and its own yaw rate. What it stops paying for is the FULL BODY
// STEP in city/game.js: the ground under its middle, the four ground samples under its wheels, the
// suspension pose, the deck search, the weather contact, the scene collision sweep, the world-item
// sweep and the rock list. None of those decides where a car you cannot see ends up; all of them
// cost the same whether anybody is looking or not.
//
// WHERE THE RADIUS COMES FROM, AND IT IS NOT A NUMBER ANYBODY PICKED. Two tests, and both have to
// say "nobody can see this":
//
//  1. `g.inView(x,y,z)` - main.js builds it every frame out of the cameras that are ACTUALLY being
//     drawn, through third.js's own projection for the 3D views and the drawn frustum for the flat
//     ones. It is the game's own answer to "is this on screen", and traffic.js already trusts it
//     for recycling and stranding. It is exact, and it is checked first.
//  2. `g.coastFrom` - third.js publishes it in sync(), out of `viewReach`, which is the distance to
//     the furthest corner of the picture PLUS six tenths of a chunk of prefetch, maximised over
//     every live view (the drive view, the chase camera, on foot, split screen). A car beyond it is
//     beyond the far corner of every picture being drawn, by at least 28.8 m.
//
// (1) is this frame's answer and (2) is a ring, because a camera lags and swings: measured in the
// running game, a car read as on screen at 100 m while `viewReach` was 82, because `inView` measures
// from the camera's own smoothed centre and not from the car. The ring is the margin on top - the
// distance the gap between the two can close while the car sits on the cheap update:
// `(its speed + the player's) * COAST_MAX`, plus its own length. Nothing is guessed: every term is a
// number the game already keeps.
//
// MEASURED: over 1,381 frames of driving out 170 m and back at a phone viewport, NOT ONE car that
// this called far was in view in the same frame - and the simulation ran a full body step for 0.73 of
// the bodies in the world instead of 1.00. tools/farcars.mjs asserts both, every run.
//
// NO RENDERER, NO OPTIMISATION. `g.coastFrom` is written by the thing that draws; with nothing
// drawing (a node check, the 2D view on its own) it is undefined and every car keeps the full step,
// which is exactly the old behaviour.
//
// COAST_MAX is the longest a far car may go between cheap updates, and it is this file's own number:
// a driver's reaction interval is `a.react` (0.066-0.144 s) and a far car already gets COAST_SLOW of
// them between decisions - the rate the game ALREADY judges to be enough for a car this far away.
// 0.144 * 1.65 = 0.238 s is the worst case of that, rounded up.
export const COAST_SLOW=1.65,COAST_MAX=.24
// WHICH CARS MAY. Ordinary street traffic on the ground, in one piece, under its own steering.
// Everything else keeps the full step: a deck or a highway lane because what holds the car up is the
// deck's own geometry and not the ground; anything airborne, rolled, sinking, reversing out of a
// kerb or parked across a road for a roadblock because each of those is a state the full physics is
// in the middle of resolving; police because they are chasing somebody, which is to say they are
// near them; and anything the game has a plan for (a mission, a legend, a vehicle that belongs to a
// parking spot) because a plan is not a route.
export const coastable=a=>a.who==='traffic'&&a.hp>0&&!a.parked&&!a.home&&!a.mission&&!a.shot
 &&!a.deck&&!a.hw&&!(a.z>.05)&&!(a.flip>0)&&!(a.wet>0)&&!(a.reverse>0)&&a.blocking===undefined
// ...AND WHETHER ANYBODY CAN SEE IT. `d` is the distance to the nearest player, which the caller
// usually has in hand already.
//
// THE RING IS ASKED FIRST AND `inView` SECOND, AND THAT ORDER IS A COST AND NOT A PREFERENCE.
// `g.inView` is the authority, but in the behind-the-car views it answers by running a full
// projection through third.js for every live camera, and this is asked for every street car on every
// one of the 120 steps a second. Asked first it would add thousands of projections a second to pay
// for a question two multiplies can usually settle - and in those same views the ring is wider than
// traffic is ever kept, so it correctly returns "somebody could see this" before `inView` is reached
// at all. The ring can only ever be generous: it is the picture's own far corner PLUS prefetch plus a
// closing margin, so nothing it lets through was in shot, and `inView` still has the last word on
// everything it does let through.
export function unseen(g,a,d){
 const from=g.coastFrom
 if(!(from>0))return false
 const p=g.nearest(a)
 if(d===undefined)d=distance(a,p)
 if(!(d>from+(a.v+p.v)*COAST_MAX+(a.p.l||4)))return false
 return !g.inView?.(a.x,a.y,a.z||0)
}

export class Traffic{
 constructor(g){
  this.nextStop=10;this.delivery=true
  this.g=g;this.r=rng(g.seed+724);this.id=this.failed=this.approved=this.cool=0
  // THE OPENING TRAFFIC FOLLOWS THE PLAYER. These eight cars are hand-placed - the first thing you
  // see when a run begins, laid out by hand so the street is already alive. They were written as
  // ABSOLUTE coordinates back when every run started at the world origin. Once start.js began
  // picking a road per seed they stayed where they were: on seed 413 the player starts 752 m away,
  // so the hand-authored opening traffic was somewhere nobody is, in every run, and what you saw
  // instead was whatever fill() happened to scatter. Found because tools/chop.mjs planted its test
  // car at the same stale origin and crashed.
  //
  // The start is always on the chunk grid facing +y, exactly as the origin was, so the layout
  // carries over unchanged as an offset. check=true: a hand-placed car that lands in a wall on some
  // seed's road is dropped rather than embedded - fill() puts traffic there anyway.
  const ox=g.start?g.start.x:0, oy=g.start?g.start.y+BACK:0
  if(g.level){this.add('patrol',ox+1.45,oy-20.7,.145,12,undefined,true)
              this.add('patrol',ox-2.84,oy-27.2,.054,13,undefined,true)}
  for(let [k,x,y,d,v,col] of [['mini',-14.5,-2.72,1,7.8,'#3cb8f2'],['sedan',-2.7,12,2,9,'#ffd33c'],['van',19.2,2.72,-1,7.1,'#f9f2db'],['pickup',-26,2.72,-1,12,'#e34c41'],['sedan',2.72,35,0,9,'#8a83db'],['mini',-2.72,-36,2,13,'#f46862']])this.add(k,ox+x,oy+y,d*Math.PI*.5,v,col,true)
  this.fill()
 }
 get cops(){return this.g.cars.filter(a=>a.who==='police'&&a.hp>0)}
 add(k,x,y,d,v,col,check=false){
  let cop=units.includes(k)||k==='tank',a=car(++this.id,cop?'police':'traffic',k,x,y,d,v,col),g=this.g,r=this.r
  if(check&&!valid(g.world,g.cars,a)){this.failed++;return false}
  a.nerve=.77+r()*.22;a.react=.066+r()*.078;a.think=a.react*r();a.preferred=10+6*r()
  if(!cop&&g.night>.55)a.preferred*=k==='sport'?1.18:k==='van'?.82:.93
  if(k==='bus'||k==='taxi'){a.paint=a.p.paint;a.preferred=k==='bus'?9:14;a.nextFare=g.t+5+a.id%11}
  if(!cop)assignDriver(g,a)
  a.role=cop?roles.find(role=>!this.cops.some(b=>b.role===role))||roles[a.id%5]:'Traffic'
  // (from two stars, some police cars carry a dog - foot.js lets it out when you're on foot)
  if(cop&&g.level>=2&&r()<.35)a.k9=true
  a.seen=g.t;a.last=junctionGoal(g.seed,node(...logical(g.seed,g.p.x,g.p.y)));a.attempts=0
  if(!cop)this.route(a)
  a.ctrl.gas=.72;g.cars.push(a);if(check)this.approved++
  return a
 }
 // Feed the current street and its next intersection from outside view.
 // Destinations are fixed beyond the junction, never retargeted at the driver.
 local(p,throughLane=false){
  const {g,r}=this,seed=g.seed
  if(!localRoad(g,p))return false
  const [u,v]=logical(seed,p.x,p.y),across=Math.abs(v-nearest(v))<Math.abs(u-nearest(u))
  const along=across?u:v
  const sign=(across?Math.sin(p.a):Math.cos(p.a))>=0?1:-1
  const junction=nearest(along+sign*(20+Math.min(32,(p.v||0)*1.45)))
  for(let k=0;k<14;k++){
   const side=!throughLane&&k%4>=2,d=throughLane?((across?v-nearest(v):nearest(u)-u)>0?1:-1):(k%2?1:-1)*sign
   const lead=Math.min(35,(p.v||0)*1.7)
   const dist=56+r()*(throughLane?15:37)+(!side&&d!==sign?lead:0)
   const horizontal=side?!across:across
   // BOTH LANES, and the other one if the first is taken. valid() will not put a car down within 2.5 m
   // of a parked one and the kerb lane runs 0.44 m from them, so drawing a lane and giving up on it
   // throws away attempts on any street with parking - which is true, and makes NO MEASURABLE
   // DIFFERENCE to how empty a street feels.
   //
   // This comment used to claim it was worth "a 5.2 s gap between cars in the Orchards becoming 7.7,
   // tools/curb.mjs holds that number". It does not. Cut back to one lane on a copy of the tree and
   // measured over the SAME 48 validated rails on seeds 413 and 42 - 364 m each, every sample checked
   // to be on a road - the longest hole came out at a median of 7.4 s against 7.8 with the retry in,
   // mean 8.83 against 8.23, 29 rails over 7 s against 30. That is the same number twice.
   //
   // What the old claim actually measured was ONE rail: curb.mjs's Orchards street reads 8.1 s with the
   // retry and 6.3 s without, and the difference is the random stream being reshuffled by the extra
   // valid() calls, not a mechanism - which is exactly how a single-rail measurement lies (AUDIT: "two
   // fill runs that agree can agree on the same mistake"). The retry stays because placing a car in the
   // lane that is free is right; it is not load-bearing, and nothing should be tuned against it.
   const first=r()<.42?0:1
   let a=null,ix=first,off=0,x=0,y=0,dx=0,dy=0
   for(const n of [0,1]){
    ix=n?1-first:first;off=lanes(0)[ix]
    x=horizontal?(across?u:nearest(u))-d*dist:(across?junction:nearest(u))+d*off
    y=horizontal?(across?nearest(v):junction)-d*off:(across?nearest(v):v)-d*dist
    const [px,py]=project(seed,x,y)
    if(Math.abs((horizontal?x:y)-nearest(horizontal?x:y))<10||g.inView?.(px,py,0)||
       g.bodies.some(b=>Math.hypot(b.x-px,b.y-py)<53)||
       g.cars.some(b=>Math.hypot(b.x-px,b.y-py)<16))continue
    dx=horizontal?d:0;dy=horizontal?0:d
    const [fx,fy]=project(seed,x+dx*5,y+dy*5)
    const m0=streetModel(r(),this.zoneHere())
    a=this.add(m0,px,py,Math.atan2(fx-px,fy-py),10+r()*4,paintFor(m0,autos[m0]?.kind,r()),true)
    if(a)break
   }
   if(!a)continue
   a.laneIx=ix;a.lane=off
   a.destination={x:x+dx*(dist+95),y:y+dy*(dist+95)}
   if(throughLane)a.throughLane=true
   a.tripAttempt=a.attempts
   return true
  }
  return false
 }
 fill(){
  const g=this.g,cars=g.cars.filter(a=>a.who==='traffic'),scale=flow(g.hour,g.night)
  const target=Math.round([14,24,34][g.density]*scale)+(g.players.length-1)*5
  let total=cars.length,reserve=0
  if(g.t>0&&g.density>0){
   for(const p of g.bodies){
    if(!localRoad(g,p))continue
    reserve=Math.round(6*scale)
    // A stationary observer can have a busy side street but no through
    // traffic. Monitor the opposite lane independently of the area count.
    if(p.v<2&&g.t>=(p.flowAt||0)&&total<Math.min(41,target+5)&&g.cars.filter(a=>!a.home||!a.parked).length<52){
     const [x,y]=logical(g.seed,p.x,p.y)
     if(Math.min(Math.abs(x-nearest(x)),Math.abs(y-nearest(y)))<TERRAIN.roadEdge&&this.local(p,true)){
      total++;p.flowAt=g.t+2.5+this.r()*1.2
     }else p.flowAt=g.t+.7
    }
    const local=cars.filter(a=>a.hp>0&&!a.parked&&a.v>2&&Math.hypot(a.x-p.x,a.y-p.y)<82).length
    // THE TRAFFIC KNOB (tune.js): how many cars the streets are kept topped up to. The caps above
    // are untouched, so turning it up cannot put more cars in the world than the engine budgets
    // for - it changes how hard the streets are filled toward them, not the ceiling.
    const goal=Math.round((g.density===2?10:7)*scale*TUNE.traffic)
    for(let k=0;k<Math.min(p.v<2?1:4,goal-local)&&total<Math.min(target+5,41)&&g.cars.filter(a=>!a.home||!a.parked).length<52;k++){
     if(p.v<2&&cars.some(a=>a.throughLane&&Math.hypot(a.x-p.x,a.y-p.y)<75)&&local>=4)break
     if(!this.local(p))break
     total++
    }
   }
  }
  for(;total<target-reserve;total++)if(!this.spawn())break
 }
 // The zone the player is in, asked at most a few times a second rather than once per car.
 zoneHere(){
  const g=this.g,p=g.p
  if(!p||!g.world?.at)return null
  if(this._zAt&&Math.hypot(p.x-this._zAt[0],p.y-this._zAt[1])<24&&g.t-this._zT<1.5)return this._zone
  this._zAt=[p.x,p.y];this._zT=g.t
  try{this._zone=g.world.at(p.x,p.y)?.zone||null}catch(e){this._zone=null}
  return this._zone
 }
 spawn(kind){
  // round one of the crew (police: the one in a car, if anyone is)
  const r=this.r,g=this.g,{cars,bodies}=g,driving=bodies.filter(b=>!b.walker)
  const pool=kind&&driving.length?driving:bodies,p=pool[~~(r()*pool.length)]||this.g.p
  if(cars.filter(a=>!a.home||!a.parked).length>=TRAFFIC_CAP)return false
  // up on an expressway or a bridge (roads.js): the police come along it; some traffic drives it too
  if(kind&&p.deck&&p.floor>2)return this.onDeck(p,kind)
  if(!kind&&r()<(p.deck?.w>=14?.76:.3)){const v=this.onDeck(p);if(v)return v}
  // (down on the coast - breakwater.js: on its road, there being no others)
  if(!kind&&p.x>X0-60&&p.x<X1+60&&p.y>Y0&&p.y<Y1+60&&r()<.75){const v=this.onCoast(p);if(v)return v}
  // the road under the player first, when it is thin (onStreet declines when it is not)
  if(!kind&&r()<.8){const v=this.onStreet(p);if(v)return v}
  for(let j=0;j<(kind&&g.inView?28:16);j++){
   // Where a police car is allowed to appear, which is not where it was being ASKED to appear.
   //
   // Robert: "police officers almost only ever come at you from behind you". The spawner already
   // aimed its first seven attempts at your heading - and every one of them failed, because a
   // reinforcement is never placed where you can see it (the inView test below) and your heading is
   // exactly what you can see. Measured in the running game, over radii 96 to 132: of the +-0.9 rad
   // cone it aimed into, every bearing from -0.70 to +0.70 was blocked 4 times out of 4, while the
   // rear half was blocked 0% of the time. So the bias toward the front was real, pointless, and the
   // only attempts that could ever succeed were the ones behind you.
   //
   // Spawning further ahead does not help: straight ahead stays on screen past 420 m.
   //
   // What IS clear is the front quarters - +-0.79 and +-0.87 measured 0 blocked out of 4 - so that is
   // where they come from now: off your shoulders and abeam, out of sight, converging on you. You
   // meet them at the next junction instead of only in the mirror.
   // FURTHER OUT FOR A CRUISER, 118-192 m against the old 96-132. The bearing decides the
   // direction, the radius decides the LEAD, and the lead is what makes a meeting rather than a
   // tail. It cannot go much past this: a police car out of sight is culled at 205 m (keep,
   // below), so anything born past that is born dead.
   // HEAD ON, AT THE END OF THE ROAD. Robert: "id like to be able to drive in a straight line and
   // have cops spawn at the very end of the road where my render distance stops. right now they
   // technically do spawn ahead of you but its always to the side so by the time they drive to me
   // ive already passed them."
   //
   // The cone below deliberately leaves the dead-ahead wedge empty, and that was not arbitrary: a
   // cruiser placed at 118 m dead ahead appears INSIDE the fog (FOG_FAR is 165 m), which is a car
   // popping into existence in the middle of your windscreen. So the rule was "never straight
   // ahead" when it should have been "never straight ahead WHERE YOU CAN SEE IT".
   //
   // Past the fog there is nothing to see, so a cruiser may be put exactly where he wants it: on
   // the road you are driving, at the far end of it, far enough out that the first you know of it
   // is a pair of headlights resolving out of the haze and coming the other way.
   const ahead=kind&&j<7&&r()<COP_AHEAD
   let a=p.a+(ahead?(r()-.5)*2*COP_AHEAD_CONE:kind&&j<7?copBearing(r,p.v||0):r()*6.283)
   let rad=g.t===0?65+r()*24:ahead?COP_AHEAD_NEAR+r()*(SPAWN_FAR-6-COP_AHEAD_NEAR)
    :kind?118+r()*74:SPAWN_NEAR+7+r()*(SPAWN_FAR-SPAWN_NEAR-14)
   let x=p.x+Math.sin(a)*rad,y=p.y+Math.cos(a)*rad,across=r()<.5
   let dir=across?(x>p.x?3:1):(y>p.y?2:0)
   if(!kind&&r()<.28)dir=(dir+2)%4
   const [dx,dy]=dirs[dir]
   const first=r()<.42?0:1
   let ix=first,off=lanes(0)[ix]
   if(across)y=nearest(y)-dx*off;else x=nearest(x)+dy*off
   // the coast road and the valley road are single-lane-each-way curves, not the four-lane grid: the car
   // goes to THEIR lane, and a.lane has to say so. Setting it to a grid offset the car is not in left
   // bypass() and avoidSite() measuring this car against a lane 2.25 m from where it actually was.
   const CURVE=2.7
   let curved=false
   if(y>876&&y<5460&&Math.abs(x)<265){
    if(across)continue
    x=northCoast.line(g.seed,y)+dy*CURVE;off=CURVE;ix=0;curved=true
   }
   if(!kind&&x>438&&x<2586&&Math.abs(y)<(x>864?274:133)){
    if(!across)continue
    y=bend(g.seed,x)-dx*CURVE;off=CURVE;ix=0;curved=true
    dir=dx>0?1:3
   }
   const [fx,fy]=project(g.seed,x+dx*4,y+dy*4)
   ;[x,y]=project(g.seed,x,y)
   const d=Math.hypot(x-p.x,y-p.y)
   if(d<(g.t===0?64:kind?90:SPAWN_NEAR)||d>SPAWN_FAR||g.bodies.some(b=>b!==p&&Math.hypot(x-b.x,y-b.y)<88)){this.failed++;continue}
   if(kind&&g.inView?.(x,y,0))continue
   const k=kind||streetModel(r(),this.zoneHere())
   const yaw=y>876&&y<5460&&Math.abs(x)<80?Math.atan2(northCoast.line(g.seed,y+dy*6)-northCoast.line(g.seed,y),6*dy):Math.atan2(fx-x,fy-y)
   let v=this.add(k,x,y,yaw,kind?16+r()*5:9+r()*4,kind?null:paintFor(k,autos[k]?.kind,r()),true)
   if(!v&&!curved){
    // the other lane, same spot: the kerb lane is often taken by a parked car (see local() above).
    // Not on a curved road - it has only the one lane each way, and shifting across would put the car
    // in the verge rather than in the other half of a carriageway that is not there.
    ix=1-first;const other=lanes(0)[ix]
    if(across)y+=dx*(off-other);else x+=dy*(other-off)
    off=other
    v=this.add(k,x,y,yaw,kind?16+r()*5:9+r()*4,kind?null:paintFor(k,autos[k]?.kind,r()),true)
   }
   if(v){v.laneIx=ix;v.lane=off;return v}
  }
  return false
 }
 // THE STREET THE PLAYER IS ACTUALLY ON, which the spawner had no opinion about.
 //
 // spawn() fires its attempts at a random bearing around the player and snaps whatever it hits onto the
 // nearest line of the 48 m grid. Over the 174-210 m ring that is five or six different streets, so the
 // one you are driving along gets about a sixth of the draw and the rest populates roads you are not on.
 // Measured over 48 validated rails on seeds 413 and 42 - an observer held in the kerb lane for 364 m,
 // every sample checked to be on a road (AUDIT: a rail only measures traffic while it is still on a
 // road) - the longest stretch with nothing within 15 m ran to a MEDIAN of 7.8 s, and 30 of the 48 rails
 // had a hole of 7 s or more. Hilly rails and level ones were the same (7.4 s against 8.3 s), so this is
 // not the new geography: the cars were there all along, on the next street over.
 //
 // So part of the draw goes to the road under the player, placed past the far edge of the fog (SPAWN_NEAR
 // - Robert: "i never wanna see cars spawning out of thin air right in front of me") in the lane coming
 // the other way, and given a destination past the player so it holds the street instead of turning off
 // at the first junction. It declines when that street already has traffic on it, so it tops a thin road
 // up rather than running a convoy down a busy one.
 onStreet(p){
  const g=this.g,r=this.r,seed=g.world.seed
  if(p.deck||p.inside||!localRoad(g,p))return false
  const [u,v]=logical(seed,p.x,p.y)
  const across=Math.abs(v-nearest(v))<Math.abs(u-nearest(u))
  const line=across?nearest(v):nearest(u), off=(across?v:u)-line
  if(Math.abs(off)>7.5)return false                       // between two streets, not on one
  // the lane coming the OTHER WAY: opposite the player's heading, falling back to the side of the line
  // they are sitting on when they are not moving. s is that lane's direction along the street.
  const s=-(Math.sign(across?Math.sin(p.a):Math.cos(p.a))||(off>0?-1:1))
  const alongP=across?u:v
  // IS ANYTHING ACTUALLY COMING? Not "are there cars near this street" - the first version of this counted
  // every traffic car within 118 m whose offset from the centre line was under 8 m, and on an Orchards rail
  // that was a median of five, so it declined 53 of 55 times while the street in front of the player had a
  // 7.9 s hole in it. Cars parked up, cars behind, cars going the same way at the same speed: none of them
  // is a car you MEET. What you meet is a car ahead of you coming the other way, so that is what is counted.
  let coming=0,front=1e9
  for(const b of g.cars){
   if(b.who!=='traffic'||b.hp<=0||b.parked||b.deck||b.v<2)continue
   const [bu,bv]=logical(seed,b.x,b.y)
   if(Math.abs((across?bv:bu)-line)>8)continue
   const d=((across?bu:bv)-alongP)*s                 // + = ahead of the player, in the oncoming lane's own sense
   if(d>0&&d<165){coming++;front=Math.min(front,d)}   // 165 m is third.js FOG_FAR: as far as you can see
  }
  // Two in sight AND one of them close. Two both near the limit of sight is not a busy street, it is a hole
  // about to open: a car born at SPAWN_NEAR takes seven seconds to reach you however eagerly it is drawn, so
  // the replacement has to be sent while there is still something in front of you.
  if(coming>=2&&front<110)return false
  const med=median(seed,across?Math.floor(u/B):Math.round(line/B),across?Math.round(line/B):Math.floor(v/B),!across)?MEDIAN:0
  for(let n=0;n<6;n++){
   const ix=r()<.42?0:1, off2=lanes(med)[ix]
   const rad=SPAWN_NEAR+9+r()*(SPAWN_FAR-SPAWN_NEAR-18)
   const a0=alongP-s*rad                                  // ahead of the player, coming back toward them
   const lat=line-s*off2
   const [x,y]=project(seed,across?a0:lat,across?lat:a0)
   const [fx,fy]=project(seed,across?a0+s*5:lat,across?lat:a0+s*5)
   const d=Math.hypot(x-p.x,y-p.y)
   if(d<SPAWN_NEAR||d>SPAWN_FAR)continue
   if(g.bodies.some(b=>b!==p&&Math.hypot(x-b.x,y-b.y)<88))continue
   if(!['road','bridge'].includes(g.world.surface(x,y)))continue
   const k=streetModel(r(),this.zoneHere())
   const a=this.add(k,x,y,Math.atan2(fx-x,fy-y),9+r()*4,paintFor(k,autos[k]?.kind,r()),true)
   if(!a)continue
   a.laneIx=ix;a.lane=off2;a.throughLane=true
   a.destination=project(seed,across?alongP+s*120:lat,across?lat:alongP+s*120)
   a.destination={x:a.destination[0],y:a.destination[1]}
   a.tripAttempt=a.attempts
   return a
  }
  return false
 }
 // a car in a lane of a deck 60-100 m from p (roads.js): keeping right, coming toward p if it's the police
 onDeck(p,kind){
  const g=this.g,w=g.world,r=this.r,spans=[]
  for(const b of w.chunks.values())for(const o of b.items)if(o.type==='span'&&!(o.sound&&o.low)&&(o.ax==='y'?o.w>12:o.l>9)){const d=Math.hypot(o.x-p.x,o.y-p.y);if(d>(g.t===0?50:kind?96:SPAWN_NEAR)&&d<SPAWN_FAR)spans.push(o)}
  for(let n=0;n<6&&spans.length;n++){
   const o=spans[~~(r()*spans.length)],Y=o.ax==='y',along=(r()-.5)*(Y?o.l:o.w)*.8
   let d=r()<.5?1:-1
   if(kind)d=Y?Math.sign(p.y-(o.y+along))||1:Math.sign(p.x-(o.x+along))||1
   const lane=o.sky?skyX(w.seed,o.y+along)+d*3.3:Y?o.x+d*(r()<.5?2.1:5.7):o.y+(o.shiftY||0)*along/o.w-d*2.75,x=Y?lane:o.x+along,y=Y?o.y+along:lane
   const z=deckAt(o,x,y)-groundAt(w.seed,x,y),k=kind||['mini','pickup','sedan','van','sport','bolt','nova','rocket'][~~(r()*8)]
   if(z<.5||kind&&g.inView?.(x,y,z)||g.bodies.some(b=>Math.hypot(x-b.x,y-b.y)<(g.t===0?60:kind?90:110))||g.cars.some(a=>Math.hypot(a.x-x,a.y-y)<10&&Math.abs(a.z-z)<2))continue
   const a=this.add(k,x,y,Y?(d>0?0:Math.PI):(d>0?Math.PI/2:-Math.PI/2),kind?18:14,kind?null:paintFor(k,autos[k]?.kind,r()))
   if(!a)continue
   a.z=a.floor=z;a.deck=o;a.hw={ax:o.ax,d,lane,sky:o.sky,sound:o.sound,low:o.low}
   return a
  }
  return false
 }
 // a car on the coast road 100-170 m from p, either way along it, in its lane (breakwater.js bwRoad)
 onCoast(p){
  const g=this.g,r=this.r,pts=this.coast??=bwRoad(g.seed)
  for(let n=0;n<8;n++){
   const k=4+Math.floor(r()*(pts.length-8)),[x0,y0]=pts[k],d=Math.hypot(x0-p.x,y0-p.y)
   if(d<SPAWN_NEAR||d>SPAWN_FAR||g.bodies.some(b=>Math.hypot(x0-b.x,y0-b.y)<88)||g.cars.some(a=>Math.hypot(a.x-x0,a.y-y0)<14))continue
   const fwd=r()<.5,rest=fwd?pts.slice(k+1):pts.slice(0,k).reverse(),lane=laneOf(rest.map(q=>[q[0],q[1]]),[x0,y0])
   const [x,y]=lane[0],[nx,ny]=lane[Math.min(3,lane.length-1)]
   // (the coast road - this one was missed on the first pass and spawns vans and flatbeds, which is
   //  exactly where a general-palette paint shows up as a mint-green lorry)
   const ck=['van','sedan','mini','pickup','truck','van'][Math.floor(r()*6)]
   const a=this.add(ck,x,y,Math.atan2(nx-x,ny-y),9,paintFor(ck,autos[ck]?.kind,r()))
   a.curve=lane.slice(1);a.coast=true
   return a
  }
  return false
 }
 route(a){
  a.pass=null;a.indicator=0;a.curve=null;a.avenue=false
  // A CAR WITH NO HEADING USED TO TAKE THE WHOLE GAME DOWN WITH IT.
  //
  // a.dir indexes `dirs`, which has four entries, and it is worked out from a.a. If a.a is not a
  // finite number then a.dir is NaN, dirs[NaN] is undefined, and the next line destructures
  // undefined - which throws out of route(), out of Getaway.step(), out of the animation frame, and
  // the game stops dead. Every frame after that throws in the same place, so the picture freezes
  // and the only sign is a console nobody is reading.
  //
  // Seen once, on a legend car handed back to traffic by release() in city/legends.js after a dev
  // teleport (__dev.go) moved the player two kilometres away mid-encounter. I could not reproduce
  // the NaN itself in three attempts and I do not know where it comes from, so this does NOT claim
  // to fix that: what it fixes is that one broken car is able to end the game. A car facing nowhere
  // is pointed north and routed like anything else, which is wrong by a quarter turn at worst and
  // recovers on its next junction.
  if(!Number.isFinite(a.a))a.a=0
  a.dir=((Math.round(a.a/(Math.PI/2))%4)+4)%4
  const [dx,dy]=dirs[a.dir],[x,y]=logical(this.g.world.seed,a.x,a.y)
  a.node=node(x,y)
  if(dx*(a.node.x-x)+dy*(a.node.y-y)<2.5){a.node.x+=dx*B;a.node.y+=dy*B}
  a.next=a.dir;a.planned=false
  a.lane??=lanes(0)[1]
 }
 civil(a){
  const hill=heights.traffic(this.g.seed,a)
  if(hill)return hill
  if(a.hillLane){a.hillLane=null;this.route(a)}
  if(a.y>864&&a.y<5472&&Math.abs(a.x-northCoast.line(this.g.seed,a.y))<15){
   const dir=a.northDir??=Math.cos(a.a)>=0?1:-1,y=a.y+dir*8,off=TERRAIN.roadEdge*CORRIDOR
   a.state='Cruising';a.pass=null
   return {x:northCoast.line(this.g.seed,y)+dir*off,y,speed:Math.min(14,a.preferred)}
  }
  if(a.northDir){delete a.northDir;this.route(a)}
  if(a.x>432&&a.x<2592&&Math.abs(a.y-bend(this.g.seed,a.x))<14&&!a.curve){
   const dir=a.valleyDir??=Math.sin(a.a)>=0?1:-1
   const x=a.x+dir*9,off=TERRAIN.roadEdge*CORRIDOR
   a.state='Cruising';a.pass=null
   return {x,y:bend(this.g.seed,x)-dir*off,speed:Math.min(15,a.preferred)}
  }
  if(a.valleyDir){delete a.valleyDir;this.route(a)}
  if(a.curve){
   const path=a.curve
   while(path.length&&Math.hypot(a.x-path[0][0],a.y-path[0][1])<6)path.shift()
   if(path.length)return {x:path[0][0],y:path[0][1],speed:bendSpeed(path,a.avenue?17:a.coast?15:11)}
   this.route(a)
  }
  // on a deck: along its lane, quicker than in town; off its end (down a ramp, onto the shore), back to the streets
  if(a.hw){
   const k=a.hw
   if(!a.deck&&a.z<.3){a.hw=null;this.route(a)}
   else if(k.sound){
    const x=a.x+k.d*12
    return {x,y:crossing(this.g.seed,x).y-k.d*2.65,speed:24}
   }
   else if(k.sky){const y=a.y+k.d*13;return {x:skyX(this.g.seed,y)+k.d*3.3,y,speed:18}}
   else if(k.ax==='y')return highway(this.g,a,k)
   else{a.state='Cruising';return {x:a.x+k.d*40,y:k.lane,speed:a.preferred*1.7}}
  }
  const seed=this.g.world.seed,[ax,ay]=logical(seed,a.x,a.y)
  const [x,y]=dirs[a.dir],n=a.node,dist=(n.x-ax)*x+(n.y-ay)*y,rb=roundabout(this.g.world.seed,Math.round(n.x/B),Math.round(n.y/B))
  if(dist<18&&!a.planned){
   // the way it fancies, if that road goes on; otherwise any that does (a lake's edge, the bay); else back round
   const w=this.g.world,ok=d=>['road','bridge'].includes(w.surface(...project(seed,n.x+dirs[d][0]*24,n.y+dirs[d][1]*24)))&&!inner(n.x+dirs[d][0]*24,n.y+dirs[d][1]*24)
   const options=exits(w,n.x,n.y)
   if(!a.destination||distance(n,a.destination)<30||a.attempts!==a.tripAttempt){
    a.throughLane=false
    const lots=[...w.chunks.values()].filter(b=>!b.lake&&distance(a,b)>75&&(b.landmark||b.zone==='Freight yards'||b.zone==='Downtown'))
    const lot=lots[Math.floor(this.r()*lots.length)]
    a.destination=lot?{x:lot.x,y:lot.y}:{x:n.x+x*144,y:n.y+y*144}
    a.tripAttempt=a.attempts
   }
   const cost=o=>{
    const [ex,ey]=o.end,[mx,my]=project(seed,(ex+n.x)/2,(ey+n.y)/2)
    const blocked=this.g.cars.some(b=>b!==a&&b.v<1&&Math.abs(b.z-a.z)<2&&Math.hypot(b.x-mx,b.y-my)<9&&(!a.throughLane||Math.abs((b.x-mx)*y-(b.y-my)*x-(a.lane??lanes(0)[0]))<2.3))
    return Math.hypot(ex-a.destination.x,ey-a.destination.y)+(blocked?120:0)
   }
   let best,bestCost=Infinity
   for(const o of options){
    if(o.dir===(a.dir+2)%4)continue
    const value=cost(o)
    if(value<bestCost){bestCost=value;best=o}
   }
   if(best?.curve&&!rb){
    if(dist>=8){
     const [tx,ty]=project(seed,n.x+y*(a.lane??2.7),n.y-x*(a.lane??2.7))
     return {x:tx,y:ty,speed:10}
    }
    // Follow a continuous avenue without snapping to a cardinal lane
    // after every chunk. Stop extending when it would overshoot the trip.
    const turns=[[n.x,n.y],...best.path]
    if(best.avenue){
     const dx=best.end[0]-n.x,dy=best.end[1]-n.y
     while(turns.length<9){
      const [u,v]=turns.at(-1)
      if((a.destination.x-u)*dx+(a.destination.y-v)*dy<=B*B)break
      const more=exits(w,u,v).find(e=>e.avenue&&e.end[0]===u+dx&&e.end[1]===v+dy)
      if(!more)break
      turns.push(more.end)
     }
    }
    const line=best.avenue?trace(seed,turns):turns
    a.curve=laneOf(line.slice(1),line[0]);a.coast=best.path.length>60;a.avenue=best.avenue
    return {x:a.curve[0][0],y:a.curve[0][1],speed:9}
   }
   let u=this.r(),want=(a.dir+(u<.18?1:u<.32?3:0))%4
   if(best?.dir!=null&&(a.throughLane||u>.28||a.attempts))want=best.dir
   a.next=ok(want)?want:[a.dir,(a.dir+1)%4,(a.dir+3)%4].find(ok)??(a.dir+2)%4;a.planned=true
  }
  if(a.next!==a.dir&&a.planned&&dist<Math.max(16,a.v*1.7)){
   a.indicator=(a.next-a.dir+4)%4===1?1:-1
   a.blinkUntil=this.g.t+1.15
  }
  // a roundabout (roads.js): in to the right, round it anticlockwise, out where the road it wants leaves
  if(rb&&a.planned&&(a.rb||Math.hypot(ax-n.x,ay-n.y)<17)){
   const t=this.g.t,th=Math.atan2(ay-n.y,ax-n.x),[ex,ey]=dirs[a.next],left=((Math.atan2(ey,ex)-th)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)
   if(!a.rb){a.rb=true;a.rbAt=t}
   if(left>.5||t-a.rbAt<.8){a.state='Roundabout';const [x,y]=project(seed,n.x+Math.cos(th+.8)*9.6,n.y+Math.sin(th+.8)*9.6);return {x,y,speed:8}}
   a.rb=false;a.dir=a.next;a.node={x:n.x+ex*B,y:n.y+ey*B};a.planned=false
   const L=a.lane??2.7,[tx,ty]=project(seed,n.x+ex*14+ey*L,n.y+ey*14-ex*L);return {x:tx,y:ty,speed:a.preferred}
  }
  if(dist<(a.dir===a.next?1:(a.next-a.dir+4)%4===1?5.2:1.8)){
   a.dir=a.next;let [u,v]=dirs[a.dir];a.node={x:n.x+u*B,y:n.y+v*B};a.planned=false
  }
  const [dx,dy]=dirs[a.dir]
  a.state='Cruising'
  // a red light ahead (roads.js: town crossroads) - stop at the line; on amber, stop if there's room to
  let speed=a.next!==a.dir?8:a.preferred*(1-.13*rush(this.g.hour))
  const I=Math.round(a.node.x/B),J=Math.round(a.node.y/B),to=(a.node.x-ax)*dx+(a.node.y-ay)*dy
  if(!dx&&through(seed,I,J))speed=Math.max(speed,Math.min(21,a.preferred*1.4))
  if(to>7.8&&to<30&&signal(this.g.world.seed,I,J)){
   const down=this.g.world.scars?.has(I+','+J+'/sg'+a.dir)
   if(down)speed=Math.min(speed,5)
   const st=down?'green':light(I,J,a.dir,this.g.t),[ex,ey]=dirs[a.next]
   // Allow a cautious retry after one light cycle if a disabled car never moves.
   const queue=to<21&&exitBlocked(this.g.cars,a,a.node,ex,ey,seed)
   if(!queue||a.heldNode!==a.node){a.heldNode=queue?a.node:null;a.heldSince=this.g.t}
   const blocked=st==='green'&&queue&&this.g.t-a.heldSince<10
   if(blocked||st==='red'||st==='amber'&&to>13){
    // THE STOP LINE ON A SLOPE. The ramp down to the line was written for level ground: a car
    // descending into a junction has gravity (slope*9 m/s^2, game.js terrain) added to whatever the
    // brakes are doing and arrives over the line. a.grade is the gradient under the car, measured one
    // decision ago by motorists.js gradeSpeed - a metre behind where it is now, which is near enough
    // for a brake point and costs nothing. A 20% descent starts the braking 1.7 times as early.
    const fall=Math.max(0,-(a.grade||0))
    speed=Math.min(speed,Math.max(0,(to-9.4)*1.3/(1+3.4*fall)))
    if(speed<.5)a.state='Waiting'
   }
  }
  // WHICH OF THE TWO LANES THIS WAY. A road running north-south is known by the column it runs down and
  // the row the car is in; east-west, the other way about. Both sides of the road work out the same
  // answer, so the divider the ground paints and the lanes the traffic drives are never out of step.
  const ns=dx===0
  const med=median(seed,ns?I:Math.floor(ax/B),ns?Math.floor(ay/B):J,ns)?MEDIAN:0
  // Is there something standing in the kerb lane ahead? Parked cars live against the kerb (city/curb.js
  // puts them 5.39 m out) and the kerb lane's middle is 4.95, so a car that simply kept right would
  // drive into the back of every one of them. Looked at four times a second, not every frame, and only
  // as far as the junction - past it the furniture on the cross street would read as an obstruction.
  const W=this.g.world
  if(this.g.t>=(a.laneCheck||0)){
   a.laneCheck=this.g.t+.4;a.laneBlocked=false
   const kerb=lanes(med)[1]
   // 3 m is almost under the front wheels on purpose: looking only 9 m and further ahead, a car that
   // drew level with a parked car as the junction cut the lookahead short went straight back in.
   // The first of these is BEHIND the car. Without it a car drew level with a parked one, lost sight of
   // it as it went by, and swung back into the kerb lane while its own back half was still beside it.
   for(const ahead of [-4,3,9,18,27]){
    if(ahead>to)break
    // IN THE ROAD'S FRAME, not the car's: the lane is an offset from the centre line, which is where
    // the junction is, and adding it to the car's own position put the probe at twice the offset -
    // out in the verge, where it found trees and bins and called the lane blocked. tools/lanes.mjs
    // catches it by driving a car past a parked one and watching what it aims at.
    const off=to-ahead
    const [px,py]=project(seed,a.node.x+dy*kerb-dx*off,a.node.y-dx*kerb-dy*off)
    if(W.near?.(px,py,3).some(o=>o.block&&!o.gone&&o.type!=='span'&&
       Math.abs(px-o.x)<o.w/2+1.35&&Math.abs(py-o.y)<o.l/2+1.35)){a.laneBlocked=true;break}
   }
  }
  // and a left turn is taken from the inner lane, signalled in good time, like anybody else's
  const turningLeft=a.planned&&(a.next-a.dir+4)%4===3&&to<34
  a.lane=streetLane(this.g,a,{med,blocked:a.laneBlocked,left:turningLeft})
  const back=Math.max(0,to-Math.max(10,a.v*.85))
  const [tx,ty]=project(seed,a.node.x+dy*a.lane-dx*back,a.node.y-dx*a.lane-dy*back)
  return {x:tx,y:ty,speed}
 }
 chase(a){
  const {t,world,chopper,hunt}=this.g,p=this.g.nearest(a),d=distance(a,p)
  a.line=null
  const solo=this.g.players?.length===1&&hunt
  if(solo&&(hunt.phase==='free'||hunt.phase==='search')){
   a.state=hunt.phase==='free'?'Returning':'Searching'
   if(a.sweepPhase===hunt.phase&&a.planUntil>t)return {...a.sweepGoal}
   const goal=sweep(hunt,a,t),n=node(...logical(world.seed,a.x,a.y))
   if(!world.clear(a,goal,.75)){
    let best=Infinity,target
    for(const [x,y] of dirs){
     const q=junctionGoal(world.seed,n,x,y),cost=distance(q,goal)+distance(a,q)*.45
     if(cost<best&&world.clear(a,q,.75)){best=cost;target=q}
    }
    if(target)Object.assign(goal,target)
   }
   a.sweepPhase=hunt.phase;a.planUntil=t+.4;a.sweepGoal={...goal}
   return goal
  }
  const sight=solo?sees(this.g,a,p,hunt.cover):d<9||d<89&&world.clear(a,p,a.r*.7)
  // (you up on a deck and it down below, or the other way round, for a while: it gives up - one on your level
  //  comes instead, spawn/onDeck)
  if(Math.abs((p.z||0)-(a.z||0))>3){a.offAt??=t;if(t-a.offAt>5&&d>14)a.remove=true}else a.offAt=null
  const lead=a.role==='Lead'?.14:a.role==='Flank'?.68:.38
  if(solo&&hunt.phase==='chase'&&t-hunt.at<.4){
   const cut=intercept(this.g,a,p)
   if(cut&&distance(a,cut)>8&&world.clear(a,cut,.75)){
    a.state='Intercepting';return {...cut,speed:a.p.speed*a.nerve}
   }
  }
  if(sight){a.seen=t;a.last={x:p.x+p.vx*lead,y:p.y+p.vy*lead}}
  else if(t-a.seen>1.6){
   const relay=this.cops.find(b=>b!==a&&t-b.seen<.45)
   if(solo&&hunt.phase==='chase')a.last={x:hunt.x,y:hunt.y}
   else if(chopper)a.last={x:chopper.tx,y:chopper.ty}
   else if(relay)a.last={...relay.last}
   else if(!solo&&t-(a.report||0)>3.5){a.report=t;a.last=junctionGoal(world.seed,node(...logical(world.seed,p.x,p.y)))}
  }
  let target={...a.last},side=a.role==='Lead'?0:(a.id%2?1:-1)*Math.min(d*.16,4)
  target.x+=side*Math.cos(p.a);target.y-=side*Math.sin(p.a)
  a.state=sight?'Pursuing':'Searching'
  if(!sight){
   const n=node(...logical(world.seed,a.x,a.y)),goals=dirs.map(([x,y])=>junctionGoal(world.seed,n,x,y)).concat(junctionGoal(world.seed,n))
   if(!a.deck)for(const edge of exits(world,n.x,n.y)){
    if(edge.curve)goals.push({x:edge.end[0],y:edge.end[1]})
   }
   let best=Infinity,q
   for(let b of goals){
    let dist=distance(a,b),value=distance(target,b)+dist*.72
    if(dist>5&&value<best&&world.clear(a,b,.75)){q=b;best=value}
   }
   if(q)target=q
  }
  const goal={...target,speed:a.role==='Reserve'&&d<16?Math.max(6,p.v*.84):chaseSpeed(a,this.g.level)}
  // AND A CLEAR VIEW DOWN A STRAIGHT LETS ANY OF THEM FLOOR IT, not only a patrol. This was
  // written for the patrol alone, because the patrol was the one that visibly could not keep up -
  // but the cause was the goal speed above being the car's STAT rather than its road limit, which
  // was true of every unit. With that fixed this is what it always meant: on an open road with you
  // pulling away, a cruiser stops driving sensibly. It still backs off the moment the gap closes.
  // THE OPEN ROAD. A car running flat out away from a cruiser that can see it, with room between
  // them, is the one case where the police stop driving like traffic and start driving like a chase.
  //
  // It used to pull the goal UP TO the cruiser's own road limit, which worked while the chase speed
  // sat well under it. Now that the police keep up with a sedan at one star (city/pursuit.js), the
  // goal is already at that limit and the pull did nothing at all - measured, 48.3 m/s with the car
  // coming at it and 48.3 with it running, which is a condition that no longer conditions anything.
  // So it lifts the CEILING rather than reaching for it: on an open road they will spend a little
  // more than their own road limit to close, and nowhere else.
  if(sight&&a.role!=='Reserve'&&d>10&&p.v>30){
   const away=((p.x-a.x)*p.vx+(p.y-a.y)*p.vy)/d
   const open=clamp((away-30)/8,0,1)*clamp((d-10)/12,0,1)
   goal.speed=Math.max(goal.speed,goal.speed+roadLimit(a.p)*OPEN_ROAD*(.8+.2*a.nerve)*open)
  }
  return sight?pressureLine(this.g,a,p,goal,d):goal
 }
 // Plan in lane coordinates so steering into a gap doesn't move the target.
 bypass(a,goal,others){
  const {world:w,t}=this.g
  if(a.hw||a.hillLane||a.curve||a.rb||a.deck||a.northDir||a.valleyDir||a.stopUntil>t||a.state==='Waiting'){a.pass=null;return}
  const [dx,dy]=dirs[a.dir],n=a.node
  const along=b=>{const [x,y]=logical(w.seed,b.x,b.y);return x*dx+y*dy},side=b=>{
   const [x,y]=logical(w.seed,b.x,b.y)
   return (x-n.x)*dy-(y-n.y)*dx
  }
  const here=along(a),to=n.x*dx+n.y*dy-here
  const point=(f,l)=>{
   const [x,y]=project(w.seed,n.x+dx*(f-to)+dy*l,n.y+dy*(f-to)-dx*l)
   return {x,y}
  }
  if(a.pass&&(a.pass.dir!==a.dir||t>a.pass.until||here>a.pass.end+9))a.pass=null
  // THE LANE THIS CAR IS IN, not a lane number. Until the roads had four lanes every moving car sat at
  // 2.7 m, so a literal 2.7 meant "in its lane" and "in my path". With lanes at 1.65 and 4.95 it means
  // neither: a car in the KERB lane was 2.25 m outside the window and could never plan a pass at all, so
  // anything stopped in the kerb lane stopped that lane for good and the queue behind it never moved.
  const mine=a.lane??lanes(0)[1]
  // ANYWHERE ON ITS OWN CARRIAGEWAY, and a blocker IN ITS OWN PATH. Both of these were the literal 2.7,
  // which on a two-lane road was the one place a car could be and so meant both things at once. With
  // lanes at 1.65 and 4.95 it means neither: a car in the KERB lane sat 2.25 m outside the window and
  // could never plan a pass at all, so anything standing in the kerb lane stopped that lane for good and
  // the queue behind it never moved. The edge comes from the lane table (roads.js laneOffsets, by way of
  // lanes): the kerb lane's middle plus half a lane is the kerb, whether or not the road has a divider.
  // Measured against a.lane instead - the lane the car is STEERING for - this goes wrong the other way:
  // a car that has decided to pull out is no longer "in" either lane, and waits until it has stopped.
  const L=lanes(0), edge=L[1]+(L[1]-L[0])/2
  // A car that has already stopped closer than 13 m stays where it is on purpose and queues: pulling out
  // from right beside a standing car is how you scrape it, and tools/traffic.mjs holds that rule over
  // three gaps. decide() lets it reverse and try again once it has been stuck 8 s.
  if(!a.pass&&to>18&&to<B-5&&side(a)>.4&&side(a)<edge){
   let block,dist=21
   for(const b of others){
    const d=along(b)-here
    if(b===a||!b.p||b.v>1||d<13||d>=dist||to-d<10||Math.abs(b.z-a.z)>2||Math.abs(side(b)-side(a))>a.r+b.r+.35)continue
    if(b.state==='Waiting'||b.state==='Yielding'||b.state==='Queued')continue
    block=b;dist=d
   }
   if(block){
    const end=dist+(a.p.l+block.p.l)*.5+1
    // Out towards the kerb first and over the middle only if that fails. On a two-lane road there was
    // never anything to the right - 2.7+3.5 fell outside the carriageway - so the order never mattered;
    // with four lanes the car has its own side to use and should not meet oncoming traffic instead.
    for(const sign of [1,-1]){
     const lane=side(block)+sign*(a.r+block.r+1.55)
     if(Math.abs(lane)>5.5)continue
     const entry=point(Math.min(7,dist),lane),exit=point(end,lane)
     if(![entry,exit,point(dist,lane)].every(p=>['road','bridge'].includes(w.surface(p.x,p.y)))||
        !w.clear(a,entry,a.r)||!w.clear(entry,exit,a.r))continue
     // Reserve space ahead and behind, including approaching cars on this level.
     if(others.some(b=>{
      if(b===a||b===block||Math.abs((b.z||0)-a.z)>2.5)return false
      const f=along(b)-here,v=b.vx*dx+b.vy*dy,l=side(b)
      return (Math.abs(l-lane)<a.r+b.r+.8||Math.abs(l-mine)<a.r+b.r+.4&&f>dist)&&
       f+Math.max(0,v)*1.6>-5&&f+Math.min(0,v)*3<end+7
     }))continue
     a.pass={id:block.id,dir:a.dir,sign,lane,end:here+end,until:t+6}
     break
    }
   }
  }
  if(!a.pass)return
  const p=a.pass,back=here>=p.end
  Object.assign(goal,point(back?7:4,back?mine:p.lane))
  goal.speed=Math.min(goal.speed,back?10:7)
  a.state=back?'Merging':'Passing'
  a.indicator=back?-p.sign:p.sign;a.blinkUntil=t+.45
 }
 // Keep the detour fixed in road coordinates even while steering.
 // A fallen mast can span a lane, so clear the whole segment, not its base.
 avoidSite(a,goal,others){
  const {world:w,t}=this.g
  if(!w.sites?.size||a.deck||a.hw||a.rb||a.dir==null||!a.node||a.stopUntil>t)return
  const [dx,dy]=dirs[a.dir],n=a.node
  let here
  const coord=(x,y)=>{
   const [u,v]=logical(w.seed,x,y)
   return [(u-n.x)*dx+(v-n.y)*dy,(u-n.x)*dy-(v-n.y)*dx]
  }
  let nearest=26,target
  for(const q of w.sites.values()){
   if(Math.abs(a.x-q.x)>34||Math.abs(a.y-q.y)>34)continue
   here??=coord(a.x,a.y)
   const [f,l]=coord(q.x,q.y),[end,r]=coord(q.x+q.dx,q.y+q.dy)
   const gap=Math.min(f,end)-here[0]-q.r,tail=Math.max(f,end)-here[0]+q.r
   if(gap>nearest||tail< -a.p.l*.65||Math.min(f,end)>3)continue
   const pad=q.r+a.p.w*.5+.54,lo=Math.min(l,r)-pad,hi=Math.max(l,r)+pad
   const home=a.lane??2.7
   if(lo>home||hi<home)continue
   const lane=Math.abs(lo-home)<Math.abs(hi-home)?lo:hi
   nearest=gap;target={lane,tail}
  }
  if(!target)return
  const {lane,tail}=target,lead=Math.min(8,Math.max(4,nearest*.44))
  const [x,y]=project(w.seed,n.x+dx*(here[0]+lead)+dy*lane,n.y+dy*(here[0]+lead)-dx*lane)
  const occupied=others.some(b=>{
   if(b===a||b.deck||Math.abs(a.z-b.z)>2||Math.hypot(b.x-a.x,b.y-a.y)>40)return false
   const [f,l]=coord(b.x,b.y),v=dx*b.vx+dy*b.vy
   return Math.abs(l-lane)<a.r+b.r+.42&&f-here[0]>-4&&f-here[0]+Math.min(0,v)*1.65<tail+4
  })
  if(occupied||Math.abs(lane)>5.4||!w.clear(a,{x,y},a.r*.7)){
   goal.speed=Math.min(goal.speed,Math.max(0,nearest-4))
   a.state='Yielding'
   return
  }
  goal.x=x;goal.y=y;goal.speed=Math.min(goal.speed,8)
  a.indicator=lane<(a.lane??2.7)?-1:1;a.blinkUntil=t+.4
  a.state='Avoiding debris'
 }
 decide(a){
  if(a.hp<=0)return
  if(a.stuck>(a.state==='Waiting'||a.state==='Yielding'||a.state==='Queued'?8:1.25)){
   // Back further each time it has to try again. One second of reverse frees a car that has nosed into
   // a kerb; it does not free one that has been shunted sideways into a wall on a slope, and the old
   // fixed window simply ran the same failed second over and over.
   a.stuck=0;a.attempts++;a.reverse=(.76+this.r()*.5)*(1+Math.min(1.2,a.attempts*.35));a.escape=this.r()<.5?-1:1
   if(a.who==='traffic')this.route(a);else a.role=roles[(a.id+a.attempts)%5]
  }
  if(a.reverse>0){a.state='Reversing';a.ctrl={turn:a.escape,gas:0,brake:1};return}
  const cop=a.who==='police',goal=a.goal=cop?this.chase(a):this.civil(a),w=this.g.world
  if(!cop&&a.stopUntil>this.g.t){
   const lateral=a.delivery?2.25:0
   a.state='Delivery stop'
   goal.x+=Math.cos(a.a)*lateral
   goal.y-=Math.sin(a.a)*lateral
   goal.speed=a.stopUntil-this.g.t>4&&a.delivery?4:0
  }
  let others=this.g.cars
  for(const q of this.g.players)if(q.walker&&!q.out){
   if(others===this.g.cars)others=others.slice()
   others.push(q.walker)
  }
  if(!cop){
   this.bypass(a,goal,others)
   makeRoom(this.g,a,goal,others)
   streetGoal(this.g,a,goal)
   divert(this.g,a,goal)
   this.avoidSite(a,goal,others)
   // the hill, last of the lot: everything above decides WHERE, this decides how fast the gradient
   // there lets a driver take it (motorists.js gradeSpeed)
   gradeSpeed(this.g,a,goal)
   const r=ambulance(this.g)
   if(r&&!a.deck&&Math.hypot(a.x-r.x,a.y-r.y)<15){
    goal.speed=Math.min(goal.speed,5)
    if(r.parked&&Math.abs(a.x-r.x)*Math.abs(r.dy)+Math.abs(a.y-r.y)*Math.abs(r.dx)<3){
     goal.x-=r.dy*1.7;goal.y+=r.dx*1.7
    }
   }
  }
  else gradeSpeed(this.g,a,goal,true)      // a cruiser gets the brow rule only, never the comfortable speed
  const angle=Math.atan2(goal.x-a.x,goal.y-a.y)-a.a,delta=Math.atan2(Math.sin(angle),Math.cos(angle))
  let speed=Math.min(goal.speed,Math.max(6,a.p.speed/(1+2.1*Math.abs(delta)))),turn=clamp(delta*1.8-a.omega*.21,-1,1)
  let obstructed=false
  const scan=4.5+a.v*.56
  if(!w.clear(a,tip(a,scan),a.r*.6)){
   outer:for(let offset of [.65,1.23,1.82])for(let direction of turn>=0?[1,-1]:[-1,1]){
    if(w.clear(a,tip(a,scan,direction*offset),a.r*.5)){turn=direction;break outer}
   }
   speed=Math.min(speed,8);obstructed=true;a.state='Avoiding'
  }
  let s=Math.sin(a.a),c=Math.cos(a.a)
  // (A term was tried in the following distance below that widened it by the gradient. Mutation said it was
  //  worth ONE CENTIMETRE of clearance on a 28% street - the crawl window at the bottom of this method is
  //  what actually keeps a queue apart on a hill - so it came out rather than stay in as comfort.)
  // (the crew on foot too: traffic slows for them; the police don't)
  for(let b of others){
   if(a===b||cop&&b.who==='player')continue
   if(Math.abs((a.z||0)-(b.z||0))>2.8)continue
   let x=(b.x-a.x)*s+(b.y-a.y)*c,y=(b.x-a.x)*c-(b.y-a.y)*s
   if(!cop){
    if(a.pass&&a.pass.id===b.id&&b.v<1)continue
    // Cross traffic arriving first gets the junction. Break ties by ID.
    const across=b.vx*c-b.vy*s,forward=b.vx*s+b.vy*c
    if(x>4&&x<22&&Math.abs(across)>3&&Math.abs(forward)<3&&y*across<0){
     const arrival=-y/across,eta=x/Math.max(4,a.v)
     if(arrival<2.2&&arrival>eta-1.05&&(arrival<eta-.15||arrival<eta+.15&&b.id<a.id)){
      speed=Math.min(speed,Math.max(0,(x-5)*.78));a.state='Yielding'
     }
    }
    if(x<.6||x>Math.max(21,10+a.v*1.5)||Math.abs(y)>a.r+b.r+.4)continue
    const buffer=b.p&&b.v<1&&!['Waiting','Queued','Yielding'].includes(b.state)&&!a.pass?10:1.5
    const room=x-(a.p.l+(b.p?.l||1))*.5-buffer
    const limit=Math.max(0,Math.max(0,forward)+(room-a.v*(a.headway??.64))*1.25)
    if(limit<speed){
     speed=limit
     a.state=b.state==='Waiting'||b.state==='Queued'||b.state==='Yielding'&&b.v<1?'Queued':'Yielding'
    }
    continue
   }
   if(x<.6||x>scan+2||Math.abs(y)>a.r+b.r+.44)continue
   let rel=a.v-b.vx*s-b.vy*c
   if(rel<0&&x>5)continue
   obstructed=true
   const dir=Math.abs(y)>.25?-Math.sign(y):a.id%2?1:-1
   const gap=tip(a,8,dir*.64)
   if(w.clear(a,gap,1)&&!others.some(o=>o!==a&&o!==b&&distance(o,gap)<4.5))turn=dir*.94
   if(x<5&&rel>5)speed=Math.min(speed,4)
  }
  if(a.blocking!==undefined){
   const p=this.g.nearest(a),d=Math.hypot(p.x-a.x,p.y-a.y)
   // released once you are among them, once you are clearly past, or if you never came
   if(d<13||this.g.t-a.blocking>26)delete a.blocking
   else{a.ctrl={turn:0,gas:0,brake:1,lock:true,hand:true};return}
  }
  if(cop){a.ctrl=policeDrive(this.g,a,delta,goal,turn,speed,obstructed);return}
  // HOLDING STILL ON A HILL, which the proportional brake above cannot do.
  //
  // The brake command is (forward - target) * .24, so a car creeping at 0.7 m/s asks for 0.17 of the
  // brake - and on a 41% street 0.17 of the brake is exactly what gravity along the slope (grade*9 m/s^2,
  // game.js terrain) cancels. The car then creeps at a steady 0.7 m/s for ever: it never reaches the old
  // .35 m/s window, so the full-brake hold never fired. Measured by driving each vehicle at a stop line
  // down a constant grade: at 10% a sedan ran 1.2 m past the line and never stopped, at 20% 3.9 m, at 41%
  // 10.2 m, and a Fuelcarrier 19.6 m - straight through a red light and into the junction. Widening the
  // window to a crawl rather than a standstill stops all five vehicles 0.3-0.4 m SHORT of the line at
  // every gradient to 41%. No handbrake needed: brake 1 was always enough force, it was never asked for.
  if(speed<.25&&a.forward<2.2){a.ctrl={turn,gas:0,brake:1,lock:true};return}
  a.ctrl={turn,gas:clamp((speed-a.forward)*.47,0,1),brake:clamp((a.forward-speed)*.24,0,1),lock:true,hand:false}
 }
 // THE GAP TO THE CAR IN FRONT, and the only rule out of decide() that the cheap update keeps.
 //
 // Everything else decide() does - the bypass, the room it makes for an ambulance, the yielding at a
 // junction, the detour round a site, the comfortable speed for the gradient - is a refinement
 // nobody off screen can appreciate. This one is different in kind: two cars in one lane with
 // nothing between them DRIFT TOGETHER. Their preferred speeds differ by several metres a second, so
 // a minute of coasting closes any gap there was, and then the view comes round on two cars standing
 // inside each other. So the forward gap is kept, as a speed cap, in one O(n) pass of arithmetic -
 // no ground, no surface, no solve.
 gapAhead(a,ux,uy){
  const cars=this.g.cars
  // how far ahead to look is decide()'s own window, to the metre - `x>Math.max(21,10+a.v*1.5)` in the
  // following loop below - so this is the same question over the same distance, not a second opinion
  const look=Math.max(21,10+a.v*1.5)
  let cap=Infinity
  for(let i=0;i<cars.length;i++){
   const b=cars[i]
   if(b===a||b.hp<=0)continue
   const dx=b.x-a.x,dy=b.y-a.y
   if(dx*dx+dy*dy>look*look)continue
   if(Math.abs((b.z||0)-(a.z||0))>2.8)continue
   const along=dx*ux+dy*uy
   if(along<=0)continue                                   // behind: not this car's problem
   if(Math.abs(dx*uy-dy*ux)>a.r+b.r+.4)continue           // in another lane
   // the room there is, once both cars' bodies are out of it, closed at the rate the car in front is
   // going: the same shape as decide()'s own following law, with its comfort terms taken out
   const room=along-(a.p.l+(b.p?.l||1))*.5-1.5
   const ahead=Math.max(0,b.vx*ux+b.vy*uy)
   cap=Math.min(cap,Math.max(0,ahead+room*1.25))
  }
  return cap
 }
 // A CAR NOBODY CAN SEE STILL HAS SOMEWHERE TO BE. `dt` is the wall of world time since this car was
 // last touched, which is at most COAST_MAX.
 //
 // IT FOLLOWS THE ROAD THE WAY A DRIVER DOES: it turns its nose towards the next point on its own
 // route, at its own yaw rate, and drives forward. civil() puts that point in the car's own lane,
 // eight to twenty metres ahead, and hands back a fresh one every time this runs - so tracking it is
 // tracking the carriageway, and the heading can lag it by at most one yaw-rate-limited swing. What
 // that is NOT is a guarantee, which is why tools/farcars.mjs reads the surface under every car that
 // comes back into sight rather than taking this paragraph's word for it.
 coastStep(a,dt){
  const goal=a.goal=this.civil(a)
  let dx=goal.x-a.x,dy=goal.y-a.y
  const d=Math.hypot(dx,dy)
  if(!(d>.001)){a.state='Waiting';return}
  dx/=d;dy/=d
  // THE HEADING FIRST, AT THE CAR'S OWN YAW RATE. p.yaw is the peak the full physics can reach
  // (physics.js move(): `aim = steer*p.yaw*...`), so using it as the cap lets the car turn as fast
  // as it really can and never faster - a bus takes a corner at 1.6 rad/s and a Pip at 3.35.
  const aim=Math.atan2(dx,dy),swing=Math.atan2(Math.sin(aim-a.a),Math.cos(aim-a.a))
  a.a+=clamp(swing,-a.p.yaw*dt,a.p.yaw*dt)
  // ...then the speed, at the car's own acceleration and brake (m/s^2, the same two numbers move()
  // works from), capped by the gap to whatever is in front of it
  const want=Math.max(0,Math.min(goal.speed,a.p.speed,this.gapAhead(a,dx,dy)))
  const dv=want-a.v
  a.v=Math.max(0,a.v+(dv>0?Math.min(dv,a.p.accel*dt):Math.max(dv,-a.p.brake*dt)))
  // ...and it goes where its nose is now pointing
  const s=Math.sin(a.a),c=Math.cos(a.a)
  a.x+=s*a.v*dt;a.y+=c*a.v*dt
  a.vx=s*a.v;a.vy=c*a.v;a.forward=a.v
  a.age+=dt
  // THE STATE THE FULL STEP WILL FIND WHEN THE PLAYER COMES BACK. Everything here is either what the
  // physics would have produced on level road or what says "this body was placed, not driven".
  a.z=0;a.vz=0;a.air=0;a.floor=0;a.deck=null;a.surface='road'
  a.drift=0;a.slip=0;a.omega=0;a.spin=0;a.steer=0;a.lean=0;a.pitch=0
  a.tpitch=0;a.troll=0;a.axleLift=0;a.tgrade=0;a.ramped=null
  a.gas=a.v<want?1:0;a.brake=a.v>want?1:0
  a.ctrl={turn:clamp(swing*1.8,-1,1),gas:a.gas,brake:a.brake,lock:true}
  // THE DOOR game.js ALREADY HAS for a body that was moved rather than driven. terrain() clears its
  // slope memory when `a.gx` is undefined ("moved there in one go - a test, a respawn, a door - not
  // driven: no slope speed to carry, no launch"), and that is exactly what a coast is. Without it
  // the first full step after coasting reads the height difference over a three-metre jump as one
  // step's worth of gradient, hands the car `dG/h` of vertical speed, and crestLift can launch it.
  a.gx=undefined
  // the stuck/standing bookkeeping step() does for a near car, kept honest so that a car which sits
  // at a red light out of sight for STRAND seconds is still recycled exactly as it is today
  if(a.v<1.2)a.standing=(a.standing||0)+dt;else a.standing=0
  a.stuck=Math.max(0,a.stuck-dt*2)
 }
 step(h){
  const g=this.g
  if(g.t>this.nextStop){
   this.nextStop=g.t+2
   const candidate=g.cars.find(a=>{
    if(a.who!=='traffic'||a.deck||a.hp<=0||a.curve||a.parked||a.v<4)return false
    const d=distance(a,g.nearest(a))
    const mid=Math.max(Math.abs(a.x-nearest(a.x)),Math.abs(a.y-nearest(a.y)))
    return d>32&&d<74&&mid>17&&(!this.delivery||a.model==='van'||a.model==='pickup')
   })
   if(candidate){
    candidate.delivery=this.delivery
    candidate.stopUntil=g.t+(this.delivery?6:8)
    this.nextStop=g.t+16+this.r()*10
    this.delivery=!this.delivery
   }
  }
  if((this.cool-=h)<=0){
   // (a vehicle parked at its spot - a boat at its dock, a plane on its strip - goes back there once you're far off)
   // (police helicopters come and go by themselves: city/air.js sets a.remove)
   // (and anything shot down that's still coming down: it crashes, it doesn't vanish in mid-air - city/air.js)
   // Recycle outward-bound traffic once it is well clear of every camera.
   const departing=a=>{
    if(a.who!=='traffic'||a.parked||a.home||a.hp<=0||a.delivery||a.mission)return false
    const p=g.nearest(a),x=a.x-p.x,y=a.y-p.y
    return x*x+y*y>126**2&&x*a.vx+y*a.vy>0&&!g.inView?.(a.x,a.y,a.z)
   }
   // A CAR THAT STOPPED AND STAYED STOPPED, wherever it is and whatever stopped it.
   //
   // The one thing the geography overhaul is not allowed to reintroduce is a permanent deadlock: "a car
   // stuck forever on a slope is worse than a flat world". Nothing measured here can stall on a gradient -
   // a Fuelcarrier holds 13.4 m/s up a 41% street at full throttle - but a shunt, a kerb, a wreck across
   // a lane or an unlucky queue can still leave one standing, and on a hill it has gravity helping it stay
   // there. STRAND is two full light cycles (roads.js light() is 10 s) plus the 8 s a queued car waits
   // before it tries to reverse out, plus margin, so nothing that is merely WAITING is ever caught by it.
   // Out of sight and well clear of every player, so a car never disappears while anyone is looking at it,
   // and fill() puts another in its place on the same tick.
   const stranded=a=>a.who==='traffic'&&!a.parked&&!a.home&&!a.mission&&a.hp>0&&(a.standing||0)>STRAND&&
    !g.inView?.(a.x,a.y,a.z)&&distance(a,g.nearest(a))>52
   const keep=a=>a.who==='legend'?true:a.remove||departing(a)||stranded(a)?false:a.who==='air'||a.who==='sea'||a.who==='ufo'?true:a.shot&&!a.boomed||g.mine(a)||distance(a,g.nearest(a))<(a.home?235:a.hp<=0||a.attempts>5||a.parked?134:a.who==='police'?(g.inView?.(a.x,a.y,a.z)?250:205):KEEP)&&a.wet<1.5
   for(const a of g.cars)if(a.home&&!keep(a))g.spawned?.delete(a.home)
   this.cool=.44;g.cars=g.cars.filter(keep)
   this.fill()
  }
  for(let i=0;i<g.cars.length;i++){
   let a=g.cars[i]
   // `coasting` is set and cleared HERE, once per car per step, and nowhere else - so a car that
   // anybody can see cannot be carrying a stale one when city/game.js reads it a few lines of the
   // same step later. Clearing first and setting it below is the whole of that guarantee.
   //
   // AND IT IS NOT CALLED `far`. A generic name on a shared object is how this change cost a check:
   // the cheap update was first written as a METHOD called coast(), and `this.coast` is already the
   // Breakwater road's cached point list in onCoast() above - `this.coast??=bwRoad(seed)` found a
   // function there, never assigned, and every coast-road spawn in the game died on pts[k] being
   // undefined. tools/chop.mjs caught it, in a test about a chop shop. Grep the whole file for a name
   // before you add one to an object this many things write to.
   a.coasting=false
   if(a.who==='legend'||a.who==='player'||a.parked||a.who==='air'||a.who==='sea'||a.who==='ufo')continue     // (police helicopters: city/air.js; boats: sea.js)
   // OFF EVERY SCREEN: the cheap update instead of the full body step (coastStep() above).
   if(coastable(a)&&unseen(g,a)){
    a.coastDt=(a.coastDt||0)+h
    a.think-=h
    if(a.think<=0){this.coastStep(a,a.coastDt);a.coastDt=0;a.think=a.react*COAST_SLOW}
    a.coasting=true
    continue
   }
   a.coastDt=0
   if(a.nextFare<g.t&&a.hp>0&&a.v>4&&!a.pass&&!a.deck&&!a.curve&&!a.rb&&a.state==='Cruising'){
    const mid=Math.max(Math.abs(a.x-nearest(a.x)),Math.abs(a.y-nearest(a.y)))
    if(mid>17){
     a.delivery=true;a.stopUntil=g.t+(a.model==='bus'?7:6);a.nextFare=g.t+23+a.id%9
    }
   }
   a.reverse-=h;a.think-=h
   if(a.v<1.85&&a.reverse<=0&&a.hp>0&&a.state!=='Waiting'&&a.state!=='Queued'&&!(a.stopUntil>g.t))a.stuck+=h;else a.stuck=Math.max(0,a.stuck-h*2)
   // How long this car has been STANDING, whatever its reason - a red light, a queue, a kerb, a hill.
   // a.stuck is reset by every recovery and excused for anything that is waiting on purpose, so it can
   // never answer "has this car been still for half a minute", which is the question keep() asks below.
   if(a.v<1.2&&a.hp>0&&!(a.stopUntil>g.t))a.standing=(a.standing||0)+h;else a.standing=0
   if(a.think<=0){
    this.decide(a)
    const p=g.nearest(a)
    a.think=a.react*(a.who==='traffic'&&!a.deck&&!a.pass&&a.v<17&&(p.x-a.x)**2+(p.y-a.y)**2>115**2?COAST_SLOW:1)
   }
  }
 }
}
// A police roadblock.
//
// Robert: "make sure we have police bacracades too where like 3-4 cop cars park in a way to try and
// block a road."
//
// There was already a `gate()` below this - two wooden rails thrown across the road ahead - but a pair
// of rails is a hazard, not a roadblock. What makes a roadblock read as POLICE is the shape: cars
// stopped nose-out across the carriageway, angled rather than square on, with a gap you can see and
// have to decide about at speed.
//
// Real cars, not scenery. They are ordinary police units with the brakes on, so you can shunt one out
// of the way, wreck it, or squeeze the gap - and once you are through, they are already police cars
// sitting behind you, which is the whole point of them being cars instead of rails.
export function roadblock(g){
 const p=g.p,w=g.world,r=g.decoration
 // far enough ahead to be a decision rather than an ambush: at 30 m/s this is about four seconds
 const q=tip(p,118)
 const [u,v]=logical(w.seed,q.x,q.y)
 const du=Math.abs(u-nearest(u)),dv=Math.abs(v-nearest(v)),vert=du<dv
 // on the road, and not right on a junction, where cars would sit in the cross traffic
 if(Math.min(du,dv)>5.7||Math.max(du,dv)<13)return false
 const tile=w.at(q.x,q.y)
 if(!tile||tile.coast||tile.merge||tile.bw)return false
 // which way the player is going, so the cars face them
 const face=vert?(p.vy>=0?0:Math.PI):(p.vx>=0?Math.PI/2:-Math.PI/2)
 const line=vert?nearest(u):nearest(v)
 // Across the carriageway, angled alternately so the block reads as a chevron rather than a fence, and
 // set a little apart so there is a gap to try for.
 //
 // HOW MANY ACROSS IS THE ROAD'S QUESTION, NOT A NUMBER. It was three, which spanned 13.8 m of the
 // 13.2 m carriageway this game used to have - a block you had to decide about. On the 19.8 m
 // carriageway (city/roadwidth.js) three cars span the same 13.8 m and leave 6 m of open tarmac at
 // each end: you would drive round the outside of a police roadblock without lifting off, and nothing
 // about the roadblock would look wrong in a screenshot, because it is still three police cars parked
 // nose-out across a road. tools/roadblock.mjs measures the span against the carriageway and caught it.
 // At SPAN apart the count is the carriageway over SPAN, never fewer than the three Robert asked for
 // ("make sure we have police bacracades too where like 3-4 cop cars park in a way to try and block a
 // road") - three on a 13.2 m road, four on a 19.8 m one.
 const cars=[]
 const already=g.cars.slice()
 const SPAN=4.9, RANK=r()<.45
 const ACROSS=Math.max(3,Math.round(TERRAIN.roadEdge*2/SPAN))
 for(let i=0;i<ACROSS+(RANK?1:0);i++){
  const second=i===ACROSS
  const off=second?0:(i-(ACROSS-1)/2)*SPAN         // spread across the road, nearly touching
  const back=second?-6.4:(i%2?1:-1)*1.5            // staggered, and the extra one a car's length behind
  const [x,y]=project(w.seed,vert?line+off:u+back,vert?v+back:line+off)
  if(already.some(a=>Math.hypot(x-a.x,y-a.y)<4.4))continue
  if(w.near(x,y,3).some(o=>o.block&&Math.abs(x-o.x)<2.6&&Math.abs(y-o.y)<2.6))continue
  const a=g.traffic.add('patrol',x,y,face+(second?0:(i%2?1:-1)*.45),0)
  if(!a)continue
  a.blocking=g.t                                   // parked across the road until you are past or through
  a.v=0;a.vx=0;a.vy=0
  cars.push(a)
 }
 // two of four placed is not a roadblock, it is a parked car. Put them back and wait for a better spot.
 if(cars.length<3){for(const a of cars)g.cars.splice(g.cars.indexOf(a),1);return false}
 g.emit('block')
 return true
}

export function gate(g){
 const p=g.p,w=g.world,q=tip(p,94),[u,v]=logical(w.seed,q.x,q.y),dx=Math.abs(u-nearest(u)),dy=Math.abs(v-nearest(v)),vert=dx<dy
 if(g.level<3||g.barrier||p.v<11||g.pressure>.7||Math.min(dx,dy)>5.7||Math.max(dx,dy)<11)return false
 const tile=w.at(q.x,q.y)
 if(!tile||tile.coast||tile.merge)return false
 let parts=[]
 for(let j=0;j<2;j++){
  const [x,y]=project(w.seed,vert?nearest(u)+Math.sign(p.vy||1)*2.75:u+j*2.4,vert?v+j*2.4:nearest(v)-Math.sign(p.vx||1)*2.75)
  if(g.cars.some(a=>Math.hypot(x-a.x,y-a.y)<9)||w.near(x,y,3).some(o=>Math.abs(x-o.x)<3&&Math.abs(y-o.y)<3))return false
  parts.push({id:'gate'+g.round+'-'+j,type:'rail',mat:'wood',block:true,x,y,w:vert?4.1:.44,l:vert?.44:4.1,h:1.1,owner:tile.id})
 }
 for(let o of parts){tile.items.push(o);w.place(o)}
 g.barrier={parts,tile,at:g.t};g.round++;g.emit('block');return true
}
