import {ROAD_EDGE} from './roadwidth.js'
import {preserve} from './outdoors.js'
import {TUNE} from './tune.js'
// Street topology stays on integer nodes. Positions in metres use the same
// displacement field on either side of every parcel, even before it streams.
import {landmark,zone} from './world.js'
import {mix,tutorial,bypass,skyBlock} from './region.js'
import {overlays} from './roads.js'
import {coastChunk,soundChunk} from './breakwater.js'
const streets=new Set(['Downtown','Sunset Strip','Old town','Freight yards','The Heights','Orchards','Pine forest','Dry lake'])
const B=48,cache=new Map()
// Chunk indices are packed into ONE NUMBER rather than a string. Every map in this file is keyed by a
// chunk, and this file is on the hottest path in the game - terrain.js asks `roadDistance` for every
// one of the 169 samples in every chunk of ground mesh, and each of those runs the street warp's
// fixed-point solve, which is six more lookups. A key of `i+','+j` allocates a string and hashes it
// every time; a number does neither. Chunk indices in this world are tens of thousands at the most,
// so the pack is exact well inside a double's 53 bits.
const K=(i,j)=>i*8388608+j
export const CELL=4   // the displacement lattice's spacing, in metres (13 nodes across a 48 m chunk)
const smooth=t=>t*t*(3-2*t)
const across=d=>d<=8?0:d>=40?1:smooth((d-8)*.03125)   // /32 exactly: a power of two, same number
// THE LAST SEED ASKED FOR, IN A SCALAR, because this is a Map lookup on the hottest path in the
// game. Counted in a running game at a phone viewport (tools/simbudget.mjs --verbose): 908 calls to
// this per simulation step, 109,000 a second, and the game only ever has ONE seed in it - every one
// of those lookups found the same entry.
//
// THE EVICTION HAS TO CLEAR IT, and that is not caution. These maps are memos, but `back` is not
// only a memo: `logical` returns the EXACT pre-image for a point that is in `back` and an iterated
// approximation for one that is not, so how warm a seed's maps are changes which of the two answers a
// lattice point gets. A scalar that outlived an eviction would hand back a warm `m` where the Map
// would have built a cold one, and the two do not agree to the last bit. Clearing on eviction makes
// this exactly the function it replaces; with eight seeds held and one world in play it never fires.
let dseed=NaN,dmap=null
function data(seed){
 if(seed===dseed)return dmap
 let m=cache.get(seed)
 if(!m){
  if(cache.size>=8){cache.delete(cache.keys().next().value);dseed=NaN;dmap=null}
  cache.set(seed,m={lots:new Map(),edges:new Map(),meshes:new Map(),
   nodes:new Map(),steep:new Map(),rows:new Map(),fields:new Map(),tiles:new Map(),over:new Map(),back:new Map(),inv:new Map()})
 }
 dseed=seed
 return dmap=m
}
function allowed(m,s,i,j){
 const key=K(i,j)
 if(m.lots.has(key))return m.lots.get(key)
 // Special corridors, the tutorial, and graded highway approaches have
 // their own centerlines. Ease down to zero at their exact boundaries.
 const z=zone(s,i,j)
 const ok=!tutorial(i,j)&&!preserve(s,i,j)&&!(i>=-8&&i<=-3&&(j===0||j===1))&&
  !skyBlock(s,i,j)&&!bypass(s,i,j)&&(i-4)%18!==0&&(j+5)%18!==0&&streets.has(z)&&
  !['parkade','alley','gas','construction'].includes(landmark(s,i,j,z))
 if(m.lots.size>12000)m.lots.clear()
 m.lots.set(key,ok)
 return ok
}
function junction(m,s,i,j){
 return allowed(m,s,i,j)&&allowed(m,s,i-1,j)&&allowed(m,s,i,j-1)&&allowed(m,s,i-1,j-1)
}
// Controls are shared along an entire street. The cubic spline keeps a
// nonzero tangent at crossings, including when the next chunk isn't loaded.
// At a fixed corridor the end tangent is zero and the first control is
// attenuated to keep the transition within the steering budget.
function segment(m,s,i,j,vertical){
 const key=K(i,j)*2+(vertical?1:0)
 if(m.edges.has(key))return m.edges.get(key)
 let seg=null
 if(allowed(m,s,i,j)&&allowed(m,s,i-(vertical?1:0),j-(vertical?0:1))){
  const row=vertical?i:j,start=vertical?j:i
  const phase=(mix(s,vertical?193:729,37)%6283)*.001+row*.43
  const free=k=>vertical?junction(m,s,row,k):junction(m,s,k,row)
  const control=k=>{
   if(!free(k))return 0
   const scale=free(k-1)&&free(k+1)?6.3:2.32
   return scale*(.87*Math.sin(k*1.12+phase)+.13*Math.sin(k*.61-phase))
  }
  const a=control(start-1),b=control(start),c=control(start+1),d=control(start+2)
  const left=free(start),right=free(start+1)
  const n=mix(s^(vertical?191:373),i,j)
  // A segment pinned at both ends gets only a shallow local bow.
  seg={p:left?(a+4*b+c)/6:0,q:right?(b+4*c+d)/6:0,
       u:left?(c-a)/2:0,v:right?(d-b)/2:0,
       bow:left||right?0:(n%2?1:-1)*(.17+(n%97)*.0014)}
 }
 if(m.edges.size>24000)m.edges.clear()
 m.edges.set(key,seg)
 return seg
}
function bend(seg,t){
 if(!seg)return 0
 const {p,q,u,v,bow}=seg
 return p+(q-p)*smooth(t)+t*(1-t)*(u*(1-t)-v*t+bow*16*t*(1-t))
}
// Blend opposite curbs through the lot. Both lanes get the same shift.
// Returning to zero at the parcel center would pinch the sidewalks.
function sample(seed,x,y){
 const i=Math.floor(x/B),j=Math.floor(y/B),u=x-i*B,v=y-j*B,m=data(seed)
 const tx=across(u),ty=across(v)
 const dx=(1-tx)*bend(segment(m,seed,i,j,true),v/B)+tx*bend(segment(m,seed,i+1,j,true),v/B)
 const dy=(1-ty)*bend(segment(m,seed,i,j,false),u/B)+ty*bend(segment(m,seed,i,j+1,false),u/B)
 return [dx,dy]
}
// Match the renderer's 4 m triangles even at the boundary between parcels.
// Cache displacements, never per-frame world coordinates.
// A ONE-ENTRY MEMO IN FRONT OF IT, which is worth more here than it looks. `logical` iterates to a
// fixed point and every iteration lands within a metre or two of the last, so all six of them ask for
// the same chunk's lattice - and then the NEXT sample of the same mesh asks for it again. Remembering
// the last answer turns six map lookups a sample into roughly one, and it cannot change an answer: the
// lattice is a pure function of the seed and the chunk.
let lsd=NaN,lsi=NaN,lsj=NaN,lsv=null
export function lattice(seed,i,j){
 if(i===lsi&&j===lsj&&seed===lsd)return lsv
 const m=data(seed),key=K(i,j)
 if(m.meshes.has(key)){lsd=seed;lsi=i;lsj=j;return lsv=m.meshes.get(key)}
 let grid=null
 if(allowed(m,seed,i,j)&&(segment(m,seed,i,j,true)||segment(m,seed,i,j,false)||segment(m,seed,i+1,j,true)||segment(m,seed,i,j+1,false))){
  grid=new Float32Array(13*13*2)
  for(let y=0;y<=12;y++)for(let x=0;x<=12;x++)
   grid.set(sample(seed,i*B+x*CELL,j*B+y*CELL),(y*13+x)*2)
  // AND WRITE DOWN THE ANSWER TO THE QUESTION terrain.js IS ABOUT TO ASK 169 TIMES.
  //
  // `terrain.js grid()` takes this warp, adds it to each of the 13 x 13 lattice points, and asks
  // `height()` for the ground at the result. `height` asks `under`, `under` asks `roadDistance`, and
  // `roadDistance` calls `logical` to work out WHICH LATTICE POINT THAT WAS - inverting, with a
  // fixed-point solve that costs six evaluations of this same warp, something the caller knew before
  // it asked. Measured: 6.2 solver steps for every one of the 169 samples in every chunk of mesh, on
  // the hottest path in the game, and `tools/freshstart.mjs` counts it as 14 seconds of black screen
  // before the game starts, because finding a place to begin streams ninety chunks.
  //
  // So the forward map is recorded here as it is built, and `logical` looks in it first. The key is
  // the warped position rounded to 1/16 m - lattice points are 4 m apart, so no two can share one -
  // and the entry carries the exact position it came from, which is compared bit for bit before the
  // answer is used. A point that is not a lattice point therefore never gets a lattice point's answer;
  // it falls through to the solve, as before. This is a memo and not an approximation: the world is
  // identical to the last bit, which is why `tools/alignment.mjs` still reports the same drift and the
  // same peak acceleration to seventeen digits.
  const bk=m.back
  if(bk.size>6000)bk.clear()
  for(let y=0;y<=12;y++)for(let x=0;x<=12;x++){
   const u=i*B+x*CELL,v=j*B+y*CELL,k=(y*13+x)*2,px=u+grid[k],py=v+grid[k+1]
   bk.set(Math.round(px*16)*8388608+Math.round(py*16),[u,v,px,py])
  }
 }
 if(m.meshes.size>1600){m.meshes.delete(m.meshes.keys().next().value);lsi=NaN}
 m.meshes.set(key,grid)
 lsd=seed;lsi=i;lsj=j
 return lsv=grid
}
// THE SOLVE'S INNER LOOP DOES NOT ALLOCATE, and that is the only difference here.
// `logical` runs this 6.6 to 8.6 times per solve and is called 64,000 to 92,000 times a second while
// driving - two to four MILLION of these a second, each of which used to build and throw away a
// two-element array. The arithmetic below is character for character what it was; the result is
// written into two module-level scalars instead of a fresh array, and `shift` wraps them back up for
// the callers outside this file that want a pair. Measured with tools/determinism.mjs: identical.
// AND THE LATTICE MEMO IS READ HERE RATHER THAN CALLED FOR.
//
// `lattice` already keeps the last chunk it answered for in three scalars, and that memo is why this
// is affordable at all: a solve's five or six iterations all land in the same 48 m chunk, so five of
// every six calls are a hit. But a hit was still a CALL - and counted in a running game at a phone
// viewport there are 4,496 of them per simulation step, 540,000 a second (tools/simbudget.mjs
// --verbose). `lattice` builds 13x13 grids and populates the inverse map, so it is far too big for
// V8 to inline into this, which means every one of those hits paid for a call frame to compare three
// numbers.
//
// Reading the same three scalars here is the same memo, the same comparison and the same value - it
// just does not leave the function to do it. Everything that misses still goes to `lattice`, which is
// the only thing that may write them.
let sdx=0,sdy=0
function shiftTo(seed,x,y){
 const i=Math.floor(x/B),j=Math.floor(y/B)
 const grid=i===lsi&&j===lsj&&seed===lsd?lsv:lattice(seed,i,j)
 if(!grid){sdx=0;sdy=0;return}
 // /4 written as *.25, which is the SAME NUMBER and not an approximation: 0.25 is exactly
 // representable, so scaling by it and dividing by four round identically for every value this can
 // hold (0 to 12). A divide is several times a multiply on every CPU this runs on and there are two
 // of them here, on a line that runs 3,863 times per simulation step - 463,000 a second - so they are
 // worth writing the other way round. The 48s above are NOT done this way: 1/48 is not exactly
 // representable and x*(1/48) is a different number from x/48.
 const u=(x-i*B)*.25,v=(y-j*B)*.25,col=Math.min(11,Math.floor(u)),row=Math.min(11,Math.floor(v))
 const a=u-col,b=v-row,k=(row*13+col)*2,m=k+(a>=b?2:26),r=1-Math.max(a,b),s=Math.abs(a-b),t=Math.min(a,b)
 sdx=grid[k]*r+grid[m]*s+grid[k+28]*t
 sdy=grid[k+1]*r+grid[m+1]*s+grid[k+29]*t
}
export function shift(seed,x,y){
 shiftTo(seed,x,y)
 return [sdx,sdy]
}
export function project(seed,x,y){
 const [dx,dy]=shift(seed,x,y)
 return [x+dx,y+dy]
}
// REMEMBER THE ANSWER. `logical` is the most expensive function in this game, measured: 10.1% of all
// CPU time with the renderer slowed 6x, more than twice the next one. It is pure - the warp is a
// function of the seed and the chunk and nothing else - and FOUR CALLS IN TEN ask for a position this
// function has already solved, bit for bit, because traffic.js alone asks it about the same car from a
// dozen places in one step (lines 226, 236, 297, 435, 451, 536, 577, 710, 739, 745, 783, 784, 856) and
// nav.js, motorists.js, errands.js, gardens.js and civic.js ask again about the same bodies.
//
// THE KEY IS THE SAME TRICK `back` ALREADY USES, AND FOR THE SAME REASON IT IS NOT AN APPROXIMATION:
// the position rounded to 1/16 m picks the bucket, and the entry carries the exact position it was
// solved for, compared BIT FOR BIT before the answer is handed back. A different position that rounds
// into the same bucket - two of them can, since the pack folds a negative y into x's range - fails that
// test and falls through to the solve exactly as before. So this cannot return a wrong answer; the
// worst it can do is fail to save work. tools/determinism.mjs is what holds that claim.
//
// The entry is [u,v,x,y], the shape `back` uses, so one check serves both maps and every caller's
// `const [u,v]=logical(...)` reads the same first two.
// REMEMBER THE ANSWER - IN A FIXED TABLE, NOT IN A MAP, AND THAT IS THE WHOLE POINT.
//
// `logical` is the most expensive function in this game, measured rather than guessed: with the
// renderer slowed six times (tools/profile.mjs --throttle 6, which is the only way this Mac can be made
// to show a cost at all - PERFORMANCE.md) it is 15.8-16.2% of ALL cpu time, more than twice the next
// one. It is pure: the warp is a function of the seed and the chunk and nothing else. And FOUR CALLS
// IN TEN ask for a position it has already solved, bit for bit, because traffic.js alone asks about
// the same car from a dozen places in one step (lines 226, 236, 297, 435, 451, 536, 577, 710, 739,
// 745, 783, 784, 856) and nav.js, motorists.js, errands.js, gardens.js and civic.js ask again about
// the same bodies. Measured while driving: 64,000-92,000 calls a second, 6.6-8.6 solver steps each.
//
// THE FIRST VERSION OF THIS WAS A Map AND IT WAS SLOWER, in all four paired runs. That is the useful
// half of this comment. A Map entry is a RETAINED allocation: 50,000 four-element arrays a second,
// promoted out of the nursery, is worse for the collector than the 2-element arrays the solve used to
// throw away, which scavenging collects for almost nothing. So the thing that made this a win was not
// the memo - it was making the memo allocate NOTHING. Five flat typed arrays, one direct-mapped slot
// per position, no objects, no rehash, no clear.
//
// IT IS NOT AN APPROXIMATION, by the same argument `back` above already makes: the hash picks a slot,
// and the slot carries the exact seed and the exact position it was solved for, compared BIT FOR BIT
// before the answer is handed back. Two positions that land in one slot simply evict each other; a
// wrong answer is not reachable. Proven twice over: 103,902 samples of the warp, its inverse and the
// height field across three seeds are identical to the commit before this, and a replay of 172,086
// real calls captured out of a running game gives the same checksum to six decimals.
//
// THE SEED IS IN THE SLOT, NOT IN A GENERATION COUNTER, and that is deliberate. The first version
// cleared the whole table when the seed changed, which is free for one world and a 16,384-entry
// fill() PER CALL for anything that interleaves two seeds - a cliff nothing in the game hits today and
// the next caller would have had no way to see coming.
const IVN=16384,IVM=IVN-1
const ivx=new Float64Array(IVN).fill(NaN),ivy=new Float64Array(IVN),ivu=new Float64Array(IVN),
 ivv=new Float64Array(IVN),ivs=new Float64Array(IVN).fill(NaN)
