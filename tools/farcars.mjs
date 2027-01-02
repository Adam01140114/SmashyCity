#!/usr/bin/env node
// TRAFFIC THE PLAYER CANNOT SEE: IS IT CHEAPER, AND IS IT STILL TRAFFIC?
//
// A CHECK, not a tool. Robert asked for "a smooth 60fps at all times", and one of the costed ways to
// shorten the tail was always "stop stepping bodies far from the player" (PERFORMANCE.md, "Is the
// tail under 16.7 ms? No"). The reason nobody took it is in the same row: *traffic that stops
// behaving out of sight.* A car you left at a junction, still sitting there when you come back round
// the block, is worse than a dropped frame, and a player driving a loop would meet it every lap.
//
// So city/traffic.js does not freeze a far car. It drops it to a cheap KINEMATIC update - its own
// route, its own lane, its own junction and red light, its own acceleration and yaw rate - and stops
// paying for the ground under its wheels, the suspension, the deck search and the collision sweeps.
// This check holds BOTH halves of that, and it is deliberately four questions rather than one,
// because three of them can be green while the fourth is the whole point:
//
//   1. NOTHING CHEAP IS ON SCREEN. Every frame of a driving run: no car on the cheap update is in
//      view, and none is inside the radius third.js publishes. A cull that is even occasionally
//      wrong about this is a car that stutters in front of the player.
//   2. THE CHEAP PATH IS REALLY TAKEN, AND IT IS A REAL SHARE. Counted as FULL BODY STEPS PER BODY
//      PER SIMULATION STEP - a ratio of two counts, so it reads the same on a loaded Mac, a quiet
//      one and Robert's phone (PERFORMANCE.md's rule: prefer counts to times). On the build before
//      this existed it is one full step per body per step, flat; that is what makes this check RED
//      on the old build, and it is a statement about work and not about a flag.
//   3. TRAFFIC LEFT BEHIND KEPT DRIVING AND ARRIVED SOMEWHERE PLAUSIBLE. The behaviour half: the
//      player drives away from a junction until the cars round it are out of sight, waits, and comes
//      back. Those cars must have MOVED, must be standing on a road, must be going a sane speed and
//      must not be inside one another. A build whose far cars freeze passes 1 and 2 and fails this.
//   4. THE DIAL IS AN OFF SWITCH. With TUNE.farCoast at the top of its range the radius is further
//      than traffic is ever kept, nothing is ever cheap, and the full-step ratio goes back to one
//      per body. The top of the range being the old behaviour is the rule every smoothness dial in
//      city/tune.js follows.
//
// HOW "FULL BODY STEP" IS COUNTED, and it is not the `coasting` flag. `game.js step()` calls
// `this.terrain(a,h)` once for every ground body it runs the full step on - after the move, before
// the collision sweeps - so wrapping that one method on the instance counts exactly the bodies that
// paid. A check that counted the flag would pass on a build that set the flag and then did the work
// anyway.
//
// NO FRAME TIME IS ASSERTED HERE, on purpose. PERFORMANCE.md's whole first half is the record of a
// world getting several times dearer while the frame rate read 59.9 throughout, and its later half is
// the record of the same build reading 57.5 fps and 24.8 fps four hours apart. The saving is shown
// by `tools/simpairs.mjs` with its null run; this holds the COUNTS, which cannot be flattered by a
// fast machine or slandered by a busy one.
//
//   node tools/farcars.mjs
//   node tools/farcars.mjs --seed 7 --at -360,600 --verbose
import assert from 'node:assert/strict'
import os from 'node:os'
import {open,sleep,until,serve,noAnswer} from './cdp.mjs'
// THE MARGIN IS READ OUT OF THE SOURCE, not copied into this file. It is the longest a far car may
// go between cheap updates, and if traffic.js changes it this check has to change with it or it is
// asserting against a number nobody uses any more.
//
// A NAMESPACE IMPORT, not a named one, and that is not a style choice. On a build with no far-traffic
// cull in it at all - the build this replaces - a named import of COAST_MAX is a LINK error, and the
// check dies before it has said anything: exit 1 with a stack trace about module instantiation, which
// reads as "the check is broken" rather than "this build saves nothing". Imported as a namespace the
// constant is simply undefined, the run happens, and the assertions below say what is actually wrong
// in words. A check's red has to be readable by whoever did not write it.
import * as traffic from '../city/traffic.js'
const KEEP=traffic.KEEP
const COAST_MAX=Number.isFinite(traffic.COAST_MAX)?traffic.COAST_MAX:.24

