// The countryside's middle layer - the plan's Stage C.
//
// Measured before any of it was written, items per chunk and how many kinds:
//
//   Old town        30.3 items   32 kinds
//   Freight yards   31.5         29
//   Cathedral Woods  6.3          2
//   Fernwood         4.6          6
//   Twin Forks       1.5          2
//
// The countryside was not empty - pines, marker posts, drystone, field fencing - but almost nothing
// in it had been PUT there by anyone. A road through farmland with no barn on it is scenery; a road
// with a barn, a stack of cut logs and somebody's dead car in the hedge is a place where people live.
//
// Five roadside set-pieces now appear on country roads: a barn and a produce stall on farmland, a log
// stack and a fire lookout in the woods, and a car nobody came back for almost anywhere that is not
// desert, lava, sweets or army.
import assert from 'assert'
import {World} from '../city/world.js'

const SEED=413,B=48
// Keep this in step with the set-pieces in verge.js. It went stale the moment silos and windpumps
// were added: the sweep reported the total DROPPING from 49 to 33 and both new kinds at zero, which
// looked like a placement bug and was a counting one - the new pieces were being placed perfectly and
// taking the slots the counted ones used to have.
const KINDS=['roadbarn','logstack','firetower','farmstall','hedgewreck','silo','windpump']
const w=new World(SEED)
let chunks=0,country=0,withPiece=0
const found=new Map()
// Every chunk, not every other one. The sweep was sampling a quarter of the world, which was plenty
// while five kinds shared every country road - but the farm pieces only appear on actual FARMLAND,
// which is 323 of 1639 country-road chunks, so a quarter of that is too thin to see all of them.
for(let i=-34;i<=34;i++)for(let j=-34;j<=34;j++){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(!c)continue
 chunks++
 const items=c.items||[]
 // where this can apply at all: a country road, which is what carries poles and marker posts
 if(!items.some(o=>o.type==='linepole'||o.type==='markerpost'))continue
 country++
 let got=false
 for(const o of items)if(KINDS.includes(o.type)){found.set(o.type,(found.get(o.type)||0)+1);got=true}
 if(got)withPiece++
}
assert(country>120,'only '+country+' country-road chunks found over '+chunks+' - the sweep is wrong')

// 1. every kind actually turns up somewhere in the world
const missing=KINDS.filter(k=>!found.has(k))
assert(!missing.length,missing.join(', ')+' never appears anywhere: a set-piece that is only ever '
 +'chosen and never placed is not in the game')

// 2. often enough to meet, rarely enough to be an event. Measured against COUNTRY-ROAD chunks, not
//    against every chunk - the first count used all 1225 and said "one every 30", which was counting
//    city chunks where none of this can apply. A denominator is a claim too.
const every=country/Math.max(1,withPiece)
assert(every<16,'a roadside set-piece every '+every.toFixed(1)+' country-road chunks is too rare to '
 +'meet: that is most of a kilometre of nothing')
assert(every>3.5,'a set-piece every '+every.toFixed(1)+' chunks is wallpaper, not an event')

// 3. and no single kind may be most of them
const tot=[...found.values()].reduce((a,b)=>a+b,0)
for(const [k,n] of found)assert(n/tot<.6,k+' is '+(100*n/tot).toFixed(0)+'% of every set-piece in the '
 +'world - the countryside would be one thing repeated')

console.log('stage C: '+tot+' roadside set-pieces over '+country+' country-road chunks, one every '
 +every.toFixed(1)+'  ('+[...found].sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+' '+n).join(', ')+')')
