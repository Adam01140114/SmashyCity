// THE WORLD IS DRAWN ONCE PER ANIMATION FRAME, NOT TWICE.
//
// Beside requestAnimationFrame, city/main.js runs a setInterval as a safety net: some browsers stall
// rAF in a background or occluded window, and a game that freezes there and never comes back is
// worse than one that costs a little. But the test was `now - last >= 29`, where `last` is set by
// every frame whoever draws it - so on a slow device, where rAF itself is slower than 29 ms, the
// interval fired BETWEEN animation frames and drew the whole world again into a buffer the display
// never showed.
//
// Measured on a phone viewport under 6x CPU throttling: 1.74 renders per animation frame, and 1.71
// to 1.96 at around twelve frames a second. A sixth to a quarter of the wall clock spent drawing
// frames nobody sees, precisely where there was least of it to spare - the safety net made the
// slowest machines slower, which is the opposite of what it is for.
//
// IT HAS TO BE MEASURED SLOW. Unthrottled this is 1.00 on any machine, because rAF is faster than
// 29 ms and the interval never fires: a check that ran at full speed would have been green for the
// whole life of the fault. So the throttle is not decoration here, it is the only condition under
// which the question means anything, and the run fails loudly if the throttle did not take.
//
// It counts RENDERS, not frame rates, for the reason at the top of PERFORMANCE.md: a frame rate on
// this Mac at one player is about headroom, not about the game. A ratio of renders to animation
// frames is the same number on any machine.
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const RATE = 6            // CPU throttle: what makes this Mac act like a phone
const SECONDS = 6         // long enough for the ratio to settle, short enough to stay in budget
const CEILING = 1.12      // one render an animation frame, with room for the odd extra at the edges

const {srv, url} = await serve()
const b = await open('about:blank', {w: 844, h: 390})
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }

try {
 // A PHONE BEFORE THE PAGE LOADS. third.js decides about multisampling when the renderer is built,
 // so an override applied to a running game measures a desktop renderer in a phone-shaped window.
 await b.send('Emulation.setDeviceMetricsOverride', {width: 844, height: 390, deviceScaleFactor: 2, mobile: true})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})
 await b.send('Page.navigate', {url: url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now()})
 for (let i = 0; i < 90 && !await b.probe('!!window.SC'); i++) await sleep(900)
 assert(await b.probe('!!window.SC'), 'the game never started')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)

 // Count both halves from inside the page: one wrap on the renderer, one on rAF.
 await b.eval(`
  window.__ct={renders:0,frames:0}
  const r=__dev.third.gl
  if(!r.__wrapped){const real=r.render.bind(r);r.render=(...a)=>{window.__ct.renders++;return real(...a)};r.__wrapped=1}
  const raf=window.requestAnimationFrame.bind(window)
  if(!window.__rafWrapped){window.requestAnimationFrame=cb=>raf(t=>{window.__ct.frames++;return cb(t)});window.__rafWrapped=1}
  return 1`)

 await b.send('Emulation.setCPUThrottlingRate', {rate: RATE})
 await sleep(1200)
 // and the throttle has to have taken, or this is a measurement of a fast machine wearing a label
 const slow = await b.eval(`
  window.__ct.renders=0;window.__ct.frames=0
  const t0=performance.now()
  await new Promise(r=>setTimeout(r,${SECONDS * 1000}))
  return {...window.__ct,ms:performance.now()-t0,q:__dev.city.quality}`)
 await b.send('Emulation.setCPUThrottlingRate', {rate: 1})

 const fps = slow.frames / (slow.ms / 1000)
 assert(slow.frames > 10, 'only ' + slow.frames + ' animation frames in ' + Math.round(slow.ms)
  + ' ms - too few to form a ratio. NOTHING WAS ASSERTED.')
 assert(fps < 40, 'the page ran at ' + fps.toFixed(1) + ' fps under a ' + RATE + 'x CPU throttle, '
  + 'which means the throttle did not take. Unthrottled this question is 1.00 on any machine and '
  + 'this check would be green for the whole life of the fault. NOTHING WAS ASSERTED.')

 const ratio = slow.renders / slow.frames
 assert(ratio <= CEILING,
  'the world was drawn ' + ratio.toFixed(2) + ' times per animation frame at ' + fps.toFixed(1)
  + ' fps (' + slow.renders + ' renders, ' + slow.frames + ' frames in ' + Math.round(slow.ms)
  + ' ms). Everything over 1.00 is a frame drawn into a buffer the display never shows, and it costs '
  + 'most exactly where there is least to spare. city/main.js: the setInterval safety net must watch '
  + 'whether rAF has STOPPED (lastRaf), not whether the last frame was slow - on a slow device every '
  + 'frame is slower than the old 29 ms test, so the net fired between animation frames and drew the '
  + 'world again.')

 console.log('once per frame: at a phone viewport under a ' + RATE + 'x CPU throttle the page ran at '
  + fps.toFixed(1) + ' fps (quality ' + slow.q + ') and drew the world ' + ratio.toFixed(2)
  + ' times per animation frame - ' + slow.renders + ' renders over ' + slow.frames + ' frames. '
  + 'The rAF-stall safety net stayed out of the way.')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
