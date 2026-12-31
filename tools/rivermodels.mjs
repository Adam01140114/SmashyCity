// THE RIVER'S OWN TEN - city/models-n-river.js, placed by city/riverside.js riverNature().
//
// A check of its own rather than more assertions in tools/riverside.mjs, for the reason RENOVATION.md
// states under "Two assertions in one check, and only the first one is telling you anything": that file
// stops at its first failure, and on main at e210dc1 it already stops at line 82 - the scan for the
// channel's edge walks u in 0.05 steps, the step that should land on 15 lands on 15.000000000000078,
// `b.x + that` at x0 = -1728 rounds back to exactly -1713, so mod(x,48) is 15.0, `u>15` is false, the
// scan first sees water one step late at 15.05, and 15.05-15 evaluates to 0.05000000000000071 against a
// bar of <= 0.05. That is the check's own arithmetic and not the world, it is not this session's, and it
// is left failing rather than relaxed. Nothing added to that file would ever have run.
//
// FOUR THINGS THIS MEASURES THAT NOTHING ELSE WOULD:
//
//  1. EVERY ITEM IS ON THE SURFACE IT DECLARES, out of world.surface() - water under the ones that are
//     in the channel, grass under the ones that stand on the bank, and no corner of anything on a road.
//     The generator cannot ask this: city/world.js says so in the comment over parapets() and means it,
//     "surface() asked while a chunk is still being built reaches into NEIGHBOURS THAT DO NOT EXIST YET
//     and gives a different answer once they arrive", which is why the parapets are a second pass. So
//     riversideIn asks the water itself - hydrology's waterZ against terrain's ground, the two sources
//     that DECIDE where the river is - and this asks surface() afterwards, in a built world.
//  2. EVERY ONE OF THE TEN IS PLACED, AND IN CHUNKS THE OTHER CHECKS SAMPLE. RENOVATION.md: "A model
//     placed too thinly is a model no check ever measures" - tools/connected.mjs, tools/modelsplit.mjs
//     and tools/modelcards.mjs all sweep for ONE placed example and SKIP a type they cannot find, with
//     no assertion and nothing in any log. A guard in the generator that silently drops an item is worse
//     than no guard for exactly that reason, so what was placed is counted here.
//  3. NO BOX IS SEALED INSIDE ANOTHER BOX. A chunk mesh has no subtraction, so a box inside a box is a
//     draw call you paid for and can never see - and a box count, a palette count, a height and a
//     photograph are all perfectly green either way. Twenty-two of these were found in the first build
//     of these ten models by tools/buried.mjs, the tool this shares its arithmetic with.
//  4. AND THE SILHOUETTE IS FIXED. models.js measured() caches a model's drawn top per SHAPE and not per
//     position, so a model whose tallest box moves with a hash disagrees with its own cached footprint.
import assert from 'node:assert/strict'
import {World,B,generate} from '../city/world.js'
import {RIVER,MARSH} from '../city/riverside.js'
import {inSweep} from './sweep.mjs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')

const KIND=new Map(RIVER.map(r=>[r[0],r]))
assert(KIND.size===10,'city/riverside.js RIVER lists '+KIND.size+' kinds, not ten')

