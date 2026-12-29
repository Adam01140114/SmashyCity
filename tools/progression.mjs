import assert from 'node:assert/strict'
import {garage,autos,car} from '../city/physics.js'
import {prices,trophies,earn,acquire,milestones} from '../city/collection.js'
import {mix} from '../city/region.js'
import {eventsStep,eventArt,divert,skyScene,sceneCollision} from '../city/happenings.js'
import {streetModel} from '../city/traffic.js'
import {skyState} from '../city/sky.js'

const profile=()=>({bank:0,stats:{},owned:['sport','sedan']})
const p=profile()
assert.deepEqual(earn(p,49),[])
assert.equal(acquire(p,'nova',true),false)
assert.equal(acquire(p,'nova'),true)
assert.equal(acquire(p,'nova',true),false)
assert.equal(p.bank,49)
assert.deepEqual(earn(p,1),['summit'])
assert(acquire(p,'mini',true))
assert.equal(p.bank,25)
assert.equal(p.stats.cash,50)
earn(p,950)
assert(Object.keys(milestones).every(k=>p.owned.includes(k)))
assert.equal(earn(p,0).length,0)
assert(!acquire(p,'heli'))
// A guard against the garage growing without thought, not a format limit: checked, and the list's
// only other use is the 'owned / total' counter. Raised from 40 for the tanker and two expensive
// cars, and from 48 on 2026-12-29 for the ten Robert asked for: "also add 10 sports cars to the
// game." The question the message asks is the right one and it has an answer - each of the ten is a
// different thing to drive rather than a different price on one thing (city/physics.js says which),
// and they are priced across the whole ladder from 195 to 1100 so the roster is climbed and not
// skipped. Raise this again only with that answer in hand.
assert(garage.length<=51,'the garage is '+garage.length+' cars - is every one of them worth owning?')
assert.deepEqual(Object.keys(prices).sort(),garage.slice().sort())
const pool=new Set(Array.from({length:10000},(_,i)=>streetModel(i/10000)))
assert(!pool.has(undefined))
for(const k of Object.keys(milestones))assert(pool.has(k))
for(const [k,a] of Object.entries(autos))if(['bike','car'].includes(a.cls)){
 assert(garage.includes(k),k)
 const save=profile()
 if(trophies[k]){
  assert.equal(prices[k],null)
  save.bank=1000000
  assert(!acquire(save,k,true)&&!acquire(save,k))
  assert.equal(save.bank,1000000)
 }else{
  save.bank=prices[k]
  if(!save.owned.includes(k))assert(acquire(save,k,true))
  assert.equal(save.bank,0)
 }
 const a0=car(1000,'player',k,2.72,-12,0,11)
 assert.equal(a0.model,k)
}

const g={seed:413,world:{},cards:new Set(),p:{},race:{index:0},players:[{car:true}],coins:0,emit(){}},b={i:3,j:5,x:144,y:240,id:'3,5',court:{kind:'square',x:163,y:262}}
g.world.at=()=>b
g.world.surface=()=>'road'
const n=mix(g.seed,b.i,b.j)
g.t=115-n%115
Object.assign(g.p,{x:163,y:262,v:0})
eventsStep(g)
g.t+=1;eventsStep(g)
assert.equal(g.coins,12)
g.t+=100;g.p.v=15;eventsStep(g)
assert.equal(g.invite,undefined,'Ambient events must not assign a rival')
const rail={x:0,y:0,i:0,j:0,zone:'Rail line'}
g.world.at=()=>rail
g.t=(360-g.seed%360)/15
const a={x:14,y:-3,a:Math.PI/2},goal={speed:14}
divert(g,a,goal)
assert(goal.speed<3)
let contact=null
g.collide=(_,o)=>contact=o
sceneCollision(g,{x:24,y:0,z:0})
assert.equal(contact.vy,15)
const boxes=[],s={box:(...args)=>boxes.push(args),person:()=>{}}
eventArt(s,g,rail,1,()=>0)
assert(boxes.some(box=>box[6]===0xffad31))
g.t+=6;goal.speed=14;divert(g,a,goal);assert.equal(goal.speed,14)
skyScene(s,g,{x:0,y:240})
assert(boxes.flat().every(Number.isFinite))
const weather=x=>skyState(0,32,{weather:'changing'},false,{x,y:230*32/42})
assert(weather(190*(Math.PI/2-32/31)).rain>0)
assert.equal(weather(-360).rain,0)
console.log(garage.length+' garage starts, purchases, milestones, festival, quiet driving, freight and weather passed')
