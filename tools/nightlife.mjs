// IS THERE ANYTHING ALIVE OUT THERE AT THREE IN THE MORNING?
//
// tools/faunasplit.mjs builds the world ONCE, at one moment, and asks whether every claim drew. Its
// moment is `const g={t:7.3,seed:413,night:0,...}` with no hour in it at all, which every painter in
// city/fauna-*.js reads as one o'clock in the afternoon (`g.hour ?? 13`, the convention happenings.js
// set). That is a fine question and it is not this one.
//
// An animal that is only out at night is INVISIBLE to a check that builds the world at one fixed
// hour. Write one, wire it into the chain, and faunasplit says "claimed by city/fauna-sky.js and
// never drew in any of the 2809 chunks swept" - which at least fails loudly. The worse version is
// the other way round: an animal that draws a stump, a perch or a nest at every hour and only ever
// has its ANIMAL out at night. Then faunasplit is satisfied, the claim is green, and the thing a
// player was promised is not in the world at any hour they actually drive through it. Nothing in
// this repository asks that question, which is why this file exists.
//
// So: the chain, over the whole 24 hours, and three things that can fail.
//
//   1. EVERY CLAIM DRAWS AT SOME HOUR. Stronger than faunasplit's one o'clock: a claim that draws at
//      no hour at all is dead however it is gated.
//   2. THE WORLD IS NEVER EMPTY. No hour of the day may be left with less than a quarter of the
//      animal chunks the busiest hour has. Take the deer out after dark and this goes red.
//   3. AN HOUR-GATED CLAIM IS NOT GATED TO NOTHING. A claim that draws in some hours and not others
//      must still have a decent stretch of the day - two hours out of twenty-four is a feature
//      nobody will ever meet, and is almost always a sign the gate is inverted or off by a factor.
//
// It also PRINTS the hour profile of every claim, which is the only place in this repository that
// says when each animal is actually in the world. That table is the point as much as the asserts.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {fauna} from '../city/fauna.js'
import {knocked} from '../city/happenings.js'
// THE REAL GROUND, NOT A FLAT PLANE. This swept with a flat plane, G returning zero everywhere, and
// city/streets.js hands the painters `ground` from city/terrain.js. An hour gate is not the only
// thing that decides whether an animal is out: a painter may also want a level spot, a crag or a
// waterline, and on a flat plane it is answering about a world that does not exist. See AUDIT.md,
// "Every fauna check has been measuring a world that does not exist".
import {ground} from '../city/terrain.js'

const dir=new URL('../city/',import.meta.url)
const files=(await readdir(dir)).filter(f=>/^fauna-.*\.js$/.test(f))
assert(files.length,'there are no city/fauna-*.js files, so this check is measuring nothing')
const claims=new Set()
for(const f of files){
 const m=/^\/\/ CLAIMS:(.*)$/m.exec(await readFile(new URL(f,dir),'utf8'))
 assert(m,f+' has no "// CLAIMS: <names>" line')
 for(const k of m[1].trim().split(/\s+/).filter(Boolean))claims.add(k)
}

