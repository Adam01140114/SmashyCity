import assert from 'node:assert/strict'
import {generate} from '../city/world.js'
import {bend,surface,traffic} from '../city/hills.js'
import {TERRAIN,ground} from '../city/terrain.js'
import {deckFloor,deckAt} from '../city/roads.js'
import {startTour,tourStep} from '../city/tours.js'
import {car} from '../city/physics.js'
let grade=0,clearance=Infinity,step=0,bad={},buried=0,where
for(let seed=1;seed<=64;seed++){
 const items=[]
 for(let i=-13;i< -8;i++)for(let j=-4;j<3;j++)items.push(...generate(seed,i,j).items)
 const decks=items.filter(o=>o.type==='span')
 assert.equal(decks.length,12)
 const G=(x,y)=>ground(seed,x,y)
 for(const o of items.filter(o=>o.block&&!o.hill)){
  for(let x=o.x-o.w/2;x<=o.x+o.w/2;x+=.5){
   if(Math.abs(bend(seed,x)-o.y)-o.l/2<5.59){bad[o.type]=(bad[o.type]||0)+1;break}
  }
 }
 for(const y of [-2.7,2.7]){
  let prev
  for(let x=-624;x<=-384;x+=.5){
   const g=G(x,y),o=decks.find(d=>Math.abs(d.x-x)<=3)
   const z=o?deckAt(o,x,y)-g:0
   if(z<buried)buried=z
   const top=g+Math.max(z,0)
   if(prev!=null&&Math.abs(top-prev)*2>grade){grade=Math.abs(top-prev)*2;where=[seed,x,y]}
   // (a road's half width comes off city/terrain.js, so a widening turns this red - see tools/mesa.mjs)
   if(Math.abs(x+480)<TERRAIN.roadEdge){
    clearance=Math.min(clearance,z-.9)
    assert(!deckFloor(decks,{x,y,z:0},g)[1])
    assert(deckFloor(decks,{x,y,z},g)[1]?.hill)
   }
   if(prev!=null&&o)step=Math.max(step,Math.abs(top-prev))
   prev=top
   const r=bend(seed,x)
   assert.equal(surface(seed,x,r),'road')
   if(x>-619&&x< -390){
    const goal=traffic(seed,{x,y:r,a:Math.PI/2})
    assert.equal(surface(seed,goal.x,goal.y),'road')
   }
  }
 }
 const a=car(1,'player','sport',0,0),g={seed,players:[{car:a}],coins:0,emit(){},award(){}}
 assert(startTour(g,'hills'))
 for(const v of g.tour.views){
  Object.assign(a,{x:v.x,y:v.y,deck:v.z?{hill:true}:null})
  if(v.low||v.z){
   const k=g.tour.i,d=a.deck;a.deck=d?null:{hill:true}
   tourStep(g);assert.equal(g.tour.i,k);a.deck=d
  }
  tourStep(g)
 }
 assert(!g.tour&&g.coins===180)
}
console.log({grade,where,clearance,step,bad,buried})
assert.deepEqual(bad,{})
assert(grade<.34&&step<.18&&clearance>5.5)

// Exercise actual movement, deck acquisition and collision resolution.
// A geometric clearance test alone misses a car hitting an abutment.
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
for(const [x,y,dx,dy] of [[-558,-2.7,1,0],[-408,2.7,-1,0],[-477.3,-70,0,1],[-552,-45,0,1]]){
 const g=new Getaway(()=>{},{mode:'Cruise',seed:413,density:0}),a=g.p
 Object.assign(a,{x,y,forward:13,v:13,vx:dx*13,vy:dy*13,a:Math.atan2(dx,dy),gx:undefined,z:0})
 g.world.stream(x,y)
 g.traffic.step=()=>{}
 g.cars.splice(0,g.cars.length,a)
 const target=dx?145:Math.abs(y)*2
 const distance=()=>(a.x-x)*dx+(a.y-y)*dy
 let peak=0,over=false,air=0
 for(let j=0;j<1600&&distance()<target;j++){
  g.step({gas:a.v<18?1:0,brake:a.v>19?.5:0})
  peak=Math.max(peak,a.z)
  over||=!!a.deck?.hill
  air=Math.max(air,a.air)
 }
 assert(distance()>=target&&a.hp===100&&air===0)
 assert.equal(over,!!dx)
 assert(dx?peak>8:peak===0)
}
