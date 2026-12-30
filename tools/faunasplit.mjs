// NO ANIMAL CLAIMED TWICE, AND NONE LEFT BEHIND.
//
// The exact mirror of tools/modelsplit.mjs, for the same reason and against the same failure. Every
// living thing used to be painted inside one else-if ladder in city/happenings.js. Twenty more of
// them, written by several agents at once, cannot go in one ladder - so they go in city/fauna-*.js,
// one owner per file, asked by the chain in city/fauna.js BEFORE that ladder runs.
//
// Two ways that arrangement goes wrong silently, and this is what catches them:
//
//  1. A GROUP IS COPIED RATHER THAN CUT. The chain wins, so the branch left in happenings.js never
//     runs again - and the next person renovates the dead copy and loses the work with nothing to
//     say so. That is not a hypothetical: it is written up in city/models-rock.js about `island`.
//  2. A FILE IS WRITTEN AND NEVER ASKED. A fauna file that is not in CHAIN draws nothing at all,
//     and every other check in this repository passes, because nothing else ever asks whether an
//     animal that should be in the world actually appears in it.
//
// So this reads the CLAIMS line out of every fauna file, insists each name is claimed once, insists
// the file is in the chain, and then BUILDS THE WORLD and insists each claim actually puts boxes on
// the ground somewhere. A claim nothing draws fails here.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
// THE REAL GROUND, NOT A FLAT PLANE.
//
// Both sweeps below drove the painters with a flat plane, G returning zero everywhere.
// city/streets.js hands them `ground` from city/terrain.js - the real terrain of the real world. A
// painter is entitled to decide what it draws, and where, from what it finds under it: a goat wants
// a crag, a nest wants a roof, a wader wants the waterline. On a flat plane every one of those
// decisions is taken against a world that does not exist, so "this claim draws boxes somewhere" was
// an answer about somewhere else.
// See AUDIT.md, "Every fauna check has been measuring a world that does not exist".
import {ground} from '../city/terrain.js'

const dir=new URL('../city/',import.meta.url)
const files=(await readdir(dir)).filter(f=>/^fauna-.*\.js$/.test(f))
assert(files.length,'there are no city/fauna-*.js files at all, so this check is measuring nothing')

const chainSrc=await readFile(new URL('fauna.js',dir),'utf8')
const owner=new Map()
for(const f of files){
 const src=await readFile(new URL(f,dir),'utf8')
 const m=/^\/\/ CLAIMS:(.*)$/m.exec(src)
 assert(m,f+' has no "// CLAIMS: <names>" line. Every fauna file has to say which animals it owns, '
  +'or nothing can tell whether one has been claimed twice or dropped.')
 const names=m[1].trim().split(/\s+/).filter(Boolean)
 assert(names.length,f+' claims nothing')
 for(const k of names){
  assert(!owner.has(k),"'"+k+"' is claimed by both "+owner.get(k)+' and '+f
   +' - the chain asks them in order, so one of them silently never draws again')
  owner.set(k,f)
 }
 // it has to be in the chain, or it is a file nobody ever asks
 const fn=/export function ([A-Za-z0-9_]+)\s*\(/.exec(src)
 assert(fn,f+' exports no painter function')
 // INSIDE THE CHAIN ARRAY, not just somewhere in the file. Looking at the whole of fauna.js passed
 // on `const CHAIN=[]`, because the import line still names the painter - the check was reading the
 // import and calling it wiring.
 const arr=/const CHAIN=\[([^\]]*)\]/.exec(chainSrc)
 assert(arr,'city/fauna.js has no CHAIN array')
 assert(arr[1].split(',').map(x=>x.trim()).includes(fn[1]),
  fn[1]+' ('+f+') is not in the CHAIN array in city/fauna.js, so it is never asked and draws '
  +'nothing. Every other check in this repo passes on that.')
}

// NOTHING LEFT BEHIND. A claim must not still be matched in happenings.js's own ladder.
const hap=await readFile(new URL('happenings.js',dir),'utf8')
const ladder=hap.slice(hap.indexOf('export function eventArt'))
for(const [k,f] of owner){
 assert(!new RegExp('\\}else if\\('+k+'\\(b,n\\)\\)').test(ladder),
  "'"+k+"' moved to "+f+' but a branch for it is still in the eventArt ladder in happenings.js. The '
  +'chain is asked first, so that branch is dead code - delete it rather than leave it to be renovated.')
}

