#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one (it takes arguments and drives a browser).
// A BEFORE/AFTER PAIR THAT IS ACTUALLY A PAIR.
//
// tools/look.mjs photographs THIS tree on a fixed port, which is the right thing when you want to
// see what is in front of you. It is the wrong thing for a before/after, because with a swarm on
// this machine the tree moves underneath you: a pinned-seed pair came back today with the minimap
// reading "Pine forest" in one half and "The Heights" in the other, because world generation itself
// was being edited between the two shots. That pair was evidence of nothing.
//
// This takes both halves from TREES YOU PIN YOURSELF, serves each on a port of its own, and
// photographs them from ONE browser one after the other - so the machine is in the same state for
// both. Build the halves like this:
//
//   mkdir -p $D/before $D/after
//   git archive HEAD | tar -x -C $D/before          # the last pushed commit, none of today's work
//   cp -R $D/before/. $D/after/
//   ...then apply ONLY your change to $D/after, by exact-string replacement
//
//   node tools/abshot.mjs --dir $D --tag fogday --clock noon --weather fog --view 4 --at -744,-648
//
//   --dir D        a directory holding `before/` and `after/`. Required.
//   --tag T        pictures land in tools/.out/T-before.png and T-after.png. Required.
//   --at X,Y       where to stand          --clock noon|night|golden
//   --weather W    clear|rain|storm|fog    --view 0-5        --seed N (default 413)
//   --out-of-car   get out first           --face X,Y        on foot, look at this point
//
// EVERY HALF PRINTS A WITNESS: position, zone, ground height, hour, weather, st.fog, fog.near and
// fog.far, the camera, the render size, city.quality, and the glow canvas's own lit-pixel count and
// total alpha. IF THE WITNESSES DISAGREE ABOUT THE WORLD, THE PAIR IS NOT A PAIR - say so and throw
// it away rather than offering it. One pair was caught that way here: the resolution governor had
// chosen 896x499 for one half and 768x428 for the other, so the glow-pixel counts were counts over
// canvases of different sizes and would have been a measurement of the machine's load. That is why
// this forces `city.quality` to its floor in both halves before it measures anything, and keeps
// forcing it until it stays - the governor can jump a step the moment its good-second counter is
// already full.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {open,sleep} from './cdp.mjs'
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff':'font/woff','.webp':'image/webp','.png':'image/png','.json':'application/json','.svg':'image/svg+xml','.avif':'image/avif','.jpg':'image/jpeg'}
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
const PIN=(()=>{const d=arg('dir');if(!d){console.error('abshot: --dir is required (a directory holding before/ and after/)');process.exit(2)}return d.replace(/\/+$/,'')+'/'})()
const tag=arg('tag')||(()=>{console.error('abshot: --tag is required');process.exit(2)})(), clock=arg('clock','noon'), weather=arg('weather','fog')
const view=arg('view','4'), seed=arg('seed','413'), foot=A.includes('--out-of-car')
const [tx,ty]=String(arg('at','-744,-648')).split(',').map(Number)
const faceAt=arg('face')?String(arg('face')).split(',').map(Number):null
let phase='start'
setTimeout(()=>{console.error('WATCHDOG: hung in "'+phase+'" - nothing was photographed');process.exit(3)},900000)

const servers={}
for(const half of ['before','after'])servers[half]=await serveRoot(PIN+half)
const b=await open('about:blank',{w:1280,h:800})
try{
 for(const half of ['before','after']){
  phase=half+': load'
  await b.send('Page.navigate',{url:'http://127.0.0.1:'+servers[half].port+'/index.html?seed='+seed+'&dev=1&v='+Date.now()})
  for(let i=0;i<300;i++){if(await b.eval('!!window.SC').catch(()=>false))break;await sleep(300)}
  phase=half+': play'
  await b.eval('window.SC.crewGo();return 1')
  let ran=false
  for(let i=0;i<80;i++){await sleep(300);if(await b.eval('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)').catch(()=>false)){ran=true;break}}
  if(!ran)throw new Error(half+': the game never started')
  phase=half+': settle'
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0
   d.clock(${JSON.stringify(clock)});d.prefs.weather=${JSON.stringify(weather)};d.prefs.view=${Number(view)};return 1`)
  for(let t=1;;t++){
   await b.eval(`window.__dev.go(${tx},${ty});window.__dev.g.world.stream(${tx},${ty},4);return 1`)
   await sleep(1500)
   const p=await b.eval('const c=window.__dev.g.p;return [c.x,c.y]')
   if(Math.hypot(p[0]-tx,p[1]-ty)<=12)break
   if(t>=3)throw new Error(half+': the teleport did not take')
  }
  if(foot){await b.eval(`for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true}));return 1`);await sleep(1800)}
  if(faceAt)await b.eval(`window.__dev.face(${faceAt[0]},${faceAt[1]});return 1`)
  else await b.eval(`window.__dev.g.p.a=Math.PI;return 1`)
  await sleep(6000)
  // PIN THE RESOLUTION. main.js's governor drops city.quality when frames run long, and on a loaded
  // machine it landed on 0.7 for one half of a pair and 0.6 for the other - different canvas sizes,
  // so the glow-pixel counts were not comparable and the pair was not a pair. Forced to the floor in
  // both halves: from there the governor can only climb, and only after nine good seconds.
  // ...and hold it there: gov.good can already be at nine, in which case the very next tick puts it
  // straight back up and the halves are drawn at different sizes again. Set, look, repeat.
  for(let i=0;i<12;i++){
   await b.eval('const c=window.__dev.city;c.quality=.6;c.resize();return 1')
   await sleep(260)
   if(await b.eval('return window.__dev.city.quality')===.6&&i>2)break}
  phase=half+': witness'
  const wit=await b.eval(`
   const d=window.__dev,g=d.g,th=d.third,p=g.p
   const cam=th.cams&&th.cams[0], fog=th.scene.fog, gl=th.glow
   const c=gl.getContext('2d').getImageData(0,0,gl.width,gl.height).data
   let lit=0,sum=0,top=gl.height
   for(let i=3;i<c.length;i+=4){const a=c[i];if(a>8){lit++;sum+=a;const y=((i-3)/4/gl.width)|0;if(y<top)top=y}}
   return {half:${JSON.stringify(half)},
    at:[Math.round(p.x),Math.round(p.y)],zone:(g.world.at(p.x,p.y)||{}).zone,
    ground:+th.gnd(p.x,p.y).toFixed(2),hour:Math.round(g.hour),
    weather:th.st.kind,fog:+th.st.fog.toFixed(2),rain:+th.st.rain.toFixed(2),
    night:+th.st.night.toFixed(2),fogNear:+fog.near.toFixed(1),fogFar:+fog.far.toFixed(1),
    cam:cam?[+cam.position.x.toFixed(1),+(-cam.position.z).toFixed(1),+cam.position.y.toFixed(1)]:null,
    render:[th.canvas.width,th.canvas.height],quality:+(d.city.quality==null?1:d.city.quality).toFixed(2),
    glowCanvas:[gl.width,gl.height],glowPixels:lit,glowLight:Math.round(sum/255),
    glowMeanAlpha:lit?+(sum/lit).toFixed(1):0,glowTopRow:lit?top:null,cars:g.cars.length}`)
  console.log('WITNESS '+JSON.stringify(wit))
  const f=await b.shot(tag+'-'+half)
  console.log('picture: '+f)
  if(b.errors.length){for(const e of b.errors.slice(0,2))console.error('PAGE ERROR ('+half+'): '+e);b.errors.length=0}
 }
}finally{for(const s of Object.values(servers))s.srv.close();await b.close()}
