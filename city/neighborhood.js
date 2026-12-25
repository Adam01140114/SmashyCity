import {openAt} from './shops.js'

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
