// Breakwater Run's release checks (driving.md): 100 seeds' coasts, worked out without a browser. Run with Node 22+
// from the project root: node tools/breakwater.mjs
//  - the coast road runs unbroken from the north edge street's corner to the east one's, never steeper than 12%, its
//    tarmac where its heights say (no step, no hole), every bit of it road underfoot
//  - nothing solid stands on any of the coast's roads; the guard rails stand off them
//  - the tunnel's roofed, with room under the roof; the cliffs drop to real water; the edge streets are streets
//  - traffic and the sat-nav can get onto it at both ends (routes.js exits), and off it onto the town's streets
import assert from 'node:assert/strict'
import {generate,World} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {plan,bwRoad,X0,X1,Y0,Y1,W_END,E_END} from '../city/breakwater.js'
import {exits} from '../city/routes.js'
const {hypot,abs,max,min}=Math
let worst={grade:0,step:0},n=0
for(let seed=1;seed<=100;seed++){
 const P=plan(seed),W=new World(seed),main=bwRoad(seed)
 // the ends: the two corners, mirrored with the coast
 const wx=P.world(W_END[0]),ex=P.world(E_END[0])
 assert.deepEqual(main[0].slice(0,2),[wx,W_END[1]],'seed '+seed+': the road leaves the north edge street at its corner')
 assert.deepEqual(main.at(-1).slice(0,2),[ex,E_END[1]],'seed '+seed+': the road meets the east edge street at its corner')
 let len=0
 for(let k=1;k<main.length;k++){
  const d=hypot(main[k][0]-main[k-1][0],main[k][1]-main[k-1][1]);len+=d
  assert(d<4.5,`seed ${seed}: a gap in the road at ${main[k].map(v=>v.toFixed(0))}`)
  if(d>.5){const g=abs(main[k][2]-main[k-1][2])/d;worst.grade=max(worst.grade,g);assert(g<.125,`seed ${seed}: ${(g*100).toFixed(0)}% at ${main[k].map(v=>v.toFixed(0))}`)}
 }
 assert(len>1150&&len<1500,'seed '+seed+': the road is '+len.toFixed(0)+' m')
 for(const r of P.roads){
  if(r.deck)continue
  // No road may run close enough to ITSELF to fight over its own ground. bwHeight benches a road level for 5.7 m
  // either side and blends back over another 5.5, so two stretches of one road nearer than 11.2 m share those cells
  // and the ground can only be cut to one of them - which buries the other one's tarmac. (The market bypass was laid
  // out from a mix of XT and X1 offsets that crossed over, so it doubled back and ran within 0.3 m of itself, two
  // laps at different heights; the tightest thing here that is MEANT to double back, the hairpins, keeps 18 m.)
  for(let a=0;a<r.pts.length;a+=2)for(let b=a+2;b<r.pts.length;b+=2){
   if(r.L[b]-r.L[a]<24)continue
   const d=hypot(r.pts[a][0]-r.pts[b][0],r.pts[a][1]-r.pts[b][1])
   assert(d>11.2,`seed ${seed}: the ${r.name} road doubles back to ${d.toFixed(1)} m of itself at ${P.world(r.pts[a][0]).toFixed(0)},${r.pts[a][1].toFixed(0)}`)
  }
  // (every point of it, not every other: half the road went unmeasured, and the bypass's worst points were in the
  //  half nobody looked at on 10 of the first 100 seeds)
  for(let k=0;k<r.pts.length;k++){
   const [dx,y,h]=r.pts[k],x=P.world(dx),G=ground(seed,x,y),s=W.surface(x,y)
   // (where two roads meet the ground's between their heights: a little more room there)
   const joint=P.roads.some(q=>q!==r&&!q.deck&&q.pts.some(p=>hypot(p[0]-dx,p[1]-y)<12))
   worst.step=max(worst.step,abs(G-h))
   // (the ground's 4 m cells can't follow a steep side road's bends exactly: a little more room off the main road)
   assert(abs(G-h)<(joint?1.1:r.name==='main'?.5:.7),`seed ${seed}: the ${r.name} road's ground is ${(G-h).toFixed(2)} m off its height at ${x.toFixed(0)},${y.toFixed(0)}`)
   assert(['road','bridge','gravel'].includes(s),`seed ${seed}: ${s} underfoot on the ${r.name} road at ${x.toFixed(0)},${y.toFixed(0)}`)
  }
 }
 // nothing solid on a road (a box's nearest point to the road's middle further than half its width)
 const items=[]
 for(let i=-8;i<=8;i++)for(let j=-21;j<=-10;j++)items.push(...generate(seed,i,j).items)
 for(const o of items){
  if(!o.block||o.rail||o.type==='guard'&&o.z0>1)continue
  for(const r of P.roads){
   for(let k=0;k<r.pts.length;k+=2){
    const [dx,y]=r.pts[k],x=P.world(dx),cx=max(o.x-o.w/2,min(x,o.x+o.w/2)),cy=max(o.y-o.l/2,min(y,o.y+o.l/2))
    if(hypot(cx-x,cy-y)<r.w/2-.3&&!(r.deck&&o.type==='guard'))assert.fail(`seed ${seed}: a ${o.type} on the ${r.name} road at ${o.x.toFixed(1)},${o.y.toFixed(1)}`)
   }
  }
 }
 // the tunnel: roofed for at least 48 m, 6 m clear under the roof
 const roofs=items.filter(o=>o.type==='troof')
 assert(roofs.length>=6,'seed '+seed+': '+roofs.length+' roof pieces over the tunnel')
 for(const o of roofs)assert(o.z0>=6&&abs(ground(seed,o.x,o.y)-o.g)<.6,'seed '+seed+': the tunnel roof at '+o.y.toFixed(0)+' sits wrong')
 assert(items.filter(o=>o.type==='tportal').length>=2,'seed '+seed+': a portal at each end of the tunnel')
 // the cliffs drop to water: off the lookout, the harbour's at sea level
 const L=P.look,lx=P.world(L.x-24)
 assert(W.surface(lx,L.y)==='water'&&ground(seed,lx,L.y)<.3,'seed '+seed+': the water below the lookout')
 assert(ground(seed,P.world(L.x),L.y)>12,'seed '+seed+': the lookout up on the cliff')
 // the edge streets
 for(const [x,y] of [[X0+3,-700],[X1-3,-700],[0,Y1-3],[-200,Y1-3],[300,Y1-3]])assert(['road','bridge'].includes(W.surface(x,y)),'seed '+seed+': the edge street at '+x+','+y)
 // in and out: at each end a way onto the coast road and the town's streets
 const at=p=>exits(W,p[0],p[1])
 const wE=at(main[0]),eE=at(main.at(-1))
 assert(wE.some(e=>e.curve&&e.path.length>300)&&wE.some(e=>!e.curve),'seed '+seed+': the north end has the road and the streets')
 assert(eE.some(e=>e.curve&&e.path.length>300)&&eE.some(e=>!e.curve),'seed '+seed+': the east end has the road and the streets')
 // no grid edges inside it
 assert(!at([wx,Y1-48]).length||at([wx,Y1-48]).every(e=>e.curve),'seed '+seed+': no streets inside the coast')
 n++
}
console.log(`Passed ${n} coasts - steepest ${(worst.grade*100).toFixed(1)}%, ground off a road's height by at most ${worst.step.toFixed(2)} m`)
