// THE STUNT CINEMATIC, held shut end to end.
//
// Robert: "Going through a stunt jump in high speed will slow down the camera in a cinamatic way just
// like the new gta 6 does it". Taking the controls off the player, even for a second and a half, is
// the sort of feature that is ruined by firing when it should not and RUINS THE GAME if it ever fails
// to end - a stuck slow motion is unrecoverable without a reload. So this check is mostly about the
// two ways it can be wrong rather than about the one way it can be right:
//
//   1. a real jump, taken fast, arms it
//   2. a slow one does not, and nor does a kerb, a crest or a bump at 30 mph
//   3. it ENDS: on landing, on a crash, on water, on the run ending - and on a hard ceiling even if
//      the car never comes down at all
//   4. it cannot be armed twice over one flight
//   5. the camera it swings out to stays outside the car's own bodywork, above the ground and out of
//      the buildings for the WHOLE flight
//   6. the physics is untouched: slowing time must not change braking distance or spin rate in game
//      terms, or the landing is not fair
//   7. and the game actually calls all of it - a module nothing asks is a feature that does not exist
//
// Everything below drives the REAL physics - move(), rampRide() and rampOff() out of city/physics.js,
// over real ramps out of real chunks, in the order city/game.js applies them, the way tools/ramps.mjs
// drives its test runs. Nothing here models the game's behaviour; it runs it.
import {readFileSync} from 'node:fs'
import {car,move,step,clamp,rampRide,rampOff,axlePose,slopePush,crestLift} from '../city/physics.js'
import {ground as groundAt} from '../city/terrain.js'
import {STUNT,hangTime,stuntArm,stuntTick,stuntRate,stuntFrame,cineEye,stuntWhyNot} from '../city/stuntcam.js'
globalThis.window={THREE:{}}
const {generate}=await import('../city/world.js')

const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const H=step
const SEED=413

// A WATCHDOG, BECAUSE NOTHING IN THIS REPOSITORY TIMES OUT. This check needs no browser, but it does
// drive several hundred thousand ticks of the real physics and tens of thousands of terrain samples,
// and `suite.sh` runs its checks under `xargs` with no timeout of its own - so a check that wedges
// burns a core until somebody notices. Thirty-six orphaned checks were found on this Mac in one
// afternoon, the oldest at 23 hours.
//
// Six minutes is roughly twenty times the honest worst case (7 s on a quiet machine, 27 s at load 30).
// Past that it says it asserted NOTHING and exits non-zero. "Could not run" and "the cinematic is
// wrong" are different sentences, and a check that conflates them has started lying.
let phase='reading the world\'s ramps'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 6 minutes while '+phase+'. NOTHING was asserted - read this as '
  +'"could not run", not as "the stunt cinematic is broken". It is usually a machine with too many '
  +'checks on it: `ps -eo pid,etime,args | grep "node tools/"` and look for ones hours old.')
 process.exit(1)
},6*60*1000)
watchdog.unref?.()

// ---------------------------------------------------------------- the world's own ramps
// Real ramps out of real chunks, so this measures the jumps the game places and not one invented here.
const ramps=[]
for(let j=-4;j<44&&ramps.length<14;j++)for(let i=-8;i<=8&&ramps.length<14;i++)
 for(const q of generate(SEED,i,j).items)if(q.type==='ramp')ramps.push(q)
if(ramps.length<6)fail('only '+ramps.length+' ramps found in the sweep, so this proves little about '
 +'the jumps the game actually places')

// ---------------------------------------------------------------- a game, as thin as it can honestly be
// stuntcam.js reads exactly these off the game: the player's car, who owns a car, whether slow motion
// is allowed at all, and whether the run is over. Everything else it works out from the car itself.
const mkG=(a,extra={})=>({p:a,players:[{car:a,idx:0}],cars:[a],mine:b=>b===a,stuntOK:true,
 end:'',freeze:false,cinema:false,stunt:null,stuntOver:null,...extra})

// One tick of city/game.js's car loop, in its order: move, then the terrain, then the ramp surface,
// then the test for having left a lip - then stuntTick last, exactly as step() ends.
// `gnd` is the ground under the car; pass a real terrain or a written profile.
function tick(g,a,o,cmd,gnd){
 const land=move(a,cmd,'road',H)
 // Getaway.terrain(), the ordinary-ground path (city/game.js)
 const G=gnd(a.x,a.y),fresh=a.gx===undefined,dG=fresh?0:G-(a.gh??G)
 a.gh=G;a.gx=a.x;a.gy=a.y
 if(!fresh){
  const pose=axlePose(a,gnd,G)
  a.tpitch=pose.pitch;a.troll=pose.roll;a.axleLift=pose.lift
  if(a.z>.02||a.vz>.01)a.z=Math.max(0,a.z-dG)
  else{
   const lift=crestLift(a,pose.grade,a.v,H)
   if(lift!==null){a.vz=lift;a.z=.03;a.air=0}
   else slopePush(a,pose.grade,pose.cross,H)
  }
 }
 if(a.air>0&&!a.jump)a.jump={x:a.x,y:a.y,a:a.a,turn:0}
 if(o)rampRide(a,o)
 let lip=false
 if(o&&rampOff(a)){
  a.vz=clamp(a.vz,3,10.2);a.ramped=null;a.nextJump=a.age+.4
  stuntArm(g,a,true)
  lip=true
 }
 if(land||!(a.air>0))a.jump=null
 stuntTick(g,H)
 return {land,lip}
}

