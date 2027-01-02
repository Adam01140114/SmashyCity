import {ROAD_EDGE} from './roadwidth.js'
import {life} from './wilds.js'
import * as range from './divide.js'
import {mix} from './region.js'

// East of the starter district. All distances are metres, including the
// sampling interval shared by the road paint and the navigation line.
export const valley=(i,j)=>range.divide(i,j)||i>=9&&i<18&&j>=-3&&j<3
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
const edge=(x,y)=>Math.min(x-432,864-x,144-Math.abs(y))
// the gradient the valley mouth is allowed to lean at, and how far the hillsides take to form
const LEAN=.18,SIDE=52
export function bend(seed,x){
 if(x>864)return range.spine(seed,x)
 const t=(x-432)/432,n=mix(seed,31,7)
 return Math.sin(Math.PI*t)**2*((n&1?1:-1)*(24+n%10)*Math.sin(t*10)+12*Math.sin(16*t+(n>>>8)%6283*.001))
}
export const valleyName=i=>i>=18?range.regionName(i):i<12?'Redwood Hollow':i<15?'Amber Falls':'Lupine Valley'
export function valleyHeight(seed,x,y,base){
 const d=edge(x,y)
 if(d<=0)return base
 const dy=y-bend(seed,x),t=(x-432)/432
 const road=(17+seed%5)*Math.sin(Math.PI*t)**2+2*Math.sin(t*12)
 const folds=45+18*Math.sin(x/29+seed%19)+12*Math.sin(x/13+y/21)+7*Math.sin(y/8)
 const wall=ease((Math.abs(dy)-17)/64)*(dy>0?1:.54)
 const bluff=24*ease((dy-24)/12)*ease((50-Math.abs(x-648))/30)
 const bed=road+wall*folds+bluff
 // HOW LONG THE VALLEY TAKES TO BECOME A VALLEY - along it and across it, which are not one number.
 //
 // This was a single ease over the nearest edge, 52 m whichever edge that happened to be. Across the
 // valley 52 m is right: that edge is a hillside, and a hillside is meant to be steep. ALONG the
 // valley that edge is its MOUTH, and the valley road drives straight in through it. A smoothstep's
 // steepest gradient is 1.5 * drop / length, so once the geography overhaul's macro relief left
 // 15-19 m of country standing outside the mouth, 52 m made that road 46% of grade - a wall, not a
 // road. tools/earth.mjs caught it at 0.459 m per metre on seed 1, against its 0.35 limit, and 5 of
 // 64 seeds were over.
 //
 // So the fade in through the WEST mouth follows the drop: it is a ramp at the same gradient however
 // deep the valley has to cut, which is what GEOGRAPHY.md means by smoothing every transition
 // between gradients. Never shorter than the old 52 m, so a shallow valley is exactly what it was.
 //
 // ONLY the west mouth. Lengthening the other two as well cost a measurement: the east end hands over
 // to divideHeight at x=864, and terrain.js flattens the shared saddle there by pulling the base
 // toward zero between x=812 and x=954 - a 17 m ramp of its own that the fully-formed valley has
 // always covered. Fading the valley out earlier uncovered it, and the road went to 1.25 m per metre,
 // three times worse than the fault being fixed. The sides are hillsides and are meant to be steep.
 const run=Math.max(SIDE,1.5*Math.abs(bed-base)/LEAN)
 return base+(bed-base)*ease(Math.min((x-432)/run,(864-x)/SIDE,(144-Math.abs(y))/SIDE))
}
// The valley itself has no water; everything east of x = 864 is the divide's, and it answers for its
// own (city/divide.js water). Same dispatch valleySurface() below uses, so the two cannot disagree.
export const valleyWater=(seed,x,y)=>x>=864&&range.divideWater(seed,x,y)
export function valleySurface(seed,x,y){
 if(x>=864)return range.surface(seed,x,y)
 return edge(x,y)<ROAD_EDGE||Math.abs(y-bend(seed,x))<ROAD_EDGE?'road':'grass'
}
export function valleyRoute(seed){
 return ['East Gate','Cathedral Grove','Fox Hollow','Maple Bend','Amber Falls','The Saddle','Lupine Meadow','Sunrise Gate'].map((name,i)=>{
  const x=[436,490,544,598,648,704,772,858][i]
  return {x,y:bend(seed,x),id:'valley'+i,name,radius:16}
 }).concat(range.stops(seed))
}
export function valleyBlock(seed,i,j){
 if(i>=18)return range.block(seed,i,j)
 const x=i*48,y=j*48,id=i+','+j,items=[],lines=[],zone=valleyName(i)
 const hue=i<12?'#487965':i<15?'#ac7947':'#91ac57'
 const b={x,y,i,j,id,zone,items,rural:true,valley:true,pass:seed,key:'valley'+seed+'/'+id,map:hue,radar:hue,over:{lines,rb:[],sig:id}}
 const path=pts=>lines.push({pts,w:2*ROAD_EDGE,scenic:true})
 const curve=Array.from({length:15},(_,k)=>[(k-1)*4,bend(seed,x+(k-1)*4)-y])
 if(curve.some(p=>p[1]>-12&&p[1]<60))path(curve)
 if(i===9||i===17){const u=i===9?0:48;path([[u,-8],[u,56]])}
 if(j===-3||j===2){const v=j===-3?0:48;path([[-8,v],[56,v]])}
 function add(type,u,v,h,n,extra={}){
  items.push({id:id+'/e'+items.length,owner:id,x:u,y:v,type,w:.95,l:.95,h,style:n%6,block:false,...extra})
 }
 // WHICH WOODLAND FEATURE A CHUNK GETS CYCLES WITH THE ITEM'S INDEX, offset once per chunk - it is
 // NOT ten independent lots. Drawn independently, each kind is about 2% of the items in a chunk, and
 // the even-numbered chunks tools/connected.mjs and tools/modelsplit.mjs sample came up with no ford
 // in any of them at all: both checks skip a type they cannot find a placed example of, so the model
 // was in the game and outside every instrument, silently, with every check green. Stepping through
 // the ten in order from a per-chunk offset gives a chunk DIFFERENT kinds rather than a random
 // handful, and no kind can be systematically absent from a sample of chunks.
 const turn=mix(seed,i*3+1,j*5+2)>>>0
 const turn2=mix(seed,i*7+5,j*13+3)>>>0
 for(let k=0;k<42;k++){
  const n=mix(seed^k,i,j),u=x+2+n%44,v=y+2+(n>>>9)%44,dy=v-bend(seed,u)
  if(edge(u,v)<10||Math.abs(dy)<11||Math.abs(u-648)<14&&dy>0&&dy<52)continue
  if(items.some(o=>(u-o.x)**2+(v-o.y)**2<31))continue
  const far=Math.abs(dy)>55
  if(i>=15&&!far&&n%8!==0)continue
  const red=i<12,autumn=!red&&i<15
  // A WOOD IS NOT ONLY TREES.
  //
  // Ranking zones by how many KINDS of thing they hold, rather than how many things, found Redwood
  // Hollow, Amber Falls and Lupine Valley with exactly TWO each: pine and vergeBloom. Three hundred
  // pines and thirty flowers per eighteen chunks. They scored WELL on items per chunk - 13 to 18,
  // mid-table - which is exactly why counting alone never showed it. They are dense and identical,
  // and driving through one is trees, trees, trees.
  //
  // So one in five of the trees becomes something off the forest floor instead: a dead standing
  // trunk, a fallen log, a fern clump, a bramble, or a thicket. The trunk, the log and the thicket
  // already had models; the fern and the bramble were written for this (city/models-planting.js),
  // because they are what is actually under a conifer and a wood with neither in it is bare.
  // Sized small on purpose so they read as understory rather
  // than as a second storey of trees - the point is to break the repetition at eye level, which is
  // where a driver sees it.
  if(n%5===0){
   const which=(n>>>7)%5
   if(which===0)add('deadtree',u,v,7+n%5,n,{block:true,mat:'wood',w:1.1,l:1.1})
   else if(which===1)add('woodpile',u,v,1.5,n,{block:true,mat:'wood',w:3.4,l:1.7})
   else if(which===2)add('fernClump',u,v,1.35,n,{w:1.9,l:1.8})
   else if(which===3)add('bramble',u,v,1.5,n,{w:2.4,l:2.2})
   else add('shrub',u,v,1.9,n,{w:2.6,l:2.4})
   continue
  }
  // AND A WOOD HAS A FLOOR, which the branch above is still not about. Those five are understory -
  // another short green mass under a tall green mass - and ranking these three zones by how many KINDS
  // of thing they hold is what found the problem in the first place. What a driver passing at 40 m/s
  // has still never seen in Redwood Hollow is the GROUND: colour on it, water across it, holes dug
  // into it, and somebody's work left standing in it.
  //
  // So a second one in five becomes a woodland feature off the floor (city/models-n-woodland.js). The
  // five understory kinds above are untouched on purpose - they are placed nowhere else in the world,
  // so thinning them would quietly take fernClump and bramble out of every check that needs a placed
  // example of them. These ten come out of the PINES instead, which there are three hundred of.
  //
  // WHY EVERY ONE OF THE TEN IS OFFERED IN EVERY VALLEY CHUNK rather than one kind per zone: a model
  // that only occurs in Redwood Hollow occurs in one chunk column of the sampled sweep, and whether
  // tools/connected.mjs and tools/modelsplit.mjs ever find an example of it to measure comes down to
  // luck. Variety by zone belongs in the model, which hashes its own position; it does not belong in
  // a placement rule that decides whether a model is under the instruments at all.
  //
  // THE BLOCKING ONES CLAIM UNDER 6 m2 OF FOOTPRINT. city/civic.js groundworks() lays a masonry pad
  // under any blocking item over that standing on a slope, and a charcoal clamp or a nurse log on a
  // concrete standing is absurd. The wide ones - the sett, the ford, the carpet, the ring - are
  // ground features you drive over and are not blocking at all.
  if(n%5===2){
   const which=(k+(turn>>>5))%10,v2=(n>>>17)%4
   if(which===0)add('coppiceStool',u,v,3.2+v2*.2,n,{block:true,mat:'wood',w:1.6,l:1.6})
   else if(which===1)add('hollyBush',u,v,2.5+v2*.18,n,{w:2.2,l:2})
   else if(which===2)add('nurseLog',u,v,2.2+(v2%3)*.2,n,{block:true,mat:'wood',w:4.2,l:1.3})
   else if(which===3)add('bluebellCarpet',u,v,.5,n,{w:2.2,l:2})
   else if(which===4)add('charcoalStack',u,v,2.5+(v2%3)*.15,n,{block:true,mat:'wood',w:2.4,l:2.4})
   else if(which===5)add('badgerSett',u,v,1.1,n,{w:3.4,l:2.6})
   else if(which===6)add('streamCrossing',u,v,1,n,{w:4.6,l:3})
   else if(which===7)add('ivyTrunk',u,v,7+v2,n,{block:true,mat:'wood',w:1.2,l:1.2})
   else if(which===8)add('mossBoulder',u,v,1.5+(v2%3)*.12,n,{block:true,mat:'stone',w:2.2,l:2})
   else add('toadstoolRing',u,v,.45,n,{w:2.8,l:2.6})
   continue
  }
  // AND A WOOD HAS WRECKAGE IN IT. The two branches above are what GROWS on a forest floor and what
  // somebody has DONE on it; a third one in five is now what has DIED on it
  // (city/models-n-dead.js). Decay is what makes a wood read as two hundred years old rather than
  // planted last spring - and each of these ten says what happened here, which is a thing no amount
  // of green understory can say: a pale ring-marked stump means a saw, a white ash floor means fire,
  // a trunk hung up in a fork means a storm, a fence with its wire down means nobody comes here.
  //
  // THE KIND CYCLES WITH THE ITEM'S INDEX off a SECOND per-chunk offset, for exactly the reason the
  // branch above does: ten kinds drawn independently at about 2% each means a sample of every second
  // chunk can miss one entirely, and tools/connected.mjs, modelsplit.mjs and modelcards.mjs all SKIP
  // a type they cannot find a placed example of. turn2 is mixed separately rather than being another
  // slice of `turn`, so the two branches do not step through their lists in lock-step and a chunk
  // does not get kind 3 of both every time.
  //
  // THE BLOCKING ONES CLAIM UNDER 6 m2 OF FOOTPRINT, like the branch above: city/civic.js
  // groundworks() lays a masonry pad under any blocking item over that standing on a slope, and a
  // burnt stand or a hollow log on a concrete standing is absurd. The crater, the fence line and the
  // puffballs are ground features you drive over and do not block at all.
  if(n%5===4){
   const which=(k+(turn2>>>7))%10,v3=(n>>>13)%4
   if(which===0)add('sawnStump',u,v,.9+v3*.05,n,{block:true,mat:'wood',w:1.5,l:1.5})
   else if(which===1)add('hungTrunk',u,v,5.8+v3*.5,n,{block:true,mat:'wood',w:1.1,l:5.2})
   else if(which===2)add('hollowLog',u,v,1.2+(v3%3)*.08,n,{block:true,mat:'wood',w:1.3,l:3.6})
   else if(which===3)add('burntStand',u,v,5+v3*.4,n,{block:true,mat:'wood',w:2.2,l:2.4})
   else if(which===4)add('brashPile',u,v,1.5+(v3%3)*.12,n,{block:true,mat:'wood',w:2.4,l:2.2})
   else if(which===5)add('stumpCrater',u,v,.95,n,{w:3,l:2.8})
   else if(which===6)add('logShelter',u,v,2.25+(v3%3)*.09,n,{block:true,mat:'wood',w:2.4,l:1.5})
   else if(which===7)add('rottenPosts',u,v,1.35,n,{w:.9,l:4.6})
   else if(which===8)add('bracketStep',u,v,3+v3*.2,n,{block:true,mat:'wood',w:1.2,l:1.2})
   else add('puffballPatch',u,v,.62,n,{w:2.6,l:2.4})
   continue
  }
  add('pine',u,v,red?22+n%16:autumn?8+n%7:10+n%11,n,{block:true,mat:'wood',grove:red?'redwood':autumn?'amber':'fir'})
 }
 for(let k=0;k<6;k++){
  const u=x+4+k*8,n=mix(seed,u,19)
  for(const side of [-1,1]){
   const v=bend(seed,u)+side*(9+n%4)
   if(v<y||v>=y+48||edge(u,v)<10)continue
   add('vergeBloom',u,v,.6,n,{field:i>=15})
  }
 }
 return b
}
export function paintValley(c,b){
 const {x,y,pass:seed}=b
 c.fillStyle=b.i<12?'#527654':b.i<15?'#a48345':'#91b652'
 c.fillRect(-1,-1,50,50)
 if(b.divide)range.paint(c,b)
 else for(let v=0;v<48;v+=2)for(let u=0;u<48;u+=2){
  const n=mix(seed,x+u,y+v)
  c.fillStyle=n%2?'#17364518':'#ffec9619'
  c.fillRect(u,v,2,2)
  if(b.i>=15||n%4===0){
   c.fillStyle=b.i<12?'#90ad65':b.i<15?'#e79839':['#8869cb','#ffda5f','#fff6e1'][n%3]
   c.fillRect(u+(n%11)*.15,v+(n%7)*.2,.26,.2)
  }
 }
 c.lineJoin='round'
 for(const {pts,gravel,footpath} of b.over.lines){
  c.beginPath();for(const [u,v] of pts)c.lineTo(u,v)
  if(footpath){c.strokeStyle='#be9965';c.lineWidth=2.6;c.stroke();continue}
  if(gravel){
   for(const [w,col] of [[10,'#876c51'],[8.6,'#d3af80'],[5.1,'#b99368'],[3.8,'#cfac7e']]){
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
   }
   continue
  }
  const RW=2*ROAD_EDGE   // the carriageway; the rest of the stack is it plus a fixed trim
  for(const [w,col] of [[RW+1.8,'#ad9871'],[RW,'#555763'],[RW-1.2,'#fff1cc'],[RW-1.55,'#555763']]){
   c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  c.setLineDash([4,3]);c.strokeStyle='#ffce63';c.lineWidth=.2;c.stroke();c.setLineDash([])
 }
}

// A stepped ribbon follows the actual triangulated hillside. Only its white
// water moves, so the base never floats when a different seed bends the road.
export function cascade(s,g,f,G){
 if(Math.abs(f.x-648)>142||Math.abs(f.y)>150)return
 const t=s.sky.reduce?0:g.t
 for(let k=-2;k<=2;k++){
  const x=648+k*1.13,y=bend(g.seed,x)+16
  let z=G(g.seed,x,y)
  for(let j=0;j<13;j++){
   const a=y+j*2,h=G(g.seed,x,a+2),dh=Math.abs(h-z)
   s.box(x,a+1,(h+z)*.5+.14,1.17,2.06,dh+.23,k%2?0x52bace:0x72d5da)
   const u=(t*1.7+j*.29+k*.13+1)%1
   s.box(x,a+.02,h+.26-u*dh,.87,.27,.38,0xe0faf4)
   z=h
  }
  for(let i=0;i<5;i++){
   const u=(t*1.4+i*.2+2+k*.14)%1
   s.box(x+Math.sin(i)*u,y-u,G(g.seed,x,y)+.22+Math.sin(u*3.14)*.8,.29,.28,.28,0xcdf6f7,t+i)
  }
 }
}
export function fieldLife(s,g,b,n,d,G){
 if(b.divide&&d<140&&s.count<3950)life(s,g,b,G,range.spine)
 if(d>94||s.count>4250||s.sky.reduce)return
 const t=g.t+n%53,x=b.x+24,y=b.y+24
 if(b.divide){
  for(const o of b.items)if(o.type==='campfire'){
   const z=G(g.seed,o.x,o.y)
   for(let k=0;k<6;k++){
    const a=k*Math.PI/3
    s.box(o.x+.56*Math.cos(a),o.y+.56*Math.sin(a),z+.1,.4,.36,.29,0x514a47,a)
    s.box(o.x+.21*Math.cos(a),o.y+.21*Math.sin(a),z+.36,.22,.23,.63+.22*Math.sin(t*8+k),k%2?0xff6928:0xffce55,a)
   }
  }
  return
 }
 if(b.valley){
  const dy=y-bend(g.seed,x)
  if(Math.abs(dy)>52)return
  // Hikers follow the outside shoulder in pairs, turning back at the grove.
  if(b.i===16&&b.j===0&&g.night<.6){
   for(let k=0;k<2;k++){
    const u=792+15*Math.sin(t*.09)-k*1.6,v=bend(g.seed,u)+8.4,z=G(g.seed,u,v)
    const stride=Math.sin(t*6+k)*.19
    for(const side of [-1,1])s.box(u+side*stride,v+side*.11,z+.33,.16,.17,.66,0x39405a)
    s.box(u,v,z+.97,.39,.47,.68,k?0xff8145:0x218588)
    s.box(u,v,z+1.47,.36,.37,.37,0xcb926b)
    s.box(u,v,z+1.66,.52,.5,.1,0xf7d48a)
    s.box(u-.29*Math.sign(Math.cos(t*.09)),v,z+1.04,.23,.42,.55,0x50363b)
   }
  }
  const amber=b.i>=12&&b.i<15
  for(let i=0;i<10;i++){
   const u=x+19*Math.sin(i*17+t*.14),v=bend(g.seed,u)+(i%2?1:-1)*(9+4*Math.cos(i+t*.37))
   const a=(t*.17+i*.31)%1,z=G(g.seed,u,v)
   if(amber)s.box(u,v,z+8*(1-a),.17,.27,.055,i%2?0xfca636:0xc34a27,t+i)
   else if(b.i>=15||g.night>.3){
    for(const side of [-1,1])s.box(u+side*.08,v,z+1+.25*Math.cos(t+i)+side*.047*Math.sin(t*21),.14,.15,.06,g.night>.3?0xffed7a:0xffad2a,t)
   }
  }
 }
 if(b.zone==='Ash plains'||b.zone==='Lava fields'){
  for(let i=0;i<6;i++){
   const u=(t*.29+i/6)%1,w=.36+u*.82
   s.box(x+u*2,y+Math.sin(t+u),G(g.seed,x,y)+u*5,w,w,w*.6,0xb1a5a1,u)
  }
 }
 if(b.zone==='Open ocean'&&n%4===0){
  for(let i=0;i<3;i++){
   const u=(t*.19+i*.06)%1,h=2.2*Math.sin(u*6.28)-.6
   if(h<-.3)continue
   const a=x+24*u-12,v=y+i*2
   s.box(a,v,h,1.84,.54,.51,0x48788c)
   s.box(a+.95,v,h-.05,.62,.36,.25,0x91b6bc)
   s.box(a-.12,v,h+.32,.29,.16,.32,0x385568)
   s.box(a-1,v,h-.19,.41,.98,.15,0x385568)
  }
 }
}

// Fold static detail into each block's existing mesh. No new scene objects
// or per-frame draw calls for reeds, snow banks or rock strata.
export function habitat(m,b,seed,G){
 const n=mix(seed,b.i,b.j)
 if(b.lake){
  const {ci,cj,ocean}=b.lake
  for(let k=0;k<12;k++){
   const u=7+k*3,v=13+Math.sin(k*7+n)*1.3
   if(u>=19&&u<=29)continue
   const along=ci!==1
   if(!along&&cj===1)continue
   m.ox=b.x+(along?ci===0?v:48-v:u)
   m.oy=b.y+(along?u:cj===0?v:48-v)
   m.oz=0;m.pose(0)
   if(ocean){
    m.box(0,0,-.1,.8,1.2,.4,'#85796c')
    m.box(.3,.3,.04,.6,.65,.5,'#ab9480')
   }else{
    for(let j=0;j<5;j++){
     const h=.55+.55*Math.abs(Math.sin(j+k))
     m.box(j*.21,Math.cos(j)*.45,0,.12,.15,h,j%2?'#577b37':'#869941')
     if(j%2)m.box(j*.21,Math.cos(j)*.45,h,.16,.16,.28,'#864930')
    }
    m.box(0,.7,.08,.75,.65,.07,'#51945b')
    m.box(0,.7,.15,.23,.24,.16,'#ff9fad')
   }
  }
 }
 if(!b.rural||b.valley||b.site||b.hw||b.landmark)return
 for(const o of b.items){
  if(o.gone)continue
  m.ox=o.x;m.oy=o.y;m.oz=G(seed,o.x,o.y);m.pose(0)
  if(o.type==='snowpine'){
   for(let j=-1;j<2;j++)m.box(j*.93,.5*j,-.32,1.65,1.8,.77-Math.abs(j)*.21,'#e3eff8')
  }else if(o.type==='boulder'&&(b.desert||b.volc||b.zone==='Copper Gorge')){
   // A DESERT BOULDER IS RED, AND THIS IS HOW IT WAS SAID: by drawing four tiers of red stone at up
   // to 1.21x the boulder's own width, from the ground to its full height. That worked when a
   // boulder was ONE GREY CUBE - the collar simply was the boulder, in the local stone.
   //
   // It is now seventeen boxes of unequal strata, a pale seam, a split, a cap, a perched block and
   // lichen, and the collar swallowed all of it: 21% of every boulder in the world renovated and
   // invisible, with nothing thrown and nothing to see in a diff. The first screenshot the agent who
   // rebuilt them took was of exactly this, and it looked like their own work had failed.
   //
   // So: a weathered APRON round the foot, in the region's stone, which is what the colour was for -
   // this boulder belongs to a red desert - and the boulder itself shows above it.
   const rock=b.volc?['#453e49','#63535a','#332f3c']:['#bb5937','#e4894e','#874233']
   for(let k=0;k<2;k++){
    const d=1.14-k*.1
    m.box(0,0,k*o.h*.11,o.w*d,o.l*d,o.h*.13,rock[k%3])
   }
  }
 }
}
