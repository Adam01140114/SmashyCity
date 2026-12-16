import {clamp,smooth} from './physics.js'

const loose={gravel:'#a8947b',sand:'#e5c589',grass:'#759447',mud:'#714531',snow:'#f2faff'}
export function wheelSpray(g,a){
 const col=loose[a.surface]
 if(!col||a.air||a.v<6||a.flip)return
 const s=Math.sin(a.a),c=Math.cos(a.a),r=g.decoration
 for(const side of [-1,1]){
  const u=side*a.p.w*.43,v=-Math.sign(a.forward)*a.p.l*.34
  const x=a.x+c*u+s*v,y=a.y-s*u+c*v
  const mud=a.surface==='mud',dust=!mud&&a.surface!=='gravel'
  g.spray(x,y,col,1,dust?.23:.12,dust,a.z+.14)
  const f=g.fx.at(-1),kick=side*(1+r()*2),back=-a.forward*.18
  f.vx=c*kick+s*back;f.vy=-s*kick+c*back;f.vz=1+r()*(dust?1.3:3)
  f.dur=.28+r()*.35
 }
}
// Spring travel is relative to the wheels. Ground contact stays with the physics body.
export function ride(a,h,land){
 a.travel=((a.travel||0)+a.forward*h)
 const soft=a.hd?.sway||1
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
  a.roll=j.rollDir*Math.PI*2*t*t*(3-2*t)
  j.rolled=t===1
 }
}
export function gearbox(g,p,h){
 if(!p.p||!['car','bike'].includes(p.p.cls)){g.gear=1;g.rpm=900;return}
 const v=Math.abs(p.forward),fast=p.p.speed>=37,red=fast?8050:p.p.mass>2?4950:6600
 const ratios=[.27,.44,.62,.81,1.04],speed=p.p.speed
 let next=g.gear
 if(v>speed*ratios[next-1]*.94&&next<5)next++
 else if(next>1&&v<speed*ratios[next-2]*.76)next--
 if(g.shift<=0&&next!==g.gear&&!p.air){
  const up=next>g.gear
  g.gear=next;g.shift=fast?.135:.21;g.emit('shift',{up})
 }
 const rpm=900+(red-900)*v/(speed*ratios[g.gear-1])+p.gas*320+(p.slip||0)*780
 g.rpm=smooth(g.rpm,clamp(rpm,850,red),h*15)
 p.driveGear=g.gear;p.rev=g.rpm/red
}
export function impact(g,a,n,hp){
 const dx=n.x-a.x,dy=n.y-a.y,s=Math.sin(a.a),c=Math.cos(a.a)
 a.dent=(dx*c-dy*s<0?'L':'R')+(dx*s+dy*c>0?'F':'B')
 if(a.hp<68)a.glass=Math.max(a.glass||0,1-a.hp/100)
 if(hp>=45&&a.hp<45){
  g.spray(n.x,n.y,'#46505c',1,.26,false,a.z+.8)
  const part=g.fx.at(-1)
  part.panel=true;part.dur=2.4;part.vx+=a.vx*.36;part.vy+=a.vy*.36
  g.spray(n.x,n.y,'#bde7fb',9,.13,false,a.z+1)
 }
}