// Drive at a ramp from `away` metres out, holding `v`, and record the whole flight.
// `hold` runs every one of `steps` ticks whatever happens, which is what a fair before/after needs:
// two runs that stop on different conditions have been driven for different lengths of time, and the
// 48 m that puts between them looks exactly like slow motion changing the physics. It does not.
function jump(o,v,{gnd=(x,y)=>groundAt(SEED,x,y),away=26,heading=0,extra={},cmd=null,steps=2400,
 onTick=null,hold=false}={}){
 const sx=Math.sin(heading),sy=Math.cos(heading)
 const a=car(1,'player','sedan',o.x-sx*away,o.y-sy*away,heading,v)
 a.vx=sx*v;a.vy=sy*v
 const g=mkG(a,extra)
 const r={armed:null,ended:null,lip:null,frames:[],g,a,real:0,gameSlow:0,maxZ:0,landed:null}
 for(let n=0;n<steps;n++){
  const was=g.stunt
  const c=cmd?cmd(a,n,g):{turn:0,gas:a.v<v?1:0,brake:a.v>v+1?.25:0}
  const t=tick(g,a,o,c,gnd)
  if(t.lip&&r.lip==null)r.lip={v:Math.hypot(a.vx,a.vy),vz:a.vz,z:a.z-(a.floor||0),n}
  if(!was&&g.stunt&&!r.armed)r.armed={n,t:n*H,v:g.stunt.v0,hang:g.stunt.hang}
  if(was&&!g.stunt&&!r.ended)r.ended={n,t:n*H,over:(g.stuntOver||{}).over,game:(g.stuntOver||{}).game}
  if(r.armed&&!r.ended){r.gameSlow+=H;r.frames.push({x:a.x,y:a.y,z:a.z,v:Math.hypot(a.vx,a.vy),
   air:a.air,game:g.stunt?g.stunt.game:0,side:g.stunt?g.stunt.side:1})}
  if(a.air>0)r.maxZ=Math.max(r.maxZ,a.z-(a.floor||0))
  if(onTick)onTick(a,g,n)
  if(r.lip&&t.land&&r.landed==null)r.landed=n*H
  if(hold)continue
  if(r.landed!=null&&r.ended)break
  if(r.landed!=null&&n*H>r.landed+1.5)break
 }
 return r
}

phase='driving a fast jump off a real ramp'
// ============================================================ 1. a fast jump arms it
const fast=jump(ramps[0],30)
if(!fast.lip)fail('driven at 30 m/s the car never left the ramp\'s lip, so nothing here was tested')
if(!fast.armed)fail('a ramp taken at 30 m/s ('+fast.lip.v.toFixed(1)+' m/s at the lip, '
 +fast.lip.vz.toFixed(1)+' m/s of climb, '+hangTime(fast.lip.vz,fast.lip.z).toFixed(2)+' s of air) did '
 +'NOT arm the stunt cinematic. Whatever the gates are, a jump like this is the one the feature is for. '
 +'stuntWhyNot said: '+(stuntWhyNot({...fast.a,air:1},true)||'nothing'))
if(fast.armed.n!==fast.lip.n)fail('the cinematic armed '+(fast.armed.n-fast.lip.n)+' ticks after the '
 +'lip, not at it. It has to commit at the launch: one that starts half a second into the arc has '
 +'missed the arc.')

// ...and it has to arm on MOST of the world's ramps taken at speed, not just the first one found
let armedOn=0,triedOn=0
for(const o of ramps.slice(0,10)){const r=jump(o,32);if(r.lip){triedOn++;if(r.armed)armedOn++}}
if(triedOn<6)fail('only '+triedOn+' of the ramps could be driven off at all, so this proves little')
if(armedOn<triedOn*.75)fail('a 32 m/s run armed the cinematic on only '+armedOn+' of '+triedOn
 +' of the world\'s ramps. A stunt jump the player takes flat out has to read as one wherever it is.')

