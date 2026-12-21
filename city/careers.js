import {advance,runHint} from './errands.js'
import {mix} from './region.js'
import {car} from './physics.js'

export const prizes={wrecker:'3 recoveries',cometGT:'6 jobs and 3 duels'}
export function mergeRep(a={},b={}){
 const c={}
 for(const key of ['boulevard','descent','dust','west','north','taxi','tow','courier','chop','Juno','Volt','Yuki'])
  c[key]=Math.max(0,...[a?.[key],b?.[key]].filter(Number.isSafeInteger))
 return c
}
export function totals(c){
 return {jobs:c.taxi+c.tow+c.courier+(c.chop||0),wins:c.Juno+c.Volt+c.Yuki+(c.boulevard||0)+(c.descent||0)+(c.dust||0)}
}
export function record(c,kind,district){
 c[kind]++
 if(district)c[district]++
 const {jobs,wins}=totals(c)
 return [c.boulevard>=2&&'pulse',c.descent>=2&&'kite',c.dust>=2&&'badlands',c.tow>=3&&'wrecker',jobs>=6&&wins>=3&&'cometGT'].filter(Boolean)
}
const names=['Maya','Leo','Nina','Sam','Ari','Jo']
export function offers(g,c){
 const sites=g.life.sites
 return ['taxi','tow','courier'].flatMap((kind,i)=>['west','north'].map((district,d)=>{
  const n=(g.seed+c[kind]+i*2+d)%6,rank=Math.min(3,Math.floor(c[district]/2))
  const start=sites[n],end=sites[(n+3+rank%2)%6]
  const north=site=>['Garden Hills','Ironworks','Old Quarter','The Arcade','Civic Square','Foundry Row'][(mix(g.seed,2,5)-3-site.i)%6]
  const from={x:start.x,y:d?51:3,name:d?north(start):start.name}
  const to={x:end.x,y:d?3:51,name:d?end.name:north(end)}
  const points=[from,to]
  if(rank&&kind!=='tow')points.splice(1,0,{x:sites[(n+1)%6].x,y:99,name:'Uptown stop'})
  const miles=points.slice(1).reduce((sum,p,k)=>sum+Math.abs(p.x-points[k].x)+Math.abs(p.y-points[k].y),0)
  const seconds=Math.ceil(miles/(kind==='tow'?8:11))+16-rank*2
  return {career:true,kind,district,rank,points,index:0,seconds,pay:[28,48,40][i]+rank*22,
   title:[names[n]+' · Taxi','Recovery · Loaner truck','Express · Fragile glass'][i],quality:100}
 }))
}
function signal(g,text,point=null){g.emit('local',{text,point})}
export function accept(g,j){
 if(g.life.job||g.midnight||g.tour||g.end||g.players.length!==1)return false
 g.life.job=j;g.life.index=-1
 signal(g,j.run?'Meet '+j.points[0].who+' at '+j.points[0].name:'Stop at the amber marker',j.points[0])
 return true
}
const fields=['p','model','paint','r','ext','hd','trim','look']
function hook(j,a){
 const truck=car(0,'player','wrecker',0,0)
 j.original={}
 for(const k of fields){j.original[k]=a[k];a[k]=truck[k]}
 a.p={...a.p,accel:7,speed:23,brake:13}
 j.trailer={x:a.x-5.3*Math.sin(a.a),y:a.y-5.3*Math.cos(a.a),a:a.a}
}
export function finish(g,text){
 const j=g.life.job
 if(j?.original)Object.assign(j.driver,j.original)
 g.life.job=null
 signal(g,text)
}
export function work(g,j,a){
 if(j.run)return advance(g,j,a,finish)
 if(j.index){
  if(a!==j.driver||a.hp<=0)return finish(g,'Vehicle lost · Contract ended')
  if(g.t>=j.until)return finish(g,'Time up · X to retry')
  j.quality=Math.max(0,j.quality-Math.max(0,j.hp-a.hp)*(j.kind==='courier'?4:2))
  j.hp=a.hp
  if(!j.quality&&j.kind==='courier')return finish(g,'Glass broken · X to retry')
  if(j.trailer){
   const t=j.trailer,x=a.x-2.5*Math.sin(a.a),y=a.y-2.5*Math.cos(a.a)
   const delta=Math.atan2(x-t.x,y-t.y)-a.a
   t.a=a.a+Math.max(-1.12,Math.min(1.12,Math.atan2(Math.sin(delta),Math.cos(delta))))
   t.x=x-2.8*Math.sin(t.a);t.y=y-2.8*Math.cos(t.a)
  }
 }
 const p=j.points[j.index]
 if(a.p?.cls!=='car'||a.hp<=0||a.deck||a.z>1||Math.abs(a.v)>1.5||Math.hypot(a.x-p.x,a.y-p.y)>7)return
 if(!j.index){
  j.driver=a;j.hp=a.hp;j.until=g.t+j.seconds
  if(j.kind==='tow')hook(j,a)
 }
 if(++j.index<j.points.length)return signal(g,j.index>1?'Next stop':j.kind==='tow'?'Hitched · Allow extra braking room':j.kind==='taxi'?'Passenger aboard':'Glass loaded',j.points[j.index])
 const tip=j.kind==='taxi'?Math.floor(j.quality*.2*Math.min(1,(j.until-g.t)/8)):0
 const cash=j.pay+tip
 g.coins+=cash;g.award(cash*12,j.title+' · $'+cash)
 finish(g,'+$'+cash+(tip?' · $'+tip+' tip included':''))
 g.emit('career',{kind:j.kind,district:j.district})
}
export function hint(g,j){
 if(j.run)return runHint(g,j)
 const p=j.points[j.index],d=Math.round(Math.hypot(g.p.x-p.x,g.p.y-p.y))
 const target=d<=7?'Stop here':p.name+' '+d+'m'
 if(!j.index)return j.title+' · '+target+' · K cancel'
 return target+' · '+(j.kind==='tow'?'Towing':(j.kind==='taxi'?'Comfort ':'Glass ')+Math.round(j.quality)+'%')+' · '+Math.ceil(j.until-g.t)+'s'
}
// A tow hitch constrains the rear axle while the cab turns independently.
export function visuals(s,g,j,ground){
 const t=j.trailer||j.points[0],a=t.a||0,c=Math.cos(a),u=Math.sin(a)
 const z=ground(g.seed,t.x,t.y)
 const box=(x,y,h,w,l,b,col)=>s.box(t.x+x*c+y*u,t.y+y*c-x*u,z+h,w,l,b,col,-a)
 if(!j.index&&j.kind==='taxi'){
  box(0,0,.42,.39,.34,.84,0x25334c);box(0,0,1.09,.59,.4,.7,0xf97447)
  box(0,0,1.64,.43,.42,.43,0xbc7951);box(0,0,1.87,.47,.46,.14,0x302033)
  box(.4,0,1.5+.14*Math.sin(g.t*6),.17,.2,.83,0xf97447)
 }else if(!j.index&&j.kind==='courier'){
  box(0,0,.48,1.25,.86,.96,0xc68b51);box(0,0,.49,.21,.9,1,0xf9d39a)
 }else if(j.kind==='tow'){
  box(0,0,.64,1.88,3.9,.7,0xa13c33);box(0,-.2,1.18,1.67,2.16,.51,0x223247)
  box(0,-.2,1.49,1.74,2.24,.13,0xdf6950)
  for(const k of [-1,1]){
   for(const y of [-1.21,1.21])box(k*.91,y,.34,.28,.66,.68,0x17202c)
   box(k*.65,-1.97,.73,.4,.08,.21,g.t%1<.5?0xffbc21:0x922620)
  }
  if(j.index)box(0,2.4,.53,.32,1.14,.24,0x495563)
 }
}
