#!/usr/bin/env node
// TOOL, not a check - a PAIRED, INTERLEAVED frame measurement of two worktrees at a phone viewport.
//
// WHY IT HAS TO BE PAIRED. This Mac has been at load 5-45 all day and PERFORMANCE.md records the same
// unchanged code measuring 1.0 ms and 3.9 ms twenty minutes apart. A "before" run and an "after" run
// taken one after the other are two measurements of the machine, not of the change. So this serves
// BOTH trees at once, on ports the OS hands out (so there is no port to collide over), and alternates
// between them in ONE browser process - before, after, before, after - with the car pinned to one
// coordinate in both halves. Machine drift then falls on both halves instead of on one, and the thing
// to read is the PAIRS, not the ranges.
//
//   node tools/simpairs.mjs --before /path/to/clean-worktree --pairs 6
//   node tools/simpairs.mjs --before ../SmashyCity-simbefore --after . --seconds 8 --at 648,408
//
// A THROTTLED NUMBER IS NOT A NUMBER ABOUT THIS MAC. The rate and the load are printed on every row.
// The run REFUSES to report anything if the throttle did not take (tools/onceperframe.mjs's rule: an
// unthrottled phone viewport reads 16.6 ms on this machine and would call every change free).
//
// THE CAR IS PINNED IN BOTH HALVES and the zone is printed for each, because `autoGas` is on for
// every touch device and a "parked" car still drives 43 m in eight seconds - PERFORMANCE.md's second
// phone trap, which turned five paired runs of one coordinate into three different districts.
//
// ALWAYS RUN THE NULL FIRST, WITH --before AND --after ON THE SAME PATH. That is not caution, it is
// the first thing this tool measured, and the first two designs of it both failed that test:
//
//  * ONE BROWSER, SAMPLE IMMEDIATELY: 0.87x, 0.99x, 0.88x on identical trees - zero of three pairs to
//    the "after", on code that was the same code. The half loaded SECOND into a browser that had
//    already built and torn down a WebGL context and a few hundred chunks of world ran about 10%
//    slower. A 10% bias would have swallowed or invented every change worth making here.
//  * A FRESH BROWSER PER HALF: the bias went, and the variance exploded - 79.8 ms then 30.6 ms on the
//    same tree in neighbouring runs, a 2.6x spread, because the first seconds of a brand new Chrome
//    are its own GPU process starting and the whole game being JITted.
//
// So: ONE browser, and a WARM-UP SAMPLE THAT IS THROWN AWAY in every half, taken after the throttle
// is already on. Settling costs ten seconds a half and buys back the only thing that matters - that
// the two halves are measured in the same state. The null run is printed in PERFORMANCE.md beside the
// real one, because a paired instrument with an unmeasured bias is worse than no instrument.
//
// AND THEN THE NULL SHOWED SOMETHING WORSE, WHICH IS WHY THIS TOOL REPORTS A SECOND NUMBER. With the
// bias gone the SPREAD was still 0.74x, 1.89x, 1.20x, 0.93x on identical trees - and the cause is not
// the machine, which sat at load 4 to 6 with `city.quality` pinned at 0.6 in every one of them. It is
// that TWO PAGE LOADS ARE TWO DIFFERENT WORLDS: the fleet is spawned with Math.random(), so one run
// carries 48 cars and the next 61, and the per-body sweep this agent came to measure is 27% bigger in
// the second before anything is changed. A frame median cannot see past that.
//
// So the headline figure here is `step us/body` - the microseconds of CPU spent inside `g.step`,
// divided by the number of bodies that were in it. It is the simulation on its own, with the drawing
// half and the fleet size both divided out, and on the null it repeats several times tighter than the
// frame median does. The frame p50 is still printed, and is still the number a player feels, but on
// a change worth a few per cent it will say CANNOT TELL and that is the correct answer.
import {open,sleep,until} from './cdp.mjs'
import {writeFileSync} from 'fs'
import http from 'node:http'
import path from 'node:path'
import fs from 'node:fs'
import os from 'os'
const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const HERE=path.join(path.dirname(new URL(import.meta.url).pathname),'..')
const beforeDir=path.resolve(arg('before','')||'')
const afterDir=path.resolve(arg('after',HERE))
const pairs=+(arg('pairs',6)),secs=+(arg('seconds',8)),throttle=+(arg('throttle',6))
const warm=+(arg('warm',10))   // seconds of throttled running thrown away before each sample
const at=arg('at','648,408'),seed=arg('seed','413'),view=+(arg('view',0)),out=arg('json')
const portrait=args.includes('--portrait')
const W=portrait?390:844,H=portrait?844:390
if(!beforeDir||!fs.existsSync(path.join(beforeDir,'index.html')))
 {console.error('need --before <a worktree with index.html in it>');process.exit(1)}