phase='driving slow runs at the same ramp'
// ============================================================ 2. and a slow one does NOT
const slowRuns=[]
for(const v of [8,12,15,18]){
 const r=jump(ramps[0],v)
 slowRuns.push([v,r])
 if(r.armed)fail('a ramp taken at '+v+' m/s ('+(v*2.237).toFixed(0)+' mph) armed the stunt cinematic: '
  +r.armed.v.toFixed(1)+' m/s at the lip, '+r.armed.hang.toFixed(2)+' s of air. The gate is '+STUNT.V
  +' m/s and '+STUNT.HANG+' s. A cinematic that fires when you dawdle over a ramp is worse than none.')
}
// and the gate has to be the SPEED, not an accident of the lift clamp: the fastest refused run must
// genuinely be below the bar rather than merely unlucky
{
 const [v,r]=slowRuns[slowRuns.length-1]
 if(!r.lip)fail('the '+v+' m/s run never left the lip, so the refusals above prove nothing')
 if(r.lip.v>=STUNT.V)fail('the '+v+' m/s run was doing '+r.lip.v.toFixed(1)+' m/s at the lip, which is '
  +'already over the '+STUNT.V+' m/s gate - so the refusals above are not telling us the gate works')
}

// ============================================================ 2b. ...and nor does a kerb or a crest
// Written profiles, not the world: tools/notflat.mjs is the check that the WORLD has shape, and this
// one is about what the CAMERA does to a shape. A kerb should be a kerb whatever terrain.js is doing
// this week. 13.4 m/s is the 30 mph Robert's brief names as the thing that must NOT fire.
const KERB=[
 ['a 0.15 m kerb',y=>y>40?-.15:0],
 ['a 0.4 m drop off a verge',y=>y>40?-.4:0],
 ['a 1 m bank',y=>y>40?-1:0],
 ['a sharp 6 m crest',y=>Math.max(0,1.1-Math.abs(y-40)*.18)],
 ['a sharp 12 m crest',y=>Math.max(0,2.2-Math.abs(y-40)*.18)],
]
for(const [what,prof] of KERB){
 for(const v of [13.4,20,27,34]){
  const gnd=(x,y)=>prof(y)
  const a=car(1,'player','sedan',0,0,0,v);a.vx=0;a.vy=v
  const g=mkG(a)
  let airT=0,peak=0
  for(let n=0;n<1400;n++){
   tick(g,a,null,{turn:0,gas:a.v<v?1:0,brake:a.v>v+1?.25:0},gnd)
   if(a.air>0){airT+=H;peak=Math.max(peak,a.z)}
   if(g.stunt)fail('driving over '+what+' at '+v+' m/s ('+(v*2.237).toFixed(0)+' mph) armed the stunt '
    +'cinematic after '+airT.toFixed(2)+' s of air and '+peak.toFixed(2)+' m of height. Nobody put that '
    +'there as a jump. The off-a-ramp gate is '+STUNT.V+' m/s and '+STUNT.HANG+' s; anything else has '
    +'to clear '+STUNT.V_AIR+' m/s and '+STUNT.HANG_AIR+' s, and this did not.')
   if(a.y>90)break
  }
 }
}

phase='testing every way the cinematic can end'
// ============================================================ 3. it ENDS
// --- on landing ---------------------------------------------------------------------------------
if(!fast.ended)fail('the cinematic armed on a 30 m/s jump and was still running when the run was over: '
 +'nothing ended it. A slow motion that does not end is the worst outcome this feature has.')
if(fast.ended.over!=='it landed')fail('the 30 m/s jump ended the cinematic with "'+fast.ended.over
 +'" rather than on the landing. It is meant to hand the car back when the wheels touch.')
if(fast.landed==null)fail('the 30 m/s jump never came down at all')
if(Math.abs(fast.ended.t-fast.landed)>.02)fail('the cinematic ended '+(fast.ended.t-fast.landed).toFixed(3)
 +' s away from the landing, not at it')

