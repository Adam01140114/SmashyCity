import {ROAD_EDGE} from './roadwidth.js'
// North coast. One continuous profile for the tires, paint, map and traffic.
import * as alder from './alder.js'
import * as frontier from './frontier.js'
import * as mesa from './mesa.js'
import {mix} from './region.js'
export const north=(i,j)=>i>=-6&&i<6&&j>=18&&j<114
export const district=j=>j>=66?frontier.district(j):j<22?'Cathedral Woods':j<24?'Moss Landing':j<26?'Glasswater Falls':j<31?'Heron Summit':j<37?'Cypress Cliffs':j<40?'Port Luma':j<42?'Windward Downs':mesa.name(j)
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const band=(y,a,b,w)=>ease((y-a)/w)*ease((b-y)/w)
const edge=(x,y)=>Math.min(288-Math.abs(x),y-864,2016-y)
// IS THE GROUND HERE A ROAD COULD BE ON? Handed over by terrain.js (useCoastRoadworthy), the way
// breakwater.js is handed its base and alignment.js its ground, because this file and terrain.js are a
// cycle - terrain.js imports it for relief() and surface() - and an import here would put one of them
// in its temporal dead zone. A `var` with no initialiser, hoisted, for the same reason alignment.js's
// own `var natural` is one; until terrain.js has handed it over, every ground is allowed, which is
// exactly the behaviour this file had before.
//
// WHY THIS FILE NEEDED IT. This region draws two kinds of road: its main coastal route (`line`), which
// terrain.js surveys - it gets the crown, the roll and the wheel tracks off `roadSurface` - and a 6.6 m
// ring round its own PERIMETER, which terrain.js has never known about at all, because the only `d` it
// measures in this band is the distance to that main line. So the perimeter ring is the one road in the
// world laid on raw hillside: no bench, no camber, no earthwork, nothing. At the region's southern
// boundary that hillside is the 104 m of relief this region hands back to the ordinary world over a
// fixed 28 m (`blend`, in relief() below), and the ring is painted straight up it. Measured on seeds
// 413, 7 and 4242: the main line fails `drivable` at NOT ONE of its ~1,000 samples, and the perimeter
// ring fails at 17.6-22.5% of its 1,556. That is why the gate below needs no exception for the main
// road - it costs it nothing - and it is the whole of the fault in one pair of numbers.
var drivable,layRuns
// (The three regions' setters have three different NAMES because city/ holds one export to one name -
// tools/exports.mjs fails the build on a duplicate, and it is right to: import two of them into one
// module and every module dies on "Identifier has already been declared", a blank page with no stack
// trace. The FUNCTION they are handed is one function, in terrain.js, which is the part that matters.)
export const useCoastRoadworthy=(f,runs)=>{drivable=f;layRuns=runs}
const canRoad=(seed,x,y)=>!drivable||drivable(seed,x,y)
// A route, laid only over the stretches of it that can carry one. terrain.js owns the splitting
// (drivableRuns) so the three regions of this corridor cannot each grow their own copy of it.
// ...and `extra` carries the line's OWN properties through unchanged, rather than this helper deciding
// them. `scenic:true` is not decoration: city/routes.js and city/scene.js both skip a line without it
// ("if(!line.scenic&&!line.avenue)continue"), so a helper that added the flag for everybody would
// quietly enrol these regions' perimeter rings - which have never carried it - into the route graph
// and the scenery pass. Each call site passes what it passed before.
const lay=(seed,x0,y0,pts,w,extra)=>(layRuns?layRuns(seed,x0,y0,pts,w):[pts]).map(r=>({pts:r,w,...extra}))
export function line(seed,y){
 if(y>=3168)return frontier.line(seed,y)
 if(y>=2016)return mesa.line(seed,y)
 const p=(seed%67)*.094
 return band(y,864,1060,72)*13*Math.sin(y/36+p)
  +band(y,1220,1500,64)*(23+seed%7)*Math.sin((y-1220)/24+p*.25)
  +band(y,1470,1790,90)*(30*Math.sin(y/48+p)+9*Math.cos(y/24+p))
  +band(y,1880,2016,64)*10*Math.sin(y/29+p)
}
// A ROAD IS LENGTHS OF CONSTANT GRADE JOINED BY VERTICAL CURVES, which is not what a smoothstep is.
// `ease` rises to 1.5x its own average gradient in the middle, so every climb built out of one is
// half again as steep as it needs to be - the north coast road was a 23.2% rollercoaster whose
// MEDIAN gradient was 8.5%, against a budget (GEOGRAPHY.md) of 4-12% for a hillside street.
//
// `ramp` is the shape a surveyor would set out: nothing, a vertical curve of length k, a straight
// grade, a vertical curve, nothing. Its maximum gradient is 1/(1-k) times its average - 1.25 at the
// default - and it is C2, so there is no step in grade OR in curvature anywhere along it, which is
// what keeps a car on the road (AUDIT.md, "every term in a height function must be continuous").
//   rampGrade is its exact derivative, used below to decide where the road can afford to roll.
const E=s=>s*s*s-s*s*s*s/2                 // the integral of ease, normalised: E(1) = 1/2
export const ramp=(y,a,b,k=.2)=>{
 const t=Math.max(0,Math.min(1,(y-a)/(b-a)))
 return (t<k?k*E(t/k):t<=1-k?k/2+(t-k):k/2+(1-2*k)+k*(.5-E((1-t)/k)))/(1-k)
}
const rampGrade=(y,a,b,k=.2)=>{
 const t=(y-a)/(b-a)
 return (t<=0||t>=1?0:t<k?ease(t/k):t<=1-k?1:ease((1-t)/k))/((1-k)*(b-a))
}
// The coast road's own longitudinal profile, in metres above the water, as three engineered stages:
// out of Moss Landing to the falls shelf, the long haul to the summit above Cypress Cliffs, and the
// descent to the harbour at Port Luma. Each one is a grade you can name, not a blob of noise.
// Picked by searching the three stages against three constraints rather than by taste: the summit
// as high as it can be, the maximum gradient as low as it can be, and PORT LUMA STILL AT THE WATER.
// That last one is why the summit is 53 m and not 61: the harbour is 290 m past the top, it has
// skiffs and bollards on it, and the only way to hold a higher summit is to leave the town standing
// on a 29 m bluff above its own boats. 53 m costs 15.1% of gradient; 61 m costs 18%.
const STAGES=[[16,1000,1256,.2],[25,1262,1540,.22],[-41,1540,1880,.2]]
const shore=(d,y)=>d-22-4*Math.sin(y/16)-band(y,1740,1920,68)*26
const creek=(x,y)=>Math.hypot(x+25+4*ease((1196-y)/48)+3*Math.sin((y-1196)/15),Math.max(0,1024-y,y-1196))
const pool=(d,y)=>Math.hypot((d+23)*1.16,y-1196)
export function relief(seed,x,y,base,entry,exit){
 const border=edge(x,y)
 if(border<=0)return base
 const d=x-line(seed,y),p=seed%19
 let climb=12,grade=0
 for(const [rise,a,b,k] of STAGES){climb+=rise*ramp(y,a,b,k);grade+=rise*rampGrade(y,a,b,k)}
 // THE SCALE THAT WAS MISSING (GEOGRAPHY.md): crests, not gradients. A 1.5 m rise over 320 m is
 // nothing to drive and it hides a car 120 m ahead, because at that range half a metre of road is a
 // fifth of a degree. This is where "the road disappears over the next rise" comes from - a bigger
 // number here would be a hill, and the stages above are already the hills.
 // It is not laid on evenly: `where` takes it off wherever the road is already working for its
 // living, so the two long grades are swept clean and the shelves and the run into the harbour roll.
 // Some stretches climb, some roll, some do neither, which is the whole point.
 // AND IT HAS TO BE NOTHING AT BOTH ENDS. The north coast hands over to the outer grid at y = 864
 // and to the mesa at y = 2016, and the only thing that makes those joins seamless is that this
 // profile equals `entry` and `exit` there - the blend does not fade on the y edges at all while you
 // are near the centreline. A sine that is merely small at y = 864 is a 2 m cliff across the road:
 // tools/scenic.mjs measures the step from one metre to the next over a hundred seeds and went red
 // on 54 of them, all of them at y = 865 or y = 2013. The taper is what fixes it, not the amplitude.
 const ends=ease((y-864)/116)*ease((2016-y)/116)
 const roll=(1.55*Math.sin((y-864)/50.9+p*.4)+.48*Math.sin((y-864)/23.2+p*.7))*ends
 const where=.5+.5*Math.max(0,Math.min(1,1-Math.abs(grade)/.085))
 const road=climb+roll*where+(entry-12)*ease((980-y)/116)+(exit-12)*ease((y-1900)/116)
 const ridge=67+26*Math.sin(y/36+p)+17*Math.sin(x/15+y/23)+10*Math.cos(y/10)
 const water=band(y,1410,1980,96)*ease(shore(d,y)/14)
 const cliff=band(y,1128,1260,42)*ease((-d-26)/13)*38
 const bank=ease((Math.abs(d)-18)/75)*(d<0?1:.5)
 const town=band(y,1020,1150,40)+band(y,1740,1920,48)
 const cut=Math.max((1-ease((pool(d,y)-5)/6))*2.7,(1-ease((creek(x,y)-2)/5))*1.8)
 const h=alder.carve(seed,x,y,x-d,road,(road+ridge*bank*(1-town)+cliff-cut)*(1-water))
 // Keep the outer grid connected and match its actual terrain at both ends.
 const blend=ease((288-Math.abs(x))/54)*ease(border/28+ease((60-Math.abs(x))/40))
 return base+(h-base)*blend
}
// THE NORTH COAST'S WATER, in one expression, over the whole corridor this file fronts: the lake, the
// creek, the falls pool and the sea, then the mesa (which has none) and the frontier coast (which
// answers for its own). The SAME DISPATCH surface() below uses, so there cannot be one shoreline for
// what is drawn and another for what the land comes down to - city/pass.js has the note on why this
// is pure geometry and may not read a height.
export const coastWater=(seed,x,y)=>{
 if(y>=3168)return frontier.frontierWater(seed,x,y)
 if(y>=2016)return false
 const d=x-line(seed,y)
 if(y>alder.start&&y<alder.end&&alder.shore(seed,x,y)<0)return true
 return creek(x,y)<3.1||pool(d,y)<6||shore(d,y)>12&&y>1505&&y<1884&&x<235
}
export function surface(seed,x,y){
 if(y>=3168)return frontier.surface(seed,x,y)
 if(y>=2016)return mesa.surface(seed,x,y)
 const d=x-line(seed,y)
 // A ROAD IS ONLY A ROAD ON GROUND A ROAD COULD BE ON. Both of this region's roads go through the same
 // gate, deliberately: a rule that spared the main line would be a rule for one road. Where the ground
 // is a face, the point falls through to what it would have been anyway - the stone, the water or the
 // forest floor below - so nothing here invents a surface, it just stops claiming a carriageway.
 if((edge(x,y)<ROAD_EDGE||Math.abs(d)<ROAD_EDGE)&&canRoad(seed,x,y))return 'road'
 if(y>alder.start&&y<alder.end&&Math.abs(x-alder.lane(seed,y,x-d))<4.5)return 'road'
 if(coastWater(seed,x,y))return 'water'
 if((Math.abs(y-1082)<34||Math.abs(y-1836)<42)&&Math.abs(d)<26||
   Math.abs(d-12)<7&&[1196,1536,1688].some(v=>Math.abs(y-v)<11))return 'stone'
 return 'grass'
}
export const lakeRoad=(seed,y)=>alder.lane(seed,y,line(seed,y))
export function followLake(g,a,v){
 if(!v.id?.startsWith('north')||v.y<1270||v.y>1688||a.y<alder.start||a.y>alder.end)return
 const gap=Math.abs(a.x-lakeRoad(g.seed,a.y))-Math.abs(a.x-line(g.seed,a.y))
 if(Math.abs(gap)<6||!!v.alder===(gap<0))return
 v.original??=v.name;v.alder=gap<0
 v.name=v.alder?({1270:'Alder turn',1344:'Pine cut',1420:'Lake approach',1536:'Alder Lake',1610:'Old ore line',1688:'Coast descent'})[v.y]:v.original
 v.x=(v.alder?lakeRoad:line)(g.seed,v.y)
 g.emit('local',{point:v})
}
export const stops=seed=>['North gate','Sunshaft Grove','The old mill','Glasswater Falls','Lower switchback','Eagle Bend','Heron Summit','Sea stacks','Cypress Point','Beacon curve','Port Luma','Windward Downs'].map((name,i)=>{
 const y=[870,974,1082,1196,1270,1344,1420,1536,1610,1688,1836,1988][i]
 return {x:line(seed,y),y,name,id:'north'+i,radius:15,rest:i===2}
})
export function block(seed,i,j){
 if(j>=66)return frontier.block(seed,i,j)
 if(j>=42)return mesa.block(seed,i,j)
 const x=i*48,y=j*48,id=i+','+j,items=[],lines=[]
 const b={x,y,i,j,id,items,zone:i<=-2&&j>=28&&j<=33?"Alder Lake":district(j),north:true,rural:true,pass:seed,key:'north'+seed+'/'+id,map:'#729867',radar:'#46675a',over:{lines,rb:[],sig:id}}
 const add=(type,u,v,w,l,h,mat,style=0,props={})=>{
  if(u<x||u>=x+48||v<y||v>=y+48)return
  items.push({type,x:u,y:v,w,l,h,mat,block:!!mat,owner:id,id:id+'/n'+items.length,style,...props})
 }
 // THE PAINT GOES THROUGH THE SAME GATE AS THE GRIP, and that is not tidiness - it is the whole
 // difference between a fix and a new bug. Grip and paint are two separate statements in this codebase
 // (city/ground.js keeps its own and says so at the top of the file), so gating surface() alone would
 // leave painted asphalt the car slides off: a trap the player cannot see, which is worse than the
 // cliff it replaced.
 const path=pts=>lines.push(...lay(seed,x,y,pts,2*ROAD_EDGE,{scenic:true}))

 const pts=Array.from({length:23},(_,k)=>[line(seed,y+(k-3)*3)-x,(k-3)*3])
 if(pts.some(([u])=>u>=-14&&u<=62))path(pts)
 alder.lots(b,line,add)
 if(i===-6||i===5){const u=i===5?48:0;path([[u,0],[u,48]])}
 if(j===18||j===41){const v=j===18?0:48;path([[0,v],[48,v]])}
 const deadTurn=mix(seed,i*11+7,j*17+3)>>>0
 for(let k=0;k<34;k++){
  const n=mix(seed^k,i,j),u=x+2+n%44,v=y+2+(n>>>9)%44,d=u-line(seed,v)
  if(alder.reserved(seed,u,v,u-d)||creek(u,v)<6||edge(u,v)<11||Math.abs(d)<14||Math.abs(d)>146&&k>6&&!(v>1380&&v<1630&&d<0)||items.some(o=>(u-o.x)**2+(v-o.y)**2<31))continue
  if(Math.abs(d)<45&&(Math.abs(v-1082)<47||Math.abs(v-1836)<53||Math.abs(v-1196)<46))continue
  if(v>1440&&v<1960&&d>0){
   if(d>62&&(Math.abs(v-1836)>53||u>148)&&v>1515&&v<1870&&n%13===0&&u<220)add('seaStack',u,v,9,9,7+n%22,'stone',n%5)
   continue
  }
  const red=v<1120+n%94&&Math.abs(d)<65
  // A WOOD IS NOT ONLY TREES - the third generator that needed this, found by reading an item's id
  // rather than guessing a fourth time. Cathedral Woods is built here, and held four kinds: 234
  // pines, 26 boulders, 16 flowers and 2 oaks. The valleys next door went from two kinds to five
  // when one tree in five became something off the forest floor; this is the same change, in the
  // place that actually makes these chunks.
  //
  // No v limit. There was one, v<1630, and measuring with and without it showed no difference in
  // any zone - so it was a guess dressed as caution, and it is gone. Pelican Bluffs is still 170
  // pines and almost nothing else either way: its trees come from somewhere else again, and that
  // is a fourth generator for another tick rather than a fourth guess in this one.
  if(n%5===0){
   // SEVEN KINDS, not three. A wood is what is on its floor as much as what is over your head, and
   // two agents arrived at this same branch from opposite ends - one with a birch stand and a log
   // the wind threw, one with a lightning-split trunk and a stump gone to fungus. All four went in:
   // %7, with an index each, because two of them claiming which===3 would have meant one silently
   // never getting placed at all and no check able to tell you so.
   //
   // BIRCHSTAND AND FALLENLOG CLAIM UNDER 6 m2 ON PURPOSE: civic.js groundworks() lays a masonry
   // pad under any blocking item bigger than that standing on a slope, and a wild birch stand on a
   // concrete standing is not a thing - it was drawn, looked at in the game and found wearing one.
   // Those are the footprints they really occupy anyway: three slim trunks in a clump, and a log
   // you hit side on.
   const which=(n>>>6)%7
   if(which===0)add('deadtree',u,v,1.1,1.1,7+n%5,'wood',n%4)
   else if(which===1)add('woodpile',u,v,3.4,1.7,1.5,'wood',n%4)
   else if(which===2)add('splitTrunk',u,v,1.3,1.3,6+n%4,'wood',n%4)
   else if(which===3)add('fungusStump',u,v,2.3,2.1,1.1,'wood',n%4)
   else if(which===4)add('birchstand',u,v,2.4,2.4,12+n%5,'wood',n%4)
   else if(which===5)add('fallenlog',u,v,1.05,5.6,2.4,'wood',n%4)
   else add('shrub',u,v,2.6,2.4,1.9,null,n%4)
   continue
  }
  // AND WHAT HAS DIED ON THE FLOOR, not only what is growing on it (city/models-n-dead.js). The
  // branch above gave Cathedral Woods a dead trunk, a split one, a stump gone to fungus and a log the
  // wind threw; what it still has nothing of is DECAY AS AN EVENT - the saw, the fire, the storm and
  // the boundary nobody walks. Ten kinds, and each one says what happened here.
  //
  // STEPPED FROM AN INDEX THAT MOVES WITHIN THE CHUNK, offset once per chunk, which the branch above
  // does NOT do - it draws (n>>>6)%7 independently per item, and RENOVATION.md records exactly that
  // putting a ford into the game where no sampled chunk ever held one, so it was in the world and
  // outside tools/connected.mjs, modelsplit.mjs and modelcards.mjs with every check green and nothing
  // in any log to say so. That branch is left alone because changing it moves seven existing models;
  // this one is written the way the file should have been.
  //
  // UNDER 6 m2 FOR EVERYTHING BLOCKING, so civic.js groundworks() does not lay a masonry pad under a
  // burnt stand on the hillside.
  if(n%5===3){
   const which=(k+(deadTurn>>>7))%10,v3=(n>>>13)%4
   if(which===0)add('sawnStump',u,v,1.5,1.5,.9+v3*.05,'wood',n%4)
   else if(which===1)add('hungTrunk',u,v,1.1,5.2,5.8+v3*.5,'wood',n%4)
   else if(which===2)add('hollowLog',u,v,1.3,3.6,1.2+(v3%3)*.08,'wood',n%4)
   else if(which===3)add('burntStand',u,v,2.2,2.4,5+v3*.4,'wood',n%4)
   else if(which===4)add('brashPile',u,v,2.4,2.2,1.5+(v3%3)*.12,'wood',n%4)
   else if(which===5)add('stumpCrater',u,v,3,2.8,.95,null,n%4)
   else if(which===6)add('logShelter',u,v,2.4,1.5,2.25+(v3%3)*.09,'wood',n%4)
   else if(which===7)add('rottenPosts',u,v,.9,4.6,1.35,null,n%4)
   else if(which===8)add('bracketStep',u,v,1.2,1.2,3+v3*.2,'wood',n%4)
   else add('puffballPatch',u,v,2.6,2.4,.62,null,n%4)
   continue
  }
  if(v>1380&&v<1630&&d< -60&&alder.shore(seed,u,v)<58){
   if(n%3)add('pine',u,v,1,1,10+n%19,'wood',n%5)
   else add('boulder',u,v,3,3,3+n%6,'stone',n%4)
  }else if(red)add('pine',u,v,1.45,1.45,28+n%23,'wood',n%6,{grove:'redwood'})
  else if(n%4&&v<1490+n%66)add('pine',u,v,.9,.9,9+n%13,'wood',n%6)
  else if(n%3===0)add('boulder',u,v,4,4,3+n%6,'stone',n%6)
  else if(n%5===0)add('oak',u,v,1,1,6+n%3,'wood',n%5)
 }
 for(let v=y+4;v<y+48;v+=8){
  const u=line(seed,v),n=mix(seed,v,6)
  if(v<882||v>2000)continue
  if(v>1240&&v<1770){
   const side=v>1480?1:Math.sign(u)||1
   if(Math.abs(u+side*10.8-lakeRoad(seed,v))>6&&![1536,1688].some(a=>Math.abs(a-v)<14))add('trailPost',u+side*10.8,v,.3,.3,1.6,null,3)
  }else if(v<1040){
   for(const side of [-1,1])add('pine',u+side*(11+n%3),v,1.35,1.35,29+n%17,'wood',n%6,{grove:'redwood'})
  }
  if(v<1040||v>1885||v>1250&&v<1440&&Math.abs(u-9-lakeRoad(seed,v))>6)add('vergeBloom',u-9,v,1,1,.5,null,n%5,{field:true})
 }
 for(const port of [false,true]){
  const center=port?1836:1082
  if(Math.abs(y+24-center)>72||Math.abs(x+24)>48)continue
  for(const side of [-1,1])for(let k=-2;k<=2;k++){
   if(port&&side===1&&Math.abs(k)<2)continue
   const variation=mix(seed,side*17,center+13*k)
   const clock=k===0&&side<0
   add('northShop',side*(16.5+variation%5*.34),center+13*k+(variation%13-6)*.12,9,10,clock?13:8,'wood',k+2,{port,side,tint:variation%5,clock})
  }
  add('directory',-10,center-35,3,.4,3,null,0,{label:port?'PORT LUMA':'MOSS LANDING'})
  if(port)add('beaconHouse',23,center,7,7,24,'stone')
  else add('millWheel',-25,center-7,3,6,6,'wood')
 }
 for(const v of [1821,1850]){
  add('fishStand',13,v,5,6,4,'wood',v%2)
  add('skiff',31,v,4,8,4,'wood',v%2)
  for(let k=0;k<4;k++)add('bollard',10+k*4,v+5,1,1,1,null,k)
 }
 for(const v of [1196,1536,1688])add('viewer',line(seed,v)+16,v,.8,.8,1.7,'metal')
 return b
}

