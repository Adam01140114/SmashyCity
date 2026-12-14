import {step,move,resolve,impulse,car,rng,units,clamp,smooth,distance} from './physics.js'
import {World} from './world.js'
import {Traffic,levels,pace,costs,budget,caps,gate} from './traffic.js'
const materials={wood:[.18,14,'#cb844f'],plastic:[.045,4,'#ff7825'],metal:[.65,58,'#8197ae'],glass:[.17,8,'#acf7ff'],leaves:[.067,6,'#78b743'],stone:[Infinity,Infinity,'#ddd4bc']}
export class Getaway{
 constructor(emit=()=>{},opts={}){this.emit=emit;this.reset(opts)}
 reset({mode='Classic',model='sport',seed=413,density=1}={}){
  Object.assign(this,{seed,mode,model,density,t:0,s:0,peak:0,score:0,coins:0,smashed:0,jumps:0,near:0,level:mode==='Cruise'?0:1,
   heat:0,pressure:0,capture:0,shake:0,freeze:false,spawn:4,event:8,round:0,barrier:null,chopper:null,breath:0,used:0,end:'',lastLevel:0,
   chain:0,combo:1,gear:1,rpm:2400,shift:0,fx:[],loose:[],tracks:[],hits:new Map,contacts:0,interval:0,transitions:[],region:'Bluewater Bay'})
  this.world=new World(seed);this.p=car(0,'player',model,2.72,-12,0,11)
  this.cars=[this.p];this.traffic=new Traffic(this);this.random=rng(seed+259);this.decoration=rng(seed+411)
 }
 award(points,label){
  this.combo=this.chain>0?Math.min(5,this.combo+.25):1;this.chain=3.5
  const value=Math.round(points*this.combo);this.score+=value
  if(this.level&&!this.freeze)this.heat+=.37
  this.emit('award',{value,label})
 }
 escalate(value){
  if(!this.level)return
  this.heat=value
  const previous=this.level
  while(this.level<6&&value>=levels[this.level+1]){
   this.level++;this.score+=this.level*100;this.lastLevel=this.t;this.transitions.push([this.t,this.level])
  }
  if(this.level!==previous){this.spawn=Math.min(this.spawn,.65);this.emit('level')}
 }
 pursuit(h){
  if(!this.level)return
  const p=this.p
  if(!this.freeze)this.escalate(this.heat+h*pace[this.mode]*(1+p.v*.008))
  const cops=this.traffic.cops,n=this.level,r=this.random
  let near=0,close=0;this.used=0
  for(const a of cops){const d=distance(p,a);if(d<16)near++;if(d<5.6)close++;this.used+=costs[units.indexOf(a.model)]}
  this.pressure=smooth(this.pressure,clamp(near*.115+close*.23+p.hit*.75+(p.hp<25?.14:0),0,1),h*1.7)
  this.breath-=h;this.spawn-=h;this.event-=h
  if(this.pressure>.77&&this.breath<=0)this.breath=4.6
  if(this.breath<=0&&this.spawn<=0&&near<6&&cops.length<caps[n]){
   this.spawn=[0,3.1,2.6,2,1.65,1.36,1.22][n]
   const options=units.slice(0,n).filter((k,i)=>costs[i]+this.used<=budget[n]&&cops.filter(a=>a.model===k).length<(i>=4?1:4))
   let k=options.includes(units[n-1])&&!cops.some(a=>a.model===units[n-1])?units[n-1]:options[~~(r()*options.length)]
   if(k&&this.traffic.spawn(k))this.used+=costs[units.indexOf(k)]
  }
  if(this.event<=0&&this.breath<=0)this.event=gate(this)?19+r()*12:1.5
  if(this.barrier){
   let {parts,tile,at}=this.barrier
   if(parts.every(o=>o.gone)||this.t-at>12&&distance(parts[0],p)>63){
    for(let o of parts){this.world.place(o,true);tile.items.splice(tile.items.indexOf(o),1)}
    this.barrier=null
   }
  }
  if(n>=4){
   let a=this.chopper??={x:p.x-42,y:p.y+22,tx:p.x,ty:p.y,radio:0}
   a.x=smooth(a.x,p.x-9+10*Math.cos(this.t*.6),h*2.9);a.y=smooth(a.y,p.y+9*Math.sin(this.t*.6),h*2.9)
   if((a.radio-=h)<=0){a.radio=1.1;a.tx=p.x;a.ty=p.y}
  }
  const pinned=close&&p.v<3.2&&p.z<.05&&this.t>3.5
  this.capture=clamp(this.capture+(pinned?h*(close>1?.48:.35):-h*.86),0,1)
 }
 spray(x,y,col,count,size=.2,smoke=false){
  const r=this.decoration
  for(let i=0;i<count;i++){
   if(this.fx.length>=196)this.fx.shift()
   const s=smoke?1:13
   this.fx.push({x,y,z:.37,col,size,smoke,age:0,dur:.45+r()*.87,vx:(r()-.5)*s,vy:(r()-.5)*s,vz:1+r()*(smoke?1.7:6)})
  }
 }
 damage(a,v,n){
  if(v<7.25||a.hit>0||a.hp<=0)return
  let force=(v-6.3)/a.p.armor*(a===this.p?.87:2.04);a.hit=.39
  let hp=a.hp;a.hp=Math.max(0,hp-force)
  this.spray(n.x,n.y,'#ffcb3c',Math.min(14,Math.ceil(force*.8)))
  if(hp>=55&&a.hp<55||!a.hp)this.spray(n.x,n.y,a.paint,6,.48)
  if(a===this.p){this.shake=clamp(force*.042,.1,.82);this.emit('hit',{force:this.shake})}
  if(!a.hp&&a.who==='police'&&distance(a,this.p)<12)this.award(175,'Wipeout')
 }
 collide(a,o){
  const n=resolve(a,o)
  if(!n)return
  const key=a.id+'|'+o.id,fresh=(this.hits.get(key)||0)<=this.t&&n.speed>.55
  if(fresh){this.contacts++;this.hits.set(key,this.t+.23)}
  if(!o.p&&fresh&&o.mat!=='stone'&&n.speed>1.3){
   const [mass,max,tint]=materials[o.mat],hp=(o.hp??max)-n.speed*Math.min(3,a.p.mass*1.36)
   if(hp<=0||o.mobile){
    const j=impulse(a,o,n,mass,true)
    this.world.break(o)
    if(o.mobile&&this.loose.length<36)this.loose.push({...o,base:o,hp,z:0,age:0,vx:-n.nx*j/mass,vy:-n.ny*j/mass,vz:Math.min(5,n.speed*.29)})
    this.spray(o.x,o.y,tint,10,.26)
    if(a===this.p){this.smashed++;this.award(15+Math.round(n.speed),this.smashed%3?'Smash':'Smash streak');this.emit('break');this.damage(a,j/a.p.mass,n)}
    return
   }
   this.world.update(o,{hp})
  }
  const j=impulse(a,o,n)
  if(fresh){
   this.damage(a,j/a.p.mass,n)
   if(o.p){
    this.damage(o,j/o.p.mass,n);o.collision=this.t
    if(a===this.p&&n.speed>13)this.award(o.who==='police'?85:30,o.who==='police'?'Shunt':'Fender bender')
   }
  }
 }
 animate(h){
  for(const list of [this.fx,this.loose])for(let i=list.length-1;i>=0;i--){
   let o=list[i];o.age+=h;o.x+=o.vx*h;o.y+=o.vy*h;o.z+=o.vz*h
   if(!o.smoke){o.vz-=18*h;if(o.z<0){o.z=0;o.vz*=-.35}}
   if(o.base){
    o.vx*=1-h*2.8;o.vy*=1-h*2.8
    if(o.age<.6&&Math.hypot(o.vx,o.vy)>7)for(let b of this.world.near(o.x,o.y,2)){
     if(!b.block||Math.abs(o.x-b.x)>b.w/2+.3||Math.abs(o.y-b.y)>b.l/2+.3)continue
     if(materials[b.mat][1]<Math.hypot(o.vx,o.vy)*materials[o.mat][0]){
      this.world.break(b);this.spray(b.x,b.y,materials[b.mat][2],8)
      if(distance(o,this.p)<17){this.smashed++;this.award(20,'Chain reaction')}
     }
     o.vx*=-.24;o.vy*=-.24;break
    }
    if(o.age>1.7&&o.hp>0&&o.mat==='metal'&&this.world.surface(o.x,o.y)!=='water'&&!this.world.near(o.x,o.y,3).some(b=>b.block&&Math.abs(b.x-o.x)<(b.w+o.w)/2&&Math.abs(b.y-o.y)<(b.l+o.l)/2)){
     this.world.update(o.base,{gone:false,x:o.x,y:o.y,hp:o.hp});this.world.place(o.base)
    }
   }
   if(o.age>(o.dur||1.7))list.splice(i,1)
  }
  if((this.interval-=h)<=0){
   this.interval=.05
   for(let [key,t] of this.hits)if(t<this.t)this.hits.delete(key)
   for(let a of this.cars)if(distance(this.p,a)<50){
    if(!a.z&&a.v>4&&a.drift>2.6){
     this.tracks.push({x:a.x,y:a.y,a:a.a,t:this.t,w:a.p.w*.41,l:a.v*.06})
     if(this.tracks.length>260)this.tracks.shift()
    }
    if(a.hp<41||a.drift>4||a.v>7&&['grass','sand','water','mud'].includes(a.surface))
     this.spray(a.x,a.y,a.hp<41?'#626478':a.surface==='water'?'#bffaff':'#f2dfbf',1,.38,true)
   }
   while(this.tracks.length&&this.t-this.tracks[0].t>5)this.tracks.shift()
  }
 }
 step(cmd,h=step){
  if(this.end)return
  let p=this.p,w=this.world
  this.t+=h;this.shake*=Math.exp(-h*6);this.chain-=h
  if(this.chain<=0)this.combo=1
  w.stream(p.x,p.y);this.region=w.at(p.x,p.y).zone
  this.traffic.step(h);p.ctrl=cmd
  for(let a of this.cars){
   let land=move(a,a.ctrl,w.surface(a.x,a.y),h)
   if(land&&a===p){this.jumps++;this.award(Math.round(land*215),'Big air');this.shake=.16;this.emit('hit',{force:.19})}
   if(!a.z&&a.surface==='water'){a.wet+=h;a.vx*=1-1.6*h;a.vy*=1-1.6*h}
   else a.wet=Math.max(0,a.wet-h*3)
   if(a!==p&&a.wet>1)a.hp=0
   for(let o of w.near(a.x,a.y,3.7)){
    if(o.block){if(a.z<o.h&&Math.abs(o.x-a.x)<o.w/2+3.4&&Math.abs(o.y-a.y)<o.l/2+3.4)this.collide(a,o);continue}
    if(Math.abs(a.x-o.x)>o.w/2+a.r||Math.abs(a.y-o.y)>o.l/2+a.r)continue
    if(o.type==='ramp'&&!a.z&&a.age>a.nextJump&&Math.abs(a.x-o.x)<2.1&&Math.abs(a.y-o.y)<1.2&&Math.abs(a.vy)>7){
     a.vz=clamp(4.6+Math.abs(a.vy)*.17,5.7,10.2);a.z=.17;a.nextJump=a.age+1.3
     if(a===p)this.emit('jump')
    }else if(a===p&&a.z<1.9&&o.type==='coin'){
     w.break(o);this.coins++;this.score+=50;this.spray(o.x,o.y,'#ffdc29',7,.14);this.emit('coin')
    }else if(a===p&&a.z<2&&o.type==='repair'&&p.hp<99){
     w.break(o);p.hp=Math.min(100,p.hp+36);this.award(50,'Repaired');this.emit('repair')
    }
   }
  }
  for(let i=0;i<this.cars.length;i++)for(let k=i+1;k<this.cars.length;k++){
   const a=this.cars[i],b=this.cars[k]
   if(Math.abs(a.x-b.x)>5.65||Math.abs(a.y-b.y)>5.65||Math.abs(a.z-b.z)>1.42)continue
   this.collide(a,b)
   if(a===p&&b.who==='traffic'&&!b.passed&&!b.collision&&!p.hit&&p.v>14){
    const d=distance(a,b)
    if(d<3.74)b.near=this.t
    else if(b.near&&this.t-b.near<.34){b.passed=true;this.near++;this.award(75,'Close pass');this.emit('flyby',{v:p.v,dx:b.x-p.x,gap:1,close:true})}
   }
  }
  this.animate(h);this.pursuit(h)
  this.s+=p.v*h;this.peak=Math.max(this.peak,p.v);this.score+=h*(p.v*.64+(this.level?1.3:0))
  this.shift-=h
  let gear=clamp(1+Math.floor(p.v/8),1,5)
  if(this.gear!==gear&&this.shift<0){this.gear=gear;this.shift=.16;this.emit('shift',{up:true})}
  this.rpm=smooth(this.rpm,clamp(1120+Math.abs(p.forward)*140+p.v%8*270+p.gas*360,850,8700),h*12)
  if(!p.hp)this.end='Wrecked'
  else if(p.wet>1.12)this.end='Splashdown'
  else if(this.capture>=1)this.end='Busted'
 }
}
