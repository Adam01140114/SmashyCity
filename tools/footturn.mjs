// ON A PHONE YOU RUN, THE TWO HALVES TURN YOU, AND YOU CANNOT SHOOT.
//
// Robert: "lets make it so that you actually can't shoot in mobile mode. The character instead runs
// by default and pressing on the left side of the screen makes him turn anti clockwise and pressing
// on the right side of the screen turns their direction clockwise but they continue moving forward
// automatically".
//
// It is the same control as the car - the two halves steer and the throttle is automatic - so a
// thumb never moves when you get out of one. This file was tools/lookstick.mjs and it checked the
// scheme before: a twin stick, left pad to walk, right pad to look, and a tap on the right pad to
// fire. That is gone, pads and all, and so is every way a phone had to shoot.
//
// The history is worth keeping because each step was a fault Robert hit. First the right stick
// fired from HOW FAR IT WAS PUSHED, so pointing at something was shooting it. Then it only looked,
// with a separate FIRE button under it - and this check went red the day the button was replaced by
// a tap, because it asked for the button BY ID instead of asking whether you could shoot. That was
// one of six checks pinned to a spelling in a single day (see tools/spellbound.mjs).
//
// So this asks only what has to be TRUE OF the controls, and drives a real phone-sized touch browser
// to find out:
//   1. the two halves are on screen, on foot, and the old pads are not
//   2. you run with nothing held at all
//   3. the left half turns you one way and the right half the other
//   4. holding both stands you still
//   5. nothing you can do on that screen fires a shot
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
 // SOMEWHERE QUIET FIRST - FOUND, NOT WRITTEN DOWN. On a phone the walker runs the moment he is
 // out, so stepping into a live street means being knocked down in two seconds and proving nothing
 // about the controls. This used to name a coordinate (1464,434, open grass beside the Old town
 // shops) and that is a world fact written into a check: the night the alleys were widened and the
 // country re-laid, the spot became the inside of a building and the walker could not move in any
 // of the four directions this file tries. It reported the automatic running broken.
 //
 // So it ASKS the world for somewhere open, every run, instead of trusting a number: a point whose
 // surface is drivable with nothing solid within 12 m, searched outward from where the car already
 // is. The world may be rebuilt again tomorrow and this will still find one.
 const spot=await b.eval(`
  const {g}=__dev,B=48,c=g.players[0].car||g.players[0].walker
  for(let r=1;r<14;r++)for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue
   const x=c.x+dx*B,y=c.y+dy*B
   g.world.stream&&g.world.stream(x,y,0)
   const s=g.world.surface(x,y)
   if(s!=='grass'&&s!=='sand')continue   // never a road: a road has traffic on it
   const bb=g.world.at(x,y)
   if(!bb||!bb.items)continue
   if(bb.items.some(o=>o.block&&Math.hypot(o.x-x,o.y-y)<12))continue
   return x+','+y
  }
  return ''
 `, {timeoutMs: 60000})
 assert(spot, 'could not find any open ground near the start to test the controls on')
 await b.eval('__dev.go('+spot+');1')
 await sleep(1600)
 await b.eval("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));1")
 await sleep(400)
 await b.eval("window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}));document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}));1")
 await sleep(2500)

 const onFoot = await b.eval("!!(__dev.g.players[0].walker&&!__dev.g.players[0].car)")
 assert(onFoot, 'could not get out of the car, so there is nothing on foot to look at')

 // Everything is measured in ONE run of the page, because each step leaves the player somewhere the
 // next one starts from - turning changes where running takes you.
 const r = await b.eval(`
  const {g}=__dev
  const w=g.players[0].walker
  const F=n=>new Promise(async s=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));s()})
  const half=s=>document.querySelector('#tsteer .half[data-side='+s+']')
  const L=half('l'),R=half('r')
  if(!L||!R)return {bad:'there are no screen halves on foot at all'}
  const lr=L.getBoundingClientRect(),rr=R.getBoundingClientRect()
  // and give a knock-down a moment to clear before calling the run a failure: being bowled over by
  // a car says nothing about whether the halves turn you
  for(let n=0;n<180&&(w.down||w.swim);n++)await new Promise(r=>requestAnimationFrame(r))
  if(w.swim||w.down)return {bad:w.swim?'the walker is swimming':'the walker is still down after 3 s'}
  // TWO THUMBS NEED TWO POINTER IDS. Written with one id for both halves this reported the player
  // still running while both were held, and would have blamed the game: the second pointerdown
  // replaced the first in the zone map, so only one half was ever down.
  const ev=(el,t,id,x,y)=>el.dispatchEvent(new PointerEvent(t,
   {pointerId:id,clientX:x,clientY:y,bubbles:true,isPrimary:id===31,pointerType:'touch'}))
  const lx=lr.left+lr.width/2,ly=lr.top+lr.height/2,rx=rr.left+rr.width/2,ry=rr.top+rr.height/2
  const pads=document.getElementById('tfoot')
  const padsUp=!!(pads&&!pads.hidden&&pads.getBoundingClientRect().height>0)
  const lw=Math.round(lr.width),lh=Math.round(lr.height)
  const d=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))

  // 2. runs with nothing held.
  //
  // TRIED IN MORE THAN ONE DIRECTION, because where you happen to be facing when you step out of a
  // car is not a property of the controls. This check passed when it was written and failed an hour
  // later on the same code: the walker had come out facing a wall, run into it, and the check called
  // the automatic running broken. A flaky check is worse than a failing one - it teaches you to
  // ignore it. A player who found themselves nose-first against a shopfront would turn; so does this.
  let ran=0
  for(let try_=0;try_<4&&ran<4;try_++){
   if(try_){ // a quarter turn, with the control the player has
    ev(R,'pointerdown',32,rx,ry);await F(35);ev(R,'pointerup',32,rx,ry);await F(6)
   }
   const p0=[w.x,w.y];await F(60)
   ran=Math.max(ran,Math.hypot(w.x-p0[0],w.y-p0[1]))
  }

  // 3. each half turns, and they turn opposite ways
  const a0=w.a
  ev(L,'pointerdown',31,lx,ly);await F(45);ev(L,'pointerup',31,lx,ly)
  const a1=w.a;await F(8)
  ev(R,'pointerdown',32,rx,ry);await F(45);ev(R,'pointerup',32,rx,ry)
  const a2=w.a;await F(8)

  // 3b. AND HE RUNS THE WAY HE IS FACING. Robert: "the charter is supposed to run in the direction
  //     they are facing, right now they always go the same direction."
  //
  //     THIS FILE WAS GREEN THROUGH THE WHOLE OF THAT. Section 2 proved he runs, section 3 proved the
  //     halves turn him, and NOTHING asked whether the one had anything to do with the other - so the
  //     two passed happily while the flat view sent him down a single fixed world vector for ever,
  //     whichever way he was pointed (city/main.js took the direction from walkWorld(f,r), and on a
  //     phone f and r are pinned at 1 and 0 every frame). A check can measure both halves of a
  //     mechanism and never measure that they are connected; that is this file's own entry in the
  //     list AUDIT.md keeps of how a check goes blind.
  //
  //     So: turn a known amount, measure the direction he ACTUALLY travels, and require it to have
  //     turned with him. Travel is taken over a long enough run that a step of the walker's own
  //     wobble cannot dominate it, and the comparison is circular (d()), because headings wrap.
  const travel=async()=>{
   const p0=[w.x,w.y];await F(45)
   const dx=w.x-p0[0],dy=w.y-p0[1]
   return {dir:Math.atan2(dx,dy),far:Math.hypot(dx,dy)}
  }
  const tA=await travel(), faceA=w.a
  // a quarter turn or so, with the control a player has
  ev(R,'pointerdown',33,rx,ry);await F(40);ev(R,'pointerup',33,rx,ry);await F(10)
  const tB=await travel(), faceB=w.a
  const turnedFace=d(faceA,faceB), turnedPath=d(tA.dir,tB.dir)
  // he has to have actually gone somewhere in both runs, or the angles are noise
  const moved=Math.min(tA.far,tB.far)

  // 4. both halves stand you still
  ev(L,'pointerdown',31,lx,ly);ev(R,'pointerdown',32,rx,ry)
  const s0=[w.x,w.y];await F(50)
  const held=Math.hypot(w.x-s0[0],w.y-s0[1]),bothSeen=!!(__dev.TC&&__dev.TC.l&&__dev.TC.r)
  ev(L,'pointerup',31,lx,ly);ev(R,'pointerup',32,rx,ry);await F(8)

  // 5. nothing fires. Hold each half a long time, tap each one, and count what came out - and watch
  // the COMMAND as well as the tracers, because a shot asked for and swallowed by a cool-down is
  // still a phone that can shoot.
  const before=(g.fx||[]).filter(f=>f.tracer).length
  let asked=false
  const watch=setInterval(()=>{if(g.players[0].cmd&&g.players[0].cmd.fire)asked=true},4)
  for(const [el,id,x,y] of [[L,31,lx,ly],[R,32,rx,ry]]){
   ev(el,'pointerdown',id,x,y);await F(60);ev(el,'pointerup',id,x,y);await F(10)
   ev(el,'pointerdown',id,x,y);await F(2);ev(el,'pointerup',id,x,y);await F(20)
  }
  await F(40);clearInterval(watch)
  const fired=(g.fx||[]).filter(f=>f.tracer).length-before
  return {padsUp,lw,lh,ran:+ran.toFixed(2),left:+d(a0,a1).toFixed(3),right:+d(a1,a2).toFixed(3),
   held:+held.toFixed(2),bothSeen,fired,asked,
   turnedFace:+turnedFace.toFixed(3),turnedPath:+turnedPath.toFixed(3),moved:+moved.toFixed(2),
   faceA:+faceA.toFixed(3),faceB:+faceB.toFixed(3),
   hint:((document.getElementById('tsteerHint')||{}).textContent||'')}
 `, {timeoutMs: 180000})

 assert(!r.bad, r.bad + ', so nothing about the controls was proved')

 // 1. the halves are there, and the pads are not
 assert(r.lw > 100 && r.lh > 200,
  'a screen half is ' + r.lw + 'x' + r.lh + ' on foot - it is in the markup and not on the screen')
 assert(!r.padsUp, 'the old thumb pads are back on screen on foot. They were replaced by the two '
  + 'halves, and a pad laid over a half swallows its touches - that fault cost a session once.')

 // 2. he runs by himself
 assert(r.ran > 4, 'with nothing held at all the player moved ' + r.ran + ' m in a second. On a '
  + 'phone the running is automatic - "they continue moving forward automatically" - so standing '
  + 'still with no thumb down means the only way to move is gone.')

 // 3. the halves turn, and they turn opposite ways
 assert(Math.abs(r.left) > .4 && Math.abs(r.right) > .4,
  'holding a half turned the player ' + r.left + ' rad (left) and ' + r.right + ' rad (right) in '
  + 'three quarters of a second. A half of the screen that does not turn you is not a control.')
 assert(Math.sign(r.left) !== Math.sign(r.right),
  'both halves turn the same way (' + r.left + ' and ' + r.right + ' rad). Left is anticlockwise '
  + 'and right is clockwise - two halves that agree leave you unable to come back.')

 // 4. and both together stand you still
 assert(r.bothSeen, 'holding both halves never registered as both, so the stop was not tested')
 assert(r.held < r.ran / 3,
  'holding both halves still carried the player ' + r.held + ' m against ' + r.ran + ' m running. '
  + 'Both thumbs down is stand still, the same sentence the car\'s halves make.')

 // 5. AND THERE IS NO GUN
 assert.equal(r.fired, 0,
  'the phone fired ' + r.fired + ' shot(s) on foot. There is no shooting in mobile mode at all - '
  + 'not from a half, not from a tap, not from anything on that screen.')
 assert(!r.asked,
  'nothing came out, but the command handed to the player had fire set, so a phone IS asking to '
  + 'shoot and only a cool-down is hiding it. A car has no gun to draw a tracer with either - that '
  + 'is exactly how a tracer-only test passed a mutation in tools/turbo.mjs.')

 assert(/turn/.test(r.hint), 'the hint under the halves says "' + r.hint + '" on foot. It tells a '
  + 'walking player to steer, and a player told to steer looks for a vehicle.')

 // the travel direction must follow the facing
{
 const {turnedFace, turnedPath, moved, faceA, faceB} = r
 assert(moved > 2, 'the walker covered only ' + moved.toFixed(2) + ' m in one of the two runs '
  + 'used to measure WHICH WAY he goes, so the direction of travel is noise and nothing was asserted '
  + 'about it. NOTHING WAS ASSERTED.')
 assert(Math.abs(turnedFace) >= .5, 'holding a half turned the walker by only '
  + turnedFace.toFixed(2) + ' rad, which is too little to tell whether his path turned with him. '
  + 'NOTHING WAS ASSERTED about running in the direction you face.')
 const slip = Math.atan2(Math.sin(turnedPath - turnedFace), Math.cos(turnedPath - turnedFace))
 assert(Math.abs(slip) <= .5, 'the walker does not run in the direction he is facing. Turning him '
  + turnedFace.toFixed(2) + ' rad (from ' + faceA.toFixed(2) + ' to ' + faceB.toFixed(2) + ') swung '
  + 'his actual path by ' + turnedPath.toFixed(2) + ' rad - a mismatch of ' + slip.toFixed(2) + ' rad. '
  + 'At 0 the path did not move at all, which is a phone running down one fixed world direction '
  + 'however the player steers. city/main.js takes the flat-view direction from the HEADING; if it is '
  + 'back to walkWorld(f,r), f and r are pinned at 1 and 0 on touch and the heading is ignored.')
 console.log('on foot, on a phone: turning ' + turnedFace.toFixed(2) + ' rad swung the path '
  + turnedPath.toFixed(2) + ' rad (' + slip.toFixed(2) + ' rad apart, limit 0.5) over '
  + moved.toFixed(1) + ' m of running')
}
console.log('on foot, on a phone: runs ' + r.ran + ' m unaided, the left half turns '
  + r.left.toFixed(2) + ' rad and the right ' + r.right.toFixed(2) + ', both together stop at '
  + r.held + ' m, no pads, and nothing fires or asks to')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
