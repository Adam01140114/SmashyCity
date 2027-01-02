// DOES THE GROUND COVER ANSWER THE LAND IT IS ON?
//
// GEOGRAPHY.md's roughness table asks a field and a forest floor to be "naturally varied" and
// "rough" while the road beside them stays smooth, and section 16 of the brief says an empty field
// must "feel like a natural piece of land rather than a flat green rectangle". city/groundcover.js
// answers that by reading the height field - how steep it is, how far a point sits below its own
// surroundings, which way downhill is - and growing different things accordingly.
//
// WHY THIS FILE HAS TO EXIST AT ALL, and it is the reason worth reading. `tools/groundcover.mjs`
// and `tools/emptiness.mjs` both call groundCover with `()=>0` for the ground, which is a world
// with no relief in it whatever. Every branch below is keyed on relief, so on their stub world
// every one of them is DEAD - both checks are green and neither has executed a line of it. A check
// that runs the real height field was the only way to test this code at all, and the same will be
// true of anything else keyed on terrain. (AUDIT.md: five checks in this repo have been green while
// examining nothing.)
//
// What it asserts, in order:
//   1. every landform the file draws is actually reached somewhere in the world, named one by one
//   2. the layer answers the LAND: hilly chunks get it, level chunks get almost none of it
//   3. drainage runs DOWNHILL - the one thing a watercourse may never get wrong
//   4. none of it lands on a road, a bridge, a yard or any other surface somebody laid
//   5. nothing floats over, or sinks into, the ground under its own middle
import assert from 'node:assert/strict'
import {World,B} from '../city/world.js'
import {ground as G} from '../city/terrain.js'
import {groundCover} from '../city/groundcover.js'

const SEED=413
const w=new World(SEED)
const gnd=(x,y)=>G(SEED,x,y)

// The landform palettes, by colour. Naming a mark by its colour rather than by grepping the source
// for a spelling is deliberate: a check pinned to a spelling has a silent off switch (AUDIT.md),
// and these colours are what actually reaches the mesh.
const KIND={
 creep:['#8a6a44','#7a5c3c','#97764e'],        // a slumped bank: subsoil treads across the slope
 damp:['#4a4733','#55503a','#413f2e','#5c5540'],// wet ground in a hollow, and an eroded rill
 standing:['#39414a','#333b43'],                // water lying in the bottom of a hollow
 rush:['#3e6b4a','#47784f','#35603f'],          // what grows where the water stands or runs
 scalp:['#9a8f63','#a89a6e','#8b8158'],         // turf worn off a dry crest, and a tussock's base
 pebble:['#8e8e94','#7c7c82','#9b9ba0'],        // grit a slope or a watercourse has sorted
 silt:['#6f6450','#7d705a'],                    // the bed of a swale
}
const NAME=new Map()
for(const [k,v] of Object.entries(KIND))for(const c of v)NAME.set(c.toLowerCase(),k)

const HARD=new Set(['road','bridge','stone','gravel','ballast','concrete','water','ice','lava'])

// Build one chunk and hand back every box with the world position of its underside.
function build(b){
 const out=[];let ox=0,oy=0,oz=0
 const m={pose(){},box(x,y,z,ww,l,h,col,ang){out.push({x:ox+x,y:oy+y,z:oz+z,w:ww,l,h,c:String(col).toLowerCase(),ang})},
  set ox(v){ox=v},set oy(v){oy=v},set oz(v){oz=v},get ox(){return ox},get oy(){return oy},get oz(){return oz}}
 groundCover(m,b,gnd,B,(x,y)=>{try{return w.surface(x,y)}catch(e){return 'grass'}},false)
 return out
}

// A SWEEP THAT STOPS WHEN IT HAS WHAT IT WANTS IS A SWEEP THAT NEVER REACHED THE REST (AUDIT.md,
// three times over). So this one is a fixed window, every chunk in it, and what it did not find is
// named in the failure rather than quietly satisfying a quota.
const chunks=[]
// STRIDE 1 ON BOTH AXES (was i+=2, j+=2, both from -24). The comment above is about not stopping early;
// this is the same disease one step further out. Every road row sits at an ODD j - side street
// mod(j,4)===1, intersection mod(j,6)===3, level crossing mod(j,18)===13 (city/roads.js) - so stepping
// 2 from an even j meant a fixed window that still left out every crossing in it.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them. tools/alias.mjs is what checks that.
for(let i=-24;i<=24;i+=1)for(let j=-24;j<=24;j+=1){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(c&&c.zone)chunks.push(c)
}
assert(chunks.length>400,'only '+chunks.length+' chunks streamed - that is not a survey of the world')

