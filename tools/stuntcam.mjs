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
import {STUNT,hangTime,stuntArm,stuntTick,stuntRate,stuntFrame,cineEye,stuntWhyNot,stuntMix,stuntLand,stuntBack,
 stuntOrtho,stuntOrthoOn,stuntBlend} from '../city/stuntcam.js'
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
// THE SWEEP, widened on 2026-12-29. Jumps went from 1,131 in 2,304 chunks to 271 when Robert asked
// for them to be rare and spaced apart, so the old window found a handful and the camera sections
// below ran on FOUR of them - a sample where one unlucky hillside is a quarter of the evidence. The
// same fragility, found the same day, is written up in tools/footslope.mjs.
for(let j=-10;j<70&&ramps.length<26;j++)for(let i=-18;i<=18&&ramps.length<26;i++)
 for(const q of generate(SEED,i,j).items)if(q.type==='ramp')ramps.push(q)
const CAMERA_JUMPS=14   // how many of them the camera sections fly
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
// THE LIFT THE SHOT ASKS FOR, which is the quantity LIFT_MAX actually caps. third.js chase() does not
// look at how much clearance an eye gave up; it works out `dip` - how far the eye is BELOW
// GROUND_CLEAR - and raises the eye by min(dip, LIFT_MAX). An eye in clear air asks for nothing at all,
// whatever height it might have had instead. See the note on 5b(iii).
let worstDip=0,worstDipPlain=0,extraDip=-Infinity,worstLift=null
for(const o of ramps.slice(0,CAMERA_JUMPS)){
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
     // ...and third.js chase()'s own expression, asked of both eyes at the same instant
     const dip=Math.max(0,GROUND_CLEAR-clear),dipPlain=Math.max(0,GROUND_CLEAR-plainClear)
     worstDip=Math.max(worstDip,dip);worstDipPlain=Math.max(worstDipPlain,dipPlain)
     if(dip-dipPlain>extraDip){extraDip=dip-dipPlain;worstLift={dip:+dip.toFixed(2),
      dipPlain:+dipPlain.toFixed(2),clear:+clear.toFixed(2),plainClear:+plainClear.toFixed(2),
      x:+raw.x.toFixed(1),y:+raw.y.toFixed(1),carZ:+f.z.toFixed(1),game:+f.game.toFixed(2)}}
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
// (i) in the clear on its own for nearly all of the flight.
// 99.5%, NOT 90%, AND THE BOUND WAS RAISED ON PURPOSE (2026-12-30). The shot does not merely clear the
// ground on most of the flight - measured, it clears it on ALL of them: 100.00% of 8,586 placements
// today, 100.00% at db71e93, and 100.00% under the 1.7 m / .42 shot this one replaced. So 90% was nine
// tenths of a budget the shot has never spent a penny of, and the assertion below it that was supposed
// to cover the rest was measuring the wrong thing (see (iii)). Raised to where the shot actually lives,
// with half a percent of slack for a hillside somebody else moves - that is slack, not a budget. This
// is the assertion that now catches a greedy drop: DROP 1.3 -> 4 reads 95.78% and goes red here, and
// killing the DROP_AT fade (the historic "flat 1.7 m drop put the eye 0.64 m underground") reads
// 99.85% and goes red here. Neither was caught by anything in this section before.
if(openAir<samples*.995)fail('the cinematic eye clears third.js\'s own GROUND_CLEAR of '+GROUND_CLEAR+' m '
 +'unaided on only '+(100*openAir/samples).toFixed(2)+'% of the flight. The rest leans on the hillside '
 +'lift, and a shot that lives inside its own rescue is a shot framed by the rescue.')
// (ii) and where it does not, the hillside lift must be able to recover it - that lift is capped at
//      LIFT_MAX, and past the cap what you get instead is the floor clamp slamming the eye to 0.9 m
//      with the ridge standing between you and your own car
if(worst.clear<-LIFT_MAX*.5)fail('the cinematic put the eye '+worst.clear.toFixed(2)+' m above the '
 +'ground at ('+worst.x+', '+worst.y+'), '+worst.game+' s into the shot with the car '+worst.carZ
 +' m up - deep enough that third.js\'s hillside lift (capped at '+LIFT_MAX+' m) is being asked for '
 +'half its range. The ordinary chase camera\'s worst over the same flights is '+lowPlain.toFixed(2)+' m.')
// (iii) and the LIFT the cinematic asks third.js for, over and above what the ordinary chase camera at
//      the same instant would have asked, must stay inside what the lift can give.
//
// THIS USED TO MEASURE `deficit` - plainClear minus clear, a DIFFERENCE OF TWO CLEARANCES - against
// LIFT_MAX, and that is a category error that cost a session on 2026-12-30. LIFT_MAX does not cap
// metres of clearance given up. Read third.js chase(): it walks the line to the eye, works out
// `dip = max(0, GROUND_CLEAR - zr)`, and raises the eye by `min(dip, LIFT_MAX)`. An eye that is
// already in clear air asks the lift for NOTHING, however much lower it is than it might have been.
//
// What made that fire was the world, not the camera. The road widening (a81fcd5, ROAD_EDGE 6.6 -> 9.9)
// changed the layout of chunk 0,-10 and city/stunts.js sited a new jump at (16, -464): a hilltop at
// 8.17 m with the coastal flat at 0.01 m thirty metres downrange. The car goes 18-19 m up, the orbit
// swings the eye 11 m sideways off the flat and onto the hill, and the two eyes were 13.37 m and
// 21.51 m above the ground. `deficit` read 8.14 m and the message said "there is no rescue left" about
// a frame that needed no rescue: dip was 0.00 for both eyes, the lift was asked for nothing, and the
// cinematic's worst clearance anywhere in the sweep was 3.51 m - the SAME 3.51 m, at the same ramp, at
// the same instant, as at db71e93. The camera had not moved a centimetre. Narrowing it to the samples
// where the eye is near the ground did not save it either (7.17 m with clear still at 6.95 m): over a
// step in the ground, a difference of clearances is a measurement of the step.
//
// It is the same lesson as 5b-ii's ratio, one assertion further up, and the same as AUDIT.md's entry
// on checks pinned to the spelling of an expression: ask what the line has to be TRUE OF. It is not
// "how much clearance did the shot give up" - nobody can see clearance it did not need. It is
// "how much of the rescue does the shot spend", and the rescue is spent in metres of dip.
if(extraDip>LIFT_MAX)fail('the cinematic asks third.js for '+extraDip.toFixed(2)+' m of hillside lift '
 +'that the ordinary chase camera at the same instant did not need - more than the lift can give '
 +'(LIFT_MAX '+LIFT_MAX+' m). Past that cap there is no rescue left but the floor clamp, which slams '
 +'the eye to 0.9 m and leaves the ridge between you and your own car. Worst: '+JSON.stringify(worstLift)
 +'. It asked for '+STUNT.DROP+' m of drop; the rest is the orbit and the extra distance swinging the '
 +'eye onto higher ground.')
// 5b-ii. AND OUT OF THE BUILDINGS. third.js's sweep pulls the eye in off anything in the way, so the
//     camera the player gets is never inside a wall - but every pull-in is a lurch in the middle of
//     the shot, so the orbit has to find the open air by itself nearly all of the time, and it may not
//     be dramatically worse at it than the camera it is borrowing from.
// AGAINST THE CAMERA IT BORROWS FROM, which is what the paragraph above actually says. A flat 1%
// said the same thing while the world had 1,131 ramps in it, almost all in open country; with jumps
// rare and spaced (2026-12-29) the ones that remain are the ones the LAND makes, at the edges of
// blocks and on hillsides, and the chase camera's own rate moved with them. A ceiling that does not
// move when the thing it is compared against moves is measuring the world, not the camera. The
// absolute backstop stays, so this cannot drift upward without limit.
// AND THE RATIO IS GONE (2026-12-30), WHICH IS A CLAUSE REMOVED - SAID OUT LOUD. The line below used
// to read `inside>samples*BUILDING_MAX || inside>insidePlain*BUILDING_RATIO`, and the paragraph
// directly underneath it already explains why a ratio against the plain camera's count cannot work:
// the denominator collapses and the ratio degenerates into an arbitrary absolute number. That fix was
// only half landed - the `excess` block below was written as its replacement and the ratio was left in
// place above it, tightened from 4 to 3. Today's road widening collapsed the denominator exactly as
// predicted: the plain chase camera went from 41 placements inside a building to ONE (0.48% -> 0.01%)
// while the CINEMATIC got better, 115 -> 63 (1.34% -> 0.73%), and `insidePlain*3` meant "no more than
// three placements in 8,586". A clause that goes red when the shot improves is not a bound. What is
// left is the absolute backstop and the excess in percentage points, which is what the paragraph above
// actually says; mutation tested below.
const BUILDING_MAX=.02
if(inside>samples*BUILDING_MAX)fail((100*inside/samples).toFixed(2)+'% of the cinematic\'s own eye placements are '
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
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const soundSrc=readFileSync(new URL('../sound.js',import.meta.url),'utf8')
if(!/^\s*stuntArm\(this,a,true\)/m.test(game))fail('city/game.js no longer arms the cinematic at a ramp\'s '
 +'lip, so no jump can ever start one')
// (anchored to the start of a line and refusing a comment marker, because `//stuntTick(this,h)` is
//  still a match for the bare string - a mutation that commented the call out passed this check)
if(!/^\s*stuntTick\(this,h\)/m.test(game))fail('city/game.js no longer ticks the cinematic, so nothing '
 +'ends one - the slow motion would stick')
if(!/stuntRate\(g,elapsed\)/.test(main))fail('city/main.js no longer asks stuntRate() for the frame\'s '
 +'time scale, so the cinematic no longer slows anything down')
// WHO MAY HAVE IT, AND OFF WHICH SETTING. Three conditions are shared with the near-miss slow
// motion - reduced motion, nobody online, one player - and they have to stay shared, because they
// are about whether slowing time down is safe at all rather than about this feature.
if(!/!prefs\.reduce&&!net\.role&&g\.players\.length===1/.test(main))
 fail('the three conditions both kinds of slow motion share - reduced motion, nobody online, solo - '
  +'are no longer in city/main.js in one piece, so the cinematic may now fire in co-op, online, or '
  +'for somebody who has asked the system for less motion')
// ...but the SETTING is its own. It used to read prefs.crashSlow, whose label in index.html is "Near
// miss slow motion (solo)" - so a player who turned off the thing that happens TO them in traffic
// also silently lost a reward for doing something well. Robert found that.
{
 const m=/g\.stuntOK=([^\n]*)/.exec(main)
 if(!m)fail('city/main.js no longer sets g.stuntOK, so nothing gates the cinematic on the setting, '
  +'on reduced motion, on being online or on being solo')
 if(!/\bprefs\.stuntSlow\b/.test(m[1]))fail('g.stuntOK is not gated on prefs.stuntSlow - it reads '
  +'"'+m[1].trim()+'". The stunt cinematic has to have its own setting.')
 if(/\bprefs\.crashSlow\b/.test(m[1]))fail('g.stuntOK still reads prefs.crashSlow ("'+m[1].trim()
  +'"), so turning off NEAR MISS slow motion still turns off the stunt cinematic as well')
}
if(!/const soloSlow=prefs\.crashSlow/.test(main))fail('the NEAR MISS slow motion no longer reads '
 +'prefs.crashSlow, so splitting the two settings has taken the old one away from the feature it '
 +'belongs to')
// ...and the setting has to exist, default ON, and be SAVED. The save list is the easy one to miss:
// without it the box ticks, the setting works for the rest of the session, and is gone on reload.
if(!/<input id="stuntSlow"[^>]*type="checkbox"/.test(html)||!/for="stuntSlow"/.test(html))
 fail('index.html has no labelled "stuntSlow" checkbox, so there is nothing for a player to turn off')
if(!/\bstuntSlow:true\b/.test(main))fail('prefs.stuntSlow does not default to true in city/main.js. '
 +'A reward feature that is off until you find the box is a feature nobody finds.')
{
 const lists=[...main.matchAll(/for\(let k of \[([^\]]*)\]\)/g)].map(m=>m[1])
 const list=lists.find(l=>/'crashSlow'/.test(l))
 if(!list)fail('city/main.js no longer has the list that wires each settings checkbox to prefs and '
  +'saves it, so this cannot tell whether the new setting is saved')
 if(!/'stuntSlow'/.test(list))fail('"stuntSlow" is missing from the list in city/main.js that wires a '
  +'settings box to prefs and calls save(). The box would tick, the setting would work for the rest '
  +'of the session, and be gone on the next reload.')
}
if(!/cineEye\(a\.x,a\.y,/.test(third))fail('city/third.js chase() no longer places the eye with '
 +'cineEye(), so everything measured in section 5 is a module the game does not use')
if(!/stuntFrame\(S\.cine/.test(third))fail('city/third.js no longer blends the shot with stuntFrame(), '
 +'so the camera either snaps into the cinematic or never enters it')
if(!/stuntBack\(g\)/.test(third))fail('city/third.js no longer asks stuntBack() how fast to bring the '
 +'shot back, so a landing no longer closes it - the wide low long-lens shot would ease away over a '
 +'second and a half whatever had happened, which is the "it ends by simply being over" this feature '
 +'was told off for')
if(!/^\s*audio\.duck\(stuntMix\(g\)\)/m.test(main))fail('city/main.js no longer hands sound.js the '
 +'cinematic\'s mix, so the world does not duck, does not filter and does not punch back on the '
 +'landing. (Anchored to the start of a line: "//audio.duck(stuntMix(g))" matches the bare string.)')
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

phase='building a recording audio context'
// ============================================================ 8. THE MIX
// Robert's brief was never only the camera. The agent that built the cinematic said so itself: "GTA's
// version ducks the music, drops a filter over it and punches back in on the landing. That is most of
// why theirs reads as 'the game is doing something for you' rather than 'the game got slow'."
//
// So the world's own sound - the weather, the tyres, the traffic, the radio, the city, the surf - goes
// through a bus that comes down and has a lowpass closed over it for the length of the flight, and
// punches back through normal on the landing. The engine is NOT on that bus.
//
// The thing this section is really for is the same thing the rest of the file is for: a stuck duck is
// the audio twin of a stuck slow motion. So every exit the cinematic has is driven here, and after
// each one the mix is asked what it will be a second later with NOTHING calling duck() at all.
//
// WHAT THE STUB BELOW IS AND IS NOT. It is not a model of the browser's audio engine and it decides
// nothing that city/stuntcam.js or sound.js decides - it records what sound.js schedules on each
// AudioParam and replays the automation by the Web Audio rules, which is the only part this check
// needs. (AUDIT.md, "mirroring the camera's protections in a check invents faults that are not
// there": the thing you must never re-implement is a DECISION the code under test makes. A platform's
// own automation curve is not one.) The real envelope is sampled off the running page as well, and
// both sets of numbers are quoted in the report.
const made=[]
const param=v=>({value:v,ev:[],
 setValueAtTime(x,t){this.ev.push({k:'set',v:x,t});return this},
 linearRampToValueAtTime(x,t){this.ev.push({k:'lin',v:x,t});return this},
 exponentialRampToValueAtTime(x,t){this.ev.push({k:'exp',v:x,t});return this},
 setTargetAtTime(x,t,c){this.ev.push({k:'tgt',v:x,t,c});return this},
 cancelScheduledValues(t){this.ev=this.ev.filter(e=>e.t<t);return this}})
const node=(kind,extra)=>{const n={kind,outs:[],connect(x){n.outs.push(x);return x},disconnect(){}}
 Object.assign(n,extra);made.push(n);return n}
// The value an AudioParam's automation gives at time t: a setTarget runs until the next event, a
// linear ramp interpolates from the value at the previous one.
function curve(p,t){
 const ev=[...p.ev].sort((a,b)=>a.t-b.t)
 let cur=p.value,curT=null
 for(let i=0;i<ev.length;i++){
  const e=ev[i]
  if(e.t>t){
   if(e.k==='lin'&&curT!=null&&e.t>curT)return cur+(e.v-cur)*Math.max(0,Math.min(1,(t-curT)/(e.t-curT)))
   return cur
  }
  if(e.k==='tgt'){
   const nxt=ev[i+1],end=nxt&&nxt.t<t?nxt.t:t
   cur=e.v+(cur-e.v)*Math.exp(-(end-e.t)/e.c);curT=end
   if(!(nxt&&nxt.t<t))return cur
   continue
  }
  cur=e.v;curT=e.t
 }
 return cur
}
class FakeCtx{
 constructor(){this.now=0;this.sampleRate=8000;this.state='running';this.destination=node('dest')}
 get currentTime(){return this.now}
 resume(){return Promise.resolve()}
 createGain(){return node('gain',{gain:param(1)})}
 createBiquadFilter(){return node('filter',{type:'',frequency:param(350),Q:param(1),detune:param(0)})}
 createDynamicsCompressor(){return node('comp',{threshold:param(-24),knee:param(30),ratio:param(12),
  attack:param(.003),release:param(.25)})}
 createDelay(){return node('delay',{delayTime:param(0)})}
 createStereoPanner(){return node('pan',{pan:param(0)})}
 createOscillator(){return node('osc',{type:'',frequency:param(440),detune:param(0),start(){},stop(){}})}
 createBufferSource(){return node('src',{buffer:null,loop:false,playbackRate:param(1),start(){},stop(){}})}
 createBuffer(ch,len,rate){return {length:len,sampleRate:rate,getChannelData:()=>new Float32Array(len)}}
}
globalThis.AudioContext=globalThis.window.AudioContext=FakeCtx
const {AudioRig}=await import('../sound.js')
const newRig=()=>{const r=new AudioRig();r.init()
 if(!r.ctx||!r.bus||!r.veil)fail('sound.js built no world bus (this.bus / this.veil), so there is '
  +'nothing for the cinematic to duck and the mix cannot do anything on a jump')
 r.volume(true);return r}

phase='reading the audio graph the game builds'
// 8a. THE ROUTING, asked of the real graph rather than grepped for. Three separate claims:
//     the mute button is ABOVE the duck, the ENGINE is outside it, and the world is inside it.
{
 const r=newRig(),ac=r.ctx
 const reaches=(from,to,avoid)=>{
  const seen=new Set(),stack=[from]
  while(stack.length){
   const n=stack.pop()
   if(n===to)return true
   if(!n||seen.has(n))continue
   seen.add(n)
   if(n===avoid)continue
   for(const o of n.outs||[])stack.push(o)
  }
  return false
 }
 if(!reaches(r.bus,r.master))fail('the ducked world bus does not reach master at all, so nothing on it '
  +'is audible')
 if(reaches(r.master,r.bus))fail('master feeds INTO the duck, so the mute button is underneath the '
  +'cinematic rather than over it')
 if(reaches(r.bus,ac.destination,r.master))fail('the world bus reaches the speakers on a path that '
  +'skips master, so the mute button would not silence it')
 if(!reaches(r.motor,r.master,r.bus))fail('the ENGINE is on the ducked bus. You are still in the car: '
  +'the world steps back, the car does not. Ducking the engine makes a jump sound like the sound card '
  +'gave up.')
 for(const [what,v] of [['the wind',r.wind],['the environment air',r.air],['the rain',r.rain],
  ['the surf',r.surf],['the tyres',r.tires],['the road grit',r.grit],['the skid',r.skid],
  ['the turbo spool',r.spool]])
  if(reaches(v.v,r.master,r.bus))fail(what+' reaches the mix on a path that skips the duck, so it '
   +'stays at full volume straight through the cinematic')
 if(reaches(r.neighbours[0].gain,r.master,r.bus))fail('a passing car reaches the mix on a path that '
  +'skips the duck')
 // and every one-shot - fx() and the notes city/main.js plays through audio.bus - has to be on it too,
 // because the radio, the siren, the wildlife and the music are the loudest things in the world
 if(!/connect\(pan\)\.connect\(this\.bus\)/.test(soundSrc))fail('sound.js fx() no longer goes through '
  +'the world bus, so every stone, flyby, thump and gear change plays at full volume over the duck')
 // (comments stripped first: the sentence above that line in main.js says the words "audio.bus", and
 //  a mutation that routed the notes back to master left the check green on the strength of the
 //  comment. AUDIT.md has the entry - "a name check that reads the TEXT cannot tell drawing from
 //  mentioning".)
 if(!/\.connect\(audio\.bus/.test(main.replace(/^[ \t]*\/\/.*$/mg,'')))
  fail('city/main.js no longer plays its notes through audio.bus, so the radio, the chase music, the '
   +'siren, the wildlife and the thunder are all outside the duck - which is most of what there is '
   +'to duck')
}

phase='driving the mix over real flights, every exit'
// 8b. THE ENVELOPE, over the real physics, through every exit the cinematic has.
// Driven exactly as city/main.js drives it: stuntMix(g) handed to duck() once per RENDERED frame -
// sixty a second of the player's life, not once per physics step - on a clock running at the rate the
// cinematic is holding the world to.
// `stop` cuts the mix off the instant the cinematic ends - one last duck() on the release and then
// nothing at all, which is what a player gets when the menu opens, the tab goes to the background or
// the frame loop simply hiccups. That is the state in which a duck would STICK, and it is the only
// state in which the tail below proves anything: driven continuously, a mix that never terminates its
// own release gets quietly corrected by the next frame's target and the check sees nothing.
function mixRun(o,v,opts={}){
 const r=newRig(),ac=r.ctx
 let real=0,nextFrame=0,armed=false,done=false,shakeOnEnd=null,cut=null
 const trace=[]
 const res=jump(o,v,{...opts,hold:true,steps:opts.steps||1200,onTick:(a,g,n)=>{
  if(opts.onTick)opts.onTick(a,g,n)
  if(g.stunt)armed=true
  if(armed&&!g.stunt&&!done){done=true;shakeOnEnd=g.shake||0}
  // one cinematic per run: this section is about what ONE of them does to the mix, and a second
  // arming off a crest in the tail would be measuring two overlapping envelopes as one.
  if(done)g.stuntOK=false
  real+=H/(g.stunt?STUNT.RATE:1)
  if(cut!=null)return
  if(real>=nextFrame){
   nextFrame=real+1/60;ac.now=real
   r.duck(stuntMix(g))
   trace.push({t:real,k:g.stunt?1:0,gain:curve(r.bus.gain,real),hz:curve(r.veil.frequency,real)})
   if(opts.stop&&done)cut=real
  }
 }})
 // ...and then well over a second of the player's life with NOTHING calling duck() at all.
 const from=cut??real,after=[]
 for(let i=1;i<=70;i++){const t=from+i*.02;after.push({t,gain:curve(r.bus.gain,t),hz:curve(r.veil.frequency,t)})}
 return {...res,rig:r,trace,after,real,cut,shakeOnEnd}
}
const EXITS=[
 ['the landing',{},true],
 ['a crash',{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)a.hit=.2}},false],
 ['the water',{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)a.wet=.5}},false],
 ['being wrecked',{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)a.hp=0}},false],
 ['the run ending',{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)g.end='Busted'}},false],
 ['the setting going off',{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)g.stuntOK=false}},false],
 ['a ceiling',{onTick:(a,g)=>{if(a.air>0&&g.stunt){a.z=40;a.vz=0;a.air=.5}}},false],
]
let envelope=null,kicks=[]
for(const [what,opts,earnsPunch] of EXITS){
 const run=mixRun(ramps[0],30,opts)
 if(!run.armed)fail('the "'+what+'" run never armed a cinematic, so it measured nothing')
 if(!run.trace.some(f=>f.k))fail('the "'+what+'" run armed a cinematic and the mix was never told: no '
  +'frame of it had the duck on')
 const quiet=run.trace.filter(f=>f.k)
 if(quiet.length<20)fail('only '+quiet.length+' frames of the "'+what+'" flight had the mix driven, '
  +'so this proves little about the envelope')
 const deepest=Math.min(...quiet.map(f=>f.gain)),closed=Math.min(...quiet.map(f=>f.hz))
 // (i) it has to be a DUCK and a FILTER, not a trim. Absolute bars with reasons, because a bar read
 //     off STUNT.DUCK would move wherever somebody moved the constant (AUDIT.md: "a check that reads
 //     its own threshold can only catch the code moving away from the threshold").
 if(deepest>.5)fail('on the "'+what+'" flight the world only came down to '+deepest.toFixed(2)+' of '
  +'its level. A duck you cannot hear is not a duck: what makes GTA\'s read is the world stepping '
  +'right back and leaving you with the car, and half a step is just a quieter game.')
 if(closed>2500)fail('on the "'+what+'" flight the lowpass only closed to '+closed.toFixed(0)+' Hz, '
  +'which leaves the whole top of the mix where it was. The filter is the difference between "quieter" '
  +'and "somewhere else" - that is the half of this the brief named.')
 // (ii) NOT OTHERWISE. Nothing may be ducked before the cinematic arms.
 const firstOn=run.trace.findIndex(f=>f.k)
 for(const f of run.trace.slice(0,firstOn))
  if(f.gain<.999||f.hz<15000)fail('on the "'+what+'" run the mix was already ducked '+f.t.toFixed(2)
   +' s before anything armed (gain '+f.gain.toFixed(3)+', filter '+f.hz.toFixed(0)+' Hz). The duck '
   +'arms with the cinematic and at no other time.')
 // (iii) it RELEASES. A fifth of a second after the cinematic ended the world is back.
 const lastOn=run.trace.map(f=>f.k).lastIndexOf(1),endT=run.trace[lastOn].t
 const back=run.trace.filter(f=>f.t>endT+.25)
 if(!back.length)fail('the "'+what+'" run stopped driving the mix before the release could be measured')
 for(const f of back)
  if(f.gain<.9||f.hz<12000)fail('a quarter of a second after "'+what+'" ended the cinematic the world '
   +'is still at '+f.gain.toFixed(2)+' with a '+f.hz.toFixed(0)+' Hz lid on it. Every exit has to hand '
   +'the mix back, not just the landing.')
 // (iv) THE RELEASE HAS TO BE SELF-TERMINATING, and the punch has to be earned. Both measured on the
 //      same flight driven again with the mix CUT OFF at the release - one last call and then
 //      nothing, the way a menu opening or a backgrounded tab leaves it.
 const cut=mixRun(ramps[0],30,{...opts,stop:true})
 if(cut.cut==null)fail('the cut-off "'+what+'" run never reached its release, so nothing was measured '
  +'about what the mix does when the frames stop')
 const peak=Math.max(...cut.after.map(f=>f.gain))
 if(earnsPunch&&peak<1.05)fail('the landing brought the mix back to '+peak.toFixed(3)+' and no '
  +'further. Coming back to exactly normal is the mix stopping, not the mix returning - the punch '
  +'through normal is most of why this reads as the game doing something for you.')
 if(!earnsPunch&&peak>1.01)fail('"'+what+'" punched the mix '+peak.toFixed(3)+' above normal. Only a '
  +'landing earns that: punching back after a crash or a trip into the sea is the game applauding you '
  +'for crashing.')
 for(const f of cut.after.filter(f=>f.t>cut.cut+.6))
  if(Math.abs(f.gain-1)>.01||f.hz<15000)fail((f.t-cut.cut).toFixed(2)+' s after the last duck() call '
   +'of the "'+what+'" run - nothing driving the mix at all, which is what a menu opening or a '
   +'backgrounded tab looks like - the world bus is at '+f.gain.toFixed(3)+' with the filter at '
   +f.hz.toFixed(0)+' Hz. THIS IS THE ONE THAT MATTERS: a mix left ducked is the audio twin of a slow '
   +'motion that sticks, and unlike the gain target it does not fix itself on the next frame. Every '
   +'release has to end at an absolute value, not at a target something else has to keep writing.')
 kicks.push([what,run.shakeOnEnd,earnsPunch])
 if(earnsPunch)envelope={what,deepest,closed,peak,endT,trace:run.trace,cut}
}
if(!envelope)fail('the landing run did not produce an envelope to report')

