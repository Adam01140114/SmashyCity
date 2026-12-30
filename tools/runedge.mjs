// A RUN MAY ONLY DECLARE CHUNKS THAT WILL ACTUALLY BUILD ITS DECK.
//
// This is the cheap, structural half of tools/abutment.mjs. Abutment measures the SYMPTOM - a deck
// end standing further above the road it joins than deckFloor() will climb, which is the hole Robert
// fell through - by streaming four seeds and walking 23,542 deck ends, and it takes four minutes.
// This asserts the CAUSE in about a second, and it is the one that will catch the fault coming back:
//
//   `roads.js expressway()` walks a chunk column to find where its run stops, `expresswayEW()` walks
//   a row, `bridgeRow()` names the two shores of an ocean crossing. Every chunk between those ends is
//   supposed to build its piece of deck in `roadsIn()`. But `world.js build()` hands a dozen
//   hand-authored chunk ranges - the Heights (hills.js), the north coast (scenic.js), the valley and
//   the Divide (earth.js), Cedar Pass (pass.js), the West End (living.js), the ridge preserve
//   (outdoors.js) - to their own builder and RETURNS before roadsIn() is ever reached. A run that
//   walks into one of those declares a deck nobody builds, so the deck stops dead at the boundary,
//   eleven to thirty-one metres in the air, with the painted road carrying on at ground level
//   underneath it. `world.surface()` says 'road' at both.
//
// WHY A STRUCTURAL CHECK AND NOT JUST THE MEASUREMENT. Abutment can only see a fault where its four
// seeds happen to put one. The regions are hand-authored at FIXED chunk ranges, so whether a given
// seed's street layout happens to run an expressway into one is luck; the invariant is not. A new
// region added to build() tomorrow, or a region's range widened by a chunk, breaks runs on seeds
// nobody is sweeping. Part one below catches that the moment it is written, without a world at all.
//
// MUTATION TESTED, both parts, which is the only thing that makes a green light worth anything.
// Both mutations were run in a detached worktree of b9b28e2 - the tree this branch starts from, and
// the shipped build, so the first of them is the one that really matters (AUDIT.md, "mutate a copy,
// never the tree"):
//   * b9b28e2's own run logic, with nothing changed but `authored` made available to import - part
//     two goes RED with 392 declared-but-unbuilt chunks over the four seeds (expressway 386, ocean
//     bridge 6), the first of them seed 413's row-13 run declaring chunk -3,13, which is Cedar Pass.
//   * `authored` cut back to drop `northCoast.north` - part one goes RED naming `north` as a
//     predicate build() skips roadsIn() for that roads.js does not consult.
// Part two is green on this branch with 251 north-south runs, 260 east-west runs and 63 ocean
// crossings in the sweep, so it is looking at a world and not at an empty one.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {B,mod,ocean,OC,OCEAN} from '../city/world.js'
import {expressway,expresswayEW,bridgeRow,authored} from '../city/roads.js'

const src=f=>readFileSync(new URL('../city/'+f,import.meta.url),'utf8')