let marks=0,land=0
const seen=new Map(), onHard=[], rows=[]
let worstFloat={off:0}, offs=[]
// BUILD EACH CHUNK ONCE. The first version built the first 160 again for the drainage test, which
// doubled the slowest part of the check for no information - and on a machine running a swarm that
// is the difference between a check and a check nobody will wait for. Keep what the next test needs
// while the chunk is in hand.
const courses=[]
for(const b of chunks){
 const out=build(b)
 if(courses.length<160){
  const run=out.filter(o=>NAME.get(o.c)==='silt'||NAME.get(o.c)==='damp')
  if(run.length)courses.push(run)
 }
 marks+=out.length
 let here=0
 for(const o of out){
  const k=NAME.get(o.c)
  if(!k)continue
  here++;land++
  seen.set(k,(seen.get(k)||0)+1)
  let s;try{s=w.surface(o.x,o.y)}catch(e){s=null}
  if(s&&HARD.has(s))onHard.push({k,s,x:Math.round(o.x),y:Math.round(o.y),zone:b.zone})
  const off=o.z-gnd(o.x,o.y)
  offs.push(Math.abs(off))
  if(Math.abs(off)>Math.abs(worstFloat.off))worstFloat={off,k,x:Math.round(o.x),y:Math.round(o.y),zone:b.zone}
 }
 // how varied the land in this chunk actually is: the spread of the height field over it
 let lo=1/0,hi=-1/0
 for(let a=4;a<48;a+=6)for(let d=4;d<48;d+=6){const h=gnd(b.x+d,b.y+a);if(h<lo)lo=h;if(h>hi)hi=h}
 rows.push({relief:hi-lo,land:here,marks:out.length,zone:b.zone})
}

// --- 1. every landform is reached somewhere ------------------------------------------------------
const missing=Object.keys(KIND).filter(k=>!(seen.get(k)>0))
assert.equal(missing.length,0,'the ground cover never drew: '+missing.join(', ')+'. A branch that is '
 +'never reached is a branch that is not tested and may not even run - put a world in front of it '
 +'that has the ground it is written for. (Found: '+[...seen].map(([k,n])=>k+' '+n).join(', ')+')')
assert(land>2000,'only '+land+' landform marks in '+chunks.length+' chunks: the layer is not reaching '
 +'the world, and a field will still read as a flat green rectangle')

// --- 2. it answers the LAND, not a random number -------------------------------------------------
// The whole claim of this layer is that a hollow has a reason. If it drew the same amount on level
// ground as on a hillside it would be scatter wearing a landform's name.
//
// MEASURE THE SHARE, NOT THE COUNT. The first version of this assertion compared landform marks per
// chunk between the flattest fifth of the world and the hilliest, and it PASSED when the relief was
// replaced by unrestricted per-position noise - the exact thing GEOGRAPHY.md and section 24 of the
// brief forbid. The reason is a confound rather than a weak threshold: flat chunks in this world
// are city chunks, most of whose ground is tarmac and buildings, and hilly ones are open country.
// So the count was reading how much SOFT GROUND a chunk has, and the correlation with relief came
// along for the ride. The share of a chunk's own ground cover is free of that, and it is also the
// question actually worth asking: of the things drawn on this ground, how many are answering it?
const dense=rows.filter(r=>r.marks>=150)
assert(dense.length>100,'only '+dense.length+' chunks with enough ground cover to take a share of - '
 +'nothing to compare, so the assertion below is testing nothing')
const byRelief=[...dense].sort((a,b)=>a.relief-b.relief)
const slice=Math.max(20,Math.floor(byRelief.length/5))
const flat=byRelief.slice(0,slice), steep=byRelief.slice(-slice)
const share=a=>a.reduce((p,q)=>p+q.land/q.marks,0)/a.length
const flatM=share(flat), steepM=share(steep)
assert(steepM>flatM*3,'landforms are '+(flatM*100).toFixed(1)+'% of the ground cover on the flattest '
 +'fifth of the world and '+(steepM*100).toFixed(1)+'% on the hilliest. This layer is supposed to '
 +'READ the ground - if it draws the same share wherever it is, it is noise with a geographical '
 +'name on it.')
assert(flatM<.08,'level ground is '+(flatM*100).toFixed(1)+'% landform marks: rills and slumped banks '
 +'on ground that does neither')

