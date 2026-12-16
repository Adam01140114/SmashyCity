import {mix} from './region.js'

// Aligned with the terrain's 3x3 massifs, clear of the starter and expressways.
export const ridgeI=seed=>mix(seed,87,23)&1?6:-9
export function preserve(seed,i,j){
 if(j<3||j>8)return false
 const u=i-ridgeI(seed)
 return u>=0&&u<3
}
export const trailX=(row,v)=>24+(row===4?1:-1)*7*Math.sin(Math.PI*v/48)
export function alpineRoute(seed){
 const x=ridgeI(seed)*48
 return [
  ['Vineyard lane',x+72,168],['Fern trail',x+79,216],['Hidden jump',x+65,264],
  ['Cascade Falls',x+24,302],['Glacier tunnel',x+48,359],['North portal',x+48,432],
  ['East bend',x+144,432],['South bend',x+144,288],['Summit road',x+84,293],
  ['Cloudcap Peak',x+72,360]
 ].map(([name,x,y],i)=>({id:'ridge'+i,name,x,y,radius:i===9?9:12}))
}
export function foothills(seed,i,j,add,r){
 const middle=i===ridgeI(seed)+1
 if(j===3){
  if(!middle){
   const east=i===ridgeI(seed)+2
   add(east?'diner':'barn',east?31:24,19,0)
   add('farmhouse',17,34);add('tower',36,32)
   if(east){
    Object.assign(add('vehicle',22,12),{model:'lynx',dir:Math.PI,find:true})
    const sign=add('directory',33,9,0);sign.label='FARM CAFE'
    add('stall',14,14);add('lamp',39,9)
   }else{add('gable',11,17);add('stall',34,29)}
   for(let k=0;k<4;k++)add('hay',east?12:34,20+k*2.3)
  }else{
   for(const x of [11,15,19,29,33,37])for(let k=0;k<5;k++)add('shrub',x,12+k*6)
   for(const x of [20,28])add('banner',x,8)
  }
  return
 }
 for(let u=10;u<40;u+=5)for(let v=10;v<40;v+=5){
  const x=u+r()*3,y=v+r()*3
  if(middle&&j===5&&y>28||middle&&Math.abs(x-trailX(j,y))<6||!middle&&(Math.abs(y-24)<5||Math.abs(x-24)<5||j===5&&y>32))continue
  const tree=add(r()<.09?'boulder':'pine',x,y)
  if(tree.type==='pine')tree.h=7+r()*10
 }
 if(middle){
  if(j===5)add('ramp',17,24)
  for(const v of [10,15,33,38])add('coin',trailX(j,v),v)
 }else{
  add('woodpile',13,20);add('woodpile',34,28)
 }
}
export function wildGround(c,b,rect){
 if(b.vines){
  rect(9,9,30,30,'#b79c58')
  for(const x of [11,15,19,29,33,37])rect(x-1,9,2,30,'#687733')
 }
 if(!b.trail&&!b.vines)return
 for(const [width,color] of [[7,'#776342'],[6.4,'#c69f68'],[4.4,'#ad885b']]){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath()
  for(let v=0;v<=48;v++){
   const x=b.vines?24:b.trail==='grove'?v:trailX(b.j,v)
   c.lineTo(x,b.trail==='grove'?24:v)
  }
  c.stroke()
 }
}

// Nearby moving details share the street renderer's instanced boxes.
export function outdoors(s,g,b,ground){
 const X=b.x,Y=b.y,t=g.t,seed=g.seed
 const box=(...args)=>s.box(...args),z=(u,v)=>ground(seed,X+u,Y+v)
 if(b.falls){
  const top=z(24,33)+14,low=z(24,26)+.4
  for(let k=0;k<7;k++){
   const u=12+4*k,h=z(u,33)+14+2*Math.sin(2*k+seed)
   box(X+u,Y+33,h,4.15,6.3,.62,0xe6f4fe)
   for(let j=0;j<3;j++)box(X+u,Y+30,h-2-j*4,4.1,1.1+Math.sin(j+k)*.8,3.95,[0x667583,0x798891,0x485a67][(j+k)%3])
  }
  for(let k=0;k<9;k++){
   const u=20+k,hi=top+Math.sin(k*.4)*.6
   box(X+u,Y+29,(hi+low)/2,1.04,1.7,hi-low, [0x74d6e8,0xb8f4ff,0x54b9d8][k%3])
   for(let j=0;j<3;j++){
    const phase=(t*.83+j/3+k*.39)%1
    box(X+u,Y+28-phase,hi-(hi-low)*phase*phase,.55,.54,1+phase,0xecffff)
   }
   for(let j=0;j<6;j++){
    const v=27-j*1.25
    box(X+u,Y+v,z(u,v)+.1,1.12,1.5,.45,j<2?0x98e9f5:0x48a7c2)
   }
   const p=(t*1.6+k*.37)%1
   box(X+u,Y+27-p*3,z(u,27)+.6+Math.sin(p*3.14)*1.6,.8,.74,.62,0xfaffff)
  }
  for(let k=0;k<14;k++){
   const u=17+k,v=20+Math.sin(k)*1.2
   box(X+u,Y+v,z(u,v)+.25,1.2,1.3,.6+k%3*.28,k%2?0x62767d:0x8b9b9c)
  }
 }
 if(b.vines){
  for(const u of [11,15,19,29,33,37]){
   for(const v of [10,24,38])box(X+u,Y+v,z(u,v)+.85,.17,.17,1.7,0x754933)
   for(let k=0;k<9;k++){
    const v=12+k*3,h=z(u,v)
    box(X+u,Y+v,h+1,.94,3.18,.78,k%2?0x659139:0x80a440)
    box(X+u+(u<24?.51:-.51),Y+v,h+.84,.23,.32,.37,0x61385f)
   }
  }
 }
 if(b.trail==='grove'){
  // Deer bound along a clearing, away from a nearby car.
  for(let k=0;k<2;k++){
   const phase=t*.43+b.i+k*.37,u=24+11*Math.sin(phase),dir=Math.cos(phase)>0?1:-1
   const v=23+k*2.3+Math.tanh(Y+24-g.p.y)*Math.max(0,2-Math.hypot(g.p.x-X-u,g.p.y-Y-24)*.1)
   const h=z(u,v)+Math.abs(Math.sin(phase*9))*.13
   const part=(a,b,c,w,l,d,col)=>box(X+u+dir*a,Y+v+b,h+c,w,l,d,col)
   part(0,0,.91,1.34,.48,.61,0xb47644)
   part(-.68,0,1.04,.22,.28,.28,0xf7e5c5)
   part(.57,0,1.27,.35,.36,.68,0x955631)
   part(.77,0,1.61,.58,.36,.32,0xbf8452)
   for(const side of [-1,1]){
    part(.59,side*.15,1.85,.14,.11,.27,0x804624)
    for(const leg of [-1,1])part(leg*(.46+side*Math.sin(phase*9)*.19),side*.16,.36,.13,.13,.72,0x573c30)
   }
  }
 }
 if(b.mtn?.summit||b.vines){
  for(let k=0;k<5;k++){
   const a=t*.31+k*.32,u=24+Math.cos(a)*(22+k),v=24+Math.sin(a)*(22+k)
   for(const d of [-1,1])box(X+u+d*.46,Y+v,z(24,24)+18+k*.45+d*Math.sin(6*t+k)*.08,.91,.24,.14,0x344358,d*.38)
  }
 }
}
