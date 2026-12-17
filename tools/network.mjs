// Check the rendered street plan against loaded and unloaded navigation.
import assert from 'node:assert/strict'
import {boulevard,closed} from '../city/network.js'
import {diag,signal,roundabout} from '../city/roads.js'
import {World} from '../city/world.js'
import {project,trace,logical} from '../city/alignment.js'
import {exits,itinerary} from '../city/routes.js'
import {laneOf} from '../city/traffic.js'
import {car,move} from '../city/physics.js'

let runs=0,short=0,links=0,chains=0,maximum=0,top=0
const sizes=new Set()
for(let seed=1;seed<=24;seed++){
 const w=new World(seed),roads=new Set()
 const laneClear=(x,y)=>{
  assert.equal(w.surface(x,y),'road',JSON.stringify([seed,x,y]))
  for(const o of w.near(x,y,2))if(o.block)
   assert(Math.abs(o.x-x)>=1.1+o.w/2||Math.abs(o.y-y)>=1.1+o.l/2,JSON.stringify([seed,x,y,o.id]))
 }
 for(let i=-9;i<9;i++)for(let j=-9;j<9;j++){
  const r=boulevard(seed,i,j)
  if(r)roads.add(r)
  if(!closed(seed,i,j))continue
  const mid=project(seed,i*48+24,j*48)
  assert.equal(w.surface(...mid),'grass')
  assert(!exits(w,i*48,j*48).some(e=>e.dir===1))
  assert(!exits(w,(i+1)*48,j*48).some(e=>e.dir===3))
 }
 w.stream(0,0,12)
 for(let i=-9;i<9;i++)for(let j=-9;j<9;j++){
  const d=diag(seed,i,j)
  if(!d)continue
  const dx=d===1?1:-1
  const from=[(i+(dx===1?0:1))*48,j*48],to=[from[0]+dx*48,from[1]+48]
  const pts=trace(seed,[from,to])
  links++
  if(diag(seed,i+dx,j+1)===d)chains++
  for(const [a,b] of [[from,to],[to,from]]){
   const edge=exits(w,...a).find(e=>e.avenue&&e.end[0]===b[0]&&e.end[1]===b[1])
   assert(edge&&edge.cost<85)
   const route=itinerary(w,{x:a[0],y:a[1]},{x:b[0],y:b[1]})
   assert.deepEqual(route,[a,a,b,b])
  }
  for(const path of [pts,[...pts].reverse()]){
   const lane=laneOf(path.slice(1),path[0])
   for(let k=0;k<lane.length-1;k++){
    const [x,y]=lane[k],[u,v]=lane[k+1]
    for(let n=0;n<4;n++)laneClear(x+(u-x)*n/4,y+(v-y)*n/4)
   }
  }
 }
 for(const {i,start,end} of roads){
  if(i===null){short++;continue}
  runs++
  sizes.add(end-start)
  maximum=Math.max(maximum,(end-start)*48)
  for(let j=start;j<end;j++){
   if(j>start){
    assert.deepEqual(exits(w,i*48,j*48).map(e=>e.dir),[0,2])
    assert(!signal(seed,i,j)&&!roundabout(seed,i,j))
    for(const side of [-24,24])assert.equal(w.surface(...project(seed,i*48+side,j*48)),'grass')
   }
   for(let v=0;v<48;v+=2)for(const side of [2.7,-2.7])laneClear(...project(seed,i*48+side,j*48+v))
  }
  // Full throttle from rest, closed course with no other vehicles.
  if(end-start>=7){
   const a=car(1,'player','sport',...project(seed,i*48+2.7,start*48),0,0)
   for(let k=0;k<2400;k++){
    const [x,y]=logical(seed,a.x,a.y)
    if(y>=end*48)break
    const [u,v]=project(seed,i*48+2.7,y+Math.max(8,a.v*.4))
    const turn=Math.max(-1,Math.min(1,3*(Math.atan2(u-a.x,v-a.y)-a.a)-a.omega*.3))
    move(a,{turn,gas:1,brake:0},'road')
    assert(Math.abs(x-i*48)<5.4)
    top=Math.max(top,a.v)
   }
   assert(logical(seed,a.x,a.y)[1]>=end*48)
  }
 }
}
assert(runs>100&&short>80&&sizes.size>=5&&maximum>=336)
assert(links>400&&chains>120&&top>42.5)
console.log({runs,short,links,chains,maximum,top})
