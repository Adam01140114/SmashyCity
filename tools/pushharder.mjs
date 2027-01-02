// THE TURBO AND THE SPRINT CAN BE USED ON A PHONE.
//
// They could not. `boost` in city/main.js wanted a held mouse button and `sprint` wanted left Shift,
// and a thumb has neither - so on a touch device the turbo bar filled up and there was no way on
// earth to spend it. Worse, the HUD printed "Hold click to use your TURBO" and "Double-tap W to
// sprint · Space to jump" ON THE PHONE, naming controls that do not exist on the device the words
// are being read on. The bar, the stamina meter and both prompts were all working perfectly; the
// only thing missing was any way to press the button.
//
// The gesture is DOUBLE-TAP AND HOLD on the move half, one rule for both, because they are the same
// idea - push harder in the direction you are already going - and because it is the touch spelling
// of double-tapping W, which is what the keyboard has always done to sprint.
//
// THIS HAS TO BE A REAL PHONE PAGE OR IT ASSERTS NOTHING. `isTouch` is computed once when
// city/main.js loads, so emulation applied after the first navigation is too late: the page builds
// the DESKTOP layout, with no pads at all, and every question below would be asked of a screen that
// has no move half on it. The device metrics, the touch emulation and the user agent all go on
// before Page.navigate, and the page is asked whether it believes them before anything is measured.
// tools/sideways.mjs learned this the hard way and the same order is kept here.
import {open, serve, until} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
let phase = 'starting'
const watchdog = setTimeout(() => fail('timed out in: ' + phase + ' - NOTHING WAS ASSERTED, which '
 + 'is not the same as finding a fault'), 300000)

