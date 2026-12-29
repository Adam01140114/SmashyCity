// A ROAD THAT STANDS ABOVE THE LAND HAS SOMETHING AT ITS EDGE.
//
// Robert, with a screenshot: "why are there still weird gltiches like this one where the road is
// raised high above the ground". The terrain was not the fault - these are canyon rims and relief
// edges, and a canyon having a steep side is the point of a canyon. What was missing is that
// NOTHING MARKED THE EDGE, so a carriageway with a drop beside it read as a slab floating in air.
//
// Measured at the SHOULDER - 10 m out, just past the 11.2 m platform - over four worlds before this:
//
//   seed  413   10,247 road samples   23 shoulders over 4 m down   worst 14.1 m
//   seed 4242    9,089                37                           worst 11.2 m
//   seed    7    9,618                19                           worst 12.1 m
//   seed   99   10,181                11                           worst 14.0 m
//
// ...and NONE of them had a rail. (Reading at 26 m instead finds 553 of 1,665 "dropping", which is
// not a defect - at 26 m you are off the road and into whatever the land does next. The distance
// this is measured at IS the measurement; an earlier sweep of mine got that wrong and chased it.)
import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {DROP,SHOULDER,POST} from '../city/parapet.js'
import {readFileSync} from 'node:fs'

const guards=b=>(b.items||[]).filter(o=>o.type==='guard')

for(const SEED of [413,4242]){
 const w=new World(SEED);w.stream(0,0,20)
 const chunks=[...w.chunks.values()]
 assert(chunks.length>1000,'only '+chunks.length+' chunks streamed on seed '+SEED)

 // 1. EVERY STEEP SHOULDER IS RAILED. This is the complaint, asked of the world as a player meets it.
 // ONLY CHUNKS THE PASS COULD REACH. It needs all four neighbours present before surface() can be
 // trusted about the ground beside a chunk (see World.parapets), so the outermost ring of anything
 // streamed has not had it run yet - in the live game it runs the moment you drive toward it. Asking
 // about that ring is asking about work that has not happened rather than work that was skipped.
 const has=(i,j)=>w.chunks.has(i+','+j)
 const ready=b=>has(b.i+1,b.j)&&has(b.i-1,b.j)&&has(b.i,b.j+1)&&has(b.i,b.j-1)
 const bare=[]
 for(const b of chunks){
  if(!ready(b))continue
  for(let t=POST/2;t<48;t+=POST)for(const axis of [0,1]){
   const rx=axis?b.x+t:b.x, ry=axis?b.y:b.y+t
   if(w.surface(rx,ry)!=='road')continue
   const z=ground(SEED,rx,ry)
   for(const s of [-1,1]){
    const ox=axis?0:s,oy=axis?s:0
    const sf=w.surface(rx+ox*SHOULDER,ry+oy*SHOULDER)
    if(sf==='road'||sf==='bridge')continue
    if(z-ground(SEED,rx+ox*SHOULDER,ry+oy*SHOULDER)<DROP)continue
    // something has to stand between the carriageway and that drop
    const near=w.near(rx+ox*8,ry+oy*8,7).some(o=>o.type==='guard')
    if(!near&&bare.length<6)bare.push([SEED,Math.round(rx),Math.round(ry),+(z-ground(SEED,rx+ox*SHOULDER,ry+oy*SHOULDER)).toFixed(1)])
   }
  }
 }
 assert.equal(bare.length,0,'road shoulders dropping over '+DROP+' m with nothing at the edge: '
  +bare.map(q=>'seed '+q[0]+' at '+q[1]+','+q[2]+' falls '+q[3]+' m').join('; '))

 // 2. AND IT IS RARE. A crash barrier down every street is not a fix, it is a different complaint -
 //    the first version tested the GRID LINES rather than asking what is road, and railed 9.1% of
 //    the world. Under 3% of chunks, or the rule is catching ordinary verges and ditches.
 const railed=chunks.filter(b=>b.parapets)
 const share=railed.length/chunks.length
 assert(share<.03,'seed '+SEED+': '+(share*100).toFixed(1)+'% of chunks grew a new rail - that is a '
  +'barrier down every street, not an edge on a cliff')
 assert(railed.length>0,'seed '+SEED+' grew no rails at all')

 // 3. A RAIL IS A RUN, not a lone post. One post at the lip of a drop is a bollard.
 const runs=railed.map(b=>b.parapets)
 assert(Math.max(...runs)>=2,'every new rail is a single post')

 // 4. AND IT STANDS BETWEEN THE ROAD AND THE DROP, not out on the face where it would be in mid air.
 for(const b of railed)for(const o of guards(b).filter(q=>String(q.id).includes('/pp'))){
  // JUST OUTSIDE A CARRIAGEWAY, AND IN NONE. Measuring only the distance to the nearest grid line
  // is not enough: 7.5 m out from one road is 3 m INTO the one crossing it, and the first version
  // put a barrier across a side street at a junction.
  assert(w.surface(o.x,o.y)!=='road'&&w.surface(o.x,o.y)!=='bridge',
   'a new rail stands in the carriageway at '+Math.round(o.x)+','+Math.round(o.y))
  // against the road it is actually guarding, which the item records - the nearest grid LINE is not
  // the same thing, and assuming it was is what railed 9% of the world in the first version
  assert(Array.isArray(o.guards),'a new rail does not record the road it guards')
  const d=Math.hypot(o.x-o.guards[0],o.y-o.guards[1])
  assert(d>6&&d<12,'a new rail stands '+d.toFixed(1)+' m from the road it guards - it should be just '
   +'outside the carriageway, between the road and the drop')
  assert(o.fall>=DROP-.01,'a rail was placed at a fall of only '+o.fall+' m')
  assert(o.block===true,'a new rail does not block')
 }
}

// 5. AND THE WORLD CALLS IT. All of the above is a function that does nothing unless it is run, and
//    it has to run where surface() exists - inside generate() the grid lines are the only answer
//    available, and testing those railed 9.1% of the world.
{
 const src=readFileSync(new URL('../city/world.js',import.meta.url),'utf8')
 const live=src.split('\n').some(L=>/parapetIn\(this\.seed,b,groundAt/.test(L)&&!/^\s*\/\//.test(L))
 assert(live,'city/world.js never calls parapetIn where the chunk is cached - no road gets an edge')
}

console.log('parapet: every road shoulder falling more than '+DROP+' m within '+SHOULDER+' m has a '
 +'rail between it and the carriageway, on seeds 413 and 4242, and under 3% of chunks carry one')