// --- on a crash ----------------------------------------------------------------------------------
{
 const r=jump(ramps[0],30,{onTick:(a,g,n)=>{if(g.stunt&&g.stunt.game>.3)a.hit=.2}})
 if(!r.armed)fail('the crash run never armed, so nothing was tested')
 if(!r.ended)fail('hitting something in mid-air did not end the cinematic')
 if(r.ended.over!=='it hit something')fail('a mid-air collision ended it with "'+r.ended.over+'"')
}
// --- on water -------------------------------------------------------------------------------------
{
 const r=jump(ramps[0],30,{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)a.wet=.5}})
 if(!r.ended||r.ended.over!=='it went into the water')
  fail('going into the water ended the cinematic with "'+(r.ended||{}).over+'"')
}
// --- on being wrecked --------------------------------------------------------------------------------
{
 const r=jump(ramps[0],30,{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)a.hp=0}})
 if(!r.ended||r.ended.over!=='the car was wrecked')
  fail('being wrecked in mid-air ended the cinematic with "'+(r.ended||{}).over+'"')
}
// --- on the run ending ---------------------------------------------------------------------------
{
 const r=jump(ramps[0],30,{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)g.end='Busted'}})
 if(!r.ended||r.ended.over!=='the run ended')
  fail('the run ending left the cinematic running ("'+(r.ended||{}).over+'")')
}
// --- on the setting going off, or a second player arriving -----------------------------------------
{
 const r=jump(ramps[0],30,{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)g.stuntOK=false}})
 if(!r.ended||!/slow motion is off/.test(r.ended.over||''))
  fail('turning the setting off mid-flight left the cinematic running ("'+(r.ended||{}).over+'"). '
   +'g.stuntOK is read fresh every tick for exactly this reason')
}
// --- and if the car NEVER lands, the ceilings catch it ----------------------------------------------
// The car is held in the air by hand, which is what driving off a cliff into the sea amounts to as far
// as this feature is concerned: there is no landing coming.
{
 const r=jump(ramps[0],30,{steps:4000,onTick:(a,g)=>{if(a.air>0&&g.stunt){a.z=40;a.vz=0;a.air=.5}}})
 if(!r.armed)fail('the never-lands run never armed, so the ceiling was not tested')
 if(!r.ended)fail('a car that never comes down kept the cinematic running for the whole run. THIS IS '
  +'THE ONE THAT MATTERS: without a ceiling the game is stuck in slow motion until it is reloaded.')
 if(!/ceiling/.test(r.ended.over||''))fail('the never-lands run ended with "'+r.ended.over+'", which '
  +'is not a ceiling - so it was luck, not a bound')
 if(r.ended.game>STUNT.MAX_GAME+.02)fail('the game-time ceiling let it run '+r.ended.game.toFixed(2)
  +' s, past its own '+STUNT.MAX_GAME+' s')
}
// --- and the WALL CLOCK ceiling, which is the other half of it ---------------------------------------
// stuntRate() is the only thing that knows what a second of the player's life is, and it is the only
// thing that can stop a cinematic that the game clock is crawling through. Fed real frames at 60 fps.
{
 const a=car(1,'player','sedan',0,0,0,30);a.vx=0;a.vy=30;a.vz=10;a.z=5;a.air=.1
 const g=mkG(a)
 if(!stuntArm(g,a,true))fail('could not arm a cinematic by hand for the wall-clock test')
 g.stunt.left=99                                   // a flight with no end in sight
 let real=0,rate=1
 for(let n=0;n<600&&g.stunt;n++){real+=1/60;rate=stuntRate(g,1/60)}
 if(g.stunt)fail('stuntRate() ran for '+real.toFixed(2)+' s of wall clock and the cinematic was still '
  +'going. MAX_REAL is meant to be '+STUNT.MAX_REAL+' s.')
 if(real>STUNT.MAX_REAL+.05)fail('the wall-clock ceiling let it run '+real.toFixed(2)+' s, past its own '
  +STUNT.MAX_REAL+' s')
 if(rate!==1)fail('after the ceiling fired stuntRate() still returned '+rate+' - time has to go back to '
  +'normal the moment it ends')
}

phase='testing that one flight is one cinematic'
// ============================================================ 4. it cannot arm twice over one jump
{
 // Fly off the lip, then stay airborne - the whole run, without ever touching down. The first
 // cinematic ends on a ceiling; nothing may start a second one over the same unbroken flight.
 const r=jump(ramps[0],32,{steps:3000,onTick:(a,g,n)=>{if(n>60){a.z=40;a.vz=0;a.air=.5}}})
 if(!r.armed)fail('the double-arm run never armed a first cinematic')
 if(!r.ended)fail('the double-arm run never ended its first cinematic')
 const g=r.g,a=r.a
 let again=0
 for(let n=0;n<900;n++){a.z=40;a.vz=0;a.air=.5;tick(g,a,null,{turn:0,gas:1,brake:0},()=>0);if(g.stunt)again++}
 if(again)fail('the cinematic armed a SECOND time during the same flight ('+again+' ticks of it). One '
  +'flight is one cinematic: a jump that re-arms itself the moment a ceiling ends it has no ceiling.')
 // ...and once the wheels are down again, the NEXT jump may have one
 a.z=0;a.vz=0;a.air=0;tick(g,a,null,{turn:0,gas:0,brake:0},()=>0)
 if(a.stuntLock)fail('landing did not clear the per-flight lock, so no later jump can ever have a '
  +'cinematic again - the feature would fire exactly once per run')
 a.z=6;a.vz=10;a.air=.3;a.hit=0;a.wet=0;a.hp=100
 tick(g,a,null,{turn:0,gas:1,brake:0},()=>0)
 if(!g.stunt)fail('after landing and taking off again at '+Math.hypot(a.vx,a.vy).toFixed(0)+' m/s with '
  +hangTime(a.vz,a.z).toFixed(2)+' s of air, no cinematic armed. The lock is meant to be per flight, '
  +'not per run.')
}

