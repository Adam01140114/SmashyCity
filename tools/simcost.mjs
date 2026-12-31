#!/usr/bin/env node
// TOOL, not a check - what the SIMULATION half of a phone frame costs, broken down INSIDE step().
//
// WHY. tools/phonecost.mjs reproduces Robert's twelve frames a second and says how much a frame
// costs; tools/profile.mjs says which function it was, but by SELF time, on a desktop viewport, and
// a self-time ranking cannot answer "what is step() spending its time on" - step() calls thirty
// things and its own self time is almost none of it. PERFORMANCE.md's phone table ("Where the rest
// of it goes") is INCLUSIVE shares, and nothing in tools/ produced it.
//
// So this is that table, reproducibly: phone viewport set BEFORE the page loads (PERFORMANCE.md's
// first phone trap), touch emulation, CPU throttle, car pinned each frame (its second trap -
// autoGas drives a "parked" car 43 m in eight seconds and the two halves of a before/after end up
// in different districts), and the profile aggregated as a CALL TREE so a caller carries its
// callees.
//
//   node tools/simcost.mjs                              Downtown, 6x, parked, 14 s
//   node tools/simcost.mjs --under "traffic.step"       break down one subtree instead of step
//   node tools/simcost.mjs --seconds 20 --json out.json
//
// READ IT AS SHARES. A share of samples is a ratio, so whatever share of this Mac the process was
// getting divides out - which is the only reason any of this works on a machine running sixteen
// agents. A THROTTLED NUMBER IS NOT A NUMBER ABOUT THIS MAC: the rate and the load are printed with
// every run and must be quoted with any figure taken from one.
//
// ONE HONEST LIMIT, STATED. Inclusive time double counts a recursive function (its own frames nest),
// so a name that appears inside itself is marked `*rec` and its inclusive share is an upper bound.
// Nothing in the simulation half recurses today; the mark is there so that if something starts to,
// the number says so rather than quietly inflating.
import {open,sleep,until,serve,noAnswer} from './cdp.mjs'
import {writeFileSync} from 'fs'
import os from 'os'
const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const throttle=+(arg('throttle',6)),secs=+(arg('seconds',14)),at=arg('at','648,408')
const seed=arg('seed','413'),view=+(arg('view',0)),out=arg('json'),label=arg('label','')
const under=arg('under','step game.js'),portrait=args.includes('--portrait'),drive=args.includes('--drive')
const depth=+(arg('depth',2)),top=+(arg('top',26)),callerOf=arg('callers')
const W=portrait?390:844,H=portrait?844:390

let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 12 minutes while '+phase+'. NOTHING WAS MEASURED - read this as '
  +'"could not run", never as a finding. `node tools/reap.mjs` for browsers whose script is gone.')
 process.exit(1)
},12*60*1000)
watchdog.unref?.()

