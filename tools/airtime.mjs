// HOW LONG DOES THIS WORLD ACTUALLY KEEP A CAR IN THE AIR - AND DO THE CEILINGS STILL CLEAR IT?
//
// city/stuntcam.js slows the game clock down for a jump and hands it back on the landing. Two hard
// ceilings stop a cinematic that has no landing coming (off a cliff, into the sea), and the file says
// in as many words that they are a SAFETY NET and must never be what ends an ordinary jump - because
// the moment a ceiling fires, stuntLand() returns 0 and the jump loses its camera kick, its audio
// punch and its whole payout, on a landing the player DID make.
//
// THEY STOPPED CLEARING IT, AND NOTHING NOTICED FOR WEEKS. RATE, MAX_GAME and MAX_REAL were all set
// against a measured premise - "every real ramp in this world taken flat out gives about 1.47 s of
// air" - and then the land and the roads were re-laid under them. Flights grew to a 1.85 s median, a
// fixed slow-motion rate turned those game seconds into wall clock at a fixed exchange, and the
// 3.2 s WALL-CLOCK ceiling became the ending of every ordinary jump from the median up. Note which
// one: MAX_GAME, the game-time ceiling, was never the binding constraint, so the obvious fix of
// raising it would have changed nothing at all.
//
// tools/stuntcam.mjs tests that each exit WORKS. It could not catch this, because it drives 14 ramps
// and asks each ceiling to fire when it should - it never asks how long the world's flights have
// become. That is this check's job, and it is the reason it exists as a separate file: an instrument
// that measures the world cannot also be the instrument that measures the feature's wiring.
import assert from 'node:assert/strict'
globalThis.window={THREE:{}}
const {car,move,clamp,rampRide,rampOff,axlePose,slopePush,crestLift}=await import('../city/physics.js')
const {generate}=await import('../city/world.js')
const {ground}=await import('../city/terrain.js')
const {hydro}=await import('../city/hydrology.js')
const {STUNT,stuntArm,stuntRate,stuntDepth}=await import('../city/stuntcam.js')

const H=1/120                       // the step game.js runs the cars at
const SEEDS=[413,7,4242]
const I0=-16,I1=16,J0=-10,J1=40     // the same window tools/stuntspots.mjs sweeps
const SPEEDS=[22,28,34,40]          // a street speed up to very nearly a sedan's road limit
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}

// One tick of game.js's car loop, in its order - the same rig tools/stuntspots.mjs drives, because
// the only honest measure of how long this world keeps a car in the air is the world's own physics.
function step(seed,a,cmd,o){
 a.G=ground(seed,a.x,a.y); const gh=a.gh??a.G
 const land=move(a,cmd,'road',H)
 if(o)rampRide(a,o)
 if(o&&rampOff(a)){a.vz=clamp(a.vz,3,10.2);a.ramped=null;a.nextJump=a.age+.4}
 const G=ground(seed,a.x,a.y);a.gh=G; const dG=G-gh
 if(a.z>.02||a.vz>.01){a.z=Math.max(0,a.z-dG)}
 else{
  const pose=axlePose(a,(x,y)=>ground(seed,x,y),G)
  const lift=crestLift(a,pose.grade,a.v,H)
  if(lift!==null){a.vz=lift;a.z=.03;a.air=0}
  else slopePush(a,pose.grade,pose.cross,H)
 }
 return land
}
// Drive at a ramp from one side and report the flight it gave, in GAME seconds - the unit MAX_GAME is
// in. A flight that leaves the window, or never comes down, is NOT an ordinary flight and is counted
// separately: those are exactly what the ceilings are for.
function fly(seed,o,ang,speed){
 const sx=Math.sin(ang),sy=Math.cos(ang)
 const a=car(1,'player','sedan',o.x-sx*20,o.y-sy*20,ang,speed)
 a.vx=sx*speed;a.vy=sy*speed
 let lip=null,peak=0,air=false
 for(let k=0;k<900;k++){
  const land=step(seed,a,{turn:0,gas:1,brake:0},o)
  const up=a.z>.12
  if(up&&!air){air=true;peak=0;lip=[a.x,a.y,a.age]}
  if(air&&Math.hypot(a.x-lip[0],a.y-lip[1])>300)return {gone:true}
  if(air)peak=Math.max(peak,a.z)
  if(!up&&air){
   air=false
   if(peak<.8)continue              // a kerb, a rut, a hop over a facet: not a jump, keep driving
   const g=ground(seed,a.x,a.y)
   return {air:land||a.age-lip[2],peak,wet:g<=hydro(seed,a.x,a.y).z+.35}
  }
 }
 return air?{stuck:true}:{none:true}
}

// ---------------------------------------------------------------- 1. what the world gives
const ramps=new Map()
for(const seed of SEEDS){
 const list=[]
 for(let i=I0;i<=I1;i++)for(let j=J0;j<=J1;j++){
  const b=generate(seed,i,j)
  for(const q of b.items)if(q.type==='ramp'&&!q.gone)list.push(q)
 }
 ramps.set(seed,list)
}
const pct=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(s.length*p))]}
const land=[]
let never=0, ramped=0
for(const speed of SPEEDS)for(const seed of SEEDS)for(const o of ramps.get(seed)){
 ramped++
 // every side, AND the line stunts.js built it for - a ramp taken off its intended line is still a
 // flight the player can have, and the ceilings do not know which line they are catching.
 const angs=(o.jx!=null?[Math.atan2(o.jx,o.jy)]:[]).concat([0,Math.PI,Math.PI/2,-Math.PI/2])
 for(const ang of angs){
  const r=fly(seed,o,ang,speed)
  if(r.air!=null&&!r.wet)land.push(r.air)
  else if(r.stuck||r.gone)never++
 }
}
const longest=Math.max(...land), median=pct(land,.5), p99=pct(land,.99)
console.log('airtime: '+land.length+' landings off '+ramped+' ramp approaches over '+SEEDS.length
 +' seeds at '+SPEEDS.join('/')+' m/s · median '+median.toFixed(2)+' s of air, p99 '+p99.toFixed(2)
 +' s, longest '+longest.toFixed(2)+' s · '+never+' never came down')

