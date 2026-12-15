import {rng} from './physics.js'
export const B=48,nearest=x=>B*Math.round(x/B),mod=(x,n)=>(x%n+n)%n
const areas=['Downtown','Orchards','Pine forest','Dry lake','Freight yards','The Heights','Old town','Sunset Strip']
const hash=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)
export function zone(seed,i,j){
 if(ocean(seed,Math.floor(i/OC),Math.floor(j/OC)))return 'Open ocean'
 if(biomeAt(seed,i,j)==='desert')return desertZone(seed,i,j)
 if(mod(i,9)===0)return 'Bluewater Bay'
 if(i===-1&&j>=-2&&j<=1)return 'Sunset Strip'
 if(i===-1&&j>=2&&j<6)return 'Downtown'
 if(lake(seed,Math.floor(i/3),Math.floor(j/3)))return 'Lake'
 return areas[mod(hash(seed,Math.floor(i/3),Math.floor(j/3))>>>12,8)]
}
// Biomes (PLAN-WORLD.md): the world is cut into regions 24 x 24 chunks (~1.15 km), each one kind of place. Where you
// start is always the city; the regions round it take turns with the other biomes, so they're close; further out, the
// seed picks. (A biome not built yet is city for now: READY lists the ones that are.)
export const REG=24
const BIOMES=['city','city','desert','snow','windmill','volcano','candy','military','medieval'],READY=['city','desert']
export function biome(seed,ri,rj){
 if(ri>=-1&&ri<=0&&rj>=-1&&rj<=0)return 'city'
 const others=READY.filter(b=>b!=='city')
 if(ri>=-2&&ri<=1&&rj>=-2&&rj<=1)return [...others,'city'][mod(ri*5+rj*3+(seed&7),others.length+1)]
 const b=BIOMES[mod(hash(seed^0xb10e,ri,rj)>>>13,BIOMES.length)]
 return READY.includes(b)?b:'city'
}
export const biomeAt=(seed,i,j)=>biome(seed,Math.floor(i/REG),Math.floor(j/REG))
// The desert: by 3 x 3 areas, dune sea, a pyramid field (the great pyramid in the middle chunk, smaller ones, obelisks
// and ruins round it), a western town, an oasis (a pond in the middle chunk), canyons of red mesas, a dry lake with its
// airstrip; where the city has the bay's channel, a dry wash. Off the roads it's all sand.
const DESERT=['Dune sea','Dune sea','Pyramids','Western town','Oasis','Canyon','Dry lake']
export const DESERTS=[...DESERT,'Dry wash']
function desertZone(seed,i,j){
 if(mod(i,9)===0)return 'Dry wash'
 return DESERT[mod(hash(seed^0xde5e,Math.floor(i/3),Math.floor(j/3))>>>12,DESERT.length)]
}
// Lakes: about one 3 x 3 area in nine (never by the start, never across the bay) is open water ~120 m across:
// a road all the way round its edge, a beach inside that, docks with boats and jet skis, sometimes an island.
export const LAKE=3*B
export function lake(seed,bi,bj){
 if(mod(bi,3)===0||Math.max(Math.abs(bi),Math.abs(bj))<=1)return false
 return mod(hash(seed^0x51ed,bi,bj)>>>7,9)===0
}
export const island=(seed,bi,bj)=>mod(hash(seed^0x1a7d,bi,bj)>>>9,2)===0
// Oceans: about one 18 x 18 area in three (never where you start: the four areas round the start are always land) is
// open sea, ~770 m across - a road and a beach all round its edge like a lake's, little islands here and there, and
// boats and jet skis scattered out over the water (swim to one, or sail out from a dock on the shore)
export const OC=18,OCEAN=OC*B
export function ocean(seed,oi,oj){
 if(oi>=-1&&oi<=0&&oj>=-1&&oj<=0)return false
 return mod(hash(seed^0x0cea,oi,oj)>>>11,3)===0
}
// (an island: one chunk in fourteen out on the water, two chunks or more from the shore - sand 15 m round its middle)
export const oceanIsland=(seed,i,j)=>{const ci=mod(i,OC),cj=mod(j,OC);return ci>1&&ci<OC-2&&cj>1&&cj<OC-2&&mod(hash(seed^0x15e7,i,j)>>>9,14)===0}
export function oceanSurface(seed,x,y){
 const oi=Math.floor(x/OCEAN),oj=Math.floor(y/OCEAN),lx=x-oi*OCEAN,ly=y-oj*OCEAN,d=Math.min(lx,ly,OCEAN-lx,OCEAN-ly)
 if(d<6.6)return 'road'
 if(d<13)return 'sand'
 const i=Math.floor(x/B),j=Math.floor(y/B)
 if(oceanIsland(seed,i,j)&&Math.hypot(x-i*B-24,y-j*B-24)<15)return 'sand'
 return 'water'
}
// what's underfoot at (x, y) in a lake area (block-local: the road round it, the beach, the island, the water)
export function lakeSurface(seed,x,y){
 const bi=Math.floor(x/LAKE),bj=Math.floor(y/LAKE),lx=x-bi*LAKE,ly=y-bj*LAKE,d=Math.min(lx,ly,LAKE-lx,LAKE-ly)
 if(d<6.6)return 'road'
 if(d<13)return 'sand'
 if(island(seed,bi,bj)&&Math.hypot(lx-LAKE/2,ly-LAKE/2)<15)return 'sand'
 return 'water'
}
const sizes={
 house:[11,10,5.1,'stone'],shop:[12,11,5.7,'stone'],diner:[13.2,10.8,5.4,'stone'],office:[12,11,11,'stone'],barn:[13,11,7,'stone'],depot:[14,12,7.2,'stone'],tower:[5,5,12,'stone'],
 palm:[.6,.6,6,'wood'],oak:[.86,.86,5.5,'wood'],pine:[.65,.65,6,'wood'],shrub:[1.25,1.05,1.1,'leaves'],
 lamp:[.4,.4,4.7,'metal'],bin:[.79,.79,1.06,'plastic',1],crate:[1.38,1.38,1.3,'wood'],cone:[.62,.62,.87,'plastic',1],
 sign:[.58,.58,2.7,'wood'],hydrant:[.56,.56,1,'metal'],fence:[3,.22,1.24,'wood'],dumpster:[2.2,1.54,1.6,'metal',1],
 glass:[2.55,.28,2.2,'glass'],umbrella:[.32,.32,2.85,'wood'],cactus:[1,.8,2.84,'leaves'],boulder:[2.7,2.34,1.9,'stone'],hay:[2,1.58,1.65,'wood',1],
 ramp:[4.2,5.9,1.55],coin:[1,1,1],repair:[1,1,1],rail:[4.6,.36,1.08,'metal'],
 // the desert's
 pyramid:[33,33,22,'stone'],minipyramid:[17,17,11,'stone'],obelisk:[1.7,1.7,9.5,'stone'],column:[1.3,1.3,5.2,'stone'],ruin:[3.2,1.6,1.2,'stone'],
 mesa:[16,13,9.5,'stone'],butte:[7,7,13,'stone'],saloon:[14,10,7.5,'stone'],watertower:[4.2,4.2,10,'wood'],barrel:[.9,.9,1.1,'wood',1],
 tent:[4.6,3.6,2.7,'leaves'],tumbleweed:[1.1,1.1,1,'leaves',1],deck:[14,2.6,.3],hitch:[3,.3,1,'wood'],well:[2.4,2.4,1.6,'stone'],
 // where the other vehicles wait (city/game.js parks one on each 'vehicle'), and what they wait on
 vehicle:[1,1,0],dock:[6.4,2.6,.32],helipad:[8,8,.05],strip:[3,40,.02]}
