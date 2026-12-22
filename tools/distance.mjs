import assert from 'node:assert/strict'
import {ground,height} from '../city/terrain.js'
import {generate,B} from '../city/world.js'
import {tile,wanted,landTint,SAMPLE,SINK,NEAR,FAR} from '../city/distance.js'

assert.equal(B%SAMPLE,0,'a chunk must divide into whole samples or tiles will not meet')
const N=B/SAMPLE, VERTS=N*N*6

// scene.js radar() paints a chunk `b.radar || (b.rural ? '#43685b' : '#5b6270')`. The distant land has
// to work that out without generating the chunk, so this holds the cheap answer to the real one. Change
// a zone's colour in world.js and forget distance.js, and this is where you find out.
let checked=0,water=0
for(const seed of [1,7,413,9001]){
 for(let i=-14;i<=14;i+=2)for(let j=-14;j<=20;j+=3){
  const lot=generate(seed,i,j)
  if(lot.lake||lot.bw||lot.pass!=null)continue     // water and the hand-built coast paint themselves
  const want=lot.radar||(lot.rural?'#43685b':'#5b6270')
  assert.equal(landTint(seed,i,j),want,'chunk '+i+','+j+' of seed '+seed+' ('+lot.zone+')')
  checked++
 }
}
assert(checked>400,'only pinned '+checked+' chunks against the real world')

