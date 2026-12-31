#!/usr/bin/env node
// HOW MANY TIMES THE SIMULATION ASKS WHERE THE GROUND IS, PER BODY, PER STEP.
//
// WHY A COUNT AND NOT A FRAME TIME. PERFORMANCE.md's whole first half is the record of a world
// getting several times dearer to generate while the frame rate read 59.9 throughout, and
// tools/boxbudget.mjs exists for the same reason: anything pinned to a frame rate would pass today
// and pass after a regression. The number below is a property of the SIMULATION - how much work it
// asks for per body per step - so it reads the same on a loaded Mac, a quiet one and Robert's phone,
// and it cannot be flattered by a fast machine or slandered by a busy one.
//
// WHAT IT IS GUARDING. `ground()` in city/terrain.js is the single most expensive thing this game
// does: 13.8% of ALL the CPU in a throttled phone frame, measured with tools/simcost.mjs --callers,
// and it carries `logical()` - the most expensive single function in the game - inside it. The
// biggest asker by far is the per-body sweep in `city/game.js step()`, which for every body in the
// world, on every one of the 120 steps a second, reads the ground once at the top of the body loop,
// once at the top of `terrain()`, and FOUR TIMES UNDER THE WHEELS in `physics.js axlePoseTo` (5.9% of
// all CPU on its own). Anybody who adds another - a second pose, a grip probe, a shadow sample - adds
// it to every body on every step, and nothing else in this repository would say a word about it.
//
// The per-body figure is well above six because the sweep is not the only asker: the street-life
// drawing (`person` in streets.js), third.js's ground probes, `motorists.js roadGrade`, the fauna
// and the groundcover all ask too, and this counts every call in the process. That is deliberate -
// the number to defend is what the WHOLE FRAME asks per body in the simulation, because a new asker
// anywhere lands on the same function.
//
// IT ALSO HOLDS THE LATTICE CALL COUNT, which is the one that moves most and is easiest to undo by
// tidying. `alignment.js shiftTo` reads `lattice`'s one-entry memo at the call site instead of
// calling `lattice` to read it: a solve's five or six iterations are all in one 48 m chunk, so five
// in six were a function call that compared three numbers and returned. Measured here, that one line
// took `lattice` from 4,963 calls a step to 677 - 520,000 fewer calls a second. Put the call back and
// this check goes red by a factor of seven, which is what a ceiling is for.
//
// THE THROTTLE IS NOT NEEDED HERE AND THAT IS WORTH SAYING OUTRIGHT, because tools/onceperframe.mjs
// next door cannot be believed without one. The thing this measures is a RATIO of counts - calls
// divided by body-steps - and a CPU throttle changes how many steps happen in a second, not how many
// questions each step asks. It runs unthrottled because that is faster and asserts exactly the same
// thing. What it does need, and checks, is that a real crowded simulation was running: a count taken
// with no traffic about, or with the clock stopped, is the "nothing was asserted" failure this
// repository has met more often than any other.
//
// HOW THE COUNTS ARE TAKEN. V8's own precise coverage (`Profiler.startPreciseCoverage` with
// callCount), snapshotted before and after the window and subtracted. Nothing is wrapped, nothing is
// patched, and no counter is added to the hottest function in the game to measure it - which matters,
// because a counter on a path called 300,000 times a second is a cost the check itself introduces.
//
//   node tools/simbudget.mjs
//   node tools/simbudget.mjs --seconds 12 --at -360,600 --verbose
import assert from 'node:assert/strict'
import {open,serve,sleep,until} from './cdp.mjs'
const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const secs=+(arg('seconds',8)),at=arg('at','648,408'),seed=arg('seed','413')
const verbose=args.includes('--verbose')

