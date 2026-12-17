import {openAt} from './shops.js'
import {logical,project} from './alignment.js'
import {mix} from './region.js'
import {closed} from './network.js'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const names=['Paz','Rey','Lou','Zee','Cam','Sal','Ash','Kai']
const late=h=>h>=21||h<6
// Copy coordinates only. A contract can outlive the streamed block.
// Once booked, staff finish their shift outside even if the shutters close.
export function runs(g,completed){
 const stops=[]
 for(const b of g.world.chunks.values()){
  if(b.lake||b.merge||b.hw||b.hw2||b.over?.rb?.length||closed(g.seed,b.i,b.j))continue
  for(const o of b.items){
   if(!o.shop||o.wreck||o.gone||!openAt(o,g.hour))continue
   const [u,v]=b.aligned?logical(g.seed,o.x,o.y):[o.x,o.y]
   if(v-b.y>21)continue
   const curb=d=>b.aligned?project(g.seed,u,b.y+d):[u,b.y+d]
   const [x,y]=curb(3),[cx,cy]=curb(7.65)
   if(b.items.some(k=>k!==o&&!k.gone&&k.block&&Math.abs(k.x-cx)<k.w/2+.3&&Math.abs(k.y-cy)<k.l/2+.3))continue
   const id=mix(g.seed,Math.round(x),Math.round(y))
   stops.push({x,y,cx,cy,id,name:o.shop.name,who:names[id%8],zone:b.zone})
  }
 }
 stops.sort((a,b)=>dist(a,g.p)-dist(b,g.p)||a.id-b.id)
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
const duration=1.65
const fraction=(g,j)=>j.since==null?0:Math.min(1,(g.t-j.since)/duration)
export function runHint(g,j){
 const p=j.points[j.index],d=Math.round(dist(g.p,p))
 const action=j.since!=null?(j.index?'Dropping off':'Picking up'):d<=6?'Stop at curb':p.name+' '+d+'m'
 return p.who+' · '+action+(j.index?' · '+Math.ceil(j.until-g.t)+'s'+(j.run===2&&j.clean?' · +$45':''):'')
}
export function advance(g,j,a,finish){
 if(j.index){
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
 g.life.departure={p,at:g.t,x:a.x,y:a.y,loaded:!!j.index,passenger:j.run===3}
 j.since=null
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
function contact(s,g,p,x,y,f,loaded,passenger,ground,leaving){
 const t=s.sky.reduce?0:g.t
 const dx=x-p.cx,dy=y-p.cy,length=Math.hypot(dx,dy)||1
 const r=f*Math.max(0,length-1.85)/length
 let u=p.cx+dx*r,v=p.cy+dy*r
 const pace=(leaving?1:-1)*(f>0?.92:.04)
 const fear=s.person(g,u,v,t*.2,p.id,pace,1)
 if(fear){u+=fear.dx;v+=fear.dy}
 const z=ground(g.seed,u,v)
 if(!leaving){
  s.box(u,v-.06,z+1.7,.54,.64,.13,0xffb42c)
  for(let k=0;k<3;k++)s.box(u,v,z+2.2+k*.15+.09*Math.sin(t*4),.17+.24*k,.23,.16,0xffba32)
 }
 if(loaded&&!passenger){
  s.box(u,v-.35,z+.94,.68,.43,.51,0xd89249)
  s.box(u,v-.35,z+.95,.12,.45,.52,0xffedb7)
 }else if(!leaving)s.box(u+.33,v,z+1.45+.13*Math.sin(t*6),.15,.17,.68,0xffbd64)
}
export function handoffs(s,g,ground){
 const j=g.life.job,d=g.life.departure
 if(d&&g.t-d.at<2.6&&!(d.passenger&&!d.loaded)&&dist(s.focus,d.p)<95)
  contact(s,g,d.p,d.x,d.y,Math.max(0,1-(g.t-d.at)/2),d.loaded,d.passenger,ground,true)
 if(!j?.run)return
 const p=j.points[j.index]
 if(dist(s.focus,p)>108)return
 contact(s,g,p,g.p.x,g.p.y,fraction(g,j),!j.index,j.run===3,ground,false)
}