export function logical(seed,x,y){
 const rx=Math.round(x*16),ry=Math.round(y*16)
 const e=data(seed).back.get(rx*8388608+ry)
 if(e!==undefined&&e[2]===x&&e[3]===y)return e            // (exact: it is a lattice point we warped)
 const h=((rx*2654435761+ry*40503+seed*97)>>>0)&IVM
 if(ivx[h]===x&&ivy[h]===y&&ivs[h]===seed)return [ivu[h],ivv[h]]   // (exact: we solved this very one)
 let u=x,v=y
 for(let k=0;k<16;k++){
  shiftTo(seed,u,v)
  if(Math.abs(x-sdx-u)+Math.abs(y-sdy-v)<.00000001)break
  u=x-sdx;v=y-sdy
 }
 ivx[h]=x;ivy[h]=y;ivu[h]=u;ivv[h]=v;ivs[h]=seed
 return [u,v]
}
// EVERY STREET THAT IS NOT ON THE 48 M GRID USED TO BE A PAINTED STRIPE ON OFF-ROAD GROUND.
// `terrain.js under()` lays a road's crown, its roll and its wheel tracks at the distance this function
// returns, and this function knew the 48 m grid and the diagonal avenues and nothing else - so every
// crescent, cul-de-sac, sweep, scenic bend and bypass in the world was laid over the OFF-road detail,
// the term the height field adds precisely because nobody is supposed to drive there. Measured by the
// roads agent at 14 m/s over three seeds: a grid road gives the body 0.041 g rms and kinks 1.7 cm
// between one metre and the next; a crescent 0.529 g and 19.1 cm, a cul-de-sac 0.873 g, a scenic pass
// 0.572 g. `tools/notflat.mjs`'s limit for a whole world is 0.6 g. It was also getting worse with every
// improvement to the terrain's grain, because it scales with exactly the detail those improvements add.
//
// `roads.js overlays()` has the geometry, in a chunk's own 0..48 coordinates, which is the SAME frame
// this function works in - these are logical positions, before the street warp. So:
//
//  - the distance is measured to the street's CENTRE LINE, not to its edge, because that is what `e`
//    means everywhere else, and then divided by the street's own half width over an ordinary road's, so
//    a 9.4 m crescent gets a crown shaped for a 9.4 m crescent. `breakwater.js`'s coast town already
//    does exactly this (`bwCoast`), and it is why `roads.js overlayNear` is not called here: it
//    measures to the edge, so the width it divided by cannot be recovered afterwards.
//  - a cul-de-sac's bulb is a disc of radius 7.2 and a roundabout is a RING at radius 9.8 between its
//    5.6 m island and its 14 m kerb - a ring, because the middle of a roundabout is not road.
//  - the search carries the best distance so far, so a chunk whose streets cannot beat it is rejected
//    on a bounding box before any geometry is touched, and a chunk with no pattern costs one null.
//    The grid distance is never more than 24 m, so an overlay further off than that can never win -
//    which means the cut-off introduces no step in `e`, only work not done.
function kerbed(m,seed,i,j){
 const key=K(i,j)
 if(m.over.has(key))return m.over.get(key)
 // THE COAST TOWN IS NOT ASKED, AND IT IS NOT AN OPTIMISATION. `overlays` hands a coast chunk to
 // `breakwater.js bwOverlay`, which calls `plan(seed)`, which lays the town out ON the ground - so it
 // asks `baseHeight`, which asks `under`, which asks this, which asks `overlays` again: the stack
 // overflows on the first sample of the first coast chunk. It is also the right answer regardless. The
 // coast town already crowns and benches its own streets off its own distance-to-the-road (`bwNear`,
 // `bwCoast`), and a second mechanism measuring the same streets a different way is the one thing this
 // whole area of the code is not allowed to grow.
 let g=null
 const ov=coastChunk(i,j)||soundChunk(i,j)?null:overlays(seed,i,j)
 if(ov){
  const X=i*B,Y=j*B,poly=[],disc=[],ring=[]
  let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0,kmin=1/0
  const box=(a,b,r)=>{if(a-r<x0)x0=a-r;if(a+r>x1)x1=a+r;if(b-r<y0)y0=b-r;if(b+r>y1)y1=b+r}
  for(const L of ov.lines||[]){
   const n=L.pts.length,p=new Float64Array(n*2)
   for(let q=0;q<n;q++){const a=X+L.pts[q][0],b=Y+L.pts[q][1];p[q*2]=a;p[q*2+1]=b;box(a,b,0)}
   const k=ROAD_EDGE/Math.max(3,L.w/2);kmin=Math.min(kmin,k)
   if(n>1)poly.push([k,p])
   if(L.bulb){const a=X+L.bulb[0],b=Y+L.bulb[1],kb=ROAD_EDGE/7.2;disc.push([a,b,kb]);kmin=Math.min(kmin,kb);box(a,b,7.2)}
  }
  for(const r of ov.rb||[]){const a=X+r[0],b=Y+r[1],kr=ROAD_EDGE/4.2;ring.push([a,b,9.8,kr]);kmin=Math.min(kmin,kr);box(a,b,14)}
  if(poly.length||disc.length||ring.length)g={x0,y0,x1,y1,kmin,poly,disc,ring}
 }
 if(m.over.size>6000)m.over.clear()
 m.over.set(key,g)
 return g
}
function overlayRoad(m,seed,u,v,best){
 const ci=Math.floor(u/B),cj=Math.floor(v/B),p=u-ci*B,q=v-cj*B
 // (the widest a street's half width can make the normalised distance SHORTER than the raw one is the
 //  7.2 m bulb of a cul-de-sac, k = 6.6/7.2; so a chunk further off than best/that can never win, and
 //  the usual case - a point in the middle of its own block - looks at one chunk rather than nine)
 const r=best*1.1
 for(let a=p<r?-1:0;a<=(48-p<r?1:0);a++)for(let b=q<r?-1:0;b<=(48-q<r?1:0);b++){
  const g=kerbed(m,seed,ci+a,cj+b)
  if(!g)continue
  const r=best/g.kmin
  if(u<g.x0-r||u>g.x1+r||v<g.y0-r||v>g.y1+r)continue
  for(const [k,p] of g.poly){
   let q=1/0
   for(let n=0;n+3<p.length;n+=2){
    const ax=p[n],ay=p[n+1],dx=p[n+2]-ax,dy=p[n+3]-ay,ll=dx*dx+dy*dy
    let t=ll>0?((u-ax)*dx+(v-ay)*dy)/ll:0;t=t<0?0:t>1?1:t
    const ex=u-ax-t*dx,ey=v-ay-t*dy,s=ex*ex+ey*ey
    if(s<q)q=s
   }
   const d=Math.sqrt(q)*k;if(d<best)best=d
  }
  for(const c of g.disc){const d=Math.hypot(u-c[0],v-c[1])*c[2];if(d<best)best=d}
  for(const c of g.ring){const d=Math.abs(Math.hypot(u-c[0],v-c[1])-c[2])*c[3];if(d<best)best=d}
 }
 return best
}
export function roadDistance(seed,x,y,avenue){
 const [u,v]=logical(seed,x,y)
 let d=Math.min(Math.abs(u-B*Math.round(u/B)),Math.abs(v-B*Math.round(v/B)))
 if(d<1e-6)return d
 if(avenue){
  const i=Math.floor(u/B),j=Math.floor(v/B),dir=avenue(seed,i,j)
  if(dir){const a=u-i*B,b=v-j*B;d=Math.min(d,Math.abs(dir===1?a-b:a+b-B)*Math.SQRT1_2)}
 }
 return overlayRoad(data(seed),seed,u,v,d)
}
export function alignBlock(seed,b){
 if(!lattice(seed,b.i,b.j))return
 b.aligned=true;b.streetSeed=seed
 // A bounded material palette keeps wear varied without caching one texture per block.
 b.wear=mix(seed,b.i,b.j)%5
 b.key=(b.key||b.zone)+"-wear"+b.wear
 // Translate the whole launch lane as a unit so both gates line up.
 if(b.secret){
  const s=b.secret,[x,y]=project(seed,s.x,s.y)
  for(const o of b.items)if(o.secret!=null){o.x+=x-s.x;o.y+=y-s.y}
  s.x=x;s.y=y
 }
 // Keep structures with their own local floor system rigid. Move ordinary
 // buildings and their collision bodies together, before spatial indexing.
 for(const [index,o] of b.items.entries()){
  const n=mix(seed^index,b.i,b.j)
  if(!b.landmark&&o.type==='office')o.h+=3.34*(n%3)
  if(o.type==='pine'||o.type==='oak'||o.type==='palm')o.h*=.87+(n%34)*.01
  if(o.secret!=null||o.garage||o.inner||o.type==='span'||o.type==='guard'||o.roof||o.type==='roofdoor')continue
  if(b.landmark&&['skyscraper','racetrack','haunted'].includes(b.landmark)&&!['lamp','hydrant','sign','signal','streetsign','oak','palm','bin','coin','marker'].includes(o.type))continue
  // The two freight sheds share a narrow service alley. Preserve its
  // clearance even where parallel streets converge.
  let [x,y]=project(seed,o.x,o.y)
  if(o.type==='depot'){
   const [mid]=project(seed,b.x+24.2,o.y)
   x=o.x<b.x+24?Math.min(x,mid-7.4):Math.max(x,mid+7.4)
  }
  o.x=x;o.y=y
 }
 // Reuse the road outline for the paper map and rotating minimap.
 for(const line of b.over?.lines||[])if(line.avenue)
  line.mapPoints=trace(seed,line.pts.map(([x,y])=>[b.x+x,b.y+y]))
 if(b.merge&&b.fastSide===0)b.fastLine=trace(seed,[[b.x,b.y],[b.x,b.y+B]])
 if(b.merge)b.key+='|joined'+b.merge+'/'+b.fastSide
 b.outline=[]
 const south=b.merge&1?0:6,north=b.merge&2?48:42
 for(const [u,v,dx,dy] of [[6,south,36,0],[42,south,0,north-south],[42,north,-36,0],[6,north,0,south-north]]){
  const steps=Math.ceil(Math.hypot(dx,dy)/4)
  for(let k=0;k<steps;k++)b.outline.push(project(seed,b.x+u+k*dx/steps,b.y+v+k*dy/steps))
 }
}
export function fillParcel(c,b){
 c.beginPath()
 for(const [x,y] of b.outline)c.lineTo(x,y)
 c.closePath();c.fill()
}

