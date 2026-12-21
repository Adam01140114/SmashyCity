// Rolling starts. The rival stays in g.cars for the whole encounter and
// supplies steering, throttle and brake inputs to the ordinary car simulation.
import {car,clamp,distance,autos} from './physics.js'
import {project} from './alignment.js'
import {line} from './scenic.js'
import {branch} from './frontier.js'

export const leagues=[
 {area:'City',key:'boulevard',drivers:['Lex','Indigo'],cars:['thunder','pulse'],start:-54,end:368,speed:27,color:0xff5276},
 {area:'Downhill',key:'descent',drivers:['Kit','Vale'],cars:['finch','kite'],start:1494,end:1850,speed:21,color:0x5af6ff},
 {area:'Rally',key:'dust',drivers:['Ash','Rook'],cars:['dune','badlands'],start:3198,end:3684,speed:27,color:0xffb732}
]
export const rank=(g,i)=>g.reputation?.[leagues[i].key]||0
export function center(seed,i,y){
 if(i===2)return branch(seed,y)
 if(i===1)return line(seed,y)
 // Invert the arterial's small longitudinal displacement.
 let v=y
 for(let k=0;k<3;k++)v+=y-project(seed,0,v)[1]
 return project(seed,0,v)[0]
}
const aim=(seed,i,y)=>Math.atan2(center(seed,i,y+3)-center(seed,i,y-3),6)
const idle=g=>!g.life.job&&!g.midnight&&!g.tour&&!g.end&&g.players.length===1&&g.p.p?.cls==='car'&&g.p.hp>0
function release(g){
 const r=g.legend
 if(!r)return
 const a=r.car
 a.who='traffic';a.preferred=13;a.react=.09;a.nerve=.9;a.think=0
 g.traffic.route(a)
 g.legend=null;g.legendAt=g.t+12
}
function spawn(g,i,y,meet){
 const l=leagues[i],wins=rank(g,i),tier=Number(wins>0),model=l.cars[tier]
 const x=center(g.seed,i,y),dir=aim(g.seed,i,y)
 const a=car(5000+(++g.vid),'legend',model,x+2.45,y,dir,meet?8:10)
 if(g.cars.some(b=>distance(a,b)<7)||g.world.near(a.x,a.y,4).some(o=>o.block&&Math.abs(o.x-a.x)<o.w/2+1.4&&Math.abs(o.y-a.y)<o.l/2+2.6))return false
 g.cars.push(a)
 g.legend={car:a,i,l,tier,name:l.drivers[tier],speed:l.speed+tier*(i===0?3:5),stall:0,pass:0}
 return true
}
// An optional rolling meetup in solo Free Roam. Leave ordinary traffic intact.
export function meetLegend(g,i){
 const p=g.p,l=leagues[i]
 if(g.mode!=='Cruise'||!idle(g)||p.deck||p.air||p.flip)return false
 if(g.legend?.i===i&&nearLegend(g))return true
 release(g)
 // Search for room for both drivers. A passing bus at the meeting
 // point should never have to be deleted to make space.
 let y,x
 for(const offset of [0,16,-18,35,-36,62,93,118]){
  const v=l.start+offset,u=center(g.seed,i,v)
  if(g.cars.some(a=>a!==p&&Math.hypot(a.x-u+2.35,a.y-v)<7))continue
  if(g.world.near(u-2.35,v,4).some(o=>o.block&&Math.abs(o.x-u+2.35)<o.w/2+1.5&&Math.abs(o.y-v)<o.l/2+2.6))continue
  if(spawn(g,i,v+6,true)){y=v;x=u;break}
 }
 if(y===undefined)return false
 const a=aim(g.seed,i,y)
 Object.assign(p,{x:x-2.35,y,a,v:10,vx:10*Math.sin(a),vy:10*Math.cos(a),vz:0,forward:10,omega:0,spin:0,z:0,gx:undefined})
 g.world.stream(p.x,p.y)
 g.emit('local',{text:'Pull alongside '+g.legend.name+' · Y to race',point:null})
 return true
}
export function nearLegend(g){
 const r=g.legend
 if(!r||!idle(g)||r.car.hp<=0||g.p.deck||r.car.y>r.l.end-145)return false
 return distance(g.p,r.car)<13&&Math.cos(g.p.a-r.car.a)>.55&&Math.abs(g.p.z-r.car.z)<1
}
export function challenge(g){
 if(!nearLegend(g))return false
 const r=g.legend,p=g.p
 const start=Math.max(p.y,r.car.y),finish=Math.min(r.l.end,start+320+Math.floor(g.t*7+g.seed)%81)
 const points=[]
 for(let y=start+42;y<finish-24;y+=42)points.push({x:center(g.seed,r.i,y),y,name:r.l.area+' sprint'})
 points.push({x:center(g.seed,r.i,finish),y:finish,name:'Finish'})
 g.life.index=-1;g.life.cityPin=null
 g.life.job={kind:'legend',points,index:0,opponent:0,driver:p,finish,r,started:g.t}
 g.emit('local',{text:r.name+' · Rolling start! Follow the gates',point:points[0]})
 return true
}
function steer(g,r,h,active){
 const a=r.car,i=r.i,y=a.y
 if((r.think=(r.think||0)-h)>0)return
 r.think=.05
 const road=v=>center(g.seed,i,v)
 const lane=i===2?1.48:2.4,look=clamp(6+a.v*.38,7,21)
 let speed=active?r.speed:clamp(8+(g.p.y-y)*.3,5,17)
 // Set up the corner before turning in. No speed bonus for falling behind.
 const heading=aim(g.seed,i,y)
 for(const d of [12,24,38]){
  const bend=Math.abs(aim(g.seed,i,y+d)-heading)
  speed=Math.min(speed,Math.sqrt((r.speed/(1+1.23*bend))**2+Math.max(0,d-15)*13))
 }
 let blocked=false,clear=true,gap=40,pace=0
 for(const b of g.cars){
  const dy=b.y-y
  if(b===a||dy< -7||dy>39||Math.abs(b.z-a.z)>2||Math.abs(b.x-a.x)>38)continue
  const across=b.x-road(b.y)
  if(Math.abs(across+lane)<2.65)clear=false
  if(dy>0&&dy<gap&&Math.abs(across-lane)<2.5){
   gap=dy;pace=b.vy;blocked=dy<Math.max(11,a.v*.86)
  }
 }
 if(blocked&&clear&&active)r.pass=g.t+1.1
 if(!clear)r.pass=0
 const passing=r.pass>g.t
 if(blocked&&!passing)speed=Math.min(speed,Math.max(0,pace+(gap-7)*1.45))
 const target=road(y+look)+(passing?-lane:lane)
 const delta=Math.atan2(target-a.x,look)-a.a
 const turn=clamp(Math.atan2(Math.sin(delta),Math.cos(delta))*1.95,-1,1)
 r.stall=a.v<1.3?r.stall+.05:0
 if(r.stall>1.65){r.back=g.t+.94;r.stall=0}
 a.ctrl=r.back>g.t?{turn:-turn,gas:0,brake:1}:{turn,gas:clamp((speed-a.v)*.52,0,1),brake:clamp((a.v-speed)*.32,0,1),lock:true}
}
export function roaming(g,h){
 if(!g.reputation||g.players.length!==1)return
 const p=g.p,r=g.legend
 if(r){
  const active=g.life.job?.kind==='legend'
  if(!active&&(!idle(g)||!g.cars.includes(r.car)||r.car.hp<=0||r.car.y>r.l.end-140||distance(p,r.car)>190))return release(g)
  return steer(g,r,h,active)
 }
 if(!idle(g)||g.t<(g.legendAt||0))return
 g.legendAt=g.t+1
 for(let i=0;i<leagues.length;i++){
  const l=leagues[i]
  if(p.y<l.start-135||p.y>l.end-168||Math.abs(p.x-center(g.seed,i,p.y))>55)continue
  for(const y of [p.y+82,p.y+116,p.y+155,p.y-35]){
   if(y<l.start-10||y>l.end-152)continue
   const x=center(g.seed,i,y)
   if(g.inView?.(x,y,0))continue
   if(spawn(g,i,y,false))return
  }
 }
}
export function finishLegend(g,won,reason){
 const j=g.life.job,r=j.r
 g.life.job=null
 release(g)
 if(!won)return g.emit('local',{text:reason||r.name+' won · Try again in X',point:null})
 const cash=r.tier?180:85,model=r.l.cars[1]
 g.coins+=cash;g.award(cash*10,'Beat '+r.name)
 const n=g.reputation[r.l.key]=rank(g,r.i)+1
 g.emit('career',{kind:r.l.key,legendWins:n})
 g.emit('local',{point:null,text:r.l.area+' · +$'+cash+(n===1?' · '+r.l.drivers[1]+' awaits':n===2?' · '+autos[model].name+' unlocked':' · '+n+' wins')})
}
export function raceStep(g,j,a){
 const r=j.r,b=r.car
 if(a!==j.driver||a.hp<=0)return finishLegend(g,false,'Car lost · Race over')
 if(!g.cars.includes(b)||g.t-j.started>100||Math.abs(a.y-b.y)>540)return finishLegend(g,false,'Race abandoned')
 if(b.hp<=0)j.out=true
 for(const [car,key] of [[b,'opponent'],[a,'index']]){
  if(key==='opponent'&&j.out)continue
  const p=j.points[j[key]]
  if(Math.abs(car.y-p.y)>4||Math.abs(car.x-center(g.seed,r.i,car.y))>(r.i===2?6:9)||car.deck){
   if(car.y>p.y+12&&key==='opponent')j.out=true
   continue
  }
  if(++j[key]===j.points.length)return finishLegend(g,car===a)
  if(car===a)g.emit('local',{point:j.points[j.index]})
 }
}
export function raceHint(g,j){
 if(g.p.y>j.points[j.index].y+4)return 'Missed gate · Turn back '+Math.round(g.p.y-j.points[j.index].y)+' m'
 if(j.out)return j.r.name+' out · Finish the route'
 const gap=Math.round(g.p.y-j.r.car.y)
 return j.r.name+' · '+(gap>=0?'Lead ':'Behind ')+Math.abs(gap)+' m · '+Math.max(0,Math.round(j.finish-g.p.y))+' m left'
}
