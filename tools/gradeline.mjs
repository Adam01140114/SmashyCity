import assert from 'node:assert/strict'
import {B,generate,zone} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {expressway,expresswayEW,bridgeRow,deckAt} from '../city/roads.js'
// A HIGHWAY IS SURVEYED, NOT DRAPED (GEOGRAPHY.md, "elevation is not roughness": a highway can climb a
// mountain and still be glass-smooth).
//
// The expressway deck's height at every chunk edge used to be `ground + CLEAR`, which is a tarpaulin thrown
// over the terrain: the deck copied every 48 m wrinkle of the ground, and because a deck is drawn as one
// straight piece per chunk, the gradient CHANGED at every joint. A car on a deck is never thrown off it
// (game.js Getaway.terrain returns early for `a.deck`), so that joint does not launch anybody - it snaps
// the car's pitch instead, which is the same fault wearing a quieter costume and is why no check caught it.
//
// So this file measures the deck SURFACE as the game builds it, piece by piece, and asks four things of it:
//
//   1. the gradient stays inside a motorway's budget nearly everywhere
//   2. the gradient does not CHANGE at a joint - the vertical curve is what makes a sweep a sweep
//   3. no piece of deck is buried in the ground it crosses (a buried deck is a wall across the road under it)
//   4. the grade line is the same whichever chunk asks for it first - the thing that lets two chunks meet
//
// Sampling note, because this file has been wrong about it twice. Take the deck on the corridor's OWN axis:
// where an east-west expressway crosses a north-south one the two decks are stacked, and a sampler that
// takes the highest deck under the point reports the step between them as a 170% gradient in the road. And
// never measure a gradient across a gap in the deck: `null` coerces to 0 and the answer is nonsense.
// THE WINDOW IS PART OF THE ASSERTION. At +-40 chunks the sweep sees only the gentle city around the
// start, where a draped deck and a surveyed one measure the same - the first version of this check went
// GREEN on the draped deck put back on purpose. +-58 reaches the hand-authored hill districts and the
// east-west crossings, which is where the difference lives.
const SEEDS=[413,4242,77]
const STEP=4
const q=(a,f)=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.min(s.length-1,Math.floor(f*s.length))]:NaN}

// the deck on this corridor's axis at (x, y), or null where there is none
function deck(seed,x,y,ns){
 let best=null
 for(const o of generate(seed,Math.floor(x/B),Math.floor(y/B)).items){
  if(o.type!=='span'||o.sky||o.hill)continue
  if(o.ax!==(ns?'y':'x'))continue
  if((ns?o.w:o.l)<11)continue                       // (the on/off ramps and merge lanes are 6.5 m: not the deck)
  if(Math.abs(x-o.x)>o.w/2||Math.abs(y-o.y)>o.l/2)continue
  const h=deckAt(o,x,y);if(best===null||h>best)best=h
 }
 return best
}
// ...and what the deck WOULD have been if it were still draped: `ground + CLEAR` at the chunk edges, run
// straight between them, which is exactly the old formula. Measuring both at the same points is what makes
// this check survive another agent making the terrain hillier - the question it asks is not "is the number
// small" but "is the grade line doing anything", and a hillier world moves both numbers together.
const CLEAR=5.8
function drape(seed,fixed,d,ns){
 const k=Math.floor(d/B),t=d/B-k
 const at=m=>ns?ground(seed,fixed,m*B)+CLEAR:ground(seed,m*B,fixed)+CLEAR
 return at(k)+(at(k+1)-at(k))*t
}
function walk(seed,fixed,from,to,ns){
 const out=[]
 for(let d=from;d<=to;d+=STEP){
  const x=ns?fixed:d,y=ns?d:fixed
  out.push([deck(seed,x,y,ns),ground(seed,x,y),x,y,drape(seed,fixed,d,ns)])
 }
 return out
}
const runs={hw:[],br:[]}
for(const seed of SEEDS){
 const seen=new Set()
 for(let i=-58;i<=58;i++)for(let j=-58;j<=58;j++){
  const r=expressway(seed,i,j)
  if(r&&!seen.has('n'+r.i+':'+r.j0)){seen.add('n'+r.i+':'+r.j0)
   // the interior of the run: its two end chunks are ramps down to the streets, which are meant to be steep
   runs.hw.push({seed,pts:walk(seed,r.i*B+24,(r.j0+1)*B+2,r.j1*B-2,true)})}
  const re=expresswayEW(seed,i,j)
  if(re&&!seen.has('e'+re.j+':'+re.i0)){seen.add('e'+re.j+':'+re.i0)
   runs.hw.push({seed,pts:walk(seed,re.j*B+24,(re.i0+1)*B+2,re.i1*B-2,false)})}
  const b=bridgeRow(seed,i,j)
  if(b&&!seen.has('b'+b.oi+','+b.oj)){seen.add('b'+b.oi+','+b.oj)
   runs.br.push({seed,pts:walk(seed,b.y,b.x0+6,b.x1-6,false)})}
 }
}
assert(runs.hw.length>=24,'only found '+runs.hw.length+' expressways to measure across '+SEEDS.length
 +' seeds - that is not a survey of the motorway network')

