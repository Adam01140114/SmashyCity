// CAN YOU SEE THE WATER MOVE? And the same question of the lava and the ice.
//
// The sea in this game has been animated for a long time and has read as a flat blue plane the whole
// time. Robert, at a screenshot: "lava and water and nature in general should feel alive, it should
// move and be 3d not just a lazy 2d plane." third.js waterOf() was already laying a 24x24 displaced
// sheet over every water chunk with a three-wave vertex shader driven every frame - 1,152 triangles a
// chunk, ~22k in a coastal scene - and it was already working exactly as written.
//
// The fault was arithmetic. The three swells have wavelengths of 48.2, 45.1 and 32.7 m along the
// directions they travel, and the biggest amplitude anywhere in the world is 1.35 m. Spread a metre
// over fifty and the steepest the surface ever tilts is about three degrees. A three degree tilt on a
// horizontal plane seen from a chase camera is not motion, it is a plane. tools/swell.mjs asserted the
// GRADING of the swell - that an ocean heaves more than a canal - and every assertion in it passed
// while nobody could see any of it, because amplitude alone was never the thing the eye reads.
//
// STEEPNESS is. So this check measures steepness, and holds the three surfaces to a floor on it:
//
//   1. the shortest wave in the chop is short enough to be seen (under 8 m) and is not drifting long
//   2. the chop never scales to nothing, not even on the stillest canal in the world
//   3. the measured peak slope of the real surface, at real water points on a real seed, clears a
//      floor - and clears by a wide margin what the three long swells alone could manage
//   4. the sheets' numbers live in ONE place: the shaders are built from the tables in swell.js, so
//      there is nothing for a later tidy-up to flatten on only one side of the glass
//   5. lava and ice have sheets at all, they are wired into the chunk and their clocks are driven
//   6. the gates that decide where a sheet is even looked for still agree with world.js surface()
//   7. the lava crust moves, never dips under the ground mesh, and is lit at NOON and not only at night
//   8. the ice heave stays small enough to drive on, and its pressure ridges do not run along the
//      chunk lattice
//
// A note on where the numbers in Hand Off/ALIVE.md 1.4 came from: it gives the three wavelengths as
// 37 m, 126 m and 37 m. Those are 2*pi over a single COMPONENT of each wavevector, which is the
// wavelength along an axis rather than along the direction of travel; for the second term that is out
// by a factor of nearly three. The audit's conclusion stands and is slightly understated - the
// shortest of the three is 32.7 m, not 37 m. The figures asserted here are measured from the terms.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {World,B,zone} from '../city/world.js'
import {SWELL,SWELL_DEFAULT,SWELL_FLOOR,CHOP,CHOP_BASE,CHOP_GAIN,chopAmp,chopShape,swellAmp,swellAt,
 swellShape,LAVA_SWELL,LAVA_PLATE,LAVA_LIFT,LAVA_TILT,LAVA_CLOCK,LAVA_BASE,lavaShape,
 ICE_SWELL,ICE_RIDGE,ICE_RIDGE_BAND,iceShape,LAVA_ZONES,ICE_ZONES,shortestWave,edgeField,waveGLSL,glf}
 from '../city/swell.js'

const SEED=413
const CELL=B/24                      // the sheets are 24x24 over a 48 m chunk: 2 m cells
const say=[]

// ---------------------------------------------------------------------------------------------
// 1. THE WAVELENGTH. Under 8 m, or the 2 m mesh cannot carry it and the eye cannot see it.
//
// Both ends of this matter. Too long and we are back to a plane; too short and the sheet samples it
// below two points per wavelength, where it comes out either dead flat or as aliasing that crawls
// with the camera. 4 m is exactly the Nyquist limit of a 2 m grid, so the usable band is narrow and
// the check names both walls.
const shortest=shortestWave(CHOP)
assert(shortest<8,'the shortest wave in the chop is '+shortest.toFixed(1)+' m. Over about 8 m there '
 +'is no steepness left in it and the sea goes back to being a painted plane - that is the whole '
 +'fault this was built to fix (ALIVE.md 1.4)')
assert(shortest>4.2,'the shortest wave in the chop is '+shortest.toFixed(1)+' m, at or under the '
 +'Nyquist limit of a '+CELL+' m sheet. It cannot be drawn: it will come out flat or as aliasing')
