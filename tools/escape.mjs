import assert from 'node:assert/strict'
import {newHunt,updateHunt,sees,shelter,sweep,intercept,huntLabel,pursuitMusic,
 graceOf,searchPlan,HOLD_BY_STAR,HOLD_NEAR,HOLD_FAR,HOLD_RANGE,HIDE_RATE,OUT_RATE,OPEN_RATE,SWAP_RATE,
 CHOPPER_EYE} from '../city/escape.js'
import {levels,gate} from '../city/traffic.js'
import {closePass} from '../city/motorists.js'
import {World,cityDirectory} from '../city/world.js'
const p={id:5,x:0,y:0,vx:0,vy:24,v:24,z:0,r:1}
const patrol={id:1,x:0,y:-9,z:0,role:'Shadow',hp:100}
let open=true,roof=[]
const world={near:()=>roof,clear:()=>open,surface:()=> 'road'}
const g={world,hunt:newHunt(),cars:[p],players:[{car:p}],p,t:0,coins:0,level:3,event:0,award(){},emit(){},slowUntil:-3}
const tick=n=>{for(let i=0;i<n;i++){g.t+=.05;updateHunt(g,[patrol],.05,levels)}}
// TICK UNTIL SOMETHING HAPPENS, rather than for a number of fiftieths somebody worked out once.
// Every count in this file used to be hand-computed from the escape clock, so the day the clock
// changed the whole file went red about things that were working perfectly - which is the fault
// AGENTS.md calls "a check pinned to the spelling of an expression", in its arithmetic form. What
// these assertions are really about is THAT the phase turns over, and how long that takes relative
// to the numbers the game itself exports.
const until=(pred,secs,why)=>{
 const t0=g.t
 for(let i=0;i<Math.ceil(secs/.05);i++){
  if(pred())return +(g.t-t0).toFixed(2)
  g.t+=.05;updateHunt(g,[patrol],.05,levels)
 }
 assert.fail(why+' did not happen within '+secs+' s (phase is "'+g.hunt.phase+'", '
  +(g.hunt.left||0).toFixed(2)+' s left on the clock)')
}
const s=g.hunt
tick(10);assert.equal(s.phase,'chase')
assert.deepEqual(intercept(g,patrol,p),{x:0,y:48})
closePass(g,p,{x:0,y:8,r:1})
const b={x:2.3,y:0,r:1}
p.v=33;closePass(g,p,b);b.y=5;closePass(g,p,b)
assert(g.slowUntil>g.t)

// ============ A SIGHTING DECAYS WITH DISTANCE, NOT ON A FIXED FUSE ============
//
// Robert: "also make it harder to get away from the cops ... these cops are just too easy right
// now". The grace between losing the line of sight and the search starting was a flat 1.45 s at
// every distance, so a cruiser eight metres off the bumper lost you behind one street tree. These
// three say it falls off with distance, that far away is still exactly what it always was, and that
// close is worth a lot more than that - the arithmetic first, then driven through updateHunt.
for(let n=1;n<=10;n++){
 assert(graceOf(0,n)>graceOf(HOLD_RANGE/2,n),'at '+n+' stars a cruiser on your bumper holds you no '
  +'longer than one '+(HOLD_RANGE/2)+' m back')
 assert(graceOf(HOLD_RANGE/2,n)>graceOf(HOLD_RANGE,n),'at '+n+' stars the grace does not fall off '
  +'across the range')
 assert.equal(graceOf(HOLD_RANGE+1,n),HOLD_FAR,'past '+HOLD_RANGE+' m the grace is not the old 1.45 s')
 assert.equal(graceOf(Infinity,n),HOLD_FAR,'with nobody anywhere near, the grace is not the old 1.45 s')
 if(n>1)assert(graceOf(0,n)>=graceOf(0,n-1),'a close cruiser holds you for LESS at '+n+' stars than '
  +'at '+(n-1))
}
// Twice, not more. At 48 m/s one corner buys about a second and a half of no line of sight, which is
// what the old flat fuse was worth, so doubling it is "two corners" - a real gap to have to open and
// still beatable by driving. Five seconds was tried and measured: the standard driver went from two
// getaways in three at one star to none in three, which is a leash rather than a difficulty.
assert(graceOf(0,10)>=HOLD_FAR*2,'at ten stars a cruiser right behind you holds you for '
 +graceOf(0,10).toFixed(2)+' s against '+HOLD_FAR+' s for one out of range - that is not a difference '
 +'a player would feel')
