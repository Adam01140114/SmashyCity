import assert from 'node:assert/strict'
import {build,combine,install,purchase} from '../city/workshop.js'
import {autos} from '../city/physics.js'
import {directory} from '../city/living.js'
import {generate} from '../city/world.js'
import {ridgeI} from '../city/outdoors.js'

const prefs={bank:270,owned:['sport'],stats:{}}
assert(!purchase(prefs,'sedan','engine'))
for(let i=0;i<3;i++)assert(purchase(prefs,'sport','engine'))
assert.equal(prefs.bank,0)
assert(!purchase(prefs,'sport','grip'))
prefs.bank=500
assert(!purchase(prefs,'sport','engine'))
assert.equal(prefs.bank,500)
const data=combine(JSON.parse(JSON.stringify(prefs.stats.builds)),{sport:{engine:1,paint:'#112233'}})
const car={model:'sport'},stock=autos.sport.accel
install(car,data.sport)
install(car,data.sport)
assert.equal(car.p.accel,stock*1.24)
assert.equal(autos.sport.accel,stock)
assert.equal(car.paint,'#112233')
assert.deepEqual(build({engine:9,paint:'invalid',rim:-1}),build())
for(let seed=1;seed<=64;seed++){
 const dealer=directory(seed).find(o=>o.kind==='dealer')
 const lot=generate(seed,dealer.i,0).items
 assert(lot.some(o=>o.type==='workbay'&&o.x===dealer.x&&o.y===24))
 assert(!lot.some(o=>o.block&&Math.abs(o.x-dealer.x)<o.w/2+2&&o.y-o.l/2<27&&o.y+o.l/2>4))
 assert(generate(seed,ridgeI(seed)+2,3).items.some(o=>o.find&&o.model==='lynx'))
 const market=Array.from({length:6},(_,k)=>generate(seed,-3-k,1).items).flat()
 assert.equal(market.filter(o=>o.find&&o.model==='marlin').length,1)
}
console.log('Workshop economy, builds and 64 world layouts passed')
