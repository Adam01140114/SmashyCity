import {preserve} from './outdoors.js'
// Street topology stays on integer nodes. Positions in metres use the same
// displacement field on either side of every parcel, even before it streams.
import {landmark,zone} from './world.js'
import {mix,tutorial,bypass,skyBlock} from './region.js'
const streets=new Set(['Downtown','Sunset Strip','Old town','Freight yards','The Heights','Orchards','Pine forest','Dry lake'])
const B=48,cache=new Map()
export const CELL=4   // the displacement lattice's spacing, in metres (13 nodes across a 48 m chunk)
const smooth=t=>t*t*(3-2*t)
const across=d=>d<=8?0:d>=40?1:smooth((d-8)/32)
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
 const z=zone(s,i,j)
 const ok=!tutorial(i,j)&&!preserve(s,i,j)&&!(i>=-8&&i<=-3&&(j===0||j===1))&&
  !skyBlock(s,i,j)&&!bypass(s,i,j)&&(i-4)%18!==0&&(j+5)%18!==0&&streets.has(z)&&
  !['parkade','alley','gas','construction'].includes(landmark(s,i,j,z))
 if(m.lots.size>12000)m.lots.clear()
 m.lots.set(key,ok)
 return ok
}
function junction(m,s,i,j){
 return allowed(m,s,i,j)&&allowed(m,s,i-1,j)&&allowed(m,s,i,j-1)&&allowed(m,s,i-1,j-1)
}
// Controls are shared along an entire street. The cubic spline keeps a
// nonzero tangent at crossings, including when the next chunk isn't loaded.
// At a fixed corridor the end tangent is zero and the first control is
// attenuated to keep the transition within the steering budget.
function segment(m,s,i,j,vertical){
 const key=i+','+j+(vertical?'v':'h')
 if(m.edges.has(key))return m.edges.get(key)
 let seg=null
 if(allowed(m,s,i,j)&&allowed(m,s,i-(vertical?1:0),j-(vertical?0:1))){
  const row=vertical?i:j,start=vertical?j:i
  const phase=(mix(s,vertical?193:729,37)%6283)*.001+row*.43
  const free=k=>vertical?junction(m,s,row,k):junction(m,s,k,row)
  const control=k=>{
   if(!free(k))return 0
   const scale=free(k-1)&&free(k+1)?6.3:2.32
   return scale*(.87*Math.sin(k*1.12+phase)+.13*Math.sin(k*.61-phase))
  }
  const a=control(start-1),b=control(start),c=control(start+1),d=control(start+2)
  const left=free(start),right=free(start+1)
  const n=mix(s^(vertical?191:373),i,j)
  // A segment pinned at both ends gets only a shallow local bow.
  seg={p:left?(a+4*b+c)/6:0,q:right?(b+4*c+d)/6:0,
       u:left?(c-a)/2:0,v:right?(d-b)/2:0,
       bow:left||right?0:(n%2?1:-1)*(.17+(n%97)*.0014)}
 }
 if(m.edges.size>24000)m.edges.clear()
 m.edges.set(key,seg)
 return seg
}
function bend(seg,t){
 if(!seg)return 0
 const {p,q,u,v,bow}=seg
 return p+(q-p)*smooth(t)+t*(1-t)*(u*(1-t)-v*t+bow*16*t*(1-t))
}
// Blend opposite curbs through the lot. Both lanes get the same shift.
// Returning to zero at the parcel center would pinch the sidewalks.
function sample(seed,x,y){
 const i=Math.floor(x/B),j=Math.floor(y/B),u=x-i*B,v=y-j*B,m=data(seed)
 const tx=across(u),ty=across(v)
 const dx=(1-tx)*bend(segment(m,seed,i,j,true),v/B)+tx*bend(segment(m,seed,i+1,j,true),v/B)
 const dy=(1-ty)*bend(segment(m,seed,i,j,false),u/B)+ty*bend(segment(m,seed,i,j+1,false),u/B)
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
   grid.set(sample(seed,i*B+x*CELL,j*B+y*CELL),(y*13+x)*2)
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
 for(let k=0;k<16;k++){
  const [dx,dy]=shift(seed,u,v)
  if(Math.abs(x-dx-u)+Math.abs(y-dy-v)<.00000001)break
  u=x-dx;v=y-dy
 }
 return [u,v]
}
export function roadDistance(seed,x,y,avenue){
 const [u,v]=logical(seed,x,y)
 const d=Math.min(Math.abs(u-B*Math.round(u/B)),Math.abs(v-B*Math.round(v/B)))
 if(!avenue||d<1e-6)return d
 const i=Math.floor(u/B),j=Math.floor(v/B),dir=avenue(seed,i,j)
 if(!dir)return d
 const a=u-i*B,b=v-j*B
 return Math.min(d,Math.abs(dir===1?a-b:a+b-B)*Math.SQRT1_2)
}
export function alignBlock(seed,b){
 if(!lattice(seed,b.i,b.j))return
 b.aligned=true;b.streetSeed=seed
 // A bounded material palette keeps wear varied without caching one texture per block.
 b.wear=mix(seed,b.i,b.j)%5
 b.key=(b.key||b.zone)+"-wear"+b.wear
 // Translate the whole launch lane as a unit so both gates line up.
 if(b.secret){
  const s=b.secret,[x,y]=project(seed,s.x,s.y)
  for(const o of b.items)if(o.secret!=null){o.x+=x-s.x;o.y+=y-s.y}
  s.x=x;s.y=y
 }
 // Keep structures with their own local floor system rigid. Move ordinary
 // buildings and their collision bodies together, before spatial indexing.
 for(const [index,o] of b.items.entries()){
  const n=mix(seed^index,b.i,b.j)
  if(!b.landmark&&o.type==='office')o.h+=3.34*(n%3)
  if(o.type==='pine'||o.type==='oak'||o.type==='palm')o.h*=.87+(n%34)*.01
  if(o.secret!=null||o.garage||o.inner||o.type==='span'||o.type==='guard'||o.roof||o.type==='roofdoor')continue
  if(b.landmark&&['skyscraper','racetrack','haunted'].includes(b.landmark)&&!['lamp','hydrant','sign','signal','streetsign','oak','palm','bin','coin','marker'].includes(o.type))continue
  // The two freight sheds share a narrow service alley. Preserve its
  // clearance even where parallel streets converge.
  let [x,y]=project(seed,o.x,o.y)
  if(o.type==='depot'){
   const [mid]=project(seed,b.x+24.2,o.y)
   x=o.x<b.x+24?Math.min(x,mid-7.4):Math.max(x,mid+7.4)
  }
  o.x=x;o.y=y
 }
 // Reuse the road outline for the paper map and rotating minimap.
 for(const line of b.over?.lines||[])if(line.avenue)
  line.mapPoints=trace(seed,line.pts.map(([x,y])=>[b.x+x,b.y+y]))
 if(b.merge&&b.fastSide===0)b.fastLine=trace(seed,[[b.x,b.y],[b.x,b.y+B]])
 if(b.merge)b.key+='|joined'+b.merge+'/'+b.fastSide
 b.outline=[]
 const south=b.merge&1?0:6,north=b.merge&2?48:42
 for(const [u,v,dx,dy] of [[6,south,36,0],[42,south,0,north-south],[42,north,-36,0],[6,north,0,south-north]]){
  const steps=Math.ceil(Math.hypot(dx,dy)/4)
  for(let k=0;k<steps;k++)b.outline.push(project(seed,b.x+u+k*dx/steps,b.y+v+k*dy/steps))
 }
}
export function fillParcel(c,b){
 c.beginPath()
 for(const [x,y] of b.outline)c.lineTo(x,y)
 c.closePath();c.fill()
}

// Preserve the nav graph's junction IDs and turn instructions. Only tessellate
// the drawn line, so a curve can't be mistaken for a new turn.
export function trace(seed,points){
 const line=[project(seed,...points[0])]
 for(let k=1;k<points.length;k++){
  const [x,y]=points[k-1],[u,v]=points[k]
  const diagonal=Math.abs(x-u)===B&&Math.abs(y-v)===B&&x%B===0&&y%B===0
  const grid=(x===u&&x%B===0)||(y===v&&y%B===0)
  const n=diagonal?12:grid?Math.min(1024,Math.ceil(Math.hypot(x-u,y-v)/4)):1
  for(let j=1;j<n;j++)line.push(project(seed,x+(u-x)*j/n,y+(v-y)*j/n))
  line.push(project(seed,u,v))
 }
 return line
}
