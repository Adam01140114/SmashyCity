import {ROAD_EDGE} from './roadwidth.js'
// c metres behind the kerb. These were written as 8 and 9 - chunk coordinates just outside the old
// 6.85 m kerb line, and inside the tarmac the moment the carriageway was widened. city/world.js has
// the full account; the kerb stone is 0.25 m of stone laid against the carriageway, so this is it.
const nearKerb=c=>ROAD_EDGE+.25+c
import {appraise,sell,chopHint,chopArt} from './chop.js'
import {handoffs,changePlan} from './errands.js'
import {metroStep,metroHint,counterAction} from './metro.js'
import {raceStep,raceHint,finishLegend} from './legends.js'
import {freightStep,freightHint} from './freight.js'
import {finish,work,hint,visuals} from './careers.js'
import {localCounter} from './neighborhood.js'
import {restore} from './destruction.js'
import {mix} from './region.js'
import {insideStep,insideArt} from './interiors.js'

// Keep the six stops on connected streets, shuffle their order for each city.
const stops=[
 ['diner','Sunrise Diner','Take a delivery',0],
 ['repair','Pit Stop','Repair car',3],
 ['fuel','Jet Fuel','Tune engine for 45s',6],
 ['dealer','West Motors','Browse cars',5],
 ['rescue','Roadside SOS','Help the driver',4],
 ['sprint','Platform Plaza','Start street sprint',9]
]
export const west=(i,j)=>i>=-8&&i<=-3&&(j===0||j===1)
export function directory(seed){
 const ids=[0,1,2,3,4,5]
 for(let k=5;k>0;k--){
  const j=mix(seed,81,k)%(k+1)
  ;[ids[k],ids[j]]=[ids[j],ids[k]]
 }
 return ids.map((id,k)=>{
  const [kind,name,action,style]=stops[id],i=-3-k
  return {kind,name,action,style,i,x:i*48+24,y:3}
 })
}
export function districtLot(seed,i,j,add){
 const site=directory(seed)[-3-i],kind=site.kind
 const park=(model,x,y)=>Object.assign(add('vehicle',x,y),{model,dir:Math.PI})
 if(j){
  const theme=(mix(seed,2,5)+(-3-i))%6
  const name=['Garden Hills','Ironworks','Old Quarter','The Arcade','Civic Square','Foundry Row'][theme]
  if(theme===0){
   for(const x of [16,32]){add('house',x,27);add('palm',x,14);add('oak',x,37)}
   park('sport',24,14)
  }else if(theme===1||theme===5){
   add(theme===5?'shuttered':'depot',18,29);add('tower',35,29)
   for(let k=0;k<4;k++){add('crate',12+k*3,16);add('barrel',12+k*3,19)}
   park('van',32,15)
  }else if(theme===2){
   Object.assign(add('vehicle',24,22),{model:'marlin',dir:Math.PI/2,find:true})
   for(const x of [14,24,34]){add('gable',x,30);add('stall',x,15)}
  }else{
   for(const x of [16,32])for(const y of [16,32])add(theme===3?'shop':'office',x,y)
  }
  add('lamp',24,nearKerb(1.15))
  return {neighborhood:name,theme}
 }
 if(kind==='sprint'){
  for(const x of [12,36]){add('stall',x,16);add('stall',x,25);add('banner',x,9)}
  add('shop',24,29,9)
 }else{
  if(kind==='dealer'){
   add('workbay',24,24,0)
   for(const x of [16,32])add('bayWall',x,24)
   Object.assign(add('bayWall',24,31),{w:16,l:.45})
  }else add(kind==='diner'?'diner':'shop',24,26,site.style)
  if(kind==='fuel')for(const x of [16,32])add('premiumPump',x,13)
  if(kind==='dealer'){park('sport',14,13);park('pickup',34,13)}
  if(kind==='repair'){add('woodpile',14,14);add('crate',35,14)}
  if(kind==='rescue'){park('sedan',32,13);for(let k=0;k<3;k++)add('cone',27+k*2,9)}
  if(kind==='diner')for(const x of [13,35])add('stall',x,14)
  for(const x of [11,37])add('palm',x,28)
 }
 add('lamp',39,nearKerb(1.15))
 add('railPier',24,37)
 const sign=add('directory',10,nearKerb(2.15),site.style);sign.label=site.name.toUpperCase()
 return {site}
}
export function initLife(g){
 g.life={sites:directory(g.seed),cursor:-1,index:-1,cool:{},job:null,discoveries:new Set()}
}
export const distanceTo=(a,p)=>Math.hypot(a.x-p.x,a.y-p.y)
const tell=(g,text,point)=>g.emit('local',{text,point})
export function browse(g){
 const l=g.life
 l.cityPin=null
 if(l.job?.kind==='legend')return finishLegend(g,false,'Race cancelled')
 if(l.job?.career)return finish(g,'Contract cancelled')
 if(l.job){tell(g,'Job cancelled',null);l.job=null;return}
 l.index=l.cursor=(l.cursor+1)%7
 const p=l.sites[l.index]
 tell(g,p?p.name+' · '+p.action:'City guide off',p||null)
}
export function nearby(g){
 const a=g.p
 if(!a||a.deck||a.z>2)return
 return g.life.sites.find(p=>distanceTo(a,p)<13)||localCounter(g,a)
}
export function useStop(g){
 const a=g.p,l=g.life,p=nearby(g)
 if(l.job?.kind==='chop')return sell(g,l.job)
 if(l.job?.run===4)return changePlan(g)
 if(l.job)return tell(g,'Finish your job or press K to cancel')
 if(a.inside){
  const msg=counterAction(g,true)
  if(!msg.includes(' · Y '))tell(g,msg||'No service here')
  return
 }
 if(!p)return tell(g,'Press K to find a stop')
 if(a.v>3)return tell(g,'Slow down to use this stop')
 if(l.cool[p.kind]>g.t&&!p.owner)return tell(g,'Available in '+Math.ceil(l.cool[p.kind]-g.t)+'s')
 if(p.kind==='dealer'){
  if(a.find)return tell(g,'Drive inside the open bay to restore this car')
  return g.emit('dealership',{})
 }
 if(a.p?.cls!=='car'||a.hp<=0)return tell(g,'Bring a working car')
 if(p.kind==='repair'){
  if(a.hp>=100&&!a.glass)return tell(g,'Already in good shape')
  a.hp=100;restore(a);g.healed(a,g.players[0]);g.emit('repair')
  l.cool.repair=g.t+40;return tell(g,'Repaired · Ready to drive')
 }
 if(p.kind==='fuel'&&p.owner){
  l.receipt=p.owner
  if(l.cool.fuel>g.t)return tell(g,'Fuel receipt · Visit the mart checkout')
 }
 if(p.kind==='fuel'){
  a.tunedUntil=a.age+45;l.cool.fuel=g.t+60
  return tell(g,'Premium fuel · 20% more acceleration for 45s')
 }
 l.index=-1
 const stage=p.kind==='sprint',to=l.sites.find(s=>s.kind===(p.kind==='diner'?'sprint':'repair'))
 const points=stage?[{x:p.x+24,y:0},{x:p.x+24,y:48},{x:p.x-24,y:48},{x:p.x-24,y:0},p]:[to]
 const job=l.job={kind:p.kind,points,index:0,until:g.t+(stage?23:42),pay:stage?55:35}
 tell(g,stage?'Sprint · Beat 23 seconds':p.kind==='diner'?'Bring lunch to the plaza':'Take the driver to Pit Stop',points[0])
}
export function lifeStep(g){
 const l=g.life,j=l.job,a=g.p
 // the lifts, and which floor of a tower whoever is on the stairs has climbed to (interiors.js)
 insideStep(g)
 if(g.end)return
 metroStep(g)
 if(!l.discoveries.has('fox')&&g.players.length===1&&a.x< -96&&a.x> -384&&a.y>83&&a.y<92){
  const b=g.world.at(a.x,a.y)
  if(b?.theme===5&&Math.abs(a.x-b.x-18)<6&&a.z<1){
   l.discoveries.add('fox');g.coins+=25;g.award(500,'Hidden fox · $25')
  }
 }
 if(!j){
  const target=l.sites[l.index]
  if(target&&distanceTo(a,target)<11)l.index=-1
  return
 }
 if(j.kind==='chop')return appraise(g,j)
 if(j.kind==='legend')return raceStep(g,j,a)
 if(j.kind==='freight')return freightStep(g,j,a)
 if(j.career)return work(g,j,a)
 if(g.t>j.until){l.job=null;tell(g,'Time up · Return to try again',null);return}
 if(a.p?.cls!=='car'||a.hp<=0||a.deck||a.z>2||distanceTo(a,j.points[j.index])>10)return
 if(j.kind!=='sprint'&&a.v>3)return
 if(++j.index<j.points.length){tell(g,null,j.points[j.index]);return}
 l.cool[j.kind]=g.t+60;l.job=null;g.coins+=j.pay
 g.award(j.pay*15,(j.kind==='sprint'?'Street sprint':j.kind==='rescue'?'Driver rescued':'Lunch delivered')+' · $'+j.pay)
 tell(g,'Job complete',null)
}
export function lifeHint(g){
 const l=g.life,j=l.job,a=g.p
 if(j?.kind==='chop')return chopHint(g,j)
 if(j?.kind==='legend')return raceHint(g,j)
 if(j?.kind==='freight')return freightHint(g,j)
 if(j?.career)return hint(g,j)
 if(j){
  const p=j.points[j.index],d=distanceTo(a,p),r=Math.atan2(p.x-a.x,p.y-a.y)-a.a
  const dir=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(r*4/Math.PI)%8+8)%8]
  return (d<11&&j.kind!=='sprint'?'Stop to drop off':(p.name||'Gate '+(j.index+1))+' '+dir+' '+Math.round(d)+'m')+' · '+Math.ceil(j.until-g.t)+'s'
 }
 const p=nearby(g)
 const hintText=metroHint(g)
 if(a.inside||hintText&&(!p||p.owner&&l.receipt===p.owner))return hintText
 if(p&&!p.owner&&l.cool[p.kind]>g.t)return p.name+' · Ready in '+Math.ceil(l.cool[p.kind]-g.t)+'s'
 if(p)return p.name+' · '+(a.v>3?'Slow down':'Y '+p.action)
 const target=l.sites[l.index]
 if(l.cityPin)return l.cityPin.name+" · "+Math.round(distanceTo(a,l.cityPin))+"m"
 if(target)return target.name+' · '+Math.round(distanceTo(a,target))+'m'
 if(a.tunedUntil>a.age)return 'Premium fuel · '+Math.ceil(a.tunedUntil-a.age)+'s'
 return ''
}

