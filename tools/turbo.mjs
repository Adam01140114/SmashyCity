// Every car has a turbo: a bar you spend and earn back.
//
// Held forward while you are moving, it empties over about four seconds and gives you a quarter again
// of top speed; off the throttle it fills back over about fourteen. The gap between those two numbers
// is the whole feel of it - a burst you have to earn, not a button you hold.
//
// This drives a real car through the real physics rather than reading the constants, because a bar
// that counts down correctly while the car goes no faster is not a turbo.
import {car,move,autos,TURBO_DRAIN,TURBO_FILL} from '../city/physics.js'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const H=1/120
const run=(a,cmd,secs)=>{for(let i=0;i<secs/H;i++)move(a,cmd,'road',H)}
const FLAT={turn:0,gas:1,brake:0}

// --- every car model carries one -----------------------------------------------------------------
let checked=0
for(const model of Object.keys(autos)){
 const a=car(1,'player',model,0,0,0,0)
 if(a.turbo!==1)fail('a fresh '+model+' starts with turbo '+a.turbo+', not a full bar')
 if(a.boost!==0)fail('a fresh '+model+' starts already boosting')
 checked++
}
if(checked<10)fail('only '+checked+' models checked - autos did not load properly')

// --- it empties, and roughly when it should -------------------------------------------------------
const a=car(1,'player','sedan',0,0,0,20)
run(a,{...FLAT,boost:true},TURBO_DRAIN+.6)
if(a.turbo>.02)fail('after a full drain the bar still reads '+a.turbo.toFixed(2))
// and it should not have emptied far too early either
const b=car(2,'player','sedan',0,0,0,20)
run(b,{...FLAT,boost:true},TURBO_DRAIN*.5)
if(b.turbo<.3||b.turbo>.7)fail('half way through the drain the bar reads '+b.turbo.toFixed(2)+', not about half')

// --- it fills back, slower ------------------------------------------------------------------------
run(a,{...FLAT,boost:false},TURBO_FILL*.5)
if(a.turbo<.3||a.turbo>.7)fail('half way through the refill the bar reads '+a.turbo.toFixed(2))
if(!(TURBO_FILL>TURBO_DRAIN*1.5))fail('the bar fills in '+TURBO_FILL+'s and empties in '+TURBO_DRAIN
 +'s: earning it back has to cost more than spending it')
if(TURBO_DRAIN!==10||TURBO_FILL!==20)fail('the timings are '+TURBO_DRAIN+'s and '+TURBO_FILL+'s; Robert '
 +'asked for ten seconds of boost and twenty to refill, and the gauge reads 0-10 off the drain')

// --- and it ACTUALLY makes the car faster ---------------------------------------------------------
const plain=car(3,'player','sedan',0,0,0,20),fast=car(4,'player','sedan',0,0,0,20)
run(plain,{...FLAT,boost:false},3.2)
run(fast,{...FLAT,boost:true},3.2)
const gain=fast.v-plain.v
if(gain<2)fail('boosting for 3.2 s gained only '+gain.toFixed(1)+' m/s - the bar drains but the car does not move')
if(fast.boost<.8)fail('after 3.2 s of holding it, boost is only '+fast.boost.toFixed(2))

// --- it will not light at a standstill, or re-light on fumes ---------------------------------------
const still=car(5,'player','sedan',0,0,0,0)
run(still,{turn:0,gas:0,brake:1,boost:true},1)
if(still.boost>.05)fail('the turbo lights while the car is stopped')
const fumes=car(6,'player','sedan',0,0,0,20)
run(fumes,{...FLAT,boost:true},TURBO_DRAIN+.5)     // empty it
run(fumes,{...FLAT,boost:false},1.2)               // a little back: about 9%
run(fumes,{...FLAT,boost:true},.3)
if(fumes.boost>.3)fail('the turbo re-lights on '+(fumes.turbo*100).toFixed(0)+'% of a bar, so it stutters when empty')