phase='the mix with no cinematic, and under the mute button'
// 8c. AND NOT OTHERWISE - a jump too slow to qualify, and the setting turned off, must never touch it
for(const [what,v,extra] of [['a 12 m/s run over the same ramp',12,{}],
 ['a 32 m/s run with the setting off',32,{stuntOK:false}]]){
 const run=mixRun(ramps[0],v,{extra})
 if(run.armed)fail(what+' armed a cinematic, so it tests nothing about the mix being left alone')
 for(const f of run.trace.concat(run.after))
  if(Math.abs(f.gain-1)>1e-6||f.hz<15000)fail(what+' ducked the world anyway (gain '+f.gain.toFixed(3)
   +', filter '+f.hz.toFixed(0)+' Hz) - the setting and the gates have to govern the sound exactly as '
   +'they govern the camera')
}
// 8d. THE MUTE BUTTON STILL WINS, and the duck never reaches for its control
{
 const r=newRig()
 r.ctx.now=0;r.duck(stuntMix({stunt:{}}))
 r.ctx.now=.3
 if(curve(r.bus.gain,.3)>.5)fail('the duck did not take hold at all, so this cannot test the mute')
 const before=r.master.gain.ev.length
 r.volume(false)
 if(r.master.gain.ev.length<=before)fail('volume(false) no longer takes master to silence')
 if(Math.abs(curve(r.bus.gain,.31)-1)>.01||curve(r.veil.frequency,.31)<15000)
  fail('turning the sound off mid-cinematic left the world bus ducked at '+curve(r.bus.gain,.31).toFixed(3)
   +' with the filter at '+curve(r.veil.frequency,.31).toFixed(0)+' Hz. The duck is not a sound of its '
   +'own and update() is not called while the game is muted or paused, so it has to go flat here.')
 // the duck must never write master.gain: that is the mute button's own control, and automation
 // scheduled on it by this feature could fight the mute or outlive it
 const r2=newRig(),evs=r2.master.gain.ev.length
 r2.ctx.now=0;r2.duck(stuntMix({stunt:{}}))
 r2.ctx.now=1;r2.duck(stuntMix({stunt:null,stuntOver:{landed:true,v0:34,hang:1.5}}))
 if(r2.master.gain.ev.length!==evs)fail('duck() schedules automation on master.gain, which belongs to '
  +'the mute button. A duck that writes there can fight the mute or outlive it.')
 // ...and coming back from a mute must not fire a landing punch at a moment nothing landed
 const r3=newRig()
 r3.ctx.now=0;r3.duck(stuntMix({stunt:{}}))
 r3.volume(false);r3.volume(true)
 r3.ctx.now=1;r3.duck(stuntMix({stunt:null,stuntOver:{landed:true,v0:34,hang:1.5}}))
 const peak=Math.max(...Array.from({length:60},(_,i)=>curve(r3.bus.gain,1+i*.01)))
 if(peak>1.01)fail('muting during a cinematic and coming back after it ended punched the mix '
  +peak.toFixed(3)+' above normal - a landing noise at a moment nothing landed')
 // ...and the mix has to come back from a PARTIAL release as well. A depth that falls without ever
 // crossing the halfway mark fires no landing edge, so the only thing that can bring it back is the
 // target being written every frame out of the game's state. Nothing hands duck() a fractional depth
 // today - stuntMix() is 1 or 0 - but the day somebody eases it, a release that is only ever an EDGE
 // becomes a duck that sticks half on, and nothing else here would say so.
 const r4=newRig()
 r4.ctx.now=0;r4.duck({k:.4,gain:.7,hz:3000,top:1,hold:.3})
 r4.ctx.now=.5;r4.duck({k:0,gain:1,hz:19000,top:1,hold:.3})
 const rest=curve(r4.bus.gain,1.5),restHz=curve(r4.veil.frequency,1.5)
 if(Math.abs(rest-1)>.01||restHz<15000)fail('a duck that was only part way on when it was released is '
  +'still at '+rest.toFixed(3)+' with the filter at '+restHz.toFixed(0)+' Hz a second later. duck() '
  +'has to write the resting target every frame, not only on the frame the depth crosses the halfway '
  +'mark - otherwise a release that misses the edge is a mix that stays half ducked for ever.')
}
// 8e. and the identity, directly: with nothing running stuntMix() has to change nothing at all
{
 const off=stuntMix({stunt:null,stuntOver:null})
 if(off.k!==0||off.gain!==1||off.top!==1||off.punch!==0)fail('with no cinematic running stuntMix() '
  +'still moves the mix ('+JSON.stringify(off)+'), so the world would be ducked for the whole game')
 if(off.hz<15000)fail('with no cinematic running stuntMix() leaves a '+off.hz+' Hz lid over the entire '
  +'game - a lowpass at rest is a lowpass nobody asked for')
 const on=stuntMix({stunt:{},stuntOver:null})
 if(!(on.gain<.5&&on.hz<2500))fail('fully ducked the world is at '+on.gain.toFixed(2)+' with a '+on.hz
  +' Hz lid - that is a trim, not the world stepping back')
 if(on.top!==1||on.punch!==0)fail('stuntMix() offers a punch while the cinematic is still running, so '
  +'a frame hiccup could fire it in mid-air')
}

