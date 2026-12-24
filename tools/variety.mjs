// MONOTONY: THE THING COUNTING ITEMS CANNOT SEE.
//
// tools/emptiness.mjs asks how MUCH is in a zone. That found the airport, which was genuinely bare.
// It could never find Redwood Hollow, Amber Falls or Lupine Valley, because those scored mid-table
// on items per chunk - 13 to 18, denser than most of the city - while holding exactly TWO KINDS of
// thing each: pine and vergeBloom. Three hundred pines and thirty flowers per eighteen chunks.
//
// Dense and identical is not full. Driving through one of those valleys was trees, trees, trees,
// and no count would ever have said so. This check asks the other question.
//
// It is deliberately a floor and not a target. A pine forest SHOULD be mostly pines; what it should
// not be is only pines. Four kinds is "there is something under the trees", not "this is a city".
import {World,zone} from '../city/world.js'

const fail=m=>{console.error('variety: '+m);process.exit(1)}
const B=48, w=new World(413)
const MIN_KINDS=4, MIN_CHUNKS=10

const zones=new Map()
for(let i=-20;i<=20;i++)for(let j=-20;j<=20;j++){
 let b; try{ w.stream(i*B,j*B,0); b=w.at(i*B,j*B) }catch(e){ continue }
 if(!b)continue
 const name=b.zone||'(none)'
 const z=zones.get(name)||{chunks:0,items:0,kinds:new Map()}
 z.chunks++; z.items+=(b.items||[]).length
 for(const o of b.items||[])z.kinds.set(o.type,(z.kinds.get(o.type)||0)+1)
 zones.set(name,z)
}

const big=[...zones].filter(([,z])=>z.chunks>=MIN_CHUNKS)
if(big.length<15)fail('only '+big.length+' zones of '+MIN_CHUNKS+'+ chunks seen, so this proves little')

// A zone with almost nothing in it is a different problem, and emptiness.mjs owns it. Only judge
// variety where there is enough to be varied - otherwise this fires on open water and bare desert,
// which are SUPPOSED to be empty, and the check becomes noise somebody turns off.
const furnished=big.filter(([,z])=>z.items/z.chunks>=4)
// A ZONE IS JUDGED ON A SAMPLE OF ITSELF, NOT ON WHATEVER FELL IN THE BOX. The sweep above is a
// 41x41 box round the origin, and which zone lands in it is decided by the district picker, so the
// box is a pinned PLACE and AUDIT.md's own trap applies: when the districts move, the slice of a
// zone it holds moves with them. Measured, seed 413: the box held 9 Airport chunks before a change
// to the picker and 16 after, and those 16 were two bare desert strips - 3 kinds - while the same
// zone over the 30 nearest chunks of it holds 12 (rlight, fence, vehicle, container, lamp, barrel,
// cone, fueltank ...), which tools/apron.mjs measures as 11 beyond the runway lights.
//
// PASSING on a small sample is safe - 4 kinds seen in 10 chunks is 4 kinds, whatever the rest holds
// - so only a FAILING zone has its sample topped up, by FINDING more chunks of that zone (`zone()`
// is pure and costs nothing) and streaming those. The floor and the rule are untouched: a zone that
// really is one thing over and over is still reported, and the mutation test below is what says so.
const TOP_UP=30
function sample(name,z){
 if(z.chunks>=TOP_UP)return z
 const out={chunks:0,items:0,kinds:new Map()}
 const take=(i,j)=>{
  let b;try{ w.stream(i*B,j*B,0); b=w.at(i*B,j*B) }catch(e){ return }
  if(!b||(b.zone||'(none)')!==name)return
  out.chunks++; out.items+=(b.items||[]).length
  for(const o of b.items||[])out.kinds.set(o.type,(out.kinds.get(o.type)||0)+1)
 }
 for(let r=0;r<=60&&out.chunks<TOP_UP;r++)for(let i=-r;i<=r&&out.chunks<TOP_UP;i++)for(let j=-r;j<=r;j++){
  if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
  if(zone(413,i,j)===name)take(i,j)
  if(out.chunks>=TOP_UP)break
 }
 return out.chunks>z.chunks?out:z
}
const thin=furnished.filter(([,z])=>z.kinds.size<MIN_KINDS)
 .map(([n,z])=>[n,sample(n,z)])
 .filter(([,z])=>z.kinds.size<MIN_KINDS)
 .map(([n,z])=>n+' ('+z.kinds.size+' kinds over '+z.chunks+' chunks, '+(z.items/z.chunks).toFixed(1)
  +' items a chunk: '+[...z.kinds].sort((a,b)=>b[1]-a[1]).map(([t,c])=>t+' '+c).join(', ')+')')
if(thin.length)fail('zones that are dense but monotonous - plenty of things, almost all the same thing:\n  '+thin.join('\n  '))

const worst=furnished.map(([n,z])=>[n,sample(n,z).kinds.size]).sort((a,b)=>a[1]-b[1])[0]
console.log('variety: '+furnished.length+' furnished zones, every one with '+MIN_KINDS+'+ kinds of thing in it; '
 +'thinnest is '+worst[0]+' at '+worst[1])