// 1 and 2: what the world really placed, and what is really under it
const placed=new Map(),sampled=new Map(),example=new Map()
const wrong=[],seeds=[413,7,2]
let chunks=0,items=0
// 1b: AND NOTHING THE RIVER DID NOT PUT THERE IS STANDING IN ITS WATER.
//
// Everything above asks whether the river's own ten are where they said they would be. It cannot see the
// opposite fault, which is the one that actually got into the game: something from ANOTHER file standing
// in the channel. The river's own furniture asks the water first - riverNature() through wetAt/dryAt,
// marshIn() through shoreSurface(), and both are pinned to surface() above - so an item in the water
// that riverside.js did not place is, by construction, an item put down by a file that does not know
// the river is there. That is a rule about PROVENANCE and not a list of villains, which is why the set
// is read out of city/riverside.js's own exports: add an eleventh model to RIVER and it is covered.
//
// WHY THIS IS THE CHECK AND NOT ANOTHER GUARD IN riverNature(). Three of the ten span the channel -
// cascadeStep, riverRapids and beaverDam are 15 m across an 18 m river - so they overlap in x with
// everything and clear() can only give them room along y. A 6 m run of wall down the middle of the water
// therefore does not read as "a wall in the water", it reads as "cascadeStep was never placed", which is
// four assertions further down and says nothing about why. Ask the real question here.
const OWN=new Set([...RIVER.map(r=>r[0]),...MARSH,'weir','staithe','rowboat'])
const PASSING=new Set(['coin','repair','vehicle'])      // not furniture: they are spawned, and they move
const adrift=new Map()
for(const seed of seeds){
 const w=new World(seed)
 for(let i=-40;i<=40;i++)for(let j=-40;j<=420;j++){
  const b=generate(seed,i,j)
  const mine=b.items.filter(o=>KIND.has(o.type))
  if(b.zone!=='River'){
   assert.equal(mine.length,0,mine[0]?.type+' placed in '+b.zone+', which is not the river')
   continue
  }
  chunks++
  // the chunks tools/connected.mjs, tools/modelsplit.mjs and tools/buried.mjs actually sample
  // ASK the shared sweep, never restate it - this line used to be a hand-copied mirror of
  // connected.mjs's loop (`i%2===0&&j%2===0`), so widening that loop left this stale and the check
  // went on reporting a gap that had just been closed. See tools/sweep.mjs.
  const seen=inSweep(seed,i,j)
  for(const o of b.items){
   if(o.gone||OWN.has(o.type)||PASSING.has(o.type))continue
   if(w.surface(o.x,o.y)!=='water')continue
   adrift.set(o.type,(adrift.get(o.type)||0)+1)
  }
  for(const o of mine){
   const [,where,,ww,ll]=KIND.get(o.type)
   items++
   placed.set(o.type,(placed.get(o.type)||0)+1)
   if(seen)sampled.set(o.type,(sampled.get(o.type)||0)+1)
   if(!example.has(o.type))example.set(o.type,{...o})
   assert(Math.abs(o.w-ww)<.001&&Math.abs(o.l-ll)<.001,o.type+' was placed at '+o.w+'x'+o.l
    +' and city/riverside.js RIVER says '+ww+'x'+ll)
   const here=w.surface(o.x,o.y),want=where==='bank'?'grass':'water'
   if(here!==want)wrong.push(o.type+' at '+b.id+' stands on '+here+' and wants '+want)
   // a model that SPANS the channel has to span water all the way across, not only at its middle
   if(where==='water')for(const e of [-1,1]){
    const q=w.surface(o.x+e*(ww/2-.3),o.y)
    if(q!=='water')wrong.push(o.type+' at '+b.id+' reaches onto '+q+' '+(ww/2).toFixed(1)+' m out')
   }
   // and nothing on a bank may stand in the road, which is the 6.6 m at either edge of a chunk
   if(where==='bank')for(const e of [-1,1])for(const f of [-1,1]){
    const q=w.surface(o.x+e*ww/2,o.y+f*ll/2)
    if(q==='road'||q==='bridge')wrong.push(o.type+' at '+b.id+' has a corner on the '+q)
   }
   // nor on top of the landing, its boat, the weir, the fields' wall or another of these
   for(const p of b.items){
    if(p===o||p.type==='coin'||p.type==='repair'||p.type==='vehicle')continue
    assert(Math.abs(p.x-o.x)>=(p.w+o.w)/2||Math.abs(p.y-o.y)>=(p.l+o.l)/2,
     o.type+' at '+b.id+' overlaps the '+p.type+' beside it')
   }
  }
 }
}
assert(chunks>250,'only '+chunks+' river chunks over '+seeds.length+' seeds - this is testing nothing')
assert.equal(wrong.length,0,wrong.length+' of '+items+' river model(s) are not on the surface they '
 +'declare:\n  '+wrong.slice(0,10).join('\n  ')+'\n\nA weir in a car park is worse than no weir. '
 +'city/riverside.js riverNature() tests the water itself before it places anything; if these are '
 +'wrong then that test is wrong, and surface() is the one thing that decides.')
let afloat=0
for(const v of adrift.values())afloat+=v
assert.equal(afloat,0,afloat+' item(s) that city/riverside.js did not place are standing in the river on '
 +seeds.length+' seeds - '+[...adrift].sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v).join(', ')+'.\n\n'
 +'Everything the river puts down asks the water first; these were put down by a file that does not know '
 +'the river is there. city/verge.js lays the fields\u2019 boundary at ROAD_EDGE+8.4, which was u = 15.0 '
 +'at a 6.6 m road half width - exactly the west waterline - and is u = 18.3 at 9.9, three metres into an '
 +'eighteen metre channel - and it places the roadside landmarks off the same measurement. The gate\u2019s '
 +'hay bales have been in the water at both widths, so they are older than the widening and want the same '
 +'fix. It is not a '
 +'river problem either: on seed 413 over 121x181 chunks, 2,068 sections of road edging now stand in '
 +'water or lava where 377 did, 442 pollarded willows in the Grand canal and 166 guard rails in a lava '
 +'pool among them. A wall down two thirds of the channel is also why the three 15 m models below cannot '
 +'be placed: they span the water, so clear() can only ever give them room along y.')

