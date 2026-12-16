import {ground} from '../city/terrain.js'
import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {toggleUnderground,duel,route} from '../city/underground.js'
import {car} from '../city/physics.js'
const variants=new Set()
for(let seed=1;seed<=64;seed++){
 const w=new World(seed),a=car(0,'player','sport',0,0,0,15)
 const saved={},prizes=[]
 let cops=0
 const g={seed,t:0,players:[{car:a}],level:1,cars:[a],race:saved,life:{},skyRun:{},coins:0,
  emit(k,d){if(k==='pinkSlip')prizes.push(d.model)},award(){},traffic:{spawn(){return ++cops}}}
 w.stream(0,144,5)
 for(let id=0;id<3;id++){
  toggleUnderground(g)
  const r=g.race
  assert.deepEqual(r,route(seed,id))
  if(!id){
   variants.add(JSON.stringify(r.path))
   for(let i=1;i<r.path.length;i++){
    const [x,y]=r.path[i-1],[u,v]=r.path[i]
    for(let j=0;j<=48;j++){
     const px=x+(u-x)*j/48,py=y+(v-y)*j/48
     assert(['road','bridge'].includes(w.surface(px,py)),[seed,px,py,w.surface(px,py)].join())
     const z=ground(seed,px,py)
     for(const o of w.near(px,py,2))if(o.block&&Math.abs(px-o.x)<o.w/2+1&&Math.abs(py-o.y)<o.l/2+1)assert((o.g??z)+(o.z0||0)>z+1.5,JSON.stringify([seed,px,py,o]))
    }
   }
  }
  const pass=([x,y])=>{Object.assign(a,{x,y});duel(g,.01)}
  a.deck=null
  if(id===1){pass(r.gates[0]);assert.equal(r.index,0);a.deck={sky:true}}
  pass(r.gates[0])
  assert.equal(r.index,1)
  for(let i=0;i<1800&&r.index;i++){g.t+=.05;duel(g,.05)}
  assert.equal(r.index,0)
  pass([0,0]);pass(r.gates[0])
  for(const p of r.gates.slice(1))pass(p)
  assert(r.done);duel(g,.01)
 }
 toggleUnderground(g)
 assert.equal(g.race,saved)
 assert.equal(cops,3)
 assert.deepEqual(prizes,['thunder','viper','aurora'])
 assert.equal(g.coins,205)
}
console.log('64 worlds,',variants.size,'street layouts, 192 duels, losses, police, rematches and rewards passed')
