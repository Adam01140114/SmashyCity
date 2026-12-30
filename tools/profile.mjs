#!/usr/bin/env node
// TOOL - a sampling CPU profile of a real frame loop, aggregated by function and by file.
//
// WHY THIS EXISTS. PERFORMANCE.md's headline is that on this Mac the frame rate is pinned to vsync
// and cannot detect anything, and that the honest numbers are generation time, mesh build time and
// `city.quality`. All of those say how MUCH the world costs. None of them says WHERE. Every
// optimisation in this repository so far was found by reading code and guessing, and trap 11 records
// what that costs: a per-frame budget built to buy back 29.7 ms, nine tenths of which turned out to
// be somebody else's oscillation bug. A profile answers "where" directly, and it answers it on a
// loaded machine, because a share of samples is a ratio and the machine's share divides out of it.
//
//   node tools/profile.mjs --at -360,600 --seconds 8
//   node tools/profile.mjs --at 648,408 --players 2 --apart 800   (trap 9: say the count AND the gap)
//
// READ THE OUTPUT AS SHARES, NOT MILLISECONDS. The absolute ms depend on what else this Mac is doing;
// the share of the game's own CPU time that one function took does not, to a first approximation.
import {open,sleep,until,serve} from './cdp.mjs'
const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const at=arg('at'),secs=+(arg('seconds',8)),view=arg('view'),seed=arg('seed','413')
// --throttle N: slow the renderer's CPU N times. On this Mac at one player the main thread is 56-68%
// IDLE and the frame rate is pinned to vsync, so an unthrottled profile is a profile of a game with
// headroom to spare - it ranks the costs correctly but none of them is yet the reason for anything.
// Throttled to 4x-6x the frame rate comes off the ceiling, `city.quality` falls to its floor, and the
// ranking is of a machine that is actually struggling, which is the one Robert is playing on.
const throttle=+(arg('throttle',1))
const srv=await serve()
const url=(process.env.SC_SERVE||srv.url)+'/index.html?dev=1&seed='+seed
const b=await open(url,{w:1280,h:800})
try{
 const ready=await until(()=>b.probe('!!window.SC'),{ms:60000,what:'window.SC'})
 if(!ready.ok)throw new Error(ready.explain())
 await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
  const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
  {ms:30000,what:'the game clock'})
 if(!ran.ok)throw new Error(ran.explain()+' A paused game profiles perfectly and tells you nothing.')
 if(view!=null)await b.eval(`window.__dev.prefs.view=${Number(view)}`)
 if(throttle>1)await b.send('Emulation.setCPUThrottlingRate',{rate:throttle})
 if(at){
  const [x,y]=String(at).split(',').map(Number)
  for(let t=1;;t++){
   await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
   await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
   await sleep(1200)
   const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
   if(Math.hypot(p[0]-x,p[1]-y)<=12)break
   if(t>=3)throw new Error('the teleport did not take - profiling the wrong place')
  }
 }
 await sleep(1500)
 const before=await b.eval(`const d=window.__dev;return {zone:d.g.world.at(d.g.p.x,d.g.p.y)?.zone,quality:d.city.quality==null?1:d.city.quality,cars:d.g.cars.length}`)
 // hold the throttle so the profile is of a moving car, which is what a player is doing
 await b.eval(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',bubbles:true}));return 1`)
 await b.send('Profiler.enable')
 await b.send('Profiler.setSamplingInterval',{interval:200})   // 200 us
 await b.send('Profiler.start')
 await sleep(secs*1000)
 const {profile}=await b.send('Profiler.stop')
 const ax=at?+String(at).split(',')[0]:0, ay=at?+String(at).split(',')[1]:0
 const after=await b.eval('const d=window.__dev;return {zone:d.g.world.at(d.g.p.x,d.g.p.y)&&d.g.world.at(d.g.p.x,d.g.p.y).zone,quality:d.city.quality==null?1:d.city.quality,cars:d.g.cars.length,moved:Math.round(Math.hypot(d.g.p.x-('+ax+'),d.g.p.y-('+ay+')))}')

 // self time per node, from the sample deltas
 const byId=new Map();for(const n of profile.nodes)byId.set(n.id,n)
 const self=new Map()
 const d=profile.timeDeltas||[]
 for(let i=0;i<profile.samples.length;i++){
  const id=profile.samples[i],dt=(d[i]||0)/1000
  self.set(id,(self.get(id)||0)+dt)
 }
 const total=[...self.values()].reduce((a,c)=>a+c,0)
 const fn=new Map(),file=new Map()
 for(const [id,ms] of self){
  const n=byId.get(id);if(!n)continue
  const c=n.callFrame||{}
  const u=(c.url||'').split('/').pop()||'(native)'
  const name=(c.functionName||'(anonymous)')+'  '+u+(c.lineNumber>=0?':'+(c.lineNumber+1):'')
  fn.set(name,(fn.get(name)||0)+ms)
  file.set(u,(file.get(u)||0)+ms)
 }
 const pct=v=>(100*v/total).toFixed(1).padStart(5)+'%'
 console.log('profile: seed '+seed+'  at '+(at||'start')+'  '+secs+' s  1 player'+(throttle>1?'  CPU SLOWED '+throttle+'x':''))
 console.log('zone '+before.zone+' -> '+after.zone+'   quality '+before.quality+' -> '+after.quality
  +'   cars '+before.cars+' -> '+after.cars+(after.moved!=null?'   moved '+after.moved+' m':''))
 console.log('samples '+profile.samples.length+'   cpu time in them '+total.toFixed(0)+' ms over '+secs+' s wall'
  +'  ('+(100*total/(secs*1000)).toFixed(0)+'% of one core)')
 console.log('')
 console.log('BY FILE                       self')
 for(const [k,v] of [...file].sort((a,b)=>b[1]-a[1]).slice(0,18))console.log('  '+pct(v)+'  '+v.toFixed(0).padStart(6)+' ms  '+k)
 console.log('')
 console.log('BY FUNCTION                   self')
 for(const [k,v] of [...fn].sort((a,b)=>b[1]-a[1]).slice(0,30))console.log('  '+pct(v)+'  '+v.toFixed(0).padStart(6)+' ms  '+k)
}finally{try{await b.eval(`window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w',bubbles:true}));return 1`)}catch{}
 await b.close();try{srv.srv.close()}catch{}}