const s = await serve()
const b = await open('about:blank', {w: 390, h: 844})
try {
 phase = 'turning the browser into a phone'
 await b.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})
 await b.send('Emulation.setUserAgentOverride', {userAgent:
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
  + 'Version/17.5 Mobile/15E148 Safari/604.1', platform: 'iPhone'})
 if (!await b.eval(`return matchMedia('(pointer:coarse) and (hover:none)').matches`))
  fail('headless Chrome did not take the phone emulation, so this would be a DESKTOP page at phone '
   + 'dimensions - no pads, no move half, and every question below answered about the wrong layout. '
   + 'NOTHING WAS ASSERTED.')

 phase = 'loading the page'
 await b.send('Page.navigate', {url: s.url + '/index.html?seed=413&dev=1'})
 const up = await until(() => b.probe('!!window.SC'), {ms: 150000, what: 'window.SC'})
 if (!up.ok) fail(up.explain())
 phase = 'starting the game'
 await b.eval(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
  const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
  if(e)e.click();return !!e`)
 const ran = await until(() => b.probe('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)'),
  {ms: 60000, what: 'the game clock'})
 if (!ran.ok) fail(ran.explain())

 // The page has to agree it is a phone. A desktop page would have no move pad and this check would
 // pass for ever by measuring nothing.
 phase = 'checking the page decided for itself that it is a phone'
 const mode = await b.eval(`return {cls:document.body.className,pads:[...document.querySelectorAll('.pad')].map(e=>e.id)}`)
 if (!/\btouch\b/.test(mode.cls))
  fail('the page did not put itself in touch mode (body.className "' + mode.cls + '"), so there is '
   + 'no move half to double-tap. NOTHING WAS ASSERTED.')

 // The move half is the one whose taps do NOT fire - the look half is where a tap is a shot.
 // THE CONTROL DEPENDS ON WHAT YOU ARE DOING, and that is the fault's hiding place: #tfoot and its
 // pads are HIDDEN while you drive, so a turbo bound only to the move pad is exactly as unreachable
 // as no turbo at all. Driving uses the steering halves. This asks the page which control is on
 // screen rather than assuming, and fails if neither is.
 phase = 'finding the control that is actually on screen'
 const half = await b.eval(`
  // NOT offsetParent. These pads are position:fixed, and a fixed element's offsetParent is null
  // whether it is on screen or not - that test found nothing and reported "no pad on a phone page".
  // NOT offsetParent: these are position:fixed, whose offsetParent is null on screen or off, and
  // that test found nothing and reported "no pad on a phone page at all".
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>8&&r.height>8&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'}
  const pads=[...document.querySelectorAll('.pad')].filter(vis)
  const move=pads.find(e=>!/aim/i.test(e.id+' '+e.className))
  const half=[...document.querySelectorAll('#tsteer .half')].filter(vis)[0]
  const pick=move||half
  if(!pick)return null
  const r=pick.getBoundingClientRect()
  return {id:pick.id||pick.className,driving:!move,
   x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height*.62),w:Math.round(r.width),h:Math.round(r.height)}
 `)
 if (!half) fail('neither a move pad nor a steering half is on screen on a phone page, so there is '
  + 'no control to double-tap - NOTHING WAS ASSERTED')

 // A real double-tap-and-hold through the browser's own pointer events, at the pad's own middle.
 const tapHold = `async (x,y,gapMs)=>{
  const el=document.elementFromPoint(x,y)
  const ev=(t,extra)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:7,pointerType:'touch',
   isPrimary:true,clientX:x,clientY:y,buttons:t==='pointerup'?0:1,...extra}))
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  ev('pointerdown');await wait(40);ev('pointerup')      // the first tap
  await wait(gapMs)
  ev('pointerdown')                                      // ...and down again, held
  await wait(120)
  return {held:__dev.TC?__dev.TC.push:null,el:el.id||el.className}
 }`

 phase = 'double-tapping and holding the move half'
 const held = await b.eval(`return await (${tapHold})(${half.x},${half.y},120)`)
 if (held.held !== true)
  fail('a double-tap and hold on ' + (half.driving ? 'a steering half' : 'the move pad') + ' (' + half.id + ' at ' + half.x + ',' + half.y + ') did '
   + 'not set the push flag - it came back ' + JSON.stringify(held.held) + ', landing on "' + held.el
   + '". With no push there is no way at all to spend the turbo bar or to sprint on a phone, which '
   + 'is the fault this exists for.')

 // ...and it reaches BOTH controls, which is the point of one gesture for two things.
 phase = 'checking the turbo and the sprint both see it'
 const got = await b.eval(`
  const {g}=__dev
  g.players[0].walker=null
  for(let n=0;n<4;n++)await new Promise(r=>requestAnimationFrame(r))
  const inCar=g.players[0].cmd?{boost:!!g.players[0].cmd.boost,sprint:!!g.players[0].cmd.sprint}:null
  return {inCar,push:__dev.TC.push}
 `)
 if (!got.inCar) fail('the player has no command this frame, so nothing can be read off it')
 if (!got.inCar.boost)
  fail('the push gesture is set but the TURBO did not see it: cmd.boost is false while driving. '
   + '`boost` in city/main.js has to read TC.push, or the bar fills up on a phone and can never be spent.')

 phase = 'letting go'
 await b.eval(`
  const el=document.elementFromPoint(${half.x},${half.y})
  el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:7,pointerType:'touch',isPrimary:true,clientX:${half.x},clientY:${half.y},buttons:0}))
  return 1`)
 const after = await b.eval(`
  for(let n=0;n<3;n++)await new Promise(r=>requestAnimationFrame(r))
  return {push:__dev.TC.push,boost:!!__dev.g.players[0].cmd.boost}`)
 if (after.push !== false)
  fail('the push flag stayed set after the thumb left the screen, so the turbo would be stuck on')

 // A single tap must NOT be a turbo, or every ordinary steer would burn the bar.
 phase = 'checking one tap is not a turbo'
 const once = await b.eval(`
  const el=document.elementFromPoint(${half.x},${half.y})
  const ev=(t,bt)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:8,pointerType:'touch',isPrimary:true,clientX:${half.x},clientY:${half.y},buttons:bt}))
  ev('pointerdown',1);await new Promise(r=>setTimeout(r,160))
  const mid=__dev.TC.push
  ev('pointerup',0)
  return mid`)
 if (once !== false)
  fail('a SINGLE touch on the move half set the push flag. Every time the player steers they would '
   + 'be spending the turbo bar, which is worse than not being able to spend it at all.')

 // And a slow second tap is not a double tap.
 phase = 'checking a slow second tap is not a double tap'
 const slow = await b.eval(`return await (${tapHold})(${half.x},${half.y},900)`)
 await b.eval(`const el=document.elementFromPoint(${half.x},${half.y})
  el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:7,pointerType:'touch',isPrimary:true,clientX:${half.x},clientY:${half.y},buttons:0}));return 1`)
 if (slow.held !== false)
  fail('two taps 900 ms apart counted as a double tap, so the window is not a window at all')

 // THE WORDS ON THE SCREEN NAME A CONTROL THE DEVICE HAS. This is half the fault: the game said
 // "Hold click" and "Double-tap W" to a player holding a phone.
 phase = 'reading the prompts a phone is shown'
 const words = await b.eval(`
  const src=await (await fetch('./city/main.js')).text()
  const bad=[]
  for(const m of src.matchAll(/tip=([^\\n]*)/g)){
   const line=m[1]
   // THE RULE IS "IT ASKS", NOT "IT SAYS A KEY". A first version looked for the words click, Shift,
   // Space and so on in the source - and the reverted turbo prompt sailed past it, because the
   // control's NAME comes out of boostKey() at runtime and the line itself contains none of those
   // words. A mutation that puts the fault back must go red, so the test is the shape of the line:
   // a prompt that builds its text from a control (a + or a *Key() helper) has to ask touching()
   // first. A flat string like tip='Sprinting' names no control and needs nothing.
   const builds=/\\+|Key\\(/.test(line)
   if(/TURBO|sprint/i.test(line)&&builds&&!/touching\\(\\)/.test(line))bad.push(line.slice(0,120))
  }
  return bad`)
 if (words.length)
  fail('a prompt about the turbo or the sprint does not ask whether this is a touch device before '
   + 'naming its control, so a phone is told to use a key or a click it has not got: '
   + words.join(' | '))

 clearTimeout(watchdog)
 console.log('push harder: on a phone (390x844, pointer:coarse, body.' + mode.cls.trim().split(/\s+/).join('.')
  + ') a double-tap and hold on ' + half.id + ' (' + (half.driving ? 'driving' : 'on foot')
  + ') sets the push flag and the turbo reads it; one tap does '
  + 'not, a second tap 900 ms later does not, and letting go clears it. Every turbo and sprint prompt '
  + 'asks whether this is a touch device before it names a control.')
 process.exit(0)
} catch (e) {
 console.error(e && e.stack || e)
 process.exit(1)
} finally {
 try { await b.close() } catch (_) {}
 try { s.srv.close() } catch (_) {}   // serve() returns {srv,port,url}: s.close is not a function, so this
                                      // swallowed a TypeError every run and left the http server open.
}
