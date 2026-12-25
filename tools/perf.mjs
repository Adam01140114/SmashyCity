#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one (it launches a browser and takes arguments).
// THE PERFORMANCE BASELINE, AND AN HONEST ACCOUNT OF WHAT IT CAN AND CANNOT MEASURE.
//
// Section 32 of the geography brief asks for frame rate, frame-time percentiles, draw calls,
// triangles, memory, world-generation time and chunk-streaming time, across ordinary driving,
// high-speed driving, dense traffic, a complex intersection and a police pursuit - measured
// BEFORE the terrain work lands, so there is something to compare against afterwards.
//
// THE PROBLEM THIS TOOL EXISTS TO SOLVE IS NOT "HOW DO I READ THE FRAME RATE".
// It is that on this machine the frame rate is not a measurement. Known, from this session:
//   * tools/look.mjs reported 40 fps and then 54 fps on the IDENTICAL shot of the IDENTICAL build.
//   * An agent measured 50, 51, 60, 51 fps with a feature on and 56, 55, 51, 40 with it off, and
//     correctly concluded "I could not measure a frame cost" rather than claiming it was free.
//   * A check that normally takes 3.6 s once took 62 minutes, because another agent was mutating a
//     file underneath it.
// Sixteen agents share this Mac and several of them are driving headless Chromes. So this tool is
// built around three ideas:
//
//   1. REPEAT AND REPORT A DISTRIBUTION. Never one number. Every scenario is run `--repeats` times,
//      with the scenario ORDER ROTATED each repeat, so a machine that gets steadily busier does not
//      dump all of its drift onto whichever scenario happens to run last.
//   2. MEASURE THE MACHINE WHILE YOU MEASURE THE GAME. Each repeat runs a fixed arithmetic loop in
//      the page (`cpu`). If that number moves between repeats, the machine moved, and every frame
//      number in that run is suspect. It is printed next to them so nobody has to take it on trust.
//   3. SAY SO WHEN A NUMBER MEANS NOTHING. Each metric comes back with a verdict - exact, firm,
//      soft or UNUSABLE - worked out from its own spread across repeats. An honest "this cannot be
//      measured right now" is worth more than a confident wrong number.
//
// AND THE TRAP THAT MAKES FRAME RATE WORSE THAN MERELY NOISY HERE:
// `city/main.js` has a FRAME-RATE GOVERNOR. When frames average worse than 24 ms it drops
// `city.quality` in steps of 10%, down to 60%, which draws FEWER PIXELS; under 19.5 ms for five
// seconds it climbs back. So on a loaded machine the game defends its frame rate by drawing a
// smaller picture. A heavier world does not necessarily show up as a lower frame rate - it shows up
// as a lower RESOLUTION at the same frame rate. Any fps number taken without the quality it was
// taken at is meaningless, so `quality` is reported as a first-class metric beside fps, and a
// sample whose quality MOVED while it was being taken is marked invalid rather than averaged.
//
// WHAT IS ACTUALLY TRUSTWORTHY, AND WHY
//   * `genMs` - world generation. `world.generate(seed,i,j)` is a pure function of the seed: no
//     cache, no GPU, no vsync, no compositor. Timing it is timing arithmetic. It is the metric that
//     the terrain work will move most and measure most reliably, and it is reported per chunk.
//   * `bootMs` - `new World(seed)`, which generates the opening 7x7 of chunks. Same reasoning.
//   * `streamMs` - `world.stream(x,y,3)` arriving somewhere new. Same reasoning. This is the number
//     behind a hitch when you crest a hill into a new district.
//   * `calls` / `tris` - draw calls and triangles for one frame at a FIXED place with a FIXED
//     camera. Geometry is deterministic, so these should repeat EXACTLY; when they do, the verdict
//     says `exact` and a change of 1% in them is real. They are the honest way to show that a world
//     got heavier.
//   * `heapMB`, `geometries`, `textures` - stable to a few percent.
//   * `fps`, `p50/p95/p99/worst` frame time - the thing everyone asks for and the thing least worth
//     having under load. Reported, with a spread and a verdict, and frequently UNUSABLE. That is not
//     a failure of the tool; it is the measurement being honest about the machine.
//
// USE IT LIKE THIS:
//   node tools/perf.mjs --label "before terrain"            # the full baseline, 3 repeats
//   node tools/perf.mjs --repeats 5 --json perf/mine.json   # more repeats, keep the raw numbers
//   node tools/perf.mjs --scenarios cruise,highway --repeats 2
//   node tools/perf.mjs --cheap                             # generation/streaming only: NO GPU work,
//                                                           # so it is usable on a machine too busy
//                                                           # for frame rate to mean anything
//
//   --label TEXT     what this run is of, written into the record ("before terrain", say)
//   --repeats N      how many times to run every scenario (default 3; fewer than 3 has no spread)
//   --seconds S      length of each motion sample (default 6)
//   --scenarios A,B  a subset of: cruise,highway,traffic,junction,pursuit,noise
//   --seed N         world seed (default 413 - PIN IT, or two runs are two different cities)
//   --json PATH      where to write the raw numbers (default perf/perf-<stamp>.json)
//   --cheap          skip everything that needs the GPU; generation and streaming only
//   --quiet          only the summary table
//   --compare A B    don't measure anything; compare two saved runs, and say for each metric whether
//                    the difference is bigger than the noise in the two runs that produced it
//
// `noise` is not a scenario of the game - it is the INSTRUMENT MEASURING ITSELF: the `cruise`
// scenario run a second time, unchanged, in the same browser. The gap between `cruise` and `noise`
// is this harness's own repeatability, and it is the number that tells you how large a real change
// has to be before this tool could see it. Read that one first.
import {open,sleep,until,noAnswer} from './cdp.mjs'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawnSync} from 'node:child_process'

const ROOT=path.join(path.dirname(new URL(import.meta.url).pathname),'..')
const A=process.argv.slice(2)
const arg=(k,d=null)=>{const i=A.indexOf('--'+k);return i<0?d:(A[i+1]&&!A[i+1].startsWith('--')?A[i+1]:true)}
const SEED=Number(arg('seed',413))
const REPEATS=Math.max(1,Number(arg('repeats',3)))
const SECONDS=Number(arg('seconds',6))
const LABEL=arg('label',true)===true?'unlabelled':String(arg('label'))
const CHEAP=arg('cheap')===true
const QUIET=arg('quiet')===true
const say=(...a)=>{if(!QUIET)console.log(...a)}

// ---------------------------------------------------------------------------------------------
// THE SCENARIOS. The coordinates are FIXED, not searched for, because a before/after has to be of
// the same place - and they are printed with every result so a later run can be checked against
// them. They were found by sweeping seed 413 for what each scenario needs:
//   `roads.expressway(413,4,0)` is an expressway chunk; `roads.signal(413,3,5)` is a signalled
//   junction; the zones came from generating a grid and reading back `block.zone`.
// If a later run reports a different `zone` at one of these points, the world moved under the
// baseline and the comparison at that point is void. That is why the zone is read back and stored.
const SCENARIOS={
 cruise:  {at:[-360,600],  what:'ordinary driving - a residential street in The Heights',
           speed:14, density:1},
 highway: {at:[216,24],    what:'high-speed driving - the expressway, chunk (4,0)',
           speed:42, density:1},
 traffic: {at:[648,408],   what:'dense traffic - Downtown with traffic density at maximum',
           speed:12, density:2},
 junction:{at:[168,264],   what:'a complex intersection - the signalled junction at chunk (3,5)',
           speed:6,  density:2},
 pursuit: {at:[648,408],   what:'a police pursuit - Downtown, wanted level 5',
           speed:22, density:1, heat:300},
 noise:   {at:[-360,600],  what:'THE INSTRUMENT MEASURING ITSELF - cruise again, unchanged',
           speed:14, density:1, mirrors:'cruise'},
}
const WANTED=String(arg('scenarios','cruise,highway,traffic,junction,pursuit,noise')).split(',')
 .map(s=>s.trim()).filter(Boolean)
