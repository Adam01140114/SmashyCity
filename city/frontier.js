import {ROAD_EDGE} from './roadwidth.js'
// The road beyond Starfall. The road, two detours and terrain share the
// same continuous coordinates, even when only one side of a fork is loaded.
import {mix} from './region.js'
export const start=3168,end=5472
// IS THE GROUND HERE A ROAD COULD BE ON? Handed over by terrain.js (useFrontierRoadworthy), the way
// breakwater.js is handed its base and alignment.js its ground - this file and terrain.js are a cycle,
// so an import here would put one of them in its temporal dead zone. `var`, hoisted, with no
// initialiser: until terrain.js has handed it over every ground is allowed, which is exactly the
// behaviour this file had before. See city/terrain.js roadworthy() for why the ceiling is what it is.
//
// This region, like the other two of the north corridor, draws a 6.6 m road ring round its own
// PERIMETER as well as its main route, and the ring is the road nothing surveys: the only `d`
// terrain.js measures in this band is the distance to the main line, so the perimeter gets no bench,
// no camber and no earthwork. Painted across a region edge where the ground falls away, that ring is
// what "how can a road just turn into a hill?" looks like from the car.
var drivable,layRuns
// (The three regions' setters have three different NAMES because city/ holds one export to one name -
// tools/exports.mjs fails the build on a duplicate, and it is right to: import two of them into one
// module and every module dies on "Identifier has already been declared", a blank page with no stack
// trace. The FUNCTION they are handed is one function, in terrain.js, which is the part that matters.)
export const useFrontierRoadworthy=(f,runs)=>{drivable=f;layRuns=runs}
const canRoad=(seed,x,y)=>!drivable||drivable(seed,x,y)
// A route, laid only over the stretches of it that can carry one. terrain.js owns the splitting
// (drivableRuns) so the three regions of this corridor cannot each grow their own copy of it. The
// paint goes through the same gate as the grip on purpose: gating surface() alone would leave painted
// asphalt the car slides off, which is a trap the player cannot see.
// ...and `extra` carries the line's OWN properties through unchanged, rather than this helper deciding
// them. `scenic:true` is not decoration: city/routes.js and city/scene.js both skip a line without it
// ("if(!line.scenic&&!line.avenue)continue"), so a helper that added the flag for everybody would
// quietly enrol these regions' perimeter rings - which have never carried it - into the route graph
// and the scenery pass. Each call site passes what it passed before.
const lay=(seed,x0,y0,pts,w,extra)=>(layRuns?layRuns(seed,x0,y0,pts,w):[pts]).map(r=>({pts:r,w,...extra}))
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const band=(y,a,b,w)=>smooth((y-a)/w)*smooth((b-y)/w)
const blend=(a,b,t)=>a+(b-a)*t
export const district=j=>j<78?'Kestrel Canyon':j<85?'Giant Fern Park':j<92?'Juniper Ranch':j<104?'Whale Sound':'Driftwood Cove'
export function line(seed,y){
 const p=seed%101*.062
 return band(y,start,end,148)*(1-band(y,4520,5104,135))*
  (24*Math.sin(y/65+p)+9*Math.sin(y/31+p*2)+band(y,3450,4110,150)*13*Math.sin(y/39-p))
}
const forks=[[3220,3690,-1],[4990,5420,1]]
export function branch(seed,y){
 const road=line(seed,y)
 for(const [lo,hi,side] of forks)if(y>lo&&y<hi)
  return road+side*band(y,lo,hi,179)*(76+9*Math.sin(y/42+seed%21))
 return road
}
export const distance=(seed,x,y)=>Math.min(Math.abs(x-line(seed,y)),Math.abs(x-branch(seed,y)))
const grade=y=>12+41*band(y,3190,4180,430)+17*band(y,4190,5340,316)+5*Math.sin(y/82)*band(y,start,end,192)
const coast=y=>band(y,4340,5450,170)
const shore=(x,y)=>x-40-6*Math.sin(y/24)
const inlet=y=>band(y,4650,4980,69)
export function relief(seed,x,y,base){
 const u=x-line(seed,y),v=x-branch(seed,y),d=Math.min(Math.abs(u),Math.abs(v))
 const red=band(y,3180,3860,190),sea=coast(y),bay=inlet(y)
 const bench=grade(y)
 // A narrow shelf drops away under the suspension span. Keep its two
 // lanes level across the four-metre terrain samples.
 const land=bench+(1-smooth((y-4030)/180)*band(y,3980,4490,120)*.86)*
  (13+red*29+9*Math.sin(x/26+y/44)+6*Math.sin(x/12-y/20))*smooth((d-14)/44)
 const beach=3+1.3*Math.sin(y/28)+.45*Math.sin(x/11)
 const drop=band(y,4990,5420,208)*smooth(u/64)
 const cliff=blend(land,beach,drop)
 const tide=smooth((shore(u,y)-70*drop)/22)*sea
 const h=blend(cliff*(1-tide),0,bay*smooth((Math.abs(u)-8)/8))
 return blend(base,h,smooth((288-Math.abs(x))/68)*band(y,start,end,85))
}
// THE FRONTIER COAST'S WATER, in one expression: the inlets and the sea off the bluffs. surface()
// below paints from it and city/world.js `wet` brings the landform down to it (city/pass.js has the
// note on why this is pure geometry).
export const frontierWater=(seed,x,y)=>{
 const u=x-line(seed,y)
 return inlet(y)>.85&&Math.abs(u)>14||coast(y)>.85&&shore(u,y)>17+70*band(y,4990,5420,208)&&Math.abs(x)<223
}
export function surface(seed,x,y){
 const u=x-line(seed,y)
 // A ROAD IS ONLY A ROAD ON GROUND A ROAD COULD BE ON - the main line and the perimeter ring alike.
 if((Math.abs(u)<ROAD_EDGE||Math.abs(x)>288-ROAD_EDGE||Math.min(end-y,y-start)<ROAD_EDGE)&&canRoad(seed,x,y))return 'road'
 if(Math.abs(x-branch(seed,y))<4.4)return y<4000?'dirt':'sand'
 if(frontierWater(seed,x,y))return 'water'
 if(y>4990&&u>12)return 'sand'
 return y<3744?'gravel':'grass'
}
const stops=[[3188,'Kestrel gate'],[3384,'Needle arch'],[3590,'Cinder Gulch'],[3790,'Giant Fern Park'],[3952,'Ribbon Falls'],[4188,'Juniper Ranch'],[4344,'Last Chance Café'],[4530,'Whale Point Tunnel'],[4780,'Whale Sound Bridge'],[4946,'Bluff lookout'],[5220,'Driftwood Cove'],[5440,'End of the line']]
export const route=seed=>stops.map(([y,name],i)=>({name,y,x:line(seed,y),id:'frontier'+i,radius:16,rest:y===4344}))
const finds=[[3456,'dune'],[5216,'marlin']]
const towns=[3588,4188,4344]
export function block(seed,i,j){
 const x=i*48,y=j*48,id=i+','+j,items=[],lines=[]
 const map=j<78?'#cd8054':j<85?'#386b4b':j<92?'#b8af65':'#6f9881'
 const b={x,y,i,j,id,items,zone:district(j),north:true,rural:true,pass:seed,key:'frontier'+seed+'/'+id,map,radar:map,over:{lines,rb:[],sig:id}}
 function path(fn,w,trail=false){
  const pts=Array.from({length:27},(_,k)=>[fn(seed,y+3*k-15)-x,3*k-15])
  if(pts.some(([u])=>u>-14&&u<62))lines.push(...lay(seed,x,y,pts,w,{trail,scenic:true}))
 }
 if(forks.some(([lo,hi])=>y<hi&&y+48>lo))path(branch,8.8,true)
 path(line,2*ROAD_EDGE)
 if(i===-6||i===5){const u=i===5?48:0;lines.push(...lay(seed,x,y,[[u,0],[u,48]],2*ROAD_EDGE))}
 if(j===66||j===113){const v=j===66?0:48;lines.push(...lay(seed,x,y,[[0,v],[48,v]],2*ROAD_EDGE))}
 function add(type,X,Y,w,l,h,mat,style=0,extra={}){
  if(X<x||X>=x+48||Y<y||Y>=y+48)return
  items.push({type,x:X,y:Y,w,l,h,mat,block:!!mat,style,owner:id,id:id+'/f'+items.length,...extra})
 }
 const road=(type,v,d,w,l,h,mat,s,extra)=>add(type,line(seed,v)+d,v,w,l,h,mat,s,extra)
 for(const [v,model] of finds){
  const side=v<4000?-1:1,X=branch(seed,v)+side*7
  add('vehicle',X,v,2,5,1,null,0,{model,find:true,dir:Math.atan2(branch(seed,v+1)-branch(seed,v),1)})
  add('cacheShed',branch(seed,v+6)+side*11,v+6,6,4,5,'wood',v<4000?0:1)
  for(let k=1;k<=6;k++)add('coin',branch(seed,v-k*12),v-k*12,1,1,1,null,k)
 }
 for(const [v,label,d] of [[3220,'OLD MINE',-11],[3738,'GIANT FERN',11],[3932,'FALLS',-11],[4160,'JUNIPER',11],[4310,'GAS  24H',-11],[4664,'WHALE SOUND',11],[4994,'COVE',11]])
  road('directory',v,d,1,1,4,null,0,{label})
 for(const v of [3350,3384,3495]){
  road('stoneArch',v,0,31,7,23,null,v%7)
  for(const side of [-1,1])road('archFoot',v,side*12,4,6,12,'stone',1)
 }
 for(const center of towns)for(let k=-2;k<=2;k++){
  const v=center+16*k,side=k%2?1:-1
  if(center===3588&&side===-1)continue
  if(center===4188){
   road(k===0?'barn':k===2?'tower':'farmhouse',v,side*19,10,9,k===0?8:10.8,'stone',k+2)
   for(let r=0;r<4;r++)road('hay',v+r*2.4,-side*13,2,2,1.4,'wood',r)
  }else if(center===4344&&k===0){
   road('diner',v,-19,10,10,6,'stone',2)
   for(const dy of [-4,4])road('pump',v+dy,12,1,1,2,'metal',1)
   road('fuelRoof',v,14,9,14,5,null,1)
  }else road('frontHouse',v,side*17,9,10,7,'wood',k+2,{abandoned:center===3588})
 }
 road('ribbon',3952,-20,8,9,36,'stone',0)
 for(let v=4500;v<4560;v+=4){
  road('bore',v,0,26,5,18,null,(v-4500)/4)
  for(const side of [-1,1])road('boreWall',v,side*10.8,5.6,4,9,'stone',0)
 }
 for(let v=4108;v<=4260;v+=6){
  for(const side of [-1,1])road('paddock',v,side*29,1,6,1.6,'wood',side)
  if(v%18===4)road('cow',v,32+mix(seed,v,0)%7,2.2,.9,1.4,'leaves',v%3)
 }
 for(let v=4660;v<=4970;v+=5)for(const side of [-1,1]){
  road('soundRail',v,side*7.4,.46,5,1.24,'stone',v%10)
  if(v===4730||v===4900)road('soundTower',v,side*8,1.6,3,32,'stone',side)
  if(v>=4730&&v<4900)road('suspender',v,side*8,.3,5,29,null,(v-4730)/5)
 }
 for(let v=5010;v<5380;v+=17){
  const X=branch(seed,v)
  if(X-line(seed,v)>25)add('palm',X+11,v,1,1,7,'wood',v%5)
 }
 road('viewer',4946,-10,1,1,1.7,'metal',1)
 for(let k=0;k<32;k++){
  const n=mix(seed^k,i,j),X=x+2+n%44,Y=y+2+(n>>>10)%44,d=distance(seed,X,Y),u=X-line(seed,Y)
  if(Math.abs(X)>271||Y<3182||Y>end-14||d<13||d>137&&k>3||inlet(Y)>.08)continue
  if(surface(seed,X,Y)==='water'){
   if(k<2&&d>80&&X<188)add('seaStack',X,Y,8,8,8+n%23,'stone',n%4)
   continue
  }
  if(towns.some(v=>Math.abs(v-Y)<51)&&Math.abs(u)<35||finds.some(([v])=>Math.abs(v-Y)<20&&d<25)||Math.abs(Y-3952)<23&&u<0&&d<37||Y>4980&&u>0)continue
  if([3814,4015,4252].some(v=>Math.abs(v-Y)<9)&&Math.abs(u)<29)continue
  if(items.some(o=>Math.hypot(o.x-X,o.y-Y)<5))continue
  const edge=Y+16*Math.sin(X/23)+n%39
  if(edge<3765){
   if(d>18&&n%3)add('mesaRock',X,Y,6,6,9+n%29,'stone',n%6)
   else add('cactus',X,Y,1,1,3+n%3,'wood',n%4)
  }else if(edge<4090)add('pine',X,Y,1.7,1.7,31+n%24,'wood',n%6,{grove:'redwood'})
  else if(edge<4420){
   if(k<6)add('bloom',X,Y,1,1,4,'wood',n%5)
  }else if(k<11)add('pine',X,Y,1,1,7+n%13,'wood',n%5)
 }
 return b
}