phase='the landing punctuation'
// ============================================================ 9. THE LANDING LANDS
// "It ends by simply being over. A short shake plus a snap back to the normal FOV on touchdown would
// close it." Both are measured here. (The shake numbers come out of section 8's runs: in the real
// game city/game.js has already awarded the ordinary Big air shake of .16 earlier in the same step
// and this is a max() over it, so what is measured on a bare game object is the cinematic's own
// contribution, which is the thing this file is responsible for.)
for(const [what,shake,earnsPunch] of kicks){
 if(earnsPunch){
  if(!(shake>.17))fail('a stunt landing kicked the camera by '+Number(shake).toFixed(3)+'. An ordinary '
   +'Big air landing already shakes it by .16, so anything at or under that adds nothing a player can '
   +'tell apart from a jump with no cinematic at all - which is the "it ends by simply being over".')
  if(shake>.82)fail('a stunt landing kicked the camera by '+Number(shake).toFixed(2)+', which is what '
   +'the heaviest crash in the game gets. A reward must not feel like a wreck.')
 }else if(shake)fail('"'+what+'" kicked the camera by '+Number(shake).toFixed(3)+'. Only a landing is '
  +'punctuated: shaking the camera because you went into the sea is the game applauding a crash.')
}
// --- and the shot comes BACK fast on a landing, slowly on everything else ---------------------------
{
 const landed={stuntOver:{landed:true}},other={stuntOver:{landed:false}}
 if(stuntBack(other)!==stuntBack({})||stuntBack(other)!==stuntBack({stuntOver:null}))
  fail('stuntBack() treats "no cinematic has ever ended" differently from an ordinary ending')
 if(!(stuntBack(landed)>stuntBack(other)*2.5))fail('the shot comes back at '+stuntBack(landed)
  +' blend/s after a landing against '+stuntBack(other)+' after everything else. That is not a snap, '
  +'it is the same fade with a different name.')
 // absolute bars, because the line above reads both constants and would move with them
 const secs=k=>Math.log(1/.003)/k
 if(secs(stuntBack(landed))>.7)fail('a landing takes '+secs(stuntBack(landed)).toFixed(2)+' s to '
  +'unwind the lens, the width and the drop. The touchdown is the end of the story: past about three '
  +'quarters of a second the shot is still coming apart long after the interesting part finished, '
  +'which is exactly the ending this was told off for.')
 if(secs(stuntBack(other))<.9)fail('every OTHER ending now snaps the shot back too ('
  +secs(stuntBack(other)).toFixed(2)+' s). A crash is not a punctuation mark - there the camera should '
  +'hand the car back quietly rather than applaud.')
}
// --- and the punctuation is EARNED, in proportion to the jump ---------------------------------------
{
 if(stuntLand(null)!==0)fail('stuntLand() punctuates a cinematic that never happened')
 if(stuntLand({landed:false,v0:42,hang:1.8})!==0)fail('stuntLand() punctuates an ending that was not a '
  +'landing, so a crash would get the shake and the punch')
 const weak=stuntLand({landed:true,v0:STUNT.V,hang:STUNT.HANG})
 const strong=stuntLand({landed:true,v0:42,hang:1.8})
 if(!(strong>weak))fail('a 42 m/s jump with 1.8 s of air lands no harder ('+strong.toFixed(2)+') than '
  +'one scraping the gate ('+weak.toFixed(2)+'), so the punctuation says nothing about the jump')
 if(weak<=0||strong>1)fail('stuntLand() left the 0..1 it is documented to return: '+weak+' to '+strong)
}

