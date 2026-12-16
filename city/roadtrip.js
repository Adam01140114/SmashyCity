// Twin routes over the Sound. Design coordinates are measured from mid-channel.
// The outer shared sections are level across the lanes so drivers can change decks.
import {massif} from './mountain.js'
import {mix} from './region.js'
import {ridgeI,trailX} from './outdoors.js'
import {bwRoad,plan} from './breakwater.js'
const center=24
export const channel=seed=>-1320-48*(mix(seed,1,61)%4)
const smooth=t=>t*t*(3-2*t)
export function crossing(seed,x,low=false){
 const d=Math.abs(x-center),u=Math.max(0,Math.min(1,(264-d)/208))
 const fork=low?smooth(u):0
 const y=channel(seed)-(low?13+fork*(62+mix(seed,7,2)%27):0)
 const height=.05+Math.min(1,Math.max(0,(404-d)/92))*8
 const z=height+(low?-3:17+mix(seed,7,8)%6)*smooth(u)
 return {x,y,z}
}
export function soundRoad(seed,b){
 const base=channel(seed)
 if(b.y>base||b.y+48<base-112)return
 // Remove the beach props at the landings, keeping the surrounding shoreline.
 b.items=b.items.filter(o=>Math.abs(o.y-base)>13||o.type==='vehicle')
 let n=0
 const add=(type,x,y,w,l,h,extra={})=>{
  b.items.push({id:b.id+'/sound'+n++,owner:b.id,type,x,y,w,l,h,g:0,block:false,style:0,sound:true,...extra})
 }
 for(const low of [false,true]){
  const points=[],width=low?11:15
  for(let left=b.x;left<b.x+48;left+=8){
   const from=Math.max(-380,left),to=Math.min(428,left+8)
   const a=crossing(seed,from,low),c=crossing(seed,to,low),x=(from+to)/2,y=(a.y+c.y)/2,z=(a.z+c.z)/2
   const d=Math.abs(x-center)
   if(low&&d>=312||Math.floor(y/48)!==b.j)continue
   if(!points.length)points.push([from,a.y])
   points.push([to,c.y])
   add('span',x,y,to-from,width,Math.max(a.z,c.z),{ax:'x',a0:a.z,a1:c.z,shiftY:c.y-a.y,sound:true,low})
   for(const side of [-1,1]){
    if((low?side>0:side<0)&&d>=256&&d<312)continue
    for(const f of [.25,.75]){
     const top=a.z+(c.z-a.z)*f
     add('guard',from+f*(to-from),a.y+f*(c.y-a.y)+side*(width/2+.1),(to-from)/2+.015,.43,top+.86,
      {block:true,mat:'stone',top,z0:Math.max(0,top-.88),sound:true,low})
    }
   }
   if(low&&d>304)add('guard',x+Math.sign(x-center)*3.8,y,.45,width,z+.95,{top:z,z0:z-.9,block:true,mat:'stone',sound:true})
   if(!low&&d===332)add('tideSign',x,y,1,17,z+7.6,{top:z})
   if(low&&d<48&&d%16===4)add('coin',x,y,1,1,.62,{z})
   if(d%48===20&&z>3)add('pier',x,y,1.8,width-1,z-.9,{ax:'x'})
   if(!low&&(d===52||d===180))add('pylon',x,y,2,17,z+29,{top:z,sound:true})
   if(d%32===4&&d<250)add('reflector',x,y+(low?-5.5:7.5),.3,.3,z+1.3,{low})
  }
  if(points.length)b[low?'hw2':'hw']={ax:'x',points,sound:true}
 }
}

