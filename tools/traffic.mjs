import assert from 'node:assert/strict'
import {Traffic} from '../city/traffic.js'
import {car,move} from '../city/physics.js'
// THE LANE THE CARS SIT IN IS THE LANE THE ROAD HAS, not a number typed here. All three cars below stood
// at a literal +-2.7 m off the centre line, which was about a lane out on a 13.2 m carriageway and is
// nothing in particular on a 19.8 m one: city/motorists.js streetLane() steers a cruising car to
// laneOffsets()[1], which moved from 4.95 m to 7.425 m, so the car under test slid 4.7 m sideways out
// from under the van it was supposed to be stuck behind, stopped seeing it as an obstacle, and drove
// straight past at 12.81 m/s where the check wanted it stopped by 18 m. Nothing about the AI had changed.
// Off laneOffsets() the two cars share a lane at any width, which is the thing every scenario here is
// actually about.
import {laneOffsets} from '../city/roads.js'
const L=laneOffsets(0)
function simulate({gap=14,oncoming=false,queue=false}={}){
 const a=car(1,'traffic','sedan',L[oncoming?0:1],23-gap,0,gap>8?12:0)
 const b=car(2,'traffic','van',L[oncoming?0:1],23)
 const g={cars:[a,b],players:[],world:{chunks:new Map(),seed:413,clear:()=>true,surface:()=> 'road'},t:0}
 const ai=Object.create(Traffic.prototype)
 ai.r=()=>.5;ai.g=g;ai.route(a);a.preferred=13
 if(queue)b.state='Waiting'
 // THE ONCOMING SCENARIO HAS TO LEAVE THE OTHER CARRIAGEWAY AS THE ONLY WAY PAST, or it tests nothing.
 // It used to be one car coming the other way and nothing else, which blocked the overtake on a 13.2 m
 // road for one reason only: there was no room to pass except across the centre line. A 19.8 m road
 // gives a car TWO LANES OF ITS OWN, and city/traffic.js says so where it orders its two candidate
 // lines - "with four lanes the car has its own side to use and should not meet oncoming traffic
 // instead" - so it passed on its own side and tools/traffic.mjs:23 read that correct behaviour as a
 // car that had failed to stop. So the car under test and the van it is stuck behind sit in the INNER
 // lane here, a second van stands in the outer one, and the only line through is over the middle.
 // Mutation-tested: move the oncoming car out of the way and this scenario goes red on 'a car pulled
 // over the centre line', which is the whole of what it is for. Passes identically at ROAD_EDGE 6.6.
 let onc=null
 if(oncoming){g.cars.push(car(4,'traffic','van',L[1],23))
  onc=car(3,'traffic','mini',-L[0],42,Math.PI,14);g.cars.push(onc)}
 let min=100,states=new Set(),nearOnc=100,crossed=0
 for(let i=0;i<720&&a.y<38;i++){
  g.t=i/120
  if(i%12===0)ai.decide(a)
  states.add(a.state)
  move(a,a.ctrl,'road')
  if(Math.abs(a.y-b.y)<4.7)min=Math.min(min,Math.abs(a.x-b.x))
  if(onc){
   if(a.x<=0)crossed++                                        // over the centre line, into the other carriageway
   if(Math.abs(a.y-onc.y)<6)nearOnc=Math.min(nearOnc,Math.abs(a.x-onc.x))
  }
 }
 if(oncoming){
  // THE RULE, ASSERTED DIRECTLY AND AT ANY WIDTH: it may overtake or it may wait, but it NEVER crosses
  // the centre line into something coming the other way, and never comes near it.
  assert.equal(crossed,0,'a car pulled over the centre line with traffic coming the other way')
  assert(nearOnc>a.r+onc.r+.5,'a car passed within '+nearOnc.toFixed(2)+' m of oncoming traffic, '
   +'which needs '+(a.r+onc.r+.5).toFixed(2))
  assert(a.y>=38||a.v<.4,'the car neither got past nor stopped: y='+a.y.toFixed(1)+' v='+a.v.toFixed(2))
 }else if(queue||gap<13){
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