export function paint(c,b){
 const {pass:seed,x,y}=b
 for(let v=0;v<48;v+=2)for(let u=0;u<48;u+=2){
  const X=x+u,Y=y+v,n=mix(seed,X,Y),s=surface(seed,X,Y)
  const t=Y+18*Math.sin(X/27)+n%38
  c.fillStyle=s==='water'?(n%3?'#287f99':'#2b849a'):s==='sand'?'#edd39d':
   t<3690?'#c8784a':t<3760?'#b29654':t<4090?'#47744d':t<4420?'#bdb45e':'#6c9168'
  c.fillRect(u,v,2.1,2.1)
  c.fillStyle=s==='water'?'#b6f5fc66':n%2?'#fff2a739':'#39271a29'
  if(n%3===0)c.fillRect(u,v,1+n%2,.17+n%4*.07)
 }
 c.lineJoin='round'
 for(const {pts,w,trail} of b.over.lines){
  c.beginPath()
  for(const p of pts)c.lineTo(...p)
  const stripes=trail?[[w,'#8b6748'],[w-.7,y>4900?'#e5bd80':'#c78554'],[3,'#ae774c'],[1.65,'#dba368']]:
   [[w+1,'#998775'],[w,'#555465'],[w-1,'#fff3d5'],[w-1.38,'#565769'],[.48,'#efc362'],[.16,'#535360']]
  for(const [width,color] of stripes){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 }
}
export function prop(m,o){
 const B=m.box.bind(m),s=o.style,red='#d85535',ink='#33394b',ivory='#ffe3ac',wood='#80432d'
 switch(o.type){
 case 'paddock':
  B(0,0,-.35,.22,.22,1.9,wood)
  for(const z of [.54,1.21])B(0,0,z,.17,6.1,.16,ivory)
  break
 case 'archFoot':case 'boreWall':break
 case 'stoneArch':
  for(let k=0;k<9;k++){
   const span=12-Math.max(0,k-4)*1.4
   for(const d of [-1,1])B(d*span,Math.sin(s+k),k*2.4-1,5+k*.34,7+Math.sin(k)*2,3,['#973f32','#bd5631','#db7545','#f1a362'][(k+s)%4])
  }
  B(0,0,18,15,6,4,'#cf673a');B(0,0,22,18,5,1,ivory)
  break
 case 'bore':
  for(const side of [-1,1]){
   B(side*11,0,-2,6,6,13,'#504957')
   B(side*8,0,7,3,6,2,'#87796f')
   B(side*7.9,0,1,.24,5,.29,s%2?ivory:red)
   if(s%2===0)B(side*5,0,8.6,.65,2,.55,'#fffadc')
  }
  B(0,0,9,24,6,4,'#433f49')
  B(0,0,13,22,6,3+2*Math.sin(s/3),'#946d57')
  B(0,0,16+2*Math.sin(s/3),16,6,1,'#658446')
  break
 case 'soundTower':
  B(0,0,-32,2.3,3.8,63,red)
  for(const z of [10,26])B(-s*4,0,z,9,2.4,1.6,red)
  B(0,0,31,1.1,1.2,.65,ivory)
  break
 case 'suspender':{
  const cable=k=>6+21*((k-17)/17)**2
  B(0,0,0,.13,.13,cable(s),'#9a4031')
  for(let k=0;k<5;k++)B(0,k,cable(s+k/5),.46,1.1,.76,red)
  break
 }
 case 'soundRail':
  B(0,0,-1,.54,5.1,1.46,ink)
  B(0,0,.46,.21,.22,.75,red)
  B(0,0,1.12,.32,5.1,.18,ivory)
  if(s)B(0,0,1.3,.32,.32,.24,'#ffb845')
  break
 case 'ribbon':
  for(let k=0;k<6;k++)B(-k,0,-6,5,16-k,12+5*k,'#6c6258')
  for(let j=0;j<8;j++)B(-4,j-4,27,10,1,1.8,'#78b9cc')
  B(2,0,0,7,9,29,'#64bccc')
  for(let k=-3;k<=3;k++)B(5.5,k*1.24,0,.55,1,29,k%2?'#c9f7f5':'#89dce7')
  B(7,0,0,5,10,.6,'#c4f5fc')
  break
 case 'cacheShed':
  for(const d of [-1,1])B(d*3,0,-.5,.35,5,5,wood)
  B(0,2,0,6,.4,4,wood);B(0,0,4,7,6,.55,s?'#32707a':'#883d32')
  for(let k=0;k<4;k++)B(k-2,1,0,.96,1,1+k%2,'#c9904c')
  break
 case 'fuelRoof':
  for(const d of [-1,1])B(1,d*4,-1,.54,.55,6,ink)
  B(0,0,4.9,9,14,.55,red);B(0,0,4.6,8.9,13.9,.28,ivory)
  break
 case 'frontHouse':{
  const wall=o.abandoned?'#9e6544':['#3a8887','#e19842','#a9422a','#609a74','#d5b57a'][s]
  B(0,0,0,9,10,5,wall);B(0,0,5,10,11,.58,wood)
  B(0,-5,4,9,.45,2.7,wall)
  m.text(o.abandoned?'ASSAY':'SUPPLIES',0,-5.26,5.3,.82,ivory,8)
  for(const d of [-1,1]){
   B(d*4.52,0,1,.18,7,2,ink)
   for(let k=-1;k<2;k++)B(d*4.65,k*2,1,.22,o.abandoned?1.4:.13,2,wood)
  }
  break
 }
 default:return false
 }
 return true
}

// Animals retain their crossing direction when startled. The same herd
// walks back out of cover when the last passing car has gone.
// Where a kestrel stands in the air on its nth leg. Measured out from the ROAD, which through this
// district is `line(seed,y)` - a curve, not the middle of the chunk.
//
// Three things the check caught, in order, each one a different way of putting a bird over the
// carriageway: using the chunk centre instead of the road; clamping the result back into the chunk,
// which shoves it onto the road wherever the road runs near a chunk edge; and interpolating x and y in
// a straight line between two stations while the road curves between them, so it drifts across mid-slip.
//
// So the slip is interpolated in ROAD-RELATIVE terms - y and the sideways offset - and x is worked out
// from the road at the end. The side is the bird's, not the leg's, so the offset never passes through
// zero on its way from one station to the other.
const legY=(b,n,leg)=>b.y+6+((n*11+leg*17)%36)
const legOff=(n,leg)=>(n%2?1:-1)*(11+((n*13+leg*7)%15))

export function life(s,g,b,G,d){
 if(d>113||s.count>3900)return
 const t=g.t
 // The canyon is named for a bird that was not in it. 144 chunks of red rock and arches, and the only
 // thing aloft was the distant flock horizon.js puts over everywhere (wildlife.js `flying` -> 'bird').
 //
 // A kestrel is not a flock. It hunts by holding one spot in the air with its head dead still and
 // everything else working - that hover is the entire silhouette, and it is why you can name the bird
 // from a moving car. So: it holds station, the wings beat fast, the tail fans down to brake against
 // the wind, and every so often it slips to a new spot and starts again.
 if(b.zone==='Kestrel Canyon'&&!s.sky.reduce&&Math.abs(line(g.seed,b.y+24)-(b.x+24))<30){
  for(let k=0;k<2;k++){
   const n=(b.i*7+b.j*13+k*29)%17
   // the slip: a new station every 11 s, eased, so it is not a bird on a rail
   const leg=Math.floor(t/11+n*.37),u=(t/11+n*.37)%1,ease=u*u*(3-2*u)
   const py=legY(b,n,leg),qy=legY(b,n,leg+1)
   const y=py+(qy-py)*ease
   const off=legOff(n,leg)+(legOff(n,leg+1)-legOff(n,leg))*ease
   const x=line(g.seed,y)+off
   const z=G(g.seed,x,y)+10.5+2.4*Math.sin(t*.31+n)
   // the hover itself: the body barely moves, which is the whole point of it
   const bob=Math.sin(t*5.6+n)*.09
   s.box(x,y,z+bob,.3,.62,.26,0xb5713f)                 // the body, rufous
   s.box(x,y+.3,z+bob+.04,.22,.2,.2,0xd8c6a8)           // the pale head, held still
   // the tail, fanned down - a hovering kestrel brakes with it and that fan is half the shape
   s.box(x,y-.52,z+bob-.1,.34,.44,.07,0x8e5a33)
   // and the wings, beating fast and out of phase with the body's bob
   for(const w of [-1,1]){
    const beat=Math.sin(t*9.4+n+(w>0?0:.3))
    s.box(x+w*.42,y+.04,z+bob+.13+beat*.26,.58,.3,.07,0xa9683a)
   }
  }
 }
 for(const o of b.items)if(o.type==='ribbon'){
  for(let k=0;k<32;k++){
   const h=G(g.seed,o.x,o.y),y=o.y+3.9*Math.sin(k*41)
   s.box(o.x+6,y,h+29-((s.sky.reduce?0:t*15)+k*3.19)%28,.38,.64,1.32,0xd6ffff)
  }
 }else if(o.type==='tower'){
  const z=G(g.seed,o.x,o.y)
  for(let k=0;k<3;k++){
   const u=t*.56+k*2.094
   s.box(o.x+8*Math.sin(u),o.y+11+Math.cos(u)*4,z+18+Math.sin(u*3),1.4,.28,.18,0x473d33,u)
  }
 }
 for(const y of [3814,4015,4252]){
  const x=line(g.seed,y)
  if(y<b.y||y>=b.y+48||x<b.x||x>=b.x+48)continue
  const herd=b.herd??={at:t,x:-13,dir:1}
  const dt=Math.max(0,Math.min(.2,t-herd.at));herd.at=t
  const flee=g.cars.some(a=>!a.parked&&a.v>2&&Math.hypot(a.x-x-herd.x,a.y-y)<24+a.v*.62)
  if(!flee&&Math.abs(herd.x)>16)herd.dir=-Math.sign(herd.x)
  if(flee&&Math.abs(herd.x)>3)herd.dir=Math.sign(herd.x)
  herd.x=Math.max(-23,Math.min(23,herd.x+herd.dir*dt*(flee?11:1.9)))
  for(let k=0;k<3;k++){
   const X=x+herd.x-k*1.55,Y=y+k*2.4,S=herd.dir
   const phase=t*(flee?16:6)+k,h=G(g.seed,X,Y)+Math.abs(Math.sin(phase))*(flee?.42:.06)
   const box=(u,v,z,w,l,r,c)=>s.box(X+S*u,Y+v,h+z,w,l,r,c)
   box(0,0,1.04,1.55,.54,.68,0xac6537)
   box(.73,0,1.43,.34,.4,.88,0x91502f)
   box(1,0,1.86,.7,.41,.4,0xbc743d)
   box(-.8,0,1.16,.2,.34,.34,0xfff5d8)
   for(const side of [-1,1]){
    box(.86,side*.17,2.15,.14,.11,.28,0x714229)
    for(const e of [-1,1])box(.52*e+side*e*.19*Math.sin(phase),side*.19,.45,.16,.13,.86,0x553523)
   }
  }
 }
}

// Move the next postcard onto the trail when the driver takes the fork.
// Hysteresis prevents the GPS flickering where the roads meet.
const detours={3384:'Prospector Trail',3590:'Old mine exit',5220:'Castaway Beach'}
export function followFork(g,a,v){
 const alt=detours[v.y]
 if(!alt||Math.abs(v.y-a.y)>300)return
 const d=Math.abs(a.x-branch(g.seed,a.y))-Math.abs(a.x-line(g.seed,a.y))
 if(Math.abs(d)<6||!!v.trail===(d<0))return
 v.trail=d<0
 v.highway??=v.name
 v.name=v.trail?alt:v.highway
 v.x=(v.trail?branch:line)(g.seed,v.y)
 g.emit('local',{point:v})
}
