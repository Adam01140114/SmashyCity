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
//   --size WxH     default 1280x800
//
// It also counts REAL animation frames over a second and prints them with the rest. Headless, on a
// machine running a swarm, so it is indicative rather than a benchmark - but it is a measurement
// rather than a field that does not exist, which is what it printed before.
//
// It prints the path of the picture and anything the page logged or threw. A page error is a
// failure: it exits non-zero, because a screenshot of a broken page is worse than no screenshot.
import {open,sleep} from './cdp.mjs'

const A=process.argv.slice(2)
const arg=(k,d=null)=>{const i=A.indexOf('--'+k);return i<0?d:(A[i+1]&&!A[i+1].startsWith('--')?A[i+1]:true)}
const name=arg('name')
if(!name){console.error('node tools/look.mjs --name <what to call it> [--at X,Y] [--clock noon|night] '
 +'[--view 0-5] [--weather clear|rain|storm|fog] [--out-of-car] [--js "expr"] [--wait S] [--url U]')
 process.exit(2)}
const seed=arg('seed','413')
const [W,H]=String(arg('size','1280x800')).split('x').map(Number)
const url=arg('url')||('http://127.0.0.1:5502/index.html?seed='+seed+'&dev=1&v='+Date.now())
// the cache-buster on the end is not decoration: this browser caches as hard as any other, and a
// screenshot of the version before your edit is the most convincing wrong answer there is.

const b=await open(url,{w:W,h:H})
try{
 if(!arg('url')){
  // start the game the way a player does - the Play button in the garage, by its real id.
  //
  // WAIT FOR window.SC FIRST. The button is in the DOM before the page has finished building the
  // garage, and main.js assigns window.SC at the very END of its setup - so clicking the moment the
  // button exists is clicking too early, and under load this tool reported "the game never started",
  // which is a true statement about a false cause. Several agents lost hours to it. Poll for SC.
  let ready=false
  for(let i=0;i<120;i++){
   if(await b.eval('!!window.SC').catch(()=>false)){ready=true;break}
   await sleep(250)
  }
  if(!ready)throw new Error('window.SC never appeared after 30 s, so the page had not finished '
   +'loading and there was nothing to start. On a busy machine give it longer, or serve the page '
   +'from a quieter moment - but do not read this as the game refusing to run.')
  const started=await b.eval(`
   if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
   const el=document.getElementById('crewGo')||[...document.querySelectorAll('button')]
     .find(x=>x.textContent.trim().toLowerCase()==='play')
   if(el)el.click()
   return !!el`)
  if(!started)console.error('note: no Play button found - the page may already be running')
  // wait for the clock to actually move. A game that is paused photographs perfectly and tells you
  // nothing, and this is the failure that looks most like success.
  let ran=false
  for(let i=0;i<40;i++){
   await sleep(250)
   if(await b.eval('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)').catch(()=>false)){ran=true;break}
  }
  if(!ran)throw new Error('the game never started: __dev.g.t stayed at 0 after 10 s. A paused game '
   +'photographs perfectly and tells you nothing')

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
  let ok=false
  for(let i=0;i<80;i++){
   if(await b.eval('return !!('+test+')').catch(()=>false)){ok=true;break}
   await sleep(500)
  }
  if(!ok)throw new Error('the page never became ready in 40 s. It is still loading, and a photograph '
   +'of a loading screen is worse than no photograph. Pass --ready "<expression>" if this page says '
   +'it is ready some other way')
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
  const fps=await b.eval(`return await new Promise(res=>{let n=0;const t0=performance.now()
   const tick=()=>{n++;performance.now()-t0<1000?requestAnimationFrame(tick):res(Math.round(n*1000/(performance.now()-t0)))}
   requestAnimationFrame(tick)})`)
  const where=await b.eval(`const d=window.__dev,p=d.g.p||d.g.players[0].walker
   return {at:[Math.round(p.x),Math.round(p.y)],zone:(d.g.world.at(p.x,p.y)||{}).zone,
    onFoot:!!d.g.players[0].walker,hour:Math.round(d.g.hour),cars:d.g.cars.length}`)
  console.log('where: '+JSON.stringify({...where,fps}))
 }
 for(const l of b.logs.slice(-5))console.log('page log: '+l)
 if(b.errors.length){
  for(const e of b.errors.slice(0,3))console.error('PAGE ERROR: '+e)
  throw new Error(b.errors.length+' error(s) on the page - a screenshot of a broken page is worse '
   +'than no screenshot')
 }
}finally{await b.close()}
