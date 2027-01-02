import {ROAD_EDGE} from './roadwidth.js'
import {offset,shelf,basin,shore,populate} from './wilds.js'
import {mix} from './region.js'

// The same centreline is used for grading, paint, navigation and traffic.
export const divide=(i,j)=>i>=18&&i<54&&j>=-6&&j<6
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
const gate=(x,a,b,w)=>smooth((x-a)/w)*smooth((b-x)/w)
const boundary=(x,y)=>Math.min(x-864,2592-x,288-Math.abs(y))
export const regionName=i=>i<24?'Fernwood':i<30?'Snowcap Divide':i<36?'Twin Forks':i<41?'Copper Hollow':i<50?'Kestrel Coast':'Juniper Point'
export function spine(seed,x){
 const p=seed%391*.016,t=x-864
 return gate(x,864,2592,175)*(36*Math.sin(t/92+p)+17*Math.sin(t/49-p)+8*Math.cos(t/32+p))
}
// Tributaries meet at kilometre 1.72, opening into a tidal inlet downstream.
function hydro(x,v){
 const width=9+5*Math.cos(x/34)+smooth((x-1830)/185)*6
 const river=v+54+11*Math.sin(x/55)
 const fork=64*smooth((1720-x)/245)
 const main=Math.abs(river)-width
 const branch=Math.abs(river+fork)-7
 const coast=v+36+6*Math.sin(x/30)
 return Math.max(1336-x,x-2490, -145-v+8*Math.sin(x/35),Math.min(main,Math.max(branch,x-1720),Math.max(coast,1920-x)))
}
export function relief(seed,x,y,h){
 const edge=boundary(x,y)
 if(edge<=0)return h
 const v=y-spine(seed,x),p=seed%117
 const road=86*gate(x,864,2580,790)+8*gate(x,885,2570,145)*Math.sin(x/108+p)
 const ridge=gate(x,918,2520,370)
 const peaks=113+35*Math.sin(x/76+p)+22*Math.cos(x/38+y/52)+13*Math.sin(y/21+x/19)
 const bank=smooth((Math.abs(v)-20)/108)
 const land=shelf(seed,x,v,road,road+ridge*bank*peaks*(v>0?1:.76))
 const water=48*(1-smooth((x-1340)/630))
 const cut=1-smooth((hydro(x,v)-5)/Math.max(10,Math.min(30,Math.abs(v)-11)))
 const bed=land+(water-land)*cut*smooth((-v-12)/13)
 return basin(seed,spine,x,y,h+(bed-h)*smooth(edge/90),86*gate(1390,864,2580,790)+8*Math.sin(1390/108+p)+10)
}
// THE DIVIDE'S OWN WATER, in one expression: the estuary shore and the headwaters cut. surface() below
// paints from it and city/world.js `wet` brings the landform down to it (city/pass.js has the note).
export const divideWater=(seed,x,y)=>{
 const v=y-spine(seed,x)
 return shore(seed,spine,x,y)<0||hydro(x,v)<0&&y> -202
}
export function surface(seed,x,y){
 const v=y-spine(seed,x)
 if(boundary(x,y)<ROAD_EDGE||Math.abs(v)<ROAD_EDGE)return 'road'
 if(Math.abs(v-offset(seed,x))<4.3)return 'gravel'
 if(divideWater(seed,x,y))return 'water'
 if(x>1140&&x<1440&&Math.abs(v)>26)return 'snow'
 return 'grass'
}
export function stops(seed){
 return ['Fernwood Camp','Silver Pines','Snowcap Lodge','The Divide','Headwaters','Twin Forks','Old Copper Mill','The Estuary','Kestrel Bluffs','Sea Stacks','Juniper Point','Eastbound'].map((name,k)=>{
  const x=[980,1110,1250,1390,1510,1690,1810,1950,2080,2240,2410,2577][k]
  return {x,y:spine(seed,x),name,id:'divide'+k,radius:22}
 })
}
// The trail's sites. 'camper' is a van pulled over on the verge with somebody's camp beside it -
// the plan has wanted one of these for a while, and a vehicle stopped in the middle of nowhere
// tells you more about a road than another boulder does.
const sites=[[980,'tent'],[1250,'cabin'],[1610,'camper'],[1810,'ruin'],[2410,'tent']]
export function block(seed,i,j){
 const x=i*48,y=j*48,id=i+','+j,items=[],lines=[]
 const hue=i<24?'#446a50':i<30?'#b8cede':i<36?'#7a9c68':i<41?'#b08060':'#689477'
 const b={x,y,i,j,id,zone:regionName(i),items,rural:true,valley:true,divide:true,pass:seed,key:'divide'+seed+'/'+id,map:hue,radar:hue,over:{lines,rb:[],sig:id}}
 const path=pts=>lines.push({pts,w:2*ROAD_EDGE,scenic:true})
 const curve=Array.from({length:15},(_,k)=>[(k-1)*4,spine(seed,x+(k-1)*4)-y])
 if(curve.some(p=>p[1]>-12&&p[1]<60))path(curve)
 if(i===18||i===53){const u=i===18?0:48;path([[u,-8],[u,56]])}
 if(j===-6||j===5){const v=j===-6?0:48;path([[-8,v],[56,v]])}
 function add(type,u,v,w,l,h,mat,n,extra={}){
  if(u<x||u>=x+48||v<y||v>=y+48)return
  b.items.push({type,x:u,y:v,w,l,h,id:id+(b.items===items?'/d':'/w')+b.items.length,owner:id,mat,block:!!mat,style:n%4,...extra})
 }
 for(const [a,type] of sites){
  const v=spine(seed,a)+17
  if(type==='cabin'){
   add(type,a,v,10,8,6.2,'stone',i)
   add('woodpile',a+7,v,2.4,1.3,1.1,'wood',i)
  }else if(type==='tent'){
   // A CAMP, not two tents and a fire.
   //
   // Ranking every zone by items per chunk put Fernwood at the bottom of the whole game, 2.6 a
   // chunk, and a place the map calls Fernwood Camp held one tent and one campfire. The trail has
   // four sites along fifteen hundred metres, which is about right for backcountry - the sites
   // themselves were the thin part, not how many there are.
   //
   // Everything here is a type that already exists, arranged the way a camp actually sits: tents
   // back from the fire and not in a line, the woodpile beside the fire rather than across it,
   // and the gear at the edge where you would drop it. Spread stays inside the clearing the site
   // reserves (27 m along the trail, 13 to 33 m off it), so nothing lands on the path.
   for(const [d,o] of [[-5,0],[5,1.5],[-1.5,-4]])add(type,a+d,v+o,4.6,3.6,2.7,'leaves',i+d)
   add('campfire',a,v,1,1,.5,null,1)
   add('woodpile',a+3.4,v+1.2,2.4,1.3,1.1,'wood',i)
   // Log seats round the fire, on the two sides you would sit.
   for(const [d,o] of [[-2.6,1.9],[2.4,-1.8]])add('bench',a+d,v+o,1.9,.6,.5,'wood',i+d)
   // Gear beside the fire. KEEP IT ON THIS SIDE OF THE SITE, and here is the reason, which cost
   // a long hunt last time and is written down so nobody repeats it.
   //
   // populate() in wilds.js lays a gravel side path through the chunk and then does
   //   b.items = b.items.filter(...)
   // dropping any item with block:true that stands within 8 + w/2 metres of a path's centre line,
   // between the spine and the path. So camp gear does not fail to be ADDED - it is added and then
   // DELETED, which is why probing looked insane: a barrel at x=976 survived at one y and vanished
   // at another, and a bench at 977.4 lived beside a crate at 976.6 that died. The cut follows the
   // path's curve, so it moves with y. Nothing about add() or the chunk edge was ever involved.
   //
   // The lesson is the shape of the search, not the constant: eight items were pushed and two came
   // back, and no amount of reading add() would ever have shown that, because add() was innocent.
   // Counting the array before and after each stage found it in two probes.
   add('barrel',a+6.4,v+1.4,.9,.9,1.1,'wood',i)
   add('crate',a+4.6,v+2.9,1.2,1.2,1,'wood',i+1)
   // A trail post where the path leaves the camp.
   add('trailPost',a+9,v-3,.3,.3,1.6,null,i)
  }else if(type==='camper'){
   // Pulled off onto the verge, nose along the trail, with a fire and a chair out.
   // Through add(), with a real width and length. Pushed straight into b.items first, with no w
   // or l, and moorings.mjs went off like an alarm: "14028 parked vehicles are inside another by
   // more than 0.6 m". One malformed item turned every comparison in that check into NaN and
   // condemned the whole world's parking. A check that reads a size needs the size to exist.
   add('vehicle',a-7,v+2.6,2.2,4.6,1.6,'metal',i,{model:'van',dir:Math.PI/2})
   add('campfire',a+4,v-2,1,1,.5,null,1)
   // Clustered by the tent, because the tent is the piece that was OBSERVED to survive here while
   // a bench 1.6 m from the fire did not. populate() in wilds.js filters b.items after this runs,
   // and its tests are about the terrain - shore and water among them - so what survives varies
   // along the trail rather than by a fixed offset. See the note at the tent site.
   add('tent',a-4,v+1,4.6,3.6,2.7,'leaves',i)
   add('bench',a-6,v+1.8,1.9,.6,.5,'wood',i)
   add('woodpile',a-2.4,v+1.6,2.4,1.3,1.1,'wood',i)
  }else for(let k=-3;k<=3;k++){
   add('ruin',a+k*6,spine(seed,a+k*6)+17,4,2,2+mix(seed,i,k)%5,'stone',i)
   if(k%2)add('column',a+k*6+2,spine(seed,a+k*6)+13,1.3,1.3,5,'stone',i)
  }
 }
 for(let k=0;k<44;k++){
  const n=mix(seed^k,i,j),u=x+2+n%44,v=y+2+(n>>>10)%44,dy=v-spine(seed,u)
  if(boundary(u,v)<11||Math.abs(dy)<13||sites.some(([a])=>Math.abs(u-a)<27&&dy>0&&dy<33))continue
  const wet=hydro(u,dy)<2
  if(wet){
   if(k===0&&n%3===0&&u>2010&&u<2450&&dy< -72&&v> -184)add('butte',u,v,12,14,9+n%18,'stone',n,{stack:true})
   continue
  }
  if(items.some(o=>(o.x-u)**2+(o.y-v)**2<42))continue
  const snow=gate(u,1040,1550,178),forest=gate(u,864,1260,125)
  if(Math.abs(dy)>85||u>1690&&u<1930||n%10<2){
   if(k<5&&Math.abs(dy)>25&&Math.abs(dy)<136)
    add('boulder',u,v,8,9,3+n%6,'stone',n,{outcrop:true,red:u>1690&&u<1930})
  }else if(k<11+30*forest&&Math.sin(u/21+v/15+seed%19)<.74){
   // A WOOD IS NOT ONLY TREES.
   //
   // Ranking zones by how many KINDS of thing they hold - rather than how many things - found
   // Redwood Hollow, Amber Falls and Lupine Valley with exactly TWO each: pine and vergeBloom.
   // Three hundred pines and thirty flowers per eighteen chunks. They scored well on items per
   // chunk, 13 to 18, which is why counting alone never showed it: they are dense and identical.
   // Driving through one is trees, trees, trees.
   //
   // So one in five of the trees that would have gone in becomes something else off the forest
   // floor. Keyed on the forest gate that is already here, not on zone names, so any wooded
   // stretch added later gets it without anyone remembering (rule: no-hard-coding).
   // No forest gate here. This branch is already only reached where a PINE was about to go, so
   // "is this wooded" has been decided one line up - adding forest>.25 on top of it only meant
   // that Cathedral Woods, which sits outside the forest ramp's x range, kept its two kinds while
   // the valleys next door got five. A condition that repeats a decision already made is not
   // caution, it is a second place to be wrong.
   const floor=n%5===0
   if(floor){
    // A dead standing trunk, a fallen log, or a thicket - the three things actually under a
    // conifer canopy. Sized small so they read as understory and not as a second storey.
    const which=(n>>>7)%3
    if(which===0)add('deadtree',u,v,1.1,1.1,7+n%5,'wood',n)
    else if(which===1)add('woodpile',u,v,3.4,1.7,1.5,'wood',n)
    else add('shrub',u,v,2.6,2.4,1.9,null,n)
   }else
   add((n%100)<snow*100?'snowpine':'pine',u,v,.9,.9,8+n%10+forest*9,'wood',n,{grove:forest>.6?'redwood':'fir'})
  }
 }
 for(let u=x+4;u<x+48;u+=8){
  const v=spine(seed,u)
  if(u>1930&&u<2490)add('marker',u,v-8,.3,.3,1.4,null,0)
  if(u<1110||u>2270)add('vergeBloom',u,v+9,.4,.4,.5,null,i,{field:true})
 }
 populate(seed,b,spine,add)
 return b
}
export function paint(c,b){
 const seed=b.pass
 for(let u=0;u<48;u+=2){
  const x=b.x+u+1,mid=spine(seed,x),snow=gate(x,1040,1550,178),copper=gate(x,1640,1970,110)
  for(let v=0;v<48;v+=2){
   const y=b.y+v+1,d=y-mid,w=Math.min(shore(seed,spine,x,y),hydro(x,d)),n=mix(seed,x,y)%100
   const ice=snow*102+Math.max(0,Math.abs(d)-94)*.39
   c.fillStyle=w<0&&y> -202?w< -14?'#177990':'#32b9b3':w<5?'#cbb589':
    ice>80?'#dceaf3':n<ice?'#bccfdb':copper>.8?'#b47652':n<copper*88?'#ae7456':Math.abs(d)>108?'#737674':x<1110?'#477353':n<35?'#81a35a':'#749853'
   c.fillRect(u,v,2.06,2.06)
  }
 }
}
