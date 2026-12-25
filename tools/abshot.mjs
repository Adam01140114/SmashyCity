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
//   --lift         also measure what the glow puts on the SCREEN, not only on its own canvas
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
//
// AND THE WITNESS ABOVE HAS A BLIND SPOT, which `--lift` exists to cover. Everything in it is read
// off the glow canvas, which says what was PAINTED. It cannot say what reached the screen, because
// `#glow3d` is composited into the page with `mix-blend-mode:screen` over whatever the layers under
// it have already drawn (city/city.css). Two consequences, both found the hard way:
//
//   - a change to the ORDER of those layers - which is one line in third.js's constructor - leaves
//     every number in the witness bit-for-bit identical and still changes the picture. A pair shot
//     without `--lift` would have reported "no change" about a change.
//   - `screen` is not `lighter`. Painting over a near-white fogged backdrop has almost no headroom
//     left to brighten, so the same canvas alpha is worth far less on screen by day than by night.
//     The canvas numbers alone will tell you the day case is a third of the night case; the screen
//     says it is a twentieth. Only one of those is what Robert is looking at.
//
// So `--lift` shoots the finished frame with the glow layer and then with `display:none` on it
// (`atmos()` only ever touches `.hidden`, so `style.display` is a switch it cannot fight), decodes
// both PNGs and reports the luminance the glow actually adds. A THIRD shot, glow back on, is the
// CONTROL: cars move and the HUD ticks between any two frames, and a lift that is not well clear of
// that noise is a measurement of the traffic rather than of the lights.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {open,sleep,until} from './cdp.mjs'
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff':'font/woff','.webp':'image/webp','.png':'image/png','.json':'application/json','.svg':'image/svg+xml','.avif':'image/avif','.jpg':'image/jpeg'}
const serveRoot=root=>new Promise(res=>{
 const srv=http.createServer((req,r)=>{
  let u=decodeURIComponent(req.url.split('?')[0]);if(u.endsWith('/'))u+='index.html'
  const f=path.join(root,u)
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'})
  fs.createReadStream(f).pipe(r)})
 srv.listen(0,'127.0.0.1',()=>res({srv,port:srv.address().port}))})

// A screenshot read back as pixels. No dependencies, like everything else in tools/: Chrome's
// `Page.captureScreenshot` gives 8-bit non-interlaced PNG, so this handles exactly that and REFUSES
// anything else rather than returning plausible nonsense.
const png=file=>{
 const b=fs.readFileSync(file)
 let p=8,w=0,h=0,depth=0,type=0;const idat=[]
 while(p+8<=b.length){
  const len=b.readUInt32BE(p),tag=b.toString('ascii',p+4,p+8)
  if(tag==='IHDR'){w=b.readUInt32BE(p+8);h=b.readUInt32BE(p+12);depth=b[p+16];type=b[p+17]}
  else if(tag==='IDAT')idat.push(b.subarray(p+8,p+8+len))
  else if(tag==='IEND')break
  p+=12+len
 }
 if(depth!==8||(type!==2&&type!==6))throw new Error(file+': PNG bit depth '+depth+', colour type '
  +type+' - this reader only does 8-bit RGB/RGBA, and guessing would give numbers that look fine')
 const ch=type===6?4:3,raw=zlib.inflateSync(Buffer.concat(idat)),stride=w*ch,d=Buffer.alloc(h*stride)
 if(raw.length<h*(stride+1))throw new Error(file+': PNG data is short - '+raw.length+' bytes for '
  +h+' rows of '+stride)
 for(let y=0;y<h;y++){
  const ft=raw[y*(stride+1)],row=y*stride
  for(let x=0;x<stride;x++){
   const a=x>=ch?d[row+x-ch]:0,up=y?d[row-stride+x]:0,ul=(x>=ch&&y)?d[row-stride+x-ch]:0
   let v=raw[y*(stride+1)+1+x]
   if(ft===1)v+=a
   else if(ft===2)v+=up
   else if(ft===3)v+=(a+up)>>1
   else if(ft===4){const q=a+up-ul,pa=Math.abs(q-a),pb=Math.abs(q-up),pc=Math.abs(q-ul)
    v+=(pa<=pb&&pa<=pc)?a:(pb<=pc?up:ul)}
   else if(ft!==0)throw new Error(file+': unknown PNG row filter '+ft+' on row '+y)
   d[row+x]=v&255
  }
 }
 return {w,h,ch,d}
}
// How much brighter the first shot is than the second, in luminance out of 255. One-sided on
// purpose: light added is what a glow does, and the control is measured the same way so the two
// numbers are comparable. `topRow` is the highest row on the screen the glow still reaches, which
// is the number that tracks blobs sitting on the skyline.
const liftOf=(A1,B1,gate)=>{
 if(A1.w!==B1.w||A1.h!==B1.h)throw new Error('two shots of different sizes, '+A1.w+'x'+A1.h+' and '
  +B1.w+'x'+B1.h+' - that is a measurement of the resolution governor, not of the lights')
 const lum=(S,i)=>.2126*S.d[i]+.7152*S.d[i+1]+.0722*S.d[i+2]
 let n=0,sum=0,max=0,top=A1.h
 for(let y=0;y<A1.h;y++)for(let x=0;x<A1.w;x++){
  const i=(y*A1.w+x)*A1.ch,v=lum(A1,i)-lum(B1,i)
  if(v>gate){n++;sum+=v;if(v>max)max=v;if(y<top)top=y}
 }
 return {gate,pixels:n,share:+(100*n/(A1.w*A1.h)).toFixed(2),mean:n?+(sum/n).toFixed(1):0,
  max:Math.round(max),total:Math.round(sum/255),topRow:n?top:null}
}