phase='sweeping the shot\'s geometry over real flights'
// ============================================================ 5. the shot's geometry
// city/third.js chase() builds the eye from cineEye(), so that function IS the cinematic's whole
// contribution to where the camera goes. Driven here over real flights, over real terrain, at every
// chase distance and height the game can produce (the chase formula spans roughly 8.7-14 m back and
// 4.45-5.4 m up for a car), and measured the way tools/camclear.mjs measures: ask ground() at the
// eye's own position, never through anything the thing being checked also uses.
const third=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
// third.js's own numbers, read from it so the two cannot drift apart in silence.
const numOf=(re,what)=>{const m=re.exec(third);if(!m)fail('city/third.js no longer declares '+what
 +', so this check cannot measure the camera against its own rules');return +m[1]}
const GROUND_CLEAR=numOf(/const GROUND_CLEAR=([\d.]+)/,'GROUND_CLEAR')
const LIFT_MAX=numOf(/GROUND_CLEAR=[\d.]+, *LIFT_MAX=([\d.]+)/,'LIFT_MAX')

// The blocking boxes near a point, out of the real chunks, cached - generate() is not cheap and this
// asks it tens of thousands of times.
const chunks=new Map
const itemsNear=(x,y)=>{
 const out=[]
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const I=Math.floor(x/48)+i,J=Math.floor(y/48)+j,key=I+','+J
  let c=chunks.get(key);if(!c){c=generate(SEED,I,J).items.filter(q=>q.block&&!q.inner&&q.type!=='span');chunks.set(key,c)}
  for(const q of c)out.push(q)
 }
 return out
}
// is a point inside a blocking item's box, the way third.js's own sweep asks it
const inBox=(x,y,z)=>itemsNear(x,y).some(q=>{
 const base=groundAt(SEED,q.x,q.y)+(q.z||0)
 return Math.abs(x-q.x)<q.w/2+.4&&Math.abs(y-q.y)<q.l/2+.4&&z<base+q.h+.3&&z>base+(q.z0||0)-.3
})
// WHAT THIS MEASURES, AND WHAT IT DELIBERATELY DOES NOT.
//
// city/third.js chase() does not use the raw eye: it sweeps the line from the car out to it, pulls in
// off the first thing in the way, lifts the eye out of a hillside and finally clamps it to 0.9 m above
// the ground under it. Those three are the camera's protections and they run AFTER the cinematic has
// moved the eye - section 7 holds that shut, by position in the file, not by hope.
//
// The first version of this check RE-IMPLEMENTED that sweep so it could assert on the final eye. Do
// not do that. It is a second copy of a geometry, and AUDIT.md already has the entry for what a second
// copy does: tools/lanes.mjs selected divider beds with its own idea of a chunk edge and reported "a
// 12.27 m hole in a divider" about a run with no gap in it at all. The mirror here duly reported the
// camera 12.4 m inside its own car and 216 placements inside buildings, both of which were the mirror
// and not the game.
//
// So this measures THE CINEMATIC'S OWN CONTRIBUTION, which is the thing this file is responsible for:
// the raw eye, before any rescue. It has to be further out than the ordinary camera's, above the
// ground on its own account, and in the clear nearly all of the time - because a shot the sweep has to
// rescue is a shot that lurches, however safe it is.
let worst={clear:Infinity},closest=Infinity,inside=0,insidePlain=0,samples=0,maxOrbit=0,minDist=Infinity
let lowPlain=Infinity,deficit=-Infinity,openAir=0
for(const o of ramps.slice(0,4)){
 for(const v of [24,32,40]){
  const r=jump(o,v)
  if(!r.armed||!r.frames.length)continue
  // every sixth tick: 1/20 s apart, which is finer than the eye and a twentieth of the work. (The
  // whole flight is still walked - this is the sample the GEOMETRY is measured on, not the flight.)
  for(let fi=0;fi<r.frames.length;fi+=6){
   const f=r.frames[fi]
   const gc=groundAt(SEED,f.x,f.y)
   for(const dist of [8.7,11.4,14]){
    for(const up of [4.45,5.4]){
     const F=stuntFrame(1,f.game,f.side,f.z)
     maxOrbit=Math.max(maxOrbit,Math.abs(F.yaw))
     // the chase camera's own eye height: the ground under the car, plus the car's height, plus `up`
     const raw=cineEye(f.x,f.y,gc+f.z+up+F.up,0,dist,F)
     const plainRaw=cineEye(f.x,f.y,gc+f.z+up,0,dist,stuntFrame(0,0,1))
     samples++
     closest=Math.min(closest,raw.dist-plainRaw.dist)
     minDist=Math.min(minDist,raw.dist)
     const clear=raw.z-groundAt(SEED,raw.x,raw.y)
     const plainClear=plainRaw.z-groundAt(SEED,plainRaw.x,plainRaw.y)
     lowPlain=Math.min(lowPlain,plainClear)
     deficit=Math.max(deficit,plainClear-clear)
     if(clear>=GROUND_CLEAR)openAir++
     if(clear<worst.clear)worst={clear,x:+raw.x.toFixed(1),y:+raw.y.toFixed(1),z:+raw.z.toFixed(1),
      dist:+raw.dist.toFixed(1),carZ:+f.z.toFixed(1),game:+f.game.toFixed(2)}
     if(inBox(raw.x,raw.y,raw.z))inside++
     if(inBox(plainRaw.x,plainRaw.y,plainRaw.z))insidePlain++
    }
   }
  }
 }
}
if(samples<1200)fail('only '+samples+' eye placements over the flights, so this proves little')
// 5a. OUTSIDE THE CAR. The cinematic may only ever push the eye further out, never closer: a shot
//     that pulled in would end up inside the car's own bodywork, which is what BUST_CLOSE exists for
//     on the arrest camera.
if(closest<-1e-9)fail('the cinematic pulls the eye '+(-closest).toFixed(2)+' m CLOSER to the car than '
 +'the ordinary chase camera. It may only ever go further out - a sedan is 4.5 m long, so an eye that '
 +'comes in ends up inside its own bodywork.')