// A single elevated shuttle, with dwell time at each terminus.
let railSeed,railHeight
export function viaduct(seed,ground){
 if(seed!==railSeed){
  railHeight=-Infinity
  for(let x=-384;x<=-96;x+=8)railHeight=Math.max(railHeight,ground(seed,x,37)+8)
  railSeed=seed
 }
 return railHeight
}
export function trainX(t){
 const phase=t%48
 const u=Math.max(0,Math.min(1,((phase<24?phase:48-phase)-2)/20))
 return -351+222*(.5-.5*Math.cos(Math.PI*u))
}
export function transit(s,g,f,ground){
 // what moves inside a building: the lift, the people in the rooms, the doors (interiors.js). First,
 // because the rest of this function gives up early once you are away from the elevated railway.
 insideArt(s,g,f)
 const chop=g.life.job?.kind==='chop'
 if(chop)chopArt(s,g,ground,g.life.job)
 handoffs(s,g,ground)
 if(g.life.job?.career&&!g.life.job.run)visuals(s,g,g.life.job,ground)
 const p=g.midnight||g.tour?null:g.life.job?.points[g.life.job.index]||g.life.sites[g.life.index]
 if(!chop&&!g.life.job?.run&&p&&Math.hypot(f.x-p.x,f.y-p.y)<140){
  const z=ground(g.seed,p.x,p.y)
  for(let k=0;k<4;k++)for(const d of [-1,1])
   s.box(p.x+d*k*.44,p.y,z+3.4+k*.36+.2*Math.sin(g.t*4),.56,.55,.44,0xffbc36)
 }
 if(f.x>100||f.x< -580||Math.abs(f.y-37)>210)return
 const z=viaduct(g.seed,ground)
 for(let i=-8;i<=-3;i++){
  const x=i*48+24
  s.box(x,37,z,48,4.25,.62,0x526178)
  for(const d of [-1,1]){
   s.box(x,37+d*1.99,z+.38,48,.18,.29,0xc2c6bc)
   s.box(x,37+d*1.09,z+.42,48,.15,.21,0x282e42)
  }
  if(i===-8||i===-3){
   s.box(x,40.7,z+.7,38,3.5,.5,0x949bab)
   s.box(x,40.7,z+4.5,36,4,.28,0x39949f)
   for(const dx of [-15,-5,5,15])s.box(x+dx,42,z+2.55,.24,.26,3.7,0x334563)
  }
 }
 for(const j of [-1,0,1]){
  const x=trainX(g.t)+j*11.5
  s.box(x,37,z+2.12,11.22,3.06,2.95,0xecebe0)
  s.box(x,37,z+1.16,11.28,3.12,.61,0x179aa9)
  s.box(x,37,z+3.72,10.7,2.94,.28,0x43546a)
  for(const d of [-1,1]){
   for(let k=-3;k<=3;k++)s.box(x+k*1.44,37+d*1.54,z+2.58,1.18,.06,1.07,k%3?0x264162:0xffd584)
   s.box(x+d*5.63,37,z+2.52,.12,2.7,1.17,0x274055)
   s.box(x+d*5.66,37+d,z+1.62,.12,.43,.25,0xffed97)
  }
 }
}
// Events rotate independently on each block. Keep the travel lanes clear.
export function streetLife(s,g,b,ground,n){
 if(!b.site&&!b.neighborhood)return
 const X=b.x,Y=b.y,t=g.t,box=(u,v,z,w,l,h,c)=>s.box(X+u,Y+v,ground(g.seed,X+u,Y+v)+z,w,l,h,c)
 const person=(u,v,k,pace=0)=>s.person(g,X+u,Y+v,t*.17+k,n+k,pace,0)
 const work=g.hour>=7&&g.hour<18
 const cycle=(t+n%37)%44
 // Neighbors walk to the stop, wait together, then walk home.
 for(let k=0;k<(work?4:2);k++){
  const phase=(cycle+k*2)%44,u=phase<15?10+phase:phase<26?25:25-(phase-26)*.82
  person(u+k*.96,7.6+k%2*.93,k,phase<15?1:phase<26?0:-1)
  if(phase>=15&&phase<26&&Math.sin(t*3+k)>0)box(u+k*.96+.35,7.6+k%2*.93,1.19,.22,.18,.25,0xf9bd87)
 }
 if(b.site){
  const kind=b.site.kind
  if(kind==='fuel'){
   for(const u of [16,32]){
    box(u,13,4.15,6,6,.41,0xf55043)
    box(u,13,3.87,5.9,5.92,.15,0xffdf78)
    box(u,13,3,.35,.35,1.8,0x566074)
   }
  }
  if(kind==='rescue'&&g.life.job?.kind!=='rescue'&&!(g.life.cool.rescue>t)){
   person(29,12,11);box(29.38,12,1.76+.18*Math.sin(t*5),.2,.21,.54,0xffc684)
   if(Math.sin(t*8)>0)for(const d of [-1,1])box(32+d*.78,10.67,.7,.32,.15,.19,0xffae31)
  }
  if(kind==='sprint'||kind==='diner'){
   for(let k=0;k<7;k++){
    const u=12+k*4,v=18+Math.sin(k)*1.6
    box(u,v,4.5,.37,.38,.55,k%2?0xff5870:0xffc74e)
    if(k!==3)person(u,v,7+k,Math.sin(t*4+k)*.6)
   }
   for(let k=0;k<6;k++){
    const dy=Math.sin(k+1)*1.6-Math.sin(k)*1.6
    s.box(X+14+k*4,Y+18+Math.sin(k)*1.6+dy/2,ground(g.seed,X+14+k*4,Y+18)+4.78,Math.hypot(4,dy),.1,.1,0x182942,Math.atan2(dy,4))
   }
  }
  return
 }
 const event=(Math.floor(t/40)+b.theme)%4
 if(event===0){
  // A rotating crane and fenced excavation.
  for(let k=0;k<6;k++)box(12+4*k,10,.46,.48,.48,.92,k%2?0xff902d:0xffefbb)
  box(24,24,10,.98,1,20,0xe09a29)
  const a=t*.18
  s.box(X+24,Y+24,ground(g.seed,X+24,Y+24)+19.4,24,.87,.78,0xffbd2a,a)
  s.box(X+24+10*Math.cos(a),Y+24+10*Math.sin(a),ground(g.seed,X+24,Y+24)+16,.1,.1,6.4,0x252b39)
  person(21,11,18)
 }else if(event===1){
  // Buskers, speakers and an audience.
  for(const u of [21,27])box(u,14,.78,.86,.8,1.56,0x273346)
  person(24,14,12,Math.sin(t*6))
  box(24,13.62,.94,1.01,.21,.41,0xc46939)
  for(let k=0;k<6;k++)person(19+k*1.85,10+Math.sin(k),k+15,Math.sin(t*3+k)*.46)
 }else if(event===2){
  for(let k=0;k<8;k++)box(10+k*4,8.85,3.7+Math.sin(k),.55,.6,.73,[0xf74f72,0xffdd48,0x4be1ce][k%3])
  for(let k=0;k<7;k++)person(11+k*4,9.3,14+k,Math.sin(t*4+k))
 }else{
  for(let k=0;k<5;k++)box(19+k*2.4,8,.49,.53,.53,.98,0xff8128)
  person(23,9.35,12);person(24.4,9.35,19)
  box(24,10,.61,4.15,1.9,1.09,0xb53a3a)
  box(24,10,1.44,2.35,1.78,.7,0x273951)
  for(const d of [-1,1])box(24+d*1.36,9.05,.42,.85,.36,.81,0x222532)
  const p=t%1
  box(25.56,10,1.6+p*2,.35+p,.4+p,.5+p,0x8a8b91)
 }
}