for(const s of WANTED)if(!SCENARIOS[s]){console.error('no such scenario: '+s+' (have: '
 +Object.keys(SCENARIOS).join(', ')+')');process.exit(2)}

// ---------------------------------------------------------------------------------------------
// STATISTICS. Small samples, so: medians rather than means wherever one number has to stand for
// many, and a spread beside every one of them. A mean of frame times is dominated by the one frame
// where the compositor stalled, which is exactly the frame a busy machine supplies.
const srt=a=>[...a].sort((x,y)=>x-y)
const pct=(a,p)=>{if(!a.length)return null;const s=srt(a);const i=(s.length-1)*p
 const lo=Math.floor(i),hi=Math.ceil(i);return lo===hi?s[lo]:s[lo]+(s[hi]-s[lo])*(i-lo)}
const med=a=>pct(a,.5)
const r2=x=>x==null?null:Math.round(x*100)/100
// The spread that decides whether a number is worth printing: how wide the middle of the
// distribution is, as a fraction of the middle of it. Peak-to-peak would be decided by one outlier.
function spread(a){
 const s=srt(a.filter(x=>x!=null&&Number.isFinite(x)))
 if(s.length<2)return {n:s.length,med:s[0]??null,lo:s[0]??null,hi:s[0]??null,rel:null}
 const m=med(s)
 return {n:s.length,med:m,lo:s[0],hi:s[s.length-1],iqr:pct(s,.75)-pct(s,.25),
  rel:m?(s[s.length-1]-s[0])/m:null}
}
// THE VERDICT. This is the part of the tool that matters most, so the thresholds are stated rather
// than buried: anything that repeats to within 1% is as good as exact; to 5% a change of ~10% would
// show; to 15% only a large change would; past 25% the number is noise with a median printed on it,
// and saying so is the whole point of the exercise.
function verdict(sp,{exactable=false}={}){
 if(sp.n===0)return {grade:'none',note:'no samples'}
 if(sp.n===1)return {grade:'single',note:'one repeat only - no spread, so no confidence at all'}
 if(exactable&&sp.lo===sp.hi)return {grade:'exact',note:'identical in all '+sp.n+' repeats'}
 const r=sp.rel
 if(r==null)return {grade:'none',note:'no spread'}
 if(r<=.01)return {grade:'exact',note:'repeats to within 1% - a 2% change would be visible'}
 if(r<=.05)return {grade:'firm',note:'repeats to within '+Math.round(r*100)+'% - a change above ~10% would be visible'}
 if(r<=.15)return {grade:'soft',note:'spread '+Math.round(r*100)+'% - only a change above ~30% would be visible'}
 if(r<=.25)return {grade:'weak',note:'spread '+Math.round(r*100)+'% - treat as indicative only'}
 return {grade:'UNUSABLE',note:'spread '+Math.round(r*100)+'% across repeats - this machine cannot '
  +'measure this right now; the median below is a number, not a measurement'}
}

// WHICH BUILD THIS WAS. Fifteen other agents are editing `city/` while this runs, so a baseline
// that does not say WHAT it measured is a baseline nobody can use. Two fingerprints, neither of
// which needs a git command: the sha HEAD is pointing at (read out of .git as a file), and a hash
// over every source file's size and last-modified time. If a later run's `tree` differs, the world
// changed between the two measurements - which is the point - and if it differs while `head` does
// not, somebody has uncommitted work in the tree, which is the normal state of this repository and
// worth knowing before anybody treats the two numbers as a controlled comparison.
function build(){
 let head=null,branch=null
 try{
  const h=fs.readFileSync(path.join(ROOT,'.git','HEAD'),'utf8').trim()
  if(h.startsWith('ref: ')){branch=h.slice(5).trim()
   head=fs.readFileSync(path.join(ROOT,'.git',branch),'utf8').trim().slice(0,12)}
  else head=h.slice(0,12)
 }catch{}
 let tree=null,files=0,newest=null
 try{
  const parts=[]
  const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){
   if(e.name.startsWith('.'))continue
   const f=path.join(d,e.name)
   if(e.isDirectory()){walk(f);continue}
   if(!/\.(js|mjs|html|css)$/.test(e.name))continue
   const st=fs.statSync(f);files++
   if(!newest||st.mtimeMs>newest)newest=st.mtimeMs
   parts.push(path.relative(ROOT,f)+':'+st.size+':'+Math.round(st.mtimeMs))}}
  walk(path.join(ROOT,'city'));walk(ROOT)
  let h=5381>>>0;for(const ch of parts.join('|'))h=(h*33^ch.charCodeAt(0))>>>0
  tree=h.toString(16)
 }catch{}
 return {head,branch,tree,files,newestSourceEdit:newest?new Date(newest).toISOString():null}
}

// ---------------------------------------------------------------------------------------------
// WHAT ELSE THE MACHINE WAS DOING. A baseline taken on a quiet machine and compared against one
// taken under a swarm is not a comparison, so the state of the machine goes INTO the record.
function machine(){
 const load=os.loadavg()
 let browsers=0
 try{browsers=new Set((spawnSync('/bin/sh',['-c',
  "ps -eo pid,args | grep sc-cdp | grep -v grep"],{encoding:'utf8'}).stdout||'')
  .split('\n').map(l=>(/sc-cdp-[A-Za-z0-9]+/.exec(l)||[])[0]).filter(Boolean)).size}catch{}
 let freeMB=null,swapMB=null
 try{
  const vm=spawnSync('/usr/bin/vm_stat',[],{encoding:'utf8'}).stdout||''
  const pg=Number((/page size of (\d+)/.exec(vm)||[])[1]||4096)
  const free=Number((/Pages free:\s+(\d+)/.exec(vm)||[])[1]||0)
  const spec=Number((/Pages speculative:\s+(\d+)/.exec(vm)||[])[1]||0)
  freeMB=Math.round((free+spec)*pg/1048576)
  const sw=spawnSync('/usr/sbin/sysctl',['-n','vm.swapusage'],{encoding:'utf8'}).stdout||''
  swapMB=Math.round(Number((/used = ([\d.]+)M/.exec(sw)||[])[1]||0))
 }catch{}
 return {load1:r2(load[0]),load5:r2(load[1]),browsers,freeMB,swapMB,cpus:os.cpus().length,
  totalMB:Math.round(os.totalmem()/1048576)}
}