phase='the orthographic views - the shot in the view most people play in'
// ============================================================ 10. THE FOUR ORTHOGRAPHIC VIEWS
//
// EVERYTHING ABOVE THIS LINE WAS TRUE AND THE FEATURE WAS STILL INVISIBLE TO MOST PLAYERS.
//
// city/main.js calls third.js chase() only for a view with `behind` set, which is Behind and Cockpit -
// two of the six. prefs.view DEFAULTS TO 0, which is Chase, and Chase, Close, Wide and Overhead all go
// to third.js drive(), an ORTHOGRAPHIC camera. Every move section 5 measures - the dolly out, the
// drop, the orbit, the long lens - is either meaningless to one (sliding an orthographic eye along its
// own line of sight moves nothing at all; it has no field of view) or forbidden (its direction is
// pinned to the isometric axes the sprites, the minimap and the mouse all share). So the slow motion
// ran, the duck ran, and the CAMERA DID NOTHING on a default install.
//
// Nothing here could have said so. Section 5 sweeps cineEye() over real flights and section 7 checks
// that chase() calls it - both perfectly true of a game where three quarters of the views get no shot.
// THIS SECTION IS THE ASSERTION THAT WOULD HAVE CAUGHT IT: the view prefs.view defaults to has to get
// a cinematic of its own, it has to be bounded, it has to end on the landing, and it has to be the
// view's and not the game's.
const scene=readFileSync(new URL('../city/scene.js',import.meta.url),'utf8')

