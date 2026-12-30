// IS THE PAINTER EVER ASKED? Every other check in this repository assumes it is.
//
// city/streets.js calls eventArt() - and through it the whole city/fauna-*.js chain - from exactly
// one place in the game, inside a loop over the chunks near the camera, behind a row of `continue`
// guards. tools/faunasplit.mjs, tools/ducks.mjs, tools/dolphins.mjs and tools/wildlife.mjs all call
// the painter THEMSELVES, with a chunk they picked themselves, so not one of them can tell you
// whether the game ever reaches it.
//
// It did not. `b.lake` was in that guard beside the two highway flags, so every lake and sea chunk
// was skipped before eventArt was reached, and everything that lives on water was drawn by nothing:
// the SWAN drew in 34 chunks of seed 413 and not one of them was ever asked for - the bird did not
// exist in the game - the heron lost 23 of its 24, and 170 Lake chunks and 61 of The Sound had ducks
// or a dolphin pod nobody has ever seen. Every check was green throughout. It was found by hooking
// the live painter in the running game and comparing what it drew inside a lake chunk against what
// eventArt said it would: 0 boxes against 89.
//
// So this check reads the GUARDS THEMSELVES out of streets.js and evaluates them against the real
// world, rather than knowing anything about lakes. Add a flag to that line and this fails the moment
// it makes an animal unreachable - which is the only way anybody was ever going to find out.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {fauna} from '../city/fauna.js'
import {knocked} from '../city/happenings.js'
// THE REAL GROUND, NOT A FLAT PLANE. This asks whether the game ever reaches the painter for a
// chunk an animal draws in, so which chunks it draws in has to be the real answer: a painter is free
// to decline a chunk on what it finds under it (fauna-livestock.js declines a duck pond on sloped
// ground, because a pond is one flat sheet of water). city/streets.js hands the painters `ground`
// from city/terrain.js; this handed them a flat plane. See AUDIT.md, "Every fauna check has been
// measuring a world that does not exist".
import {ground} from '../city/terrain.js'

const dir=new URL('../city/',import.meta.url)
const src=await readFile(new URL('streets.js',dir),'utf8')

