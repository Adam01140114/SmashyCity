import assert from 'node:assert/strict'
import {generate} from '../city/world.js'
import {routine,exitBlocked} from '../city/civic.js'
import {tutorial} from '../city/region.js'
const counts={}
for(const seed of [1,2,19,413,5531]){
 for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
  const b=generate(seed,i,j)
  if(tutorial(i,j))assert.ok(!b.court)
  if(!b.court)continue
  const {kind}=b.court
  counts[kind]=(counts[kind]||0)+1
  assert.deepEqual(generate(seed,i,j),b)
  assert.equal(new Set(b.items.map(o=>o.id)).size,b.items.length)
  for(const o of b.items.filter(o=>o.id.includes('/court'))){
   const w=o.type==='vehicle'?2.7:o.w/2,l=o.type==='vehicle'?3:o.l/2
   assert.ok(Math.abs(o.x-b.x-24)+w<17.4&&Math.abs(o.y-b.y-24)+l<17.4)
   for(const v of b.items)if(v.block&&v!==o)
    assert.ok(Math.abs(o.x-v.x)>=w+v.w/2||Math.abs(o.y-v.y)>=l+v.l/2,[seed,b.id,kind,o.type,v.type].join(' '))
  }
 }
}
assert.equal(Object.keys(counts).length,4)
assert.deepEqual([2,8,13,15,17,20,23].map(routine),['quiet','commute','dining','leisure','commute','dining','quiet'])
for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
 const a={z:0},node={x:0,y:0},b={x:10*dx+2.7*dy,y:10*dy-2.7*dx,z:0,v:0}
 const check=()=>exitBlocked([a,b],a,node,dx,dy)
 assert.ok(check())
 b.v=8;assert.ok(!check())
 b.v=0;b.z=5;assert.ok(!check())
 b.z=0;b.x-=dy*5.4;b.y+=dx*5.4;assert.ok(!check())
}
console.log(counts)