const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
 '.woff':'font/woff','.webp':'image/webp','.png':'image/png','.json':'application/json',
 '.svg':'image/svg+xml','.avif':'image/avif','.jpg':'image/jpeg'}
// Its own server per tree, on a port the OS chose. `listen(0)` is why the port trap that has caught
// eight agents cannot catch this one: nothing is ever asked for a port somebody else might hold.
const serveDir=root=>new Promise(res=>{
 const srv=http.createServer((req,r)=>{
  let u=decodeURIComponent(req.url.split('?')[0]);if(u.endsWith('/'))u+='index.html'
  const f=path.join(root,u)
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'})
  fs.createReadStream(f).pipe(r)
 })
 srv.listen(0,'127.0.0.1',()=>res({srv,url:'http://127.0.0.1:'+srv.address().port}))
})

let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 40 minutes while '+phase+'. NOTHING WAS MEASURED - read this as '
  +'"could not run", never as a result. `node tools/reap.mjs` lists browsers whose script is gone.')
 process.exit(1)
},40*60*1000)
watchdog.unref?.()

const sides={before:await serveDir(beforeDir),after:await serveDir(afterDir)}
const [x,y]=String(at).split(',').map(Number)
const rows=[]
let b=null
const shut=async()=>{if(b){try{await b.close()}catch{}b=null}}
try{
 b=await open('about:blank',{w:1280,h:800})
 // The phone goes on BEFORE the game's page is ever fetched, and stays set across every navigation
 // below: city/third.js decides whether to ask for multisampling when the renderer is constructed,
 // which is during page load, so an override applied to a running game measures a desktop renderer in
 // a phone-shaped window.
 await b.send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:2,mobile:true})
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5}).catch(()=>{})
 const run=async(side,pair)=>{
  phase='pair '+pair+' '+side+': loading'
  await b.send('Emulation.setCPUThrottlingRate',{rate:1})
  await b.send('Page.navigate',{url:sides[side].url+'/index.html?dev=1&nocloud=1&seed='+seed+'&cb='+Date.now()})
  const ready=await until(()=>b.probe('!!window.SC'),{ms:180000,what:'window.SC'})
  if(!ready.ok)throw new Error(side+': '+ready.explain()+' NOTHING WAS MEASURED.')
  await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
   const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
  const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
   {ms:150000,what:'the game clock'})
  if(!ran.ok)throw new Error(side+': '+ran.explain()+' A paused game measures perfectly and says nothing.')
  await b.eval('window.__dev.prefs.view='+view)
  phase='pair '+pair+' '+side+': teleporting'
  let stood=false
  for(let t=1;t<=3&&!stood;t++){
   await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
   await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
   await sleep(1600)
   const p=await b.eval('const q=window.__dev.g.p;return [q.x,q.y]')
   if(Math.hypot(p[0]-x,p[1]-y)<=12)stood=true
  }
  if(!stood)throw new Error(side+': the teleport never took - this half would have measured elsewhere.')
  await sleep(2200)
  await b.send('Emulation.setCPUThrottlingRate',{rate:throttle})
  await sleep(1200)
  // THE WARM-UP SAMPLE, THROWN AWAY. The page is driven for `warm` seconds under the throttle, with
  // the car pinned exactly as the real sample will pin it, and the numbers are discarded. This is
  // what took the null run's 10% position bias out: whatever the second half of a pair was paying for
  // - a torn-down WebGL context, a world still being collected, code not yet JITted at the throttled
  // speed - it pays here instead of inside the measurement.
  phase='pair '+pair+' '+side+': warming up'
  await b.eval(`
   const g=window.__dev.g
   await new Promise(res=>{const t0=performance.now()
    const tick=()=>{const q=g.p;q.x=${x};q.y=${y};q.v=0;q.vx=0;q.vy=0
     if(performance.now()-t0<${warm*1000})requestAnimationFrame(tick);else res()}
    requestAnimationFrame(tick)})
   return 1`,{timeoutMs:warm*1000+200000})
  phase='pair '+pair+' '+side+': sampling'
  const r=await b.eval(`
   const d=window.__dev,th=d.third,gl=th.gl,g=d.g
   const realRender=gl.render.bind(gl),realStep=g.step.bind(g)
   let renders=0,raf=0
   gl.render=(s,c)=>{renders++;return realRender(s,c)}
   const dts=[],qs=[]
   // The simulation measured on its own: the wall clock across g.step, and the bodies that were in
   // it. Two performance.now() calls a step, in BOTH halves of every pair, so whatever they cost
   // falls on both. The fleet size is read before the step, because the step itself can retire a car.
   // (No backticks in here: this whole block is a template literal - the same trap as syntax.txt.)
   let stepMs=0,stepN=0,bodyN=0
   g.step=i=>{bodyN+=g.cars.length;stepN++;const s0=performance.now();const r=realStep(i);stepMs+=performance.now()-s0;return r}
   const t0=performance.now();let prev=t0,first=true
   await new Promise(res=>{
    const tick=()=>{const now=performance.now();raf++
     const q=g.p;q.x=${x};q.y=${y};q.v=0;q.vx=0;q.vy=0
     if(first)first=false;else{dts.push(now-prev);qs.push(d.city.quality==null?1:d.city.quality)}
     prev=now
     if(now-t0<${secs*1000})requestAnimationFrame(tick);else res()}
    requestAnimationFrame(tick)})
   const wall=performance.now()-t0
   gl.render=realRender;g.step=realStep
   const pc=(a,p)=>{const s=a.slice().sort((u,v)=>u-v);return s.length?s[Math.min(s.length-1,Math.floor(p*s.length))]:0}
   return {wall,raf,renders,steps:stepN,frames:dts.length,
    stepMs:+stepMs.toFixed(1),bodySteps:bodyN,
    usPerBody:+(bodyN?stepMs*1000/bodyN:0).toFixed(2),
    stepShare:+(100*stepMs/wall).toFixed(1),
    p50:+pc(dts,.5).toFixed(1),p95:+pc(dts,.95).toFixed(1),worst:+Math.max(...dts).toFixed(1),
    stepsPerSec:+(stepN/(wall/1000)).toFixed(0),rendersPerFrame:+(renders/Math.max(1,raf)).toFixed(2),
    qmin:Math.min(...qs),qmax:Math.max(...qs),pixels:th.canvas.width*th.canvas.height,
    probe:(()=>{const s0=performance.now();let z=0;for(let i=0;i<4e6;i++)z+=i%7*1.0000001;return +(performance.now()-s0).toFixed(2)+(z>1e99?1:0)})(),
    zone:(g.world.at(g.p.x,g.p.y)||{}).zone,cars:g.cars.length,chunkMeshes:th.chunks.size,
    streetBoxes:th.streets?th.streets.mesh.count:0,calls:gl.info.render.calls,tris:gl.info.render.triangles}
  `,{timeoutMs:secs*1000+200000})
  await b.send('Emulation.setCPUThrottlingRate',{rate:1})
  // ASK THE THROTTLE, NOT THE FRAME RATE. This used to refuse any half that came back faster than
  // 45 fps, on the reasoning that an unthrottled phone viewport reads 16.6 ms on this Mac so
  // anything near 60 means the rate was never applied. That bound was correct when it was written -
  // the game ran at twelve frames a second under a 6x throttle - and it became a bound that fails
  // on a HEALTHY build the moment the drawing half was halved: on 2026-12-31 this tool refused to
  // measure anything at all because the tree it was pointed at ran at 45.2 fps. AUDIT.md calls this
  // "a number derived from a premise outlives the premise", and the cure it prescribes is to measure
  // the premise. So: a fixed arithmetic loop, timed inside the page while the throttle is on and
  // again with it off, in the same page a moment apart. The ratio IS the throttle, it is a property
  // of the emulation rather than of the game, and no amount of making the game faster can move it.
  const free=await b.eval(`const s0=performance.now();let z=0;for(let i=0;i<4e6;i++)z+=i%7*1.0000001
   return +(performance.now()-s0).toFixed(2)+(z>1e99?1:0)`)
  r.fps=+(1000/r.p50).toFixed(1)
  r.load=os.loadavg()[0].toFixed(1)
  r.probeFree=free
  r.throttleSeen=free>0?+(r.probe/free).toFixed(2):0
  if(r.frames<10)throw new Error(side+': only '+r.frames+' animation frames in '+Math.round(r.wall)
   +' ms - too few to form a median. NOTHING WAS ASSERTED.')
  // Half the nominal rate, because the loop is not purely CPU-bound and the two timings are taken a
  // second apart on a shared Mac; measured on 2026-12-31 the ratio reads 5.5-6.2 at a nominal 6.
  // Mutation: run this tool with --throttle 1 and the ratio comes back at about 1.0 and it refuses.
  if(throttle>1&&!(r.throttleSeen>=throttle*.5))throw new Error(side+': a fixed arithmetic loop in '
   +'the page took '+r.probe+' ms with the '+throttle+'x throttle on and '+free+' ms with it off - a '
   +'ratio of '+r.throttleSeen+' where '+throttle+' was asked for. THE THROTTLE DID NOT TAKE, so '
   +'nothing here is a phone measurement. NOTHING WAS MEASURED.')
  return r
 }

 console.log('simpairs: '+pairs+' alternating pairs, '+secs+' s each after '+warm+' s of warm-up thrown away, seed '+seed+' at '+at+' view '+view
  +'  viewport '+W+'x'+H+' dpr 2 touch  CPU SLOWED '+throttle+'x (NOT a number about this Mac)')
 console.log('  before  '+beforeDir)
 console.log('  after   '+afterDir)
 console.log('')
 console.log('pair   step us/body b -> a   ratio |  before p50        after p50         ratio   load b/a   cars b/a')
 for(let i=1;i<=pairs;i++){
  // alternate which half goes first, so a warm-up or a drift inside a pair does not always land on
  // the same side of it
  const order=i%2?['before','after']:['after','before']
  const got={}
  for(const side of order)got[side]=await run(side,i)
  const ratio=got.before.p50/got.after.p50
  const sratio=got.before.usPerBody/got.after.usPerBody
  rows.push({pair:i,first:order[0],before:got.before,after:got.after,
   ratio:+ratio.toFixed(2),sratio:+sratio.toFixed(3)})
  console.log(String(i).padEnd(6)
   +(got.before.usPerBody+' -> '+got.after.usPerBody).padEnd(22)
   +(sratio.toFixed(2)+'x').padEnd(8)+'| '
   +(got.before.p50+' ms ('+got.before.fps+' fps)').padEnd(19)
   +(got.after.p50+' ms ('+got.after.fps+' fps)').padEnd(19)
   +(ratio.toFixed(2)+'x').padEnd(8)
   +(got.before.load+' / '+got.after.load).padEnd(11)
   +(Math.round(got.before.bodySteps/got.before.steps)+' / '+Math.round(got.after.bodySteps/got.after.steps)))
 }
 const med=a=>{const s=a.slice().sort((u,v)=>u-v);return s.length%2?s[(s.length-1)/2]:(s[s.length/2-1]+s[s.length/2])/2}
 const bp=med(rows.map(r=>r.before.p50)),ap=med(rows.map(r=>r.after.p50))
 const wins=rows.filter(r=>r.ratio>1).length
 const bs=med(rows.map(r=>r.before.usPerBody)),as=med(rows.map(r=>r.after.usPerBody))
 const swins=rows.filter(r=>r.sratio>1).length
 console.log('')
 console.log('THE SIMULATION ON ITS OWN - microseconds of CPU inside g.step per body in it')
 console.log('  median   before '+bs.toFixed(2)+' us/body   after '+as.toFixed(2)+' us/body   '
  +(bs/as).toFixed(3)+'x   ('+(100*(1-as/bs)).toFixed(1)+'% off the simulation)')
 console.log('  pairs the after won: '+swins+' of '+rows.length+'   smallest '
  +Math.min(...rows.map(r=>r.sratio)).toFixed(3)+'x   largest '+Math.max(...rows.map(r=>r.sratio)).toFixed(3)+'x')
 console.log('  g.step was '+med(rows.map(r=>r.before.stepShare))+'% of the wall clock before, '
  +med(rows.map(r=>r.after.stepShare))+'% after')
 console.log('')
 console.log('THE WHOLE FRAME - what a player feels, and the noisier half of this report')
 console.log('median   before '+bp.toFixed(1)+' ms ('+(1000/bp).toFixed(1)+' fps)   after '+ap.toFixed(1)
  +' ms ('+(1000/ap).toFixed(1)+' fps)   '+(bp/ap).toFixed(2)+'x at the medians')
 console.log('pairs the after won: '+wins+' of '+rows.length
  +'   smallest ratio '+Math.min(...rows.map(r=>r.ratio)).toFixed(2)+'x'
  +'   largest '+Math.max(...rows.map(r=>r.ratio)).toFixed(2)+'x')
 // THE ODDS ARE OF WHAT WAS SEEN, NOT OF A CLEAN SWEEP. This line used to print 2^n whatever `wins`
 // was, so a null that came back 6 of 8 - a perfectly ordinary coin toss - was reported as "one
 // chance in 256", which is the probability of EIGHT of eight. It is the sign test's one-sided tail:
 // the chance of `wins` or more out of n, each a coin toss. 8 of 8 is 1 in 256; 6 of 8 is 1 in 6.9.
 // A measurement tool that overstates its own significance is the one kind of bug that cannot be
 // caught by reading the number it produces.
 {const n=rows.length
  let tail=0,c=1
  for(let k=0;k<=n;k++){if(k>=wins)tail+=c;c=c*(n-k)/(k+1)}
  const odds=Math.pow(2,n)/tail
  console.log('READ THE PAIRS, NOT THE RANGES. '+wins+' of '+n+' or better in one direction is one '
   +'chance in '+(odds>=10?Math.round(odds):odds.toFixed(1))+' if the change does nothing.')}
 console.log('steps a second   before '+med(rows.map(r=>r.before.stepsPerSec))+'   after '+med(rows.map(r=>r.after.stepsPerSec))
  +'      renders per animation frame   before '+med(rows.map(r=>r.before.rendersPerFrame))+'   after '+med(rows.map(r=>r.after.rendersPerFrame)))
 console.log('drawn pixels     before '+med(rows.map(r=>r.before.pixels))+'   after '+med(rows.map(r=>r.after.pixels))
  +'      cars  before '+med(rows.map(r=>r.before.cars))+'   after '+med(rows.map(r=>r.after.cars)))
 // The throttle, measured rather than assumed: a fixed arithmetic loop in the page with the rate on
 // against the same loop with it off. This is what makes any of the above a phone measurement.
 console.log('throttle, measured   asked '+throttle+'x   seen '+med(rows.map(r=>r.before.throttleSeen))
  +'x before, '+med(rows.map(r=>r.after.throttleSeen))+'x after'
  +'   (a fixed arithmetic loop in the page, throttled against free)')
 if(out)writeFileSync(out,JSON.stringify({beforeDir,afterDir,at,seed,view,throttle,secs,rows},null,1))
}catch(e){console.error(e&&e.stack||e);process.exitCode=1}
finally{clearTimeout(watchdog);await shut();for(const s of Object.values(sides))try{s.srv.close()}catch{}}
