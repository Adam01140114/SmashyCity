// THE KERB IS HELD ABOVE THE ROAD, NOT ABOVE SEA LEVEL.
//
// city/curb.js kerbLine() dresses every street the ring painter paints: a gutter channel, a kerb
// stone, a dropped kerb at the crossings and the pavement's edge course behind it. All of it is
// drawn relative to ground() sampled where the thing stands, and the reason that matters is one
// number: a street in the Heights falls 10 m across a single 48 m chunk, so a pavement built the
// obvious way - one flat slab at the block's height - floats 5 m at the top of the street and is
// buried 5 m at the bottom. That is the failure GEOGRAPHY.md names, and it is invisible from the
// air and unmissable from the pavement.
//
// So this check rebuilds the geometry THE WAY city/third.js BUILDS IT - the item's own origin, the
// ground under that origin, the item's pose - and measures the result against the ground underneath
// each vertex. Reading curb.js's stored rows instead would only prove the arithmetic agrees with
// itself; the question is whether what is DRAWN sits on the land.
//
// What it holds:
//  1. the kerb's top is a constant height above the ground at the road's EDGE, on every gradient
//  2. the gutter's invert is exactly at TERRAIN.roadEdge, which is where ROAD.crown sheds to zero
//  3. nothing it draws floats above, or is buried in, the ground it stands on
//  4. every marked crossing has a dropped kerb at it, and the drop is a real drop
//  5. the kerb exists on the streets that have one painted, rather than on a scattering of them
import assert from 'node:assert/strict'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')
const {World,B}=await import('../city/world.js')
const {ground,TERRAIN,ROAD}=await import('../city/terrain.js')

const SEED=413, R=9
// the colours curb.js gives each surface - this check reads what was DRAWN, so it reads them by the
// part they belong to rather than by any index into the item
const TOP='#cfc8b8',CHAN='#4f5360',APR='#c6bfae',TAC='#c4643a',DRV='#b2ac9e'
const PAVE=new Set([APR,TAC,DRV])

// a Mesher stand-in that hands back world-space vertices, placed exactly as city/third.js places
// them: m.ox/oy are the item's own position and m.oz the ground under it
const rec=(o,oz)=>{const m={ox:o.x,oy:o.y,oz,ca:1,sa:0,ax:1,out:[],
 pose(a=0){m.ca=Math.cos(a);m.sa=Math.sin(a)},
 at(x,y,z){return [m.ox+x*m.ca+y*m.sa,m.oy-x*m.sa+y*m.ca,m.oz+z]},
 poly(col,...p){const v=[];for(let i=0;i<p.length;i+=3)v.push(m.at(p[i],p[i+1],p[i+2]));m.out.push([col,v])},
 box(){},line(){},text(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]};return m}

const n1=a=>a.length-1
const w=new World(SEED)
const tops=[],drops=[],gap=[],invert=[]
let kerbed=0,painted=0,runs=0,grade=0
// the dispatch at the top of city/ground.js: the chunks whose ground is painted with the street
// section's five rings, which are the chunks whose kerb this is
const rings=b=>!(b.hills||b.north||b.valley||b.pass!=null||b.bw||b.lake||b.apt||b.desert||b.snow||
 b.wind||b.volc||b.candy||b.mil||b.med||b.coast||b.secret||b.site||b.trail||b.vines)
const CITY=new Set(['Downtown','Old town','Sunset Strip','Freight yards','The Heights','West End'])
for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b)continue
 const ks=b.items.filter(o=>o.type==='kerbRun')
 if(CITY.has(b.zone)&&rings(b)){painted++;if(ks.length)kerbed++}
 for(const o of ks){
  runs++
  const gz0=ground(SEED,o.x,o.y),m=rec(o,gz0)
  prop(m,o)
  m.pose(o.dir)                     // prop() leaves the mesher unposed; the rows are in the posed frame
  for(const [col,v] of m.out){
   if(col===TOP){
    // the two corners of the kerb stone's top that stand over the kerb's FACE line, which is the
    // road's edge: how high above the road is the kerb, here?
    for(const p of [v[0],v[3]])tops.push(p[2]-ground(SEED,p[0],p[1]))
   }else if(col===CHAN){
    // the channel's inner edge is its invert, against the kerb's foot
    for(const p of [v[1],v[2]]){
     if(b.aligned)continue          // a warped block's edges are not the chunk's own: nothing to measure against
     const u=((p[0]%B)+B)%B,q=((p[1]%B)+B)%B
     invert.push(Math.min(Math.min(u,B-u),Math.min(q,B-q)))
     gap.push(p[2]-ground(SEED,p[0],p[1]))
    }
   }else if(PAVE.has(col)){
    for(const p of [v[1],v[2]])gap.push(p[2]-ground(SEED,p[0],p[1]))
    if(col!==APR)drops.push(1)
   }
  }
  // The gradient this run was laid on, for the report: it is the steep ones that prove the point.
  // Taken off the GROUND under the run's two ends rather than off the heights the item stored -
  // read from the item, a mutation that flattens the kerb also flattens this, and the guard below
  // then reports "there is no hill in the sweep" instead of "the kerb is a slab".
  const st=o.st,A=m.at(st[0][1],st[0][0],0),Z=m.at(st[n1(st)][1],st[n1(st)][0],0)
  const run=Math.hypot(Z[0]-A[0],Z[1]-A[1])
  if(run>4)grade=Math.max(grade,Math.abs(ground(SEED,Z[0],Z[1])-ground(SEED,A[0],A[1]))/run*100)
 }
}
assert(runs>600,'only '+runs+' kerb runs built across '+((2*R+1)**2)+' chunks - the sweep found almost '
 +'nothing, so every measurement below would pass by measuring nothing')
