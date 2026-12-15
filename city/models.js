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
export const siren=(a,hp=0)=>a.hp>hp&&(a.who==='police'||a.who==='air'||!!a.cop&&a.who==='player'&&!a.parked)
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
  if(cls==='bike')return this.moto(a,t,detail)
  if(a.p.kind==='jetski')return this.jetski(a,t)
  if(cls==='boat')return this.boat(a,t)
  if(cls==='heli')return this.heli(a,t)
  if(cls==='plane')return this.plane(a,t)
  this.pose(a.a,a.pitch*.77+(a.z?a.vz*.014:0),a.lean*.72)
  let B=this.box.bind(this),{w,l,kind}=a.p,tall=kind==='van',pickup=kind==='pickup'||kind==='truck',sport=kind==='sport',cop=a.cop||a.who==='police'
  const col=a.hp<=0?'#514854':a.hp<28?shade(a.paint,.72):a.paint
  const side=this.v>=0?1:-1,back=this.u>=0?-1:1,r=kind==='truck'?.61:tall?.48:.42
  const base=r-.16,top=base+(tall?1.05:pickup||kind==='suv'?.93:sport?.69:.79),cab=tall?1.23:pickup?.82:sport?.59:.73
  const length=l*(tall?.898:pickup?.41:kind==='suv'?.726:sport?.51:.59),cy=l*(tall?-.025:pickup?.18:sport?-.046:-.025)
  const wheel=(j,n)=>{
   let y=j*l*.322
   B(n*w*.465,y,0,.385,r*2,r*1.89,'#242335')
   B(n*w*.568,y,r*.35,.06,r*1.27,r*1.16,'#9096a3')
   B(n*w*.585,y,r*.58,.044,r*.78,r*.69,ink)
   if(detail)this.line(white,.05,n*w*.606,y,r*.9,n*w*.606,y+Math.cos(a.age*a.forward)*r*.49,r*.9+Math.sin(a.age*a.forward)*r*.49)
  }
  for(let j of [-1,1])wheel(j,-side)
  B(0,0,base-.12,w*.94,l*.994,.34,ink);B(0,0,base+.153,w,l,top-base-.15,col)
  if(cop){B(side*w*.501,0,base+.19,.04,l*.41,top-base-.19,white);B(side*w*.516,0,base+.33,.04,.42,.32,'#e9b545')}
  for(let j of [-1,1])wheel(j,side)
  if(pickup){B(0,-l*.284,top,w*.83,l*.383,.071,ink);for(let i=-2;i<=2;i++)B(i*.34,-l*.284,top+.076,.18,l*.33,.052,'#44516a')}
  const roof=cop&&a.model!=='disco'?white:col
  B(0,cy,top,w*.93,length,cab,a.glass>.3?'#6f93ab':glass)
  if(a.glass>0){
   // the cracks: lines out from where the shots went in, more of them the more it's been hit
   const f=cy+length*.5+.02,n=2+Math.round(a.glass*5),zc=top+cab*.5
   for(let k=0;k<n;k++){const ang=k*2.4+(parseInt(a.id)||0),rr=.25+(k%3)*.12;this.line('#eef9ff',.045,Math.cos(ang)*.12,f,zc,Math.cos(ang)*w*rr*1.4,f,zc+Math.sin(ang)*cab*rr*1.5)}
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
   for(let j of [-1,1]){
    for(let end of [-1,1]){
     let bound=cy+end*length*.5
     B(j*.265,(end*l*.5+bound)*.5,top+.01,.335,Math.abs(end*l*.5-bound)-.05,.023,white)
    }
    B(j*.265,cy,top+cab+.14,.335,length-.034,.028,white)
   }
   if(a.hp>46){B(0,-l*.43,top+.1,1.48,.17,.14,ink);B(0,-l*.434,top+.24,w*1.02,.27,.11,ink)}
  }else if(!pickup&&!tall)B(0,cy,top+cab+.139,w*.63,length*.45,.044,'#406281')
  const end=back*l*.5
  B(0,end,base+.09,w*.99,.145,.184,ink);B(0,end+back*.05,base+.29,w*.89,.06,.295,ink)
  B(0,end+back*.099,base+.238,.46,.057,.168,white)
  for(let j of [-1,1])B(w*.327*j,end+back*.095,base+.39,w*.264,.072,.176,back<0?(a.brake>.2?'#ff9883':'#fc344d'):'#fff5ad')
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
  if(a.who==='traffic'){B(0,-.15,.94,.5,.46,.72,['#3a6fd8','#d8342a','#2f9e44','#6a3ac8'][a.id%4]);B(0,-.05,1.66,.42,.44,.38,white);B(0,.12,1.7,.36,.08,.2,glass)}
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
  const B=this.box.bind(this),{w,l}=a.p,col=a.hp<=0?'#514854':a.paint
  B(0,-l*.06,0,w*.92,l*.8,.62,col);B(0,l*.36,.05,w*.6,l*.2,.56,col);B(0,l*.47,.1,w*.26,l*.07,.48,col)
  B(0,-l*.06,.62,w*.98,l*.8,.1,'#1f6fb0');B(0,l*.36,.6,w*.64,l*.2,.08,'#1f6fb0')
  B(0,-.3,.72,w*.74,1.5,.18,'#c9b38a');B(0,.55,.72,w*.7,.12,.62,glass)
  for(const j of [-1,1])B(j*w*.28,-.9,.72,.5,.5,.36,white)
  B(0,-l*.47,.2,.46,.42,1.05,ink);B(0,-l*.5,1.1,.5,.5,.25,'#e8473d')
 }
 heli(a,t){
  this.pose(a.a,a.pitch,a.lean)
  const B=this.box.bind(this),col=a.hp<=0?'#514854':a.cop||a.who==='police'?'#26354d':a.paint
  for(const j of [-1,1]){B(j*.92,0,0,.12,3.4,.1,ink);for(const k of [-1,1])B(j*.92,k*1.1,.06,.1,.1,.32,ink)}
  B(0,-2.9,.86,.384,4,.46,shade(col,.8));B(0,-4.54,.77,.245,.893,1.23,'#fe6045')
  B(0,0,.51,2.36,3.75,1.49,col);B(0,.93,1.04,2.45,2.74,.84,'#588ba2')
  B(0,0,1.97,1.89,2.9,.36,white);B(0,0,2.3,.24,.23,.59,'#232440')
  const spin=a.rotor??((a.z>.2||a.v>.5)?t*32:0)
  this.pose(a.a+spin,a.pitch,a.lean);B(0,0,2.89,9.78,.288,.054,'#33304a');B(0,0,2.9,.274,9.78,.053,'#343049')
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
  B(0,l*.5+.08,1.02-c*.95,.16,.05,c*1.9+.1,ink);B(0,l*.5+.08,.97,s2*1.9+.1,.05,.14,ink)
 }
 building(o){
  const {w,l,h,type:t,style:s}=o,B=this.box.bind(this),shop=['diner','shop'].includes(t),home=t==='house'||t==='barn'
  const accent=['#e8473d','#13a8b0','#189d7c','#367ebf','#ee8d3b','#c74c69','#32759a','#f2af39','#548588','#8758ab','#f2704a'][s]
  const base=home?t==='barn'?'#d9674d':'#ffe2aa':shop?'#fff0d3':['#d1e0e0','#efd8b9','#b8ccd1'][s%3]
  B(0,0,0,w,l,h,base);B(0,0,0,w+.17,l+.17,.39,accent)
  for(let side of [0,1]){
   const span=side?l:w,face=(pos,z,width,height,depth,col,out=0)=>side?B(w/2+out,pos,z,depth,width,height,col):B(pos,-l/2-out,z,width,depth,height,col)
   const rows=t==='office'?3:1
   for(let j=0;j<rows;j++){
    const count=home?3:5,width=(span-1)/count
    for(let i=0;i<count;i++){
     let pos=(i-(count-1)/2)*width,z=j*3.34+.74
     if(t==='depot'){face(pos,.42,width-.1,4.1,.22,'#879ab0');for(let k=1;k<7;k++)face(pos,.47+k*.55,width-.13,.1,.08,'#637888',.13);continue}
     let door=i===2&&!j
     face(pos,door?.31:z,width-.23,door?2.87:2.31,.15,'#31526e')
     face(pos,z+.88,width-.46,1.2,.097,'#517d95',.104)
     face(pos,z-.12,width-.08,.15,.37,white)
    }
    if(j)face(0,j*3.34+.19,span+.1,.23,.24,white)
   }
   if(shop){
    for(let n=0;n<14;n++)face((n-6.5)*span/14,3.36,span/14+.012,.56,1.32,n%2?white:accent,.58)
    face(0,4.37,span,.274,.21,accent)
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
   const txt=['DINER','MOTEL','SURF','AUTO','TACOS','SODA','FUEL','MARKET','DELI','RECORDS','PIZZA'][s]
   for(let i of [-1,1])B(i*w*.23,-l*.31,h+.22,.19,.22,.99,ink)
   B(0,-l*.31,h+.91,w*.72,.37,2.32,white);B(0,-l*.31-.21,h+1,w*.70,.092,2.12,accent)
   this.text(txt,0,-l*.31-.27,h+2.02,1.58,white,w*.64)
  }
 }
}
// (parts drawn far to near: by how far down the screen each part's middle is - for the sloped desert shapes, whose
// faces box() can't order for us; in 3D the depth buffer sorts them anyway)
const sorted=(m,parts)=>{const sy=p=>p[0]*m.ax+p[1]*m.ay-p[2]*m.lift;parts.sort((a,b)=>sy(a.c)-sy(b.c));for(const p of parts)p.draw()}
// a four-sided point (pyramids, an obelisk's tip, a water tower's roof): base hw x hl at z0, apex at z1, a color a side
const point=(m,hw,hl,z0,z1,cols,each)=>sorted(m,[[-hw,-hl,hw,-hl],[hw,-hl,hw,hl],[hw,hl,-hw,hl],[-hw,hl,-hw,-hl]].map(([ax,ay,bx,by],k)=>({c:[(ax+bx)/3,(ay+by)/3,z0+(z1-z0)/3],draw(){m.poly(cols[k],ax,ay,z0,bx,by,z0,0,0,z1);each?.(ax,ay,bx,by,cols[k],k)}})))
export function prop(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m),L=m.line.bind(m)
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
  B(0,0,0,w,l,h-2.2,wall);B(0,0,h-2.2,w*.98,l*.96,.25,trim)
  B(0,fy+f*.2,0,w,.4,h,wall);B(0,fy+f*.24,h-.25,w+.2,.5,.25,trim)
  B(0,fy-f*.03,h-2,w*.64,.08,1.25,'#f1dcae');m.text(['SALOON','SHERIFF','STORE','BANK'][kind],0,fy-f*.09,h-1.38,.95,'#5a2c14',w*.58)
  B(0,fy-f*1.3,3.1,w,2.6,.18,trim);for(const x of [-w/2+.3,-w/6,w/6,w/2-.3])B(x,fy-f*2.45,0,.22,.22,3.1,trim)
  B(0,fy-f*.05,.35,1.7,.06,1.5,'#5a3418');for(const x of [-w/3,w/3]){B(x,fy-f*.05,1.2,1.7,.06,1.4,'#86c9d6');B(x,fy-f*.05,4.4,1.3,.06,1.2,'#86c9d6')}
 }else if(t==='watertower'){
  for(const x of [-1,1])for(const y of [-1,1])B(x*1.5,y*1.5,0,.3,.3,6.4,'#7a5232')
  B(0,-1.5,2.6,3.3,.12,.12,'#7a5232');B(-1.5,0,4.5,.12,3.3,.12,'#7a5232')
  B(0,0,6.4,w,l,2.6,'#9b6a42');for(const z of [6.8,7.8,8.7])B(0,0,z,w+.07,l+.07,.15,'#4f3a2a')
  point(m,w/2+.2,l/2+.2,9,h,['#7d5a3c','#6c4d33','#5d422c','#735237'])
 }else if(t==='barrel'){
  B(0,0,0,w,l,h,'#8a5532');for(const z of [.18,.82])B(0,0,z,w+.04,l+.04,.09,'#4a3a2c')
 }else if(t==='tent'){
  // a canvas ridge tent: two striped slopes, the ends, a dark doorway
  const hw=w/2,hl=l/2,c1=['#efe3c8','#e9cf9b','#f3e2c4','#e5d6b8'][s%4],c2=['#c4512f','#3c7ca8','#c69a2f','#7d5aa8'][s%4]
  sorted(m,[{c:[0,-hl/2,h/2],draw(){m.poly(c1,-hw,-hl,0,hw,-hl,0,hw,0,h,-hw,0,h);for(let k=-1;k<=1;k+=2)m.poly(c2,k*hw*.5-.3,-hl*1.004,0,k*hw*.5+.3,-hl*1.004,0,k*hw*.5+.3,-.02,h*1.004,k*hw*.5-.3,-.02,h*1.004)}},
   {c:[0,hl/2,h/2],draw(){m.poly(shade(c1,.86),hw,hl,0,-hw,hl,0,-hw,0,h,hw,0,h)}},
   {c:[-hw,0,h/3],draw(){m.poly(shade(c1,.78),-hw,-hl,0,-hw,hl,0,-hw,0,h);m.poly('#3b2a1c',-hw*1.004,-.7,0,-hw*1.004,.7,0,-hw*1.004,0,h*.7)}},
   {c:[hw,0,h/3],draw(){m.poly(shade(c1,.92),hw,hl,0,hw,-hl,0,hw,0,h)}}])
 }else if(t==='tumbleweed'){
  B(0,0,.1,w,l,h*.8,'#b08a52');B(.12,.1,.25,w*.72,l*.72,h*.62,'#c9a466');B(-.15,-.1,.35,w*.5,l*.5,h*.55,'#9c7642')
 }else if(t==='deck'){
  B(0,0,0,w,l,h,'#9b6b40');for(let i=0;i<10;i++)B(-w/2+.7+i*(w-1.4)/9,0,h,.05,l,.01,'#7c5130')
 }else if(t==='hitch'){
  for(const x of [-1.3,1.3])B(x,0,0,.2,.2,h,'#7a5232');B(0,0,h-.15,w,.16,.16,'#8b6040')
 }else if(t==='well'){
  B(0,0,0,w,l,.9,'#b9a58a');B(0,0,.9,w*.78,l*.78,.05,'#2e5a70')
  for(const x of [-1,1])B(x*1.05,0,.9,.18,.18,1.6,'#7a5232');B(0,0,2.45,w*1.02,.7,.14,'#8b5a36');B(0,0,1.9,1.9,.1,.1,'#5d4030')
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
 }else if(t==='oak'||t==='pine'||t==='shrub'){
  if(t!=='shrub')B(0,0,0,.64,.66,3,'#9a6343')
  for(let i=0;i<3;i++){
   let d=t==='shrub'?1.6-i*.32:4.1-i*(t==='pine'?1.12:.54)
   B(0,0,t==='shrub'?i*.36:1.82+i*1.21,d,d,t==='shrub'?.47:1.54,(t==='pine'?['#237656','#358651','#51a864']:['#6faa3e','#83be42','#a3d34a'])[i])
  }
 }else if(t==='umbrella'){
  B(0,0,0,.147,.14,2.56,'#b38861')
  for(let i=0;i<8;i++){
   let a=i*Math.PI*.25,b=a+Math.PI*.25,col=i%2?white:['#f45546','#f9b727','#218fc9','#fc738f'][s%4]
   m.poly(col,0,0,3,Math.cos(a)*1.93,Math.sin(a)*1.93,2.185,Math.cos(b)*1.93,Math.sin(b)*1.93,2.185)
  }
  B(0,0,2.96,.24,.24,.16,white)
 }else if(t==='ramp'){
  m.poly('#954b37',2.1,-2.95,0,2.1,2.95,0,2.1,2.95,h)
  for(let i=0;i<7;i++){
   let y=i*l/7-l/2,z=h*i/7
   m.poly(i%2?'#de8c4c':'#edac5e',-2.1,y,z,2.1,y,z,2.1,y+.86,z+.225,-2.1,y+.86,z+.225)
  }
  for(let j of [-1,1]){
   L('#f45721',.3,j*2.03,-2.95,.03,j*2.03,2.95,h+.03)
   for(let i of [0,1])L(white,.31,j*1.4,-1.7+i*1.94,.354+i*.518,0,-.8+i*1.94,.59+i*.518)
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
 }else if(t==='hydrant'){
  B(0,0,0,.49,.47,1.13,red);B(0,0,.58,1,.32,.32,red);B(0,0,.92,.59,.59,.18,red)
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