// AND EVERY CLAIM REALLY DRAWS. The chain is asked directly, chunk by chunk, and reports the NAME
// of the group that drew - so this counts per claim rather than per chunk.
//
// The first version of this block counted chunks where the box list changed between two clock
// times, and it passed on a painter with `return false` as its first statement: flags, level
// crossings, sailboats and the ducks all move too, so "438 chunks have something alive in them"
// stayed true with every herd in the game switched off. A measurement that cannot tell the thing
// it is about from the scenery around it is not a measurement.
const w=new World(413)
const {fauna}=await import('../city/fauna.js')
const {knocked}=await import('../city/happenings.js')
const drawn=new Map()
let chunks=0,painted=0
for(let j=-26;j<=26;j++)for(let i=-26;i<=26;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B)
 if(!b)continue
 chunks++
 const n=mix(413,i,j),boxes=[]
 const s={box:(x,y,z,ww,l,h,c)=>boxes.push({x,y,z,w:ww,l,h,c}),hitNear:false,threats:[]}
 const g={t:7.3,seed:413,night:0,cards:new Set(),players:[{}],world:w}
 const plain=(...a)=>s.box(...a)
 const got=fauna({s,g,b,n,G:ground,t:g.t,x:b.x+24,y:b.y,plain,knocked,mod:(v,m)=>(v%m+m)%m})
 if(!got)continue
 // NOT per chunk: a herd is phase-gated on the clock, so at any one moment some of the chunks it
 // owns legitimately have it out of frame (`if(phase<0||phase>8)continue`). The question is whether
 // the claim ever draws at all, which is asked over the whole sweep below.
 if(!boxes.length)continue
 painted++
 drawn.set(got,(drawn.get(got)||0)+1)
}
assert(chunks>1500,'only '+chunks+' chunks streamed - the sweep found nothing to look at')

// A SECOND, WIDER LOOK BEFORE FAILING ANYBODY.
//
// The sweep above is +-26 chunks of seed 413, which is 2,809 of them and plenty for a common animal.
// It is NOT plenty for a rare one: an animal that lives in a zone which happens not to occur near
// the origin draws nothing here and is perfectly correct. With a handful of animals that never came
// up; with a hundred of them it is certain, and a check that fails honest work teaches people to
// ignore it - which is worse than not having it.
//
// So a claim that drew nothing gets a wider sweep of its own, and only then is it called missing.
// This costs nothing in the normal case, because the wide sweep only runs for claims that scored
// zero, and when everything is placed properly that is none of them.
const zero=[...owner.keys()].filter(k=>!drawn.get(k))
if(zero.length){
 console.log('        ('+zero.length+' claim(s) drew nothing in +-26; looking again over +-60 before failing them)')
 for(let j=-60;j<=60;j+=1)for(let i=-60;i<=60;i+=1){
  if(Math.abs(i)<=26&&Math.abs(j)<=26)continue          // already looked there
  if(!zero.some(k=>!drawn.get(k)))break
  w.stream(i*B,j*B,0);const b=w.at(i*B,j*B)
  if(!b)continue
  const n=mix(413,i,j),boxes=[]
  const s={box:(x,y,z,ww,l,h,c)=>boxes.push({x,y,z,w:ww,l,h,c}),hitNear:false,threats:[]}
  const g={t:7.3,seed:413,night:0,cards:new Set(),players:[{}],world:w}
  const got=fauna({s,g,b,n,G:ground,t:g.t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
  if(got&&boxes.length&&zero.includes(got))drawn.set(got,(drawn.get(got)||0)+1)
 }
}

for(const [k,f] of owner)
 assert(drawn.get(k),"'"+k+"' is claimed by "+f+' and never drew in ANY of the chunks swept, out to '
  +'+-60 of the origin on seed 413. Either its predicate accepts no chunk in this world, or something '
  +'earlier in the chain is taking every chunk it wants, or the painter is not reached at all.')

console.log('fauna: '+files.length+' file(s), '+owner.size+' animals claimed, none twice and none left '
 +'behind in happenings.js')
console.log('        '+painted+' of '+chunks+' chunks got an animal, and every claim drew in at least one')
console.log('        '+[...owner].map(([k,f])=>k+' '+(drawn.get(k)||0)+' ('+f.replace('fauna-','').replace('.js','')+')').join(', '))
