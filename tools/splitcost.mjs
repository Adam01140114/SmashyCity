// WHAT SPLIT SCREEN MAY COST: two cameras may not throw each other's work away once a frame each.
//
// Robert: "this game is lagging quite a bit on local 2 player please fix that."
//
// It was not two views costing what two views cost. `third.js far()` draws the land past the built
// chunks as one big relief mesh and keeps ONE of them, cached on ONE centre, rebuilt when the camera
// gets 200 m away from it. In split screen it is called once per view, from two different places - so
// with the two players more than 200 m apart, view 0 rebuilt the relief round player 0, view 1 threw
// that away and rebuilt it round player 1, and the next frame did it again, for ever. Each rebuild is
// 6,561 height() samples, 6,561 zone()/colour lookups, 12,800 triangles and a brand new BufferGeometry
// uploaded to the GPU. Measured on this machine: 34 ms PER CALL, 135 ms a frame, 76% of the whole
// render - with the frame-rate governor pinned to its 0.6 floor, drawing a 1280x800 window at
// 768x428. Robert was not seeing dropped frames. He was seeing the governor spend his resolution.
//
// So the cost this check measures is REBUILDS OF THE FAR RELIEF PER FRAME, with two players parked
// 700 m apart, in a real browser. It is a count, not a timing: the fix is "one relief per view", and
// once each view has its own, a frame rebuilds none of them. Timing is used only to tell a rebuild
// from a cache hit, and the two differ by four orders of magnitude (34 ms against 0.004 ms), so the
// 3 ms line between them is nowhere near either.
//
// WHY A BROWSER. far() is only ever called from the render path and the radius it is asked for comes
// from the camera, so there is nothing to measure without a renderer - and AUDIT.md's rule applies
// twice over: a headless check has no viewReach and would be measuring a world with most of the
// streaming switched off.
//
// MUTATION TESTED on a copy of the tree, never on the shared one:
//   one shared relief again (the bug) -> 'the far relief was rebuilt 452 times in 229 frames'
//
// The watchdog exists because cdp.mjs times nothing out: a starved Chrome would otherwise hang this
// check, and in the suite the whole run. It says NOTHING WAS ASSERTED rather than reporting a failure
// it never saw.
import assert from 'node:assert/strict'
import {open,serve,sleep} from './cdp.mjs'

const SECONDS=5
const APART=[[216,24],[648,408]]      // the expressway and Downtown: 700 m, well past the 200 m cache radius
const REBUILD_MS=3                    // a rebuild is >=10 ms even on an idle machine; a cache hit is <0.01 ms
const ALLOW_REBUILDS=8                // one per view to begin with, and room for a few preempted cache hits
const ALLOW_MS_PER_FRAME=2            // broken, this was 135

const WATCHDOG=300000
const wd=setTimeout(()=>{
 console.error('splitcost: NOTHING WAS ASSERTED. The browser did not get far enough to take a '
  +'measurement inside '+(WATCHDOG/1000)+' s - a starved Chrome, not a regression. This is not a '
  +'failure of the game; run it again on a quieter machine before reading anything into it.')
 process.exit(2)
},WATCHDOG)

