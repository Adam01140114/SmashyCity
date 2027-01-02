import {ROAD_EDGE} from './roadwidth.js'
import * as northCoast from './scenic.js'
// North of the Skyway. The approach roads and gorge use the same sampled
// surface as the tires. Only the two raised crossings use separate decks.
import {surface as divideSurface} from './divide.js'
import {mix} from './region.js'
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
export const inPass=(i,j)=>i>=-3&&i<3&&j>=9&&j<18
export const passName=j=>j<12?'Cedar Pass':j<15?'Copper Gorge':'Pelican Bluffs'
export function line(seed,y){
 const north=y>648,t=clamp((north?y-696:y-432)/168)
 const k=mix(seed,27,north?1:0)
 return Math.sin(Math.PI*t)**2*((north?1:-1)*(17+k%10)+9*Math.sin(t*7+(k%13)*.3))
}
const river=(x,y)=>Math.abs(y-648-5*Math.sin(x/17))
const edge=(x,y)=>Math.min(144-Math.abs(x),y-432,864-y)
const cliff=(seed,x,y)=>x-line(seed,y)-23-4*Math.sin(y/14)
const spur=(seed,y)=>line(seed,y)-31*Math.sin(Math.PI*clamp((y-708)/112))**2
const ramp=x=>528+Math.sign(x)*32*smooth((96-Math.abs(x))/42)
// the steepest average grade a handover may use; smoothstep peaks at 1.5x its average, so the ground
// meets at most 1.5 * this. Named here because tools/geography.mjs reads it.
export const HANDOVER=.17
export function passHeight(seed,x,y,base,entry=0){
 const d=edge(x,y)
 if(d<=0)return base
 const dx=x-line(seed,y),t=Math.abs(y-648)
 const ridge=42+22*Math.sin(y/29+seed%7)+11*Math.cos(x/11+y/23)
 const rise=clamp((216-t)/164)
 const high=entry+(34-entry)*(rise-.055*Math.sin(2*Math.PI*rise))
 const mountain=ridge*smooth((-dx-13)/48)*smooth((Math.abs(y-528)-40)/32)*(1-.95*smooth((y-680)/28)*smooth((830-y)/20))
 const inlet=smooth(cliff(seed,x,y)/11)*smooth((y-644)/40)*smooth((827-y)/32)
 const gorge=1-smooth((river(x,y)-9)/25)
 const h=(high+mountain)*(1-Math.max(inlet,gorge))
 // A REGION HANDS ITS HEIGHT BACK OVER A DISTANCE THAT FITS THE HEIGHT. This used to be a flat 36 m
 // whatever the pass stood at, and at y = 528 on seed 413 it stood 13.8 m over the country outside it:
 // 13.8 m given back over 36 m, which a smoothstep delivers at up to 1.5 times its average - 57% at the
 // steepest, on ground the world calls 'road' the whole way across, because the pass's own road leaves
 // by exactly here. That is tools/geography.mjs's worst cliff on seed 413 and it is what Robert
 // photographed as a road raised high above the ground with a drop off the side of it.
 //
 // So the handover is as long as it needs to be: HANDOVER is the steepest AVERAGE grade it may use, and
 // the 1.5 is smoothstep's own peak against that average, so the number below is the real ceiling the
 // ground meets. Never shorter than the 36 m it always was, so flat country is untouched.
 const give=Math.abs(h-base)
 const blend=smooth(d/Math.max(36,give/HANDOVER))
 return base+(h-base)*blend
}
// WHERE THE WATER IS IN THIS PASS, as one expression in one place: the river down the gorge and the
// sea inlet at the foot of the bluffs. passSurface() below paints from it, and city/world.js `wet`
// brings the macro landform down to it, so the gorge cannot have two different shorelines - the same
// rule city/breakwater.js bwShore already follows for the coast town. PURE GEOMETRY, deliberately:
// `wet` is asked from inside the question "how high is the ground here", so anything this touches
// that reads a height would be a loop (city/region.js `probing` is the note on that circle).
export const passWater=(seed,x,y)=>river(x,y)<7||cliff(seed,x,y)>12&&y>684&&y<795&&x<108
export function passSurface(seed,x,y){
 if(edge(x,y)<=ROAD_EDGE)return 'road'
 const dx=x-line(seed,y)
 if(passWater(seed,x,y))return 'water'
 if(Math.abs(dx)<6.2&&Math.abs(y-648)>=48)return 'road'
 if(x<=0&&x>=line(seed,560)&&Math.abs(y-560)<5.6)return 'road'
 if(Math.abs(x)<=101&&Math.abs(y-ramp(x))<5.6)return 'road'
 if(Math.abs(x)>=96&&Math.abs(y-528)<5.6)return 'road'
 if(y>708&&y<820&&Math.abs(x-spur(seed,y))<3.8)return 'gravel'
 if(Math.hypot(dx-11,y-756)<8)return 'stone'
 return 'grass'
}
export function passBlock(seed,i,j,G){
 const x=i*48,y=j*48,id=i+','+j,items=[],lines=[]
 const b={id,i,j,x,y,items,pass:seed,zone:passName(j),rural:true,key:'pass'+seed+'/'+id,map:'#789d73',radar:'#426757',over:{lines,rb:[],sig:id}}
 const add=(type,u,v,w,l,h,extra={})=>items.push({id:id+'/p'+items.length,owner:id,type,x:u,y:v,w,l,h,style:items.length%5,block:false,...extra})
 const path=(pts,w,gravel=false)=>{
  if(pts.some(([u,v])=>u>=x-14&&u<=x+62&&v>=y-14&&v<=y+62))
   lines.push({pts:pts.map(([u,v])=>[u-x,v-y]),w,gravel,scenic:true})
 }
 const seq=(a,z,f)=>Array.from({length:(z-a)/4+1},(_,k)=>f(a+4*k))
 if(j!==13)path(seq(j===14?696:y,j===12?600:y+48,v=>[line(seed,v),v]),12.4)
 if(j>=14&&j<=17)path(seq(708,820,v=>[spur(seed,v),v]),7.6,true)
 for(const k of [-1,1]){
  path(seq(0,96,t=>[k*t,ramp(k*(t||.01))]),11.2)
  path([[0,528+32*k],[line(seed,528+32*k),528+32*k]],11.2)
  path([[96*k,528],[120*k,528],[144*k,528]],11.2)
  path([[144*k,y],[144*k,y+48]],2*ROAD_EDGE)
 }
 if(j===9||j===17)path([[x,j===9?432:864],[x+48,j===9?432:864]],2*ROAD_EDGE)
 if(i===0&&j===13)lines.push({pts:[[0,-24],[0,72]],w:14,scenic:true,deck:true})
 if(j===11&&i>=-2&&i<2)lines.push({pts:[[0,0],[48,0]],w:11.2,scenic:true,deck:true})
 if(i===0&&(j===12||j===13||j===14)){
  // THE DECK MEETS THE ROAD AT BOTH ABUTMENTS. It was a flat 34.08 m for the whole 96 m crossing,
  // one number for every seed - and the ground at the two ends is not one number: on seed 7 the
  // north abutment is at 33.20, so the bridge ended in a 0.90 m kerb and `roads.js deckFloor()`,
  // which will climb 0.70, would not put a car on it from that side at all. Same fault as the canyon
  // crossings in city/canyon.js, same remedy: one ruled surface pinned to the ground at each end,
  // sliced by whichever of the three chunks is being built, so the three pieces stay one straight
  // line. It moves the middle of the span by about a third of a metre at worst - the towers stand
  // from the ground on their own - and it is what tools/abutment.mjs measures.
  //
  // AND THE STRAIGHT LINE IS LIFTED UNTIL IT CLEARS THE GROUND UNDER IT. A chord between the two
  // abutments is not automatically above the land between them: the road crests a few metres inside
  // the southern abutment before it drops into the gorge, and on seed 6 the chord passed 2 cm UNDER
  // that crest at y=610 - a deck buried in the ground, which deckFloor() refuses outright (it wants
  // a floor above the ground, `f>0`), so the car was on nothing. One pass down the centre line finds
  // the worst shortfall and both ends go up by it, which keeps the deck straight and keeps the lift
  // off the abutments: measured over 64 seeds the worst is 0.28 m, so the step onto the bridge stays
  // far inside deckFloor's 0.70 m. It is the same sum everywhere because it reads only the seed.
  const DK=(()=>{
   const h0=G(seed,0,600)+.15,h1=G(seed,0,696)+.15,line=v=>h0+(h1-h0)*(v-600)/96
   let lift=0
   for(let v=600;v<=696;v+=2)lift=Math.max(lift,G(seed,0,v)+.15-line(v))
   return v=>line(v)+lift
  })()
  const a=Math.max(y,600),z=Math.min(y+48,696),v=(a+z)/2,g=G(seed,0,v)
  add('span',0,v,14,z-a,Math.max(DK(a),DK(z))-g,{ax:'y',g,a0:DK(a),a1:DK(z),pass:true})
  for(const k of [-1,1])for(let q=a+2;q<z;q+=4){
   const u=k*7.2,h=DK(q)-G(seed,u,q)
   add('guard',u,q,.42,4,h+.87,{top:h,z0:h-.55,block:true,mat:'stone'})
  }
  if(j===13)add('suspension',0,648,17,96,59,{g:0})
 }
 if(j===11&&i>=-2&&i<2){
  const height=u=>G(seed,u,528)+.06+10*smooth((96-Math.abs(u))/62)
  for(let u=x;u<x+48;u+=8){
   const g=G(seed,u+4,528),a0=height(u),a1=height(u+8),top=(a0+a1)/2-g
   add('span',u+4,528,8,11.2,Math.max(a0,a1)-g,{g,ax:'x',a0,a1})
   if(Math.abs(u+4)<84)for(const k of [-1,1]){
    const v=528+k*5.72,h=(a0+a1)/2-G(seed,u+4,v)
    add('guard',u+4,v,8,.4,h+.89,{top:h,z0:h-1,block:true,mat:'stone'})
   }
   if(Math.abs(u+4)===44)add('pier',u+4,528,1.8,10,top-.8,{ax:'x'})
  }
 }
 for(let k=0;k<26;k++){
  const r=mix(seed,i*37+k,j),u=x+2+r%44,v=y+2+(r>>>10)%44
  const dx=u-line(seed,v)
  if(edge(u,v)<10||Math.abs(dx)<10||Math.abs(v-528)<11||Math.abs(v-ramp(u))<9||Math.abs(u)<45&&Math.abs(Math.abs(v-528)-32)<10||river(u,v)<13||
    v>=700&&v<=826&&Math.abs(u-spur(seed,v))<7||v>644&&v<828&&dx>4||
    items.some(o=>o.type==='pine'&&Math.hypot(u-o.x,v-o.y)<5))continue
  const rock=river(u,v)<28||dx< -46&&v<690
  if(Math.abs(dx)<12&&Math.abs(v-648)<49)continue
  if(rock)add('boulder',u,v,4,4,3+r%7,{block:true,mat:'stone'})
  // A WOOD IS NOT ONLY TREES - the fourth and last generator that needed it. Pelican Bluffs was
  // 170 pines, 15 markers, 5 posts, a coin and a viewer: five kinds, clearing the floor, and still
  // a wall of identical trees to drive past. Found by reading an item's id (2,17/p0, key pass413)
  // rather than opening files until one matched, which is how the third one was found too.
  else if(r%5===0){
   const which=(r>>>6)%4
   if(which===0)add('deadtree',u,v,1.1,1.1,7+r%5,{block:true,mat:'wood'})
   else if(which===1)add('woodpile',u,v,3.4,1.7,1.5,{block:true,mat:'wood'})
   // A WAYMARK ON A PASS. Somebody walked over this before there was a road, and a cairn is what they
   // left to say which way. It goes in the variety branch rather than among the pines, because a
   // waymark in a wood marks nothing (city/models-alpine.js).
   else if(which===2)add('cairn',u,v,1.6,1.5,1.62+r%6*.13,{block:true,mat:'stone'})
   else add('shrub',u,v,2.6,2.4,1.9,{})
  }
  else add('pine',u,v,.8,.8,9+r%10,{block:true,mat:'wood'})
 }
 for(let v=y+4;v<y+48;v+=8){
  if(v<590&&Math.abs(v-528)>43){
   for(const k of [-1,1]){
    const u=line(seed,v)+k*9.1
    if(u>=x&&u<x+48&&edge(u,v)>9&&!items.some(o=>o.block&&Math.hypot(u-o.x,v-o.y)<4))
     add('pine',u,v,.85,.85,17+mix(seed,k,v)%6,{block:true,mat:'wood'})
   }
  }
  if(v>594&&v<702||v>744&&v<768||Math.abs(v-528)<15)continue
  const u=line(seed,v)+6.95
  if(u>=x&&u<x+48)add('marker',u,v,.3,.3,1.4)
 }
 const view=line(seed,756)+11
 if(j===15&&view>=x&&view<x+48){
  for(let k=-2;k<=2;k++)add('post',view+6.4,756+k*2,.4,.4,.94,{block:true,mat:'stone'})
  add('viewer',view+4,756,.8,.8,1.7,{block:true,mat:'metal'})
  add('coin',view,756,1,1,1)
 }
 if(j===15&&spur(seed,756)>=x&&spur(seed,756)<x+48)
  for(const v of [746,756,766])add('coin',spur(seed,v),v,1,1,1)
 return b
}
export function paintPass(c,b){
 const {x,y,pass:seed}=b
 c.fillStyle='#71955e';c.fillRect(-1,-1,50,50)
 for(let v=0;v<48;v+=2)for(let u=0;u<48;u+=2){
  const X=x+u+1,Y=y+v+1,d=river(X,Y),dx=X-line(seed,Y)
  const t=passSurface(seed,X,Y)
  c.fillStyle=t==='water'?(d<5?'#319eaa':'#318eaf'):d<10?'#d2b17f':d<27?'#af7650':
   dx>17&&Y>654&&Y<809?'#c9ae7d':dx< -38&&Y<678?'#79867a':Y<570?'#57815a':'#93a868'
  c.fillRect(u,v,2.05,2.05)
 }
 const stroke=(pts,w,col)=>{
  c.beginPath();for(const [u,v] of pts)c.lineTo(u,v)
  c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 c.lineJoin='round';c.lineCap='round'
 for(const {pts,w,gravel,deck} of b.over.lines){
  if(deck)continue
  stroke(pts,w+.6,'#bba788');stroke(pts,w,gravel?'#ac8b60':'#f9ebd0')
  if(!gravel){
   stroke(pts,w-.45,'#505564')
   c.setLineDash([3,3]);stroke(pts,.21,'#ffcd53');c.setLineDash([])
  }
 }
 if(b.j===15){c.fillStyle='#b8aa8f';c.beginPath();c.arc(line(seed,756)+11-x,756-y,8,0,Math.PI*2);c.fill()}
}
export function passRoute(seed){
 return ['Cedar Gate','Forest climb','Under the flyover','High country','Copper Bridge','North tower','Cliff road','Pelican Lookout','Ocean descent','North exit'].map((name,k)=>{
  const y=[436,480,528,574,611,674,716,756,804,857][k]
  return {name,y,x:line(seed,y)+(k===7?11:0),id:'pass'+k,radius:k===7?8:14,z:k===5?34:0}
 })
}

export function passMap(c,b,radar){
 c.save();c.translate(b.x,b.y)
 c.fillStyle=radar?b.radar:b.map;c.fillRect(-.3,-.3,48.6,48.6)
 c.fillStyle='#348eae'
 for(let v=0;v<48;v+=6)for(let u=0;u<48;u+=6)
  if(!b.hills&&(b.north?northCoast.surface:b.divide?divideSurface:passSurface)(b.pass,b.x+u+3,b.y+v+3)==='water')c.fillRect(u,v,6,6)
 if(b.hills||b.north&&b.j>=42){
  c.beginPath();c.rect(0,0,48,48);c.clip()
  c.strokeStyle='#575669'
  for(const {pts,w} of b.over.lines){
   c.beginPath();for(const [u,v] of pts)c.lineTo(u,v)
   c.lineWidth=w;c.stroke()
  }
 }
 c.restore()
}
