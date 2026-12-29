// A ROAD THAT STANDS ABOVE THE LAND HAS SOMETHING AT ITS EDGE.
//
// Robert: "why are there still weird gltiches like this one where the road is raised high above the
// ground", with a screenshot of a carriageway standing proud with a hard drop beside it.
//
// It took three wrong answers to find. It is NOT the shore mask (swapping its zone-name gate for a
// real water probe moved the banks by nothing measurable). It is NOT the earthworks (alignment.js
// saturates fill at 3.6 m and its own face test caps at 0.8). It is NOT a mountain bench and it is
// not the lattice warp. The terrain is doing what it is meant to: these are canyon rims, gorge
// shoulders and relief edges, and a canyon having a steep side is the point of a canyon.
//
// What was missing is that NOTHING MARKED THE EDGE. Measured at the shoulder - 10 m out, just past
// the 11.2 m platform, not 26 m out in the hillside where any relief counts - over four worlds:
//
//   seed  413   10,247 road samples   23 shoulders over 4 m down   worst 14.1 m
//   seed 4242    9,089                37                           worst 11.2 m
//   seed    7    9,618                19                           worst 12.1 m
//   seed   99   10,181                11                           worst 14.0 m
//
// and NONE of them had a guard rail. A 14 m drop ten metres from the white line with nothing at the
// kerb does not read as a road along a cliff; it reads as a slab floating in the air, which is
// exactly the screenshot. Rare - 23 in ten thousand - and rare is not the same as unimportant: it
// is a thing you drive at, notice, and photograph.
//
// The rail already exists and already says this is its job: models-barriers.js, "it edges bridges,
// ramps, mountain passes, canyon roads and the parking structure". canyon.js, coast.js and
// breakwater.js each place their own because each knows its own geometry. Nothing placed one from
// the general rule, so every drop that was not one of those three features went bare. This is that
// rule, and it is measured per chunk off the ground itself rather than keyed to any feature - so a
// landform invented tomorrow is edged without being told to be.
import {TERRAIN} from './terrain.js'
const B=48

// HOW FAR DOWN BEFORE A RAIL. A kerb is not a cliff and a verge is not a drop: country roads fall
// away a metre or so into a ditch everywhere and railing those would put a crash barrier down every
// lane in the world. 3 m is about a storey - the point where the fall stops being a bump and starts
// being the thing you photograph - and it is below the 4 m the survey counted so the rail arrives
// before the worst of them rather than at it.
export const DROP=3
// WHERE IT IS MEASURED, and this is the number the whole thing turns on. The built platform is
// 11.2 m (alignment.js PLATFORM, the carriageway, kerb and footway together) and the earthworks
// reach 20.2. Reading at 26 m - which an earlier sweep of mine did - finds 553 of 1,665 samples
// "dropping", because at 26 m you are off the road entirely and into whatever the land does next.
// That is relief, not a defect. The shoulder is where a driver would go over.
export const SHOULDER=10
// the posts: a rail is a run of them, one every 6 m, which is what canyon.js lays its gorge edge at
export const POST=6

// Walk this chunk's road edges, measure the fall at the shoulder, and put a rail where it is real.
// `groundAt(seed,x,y)` and `surfaceAt(x,y)` are passed in rather than imported: this file is called
// from inside world.js's own chunk build, and reaching back into it from here closes the ring.
// WHAT COUNTS AS ROAD IS ASKED, NOT ASSUMED. The first version tested the grid lines directly -
// within TERRAIN.roadEdge of a chunk edge - which is how terrain.js finds the platform. It is not
// how you find a ROAD: every chunk edge in the world passes that test, rural ones with no street on
// them included, and the land beside those falls away freely. It railed 9.1% of the world. The
// caller passes World.surface, which is the one place that decides what is a carriageway.

export function parapetIn(seed,b,groundAt,surfaceAt){
 if(b.secret||b.inner)return b
 const n=(b.items||[]).length
 let k=0
 // the two road lines a chunk owns: its west and north edges, which is where the grid's carriageways
 // run (TERRAIN.roadEdge either side of the chunk line)
 for(const axis of [0,1]){
  for(let t=POST/2;t<B;t+=POST){
   const rx=axis?b.x+t:b.x, ry=axis?b.y:b.y+t
   if(surfaceAt(rx,ry)!=='road')continue
   const z=groundAt(seed,rx,ry)
   for(const s of [-1,1]){
    const ox=axis?0:s,oy=axis?s:0
    const px=rx+ox*SHOULDER,py=ry+oy*SHOULDER
    const sf=surfaceAt(px,py)
    if(sf==='road'||sf==='bridge')continue
    if(z-groundAt(seed,px,py)<DROP)continue
    // just outside the carriageway, where a kerb would be - not out on the face, which would leave
    // the rail standing in mid air with the drop between it and the road
    // ...and NOT standing in the road that crosses here. 7.5 m out from one carriageway is 3 m into
    // the other one at a junction, which put a crash barrier across a side street - the check caught
    // one at 3.0 m from a centre line. A rail belongs beside a road, never in one.
    //
    // It STEPS OUT rather than giving up, which is the difference between a rail that is in the
    // wrong place and no rail at all: refusing the first offset simply left the drop bare again,
    // and the check found four more unguarded shoulders at x=-480 the moment that was tried.
    let gx=0,gy=0,room=false
    for(const out of [TERRAIN.roadEdge+.9,TERRAIN.roadEdge+2.4,TERRAIN.roadEdge+4]){
     gx=rx+ox*out;gy=ry+oy*out
     // surface() IS THE ONLY TEST, and it is trustworthy here because World.parapets runs this
     // after the streaming batch is complete. A grid-line veto was tried first, while this still
     // ran mid-build: it rejects any spot near a chunk edge whether or not a carriageway is on it,
     // and it left a 3.1 m drop bare at -480,-819 on seed 4242 because the line three metres away
     // carries nothing but grass. The instability it was guarding against - a rail judged clear at
     // 827,345 that was in an overlay road once the neighbour loaded - is gone with the move.
     const at=surfaceAt(gx,gy)
     if(at!=='road'&&at!=='bridge'){room=true;break}
    }
    if(!room)continue
    // (and not on top of one somebody else already put there: canyon.js, coast.js and breakwater.js
    //  edge their own, and two rails in one place read as a double fence)
    if((b.items||[]).some(o=>o.type==='guard'&&Math.abs(o.x-gx)<4&&Math.abs(o.y-gy)<4))continue
    const g=groundAt(seed,gx,gy)
    ;(b.items||(b.items=[])).push({
     // `parapet:1` marks it as a rail that only a chunk with its neighbours around it can have - see
     // tools/earth.mjs, which compares a chunk generated alone against the same chunk streamed.
     id:b.id+'/pp'+(k++),owner:b.id,type:'guard',parapet:1,x:gx,y:gy,
     w:axis?POST:.4, l:axis?.4:POST,
     g,z0:0,h:1,top:0,block:true,mat:'stone',
     // WHICH ROAD IT IS GUARDING, so a check can measure the rail against that road rather than
     // against the nearest grid line - not every grid line is a carriageway, and assuming so is the
     // same mistake that made the first version of this rail 9% of the world.
     guards:[rx,ry],fall:+(z-groundAt(seed,px,py)).toFixed(2)})
   }
  }
 }
 if(k)b.parapets=k
 return b
}