// 10a. WHICH VIEWS NEED ONE, read off the game rather than assumed -----------------------------------
let orthoViews=0,behindViews=0,defaultIsOrtho=false
{
 const m=/export const POVS=\[([^\]]*)\]/.exec(scene)
 if(!m)fail('city/scene.js no longer declares POVS, so this check cannot tell which views are drawn by '
  +'the orthographic path and which by chase()')
 const povs=m[1].split('},{')
 orthoViews=povs.filter(p=>!/behind:/.test(p)).length
 behindViews=povs.length-orthoViews
 if(orthoViews<1)fail('no view in POVS is drawn by the orthographic path any more, so this section has '
  +'nothing to check - if that is true the whole of drive() is dead code')
 const dv=/\bprefs=\{[^\n]*?\bview:(\d+)/.exec(main)
 if(!dv)fail('city/main.js no longer gives prefs.view a default, so this cannot tell which view a '
  +'player who has changed nothing is actually in')
 defaultIsOrtho=!/behind:/.test(povs[+dv[1]]||'behind:')
 if(!defaultIsOrtho)fail('prefs.view defaults to '+dv[1]+', which is a `behind` view - if that is '
  +'deliberate this check needs rewriting, but it has always been 0 (Chase) and Chase is orthographic')
 // ...and that the ortho views really do go to drive() while only `behind` goes to chase()
 if(!/behind&&v\.q\.car&&!v\.q\.out\)third\.chase\(/.test(main)||!/else if\(r3\)third\.drive\(/.test(main))
  fail('city/main.js no longer sends `behind` views to chase() and the rest to drive(), so this check '
   +'can no longer tell which code path the default view takes')
}
// 10b. AND THE ORTHO PATH ASKS FOR THE SHOT, AND APPLIES IT ------------------------------------------
// "a module nothing asks is a feature that does not exist" - section 7's rule, applied to the path
// that had nothing asking.
{
 const at=third.indexOf(' drive(g,view,cam2,t){')
 const end=third.indexOf(' chase(g,view,q,t,zoom=1){')
 if(at<0||end<at)fail('city/third.js no longer has drive() ahead of chase(), so this cannot read the '
  +'orthographic camera path at all')
 // COMMENTS STRIPPED FIRST. drive()'s own comment says the words "stuntOrtho()", and a mutation that
 // renamed the real call left every presence check below green on the strength of that sentence - the
 // same trap this file already records for city/main.js's audio.bus: a name check that reads the TEXT
 // cannot tell doing from mentioning.
 const d=third.slice(at,end).replace(/^[ \t]*\/\/.*$/mg,'')
 for(const [re,what] of [[/stuntOrtho\(/,'stuntOrtho() for the shot itself'],
  [/stuntOrthoOn\(/,'stuntOrthoOn() to ask whether THIS view\'s car is the one in the air'],
  [/stuntBlend\(/,'stuntBlend() to ease the shot in and out'],
  [/stuntBack\(g\)/,'stuntBack() for how fast to bring it back']])
  if(!re.test(d))fail('city/third.js drive() does not call '+what+'. The four orthographic views - '
   +'including the one prefs.view defaults to - would get the slow motion and the duck with no camera '
   +'move at all, which is the gap this section exists to close.')
 // the frustum has to be built off the cinematic's numbers, not straight off the painter's camera.
 // This is the one that fails on the OLD build: drive() used to read cam2.ox and cam2.s directly.
 if(/cam\.left=-\(cam2\.ox/.test(d)||/cam\.top=\(cam2\.oy/.test(d))
  fail('drive() still builds its frustum straight off cam2.ox/cam2.oy, so the drift moves nothing: the '
   +'cinematic would be computed and thrown away')
 if(!/\*\s*CINE\.zoom/.test(d))fail('nothing in drive() multiplies the scale by the cinematic\'s zoom, '
  +'so the frame never opens')
 if(!/CINE\.dx/.test(d)||!/CINE\.dy/.test(d))fail('nothing in drive() uses the cinematic\'s drift, so '
  +'the car never moves back in frame and the landing never comes into it')
 // ...and it has to hand over THIS VIEW'S pixels and THIS VIEW'S scale. Everything else in this
 // section drives stuntOrtho() directly, so nothing else here can see what the renderer passes it: a
 // call handed the whole canvas, or a scale of 1, would cap the drift against a frame that does not
 // exist and every assertion below would still be green. (It was: a mutation passing `1` for the
 // scale passed the entire check.)
 if(!/stuntOrtho\([^)]*\bview\.w\b[^)]*\bview\.h\b[^)]*\bcam2\.s\b\)/.test(d))
  fail('drive() does not hand stuntOrtho() this view\'s own width, height and scale (view.w, view.h, '
   +'cam2.s, in that order). The cap that keeps the car inside its own picture is worked out from '
   +'those three, so a call given anything else is capped against a frame nobody is looking at - and '
   +'in split screen that is the difference between a nudge and the car leaving the bottom of its '
   +'quarter of the screen.')
 // ...and the blend has to be kept PER VIEW. Read the variable the code actually assigns, so this
 // cannot be fooled by what it is called: AUDIT.md's "a cache with one slot and two callers" cost
 // 58 ms of a 77 ms frame and was invisible to every check because all of them had one player.
 const asg=/([A-Za-z_$][\w$.]*)\s*=\s*stuntBlend\(/.exec(d)
 if(!asg)fail('nothing in drive() assigns the result of stuntBlend(), so the shot cannot ease in or out')
 const holder=asg[1].split('.')[0]
 if(!new RegExp(holder.replace(/\$/g,'\\$')+'\\s*(\\[i\\]|=[^\\n]*\\[i\\])').test(d))
  fail('drive() keeps the orthographic cinematic\'s blend in `'+holder+'`, which is not indexed by the '
   +'view anywhere in the method. Four players in four ortho views would share one blend, so one '
   +'player\'s jump would move everybody\'s camera - which is this.ortho[i], far()\'s meshes and '
   +'this.reachV[i] all over again.')
 // and the same number eases the shot in on both paths, or they quietly part company
 const up=/dt\*\(cineOn\?([\d.]+):stuntBack\(g\)\)/.exec(third)
 if(!up)fail('city/third.js chase() no longer eases the perspective shot in at a rate this can read, '
  +'so the two presentations cannot be held to the same one')
 if(+up[1]!==STUNT.EASE_UP)fail('chase() eases its shot in at '+up[1]+' blend/s and the orthographic '
  +'path at STUNT.EASE_UP = '+STUNT.EASE_UP+'. Same state machine, same state, two different speeds of '
  +'arrival: switching camera mid-jump would change the timing of the shot.')
}
// 10c. THE IDENTITY, AND THAT IT IS A SHOT AT ALL ----------------------------------------------------
// THE VIEWS, as city/third.js drive() hands them over: canvas pixels and pixels-per-metre, never a
// frame size worked out here. All four measured off the running game with tools/stuntshots.mjs, which
// prints the frustum and the scale on every photographed frame:
//   apex       Chase, one player, at the top of a 38 m/s jump - THE DEFAULT INSTALL (24.4 m of
//              smaller half-extent, scene.js's own height and speed zoom-outs already applied)
//   rest       the same view with the car on the ground (18.9 m)
//   quarter    one of four split-screen views in the same window (16.1 m)
//   letterbox  TWO players: the full width of the window and HALF its height (15.0 m). This is the
//              one a cap taken off the WIDTH gets wrong - 640 px of half-width over 178 of half-height.
const VIEWS={
 apex:     {w:1280,h:713,s:14.62},
 rest:     {w:1280,h:713,s:18.84},
 quarter:  {w:640, h:356,s:11.03},
 letterbox:{w:1280,h:356,s:11.87},
}
// what the frame REALLY is, measured here rather than taken from what the function was handed - a
// check that asks the code under test how big its own frame was cannot catch the code measuring the
// wrong one. (The mutation that proved this: the renderer passing the view's width.)
const halfOf=V=>Math.min(V.w,V.h)/2/V.s
const shot=(e,vx,vy,V)=>stuntOrtho(e,vx,vy,V.w,V.h,V.s)
{
 const R=VIEWS.rest
 const off=shot(0,0,30,R)
 if(off.zoom!==1||off.dx!==0||off.dy!==0||off.lead!==0)
  fail('with the blend at 0 the orthographic cinematic still moves the camera ('+JSON.stringify(off)
   +'), so the ordinary driving view is no longer the ordinary driving view')
 const on=shot(1,0,30,R)
 if(!(on.zoom<1))fail('fully blended the frustum does not widen at all (zoom '+on.zoom+'), so nothing '
  +'opens up round the car')
 if(!(on.lead>3))fail('fully blended the picture leads the car by only '+on.lead.toFixed(2)+' m. An '
  +'orthographic camera cannot dolly, drop, orbit or change lens - if it does not lead either, there '
  +'is no shot here, just slow motion.')
 // the drift has to go the way the car is TRAVELLING - that is the whole point of it
 const east=shot(1,30,0,R)
 if(!(east.dx>3&&Math.abs(east.dy)<1e-9)||!(on.dy>3&&Math.abs(on.dx)<1e-9))
  fail('the drift does not follow the car\'s own direction of travel (north gave '+JSON.stringify(on)
   +', east gave '+JSON.stringify(east)+'), so the frame leads somewhere the car is not going')
 if(shot(1,0,0,R).lead!==0)fail('a car with no velocity at all is still led somewhere')
}
// 10d. BOUNDED - "no frustum so wide the car becomes a dot" -------------------------------------------
// The perspective version shipped a wide lens on top of a 16 m dolly-out, was photographed, and had to
// take it back: STUNT.FOV is negative for that reason and section 5d fails if it ever goes positive.
// An orthographic camera has only the one move, so the bound here cannot be a direction - it has to be
// a number, and TWO of them, because the shot is not the only thing widening the frame.
{
 let minZoom=1
 for(let b=0;b<=1.0001;b+=.01)minZoom=Math.min(minZoom,shot(b,0,32,VIEWS.rest).zoom)
 // (i) an absolute bar on the cinematic's own share, not read off O_WIDE - "a check that reads its own
 //     threshold can only catch the code moving away from the threshold".
 if(minZoom<.75)fail('the cinematic alone draws the car at '+(minZoom*100).toFixed(0)+'% of its resting '
  +'size (the frustum is '+(1/minZoom).toFixed(2)+'x wider). Past a quarter the subject of the shot is '
  +'being traded for scenery, and in an orthographic view there is no long lens to get it back: '
  +'STUNT.O_WIDE is '+STUNT.O_WIDE+'.')
 // (ii) ...and against the camera's OWN zoom-outs, which the shot has to share the frame with. Read out
 //      of city/scene.js so the two cannot gang up in silence: the drive camera's scale is already
 //      clamped down by the car's HEIGHT and by its SPEED, and a stunt jump is the one moment both
 //      floors are reached at once.
 const floorOf=(re,what)=>{const m=re.exec(scene);if(!m)fail('city/scene.js no longer clamps the drive '
  +'camera\'s scale by '+what+', so this check cannot hold the cinematic to the camera\'s own floors '
  +'any more');return +m[1]}
 const zFloor=floorOf(/clamp\(1-\(p\.z\|\|0\)\*[\d.]+,([\d.]+),1\)/,'the car\'s height')
 const vFloor=floorOf(/clamp\(1-\(p\.v-[\d.]+\)\*[\d.]+,([\d.]+),[\d.]+\)/,'the car\'s speed')
 const together=zFloor*vFloor*minZoom
 if(together<.42)fail('high and fast - which is every stunt jump - city/scene.js has already taken the '
  +'drive camera\'s scale to '+(zFloor*vFloor).toFixed(3)+' of its resting value on its own account '
  +'(height floor '+zFloor+', speed floor '+vFloor+'), and the cinematic\'s '+minZoom.toFixed(3)
  +' on top of that draws the car at '+(together*100).toFixed(0)+'% of resting size. At 1280 px in '
  +'Chase a sedan is about 90 px long at rest; under about two fifths of that it has stopped being the '
  +'subject of the shot and become a token in a townscape, which is the bug the perspective version '
  +'shipped. Lower STUNT.O_WIDE.')
 globalThis.__ortho={minZoom,zFloor,vFloor,together}
}
// (iii) THE DRIFT IS CAPPED BY THE FRAME, NOT BY A NUMBER OF METRES. A lead that frames a jump at
//       1280 px in Chase puts the car clean off the edge of a split-screen quarter, which is a third
//       as wide - and Close is half again as tight as Chase at any size. So the cap is a fraction of
//       the view's own half-width, which is the only thing that is right at every view and every
//       window size. Both halves are asserted, because a mutation can drop either from the min().
{
 for(const [what,V] of Object.entries(VIEWS)){
  const F=shot(1,0,32,V)
  const wide=halfOf(V)/F.zoom
  if(F.lead>wide*.35)fail('in a '+what+' frame ('+V.w+'x'+V.h+' px at '+V.s+' px per metre, so '
   +halfOf(V).toFixed(1)+' m from the middle to the nearest edge and '+wide.toFixed(1)+' m once the '
   +'shot has opened it) the picture leads the car by '+F.lead.toFixed(1)+' m, which is '
   +(100*F.lead/wide).toFixed(0)+'% of the way from the middle of the frame to its edge. Past about a '
   +'third the car is leaving its own picture - and two players get a view the full width of the '
   +'window and HALF its height, which is the one a cap taken off the width gets wrong.')
 }
 const narrow=shot(1,0,32,VIEWS.letterbox).lead,wideF=shot(1,0,32,VIEWS.apex).lead
 if(!(narrow<wideF*.8))fail('a two-player letterbox view is led '+narrow.toFixed(1)+' m and a '
  +'full-screen one '+wideF.toFixed(1)+' m - near enough the same, so the drift is NOT being capped by '
  +'the frame it is drawn in. That is the bug where one metre figure suits one window size: '
  +'STUNT.O_FRAME is meant to keep the car inside whatever picture it has.')
 const slow=shot(1,0,20,VIEWS.apex).lead,fast=shot(1,0,30,VIEWS.apex).lead
 if(!(fast>slow*1.2))fail('a jump at 30 m/s is led '+fast.toFixed(1)+' m and one at 20 m/s '
  +slow.toFixed(1)+' m. The lead is meant to be SECONDS of the car\'s own travel (STUNT.O_LEAD), so a '
  +'faster jump looks further ahead; a lead that ignores the speed frames a flat-out jump the same way '
  +'as one scraping the gate.')
}
// 10e. OVER REAL FLIGHTS: it commits at the lip, holds the arc, AND ENDS ON THE LANDING ---------------
// Driven the way city/third.js drive() drives it - once per RENDERED frame, on a clock running in the
// player's own seconds while the game crawls at RATE - over the real physics off the world's own ramps.
function orthoRun(o,v,opts={}){
 // The default install's own frame with the car on the ground: Chase, one player, a 1280x713 canvas
 // at 18.84 px per metre, measured off the running game with tools/stuntshots.mjs. Handed over as
 // pixels and scale, exactly as city/third.js drive() hands it.
 const V=opts.view??VIEWS.rest
 const frames=[];let real=0,last=0,next=0,e=0,was=false,endedAt=null,landed=false,lipAt=null
 const res=jump(o,v,{...opts,hold:true,steps:opts.steps||900,onTick:(a,g,n)=>{
  if(opts.onTick)opts.onTick(a,g,n)
  real+=H/(g.stunt?STUNT.RATE:1)
  if(g.stunt){if(!was)lipAt=real;was=true}
  else if(was&&endedAt==null){endedAt=real;landed=!!(g.stuntOver||{}).landed}
  // one cinematic per run: a second arming off a crest in the tail would be two envelopes read as one
  if(endedAt!=null)g.stuntOK=false
  if(real<next)return
  const dt=real-last;last=real;next=real+1/60
  e=stuntBlend(e,stuntOrthoOn(g,a,opts.reduce),dt,stuntBack(g))
  const F=stuntOrtho(e,a.vx,a.vy,V.w,V.h,V.s)
  frames.push({t:real,e,zoom:F.zoom,lead:F.lead,on:g.stunt?1:0,z:(a.z||0)-(a.floor||0)})
 }})
 return {...res,frames,real,endedAt,landed,lipAt,view:V}
}
let flights=0,fullest=0,worstZoom=1,worstFrac=0,landClose=null,crashOpen=null
for(const o of ramps.slice(0,3))for(const v of [24,32,40]){
 const run=orthoRun(o,v)
 if(!run.armed)continue
 flights++
 const live=run.frames.filter(f=>f.on)
 if(live.length<20)fail('only '+live.length+' rendered frames of a '+v+' m/s flight had the cinematic '
  +'on, so this measures nothing about the shot')
 const peak=Math.max(...live.map(f=>f.e))
 fullest=Math.max(fullest,peak)
 if(peak<.85)fail('over a '+v+' m/s jump the orthographic shot never got past '+peak.toFixed(2)+' of '
  +'the way in. It has to COMMIT: a shot that is still arriving when the car lands is a shot the '
  +'player never saw.')
 // the first frame of the shot must be within a tenth of a second of the lip, not half a second in
 const first=live[0]
 if(first.t-run.lipAt>.12)fail('the orthographic shot\'s first frame is '+(first.t-run.lipAt).toFixed(2)
  +' s after the lip. It has to commit at the launch, like the perspective one.')
 for(const f of live){
  worstZoom=Math.min(worstZoom,f.zoom)
  worstFrac=Math.max(worstFrac,f.lead/(halfOf(run.view)/f.zoom))
 }
 if(run.landed&&landClose==null){
  // IT ENDS ON THE LANDING. stuntBack() says a landing closes the shot in about four tenths of a
  // second; nothing may still be unwinding half a second later.
  const at=T=>run.frames.find(f=>f.t>=T)
  const onEnd=run.frames.filter(f=>f.t<=run.endedAt).pop()
  if(!onEnd||onEnd.e<.5)fail('by the time the wheels touched, the orthographic shot had already decayed '
   +'to '+(onEnd?onEnd.e.toFixed(2):'nothing')+'. The whole arc is the shot - one that has expired '
   +'before the landing has nothing to close.')
  const after=at(run.endedAt+.5)
  if(!after)fail('the flight stopped being driven before the close could be measured')
  if(after.e>.02)fail('half a second after the landing the orthographic shot is still '
   +after.e.toFixed(3)+' of the way in and the frame is still '+(1/after.zoom).toFixed(2)+'x wide. '
   +'stuntBack() closes a landing in '+(Math.log(1/.003)/STUNT.SNAP).toFixed(2)+' s: the touchdown is '
   +'meant to CLOSE this shot, not to be followed by it quietly expiring.')
  landClose={at:+(run.endedAt).toFixed(2),e:+onEnd.e.toFixed(2),after:+after.e.toFixed(3)}
 }
}
if(flights<4)fail('only '+flights+' flights drove the orthographic shot, so this proves little about '
 +'the jumps the game actually places')
if(worstZoom<.75)fail('over a real flight the frustum reached '+(1/worstZoom).toFixed(2)+'x its resting '
 +'width, past the quarter this shot is allowed')
if(worstFrac>.35)fail('over a real flight the car was led '+(100*worstFrac).toFixed(0)+'% of the way to '
 +'the edge of its own frame')
// ...and every OTHER ending hands the shot back quietly rather than snapping it shut. Same function,
// same two speeds as the perspective path - this is what reusing stuntBack() buys.
{
 const run=orthoRun(ramps[0],32,{onTick:(a,g)=>{if(g.stunt&&g.stunt.game>.3)a.hit=.2}})
 if(!run.armed||run.endedAt==null)fail('the crashed orthographic run never armed or never ended')
 if(run.landed)fail('the crashed run was recorded as a landing, so it tests nothing about the other exits')
 const at=T=>run.frames.find(f=>f.t>=T)
 const half=at(run.endedAt+.5),late=at(run.endedAt+2.4)
 if(!half||!late)fail('the crashed run stopped being driven before its release could be measured')
 if(half.e<=.08)fail('half a second after a mid-air crash the orthographic shot is already gone ('
  +half.e.toFixed(3)+'). A crash is not a punctuation mark: the camera is meant to hand the car back '
  +'over about a second and a half, which is what stuntBack() says and what the perspective path does.')
 if(late.e!==0)fail('two and a half seconds after a crash the orthographic shot is STILL '
  +late.e.toFixed(3)+' of the way in. Every ending has to put the camera back, not just the landing.')
 crashOpen={half:+half.e.toFixed(3)}
}
// 10f. AND IT IS THE VIEW'S, NOT THE GAME'S ----------------------------------------------------------
// The reason this is a guard and not a comment: g.stuntOK is false in split screen today (city/main.js
// wants one player, nobody online), so nothing in the game can reach the two-view case - which is
// exactly the shape of the fault AUDIT.md records at 58 ms of a 77 ms frame, invisible to every check
// in the repository because all of them had one player.
{
 const a=car(1,'player','sedan',0,0,0,30);a.vx=0;a.vy=30;a.vz=10;a.z=5;a.air=.1
 const b=car(2,'other','sedan',60,0,0,30);b.vx=0;b.vy=30;b.vz=10;b.z=5;b.air=.1
 const g=mkG(a)
 if(!stuntArm(g,a,true))fail('could not arm a cinematic by hand for the per-view test')
 if(!stuntOrthoOn(g,a,false))fail('the view following the car that is in the air is told there is no '
  +'cinematic, so the one view that should move is the one that does not')
 if(stuntOrthoOn(g,b,false))fail('a SECOND view, following a different car entirely, is told the '
  +'cinematic is on. One player\'s jump would swing all four cameras in split screen.')
 if(stuntOrthoOn(g,null,false))fail('a view with no car in it at all is told the cinematic is on')
 if(stuntOrthoOn(g,a,true))fail('reduced motion does not suppress the orthographic shot. Somebody who '
  +'asked the system for less motion gets the slow motion ended by city/main.js and would still have '
  +'the frame open and slide around them.')
 if(stuntOrthoOn({stunt:null},a,false))fail('stuntOrthoOn() says yes with nothing in the air')
 // ...and two views' blends, driven off the same game, stay their own
 let eA=0,eB=0
 for(let n=0;n<90;n++){
  eA=stuntBlend(eA,stuntOrthoOn(g,a,false),1/60,stuntBack(g))
  eB=stuntBlend(eB,stuntOrthoOn(g,b,false),1/60,stuntBack(g))
 }
 if(!(eA>.9))fail('a second and a half into the jump the jumping player\'s own view is only '
  +eA.toFixed(2)+' of the way into the shot')
 if(eB!==0)fail('the second view eased '+eB.toFixed(3)+' into a cinematic for a jump its own car was '
  +'not taking')
 // and reduced motion holds a blend at nothing however long it runs
 let eR=0
 for(let n=0;n<90;n++)eR=stuntBlend(eR,stuntOrthoOn(g,a,true),1/60,stuntBack(g))
 if(eR!==0)fail('with reduced motion on, the orthographic blend still reached '+eR.toFixed(3))
}

clearTimeout(watchdog)
console.log('stuntcam: armed on '+armedOn+'/'+triedOn+' of the world\'s ramps at 32 m/s and on none of '
 +KERB.length+' kerbs and crests at 30-76 mph · ends on the landing, on a crash, in water, on a wreck, '
 +'on the run ending, on the setting going off, and on both ceilings ('+STUNT.MAX_GAME+' s game / '
 +STUNT.MAX_REAL+' s real) · one cinematic per flight · '+samples+' eye placements over '
 +ramps.slice(0,CAMERA_JUMPS).length+' real ramps: clears the ground unaided on '
 +(100*openAir/samples).toFixed(2)
 +'% (worst '+worst.clear.toFixed(2)+' m, the plain chase camera\'s worst '+lowPlain.toFixed(2)+' m), '
 +'asks the hillside lift for '+worstDip.toFixed(2)+' m at its worst against the plain camera\'s '
 +worstDipPlain.toFixed(2)+' m (cap '+LIFT_MAX+' m), gives up at most '+deficit.toFixed(2)+' m of '
 +'clearance it did not need, '
 +'never nearer the car than '+minDist.toFixed(1)+' m, in a building on '+(100*inside/samples).toFixed(2)
 +'% against the plain camera\'s '+(100*insidePlain/samples).toFixed(2)+'%, orbit to '
 +(maxOrbit*57.3).toFixed(0)+' degrees · the same jump lands in the same place with and without it · a '
 +globalThis.__profile.game+' s flight costs the player '+globalThis.__profile.real+' s of wall clock'
 +' · the mix ducks to '+envelope.deepest.toFixed(2)+' behind a '+envelope.closed.toFixed(0)+' Hz lid '
 +'with the engine outside it, punches back to '+envelope.peak.toFixed(2)+' on the landing, and is '
 +'flat again on all '+EXITS.length+' exits with nothing driving it · the landing kicks the camera by '
 +kicks[0][1].toFixed(2)+' and closes the shot in '+(Math.log(1/.003)/STUNT.SNAP).toFixed(2)+' s '
 +'against '+(Math.log(1/.003)/STUNT.EASE_BACK).toFixed(2)+' s for every other ending')
console.log('stuntcam (orthographic): '+orthoViews+' of '+(orthoViews+behindViews)+' views are drawn by '
 +'third.js drive() - including the one prefs.view defaults to - and they get a shot of their own: the '
 +'frustum opens to '+(1/globalThis.__ortho.minZoom).toFixed(2)+'x (the car at '
 +(100*globalThis.__ortho.minZoom).toFixed(0)+'% of its drawn size, and '
 +(100*globalThis.__ortho.together).toFixed(0)+'% once scene.js\'s own height and speed floors of '
 +globalThis.__ortho.zFloor+' and '+globalThis.__ortho.vFloor+' are counted with it) and leads the car '
 +'by at most '+(100*worstFrac).toFixed(0)+'% of the way to the edge of its own frame · driven over '
 +flights+' real flights it reaches '+fullest.toFixed(2)+' of the way in, is still '+landClose.e
 +' at the touchdown and '+landClose.after+' half a second later, while a mid-air crash is still '
 +crashOpen.half+' at that point · one view\'s jump does not move another view\'s camera, and reduced '
 +'motion holds it at nothing')
