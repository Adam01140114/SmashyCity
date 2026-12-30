#!/usr/bin/env node
// A CHECK (not a tool): the world's drawing budget, in the only units that repeat.
//
// WHY IT IS COUNTED IN BOXES AND NOT IN FRAMES. PERFORMANCE.md's headline is that on this Mac the
// frame rate is pinned to the vertical refresh and detects nothing: every scenario ever measured came
// back at 59.9 fps while the world got between three and eight times dearer to generate underneath it.
// Anything pinned to fps, to a frame time, or to a millisecond of anything would pass today and pass
// after a regression, which is worse than no check. A box count is a pure property of the world: it is
// the same number on a loaded machine, on a quiet one, and on Robert's phone.
//
// WHAT IT GUARDS, and each limit is above a measured value, never under one:
//
//  1. THE HEAVIEST CHUNK. Measured 30 December, seed 413, 961 chunks: the worst chunk in the world is
//     1,534 boxes, at chunk (-8,8) in Old town. The limit is 1,700. A new model, or a denser placement
//     rule, that pushes one chunk past that is asking the renderer for a third as much again in the
//     single worst place a player can stand, and the frame rate on this Mac will not mention it.
//
//  2. BURIED BOXES, as a share of everything placed. Measured the same day: 45,085 of 520,643 boxes -
//     8.66% at this check's sampling density - are sealed inside another box and can never be seen from
//     any angle (tools/buried.mjs is the detector, PERFORMANCE.md records the finding, which at its own
//     finer density reads 44,620 and 8.57%). That is work the GPU is asked for and throws away. The
//     limit is 9.2%. This is deliberately a RATIO and not a count, so adding detail that CAN be seen
//     never reddens it and adding detail that cannot always does.
//
//     THE SHARE IS ONLY ASSERTED OVER THE WHOLE WORLD, and finding that out cost a wrong limit. A
//     225-chunk pass (SWEEP=7) reads 9.31%, over the limit, on exactly the same build - not because
//     anything is worse but because the inner chunks are a different mix of districts, and the nature
//     districts are the hollow ones (Copper Gorge 19.7%, Cedar Pass 18.7%, Orchards 16.2% against
//     Sunset Strip's 2.5%). A subset is a different population, not a cheaper look at the same one. So
//     a reduced sweep reports the share and does not judge it; limits 1 and 3 are maxima and a subset
//     can only ever find a smaller one, so those still hold.
//
//  3. ONE MODEL'S OWN HOLLOW. The hollowest model the world actually PLACES today buries 16 boxes (the
//     oak's boughs and acorn clusters, swallowed by the canopy tiers above them). The limit is 24.
//     This is the one that catches a new model shipped hollow, before the placement rules spread it.
//     `volcano` buries 46 and is not placed anywhere in seed 413; if it ever is, this limit reddens,
//     and that is correct - 46 invisible boxes is the fault this limit exists to name.
//
// THE LIMITS ARE CEILINGS ON WASTE, NOT ON DETAIL. Robert has spent this session asking for MORE
// detail - 103 nature models and 130 animals - and nothing here stands in the way of a model with more
// boxes in it, as long as they can be seen. Limit 2 is a share precisely so that it cannot.
//
// MUTATION TESTED, which is the rule for anything that reports a fault. Burying one more box in the
// oak (sinking a bough into the trunk) turns limit 2 and limit 3 red by name; putting it back turns
// them green. The run that proved it is in the report this check shipped with.
//
//   node tools/boxbudget.mjs            the whole world (961 chunks, a few minutes)
//   SWEEP=7 node tools/boxbudget.mjs    a 15x15 quick pass while you work
import assert from 'assert'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')
const {World,B}=await import('../city/world.js')

const CHUNK_BOXES=1700      // measured worst 1534, chunk (-8,8) Old town, seed 413, 30 Dec
const BURIED_SHARE=9.2      // measured 8.66% (45,085 of 520,643) over the whole world at N=8
const MODEL_BURIED=24       // measured worst PLACED model 16 (oak)

const rec=()=>({ox:0,oy:0,oz:0,c:0,ax:0,ay:0,out:[],
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push([x,y,z,bw,bl,bh,String(col)])},
 line(){},poly(){},text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})
const inside=(q,x,y,z)=>{const e=1e-4
 return x>=q[0]-q[3]/2-e&&x<=q[0]+q[3]/2+e&&y>=q[1]-q[4]/2-e&&y<=q[1]+q[4]/2+e
  &&z>=q[2]-e&&z<=q[2]+Math.max(q[5],0)+e}
