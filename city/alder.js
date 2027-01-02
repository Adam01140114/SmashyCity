// A hanging lake above the coast. Keep shoreline, road cut, plots and
// trees on the same survey even when adjacent tiles load in reverse order.
import {mix} from './region.js'
export const start=1250,end=1768
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
const join=y=>ease((y-start)/182)*ease((end-y)/194)
export const center=seed=>1485+mix(seed,3,57)%29
export const bank=(seed,y)=>{
 const v=y-center(seed)
 return -137+mix(seed,22,3)%18+6*Math.sin(v/23+seed%13)+3*Math.sin(v/12)
}
// THE JETTY, AS ONE SET OF NUMBERS. The block a car hits and the deck the player sees are both worked
// out from these, so they cannot drift apart - and they HAD drifted, badly. The item said 4 x 6 m; the
// model drew fifteen planks stepping .77 m out over the water on four pairs of piles, 11.5 m of deck,
// 5.6x the box it claimed. Three of the four pile pairs and all three crates stood clean outside the
// block, so they were scenery you drove through. tools/sizes.mjs names it the moment the two disagree,
// and it could only name it once that survey's j stride came down to 1 and it reached this row at all.
//
// The planks are drawn from +reach/2 stepping to -reach/2, NOT from the origin outwards, which is the
// whole fix: the thing you can hit is centred on the thing you can see.
const PLANKS=15,STEP=.77,PLANK=.73,ACROSS=4,PILES=4,PILE_GAP=3.6,PILE=.28,PILE_OUT=1.95
export const JETTY={
 reach:(PLANKS-1)*STEP,                   // 10.78 m from the shore end of the deck to the far end
 len:(PLANKS-1)*STEP+PLANK,               // 11.51 m end to end - the block's length
 wide:Math.max(ACROSS,2*PILE_OUT+PILE),   // 4.18 m - the piles stand a little proud of the planks
 // The deck's surface above the LAKE BED, which is what the item now stands on: its middle is out over
 // the water. Measured over 400 seeds, the bank rises .31 to .50 m across the deck's half length, so a
 // deck half a metre above the bed meets the grass at its shore end on every seed - never buried, never
 // more than .2 m proud - and stands clear of the water at the far end, which is what the piles are for.
 top:.5
}
export function lane(seed,y,main){
 const f=join(y)
 return main+(bank(seed,y)+17-main)*f
}
export function shore(seed,x,y){
 const v=y-center(seed)
 return Math.max(x-bank(seed,y),-221+6*Math.cos(v/16)-x,Math.abs(v)*1.14-83+((x+173)/9)**2)
}
export function carve(seed,x,y,main,road,h){
 if(y<=start||y>=end||x>main+6)return h
 const u=x-lane(seed,y,main),d=shore(seed,x,y),v=y-center(seed)
 const rise=Math.min((y-1360)*.193+37.4,(1640-y)*.18+38.5)
 const shelf=ease((y-1320)/75)*ease((1680-y)/77)*ease((main-x-10)/28)
 const level=road+(Math.min(55+.65*Math.sin(v/39),rise)-road)*shelf
 const cut=ease((45-Math.abs(u))/26)*ease((y-start)/28)*ease((end-y)/28)
 // Where the roads separate, retain a rock spine until the lake opens up.
 // Grade the far shore into terraces rather than stretching a single
 // rock face from the water to the height of the old ridge.
 const near=ease((y-1300)/95)*ease((1700-y)/82)*ease((main-x-26)/36)*ease((284+x)/36)
 const climb=Math.max(0,Math.min(d-6,Math.abs(u)-21))
 const cap=level+climb*(.53+.24*Math.cos(y/16+x/23))+.013*climb*climb
 const hill=h+Math.min(0,cap-h)*near
 const ledge=hill+(level-hill)*cut
 const basin=ease((15-d)/10)*ease((Math.abs(u)-6)/8)
 const rail=ease((v-51)/14)*ease((124-v)/13)*ease((14-Math.abs(x+60))/9)*ease((main-x-10)/10)
 return ledge+(53+(v-88)*.012-ledge)*rail+(53+2*ease((d+2)/15)-ledge)*basin
}
export function lots(b,line,add){
 const {pass:seed,x,y}=b,Y=center(seed)
 const X=v=>lane(seed,v,line(seed,v))
 if(y<end&&y+48>start){
  const pts=[]
  for(let v=Math.max(start,y-10);v<=Math.min(end,y+58);v+=2)pts.push([X(v)-x,v-y])
  if(pts.some(([u])=>u>-15&&u<63))b.over.lines.push({pts,w:9,scenic:true,alder:true})
 }
 for(const v of [start-9,end+9])add('directory',line(seed,v)-11,v,1,1,4,null,0,{label:'ALDER LAKE'})
 for(const v of [1316,1694])add('directory',(X(v)+line(seed,v))/2,v,1,1,4,null,0,{label:v===1316?'< ALDER LAKE':'ALDER LAKE >'})
 for(let i=-2;i<=2;i++){
  const v=Y+22*i+(mix(seed,i,6)%5-2)
  add('lodge',X(v)+13+mix(seed,i,91)%4,v,9,9,9,'wood',(i+2+seed)%5)
  if(i<2){
   add('pine',X(v+10)+11,v+10,1,1,12+mix(seed,i,16)%13,'wood',i+2)
   add('pine',X(v+12)+19,v+12,1,1,18+mix(seed,i,71)%12,'wood',i+1)
  }
 }
 add('bushPlane',-179+mix(seed,45,11)%17,Y-19,12,10,3,'metal',seed%3)
 // The shore end of the deck stays where it always was, 2 m in from the bank; the item moves out to the
 // MIDDLE of what it draws, so the block covers the deck and all four pairs of piles.
 add('landing',bank(seed,Y)+2-JETTY.reach/2,Y,JETTY.len,JETTY.wide,2,'wood',0)
 add('bivouac',X(Y-44)-11,Y-44,5,4,3,'wood',1)
 add('bivouac',X(Y+42)-11,Y+42,5,4,3,'wood',2)
 // An abandoned ore line disappearing into the uphill cut.
 for(let k=-5;k<=5;k++){
  const v=Y+88+k*4
  add('oreRail',-60,v,3,4,1,null,k+5)
 }
 add('adit',-60,Y+109,10,6,8,'stone',0)
 for(let v=start+56;v<end-45;v+=12){
  if(Math.abs(v-Y)<67||Math.abs(X(v)-line(seed,v))<26)continue
  add('guideStone',X(v)-7,v,.3,.3,1,null,v%5)
 }
}
export function reserved(seed,x,y,main){
 if(y<start-12||y>end+12)return false
 const v=y-center(seed),d=x-lane(seed,y,main)
 return Math.abs(d)<12||shore(seed,x,y)<4||
  Math.abs(v)<62&&d>-18&&d<24||
  v>58&&v<126&&Math.abs(x+60)<13
}
export function paint(c,b){
 const {pass:seed,x,y}=b
 if(Math.abs(y+24-center(seed))>96)return
 for(const v of [center(seed)-42,center(seed),center(seed)+42]){
  const u=bank(seed,v)-x
  c.fillStyle='#c6a879';c.fillRect(u+1,v-y-2,20,4)
 }
}
export function prop(m,o){
 const B=m.box.bind(m),s=o.style,wood='#82452c',cream='#fbe6b5',dark='#242e3b',cedar='#b76a37'
 switch(o.type){
 case 'lodge':{
  const roof=['#245655','#77433a','#364255','#9c4131','#476248'][s]
  B(0,0,-1,9,9,5.4,wood)
  for(let j=0;j<10;j++)B(0,0,j*.44,9.18,9.16,.36,j%2?[cedar,'#8d5140','#bf8752','#a45631','#af8061'][s]:'#a95d34')
  for(let k=0;k<10;k++)B(0,0,4.4+k*.43,10.6,10.4-k,.46,roof)
  B(2,2,5,1.15,1.12,4.4,'#796760');B(2,2,9.3,1.45,1.4,.32,dark)
  for(const d of [-1,1]){
   B(-4.62,d*2.7,1.37,.14,2.37,1.94,cream)
   B(-4.71,d*2.7,1.49,.11,2.12,1.68,'#365467')
   B(-4.8,d*2.7,1.49,.08,.1,1.7,cream)
   B(-6.35,d*3.8,0,.23,.23,3.68,wood)
   B(-5.47,d*3.8,1.22,2.2,.14,.18,cream)
   B(0,d*4.63,1.22,4.8,.16,2.04,dark)
   for(const a of [-1,1])B(a*1.1,d*4.75,1.36,2,.13,1.77,s%2?'#ffc86e':'#71919a')
  }
  if(s%2){
   for(let j=-2;j<3;j++)B(-5.52,j*1.18,4.74,1.6,1.02,1.78,wood)
   B(-6.36,0,5.04,.1,4.8,1.28,'#ffd597');B(-5.45,0,6.46,2.7,6.3,.41,roof)
  }
  B(-4.7,0,.32,.22,1.6,2.8,roof);B(-5.5,0,3.6,2.65,9,.36,roof)
  B(-5.5,0,-.4,2.6,9,.8,wood);B(-7,0,0,.6,2,.21,cedar)
  break
 }
 case 'bushPlane':
  for(const a of [-1,1]){
   B(a*1.78,0,-.27,.86,7,.69,cream)
   B(a*1.78,0,.42,.29,3,.71,dark)
   B(a*5.63,0,3.74,.65,2.32,.31,'#cf4525')
   m.line(dark,.1,0,0,1.15,a*4,0,3.8)
  }
  B(0,0,1.1,2.18,8,1.6,'#c44226');B(0,1,2.7,2.16,3,1.04,'#2d4b62')
  B(0,0,3.74,11,2.32,.31,cream);B(0,-3.6,2.54,.43,1.7,2.07,'#d65427')
  B(0,-3.7,2.51,4,1.4,.21,cream);B(0,4.2,1.99,3.5,.14,.16,dark)
  break
 case 'landing':{
  // Drawn about the item's own middle, out of the same constants the block is sized from (JETTY, top
  // of this file). `x0` is the shore end of the deck; the planks step from there out over the water.
  // The piles carry the deck half a metre above the lake bed and stand half a metre proud of it, which
  // is the only thing on a jetty tall enough to be worth hitting - and now it is inside the block.
  const x0=JETTY.reach/2,top=JETTY.top
  for(let k=0;k<PLANKS;k++)B(x0-k*STEP,0,top-.32,PLANK,ACROSS,.32,k%3?cedar:wood)
  for(const d of [-1,1])for(let k=0;k<PILES;k++)B(x0-PILE_GAP*k,d*PILE_OUT,top-4.5,PILE,PILE,5,wood)
  for(let k=0;k<3;k++)B(x0-8+2*k,0,top,1.3,1.4,.76,k===1?'#428da1':wood)
  break
 }
 case 'bivouac':
  for(let k=0;k<7;k++)B(0,0,k*.37,4.3,4.3-k*.59,.39,s===1?'#e97822':'#498486')
  B(2.16,0,0,.12,1.3,1.44,dark)
  for(let j=0;j<7;j++)B(3+.74*Math.cos(j*.9),2+.74*Math.sin(j*.9),0,.44,.4,.32,'#696464')
  B(3,2,0,.85,.74,.43,'#ff6224');B(3,2,.36,.48,.36,.54,'#ffd340')
  break
 case 'oreRail':
  for(let j=0;j<4;j++)B(0,j-1.5,-.18,3,.42,.37,wood)
  for(const d of [-1,1])B(d,0,.19,.17,4.2,.14,dark)
  if(s===4||s===7){
   B(0,0,.35,2,2.9,.6,dark);B(0,0,.95,2.5,3.2,1.4,'#a54b30')
   B(0,0,2.35,1.86,2.66,.45,'#52525c')
  }
  break
 case 'adit':
  B(0,0,-1,10,6,9,'#675b53');B(0,-3.1,0,5,.28,5,dark)
  for(const d of [-1,1])B(d*2.55,-3.42,0,.6,.64,5.4,wood)
  B(0,-3.42,5,6.5,.73,1.1,wood);m.text('ALDER  07',0,-3.84,5.53,.64,cream,5)
  break
 case 'fishStand':{
  const hue=s?'#dc5736':'#2e8990'
  for(const a of [-1,1])for(const d of [-1,1])B(a*2,d*2.5,0,.22,.22,3.2,wood)
  for(let k=0;k<10;k++)B(0,k*.61-2.75,3.2,5.8,.62,.31,k%2?cream:hue)
  B(0,-2.64,2.52,5.3,.25,.91,hue);m.text(s?'FRESH CRAB':'OYSTERS',0,-2.8,3,.54,cream,4.7)
  B(-1.7,0,0,1.12,5,1,cedar)
  for(let k=0;k<5;k++){
   B(-1.7,k-2,1,1, .93,.22,dark)
   for(let a=0;a<3;a++)B(-1.7,k-2.3+.3*a,1.23,.74,.22,.2,s?'#fc7647':'#c6d9db')
  }
  for(let j=0;j<3;j++)B(.74,1.45,j*.67,1.6,1.4,.64,j===1?hue:wood)
  break
 }
 case 'skiff':
  for(const a of [-1,1])B(0,2*a,0,4,.5,.87,wood)
  for(let j=0;j<4;j++)B(0,0,.71+j*.29,2+j*.48,6.6+j*.44,.3,j===3?cream:s?'#3483a1':'#c64930')
  B(0,0,1.86,3.3,7,.08,wood)
  for(const a of [-1,1])B(0,2*a,1.96,3,.54,.12,cream)
  B(0,1,1.96,.17,.17,4,dark);B(.68,1,5.31,1.28,.13,.55,'#ff7436')
  break
 case 'bollard':
  B(0,0,0,.48,.48,1.16,wood);B(0,0,.95,.53,.53,.13,cream);break
 case 'guideStone':
  B(0,0,-.25,.35,.33,1.22,cream);B(0,0,.71,.36,.34,.22,'#f28821');break
 default:return false
 }
 return true
}

