import {windowGoods,openAt} from './shops.js'
import {logical,project} from './alignment.js'
import {mix,tutorial} from './region.js'
import {bldg,biomeAt} from './world.js'
import {ground as groundAt} from './terrain.js'

// SQ is the projection's worst local squeeze, measured rather than guessed: over a 61 x 61 chunk sweep of
// seed 413, stepping 2 m at 2 m intervals across every block, the shortest a 2 m nominal step ever becomes
// once alignment.js has projected it is 1.522 m - 0.761 of itself. A clearance two pieces really need is
// therefore asked for 1/0.761 = 1.32 times over while the chunk is still square. (1.35 for the rounding.)
const SQ=1.35

// Reuse empty building pads only after the road builder has cleared its right of way.
// Preserve every unrelated item's id so saved world changes still apply.
export function civicPlan(seed,b){
 if(b.rural||b.coast||b.lake||b.bw||b.landmark||b.site||b.hw||b.hw2||b.over||tutorial(b.i,b.j))return
 // WHICH LOT, NOT WHAT IS NEARBY. The vacant lot's four pieces (city/world.js: a broken shop window, a
 // dumpster and two crates) carry the plot they stand on, and the court is laid out ON THAT PLOT. Both
 // halves of that used to be a number instead: the lot was recognised by counting the solid items inside
 // a 6 m by 5 m box around a point 4 m behind the pane, and the court was centred on that point. A box
 // of numbers is only a lot while the lot is the 8.47 m square a 13.2 m carriageway leaves. At 19.8 m the
 // plot is 5.17 m, the court's own garden beds reached 4.14 m out of it into the building behind, and -
 // worse - the street tree in the verge fell inside the 6 x 5 box, so the count came to five instead of
 // four and NOT ONE COURT IN THE WORLD WAS BUILT. tools/civic.mjs read 0 of the 4 kinds, and
 // tools/catalogue.mjs named six models the world never places: basin, gardenBed, parasol, planterRow,
 // playset, roseArch - every one of them a court fitting.
 const pad=b.items.find(o=>o.type==='glass'&&o.lot&&Math.abs(o.x-b.x-24)>bldg().step/2-1)
 if(!pad)return
 const existing=b.items.filter(o=>o.lot===pad.lot)
 if(existing.length!==4||existing.some(o=>!['glass','crate','dumpster'].includes(o.type)))return
 // the middle of the plot, which is where a courtyard built on a plot goes
 const n=mix(seed,b.i,b.j)
 const kind=b.zone==='Freight yards'?'parking':['square','playground','parking','patio'][n%4]
 const keep=b.items.filter(o=>!existing.includes(o)&&o.block&&!o.gone)
 // A PARKED CAR IS THE CAR, NOT THE MARKER. A 'vehicle' is a 1 x 1 spot that city/game.js parks a real
 // car on, so the ground it takes is the car's: 5.4 by 6 m, which is the size tools/civic.mjs measures
 // it at and the reason the first version of this guard let a kerbside crate stand 3.67 m from a court's
 // own parked car and call it clear.
 const half=o=>o.type==='vehicle'?[2.7,3]:[o.w/2,o.l/2]
 // THE CLEARANCE IS MEASURED WHERE THE CHUNK IS DRAWN, so it does not need a safety factor on top: both
 // frames are checked below with the real box separation and 6 cm of slack. (SQ is still used for the
 // court's own internal spacing, where the pieces are laid out before the projection is known and the
 // check reads them after it.) The first version put SQ on this test as well and refused every parking
 // court in the world over 13 cm, because 1.35 x a parked car's 2.7 m half width is 4.05 m and the
 // street tree in the verge stands 3.885 m from the middle of the plot - it would have failed
 // tools/civic.mjs's fourth kind to insure against a squeeze it could already see had not happened.
 const apart=(o,v2)=>{const [hw,hl]=half(o)
  return Math.abs(o.x-v2.x)>=hw+v2.w/2+.06||Math.abs(o.y-v2.y)>=hl+v2.l/2+.06}
 // THE COURT LOOKS FOR ROOM ON ITS OWN PLOT INSTEAD OF TAKING THE MIDDLE AND HOPING. The middle of the
 // plot is where it wants to be and where it goes whenever it fits; the alternatives are a step and a
 // bit either way ALONG the plot's depth, so a court that the kerbside crate in the gap would have
 // stood in slides off it rather than not being built. Without this the parking court - whose car
 // claims 5.4 by 6 m - was the one kind of the four that never fitted anywhere, so the world had
 // three kinds instead of four.
 for(const dv of [0,-1.4,1.4,-2.4,2.4]){
  const x=b.x+pad.lotU,y=b.y+pad.lotV+dv
  const laid=[]
  const add=(type,u,v,w,l,h,mat,extra={})=>laid.push({x:x+u,y:y+v,type,w,l,h,mat,block:!!mat,style:n%4,owner:b.id,id:b.id+'/court',...extra})
  // how deep the thing in the middle is, which is what sets how far back everything behind it stands
  let mid=0
  if(kind==='parking'){
   add('vehicle',0,0,1,1,0,null,{model:n%3?'sedan':'van',dir:y-b.y>24?0:Math.PI})
  }else if(kind==='square'){add('basin',0,0,3.2,3.2,1,'stone');mid=3.2}
  else if(kind==='playground'){add('playset',0,0,4,2.7,2.8,'metal');mid=2.7}
  // the two sunshades stay on the plot: half the plot less their own half width, or the 2.65 m they have
  // always stood at, whichever is the nearer in - the same clamp the garden beds' width takes below
  else{for(const k of [-1,1])add('parasol',k*Math.min(2.65,bldg().room/2-.75),0,1.5,1.5,2.45,'wood');mid=1.5}
  if(kind!=='parking'){
   // HOW DEEP THE COURT IS, OFF WHAT IT HOLDS. The arch stood at 0.68 of a literal 4.14 and the beds at
   // the 4.14 - the back of the 8.47 m plot a 13.2 m carriageway leaves, and nothing but that plot held
   // them off the basin in the middle of it. On the 5.17 m plot of a 19.8 m carriageway the same numbers
   // put the beds 1.55 m through the back wall of the building behind. Measured off the pieces instead:
   // the arch clears the centrepiece, the beds clear the arch, and the pots clear the centrepiece the
   // other way, so the court is as deep as its own furniture needs and no deeper, at any width. (It is
   // a 7.4 m court now where it was a 9.1 m one, because the plot it stands on is 3.3 m smaller.)
   const archY=SQ*(mid/2+.5)+.1, back=archY+SQ*(.42+.5)+.12, side=y-b.y<24?1:-1
   const v=side*back
   const bedW=Math.min(3.5,bldg().room/2-1.25), spread=bedW/2+1.35
   for(const k of [-1,1])add('gardenBed',k*spread,v,bedW,.84,.9,'wood')
   // The way in between the two beds, and the caretaker's pots along the other side. Both drawn in
   // city/models-garden.js with the beds; the arch is 2.42 m so you walk under it (a door is 2.1 m).
   // The arch stands SHORT of the bed line rather than level with it, and short by the measured squeeze
   // above: level, it cleared the beds by 25 cm on paper and failed tools/civic.mjs, because a court is
   // projected onto the street lattice after it is laid out (city/alignment.js).
   add('roseArch',0,side*archY,2.2,1,2.42,'wood')
   add('planterRow',0,-side*(SQ*(mid/2+.36)+.1),3.2,.72,.95,'wood')
  }
  // AND IT ONLY GOES IN IF ALL OF IT FITS. Nothing here used to ask whether the ground the court is laid
  // on is free of everything else in the chunk - the lot test stood in for that, and stopped being able
  // to once the plot shrank. The court is built into a list first and committed only if every piece of
  // it clears every solid thing that is staying, in BOTH frames: a chunk is laid out square and then
  // projected onto the bent street lattice (alignment.js alignBlock), and tools/civic.mjs measures the
  // court where it is drawn, not where it was built. Half a court is worse than no court, so it is all
  // or nothing.
  let fits=true
  const against=laid.map(o=>({...o,w:half(o)[0]*2,l:half(o)[1]*2}))   // the car's own ground, not its marker
  for(const o of laid){
   const [ox,oy]=project(seed,o.x,o.y)
   for(const v2 of keep.concat(against.filter(q=>q.type!==o.type||q.x!==o.x||q.y!==o.y))){
    const [vx,vy]=project(seed,v2.x,v2.y)
    if(!apart(o,v2)||!apart({...o,x:ox,y:oy},{...v2,x:vx,y:vy})){fits=false;break}
   }
   if(!fits)break
  }
  if(!fits)continue
  b.items=b.items.filter(o=>!existing.includes(o))
  b.court={x,y,kind,n}
  b.key=(b.zone==='Freight yards'?'yard':'court')+'/'+kind+(x-b.x<24?'w':'e')+(y-b.y<24?'s':'n')
  for(const o of laid){o.id=b.id+'/court'+b.items.length;b.items.push(o)}
  return
 }
}