function measure(set,col=0){
 const grade=[],brk=[],clear=[];let samples=0
 for(const {pts} of set){
  const g=[]
  for(let k=1;k<pts.length;k++)
   g.push(pts[k][0]===null||pts[k-1][0]===null?null:(pts[k][col]-pts[k-1][col])/STEP*100)
  for(const v of g)if(v!==null){grade.push(Math.abs(v));samples++}
  for(let k=1;k<g.length;k++)if(g[k]!==null&&g[k-1]!==null)brk.push(Math.abs(g[k]-g[k-1]))
  for(const p of pts)if(p[0]!==null)clear.push([p[0]-p[1],p[2],p[3]])
 }
 clear.sort((a,b)=>a[0]-b[0])
 return {samples,grade,brk,clear}
}
const hw=measure(runs.hw)
assert(hw.samples>4000,'only '+hw.samples+' samples of expressway deck - widen the sweep')

// 1. the gradient budget. The tail is the ground's doing, not the grade line's: an expressway laid through
//    one of the hand-authored hill districts (Fernwood, Copper Hollow) has a hill to climb and no amount of
//    surveying removes it. What the budget holds is the ordinary nine tenths of the network.
// (measured by putting the draped deck back on a copy: p90 gradient 4.83% surveyed against 11.41% draped,
//  joint 0.00 against 0.42. The thresholds are RATIOS against the drape measured at the same points, not
//  absolute metres, because the terrain under this network is being changed by other work and a hillier
//  world moves both numbers together - an absolute bound would go green or red for reasons that have
//  nothing to do with the grade line.)
const ref=measure(runs.hw,4)
const g90=q(hw.grade,.9),g50=q(hw.grade,.5),r90=q(ref.grade,.9)
assert(r90>1.5,'the ground along the expressways is so level ('+r90.toFixed(2)+'% at p90 even draped) that '
 +'surveying it could not show - this sample cannot tell a grade line from a tarpaulin')
assert(g90<r90*.7,'nine tenths of the expressway network is inside '+g90.toFixed(2)+'%, against '
 +r90.toFixed(2)+'% for a deck simply draped over the same ground. The deck is following the terrain '
 +'again instead of being surveyed over it')
assert(g50<2.6,'the median expressway gradient is '+g50.toFixed(2)+'% - whatever laid this network out, a '
 +'motorway that is climbing or dropping everywhere is not a motorway (sanity bound, not the drape test)')

// 2. THE JOINT. This is the one that matters and the one nothing used to ask: a deck is straight across a
//    chunk, so a change of gradient between one piece and the next is a step in the road's slope. The car
//    does not leave the ground for it (it is on a deck) - it snaps its pitch, and the whole point of a
//    sweeping highway is that it does not.
const b90=q(hw.brk,.9),rb90=q(ref.brk,.9)
assert(rb90>.1,'even draped, the gradient barely changes at a joint here - nothing to measure against')
assert(b90<rb90*.25,'the gradient changes by '+b90.toFixed(3)+' points at nine joints in ten, against '
 +rb90.toFixed(3)+' for the same deck draped. A grade line changes gradient on a vertical curve, not at '
 +'every 48 m seam')

