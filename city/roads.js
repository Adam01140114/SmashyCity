// Stacked roads (PLAN-ROADS.md R1): drivable decks up in the air - elevated expressways through the cities and high
// bridges across the oceans - with real ground underneath: you drive on top, or underneath, and they're different
// places (cross streets pass under the expressway, boats sail under the bridges).
//
// A deck is an item {type:'span', ax:'y'|'x', a0, a1}: a flat road surface whose height (ABSOLUTE - terrain.js
// metres, not above the ground under it) runs from a0 at its low-coordinate end to a1 at the other, along ax.
// game.js gives every car and walker a floor (the highest deck surface at or just under it - deckFloor); the
// physics lands on that floor instead of the ground. Guards are solid blocks with a bottom (z0): a deck's railings,
// up at the deck's level, so things under the deck pass beneath them. o.g is the ground under the item's middle
// (models draw heights above it; third.js stands it there - the same ground() - so the absolute heights come out).
import {bearing,boulevard,closed} from './network.js'
import {switchOf} from './tune.js'
import {preserve} from './outdoors.js'
import {skyway} from './skyway.js'
import {bypass,mix,skyBlock} from './region.js'
import {B,mod,biomeAt,zone,ocean,OC,OCEAN,landmark} from './world.js'
import {ground,TERRAIN} from './terrain.js'
import {coastChunk,soundChunk,bwOverlay} from './breakwater.js'
import * as heights from './hills.js'
import * as northCoast from './scenic.js'
import {valley} from './earth.js'
import {inPass} from './pass.js'
import {west} from './living.js'
const W=15,CLEAR=5.8,RAMP0=8
// A RUN MAY ONLY DECLARE GROUND IT ACTUALLY BUILDS ON.
//
// `world.js build()` hands six hand-authored chunk ranges to their own builder - the Heights
// (hills.js), the north coast (scenic.js), the valley and the Divide (earth.js), Cedar Pass
// (pass.js), the West End (living.js), the ridge preserve (outdoors.js) - and RETURNS before
// roadsIn() is ever reached. Nothing in those chunks builds a piece of expressway deck, a pier or a
// railing, however much a run declares that it covers them.
//
// So a run that walks into one declares a deck nobody builds, and the deck simply STOPS at the
// boundary - measured at eleven to twenty-three metres in the air, with the painted road carrying on
// at ground level underneath it. Seed 413's east-west run along row 67 ran out over Kestrel Canyon
// at 22.97 m; seed 2024's column 22 ended 11.20 m up with Fernwood next. GEOMETRICALLY THAT IS THE
// SAME FAULT AS THE CANYON BRIDGE Robert fell through: deckFloor() will only put a car on a deck
// within `step` of where the car already is, so a step bigger than that is not a bump, it is a hole.
//
// WHY THE RUN STOPS RATHER THAN THE REGION CARRYING IT ON. These regions are hand-authored on
// purpose: they lay their own roads, their own ground and their own content, and roadsIn() clears a
// 19 m corridor through whatever stood in it. Pushing a deck through one means editing six other
// files to make each region cooperate, and the result would be an expressway ploughing through the
// Heron Summit coast road. The run has territory of its own and it ends at the edge of it - which is
// what `city()` was ALREADY doing for the two chunk kinds it knew build no roads, `coastChunk` and
// `soundChunk`. This completes that list rather than inventing a rule.
//
// AND IT HAS TO BE DECIDED HERE, in the answer, not where the decks are placed. A dozen things ask
// expressway()/expresswayEW() where the highway is - the streets that leave room for it, the traffic
// that drives it, the nav graph, the earthworks under its ramps. Shortening the run at the answer
// means every one of them agrees the highway stops there; shortening it at the deck would leave a
// city with a hole where a highway used to be. (That is the same reasoning the `switchOf('overpass')`
// gate below is built on, in as many words.)
//
// Nothing else is needed to bring the deck down: `roadsIn()` already ramps a run's two ends to
// `ground(...)+.04` inside the end chunk, and those ends have always met the road. Shortening the
// run turns an abutment in mid-air into one of those.
// (exported so a check can ask the one definition rather than keep a second copy of the list)
export const authored=(seed,i,j)=>heights.inside(i,j)||northCoast.north(i,j)||valley(i,j)||inPass(i,j)
 ||west(i,j)||preserve(seed,i,j)