if(minDist<4.5*.5+.6)fail('the cinematic put the eye '+minDist.toFixed(2)+' m from the car\'s centre, and '
 +'a sedan\'s nose is 2.25 m from it: that is inside its own bodywork')
// 5b. ABOVE THE GROUND ON ITS OWN. third.js has a floor clamp (want.y<gy) that WOULD rescue an eye
//     below the ground - but a cinematic that is only ever saved by the clamp is a cinematic framed by
//     the clamp: the eye gets slammed to 0.9 m and the ridge stands between you and your own car.
//     GROUND_CLEAR is third.js's own idea of too close, read out of it so the two cannot drift apart.
// (i) in the clear on its own for nearly all of the flight
if(openAir<samples*.9)fail('the cinematic eye clears third.js\'s own GROUND_CLEAR of '+GROUND_CLEAR+' m '
 +'unaided on only '+(100*openAir/samples).toFixed(1)+'% of the flight. The rest leans on the hillside '
 +'lift, and a shot that lives inside its own rescue is a shot framed by the rescue.')
// (ii) and where it does not, the hillside lift must be able to recover it - that lift is capped at
//      LIFT_MAX, and past the cap what you get instead is the floor clamp slamming the eye to 0.9 m
//      with the ridge standing between you and your own car
if(worst.clear<-LIFT_MAX*.5)fail('the cinematic put the eye '+worst.clear.toFixed(2)+' m above the '
 +'ground at ('+worst.x+', '+worst.y+'), '+worst.game+' s into the shot with the car '+worst.carZ
 +' m up - deep enough that third.js\'s hillside lift (capped at '+LIFT_MAX+' m) is being asked for '
 +'half its range. The ordinary chase camera\'s worst over the same flights is '+lowPlain.toFixed(2)+' m.')
// (iii) and per sample, the cinematic may not cost more clearance than the camera's own rescue can
//      give back. This is the one that bites when the orbit swings the eye onto rising ground.
if(deficit>LIFT_MAX)fail('at its worst the cinematic costs '+deficit.toFixed(2)+' m of ground clearance '
 +'against the ordinary chase camera at the same instant - more than third.js\'s hillside lift can give '
 +'back (LIFT_MAX '+LIFT_MAX+' m). Past that cap there is no rescue left but the floor clamp, which '
 +'slams the eye to 0.9 m and leaves the ridge between you and your own car. It asked for '+STUNT.DROP
 +' m of drop; the rest is the orbit and the extra distance swinging the eye onto higher ground.')
// 5b-ii. AND OUT OF THE BUILDINGS. third.js's sweep pulls the eye in off anything in the way, so the
//     camera the player gets is never inside a wall - but every pull-in is a lurch in the middle of
//     the shot, so the orbit has to find the open air by itself nearly all of the time, and it may not
//     be dramatically worse at it than the camera it is borrowing from.
if(inside>samples*.01)fail((100*inside/samples).toFixed(2)+'% of the cinematic\'s own eye placements are '
 +'inside a building ('+inside+' of '+samples+'), against '+(100*insidePlain/samples).toFixed(2)+'% for '
 +'the ordinary chase camera. third.js\'s sweep will haul the eye in off each of them, which is a lurch '
 +'in the middle of the shot: '+STUNT.WIDE+' of extra distance and '+(STUNT.ORBIT_MAX*57.3).toFixed(0)
 +' degrees of orbit are putting the eye into the city.')
