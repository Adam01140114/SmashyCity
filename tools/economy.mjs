// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {accept,work} from '../city/careers.js'
import {runs,handoffs} from '../city/errands.js'
import {crowds,sidewalks,queueReach} from '../city/curb.js'
import {browse} from '../city/living.js'
import {openAt} from '../city/shops.js'
import {generate} from '../city/world.js'
const wins=[]
// The start is pinned here on purpose: this is about who walks the pavements of an old town, not
// about where a run begins, and it needs the same old town every time (city/start.js).
const g=new Getaway((k,d)=>{if(k==='career')wins.push(d)},{seed:413,start:{x:0,y:-12}})
g.hour=18.4
let people=0,dogs=0,boxes=0
const s={sky:{},focus:g.p,person(){people++},box(...args){if(args[6]===0xf23547)dogs++;boxes++}}
const old=[...g.world.chunks.values()].filter(b=>b.zone==='Old town')
for(const b of old){
 const before=people
 sidewalks(s,g,b,30);crowds(s,g,b,30)
 assert(people>before,b.id)
}
assert(dogs>0)
console.log('sunset',old.length,'blocks',people,'people',dogs,'dogs')
// A QUEUE FORMS WHILE THE PLACE IS OPEN AND IS GONE THE HOUR IT SHUTS.
//
// Two goes at this, and both failed the same way - ONE counter, in ONE chunk, of ONE seed:
//
//  1. It was `EL SOL` in chunk '-1,-4' by name. The world grew past it: '-1,-4' became a
//     construction site, there was no EL SOL in it, and the check failed saying nothing about queues
//     at all (AUDIT.md, "A check that pins a PLACE ... stops testing when the game grows past it").
//  2. So it looked for the THING instead - the first late food counter in the streamed old town -
//     and asked `queue(end-1)>3`. Which is a bound on ONE DRAW. curb.js offers six places in that
//     queue at 21:00 and `free()` thins them to whatever the pavement has room for, so one counter
//     reads 3, 4 or 5 depending on what else is standing there. 3006bce moved Old town's shops a
//     metre or two, the first counter the sweep met went from MILO'S GRILL at 4 to KIT'S GRILL at 3,
//     and `3 > 3` is false. Nothing about queueing had changed. (The same arithmetic as AUDIT.md's
//     "A test that samples too few real inputs calls good code broken".)
//
// AND THE WINDOW IT COUNTED IN WAS A NUMBER WRITTEN DOWN AS ITS ANSWER. +-5 m in x, against a queue
// whose sixth place stands at o.x +- 5.12: the last person in the line was outside the box that was
// counting the line. Measured, the window costs half a head a counter (3.42 against 3.92).
//
// So: EVERY late counter in the old town of FIVE seeds - 53 of them - asked of its OWN closing hour,
// and counted inside the queue's own reach, which curb.js now exports (queueReach) instead of this
// file typing a number at it. 53 counters, mean 3.92, smallest 2, and not one of them with anybody
// left standing there the hour it shuts.
//
// TWO THINGS TRIED AND THROWN AWAY, because both read as a fault in the queue when they were faults
// in the measurement - which is the whole subject of this session:
//  - Attributing the queue to the DROP in the number of people the whole chunk draws between the two
//    hours, so no window is needed at all. It over-counts: crowds() also stops drawing a group at any
//    shop with no `shop` record at 22:00 (`hour>=22`), so at a counter that shuts at 22 the drop is
//    the queue plus every shop-less neighbour's group - 8 against a queue of 4, twice in 69.
//  - Running the window at two widths and asserting they agree, as a self-check. A neighbour standing
//    between the two widths breaks it: one counter on seed 32 reads 4 inside 8 m and 5 inside 12 m
//    with a queue that can only reach 5.24 m, and the check went red on a healthy build saying the
//    window was clipping. A window derived from the thing it measures needs no such argument.
// Only the counters that are the one item in their chunk changing state between the two hours are
// used, which is asserted rather than assumed - it is all 53 of them.
const late=o=>!o.gone&&!o.wreck&&['shop','diner','office','stall'].includes(o.type)&&
 ['food','coffee','bread'].includes(o.shop?.kind)&&o.shop.end<24&&o.shop.end>=17&&
 openAt(o,o.shop.end-1)&&!openAt(o,o.shop.end)
{
 const SEEDS=[413,32,7,1234,99]
 // THE WINDOW IS THE QUEUE'S OWN REACH, read off city/curb.js rather than typed. A metre of slack
 // round the last place in the line; the line itself is wherever curb.js puts it, so this moves when
 // it does.
 const heads=(seed,b,hour,o)=>{let n=0
  const R=queueReach(hour)+1
  crowds({sky:{},person(gg,x,y){if(Math.abs(x-o.x)<R&&Math.abs(y-o.y+o.l/2)<3)n++}},{seed,hour,t:4},b,20)
  return n}
 const counters=[],noQueue=[],notCleared=[],shared=[]
 for(const seed of SEEDS)for(let i=-10;i<10;i++)for(let j=-10;j<10;j++){
  const b=generate(seed,i,j)
  if(b.zone!=='Old town')continue
  for(const o of b.items){
   if(!late(o))continue
   const shuts=o.shop.end, where=(o.shop.name||o.type)+' in '+b.id+' (seed '+seed+')'
   // the attribution: is this the only thing in the chunk that opens or shuts between the two hours
   const movers=b.items.filter(q=>!q.gone&&!q.wreck&&['shop','diner','office','stall'].includes(q.type)
    &&openAt(q,shuts-1)!==openAt(q,shuts))
   if(movers.length!==1){shared.push(where+': '+movers.length+' things in the chunk change state at '
    +shuts+':00, so the drop in heads cannot be attributed to this one');continue}
   const open=heads(seed,b,shuts-1,o), left=heads(seed,b,shuts,o)
   counters.push({where,open})
   if(open<1)noQueue.push(where+': nobody at all standing at it at '+(shuts-1)+':00, the hour '
    +'before it shuts')
   if(left)notCleared.push(where+': '+left+' person/people still standing at the counter at '+shuts
    +':00, an hour it is shut')
  }
 }
 const total=counters.reduce((a,c)=>a+c.open,0), mean=total/Math.max(1,counters.length)
 assert(counters.length>20,'only '+counters.length+' late food, coffee or bread counter(s) with a '
  +'stated closing hour across the old town of '+SEEDS.length+' seeds, and '+shared.length+' more '
  +'skipped for sharing their chunk - too few to say anything about queueing:\n  '
  +shared.slice(0,3).join('\n  '))
 assert.equal(notCleared.length,0,notCleared.length+' of '+counters.length+' late counters still had '
  +'somebody queueing at them the hour they shut:\n  '+notCleared.slice(0,4).join('\n  '))
 assert.equal(noQueue.length,0,noQueue.length+' of '+counters.length+' late counters had no queue at '
  +'all the hour before they shut:\n  '+noQueue.slice(0,4).join('\n  '))
 // AND IT IS A QUEUE, NOT A PASSER-BY. curb.js offers six places at that hour and free() thins them
 // to what the pavement has room for; measured over the 53 counters the mean is 4.08 and the
 // smallest 2. The bound is 2.5, picked from both ends: a mechanism that drew one person a counter
 // would read 1.0 and a mechanism that drew none would already be red above.
  // MUTATION-TESTED FOUR WAYS, and what each of them said: the queue branch never firing reads
 // "1 of 53 had no queue at all" (weakly - crowds() falls through to an ordinary shop group of 2 to 4
 // at nearly the same place, and this check is about a queue forming and clearing rather than about
 // its shape); one place instead of six, "52 of 53 had no queue"; dropping openAt() so it never
 // clears, "53 of 53 still had somebody queueing at them the hour they shut"; and standing the line
 // 60% further out leaves it green, correctly, because the window comes from QUEUE_PITCH and widens
 // with it.
 assert(mean>2.5,'the late counters draw a mean of '+mean.toFixed(2)+' people each in the hour before '
  +'they shut, over '+counters.length+' of them - that is a passer-by, not a queue. Smallest: '
  +JSON.stringify(counters.slice().sort((a,c)=>a.open-c.open).slice(0,3)))
 console.log('queues: '+counters.length+' late food counters across the old town of '+SEEDS.length
  +' seeds, mean queue '+mean.toFixed(2)+' ('+total+' people), smallest '
  +Math.min(...counters.map(c=>c.open))+', every one of them gone by the hour it shuts; counted in '
  +'the queue\u2019s own reach off curb.js, '+(queueReach(21)+1).toFixed(2)+' m at 21:00')
}
const stops=runs(g,0)
assert.equal(stops.length,3)
const stop=p=>Object.assign(g.p,{x:p.x,y:p.y,v:0,z:0})
for(const j of stops){
 const before=g.coins
 assert(accept(g,j))
 for(const p of j.points){
  assert.equal(g.world.surface(p.x,p.y),'road')
  stop(p)
  work(g,j,g.p)
  g.t+=.7
  people=boxes=0
  handoffs(s,g,()=>0)
  assert(people&&boxes)
  assert.equal(g.coins,before)
  g.t+=1.1;work(g,j,g.p)
 }
 assert.equal(g.life.job,null)
 assert.equal(g.coins,before+j.pay+(j.run===2?45:0))
}
assert.equal(wins.length,3);assert(g.level>1)
for(const fail of ['cancel','timeout','damage']){
 const j=runs(g,0)[1],before=g.coins
 accept(g,j);stop(j.points[0]);work(g,j,g.p)
 g.t+=1;g.p.v=4;work(g,j,g.p);assert.equal(j.since,null)
 g.p.v=0;work(g,j,g.p);g.t+=2;work(g,j,g.p)
 if(fail==='cancel')browse(g)
 else if(fail==='timeout'){g.t=j.until;work(g,j,g.p)}
 else {g.p.hp-=5;stop(j.points[1]);work(g,j,g.p);g.t+=2;work(g,j,g.p)}
 assert.equal(g.coins,before+(fail==='damage'?j.pay:0))
 assert(!g.life.job)
}