// N is the grid per face. buried.mjs uses 12 before it will believe a box is hidden that looks proud;
// 8 is what this runs at, because it sweeps every model in the world and 12 triples the cost. A box
// this misses at 8 and buried.mjs finds at 12 is a box standing a few centimetres out of a big face -
// not the sealed-inside-another case either limit here is about.
const N=+(process.env.BURIED_N||8)
function hidden(list){
 let out=0;const E=.004
 list.forEach((q,i)=>{
  if(q[3]<=0||q[4]<=0||q[5]<=0)return
  const x0=q[0]-q[3]/2,y0=q[1]-q[4]/2,z0=q[2],hgt=Math.max(q[5],0)
  let n=0,cov=0
  const at=(x,y,z)=>{n++;for(let j=0;j<list.length;j++)if(j!==i&&inside(list[j],x,y,z)){cov++;return}}
  for(let a=0;a<N;a++)for(let b=0;b<N;b++){
   const u=(a+.5)/N,v=(b+.5)/N
   at(x0-E,y0+q[4]*u,z0+hgt*v);at(x0+q[3]+E,y0+q[4]*u,z0+hgt*v)
   at(x0+q[3]*u,y0-E,z0+hgt*v);at(x0+q[3]*u,y0+q[4]+E,z0+hgt*v)
   at(x0+q[3]*u,y0+q[4]*v,z0+hgt+E)
  }
  if(cov/n>.97)out++
 })
 return out
}

const R=+(process.env.SWEEP||15)
const w=new World(413),chunks=[]
for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(c)chunks.push(c)
}
assert.ok(chunks.length>0,'the sweep found no chunks at all - the world did not build')

// each model type costed once, at sixteen positions, worst taken: the fault is usually in one branch
// of a position hash, so a model can be clean at the origin and hollow a metre away (buried.mjs)
const need=new Map()
for(const c of chunks)for(const o of c.items||[])if(o.type&&!need.has(o.type))need.set(o.type,{...o})
const per=new Map()
for(const [type,o] of need){
 let boxes=0,bur=0
 for(let g=0;g<16;g++){
  const r=rec(),at={...o,x:g*3.25+.25,y:(g%4)*5.5+.5,z0:0,g:0,base:0}
  try{prop(r,at)}catch(e){continue}
  if(!r.out.length)continue
  if(r.out.length>boxes)boxes=r.out.length
  const h=hidden(r.out);if(h>bur)bur=h
 }
 per.set(type,{boxes,bur})
}

let total=0,buried=0,worst={boxes:-1}
for(const c of chunks){
 let b=0,u=0
 for(const o of c.items||[]){const p=per.get(o.type);if(!p)continue;b+=p.boxes;u+=p.bur}
 total+=b;buried+=u
 if(b>worst.boxes)worst={boxes:b,buried:u,zone:c.zone||'(none)',at:[c.i,c.j]}
}
const share=100*buried/Math.max(1,total)
const hollow=[...per].filter(([,p])=>p.bur>0).sort((a,b)=>b[1].bur-a[1].bur)

console.log('box budget: seed 413, '+chunks.length+' chunks, '+need.size+' model types placed')
console.log('  boxes placed              '+total)
console.log('  sealed, never visible     '+buried+'  ('+share.toFixed(2)+'%, limit '+BURIED_SHARE+'%)')
console.log('  heaviest chunk            '+worst.boxes+' boxes at '+worst.at.join(',')+' in '+worst.zone
 +'  (limit '+CHUNK_BOXES+')')
console.log('  hollowest model           '+hollow[0][0]+', '+hollow[0][1].bur+' buried boxes  (limit '+MODEL_BURIED+')')

assert.ok(worst.boxes<=CHUNK_BOXES,'chunk '+worst.at.join(',')+' in '+worst.zone+' places '+worst.boxes
 +' boxes, over the '+CHUNK_BOXES+' this world is allowed in one chunk. That is the single heaviest '
 +'place a player can stand, and the frame rate on this Mac will not mention it (PERFORMANCE.md).')
if(R!==15)console.log('  (SWEEP='+R+': a subset is a different mix of districts, so the share above is '
 +'reported and not judged - see the head of this file. The chunk and model limits still hold.)')
else assert.ok(share<=BURIED_SHARE,share.toFixed(2)+'% of every box this world places ('+buried+' of '+total
 +') is sealed inside another box and can never be seen from any angle, over the '+BURIED_SHARE+'% limit. '
 +'Run `node tools/buried.mjs` to see which models, and MOVE the boxes until they can be seen rather '
 +'than deleting them - they are the detail Robert asked for, drawn correctly and swallowed.')
assert.ok(hollow[0][1].bur<=MODEL_BURIED,'the model `'+hollow[0][0]+'` draws '+hollow[0][1].bur
 +' boxes that can never be seen from any angle, over the '+MODEL_BURIED+' one model is allowed. '
 +'Run `node tools/buried.mjs '+hollow[0][0]+' --all` for the list, with each box\'s colour and position.')
console.log('box budget: the world draws '+total+' boxes, '+share.toFixed(2)+'% of them invisible, and '
 +'no chunk, no model and no share is over its limit')