// ...and one star is still the level you can get out of. The first cut gave it the full hold and the
// standard driver could not break contact for 79 s and was arrested at ONE star (tools/getaway.mjs).
// Measured on the EXTRA hold rather than on the whole of it. graceOf() is HOLD_FAR plus the extra,
// and HOLD_FAR is the same at every star, so a ratio of the totals is compressed by a constant and
// says less the smaller the extra gets - written that way this asked for 72% and got 75% of a number
// whose own floor was 45% of itself.
assert(graceOf(0,1)-HOLD_FAR<=(graceOf(0,10)-HOLD_FAR)*.7,'one star adds '
 +(graceOf(0,1)-HOLD_FAR).toFixed(2)+' s of hold against ten stars\' '
 +(graceOf(0,10)-HOLD_FAR).toFixed(2)+' s - the bottom of the ladder is meant to be the level you can '
 +'get out of')
assert.equal(HOLD_BY_STAR.length,11,'HOLD_BY_STAR has '+HOLD_BY_STAR.length+' entries for ten stars '
 +'plus zero, and a star missing from its own table reads as undefined at the worst moment')
{
 // The same loss of sight, twice, with the only difference being how far back the cruiser is WHEN IT
 // LOSES YOU. It has to be SEEN at that distance, not merely standing there - the gap the grace reads
 // is recorded at the last confirmed sighting, which is the whole point of it - and sees() reaches
 // 74 m, so the far case is inside that or the cruiser never had the player at all and the hunt
 // stays in 'patrol'. The first version of this parked it at 82 m and measured exactly that.
 const held=gap=>{
  const car={id:5,x:0,y:0,vx:0,vy:24,v:24,z:0,r:1}
  const cop={id:1,x:0,y:-gap,z:0,role:'Shadow',hp:100}
  let see=true
  const h={world:{near:()=>[],clear:()=>see,surface:()=> 'road'},hunt:newHunt(),cars:[car],
   players:[{car}],p:car,t:0,coins:0,level:10,award(){},emit(){}}
  for(let i=0;i<40;i++){h.t+=.05;updateHunt(h,[cop],.05,levels)}
  assert.equal(h.hunt.phase,'chase','a cruiser '+gap+' m back never saw the player at all')
  assert.equal(Math.round(h.hunt.gap),gap,'the hunt recorded the witness at '+h.hunt.gap+' m')
  see=false
  const t0=h.t
  for(let i=0;i<400&&h.hunt.phase==='chase';i++){h.t+=.05;updateHunt(h,[cop],.05,levels)}
  return h.t-t0
 }
 const close=held(5),far=held(HOLD_RANGE+12)
 assert(close>far+1,'losing a cruiser 5 m behind took '+close.toFixed(2)+' s and losing one '
  +(HOLD_RANGE+12)+' m behind took '+far.toFixed(2)+' s. Breaking the line of sight is the whole of a '
  +'getaway, and it cost the same whether they were on your bumper or two streets away.')
 // AND THE HOLD FOLLOWS THE CAR. Frozen at the moment of the sighting, breaking the line of sight
 // with a cruiser on your bumper could not be done at all whatever you did next - measured, the
 // standard driver went from two getaways in three at one star to NONE in three. Read live, the play
 // is the one the chase should be about: break the line of sight and keep going, and the hold falls
 // away with the car that had you. These two are the same loss of sight; in the second the cruiser
 // drops back afterwards, and in the third it leaves the street altogether.
 {
  const run=after=>{
   const car={id:5,x:0,y:0,vx:0,vy:24,v:24,z:0,r:1}
   const cop={id:1,x:0,y:-6,z:0,role:'Shadow',hp:100}
   let see=true
   const h={world:{near:()=>[],clear:()=>see,surface:()=> 'road'},hunt:newHunt(),cars:[car],
    players:[{car}],p:car,t:0,coins:0,level:10,award(){},emit(){}}
   for(let i=0;i<40;i++){h.t+=.05;updateHunt(h,[cop],.05,levels)}
   assert.equal(h.hunt.phase,'chase')
   see=false
   const t0=h.t
   for(let i=0;i<400&&h.hunt.phase==='chase';i++){
    h.t+=.05
    after(cop,h.t-t0)
    updateHunt(h,[cop],.05,levels)
   }
   return h.t-t0
  }
  const stuck=run(()=>{})
  const dropped=run((cop,since)=>{if(since>.4)cop.y=-(HOLD_RANGE+20)})
  const gone=run((cop,since)=>{if(since>.4)cop.hp=0})
  assert(dropped<stuck-.3,'the cruiser fell '+(HOLD_RANGE+20)+' m back after losing sight and the hold '
   +'did not shorten ('+dropped.toFixed(2)+' s against '+stuck.toFixed(2)+'). Breaking the line of '
   +'sight and then opening the gap is the play; it has to pay.')
  assert(gone<=HOLD_FAR+.25,'the officer who had the player was wrecked and still held them for '
   +gone.toFixed(2)+' s')
 }

 // AND A CAR THAT NEVER SAW YOU DOES NOT HOLD YOU. Police spawn ahead of the player as well as
 // behind, so with a dozen on the street somebody is always within range - and the first cut read the
 // nearest cruiser of any kind, so a car two streets away and gone was having its sighting extended
 // by a car that had never had one. Measured, the standard driver could not break contact at ONE STAR
 // in 120 s. The gap is the WITNESS's.
 {
  const car={id:5,x:0,y:0,vx:0,vy:24,v:24,z:0,r:1}
  const witness={id:1,x:0,y:-(HOLD_RANGE+12),z:0,role:'Shadow',hp:100}
  const bystander={id:2,x:4,y:-6,z:0,role:'Wing',hp:100,inside:{}}   // right there, and cannot see out
  let see=true
  const h={world:{near:()=>[],clear:()=>see,surface:()=> 'road'},hunt:newHunt(),cars:[car],
   players:[{car}],p:car,t:0,coins:0,level:10,award(){},emit(){}}
  for(let i=0;i<40;i++){h.t+=.05;updateHunt(h,[witness,bystander],.05,levels)}
  assert.equal(h.hunt.phase,'chase')
  see=false
  const t0=h.t
  for(let i=0;i<400&&h.hunt.phase==='chase';i++){h.t+=.05;updateHunt(h,[witness,bystander],.05,levels)}
  const took=h.t-t0
  assert(took<=far+.25,'a cruiser six metres away that could not see the player stretched the hold to '
   +took.toFixed(2)+' s, against '+far.toFixed(2)+' s for the officer who actually lost them. Being '
   +'near is not having seen.')
 }
 assert(far<=HOLD_FAR+.25,'a cruiser out of range held the player for '+far.toFixed(2)+' s')
}