// ...and the EXCESS over the ordinary camera, in percentage points. This used to be a ratio against
// the plain camera's count, and the ramps moved under it: city/stunts.js now places jumps by reading
// the land, the plain camera's count went to ZERO, and `insidePlain*4` degenerated into an arbitrary
// absolute number that scaled with the sample size rather than with how bad the shot was. A
// difference of rates says the thing that was meant: the orbit may cost a little more scenery than
// the camera it borrows from, not a lot.
{
 const excess=100*(inside-insidePlain)/samples
 if(excess>1)fail('the cinematic\'s orbit puts the eye inside a building '+excess.toFixed(2)+' points '
  +'more often than the ordinary chase camera over the same flights ('+(100*inside/samples).toFixed(2)
  +'% against '+(100*insidePlain/samples).toFixed(2)+'%). Every one of those is third.js hauling the '
  +'eye in mid-shot: '+STUNT.WIDE+' of extra distance and '+(STUNT.ORBIT_MAX*57.3).toFixed(0)
  +' degrees of orbit are swinging it into the city.')
}
// 5c. and the orbit has to be bounded, or a long hang swings the camera round in front of the car
if(maxOrbit>STUNT.ORBIT_MAX+1e-9)fail('the eye swung '+(maxOrbit*57.3).toFixed(0)+' degrees round the '
 +'car, past its own ORBIT_MAX of '+(STUNT.ORBIT_MAX*57.3).toFixed(0)+' - so ORBIT_MAX is not the cap '
 +'it claims to be')
// ...and an ABSOLUTE bound as well, because the line above reads the very constant it is checking: a
// mutation that set ORBIT_MAX to 9 rad swung the camera 54 degrees round the car and passed. Over
// about 45 degrees the shot is side-on - the car's own body fills the frame and the landing is behind
// it, which is the opposite of what this camera is for.
if(maxOrbit>.79)fail('the eye swings '+(maxOrbit*57.3).toFixed(0)+' degrees round the car during a real '
 +'jump. Past 45 the shot is side-on: the car\'s own body is between the camera and the ground it is '
 +'about to land on, which is the one thing the shot exists to show.')
// 5d. and the shot must actually BE a shot: no blend, no cinematic
{
 const off=stuntFrame(0,0,1),on=stuntFrame(1,.6,1)
 if(off.dist!==1||off.up!==0||off.yaw!==0||off.fov!==0)
  fail('with the blend at 0 the cinematic still moves the camera, so the ordinary chase camera is '
   +'no longer the ordinary chase camera')
 if(!(on.dist>1.1&&on.up<-.5&&Math.abs(on.yaw)>.1&&Math.abs(on.fov)>=4))
  fail('fully blended the cinematic barely moves the camera ('+JSON.stringify(on)+') - that is not a '
   +'shot, it is just slow motion')
 // and the lens has to go LONG, not wide. The chase camera is already at 83 degrees at 36 m/s;
 // widening it further while the eye pulls back 16 m leaves the car a dot in a townscape, which is
 // what the photographs of the first version showed.
 if(on.fov>0)fail('the cinematic WIDENS the lens by '+on.fov+' degrees on top of a camera that has '
  +'already pulled back '+((on.dist-1)*100).toFixed(0)+'%. That makes the car smaller exactly when it '
  +'is the subject: a stunt shot is a long lens.')
}

phase='comparing a jump with and without the cinematic'
// ============================================================ 6. the physics is untouched
// Slowing time must not change the car in GAME terms, or the landing stops being fair. main.js runs
// the same fixed 1/120 s steps, just fewer of them per real second - so the same jump, stepped the
// same number of times, has to land in exactly the same place whether a cinematic ran or not.
{
 const withCine=jump(ramps[0],32,{steps:900,hold:true})
 const without=jump(ramps[0],32,{steps:900,hold:true,extra:{stuntOK:false}})
 if(withCine.armed&&without.armed)fail('the control run armed a cinematic with g.stuntOK false')
 if(!withCine.armed)fail('the fairness comparison did not arm a cinematic, so it compares nothing')
 const d=Math.hypot(withCine.a.x-without.a.x,withCine.a.y-without.a.y)
 if(d>1e-6)fail('the same jump landed '+d.toFixed(4)+' m apart with and without the cinematic. Slow '
  +'motion must only change how many steps run per real second, never what a step does - otherwise '
  +'braking distance and spin rate change under the player in mid-air.')
 if(Math.abs(withCine.a.a-without.a.a)>1e-9)fail('the car ended the jump pointing somewhere else with '
  +'the cinematic running, so the spin rate is not the same in game terms')
}
// ...and the slow-motion profile itself: in at the start, back to full speed before the wheels touch
{
 const a=car(1,'player','sedan',0,0,0,32);a.vx=0;a.vy=32;a.vz=10.2;a.z=4.3;a.air=.1
 const g=mkG(a)
 stuntArm(g,a,true)
 let real=0,gameT=0,slowest=1,endedAt=null,ceiling=false
 const hang=g.stunt.hang
 for(let n=0;n<1200&&g.stunt;n++){
  const rate=stuntRate(g,1/60)
  slowest=Math.min(slowest,rate)
  real+=1/60;gameT+=rate/60
  if(!g.stunt){endedAt=real;ceiling=true;break}      // a ceiling fired inside stuntRate()
  g.stunt.left=Math.max(0,hang-gameT)
  g.stunt.game=gameT
  if(gameT>=hang){endedAt=real;break}
 }
 if(slowest>STUNT.RATE+1e-9||slowest<STUNT.RATE-1e-9)
  fail('the slowest the world ran was '+slowest.toFixed(3)+', not RATE='+STUNT.RATE)
 if(endedAt==null)fail('a '+hang.toFixed(2)+' s flight never finished inside the ceilings')
 if(ceiling)fail('a '+hang.toFixed(2)+' s jump - an ordinary ramp taken flat out - hit a CEILING at '
  +endedAt.toFixed(2)+' s instead of ending on its own. The ceilings are there for the car that never '
  +'lands; an ordinary jump has to finish inside them with room to spare.')
 if(endedAt>2.8)fail('a '+hang.toFixed(2)+' s jump took '+endedAt.toFixed(2)+' s of the player\'s life. '
  +'Too long is a punishment: shorten MAX_REAL or raise RATE.')
 const back=stuntRate(g,1/60)
 if(g.stunt&&back<.98)fail('time had not come back to normal by the landing ('+back.toFixed(2)+'): the '
  +'player has to point the car for the wheels touching down at full speed')
 globalThis.__profile={real:+endedAt.toFixed(2),game:+hang.toFixed(2),slowest}
}

