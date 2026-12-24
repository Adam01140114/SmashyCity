// Plan four columns together. A through road gets a long block on BOTH
// sides, so the lost cross streets become T junctions one street away.
// The 18-row bands stop at the grade-separated east-west highway.
import {zone,landmark,mod,grain} from './world.js'
import {mix,skyBlock,bypass} from './region.js'
import {preserve} from './outdoors.js'

// THE DISTRICT'S OWN STREET GRAIN. The one number each district declares (world.js GRAIN) is the
// share of its blocks that are joined to the next one along; these three turn it into everything
// this planner can do about block size. Nothing here knows a district by name - a district with no
// grain of its own gets the default and is planned about as the whole city used to be.
//
//  - `span`  the longest a through block may run, in chunks. It is both the size of the block the
//            planner cuts AND how it SCORES a candidate, so the band's through road goes to the
//            district that wants one instead of wherever the longest buildable stretch happened to
//            fall - which is what made block size an accident of where landmarks were.
//  - `gate`  how willing a district is to carry a through road at all. A district that declines it
//            does not cost the band its road: it PASSES TO THE NEXT CANDIDATE, so the grain decides
//            WHERE the long blocks are without changing how many there are - which matters because
//            tools/network.mjs holds that count above 100 in its own window and there is not much
//            room above it (166 as this is written, 199 before any of this).
//  - `joins` the chance that the cross street between two blocks is never cut. Decided per STREET,
//            walking each column, so a run of them joins three or four blocks into one and the
//            district's grain shows up block by block. This is the low-noise half: a district has
//            hundreds of these cross streets and only a handful of through blocks, which is why a
//            check reading one seed can tell two districts apart at all.
//
// THE THREE CONSTANTS WERE FITTED, NOT CHOSEN, on the sweep in tools/districts.mjs - six seeds, 51 x
// 51 chunks each, 6,400 city blocks - so that the districts come out in the order world.js GRAIN
// declares, on every seed, and the share that comes out follows the declared grain along one line.
// That check holds the line and the order; it is the thing to re-run after touching any of this.
// Change the table, not these.
const span=g=>2+Math.round(22*g)
const gate=g=>Math.min(1,g/.6)
const joins=g=>Math.min(1,Math.max(0,1.6*(g-.08)))

