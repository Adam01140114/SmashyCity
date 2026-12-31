#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one (it takes arguments and drives a browser).
//
// A FRAME SEQUENCE THROUGH ONE STUNT JUMP, in whichever camera you ask for.
//
// tools/look.mjs takes one picture per browser, and the thing this feature has to be judged on is a
// MOVE: the frame opening at the lip, the car settling back, the shot closing on the landing. One
// still cannot show that, and six browsers to get six stills is six Chromes on a shared Mac.
//
// So: one page, one real jump off one of the world's own ramps, driven with the throttle held, and a
// burst of screenshots through the flight - each labelled with the numbers behind it (how far into the
// shot the blend is, how wide the frustum has gone, where the car is). The pictures and the numbers
// come out of the SAME frame, so a picture cannot be of a different moment than its caption.
//
//   node tools/stuntshots.mjs --name chase --view 0
//   node tools/stuntshots.mjs --name behind --view 4 --shots 8
//
//   --name N     what to call the pictures: tools/.out/N-0.png, N-1.png ... Required.
//   --view N     0 Chase (the default install), 1 Close, 2 Wide, 3 Overhead, 4 Behind, 5 Cockpit
//   --shots N    how many frames through the flight (default 16; it stops 3 frames after the end)
//   --land       one frame of the open, then wait unphotographed and burst on the LANDING (see below)
//   --ramp N     which of the world's ramps to jump, in sweep order (default 6)
//   --speed V    m/s to arrive at the lip (default 34)
//   --seed N     world seed (default 413 - PIN IT)
//   --size WxH   default 1280x800
//   --port N      drive a server somebody has already started, on 127.0.0.1:N. With no --port and no
//                 SC_SERVE this tool SERVES ITS OWN WORKTREE on a port of its own and photographs that.
//
// IT IS A TOOL AND NOT A CHECK, which is what line 2 says and what tools/suite.sh reads line 2 for: it
// takes arguments and drives a browser, so the suite leaves it out. Run with no arguments it prints the
// usage below and exits 2, the way every tool in here does - that is the tool declining to invent a
// filename for your pictures, NOT a check failing, and NOT a check that has quietly been asserting
// nothing. There is nothing in this file for a check runner to assert: it photographs, and a person
// looks at the photographs. (It does throw, and exit non-zero, when the page it photographed was broken
// - but only once it has actually got that far.)
//
// WHAT IT IS HONEST ABOUT. A screenshot stalls the page's requestAnimationFrame, so the flight this
// photographs takes far longer in wall clock than a flight the player takes, and the game advances in
// bigger steps between shots than between ordinary frames (city/main.js caps a frame at 0.25 s). The
// SEQUENCE of states is a real flight driven by the real physics and the real easing; the TIMING of it
// is not, and nothing here should be read as one. tools/perf.mjs is the instrument for timing.
import {open,serve,sleep,until} from './cdp.mjs'

const A=process.argv.slice(2)
const arg=(k,d=null)=>{const i=A.indexOf('--'+k);return i<0?d:(A[i+1]&&!A[i+1].startsWith('--')?A[i+1]:true)}
const name=arg('name')
if(!name){console.error('tools/stuntshots.mjs is a TOOL, not a check: it photographs a stunt jump and a '
 +'person looks at the pictures. It asserts nothing, tools/suite.sh leaves it out by the TOOL on its '
 +'line 2, and this exit 2 is it refusing to invent a name for your pictures - not a failure.\n'
 +'node tools/stuntshots.mjs --name <what to call them> [--view 0-5] [--shots N] [--land] '
 +'[--ramp N] [--speed V] [--seed N] [--size WxH] [--port N]');process.exit(2)}
const seed=+arg("seed",413),view=+arg("view",0),shots=+arg("shots",16),rampN=+arg("ramp",6)
const speed=+arg('speed',34)
const [W,H]=String(arg('size','1280x800')).split('x').map(Number)