// ---- PART ONE: does roads.js consult every predicate build() skips roadsIn() for? -----------------
//
// Read both lists out of the files that own them rather than typing either one here, or this check
// would be asserting an opinion of its own. Predicates are compared by their BARE name - `inside`,
// not `heights.inside` - so renaming a namespace import in one file and not the other cannot make
// this pass by accident.
const bare=s=>s.split('.').pop()
const calls=t=>[...t.matchAll(/([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)\((?:seed,)?i,j\)/g)].map(m=>bare(m[1]))

const world=src('world.js')
const build=/function build\(seed,i,j\)\{([\s\S]*?)\n/.exec(world)
assert(build,'world.js no longer declares build(seed,i,j) where this check can read it')
const body=build[1]
const upto=body.slice(0,body.indexOf('roadsIn('))
assert(upto.length&&upto.length<body.length,'world.js build() no longer calls roadsIn() after its guards')
// every chunk kind build() turns away before roadsIn(): the early `if(...)return <its own builder>`
// guards, and the condition on the roadsIn() call itself
const skips=new Set()
for(const m of upto.matchAll(/if\(([^{]*?)\)return /g))for(const n of calls(m[1]))skips.add(n)
const guard=/if\(([^)]*(?:\([^)]*\)[^)]*)*)\)roadsIn\(/.exec(body)
assert(guard,'world.js build() no longer guards its roadsIn() call where this check can read it')
for(const n of calls(guard[1]))skips.add(n)
// `make` is the ordinary chunk and not a region; it is the thing the guarded chunks are built FROM
skips.delete('make')
assert(skips.size>=6,'only found '+skips.size+' chunk kinds that build() skips roadsIn() for ('
 +[...skips].join(', ')+'), which is fewer than the six this check was written against - the regex '
 +'has almost certainly stopped matching rather than the regions having gone away')

const roads=src('roads.js')
const consulted=new Set()
const authoredSrc=/export const authored=([\s\S]*?)\n(?=[^ /])/.exec(roads)
assert(authoredSrc,'roads.js no longer exports an `authored` predicate where this check can read it')
for(const m of authoredSrc[1].matchAll(/([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)\(/g))consulted.add(bare(m[1]))
const citySrc=/\nfunction city\(seed,i,j\)\{([\s\S]*?)\n/.exec(roads)
assert(citySrc,'roads.js no longer declares city(seed,i,j) where this check can read it')
for(const m of citySrc[1].matchAll(/([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)\(/g))consulted.add(bare(m[1]))

const missed=[...skips].filter(n=>!consulted.has(n))
console.log('runedge: build() skips roadsIn() for '+skips.size+' chunk kinds ('+[...skips].sort().join(', ')
 +'); roads.js consults '+consulted.size+' in authored()/city()')
assert(!missed.length,'world.js build() returns before roadsIn() for '+missed.join(', ')+', but '
 +'roads.js never asks about '+(missed.length>1?'those':'that')+' when it decides how far a run goes. '
 +'A run that walks into such a chunk declares a deck nobody builds and the deck stops in mid-air at '
 +'the boundary - the fault Robert fell through, in a different file. Add it to `authored` in '
 +'city/roads.js.')

// ---- PART TWO: does any run in the world declare a chunk that will not build it? ------------------
//
// 120 chunks each way is 11.5 km of world a seed, every biome, and the regions are at fixed chunk
// ranges so this covers all of them. It is pure arithmetic - no chunk is generated - so the whole
// sweep costs about a second. The first version of abutment.mjs swept 26 chunks round the origin and
// went green on the broken tree; a sweep has to reach the fault.
const SEEDS=[413,7,4242,2024],R=120
const bad=[],byKind=new Map()
const note=(kind,seed,i,j,what)=>{
 byKind.set(kind,(byKind.get(kind)||0)+1)
 if(bad.length<8)bad.push('seed '+seed+' '+kind+' '+what+' declares chunk '+i+','+j+' which builds no roads')
}
let runsNS=0,runsEW=0,rows=0
for(const seed of SEEDS){
 const seenNS=new Set(),seenEW=new Set(),seenRow=new Set()
 for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
  if(mod(i,18)===4){
   const r=expressway(seed,i,j)
   if(r&&!seenNS.has(i+':'+r.j0)){
    seenNS.add(i+':'+r.j0);runsNS++
    for(let k=r.j0;k<=r.j1;k++)if(authored(seed,i,k))note('expressway',seed,i,k,'the run down column '+i+' ('+r.j0+'..'+r.j1+')')
   }
  }
  if(mod(j,18)===13){
   const r=expresswayEW(seed,i,j)
   if(r&&!seenEW.has(j+':'+r.i0)){
    seenEW.add(j+':'+r.i0);runsEW++
    for(let k=r.i0;k<=r.i1;k++)if(authored(seed,k,j))note('expressway',seed,k,j,'the run along row '+j+' ('+r.i0+'..'+r.i1+')')
   }
  }
  if(mod(j,OC)===9){
   const br=bridgeRow(seed,i,j)
   if(br&&!seenRow.has(br.oi+':'+j)){
    seenRow.add(br.oi+':'+j);rows++
    // the chunks the crossing's own x0..x1 reaches into
    for(let k=Math.floor(br.x0/B);k<=Math.floor((br.x1-.001)/B);k++)
     if(authored(seed,k,j))note('ocean bridge',seed,k,j,'the row-'+j+' crossing (x '+br.x0.toFixed(1)+'..'+br.x1.toFixed(1)+')')
   }
  }
 }
}
console.log('runedge: '+runsNS+' north-south runs, '+runsEW+' east-west runs and '+rows
 +' ocean crossings over '+SEEDS.length+' seeds within '+R+' chunks')
const total=[...byKind.values()].reduce((a,b)=>a+b,0)
if(total)for(const b of bad)console.log('  '+b)
assert(!total,total+' chunks are declared by a run that will never build its deck ('
 +[...byKind].map(([k,n])=>k+' '+n).join(', ')+'). Every one of them is a deck that stops in mid-air '
 +'at the boundary with the road carrying on at ground level underneath, which is more than '
 +'deckFloor() will climb: a car driving at it never gets onto the deck and falls past it. The run '
 +'has to stop at the edge of its own territory - roads.js `ok()` and `bridgeRow()`.'
 +(bad[0]?' First: '+bad[0]+'.':''))
console.log('runedge: every declared chunk builds the deck it was promised')
