#!/usr/bin/env node
// TOOL, not a check - what a frame costs on something shaped like Robert's phone.
//
// WHY. He plays on a phone and was getting about twelve frames a second; this Mac reads 59.9 fps in
// every scenario and detects nothing (PERFORMANCE.md's headline). tools/hotspots.mjs already has
// --throttle and --mobile; this adds the three things a phone measurement needs beside them and that
// nothing here printed:
//
//  * RENDERS PER ANIMATION FRAME. city/main.js has a setInterval that calls frame() again whenever
//    the last one took 29 ms or more. At 60 fps that never fires and the ratio is exactly 1.00. At
//    twelve frames a second it fires constantly: measured 1.74 renders per presented frame at 6x
//    throttle and 1.50 at 10x. Every number about drawing is wrong by that factor unless it is said.
//  * STEPS A SECOND, which is NOT affected by it - the simulation runs off an accumulator - so the
//    two halves of the frame have to be read differently.
//  * The canvas the governor settled on, in pixels, beside the quality it settled on.
//
//   node tools/phonecost.mjs                       Downtown, 6x, landscape phone
//   node tools/phonecost.mjs --throttle 10 --at -120,120
//   node tools/phonecost.mjs --portrait --json out.json
//
// A THROTTLED NUMBER IS NOT A NUMBER ABOUT THIS MAC and must never be quoted as one. Say the rate and
// the load average beside it every time. PERFORMANCE.md: take these at load 15 or under.
import {open,sleep,until,serve,noAnswer} from './cdp.mjs'
import {writeFileSync} from 'fs'
import os from 'os'
const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const throttle=+(arg('throttle',6)),secs=+(arg('seconds',10)),at=arg('at','648,408')
const seed=arg('seed','413'),view=+(arg('view',0)),out=arg('json'),label=arg('label','')
const portrait=args.includes('--portrait'),drive=args.includes('--drive')
// --aa on|off forces multisampling, for splitting what it costs out of a before/after. Left out, the
// page decides for itself from the device, which is what a real phone does.
const aa=arg('aa')
const W=portrait?390:844,H=portrait?844:390

let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 9 minutes while '+phase+'. NOTHING WAS MEASURED - read this as '
  +'"could not run". `ps -eo pid,ppid,args | grep sc-cdp` for browsers whose script is gone.')
 process.exit(1)
},9*60*1000)
watchdog.unref?.()

