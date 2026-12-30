// A COCKPIT IN THE AIR, AND A SIGHT ON THE GUNS.
//
// Two requests that only make sense together:
//   "Helicopters and planes need a cockpit view, the same as cars have."
//   "Planes and helicopters should have guns on the wings that can be fired, aimed with a crosshair."
//
// The cockpit was gated on `cls==='car'` in city/third.js, so a helicopter fell silently back to the
// chase camera - no error, no message, just the outside view again however many times you pressed C.
// And the guns in city/air.js found ONLY another aircraft, so the moment there was a reticle on the
// screen you could hold it dead on a car in the street, fire, and watch the burst go through it.
//
// This flies the real thing and asks four questions:
//   1. Does the cockpit view actually engage in a helicopter?   (it did not: cls==='car')
//   2. Does it engage in a plane?                                (same gate)
//   3. Is the crosshair on screen while flying, and gone when you are back in a car on the road?
//   4. Does a burst hit the car the sight is on?                 (it did not: aircraft only)
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now())
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }

// Put the player into an aircraft of the given class, in the air, and let a few frames run.
const fly = async kind => b.eval(`
 const {g}=__dev, q=g.players[0]
 const a=q.car
 a.model=${JSON.stringify(kind)}
 a.p=__dev.autos?__dev.autos[${JSON.stringify(kind)}]:a.p
 if(!a.p||a.p.cls!==${JSON.stringify(kind === 'heli' ? 'heli' : 'plane')})return {ok:false,why:'no '+${JSON.stringify(kind)}+' in autos'}
 delete a.hd
 a.z=18;a.vz=0;a.alt=18;a.hp=100;a.v=30;a.forward=30;a.thr=.8;a.gas=.8
 a.vx=Math.sin(a.a)*30;a.vy=Math.cos(a.a)*30
 for(let n=0;n<8;n++)await new Promise(r=>requestAnimationFrame(r))
 return {ok:true,cls:a.p.cls,z:+a.z.toFixed(1)}
`, {timeoutMs: 60000})

