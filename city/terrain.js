import * as heights from './hills.js'
import {diag} from './roads.js'
import {roadDistance,lattice,logical} from './alignment.js'
import * as mesa from './mesa.js'
import * as alder from './alder.js'
import * as frontier from './frontier.js'
import * as northCoast from './scenic.js'
import {relief as divideHeight} from './divide.js'
import {valleyHeight} from './earth.js'
// Terrain (PLAN-TERRAIN.md; design in PROGRESS-LOOP.md): one height for every point of the world, worked out from the
// seed alone - the same whichever chunk loads first, so neighbours always agree at their edges.
//
//   ground(seed,x,y)   the height of the ground at (x, y), metres: what's drawn AND what's driven on - both use the
//                      same 13 x 13 grid of samples per chunk (4 m cells), split into the same triangles
//   height(seed,x,y)   the smooth function those samples come from
//   slope(seed,x,y)    [dh/dx, dh/dy] of the ground there
//
// How the height is made (no high-frequency noise: cars mustn't bounce on an ordinary road):
//  - each biome has a profile (TERRAIN): the hills roads follow (amp metres over wave metres) and, away from the
//    roads, a little more (detail; dunes in the desert). Profiles blend smoothly across the middle of the ground
//    between region centres - no step where one region meets the next;
//  - a very slow "hilliness" makes some parts of a region flatter, others hillier;
//  - water sits at 0: near any chunk with water in it (the bay, a lake, the ocean, rivers, canals, ponds) the land
//    slopes down to it.
import {passHeight} from './pass.js'
import {massif,mtnHeight} from './mountain.js'
import {gorge,gorgeDepth} from './canyon.js'
import {cliffHeight,cliffs} from './coast.js'
import {B,REG,OC,biome,zone} from './world.js'

// (units: metres. amp = how high the road-carrying hills go either way; wave = how far between hilltops, which sets
//  how steep the roads get - roughly amp*3/wave, kept under ~12%; detail = extra bumps off the road)
const HILL=15
export const TERRAIN={
 city:{amp:5,wave:520,detail:.6},desert:{amp:38,wave:500,detail:3,dunes:true},snow:{amp:78,wave:900,detail:2},
 windmill:{amp:1.4,wave:600,detail:.25},volcano:{amp:36,wave:700,detail:2.4},candy:{amp:28,wave:440,detail:1.2},
 military:{amp:9,wave:600,detail:.7},medieval:{amp:38,wave:540,detail:1.6},
 shore:[3,8,6],    // the land comes down to the water over amp/6 chunks, at least 3, at most 8
 cells:12,         // samples per chunk side - 1 (4 m cells)
 roadEdge:6.6,     // the road's half width, from the chunk edge
 // The street section, out from the chunk edge. Robert: "make all sidealks be 2 car widths wide. with
 // oen grass/tree section that is one car length wide". A car is 2.14 wide and 4.49 long, so that is
 // 4.28 of pavement and 4.49 of planting - 8.77 m on EVERY side of a 48 m block that already has a road
 // down all four edges. That leaves 16.8 m of interior, and a city chunk's 2x2 grid of 12 m shops needs
 // 25. The pavement is the thing you walk and look along, so it gets its full 2 car widths; the planting
 // strip gets the 2.6 m that is left once the buildings have somewhere to stand. Buildings shrank to
 // suit (world.js) rather than the pavement being quietly cut to fit the buildings.
 kerb:6.85,        // outer face of the kerb stone: where the footway starts
 footway:4.28,     // the pavement itself, against the kerb: 2 car widths, as asked
 verge:2.6,        // the planted strip BEHIND it - street trees, grass - before the building line
 detailFrom:14,    // off-road detail fully in by this far from the chunk edge
 blend:[.3,.7],    // profiles blend over this part of the way between two region centres
}
const WATERY=new Set(['The Sound','Bluewater Bay','Lake','Open ocean','Grand canal','Canal town','Lava river','Chocolate river','River','Frozen river','Frozen lake','Oasis'])

