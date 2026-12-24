import * as heights from './hills.js'
import {hours} from './shops.js'
import {parkedModel,streetProp} from './curb.js'
import {discoveryProp} from './discovery.js'
import * as northCoast from './scenic.js'
import {landmark} from './wilds.js'
import {vergeModel} from './verge.js'
import {railModel} from './rail.js'
import {canalModel} from './canal.js'
import {treesModel} from './models-trees.js'
import {rockModel} from './models-rock.js'
import {plantingModel} from './models-planting.js'
import {streetlightsModel} from './models-streetlights.js'
import {signsModel} from './models-signs.js'
import {streetfurnitureModel} from './models-streetfurniture.js'
import {barriersModel} from './models-barriers.js'
import {homesModel} from './models-homes.js'
import {shopsModel} from './models-shops.js'
import {towersModel} from './models-towers.js'
import {industrialModel} from './models-industrial.js'
import {spansModel} from './models-spans.js'
import {pickupsModel} from './models-pickups.js'
import {cargoModel} from './models-cargo.js'
import {campModel} from './models-camp.js'
import {sweetsModel} from './models-sweets.js'
import {tulipsModel} from './tulips.js'
import {lavaBankModel} from './lavabank.js'
import {riversideModel} from './riverside.js'
import {iceFishingModel} from './icefishing.js'
import {chocolateModel} from './chocolate.js'
import {obsidianModel} from './obsidian.js'
import {lamps} from './motorists.js'
import {display,furnishing} from './civic.js'
export const U=Math.cos(.575),V=Math.sin(.575),ink='#1b2840',white='#fffce9',red='#fb493d',glass='#2c5473'
const shades=new Map
function shade(col,k){
 if(!shades.has(col+k)){
  let n=parseInt(col.slice(1),16)
  shades.set(col+k,'#'+[16,8,0].map(i=>Math.floor((n>>i&255)*k+(i?3:10)).toString(16).padStart(2,'0')).join(''))
 }
 return shades.get(col+k)
}
export const big=['house','shop','diner','office','depot','barn']
// a police car's lights flash while it's driven - by the police, or by you after you steal it (a.cop: it was
// built a police car, whoever has it now); parked and empty, they're off
// (and a police helicopter's - city/air.js - while it flies)
export const siren=(a,hp=0)=>a.hp>hp&&(a.who==='police'||a.who==='air'||a.who==='sea'||!!a.cop&&a.who==='player'&&!a.parked)
export class Model{
 constructor(c,k=.666){this.c=c;this.k=k;this.lift=Math.sqrt(1-k*k);this.pose(0)}
 pose(a,pitch=0,lean=0){
  this.u=U*Math.cos(a)-V*Math.sin(a);this.v=V*Math.cos(a)+U*Math.sin(a)
  this.ax=this.v*this.k+lean;this.ay=-this.u*this.k-pitch
 }
 poly(color,...pts){
  let c=this.c;c.fillStyle=color;c.beginPath()
  for(let i=0;i<pts.length;i+=3){
   let x=pts[i],y=pts[i+1],z=pts[i+2]
   c.lineTo(x*this.u+y*this.v,x*this.ax+y*this.ay-z*this.lift)
  }
  c.closePath();c.fill()
 }
 line(col,w,x,y,z,a,b,d){
  let c=this.c;c.strokeStyle=col;c.lineWidth=w;c.beginPath()
  c.moveTo(x*this.u+y*this.v,x*this.ax+y*this.ay-z*this.lift)
  c.lineTo(a*this.u+b*this.v,a*this.ax+b*this.ay-d*this.lift);c.stroke()
 }
 box(x,y,z,w,l,h,col){
  const c=this.c,u=this.u,v=this.v,ax=this.ax,ay=this.ay
  const xx=u*x+v*y,yy=ax*x+ay*y-this.lift*z,wx=u*w*.5,wy=ax*w*.5,lx=v*l*.5,ly=ay*l*.5,hz=this.lift*h
  const a=xx-wx-lx,b=yy-wy-ly,d=xx+wx-lx,e=yy+wy-ly,f=xx+wx+lx,g=yy+wy+ly,i=xx-wx+lx,j=yy-wy+ly
  if(h>.002){
   const face=(m,n,r,s,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(m,n);c.lineTo(r,s);c.lineTo(r,s-hz);c.lineTo(m,n-hz);c.closePath();c.fill()}
   const xc=shade(col,.66),yc=shade(col,.84)
   if(v>0)face(d,e,f,g,xc);else face(a,b,i,j,xc)
   if(u>0)face(a,b,d,e,yc);else face(i,j,f,g,yc)
  }
  c.fillStyle=col;c.beginPath();c.moveTo(a,b-hz);c.lineTo(d,e-hz);c.lineTo(f,g-hz);c.lineTo(i,j-hz);c.closePath();c.fill()
 }
 // a stack of cash (what you pick up): three bundles of notes, each with its paper band, a little askew
 cash(z=0){
  const B=this.box.bind(this)
  for(let k=0;k<3;k++){
   const x=[0,.07,-.05][k],y=[0,-.06,.05][k],zz=z+k*.25
   B(x,y,zz,1.46,.74,.24,k%2?'#3b9a4c':'#4cb85e')
   B(x,y,zz,.3,.77,.245,'#efe5bd')
  }
  for(const j of [-1,1])B(-.05+j*.44,.05,z+.745,.26,.4,.012,'#2f7d3d')
 }
 // a repair kit: a red case, white crosses on its top and its sides, a dark handle on top
 medkit(z=0){
  const B=this.box.bind(this),W='#ffffff'
  B(0,0,z,1.59,1.35,.95,'#ee4341');B(0,0,z+.44,1.62,1.38,.07,'#c9302e')
  B(0,0,z+.95,.86,.295,.04,W);B(0,0,z+.95,.295,.85,.04,W)
  for(const s of [-1,1]){B(0,s*.69,z+.2,.6,.03,.2,W);B(0,s*.69,z+.11,.2,.03,.58,W);B(s*.81,0,z+.2,.03,.5,.2,W);B(s*.81,0,z+.11,.03,.2,.58,W)}
  for(const s of [-1,1])B(s*.32,0,z+.95,.1,.14,.2,'#3a2b2b');B(0,0,z+1.12,.74,.14,.08,'#3a2b2b')
 }
 text(txt,x,y,z,size,col,width,flat=false){
  const c=this.c,r=size/60;c.save()
  c.transform(this.u*r,this.ax*r,flat?-this.v*r:0,(flat?-this.ay:this.lift)*r,this.u*x+this.v*y,this.ax*x+this.ay*y-z*this.lift)
  c.fillStyle=col;c.font='700 60px Mont,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,0,width/r);c.restore()
 }
 // where a car's glass is (the same numbers as auto's cabin): for the cracks, here and in city/third.js
 static glass(a){
  const {w,l,kind}=a.p,tall=kind==='van',pickup=kind==='pickup'||kind==='truck',sport=kind==='sport'
  const r=kind==='truck'?.61:tall?.48:.42,top=r-.16+(tall?1.05:pickup||kind==='suv'?.93:sport?.69:.79),cab=tall?1.23:pickup?.82:sport?.59:.73
  const length=l*(tall?.898:pickup?.41:kind==='suv'?.726:sport?.51:.59),cy=l*(tall?-.025:pickup?.18:sport?-.046:-.025)
  return {w:w*.93,top,cab,front:cy+length/2,back:cy-length/2,cy,length}
 }
 auto(a,t,detail=true){
  const cls=a.p.cls
  if(cls==='ufo')return this.ufo(a,t)
  if(a.p.kind==='tank')return this.tank(a,t)
  if(cls==='bike')return this.moto(a,t,detail)
  if(a.p.kind==='jetski')return this.jetski(a,t)
  if(cls==='boat')return this.boat(a,t)
  if(cls==='heli')return this.heli(a,t)
  if(cls==='plane')return this.plane(a,t)
  this.pose(a.a,a.pitch*.77+(a.z?a.vz*.014:0),a.lean*.72+(a.roll||0))
  let B=this.box.bind(this),{w,l,kind}=a.p,tall=kind==='van',pickup=kind==='pickup'||kind==='truck',sport=kind==='sport',cop=a.cop||a.who==='police'
  const col=a.hp<=0?'#514854':a.hp<28?shade(a.paint,.72):a.paint
  const side=this.v>=0?1:-1,back=this.u>=0?-1:1,r=kind==='truck'?.61:tall?.48:.42
  const base=r-.16,top=base+(tall?1.05:pickup||kind==='suv'?.93:sport?.69:.79),cab=tall?1.23:pickup?.82:sport?.59:.73
  const length=l*(tall?.898:pickup?.41:kind==='suv'?.726:sport?.51:.59),cy=l*(tall?-.025:pickup?.18:sport?-.046:-.025)
  const wheel=(j,n)=>{
   const corner=(n<0?'L':'R')+(j>0?'F':'B')
   if(a.splitWheels||a.lostWheel===corner)return
   const height=a.flat===corner?.63:1
   let y=j*l*.322
   B(n*w*.465,y,0,.385,r*2,r*1.89*height,'#242335')
   B(n*w*.568,y,r*.35*height,.06,r*1.27,r*1.16*height,a.trim?.hub||'#9096a3')
   B(n*w*.585,y,r*.58*height,.044,r*.78,r*.69*height,ink)
   if(detail)this.line(white,.05,n*w*.606,y,r*.9,n*w*.606,y+Math.cos(a.age*a.forward)*r*.49,r*.9+Math.sin(a.age*a.forward)*r*.49)
  }
  for(let j of [-1,1])wheel(j,-side)
  B(0,0,base-.12,w*.94,l*.994,.34,ink);B(0,0,base+.153,w,l,top-base-.15,col)
  if(cop){B(side*w*.501,0,base+.19,.04,l*.41,top-base-.19,white);B(side*w*.516,0,base+.33,.04,.42,.32,'#e9b545')}
  for(let j of [-1,1])wheel(j,side)
  if(pickup){B(0,-l*.284,top,w*.83,l*.383,.071,ink);for(let i=-2;i<=2;i++)B(i*.34,-l*.284,top+.076,.18,l*.33,.052,'#44516a')}
  const roof=cop&&a.model!=='disco'?white:col
  if(a.lostDoor){
   B(0,cy,top,w*.76,length*.89,cab*.72,'#182534')
   for(const side of [-1,1])for(const end of [-1,1])
    B(side*w*.43,cy+end*length*.46,top,.09,.1,cab,'#344352')
  }else B(0,cy,top,w*.93,length,cab,a.glass>.3?'#6f93ab':glass)
  if(a.glass>0){
   // the cracks: lines out from where the shots went in, more of them the more it's been hit
   const f=cy+length*.5+.02,n=2+Math.round(a.glass*5),zc=top+cab*.5
   for(let k=0;k<n;k++){const ang=k*2.4+(parseInt(a.id)||0),rr=.25+(k%3)*.12;this.line('#eef9ff',.045,Math.cos(ang)*.12,f,zc,Math.cos(ang)*w*rr*1.4,f,zc+Math.sin(ang)*cab*rr*1.5)}
  }
  // THE TANKER. It shares the car model - the same wheels, lights and damage - and adds the thing that
  // makes it one: a barrel behind the cab, strapped down, with a hazard stripe and a tap at the back.
  // Drawn here rather than as a model of its own so it inherits every bit of behaviour the cars have,
  // including looking wrecked when it is.
  if(a.p.tanker){
   const tz=base+.52, tl=l*.52, ty=cy-l*.12
   B(0,ty,tz,w*.86,tl,.86,'#dfdbd0')
   B(0,ty,tz+.86,w*.7,tl*.98,.3,'#cfcac0')
   B(0,ty,tz-.3,w*.7,tl*.98,.3,'#cfcac0')
   for(const j of [-.3,.1,.5])B(0,ty+tl*j,tz+.9,w*.9,.1,.1,'#7d7a74')
   B(0,ty,tz+.42,w*.88,tl*.99,.16,'#d8452c')
   B(0,ty-tl*.52,tz+.1,w*.52,.12,.5,'#b8362a')
   B(0,ty+tl*.3,tz+1.16,.26,.26,.12,'#9a968e')
   B(0,ty-tl*.5,base+.06,.2,.3,.2,'#6c6962')
  }
  if(tall){B(0,cy-l*.13,top,w*.95,length*.72,cab,roof)}
  B(0,cy,top+cab,w*.95,length,.133,roof)
  if(!tall)for(let j of [-1,1])B(side*w*.465,cy+j*length*.47,top,.068,.125,cab,roof)
  if(!pickup&&!sport&&!tall)B(side*w*.47,cy,top,.078,.11,cab,ink)
  if(cop&&a.hp>20){
   const z=top+cab+.15
   B(0,cy+.27,z,w*.78,.39,.13,ink)
   for(let j of [-1,1])B(j*w*.193,cy+.27,z+.105,w*.36,.356,.2,j>0?'#2387ff':'#ff2338')
   if(detail)this.text(String(10+(a.id*17)%89),0,cy-.42,z+.01,.54,ink,w*.61,true)
  }else if(sport){
   if(!a.trim?.livery)for(let j of [-1,1]){
    for(let end of [-1,1]){
     let bound=cy+end*length*.5
     B(j*.265,(end*l*.5+bound)*.5,top+.01,.335,Math.abs(end*l*.5-bound)-.05,.023,white)
    }
    B(j*.265,cy,top+cab+.14,.335,length-.034,.028,white)
   }
   if(a.hp>46){B(0,-l*.43,top+.1,1.48,.17,.14,ink);B(0,-l*.434,top+.24,w*1.02,.27,.11,ink)}
  }else if(!pickup&&!tall)B(0,cy,top+cab+.139,w*.63,length*.45,.044,'#406281')
  // the car shop's cars (physics.js): their own touches
  const roofZ=top+cab+.15
  if(a.model==='summit'||a.model==='estate'||a.model==='tidal'){
   for(const side of [-1,1])B(side*w*.31,cy,roofZ,.09,length*.8,.13,ink)
   if(a.model==='tidal'){
    B(0,cy,roofZ+.14,.68,3.74,.14,'#ffeac0')
    B(0,cy,roofZ+.29,.14,3.55,.025,'#ee5e36')
    for(const side of [-1,1])B(side*w*.51,0,top-.29,.05,l*.93,.17,'#fff4cd')
   }else if(a.model==='estate')B(0,cy,roofZ+.14,w*.56,2.35,.32,'#e8eff9')
   else for(let j=-2;j<=2;j++)B(j*.34,cy+1.28,roofZ+.12,.27,.18,.24,'#ffe992')
  }
  if(a.model==='finch'){
   B(0,cy,roofZ,.85,length,.055,'#faf6d9')
   for(let i=-1;i<=1;i++)B(i*.37,l*.5,base+.34,.3,.16,.28,'#fff1aa')
   for(const s of [-1,1])B(s*w*.51,0,base+.14,.07,l*.73,.17,'#213b50')
   B(0,cy-length*.51,roofZ,w*.89,.32,.09,ink)
  }
  if(a.model==='dune'){
   for(const s of [-1,1]){
    B(s*w*.35,-.84,top,.1,1.8,.12,ink)
    B(s*w*.35,-.23,top,.12,.16,cab+.24,ink)
    B(s*w*.51,0,base,.12,l*.52,.16,'#555668')
    B(s*.49,-1.37,top+.07,.88,.88,.27,ink)
    B(s*.49,-1.37,top+.34,.46,.46,.05,'#a3aab0')
   }
   B(0,cy,roofZ,1.88,.19,.21,ink)
   for(let i=-3;i<=3;i++)B(i*.25,cy+.1,roofZ+.04,.2,.06,.13,'#ffdf95')
  }
  if(a.model==='pulse'){
   for(const side of [-1,1]){
    B(side*.56,-1.88,top,.11,.18,.49,ink)
    B(side*.36,1.52,top,.19,.89,.07,'#271d39')
    B(side*w*.49,0,base+.1,.11,l*.89,.13,'#ffdd84')
   }
   B(0,-1.88,top+.47,w*1.04,.29,.09,'#251935')
  }
  if(a.model==='kite'){
   B(0,cy,roofZ,w*.83,length*.95,.065,'#eafaff')
   B(0,-l*.36,roofZ,w*.94,.3,.11,ink)
   for(const side of [-1,1])B(side*.66,1.4,top,.22,.48,.11,ink)
  }
  if(a.model==='badlands'){
   B(0,cy,roofZ,w*.85,.41,.17,ink)
   for(let k=-3;k<=3;k++)B(k*.26,cy+.15,roofZ+.15,.19,.2,.18,'#ffeb99')
   for(const side of [-1,1]){
    B(side*.95,-.8,top,.14,1.5,.51,ink)
    B(side*.5,-1.52,top,.85,.86,.26,ink)
    B(side*.5,-1.52,top+.26,.49,.49,.06,'#d49853')
   }
  }
  if(a.model==='sable'){
   B(0,cy,roofZ,w*.79,length*.98,.05,'#efe0c5')
   for(const s of [-1,1]){
    B(s*w*.51,0,top-.13,.08,l*.94,.055,'#f5cc8b')
    B(s*w*.44,-l*.39,top,.13,.91,.19,col)
    B(s*.64,-l*.5,base-.1,.29,.2,.16,'#b5b9bf')
   }
   B(0,l*.34,top,.65,.71,.15,ink)
  }
  if(a.model==='arrow'){
   for(const s of [-1,1]){
    B(s*.67,-l*.408,top,.08,.23,.54,ink)
    B(s*w*.52,-l*.41,top+.43,.07,.52,.28,'#ff6735')
    B(s*w*.49,0,base,.18,2.95,.23,ink)
   }
   B(0,-l*.41,top+.54,w*1.07,.42,.09,ink)
   B(0,cy,roofZ,.38,length,.06,'#fff7e3')
   B(0,l*.37,top,.38,.95,.05,'#fff7e3')
   B(0,l*.49,base-.09,w*1.06,.39,.1,ink)
  }
  if(a.model==='rocket'){
   B(0,l*.34,top,.77,.93,.44,'#a7b3bf')
   for(const side of [-1,1])B(side*.21,l*.44,top+.18,.3,.12,.18,ink)
  }
  if(a.model==='nova'||a.model==='bolt'){
   const hue=a.model==='nova'?'#60fef2':'#ffdd36'
   for(const side of [-1,1]){
    B(side*w*.37,-l*.43,top,.12,.23,.5,ink)
    B(side*w*.51,0,base+.1,.06,l*.81,.13,hue)
   }
   B(0,-l*.43,top+.46,w*1.03,.34,.105,hue)
   B(0,cy,roofZ,.33,length,.06,hue)
  }
  if(a.model==='wrecker'){
   B(0,cy,top+cab+.14,1.68,.34,.21,'#ffb52e')
   for(const d of [-1,1])B(.65*d,-1.48,top,.18,.23,1.12,'#303b49')
   B(0,-1.48,top+1,1.51,.22,.16,'#303b49')
   B(0,-1.94,top+.39,.25,1.47,.24,'#f7ab39')
  }
  if(a.model==='cometGT'&&!a.trim?.livery)for(const d of [-1,1])B(.32*d,l*.34,top,.21,l*.29,.04,'#152139')
  if(a.model==='viper'&&a.hp>30){B(0,-l*.47,top+.24,w*1.06,.32,.07,ink);for(const j of [-1,1])B(j*w*.36,-l*.47,top-.06,.1,.12,.32,ink);for(const j of [-1,1])B(j*w*.5,l*.04,base+.36,.04,l*.24,.13,'#20202a')}
  if(a.model==='thunder'&&!a.trim?.livery){B(0,l*.27,top,w*.3,l*.2,.17,ink);B(0,l*.27,top+.13,w*.22,.06,.06,'#c9ced8');for(const j of [-1,1]){B(j*.21,l*.3,top+.005,.17,l*.38,.02,white);B(j*.21,cy,top+cab+.135,.17,length*.98,.02,white);B(j*.21,-l*.36,top+.005,.17,l*.26,.02,white)}}
  if(a.model==='hopper'){for(const j of [-1,1])for(const k of [-1,1])B(j*w*.43,cy+k*length*.46,top,.09,.09,cab+.24,'#2b2b35');for(const k of [-1,1])B(0,cy+k*length*.46,top+cab+.15,w*.9,.09,.09,'#2b2b35');B(0,l*.47,base+.24,w*.72,.12,.3,'#ffd23f');for(const j of [-1,1])B(j*w*.28,l*.5,base+.55,.2,.06,.14,'#fff6b0')}
  if(a.model==='aurora'){
   for(const j of [-1,1]){
    B(j*w*.506,0,base+.22,.04,l*.84,.095,'#46ffe4')
    B(j*w*.32,-l*.41,top+.17,.09,.17,.46,'#231b43')
    B(j*.31,cy,top+cab+.14,.15,length*.94,.03,'#52ffe6')
   }
   B(0,-l*.41,top+.42,w*1.06,.32,.11,'#301855')
   B(0,-l*.445,top+.43,w*1.06,.035,.065,'#46ffe4')
  }
  if(a.model==='phantom'){for(const j of [-1,1])B(j*w*.505,0,base+.3,.035,l*.82,.06,'#fff3c4');B(0,l*.5,base+.22,w*.62,.06,.2,'#fff3c4');B(0,cy,top+cab+.14,w*.18,length*.9,.02,'#fff3c4')}
  if(a.model==='lynx'){
   for(const j of [-1,1]){
    B(j*w*.5,-.2,base+.25,.06,l*.72,.17,'#262f44')
    B(j*.34,l*.5,top-.12,.52,.17,.34,'#ffeca0')
    B(j*.68,cy,top+cab+.19,.09,length,.13,ink)
   }
  }
  if(a.model==='marlin'){
   for(const j of [-1,1]){
    B(j*w*.51,0,base+.27,.065,l*.94,.08,'#d7ebee')
    B(j*w*.43,-l*.42,top,.17,.7,.32,col)
   }
   B(0,l*.31,top,.74,.88,.16,ink)
  }
  if(a.trim){
   const {livery,wing,pipe,kit}=a.trim,z=top+cab+.19
   for(const j of [-1,1]){
    if(livery>=2){
     const accent=livery===3?ink:livery===4?(j<0?'#ff452a':'#ffbf32'):white
     if(livery===5){
      for(let i=0;i<8;i++)B(j*.14,cy+length*((i+.5)/8-.5),z,.28,length/8,.024,(i+(j>0?1:0))%2?white:ink)
     }else{
      B(j*.23,cy,z,.27,length*.98,.021,accent)
      if(!tall)B(j*.23,l*.384,top+.047,.27,l*.22,.023,accent)
     }
     B(j*w*.506,0,base+.26,.045,l*.73,.109,accent)
    }
    if(kit){
     B(j*w*.504,0,base-.05,.16,l*.58,.22,kit===2?ink:col)
     B(0,j*l*.495,base-.05,w*1.045,.24,.095,ink)
    }
    if(wing&&a.hp>30){
     const high=(tall?z:top)+.42+wing*.19
     B(j*w*.32,-l*.43,(tall?z:top),.095,.16,.46+wing*.19,ink)
     B(j*w*.5,-l*.43,high-.06,.09,.48,.26,col)
     if(j===1)B(0,-l*.43,high,w*1.06,.4,.12,wing===2?ink:col)
    }
    if(!a.lostBumper)for(let k=0;k<pipe;k++){
     const x=j*(w*.31-k*.23)
     B(x,-l*.504,base-.08,.21,.49,.2,'#d6dae5')
     B(x,-l*.504-.25,base-.045,.15,.02,.13,ink)
    }
   }
  }
  if(a.model==='taxi'){
   B(0,cy,top+cab+.13,1.05,.42,.35,'#fff2ab')
   for(let n=-3;n<=3;n++)B(n*.13,cy-.22,top+cab+.19,.115,.03,.15,n%2?ink:white)
  }
  if(a.model==='bus'){
   for(const d of [-1,1]){
    B(d*w*.508,0,base+.35,.06,l*.95,.22,'#fff2bd')
    for(let i=-2;i<=2;i++)B(d*w*.5,i*1.2,top+.14,.056,1.05,.91,'#244564')
   }
   B(0,0,top+cab+.12,1.65,3,.23,'#b8c8cb')
   B(0,l*.46,top+.77,1.9,.09,.4,ink)
   B(0,l*.47,top+.86,1.25,.09,.17,'#ffb12b')
  }
  if(a.bare&&detail){
   // In the 3D camera either end can face us. Give the front its own nose.
   if(a.lostBumper!==1)B(0,l*.5+.025,base+.14,w*.92,.09,.28,ink)
   for(const j of [-1,1]){
    B(j*w*.34,l*.5+.073,base+.31,w*.24,.06,.15,'#fff5cf')
    B(j*w*.42,l*.5+.084,base+.24,.1,.054,.075,'#ffaa42')
    B(j*w*.43,-l*.5-.078,base+.4,.065,.09,.16,'#ff8843')
    if(j===a.lostDoor){
     B(j*w*.505,cy,base+.15,.045,l*.32,top+cab-base-.18,'#171e2d')
     B(j*w*.52,cy,base+.34,.06,l*.21,.23,'#575769')
     continue
    }
    B(j*w*.48,cy+.24,top,.065,.095,cab,ink)
    B(j*w*.5,cy-.18,top-.16,.045,.245,.052,'#b6c6cb')
    B(j*w*.52,cy+length*.35,top+.04,.24,.13,.12,col)
    B(j*w*.46,0,base+.055,.12,l*.56,.095,'#33394a')
    if(!tall)B(j*w*.42,cy-length*.5,top,.085,.07,cab,roof)
   }
   if(!tall){
    B(0,cy-length*.5-.012,top+cab*.64,w*.8,.026,cab*.18,'#577995')
    B(0,cy-length*.5-.025,top+cab*.87,w*.34,.036,.045,'#ff5547')
   }
   B(0,-l*.5-.135,base+.29,.33,.018,.052,'#45506a')
   B(-w*.33,-l*.5-.08,base+.01,.23,.18,.115,'#8b9aa7')
   B(-w*.33,-l*.5-.18,base+.028,.18,.025,.075,ink)
  }
  const end=back*l*.5
  if(a.lostBumper!==back){B(0,end,base+.09,w*.99,.145,.184,ink);B(0,end+back*.05,base+.29,w*.89,.06,.295,ink)
  B(0,end+back*.099,base+.238,.46,.057,.168,white)}
  const lit=a.bare?0:lamps(a,t)
  for(let j of [-1,1])B(w*.327*j,end+back*.095,base+.39,w*.264,.072,.176,lit===2||lit===j?'#ffb319':back<0?(a.brake>.2?'#ff9883':'#fc344d'):'#fff5ad')
  if(a.hp>49)B(side*w*.54,cy+.58,top,.276,.196,.168,ink)
  if(a.hp<66)for(let i=0;i<3;i++)B(side*w*.507,-.5+i*.19,base+.4+.05*i,.093,.146,.21,'#6c5150')
 }
 // ---- the other vehicles (physics.js: moto, boat, heli, plane)
 moto(a,t,detail){
  this.pose(a.a,a.pitch*.5,a.lean*2.6)
  const B=this.box.bind(this),{l}=a.p,col=a.hp<=0?'#514854':a.paint
  for(const j of [-1,1]){B(0,j*l*.33,0,.22,.66,.66,'#242335');B(0,j*l*.33,.2,.24,.3,.26,'#9096a3')}
  B(0,0,.36,.34,l*.62,.34,ink);B(0,.1,.5,.42,l*.42,.34,col);B(0,.3,.82,.4,.5,.16,col)
  B(0,-.35,.84,.36,.62,.12,'#2b2a3a');B(0,l*.36,.62,.12,.12,.58,'#9096a3');B(0,l*.36,1.16,.84,.1,.08,ink)
  B(0,l*.45,.86,.18,.06,.16,'#fff5ad');B(0,-l*.47,.62,.16,.06,.12,a.brake>.2?'#ff9883':'#fc344d')
  // traffic riders: a jacket and a helmet (the crew ride as themselves: city/scene.js draws their fighter)
  if(a.who==='traffic'){
   const jacket=['#3a6fd8','#d8342a','#2f9e44','#6a3ac8'][a.id%4]
   const e=a.ejected
   if(!e){
    B(0,-.15,.94,.5,.46,.72,jacket);B(0,-.05,1.66,.42,.44,.38,white);B(0,.12,1.7,.36,.08,.2,glass)
   }else{
    // over the bars: forward and up, then down. One arc, then lying on the road ahead of the bike.
    const age=Math.max(0,t-e.at)
    const fly=Math.min(1,age/.62)
    const ahead=-.15+(1.6+3.4*e.hard)*(1-(1-fly)**2)
    const up=Math.max(0,Math.sin(fly*Math.PI))*(.75+1.2*e.hard)
    const down=Math.min(1,Math.max(0,(age-.5)/.3))          // 0 still tumbling, 1 flat on the road
    const g=.94+up-.78*down                                  // the body sinks to the ground as it lands
    const slew=e.spin*fly*.5*(1-down*.4)
    // tumbling: upright while it flies, flat once it is down (the boxes swap their long axis)
    const bodyL=.46+.5*down, bodyH=.72-.5*down
    B(slew*.3,ahead,Math.max(.12,g),.5,bodyL,bodyH,jacket)
    B(slew*.42,ahead+.5*down+.1,Math.max(.14,g+(1-down)*.72+down*.04),.42,.44-.1*down,.38-.2*down,white)
    B(slew*.42,ahead+.6*down+.17,Math.max(.15,g+(1-down)*.76+down*.05),.36,.08,.2-.1*down,glass)
   }
  }
 }
 jetski(a,t){
  this.pose(a.a,a.pitch*.5+Math.sin(t*3.1+a.id)*.03,a.lean*1.6+Math.sin(t*2.3+a.id)*.03)
  const B=this.box.bind(this),{w,l}=a.p,col=a.hp<=0?'#514854':a.paint
  B(0,-.1,0,w*.95,l*.78,.42,white);B(0,l*.38,.05,w*.62,l*.22,.36,white);B(0,-.05,.42,w*.9,l*.6,.16,col)
  B(0,.25,.58,w*.5,.75,.22,col);B(0,.62,.8,.7,.12,.08,ink);B(0,-.45,.6,w*.46,.95,.18,'#2b2a3a')
  B(0,-l*.48,.08,.4,.2,.22,ink)
 }
 boat(a,t){
  this.pose(a.a,a.pitch*.5+Math.sin(t*2.1+a.id)*.025,a.lean*.6+Math.sin(t*1.7+a.id)*.03)
  const B=this.box.bind(this),{w,l}=a.p,col=a.hp<=0?'#514854':a.paint,cop=a.model==='copboat'
  const trim=cop?'#26354d':'#1f6fb0',dk=shade(col,.8),teak='#c9a978',rail='#dfe6ec'
  // the hull in four steps, so the bow narrows to a stem instead of ending in a flat wall
  B(0,-l*.12,0,w*.94,l*.68,.8,col);B(0,l*.27,.07,w*.8,l*.22,.7,col)
  B(0,l*.4,.16,w*.54,l*.14,.58,col);B(0,l*.49,.28,w*.26,l*.08,.44,col)
  // the vee below the waterline - the part actually in the sea - and the boot stripe along it
  B(0,-l*.1,-.32,w*.62,l*.72,.36,dk)
  for(const j of [-1,1]){B(j*w*.475,-l*.1,.06,.06,l*.7,.12,'#2b3240');B(j*w*.485,-l*.1,.54,.07,l*.7,.14,trim)}
  // the aft deck in teak, the cockpit sole, and the coaming round them
  B(0,-l*.3,.8,w*.82,l*.3,.06,teak);B(0,-l*.02,.8,w*.78,l*.26,.06,teak)
  for(const j of [-1,1])B(j*w*.44,-l*.16,.86,.09,l*.58,.3,rail)
  // the cabin: a trunk forward with portholes, the windscreen raked over the helm
  B(0,l*.2,.86,w*.66,l*.26,.62,rail);B(0,l*.2,1.48,w*.58,l*.22,.08,shade(rail,.9))
  for(const j of [-1,1])for(const k of [0,1])B(j*w*.34,l*.16+k*.62,1.12,.04,.34,.26,glass)
  B(0,l*.06,.9,w*.62,.1,.72,glass);B(0,l*.06,1.63,w*.64,.14,.07,trim)
  // the helm: a console, the wheel, and a pair of bucket seats behind it
  B(0,-l*.04,.86,w*.5,.22,.5,shade(rail,.85));B(0,-l*.06,1.3,.5,.1,.5,ink)
  for(const j of [-1,1]){B(j*w*.2,-l*.14,.86,.46,.46,.36,'#3b4654');B(j*w*.2,-l*.2,1.2,.46,.12,.46,'#3b4654')}
  // a bench across the transom, and the radar arch over the cockpit
  B(0,-l*.33,.86,w*.62,.34,.34,'#3b4654');B(0,-l*.38,1.18,w*.62,.12,.44,'#3b4654')
  for(const j of [-1,1])B(j*w*.4,-l*.12,1.16,.09,.09,.96,rail)
  B(0,-l*.12,2.1,w*.84,.1,.09,rail);B(0,-l*.12,2.22,.5,.5,.1,'#e9eef2')
  // a bow rail, cleats along the side decks, and the navigation lights
  for(const j of [-1,1]){B(j*w*.3,l*.3,1.02,.07,l*.2,.3,rail);B(j*w*.42,-l*.26,.94,.18,.3,.1,rail)}
  B(0,l*.46,1.02,w*.2,.07,.3,rail)
  B(-w*.44,l*.08,1.0,.14,.14,.2,'#e8473d');B(w*.44,l*.08,1.0,.14,.14,.2,'#36c45e')
  // the outboard on the transom, and the swim platform and ladder behind it
  B(0,-l*.46,.82,w*.3,.34,.52,shade(col,.9));B(0,-l*.5,.3,.5,.44,.62,ink);B(0,-l*.5,-.12,.3,.7,.26,'#2c3240')
  B(0,-l*.56,.74,w*.52,.46,.08,teak);for(const j of [-1,1])B(j*.26,-l*.62,.4,.07,.07,.42,rail)
  // (a police boat: a navy band round the hull, a gold stripe, and a light bar on the arch)
  if(cop){for(const j of [-1,1])B(j*w*.47,-l*.1,.26,.05,l*.66,.2,'#26354d'),B(j*w*.475,-l*.1,.44,.04,l*.66,.07,'#e8b93a')
   B(0,-l*.12,2.28,w*.6,.22,.1,ink);B(-w*.16,-l*.12,2.38,w*.26,.22,.14,'#e8473d');B(w*.16,-l*.12,2.38,w*.26,.22,.14,'#2f6fe0')}
 }
 // a tank (city/chaos.js): tracks, a hull, the turret and its gun pointing ahead
 tank(a,t){
  this.pose(a.a,a.pitch*.5,a.lean*.3)
  const B=this.box.bind(this),{w,l}=a.p,col=a.hp<=0?'#514854':a.hp<40?shade('#5a6642',.75):'#5a6642',dk=a.hp<=0?'#3f3843':'#3f4930'
  for(const j of [-1,1]){B(j*w*.37,0,0,w*.27,l,.92,'#26262c');for(let k=-3;k<=3;k++)B(j*w*.505,k*l*.135,.14,.04,.52,.62,'#3a3a44')}
  B(0,0,.56,w*.8,l*.9,.74,col);B(0,l*.43,.56,w*.7,.3,.5,dk)
  B(0,l*.04,1.3,w*.56,l*.44,.62,dk);B(0,l*.04+l*.42,1.56,.3,l*.55,.3,'#2f3628');B(0,l*.04+l*.69,1.53,.42,.3,.36,'#2a3024')
  B(-w*.14,-l*.06,1.92,.55,.55,.22,col);B(w*.12,l*.02,1.925,.5,.5,.02,'#e9e3c2')
 }
 // the UFO (city/chaos.js): a silver saucer, its dome green, lights round its rim
 ufo(a,t){
  this.pose(a.a,0,0)
  const B=this.box.bind(this),hull=a.hp<=0?'#514854':'#c9d2dc'
  B(0,0,0,4.4,4.4,.35,'#8e98a6');B(0,0,.3,7,7,.42,hull);B(0,0,.66,5.3,5.3,.34,hull);B(0,0,.98,2.6,2.6,1,'#78ffb0')
  for(let k=0;k<8;k++){const g=k/8*Math.PI*2;B(Math.cos(g)*3.3,Math.sin(g)*3.3,.45,.42,.42,.22,k%2?'#fff06a':'#ff5ad8')}
 }
 heli(a,t){
  this.pose(a.a,a.pitch,a.lean)
  const B=this.box.bind(this),col=a.hp<=0?'#514854':a.cop||a.who==='police'?'#26354d':a.paint
  for(const j of [-1,1]){B(j*.92,0,0,.12,3.4,.1,ink);for(const k of [-1,1])B(j*.92,k*1.1,.06,.1,.1,.32,ink)}
  B(0,-2.9,.86,.384,4,.46,shade(col,.8));B(0,-4.54,.77,.245,.893,1.23,'#fe6045')
  B(0,0,.51,2.36,3.75,1.49,col);B(0,.93,1.04,2.45,2.74,.84,'#588ba2')
  B(0,0,1.97,1.89,2.9,.36,white);B(0,0,2.3,.24,.23,.59,'#232440')
  const spin=a.rotor??((a.z>.2||a.v>.5)?t*32:0)
  // (the 3D view builds the body without its blades - a.bare - and turns them itself: third.js)
  if(!a.bare){this.pose(a.a+spin,a.pitch,a.lean);B(0,0,2.89,9.78,.288,.054,'#33304a');B(0,0,2.9,.274,9.78,.053,'#343049')}
  this.pose(a.a,a.pitch,a.lean);B(.22,-4.6,1.2,.05,1.2,.05,'#33304a')
 }
 plane(a,t){
  this.pose(a.a,a.pitch,a.lean*.4)
  const B=this.box.bind(this),{l}=a.p,col=a.hp<=0?'#514854':a.paint
  for(const [x,y] of [[-1,.6],[1,.6],[0,-l*.42]]){B(x*1.1,y,0,.14,.14,.5,ink);B(x*1.1,y,0,.18,.4,.28,'#242335')}
  B(0,0,.5,1.05,l*.86,1.05,col);B(0,l*.45,.6,.8,.5,.8,white);B(0,.95,1.38,.86,1.5,.5,glass)
  B(0,.2,1.0,9.8,1.55,.14,col);for(const j of [-1,1])B(j*4.75,.2,1.02,.3,1.6,.14,'#e8473d')
  B(0,-l*.42,.95,3.5,.9,.1,col);B(0,-l*.44,1.05,.12,1,1.35,'#e8473d')
  const spin=a.prop??t*(a.v>.5?40:0),c=Math.abs(Math.cos(spin)),s2=Math.abs(Math.sin(spin))
  if(!a.bare){B(0,l*.5+.08,1.02-c*.95,.16,.05,c*1.9+.1,ink);B(0,l*.5+.08,.97,s2*1.9+.1,.05,.14,ink)}
 }
 building(o){
  const {w,l,h,type:t,style:s}=o,B=this.box.bind(this),shop=['diner','shop'].includes(t),home=t==='house'||t==='barn'
  if(o.wreck&&(shop||t==='office')){
   B(0,0,0,w,l,h,'#908782')
   B(0,0,h,w+.25,l+.25,.2,'#c7c4bc')
   for(const side of [0,1,2,3]){
    const span=side%2?l:w,sign=side<2?1:-1
    const face=(u,z,width,height,col,depth=.17)=>side%2?B(sign*(w/2+.07),u,z,depth,width,height,col):B(u,-sign*(l/2+.07),z,width,depth,height,col)
    if(t==='office')for(let z=4;z+2<h;z+=3.34)for(let i=-2;i<=2;i++){
     face(i*span*.18,z,span*.16,2,'#31526e')
     face(i*span*.18,z+1,span*.15,.86,'#658499',.23)
    }
    face(0,.3,span-.4,3.18,'#242f3f')
    for(let i=-2;i<=2;i++){
     const x=i*span*.18
     face(x,0,.19,1.2+Math.abs(i)*1.01,'#4e5961',.27)
     face(x,3.12,span*.16,.16+i*i*.1,i%2?'#a94337':'#d6c7b8',.39)
     face(x,.04,span*.165,.12+(i+2)%3*.1,'#968476',1.25)
     face(x+.25,.2,.48,.15,'#9bb9c6',1.64)
    }
   }
   return
  }
  const accent=o.shop?.color||['#e8473d','#13a8b0','#189d7c','#367ebf','#ee8d3b','#c74c69','#32759a','#f2af39','#548588','#8758ab','#f2704a'][s]
  const base=home?t==='barn'?'#d9674d':'#ffe2aa':shop?'#fff0d3':['#d1e0e0','#efd8b9','#b8ccd1'][s%3]
  const open=shop&&!this.c
  if(open)display(this,o,accent)
  else B(0,0,0,w,l,h,base)
  B(0,0,0,w+.17,l+.17,.39,accent)
  for(let side of [0,1]){
   const span=side?l:w,face=(pos,z,width,height,depth,col,out=0)=>side?B(w/2+out,pos,z,depth,width,height,col):B(pos,-l/2-out,z,width,depth,height,col)
   // ONE ROW OF WINDOWS PER STOREY, FOR EVERY BUILDING - not just the office.
   // This read `t==='office'?Math.floor(h/3.34):1`, so a house, a shop or a barn got exactly one band
   // of windows however tall it was, and the wall above it was blank. That is what made a 5.1 m house
   // on an 11 m footprint read as miniature: not that it was short, but that it showed ONE floor, so
   // the eye sized the whole building off a single storey and then had nothing to do with the rest.
   // Raising those heights without this would have made it worse - two more metres of blank wall.
   // The pitch is 3.34 m, which is where `z` below already put the second row; the reverse walls
   // further down have always used h/3.25 for the same thing, so the two faces of one building
   // disagreed about how many floors it had.
   // A depot is the exception: its bays are 4.1 m roller doors for lorries, and a second row of roller
   // doors three metres up a wall is a door into mid-air.
   const rows=t==='depot'?1:Math.max(1,Math.floor(h/3.34))
   for(let j=0;j<rows;j++){
    const count=home?3:5,width=(span-1)/count
    for(let i=0;i<count;i++){
     let pos=(i-(count-1)/2)*width,z=j*3.34+.74
     if(t==='depot'){face(pos,.42,width-.1,4.1,.22,'#879ab0');for(let k=1;k<7;k++)face(pos,.47+k*.55,width-.13,.1,.08,'#637888',.13);continue}
     let door=i===2&&!j
     // The glazed shopfront belongs to the GROUND floor only (`!j`). Without that test a two-storey
     // shop got a shopfront on both floors - a plate-glass window and a fascia hanging in the air over
     // the street - instead of a shop with a flat above it.
     if(open&&!side&&!j&&door&&o.shop){
      face(pos,2.65,width,.52,.18,ink)
      continue
     }
     if(open&&!side&&!j&&!door){
      face(pos-width*.5,.38,.09,2.79,.14,'#303e50')
      face(pos,2.92,width,.12,.16,'#ffeec3')
      continue
     }
     face(pos,door?.31:z,width-.23,door?2.87:2.31,.15,'#31526e')
     face(pos,z+.88,width-.46,1.2,.097,'#517d95',.104)
     face(pos,z-.12,width-.08,.15,.37,white)
     // The shop dressing below is all at absolute heights (1.08, 1.52, 2.61, 2.73 ...), because until
     // now a shop only ever had one row. `!j` keeps it on the ground floor instead of redrawing the
     // same handle and the same shelf of goods inside the first-floor windows.
     if(shop&&door&&!j){
      face(pos,1.52,.09,1.52,.09,ink,.18)
      face(pos+.21,1.12,.065,.48,.1,'#f8d08a',.19)
      face(pos,2.61,width*.55,.22,.05,'#ffe1a0',.18)
     }else if(shop&&!j){
      face(pos,1.08,width-.32,.1,.08,'#ab835e',.14)
      for(let n=-1;n<=1;n++){
       const k=(s+i+n+4)%4
       face(pos+n*width*.18,1.18,width*.14,.18+.11*k,.05,['#efb84d','#f16d50','#79c1bb','#ffedba'][k],.16)
      }
      face(pos,2.73,width-.37,.12,.07,'#f5cf84',.17)
     }
    }
    if(j)face(0,j*3.34+.19,span+.1,.23,.24,white)
   }
   if(shop){
    const count=o.shop?[8,12,16][o.shop.trim]:14
    for(let n=0;n<count;n++)face((n-(count-1)/2)*span/count,3.36,span/count+.012,.56,1.32,n%2?white:accent,.58)
    // The awning and its sign band have to fit BETWEEN the storeys. The ground-floor windows end at
    // 3.05 and the first floor's sill is at 3.34+.74 = 4.08, so the band gets the 1.03 m between them:
    // the awning 3.36 to 3.92, the valance 3.87 to 4.08. It used to sit at 4.37, which was fine while
    // every shop was one storey and became a sign painted across the bottom of the upstairs windows
    // the moment one had two. On a one-storey shop or diner this only drops the band half a metre, so
    // it reads as one piece with the awning it hangs from.
    if(o.shop&&!side)this.text(hours(o),0,-l/2-.27,3.58,.34,ink,4.6)
    face(0,3.87,span,.274,.21,accent)
   }
  }
  if(!this.c){
   // Side streets see the reverse walls. Flat panes keep each facade in the chunk mesh.
   for(const axis of [0,1]){
    const span=axis?l:w
    const pane=(u,z,ww,hh,offset,color)=>{
     const pts=[]
     for(const [a,b] of [[u-ww/2,z],[u+ww/2,z],[u+ww/2,z+hh],[u-ww/2,z+hh]])
      pts.push(...(axis?[-w/2-offset,a,b]:[a,l/2+offset,b]))
     this.poly(color,...pts)
    }
    const bays=Math.max(2,Math.floor(span/3)),pitch=span/bays
    for(let row=0;row<Math.max(1,Math.floor(h/3.25));row++){
     const z=row*3.2+.65
     pane(0,z-.21,span,.16,.04,'#afaaa4')
     for(let k=0;k<bays;k++){
      const u=(k+.5)*pitch-span*.5
      const warm=(k+row*3+s)%7===0
      pane(u,z,pitch*.76,1.94,.035,'#334558')
      pane(u,z+.15,pitch*.68,1.62,.065,warm?'#ffd587':'#6087a0')
      pane(u,z+1.27,pitch*.68,.5,.09,warm?'#e3ac63':'#88abba')
      pane(u,z,.1,1.9,.12,'#35495a')
     }
    }
   }
   for(const j of [-1,1]){
    B(j*(w/2-.2),l/2,.35,.14,.23,h-.28,'#88969a')
    B(j*(w/2-.2),-l/2,.37,.21,.26,h-.3,white)
   }
   B(0,0,h-.23,w+.24,l+.22,.16,'#656574')
   if(shop){
    B(0,l/2+.17,.38,1.6,.24,2.53,'#354555')
    B(0,l/2+.37,2.98,2.22,.88,.16,accent)
    B(.54,l/2+.31,1.4,.08,.09,.36,'#ffc366')
   }
  }
  B(0,0,h,w+.25,l+.25,.19,white)
  if(home){
   for(let j=0;j<6;j++)B(0,0,h+.18+j*.38,w+.6,l+.9-j*l/6,.395,j%2?'#c3624c':'#d26953')
   B(w*.29,2,h+1.34,1.19,1.23,1.85,'#a46e59');return
  }
  B(0,0,h+.19,w-.33,l-.33,.06,'#c6c2b9')
  for(let i of [-1,1]){
   B(i*1.38,1.74,h+.25,2.24,2.17,.96,'#a0a8a6')
   for(let j=-2;j<=2;j++)B(i*1.38,1.74+j*.35,h+1.22,1.83,.221,.02,'#657486')
  }
  if(shop){
   const txt=o.shop?.name||['DINER','MOTEL','SURF','AUTO','TACOS','SODA','FUEL','MARKET','DELI','RECORDS','PIZZA'][s]
   for(let i of [-1,1])B(i*w*.23,-l*.31,h+.22,.19,.22,.99,ink)
   B(0,-l*.31,h+.91,w*.72,.37,2.32,white);B(0,-l*.31-.21,h+1,w*.70,.092,2.12,accent)
   this.text(txt,0,-l*.31-.27,h+2.02,txt.length>8?1.12:1.58,white,w*.64)
   if(o.shop&&!this.c){
    this.pose(Math.PI/2)
    B(0,w*.5+.15,h-.64,l*.8,.22,1.13,accent)
    this.text(txt,0,w*.5+.28,h-.1,.77,white,l*.74)
    this.pose(0)
   }
  }
 }
}
// (parts drawn far to near: by how far down the screen each part's middle is - for the sloped desert shapes, whose
// faces box() can't order for us; in 3D the depth buffer sorts them anyway)
const sorted=(m,parts)=>{const sy=p=>p[0]*m.ax+p[1]*m.ay-p[2]*m.lift;parts.sort((a,b)=>sy(a.c)-sy(b.c));for(const p of parts)p.draw()}
// a four-sided point (pyramids, an obelisk's tip, a water tower's roof): base hw x hl at z0, apex at z1, a color a side
// (does a face with this outward direction face the camera? in 2D a far face's details must go down before the body
// that hides them; in 3D - no canvas - everything draws and the depth buffer sorts it)
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0
// a band of trim round a box (icing, log lines, string courses): thin strips on its sides - in 2D only the sides
// that face the camera (a band as wide as the whole box would paint its top over the walls above it)
const ring=(m,w,l,z,h,col,p=.06)=>{for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]])if(facing(m,nx,ny))m.box(nx*(w/2+p/2),ny*(l/2+p/2),z,ny?w+2*p:p,nx?l+2*p:p,h,col)}
const point=(m,hw,hl,z0,z1,cols,each)=>sorted(m,[[-hw,-hl,hw,-hl],[hw,-hl,hw,hl],[hw,hl,-hw,hl],[-hw,hl,-hw,-hl]].map(([ax,ay,bx,by],k)=>({c:[(ax+bx)/3,(ay+by)/3,z0+(z1-z0)/3],draw(){m.poly(cols[k],ax,ay,z0,bx,by,z0,0,0,z1);each?.(ax,ay,bx,by,cols[k],k)}})))
// a windmill's four sails, turned to angle a. Both views turn them every frame: the 2D scene redraws
// them here, and the 3D city builds them as their own mesh round the hub (third.js, `turning`).
export function sails(m,o,a){
 const y=-o.l/2-.45,hz=o.h*.79
 m.box(0,y+.2,hz-.35,.7,.5,.7,'#5a3a28')
 for(let k=0;k<4;k++){
  const t=a+k*Math.PI/2,c=Math.cos(t),s=Math.sin(t),P=(r,f)=>[c*r-s*f,y,hz+s*r+c*f]
  m.poly('#5a3a28',...P(0,-.09),...P(6.7,-.09),...P(6.7,.09),...P(0,.09))
  m.poly('#f4efe4',...P(.8,.12),...P(6.4,.12),...P(6.4,1.1),...P(.8,1.1))
  for(let r=1.7;r<6.3;r+=1.15)m.poly('#c3b8a6',...P(r,.12),...P(r+.1,.12),...P(r+.1,1.1),...P(r,1.1))
 }
}
// The category files, in one list so adding another is one line. They are asked BEFORE the else-if
// ladder at the end of this function, so a model that has moved out wins and the old branch below is
// simply unreachable until somebody deletes it (tools/modelsplit.mjs insists nobody leaves one).
const CATEGORY=[treesModel,rockModel,plantingModel,streetlightsModel,signsModel,streetfurnitureModel,barriersModel,homesModel,shopsModel,towersModel,industrialModel,spansModel,pickupsModel,cargoModel,campModel,sweetsModel]
export function prop(m,o){
 if(heights.prop(m,o))return
 if(streetProp(m,o))return
 if(o.type==='curbCar')return parkedModel(m,o)
 // THE CATEGORY FILES. Props are being moved out of this function one category at a time, so the
 // visual renovation can be worked in parallel - six agents in one 1,434-line file is slower than
 // one agent in it, and it can lose work outright. Each of these claims the types it has taken and
 // says no to the rest, so this chain shrinks as they fill up. CUT a branch out of the tail below
 // when you move it; a branch claimed in two places means one of them silently never draws again,
 // and tools/modelsplit.mjs is what checks none was left behind. (city/catalogue.js has the
 // categories; RENOVATION.md has what "more cubey" means before you change a shape.)
 if(CATEGORY.some(f=>f(m,o)))return
 if(o.secret!=null&&discoveryProp(m,o)||northCoast.prop(m,o)||landmark(m,o)||vergeModel(m,o)||railModel(m,o)||canalModel(m,o)||tulipsModel(m,o)||lavaBankModel(m,o)||riversideModel(m,o)||iceFishingModel(m,o)||chocolateModel(m,o)||obsidianModel(m,o))return
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m),L=m.line.bind(m)
 if(o.stack||o.outcrop){
  const rock=o.red?['#974934','#c9653a','#d58851']:['#484555','#605865','#817a78']
  const base=o.stack?-.3:-h
  for(let k=0;k<3;k++){
   const d=1-k*.19
   B(k*w*.065,k*l*.04,base+(h-base)*k/3,w*d,l*d,(h-base)*.35,rock[k])
  }
  if(o.stack)B(w*.13,l*.08,h,w*.62,l*.62,.65,'#92a357')
  return
 }
 if(furnishing(m,o)||t==='campfire')return
 if(t==='vergeBloom'){
  for(let k=0;k<6;k++){
   const u=Math.sin(k*8+s)*1.5,v=Math.cos(k*5+s)*.72,d=.22+(k%3)*.12
   B(u,v,-.25,.26,.26,d+.25,k%2?'#609446':'#88ad46')
   if(o.field||k%3===0)B(u,v,d,.24,.25,o.field?.34:.16,['#af92fc','#ffcf47','#fff3c5','#8066de'][(s+k)%4])
  }
  return
 }
 if(!m.c&&t==='lamp'&&o.owner?.length){
  const tint=['#d55c40','#097c86','#23659b'][Math.abs(Math.floor(o.x+o.y))%3]
  B(-.59,0,3.89,1.37,.09,.08,ink)
  B(-.68,0,2.11,.86,.06,1.75,tint)
  for(const side of [-1,1]){
   B(-.68,side*.045,2.39,.86,.04,.1,white)
   B(-.68,side*.045,2.65,.86,.04,.06,white)
   B(-.68,side*.045,3.04,.43,.04,.43,'#ffcb67')
  }
 }
 // Undergrowth round a tree is NOT here any more; it is in groundcover.js, drawn into the chunk
 // mesh. It is NOT true that it could not work here because the renderer zeroes a tree's position -
 // that claim is in this repo's history and it is wrong. The looseGeo cache it named is only for
 // debris knocked flying; static items reach prop() with their real x and y. The reason it moved is
 // the one that survives checking: close enough to the trunk to stay inside a tree's trunk-sized
 // box, a bush is under the canopy and invisible from above; out at the drip line where it reads,
 // it fails tools/sizes.mjs for overhanging that box. Ground cover has room for both. Do not bring
 // it back in here.

 if(t==='shuttered'){
  B(0,0,0,w,l,h,'#8c6256')
  B(0,0,h,w+.44,l+.4,.35,'#464652')
  for(const d of [-1,1]){
   B(d*4,-6.12,3,3,.18,2.44,ink)
   for(let k=0;k<3;k++)B(d*4,-6.25,3.22+k*.72,3.4,.16,.37,'#bf8654')
   B(d*6.8,-6.15,0,.23,.33,6.9,'#463939')
  }
  B(0,-6.1,0,4.4,.23,4.6,'#504958')
  for(let k=0;k<8;k++)B(0,-6.25,.14+k*.54,4.32,.08,.07,'#282f40')
  m.text('CLOSED',0,-6.34,3.62,.68,white,3.85)
  // The painted fox marks the hidden loading yard.
  const fox=['1000001','1100011','1111111','1211121','0113110','0033300']
  for(let j=0;j<fox.length;j++)for(let k=0;k<7;k++){
   const n=Number(fox[j][k])
   if(n)B((k-3)*.66,6.11,4.7-j*.62,.67,.17,.65,[ink,'#ff7031',ink,white][n])
  }
  return
 }else if(t==='workbay'){
  B(0,0,.01,16,14,.05,'#38465b')
  for(const j of [-1,1]){
   B(j*3,0,.08,.13,12,.03,'#ffba36')
   B(j*6,1,.06,2,7,1.15,'#d3433a')
   for(let k=0;k<4;k++)B(j*4,-4+3*k,5.55,5,.36,.15,'#b8fffc')
  }
  B(0,0,5.75,16.9,15,.38,'#253048')
  B(0,-7.38,4.34,16.7,.4,1.49,'#13243b')
  B(0,-7.61,4.34,16.6,.08,.13,'#f9ac27')
  m.text('WEST MOTORS',0,-7.65,5.17,1.1,white,12)
  m.text('YOUR GARAGE',0,6.68,3.4,1.22,white,11)
  return
 }else if(t==='bayWall'){
  B(0,0,0,w,l,h,'#374963');B(0,0,1.2,w+.08,l+.08,.32,'#f7aa23')
  return
 }else if(t==='roadsideInn'){
  B(0,0,-1,21,10,5.7,'#df9d62');B(0,-.82,4.7,22,12.4,.46,'#8b3c31')
  B(0,-7,4.5,22,.23,.49,'#4e9b96')
  for(let k=-2;k<=2;k++){
   B(k*4,-5.12,.1,1.41,.26,2.97,k===1?'#282637':'#287877')
   B(k*4+1.67,-5.12,1.15,1.49,.25,1.53,'#413842')
   B(k*4,-6.61,-.36,.2,.21,4.98,'#715343')
   if(k<0||k===2)for(let j=0;j<3;j++)B(k*4+1.67,-5.28,1.2+j*.52,1.74,.11,.32,'#9f6946')
  }
  for(const x of [-4,4])B(x,-3,5,.24,.22,2.3,'#573938')
  B(0,-3,6.46,11,.36,2.51,'#84372c')
  m.text('S U N   M O T E L',0,-3.2,7.72,1.05,'#ffdc91',10)
  m.text('NO VACANCY',0,5.11,3,1.08,'#763835',10)
  return
 }else if(t==='directory'){
  B(0,0,0,.34,.32,2.78,ink)
  for(const col of [-1,1])B(0,0,3.44+col*.69,5.86,.35,.12,'#ffbb38')
  B(0,0,2.78,5.75,.3,1.31,'#142a48')
  m.text(o.label,0,-.17,3.45,.71,white,5.2)
  m.text(o.label,0,.17,3.45,.71,white,5.2)
  return
 }else if(t==='railPier'){
  B(0,0,0,w,l,h,'#717890');B(0,0,h-.65,3.4,4.2,.64,'#526273')
  return
 }else if(t==='premiumPump'){
  B(0,0,0,w,l,h,'#d73943');B(0,0,1,w+.15,l+.12,.95,white)
  B(0,-.58,1.27,.87,.08,.42,ink);B(0,-.64,1.37,.56,.04,.09,'#57ffe0')
  B(0,0,2.25,1.38,1.18,.18,'#ffbd3d')
  return
 }else if(t==='beacon'){
  for(let i=0;i<5;i++){
   const side=5-i*.54
   B(0,0,i*2.65,side,side,2.65,i%2?'#e54737':'#fff3db')
  }
  B(0,0,13.25,4.8,4.8,.5,'#284456')
  B(0,0,13.75,2.8,2.8,2.1,'#ffdc76')
  for(const x of [-1.4,1.4])for(const y of [-1.4,1.4])B(x,y,13.75,.21,.21,2.1,'#293949')
  B(0,0,15.85,3.8,3.8,.55,'#dd442f')
  B(0,0,16.4,2.6,2.6,.6,'#b7362c')
  B(0,-2.52,0,1.5,.15,2.5,'#315472')
  return
 }
 if(t==='container'){
  const color=['#d75537','#198f9a','#42579a','#eb9f32','#a83b42'][s%5]
  B(0,0,0,w,l,h,color)
  for(const side of [-1,1]){
   for(let k=0;k<11;k++)B(-3.6+k*.72,side*1.82,.15,.16,.1,h-.3,color)
   for(const offset of [-1.35,0,1.35])B(side*4.02,offset,.15,.12,.09,h-.3,'#c3ced2')
  }
  B(0,0,h,w+.08,l+.08,.12,color)
  B(-2,-1.9,2.3,2.2,.06,.72,'#f5e9cd')
  return
 }
 if(big.includes(t))return m.building(o)
 if(t==='pyramid'||t==='minipyramid'){
  // four sloping faces with courses of stone (thin darker bands, just proud of the face so they show in 3D too), a
  // dark doorway at the foot of the south face (PLAN-WORLD stage 2: you'll go in), a gold cap on top
  const step=t==='pyramid'?1.55:1.1,cap=h*.87,dh=t==='pyramid'?3.4:2.3,dw=t==='pyramid'?1.7:1.15
  point(m,w/2,l/2,0,h,['#ecc982','#d9ae68','#c8995a','#e0b872'],(ax,ay,bx,by,col,k)=>{
   const dark=shade(col,.84)
   for(let z=step;z<cap;z+=step){const f=(1-z/h)*1.012,g=(1-(z+.13)/h)*1.012;m.poly(dark,ax*f,ay*f,z,bx*f,by*f,z,bx*g,by*g,z+.13,ax*g,ay*g,z+.13)}
   if(k===0){const f=(1-dh/h)*1.006;m.poly('#3a2716',-dw,ay*1.006,0,dw,ay*1.006,0,dw,ay*f,dh,-dw,ay*f,dh);m.poly(shade(col,1.08),-dw*1.4,ay*f,dh,dw*1.4,ay*f,dh,dw*1.4,ay*f*.985,dh+.5,-dw*1.4,ay*f*.985,dh+.5)}
  })
  const k=(1-cap/h)*1.015;point(m,w/2*k,l/2*k,cap,h*1.004,['#ffd65e','#e9b93f','#d3a432','#f2c74c'])
 }else if(t==='obelisk'){
  B(0,0,0,w,l,.5,'#c9a46a');B(0,0,.5,w*.7,l*.7,h-1.9,'#e4c487')
  for(let k=0;k<4;k++)B(0,-l*.35-.02,1.5+k*1.6,.48,.03,.62,'#b48f57')
  point(m,w*.35,l*.35,h-1.4,h,['#ffd45a','#e6b93e','#d3a532','#f0c64a'])
 }else if(t==='column'){
  B(0,0,0,w*1.25,l*1.25,.4,'#d6bd88');B(0,0,.4,w*.8,l*.8,h-.9,'#ecd8a6');B(0,0,h-.5,w*1.3,l*1.3,.5,'#d6bd88')
  for(let k=0;k<3;k++)B(0,0,.9+k*1.35,w*.85,l*.85,.08,'#cdb27e')
 }else if(t==='ruin'){
  B(-w*.24,0,0,w*.5,l,h*.8,'#d9be88');B(w*.3,.1,0,w*.42,l*.8,h*.55,'#c9aa75');B(-.15,0,h*.8,w*.45,l*.7,h*.35,'#e4cb95')
 }else if(t==='mesa'||t==='butte'){
  // red rock in bands, narrowing as it goes up; a flat top
  const cols=['#b55a34','#cf7446','#a94f2f','#d98652','#bf6339'],bands=t==='mesa'?[.28,.12,.3,.1,.2]:[.3,.15,.25,.12,.18]
  let z=0;bands.forEach((f,k)=>{const n=1-k*.055;B(0,0,z,w*n,l*n,h*f,cols[k]);z+=h*f})
  B(0,0,h,w*.76,l*.76,.06,'#e39a63')
 }else if(t==='saloon'){
  // the western town's false fronts: the body, a tall flat front wall above the roof with its sign, a porch roof on
  // posts over the boardwalk, swing doors and windows - a saloon, the sheriff's, the store or the bank (style)
  const f=o.dir?-1:1,kind=s%4,wall=['#b8743f','#9c6a4a','#c48a52','#8f7d6b'][kind],trim=['#7a4524','#5d3d29','#80542f','#5c4f43'][kind],fy=-f*l/2
  const body=()=>{B(0,0,0,w,l,h-2.2,wall);B(0,0,h-2.2,w*.98,l*.96,.25,trim);B(0,fy+f*.2,0,w,.4,h,wall);B(0,fy+f*.24,h-.25,w+.2,.5,.25,trim)}
  const front=()=>{
   B(0,fy-f*.03,h-2,w*.64,.08,1.25,'#f1dcae');m.text(['SALOON','SHERIFF','STORE','BANK'][kind],0,fy-f*.09,h-1.38,.95,'#5a2c14',w*.58)
   B(0,fy-f*1.3,3.1,w,2.6,.18,trim);for(const x of [-w/2+.3,-w/6,w/6,w/2-.3])B(x,fy-f*2.45,0,.22,.22,3.1,trim)
   B(0,fy-f*.05,.35,1.7,.06,1.5,'#5a3418');for(const x of [-w/3,w/3]){B(x,fy-f*.05,1.2,1.7,.06,1.4,'#86c9d6');B(x,fy-f*.05,4.4,1.3,.06,1.2,'#86c9d6')}
  }
  if(facing(m,0,-f)){body();front()}else{front();body()}
 }else if(t==='cabin'){
  // a log cabin: log walls, a steep roof thick with snow, a stone chimney with snow on it, a door and warm windows
  const f=o.dir?-1:1,wall=['#8b5a3c','#7a4f35','#9a6544','#6f4a36'][s%4],wh=h*.5,fy=-f*l/2,hw=w/2+.6,hl=l/2+.6
  const body=()=>{B(0,0,0,w,l,wh,wall);for(let k=1;k<5;k++)ring(m,w,l,wh*k/5,.08,shade(wall,.76),.04)}
  const front=()=>{B(-w*.22,fy-f*.04,0,1.3,.06,2.2,'#4a2e1d');for(const x of [w*.12,w*.33])B(x,fy-f*.04,1.1,1.2,.06,1.05,'#ffd77a')}
  if(facing(m,0,-f)){body();front()}else{front();body()}
  sorted(m,[{c:[0,-hl/2,(wh+h)/2],draw(){m.poly('#f4f8fc',-hw,-hl,wh,hw,-hl,wh,hw,0,h,-hw,0,h);m.poly('#cbd8e4',-hw,-hl,wh,hw,-hl,wh,hw,-hl,wh-.4,-hw,-hl,wh-.4)}},
   {c:[0,hl/2,(wh+h)/2],draw(){m.poly('#e2ebf3',hw,hl,wh,-hw,hl,wh,-hw,0,h,hw,0,h);m.poly('#c2d0dd',hw,hl,wh,-hw,hl,wh,-hw,hl,wh-.4,hw,hl,wh-.4)}},
   {c:[-w/2,0,wh+(h-wh)/3],draw(){m.poly(shade(wall,.8),-w/2,-l/2,wh,-w/2,l/2,wh,-w/2,0,h-.25)}},
   {c:[w/2,0,wh+(h-wh)/3],draw(){m.poly(shade(wall,.9),w/2,l/2,wh,w/2,-l/2,wh,w/2,0,h-.25)}},
   {c:[w*.28,l*.2,h],draw(){B(w*.28,l*.2,h-1.8,1,1,2.3,'#8f8a86');B(w*.28,l*.2,h+.5,1.15,1.15,.3,'#f4f8fc')}}])
 }else if(t==='windmill'){
  // a tower mill: tapering, in its colors (style), a white gallery, the dark cap, a door and a window. The
  // sails are sails(), and in 3D they are NOT drawn here - third.js sets m.noSails and builds them as their
  // own mesh so it can turn them, so this call is the 2D view's only.
  const body=['#9b4a3a','#3f6b8f','#5d7a45','#7a5a8f'][s%4]
  // (the gallery before the tiers above it: drawn after them, its top would cover them)
  B(0,0,0,w,l,2.4,shade(body,.85));B(0,0,2.4,w*.86,l*.86,3.2,body);B(0,0,5.4,w*1.06,l*1.06,.25,'#f2efe6');B(0,0,5.65,w*.74,l*.74,2.95,body);B(0,0,8.6,w*.62,l*.62,2.4,body)
  if(facing(m,0,-1)){B(0,-w*.43-.03,0,1.4,.06,2.2,'#4a2e1d');B(0,-w*.37-.03,6.4,.8,.06,1,'#f6e7b8')}
  point(m,w*.38,l*.42,11,h,['#3a3f4a','#30343e','#282b33','#343842'])
  if(!m.c&&!m.noSails)sails(m,o,.4)
 }else if(t==='gable'){
  // a narrow brick canal house: a stepped gable with white trim on the canal side, tall windows, the door
  const f=o.dir?-1:1,brick=['#9b4a3a','#7a3b30','#b5653f','#5e4a3f','#8a5a44','#a8503a'][s%6],fy=-f*l/2,wh=h-3.4
  const body=()=>{
   B(0,0,0,w,l,wh,brick);B(0,0,wh,w*.98,l*.98,.3,'#f2efe6')
   sorted(m,[{c:[-w/4,0,wh+1.5],draw(){m.poly('#433530',-w/2,-l/2,wh,-w/2,l/2,wh,0,l/2,h-.7,0,-l/2,h-.7)}},{c:[w/4,0,wh+1.5],draw(){m.poly('#55443e',w/2,l/2,wh,w/2,-l/2,wh,0,-l/2,h-.7,0,l/2,h-.7)}}])
  }
  const front=()=>{
   for(let k=0;k<4;k++){const ww=w*(1-k*.22);B(0,fy-f*.05,wh+k*.82,ww,.35,.82,brick);B(0,fy-f*.08,wh+k*.82+.76,ww+.12,.38,.08,'#f2efe6')}
   for(const z of [2.3,4.1])for(const x of [-w*.25,w*.25])B(x,fy-f*.04,z,1.05,.06,1.3,'#cfe8f2')
   B(0,fy-f*.04,wh+.9,.9,.06,1.1,'#cfe8f2');B(0,fy-f*.04,0,1.1,.06,1.95,'#2e3a4a')
  }
  if(facing(m,0,-f)){body();front()}else{front();body()}
 }else if(t==='farmhouse'){
  const wall=['#9b4a3a','#c9b79a','#7a3b30','#e6dccb'][s%4],roof=['#3d5a3a','#4a3b36','#6b4a2a','#2f4a5a'][s%4],wh=2.8
  B(0,0,0,w,l,wh,wall);if(facing(m,0,-1))for(const x of [-w*.3,0,w*.3])B(x,-l/2-.03,.9,1.2,.06,1.2,'#f6f1e3')
  point(m,w/2+.6,l/2+.6,wh,h,[shade(roof,1.1),roof,shade(roof,.85),shade(roof,.95)])
  B(-w*.25,0,h-1.6,.8,.8,1.7,'#7a3b30')
 }else if(t==='cow'){
  const spots=s%2?'#2b2b2b':'#7a4a2a'
  for(const x of [-.75,.75])for(const y of [-.28,.28])B(x,y,0,.2,.2,.6,'#e9e4dc')
  B(0,0,.6,w*.9,l,.65,'#f4f1ea');B(-.3,.12,.97,.55,l*.8,.3,spots);B(.35,-.1,.75,.4,l*.62,.42,spots)
  B(w*.5,0,.95,.55,.55,.5,'#f4f1ea');B(w*.5+.26,0,.92,.24,.42,.24,'#e9a0a0');for(const y of [-.2,.2])B(w*.45,y,1.43,.08,.08,.18,'#dddddd')
 }else if(t==='footbridge'){
  B(0,0,0,w,l,h,'#a77b52');for(const x of [-w/2+.1,w/2-.1])B(x,0,h,.12,l,.8,'#7a5232')
 }else if(t==='policehq'){
  B(0,0,0,w,l,h,'#e8e4da');ring(m,w,l,h*.45,.5,'#2f5fb3');B(0,0,h,w+.2,l+.2,.4,'#3a4a66')
  if(facing(m,0,-1)){B(0,-l/2-.05,0,3,.06,2.8,'#2a3550');for(const x of [-w*.36,-w*.2,w*.2,w*.36])for(const z of [1.2,4.6])B(x,-l/2-.04,z,1.9,.06,1.3,'#9fd0e8');B(0,-l/2-.07,h-1.7,8,.06,1.2,'#2f5fb3');m.text('POLICE',0,-l/2-.11,h-1.1,.95,'#ffffff',7.4)}
  B(w*.3,0,h+.4,2.4,2.4,1.2,'#d8d4ca');B(w*.3-.5,0,h+1.6,.6,.6,.6,'#d93030');B(w*.3+.5,0,h+1.6,.6,.6,.6,'#2f6fe0')
 }else if(t==='firehall'){
  B(0,0,0,w,l,h,'#b23a2e');B(0,0,h,w+.2,l+.2,.4,'#6b2a22');B(w/2-2,l/2-2,h,3,3,5,'#b23a2e');B(w/2-2,l/2-2,h+5,3.4,3.4,.4,'#6b2a22')
  if(facing(m,0,-1)){for(const x of [-w/3,0,w/3]){B(x,-l/2-.05,0,5,.06,4.6,'#f2efe6');B(x,-l/2-.07,.1,4.4,.06,4.2,'#8a2a20');for(let k=1;k<5;k++)B(x,-l/2-.09,k*.9,4.4,.04,.08,'#6b2a22')}B(0,-l/2-.07,h-1.5,6,.06,1.1,'#f2efe6');m.text('FIRE',0,-l/2-.11,h-.95,1,'#b23a2e',5)}
 }else if(t==='hospital'){
  B(0,0,0,w,l,h,'#f4f6f8');for(let k=1;k<4;k++)ring(m,w,l,k*h/4-1,1.2,'#8ec5e8')
  B(0,0,h,w+.2,l+.2,.3,'#c9d2da');B(0,0,h+.3,8,8,.05,'#4b5161');for(const x of [-1.1,1.1])B(x,0,h+.36,.5,3.4,.02,'#ffffff');B(0,0,h+.36,2.2,.5,.02,'#ffffff')
  if(facing(m,0,-1)){B(0,-l/2-.05,0,4,.06,2.8,'#9fd0e8');const z=h-3.6;B(0,-l/2-.07,z,2.8,.06,.9,'#e03a3a');B(0,-l/2-.07,z-.95,.9,.06,2.8,'#e03a3a');B(0,-l/2-1.6,3,8,3.1,.3,'#c9d2da');for(const x of [-3.6,3.6])B(x,-l/2-2.9,0,.25,.25,3,'#c9d2da')}
 }else if(t==='school'){
  B(0,0,0,w,l,h,'#c26b4a');ring(m,w,l,h-.6,.4,'#f2efe6');B(0,0,h,w+.2,l+.2,.3,'#5a5048')
  B(0,-l/2+1.6,h,3.4,3,3.4,'#c26b4a');point(m,1.9,1.7,h+3.4,h+5.4,['#5a5048','#4f463f','#463e38','#544a43'])
  if(facing(m,0,-1)){B(0,-l/2-.05,0,3,.06,2.6,'#3a4a5a');for(const x of [-w*.38,-w*.24,-w*.1,w*.1,w*.24,w*.38])for(const z of [1,4])B(x,-l/2-.04,z,2,.06,1.6,'#cfe8f2');B(0,-l/2+.05,h+1.4,1.4,.06,1.4,'#f2efe6');B(0,-l/2-.07,3,7,.06,.9,'#f2efe6');m.text('SCHOOL',0,-l/2-.11,3.45,.8,'#3a4a5a',6.6)}
 }else if(t==='canopy'){
  for(const x of [-w/2+1,w/2-1])for(const y of [-l/2+1,l/2-1])B(x,y,0,.45,.45,h-.6,'#d8d4ca')
  B(0,0,h-.7,w,l,.7,'#f2efe6');ring(m,w,l,h-.65,.35,'#e03a3a')
 }else if(t==='pump'){
  B(0,0,0,w*1.3,l*1.2,.2,'#c9c2b2');B(0,0,.2,w,l,h-.2,'#e03a3a');B(0,-l/2-.03,h*.6,w*.7,.04,.4,'#1b2a3a');B(0,0,h,w*1.05,l*1.05,.15,'#f2efe6');B(w/2+.06,0,.6,.08,.08,.8,'#222222')
 }else if(t==='mart'){
  B(0,0,0,w,l,h,'#f2efe6');ring(m,w,l,h-1,.9,'#e03a3a');if(facing(m,0,-1)){B(0,-l/2-.05,0,5,.06,2.6,'#9fd0e8');m.text('MART',0,-l/2-.11,h-.5,.8,'#ffffff',4)}
 }else if(t==='pricesign'){
  B(0,0,0,.4,.4,h-2.4,'#8a9099');B(0,0,h-2.4,w,l,2.4,'#e03a3a');B(0,-l/2-.03,h-1.8,w*.8,.04,1.4,'#1b2a3a')
 }else if(t==='crane'){
  const y='#f2b705',n=12,sh=(h-.8)/n;B(0,0,0,w*1.4,l*1.4,.8,'#8a9099')
  for(let k=0;k<n;k++){for(const [x,yy] of [[-1,-1],[1,-1],[-1,1],[1,1]])B(x*w/2,yy*l/2,.8+k*sh,.16,.16,sh,y);B(0,0,.8+k*sh+sh-.15,w,l,.15,y)}
  B(5,0,h,16,1,.8,y);B(-4,0,h-.4,5,1.6,1.4,'#6b7280');B(0,0,h+.8,1,1,4,y);B(1.2,0,h-1.6,1.6,1.6,1.6,'#f2efe6')
  L('#333333',.05,12,0,h,12,0,h-9);B(12,0,h-9.4,.8,.8,.4,'#333333')
 }else if(t==='scaffold'){
  const g='#8a9099';for(let f=0;f<4;f++){const z=f*h/4;B(0,0,z,w,l,.35,'#b8b0a0');for(const x of [-w/2,0,w/2])for(const yy of [-l/2,l/2])B(x,yy,z+.35,.35,.35,h/4-.35,g)}
  B(0,0,h,w,l,.35,'#b8b0a0');for(let k=0;k<6;k++)L('#c9a227',.05,-w/2+k*w/5,-l/2-.3,0,-w/2+k*w/5,-l/2-.3,h*.75)
 }else if(t==='girders'){
  for(let k=0;k<3;k++)B(0,(k-1)*.62,0,w,.45,.35+(k===1?.35:0),'#a0522d')
 }else if(t==='parkade'){
  // a parking garage: decks on pillars, cars parked on them
  const c='#b8b4aa',lv=3,dh=h/lv,cars=['#d94040','#3a7bd5','#e0c020','#2f9e5a','#f2efe6','#555b66']
  for(let k=0;k<lv;k++){
   B(0,0,k*dh,w,l,.5,k?c:shade(c,.92))
   for(let n=0;n<6;n++){const x=-w/2+3+n*(w-6)/5;B(x,-l/2+4,k*dh+.5,2,4,1.3,cars[(n+k*2)%6]);if((n+k)%2)B(x,l/2-4,k*dh+.5,2,4,1.3,cars[(n+k)%6])}
   for(const x of [-w/2+.4,0,w/2-.4])for(const y of [-l/2+.4,0,l/2-.4])B(x,y,k*dh+.5,.6,.6,dh-.5,shade(c,.85))
  }
  B(0,0,h,w,l,.5,c);ring(m,w,l,h,1,shade(c,.9))
 }else if(t==='skyscraper'){
  // a downtown tower: glass in floor bands, setbacks near the top, a crown and a beacon; four kinds (style)
  const k=s%4,glass=['#4f8fc0','#3d8a7a','#2f3a4f','#c9a86a'][k],frame=['#dfe6ee','#c8d6d0','#1c2230','#8a6a3a'][k]
  let z=0;for(const [f,hh] of [[1,.62],[.82,.24],[.62,.14]]){const tw=w*f,tl=l*f,th=h*hh;B(0,0,z,tw,tl,th,glass);for(let q=1;q<th/3.2;q++)ring(m,tw,tl,z+q*3.2,.25,frame,.03);z+=th}
  const light=['#82f4ff','#83ffd7','#ff6094','#ffe497'][k]
  for(const sign of [-1,1]){
   for(let i=-1-k;i<=1+k;i++){
    const offset=i*.44/(1+k)
    B(w*offset,sign*(l/2+.1),0,.42,.38,h*.62,frame)
    B(sign*(w/2+.1),l*offset,0,.38,.42,h*.62,frame)
   }
   B(sign*w*.31,0,h*.86,.24,l*.62,.45,light)
  }
  ring(m,w*.82,l*.82,h*.85,.38,light,.14)
  B(0,-l/2-1,3.7,8,2.4,.32,frame)
  B(0,-l/2-2.21,3.76,8,.08,.14,light)
  // the roof (you can go up there - inside.js): a low ledge, a helipad (the helicopter and the stair hut are their
  //  own things: world.js roofOf)
  const rw=w*.62,rl=l*.62
  for(const [x,y,ww,ll] of [[0,rl/2-.15,rw,.3],[0,-rl/2+.15,rw,.3],[rw/2-.15,0,.3,rl],[-rw/2+.15,0,.3,rl]])B(x,y,h,ww,ll,.5,frame)
  for(let k=0;k<20;k++){const a=k/20*Math.PI*2,b=(k+1)/20*Math.PI*2,r0=3.7,r1=4.1;m.poly('#ffd23f',Math.cos(a)*r0-1,Math.sin(a)*r0-1.2,h+.05,Math.cos(b)*r0-1,Math.sin(b)*r0-1.2,h+.05,Math.cos(b)*r1-1,Math.sin(b)*r1-1.2,h+.05,Math.cos(a)*r1-1,Math.sin(a)*r1-1.2,h+.05)}
  B(-2.2,-1.2,h+.04,.45,2.6,.03,white);B(.2,-1.2,h+.04,.45,2.6,.03,white);B(-1,-1.2,h+.04,2.4,.45,.03,white)
 }else if(t==='haunted'){
  // a dark mansion: two storeys, a steep roof, a corner tower with a pointed cap, boarded-up and glowing windows
  const wall='#4a3f55',trim='#2a2433',hw=w/2+.4,hl=l/2+.5,wh=h*.6
  B(0,0,0,w,l,wh,wall);ring(m,w,l,wh*.5,.25,trim)
  if(facing(m,0,-1)){B(-w*.15,-l/2-.05,0,1.6,.06,2.6,'#1a1520');for(const x of [-w*.35,w*.12,w*.35])for(const z of [1.3,wh*.6])B(x,-l/2-.05,z,1.2,.06,1.4,(x>0)===(z>2)?'#ffd36a':'#2a2433');B(w*.12,-l/2-.08,wh*.6+.6,1.3,.04,.16,'#6b5a3a')}
  sorted(m,[{c:[0,-hl/2,(wh+h)/2],draw(){m.poly('#2f2838',-hw,-hl,wh,hw,-hl,wh,hw,0,h,-hw,0,h)}},{c:[0,hl/2,(wh+h)/2],draw(){m.poly('#262030',hw,hl,wh,-hw,hl,wh,-hw,0,h,hw,0,h)}},
   {c:[-w/2,0,wh+(h-wh)/3],draw(){m.poly(shade(wall,.8),-w/2,-l/2,wh,-w/2,l/2,wh,-w/2,0,h-.2)}},{c:[w/2,0,wh+(h-wh)/3],draw(){m.poly(shade(wall,.9),w/2,l/2,wh,w/2,-l/2,wh,w/2,0,h-.2)}}])
  B(w/2-1.5,-l/2+1.5,0,3,3,h+2,wall);point(m,1.9,1.9,h+2,h+6,['#2f2838','#262030','#1f1a28','#2a2433']);if(facing(m,0,-1))B(w/2-1.5,-l/2-.05,h-1,.9,.06,1.2,'#ffd36a')
 }else if(t==='grave'){
  B(0,0,0,w,l,h*.75,'#8a8a90');B(0,0,h*.75,w*.7,l,h*.25,'#8a8a90');B(0,-l/2-.02,h*.5,w*.4,.02,.08,'#5a5a60');B(0,-l/2-.02,h*.38,.08,.02,.4,'#5a5a60')
 }else if(t==='ironfence'){
  B(0,0,h-.3,w,.08,.08,'#222222');B(0,0,.3,w,.08,.08,'#222222');for(let k=0;k<8;k++)B(-w/2+k*w/7,0,0,.07,.07,h,'#222222')
 }else if(t==='flag'){
  // THE POLE ONLY. The cloth is drawn per frame in happenings.js so that it can move.
  //
  // The mechanism, stated exactly, because a vaguer version of it led me to a wrong conclusion
  // elsewhere: third.js builds ONE mesh per chunk and keeps it (`if(e&&e.ver===ver)return e`),
  // rebuilding only when the chunk's version changes. Everything prop() draws is baked into that
  // mesh - with its REAL world position, so appearance that depends on WHERE a thing is works
  // perfectly. What cannot work is appearance that depends on WHEN: the mesh is not rebuilt per
  // frame, so nothing in this path animates.
  //
  // (Do not confuse that with third.js's looseGeo, which builds a prop at x:0,y:0 - that one is
  // only for g.loose, debris knocked flying, and reasoning from it about static items is wrong.)
  //
  // A flag that does not move is the most obviously wrong static object a game can have.
  B(0,0,0,.18,.18,h,'#c9ccd2');B(0,0,h,.26,.26,.16,'#e8c24a')
 }else if(t==='barracks'){
  // A barrack block is 15 m long and 8 m deep and sleeps a platoon, so it has two floors of bunks.
  // Its eaves were 3.8 m with one band of windows, which on that footprint read as a very long garden
  // shed. The floors are counted off the wall rather than typed in, so if the size table changes again
  // the windows follow instead of leaving a blank storey (3.1 m is this model's own floor-to-floor;
  // building() uses 3.34, but this facade's windows start lower).
  const floors=Math.max(1,Math.round((h-.6)/3.1))
  B(0,0,0,w,l,h-.6,'#6f7752');B(0,0,h-.6,w+.3,l+.3,.6,'#4f553b')
  if(facing(m,0,-1)){
   B(0,-l/2-.03,0,1.4,.06,2.2,'#3a3f2c')
   for(let j=0;j<floors;j++)for(const x of [-w*.35,-w*.18,w*.18,w*.35])B(x,-l/2-.03,1.3+j*3.1,1.4,.06,.9,'#cfe0e6')
   for(let j=1;j<floors;j++)B(0,-l/2-.05,j*3.1+.52,w,.05,.18,'#4f553b')
  }
 }else if(t==='hangar'){
  B(0,0,0,w,l,h*.45,'#7d8691');for(let k=0;k<5;k++)B(0,0,h*.45+k*h*.11,w*(1-k*.18),l+.2,h*.11,k%2?'#8f98a3':'#97a0ab')
  if(facing(m,0,-1)){B(0,-l/2-.05,0,w*.72,.06,h*.5,'#4d5560');for(let k=1;k<6;k++)B(-w*.36+k*w*.12,-l/2-.07,0,.08,.04,h*.5,'#3d444d');B(0,-l/2-.07,h*.58,w*.3,.04,.7,'#f6f1e3')}
 }else if(t==='watchtower'){
  for(const x of [-1,1])for(const y of [-1,1])B(x*1.2,y*1.2,0,.25,.25,h-2.4,'#6b5236')
  B(0,0,h-2.4,w,l,.25,'#7a5d3e');for(const [x,y,ww,ll] of [[0,-l/2,w,.1],[0,l/2,w,.1],[-w/2,0,.1,l],[w/2,0,.1,l]])B(x,y,h-2.15,ww,ll,.9,'#7a5d3e')
  for(const x of [-1,1])for(const y of [-1,1])B(x*1.45,y*1.45,h-2.15,.15,.15,1.9,'#6b5236')
  point(m,w/2+.4,l/2+.4,h-.3,h+.9,['#4f553b','#454a33','#3c402c','#4a4f37'])
 }else if(t==='tank'){
  const c='#5d6b3c';for(const y of [-1,1])B(0,y*(l/2-.45),0,w,.9,1,'#2f3324')
  B(0,0,.55,w*.92,l*.72,.9,c);B(-.3,0,1.45,w*.45,l*.55,.75,shade(c,1.08));B(w*.32,0,1.75,w*.6,.32,.3,'#4a5530')
 }else if(t==='solar'){
  for(const x of [-w*.4,w*.4])B(x,0,0,.15,.15,h*.6,'#8a9099')
  m.poly('#24456b',-w/2,-l/2,h*.35,w/2,-l/2,h*.35,w/2,l/2,h,-w/2,l/2,h)
  for(let k=1;k<4;k++){const x=-w/2+w*k/4;m.poly('#6f8fb8',x-.03,-l/2+.02,h*.35+.01,x+.03,-l/2+.02,h*.35+.01,x+.03,l/2-.02,h+.01,x-.03,l/2-.02,h+.01)}
 }else if(t==='sandbag'){
  for(let k=0;k<2;k++)for(let n=0;n<3;n++)B(-w/3+n*w/3,0,k*.5,w/3-.06,l,.5,(k+n)%2?'#b9a27a':'#c7b089')
 }else if(t==='target'){
  for(const x of [-.6,.6])B(x,0,0,.12,.12,1.2,'#6b5236');B(0,0,1.1,w,.12,1.1,'#f6f1e3');B(0,-.07,1.35,.8,.02,.6,'#d93030');B(0,-.08,1.55,.35,.02,.2,'#f6f1e3')
 }else if(t==='mesh'){
  for(const x of [-w/2,w/2])B(x,0,0,.12,.12,h,'#7d8792');B(0,0,h-.1,w,.08,.08,'#7d8792')
  for(let k=0;k<6;k++){const x=-w/2+k*w/6;L('#a4adb8',.04,x,0,0,x+w/6,0,h-.1);L('#a4adb8',.04,x+w/6,0,0,x,0,h-.1)}
 }else if(t==='loco'){
  for(const y of [-l/2+2,0,l/2-2])for(const x of [-1,1])B(x*1.15,y,0,.35,1.6,.9,'#2b2b2b')
  B(0,0,.8,w,l,1.6,'#4f5a3a');B(0,l*.25,2.4,w*.85,l*.45,1.8,'#5d6b3c');B(0,-l*.2,2.4,w*.6,l*.5,1.1,'#56623a');B(0,-l*.38,3.5,.6,.6,.9,'#2b2b2b')
  if(facing(m,0,1))B(0,l/2+.03,2.9,w*.6,.06,.8,'#cfe0e6')
 }else if(t==='flatcar'){
  for(const y of [-l/2+1.5,l/2-1.5])for(const x of [-1,1])B(x*1.1,y,0,.35,1.4,.8,'#2b2b2b')
  B(0,0,.8,w,l,.5,'#6b5a45');for(const y of [-3,3])B(0,y,1.3,w*.8,3.2,1.1,'#7a6a3a')
 }else if(t==='keep'){
  const st='#a8a091';B(0,0,0,w,l,h,st);for(let k=1;k<5;k++)ring(m,w,l,h*k/5,.12,shade(st,.88))
  for(let k=0;k<6;k++){const a=-w/2+.7+k*(w-1.4)/5;for(const y of [-l/2+.4,l/2-.4])B(a,y,h,.9,.8,1,st);for(const x of [-w/2+.4,w/2-.4])B(x,a,h,.8,.9,1,st)}
  if(facing(m,0,-1)){B(0,-l/2-.04,0,3,.06,4.2,'#4a3526');B(0,-l/2-.05,3.6,3.4,.06,.6,shade(st,.8));for(const x of [-w*.3,w*.3])for(const z of [6,10])B(x,-l/2-.04,z,.7,.06,1.5,'#2a2530')}
 }else if(t==='turret'){
  const st='#a39b8c';B(0,0,0,w,l,h,st);for(let k=1;k<4;k++)ring(m,w,l,h*k/4,.12,shade(st,.88))
  if(facing(m,0,-1))B(0,-l/2-.04,h*.6,.5,.06,1.2,'#2a2530')
  point(m,w/2+.4,l/2+.4,h,h+4.5,['#3a5fa8','#30508f','#284478','#355798'])
  B(0,0,h+4.4,.1,.1,1.2,'#5a4632');B(.45,0,h+5.1,.8,.06,.5,'#d93030')
 }else if(t==='wall'){
  const st='#a8a091',along=w>l,len=along?w:l,n=Math.round(len/1.6);B(0,0,0,w,l,h,st);ring(m,w,l,h*.55,.12,shade(st,.88))
  for(let k=0;k<n;k+=2){const a=-len/2+.5+k*(len-1)/(n-1);if(along)B(a,0,h,.8,l,.9,st);else B(0,a,h,w,.8,.9,st)}
 }else if(t==='tudor'){
  // a half-timbered house: white plaster crossed with dark beams, a steep roof (thatch or tiles), a door, small windows
  const f=o.dir?-1:1,roof=['#b98a4a','#8a4a3a','#7a6a5a','#a07a3a'][s%4],wh=h*.55,fy=-f*l/2,hw=w/2+.5,hl=l/2+.6
  const body=()=>{B(0,0,0,w,l,wh,'#f2ece0');ring(m,w,l,0,.5,'#7d7365',.04)}
  const front=()=>{for(let k=0;k<5;k++)B(-w/2+.12+k*(w-.24)/4,fy-f*.05,0,.25,.06,wh,'#4a3526');B(0,fy-f*.06,wh*.5,w,.06,.22,'#4a3526');B(0,fy-f*.06,wh-.15,w,.06,.2,'#4a3526')
   B(-w*.2,fy-f*.07,0,1.1,.06,2,'#5a3a22');B(w*.22,fy-f*.07,1.1,1,.06,.9,'#f6e7b8');for(const x of [-w*.25,w*.25])B(x,fy-f*.07,wh*.62,.9,.06,.8,'#f6e7b8')}
  if(facing(m,0,-f)){body();front()}else{front();body()}
  sorted(m,[{c:[0,-hl/2,(wh+h)/2],draw(){m.poly(roof,-hw,-hl,wh,hw,-hl,wh,hw,0,h,-hw,0,h)}},{c:[0,hl/2,(wh+h)/2],draw(){m.poly(shade(roof,.85),hw,hl,wh,-hw,hl,wh,-hw,0,h,hw,0,h)}},
   {c:[-w/2,0,wh+(h-wh)/3],draw(){m.poly('#e6dfd0',-w/2,-l/2,wh,-w/2,l/2,wh,-w/2,0,h-.2)}},{c:[w/2,0,wh+(h-wh)/3],draw(){m.poly('#f2ece0',w/2,l/2,wh,w/2,-l/2,wh,w/2,0,h-.2)}}])
 }else if(t==='stall'){
  const c=['#d93030','#2e86c1','#d4a017','#2f9e5a'][s%4]
  for(const x of [-w/2+.15,w/2-.15])for(const y of [-l/2+.15,l/2-.15])B(x,y,0,.15,.15,h-.3,'#6b5236')
  B(0,0,0,w,l*.6,1,'#8a6a46');for(let k=0;k<3;k++)B(-w/3+k*w/3,0,1,.6,.6,.3,['#e85d3a','#ffd23f','#7cc24a'][k])
  if(!m.c){
   for(let j=0;j<3;j++){
    const x=(j-1)*w/3
    B(x,-.52,1,.93,.44,.18,'#b08757')
    for(let k=0;k<3;k++)B(x+(k-1)*.26,-.52,1.17,.23,.26,.22,['#ef6941','#ffda54','#98c447'][(j+s)%3])
    B(x,-l*.31,.56,.59,.06,.31,white)
    B(x,-l*.31-.04,.69,.31,.04,.05,ink)
   }
   for(let k=0;k<6;k++)B(-w/2+(k+.5)*w/6,-l*.5-.28,h-.92,w/6,.07,.33,k%2?white:c)
  }
  for(let k=0;k<6;k++)m.poly(k%2?'#f6f1e3':c,-w/2+k*w/6,-l/2-.3,h-.6,-w/2+(k+1)*w/6,-l/2-.3,h-.6,-w/2+(k+1)*w/6,l/2,h,-w/2+k*w/6,l/2,h)
 }else if(t==='banner'){
  const c=['#d93030','#2e86c1','#d4a017','#6a3d9a'][s%4];B(0,0,0,.25,.25,h,'#5a4632');B(0,0,h,.4,.4,.3,'#d4a017')
  B(.65,0,h-2.3,1.2,.06,2.1,c);B(.65,-.04,h-1.5,.5,.02,.5,'#f6e7b8')
 }else if(t==='ginger'){
  // a gingerbread house: ginger walls with white icing trim, a roof of pink and white candy tiles, a gumdrop on the
  // ridge, a candy-cane door frame, round windows
  const f=o.dir?-1:1,wall=['#b8763a','#a8652e','#c4874a','#9c5e30'][s%4],tile=['#ff8fb8','#9ad8ff','#b7f09a','#ffd166'][s%4],wh=h*.52,fy=-f*l/2,hw=w/2+.5,hl=l/2+.5
  const body=()=>{B(0,0,0,w,l,wh,wall);for(const z of [.05,wh-.25])ring(m,w,l,z,.22,'#fff7f0')}
  const front=()=>{B(0,fy-f*.04,0,1.4,.06,2.4,'#5a2e14');for(const x of [-.8,.8])B(x,fy-f*.06,0,.22,.06,2.6,'#ff4d6d');B(0,fy-f*.06,2.5,1.8,.06,.22,'#fff7f0')
   for(const x of [-w*.3,w*.3]){B(x,fy-f*.04,1.2,1.1,.06,1.1,'#fff3b0');B(x,fy-f*.06,1.7,1.3,.06,.12,'#fff7f0')}}
  if(facing(m,0,-f)){body();front()}else{front();body()}
  sorted(m,[{c:[0,-hl/2,(wh+h)/2],draw(){m.poly(tile,-hw,-hl,wh,hw,-hl,wh,hw,0,h,-hw,0,h);for(let k=1;k<4;k++){const z=wh+(h-wh)*k/4,y=-hl*(1-k/4);m.poly('#fff7f0',-hw,y,z,hw,y,z,hw,y+.15,z+.08,-hw,y+.15,z+.08)}}},
   {c:[0,hl/2,(wh+h)/2],draw(){m.poly(shade(tile,.86),hw,hl,wh,-hw,hl,wh,-hw,0,h,hw,0,h)}},
   {c:[-w/2,0,wh+(h-wh)/3],draw(){m.poly(shade(wall,.82),-w/2,-l/2,wh,-w/2,l/2,wh,-w/2,0,h-.2)}},
   {c:[w/2,0,wh+(h-wh)/3],draw(){m.poly(shade(wall,.92),w/2,l/2,wh,w/2,-l/2,wh,w/2,0,h-.2)}},
   {c:[0,0,h+.3],draw(){B(0,0,h-.1,1.1,1.1,.8,['#ff4d6d','#4dd9ff','#7cff6b','#ffd23f'][s%4])}}])
 }else if(t==='lollipop'){
  const cols=[['#ff4d6d','#fff7f0'],['#4dd9ff','#fff7f0'],['#ffd23f','#ff8c42'],['#9b5de5','#f15bb5'],['#7cff6b','#00bbf9']][s%5]
  B(0,0,0,.18,.18,h-1.4,'#fff7f0');for(let k=0;k<5;k++){const d=2.4-k*.42;B(0,0,h-1.6+k*.02,d,.3,d,cols[k%2])}
 }else if(t==='candycane'){
  for(let k=0;k<8;k++)B(0,0,k*h/9,.32,.32,h/9,k%2?'#fff7f0':'#ff3b4e')
  for(let k=0;k<4;k++)B(.25+k*.22,0,h-.2+Math.sin(k/3*Math.PI)*.5,.3,.3,.3,k%2?'#fff7f0':'#ff3b4e')
 }else if(t==='gumdrop'){
  const c=['#ff4d6d','#4dd9ff','#7cff6b','#ffd23f','#9b5de5'][s%5];B(0,0,0,w,l,h*.55,c);B(0,0,h*.55,w*.75,l*.75,h*.3,shade(c,1.08));B(0,0,h*.85,w*.42,l*.42,h*.15,shade(c,1.16))
 }else if(t==='cupcake'){
  // a giant cupcake: a ridged wrapper, swirls of frosting, sprinkles, a cherry
  const wrap=['#ff8fb8','#9ad8ff','#ffd166','#b7f09a'][s%4],frost=['#fff0f6','#ffe1ef','#e8f7ff','#fff5d6'][s%4]
  B(0,0,0,w*.82,l*.82,h*.42,wrap);for(let k=-3;k<=3;k++){B(k*w*.11,-l*.41-.03,0,.25,.06,h*.42,shade(wrap,.85));B(-l*.41-.03,k*w*.11,0,.06,.25,h*.42,shade(wrap,.9))}
  for(let k=0;k<4;k++){const f=1-k*.22;B(0,0,h*.42+k*h*.13,w*f,l*f,h*.13,k%2?shade(frost,.95):frost)}
  for(let k=0;k<14;k++){const a=k*2.4,d=(k%4+1)*.7;B(Math.cos(a)*d,Math.sin(a)*d,h*.42+(4-k%4)*h*.13-.02,.35,.12,.1,['#ff4d6d','#4dd9ff','#ffd23f','#7cff6b','#9b5de5'][k%5])}
  B(0,0,h*.94,.8,.8,.7,'#d90429');B(0,0,h*.94+.7,.08,.08,.5,'#2d6a4f')
 }else if(t==='icecream'){
  const sc=[['#fff3e0','#ff8fb8','#7b4a2a'],['#b7f09a','#fff3e0','#ff8fb8'],['#9ad8ff','#ffd166','#fff3e0'],['#7b4a2a','#ff8fb8','#b7f09a'],['#ffd166','#9b5de5','#fff3e0']][s%5]
  B(0,0,0,.5,.5,1.2,'#d4a056');B(0,0,1.2,.9,.9,1,'#e0b068');B(0,0,2.2,1.3,1.3,.15,'#c48a44')
  for(let k=0;k<3;k++)B(0,0,2.35+k*.62,1.5-k*.25,1.5-k*.25,.62,sc[k]);B(0,0,4.2,.3,.3,.3,'#d90429')
 }else if(t==='cotton'){
  B(0,0,0,.16,.16,h-1.8,'#fff7f0');const c=['#ffb3d1','#a9def9','#fde2e4','#e4c1f9','#ffc8dd'][s%5]
  B(0,0,h-2.2,2.4,2.4,1.4,c);B(.3,-.2,h-1.1,1.8,1.8,1,shade(c,1.06));B(-.3,.3,h-1.6,1.6,1.6,1,shade(c,.96))
 }else if(t==='volcano'){
  // a stepped cone of dark rock, lava running down the faces you can see, the crater glowing at the top (its smoke:
  // game.js)
  const n=7,cols=['#4a3f3f','#433838','#3d3333','#463b3b']
  for(let k=0;k<n;k++){const f=1-k/n*.82;B(0,0,k*h/n,w*f,l*f,h/n+.01,cols[k%4])}
  for(const [dx,dy] of [[0,-1],[1,0],[-1,0],[0,1]])if(facing(m,dx,dy))for(let k=0;k<n-1;k++){
   const f=1-k/n*.82,e=f*w/2+.04,a=k%2?1.4:-1.1;B(dx*e+dy*a,dy*e+dx*a,k*h/n,dx?.08:1.2,dy?.08:1.2,h/n+.02,k%3?'#ff7a2a':'#ffa53a')
  }
  const top=1-.82*(n-1)/n;B(0,0,h,w*top*.72,l*top*.72,.06,'#ff8a2a');B(0,0,h+.05,w*top*.45,l*top*.45,.05,'#fff0a0')
 }else if(t==='crag'){
  const band=['#59474a','#745456','#493c44','#8d6258','#423944']
  B(0,0,-3,w,l,3+h*.37,band[s%5])
  B(0,0,h*.36,w*.95,l*.97,h*.35,band[(s+1)%5])
  B(.2,0,h*.7,w*.81,l*.9,h*.25,band[(s+2)%5])
  B(.2,0,h*.94,w*.88,l*.96,h*.06,'#ae8171')
  for(const side of [-1,1]){
   B(side*w*.45,-.6,-1,w*.23,l*.41,h*.58+1,'#42363e')
   B(side*w*.49,1,-1,.22,.42,h*.34+1,'#ff793d')
  }
 }else if(t==='basalt'){
  B(0,0,0,w,l,h*.7,'#3d3638');B(.2,-.1,h*.55,w*.62,l*.6,h*.45,'#4a4244');B(-.4,.3,0,w*.45,l*.4,h*.4,'#332d2f')
 }else if(t==='vent'){
  B(0,0,0,w,l,h,'#5a5350');B(0,0,h,w*.5,l*.5,.02,'#221d1e')
 }else if(t==='spike'){
  B(0,0,0,w*1.1,l*1.1,.3,'#2a2530');point(m,w/2,l/2,.3,h,['#2b2633','#1f1b26','#18141e','#252030'])
 }else if(t==='snowpine'){
  B(0,0,0,.64,.66,2.6,'#7b5236')
  for(let i=0;i<3;i++){const d=4.3-i*1.2,z=1.7+i*1.3;B(0,0,z,d,d,1.35,['#1f6b50','#2a7a55','#3a8c5e'][i]);B(0,0,z+1.35,d*.82,d*.82,.22,'#f4f8fc')}
  B(0,0,5.6,.9,.9,.8,'#f4f8fc')
 }else if(t==='snowman'){
  B(0,0,0,1.3,1.3,1,'#f6f9fc');B(0,0,1,.95,.95,.75,'#eef3f8');B(0,0,1.75,.66,.66,.55,'#f6f9fc')
  B(0,0,1.62,.99,.99,.15,['#d94040','#3a7bd5','#2f9e5a','#e0a020'][s%4])
  B(0,-.37,1.98,.13,.42,.11,'#ff8a2a');B(0,0,2.3,.52,.52,.06,'#222');B(0,0,2.36,.34,.34,.42,'#222')
  for(const x of [-.14,.14])B(x,-.34,2.1,.08,.04,.08,'#222');for(let k=0;k<3;k++)B(0,-.49,1.12+k*.21,.09,.04,.09,'#222')
 }else if(t==='skilift'){
  B(0,0,0,.9,.9,.5,'#9aa3ad');B(0,0,.5,.45,.45,h-.9,'#7d8792');B(0,0,h-.4,.4,l,.3,'#5f6a76')
  for(const y of [-l/2+.25,l/2-.25]){const c=y>0?'#3a7bd5':'#d94040';B(0,y,h-.6,.5,.5,.3,'#3b4652');B(0,y,h-3.3,.08,.08,2.7,'#3b4652');B(0,y,h-3.7,1.1,.9,.35,c);B(0,y+(y>0?.4:-.4),h-3.35,1.1,.15,.75,c)}
 }else if(t==='woodpile'){
  // The cap used to be snow unconditionally, because the only woodpile in the game stood beside a
  // cabin in a snow village. Putting log piles on the forest floor of temperate and autumn woods
  // made every one of them snow-capped in high summer. Snow now needs saying: o.snow. Everything
  // else gets a tarp, which is what is actually over a woodpile that is not under snow.
  for(let k=0;k<3;k++)B(0,0,k*.32,w-k*.25,l,.32,k%2?'#8a5a36':'#9b6a42');B(0,0,.96,w-.6,l*.9,.15,o.snow?'#f4f8fc':'#6e6a59')
 }else if(t==='hut'){
  B(0,0,0,w,l,h*.68,['#c0392b','#2e86c1','#d4a017','#7d3c98'][s%4]);point(m,w/2+.25,l/2+.25,h*.68,h,['#f4f8fc','#e3ecf4','#d6e2ec','#eef3f8'])
  // A 2.1 m door. It was .8 x 1.5 - and the player is 1.7 m, so the door on this hut was two hand's
  // breadths shorter than the person meant to walk through it. The walls are h*.68, which is why the
  // size table had to go to 3.9 as well: at 2.5 the walls themselves were 1.7 m, the player's own height.
  if(facing(m,0,-1))B(0,-l/2-.03,0,.9,.06,2.1,'#3a2a1c')
 }else if(t==='sled'){
  B(0,0,.2,w,l,.12,'#c0392b');for(const y of [-.3,.3])B(0,y,0,w,.08,.2,'#555b66')
 }else if(t==='watertower'){
  for(const x of [-1,1])for(const y of [-1,1])B(x*1.5,y*1.5,0,.3,.3,6.4,'#7a5232')
  B(0,-1.5,2.6,3.3,.12,.12,'#7a5232');B(-1.5,0,4.5,.12,3.3,.12,'#7a5232')
  B(0,0,6.4,w,l,2.6,'#9b6a42');for(const z of [6.8,7.8,8.7])ring(m,w,l,z,.15,'#4f3a2a',.04)
  point(m,w/2+.2,l/2+.2,9,h,['#7d5a3c','#6c4d33','#5d422c','#735237'])
 }else if(t==='tent'){
  // a canvas ridge tent: two striped slopes, the ends, a dark doorway
  const hw=w/2,hl=l/2,c1=['#efe3c8','#e9cf9b','#f3e2c4','#e5d6b8'][s%4],c2=['#c4512f','#3c7ca8','#c69a2f','#7d5aa8'][s%4]
  sorted(m,[{c:[0,-hl/2,h/2],draw(){m.poly(c1,-hw,-hl,0,hw,-hl,0,hw,0,h,-hw,0,h);for(let k=-1;k<=1;k+=2)m.poly(c2,k*hw*.5-.3,-hl*1.004,0,k*hw*.5+.3,-hl*1.004,0,k*hw*.5+.3,-.02,h*1.004,k*hw*.5-.3,-.02,h*1.004)}},
   {c:[0,hl/2,h/2],draw(){m.poly(shade(c1,.86),hw,hl,0,-hw,hl,0,-hw,0,h,hw,0,h)}},
   {c:[-hw,0,h/3],draw(){m.poly(shade(c1,.78),-hw,-hl,0,-hw,hl,0,-hw,0,h);m.poly('#3b2a1c',-hw*1.004,-.7,0,-hw*1.004,.7,0,-hw*1.004,0,h*.7)}},
   {c:[hw,0,h/3],draw(){m.poly(shade(c1,.92),hw,hl,0,hw,-hl,0,hw,0,h)}}])
 }else if(t==='tumbleweed'){
  B(0,0,.1,w,l,h*.8,'#b08a52');B(.12,.1,.25,w*.72,l*.72,h*.62,'#c9a466');B(-.15,-.1,.35,w*.5,l*.5,h*.55,'#9c7642')
 }else if(t==='span'&&o.garage&&o.a0!==o.a1){
  const z=v=>o.a0-o.g+(o.a1-o.a0)*(v/l+.5),a=-l/2,b=l/2
  const slab=(x,r,c)=>m.poly(c,x,a,z(a),r,a,z(a),r,b,z(b),x,b,z(b))
  slab(-w/2,w/2,'#505665')
  for(const d of [-1,1]){
   const x=d*w/2
   m.poly('#9f9e9b',x,a,z(a),x,b,z(b),x,b,z(b)-.28,x,a,z(a)-.28)
   for(let v=a+2;v<b-1;v+=4){
    const y=v+Math.sign(o.a1-o.a0)*1.3
    m.poly('#ffd255',d*1.5,v,z(v)+.05,0,y,z(y)+.05,0,y+.44,z(y+.44)+.05,d*1.5,v+.44,z(v+.44)+.05)
   }
  }
 }else if(t==='span'&&o.floor){
  // an inside's floor (inside.js): boards or tiles in its colour
  const t0=o.a0-o.g
  B(0,0,t0-.25,w,l,.25,o.floor);for(let k=1;k<Math.floor(w/1.2);k++)B(-w/2+k*1.2,0,t0,.03,l,.004,shade(o.floor,.88))
 }else if(t==='roofdoor'){
  // a skyscraper's stair hut on its roof: the door down, a red beacon on a mast
  const z0=o.z0||0
  B(0,0,z0,w,l,2.6,'#c9ccd2');B(0,0,z0+2.6,w+.2,l+.2,.15,'#9aa3ad');B(0,-l/2-.03,z0,1.2,.06,2.15,'#3a4052');B(0,-l/2-.06,z0+2.25,.9,.04,.26,'#2f9e44')
  B(w/2-.4,l/2-.4,z0+2.75,.2,.2,4,'#c9ccd2');B(w/2-.4,l/2-.4,z0+6.75,.5,.5,.5,'#ff3b3b')
 }else if(t==='signal'){
  // a traffic light (roads.js): the pole on the corner, an arm out over the lane, the lights facing the traffic
  // coming (dir) - the lit one is third.js's glow
  const d=o.dir||0,fx=[0,1,0,-1][d],fy=[1,0,-1,0][d],rx=fy,ry=-fx,P=(a,b)=>[a*rx+b*fx,a*ry+b*fy]
  B(0,0,0,.24,.24,5.6,'#4a5060');const [ax,ay]=P(-2.9,0);B(ax,ay,5.25,d%2?.16:5.8,d%2?5.8:.16,.16,'#4a5060')
  const [hx,hy]=P(-5.6,0);B(hx,hy,4.6,.45,.45,1.2,'#22252e')
  for(const [z,col] of [[5.55,'#4a1c1c'],[5.2,'#4a3c18'],[4.85,'#173d22']]){const [lx,ly]=P(-5.6,-.24);B(lx,ly,z-.14,d%2?.06:.28,d%2?.28:.06,.28,col)}
 }else if(t==='streetsign'){
  // a street-name sign at the corner: the avenue's blade along it, the street's across
  B(0,0,0,.1,.1,3.2,'#4a5060');B(0,0,2.75,2.3,.06,.38,'#1f7a4a');B(0,0,3.05,.06,2.3,.38,'#1f7a4a')
  m.text(o.txt[0],0,-.05,2.94,.24,white,2.1);m.pose(Math.PI/2);m.text(o.txt[1],0,-.05,3.24,.24,white,2.1);m.pose(0)
 }else if(t==='arch'){
  // a steel arch under a canyon bridge (canyon.js): two ribs springing from the walls, posts up to the deck
  const top=o.top,hl=l/2,rib=(y)=>top-1.2-11*(2*y/l)**2
  for(const x of [-4.6,4.6]){
   for(let k=0;k<12;k++){const y0=-hl+k*l/12,y1=y0+l/12;m.poly('#c0532e',x-.3,y0,rib(y0),x+.3,y0,rib(y0),x+.3,y1,rib(y1),x-.3,y1,rib(y1));m.poly('#a3452a',x+.3,y0,rib(y0)-.6,x+.3,y1,rib(y1)-.6,x+.3,y1,rib(y1),x+.3,y0,rib(y0))}
   for(let k=1;k<6;k++){const y=-hl+k*l/6;B(x,y,rib(y),.25,.25,top-1-rib(y),'#c0532e')}
  }
  for(let k=0;k<=6;k++)B(0,-hl+k*l/6,rib(-hl+k*l/6)+.2,9.8,.25,.25,'#a3452a')
 }else if(t==='garage'){
  // a parking garage's sign (its decks, ramps and walls are their own things: garage.js) - a tall blue P on a post
  B(w/2+1.2,-l/2-1.2,0,.3,.3,h+2,'#4a5060');B(w/2+1.2,-l/2-1.2,h+.4,2.2,.3,2.2,'#2f6fd0');m.text('P',w/2+1.2,-l/2-1.37,h+1.5,1.9,white,2)
 }else if(t==='grandstand'){
  // a grandstand: tiers of seats with the crowd in, a roof on posts
  for(let k=0;k<4;k++){B(0,-l/2+.5+k*.9,k*.85,w,1,.85,'#9aa3ad');for(let n=0;n<24;n++)if((n*7+k*3)%5)B(-w/2+.5+n*(w-1)/23,-l/2+.5+k*.9,k*.85+.85,.4,.35,.45,['#e8473d','#f2c94c','#3f6fb0','#f2efe6','#4f9a5a'][(n+k)%5])}
  for(const x of [-w/2+.3,w/2-.3])B(x,l/2-.3,0,.25,.25,h+.6,'#5a6472');B(0,.2,h+.6,w+.6,l+.8,.2,'#e8473d')
 }else if(t==='tires'){
  // a stack of tyres (a track's wall)
  for(let k=0;k<3;k++){B(0,0,k*.27,w,l,.22,'#1f2026');B(0,0,k*.27+.22,w*.55,l*.55,.05,'#3a3b44')}
 }else if(t==='startline'){
  // the start gantry over the track: two posts, a chequered banner
  for(const y of [-4.6,4.6])B(0,y,0,.3,.3,4.6,'#c9ccd2')
  for(let k=0;k<12;k++)B(0,-4.4+k*.8,4,.2,.8,.6,k%2?'#1b1b22':'#ffffff');m.text('START',0,-.1,4.95,.5,white,3)
 }else if(t==='terminal'){
  // an airport terminal: a long glass hall under a white roof, AIRPORT along its front
  B(0,0,0,w,l,h*.75,'#8fc3d6');ring(m,w,l,h*.38,.3,'#eef2f5');B(0,0,h*.75,w+1,l+1,.5,'#eef2f5');B(0,0,h*.75+.5,w*.6,l*.7,h*.2,'#d9dde2')
  for(let k=0;k<8;k++)B(-w/2+2+k*(w-4)/7,-l/2-.05,0,.3,.06,h*.75,'#eef2f5')
  m.text('AIRPORT',0,-l/2-.2,h*.75+1.4,1.6,'#2f6fd0',w*.5)
 }else if(t==='atctower'){
  // a control tower: a shaft, the glass cab, a mast
  B(0,0,0,w*.5,l*.5,h-4,'#d9dde2');B(0,0,h-4,w,l,.4,'#eef2f5');B(0,0,h-3.6,w*.94,l*.94,2.6,'#5fa8cf');B(0,0,h-1,w*1.04,l*1.04,.5,'#eef2f5');B(0,0,h-.5,.15,.15,3,'#c9ccd2');B(0,0,h+2.5,.3,.3,.3,red)
 }else if(t==='windsock'){
  B(0,0,0,.12,.12,h,'#c9ccd2');for(let k=0;k<4;k++)B(.35+k*.5,0,h-.5-k*.05,.5,.5-k*.07,.5-k*.07,k%2?white:'#ff7a2a')
 }else if(t==='rlight'){
  B(0,0,0,.25,.25,.3,'#5a6472');B(0,0,.3,.3,.3,.12,'#ffd78a')
 }else if(t==='post'){
  // a guard post by a mountain road: white, a red reflector; a bollard on a quay (breakwater.js): iron, a rounded cap
  if(o.bollard){B(0,0,0,w,l,h,'#3b3f4a');B(0,0,h,w+.12,l+.12,.12,'#4c5160');return}
  B(0,0,0,w,l,h,'#f2efe6');B(0,0,h*.62,w+.02,l+.02,.14,'#e8473d')
 }else if(t==='crail'){
  // a guard rail between two posts along a curving road (breakwater.js): a steel beam from one to the next
  const ax=-o.ex/2,ay=-o.ey/2,bx=o.ex/2,by=o.ey/2
  m.poly('#c9ccd2',ax,ay,.5,bx,by,.5,bx,by,.82,ax,ay,.82)
  m.poly('#e9ebef',ax,ay,.82,bx,by,.82,bx,by+.001,.86,ax,ay+.001,.86)
 }else if(t==='troof'){
  // a tunnel's roof (mountain.js): the mountain over the cutting - rock and snow on top, a concrete ceiling with
  // lights under it (the 3D view sees through it round you)
  const z0=o.z0,a=o.t0,b=o.t1,hw=w/2,hl=l/2
  m.poly('#eef3f8',-hw,-hl,a,hw,-hl,a,hw,hl,b,-hw,hl,b)
  m.poly('#9aa0a8',-hw,-hl,z0,hw,-hl,z0,hw,hl,z0,-hw,hl,z0)
  for(const s of [-1,1])m.poly('#7d848c',s*hw,-hl,z0,s*hw,hl,z0,s*hw,hl,b,s*hw,-hl,a)
  for(const s of [-1,1])B(s*3.2,0,z0-.12,.35,l*.7,.1,'#fff2b8')
 }else if(t==='tportal'){
  // a tunnel's mouth: a concrete face round the opening, the mountain over it
  const f=o.face||-1
  for(const side of [-1,1])B(side*6.48,0,0,.15,1.1,6.2,'#50ffdc')
  for(const s of [-1,1])B(s*7.4,0,0,1.6,l,h,'#b9b2a4')
  B(0,0,6.2,13.2,l,h-6.2,'#b9b2a4');B(0,f*.52,6.2,13.2,.06,.5,'#8f887c');B(0,f*.53,6.95,5,.04,.5,'#2f9e44')
 }else if(t==='mast'){
  // a radio mast: a lattice tower, its red lights
  for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]])L('#c9ccd2',.14,x*1.1,y*1.1,0,x*.25,y*.25,h)
  for(let k=1;k<8;k++){const z=k*h/8,s=1.1-.85*k/8;B(0,0,z,s*2.1,s*2.1,.08,'#c9ccd2')}
  B(0,0,h,.4,.4,.4,red);B(0,0,h*.55,.3,.3,.3,red)
 }else if(t==='viewer'){
  // a coin-op viewer at the lookout
  B(0,0,0,.14,.14,1.05,'#5a6472');B(0,0,1.02,.36,.5,.3,'#2f8a5a');for(const x of [-.09,.09])B(x,-.27,1.12,.1,.08,.1,ink)
 }else if(t==='bench'){
  B(0,0,.42,w,.5,.08,'#a8764a');B(0,.22,.5,w,.08,.42,'#a8764a');for(const x of [-w/2+.2,w/2-.2])B(x,0,0,.1,.45,.42,'#5a5a66')
 }else if(t==='iwall'||t==='idoor'||t==='iceil'){
  // an inside's walls, its door out (an EXIT sign over it), its ceilings: from the bottom (z0) up
  const z0=o.z0||0,col=t==='idoor'?'#6b4a33':o.col||'#eeeeee'
  B(0,0,z0,w,l,h-z0,col)
  if(t==='iwall')B(0,0,z0,w+.02,l+.02,.14,shade(col,.7))
  if(t==='idoor'){B(0,.12,z0+1.2,.12,.06,.12,'#e2b13c');B(0,.14,z0+2.75,.9,.08,.32,'#2f9e44');m.text('EXIT',0,.2,z0+2.91,.26,white,.8)}
 }else if(t==='ifurn'){
  // furniture (inside.js): its boxes, from the floor
  for(const p of o.parts)B(p[0],p[1],o.base+p[2],p[3],p[4],p[5],p[6])
 }else if(t==='iglow'){
  // (a lamp's or a torch's light: third.js glows it)
 }else if(t==='span'){
  // a stretch of elevated road (roads.js): its slab (sloping from one end's height to the other's), concrete sides,
  // lane markings - drawn along its axis (ax), heights above the ground under its middle (o.g)
  const X=o.ax==='x',len=X?w:l,wd=X?l:w,t0=o.a0-o.g,t1=o.a1-o.g,T=q=>t0+(t1-t0)*(q/len+.5)
  const P=(c,...q)=>{const r=[];for(let i=0;i<q.length;i+=3)r.push(...(X?[q[i+1],q[i]+(o.shiftY||0)*q[i+1]/len,q[i+2]]:[q[i]+(o.shear||0)*q[i+1]/len,q[i+1],q[i+2]]));m.poly(c,...r)}
  const a=-len/2,e=len/2
  // (a pier's deck - breakwater.js: planks on piles over the water)
  if(o.pier){
   P('#8a5f38',-wd/2,a,T(a)-.35,-wd/2,e,T(e)-.35,-wd/2,e,T(e),-wd/2,a,T(a));P('#8a5f38',wd/2,a,T(a),wd/2,e,T(e),wd/2,e,T(e)-.35,wd/2,a,T(a)-.35)
   P('#a5774a',-wd/2,a,T(a),wd/2,a,T(a),wd/2,e,T(e),-wd/2,e,T(e))
   for(let q=a+.5;q<e;q+=1)P('#8c6140',-wd/2,q,T(q)+.01,wd/2,q,T(q)+.01,wd/2,q+.07,T(q)+.01,-wd/2,q+.07,T(q)+.01)
   for(const q of [a+.4,e-.4])for(const sd of [-1,1]){const x=sd*(wd/2-.3);P('#5e4129',x-.18,q,0,x+.18,q,0,x+.18,q,T(q)-.3,x-.18,q,T(q)-.3)}
   return
  }
  P('#a7a296',-wd/2,a,T(a)-.9,-wd/2,e,T(e)-.9,-wd/2,e,T(e),-wd/2,a,T(a))
  P('#a7a296',wd/2,a,T(a),wd/2,e,T(e),wd/2,e,T(e)-.9,wd/2,a,T(a)-.9)
  P('#8f8a7f',-wd/2,a,T(a)-.9,wd/2,a,T(a)-.9,wd/2,a,T(a),-wd/2,a,T(a))
  P('#4b5161',-wd/2,a,T(a),wd/2,a,T(a),wd/2,e,T(e),-wd/2,e,T(e))
  const strip=(x,c,dash,lw=.16)=>{const st=dash?6:len;for(let q=a;q<e-.01;q+=st){const q1=Math.min(e,q+(dash?3:st));P(c,x-lw/2,q,T(q)+.03,x+lw/2,q,T(q)+.03,x+lw/2,q1,T(q1)+.03,x-lw/2,q1,T(q1)+.03)}}
  if(o.sky)for(const side of [-1,1]){
   const inner=side*7.43,outer=side*7.93
   for(const x of [inner,outer])P('#c6c3bb',x,a,T(a)-.85,x,e,T(e)-.85,x,e,T(e)+.85,x,a,T(a)+.85)
   P('#fc8943',inner,a,T(a)+.85,inner,e,T(e)+.85,outer,e,T(e)+.85,outer,a,T(a)+.85)
   P('#ea642f',inner,a,T(a)+.69,inner,e,T(e)+.69,inner,e,T(e)+.85,inner,a,T(a)+.85)
   B(side*7.68,0,T(0)+.85,.28,.6,.16,'#fff4ba')
  }
  for(const sd of [-1,1])strip(sd*(wd/2-.45),white,false)
  if(wd>12){for(const sd of [-1,1]){strip(sd*.55,'#f2c94c',false);strip(sd*3.95,white,true)}}
  else if(wd>9){strip(-.12,'#f2c94c',false);strip(.12,'#f2c94c',false)}
 }else if(t==='marker'){
  B(0,0,0,.25,.25,1.32,'#f3edce')
  B(0,0,.81,.27,.27,.42,'#342c34')
  B(0,0,.94,.29,.29,.18,'#ff932e')
 }else if(t==='suspension'){
  for(const side of [-1,1]){
   const u=side*8
   for(const v of [-28,28]){
    B(u,v,0,1.5,2,57,'#c74b32')
    B(u,v,57,1.85,2.4,.45,'#ffae42')
    B(u,v,57.45,.51,.58,.5,'#fff5bb')
    if(side===1)for(const z of [32,45,54])B(0,v,z,16,1.5,1.2,'#a6392c')
   }
   const cable=v=>Math.abs(v)<=28?40+16*(v/28)**2:56-(Math.abs(v)-28)*1.04
   for(let v=-48;v<48;v+=4){
    L('#ff9953',.27,u,v,cable(v),u,v+4,cable(v+4))
    B(u,v,34.7,.16,.16,cable(v)-34.7,'#ffdd99')
    B(side*7.52,v,34.48,1.06,.28,.26,'#b94329')
   }
  }
 }else if(t==='skyarch'){
  for(const s of [-1,1]){
   B(s*8.7,0,-2,1.6,2,h+2,'#db502d')
   B(s*8.7,0,h,1.8,2.2,.42,'#ffb445')
   B(s*8.7,0,h+.42,.52,.52,.62,'#fff2be')
   for(const [dx,dy,dz,k] of o.stays)L('#fff4cf',.116,s*8.7,0,h-1-k*.85,dx+s*7.7,dy,o.top+dz+.6)
  }
  for(const d of [3,14])B(0,0,h-d,17.4,1.7,1.4,'#e65936')
  B(0,0,o.top-1.5,18,2,1.1,'#973b2f')
 }else if(t==='tideSign'){
  for(const side of [-1,1]){
   B(0,side*7.6,o.top,.32,.32,6.6,'#425366')
   B(0,side*3.7,o.top+5.4,.45,7.2,1.9,side<0?'#068988':'#bd6626')
   for(const d of [-1,1])B(d*.24,side*3.7,o.top+6.82,.04,6.9,.14,white)
  }
  B(0,0,o.top+5.1,.48,15.6,.26,'#374054')
 }else if(t==='reflector'){
  B(0,0,h-.62,.23,.23,.62,ink)
  B(0,0,h-.21,.29,.29,.23,o.low?'#55fff2':'#ffca43')
 }else if(t==='guard'){
  // a railing (or a ramp's side wall, down to the ground): concrete, a lighter top
  if(o.sky){if(!o.z0&&o.top>1)B(0,0,0,w,l,o.top-.4,'#aca9a0');return}
  const z0=o.z0||0;B(0,0,z0,w,l,h-z0-.12,'#c3beb2');B(0,0,h-.12,w+.04,l+.04,.12,o.sound?(o.low?'#10b9c5':'#ffae32'):o.sky?'#f88141':'#e2ded4')
 }else if(t==='pier'){
  // two columns and a cap beam under a deck
  if(o.ax==='x'){const h=o.h+(o.hill?1.28:0),c=l>11?4.6:3.6;for(const y of [-c,c])B(0,y,0,1.4,1.4,h-1,'#b5b0a4');B(0,0,h-1.1,1.7,l,1.1,'#a19c90')}
  else{for(const x of [-4.6,4.6])B(x,0,0,1.4,1.4,h-1,'#b5b0a4');B(0,0,h-1.1,w,1.7,1.1,'#a19c90')}
 }else if(t==='island'){
  // a roundabout's island: a kerb, grass, flowers, and in the middle a tree, a fountain or a statue
  const ring=(r,z,col)=>{const p=[];for(let k=0;k<16;k++){const a=k/16*Math.PI*2;p.push(Math.cos(a)*r,Math.sin(a)*r,z)}m.poly(col,...p)}
  for(let k=0;k<16;k++){const a=k/16*Math.PI*2,b=(k+1)/16*Math.PI*2;m.poly('#c7bdab',Math.cos(a)*5.9,Math.sin(a)*5.9,0,Math.cos(b)*5.9,Math.sin(b)*5.9,0,Math.cos(b)*5.9,Math.sin(b)*5.9,.32,Math.cos(a)*5.9,Math.sin(a)*5.9,.32)}
  ring(5.9,.32,'#d5cbbc');ring(5.5,.34,'#7cc35a')
  for(let k=0;k<10;k++){const a=k/10*Math.PI*2+.3;B(Math.cos(a)*4.3,Math.sin(a)*4.3,.34,.6,.6,.35,['#f45546','#ffd23f','#f78fb3','#ffffff'][k%4])}
  if(s===0){B(0,0,.34,.5,.5,2.4,'#8b5a36');B(0,0,2.4,3.2,3.2,1.6,'#5fae48');B(0,0,3.6,2.2,2.2,1.2,'#73c257')}
  else if(s===1){B(0,0,.34,3.6,3.6,.6,'#b9b2a4');B(0,0,.5,3,3,.42,'#5fc9e0');B(0,0,.34,.7,.7,2,'#b9b2a4');B(0,0,2.2,1.3,1.3,.3,'#5fc9e0')}
  else{B(0,0,.34,1.8,1.8,1.4,'#b9b2a4');B(0,0,1.74,.8,.6,1.6,'#c9a24a');B(0,0,3.3,.5,.5,.5,'#c9a24a')}
 }else if(t==='col'){
  // (a pier's column, for collisions only: the pier draws it)
 }else if(t==='gantry'){
  // a green sign across the expressway: where it goes north (south face), and south (north face)
  const top=o.top+(o.sky?4.4:2.4)
  for(const x of [-7.75,7.75])B(x,0,o.top+.9,.34,.34,top+6.3-o.top,'#8d949c')
  B(0,0,top+5.1,15.9,.3,.32,'#8d949c');B(0,0,top+5.25,14.4,.42,1.9,'#1f7a4a');B(0,0,top+5.32,14.1,.44,1.76,'#24864f')
  const [n,sth]=o.txt||['','']
  m.text('\u2191 '+n,0,-.27,top+6.2,1.05,white,13.4);m.text('\u2193 '+sth,0,.27,top+6.2,1.05,white,13.4)
 }else if(t==='pylon'){
  // a bridge tower: two legs, beams under the deck and at the top, the cables fanning down to the deck's edges
  const top=o.top
  for(const y of [-7.2,7.2]){B(0,y,0,2.4,2.4,h,'#d4cfc4');B(0,y,h,2.7,2.7,.5,'#b3ada0')}
  B(0,0,top-1.6,2,16.8,1.2,'#b3ada0');B(0,0,h-4,2,16.8,1.6,'#c9c3b7')
  for(const y of [-7.2,7.2])for(let k=1;k<=6;k++)for(const sd of [-1,1])L('#eef0f2',.09,0,y*.98,h-1.2-k*.7,sd*k*7.5,y>0?5.6:-5.6,top+1)
 }else if(t==='deck'){
  B(0,0,0,w,l,h,'#9b6b40');for(let i=0;i<10;i++)B(-w/2+.7+i*(w-1.4)/9,0,h,.05,l,.01,'#7c5130')
 }else if(t==='hitch'){
  for(const x of [-1.3,1.3])B(x,0,0,.2,.2,h,'#7a5232');B(0,0,h-.15,w,.16,.16,'#8b6040')
 }else if(t==='palm'){
  let lean=(s%3-1)*.42
  for(let i=0;i<8;i++)B(lean*i*.12,0,i*.714,.49,.5,.77,i%2?'#986343':'#ad7751')
  for(let n=0;n<8;n++){
   let a=n*Math.PI/4+s*.72,x=Math.cos(a),y=Math.sin(a),z=5.72+n%2*.41
   for(let j=0;j<6;j++){
    let d=.45*j,b=.49-j*.045
    let u=lean+x*d,v=y*d,q=z+.42*j-.128*j*j
    m.poly(['#2c935d','#36ab64','#76c747','#42a455'][n%4],u+y*b,v-x*b,q,u-y*b,v+x*b,q,u+x*.55-y*b,v+y*.55+x*b,q+.31-j*.253,u+x*.55+y*b,v+y*.55-x*b,q+.31-j*.253)
    L('#39814f',.084,u+x*.49+y*b,v+y*.49-x*b,q+.29-j*.253,u+x*.49-y*b,v+y*.49+x*b,q+.29-j*.253)
   }
  }
  B(lean,0,5.78,.78,.72,.56,'#70ba42')
 }else if(t==='pine'&&o.grove==='amber'){
  const leaves=[['#a3392b','#d84c22','#ff8440'],['#c66a1c','#ec9821','#ffce43'],['#943932','#bc3927','#f65d31']][s%3]
  B(0,0,-.25,.81,.81,h*.7,'#643e31')
  for(let k=0;k<5;k++){
   const u=Math.sin(k*2+s)*1.84,v=Math.cos(k*2+s)*1.9,z=h*(.36+.09*k)
   B(u*.5,v*.5,z-.5,.52,.52,1.6,'#643e31')
   B(u,v,z,3.9,3.8,h*.26,leaves[k%3])
   B(u,v,z+h*.26,2.5,2.6,.62,leaves[2])
  }
 }else if(t==='pine'&&o.grove==='redwood'){
  B(0,0,-.4,1.28,1.28,h*.82,'#733f30')
  B(0,0,-.5,1.85,1.85,2.4,'#59352c')
  for(let k=0;k<7;k++){
   const u=Math.sin(k*4+s),v=Math.cos(k*4+s),z=h*(.32+.09*k),d=6.4-k*.68
   B(u,v,z,d,d,h*.115,['#17463f','#205e4b','#307655','#508c55'][Math.floor(k/2)])
   B(u*2,v*2,z-.4,d*.54,d*.52,1.2,'#286346')
  }
 }else if(t==='pine'){
  B(0,0,0,.64,.66,h*.48,'#795441')
  const shades=s%2?['#235549','#276c51','#348359','#5da65d']:['#225857','#277163','#368c71','#63a878']
  for(let i=0;i<4;i++){
   const d=(3.1+h*.18)*(1-i*.24)
   B(0,0,h*(.26+i*.18),d,d,h*.2,shades[i])
  }
 }else if(t==='oak'||t==='shrub'){
  if(t!=='shrub')B(0,0,0,.64,.66,3,'#9a6343')
  for(let i=0;i<3;i++){
   let d=t==='shrub'?1.6-i*.32:4.1-i*.54
   B(0,0,t==='shrub'?i*.36:1.82+i*1.21,d,d,t==='shrub'?.47:1.54,['#6faa3e','#83be42','#a3d34a'][i])
  }
  if(t==='oak'){
   const j=s%2?1:-1
   B(j*1.62,.62,2.44,1.96,2.2,1.7,'#78b63f')
   B(-j*.85,-1.23,3.44,2.1,1.8,1.32,'#92c849')
   B(j*.6,-.5,5.5,1.6,1.7,.63,'#b4da59')
  }
 }else if(t==='umbrella'){
  B(0,0,0,.147,.14,2.56,'#b38861')
  for(let i=0;i<8;i++){
   let a=i*Math.PI*.25,b=a+Math.PI*.25,col=i%2?white:['#f45546','#f9b727','#218fc9','#fc738f'][s%4]
   m.poly(col,0,0,3,Math.cos(a)*1.93,Math.sin(a)*1.93,2.185,Math.cos(b)*1.93,Math.sin(b)*1.93,2.185)
  }
  B(0,0,2.96,.24,.24,.16,white)
 }else if(t==='ramp'){
  const peak=0                                    // the ridge, in the middle
  const up=y=>h*Math.max(0,1-Math.abs(y-peak)/(l/2))
  // the two sides: each a triangle rising to the ridge
  for(const j of [-1,1]){
   m.poly('#954b37',j*2.1,-l/2,0,j*2.1,peak,h,j*2.1,l/2,0)
  }
  // the surface, in strips up one face and down the other, striped as before
  const steps=12
  for(let i=0;i<steps;i++){
   const y0=-l/2+i*l/steps,y1=-l/2+(i+1)*l/steps
   m.poly(i%2?'#de8c4c':'#edac5e',-2.1,y0,up(y0),2.1,y0,up(y0),2.1,y1,up(y1),-2.1,y1,up(y1))
  }
  // the orange kerb lines down both edges, following the ridge rather than one slope
  for(const j of [-1,1]){
   L('#f45721',.3,j*2.03,-l/2,.03,j*2.03,peak,h+.03)
   L('#f45721',.3,j*2.03,peak,h+.03,j*2.03,l/2,.03)
   // the white chevrons, mirrored so both approaches are marked
   for(const sgn of [-1,1])for(let i of [0,1])
    L(white,.31,j*1.4,sgn*(1.7-i*1.94),.354+i*.518,0,sgn*(.8-i*1.94),.59+i*.518)
  }
 }else if(t==='dock'){
  for(const j of [-1,1])for(let i=0;i<4;i++)B(-w/2+.4+i*(w-.8)/3,j*(l/2-.25),-.6,.28,.28,.92,'#6b4a33')
  B(0,0,.12,w,l,.2,'#a77b52');for(let i=0;i<8;i++)B(-w/2+.4+i*(w-.8)/7,0,.32,.06,l,.02,'#8a603c')
 }else if(t==='helipad'){
  B(0,0,0,w,l,.05,'#4b5161');B(0,0,.05,w-.6,l-.6,.02,'#5d6476')
  for(const x of [-1.2,1.2])B(x,0,.07,.5,3.4,.02,white);B(0,0,.07,2.4,.5,.02,white)
 }else if(t==='strip'){
  B(0,0,0,w,l,.02,'#cdb98f');for(let i=0;i<8;i++)B(0,-l/2+2.5+i*5,.03,.3,2.4,.01,white)
 }else if(t==='rail'){
  for(let j of [-1,1])B(w*.39*j,l*.39*j,0,.24,.27,.87,ink)
  B(0,0,.54,w,l,.57,white)
  for(let i=-2;i<=2;i++)B(i*w*.19,i*l*.19,.557,w*.103+.06,l*.103+.08,.569,'#ff6d27')
 }else if(t==='lamp'){
  B(0,0,0,.6,.6,.56,ink);B(0,0,.56,.22,.22,h-.61,'#536275');B(.67,0,h-.16,1.55,.22,.18,'#536275');B(1.76,0,h-.3,1.12,.65,.328,ink);B(1.8,0,h-.39,.91,.51,.14,'#fff089')
 }else if(t==='tower'){
  for(let x of [-1,1])for(let y of [-1,1])B(x*1.41,y*1.41,0,.39,.39,7,ink)
  B(0,0,6.5,4.67,4.68,3.78,'#9dd1d7');B(0,0,7.75,4.76,4.76,.77,white);B(0,0,10.28,5.3,5.3,.58,red)
 }else if(t==='fence'){
  for(let z of [.21,.74])B(0,0,z,3,.11,.24,'#ae6034')
  for(let j=0;j<6;j++)B((j-2.5)*.5,-.128,0,.39,.14,1.24,'#ffcf8f')
 }else if(t==='sign'){
  B(0,0,0,.18,.19,2.19,'#808993');B(0,0,1.87,1.04,.23,.92,white);B(0,-.132,1.94,.92,.04,.78,red);B(0,-.16,2.24,.71,.04,.14,white)
 }else if(t==='cone'){
  B(0,0,0,.7,.7,.14,ink);for(let i=0;i<4;i++)B(0,0,.14+i*.19,.53-i*.1,.53-i*.1,.21,i===2?white:'#ff731a')
 }else if(t==='glass'){
  B(0,0,0,w,l,h,'#82dce8');B(0,0,h,w+.1,l,.2,ink);L(white,.08,-.8,-.16,.7,.21,-.16,1.57)
 }else if(t==='bin'||t==='dumpster'){
  B(0,0,0,w,l,h,'#297682');B(0,0,h,w+.09,l+.09,.22,ink);B(0,-l/2,h*.6,w*.45,.05,.17,white)
 }else if(t==='cactus'){
  B(0,0,0,.64,.65,h,'#42995a');B(0,0,1,1.9,.52,.43,'#509b57');B(.76,0,1,.39,.4,1.2,'#459b51')
 }else{
  B(0,0,0,w,l,h,t==='boulder'?'#a29685':t==='hay'?'#efbc5c':'#c48744')
  if(t!=='boulder')for(let i of [-1,1])B(i*w*.34,0,0,.11,l+.04,h+.04,'#ffd487')
 }
}