// Built once per streamed mesh, with the same foundation as the storefront.
export function display(m,o,accent){
 const {w,l,h,style:s}=o,B=m.box.bind(m),f=-l/2
 B(0,1.45,0,w,l-2.9,h,'#fff0d3')
 B(0,f+1.43,3.15,w,2.96,h-3.15,'#fff0d3')
 B(0,f+1.45,.31,w,2.92,.09,'#d1bca5')
 B(0,f+2.86,.4,w,.09,2.76,'#213244')
 for(const k of [-1,1]){
  B(k*(w/2-.13),f+1.45,.4,.26,2.9,2.8,'#fff0d3')
  B(k*1.1,f+1.45,.4,.12,2.9,2.8,'#29354a')
  const x=k*w*.29
  B(x,f+1.78,.42,w*.31,.85,.79,accent)
  B(x,f+1.78,1.21,w*.32,.95,.08,'#ffe1ad')
  B(x,f+1.6,3,.05,.05,.18,'#282d3d')
  B(x,f+1.6,2.78,.68,.61,.22,'#ffce71')
  if(o.shop){windowGoods(m,o,x,f);continue}
  const food=[0,4,5,8,10].includes(s)
  for(let j=-1;j<=1;j++){
   const a=x+j*.97
   if(food){
    B(a,f+.69,.38,.15,.15,.55,'#40495b')
    B(a,f+.69,.93,.55,.52,.12,accent)
    B(a,f+1.52,1.29,.27,.26,.23,'#fff8d4')
   }else{
    B(a,f+1.65,1.29,.68,.56,.4+((j+s)%3)*.2,['#ffbb53','#67dad4','#fa694d'][j+1])
    B(a,f+2.52,2.04,.92,.36,.13,'#bf9871')
    B(a,f+2.52,2.17,.63,.31,.41,accent)
   }
  }
 }
}
export function architecture(m,o,b){
 if(o.wreck||!['house','office','depot'].includes(o.type))return
 const B=m.box.bind(m),{w,l,h,style:s}=o,iron='#34404f',cream='#f7ebcd'
 if(o.type==='depot'){
  for(const k of [-1,1]){
   B(k*w*.36,l*.5+.22,.3,.42,.42,h-.5,'#bb5935')
   B(k*w*.36,l*.5+.22,.35,.48,.48,.66,'#ffbf37')
  }
  // the lintel over the shutter, and the shutter itself - both off `h` rather than off the 7.2 m
  // depot this was written against, so a shorter shed does not get a lintel through its own eaves
  const lint=Math.min(3.83,h-2.1)
  B(0,l*.5+.44,lint,w*.78,1,.22,iron)
  for(let i=0;i<6&&.3+i*.57<lint;i++)B(0,l*.5+.22,.3+i*.57,w*.69,.18,.48,'#71808b')
  return
 }
 if(o.type==='house'){
  B(0,-l/2-.66,3.37,6.7,1.47,.22,b.zone==='Old town'?'#a44333':iron)
  for(const k of [-1,1]){
   B(k*3,-l/2-1.18,.12,.23,.23,3.32,cream)
   B(k*3,-l/2-.32,1.15,1.9,.55,.35,'#a85137')
   B(k*3,-l/2-.41,1.49,1.75,.52,.26,'#63a358')
  }
  return
 }
 // ONE BALCONY PER STOREY THE BUILDING ACTUALLY HAS. Written as a flat two, an office short enough
 // to have one hangs its second balcony in the air above its own roof - the same shape of mistake as
 // the barn's hoist beam (RENOVATION.md), and offices are 11, 14.3 and 17.7 m tall today only
 // because nothing has yet placed a short one.
 for(let level=1;level<=2;level++){
  const z=level*3.34+.4
  if(z+1.9>h)break
  B(0,l/2+.67,z,w*.78,1.48,.17,iron)
  B(0,l/2+1.36,z+1.14,w*.78,.1,.1,cream)
  for(let j=-3;j<=3;j++)B(j*w*.127,l/2+1.36,z,.09,.1,1.19,iron)
  const x=(level===1?1:-1)*3
  B(x,l/2+.8,z+.17,1.62,.74,.48,'#b16342')
  B(x,l/2+.8,z+.64,1.57,.66,.42,'#64a349')
  if(s%2){
   for(let j=0;j<9;j++)B(-w/2-.73,(j-4)*.4,z+j*.37,1.18,.46,.12,iron)
   B(-w/2-.73,2,z+3.32,1.38,1.11,.16,iron)
  }
 }
 // The roof planters, kept ON the roof: at a flat x of +-4 with a length of 7 they hang half a
 // metre out over the parapet of an 8.47 m office, which is most of the offices in the world.
 const px=Math.min(4,w/2-1.05),pl=Math.min(7,l-1.4)
 for(const k of [-1,1]){
  B(k*px,0,h+.24,1.45,pl,.42,'#795c47')
  for(let i=-1;i<=1;i++)B(k*px,i*pl*.31,h+.65,1.42,pl*.29,.76+.4*((i+s+2)%2),i?'#478856':'#84af45')
 }
}
export function furnishing(m,o){
 const B=m.box.bind(m)
 // TWO OF THIS FUNCTION'S FURNISHINGS HAVE MOVED OUT, and both were CUT rather than copied, because
 // the category chain in city/models.js is asked BEFORE furnishing() - a copy left here would never
 // draw again, and renovating the copy would have lost the work with nothing to say so.
 //  'basin'     -> city/models-shore.js: a sunk foundation, the bowl wall, twelve coping stones, deep
 //                 water with a lighter shallow shelf, lily pads, pebbles, moss at the waterline, a
 //                 pedestal with a collar, an upper bowl with its own water, the jet, two steps.
 //  'gardenBed' -> city/models-garden.js: the raised planter the courtyard beds are made of, with the
 //                 rest of the flower beds. city/nightlife.js still hangs its fairy lights.
 if(o.type==='playset'){
  for(const k of [-1,1])for(const j of [-1,1])B(k*1.8,j,0,.17,.17,2.9,'#228da8')
  B(0,0,2.8,4.1,2.4,.2,'#ed6634')
  for(let i=0;i<6;i++)B(0,0,.19+i*.43,3.6,.15,.13,'#ffbd32')
 }else if(o.type==='parasol'){
  B(0,0,0,.14,.14,2.48,'#714e35');B(0,0,.83,1.5,1.5,.13,'#e5b774')
  for(let i=-2;i<=2;i++)B(i*.64,0,2.47-.09*Math.abs(i),.65,3,.19,i%2?'#fb7055':'#fff4ce')
  for(const k of [-1,1])B(0,k*1.22,.13,1.3,.44,.39,'#85402e')
 }else return false
 return true
}

