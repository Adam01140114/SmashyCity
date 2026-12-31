// THE FRAME IS A BUDGET, AND THIS IS THE LINE UNDER IT.
//
// Robert, 31 December: "Also ensure it still runs at a smooth 60fps at all times. Right now I'm
// experiencing some game lag especially at the start." Several agents add features to this game at
// once and every one of them costs frames. `tools/boxbudget.mjs` holds what the world DRAWS, in
// boxes; `tools/drawbudget.mjs` holds what one render HANDS THE GPU, in bytes; `tools/onceperframe.mjs`
// holds how many times a frame is drawn. Nothing held what a frame COSTS, or that the first frame a
// player sees is not the frame that builds the world they are standing in. This does.
//
// WHY IT IS NOT A FRAME-RATE CHECK, which is the first thing anybody would reach for. The top of
// PERFORMANCE.md is the record of a world getting several times dearer to generate while the frame
// rate read 59.9 throughout: on this Mac at one player there is more machine than there is game, so a
// frame rate here is a statement about headroom. And the other way round is worse - measured tonight
// with three other agents running, the SAME build at a 6x CPU throttle read 3.7, 6.7, 4.3 and 29.9
// frames a second in four runs of one configuration. A check pinned to that would be a coin toss.
//
// So every assertion here is one of two kinds, and both are the same number on a busy Mac, a quiet
// one and a phone:
//
//   * a COUNT of work - chunk meshes that exist, meshes still missing. A property of the world.
//   * a RATIO of two measurements taken microseconds apart in the same page - a rebuild against the
//     same rebuild done cold, a frame's drawing against a fixed arithmetic loop. Whatever share of
//     the Mac the process was getting divides out of a ratio; it does not divide out of a millisecond.
//
// Run: node tools/framebudget.mjs   (about a minute; no throttle - none of these questions need one)
import assert from 'node:assert/strict'
import os from 'node:os'
import {open, serve, sleep, until} from './cdp.mjs'

// ---- the lines, and where each number came from --------------------------------------------------
const HANDOVER_MS = 9000   // the loading screen must lift. Measured 0.43-0.72 s at full speed and
                           // 1.4-2.0 s under a 6x CPU throttle on a Mac at load 10-28.
const MESHES_MIN  = 11     // chunk meshes standing when it lifts. Measured 15; the start screen alone
                           // draws 10, so anything at or under that is a warm-up that did nothing.
const FAR_RATIO   = 0.28   // a 200 m-shifted relief rebuild against a cold one, same place, same page.
                           // Measured 0.15-0.17 over three runs - the shifted one resamples an eighth
                           // of the grid. The ceiling was 0.45 first and that was a check that could
                           // not fail: taking the HEIGHT reuse out on purpose moved it only to 0.39,
                           // because the colour reuse still carried half of it. 0.28 is 1.75x the
                           // healthy figure and well under the mutation.
const DRAW_RATIO  = 2.0    // milliseconds in third.drive per frame, per millisecond of the page's own
                           // arithmetic probe, parked at Old town. Dimensionless, so it is the same
                           // figure on a busy Mac and a quiet one. Measured 0.7, 0.8, 0.9 over three
                           // runs (2.0-2.5 ms of drawing against a 2.6-3.3 ms probe); the ceiling is
                           // a bit over twice that, so ordinary drift passes and a doubling of the
                           // drawing half does not. Five milliseconds of arithmetic added to drive()
                           // on purpose reads 4.1.
const SEED = 413
const AT = [648, 408]      // Old town: the densest chunk in the world lives near here (PERFORMANCE.md)

let phase = 'starting up'
const watchdog = setTimeout(() => {
 console.error('FAIL: gave up after 12 minutes while ' + phase + '. NOTHING WAS ASSERTED - read this '
  + 'as "could not run", not as a fault in the game.')
 process.exit(1)
}, 12 * 60 * 1000)
watchdog.unref?.()

const {srv, url} = await serve()
const b = await open('about:blank', {w: 844, h: 390})
const done = async code => { await b.close(); srv.close(); clearTimeout(watchdog); if (code) process.exit(code) }

