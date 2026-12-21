// Rain belongs to the terrain, not to the camera. Sample each vehicle at
// most five times a second, including distant police and the second player.
import {localWeather,saturation} from './sky.js'
import {ridgeI} from './outdoors.js'
import {massif} from './mountain.js'

export function contactWeather(g,a){
 const pin=g.weather
 if(!pin||pin==='clear'||pin==='fog'){a.rainGrip=0;a.soak=0;a.samplePin=pin;return}
 if(a.samplePin===pin&&a.sampleAt>g.t&&Math.abs(a.x-a.sampleX)+Math.abs(a.y-a.sampleY)<10)return
 const w=localWeather(g.seed,g.t,pin,a.x,a.y)
 a.samplePin=pin;a.sampleAt=g.t+.2;a.sampleX=a.x;a.sampleY=a.y
 a.soak=saturation(g.seed,g.t,pin,a.x,a.y)
 a.rainGrip=Math.max(a.soak*.84,w.kind==='storm'||w.kind==='rain'?w.k:0)
}

const unit=x=>Math.max(0,Math.min(1,x))
export function runoff(g){
 const w=g.world,i=ridgeI(g.seed)
 if(w.samplePin!==g.weather||!(w.nextRain>g.t)){
  w.nextRain=g.t+.2;w.samplePin=g.weather
  w.runoff=unit((saturation(g.seed,g.t,g.weather,i*48+76,224)-.28)/.72)
  w.soil=saturation(g.seed,g.t,g.weather,i*48+72,261)
  w.ridgeWet=saturation(g.seed,g.t,g.weather,i*48+112,360)
 }
 const rocks=w.rocks??=[]
 rocks.length=0
 if(w.ridgeWet<.51)return
 const M=massif(g.seed,i,6)
 // Stagger slides on two separate benches. Leave at least 3.7 m clear
 // on the downhill side. The last few seconds crumble into small scree.
 for(const k of [10,34]){
  const phase=(g.t+(k===10?0:29)+g.seed%13)%58
  if(phase>26)continue
  const [x,y]=M.pts[k],dx=M.xc-x,dy=M.yc-y,r=Math.hypot(dx,dy)
  const strength=unit((w.ridgeWet-.51)*8)
  const roll=unit((phase-4)/2)*strength
  const size=1.46*Math.min(unit(phase/4),strength,unit((26-phase)/4))
  const off=3.72-2.25*roll
  rocks.push({id:'scree'+k,type:'boulder',style:0,mat:'stone',x:x+dx/r*off,y:y+dy/r*off,
   outX:-dx/r,outY:-dy/r,w:size,l:size,h:size*.88,phase,block:size>.42&&roll>.15})
 }
}
export function rockWarning(g,a){
 for(const o of g.world.rocks||[]){
  const dx=o.x-a.x,dy=o.y-a.y,d=Math.hypot(dx,dy)
  const side=o.outX*Math.cos(a.a)-o.outY*Math.sin(a.a)
  if(d<29&&d>2&&Math.abs(side)>.65&&dx*Math.sin(a.a)+dy*Math.cos(a.a)>.72*d&&
   Math.abs(dx*o.outX+dy*o.outY)<5+d*d/72){
   const pass=side>0?'Keep right':'Keep left'
   return (o.phase<6?'Falling rocks':'Rockslide · '+Math.round(d)+' m')+' · '+pass
  }
 }
 return ''
}
export function drawRocks(s,g,focus,ground){
 for(const o of g.world.rocks||[]){
  const {x,y,w,h,phase}=o
  if(Math.hypot(focus.x-x,focus.y-y)>120)continue
  const z=ground(g.seed,x,y)
  s.box(x,y,z+h*.33,w,w,h*.76,0x594b4b)
  s.box(x+.06,y,z+h*.76,w*.73,w*.78,h*.46,0x90796b,.21)
  for(let j=0;j<7;j++){
   const u=x+Math.cos(j*5)*w,v=y+Math.sin(j*5)*w,b=w*(.1+.035*(j%4))
   const lift=phase<6&&!s.sky.reduce ? .48*Math.abs(Math.sin(phase*6+j)):0
   s.box(u,v,ground(g.seed,u,v)+b*.4+lift,b,b,b,j%2?0x916c52:0x665650,j)
  }
 }
}
