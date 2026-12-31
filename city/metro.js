import {openAt} from './shops.js'
// On a phone there is no E.
// A PROMPT MAY BE ASKED FOR OUTSIDE A BROWSER. The checks import these modules into node and ask
// them what they would say; there is no `document` there, and this threw before it could answer -
// tools/chop.mjs died at the first call with `document is not defined`, so a whole check stopped
// asserting anything the day the touch wording went in. Off a page there is no touch screen, so
// the keyboard word is the right answer rather than a fallback.
const TAPKEY=()=>typeof document!=='undefined'&&document.body?.classList.contains('touch')?'Tap':'E'
// City discoveries work in free roam. Pins are optional, rewards are once per run.
export const visits={
 parkade:['Drive up all three ramps to the roof',60],
 gas:['Use a pump, then visit the mart checkout',35],
 alley:['Drive through the lit alley in under 5 seconds',30],
 construction:['Jump through the steel arch',40],
 skyscraper:['Check in at reception and reach the helipad',55]
}
export function chooseCity(g,p){
 g.life.index=-1;g.life.cityPin=p
 g.emit('local',{point:p,text:p.name+' · '+visits[p.kind][0]})
}
const done=(l,k)=>l.discoveries.has('metro:'+k)
function complete(g,k){
 const l=g.life
 if(done(l,k))return
 l.discoveries.add('metro:'+k)
 const amount=visits[k][1],count=Object.keys(visits).filter(id=>done(l,id)).length
 const cash=amount+(count===5?100:0)
 g.coins+=cash;g.award(500+count*100,'City stops '+count+'/5 · +$'+cash)
 if(l.cityPin?.kind===k){l.cityPin=null;g.emit('local',{point:null,text:count===5?'City circuit complete · $100 bonus included':'Stop complete · X for another destination'})}
}
export function counterAction(g,use=false){
 const a=g.p,r=a?.inside
 if(!r)return ''
 const {o}=r,l=g.life,scale=r.kind==='tower'?1:1.35,dist=(x,y)=>Math.hypot(a.x-o.x-x*scale,a.y-o.y-y*scale)
 if(r.kind==='tower'&&r.tower.level===0){
  if(l.badge===o.id)return 'Visitor pass · Take the lift, then the roof stairs'
  if(dist(0,-3.5)>3.3)return 'Meridian · Visit the lobby desk'
  if(use){l.badge=o.id;g.emit('local',{text:'Visitor pass issued · Take the lift to the top'})}
  return 'Reception · Y Collect visitor pass'
 }
 if(!['shop','diner','saloon'].includes(r.kind))return ''
 const shop=r.kind==='shop',mart=o.type==='mart',name=o.shop?.name??(mart?'Corner Mart':shop?'General store':r.kind==='diner'?'Diner':'Saloon')
 const near=shop?dist(5.6,-4.2)<2.65:r.kind==='diner'?dist(-2,-1.5)<4:dist(-3,1.8)<4
 if(!near)return name+' · Visit the '+(shop?'checkout':'counter')
 if(use){
  a.hp=a.maxHp;a.stam=30;a.tired=false
  g.emit('repair')
  if(mart&&l.receipt===o.owner)complete(g,'gas')
  else g.emit('local',{text:'Refreshed · Full health and stamina'})
 }
 return name+' · Y '+(mart&&l.receipt===o.owner&&!done(l,'gas')?'Redeem fuel receipt':'Restore health and stamina')
}
export function metroStep(g){
 if(g.players.length!==1||g.tour||g.midnight||g.life.job||!g.world?.at)return
 const a=g.p,l=g.life,b=g.world.at(a.x,a.y)
 if(a.inside||!b)return
 const u=a.x-b.x,v=a.y-b.y,k=b.landmark
 if(k==='skyscraper'&&a.walker&&a.deck?.roof&&l.badge===a.deck.roof)complete(g,k)
 if(!['car','bike'].includes(a.p?.cls))return
 if(k==='parkade'){
  if(!a.deck&&Math.abs(u-36)<3&&v>=6&&v<12)l.climb={id:b.id,level:0}
  const r=l.climb
  if(r?.id===b.id&&a.deck?.garage&&a.z-a.floor<.45){
   const h=a.deck.a0-b.items.find(o=>o.type==='garage').g
   if(r.level===0&&u>32&&v>30&&Math.abs(h-3.4)<.2)r.level=1
   if(r.level===1&&u<16&&v<18&&Math.abs(h-6.8)<.2)r.level=2
   if(r.level===2&&h>10&&u<32){r.level=3;complete(g,k)}
  }
 }else l.climb=null
 if(k==='alley'&&Math.abs(u-24)<2.55&&a.z<1){
  const side=v<9?-1:v>39?1:0
  if(side){
   if(l.cut?.id===b.id&&l.cut.side!==side&&g.t-l.cut.start<5)complete(g,k)
   l.cut={id:b.id,side,start:g.t}
  }
 }else l.cut=null
 if(k==='construction'&&Math.abs(u-29)<2.65&&Math.abs(v-23)<1.5&&a.z>1.1&&a.vy>3)complete(g,k)
}
export function metroHint(g){
 const a=g.p,l=g.life
 if(a.inside)return counterAction(g)
 const b=g.world?.at?.(a.x,a.y),k=b?.landmark
 if(b?.secret&&!g.found.has('secret'+b.secret.n)&&a.v<12)return ['Explore the factory yard','Drive inside the relay station','Stop between the gold flags','Jump north through the orange gate','Clear both gates and brake after landing'][b.secret.n]
 if(k==='parkade'&&!l.climb&&!done(l,k))return 'Skyline Garage · Enter under the green light'
 if(k==='parkade'&&l.climb&&!done(l,k))return ['Ramp 1 · Drive north','Level 1 · Turn left twice to climb south','Level 2 · Turn left twice to reach the roof'][l.climb.level]
 if(k==='gas'&&l.receipt===b.id&&!done(l,k))return a.walker?'E at the mart door · Visit checkout':'Receipt ready · '+TAPKEY()+' to get out and visit the mart'
 if(k==='alley'&&!done(l,k))return 'Lantern Alley · Cross the center lane in 5s'
 if(k==='construction'&&!done(l,k))return 'Foundry Works · Jump north through the arch'
 if(k==='skyscraper'&&!done(l,k))return a.walker?'Meridian Tower · '+TAPKEY()+' at the door, Y at reception':'Meridian Tower · Park and '+(document.body.classList.contains('touch')?'tap':'press E')+' to get out'
 return ''
}

