#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one (it takes arguments and does work).
// LOOKING AT THE GAME AS A PHONE, IN EITHER ORIENTATION.
//
// tools/look.mjs photographs the game, but it photographs it as a DESKTOP: cdp.mjs opens Chrome with
// no device metrics and no touch emulation, so `isTouch` in city/main.js
// (`matchMedia('(pointer:coarse) and (hover:none)').matches && navigator.maxTouchPoints>0`) comes out
// FALSE, the game never adds `body.touch`, and the twin-stick pads and the phone HUD do not exist in
// the picture at all. A desktop browser squeezed to 844x390 is NOT a landscape phone, and a
// photograph of one proves nothing about one. That is the whole reason this file exists.
//
// So: open about:blank, become a phone (device metrics with mobile:true + touch emulation), and only
// THEN navigate - `isTouch` is computed once as the module loads, so emulation applied afterwards is
// emulation applied too late. It then READS body.className BACK OUT and refuses to photograph
// anything if the page did not decide for itself that it is a phone.
//
//   node tools/phonelook.mjs --name land844 --size 844x390 --at 1140,1546
//   node tools/phonelook.mjs --name port390 --size 390x844 --on-foot
//
//   --name N       what to call the picture (tools/.out/N.png). Required.
//   --size WxH     viewport (default 390x844). Landscape is just a wide one: 844x390.
//   --at X,Y       teleport there first, and stream the chunks round it
//   --clock C      noon | night | golden
//   --on-foot      press E and stand there
//   --stay         do NOT click Play - photograph the garage / crew screen as it opens
//   --rotate       load at --size, then TURN THE PHONE (swap width and height) before the picture.
//                  A page laid out in landscape from the first frame is not the same page as one
//                  that was laid out in portrait and then rotated: anything measured once at load -
//                  placeMap(), the canvas, a cached width - only goes wrong the second way.
//   --js "expr"    run this in the page before the picture
//   --wait S       seconds to settle (default 2.5)
//   --seed N       world seed (default 413)
//   --dump "expr"  evaluate and print as JSON after the picture, for geometry beside the shot
//   --dump-file F  the same, but the expression is read from a file (a long one is unreadable on a
//                  command line, and a quote lost in a shell is a measurement of the wrong thing)
import fs from 'node:fs'
import {open,serve,sleep,until} from './cdp.mjs'

const A=process.argv.slice(2)
const arg=(k,d=null)=>{const i=A.indexOf('--'+k);return i<0?d:(A[i+1]&&!A[i+1].startsWith('--')?A[i+1]:true)}
const name=arg('name')
if(!name){console.error('node tools/phonelook.mjs --name <what to call it> [--size WxH] [--at X,Y] '
 +'[--clock noon|night] [--on-foot] [--js "expr"] [--dump "expr"] [--wait S] [--seed N]');process.exit(2)}
const [W,H]=String(arg('size','390x844')).split('x').map(Number)
const seed=arg('seed','413')