for(const seed of [1,7,413,9001,20260101]){
 for(let i=-10;i<=10;i+=5)for(let j=-6;j<=24;j+=6){
  const t=tile(seed,i,j)
  assert.equal(t.position.length,VERTS*3)
  assert.equal(t.color.length,VERTS*3)
  for(let v=0;v<VERTS;v++){
   const x=t.position[v*3],y=t.position[v*3+1],z=-t.position[v*3+2]
   assert(Number.isFinite(x+y+z),'a vertex came out NaN at '+i+','+j)
   // every vertex inside its own chunk, so neighbouring tiles tile the plane instead of overlapping
   assert(x>=i*B-1e-6&&x<=(i+1)*B+1e-6&&z>=j*B-1e-6&&z<=(j+1)*B+1e-6,'tile '+i+','+j+' spilled to '+x+','+z)
   // and standing on the world, not near it
   assert(Math.abs(y-(height(seed,x,z)-SINK))<2e-3,'tile '+i+','+j+' is not the shape of the land')
  }
  for(let c=0;c<t.color.length;c++)assert(t.color[c]>=0&&t.color[c]<=1,'colour out of range: '+t.color[c])
  // flat shading: the three corners of one triangle share a colour, or it would not read as a facet
  for(let v=0;v<VERTS;v+=3)for(let k=0;k<3;k++)
   assert.equal(t.color[v*3+k],t.color[(v+2)*3+k],'a triangle came out smooth-shaded')
 }
}
// The whole point of SINK: the coarse skin passes under the real ground where the two meet, rather than
// standing proud of it in a step you can see from the road. Measured against the ground the car drives on.
{
 let n=0,above=0,worst=0
 for(const seed of [1,413,9001])for(let k=0;k<2200;k++){
  const x=(k*149)%5200-2600,y=(k*367)%7000-1200
  const d=(height(seed,x,y)-SINK)-ground(seed,x,y)
  n++;if(d>0){above++;worst=Math.max(worst,d)}
 }
 assert(above/n<.004,(above/n*100).toFixed(2)+'% of the coarse land pokes through the real ground')
 assert(worst<6,'worst poke-through '+worst.toFixed(1)+' m')
}
// Water is decided by height, not by a list of zone names, so a sea put in later is sea here too -
// and it is painted the water colour exactly, flat, with none of the hillside shading.
{
 const flat=(seed,i,j)=>{for(let a=0;a<=N;a++)for(let b=0;b<=N;b++)if(height(seed,i*B+a*SAMPLE,j*B+b*SAMPLE)>0)return false;return true}
 const SEA=[0x39,0x96,0xbd].map(v=>v/255)
 let found=0
 for(const seed of [1,7,413])for(let i=-18;i<=18&&found<8;i++)for(let j=-18;j<=18&&found<8;j++){
  if(!flat(seed,i,j))continue
  found++
  const t=tile(seed,i,j)
  for(let v=0;v<VERTS;v++)for(let k=0;k<3;k++)
   assert(Math.abs(t.color[v*3+k]-SEA[k])<1e-3,
    'open water at '+i+','+j+' of seed '+seed+' was not painted as water: '+[...t.color.slice(v*3,v*3+3)])
 }
 assert(found>0,'found no water to check')
}
// Land is not: a sloped chunk comes out as facets of different brightness, or the distance reads as a
// flat sheet of colour with no relief in it at all.
{
 let shaded=0,steep=0
 for(const seed of [1,413,9001])for(let i=-12;i<=12;i+=3)for(let j=0;j<=24;j+=3){
  const h=(a,b)=>height(seed,i*B+a*SAMPLE,j*B+b*SAMPLE)
  if(Math.max(h(0,0),h(N,0),h(0,N),h(N,N))-Math.min(h(0,0),h(N,0),h(0,N),h(N,N))<6)continue
  steep++
  const t=tile(seed,i,j)
  const reds=new Set();for(let v=0;v<VERTS;v+=3)reds.add(t.color[v*3].toFixed(4))
  if(reds.size>1)shaded++
  // and never brighter or darker than the stated range about the chunk's own colour
  const base=parseInt(landTint(seed,i,j).slice(1,3),16)/255
  for(let v=0;v<VERTS;v++){
   if(Math.abs(t.color[v*3]-0x39/255)<1e-3&&Math.abs(t.color[v*3+2]-0xbd/255)<1e-3)continue  // a water quad in a shore chunk
   assert(t.color[v*3]<=base*1.2+1e-6&&t.color[v*3]>=base*.74-1e-6,
    'shading left the stated range at '+i+','+j+': '+t.color[v*3]+' from '+base)
  }
 }
 assert(steep>8,'only found '+steep+' sloped chunks to check')
 assert(shaded/steep>.9,'only '+shaded+' of '+steep+' sloped chunks came out with any relief')
}
// wanted(): the ring, nearest first, never over a chunk that has its own detailed mesh.
{
 const has=new Set(['0,0','0,1','1,0','-1,0','0,-1','3,3'])
 const w=wanted(24,24,id=>has.has(id))
 assert(w.length>200,'only '+w.length+' chunks in the ring')
 let last=-1
 for(const [i,j,d] of w){
  assert(!has.has(i+','+j),'covered a chunk that already has detail: '+i+','+j)
  assert(d>=NEAR-1e-9&&d<=FAR+1e-9,'chunk at '+d.toFixed(1)+' m is outside ['+NEAR+', '+FAR+']')
  assert(d>=last-1e-9,'the ring is not sorted nearest first')
  last=d
 }
 assert.equal(new Set(w.map(([i,j])=>i+','+j)).size,w.length,'the ring repeats a chunk')
 // complete: nothing in the band is left out
 const inRing=new Set(w.map(([i,j])=>i+','+j))
 for(let i=-20;i<=20;i++)for(let j=-20;j<=20;j++){
  const d=Math.hypot(i*B+B/2-24,j*B+B/2-24)
  if(d<NEAR||d>FAR||has.has(i+','+j))continue
  assert(inRing.has(i+','+j),'a hole in the ring at '+i+','+j)
 }
 // a shorter range is a subset, so Performance mode is the same land seen less far
 const near=new Set(wanted(24,24,id=>has.has(id),FAR*.62).map(([i,j])=>i+','+j))
 for(const id of near)assert(inRing.has(id),'the short ring left the long one at '+id)
 assert(near.size<inRing.size,'shortening the range changed nothing')
}
// Driving does not churn the pool: a car travelling one chunk keeps most of what it had.
{
 const before=new Set(wanted(0,0).map(([i,j])=>i+','+j))
 const after=wanted(B,0).map(([i,j])=>i+','+j)
 const kept=after.filter(id=>before.has(id)).length
 assert(kept/after.length>.8,'only '+(kept/after.length*100).toFixed(0)+'% of tiles survived one chunk of travel')
}
console.log('distance: '+checked+' tints pinned to the real world, tiles, sink, water and the ring - ok')
