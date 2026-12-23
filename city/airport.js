// Airports (PLAN-WORLD.md: "airports" off the Smashy Road list): half the city's dry-lake areas (3 x 3 chunks) are an
// airfield - a runway 124 m long down the middle (long enough to take off in the planes parked there), a taxiway to an
// apron with the terminal and the control tower, hangars, a windsock, an access road in off the south street. Only
// the streets round its edge stay; the ones that would cross the runway are gone.
//
// world.js makes it an 'Airport' zone and asks here for its chunk's things (airportIn), what's underfoot
// (aptRoad) and which edges are streets; roads.js paints the runway (paintOver: L.runway).
import {B,mod} from './world.js'
// the airport's area holding chunk (i, j) (zone 'Airport' is decided in world.js): its corner and its pavements
export function airport(i,j){
 const ai=Math.floor(i/3),aj=Math.floor(j/3),x0=ai*3*B,y0=aj*3*B
 return {x0,y0,ai,aj,
  // (world coordinates) runway, taxiway, the apron, the access road
  lines:[{pts:[[x0+10,y0+80],[x0+134,y0+80]],w:16,runway:true},{pts:[[x0+16,y0+62],[x0+128,y0+62]],w:7},{pts:[[x0+16,y0+62],[x0+16,y0+80]],w:7},{pts:[[x0+128,y0+62],[x0+128,y0+80]],w:7},
   {pts:[[x0+26,y0+30],[x0+70,y0+30]],w:24,apron:true},{pts:[[x0+48,y0+42],[x0+48,y0+62]],w:7},{pts:[[x0+96,y0+3],[x0+96,y0+24],[x0+70,y0+30]],w:7}]}
}
// which of chunk (i, j)'s edges are still streets: the area's outside ones
export function aptStreets(i,j){
 const ci=mod(i,3),cj=mod(j,3),out=[]
 if(cj===0)out.push('s');if(cj===2)out.push('n');if(ci===0)out.push('w');if(ci===2)out.push('e')
 return out
}
export function aptRoad(i,j,u,v){
 const s=aptStreets(i,j)
 return v<6.6&&s.includes('s')||v>41.4&&s.includes('n')||u<6.6&&s.includes('w')||u>41.4&&s.includes('e')
}
// the chunk's part of it: its pavements (an overlay - roads.js), the buildings, the planes
export function airportIn(i,j,b,add){
 const A=airport(i,j),x=i*B,y=j*B
 b.apt={edges:aptStreets(i,j)}
 b.over={lines:A.lines.map(L=>({...L,pts:L.pts.map(([px,py])=>[px-x,py-y])})),rb:[],sig:'|apt'+mod(i,3)+mod(j,3)}
 b.key=(b.key||b.zone)+b.over.sig
 const at=(px,py)=>px>=x&&px<x+B&&py>=y&&py<y+B
 const put=(type,px,py,extra={})=>{if(!at(px,py))return null;const o=add(type,px-x,py-y,extra.style??0);Object.assign(o,extra);return o}
 // the terminal and its car park, the control tower, the hangars
 put('terminal',A.x0+48,A.y0+12.5,{dir:0});put('atctower',A.x0+82,A.y0+40)
 put('hangar',A.x0+112,A.y0+34);put('hangar',A.x0+112,A.y0+16)
 put('windsock',A.x0+136,A.y0+92)
 // planes on the apron (take one: the runway's right there), a fuel truck
 for(const [px,py,dir] of [[A.x0+34,A.y0+31,Math.PI/2],[A.x0+58,A.y0+31,Math.PI/2]])if(at(px,py)){const o=add('vehicle',px-x,py-y);Object.assign(o,{model:'plane',dir})}
 if(at(A.x0+46,A.y0+34)){const o=add('vehicle',A.x0+46-x,A.y0+34-y);Object.assign(o,{model:'van',dir:0})}
 // runway edge lights
 for(let k=0;k<=12;k++)for(const s of [-1,1])put('rlight',A.x0+10+k*124/12,A.y0+80+s*8.6)
 // grass on the rest, a few cones by the apron
 for(let k=0;k<3;k++)put('cone',A.x0+74+k*1.6,A.y0+20)

 // THE APRON HAD NOTHING ON IT.
 //
 // Ranking every zone by items per chunk put the airport third from the bottom: 57 chunks - one of
 // the largest driveable areas in the game - averaging 4.2 items, and 166 of those were runway edge
 // lights. A terminal, a tower, two hangars, a windsock and two planes, spread over 140 by 100
 // metres, is a field with a shed in it.
 //
 // Everything below is a type that already exists, placed where it would really stand. No new
 // models: an airport is not short of IDEAS, it was short of things put on the ground.
 //
 // Nothing goes near the runway. The strip runs along A.y0+80 with its lights at +-8.6, so the
 // whole band from y0+66 to y0+94 is left clear, and so are the chunk-edge roads that aptRoad()
 // owns - a container parked across either would be a wall you hit at speed.
 const fuel=[[124,25],[124,30],[130,25]]
 for(const [u,v] of fuel)put('tank',A.x0+u,A.y0+v)
 // Drums by the hangar doors, where the ground crew would leave them.
 for(let k=0;k<6;k++)put('barrel',A.x0+104+(k%3)*1.5,A.y0+(k<3?28:22)+Math.floor(k/3)*1.4)
 // Freight waiting to be loaded: containers along the back of the apron, squared up in a row
 // because that is how they are stacked, not scattered like litter.
 for(let k=0;k<5;k++)put('container',A.x0+20+k*9,A.y0+46,{dir:0})
 // Apron floodlights down the terminal frontage, and the beacon by the tower.
 for(let k=0;k<4;k++)put('lamp',A.x0+26+k*16,A.y0+6)
 // An airfield beacon by the tower would belong here and there is no 'beacon' to put: the name is
 // claimed by TWO model functions, landmark() and the main body of prop(), and landmark() returns
 // first - so whichever you meant, you get its lighthouse. tools/typenames.mjs caught this the
 // moment something was placed under that name, which is what it is for. Left out rather than
 // drawn wrong; fixing the duplicate name is its own job, not a line in the airport.
 // A second windsock at the far end - a pilot needs one visible from either approach, and it tells
 // a driver which way the wind is blowing too.
 put('windsock',A.x0+14,A.y0+92)
 // The perimeter: a fence along the field's outer edge, well clear of the runway and the roads.
 for(let k=0;k<9;k++)put('fence',A.x0+12+k*15,A.y0+104,{dir:0})
 // Ground vehicles that belong to an airfield: a baggage tug and a second bowser, parked nose-in
 // to the terminal rather than abandoned mid-apron.
 for(const [u,v,model] of [[38,36,'van'],[54,36,'pickup']])if(at(A.x0+u,A.y0+v)){
  const o=add('vehicle',A.x0+u-x,A.y0+v-y);Object.assign(o,{model,dir:0})
 }
}