// ITS OWN SERVER, ON ITS OWN EPHEMERAL PORT, ROOTED AT THIS WORKTREE. Port 5502 is whoever started
// first and has twice been another agent's checkout (AGENTS.md); an in-process server on port 0
// cannot be anybody else's, and cdp.mjs's serve() sends no-store so no module is ever the stale copy.
const s=await serve()
const b=await open('about:blank',{w:W,h:H})
try{
 const metrics=(w,h)=>b.send('Emulation.setDeviceMetricsOverride',
  {width:w,height:h,deviceScaleFactor:2,mobile:true})
 await metrics(W,H)
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 // A phone's user agent as well, because a page may branch on it and because a report that says "the
 // page believed it was a phone" should be true of everything the page can ask.
 await b.send('Emulation.setUserAgentOverride',{userAgent:
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
  +'Version/17.5 Mobile/15E148 Safari/604.1',platform:'iPhone'})
 if(!await b.eval(`return matchMedia('(pointer:coarse) and (hover:none)').matches`))
  throw new Error('headless Chrome did not take the phone emulation, so this would be a photograph of '
   +'a desktop layout at phone dimensions - which is not the same picture and proves nothing.')
 await b.send('Page.navigate',{url:s.url+'/index.html?seed='+seed+'&dev=1&v='+Date.now()})
 const up=await until(()=>b.probe('!!window.SC'),{ms:120000,what:'window.SC'})
 if(!up.ok)throw new Error(up.explain())
 const stay=arg('stay')===true
 if(!stay){
  await b.eval(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
   const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
   if(e)e.click();return !!e`)
  const ran=await until(()=>b.probe('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)'),
   {ms:60000,what:'the game clock (__dev.g.t)'})
  if(!ran.ok)throw new Error(ran.explain()+' A paused game photographs perfectly and tells you nothing.')
 }
 // THE PAGE MUST HAVE DECIDED FOR ITSELF. If the check has to force body.touch on, the picture is of
 // a layout no phone ever gets, and that is the failure this whole file exists to make impossible.
 const cls=await b.eval('return document.body.className')
 if(!/\btouch\b/.test(cls))throw new Error('the page did not set body.touch itself (className "'+cls
  +'"), so `isTouch` in city/main.js came out false and this would be a desktop layout. No picture taken.')
 console.log('touch mode: body.className = "'+cls+'" · maxTouchPoints '
  +await b.eval('return navigator.maxTouchPoints')+' · (pointer:coarse) and (hover:none) matches')

 const clock=arg('clock')
 if(clock&&clock!==true&&!stay)await b.eval(`window.__dev.clock(${JSON.stringify(clock)})`)
 const at=arg('at')
 if(at&&at!==true&&!stay){
  const [x,y]=String(at).split(',').map(Number)
  for(let t=1;;t++){
   await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;`
    +`if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
   await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
   await sleep(1200)
   const p=await b.eval(`const c=window.__dev.g.p;return [c.x,c.y]`)
   if(Math.hypot(p[0]-x,p[1]-y)<=12)break
   if(t>=3)throw new Error('the teleport to '+x+','+y+' did not take - the car is at '+p.map(Math.round))
   await sleep(900)
  }
 }
 if(arg('on-foot')===true&&!stay){
  await b.eval(`for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true}));return 1`)
  const walking=await until(()=>b.probe('return !!(__dev.g.players[0]&&__dev.g.players[0].walker)'),
   {ms:8000,what:'the player on foot after pressing E'})
  if(!walking.ok)throw new Error(walking.explain())
  await sleep(900)
 }
 const js=arg('js')
 if(js&&js!==true){const r=await b.eval(String(js));if(r!==undefined)console.log('js ->',JSON.stringify(r))}
 if(arg('rotate')===true){
  await metrics(H,W)
  await b.eval(`window.dispatchEvent(new Event('resize'));return 1`)
  await sleep(1400)
  console.log('rotated: '+W+'x'+H+' -> '+H+'x'+W)
 }
 await sleep(Number(arg('wait',2.5))*1000)
 // the viewport the page actually reports, printed beside the picture: a shot labelled 844x390 that
 // the page thinks is 390 wide is the same lie as a desktop photographed at phone size.
 const vp=await b.eval('return [innerWidth,innerHeight]')
 console.log('picture: '+await b.shot(name)+'  ('+vp[0]+'x'+vp[1]+' as the page sees it)')
 const df=arg('dump-file')
 const dump=df&&df!==true?fs.readFileSync(String(df),'utf8'):arg('dump')
 if(dump&&dump!==true){
  const r=await b.eval(String(dump))
  console.log('dump ->\n'+(typeof r==='string'?r:JSON.stringify(r,null,1)))
 }
 if(b.errors.length)console.error('PAGE ERRORS: '+b.errors.join(' | '))
}finally{await b.close();s.srv.close()}
