// THE CROSSHAIR FOLLOWS THE MOUSE, AND THE GUNS FOLLOW THE CROSSHAIR.
//
// Robert: "i also tried using a helicopter and the crosshair never moves to where i click. the
// crosshair should follow the mouse and fire in the direction when they click."
//
// It never moved because there was nothing to move it to: the sight was pinned to the middle of the
// view because that is exactly where the guns pointed - straight down the nose (city/air.js guns()
// searched a cone around `a.a`). The sight was honest and useless at once. In a helicopter, which
// hovers and routinely points somewhere other than where it is going, it meant you could not aim at
// all without flying the whole airframe round.
//
// tools/flightdeck.mjs already asks whether the sight EXISTS and whether a burst down the nose
// connects. Neither question can tell the two designs apart - both are true of the old one. So this
// asks the two that can:
//
//   1. Does the crosshair move when the mouse moves?            (it did not: view centre, always)
//   2. Does a burst hit what the crosshair is on, when that is  (it did not: the cone was the nose)
//      NOT down the nose?
//
// and two that keep the fix honest:
//
//   3. With no mouse, is it still the nose?   (a pad and a phone must not lose their aim)
//   4. In the cockpit, is it still the nose?  (city/cockpit.js draws the sight in the glass, on the
//                                              nose by construction - a mouse-aimed shot would make
//                                              the glass lie)
//
// A NOTE ON THE TARGET BEARING. 1.0 rad off the nose is about 57 degrees - far outside the gun cone,
// which is AIR.gun long and only widens by 0.07 of its range. Nothing about the old nose-only search
// could reach it, so question 2 cannot pass by accident on the old code; it is the mutation below.
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now())
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }

const OFF = 1.0          // radians off the nose: far outside the cone the nose search ever had
const RANGE = 30         // metres out, well inside AIR.gun

