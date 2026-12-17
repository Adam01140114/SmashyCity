import {trace} from './alignment.js'
import {car} from './physics.js'
import {skyColumn,skyX,mix} from './region.js'
import {ridgeI} from './outdoors.js'
import {massif} from './mountain.js'
import {ground} from './terrain.js'
import {skyHeight} from './skyway.js'

const crews=[
 ['Switchback Club','Juno','thunder','Late brakes',0xff7952],
 ['Overdrive','Volt','viper','Fast straights',0x3efcff],
 ['Cloudcap Drop','Yuki','aurora','Hairpin specialist',0xbd88ff]
]
const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v)
export function route(seed,id){
 const [name,rival,model,style,color]=crews[id]
 const side=-Math.sign(skyColumn(seed)),n=mix(seed,11,79),far=192+48*(n%3)
 let path,corners
 if(id===0){
  const w=side*48
  const turns=[[0,48],[0,far],[w,far],[w,n&4?96:144],[w+side*48,n&4?96:144],[w+side*48,48],[0,48]]
  // Keep checkpoints at the original turns while the rival follows
  // the entire curved street between them.
  corners=new Set()
  path=[]
  for(let i=1;i<turns.length;i++){
   const leg=trace(seed,[turns[i-1],turns[i]])
   path.push(...(i===1?leg:leg.slice(1)))
   corners.add(path.length-1)
  }
 }else if(id===1){
  path=Array.from({length:44},(_,i)=>[skyX(seed,68+i*8),68+i*8])
 }else path=massif(seed,ridgeI(seed),6).pts.slice().reverse()
 const lengths=[0],gates=[path[0]],marks=[0]
 for(let i=1;i<path.length;i++){
  lengths.push(lengths[i-1]+distance(path[i],path[i-1]))
  if(!id?corners.has(i):lengths[i]-marks.at(-1)>=(id===1?56:16)||i===path.length-1){
   if(id&&i===path.length-1&&lengths[i]-marks.at(-1)<10){marks.pop();gates.pop()}
   gates.push(path[i]);marks.push(lengths[i])
  }
 }
 return {ug:true,id,name,rival,model,style,color,path,lengths,gates,marks,index:0,
  tod:'night',weather:'clear',cars:[],stage:0}
}
export function gateAngle(r){
 const i=r.index||1,[x,y]=r.gates[i-1],[u,v]=r.gates[i]
 return Math.atan2(u-x,v-y)
}
export function toggleUnderground(g,choice,wins=0){
 const old=g.race,saved=g.midnight?.saved||old
 const id=choice??(old.ug?old.id+1:0)
 if(id===3){
  g.race=saved;g.midnight=null;g.emit('midnight',{text:'Underground off'});return
 }
 g.tour=null;g.life.index=-1;g.skyRun.index=0
 g.midnight={saved}
 const r=g.race=route(g.seed,id)
 if(wins)r.level=Math.min(4,wins)
 g.emit('midnight',{gate:r.gates[0],text:r.rival+' · '+r.style+' · U to cycle'})
}
export function elevation(seed,r,x,y){
 return r.id===1?skyHeight(seed,y):ground(seed,x,y)
}
function pose(g,r,b,d,lane){
 const {path,lengths}=r
 let i=1
 while(i<path.length-1&&lengths[i]<d)i++
 const [x,y]=path[i-1],[u,v]=path[i],a=Math.atan2(u-x,v-y)
 const s=Math.sin(a),c=Math.cos(a),along=d-lengths[i-1]
 b.x=x+s*along+c*lane;b.y=y+c*along-s*lane;b.a=a
 b.z=elevation(g.seed,r,b.x,b.y)-ground(g.seed,b.x,b.y)+.05
 b.tpitch=Math.atan2(elevation(g.seed,r,u,v)-elevation(g.seed,r,x,y),lengths[i]-lengths[i-1])
 b.spin=d*2.7
}
function meet(g,r){
 r.cars=[r.model,'sport','mini'].map((m,i)=>car(-801-i,'meet',m,0,0,0,0,[null,'#ff3884','#4bfdec'][i]))
 r.cars.forEach((b,i)=>{
  if(r.id===2&&i){
   const [x,y]=r.path[0]
   b.x=x-7;b.y=y+(i===1?4:-4);b.a=Math.PI/2
  }else pose(g,r,b,i?-i*5:0,i?-4.6:2.6)
 })
}
// Non-contact drivers steer along the actual road. Brake before bends and
// move off the racing line to pass traffic without disturbing its simulation.
function drive(g,r,h){
 const b=r.cars[0],top=[25,31,14][r.id]*(1+.04*(r.level||0))
 let target=top,lane=1.55
 for(let i=1;i<r.path.length-1;i++){
  const gap=r.lengths[i]-r.d
  if(gap<0||gap>35)continue
  const [x,y]=r.path[i],[u,v]=r.path[i-1],[j,k]=r.path[i+1]
  const bend=1-Math.cos(Math.atan2(x-u,y-v)-Math.atan2(j-x,k-y))
  target=Math.min(target,Math.sqrt((top/(1+bend*2.6))**2+gap*(r.id===0?33:22)))
 }
 for(const a of g.cars){
  if(a.who!=='traffic'||Math.abs(a.z-b.z)>2)continue
  const dx=a.x-b.x,dy=a.y-b.y,c=Math.cos(b.a),s=Math.sin(b.a)
  if(dx*s+dy*c>0&&dx*s+dy*c<14&&Math.abs(dx*c-dy*s)<2.6){
   lane=-1.6;target*=.82;break
  }
 }
 r.lane+=(lane-r.lane)*Math.min(1,h*4)
 r.speed+=Math.max(-18*h,Math.min(9*h,target-r.speed))
 r.d+=r.speed*h;b.v=r.speed
 pose(g,r,b,r.d,r.lane)
}
export function duel(g,h){
 const r=g.race,a=g.players[0].car
 if(r.done)return
 const [x,y]=r.gates[r.index]
 if(!r.index){
  if(!r.cars.length)meet(g,r)
  if(r.retry&&a&&Math.hypot(x-a.x,y-a.y)>12)r.retry=false
 }else{
  drive(g,r,h)
  if(!r.police&&g.level&&r.d>r.lengths.at(-1)*.35&&g.t>=(r.check||0)){
   r.check=g.t+2
   if(g.traffic.spawn('chase')){r.police=true;g.emit('dispatch',{text:'Interceptor inbound'})}
  }
  if(r.d>=r.lengths.at(-1)||a!==r.driver||a.hp<=0){
   r.index=0;r.retry=true;r.driver=null;meet(g,r)
   g.emit('midnight',{text:r.rival+' wins · Return for a rematch',gate:r.gates[0]});return
  }
 }
 if(!a||r.retry||g.players[0].out||a.hp<=0||a.v<3||!['car','bike'].includes(a.p.cls)||
    (r.id===1?!a.deck?.sky:a.deck)||Math.hypot(x-a.x,y-a.y)>(r.id===2?6:8))return
 if(!r.index){
  Object.assign(r,{driver:a,start:g.t,d:0,lane:2.6,speed:Math.min(16,a.v),police:false,check:0})
  r.cars.length=1
 }
 g.emit('coin')
 if(++r.index<r.gates.length){
  g.emit('midnight',{gate:r.gates[r.index],text:r.index===1?'Beat '+r.rival+' to win the keys':null})
  return
 }
 r.done=true;r.cars=[];r.time=(g.t-r.start).toFixed(2)
 const cash=[45,60,100][r.id]+15*(r.level||0)
 g.coins+=cash;g.award(1800+600*r.id,r.name+' · '+r.time+'s')
 g.emit('midnight',{})
 g.emit('pinkSlip',{model:r.model,cash})
 g.emit('career',{kind:r.rival})
}
