// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {accept,work} from '../city/careers.js'
import {runs,handoffs} from '../city/errands.js'
import {crowds,sidewalks} from '../city/curb.js'
import {browse} from '../city/living.js'
import {openAt} from '../city/shops.js'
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
// A QUEUE FORMS WHILE THE PLACE IS OPEN AND IS GONE THE HOUR IT SHUTS - and this used to be asked
// of ONE named stall in ONE named chunk, EL SOL in '-1,-4'. That is a pinned place, and the world
// grew past it: '-1,-4' is a construction site now, there is no EL SOL in it, and the check failed
// saying nothing about queues at all (AUDIT.md, "A check that pins a PLACE ... stops testing when
// the game grows past it"). So it looks for the THING instead - any late food, coffee or bread
// counter in the streamed old town - and asks the same two questions of ITS OWN closing time, which
// is the hour its queue is supposed to vanish at. The assertions are exactly what they were.
let alley=null,food=null
for(const b of g.world.chunks.values()){
 if(b.zone!=='Old town')continue
 const o=b.items.find(o=>!o.gone&&!o.wreck&&['shop','diner','office','stall'].includes(o.type)&&
  ['food','coffee','bread'].includes(o.shop?.kind)&&o.shop.end<24&&o.shop.end>=17&&
  openAt(o,o.shop.end-1)&&!openAt(o,o.shop.end))
 if(o){alley=b;food=o;break}
}
assert(food,'no food, coffee or bread counter in the streamed old town shuts at a stated hour in '
 +'the evening, so the queue below would be measuring nothing')
const queue=hour=>{
 let n=0
 crowds({sky:{},person(g,x,y){if(Math.abs(x-food.x)<5&&Math.abs(y-food.y+food.l/2)<3)n++}},{seed:413,hour,t:4},alley,20)
 return n
}
const shuts=food.shop.end
assert(queue(shuts-1)>3&&queue(shuts)===0,'the queue at '+food.shop.name+' in '+alley.id+' is '
 +queue(shuts-1)+' at '+(shuts-1)+':00 and '+queue(shuts)+' at '+shuts+':00, when it shuts')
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