// A WATCHDOG, BECAUSE NOTHING IN THIS REPOSITORY TIMES OUT and this one drives a browser, which is the
// expensive kind (MACHINE.md §4: at load 40 Chrome does not merely run slowly, it fails to start). If
// it fires it says it ASSERTED NOTHING and photographed nothing - "could not run" and "the shot is
// wrong" are different sentences, and a tool that wears one for the other has started lying.
let phase='starting Chrome'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 10 minutes while '+phase+'. NOTHING was photographed and NOTHING '
  +'was asserted - read this as "could not run", not as "the cinematic is broken". Check the load '
  +'average and `ps -eo pid,etime,args | grep "node tools/"` for runs hours old.')
 process.exit(3)
},10*60*1000)

// The ramp to jump, out of the world itself rather than a place invented here.
phase='finding a ramp in the world'
globalThis.window={THREE:{}}
const {generate}=await import('../city/world.js')
const ramps=[]
for(let j=-4;j<44&&ramps.length<=rampN;j++)for(let i=-8;i<=8&&ramps.length<=rampN;i++)
 for(const q of generate(seed,i,j).items)if(q.type==='ramp')ramps.push(q)
const ramp=ramps[rampN]
if(!ramp){console.error('FAIL: seed '+seed+' has no ramp number '+rampN+' in the sweep ('+ramps.length
 +' found). NOTHING was photographed.');process.exit(3)}
console.log('ramp '+rampN+' of seed '+seed+' at '+ramp.x.toFixed(0)+','+ramp.y.toFixed(0)
 +' - driving at it from 52 m south at '+speed+' m/s, camera view '+view)