export function generate(seed,i,j){
 const x=i*B,y=j*B,id=i+','+j,z=zone(seed,i,j),r=rng(hash(seed,i,j)),coast=z==='Bluewater Bay',desert=DESERTS.includes(z),rural=desert||['Orchards','Pine forest','Dry lake','The Heights'].includes(z),items=[]
 function add(type,u,v,style=Math.floor(r()*11)){
  const [w,l,h,mat,mobile]=sizes[type]
  items.push({id:id+'/'+items.length,owner:id,type,x:x+u,y:y+v,w,l,h,mat,mobile,block:!!mat,style})
  return items[items.length-1]
 }
 const park=(model,u,v,dir=0)=>Object.assign(add('vehicle',u,v),{model,dir})
 if(z==='Lake'){
  // which part of the lake this chunk is: its outer sides have the shore (road, beach); the rest is water
  const ci=mod(i,3),cj=mod(j,3),bi=Math.floor(i/3),bj=Math.floor(j/3),isl=island(seed,bi,bj),sides=[]
  if(ci===0)sides.push('w');if(ci===2)sides.push('e');if(cj===0)sides.push('s');if(cj===2)sides.push('n')
  const at=(side,t,d)=>side==='w'?[d,t]:side==='e'?[48-d,t]:side==='s'?[t,d]:[t,48-d]
  for(const side of sides)for(let n=0;n<4;n++){const [u,v]=at(side,8+n*10.5+r()*2.5,9.6+r()*1.6);add(r()<.55?'palm':'umbrella',u,v,n%4)}
  // the middle of each shore: a dock out into the water, a boat at it, a jet ski or two
  if(sides.length===1){
   const s=sides[0],[du,dv]=at(s,24,15.4),[bu,bv]=at(s,24,23.5),[ju,jv]=at(s,30,18.5),dir={w:Math.PI/2,e:-Math.PI/2,s:0,n:Math.PI}[s]
   const d=add('dock',du,dv);if(s==='s'||s==='n'){d.w=2.6;d.l=6.4}
   park(r()<.5?'boat':'jetski',bu,bv,dir);if(r()<.7)park('jetski',ju,jv,dir)
  }
  if(isl&&ci===1&&cj===1){for(let n=0;n<5;n++){const a=n*1.26+r()*.4;add(n%2?'palm':'umbrella',24+Math.cos(a)*7.5,24+Math.sin(a)*7.5,n)}add('palm',24,24)}
  return {x,y,i,j,id,coast:false,rural:false,zone:z,items,lake:{ci,cj,island:isl&&ci===1&&cj===1},key:'Lake'+ci+cj+(isl&&ci===1&&cj===1?'i':'')}
 }
 if(z==='Open ocean'){
  // the shore round the edge (like a lake's: ground.js draws both), or open water
  const oi=mod(i,OC),oj=mod(j,OC),ci=oi===0?0:oi===OC-1?2:1,cj=oj===0?0:oj===OC-1?2:1,isl=oceanIsland(seed,i,j),sides=[]
  if(ci===0)sides.push('w');if(ci===2)sides.push('e');if(cj===0)sides.push('s');if(cj===2)sides.push('n')
  const at=(side,t,d)=>side==='w'?[d,t]:side==='e'?[48-d,t]:side==='s'?[t,d]:[t,48-d]
  for(const side of sides)for(let n=0;n<4;n++){const [u,v]=at(side,8+n*10.5+r()*2.5,9.6+r()*1.6);add(r()<.6?'palm':'umbrella',u,v,n%4)}
  if(sides.length===1&&r()<.4){
   const s=sides[0],[du,dv]=at(s,24,15.4),[bu,bv]=at(s,24,23.5),dir={w:Math.PI/2,e:-Math.PI/2,s:0,n:Math.PI}[s]
   const d=add('dock',du,dv);if(s==='s'||s==='n'){d.w=2.6;d.l=6.4}
   park(r()<.6?'boat':'jetski',bu,bv,dir)
  }
  // out on the water: about one chunk in four has a boat or a jet ski drifting at anchor, any way round
  if(!sides.length&&!isl&&r()<.27)park(r()<.62?'boat':'jetski',9+r()*30,9+r()*30,r()*Math.PI*2)
  if(isl){
   for(let n=0;n<5;n++){const a=n*1.26+r()*.4;add(n%2?'palm':'umbrella',24+Math.cos(a)*7.5,24+Math.sin(a)*7.5,n)}
   add('palm',24,24);if(r()<.6)park('boat',24+19.5,24,Math.PI/2)
  }
  return {x,y,i,j,id,coast:false,rural:false,zone:z,items,lake:{ci,cj,island:isl,ocean:true},key:'Ocean'+ci+cj+(isl?'i':'')}
 }
 let pond=false
 if(desert&&z!=='Dry lake'){
  const ci=mod(i,3),cj=mod(j,3),mid=ci===1&&cj===1,spot=()=>[9+r()*30,9+r()*30]
  if(z==='Pyramids'){
   // the great pyramid in the middle; round it smaller ones, or obelisks in pairs, columns and fallen blocks
   if(mid)add('pyramid',24,24,0)
   else if(r()<.5){add('minipyramid',24+(r()-.5)*5,24+(r()-.5)*5,0);for(let n=0;n<2;n++)add('ruin',...spot())}
   else{for(const s of [-1,1])add('obelisk',24+s*6,24);for(let n=0;n<4;n++)add(r()<.5?'column':'ruin',...spot())}
   if(r()<.5)add('cactus',...spot())
  }else if(z==='Western town'){
   // a street of false-fronted buildings facing the road, boardwalks in front, a water tower, barrels, a well
   const face=r()<.5
   for(const k of [0,1]){
    const u=16+k*16,v=face?15:33
    add('saloon',u,v,Math.floor(r()*4)).dir=face?0:1;add('deck',u,face?v-6.2:v+6.2);add('hitch',u,face?v-7.9:v+7.9)
   }
   if(r()<.5)add('watertower',38,face?36:12);else add('well',38,face?36:12)
   for(let n=0;n<3;n++)add('barrel',10+r()*3,face?33+n*1.2:12+n*1.2)
   if(r()<.35)park('moto',30,face?38:9,Math.PI/2)
  }else if(z==='Oasis'){
   // the pond in the middle chunk, palms round it, tents and a well about
   if(mid){pond=true;for(let n=0;n<9;n++){const a=n*.7+r()*.3;add('palm',24+Math.cos(a)*14.5,24+Math.sin(a)*14.5,n)}}
   else{for(let n=0;n<4;n++)add('palm',...spot(),n);add('tent',...spot(),Math.floor(r()*4));if(r()<.5)add('tent',...spot(),Math.floor(r()*4));if(r()<.4)add('well',...spot())}
  }else if(z==='Canyon'){
   // red rock: a mesa or two, a tall butte, boulders
   if(r()<.7)add('mesa',20+r()*6,19+r()*8);if(r()<.5)add('butte',35,34);else add('boulder',35,34)
   for(let n=0;n<2;n++)add('boulder',...spot())
  }else{
   // dune sea and dry wash: cacti, rocks, tumbleweeds rolling about
   const n=z==='Dry wash'?2:4
   for(let k=0;k<n;k++)add(r()<.6?'cactus':'boulder',...spot())
   for(let k=0;k<2;k++)if(r()<.6)add('tumbleweed',...spot())
   if(z==='Dune sea'&&r()<.3)add('ramp',26,25)
  }
 }else if(coast){
  for(let n=0;n<4;n++){
   add('palm',10.1+n%2*1.1,10+n*8.74);add('shrub',11+n%2,11.6+n*8.74);add('palm',37.4,12+n*7.3)
   for(let yy of [6.44,41.56])add('rail',17.3+4.6*n,yy)
  }
  for(let n=0;n<3;n++){add('umbrella',15+r()*1.8,12+n*10,(n+Math.abs(j))%4);add('umbrella',32-r(),16+n*9.4)}
  add('bin',8.18,20)
  if(r()<.6){add('dock',16.6,27);park('boat',23.2,27,r()<.5?0:Math.PI);if(r()<.6)park('jetski',20.6,31.5,r()<.5?0:Math.PI)}
  else if(r()<.55)park('jetski',20.4,12+r()*22,r()<.5?0:Math.PI)
 }else if(z==='Orchards'){
  add('barn',18,18);add('tower',35,31)
  for(let n=0;n<5;n++){add('fence',12+n*3.1,26);add('hay',34.7,12+n*2.26)}
  for(let k=0;k<3;k++)for(let m=0;m<2;m++)add('oak',12+k*5,31+m*5)
 }else if(rural){
  // (the dry lake keeps a strip down the middle clear: its airstrip, a plane parked on it now and then)
  const strip=z==='Dry lake',pad=!strip&&r()<.3
  for(let k=0;k<4;k++)for(let m=0;m<4;m++){
   if(r()<.35||k===2&&m===2||strip&&k===2||pad&&(k===2||k===1)&&(m===2||m===1))continue
   add(r()<.17?'boulder':z==='Dry lake'?'cactus':'pine',11+k*7.8+r()*2.8,10+m*7.9+r()*3)
  }
  if(strip){add('strip',26,24);if(r()<.5)park('plane',26,12,0)}
  else if(pad){add('helipad',24,24);park('heli',24,24,r()*6.283)}
  else add('ramp',26,25)
 }else{
  for(let k=0;k<2;k++)for(let m=0;m<2;m++){
   const u=16.35+k*15.7,v=16+m*16,first=i===-1&&j===-1&&k&&m,second=i===-1&&j===0&&k&&!m
   let type=first?'diner':second?'shop':z==='Freight yards'?'depot':z==='Downtown'&&r()<.69?'office':z==='Old town'?'house':'shop'
   if(!first&&!second&&r()<.22){add('glass',u,v-4);add('dumpster',u+3,v);add('crate',u,v+3);add('crate',u+1.5,v+3);continue}
   add(type,u,v,first?0:second?2:Math.floor(r()*11))
   if(type==='house')for(let n=-1;n<=1;n++)add('fence',u+3.1*n,v-6.3)
   if(type==='depot')add('dumpster',u-3,v+6.94)
  }
  for(let [u,v] of [[9,10],[39,11],[10,38],[39,37.7]])add(z==='Sunset Strip'?'palm':'oak',u,v)
  add('bin',7.84,29);add('hydrant',39.9,31.6);add('lamp',23.6,8.07);add('lamp',39.77,21.1);add('crate',12.8,24.1)
  if(r()<.3)park('moto',5.5,33,0)
  if(i===-1&&j===-1)for(let k=0;k<3;k++)add('cone',40.85,26.4+k*1.4)
  if(i===-1&&j===0)for(let k=0;k<3;k++)add('crate',39.5,14.8+k*1.52)
 }
 if(!rural){add('sign',40.45,40.2);add('sign',7.85,7.68)}
 if(i===0&&j===0||r()<.115&&j!==-1)add('ramp',2.72,24)
 const intro=i===0&&(j===0||j===-1)
 if(intro||r()<.56){
  const vertical=intro||r()<.5
  for(let k=0;k<3;k++){
   let along=intro?(j===0?11.5+k*3.55:46-k*3.35):10.6+k*3.24
   add('coin',vertical?2.72:along,vertical?along:-2.72)
  }
 }
 if(i===-1&&j===0||r()<.29)add('repair',32,2.74)
 if(i===0&&j===1||r()<.12)for(let k=0;k<3;k++)add('cone',5.64,17+k*1.8)
 // (desert chunks: their own ground tile - ground.js desertGround - and map colors)
 if(desert&&z!=='Dry lake')return {x,y,i,j,id,coast,rural,zone:z,items,desert:true,pond,key:z+(pond?'-pond':''),map:z==='Canyon'?'#c98b5a':'#d9b878',radar:z==='Canyon'?'#9a6a48':'#a98d5c'}
 return {x,y,i,j,id,coast,rural,zone:z,items}
}
const floor=Math.floor
export class World{
 constructor(seed){this.seed=seed;this.chunks=new Map;this.grid=new Map;this.changes=new Map;this.dirty=[];this.generated=0;this.stream(0,-12)}
 at(x,y){return this.chunks.get(floor(x/B)+','+floor(y/B))}
 place(o,remove=false){
  for(let u=floor((o.x-o.w/2)/9);u<=floor((o.x+o.w/2)/9);u++)for(let v=floor((o.y-o.l/2)/9);v<=floor((o.y+o.l/2)/9);v++){
   let k=u*1000003+v,b=this.grid.get(k)
   if(remove){b?.delete(o);if(!b?.size)this.grid.delete(k)}
   else if(b)b.add(o);else this.grid.set(k,new Set([o]))
  }
 }
 // the chunks round one point, or round each of several (co-op: every player's surroundings)
 stream(x,y){
  const pts=Array.isArray(x)?x:[{x,y}],cells=pts.map(p=>[floor(p.x/B),floor(p.y/B)]),key=cells.join(';')
  if(this.key===key)return
  this.key=key;[this.i,this.j]=cells[0]
  for(let [k,b] of this.chunks)if(cells.every(([i,j])=>Math.abs(b.i-i)>3||Math.abs(b.j-j)>3)){
   for(let o of b.items)if(!o.gone)this.place(o,true)
   this.chunks.delete(k)
  }
  for(const [i,j] of cells)for(let u=i-3;u<=i+3;u++)for(let v=j-3;v<=j+3;v++){
   if(this.chunks.has(u+','+v))continue
   let b=generate(this.seed,u,v);this.generated++;this.chunks.set(b.id,b)
   for(let o of b.items){Object.assign(o,this.changes.get(o.id));if(!o.gone)this.place(o)}
  }
 }
 near(x,y,r){
  let out=[]
  for(let u=floor((x-r)/9);u<=floor((x+r)/9);u++)for(let v=floor((y-r)/9);v<=floor((y+r)/9);v++){
   let b=this.grid.get(u*1000003+v)
   if(b)for(let o of b)if(!o.gone&&!out.includes(o))out.push(o)
  }
  return out
 }
 update(o,patch){
  Object.assign(o,patch);this.changes.set(o.id,{...this.changes.get(o.id),...patch})
  if(this.dirty&&this.dirty.length<400)this.dirty.push(o.id)     // (online: the host sends what changed, city/net.js)
  if(this.changes.size>8192)this.changes.delete(this.changes.keys().next().value)
 }
 break(o){this.place(o,true);this.update(o,{gone:true})}
 surface(x,y){
  const u=mod(x,B),v=mod(y,B),e=Math.min(u,v,B-u,B-v),z=this.at(x,y)?.zone??zone(this.seed,floor(x/B),floor(y/B))
  // the desert: roads, sand (and the oasis pond)
  if(z!=='Dry lake'&&DESERTS.includes(z)){
   if(e<6.6)return 'road'
   if(z==='Oasis'&&mod(floor(x/B),3)===1&&mod(floor(y/B),3)===1&&Math.hypot(u-24,v-24)<11)return 'water'
   return 'sand'
  }
  if(z==='Open ocean')return oceanSurface(this.seed,x,y)
  if(z==='Lake')return lakeSurface(this.seed,x,y)
  if(e<6.6)return z==='Bluewater Bay'&&u>17&&u<31?'bridge':'road'
  if(z==='Bluewater Bay'&&u>12&&u<36)return u>18.5&&u<29.5?'water':'sand'
  if(e<9)return 'stone'
  if(z==='Dry lake')return 'sand'
  if(z==='Freight yards'||!this.at(x,y)?.rural&&z!=='Bluewater Bay'&&Math.min(Math.abs(u-24),Math.abs(v-24))<1.9)return 'gravel'
  if(z==='Orchards'&&v<11.6)return 'mud'
  return 'grass'
 }
 clear(a,b,r=.82){
  const dx=b.x-a.x,dy=b.y-a.y,n=Math.min(40,Math.ceil(Math.hypot(dx,dy)/1.6))
  for(let i=1;i<=n;i++){
   let x=a.x+dx*i/n,y=a.y+dy*i/n
   if(this.surface(x,y)==='water')return false
   for(let o of this.near(x,y,r))if(o.block&&(o.mat==='stone'||o.mat==='metal')&&Math.abs(x-o.x)<o.w/2+r&&Math.abs(y-o.y)<o.l/2+r)return false
  }
  return true
 }
}