try {
 assert(await b.eval('!!window.__dev&&!!window.SC'), 'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 // the real prototype table, straight out of the module the page is already running
 await b.eval("const m=await import('./city/physics.js');window.__dev.autos=m.autos;return Object.keys(m.autos).length")
 assert(await b.eval('!!__dev.autos&&!!__dev.autos.plane&&!!__dev.autos.heli'),
  'city/physics.js has no plane or helicopter prototype, so there is nothing to fly')

 // 3D on and the cockpit view selected, the way the C key leaves it
 await b.eval("__dev.prefs.view=5;__dev.prefs.classic2d=false;__dev.clock('noon');return __dev.prefs.view")
 await sleep(900)

 const seen = {}
 for (const kind of ['heli', 'plane']) {
  const put = await fly(kind)
  assert(put.ok, 'could not put the player in a ' + kind + ': ' + put.why)
  await sleep(900)
  const r = await b.eval(`
   const t=__dev.third
   const S=(t.chaseS||[])[0]||{}
   const el=document.getElementById('cross0')
   return {cabin:!!S.cabin,cabinIsCar:!!(S.cabin&&S.cabin.car===__dev.g.players[0].car),
    crossHidden:el.hidden,crossAir:el.classList.contains('air'),
    model:__dev.g.players[0].car.model,cls:__dev.g.players[0].car.p.cls}
  `)
  seen[kind] = r
  // 1 & 2: the cockpit engaged. S.cabin is set only inside the cockpit branch and cleared
  // (S.cabin=null) on every frame that takes the outside cameras instead.
  assert(r.cabin && r.cabinIsCar, 'the cockpit view does not engage in a ' + kind
   + ' (cls ' + r.cls + '): the camera fell back to the outside views, which is what cls===\'car\' did')
  // the flight deck draws its own sight, so the HUD crosshair stays out of the way
  assert(r.crossHidden, 'the HUD crosshair is on top of the flight deck in a ' + kind
   + ' - the cockpit draws its own gunsight and two of them is one too many')
 }

 // 3. the crosshair, from outside: on while flying, off in a car on the road
 await b.eval("__dev.prefs.view=0;return __dev.prefs.view")
 await sleep(700)
 const flyingCross = await b.eval(`
  const q=__dev.g.players[0]
  for(let n=0;n<6;n++)await new Promise(r=>requestAnimationFrame(r))
  const el=document.getElementById('cross0')
  const r=el.getBoundingClientRect()
  return {hidden:el.hidden,air:el.classList.contains('air'),w:Math.round(r.width),h:Math.round(r.height)}
 `, {timeoutMs: 60000})
 assert(!flyingCross.hidden, 'nothing on the screen shows where a plane\'s guns are pointing - '
  + 'the request was guns "aimed with a crosshair", and there was no crosshair')
 assert(flyingCross.air, 'the crosshair in the air is the on-foot one, not the gunsight')
 assert(flyingCross.w > 20 && flyingCross.h > 20, 'the gunsight is ' + flyingCross.w + 'x' + flyingCross.h + ' - it is in the markup and not on the screen')

 const grounded = await b.eval(`
  const g=__dev.g,q=g.players[0],a=q.car
  a.model='sport';a.p=__dev.autos.sport||a.p;delete a.hd
  a.z=0;a.vz=0;a.hp=100
  for(let n=0;n<6;n++)await new Promise(r=>requestAnimationFrame(r))
  return document.getElementById('cross0').hidden
 `, {timeoutMs: 60000}).catch(() => true)
 assert(grounded, 'the flying gunsight is still on the screen in a car on the road')

 // 4. THE BURST HITS WHAT THE SIGHT IS ON. A car, parked squarely down the nose at 30 m.
 const hit = await b.eval(`
  const {g}=__dev,q=g.players[0],a=q.car
  a.model='plane';a.p=__dev.autos.plane;delete a.hd
  a.a=0;a.z=16;a.vz=0;a.hp=100;a.v=0;a.vx=0;a.vy=0;a.thr=.6
  const s=Math.sin(a.a),c=Math.cos(a.a)
  // a target straight down the nose, at the plane's own height so it is inside the cone
  const mark=g.cars.find(o=>o!==a&&o.who!=='air'&&o.who!=='ufo'&&o.p)
  if(!mark)return {ok:false,why:'no other vehicle in the world to shoot at'}
  mark.x=a.x+s*30;mark.y=a.y+c*30;mark.z=a.z;mark.hp=100;mark.v=0;mark.vx=0;mark.vy=0
  const before=mark.hp
  // the real trigger, not a flag on cmd: main.js rebuilds q.cmd from the input every frame, so a
  // flag set here is gone before city/air.js guns() ever sees it. J is the fire key (KEYMAP).
  window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',bubbles:true}))
  document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',bubbles:true}))
  for(let n=0;n<90;n++){
   await new Promise(r=>requestAnimationFrame(r))
   mark.x=a.x+Math.sin(a.a)*30;mark.y=a.y+Math.cos(a.a)*30;mark.z=a.z;mark.v=0;mark.vx=0;mark.vy=0
   if(mark.hp<before)break
  }
  window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyJ',bubbles:true}))
  document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyJ',bubbles:true}))
  return {ok:true,before,after:mark.hp,who:mark.who,model:mark.model,fired:q.cmd&&!!q.cmd.fire}
 `, {timeoutMs: 120000})
 assert(hit.ok, hit.why)
 assert(hit.after < hit.before, 'a burst fired straight at a ' + hit.model + ' 30 m down the nose did '
  + 'nothing to it (' + hit.before + ' -> ' + hit.after + '). The sight points at it, so the guns have to reach it.')

// AND THE MOUSE HAS TO FIRE THEM, not only the J key. Robert: "i tried shooting while flying the
// plane and it doesnt work". The click was gated on `walking` - a held click is the turbo in a car,
// so it was kept away from the guns - and an aircraft has no turbo, so in the air the click did
// nothing at all. The only way to fire was a key nothing on screen mentions, while a gunsight was
// being drawn in front of you: the sight was promising a shot the controls could not take.
//
// Checked with the mouse specifically, because the J key above would have gone on passing forever.
{
 const mouse=await b.eval(`
  const g=__dev.g,q=g.players[0],a=q.car
  if(!a||a.p.cls!=='plane')return {ok:false,why:'not in a plane'}
  a.z=Math.max(a.z,40);a.hp=100
  const s=Math.sin(a.a),c=Math.cos(a.a)
  const mark=g.cars.find(o=>o!==a&&o.who!=='air'&&o.who!=='ufo'&&o.p)
  if(!mark)return {ok:false,why:'no other vehicle to shoot at'}
  mark.x=a.x+s*30;mark.y=a.y+c*30;mark.z=a.z;mark.hp=100;mark.v=0;mark.vx=0;mark.vy=0
  const before=mark.hp
  // The handler lives on the canvas and ignores anything that is not a real mouse (pointerType),
  // so both have to be right or this tests nothing and passes.
  const cv=document.getElementById('road')||document.querySelector('canvas')||document.body
  const ev=t=>new PointerEvent(t,{bubbles:true,button:0,buttons:1,pointerId:9,pointerType:'mouse',isPrimary:true,clientX:innerWidth/2,clientY:innerHeight/2})
  cv.dispatchEvent(ev('pointerdown'))
  for(let n=0;n<90;n++){
   await new Promise(r=>requestAnimationFrame(r))
   mark.x=a.x+Math.sin(a.a)*30;mark.y=a.y+Math.cos(a.a)*30;mark.z=a.z;mark.v=0;mark.vx=0;mark.vy=0
   if(mark.hp<before)break
  }
  dispatchEvent(ev('pointerup'))
  return {ok:true,before,after:mark.hp,model:mark.model}
 `, {timeoutMs: 120000})
 assert(mouse.ok, mouse.why)
 assert(mouse.after < mouse.before, 'holding the MOUSE in a plane did nothing to a ' + mouse.model
  + ' 30 m down the nose (' + mouse.before + ' -> ' + mouse.after + '). The J key fires the same guns, '
  + 'so this is the click not reaching them - which is what it did for as long as the sight has existed.')
 console.log('             and the mouse fires them too: ' + mouse.before + ' -> ' + mouse.after)
}

 console.log('flight deck: cockpit engages in a helicopter and in a plane; the gunsight is on screen '
  + 'while flying (' + flyingCross.w + 'x' + flyingCross.h + ') and gone in a car; a burst took a ' + hit.model
  + ' from ' + hit.before + ' to ' + hit.after)
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