// ------------------------------------------------------------------ the ceilings
// Measured on the build that introduced this check, at 648,408 (Old town) on seed 413, one player,
// parked, with 48-61 cars about. Each is the measured figure with room for the ordinary wobble in
// which bodies are where - never room for another question per body.
// Measured at 648,408 (Old town) on seed 413, one player, parked, 48 bodies a step, 1,201 steps over
// ten seconds - the same run printed by --verbose. "before" is the tree this work branched from,
// 348c4fd, measured with this same file on the same machine within the hour.
//                            before   after   ceiling
// ground  per body-step       13.95   13.14     13.6
// logical per body-step       17.55   15.25     16.0
// lattice per body-step      101.70   14.05     25.0
const GROUND_PER_BODYSTEP = 13.6
const LOGICAL_PER_BODYSTEP = 16.0
const LATTICE_PER_BODYSTEP = 25.0
// A floor as well as a ceiling, because the way this check fails for the wrong reason is by measuring
// a game with nothing in it: no traffic, a stopped clock, a page that never started.
const LEAST_BODIES = 12
const LEAST_STEPS = 200

const {srv,url}=await serve()
let b=null
let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 9 minutes while '+phase+'. NOTHING WAS ASSERTED - read this as '
  +'"could not run", never as a pass and never as a fault. `node tools/reap.mjs` lists orphans.')
 process.exit(1)
},9*60*1000)
watchdog.unref?.()
const done=async code=>{clearTimeout(watchdog);if(b)try{await b.close()}catch{};try{srv.close()}catch{};if(code)process.exit(code)}

