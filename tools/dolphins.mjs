// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {eventArt} from '../city/happenings.js'

// The Sound is the BIGGEST zone in the world - 357 chunks in a sweep of the map, more than Downtown,
// Old town and Sunset Strip put together - and it had nothing of its own at all. You drive the coast
// road beside it for minutes looking at flat blue.
//
// A pod arcing out of the water is the reason to look left. The thing that makes it read as a leap
// rather than a plank skipping along is that each segment of the body reads the arc at its OWN point:
// the nose is already rising while the tail is still down, and going back in the nose is under while
// the tail is still up. So this check measures the CURVE, not the presence of boxes.
const BACK=0x44566a, FLANK=0x5a6d80, FIN=0x3a4a5c, SPLASH=0xe8f6ff
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/if\(b\.zone==='The Sound'\|\|b\.zone==='Open ocean'\)\{/.test(src),'the Sound lost its dolphins')
assert(/g\.world\.surface\(along,v\)!=='water'\)continue/.test(src),
 'the dolphins no longer check they are on water - a pod leaping across a car park')

const w=new World(413)
const draw=(b,n,t)=>{
 const out=[]
 eventArt({box:(x,y,z,ww,l,h,c)=>out.push({x,y,z,w:ww,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t,seed:413,night:0,cards:new Set(),players:[{}],world:w},b,n,()=>0)
 return out
}

let sound=0,checked=0,withPod=0,curved=0,splashes=0,maxLift=0,lines=0
const heights=[]
for(let j=-120;j<=120;j++)for(let i=-30;i<=30;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b||b.zone!=='The Sound')continue
 sound++
 if(sound%4)continue
 checked++
 let sawPod=false,sawCurve=false
 for(let k=0;k<26;k++){
  const t=k*.21
  const out=draw(b,sound,t)
  const body=out.filter(o=>o.c===BACK||o.c===FLANK)
  const fins=out.filter(o=>o.c===FIN)
  splashes+=out.filter(o=>o.c===SPLASH).length
  if(!body.length)continue
  sawPod=true
  // The curve, measured WITHIN one animal. Pairs only, and only boxes near enough in both directions
  // to be the same creature - a body is about 3 m nose to tail and the next dolphin is 3.6 m behind,
  // so grouping by a rounded line mixes the pod and two animals mid-leap fake a curve on their own.
  for(let p1=0;p1<body.length&&!sawCurve;p1++)for(let p2=p1+1;p2<body.length;p2++){
   const A=body[p1],Bx=body[p2]
   const dx=Math.abs(A.x-Bx.x)
   if(Math.abs(A.y-Bx.y)>.001||dx<.95||dx>1.15)continue   // adjacent segments of the SAME animal
   if(Math.abs(A.z-Bx.z)>.05){sawCurve=true;break}
  }
  for(const o of body)heights.push(o.z)
  {
   const ys=[...new Set(body.map(o=>o.y))].sort((p,q)=>p-q)
   for(let a0=0;a0<ys.length;a0++){
    let near=1
    for(let b0=a0+1;b0<ys.length&&ys[b0]-ys[a0]<=6;b0++)near++
    lines=Math.max(lines,near)
   }
  }
  if(fins.length)maxLift=Math.max(maxLift,...fins.map(f=>f.z))
 }
 if(sawPod)withPod++
 if(sawCurve)curved++
 if(checked>=14)break
}

assert(sound>80,'only '+sound+' chunks of The Sound found - the sweep is wrong, not the game')
assert(withPod>=checked*.5,'only '+withPod+' of '+checked+' sampled Sound chunks ever showed a dolphin')
assert(curved>=withPod*.6,'the bodies are flat in '+(withPod-curved)+' of '+withPod+' chunks: each segment '
 +'is reading the same point of the arc, so it is a plank skipping along rather than an animal leaping')
assert(splashes>0,'no splash anywhere - a dolphin blinks into existence and out again')

// --- and the pod is a formation, not a queue ---------------------------------------------------------
// The first version staggered them with `(sd*7 + k*5) % 5`, where the k term is a multiple of the
// modulus and vanishes - so every dolphin got the same offset and the pod swam nose to tail along one
// exact line. That is valid geometry and reads as a mechanism, so no amount of curve-checking would
// have found it; printing the boxes did.
assert(lines>=2,'every pod swims on a single line ('+lines+' within a pod\u2019s width): it is a queue, not a formation')

// and they have to go UNDER as well as over, or it is a line of boats
const span=Math.max(...heights)-Math.min(...heights)
assert(span>.6,'the whole pod stays within '+span.toFixed(2)+' m of one height: nothing is leaping')

console.log('dolphins: '+sound+' Sound chunks, '+checked+' sampled, '+withPod+' with a pod up, '+curved
 +' showing a curved body, '+splashes+' splashes, '+span.toFixed(1)+' m between the top of a leap and the water')
