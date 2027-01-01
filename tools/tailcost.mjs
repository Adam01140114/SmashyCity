#!/usr/bin/env node
// TOOL, not a check - WHAT THE LONG FRAMES ARE DOING, while the car is MOVING.
//
// WHY THIS EXISTS AND WHY tools/phonecost.mjs IS NOT IT. phonecost measures a PARKED car, on
// purpose and for a good reason (a before and an after taken in two different places is not a
// comparison - PERFORMANCE.md trap 3). But a parked car has no tail: the spikes a player feels are
// chunks entering the view, meshes being built, the distant relief being recentred, traffic being
// spawned and the world being GENERATED as you cross a chunk boundary. None of those happen to a
// car that is standing still. Robert asked for "a smooth 60fps at all times"; the median is within
// half a frame of 60 and the 95th percentile is at 41 fps. THE TAIL IS THE JOB, and nothing here
// measured it while driving.
//
// WHAT IT DOES DIFFERENTLY
//
//  * IT DRIVES. Either on a rail (default - the car is placed along a fixed straight route at a
//    fixed speed, every frame) or with the throttle held (--real). The rail exists because a tail
//    needs a PAIRED before/after over the SAME GROUND: two runs of held throttle diverge at the
//    first kerb and then measure two different routes, which is exactly the trap phonecost parks to
//    avoid. On the rail both halves cross the same chunk boundaries at the same metres.
//  * IT ATTRIBUTES EVERY FRAME. g.step, world.stream (inside it), third.drive, sync, far, chunk,
//    the street sweep, three.js's own render and the horizon are each wrapped and summed PER FRAME,
//    so the worst frames can be printed with what they were doing instead of guessed at.
//  * IT REPORTS HOW MANY FRAMES EACH FIGURE RESTS ON. p99 over 100 frames is one frame and is not a
//    p99 (AUDIT.md, "a check that was never powered enough to make its own statement"). Default is
//    60 s, which at a phone-class frame time is 2,500-3,500 frames: p99 is 25-35 of them.
//
//   node tools/tailcost.mjs                          60 s, rail at 18 m/s, 6x throttle, seed 413
//   node tools/tailcost.mjs --seconds 90 --speed 24
//   node tools/tailcost.mjs --real                   hold the throttle instead of railing
//   node tools/tailcost.mjs --json out.json --label before
//
// A THROTTLED NUMBER IS NOT A NUMBER ABOUT THIS MAC. Say the rate and the load average every time.
// PERFORMANCE.md: take these at load 15 or under, and prefer PAIRED runs to before-and-after.
import {open,sleep,until,serve,noAnswer} from './cdp.mjs'
import {writeFileSync} from 'fs'
import os from 'os'

const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const throttle=+(arg('throttle',6)),secs=+(arg('seconds',60)),at=arg('at','648,408')
const seed=arg('seed','413'),view=+(arg('view',0)),out=arg('json'),label=arg('label','')
const speed=+(arg('speed',18)),heading=+(arg('heading',0)),worstN=+(arg('worst',12))
const real=args.includes('--real'),portrait=args.includes('--portrait')
// THE PICTURE IS PINNED, AND THAT WAS LEARNED THE HARD WAY. city/main.js's governor spends
// resolution to defend the frame rate and gives it back after five smooth seconds, so a build with
// FEWER long frames is handed a BIGGER picture and then measured drawing it. Two paired runs showed
// it: the halves came back at quality 0.6-0.8 and 0.6-1.0 and the smoother build read slower,
// because it was drawing up to (1/.6)^2 = 2.8x the pixels on some frames. PERFORMANCE.md trap 2 is
// the same fault in the other direction. Both halves now draw exactly the same pixels.
const quality=arg('quality','0.6')==='off'?null:+arg('quality',.6)
const W=portrait?390:844,H=portrait?844:390
const [x0,y0]=String(at).split(',').map(Number)

let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 20 minutes while '+phase+'. NOTHING WAS MEASURED - read this as '
  +'"could not run", not as a result.')
 process.exit(1)
},20*60*1000)
watchdog.unref?.()