export function paintCourt(b,rect){
 const {x,y,kind}=b.court,u=x-b.x,v=y-b.y
 if(kind==='parking'){
  rect(u-5.6,v-5,11.2,10,'#555d68')
  for(let j=-1.5;j<=1.5;j++)rect(u+3.4*j,v-3.3,.13,6.6,'#ffeebe')
  for(let j=-1;j<=1;j++)rect(u+3.4*j-.87,v+(v>24?-3:3),1.74,.22,'#e4bc4d')
 }else if(kind==='playground'){
  rect(u-5.4,v-5,10.8,10,'#7aaa54')
  rect(u-3.5,v-2.9,7,5.8,'#e0ad68')
 }else{
  rect(u-5.3,v-5,10.6,10,'#c49278')
  for(let j=-4;j<=4;j++){
   rect(u+j,v-5,.05,10,'#966c62')
   rect(u-5.3,v+j,10.6,.05,'#966c62')
  }
 }
}
export function routine(hour){
 if(hour<6||hour>=23)return 'quiet'
 if(hour<10||hour>=16&&hour<18)return 'commute'
 if(hour>=11&&hour<14||hour>=18&&hour<22)return 'dining'
 return 'leisure'
}
export function cityLife(s,g,b,G,d,n){
 const hour=g.hour??13,period=routine(hour),t=s.sky.reduce?0:g.t
 if(b.court){
  const {x,y,kind}=b.court,z=G(g.seed,x,y)
  if(kind==='square'){
   for(let i=0;i<9;i++){
    const a=i*2.4,u=(i/9+t*1.15)%1
    s.box(x+Math.sin(a)*u,y+Math.cos(a)*u,z+1.8+u-2*u*u,.13,.13,.29,0xb1f7ff)
   }
   if(period!=='quiet')for(let i=0;i<2;i++){
    const a=i*3+t*.39
    s.person(g,x+3*Math.cos(a),y+3*Math.sin(a),a*.34,n+i,-Math.sin(a))
   }
  }
  if(kind==='patio'&&(period==='dining'||period==='leisure')){
   for(const side of [-1,1])for(const k of [-1,1]){
    if(!b.items.some(o=>o.type==='parasol'&&!o.gone&&Math.sign(o.x-x)===side))continue
    const a=x+side*2.65,v=y+k*1.21,h=G(g.seed,a,v)
    s.box(a,v,h+.86,.42,.41,.67,side===k?0x168983:0xf37748)
    s.box(a,v,h+1.42,.38,.4,.41,k>0?0xcc875d:0xffc888)
    s.box(a,v,h+1.63,.41,.41,.14,0x453533)
    s.box(a,v-k*.26,h+.96,.4,.31,.16,0x343958)
    s.box(a,y+k*.44,z+1.06,.18,.18,.2,0xfff6dc)
   }
  }
  if(kind==='playground'&&b.items.some(o=>o.type==='playset'&&!o.gone)&&hour>=8&&hour<20)s.person(g,x+3.4,y+Math.sin(t*.52)*2,t*.14,n,.8,1)
 }
 if(b.landmark==='construction'||b.landmark==='terminal'){
  const o=b.items.find(o=>o.type==='crane')
  if(!o||o.gone||hour<6||hour>18)return
  const u=o.x+12,z=G(g.seed,o.x,o.y)+o.h-9.4,drop=4+3*Math.sin(t*.63)
  s.box(u,o.y,z-drop/2,.1,.1,drop,0x293342)
  s.box(u,o.y,z-drop-.4,3.6,1.2,.8,0xcd7433)
  for(const k of [-1,1])s.box(u+k,o.y,z-drop-.4,.19,1.26,.86,0xffcf44)
  if(b.landmark==='construction'){
   const a=b.x+29,v=b.y+22+Math.sin(t*.43)*4
   s.person(g,a,v,t*.14,n,Math.cos(t*.43),1)
   s.box(a,v,G(g.seed,a,v)+1.73,.55,.56,.16,0xffc627)
  }
 }
 if(period==='quiet'||d>67||b.landmark||b.over)return
 const nearRow=b.items.reduce((m,o)=>['diner','shop','office','house','depot'].includes(o.type)?Math.min(m,o.y-b.y):m,1e9)
 const shop=b.items.find(o=>!o.wreck&&!o.gone&&['diner','shop','office'].includes(o.type)&&o.y-b.y<=nearRow+1.5)
 if(!shop||!openAt(shop,hour))return
 if(shop.type!=='office'&&d<52){
  // The clerk moves along the counter behind the recessed front window.
  const u=shop.x+shop.w*.29+.77*Math.sin(t*.48+n),v=shop.y-shop.l/2+2.44
  const h=G(g.seed,shop.x,shop.y)
  s.box(u,v,h+1.49,.53,.38,.68,0xf8e9d4)
  s.box(u,v,h+2.04,.41,.35,.43,0xb77751)
  s.box(u,v,h+2.27,.45,.39,.12,0x493b37)
 }
 if(shop.shop)return
 // Leave the curb, pause at the entrance, then return to the sidewalk.
 const cycle=(t+n%25)%25,progress=Math.min(1,cycle/8,(25-cycle)/8)
 const x=shop.x+(1-progress)*(shop.x-b.x<24?12:-12)
 const y=b.y+7.8+Math.max(0,progress-.8)*8
 s.person(g,x,y,t*.15,n+5,progress===1?0:cycle<8?1:-1)
 if(period==='dining'&&shop.type!=='office')s.person(g,shop.x-1.04,shop.y-shop.l/2-1.25,0,n+1,0)
}