// ============ THE CIRCLE IS BIGGER THAN EYESIGHT ============
//
// "Leave the circle or hide" asked LESS than staying out of sight, because the circle (34 + 4*level)
// was inside the 74 m an officer can see. Crossing it was therefore a formality you had already
// performed. At every star the circle must be clear of sees()'s own range.
{
 const EYE=74
 for(let n=1;n<=10;n++)assert(searchPlan(n).radius>EYE,'at '+n+' stars the search circle is '
  +searchPlan(n).radius+' m and an officer can see '+EYE+' m, so leaving the circle asks less of the '
  +'player than staying out of sight, which they have already done')
}

// ============ THE THREE WAYS OUT ARE ORDERED BY WHAT THEY ASK ============
//
// They used to land within a whisker of each other - 1.85 hiding, 1.4 for being outside the circle,
// 1.0 for doing nothing at all - so a clock that ran out on its own was the game. Deliberate play is
// the fast way now and waiting is the slow one. Every one of them must still WIN, at every star:
// a manhunt with no way out is a timer, not a chase.
assert(HIDE_RATE>OUT_RATE&&OUT_RATE>OPEN_RATE,'hiding, driving clear and doing nothing are not in '
 +'that order ('+HIDE_RATE+' / '+OUT_RATE+' / '+OPEN_RATE+')')
assert(SWAP_RATE>0,'swapping cars is worth nothing')
// ...AND THE ORDER IS NOT ENOUGH. The old numbers were in this order too - 1.85 hiding, 1.4 outside,
// 1.0 for doing nothing - and the complaint was about those numbers. An order with no gap in it is a
// clock that runs out on its own however you play, and the three labels on the HUD are decoration.
// Three times and twice: measured, the old pair were 1.85x and 1.4x and the new ones 4.2x and 2.3x,
// so this fails on the build Robert was playing. Mutation-tested by putting the old four back.
assert(HIDE_RATE>=OPEN_RATE*3,'a garage is worth '+(HIDE_RATE/OPEN_RATE).toFixed(2)+'x doing nothing')
assert(OUT_RATE>=OPEN_RATE*2,'driving clear of the circle is worth '+(OUT_RATE/OPEN_RATE).toFixed(2)
 +'x doing nothing - so a getaway asks nothing of the player and the clock does it for them')
