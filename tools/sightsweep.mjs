// STREET LIFE IS MADE FOR THE PICTURE, NOT FOR THE PREFETCH.
//
// `city/third.js drive()` works out two different distances from the frustum it is about to draw:
//
//   sight  - how far the view sees on the ground: the distance to the furthest corner of the picture
//   reach  - the sight PLUS six tenths of a chunk, which is how far chunk MESHES are built
//
// The margin between them is prefetch and it exists for one reason: a chunk mesh takes frames to
// build (three a frame at most), so it has to be started before it is wanted. Street life has
// nothing to build - `streets.js draw()` makes every box from the clock and the chunk's hash, from
// scratch, every frame - so it needs none of that margin.
//
// It was getting it anyway. `sync()` handed `reach` to the sweep, which adds a chunk's half-diagonal
// of its own (CHUNK_REACH, correctly: every test in it measures to a chunk's CENTRE), and so swept
// 114.9 m round a picture whose furthest corner is 52.1 m away. Measured at seed 413, 648,408,
// view 0, by projecting every box the sweep writes through the very camera that draws the view:
// 19.8% of 355,701 boxes landed inside the picture. The other four in five were made, written into
// the instance buffer and uploaded, only to be clipped.
//
// WHAT THIS CHECK HOLDS, and no one of the four is worth anything without the others:
//
//  1. THE SWEEP IS MADE TO THE SIGHT, asked of the camera rather than read off the source. The sight
//     is recovered from the orthographic camera's own frustum and its own elevation - the elevation
//     being where the eye sits above the point it looks at - so this check names no expression in
//     any file and follows the camera if the camera changes. What the sweep may add on top of the
//     sight is a CHUNK'S HALF-DIAGONAL, measured off the world's own chunk grid, because every
//     distance test in the sweep is to a chunk's CENTRE. Hand the mesh radius back to the sweep and
//     the margin becomes a chunk and a half, and this goes red.
//
//  2. NOTHING THAT COULD APPEAR IN THE PICTURE IS LOST BY IT. The sweep is run twice in the same
//     frame, at the sight and at the old mesh radius, and every box that could appear in the picture
//     is compared, box for box, to four decimals, colour included - as a MULTISET, so a duplicate
//     cannot hide a loss. Not the box's centre: its eight CORNERS are projected and the test is
//     whether its own extent overlaps the clip volume, because a point and a rectangle only disagree
//     at the edge of the picture, which is exactly where this change lives (AUDIT.md, "A point is
//     not a rectangle"). Boxes the narrow sweep has and the wide one does not are printed and NOT
//     failed on: the sweep shares one box budget spent nearest first, so what it stops making off
//     screen the near chunks get instead. Detail where you can see it can only go up.
//
//  3. THE COMPARISON IS RUN AGAINST ITSELF FIRST. Two calls into one sweep in one frame are not
//     obviously identical - `draw()` touches reaction state on its way through - so the same
//     comparison is made at the SAME radius twice. If that null is not clean, nothing below it is a
//     finding, and the run says so instead of blaming the game.
//
//  4. THAT IT WAS LOOKING AT ALL. A comparison of two identical sweeps passes for ever. So the sight
//     sweep must draw MATERIALLY FEWER boxes than the mesh-radius one, and the run prints both
//     counts. "The number did not move" is one of two possibilities and the other one is that
//     nothing was looking (AUDIT.md, twice in one night).
//
// MORE THAN ONE WORLD. These faults arrive by the district - every chunk of a kind, or none - so one
// seed at one spot is a measurement of that spot. Two seeds, four places each.
//
//   node tools/sightsweep.mjs             the check
//   node tools/sightsweep.mjs --report    the same, with the counts and no assertions
//   node tools/sightsweep.mjs --shrink 20 mutation: sweep 20 m SHORT of the sight. Must go red.
//
// MUTATION TESTED, which is the rule for anything that reports a fault. The table is at the end.
import {open,serve,sleep,until,noAnswer} from './cdp.mjs'

const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const report=args.includes('--report')
// THE MUTATION LIVES IN THE CHECK, not in a scratch copy of the game. Sweeping short of the sight is
// the fault assertion 2 exists to catch; doing it on purpose is how we know it can fail at all.
const shrink=+(arg('shrink',0))
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}