// ---------------------------------------------------------------------------------------------
// COMPARING TWO RUNS - the only reason a baseline is worth taking.
//
// The rule here is the one that makes the whole exercise honest, and it is deliberately strict:
// A DIFFERENCE IS ONLY REPORTABLE WHEN THE TWO RUNS' RANGES DO NOT OVERLAP.
// If the before run saw 50..60 fps and the after run saw 48..58, the honest answer is "I could not
// measure a difference" - not "it cost 2 fps". An agent in this session measured 50, 51, 60, 51 with
// a feature on and 56, 55, 51, 40 with it off and reported exactly that, and was right to.
// Where the ranges ARE disjoint, the reportable size of the change is the gap between the nearest
// ends of the two ranges, not the gap between the medians - that is the part the noise cannot
// explain away.
if(arg('compare')){
 const files=A.slice(A.indexOf('--compare')+1).filter(f=>!f.startsWith('--')).slice(0,2)
 if(files.length<2){console.error('node tools/perf.mjs --compare <before.json> <after.json>');process.exit(2)}
 const [X,Y]=files.map(f=>JSON.parse(fs.readFileSync(f,'utf8')))
 console.log('BEFORE  '+files[0]+'\n        '+X.label+'  ('+X.when+')  tree '+(X.build?.tree||'?')
  +'  machine '+JSON.stringify(X.machine?.start||{}))
 console.log('AFTER   '+files[1]+'\n        '+Y.label+'  ('+Y.when+')  tree '+(Y.build?.tree||'?')
  +'  machine '+JSON.stringify(Y.machine?.start||{}))
 if(X.seed!==Y.seed)console.log('\n!! DIFFERENT SEEDS ('+X.seed+' vs '+Y.seed+'). These are two '
  +'different cities and nothing below is a comparison.')
 if(X.build?.tree===Y.build?.tree)console.log('\n!! THE SAME TREE HASH. Either nothing changed, or '
  +'the "after" run measured the "before" build.')
 const cmp=(label,a,b2,unit='',lowerBetter=true)=>{
  if(!a||!b2||a.n===0||b2.n===0)return console.log('  '+label.padEnd(13)+' (missing)')
  const overlap=!(a.hi<b2.lo||b2.hi<a.lo)
  const pc=a.med?r2((b2.med-a.med)/a.med*100):null
  let say
  // A RUN OF ONE REPEAT HAS NO RANGE, so every range is a point and every pair of points is
  // "disjoint" - which would have this print "WORSE by 0.4%" about pure noise. That is the exact
  // failure this whole tool exists to avoid, so it is caught here rather than reasoned about later.
  if(a.n<2||b2.n<2)say='NO CONFIDENCE - '+(a.n<2?'the before':'the after')+' run has one repeat, so '
   +'it has no spread and nothing can be concluded from the difference. Re-run with --repeats 3.'
  else if(a.med===b2.med&&a.lo===b2.lo&&a.hi===b2.hi)say='identical'
  else if(overlap)say='CANNOT TELL - the two runs overlap ('+r2(a.lo)+'..'+r2(a.hi)+' vs '+r2(b2.lo)+'..'
   +r2(b2.hi)+'), so this machine cannot separate them'
  else{
   const gap=b2.lo>a.hi?b2.lo-a.hi:a.lo-b2.hi
   const dir=b2.med>a.med?'up':'down'
   const good=lowerBetter?(dir==='down'):(dir==='up')
   say=(good?'BETTER':'WORSE')+' - '+dir+' by at least '+r2(Math.abs(gap/a.med*100))+'% (ranges do not overlap)'
  }
  console.log('  '+label.padEnd(13)+String(r2(a.med)).padStart(10)+' -> '+String(r2(b2.med)).padStart(10)
   +unit+'  '+(pc==null?'':(pc>0?'+':'')+pc+'%').padStart(8)+'   '+say)
 }
 console.log('\nCPU AVAILABLE TO THE PAGE (if these differ, the two runs were taken on two different machines)')
 cmp('cpu probe',X.cpuProbe,Y.cpuProbe,' ms')
 console.log('\nWORLD GENERATION (the trustworthy half)')
 for(const k of ['bootColdMs','bootWarmMs','chunkColdMs','chunkWarmMs','perChunkMs','meshChunkMs','meshGroundMs'])
  cmp(k,X.generation?.[k],Y.generation?.[k],' ms')
 console.log('\nTHE SAME WORK PER UNIT OF CPU - the comparison that survives different machine loads')
 if(!X.normalised||!Y.normalised)console.log('  (one of these runs predates the normalised figures, '
  +'so this section is empty. The raw milliseconds above are NOT comparable unless the cpu probes '
  +'match - check that line first.)')
 else for(const k in X.normalised)if(k!=='note')cmp(k,X.normalised[k],Y.normalised[k],'')
 console.log('\nARRIVING SOMEWHERE NEW')
 for(const k in (X.streaming||{}))cmp(k,X.streaming[k],Y.streaming?.[k],' ms')
 for(const name in (X.summary||{})){
  const a=X.summary[name],b2=Y.summary?.[name]
  if(!a||a.failed||!b2||b2.failed){console.log('\n--- '+name+': missing from one of the two runs');continue}
  console.log('\n--- '+name)
  cmp('fps',a.fps,b2.fps,' fps',false)
  cmp('p50',a.p50ms,b2.p50ms,' ms')
  cmp('p95',a.p95ms,b2.p95ms,' ms')
  cmp('p99',a.p99ms,b2.p99ms,' ms')
  cmp('worst frame',a.worstMs,b2.worstMs,' ms')
  cmp('draw calls',a.callsStill,b2.callsStill,'')
  cmp('triangles',a.trisStill,b2.trisStill,'')
  cmp('quality',a.quality,b2.quality,'',false)
  cmp('pixels',a.pixels,b2.pixels,'',false)
  cmp('heap',a.heapMB,b2.heapMB,' MB')
  cmp('geometries',a.geometries,b2.geometries,'')
  if(a.zone!==b2.zone)console.log('  !! the zone at this point changed: '+a.zone+' -> '+b2.zone
   +'. The world moved under the baseline; this point is no longer the same place.')
 }
 if(X.selfTest)console.log('\nThe BEFORE run could not see a change smaller than: fps '
  +X.selfTest.fpsGapPct+'%, p95 '+X.selfTest.p95GapPct+'%, draw calls '+X.selfTest.callsGapPct
  +'%, triangles '+X.selfTest.trisGapPct+'%. Anything smaller than that above is not a finding.')
 process.exit(0)
}

// ---------------------------------------------------------------------------------------------
// IN-PAGE MEASUREMENTS.

// How much CPU this process is actually getting. A fixed arithmetic loop, timed three times, and the
// FASTEST taken - the fastest is the one least interrupted, so it tracks availability rather than
// luck. If this number moves between repeats, the machine moved, and so did everything else.
const CPU_PROBE=`
 let best=1e9
 for(let k=0;k<3;k++){const t=performance.now();let s=0
  for(let i=1;i<2000000;i++)s+=Math.sqrt(i%9973)
  const d=performance.now()-t;if(d<best)best=d;if(s<0)return -1}
 return Math.round(best*100)/100`