// (no pier stands in the water: the deck spans the bay's channel, a canal, a river - boats pass under it)
const WET=new Set(['Bluewater Bay','Grand canal','Canal town','River','Frozen river','Lava river','Chocolate river'])
// Expressways: a chunk column (i = 4 mod 18) through the cities, two chunks clear of any other biome or the sea;
// ramps down to the streets at both ends, on/off ramps every six chunks, a green sign every four.
const runs=new Map
// (not over a lake or an airport either: its corridor's cleared, and they lost their docks, their terminal and tower)
function city(seed,i,j){if(biomeAt(seed,i,j)!=='city'||coastChunk(i,j)||soundChunk(i,j))return false;const z=zone(seed,i,j);return z!=='Open ocean'&&z!=='Lake'&&z!=='Airport'}
// THE ELEVATED HIGHWAY, AT ITS SOURCE. Robert: "get rid of the hgihway overpasses i change my mind i
// dont want them. or ya know what leave the code since we have it but make it a checkbox in the
// dveloper menu that i can check/uncheck."
//
// Gated HERE rather than where the decks are placed, because a dozen things ask these two functions
// where the highway is - the streets that leave room for it, the traffic that drives it, the nav
// graph, the earthworks under its ramps. Switching it off at the answer means every one of them
// agrees it was never built; switching it off at the deck leaves a city with a hole where a highway
// used to be. (Water crossings are not this: bridgeRow still builds them, or roads would simply stop
// at the river.)
export function expressway(seed,i,j){
 if(!switchOf('overpass'))return null
 if(mod(i,18)!==4)return null
 // (`!authored`: the chunk itself must be one that roadsIn() will be called for. It is a separate
 //  term from `city()` and not folded into it on purpose - `city()` is asked of k-2 and k+2 as
 //  well, which is the corridor's two chunks of CLEARANCE from another biome or the sea, and a
 //  region needs no clearance: the deck ramps to grade 8 m inside its own last chunk, so the
 //  chunk beyond it is never touched. Folding it in instead cost two further chunks at every
 //  boundary and deleted runs that were only short because of it.)
 const ok=k=>city(seed,i,k)&&city(seed,i,k-2)&&city(seed,i,k+2)&&!authored(seed,i,k)
 if(!ok(j))return null
 // (its ends: walk up and down the column to where it stops - cached per run)
 const key=seed+':'+i+':'+j;if(runs.has(key))return runs.get(key)
 let j0=j,j1=j;while(ok(j0-1)&&j-j0<400)j0--;while(ok(j1+1)&&j1-j<400)j1++
 if(j1-j0<3){for(let k=j0;k<=j1;k++)runs.set(seed+':'+i+':'+k,null);return null}
 const r={i,j0,j1};for(let k=j0;k<=j1;k++)runs.set(seed+':'+i+':'+k,r)
 if(runs.size>20000)runs.clear()
 return r
}
// (not within two chunks of a row an east-west expressway could cross on: its connectors are there instead)
const inter=(r,j)=>mod(j,6)===3&&j>=r.j0+2&&j<=r.j1-2&&![-2,-1,0,1,2].some(d=>mod(j+d,18)===13)
// ... and east-west ones along chunk rows (j = 13 mod 18), up a level (6.6 m higher) where they cross a north-south
// one - the decks stack, the lower one passing under
const rowRuns=new Map
export function expresswayEW(seed,i,j){
 if(!switchOf('overpass'))return null
 if(mod(j,18)!==13)return null
 const ok=k=>city(seed,k,j)&&city(seed,k-2,j)&&city(seed,k+2,j)&&!authored(seed,k,j)
 if(!ok(i))return null
 const key=seed+':'+i+':'+j;if(rowRuns.has(key))return rowRuns.get(key)
 let i0=i,i1=i;while(ok(i0-1)&&i-i0<400)i0--;while(ok(i1+1)&&i1-i<400)i1++
 if(i1-i0<3){for(let k=i0;k<=i1;k++)rowRuns.set(seed+':'+k+':'+j,null);return null}
 const r={j,i0,i1};for(let k=i0;k<=i1;k++)rowRuns.set(seed+':'+k+':'+j,r)
 if(rowRuns.size>20000)rowRuns.clear()
 return r
}
// (a chunk where the two cross. The upper deck used to be lifted a flat 6.6 m at the two chunk edges either
//  side of one, which is a 6.6 m step put into the road over 48 m - 13.8% up and 13.8% straight back down,
//  a hump rather than an overpass. The lift is a floor under the grade line now - ewLine - so the climb over
//  the crossing is spread along as much of the corridor as the line needs.)
const crossing=(seed,i,j)=>mod(i,18)===4&&mod(j,18)===13&&!!expressway(seed,i,j)&&!!expresswayEW(seed,i,j)
// the ocean bridges: across the middle row of every ocean, shore to shore
//
// SHORE TO SHORE MEANS THE SHORE THAT IS THERE. The two ends used to be the ocean cell's own edges,
// 6.6 m in - a number, not a coastline. Where a hand-authored region takes the first chunks of the
// row (see `authored` at the top of this file) there is no water there and nothing builds a deck
// there either, so the crossing began in the middle of the ocean: on seed 4242 the row-27 bridge
// declared itself from x=6.6, but chunks 0..5 are Heron Summit, dry land 23 to 64 m up, and the
// westernmost deck anyone actually built ended 15.41 m above the water at the region's edge.
//
// Walking each end in to the first chunk that builds puts the abutment on the real shore, and
// `span()` needs no help after that: it takes its two shore heights from `ground()` AT x0 and x1, so
// an end moved to the water's edge starts at the water's edge. Cached per row, so both chunks either
// side of every joint read one answer and neither asks the other anything.
//
// THIS TRIMS THE TWO ENDS AND NOT THE MIDDLE, which is a real limit and not an oversight to find
// later. A region sitting in the MIDDLE of an ocean row would still be spanned, and the deck would
// still stop at its edge; carrying that properly means two crossings on one row, two pairs of shore
// heights and two sets of piers, which is a different piece of work. It does not arise: no ocean row
// in the four-seed sweep has an authored chunk anywhere along it, ends or middle. That is not an
// assumption either - tools/runedge.mjs walks EVERY chunk from x0 to x1 of every crossing, not just
// the two ends, so the day a region lands in the middle of one the check says so by name.
const rowSpans=new Map
export function bridgeRow(seed,i,j){
 const oi=Math.floor(i/OC),oj=Math.floor(j/OC)
 if(mod(j,OC)!==9||!ocean(seed,oi,oj))return null
 const key=seed+':'+oi+':'+j
 let r=rowSpans.get(key)
 if(r===undefined){
  let a=oi*OC,b=(oi+1)*OC-1
  while(a<=b&&authored(seed,a,j))a++
  while(b>=a&&authored(seed,b,j))b--
  const E=TERRAIN.roadEdge
  const x0=Math.max(oi*OCEAN+E,a*B),x1=Math.min((oi+1)*OCEAN-E,(b+1)*B)
  r=a>b||x1-x0<B?null:{oi,oj,x0,x1,y:j*B+24}
  if(rowSpans.size>4000)rowSpans.clear()
  rowSpans.set(key,r)
 }
 return r
}
// ---- The surveyed grade line (GEOGRAPHY.md, "highway": broad, sweeping, very smooth) ---------------------------
//
// A motorway is SURVEYED, not draped. The surveyor lays a grade line that stays clear of the ground, holds
// its gradient inside a budget and changes it only on long vertical curves; the earthworks then make the
// ground fit the line - an embankment across a dip, a cutting through a rise. This deck used to be the
// opposite of that: its height at every chunk edge was `ground + CLEAR`, a tarpaulin thrown over the
// terrain. Measured over five seeds and every expressway in a 112 x 112 chunk window, that gave 320 chunk
// nodes steeper than 20% - the worst a 127 m drop over a single 48 m chunk - and, because a deck is one
// straight piece per chunk, a CHANGE of gradient at every 48 m joint, the worst of them 260 percentage
// points. A car on a deck never leaves the ground (game.js returns early for `a.deck`), so that joint does
// not throw it: it snaps the car's pitch instead, which is the same defect wearing a quieter costume.
//
// The grade line is the lowest smooth line inside a corridor: never under `ground + DUCK` (buried, and the
// cross streets under it become a wall) and never over `ground + FILL` (an expressway is not a cable car).
// That is the obstacle problem, and its answer is a taut string - relax each node toward the mean of its
// neighbours, then push it back inside the corridor, and repeat. It settles into straight runs of constant
// gradient that bend only where the ground forces them to, which is what a grade line IS.
//
// DETERMINISM, which is the thing that makes this safe at a chunk boundary: the relaxation runs ONCE for a
// whole run, end to end, and is cached on the seed and the run's own start - so both chunks either side of
// a joint read the same array, and neither asks the other anything. `expressway()` already walks the whole
// column to find its ends, so the run is the natural place for this to live.
//
// Where an on/off ramp leaves the deck it has 40 m to reach the street, so those nodes are held in a narrow
// box round the old design height and the ramps come out at the gradient they always had. Both ends of the
// run are pinned outright, for the same reason. Between them the line is free, which is where the long
// sweeps come from.
const DUCK=4.6, ROUND=.6, FILL=23, SWING=.8, STACK=6.6, LIFT=6
// lo/hi: the corridor. lo2: how far below `lo` the final rounding may dip to put a vertical curve over a
// crest (a crest is where the line is sitting ON the ground, so without this the rounding has nowhere to go).
function taut(lo,hi,lo2){
 const n=lo.length,p=new Float64Array(n)
 for(let k=0;k<n;k++)p[k]=lo[k]
 // Over-relaxed, so a long run converges in passes proportional to its length and not to its square, and
 // always swept from the run's own start - the sweep order is part of what makes the answer reproducible.
 const W=1.85, ITER=Math.min(1600,8*n+120)
 for(let it=0;it<ITER;it++){
  let moved=0
  for(let k=1;k<n-1;k++){
   const v=Math.min(hi[k],Math.max(lo[k],p[k]+W*((p[k-1]+p[k+1])/2-p[k])))
   const d=Math.abs(v-p[k]);if(d>moved)moved=d
   p[k]=v
  }
  if(moved<1e-5)break
 }
 // the vertical curves: a short three-point smoothing that may drop to lo2 but never below it
 for(let it=0;it<8;it++){
  const q=Float64Array.from(p)
  for(let k=1;k<n-1;k++)p[k]=Math.min(hi[k],Math.max(lo2[k],.25*q[k-1]+.5*q[k]+.25*q[k+1]))
 }
 return p
}
// one run's grade line: `at(k)` the ground at node k, `held(k)` whether a ramp or an end holds that node,
// `peak(k)` the HIGHEST ground a piece of deck ending at node k has to pass over.
//
// That last one is why the corridor is not simply the ground at the nodes. A deck is one straight piece per
// chunk, so what has to clear the ground is the CHORD, and a rise between two chunk edges is invisible to a
// constraint that only looks at the edges. On the old draped deck that buried the tarmac 1.68 m into a hill
// at the worst place in five seeds, with no sign of it at either end of the piece. Both nodes of a piece are
// held above the highest ground anywhere along it, which is sufficient because the chord of a straight line
// is never lower than its lower end.
function line(seed,k0,k1,at,held,peak){
 const n=k1-k0+1,lo=new Float64Array(n),hi=new Float64Array(n),lo2=new Float64Array(n)
 for(let k=0;k<n;k++){
  // the node's own ground sets how high the line may ride (FILL, an embankment); the highest ground the
  // piece has to cross sets how low it may sit, up to LIFT. Past LIFT the rise is a hill rather than a
  // hump, the deck climbs it like any other road, and lifting the line to the summit would put a 100 m
  // viaduct over the valley beside it - which is what measuring an uncapped version showed.
  const g=at(k0+k),t=peak?Math.min(peak(k0+k),g+LIFT):g
  lo[k]=t+DUCK+ROUND;hi[k]=Math.max(lo[k],g+FILL);lo2[k]=t+DUCK
  if(held(k0+k)){
   lo[k]=Math.max(lo[k],g+CLEAR-SWING);hi[k]=Math.max(lo[k],Math.min(hi[k],g+CLEAR+SWING));lo2[k]=lo[k]
  }
 }
 // the ends come down to the streets in the ramp chunk beyond them, so they are the one thing not free
 for(const k of [0,n-1]){const v=Math.max(at(k0+k)+CLEAR,lo[k]);lo[k]=hi[k]=lo2[k]=v}
 return taut(lo,hi,lo2)
}
// the north-south expressway's grade line, one height per chunk edge from j0+1 (the top of the south ramp)
// to j1 (the top of the north one)
const nsLines=new Map
function nsLine(seed,r){
 const key=seed+':'+r.i+':'+r.j0
 let L=nsLines.get(key)
 if(!L){
  const cx=r.i*B+24
  const peak=k=>{let m=-Infinity;for(let d=-B;d<=B;d+=8){const h=ground(seed,cx,k*B+d);if(h>m)m=h}return m}
  L=line(seed,r.j0+1,r.j1,k=>ground(seed,cx,k*B),k=>inter(r,k)||inter(r,k-1),peak)
  if(nsLines.size>4000)nsLines.clear()
  nsLines.set(key,L)
 }
 return L
}
// the expressway's deck height at the chunk edge y = j*B
const edge=(seed,r,j)=>nsLine(seed,r)[Math.min(r.j1,Math.max(r.j0+1,j))-(r.j0+1)]
// ...and the east-west one's, along chunk edges x = i*B. Where it crosses a north-south expressway it has to
// pass over the deck it crosses, not over the ground: its corridor's floor is lifted to the lower deck's own
// height plus STACK there. The lower line is worked out without reference to this one, so there is no cycle.
const ewLines=new Map
function ewLine(seed,r){
 const key=seed+':'+r.j+':'+r.i0
 let L=ewLines.get(key)
 if(!L){
  const cy=r.j*B+24
  const base=k=>{
   let g=ground(seed,k*B,cy)
   for(const e of [k,k-1])if(crossing(seed,e,r.j)){
    const q=expressway(seed,e,r.j),mid=(edge(seed,q,r.j)+edge(seed,q,r.j+1))/2
    g=Math.max(g,mid+STACK-CLEAR)
   }
   return g
  }
  const peak=k=>{let m=base(k);for(let d=-B;d<=B;d+=8){const h=ground(seed,k*B+d,cy);if(h>m)m=h}return m}
  L=line(seed,r.i0+1,r.i1,base,k=>crossing(seed,k,r.j)||crossing(seed,k-1,r.j),peak)
  if(ewLines.size>4000)ewLines.clear()
  ewLines.set(key,L)
 }
 return L
}
const edgeEW=(seed,r,i)=>ewLine(seed,r)[Math.min(r.i1,Math.max(r.i0+1,i))-(r.i0+1)]
// a connector of the interchange at crossing chunk (i, jc): side 1 from the upper deck's north edge down north to the
// lower deck's east side (merging at y = (jc+1)B + 38); side -1 from its south edge down south to the west side
// (merging at (jc-1)B + 10). H(y): its height along it
function connector(seed,i,jc,side){
 const cx=i*B+24,cy=jc*B+24,x=cx+side*11.25,u=x-i*B
 const re=expresswayEW(seed,i,jc),r=expressway(seed,i,jc)
 const E=e=>edgeEW(seed,re,e),top=E(i)+(E(i+1)-E(i))*u/48
 const ns=(k,v)=>edge(seed,r,k)+(edge(seed,r,k+1)-edge(seed,r,k))*v/48
 const ya=side>0?cy+7.5:cy-7.5,yb=side>0?(jc+1)*B+38:(jc-1)*B+10,T=side>0?ns(jc+1,38):ns(jc-1,10)
 return {H:yy=>top+(T-top)*(yy-ya)/(yb-ya)}
}
// The bridge's height along x. It climbs off each shore to GIRDER metres over the water, and the two corners
// where the climb meets the shore and the level middle are rounded into real vertical curves rather than left
// as the kinks a plain `min` of three planes gives: a smooth minimum, so the gradient is continuous along the
// whole crossing. The climb is gentler than it was (8.5% was a hill, not a motorway bridge), which also makes
// it longer - 864 m of ocean leaves room for it.
const GIRDER=15.5, CLIMB=.065, VCURVE=1.6
// (the usual polynomial smooth minimum: exactly min(a,b) once they are VCURVE apart, and C1 everywhere)
const softMin=(a,b,k)=>{const t=Math.min(1,Math.max(0,.5+(b-a)/(2*k)));return a*t+b*(1-t)-k*t*(1-t)}
function span(seed,br,x){
 const gw=ground(seed,br.x0,br.y),ge=ground(seed,br.x1,br.y)
 const climb=softMin(gw+CLIMB*(x-br.x0),ge+CLIMB*(br.x1-x),VCURVE)
 return softMin(climb,GIRDER+Math.min(gw,ge),VCURVE)
}
// a deck's surface (absolute) at a point on it
export const deckAt=(o,x,y)=>o.a0+(o.a1-o.a0)*Math.min(1,Math.max(0,o.ax==='x'?(x-o.x)/o.w+.5:(y-o.y)/o.l+.5))
// the floor under a body (cars, walkers): the highest deck surface at most `step` above it (z: height above the
// ground G), as a height above the ground - 0 when it's on no deck. Also its slope, for how a car sits on it.
export function deckFloor(near,a,G,step=.7){
 let f=-Infinity,deck=null;const z=a.z||0
 // INSIDE A BUILDING THE GROUND IS 600 M AWAY. An inside's floors are decks, hundreds of metres under
 // the street (inside.js), so "no deck under you" there does not mean the ground - it means a hole in
 // a floor, over a stairwell or a lift shaft. Fall through one with the ordinary rule and you are not
 // falling at all: you snap to z=0, which is the pavement, inside the building you were standing in.
 // So inside, look much further down for what you are over, and when there is nothing, stand on this
 // storey's own floor (interiors.js then steps you back out of the shaft).
 const drop=a.inside?12:3
 for(const o of near){
  if(o.type!=='span'||o.gone||Math.abs(a.x-o.x-(o.shear||0)*(a.y-o.y)/o.l)>o.w/2||Math.abs(a.y-o.y-(o.shiftY||0)*(a.x-o.x)/o.w)>o.l/2)continue
  const s=deckAt(o,a.x,a.y)-G
  if(s<=z+step&&s>=z-drop&&s>f){f=s;deck=o}
 }
 // (no deck: the ground - unless it's one of the decks in the ground's place, an inside's floor: inside.js)
 if(!deck&&a.inside)return [a.inside.FA-G,null]
 return deck&&(f>0||deck.floor)?[f,deck]:[0,null]
}
// the decks, railings, piers, ramps and signs in chunk (i, j) (appended to what the chunk already has; whatever stood
// where they go is cleared away)
export function roadsIn(seed,i,j,b){
 if(skyBlock(seed,i,j))return skyway(seed,b)
 const run=boulevard(seed,i,j)
 if(run){
  b.merge=(j>run.start?1:0)|(j+1<run.end?2:0)
  b.fastSide=run.i===null?null:run.i===i?0:48
  // Keep travel lanes open and remove pickups on retired pavement.
  b.items=b.items.filter(o=>{
   const u=o.x-b.x,v=o.y-b.y
   const E=TERRAIN.roadEdge,F=48-E
   if(b.fastSide!=null&&Math.abs(u-b.fastSide)<E&&['ramp','cone','vehicle','deadtree'].includes(o.type))return false
   return u<E||u>F||!((b.merge&1&&v<E)||(b.merge&2&&v>F))
  })
 }
 patternsIn(seed,i,j,b);signalsIn(seed,i,j,b)
 const r=expressway(seed,i,j),br=bridgeRow(seed,i,j)
 if(!r&&!br&&!expresswayEW(seed,i,j))return
 const id=b.id,x=i*B,y=j*B,items=[];let n=0
 const put=o=>{o.id=id+'/r'+(n++);o.owner=id;items.push(o);return o}
 // a deck piece, with the ground under its middle
 const deck=(cx,cy,w,l,ax,a0,a1)=>put({type:'span',x:cx,y:cy,w,l,ax,a0,a1,g:ground(seed,cx,cy),h:Math.max(a0,a1)-ground(seed,cx,cy),block:false})
 // railings along a deck (pieces 6 m long, their bottoms up at the deck where there's room under it - else walls
 // down to the ground: a ramp's sides), and an end wall across
 const guard=(cx,cy,w,l,top,low=Infinity,ht=.95)=>{
  const g=ground(seed,cx,cy),rel=top-g,lo=low-g
  return put({type:'guard',x:cx,y:cy,w,l,g,z0:rel<4.6?0:Math.max(0,Math.min(rel-.7,lo-.5)),h:rel+ht,block:true,mat:'stone',top:rel})
 }
 if(r){
  const cx=x+24,v0=j===r.j0?RAMP0:0,v1=j===r.j1?48-RAMP0:48
  const A0=j===r.j0?ground(seed,cx,y+RAMP0)+.04:edge(seed,r,j),A1=j===r.j1?ground(seed,cx,y+48-RAMP0)+.04:edge(seed,r,j+1)
  const S=v=>A0+(A1-A0)*(v-v0)/(v1-v0)
  // clear the corridor (the interior: the cross streets at the chunk's ends stay)
  const wide=inter(r,j)||inter(r,j-1)||inter(r,j+1)
  b.items=b.items.filter(o=>!(o.y>y+7&&o.y<y+41&&Math.abs(o.x-cx)<o.w/2+(wide?17.4:9.5)))
  deck(cx,y+(v0+v1)/2,W,v1-v0,'y',A0,A1)
  b.hw={ax:'y',x:cx,a:y+v0,b:y+v1}
  // on/off ramps: the east one climbs north from the street to the deck (merging in the next chunk), the west one
  // climbs south (merging in the chunk before)
  const ramps=[]
  if(inter(r,j)){
   const e=cx+11.25,wx=cx-11.25,Ae=ground(seed,e,y+RAMP0)+.04,Aw=ground(seed,wx,y+48-RAMP0)+.04
   deck(e,y+(RAMP0+48)/2,6.5,48-RAMP0,'y',Ae,A1);ramps.push({side:1,from:RAMP0,to:48,S:v=>Ae+(A1-Ae)*(v-RAMP0)/(48-RAMP0)})
   deck(wx,y+(48-RAMP0)/2,6.5,48-RAMP0,'y',A0,Aw);ramps.push({side:-1,from:0,to:48-RAMP0,S:v=>A0+(Aw-A0)*v/(48-RAMP0)})
  }
  // (the merge lanes: alongside the deck at its height, open to it)
  const merge=[]
  // (the lane runs on 28 m; its last 8 its railing steps in to the deck's edge - a taper you merge along)
  if(inter(r,j-1)){deck(cx+11.25,y+14,6.5,28,'y',S(0),S(28));merge.push({side:1,from:0,to:20,end:28})}
  if(inter(r,j+1)){deck(cx-11.25,y+34,6.5,28,'y',S(20),S(48));merge.push({side:-1,from:28,to:48,end:20})}
  // an interchange where an east-west expressway crosses over (interchange()): its connectors come down to merge
  // here - in the chunk north of it on the east side, south of it on the west
  const link=[]
  if(crossing(seed,i,j-1)){const c=connector(seed,i,j-1,1);deck(cx+11.25,y+19,6.5,38,'y',c.H(y),c.H(y+38));deck(cx+11.25,y+43,6.5,10,'y',S(38),S(48));merge.push({side:1,from:30,to:48,end:48,link:true});link.push({side:1,from:0,to:30,H:c.H})}
  if(crossing(seed,i,j+1)){const c=connector(seed,i,j+1,-1);deck(cx-11.25,y+29,6.5,38,'y',c.H(y+10),c.H(y+48));deck(cx-11.25,y+5,6.5,10,'y',S(0),S(10));merge.push({side:-1,from:0,to:18,end:0,link:true});link.push({side:-1,from:18,to:48,H:c.H})}
  if(crossing(seed,i,j)){
   const e=connector(seed,i,j,1),wv=connector(seed,i,j,-1)
   deck(cx+11.25,y+39.75,6.5,16.5,'y',e.H(y+31.5),e.H(y+48));link.push({side:1,from:31.5,to:48,H:e.H})
   deck(cx-11.25,y+8.25,6.5,16.5,'y',wv.H(y),wv.H(y+16.5));link.push({side:-1,from:0,to:16.5,H:wv.H})
  }
  for(const q of link)for(let v=q.from;v<q.to-.01;v+=4){const e=Math.min(q.to,v+4),m=(v+e)/2;for(const x of [8.05,14.75])guard(cx+q.side*x,y+m,.4,e-v,q.H(y+m))}
  for(const q of merge)if(q.link)for(let k=0;k<4;k++){const v=q.side>0?41+k*2:7-k*2;guard(cx+q.side*(14.75-1.75*(k+1)),y+v,2.2,2,S(v))}
  for(let v=v0;v<v1-.01;v+=6){
   const len=Math.min(6,v1-v),m=v+len/2,top=S(m)
   for(const side of [-1,1]){
    const mg=merge.find(q=>q.side===side&&m>Math.min(q.from,q.end)&&m<Math.max(q.to,q.end)),rp=ramps.find(q=>q.side===side&&m>q.from&&m<q.to)
    if(mg)guard(cx+side*14.75,y+m,.5,len,top)                       // (the merge lane's outer railing)
    else if(rp){guard(cx+side*7.75,y+m,.5,len,top,rp.S(m));guard(cx+side*14.75,y+m,.5,len,rp.S(m))}
    else guard(cx+side*7.75,y+m,.5,len,top)
   }
   guard(cx,y+m,.6,len,top,top,.8)                                  // (the median)
  }
  // a merge lane's taper: four short railings stepping in from its outer edge to the deck's
  for(const q of merge)if(!q.link)for(let k=0;k<4;k++){const v=q.side>0?21+k*2:27-k*2;guard(cx+q.side*(14.75-1.75*(k+1)),y+v,2.2,2,S(v))}
  // ...AND THE NOSE AT THE END OF IT. 455 of the 460 ends tools/abutment.mjs was counting are here.
  //
  // A merge lane is 6.5 m of carriageway alongside the deck at the deck's own height, and it STOPS:
  // `q.end` is the station where the taper has finished closing it. The PAVEMENT stopped there too -
  // square, 6.5 m wide, with nothing beyond it. Measured: 9 to 17 m of air, the worst of them the
  // interchange connector at 227,721 on seeds 4242 and 2024, hanging 17.19 m up.
  //
  // IT WAS NOT A HOLE A CAR FELL THROUGH, AND SAYING SO IS THE POINT. Driven in the shipped build
  // (tools/deckdrive.mjs, seed 4242 chunk 4,14, the real car at full throttle) up the inner line at
  // x=225.5 and the outer line at x=229.5, at 28 mph and again at 70 mph: every run is stopped dead
  // by the taper's first railing at y=709 to 713, ten metres short of the end, and never leaves the
  // deck. The taper is a wall for a car. So the step the check was reporting was pavement nobody can
  // reach, not a fall - which is NOT the same fault as the mainline ends above, and this file should
  // not pretend it was.
  //
  // IT IS STILL CLOSED, AND HERE RATHER THAN IN THE CHECK. abutment.mjs already excuses an end you
  // cannot drive off - a garage's parapet - by probing 0.2 to 1.6 m BEYOND it, which is where a
  // parapet sits. A merge taper is a diagonal fence six to ten metres back up the lane, so that probe
  // walks straight past it, and widening the probe to look back along the deck would excuse a real
  // canyon abutment with a pier or a tree standing on it. The honest move is to make the geometry
  // true instead of the test looser: close the end where it ends, and the existing probe finds it
  // exactly as it finds a parapet.
  //
  // A BARRIER AND NOT A RAMP, which is the one place in this file the answer is not a ramp to grade.
  // A merge lane has no grade of its own to come down to: it runs beside the mainline, at the
  // mainline's height, over a corridor roadsIn() has just cleared for the deck, and there is nothing
  // at its far end to carry it into. What a motorway puts at the nose of a gore is a guardrail. Taken
  // off `q.end` for every merge lane, taper and interchange connector alike, so this is one rule
  // rather than a list of four - and the mainline is untouched by it: driven past this nose at 54 mph
  // after the change, 154 of 154 samples on the deck.
  for(const q of merge)guard(cx+q.side*11.25,y+q.end,6.9,.5,S(q.end))
  // piers mid-span (two columns and a cap beam), where there's room under the deck
  const mid=S(24)-ground(seed,cx,y+24)
  if(mid>4.6&&!(j===r.j0||j===r.j1)&&!WET.has(zone(seed,i,j))){
   put({type:'pier',x:cx,y:y+24,w:12,l:1.5,h:mid-.9,g:ground(seed,cx,y+24),block:false})
   for(const s of [-1,1])put({type:'col',x:cx+s*4.6,y:y+24,w:1.5,l:1.5,h:mid-.9,block:true,mat:'stone',g:ground(seed,cx+s*4.6,y+24)})
  }
  // a green sign over the deck: the next district north (on its south face) and south (on its north face)
  if(mod(j,4)===1&&j>r.j0&&j<r.j1&&!inter(r,j)&&!expresswayEW(seed,i,j)&&!crossing(seed,i,j-1)&&!crossing(seed,i,j+1)){
   const ahead=zone(seed,i+1,Math.min(r.j1,j+5)),back=zone(seed,i+1,Math.max(r.j0,j-5)),g=ground(seed,cx,y+24)
   put({type:'gantry',x:cx,y:y+24,w:16.4,l:.7,h:S(24)-g+7.2,top:S(24)-g,g,txt:[ahead,back],block:false})
  }
 }
 const re=expresswayEW(seed,i,j)
 if(re){
  // the east-west expressway: the same deck, turned (along x); no on/off ramps of its own - its ends come down to the
  // streets; over a north-south expressway it's a level up
  const cy=y+24,u0=i===re.i0?RAMP0:0,u1=i===re.i1?48-RAMP0:48
  const E=e=>edgeEW(seed,re,e)
  const A0=i===re.i0?ground(seed,x+RAMP0,cy)+.04:E(i),A1=i===re.i1?ground(seed,x+48-RAMP0,cy)+.04:E(i+1)
  const S=u=>A0+(A1-A0)*(u-u0)/(u1-u0)
  b.items=b.items.filter(o=>!(o.x>x+7&&o.x<x+41&&Math.abs(o.y-cy)<o.l/2+9.5))
  deck(x+(u0+u1)/2,cy,u1-u0,W,'x',A0,A1)
  b.hw2={ax:'x',y:cy,a:x+u0,b:x+u1}
  for(let u=u0;u<u1-.01;u+=6){
   const len=Math.min(6,u1-u),m=u+len/2,top=S(m)
   for(const side of [-1,1]){
    // (at a crossing the connectors leave from its north side east of the lower deck, its south side west of it)
    if(crossing(seed,i,j)&&(side>0?x+m>x+24+8&&x+m<x+24+14.6:x+m>x+24-14.6&&x+m<x+24-8))continue
    guard(x+m,cy+side*7.75,len,.5,top)
   }
   guard(x+m,cy,len,.6,top,top,.8)
  }
  const mid=S(24)-ground(seed,x+24,cy)
  if(mid>4.6&&i!==re.i0&&i!==re.i1&&!crossing(seed,i,j)&&!WET.has(zone(seed,i,j))){
   put({type:'pier',x:x+24,y:cy,w:1.5,l:12,h:mid-.9,g:ground(seed,x+24,cy),block:false,ax:'x'})
   for(const s of [-1,1])put({type:'col',x:x+24,y:cy+s*4.6,w:1.5,l:1.5,h:mid-.9,block:true,mat:'stone',g:ground(seed,x+24,cy+s*4.6)})
  }
 }
 if(br){
  b.items=b.items.filter(o=>!(Math.abs(o.y-br.y)<9&&o.x>=br.x0-1&&o.x<=br.x1+1))
  const a=Math.max(x,br.x0),e=Math.min(x+B,br.x1)
  b.hw={ax:'x',y:br.y,a,b:e}
  for(let u=a;u<e-.01;u+=16){
   const len=Math.min(16,e-u)
   deck(u+len/2,br.y,len,11,'x',span(seed,br,u),span(seed,br,u+len))
   for(let k=0;k<len-.01;k+=8){const l2=Math.min(8,len-k),m=u+k+l2/2;for(const s of [-1,1])guard(m,br.y+s*5.75,l2,.5,span(seed,br,m))}
  }
  const m=x+24,top=span(seed,br,m),g=ground(seed,m,br.y)
  if(m>br.x0&&m<br.x1&&top-g>4.6){
   // two towers a third of the way out from each shore, cables down to the deck; plain piers elsewhere
   const ci=mod(i,OC),tower=ci===6||ci===11
   put({type:tower?'pylon':'pier',x:m,y:br.y,w:tower?2.6:1.5,l:tower?16:10,h:tower?top-g+34:top-g-.9,top:top-g,g,block:false,ax:'x'})
   for(const s of [-1,1])put({type:'col',x:m,y:br.y+s*(tower?7.2:3.6),w:tower?2.4:1.4,l:tower?2.4:1.4,h:tower?top-g+34:top-g-.9,block:true,mat:'stone',g})
  }
 }
 b.items.push(...items)
}

