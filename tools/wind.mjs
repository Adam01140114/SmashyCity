// ONE WIND: the three things that move on their own must agree about which way it is blowing.
//
// This is a check about COHERENCE, not about any single effect. Each of smoke, steam and the flag
// looked fine on its own before; what was wrong was that a street could have the smoke drifting one
// way and the steam another, which reads as three animations near each other rather than weather.
//
// So the check is: at one moment, do they all lean the same way - and does that way wander over
// time rather than sitting still? Both halves matter. A wind that is shared but constant is a
// diorama; a wind that moves but is not shared is still three accidents.
import {windAt,windX,windY} from '../city/happenings.js'

const fail=m=>{console.error('wind: '+m);process.exit(1)}

// 1. It moves. Sampled over an hour, the direction must sweep a real arc, not sit at one angle.
const angles=[]
for(let t=0;t<3600;t+=37)angles.push(windAt(t))
const lo=Math.min(...angles),hi=Math.max(...angles)
if(hi-lo<1.4)fail('the wind barely turns over an hour: '+(hi-lo).toFixed(2)+' radians, wanted 1.4+')

// 2. It is not a clock hand. The first try at this compared windAt(t) to windAt(t+600) and was
//    BLIND: a steady sweep like t*.0105 never repeats its NUMBER, even though it comes back to the
//    same DIRECTION every 2 pi. Mutation-testing caught that, which is the whole reason for doing
//    it. So compare the direction vector, which is what the world actually sees, and require that
//    the wind does not keep returning to where it was at a fixed lag.
const bearing=t=>[windX(t),windY(t)]
const apart=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
let repeats=0,n=0
for(let lag of [300,600,900]) for(let t=0;t<3600;t+=60){
 n++
 if(apart(bearing(t),bearing(t+lag))<.05)repeats++
}
if(repeats>n*.2)fail('the wind sweeps like a clock hand: '+repeats+' of '+n+' samples return to the same bearing at a fixed lag')

// 2b. And it does not SPIN. The bearing-repeat test above samples once a minute, so a wind that
//     turns a full circle every twenty seconds aliases straight past it - mutation-testing caught
//     that too, on the second pass. The invariant that actually says "this is weather and not a
//     weathervane in a gale" is a bound on how fast the direction may turn. Two sines of amplitude
//     .8 and .55 at .037 and .011 can manage .0356 rad/s at the very most, so .08 leaves plenty of
//     room to retune the wind without touching this check, and still fails anything that spins.
let fastest=0
for(let t=0;t<3600;t+=.5)fastest=Math.max(fastest,Math.abs(windAt(t+.5)-windAt(t))/.5)
if(fastest>.08)fail('the wind spins rather than wandering: up to '+fastest.toFixed(3)+' radians a second, wanted under .08')

// 3. x and y are one direction, not two independent wobbles: they must stay on the unit circle.
for(let t=0;t<600;t+=7){
 const r=Math.hypot(windX(t),windY(t))
 if(Math.abs(r-1)>1e-9)fail('windX/windY are not a direction at t='+t+': length '+r.toFixed(4))
}

// 4. It is the SAME everywhere. The whole point: the function takes only time, so two places in
//    the world cannot disagree. Guard that it never grows a position argument without this check
//    being rewritten - windAt must ignore anything else passed to it.
if(windAt(100)!==windAt(100,999,-999))fail('the wind depends on position, so two streets can disagree')

// 5. The three users all read it. A regression where one effect is left leaning its own fixed way
//    is exactly what this file exists to catch, and it does not show up in a screenshot.
const src=await (await import('node:fs/promises')).readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
for(const [what,near] of [['smoke','age*1.5*wx'],['steam','age*.9*windX(t)'],['the flag','Math.abs(windX(t))']])
 if(!src.includes(near))fail(what+' no longer leans with the shared wind (looked for '+near+')')

console.log('wind: one direction for the whole world, turning '+(hi-lo).toFixed(1)+' radians an hour, and smoke, steam and the flag all lean with it')
