import assert from 'node:assert/strict'
import {car,resolve,impulse,move,step} from '../city/physics.js'
import {impact} from '../city/dynamics.js'
import {restore,damageLabel,initDamage,wreck,debrisStep,shed} from '../city/destruction.js'

const sedan=(v=25)=>car(1,'player','sedan',0,0,0,v)
const g={t:0,fx:[],mine:()=>true,spray(){this.fx.push({})},emit(){},award(){},coins:0,smashed:0}
initDamage(g)
function strike(x,v=35,rear=false){
 const a=sedan(rear?-v:v),post={x,y:rear?-2.15:2.15,w:.4,l:.5}
 const n=resolve(a,post),dv=impulse(a,post,n)/a.p.mass
 a.hp-=(dv-6.3)*.87/a.p.armor
 impact(g,a,n,100,dv);shed(g,a,100)
 assert(a.hp>0&&g.slowUntil<0)
 return {flat:a.flat,rackDamage:a.rackDamage}
}
const front=strike(.8),rear=strike(.8,35,true)
assert.equal(damageLabel(front),'Right front flat · Pulls right')
assert.equal(damageLabel(rear),'Right rear flat')
assert.equal(damageLabel(strike(0)),'')
assert.equal(damageLabel(strike(.8,15)),'Pulls right')
function drive(fault,turn=0,brake=0){
 const a=Object.assign(sedan(),fault)
 a.distance=0
 for(let i=0;i<2/step&&a.v>.3;i++){
  move(a,{gas:brake?0:.3,brake,turn},'road')
  a.distance+=a.v*step
 }
 return a
}
const straight=drive(front),corrected=drive(front,-.155)
assert(straight.x>3&&Math.abs(corrected.x)<1&&corrected.v>18)
assert(Math.abs(straight.x+drive(strike(-.8)).x)<1e-6)
const stop=drive({},0,1).distance,damaged=drive(front,0,1).distance
assert(damaged>stop+1)
assert(drive(rear,.46).drift>drive({},.46).drift)
const fixed={...front,hp:100}
restore(fixed)
assert.equal(damageLabel(fixed),'')
assert.equal(drive(fixed).x,0)
assert.equal(drive(fixed,0,1).distance,stop)

// A stationary third car has to be hit by the second before it moves.
function chain(offset){
 const a=sedan(32),b=car(2,'traffic','sedan',0,4.45),c=car(3,'traffic','mini',offset,0)
 c.y=b.y+(b.p.l+c.p.l)/2+.55
 const momentum=()=>[a,b,c].reduce((p,v)=>p+v.p.mass*v.vy,0)
 const before=momentum()
 impulse(a,b,resolve(a,b))
 assert.equal(c.vy,0)
 for(let i=0;i<20;i++){
  b.y+=b.vy*step
  const n=resolve(b,c)
  if(n){impulse(b,c,n);break}
 }
 assert(Math.abs(momentum()-before)<1e-8)
 return c.vy
}
assert(chain(0)>8&&chain(3)===0)
const a=sedan(25),b=car(2,'traffic','sedan',1,4)
impulse(a,b,resolve(a,b))
assert(Math.abs(a.spin)>1&&b.vy>0&&b.vy<12)
function debris(blocked){
 initDamage(g)
 const box=(x,y,type='crate')=>({id:x+','+y,x,y,w:1,l:1,type,block:true})
 const source=box(0,0),target=box(0,4),side=box(1,1)
 const objects=[target,side]
 if(blocked)objects.push(box(0,2,'wall'))
 g.world={near:()=>objects,break(o){o.gone=true}}
 wreck(g,sedan(),source,{nx:0,ny:-1,speed:23})
 g.t+=.3;debrisStep(g)
 assert(!side.gone)
 assert.equal(!!target.gone,!blocked)
}
debris(true);debris(false)
console.log({pull:straight.x,corrected:corrected.x,stop,damaged,thirdCar:chain(0)})

// A light strike on the opposite side cannot flip a full bend.
// Once combined, the label must agree with the direction of travel.
const bent=Object.assign(sedan(),front)
impact(g,bent,{x:-1,y:2},100,10)
assert(bent.rackDamage>0&&bent.rackDamage<1)
const mixed={flat:'LF',rackDamage:.3}
assert.match(damageLabel(mixed),/Pulls left/)
assert(drive(mixed).x<0)