// WORLD GENERATION, measured as arithmetic. No GPU, no vsync, no compositor: `generate` is a pure
// function of the seed, with no cache behind it, so calling it again costs exactly what it cost the
// first time and two runs of this are comparable even when nothing else is.
// Chunks are generated one at a time and timed one at a time, so the result is a DISTRIBUTION over
// chunks rather than a total divided by a count - a single pathological chunk (a castle, a mine, a
// bridge) is then visible as a p95 instead of hiding inside a mean.
const GEN_PROBE=seed=>`
 // THE CACHE IS THE TRAP HERE, AND IT IS A BIG ONE.
 // city/terrain.js keeps MODULE-LEVEL caches - corners, wet, hills, grids, ends - keyed by seed and
 // chunk, up to forty thousand entries. So generating the same chunk a second time is served warm
 // and costs a fraction of what it cost cold. The first draft of this probe timed the batch three
 // times and kept the fastest, which is exactly the wrong thing to do: it reported 0.026 ms a chunk
 // where the cold cost is 0.2 - an eightfold error, in the flattering direction, on the metric this
 // whole report leans on.
 //
 // The way out is a FRESH MODULE GRAPH: importing with a unique query string gives a new instance of
 // world.js and everything under it, with every cache empty. That is the only way to measure cold
 // generation more than once in one page, and it is what the cold figures below use.
 const cold=await import('./city/world.js?cold='+Math.random())
 const warm=await import('./city/world.js')
 // The two chunk sets are DISJOINT and neither overlaps the opening block the page generated while
 // it was loading, so "cold" means cold.
 const setA=[],setB=[]
 for(const [ci,cj] of [[13,8],[14,10],[-8,12],[4,0],[3,5],[-7,-7],[6,-4],[0,-15]])
  for(let di=0;di<3;di++)for(let dj=0;dj<3;dj++)setA.push([ci+di,cj+dj])
 for(const [i,j] of setA)setB.push([i+300,j+300])
 // COLD, as one block: 72 chunks is about 15 ms, comfortably clear of the clock's resolution, and
 // this is the number a later run should be compared against.
 let t=performance.now();for(const [i,j] of setA)cold.generate(${seed},i,j)
 const chunkColdMs=performance.now()-t
 // WARM, the same 72 again: what re-entering a district you have already been through costs.
 t=performance.now();for(const [i,j] of setA)cold.generate(${seed},i,j)
 const chunkWarmMs=performance.now()-t
 // chunk by chunk on a SECOND virgin set, for the shape of the distribution over chunks. One chunk
 // is around a fifth of a millisecond, which is near the clock's resolution, so read these as a
 // shape and chunkColdMs as the magnitude.
 const each=[]
 for(const [i,j] of setB){const u=performance.now();cold.generate(${seed},i,j);each.push(performance.now()-u)}
 // A COLD WORLD BOOT - new World() generates the opening block, which is what a player waits through
 // before the garage lets them out. One cold one (a fresh module), then nine warm, so the cache's
 // share of it is visible rather than assumed.
 const cold2=await import('./city/world.js?cold='+Math.random())
 t=performance.now();new cold2.World(${seed});const bootColdMs=performance.now()-t
 t=performance.now();for(let k=0;k<9;k++)new warm.World(${seed})
 const bootWarmMs=(performance.now()-t)/9
 // ARRIVING SOMEWHERE NEW: one stream of radius 3 into territory a fresh world has never seen, at
 // each place a scenario is measured at. A fresh module for each, so one place's caches never pay
 // for the next one's. Kept per place: these differ by place far more than they differ by run, and
 // averaging them would throw away the only interesting thing about them.
 const streams={}
 for(const [k,x,y] of [['cruise',-360,600],['highway',216,24],['traffic',648,408],['junction',168,264]]){
  const m=await import('./city/world.js?cold='+Math.random())
  const w=new m.World(${seed})
  const u=performance.now();w.stream(x,y,3);streams[k]=performance.now()-u
 }
 return {chunkColdMs,chunkWarmMs,chunkEach:each,chunks:setA.length,
  bootColdMs,bootWarmMs,streamMs:streams}`

// THE COST OF BUILDING A CHUNK'S MESH - the metric the terrain work will move most.
//
// `world.generate` decides WHERE things are; `third.chunk(b)` turns one chunk into geometry, and
// `third.groundOf(b)` is the terrain surface inside it - the grid of heights the cars drive on,
// turned into triangles. Adding elevation detail lands here, not in `generate`. Both are plain CPU
// work on a cached object, so they repeat far better than any frame number.
//
// The chunks built are FAR from the player, so the game's own streaming loop drops them again on
// its next pass and nothing measured here is left in the scene. They are also dropped explicitly,
// because leaving geometry behind in a shared instrument is how the next agent inherits a leak.
const MESH_PROBE=seed=>`
 const d=window.__dev,third=d.third
 if(!third)return null
 const W=await import('./city/world.js')
 const spots=[[13,8],[14,10],[-8,12],[4,0],[3,5],[-7,-7],[6,-4],[0,-12]]
 const blocks=spots.map(([i,j])=>W.generate(${seed},i+120,j+120))   // far away: nothing live here
 const made=[]
 const chunkMs=[],groundMs=[],tris=[]
 for(const b of blocks){
  let t=performance.now();const gm=third.groundOf(b);groundMs.push(performance.now()-t)
  // COUNT THE TRIANGLES, NOT THE VERTICES. This divided position.count by three and reported
  // 56.33 triangles per chunk for every chunk in the world - a fractional triangle count, which is
  // the tell. The ground mesh is INDEXED: 13 x 13 = 169 grid vertices (the terrain.js sample grid),
  // drawn as 12 x 12 x 2 = 288 triangles through an index buffer. 169/3 is 56.33. An indexed
  // geometry's triangle count is in its INDEX, and a number that comes out fractional should never
  // have been written down as a count of anything.
  if(gm&&gm.geometry){
   const G2=gm.geometry
   const n=G2.index?G2.index.count:(G2.attributes&&G2.attributes.position?G2.attributes.position.count:0)
   if(n)tris.push(n/3)
  }
  if(gm&&gm.geometry)gm.geometry.dispose()
  third.chunks.delete(b.id)
  t=performance.now();const e=third.chunk(b);chunkMs.push(performance.now()-t)
  if(e)made.push([b.id,e])
 }
 for(const [id,e] of made){try{third.dropChunk(e)}catch(_){};third.chunks.delete(id)}
 return {chunkMs:chunkMs,groundMs:groundMs,groundTris:tris,n:blocks.length}`