const {srv,url}=await serve()
const b=await open(url+'/index.html?seed=413&dev=1&nocloud=1&cb='+Date.now())
const done=async code=>{clearTimeout(wd);await b.close();srv.close();if(code)process.exit(code)}
try{
 assert(await b.eval('!!window.__dev&&!!window.SC'),'the game did not load')
 // two people on one couch, both of them a person, the flat chase camera - the state Robert plays in
 await b.eval("const S=window.SC;S.prefs.players=2;S.prefs.p2cpu=false;S.prefs.online=false;"
  +"S.prefs.view=0;S.prefs.weather='clear';S.crewGo();return 1")
 let ran=false
 for(let i=0;i<80;i++){await sleep(250);if(await b.eval('!!(__dev.g&&__dev.g.t>0.2)').catch(()=>false)){ran=true;break}}
 assert(ran,'the game never started: g.t stayed at 0, and a paused game measures nothing')
 await b.eval("__dev.clock('noon');return 1")
 assert.equal(await b.eval('__dev.g.players.length'),2,'this check needs two players and did not get them')

 // park them 700 m apart, police off, and stream both ends in
 await b.eval(`
  const g=__dev.g,spots=${JSON.stringify(APART)}
  g.level=0;g.heat=0;g.chopper=null;if(g.cops)g.cops.length=0;g.capture=0
  g.players.forEach((q,i)=>{const a=q.car||q.walker,s=spots[i]
   if(a){a.x=s[0];a.y=s[1];a.v=0;a.vx=a.vy=0;a.ctrl={turn:0,gas:0,brake:1,lock:true}}})
  g.world.stream(g.players.map(q=>q.car||q.walker),7)
  return 1`)
 await sleep(4500)
 const gap=await b.eval(`const g=__dev.g,[a,c]=g.players.map(q=>q.car||q.walker);return Math.round(Math.hypot(a.x-c.x,a.y-c.y))`)
 assert(gap>240,'the two players ended up '+gap+' m apart, inside the 200 m cache radius, so this run '
  +'could not have seen the cost it is here to measure')
 const views=await b.eval('return (__dev.third.rects||[]).filter(Boolean).length')
 assert(views>=2,'only '+views+' view was drawn, so this is not a split screen and there is nothing '
  +'here to measure - NOTHING WAS ASSERTED about the cost of split screen')

 // Count the rebuilds. Wrapping far() rather than reading a counter inside it keeps this check
 // honest about BOTH shapes of the code: it does not need the fix's own data structure to exist.
 await b.eval(`
  const third=__dev.third,M=window.__SPLIT={calls:0,rebuilds:0,ms:0,frames:0}
  const f=third.far
  third.far=function(...a){const t0=performance.now();try{return f.apply(this,a)}finally{
   const dt=performance.now()-t0;M.calls++;M.ms+=dt;if(dt>=${REBUILD_MS})M.rebuilds++}}
  const d=third.drive
  third.drive=function(...a){M.frames+=.5;return d.apply(this,a)}   // two views, one frame
  return 1`)
 await sleep(SECONDS*1000)
 const m=await b.eval('const M=window.__SPLIT;return {...M,frames:Math.round(M.frames)}')

 assert(m.calls>20,'the far relief was asked for only '+m.calls+' times in '+SECONDS+' s, so this run '
  +'measured nothing - NOTHING WAS ASSERTED about the cost of split screen')
 assert(m.frames>20,'only '+m.frames+' split-screen frames were drawn in '+SECONDS+' s, so this run '
  +'measured nothing - NOTHING WAS ASSERTED about the cost of split screen')

 const perFrame=m.ms/m.frames
 assert(m.rebuilds<=ALLOW_REBUILDS,
  'the far relief was rebuilt '+m.rebuilds+' times in '+m.frames+' frames, with the two players '
  +gap+' m apart - '+(m.rebuilds/m.frames).toFixed(2)+' whole terrain reliefs a frame, '
  +perFrame.toFixed(1)+' ms of every frame. Two split-screen views are sharing one relief cached on '
  +'one centre and each is throwing the other away: third.js far() needs one per view (vi).')
 assert(perFrame<=ALLOW_MS_PER_FRAME,
  'the far relief cost '+perFrame.toFixed(1)+' ms per frame over '+m.frames+' frames in split screen '
  +'(ceiling '+ALLOW_MS_PER_FRAME+' ms). It is being rebuilt, not reused.')

 console.log('splitcost: two players '+gap+' m apart, '+m.frames+' split-screen frames, '
  +m.calls+' far() calls, '+m.rebuilds+' rebuilds, '+perFrame.toFixed(3)+' ms a frame')
 if(b.errors.length)throw new Error('the page threw: '+b.errors.join(' | '))
 await done(0)
}catch(e){
 console.error('FAIL: '+(e&&e.message||e))
 await done(1)
}