// WHICH SERVER, AND IT USED TO BE THE WRONG ONE. This line read `http://127.0.0.1:5502/index.html`,
// which is the port trap AGENTS.md has a whole paragraph about: 5502 is whoever started first, and on
// this Mac that has already been a `python3 -m http.server` from a DIFFERENT CHECKOUT - look.mjs
// photographed another agent's world through it, green 60 fps and ten models that do not exist here,
// with nothing in the output saying so. A tool pinned to a shared port cannot tell you whose world it
// photographed, and that is worse than not running: the pictures look right.
//
// So by default it SERVES ITS OWN WORKTREE, on an ephemeral port of its own, with no-store headers
// (cdp.mjs serve(), which is what every other browser-driving check in here already uses). There is
// then nothing to start first, nothing to collide with, and the pictures are of THIS tree by
// construction. --port and SC_SERVE still point it at a server somebody else started, the same two
// reaches look.mjs grew for the same reason, with --port winning if both are given.
const given=arg('port')?'http://127.0.0.1:'+arg('port'):(process.env.SC_SERVE||'')
const own=given?null:await serve()
const base=(given||own.url).replace(/\/+$/,'')
console.log('serving '+(given?'(yours) ':'(mine) ')+base)
const url=base+'/index.html?seed='+seed+'&dev=1&v='+Date.now()
const b=await open(url,{w:W,h:H})
const frames=[]
try{
 phase='waiting for the garage to build and clicking Play'
 const ready=await until(()=>b.probe('!!window.SC'),{ms:60000,what:'window.SC'})
 if(!ready.ok)throw new Error(ready.explain())
 await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
  const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
  {ms:60000,what:'the game clock (__dev.g.t)'})
 if(!ran.ok)throw new Error(ran.explain()+' A paused game photographs perfectly and tells you nothing.')

 phase='lining the car up at the ramp'
 await b.eval(`const d=window.__dev,g=d.g
  d.prefs.view=${view};d.clock('noon')
  g.level=0;g.heat=0;g.chopper=null;if(g.cops)g.cops.length=0;g.capture=0
  d.go(${ramp.x},${ramp.y}-52);g.world.stream(${ramp.x},${ramp.y},4)
  return 1`)
 await sleep(2500)                                   // let the chunks build round the landing
 const where=await b.eval(`const d=window.__dev,g=d.g,p=g.p
  return {at:[Math.round(p.x),Math.round(p.y)],zone:(g.world.at(p.x,p.y)||{}).zone,
   stuntOK:!!g.stuntOK,view:d.prefs.view,reduce:!!d.prefs.reduce}`)
 console.log('lined up: '+JSON.stringify(where))
 if(!where.stuntOK)throw new Error('g.stuntOK is false before the run even started ('
  +JSON.stringify(where)+'), so no cinematic can arm and the pictures would show nothing. Check '
  +'prefs.stuntSlow, reduced motion and the number of players.')

 phase='holding the throttle at the ramp'
 // the real control path - a held key, not a number written into the car
 await b.eval(`const d=window.__dev,p=d.g.p
  p.a=0;p.v=${speed};p.vx=0;p.vy=${speed}
  for(const t of ['keydown'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyW',key:'w',bubbles:true}))
  return 1`)

 // A reading of the frame as it stands: the blend the renderer is actually easing, the frustum it
 // actually built, and where the car actually is. Read off the live objects, not recomputed here.
 // WHERE THE CAR IS ON THE SCREEN, through the very camera that drew the frame. Worked out here and
 // not by eye off the picture, because the one thing a photograph of a townscape is bad at is telling
 // you which of nine small cars is yours - I guessed wrong off one of these and had to come back.
 // Through cam.project(), not city.map(): the painter's own map() does not know about the zoom.
 const readFrame=`const d=window.__dev,g=d.g,p=g.p,th=d.third,i=${view}
  const o=th.ortho&&th.ortho[i],DS=th.driveS&&th.driveS[i],c=d.city.cams[0],T=window.THREE
  const cam=(th.rects&&th.rects[i])?(o||th.cams[i]):null
  let at=null
  if(cam&&(o||th.cams[i])){
   const q=new T.Vector3(p.x,th.gnd(p.x,p.y)+(p.z||0),-p.y).project(o||th.cams[i])
   const r=th.rects[i]
   at=[Math.round(r.x0+(q.x+1)/2*r.w),Math.round(r.y0+(1-q.y)/2*r.h),r.w,r.h]
  }
  return {t:+g.t.toFixed(2),air:+(p.air||0).toFixed(2),z:+((p.z||0)-(p.floor||0)).toFixed(2),
   v:+Math.hypot(p.vx,p.vy).toFixed(1),stunt:!!g.stunt,k:g.stunt?+g.stunt.k.toFixed(2):0,
   blend:DS?+(DS.e||0).toFixed(3):null,
   frustumM:o?+(o.right-o.left).toFixed(1):null, pxPerM:c?+c.s.toFixed(2):null, carPx:at,
   over:g.stunt?'':(g.stuntOver||{}).over||''}`

 // ONE FRAME BEFORE THE LIP, which is the only honest baseline: the same car, the same ground, the same
 // camera, with the shot not yet armed. Without it a picture of an open frame is just a picture of a
 // frame. Taken a few metres SHORT of the ramp rather than at the start line, because `go()` puts the
 // car at ground level and the start line can be under an overpass - the same trap look.mjs grew
 // `--layer top` for, and a baseline photograph of the underside of a bridge compares nothing.
 phase='waiting for the car to get near the ramp, for the baseline frame'
 {
  const near=await until(()=>b.probe(`const p=window.__dev.g.p
   return Math.hypot(p.x-(${ramp.x}),p.y-(${ramp.y}))<22&&!window.__dev.g.stunt`),
   {ms:60000,what:'the car reaching the run-up to the ramp'})
  if(!near.ok)console.error('note: '+near.explain()+' - the baseline frame is from further out')
  const f=await b.eval(readFrame)
  const file=await b.shot(name+'-pre')
  frames.push({...f,file})
  console.log('frame pre: '+JSON.stringify(f)+' -> '+file)
 }

 phase='waiting for the lip'
 const armed=await until(()=>b.probe(`${readFrame.replace('return {','return !!(window.__dev.g.stunt)&&{')}`),
  {ms:90000,what:'the stunt cinematic arming at the ramp'})
 if(!armed.ok)throw new Error(armed.explain()+' The car never armed a cinematic: it may not have '
  +'reached the lip, or it arrived too slowly. Try --speed higher or another --ramp.')

 // --land: PHOTOGRAPH THE LANDING, which the burst below cannot reach.
 //
 // A screenshot stalls requestAnimationFrame for a few hundred milliseconds, and city/main.js caps a
 // frame at 0.25 s - so every photographed frame spends a quarter of a second of the cinematic's own
 // 3.2 s wall-clock ceiling where a real frame spends a sixtieth. Photographing a whole flight
 // therefore ENDS IT ON THE CEILING, every time, and the closing frames then show the slow hand-back
 // that every ending other than a landing gets. That is a true picture of the wrong ending.
 //
 // So this path takes ONE frame of the open, then lets the flight run unphotographed - polling only,
 // which is an eval and does not stall the frame loop - and bursts the moment the wheels are down.
 if(arg('land')===true){
  phase='photographing the open, then waiting for the wheels'
  {const f=await b.eval(readFrame),file=await b.shot(name+'-air')
   frames.push({...f,file});console.log('frame air: '+JSON.stringify(f)+' -> '+file)}
  const down=await until(()=>b.probe('const g=window.__dev.g;return !g.stunt&&!!(g.stuntOver&&g.stuntOver.landed)'),
   {ms:60000,what:'the cinematic ending ON THE LANDING'})
  if(!down.ok)throw new Error(down.explain()+' The flight did not end on its landing - the ending it '
   +'got is in the frames above. A slower --speed makes a shorter jump, which lands inside the ceiling.')
  const air=frames[frames.length-1]
  for(let n=0;n<4;n++){
   const f=await b.eval(readFrame),file=await b.shot(name+'-land'+n)
   frames.push({...f,file});console.log('frame land'+n+': '+JSON.stringify(f)+' -> '+file)
   if(!n&&f.t-air.t>5)console.log('NOTE: the landing frames are '+(f.t-air.t).toFixed(1)+' s of game '
    +'time after the air frame, so they are a LATER jump off a LATER ramp - the one photographed in '
    +'the air did not end on its wheels. The close is real; the sequence is not one flight, and must '
    +'not be presented as one.')
   await sleep(40)
  }
 }else{
 phase='photographing the flight'
 // ...and it keeps going for three frames PAST the ending, because the close is half of the move: a
 // sequence that stops at the landing cannot show whether the shot shut or merely stopped being
 // photographed.
 let after=0
 for(let n=0;n<shots&&after<3;n++){
  const f=await b.eval(readFrame)
  const file=await b.shot(name+'-'+n)
  frames.push({...f,file})
  console.log('frame '+n+': '+JSON.stringify(f)+' -> '+file)
  if(!f.stunt)after++
  await sleep(120)
 }
 }
 await b.eval(`window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w',bubbles:true}));return 1`)
 const live=frames.filter(f=>f.stunt).length
 console.log('photographed '+frames.length+' frames, '+live+' of them with the cinematic live'
  +(live?'':' - NONE of them caught the shot, so these pictures show nothing about it'))
 for(const l of b.logs.slice(-5))console.log('page log: '+l)
 if(b.errors.length){
  for(const e of b.errors.slice(0,3))console.error('PAGE ERROR: '+e)
  throw new Error(b.errors.length+' error(s) on the page - pictures of a broken page are worse than none')
 }
}finally{
 await b.close()
 if(own)own.srv.close()                 // my own server, if I started one: never leave it listening
 clearTimeout(watchdog)
}
// A TOOL THAT HOLDS A SOCKET MUST EXIT ON PURPOSE (MACHINE.md): a run that has finished and not left
// looks exactly like a hung one, and five of them were found alive at once on 2026-12-25.
process.exit(0)
