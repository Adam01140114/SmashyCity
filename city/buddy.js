// The computer's player 2 (the crew screen: Player 2 - Computer). Each step it makes player 2's controls, as a pad
// would (main.js controls). It keeps with you:
//  - driving after you along the streets (round the blocks, not through them), easing off when it's right behind you;
//  - out of its car when you're on foot, running after you (sprinting to catch up), shooting at the police near;
//  - into the nearest car when you drive off;
//  - when you're down it comes to you and stays right by you till you're back up;
//  - stuck against something, it backs off and tries again; left far behind (you flew off, it's lost, you went in
//    somewhere) it turns up near you again.
import {nearest} from './world.js'
import {carNear} from './walker.js'
import {distance,clamp} from './physics.js'
const TAU=Math.PI*2,turnTo=(a,b)=>((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI
const flies=a=>a&&(a.p.cls==='plane'||a.p.cls==='heli')

export function buddy(g,q,h){
 const me=g.players[0],lead=me&&!me.out?(me.car||me.walker):null,b=q.car||q.walker
 const S=q.ai||(q.ai={was:false,cool:0,stuck:0,back:0,gun:0,lost:0,tp:0})
 S.cool-=h;S.tp-=h
 const idle={turn:0,gas:0,brake:q.car?1:0,hand:false,act:false,fire:false,aim:null}
 if(q.out||q.down||!b||!lead)return idle
 // a press of the in-and-out button: down for a step, then up, then a while before the next
 let act=false
 const press=()=>{if(S.cool<=0&&!S.was){act=true;S.cool=.9}}
 // left behind: too far, or you're up in the air, or you went in somewhere it isn't - it turns up by you
 const apart=distance(b,lead),split=(b.inside||null)!==(lead.inside||null)
 S.lost=(apart>200||split||flies(me.car)&&apart>60)?S.lost+h:0
 if(S.lost>(split?1.5:5)&&!flies(me.car)&&S.tp<=0){catchUp(g,q,lead);S.lost=0;S.tp=3}
 const down=!!me.down
 let cmd
 if(q.car)cmd=drive(g,q,q.car,lead,me,down,press,S,h)
 else cmd=run(g,q,q.walker,lead,me,down,press,S,h)
 cmd.act=act;S.was=act
 return cmd
}
// in a car: after you on the streets; out of it if you're on foot close by
function drive(g,q,a,lead,me,down,press,S,h){
 const d=distance(a,lead)
 if(!me.car&&!down&&d<16&&a.v<7||flies(a)||a.p.cls==='boat'&&a.surface!=='water'){press()}
 // where to: you (stopped right by you if you're down: that's how it picks you up), else just behind you
 const t=down?lead:{x:lead.x-Math.sin(lead.a||0)*7,y:lead.y-Math.cos(lead.a||0)*7}
 const w=wayTo(a,t),want=Math.atan2(w.x-a.x,w.y-a.y),da=turnTo(a.a,want),f=a.forward??a.v
 // (how fast: flat out when it's far, your speed once it's with you, stopping when you're down or still)
 const close=distance(a,t),lv=lead.v||Math.hypot(lead.vx||0,lead.vy||0),speed=close>60?40:close>9?Math.max(lv+6,14):down?0:Math.max(0,lv-1)
 // stuck (pushing on with nothing happening): back off, the wheel the other way, then try again
 if(S.back>0){S.back-=h;return {turn:-Math.sign(da||1),gas:0,brake:1,hand:false,fire:false,aim:null}}
 if(speed>3&&a.v<1.2)S.stuck+=h;else S.stuck=Math.max(0,S.stuck-h*2)
 if(S.stuck>1.3){S.stuck=0;S.back=1}
 const sharp=Math.abs(da)>.75&&a.v>13
 return {turn:clamp(da*2.4,-1,1),gas:a.v<speed&&!sharp?1:0,brake:sharp?.6:a.v>speed+5||speed===0?1:0,hand:false,fire:false,aim:null}
}
// on foot: after you, a car when you drive, shooting at the police near
function run(g,q,w,lead,me,down,press,S,h){
 let tx=lead.x,ty=lead.y,stop=down?1.2:3.2
 // you're driving: it takes the nearest car (not yours) - into it when it's right by it
 if(me.car&&!down){
  const near=carNear(g,w)
  if(near&&near!==me.car&&!flies(near)){press()}
  else{
   let best=null,bd=40
   for(const a of g.cars){if(a===me.car||a.hp<=0||a.who==='player'&&!a.parked||a.who==='air'||a.who==='sea'||a.p.cls!=='car'&&a.p.cls!=='bike'||Math.abs((a.z||0)-(w.z||0))>1)continue;const dd=distance(a,w);if(dd<bd){bd=dd;best=a}}
   if(best){tx=best.x;ty=best.y;stop=.5}
  }
 }
 const dx=tx-w.x,dy=ty-w.y,d=Math.hypot(dx,dy),go=d>stop?Math.min(1,(d-stop)/2+.3):0
 // shooting: the nearest officer on foot or police car within 24 m, in short bursts
 let aim=d>.5?Math.atan2(dx,dy):w.a,fire=false
 S.gun-=h
 const foe=nearestFoe(g,w,24)
 if(foe){aim=Math.atan2(foe.x-w.x,foe.y-w.y);if(S.gun<=0)S.gun=1.6;fire=S.gun>1}
 return {turn:0,gas:0,brake:0,hand:false,fire,sprint:d>14&&!w.tired,aim,face:true,mx:d>0?dx/d*go:0,my:d>0?dy/d*go:0}
}
function nearestFoe(g,w,r){
 let best=null,bd=r
 for(const f of g.foot||[])if(f.kind==='cop'&&!(f.down>0)&&(f.inside||null)===(w.inside||null)){const d=distance(f,w);if(d<bd){bd=d;best=f}}
 if(!w.inside)for(const a of g.traffic?.cops||[]){const d=distance(a,w);if(d<bd){bd=d;best=a}}
 return best
}
// the next point to drive for, to get to t along the streets (the chunk edges, every 48 m): along this street to the
// cross street nearest t, then along that; straight at it once it's close or there's no street to follow
function wayTo(a,t){
 if(distance(a,t)<26)return t
 const ax=nearest(a.x),ay=nearest(a.y),tx=nearest(t.x),ty=nearest(t.y),onX=Math.abs(a.x-ax)<7,onY=Math.abs(a.y-ay)<7
 if(onX&&ax===tx||onY&&ay===ty)return t
 if(onX&&!onY)return {x:ax,y:ty}
 if(onY&&!onX)return {x:tx,y:ay}
 if(onX&&onY){const dX=Math.abs(t.y-a.y),dY=Math.abs(t.x-a.x);return dX>dY?{x:ax,y:ty}:{x:tx,y:ay}}
 return {x:ax,y:ay}
}
// it turns up near you: its car on the street behind you, or on foot beside you (inside wherever you are)
function catchUp(g,q,lead){
 const s=Math.sin(lead.a||0),c=Math.cos(lead.a||0)
 if(q.car){
  const w=g.world
  for(const k of [16,22,28,12,34]){
   const x=lead.x-s*k,y=lead.y-c*k
   if(w.surface(x,y)==='road'&&!w.near(x,y,2.5).some(o=>o.block&&Math.abs(x-o.x)<o.w/2+1.4&&Math.abs(y-o.y)<o.l/2+1.4)){
    Object.assign(q.car,{x,y,a:lead.a||0,vx:lead.vx||0,vy:lead.vy||0,v:lead.v||0,forward:lead.v||0,z:0,vz:0,gx:undefined});return
   }
  }
  g.eject(q,false)
 }
 const w=q.walker;if(!w)return
 Object.assign(w,{x:lead.x-s*1.8+c*1.2,y:lead.y-c*1.8-s*1.2,z:lead.z||0,vx:0,vy:0,vz:0,inside:lead.inside||null,floor:lead.floor||0,gx:undefined,down:0})
}