assert(grade>8,'the steepest street a kerb was laid on in this sweep falls only '+grade.toFixed(1)
 +'%. A kerb that follows the road is trivially right on the level; this check proves nothing unless '
 +'the sweep contains a hill')

// 1. THE REVEAL. Away from the ramps the kerb stands one height above the road, everywhere.
const DESIGN=Math.max(...tops)
const full=tops.filter(h=>h>DESIGN-.004)
assert(full.length>tops.length*.4,'only '+full.length+' of '+tops.length+' kerb-top corners stand at '
 +'the full reveal - either the ramps have eaten the kerb or the reveal is not one number')
const spread=Math.max(...full)-Math.min(...full)
assert(spread<.005,'the kerb\'s reveal varies by '+(spread*1000).toFixed(0)+' mm along the streets of '
 +'the world. It is meant to be a constant height ABOVE THE ROAD - measured against ground() at the '
 +'road\'s edge under each corner - so any spread at all means something is being held at a height '
 +'of its own instead of on the land: a slab, a cached height, a chunk-wide constant')
assert(DESIGN>.09&&DESIGN<.2,'the kerb stands '+DESIGN.toFixed(3)+' m above the road. A kerb is 100 to '
 +'150 mm; below that you cannot see it and above it is a wall')

// 2. THE GUTTER IS WHERE THE CROWN SHEDS. ROAD.crown is a parabola that reaches zero at
//    TERRAIN.roadEdge, so that is where the water arrives and that is where the channel has to be.
const iLo=Math.min(...invert),iHi=Math.max(...invert)
assert(invert.length>400,'only '+invert.length+' channel samples on unwarped blocks')
assert(Math.abs(iLo-TERRAIN.roadEdge)<.02&&Math.abs(iHi-TERRAIN.roadEdge)<.02,
 'the gutter\'s invert runs from '+iLo.toFixed(2)+' to '+iHi.toFixed(2)+' m from the chunk edge, and '
 +'ROAD.crown ('+ROAD.crown+' m) sheds to zero at TERRAIN.roadEdge = '+TERRAIN.roadEdge+'. A channel '
 +'anywhere else collects nothing')

// 3. NOTHING FLOATS AND NOTHING IS BURIED. Every surface drawn on the ground is measured against the
//    ground under its own corners - not against the ground under the item, which is the mistake this
//    whole file exists to prevent.
const lo=Math.min(...gap),hi=Math.max(...gap)
assert(lo>=-.005,'a surface this file draws is '+(-lo*100).toFixed(1)+' cm BELOW the ground under it: '
 +'buried pavement, which is what a flat slab laid across a slope does at the downhill end')
assert(hi<.16,'a surface this file draws stands '+(hi*100).toFixed(1)+' cm ABOVE the ground under it: '
 +'pavement floating on nothing, which is what a flat slab does at the uphill end')

// 4. THE CROSSINGS. The ring painter draws a zebra at both ends of every side of a city block and
//    curb.js signalWalk walks people over it: the kerb has to come down there or the crossing ends
//    at a step.
assert(drops.length>200,'only '+drops.length+' dropped-kerb panels across '+runs+' runs - a marked '
 +'crossing that still has a 14 cm kerb across it is a step in the middle of a pedestrian route')
const least=Math.min(...tops)
assert(least<DESIGN*.4,'the lowest the kerb ever gets is '+(least*1000).toFixed(0)+' mm against a '
 +'full reveal of '+(DESIGN*1000).toFixed(0)+' mm. A dropped kerb that is not dropped is paint')

// 5. COVERAGE. A kerb on one street and none on its neighbour reads worse than no kerbs at all.
assert(painted>120,'only '+painted+' city chunks with a painted street section in the sweep')
assert(kerbed>painted*.9,'only '+kerbed+' of '+painted+' city chunks whose ground is painted with a '
 +'kerb band actually have a kerb built on it. Half a district kerbed and half not is more obviously '
 +'wrong than none of it')

console.log('kerbline: '+runs+' kerb runs over '+kerbed+' of '+painted+' painted city chunks, on streets '
 +'up to '+grade.toFixed(1)+'% · the kerb stands '+(DESIGN*1000).toFixed(0)+' mm above the road and '
 +'varies by '+(spread*1000).toFixed(1)+' mm over '+full.length+' corners on every gradient · the gutter\'s '
 +'invert is at '+iLo.toFixed(2)+' m, where ROAD.crown sheds · '+drops.length+' dropped-kerb panels at '
 +'the crossings · nothing drawn sits more than '+(hi*100).toFixed(1)+' cm off its own ground')