try {
 // A PHONE BEFORE THE PAGE LOADS. city/third.js decides whether to ask for multisampling when the
 // renderer is constructed, which is during page load, and city/main.js reads the pointer once at
 // module load: an override applied to a running game measures a desktop build in a phone-shaped
 // window. (PERFORMANCE.md, "Twelve frames a second on a phone", trap 1.)
 phase = 'setting the phone viewport'
 await b.send('Emulation.setDeviceMetricsOverride', {width: 844, height: 390, deviceScaleFactor: 2, mobile: true})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5}).catch(() => {})
 phase = 'loading the game'
 await b.send('Page.navigate', {url: url + '/index.html?seed=' + SEED + '&dev=1&nocloud=1&cb=' + Date.now()})
 const up = await until(() => b.probe('!!window.SC'), {ms: 150000, what: 'window.SC'})
 assert(up.ok, (up.ok ? '' : up.explain()) + ' The game never started. NOTHING WAS ASSERTED.')
 await sleep(1200)

 // ============ 1. THE GAME HANDS OVER BUILT =======================================================
 //
 // Clicking Play used to hand the first frame a district with no chunk meshes in it, so that one
 // frame built every mesh inside the view's reach, built the distant relief, constructed the
 // street-life batch and compiled the shaders - and then the frame clock handed the simulation the
 // quarter of a second it had just spent, which is thirty steps of physics, in the same frame.
 // Measured on a phone viewport driving away from the start: the worst frame of twenty seconds was
 // in SECOND ZERO at every CPU speed tried, this Mac at full tilt included.
 //
 // `city/main.js warmUp()` now holds the loading screen and calls the ordinary frame with the clock
 // stopped until `third.unbuilt()` says the band this view builds is complete. This asserts the
 // handover, counted at the exact frame the screen lifts - before one displayed frame has run.
 phase = 'clicking Play and watching the handover'
 const hand = await b.eval(`
  const th=window.__dev.third
  let builds=0
  const real=th.chunk.bind(th);th.chunk=x=>{builds++;return real(x)}
  const r=await new Promise(res=>{
   let clicked=false,clickAt=0,n=0
   const tick=now=>{
    if(!clicked){clicked=true;clickAt=now
     const el=document.getElementById('crewGo');if(el)el.click();else if(window.SC.crewGo)window.SC.crewGo()
     requestAnimationFrame(tick);return}
    if(document.body.classList.contains('warming')&&now-clickAt<${HANDOVER_MS}){requestAnimationFrame(tick);return}
    res({held:+(now-clickAt).toFixed(0),warming:document.body.classList.contains('warming'),
     unbuilt:th.unbuilt?th.unbuilt(window.__dev.g):-1,
     meshes:th.chunks?th.chunks.size:-1,builds,warmed:n})}
   requestAnimationFrame(tick)})
  th.chunk=real
  return r`)
 console.log('handover: the loading screen lifted after ' + hand.held + ' ms with ' + hand.meshes
  + ' chunk meshes standing (' + hand.builds + ' built behind it), ' + hand.unbuilt + ' still missing')
 assert(!hand.warming, 'the loading screen was still up ' + HANDOVER_MS + ' ms after Play. A screen '
  + 'that never lifts is worse than a stutter: city/main.js warmUp() is bounded by WARM_FRAMES and '
  + 'WARM_MS as well as by the count it waits for, and one of those bounds has gone.')
 assert(hand.unbuilt !== -1, 'city/third.js has no unbuilt() - nothing can tell the warm-up when the '
  + 'world round the start is built, so there is no warm-up at all. NOTHING ELSE WAS ASSERTED.')
 assert(hand.unbuilt === 0, 'the game handed over with ' + hand.unbuilt + ' chunk meshes still to '
  + 'build inside the band this view builds, so THE FIRST FRAME THE PLAYER SEES IS THE FRAME THAT '
  + 'BUILDS THE DISTRICT. That is the hitch Robert reported as "lag especially at the start" and it '
  + 'was in second zero at every CPU speed measured. city/main.js: warmUp() must be called from '
  + 'launch() and warmStep() must run until third.unbuilt(g) reads 0. Ask unbuilt() with a focus of '
  + 'your own and you are asking a different question - see the note beside reachR in city/third.js.')
 assert(hand.meshes >= MESHES_MIN, 'only ' + hand.meshes + ' chunk meshes stood when the game was '
  + 'handed over, and the start screen alone draws about 10 - so the warm-up built nothing. Expected '
  + 'at least ' + MESHES_MIN + '.')

 // ============ 2. THE DISTANT RELIEF REBUILDS ON WHAT HAS MOVED, NOT ON ALL OF IT ==================
 //
 // `third.far()` lays a 81x81 relief over the land past the chunks, recentred every 200 m, and a
 // rebuild is the largest single hitch left in the drawing half: measured at 155 ms in the one frame
 // that rebuilds, on a phone viewport under a 6x CPU throttle, which at 20 m/s is every ten seconds.
 // Nineteen twentieths of that is height() - the grid of 6,561 samples - and the only thing standing
 // between the game and paying all of it every time is that the samples the grid already holds are
 // reused when it follows the car. So:
 //
 //   * a shifted rebuild must cost a fraction of a cold one (the heights are reused), and
 //   * it must produce THE SAME RELIEF a cold rebuild of that place produces, to the last bit - the
 //     colours, the cover depths and the shading, not only the heights. The shading is the one thing
 //     that may NOT be reused: it reads the four neighbours through a clamp, so a point on the old
 //     grid's border was lit against a copy of itself where the new grid gives it real ground.
 //
 // Both are read in ONE page, alternating, so the ratio is a ratio of two measurements microseconds
 // apart and how busy this Mac is divides out of it.
 phase = 'measuring the distant relief'
 const ran = await until(() => b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
  {ms: 120000, what: 'the game clock'})
 assert(ran.ok, (ran.ok ? '' : ran.explain()) + ' A paused game measures perfectly and tells you nothing.')
 await sleep(1500)
 const relief = await b.eval(`
  const th=window.__dev.third,g=window.__dev.g,vi=0
  if(!th.farM||!th.farM[vi])th.far(g,0,0,vi)
  // A COLD rebuild on demand: far() reuses whatever the mesh holds unless the seed it was built for
  // has changed, so saying it was built for another seed is how you ask for one from nothing.
  const bust=()=>{th.farM[vi].userData.seed=-1}
  const grab=()=>{const G=th.farM[vi].geometry,P=G.getAttribute('position').array,C=G.getAttribute('color').array
   const h=a=>{let s=0;for(let i=0;i<a.length;i++)s=(s*31+Math.round(a[i]*1e6))>>>0;return s}
   return {n:P.length,ph:h(P),ch:h(C),idx:G.index?G.index.count:0}}
  const cold=[],warm=[],same=[]
  let X=4000,Y=2600
  for(let i=0;i<7;i++){
   X+=1600                                   // somewhere new each pass, so nothing is already there
   bust();let t=performance.now();th.far(g,X,Y,vi);cold.push(performance.now()-t)
   t=performance.now();th.far(g,X+208,Y,vi);warm.push(performance.now()-t)
   const shifted=grab()
   bust();th.far(g,X+208,Y,vi)               // the very same place, built from nothing
   const fresh=grab()
   same.push(shifted.n===fresh.n&&shifted.ph===fresh.ph&&shifted.ch===fresh.ch&&shifted.idx===fresh.idx)
  }
  const med=a=>{const q=a.slice().sort((u,v)=>u-v);return q[Math.floor(q.length/2)]}
  return {cold:med(cold),warm:med(warm),same:same.filter(Boolean).length,n:same.length,
   colds:cold.map(x=>+x.toFixed(1)),warms:warm.map(x=>+x.toFixed(1))}`)
 const ratio = relief.warm / relief.cold
 console.log('relief:   cold rebuild ' + relief.cold.toFixed(1) + ' ms, shifted 200 m '
  + relief.warm.toFixed(1) + ' ms - ' + (ratio * 100).toFixed(0) + '% of a cold one; '
  + relief.same + ' of ' + relief.n + ' shifted rebuilds identical to a cold one')
 assert(relief.same === relief.n, (relief.n - relief.same) + ' of ' + relief.n + ' rebuilds that '
  + 'FOLLOWED the car produced a different relief from a cold rebuild of the same place. The samples '
  + 'a grid keeps when it moves are a pure function of (seed, x, y) and must come out bit for bit '
  + 'what recomputing them gives: city/third.js far() keeps heights, the colour before the light and '
  + 'the cover depth, and works the SHADING out every time because that one reads neighbours through '
  + 'a clamp. Keeping a post-shading colour, or keeping the colour in a Float32Array so the product '
  + 'rounds twice where it used to round once, both show up here.')
 assert(ratio <= FAR_RATIO, 'a relief rebuild that followed the car cost ' + (ratio * 100).toFixed(0)
  + '% of a cold one (' + relief.warm.toFixed(1) + ' against ' + relief.cold.toFixed(1) + ' ms, medians '
  + 'of ' + relief.n + ' alternating passes in one page). It should be about a sixth: a 200 m step '
  + 'across a 1,280 m grid replaces an eighth of the samples, and the rest - their heights, the kind '
  + 'of ground they are, the colour before the light and the cover depth - are already there. '
  + 'Something has stopped far() reusing them, and that turns one hitch every 200 m into a hitch six '
  + 'times the size. cold ' + JSON.stringify(relief.colds) + ' shifted ' + JSON.stringify(relief.warms))

 // ============ 3. WHAT ONE FRAME'S DRAWING COSTS, IN UNITS OF WORK =================================
 //
 // third.drive() is the whole drawing half of a frame: the chunk-mesh budget, the street-life sweep,
 // the distant relief, the marks, the cars, the camera and the render. Measured parked at Old town on
 // a phone viewport it is the number three agents adding features tonight can quietly spend.
 //
 // It is divided by a fixed arithmetic loop timed in the same page in the same second, so the figure
 // is "how much work this is, in units of work" and the share of the Mac this process was getting
 // cancels. PERFORMANCE.md, "Measuring anything at all on a machine running sixteen agents": raw
 // milliseconds from two runs an hour apart are not comparable here; ratios are.
 //
 // PARKED, and that is not laziness. Twelve seconds of held throttle carries the car far enough to be
 // in another district, and a before and an after taken in two different places is not a comparison
 // (PERFORMANCE.md trap 3). The car is put back each frame; the traffic, the clock, the streaming and
 // the camera are left alone.
 phase = 'teleporting to ' + AT
 let stood = false
 for (let t = 1; t <= 3 && !stood; t++) {
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
  await b.eval(`window.__dev.go(${AT[0]},${AT[1]});window.__dev.g.world.stream(${AT[0]},${AT[1]},3);return 1`)
  await sleep(1600)
  const p = await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
  if (Math.hypot(p[0] - AT[0], p[1] - AT[1]) <= 12) stood = true
 }
 assert(stood, 'the teleport never took - this would have measured somewhere else. NOTHING WAS ASSERTED about the frame.')
 await sleep(2000)
 phase = 'measuring the drawing half'
 const draw = await b.eval(`
  const d=window.__dev,th=d.third,g=d.g
  const probe=()=>{let s=0;const t=performance.now();for(let i=0;i<400000;i++)s+=Math.sqrt(i)%7;return performance.now()-t}
  const real=th.drive.bind(th);const ms=[]
  th.drive=(...a)=>{const t=performance.now();const r=real(...a);ms.push(performance.now()-t);return r}
  const cpu=[probe()]
  await new Promise(res=>{let n=0
   const tick=()=>{const q=g.p;q.x=${AT[0]};q.y=${AT[1]};q.v=0;q.vx=0;q.vy=0
    if(++n<90)requestAnimationFrame(tick);else res()}
   requestAnimationFrame(tick)})
  cpu.push(probe())
  th.drive=real
  const med=a=>{const q=a.slice().sort((u,v)=>u-v);return q[Math.floor(q.length/2)]||0}
  return {drive:med(ms),cpu:med(cpu),n:ms.length,quality:d.city.quality==null?1:d.city.quality,
   zone:(g.world.at(g.p.x,g.p.y)||{}).zone||'?'}`)
 assert(draw.n >= 20, 'only ' + draw.n + ' frames drew in ninety animation frames - too few to form a '
  + 'median. NOTHING WAS ASSERTED about the frame.')
 const units = draw.drive / draw.cpu
 console.log('frame:    third.drive ' + draw.drive.toFixed(2) + ' ms a frame against a '
  + draw.cpu.toFixed(2) + ' ms arithmetic probe = ' + units.toFixed(1) + ' units of work, over '
  + draw.n + ' frames parked in ' + draw.zone + ' at quality ' + draw.quality)
 assert(units <= DRAW_RATIO, 'the drawing half of a frame costs ' + units.toFixed(1) + ' units of work '
  + '(third.drive ' + draw.drive.toFixed(2) + ' ms against a ' + draw.cpu.toFixed(2) + ' ms arithmetic '
  + 'probe in the same page), over a ceiling of ' + DRAW_RATIO + '. It was 0.7-0.9 when this line was '
  + 'drawn. Something added to the drawing half has more than doubled it. The pieces inside it, with the '
  + 'instruments that read them: chunk meshes (tools/drawbudget.mjs), the boxes the world places '
  + '(tools/boxbudget.mjs), the street-life sweep and the distant relief (tools/hotspots.mjs --mobile).')

 console.log('')
 console.log('framebudget: the game hands over built, the relief reuses what has not moved, and the '
  + 'drawing half of a frame is inside its budget. Load average ' + os.loadavg().map(n => n.toFixed(1)).join(' ') + '.')
 await done(0)
} catch (e) {
 console.error('framebudget FAILED while ' + phase + ': ' + (e && e.message || e))
 await done(1)
}
