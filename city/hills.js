import {ROAD_EDGE} from './roadwidth.js'
// West of the tram district. Survey coordinates are shared by the pavement,
// minimap, tyre contact, bridge, traffic and the optional scenic route.
import {mix} from './region.js'
export const atLip=(x,y)=>Math.abs(y)<ROAD_EDGE&&Math.abs(Math.abs(x+480)-36)<1.5
export const inside=(i,j)=>i>=-13&&i< -8&&j>=-4&&j<3
export const name=(i,j)=>j===-2||j===-3?'Ribbon Street':i===-11||i===-10?'Crown Heights':'Pacific Steps'
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const edge=(x,y)=>Math.min(x+624,-384-x,y+192,144-y)
const crest=seed=>28+mix(seed,17,18)%4
export function bend(seed,x){
 if(x<=-624||x>=-384)return -96
 const phase=(x+624)/48,amp=14+mix(seed,47,1)%4
 return -96+(seed&1?-1:1)*amp*Math.sin(phase*Math.PI)*ease(Math.min(phase,5-phase))
}
export function relief(seed,x,y,h,base){
 const margin=edge(x,y)
 if(margin<=0)return h
 const X=Math.abs(x+504),Y=Math.abs(y)
 const high=crest(seed)
 // The west boundary can be at sea level or a dozen metres up.
 // Match the actual two ends and spread the climb over the whole block.
 //
 // A DECK IS LEVEL ACROSS ITS WIDTH AND THE GROUND IT LANDS ON HAS TO BE TOO.
 //
 // `toe` is read at the sample's OWN y, and that is what makes this block's east and west boundaries
 // seamless: at x = -384 the whole profile collapses to exactly base(seed,-384,y), so there is no step
 // along the line where the block hands back to the field. The price is that it carries the field's
 // CROSS slope at that boundary right along the block - 2% of crossfall before the macro landform,
 // 13.5% after it, measured at (-384,y) on seed 40 - and the avenue's bridge is surveyed on its CENTRE
 // LINE (level(X), below) and cannot follow a cross slope. Driving off the east abutment in the near
 // wheel track the deck stood 0.165 m above the ground beside it, and tools/hills.mjs read that 0.5 m
 // sample pair as 44.1% of grade against its 34% ceiling - 5 seeds in 64, every one of them at
 // x = -443.5, the abutment, and not one of them anywhere else.
 //
 // So the carriageway is benched ACROSS its width where the bridge lands, and only there: never along
 // it (GEOGRAPHY.md - benching both axes at a crossroads makes a level pad, and a level pad on a grade
 // is a step), and faded out in x well clear of both abutments so the block's own boundaries still
 // hand over at the field's own height, cross slope and all. This is the embankment under the ramp
 // that GEOGRAPHY.md's layers section says terrain owes a deck, given here because here is where this
 // deck's ground is decided. It also took the deck off the ground: `buried` went -0.157 m to 0.
 const flat=ease((60-Math.abs(x+480))/24)*ease((11-Math.abs(y))/4)
 const toe=base(seed,x< -504?-624:-384,y*(1-flat))
 // Round the crest over six terrain samples. A hard hinge here
 // launches cars just as they enter the bridge from the west.
 const run=(X<24?X*X/48:X-12)/108
 const rise=high+(toe-high)*run-.16*(Y<8?0:Y<28?(Y-8)**2/40:Y-18)*(1-run)
 const cut=ease((36-Math.abs(x+480))/26)*ease((84-Y)/64)
 const ridge=rise+(high-12-rise)*cut
 const wave=.11*Math.sin(x*.12+seed%17)+.069*Math.sin(y*.155+x*.047)*ease((Y-7)/14)
 const a=ease(Math.min(144-y,y+192)/128)
 return h+(ridge+wave*ease(margin/16)-h)*a
}
export function surface(seed,x,y){
 if(Math.abs(x+552)<3.6&&Math.abs(y)<48)return 'road'
 if(Math.abs(y-bend(seed,x))<5.6)return 'road'
 if(Math.abs(x-48*Math.round(x/48))<ROAD_EDGE||Math.abs(y+96)>24&&Math.abs(y-48*Math.round(y/48))<ROAD_EDGE)return 'road'
 if(Math.abs(x+504)<3&&y>48&&y<96)return 'stone'
 return 'grass'
}
export function block(seed,i,j,G){
 const x=i*48,y=j*48,id=i+','+j,items=[],lines=[],n=mix(seed,i,j)
 const b={x,y,i,j,id,items,hills:true,zone:name(i,j),pass:seed,map:'#9da778',radar:'#758360',key:'heights'+seed+'/'+id,over:{lines,rb:[],sig:id}}
 const add=(type,X,Y,w,l,h,mat,style=0,extra={})=>{
  if(X<x||X>=x+48||Y<y||Y>=y+48)return
  items.push({type,x:X,y:Y,w,l,h,mat,style,block:!!mat,owner:id,id:id+'/h'+items.length,...extra})
 }
 for(const u of [0,48]){
  lines.push({w:2*ROAD_EDGE,pts:[[u,0],[u,48]]})
  if(y+u!==-96)lines.push({w:2*ROAD_EDGE,pts:[[0,u],[48,u]],bridge:y+u===0&&(i===-11||i===-10)})
 }
 if(i===-12&&(j===0||j===-1))lines.push({w:7.2,pts:[[24,0],[24,48]],mews:true})
 if(j===-2||j===-3){
  const pts=Array.from({length:33},(_,k)=>[k*2-8,bend(seed,x+k*2-8)-y])
  lines.push({w:11.2,pts,ribbon:true})
 }
 // The avenue carries over the cut, keeping both roads connected. Compute
 // both ends from the same terrain samples regardless of streaming order.
 if((i===-11||i===-10)&&(j===0||j===-1)){
  const west=G(seed,-516,0),east=G(seed,-444,0)
  const level=X=>{
   const f=(X+516)/72
   return west+(east-west)*f+2.65*Math.sin(Math.PI*f)
  }
  for(let X=-513;X<-444;X+=6){
   const g=G(seed,X,0),top=level(X)
   add('span',X,0,6,2*ROAD_EDGE,top-g,null,0,{ax:'x',g,start:-516,end:-444,a0:level(X-3),a1:level(X+3),hill:true})
   for(const d of [-1,1]){
    const Y=d*6.53,r=top-G(seed,X,Y)
    add('guard',X,Y,6,.34,r+1,'stone',0,{top:r,z0:Math.max(0,r-.78),hill:true,g:top-r,slope:(level(X+3)-level(X-3))/6})
   }
  }
  for(const X of [-490,-470])add('pier',X,0,1.65,12,level(X)-G(seed,X,0)-1.28,'stone',0,{ax:'x',g:G(seed,X,0),hill:true})
 }
 if(j===-2||j===-3){
  const side=j===-2?1:-1
  for(let k=0;k<3;k++){
   const X=x+12+12*k,Y=bend(seed,X)
   for(const d of [-1,1])add('hillPot',X,Y+d*8.8,.95,.95,1.3,'wood',(n+k)%4)
  }
  const X=x+24
  const wide=side*(bend(seed,X)+96)<0
  if(wide){
   add('villa',X,y+24,20,13,8,'stone',n%5)
   for(const d of [-1,1])add('palm',X+d*13,y+22,1,1,10+n%6,'wood',n%5)
  }else{
   for(const d of [-1,1])add('oak',X+d*9,y+(side>0?34:14),1,1,6+n%5,'wood',n%5)
  }
 }else if(i===-12&&(j===0||j===-1)){
  // A side street narrow enough to lose a convoy. Its sight line
  // stays open under two strings of lanterns.
  for(const d of [-1,1]){
   add('terrace',x+24+d*10,y+23,9,14,11,'stone',(n+2*d+7)%7,{row:2})
   add('cypressHill',x+24+d*12,y+36,1,1,9,'wood',1)
   add('hillPot',x+24+d*5,y+11,.95,.95,1,'wood',1)
  }
 }else if(i===-9&&(j===0||j===-1||j===1)){
  add('palace',x+25,y+25,18,18,24+n%14,'stone',n%4)
  for(const d of [-1,1])add('palm',x+25+d*12,y+12,1,1,10+n%5,'wood',1)
  if(!j)add('directory',x+12,y+10,1,1,4,null,0,{label:'THE HILLS'})
 }else if(i===-11&&j===1){
  // A walkable central stair, opening onto a pocket park.
  for(const d of [-1,1])for(let k=0;k<3;k++){
   add('cypressHill',x+24+d*10,y+12+12*k,1.2,1.2,9+k,'wood',k)
  }
 }else if(i===-11&&j===0){
  add('directory',x+34,y+13,1,1,4,null,0,{label:'CROWN POINT'})
  for(const d of [-1,1]){
   add('viewer',x+24+d*6,y+32,.8,.8,1.7,'metal')
   add('palm',x+24+d*13,y+27,1,1,11,'wood',1)
  }
 }else if((i===-10||i===-11)&&j===-1){
  add('villa',x+24,y+22,20,14,9,'stone',n%5)
  add('palm',x+11,y+30,1,1,12,'wood',n%5)
 }else{
  const row=(n>>>7)%3
  for(let k=0;k<3;k++){
   const X=x+13+k*11,Y=y+24+((n>>k)&3)-1
   add('terrace',X,Y,9,14,8+((n>>k)&1)*3,'stone',(n+k*2)%7,{row})
   add('hillPot',X+3,y+12,1,1,1.1,'wood',(k+n)%4)
  }
  if(n%3)add('cypressHill',x+11,y+36,1,1,8+n%5,'wood',1)
 }
 outcrops(seed,i,j,x,y,items,add)
 return b
}