// How much less the honest sweep must draw before this check believes it was looking at anything.
// Measured 2026-12-31, seed 413, view 0: 3,535 -> 3,093 boxes at Old town (12.5% fewer), 1,139 ->
// 586 at the Freight yards (49%), 3,553 -> 3,112 at the signalled junction (12.4%), 1,025 -> 561 on
// the Sunset Strip (45%). The bar is a twentieth, well under the smallest of those, because this is
// a smoke test for "the two radii differ at all" and not a budget. It is asserted on the MEDIAN
// place of a seed, not on every place: a spot in open country has next to no street life either way
// and a bar met nowhere is a bar fitted to one district.
const LEAST_CUT=0.05

const PLACES=[[648,408],[-360,600],[168,264],[216,24]]
const SEEDS=['413','7']

let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 11 minutes while '+phase+'. NOTHING WAS ASSERTED - read this as '
  +'"could not run", never as a finding. `node tools/reap.mjs` lists browsers whose script is gone.')
 process.exit(1)
},11*60*1000)
watchdog.unref?.()

// The page-side comparison. One frame, three sweeps: the mesh radius, the sight, and the sight again
// (the null). Returns the counts and how many in-picture boxes each pair disagrees about.
const COMPARE=`return (function(shrink){
 const T=window.THREE,th=window.__dev.third,g=window.__dev.g
 const S=th.streets,cam=th.ortho&&th.ortho[0],focus=th.syncAt
 if(!S||!cam||!focus)return {ran:false,why:'the driving view has not drawn a frame yet'}
 // A CHUNK'S SIZE, OFF THE WORLD'S OWN GRID. Two chunks whose i differs by one are this far apart;
 // nothing here writes 48 down. The sweep measures to a chunk's centre, so the most it may honestly
 // add to the sight is half the chunk's diagonal.
 let CH=0
 {const seen=new Map()
  for(const b of g.world.chunks.values()){const k=b.j;if(seen.has(k)){const o=seen.get(k)
    const dx=Math.abs(b.x-o.x),di=Math.abs(b.i-o.i);if(di>0&&dx>0){CH=dx/di;break}}else seen.set(k,b)}}
 if(!CH)return {ran:false,why:'could not measure the chunk grid from the world'}
 const HALF_DIAG=CH*Math.SQRT1_2
 // THE SIGHT, ASKED OF THE CAMERA. The eye sits back along its own line of sight above the point it
 // looks at, so sin(elevation) is its height over that distance, and the picture's furthest corner
 // on the ground is its half-width and its half-depth divided by that sine.
 const P=new T.Vector3(focus.x,0,-focus.y)
 const back=cam.position.distanceTo(P)
 const sinEl=back>1e-6?cam.position.y/back:1
 const sight=Math.hypot(Math.max(-cam.left,cam.right),Math.max(cam.top,-cam.bottom)/sinEl)
 // EVERY BOX THE SWEEP WROTE THAT COULD APPEAR IN THE PICTURE - by its own eight corners, not by its
 // centre. The instance matrix holds scale and yaw in its three columns and the position in the
 // fourth, and the geometry is a unit box about the origin, so the corners are the position plus or
 // minus half of each column.
 const run=R=>{
  S.draw(g,focus,th.st,R)
  const a=S.mesh.instanceMatrix.array,c=S.mesh.instanceColor&&S.mesh.instanceColor.array,n=S.count
  const v=new T.Vector3(),keep=[]
  for(let i=0;i<n;i++){
   const o=i*16
   let lo=1e9,hi=-1e9,lo2=1e9,hi2=-1e9,lo3=1e9,hi3=-1e9
   for(let k=0;k<8;k++){
    const sx=(k&1?.5:-.5),sy=(k&2?.5:-.5),sz=(k&4?.5:-.5)
    v.set(a[o+12]+a[o]*sx+a[o+4]*sy+a[o+8]*sz,
          a[o+13]+a[o+1]*sx+a[o+5]*sy+a[o+9]*sz,
          a[o+14]+a[o+2]*sx+a[o+6]*sy+a[o+10]*sz).project(cam)
    if(v.x<lo)lo=v.x;if(v.x>hi)hi=v.x
    if(v.y<lo2)lo2=v.y;if(v.y>hi2)hi2=v.y
    if(v.z<lo3)lo3=v.z;if(v.z>hi3)hi3=v.z
   }
   if(hi<-1||lo>1||hi2<-1||lo2>1||hi3<-1||lo3>1)continue
   let s=''
   for(let k=0;k<16;k++)s+=a[o+k].toFixed(4)+','
   if(c)for(let k=0;k<3;k++)s+=c[i*3+k].toFixed(4)+','
   keep.push(s)
  }
  return {n,keep}
 }
 const cnt=m=>{const q=new Map();for(const s of m)q.set(s,(q.get(s)||0)+1);return q}
 const diff=(aa,bb)=>{const A=cnt(aa),B=cnt(bb);let missing=0,extra=0
  for(const [k,v] of B){const u=A.get(k)||0;if(u<v)missing+=v-u}
  for(const [k,v] of A){const u=B.get(k)||0;if(u<v)extra+=v-u}
  return {missing,extra}}
 // WHAT THE LIVE GAME SWEPT TO, and the two margins it shipped with, read before anything here
 // calls draw() and changes them.
 const sweptLive=S.reach, shipChunk=S.chunkReach, shipFig=S.figReach
 const NARROW=run(sight-shrink)                 // the honest sight (shrunk on purpose by the mutation)
 // HOW MUCH THE SWEEP ADDS TO THE RADIUS IT IS GIVEN, asked of the sweep rather than read off its
 // source: hand it a radius and see what it ends up with. That is the half-diagonal it adds because
 // its own distance tests are to a chunk's CENTRE.
 const CR=S.reach-(sight-shrink)
 const WIDE=run(th.reachR-CR)                   // the mesh radius, as the sweep used to be handed it
 const NULL2=run(sight-shrink)                  // the sight again: the instrument against itself
 // THE REFERENCE: THE SAME PICTURE WITH NOTHING CULLED. Both margins off - every chunk a whole chunk
 // past the sight, and every figure in every one of them, drawn. A comparison of the sweep against a
 // WIDER COPY OF ITSELF cannot see a margin that is too small, because both halves use the margin:
 // measured, CHUNK_REACH cut to 10 and FIGURE_REACH cut to 0 both came back green that way. This is
 // the half that can fail on them.
 S.chunkReach=CH;S.figReach=1e9
 const REF=run(sight)
 S.chunkReach=shipChunk;S.figReach=shipFig
 const d=diff(NARROW.keep,REF.keep), nul=diff(NULL2.keep,NARROW.keep)
 return {ran:true,sight,meshR:th.reachR,swept:sweptLive,margin:CR,halfDiag:HALF_DIAG,chunk:CH,
  chunkReach:shipChunk,figReach:shipFig,ref:REF.n,inRef:REF.keep.length,
  zone:(g.world.at(focus.x,focus.y)||{}).zone||'?',
  wide:WIDE.n,narrow:NARROW.n,inWide:WIDE.keep.length,inNarrow:NARROW.keep.length,
  missing:d.missing,extra:d.extra,nullMissing:nul.missing,nullExtra:nul.extra,
  cars:g.cars.length}
})(`+shrink+`)`