// Don't enter a green junction until there is room for the whole car beyond it.
export function exitBlocked(cars,a,node,dx,dy,seed){
 return cars.some(b=>{
  if(b===a||b.v>1.2||b.parked||Math.abs(b.z-a.z)>1.5)return false
  const [u,v]=seed==null?[b.x,b.y]:logical(seed,b.x,b.y)
  const x=u-node.x,y=v-node.y,along=x*dx+y*dy
  return along>6&&along<14&&Math.abs(x*dy-y*dx-2.7)<1.85
 })
}

// ---------------------------------------------------------------------------------------------
// GROUNDWORKS: WHAT A BUILDING STANDS ON WHEN THE GROUND UNDER IT IS NOT LEVEL (GEOGRAPHY.md s12)
//
// A building is never tilted to match a slope - a house on a hillside has to look like a house
// somebody chose to build on a hillside, not like one that fell over. So the building stays upright
// and the LAND is made up to meet it, which is what real foundations, plinths, stepped footings,
// quoined corners, retaining walls and terraced approaches are for. This draws them. (The doorstep
// itself is NOT here: city/inside.js builds that as a real walkable deck, because you stand on it.)
//
// WHERE THE BUILDING ACTUALLY IS, and why nothing here re-derives it. city/third.js stands anything
// solid and wide on its HIGHEST corner and fills the gap below with one box of '#9b9486' - a plain
// grey slab, up to eight metres of it under a barn on a hillside, which is the single ugliest thing
// in a hilly district. Rather than copy third.js's rule for which items get that treatment (two
// copies of one rule is one refactor away from lying - AUDIT.md), this reads the answer: `m.oz` is
// the height third.js has just put the model's underside at, whatever decided it. Everything below
// is measured down from there to the real ground, so it is correct whichever way that rule changes,
// and correct for the items the rule skips as well.
//
// TWO GROUNDS, NOT ONE. `o.h`/`o.z0` are heights above the ground under the item's own middle; the
// ground under the foundation's far corner is a different number, and it is the one that decides how
// much masonry is showing. Every height here comes from a ground() sample at the point it is drawn
// at, never from the item's middle.
//
// COLOURS: five per kit - two course tones that alternate, a coping cream, a dressed-stone quoin and
// a dark for the airbricks and the handrails. Which kit a building gets is its biome and its zone,
// so a Downtown block is dressed stone, Old town is brick, the yards are concrete, the desert is
// sandstone and Gingerbread town is biscuit. Which of the two course tones starts the wall, how deep
// each course stands and where the airbricks fall come off mix() of the POSITION, so no two
// foundations on one street are the same wall twice.
const WORKS={
 stone:{face:['#b9ae99','#a79c88'],cap:'#ded4be',quoin:'#cdc2ab',dark:'#6c6454'},
 brick:{face:['#9d6049','#87523f'],cap:'#e3d6bb',quoin:'#b2775b',dark:'#5b382b'},
 concrete:{face:['#bcbbb3','#a8a79f'],cap:'#d6d5cd',quoin:'#c8c7be',dark:'#6a6963'},
 sand:{face:['#d8bf90','#c6aa7b'],cap:'#eedcb5',quoin:'#e0c99c',dark:'#876d44'},
 volcanic:{face:['#6b6872','#5b5861'],cap:'#9a95a0',quoin:'#7c7984',dark:'#38363e'},
 snow:{face:['#9ea7b1','#8c959f'],cap:'#eef3f7',quoin:'#b3bbc3',dark:'#5a626b'},
 timber:{face:['#8a6243','#74513a'],cap:'#a8794f',quoin:'#9a6c48',dark:'#483325'},
 biscuit:{face:['#d9a765','#c68f52'],cap:'#fff0d6',quoin:'#eec38a',dark:'#8a5a30'},
}
// Natural rock gets a pedestal of subsoil rather than a course of masonry: a boulder standing on a
// dressed plinth is the same joke as a house lying on its side. (See pedestal(), below.)
// EXPORTED because tools/groundworks.mjs needs the same list and used to keep its own copy of it
// (which went stale: lavaTube was rock here and masonry there, so the check held a two-tone subsoil
// pedestal to a four-colour masonry kit). Two lists of the same numbers - AUDIT.md.
// NAMED ROCK_TYPES, not ROCK: city/lavabank.js already exports a ROCK, and it is a COLOUR rather
// than a set of type names. Two files in city/ exporting one name kills every module the moment
// something imports both - "Identifier has already been declared", blank page, no useful stack.
// This one became an export only this week, when tools/groundworks.mjs stopped keeping a
// hand-written copy of it that had gone stale by one name; the collision came in with that.
export const ROCK_TYPES=new Set(['boulder','mesaRock','mesa','butte','crystal','basalt','crag','spike','outcrop',
 'hillPot','lavacrust','lavaTube','icerock','rubble','erratic','shalestep',
 // the new rock formations (city/models-n-rock.js). A rock on sloping ground stands on SUBSOIL, not
 // on masonry courses with quoins and airbricks in them: the ten below are the same kind of thing as
 // the boulder and the shale shelf above, and left off this list a cliff face on a hillside came up
 // out of a brick plinth. Only the ones with a footprint over 6 m2 ever reach this at all.
 'tor','balanceRock','dolmen','screeFan','cliffFace','slotMouth','limePavement','rockShelter',
 'erraticTrain','tiltedBeds'])