// THE ROCK IN THE HILLSIDE (city/models-n-rock.js - ten new rock formations, named in the "nature"
// category of city/catalogue.js). This district is a hill steep enough to need a viaduct across its
// cut and four flights of steps to get up it, and until now the only thing on it was houses, palms
// and pot plants. These are the bones of it showing through: the strips north and south of each
// block's terraces, which is where a hillside's bare rock actually is.
//
// THEY GO IN FROM AN INDEX THAT MOVES WITH THE CHUNK, not from a draw per rock, and that is the one
// thing RENOVATION.md is emphatic about in its section on thin placement. Ten kinds drawn
// independently per slot gives a chunk several of the same kind and leaves whole kinds systematically
// absent from any sample of chunks - which is how a woodland ford went into the game, into the
// catalogue, and outside every instrument with every check green. tools/connected.mjs,
// tools/modelsplit.mjs and tools/modelcards.mjs all sweep for ONE PLACED EXAMPLE of each type and
// SKIP a type they cannot find, so a kind that misses the sample is a kind nothing measures. Stepping
// four consecutive kinds from (i*3 + j*7) mod 10 puts all ten inside the six blocks of this district
// that connected.mjs and modelsplit.mjs actually visit (i = -12 and -10, j = -4, 0 and 2 - they walk
// every SECOND chunk), which was checked by counting them in that exact sweep rather than assumed.
//
// NOT IN THE RIBBON STREET ROWS. j = -2 and -3 carry the bend, and tools/hills.mjs asserts across all
// 64 seeds that no blocking item comes within 5.59 m of it. The bend wanders fourteen to seventeen
// metres either side of y = -96 depending on the seed, which is most of the width of those two rows,
// so the rock stays out of them altogether rather than being kept clear of a moving line by hand.
const ROCKS=[
 ['tor',4.2,3.6,4.4],['balanceRock',3.4,3.2,4],['dolmen',3.6,3.2,2.7],['screeFan',6,6,2],
 ['cliffFace',8,3,5.2],['slotMouth',4.6,4,4],['limePavement',6.2,5,1.3],['rockShelter',4.8,3.4,3],
 ['erraticTrain',8,2.4,2.3],['tiltedBeds',5.4,4,4],
]
// the four standings, clear of the carriageways (a road runs 6.6 m either side of every block edge)
// and clear in y of the terrace steps city/hills.js masonry() draws at the ends of every house
const STAND=[[12,37],[34,37],[12,10.5],[34,10.5]]
// across the strip, then along it: the lift is always INWARD, toward the middle of the block, because
// outward is the carriageway
const SLIDES=[[0,0],[-4.5,0],[4.5,0],[-9,0],[9,0],[0,3.5],[-6,3.5],[6,3.5],[0,6.5],[-9,6.5],[9,6.5]]
// A ROCK STANDS ON GRASS, and it is asked rather than worked out. Every carriageway in this district
// is already described by surface() - the block edges, the Ribbon Street bend, the mews lane down the
// middle of Crown Heights and the stone treads of the Pacific Steps - so the footprint is sampled
// against that one function instead of against a list of numbers copied out of it.
//
// This is not a tidiness rule. The first version kept clear of the block edges by arithmetic and
// nothing else, and the jitter on a standing put an eight-metre cliff face straight across the mews:
// surface() does not call that lane a road, so the geometric half of tools/hills.mjs passed with an
// empty `bad` list, and the DRIVING half - which actually runs a car up it - stopped dead against the
// rock. "Checks that read data pass on a world that is wrong"; the one that drove it did not.
const onGrass=(seed,X,Y,w,l)=>{
 for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)
  if(surface(seed,X+u*(w/2+1),Y+v*(l/2+1))!=='grass')return false
 return true
}
function outcrops(seed,i,j,x,y,items,add){
 if(j===-2||j===-3)return
 const base=((i*3+j*7)%10+10)%10
 const taken=[]
 for(let k=0;k<4;k++){
  const [type,w,l,h]=ROCKS[(base+k)%10]
  const q=mix(seed^0x5b0c,i*7+k,j*11+k)
  // A ROCK GOES WHERE THERE IS ROOM FOR IT, and whether there is depends on which of this file's
  // seven block layouts came up - a palace fills the middle of three blocks, a villa is 20 m across,
  // and a terrace row puts a nine-metre house every eleven metres with a cypress and a pot between
  // them. So every standing is tried, starting at this rock's own, and nudged along the strip, and
  // the rock is given up on rather than driven through a wall.
  //
  // IT IS TRIED IN ALL FOUR STANDINGS AND NOT ONLY ITS OWN, and that is not tidiness. With one
  // standing each, the four widest of the ten - a 6 m fan, an 8 m cliff, an 8 m boulder train, a 6 m
  // pavement - were the four that kept being refused, so they were placed 1, 4, 4 and 3 times across
  // the whole district against the eight to eleven of the small ones, and on three seeds in four one
  // of them missed the six blocks that tools/connected.mjs and tools/modelsplit.mjs sample. A model
  // too thinly placed is a model no check ever measures (RENOVATION.md), and a model that is only
  // ever refused is thinly placed by arithmetic rather than by choice.
  let X=0,Y=0,ok=false
  for(let t=0;t<4&&!ok;t++){
   const sl=(k+t)%4
   if(taken.includes(sl))continue
   for(const [slide,lift] of SLIDES){
    // kept 10 m in from each side so the rock can never reach the two central flights of steps
    // masonry() builds at x = -480 +- 8.6, which are walked up and are not items anybody can test for.
    // That clamp is also why the standing is slid ALONG the strip as well as across it: with the
    // clamp in and no lift, the pocket park block - six cypresses in two rows at exactly the two
    // standings' own x - refused all four rocks and came out bare.
    X=Math.max(x+10+w/2,Math.min(x+38-w/2,x+STAND[sl][0]+slide+((q>>>3)%5)-2))
    Y=y+STAND[sl][1]+lift*(STAND[sl][1]>24?-1:1)+(((q>>>7)%5)-2)*.6
    if(Y-l/2<y+7.2||Y+l/2>y+40.8)continue
    if(items.some(o=>Math.abs(o.x-X)<(o.w+w)/2+1&&Math.abs(o.y-Y)<(o.l+l)/2+1))continue
    if(!onGrass(seed,X,Y,w,l))continue
    ok=true;taken.push(sl);break
   }
  }
  if(!ok)continue
  add(type,X,Y,w,l,h,'stone',q%6)
 }
}
export function paint(c,b){
 const {x,y,pass:seed}=b
 // On the minimap the full avenue is visible. On the ground the
 // asphalt stops at the abutments and the deck supplies its own paint.
 const roads=b.over.lines.map(l=>{
  if(!l.bridge)return l
  const v=-y
  return {...l,pts:b.i===-11?[[0,v],[14,v]]:[[34,v],[48,v]]}
 })
 c.fillStyle='#7e9958';c.fillRect(0,0,48,48)
 c.fillStyle='#c2b49a'
 if(b.i===-11&&b.j===1)c.fillRect(21,0,6,48)
 if(b.i===-11&&b.j===0)c.fillRect(7,6,34,33)
 for(const o of b.items)if(o.type==='terrace'||o.type==='villa'){
  c.fillRect(o.x-x-2,0,4,o.y-y)
  c.fillRect(o.x-x-2,o.y-y,4,48-o.y+y)
 }
 c.lineJoin='round'
 for(const {pts,w,ribbon,mews} of roads){
  c.beginPath()
  for(const p of pts)c.lineTo(...p)
  for(const [width,col] of [[w+3.3,'#c7c1b6'],[w+.4,'#f0e2c3'],[w,ribbon?'#a44f38':'#525364'],[w-1,'#fff3dc'],[w-1.32,mews?'#807567':ribbon?'#b6664d':'#525364']]){
   c.strokeStyle=col;c.lineWidth=width;c.stroke()
  }
 }
 for(const {pts,ribbon,mews} of roads){
  if(mews)continue
  c.beginPath();for(const p of pts)c.lineTo(...p)
  c.strokeStyle=ribbon?'#f4c596':'#ffce69';c.lineWidth=.23;c.stroke()
 }
 for(let i=0;i<48;i++){
  const n=mix(seed,x+i,y)
  c.fillStyle='#31282e25';c.fillRect(n%48,i,1+n%4,.13)
 }
}