assert(SWAP_RATE>=OPEN_RATE,'a car swap is worth less than being unseen in the open')
// and the thing a player actually feels: waiting it out at four stars is a long wait
{
 const idle=searchPlan(4).left/OPEN_RATE
 assert(idle>=25,'at four stars, parking out of sight on the same block they are combing shakes the '
  +'police off in '+idle.toFixed(1)+' s. It was 9.4 s on the build Robert called too easy.')
}
for(let n=1;n<=10;n++)for(const [why,rate] of [['hidden',HIDE_RATE],['outside the circle',OUT_RATE],
 ['unseen in the open',OPEN_RATE],['a car swap',OPEN_RATE+SWAP_RATE]]){
 const secs=searchPlan(n).left/rate
 assert(secs>0&&secs<90,'at '+n+' stars, '+why+' takes '+secs.toFixed(1)+' s to shake them off')
}

open=false;p.x=19
until(()=>s.phase==='search',12,'the search')
assert.equal(s.x,0)
const aim=sweep(s,patrol,g.t)
p.x=120;assert.deepEqual(sweep(s,patrol,g.t),aim)
p.x=searchPlan(g.level).radius+40;tick(5);assert(s.outside)
open=true;p.x=0
until(()=>s.phase==='chase',4,'re-acquisition')
assert.equal(g.coins,3)
open=false;p.x=25
until(()=>s.phase==='search',12,'the second search')
roof=[{type:'troof',x:p.x,y:0,w:15,l:8,z0:6.2}]
p.v=0;p.id=7;tick(8)
assert(s.swap);assert.equal(s.hidden,'Tunnel')
assert.match(huntLabel(s,g.t),/Car swap/)
until(()=>s.phase==='free',searchPlan(3).left/(HIDE_RATE+SWAP_RATE)+2,'the getaway')
assert.equal(g.level,2)
assert.equal(g.coins,53);assert.equal(s.wins,1)
open=true;p.x=0;tick(100);assert.equal(s.phase,'free');assert.equal(g.coins,53)
until(()=>s.phase==='chase',14,'the next chase')
assert(!sees(g,{...patrol,z:4},p,'Garage'))
assert(!sees(g,patrol,{...p,inside:{}},'Indoors'))
for(const count of [0,2]){
 const test={...g,hunt:newHunt(),level:count,players:Array(count).fill({car:p})}
 updateHunt(test,[patrol],.05,levels);assert.equal(test.hunt.phase,'patrol')
}
for(const phase of ['chase','search','free']){
 let notes=0
 for(let i=0;i<16;i++)pursuitMusic({phase,left:2},i,4,hz=>{assert(hz>0);notes++})
 assert(notes>0)
}
const w=new World(413),pin=cityDirectory(413).find(p=>p.kind==='parkade')
w.stream(pin.x,pin.y)
const o=w.at(pin.x,pin.y).items.find(o=>o.type==='garage')
assert.equal(shelter(w,{x:o.x,y:o.y,z:3.4,G:o.g}),'Garage')
assert.equal(shelter(w,{x:o.x,y:o.y,z:10.2,G:o.g}),'')
for(const sign of [-1,1]){
 const road={...g,level:3,world:{...world,at:()=>({items:[]}),place(){}},p:{...p,x:0,y:20,a:sign>0?0:Math.PI,v:22,vy:22*sign},round:0}
 assert(gate(road));assert.equal(Math.sign(road.barrier.parts[0].x),sign)
}