// Things with no groundworks at all, each for its own reason: it floats (barge), it is a deck or a
// surface rather than a building (ramp, dock, deck, strip, vista, helipad), it is held up in the air
// by something else (guard, pier, gantry, pylon, roofdoor, troof, arch, crail), it is a vehicle, it
// is indoors, or city/hills.js already builds its terrace (terrace, villa).
//
// AND THE ONE RULE THAT COVERS THE WHOLE LIST, worth stating because leaving a type off it cost a
// session: A FOUNDATION DRESSES THE GAP UNDER SOMETHING THAT IS DRAWN. An item whose own model
// draws nothing - a collision box that stands in for geometry another item draws - has no underside
// to dress, so a foundation under it is a wall holding up thin air. `col` is exactly that (models.js:
// "a pier's column, for collisions only: the pier draws it") and was the one member of the family
// missing here: a roundabout's island is two crossed `col` boxes 9.6 x 5.4 m, and when the block
// planner put a roundabout on sloping ground in Pine forest they came back with 23 boxes of masonry
// courses, quoins and coping reaching 5.93 m from the junction's centre - past the island's own
// 5.72 m kerb ring, standing proud of the tarmac, with no collision on any of it.
// tools/groundworks.mjs section 5 now holds the rule itself rather than this list: any type whose
// prop() draws nothing of its own must come back with no groundworks.
// `landing` (Alder Lake's jetty) is here for the reason the first line gives: it is a deck on piles,
// not a building. It stayed off this list while its block was a 4 x 6 m patch of bank, and a masonry
// apron there passed for a slipway; now the block covers the 11.5 m of deck it actually draws, half of
// it over open water, and a ring of masonry courses round that is a wall built in a lake.
const NOWORKS=new Set(['ramp','dock','helipad','strip','deck','footbridge','railtrack','rail','vista','landing',
 'vehicle','curbCar','coin','repair','tank','barge','boat','guard','pier','gantry','pylon','roofdoor',
 'troof','tportal','arch','crail','terrace','villa','ifurn','iwall','idoor','iglow','span','mooring',
 'col'])