export function traffic(seed,a){
 if(a.x<=-624||a.x>=-384||a.y>144||a.y< -192)return
 const dx=Math.sin(a.a),dy=Math.cos(a.a),east=Math.abs(dx)>.69
 let lane=a.hillLane
 if(!lane){
  if(east&&Math.abs(a.y-bend(seed,a.x))<6)lane='ribbon'
  else if(east&&Math.abs(a.y)<6&&Math.abs(a.x+480)<44)lane='viaduct'
  else if(!east&&Math.abs(a.x+480)<6&&Math.abs(a.y)<31)lane='cut'
  else return
  a.hillLane=lane;a.hillDir=Math.sign(lane==='cut'?dy:dx)
 }
 const dir=a.hillDir
 a.state='Cruising';a.pass=null
 if(lane==='cut'){
  if(Math.abs(a.y)>32)return
  return {x:-480+dir*2.7,y:a.y+dir*9,speed:14}
 }
 if(lane==='viaduct'){
  if(Math.abs(a.x+480)>45)return
  return {x:a.x+dir*9,y:-dir*2.7,speed:15}
 }
 const x=a.x+dir*6
 return {x,y:bend(seed,x)-dir*2.46,speed:9}
}
export function route(seed){
 return [['West gate',-384,0],['Crown Viaduct',-480,0],['Terrace Row',-576,0],
  ['Ribbon Street',-576,-96],['Rose bend',-504,bend(seed,-504)],['Palm bend',-432,-96],
  ['Market turn',-432,-48],['Lower avenue',-480,-48],['Under the viaduct',-480,0],
  ['Crown Point',-480,48],['Pacific Steps',-384,48]].map(([name,x,y],i)=>({
   id:'hills'+i,name,x,y,radius:12,z:i===1?1:0,low:i===8,ribbon:i===4||i===5
  }))
}
export function guide(seed,a,stop){
 const pts=[[a.x,a.y]],dir=Math.sign(stop.x-a.x)
 if(stop.ribbon)for(let x=a.x+dir*2;dir*(stop.x-x)>1;x+=dir*2)pts.push([x,bend(seed,x)])
 pts.push([stop.x,stop.y])
 return pts
}