// Street patterns (PLAN-ROADS.md R2), drawn into the town's ground over the grid: roundabouts at some crossroads,
// diagonal avenues cutting across the blocks (triangular lots either side), and in the suburbs curved streets -
// crescents looping in off a road and back, cul-de-sacs ending in a turning circle. Everything that stood where they
// go is cleared; the ground drawing (paintOver), what's underfoot (overAt) and the maps all know them; traffic goes
// round the roundabouts (traffic.js).
const TOWN=['Downtown','Orchards','Pine forest','The Heights','Old town','Sunset Strip']
const hh=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)>>>0
// (not the start's own blocks, the way they've always been: its first ramp, the strip)
const town=(seed,i,j)=>{if(skyBlock(seed,i,j)||mod(i,18)===4||i>=-2&&i<=1&&j>=-3&&j<=1||biomeAt(seed,i,j)!=='city')return false;const z=zone(seed,i,j);return TOWN.includes(z)&&!landmark(seed,i,j,z)}
// Offset whole diagonal families per seed. Keep the intercept constant
// along a chain so a new chunk continues the same avenue in either direction.
export function diag(seed,i,j){
 const d=bearing(seed,i,j)
 if(!d||!town(seed,i,j)||bypass(seed,i,j)||preserve(seed,i,j)||boulevard(seed,i,j)||mod(j,18)===13)return 0
 return d
}
const retired=(s,i,j)=>closed(s,i,j)||closed(s,i-1,j)
const onDiag=(seed,I,J)=>!!(bypass(seed,I,J)||bypass(seed,I-1,J)||bypass(seed,I,J-1)||bypass(seed,I-1,J-1)||diag(seed,I,J)&1||diag(seed,I-1,J-1)&1||diag(seed,I-1,J)&2||diag(seed,I,J-1)&2)
// a roundabout at the crossroads (I*B, J*B): one in ten of them in town, none where an avenue crosses
const rbs=new Map
export function roundabout(seed,I,J){
 const k=seed+':'+I+':'+J;if(rbs.has(k))return rbs.get(k)
 const ok=mod(I+J,2)===0&&hh(seed^0x70b,I,J)%5===0&&town(seed,I-1,J-1)&&town(seed,I,J-1)&&town(seed,I-1,J)&&town(seed,I,J)&&!onDiag(seed,I,J)&&!retired(seed,I,J)&&
  boulevard(seed,I,J)?.i!==I&&boulevard(seed,I,J-1)?.i!==I
 if(rbs.size>40000)rbs.clear()
 rbs.set(k,ok);return ok
}
// A curved street inside a block: -1 for none, else one of eight slots. WHICH curve is part of the
// district's character, which is the brief's "do not make every district follow one template" and section
// 24's "variation must itself be varied". Downtown, Old town and the Strip are surveyed grids and stay
// straight ON PURPOSE - a straight road is allowed, it only may not imply a flat one. The three suburbs on
// the slopes each keep a different repertoire: the Orchards loop, the Pine forest sweeps through, the
// Heights traverses its slope in two legs and gives up with a short stub where it is steepest.
//
// EIGHT SLOTS, NOT MORE, and that is a memory decision rather than an artistic one. A chunk's ground
// texture is shared by every chunk with the same key (third.js groundOf, and the paragraph about it in
// ground.js), the key carries this number, and nothing prunes that cache for an ordinary chunk - so a
// per-chunk parameter would be a per-chunk 1.8 MB canvas and a leak the length of a drive. Each slot
// therefore carries its own orientation as well as its own shape, which buys eight genuinely different
// streets per district out of the eight keys the world already paid for.
//
// The RATE is unchanged at one block in five, and that is deliberate too: an overlay street has no road
// surface of its own. terrain.js lays the crown, the roll and the wheel tracks along the 48 m grid and the
// diagonals, because `roadDistance` knows about nothing else, so these ride the OFF-road detail - measured
// at 0.234 g rms against a grid road's 0.053 at 14 m/s, and 13 cm of kink between one metre and the next
// against 2 cm. Until the height field knows where they run, more of them would make the suburbs worse to
// drive, not better. `overlayNear` below is the hook that closes that.
const SHAPES={
 Orchards:[                                      // long loops off the lane, a sweep, two short stubs
  ['loop',0,13,33,34,-1,2,6.4],['loop',1,16,36,30,3,-2,6.4],['loop',2,12,30,38,2,4,6.2],['stub',3,-2,26,6.4],
  ['loop',1,15,37,32,-3,1,6.6],['sweep',0,16,30,6,6.4],['stub',2,3,22,6.0],['loop',3,14,34,36,1,-3,6.4]],
 'Pine forest':[                                 // lanes that sweep right through the block, round the trees
  ['sweep',0,14,32,7,6.0],['sweep',1,20,34,-6,6.2],['sweep',2,16,28,9,5.8],['sweep',3,22,36,-4,6.0],
  ['knee',0,12,34,18,6.2],['loop',2,15,33,33,2,-2,6.0],['sweep',1,18,30,5,6.4],['knee',3,14,36,26,5.8]],
 'The Heights':[                                 // two legs across the slope, and stubs where it is steepest
  ['knee',0,10,34,16,6.4],['knee',1,14,38,24,6.6],['knee',2,12,36,20,6.4],['stub',0,0,21,6.0],
  ['knee',3,16,40,28,6.2],['stub',1,-3,24,6.0],['knee',2,11,33,14,6.6],['stub',3,2,19,5.8]],
}
export function crescent(seed,i,j){
 if(!town(seed,i,j)||boulevard(seed,i,j)||!SHAPES[zone(seed,i,j)]||diag(seed,i,j))return -1
 const v=hh(seed^0xc7e5,i,j);return v%5===0?(v>>>5)%8:-1
}
const rot=([u,v],k)=>{for(let n=0;n<k;n++)[u,v]=[48-v,u];return [u,v]}
const bez=(p,n)=>{const o=[];for(let k=0;k<=n;k++){const t=k/n,s=1-t;o.push([0,1].map(d=>s*s*s*p[0][d]+3*s*s*t*p[1][d]+3*s*t*t*p[2][d]+t*t*t*p[3][d]))}return o}
// two straight legs with the corner between them rounded off, which is how a street crossing a slope is
// built: a quadratic through the corner, picked up and put down on the legs themselves
const knee=(p,q,r,n=10)=>{
 const m=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
 const a=m(p,q,.45),b=m(q,r,.55),o=[p,a]
 for(let k=1;k<n;k++){const t=k/n,s=1-t;o.push([0,1].map(d=>s*s*a[d]+2*s*t*q[d]+t*t*b[d]))}
 o.push(b,r);return o
}
// one slot's street, in chunk coordinates: {pts, w, bulb}
function lane(spec){
 const [kind,side]=spec,p=spec.slice(2),w=p.at(-1),turn=q=>rot(q,side)
 if(kind==='loop'){
  const [a,b,deep,sl,sr]=p
  return {pts:bez([[a,3],[a+sl,deep],[b+sr,deep-4],[b,3]],16).map(turn),w}
 }
 if(kind==='stub'){
  const [lean,len]=p
  return {pts:[[24,3],[24+lean,len]].map(turn),w,bulb:turn([24+lean*1.4,len+4.2])}
 }
 if(kind==='sweep'){
  const [a,b,bow]=p
  return {pts:bez([[3,a],[18,a+bow],[30,b-bow],[45,b]],18).map(turn),w}
 }
 const [a,b,kx]=p
 return {pts:knee([3,a],[kx,a],[45,b]).map(turn),w}
}
// the patterns in chunk (i, j), in its own coordinates (0-48): {lines:[{pts, w, bulb}], rb:[corners]} or null
export function overlays(seed,i,j){
 if(skyBlock(seed,i,j))return null
 // (the coast south of the start: only its road, from the chunks at its ends - breakwater.js)
 if(coastChunk(i,j))return bwOverlay(seed,i,j)
 if(soundChunk(i,j))return null
 const lines=[],d=diag(seed,i,j),c=crescent(seed,i,j),rb=[]
 // A seeded pass through a three-block district. The middle bend returns
 // to the ridge, connecting at the same junction as the next section.
 const wild=zone(seed,i,j)
 if(['Dune sea','Ash plains','Snowy pines','Obsidian field'].includes(wild)){
  const n=mix(seed,Math.floor(i/3),Math.floor(j/3)),side=n&1?1:-1
  const row=mod(j,3),dir=row===1?-side:side
  if(mod(i,3)===(side>0?1:0)){
   const skew=3+(n>>>4)%7
   const pts=bez([[0,0],[skew,24],[48-skew,24],[48,48]],24)
   if(dir<0)for(const p of pts)p[0]=48-p[0]
   return {lines:[{pts,w:10.6,scenic:true,pass:true}],rb:[],sig:'|ridge'+dir+'-'+skew}
  }
 }
 const bend=bypass(seed,i,j)
 if(bend){
  const k=mix(seed,i,j)%4
  const pts=bez([[0,0],[4+k*3,20],[44-k*3,28],[48,48]],16)
  if(bend<0)for(const p of pts)p[0]=48-p[0]
  return {lines:[{pts,w:9.4,scenic:true}],rb:[],sig:'|bend'+bend+'-'+k}
 }
 if(d&1)lines.push({pts:[[0,0],[48,48]],w:11,avenue:true})
 if(d&2)lines.push({pts:[[48,0],[0,48]],w:11,avenue:true})
 if(c>=0)lines.push(lane(SHAPES[zone(seed,i,j)][c]))
 for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]])if(roundabout(seed,i+a,j+b))rb.push([a*48,b*48])
 return lines.length||rb.length?{lines,rb,sig:'|'+d+'.'+c+'.'+rb.map(q=>q.join('')).join('')}:null
}
// HOW FAR from the nearest overlay street (a crescent, a cul-de-sac, a sweep, a scenic bend, an avenue) a
// point in this chunk is, in metres, measured to the street's EDGE - so 0 means on the tarmac. Infinity
// where the chunk has no pattern.
//
// Nothing calls this yet, and saying so is the point of writing it down: terrain.js lays a road's crown,
// roll and wheel tracks at a distance `e` that comes from `alignment.js roadDistance`, which knows the 48 m
// grid and the diagonal avenues and nothing else. Every other street in the world - and there are
// thousands - is therefore a painted stripe over off-road ground, which measures 0.234 g rms against a grid
// road's 0.053 at 14 m/s. The fix is one line in whoever owns that distance: take the smaller of
// roadDistance and this. It is here so that the hole is in one place with a name on it, rather than spread
// across three files as a thing nobody noticed.
export function overlayNear(ov,u,v){
 if(!ov)return Infinity
 let d=Infinity
 for(const r of ov.rb)d=Math.min(d,Math.max(0,Math.hypot(u-r[0],v-r[1])-14))
 for(const L of ov.lines){
  if(L.bulb)d=Math.min(d,Math.max(0,Math.hypot(u-L.bulb[0],v-L.bulb[1])-7.2))
  for(let k=0;k+1<L.pts.length;k++)d=Math.min(d,Math.max(0,seg(u,v,L.pts[k],L.pts[k+1])-L.w/2))
 }
 return d
}
const seg=(u,v,[ax,ay],[bx,by])=>{const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((u-ax)*dx+(v-ay)*dy)/(dx*dx+dy*dy)));return Math.hypot(u-ax-t*dx,v-ay-t*dy)}
// what's underfoot at (u, v) in a chunk with patterns: 'road', a roundabout's middle ('grass'), or null (the rest)
export function overAt(ov,u,v,pad=0){
 for(const r of ov.rb){const d=Math.hypot(u-r[0],v-r[1]);if(d<14+pad)return d<5.6-pad?'grass':'road'}
 for(const L of ov.lines){
  if(L.bulb&&Math.hypot(u-L.bulb[0],v-L.bulb[1])<7.2+pad)return 'road'
  for(let k=0;k+1<L.pts.length;k++)if(seg(u,v,L.pts[k],L.pts[k+1])<L.w/2+pad)return L.surface||'road'
 }
 return null
}
// a race track's oval (world.js racetrack): a stadium shape round the lot's middle - straights 14 m, ends of 7 m radius
// - as points along it; `inset` metres in from its centre line (the tyre walls round the infield)
export function raceTrack(inset=0){
 const pts=[],r=7-inset
 for(let k=0;k<=6;k++)pts.push([17+k*14/6,17+inset])
 for(let k=1;k<=10;k++){const a=-Math.PI/2+k*Math.PI/10;pts.push([31+Math.cos(a)*r,24+Math.sin(a)*r])}
 for(let k=1;k<=6;k++)pts.push([31-k*14/6,31-inset])
 for(let k=1;k<=10;k++){const a=Math.PI/2+k*Math.PI/10;pts.push([17+Math.cos(a)*r,24+Math.sin(a)*r])}
 return pts
}
// a chunk's patterns: clear what was in their way, the roundabout's island (the chunk to its north-east has it)
export function patternsIn(seed,i,j,b){
 const ov=overlays(seed,i,j);if(!ov)return
 b.over=ov;b.key=(b.key||b.zone)+ov.sig
 const x=i*B,y=j*B
 b.items=b.items.filter(o=>!overAt(ov,o.x-x,o.y-y,2.2+Math.max(o.w,o.l)/2))
 if(ov.lines[0]?.pass){
  const pts=ov.lines[0].pts
  for(const k of [6,10,14,18]){
   const [u,v]=pts[k],[a,c]=pts[k+1],l=Math.hypot(a-u,c-v)
   for(const side of [-1,1]){
    const px=u+side*6.1*(c-v)/l,py=v-side*6.1*(a-u)/l
    if(Math.min(px,py,48-px,48-py)<7)continue
    b.items.push({type:'marker',x:x+px,y:y+py,h:1.3,w:.28,l:.28,id:b.id+'/pass'+k+'/'+side,owner:b.id,block:false})
   }
   b.items.push({type:'coin',x:x+u,y:y+v,w:.7,l:.7,h:.6,id:b.id+'/pass'+k,owner:b.id,block:false})
  }
 }
 if(roundabout(seed,i,j)){
  // A ROUNDABOUT YOU CAN SMASH. Robert: "have these roundabouts be smashable".
  //
  // They were not, and the reason was one word: the two crossed boxes that give the island its
  // footprint were `mat:'stone'`, and city/game.js's material table gives stone [Infinity,
  // Infinity] - the entry that means "this never breaks, at any speed, for anyone". So a
  // roundabout was the one thing in a city of breakable scenery that simply stopped you.
  //
  // Two materials, because an island is two things. The planting on top is `leaves`, the softest
  // entry there is, so you shred straight through the beds and the fountain's greenery without the
  // car noticing. The kerb under it is `drystone` - 22 hp - so it takes a real hit: at speed you
  // burst through it, and crawling at it you are still stopped by a kerb, which is what a kerb is
  // for. Nothing else about the shape changes, so a roundabout still drives like a roundabout.
  const id=b.id
  b.items.push({id:id+'/rb',owner:id,type:'island',x,y,w:11,l:11,h:1.2,g:ground(seed,x,y),
   block:true,mat:'leaves',hp:8,style:hh(seed,i,j)%3})
  for(const [w,l,k] of [[9.6,5.4,0],[5.4,9.6,1]])
   b.items.push({id:id+'/rb'+k,owner:id,type:'col',x,y,w,l,h:1.1,block:true,mat:'drystone'})
 }
}
// FOUR LANES, MARKED THE WAY A REAL ROAD IS MARKED: a double solid YELLOW line down the middle, a
// broken WHITE line between the two lanes on each side, and a solid WHITE line down each outer edge.
//
// It used to be one colour and one cadence for the lot - nine dashes down the middle, eight between
// the lanes, all of it the same yellow, 2.08 m of paint every 3.565 m. Two things were wrong with
// that, and one photograph of a grid street beside an avenue showed both: the avenue read as a road
// and the street read as striped tarmac. First, a driver tells the middle of the road from a lane
// boundary BY COLOUR - yellow separates opposing traffic, white separates traffic going the same way
// - and painting both the same yellow throws that away. Second, 2.08 m of paint every 3.565 m is a
// 58% duty cycle, which is not a dashed line: it is a solid line with nicks in it. MUTCD 3B.04 is a
// 10 ft mark and a 30 ft gap, 25%. The cadence below is 2.08 m every 7.13 m - a 5.05 m gap, 29%.
//
// THE RUN LENGTH IS UNCHANGED BY THAT, which is why those two numbers and not rounder ones:
// RUN*PITCH-(PITCH-DASH) is 9*3.565-1.485 = 30.60 and 5*7.13-5.05 = 30.60, to the centimetre. So the
// solid edge line beside it, the 8.7 m of bare asphalt at each corner, and everything measured
// against either of them, stay exactly as they were.
//
// The road did not need widening to carry four lanes, which was the surprise when it was measured. A
// grid road is TERRAIN.roadEdge either side of the chunk edge it runs along - 13.2 m - and a car is
// 2.14 m wide, so four lanes come out at 3.3 m each: a lane and a half to a car, generous rather than
// tight. What was missing was the paint and the traffic, not the tarmac.
//
// Drawn in a frame where the road's centre line is the chunk edge and the chunk itself is inside it,
// so one definition serves all four edges and every biome's ground. Each chunk paints its own half
// and the chunk across the seam paints the mirror image - WHICH IS WHAT MAKES THE CENTRE A DOUBLE
// YELLOW. This half paints one 0.15 m line from 0.10 to 0.25 m out; the half across the seam paints
// its mirror at -0.25 to -0.10; what you see is two 0.15 m lines with a 0.20 m gap between them, the
// proportions of a real double yellow, drawn without either half knowing the other is there. (Where
// the other half is not road at all - a chunk whose ground never calls this - what is left is a
// single solid yellow line 10 cm off the middle, which still reads as a centre line.)
// The run stops 8.7 m short of each corner: that is the junction, and markings do not cross a junction.
//
// med > 0 is a road with a planted divider (city/network.js median): the middle is a kerbed strip med
// metres wide with the planting standing in it instead of a line, and the four lanes share what is
// left of the carriageway. A divided road has NO centre line and must not grow one.
// WHICH OF THESE NUMBERS BELONG TO THE ROAD AND WHICH BELONG TO THE WORLD. The carriageway doubled in
// width on Dec 30 2026 (city/alignment.js ROAD_EDGE) and that split this line in half, because a dash
// and a junction are not the same kind of number:
//
//  - A DASH IS A DASH. 2.08 m of paint with a 5.05 m gap is MUTCD 3B.04 - a 10 ft mark, a 30 ft gap -
//    and it is that on a country lane and on a motorway alike. It does not scale with the road. Nor do
//    the line widths (0.15 m for each half of the double yellow, 0.22 for a lane line, 0.30 for the
//    edge line), the 0.40 m stop bar, the 0.59 m zebra bar, or the 1.88 m a crossing is deep. Those
//    are all still written out below exactly as they were.
//  - WHERE THE MARKINGS START IS THE JUNCTION, and the junction is as wide as the road. FROM was 8.7
//    because the crossing road's mouth ends at 6.6 and paint does not cross a junction; on a 19.8 m
//    road the mouth ends at 9.9 and a literal 8.7 would have painted the centre line straight through
//    it. Same for the crossing, the stop bar and the arrows, which are all placed off that mouth.
//
// And one number that is neither, which is the trap in the middle of this: HOW MANY dashes and HOW
// MANY zebra bars. Both were counts, and a count held fixed while the thing it counts across gets
// longer is a cadence that silently stretches. Five dashes over the old 30.60 m run is a mark every
// 7.13 m; five dashes over a 24.00 m run would be a mark every 5.48 m, a 38% duty cycle - the "solid
// line with nicks in it" this file was fixed to stop being. So the COUNT is derived from the length
// and the CADENCE is what is held: the run takes as many 7.13 m pitches as fit and then shares out the
// rounding, which at the old width gives back exactly 5 dashes at exactly 7.13 m.
const DASH=2.08, GAP=5.05                      // one dash and the gap to the next: MUTCD, not this road
// where the painted run starts: clear of the junction mouth, which is one carriageway half-width deep
const FROM=()=>TERRAIN.roadEdge+2.1
// how many dashes fit in the run at the nominal pitch, and the pitch that then shares it out exactly -
// so the broken lane line, the solid centre line and the solid edge line still begin and end together
const RUN=()=>Math.max(2,Math.round((48-2*FROM()-DASH)/(DASH+GAP))+1)
const PITCH=()=>(48-2*FROM()-DASH)/(RUN()-1)
// WHERE THE PAINTED RUN BEGINS AND ENDS, exported because city/curb.js plants the divider down exactly
// this span and used to say [8.7, 39.3] in its own words. Two files restating the same run is two files
// that have to be widened together, and the one that was forgotten would have stood a line of bushes
// 1.1 m inside the junction mouth - which tools/lanes.mjs measures and nothing else would have shown.
export const markRun=()=>[FROM(),48-FROM()]
// The white that everything except the centre line is painted in. It was written into the edge line by
// hand and nowhere else; the lane lines, the zebra and the arrows share it now, and a biome that wants
// its own white passes one in rather than copying the string.
export const MARK_WHITE='#f4efdd'
// How wide the planted strip is, when a road has one. 1.1 m either side of the middle: enough to stand a
// bush in (the shrub bed is 2.05 m across - city/curb.js BED, raised from 1.7 when Robert said the bushes
// looked like stacks of money; the model itself reaches w/2, so 1.025 m, and every leaf stays inside the
// kerb) and still leave the four lanes 2.75 m each, which a 2.14 m car
// clears by 30 cm on both sides.
export const MEDIAN=1.1
// HOW MANY LANES THE CARRIAGEWAY IS MARKED IN, declared rather than spelled as the `/2` this used to
// be. Robert asked for wider lanes, not more of them, so this stays at four through the widening: the
// whole of the extra tarmac goes into the lanes themselves, which is the point. It is here as a name so
// that the next person to ask "six lanes downtown?" changes a four to a six and gets six lanes of paint,
// six lanes of traffic (city/motorists.js reads laneOffsets) and six lanes of arrows, instead of finding
// a 2 divided into the lane width and a separate 2 multiplied back out in the offsets.
export const LANES=4
export const laneWidth=med=>(TERRAIN.roadEdge-med)/(LANES/2)
// the middles of the two lanes on one side, from the centre line: inner first, then the kerb lane
export const laneOffsets=med=>{const w=laneWidth(med);return [med+w*.5,med+w*1.5]}
// (t along the road, d out from the centre line into this chunk - put onto whichever edge is painted)
const onEdge=(rect,side)=>(t,l,d,th,c)=>side==='s'?rect(t,d,l,th,c):side==='n'?rect(t,48-d-th,l,th,c)
 :side==='w'?rect(d,t,th,l,c):rect(48-d-th,t,th,l,c)
