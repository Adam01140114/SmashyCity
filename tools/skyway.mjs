// Run with Node 22+ from the project root. No browser dependencies.
import assert from 'node:assert/strict'
import {generate,zone} from '../city/world.js'
import {deckFloor,overAt,overlays} from '../city/roads.js'
import {ground} from '../city/terrain.js'
import {skyX,skyColumn,bypass} from '../city/region.js'
import {skyHeight} from '../city/skyway.js'

for(let seed=1;seed<=64;seed++){
 const i=skyColumn(seed)
 assert(generate(seed,0,0).items.some(o=>o.type==='ramp'&&o.y===24))
 let last=56
 for(let j=1;j<=8;j++){
  assert(!bypass(seed,i,j))
  const b=generate(seed,i,j)
  for(const o of b.items.filter(o=>o.sky&&o.type==='span')){
   assert.equal(o.y-o.l/2,last)
   assert.equal(o.a0,skyHeight(seed,last))
   last+=o.l
   assert.equal(o.a1,skyHeight(seed,last))
   for(const lane of [-5,5]){
    const x=o.x+lane,y=o.y,G=ground(seed,x,y),z=(o.a0+o.a1)/2-G
    assert.equal(deckFloor(b.items,{x,y,z},G)[1],o)
   }
  }
  for(const y of [j*48+2.73,j*48+45.27]){
   const x=skyX(seed,y)
   assert.equal(deckFloor(b.items,{x,y,z:0},ground(seed,x,y))[1],null)
   assert(!b.items.some(o=>o.block&&Math.abs(o.y-y)<o.l/2+1.2&&(o.z0||0)<2.5))
  }
 }
 assert.equal(last,424)
}
const types=new Set()
for(let i=-96;i<96;i++)for(let j=-96;j<96;j++){
 const z=zone(413,i,j)
 if(!['Ash plains','Snowy pines','Dune sea','Obsidian field'].includes(z))continue
 const ov=overlays(413,i,j)
 if(!ov?.lines[0]?.pass)continue
 const b=generate(413,i,j)
 types.add(z)
 for(const [x,y] of ov.lines[0].pts){
  assert.equal(overAt(ov,x,y),'road')
  assert(!b.items.some(o=>o.block&&Math.abs(o.x-b.x-x)<o.w/2+1.4&&Math.abs(o.y-b.y-y)<o.l/2+1.4))
 }
}
assert.equal(types.size,4)
console.log('Passed 64 skyways and all four pass types')