function worksKit(b,seed,type,n){
 const z=b.zone||'',bio=biomeAt(seed,b.i,b.j)
 if(bio==='snow')return WORKS.snow
 if(bio==='desert')return n%5?WORKS.sand:WORKS.stone
 if(bio==='volcano')return WORKS.volcanic
 if(bio==='candy')return WORKS.biscuit
 if(bio==='medieval')return n%4?WORKS.stone:WORKS.timber
 // The bamboo forest builds in timber on a stone footing, which is what a tea house and a terrace
 // retaining wall both are - mostly timber, because the one material this country has more of than
 // anywhere else is cane and wood.
 if(bio==='bamboo')return n%3?WORKS.timber:WORKS.stone
 if(bio==='military')return WORKS.concrete
 if(z==='Old town'||z==='Gingerbread town')return n%3?WORKS.brick:WORKS.stone
 if(z==='Freight yards'||type==='depot'||type==='container'||type==='hangar'||type==='crane'||type==='scaffold')return WORKS.concrete
 if(['barn','farmhouse','lodge','cabin','hut','windmill','farmstall'].includes(type))return n%3?WORKS.stone:WORKS.timber
 return n%4?WORKS.stone:WORKS.concrete
}
// THE LOWEST GROUND ROUND A FOOTPRINT, walked rather than sampled at the corners.
//
// Four corners is not enough and this is the fifth time that has been true in this repository
// (AUDIT.md, "the sampling bug, for the third and fourth time"): the drawn ground is a mesh of 4 m
// triangles, so a dip between two corners is lower than either of them, and a foundation laid to
// the corners leaves daylight under the middle of a wall. tools/groundworks.mjs found 521 of 3280
// rocks doing exactly that, the worst by 0.91 m, on an eight-point rim. So the rim is WALKED at
// about a metre and a half - fine enough to land inside every triangle of the mesh - and taken a
// little outboard, because the foundation stands proud of the wall and the land keeps falling.
function lowRim(G,o,out){
 const a=o.w/2+out,c=o.l/2+out
 // 1.2 m between samples, which lands inside every triangle of the 4 m ground mesh: the minimum
 // along a straight edge of a piecewise-linear surface is at a sample or at a mesh vertex, and at
 // this spacing the worst a vertex can be missed by is about 12 cm on the steepest ground here -
 // comfortably inside the 30 cm the footings are dug in by. (Spacing it at 1.5 m and digging in
 // half a metre passed the same tests, but the half metre was doing the work: the mutation that
 // reverts this to the four corners then stays GREEN, which is a check with nothing behind it.)
 const nx=Math.max(2,Math.min(8,Math.ceil(o.w/1.2))),ny=Math.max(2,Math.min(8,Math.ceil(o.l/1.2)))
 let lo=Infinity
 for(let k=0;k<=nx;k++){const x=o.x-a+2*a*k/nx;lo=Math.min(lo,G(x,o.y-c),G(x,o.y+c))}
 for(let k=0;k<=ny;k++){const y=o.y-c+2*c*k/ny;lo=Math.min(lo,G(o.x-a,y),G(o.x+a,y))}
 return lo
}
// one box standing against a face of the building: `s` along the face, `d` out from it
const faceBox=(m,nx,ny,off,s,len,d,z,h,col)=>{
 if(nx)m.box(nx*(off+d/2),s,z,d,len,h,col)
 else m.box(s,ny*(off+d/2),z,len,d,h,col)
}
// A NATURAL ROCK STANDING PROUD OF THE HILL - the earth under it, not more rock.
//
// The first version of this drew the pedestal in the foundation kit's own masonry colours, and in
// the game that put a pale grey block halfway up a terracotta mesa: a boulder's colours are the
// model's (city/models-rock.js) and a plinth that tries to join in and misses is worse than the
// grey slab it replaced. Keeping a second copy of that file's palettes here is the "two lists of
// the same numbers" trap (AUDIT.md), and there are a dozen rock zones now with more arriving.
//
// So the pedestal is not rock at all. It is the SUBSOIL the rock is bedded in - a cut bank, dark
// and desaturated, which is what the ground under anything looks like whatever colour the thing on
// top of it is, and which therefore never fights a palette it cannot see. It is kept inside the
// rock's own footprint for the same reason: a silhouette that grows at the bottom in a colour the
// rock does not have reads as a box someone left there.
const SUBSOIL=['#6b6257','#5b534a','#7a7064','#4e473f']
function pedestal(m,o,G,base,n,drop){
 const B=m.box.bind(m)
 // THE TOP TIER HAS TO REACH THE ROCK, and that is the half this got wrong first time. Spacing the
 // tiers by drop/tiers and giving each a height of drop/tiers left a four-centimetre gap under a
 // 25 m pedestal - the "a part pinned to a constant on a thing whose shape varies" trap in
 // RENOVATION.md, and a gap that size is invisible in any screenshot. Each tier is written as a
 // span from its own floor to the NEXT tier's floor plus an overlap, so the last one ends above the
 // rock's underside by construction, whatever `tiers` comes out as.
 // TWO TIERS AT LEAST, even on a 30 cm step. One box of one colour under a rock is a kerb, not a
 // bank; two tones with a line between them read as the ground going down in layers, which is what
 // a cut bank is, and it costs one box.
 const tiers=Math.max(2,Math.min(7,Math.round(drop/1.6)))
 for(let k=0;k<tiers;k++){
  const z0=-drop-.3+drop*k/tiers, z1=-drop-.3+drop*(k+1)/tiers+.62
  const t=k/tiers                                   // 0 at the bottom, 1 just under the rock
  const keep=.96+(1-t)*.1                           // a touch wider at the foot, never past the rock
  const jx=(((n>>>(k*3+1))&7)/7-.5)*o.w*.14, jy=(((n>>>(k*3+5))&7)/7-.5)*o.l*.14
  B(jx,jy,z0,o.w*keep,o.l*keep,z1-z0,SUBSOIL[(k+(n>>>2&3))%4])
 }
 // blocks that have come off it, lying on the ground round the foot
 for(let k=0;k<4;k++){
  // kept tight to the foot: nothing drawn in a chunk mesh has collision, so a block out in the
  // grass is a rock you walk through (tools/groundworks.mjs holds everything here to the footprint)
  //
  // ON AN ELLIPSE ROUND THE REAL FOOTPRINT, NOT ONE RADIUS OFF THE MEAN OF TWO AXES. `(o.w+o.l)*.2`
  // is .4w for a square item and right; for a LONG one it is the long axis deciding how far out the
  // short axis scatters. A lava tube is 3.15 x 9.33, so that radius came out at 2.50 m against a
  // footprint only 1.58 m half-wide, and three of them stood a 1.2 m block 1.53-1.62 m out in the
  // open ash - "scree with a radius clamp wider than the rock scatters chips out into the desert"
  // (RENOVATION.md), in the one loop whose comment says it is kept tight to the foot. Per axis it is
  // identical on a square item and can only ever pull a block IN on any other shape.
  const ang=(((n>>>(k*4))&15)/16)*Math.PI*2
  const x=Math.cos(ang)*o.w*.4,y=Math.sin(ang)*o.l*.4,g=G(o.x+x,o.y+y)
  if(base-g<.5)continue
  B(x,y,g-base-.2,.62+((n>>>(k*2))&3)*.2,.58+((n>>>(k*2+7))&3)*.2,.5+((n>>>(k+9))&3)*.22,SUBSOIL[(k+1)%4])
 }
}
// THE TERRACED APPROACH TO THE DOOR - and the half of it that is NOT mine.
//
// city/inside.js builds the doorstep itself: `stoopItem` puts a real walkable deck between the
// ground in front of a building and its own threshold, with the treads, nosings and cheeks drawn by
// city/models-spans.js. That flight is a thing you STAND ON, so it has to be a world item, and it
// is theirs. In as many words, from that file: the stoop is capped at four metres deep, because
// "what a 4 m difference really wants is a terraced approach with retaining walls, which
// city/civic.js owns, not a longer staircase."
//
// This is that terraced approach. A flight of steps laid straight onto a hillside is a plank on a
// slope; what makes it read as built is the ground being HELD BACK either side of it. So: a
// retaining wall down each flank of the flight, stepping with the real ground, with its own coping,
// and a kerb across the foot where the flight meets the grass.
//
// IT READS THE STOOP ITEM RATHER THAN WORKING THE FLIGHT OUT AGAIN. Two expressions for one
// staircase in two files is the pair that quietly stops agreeing (AUDIT.md, the jump gates), and
// this one would stop agreeing silently: walls a metre from the flight they are supposed to flank
// look like a wall and a flight that happen to be near each other.
//
// IT WORKS BOTH WAYS UP. Where the street is cut into a hillside the door is BELOW the ground in
// front of it and the stoop goes down; then the wall holds back the bank ABOVE the deck instead,
// which is an areaway, and is what a sunken entrance actually looks like.
function approach(m,o,b,G,K,n){
 const st=b.items&&b.items.find(q=>q.stoop&&q.id===o.id+'/stoop')
 if(!st)return 0
 const rise=Math.abs(st.a1-st.a0)
 // ANYTHING SMALLER THAN THIS IS ALREADY DRESSED. models-spans.js gives every stoop a cheek wall
 // with its own capping, every other tread, and on a kerb's worth of climb that is the whole of
 // what a doorstep needs - walls added beside it there read as two sets of walls round one flight,
 // which is what the first pass of this looked like in the game. inside.js calls a climb over 2.4 m
 // `tall` and says that is the one the terraced approach is for; 1.8 is where the flight starts to
 // stand clear of the ground enough for the bank beside it to want holding back.
 if(rise<1.8)return 0
 const half=st.w/2+.16,segs=Math.max(2,Math.min(6,Math.round(st.l/.8)))
 let drawn=0
 const slice=st.l/segs
 for(let k=0;k<segs;k++){
  const t=(k+.5)/segs                                 // 0 at the outer edge, 1 at the threshold
  // THE TOP SLICE RUNS INTO THE BUILDING. Laid as equal slices of the flight, the last one stops
  // half a slice short of the wall and the whole pair of walls is a separate object standing near
  // the building - which is what tools/groundworks.mjs found on four depots, with the right box
  // count, the right colours and nothing to see in a screenshot. The last slice is lengthened past
  // the threshold so it meets the foundation courses on that face.
  const last=k===segs-1, len=slice+(last?.59:.04)
  const wy=st.y-st.l/2+st.l*t+(last?.275:0)           // world y of this slice of the flight
  const deck=st.a0+(st.a1-st.a0)*t
  for(const d of [-1,1]){
   const wx=st.x+d*half, g=G(wx,wy)
   const z0=Math.min(g,deck)-.3, z1=Math.max(g,deck)+.14
   if(z1-z0<.55)continue                              // the ground is already level with the deck
   m.box(wx-o.x,wy-o.y,z0-m.oz,.3,len,z1-z0,K.face[(k+(n>>>7&1))%2])
   m.box(wx-o.x,wy-o.y,z1-m.oz,.38,len,.14,K.cap)
   drawn++
  }
 }
 // the kerb across the foot of the flight, where it lands on the ground. Only when there are walls
 // for it to tie together - on its own it is one box out in the grass, which is a floating piece.
 if(!drawn)return 0
 const fy=st.y-st.l/2, fg=G(st.x,fy-.3)
 m.box(st.x-o.x,fy-.16-o.y,fg-m.oz-.3,st.w+.9,.36,Math.max(.34,st.a0-fg+.34),K.quoin)
 return drawn
}
export function groundworks(m,o,b,seed){
 const type=o.type
 if(o.inner||o.gone||!o.block||NOWORKS.has(type))return 0
 const a=o.w/2,c=o.l/2
 if(o.w*o.l<6)return 0
 const G=(x,y)=>groundAt(seed,x,y)
 const base=m.oz
 const drop=base-lowRim(G,o,.3)
 if(drop<.2)return 0                   // level enough that the model's own plinth is the whole story
 const n=mix(seed,Math.round(o.x),Math.round(o.y))
 if(ROCK_TYPES.has(type)){pedestal(m,o,G,base,n,drop);return 1}
 // TIMBER IS A LOW-WALL MATERIAL. A farmstead's plinth can be a timber crib for half a metre of
 // fall; the same kit on the ten metres under a barn cut into a hillside is a ten-metre timber
 // retaining wall, which is not a thing - past about a metre and a half it is masonry.
 let K=worksKit(b,seed,type,n)
 if(K===WORKS.timber&&drop>1.5)K=WORKS.stone
 const B=m.box.bind(m),DEEP=.26
 // A SMALL FOOTPRINT GETS A SOLID PAD, NOT A RING OF WALLS.
 //
 // The courses below are a ring round the outside of the footprint, which is right for a building:
 // the walls are at the edges and the ring holds them up. A market stall is a table on four legs
 // standing well inside its own box, so a ring under it touches nothing - tools/groundworks.mjs
 // caught two farmstalls where the foundation came out as a separate floating piece, and a stall
 // standing beside its own plinth is worse than a stall standing on a grey block. Anything this
 // small is a levelled standing rather than a building anyway: packed earth or laid stone, in
 // courses, filling the whole footprint, which meets whatever the thing above it stands on.
 if(o.w*o.l<16){
  const foot=base-drop-.3,tot=base-foot
  const nc=Math.max(2,Math.min(4,Math.round(tot/.6))),ch=tot/nc
  for(let q=0;q<nc;q++)
   B(0,0,foot-base+q*ch,o.w+.3-q*.04,o.l+.3-q*.04,ch+.04,K.face[(q+(n>>>3&1))%2])
  B(0,0,-.16,o.w+.46,o.l+.46,.2,K.cap)                    // its edging, standing out all round
  for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]])       // a corner block at each corner of it
   if(base-G(o.x+u*o.w/2,o.y+v*o.l/2)>.35)B(u*(o.w/2+.1),v*(o.l/2+.1),foot-base,.4,.4,tot-.1,K.quoin)
  return 1+approach(m,o,b,G,K,n)
 }
 for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]]){
  // the +-y faces wrap past the corners so the +-x ones can butt into them, the way quoined
  // masonry turns a corner - otherwise two stepped walls of different heights fight at every corner
  const half=nx?c:a,off=nx?a:c,wrap=nx?0:DEEP
  const span=2*(half+wrap)
  const segs=Math.max(2,Math.min(6,Math.round(span/2.4))),seg=span/segs
  let shown=0
  for(let k=0;k<segs;k++){
   const s=-half-wrap+seg*(k+.5)
   // How far this stretch of wall has to reach down: three points along it, taken HALF A COURSE
   // OUTBOARD of the wall line - the foundation stands proud of the wall, so the ground it has to
   // meet is out there rather than on the wall itself. Sampling both lines doubled the ground()
   // calls for a difference of a few centimetres (0.66 m of offset on a one-in-four slope is 16 cm,
   // inside the 30 cm the footing is dug in by), and ground() is the expensive thing here: a chunk's
   // whole drawn surface is 169 samples and this used to be 144 per building on its own.
   let g=Infinity
   for(let q=-1;q<=1;q++){
    const u=s+q*seg*.5,d=DEEP*.5+.2
    g=Math.min(g,G(o.x+(nx?nx*(off+d):u),o.y+(nx?u:ny*(off+d))))
   }
   const show=base-g
   if(show<.12)continue                                     // this stretch is buried in the hill
   shown=Math.max(shown,show)
   const foot=g-.3,tot=base-foot                            // dug in: no daylight under the wall
   const nc=Math.max(1,Math.min(5,Math.round(tot/.62))),ch=tot/nc
   for(let q=0;q<nc;q++)
    faceBox(m,nx,ny,off,s,seg+.06,DEEP-((n>>>(q*2+k))&1)*.06,foot-base+q*ch,ch+.04,K.face[(q+k+(n>>>3&1))%2])
   // an airbrick where there is a void behind the wall deep enough to need one
   if(show>1.15&&k%2===1)faceBox(m,nx,ny,off,s,.44,DEEP+.05,foot-base+tot*.45,.26,K.dark)
   // and a buttress pier against a wall tall enough to want one
   if(show>2.2&&k%2===0)faceBox(m,nx,ny,off,s,.52,DEEP+.17,foot-base,base-foot-.32,K.quoin)
  }
  if(shown>.12){
   // the coping: the course that runs out past the rest, just under the building's own plinth
   faceBox(m,nx,ny,off,0,2*(half+wrap)+.04,DEEP+.1,-.17,.21,K.cap)
   // A wing wall carrying the line of the front and back walls out past the corner, stepping down
   // with the ground - the join between this property's made-up level and the next one along, which
   // is the thing that stops two neighbours reading as one shared platform.
   //
   // KEPT LOW AND SHORT ON PURPOSE. Nothing drawn here has collision - it rides in the chunk mesh,
   // and the only solid thing on this spot is the building's own box - so anything that reaches far
   // out past the footprint is a wall people walk through. Within about 1.2 m of the corner and
   // about 1.2 m tall it reads as a garden retaining kerb, which is a thing you step over anyway.
   if(!nx&&shown>.55)for(const d of [-1,1]){
    const wx=d*(a+.6),wg=G(o.x+wx,o.y+ny*(off+.2))
    // and only where the land KEEPS FALLING past the corner. Without this it fires on a level
    // pavement beside a building whose far corner happens to be low, and a retaining wall holding
    // back nothing is just a block left on the footway.
    if(G(o.x+d*(a+1.7),o.y+ny*(off+.2))>wg-.3)continue
    const wh=Math.min(base-wg,1.2)
    if(wh<.3)continue
    m.box(wx,ny*(off+DEEP*.5),wg-base-.25,1.2,DEEP,wh+.25,K.face[(n>>>5&1)])
    m.box(wx,ny*(off+DEEP*.5),wg-base+wh,1.26,DEEP+.08,.17,K.cap)
   }
  }
 }
 // the quoins: dressed stone turning each corner, from the footing to the top
 for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
  const g=G(o.x+u*(a+.3),o.y+v*(c+.3))
  if(base-g<.45)continue
  m.box(u*(a+.13),v*(c+.13),g-base-.3,.48,.48,base-g+.3,K.quoin)
 }
 // THE RAFT, AND WHY A RING ON ITS OWN IS NOT A FOUNDATION (2026-12-31).
 //
 // Everything above this line is a RING round the outside of the footprint: four stepped walls, a
 // coping, quoins at the corners. That is right for a building, whose walls stand at the edges and
 // whose load comes down on them. It holds up NOTHING AT ALL when what stands here is a frame on
 // legs set well inside its own box - and five types in the world are exactly that. An observation
 // tower is 5 x 5 m with its four legs at +-1.41, so the nearest masonry was 88 cm from the nearest
 // leg: a low walled square standing in the open with a mast inside it, touching at no point.
 // Measured over one example of EVERY type that gets groundworks, `tower`, `atctower`, `fishStand`,
 // `cupcake` and `lock` all came back as two pieces instead of one, at aed9381 and at 3006bce alike.
 //
 // The small-footprint branch above already answers this case for a market stall - "A SMALL
 // FOOTPRINT GETS A SOLID PAD, NOT A RING OF WALLS" - and the answer was gated on 16 m2 of area,
 // which is a PROXY for the real property and a proxy that a 25 m2 tower on four legs walks
 // straight past. The property itself is "is there anything at the edge for the ring to hold up",
 // and civic.js cannot ask that: models.js imports this file, so this file cannot build a model.
 //
 // So the ring stops needing to know. A foundation is a raft with a ring on it, the way a real one
 // is: ONE course across the whole footprint, at the top of the works, just under the underside of
 // whatever is standing here. Under a building it is buried by the building's own plinth and nobody
 // will ever see it; under a tower it is the pad the legs are bolted to; and either way the works
 // are one solid piece with anything that comes down ANYWHERE inside the footprint, for every model
 // in the game and every model added after this. One box per foundation - 3,332 in a 1,593-chunk
 // sweep, about two a chunk - and tools/groundworks.mjs section 5 now asks it of every type rather
 // than of 250 positions, so the next legged model is named rather than discovered by luck.
 m.box(0,0,-.2,o.w,o.l,.2,K.face[n>>>7&1])
 return 1+approach(m,o,b,G,K,n)
}
// Local details ride in the static chunk mesh, sharing the building's
// actual foundation and rebuild cycle after damage. The groundworks go first, and ahead of the
// wreck guard: a burnt-out building is still standing on its own foundation.
export function streetDetail(m,o,b,seed){
 groundworks(m,o,b,seed)
 if(o.wreck||o.gone)return
 const B=m.box.bind(m),{w,l,h,type}=o
 const n=mix(tutorial(b.i,b.j)?413:seed,Math.round(o.x),Math.round(o.y))
 const iron='#364052',linen='#fff1c7',teal='#268489',red='#d64f30'
 if(type==='house'){
  const old=b.zone==='Old town',x=-w/2-.24
  // Corner mailboxes, numbered doors and washing on the shaded wall.
  B(-2,-l/2-.4,0,.13,.13,1.03,iron)
  B(-2,-l/2-.4,1,.54,.55,.36,old?red:teal)
  B(-2,-l/2-.7,1.18,.36,.05,.06,iron)
  B(1.73,-l/2-.16,2.47,1.11,.16,.49,iron)
  m.text(String(100+n%880),1.73,-l/2-.26,2.72,.32,linen,1)
  if(old||n%3===1){
   for(const side of [-1,1])B(x,side*4,3.58,.9,.09,.09,iron)
   for(let j=0;j<8;j++){
    const height=k=>3.62-.41*Math.sin(k*Math.PI/8)
    m.line(iron,.055,x-.38,j-4,height(j),x-.38,j-3,height(j+1))
    if((n>>j)&1)continue
    B(x-.39,j-3.5,height(j)-.96,.086,.76,1.01,[linen,teal,'#ed9256','#476599'][(n+j)%4])
   }
  }else{
   // SOLAR PANELS ON A ROOF WHOSE HEIGHT IS NOT KNOWN HERE. The house's ridge is drawn at
   // h-.28 plus a rise of 2.3 to 2.98 chosen by the model's own hash (city/models-homes.js), so a
   // panel pinned at h+2.49 floated clear of the roof on the low variants and was buried inside it
   // on the tall ones - the same part-pinned-to-a-constant failure as the barn's hoist beam, on
   // both sides at once. It is mounted ABOVE every variant now and carried on two rails that run
   // down into the roof, so it is attached whatever the ridge turns out to be, and a mounting rail
   // is a part you can name rather than a fudge.
   for(const d of [-1,1]){
    for(const k of [-1,1])B(d*2+k*1.2,0,h+1.9,.22,2.3,.96,'#6b7280')     // the mounting rails
    B(d*2,0,h+2.76,3.23,2.34,.14,iron)
    for(let j=0;j<4;j++)B(d*2-.34*3+j*.68,0,h+2.9,.63,2.18,.05,'#416984')
   }
  }
 }else if(type==='depot'){
  const x=w/2-1.7
  // THE STACKS START BELOW THE ROOF DECK, not at `h`. The depot's deck is drawn at its eaves -
  // h-.62 - with a .14 lid on it (city/models-industrial.js), so a stack standing at h began half a
  // metre above the roof it is supposed to come out of: two five-box chimneys floating over every
  // sloped depot, found by tools/groundworks.mjs and invisible in any screenshot. Starting them a
  // metre into the building costs nothing to look at and does not care what the roof does next -
  // which is the point, because nothing here can ask models-industrial.js where its deck ended up.
  for(const d of [-1,1]){
   B(d*x,0,h-1,.94,.94,4+n%5,iron)
   for(let k=1;k<4;k++)B(d*x,0,h+k*.72,1,1,.29,red)
   B(d*x,0,h+3+n%5,1.36,1.36,.24,iron)
  }
  B(0,-l/2-.14,h-1.62,8,.21,1.32,iron)
  m.text(['IRON & CO','PACIFIC STEEL','FOUNDRY 09','UNION FREIGHT'][n%4],0,-l/2-.27,h-.95,.75,'#ffcb59',7.6)
 }else if(type==='barn'&&w>9){
  B(0,-l/2-.19,0,4.36,.31,4.6,'#813828')
  for(const d of [-1,1]){
   B(d*2.14,-l/2-.42,0,.24,.23,4.68,linen)
   m.line(linen,.22,d*2,-l/2-.48,.25,-d*2,-l/2-.48,4.24)
  }
  B(0,-l/2-.4,4.44,5,.45,.25,linen)
  B(0,-l/2-.33,5.11,6,.23,1.16,'#266456')
  m.text(['FRESH PEACHES','ORCHARDS','FARM EGGS'][n%3],0,-l/2-.51,5.7,.67,linen,5.6)
 }else if(type==='umbrella'&&b.zone==='Bluewater Bay'){
  for(const d of [-1,1]){
   B(d,0,.05,.66,1.78,.12,d===1?teal:red)
   for(let k=0;k<4;k++)B(d,k*.44-.7,.18,.67,.11,.025,linen)
  }
  B(.34,.9,0,.67,.49,.44,teal);B(.34,.9,.44,.7,.55,.11,linen)
 }else if(type==='pine'&&n%3===0&&h>7){
  for(let j=0;j<5;j++){
   const a=n+j*2.4,dx=Math.cos(a),dy=Math.sin(a)
   B(dx,dy,-.45,.68,.72,.85+(j%3)*.22,j%2?'#577f43':'#42663d')
   if(j%2)B(dx,dy,.85,.32,.37,.22,n%2?'#fba655':'#edd7ea')
  }
 }
}
