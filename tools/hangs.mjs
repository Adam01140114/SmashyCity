#!/usr/bin/env node
// PROMOTED FROM A PROBE INTO A CHECK, because it is green on this world and it catches a fault
// nothing else in tools/ can see: a box the painter laid flat on ground it only sampled at ONE
// point, which hangs in the air at its downhill end. Baseline on the commit that promoted it:
// 0 of 102 claims hang, seed 413, radius 26. It is mutation-tested - reverting the arctic shadow
// painter to an untiled slab turns it red by name (snowGeese 0.59, ptarmigan 0.46, huskies 0.52).
//
// It found a real fault in already-merged code on its first chain-wide run: the husky sled's
// runner, a 1.4 m flat slab laid at the ground height of the sled's anchor. A box cannot be
// pitched, so on the Snowcap Divide the downhill end of the sled stood half a metre clear of the
// snow - a sled visibly flying, with every other check green.
//
// THREE THINGS THAT COST THE MOST TO GET RIGHT. Read these before you change anything here:
//  1. A FRESH World PER REGIME IS NOT OPTIONAL. Painters cache their chosen spot on the chunk
//     object, so painting flat and then real on the same chunk hands the second run the first
//     run's spot and the measurement is silently of nothing.
//  2. ONLY BOXES THE PAINTER MEANS TO LAY ON THE GROUND, and height alone does not identify them.
//     A lemming's head is 13 cm cubed sitting 6 cm up; on a 70 degree face it is 45 cm in the air
//     for the correct reason that it is in front of a body standing on a cliff. A skein 55 m up
//     scored 6 m of excess for being, correctly, in the sky. The test is a SLAB: intended <= 0.10,
//     height <= 0.16, and max(w,l) >= 3*h. Without it the real faults drown in the noise.
//  3. RADIUS MATTERS MORE THAN ANYTHING. At +-12 the mutation above scores ZERO hangs: every
//     number moves the right way and none crosses the threshold, because the steep country is
//     outside that window. Seed 413's Snowcap Divide is at chunk 25,0. Run it at +-26 or wider or
//     it will report that a slope bug does not exist because it never looked at a slope.
//
// The rule behind every fault it has found: ANYTHING PLACED AGAINST A PART THAT MOVES MUST READ
// THAT PART, NEVER A CONSTANT. That is the same sentence as the hashed-offset trap in
// city/models-n-rock.js and city/models-bamboo.js, arrived at from the other end.

// WHAT THE FLAT PLANE HIDES, PER ANIMAL.
//
//   node terrain-vs-plane.mjs <repo-root> [radius] [seed]
//   node terrain-vs-plane.mjs /Users/you/SmashyCity 26 413
//
// Six tools drive the fauna painters with `G:()=>0` and faunanan used to pass a sine wave, so every
// automated fauna measurement in this repository has been taken on ground that is not the game's.
// This is the evidence for what changes when that is fixed: it paints EVERY claim in the chain
// twice over the same chunks - once on the flat plane the tools use, once on city/terrain.js's real
// ground - and reports, per claim, how far the real-terrain run departs from the flat one.
//
// WHAT IT MEASURES, and why it needs no list of colours or names.
//
// Under `G:()=>0` a painter believes the ground is at height 0 everywhere, so for each box it emits
// `z - h/2` IS that box's intended height above the ground it thinks it is standing on. Under real
// terrain the same box, emitted in the same position in the same order, should still sit that far
// above the ground beneath it. So for each box:
//
//     intended = (z - h/2)                      from the flat run
//     actual   = (z - h/2) - lowestTerrainUnderItsOwnFootprint    from the real run
//     excess   = actual - intended
//
// A correct painter has excess ~ 0 for every box: it asked the world where the ground was and put
// the box that far above it. A painter that sampled the ground at ONE point and then drew a wide
// flat box has a large positive excess on a slope - the box hangs in the air at its downhill end.
// That is the fault that put a 5.2 m shadow slab five metres off the side of the Snowcap Divide
// with every check in the repository green, and it is invisible on a plane by construction.
//
// Boxes are paired BY INDEX between the two runs, which is the same thing faunanan's standing-vs-
// knocked comparison relies on: the painters emit in a fixed order. A claim whose two runs differ
// in box count is reported rather than compared, because the pairing would be meaningless.
//
// A FRESH WORLD PER REGIME, which is not optional. Painters cache their chosen spot on the chunk
// object (`b.arcFox`, `b.bugSoft`, ...). Painting the same chunk flat and then real would hand the
// second run the spot the first one picked, and the measurement would quietly be of nothing.
//
// READ-ONLY. It imports the chain and the world and writes nothing.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
// Defaults to the repository this file lives in, so it runs as a check with no arguments and
// still takes a root when it is used as a probe against another worktree.
const ROOT=(process.argv[2]||new URL('..',import.meta.url).pathname).replace(/\/$/,'')+'/'
const RAD=+(process.argv[3]||26), SEED=+(process.argv[4]||413)
const {World,B}=await import(ROOT+'city/world.js')
const {mix}=await import(ROOT+'city/region.js')
const {fauna}=await import(ROOT+'city/fauna.js')
const {knocked}=await import(ROOT+'city/happenings.js')
const {ground}=await import(ROOT+'city/terrain.js')

