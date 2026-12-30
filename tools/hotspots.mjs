#!/usr/bin/env node
// TOOL - where in this world is a frame dearest, and which half of the frame is paying.
//
// WHY. PERFORMANCE.md's headline is that fps on this Mac is pinned to vsync and detects nothing, and
// that `city.quality` is the canary. Both are true and neither says WHERE. This tool drives the car
// to a list of places and, at each, reports the two numbers the game itself already keeps and nobody
// has ever read out of it: `times` (the simulation half of a frame) and `draws` (the drawing half),
// as percentiles - plus draw calls, triangles and quality. Those two halves are the whole frame, they
// are NOT pinned to the refresh rate, and they say which side of the engine a place is expensive on.
//
// A frame that is 5 ms of JS inside a 16.6 ms slot is vsync-limited and has headroom. A frame that is
// 5 ms of JS and still trips the governor (quality < 1) is GPU-limited, and no amount of JS work
// removed will move it - triangles and fill will.
//
//   node tools/hotspots.mjs                      the standard sweep
//   node tools/hotspots.mjs --at 648,408         one place
//   node tools/hotspots.mjs --seconds 6 --json out.json
import {open,sleep,until,serve} from './cdp.mjs'
import {writeFileSync} from 'fs'
const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const secs=+(arg('seconds',6)),seed=arg('seed','413'),out=arg('json')
// THE TWO KNOBS THAT MAKE THIS MACHINE ABLE TO MEASURE ANYTHING AT ALL.
// PERFORMANCE.md's headline is that fps here is pinned to vsync in every scenario and therefore
// detects nothing. That is a statement about THIS Mac at 1280x800 with one player, and it is a
// problem of headroom, not of the instrument: there is simply more machine than there is game. So
// take the headroom away.
//   --throttle N   slow the renderer's CPU by N times (CDP's Emulation.setCPUThrottlingRate).
//                  At 4x-6x the frame rate comes off the refresh ceiling and starts reporting, and
//                  `city.quality` starts moving - which is what Robert's phone is doing to him.
//   --view N       which camera. The driving view draws about 45 m of ground; the chase camera and
//                  the on-foot view draw out to the 165 m fog plane (PERFORMANCE.md, trap 9's
//                  postscript), so they ask the GPU for several times as much.
// A throttled number is NOT a number about this Mac and must never be quoted as one. It is a number
// about a machine N times slower, which is the only kind this Mac can produce that has room to move.
const throttle=+(arg('throttle',1)),view=arg('view'),mobile=args.includes('--mobile')
// The places. Chosen to span what the world has: the baseline's four, plus the densest and the
// emptiest things the geography overhaul added, because a sweep of one district proves nothing.
const PLACES=arg('at')?[{name:'given',at:String(arg('at')).split(',').map(Number)}]:[
 {name:'The Heights (baseline)',at:[-360,600]},
 {name:'Downtown',at:[648,408]},
 {name:'the expressway',at:[216,24]},
 {name:'the signalled junction',at:[168,264]},
 {name:'Old town',at:[-120,120]},
 {name:'Freight yards',at:[-360,648]},
 {name:'Pine forest',at:[-600,-120]},
 {name:'Orchards',at:[456,-312]},
]
const pct=(a,p)=>{const s=a.slice().sort((x,y)=>x-y);return s.length?s[Math.min(s.length-1,Math.floor(p*s.length))]:0}
const f1=v=>(+v).toFixed(1)
const srv=await serve()
const b=await open((process.env.SC_SERVE||srv.url)+'/index.html?dev=1&seed='+seed,{w:1280,h:800})
const rows=[]
try{
 const ready=await until(()=>b.probe('!!window.SC'),{ms:60000,what:'window.SC'})
 if(!ready.ok)throw new Error(ready.explain())
 await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
  const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),{ms:30000,what:'the game clock'})
 if(!ran.ok)throw new Error(ran.explain()+' A paused game measures perfectly and tells you nothing.')
 if(view!=null)await b.eval('window.__dev.prefs.view='+Number(view))
 if(mobile){await b.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:2,mobile:true});await sleep(600)}
 if(throttle>1)await b.send('Emulation.setCPUThrottlingRate',{rate:throttle})
 for(const place of PLACES){
  const [x,y]=place.at
  let ok=false
  for(let t=1;t<=3;t++){
   await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
   await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
   await sleep(1300)
   const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
   if(Math.hypot(p[0]-x,p[1]-y)<=12){ok=true;break}
  }
  if(!ok){rows.push({...place,skipped:'the teleport did not take'});continue}
  await sleep(1200)
  // clear the game's own rolling windows, then drive for `secs` and read them back
  await b.eval(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',bubbles:true}));return 1`)
  await sleep(600)
  await b.eval(`const S=window.SC;if(S&&S.perfReset)S.perfReset();return 1`).catch(()=>{})
  const r=await b.eval(`
   const d=window.__dev,gl=d.third&&d.third.gl
   const was=gl?gl.info.autoReset:null
   if(gl){gl.info.autoReset=false;gl.info.reset()}
   const o=await new Promise(res=>{
    const dts=[],calls=[],tris=[],qs=[];let prev=performance.now(),t0=prev,first=true
    const tick=()=>{const now=performance.now()
     if(first)first=false
     else{dts.push(now-prev);if(gl){calls.push(gl.info.render.calls);tris.push(gl.info.render.triangles)}
      qs.push(d.city.quality==null?1:d.city.quality)}
     prev=now;if(gl)gl.info.reset()
     if(now-t0<${secs*1000})requestAnimationFrame(tick);else res({dts,calls,tris,qs})}
    requestAnimationFrame(tick)})
   if(gl)gl.info.autoReset=was
   const S=window.SC||{}
   const pf=S.perf?S.perf():null
   o.sim=pf?pf.sim:[];o.drawMs=pf?pf.draw:[];o.govAvg=pf?pf.govAvg:null
   const p=d.g.p
   o.zone=(d.g.world.at(p.x,p.y)||{}).zone||null
   o.cars=d.g.cars.length;o.chunks=d.g.world.chunks.size;o.generated=d.g.world.generated
   o.pixels=d.third&&d.third.canvas?d.third.canvas.width*d.third.canvas.height:null
   o.at=[Math.round(p.x),Math.round(p.y)];o.speed=Math.round(p.v*10)/10
   return o`,{timeoutMs:secs*1000+120000})
  await b.eval(`window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w',bubbles:true}));return 1`)
  // the drawn frames only: a frame the renderer was never asked about is not a frame that drew nothing
  const drew=r.calls?r.calls.filter(c=>c>0):[]
  const triDrew=r.tris?r.tris.filter((t,i)=>r.calls[i]>0):[]
  rows.push({...place,zone:r.zone,cars:r.cars,chunks:r.chunks,pixels:r.pixels,speed:r.speed,
   q:{min:Math.min(...r.qs),max:Math.max(...r.qs)},
   frame:{p50:pct(r.dts,.5),p95:pct(r.dts,.95),p99:pct(r.dts,.99),worst:Math.max(...r.dts)},
   sim:{p50:pct(r.sim||[],.5),p95:pct(r.sim||[],.95),n:(r.sim||[]).length},
   drawMs:{p50:pct(r.drawMs||[],.5),p95:pct(r.drawMs||[],.95),n:(r.drawMs||[]).length},
   calls:{p50:pct(drew,.5),max:Math.max(0,...drew)},tris:{p50:pct(triDrew,.5),max:Math.max(0,...triDrew)}})
 }
}finally{await b.close();try{srv.srv.close()}catch{}}
const hasSplit=rows.some(r=>r.sim&&r.sim.n)
console.log('hotspots: seed '+seed+'  1 player  '+secs+' s a place, throttle held'
 +(throttle>1?'   CPU SLOWED '+throttle+'x (not a number about this Mac)':'')+(view!=null?'   view '+view:'')+(mobile?'   mobile viewport 844x390':''))