// One frame's worth of draw calls and triangles, and the frame times around it.
//
// three.js resets `renderer.info` at the START of every render() while autoReset is on, so reading
// it from a rAF callback reports only the LAST render of the frame - and this game renders the
// world and then the chase camera over it. So autoReset goes OFF and the counters are reset by this
// probe once per frame instead, which makes `calls` the whole frame rather than the tail of it.
// It is put back afterwards; nothing in the game reads info, but leaving an instrument switched on
// in a shared tree is how the next agent inherits a mystery.
const FRAME_PROBE=ms=>`
 const d=window.__dev,gl=d.third&&d.third.gl
 const was=gl?gl.info.autoReset:null
 if(gl){gl.info.autoReset=false;gl.info.reset()}
 const out=await new Promise(res=>{
  const dts=[],calls=[],tris=[],qs=[]
  let prev=performance.now(),t0=prev,first=true
  const tick=()=>{
   const now=performance.now()
   if(first){first=false}                 // drop the first interval: it spans the setup, not a frame
   else{
    dts.push(now-prev)
    if(gl){calls.push(gl.info.render.calls);tris.push(gl.info.render.triangles)}
    qs.push(d.city.quality==null?1:d.city.quality)
   }
   prev=now
   if(gl)gl.info.reset()
   if(now-t0<${ms})requestAnimationFrame(tick)
   else res({dts,calls,tris,qs,spanMs:now-t0})
  }
  requestAnimationFrame(tick)
 })
 if(gl)gl.info.autoReset=was
 const p=d.g.p
 out.heap=performance.memory?performance.memory.usedJSHeapSize:null
 out.geometries=gl?gl.info.memory.geometries:null
 out.textures=gl?gl.info.memory.textures:null
 out.programs=gl&&gl.info.programs?gl.info.programs.length:null
 out.cars=d.g.cars.length
 out.cops=d.g.cars.filter(a=>a.who==='police').length
 out.level=d.g.level
 out.at=[Math.round(p.x),Math.round(p.y)]
 out.speed=Math.round(p.v*10)/10
 out.zone=(d.g.world.at(p.x,p.y)||{}).zone||null
 out.pixels=d.third&&d.third.canvas?d.third.canvas.width*d.third.canvas.height:null
 return out`