const {srv,url}=await serve()
let bad=0
const rows=[]
try{
 for(const seed of SEEDS){
  phase='opening seed '+seed
  const b=await open(url+'/index.html?seed='+seed+'&dev=1&nocloud=1&cb='+Date.now(),{w:1280,h:800})
  try{
   phase='waiting for window.SC (seed '+seed+')'
   const ready=await until(()=>b.probe('!!window.SC'),{ms:150000,what:'window.SC'})
   if(!ready.ok)fail(ready.explain()+' NOTHING WAS ASSERTED.')
   phase='starting the game (seed '+seed+')'
   await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
    const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
   const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
    {ms:120000,what:'the game clock'})
   if(!ran.ok)fail(ran.explain()+' A paused game sweeps perfectly and tells you nothing. NOTHING WAS ASSERTED.')
   await b.eval('window.__dev.prefs.view=0;return 1')
   for(const [x,y] of PLACES){
    phase='standing at '+x+','+y+' on seed '+seed
    let stood=false
    for(let t=1;t<=3&&!stood;t++){
     await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;if(d.g.cops)d.g.cops.length=0;return 1`)
     await b.eval(`window.__dev.go(${x},${y});window.__dev.g.world.stream(${x},${y},3);return 1`)
     await sleep(1500)
     const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
     if(noAnswer(p))fail('the page stopped answering while standing at '+x+','+y+'. NOTHING WAS ASSERTED.')
     if(Math.hypot(p[0]-x,p[1]-y)<=12)stood=true
    }
    if(!stood)fail('the teleport to '+x+','+y+' never took - this would have compared somewhere else.')
    phase='sweeping at '+x+','+y+' on seed '+seed
    const got=await b.eval(COMPARE)
    if(noAnswer(got))fail('the page stopped answering at '+x+','+y+'. NOTHING WAS ASSERTED.')
    if(!got.ran)fail(got.why+' at '+x+','+y+' on seed '+seed+'. NOTHING WAS ASSERTED.')
    rows.push({seed,x,y,...got})
   }
  }finally{await b.close()}
 }
}finally{try{srv.close()}catch{}}
clearTimeout(watchdog)

console.log('sightsweep: street life swept to the view\'s own sight, at '+PLACES.length+' places on '
 +SEEDS.length+' seeds, view 0 (the one the game starts in)')
console.log('')
console.log('seed  place            zone               sight  swept  mesh R | boxes narrow/wide  in picture n/ref missing extra | null m/e')
for(const r of rows){
 console.log(r.seed.padEnd(6)
  +(r.x+','+r.y).padEnd(17)
  +String(r.zone).slice(0,18).padEnd(19)
  +r.sight.toFixed(1).padStart(5)+'  '+r.swept.toFixed(1).padStart(5)+'  '+r.meshR.toFixed(1).padStart(6)+' | '
  +(r.narrow+'/'+r.wide).padEnd(19)
  +(r.inNarrow+'/'+r.inRef).padEnd(16)
  +String(r.missing).padStart(7)+String(r.extra).padStart(6)+' | '
  +r.nullMissing+'/'+r.nullExtra)
}
console.log('')

if(report){
 console.log('--report: nothing asserted. The columns are: what the camera sees (sight), what the')
 console.log('street-life sweep was made to (swept = sight + a chunk\'s half-diagonal), and what chunk')
 console.log('meshes are built to (mesh R = sight + six tenths of a chunk). missing/extra are boxes')
 console.log('that could appear in the picture and are in one sweep but not the other; extra is')
 console.log('near-chunk detail the shared box budget used to spend on chunks off screen.')
 process.exit(0)
}

// ---- 3. the instrument against itself, FIRST ----
const nulls=rows.filter(r=>r.nullMissing||r.nullExtra)
if(nulls.length)fail('the comparison is not clean against ITSELF: '+nulls.length+' of '+rows.length
 +' places disagree with a second sweep at the same radius (worst '+Math.max(...nulls.map(r=>r.nullMissing+r.nullExtra))
 +' boxes). Two calls into draw() in one frame are not reproducing each other, so nothing else in '
 +'this run is a finding about the radius. NOTHING WAS ASSERTED about the picture.')

// ---- 1. the sweep is made to the sight, with at most a chunk's half-diagonal on top ----
for(const r of rows){
 const margin=r.swept-r.sight
 if(!(margin>=-1e-6&&margin<=r.halfDiag+.2)){
  console.error('FAIL: at '+r.x+','+r.y+' on seed '+r.seed+' the street-life sweep was made to '
   +r.swept.toFixed(1)+' m while this view sees '+r.sight.toFixed(1)+' m - a margin of '
   +margin.toFixed(1)+' m where a chunk\'s half-diagonal is '+r.halfDiag.toFixed(1)
   +' m. The sweep has been handed the chunk-mesh PREFETCH radius ('+r.meshR.toFixed(1)
   +' m) rather than the sight; street life has nothing to build and needs no prefetch.')
  bad++
 }
}

// ---- 2. nothing that could appear in the picture was lost ----
for(const r of rows){
 if(r.missing){
  console.error('FAIL: at '+r.x+','+r.y+' on seed '+r.seed+' ('+r.zone+') the sweep made to the sight '
   +'is MISSING '+r.missing+' of '+r.inRef+' boxes that could appear in the picture, against the same '
   +'picture swept with nothing culled. Something is too tight: the radius itself, the chunk margin '
   +'('+r.chunkReach+' m, against a chunk half-diagonal of '+r.halfDiag.toFixed(1)+' m), or how far a '
   +'figure\'s drawing reaches past its own feet ('+r.figReach+' m).')
  bad++
 }
 // `extra` is NOT a fault and is not asserted on. The sweep shares one instance budget, spent
 // nearest first, so boxes it stops making for chunks off screen are boxes the NEAR chunks can have
 // instead - which is more street life where the player can see it, not less. It is still a change
 // to the picture, so it is printed rather than hidden: anyone reading this check should know that
 // the detail on the near chunks can go UP.
}

// ---- 4. it was looking at something ----
const cuts=rows.map(r=>r.wide?1-r.narrow/r.wide:0).sort((a,b)=>a-b)
const median=cuts[cuts.length>>1]
if(!(median>=LEAST_CUT)){
 console.error('FAIL: the sight sweep draws only '+(median*100).toFixed(1)+'% fewer boxes than the '
  +'mesh-radius one at the median place, under a bar of '+(LEAST_CUT*100)+'%. Either the two radii '
  +'have become the same number, or draw() no longer uses the radius it is given - in which case '
  +'assertion 2 above compared two identical sweeps and ASSERTED NOTHING.')
 bad++
}

// ...and SAY HOW MANY PLACES ACTUALLY HAD SOMETHING IN SHOT. A place whose picture holds no street
// life at all - open country, a stretch of expressway - contributes nothing to assertion 2 however
// green it looks, which is "it samples where the fault is not" from the six ways a check goes blind.
const sighted=rows.filter(r=>r.inRef>0)
if(sighted.length<rows.length/2){
 console.error('FAIL: only '+sighted.length+' of '+rows.length+' places had ANY street life in shot, '
  +'so most of this run compared two empty pictures. Pick places with people in them or this check '
  +'asserts nothing about the picture.')
 bad++
}
if(!bad){
 const worst=rows.reduce((a,r)=>r.wide-r.narrow>a.wide-a.narrow?r:a,rows[0])
 console.log('green: every box that could appear in the picture is identical at both radii, at all '
  +sighted.length+' of '+rows.length+' places that had any in shot ('
  +sighted.reduce((n,r)=>n+r.inRef,0)+' boxes, nothing missing, and the null clean), while the sweep draws between '
  +Math.min(...cuts.map(c=>c*100)).toFixed(1)+'% and '+Math.max(...cuts.map(c=>c*100)).toFixed(1)
  +'% fewer boxes - '+worst.wide+' down to '+worst.narrow+' at '+worst.x+','+worst.y+' ('+worst.zone+').')
}

// MUTATIONS RUN AGAINST THIS CHECK ON 2026-12-31, AND WHAT THIS CHECK CANNOT SEE
//
//  | mutation                                              | what the check said                      |
//  |-------------------------------------------------------|------------------------------------------|
//  | `--shrink 20`: sweep 20 m short of the sight           | RED on 2 at 5 of the 6 sighted places,   |
//  |                                                        | 9 to 36 boxes missing, named by place    |
//  | third.js: hand sync() `reach` again instead of `sight` | RED on 1 at all 8, naming 62.8 m against |
//  |                                                        | a 33.9 m half-diagonal                   |
//  | streets.js: CHUNK_REACH 34 -> 10                       | **GREEN**                                |
//  | streets.js: FIGURE_REACH 6 -> 0                        | **GREEN**                                |
//
// THE TWO GREENS ARE WRITTEN DOWN RATHER THAN EXPLAINED AWAY, and they are not the same kind of
// green. The first version of this check compared the sweep against a WIDER COPY OF ITSELF, which
// could not see either margin at all because both halves used it - AUDIT.md's "the check that could
// not fail on three of its own fixes". That was fixed: there is now a reference sweep with both
// margins turned off. They are still green, and the reason is the third of the six ways a check goes
// blind - IT SAMPLES WHERE THE FAULT IS NOT:
//
//   * the people in a chunk are placed around its MIDDLE (b.x+8.35, b.x+24, b.y+7.28 and so on), so
//     a chunk whose centre is 60 m away has nobody within the 42 m the picture reaches, and dropping
//     it costs nothing you can see. The 34 m chunk margin is right GEOMETRICALLY - a chunk's corner
//     really can reach the picture - and at these eight places nothing is standing in that corner.
//   * nothing at these eight places stands in the 0 to 6 m band just past the sight with its head in
//     shot, so the figure margin is not load-bearing here either.
//
// So what this check PROVES is the radius, and it proves that firmly. What it does NOT prove is
// either margin, and a future change that cuts one of them will pass here. If you are about to cut
// one, find a place where a shopfront or a market stall stands in a chunk's corner and add it to
// PLACES first - and expect the count of in-picture boxes to be what tells you, not the green light.
if(bad)process.exit(1)
