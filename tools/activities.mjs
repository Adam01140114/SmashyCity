import assert from 'node:assert/strict'
import {car,step} from '../city/physics.js'
import {streetStep} from '../city/streets.js'
import {recordsStep,recordKey} from '../city/records.js'
import {World} from '../city/world.js'

// Drive up the opening avenue and through the old automatic start line.
// A record can start, but nothing else should claim the player's attention.
const seed=41,p=car(1,'player','sport',2.72,0,0,30),q={car:p},messages=[]
const g={seed,p,players:[q],level:1,world:new World(seed),cards:new Set(),found:new Set(),
 t:0,coins:0,life:{},skyRun:{index:0},nextScene:0,skyAlert:0,award(){},
 emit(k,d){if(k==='dispatch'||k==='record')messages.push([k,d])}}
for(let y=0;y<=100;y++){
 p.y=y;g.t=y/30
 streetStep(g,step)
}
assert.deepEqual(messages,[])
// The avenue curves away from the straight. Follow it on a second pass.
p.y=48;g.t+=5
recordsStep(g)
assert(q.road)
const {r,dir}=q.road
for(const [x,y] of r.pts){
 g.t+=Math.hypot(x-p.x,y-p.y)/25
 p.x=x;p.y=y;recordsStep(g)
}
assert(g.coins>0&&g.roads[recordKey(seed,r,dir,p)]>0)
assert.deepEqual(messages.map(([k])=>k),['record'])
console.log('Opening drive stays quiet and retains road record payout')