const A=process.argv.slice(2)
const arg=(k,d=null)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1]}
const PIN=(()=>{const d=arg('dir');if(!d){console.error('abshot: --dir is required (a directory holding before/ and after/)');process.exit(2)}return d.replace(/\/+$/,'')+'/'})()
const tag=arg('tag')||(()=>{console.error('abshot: --tag is required');process.exit(2)})(), clock=arg('clock','noon'), weather=arg('weather','fog')
const view=arg('view','4'), seed=arg('seed','413'), foot=A.includes('--out-of-car'), LIFT=A.includes('--lift')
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
  // clock-bounded, each probe on cdp.mjs's short budget. 300 tries of a call that could wait for
  // ever was not a 90-second poll; it was one call, for ever, and this tool photographs both halves
  // of a before/after pair - a half that silently never loaded is the worst outcome it has.
  const seen=await until(()=>b.probe('!!window.SC'),{ms:90000,what:'window.SC in the '+half+' half'})
  if(!seen.ok)console.error('WARNING: '+seen.explain())
  phase=half+': play'
  await b.eval('window.SC.crewGo();return 1')
  let ran=false
  ran=(await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
   {ms:24000,what:'the game clock in the '+half+' half'})).ok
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
  // clock-bounded like every other wait in tools/ now: the count was standing in for a timeout, and
  // a count is only a timeout if each turn costs what you assume. Three settled turns, then stop.
  for(const end=Date.now()+4000;;){
   await b.eval('const c=window.__dev.city;c.quality=.6;c.resize();return 1')
   await sleep(260)
   if(await b.probe('return window.__dev.city.quality')===.6&&Date.now()>=end)break
   if(Date.now()>=end+8000)break}
  // STOP THE WORLD BEFORE MEASURING THE SCREEN. The first `--lift` run measured a glow lift of 2832
  // and a CONTROL - two consecutive shots with nothing changed at all - of 2508 over 114,963 pixels.
  // Fifty-five cars, the streaming world and the HUD all move between any two frames, so the signal
  // and the noise were the same size and the measurement was worthless. The control is what said so,
  // which is the only reason to take one.
  // THERE ARE TWO LOOPS AND KILLING ONE DOES NOTHING. `city/main.js` schedules `onRefresh` with a
  // bare `requestAnimationFrame(onRefresh)`, which replacing the global does stop - and then a
  // `setInterval(...,16)` four lines below it calls `frame()` anyway, sixty times a second, as the
  // backstop for a tab the browser is not animating. Overriding rAF alone was measured and the
  // control did not move: 95,393 pixels still changing between two "frozen" shots. That interval
  // runs `frame()` only while `!document.hidden`, so the second half of the freeze is to make the
  // document say it is hidden. The canvases keep their bitmaps either way, because showing and
  // hiding a layer is the browser's compositing and not the game's drawing.
  //
  // AND THEN CHECK THAT IT WORKED, rather than assuming it: the game clock has to stop. A freeze
  // that silently did not take gives a lift number that is a measurement of the traffic, and it
  // looks exactly like a real one.
  if(LIFT){phase=half+': freeze'
   await b.eval("window.requestAnimationFrame=function(){return 0}\n"
    +"try{Object.defineProperty(document,'hidden',{configurable:true,get:function(){return true}})}catch(e){}\n"
    +"return 1")
   await sleep(700)
   const t1=await b.eval('return window.__dev.g.t');await sleep(600)
   const t2=await b.eval('return window.__dev.g.t')
   if(t1!==t2)throw new Error(half+': the game would not stop - g.t ran on from '+t1+' to '+t2
    +'. Every lift number below would be a measurement of the traffic, so NOTHING IS ASSERTED '
    +'about the glow')
   console.log('frozen ('+half+'): the game clock is held at t='+t2)}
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
    night:+th.st.night.toFixed(2),gold:+th.st.air.gold.toFixed(2),
    // the veil AS IT STANDS, not parsed: the first version picked the alpha out with a regex and
    // reported null, and a witness field that quietly says null is worse than one that says what it
    // saw. The layer order only matters as far as this is not 'none'.
    veil:th.veilEl.hidden?'none':(th.veilEl.style.backgroundColor||'(unset)'),
    layers:[...th.canvas.parentNode.children].filter(e=>e.id&&/3d$/.test(e.id)).map(e=>e.id),
    fogNear:+fog.near.toFixed(1),fogFar:+fog.far.toFixed(1),
    cam:cam?[+cam.position.x.toFixed(1),+(-cam.position.z).toFixed(1),+cam.position.y.toFixed(1)]:null,
    render:[th.canvas.width,th.canvas.height],quality:+(d.city.quality==null?1:d.city.quality).toFixed(2),
    glowCanvas:[gl.width,gl.height],glowPixels:lit,glowLight:Math.round(sum/255),
    glowMeanAlpha:lit?+(sum/lit).toFixed(1):0,glowTopRow:lit?top:null,cars:g.cars.length}`)
  console.log('WITNESS '+JSON.stringify(wit))
  const f=await b.shot(tag+'-'+half)
  console.log('picture: '+f)
  if(LIFT){
   phase=half+': lift'
   const glowOn=png(f)
   await b.eval("window.__dev.third.glow.style.display='none';return 1");await sleep(400)
   const glowOff=png(await b.shot(tag+'-'+half+'-noglow'))
   await b.eval("window.__dev.third.glow.style.display='';return 1");await sleep(400)
   const glowAgain=png(await b.shot(tag+'-'+half+'-again'))
   // the control at the SAME gates, or it is not a control: the noise is many pixels moving a little
   // and the glow is fewer pixels moving a lot, so a control read at one gate and a glow at another
   // compares nothing.
   console.log('SCREEN '+JSON.stringify({half,shot:[glowOn.w,glowOn.h],
    glow:liftOf(glowOn,glowOff,2),blobs:liftOf(glowOn,glowOff,8),
    control:liftOf(glowAgain,glowOn,2),controlBlobs:liftOf(glowAgain,glowOn,8)}))
  }
  if(b.errors.length){for(const e of b.errors.slice(0,2))console.error('PAGE ERROR ('+half+'): '+e);b.errors.length=0}
 }
}finally{
 // AND THEN ACTUALLY STOP. `srv.close()` only stops a server ACCEPTING; the keep-alive sockets
 // Chrome opened keep the event loop alive, so this printed everything it had and then SAT THERE
 // until its own 900 s watchdog killed it at exit 3. Five finished runs were found alive at once on
 // this machine doing exactly that - which is the pile MACHINE.md exists about, except that every
 // one of them had already done its job. Drop the connections, close the browser, leave.
 for(const s of Object.values(servers)){s.srv.closeAllConnections?.();s.srv.close()}
 await b.close()
}
process.exit(0)