// Preserve the nav graph's junction IDs and turn instructions. Only tessellate
// the drawn line, so a curve can't be mistaken for a new turn.
export function trace(seed,points){
 const line=[project(seed,...points[0])]
 for(let k=1;k<points.length;k++){
  const [x,y]=points[k-1],[u,v]=points[k]
  const diagonal=Math.abs(x-u)===B&&Math.abs(y-v)===B&&x%B===0&&y%B===0
  const grid=(x===u&&x%B===0)||(y===v&&y%B===0)
  const n=diagonal?12:grid?Math.min(1024,Math.ceil(Math.hypot(x-u,y-v)/4)):1
  for(let j=1;j<n;j++)line.push(project(seed,x+(u-x)*j/n,y+(v-y)*j/n))
  line.push(project(seed,u,v))
 }
 return line
}

// ===========================================================================
// EARTHWORKS: how a road meets ground that does not suit it (GEOGRAPHY.md 17)
//
// A road crossing a landscape has three honest answers, and real roads use all
// three: FOLLOW the ground where it is gentle enough, CUT through high ground,
// or ride an EMBANKMENT over low ground. Which one it is has to be decided by
// the land rather than by a switch, because the places where one becomes
// another are the most characterful geography a landscape has.
//
// It is ONE scalar field, and that is the point. There is no second grading
// mechanism beside terrain.js's crown and roll: `under` hands its pre-road
// ground to `corridor` here, gets graded ground back, and lays the same crown,
// roll, wheel settle and junction dip on top of it as it always did. Both
// measure "how far from the road" with the same `e`, so the two cannot
// disagree about where the road is.
//
//   N(x,y)  the natural ground, as if no road had ever been built there -
//           `under` sampled past every road fade (useGround, below)
//   D - N   how far the DESIGN surface sits above the land: N with everything
//           shorter than about 150 m taken out of it, less N itself, so a road
//           laid on it keeps the hill it is climbing and loses the
//           corrugations on the way up
//   G(x,y)  how much of that to use, 0..1, from how steep the natural ground
//           is over 48 m. Gentle land is followed exactly (G = 0) and nothing
//           is dug at all; steep land is cut and filled (G = 1). This is what
//           keeps cuttings rare and meaningful instead of a corrugation of
//           little trenches every time the ground twitches.
//   d = G*(D - N)      positive is fill, negative is cut
//   w(e,d)  how much of it survives e metres out from the centre line: all of
//           it across the built platform, then down a graded slope to nothing.
//           w AND dw/de are both zero where it meets natural ground, so there
//           is no seam - the one failure GEOGRAPHY.md names explicitly.
//
// Three properties that are structural rather than tuned, and so cannot be
// broken by re-tuning the numbers:
//
//  - D is a field over the PLANE, not a profile belonging to a road. Two roads
//    that pass within a metre of each other therefore agree about the ground
//    between them instead of fighting over it, and so do the two streets at a
//    crossroads - an intersection is continuous by construction. That is the
//    bug AUDIT.md records in the market bypass, where one lap of a road that
//    doubled back was benched 0.75 m under the other and buried its tarmac.
//  - The corridor reaches at most PLATFORM + the longest toe = 20.2 m from a
//    centre line, and streets are 48 m apart, so no road can grade past the
//    middle of its own block. "Do not flatten a neighbourhood for one road" is
//    not a thing to remember here: there is no term that can reach that far.
//  - Every node of the design lattice is a whole number of 24 m steps from the
//    world origin, so two chunks either side of an edge read the same nodes
//    and get the same height without talking to each other.
//
// And the reason there is no re-entrancy guard even though `corridor` samples
// the very function that calls it: the sample is taken at e = FAR, and the
// first thing `corridor` does is hand back ground untouched past REACH. The
// recursion is two deep and stops on arithmetic, not on a flag.
const GRADE={
 node:24,            // the design lattice, metres: two nodes to a chunk, so every chunk edge lands on one
 taps:4,sigma:1.7,   // the low pass over it: a Gaussian 41 m wide, cut off at 2.4 of those - and the
                     // CUT-OFF is a performance number, not an aesthetic one. Every node of this lattice
                     // is one more evaluation of the natural ground, and a chunk needs them over its own
                     // 48 m PLUS the kernel's reach either side, so the halo is most of the work. At six
                     // taps a chunk landing on cold ground cost 103 extra ground samples on top of the
                     // 169 its mesh takes (+20% of a streamed chunk, counted - tools/freshstart.mjs reads
                     // that cost as the black screen before the game starts, because finding a place to
                     // begin streams ninety scattered chunks and each one pays a fresh halo). Four taps
                     // is 169 nodes a cold chunk against 289, for a kernel that is 41 m wide instead of
                     // 48 and removes the same 48-150 m band the earthworks exist to take out.
 steep:[.055,.15],   // natural grade (over 48 m) where cutting starts, and where it is total
 // carriageway, kerb and footway: the built platform, all at the road's level. DERIVED from the
 // carriageway, because it is the carriageway plus the 0.25 m kerb stone and the 4.28 m footway behind
 // it (city/terrain.js kerb and footway) and a widening that left this behind would bench 11.2 m of
 // level ground either side of a road 19.8 m wide - the outer 4.3 m of the tarmac itself riding the
 // hillside while the middle of it was level. 4.6 rather than 4.53 keeps this at exactly the 11.2 it
 // has always been at the old 6.6 m carriageway; tools/cutfill.mjs asserts it against terrain.js's own
 // kerb and footway, so the 7 cm of slack cannot quietly grow.
 get platform(){return ROAD_EDGE+4.6},
 toe:[5,4,2.5],      // the slope beyond it: this long, plus this much more, over this depth of earthwork
 ditch:[.26,1.3,3.2],// drainage at the toe of a cut: how deep, how far past the platform, half width
 deep:3.6,           // earthworks saturate here: past this the face is a retaining wall, not a slope
 // A ROAD HAS A MAXIMUM GRADE. The design surface above is a 41 m low pass of the land, and a low pass
 // does not do this job: it takes the wiggles out of a hillside and leaves the hillside, so a street laid
 // on a sustained 45% slope came out at 45%. Measured on the shipped build: 162 road samples on seed 413
 // steeper than 40% over 2 m, the worst of them 536% - which is not a gradient, it is a cliff crossing
 // the carriageway, and it is what Robert photographed as "the road is raised high above the ground".
 //
 // WHAT FOLLOWED HERE WAS A DESIGN, WRITTEN IN THE PRESENT TENSE, THAT NOTHING IMPLEMENTS. It said
 // "what caps a sustained grade is a Lipschitz cap, not a blur: the design height is replaced by the
 // lowest cone of slope `grade` that still covers it, then by the highest that still fits under it...
 // its reach is `span` nodes". GRADE has no `grade` and no `span`, no file in city/ has the code, and
 // the comment arrived (135d712) with a commit that only added a tuning knob. Anyone reading this
 // file was told a mechanism was protecting them that was not there.
 //
 // I BUILT IT TO FIND OUT, AND IT CHANGES NOTHING. Closing then opening the design field with a cone
 // of 0.35 over a 72 m span, measured on seed 413: 1,705 lattice nodes capped, **0 of them moved**.
 // The 41 m Gaussian above has already brought the design surface under 0.35 everywhere, so the cap
 // this comment promised would be an identity with a cost, on the hottest path in the game. Do not
 // write it again.
 //
 // THE STEEPNESS IS REAL AND IT ENTERS LATER. Over a 3.6 km box, 165,467 road samples 2 m apart: 634
 // steeper than 40%, 298 steeper than 60% (where a pickup at full throttle stops moving) and 95
 // steeper than 1 in 1, worst 320% at -666,-1788. Walked across that road, the ground is level over
 // the middle 8 m of a 19.8 m carriageway and climbing on both outer lanes - the road is in a cut at
 // 3.0 m with the mountain beside it at 60 m. `platform` is ROAD_EDGE+4.6 and should be level right
 // across; it is not held there because `deep` below saturates the earthworks at 3.6 m, so a 57 m
 // cut cannot keep its own platform flat. That is where a fix belongs, and it is a change to every
 // deep cut in the world, so it wants its own measurement rather than a line added in passing.
}
const FAR=1e4         // an `e` past every road fade: `under` at this is the ground with no road on it
// nothing is graded further out than this: ROAD_EDGE + 13.6, which was 20.2 m on the 13.2 m
// carriageway and is 23.5 m on the 19.8 m one. It has to stay under the 24 m from a road to the middle
// of its block, or the corridors of two facing roads meet in there and the whole city is benched flat -
// which is what caps the carriageway's half width at 10.4 m. GEOGRAPHY.md records the measurement.
export const REACH=GRADE.platform+GRADE.toe[0]+GRADE.toe[1]
// ...and the platform itself, for city/terrain.js, which fades its off-road detail and its water-mask
// bench over exactly this band - from the back of the built street section to the far toe of the
// earthworks. Two files used to disagree about how wide a road is (GEOGRAPHY.md, "Street level"): the
// earthworks held 11.2 m of platform while terrain.js let go at the 6.6 m kerb, so the footway rode the
// hillside while the tarmac beside it was level. One number, declared here, read there.
export const PLATFORM=GRADE.platform
const clamp01=t=>t<0?0:t>1?1:t
// the kernel, normalised once (exp(-a^2/2s^2) out to +-taps nodes)
const KERN=(()=>{
 const k=[];let s=0
 for(let a=-GRADE.taps;a<=GRADE.taps;a++){const w=Math.exp(-a*a/(2*GRADE.sigma*GRADE.sigma));k.push(w);s+=w}
 return k.map(w=>w/s)
})()
// terrain.js hands the ground over (useGround), the way it already does for breakwater.js - and this is a
// `var` with no initialiser rather than a `let`, deliberately. This file, world.js and terrain.js are a
// cycle (alignment -> world -> terrain -> alignment), so when something imports THIS file first - and
// tools/alignment.mjs does - terrain.js's body runs, and calls useGround, before execution ever reaches
// this line. A `let` is in its temporal dead zone then and the whole game dies on the import with
// "Cannot access 'natural' before initialization"; a `var` is hoisted, and with no initialiser there is
// nothing here to overwrite what was handed over. AUDIT.md records the same trap in curb.js/roads.js.
var natural
export function useGround(fn){natural=fn}
const keep=(map,cap)=>{if(map.size>cap)map.clear()}
// N at a lattice node
function natAt(m,seed,ni,nj){
 const key=K(ni,nj);let v=m.nodes.get(key)
 if(v===undefined){v=natural(seed,ni*GRADE.node,nj*GRADE.node);keep(m.nodes,160000);m.nodes.set(key,v)}
 return v
}
// how steep the natural ground is at a node, 0..1 - measured over two nodes (48 m), which is the scale a
// road is laid out at, not the scale it is paved at
function steepAt(m,seed,ni,nj){
 const key=K(ni,nj);let v=m.steep.get(key)
 if(v===undefined){
  const g=Math.hypot(natAt(m,seed,ni+1,nj)-natAt(m,seed,ni-1,nj),natAt(m,seed,ni,nj+1)-natAt(m,seed,ni,nj-1))/(2*GRADE.node)
  const t=clamp01((g-GRADE.steep[0])/(GRADE.steep[1]-GRADE.steep[0]))
  v=t*t*(3-2*t);keep(m.steep,160000);m.steep.set(key,v)
 }
 return v
}
// the kernel along x, then along y: separable, so 13+13 reads a node instead of 169
function rowAt(m,seed,ni,nj){
 const key=K(ni,nj);let v=m.rows.get(key)
 if(v===undefined){
  let h=0,g=0
  for(let a=-GRADE.taps;a<=GRADE.taps;a++){const w=KERN[a+GRADE.taps];h+=w*natAt(m,seed,ni+a,nj);g+=w*steepAt(m,seed,ni+a,nj)}
  v=[h,g];keep(m.rows,120000);m.rows.set(key,v)
 }
 return v
}
function fieldAt(m,seed,ni,nj){
 const key=K(ni,nj);let v=m.fields.get(key)
 if(v===undefined){
  let h=0,g=0
  for(let b=-GRADE.taps;b<=GRADE.taps;b++){const w=KERN[b+GRADE.taps],r=rowAt(m,seed,ni,nj+b);h+=w*r[0];g+=w*r[1]}
  v=[h,g];keep(m.fields,120000);m.fields.set(key,v)
 }
 return v
}
// D and G are read through a cubic B-spline over the lattice, which is C2 - the ground's rate of climb
// never steps, so game.js's launch rule has nothing to fire on. One cached tile a chunk holds the 5 x 5
// nodes every point in that chunk can ask for, so a sample is one map lookup and then arithmetic.
function tile(m,seed,ci,cj){
 const key=K(ci,cj);let t=m.tiles.get(key)
 if(t===undefined){
  t=new Float32Array(75)
  for(let b=0;b<5;b++)for(let a=0;a<5;a++){
   const ni=2*ci-1+a,nj=2*cj-1+b,f=fieldAt(m,seed,ni,nj),k=(b*5+a)*3
   t[k]=natAt(m,seed,ni,nj);t[k+1]=f[0];t[k+2]=f[1]
  }
  if(m.tiles.size>2400)m.tiles.clear()
  m.tiles.set(key,t)
 }
 return t
}
// (the uniform cubic B-spline basis, written as B1 and its mirror so the two halves cannot drift apart)
const spline=t=>{const s=1-t;return [s*s*s/6,(4-6*t*t+3*t*t*t)/6,(4-6*s*s+3*s*s*s)/6,t*t*t/6]}
// How far the design surface sits above the land, and how much of that to use: [lift, 0..1].
//
// Both halves of the lift come off the SAME lattice - the raw nodes read back through the spline, and the
// nodes with a 48 m Gaussian over them - so the difference is a clean band pass of the natural ground
// between about 48 m and 150 m, and nothing else. It does not matter whether the point being graded is on
// the carriageway or out on the verge, which it would if the lift were measured against the ground at the
// point: `under` puts the off-road detail and the coast roll on one and not the other, and measuring
// against it lifted every road beside a lake by half a metre for no geographical reason at all.
// Returns [lift, 0..1 how much of it to use].
function designAt(m,seed,x,y){
 const S=GRADE.node,ci=Math.floor(x/(2*S)),cj=Math.floor(y/(2*S)),T=tile(m,seed,ci,cj)
 const n=Math.floor(x/S),p=Math.floor(y/S)
 const wx=spline(x/S-n),wy=spline(y/S-p),a0=n-2*ci,b0=p-2*cj
 let r=0,h=0,g=0
 for(let b=0;b<4;b++){
  const wb=wy[b],row=(b0+b)*5
  for(let a=0;a<4;a++){const w=wb*wx[a],k=(row+a0+a)*3;r+=w*T[k];h+=w*T[k+1];g+=w*T[k+2]}
 }
 return [h-r,g]
}
// The whole earthwork at a point: `base` is the natural ground there, `e` how far it is from the nearest
// road's centre line. Everything in here is continuous in x and y, including where cut becomes fill:
// d*w(|d|) has the same spatial gradient from either side at d = 0, because w's dependence on |d| is
// multiplied by a d that is zero there.
export function corridor(seed,x,y,e,dry,base){
 if(!(e<REACH)||!natural)return base
 // NOTHING IS BUILT ON A FORESHORE. `dry` is terrain.js's own shore mask - 0 inside a chunk with water in
 // it, 1 once the land is clear of it - and without this gate the fill reached out over the bay and the
 // lakes and stood 1.12 m of embankment up through the water at 95 of 3662 water samples on seed 413.
 // Scaled so the earthworks are fully themselves once the shore is half risen, not only at the far end.
 const lay=clamp01(dry*2),wet=lay*lay*(3-2*lay)
 if(!wet)return base
 const m=data(seed),[lift,G]=designAt(m,seed,x,y)
 // past `deep` an earthwork stops growing: a face that steep is held by a wall, not by a slope
 //
 // THE ROAD-LEVELLING KNOB (tune.js) scales the earthwork, which is most of what "how flat is this
 // road laid" means: at 0 nothing is cut or filled and a street follows the land it crosses, at 2
 // it is cut and filled twice as hard. It goes INSIDE the tanh, so the saturation still applies -
 // turning it up cannot build a face steeper than earth stands at, it only reaches that sooner.
 // (The knob also scales the water-mask bench in terrain.js, which is the other, smaller half:
 //  0.278 m at its worst against metres here.)
 const d=GRADE.deep*Math.tanh(wet*G*lift*TUNE.roadFlat/GRADE.deep),a=Math.abs(d)
 // (no early-out on a small `d`: it would be a micrometre of step in the ground, which is nothing a
 //  player could meet - and a file whose whole argument is that every term is continuous should not
 //  have one term in it that is not, however small, because the next person will copy the shape of it)
 // the slope out from the platform: longer the deeper the earthwork, and tangent to both the platform
 // and the natural ground it lands on, so neither edge is a seam
 const L=GRADE.toe[0]+GRADE.toe[1]*Math.tanh(a/GRADE.toe[2])
 const t=clamp01((e-GRADE.platform)/L),w=1-t*t*(3-2*t)
 // and a drainage channel at the toe of a cut, which an embankment has no use for. Compact support, so
 // it is exactly zero before REACH rather than nearly zero: a hair's step in the ground is still a step.
 const [dz,dout,dw]=GRADE.ditch,cut=Math.max(0,-d)
 const u=(e-GRADE.platform-dout)/dw,q=u>-1&&u<1?1-u*u:0
 return base+d*w-dz*Math.tanh(cut/1.2)*q*q
}
// What the earthwork is doing at a point, for checks and for whatever ends up placing retaining walls and
// ditch furniture: metres of fill (positive) or cut (negative), the face's gradient, and whether that face
// is steeper than tipped earth will stand at - which is where a wall belongs.
export function earthwork(seed,x,y,e,dry=1){
 if(!(e<REACH)||!natural)return {d:0,face:0,wall:false}
 const lay=clamp01(dry*2),wet=lay*lay*(3-2*lay)
 const m=data(seed),[lift,G]=designAt(m,seed,x,y)
 const d=GRADE.deep*Math.tanh(wet*G*lift/GRADE.deep),a=Math.abs(d)
 const L=GRADE.toe[0]+GRADE.toe[1]*Math.tanh(a/GRADE.toe[2])
 const face=1.5*a/L
 return {d,face,wall:face>.8}
}
