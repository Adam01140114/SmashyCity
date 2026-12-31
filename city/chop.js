import {autos,distance} from './physics.js'
// On a phone there is no E. One word, so every prompt in this file reads right on both.
// A PROMPT MAY BE ASKED FOR OUTSIDE A BROWSER. The checks import these modules into node and ask
// them what they would say; there is no `document` there, and this threw before it could answer -
// tools/chop.mjs died at the first call with `document is not defined`, so a whole check stopped
// asserting anything the day the touch wording went in. Off a page there is no touch screen, so
// the keyboard word is the right answer rather than a fallback.
const TAPKEY=()=>typeof document!=='undefined'&&document.body?.classList.contains('touch')?'Tap':'E'
import {mix} from './region.js'

const colors=['#5cf4cc','#ffcb58','#df9bff']
const rare=new Set(['hopper','thunder','viper','phantom','aurora','lynx','marlin','wrecker','cometGT','nova','arrow'])
const eligible=a=>a.who==='traffic'&&a.p.cls==='car'&&a.hp>0&&!a.remove&&!a.parked
const price=model=>rare.has(model)?560:autos[model].speed>=39?310:180
const tell=(g,text,point=null)=>g.emit('local',{text,point})

// Pick real street models without spawning targets or consuming traffic RNG.
function rotate(g,j){
 const seen=new Map()
 for(const a of g.cars)if(eligible(a)){
  const d=distance(g.p,a)
  if(d<(seen.get(a.model)??Infinity))seen.set(a.model,d)
 }
 const models=[...seen.keys()]
 const seed=mix(g.seed,++g.life.chopRound,71)
 const last=j.list.map(o=>o.model)
 const rank=m=>mix(seed,m.charCodeAt(0),m.length)%1000+(last.includes(m)?1200:0)
 const nearest=models.sort((a,b)=>seen.get(a)-seen.get(b))[0]
 const pool=models.filter(m=>m!==nearest).sort((a,b)=>rank(a)-rank(b))
 const premium=pool.find(m=>rare.has(m))||pool.find(m=>price(m)>180)
 const picks=[nearest,pool.find(m=>m!==premium),premium].filter(Boolean)
 if(picks.length<3)for(const m of ['sedan','pickup','sport'])if(picks.length<3&&!picks.includes(m))picks.push(m)
 j.list=picks.sort((a,b)=>price(a)-price(b)).map((model,i)=>({model,name:autos[model].name,full:price(model),color:colors[i]}))
 j.refresh=g.t+90
}
export function startChop(g,garage){
 if(!garage||g.life.job||g.midnight||g.tour||g.end||g.players.length!==1)return false
 // Inside the central aisle, clear of the up-ramp and the parked cars.
 const bay={x:garage.i*48+27,y:garage.j*48+15,name:'Chop Shop'}
 const j=g.life.job={kind:'chop',index:0,points:[],list:[],bay}
 g.life.cityPin=null;g.life.index=-1;g.life.chopRound??=0
 rotate(g,j)
 tell(g,'Steal a marked car · '+TAPKEY()+' to get out and board')
 return true
}
export function match(j,a){
 if(j?.kind!=='chop'||j.car||!eligible(a))return
 return j.list.find(o=>o.model===a.model)
}
export function claimed(g,a){
 const j=g.life.job,item=match(j,a)
 if(!item)return
 j.car=a;j.item=item;j.floor=a.hp;j.points=[j.bay]
 j.value=quote(item,a.hp)
 tell(g,'$'+j.value+' · Skyline Garage · Ground floor',j.bay)
}
// The first five points of damage cost the pristine premium. Later hits
// compound. Repair kits restore handling, never the original valuation.
export function quote(item,hp){
 const q=Math.max(0,Math.min(1,hp/100))
 return q?Math.max(1,Math.round(item.full*q**3*(.8+.2*Math.max(0,(q-.95)*20)))):0
}
export function appraise(g,j){
 if(!j.car){
  if(g.t>=j.refresh)rotate(g,j)
  return
 }
 const a=j.car
 if(a.hp<=0||!g.cars.includes(a)||a.wet>1.12){
  g.life.job=null;tell(g,'Buyer withdrew · Car lost')
  return
 }
 j.floor=Math.min(j.floor,a.hp)
 const now=quote(j.item,j.floor)
 if(now<j.value){
  j.loss=(j.flash>g.t?j.loss:0)+j.value-now
  j.flash=g.t+2
  j.value=now
 }
}
export function canSell(g,j){
 const a=j.car
 return !!a&&a===g.p&&a.hp>0&&!a.deck&&a.z<.4&&!a.flip&&Math.abs(a.v)<1&&
  Math.abs(a.x-j.bay.x)<3&&Math.abs(a.y-j.bay.y)<4
}
export function sell(g,j){
 if(g.life.job!==j)return
 appraise(g,j)
 if(g.life.job!==j||!canSell(g,j)||!j.value)return
 const a=j.car
 g.life.job=null
 g.eject(g.players[0],false)
 g.cars.splice(g.cars.indexOf(a),1)
 g.coins+=j.value
 g.award(j.value*10,'Chop Shop · '+j.item.name)
 tell(g,j.item.name+' sold · +$'+j.value)
 g.emit('career',{kind:'chop'})
}
export function chopHint(g,j){
 if(!j.car)return 'WANTED  /  '+Math.ceil(j.refresh-g.t)+'s · '+(g.players[0].car?TAPKEY()+' to exit':TAPKEY()+' to steal')
 if(g.p!==j.car)return 'Return to '+j.item.name+' · '+Math.round(distance(g.p,j.car))+'m'
 if(canSell(g,j))return 'Buyer ready · '+Math.round(j.floor)+'% condition'
 const d=Math.round(distance(g.p,j.bay))
 return d<12?'Stop in the green bay · Ground floor':'Skyline Garage · '+d+'m'
}
export function chopArt(s,g,ground,j){
 if(!j.car){
  for(const a of g.cars){
   const item=match(j,a)
   if(!item)continue
   const d=distance(a,s.focus)
   if(d>72)continue
   const z=(a.G??ground(g.seed,a.x,a.y))+a.z+(a.model==='bus'?3.45:2.35)
   // Grow slightly with distance so a target reads before it passes.
   const size=Math.min(2,1+d/48)
   for(let k=0;k<3;k++)s.box(a.x,a.y,z+k*.23*size,(.33+k*.4)*size,(.33+k*.4)*size,.24*size,item.color)
   s.box(a.x,a.y,z+.65*size,1.16*size,1.16*size,.12*size,0x142235)
  }
  return
 }
 const {x,y}=j.bay
 if(distance(s.focus,j.bay)>95)return
 const box=(u,v,h,w,l,d,c)=>s.box(x+u,y+v,ground(g.seed,x+u,y+v)+h,w,l,d,c)
 for(const k of [-1,1]){
  box(k*3,0,.09,.18,8,.09,0x5cf4cc)
  box(0,k*4,.09,6,.18,.09,0x5cf4cc)
  box(k*3,-4,.73,.25,.25,1.46,0x19354b)
  box(k*3,-4,1.5,.3,.3,.22,0x5cf4cc)
  for(let i=0;i<3;i++)box(k*(.3+i*.46),-5.3-i*.34,.1,.56,.42,.1,0x5cf4cc)
 }
 s.person(g,x-4,y,g.t*.09,735,.03,0,0,.6)
 box(-4.65,1.4,.51,1.42,.8,1.02,0xb53039)
 for(let i=0;i<3;i++)box(-4.65,.98,.3+i*.25,1.08,.06,.08,0xededda)
}