// The same window as faunasplit, and it has to be: the candy biome only reaches this sweep at the
// corners, and a smaller one lost 'sweets' entirely and failed for the wrong reason. The chunks are
// streamed ONCE and the clock is moved over them, which is what makes 24 passes affordable.
const W=26
const w=new World(413)
const HOURS=Array.from({length:24},(_,h)=>h)
// hours -> chunks with an animal, and claim -> set of hours it drew in
const byHour=new Map(HOURS.map(h=>[h,0]))
const byClaim=new Map()
let chunks=0
for(let j=-W;j<=W;j++)for(let i=-W;i<=W;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B)
 if(!b)continue
 chunks++
 const n=mix(413,i,j)
 for(const h of HOURS){
  let count=0
  const s={box:()=>count++,hitNear:false,threats:[]}
  // `night` is given the same way city/sky.js works it out, so a painter that reads one or the
  // other is told the same story by both - otherwise this sweep would be testing a world that
  // cannot happen.
  const g={t:7.3,seed:413,hour:h,night:(h>=20.6||h<5)?1:0,cards:new Set(),players:[{}],world:w}
  const got=fauna({s,g,b,n,G:ground,t:g.t,x:b.x+24,y:b.y,
   plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
  if(!got||!count)continue
  byHour.set(h,byHour.get(h)+1)
  if(!byClaim.has(got))byClaim.set(got,new Set())
  byClaim.get(got).add(h)
 }
}
assert(chunks>1200,'only '+chunks+' chunks streamed - the sweep found nothing to look at')

// A WIDER LOOK BEFORE FAILING ANYBODY - the same escape tools/faunasplit.mjs has, and this file was
// RED ON MAIN for want of it.
//
// +-26 is 2,809 chunks, which is plenty for a common animal and is NOT plenty for a rare one. The
// giant panda lives in the Bamboo grove and there is no grove within +-26 of the origin on seed 413:
// it drew at none of the 24 hours here and was perfectly correct, and this check called it dead.
// faunasplit.mjs hit the identical wall and solved it the identical way - it reports '12 claim(s)
// drew nothing in +-26' and looks again over +-60 - so with thirty animals added at once this file
// was always going to go red next, and it did.
//
// Only claims that scored ZERO are looked for, so the cost is paid only when there is something to
// find. byHour is deliberately NOT added to: it is a density measured over one fixed window, and
// mixing in a second window of different size would make 'the quietest hour' a number about nothing.
const zero=[...claims].filter(k=>!byClaim.has(k))
if(zero.length){
 console.log('           ('+zero.length+' claim(s) drew at no hour in +-'+W+': '+zero.sort().join(', ')
  +' - looking again over +-60 before failing them)')
 const wide=new Set(zero)
 for(let j=-60;j<=60;j++)for(let i=-60;i<=60;i++){
  if(Math.abs(i)<=W&&Math.abs(j)<=W)continue          // already looked there
  w.stream(i*B,j*B,0);const b=w.at(i*B,j*B)
  if(!b)continue
  const n=mix(413,i,j)
  for(const h of HOURS){
   let count=0
   const s={box:()=>count++,hitNear:false,threats:[]}
   const g={t:7.3,seed:413,hour:h,night:(h>=20.6||h<5)?1:0,cards:new Set(),players:[{}],world:w}
   const got=fauna({s,g,b,n,G:ground,t:g.t,x:b.x+24,y:b.y,
    plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
   if(!got||!count||!wide.has(got))continue
   if(!byClaim.has(got))byClaim.set(got,new Set())
   byClaim.get(got).add(h)
  }
 }
}

// 1. every claim draws at SOME hour
for(const k of claims)
 assert(byClaim.has(k),"'"+k+"' drew at none of the 24 hours in "+chunks+' chunks. Either its '
  +'predicate accepts no chunk in this world, or whatever gates it by the clock is never open.')

// 2. the world is never empty
const counts=HOURS.map(h=>byHour.get(h))
const best=Math.max(...counts), worst=Math.min(...counts)
const worstHour=HOURS[counts.indexOf(worst)]
assert(worst>=best*.25,'at '+worstHour+':00 only '+worst+' chunks have an animal in them against '
 +best+' at the best hour. The world empties out at that hour, which is the one thing a day/night '
 +'cycle must not do to the wildlife.')

// 3. an hour-gated claim still has a decent stretch of the day
for(const [k,hrs] of byClaim)
 assert(hrs.size>=4,"'"+k+"' is only in the world for "+hrs.size+' hour(s) of the 24 ('
  +[...hrs].sort((a,b)=>a-b).join(', ')+'). That is too narrow a window for a player to ever meet '
  +'it - check the gate is the right way round.')

const band=hrs=>{
 const set=new Set(hrs)
 return HOURS.map(h=>set.has(h)?'#':'.').join('')
}
console.log('nightlife: '+claims.size+' claims over 24 hours in '+chunks+' chunks · every claim draws '
 +'at some hour · the quietest hour ('+worstHour+':00) still has '+worst+' of '+best)
console.log('           hour  000000000011111111112222')
console.log('                 012345678901234567890123')
for(const k of [...byClaim.keys()].sort())
 console.log('           '+k.padEnd(9)+' '+band(byClaim.get(k))+'  '+byClaim.get(k).size+'h')