// value noise: smooth, -1..1, one random value per whole-number lattice point
const rnd=(s,i,j)=>{let h=Math.imul(s^Math.imul(i,374761393)^Math.imul(j,668265263),1274126177);h^=h>>>13;h=Math.imul(h,1103515245);return((h^h>>>16)>>>0)/4294967296}
function vnoise(s,x,y){
 const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy)
 const a=rnd(s,i,j),b=rnd(s,i+1,j),c=rnd(s,i,j+1),d=rnd(s,i+1,j+1)
 return (a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*2-1
}
const smooth=(e0,e1,x)=>{const t=Math.min(1,Math.max(0,(x-e0)/(e1-e0)));return t*t*(3-2*t)}
const mod=(x,n)=>(x%n+n)%n

// one biome's height at a point (before the water and the blending)
function shape(seed,bio,x,y,e){
 const P=TERRAIN[bio]||TERRAIN.city,s=seed^0x7e44,f=1/P.wave
 const hilly=.55+.9*(vnoise(s^0x1111,x/1700,y/1700)*.5+.5)
 // (0..amp: the land rises from sea level - valleys don't sink below the water and look flooded)
 let macro=((vnoise(s,x*f,y*f)*.75+vnoise(s+77,x*f*2.03,y*f*2.03)*.25)*.5+.5)*P.amp*hilly
 // Long grades between ridges, with steeper banks beyond the shoulders.
 const wild=bio==='volcano'||bio==='desert'||bio==='snow'
 if(bio==='city'){
  const fade=smooth(75,280,Math.hypot(x,y)),phase=(s&255)*.037
  macro+=fade*6*(1+Math.sin(x/82-phase)*Math.cos(y/86+phase))
 }
 if(wild){
  const phase=(s&255)*.037
  macro+=(bio==='volcano'?8:5)*(1+Math.sin(x/93+phase)*Math.cos(y/83-phase))
 }
 const off=smooth(TERRAIN.roadEdge,TERRAIN.detailFrom,e)
 if(!off)return macro
 let d=(vnoise(s+3,x/55,y/55)*.7+vnoise(s+5,x/23,y/23)*.3)*P.detail
 // dunes: long ridges across the wind, crisp on top
 if(P.dunes){const r=1-Math.abs(vnoise(s+9,x/70+y/160,y/38));d+=(r*r-.4)*P.detail*1.6}
 if(wild){
  const knoll=smooth(7,22,e)
  const mass=vnoise(s+811,x/72,y/72)
  d+=knoll*Math.max(0,.32+mass)*(bio==='volcano'?7:3)
 }
 return macro+d*off
}
// The road surface itself. A real road is never a flat plane: it settles over the years, it gets resurfaced in
// patches, and it is built with a crown down the middle to shed water. A road with none of that reads as a painted
// stripe laid over the hills, which is what these were.
//
// The warning at the top of this file still stands, and it is the whole difficulty of doing this: the amplitude has
// to fall as the wavelength falls. Thirty centimetres over seventy metres is a crest you float over and feel in your
// stomach. The same thirty centimetres over seven metres is a car bouncing off its bump stops. So the long roll
// carries nearly all of the height, the short heave is a quarter of it, and nothing here is shorter than the 4 m
// sample grid could draw anyway - below that it would only alias.
//
// floor is the point of the exercise: even in a biome with almost no relief the road still rolls this much, so there
// is no perfectly flat road anywhere in the world. cap keeps a desert road from turning into a rally stage.
// Tuned by what a car actually feels, not by what the numbers look like. For a wave of amplitude A and length L at
// speed v the vertical acceleration is A*(2*PI*v/L)^2, so the short wave is the dangerous one: at 30 m/s a 26 m wave
// needed only 13 cm to throw half a g, which is a judder, not a road. Lengthening it to 40 m buys back the amplitude.
// City roads land around a quarter of a g at speed; the roughest back roads about half. cap is what stops a desert
// road becoming a rally stage.
//
// The rest of the knobs shape the road rather than roughen it, and they are read where they are used below:
// crown (the camber), settle and rut (the dish the wheels wear, and how far out it sits), dip and cross (the bowl
// at a crossroads and how wide it is), flatten (how much of the crown that crossroads takes away) and gate (how
// widely the junction shaping fades out where the road is not on the plain street grid).
export const ROAD={roll:[74,.45],heave:[40,.12],crown:.09,floor:.55,cap:1.1,settle:.03,rut:4.2,dip:.05,cross:17,flatten:1,gate:[.5,6]}
function roadSurface(s,P,x,y,e,on,crownK=1){
 if(on<=0)return 0
 const rough=Math.min(ROAD.cap,Math.max(ROAD.floor,P.detail))
 const [wr,ar]=ROAD.roll,[wh,ah]=ROAD.heave
 const roll=(vnoise(s^0x2d10,x/wr,y/wr)*ar+vnoise(s^0x5a21,x/wh,y/wh)*ah)*rough
 // the crown: highest along the centre line, falling away to the gutters - a parabola, as it is on the real thing
 const t=Math.min(1,e/TERRAIN.roadEdge)
 return (roll+ROAD.crown*(1-t*t)*crownK)*on
}
// What the 4 m sample grid can and cannot hold is the whole shape of this function, so say it plainly: the mesh and
// the physics read one height every 4 m, which means a wheel rut 1.2 m across - the real thing - cannot be drawn at
// all. It would alias into noise and the car would judder on it. What a 13.2 m road CAN hold is the sample on the
// centre line and the one 4 m out, so the lane reads as a shallow dish between the crown and the kerb: the settle.
// That is where a road wears - under the wheels, not in the middle and not in the gutter - and it deepens and eases
// along the road over about 70 m, the way a road resurfaced in patches does.
//
// At a crossroads the two roads' crowns cannot both win. A real junction flattens its camber and settles into a
// shallow bowl the gutters drain into, so here the crown fades out over the corner (crownK) and the bowl takes its
// place: a dip you feel through the car, not a pothole. Both shapes are smooth and periodic across the chunk grid,
// so neighbouring chunks draw the same junction.
const bowl=(u,v)=>{const t=Math.hypot(u,v)/ROAD.cross;if(t>=1)return 0;const q=1-t*t;return q*q}
// (every term here is continuous in x and y, and that is not a style note: game.js launches a car when the ground's
//  rate of climb drops by more than 1 m/s in a frame, so a step of a centimetre and a half - a noise field that
//  switched from reading along x to reading along y at the diagonal, say - is a kerb the car takes off over. That
//  one cost a measurement: 13 take-offs over 10 km became 44.)
function roadWear(s,x,y,u,v,on){
 if(on<=0)return 0
 const c=Math.min(u,v)
 const dish=Math.exp(-(((c-ROAD.rut)/2.4)**2))*(.55+.45*(vnoise(s^0x4f19,x/70,y/70)*.5+.5))
 return -(bowl(u,v)*ROAD.dip+dish*ROAD.settle)*on
}
// The roll that is left where the shore mask has taken the hills away. Long, low, and never negative: it only ever
// lifts the land, so no beach is pushed under the sea by it.
function coastRoll(s,x,y,D){
 // three octaves, not two: two can come out near enough to a straight line over any one patch of ground, and a
 // patch of ground that happens to be a plane is the thing this whole file exists to prevent. The shortest is the
 // same 21 m scale the ordinary off-road detail already uses, and it is off-road only, so it is nothing a car
 // meets on a road.
 const a=(vnoise(s,x/58,y/58)*.55+vnoise(s+131,x/33,y/33)*.3+vnoise(s+977,x/21,y/21)*.15)*.5+.5
 return a*Math.min(.45,Math.max(.22,D*.6))
}
// the water mask at a chunk corner: how many chunks out the nearest water is (0 when a chunk touching the corner has
// some), over TERRAIN.shore, 0..1 (cached; the chunks' zones are cached too)
const corners=new Map,wet=new Map,corners2=new Map,wet2=new Map
const watery=(seed,i,j)=>{const k=seed+':'+i+','+j;let v=wet.get(k);if(v===undefined){v=WATERY.has(zone(seed,i,j));if(wet.size>60000)wet.clear();wet.set(k,v)}return v}
// (...and the same for the water the cliffs must come down to: any but a cliff coast's own ocean - coast.js)
const low=(seed,i,j)=>{const k=seed+':'+i+','+j;let v=wet2.get(k);if(v===undefined){v=watery(seed,i,j)&&!(zone(seed,i,j)==='Open ocean'&&cliffs(seed,Math.floor(i/OC),Math.floor(j/OC)));if(wet2.size>60000)wet2.clear();wet2.set(k,v)}return v}
function rings(seed,ci,cj,S,wetAt,cache){
 const k=seed+':'+ci+','+cj;let v=cache.get(k)
 if(v===undefined){
  v=S
  for(let r=0;r<S&&v===S;r++)for(let a=-1-r;a<=r&&v===S;a++)for(let b=-1-r;b<=r;b++)if((Math.max(-1-a,a)===r||Math.max(-1-b,b)===r)&&wetAt(seed,ci+a,cj+b)){v=r;break}
  if(cache.size>40000)cache.clear();cache.set(k,v)
 }
 return v
}
const dry=(seed,ci,cj)=>rings(seed,ci,cj,TERRAIN.shore[1],watery,corners)     // (chunks to the nearest water, 0..8)
const CLIFF_OFF=3                                                               // (cliffs: gone this many chunks from other water)
const dry2=(seed,ci,cj)=>rings(seed,ci,cj,CLIFF_OFF,low,corners2)
// The Heights' hill in block (bx, by) (3 x 3 chunks), or null: the whole block when it's all The Heights; two of its
// columns when the third isn't (the bay's column, the Strip's) - a smaller hill, as steep; none where an expressway
// runs through (its deck keeps level - roads.js). The hill never reaches past the Heights chunks: nothing steps up to it.
const hills=new Map
function hillOf(seed,bx,by){
 const k=seed+':'+bx+','+by;if(hills.has(k))return hills.get(k)
 const hx=bx*3,hy=by*3;let h=null
 if(![0,1,2].some(k=>mod(hx+k,18)===4||mod(hy+k,18)===13)){
  const c=[0,1,2].map(a=>[0,1,2].every(b=>zone(seed,hx+a,hy+b)==='The Heights'))
  if(c[0]&&c[1]&&c[2])h={x:(hx+1.5)*B,y:(hy+1.5)*B,rx:72,ry:72,top:HILL}
  else if(c[1]&&(c[0]||c[2]))h={x:(hx+(c[0]?1:2))*B,y:(hy+1.5)*B,rx:48,ry:72,top:HILL*48/72}
 }
 if(hills.size>20000)hills.clear();hills.set(k,h);return h
}
export const hillAt=(seed,ci,cj)=>hillOf(seed,Math.floor(ci/3),Math.floor(cj/3))
import {relief} from './region.js'
import {coastChunk,soundChunk,bwHeight,bwNear,useBase} from './breakwater.js'
// the height at (x, y): the coast south of the start (breakwater.js) works its own out from the town's round it; the
// sound beyond it is all water
const ends=new Map(),northEnds=new Map()
export function height(seed,x,y){
 const ci=Math.floor(x/B),cj=Math.floor(y/B)
 if(soundChunk(ci,cj))return 0
 // Flatten the shared saddle on both sides of the chunk seam. The
 // surrounding procedural region can have a different mountain at y=864.
 let h=(y>892&&y<1988&&Math.abs(x)<234)?0:baseHeight(seed,x,y)
 // the pool at the foot of Glasswater Falls: guaranteed flat, whatever the terrain round it does
 if(Math.abs(y-1180)<46&&x>-330&&x<-250){
  const k=smooth(46,10,Math.abs(y-1180))*smooth(-330,-300,x)*smooth(-250,-272,x)
  h*=1-k
 }
 if(heights.inside(ci,cj))return heights.relief(seed,x,y,h,baseHeight)
 if(y>=820&&y<=864&&Math.abs(x)<105)
  h+=(12-h)*smooth(820,858,y)*smooth(105,48,Math.abs(x))
 if(y>=1920&&y<=2112&&Math.abs(x)<240)
  h+=(12-h)*smooth(1920,2000,y)*smooth(2112,2032,y)*smooth(240,140,Math.abs(x))
 if(y>=3050&&y<frontier.end+110&&Math.abs(x)<225){
  const seam=Math.min(Math.abs(y-frontier.start),Math.abs(y-frontier.end))
  h+=(12-h)*smooth(108,15,seam)*smooth(225,130,Math.abs(x))
 }
 if(y>=frontier.start&&y<frontier.end&&Math.abs(x)<288){
  const d=frontier.distance(seed,x,y)
  return frontier.relief(seed,x,y,h)+roadSurface(seed^0x174,TERRAIN.city,x,y,d,smooth(3168,3220,y)*smooth(5472,5420,y)*smooth(13,6.6,d))
 }
 if(y>=2016&&y<mesa.end&&Math.abs(x)<288){
  const d=mesa.distance(seed,x,y)
  return mesa.height(seed,x,y,h)+roadSurface(seed^0x731,TERRAIN.city,x,y,d,smooth(2016,2050,y)*smooth(mesa.end,mesa.end-34,y)*smooth(14,6.6,d))
 }
 if(y>864&&y<2016&&Math.abs(x)<288){
  if(!northEnds.has(seed)){
   if(northEnds.size>64)northEnds.clear()
   northEnds.set(seed,[12,12])
  }
  const [a,b]=northEnds.get(seed)
  const main=northCoast.line(seed,y),d=Math.min(Math.abs(x-main),Math.abs(x-alder.lane(seed,y,main)))
  const on=smooth(864,910,y)*smooth(2016,1970,y)*smooth(14,6.6,d)
  return northCoast.relief(seed,x,y,h,a,b)+roadSurface(seed^0x7e44,TERRAIN.city,x,y,d,on)
 }
 // Flatten the shared saddle so the outgoing road cannot inherit an unrelated regional ridge.
 if(x>=772&&x<=974&&Math.abs(y)<108){
  const saddle=h*(1-smooth(772,812,x)*smooth(974,954,x)*smooth(108,32,Math.abs(y)))
  return x<=864?valleyHeight(seed,x,y,saddle):divideHeight(seed,x,y,saddle)
 }
 if(x>864&&x<2592&&Math.abs(y)<288)return divideHeight(seed,x,y,h)
 if(x>432&&x<864&&Math.abs(y)<144)return valleyHeight(seed,x,y,h)
 if(y>432&&y<864&&Math.abs(x)<144){
  if(!ends.has(seed)){
   if(ends.size>128)ends.clear()
   ends.set(seed,[baseHeight(seed,0,432),12])
  }
  return passHeight(seed,x,y,h,ends.get(seed)[y>648?1:0])
 }
 return coastChunk(ci,cj)?bwCoast(seed,x,y,bwHeight(seed,x,y,h)):h
}
// The coast town's own surface. Its streets come out of bwHeight as level benches, so they get the same crown and
// roll as every other road in the world, measured in ITS road's half width rather than a city street's. Off the
// road the ground rolls too - but only once it is clear of the water, because the town tells sand from sea by
// height (bwSurface), and a foreshore nudged up by a hand's breadth would come out as sand standing in the harbour.
// The road itself needs no such care: a point within a road's width is that road's surface whatever its height.
function bwCoast(seed,x,y,h){
 const n=bwNear(seed,x,y),e=n?n.d*TERRAIN.roadEdge/Math.max(3,n.w/2):TERRAIN.detailFrom
 const off=smooth(TERRAIN.roadEdge,TERRAIN.detailFrom,e)
 return h+roadSurface(seed^0x7e44,TERRAIN.city,x,y,e,1-off)
  +off*smooth(.35,1.6,h)*coastRoll(seed^0x3c71,x,y,TERRAIN.city.detail)
}
useBase((seed,x,y)=>baseHeight(seed,x,y))
// the ground before any mountain, hill or gorge on it (mountain.js lays its road on this: under)
export function under(seed,x,y,e=roadDistance(seed,x,y,diag)){
 // the four nearest region centres' biomes, blended
 const R=REG*B,fx=x/R-.5,fy=y/R-.5,i=Math.floor(fx),j=Math.floor(fy)
 const tx=smooth(TERRAIN.blend[0],TERRAIN.blend[1],fx-i),ty=smooth(TERRAIN.blend[0],TERRAIN.blend[1],fy-j)
 const b00=biome(seed,i,j),b10=biome(seed,i+1,j),b01=biome(seed,i,j+1),b11=biome(seed,i+1,j+1)
 let h,A,D
 if(b00===b10&&b00===b01&&b00===b11){h=shape(seed,b00,x,y,e);A=(TERRAIN[b00]||TERRAIN.city).amp;D=(TERRAIN[b00]||TERRAIN.city).detail}
 else{
  const w=[(1-tx)*(1-ty),tx*(1-ty),(1-tx)*ty,tx*ty],bs=[b00,b10,b01,b11],seen={};h=0;A=0;D=0
  for(let k=0;k<4;k++){if(!w[k])continue;const b=bs[k];seen[b]??=shape(seed,b,x,y,e);h+=w[k]*seen[b];A+=w[k]*(TERRAIN[b]||TERRAIN.city).amp;D+=w[k]*(TERRAIN[b]||TERRAIN.city).detail}
 }
 // water: the land comes down to it - over more ground the bigger the hills (shore), so banks stay drivable
 const ci=Math.floor(x/B),cj=Math.floor(y/B),u=x/B-ci,v=y/B-cj,[s0,s1,per]=TERRAIN.shore,S=Math.min(s1,Math.max(s0,A/per))
 const d=dry(seed,ci,cj)*(1-u)*(1-v)+dry(seed,ci+1,cj)*u*(1-v)+dry(seed,ci,cj+1)*(1-u)*v+dry(seed,ci+1,cj+1)*u*v
 // (and cliff coasts - coast.js - up from the water after it; they come down again to any other water near them -
 //  a beach ocean, the bay, a lake, a canal - over CLIFF_OFF chunks, so that stays at sea level with no wall up to it)
 let cl=cliffHeight(seed,x,y)
 if(cl>0){const e=dry2(seed,ci,cj)*(1-u)*(1-v)+dry2(seed,ci+1,cj)*u*(1-v)+dry2(seed,ci,cj+1)*(1-u)*v+dry2(seed,ci+1,cj+1)*u*v,f=Math.min(1,e/CLIFF_OFF);cl*=f*f*(3-2*f)}
 const m=Math.min(1,d/S),k=m*m*(3-2*m)
 // A road's surface belongs to the road, not to how high the land is - and the shore mask used to iron it flat
 // along with the hills. Every block beside a lake, a canal or the bay came out as one sheet of glass with a
 // painted stripe on it, which is exactly what Robert was looking at: 200 m of road at height 0.000 with nothing
 // on it at all. So the surface goes on AFTER the mask, and off the road a low roll takes the place of the hills
 // the mask removed. A shore flat is still a rolling flat.
 const off=smooth(TERRAIN.roadEdge,TERRAIN.detailFrom,e),on=1-off
 const ru=Math.abs(x-B*Math.round(x/B)),rv=Math.abs(y-B*Math.round(y/B))
 // (the junction and the wheel tracks are shaped off the street grid, so they go on only where the nearest road
 //  IS a grid road at these coordinates: on a diagonal avenue, or in a block whose streets are warped off the
 //  grid - alignment.js - e is a distance to a line this one knows nothing about, and the crown and the roll,
 //  which are measured from e itself, are all the road gets. Asking alignment.js for the logical position here
 //  would be the obvious fix and it deadlocks: logical -> lattice -> landmark -> cityDirectory -> under.
 //  Faded in over the disagreement rather than switched on it, and faded WIDELY: a boolean here is a 17 cm step
 //  in the ground wherever it flips and the car takes off over it, and a narrow fade is the same step with a
 //  ramp on it. Measured, at 30 m/s over 10 km of straight road: a boolean gate took the car off the ground 44
 //  times, a 55 cm fade 38, a 7 cm fade 52, and this one 16 - against 13 for the terrain before any of this
 //  existed. Wider is smoother; the cost is that where the nearest road is a diagonal avenue the junction is
 //  shaped at the grid corner instead, which is two centimetres in the wrong place.)
 const onGrid=1-smooth(ROAD.gate[0],ROAD.gate[1],Math.min(ru,rv)-e)
 return (h+relief(seed,x,y))*k+cl
  +off*(1-k)*coastRoll(seed^0x3c71,x,y,D)
  +roadSurface(seed^0x7e44,{detail:D},x,y,e,on,1-onGrid*bowl(ru,rv)*ROAD.flatten)
  +onGrid*roadWear(seed,x,y,ru,rv,on)
}
function baseHeight(seed,x,y){
 const out=under(seed,x,y),ci=Math.floor(x/B),cj=Math.floor(y/B)
 // a mountain (mountain.js): the peak, its tunnel's cutting, its road's bench
 const M=massif(seed,ci,cj)
 if(M)return mtnHeight(M,x,y,out,seed)
 // (The Heights - a hill of its own, its streets steep as San Francisco's, a crest to fly off at the top: hillOf)
 const hl=hillOf(seed,Math.floor(ci/3),Math.floor(cj/3))
 if(hl){const d=Math.hypot((x-hl.x)/hl.rx,(y-hl.y)/hl.ry);if(d<1)return out+hl.top*(1-d*d)**2}
 // a canyon's gorge (canyon.js)
 const Gz=gorge(seed,ci,cj)
 return Gz?out-gorgeDepth(Gz,x,y):out
}
// the per-chunk sample grids (what the ground mesh is built from and what physics stands on)
const grids=new Map
export function grid(seed,ci,cj){
 const k=seed+':'+ci+','+cj;let g=grids.get(k)
 if(!g){
  const n=TERRAIN.cells,c=B/n;g=new Float32Array((n+1)*(n+1))
  const warp=lattice(seed,ci,cj)
  for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){
   const k=a*(n+1)+b
   g[k]=height(seed,ci*B+b*c+(warp?.[k*2]||0),cj*B+a*c+(warp?.[k*2+1]||0))
  }
  if(grids.size>900)grids.clear();grids.set(k,g)
 }
 return g
}
// the ground at (x, y): the grid's triangles (each cell split corner (0,0)-(1,1), as the mesh is)
export function ground(seed,x,y){
 if(lattice(seed,Math.floor(x/B),Math.floor(y/B)))[x,y]=logical(seed,x,y)
 const n=TERRAIN.cells,c=B/n,ci=Math.floor(x/B),cj=Math.floor(y/B),g=grid(seed,ci,cj)
 const lx=(x-ci*B)/c,ly=(y-cj*B)/c,b=Math.min(n-1,Math.floor(lx)),a=Math.min(n-1,Math.floor(ly)),u=lx-b,v=ly-a,N=n+1
 const h00=g[a*N+b],h10=g[a*N+b+1],h01=g[(a+1)*N+b],h11=g[(a+1)*N+b+1]
 return u>=v?h00+(h10-h00)*u+(h11-h10)*v:h00+(h01-h00)*v+(h11-h01)*u
}
export function slope(seed,x,y){const e=.75;return [(ground(seed,x+e,y)-ground(seed,x-e,y))/(2*e),(ground(seed,x,y+e)-ground(seed,x,y-e))/(2*e)]}
