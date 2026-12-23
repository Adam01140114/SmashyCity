import {tires} from './tires.js'
import {roadLimit} from './physics.js'
import {clamp,smooth,WET} from './physics.js'

// How many live particles the effect pool holds. third.js draws them from ONE instanced mesh of this
// many slots, so a bigger pool costs the compose loop rather than draw calls - but the pool is SHARED
// by dust, sparks, smoke and explosions and the oldest is dropped first, so anything that emits faster
// than its own effect is meant to last quietly evicts its own tail. tools/dustplume.mjs holds that
// arithmetic for the dust.
export const FX_POOL=240
// How often the wheel effects are asked for anything, in seconds. game.js runs that whole loop on its
// own interval rather than every frame, so a plume tuned "per frame" comes out three times thinner
// than it looks on paper at 60 fps. Anything reasoning about emission RATE has to read this, and
// tools/dustplume.mjs does - the first version of that check called wheelSpray 60 times and called it
// a second, which made every rate in it wrong by exactly this factor.
export const FX_TICK=.05

export const loose={rock:'#cfe2ea',ford:'#cefbff',dirt:'#e0a978',gravel:'#d6c4a6',sand:'#fff6e0',grass:'#d9caa0',mud:'#9c6540',snow:'#ffffff'}
// `rate` scales how much this car emits: 1 for the player, less for traffic, so the shared
// effect pool is not emptied by cars you are barely looking at.
export function wheelSpray(g,a,rate=1){
 const wet=a.rainGrip??WET
 if(rate<1&&g.decoration()>rate)return
 if(a.slip>.38&&!a.air&&!a.flip&&['road','stone','bridge'].includes(a.surface)){
  const s=Math.sin(a.a),c=Math.cos(a.a),v=-a.p.l*.32
  for(const sign of [-1,1]){
   const u=sign*a.p.w*.39
   g.spray(a.x+c*u+s*v,a.y-s*u+c*v,wet>.4?'#a6c5d4':'#e9e7ef',1,.15+.26*a.slip,true,a.z+.15)
   const f=g.fx.at(-1)
   f.vx+=a.vx*.12+sign*c*.58;f.vy+=a.vy*.12-sign*s*.58
   f.dur=(.29+.45*a.slip)*(1-.45*wet)
   f.vz*=.65
  }
  return
 }
 const col=loose[a.surface]
 const floor=a.surface==='ford'?2:6
 if(!col||a.air||a.v<floor||a.flip)return
 const s=Math.sin(a.a),c=Math.cos(a.a),r=g.decoration
 const mud=a.surface==='mud',dust=!mud&&!['gravel','ford','rock'].includes(a.surface)
 // 0 at the speed the plume starts, 1 by 26 m/s - and a slide throws far more than rolling does
 const hard=Math.min(1,(a.v-floor)/20)*(1+Math.min(1.1,(a.slip||0)*1.5))
 const back=-a.forward*.18
 for(const side of [-1,1]){
  const u=side*a.p.w*.43,v=-Math.sign(a.forward)*a.p.l*.34
  const x=a.x+c*u+s*v,y=a.y-s*u+c*v
  // the grit off the tyre itself: fast, low, thrown sideways out of the arch
  if(r()<.6+.4*hard){
   g.spray(x,y,col,1,(dust?.23:.12)*(1+.9*hard),dust,a.z+.14)
   const f=g.fx.at(-1),kick=side*(1+r()*2)*(1+hard)
   f.vx=c*kick+s*back;f.vy=-s*kick+c*back;f.vz=1+r()*(dust?1.3:3)
   f.dur=.28+r()*.35
  }
  // the body of the plume: bigger, slower, rising - this is the part you actually read as a cloud
  if(dust&&hard>.3&&r()<.5*hard){
   g.spray(x-s*.9,y-c*.9,col,1,.7+1.15*hard,true,a.z+.3+.3*r())
   const f=g.fx.at(-1)
   f.vx=a.vx*.16+(r()-.5)*2.2;f.vy=a.vy*.16+(r()-.5)*2.2
   f.vz=.5+r()*1.1
   f.dur=.9+r()*1.1*hard
  }
 }
 // and the cloud left hanging in the air behind you, which is what makes a dust trail a trail
 if(dust&&hard>.5&&r()<.38*hard){
  g.spray(a.x-s*a.p.l*.8,a.y-c*a.p.l*.8,col,1,1.4+1.9*hard,true,a.z+.55+.5*r())
  const f=g.fx.at(-1)
  f.vx=(r()-.5)*1.5;f.vy=(r()-.5)*1.5;f.vz=.22+r()*.5
  f.dur=1.5+r()*1.05
 }
}
// Spring travel is relative to the wheels. Ground contact stays with the physics body.
export function ride(a,h,land){
 a.travel=((a.travel||0)+a.forward*h)
 const soft=(a.hd?.sway||1)*(tires[a.model]?.travel||1)
 const rough=loose[a.surface]&&a.air===0?Math.min(1,a.v/15):0
 const road=rough*(.023*Math.sin(a.x*1.4+a.y*1.8)+.017*Math.cos(a.y*3-a.x))
 const k=225/soft
 let vel=(a.springV||0)-(land?Math.min(3.4,land*4):0)
 const y=a.spring||0
 vel+=((road+(a.air>.04?.08:0)-y)*k-vel*1.25*Math.sqrt(k))*h
 a.spring=clamp(y+vel*h,-.14,.11);a.springV=vel
 // One committed roll per jump, sized to the remaining flight time.
 if(!a.air||a.flip||a.hp<=0){a.roll=0;return}
 const j=a.jump
 if(!j||a.ramped)return
 const remaining=(a.vz+Math.sqrt(a.vz*a.vz+36*Math.max(0,a.z-(a.floor||0))))/18
 if(!j.rollDir&&a.ctrl.hand&&Math.abs(a.ctrl.turn)>.45&&remaining>.46&&a.v>9){
  j.rollDir=-Math.sign(a.ctrl.turn);j.elapsed=0;j.duration=Math.min(.76,remaining*.87)
 }
 if(j.rollDir){
  j.elapsed+=h
  const t=Math.min(1,j.elapsed/j.duration)
  a.roll=j.rollDir*Math.PI*2*(j.turns??1)*t*t*(3-2*t)
  j.rolled=t===1
  // a roll that does not come back to upright puts the car on its roof when it lands
  if(j.rolled&&(j.turns??1)%1!==0)a.flip=Math.max(a.flip||0,1.6)
 }
}
export function gearbox(g,p,h){
 if(!p.p||!['car','bike'].includes(p.p.cls)){g.transmission=null;g.shift=0;g.gear=1;g.rpm=900;return}
 if(g.transmission!==p||g.transmissionModel!==p.model){
  g.transmission=p;g.transmissionModel=p.model;g.shift=0
  g.gear=1+ [.26,.42,.6,.8].filter(r=>p.forward>roadLimit(p.p)*r).length
  g.rpm=900
 }
 const v=Math.abs(p.forward),fast=p.p.speed>=37,red=fast?8050:p.p.mass>2?4950:6600
 const ratios=[.27,.44,.62,.81,1.04],speed=roadLimit(p.p)
 let next=g.gear
 if(v>speed*ratios[next-1]*.94&&next<5)next++
 else if(next>1&&v<speed*ratios[next-2]*.76)next--
 if(p.forward<0)next=1
 if(g.shift<=0&&next!==g.gear&&!p.air&&(p.slip||0)<.63){
  const up=next>g.gear
  g.gear=next;g.shift=fast?.135:.21
  p.shiftLength=g.shift;p.clutch=g.shift;p.upshift=up
  g.emit('shift',{up})
 }
 p.clutch=Math.max(0,g.shift)
 const blip=p.clutch&&!p.upshift?540*Math.sin(Math.PI*p.clutch/p.shiftLength):0
 const rpm=900+blip+(red-900)*v/(speed*ratios[g.gear-1])+p.gas*320+(p.slip||0)*780
 g.rpm=smooth(g.rpm,clamp(rpm,850,red),h*15)
 p.driveGear=g.gear;p.rev=g.rpm/red
}
export function impact(g,a,n,hp,deltaV=0){
 const dx=n.x-a.x,dy=n.y-a.y,s=Math.sin(a.a),c=Math.cos(a.a)
 a.dent=(dx*c-dy*s<0?'L':'R')+(dx*s+dy*c>0?'F':'B')
 // Only a strike near an axle loads the steering or sidewall. Use the
 // change in speed from the impulse so glancing at speed is survivable.
 const side=(dx*c-dy*s)*2/a.p.w,end=(dx*s+dy*c)*2/a.p.l
 if(a.hp>0&&a.p.kind!=='tank'&&Math.abs(end)>.34&&Math.abs(side)>.25){
  const load=deltaV*Math.min(1,Math.abs(side)*1.35)/Math.sqrt(a.p.armor)
  if(end>0&&load>8){
   // Opposing knocks push back against the bend. A small hit must
   // never reverse the entire accumulated offset.
   const bend=(a.rackDamage||0)+Math.sign(side)*Math.min(1,(load-8)/12)
   a.rackDamage=clamp(bend,-1,1)
  }
  if(load>=14&&!a.flat)a.flat=a.dent
 }
 const dents=a.crush??={}
 dents[a.dent]=Math.min(3,(dents[a.dent]||0)+(hp-a.hp>=25?2:1))
 if(a.hp<68)a.glass=Math.max(a.glass||0,1-a.hp/100)
 if(hp>=45&&a.hp<45){
  g.spray(n.x,n.y,'#46505c',1,.26,false,a.z+.8)
  const part=g.fx.at(-1)
  part.panel=true;part.dur=2.4;part.vx+=a.vx*.36;part.vy+=a.vy*.36
  g.spray(n.x,n.y,'#bde7fb',9,.13,false,a.z+1)
 }
}
