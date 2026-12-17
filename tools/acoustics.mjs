import assert from 'node:assert/strict'
import {car,garage,autos} from '../city/physics.js'
import {engine,passing,scene} from '../city/acoustics.js'
for(const id of garage){
 const v=engine(autos[id],id)
 assert(v.tone>0&&v.bands.every(x=>x>0))
}
assert.equal(new Set(['finch','dune','sable','arrow'].map(id=>engine(autos[id],id).bands)).size,4)
const p=car(1,'player','sport',0,0),a=car(2,'traffic','mini',4,12,Math.PI,22)
const approach=passing(p,a,0)
a.y=-12
const away=passing(p,a,0)
assert(approach.hz>away.hz&&approach.pan>0&&passing(p,a,Math.PI).pan<0)
a.z=12
assert.equal(passing(p,a,0),null)
a.z=0;a.parked=true
assert.equal(passing(p,a,0),null)
const roof={type:'troof',x:0,y:0,w:15,l:8,z0:6}
let zone='Peach Hollow'
const g={world:{near:()=>[roof],at:()=>({zone})},level:0,t:3}
assert.equal(scene(g,p).echo,1)
p.z=9
assert.equal(scene(g,p).echo,0)
p.z=0;p.y=10
const orchard=scene(g,p)
zone='Vermilion Narrows'
const canyon=scene(g,p)
zone='Starfall Basin'
assert(canyon.echo>0&&orchard.hz>scene(g,p).hz&&scene(g,p).hz>canyon.hz)
const calm=scene(g,p).gain
g.level=5
assert(scene(g,p).gain<calm)
console.log('Garage voices, passing pitch, pan, cover and district transitions passed')
