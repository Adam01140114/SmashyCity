// How big the sea is at a point, and where its surface stands at a moment.
//
// This lived inside third.js, which cannot be loaded without a renderer, so nothing could check it.
// It needs no renderer at all - only the world and its seed - so it lives here, and third.js calls
// in. tools/swell.mjs can then hold it to the rule it exists to keep.
//
// What it replaced: a flag. Inside one of the rare ocean regions the swell ramped to .55, and
// EVERYWHERE else it was pinned at .1 - a 9 cm heave, which on an 8.6 m boat is nothing. The bay, the
// sound, every lake and every river were all equally dead flat.
//
// Now two things that are true of the water decide it, so every stretch is different and nothing is
// written against a place:
//   WHAT IT IS. An ocean heaves, a sound rolls, a lake ripples, a canal barely moves. The zone names
//   already exist in the world; this reads them.
//   HOW OPEN IT IS. Swell needs fetch - room for the wind to work on it - so a point ringed by water
//   gets its full height and one tucked against a beach or a quay is calm. That also keeps the
//   surface from heaving up through piers and sand.
import {B as CHUNK, ocean, OCEAN} from './world.js'

// an ocean heaves, a canal does not. Anything not named here is treated as ordinary open water.
export const SWELL={'Open ocean':1.35,'The Sound':.8,'Bluewater Bay':.62,
 Lake:.34,'Frozen lake':.34,River:.2,'Frozen river':.2,'Chocolate river':.2,'Lava river':.2,
 'Grand canal':.14,'Canal town':.14,Oasis:.12}
export const SWELL_DEFAULT=.3
export const SWELL_FLOOR=.08

// how much water rings a chunk: its own centre and its eight neighbours
function fetchAt(world,i,j){
 let wet=0,n=0
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
  const x=(i+di)*CHUNK+CHUNK/2, y=(j+dj)*CHUNK+CHUNK/2
  let s;try{s=world.surface(x,y)}catch(e){continue}
  n++;if(s==='water')wet++
 }
 return n?wet/n:0
}

export function swellAmp(world,seed,x,y,cache){
 if(!world)return SWELL_FLOOR
 const i=Math.floor(x/CHUNK), j=Math.floor(y/CHUNK), key=i+','+j
 let f=cache&&cache.get(key)
 if(f===undefined||f===null){
  const open=fetchAt(world,i,j)
  let z=null;try{z=world.at(x,y)?.zone}catch(e){}
  const base=(z&&SWELL[z]!==undefined)?SWELL[z]:SWELL_DEFAULT
  f={v:base*(.18+.82*open*open),base}
  if(cache){if(cache.size>4000)cache.clear();cache.set(key,f)}
 }
 let v=f.v
 // An ocean region still lifts the swell where there is one, but only as far as THIS water's own
 // height. A lake that happened to sit inside one heaved at 1.45 m, the same as the open Atlantic,
 // until this cap went in - caught by printing the swell for every zone in the world rather than only
 // the biggest, because the maximum looked perfectly right while three lakes were wrong.
 if(seed||seed===0){
  const oi=Math.floor(x/OCEAN), oj=Math.floor(y/OCEAN)
  if(ocean(seed,oi,oj)){
   const d=Math.min(x-oi*OCEAN,(oi+1)*OCEAN-x,y-oj*OCEAN,(oj+1)*OCEAN-y),k=Math.min(1,Math.max(0,(d-14)/56))
   v=Math.max(v,Math.min(f.base,.1+1.35*k*k*(3-2*k)))
  }
 }
 return Math.max(SWELL_FLOOR,v)
}

// the three swells that make the surface, in step with the water shader in third.js
export const swellShape=(x,y,t)=>
 .5*Math.sin(.11*x+.07*y+1.3*t)+.3*Math.sin(-.05*x+.13*y+1.7*t+1)+.2*Math.sin(.17*x-.09*y+2.3*t)

export const swellAt=(world,seed,x,y,t,cache)=>.04+swellAmp(world,seed,x,y,cache)*(swellShape(x,y,t)+1)*.5
