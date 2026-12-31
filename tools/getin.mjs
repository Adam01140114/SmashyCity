// THE WALK TO THE CAR, THE WAY SMASHY ROAD DOES IT.
//
// Robert: "update the walking on foot and getting into a car mechanic to be like it is in smash
// road where a dotted line will be drawn to the nearest car and clicking the big 'get in' icon will
// auto walk you to it and show an animation of you getting inside that seemlesly transitions into
// you driving off".
//
// Four things, and each one is a different way it can be broken:
//   1. the dotted line is on screen, and both ends are where they should be
//   2. the button is big and says Get in - a small label you have to be standing on top of is the
//      thing this replaces
//   3. pressing it walks you there and puts you in the car, without another touch
//   4. and the car is moving straight after, which is the "seamlessly into driving off" half
//
// Plus the one that keeps it a game rather than a cutscene: touching a control cancels the walk.
// There is traffic in the street you are being walked across.
//
// A NOTE ON READING THE LINE BACK. It is an <svg>, and an SVGElement has no `hidden` property -
// `el.hidden=false` invents a JavaScript property, changes nothing on screen, and reads back as if
// it worked. The first version of this check was fooled by exactly that and reported a visible line
// while the element was hidden by its own attribute. Ask hasAttribute('hidden'), never .hidden.
import {open, serve, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 420, h: 900})
const shut = async () => { await b.close(); srv.close() }
try {
 await b.send('Emulation.setEmitTouchEventsForMouse', {enabled: true, configuration: 'mobile'})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})
 await b.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true})
 await b.eval('location.reload();1').catch(() => {})
 await sleep(3300)
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 // A SPOT FOUND, NOT WRITTEN DOWN. This named 1464,434 - open grass beside the Old town shops -
 // and that is a world fact living in a check: the night the alleys were widened and the country
 // re-laid, that spot became the inside of a building. tools/footturn.mjs failed on it and reported
 // the game broken. It asks the world for somewhere open every run instead.
 await b.eval("__dev.clock('noon');const q=(()=>{const {g}=__dev,B=48,c=g.players[0].car||g.players[0].walker\n  for(let r=1;r<14;r++)for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){\n   if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue\n   const x=c.x+dx*B,y=c.y+dy*B\n   g.world.stream&&g.world.stream(x,y,0)\n   const s2=g.world.surface(x,y)\n   if(s2!=='grass'&&s2!=='sand')continue   // never a road: a road has traffic on it\n   const bb=g.world.at(x,y)\n   if(!bb||!bb.items)continue\n   if(bb.items.some(o=>o.block&&Math.hypot(o.x-x,o.y-y)<12))continue\n   return [x,y]\n  }\n  return null})();if(q)__dev.go(q[0],q[1]);1")
 await sleep(1600)
 // out of the car
 await b.eval("for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));1")
 await sleep(300)
 await b.eval("for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}));1")
 await sleep(2600)

 const r = await b.eval(`
  const {g}=__dev
  const F=n=>new Promise(async s=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));s()})
  const w0=g.players[0].walker
  if(!w0)return {bad:'could not get out of the car'}
  // stand well clear of every car, so there is a gap for the line to cross and a walk to make
  w0.x+=22;w0.y+=16
  await F(40)
  const line=document.getElementById('carLine'),ink=document.getElementById('carLineInk')
  const act=document.querySelector('[data-control=KeyE]')
  const shown=()=>!line.hasAttribute('hidden')
  const q=g.players[0]
  const before={shown:shown(),label:act.textContent.trim(),big:act.classList.contains('big'),
   mode:act.dataset.mode,
   x1:+ink.getAttribute('x1'),y1:+ink.getAttribute('y1'),x2:+ink.getAttribute('x2'),y2:+ink.getAttribute('y2')}
  const started=Math.hypot(w0.x-(g.players[0].walker||w0).x,0)
  // the gap the walk has to close
  const tgtAt=(()=>{const el=line.dataset;return null})()
  const far0=(()=>{let bd=1e9;for(const a of g.cars){const d=Math.hypot(a.x-w0.x,a.y-w0.y);if(d<bd)bd=d}return bd})()

  // 3. PRESS IT, and then touch nothing at all
  const r0=act.getBoundingClientRect()
  const press=(t,id)=>act.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r0.left+r0.width/2,
   clientY:r0.top+r0.height/2,bubbles:true,isPrimary:true,pointerType:'touch'}))
  press('pointerdown',51);await F(3);press('pointerup',51)
  let going=false,gotIn=null,closed=far0
  for(let n=0;n<900;n++){
   await new Promise(r=>requestAnimationFrame(r))
   if(act.classList.contains('going'))going=true
   const ww=g.players[0].walker
   if(ww){let bd=1e9;for(const a of g.cars){const d=Math.hypot(a.x-ww.x,a.y-ww.y);if(d<bd)bd=d};closed=Math.min(closed,bd)}
   if(g.players[0].car){gotIn=n;break}
  }
  // 4. and it is driving, not parked with the engine off
  let moving=0
  if(gotIn!=null){for(let n=0;n<120;n++){await new Promise(r=>requestAnimationFrame(r))
   moving=Math.max(moving,Math.abs(g.players[0].car?.v||0))}}
  return {before,far0:+far0.toFixed(1),going,gotIn,closed:+closed.toFixed(1),moving:+moving.toFixed(2),
   inCar:!!g.players[0].car,lineAfter:shown()}
 `, {timeoutMs: 180000})

 if (r.bad) fail(r.bad + ', so nothing about getting in was proved')

 // 1. THE LINE
 if (!r.before.shown) fail('on foot with a car ' + r.far0 + ' m away, no dotted line is drawn. '
  + '(If this says the line is hidden while it looks drawn, check hasAttribute - an SVG has no '
  + '.hidden property and lies about it.)')
 if (!(Math.hypot(r.before.x2 - r.before.x1, r.before.y2 - r.before.y1) > 2))
  fail('the dotted line has both ends in the same place: ' + JSON.stringify(r.before)
   + '. It is drawn, and it points at nothing.')

 // 2. THE BUTTON
 if (r.before.label !== 'Get in') fail('the button says "' + r.before.label + '" with a car '
  + r.far0 + ' m away. It is the get-in button at that moment and should say so.')
 if (!r.before.big) fail('the get-in button is not the big one (class "' + r.before.mode + '"). '
  + 'Robert asked for a big icon; a small label you have to be standing on top of is what this '
  + 'replaces.')

 // 3. THE WALK
 if (!r.going) fail('pressing the button never put the walk into its running state, so nothing '
  + 'told the player the game had heard them')
 if (r.gotIn == null) fail('after pressing Get in with a car ' + r.far0 + ' m away and touching '
  + 'nothing else, the player never got into one. The closest they came was ' + r.closed + ' m.')

 // 4. AND STRAIGHT INTO DRIVING
 if (!(r.moving > 1.5)) fail('the player got in, and two seconds later the car is doing '
  + r.moving + ' m/s. "Seamlessly transitions into you driving off" means it is already rolling.')
 if (r.lineAfter) fail('the dotted line is still drawn after getting in - it points at the car '
  + 'you are sitting in')

 // 5. AND IT IS NOT A CUTSCENE: a touch on a steering half calls the walk off
 const c = await b.eval(`
  const {g}=__dev
  const F=n=>new Promise(async s=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));s()})
  // STOP THE CAR BEFORE STEPPING OUT. It is driving off by now - that is what the step above just
  // proved - and getting out of a moving car knocks the walker down, and a walker who is down
  // cannot start a walk. The second half of this check then reports the cancel broken when what
  // actually happened is that the player was lying in the road.
  if(g.players[0].car)Object.assign(g.players[0].car,{v:0,vx:0,vy:0})
  await F(20)
  for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}))
  await new Promise(r=>setTimeout(r,300))
  for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}))
  await F(60)
  const w=g.players[0].walker
  if(!w)return {bad:'could not get out again'}
  for(let n=0;n<180&&(w.down||w.swim);n++)await new Promise(r=>requestAnimationFrame(r))
  if(w.down)return {bad:'the walker is still down after getting out'}
  // CLEAR OF EVERY CAR, not just the one we left. A blind shove of 22 m landed him beside a
  // different one, so the press boarded instantly and the walk never happened - and the check
  // blamed the cancel. Step away from the NEAREST car, and keep stepping until none is in reach.
  for(let t=0;t<8;t++){
   let near=null,bd=1e9
   for(const a of g.cars){const d=Math.hypot(a.x-w.x,a.y-w.y);if(d<bd){bd=d;near=a}}
   if(bd>14)break
   const ux=(w.x-near.x)/(bd||1),uy=(w.y-near.y)/(bd||1)
   w.x+=ux*10;w.y+=uy*10
   await F(4)
  }
  await F(30)
  const act=document.querySelector('[data-control=KeyE]')
  // AND CHECK AGAIN RIGHT BEFORE PRESSING. Stepping clear once is not enough: this is a live
  // street, and in the half second between walking away and pressing the button a passing car can
  // pull up beside you - which puts the button back into "near" mode and the check then reports no
  // walk to cancel. It failed about one run in three on exactly that.
  for(let t=0;t<10&&act.dataset.mode!=='walk';t++){
   let near=null,bd=1e9
   for(const a of g.cars){const d=Math.hypot(a.x-w.x,a.y-w.y);if(d<bd){bd=d;near=a}}
   if(near){const ux=(w.x-near.x)/(bd||1),uy=(w.y-near.y)/(bd||1);w.x+=ux*12;w.y+=uy*12}
   await F(6)
  }
  const r0=act.getBoundingClientRect()
  const press=(t,id)=>act.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r0.left+r0.width/2,
   clientY:r0.top+r0.height/2,bubbles:true,isPrimary:true,pointerType:'touch'}))
  if(act.dataset.mode!=='walk')return {bad:'the button is in "'+act.dataset.mode+'" mode, not '
   +'"walk" - there is no walk to cancel from here'}
  press('pointerdown',61);await F(3);press('pointerup',61)
  // WATCH for it rather than peeking once: the walk can start and finish between two reads if the
  // car happens to be close, and a single look 20 frames later cannot tell "never started" from
  // "already over".
  let wasGoing=false
  for(let n=0;n<40&&!g.players[0].car;n++){
   await new Promise(r=>requestAnimationFrame(r))
   if(act.classList.contains('going'))wasGoing=true
   if(wasGoing)break
  }
  // now steer, the way a player would who changed their mind
  const L=document.querySelector('#tsteer .half[data-side=l]'),lr=L.getBoundingClientRect()
  const ev=(t,id)=>L.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:lr.left+lr.width/2,
   clientY:lr.top+lr.height/2,bubbles:true,isPrimary:true,pointerType:'touch'}))
  ev('pointerdown',62);await F(25);ev('pointerup',62);await F(10)
  return {wasGoing,stillGoing:act.classList.contains('going'),
   why:{mode:act.dataset.mode,label:act.textContent.trim(),near:act.dataset.near,
    onFoot:!!g.players[0].walker,inCar:!!g.players[0].car,down:!!(g.players[0].walker||{}).down}}
 `, {timeoutMs: 120000})
 if (c.bad) fail(c.bad + ', so the cancel was not tested')
 if (!c.wasGoing) fail('the second walk never started, so the cancel proved nothing. State: '+JSON.stringify(c.why))
 if (c.stillGoing) fail('steering during the walk did not call it off. A walk you cannot interrupt '
  + 'is a cutscene, and there is traffic in the street it takes you across.')

 console.log('get in: a dotted line to a car ' + r.far0 + ' m away, a big "Get in" button, and one '
  + 'press walks you there and into the driving seat (' + r.gotIn + ' frames) doing '
  + r.moving + ' m/s - and a touch on a steering half calls the walk off')
 await shut()
} catch (e) {
 console.error(e && e.stack || e)
 await shut()
 process.exit(1)
}
