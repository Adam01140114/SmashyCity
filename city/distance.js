import {height} from './terrain.js'
import {zone,DESERTS,SNOWS,WINDS,VOLCS,CANDIES,MILS,MEDS,B} from './world.js'
import {west} from './living.js'
import {snowAt,rockAt,STRATA,BARE} from './alpine.js'

// The land between the streamed streets and the painted ridge on the sky dome.
//
// Without it the world stops in mid-air. Streets and trees are built in detail for about 150 m; past
// that city/horizon.js stands distant blocks and trees up as plain boxes - but on nothing, because no
// ground was ever drawn out there. In town the boxes hide it. In open country you see the land end in
// a dead straight line with a band of empty sky beneath the mountains, and from any hilltop the whole
// view is cut in half. Nothing invites you over a ridge you cannot see.
//
// So: a coarse skin of the same terrain, sampled from the same ground() the car drives on, so the hill
// on the horizon is the hill you can reach. One flat-shaded quad every SAMPLE metres, which at this
// distance is all that survives anyway. Chunks that already have a detailed mesh are left out, and the
// skin is dropped a little (SINK) so that where the two meet the coarse land passes under the real one
// instead of poking through it.
//
// Heights come from height(), the smooth function under the terrain, and not from ground(), which is
// what the car actually drives on. ground() carves the roads into the hillsides and costs sixteen times
// as much - five milliseconds for one chunk's worth of samples, which is a third of a frame on a phone
// for scenery half a kilometre away. The two agree to within SINK everywhere but a twentieth of one
// per cent of the world, all of it road cuttings, and that is what SINK is for.
export const SAMPLE=16          // metres between height samples - B/SAMPLE must be a whole number
export const SINK=2             // metres: how far under the detailed ground the coarse skin sits
export const NEAR=2.5*B, FAR=13*B

// Zones with no built streets. scene.js radar() paints `b.radar || (b.rural ? ... : ...)`, and these
// are the same zone lists it works that out from, so the distant land and the minimap agree by
// construction. tools/distance.mjs holds them to it against real generated chunks.
const RURAL=['Orchards','Pine forest','Dry lake','The Heights']
const WATER='#3996bd'
export function landTint(seed,i,j){
 const z=zone(seed,i,j)
 // The west district is laid out by hand, one colour for its seafront row and another behind it.
 if(west(i,j))return j?'#586575':'#87634c'
 if(z==='Airport')return '#7d9a5f'
 // (the dry lake is a desert zone with no desert ground: world.js keeps it out of that branch too)
 if(DESERTS.includes(z)&&z!=='Dry lake')return z==='Canyon'?'#9a6a48':'#a98d5c'
 if(MILS.includes(z))return z==='Rail line'?'#6e6658':z==='Solar farm'?'#5d7896':'#707550'
 if(MEDS.includes(z))return z==='River'?WATER:'#5a7a48'
 if(CANDIES.includes(z))return z==='Chocolate river'?'#6b3f24':'#d98fb0'
 if(VOLCS.includes(z))return z==='Lava river'?'#d8622a':z==='Ash plains'?'#6e6a6a':'#3b3232'
 if(WINDS.includes(z))return z==='Grand canal'?WATER:z==='Tulip fields'?'#a8506c':'#4d7a52'
 if(SNOWS.includes(z))return z==='Frozen lake'||z==='Frozen river'?'#8fb7cc':'#c9d3de'
 return RURAL.includes(z)?'#43685b':'#5b6270'
}
const hex=s=>[parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255]
// Water sits at 0 everywhere in this world (terrain.js), so a quad that never rises above it is the
// bay, a lake or a river whatever its zone is called - and it is painted as water, not as the land
// around it. Height alone decides, so a sea added later is sea here too without a change.
const SEA=hex(WATER)
const SNOW=[.93,.955,.99]

// One chunk of coarse land: two triangles per SAMPLE-metre cell, flat shaded. Faces that catch the
// sun are lifted and shaded slopes darkened, which is the whole of the lighting out here - it reads
// as relief from a mile off and costs one multiply.
export function tile(seed,i,j,h=height){
 const n=B/SAMPLE,x0=i*B,y0=j*B
 const z=[]
 for(let a=0;a<=n;a++)for(let b=0;b<=n;b++)z.push(h(seed,x0+a*SAMPLE,y0+b*SAMPLE))
 const at=(a,b)=>z[a*(n+1)+b]
 const base=hex(landTint(seed,i,j))
 const position=new Float32Array(n*n*18),color=new Float32Array(n*n*18)
 let p=0,c=0
 for(let a=0;a<n;a++)for(let b=0;b<n;b++){
  const x=x0+a*SAMPLE,y=y0+b*SAMPLE
  const h00=at(a,b),h10=at(a+1,b),h01=at(a,b+1),h11=at(a+1,b+1)
  const low=Math.max(h00,h10,h01,h11)<=0
  // The same snow line the detailed ground uses (city/alpine.js), so a peak you can see from the next
  // valley is white before you get to it and stays white when you arrive.
  const white=low?0:snowAt((h00+h10+h01+h11)/4,x+SAMPLE/2,y+SAMPLE/2)
  // and the same rock on the steep faces, so a cliff on the horizon is a cliff and not a tilted field
  const grade=low?0:Math.hypot((h00+h01-h10-h11)/(2*SAMPLE),(h00+h10-h01-h11)/(2*SAMPLE))
  const bare=rockAt(grade)
  let tint=low?SEA:base
  if(bare>0){
   const lum=tint[0]*.33+tint[1]*.5+tint[2]*.17
   const band=.86+.11*Math.sin((h00+h10+h01+h11)/4*(Math.PI*2/STRATA))
   tint=tint.map(v=>v+((v+(lum-v)*BARE)*band-v)*bare)
  }
  if(white>0)tint=tint.map((v,k)=>v+(SNOW[k]-v)*white)
  // the corner heights give the cell's fall; the light comes over your left shoulder, as the sun does
  const lit=low?1:Math.max(.74,Math.min(1.2,1+((h00+h01)-(h10+h11))/SAMPLE*.22+((h00+h10)-(h01+h11))/SAMPLE*.13))
  const put=(u,v,w)=>{
   position[p++]=u;position[p++]=w-SINK;position[p++]=-v
   color[c++]=Math.min(1,tint[0]*lit);color[c++]=Math.min(1,tint[1]*lit);color[c++]=Math.min(1,tint[2]*lit)
  }
  put(x,y,h00);put(x+SAMPLE,y,h10);put(x,y+SAMPLE,h01)
  put(x+SAMPLE,y,h10);put(x+SAMPLE,y+SAMPLE,h11);put(x,y+SAMPLE,h01)
 }
 return {position,color}
}
// Which chunks the coarse land should cover from (cx, cy): everything out to FAR that has no detailed
// mesh of its own, nearest first so the band next to the detail is filled before the far edge. Inside
// NEAR nothing is drawn even where detail is missing - a chunk that close is about to arrive, and a
// coarse one flashing in front of the car would be worse than the gap.
export function wanted(cx,cy,has=()=>false,far=FAR){
 const I=Math.floor(cx/B),J=Math.floor(cy/B),R=Math.ceil(far/B),out=[]
 for(let i=I-R;i<=I+R;i++)for(let j=J-R;j<=J+R;j++){
  const d=Math.hypot(i*B+B/2-cx,j*B+B/2-cy)
  if(d>far||d<NEAR||has(i+','+j))continue
  out.push([i,j,d])
 }
 return out.sort((a,b)=>a[2]-b[2])
}
