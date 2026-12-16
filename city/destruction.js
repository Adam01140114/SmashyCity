// Run-local damage. Only lightweight scenery can propagate an impact.
const fragile=new Set(['fence','crate','glass','stall','hay','cone','barrel','bin','woodpile','sign','banner'])
const facades=new Set(['shop','diner','office'])
const palette={wood:'#c08957',metal:'#8396ac',glass:'#97ecf9',plastic:'#ff892e',leaves:'#84ab44'}
export function initDamage(g){
 g.debrisHits=[];g.scrap=[]
 g.slowUntil=-3
 g.smashRun={count:0,until:0,best:0,paid:0,seen:new Set()}
}
export function smashScore(g,o,secondary=false){
 const r=g.smashRun
 if(r.seen.has(o.id))return
 if(r.count&&g.t>r.until)r.count=0
 r.seen.add(o.id)
 r.count++;r.best=Math.max(r.count,r.best);r.until=g.t+5
 const prize={3:5,6:15,10:40}[r.count]
 const mult=Math.min(4,1+Math.floor(r.count/3))
 let label=secondary?'Chain reaction':facades.has(o.type)?'Storefront smash':'Smash'
 if(prize&&r.count>r.paid){
  r.paid=r.count;g.coins+=prize;label=r.count+' wrecks · $'+prize
 }
 g.smashed++
 g.award((secondary?65:40)*mult,label)
}
function scatter(g,o,x,y,depth,mine){
 const col=palette[o.mat]||'#9ecadb'
 g.spray(x,y,col,8,.25)
 g.spray(x,y,'#ddcbb6',4,.42,true)
 if(mine)smashScore(g,o,depth>0)
 if(depth>=3||g.debrisHits.length>=24)return
 // Each wave has two branches at most and spends energy with distance.
 const reach=depth===0?4.4:3.55
 const targets=[]
 for(const b of g.world.near(x,y,reach+2)){
  if(b===o||b.gone||!b.block||!fragile.has(b.type)||b.inner)continue
  const d=Math.hypot(b.x-x,b.y-y)
  if(d<reach)targets.push({b,d})
 }
 for(const {b,d} of targets.sort((a,b)=>a.d-b.d).slice(0,2)){
  if(g.debrisHits.some(hit=>hit.b===b))continue
  g.debrisHits.push({b,at:g.t+.055+d*.035,depth:depth+1,mine})
  g.spray(x,y,col,1,.36)
  const f=g.fx.at(-1),dt=.055+d*.035
  f.vx=(b.x-x)/dt;f.vy=(b.y-y)/dt;f.vz=9*dt;f.dur=dt+.04
 }
}
export function wreck(g,a,o,n){
 const front=facades.has(o.type)
 if(front){
  if(o.wreck||n.speed*Math.sqrt(a.p.mass)<15||a.z>2)return
  g.world.update(o,{wreck:true})
 }else if(!fragile.has(o.type)&&o.type!=='scaffold'){
  if(g.mine(a))smashScore(g,o)
  return
 }
 const x=front?n.x:o.x,y=front?n.y:o.y
 if(front||o.type==='scaffold'||o.type==='stall'){
  const width=front?o.w:Math.min(o.w,8)
  for(let i=0;i<8;i++){
   const u=front?o.x+width*(i-3.5)/8:x
   g.spray(u,front?o.y-o.l/2:y,i%2?'#cb5347':'#ffe7c0',1,.43,false,front?3.4:o.h*.72)
   const f=g.fx.at(-1)
   f.shape=[width*.13,.15,.68];f.vy=-2-g.decoration()*3;f.vz=1;f.dur=1.9
  }
  g.spray(x,y,'#c1e8ff',14,.16,false,1.6)
  if(front)g.emit('break')
 }
 if(n.speed>10)scatter(g,o,x,y,0,g.mine(a))
 else if(g.mine(a))smashScore(g,o)
}
export function pileup(g,a,b,speed){
 if(speed<8)return
 const direct=g.mine(a)||g.mine(b)
 if(!direct&&!(a.shunted>g.t||b.shunted>g.t))return
 for(const v of [a,b]){
  if(v.who!=='traffic'||v.shunted>g.t)continue
  v.shunted=g.t+1.6
  v.stagger=g.t+Math.min(.85,speed*.04)
  if(!direct&&!v.chainPaid){
   v.chainPaid=true
   g.award(90,'Pileup')
   g.spray(v.x,v.y,'#ffd986',6,.14,false,.6)
  }
 }
}
export function debrisStep(g){
 const r=g.response
 if(r&&!r.cleared&&g.t>=r.time+1.5+r.span/12+8){
  r.cleared=true
  const nearby=o=>(o.x-r.x)**2+(o.y-r.y)**2<16**2
  g.scrap=g.scrap.filter(o=>!nearby(o))
  for(const v of g.cars)if(v.who==='traffic'&&v.hp<=0&&!v.deck&&!v.shot&&!g.mine(v)&&nearby(v))v.remove=true
 }
 while(g.scrap.length&&g.scrap[0].until<=g.t)g.scrap.shift()
 for(let i=g.debrisHits.length-1;i>=0;i--){
  const {b,at,depth,mine}=g.debrisHits[i]
  if(g.t<at)continue
  g.debrisHits.splice(i,1)
  if(b.gone||!g.world.near(b.x,b.y,1).includes(b))continue
  g.world.break(b)
  scatter(g,b,b.x,b.y,depth,mine)
  if(mine)g.emit('break')
 }
}
export function shed(g,a,hp){
 if(a.p.kind==='tank')return
 const side=a.dent[0]==='L'?-1:1,end=a.dent[1]==='F'?1:-1
 const c=Math.cos(a.a),s=Math.sin(a.a)
 function eject(key,u,v,z,dims,col){
  a[key]=key==='lostWheel'?a.dent:key==='lostDoor'?side:end
  g.spray(a.x+c*u+s*v,a.y-s*u+c*v,col,1,.55,false,a.z+z)
  const f=g.fx.at(-1)
  f.shape=dims;f.dur=3.2;f.vx=a.vx*.36+c*side*4;f.vy=a.vy*.36-s*side*4;f.vz=4
 }
 if(hp>=68&&a.hp<68)eject('lostBumper',0,end*a.p.l*.5,.44,[a.p.w,.24,.2],'#303847')
 if(hp>=45&&a.hp<45)eject('lostDoor',side*a.p.w*.5,0,1,[.14,1.24,1.48],a.paint)
 if(hp>=18&&a.hp<18)eject('lostWheel',side*a.p.w*.5,end*a.p.l*.32,.5,[.4,.85,.85],'#1c2032')
 if(g.mine(a)&&hp-a.hp>=14&&g.t>g.slowUntil+2)g.slowUntil=g.t+.18
}
export function restore(a){
 if(a.hp>=18)a.lostWheel=null
 if(a.hp>=45)a.lostDoor=0
 if(a.hp>=68){a.lostBumper=0;a.glass=0}
 if(a.hp>=80){a.dent=null;a.crush=null}
}