const bands=new Map()
const land=new Set(['Downtown','Old town','Sunset Strip','Freight yards','Pine forest','Orchards','The Heights','Dry lake'])
function buildable(seed,i,j){
 if(mod(i,18)===4||skyBlock(seed,i,j)||bypass(seed,i,j)||preserve(seed,i,j))return false
 if(i>=-2&&i<=1&&j>=-3&&j<=6)return false
 const z=zone(seed,i,j)
 return land.has(z)&&!['parkade','construction','alley','gas','racetrack','discovery'].includes(landmark(seed,i,j,z))
}
function plan(seed,x,y){
 const candidates=[],lots=new Map(),gr=[]
 const active=[]
 // (the band's declared grain, one lookup per chunk, read by both the scoring below and the local
 //  joins at the end - the same number in both places, so one district cannot be two grains)
 const at=(i,j)=>gr[(j-y)*4+i-x]
 for(let j=y;j<y+17;j++){
  const row=Array.from({length:4},(_,n)=>buildable(seed,x+n,j))
  for(let n=0;n<4;n++)gr[(j-y)*4+n]=grain(zone(seed,x+n,j))
  for(let n=1;n<4;n++){
   if(!row[n-1]||!row[n]){active[n]=null;continue}
   const i=x+n,prev=active[n]
   const run=prev||{i,start:j,end:j,rank:mix(seed,i,j)%100}
   if(!prev)candidates.push(run)
   run.end=j+1
   active[n]=run
  }
 }
 // A candidate is worth what it would be BUILT as, not how far it happens to reach: a stretch of
 // eight through an old town is an old-town block, and loses to a shorter one through the freight
 // yards. Between two that would be built the same length, the coarser district takes it.
 const score=r=>Math.min(span(at(r.i,r.start)),r.end-r.start)*1000+Math.round(400*at(r.i,r.start))+r.rank
 candidates.sort((a,b)=>score(b)-score(a))
 // Leave the rest of this band available for local streets and diagonals.
 // A LONG BLOCK BELONGS TO ONE DISTRICT, so it stands in the longest stretch of its candidate that
 // IS one district. A block that ran on across the boundary carried its own district's block size
 // into the next one, and that single leak was most of what used to make every district merge at
 // the same rate: measured, it put a quarter of the old town's blocks inside somebody else's long
 // block. Finding the stretch first rather than clipping the block afterwards also keeps the count
 // of through roads up - clipping threw away two in five of them, and tools/network.mjs holds that
 // count over 100 in its own window.
 const stand=c=>{
  let start=c.start,room=0
  for(let a=c.start;a<c.end;){
   let b=a+1;while(b<c.end&&at(c.i,b)===at(c.i,a))b++
   if(b-a>room){room=b-a;start=a}
   a=b
  }
  return [start,room]
 }
 const r=candidates.find(c=>{const [s]=stand(c);return mix(seed^0x51d,c.i,s)%1024<1024*gate(at(c.i,s))})
  ||candidates[0]
 if(r&&r.end-r.start>=3){
  const [top,room]=stand(r),g=at(r.i,top)
  const size=Math.min(room,2+mix(seed^337,r.i,top)%Math.max(1,span(g)-1))
  if(size>=2){
   const start=top+r.rank%Math.max(1,room-size+1)
   const run={i:r.i,start,end:start+size}
   for(let j=start;j<run.end;j++)for(const i of [r.i-1,r.i])lots.set((j-y)*4+i-x,run)
  }
 }
 // THE CROSS STREETS, one at a time, down each of the four columns: the street between two blocks is
 // either cut or it is not, and how often it is not is the district's own business. This was one
 // chunk in seven everywhere, which is the reason every district used to merge its blocks at the
 // same rate however differently they were meant to read. Consecutive uncut streets run their
 // blocks together, so a coarse district gets blocks of three and four chunks and a fine one gets
 // 48 m blocks with a junction on every side. Diagonal alignments are reserved first, and a block
 // the through road above already claimed is left alone.
 for(let i=x;i<x+4;i++){
  let run=null
  for(let j=y+1;j<y+17;j++){
   const k=(j-y)*4+i-x,south=lots.get(k-4)
   // (`south&&south!==run` and not `lots.has(k-4)`: the block to the south may be the one this very
   //  run is extending, and reading that as "taken" is what capped every block at two chunks)
   if(lots.has(k)||(south&&south!==run)||bearing(seed,i,j)||bearing(seed,i,j-1)
    ||!buildable(seed,i,j)||!buildable(seed,i,j-1)
    ||mix(seed^919,i,j)%1024>=1024*joins(at(i,j))){run=null;continue}
   if(run&&run.end===j)run.end=j+1
   else{run={i:null,start:j-1,end:j+1};lots.set(k-4,run)}
   lots.set(k,run)
  }
 }
 return lots
}
export function bearing(seed,i,j){
 if(mod(i-j+mix(seed,81,9)%7,7)===0)return 1
 if(mod(i+j+mix(seed,19,7)%8,8)===0)return 2
 return 0
}
export function boulevard(seed,i,j){
 const x=i-mod(i+9,4),y=j-mod(j+4,18)
 if(j===y+17)return null
 const key=seed+':'+x+','+y
 if(!bands.has(key)){
  if(bands.size>=1024)bands.clear()
  bands.set(key,plan(seed,x,y))
 }
 return bands.get(key).get((j-y)*4+i-x)||null
}
export function closed(seed,i,j){
 const r=boulevard(seed,i,j)
 return !!r&&j>r.start
}
export function through(seed,i,j){
 const r=boulevard(seed,i,j)
 return r?.i===i&&j>r.start
}
// A PLANTED DIVIDER down the middle of a road - Robert: "with an occasional nature divider like bushes
// or flowers or smthn". OCCASIONAL, and in runs: a strip that appeared and vanished every 48 m would
// read as litter rather than as a road somebody built that way, so it is settled per road and per block
// of six chunks along it - 288 m of divided road at a time, about one road in seven.
//
// ns: the road runs north-south along x = i*B. Otherwise it runs east-west along y = j*B. i and j are
// the chunk the stretch belongs to, so the chunks either side of the road agree about it, and so does
// the traffic driving along it (city/traffic.js) and the ground painting it (city/roads.js laneMarks).
export function median(seed,i,j,ns){
 return mix(seed^0x6d1a,ns?i:Math.floor(i/6),ns?Math.floor(j/6):j)%7===0
}