if(!hasSplit)console.log('NOTE: the game does not expose its sim/draw windows on window.SC, so the two halves of the\n'
 +'frame could not be read. Everything else below is real. See the end of this file.')
console.log('')
console.log('place                        zone                  q        frame p50/p95/p99/worst     sim p50/p95   draw p50/p95   calls  triangles   cars')
for(const r of rows){
 if(r.skipped){console.log(' '+r.name.padEnd(27)+' '+r.skipped);continue}
 console.log(' '+r.name.padEnd(27)+' '+String(r.zone).padEnd(20)+' '+r.q.min+'-'+r.q.max+'  '
  +[f1(r.frame.p50),f1(r.frame.p95),f1(r.frame.p99),f1(r.frame.worst)].join(' / ').padStart(24)+'   '
  +(r.sim.n?(f1(r.sim.p50)+' / '+f1(r.sim.p95)):'   -  ').padStart(12)+'   '
  +(r.drawMs.n?(f1(r.drawMs.p50)+' / '+f1(r.drawMs.p95)):'   -  ').padStart(12)+'   '
  +String(r.calls.p50).padStart(5)+'  '+String(r.tris.p50).padStart(9)+'   '+r.cars)
}
if(out){writeFileSync(out,JSON.stringify({seed,secs,rows},null,1));console.log('\nwritten to '+out)}
