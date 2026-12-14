import {smooth,clamp} from '../drive.js'
export {smooth,clamp}
export const step=1/120, tau=Math.PI*2, distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const types={
sport:['Comet',2.18,4.5,1.3,39,13,22,2.7,9,.25,1,'#ff5418','Top speed'],
mini:['Pip',1.95,3.35,.86,32,14,25,3.35,11,.37,.82,'#ffdf32','Agile'],
pickup:['Badger',2.34,4.86,2.2,33,10.2,18,2.25,8,.92,1.36,'#15b587','Off-road'],
sedan:['Cruiser',2.14,4.49,1.47,35,11.9,20,2.45,9,.51,1.02,'#31a5ee','Balanced'],
van:['Boxcar',2.48,5.41,2.8,28,9,15,1.92,7.4,.6,1.56,'#ffba30','Heavy'],
truck:['Bigfoot',2.68,4.96,3.26,29,10,16,2.06,6.7,1,1.7,'#ad6bf1','Tough'],
patrol:['Patrol',2.17,4.61,1.48,35,12.5,21,2.6,9,.44,1,'#243248','sedan'],
ranger:['Ranger',2.38,4.94,2.3,34,11.6,18,2.34,8,.96,1.27,'#244063','suv'],
chase:['Interceptor',2.15,4.56,1.36,42,14,23,2.75,10,.16,1,'#193665','sport'],
armor:['Sentinel',2.54,5.54,3.32,30,9.6,17,2,8,.8,1.8,'#465573','van'],
titan:['Titan',2.78,5.22,3.92,31,11.5,16,2.17,7.5,.99,1.68,'#354564','truck'],
disco:['Disco',1.91,3.4,.9,40,15,23,3.35,11,.68,1,'#db3ec6','mini']}
export const garage=Object.keys(types).slice(0,6), units=Object.keys(types).slice(6), autos={}
for(let [id,[name,w,l,mass,speed,accel,brake,yaw,grip,offroad,armor,paint,label]] of Object.entries(types))
  autos[id]={name,w,l,mass,speed,accel,brake,yaw,grip,offroad,armor,paint,label,kind:garage.includes(id)?id:label}
