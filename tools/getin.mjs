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

  // STAND FAR ENOUGH AWAY TO NEED A LINE AT ALL, and ask the game where that is.
  //
  // city/main.js draws no dotted line while carNear() is true, and that is CORRECT: inside about
  // carLength/2 + 1.9 m you are close enough to simply press Get in, and a guide line to a car you
  // are touching is clutter. This check used to assert a line wherever the walker happened to land,
  // which meant it asserted a falsehood whenever the open ground it found was within arm's reach of
  // a parked car - and because traffic moves between runs, the same check passed alone and failed in
  // a loaded batch. It was filed as a timing flake for days. It was never a flake: it was a check
  // that did not know the rule it was testing.
  //
  // main.js already publishes the answer on the element - line.dataset.near - so there is nothing to
  // re-derive and nothing to keep in step. Step away along the line to the car until the game says
  // the walker is no longer near one.
  // AND STAND CLEAR OF THE BOUNDARY, NOT ON IT. Stopping the moment carNear() goes false leaves the
  // walker centimetres outside a line that MOVING TRAFFIC redraws every frame - measured at 5.4 and
  // 5.2 m against a threshold near 4.1 - so a car drifting in between the step and the press puts it
  // back inside, where main.js correctly refuses to start a walk. That is the whole of the "flake":
  // not timing, but a measurement taken at the edge of the thing being measured.
  const nearest=()=>g.cars.map(a=>({a,d:Math.hypot(a.x-q.walker.x,a.y-q.walker.y)}))
   .sort((u,v)=>u.d-v.d)[0]
  const MARGIN=6                     // m of clear air past the boundary; a car does 40 m/s
  let backed=0
  for(let n=0;n<80;n++){
   const car=nearest()
   if(!car)break
   const bound=car.a.p.l/2+1.9       // carNear()'s own rule, read off the car rather than copied
   if(line.dataset.near!=='1'&&car.d>bound+MARGIN)break
   const dx=q.walker.x-car.a.x, dy=q.walker.y-car.a.y, m=Math.hypot(dx,dy)||1
   q.walker.x+=dx/m*1.5; q.walker.y+=dy/m*1.5; backed+=1.5
   await F(2)
  }

  const before={near:line.dataset.near,tgt:line.dataset.tgt,backed,
   shown:shown(),label:act.textContent.trim(),big:act.classList.contains('big'),
   mode:act.dataset.mode,
   x1:+ink.getAttribute('x1'),y1:+ink.getAttribute('y1'),x2:+ink.getAttribute('x2'),y2:+ink.getAttribute('y2')}
  const started=Math.hypot(w0.x-(g.players[0].walker||w0).x,0)
  // the gap the walk has to close
  const tgtAt=(()=>{const el=line.dataset;return null})()
  const far0=(()=>{let bd=1e9;for(const a of g.cars){const d=Math.hypot(a.x-w0.x,a.y-w0.y);if(d<bd)bd=d}return bd})()

  // 3. PRESS IT, and then touch nothing at all
  // RE-ASKED IMMEDIATELY BEFORE THE PRESS, because everything above took frames and the traffic
  // moved through every one of them. A check that acts on a world it measured earlier is acting on
  // a world that has gone.
  if(line.dataset.near==='1')return {bailed:'a car closed on the walker between standing clear and '
   +'pressing, so the press was refused by design and not by a fault'}
  const r0=act.getBoundingClientRect()
  const press=(t,id)=>act.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r0.left+r0.width/2,
   clientY:r0.top+r0.height/2,bubbles:true,isPrimary:true,pointerType:'touch'}))
  press('pointerdown',51);await F(3);press('pointerup',51)
  // WHICH CAR THE GAME AIMED AT, and whether it was still there at the end.
  //
  // main.js stores the chosen car on autoWalk, and carToward() may legitimately choose a MOVING one:
  // on an empty road at night the only car in sight is moving, and the walk should still try. When
  // that car drives off, the walk not finishing is the game behaving correctly - the player chased a
  // car that left. A check that cannot tell that from a broken walk will fail about one run in four
  // and be written off as a flake, which is exactly what happened here.
  const aim=(window.__dev&&__dev.autoWalk&&__dev.autoWalk())||null
  const aimed=aim?{id:aim.car.id,x:aim.car.x,y:aim.car.y,v:Math.abs(aim.car.v||0)}:null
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
  const aimNow=aimed?g.cars.find(a=>a.id===aimed.id):null
  const fled=aimed&&aimNow?+Math.hypot(aimNow.x-aimed.x,aimNow.y-aimed.y).toFixed(1):null
  return {before,aimed,fled,far0:+far0.toFixed(1),going,gotIn,closed:+closed.toFixed(1),moving:+moving.toFixed(2),
   inCar:!!g.players[0].car,lineAfter:shown()}
 `, {timeoutMs: 180000})

 if (r.bad) fail(r.bad + ', so nothing about getting in was proved')

 // 1. THE LINE
 if (r.bailed) fail('the check could not get a clean press: '+r.bailed+'. This is the one\n'
  + 'thing it must not paper over - if it happens every run, the spot it picks is in traffic.')
 if (r.before.near === '1') fail('the walker could not be moved far enough from a parked car to be '
  + 'outside carNear() - it backed off ' + r.before.backed + ' m and the game still says it is next '
  + 'to one. Either the spot this check found is boxed in by parked cars, or carNear()\'s range grew.')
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
 // A TARGET THAT DROVE OFF IS NOT A BROKEN WALK. carToward() may pick a moving car on purpose, and
 // when it leaves, the walk not finishing is the game working. Say which happened, every time - a
 // failure message that cannot tell those apart is what made this check look like a flake.
 if (r.gotIn == null && r.fled != null && r.fled > 25) fail('the walk was aimed at a car that then '
  + 'drove ' + r.fled + ' m away, so the player never reached it. That is the GAME BEHAVING '
  + 'CORRECTLY - carToward() picks a moving car on purpose when it is the only one in sight - and '
  + 'this check should not have been standing somewhere its only target was traffic. Move the spot, '
  + 'do not loosen the walk.')
 if (r.gotIn == null) fail('after pressing Get in with a car ' + r.far0 + ' m away and touching '
  + 'nothing else, the player never got into one. The closest they came was ' + r.closed + ' m'
  + (r.fled != null ? ', and the car it was aimed at only moved ' + r.fled + ' m in that time, so '
     + 'the target was there to be reached' : '') + '.')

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
  // STOPPING THE CAR IS NOT INSTANT, AND NEITHER IS GETTING OUT. Both were fixed waits - twenty
  // frames to settle and sixty after the key - and on a loaded machine neither is enough: the press
  // lands while the car is still rolling, the game refuses it, and the failure surfaces THREE STEPS
  // LATER as "the second walk never started". That is two different outcomes sharing one red, which
  // is the thing that gets a check written off as flaky. Wait for the state, not for a frame count,
  // and name what actually did not happen.
  if(g.players[0].car)Object.assign(g.players[0].car,{v:0,vx:0,vy:0})
  for(let t=0;t<120&&Math.abs(g.players[0].car?.v||0)>.05;t++){
   Object.assign(g.players[0].car,{v:0,vx:0,vy:0}); await F(2)
  }
  if(Math.abs(g.players[0].car?.v||0)>.05)
   return {bad:'the car would not come to a stop to be stepped out of (still '
    +(g.players[0].car.v||0).toFixed(2)+' m/s after two seconds of being pinned)'}
  let out=false
  for(let attempt=0;attempt<4&&!out;attempt++){
   for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}))
   await new Promise(r=>setTimeout(r,300))
   for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}))
   for(let t=0;t<90&&g.players[0].car;t++)await F(1)
   out=!g.players[0].car
  }
  if(!out)return {bad:'four presses of the Get out key over six seconds and the player is still in '
   +'the car. That is the EXIT failing, not the cancel this section is about.'}
  const w=g.players[0].walker
  if(!w)return {bad:'out of the car, but there is no walker to walk'}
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
