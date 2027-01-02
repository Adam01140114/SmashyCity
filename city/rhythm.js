import {ROAD_EDGE} from './roadwidth.js'
import {openAt} from './shops.js'
import {rush} from './motorists.js'
import {mix} from './region.js'

const clamp=x=>Math.max(0,Math.min(1,x))
export function flow(hour=13,night=0){
 const peak=rush(hour)
 return 1+.40*peak-.38*night
}
const urban=b=>b&&!b.merge&&!b.rural&&!b.coast&&!b.lake&&!b.bw&&!b.hw&&!b.hw2&&!b.over&&!b.landmark&&!b.site&&!b.neighborhood
// The same block clock drives both steering and rendering, including off camera.
export function schedule(g,b){
 if(!urban(b))return
 const n=mix(g.seed,b.i,b.j),h=g.hour??16
 const start=b.items.find(o=>!o.gone&&!o.wreck&&['shop','office','diner'].includes(o.type)&&o.y-b.y<20)
 if(!start||b.items.some(o=>!o.gone&&o.type==="ramp"&&Math.abs(o.x-(b.x+24))<8&&Math.abs(o.y-b.y)<8))return
 const x=b.x+24,y=b.y
 const works=(n%6===0||b.i===1&&b.j===0)&&h>=6&&h<20&&(g.t+n%31)%100<64
 const phase=(g.t+n%17)%32
 const crossing=n%3!==1&&!works&&h>=6&&h<22
 return {x,y,n,start,works,crossing,phase}
}
export function streetGoal(g,a,goal){
 if(!g.world.at||a.deck||a.curve||a.rb||Math.abs(Math.sin(a.a))<.85)return
 const sign=Math.sign(Math.sin(a.a)),y=Math.round(a.y/48)*48
 if(Math.abs(a.y-y)>ROAD_EDGE)return   // not on the road down this chunk edge at all
 const evt=schedule(g,g.world.at(a.x+sign*10,y+1))
 if(!evt)return
 const d=(evt.x-a.x)*sign
 if(evt.works&&sign===-1&&d>-9&&d<23){
  goal.x=a.x-6;goal.y=y+1.52;goal.speed=Math.min(goal.speed,6)
 }else if(evt.crossing&&d>1&&d<21){
  const phase=evt.phase%16
  if(phase>=1&&phase<9){
   goal.speed=Math.min(goal.speed,Math.max(0,(d-4.6)*1.1))
   if(goal.speed<.5)a.state='Waiting'
  }
 }
}
// HOW FAR UP THE ROAD THE AMBULANCE STOPS, and how much clear road it needs behind it to arrive on.
//
// Robert: "ambulances still spawn like right next to me sometimes." They were parking 6 m from the
// wreck - less than a car's length and a half - so whatever the approach did, the thing you ended up
// looking at was an ambulance beside your window that had not been there a moment ago. 16 m is far
// enough that it reads as having pulled up at the scene rather than materialised in it, and still
// close enough to BE the scene.
//
// The run-up matters as much as the standoff: an ambulance that covers its approach in two seconds
// has not arrived, it has appeared. MIN_RUN is a distance rather than a time because the speed is
// fixed at 12 m/s below - 56 m is a touch under five seconds, which is long enough to see something
// coming and turn to look at it.
const STANDOFF=16, MIN_RUN=56, APPROACH=12
export function respond(g,a){
 if(g.response&&g.t-g.response.time<48||a.deck||a.z>1)return
 // Choose an unobstructed stretch of the closest street for the approach.
 const along=Math.abs(a.y-Math.round(a.y/48)*48)<Math.abs(a.x-Math.round(a.x/48)*48)
 const axis=along?a.x:a.y,road=Math.round((along?a.y:a.x)/48)*48
 if(Math.abs((along?a.y:a.x)-road)>7)return
 for(const sign of [1,-1]){
  const dx=along?sign:0,dy=along?0:sign
  const x=(along?axis:road)+dy*4.7-dx*STANDOFF,y=(along?road:axis)-dx*4.7-dy*STANDOFF
  let span=0
  for(let r=0;r<=96;r+=4){
   const u=x-dx*r,v=y-dy*r
   if(g.world.surface(u,v)!=='road'||g.world.near(u,v,2).some(o=>o.block&&Math.abs(u-o.x)<o.w/2+1.1&&Math.abs(v-o.y)<o.l/2+1.1))break
   span=r
  }
  if(span<MIN_RUN)continue
  for(let r=0;r<=span;r+=4){
   const u=x+dx*r,v=y+dy*r
   if(g.world.surface(u,v)!=='road'||g.world.near(u,v,2).some(o=>o.block&&Math.abs(u-o.x)<o.w/2+1.1&&Math.abs(v-o.y)<o.l/2+1.1)){span=r-4;break}
  }
  if(span<MIN_RUN)continue
  g.response={x,y,dx,dy,time:g.t,span}
  return
 }
}
export function ambulance(g){
 const r=g.response
 if(!r)return
 const t=g.t-r.time-1.5,duration=r.span/APPROACH,wait=t-duration
 if(t<0||wait>14+duration)return
 if(wait>14){
  const forward=(wait-14)*APPROACH
  return {...r,x:r.x+r.dx*forward,y:r.y+r.dy*forward,wait,parked:false}
 }
 const back=Math.max(0,-wait*APPROACH)
 return {...r,x:r.x-back*r.dx,y:r.y-back*r.dy,wait,parked:wait>=0&&wait<=14}
}
// THE AMBULANCE IS A SOLID THING. Robert: "my car can still go right through certain objects like
// an ambulance for example, that cannot happen."
//
// He is right, and the reason is that the ambulance was never anything to hit. It is drawn by
// emergencyArt below, straight out of `g.response` - it is not a car in g.cars and it is not an
// item in the world, so no collision path in the game has ever had anything to resolve against. It
// is scenery that happens to be car-shaped, and you drove through it exactly the way you drive
// through a painted road marking.
//
// The fix uses the mechanism the game already has for a temporary solid: the police roadblock in
// game.js puts real items into the world with world.place() and takes them out again. So does this.
// One item, placed when the ambulance parks, moved if it creeps forward, removed the moment the
// scene ends - and because it is a real item it blocks cars, blocks people, casts into near() and
// turns up in every check that sweeps the world, rather than needing a rule of its own.
//
// Its box is the body the art draws: 2.28 m across, 5.4 long, 2.4 tall to the top of the light bar.
export const AMBULANCE_BOX={w:2.28,l:5.4,h:2.4}
export function ambulanceSolid(g){
 const r=ambulance(g)
 const held=g.ambuSolid
 // SOLID THE WHOLE TIME IT IS THERE, NOT ONLY WHILE PARKED.
 //
 // Robert, a second time, after the first fix: "I can still drive right through ambulances."
 //
 // He was right again, and the first fix is why. It made the ambulance solid only while `parked`,
 // on the argument that "a solid that slides is a solid that shunts you off the road". Look at what
 // that leaves. ambulance() above gives three phases: it drives in over `span/APPROACH` seconds, it
 // sits for 14, and it drives away over the same run again. With the 56-96 m run MIN_RUN allows and
 // APPROACH at 12 m/s that is 4.7-8.0 s of approach and the same again leaving, against 14 s parked -
 // so between a THIRD AND A HALF of every ambulance's life on screen was a car-shaped hole, and those
 // are the seconds it is moving, which is exactly when a player aims at it.
 //
 // And the worry it was avoiding does not survive the arithmetic either. This is not a wall that
 // teleports: at 12 m/s the box advances 20 cm in a frame, which the same push-out that handles a
 // parked one absorbs without drama. Being shunted by an ambulance that drove into you is not a bug;
 // it is an ambulance that drove into you. Driving through one is a bug.
 //
 // (The old behaviour was not just shipped, it was ASSERTED: tools/ambulance.mjs read "never while
 // moving" as the thing to protect. It also ran against a stub world, so it could say the item was
 // placed and could never say the game collides with it. tools/ambuhit.mjs now drives a real car at
 // a real ambulance in a real page, in every phase, which is the check this needed all along.)
 if(!r){
  if(held){g.world.place(held,true);g.ambuSolid=null}
  return null
 }
 const {w,l,h}=AMBULANCE_BOX
 const across=Math.abs(r.dx)>Math.abs(r.dy)
 const bw=across?l:w, bl=across?w:l
 if(held&&Math.abs(held.x-r.x)<.01&&Math.abs(held.y-r.y)<.01)return held
 // MOVING, SO THE SAME OBJECT MOVES - it is not rebuilt. While it was solid only when parked this ran
 // at most twice per scene and allocating a fresh item each time cost nothing. Solid while it drives,
 // it runs EVERY FRAME for up to sixteen seconds, and a new object a frame is garbage in the middle of
 // the 60 fps budget the rest of this work is spent defending.
 //
 // `gz` HAS TO GO WITH IT. world.js base() memoises the ground under an item on the item itself
 // (`o.gz??=groundAt(...)`) because items do not move. This one does, so a kept gz is the ground where
 // the ambulance USED to be - and on a street that falls away, a box held at the height of somewhere
 // else is either a kerb you cannot see or a gap you drive through, which is the whole fault again one
 // level down. The old code never met this because it made a new object every time.
 if(held){
  g.world.place(held,true)
  held.x=r.x;held.y=r.y;held.w=bw;held.l=bl;held.gz=undefined
  g.world.place(held)
  return held
 }
 // noBreak: city/game.js collide() destroys any non-stone item a fast enough hit outscores, and this
 // box stands for a vehicle the world goes on drawing whatever happens to it. Without the flag, one
 // impact at 30 m/s removed the collision and left the ambulance on screen to be driven through -
 // which is the second time Robert reported exactly that.
 const o={type:'ambulance',id:'response/ambulance',x:r.x,y:r.y,w:bw,l:bl,h,block:true,mat:'metal',noBreak:true}
 g.world.place(o)
 g.ambuSolid=o
 return o
}