const srv=await serve()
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
 if(!ran.ok)throw new Error(ran.explain()+' A paused game profiles perfectly and tells you nothing.')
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
 await sleep(1200)
 // Pin the car for the whole profile, in a rAF loop the profile itself will see (it costs four
 // assignments a frame). --drive is for when the streaming IS the point.
 phase=drive?'profiling while driving':'profiling, parked'
 if(drive)await b.eval(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',bubbles:true}));return 1`)
 else await b.eval(`const g=window.__dev.g;window.__scPin=setInterval(()=>{const q=g.p;q.x=${x};q.y=${y};q.v=0;q.vx=0;q.vy=0},8);return 1`)
 const before=await b.eval(`const d=window.__dev;return {zone:(d.g.world.at(d.g.p.x,d.g.p.y)||{}).zone,quality:d.city.quality==null?1:d.city.quality,cars:d.g.cars.length}`)
 await b.send('Profiler.enable')
 await b.send('Profiler.setSamplingInterval',{interval:200})
 await b.send('Profiler.start')
 await sleep(secs*1000)
 const {profile}=await b.send('Profiler.stop')
 const after=await b.eval(`const d=window.__dev;if(window.__scPin)clearInterval(window.__scPin);
  return {zone:(d.g.world.at(d.g.p.x,d.g.p.y)||{}).zone,quality:d.city.quality==null?1:d.city.quality,
   cars:d.g.cars.length,moved:Math.round(Math.hypot(d.g.p.x-(${x}),d.g.p.y-(${y})))}`)
 if(drive)await b.eval(`window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w',bubbles:true}));return 1`)

 // ---- the call tree, inclusive ----
 const byId=new Map();for(const n of profile.nodes)byId.set(n.id,n)
 const selfMs=new Map()
 const dt=profile.timeDeltas||[]
 for(let i=0;i<profile.samples.length;i++)selfMs.set(profile.samples[i],(selfMs.get(profile.samples[i])||0)+(dt[i]||0)/1000)
 const total=[...selfMs.values()].reduce((a,c)=>a+c,0)
 const nameOf=n=>{const c=n.callFrame||{};const u=(c.url||'').split('/').pop()||'(native)'
  return (c.functionName||'(anonymous)')+' '+u}
 const incl=new Map()                       // node id -> inclusive ms
 const order=[]                             // post-order
 const seen=new Set()
 const walk=id=>{if(seen.has(id))return;seen.add(id)
  const n=byId.get(id);if(!n)return
  for(const k of n.children||[])walk(k)
  order.push(id)}
 for(const n of profile.nodes)walk(n.id)
 for(const id of order){
  const n=byId.get(id)
  let v=selfMs.get(id)||0
  for(const k of n.children||[])v+=incl.get(k)||0
  incl.set(id,v)
 }
 // group by function name; flag a name that nests inside itself
 const byName=new Map(),recursive=new Set()
 const ancestors=[]
 const descend=id=>{const n=byId.get(id);if(!n)return
  const nm=nameOf(n)
  if(ancestors.includes(nm))recursive.add(nm)
  ancestors.push(nm)
  for(const k of n.children||[])descend(k)
  ancestors.pop()}
 const roots=profile.nodes.filter(n=>!profile.nodes.some(m=>(m.children||[]).includes(n.id)))
 for(const r of roots)descend(r.id)
 for(const n of profile.nodes){
  const nm=nameOf(n)
  const e=byName.get(nm)||{incl:0,self:0,nodes:0}
  e.incl+=incl.get(n.id)||0;e.self+=selfMs.get(n.id)||0;e.nodes++
  byName.set(nm,e)
 }
 // the subtree asked for: every node whose name contains `under`, and what its children cost
 // --under is matched against "<functionName> <file>", so `step game.js` names exactly one
 // function and `step` alone would also catch walker.js's. Every word must appear.
 const words=under.toLowerCase().split(/[\s.]+/).filter(Boolean)
 const picked=profile.nodes.filter(n=>{const nm=nameOf(n).toLowerCase();return words.every(w=>nm.includes(w))})
 // KEYED BY THE WHOLE PATH, NOT BY THE NAME, and that is a correction rather than a refinement: the
 // first version of this keyed children on their own name with the indentation glued to the front, so
 // two DIFFERENT parents' children that happened to share a name and a depth were added together and
 // printed as one line under whichever parent came first. It cost this agent half an hour reading
 // `groundSurface` as a child of the phone's ring poll when it was a child of `surface` beside it.
 // A tree printed from a profile has to carry the path or it is not a tree.
 const kids=new Map()
 const addKids=(ids,lvl,path)=>{
  for(const id of ids){
   const n=byId.get(id);if(!n)continue
   const key=path+'\u0000'+nameOf(n)
   const e=kids.get(key)||{incl:0,self:0,lvl,label:'  '.repeat(lvl)+nameOf(n)}
   e.incl+=incl.get(id)||0;e.self+=selfMs.get(id)||0
   kids.set(key,e)
   if(lvl<depth)addKids(n.children||[],lvl+1,key)
  }
 }
 const underIncl=picked.reduce((a,n)=>a+(incl.get(n.id)||0),0)
 addKids(picked.flatMap(n=>n.children||[]),1,under)
 // WHO ASKS. --callers names a function and this lists the functions that CALL it, each with the
 // inclusive time of the calls made from there. It is the other half of --under and the half that was
 // missing: --under answers "what is this function spending its time on", and when the answer to that
 // is "one callee, everywhere", the next question is always "and who is asking for it".
 const callers=new Map()
 if(callerOf){
  const want=callerOf.toLowerCase().split(/[\s.]+/).filter(Boolean)
  const parent=new Map()
  for(const n of profile.nodes)for(const k of n.children||[])parent.set(k,n.id)
  for(const n of profile.nodes){
   const nm=nameOf(n).toLowerCase()
   if(!want.every(w=>nm.includes(w)))continue
   const pid=parent.get(n.id)
   const key=pid&&byId.get(pid)?nameOf(byId.get(pid)):'(no caller in the profile)'
   const e=callers.get(key)||{incl:0,sites:0}
   e.incl+=incl.get(n.id)||0;e.sites++
   callers.set(key,e)
  }
 }

 const load=os.loadavg().map(v=>v.toFixed(1)).join(' ')
 const pct=v=>(100*v/total).toFixed(1).padStart(5)+'%'
 console.log('simcost'+(label?' ['+label+']':'')+': seed '+seed+' at '+at+' view '+view+'  viewport '+W+'x'+H
  +' dpr 2 touch  CPU SLOWED '+throttle+'x (NOT a number about this Mac)  load '+load)
 console.log('  zone '+before.zone+' -> '+after.zone+'   quality '+before.quality+' -> '+after.quality
  +'   cars '+before.cars+' -> '+after.cars+'   moved '+after.moved+' m'+(drive?'':' (pinned)'))
 console.log('  samples '+profile.samples.length+'   cpu in them '+total.toFixed(0)+' ms over '+secs+' s wall ('
  +(100*total/(secs*1000)).toFixed(0)+'% of one core)')
 const idle=byName.get('(idle) (native)')
 console.log('  (idle) '+(idle?pct(idle.self):'  0.0%')+'  - the throttle has taken the headroom away only if this is near zero')
 console.log('')
 console.log('INCLUSIVE BY FUNCTION (a caller carries its callees)')
 for(const [k,v] of [...byName].sort((a,b)=>b[1].incl-a[1].incl).slice(0,top))
  console.log('  '+pct(v.incl)+' incl  '+pct(v.self)+' self  '+k+(recursive.has(k)?'  *rec':''))
 console.log('')
 console.log('UNDER '+under+'  ('+pct(underIncl)+' of all CPU, '+underIncl.toFixed(0)+' ms, '+picked.length+' call sites)')
 for(const [,v] of [...kids].sort((a,b)=>b[1].incl-a[1].incl).slice(0,top))
  console.log('  '+pct(v.incl)+' incl  '+pct(v.self)+' self  '+v.label)
 if(callerOf){
  const tot=[...callers.values()].reduce((a,c)=>a+c.incl,0)
  console.log('')
  console.log('WHO CALLS '+callerOf+'  ('+pct(tot)+' of all CPU in total, '+tot.toFixed(0)+' ms)')
  for(const [k,v] of [...callers].sort((a,b)=>b[1].incl-a[1].incl).slice(0,top))
   console.log('  '+pct(v.incl)+'  '+v.incl.toFixed(0).padStart(6)+' ms  from '+k)
 }
 if(out)writeFileSync(out,JSON.stringify({label,seed,at,view,throttle,load,total,before,after,
  callers:[...callers].map(([k,v])=>({from:k,...v})),
  under,underIncl,byName:[...byName].map(([k,v])=>({name:k,...v})),kids:[...kids].map(([k,v])=>({name:k,...v}))},null,1))
}catch(e){
 if(noAnswer(e)){console.error('FAIL: '+e.message);process.exit(1)}
 throw e
}finally{clearTimeout(watchdog);await b.close();try{srv.srv.close()}catch{}}
