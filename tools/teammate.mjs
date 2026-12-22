// A teammate off the edge of the minimap still has to show which way they are.
//
// The radar draws each other player as a dot in world units, so a friend beyond its reach (about 69 m)
// falls outside the circle and vanishes - which is the exact moment you need them, above all when they
// are down and counting. Anyone past the rim is pinned TO the rim, pointing their way, with how far.
//
// This tests the clamp itself: that the marker lands ON the rim, that it points at the teammate, and
// that it follows the radar as it rotates to your heading. An arrow on the rim that points the wrong
// way is worse than no arrow - it sends you away from a friend who is bleeding out.
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const any=()=>new Proxy(function(){},{get:(t,k)=>k==='data'?new Uint8ClampedArray(4):any(),apply:()=>any()})
const ctx=any()
globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx}),
 getElementById:()=>null,querySelectorAll:()=>[],addEventListener(){}}
const {rimMark}=await import('../city/scene.js')
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const S=300/138, RIM=300*.40      // the radar's own scale and rim, as radar() uses them

// --- close by: no rim marker, the ordinary dot does the job --------------------------------------
if(rimMark(10,0,S,1,0,RIM))fail('a teammate 10 m away is pushed to the rim instead of drawn in place')
if(rimMark(0,0,S,1,0,RIM))fail('a teammate standing on you produces a marker (and a divide by zero)')

// --- far away: on the rim, and pointing at them ---------------------------------------------------
const far=[[200,0],[0,200],[-180,140],[90,-260],[-300,-300]]
for(const [dx,dy] of far){
 for(const head of [0,.7,1.9,-2.4,3.1]){
  const ca=Math.cos(head),sa=Math.sin(head)
  const mk=rimMark(dx,dy,S,ca,sa,RIM)
  if(!mk)fail('a teammate '+Math.round(Math.hypot(dx,dy))+' m away produced no marker at all')
  const on=Math.hypot(mk.kx,mk.ky)
  if(Math.abs(on-RIM)>.01)fail('the marker sits '+on.toFixed(1)+'px from centre, not on the '+RIM+'px rim')
  // it must point the same way the teammate's own dot WOULD have been drawn
  const ux=S*(ca*dx-sa*dy),uy=-S*(sa*dx+ca*dy)
  const want=Math.atan2(uy,ux)
  let off=Math.abs(((mk.ang-want+Math.PI*3)%(Math.PI*2))-Math.PI)
  if(off>.001)fail('the marker points '+(off*57.3).toFixed(1)+'\u00b0 away from the teammate (heading '+head+')')
  if(Math.abs(mk.away-Math.hypot(dx,dy))>.01)fail('the distance on the marker is wrong')
 }
}

// --- it has to TURN with the radar, or it is just a decoration ------------------------------------
const a0=rimMark(200,0,S,1,0,RIM).ang
const a1=rimMark(200,0,S,Math.cos(1.2),Math.sin(1.2),RIM).ang
if(Math.abs(a0-a1)<.3)fail('the marker does not move when the radar rotates: it is not tracking anyone')

// --- and radar() has to actually call it ----------------------------------------------------------
const src=readFileSync('city/scene.js','utf8')
if(!/rimMark\(b\.x-p\.x,b\.y-p\.y/.test(src))fail('radar() never calls rimMark, so none of this is drawn')
if(!/strokeText\(m\+'m'/.test(src))fail('the marker carries no distance, so you cannot tell 80 m from 800')
if(!/q\.down&&Math\.sin\(t\*8\)/.test(src))fail('a downed teammate\u2019s rim marker does not flash')

console.log('teammate: '+(far.length*5)+' off-map positions across 5 headings - every marker on the rim, '
 +'aimed at the teammate, turning with the radar, carrying its distance')
