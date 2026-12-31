import {height} from './terrain.js'
import {zone,DESERTS,SNOWS,WINDS,VOLCS,CANDIES,MILS,MEDS,BAMBOOS,B} from './world.js'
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
 if(BAMBOOS.includes(z))return z==='Stone bridge river'?WATER:z==='Misty terraces'?'#6fa888'
  :z==='Karst pillars'?'#8d9180':z==='Tea village'?'#4f7540':'#2f5c34'
 if(SNOWS.includes(z))return z==='Frozen lake'||z==='Frozen river'?'#8fb7cc':'#c9d3de'
 return RURAL.includes(z)?'#43685b':'#5b6270'
}
const hex=s=>[parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255]
// Water sits at 0 everywhere in this world (terrain.js), so a quad that never rises above it is the
// bay, a lake or a river whatever its zone is called - and it is painted as water, not as the land
// around it. Height alone decides, so a sea added later is sea here too without a change.
const SEA=hex(WATER)
const SNOW=[.93,.955,.99]

// Vegetation. Near the car the land has actual trees on it; out here it was one flat colour a chunk,
// so from any hilltop the middle distance read as sheets of green paper. Ground that grows things is
// never one colour - a canopy is light and dark in patches, and a field is not the field beside it.
//
// How much a patch of ground varies is taken from how green its own colour is, so the forests break up,
// the pasture breaks up a little, and the sand and the snow and the tarmac are left alone. No list of
// which zones have trees in them: the colour already knows.
// Green has to beat the red AND the blue: against their average, a river's cyan scores as green and
// gets a canopy painted over it.
const GREEN=t=>Math.max(0,Math.min(1,Math.min(t[1]-t[0],t[1]-t[2])*6.4))
// Two scales, because one gives static and the land wants patches with grain inside them.
const PATCH=176, GRAIN=38
const wave=(x,y,k,a,b)=>Math.sin(x/k+a)*Math.sin(y/k+b)+Math.sin((x+y)/(k*1.7)+a*2)*.6
const canopy=(x,y)=>wave(x,y,PATCH,.7,2.1)*.62+wave(x,y,GRAIN,1.9,.4)*.38
// The ground colour of one patch, broken up by whatever grows on it. Exported so the check runs the
// same arithmetic the tiles do, and asserts what it should come out like rather than copying it.
export function leafy(tint,x,y,share=1){
 const grows=GREEN(tint)*share
 if(grows<=.02)return tint
 const k=1+canopy(x,y)*.17*grows
 return tint.map((v,n)=>v*(n===1?k:1+(k-1)*.72))
}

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
  // the canopy goes on before the snow: what lies on top of a forest is snow, not a forest
  if(!low)tint=leafy(tint,x,y,1-bare)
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
// How many trees a region actually grows, per chunk, **measured from the world rather than guessed**:
// generated every chunk of five worlds and counted what came out. horizon.js stood distant trees for
// four named zones, which left Amber Falls, Redwood Hollow, Cathedral Woods, Cedar Pass and twenty
// others as bare ground between where the detail stops and where the ridge starts.
//
// The obvious general rule - decide from the colour of the ground, the way the canopy mottle does -
// was tried first and thrown away: it calls an airport, a polder farm and a canal town wooded, and
// does not notice Cathedral Woods at all. Colour cannot tell a tree from a lawn. So this is a table,
// and tools/distance.mjs regenerates the world and fails if it has drifted from what really grows -
// put trees in a new region and the check tells you to come and say so here.
export const TREED={
  'Amber Falls':19, 'Redwood Hollow':17, 'Lupine Valley':11, 'Pelican Bluffs':9,
  'Bluewater Bay':8, 'Oak wood':8,
  'Cathedral Woods':8, 'Moss Landing':8, 'Cedar Pass':8, 'The Heights':6,
  // RE-MEASURED 2026-12-31 on this check's own sweep (seeds 1, 413 and 9001, +-60): Pine forest 6 ->
  // 10.0 and Dry lake 5 -> 10.4. Nothing changed about either zone's own placer. The open-country
  // scatter in city/world.js used to plant 4 x 4 inside the building line - an 11.5 m square in the
  // middle of a 48 m chunk, because it shares its door with the street furniture - and now plants
  // 5 x 5 from the back of the footway, 19.1 m across, in the country that actually grows things
  // (groundcover.js countryOf: 'wood' and 'open'). That is 2.75 times the plantable ground, which is
  // why the number nearly doubled while the spots got FURTHER apart rather than closer.
  // 'The Heights' is 1,566 chunks of this sweep and stayed at 5.2, because countryOf calls it city.
  'Pine forest':10, 'Dry lake':10,
  'Orchards':5, 'Mountain':5, 'Copper Gorge':5, 'Downtown':4, 'Freight yards':4,
  'Old town':4, 'Sunset Strip':4, 'Glasswater Falls':4, 'Heron Summit':4, 'Oasis':4,
  'Alder Lake':3, 'Lake':3, 'Ribbon Street':2, 'West End':2, 'Dune sea':2, 'Pacific Steps':1,
  'Crown Heights':1,
  // THE SNOW COUNTRY WAS MISSING ENTIRELY, and it is a forest. Snowy pines grows 6.5 trees a chunk
  // and the ski hill 3.7, and this table said neither grew any - so every distant view of the snow
  // was drawn as bare white ground with a forest standing on it up close. It went unnoticed because
  // the sweep that checks this table ran -26..26 by -6..40, and the snow regions of seed 413 sit
  // outside that window; widening it to +-60 is what found this. Measured over 159 and 117 chunks.
  'Snowy pines':6, 'Ski hill':4,
  // The bamboo forest, measured over the same three seeds and the same window tools/distance.mjs
  // sweeps: the grove grows nine stands a chunk, the terraces three along their top edge, and the
  // karst three pines on the towers' shoulders plus the odd stand at their feet.
  //
  // TWO OF ITS ZONES ARE DELIBERATELY NOT HERE, and the reason is the rule the check enforces at both
  // ends. 'Tea village' grows 0.67 a chunk, which is under the 2.5 that makes a region a wood. 'Stone
  // bridge river' never appears in that sweep at all - a channel column turns up once every eighteen
  // - and a key the sweep cannot produce FAILS the check outright, so it must stay out until the
  // sweep can see it. That is also why the river's banks carry two stands and two bushes rather than
  // four stands: four would make it a wood this table is not allowed to admit to.
  'Bamboo grove':9, 'Misty terraces':3, 'Karst pillars':3
}
export const treesIn=zone=>TREED[zone]||0

// The skyline beyond the coarse land: what stands on the horizon at each bearing from (cx, cy).
//
// The ridge painted on the sky dome used to be three sine waves of nothing in particular, which is
// fine while the ground stops at 150 m and there is nothing to compare it to. With the land running
// out to FAR, a made-up ridge beyond it is a painting hung in front of the thing it is a painting of.
//
// A ridge is the top of everything behind it rather than the height of one point on a circle, so each
// bearing takes the highest ground over a band of distance. The lift is because a 120 m hill half a
// kilometre off is about three degrees of sky and reads as nothing at all.
export const RIDGE_BASE=26
export function skyline(seed,cx,cy,r,lift,n=96,h=height){
 const out=new Float32Array(n+1)
 for(let i=0;i<=n;i++){
  const a=i/n*Math.PI*2,sx=Math.sin(a),sy=-Math.cos(a)
  let top=0
  for(const d of [r-70,r+40,r+170,r+330])top=Math.max(top,h(seed,cx+sx*d,cy+sy*d))
  out[i]=RIDGE_BASE+top*lift
 }
 return out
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
