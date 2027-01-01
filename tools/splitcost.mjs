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
// AND THE SECOND PHASE: THE CHUNK MESHES, for the same reason one level down. AUDIT.md states the
// invariant - "third.js builds one mesh per chunk and keeps it" - and in split screen that sentence
// was false. sync() wanted a `pass` chunk (an expressway or mountain-pass deck) out to R+65 while the
// drop loop in the same call kept chunks only to max(R,viewReach)+45 - 215 m against 195 - so every
// pass deck in that 20 m band was BUILT by the want test and THROWN AWAY by the drop test, once a
// frame, for ever.
//
// IT IS A SPLIT-SCREEN FAULT FOR A REASON THAT IS NOT THE OBVIOUS ONE. `want` is per view, and the
// drop loop only ever considers chunks the view BEING DRAWN does not want. With one view, everything
// built is wanted, so the drop loop never looks at it and the mismatch cannot fire: one player parked
// at (-360,1080) builds chunk -5,19 once and keeps it, on the same two radii. A second player 815 m
// away is what makes view 1's want exclude what view 0 just built. Four players standing TOGETHER are
// clean too - every view wants the same chunks - so this check needs them APART, like phase 1.
// Measured on seed 413: chunks -5,19 / 1,13 / -5,25 built 323, 323 and 317 times in six seconds,
// 1.9 s of CPU out of 6 - and with four players driving at speed, 69-85 ms frames against 21-25.
//
// Phase 2 counts, it does not time, and it counts by wrapping `third.chunk` and `third.chunks.delete`,
// both of which exist on EITHER shape of the code. A check that read the fix's own overR() would have
// counted zero on the broken build and passed on the bug - the same trap phase 1 avoids.
//
// MUTATION TESTED on a copy of the tree, never on the shared one. Control green before and after
// each one, and the copy checked byte for byte against the live tree first:
//   one shared relief again (the bug) -> 'the far relief was rebuilt 452 times in 229 frames'
//   the drop loop back to R+45 (the bug) -> 'a chunk mesh was built and thrown away inside the SAME
//     frame 706 times in 239 frames, with nobody moving ... Worst: -5,25 built 240 times' (exit 1)
//   the drop loop keeps nothing the drawn view did not want -> '... 1368 times in 76 frames ...
//     Worst: -8,22 built 77 times' (exit 1)
//   both players parked where no pass deck is -> 'no pass chunk is streamed between 170 and 250 m of
//     either player ... NOTHING WAS ASSERTED about chunk-mesh churn' (exit 1) - the guard against this
//     check quietly becoming vacuous when the districts move
// Control, twice: '0 builds of 0 chunks over 239 frames, 0 drops, 0 built-and-dropped in one frame'.
//
// The watchdog exists because cdp.mjs times nothing out: a starved Chrome would otherwise hang this
// check, and in the suite the whole run. It says NOTHING WAS ASSERTED rather than reporting a failure
// it never saw.
import assert from 'node:assert/strict'
import {open,serve,sleep,until,noAnswer} from './cdp.mjs'

const SECONDS=5
const APART=[[216,24],[648,408]]      // the expressway and Downtown: 700 m, well past the 200 m cache radius
const REBUILD_MS=3                    // a rebuild is >=10 ms even on an idle machine; a cache hit is <0.01 ms
const ALLOW_REBUILDS=8                // one per view to begin with, and room for a few preempted cache hits
const ALLOW_MS_PER_FRAME=2            // broken, this was 135

