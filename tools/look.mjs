#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one (it takes arguments and does work).
// LOOKING AT THE GAME WITHOUT A BROWSER WINDOW.
//
// Robert: "isnt there a way to do this headless and get screenshots to view their work?"
//
// There is, and this is it. The house rule is that nothing is done until you have LOOKED at it in
// the real game - numbers that agree can agree on the same mistake. But with a swarm of agents there
// are only so many browser windows to go round, and an agent that cannot look is an agent whose
// report I cannot trust. So: headless Chrome, driven over the DevTools protocol with no dependency
// at all (tools/cdp.mjs - node's own WebSocket, Chrome's own debugging port). Every agent can have
// one at the same time, and they cost nothing but a process.
//
// USE IT LIKE THIS:
//   node tools/look.mjs --name mytree --at 1140,1546 --clock noon --out-of-car
//   node tools/look.mjs --name night --clock night --view 4
//   node tools/look.mjs --name afterfix --js "__dev.g.p.hp=40" --wait 2
//
//   --name N       what to call the picture (tools/.out/N.png). Required.
//   --at X,Y       teleport there first (and stream the chunks round it, which go() does not)
//   --clock C      noon | night | golden - PINNED, which setting g.hour does not do
//   --view N       camera: 0 Chase, 1 Close, 2 Wide, 3 Overhead, 4 Behind, 5 Cockpit
//   --weather W    clear | rain | storm | fog
//   --out-of-car   get out and stand there, for anything you judge on foot
//   --js "expr"    run this in the page before the picture (window.__dev is there)
//   --wait S       seconds to settle after everything else (default 2.5)
//   --seed N       world seed (default 413 - PIN IT, or two shots are two different cities)
//   --url U        a different page entirely, e.g. the model catalogue
//   --ready "expr" how THAT page says it is ready (default: loaded, and its loading note gone).
//                  It waits for this and fails rather than photograph a half-built page.
//   --layer L      top (default) | ground. Where the point has a bridge, overpass, skyway or
//                  expressway deck over it, `top` stands the car ON it - `go()` alone leaves you
//                  underneath, and a photograph of the underside of a bridge looks like a
//                  photograph. It always prints which surface it chose.
//   --fps-samples N how many one-second frame counts to take (default 3). One is not a measurement:
//                  this tool has reported 40 and then 54 fps on the identical shot.
//   --port N       which server to drive (default 5502). ON A SHARED MACHINE, PASS THIS. Port 5502
//                  is whoever started first - it has been another agent's python3 -m http.server
//                  serving a different checkout, and the picture comes back green and is of their
//                  world. Serve your own worktree (node tools/serve.mjs 5841 &) and name its port.
//   --size WxH     default 1280x800
//
// It also counts REAL animation frames over a second and prints them with the rest. Headless, on a
// machine running a swarm, so it is indicative rather than a benchmark - but it is a measurement
// rather than a field that does not exist, which is what it printed before.
//
// It prints the path of the picture and anything the page logged or threw. A page error is a
// failure: it exits non-zero, because a screenshot of a broken page is worse than no screenshot.
import {open,sleep,until} from './cdp.mjs'

const A=process.argv.slice(2)
const arg=(k,d=null)=>{const i=A.indexOf('--'+k);return i<0?d:(A[i+1]&&!A[i+1].startsWith('--')?A[i+1]:true)}
const name=arg('name')
if(!name){console.error('node tools/look.mjs --name <what to call it> [--at X,Y] [--clock noon|night] '
 +'[--view 0-5] [--weather clear|rain|storm|fog] [--out-of-car] [--js "expr"] [--wait S] [--url U] [--port N]')
 process.exit(2)}
