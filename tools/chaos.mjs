import assert from 'node:assert/strict'
import {autos,car,move} from '../city/physics.js'
import {pileup,initDamage,debrisStep} from '../city/destruction.js'
const speeds=[]
for(const [name,p] of Object.entries(autos)){
 if(p.cls!=='car')continue
 const a=car(1,'player',name,0,0)
 for(let i=0;i<3600;i++)move(a,{turn:0,gas:1,brake:0},'road')
 speeds.push(a.v*2.23694)
 assert.ok(speeds.at(-1)>=95,name+' '+speeds.at(-1))
}
assert.ok(speeds.length)
console.log(speeds.length,Math.min(...speeds),Math.max(...speeds))
const player={who:'player'},b={who:'traffic'},c={who:'traffic',hp:0,x:0,y:0}
const g={t:1,mine:v=>v===player,points:0,award(n){this.points+=n},spray(){},cars:[player,b,c]}
initDamage(g)
pileup(g,player,b,16)
pileup(g,b,c,11)
pileup(g,b,c,11)
assert.equal(g.points,90)
g.response={x:0,y:0,time:1,span:48}
g.scrap=[{x:0,y:0,until:60},{x:20,y:0,until:60}]
g.t=15
debrisStep(g)
assert.equal(c.remove,true)
assert.equal(g.scrap.length,1)