// 3. nothing is buried. A deck under the ground is a hill thrown across the road beneath it, and a
//    constraint that only looks at the chunk edges cannot see a rise in the middle of a piece.
const worst=hw.clear[0]
assert(worst[0]>1.5,'a piece of expressway deck is only '+worst[0].toFixed(2)+' m above the ground at '
 +worst[1].toFixed(0)+','+worst[2].toFixed(0)+' - the chord of the piece is cutting into what it crosses')

// 4. the bridges, which are the other surveyed road in the world
const br=measure(runs.br)
if(br.samples>500){
 const bg=q(br.grade,1),bb=q(br.brk,1)
 assert(bg<7.2,'an ocean bridge climbs at '+bg.toFixed(2)+'% - that is a hill, not a motorway bridge')
 assert(bb<3,'the gradient changes by '+bb.toFixed(2)+' points at the worst joint on an ocean bridge: the '
  +'climb meets the level middle in a corner rather than on a vertical curve')
}

// 5. DETERMINISM. The grade line is relaxed once for a whole run and cached on it, so the danger is not
//    randomness - it is that the answer depends on WHICH CHUNK ASKED FIRST, which is exactly what a player
//    driving in from the other end does. So the probe STREAMS THE RUN FROM THE OTHER END: it generates the
//    column's chunks in descending order in one module instance and ascending in another, and the deck
//    pieces must come out identical, keyed by the chunk that made them.
//
//    (The first version of this probe asked `expressway()` from the far end and then generated ascending
//    both times, which is not the same question at all: the grade line is built lazily by the first
//    `generate`, so both runs built it in the same order and the probe could not have failed. A mutation
//    that offset the relaxation's STARTING value also went green, correctly - a taut string converges to
//    the same fixed point whatever it starts from. What does break it is an order-dependent CORRIDOR, and
//    that is the mutation this is tested against.)
const probe=async off=>{
 const R=await import('../city/roads.js?probe='+off)
 const W=await import('../city/world.js?probe='+off)
 const out=new Map()
 for(const seed of SEEDS){
  const seen=new Set()
  const cols=[]
  for(let i=-58;i<=58;i++)for(let j=-58;j<=58;j++){
   const r=R.expressway(seed,i,j)
   if(r&&!seen.has(r.i+':'+r.j0)){seen.add(r.i+':'+r.j0);cols.push([seed,r])}
  }
  for(const [s,r] of cols.slice(0,6)){
   const order=[]
   for(let j=r.j0;j<=r.j1;j++)order.push(j)
   if(off)order.reverse()
   for(const j of order)
    for(const o of W.generate(s,r.i,j).items)if(o.type==='span'&&o.ax==='y'&&o.w>=11)
     out.set(s+':'+r.i+':'+j+':'+o.id,[o.a0,o.a1])
  }
 }
 return out
}
const low=await probe(0),high=await probe(1)
assert(low.size>100,'the determinism probe only looked at '+low.size+' deck pieces')
assert.deepEqual([...low].sort(),[...high].sort(),'the expressway deck comes out at different heights '
 +'depending on which end of the run was streamed first. Two neighbouring chunks cannot agree at a joint '
 +'they each work out alone')

console.log('Grade line: '+runs.hw.length+' expressways, '+hw.samples+' samples of deck - gradient '
 +g50.toFixed(2)+'% median, '+g90.toFixed(2)+'% at p90; joint gradient change '
 +b90.toFixed(3)+' at p90 (draped: '+r90.toFixed(2)+'% and '+rb90.toFixed(3)+'); lowest deck '+worst[0].toFixed(2)+' m over the ground; '+runs.br.length
 +' ocean bridges at '+q(br.grade,1).toFixed(2)+'% worst climb; '+low.size+' deck pieces identical '
 +'from either end of the run')