// --- AND THE CONTROL IS DRIVEN, NOT GREPPED ----------------------------------------------------
//
// This block used to read city/main.js and match the SPELLING of two expressions. One of them,
// `let fire=...mouse.fire&&walking`, became `mouse.fire&&(walking||airborne)` the day Robert said
// "i tried shooting while flying the plane and it doesnt work" - a fix he asked for, which left the
// behaviour exactly right and the regex exactly wrong. So this check sat red on correct code and
// said "a held click still shoots while driving", which was not true of the game at any point.
//
// It is the fifth time today a check has been pinned to how a line is written rather than to what
// it has to be true of; AGENTS.md carries the rule. The file's own header already says it drives a
// real car "rather than reading the constants" - now the controls do too. The three things that
// have to be true, asked of the running game:
//   a held click in a car on the ground BOOSTS and does not shoot
//   a held click on foot SHOOTS
//   driving forward without clicking does not boost (a boost you cannot help is not a boost)
import {open, serve, sleep} from './cdp.mjs'
const {srv, url} = await serve()
const page = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 1200, h: 800})
const shut = async () => { await page.close(); srv.close() }
try {
 // Start the game the way every other browser check here does - the crew screen's own button. A
 // page that has loaded is not a page that is PLAYING: g.running stays false until this is clicked,
 // the frame loop never hands a command to a car, and a control test on it proves nothing at all.
 await sleep(2500)
 await page.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 const ctl = await page.eval(`
  const {g}=__dev
  const road=document.getElementById('road')||document.body
  const pt=(t,btns)=>road.dispatchEvent(new PointerEvent(t,{pointerId:3,button:0,buttons:btns,pointerType:'mouse',
   clientX:innerWidth/2,clientY:innerHeight/2,bubbles:true,isPrimary:true}))
  const q=g.players[0]
  const tracers=()=>(g.fx||[]).filter(f=>f.tracer).length
  const frames=n=>new Promise(async res=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));res()})
  if(!q.car)return {bad:'the player is not in a car at the start'}
  // DRIVE FORWARD WITHOUT TOUCHING THE BUTTON, and the bar must not move.
  const t0=q.car.turbo
  for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}))
  await frames(90)
  const coastTurbo=q.car.turbo, coastBoost=q.car.boost
  // NOW HOLD THE CLICK: the bar has to start going down, and nothing may be fired.
  pt('pointermove',0); pt('pointerdown',1)
  const before=tracers()
  await frames(90)
  // READ THE COMMAND, not the tracers. A car has no gun of its own to draw one with, so counting
  // tracers here cannot tell a car that is firing from a car that is not - mutating the gate out of
  // main.js passes a tracer test and changes nothing on screen. q.cmd is the command the frame
  // actually handed the car (city/game.js builds it), and it carries both flags, so it answers the
  // question this check is named after: does ONE button do two things at once.
  let sawFire=false,sawBoost=false
  for(let n=0;n<30;n++){
   await new Promise(r=>requestAnimationFrame(r))
   if(q.cmd){if(q.cmd.fire)sawFire=true;if(q.cmd.boost)sawBoost=true}
  }
  const heldTurbo=q.car.turbo, heldBoost=q.car.boost, firedInCar=tracers()-before
  pt('pointerup',0)
  for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}))
  await frames(10)
  return {t0,coastTurbo,coastBoost,heldTurbo,heldBoost,firedInCar,sawFire,sawBoost,why:{speed:q.car.v||q.car.speed,sawFire,sawBoost,gas:q.cmd&&q.cmd.gas,inCar:!!q.car}}
 `, {timeoutMs: 120000})
 if (ctl.bad) fail(ctl.bad + ', so nothing about the turbo was proved')
 if (!(ctl.coastTurbo >= ctl.t0 - 1e-6))
  fail('driving forward without touching the button spent ' + (ctl.t0 - ctl.coastTurbo).toFixed(3)
   + ' of the bar - the turbo is back on the throttle, and a boost you cannot help triggering is '
   + 'not a boost')
 if (!(ctl.heldBoost > 0 || ctl.heldTurbo < ctl.coastTurbo - 1e-6))
  fail('holding the click in a car did nothing: boost ' + ctl.heldBoost + ', bar ' + ctl.coastTurbo
   + ' -> ' + ctl.heldTurbo + '. The turbo has no button. Where it got to: ' + JSON.stringify(ctl.why))
 if (ctl.sawFire)
  fail('a held click set BOTH fire and boost on the command handed to the car, so one button boosts '
   + 'and shoots at the same time. Q and RB are the gun in a car; the click is the turbo.')
 if (!ctl.sawBoost)
  fail('a held click never set boost on the command handed to the car')
 if (ctl.firedInCar !== 0)
  fail('a held click drew ' + ctl.firedInCar + ' tracer(s) while driving')
 // and the same button on foot IS the gun - otherwise "it does not shoot in a car" is satisfied by
 // a game that never shoots at all
 const onFoot = await page.eval(`
  const {g}=__dev
  const road=document.getElementById('road')||document.body
  const pt=(t,btns)=>road.dispatchEvent(new PointerEvent(t,{pointerId:4,button:0,buttons:btns,pointerType:'mouse',
   clientX:innerWidth/2,clientY:innerHeight/2,bubbles:true,isPrimary:true}))
  const frames=n=>new Promise(async res=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));res()})
  // AND DO IT SOMEWHERE QUIET. This half was intermittent - it passed alone and failed in a batch -
  // because where the walker lands when he steps out is not a property of the controls: a passing
  // car clips him, he goes down, and a walker who is down does not fire. tools/footturn.mjs had the
  // same flake for the same reason, and a flaky check is worse than a failing one.
  //
  // It goes here, WHILE STILL IN THE CAR, because __dev.go() moves the car - calling it on foot
  // later made this fail every time instead of sometimes, which is at least an honest wrong.
  // A SPOT FOUND, NOT WRITTEN DOWN. This named 1464,434 - open grass beside the Old town shops -
  // and that is a world fact living in a check: the night the alleys were widened and the country
  // re-laid, that spot became the inside of a building. tools/footturn.mjs failed on it and reported
  // the game broken. It asks the world for somewhere open every run instead.
  {const q=(()=>{const {g}=__dev,B=48,c=g.players[0].car||g.players[0].walker
  for(let r=1;r<14;r++)for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue
   const x=c.x+dx*B,y=c.y+dy*B
   g.world.stream&&g.world.stream(x,y,0)
   const s2=g.world.surface(x,y)
   if(s2!=='grass'&&s2!=='sand')continue   // never a road: a road has traffic on it
   const bb=g.world.at(x,y)
   if(!bb||!bb.items)continue
   if(bb.items.some(o=>o.block&&Math.hypot(o.x-x,o.y-y)<12))continue
   return [x,y]
  }
  return null})();if(q)__dev.go(q[0],q[1])}
  await new Promise(r=>setTimeout(r,1400))
  // STOP THE CAR BEFORE GETTING OUT. Stepping out at 33 m/s knocks the walker down, and a walker
  // that is down does not fire - so this half would report "the click does not shoot on foot" about
  // a player who was lying in the road.
  for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))
  for(let n=0;n<260&&(g.players[0].car&&Math.abs(g.players[0].car.v||0)>1);n++)await new Promise(r=>requestAnimationFrame(r))
  for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true}))
  await frames(30)
  for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}))
  await sleepish(260)
  for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}))
  await frames(120)
  const w=g.players[0].walker
  if(!w||g.players[0].car)return {bad:'could not get out of the car'}
  if(w.swim||w.down)return {bad:w.swim?'the walker is swimming':'the walker is down'}
  // AND STAND WHERE A CLICK IS A SHOT. A click next to something is an INTERACT - so clicking right
  // beside the car you just stepped out of gets you back IN, and this half reports "the click does
  // not shoot on foot" about a player sitting in a driving seat. #enter0 is hidden exactly when
  // there is nothing to interact with: the same answer main.js uses to decide, so the two cannot
  // disagree. tools/lookstick.mjs hit this the same way and the same hour.
  const clearOf=()=>{const e=document.getElementById('enter0')
   return !!(g.players[0].walker&&!g.players[0].car&&e&&e.hidden)}
  for(let tries=0;!clearOf()&&tries<14;tries++){
   if(g.players[0].car){
    for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}))
    await new Promise(r=>setTimeout(r,260))
    for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}))
    await frames(60);continue
   }
   for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}))
   await frames(45)
   for(const tgt of [window,document])tgt.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}))
   await frames(10)
  }
  const w2=g.players[0].walker
  for(let n=0;n<240&&w2&&(w2.down||w2.swim);n++)await new Promise(r=>requestAnimationFrame(r))
  if(w2&&w2.down)return {bad:'the walker is still down after 4 s'}
  if(!clearOf())return {bad:'could not get clear of a thing to interact with'}
  if(w2.swim||w2.down)return {bad:w2.swim?'the walker is swimming':'the walker is down'}
  // Read the COMMAND here too, not the tracer. On foot a shot can be swallowed by the gun's
  // cool-down or by the first click going to pointer lock, so counting tracers makes this half
  // flaky - it passed, then failed, then passed on identical code, which is worse than no test.
  // cmd.fire is what the click is actually asking for, which is the thing being tested.
  const before=(g.fx||[]).filter(f=>f.tracer).length
  pt('pointermove',0); pt('pointerdown',1)
  let askedFire=false
  for(let n=0;n<80;n++){await new Promise(r=>requestAnimationFrame(r))
   if(g.players[0].cmd&&g.players[0].cmd.fire)askedFire=true}
  const fired=(g.fx||[]).filter(f=>f.tracer).length-before
  pt('pointerup',0)
  return {fired,askedFire}
 `.replace('sleepish(260)','new Promise(r=>setTimeout(r,260))'), {timeoutMs: 120000})
 if (onFoot.bad) fail(onFoot.bad + ', so the on-foot half proved nothing')
 if (!onFoot.askedFire)
  fail('a held click on foot never set fire on the command either, so "it does not shoot in a car" '
   + 'is being satisfied by a click that is not the gun anywhere')
 await shut()
 var CONTROL = 'held click: boosts in a car (bar ' + ctl.coastTurbo.toFixed(2) + ' -> '
  + ctl.heldTurbo.toFixed(2) + ') and fires none, asks to fire on foot (' + onFoot.fired + ' tracer(s) drawn), '
  + 'and the throttle alone spends nothing'
} catch (e) {
 console.error(e && e.stack || e)
 await shut()
 process.exit(1)
}

console.log(CONTROL)
console.log('turbo: '+checked+' models all start full · empties in '+TURBO_DRAIN+'s, fills in '+TURBO_FILL
 +'s · 3.2 s of boost is worth +'+gain.toFixed(1)+' m/s ('+(gain*2.237).toFixed(0)+' mph) · dead at a '
 +'standstill, no re-light on fumes')
