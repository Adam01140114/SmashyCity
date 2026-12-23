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
import {World} from '../city/world.js'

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
const thin=furnished.filter(([,z])=>z.kinds.size<MIN_KINDS)
 .map(([n,z])=>n+' ('+z.kinds.size+' kinds, '+(z.items/z.chunks).toFixed(1)+' items a chunk: '
  +[...z.kinds].sort((a,b)=>b[1]-a[1]).map(([t,c])=>t+' '+c).join(', ')+')')
if(thin.length)fail('zones that are dense but monotonous - plenty of things, almost all the same thing:\n  '+thin.join('\n  '))

const worst=furnished.map(([n,z])=>[n,z.kinds.size]).sort((a,b)=>a[1]-b[1])[0]
console.log('variety: '+furnished.length+' furnished zones, every one with '+MIN_KINDS+'+ kinds of thing in it; '
 +'thinnest is '+worst[0]+' at '+worst[1])