// ---------------------------------------------------------------------------------------------
// ONE REPEAT: one browser, every scenario, in a rotated order.
async function runRepeat(n,order){
 const before=machine()
 const url='http://127.0.0.1:0/'   // replaced below - cdp.serve gives us our own port
 const {serve}=await import('./cdp.mjs')
 let srv=null,base=''
 // A server of our own, so a measurement never depends on somebody else's editor still serving the
 // repo on 5502 - and never competes with it either.
 try{const s=await serve();srv=s.srv;base=s.url}catch{base='http://127.0.0.1:5502'}
 const page=base+'/index.html?seed='+SEED+'&dev=1&v='+Date.now()
 const t0=Date.now()
 const b=await open(page,{w:1280,h:800})
 const rep={repeat:n,order,machineBefore:before,scenarios:{},errors:[]}
 try{
  // the page is up; wait for the game to be startable the way look.mjs learned to
  // Clock-bounded, each probe on cdp.mjs's short budget. 320 tries of a call that could wait for
  // ever was not an 80-second poll, and THIS tool reports timings: a hang that reads as a slow
  // machine is the single most misleading thing it could produce.
  const readyR=await until(()=>b.probe('!!window.SC'),{ms:80000,what:'window.SC'})
  const ready=readyR.ok
  if(!ready){
   // A THIRD CAUSE, and it is neither of the two below: chrome never answered at all. That asserts
   // nothing about the machine OR the build, so it must not be reported as either of them.
   if(readyR.why==='no answer')throw new Error(readyR.explain())
   // TWO VERY DIFFERENT CAUSES WEAR THIS ONE SYMPTOM, and telling them apart is most of the value of
   // this message. Either the machine is too busy to finish loading the page (fifteen other agents,
   // several of them driving browsers) - or somebody has just broken `city/`, and a module that
   // throws on import never reaches the line that assigns window.SC. The first is a statement about
   // the machine; the second is a statement about the build, and reporting one as the other sends
   // the next agent looking in the wrong place for an hour. So: say what the page said.
   const errs=b.errors.slice(0,4)
   throw new Error('window.SC never appeared in 80 s. '+(errs.length
    ? 'THE PAGE THREW, so this is the build and not the machine: '+errs.join(' | ')
    : 'The page logged no error, so this is most likely the machine - it was at load '
      +machine().load1+' with '+machine().browsers+' headless browsers up. Nothing here says the '
      +'game is broken.'))
  }
  rep.pageReadyMs=Date.now()-t0

  // CPU availability and world generation FIRST, before anything has been drawn: these are the
  // numbers worth having, so they are taken while the page is at its quietest.
  rep.cpu=await b.eval(CPU_PROBE)
  rep.gen=await b.eval(GEN_PROBE(SEED))

  if(!CHEAP){
   await b.eval(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return true}
    const el=document.getElementById('crewGo')||[...document.querySelectorAll('button')]
     .find(x=>x.textContent.trim().toLowerCase()==='play')
    if(el)el.click();return !!el`)
   const ranR=await until(()=>b.probe('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)'),
    {ms:15000,what:'the game clock (__dev.g.t)'})
   if(!ranR.ok)throw new Error(ranR.explain()+(ranR.why==='said no'
    ? ' A paused game measures beautifully and tells you nothing.':''))
   // the behind-the-car view, noon, so every repeat draws the same kind of picture
   await b.eval(`__dev.prefs.view=4;__dev.clock('noon');return 1`)
   await sleep(800)
   // the geometry cost of a chunk, taken before any scenario has moved the car
   try{rep.mesh=await b.eval(MESH_PROBE(SEED))}catch(e){rep.errors.push('mesh probe: '+e.message)}

   for(const name of order){
    const s=SCENARIOS[name]
    try{rep.scenarios[name]=await scenario(b,name,s)}
    catch(e){rep.scenarios[name]={failed:String(e.message||e)};rep.errors.push(name+': '+e.message)}
   }
  }
  if(b.errors.length)rep.pageErrors=b.errors.slice(0,5)
 }finally{
  await b.close()
  if(srv)try{srv.close()}catch{}
 }
 rep.machineAfter=machine()
 return rep
}

// ONE SCENARIO. Put the car where it belongs, set the world up, let it settle, then take a still
// sample (standing, so geometry is deterministic) and a moving sample (throttle held, so physics,
// traffic, streaming and the AI are all doing their work).
async function scenario(b,name,s){
 const [x,y]=s.at
 // Clear the heat and the chase before teleporting. A pursuit has hold of the car and drags it back,
 // and a teleport that silently did not take photographs and measures PERFECTLY while reporting
 // somewhere else entirely - look.mjs learned this the hard way, so the arrival is verified.
 let off=1e9
 for(let t=1;t<=3;t++){
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null
   if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
  await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
  await sleep(1400)
  const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
  off=Math.hypot(p[0]-x,p[1]-y)
  if(off<=14)break
  if(t===3)throw new Error(`the teleport to ${x},${y} did not take - the car is ${off.toFixed(0)} m `
   +`away. Numbers from here would be of somewhere else, so none were taken.`)
  await sleep(900)
 }
 // where we actually landed, read BEFORE any driving. The zone after a sample is the zone the car
 // drove INTO, which is a different question and was briefly reported as though it were this one.
 const arrivedZone=await b.eval(`const d=window.__dev
  return (d.g.world.at(d.g.p.x,d.g.p.y)||{}).zone||null`)
 // the scenario's own conditions
 await b.eval(`const d=window.__dev,g=d.g
  g.density=${s.density??1}
  ${s.heat?`g.level=1;g.escalate(${s.heat})`:'g.level=0;g.heat=0'}
  return 1`)
 // let the world settle: chunks finish and traffic repopulates round the new position
 await sleep(1600)

 // ---- THE STILL SAMPLE GOES FIRST, AND THAT ORDER IS THE WHOLE POINT OF IT ------------------
 // It used to go last, after the moving sample, and the first baseline run exposed what that cost:
 // six seconds of held throttle carries the car 190 to 240 m, so the "still" geometry was being
 // read 200 m down the road - a different place every repeat, in a different zone (the highway
 // scenario started on the expressway at 216,24 and the still sample was taken at 215,211, which is
 // The Heights). Draw calls and triangle counts are only deterministic AT A FIXED PLACE WITH A
 // FIXED CAMERA; read somewhere the car happened to coast to, they are as noisy as frame rate and
 // the "exact" verdict this tool prints next to them is a lie.
 //
 // So: stand still at the arrival point, settle, and read the geometry there. THIS is the sample a
 // later run should be compared against first, and it is the only one that can repeat exactly.
 // ITS OWN BUDGET, because this call deliberately asks the PAGE to wait. cdp.mjs's measured ceiling
 // covers a round trip, not a sampling window the caller chose: a probe is the time it was asked for
 // plus the standard slack, so --seconds can be raised without the guard turning honest work into a
 // timeout. That mistake has already killed two honest checks in this repo (MACHINE.md).
 const still=await b.eval(FRAME_PROBE(1500),{timeoutMs:1500+120000})

 // ---- THEN THE MOVING SAMPLE ----------------------------------------------------------------
 // Throttle held, so physics, traffic, the police AI and chunk streaming are all doing their work
 // while the frames are counted. Where the car ends up is recorded, not controlled.
 if(s.heat){
  // A PURSUIT WITH NO POLICE IN IT IS NOT A PURSUIT. The spawner works to a budget that grows with
  // time at a wanted level, so the cars arrive over several seconds - and measuring before they do
  // measures ordinary driving while calling it a chase, which is the same class of mistake as
  // photographing a paused game. The heat is kept topped up and the police waited for; however many
  // turn up is RECORDED rather than assumed, because at speed the car outruns them and the honest
  // answer on this build is two or three cars, not six.
  await b.eval(`for(const t of ['keydown'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyW',key:'w',bubbles:true}));return 1`)
  for(let w=0;w<14;w++){
   await b.eval(`const g=window.__dev.g;g.level=Math.max(g.level,1);g.escalate(${s.heat});return 1`)
   const n=await b.eval(`return window.__dev.g.cars.filter(a=>a.who==='police'&&a.hp>0).length`)
   if(n>=4)break
   await sleep(1000)
  }
 }else{
  await b.eval(`for(const t of ['keydown'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyW',key:'w',bubbles:true}));return 1`)
  await sleep(1800)
 }
 if(s.speed)await b.eval(`const p=window.__dev.g.p;p.v=Math.max(p.v,${s.speed});return Math.round(p.v)`)
 await sleep(400)
 const cpu=await b.eval(CPU_PROBE)           // what the machine was giving us AT THIS MOMENT
 const moving=await b.eval(FRAME_PROBE(Math.round(SECONDS*1000)),{timeoutMs:Math.round(SECONDS*1000)+120000})
 await b.eval(`for(const t of ['keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyW',key:'w',bubbles:true}))
  const p=window.__dev.g.p;p.v=0;p.vx=0;p.vy=0;return 1`)

 return {at:s.at,what:s.what,arrivedOffBy:r2(off),arrivedZone,cpuMs:cpu,
  moving:fold(moving),still:fold(still),mirrors:s.mirrors||null}
}

// One sample's raw arrays folded into the numbers the brief asks for. The frame-time percentiles
// are of the sample's own frames; the repeat-to-repeat spread of those percentiles is what the
// verdicts are worked out from later.
function fold(s){
 const dts=s.dts||[]
 const qMoved=s.qs&&s.qs.length?(Math.max(...s.qs)!==Math.min(...s.qs)):false
 return {
  frames:dts.length, spanMs:r2(s.spanMs),
  fps:dts.length?r2(dts.length*1000/s.spanMs):null,
  p50:r2(pct(dts,.5)), p95:r2(pct(dts,.95)), p99:r2(pct(dts,.99)),
  worst:r2(dts.length?Math.max(...dts):null), best:r2(dts.length?Math.min(...dts):null),
  // A FRAME WITH ZERO DRAW CALLS IS NOT A FRAME THAT DREW NOTHING - IT IS A FRAME THE GAME SKIPPED.
  // main.js only renders when `now-last>6`, so on a busy machine some animation frames pass without
  // the game drawing at all. Counting those as "0 draw calls" dragged the median to 0 and the
  // baseline printed `draw calls [0 .. 463]`, which reads as a catastrophic regression and is in
  // fact the renderer being asked nothing. Skipped frames are excluded from the geometry figures
  // and counted separately, because how MANY were skipped is itself worth knowing.
  calls:med((s.calls||[]).filter(c=>c>0)), tris:med((s.tris||[]).filter(c=>c>0)),
  framesDrawn:(s.calls||[]).filter(c=>c>0).length,
  framesSkipped:(s.calls||[]).filter(c=>!c).length,
  callsMax:s.calls&&s.calls.length?Math.max(...s.calls):null,
  trisMax:s.tris&&s.tris.length?Math.max(...s.tris):null,
  quality:s.qs&&s.qs.length?med(s.qs):null, qualityMoved:qMoved,
  pixels:s.pixels, heapMB:s.heap?r2(s.heap/1048576):null,
  geometries:s.geometries, textures:s.textures, programs:s.programs,
  cars:s.cars, cops:s.cops, level:s.level, speed:s.speed, zone:s.zone, at:s.at,
 }
}

// ---------------------------------------------------------------------------------------------
const stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)
const out={tool:'tools/perf.mjs', label:LABEL, seed:SEED, when:new Date().toISOString(), build:build(),
 repeats:REPEATS, secondsPerSample:SECONDS, cheap:CHEAP, scenarios:WANTED, runs:[]}

say('perf: '+LABEL+'  seed '+SEED+'  '+REPEATS+' repeat(s) x '+WANTED.length+' scenario(s)'
 +(CHEAP?'  [cheap: generation and streaming only, no GPU]':''))
say('build: '+JSON.stringify(out.build))
say('machine at the start: '+JSON.stringify(machine()))
say('')
// REPEATS MEANS SUCCESSFUL REPEATS, AND IT HAS TO, IN A TREE FIFTEEN AGENTS ARE EDITING.
// The first attempt at this baseline lost three of its four repeats to three DIFFERENT half-applied
// edits in `city/` - `kerbLine is not defined`, then `missing ) after argument list`, then
// `Cannot access 'natural' before initialization`. None of them was a fault in the game; each was a
// file caught between two saves, and each was gone again within a minute. A harness that discards a
// repeat for that and carries on returns one usable sample and calls it a baseline. So a failed
// repeat is RETRIED, up to twice as many attempts as repeats asked for, and every attempt - failed
// ones included - is kept in the record, because "three of seven attempts hit a broken tree" is
// itself the most important thing this run has to say about the conditions it was taken in.
const MAX_ATTEMPTS=REPEATS*2+2
let got=0
for(let n=1;n<=MAX_ATTEMPTS&&got<REPEATS;n++){
 // ROTATE THE ORDER. If the machine gets busier while this runs, an unrotated order charges all of
 // that drift to whichever scenario is last, and the report then says the pursuit is expensive when
 // what it measured was the clock.
 const order=WANTED.map((_,i)=>WANTED[(i+n-1)%WANTED.length])
 say('repeat '+n+'/'+REPEATS+'  order: '+order.join(' -> '))
 try{
  const r=await runRepeat(n,order)
  out.runs.push(r)
  got++
  say('  cpu probe '+r.cpu+' ms   cold boot '+r2(r.gen.bootColdMs)+' ms   '
   +'72 chunks cold '+r2(r.gen.chunkColdMs)+' warm '+r2(r.gen.chunkWarmMs)+' ms'
   +(r.mesh?'   chunk mesh '+r2(med(r.mesh.chunkMs))+' ms  ground mesh '+r2(med(r.mesh.groundMs))+' ms':''))
  for(const k of order){
   const v=r.scenarios[k]
   if(!v){continue}
   if(v.failed){say('  '+k.padEnd(9)+' FAILED: '+v.failed);continue}
   say('  '+k.padEnd(9)+' moving '+String(v.moving.fps).padStart(5)+' fps  p95 '
    +String(v.moving.p95).padStart(6)+' ms  calls '+String(v.still.calls).padStart(5)
    +'  tris '+String(v.still.tris).padStart(7)+'  q '+v.still.quality
    +'  cars '+v.moving.cars+(v.moving.cops?' cops '+v.moving.cops:'')
    +'  @'+v.moving.at+' '+(v.moving.zone||'?'))
  }
 }catch(e){
  say('  attempt '+n+' FAILED: '+e.message)
  out.runs.push({repeat:n,order,failed:String(e.message||e)})
 }
 say('')
}

// ---------------------------------------------------------------------------------------------
// THE SUMMARY. Distributions, not numbers, and a verdict on each.
const ok=out.runs.filter(r=>!r.failed)
const pull=(f)=>ok.map(f).filter(v=>v!=null&&Number.isFinite(v))
out.machine={start:out.runs[0]?.machineBefore||machine(),end:machine()}
out.cpuProbe=spread(pull(r=>r.cpu))
out.cpuProbe.verdict=verdict(out.cpuProbe)
// EVERY FIGURE HERE IS ONE-PER-REPEAT, so its spread is the INSTRUMENT'S repeatability and the
// verdict means what it says. The earlier draft pooled the per-chunk timings and then asked how
// widely they varied - which came back "9267%, unusable" about a perfectly good measurement, because
// what it had measured was that a castle chunk costs more than a field chunk. That is the
// population, not the noise. Keep the two apart: aggregate within a repeat, compare across repeats.
const genBatch=ok.map(r=>r.gen?.chunkColdMs).filter(v=>v!=null)
out.generation={
 bootColdMs:  spread(ok.map(r=>r.gen?.bootColdMs).filter(v=>v!=null)),
 bootWarmMs:  spread(ok.map(r=>r.gen?.bootWarmMs).filter(v=>v!=null)),
 chunkColdMs: spread(genBatch),
 chunkWarmMs: spread(ok.map(r=>r.gen?.chunkWarmMs).filter(v=>v!=null)),
 perChunkMs:  spread(genBatch.map(v=>v/(ok[0]?.gen?.chunks||72))),
 meshChunkMs: spread(ok.map(r=>r.mesh?med(r.mesh.chunkMs):null).filter(v=>v!=null)),
 meshGroundMs:spread(ok.map(r=>r.mesh?med(r.mesh.groundMs):null).filter(v=>v!=null)),
}
for(const k in out.generation)out.generation[k].verdict=verdict(out.generation[k])
// ---- THE SAME WORK, DIVIDED BY WHAT THE MACHINE WAS GIVING US ------------------------------
// The baseline's first two runs came fourteen minutes apart and the machine between them went from
// load 11.8 with 2.2 GB free to load 34.5 with 116 MB free. Cold chunk generation read 1.17 ms and
// then 6.26 ms. Both figures are true and neither is comparable, because most of the difference is
// the Mac, not the world.
//
// But the cpu probe is the SAME arithmetic every run, and chunk generation is arithmetic too, so
// dividing one by the other cancels whatever share of the machine this process was getting. The
// ratio is dimensionless - "how much chunk generation costs, in units of a fixed arithmetic loop" -
// and it is the only figure in this report that survives being taken on a machine under a swarm.
// On those two runs: 1.17/1.15 = 1.02, then 6.26/2.10 = 2.98. The raw numbers differ by 5.3x and
// the normalised ones by 2.9x, and the 2.9 is the part that is about the world.
//
// It is not magic. Swap pressure, cache misses and GPU contention do not divide out, and the probe
// is single-threaded arithmetic while generation also allocates. Treat it as the best available
// comparison across two differently loaded runs, not as a controlled one.
out.normalised={note:'each figure divided by that repeat\'s cpu probe. Dimensionless. This is the '
 +'only comparison in this report that survives two runs taken at different machine loads - but it '
 +'cancels CPU share only, not swap pressure or memory contention.'}
{const per=(f)=>spread(ok.map(r=>{const c=r.cpu,v=f(r);return c&&v!=null?v/c:null}).filter(v=>v!=null))
 for(const [k,f] of [['bootCold',r=>r.gen?.bootColdMs],['chunkCold72',r=>r.gen?.chunkColdMs],
   ['perChunk',r=>r.gen?.chunkColdMs/(r.gen?.chunks||72)],['meshChunk',r=>r.mesh?med(r.mesh.chunkMs):null],
   ['meshGround',r=>r.mesh?med(r.mesh.groundMs):null],
   ['streamCruise',r=>r.gen?.streamMs?.cruise],['streamJunction',r=>r.gen?.streamMs?.junction]]){
  const sp=per(f);sp.verdict=verdict(sp);out.normalised[k]=sp}}
// streaming is kept per place, because it differs by place far more than by run
out.streaming={}
for(const k of ['cruise','highway','traffic','junction']){
 const sp=spread(ok.map(r=>r.gen?.streamMs?.[k]).filter(v=>v!=null))
 sp.verdict=verdict(sp);out.streaming[k]=sp
}
// and the SHAPE of the per-chunk distribution within a run, which is a property of the world rather
// than of the machine: worth recording so a later run can see whether one kind of chunk got dearer.
{const all=ok.flatMap(r=>r.gen?.chunkEach||[])
 out.chunkShape={n:all.length,p50:r2(pct(all,.5)),p95:r2(pct(all,.95)),max:r2(all.length?Math.max(...all):null),
  note:'the distribution over CHUNKS inside one run, not the run-to-run noise. One chunk costs about '
   +'a sixth of a millisecond, which is at the clock resolution, so read these as the shape of the '
   +'distribution and chunkBatchMs as the magnitude.'}
 const g=ok.flatMap(r=>r.mesh?.groundTris||[])
 if(g.length)out.groundTrisPerChunk={med:med(g),lo:Math.min(...g),hi:Math.max(...g),n:g.length,
  all:[...new Set(g)].sort((a2,b3)=>a2-b3)}}
out.summary={}
for(const name of WANTED){
 const got=ok.map(r=>r.scenarios&&r.scenarios[name]).filter(v=>v&&!v.failed)
 if(!got.length){out.summary[name]={failed:'no successful repeat'};continue}
 const S={what:SCENARIOS[name].what,at:SCENARIOS[name].at,
  zone:got[0].arrivedZone||got[0].still.zone,zoneAfterDriving:got[0].moving.zone,
  drovePastTo:got[0].moving.at,repeats:got.length,
  qualityMoved:got.some(v=>v.moving.qualityMoved||v.still.qualityMoved)}
 const mk=(path,label,exactable)=>{
  const sp=spread(got.map(v=>path(v)));sp.verdict=verdict(sp,{exactable});S[label]=sp;return sp
 }
 mk(v=>v.moving.fps,'fps')
 mk(v=>v.moving.p50,'p50ms')
 mk(v=>v.moving.p95,'p95ms')
 mk(v=>v.moving.p99,'p99ms')
 mk(v=>v.moving.worst,'worstMs')
 mk(v=>v.still.calls,'callsStill',true)
 mk(v=>v.still.tris,'trisStill',true)
 mk(v=>v.moving.calls,'callsMoving')
 mk(v=>v.moving.tris,'trisMoving')
 mk(v=>v.still.quality,'quality',true)
 mk(v=>v.still.pixels,'pixels',true)
 mk(v=>v.moving.heapMB,'heapMB')
 mk(v=>v.still.geometries,'geometries')
 mk(v=>v.still.textures,'textures',true)
 mk(v=>v.moving.cars,'cars')
 mk(v=>v.moving.cops,'cops')
 mk(v=>v.cpuMs,'cpuMs')
 out.summary[name]=S
}
// The instrument against itself: cruise and noise are the same scenario run twice, so whatever
// separates them is this harness, not the game.
if(out.summary.cruise&&out.summary.noise&&!out.summary.cruise.failed&&!out.summary.noise.failed){
 const a=out.summary.cruise,b2=out.summary.noise
 const gap=(x,y)=>x.med&&y.med?r2(Math.abs(x.med-y.med)/((x.med+y.med)/2)*100):null
 out.selfTest={
  note:'cruise and noise are the SAME scenario measured twice in the same browser. The gap between '
   +'them is this harness measuring itself: a later change smaller than this gap is not something '
   +'this tool can see on this machine.',
  fpsGapPct:gap(a.fps,b2.fps), p95GapPct:gap(a.p95ms,b2.p95ms),
  callsGapPct:gap(a.callsStill,b2.callsStill), trisGapPct:gap(a.trisStill,b2.trisStill),
 }
}

const jsonPath=arg('json')&&arg('json')!==true?String(arg('json'))
 :path.join(ROOT,'perf','perf-'+stamp+'.json')
fs.mkdirSync(path.dirname(jsonPath),{recursive:true})
fs.writeFileSync(jsonPath,JSON.stringify(out,null,1))

// --- printed summary -------------------------------------------------------------------------
const line=(l,sp,unit='')=>{
 if(!sp||sp.n===0)return console.log('  '+l.padEnd(12)+'  (no samples)')
 const g=sp.verdict?sp.verdict.grade:'?'
 console.log('  '+l.padEnd(12)+String(r2(sp.med)).padStart(10)+unit
  +'  ['+r2(sp.lo)+' .. '+r2(sp.hi)+']  n='+sp.n+'  '+g
  +(g==='UNUSABLE'||g==='weak'?'  <-- '+sp.verdict.note:''))
}
console.log('')
console.log('================ PERFORMANCE: '+LABEL+' (seed '+SEED+') ================')
console.log('repeats '+ok.length+' good of '+out.runs.length+' attempted   '+SECONDS
 +' s per moving sample')
{const bad=out.runs.filter(r=>r.failed)
 if(bad.length){console.log('attempts lost, and to what - this is a statement about the conditions, '
  +'not about the game:')
  for(const r of bad)console.log('  attempt '+r.repeat+': '+r.failed)}}
console.log('build:   '+JSON.stringify(out.build))
console.log('machine: '+JSON.stringify(out.machine.start))
console.log('         (15 other agents are editing city/ while this runs: the tree hash above is '
 +'what was measured)')
console.log('')
console.log('CPU AVAILABLE TO THE PAGE (a fixed arithmetic loop - if this moved, everything moved)')
line('cpu probe',out.cpuProbe,' ms')
console.log('')
console.log('WORLD GENERATION - pure arithmetic, no GPU: the trustworthy half of this report')
line('boot cold',out.generation.bootColdMs,' ms')
line('boot warm',out.generation.bootWarmMs,' ms')
line('72 ch cold',out.generation.chunkColdMs,' ms')
line('72 ch warm',out.generation.chunkWarmMs,' ms')
line('per chunk',out.generation.perChunkMs,' ms')
line('chunk mesh',out.generation.meshChunkMs,' ms')
line('ground mesh',out.generation.meshGroundMs,' ms')
if(out.chunkShape)console.log('  per-chunk shape within a run: p50 '+out.chunkShape.p50+' p95 '
 +out.chunkShape.p95+' max '+out.chunkShape.max+' ms over '+out.chunkShape.n+' chunks')
if(out.groundTrisPerChunk)console.log('  ground-mesh triangles per chunk: median '
 +out.groundTrisPerChunk.med+' over '+out.groundTrisPerChunk.n+' chunks (distinct values: '
 +out.groundTrisPerChunk.all.join(', ')+')')
console.log('')
console.log('THE SAME WORK PER UNIT OF CPU THE PAGE ACTUALLY GOT (dimensionless - compare THESE')
console.log('across two runs taken at different machine loads; the raw ms above are not comparable)')
for(const k in out.normalised)if(k!=='note')line(k,out.normalised[k],'')
console.log('')
console.log('ARRIVING SOMEWHERE NEW - world.stream(x,y,3) into virgin territory, per place')
for(const k in out.streaming)line(k,out.streaming[k],' ms')
console.log('')
for(const name of WANTED){
 const S=out.summary[name]
 if(!S||S.failed){console.log('--- '+name+': '+(S?S.failed:'missing'));continue}
 console.log('--- '+name+' @'+S.at+' ('+(S.zone||'?')+') - '+S.what)
 line('fps',S.fps,' fps')
 line('p50',S.p50ms,' ms')
 line('p95',S.p95ms,' ms')
 line('p99',S.p99ms,' ms')
 line('worst frame',S.worstMs,' ms')
 line('draw calls',S.callsStill,'')
 line('triangles',S.trisStill,'')
 line('quality',S.quality,'')
 line('pixels',S.pixels,'')
 line('heap',S.heapMB,' MB')
 line('geometries',S.geometries,'')
 line('cars',S.cars,'')
 if(S.zoneAfterDriving&&S.zoneAfterDriving!==S.zone)console.log('  (the moving sample ended at '
  +S.drovePastTo+' in '+S.zoneAfterDriving+' - the still figures above are from the fixed point, the '
  +'frame figures are from the drive)')
 if(S.cops&&S.cops.med)line('police',S.cops,'')
 if(S.qualityMoved)console.log('  !! the frame-rate governor CHANGED THE RESOLUTION during a sample '
  +'here, so the fps and frame-time figures above are of two different pictures. Treat them as void.')
 console.log('')
}
if(out.selfTest){
 console.log('THE INSTRUMENT AGAINST ITSELF (cruise vs noise - the same scenario twice)')
 console.log('  fps differ by        '+out.selfTest.fpsGapPct+'%')
 console.log('  p95 differs by       '+out.selfTest.p95GapPct+'%')
 console.log('  draw calls differ by '+out.selfTest.callsGapPct+'%')
 console.log('  triangles differ by  '+out.selfTest.trisGapPct+'%')
 console.log('  -> a later change smaller than these gaps is NOT something this tool can see today.')
 console.log('')
}
console.log('raw numbers: '+jsonPath)