export function life(s,g,b,G){
 const t=s.sky.reduce?0:g.t
 for(const o of b.items){
  if(o.type==='lodge'||o.type==='bivouac'){
   const home=o.type==='lodge',x=o.x+(home?2:3),y=o.y+2
   const h=G(g.seed,o.x,o.y)+(home?9.4:.74)
   for(let j=0;j<5;j++){
    const p=(t*.26+j*.2+o.style*.13)%1,size=.37+p*.69
    s.box(x+p*p*3,y+p*.7,h+p*5,size,size,size,p<.5?0xa4a3a0:0xcacece)
   }
  }
  if(o.type==='landing'||o.type==='beaconHouse'){
   const sea=o.type==='beaconHouse'
   for(let j=0;j<5;j++){
    const a=t*.28+j*.37,x=o.x+(sea?39:-31)+Math.sin(a)*18,y=o.y+Math.cos(a)*31+j*2
    const z=(sea?23:59)+j*1.6+Math.sin(a*4)
    for(const side of [-1,1])for(const r of [.2,.6])s.box(x+r*side*Math.cos(a),y+r*side*Math.sin(a),z+r*Math.sin(t*6+j)*.53,.45,.24,.13,0xfff4db,-a)
   }
   if(sea)for(let j=0;j<3;j++){
    const x=83+j*14,y=o.y-22+j*16,z=.8+.18*Math.sin(t+j)
    s.box(x,y,z,4,10,1.8,0x233957)
    s.box(x,y,z+1,4.3,10.2,.4,0xe65939)
    s.box(x,y,z+2,3.7,5,2,0xf7e1bb)
    s.box(x,y,z+3,3.8,4.7,.75,0x386382)
    s.box(x,y,z+7,.22,.22,11,0x53434a)
    s.box(x+1,y,z+12,2,.23,1,0xff802b)
   }
  }
 }
}
