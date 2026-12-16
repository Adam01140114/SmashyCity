import assert from 'node:assert/strict'
import {initLife,lifeStep,browse,useStop,trainX,viaduct,directory} from '../city/living.js'
import {World,generate} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {car,move,step} from '../city/physics.js'
const layouts=new Set()
for(let seed=1;seed<=64;seed++){
 const world=new World(seed),p=car(1,'player','sport',0,0),events=[]
 const g={p,world,seed,t:1,coins:0,players:[{car:p}],emit:(type,d)=>events.push(type),healed(){},award(){}}
 initLife(g)
 const l=g.life
 assert.deepEqual(l.sites,directory(seed))
 layouts.add(l.sites.map(x=>x.kind).join())
 assert.equal(new Set(l.sites.map(x=>x.kind)).size,6)
 assert(generate(seed,0,0).items.some(o=>o.type==='ramp'&&o.y===24))
 world.stream(-240,24,4)
 const visit=kind=>{const site=l.sites.find(s=>s.kind===kind);p.x=site.x;p.y=site.y;p.v=0;return site}
 for(const site of l.sites){
  const b=world.at(site.x,site.y)
  assert.equal(b.site.kind,site.kind)
  assert.equal(world.surface(site.x,site.y),'road')
  const pier=b.items.find(o=>o.type==='railPier')
  assert(pier.h>7&&Math.abs(ground(seed,pier.x,pier.y)+pier.h-viaduct(seed,ground))<.01)
 }
 visit('diner');useStop(g);g.t+=43;lifeStep(g);assert(!l.job&&!g.coins)
 useStop(g);browse(g);assert(!l.job)
 for(const k of ['diner','rescue','sprint']){
  visit(k);useStop(g);assert.equal(l.job.kind,k)
  for(const pt of l.job.points){
   p.x=pt.x;p.y=pt.y;g.t++
   assert(['road','bridge'].includes(world.surface(p.x,p.y)))
   lifeStep(g)
  }
  assert(!l.job)
  visit(k);useStop(g);assert(!l.job)
 }
 assert.equal(g.coins,125)
 visit('dealer');useStop(g);assert(events.includes('dealership'))
 visit('repair');p.hp=25;p.glass=.7;useStop(g);assert.equal(p.hp,100);assert.equal(p.glass,0)
 visit('fuel');useStop(g);assert.equal(p.tunedUntil,p.age+45)
 const stock=car(2,'player','sport',p.x,p.y)
 for(let i=0;i<60;i++)for(const a of [p,stock])move(a,{gas:1,turn:0,brake:0},'road',step)
 assert(p.v>stock.v)
 const yard=[...world.chunks.values()].find(b=>b.theme===5)
 p.x=yard.x+18;p.y=yard.y+39
 lifeStep(g);lifeStep(g);assert.equal(g.coins,150)
}
assert(layouts.size>40)
assert.equal(trainX(0),trainX(48));assert(trainX(0)<trainX(24))
console.log('Passed 64 cities, '+layouts.size+' layouts, train heights, jobs, cooldowns, discovery and services')