// Painted once per streamed tile. World-space noise keeps the biome edges soft.
export function paint(c,b){
 if(b.j>=66)return frontier.paint(c,b)
 if(b.j>=42)return mesa.paint(c,b)
 const {x,y,pass:seed}=b
 for(let v=0;v<48;v+=2){
  const Y=y+v+1,center=line(seed,Y)
  for(let u=0;u<48;u+=2){
   const X=x+u+1,d=X-center,n=mix(seed,X,Y),s=surface(seed,X,Y),z=Y+n%63-31
   const coast=shore(d,Y)
   let color=z<1130?'#41694d':z<1270?'#669759':z<1490?'#879254':z<1790?'#b4aa67':'#93aa64'
   if(Math.abs(d)>45&&z>1230&&z<1570)color='#817971'
   if(d< -44&&Y>1330&&Y<1700){
    const patch=Y+Math.sin(X/27)*11+Math.sin(X/7+Y/14)*5
    color=patch<1380||patch>1620?'#87806e':alder.shore(seed,X,Y)>29?'#546b48':'#608253'
   }
   if(coast>0&&Y>1480&&Y<1910)color=coast<10?'#886352':'#e3bc86'
   if(Y>alder.start&&Y<alder.end&&d< -36){
    const shore=alder.shore(seed,X,Y)
    if(shore<6)color=shore<0?'#26959e':'#cda971'
    else if(Math.abs(X-alder.lane(seed,Y,center))<23)color='#7c9352'
   }
   if(s==='stone')color='#c9b499'
   if(s==='water')color=d< -50?(alder.shore(seed,X,Y)<-9?'#236e91':'#47bbba'):d<0||coast<18?'#4dbfb7':coast<38?'#208caa':'#205e8a'
   c.fillStyle=color;c.fillRect(u,v,2.04,2.04)
   c.fillStyle=n%2?'#132c4710':'#ffed9e0d';c.fillRect(u,v,2,2)
   if(s==='water'&&n%4===0){c.fillStyle='#c1ffff88';c.fillRect(u,v,1.6,.17)}
  }
 }
 c.lineJoin='round'
 alder.paint(c,b)
 for(const {pts,alder:detour} of b.over.lines){
  c.beginPath();for(const [u,v] of pts)c.lineTo(u,v)
  // RW is the carriageway, DW the alder detour's narrower lane: every layer is one of those plus a
  // fixed trim, so the verge, the white edge band and the centre line stay put on a widened road.
  const RW=2*ROAD_EDGE, DW=RW-4.2
  for(const [w,col] of detour?[[DW+1,'#b89d70'],[DW,'#525463'],[DW-.6,'#f4e1ba'],[DW-.91,'#60606a'],[.21,'#ffd067']]:[[RW+1.8,'#ad966e'],[RW,'#484c57'],[RW-1.2,'#fff5da'],[RW-1.6,'#515465'],[.64,'#ffd067'],[.21,'#555664']]){
   c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
 }
 if(y<1070)for(let k=1;k<47;k+=2){
  const n=mix(seed,y+k,73),u=line(seed,y+k)-x
  if(n%4===0)continue
  c.fillStyle='#112d3850'
  for(let i=-6;i<7;i++)if((n>>>(i+6))%4)c.fillRect(u+i,k+i*.35,1.2,1+n%2)
  c.fillStyle='#fff1b345';c.fillRect(u+n%9-4,k,1.6,.45)
 }
}
export function prop(m,o){
 if(alder.prop(m,o))return true
 if(frontier.prop(m,o))return true
 if(mesa.prop(m,o))return true
 const B=m.box.bind(m),cream='#fff1c6',ink='#253747',wood='#703c2a'
 if(o.type==='millWheel'){
  for(const side of [-1,1])B(side*1.46,0,-2,.38,.55,5.54,wood)
  B(0,0,2.57,3.9,.5,.5,ink)
 }else if(o.type==='northShop'){
  const {side,port,tint}=o,wall=(port?['#72bdb4','#e4a34b','#d6574e','#38798c','#f3d1a2']:['#975335','#bc7947','#714835','#b16037','#875943'])[tint]
  B(0,0,-1,9,10,1.4,ink);B(0,0,.4,9,10,4.5,wall)
  for(const d of [-1,1]){
   for(const y of [-3,3]){
    B(d*4.56,y,1.3,.2,2.3,2,cream);B(d*4.69,y,1.45,.13,2,1.65,'#406477')
    B(d*4.78,y,1.45,.09,.12,1.65,cream);B(d*4.8,y,1,.62,2.6,.35,wood)
   }
   B(0,d*5.05,1.4,3,.15,1.9,ink);B(0,d*5.16,1.4,.15,.15,1.9,cream)
   B(-side*6,d*4,.2,.24,.24,3.2,cream)
  }
  B(-side*4.6,0,0,.3,1.6,2.9,ink)
  B(-side*5.55,0,.12,2.24,10,.22,wood)
  for(let k=0;k<10;k++)B(-side*5.6,k-4.5,3.38,2.5,1,.33,k%2?cream:port?'#ed5347':'#357263')
  for(let k=0;k<6;k++)B(0,0,4.9+k*(.32+.03*tint),10-k*1.7,10.8,.48,port?'#2e5667':ink)
  B(2,3,5,1,1,3.1,wood)
  const names=port?['NET LOFT','FISH CO','HARBOR','SAILMAKER','TACKLE','BEACH HUT','SURF','OARS','TIDES','PIER 8']:
   ['TIMBER','PINE INN','POST','ALMANAC','BAKERY','TACK SHOP','HONEY','MILL GOODS','DRY GOODS','TRAIL CAFE']
  const shop=names[o.style+(side>0?5:0)],sign=port?'#174c66':tint%2?'#853629':'#235343'
  B(-side*5.24,-4.1,4.86,3.95,.27,1.14,sign)
  B(-side*5.24,-4.1,5.44,4.13,.37,.13,cream)
  for(const d of [-1,1])m.text(shop,-side*5.24,-4.1+d*.16,5.43,.52,cream,3.7)
  if(tint%2){
   for(const k of [-1,1]){
    B(-side*5.32,k*2,.34,1.18,1.39,.89,wood)
    for(let j=0;j<3;j++)B(-side*5.32,k*2+.37*(j-1),1.23,1,.31,.33,port?'#99bbc3':j%2?'#e0ac49':'#d54f32')
   }
  }else{
   B(-side*5.46,2.1,.63,.85,2.4,.15,wood)
   for(const d of [1,3])B(-side*5.46,d,.31,.58,.25,.35,ink)
  }
  if(o.clock){
   B(0,0,6,3.6,3.6,5.6,cream);B(0,0,11.6,4.3,4.3,.55,ink);B(0,0,12.15,2,2,.83,wall)
   for(const d of [-1,1]){
    B(0,d*1.83,8.5,2.3,.12,2.3,ink);B(0,d*1.94,8.7,1.9,.14,1.9,'#ffdc7e')
    B(0,d*2.05,9.56,.15,.1,.88,ink);B(.3,d*2.05,9.56,.73,.1,.15,ink)
   }
  }
 }else if(o.type==='beaconHouse'){
  for(let k=0;k<6;k++)B(0,0,k*3,7-k*.64,7-k*.64,3,k%2?'#ce443c':cream)
  B(0,0,18,6,6,.7,ink);B(0,0,18.7,3.5,3.5,3,'#ffdb6d')
  for(const a of [-1,1])for(const b of [-1,1])B(1.8*a,1.8*b,18.7,.3,.3,3,ink)
  B(0,0,21.7,5,5,.5,ink);B(0,0,22.2,3,3,1,'#bb3630');B(0,0,23.2,.4,.4,2,ink)
 // (the five-box seaStack that used to be here was CUT to city/models-landform.js, which is asked
 //  before this file is. Its per-frame surf ring is still in life() below - a chunk mesh cannot
 //  animate. Do not write the stack itself back in here: two claims on one name means one of them
 //  silently never draws, and tools/typenames.mjs is the only thing that would catch it.)
 }else return false
 return true
}
export function life(s,g,b,G,d){
 if(b.j>=66)return frontier.life(s,g,b,G,d)
 if(b.j>=42)return mesa.life(s,g,b,G,d)
 if(d<145&&s.count<3760)alder.life(s,g,b,G)
 if(d>122||s.count>3900)return
 const t=s.sky.reduce?0:g.t,seed=g.seed
 if(b.j>=21&&b.j<=24&&b.i===-1){
  for(let k=0;k<16;k++){
   const y=b.y+3*k-(t*2%3)
   if(y<1025||y>1194)continue
   const x=-25-4*ease((1196-y)/48)-3*Math.sin((y-1196)/15)+1.35*Math.sin(k*3)
   s.box(x,y,G(seed,x,y)+.13,.72,.24,.12,0xb3e8ed)
  }
 }
 if(b.i===-1&&b.j===24){
  // Cascade from the granite shelf into the pool. Match the actual mesh on both banks.
  for(let j=-2;j<=2;j++){
   const y=1196+j*1.2
   for(let k=0;k<13;k++){
    const x=-40+k*1.4,a=G(seed,x,y),z=G(seed,x+1.4,y)
    s.box(x+.7,y,(a+z)/2+.22,1.52,1.3,Math.abs(z-a)+.64,(k+j)%3?0x65c8d6:0xb9eced)
    const f=(t*2.4+k*.31+j+3)%1
    s.box(x+1.24,y,a+(z-a)*f+.64,.55,1.12,.62,0xeaffff)
   }
   for(let i=0;i<5;i++){
    const f=(t*1.14+i*.21)%1
    s.box(-23+f*4,y,10+Math.sin(f*Math.PI)*1.6,.52,.66,.63,0xc4f5ee,f*3)
   }
  }
 }
 for(const o of b.items){
  if(o.type==='millWheel'){
   const z=G(seed,o.x,o.y)+2.83
   for(let k=0;k<20;k++){
    const a=t*.5+k*Math.PI/10
    s.box(o.x,o.y+Math.sin(a)*3,z+Math.cos(a)*3,2.45,.86,.86,0x754738)
    if(k%4===0)for(let l=1;l<5;l++)s.box(o.x,o.y+Math.sin(a)*l*.59,z+Math.cos(a)*l*.59,.4,.58,.58,0x513533)
   }
  }
  if(o.type==='northShop'&&d<70){
   s.person(g,o.x-o.side*7,o.y+3*Math.sin(t*.4+o.style),t*.15,o.style+4,.68,1)
   if(!o.port)for(let i=0;i<4;i++){
    const f=(t*.35+i*.25)%1
    s.box(o.x+2+f*2,o.y+3,G(seed,o.x,o.y)+8.6+f*4,.48+f,.5+f,.5+f,0xbeb6a2,f)
   }
  }
  if(o.type==='beaconHouse')for(const side of [-1,1])
   s.box(o.x+2*Math.sin(t)*side,o.y+2*Math.cos(t)*side,G(seed,o.x,o.y)+20,1,1,1.4,0xfff4b2,t)
  if(o.type==='seaStack'&&d<90)for(let i=0;i<6;i++){
   const a=i*1.047,r=6+.6*Math.sin(t*2+i)
   s.box(o.x+r*Math.sin(a),o.y+r*Math.cos(a),.25,3,.54,.32,0xbbe8de,-a)
  }
 }
}

// Long spans have one owner and two absolute ground samples. Wires do
// not jump when the next chunk loads, even along a grade.
export function roadside(m,b,G){
 if(!b.north)return
 const seed=b.pass
 for(const [lo,hi,step,side] of [[1037,1137,25,1],[1790,1880,30,-1],[4112,4262,30,-1]]){
  if(b.y+48<=lo||b.y>hi)continue
  for(let y=lo;y<=hi;y+=step){
   const x=line(seed,y)+side*9.45
   if(x<b.x||x>=b.x+48||y<b.y||y>=b.y+48)continue
   m.ox=x;m.oy=y;m.oz=G(seed,x,y);m.pose(0)
   m.box(0,0,-.3,.24,.24,8.65,'#73402a')
   m.box(0,0,7.85,2.88,.23,.21,'#714135')
   m.box(0,0,1,.26,.26,.37,'#f4b134')
   if(y===lo+step)m.box(side*.47,0,5.85,.7,.72,1.2,'#88959f')
   for(const a of [-1,0,1]){
    m.box(a,0,8,.16,.17,.4,'#d9e6d8')
    if(y===hi)continue
    const dx=line(seed,y+step)-line(seed,y),dz=G(seed,x+dx,y+step)-m.oz
    const z=f=>8.36+dz*f-(4.4+a*.22)*f*(1-f)
    for(let j=0;j<9;j++){
     const u=j/9,v=(j+1)/9
     m.line('#302d39',.065,a+dx*u,step*u,z(u),a+dx*v,step*v,z(v))
    }
   }
  }
 }
 if(b.i< -1||b.i>0)return
 for(let y=b.y+3;y<b.y+48;y+=6){
  if(y<884||y>5450||y>=4492&&y<=4980)continue
  const x=line(seed,y)
  if(x<b.x||x>=b.x+48)continue
  m.ox=x;m.oy=y;m.oz=G(seed,x,y);m.pose(0)
  m.box(0,0,.028,.18,.24,.045,'#fff2ab')
 }
}