// --- 3. drainage runs downhill --------------------------------------------------------------------
// Rills and swales are drawn as a run of marks stepping along the downhill direction. Take every
// chunk's silt and damp marks, pair each with a neighbour a swale's own step away, and ask how much
// of the ground's fall the run actually uses.
//
// MEASURE IT AGAINST THE SLOPE, NOT IN METRES. The first version of this assertion asked only that
// neighbouring marks differ in height by a few centimetres - and a run laid at ninety degrees to
// the slope PASSED it, because a hillside is curved and two points across the contour are rarely at
// exactly the same height. The question is not whether the run falls at all; it is whether it falls
// as steeply as the ground does. A run straight downhill uses all of |grad h| * d and a run across
// the contour uses nearly none of it, so the ratio separates them and no absolute number can.
let pairs=0, used=0, able=0
const EPS=.75
for(const run of courses){
 for(let i=0;i<run.length;i++)for(let j=i+1;j<run.length;j++){
  if(NAME.get(run[i].c)!==NAME.get(run[j].c))continue
  const d=Math.hypot(run[i].x-run[j].x,run[i].y-run[j].y)
  if(d<.8||d>3.6)continue                      // the step a rill and a swale are drawn with
  const mx=(run[i].x+run[j].x)/2,my=(run[i].y+run[j].y)/2
  const gx=(gnd(mx+EPS,my)-gnd(mx-EPS,my))/(2*EPS),gy=(gnd(mx,my+EPS)-gnd(mx,my-EPS))/(2*EPS)
  const grade=Math.hypot(gx,gy)
  if(grade<.02)continue                        // level ground: no direction to get right
  pairs++
  used+=Math.abs(gnd(run[i].x,run[i].y)-gnd(run[j].x,run[j].y))
  able+=grade*d
 }
}
assert(pairs>200,'only '+pairs+' neighbouring pairs of watercourse marks on sloping ground - nothing '
 +'to measure, so the downhill assertion below is testing nothing')
const fall=used/able
assert(fall>.6,'a watercourse uses only '+(fall*100).toFixed(0)+'% of the fall available to it between '
 +'one mark and the next ('+(used/pairs).toFixed(3)+' m of a possible '+(able/pairs).toFixed(3)+' m). '
 +'These runs are being laid across the contour instead of down the slope, and a swale that does not '
 +'follow the water is a painted stripe.')

// --- 4. none of it lands on something somebody laid -----------------------------------------------
assert.equal(onHard.length,0,onHard.length+' landform marks on hard ground - e.g. '
 +onHard.slice(0,4).map(o=>o.k+' on '+o.s+' at '+o.x+','+o.y+' ('+o.zone+')').join('; ')
 +'. A field may be rough; the road beside it may not.')

// --- 5. nothing floats and nothing sinks ------------------------------------------------------------
// Every landform mark is laid ON the ground - none of them is stacked on anything - so its underside
// belongs within a few centimetres of the ground under its own middle. This is "two grounds, not one"
// (AUDIT.md) at the scale of a pebble: a mark placed at one point and drawn two metres away is
// standing on different ground, and on a steep bank that is metres of floating.
offs.sort((a,b)=>a-b)
const p999=offs[Math.min(offs.length-1,Math.round(.999*(offs.length-1)))]
assert(p999<.45,'the worst thousandth of landform marks stands '+p999.toFixed(2)+' m off the ground '
 +'under itself (worst: '+worstFloat.k+' '+worstFloat.off.toFixed(2)+' m at '+worstFloat.x+','
 +worstFloat.y+' in '+worstFloat.zone+'). Anything that steps sideways has to step onto its own '
 +'ground first - place() it, do not offset the box.')

console.log('landform: '+land+' marks in '+chunks.length+' chunks ('+(land/marks*100).toFixed(1)+'% of all '
 +'ground cover), all '+Object.keys(KIND).length+' kinds reached - '+[...seen].sort().map(([k,n])=>k+' '+n).join(', '))
console.log('          answers the land: '+(flatM*100).toFixed(1)+'% of the ground cover on the flattest '
 +'fifth against '+(steepM*100).toFixed(1)+'% on the hilliest; watercourses use '+(fall*100).toFixed(0)+'% of the available fall '
 +'over '+pairs+' pairs')
console.log('          nothing on hard ground; worst thousandth stands '+p999.toFixed(3)+' m off its own ground')
