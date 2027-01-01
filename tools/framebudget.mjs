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

 // ============ 3. NO ONE FRAME REBUILDS THE WHOLE RELIEF ==========================================
 //
 // Section 2 says a shifted rebuild is a sixth of a cold one and is identical to it. It does NOT say
 // that the sixth fits in a frame, and it does not: measured driving on a phone viewport under a 6x
 // CPU throttle, 2,543 frames, the five frames that recentred the relief averaged 176 ms and held the
 // two worst frames in the whole run (257 and 251 ms). The median was 20 ms. A player feels that.
 //
 // So the per-frame path - third.js farTick(), which is what sync() calls - runs the SAME rows a few
 // at a time and leaves the mesh on screen alone until the last one. This asserts the two things that
 // makes true, through sync() itself rather than through farTick directly, because sync() is what the
 // game calls:
 //
 //   * no single sync() spends more than a fraction of a rebuild on the relief, and
 //   * the relief the sliced path produces is bit for bit the relief a cold rebuild of that place
 //     produces - the same assertion as section 2, applied to the path the game actually takes.
 //
 // THE RATIO IS THE WORST SLICE OVER THE WHOLE RECENTRE, not over a cold rebuild, and that was
 // changed because the first version COULD NOT FAIL. Mutation-tested by putting sync() back on far():
 // the whole-rebuild-in-one-frame build read 30% of a cold rebuild, because a 240 m shift reuses most
 // of the grid and so costs a third of one - comfortably under a 40% line written to catch it. That is
 // AUDIT.md's "a ceiling no mutation can reach" exactly. Against the recentre's OWN total the same
 // mutation reads 100% and the shipped build 4-6%, so the line has power at both ends.
 const SLICE_SHARE = 0.25   // the worst single sync()'s relief work over ALL of this recentre's relief
                            // work, measured in one page. Dimensionless, so the Mac's share divides
                            // out. Measured 0.19-0.27 at the shipped two rows a frame; 1.00 unsliced (mutation-tested by
                            // putting sync() back on far(): 1 call, 26.2 ms, 100%).
 phase = 'measuring the relief one frame at a time'
 const slice = await b.eval(`
  const th=window.__dev.third,g=window.__dev.g,vi=0
  if(typeof th.farTick!=='function')return {noTick:true}
  const X=-9000,Y=7000                       // somewhere nothing has been, so no mesh covers it
  const bust=()=>{th.farM[vi].userData.seed=-1}
  const grab=()=>{const G=th.farM[vi].geometry,P=G.getAttribute('position').array,C=G.getAttribute('color').array
   const h=a=>{let s=0;for(let i=0;i<a.length;i++)s=(s*31+Math.round(a[i]*1e6))>>>0;return s}
   return {n:P.length,ph:h(P),ch:h(C)}}
  // A COLD REBUILD OF THE GRID, timed, as context. far() is the one-call entry and is what section 2
  // measures; this is the same call.
  bust();let t=performance.now();th.far(g,X,Y,vi);const cold=performance.now()-t
  // Now move past the 200 m the recentre triggers at and let sync() do it its own way. Only the
  // relief's own work is summed: farBegin, farSlice, farCommit and far itself are wrapped, nothing
  // else sync() does is counted.
  let spent=0
  const keep={}
  for(const k of ['far','farBegin','farSlice','farCommit']){const f=th[k];keep[k]=f
   th[k]=function(){const u=performance.now();try{return f.apply(this,arguments)}finally{spent+=performance.now()-u}}}
  const recentre=dx=>{const per=[],focus={x:X+dx,y:Y,a:0}
   for(let i=0;i<400;i++){spent=0;th.sync(g,0,focus,150,vi,150);per.push(spent)
    if(!th.farJob||!th.farJob[vi])break}
   return per}
  // TWICE, AND THE SECOND IS THE ONE READ. The first slice of the first recentre measured 4.6 ms
  // against 0.0-0.5 for all eighty after it, with farBegin at 0.00 ms and the pool already
  // allocated: it is V8 compiling farSlice for the branch it had never taken (nothing is reused on a
  // cold build, so the reuse path runs for the first time here), not work the game pays every 200 m.
  // Reading the first recentre would have named a compile as a hitch and sent somebody after it.
  recentre(240)
  const per=recentre(480)
  for(const k of ['far','farBegin','farSlice','farCommit'])th[k]=keep[k]
  const sliced=grab()
  bust();th.far(g,X+480,Y,vi)
  const fresh=grab()
  const wi=per.indexOf(Math.max.apply(null,per))
  return {cold,calls:per.length,worst:Math.max.apply(null,per),total:per.reduce((a,c)=>a+c,0),
   worstAt:wi,head:per.slice(0,4).map(v=>+v.toFixed(2)),
   same:sliced.n===fresh.n&&sliced.ph===fresh.ph&&sliced.ch===fresh.ch,
   centre:[th.farM[vi].userData.cx,th.farM[vi].userData.cy]}`)
 assert(!slice.noTick, 'city/third.js has no farTick(): the game rebuilds the whole distant relief '
  + 'inside the one frame that notices it has moved 200 m, which measured 176 ms on average and 257 ms '
  + 'at worst on a phone-class budget. NOTHING ELSE IN THIS SECTION WAS ASSERTED.')
 const share = slice.worst / Math.max(1e-9, slice.total)
 console.log('slices:   the relief recentred over ' + slice.calls + ' sync() calls costing '
  + slice.total.toFixed(1) + ' ms in all, worst one ' + slice.worst.toFixed(1) + ' ms = '
  + (share * 100).toFixed(0) + '% of the recentre (a cold rebuild of the whole grid is ' + slice.cold.toFixed(1)
  + ' ms, dearest slice is call ' + slice.worstAt + ' of ' + slice.calls + ', first four '
  + JSON.stringify(slice.head) + '); sliced result ' + (slice.same ? 'identical to' : 'DIFFERENT from') + ' a cold rebuild of the same place')
 assert(slice.calls >= 8, 'the relief recentred in only ' + slice.calls + ' sync() calls, so it is not '
  + 'being spread over frames at all. city/tune.js reliefRows says how many rows a frame; at its '
  + 'shipped 2 an 81-row grid takes about 81.')
 assert(slice.same, 'the relief built a few rows at a time is NOT the relief a cold rebuild of the same '
  + 'place gives. The slices run the same arithmetic in the same order and must come out bit for bit '
  + 'the same; a job that reads the mesh it is replacing, or that lights a row before the row beyond '
  + 'it has been sampled, shows up exactly here.')
 assert(share <= SLICE_SHARE, 'the worst single sync() spent ' + slice.worst.toFixed(1) + ' ms on the '
  + 'distant relief, which is ' + (share * 100).toFixed(0) + '% of everything this whole recentre cost ('
  + slice.total.toFixed(1) + ' ms over ' + slice.calls + ' calls, measured in the same page) - over the '
  + (SLICE_SHARE * 100) + '% line. One frame is paying for most of a recentre again, which is the 257 ms '
  + 'hitch this was written to remove. Either farTick() has stopped slicing, or city/tune.js reliefRows '
  + 'has been raised.')

 // ============ 4. ONE SLOW FRAME DOES NOT DRAG FOUR BEHIND IT, AND THE WORLD STILL ARRIVES ========
 //
 // Two changes share this section because they are two halves of one fault and the second is the
 // safety line under the first.
 //
 // THE ECHO. The simulation steps at a fixed 1/120 s off an accumulator, and a frame charges its own
 // whole length to it. At the old flat 0.25 s cap one 257 ms hitch handed the next frame thirty
 // steps, which made THAT frame slow enough to hand the one after it a dozen more. Measured driving
 // on a phone viewport under a 6x CPU throttle, 2,543 frames: fifty frames over 2.5x the median, each
 // dragging 4.16 frames of >1.5x median behind it, and 67 of the 127 frames at or over the 95th
 // percentile were paying for an earlier frame rather than doing work of their own. city/main.js now
 // caps the replay at TUNE.catchUp frames of this device's own steady frame time.
 //
 // THE WORLD STILL ARRIVES. Crossing a chunk boundary brings a row of seven chunks into range and
 // they were all GENERATED in the step that noticed - 45 to 101 ms in one frame, every 48 m.
 // city/world.js now rations that to TUNE.chunkRate chunks a frame and leaves the rest pending. The
 // danger in a ration is starvation, so the assertion is not "the ration was obeyed" but "nothing
 // the view wanted a mesh for was missing": every chunk cell whose centre is inside the radius
 // sync() last built to must exist in world.chunks, on every frame of a drive.
 //
 // Both are measured by DRIVING on a rail - the car placed along a fixed route at a fixed speed, so
 // the same ground is crossed every run - with one 200 ms stall dropped into the middle on purpose.
 const STEPS_MAX = 12   // the most 1/120 s steps any one frame may run. A 16.7 ms frame asks for 2.
                        // After a 200 ms stall: measured 6-7 at the shipped catchUp of 3, and 24 with
                        // the old flat quarter-second cap (mutation-tested).
 phase = 'driving a rail with a stall in it'
 const rail = await b.eval(`
  const th=window.__dev.third,g=window.__dev.g,w=g.world
  const X=g.p.x,Y=g.p.y,SPEED=18
  const realStep=g.step.bind(g)
  let steps=0,stepMax=0,genMax=0,missing=0,frames=0,stalled=false
  g.step=i=>{steps++;return realStep(i)}
  let prevGen=w.generated
  await new Promise(res=>{const t0=performance.now()
   const tick=()=>{
    const s=(performance.now()-t0)/1000*SPEED,q=g.p
    q.x=X;q.y=Y+s;q.a=0;q.v=SPEED;q.vx=0;q.vy=SPEED
    if(frames){
     if(steps>stepMax)stepMax=steps
     const gen=w.generated-prevGen;if(gen>genMax)genMax=gen
     // EVERY CELL THE VIEW WANTS A MESH FOR MUST EXIST. sync() writes down the focus and the radius
     // it last built to (syncAt, reachR) so that this asks about the same band it built.
     const f=th.syncAt||g.p,R=th.reachR||150,c=Math.ceil(R/48)
     const ci=Math.floor(f.x/48),cj=Math.floor(f.y/48)
     for(let u=ci-c;u<=ci+c;u++)for(let v=cj-c;v<=cj+c;v++){
      const dx=u*48+24-f.x,dy=v*48+24-f.y
      if(Math.hypot(dx,dy)>R)continue
      if(!w.chunks.has(u+','+v))missing++}
    }
    steps=0;prevGen=w.generated;frames++
    // ONE 200 MS STALL, a third of the way in, with the ring warm either side of it. A busy wait is
    // the only honest way to make a frame long: a setTimeout would not be charged to this frame.
    if(frames===90&&!stalled){stalled=true;const u=performance.now();while(performance.now()-u<200);}
    if(frames<260)requestAnimationFrame(tick);else res()}
   requestAnimationFrame(tick)})
  g.step=realStep
  return {frames,stepMax,genMax,missing,stalled,generated:w.generated-0,
   zone:(w.at(g.p.x,g.p.y)||{}).zone||'?',reach:th.reachR||0,travelled:Math.round(g.p.y-Y)}`,
  {timeoutMs: 240000})
 console.log('driving: ' + rail.frames + ' frames on a rail, ' + rail.travelled + ' m, worst frame ran '
  + rail.stepMax + ' physics steps (a 200 ms stall was dropped in at frame 90), most chunks generated in '
  + 'one frame ' + rail.genMax + ', chunk cells missing inside the ' + rail.reach.toFixed(0) + ' m build '
  + 'radius: ' + rail.missing)
 assert(rail.stalled && rail.frames > 200, 'the rail drive did not run - only ' + rail.frames
  + ' frames and stall=' + rail.stalled + '. NOTHING WAS ASSERTED in this section.')
 assert(rail.missing === 0, rail.missing + ' chunk cells inside the radius sync() builds meshes to did '
  + 'not exist in world.chunks while driving. Rationing world generation per frame (city/world.js '
  + 'stream, city/tune.js chunkRate) has started STARVING the thing it was spreading for: the row of '
  + 'chunks that arrives every 48 m is no longer keeping up with the car. Raise chunkRate, or the '
  + 'ration is too tight for this speed.')
 assert(rail.stepMax <= STEPS_MAX, 'one frame ran ' + rail.stepMax + ' physics steps, over the '
  + STEPS_MAX + ' line. A 1/120 s accumulator means a frame replays its own length of world time, so '
  + 'this is a frame paying for an earlier one - and a frame that long is itself slow enough to hand '
  + 'the next one a bill. That echo was 67 of the 127 worst frames in a 2,543-frame driving run. '
  + 'city/main.js caps the replay at TUNE.catchUp frames of this device steady frame time; either the '
  + 'cap is gone or catchUp has been raised.')

 // ============ 4. WHAT ONE FRAME'S DRAWING COSTS, IN UNITS OF WORK =================================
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
 console.log('framebudget: the game hands over built, the relief reuses what has not moved and '
  + 'recentres a few rows at a time, one slow frame does not drag four behind it, and the drawing '
  + 'half of a frame is inside its budget. Load average ' + os.loadavg().map(n => n.toFixed(1)).join(' ') + '.')
 await done(0)
} catch (e) {
 console.error('framebudget FAILED while ' + phase + ': ' + (e && e.message || e))
 await done(1)
}