// col is the centre line's colour and lane is every white line's - the broken line between the lanes
// and the solid one down the outer edge, which separate traffic going the same way and therefore say
// the same thing. They were ONE argument until today, which is the whole of what was wrong with the
// picture. The default is the shared marking white, so a caller that has not been told about the
// second colour still gets a yellow middle and white lane lines, which is what a road looks like.
export function laneMarks(rect,side='s',col='#ffd35c',med=0,lane=MARK_WHITE){
 const H=TERRAIN.roadEdge, from=FROM(), run=RUN(), pitch=PITCH(), len=48-2*from, mark=onEdge(rect,side)
 if(med>0){
  mark(from,len,-.02,med,'#6f7d5a')          // the soil the bushes and flowers stand in
  mark(from,len,med-.26,.26,'#d5cbbc')       // and the kerb that holds it off the carriageway
 }
 const split=med+laneWidth(med)              // where this side's two lanes meet
 // this half of the double yellow; the chunk across the seam paints the other
 if(!med)mark(from,len,.10,.15,col)
 // the broken line between this side's two lanes. It is drawn on the same ruler as the centre and the
 // edge - first mark at FROM, last one ending at 48 - FROM - so all three lines start and stop
 // together, which they never did before: the lane dashes used to be half a pitch out of step and one
 // dash short, to stop the road reading as a ladder of identical yellow rungs. Nothing is a rung any
 // more. (That the last dash lands exactly on the end of the solid lines is what PITCH is for: it is
 // the nominal 7.13 m shared out over however many dashes the run turned out to hold.)
 for(let i=0;i<run;i++)mark(from+i*pitch,DASH,split-.11,.22,lane)
 mark(from,len,H-.66,.3,lane)                // the solid white line along the outer edge
}
// WHAT HAPPENS AT THE JUNCTION, which until now was not this file's business and suffered for it. The
// zebra and the stop bar were drawn inline in city/ground.js's default city branch, behind `if(!rural)`
// - so on seed 413, 49.5% of chunks had lane paint and nothing whatever at the corner. `b.rural` is
// not a test for a country lane: city/world.js sets it for Orchards, Pine forest, Dry lake and THE
// HEIGHTS, a kerbed street grid of 102 chunks with not one crossing in it. Moving the drawing here
// does not fix that on its own - the call sites decide who gets it - but it makes the fix one call per
// ground painter instead of a copy of this code in each.
//
// Same (t, d) frame as laneMarks, so it lands on any of the four edges the same way.
//
//  - THE ZEBRA stays exactly where it was, at 6.66-8.54 and 39.46-41.34. Not because that is the best
//    place for it but because two other files know those numbers by heart: city/curb.js drops the kerb
//    there (curb.js:344) and walks people across at 8.35 and 39.65. Moving the crossing means moving
//    those too, and a crossing with a 14 cm kerb across it is worse than one slightly misplaced.
//  - THE STOP BAR was 0.154 m of paint. MUTCD 3B.16 is 12 to 24 inches - 0.30 to 0.60 m - and at
//    0.154 m it is invisible in a photograph even zoomed in, which is how it lasted this long. It is
//    0.40 m here, grown AWAY from the crossing, so the 0.46 m between bar and zebra is unchanged.
//  - THE ARROWS are a fixed pair, straight ahead in the inner lane and straight-or-right in the kerb
//    lane, rather than the turns the junction actually offers. That is deliberate. The ground texture
//    is SHARED - measured over 1,053 chunk keys on seed 413, one paint serves 1.9 chunks, keyed on the
//    zone and little else (city/third.js groundOf) - so paint that varied with the junction would be
//    wrong on most of the chunks it appeared on, and making it right would need the junction in the
//    cache key and another 1.7 MB texture for each one.
//
// WHICH WAY THE ARROWS POINT is the one thing in here that can be silently backwards, so: the game
// drives on the right (+x east, +y north - tools/lanes.mjs drives a northbound car at a positive x
// offset and asserts it stays there), and a chunk paints the half of the road on its own side of the
// centre line. Work the south edge through: d points north, so this is the north half of an east-west
// road, so its traffic is heading west - towards t = 0. The same walk gives towards t = 48 for 'n'
// and 'w', and towards t = 0 for 's' and 'e'.
// AND THE SAME ANSWER IS RIGHT FOR THE CALLERS THAT ROTATE. Most of city/ground.js paints all four
// edges by turning the canvas a quarter turn at a time and asking for side 's' each time. A rotation
// cannot change handedness, so a rotated frame IS the 's' frame in the only way that matters here, and
// 's' is what those callers pass - so they get "towards t = 0", which is what their frame means. The
// two conventions agree without either having to know the other exists.
// A crossing is 1.88 m deep and its bars are 0.59 m of paint about 0.98 m apart - all three of those are
// what a zebra crossing is, not what this road is, so all three are written out. WHERE it lies is the
// junction mouth, which is as wide as the carriageway, so that is derived; and HOW MANY bars reach
// across it is derived too, because the bars march across the carriageway and a fixed six of them over a
// wider road is a crossing that thins out into stripes. ZPITCH is the cadence that is actually held.
const ZDEEP=1.88, ZBAR=.59, ZPITCH=.976, STOP=.40
const ZEBRA=()=>[TERRAIN.roadEdge+.06,TERRAIN.roadEdge+.06+ZDEEP]
const STOPAT=()=>TERRAIN.roadEdge+2.4      // the stop bar, just past the crossing
const ARROW=()=>TERRAIN.roadEdge+12.4      // and the lane arrows, well back from the mouth
// A STRAIGHT-AHEAD ARROW: a stem with a wedge on the end, pointing at the junction. Rectangles, because
// rectangles are all a ground painter is handed, and six steps is enough that the wedge reads as a
// triangle from anywhere anybody sees it.
const straightArrow=(U,u,d,c)=>{
 for(let k=0;k<6;k++)U(u+k*.16,.16,d-(k+1)*.065,(k+1)*.13,c)
 U(u+.96,2.6,d-.085,.17,c)
}
// ...AND THE RIGHT TURN OFF IT: the stem hooks out towards the kerb and ends in a head of its own. It
// stays inside the kerb lane - the outermost rectangle lands at 5.89 m and the edge line starts at
// 5.94 - because an arrow lying across the edge line is the kind of mistake you only see from the road.
const rightBranch=(U,u,d,c)=>{
 for(let k=0;k<5;k++)U(u+2.05-k*.26,.34,d+.08+k*.115,.17,c)                 // the bend out of the stem
 for(let k=0;k<5;k++){const l=(5-k)*.145;U(u+1.18-l/2,l,d+.64+k*.06,.06,c)} // and its head, aimed at the kerb
}
// A LINE THE TRAFFIC RUNS OVER, in the same white as everything else on the road. Mixing toward the
// tarmac rather than picking a second colour: the stop bar's old hard-coded cream was a dimmer
// cream, and the dimness is the part worth keeping - a bar every wheel crosses does not stay as
// bright as a crossing nobody drives on.
const dim=(c,k=.93)=>{
 const m=/^#([0-9a-f]{6})$/i.exec(c||'')
 if(!m)return c||'#ece6d9'
 const n=parseInt(m[1],16)
 const f=v=>Math.max(0,Math.min(255,Math.round(v*k)))
 return '#'+[f(n>>16&255),f(n>>8&255),f(n&255)].map(v=>v.toString(16).padStart(2,'0')).join('')
}
export function junctionMarks(rect,side='s',med=0,white=MARK_WHITE){
 const H=TERRAIN.roadEdge, mark=onEdge(rect,side), zebra=ZEBRA(), stopAt=STOPAT(), arrow=ARROW()
 const near=side==='s'||side==='e'      // the traffic in this half is driving towards t = 0
 // u: how far along the road from the corner that traffic is driving AT
 const U=(u,l,d,th,c)=>mark(near?u:48-u-l,l,d,th,c)
 // the zebra at both ends, across the lanes but never across a planted divider. The bars are counted
 // off the width they have to cross rather than fixed at six, so they stay about a metre apart however
 // wide the carriageway is - at 6.6 m that is the six it has always been.
 const d0=Math.max(med,.32), d1=H-.81
 const bars=Math.max(2,Math.round((d1-d0-ZBAR)/ZPITCH)+1), pitch=(d1-d0-ZBAR)/(bars-1)
 for(let k=0;k<bars;k++)for(const t of [zebra[0],48-zebra[1]])
  mark(t,ZDEEP,d0+k*pitch,ZBAR,white)
 // THE STOP BAR TAKES THE BIOME'S WHITE, like the zebra and the arrows beside it. It used to paint
 // one hard-coded cream whatever road it was on, so on candy, military and medieval - the three that
 // pass a white of their own - the bar was a different colour from the crossing two metres in front
 // of it and the arrows two metres behind. It is dimmed rather than given its own hue: a stop bar is
 // worn by every wheel that crosses it, and that was the only true part of the old constant.
 for(const t of [stopAt,48-stopAt-STOP])mark(t,STOP,med,H-.6-med,dim(white))
 // and the arrows, in the two lanes the traffic in this half is driving down
 const [inner,kerb]=laneOffsets(med)
 straightArrow(U,arrow,inner,white)
 straightArrow(U,arrow,kerb,white)
 rightBranch(U,arrow,kerb,white)
}
// the patterns drawn into the chunk's ground (ground.js; c in the chunk's coordinates)
export function paintOver(c,ov,detail){
 const asphalt='#66697a',walk='#d9d1c2'
 const path=L=>{c.beginPath();L.pts.forEach(([u,v],k)=>k?c.lineTo(u,v):c.moveTo(u,v))}
 c.save();c.lineJoin='round'
 // (the pavements beside them, only within the block - not over the crossroads)
 const CW=TERRAIN.roadEdge, CS=48-2*CW   // the block inside the four roads: what a pavement may be drawn on
 c.save();c.beginPath();c.rect(CW,CW,CS,CS);c.clip()
 for(const L of ov.lines){if(L.surface||L.runway||L.apron||ov.sig?.startsWith('|apt'))continue;c.strokeStyle=walk;c.lineWidth=L.w+3.4;c.lineCap='butt';path(L);c.stroke();if(L.bulb){c.fillStyle=walk;c.beginPath();c.arc(L.bulb[0],L.bulb[1],8.9,0,Math.PI*2);c.fill()}}
 for(const L of ov.lines){if(L.surface||ov.sig?.startsWith('|apt'))continue;c.strokeStyle='#c7bdab';c.lineWidth=L.w+.5;path(L);c.stroke();if(L.bulb){c.fillStyle='#c7bdab';c.beginPath();c.arc(L.bulb[0],L.bulb[1],7.45,0,Math.PI*2);c.fill()}}
 c.restore()
 // Draw the first matching segment last, just as overAt resolves joins.
 const mine=ov.lines.filter(L=>L.surface).reverse()
 if(mine.length){
  c.save();c.lineCap='round'
  for(const L of mine){
   const [base,rut,chip]={gravel:['#aa9982','#948473','#ded2bb'],rock:['#597889','#7398a8','#bfe6ef'],dirt:['#c88b5d','#ac6e45','#edb47a']}[L.surface]
   path(L)
   for(const [w,col] of [[6.5,'#63594e'],[6,base],[2.7,rut],[1.5,base]]){
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
   }
   c.fillStyle=chip
   L.pts.forEach(([x,y],i)=>{
    for(let k=0;k<13;k++)c.fillRect(x+2*Math.cos(i+k*8),y+2*Math.sin(5*i+k*17),L.surface==='rock'?.84:.21,.13)
   })
  }
  c.restore()
 }
 for(const L of ov.lines){if(L.surface)continue
  if(L.pass){c.strokeStyle='#fff2cb';c.lineWidth=L.w+.52;path(L);c.stroke()}c.strokeStyle=asphalt;c.lineWidth=L.w;c.lineCap=L.avenue?'square':'butt';path(L);c.stroke();if(L.bulb){c.fillStyle=asphalt;c.beginPath();c.arc(L.bulb[0],L.bulb[1],7.2,0,Math.PI*2);c.fill()}}
 for(const r of ov.rb){c.fillStyle=asphalt;c.beginPath();c.arc(r[0],r[1],14,0,Math.PI*2);c.fill()}
 // markings: an avenue's double yellow and lane dashes, a little street's dashed middle, a roundabout's lane ring
 c.save();c.beginPath();c.rect(CW,CW,CS,CS);c.clip();c.lineCap='butt'
 for(const L of ov.lines){
  if(L.surface)continue
  if(L.scenic){
   c.strokeStyle='#ffd568';c.lineWidth=.19;c.setLineDash([2.8,1.8]);path(L);c.stroke();c.setLineDash([])
  }else if(L.avenue){
   const [[ax,ay],[bx,by]]=L.pts,n=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/n,ny=(bx-ax)/n
   for(const [off,col,wd,dash] of [[.2,'#f2c94c',.14,null],[-.2,'#f2c94c',.14,null],[2.75,'#f4efdd',.13,[2,2.4]],[-2.75,'#f4efdd',.13,[2,2.4]],[5.1,'#f4efdd',.12,null],[-5.1,'#f4efdd',.12,null]]){
    c.setLineDash(dash||[]);c.strokeStyle=col;c.lineWidth=wd;c.beginPath();c.moveTo(ax+nx*off,ay+ny*off);c.lineTo(bx+nx*off,by+ny*off);c.stroke()
   }
  }else if(L.runway){
   // a runway: white centre dashes, the threshold bars at each end, its numbers
   c.setLineDash([3,3]);c.strokeStyle='#f4efdd';c.lineWidth=.35;path(L);c.stroke();c.setLineDash([])
   const [[ax,ay],[bx,by]]=L.pts;c.fillStyle='#f4efdd'
   for(const [ex,s] of [[ax,1],[bx,-1]])for(let k=0;k<6;k++)c.fillRect(ex+s*1.5-(s<0?3.2:0),ay-6.6+k*2.6,3.2,1.2)
   c.save();c.font='700 3.4px Arial';c.textAlign='center';c.textBaseline='middle';c.translate(ax+8,ay);c.rotate(Math.PI/2);c.fillText('09',0,0);c.restore()
   c.save();c.font='700 3.4px Arial';c.textAlign='center';c.textBaseline='middle';c.translate(bx-8,by);c.rotate(-Math.PI/2);c.fillText('27',0,0);c.restore()
  }else if(!L.apron){c.setLineDash([1.4,1.6]);c.strokeStyle='#ffd35c';c.lineWidth=.14;path(L);c.stroke()}
 }
 c.restore();c.setLineDash([])
 // (a race track: red and white kerbs both sides, the asphalt between, the chequered start line)
 for(const L of ov.lines)if(L.track){
  c.save();c.lineJoin='round';c.lineCap='butt'
  c.strokeStyle='#ffffff';c.lineWidth=L.w+.8;path(L);c.stroke()
  c.setLineDash([1.1,1.1]);c.strokeStyle='#e8473d';path(L);c.stroke();c.setLineDash([])
  c.strokeStyle=asphalt;c.lineWidth=L.w-.6;path(L);c.stroke()
  for(let k=0;k<6;k++)for(let m=0;m<2;m++){c.fillStyle=(k+m)%2?'#ffffff':'#1b1b22';c.fillRect(23.4+m*.6,13.9+k*1.03,.6,1.03)}
  c.restore()
 }
 for(const r of ov.rb){
  c.setLineDash([1.9,1.93]);c.strokeStyle='#f4efdd';c.lineWidth=.16;c.beginPath();c.arc(r[0],r[1],9.8,0,Math.PI*2);c.stroke();c.setLineDash([])
  c.fillStyle='#d5cbbc';c.beginPath();c.arc(r[0],r[1],6.1,0,Math.PI*2);c.fill()
  c.fillStyle='#8fcf5f';c.beginPath();c.arc(r[0],r[1],5.6,0,Math.PI*2);c.fill()
 }
 c.restore()
}

