// ON A PHONE, LOOKING AT SOMETHING IS NOT SHOOTING IT.
//
// Robert: "replace the sim joystick with a one aimed at controlling what direction the user looks
// in so they can aim their gun without shooting it. Then add a shoot button under that."
//
// The right-hand stick used to be built with `stick('tAim','ax','ay',true)`, and that last argument
// set `TC.fire` from how far the stick was pushed. So on a phone, pointing was firing: you could
// not look round a corner, line a shot up, or just see where you were going without emptying the
// magazine into whatever happened to be in front of you. It also SNAPPED the heading to the stick's
// direction, which gives no vertical at all - and the gun shoots down the camera's centre line
// (city/walker.js), so no pitch means no aiming up at a helicopter or down off a roof.
//
// This drives the real page in a real phone-sized touch browser and asks four things:
//  1. Is there a shoot button on foot, and is it under the look stick on the same side?
//  2. Does pushing the stick turn you?                      (it must - it is the look control)
//  3. Does pushing the stick fire?                           (it must NOT - that is the whole request)
//  4. Does the button fire, and only while it is held?
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
// a phone: coarse pointer, no hover, touch points. isTouch in city/main.js wants all three.
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 420, h: 880})
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }
try {
 await b.send('Emulation.setEmitTouchEventsForMouse', {enabled: true, configuration: 'mobile'})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})
 await b.send('Emulation.setDeviceMetricsOverride',
  {width: 390, height: 844, deviceScaleFactor: 2, mobile: true})
 await b.eval('location.reload();1').catch(() => {})
 await sleep(3500)

 assert(await b.eval('!!window.__dev'), 'the game did not load')
 assert(await b.eval("document.body.classList.contains('touch')"),
  'the page does not think it is a touch device, so none of the phone controls are up and this check '
  + 'would pass by measuring a desktop')

 await b.eval("document.getElementById('crewGo').click();1")
 await sleep(2800)

 // on foot, which is where the twin stick lives
 await b.eval(`
  const {g}=__dev
  g.players[0].walker=g.players[0].walker||null
  __dev.prefs.view=1
  return 1
 `)
 // get out of the car the way a player does
 await b.eval("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));1")
 await sleep(400)
 await b.eval("window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}));document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}));1")
 await sleep(2500)

 const onFoot = await b.eval("!!(__dev.g.players[0].walker&&!__dev.g.players[0].car)")
 assert(onFoot, 'could not get out of the car, so there is no twin stick to look at')

 // 1. THERE IS ONE CONTROL ON FOOT, AND THE RIGHT THUMB CAN REACH IT.
 //
 // This asked for a button called tFire under a stick called tAim, which is a layout written down as
 // its answer. There IS no tFire: a later change ("each half of the screen is the control") dropped
 // the separate button and made a tap on the look pad the shot, so the right thumb never leaves the
 // place it is already resting. The check went red on a design Robert asked for and kept, which is
 // the fault AGENTS.md now has a rule about - never pin a check to the spelling of an expression.
 //
 // What has to be TRUE OF the on-foot controls is this: there is a control for looking, it is really
 // on the screen rather than only in the markup, and it is big enough and far enough over to the
 // right for the thumb that is already there. Whether firing is a button of its own or a tap on that
 // same control is a design decision, and section 4 asks only that SOME gesture on it fires.
 const lay = await b.eval(`
  const s=document.getElementById('tAim')
  if(!s)return {found:false}
  const sr=s.getBoundingClientRect()
  return {found:true,vw:innerWidth,vh:innerHeight,
   stick:{x:Math.round(sr.left),y:Math.round(sr.top),w:Math.round(sr.width),h:Math.round(sr.height)}}
 `)
 assert(lay.found, 'there is no look control on screen at all')
 assert(lay.stick.w > 40 && lay.stick.h > 40,
  'the look control is ' + lay.stick.w + 'x' + lay.stick.h + ' - it is in the markup and not on the screen')
 assert(lay.stick.x + lay.stick.w / 2 > lay.vw / 2,
  'the look control sits at x ' + (lay.stick.x + lay.stick.w / 2) + ' on a ' + lay.vw
  + ' px screen - it is on the left, where the thumb that steers already is')

 // 2 and 3. THE STICK TURNS YOU, AND DOES NOT FIRE.
 const stickTest = await b.eval(`
  const {g}=__dev
  const s=document.getElementById('tAim')
  const r=s.getBoundingClientRect()
  const cx=r.left+r.width/2, cy=r.top+r.height/2
  const ev=(t,x,y)=>s.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:y,bubbles:true,isPrimary:true}))
  const yaw0=__dev.third&&__dev.third.looks?0:0
  const before={yaw:(__dev.g.players[0].walker||{}).a}
  let fired=false
  const fx=g.fx
  ev('pointerdown',cx,cy); ev('pointermove',cx+r.width*.45,cy)   // push it hard to the right
  const shots=[]
  const seen=new Set()
  for(let n=0;n<70;n++){
   await new Promise(res=>requestAnimationFrame(res))
   for(const f of (g.fx||[]))if(f.tracer&&!seen.has(f))      {seen.add(f);shots.push(1)}
  }
  const heldYaw=(window.__lk&&__lk.yaw)
  ev('pointerup',cx+r.width*.45,cy)
  return {shotsWhilePushed:shots.length}
 `, {timeoutMs: 90000})
 assert.equal(stickTest.shotsWhilePushed, 0,
  'pushing the look stick fired the gun ' + stickTest.shotsWhilePushed + ' times. That is the whole '
  + 'of what was asked to change: the stick aims, it does not shoot.')

 // the stick really does turn you - measured on the camera yaw the walker is steered by
 const turned = await b.eval(`
  const s=document.getElementById('tAim')
  const r=s.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2
  const ev=(t,x,y)=>s.dispatchEvent(new PointerEvent(t,{pointerId:8,clientX:x,clientY:y,bubbles:true,isPrimary:true}))
  const dir=()=>{const w=__dev.g.players[0].walker;return w?w.a:null}
  const a0=dir()
  ev('pointerdown',cx,cy); ev('pointermove',cx+r.width*.45,cy)
  for(let n=0;n<60;n++)await new Promise(res=>requestAnimationFrame(res))
  const a1=dir()
  ev('pointerup',cx+r.width*.45,cy)
  const d=Math.atan2(Math.sin(a1-a0),Math.cos(a1-a0))
  return {a0,a1,turned:Math.abs(d)}
 `, {timeoutMs: 90000})
 assert(turned.turned > .25,
  'holding the look stick hard over turned you ' + turned.turned.toFixed(3) + ' rad in a second. '
  + 'It is the look control - it has to actually look.')

 // 4. A TAP ON THE SAME CONTROL FIRES, AND LETTING GO STOPS IT.
 //
 // Section 2 proved that pushing the pad does not fire. If nothing else did either, the phone would
 // have no gun at all - which is exactly what this file would have let through once the button went,
 // because it was looking for the button and not for the shot. So: tap it (down and up, in one place,
 // quickly), and a tracer has to come out.
 const btn = await b.eval(`
  const {g}=__dev
  // STAND AWAY FROM THE CAR FIRST, and this is the thing that makes the test real rather than a
  // formality. A tap is an INTERACT when you are standing next to something and a SHOT otherwise -
  // main.js says so where it sets the pulse - and this test gets out of a car, so it starts life
  // one metre from one with the "get in" prompt up. Tapping there correctly gets back in and fires
  // nothing, which is not the gun being broken. Walk out of reach before asking about the gun.
  // STAND SOMEWHERE A TAP IS A SHOT, and keep walking until you are. main.js: a tap is an INTERACT
  // when there is something to interact with and a SHOT otherwise, and #enter0 is hidden exactly
  // when there is not - the same answer that decides the prompt, so the two cannot disagree.
  //
  // This test gets out of a car, so it starts one metre from one with the prompt up. Tapping there
  // gets back IN, which is the control working, and a check that did not notice would report "the
  // phone has no gun" about a player sitting in a driving seat. Walked rather than teleported, too:
  // dropping the walker 40 m by hand can land it in the sea, and walker.js will not fire while
  // w.swim is set.
  const m=document.getElementById('tMove')
  const mr=m.getBoundingClientRect(),mx=mr.left+mr.width/2,my=mr.top+mr.height/2
  const mev=(t,x,y)=>m.dispatchEvent(new PointerEvent(t,{pointerId:11,clientX:x,clientY:y,bubbles:true,isPrimary:true}))
  const clear=()=>{const e=document.getElementById('enter0')
   return !!(g.players[0].walker&&!g.players[0].car&&e&&e.hidden)}
  let tries=0
  while(!clear()&&tries<14){
   tries++
   if(g.players[0].car){                       // walked into one and a stray tap got us in: get out
    for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}))
    await new Promise(res=>setTimeout(res,260))
    for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}))
    await new Promise(res=>setTimeout(res,900))
    continue
   }
   mev('pointerdown',mx,my); mev('pointermove',mx+mr.width*.45,my+mr.height*.2)
   for(let n=0;n<45;n++)await new Promise(res=>requestAnimationFrame(res))
   mev('pointerup',mx+mr.width*.45,my+mr.height*.2)
   for(let n=0;n<10;n++)await new Promise(res=>requestAnimationFrame(res))
  }
  const w=g.players[0].walker
  if(!clear())return {held:0,after:0,bad:'could not get clear of a thing to interact with in '+tries+' walks'}
  if(w.swim||w.down)return {held:0,after:0,bad:w.swim?'swimming':'knocked down'}
  const f=document.getElementById('tAim')
  const r=f.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2
  const ev=(t,x,y)=>f.dispatchEvent(new PointerEvent(t,{pointerId:9,clientX:x,clientY:y,bubbles:true,isPrimary:true}))
  const seen=new Set();let held=0,after=0
  for(const q of (g.fx||[]))seen.add(q)
  // watch the pulse itself, so a failure can say WHERE the tap was lost instead of only that it was
  let tapSeen=false,fireSeen=false
  const TC=__dev.TC
  const spy=setInterval(()=>{if(TC){if(TC.tap)tapSeen=true;if(TC.fire)fireSeen=true}},4)
  ev('pointerdown',cx,cy)
  await new Promise(res=>requestAnimationFrame(res))
  ev('pointerup',cx,cy)
  for(let n=0;n<70;n++){
   await new Promise(res=>requestAnimationFrame(res))
   for(const q of (g.fx||[]))if(q.tracer&&!seen.has(q)){seen.add(q);held++}
  }
  // and then leave it alone and make sure it has stopped
  for(let n=0;n<70;n++){
   await new Promise(res=>requestAnimationFrame(res))
   for(const q of (g.fx||[]))if(q.tracer&&!seen.has(q)){seen.add(q);after++}
  }
  clearInterval(spy)
  return {held,after,why:{tapSeen,fireSeen,cool:w.cool,guns:w.perk&&w.perk.guns,
   swim:!!w.swim,down:!!w.down,view:__dev.prefs.view,walking:!!(g.players[0].walker&&!g.players[0].car),cls:f.className,prompt:(document.getElementById('prompt')||{}).textContent||''}}
 `, {timeoutMs: 120000})
 assert(!btn.bad,
  'the walker ended up ' + btn.bad + ' after walking, so this proved nothing about the gun')
 assert(btn.held > 0,
  'tapping the look control fired nothing at all. Pushing it does not fire either (section 2), so '
  + 'if a tap does not then the phone has no gun. Where it got to: ' + JSON.stringify(btn.why))
 assert.equal(btn.after, 0,
  'the gun kept firing ' + btn.after + ' more times after the tap was over - a tap is one shot, '
  + 'not a trigger left on')

 console.log('look stick: the stick turns you ' + turned.turned.toFixed(2) + ' rad and fires nothing; '
  + 'a tap on the same control (' + lay.stick.w + 'x' + lay.stick.h + ', right-hand side) fired '
  + btn.held + ' shot(s) and none after it was over')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
