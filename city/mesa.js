import {ROAD_EDGE} from './roadwidth.js'
// Beyond Windward Downs. The ridge road and the lower bypass share
// their centre lines with the paint, tire contact, traffic and GPS.
import {mix} from './region.js'
export const start=2016,end=3168
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
const windowed=(y,a,b,w)=>smooth((y-a)/w)*smooth((b-y)/w)
export const name=j=>j<50?'Peach Hollow':j<58?'Vermilion Narrows':'Starfall Basin'
export function line(seed,y){
 const p=seed%97*.064
 return windowed(y,start,end,145)*(12*Math.sin(y/77+p)+
  windowed(y,2300,2840,130)*(23*Math.sin(y/42+p)+6*Math.cos(y/25-p)))
}
export const bypass=(seed,y)=>line(seed,y)+windowed(y,2240,2960,207)*(88+9*Math.sin(y/63+seed%11))
export const distance=(seed,x,y)=>Math.min(Math.abs(x-line(seed,y)),Math.abs(x-bypass(seed,y)))
const edge=(x,y)=>Math.min(y-start,end-y,288-Math.abs(x))
// IS THE GROUND HERE A ROAD COULD BE ON? Handed over by terrain.js (useMesaRoadworthy), the way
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
export const useMesaRoadworthy=(f,runs)=>{drivable=f;layRuns=runs}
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
export function height(seed,x,y,base){
 const u=x-line(seed,y),d=distance(seed,x,y)
 const rise=windowed(y,2220,3010,368),cliffs=windowed(y,2350,2830,95)
 const low=smooth(u/85)*windowed(y,2340,2870,170)
 const road=12+rise*(49-27*low)+3*Math.sin(y/81+seed%7)*windowed(y,start,end,138)
 const relief=(9+cliffs*(30+12*Math.sin(y/20+x/17))+7*Math.cos(x/25+y/34))*smooth((d-10)/42)
 const blend=smooth((288-Math.abs(x))/90)*smooth((y-start)/75)*smooth((end-y)/125)
 return base+(road+relief-base)*blend
}
export function surface(seed,x,y){
 // A ROAD IS ONLY A ROAD ON GROUND A ROAD COULD BE ON. All three of this region's roads go through
 // the same gate - a rule that spared one of them would be a rule for one road - and a point that
 // fails it falls through to what it would have been anyway, so nothing here invents a surface.
 if((edge(x,y)<ROAD_EDGE||Math.abs(x-line(seed,y))<ROAD_EDGE||Math.abs(x-bypass(seed,y))<ROAD_EDGE-1.3)&&canRoad(seed,x,y))return 'road'
 if(y<2400)return 'grass'
 return y<2784?'gravel':'stone'
}
export function block(seed,i,j){
 const x=i*48,y=j*48,id=i+','+j,items=[],lines=[]
 const map=j<50?'#a2b568':j<58?'#c37249':'#c4aaca'
 const b={x,y,i,j,id,items,zone:name(j),north:true,rural:true,pass:seed,key:'mesa'+seed+'/'+id,map,radar:map,over:{lines,rb:[],sig:id}}
 function path(fn,w){
  const pts=Array.from({length:25},(_,k)=>[fn(seed,y+3*k-12)-x,3*k-12])
  if(pts.some(([u])=>u>=-12&&u<=60))lines.push(...lay(seed,x,y,pts,w,{scenic:true}))
 }
 if(y>=2208&&y<2976)path(bypass,10.6)
 path(line,2*ROAD_EDGE)
 if(i===-6||i===5){const u=i===5?48:0;lines.push(...lay(seed,x,y,[[u,0],[u,48]],2*ROAD_EDGE))}
 if(j===42||j===65){const v=j===42?0:48;lines.push(...lay(seed,x,y,[[0,v],[48,v]],2*ROAD_EDGE))}
 function add(type,u,v,w,l,h,mat,style,extra={}){
  if(u<x||u>=x+48||v<y||v>=y+48)return
  items.push({type,x:u,y:v,w,l,h,mat,block:!!mat,owner:id,id:id+'/m'+items.length,style,...extra})
 }
 // Small pull-offs with collectible vehicles, kept clear of rocks and trees.
 const stops=[[2176,'finch'],[2430,'dune'],[2760,'sable'],[3016,'arrow']]
 for(const [v,model] of stops){
  const u=line(seed,v)-11
  add('vehicle',u,v,2,5,1,null,0,{model,dir:Math.atan2(line(seed,v+2)-line(seed,v),2)})
  add('mesaSign',u-4,v+5,1,1,4,'wood',j)
 }
 for(let k=0;k<24;k++){
  const n=mix(seed^k,i,j),u=x+3+n%42,v=y+3+(n>>>9)%42,d=distance(seed,u,v)
  if(edge(u,v)<12||d<12||d>135&&k>3||items.some(o=>Math.hypot(u-o.x,v-o.y)<7))continue
  if(stops.some(([Y])=>Math.abs(v-Y)<14&&Math.abs(u-line(seed,Y)+11)<16))continue
  if(j<50){
   if(n%9===0&&d>26)add('barn',u,v,8,8,7,'stone',n%4)
   else add('bloom',u,v,1,1,4+n%4,'wood',n%5)
  }else if(j<58){
   if(d>17)add('mesaRock',u,v,6,6,7+n%27,'stone',n%6)
   else if(n%3===0)add('cactus',u,v,1,1,3+n%3,'wood',n%3)
  }else if(n%5===0&&d>20)add('crystal',u,v,3,3,3+n%8,'stone',n%5)
  else if(k<4)add('boulder',u,v,2,2,1+n%3,'stone',n%5)
 }
 // Delineator posts down both roads. The standard verge never reaches the mesa, so until now nothing at
 // all marked the edge of a canyon road - and at night, which is when this country looks its best, the
 // tarmac just ends in the dark. Amber on the left of travel and white on the right, which is what the
 // real ones do and is readable as information rather than as decoration.
 // Plastic, not wood: a delineator is meant to be knocked flat and this world is called Smashy City.
 //
 // WHERE A DELINEATOR STANDS IS THE EDGE OF THE ROAD PLUS A BIT, AND NOT A NUMBER. It was a literal
 // 7.5 either side of each centre line, chosen because the carriageway's half width was 6.6: the post
 // stood 0.9 m past the tarmac. The road went to 9.9 (city/roadwidth.js) and the 7.5 stayed, which put
 // every one of 965 marker posts 2.4 m INSIDE the new asphalt - tools/mesa.mjs and tools/starfall.mjs
 // both caught it. The 0.9 m is the only part of that number this file gets to decide; the rest is the
 // road's, so it is read from the road.
 const OFF=ROAD_EDGE+.9
 for(let k=0;k<6;k++){
  const v=y+4+k*8
  for(const [fn,off,live] of [[line,OFF,true],[bypass,OFF,v>=2208&&v<2976]]){
   if(!live)continue
   const c=fn(seed,v),other=fn===line?bypass:line
   for(const d of [-1,1]){
    const u=c+d*off
    // The two roads converge, so a post set off one of them can land in the other's carriageway. The
    // post has to be as clear of the OTHER road as it is of its own, so this is the same number: a
    // literal 9 here was the old 6.6 carriageway plus slack, and at 9.9 it was inside the tarmac.
    if(Math.abs(u-other(seed,v))<off)continue
    if(items.some(o=>Math.hypot(u-o.x,v-o.y)<3.4))continue
    add('mesaPost',u,v,.18,.18,1.06,'plastic',d>0?1:0)
   }
  }
 }
 if(j>=58&&j<65&&i===(j%2?-2:1)){
  const u=x+24,v=y+22
  if(distance(seed,u,v)>21&&!items.some(o=>Math.hypot(o.x-u,o.y-v)<9))
   add('dish',u,v,6,6,13,'stone',j)
 }
 return b
}
export function paint(c,b){
 const {x,y,pass:seed}=b
 for(let v=0;v<48;v+=3)for(let u=0;u<48;u+=3){
  const n=mix(seed,x+u,y+v),z=y+v+Math.sin((x+u)/24)*10+n%9
  c.fillStyle=z<2400?'#98ac58':z<2784?'#cc855a':'#c2b3ca'
  c.fillRect(u,v,3.05,3.05)
  c.fillStyle=n%2?'#ffedaf19':'#582c4a11';c.fillRect(u,v,3,3)
  if(n%3===0){c.fillStyle=z<2400?'#ffe0da':'#fff1ca';c.fillRect(u,v,.41,.21)}
 }
 c.lineJoin='round'
 for(const {pts,w} of b.over.lines){
  c.beginPath();for(const [u,v] of pts)c.lineTo(u,v)
  for(const [width,col] of [[w+1.6,'#aa927b'],[w,'#454350'],[w-1,'#fff4dc'],[w-1.36,'#555363'],[.45,'#ffc755'],[.15,'#555363']]){
   c.strokeStyle=col;c.lineWidth=width;c.stroke()
  }
 }
}
export function prop(m,o){
 const B=m.box.bind(m),h=o.h,s=o.style,ink='#303048'
 switch(o.type){
 case 'bloom':
  B(0,0,-.4,.75,.75,h*.65,'#684645')
  for(let k=-1;k<=1;k++)B(k*1.36,k*.64,h*.45+(k?0:1),3.3,3.4,h*.44,['#f6909d','#ffbfbe','#ffd6ce','#f8b1cb','#f37f99'][(s+k+5)%5])
  break
 case 'barn':
  B(0,0,-1,8,8,6,'#ae4540')
  for(let k=0;k<4;k++)B(0,0,5+k*.72,9-k*2,9,.76,'#3c4252')
  for(const d of [-1,1]){
   B(0,d*4.04,0,4,.14,4,'#f6dfae');B(0,d*4.15,0,3.6,.1,3.8,'#703538')
   B(0,d*4.17,0,.13,.14,3.8,'#f6dfae')
  }
  break
 case 'mesaRock':
  B(0,0,-22,7.8,7.8,22,'#813b38')
  for(let k=0;k<7;k++)B(.5*Math.sin(s+k),0,h*k/7-1,8-k*.63,8-k*.57,h/7+1,['#813b38','#b55339','#de8250','#bb6040','#e59860','#a9543d','#ffc080'][k])
  break
 case 'crystal':
  for(let k=-1;k<=1;k++)B(k*1.2,k*.7,-.4,1.4,1.6,k?h*.6:h,k?'#9375b5':'#d8effc')
  break
 case 'dish':
  B(0,0,-1,6,6,2,ink);B(0,0,1,2,2,7,'#da8867')
  for(let k=0;k<5;k++)B(0,0,8+k*.68,3+k*2,3+k*2,.7,k%2?'#b5c3d7':'#ecf4ff')
  B(0,0,11,.24,.24,3,ink);B(0,0,14,.72,.72,.44,'#ff7459')
  break
 case 'mesaPost':
  // A delineator: a slim post with one reflector near the top. The reflector is near-white or amber and
  // items keep most of their paint after dark (the floor in finish.js's sun rule), so it still reads at
  // night without anything emissive - which is the whole reason this is worth having.
  B(0,0,0,.13,.13,h,'#e8e2d6')
  B(0,0,h-.34,.21,.16,.27,s?'#ffb11f':'#f6f8ff')
  break
 case 'mesaSign':
  B(0,0,0,.25,.25,4,ink);B(0,0,2.4,3,.35,2,'#126d86')
  for(const d of [-1,1])B(d*.84,0,2.8,.26,.42,.63,'#fffada')
  B(0,0,3,2.2,.42,.58,'#fffada')
  break
 default:return false
 }
 return true
}
export function life(s,g,b,G,d){
 if(d>95||s.count>3850||s.sky.reduce)return
 const t=g.t
 for(const o of b.items){
  if(o.type==='bloom'&&o.style===2){
   for(let k=0;k<3;k++){
    const f=(t*.31+k/3+o.x*.1%1+1)%1
    s.box(o.x+Math.sin(t+k)*1.7+f*4,o.y+Math.cos(t+k),G(g.seed,o.x,o.y)+o.h*(1-f),.18,.13,.08,0xffd9dc,t+k)
   }
  }
  if(o.type==='dish'&&Math.sin(t*4+o.y)>.4)s.box(o.x,o.y,G(g.seed,o.x,o.y)+14.6,.56,.56,.55,0xff3927)
 }
}