// ---------------------------------------------------------------- 2. and the ceilings clear it
// The real question, asked of city/stuntcam.js's own stuntRate(): take a flight of this many game
// seconds and run the cinematic the way the game runs it, at 60 real frames a second. Does it end on
// the landing, or does a ceiling cut it short?
function endsOn(flight){
 const a=car(1,'player','sedan',0,0,0,30);a.vx=0;a.vy=30;a.vz=10;a.z=5;a.air=.1
 const g={p:a,players:[{car:a,idx:0}],cars:[a],mine:b=>b===a,stuntOK:true,
  end:'',freeze:false,cinema:false,stunt:null,stuntOver:null}
 if(!stuntArm(g,a,true))return {armed:false}
 g.stunt.hang=flight
 let real=0,game=0
 for(let n=0;n<4000&&g.stunt;n++){
  const rate=stuntRate(g,1/60)
  real+=1/60; game+=rate/60
  if(g.stunt)g.stunt.left=Math.max(0,flight-game)
  if(game>=flight&&g.stunt)return {real,over:'the landing'}
 }
 return {real,over:(g.stuntOver&&g.stuntOver.over)||'(never ended)'}
}
const probes=[median,pct(land,.75),pct(land,.9),p99,longest]
const cut=[]
for(const f of probes){
 const r=endsOn(f)
 if(!r.armed&&r.armed!==undefined)fail('could not arm a cinematic to probe a '+f.toFixed(2)+' s flight')
 if(!/landing/.test(r.over))cut.push(f.toFixed(2)+' s of air ended on '+r.over+' after '+r.real.toFixed(2)+' s of wall clock')
}
if(cut.length)fail('A CEILING IS ENDING ORDINARY JUMPS, which city/stuntcam.js says in as many words '
 +'its ceilings must never do: '+cut.join('; ')+'. When a ceiling fires, stuntLand() returns 0 and the '
 +'jump loses its camera kick, its audio punch and its whole payout - on a landing the player MADE. '
 +'The world now gives a median '+median.toFixed(2)+' s and a longest '+longest.toFixed(2)+' s of air, '
 +'against STUNT.HANG_MAX of '+STUNT.HANG_MAX+' s; MAX_GAME is '+STUNT.MAX_GAME+' s and MAX_REAL '
 +STUNT.MAX_REAL+' s, both DERIVED from HANG_MAX. Re-measure with this check and raise HANG_MAX - and '
 +'note which ceiling the message above names, because raising the other one changes nothing.')

// The premise in the other direction. HANG_MAX is what the two ceilings are sized from, so a world
// that has outgrown it is a world where the ceilings are about to start firing.
if(longest>STUNT.HANG_MAX+.001)fail('the world now throws a car for '+longest.toFixed(2)+' s of air, '
 +'past the '+STUNT.HANG_MAX+' s STUNT.HANG_MAX the ceilings are derived from. Nothing is broken for '
 +'the player YET - the headroom in the derivation is absorbing it - but the premise is stale and the '
 +'next change to the land spends the rest of that headroom. Set HANG_MAX to '+longest.toFixed(2)+'.')

// ...and stale the other way is a real cost too: ceilings sized for flights the world stopped giving
// hold the player in slow motion longer than anything can justify.
if(longest<STUNT.HANG_MAX-.6)fail('STUNT.HANG_MAX is '+STUNT.HANG_MAX+' s but the longest flight this '
 +'world gives is '+longest.toFixed(2)+' s. The ceilings are derived from HANG_MAX, so they are now '
 +'sized for a world that no longer exists, and MAX_REAL of '+STUNT.MAX_REAL+' s is wall clock the '
 +'player can be held for with no flight long enough to need it.')

// ---------------------------------------------------------------- 3. the depth holds its promise
// STUNT.ADDS says the slow motion adds about a second of wall clock WHATEVER the flight length - that
// is the property that makes a fixed exchange rate safe to replace, and it is the thing that broke.
const adds=probes.map(f=>{const r=endsOn(f);return r.real-f})
const worst=Math.max(...adds.map(v=>Math.abs(v-STUNT.ADDS)))
console.log('airtime: the slow motion adds '+adds.map(v=>v.toFixed(2)).join('/')+' s of wall clock '
 +'across those flights (STUNT.ADDS '+STUNT.ADDS+' s) · depth '+probes.map(f=>stuntDepth(f).toFixed(2)).join('/'))
if(worst>.35)fail('the slow motion adds between '+Math.min(...adds).toFixed(2)+' and '
 +Math.max(...adds).toFixed(2)+' s of wall clock depending on how long the flight is, against '
 +'STUNT.ADDS of '+STUNT.ADDS+' s. stuntDepth() exists to make that cost flat - a cost that grows with '
 +'the flight is a fixed exchange rate wearing a new coat, and it is what put MAX_REAL in the way of '
 +'every ordinary jump.')
assert(land.length>500,'only '+land.length+' landings measured: too few to make a statement about the '
 +'longest flight in the world. A percentile over a small sample is a guess with a decimal point.')
console.log('airtime: OK')