export function car(id,who,model,x,y,a=0,v=0,paint){
 const p=autos[model],r=p.w*.49
 return {id,who,model,p,x,y,a,v,r,ext:p.l*.5-r,paint:paint||p.paint,vx:v*Math.sin(a),vy:v*Math.cos(a),z:0,vz:0,
 forward:v,gas:0,brake:0,steer:0,omega:0,spin:0,lean:0,pitch:0,drift:0,hp:100,hit:0,flip:0,wet:0,air:0,
 stuck:0,reverse:0,think:0,age:0,nextJump:0,ctrl:{turn:0,gas:0,brake:0},state:'Driving'}
}
export const traction={road:1,bridge:1,stone:.93,grass:.63,gravel:.76,sand:.5,mud:.41,water:.27}
export function move(a,cmd,ground,h=step){
 a.age+=h;a.hit=Math.max(0,a.hit-h)
 let {p}=a,s=Math.sin(a.a),c=Math.cos(a.a),f=a.vx*s+a.vy*c,l=a.vx*c-a.vy*s
 const flat=a.z<.04,grip=traction[ground],k=grip+(1-grip)*p.offroad*.72
 a.surface=ground
 if(a.hp<=0||a.flip>0)cmd={turn:0,gas:0,brake:1,lock:true}
 const hb=cmd.hand&&flat&&Math.abs(f)>2
 a.steer=smooth(a.steer,cmd.turn,h*(cmd.turn?13:18))
 a.gas=smooth(a.gas,cmd.brake>0?0:cmd.gas,h*13);a.brake=smooth(a.brake,cmd.brake,h*20)
 let acc=0
 if(flat){
  if(cmd.brake>.02){
   if(f>.28||cmd.lock)acc=-Math.sign(f)*Math.min(Math.abs(f)/h,p.brake*cmd.brake)
   else acc=-p.accel*.75*cmd.brake*clamp(1+f/11,0,1)
  }else if(a.gas>.015)acc=a.gas*(f<-.25?p.brake:p.accel*(1-(f/p.speed)**2))
  if(hb)acc=acc*.51-Math.sign(f)*5
  const drag=.56+.00165*f*f+(1-k)*Math.abs(f)*.65
  f+=acc*h*k;f-=Math.sign(f)*Math.min(Math.abs(f),drag*h)
  const aim=a.steer*p.yaw*Math.sign(f)*clamp(Math.abs(f)/5,0,1)*(1-.51*clamp(Math.abs(f)/39,0,1))*(hb?1.59:1)*(.82+.18*k)
  a.omega=smooth(a.omega,aim,h*(hb?8:11))
  const d=(a.omega+a.spin)*h,f0=f
  a.a+=d
  f=f*Math.cos(d)+l*Math.sin(d);l=l*Math.cos(d)-f0*Math.sin(d)
  l*=Math.exp(-p.grip*k*(hb?.185:1)*h)
  a.drift=smooth(a.drift,Math.abs(l),h*12);a.spin*=Math.exp(-4*h)
  s=Math.sin(a.a);c=Math.cos(a.a)
  a.vx=f*s+l*c;a.vy=f*c-l*s
 }else{a.a+=h*(a.omega+a.spin);a.omega*=Math.exp(-h*1.36);a.spin*=Math.exp(-h*1.2)}
 a.v=Math.hypot(a.vx,a.vy)
 if(a.v>46){a.vx*=46/a.v;a.vy*=46/a.v;a.v=46}
 a.forward=f;a.lean=smooth(a.lean,clamp(-a.omega*f*.0026,-.15,.15),h*7)
 a.pitch=smooth(a.pitch,clamp(acc*.0048,-.12,.09),h*8)
 a.x+=a.vx*h;a.y+=a.vy*h;a.vz-=18*h;a.z+=a.vz*h
 if(a.flip>0&&(a.flip+=h*6.8)>=tau)a.flip=0
 if(a.z<=0){a.z=a.vz=0;let t=a.air;a.air=0;return t>.1?t:0}
 a.air+=h;return 0
}
// Three overlapping discs per body, resolved against vehicles or solid footprints.
export function resolve(a,b){
 const dyn=!!b.p,s=Math.sin(a.a)*a.ext,c=Math.cos(a.a)*a.ext,r=a.r+(dyn?b.r:0)
 let depth=0,nx,ny,px,py
 for(let i=-1;i<=1;i++){
  let x=a.x+s*i-b.x,y=a.y+c*i-b.y
  for(let j=dyn?-1:0;j<=(dyn?1:0);j++){
   let dx=x-(dyn?Math.sin(b.a)*b.ext*j:clamp(x,-b.w/2,b.w/2)),dy=y-(dyn?Math.cos(b.a)*b.ext*j:clamp(y,-b.l/2,b.l/2))
   let len=Math.hypot(dx,dy),d=r-len
   if(len<.00001){
    if(dyn||b.w*.5-Math.abs(x)<b.l*.5-Math.abs(y)){dx=Math.sign(x)||1;dy=0;if(!dyn)d+=b.w*.5-Math.abs(x)}
    else{dy=Math.sign(y)||1;dx=0;d+=b.l*.5-Math.abs(y)}
    len=1
   }
   if(d>depth){depth=d;nx=dx/len;ny=dy/len;px=x+b.x-a.r*nx;py=y+b.y-a.r*ny}
  }
 }
 if(!depth)return
 const speed=Math.max(0,-((a.vx-(b.vx||0))*nx+(a.vy-(b.vy||0))*ny))
 return {speed,nx,ny,x:px,y:py,depth}
}
export function impulse(a,b,n,mass=b.p?.mass||Infinity,smash=false){
 const k=1/(1/a.p.mass+1/mass),j=n.speed*1.23*k
 function apply(v,sign){
  let x=n.nx*sign,y=n.ny*sign,m=v.p.mass
  if(!smash){v.x+=x*n.depth*k/m;v.y+=y*n.depth*k/m}
  v.vx+=j*x/m;v.vy+=j*y/m
  v.spin=clamp(v.spin+((n.y-v.y)*x-(n.x-v.x)*y)*j*.079/m,-3.4,3.4)
  if(j/m*Math.abs(x*Math.cos(v.a)-y*Math.sin(v.a))>24&&v.z===0&&!v.flip){v.flip=.001;v.z=.07;v.vz=6.6}
 }
 apply(a,1);if(b.p)apply(b,-1)
 return j
}