const cream='#fff0cd',ink='#28374a',brick='#9d4c38'
const paintwork=['#c15e47','#4c9292','#eda947','#758db0','#8ea564','#c7847b','#c29a73']
export function prop(m,o){
 const B=m.box.bind(m),s=o.style,h=o.h
 switch(o.type){
 case 'guard':{
  if(!o.hill)return false
  // Follow the slope of each span continuously across segment seams.
  const z=o.top,d=3*o.slope
  for(const y of [-.17,.17]){
   for(const [lo,hi,color] of [[-.76,.3,'#b59b81'],[.3,.86,'#324759'],[.86,1,'#ebbf6a']])
    m.poly(color,-3,y,z-d+lo,3,y,z+d+lo,3,y,z+d+hi,-3,y,z-d+hi)
  }
  m.poly(cream,-3,-.17,z-d+1,3,-.17,z+d+1,3,.17,z+d+1,-3,.17,z-d+1)
  B(0,0,z+.94,.31,.41,.25,'#ffe198')
  break
 }
 case 'palace':{
  const stone=['#d6ae83','#f3deaf','#9da8b5','#be8665'][s]
  B(0,0,-1,18,18,h+1,stone)
  for(let k=0;k<4;k++){
   m.pose(k*Math.PI/2)
   B(0,-9.11,0,7,.32,4.4,ink)
   B(0,-9.76,3.86,9,2.4,.53,'#295a5c')
   for(let j=-2;j<=2;j++){
    const x=j*3.4
    B(x,-9.05,5,2.22,.2,h-6,'#42566a')
    for(let z=5.7;z<h-1;z+=3.2){
     B(x,-9.24,z,2.4,.24,.56,stone)
     if((Math.round(z)+s+j)%5===0)B(x,-9.26,z+.63,1.84,.11,1.6,'#ffcd76')
    }
   }
  }
  m.pose(0)
  B(0,0,h,19,19,.6,cream)
  B(0,0,h+.6,14,14,3.7,stone);B(0,0,h+4.3,14.5,14.5,.45,cream)
  if(s%2)B(0,0,h+4.75,8,8,3,'#2e635f')
  else for(let j=0;j<5;j++)B(0,0,h+4.75+j*.6,12-j*2,12-j*2,.61,brick)
  B(0,0,h+7.75,3,3,2.2,cream)
  B(0,0,h+9.95,.34,.34,5,ink)
  break
 }
 case 'terrace':{
  const wall=paintwork[s],trim=o.row===1?'#ffdf9f':cream
  B(0,0,-.24,9,14,h+.24,wall)
  B(0,0,0,9.22,14.32,.55,'#786c65')
  for(const d of [-1,1]){
   B(1.32,d*7.08,.21,4.82,.25,2.68,ink)
   for(let j=0;j<6;j++)B(1.32,d*7.24,.27+j*.42,4.52,.12,.36,'#597280')
   B(-2.64,d*7.17,.25,1.63,.35,2.79,trim)
   B(-2.64,d*7.4,.25,1.35,.18,2.51,'#3a5256')
   B(-2.64,d*7.52,1.62,.98,.11,.79,'#edb968')
   for(let z=3.41;z<h-2;z+=3){
    B(0,d*7.35,z,8.9,1.08,.24,trim)
    for(const k of [-1,1]){
     B(k*2.08,d*7.43,z+.24,3.3,1,2.33,wall)
     for(let j=-1;j<=1;j++){
      B(k*2.08+j*.93,d*7.99,z+.52,.91,.16,1.81,trim)
      B(k*2.08+j*.93,d*8.1,z+.6,.71,.1,1.62,(s+j)%4?'#38526b':'#ffcf84')
     }
     B(k*4.56,d*3.4,z+.51,.16,3.2,1.83,'#365467')
     B(k*4.7,d*3.4,z+.44,.37,3.55,.16,trim)
    }
   }
  }
  B(0,0,h-.54,9.6,16.5,.47,trim)
  for(let j=0;j<6;j++)B(0,0,h+j*.48,9.5-j*1.52,16,.53,o.row===2?brick:ink)
  B(2.4,3,h,1.17,1.3,3.27,brick)
  break
 }
 case 'villa':
  B(0,0,-.47,20,13,4.15,cream)
  B(0,0,3.68,21,14,.53,ink)
  B(-2,0,4.21,15.5,12,3.51,'#c8aa8b')
  for(const d of [-1,1]){
   for(let k=-2;k<=2;k++){
    B(k*3.65,d*6.54,.49,3.43,.19,2.76,'#314a5a')
    B(k*3-2,d*6.05,4.52,2.78,.27,2.93,'#40667c')
   }
   B(-2,d*7,4.21,16,2,.19,cream)
   B(-2,d*7.9,5.34,16,.13,.12,ink)
   for(let j=0;j<9;j++)B(-10+j*2,d*7.9,4.4,.11,.13,.98,ink)
   B(d*10,0,.71,.25,10,2.55,'#416075')
  }
  B(-2,0,7.72,17,13,.53,cream)
  for(let j=0;j<6;j++)B(7,j*1.4-3.5,6.82,5.6,.27,.23,'#84472c')
  for(const d of [-1,1])B(9.42,d*3.5,4,.22,.22,3,ink)
  break
 // ('hillPot' is in city/models-shore.js now: a saucer, a stepped pot with a belly, a bead course,
 //  a rim and its lip, four painted tiles, soil with a mulch ring, five leaf clumps, six blooms at
 //  hashed heights, two trailing vines and a label stake. It was CUT, not copied, and that mattered
 //  more here than anywhere else in the renovation: models.js prop() asks THIS function first, so a
 //  case left in this switch would have won and every line in models-shore.js would have been dead.)
 // ('cypressHill' is in city/models-trees2.js now - seven foliage tiers, three sprigs out of the
 //  silhouette, a dead spur, cones and needle litter. It was CUT for exactly the same reason, and
 //  the item only reaches the new file because the switch below falls through to
 //  `default: return false`. Do not put a cypress back in here - it would not move the model, it
 //  would kill the one in models-trees2.js.)
 default:return false
 }
 return true
}

