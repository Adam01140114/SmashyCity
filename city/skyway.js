import {skyX,region} from './region.js'
import {ground} from './terrain.js'

// Both ramps meet street level. Sample every eight metres to follow the rolling city.
export function skyHeight(seed,y){
 const t=Math.max(0,Math.min(1,(y-56)/368))
 return ground(seed,skyX(seed,y),y)+.06+Math.min(1,Math.min(t,1-t)*8)*7.4+
   (8+region(seed).phase)*Math.sin(Math.PI*t)**2
}
export function skyway(seed,b){
 const X=y=>skyX(seed,y),H=y=>skyHeight(seed,y)
 const start=Math.max(56,b.y),end=Math.min(424,b.y+48)
 b.items=b.items.filter(o=>Math.abs(o.x-X(o.y))>o.w/2+10&&o.type!=='ramp')
 b.hw={ax:'y',x:X(start),a:start,b:end,points:[]}
 let n=0
 function add(type,x,y,w,l,h,data={}){
  const g=ground(seed,x,y)
  b.items.push({type,x,y,w,l,h,g,owner:b.id,id:b.id+'/sky'+n++,block:false,...data})
 }
 for(let a=start;a<end;a+=8){
  const x0=X(a),x1=X(a+8),x=(x0+x1)/2,y=a+4
  const a0=H(a),a1=H(a+8)
  b.hw.points.push([x0,a])
  add('span',x,y,15,8,Math.max(a0,a1)-ground(seed,x,y),{ax:'y',a0,a1,shear:x1-x0,sky:true})
  for(const side of [-1,1])for(const t of [.25,.75]){
   const u=x0+(x1-x0)*t+side*7.68,v=a+8*t
   const top=a0+(a1-a0)*t-ground(seed,u,v)
   add('guard',u,v,.5,4.02,top+.95,{block:true,mat:'stone',top,z0:top>4.5?top-.92:0,sky:true})
  }
 }
 b.hw.points.push([X(end),end])
 const y=b.y+24,x=X(y),top=H(y)-ground(seed,x,y)
 if(b.j===1||b.j===8){
  add('gantry',x,y,16.4,.7,top+7.2,{top,txt:['Skyway','Skyway'],sky:true})
 }else if(b.j===3||b.j===6){
  const stays=[]
  for(const d of [-1,1])for(let k=1;k<=6;k++){
   const v=y+d*k*8
   stays.push([X(v)-x,v-y,H(v)-H(y),k])
  }
  add('skyarch',x,y,19,2,top+26,{top,stays})
  for(const s of [-1,1])add('col',x+s*8.7,y,1.6,2,top+26,{block:true,mat:'stone'})
 }else{
  add('pier',x,y,12,1.5,top-.9)
  for(const s of [-1,1])add('col',x+s*4.6,y,1.5,1.5,top-.9,{block:true,mat:'stone'})
 }
}