const srv=await serve()
// A BLANK PAGE FIRST, THEN THE PHONE, THEN THE GAME. city/third.js decides whether to ask for
// multisampling when the renderer is constructed, which is while the page loads, so a viewport set
// after the game is up measures a desktop renderer in a phone-shaped window. The override and the
// touch emulation go on before the game's own page is ever fetched.
const b=await open('about:blank',{w:1280,h:800})
try{
 phase='setting the phone viewport'
 await b.send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:2,mobile:true})
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5}).catch(()=>{})
 await b.send('Page.navigate',{url:srv.url+'/index.html?dev=1&seed='+seed+(aa?'&aa='+(aa==='on'?'1':'0'):'')+'&cb='+Date.now()})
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
 const [x,y]=String(at).split(',').map(Number)
 let stood=false
 for(let t=1;t<=3&&!stood;t++){
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
  await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
  await sleep(1600)
  const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
  if(Math.hypot(p[0]-x,p[1]-y)<=12)stood=true
 }
 if(!stood)throw new Error('the teleport never took - this would have measured somewhere else.')
 await sleep(2200)
 if(throttle>1)await b.send('Emulation.setCPUThrottlingRate',{rate:throttle})
 await sleep(1000)
 // STANDING STILL BY DEFAULT, AND THAT IS NOT LAZINESS. Twelve seconds of held throttle at 16 m/s
 // under a 6x throttle carries the car 190 m, which on this map is a different district: five paired
 // runs of this tool reported zone Downtown, Sunset Strip and Bluewater Bay for the same coordinate,
 // with street-life box counts from 1,056 to 2,754. A before and an after taken in two different
 // places is not a comparison (PERFORMANCE.md trap 3, and MACHINE.md's "worthless if the world moved
 // between the halves"). Parked, the place is fixed, the camera is fixed, the traffic still drives
 // and the world still streams - and the numbers repeat. --drive is there for when the point IS the
 // streaming.
 phase=drive?'driving and sampling':'sampling, parked'
 if(drive)await b.eval(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',bubbles:true}));return 1`)
 const r=await b.eval(`
  const d=window.__dev,th=d.third,gl=th.gl,g=d.g
  const realRender=gl.render.bind(gl),realStep=g.step.bind(g)
  let renders=0,steps=0,raf=0
  gl.render=(s,c)=>{renders++;return realRender(s,c)}
  g.step=i=>{steps++;return realStep(i)}
  const dts=[],qs=[]
  const t0=performance.now();let prev=t0,first=true
  await new Promise(res=>{
   const tick=()=>{const now=performance.now();raf++
    // PINNED, unless this run is about driving. A phone holds its own throttle down - city/main.js
    // autoGas, which is on for every touch device - so "parked" still carried the car 43 m in eight
    // seconds and the street-life box count with it. Putting it back each frame costs nothing, leaves
    // the traffic, the clock, the streaming and the camera alone, and makes the two halves of a
    // before/after measure the same place rather than two places.
    if(!${drive?'true':'false'}){const q=g.p;q.x=${x};q.y=${y};q.v=0;q.vx=0;q.vy=0}
    if(first)first=false;else{dts.push(now-prev);qs.push(d.city.quality==null?1:d.city.quality)}
    prev=now
    if(now-t0<${secs*1000})requestAnimationFrame(tick);else res()}
   requestAnimationFrame(tick)})
  const wall=performance.now()-t0
  gl.render=realRender;g.step=realStep
  const pf=window.SC.perf?window.SC.perf():{sim:[],draw:[]}
  const pct=(a,p)=>{const s=a.slice().sort((u,v)=>u-v);return s.length?s[Math.min(s.length-1,Math.floor(p*s.length))]:0}
  return {wall,raf,renders,steps,
   rendersPerFrame:+(renders/Math.max(1,raf)).toFixed(2),stepsPerSec:+(steps/(wall/1000)).toFixed(0),
   fps:+(1000/pct(dts,.5)).toFixed(1),
   frame:{p50:+pct(dts,.5).toFixed(1),p95:+pct(dts,.95).toFixed(1),p99:+pct(dts,.99).toFixed(1),worst:+Math.max(...dts).toFixed(1)},
   // The game keeps sim and draw in rings of 300 that are NOT cleared when the throttle goes on, so
   // on a short run these still hold unthrottled frames. Read them only when the run is long enough
   // to have replaced all 300; the frame deltas above are this tool's own and always clean.
   simN:pf.sim.length,drawN:pf.draw.length,
   sim:{p50:+pct(pf.sim,.5).toFixed(1),p95:+pct(pf.sim,.95).toFixed(1)},
   draw:{p50:+pct(pf.draw,.5).toFixed(1),p95:+pct(pf.draw,.95).toFixed(1)},
   quality:{min:Math.min(...qs),max:Math.max(...qs)},
   canvas:[th.canvas.width,th.canvas.height],pixels:th.canvas.width*th.canvas.height,
   chunkMeshes:th.chunks.size,streetBoxes:th.streets?th.streets.mesh.count:0,
   calls:gl.info.render.calls,tris:gl.info.render.triangles,
   zone:(g.world.at(g.p.x,g.p.y)||{}).zone,cars:g.cars.length,speed:+(g.p.v||0).toFixed(1),
   moved:Math.round(Math.hypot(g.p.x-(${x}),g.p.y-(${y}))),
   samples:gl.getContext().getParameter(gl.getContext().SAMPLES),
   dprSeen:window.devicePixelRatio,coarse:matchMedia('(pointer:coarse) and (hover:none)').matches,
   touchPoints:navigator.maxTouchPoints||0,phoneFlag:!!th.phone}
 `,{timeoutMs:secs*1000+180000})
 if(drive)await b.eval(`window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w',bubbles:true}));return 1`)
 const load=os.loadavg().map(v=>v.toFixed(1)).join(' ')
 const o={label,seed,at,view,throttle,viewport:[W,H],dpr:2,load,...r}
 console.log('phonecost'+(label?' ['+label+']':'')+': seed '+seed+' at '+at+' view '+view
  +'  viewport '+W+'x'+H+' dpr 2  CPU SLOWED '+throttle+'x (NOT a number about this Mac)  load '+load+(aa?'   multisampling forced '+aa:''))
 console.log('  zone '+r.zone+'   canvas '+r.canvas.join('x')+' = '+r.pixels+' px   quality '+r.quality.min+'-'+r.quality.max+'   '+r.samples+'x multisampling')
 console.log('  the page saw: devicePixelRatio '+r.dprSeen+', coarse pointer '+r.coarse+', touch points '+r.touchPoints+', third.phone '+r.phoneFlag)
 console.log('  frame p50 '+r.frame.p50+' ms ('+r.fps+' fps)   p95 '+r.frame.p95+'   p99 '+r.frame.p99+'   worst '+r.frame.worst)
 console.log('  sim p50/p95 '+r.sim.p50+'/'+r.sim.p95+'      draw p50/p95 '+r.draw.p50+'/'+r.draw.p95+'   (both PER frame() call, not per presented frame)')
 console.log('  renders per animation frame '+r.rendersPerFrame+'   steps a second '+r.stepsPerSec
  +'   chunk meshes '+r.chunkMeshes+'   street boxes '+r.streetBoxes)
 console.log('  draw calls '+r.calls+'   triangles '+r.tris+'   cars '+r.cars+'   speed '+r.speed+' m/s   moved '+r.moved+' m'+(drive?'':' (parked)'))
 if(out)writeFileSync(out,JSON.stringify(o,null,1))
}catch(e){
 if(noAnswer(e)){console.error('FAIL: '+e.message);process.exit(1)}
 throw e
}finally{clearTimeout(watchdog);await b.close();try{srv.srv.close()}catch{}}