try{
 phase='opening the page'
 b=await open('about:blank',{w:844,h:390})
 // The phone before the page loads - city/third.js decides about multisampling when the renderer is
 // constructed. It changes nothing this check counts, but it keeps the configuration the same as
 // tools/phonecost.mjs and tools/simcost.mjs, so the three can be read against each other.
 await b.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:2,mobile:true})
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5}).catch(()=>{})
 await b.send('Page.navigate',{url:url+'/index.html?dev=1&nocloud=1&seed='+seed+'&cb='+Date.now()})
 phase='waiting for window.SC'
 const ready=await until(()=>b.probe('!!window.SC'),{ms:180000,what:'window.SC'})
 assert(ready.ok,(ready.ok?'':ready.explain())+' the game never started. NOTHING WAS ASSERTED.')
 phase='starting the game'
 await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
  const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
  {ms:150000,what:'the game clock'})
 assert(ran.ok,(ran.ok?'':ran.explain())+' A paused game asks nothing and would pass this. NOTHING WAS ASSERTED.')
 await b.eval('window.__dev.prefs.view=0')
 phase='teleporting to '+at
 const [x,y]=String(at).split(',').map(Number)
 let stood=false
 for(let t=1;t<=3&&!stood;t++){
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
  await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
  await sleep(1600)
  const p=await b.eval('const q=window.__dev.g.p;return [q.x,q.y]')
  if(Math.hypot(p[0]-x,p[1]-y)<=12)stood=true
 }
 assert(stood,'the teleport never took - this would have counted somewhere else. NOTHING WAS ASSERTED.')
 await sleep(2500)

 phase='counting'
 await b.send('Profiler.enable')
 await b.send('Profiler.startPreciseCoverage',{callCount:true,detailed:false})
 const tally=async()=>{
  const cov=await b.send('Profiler.takePreciseCoverage')
  const out=new Map()
  for(const s of cov.result){
   const file=(s.url||'').split('/').pop()
   if(!file.endsWith('.js'))continue
   for(const f of s.functions){
    if(!f.ranges.length)continue
    out.set((f.functionName||'(anon)')+' '+file,f.ranges[0].count)
   }
  }
  return out
 }
 const first=await tally()
 // Count the steps and the bodies in them from inside the page. `g.step` is an object method, so this
 // is a wrap on the game rather than a change to it, and it is put back before anything is read.
 const live=await b.eval(`
  const g=window.__dev.g,real=g.step.bind(g)
  let steps=0,bodies=0
  g.step=i=>{steps++;bodies+=g.cars.length;return real(i)}
  await new Promise(res=>{const t0=performance.now()
   // The car is pinned: autoGas is on for every touch device, so a "parked" car drives 43 m in eight
   // seconds and would count a different district's traffic at the end than at the start.
   const tick=()=>{const q=g.p;q.x=${x};q.y=${y};q.v=0;q.vx=0;q.vy=0
    if(performance.now()-t0<${secs*1000})requestAnimationFrame(tick);else res()}
   requestAnimationFrame(tick)})
  g.step=real
  return {steps,bodies,cars:g.cars.length,zone:(g.world.at(g.p.x,g.p.y)||{}).zone,t:g.t}
 `,{timeoutMs:secs*1000+200000})
 const second=await tally()
 await b.send('Profiler.stopPreciseCoverage')

 const delta=n=>(second.get(n)||0)-(first.get(n)||0)
 const steps=live.steps, bodySteps=live.bodies
 const perBody=n=>delta(n)/Math.max(1,bodySteps)
 const perStep=n=>delta(n)/Math.max(1,steps)

 assert(steps>=LEAST_STEPS,'only '+steps+' simulation steps ran in '+secs+' s - the clock was all but '
  +'stopped, so the ratios below are about nothing. NOTHING WAS ASSERTED.')
 assert(bodySteps/Math.max(1,steps)>=LEAST_BODIES,'only '
  +(bodySteps/Math.max(1,steps)).toFixed(1)+' bodies were in the simulation per step. This check is '
  +'about what the per-body sweep costs and there were barely any bodies in it, so a regression in '
  +'that sweep could not show. NOTHING WAS ASSERTED.')
 assert(delta('ground terrain.js')>0,'city/terrain.js ground() was never called in '+steps+' steps. '
  +"Either the counters did not attach or this place has no ground, and neither is a pass. NOTHING WAS ASSERTED.")

 const lines=[
  ['ground   terrain.js',  perBody('ground terrain.js'),  GROUND_PER_BODYSTEP],
  ['logical  alignment.js',perBody('logical alignment.js'),LOGICAL_PER_BODYSTEP],
  ['lattice  alignment.js',perBody('lattice alignment.js'),LATTICE_PER_BODYSTEP]]
 console.log('sim budget: '+steps+' steps over '+secs+' s in '+live.zone+', '
  +(bodySteps/steps).toFixed(1)+' bodies a step ('+live.cars+' now), seed '+seed+' at '+at)
 for(const [name,v,cap] of lines)
  console.log('  '+name.padEnd(22)+v.toFixed(2).padStart(6)+' calls per body-step   (ceiling '+cap+')')
 if(verbose)for(const n of ['lattice alignment.js','shiftTo alignment.js','grid terrain.js',
  'surface world.js','groundSurface world.js','near world.js','data alignment.js'])
  console.log('    '+n.padEnd(24)+perStep(n).toFixed(1).padStart(8)+' calls per STEP')

 const over=lines.filter(([,v,cap])=>v>cap)
 assert(!over.length,over.map(([name,v,cap])=>name.trim()+' is asked '+v.toFixed(2)
  +' times per body per step, over its ceiling of '+cap).join('; ')
  +'.\nThe simulation asks where the ground is six times for every body in it, every step, 120 times '
  +'a second: once at the top of the body loop in city/game.js, once at the top of game.js terrain(), '
  +'and four times under the wheels in physics.js axlePose. A seventh question is not a seventh of a '
  +'cost - `ground()` carries `logical()`, the most expensive function in this game, and the per-body '
  +'sweep is where most of its calls come from (PERFORMANCE.md, "Twelve frames a second on a phone"). '
  +'Three things in particular, if one of them has been undone:\n'
  +'  * game.js groundUnder - the reading at the top of the body loop reuses the one terrain() already '
  +'took when the body has not moved since (86.9% of body-steps). Lose it and `ground` goes up ~0.9.\n'
  +'  * alignment.js shiftTo - it reads lattice\'s one-entry memo at the call site. Call `lattice` to '
  +'read it again and `lattice` goes from 14 per body-step to over 100.\n'
  +'  * game.js - the phone`s "who would ring you" state machine is polled eight times a second, not '
  +'on every step. Hale the tow truck\'s quote searches up to 480 points for a road, and on every step '
  +'that was 2.1% of all CPU, worst exactly when the player is already stuck.')
 console.log('sim budget: the per-body sweep is within its budget.')
 await done(0)
}catch(e){
 console.error(e&&e.stack||e)
 await done(1)
}