export function emergencyArt(s,g,ground){
 const r=ambulance(g)
 if(!r)return
 const {x,y,dx,dy,wait,parked}=r,z=ground(g.seed,x,y)
 const B=(u,v,h,w,l,d,c)=>s.box(x+dy*u+dx*v,y-dx*u+dy*v,z+h,dx?l:w,dx?w:l,d,c)
 B(0,0,.83,2.28,5.4,1.1,0xf0efda)
 B(0,-.77,1.91,2.3,3.9,1.6,0xffffff)
 B(0,1.56,1.69,2.14,1.35,.8,0x264667)
 B(0,1.56,2.12,2.22,1.44,.15,0xffffff)
 B(0,0,1.14,2.33,5.41,.28,0xff583a)
 for(const k of [-1,1]){
  B(k*1.16,-.72,1.99,.06,.94,.27,0xe44134)
  B(k*1.16,-.72,1.99,.06,.27,.94,0xe44134)
  B(k*.68,.79,2.84,.76,.4,.24,(Math.sin(g.t*12)*k>0)?0xff3826:0x447eff)
  for(const l of [-1.76,1.76])B(k*1.06,l,.42,.34,.8,.8,0x202c40)
 }
 if(parked){
  const v=Math.min(1,wait/3,(14-wait)/3)*5-2
  s.person(g,x+v*dx+1.6*dy,y+v*dy-1.6*dx,g.t*.2,1,wait<3?1:wait>11?-1:0,dx?0:1)
 }
}
export function blockArt(s,g,b,ground,focus){
 const e=schedule(g,b)
 if(!e)return
 const {n,x,y,start:o,works,crossing,phase}=e
 const box=(u,v,h,w,l,d,c)=>s.box(u,v,ground(g.seed,u,v)+h,w,l,d,c)
 if(works){
  for(let k=-3;k<=3;k++){
   const u=x+k*2,v=y+3.32+Math.max(0,Math.abs(k)-1)*.86
   box(u,v,.32,.5,.5,.64,0xf97824);box(u,v,.49,.52,.52,.12,0xfff1d7)
  }
  box(x,y+5,.06,6,2,.12,0x423c42)
  for(const d of [-1,1]){
   const u=x+4*d
   for(let k=0;k<5;k++)box(u,y+4.45+k*.41,.86,.22,.42,.41,k%2?0xff8537:0xfff0ce)
   for(const f of [-1,1])box(u,y+5.25+f*.74,.46,.15,.15,.92,0x3a3441)
   box(u,y+5.25,1.22,.27,.27,.32,s.sky?.reduce||Math.sin(g.t*5)>0?0xffdf44:0xd66018)
  }
  for(const k of [-1,1]){
   const u=x+1.7*k,v=y+5.4
   box(u,v,.48,.48,.4,.94,0x29405c);box(u,v,1.04,.63,.45,.72,0xff922e)
   box(u,v,1.1,.65,.47,.11,0xfffc99);box(u,v,1.57,.43,.42,.42,0xb47851)
   box(u,v,1.81,.56,.57,.18,0xffce35)
   box(u-k*.51,v,.64+.06*Math.sin(g.t*33),.22,.28,1.19,0x576472)
  }
 }else if(crossing){
  const t=phase%16,sign=phase<16?1:-1
  const v=y+sign*(7.6-15.2*clamp((t-2)/7))
  const count=rush(g.hour)>.4?3+n%2:1+n%2
  for(let k=0;k<count;k++){
   const pace=t>2&&t<9?-sign:0
   s.person(g,x+(k-(count-1)/2)*.92,v+sign*.23*(k%2),g.t*.16+k*.47,n+9+k,pace,1)
  }
 }
 if(Math.hypot(x-focus.x,y-focus.y)>89)return
 const hour=g.hour??16,open=o.shop?openAt(o,hour):hour>=7&&hour<(o.type==='office'?18:22)
 if(!open||o.shop)return
 const door=o.y-o.l/2,clock=(g.t+n%24)%24
 if(clock<7||clock>17){
  const t=Math.min(clock,24-clock)
  const u=o.x-5+5*clamp(t/4),v=y+8.34+(door-y-8.34)*clamp((t-4)/3)
  s.person(g,u,v,g.t*.17,n+11,clock<7?1:-1,t>4?1:0)
 }
 if(o.type==='office'||n%3===1)return
 const u=o.x+3.2,v=door-1.55,market=n%3===2&&o.type!=='diner'
 if(market){
  box(u,v,.49,2.6,1.04,.94,0x94522e)
  for(let i=-1;i<=1;i++){
   box(u+i*.81,v,1.1,.74,.88,.31,[0xffb11e,0xe54c38,0x86b643][i+1])
   if(i)box(u+i*1.17,v,1.61,.1,.1,1.72,0x673826)
  }
  for(let i=-3;i<=3;i++)box(u+i*.41,v,2.49,.42,1.72,.18,i%2?0xffebc1:0xc93b42)
 }else{
  box(u,v,1.25,.13,.13,2.5,0x73483c)
  box(u,v,.8,1.47,1,.12,0xffd495)
  box(u,v,2.42,2.72,2.18,.17,n%2?0x21a595:0xff7355)
  box(u,v,2.57,1.85,1.46,.14,0xffedcc)
  for(const k of [-1,1])box(u+k*.48,v,.99,.17,.17,.27,0xffffff)
 }
 for(const k of [-1,1])s.person(g,u+k*(market?1.65:1.1),v+.09*Math.sin(g.t+k),0,n+6+k,0)
}
export function wildlife(s,g,b,n,ground,focus){
 if(!b.rural||n%3===0||b.bw||b.lake||b.landmark||b.mtn)return
 const x=b.x+14+n%18,y=b.y+13
 const terrain=g.world.surface(x,y)
 if(!['grass','snow','sand','gravel'].includes(terrain))return
 const t=g.t+n%83
 if(terrain==='sand'||n%2){
  for(let i=0;i<3;i++){
   const u=x+12*Math.sin(t*.29+i*.19),v=y+9*Math.cos(t*.29+i*.19)
   const z=ground(g.seed,u,v)+14+i*.8+Math.sin(t*.95)
   for(const k of [-1,1])s.box(u+k*.46,v,z,.92,.35,.12,0x354355)
   s.box(u,v,z+.18*Math.sin(t*7+i),.29,.6,.23,0xffefd9)
  }
  return
 }
 if(b.items.some(o=>o.block&&!o.gone&&Math.abs(x-o.x)<o.w/2+5&&Math.abs(y-o.y)<o.l/2+6))return
 const flee=clamp((25-Math.hypot(x-focus.x,y-focus.y))/15)
 for(let i=0;i<2;i++){
  const u=x+i*2.3,v=y+Math.sin(.4*t+i)+4*flee,z=ground(g.seed,u,v)
  const coat=i?0xc8824e:0x96613e
  s.box(u,v,z+.93,.61,1.37,.58,coat)
  for(const k of [-1,1])for(const m of [-1,1])
   s.box(u+.2*k,v+.45*m+.11*Math.sin(t*(flee>.2?12:3))*k*m,z+.38,.13,.15,.78,0x503834)
  const h=1.25+.22*Math.sin(2*t+i)+.25*flee
  s.box(u,v+.66,z+h,.33,.39,.56,coat)
  s.box(u,v+.92,z+h+.17,.41,.55,.33,coat)
  for(const k of [-1,1])s.box(u+.16*k,v+.8,z+h+.42,.12,.14,.26,coat)
  s.box(u,v-.69,z+1,.2,.18,.26,0xf7eed5)
 }
}
export function ambience(g,p,note){
 const t=g.t,r=ambulance(g)
 if(r&&!r.parked&&t>=(g.sirenAt||0)){
  const volume=.037*clamp(1-Math.hypot(r.x-p.x,r.y-p.y)/94)
  g.sirenAt=t+.88
  if(volume>.001){
   note(565,.55,volume,0,'triangle',940)
   note(940,.45,volume,.43,'triangle',565)
  }
 }
 if(t<(g.chatterAt||0))return
 const b=g.world.at(p.x,p.y)
 g.chatterAt=t+2.6+Math.sin(t*.65)
 if(!b||p.inside||p.deck)return
 const e=schedule(g,b)
 if(e?.works&&Math.hypot(e.x-p.x,e.y+5-p.y)<29){
  for(let k=0;k<7;k++)note(123,.072,.027,k*.092,'triangle',44)
 }else if(b.zone==='Starfall Basin'||b.zone==='Vermilion Narrows'){
  // Leave space for the wind and the reflected engine in the bare rock.
  return
 }else if(b.valley&&g.night<.5){
  const base=b.i<12?860:b.i<15?1310:1820
  for(let j=0;j<3;j++)note(base*(1+j*.18),.14,.012,j*.17,'sine',base*(1.6-j*.19))
 }else if(b.rural){
  if(g.night>.5){
   for(let k=0;k<4;k++)note(3710,.08,.007,k*.124,'sine',3910)
  }else{
   const pitch=1+.14*Math.sin(t*.86+b.i),gap=.2+.05*Math.cos(t*1.4)
   note(1820*pitch,.15,.014,0,'sine',2750*pitch)
   note(2240*pitch,.19,.012,gap,'sine',1760*pitch)
   if(b.zone==='Peach Hollow'&&pitch>1)note(1670,.13,.009,gap+.32,'sine',2480)
  }
 }else if(b.coast||b.bw||b.lake){
  note(184,.92,.021,0,'triangle',156)
 }else if(e&&g.hour>=7&&g.hour<22&&Math.hypot(e.start.x-p.x,e.start.y-p.y)<19){
  note(987,.29,.013);note(1318,.37,.011,.11)
 }else if(g.night<.5&&g.cars.some(a=>a.state==='Queued'&&Math.hypot(p.x-a.x,p.y-a.y)<30)){
  note(349,.21,.014,0,'triangle');note(440,.22,.012,0,'triangle')
 }
}
