#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one (it takes arguments and drives a browser).
// DRIVING AT A DECK END AND WRITING DOWN WHAT HAPPENS, ONE SAMPLE PER METRE.
//
// tools/abutment.mjs measures deck ends out of a world that is standing still. That is the right way
// to find them all, and it is not evidence that a car can drive one: the thing that decides that is
// `roads.js deckFloor()`, called from game.js every tick against the car's own z, and the only honest
// way to ask it is to put a car on the road and drive. Robert did exactly that and fell through a
// bridge that every check in this folder called fine.
//
// So this drives THE REAL CAR - the game's own physics, the game's own step, full throttle - from a
// run-up point, along one axis, through the place in question, and records one line per metre:
//
//   y=1380  z=22.04  ground=10.38  onDeck=1  mph=58
//
// z is the car's height above the ground under it, `ground` is the terrain there, onDeck is whether
// deckFloor() gave it a deck this tick, and mph is how fast it was going when it got there. A car
// that reaches the far end with onDeck going 1 -> 0 and z climbing while ground stays put has left
// the road; one that arrives with z at about 0 is on the ground, which is the whole point.
//
//   node tools/deckdrive.mjs --root . --tag kestrel --seed 413 --from 400,3240 --to 120,3240
//
//   --root R       the tree to drive. Required. Served on a port of its own - see below.
//   --tag T        what to call it; the trace goes to tools/.out/T.txt, the picture to T.png
//   --seed N       world seed. PIN IT.
//   --from X,Y     where the run-up starts        --to X,Y   where to stop
//   --speed N      m/s to reach before sampling starts (default 24, about 54 mph)
//   --runup N      metres of run-up allowed to reach it (default 140)
//   --view N       camera (default 4, behind the car)   --clock C   noon | night | golden
//   --shot X,Y     photograph at the nearest approach to this point (default: --to)
//   --layer L      top (default) | ground, as look.mjs: `top` puts the car ON a deck over --from
//
// THE PORT TRAP, which has caught eight agents and is why there is no --port here. Port 5502 is
// whoever started first and has been another agent's checkout more than once; a picture came back
// green and 60 fps and was of someone else's world. This serves the root it was given on an
// EPHEMERAL port of its own (listen(0)), like tools/abshot.mjs, and prints which one - so there is
// nothing to collide with and nothing to get wrong. It also fetches city/roads.js back off its own
// server and prints the length, so "I measured the tree I meant to" is in the output and not in a
// claim.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {open,sleep,until} from './cdp.mjs'

const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
 '.woff':'font/woff','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.json':'application/json',
 '.svg':'image/svg+xml','.avif':'image/avif','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav'}
const serveRoot=root=>new Promise(res=>{
 const srv=http.createServer((req,r)=>{
  let u=decodeURIComponent(req.url.split('?')[0]);if(u.endsWith('/'))u+='index.html'
  const f=path.join(root,u)
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'})
  fs.createReadStream(f).pipe(r)})
 srv.listen(0,'127.0.0.1',()=>res({srv,port:srv.address().port}))})

const A=process.argv.slice(2)
const arg=(k,d=null)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1]}
const die=m=>{console.error('deckdrive: '+m);process.exit(2)}
const root=path.resolve(arg('root')||die('--root is required'))
const tag=arg('tag')||die('--tag is required')
const seed=arg('seed','413'), clock=arg('clock','noon'), view=Number(arg('view','4'))
const layer=arg('layer','top')
const from=String(arg('from')||die('--from X,Y is required')).split(',').map(Number)
const to=String(arg('to')||die('--to X,Y is required')).split(',').map(Number)
const shot=arg('shot')?String(arg('shot')).split(',').map(Number):to
const want=Number(arg('speed','24')), runup=Number(arg('runup','140'))
const ax=Math.abs(to[0]-from[0])>=Math.abs(to[1]-from[1])?'x':'y'
const dir=Math.sign((ax==='x'?to[0]-from[0]:to[1]-from[1]))||1
const out=new URL('./.out/',import.meta.url)
fs.mkdirSync(out,{recursive:true})

let phase='start'
const WD=setTimeout(()=>{console.error('WATCHDOG: hung in "'+phase+'" - nothing was driven');process.exit(3)},900000)

