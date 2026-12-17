import {openAt} from './shops.js'
// Light strips and panes share one additive mesh per block. Align them to the
// same foundation height as the daytime building, including sloped streets.
export function facade(m,o,z){
 const {type,w,l,h,style=0}=o,shop=type==='shop'||type==='diner'
 if(o.wreck||o.shop)return
 if(type==='parasol'||type==='basin'||type==='gardenBed'){
  m.ox=o.x;m.oy=o.y;m.oz=z;m.pose(0)
  if(type==='gardenBed'){for(let i=-2;i<=2;i++)m.box(i*.7,0,.97,.12,.12,.12,'#ffd587')}
  else if(type==='basin')m.box(0,0,.66,2.88,2.88,.025,'#25c4ff')
  else for(let j=-2;j<=2;j++)m.box(j*.64,-1.51,2.48-.09*Math.abs(j),.52,.06,.075,'#ffc061')
  return
 }
 if(!shop&&!['house','office','skyscraper','stall'].includes(type))return
 m.ox=o.x;m.oy=o.y;m.oz=z;m.pose(0)
 const neon=['#ff2281','#13ffff','#ff9731'][style%3]
 const pane=(axis,x,y,base,width,height,col)=>{
  const u=axis?0:width/2,v=axis?width/2:0
  m.poly(col,x-u,y-v,base,x+u,y+v,base,x+u,y+v,base+height,x-u,y-v,base+height)
 }
 if(type==='stall'){
  for(let j=-2;j<=2;j++)m.box(j*.59,-l/2,2.06,.17,.19,.24,j%2?neon:'#ffe485')
  return
 }
 if(type==='skyscraper'){
  for(let floor=1;floor<h*.6;floor+=3.2)for(const side of [-1,1])for(let j=-2;j<=2;j++){
   if((j+Math.floor(floor)+style)%3===0)continue
   pane(0,j*w*.17,side*(l*.5+.06),floor,w*.13,1.44,'#ffca70')
   pane(1,side*(w*.5+.06),j*l*.17,floor,l*.13,1.44,'#7cc8ff')
  }
  m.box(0,0,h-.24,w*.63,l*.63,.28,neon)
  return
 }
 const rows=type==='office'?3:1,count=type==='house'?3:5
 for(let axis=0;axis<2;axis++){
  const width=((axis?l:w)-1)/count
  for(let j=0;j<rows;j++)for(let k=0;k<count;k++){
   const u=(k-(count-1)/2)*width,n=Math.abs(Math.floor(o.x*7+o.y*11)+k*7+j*13+axis*4)
   if(!j&&k===2||!shop&&n%5<2)continue
   if(shop&&!axis)continue
   const col=n%4===1?'#8acaff':n%2?'#ffb04c':'#ffe39e'
   pane(axis,axis?w/2+.162:u,axis?u:-l/2-.162,1.65+j*3.34,width-.52,n%3?.96:.56,col)
  }
 }
 if(type==='office'){
  for(let level=1;level<=2;level++){
   m.box(0,l/2+1.42,level*3.34+1.54,w*.78,.04,.065,'#ffbd70')
   for(let k=-1;k<=1;k++)if((k+style+level)%3)m.box(k*3.1,l/2+.18,level*3.34+.91,2,.04,1.23,k?'#ffaa53':'#7bc2ff')
  }
 }
 if(shop){
  for(const k of [-1,1]){
   m.box(k*w*.29,-l/2+1.6,2.75,.7,.62,.21,'#ffdc91')
   m.box(k*w*.29,-l/2+1.29,1.23,w*.32,.05,.07,neon)
  }
  // Perimeter light around each entrance and a projecting double-sided sign.
  const signX=w*.34,signY=-l*.5-.86
  for(const k of [-1,1]){
   m.box(k*.98,-l*.5-.24,.36,.07,.08,2.42,neon)
   m.box(signX,signY+k*.57,2.93,.12,.08,1.04,neon)
   m.box(signX,signY,3.45+k*.49,.12,1.22,.07,neon)
   for(let i=0;i<3;i++)m.box(signX+k*.075,signY-.26+i*.26,3.18,.05,.12,.36+i*.11,'#fff0a9')
  }
  m.box(0,-l*.5-.24,2.74,2.02,.09,.08,neon)
  for(const side of [-1,1]){
   m.box(0,side*(l/2+.16),4.35,w,.12,.17,neon)
   m.box(side*(w/2+.16),0,4.35,.12,l,.17,neon)
   m.box(0,-l*.31-.28,h+2.03+side*1.06,w*.73,.11,.11,neon)
  }
  // Edge-lit advertising panel on the otherwise blank rear facade.
  // A striped sunset over a dark skyline, or a pair of racing chevrons.
  const back=l/2+.24
  pane(0,0,back,1.35,w*.62,2.82,'#142645')
  for(const side of [-1,1]){
   pane(0,0,back+.02,2.71+side*1.38,w*.65,.095,neon)
   pane(0,side*w*.32,back+.02,1.33,.095,2.84,neon)
  }
  if(style%2){
   for(let i=0;i<7;i++){
    const f=i/6
    pane(0,0,back+.05,1.72+f*1.83,2.25*Math.sqrt(1-(2*f-1)**2*.86),.21,i<3?'#ff397d':'#ffc744')
   }
   for(let j=0;j<4;j++)for(const side of [-1,1])
    pane(0,side*(1.45+j*.53),back+.05,1.55,.33,.5+(j*5+style)%4*.32,'#4cb9ef')
  }else{
   for(const x of [-1.5,0,1.5])for(let k=-3;k<=3;k++)
    pane(0,x+Math.abs(k)*.27,back+.05,2.58+k*.29,.61,.32,k%2?neon:'#ffc8b3')
  }
  // Side-facing pixel marquee, visible along the cross street.
  const glyphs=[['111','100','111','001','111'],['111','001','111','100','111'],['010','111','010','111','010']]
  const sign=glyphs[style%3]
  for(let j=0;j<5;j++)for(let k=0;k<3;k++)if(sign[j][k]==='1')
   pane(1,w/2+.09,(k-1)*.38,h-.5-j*.35,.34,.31,neon)
 }
}