for(const [t] of KIND){
 assert(placed.get(t),'not one '+t+' was placed anywhere on '+seeds.length+' seeds of river')
 assert(sampled.get(t),t+' is placed '+placed.get(t)+' times and never once in a chunk that '
  +'tools/connected.mjs and tools/modelsplit.mjs sample (seed 413, i,j -56..56 step 2). Both of them '
  +'SKIP a type they find no example of, so every green run they print would say nothing at all about '
  +t+' - which is how a ford got into the game and outside every instrument (RENOVATION.md).')
}

// 3 and 4: the models themselves, built the way tools/connected.mjs builds them
const rec=()=>({ox:0,oy:0,oz:0,out:[],
 box(x,y,z,w,l,h,c){if(c&&w>0&&l>0)this.out.push([x,y,z,w,l,h])},
 line(){},poly(){},text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})
// how much of box A lies inside box C, as a fraction of A's own volume. One box at a time on purpose: a
// part half in each of two neighbours is a SEAM and is right; a part inside ONE of them is gone.
const inside=(A,C)=>{
 const ov=(ac,as,bc,bs)=>Math.max(0,Math.min(ac+as/2,bc+bs/2)-Math.max(ac-as/2,bc-bs/2))
 return ov(A[0],A[3],C[0],C[3])*ov(A[1],A[4],C[1],C[4])*ov(A[2]+A[5]/2,A[5],C[2]+C[5]/2,C[5])
  /Math.max(A[3]*A[4]*A[5],1e-9)}
const sunk=[],wobble=[]
let boxes=0
for(const [t,o] of example){
 let tops=new Set(),worst=0,worstAt=''
 for(let gx=0;gx<4;gx++)for(let gy=0;gy<4;gy++){
  const r=rec();prop(r,{...o,x:gx*3+.25,y:gy*5+.5,z0:0,g:0,base:0})
  assert(r.out.length>8,t+' draws only '+r.out.length+' box(es)')
  boxes=Math.max(boxes,r.out.length)
  tops.add(Math.max(...r.out.map(b=>b[2]+b[5])).toFixed(3))
  for(let a=0;a<r.out.length;a++)for(let c=0;c<r.out.length;c++){
   if(a===c)continue
   const f=inside(r.out[a],r.out[c])
   if(f>worst){worst=f;worstAt='#'+a+' in #'+c}
  }
 }
 if(worst>.85)sunk.push(t+': '+Math.round(worst*100)+'% of '+worstAt)
 // THE SILHOUETTE DOES NOT MOVE. Built at sixteen positions the drawn top must be the same number every
 // time, because models.js measured() caches it per shape and a position is not in that key.
 if(tops.size>1)wobble.push(t+' is drawn '+[...tops].join(' / ')+' m tall at different positions')
}
assert.equal(sunk.length,0,sunk.length+' river model(s) have a box sealed inside another box, which is a '
 +'draw call you paid for and can never see:\n  '+sunk.join('\n  ')+'\n\nA chunk mesh has no '
 +'subtraction: a hole is made by NOT DRAWING, a pool\u2019s water stacks UP from a floor wider than it, '
 +'and a shallow sits ON the water rather than level with it (RENOVATION.md). Box counts, palettes, '
 +'heights and photographs are all green either way - run `node tools/buried.mjs <type> --dump`.')
assert.equal(wobble.length,0,wobble.length+' river model(s) change height with their position:\n  '
 +wobble.join('\n  ')+'\n\nmodels.js measured() caches the drawn top per SHAPE - type, size, style, '
 +'orientation - and a position is not in that key, so the cutaway box and the light blockers would be '
 +'measured off one position and used at another. The single tallest box goes at a constant height off '
 +'the item\u2019s own h, and the hash decides what FILLS the silhouette (RENOVATION.md).')

console.log('river models: '+items+' placed over '+chunks+' river chunks on seeds '+seeds.join(', ')+' - '
 +[...KIND.keys()].map(t=>t+' '+placed.get(t)+'/'+sampled.get(t)).join(', ')+' (placed / in the chunks '
 +'the other checks sample). Every one on the surface it declares, '
 +[...KIND].filter(([,r])=>r[1]!=='bank').length+' in the channel and '
 +[...KIND].filter(([,r])=>r[1]==='bank').length+' on the bank; no box sealed inside another, and no '
 +'silhouette that moves with its position (worst model '+boxes+' boxes)')
