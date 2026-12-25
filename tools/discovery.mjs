// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {hideouts} from '../city/world.js'
// A BUDGET OF ITS OWN (tools/deadline.mjs). 17.4 s measured on 2026-12-25 at load 5-6; a copy of this
// check was once found alive at 23 HOURS with 1133 minutes of CPU burnt, which no amount of
// contention explains. A setTimeout cannot stop a sweep like the 250-seed one below - the event loop
// never turns inside it - so budget() runs this check on a worker thread and keeps the clock on the
// empty main thread; clock.at() only tells that thread how far it has got.
import {budget} from './deadline.mjs'
const clock=await budget('discovery',300,'250 seeds of hideouts, ramps and gates')
for(const seed of [413,41,1])for(const n of [3,4]){
clock.at('the jump trial: seed '+seed+', secret'+n)
const g=new Getaway(()=>{},{mode:'Cruise',seed,density:0})
const {i,j}=hideouts(seed).find(s=>s.n===n)
g.world.stream(i*48,j*48)
const b=g.world.chunks.get(i+','+j),o=b.items.find(o=>o.type==='ramp'),a=g.p
g.cars=[a];g.traffic.step=()=>{}
Object.assign(a,{x:o.x,y:o.y-10,v:21,vy:21,vx:0,a:0})
// Fly it out until the jump RESOLVES - the trial is settled and the car is back on the ground -
// rather than for a fixed number of ticks. The secret is awarded by the LANDING (flight() in
// discovery.js only calls take() when game.js hands it land), so a tick budget that runs out in
// mid-air tests nothing at all. That is exactly what happened: 240 ticks was calibrated against the
// old tent-shaped ramp (6.5 m of air, 37.9 m long), the squared-off four-sided ramp flies 7.23 m and
// 39 m (PROGRESS-LOOP, "Ramps slope on all four sides"), and the car now touches down on tick 243
// to 249 - three to nine ticks after the loop had already given up.
let pass=-1,armed=false,settled=false
for(let k=0;k<900&&a.y-o.y<80;k++){
g.step(a.y<o.y+3?{gas:1}:a.z>0?{}:{brake:1})
if(a.trial){armed=true;pass=a.trial.passed}
else if(armed&&!(a.air>0)){settled=true;break}
}
assert(armed,'secret'+n+', seed '+seed+': driving over the ramp never armed a jump trial')
assert(settled,'secret'+n+', seed '+seed+': the car never came down - the flight outlasted the budget, '+
 'so the landing that awards the secret never happened and nothing below was tested')
assert.equal(a.hp,100);assert(g.found.has("secret"+n));assert.equal(pass,n-2)
}
import {generate} from '../city/world.js'
import {secrets,explore,flight,launch} from '../city/discovery.js'
import {garage} from '../city/physics.js'
for(let seed=1;seed<=250;seed++){
 clock.at('seed '+seed+' of 250, checking hideouts and gates')
 const list=hideouts(seed)
 assert.equal(new Set(list.map(s=>s.n)).size,5)
 for(const {n,i,j} of list){
  const b=generate(seed,i,j)
  assert.equal(b.secret.n,n)
  if(secrets[n].range){
   // The jump secrets are a ramp and its gates. Every one of them has to BE there, carrying the
   // marker launch() reads, and every post has to have its partner across the gate - a prop that
   // moved file, or lost its secret, leaves a gate you cannot score and nothing else says so.
   const r=b.items.find(o=>o.type==='ramp'&&o.secret===n)
   assert(r,'seed '+seed+' secret'+n+': no ramp carrying the secret marker')
   const posts=b.items.filter(o=>o.type==='jumpPost'&&o.secret===n)
   assert(posts.length&&posts.length%2===0,'seed '+seed+' secret'+n+': '+posts.length+' gate posts')
   for(const q of posts)assert(posts.some(o=>o!==q&&Math.abs(o.y-q.y)<.01&&o.side===-q.side&&
    Math.abs(Math.abs(o.x-r.x)-Math.abs(q.x-r.x))<.01),'seed '+seed+' secret'+n+
    ': a gate post with no partner across the gate')
  }
  assert(!b.items.some(o=>o.block&&Math.abs(o.x-b.secret.x)<o.w/2+2&&Math.abs(o.y-b.secret.y)<19))
  if(n<2){
   const v=b.items.find(o=>o.type==='vehicle')
   assert(v.model===secrets[n].model&&garage.includes(v.model))
  }
 }
}
const g=new Getaway(()=>{},{mode:'Cruise',seed:413}),a=g.p
for(const {n,i,j} of hideouts(413)){
 clock.at('scoring secret'+n+' on seed 413')
 g.world.stream(i*48,j*48)
 const b=g.world.chunks.get(i+','+j),before=g.coins
 Object.assign(a,{x:b.secret.x,y:b.secret.y,v:10})
 explore(g)
 if(n===2)assert.equal(g.coins,before)
 a.v=0;explore(g);explore(g)
 if(n<3)assert.equal(g.coins,before+secrets[n].cash)
 else{
  const r=b.items.find(o=>o.type==='ramp')
  // WHERE the game scores a gate, measured rather than assumed. furnish() puts the posts down and
  // flight() tests the distances, in two separate lists of numbers that nothing ties together: move
  // the posts and the trigger stays where it was, so the player flies between two posts and scores
  // nothing while clear air a few metres away scores instead. Step the car up the jump and note
  // every distance at which `passed` goes up; they must be where the posts actually stand.
  const posts=b.items.filter(o=>o.type==='jumpPost')
  const postDy=[...new Set(posts.map(o=>+(o.y-r.y).toFixed(2)))].sort((u,v)=>u-v)
  const scored=[]
  launch(g,a,r)
  Object.assign(a,{x:r.x,z:2,vy:11,vx:0,hp:100,hit:0,flip:0})
  for(let dy=0,seen=0;dy<=60&&a.trial;dy+=.05){
   a.y=r.y+dy;flight(g,a,0,false)
   if(a.trial&&a.trial.passed>seen){seen=a.trial.passed;scored.push(+dy.toFixed(2))}
  }
  a.trial=null
  assert.equal(scored.length,postDy.length,'secret'+n+': '+postDy.length+' gates of posts stand there, '+
   'but flying straight up the middle scores '+scored.length+' ('+scored+')')
  postDy.forEach((d,k)=>assert(Math.abs(scored[k]-d)<.6,'secret'+n+': the gate whose posts stand at '+
   d+' m off the ramp is scored at '+scored[k]+' m - posts and trigger have come apart'))
  // and the gap the game allows must be the gap you can see between the posts
  const postDx=Math.min(...posts.map(o=>Math.abs(o.x-r.x)))
  assert(secrets[n].width<postDx&&secrets[n].width>postDx-1.6,'secret'+n+': the game allows '+
   secrets[n].width+' m either side of the middle but the posts stand '+postDx+' m out')
  launch(g,a,r);a.y=r.y+12;a.z=0;flight(g,a,0,false)
  assert(!a.trial)
  launch(g,a,r);a.z=2;a.x=r.x+4;flight(g,a,0,false)
  assert(!a.trial);a.z=0
  assert.equal(g.coins,before)
 }
}
console.log('250 seeds, six clean jumps, missed gates and one-time rewards passed')