const seed=arg('seed','413')
const [W,H]=String(arg('size','1280x800')).split('x').map(Number)
// WHICH SERVER THIS LOOKS AT - AND TWO AGENTS FOUND THIS INDEPENDENTLY, ON THE SAME NIGHT.
//
// Several agents share this Mac and they shared port 5502, so the server answering there was
// whichever one got it first. Both times it was a `python3 -m http.server` rooted at a DIFFERENT
// CHECKOUT. The tool connected, the page loaded, the picture came back exit 0 at 60 fps - and it
// was a photograph of another agent's world: ten models not in the caller's worktree at all
// (waterLilies, cattails, duckweedMat, sluiceGate, willowStump) and none of the caller's own. One
// agent caught it only because it had dumped world.near() beside the shot. YOU CANNOT TELL FROM
// THE PICTURE. AGENTS.md already warned that a Python server serves a stale cached copy; this is
// that trap one step worse, because the copy is not even the same repository.
//
// Both fixes are kept, because they are the natural reach in different places: --port for a
// command you type, SC_SERVE for a script or a loop that sets it once. --port wins if both are
// given. Serve your own tree on a free port and name it:
//   node tools/serve.mjs 5841 &   node tools/look.mjs --name x --port 5841 --at ...
//   SC_SERVE=http://127.0.0.1:5533 node tools/look.mjs --name x --at ...
//
// --url could not be the answer: it deliberately does not click Play, teleport, set the clock or
// set the camera, which is the whole point of the refusal twenty lines below. So the ORIGIN is its
// own argument, and the tool drives the page exactly as it always does.
const base=(arg('port')?'http://127.0.0.1:'+arg('port'):(process.env.SC_SERVE||'http://127.0.0.1:5502')).replace(/\/+$/,'')
const url=arg('url')||(base+'/index.html?seed='+seed+'&dev=1&v='+Date.now())
// the cache-buster on the end is not decoration: this browser caches as hard as any other, and a
// screenshot of the version before your edit is the most convincing wrong answer there is.

// --url TAKES A DIFFERENT PATH, AND USED TO SWALLOW YOUR ARGUMENTS WHOLE.
//
// With --url this tool does not click Play, does not teleport, does not set the clock and does not
// set the camera - so --at, --clock and --view were SILENTLY IGNORED and you got a photograph of the
// garage. Several agents lost screenshots to that tonight on an update whose entire deliverable is
// visual, and one of them photographed Chrome's "this site can't be reached" page without noticing.
//
// The honest fix is not to quietly make --url do all of that (it exists precisely so a caller can
// drive the page itself through --js). It is to refuse the combination, loudly, naming the arguments
// that would have been thrown away. A tool that ignores what you asked for is worse than one that
// will not do it.
{
 const ignored=['at','clock','view','out-of-car','weather','layer'].filter(k=>arg(k)!=null)
 if(arg('url')&&ignored.length)throw new Error(
  '--url takes a different path through this tool: it does not click Play, teleport, set the clock '
  +'or set the camera, so '+ignored.map(k=>'--'+k).join(', ')+' would be ignored and you would get a '
  +'picture of the garage. Either drop --url and let the tool drive the page (the usual case), or '
  +'keep --url and do the teleport, clock and camera yourself inside --js. This used to fail silently.')
}