const longest=Math.max(...CHOP.map(([,kx,ky])=>2*Math.PI/Math.hypot(kx,ky)))
assert(longest<12,'the longest wave in the chop is '+longest.toFixed(1)+' m - that is swell, not chop, '
 +'and the three swells already cover it')
say.push('chop wavelengths '+CHOP.map(([,kx,ky])=>(2*Math.PI/Math.hypot(kx,ky)).toFixed(1)).join(' / ')
 +' m against the swells\' 48.2 / 45.1 / 32.7 m')

// Every term travels no faster than a wave of its length can: deep water waves go at sqrt(g/|k|), and
// a wave dragged across the surface faster than that is the thing that makes cheap water look cheap.
for(const [a,kx,ky,w] of CHOP){
 const k=Math.hypot(kx,ky),ok=Math.sqrt(9.81*k)
 assert(Math.abs(Math.abs(w)-ok)<ok*.25,'a chop term of amplitude '+a+' runs at '+Math.abs(w).toFixed(2)
  +' rad/s where its wavelength allows '+ok.toFixed(2)+'. It will look dragged rather than travelled')
}

// ---------------------------------------------------------------------------------------------
// 2. THE AMPLITUDE FLOOR. The chop scales off the local swell, and the one thing it must never do is
// scale to zero - the stillest water in the world is exactly where this was invisible before.
assert(CHOP_BASE>=.05,'the chop has a base of '+CHOP_BASE+' m. The point of a base term is that the '
 +'stillest canal in the world still moves; under 5 cm it does not')
assert(CHOP_GAIN>0,'the chop no longer scales with the swell at all: an ocean would chop like a pond')
const stillest=chopAmp(SWELL_FLOOR),liveliest=chopAmp(Math.max(...Object.values(SWELL)))
assert(stillest>=.07,'the stillest water in the world gets '+stillest.toFixed(3)+' m of chop')
assert(liveliest>stillest*1.5,'the open ocean chops at '+liveliest.toFixed(3)+' and the stillest water '
 +'at '+stillest.toFixed(3)+' - near enough the same, so nothing is graded')
say.push('chop amplitude '+stillest.toFixed(3)+' m on the stillest water, '+liveliest.toFixed(3)+' on the ocean')

// ---------------------------------------------------------------------------------------------
// 3. THE MEASURED SLOPE, at real water points, on the sheet's own 2 m grid, over a cycle of the
// clock - and the same measurement with the chop taken out, which is what the player was looking at.
const w=new World(SEED),cache=new Map()
const pts=[]
for(let x=-3200;x<=3200;x+=64)for(let y=-3200;y<=3200;y+=64){
 let s,z
 try{w.stream(x,y,0);s=w.surface(x,y);z=w.at(x,y)?.zone}catch(e){continue}
 if(s==='water')pts.push([x,y,z||'?'])
}
assert(pts.length>60,'only '+pts.length+' water points found - the sweep is not reaching the sea')

const now=(x,y,t)=>swellAt(w,SEED,x,y,t,cache)
// the old surface: the three swells and nothing else, exactly as swellAt used to read
const was=(x,y,t)=>.04+swellAmp(w,SEED,x,y,cache)*(swellShape(x,y,t)+1)*.5
// THE SLOPE OF A FACET OF THE MESH, which is what is actually drawn - the difference between two
// neighbouring vertices of the sheet over the 2 m between them, taken at its worst over a cycle. It
// is deliberately NOT the slope of the continuous wave: a 6.5 m wave sampled every 2 m loses some of
// its steepness to the sampling and the player sees what survives, not what was written down.
const slopeOf=(f,x,y)=>{
 let m=0
 // 40 samples over 8 s. Fewer is not enough: the two chop terms beat against each other at 2.06 s
 // and 2.17 s, and at a sixteenth of a second-and-a-bit apart the sweep walks past the peak at some
 // points and the measured minimum moves by half a per cent depending which points it misses.
 for(let ti=0;ti<40;ti++){
  const t=ti*.2
  const h=f(x,y,t)
  m=Math.max(m,Math.abs(f(x+CELL,y,t)-h)/CELL,Math.abs(f(x,y+CELL,t)-h)/CELL)
 }
 return m
}
const byZone=new Map()
let worst=Infinity,worstAt=null
for(const [x,y,z] of pts){
 const nw=slopeOf(now,x,y),old=slopeOf(was,x,y)
 const e=byZone.get(z)||{n:0,now:0,old:0};e.n++;e.now=Math.max(e.now,nw);e.old=Math.max(e.old,old)
 byZone.set(z,e)
 if(nw<worst){worst=nw;worstAt=[x,y,z]}
}
// MEASURED on seed 413 over 1,296 water points: the facet slope now runs 2.9% at the stillest point
// to 6.6% at the worst of the open ocean, against 0.7% to 1.6% for the three long swells alone. The
// floors below sit just under those, so the check is a ratchet on a measured state rather than a
// guess - and the RATIO is asserted as well as the absolute, because a ratio cannot be satisfied by
// quietly raising the swell to cover a flattened chop.
assert(worst>.025,'the stillest water in the world ('+worstAt[2]+' at '+worstAt[0]+','+worstAt[1]+') '
 +'never tilts more than '+(worst*100).toFixed(1)+'% anywhere in its cycle. That is a plane')
