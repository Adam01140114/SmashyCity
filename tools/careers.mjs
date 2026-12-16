import assert from 'node:assert/strict'
import {mergeRep,record,accept,offers} from '../city/careers.js'
import {car} from '../city/physics.js'
import {directory,lifeStep,browse} from '../city/living.js'
import {toggleUnderground} from '../city/underground.js'
for(let seed=1;seed<=64;seed++){
 const p=car(1,'player','sport',0,0),c=mergeRep()
 const g={seed,p,players:[{car:p}],coins:0,t:0,life:{sites:directory(seed),discoveries:new Set()},award(){},
  emit(type,d){if(type==='career')record(c,d.kind,d.district)}}
 const stop=()=>{const j=g.life.job,{x,y}=j.points[j.index];Object.assign(p,{x,y});lifeStep(g)}
 for(let round=0;round<3;round++)for(const j of offers(g,c)){
  assert(accept(g,j));assert(!accept(g,j))
  const before=g.coins
  stop()
  if(j.kind==='tow')assert.equal(p.model,'wrecker')
  for(let i=1;i<j.points.length;i++)stop()
  assert.equal(g.life.job,null)
  assert.equal(g.coins-before,j.pay+(j.kind==='taxi'?20:0))
  assert.equal(p.model,'sport')
 }
 assert.equal(c.north,9);assert.equal(c.west,9)
 const before=g.coins
 for(const i of [2,4,0]){
  accept(g,offers(g,c)[i]);stop()
  if(i===2)browse(g)
  if(i===4){p.hp-=26;lifeStep(g)}
  if(i===0){g.t+=100;lifeStep(g)}
  assert.equal(g.life.job,null);assert.equal(p.model,'sport')
 }
 assert.equal(g.coins,before)
 record(c,'Volt');record(c,'Juno')
 assert.deepEqual(record(c,'Yuki'),['wrecker','cometGT'])
 assert.deepEqual(mergeRep({},JSON.parse(JSON.stringify(c))),c)
 g.skyRun={};g.race={};toggleUnderground(g,1,9)
 assert.equal(g.race.level,4);assert.equal(g.race.rival,'Volt')
}
console.log('64 seeds, 1152 paid contracts, cancellation, timeout, damage, career rewards and rematches passed')
