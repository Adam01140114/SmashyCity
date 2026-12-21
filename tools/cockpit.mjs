import assert from 'node:assert/strict'
import {interior,instruments,swept} from '../city/cockpit.js'
import {car,garage,autos} from '../city/physics.js'
import {gearbox} from '../city/dynamics.js'

const trims=new Set()
for(const id of garage){
 if(autos[id].cls!=='car')continue
 const a=car(1,'player',id,0,0,0,30)
 trims.add(interior(a))
 const g={emit(){}}
 for(let j=0;j<120;j++)gearbox(g,a,1/120)
 const dial=instruments(a,false)
 assert.equal(dial.speed,67)
 assert.equal(instruments(a,true).speed,108)
 assert.ok(Math.abs(dial.rpm-g.rpm)<=5,id)
 assert.equal(dial.gear,g.gear)
 a.forward=-5
 assert.equal(instruments(a,true).gear,'R')
}
assert.equal(trims.size,5)
for(const [a,b] of [[.3,1.6],[1.6,.3]]){
 assert(swept(4,-4,10,a,b))
 assert(!swept(-4,-4,10,a,b))
 assert(!swept(9,-9,10,a,b))
 assert(!swept(.1,-.1,10,a,b))
}
console.log('Cockpit OK',...trims)
