// THE TURBO SWITCH TURNS THE TURBO OFF - all of it, not just the button.
//
// Robert asked for "a checkbox in the developer settings for boost". A switch is the easiest thing
// in this repo to half-wire: the flag lands in tune.js, the menu draws a tick, and the feature goes
// on working because the one line that reads it was missed. Nothing would say so - the checkbox
// looks right, and a developer menu that lies is worse than no developer menu.
//
// So this flicks it in a running game and watches, rather than reading the code that reads it. Three
// things have to stop, because there are three places the turbo appears and missing any one leaves a
// visible lie on screen:
//   1. the command stops asking for it (city/main.js `boost`)
//   2. the bar stops draining, so a car cannot boost by some other path
//   3. the gauge stops being drawn, and the tip stops offering it - a gauge for something that
//      cannot happen is worse than no gauge
//
// And it checks the switch ON first in the same run, so "nothing boosts" can never pass by way of a
// game where nothing boosts anyway. That is the mistake tools/turbo.mjs made with its on-foot half.
import {open, serve, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 1200, h: 800})
const shut = async () => { await b.close(); srv.close() }
try {
 await sleep(2500)
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 const r = await b.eval(`
  const {g}=__dev
  const road=document.getElementById('road')||document.body
  const pt=(t,btns)=>road.dispatchEvent(new PointerEvent(t,{pointerId:3,button:0,buttons:btns,
   pointerType:'mouse',clientX:innerWidth/2,clientY:innerHeight/2,bubbles:true,isPrimary:true}))
  const F=n=>new Promise(async s=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));s()})
  const q=g.players[0]
  if(!q.car)return {bad:'the player is not in a car'}
  if(!__dev.setSwitch)return {bad:'the dev surface does not expose setSwitch'}
  // get it rolling: the turbo is dead at a standstill by design
  for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}))
  await F(80)
  const gauge=()=>{const u=document.querySelector('.phud u')
   return !!(u&&!u.hidden&&u.classList.contains('turbo'))}
  const run=async()=>{
   const t0=q.car.turbo
   pt('pointermove',0);pt('pointerdown',1)
   let asked=false
   for(let n=0;n<70;n++){await new Promise(r=>requestAnimationFrame(r));if(q.cmd&&q.cmd.boost)asked=true}
   const spent=t0-q.car.turbo
   pt('pointerup',0);await F(20)
   return {spent:+spent.toFixed(3),asked}}
  const on=await run(), barOn=gauge()
  __dev.setSwitch('boost',false);await F(30)
  q.car.turbo=1;await F(10)                       // a full bar, so "spent nothing" means something
  const off=await run(), barOff=gauge()
  __dev.setSwitch('boost',true);await F(10)
  for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}))
  return {on,off,barOn,barOff}
 `, {timeoutMs: 120000})

 if (r.bad) fail(r.bad + ', so nothing about the switch was proved')

 // with it ON, the turbo must actually work - or everything below passes for the wrong reason
 if (!r.on.asked) fail('with the switch ON the command never asked for boost, so this run could '
  + 'not tell a switch that works from a game with no turbo in it')
 if (!(r.on.spent > 0.01)) fail('with the switch ON a held boost spent ' + r.on.spent + ' of the '
  + 'bar - the turbo is not working, so switching it off proves nothing')
 if (!r.barOn) fail('with the switch ON the turbo gauge is not drawn, so its disappearance below '
  + 'would mean nothing')

 // and with it OFF, all three have to stop
 if (r.off.asked) fail('with the switch OFF the command still asked for boost - the checkbox draws '
  + 'a tick and the turbo still fires')
 if (r.off.spent > 0.001) fail('with the switch OFF a held boost still spent ' + r.off.spent
  + ' of the bar, so something other than the command is spending it')
 if (r.barOff) fail('with the switch OFF the turbo gauge is still drawn. A gauge for something that '
  + 'cannot happen is worse than no gauge - it is the screen telling the player a lie.')

 console.log('boost switch: on, a held boost spends ' + r.on.spent + ' of the bar and the gauge is '
  + 'drawn; off, it spends nothing, the command never asks, and the gauge is gone')
 await shut()
} catch (e) {
 console.error(e && e.stack || e)
 await shut()
 process.exit(1)
}