// ============ THE HELICOPTER SPOTS FOR THEM ============
//
// From four stars a helicopter is drawn over the chase in both views and, until now, did nothing to
// a manhunt whatever: it never produced a sighting, and during a search it followed the hunt centre
// - the stale block you were last seen on - rather than you. So the way out of four stars was to
// drive past the circle while air support hovered over the wrong street.
//
// It re-centres the search on what it last radioed in. Three things have to be true of that, and the
// last two are what keep it a chase rather than a leash: it must take "outside the circle" away
// while it is overhead, it must NOT follow you under a roof, and it must be possible to leave behind.
{
 const chopper=(where,cover)=>{
  const car={id:5,x:0,y:0,vx:0,vy:24,v:24,z:0,r:1}
  const cop={id:1,x:0,y:-9,z:0,role:'Shadow',hp:100}
  const shade=cover?[{type:'troof',x:0,y:0,w:40,l:40,z0:6.2}]:[]
  const h={world:{near:()=>shade,clear:()=>false,surface:()=> 'road'},hunt:newHunt(),cars:[car],
   players:[{car}],p:car,t:0,coins:0,level:4,award(){},emit(){},
   chopper:{x:where,y:0,tx:0,ty:0,radio:1}}
  h.hunt.phase='search';h.hunt.x=-400;h.hunt.y=0;h.hunt.since=0;h.hunt.at=0
  // the SAME car they were last seen in, so this is about the circle and the helicopter and not
  // about a car swap's bonus landing on top of the answer
  const plan=searchPlan(4);h.hunt.radius=plan.radius;h.hunt.left=plan.left;h.hunt.vehicle=car.id
  for(let i=0;i<8;i++){h.t+=.05;updateHunt(h,[cop],.05,levels)}
  return h.hunt
 }
 // 400 m from the circle's old centre, which is well outside it - with the helicopter overhead the
 // search follows the player instead, so being "outside" counts for nothing.
 const over=chopper(20,false)
 assert.equal(over.outside,false,'a helicopter directly overhead did not move the search onto the '
  +'player: they were '+Math.hypot(over.x,over.y).toFixed(0)+' m from the circle and still counted '
  +'as having outrun it')
 assert.equal(over.air,true,'the helicopter was overhead and the hunt does not know it')
 assert(over.rate<=OUT_RATE,'with a helicopter overhead the getaway still ran at the outrun-it rate')
 // under a roof, it loses you - the same cover the air units already had to respect in sees()
 const under=chopper(20,true)
 assert.equal(under.air,false,'the helicopter followed the player under a tunnel roof')
 // and far enough away it is not overhead at all
 const gone=chopper(CHOPPER_EYE+40,false)
 assert.equal(gone.air,false,'a helicopter '+(CHOPPER_EYE+40)+' m away was still spotting')
 assert.equal(gone.outside,true,'with the helicopter left behind, outrunning the circle counts again')
}

console.log('Pursuit, re-acquisition, rewards, garage floors, directional roadblocks, score and music passed')
console.log('  a sighting decays with distance ('+graceOf(0,1).toFixed(2)+' s on your bumper at one '
 +'star, '+graceOf(0,4).toFixed(2)+' at four, '+graceOf(0,10).toFixed(2)+' at ten, '+HOLD_FAR+' past '
 +HOLD_RANGE+' m at any of them), the circle is '+searchPlan(4).radius+' m at four stars against 74 m '
 +'of eyesight, waiting it out there takes '+(searchPlan(4).left/OPEN_RATE).toFixed(1)+' s against a '
 +'garage\'s '+(searchPlan(4).left/HIDE_RATE).toFixed(1)+' s, and air support takes outrunning the '
 +'circle off the table')

// Brief occlusion still advances search time without back-to-back radio calls.
//
// The radio must not talk over itself: being spotted again sets a four-second quiet period, and a
// search that starts inside it does not announce itself. Testing that needs a search that STARTS
// quickly after a re-acquisition, which since the grace began to scale with distance means a cruiser
// that is not on top of you - so the patrol drops back to beyond HOLD_RANGE for the second cycle.
// Written with it at nine metres this counted four calls where it wanted two, which was the check
// measuring the new grace rather than the radio.
const calls=[]
g.emit=(kind,d)=>{if(kind==='dispatch')calls.push(d.text)}
g.hunt=newHunt();roof=[];p.x=0;p.v=24;patrol.y=-9;open=true;tick(6)
open=false
until(()=>g.hunt.phase==='search',12,'the search')
// a second and a half INTO the search: the 'Lose them' call waits a second, so a re-acquisition the
// instant the phase turns over is a search nobody was ever told about
tick(30)
open=true
until(()=>g.hunt.phase==='chase',4,'re-acquisition')
// one 'Lose them' and one 'Spotted again'
assert.equal(calls.length,2,'the radio said '+JSON.stringify(calls))
// ...and the next search, inside the quiet period, says nothing
patrol.y=-(HOLD_RANGE+12)
open=false
until(()=>g.hunt.phase==='search',12,'a second search')
// re-acquired at once, INSIDE the four-second quiet period. No tick here: the period ends on a clock
// and a second and a half of slack walks straight over the end of it, which is the check racing a
// boundary rather than testing one.
open=true
until(()=>g.hunt.phase==='chase',4,'re-acquisition')
assert.equal(calls.length,2,'the radio talked over itself: '+JSON.stringify(calls))
console.log('  and the radio does not talk over itself inside its quiet period')
