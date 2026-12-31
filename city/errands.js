import {openAt} from './shops.js'
import {logical,project} from './alignment.js'
import {mix} from './region.js'
import {closed} from './network.js'
// (the street section: read inside contacts(), never at module-body time - terrain.js is in the
//  import cycle alignment -> world -> terrain -> alignment, and `roadEdge`/`kerb` are getters onto
//  city/roadwidth.js for exactly that reason)
import {TERRAIN} from './terrain.js'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const names=['Paz','Rey','Lou','Zee','Cam','Sal','Ash','Kai']
const late=h=>h>=21||h<6
// Copy coordinates only. A contract can outlive the streamed block.
// Once booked, staff finish their shift outside even if the shutters close.
function contacts(g){
 const stops=[]
 for(const b of g.world.chunks.values()){
  if(b.lake||b.merge||b.hw||b.hw2||b.over?.rb?.length||closed(g.seed,b.i,b.j))continue
  for(const o of b.items){
   if(!o.shop||o.wreck||o.gone||!openAt(o,g.hour))continue
   const [u,v]=b.aligned?logical(g.seed,o.x,o.y):[o.x,o.y]
   if(v-b.y>21)continue
   const curb=d=>b.aligned?project(g.seed,u,b.y+d):[u,b.y+d]
   // WHERE THE CAR STOPS AND WHERE THE CONTACT WAITS - BOTH MEASURED OFF THE ROAD, NOT TYPED.
   //
   // `d` is metres out from the block edge, which is the road's own centre line. These were the
   // literals 3 and 7.65, and both were written for the 13.2 m carriageway this game had until
   // Dec 30 2026 (city/roadwidth.js: ROAD_EDGE 6.6 -> 9.9, "make the lanes wider like double the
   // width"). At 6.6, 3 put the car in the kerb lane and 7.65 put the contact 0.8 m back from the
   // kerb stone, standing on the pavement. Neither followed the road out: at 9.9 the car stops in
   // the INNER lane, 6.9 m off the kerb and in the moving traffic, and the contact waits 2.5 m
   // inside the tarmac - which is precisely where city/curb.js parks the kerb cars.
   //
   // So the test below stopped asking "has the contact got somewhere to stand on the pavement" and
   // started asking "is a car parked on this patch of road", which it very often is. Measured over
   // 33 seeds x 3 hours of fresh starts, 1,272 shops: 202 struck off, every one of them by a
   // `curbCar`, where the 6.6 m road struck off exactly none. The Big Score needs four of these
   // within range of one another, so losing one shop in six cost a third of the jobs in the world -
   // 38 of 99 start positions down to 25 - and that is what tools/bigscore.mjs went red for.
   //
   // Derived now, off the one place a road's width is decided, and both give back their old number
   // at 6.6 to the centimetre: the same discipline city/curb.js wrote down for the parked cars
   // themselves ("5.39 was that distance written down as its answer, for a 13.2 m carriageway...
   // Derived, it gives back exactly 5.39 at 6.6, so nothing moves at the old width"). The car stops
   // 3.6 m in from the edge of the tarmac - the kerb lane, at any width - and the contact waits a
   // stride behind the kerb stone, on the footway, which is the only place a person can stand. The
   // walk between the two is 4.65 m at the old width and 4.40 at the new, so what the contact
   // actually does on screen (city/errands.js contact(), which steps them to within 1.85 m of the
   // car) is unchanged.
   const [x,y]=curb(TERRAIN.roadEdge-3.6),[cx,cy]=curb(TERRAIN.kerb+.8)
   if(b.items.some(k=>k!==o&&!k.gone&&k.block&&Math.abs(k.x-cx)<k.w/2+.3&&Math.abs(k.y-cy)<k.l/2+.3))continue
   const id=mix(g.seed,Math.round(x),Math.round(y))
   stops.push({x,y,cx,cy,id,name:o.shop.name,who:names[id%8],zone:b.zone})
  }
 }
 stops.sort((a,b)=>dist(a,g.p)-dist(b,g.p)||a.id-b.id)
 return stops
}
export function runs(g,completed){
 const stops=contacts(g)
 const jobs=[]
 for(const [i,type] of ['Rush delivery','Sealed case','Getaway'].entries()){
  if(!stops.length)break
  const start=stops[(completed+i)%Math.min(5,stops.length)]
  const ends=stops.filter(p=>dist(start,p)>86&&dist(start,p)<460)
  if(!ends.length)continue
  const end=ends[(completed+i)%ends.length]
  const length=Math.abs(end.x-start.x)+Math.abs(end.y-start.y)
  const seconds=Math.ceil(length/[12,9,11][i])+14
  const pay=([49,68,90][i]+Math.round(length*.14))*(late(g.hour)?1.5:1)
  jobs.push({career:true,run:i+1,kind:i===2?'taxi':'courier',title:type,points:[start,end],index:0,seconds,pay:Math.round(pay),
   brief:['Beat the clock','No damage earns $45 extra',g.level?'Pickup raises heat':'Fast passenger pickup'][i]})
 }
 return jobs
}
// A getaway has one deadline. Stage the bags off the direct line to the
// fence so the profitable route costs real distance, even in Cruise.
const fare=[0,110,245,450]
const blocks=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
export function bigScore(g,completed=0){
 const stops=contacts(g)
 if(stops.length<4)return
 const offset=completed%Math.min(4,stops.length)
 for(let i=0;i<stops.length;i++){
  const start=stops[(i+offset)%stops.length]
  const fences=stops.filter(p=>dist(start,p)>115&&dist(start,p)<380)
   .sort((a,b)=>Math.abs(blocks(a,start)-235)-Math.abs(blocks(b,start)-235))
  for(const fence of fences){
   const bags=[start]
   let length=0
   while(bags.length<3){
    const prev=bags.at(-1)
    const extra=p=>blocks(prev,p)+blocks(p,fence)-blocks(prev,fence)
    const next=stops.filter(p=>dist(p,fence)>68&&bags.every(q=>dist(q,p)>70)&&
     dist(p,prev)<300&&extra(p)>55&&extra(p)<325)
     .sort((a,b)=>Math.abs(extra(a)-145)-Math.abs(extra(b)-145))[0]
    if(!next)break
    length+=blocks(prev,next)
    bags.push(next)
   }
   if(bags.length<3)continue
   length+=blocks(bags[2],fence)
   const points=[...bags,fence]
   const multiplier=late(g.hour)?1.5:1
   return {career:true,run:4,title:'The Big Score',kind:'courier',index:0,bags:0,points,
    rewards:fare.map(n=>Math.round(n*multiplier)),seconds:Math.ceil(length/13)+13}
  }
 }
}
export function detourLabel(j){
 if(j?.run!==4||!j.bags||j.bags===3)return ''
 return j.index===3?'Y Risk it for $'+j.rewards[j.bags+1]:'Y Route to fence · $'+j.rewards[j.bags]
}
function route(g,j,index,text){
 j.index=index;j.since=null
 g.emit('local',{text,point:j.points[index]})
}
export function changePlan(g){
 const j=g.life.job
 if(!detourLabel(j))return
 const next=j.index===3?j.bags:3
 route(g,j,next,(next===3?'Fence':'Next bag')+' · '+j.points[next].name)
}
function scoreHint(g,j){
 const p=j.points[j.index],drop=j.index===3,d=Math.round(dist(g.p,p))
 const task=g.p.p?.cls!=='car'?'Find a car':j.since!=null?(drop?'Banking':'Loading'):
  d<=6?'Stop at curb':(drop?'Fence':'Bag '+(j.bags+1))+' · '+p.name+' '+d+'m'
 return j.bags?'$'+j.rewards[j.bags]+' · '+Math.ceil(j.until-g.t)+'s · '+task:'The Big Score · '+task
}
function scoreStop(g,j,finish){
 if(j.index===3){
  const pay=j.rewards[j.bags]
  g.coins+=pay
  g.award(pay*12,'The Big Score · $'+pay)
  finish(g,j.bags+'/3 bags · $'+pay+' banked')
  g.emit('career',{kind:j.kind})
  return
 }
 if(!j.bags)j.until=g.t+j.seconds
 j.bags++
 if(g.level)g.escalate(g.heat+[0,35,60,90][j.bags])
 route(g,j,3,'$'+j.rewards[j.bags]+' onboard · Fence at '+j.points[3].name)
}
const duration=1.65
const fraction=(g,j)=>j.since==null?0:Math.min(1,(g.t-j.since)/duration)
export function runHint(g,j){
 if(j.run===4)return scoreHint(g,j)
 const p=j.points[j.index],d=Math.round(dist(g.p,p))
 const action=j.since!=null?(j.index?'Dropping off':'Picking up'):d<=6?'Stop at curb':p.name+' '+d+'m'
 return p.who+' · '+action+(j.index?' · '+Math.ceil(j.until-g.t)+'s'+(j.run===2&&j.clean?' · +$45':''):'')
}
export function advance(g,j,a,finish){
 if(j.run===4){
  if(j.bags&&g.t>=j.until)return finish(g,'Time up · Bags lost')
 }else if(j.index){
  if(a!==j.driver||a.hp<=0)return finish(g,'Vehicle lost · Contract ended')
  if(g.t>=j.until)return finish(g,'Time up · X to retry')
  if(a.hp<j.hp)j.clean=false
  j.hp=a.hp
 }
 const p=j.points[j.index]
 if(a.p?.cls!=='car'||a.hp<=0||a.deck||a.z>1||Math.abs(a.v)>1||dist(a,p)>6){
  j.since=null
  return
 }
 j.since??=g.t
 if(fraction(g,j)<1)return
 g.life.departure={p,at:g.t,x:a.x,y:a.y,loaded:j.run===4?j.index===3:!!j.index,passenger:j.run===3,score:j.run===4}
 j.since=null
 if(j.run===4)return scoreStop(g,j,finish)
 if(!j.index){
  j.driver=a;j.hp=a.hp;j.clean=true;j.index=1;j.until=g.t+j.seconds
  if(j.run===3&&g.level)g.escalate(g.heat+36)
  g.emit('local',{text:p.who+(j.run===3?' aboard':' handed over the package'),point:j.points[1]})
  return
 }
 const cash=j.pay+(j.run===2&&j.clean?45:0)
 g.coins+=cash;g.award(cash*12,j.title+' · $'+cash)
 finish(g,p.who+' · +$'+cash)
 g.emit('career',{kind:j.kind})
}
function contact(s,g,p,x,y,f,loaded,passenger,ground,leaving,score){
 const t=s.sky.reduce?0:g.t
 const dx=x-p.cx,dy=y-p.cy,length=Math.hypot(dx,dy)||1
 const r=f*Math.max(0,length-1.85)/length
 let u=p.cx+dx*r,v=p.cy+dy*r
 const pace=(leaving?1:-1)*(f>0?.92:.04)
 const fear=s.person(g,u,v,t*.2,p.id,pace,1)
 if(fear){u+=fear.dx;v+=fear.dy}
 const z=ground(g.seed,u,v)
 const marker=score&&!loaded?0x5bffae:0xffb42c
 if(!leaving){
  s.box(u,v-.06,z+1.7,.54,.64,.13,marker)
  for(let k=0;k<3;k++)s.box(u,v,z+2.2+k*.15+.09*Math.sin(t*4),.17+.24*k,.23,.16,marker)
 }
 if(score&&loaded){
  s.box(u,v-.36,z+.96,.82,.45,.52,0x19233a)
  for(const k of [-1,1])s.box(u+k*.24,v-.36,z+.96,.09,.48,.56,0xf8b941)
  s.box(u,v-.61,z+.97,.22,.04,.14,0x65ffb7)
 }else if(loaded&&!passenger){
  s.box(u,v-.35,z+.94,.68,.43,.51,0xd89249)
  s.box(u,v-.35,z+.95,.12,.45,.52,0xffedb7)
 }else if(!leaving)s.box(u+.33,v,z+1.45+.13*Math.sin(t*6),.15,.17,.68,0xffbd64)
}
export function handoffs(s,g,ground){
 const j=g.life.job,d=g.life.departure
 if(d&&g.t-d.at<2.6&&!(d.passenger&&!d.loaded)&&dist(s.focus,d.p)<95)
  contact(s,g,d.p,d.x,d.y,Math.max(0,1-(g.t-d.at)/2),d.loaded,d.passenger,ground,true,d.score)
 if(!j?.run)return
 const p=j.points[j.index]
 if(dist(s.focus,p)>108)return
 contact(s,g,p,g.p.x,g.p.y,fraction(g,j),j.run===4?j.index!==3:!j.index,j.run===3,ground,false,j.run===4)
}
