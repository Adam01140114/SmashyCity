import {openAt} from './shops.js'
import {respond} from './rhythm.js'
import {mix} from './region.js'
import {logical,project} from './alignment.js'
import {lanes,MEDIAN} from './motorists.js'
import {median} from './network.js'

// Services follow the actual building. A demolished pump or storefront closes.
export function counter(o){
 if(o.gone||o.wreck)return
 if(o.type==='pump')return ['fuel','Quick Fuel','Tune engine for 45s']
 if(o.type==='firehall')return ['repair','Firehouse garage','Repair car']
 if(o.type==='parkade'||o.type==='garage')return ['dealer','Auto exchange','Browse cars']
 if(o.type==='shop'&&o.style===6)return ['fuel','Quick Fuel','Tune engine for 45s']
 if(o.type==='shop'&&o.style===3)return ['repair','Body shop','Repair car']
}
export function localCounter(g,a){
 if(!g.world?.near)return
 let best=10,site
 for(const o of g.world.near(a.x,a.y,13)){
  const s=counter(o)
  if(!s)continue
  const y=o.y-o.l/2-2,d=Math.hypot(a.x-o.x,a.y-y)
  if(d<best){best=d;site={x:o.x,y,owner:o.type==='pump'?o.owner:undefined,kind:s[0],name:s[1],action:s[2]}}
 }
 return site
}
const names=['Road works','Crash response','Stranded courier']
function clear(g,e){
 for(const b of [e.car,e.van]){
  if(!b?.parked||b.who!=='traffic')continue
  b.parked=false;b.think=0;g.traffic.route(b)
 }
 g.life.incident=null
 g.life.next=g.t+10
}
export function assist(g,e){
 const bonus=[15,25,0][e.kind]
 if(e.kind===2){
  const to=g.life.sites.find(p=>p.kind==='dealer')
  const allowance=Math.max(65,Math.ceil(Math.hypot(to.x-e.x,to.y-e.y)/13+18))
  g.life.index=-1
  g.life.job={kind:'parcel',points:[to],index:0,until:g.t+allowance,pay:65}
  g.emit('local',{text:'Deliver the parcel to West Motors · $65',point:to})
 }else{
  g.coins+=bonus;g.award(300,'Roadside assist · $'+bonus)
  g.emit('dispatch',{text:e.kind?'Driver safe · $25':'Lane reopened · $15'})
 }
 clear(g,e)
}
export function incidentStep(g){
 const l=g.life,e=l.incident,p=g.p
 if(e){
  if(g.t>=e.until||!g.cars.includes(e.car)||e.car.hp<=0||!e.car.parked||
     Math.hypot(e.x-e.car.x,e.y-e.car.y)>3||g.midnight||g.tour)clear(g,e)
  return
 }
 if(!g.traffic||!p||p.p?.cls!=='car'||!Number.isFinite(p.a)||g.players.length!==1||g.t<l.next||l.job||g.midnight||g.tour||g.race?.index||g.skyRun?.index||p.deck||p.z>2)return
 l.next=g.t+2
 // Use the incoming lane so the player has room to react. Never place
 // an incident in the tutorial block, an intersection or on a ramp.
 //
 // IN A LANE, AND IN THE ROAD'S OWN FRAME. This stood at a flat 3.7 m from the middle of the
 // undisplaced 48 m chunk grid, used straight as a world position - and the grid is not the road.
 // alignment.js displaces every street away from it, so the casualty landed anywhere from 1.0 m to
 // 4.3 m off the real centre line depending on where along the street it fell: in a lane 22% of the
 // time and across the line between the two incoming lanes 74%, over 1009 road chunks in all eight
 // street zones. 1.0 m is the INNER lane, the through lane, and the kerb lane beside it is where the
 // cars are parked - so there was nowhere to go, the queue behind it never cleared, and that side of
 // the street stood still. On the Orchards rail in tools/curb.mjs the longest stretch with nothing
 // passing was the whole 11 s sample window; with the incident suppressed and nothing else changed,
 // 6.0 s. Putting the kerb lane's own number into the grid-frame expression does NOT fix it - still
 // 11 s - so it is the frame that matters, not only the offset.
 //
 // So it stands in the KERB lane, which is where a car with its hazards on belongs, and the inner lane
 // stays open for the traffic to flow past. The lane comes from the same table the paint does
 // (roads.js laneOffsets by way of motorists.js lanes), so a road with a planted divider puts it where
 // THAT road's kerb lane is, and the position goes out through project() like every other road
 // position in the game. It is placed exactly as often as before: 13 incidents over 480 s of driving
 // on eight streets, either way.
 const vertical=Math.abs(Math.cos(p.a))>=Math.abs(Math.sin(p.a))
 const sign=Math.sign(vertical?Math.cos(p.a):Math.sin(p.a))||1
 const seed=g.world.seed,[pu,pv]=logical(seed,p.x,p.y)
 const centre=Math.round((vertical?pu:pv)/48)*48
 const mid=Math.floor(((vertical?pv:pu)+sign*103)/48)*48+24
 const med=median(seed,vertical?centre/48:Math.floor(mid/48),vertical?Math.floor(mid/48):centre/48,vertical)?MEDIAN:0
 const lane=centre+(vertical?-1:1)*sign*lanes(med)[1]
 const [x,y]=project(seed,vertical?lane:mid,vertical?mid:lane)
 const b=g.world.at(x,y)
 if(!b||b.hw||b.hw2||b.lake||b.mtn||b.bw||Math.hypot(x,y)<75||g.world.surface(x,y)!=='road')return
 const kind=(mix(g.seed,3,13)%3+l.serial)%3,angle=Math.atan2(vertical?0:-sign,vertical?-sign:0)
 const a=g.traffic.add(['pickup','sedan','van'][kind],x,y,angle,0,['#f5a421','#db4649','#7954cb'][kind],true)
 if(!a)return
 a.parked=true
 let van
 if(kind===1){
  // the response van ten metres along the same lane, in the road's frame like the casualty
  const [vx,vy]=project(seed,vertical?lane:mid+sign*10,vertical?mid+sign*10:lane)
  van=g.traffic.add('van',vx,vy,angle,0,'#f4f7ff',true)
  if(van)van.parked=true
  else{g.cars.splice(g.cars.indexOf(a),1);return}
  respond(g,a);a.hp=54;a.dent='LF';a.glass=.5
 }
 l.serial++
 l.incident={x,y,kind,name:names[kind],action:['Assist crew','Help driver','Take parcel'][kind],car:a,van,until:g.t+43}
}
export function incidentArt(s,g,ground){
 const e=g.life?.incident
 if(!e)return
 const {x,y,car:a,van,kind}=e,t=g.t,C=Math.cos(a.a),S=Math.sin(a.a)
 const box=(u,v,z,w,l,h,col)=>{
  const X=x+C*u+S*v,Y=y-S*u+C*v
  s.box(X,Y,ground(g.seed,X,Y)+z,w,l,h,col,-a.a)
 }
 const blink=Math.sin(t*11)>0
 for(let i=0;i<4;i++){
  const v=-3-i*1.85
  box(-1.45,v,.1,.52,.52,.16,0x29334a)
  box(-1.45,v,.37,.31,.31,.45,0xff672a)
  box(-1.45,v,.56,.23,.23,.14,0xfff4dc)
 }
 for(const d of [-1,1])box(d*.83,-a.p.l/2-.06,.68,.35,.12,.2,blink?0xffba2a:0x953d19)
 if(kind===1){
  for(let i=0;i<6;i++){
   const q=(t*.56+i/6)%1
   box(.45+q*q,1.7,1+q*3,.28+q*.5,.39+q*.3,.4+q*.37,0x90969f)
  }
  if(van?.parked&&van.hp>0&&g.cars.includes(van)&&Math.hypot(van.x-x+S*10,van.y-y+C*10)<1)for(const d of [-1,1]){
   box(d*.55,-10,2.87,.97,.43,.27,(d===1)===blink?0xff2453:0x358bff)
   box(d*1.15,-10,1.3,.08,1.1,.29,0xed2948)
   box(d*1.15,-10,1.3,.09,.29,1.1,0xed2948)
  }
 }else if(!kind){
  box(0,-9,.62,2.7,.22,.32,0xff6c24)
  for(const d of [-1,1]){
   box(d*.95,-9,.39,.16,.23,.8,0xffefe0)
   box(d*.95,-9,.95,.26,.26,.27,blink?0xffeb60:0xe66c24)
  }
 }else for(let i=0;i<3;i++)box(1.9+i*.68,-2,.36,.61,.62,.72,0xc98e50)
 const dir=kind===1?-4:2
 s.person(g,x+C*2.7+S*dir,y-S*2.7+C*dir,t*.3,22+kind,0)
 box(3.05,dir,1.76+.28*Math.sin(t*5),.2,.22,.5,0xfeb777)
 for(let i=0;i<3;i++)box(0,0,3.1+i*.25+.2*Math.sin(t*3),.28+i*.36,.36,.2,0xffd84e)
}