const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const seed=arg('seed','413'),at=arg('at','648,408'),view=+(arg('view',0))
const verbose=args.includes('--verbose')
const [x0,y0]=String(at).split(',').map(Number)

// ---- the lines, and where each number came from ------------------------------------------------
// How far the player goes away and comes back. It has to be far enough that the cars round the start
// drop off the full step (the drive view draws about 80 m of ground) and NEAR enough that they are
// not recycled while the player is gone: traffic.js keeps traffic to KEEP = 222 m, so anything past
// that is deleted rather than coasted and there would be nothing to come back to.
const AWAY=170
assert(AWAY<KEEP-40,'the player goes '+AWAY+' m away while traffic.js keeps traffic to '+KEEP
 +' m. Drive further than that and the cars left behind are DELETED rather than coasted, and the '
 +'behaviour half of this check has nothing to come back to')
const OUT_SECONDS=22        // out to AWAY and back, on a rail, so the run is driving and not a teleport
const SETTLE=3              // seconds parked at the start before the snapshot, so the fleet is moving
// A car has to have been out of sight for this long before anything is asserted about where it got
// to: a car that coasted for half a second has had no chance to go anywhere.
const MIN_COAST=4
// What "it kept driving" means. Traffic's preferred speed is 10-16 m/s (traffic.js add(): `10+6*r()`)
// and a good share of it is queueing, turning or stopped at a light at any moment, so the line is on
// the MEDIAN of the cars that coasted rather than on each of them, at a third of the slowest
// preferred speed. A build whose far cars are frozen reads 0 here.
const MOVED_MIN=v=>v*MIN_COAST*.33
// ...and nothing may run away with itself either: no car may average more than the fastest thing on
// an ordinary street.
const SPEED_MAX=42
// How many of the bodies in the world may still be paying for a full step while driving. Measured on
// this build at seed 413 from 648,408: 0.55-0.75. The old build is 1.00 by construction - every body
// that is not an aircraft takes the full step every step - so a ceiling anywhere under 1 is red on
// it, and 0.92 leaves room for a district with little traffic in it without ever passing the build
// this replaces.
const FULL_SHARE_MAX=.92
// and the check has to have had something to look at
const CARS_MIN=14, COASTED_MIN=4

let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 15 minutes while '+phase+'. NOTHING WAS ASSERTED - read this as '
  +'"could not run", not as a fault in the game.')
 process.exit(1)
},15*60*1000)
watchdog.unref?.()

