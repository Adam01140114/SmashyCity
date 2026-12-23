// The sea, and whether every stretch of water feels the same.
//
// Robert: "also give the coeans an overhaul, i want real water/wave typa physics".
//
// What was there: waveAmp returned exactly .1 unless the point sat inside one of the rare ocean
// regions, where it ramped to .55. Measured over a 4800 m square, only 4.3% of the world ever got
// more than that - so the bay, the sound, the lakes, the canals and the open Atlantic all heaved by
// the same 9 cm, which on an 8.6 m boat is nothing at all.
//
// What it is now: the swell comes from what the water IS (its zone) and how OPEN it is (how much
// water rings it), so an ocean heaves, a sound rolls, a lake ripples and a canal barely moves.
//
// This check does not assert particular numbers for particular places - that would be writing the
// table twice. It asserts the SHAPE the feature exists to have: that the water is graded at all, that
// the grading runs the right way round, and that no sheltered water heaves like the open sea. The
// last one is here because it was a real bug: three lakes came out at 1.45 m, the same as the
// Atlantic, because an ocean region lifted them without regard to what they were. The maximum looked
// perfectly correct while those lakes were wrong, which is why this prints every zone, not the worst.
import assert from 'assert'
import {World} from '../city/world.js'
import {swellAmp,SWELL,SWELL_DEFAULT,SWELL_FLOOR} from '../city/swell.js'

const SEED=413, B=48
const w=new World(SEED), cache=new Map()
const byZone=new Map()
let water=0, scanned=0
for(let x=-3200;x<=3200;x+=64)for(let y=-3200;y<=3200;y+=64){
 scanned++
 let s,z
 try{w.stream(x,y,0);s=w.surface(x,y);z=w.at(x,y)?.zone}catch(e){continue}
 if(s!=='water')continue
 water++
 const a=swellAmp(w,SEED,x,y,cache)
 if(z&&(!byZone.has(z)||a>byZone.get(z)))byZone.set(z,a)
}
assert(water>60,'only '+water+' water points found over '+scanned+' - the sweep is not reaching the sea')
assert(byZone.size>=5,'only '+byZone.size+' kinds of water found; the grading cannot be judged')

const rows=[...byZone].sort((a,b)=>b[1]-a[1])
const top=rows[0][1], bottom=rows[rows.length-1][1]

// 1. the water is graded at all: the liveliest stretch is far above the stillest
assert(top>bottom*4,'the sea is nearly flat everywhere: the liveliest water is '+top.toFixed(2)
 +' and the stillest '+bottom.toFixed(2)+' - that is the single-number sea this replaced')

// 2. the open sea is the liveliest thing in the world, not a lake or a canal
const sea=rows.filter(([z])=>SWELL[z]>=.8).map(([,a])=>a)
if(sea.length)assert(Math.max(...sea)>=top-1e-9,'something sheltered heaves harder than the open sea:'
 +' the biggest swell is '+rows[0][0]+' at '+top.toFixed(2))

// 3. no stretch of water may heave beyond what that kind of water is worth. This is the lake bug.
for(const [z,a] of rows){
 const cap=(SWELL[z]!==undefined?SWELL[z]:SWELL_DEFAULT)+1e-6
 assert(a<=cap,z+' heaves at '+a.toFixed(2)+' m, past the '+cap.toFixed(2)
  +' that kind of water is worth - an ocean region is lifting it without regard to what it is')
}
// 4. and none may fall below the floor, which is what keeps a canal from being glass
for(const [z,a] of rows)assert(a>=SWELL_FLOOR-1e-9,z+' is at '+a.toFixed(3)+', under the floor')

console.log('swell: '+water+' water points over '+scanned+', '+rows.length+' kinds of water, '
 +top.toFixed(2)+' m down to '+bottom.toFixed(2)+' m')
for(const [z,a] of rows)console.log('       '+a.toFixed(2).padStart(5)+'  '+z)
