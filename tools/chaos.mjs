import assert from 'node:assert/strict'
import {autos,car,move,HANDLING} from '../city/physics.js'
import {pileup,initDamage,debrisStep} from '../city/destruction.js'
// WHICH CAR-CLASS VEHICLES ARE ALLOWED TO BE SLOW, AND WHY. Without this the check has a hole big
// enough to drive a tank through, in both directions: give a road car a `top` and it stops owing us
// 95 mph; take the tank's `top` away and it goes back to the 158 mph it used to do by accident,
// which passes the road-car floor happily. Mutation-tested both ways - each one flips this list, and
// a list that must match exactly is what turns either into a failure with a name on it.
const CAPPED={tank:'a six-tonne tracked vehicle; 17 m/s is about what a real one does, and it used '
 +'to do 158 mph because roadLimit() floored everything at 44 m/s'}
const capped=[]
const speeds=[]
for(const [name,p] of Object.entries(autos)){
 if(p.cls!=='car')continue
 const a=car(1,'player',name,0,0)
 for(let i=0;i<3600;i++)move(a,{turn:0,gas:1,brake:0},'road')
 speeds.push(a.v*2.23694)
 // A ROAD CAR DOES 95 MPH. A VEHICLE THAT DECLARES ITS OWN TOP SPEED IS HELD TO THAT INSTEAD.
 //
 // This asserted 95 of everything with cls 'car', which was true while everything with cls 'car' was
 // a road car. Then the tank became drivable (Robert: "if youre gonna put it in the military base
 // then you might as well consider it a vehicle"), and a tank is a car-class vehicle that is MEANT
 // to be slow - 17 m/s, about 38 mph, which is roughly what a real one does. The old floor would
 // have been satisfied only by giving it back the 158 mph it used to do by accident.
 //
 // So: ask HANDLING whether this vehicle declares a `top`. One that does is deliberately capped, and
 // the thing worth checking is that it actually REACHES its cap - a cap it cannot reach is a vehicle
 // that does not go. One that does not declare a top is a road car and owes us 95.
 // Resolved the way physics.js handling() resolves it - label, then kind - not by the autos key.
 // Looked up by key alone, a vehicle capped through its KIND (adding sedan:{top:17} catches the taxi
 // too) reads as uncapped and fails the 95 floor with a message blaming the wrong thing.
 const cap=(HANDLING[p.label?.toLowerCase()]||HANDLING[p.kind]||{}).top
 if(cap==null)assert.ok(speeds.at(-1)>=95,name+' only reaches '+speeds.at(-1).toFixed(1)+' mph, and '
  +'it declares no top speed of its own, so it is meant to be an ordinary road car')
 else{
  assert.ok(a.v>=cap*.9,name+' declares a top of '+cap+' m/s but only reaches '+a.v.toFixed(1)
   +' - a vehicle that cannot reach its own cap is one that does not go')
  capped.push(name)
 }
}
assert.ok(speeds.length)
{
 const want=Object.keys(CAPPED).sort(),got=capped.sort()
 const gained=got.filter(n=>!want.includes(n)),lost=want.filter(n=>!got.includes(n))
 assert.ok(!gained.length,gained.join(', ')+' now declares its own top speed, so it no longer has to '
  +'reach 95 mph. If that is deliberate, add it to CAPPED with the reason; a road car quietly '
  +'escaping the floor is how a car becomes slow and nothing says so.')
 assert.ok(!lost.length,lost.join(', ')+' no longer declares a top speed, so it is now held to the '
  +'95 mph road-car floor - which it may well pass by going far too fast for what it is. '
  +Object.entries(CAPPED).filter(([n])=>lost.includes(n)).map(([n,w])=>n+': '+w).join('; '))
}
console.log(speeds.length,Math.min(...speeds),Math.max(...speeds))
const player={who:'player'},b={who:'traffic'},c={who:'traffic',hp:0,x:0,y:0}
const g={t:1,mine:v=>v===player,points:0,award(n){this.points+=n},spray(){},cars:[player,b,c]}
initDamage(g)
pileup(g,player,b,16)
pileup(g,b,c,11)
pileup(g,b,c,11)
assert.equal(g.points,90)
g.response={x:0,y:0,time:1,span:48}
g.scrap=[{x:0,y:0,until:60},{x:20,y:0,until:60}]
g.t=15
debrisStep(g)
assert.equal(c.remove,true)
assert.equal(g.scrap.length,1)
