import assert from 'node:assert/strict'
import {Traffic} from '../city/traffic.js'
import {car,move} from '../city/physics.js'
function simulate({gap=14,oncoming=false,queue=false}={}){
 const a=car(1,'traffic','sedan',2.7,23-gap,0,gap>8?12:0)
 const b=car(2,'traffic','van',2.7,23)
 const g={cars:[a,b],players:[],world:{chunks:new Map(),seed:413,clear:()=>true,surface:()=> 'road'},t:0}
 const ai=Object.create(Traffic.prototype)
 ai.r=()=>.5;ai.g=g;ai.route(a);a.preferred=13
 if(queue)b.state='Waiting'
 if(oncoming)g.cars.push(car(3,'traffic','mini',-2.7,42,Math.PI,14))
 let min=100,states=new Set()
 for(let i=0;i<720&&a.y<38;i++){
  g.t=i/120
  if(i%12===0)ai.decide(a)
  states.add(a.state)
  move(a,a.ctrl,'road')
  if(Math.abs(a.y-b.y)<4.7)min=Math.min(min,Math.abs(a.x-b.x))
 }
 if(queue||oncoming||gap<13){
  assert(!states.has('Passing'))
  assert(states.has(queue?'Queued':'Yielding'))
  assert(a.v<.4&&a.y<18)
 }else{
  assert(states.has('Passing')&&states.has('Merging'))
  assert(min>a.r+b.r+.5)
  assert(a.y>=38&&a.x>1)
 }
}
for(const gap of [20,16,14,13,12,11,10])simulate({gap})
simulate({oncoming:true})
simulate({queue:true})
console.log('Passed 9 traffic scenarios')
