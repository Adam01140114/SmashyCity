import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {initDamage,wreck,debrisStep,shed,restore,smashScore} from '../city/destruction.js'
const world=new World(413)
const g={world,t:5,coins:0,smashed:0,fx:[],decoration:()=>.5,spray(){this.fx.push({})},mine:()=>true,award(){},emit(){}}
initDamage(g)
const a={p:{mass:1,w:2,l:4},x:0,y:0,z:0,a:0,vx:0,vy:0,hp:12,dent:'LF'}
const shop=()=>world.at(-16,16).items.find(o=>o.type==='shop')
const o=shop(),n={x:o.x,y:o.y-o.l/2,speed:8}
wreck(g,a,o,n)
assert(!o.wreck)
n.speed=23
wreck(g,a,o,n)
wreck(g,a,o,n)
assert.equal(g.smashed,1)
world.stream(2000,2000)
world.stream(0,0)
assert(shop().wreck&&shop().block)
shed(g,a,100)
assert.deepEqual([a.lostDoor,a.lostWheel,a.lostBumper],[-1,'LF',1])
a.hp=50
restore(a)
assert(!a.lostWheel&&!a.lostDoor&&a.lostBumper)
a.hp=100
restore(a)
assert(!a.lostBumper&&!a.dent)
initDamage(g)
const crates=Array.from({length:6},(_,i)=>({id:'test'+i,x:i*3,y:0,w:1,l:1,block:true,type:'crate',mat:'wood'}))
for(const c of crates)world.place(c)
world.break(crates[0])
wreck(g,a,crates[0],{speed:22})
assert(!crates[1].gone)
for(let i=0;i<6;i++){g.t+=.3;debrisStep(g)}
assert.equal(crates.filter(o=>o.gone).length,4)
assert.equal(g.coins,5)
for(let i=0;i<6;i++)smashScore(g,{id:i})
assert.equal(g.coins,60)
g.t+=6
for(let i=6;i<9;i++)smashScore(g,{id:i})
assert.equal(g.smashRun.count,3)
assert.equal(g.coins,60)
console.log('Passed facade persistence, parts, repairs, chain limits, rewards and expiry')
