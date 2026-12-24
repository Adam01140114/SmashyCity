// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {startChop,match,quote,appraise,canSell,sell} from '../city/chop.js'
import {cityDirectory} from '../city/world.js'
import {lifeStep,useStop,browse} from '../city/living.js'
import {mergeRep,record,totals} from '../city/careers.js'
import {distance} from '../city/physics.js'
const seed=413,garage=cityDirectory(seed).find(s=>s.kind==='parkade')
let credits=0,pin
const g=new Getaway((kind,d)=>{
 if(kind==='career'){credits++;assert.equal(d.kind,'chop')}
 if(kind==='local')pin=d.point
},{seed,mode:'Cruise'})
const q=g.players[0]
// Beside the player, WHEREVER this seed's run begins. The wanted list always offers the model of the
// nearest car on the street (rotate() in chop.js), so a rare one alongside is always on it. This used
// to read add('arrow',14,12,...) - a fixed spot by the world origin, which worked only while every run
// started there. Since game.js began picking a different road per seed (city/start.js), seed 413 starts
// 752 m from the origin, the arrow sat 736 m away, a nearer rare car took the premium slot, match()
// returned nothing and this check crashed on the first item it looked at instead of asserting anything.
const rare=g.traffic.add('arrow',g.p.x+14,g.p.y+12,0,8)
assert(startChop(g,garage))
assert(!startChop(g,garage))
const j=g.life.job
assert.equal(new Set(j.list.map(p=>p.model)).size,3)
const item=match(j,rare)
assert(item,'the rare car standing beside the player is not on the wanted list: '+j.list.map(o=>o.model))
assert.equal(item.full,560)
assert(!match(j,{...rare,who:'parked'}))
assert.deepEqual([100,90,75,50].map(v=>quote(item,v)),[560,327,189,56])
g.eject(q,false)
g.board(q,rare)
assert.equal(pin,j.bay)
assert.equal(j.value,560)
assert(!canSell(g,j))
rare.hp=75;lifeStep(g)
assert.equal(j.value,189)
rare.hp=100;lifeStep(g)
assert.equal(j.value,189)
g.t+=100;appraise(g,j)
assert.equal(j.item,item)
Object.assign(rare,{x:j.bay.x,y:j.bay.y,v:8,z:0})
assert(!canSell(g,j))
rare.v=0;rare.deck={garage:true}
assert(!canSell(g,j))
rare.deck=null
g.eject(q,false)
assert(!canSell(g,j))
g.board(q,rare)
assert(canSell(g,j))
const before=g.coins
useStop(g)
assert.equal(g.coins-before,189)
assert(q.walker&&!g.cars.includes(rare)&&!g.life.job)
assert.equal(pin,null)
assert.equal(credits,1)
const c=mergeRep({})
record(c,'chop')
assert.equal(totals(c).jobs,1)
startChop(g,garage)
const search=g.life.job,first=search.list
g.t+=91;appraise(g,search)
assert.notEqual(first,search.list)
browse(g);assert(!g.life.job)
startChop(g,garage)
const victim=g.cars.find(a=>match(g.life.job,a))
g.board(q,victim);victim.hp=0
lifeStep(g)
assert(!g.life.job)
assert.equal(credits,1)
console.log('Rotating list, appraisal, repair, sale, credit, cancellation and wreck passed')
for(let seed=1;seed<=30;seed++){
 const test=new Getaway(()=>{},{mode:'Cruise',seed,model:'arrow'})
 const spot=cityDirectory(seed).find(s=>s.kind==='parkade')
 assert(startChop(test,spot))
 const job=test.life.job
 // Whatever the seed, the list has to name the model of the NEAREST car on the street: a wanted list
 // of cars that are nowhere near you is one you cannot fill.
 const close=test.cars.filter(a=>a.who==='traffic'&&a.p.cls==='car'&&a.hp>0&&!a.parked)
  .sort((x,y)=>distance(test.p,x)-distance(test.p,y))[0]
 assert(close,'seed '+seed+': no car on the street at all')
 assert(job.list.some(o=>o.model===close.model),'seed '+seed+': the nearest car ('+close.model+
  ', '+Math.round(distance(test.p,close))+' m) is not on the wanted list '+job.list.map(o=>o.model))
 test.world.stream(job.bay.x,job.bay.y)
 const b=test.world.at(job.bay.x,job.bay.y)
 assert(b.items.some(o=>o.type==='garage'))
 const player=test.players[0],own=player.car
 job.list[0]={model:'arrow',full:560}
 test.eject(player,false)
 test.board(player,own)
 assert(!job.car)
}
sell(g,j)
assert.equal(credits,1)
