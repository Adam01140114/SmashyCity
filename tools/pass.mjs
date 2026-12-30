import assert from 'node:assert/strict'
import {line,passSurface,passRoute} from '../city/pass.js'
import {generate} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {deckFloor} from '../city/roads.js'
import {spanAt} from '../city/layers.js'
import {startTour,tourStep} from '../city/tours.js'

const paths=new Set()
let maxGrade=0
for(let seed=1;seed<=64;seed++){
 const blocks=[]
 for(let i=-2;i<2;i++)for(let j=9;j<18;j++)blocks.push(generate(seed,i,j))
 const items=blocks.flatMap(b=>b.items)
 const spans=items.filter(o=>o.type==='span')
 assert.equal(spans.filter(o=>o.pass).length,3)
 paths.add(line(seed,504))
 let prev
 // WHERE THE DECK IS, ASKED OF THE DECK. This used to put the test body at a hard-coded 34.08 m,
 // the one number city/pass.js used for the whole crossing - and that number was the fault: the
 // ground at the north abutment is 33.20 on seed 7, so the bridge ended in a 0.90 m kerb that
 // deckFloor(), which will climb 0.70, would not let a car onto. The deck is pinned to the ground
 // at each end now and tools/abutment.mjs holds every deck in the world to that, so a check that
 // knows the height in advance is a check that cannot see the next version of it.
 const onDeck=spans.filter(o=>o.pass)
 const deckZ=(x,y)=>{for(const o of onDeck){const z=spanAt(o,x,y);if(z!=null)return z}return null}
 for(let y=432;y<=864;y++){
  const x=line(seed,y),G=ground(seed,x,y)
  const on=y>=600&&y<=696
  const dz=on?deckZ(x,y):null
  const [floor,deck]=deckFloor(spans,{x,y,z:dz!=null?dz-G:0},G)
  if(on)assert(deck?.pass)
  else{
   assert.equal(passSurface(seed,x,y),'road')
   const b=blocks.find(b=>x>=b.x&&x<b.x+48&&y>=b.y&&y<b.y+48)
   if(b&&y%4===0)assert(b.over.lines.some(l=>l.pts.some(([u,v])=>Math.hypot(b.x+u-x,b.y+v-y)<.001)))
  }
  const h=G+floor
  if(prev!=null)maxGrade=Math.max(maxGrade,Math.abs(h-prev))
  prev=h
  assert(!items.some(o=>o.block&&Math.abs(x-o.x)<o.w/2+1.4&&Math.abs(y-o.y)<o.l/2+1.4&&(o.z0||0)<floor+2&&o.h>floor))
 }
 const a={p:{cls:'car'}},g={seed,players:[{car:a}],emit(){},award(){},coins:0}
 assert(startTour(g,'pass'))
 for(const v of passRoute(seed)){Object.assign(a,{x:v.x,y:v.y,deck:v.z?{pass:true}:null});tourStep(g)}
 assert.equal(g.coins,110)
 assert.equal(g.tour,null)
}
console.log({variants:paths.size,maxGrade})
assert(paths.size>30&&maxGrade<.32)