// Traffic lights (PLAN-ROADS.md R4) at the crossroads in the middle of town (Downtown, Old town): a pole at each
// corner with its lights facing the traffic coming that way, and a green street-name sign. They change on a ten-second
// cycle (north-south green, amber, east-west green, amber), each crossroads a little out of step with the next;
// traffic stops for them (traffic.js) - you and the police don't have to.
const LIT=['Downtown','Old town']
const signals=new Map
export function signal(seed,I,J){
 const k=seed+':'+I+':'+J;if(signals.has(k))return signals.get(k)
 let ok=!retired(seed,I,J)&&!roundabout(seed,I,J)&&!onDiag(seed,I,J)&&!(I>=-2&&I<=1&&J>=-3&&J<=1)
 if(ok)for(const [a,b] of [[-1,-1],[0,-1],[-1,0],[0,0]]){const i=I+a,j=J+b;if(mod(i,18)===4||biomeAt(seed,i,j)!=='city'||!LIT.includes(zone(seed,i,j))){ok=false;break}}
 if(signals.size>40000)signals.clear()
 signals.set(k,ok);return ok
}
// the light for traffic going dir (0 north, 1 east, 2 south, 3 west) at crossroads (I, J) at time t
export function light(I,J,dir,t){
 const p=((t+(hh(0x5161,I,J)%100)/10)%10+10)%10,ns=dir%2===0
 if(ns)return p<4?'green':p<5?'amber':'red'
 return p<5?'red':p<9?'green':'amber'
}
const ST=['Oak','Pine','Maple','Cedar','Elm','Birch','Willow','Aspen','Cherry','Walnut','Spruce','Hazel']
const ord=n=>{const a=Math.abs(n)+1,s=a%100>10&&a%100<14?'th':['th','st','nd','rd'][a%10]||'th';return a+s}
// the crossroads' poles (the chunk to its north-east has them), and its street sign
export function signalsIn(seed,i,j,b){
 if(!signal(seed,i,j))return
 const x=i*B,y=j*B,id=b.id
 // (dir: the traffic it faces - its pole on that traffic's near right corner, its lights over the far side's lane)
 //
 // A POLE STANDS ON THE PAVEMENT, which is a sentence about the kerb and not about the number 8.3.
 // It was 8.3 m out from the crossroads on both axes: 1.45 m behind the kerb of a 13.2 m carriageway,
 // which is where a signal pole belongs. On the 19.8 m carriageway the kerb is at 10.15 m and a pole
 // left at 8.3 stands 1.85 m INSIDE the tarmac - four poles and a street sign planted in the junction,
 // with the traffic driving through them. It is the first thing in the photograph of a widened road.
 const SG=TERRAIN.kerb+1.45
 for(const [dx,dy,dir] of [[SG,-SG,0],[-SG,-SG,1],[-SG,SG,2],[SG,SG,3]])
  b.items.push({id:id+'/sg'+dir,owner:id,type:'signal',x:x+dx,y:y+dy,w:.4,l:.4,h:5.6,block:true,mat:'metal',dir,I:i,J:j})
 b.items.push({id:id+'/sn',owner:id,type:'streetsign',x:x-SG,y:y-SG,w:.3,l:.3,h:3.2,block:false,txt:[ST[mod(j,ST.length)]+' Ave',ord(mod(i,40))+' St']})
}
