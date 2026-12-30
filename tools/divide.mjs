import assert from 'node:assert/strict'
import {TERRAIN,ground} from '../city/terrain.js'
import {generate} from '../city/world.js'
import {surface,spine,stops} from '../city/divide.js'
let steepest=0,peak=0
for(let seed=1;seed<=64;seed++){
 let last
 for(let x=864;x<=2592;x++){
  const y=spine(seed,x),z=ground(seed,x,y)
  assert.equal(surface(seed,x,y),'road')
  if(last!=null)steepest=Math.max(steepest,Math.abs(z-last))
  last=z
 }
 for(let i=18;i<54;i++)for(let j=-3;j<3;j++){
  const b=generate(seed,i,j)
  for(const o of b.items)if(o.block){
   // (a road's half width comes off city/terrain.js, so a widening turns this red - see tools/mesa.mjs)
   for(let x=Math.floor(o.x-o.w/2);x<=o.x+o.w/2;x++)
    assert.ok(Math.abs(o.y-spine(seed,x))>TERRAIN.roadEdge+o.l/2,seed+' '+o.id)
  }
  peak=Math.max(peak,ground(seed,b.x+24,b.y+24))
 }
 for(const v of stops(seed))assert.equal(surface(seed,v.x,v.y),'road')
 for(let x=1340;x<1920;x+=5)assert.equal(surface(seed,x,spine(seed,x)-54-11*Math.sin(x/55)),'water')
}
console.log({steepest,peak})
assert.ok(steepest<.35&&peak>150)