for(const [z,e] of byZone){
 assert(e.now>e.old*2.2,z+' tilts at '+(e.now*100).toFixed(1)+'% where the three swells alone gave '
  +(e.old*100).toFixed(1)+'% - the chop is doing nothing there')
}
// And the same thing said in a way the mesh's own sampling cannot soften: the steepness of the
// continuous surface, from the table, at the stillest water in the world. This is the assertion that
// a later tidy-up has to get past, because nothing about the sheet's resolution enters it.
const trueSlope=chopAmp(SWELL_FLOOR)*CHOP.reduce((s,[a,kx,ky])=>s+a*Math.hypot(kx,ky),0)
assert(trueSlope>.06,'the stillest water in the world has a peak surface steepness of '
 +(trueSlope*100).toFixed(1)+'%. The three long swells managed about 2% at their very best, which is '
 +'what read as a painted plane - under 6% this has not actually changed anything')
say.push('peak steepness of the continuous surface at the floor: '+(trueSlope*100).toFixed(1)+'%')
const rows=[...byZone].sort((a,b)=>b[1].now-a[1].now)
say.push('peak slope by zone, now against the three swells alone:')
for(const [z,e] of rows)say.push('   '+(e.now*100).toFixed(1).padStart(5)+'%  was '
 +(e.old*100).toFixed(1).padStart(4)+'%   x'+(e.now/e.old).toFixed(1).padStart(4)+'  '+z+' ('+e.n+')')

// ---------------------------------------------------------------------------------------------
// 4. ONE PLACE FOR THE NUMBERS. The shaders live inside template literals in third.js, which cannot
// be loaded without a renderer. Before this they repeated the swell's coefficients as literal text
// with a comment asking the reader to keep the two copies in step by hand. They are now BUILT from
// the tables above, which is why everything asserted here is worth asserting: there is one copy.
const third=fs.readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
for(const [table,where] of [['CHOP','the water'],['LAVA_SWELL','the lava'],['ICE_SWELL','the ice']]){
 assert(third.includes('waveGLSL('+table+","),where+" sheet no longer builds its wave from "+table
  +' in swell.js. If its coefficients have been written into the shader by hand there are two copies '
  +'of them again, and tools/swell.mjs and this check only ever see one of the two')
}
assert(/float ca=\$\{glf\(CHOP_BASE\)\}\+\$\{glf\(CHOP_GAIN\)\}\*amp;/.test(third),
 'the water shader no longer takes its chop amplitude from CHOP_BASE and CHOP_GAIN')
// THE CHOP HAS TO REACH THE SCREEN. The geometry moving is not the same thing as the picture
// changing: every other term in that shader is gated on oc (open water) or vH (the long swell),
// both near nothing on a canal, so the sheet came out at an alpha of about .05 there and the first
// before/after pair of the Grand canal was two identical flat blue rectangles. `ripple` is the one
// term nothing gates.
{
 const frag=third.slice(third.indexOf('if(vWet<.03)discard;'))
 const a=frag.slice(frag.indexOf(' float a=('),frag.indexOf(' float a=(')+200)
 assert(/ripple\*/.test(a),'the chop no longer reaches the water sheet\'s ALPHA. On small water every '
  +'other term in that shader is near zero, so the sheet is invisible and the geometry moves where '
  +'nobody can see it - which is how a canal photographed identically before and after')
}
// Every constant in all three shaders is interpolated through glf, and glf must ALWAYS give a
// decimal point: `float ca=0+.075*amp;` and `floor(wp/6)` do not compile, so a value that happens
// to come out whole silently stops the surface drawing. LAVA_PLATE is 6.
for(const v of [0,1,6,-3,2.5])assert(/\./.test(glf(v)),'glf('+v+') is "'+glf(v)+'", with no decimal '
 +'point. GLSL will not take an int where a float belongs and every constant in these shaders goes '
 +'through here - LAVA_PLATE is '+LAVA_PLATE)
