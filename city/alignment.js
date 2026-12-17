import {preserve} from './outdoors.js'
// Street topology stays on integer nodes. Positions in metres use the same
// displacement field on either side of every parcel, even before it streams.
import {zone} from './world.js'
import {mix,tutorial,bypass,skyBlock} from './region.js'
const streets=new Set(['Downtown','Sunset Strip','Old town','Freight yards','The Heights','Orchards','Pine forest','Dry lake'])
const B=48,cache=new Map()
const smooth=t=>t*t*(3-2*t)
const weight=d=>d<=9?1:d>=24?0:smooth((24-d)/15)
function data(seed){
 let m=cache.get(seed)
 if(!m){
  if(cache.size>=8)cache.delete(cache.keys().next().value)
  cache.set(seed,m={lots:new Map(),edges:new Map(),meshes:new Map()})
 }
 return m
}
function allowed(m,s,i,j){
 const key=i+','+j
 if(m.lots.has(key))return m.lots.get(key)
 // Special corridors, the tutorial, and graded highway approaches have
 // their own centerlines. Ease down to zero at their exact boundaries.
 const ok=!tutorial(i,j)&&!preserve(s,i,j)&&!(i>=-8&&i<=-3&&(j===0||j===1))&&
  !skyBlock(s,i,j)&&!bypass(s,i,j)&&(i-4)%18!==0&&(j+5)%18!==0&&streets.has(zone(s,i,j))
 if(m.lots.size>12000)m.lots.clear()
 m.lots.set(key,ok)
 return ok
}
function junction(m,s,i,j){
 return allowed(m,s,i,j)&&allowed(m,s,i-1,j)&&allowed(m,s,i,j-1)&&allowed(m,s,i-1,j-1)
}
function segment(m,s,i,j,vertical){
 const key=i+','+j+(vertical?'v':'h')
 if(m.edges.has(key))return m.edges.get(key)
 let seg=null
 if(allowed(m,s,i,j)&&allowed(m,s,i-(vertical?1:0),j-(vertical?0:1))){
  const phase=(mix(s,vertical?i:946,vertical?278:j)%6283)*.001
  const shift=(u,v)=>junction(m,s,u,v)?1.24*Math.sin((vertical?v:u)*1.16+phase)+.32*Math.sin((vertical?v:u)*.69-phase):0
  const a=shift(i,j),b=shift(i+(vertical?0:1),j+(vertical?1:0))
  // The short, single-block component is far smaller than the long sweep.
  const n=mix(s^(vertical?191:373),i,j)
  const bow=(n%2?1:-1)*(.1+(n%97)*.0013)*(a||b?1-.36*Math.abs(b-a):1.45)
  seg={a,b,bow}
 }
 if(m.edges.size>24000)m.edges.clear()
 m.edges.set(key,seg)
 return seg
}
function bend(seg,t){
 if(!seg)return 0
 return seg.a+(seg.b-seg.a)*smooth(t)+seg.bow*16*t*t*(1-t)*(1-t)
}
function sample(seed,x,y){
 const I=Math.round(x/B),J=Math.round(y/B),i=Math.floor(x/B),j=Math.floor(y/B)
 const m=data(seed)
 const dx=weight(Math.abs(x-I*B))*bend(segment(m,seed,I,j,true),y/B-j)
 const dy=weight(Math.abs(y-J*B))*bend(segment(m,seed,i,J,false),x/B-i)
 return [dx,dy]
}
// Match the renderer's 4 m triangles even at the boundary between parcels.
// Cache displacements, never per-frame world coordinates.
export function lattice(seed,i,j){
 const m=data(seed),key=i+','+j
 if(m.meshes.has(key))return m.meshes.get(key)
 let grid=null
 if(allowed(m,seed,i,j)&&(segment(m,seed,i,j,true)||segment(m,seed,i,j,false)||segment(m,seed,i+1,j,true)||segment(m,seed,i,j+1,false))){
  grid=new Float32Array(13*13*2)
  for(let y=0;y<=12;y++)for(let x=0;x<=12;x++)
   grid.set(sample(seed,i*B+x*4,j*B+y*4),(y*13+x)*2)
 }
 if(m.meshes.size>1600)m.meshes.delete(m.meshes.keys().next().value)
 m.meshes.set(key,grid)
 return grid
}
export function shift(seed,x,y){
 const i=Math.floor(x/B),j=Math.floor(y/B),grid=lattice(seed,i,j)
 if(!grid)return [0,0]
 const u=(x-i*B)/4,v=(y-j*B)/4,col=Math.min(11,Math.floor(u)),row=Math.min(11,Math.floor(v))
 const a=u-col,b=v-row,k=(row*13+col)*2,m=k+(a>=b?2:26),r=1-Math.max(a,b),s=Math.abs(a-b),t=Math.min(a,b)
 return [grid[k]*r+grid[m]*s+grid[k+28]*t,grid[k+1]*r+grid[m+1]*s+grid[k+29]*t]
}
export function project(seed,x,y){
 const [dx,dy]=shift(seed,x,y)
 return [x+dx,y+dy]
}
export function logical(seed,x,y){
 let u=x,v=y
 for(let k=0;k<6;k++){
  const [dx,dy]=shift(seed,u,v)
  if(Math.abs(x-dx-u)+Math.abs(y-dy-v)<.000001)break
  u=x-dx;v=y-dy
 }
 return [u,v]
}
export function roadDistance(seed,x,y){
 const [u,v]=logical(seed,x,y)
 return Math.min(Math.abs(u-B*Math.round(u/B)),Math.abs(v-B*Math.round(v/B)))
}
export function alignBlock(seed,b){
 if(!lattice(seed,b.i,b.j))return
 b.aligned=true;b.streetSeed=seed
 // A bounded material palette keeps wear varied without caching one texture per block.
 b.wear=mix(seed,b.i,b.j)%5
 b.key=(b.key||b.zone)+"-wear"+b.wear
 // Keep structures with their own local floor system rigid. Move ordinary
 // buildings and their collision bodies together, before spatial indexing.
 for(const [index,o] of b.items.entries()){
  const n=mix(seed^index,b.i,b.j)
  if(!b.landmark&&o.type==='office')o.h+=3.34*(n%3)
  if(o.type==='pine'||o.type==='oak'||o.type==='palm')o.h*=.87+(n%34)*.01
  if(o.garage||o.inner||o.type==='span'||o.type==='guard'||o.roof||o.type==='roofdoor')continue
  if(b.landmark&&!['lamp','hydrant','sign','signal','streetsign','oak','palm','bin','coin','marker'].includes(o.type))continue
  const [x,y]=project(seed,o.x,o.y)
  o.x=x;o.y=y
 }
 // Reuse the road outline for the paper map and rotating minimap.
 b.outline=[]
 for(const [u,v,dx,dy] of [[6,6,1,0],[42,6,0,1],[42,42,-1,0],[6,42,0,-1]])
  for(let k=0;k<36;k+=6)b.outline.push(project(seed,b.x+u+k*dx,b.y+v+k*dy))
}
export function fillParcel(c,b){
 c.beginPath()
 for(const [x,y] of b.outline)c.lineTo(x,y)
 c.closePath();c.fill()
}

// Preserve the nav graph's junction IDs and turn instructions. Only tessellate
// the drawn line, so a curve can't be mistaken for a new turn.
export function trace(seed,points){
 const line=[points[0]]
 for(let k=1;k<points.length;k++){
  const [x,y]=points[k-1],[u,v]=points[k]
  const grid=(x===u&&x%B===0)||(y===v&&y%B===0)
  const n=grid?Math.min(128,Math.ceil(Math.hypot(x-u,y-v)/8)):1
  for(let j=1;j<n;j++)line.push(project(seed,x+(u-x)*j/n,y+(v-y)*j/n))
  line.push(k<points.length-1&&grid?project(seed,u,v):points[k])
 }
 return line
}