// PHASE 2. A pair of places with a `pass` chunk sitting in the build/drop band, and the ring the check
// looks in to prove the band really is populated before it believes a clean result. A check pinned to
// a place stops testing when the districts move (AUDIT.md says so three times over), so an empty ring
// is reported as NOTHING WAS ASSERTED rather than passed.
const MESH_APART=[[-360,1080],[216,504]]
const MESH_SECONDS=4
const RING=[170,250]                  // metres: wide enough to hold the band wherever R lands
// How many times ONE chunk may be built while nobody moves. The fault builds it once a frame - 240
// times in 240 frames, 323 in six seconds - and a settled control measured 0 and 3 on two runs (a
// chunk whose version changes, or one flickering on the want edge while the chase camera eases in, is
// a handful; it is not a per-frame rebuild). So the line goes well clear of the control rather than
// just over it: a check that can go red by luck costs somebody a session, and there are two orders of
// magnitude of room between the two populations to spend.
const ALLOW_ONE_CHUNK=20
const ALLOW_SAME_FRAME=3              // built and dropped in one frame. Control 0 and 0; broken 717 and 1368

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
 // clock-bounded, each probe on cdp.mjs's short budget: 80 tries of a call that could wait for ever
 // was never a 20-second poll, and this check takes a TIMING measurement - a wedged browser must
 // reach the watchdog as "could not run", never as a slow frame.
 const ran=await until(()=>b.probe('!!(__dev.g&&__dev.g.t>0.2)'),{ms:20000,what:'the game clock (g.t)'})
 assert(ran.ok,ran.explain()+(ran.why==='said no'?' A paused game measures nothing.':''))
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

 // Count the rebuilds. Wrapping the relief's functions rather than reading a counter inside it keeps
 // this check honest about BOTH shapes of the code: it does not need the fix's own data structure to
 // exist.
 //
 // WRAP THE WHOLE FAMILY, NOT JUST far(). The relief is recentred a few rows a frame now and the
 // per-frame entry is farTick(); sync() has not called far() since. A version of this that wrapped
 // only far() would have read ZERO calls and failed with "measured nothing" on a perfectly healthy
 // build - and a version that only counted TIME would have read zero and PASSED, which is worse.
 // The rebuild test is the same either way: a call that takes more than REBUILD_MS is a view
 // throwing another view's relief away, whether it did it in one piece or in slices.
 await b.eval(`
  const third=__dev.third,M=window.__SPLIT={calls:0,rebuilds:0,ms:0,frames:0}
  // A REBUILD IS COUNTED WHERE IT IS STARTED when the code says where that is. farBegin() exists
  // once the relief is built in slices and is called exactly once per recentre per view, which is
  // the number this check wants; a time threshold cannot see it any more, because a slice is a
  // millisecond. Where there is no farBegin - the older shape - the threshold is still the test.
  const sliced=typeof third.farBegin==='function'
  if(sliced){const fb=third.farBegin
   third.farBegin=function(...a){M.rebuilds++;return fb.apply(this,a)}}
  for(const k of ['far','farTick']){const f=third[k];if(typeof f!=='function')continue
   third[k]=function(...a){const t0=performance.now();try{return f.apply(this,a)}finally{
    const dt=performance.now()-t0;M.calls++;M.ms+=dt;if(!sliced&&dt>=${REBUILD_MS})M.rebuilds++}}}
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

 // --- PHASE 2: one mesh per chunk, kept --------------------------------------------------------
 // A frame is "this evaluate's `t` is not the last one": main.js hands every view the same `age`, so
 // every view of one frame shares it. Wrapping sync() for the frame key rather than counting drive()
 // calls keeps this true when a player is on foot or in the chase camera, which come in by other doors.
 await b.eval(`
  const third=__dev.third,M=window.__MESH={built:{},frames:0,sameFrame:0,builds:0,drops:0,
   t:undefined,bf:[],df:[]}
  const oc=third.chunk
  third.chunk=function(bl){M.builds++;M.built[bl.id]=(M.built[bl.id]||0)+1;M.bf.push(bl.id)
   return oc.apply(this,arguments)}
  const od=third.chunks.delete.bind(third.chunks)
  third.chunks.delete=function(id){M.drops++;M.df.push(id);return od(id)}
  const os=third.sync
  third.sync=function(g,t,f,reach,vi){
   if(t!==M.t){
    if(M.t!==undefined){M.frames++;for(const id of M.df)if(M.bf.indexOf(id)>=0)M.sameFrame++}
    M.t=t;M.bf.length=0;M.df.length=0}
   return os.apply(this,arguments)}
  return 1`)
 await b.eval(`
  const g=__dev.g,spots=${JSON.stringify(MESH_APART)}
  g.level=0;g.heat=0;g.chopper=null;if(g.cops)g.cops.length=0;g.capture=0
  g.players.forEach((q,i)=>{const a=q.car||q.walker,s=spots[i%spots.length]
   if(a){a.x=s[0];a.y=s[1];a.v=0;a.vx=a.vy=0;a.ctrl={turn:0,gas:0,brake:1,lock:true}}})
  g.world.stream(g.players.map(q=>q.car||q.walker),7)
  return 1`)
 await sleep(4500)
 // the band has to be POPULATED or a clean count means nothing
 const ring=await b.eval(`
  const g=__dev.g,out=[]
  for(const q of g.players){const a=q.car||q.walker;if(!a)continue
   for(const c of g.world.chunks.values()){if(c.pass==null)continue
    const d=Math.hypot(c.x+24-a.x,c.y+24-a.y)
    if(d>${RING[0]}&&d<${RING[1]})out.push(c.id+'@'+Math.round(d))}}
  return out`)
 assert(ring.length>0,'no pass chunk is streamed between '+RING[0]+' and '+RING[1]+' m of either '
  +'player at '+JSON.stringify(MESH_APART)+', so the build-and-drop band is empty and a clean count '
  +'here would mean nothing - NOTHING WAS ASSERTED about chunk-mesh churn. The districts have moved: '
  +'pick a new pair of places with an expressway or pass deck about 200 m from one of them.')
 await b.eval('const M=window.__MESH;M.built={};M.frames=0;M.sameFrame=0;M.builds=0;M.drops=0;'
  +'M.t=undefined;M.bf.length=0;M.df.length=0;return 1')
 await sleep(MESH_SECONDS*1000)
 const mesh=await b.eval('const M=window.__MESH;return {frames:M.frames,builds:M.builds,'
  +'drops:M.drops,sameFrame:M.sameFrame,ids:Object.keys(M.built).length,'
  +'top:Object.entries(M.built).sort((a,b)=>b[1]-a[1]).slice(0,4)}')

 assert(mesh.frames>20,'only '+mesh.frames+' frames were drawn in '+MESH_SECONDS+' s of the chunk-mesh '
  +'phase, so nothing was measured - NOTHING WAS ASSERTED about chunk-mesh churn')
 const worst=mesh.top[0]||['none',0]
 assert(mesh.sameFrame<=ALLOW_SAME_FRAME,'a chunk mesh was built and thrown away inside the SAME frame '
  +mesh.sameFrame+' times in '+mesh.frames+' frames, with nobody moving. sync() is asking for a chunk '
  +'its own drop loop will not keep: the want test and the drop test must use the same reach (one '+
  'overR(), not "+65" in one and "+45" in the other), or every chunk in the band between them is '
  +'rebuilt once a frame for ever. Worst: '+worst[0]+' built '+worst[1]+' times.')
 assert(worst[1]<=ALLOW_ONE_CHUNK,'chunk '+worst[0]+' was built '+worst[1]+' times in '+mesh.frames
  +' frames while both players stood still (ceiling '+ALLOW_ONE_CHUNK+'). A chunk mesh is built once '
  +'and kept - AUDIT.md, "What a chunk mesh can and cannot do". Something is invalidating or dropping '
  +'it every frame.')
 console.log('splitcost: chunk meshes - '+mesh.builds+' builds of '+mesh.ids+' chunks over '
  +mesh.frames+' frames, '+mesh.drops+' drops, '+mesh.sameFrame+' built-and-dropped in one frame, '
  +'worst chunk built '+worst[1]+'x, with '+ring.length+' pass chunk(s) in the '+RING.join('-')+' m '
  +'band ('+ring.slice(0,3).join(' ')+')')
 if(b.errors.length)throw new Error('the page threw: '+b.errors.join(' | '))
 await done(0)
}catch(e){
 // "FAIL" IS THE WRONG WORD FOR A BROWSER THAT DID NOT ANSWER. This check reports a timing, so a
 // saturated machine reported as a failure is the most misleading thing it could print. A non-answer
 // asserted nothing; it gets its own sentence and its own exit code.
 if(noAnswer(e)){
  console.error('COULD NOT RUN - NOTHING WAS ASSERTED. '+e.message
   +' No split-screen cost was measured. Check `uptime` and the number of headless browsers up.')
  await done(3)
 }
 console.error('FAIL: '+(e&&e.message||e))
 await done(1)
}