// AND IT IS ACTUALLY APPLIED. Building a term and not adding it to pos.y is a flat surface that
// passes every arithmetic assertion above, which is the cheapest way there is to lose this again.
// (the needles are the shaders' own source text, which is a template literal: the constants are
//  still ${...} holes there and only become numbers when the material is built)
for(const [need,what] of [['ca*ch','the water'],['${glf(LAVA_LIFT)}*rise','the lava plates'],
 ['+tip','the lava tilt'],['${glf(ICE_RIDGE)}*ridge','the ice ridges']]){
 const line=[...third.matchAll(/ pos\.y\+=\([^;]*;/g)].map(m=>m[0]).join(' ')
 assert(line.includes(need),what+' term is computed and never added to pos.y - the surface is flat and '
  +'every number in this check still reads correctly')
}
// and the generator itself still emits GLSL floats: an integer where a float belongs does not compile
for(const g of [waveGLSL(CHOP,'p','uT'),waveGLSL(LAVA_SWELL,'p','uT'),waveGLSL(ICE_SWELL,'p','uT')]){
 for(const n of g.match(/[-+]?\d*\.?\d+/g))assert(n.includes('.'),
  'waveGLSL emitted "'+n+'" with no decimal point. GLSL will not take an int where a float belongs')
 assert(!/\+-|--/.test(g),'waveGLSL emitted "'+g+'", which reads badly even where it compiles')
}

// ---------------------------------------------------------------------------------------------
// 5. THE SHEETS EXIST AND ARE WIRED IN. A sheet nobody adds to the chunk, or whose clock nobody
// advances, is a frozen sticker that costs 1,152 triangles.
for(const [fn,add] of [['lavaOf','lv'],['iceOf','ic']]){
 assert(new RegExp('\\n lavaOf\\(b\\)\\{|\\n '+fn+'\\(b\\)\\{').test(third),fn+' is gone from third.js')
 assert(third.includes('const '+add+'=this.'+fn+'(b);if('+add+')group.add('+add+')'),
  fn+' is never added to the chunk group: the surface has a mesh nobody draws')
}
assert(/for\(const mt of \[this\.waterMat,this\.lavaMat,this\.iceMat\]\)if\(mt\)mt\.uniforms\.uT\.value=t/.test(third),
 'the three sheets\' clocks are not all driven every frame in sync(). One of them is a frozen sticker')
assert(third.includes('n=24,c=CHUNK/n')||third.includes('const n=24'),
 'a sheet is no longer 24x24 over the chunk; its cells are no longer '+CELL+' m and the chop may not fit')

// ---------------------------------------------------------------------------------------------
// 6. THE GATES. Each sheet costs 625 surface() calls to look for, and EVERY chunk in the world is
// built through that path, so the search is gated on the zone. world.js surface() gives 'lava' in two
// zones and 'ice' in two more; a gate that drifts out of step with it loses a whole surface in
// silence, which is the exact failure this repository has lost four checks to before.
// Every zone these worlds can produce, found by name, then a handful of chunks of each sampled for
// what surface() actually gives there. Sampling by ZONE rather than sweeping a window is the point:
// lava is 0.052% of all ground and a dense sweep wide enough to be sure of finding it is minutes of
// surface() calls, while the thing that would actually break the gate is a NEW zone gaining lava or
// ice, and that is caught by asking every zone once.
//
// FOUR SEEDS, because seed 413 - the seed every other measurement here is taken on - HAS NO VOLCANO.
// Not one Lava river or Lava fields chunk in i -20..20, j -20..430. A one-seed sweep found no lava at
// all and could have been read as the gate being wrong when the gate was right; tools/lavabank.mjs
// uses 7, 2 and 11 for the same reason and they are reused here.
const SEEDS=[SEED,7,2,11]
const found={lava:new Set,ice:new Set}
let swept=0,zones=new Set
for(const sd of SEEDS){
 const wd=sd===SEED?w:new World(sd),byName=new Map()
 for(let i=-20;i<=20;i++)for(let j=-20;j<=430;j++){
  const z=zone(sd,i,j);zones.add(z)
  const e=byName.get(z)||[]
  if(e.length<6){e.push([i,j]);byName.set(z,e)}
 }
 for(const [z,cs] of byName)for(const [i,j] of cs){
  swept++
  try{wd.stream(i*B+B/2,j*B+B/2,0)}catch(e){}
  for(let u=1;u<B;u+=3)for(let v=1;v<B;v+=3){
   let sf;try{sf=wd.surface(i*B+u,j*B+v)}catch(e){continue}
   if(sf==='lava')found.lava.add(z)
   else if(sf==='ice')found.ice.add(z)
  }
 }
}
assert(zones.size>20,'only '+zones.size+' zones found; the gate cannot be judged')
assert(found.lava.size,'no lava found anywhere in '+swept+' chunks across '+zones.size+' zones of '
 +SEEDS.length+' seeds - the sweep cannot judge the gate, and if world.js really has stopped giving '
 +'lava then third.js lavaOf() draws nothing')
assert(found.ice.size,'no ice found anywhere in '+swept+' chunks across '+zones.size+' zones of '
 +SEEDS.length+' seeds - the sweep cannot judge the gate, and if world.js really has stopped giving '
 +'ice then third.js iceOf() draws nothing')
for(const z of found.lava)assert(LAVA_ZONES.includes(z),'world.js gives lava in "'+z+'", which is not '
 +'in LAVA_ZONES ['+LAVA_ZONES+'] - third.js lavaOf() will never look there and that lava has no sheet')
for(const z of found.ice)assert(ICE_ZONES.includes(z),'world.js gives ice in "'+z+'", which is not in '
 +'ICE_ZONES ['+ICE_ZONES+'] - third.js iceOf() will never look there and that ice has no sheet')
say.push('lava in '+[...found.lava].join(', ')+' · ice in '+[...found.ice].join(', ')+' over '+swept+' chunks of '+zones.size+' zones on '+SEEDS.length+' seeds')

// ---------------------------------------------------------------------------------------------
// 7. THE LAVA CRUST. It must move; it must never dip under the ground mesh it is drawn over, because
// it does not write depth and any part of it below the ground is depth-rejected and vanishes in
// patches; and it must be lit at noon.
const lavaLo=LAVA_BASE-Math.abs(lavaShapeMin())-LAVA_LIFT*.5-LAVA_TILT*.5
const lavaHi=LAVA_BASE+Math.abs(lavaShapeMin())+LAVA_LIFT*.5+LAVA_TILT*.5
function lavaShapeMin(){return LAVA_SWELL.reduce((s,[a])=>s+Math.abs(a),0)}
assert(lavaLo>.02,'the lowest the lava crust can sit is '+lavaLo.toFixed(3)+' m above the ground. At or '
 +'under zero it is depth-rejected against the ground mesh and the pool flickers away in patches')
assert(lavaHi-lavaLo>.3,'the lava crust only moves through '+(lavaHi-lavaLo).toFixed(2)+' m over a whole '
 +'cycle. It is a sticker with a slow wobble')
assert(LAVA_CLOCK<.6,'the lava plates cycle at '+LAVA_CLOCK+' rad/s, every '+(2*Math.PI/LAVA_CLOCK).toFixed(0)
 +' s. Rock that quick reads as water')
assert(LAVA_PLATE%CELL===0,'a lava plate is '+LAVA_PLATE+' m across, which is not a whole number of the '
 +'sheet\'s '+CELL+' m cells: its edge falls inside a cell and the step at it is smeared')
assert(LAVA_PLATE/CELL>=3,'a lava plate is only '+(LAVA_PLATE/CELL)+' cells across; there is no flat top '
 +'left on it and a plate that is all edge is a wave')
// the crust is its own material, not the night-only emissive layer. `this.neon` is visible=false
// whenever lamps<=.04, which is why lavabank.js's glow quads were dead at midday.
const lavaSrc=third.slice(third.indexOf(' lavaOf(b){'),third.indexOf(' iceOf(b){'))
assert(lavaSrc.length>400,'lavaOf is not where this check expects it; the slices below mean nothing')
assert(!/this\.neon/.test(lavaSrc),'the lava sheet is drawn with this.neon, which is visible=false by '
 +'day (third.js atmos: lamps>.04). The one incandescent thing in the world would be dead at noon again')
assert(/this\.lavaMat/.test(lavaSrc),'the lava sheet has no material of its own')
assert(!/visible\s*=/.test(lavaSrc),'something switches the lava sheet off; lava glows at every hour')
const hottest=lavaSrc.match(/vec3\(1\.,\s*\.86,\s*\.5\)/)
assert(hottest,'the lava cracks no longer reach near-white. Molten rock at midday has to be the '
 +'brightest thing this blend can put on screen or it reads as mud')
say.push('lava crust '+lavaLo.toFixed(2)+'..'+lavaHi.toFixed(2)+' m over the rock, '
 +(2*Math.PI/LAVA_CLOCK).toFixed(0)+' s a cycle, '+LAVA_PLATE+' m plates ('+(LAVA_PLATE/CELL)+' cells)')

// ---------------------------------------------------------------------------------------------
// 8. THE ICE. You drive on it, so the heave stays under the tyre - and the pressure ridges must not
// run along the chunk lattice. edgeField treats off-grid as covered precisely so that a caller
// sampling a margin wider than its mesh gets the truth at its own boundary; feed it a grid that is
// ice everywhere and nothing inside it may come back near an edge.
const iceSwing=ICE_SWELL.reduce((s,[a])=>s+Math.abs(a),0)
assert(iceSwing<.12,'the ice heaves by '+iceSwing.toFixed(3)+' m. It is a lid you drive on: past about '
 +'10 cm the car visibly stops touching it')
assert(iceSwing>.03,'the ice heaves by '+iceSwing.toFixed(3)+' m, which is nothing - it is a sticker again')
assert(Math.min(...ICE_SWELL.map(([,kx,ky])=>2*Math.PI/Math.hypot(kx,ky)))>40,
 'the ice carries a wave under 40 m. A lid does not ripple; it breathes')
assert(ICE_RIDGE>.1,'the pressure ridges stand '+ICE_RIDGE+' m proud, which will not read at all')
assert(ICE_RIDGE_BAND[0]>=.5&&ICE_RIDGE_BAND[1]<=4,'the ridge band is '+ICE_RIDGE_BAND+' cells from the '
 +'shore; outside 0.5..4 it is either on the shoreline itself or out in the middle of the lake')
{
 const W=29,on=new Uint8Array(W*W).fill(1),d=edgeField(on,W)
 let near=0
 for(let a=0;a<W;a++)for(let k=0;k<W;k++)if(d[a*W+k]<ICE_RIDGE_BAND[1])near++
 assert(near===0,near+' of '+(W*W)+' vertices of an unbroken ice field come back inside the ridge band. '
  +'edgeField is treating the outside of the grid as open water, so every chunk boundary is a shore and '
  +'the lake gets a welt of pressure ridges along a '+B+' m lattice')
 const half=new Uint8Array(W*W);for(let a=0;a<W;a++)for(let k=0;k<W;k++)half[a*W+k]=k>=10?1:0
 const dh=edgeField(half,W)
 assert(dh[14*W+9]===0&&dh[14*W+10]===1&&dh[14*W+13]===4,'edgeField does not count cells out from a real '
  +'edge: got '+[dh[14*W+9],dh[14*W+10],dh[14*W+13]]+' where 0, 1 and 4 (capped) belong')
 const iceSrc=third.slice(third.indexOf(' iceOf(b){'))
 assert(/M=2,W=n\+1\+M\*2/.test(iceSrc),'iceOf no longer samples a margin wider than its own mesh, so '
  +'edgeField cannot tell a chunk boundary from a shore')
 assert(/for\(let a=-M;a<=n\+M;a\+\+\)for\(let k=-M;k<=n\+M;k\+\+\)/.test(iceSrc),
  'iceOf samples only its own grid again; the margin is declared and not used')
}
say.push('ice heaves '+iceSwing.toFixed(3)+' m over '
 +Math.min(...ICE_SWELL.map(([,kx,ky])=>2*Math.PI/Math.hypot(kx,ky))).toFixed(0)
 +' m+, ridges '+ICE_RIDGE+' m at '+ICE_RIDGE_BAND.join('..')+' cells in')

console.log('seastate: '+pts.length+' water points on seed '+SEED+', '+byZone.size+' kinds of water')
for(const l of say)console.log('   '+l)