phase='reading game.js, main.js and third.js'
// ============================================================ 7. and the game asks all of it
const game=readFileSync(new URL('../city/game.js',import.meta.url),'utf8')
const main=readFileSync(new URL('../city/main.js',import.meta.url),'utf8')
if(!/^\s*stuntArm\(this,a,true\)/m.test(game))fail('city/game.js no longer arms the cinematic at a ramp\'s '
 +'lip, so no jump can ever start one')
// (anchored to the start of a line and refusing a comment marker, because `//stuntTick(this,h)` is
//  still a match for the bare string - a mutation that commented the call out passed this check)
if(!/^\s*stuntTick\(this,h\)/m.test(game))fail('city/game.js no longer ticks the cinematic, so nothing '
 +'ends one - the slow motion would stick')
if(!/stuntRate\(g,elapsed\)/.test(main))fail('city/main.js no longer asks stuntRate() for the frame\'s '
 +'time scale, so the cinematic no longer slows anything down')
if(!/g\.stuntOK=/.test(main))fail('city/main.js no longer sets g.stuntOK, so nothing gates the '
 +'cinematic on the setting, on reduced motion, on being online or on being solo')
if(!/prefs\.crashSlow&&!prefs\.reduce&&!net\.role&&g\.players\.length===1/.test(main))
 fail('the gate on who may have slow motion at all has changed shape: it has to stay the same four '
  +'conditions the near-miss slow motion uses - the setting, reduced motion, nobody online, solo')
if(!/cineEye\(a\.x,a\.y,/.test(third))fail('city/third.js chase() no longer places the eye with '
 +'cineEye(), so everything measured in section 5 is a module the game does not use')
if(!/stuntFrame\(S\.cine/.test(third))fail('city/third.js no longer blends the shot with stuntFrame(), '
 +'so the camera either snaps into the cinematic or never enters it')
// the floor clamp and the hillside lift have to come AFTER the cinematic moves the eye, or the
// cinematic is outside the only protections the chase camera has
{
 const at=third.indexOf('cineEye(a.x,a.y,')
 const clamp=third.indexOf('const gy=this.gnd(want.x,-want.z)+.9',at)
 if(at<0||clamp<0)fail('the chase camera\'s floor clamp no longer follows cineEye() - the cinematic '
  +'would be the one camera in the game with nothing keeping it above the ground')
 if(!/S\.lift=\(S\.lift\|\|0\)\+\(Math\.min\(dip,LIFT_MAX\)/.test(third.slice(at,clamp)))
  fail('the hillside lift no longer runs between cineEye() and the floor clamp')
}

clearTimeout(watchdog)
console.log('stuntcam: armed on '+armedOn+'/'+triedOn+' of the world\'s ramps at 32 m/s and on none of '
 +KERB.length+' kerbs and crests at 30-76 mph · ends on the landing, on a crash, in water, on a wreck, '
 +'on the run ending, on the setting going off, and on both ceilings ('+STUNT.MAX_GAME+' s game / '
 +STUNT.MAX_REAL+' s real) · one cinematic per flight · '+samples+' eye placements over '
 +ramps.slice(0,4).length+' real ramps: clears the ground unaided on '+(100*openAir/samples).toFixed(0)
 +'% (worst '+worst.clear.toFixed(2)+' m, the plain chase camera\'s worst '+lowPlain.toFixed(2)+' m), '
 +'never nearer the car than '+minDist.toFixed(1)+' m, in a building on '+(100*inside/samples).toFixed(2)
 +'% against the plain camera\'s '+(100*insidePlain/samples).toFixed(2)+'%, orbit to '
 +(maxOrbit*57.3).toFixed(0)+' degrees · the same jump lands in the same place with and without it · a '
 +globalThis.__profile.game+' s flight costs the player '+globalThis.__profile.real+' s of wall clock')