export function itinerary(seed){
 const P=plan(seed),road=bwRoad(seed),R=ridgeI(seed)*48,v=[]
 const stop=(name,x,y,radius=15,deck=false)=>v.push({name,x,y,radius,deck,id:'trip'+v.length})
 stop('Launch Avenue',0,48,19)
 stop('Vineyard turn',R+72,144,20)
 stop('Orchard Row',R+72,190)
 stop('Fern bend',R+79,216)
 stop('Ridge junction',R+84,293,12)
 stop('Cloudcap Peak',R+76,360,9)
 stop('Downhill run',R+84,293,12)
 stop('Cloudcap tunnel',R+48,358,11)
 stop('North pass',R+48,432)
 stop('Valley descent',R+144,432)
 stop('Farmhouse Café',R+144,168,18);v.at(-1).rest=true
 stop('Southbound',0,-48,22)
 const at=(name,t)=>{const [x,y]=road[Math.round((road.length-1)*t)];stop(name,x,y,19)}
 at('Breakwater entrance',0)
 at('Promenade',.19)
 at('Harbour bend',.35)
 stop('Headland tunnel',P.world(P.tunnel.x),(P.tunnel.y0+P.tunnel.y1)/2,13)
 stop('Cliff lookout',P.world(P.look.x),P.look.y,24)
 at('Switchbacks',.84)
 at('Quay exit',1)
 const Y=channel(seed),side=P.side
 stop('Turn onto Twin Tides',center+408*side,Y,16)
 stop('Choose high or low',center+334*side,Y,13,true)
 stop('Cross the Sound',center,Y,12,true);v.at(-1).either=true
 stop('Merge',center-334*side,Y,14,true)
 stop('Far shore',center-408*side,Y,16)
 return v
}
export function tripHint(g,p){
 const {views,i}=g.tour,v=views[i]
 const angle=Math.atan2(v.x-p.x,v.y-p.y)-p.a
 const dir=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)%8+8)%8]
 const label=v.either?'Either deck · '+Math.round(Math.abs(p.x-center))+'m':v.name+' '+dir+' '+Math.round(Math.hypot(v.x-p.x,v.y-p.y))+'m'
 return (i+1)+'/'+views.length+' · '+label
}

// Geometry for the sat-nav on stretches outside the ordinary street graph.
export function tripLine(seed,tour,a){
 const {views,i}=tour,to=views[i],path=[]
 if(to.deck||i===views.length-1){
  const count=Math.ceil(Math.abs(a.x-to.x)/6)
  for(let k=1;k<=count;k++){
   const x=a.x+(to.x-a.x)*k/count,d=Math.abs(x-center)
   const merge=Math.max(0,Math.min(1,(305-d)/38))
   path.push([x,channel(seed)+(a.deck?.low?merge*(crossing(seed,x,true).y-channel(seed)):0)])
  }
 }else if(i>=13&&i<=18){
  const points=tour.coast??=bwRoad(seed)
  let lo=0,hi=0,best=Infinity,end=Infinity
  points.forEach(([x,y],k)=>{
   const d=Math.hypot(a.x-x,a.y-y),e=Math.hypot(to.x-x,to.y-y)
   if(d<best){best=d;lo=k}
   if(e<end){end=e;hi=k}
  })
  if(best>65)return
  const step=lo<hi?1:-1
  for(let j=lo;j!==hi;j+=step)path.push(points[j].slice(0,2))
 }else if(i>=2&&i<=4){
  const X=ridgeI(seed)*48
  for(let y=Math.max(144,a.y);y<to.y;y+=4){
   const j=Math.floor(y/48)
   path.push([X+48+(j===3?24:trailX(j,y%48)),y])
  }
 }else if(i===5||i===6){
  const points=massif(seed,ridgeI(seed),6).pts
  let closest=0,best=Infinity
  points.forEach(([x,y],j)=>{
   const d=Math.hypot(x-a.x,y-a.y)
   if(d<best){best=d;closest=j}
  })
  path.push(...(i===5?points.slice(closest):points.slice(0,closest+1).reverse()))
 }else if(i===7&&a.y<298)path.push([to.x,288])
 else if(i===19)path.push([to.x,to.y])
 else return
 if(!to.deck)path.push([to.x,to.y])
 return [[a.x,a.y],...path]
}