export function nightCrowd(s,g,b,n,time,ground){
 if((s.sky.night||0)<.5||Math.hypot(s.focus.x-b.x-24,s.focus.y-b.y-24)>88)return
 for(const o of b.items){
  if(o.gone||!openAt(o,g.hour))continue
  if(o.type==='stall'){
   s.person(g,o.x,o.y-1.8,time*.09,n+4,0,1)
   continue
  }
  if(o.shop||!['shop','diner'].includes(o.type)||o.y>b.y+24||o.style%3===1)continue
  const x=o.x+1,y=o.y-o.l/2-1.65,z=ground(g.seed,x,y)
  if(y<b.y+7.2)continue
  if(n%4===1){
   // A lantern-lit street vendor, tucked under the awning.
   s.box(x,y,z+.59,2.45,1.1,1.03,0xb72e44)
   s.box(x,y,z+1.13,2.58,1.16,.13,0xffd0a3)
   s.box(x,y,z+2.45,2.85,1.5,.22,0xff5264)
   for(const side of [-1,1]){
    s.box(x+side*1.15,y,z+1.78,.09,.1,1.28,0x552039)
    s.box(x+side*.88,y-.52,z+2.07,.36,.37,.48,0xffce64)
    s.person(g,x+side*1.78,y,time*.1,n+side+4,0,0)
   }
   for(let j=-2;j<=2;j++)s.box(x+j*.36,y,z+1.29,.26,.34,.19,0xffba5a)
   break
  }
  s.box(x,y,z+.5,.12,.12,1,0x252942)
  s.box(x,y,z+1,1.42,.76,.12,0xb77352)
  s.box(x,y,z+1.22,.22,.22,.34,0xffda78)
  for(const side of [-1,1]){
   s.person(g,x+side*1.12,y,time*.1,n+side+4,0,0)
   s.box(x+side*.46,y,z+1.18,.14,.14,.23,0xff4663)
  }
  break
 }
}