// Nearby moving details share the street instance buffer. Keep the lanes clear.
export function cityDetails(s,g,b,G,d,n){
 const k=b.landmark
 if(!Object.hasOwn(visits,k))return
 const t=s.sky.reduce?0:g.t,h=g.hour,night=g.night>.35
 const base=(x,y)=>G(g.seed,b.x+x,b.y+y)
 const box=(x,y,z,w,l,height,c,yaw)=>s.box(b.x+x,b.y+y,z,w,l,height,c,yaw)
 const pink=0xff4193,blue=0x48edff,gold=0xffb629,iron=0x253049
 function walk(x,y,i,length,axis){
  if(d>70||s.count>4400)return
  const phase=t*.15+i*1.4,offset=Math.sin(phase)*length
  s.person(g,b.x+x+(axis?0:offset),b.y+y+(axis?offset:0),phase,n+i,length?Math.cos(phase):0,axis)
 }
 if(k==='alley'){
  for(let i=0;i<5;i++){
   const y=13+i*5.5,z=base(24,y)+6
   box(24,y,z,5,.06,.07,iron)
   for(let j=-2;j<=2;j++){
    const x=24+j*.94
    box(x,y,z-.36,.42,.42,.61,(j+i)%2?pink:gold,t*.22)
    box(x,y,z-.71,.26,.26,.1,iron)
   }
  }
  for(const x of [15.6,32.4]){
   const z=base(x,15.6)+5.95
   const store=b.items.find(o=>o.shop&&Math.abs(o.x-b.x-x)<6)
   if(store&&!openAt(store,g.hour))continue
   box(x,10.4,z+.14,9.7,.45,.55,iron)
   for(let j=0;j<16;j++){
    const height=.26+Math.sin(j*.7+t*3)*.13+.06*Math.cos(j+t*5)
    box(x-4.5+j*.6,10.13,z-.09+height/2,.45,.12,height,j%4?blue:pink)
   }
   box(x,10,z-.55,12,.28,.16,pink)
   if(night)for(let i=0;i<3;i++)walk(x-2+i*2,9-i%2,i+Math.round(x),i===2?2:0,0)
  }
 }else if(k==='gas'){
  const z=base(20,18)+4.56
  for(const y of [13.4,22.6])box(20,y,z,14,.16,.19,blue)
  for(const x of [15,20,25])box(x,13.4,z-.18,2,.28,.14,0xffffce)
  box(33,27.35,base(33,32)+4.22,10,.22,.2,night?pink:gold)
  if(h>=7&&h<21)walk(31,25,0,5,0)
  if(h>=11&&h<14)for(let i=0;i<3;i++)walk(34+i,26-i*.65,i+1,0,0)
 }else if(k==='skyscraper'){
  const commute=h>=7&&h<10||h>=16&&h<19
  for(let i=0;i<(commute?6:night?1:2);i++)walk(24,9+i%2,i,13,0)
 }else if(k==='construction'){
  const z=base(13,14),swing=Math.sin(t*.9),dig=Math.cos(t*.9)
  for(const y of [13,15])box(13,y,z+.4,4,.66,.8,iron)
  box(13,14,z+1.13,3.6,2.4,.78,gold)
  box(12.3,14,z+2.19,1.45,2,1.46,iron)
  box(12.3,14,z+2.97,1.6,2.2,.15,gold)
  const end=18+swing,tip=1.1+.76*dig
  for(let i=0;i<=12;i++){
   const f=i/6,u=f-1,peak=4.7+.66*dig
   box(i<6?14+2*f:16+(end-16)*u,14,z+(i<6?1.4+(peak-1.4)*f:peak+(tip-peak)*u),.66,.58,.83,gold)
  }
  box(end,14,z+tip,1.22,1.65,.7,iron)
  for(let i=0;i<3;i++)box(19,14,z+.2+i*.4,4-i,3-i,.4,0x976044)
  const top=base(29,23)+7.7
  for(const x of [26,32]){
   box(x,23,top-3.9,.25,.38,7.8,iron)
   box(x,23,top+.48,.42,.44,.4,Math.sin(t*5)>0?gold:0xff5722)
  }
  for(let i=-4;i<=4;i++)box(29+i*.71,23,top,.72,.4,.53,i%2?iron:gold)
 }else if(k==='parkade'){
  const garage=b.items.find(o=>o.type==='garage')
  if(!garage)return
  const z=garage.g
  for(const height of [3.4,6.8,10.2]){
   box(24,8.72,z+height+.44,29,.12,.25,height===10.2?gold:blue)
   const dir=height===6.8?1:-1
   for(let i=-2;i<=2;i++)for(const sign of [-1,1])
    box(24+i*3,24-dir*11.5+sign*.42,z+height+.04,1.65,.27,.06,0xffcb38,dir*sign*.6)
  }
  box(36,8.7,z+3.66,4.9,.2,.34,0x53ff8b)
 }
}