const srv=await serve()
// A blank page first, then the phone, then the game: city/third.js decides whether to ask for
// multisampling while the page loads (PERFORMANCE.md, "Twelve frames a second on a phone", trap 1).
const b=await open('about:blank',{w:1280,h:800})
try{
 phase='setting the phone viewport'
 await b.send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:2,mobile:true})
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5}).catch(()=>{})
 await b.send('Page.navigate',{url:srv.url+'/index.html?dev=1&seed='+seed+'&cb='+Date.now()})
 phase='waiting for window.SC'
 const ready=await until(()=>b.probe('!!window.SC'),{ms:150000,what:'window.SC'})
 if(!ready.ok)throw new Error(ready.explain()+' NOTHING WAS MEASURED.')
 phase='starting the game'
 await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
  const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),{ms:120000,what:'the game clock'})
 if(!ran.ok)throw new Error(ran.explain()+' A paused game measures perfectly and tells you nothing.')
 await b.eval('window.__dev.prefs.view='+view)
 phase='teleporting to '+at
 let stood=false
 for(let t=1;t<=3&&!stood;t++){
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
  await b.eval(`window.__dev.go(${x0},${y0});window.__dev.g.world.stream(${x0},${y0},3);return 1`)
  await sleep(1600)
  const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
  if(Math.hypot(p[0]-x0,p[1]-y0)<=12)stood=true
 }
 if(!stood)throw new Error('the teleport never took - this would have measured somewhere else.')
 await sleep(2200)
 if(throttle>1)await b.send('Emulation.setCPUThrottlingRate',{rate:throttle})
 await sleep(1200)

 phase=real?'driving on the throttle and sampling':'driving on the rail and sampling'
 if(real)await b.eval(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',bubbles:true}));return 1`)

 // ---- the measured run. Everything below runs in the page. -------------------------------------
 // NOTE for anyone editing this: it is a template literal, so no backticks and no ${ } that is not
 // meant as a substitution (Hand Off/syntax.txt's rule, which bites here too).
 const r=await b.eval(`
  const d=window.__dev,th=d.third,gl=th.gl,g=d.g,wd=g.world
  const B={}            // the current frame's buckets, in ms
  const zero=()=>{B.step=0;B.stream=0;B.drive=0;B.sync=0;B.far=0;B.chunk=0;B.streets=0;B.render=0;B.horizon=0;B.shadow=0;B.ground=0;B.nChunk=0;B.nFar=0;B.nStream=0;B.nStep=0;B.marks=0;B.env=0;B.drop=0;B.cars=0}
  zero()
  const wrap=(o,k,key,count)=>{const f=o[k];if(!f||f.__tc)return
   const w=function(){const t=performance.now();try{return f.apply(this,arguments)}finally{B[key]+=performance.now()-t;if(count)B[count]++}}
   w.__tc=f;o[k]=w}
  wrap(g,'step','step','nStep')
  wrap(wd,'stream','stream','nStream')
  wrap(th,'drive','drive')
  wrap(th,'sync','sync')
  // far() is the one-call entry; farTick/farSlice/farCommit are the per-frame path. All four are
  // summed into one bucket, because the question is "what did the distant relief cost this frame",
  // and wrapping only far() is how an earlier run of this tool reported 0 ms of relief and put 128 ms
  // of it into "sync, other" instead.
  wrap(th,'far','far','nFar')
  wrap(th,'farTick','far')
  wrap(th,'farSlice','far')
  wrap(th,'farBegin','far')
  wrap(th,'farCommit','far','nFarCommit')
  wrap(th,'marks','marks')
  wrap(th,'dropChunk','drop')
  wrap(th,'carMesh','cars')
  if(th.env)wrap(th.env,'refresh','env')
  wrap(th,'chunk','chunk','nChunk')
  wrap(th,'shadowsOf','shadow')
  wrap(th,'groundOf','ground')
  wrap(gl,'render','render')
  if(th.horizon)wrap(th.horizon,'render','horizon')
  // streets is built lazily inside sync(), so it may not exist yet; wrap it the first frame it does.
  const wrapStreets=()=>{if(th.streets)wrap(th.streets,'draw','streets')}
  wrapStreets()

  const frames=[],speed=${speed},hdg=${heading},rail=${real?'false':'true'},pin=${quality==null?'null':quality}
  if(pin!=null){d.city.quality=pin;d.city.resize()}
  const sx=Math.sin(hdg),sy=Math.cos(hdg)
  const t0=performance.now();let prev=t0,first=true,gen0=wd.generated
  await new Promise(res=>{
   const tick=()=>{
    const now=performance.now()
    if(rail){
     // THE RAIL. A fixed route at a fixed speed, so a before and an after cross the same chunk
     // boundaries at the same metres. The heading is set too - overR() in third.js biases the
     // build band in front of a focus that HAS one, and the camera follows it.
     const s=(now-t0)/1000*speed,q=g.p
     q.x=${x0}+sx*s;q.y=${y0}+sy*s;q.a=hdg;q.v=speed;q.vx=sx*speed;q.vy=sy*speed
    }
    // The governor is overruled every frame, not once: it reacts to the frames this very run is
    // producing and would otherwise climb out from under the measurement.
    if(pin!=null&&d.city.quality!==pin){d.city.quality=pin;d.city.resize()}
    if(!first){
     B.dt=now-prev;B.gen=wd.generated-gen0;gen0=wd.generated
     B.q=d.city.quality==null?1:d.city.quality;B.steps=B.nStep
     B.x=Math.round(g.p.x);B.y=Math.round(g.p.y)
     frames.push(Object.assign({},B))
    }
    first=false;zero();wrapStreets()
    prev=now
    if(now-t0<${secs*1000})requestAnimationFrame(tick);else res()}
   requestAnimationFrame(tick)})
  const wall=performance.now()-t0
  for(const [o,k] of [[g,'step'],[wd,'stream'],[th,'drive'],[th,'sync'],[th,'far'],[th,'farTick'],[th,'farSlice'],[th,'farBegin'],[th,'farCommit'],[th,'chunk'],[th,'shadowsOf'],[th,'groundOf'],[th,'marks'],[th,'dropChunk'],[th,'carMesh'],[gl,'render'],[th.streets||{},'draw'],[th.horizon||{},'render'],[th.env||{},'refresh']])
   if(o[k]&&o[k].__tc)o[k]=o[k].__tc
  const dts=frames.map(f=>f.dt)
  const pct=(a,p)=>{const s=a.slice().sort((u,v)=>u-v);return s.length?s[Math.min(s.length-1,Math.floor(p*s.length))]:0}
  const sum=k=>frames.reduce((t,f)=>t+(f[k]||0),0)
  return {wall,n:frames.length,
   frame:{p50:+pct(dts,.5).toFixed(1),p90:+pct(dts,.9).toFixed(1),p95:+pct(dts,.95).toFixed(1),p99:+pct(dts,.99).toFixed(1),worst:+Math.max.apply(null,dts).toFixed(1)},
   over20:dts.filter(v=>v>20).length,over25:dts.filter(v=>v>25).length,over33:dts.filter(v=>v>33).length,over50:dts.filter(v=>v>50).length,
   totals:{step:+sum('step').toFixed(0),stream:+sum('stream').toFixed(0),drive:+sum('drive').toFixed(0),sync:+sum('sync').toFixed(0),far:+sum('far').toFixed(0),chunk:+sum('chunk').toFixed(0),streets:+sum('streets').toFixed(0),render:+sum('render').toFixed(0),horizon:+sum('horizon').toFixed(0),shadow:+sum('shadow').toFixed(0),ground:+sum('ground').toFixed(0),marks:+sum('marks').toFixed(0),env:+sum('env').toFixed(0),drop:+sum('drop').toFixed(0),cars:+sum('cars').toFixed(0)},
   steps:{total:frames.reduce((t,f)=>t+(f.steps||0),0),perSec:+(frames.reduce((t,f)=>t+(f.steps||0),0)/(wall/1000)).toFixed(0),
    worstInOneFrame:Math.max.apply(null,frames.map(f=>f.steps||0)),
    framesOver8Steps:frames.filter(f=>(f.steps||0)>8).length},
   // HOW LONG A SPIKE LASTS. Count the frames that follow a >2.5x-median frame and are themselves
   // over 1.5x median: that is the train a single hitch drags behind it.
   trains:(()=>{const med=pct(dts,.5);let n=0,len=0,runs=0
    for(let i=0;i<frames.length;i++){if(dts[i]<=med*2.5)continue
     let k=1;while(i+k<frames.length&&dts[i+k]>med*1.5)k++
     runs++;len+=k;n++;i+=k-1}
    return {spikes:runs,meanTrain:+(runs?len/runs:0).toFixed(2)}})(),
   counts:{chunks:frames.reduce((t,f)=>t+f.nChunk,0),fars:frames.reduce((t,f)=>t+f.nFar,0),streams:frames.reduce((t,f)=>t+f.nStream,0),generated:frames.reduce((t,f)=>t+(f.gen||0),0)},
   worst:frames.slice().sort((a,b)=>b.dt-a.dt).slice(0,${worstN}).map(f=>({dt:+f.dt.toFixed(1),step:+f.step.toFixed(1),stream:+f.stream.toFixed(1),drive:+f.drive.toFixed(1),sync:+f.sync.toFixed(1),far:+f.far.toFixed(1),chunk:+f.chunk.toFixed(1),nChunk:f.nChunk,streets:+f.streets.toFixed(1),render:+f.render.toFixed(1),horizon:+f.horizon.toFixed(1),gen:f.gen||0,steps:f.steps||0,x:f.x,y:f.y,q:f.q})),
   // Every frame at or over the 95th percentile, bucketed by WHAT DOMINATED IT, so the tail gets a
   // cause with a name instead of an anecdote about the twelve worst.
   tailBy:(()=>{const cut=pct(dts,.95),out={},lift={}
    for(const f of frames){if(f.dt<cut)continue
     const parts=[['generation (world.stream)',f.stream],['chunk mesh (third.chunk)',f.chunk],['distant relief (third.far)',f.far],['street sweep (streets.draw)',f.streets],['three.js render',f.render],['horizon',f.horizon],['simulation (step, less stream)',f.step-f.stream],['drawing, other',f.drive-f.sync-f.render],['marks',f.marks],['light and weather (env.refresh)',f.env],['dropping chunk meshes',f.drop],['building car meshes',f.cars],['sync, other',f.sync-f.far-f.chunk-f.streets-f.marks-f.env-f.drop-f.cars]]
     parts.sort((a,b)=>b[1]-a[1])
     let name=parts[0][1]<f.dt*.2?'unaccounted (GC, layout, compositor)':parts[0][0]
     // A STEP-DOMINATED FRAME IS USUALLY NOT A SIMULATION FAULT, IT IS THE CATCH-UP AFTER SOMEBODY
     // ELSE'S SPIKE. main.js charges a frame's whole length to the accumulator (capped at 0.25 s) and
     // then runs 1/120 s steps until it is spent, so a 170 ms frame hands the NEXT frame up to 20
     // steps. Naming it by the step count rather than by belief: more steps than a 16.7 ms frame
     // would ask for (2) means this frame is paying for a previous one.
     if(name.indexOf('simulation')===0&&f.steps>3)name='simulation CATCHING UP after an earlier spike ('+(f.steps>24?'>24':f.steps>12?'13-24':'4-12')+' steps in one frame)'
     out[name]=(out[name]||0)+1;lift[name]=(lift[name]||0)+f.dt}
    return {cut:+cut.toFixed(1),by:Object.entries(out).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,v,+(lift[k]/v).toFixed(1)])}})(),
   quality:{min:Math.min.apply(null,frames.map(f=>f.q)),max:Math.max.apply(null,frames.map(f=>f.q))},
   travelled:Math.round(Math.hypot(g.p.x-${x0},g.p.y-${y0})),
   zone:(wd.at(g.p.x,g.p.y)||{}).zone,cars:g.cars.length,chunkMeshes:th.chunks.size,
   streetBoxes:th.streets?th.streets.mesh.count:0,calls:gl.info.render.calls,tris:gl.info.render.triangles,
   pixels:th.canvas.width*th.canvas.height,phoneFlag:!!th.phone}
 `,{timeoutMs:secs*1000+300000})
 if(real)await b.eval(`window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w',bubbles:true}));return 1`)

 const load=os.loadavg().map(v=>v.toFixed(1)).join(' ')
 const o={label,seed,at,view,throttle,speed,real,viewport:[W,H],load,...r}
 const pc=v=>(100*v/r.wall).toFixed(1)+'%'
 console.log('tailcost'+(label?' ['+label+']':'')+': seed '+seed+' from '+at+' view '+view+'  '
  +(real?'THROTTLE HELD':'RAIL at '+speed+' m/s heading '+heading)+'  viewport '+W+'x'+H+' dpr 2  '
  +'CPU SLOWED '+throttle+'x (NOT a number about this Mac)  load '+load)
 console.log('  '+r.n+' FRAMES over '+(r.wall/1000).toFixed(1)+' s, travelled '+r.travelled+' m, ended in '+r.zone
  +'   quality '+r.quality.min+'-'+r.quality.max+(quality==null?' (the governor\'s own)':' PINNED')+'   '+r.pixels+' px   cars '+r.cars)
 console.log('  frame p50 '+r.frame.p50+'   p90 '+r.frame.p90+'   p95 '+r.frame.p95+'   p99 '+r.frame.p99+'   worst '+r.frame.worst+' ms')
 console.log('           = '+(1000/r.frame.p50).toFixed(1)+' fps at the median, '+(1000/r.frame.p95).toFixed(1)+' fps at p95')
 console.log('  frames over 20/25/33/50 ms: '+r.over20+' / '+r.over25+' / '+r.over33+' / '+r.over50
  +'   (p99 rests on '+Math.max(1,Math.round(r.n*.01))+' frames, p95 on '+Math.max(1,Math.round(r.n*.05))+')')
 console.log('  where the wall clock went (ms, and share of the run):')
 for(const [k,v] of Object.entries(r.totals))console.log('    '+k.padEnd(9)+String(v).padStart(7)+'  '+pc(v).padStart(7))
 console.log('  chunk meshes built '+r.counts.chunks+'   far() calls '+r.counts.fars+'   stream calls '+r.counts.streams+'   chunks GENERATED '+r.counts.generated)
 console.log('  physics steps '+r.steps.total+' ('+r.steps.perSec+' a second - the accumulator is 120 Hz)   worst in ONE frame '+r.steps.worstInOneFrame
  +'   frames running more than 8 steps '+r.steps.framesOver8Steps)
 console.log('  spike trains: '+r.trains.spikes+' frames over 2.5x the median, each dragging '+r.trains.meanTrain+' frames of >1.5x median behind it')
 console.log('  WHAT THE TAIL IS (every frame at or over p95 = '+r.tailBy.cut+' ms, by what dominated it):')
 for(const [k,n,avg] of r.tailBy.by)console.log('    '+String(n).padStart(4)+' frames  avg '+String(avg).padStart(6)+' ms   '+k)
 console.log('  the '+r.worst.length+' worst frames:')
 console.log('     dt   step stream  drive   sync    far  chunk(n) street render  gen  steps   at')
 for(const f of r.worst)console.log('   '+String(f.dt).padStart(5)+'  '+String(f.step).padStart(5)+'  '+String(f.stream).padStart(5)
  +'  '+String(f.drive).padStart(5)+'  '+String(f.sync).padStart(5)+'  '+String(f.far).padStart(5)+'  '+String(f.chunk).padStart(5)+'('+f.nChunk+')'
  +'  '+String(f.streets).padStart(5)+'  '+String(f.render).padStart(5)+'  '+String(f.gen).padStart(3)+'  '+String(f.steps).padStart(5)+'   '+f.x+','+f.y)
 if(out)writeFileSync(out,JSON.stringify(o,null,1))
}catch(e){
 if(noAnswer(e)){console.error('FAIL: '+e.message);process.exit(1)}
 throw e
}finally{clearTimeout(watchdog);await b.close();try{srv.srv.close()}catch{}}