// WHERE THE CALLS ARE. There may be more than one - a chunk kind can be served by its own branch -
// so what matters is not how many there are but whether EVERY chunk reaches one of them.
const calls=[...src.matchAll(/eventArt\(this,/g)]
assert(calls.length,'nothing in city/streets.js calls eventArt at all, so no animal is drawn anywhere '
 +'in the game - and every other check in this repository still passes')
const lastCall=calls[calls.length-1].index
const loopAt=src.lastIndexOf('for(const {b,d} of nearby){',lastCall)
assert(loopAt>=0&&loopAt<lastCall,'the loop that calls eventArt is no longer `for(const {b,d} of nearby){` '
 +'- find it and fix this locator rather than deleting the check')
const prefix=src.slice(loopAt,lastCall)

// Every `if(<expr>)continue` and `if(<expr>){...}continue` in front of the last call. A guard whose
// own body calls eventArt is not a guard at all - it is the call for that kind of chunk - so it is
// recorded as a SERVER instead, and a chunk it matches counts as reached.
// FIND THE GUARDS BY MATCHING BRACES, NOT BY MATCHING LINE BREAKS.
//
// This was a single regex whose block part was `(\{[^\n]*?\})?` - a body that had to fit on ONE
// LINE. The moment somebody fixed the very gate this check exists to catch, they wrote the fix as
// a multi-line block, nothing matched, and the check failed with "no continue guards found ...
// this pattern has stopped matching and the check is measuring nothing". Its own message called it
// correctly, which is the only reason it did not pass silently.
//
// That is the FOURTH check in this repository pinned to the exact shape of source text rather than
// to what the source does - after the gummies branch, the caravan branch and the verge counter. The
// pattern is always the same: a regex that encodes today's formatting, and a reformat that reads as
// a broken feature. The others were found because something looked wrong downstream; this one is
// worse, because a reachability check that cannot find the guards reports the world as unreachable.
//
// So: scan for the token `continue`, and for each one walk BACKWARDS over balanced braces to the
// `if(` that governs it. Line breaks, indentation and whether the body is braced are all invisible
// to that. The condition text is still compiled and evaluated against the real world below, which
// is the part of this check that was always right.
// Comments are stripped first: the explanation above this gate contains the WORD `continue` three
// times, and a scanner that reads prose finds guards that are not there.
const decomment=(t)=>t.replace(/\/\*[\s\S]*?\*\//g,' ').replace(/\/\/[^\n]*/g,' ')
const findGuards=(raw)=>{
 const text=decomment(raw), out=[]
 // Given the index just past a governing `)`, return its condition if an `if` really governs it.
 // Rejects `for(...)` and `while(...)`, which is the trap below.
 const condAt=(close)=>{
  if(text[close]!==')')return null
  let d=0,k=close
  for(;k>=0;k--){const c=text[k];if(c===')')d++;else if(c==='('){d--;if(!d)break}}
  if(k<0)return null
  const cond=text.slice(k+1,close)
  let q=k-1; while(q>=0&&/\s/.test(text[q]))q--
  return text.slice(q-1,q+1)==='if'?cond:null
 }
 const back=(k)=>{while(k>=0&&/\s/.test(text[k]))k--;return k}
 for(const m of text.matchAll(/\bcontinue\b/g)){
  // SHAPE ONE: `if(<cond>)continue` - the condition's paren is right there. Try this FIRST,
  // because shape two walks outwards and would sail straight past it to the enclosing for-loop.
  let cond=condAt(back(m.index-1)), body=''
  if(cond===null){
   // SHAPE TWO: the continue sits inside a braced block, `if(<cond>){ ...; continue }`. Walk back
   // to the brace that OPENS that block, counting depth so an inner {...} does not fool us, then
   // read the condition in front of it. The statement immediately before the continue is often a
   // call ending in `)` - that is why shape one must be tried and REJECTED first rather than
   // trusted: condAt() returns null for it because `eventArt` is not `if`.
   let k=m.index-1,depth=0,open=-1
   for(;k>=0;k--){const c=text[k];if(c==='}')depth++;else if(c==='{'){if(!depth){open=k;break}depth--}}
   if(open<0)continue
   body=text.slice(open,m.index)
   cond=condAt(back(open-1))
  }
  if(cond===null)continue
  out.push({cond,body})
 }
 return out
}
const all=findGuards(prefix).map(g=>[null,g.cond,g.body])
const mk=g=>{try{return {src:g,fn:new Function('b','d','t','try{return !!('+g+')}catch(e){return false}')}}
 catch(e){return assert.fail('a guard in streets.js will not compile here: '+g)}}
const served=all.filter(m=>(m[2]||'').includes('eventArt')).map(m=>mk(m[1]))
const skip=all.filter(m=>!(m[2]||'').includes('eventArt')).map(m=>mk(m[1]))
assert(all.length,'no `continue` guards found in front of the eventArt call. Either they are gone '
 +'(in which case say so here) or this pattern has stopped matching and the check is measuring nothing.')
const guards=skip.map(g=>g.src)

const w=new World(413)
const names=new Map()
for(const f of (await readdir(dir)).filter(n=>/^fauna-.*\.js$/.test(n))){
 const m=/^\/\/ CLAIMS:(.*)$/m.exec(await readFile(new URL(f,dir),'utf8'))
 if(m)for(const k of m[1].trim().split(/\s+/))names.set(k,f)
}
assert(names.size>5,'only '+names.size+' animals claimed, so this check is measuring nothing')

const TIMES=[0.4,3.1,7.3,11.9,17.2,23.5,31.1,40.3]
const reached=new Map(), blocked=new Map()
let chunks=0,skipped=0
for(let j=-26;j<=26;j++)for(let i=-26;i<=26;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B)
 if(!b)continue
 chunks++
 // the camera is ON this chunk, so distance is never the reason anything is skipped
 // served first: a chunk whose own branch calls eventArt is reached however many later
 // guards would have skipped it
 const gated=!served.some(g=>g.fn(b,0,7.3))&&skip.some(g=>g.fn(b,0,7.3))
 if(gated)skipped++
 const n=mix(413,i,j)
 for(const t of TIMES){
  const boxes=[]
  const s={box:(...a)=>boxes.push(a),hitNear:false,threats:[]}
  const g={t,seed:413,night:0,cards:new Set(),players:[{}],world:w}
  const got=fauna({s,g,b,n,G:ground,t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
  if(!got||!boxes.length)continue
  const m=gated?blocked:reached
  m.set(got,(m.get(got)||0)+1)
  break
 }
}
assert(chunks>1500,'only '+chunks+' chunks streamed, so the sweep found nothing to look at')

const dark=[...names.keys()].filter(k=>!reached.get(k)&&blocked.get(k))
assert(!dark.length,dark.map(k=>"'"+k+"' ("+names.get(k)+') draws in '+blocked.get(k)
 +' chunks of seed 413 and the game asks for NONE of them').join('; ')
 +'. city/streets.js skips those chunks before eventArt is reached, so the animal is in every check '
 +'in this repository and in none of the game. The guards are: '+skip.map(g=>g.src).join(' | '))

// and the ones that are mostly dark, which is the same fault in a milder form
const thin=[...names.keys()].filter(k=>reached.get(k)&&blocked.get(k)>reached.get(k)*4)
console.log('reached: '+guards.length+' guard(s) in front of the one eventArt call; '+skipped+' of '
 +chunks+' chunks skipped by them')
console.log('         all '+[...names.keys()].filter(k=>reached.get(k)||blocked.get(k)).length
 +' drawing claims are reachable'+(thin.length?'; mostly-blocked: '+thin.map(k=>k+' '+reached.get(k)
 +' reached / '+blocked.get(k)+' blocked').join(', '):''))