const {srv,port}=await serveRoot(root)
// Proof that the server in front of this browser is serving the tree named on the command line, and
// not whatever else is on this machine. Checked, printed, and part of the output.
const own=await (await fetch('http://127.0.0.1:'+port+'/city/roads.js')).text()
const disk=fs.readFileSync(path.join(root,'city/roads.js'),'utf8')
if(own!==disk)throw new Error('the server handed back a city/roads.js that is not the one on disk at '
 +root+' - '+own.length+' bytes against '+disk.length)
console.log('deckdrive: serving '+root+' on 127.0.0.1:'+port+'; its city/roads.js is '+own.length
 +' bytes and names authored(): '+/export const authored=/.test(own))

const b=await open('about:blank',{w:1280,h:800})
let trace=[],shotAt=null
try{
 phase='load'
 await b.send('Page.navigate',{url:'http://127.0.0.1:'+port+'/index.html?seed='+seed+'&dev=1&v='+Date.now()})
 const seen=await until(()=>b.probe('!!window.SC'),{ms:90000,what:'window.SC'})
 if(!seen.ok)throw new Error(seen.explain())
 phase='play'
 await b.eval('window.SC.crewGo();return 1')
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
  {ms:24000,what:'the game clock'})
 if(!ran.ok)throw new Error('the game never started: '+ran.explain())
 phase='settle'
 // Police off: they do not stop for a measurement, and an arrest ends the drive. Camera and clock
 // pinned so the picture is comparable with the other half of the pair.
 await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0
  d.g.capture=0;d.clock(${JSON.stringify(clock)});d.prefs.view=${view};return 1`)
 phase='teleport'
 // The run-up point, with the chunks round it built - go() streams at radius 0, which is a car
 // standing in an empty world. `top` lifts it onto a deck over that point the way look.mjs does.
 for(let t=1;;t++){
  await b.eval(`const d=window.__dev;d.go(${from[0]},${from[1]});d.g.world.stream(${from[0]},${from[1]},5);return 1`)
  await sleep(1400)
  const p=await b.eval('const c=window.__dev.g.p;return [c.x,c.y]')
  if(Math.hypot(p[0]-from[0],p[1]-from[1])<=12)break
  if(t>=3)throw new Error('the teleport did not take')
 }
 if(layer==='top')await b.eval(`const g=window.__dev.g,p=g.p,w=g.world
  let hi=null
  for(const o of w.near(p.x,p.y,1)){if(o.type!=='span'||o.gone)continue
   if(Math.abs(p.x-o.x)>o.w/2||Math.abs(p.y-o.y)>o.l/2)continue
   const t=o.a0+(o.a1-o.a0)*Math.min(1,Math.max(0,o.ax==='x'?(p.x-o.x)/o.w+.5:(p.y-o.y)/o.l+.5))
   if(hi===null||t>hi)hi=t}
  if(hi!==null)p.z=hi-p.G+.1
  return hi`)
 phase='drive'
 // THE DRIVE. g.step is wrapped rather than the keyboard faked, because the keyboard goes through
 // controls() inside main.js's frame loop and is rebuilt every frame - there is nothing to hold. The
 // wrapper gives the player full throttle and no steering, and pins the heading, so what is being
 // measured is the ROAD and not the driving. Sampling starts once the car is up to speed and takes
 // one line each time it crosses a whole metre along its axis.
 await b.eval(`const g=window.__dev.g,p=g.p
  const AX=${JSON.stringify(ax)},DIR=${dir},A=Math.atan2(${to[0]-from[0]},${to[1]-from[1]})
  const END=${ax==='x'?to[0]:to[1]},START=${ax==='x'?from[0]:from[1]},WANT=${want},RUNUP=${runup}
  window.__trace=[];window.__fell=null
  let mark=null,armed=false
  const orig=g.step.bind(g)
  g.step=(c,h)=>{
   p.a=A
   // HOLD THE TARGET SPEED rather than pinning the throttle down. Full throttle on an expressway
   // reaches about 50 m/s, and at 60 ticks a second that is 0.83 m of ground a tick - so "one sample
   // per metre" becomes one sample per 1.24 m and the trace stops being the thing it claims to be.
   // Lifting off above the target keeps the tick under half a metre, which it can sample honestly.
   orig({gas:(p.v||0)<WANT?1:0,turn:0,brake:0},h)
   const along=AX==='x'?p.x:p.y
   if(!armed){
    if((p.v||0)>=WANT*.98)armed=true
    else if(Math.abs(along-START)>RUNUP)armed=true          // out of run-up: sample what we have
    if(!armed)return
   }
   if(DIR>0?along>END:along<END){g.step=orig;return}
   if(mark===null||Math.abs(along-mark)>=1){
    mark=mark===null?Math.round(along):mark+DIR*Math.max(1,Math.abs(along-mark))
    window.__trace.push({x:+p.x.toFixed(2),y:+p.y.toFixed(2),z:+(p.z||0).toFixed(2),
     g:+(p.G||0).toFixed(2),floor:+(p.floor||0).toFixed(2),deck:p.deck?1:0,
     air:+(p.air||0).toFixed(2),mph:Math.round((p.v||0)*2.2369362)})
    if(window.__trace.length>4000){g.step=orig}
   }
  }
  return 1`)
 // let it run, streaming round the car as it goes (the game streams too, but a teleported car at
 // speed can outrun it), and stop when it has arrived or stopped moving
 phase='rolling'
 let still=0
 for(let t=0;t<120;t++){
  await sleep(500)
  const s=await b.eval(`const g=window.__dev.g,p=g.p;g.world.stream(p.x,p.y,4)
   return {n:window.__trace.length,x:+p.x.toFixed(1),y:+p.y.toFixed(1),v:+(p.v||0).toFixed(1),done:g.step.name==='bound step'}`)
  if(shotAt===null){
   const d=Math.hypot(s.x-shot[0],s.y-shot[1])
   if(d<14){shotAt={...s,d:+d.toFixed(1)}
    await b.send('Page.bringToFront',{}).catch(()=>{})
    const img=await b.send('Page.captureScreenshot',{format:'png'})
    fs.writeFileSync(new URL(tag+'.png',out),Buffer.from(img.data,'base64'))}
  }
  // A WITNESS WHILE IT RUNS. A drive that collects nothing looks exactly like a drive that went
  // perfectly, and the first two runs of this tool collected nothing because the start point was in
  // Bluewater Bay. Say where the car is and how fast, so a dead run says so while it is still cheap.
  if(t%4===0||s.n===0&&t>6)console.error('  ..'+t+': at '+s.x+','+s.y+' v='+s.v+' samples='+s.n)
  if(s.done)break
  if(s.v<0.4){if(++still>6)break}else still=0
 }
 if(!shotAt){
  const img=await b.send('Page.captureScreenshot',{format:'png'})
  fs.writeFileSync(new URL(tag+'.png',out),Buffer.from(img.data,'base64'))
 }
 trace=await b.eval('return window.__trace')
}finally{
 clearTimeout(WD)
 try{await b.close()}catch{}
 srv.close()
}

const lines=trace.map(s=>(ax==='x'?'x='+s.x.toFixed(2):'y='+s.y.toFixed(2))
 +'  z='+s.z.toFixed(2)+'  ground='+s.g.toFixed(2)+'  onDeck='+s.deck+'  mph='+s.mph)
fs.writeFileSync(new URL(tag+'.txt',out),
 '# deckdrive '+tag+'  root='+root+'  seed='+seed+'  from '+from+' to '+to+'  axis '+ax+'\n'
 +lines.join('\n')+'\n')
console.log('deckdrive: '+trace.length+' samples; trace tools/.out/'+tag+'.txt, picture tools/.out/'+tag+'.png'
 +(shotAt?' (taken at '+shotAt.x+','+shotAt.y+', '+shotAt.d+' m from the mark)':' (taken at the end of the run)'))
// the verdict, in the two numbers that say whether the car stayed on the road
const onDeck=trace.filter(s=>s.deck).length
const air=trace.filter(s=>s.air>0.05).length
const last=trace[trace.length-1]
console.log('deckdrive: '+onDeck+' of '+trace.length+' samples on a deck, '+air+' in the air'
 +(last?'; it finished at '+(ax==='x'?'x='+last.x:'y='+last.y)+' z='+last.z.toFixed(2)
   +' ground='+last.g.toFixed(2)+' onDeck='+last.deck+' at '+last.mph+' mph':''))
for(const l of lines)console.log('  '+l)
