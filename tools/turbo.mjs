// Every car has a turbo: a bar you spend and earn back.
//
// Held forward while you are moving, it empties over about four seconds and gives you a quarter again
// of top speed; off the throttle it fills back over about fourteen. The gap between those two numbers
// is the whole feel of it - a burst you have to earn, not a button you hold.
//
// This drives a real car through the real physics rather than reading the constants, because a bar
// that counts down correctly while the car goes no faster is not a turbo.
import {car,move,autos,TURBO_DRAIN,TURBO_FILL} from '../city/physics.js'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const H=1/120
const run=(a,cmd,secs)=>{for(let i=0;i<secs/H;i++)move(a,cmd,'road',H)}
const FLAT={turn:0,gas:1,brake:0}

// --- every car model carries one -----------------------------------------------------------------
let checked=0
for(const model of Object.keys(autos)){
 const a=car(1,'player',model,0,0,0,0)
 if(a.turbo!==1)fail('a fresh '+model+' starts with turbo '+a.turbo+', not a full bar')
 if(a.boost!==0)fail('a fresh '+model+' starts already boosting')
 checked++
}
if(checked<10)fail('only '+checked+' models checked - autos did not load properly')

// --- it empties, and roughly when it should -------------------------------------------------------
const a=car(1,'player','sedan',0,0,0,20)
run(a,{...FLAT,boost:true},TURBO_DRAIN+.6)
if(a.turbo>.02)fail('after a full drain the bar still reads '+a.turbo.toFixed(2))
// and it should not have emptied far too early either
const b=car(2,'player','sedan',0,0,0,20)
run(b,{...FLAT,boost:true},TURBO_DRAIN*.5)
if(b.turbo<.3||b.turbo>.7)fail('half way through the drain the bar reads '+b.turbo.toFixed(2)+', not about half')

// --- it fills back, slower ------------------------------------------------------------------------
run(a,{...FLAT,boost:false},TURBO_FILL*.5)
if(a.turbo<.3||a.turbo>.7)fail('half way through the refill the bar reads '+a.turbo.toFixed(2))
if(!(TURBO_FILL>TURBO_DRAIN*1.5))fail('the bar fills in '+TURBO_FILL+'s and empties in '+TURBO_DRAIN
 +'s: earning it back has to cost more than spending it')
if(TURBO_DRAIN!==10||TURBO_FILL!==20)fail('the timings are '+TURBO_DRAIN+'s and '+TURBO_FILL+'s; Robert '
 +'asked for ten seconds of boost and twenty to refill, and the gauge reads 0-10 off the drain')

// --- and it ACTUALLY makes the car faster ---------------------------------------------------------
const plain=car(3,'player','sedan',0,0,0,20),fast=car(4,'player','sedan',0,0,0,20)
run(plain,{...FLAT,boost:false},3.2)
run(fast,{...FLAT,boost:true},3.2)
const gain=fast.v-plain.v
if(gain<2)fail('boosting for 3.2 s gained only '+gain.toFixed(1)+' m/s - the bar drains but the car does not move')
if(fast.boost<.8)fail('after 3.2 s of holding it, boost is only '+fast.boost.toFixed(2))

// --- it will not light at a standstill, or re-light on fumes ---------------------------------------
const still=car(5,'player','sedan',0,0,0,0)
run(still,{turn:0,gas:0,brake:1,boost:true},1)
if(still.boost>.05)fail('the turbo lights while the car is stopped')
const fumes=car(6,'player','sedan',0,0,0,20)
run(fumes,{...FLAT,boost:true},TURBO_DRAIN+.5)     // empty it
run(fumes,{...FLAT,boost:false},1.2)               // a little back: about 9%
run(fumes,{...FLAT,boost:true},.3)
if(fumes.boost>.3)fail('the turbo re-lights on '+(fumes.turbo*100).toFixed(0)+'% of a bar, so it stutters when empty')

// --- the command whitelist has to pass it through ---------------------------------------------------
import {readFileSync} from 'fs'
if(!/boost:!!c\.boost/.test(readFileSync('city/game.js','utf8')))
 fail('game.js drops `boost` from the command whitelist, so the turbo is wired up and never fires')
const mainSrc=readFileSync('city/main.js','utf8')
if(!/const boost=/.test(mainSrc))fail('nothing in main.js ever asks for boost')
// It is NOT the throttle any more. A boost you cannot help triggering is not a boost, and holding
// forward is how you drive.
if(/const boost=[^\n]*throttle/.test(mainSrc))
 fail('the turbo is back on the throttle, so it fires every time you accelerate')
if(!/const boost=[^\n]*mouse\.fire&&!walking/.test(mainSrc))
 fail('a held click does not work the turbo while driving')
if(!/const boost=[^\n]*btn\(1\)/.test(mainSrc))
 fail('the pad has no turbo button')
// and a held click must not shoot from a car, or one button does two things at once
if(!/let fire=[^\n]*mouse\.fire&&walking/.test(mainSrc))
 fail('a held click still shoots while driving, so it boosts and fires at the same time')

console.log('turbo: '+checked+' models all start full · empties in '+TURBO_DRAIN+'s, fills in '+TURBO_FILL
 +'s · 3.2 s of boost is worth +'+gain.toFixed(1)+' m/s ('+(gain*2.237).toFixed(0)+' mph) · dead at a '
 +'standstill, no re-light on fumes')