const FLAT=()=>0, REAL=(sd,x,y)=>ground(sd,x,y)
// the lowest real ground under a box's own footprint - nine samples, the same question a painter
// should be asking before it lays anything flat
function floorUnder(x,y,w,l){
 let lo=1e9
 for(const dx of [-w/2,0,w/2])for(const dy of [-l/2,0,l/2]){
  const q=ground(SEED,x+dx,y+dy); if(q<lo)lo=q
 }
 return lo
}
// a box whose intended height above ground is over this is CARRIED by the animal, not laid on the
// ground by it, and is not this probe's business.
const CARRY=.10
const TIMES=[7.3,19.1,2.4]
function sweep(G){
 const w=new World(SEED), out=new Map()
 for(let j=-RAD;j<=RAD;j++)for(let i=-RAD;i<=RAD;i++){
  w.stream(i*B,j*B,0);const b=w.at(i*B,j*B); if(!b)continue
  const n=mix(SEED,i,j)
  for(const t of TIMES){
   const bx=[]
   const s={box:(...a)=>bx.push(a),hitNear:false,threats:[],sky:{}}
   const g={t,seed:SEED,night:0,hour:13,cards:new Set(),players:[{}],world:w}
   const got=fauna({s,g,b,n,G,t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
   if(!got||!bx.length)continue
   const key=got+'@'+i+','+j+'@'+t
   out.set(key,{claim:got,boxes:bx})
  }
 }
 return out
}
const flat=sweep(FLAT), real=sweep(REAL)
const acc=new Map()
for(const [key,f] of flat){
 const r=real.get(key); if(!r)continue
 const a=acc.get(f.claim)||{worst:0,where:null,n:0,mismatch:0,fall:0,carried:0,laid:0}
 acc.set(f.claim,a)
 if(f.boxes.length!==r.boxes.length){a.mismatch++;continue}
 a.n++
 // how steep the ground this claim is standing on actually is, for context
 const xs=r.boxes.map(q=>q[0]), ys=r.boxes.map(q=>q[1])
 let lo=1e9,hi=-1e9
 for(let k=0;k<r.boxes.length;k+=Math.max(1,r.boxes.length>>3)){
  const q=ground(SEED,r.boxes[k][0],r.boxes[k][1]); if(q<lo)lo=q; if(q>hi)hi=q
 }
 if(hi-lo>a.fall)a.fall=hi-lo
 for(let k=0;k<f.boxes.length;k++){
  const fb=f.boxes[k], rb=r.boxes[k]
  const intended=fb[2]-fb[5]/2
  // ONLY THE BOXES THE PAINTER MEANS TO PUT ON THE GROUND.
  //
  // Without this the measure conflates two different things and the real faults drown. A rigid
  // animal standing on a slope legitimately has parts that do not touch the ground - a lemming's
  // head is 16 cm in front of its body and on a 70-degree face that is 45 cm of air, and nothing
  // is wrong. A skein of geese flying 55 m up crosses a whole hillside and scores 6 m of "excess"
  // for being, correctly, in the sky. Neither is visible to a player and neither is the fault.
  //
  // The fault is a box MEANT to lie on the ground that does not: a shadow, a track, a mat, a spoil
  // ring, a plinth, a wake. Those are the ones you can see hanging, because the eye reads them
  // against the surface they are supposed to be part of. They are told apart by what the painter
  // itself intended - under the flat plane, a box it means to lay on the ground sits within a few
  // centimetres of zero - so no list of names or colours is needed and the test does not care what
  // the animal is.
  // A SLAB, not merely a low box. Height alone is not enough: a lemming's head is 13 cm cubed and
  // sits 6 cm off the ground, so a height cutoff admits it, and on a 70-degree face that head is
  // 45 cm in the air for the entirely correct reason that it is 16 cm in front of a body standing
  // on a cliff. Nothing is wrong and nothing is visible. What IS visible is a THIN WIDE box - a
  // shadow, a track, a mat, a spoil ring, a wake - because the eye reads it against the surface it
  // is meant to be part of. Thin, wide, and meant to start at the ground: three conditions, no list.
  const thin=rb[5]<=.16, wide=Math.max(rb[3],rb[4])>=3*rb[5]
  if(intended>CARRY||!thin||!wide){a.carried++;continue}
  const actual=(rb[2]-rb[5]/2)-floorUnder(rb[0],rb[1],rb[3],rb[4])
  const excess=actual-intended
  a.laid++
  if(excess>a.worst){a.worst=excess;a.where=key
   a.box='0x'+Number(rb[6]).toString(16)+' '+[rb[3],rb[4],rb[5]].map(v=>+Number(v).toFixed(2)).join('x')
   a.idx=k}
 }
}
const rows=[...acc.entries()].map(([claim,a])=>({claim,...a})).sort((x,y)=>y.worst-x.worst)
console.log('terrain-vs-plane: seed '+SEED+', +-'+RAD+' chunks, '+TIMES.length+' clock times')
console.log('')
console.log('  claim            worst excess   ground fall   samples   ground-laid boxes tested')
console.log('                      (metres)     under it                 (excess = how far one sits')
console.log('                                                             above where it meant to)')
let bad=0
for(const r of rows){
 const flag=r.worst>.45?'  <-- HANGS':''
 if(r.worst>.45)bad++
 console.log('  '+r.claim.padEnd(16)+r.worst.toFixed(2).padStart(10)+r.fall.toFixed(1).padStart(14)
  +String(r.n).padStart(10)+String(r.laid).padStart(9)+(r.mismatch?' ('+r.mismatch+' count mismatch)':'')+flag)
 // name the box, so the finding is actionable rather than a number
 if(r.worst>.45)console.log('      worst box: #'+r.idx+'  '+r.box+'   at '+r.where)
}
console.log('')
console.log('CLEAN looks like: every excess under 0.10 m, and nothing over 0.45 m. An excess near the')
console.log('ground fall beside it is a box laid flat ACROSS a slope instead of following it - the fix')
console.log('is to sample the ground under the box\'s own footprint, and to tile anything over a metre.')
console.log('A claim with 0 ground-laid boxes lays nothing on the ground and is not measured here.')
console.log(bad+' of '+rows.length+' claim(s) hang off the terrain.')

// IT HAS TO FAIL, AND MINE DID NOT. This file was promoted from a probe, and a probe REPORTS while
// a check ASSERTS. It was landed with the reporting line above and no assertion, so it printed
// "1 of 114 claim(s) hang off the terrain" and exited 0 - and the run that promoted it was recorded
// as a PASS on the strength of that exit code. A check that cannot fail is the exact fault this
// repository has spent a night digging out of five other checks, written here by the person doing
// the digging. Promoting a probe means adding the assertion, not only moving the file.
assert(!bad,bad+' of '+rows.length+' claim(s) lay a box flat across a slope, so it hangs in the air '
 +'at its downhill end. The offender and its worst box are named above. The fix is to sample the '
 +'ground under that box\'s own footprint - the LOWEST ground under it, because sinking is '
 +'invisible and floating is the fault - and to tile anything over about a metre, since a box '
 +'cannot be pitched.')
