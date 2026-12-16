import assert from 'node:assert/strict'
import {assignDriver,highway,makeRoom,lamps,closePass} from '../city/motorists.js'
import {car,move} from '../city/physics.js'
import {Traffic} from '../city/traffic.js'

const world={clear:()=>true,surface:()=>'road'}
const g={seed:413,t:0,night:.8,players:[],world}
const drivers=new Set()
for(let id=0;id<100;id++){
 const a=car(id,'traffic','sport',0,0)
 a.preferred=13
 assignDriver(g,a)
 drivers.add(a.driver)
}
assert.equal(drivers.size,5)
function highwayRun(d,block){
 const a=car(1,'traffic','nova',d*5.7,0,d===1?0:Math.PI,25)
 const b=car(2,'traffic','van',d*5.7,32*d,a.a,15)
 a.deck={x:0,w:15}
 a.hw={ax:'y',d,lane:a.x}
 a.preferred=20;a.driver='racer';a.headway=.48
 g.cars=[a,b]
 const ai=Object.create(Traffic.prototype)
 ai.g=g
 if(block)g.cars.push(car(3,'player','sport',d*2.1,-18*d,a.a,43))
 let signal=false,inner=false,margin=Infinity
 for(let i=0;i<120*8;i++){
  g.t=i/120
  if(i%9===0)ai.decide(a)
  if(block){assert.equal(a.hw.lane,d*5.7);return}
  if(a.hw.intent!=null&&a.indicator===-1)signal=true
  if(Math.abs(a.x-d*2.1)<1)inner=true
  if(Math.abs(a.y-b.y)<5)margin=Math.min(margin,Math.abs(a.x-b.x))
  move(a,a.ctrl,'road');b.y+=d*15/120
 }
 assert(signal&&inner)
 assert(margin>2.5&&margin<6,'pass margin '+margin)
 assert((a.y-b.y)*d>15)
 assert(Math.abs(a.x-d*5.7)<1,'return '+a.x)
}
for(const d of [1,-1]){highwayRun(d,true);highwayRun(d,false)}
const a=car(4,'traffic','mini',2.7,21,0,12),cop=car(5,'police','patrol',2.7,4,0,24)
a.node={x:0,y:48}
const goal={speed:14,x:2.7,y:48}
makeRoom(g,a,goal,[a,cop])
assert(goal.speed===8&&goal.x>4&&a.indicator===1)
const wreck=car(6,'traffic','sedan',2.7,39);wreck.hp=0
makeRoom(g,a,goal,[a,wreck])
assert(goal.speed===7&&a.hazardUntil>g.t)
assert.equal(lamps(a,0),2)
assert.equal(lamps(a,.1),0)
const p=car(20,'player','sport',0,0,0,35),points=[]
Object.assign(g,{coins:0,near:0,award:v=>points.push(v),emit:()=>{}})
for(const id of [1,2,3,4]){
 const b=car(id,'traffic','mini',2.4,0)
 if(id===4)g.t+=5
 closePass(g,p,b);g.t+=.1;b.y=-4;closePass(g,p,b)
}
assert.deepEqual(points,[175,350,525,175])
assert.equal(g.coins,15)
console.log('Both highway directions, fast rear traffic, patrols, wrecks, lamps and pass chains passed')
