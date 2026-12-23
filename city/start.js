// Where a run begins.
//
// Robert: "also lets make sure the world is truly new everyt ime, right now every single time i
// reload the page and go straight i end up on the bridge that takes me to alder lake and the whole
// world just looks the same on every run".
//
// He was right, and the seed was not the reason - the seed HAS been fresh on every reload all along.
// The start was the reason: the first car was placed at a hard-coded (2.72, -12), facing north, every
// single time. Measured across six seeds:
//
//      0-120 m from the start:  64% of the ground is identical in every world
//      driving straight north:  450 m Cedar Pass, 600 m Copper Gorge, 750 m Pelican Bluffs,
//                               900 m Cathedral Woods - the same four, in the same order, every seed
//
// The hand-built districts are pinned to fixed chunk coordinates, which is right - they are the
// best-looking things in the game and their geometry depends on where they are. The fault was that
// the player was pinned too, so one fixed slice of the world was the only slice anyone ever saw.
//
// So the start moves instead. Each seed begins on a different road, in a different place, and the
// districts stay exactly where they are - you just arrive at them from somewhere new, or never find
// that one at all and find another.
const hash=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)
const B=48
export const LANE=2.72          // the offset of a lane from the road's centre line, as it always was
export const BACK=12            // and how far back down it the cars start

// a town is a better place to wake up than a field: there is traffic, there are shops, and there is
// somewhere to go
const CITY=new Set(['Downtown','Old town','Sunset Strip','Freight yards','The Heights','Crown Heights',
 'Bluewater Bay','Port Luma','Canal town','Riverside','Midtown','Chinatown','Little Lisbon'])

// the road has to BE there, and it has to go somewhere - a start you cannot drive away from is worse
// than a boring one
function usable(world,x,y){
 try{
  world.stream(x,y,0)
  if(world.surface(x+LANE,y)!=='road'||world.surface(x-LANE,y)!=='road')return false
  for(let d=14;d<=84;d+=14){world.stream(x,y+d,0);if(world.surface(x+LANE,y+d)!=='road')return false}
 }catch(e){return false}
 return true
}

// `world.stream(x,y,R)` takes a RADIUS IN CHUNKS, and it prunes everything outside it. The probes
// above pass 0 on purpose - one chunk, as cheap as it gets, because all they want is the surface at a
// point - but that also means the search leaves the world holding a single chunk and nothing else.
// The neighbourhood the player wakes up in has to be put back, at the radius the game actually runs
// with, which is this call's own default.
//
// Worth the sentence it costs: passing 0 here instead looked harmless and was not. It left the world
// with 1 chunk where it normally has 49, so there were no shops to find, no parked cars and nobody on
// the pavements - four checks failed at once and none of them mentioned streaming. A defaulted
// argument is a decision somebody already made; overriding it without reading what it means is how
// you make that decision again, badly.
const settle=(world,x,y)=>{try{world.stream(x,y)}catch(e){}}

export function startSpot(world,seed,tries=90){
 let fallback=null
 for(let k=0;k<tries;k++){
  const h=hash(seed^0x5747,k,k*7+1)>>>0
  const i=(h%41)-20, j=((h>>>8)%41)-20
  const x=i*B, y=j*B-BACK
  if(!usable(world,x,y))continue
  // the chunk you are FACING, which is the one you will actually drive into - and it has to be
  // streamed before it can be asked, or it answers nothing at all (which is how the preference below
  // quietly did nothing on the first attempt: every start came back with no zone)
  let zone=null;try{world.stream(x,y+BACK,0);zone=world.at(x,y+BACK)?.zone}catch(e){}
  if(zone&&CITY.has(zone)){settle(world,x,y);return {x,y,zone,tries:k+1}}
  if(!fallback)fallback={x,y,zone,tries:k+1}
 }
 const out=fallback||{x:0,y:-BACK,zone:null,tries}   // nowhere at all: the old fixed spot, known to work
 settle(world,out.x,out.y)
 return out
}
