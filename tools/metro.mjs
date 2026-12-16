import assert from 'node:assert/strict'
import {cityDirectory,generate,World} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {deckFloor} from '../city/roads.js'
import {initLife,useStop} from '../city/living.js'
import {metroStep,chooseCity,visits} from '../city/metro.js'
import {car} from '../city/physics.js'

for(let seed=1;seed<=500;seed++){
 const pins=cityDirectory(seed)
 assert.deepEqual(pins.map(p=>p.kind),Object.keys(visits))
 for(const {kind,i,j,x} of pins){
  const b=generate(seed,i,j)
  assert.equal(b.landmark,kind)
  if(kind==='alley')assert(!b.items.some(o=>o.block&&Math.abs(o.x-x)<1.3+o.w/2))
 }
}

const seed=413,world=new World(seed),a=car(1,'player','sport',0,0)
const g={seed,world,p:a,players:[{car:a}],t:1,coins:0,award(){},emit(){}}
initLife(g)
for(const p of cityDirectory(seed)){
 world.stream(p.x,p.y)
 const b=world.at(p.x,p.y)
 chooseCity(g,p)
 g.p=a
 Object.assign(a,{x:p.x,y:p.y,z:0,deck:null})
 const visit=(x,y)=>{a.x=b.x+x;a.y=b.y+y;metroStep(g)}
 if(p.kind==='parkade'){
  visit(36,6)
  // Follow every slope, turn and landing, allowing only the normal step up.
  for(const [x,y] of [[36,35],[12,35],[12,13],[36,13],[36,35],[24,35]]){
   while(a.x!==b.x+x||a.y!==b.y+y){
    a.x+=Math.sign(b.x+x-a.x);a.y+=Math.sign(b.y+y-a.y)
    const G=ground(seed,a.x,a.y)
    const [floor,deck]=deckFloor(b.items,a,G)
    if(a.y>=b.y+11)assert(deck?.garage)
    Object.assign(a,{deck,floor,z:floor})
    metroStep(g)
   }
  }
  assert.equal(g.life.climb.level,3)
 }else if(p.kind==='gas'){
  useStop(g)
  assert.equal(g.life.receipt,b.id)
  const o=b.items.find(o=>o.type==='mart')
  g.p={walker:true,inside:{kind:'shop',o},x:o.x+7,y:o.y-4.3,maxHp:100,hp:12}
  useStop(g);useStop(g)
  assert.equal(g.p.hp,100)
 }else if(p.kind==='alley'){
  visit(24,7);g.t+=6;visit(24,40)
  assert(g.life.cityPin)
  g.t+=3;visit(24,7)
 }else if(p.kind==='construction'){
  a.vy=12;visit(29,23);assert(g.life.cityPin)
  a.z=2;visit(29,23);visit(29,23)
 }else{
  const o=b.items.find(o=>o.type==='skyscraper')
  g.p={walker:true,inside:{kind:'tower',tower:{level:0},o},x:o.x,y:o.y-5}
  useStop(g);g.p.inside=null;g.p.deck={roof:o.id};metroStep(g);metroStep(g)
 }
 assert.equal(g.life.cityPin,null,p.kind)
}
assert.equal(g.coins,320)
console.log('City circuit passed across 500 layouts and all five payouts')