const srv=await serve()
const b=await open('about:blank',{w:1280,h:800})
let failed=false
try{
 phase='loading the game at a phone viewport'
 await b.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:2,mobile:true})
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5}).catch(()=>{})
 await b.send('Page.navigate',{url:srv.url+'/index.html?dev=1&seed='+seed+'&cb='+Date.now()})
 const ready=await until(()=>b.probe('!!window.SC'),{ms:150000,what:'window.SC'})
 if(!ready.ok)throw new Error(ready.explain()+' NOTHING WAS ASSERTED.')
 await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
  const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),{ms:120000,what:'the game clock'})
 if(!ran.ok)throw new Error(ran.explain()+' A paused game asserts nothing.')
 await b.eval('window.__dev.prefs.view='+view)

 phase='teleporting to '+at
 let stood=false
 for(let t=1;t<=3&&!stood;t++){
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
  await b.eval(`window.__dev.go(${x0},${y0});window.__dev.g.world.stream(${x0},${y0},3);return 1`)
  await sleep(1500)
  const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
  if(Math.hypot(p[0]-x0,p[1]-y0)<=12)stood=true
 }
 if(!stood)throw new Error('the teleport never took - this would have asserted about somewhere else.')
 await sleep(1500)

 // ---------------------------------------------------------------- the run, entirely in the page
 // NOTE for anyone editing this: it is a template literal. No backticks, no ${ } that is not meant
 // as a substitution, no backslashes (Hand Off/syntax.txt's rule, which bites here too).
 const runner=`async (farCoast)=>{
  const d=window.__dev,g=d.g,w=g.world
  // THE RUN GOES AHEAD EVEN WITH NO DIAL, and is reported rather than thrown. A build with no
  // far-traffic cull has no farCoast in city/tune.js, and a throw here would stop the run before it
  // had counted a single body step - so the check's red would be about a missing slider instead of
  // about the thing the slider controls.
  let noDial=false
  if(d.TUNE&&('farCoast' in d.TUNE)){
   d.setTune('farCoast',farCoast)
   if(d.TUNE.farCoast!==farCoast)throw new Error('setTune clamped farCoast to '+d.TUNE.farCoast
    +' instead of '+farCoast+', so this run would have measured the wrong configuration')
  }else noDial=true
  // COUNT THE FULL BODY STEPS, by the method game.js calls once per body it runs one on. The third
  // argument is the walker flag - city/foot.js and the on-foot branch of step() call the same method
  // for a person, and a person is not a body in g.cars.
  let fullSteps=0,simSteps=0,bodySteps=0
  const terrain0=g.terrain
  g.terrain=function(a,h,walker){if(!walker)fullSteps++;return terrain0.apply(this,arguments)}
  const step0=g.step
  g.step=function(){
   simSteps++
   for(let i=0;i<g.cars.length;i++){const a=g.cars[i];if(a.who!=='air'&&a.who!=='ufo'&&a.p&&a.p.cls!=='plane'&&a.p.cls!=='heli')bodySteps++}
   return step0.apply(this,arguments)
  }
  const sleepF=ms=>new Promise(r=>setTimeout(r,ms))
  const q=g.p
  const pin=(x,y)=>{q.x=x;q.y=y;q.a=0;q.v=0;q.vx=0;q.vy=0}
  // IS ANYTHING STANDING INSIDE THIS CAR? A BOX overlap in the car's own frame, not a radius: a
  // radius the size of two cars' lengths calls a car DRIVING PAST a parked one at the kerb an
  // overlap, and traffic passes parked cars all day (city/curb.js stands them 5.39 m out while the
  // kerb lane's middle is 4.95). Parked cars are left out for the same reason - a car that stops
  // nose-to-tail behind one is queueing, which is the behaviour, not a fault in it.
  const stacked=a=>g.cars.some(o=>{
   if(o===a||o.hp<=0||o.parked||!o.p)return false
   if(Math.abs((o.z||0)-(a.z||0))>1.5)return false
   const s=Math.sin(a.a),c=Math.cos(a.a),dx=o.x-a.x,dy=o.y-a.y
   return Math.abs(dx*s+dy*c)<(a.p.l+o.p.l)*.44&&Math.abs(dx*c-dy*s)<(a.p.w+o.p.w)*.44
  })
  // 1. settle, parked, so the fleet round the start is alive and moving
  pin(${x0},${y0})
  await sleepF(${SETTLE*1000})
  // 2. out to ${AWAY} m and back, on a rail - so this is driving, and every car round the start goes
  //    out of sight on the way out and comes back into it on the way home. THE ARRIVALS ARE THE TEST:
  //    the frame a car stops being cheap is the first frame the player could see it, and that is
  //    where "traffic is where traffic would plausibly be" either holds or does not.
  //
  //    IT CANNOT BE A SNAPSHOT TAKEN AT THE START AND READ AT THE END, and finding that out cost a
  //    run: traffic is not persistent. departing() in traffic.js recycles any traffic car more than
  //    126 m out, moving away and out of view, and keep() culls everything past KEEP = 222 m - so
  //    the cars you drive away from are DELETED on purpose, and a check that waits for the same ids
  //    to come back asserts about an empty list. What can be followed is each car for as long as it
  //    is alive and cheap, which is what this does.
  const live=new Map()
  let breaches=0,worstBreach=0,worstHard=0,inMargin=0,farSeen=0,maxFar=0,frames=0,carsSeen=0
  let coastTime=0,coastPath=0
  const arrivals=[]
  const t0=performance.now();let prev=t0,was=0
  await new Promise(res=>{
   const tick=()=>{
    const now=performance.now(),el=(now-t0)/1000,dt=Math.min(.2,(now-prev)/1000);prev=now
    const s=Math.sin(Math.PI*Math.min(1,el/${OUT_SECONDS}))*${AWAY}
    // the player's own speed matters: traffic.js's margin is (the car's speed + the player's) over
    // one coast interval, so a rail that claims to be standing still measures a smaller ring than a
    // driving player ever gets.
    const speed=dt>0?Math.abs(s-was)/dt:0;was=s
    q.x=${x0};q.y=${y0}+s;q.a=0;q.v=speed;q.vx=0;q.vy=speed
    frames++;carsSeen=Math.max(carsSeen,g.cars.length)
    const from=g.coastFrom||0
    const here=new Set()
    for(const a of g.cars){
     if(a.who!=='traffic'||a.parked||a.home)continue
     here.add(a.id)
     let r=live.get(a.id)
     if(!r){r={id:a.id,model:a.model,pref:a.preferred||10,coast:0,path:0,px:a.x,py:a.y,far:false};live.set(a.id,r)}
     if(a.coasting){
      maxFar++
      const dist=Math.hypot(a.x-q.x,a.y-q.y)
      // 1. NOTHING CHEAP IS ON SCREEN - the renderer's own answer, and the published radius
      if(g.inView&&g.inView(a.x,a.y,a.z||0)){breaches++;farSeen++}
      // THE RING, READ WITH THE MARGIN THE RULE ITSELF GRANTED. traffic.js sets the flag inside a
      // SIMULATION step and this reads it a frame later, after up to eight of them and up to a third
      // of a second of the player's own travel - so a car legitimately crosses inward between the
      // two, which is the whole reason unseen() adds (its speed + the player's) over one coast
      // interval. Inside THAT is the rule working; inside the bare radius is it being ignored.
      const margin=(a.v+q.v)*${COAST_MAX}+(a.p.l||4)
      if(from>0&&dist<from){inMargin++;worstBreach=Math.max(worstBreach,from-dist)}
      if(from>0&&dist<from-margin){breaches++;worstHard=Math.max(worstHard,from-margin-dist)}
      const moved=Math.hypot(a.x-r.px,a.y-r.py)
      r.coast+=dt;r.path+=moved;coastTime+=dt;coastPath+=moved
      r.far=true
     }else if(r.far){
      // IT IS BACK. Where the player would find it, the frame they could first see it again.
      r.far=false
      if(r.coast>=${MIN_COAST})arrivals.push({id:a.id,model:a.model,pref:r.pref,
       coast:+r.coast.toFixed(2),path:+r.path.toFixed(1),v:+a.v.toFixed(2),
       x:+a.x.toFixed(1),y:+a.y.toFixed(1),z:+(a.z||0).toFixed(2),surface:w.surface(a.x,a.y),
       finite:Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.a)&&Number.isFinite(a.v),
       overlap:stacked(a)})
      r.coast=0;r.path=0
     }
     r.px=a.x;r.py=a.y
    }
    for(const id of [...live.keys()])if(!here.has(id))live.delete(id)
    if(el<${OUT_SECONDS+1})requestAnimationFrame(tick);else res()}
   requestAnimationFrame(tick)})
  // 3. and the ones still out of sight when the run ended, read where they stand
  const stillOut=[]
  for(const a of g.cars){
   const r=live.get(a.id);if(!r||!r.far||r.coast<${MIN_COAST})continue
   stillOut.push({id:a.id,model:a.model,pref:r.pref,coast:+r.coast.toFixed(2),path:+r.path.toFixed(1),
    v:+a.v.toFixed(2),x:+a.x.toFixed(1),y:+a.y.toFixed(1),z:+(a.z||0).toFixed(2),surface:w.surface(a.x,a.y),
    finite:Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.a)&&Number.isFinite(a.v),
    overlap:stacked(a)})
  }
  g.terrain=terrain0;g.step=step0
  return {noDial,frames,carsSeen,cars:g.cars.length,simSteps,bodySteps,fullSteps,
   fullShare:bodySteps?+(fullSteps/bodySteps).toFixed(4):null,
   coastFrom:+(g.coastFrom||0).toFixed(1),viewReach:+(g.viewReach||0).toFixed(1),
   breaches,worstBreach:+worstBreach.toFixed(1),worstHard:+worstHard.toFixed(1),inMargin,farSeen,farCarSteps:maxFar,
   coastTime:+coastTime.toFixed(1),coastPath:+coastPath.toFixed(0),
   coastSpeed:coastTime>0?+(coastPath/coastTime).toFixed(2):null,
   arrivals,stillOut}
 }`

 phase='driving out and back with the cull ON'
 const on=await b.eval('return await ('+runner+')(1)',{timeoutMs:(OUT_SECONDS+SETTLE+120)*1000})

 phase='driving out and back with the cull turned OFF from its own dial'
 await b.eval(`window.__dev.go(${x0},${y0});return 1`);await sleep(1500)
 const off=await b.eval('return await ('+runner+')(8)',{timeoutMs:(OUT_SECONDS+SETTLE+120)*1000})

 // --------------------------------------------------------------------------- what it all says
 const load=os.loadavg().map(v=>v.toFixed(1)).join(' ')
 console.log('farcars: seed '+seed+' from '+at+' view '+view+'  out to '+AWAY+' m and back on a rail  load '+load)
 for(const [name,r] of [['farCoast 1 (as shipped)',on],['farCoast 8 (the dial at its top = the old behaviour)',off]]){
  console.log('  '+name)
  console.log('    '+r.frames+' frames, '+r.cars+' cars at the end (peak '+r.carsSeen+')'
   +'   coastFrom '+r.coastFrom+' m (viewReach '+r.viewReach+')')
  console.log('    simulation steps '+r.simSteps+'   ground-body steps asked for '+r.bodySteps
   +'   FULL body steps run '+r.fullSteps+'  = '+r.fullShare+' per body per step')
  console.log('    car-steps on the cheap update '+r.farCarSteps+'   frames where a cheap car was in view '+r.farSeen
   +'   past the radius but inside its margin '+r.inMargin+(r.worstBreach?' (worst '+r.worstBreach+' m in)':'')
   +'   INSIDE the margin too '+r.breaches+(r.worstHard?' (worst '+r.worstHard+' m)':''))
  console.log('    time spent out of sight '+r.coastTime+' car-seconds over '+r.coastPath
   +' m of road  = '+r.coastSpeed+' m/s mean while nobody was looking')
  const seen=r.arrivals.concat(r.stillOut)
  const paths=seen.map(o=>o.path).sort((a,b)=>a-b)
  console.log('    '+r.arrivals.length+' cars came back into sight after '+MIN_COAST+' s or more away, '
   +r.stillOut.length+' were still away at the end; they had driven '
   +(paths.length?paths[0].toFixed(0)+' - '+paths[paths.length-1].toFixed(0)+' m, median '+paths[Math.floor(paths.length/2)].toFixed(0)+' m':'-'))
  if(verbose)for(const o of seen)console.log('      #'+o.id+' '+String(o.model).padEnd(9)+' away '+String(o.coast).padStart(5)
   +' s  drove '+String(o.path).padStart(6)+' m  v '+String(o.v).padStart(5)+'  at '+o.x+','+o.y+' on '+o.surface
   +(o.overlap?'  INSIDE ANOTHER CAR':'')+(o.finite?'':'  NOT FINITE'))
 }

 // 0. the check had something to look at
 assert(on.carsSeen>=CARS_MIN,'only '+on.carsSeen+' cars were ever in the world, under the '+CARS_MIN
  +' this check needs. Nothing below would have been asserted about a crowded simulation - which is '
  +'the "nothing was asserted" failure this repository has met more often than any other')
 assert(on.simSteps>200,'only '+on.simSteps+' simulation steps ran: the clock was effectively stopped')
 assert(on.coastFrom>0,'city/third.js never published g.coastFrom, so the simulation had no radius to '
  +'work from and every body kept the full step. Either nothing drew, or sync() stopped setting it - '
  +'in which case this optimisation is silently off and nothing else here can see that')

 // 1. NOTHING CHEAP IS ON SCREEN
 assert.equal(on.farSeen,0,on.farSeen+' times a car on the cheap kinematic update was IN VIEW in the '
  +'same frame. That is a car stuttering in front of the player, which is the one thing this cull may '
  +'never do. g.inView is checked inside traffic.js unseen() - if that is still true, the flag is '
  +'being set somewhere that does not ask')
 assert.equal(on.breaches,0,on.breaches+' times a car on the cheap update was inside the radius '
  +'third.js published BY MORE THAN the margin unseen() grants it - worst '+on.worstHard+' m past even '
  +'that. The ring exists because inView measures from a camera that lags and swings and because the '
  +'flag is set inside a simulation step and read a frame later; past the margin as well means the '
  +'radius is not being applied at all. ('+on.inMargin+' readings were inside the bare radius and '
  +'within its margin, which is the rule working.)')

 // 2. THE CHEAP PATH IS REALLY TAKEN - as a count of work, not as a flag
 assert(on.farCarSteps>0,'not one car-step ran on the cheap update over '+on.frames+' frames of '
  +'driving out to '+AWAY+' m and back. Either nothing is far (check coastFrom, printed above) or '
  +'traffic.js never sets the flag')
 assert(!on.noDial,'city/tune.js has no farCoast dial, so there is nothing in this build that drops a '
  +'car the player cannot see to a cheap update: every body in the world pays for a full physics step '
  +'whether anybody can see it or not. That is the build this check exists to be red on.')
 assert(Number.isFinite(traffic.COAST_MAX)&&Number.isFinite(traffic.COAST_SLOW),'city/traffic.js does '
  +'not export COAST_MAX and COAST_SLOW. Either this build has no far-traffic cull in it at all - in '
  +'which case the next assertion is the one that says so - or the constants have been renamed and '
  +'this check has been measuring against a margin of its own invention')
 assert(on.fullShare!=null&&on.fullShare<=FULL_SHARE_MAX,'the simulation ran a FULL body step for '
  +on.fullShare+' of every body in the world, per step, against a ceiling of '+FULL_SHARE_MAX
  +'. One per body is the behaviour of the build before far traffic was made cheap, so this is the '
  +'assertion that is red on it: nothing is being saved')

 // 3. TRAFFIC LEFT BEHIND KEPT DRIVING AND ARRIVED SOMEWHERE PLAUSIBLE.
 //
 // The population is every car that was out of sight for MIN_COAST seconds or more: the ones that
 // CAME BACK INTO SIGHT (the frame the player could first see them again - the moment this whole
 // thing is a trade about) plus the ones still away when the run ended.
 const coasted=on.arrivals.concat(on.stillOut)
 assert(coasted.length>=COASTED_MIN,'only '+coasted.length+' cars spent '+MIN_COAST+' s or more out of '
  +'sight over '+on.frames+' frames of driving out to '+AWAY+' m and back, under the '+COASTED_MIN
  +' this needs. The behaviour half of this check asserted nothing - which on the old build is exactly '
  +'what happens, because no car is ever on the cheap update at all')
 assert(on.arrivals.length>0,'not one car came back INTO sight after being away. Every figure below is '
  +'then about cars the player never met again, which is the easy half of this trade')
 {
  // the aggregate first: across every car-second spent out of sight, how fast was traffic actually
  // going? A build whose far cars are frozen reads 0 here however many of them there are.
  assert(on.coastSpeed!=null&&on.coastSpeed>=4,'traffic out of sight averaged '+on.coastSpeed+' m/s over '
   +on.coastTime+' car-seconds. THE CARS STOPPED BEHAVING. A row of cars standing where they were '
   +'abandoned, starting up again as the player comes back round the block, is the thing this cull '
   +'exists not to do, and it is worse than the frame it buys')
  assert(on.coastSpeed<=SPEED_MAX,'traffic out of sight averaged '+on.coastSpeed+' m/s, over the '
   +SPEED_MAX+' m/s ceiling for anything on an ordinary street. The cheap update is not holding it to '
   +'its own goal speed')
  const paths=coasted.map(o=>o.path).sort((a,b)=>a-b)
  const med=paths[Math.floor(paths.length/2)]
  const slowest=Math.min(...coasted.map(o=>o.pref))
  const want=MOVED_MIN(slowest)
  assert(med>=want,'the cars the player left behind drove a median of '+med.toFixed(1)+' m while out of '
   +'sight, against the '+want.toFixed(1)+' m a car at the slowest preferred speed in the group ('
   +slowest.toFixed(1)+' m/s) covers in '+MIN_COAST+' s at a third of it')
  const still=coasted.filter(o=>o.path<3)
  assert(still.length<=Math.floor(coasted.length*.34),still.length+' of '+coasted.length+' cars moved '
   +'less than three metres in their whole time out of sight. A red light or a queue stops a car and '
   +'that is correct behaviour, but a third of them at once is not a junction, it is a freeze')
 }
 for(const o of coasted){
  assert(o.finite,'car #'+o.id+' ('+o.model+') came back with a position, heading or speed that is '
   +'not a finite number. The cheap update has divided by something')
  assert(o.v<=SPEED_MAX,'car #'+o.id+' ('+o.model+') came back doing '+o.v+' m/s, over the '+SPEED_MAX
   +' m/s ceiling for anything on an ordinary street. The cheap update is accelerating it past what '
   +'its own p.accel and goal speed allow')
  assert(o.z<1.2,'car #'+o.id+' ('+o.model+') came back '+o.z+' m off the ground. A coasting car is '
   +'held at z 0 and is never put on a deck, so this is the full step finding it somewhere it could '
   +'not have driven to')
 }
 {
  const offRoad=coasted.filter(o=>!['road','bridge','stone','gravel','dirt'].includes(o.surface))
  assert(offRoad.length<=Math.floor(coasted.length*.2),offRoad.length+' of '+coasted.length+' cars the '
   +'player left behind came back standing on '+[...new Set(offRoad.map(o=>o.surface))].join(', ')
   +' rather than on a road. The cheap update follows civil()\'s own goal, which is a point in the '
   +'car\'s own lane, so coming back off the carriageway means it has stopped following it: '
   +offRoad.slice(0,4).map(o=>'#'+o.id+' at '+o.x+','+o.y+' on '+o.surface).join('; '))
  const stacked=coasted.filter(o=>o.overlap)
  assert(stacked.length<=Math.floor(coasted.length*.25),stacked.length+' of '+coasted.length+' cars '
   +'came back standing inside another car. gapAhead() in traffic.js is the one rule out of decide() '
   +'the cheap update keeps, precisely so that two cars in one lane cannot drift together while '
   +'nobody is looking: '+stacked.slice(0,4).map(o=>'#'+o.id+' at '+o.x+','+o.y).join('; '))
 }

 // 4. THE DIAL IS AN OFF SWITCH
 assert.equal(off.farCarSteps,0,'with TUNE.farCoast at the top of its range, '+off.farCarSteps+' car-'
  +'steps still ran on the cheap update. The top of a smoothness dial\'s range is the old behaviour in '
  +'city/tune.js and has to be exactly that, or the dial cannot be used to tell whether a fault is '
  +'this change\'s')
 assert(off.fullShare>FULL_SHARE_MAX,'with the dial at its top the simulation still ran a full body '
  +'step for only '+off.fullShare+' of every body per step. That is not the old behaviour, so either '
  +'the dial is not wired to the radius or something else is dropping bodies')

 console.log('PASS farcars: nothing on the cheap update was ever on screen ('+on.frames+' frames), the '
  +'simulation ran a full body step for '+on.fullShare+' of its bodies against '+off.fullShare
  +' with the dial off, and the '+coasted.length+' cars left out of sight drove a median of '
  +coasted.map(o=>o.path).sort((a,b)=>a-b)[Math.floor(coasted.length/2)].toFixed(0)+' m at '
  +on.coastSpeed+' m/s while nobody was looking ('+on.arrivals.length+' of them came back into sight).')
}catch(e){
 failed=true
 if(noAnswer(e)){console.error('FAIL: '+e.message);process.exit(1)}
 console.error('FAIL farcars: '+(e.message||e))
 if(!(e instanceof assert.AssertionError))console.error(e.stack)
 process.exitCode=1
}finally{clearTimeout(watchdog);await b.close();try{srv.srv.close()}catch{}}
if(!failed)process.exitCode=0