try {
 assert(await b.eval('!!window.__dev&&!!window.SC'), 'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 await b.eval("const m=await import('./city/physics.js');window.__dev.autos=m.autos;return Object.keys(m.autos).length")
 assert(await b.eval('!!__dev.autos&&!!__dev.autos.heli&&!!__dev.autos.plane'),
  'city/physics.js has no helicopter or plane prototype, so there is nothing to fly')

 // ---------------------------------------------------------------- 1. the sight moves with the mouse
 //
 // Two pointermove events to two different places, and the crosshair's own position read off the
 // page after each. Read in PIXELS, not percentages: the element is positioned in per-cent of the
 // canvas and comparing the strings would pass on two different numbers that round the same way.
 const moved = await b.eval(`
  const {g}=__dev,q=g.players[0],a=q.car
  a.model='heli';a.p=__dev.autos.heli;delete a.hd
  a.a=0;a.z=18;a.vz=0;a.alt=18;a.hp=100;a.v=0;a.vx=0;a.vy=0;a.thr=.6
  for(let n=0;n<6;n++)await new Promise(r=>requestAnimationFrame(r))
  const cv=document.getElementById('road')||document.querySelector('canvas')
  const el=document.getElementById('cross0')
  const put=async(x,y)=>{
   cv.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:9,pointerType:'mouse',isPrimary:true,clientX:x,clientY:y}))
   for(let n=0;n<4;n++)await new Promise(r=>requestAnimationFrame(r))
   const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}
  }
  if(el.hidden)return {ok:false,why:'the gunsight is not on screen in a hovering helicopter at 18 m'}
  const A=await put(innerWidth*.26,innerHeight*.30)
  const B=await put(innerWidth*.74,innerHeight*.68)
  return {ok:true,A,B,hidden:el.hidden,W:innerWidth,H:innerHeight}
 `, {timeoutMs: 120000})
 assert(moved.ok, moved.why)
 const dx = Math.abs(moved.B.x - moved.A.x), dy = Math.abs(moved.B.y - moved.A.y)
 // Half the distance the pointer travelled is a generous floor - the sight is clamped inside the
 // view, so it need not track the mouse pixel for pixel to have followed it. What it must not do is
 // sit still, which is what it did.
 assert(dx > moved.W * .24 && dy > moved.H * .19,
  'the crosshair did not follow the mouse: the pointer moved ' + Math.round(moved.W * .48) + ' x '
  + Math.round(moved.H * .38) + ' px and the sight moved ' + Math.round(dx) + ' x ' + Math.round(dy)
  + ' px. That is the fault Robert reported - "the crosshair never moves to where i click" - and it '
  + 'is what a sight pinned to the middle of the view looks like from a test.')

 // ---------------------------------------------------------------- 2. the burst goes where it points
 //
 // A target OFF the nose, the pointer put on it (the game's own projection says where it is drawn,
 // so the test does not carry a second copy of the camera), then the real mouse button.
 //
 // IN A PLANE, NOT A HELICOPTER, and the reason is worth writing down because it cost a run: a
 // helicopter does not fire the cannon at all, it fires missile pods (city/air.js guns(), cls
 // 'heli'), and a missile leaves the pod deliberately NOSE-DOWN - "you are above what you are
 // shooting at", drop -.18 of 52 m/s. Over the 30 m to a target at your own altitude it has already
 // sunk about six metres and passes underneath. So this half asks the plane's hitscan cone, which is
 // the thing being re-aimed, and part 2b below asks the helicopter the question that actually
 // applies to it - which way the rocket left the rail.
 const hit = await b.eval(`
  const {g,city,third}=__dev,q=g.players[0],a=q.car
  a.model='plane';a.p=__dev.autos.plane;delete a.hd
  a.a=0;a.z=16;a.vz=0;a.alt=16;a.hp=100;a.v=0;a.vx=0;a.vy=0;a.thr=.6
  const A=a.a+${OFF},s=Math.sin(A),c=Math.cos(A)
  const mark=g.cars.find(o=>o!==a&&o.who!=='air'&&o.who!=='ufo'&&o.p)
  if(!mark)return {ok:false,why:'no other vehicle in the world to shoot at'}
  const place=()=>{mark.x=a.x+s*${RANGE};mark.y=a.y+c*${RANGE};mark.z=a.z;mark.v=0;mark.vx=0;mark.vy=0}
  place();mark.hp=100
  for(let n=0;n<4;n++)await new Promise(r=>requestAnimationFrame(r))
  // where the game itself draws that target, in canvas pixels, then in client pixels
  const p=third&&third.project?third.project(0,mark.x,mark.y,mark.z):null
  const at=p||city.map(mark.x,mark.y,mark.z)
  if(!at)return {ok:false,why:'the target is not on screen, so the pointer cannot be put on it'}
  const cv=document.getElementById('road')||document.querySelector('canvas')
  const r=cv.getBoundingClientRect()
  const cx=r.left+at[0]/city.w*r.width, cy=r.top+at[1]/city.h*r.height
  const ev=t=>new PointerEvent(t,{bubbles:true,button:0,buttons:1,pointerId:9,pointerType:'mouse',isPrimary:true,clientX:cx,clientY:cy})
  cv.dispatchEvent(ev('pointermove'))
  for(let n=0;n<4;n++)await new Promise(r=>requestAnimationFrame(r))
  const aimed=q.cmd&&q.cmd.aim
  cv.dispatchEvent(ev('pointerdown'))
  const before=mark.hp
  for(let n=0;n<120;n++){
   await new Promise(r=>requestAnimationFrame(r))
   place()
   if(mark.hp<before)break
  }
  dispatchEvent(ev('pointerup'))
  return {ok:true,before,after:mark.hp,model:mark.model,aimed,nose:a.a,want:A,cx:Math.round(cx),cy:Math.round(cy)}
 `, {timeoutMs: 180000})
 assert(hit.ok, hit.why)
 assert(hit.aimed != null,
  'the aircraft was handed no aim at all, so city/air.js fell back to the nose. The mouse was over '
  + 'the target at (' + hit.cx + ', ' + hit.cy + ') and control() still sent aim:null.')
 const off = Math.abs(((hit.aimed - hit.want + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI)
 assert(off < .25,
  'the aim the guns were given is ' + off.toFixed(2) + ' rad away from the bearing of the thing the '
  + 'crosshair was sitting on (wanted ' + hit.want.toFixed(2) + ', got ' + hit.aimed.toFixed(2)
  + '). The sight and the shot have to agree, or this is the old fault wearing a new coat.')
 assert(hit.after < hit.before,
  'a plane firing at a ' + hit.model + ' ' + RANGE + ' m away at ' + OFF.toFixed(1) + ' rad off '
  + 'the nose - with the crosshair sitting on it - did nothing to it (' + hit.before + ' -> '
  + hit.after + '). That bearing is far outside the gun cone, so this is the cone still being laid '
  + 'down the nose instead of down the sight.')

 // ------------------------------------------------- 2b. and the helicopter's rockets leave the same way
 //
 // The question a helicopter can actually answer. Robert was flying one, and it is the aircraft the
 // old sight hurt most: it hovers, so its nose and its interest routinely point 90 degrees apart.
 // What is measured is the SHELL the pods put into the world - its velocity, which is the only
 // record of where it was sent - against the bearing of the thing under the crosshair.
 const rocket = await b.eval(`
  const {g,city,third}=__dev,q=g.players[0],a=q.car
  a.model='heli';a.p=__dev.autos.heli;delete a.hd
  a.a=0;a.z=16;a.vz=0;a.alt=16;a.hp=100;a.v=0;a.vx=0;a.vy=0;a.thr=.6
  a.gunT=0
  const A=a.a+${OFF},s=Math.sin(A),c=Math.cos(A)
  const mark=g.cars.find(o=>o!==a&&o.who!=='air'&&o.who!=='ufo'&&o.p)
  if(!mark)return {ok:false,why:'no other vehicle in the world to put the pointer on'}
  mark.x=a.x+s*${RANGE};mark.y=a.y+c*${RANGE};mark.z=a.z;mark.v=0;mark.vx=0;mark.vy=0
  for(let n=0;n<4;n++)await new Promise(r=>requestAnimationFrame(r))
  const p=third&&third.project?third.project(0,mark.x,mark.y,mark.z):null
  const at=p||city.map(mark.x,mark.y,mark.z)
  if(!at)return {ok:false,why:'the target is not on screen'}
  const cv=document.getElementById('road')||document.querySelector('canvas')
  const r=cv.getBoundingClientRect()
  const cx=r.left+at[0]/city.w*r.width, cy=r.top+at[1]/city.h*r.height
  const ev=t=>new PointerEvent(t,{bubbles:true,button:0,buttons:1,pointerId:9,pointerType:'mouse',isPrimary:true,clientX:cx,clientY:cy})
  cv.dispatchEvent(ev('pointermove'))
  for(let n=0;n<4;n++)await new Promise(r=>requestAnimationFrame(r))
  const had=new Set((g.shells||[]).filter(s=>s.missile).map(s=>s))
  cv.dispatchEvent(ev('pointerdown'))
  let shot=null
  for(let n=0;n<90&&!shot;n++){
   await new Promise(r=>requestAnimationFrame(r))
   shot=(g.shells||[]).find(s=>s.missile&&s.from===a&&!had.has(s))||null
  }
  dispatchEvent(ev('pointerup'))
  if(!shot)return {ok:false,why:'the helicopter launched nothing at all in 90 frames with the button held'}
  return {ok:true,went:Math.atan2(shot.vx,shot.vy),want:A,nose:a.a,aimed:q.cmd&&q.cmd.aim}
 `, {timeoutMs: 180000})
 assert(rocket.ok, rocket.why)
 const rOff = Math.abs(((rocket.went - rocket.want + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI)
 const rNose = Math.abs(((rocket.went - rocket.nose + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI)
 assert(rOff < .25,
  'the helicopter launched its rocket ' + rOff.toFixed(2) + ' rad away from the thing the crosshair '
  + 'was on (sent ' + rocket.went.toFixed(2) + ', wanted ' + rocket.want.toFixed(2) + ', nose '
  + rocket.nose.toFixed(2) + '). It went ' + rNose.toFixed(2) + ' rad off the nose, so if that is '
  + 'near zero the pods are still bolted to the airframe.')

 // ---------------------------------------------------------------- 3. no mouse, no change
 //
 // The pad and the phone never send a pointermove, and they must keep the aim they have always had.
 // `mouse.on` is the flag that says a mouse has been used, and it is what both the sight and the
 // guns ask - so clearing it is exactly the state a pad player is in.
 const pad = await b.eval(`
  const {g}=__dev,q=g.players[0],a=q.car
  a.model='heli';a.p=__dev.autos.heli;delete a.hd
  a.a=0;a.z=16;a.hp=100;a.v=0;a.vx=0;a.vy=0
  const m=window.SC&&window.SC.mouse
  if(!m)return {ok:false,why:'window.SC does not expose the mouse, so this cannot be asked'}
  const was=m.on;m.on=false
  for(let n=0;n<6;n++)await new Promise(r=>requestAnimationFrame(r))
  const el=document.getElementById('cross0'),r=el.getBoundingClientRect()
  const out={ok:true,aim:q.cmd&&q.cmd.aim,x:r.left+r.width/2,y:r.top+r.height/2,W:innerWidth,H:innerHeight}
  m.on=was
  return out
 `, {timeoutMs: 120000})
 assert(pad.ok, pad.why)
 assert(pad.aim == null,
  'with no mouse in use the aircraft was still handed an aim (' + pad.aim + '). A pad player would '
  + 'be shooting at wherever a pointer they do not have happens to rest.')
 assert(Math.abs(pad.x - pad.W / 2) < pad.W * .06 && Math.abs(pad.y - pad.H / 2) < pad.H * .06,
  'with no mouse in use the sight is not in the middle of the view (' + Math.round(pad.x) + ', '
  + Math.round(pad.y) + ' of ' + pad.W + 'x' + pad.H + '), but the guns are still on the nose. '
  + 'The picture and the shot have to agree in every input mode, not just the one being added.')

 // ---------------------------------------------------------------- 4. the cockpit keeps its nose
 //
 // Not "the sight is hidden" - that is true of the old code too and would pass whatever happened to
 // the aim. The question is whether the GUNS are still on the nose when the glass says they are.
 const glass = await b.eval(`
  const {g,prefs}=__dev,q=g.players[0],a=q.car
  a.model='heli';a.p=__dev.autos.heli;delete a.hd
  a.a=0;a.z=16;a.hp=100;a.v=0;a.vx=0;a.vy=0
  const cv=document.getElementById('road')||document.querySelector('canvas')
  cv.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:9,pointerType:'mouse',isPrimary:true,clientX:innerWidth*.8,clientY:innerHeight*.25}))
  const was=prefs.view
  let found=-1
  for(let i=0;i<24;i++){
   prefs.view=i
   for(let n=0;n<3;n++)await new Promise(r=>requestAnimationFrame(r))
   if(document.getElementById('cross0').hidden){found=i;break}
  }
  let aim=null
  if(found>=0){for(let n=0;n<4;n++)await new Promise(r=>requestAnimationFrame(r));aim=q.cmd&&q.cmd.aim}
  prefs.view=was
  for(let n=0;n<3;n++)await new Promise(r=>requestAnimationFrame(r))
  return {ok:true,found,aim}
 `, {timeoutMs: 120000})
 assert(glass.ok, glass.why)
 if (glass.found >= 0) {
  assert(glass.aim == null,
   'in the cockpit view the aircraft was handed a mouse aim (' + glass.aim + ') while city/cockpit.js '
   + 'draws its gunsight on the nose. One of the two is lying to the player; it must be neither.')
  console.log('             and the cockpit (view ' + glass.found + ') keeps the nose aim')
 } else {
  console.log('             (no cockpit view reached in 24 tries - that part was not asked)')
 }

 console.log('air aim: the crosshair follows the mouse (' + Math.round(dx) + ' x ' + Math.round(dy)
  + ' px for a ' + Math.round(moved.W * .48) + ' x ' + Math.round(moved.H * .38) + ' px pointer move); '
  + 'a plane hit a ' + hit.model + ' at ' + OFF.toFixed(1) + ' rad off the nose, ' + hit.before
  + ' -> ' + hit.after + ', with the aim ' + off.toFixed(3) + ' rad off the target bearing; a '
  + 'helicopter sent its rocket ' + rOff.toFixed(3) + ' rad off that bearing and ' + rNose.toFixed(2)
  + ' rad off its own nose; with no mouse the sight is centred and the aim is the nose')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