// Curbside vignettes use the street renderer's shared instance buffer.
export function blockLife(s,g,b,ground,n,d){
 const t=g.t,nite=g.night>.53
 for(const o of b.items){
  if(o.gone||o.wreck)continue
  const {type,x,y,h,l}=o
  if(!['island','crane','stall','shop','diner','house','pump','garage','firehall'].includes(type))continue
  const z=o.g??ground(g.seed,x,y),phase=t+n%23
  const box=(u,v,e,w,L,H,c)=>s.box(x+u,y+v,z+e,w,L,H,c)
  if(type==='crane'){
   const drop=6+Math.sin(phase*.47)*4,u=5+Math.sin(t*.32)*2.8
   box(u,0,h-.2,1.7,1.4,.7,0xf49b17)
   for(const k of [-1,1])box(u+k*.5,0,h-drop/2,.07,.07,drop,0x222e3f)
   box(u,0,h-drop,4.1,1.25,.51,0x954630)
   for(const k of [-1,1])box(u+k*.5,0,h-drop,.17,1.31,.55,0xffd342)
   if(Math.sin(t*4)>0)box(0,0,h+5,.43,.43,.42,0xff2734)
  }
  if(d>95)continue
  if(!openAt(o,g.hour))continue
  const service=counter(o),front=-l/2
  if(service&&!b.site){
   const ready=!(g.life.cool[service[0]]>t)
   const tint=ready?[0x4bffbb,0x4bdaff,0xffc13e][['repair','dealer','fuel'].indexOf(service[0])]:0x777787
   for(let j=0;j<4;j++)box(-1.5+j,front-.14,h-.45,.92,.16,.24,ready&&j===Math.floor(t*4)%4?0xffffff:tint)
   box(0,front-1,h+.57+.15*Math.sin(t*3),1.25,.2,.28,tint)
   if(service[0]==='repair')box(0,front-1,h+.57+.15*Math.sin(t*3),.28,.21,1.25,tint)
  }
  if(type==='island'&&o.style===1){
   for(let i=0;i<16;i++){
    const q=(t*1.1+i*.25)%1,a=Math.floor(i/4)*Math.PI/2
    box(1.35*q*Math.cos(a),1.35*q*Math.sin(a),2.51+q*(2.9-4.42*q),.14,.14,.26,i%2?0xc4fbff:0x61d6ff)
   }
  }
  if(type==='stall'){
   for(let i=0;i<5;i++)box(i*.54-1.1,front-.06,1.12,.46,.41,.33,[0xff622e,0x99dc40,0xffcd36][i%3])
   if(!b.bw)s.person(g,x+Math.sin(phase*.72),y+front-1.2,t*.21,n,.2)
  }
  if(type==='house'&&o.style%2===0&&!nite){
   const u=Math.sin(phase*.55)*3,v=front-2.6,k=Math.sign(Math.cos(phase*.55))
   box(u,v,.38,.8,.4,.37,0xbb6832)
   box(u+.35*k,v,.68,.39,.42,.37,0xecad5a)
   box(u+.57*k,v,.65,.14,.22,.12,0x312538)
   box(u-.46*k,v,.61+.1*Math.sin(t*12),.14,.13,.41,0xffddae)
   for(const j of [-1,1])box(u+j*.24,v,.17,.13,.36,.31+.1*j*Math.sin(t*11),0x75381d)
  }
  if(o.shop?!['food','coffee','bread'].includes(o.shop.kind):type!=='diner'&&(type!=='shop'||![0,4,5,8,10].includes(o.style)))continue
  if(b.site||b.bw||y-b.y>22)continue
  const v=front-2.1
  for(const u of o.shop?[o.shop.trim%2?-3.3:3.3]:[-3.3,3.3]){
   box(u,v,.45,.18,.18,.87,0x493d43)
   box(u,v,.89,1.54,1.25,.13,0xffe8ba)
   box(u,v,1.87,.09,.09,2.1,0x55454a)
   for(let i=-2;i<=2;i++)box(u+i*.57,v,2.96-.12*Math.abs(i),.58,2.54,.29,i%2?0xffefcb:o.style%2?0x00a8ad:0xf14740)
   for(const j of [-1,1]){
    box(u+j*.46,v,1.09,.19,.19,.32,0xffad36)
    box(u+j*1.18,v,.3,.65,.72,.54,0x74443b)
    if(!nite||j===1)s.person(g,x+u+j*1.18,y+v,phase*.1,n+8+j,0)
   }
  }
 }
}