// Terraced masonry and steps are drawn against sampled terrain. The
// continuous floor beneath each tread keeps cars and walkers stable.
export function masonry(m,b,G){
 const seed=b.pass
 const place=(x,y)=>{m.ox=x;m.oy=y;m.oz=G(seed,x,y);m.pose(0)}
 if((b.i===-10||b.i===-11)&&(b.j===0||b.j===-1)){
  const side=b.i===-11?-1:1
  for(let k=0;k<7;k++){
   place(-480+side*8.6,b.j===0?2+k*4:-2-k*4)
   m.box(0,0,-.45,.66,4,1.28,'#a58970')
   m.box(0,0,.83,.82,4,.16,cream)
   if(k>1){
    m.box(0,0,1,.65,3.76,.72,'#386746')
    for(let j=-1;j<=1;j++)m.box(0,j,1.7,.6,.64,.29,j?'#fa8b52':'#fa5279')
   }
  }
 }
 if(b.i===-12&&(b.j===0||b.j===-1)){
  place(-552,b.y+23)
  const z=u=>6+.044*u*u
  for(let u=-6;u<6;u++){
   m.line(ink,.066,u,0,z(u),u+1,0,z(u+1))
   m.box(u,0,z(u)-.51,.34,.36,.53,u%2?'#ffd16a':'#fa6a45')
  }
 }
 if(b.i===-11&&b.j===1)for(let k=0;k<45;k++){
  place(-504,55+k*.76)
  m.box(0,0,-.4,5.4,.78,.49,k%2?'#d1b997':'#e4ccac')
  for(const d of [-1,1]){
   m.box(d*2.75,0,-.4,.4,.78,.83,brick)
   m.box(d*2.75,0,.4,.52,.78,.13,cream)
   if(k%9===0)m.box(d*2.75,0,.45,.6,.6,1.2,ink)
  }
 }
 for(const o of b.items)if(o.type==='terrace'||o.type==='villa'){
  const w=o.w/2,l=o.l/2
  const top=Math.max(...[-1,1].flatMap(a=>[-1,1].map(d=>G(seed,o.x+a*w,o.y+d*l))))
  for(const d of [-1,1]){
   place(o.x,o.y+d*(l+.32))
   const rise=top-m.oz
   if(rise<.32)continue
   for(let k=0;k<4;k++)m.box(0,0,rise*k/4-.47,w*2+.54,.62,rise/4+.46,k%2?'#b18d71':'#c7a580')
   m.box(0,0,rise-.12,w*2+.72,.81,.18,cream)
  }
 }
}
