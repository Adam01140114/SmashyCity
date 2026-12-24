// Plan four columns together. A through road gets a long block on BOTH
// sides, so the lost cross streets become T junctions one street away.
// The 18-row bands stop at the grade-separated east-west highway.
import {zone,landmark,mod} from './world.js'
import {mix,skyBlock,bypass} from './region.js'
import {preserve} from './outdoors.js'

const bands=new Map()
const land=new Set(['Downtown','Old town','Sunset Strip','Freight yards','Pine forest','Orchards','The Heights','Dry lake'])
function buildable(seed,i,j){
 if(mod(i,18)===4||skyBlock(seed,i,j)||bypass(seed,i,j)||preserve(seed,i,j))return false
 if(i>=-2&&i<=1&&j>=-3&&j<=6)return false
 const z=zone(seed,i,j)
 return land.has(z)&&!['parkade','construction','alley','gas','racetrack','discovery'].includes(landmark(seed,i,j,z))
}
function plan(seed,x,y){
 const candidates=[],lots=new Map()
 const active=[]
 for(let j=y;j<y+17;j++){
  const row=Array.from({length:4},(_,n)=>buildable(seed,x+n,j))
  for(let n=1;n<4;n++){
   if(!row[n-1]||!row[n]){active[n]=null;continue}
   const i=x+n,prev=active[n]
   const run=prev||{i,start:j,end:j,rank:mix(seed,i,j)%100}
   if(!prev)candidates.push(run)
   run.end=j+1
   active[n]=run
  }
 }
 const score=r=>Math.min(8,r.end-r.start)*100+r.rank
 candidates.sort((a,b)=>score(b)-score(a))
 // Leave the rest of this band available for local streets and diagonals.
 const r=candidates[0]
 if(r&&r.end-r.start>=3){
  const size=Math.min(r.end-r.start,5+mix(seed^337,r.i,r.start)%4)
  const start=r.start+r.rank%(r.end-r.start-size+1)
  const run={i:r.i,start,end:start+size}
  for(let j=start;j<run.end;j++)for(const i of [r.i-1,r.i])lots.set((j-y)*4+i-x,run)
 }
 // A few shorter one-sided joins stagger T junctions on the local
 // streets. Reserve diagonal alignments before claiming a pair of lots.
 for(let i=x;i<x+4;i++)for(let j=y;j<y+16;j++){
  if(mix(seed^919,i,j)%7!==0)continue
  const k=(j-y)*4+i-x
  if(lots.has(k)||lots.has(k+4)||bearing(seed,i,j)||bearing(seed,i,j+1))continue
  if(!buildable(seed,i,j)||!buildable(seed,i,j+1))continue
  const pair={i:null,start:j,end:j+2}
  lots.set(k,pair);lots.set(k+4,pair)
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
