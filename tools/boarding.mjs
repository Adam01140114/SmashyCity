// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
const g=new Getaway(),q=g.players[0],car=q.car
car.v=0
g.eject(q,true)
assert.equal(q.walker.hp,65)
for(const [hp,wreck] of [[2,true],[6,false],[45,true]]){
 q.walker.hp=hp
 g.board(q,car)
 g.eject(q,wreck)
 assert.equal(q.walker.hp,hp)
}
console.log('Health carries through swaps and wrecks')