const b=await open(url,{w:W,h:H})
try{
 if(!arg('url')){
  // start the game the way a player does - the Play button in the garage, by its real id.
  //
  // WAIT FOR window.SC FIRST. The button is in the DOM before the page has finished building the
  // garage, and main.js assigns window.SC at the very END of its setup - so clicking the moment the
  // button exists is clicking too early, and under load this tool reported "the game never started",
  // which is a true statement about a false cause. Several agents lost hours to it. Poll for SC.
  // BOUNDED BY THE CLOCK, not by a count of tries (MACHINE.md), and each probe on cdp.mjs's short
  // budget. The count version was not a 30-second poll at all: b.eval could wait for ever, so a
  // wedged renderer left this loop asleep on ITERATION ONE and the tool reported "never started",
  // which is a true statement about a false cause - the very thing the comment above warns of.
  // until() also tells "the page said no" apart from "chrome never answered", which must never wear
  // the same sentence.
  const ready=await until(()=>b.probe('!!window.SC'),{ms:30000,what:'window.SC'})
  if(!ready.ok)throw new Error(ready.explain()+(ready.why==='said no'
   ? ' There was nothing to start. On a busy machine give it longer, or serve the page from a '
     +'quieter moment - but do not read this as the game refusing to run.':''))
  const started=await b.eval(`
   if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
   const el=document.getElementById('crewGo')||[...document.querySelectorAll('button')]
     .find(x=>x.textContent.trim().toLowerCase()==='play')
   if(el)el.click()
   return !!el`)
  if(!started)console.error('note: no Play button found - the page may already be running')
  // wait for the clock to actually move. A game that is paused photographs perfectly and tells you
  // nothing, and this is the failure that looks most like success.
  const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
   {ms:10000,what:'the game clock (__dev.g.t)'})
  if(!ran.ok)throw new Error(ran.explain()+(ran.why==='said no'
   ? ' A paused game photographs perfectly and tells you nothing.':''))

  const at=arg('at'),clock=arg('clock'),view=arg('view'),weather=arg('weather')
  if(clock)await b.eval(`window.__dev.clock(${JSON.stringify(clock)})`)
  if(weather)await b.eval(`window.__dev.prefs.weather=${JSON.stringify(weather)}`)
  if(view!=null&&view!==true)await b.eval(`window.__dev.prefs.view=${Number(view)}`)
  if(at){
   const [x,y]=String(at).split(',').map(Number)
   // go() streams at radius 0, so the world round you is NOT there until you stream it yourself -
   // this has caught several people, and the symptom is a photograph of empty ground.
   //
   // AND THE TELEPORT DOES NOT ALWAYS TAKE. Under load two agents got a picture that exited 0, wrote
   // a file, and reported zone "Downtown" - a photograph of THE WRONG PLACE, which is the same trap
   // as a paused game and a loading page: it photographs perfectly and tells you nothing. A chase or
   // an arrest cutscene has hold of the car and moves it straight back. So: clear the heat first,
   // then go, then READ BACK where the car actually ended up and say so if it is not there.
   for(let tryN=1;;tryN++){
    await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;`
     +`if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
    await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
    await sleep(1200)
    const p=await b.eval(`const b=window.__dev.g.p;return [b.x,b.y]`)
    const off=Math.hypot(p[0]-x,p[1]-y)
    if(off<=12)break
    if(tryN>=3)throw new Error(`the teleport to ${x},${y} did not take - the car is `
     +`${off.toFixed(0)} m away, at ${p.map(Math.round)}. A picture from here would be of somewhere `
     +`else entirely, so none was taken.`)
    await sleep(900)
   }
   // ---- AND NOW: WHICH SURFACE? ------------------------------------------------------------
   // `go()` sets x and y and nothing else, so the car lands at GROUND level. Where the point you
   // asked for has a bridge, an overpass, a skyway or an expressway deck over it, ground level is
   // UNDERNEATH the thing you came to look at - and the picture comes back of the underside of a
   // bridge, or of nothing at all, with no hint that anything went wrong. That is the same family
   // of failure as the silent teleport and the paused game: it photographs perfectly.
   //
   // The game's own rule (roads.js deckFloor) only finds a deck within three metres of where the
   // car already is, because it is answering "what am I standing on" for a car that drove there up a
   // ramp. Teleporting has no ramp, so the deck is never found. This asks the other question - what
   // is the HIGHEST drivable surface over this point - and stands the car on it, the way arriving by
   // ramp would have.
   //
   // It always says which surface it chose, so a picture is never silently of the wrong layer.
   // `--layer ground` forces the old behaviour, for anyone who came to look at what is UNDER a deck.
   const layer=arg('layer','top')
   const surface=await b.eval(`
    const d=window.__dev,g=d.g,w=g.world,p=g.p
    const RD=await import('/city/roads.js')
    const G=d.third&&d.third.gnd?d.third.gnd(p.x,p.y):0
    let best=null,bz=-Infinity
    for(const o of w.near(p.x,p.y,1)){
     if(o.type!=='span'||o.gone)continue
     if(Math.abs(p.x-o.x-(o.shear||0)*(p.y-o.y)/o.l)>o.w/2)continue
     if(Math.abs(p.y-o.y-(o.shiftY||0)*(p.x-o.x)/o.w)>o.l/2)continue
     const s=RD.deckAt(o,p.x,p.y)-G
     if(s>bz){bz=s;best=o}
    }
    const found=best&&bz>.6?{z:Math.round(bz*100)/100,kind:best.sky?'skyway':best.sound?'sea bridge'
      :best.hill?'expressway deck':best.floor?'structure floor':'span',ground:Math.round(G*100)/100}:null
    if(found&&${JSON.stringify(layer)}!=='ground'){
     p.z=bz;p.floor=bz;p.deck=best;p.vz=0
     // the avatar too, or getting out drops you off the side of the bridge you were just on
     if(g.foot&&g.foot[0]){g.foot[0].z=bz;g.foot[0].floor=bz;g.foot[0].deck=best}
     found.placedOn=true
    }
    return {found,ground:Math.round(G*100)/100,z:Math.round((p.z||0)*100)/100,
     onDeck:!!p.deck,layer:${JSON.stringify(layer)}}`)
   if(surface.found&&surface.found.placedOn)
    console.log('surface: stood the car on the '+surface.found.kind+', '+surface.found.z
     +' m above the ground here (ground '+surface.found.ground+' m). `go()` alone would have left it '
     +'UNDERNEATH. Pass --layer ground to photograph what is under the deck instead.')
   else if(surface.found)
    console.log('surface: there is a '+surface.found.kind+' '+surface.found.z+' m overhead and '
     +'--layer ground was asked for, so the car is on the ground UNDER it.')
   else
    console.log('surface: ground, '+surface.ground+' m. Nothing drivable overhead.')
  }
  if(arg('out-of-car')===true){
   await b.eval(`for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true}));return 1`)
   await sleep(1600)
  }
 }
 // A PAGE THAT IS STILL LOADING PHOTOGRAPHS PERFECTLY, which is the same trap as a paused game and
 // this tool already refuses that one. Given --url it used to sleep a fixed number of seconds and
 // shoot whatever was there: on a loaded machine the model catalogue was caught mid-build and the
 // picture was the words "Streaming the world and building one of every model...". So wait for the
 // page to say it is ready, and FAIL rather than hand back a photograph of a loading screen.
 if(arg('url')){
  const ready=arg('ready')
  const test=ready&&ready!==true?String(ready)
   :"document.readyState==='complete'&&!document.getElementById('load')&&document.body.innerText.length>40"
  // clock-bounded, each probe on cdp.mjs's short budget. 80 tries of a call that could wait for ever
  // was not a 40-second wait, and the whole point of this block is to refuse to photograph a page
  // that is not ready - a wedge here handed back the loading screen it exists to prevent.
  const ok=await until(()=>b.probe('return !!('+test+')'),{ms:40000,what:'the page saying it is ready'})
  if(!ok.ok)throw new Error(ok.explain()+(ok.why==='said no'
   ? ' A photograph of a loading screen is worse than no photograph. Pass --ready "<expression>" if '
     +'this page says it is ready some other way.':''))
  await sleep(600)                      // one settle, so the last frame has drawn
 }
 const js=arg('js')
 if(js&&js!==true){const r=await b.eval(String(js));if(r!==undefined)console.log('js ->',JSON.stringify(r))}
 await sleep(Number(arg('wait',2.5))*1000)
 const file=await b.shot(name)
 console.log('picture: '+file)
 if(!arg('url')){
  // FRAMES, COUNTED. The first version of this read `g.fps`, which does not exist, so it reported 0
  // every time - a number that looks like a measurement and is not one. Several agents are being
  // asked what their models cost in frames, so this counts real animation frames over a real second.
  // It is a headless browser on a machine running a swarm, so treat it as indicative and say so.
  // ONE NUMBER WAS THE PROBLEM, NOT THE COUNTING. This counted real animation frames over one real
  // second and printed the answer, and on this machine it reported 40 fps and then 54 fps ON THE
  // IDENTICAL SHOT OF THE IDENTICAL BUILD - a 35% swing with nothing changed but which other agents
  // happened to be rendering at the time. Printed as a single figure, that is a measurement-shaped
  // object that is not a measurement, and several reports have quoted it as though it were.
  //
  // So it takes THREE one-second samples and prints all of them with the spread between them. When
  // the spread is wide the line says so in words, because the next agent reading this output is
  // about to write a number into a report. tools/perf.mjs is the instrument for an actual
  // before/after; this is here so nobody mistakes a screenshot's footnote for one.
  const fpsRuns=[]
  for(let k=0;k<Number(arg('fps-samples',3));k++){
   fpsRuns.push(await b.eval(`return await new Promise(res=>{let n=0;const t0=performance.now()
    const tick=()=>{n++;performance.now()-t0<1000?requestAnimationFrame(tick):res(Math.round(n*1000/(performance.now()-t0)))}
    requestAnimationFrame(tick)})`))
  }
  const fps=fpsRuns.slice().sort((a,b2)=>a-b2)[Math.floor(fpsRuns.length/2)]
  const fpsLo=Math.min(...fpsRuns),fpsHi=Math.max(...fpsRuns)
  const fpsSpread=fps?Math.round((fpsHi-fpsLo)/fps*100):0
  // the frame-rate governor in main.js drops the resolution when frames run long, so a frame rate
  // quoted without the quality it was drawn at is two different pictures wearing one number.
  const quality=await b.eval(`return window.__dev.city.quality==null?1:window.__dev.city.quality`)
  // THE GROUND, AND HOW STEEP IT IS. Fifteen agents are working on elevation at once and every one
  // of them is about to ask a screenshot "is this bit flat?". A picture answers that badly - a gentle
  // 2% grade and dead level look identical in a still - so the numbers go in the caption: the ground
  // height here, and the gradient over 24 m in each direction, as a percentage. GEOGRAPHY.md's
  // gradient budget is in the same units, so these can be read straight against it.
  const where=await b.eval(`const d=window.__dev,p=d.g.p||d.g.players[0].walker
   const G=d.third&&d.third.gnd?(x,y)=>d.third.gnd(x,y):()=>0
   const h=G(p.x,p.y),R=24
   const gx=(G(p.x+R,p.y)-G(p.x-R,p.y))/(2*R),gy=(G(p.x,p.y+R)-G(p.x,p.y-R))/(2*R)
   return {at:[Math.round(p.x),Math.round(p.y)],zone:(d.g.world.at(p.x,p.y)||{}).zone,
    onFoot:!!d.g.players[0].walker,hour:Math.round(d.g.hour),cars:d.g.cars.length,
    groundM:Math.round(h*100)/100, z:Math.round((p.z||0)*100)/100,
    gradePct:Math.round(Math.hypot(gx,gy)*1000)/10,
    gradeEastPct:Math.round(gx*1000)/10, gradeNorthPct:Math.round(gy*1000)/10}`)
  console.log('where: '+JSON.stringify({...where,fps,fpsRuns,quality}))
  if(fpsRuns.length>1)console.log('frames: median '+fps+' fps of '+JSON.stringify(fpsRuns)
   +' - spread '+fpsSpread+'%'+(fpsSpread>=12
    ? '. THAT IS TOO WIDE TO QUOTE. On this machine the frame rate moves by this much with nothing '
     +'changed, so do not report it as the cost of anything; use tools/perf.mjs, which repeats and '
     +'states a confidence.'
    : ', which is as steady as this machine gets. Still indicative: a headless browser sharing a '
     +'Mac with a swarm is not a benchmark.')
   +(quality<1?' Quality is '+quality+', so the governor is already drawing a SMALLER PICTURE to '
    +'hold that rate - the frame rate is not the cost here, the resolution is.':''))
 }
 for(const l of b.logs.slice(-5))console.log('page log: '+l)
 if(b.errors.length){
  for(const e of b.errors.slice(0,3))console.error('PAGE ERROR: '+e)
  throw new Error(b.errors.length+' error(s) on the page - a screenshot of a broken page is worse '
   +'than no screenshot')
 }
}finally{await b.close()}
