import {mix} from './region.js'

// Aligned with the terrain's 3x3 massifs, clear of the starter and expressways.
export const ridgeI=seed=>mix(seed,87,23)&1?6:-9
export function preserve(seed,i,j){
 if(j<3||j>8)return false
 const u=i-ridgeI(seed)
 return u>=0&&u<3
}
export const trailX=(row,v)=>24+(row===4?1:-1)*7*Math.sin(Math.PI*v/48)
export function alpineRoute(seed){
 const x=ridgeI(seed)*48
 return [
  ['Vineyard lane',x+72,168],['Fern trail',x+79,216],['Hidden jump',x+65,264],
  ['Cascade Falls',x+24,302],['Glacier tunnel',x+48,359],['North portal',x+48,432],
  ['East bend',x+144,432],['South bend',x+144,288],['Summit road',x+84,293],
  ['Cloudcap Peak',x+72,360]
 ].map(([name,x,y],i)=>({id:'ridge'+i,name,x,y,radius:i===9?9:12}))
}
// THE GRASSLAND AND THE FARMLAND (city/models-n-grass.js), put down from here because this is the
// file that owns the foothill farms and the open country above them - the only ground in the world
// that is rough grazing rather than city, desert, lava, sweets or snow.
//
// A STYLE IS ALWAYS PASSED. add()'s default style is Math.floor(r()*11), and `r` is the same seeded
// stream the pines and the boulders below are placed from - so one add() without a style shifts
// every tree in the preserve by one draw. The style comes off the SPOT instead, which changes
// nothing else and is stable for the same reason everything in city/models-n-grass.js is: a chunk
// mesh is built once and kept, so appearance that depends on WHERE works and appearance that
// depends on WHEN does not.
// KEEP OFF THE TELEGRAPH LINE. city/verge.js plants a pole at u = EDGE+2.6 = 9.2 m in from the chunk
// edge at v 12 and v 36, and it SKIPS a pole whose footprint is already taken - so anything put down
// within about two metres of either spot costs that chunk its pole, and enough of them fails
// tools/verge.mjs with "the lines are too short". The FARM ROW (j 3) is the only row here that gets
// any roadside furniture at all - the rows above it carry `trail`, which verge.js roadside()
// excludes - so everything planted in the farm row stands at u 19 or further in, clear of the pole
// line, the fence line at u 15, the lay-by at u 11.8 and the gate kit at u 11. Measured over the
// same three worlds tools/verge.mjs sweeps: 584 poles, 455 fence sections, 1417 marker posts, 54 bus
// stops, 17 post boxes, 7 lay-bys and 113 boundary signs, which is every one of them, unchanged.
export function foothills(seed,i,j,add,r){
 const middle=i===ridgeI(seed)+1
 // NOTHING IS PLANTED INSIDE SOMETHING ALREADY STANDING THERE. This function does no collision
 // checking of any kind - the pines go down on a plain grid and the farm buildings on fixed spots -
 // so a hand-placed item can stand in the middle of a barn and nothing in this repository will say
 // so. Three swathes of cut grass and an ant hill were inside the farm's own barn in one column and
 // its diner in the other, at every seed, and a heather patch was inside a pine on the fern trail:
 // nineteen of them across three worlds, all invisible to the box counts, the palette census and the
 // connectivity test, because every one of those measures a model against ITSELF.
 //
 // So `put` pushes the thing clear instead, the way city/verge.js clear() refuses a spot - a rule
 // for everything planted here rather than a set of coordinates that happened to miss the buildings
 // in one world. It pushes OUT OF WHATEVER IT IS STANDING IN, along whichever axis needs the least,
 // and repeats until it is clear of everything. A fixed set of steps in a fixed direction was tried
 // first and was worse than useless: a swathe of cut grass at the field's edge stepped `towards the
 // middle of the chunk' and the middle of the chunk is where the barn is, so it walked ten steps
 // straight into it and then gave up silently, which is the kind of fix that reads as a fix. Pushing
 // out of the obstacle itself always converges, and it moves the item the smallest distance that
 // clears it - 5 cm where it only grazed a wall, a metre where it was inside a pine.
 //
 // The item is already placed when it moves, so this reads o.w and o.l back off it rather than
 // keeping a second copy of the size table in this file.
 const here=[]
 const keep=(...a)=>{const o=add(...a);here.push(o);return o}
 const clash=o=>here.find(q=>q!==o&&q.block&&Math.abs(o.x-q.x)<(o.w+q.w)/2+.3
  &&Math.abs(o.y-q.y)<(o.l+q.l)/2+.3)
 // AND IT IS NOT ONLY FOR THE GRASSLAND. The farm's own stock trough and its scarecrow, which this
 // file has put down since long before any of that, stand at fixed spots that the east column's
 // farmhouse covers: tools/planted.mjs finds the scarecrow two metres inside the farmhouse and the
 // trough half a metre into it, at every seed. They go through `put` too, as does the mine directory
 // on the fern trail, which stands 6 cm inside a pine. `style` passes through for the ones that have
 // a fixed one; for the rest it comes off the spot.
 const put=(type,u,v,style)=>{
  const o=keep(type,u,v,style===undefined?(Math.round(u*3)+Math.round(v*7))%11:style)
  for(let k=0;k<10;k++){
   const q=clash(o);if(!q)break
   const dx=(o.w+q.w)/2+.3-Math.abs(o.x-q.x),dy=(o.l+q.l)/2+.3-Math.abs(o.y-q.y)
   if(dx<dy)o.x+=(o.x>=q.x?1:-1)*dx; else o.y+=(o.y>=q.y?1:-1)*dy
  }
  return o
 }
 if(j===3){
  if(!middle){
   const east=i===ridgeI(seed)+2
   keep(east?'diner':'barn',east?31:24,19,0)
   keep('farmhouse',17,34);keep('tower',36,32)
   if(east){
    Object.assign(keep('vehicle',22,12),{model:'lynx',dir:Math.PI,find:true})
    const sign=keep('directory',33,9,0);sign.label='FARM CAFE'
    keep('stall',14,14);keep('lamp',39,9)
   }else{keep('gable',11,17);keep('stall',34,29)}
   for(let k=0;k<4;k++)keep('hay',east?12:34,20+k*2.3)
   // THE EAST TROUGH STANDS AT u 19 v 25, NOT u 16 v 30, AND `put` IS NOT WHAT SAVED IT. At 16,30 it
   // was half a metre inside the east column's farmhouse (tools/planted.mjs). Pushed clear along the
   // shorter axis it landed at v 28.7, which is the farmhouse's own DOORSTEP, and city/inside.js
   // stoopsIn() deletes anything solid small enough to stand in a doorway - so the fix made the
   // trough VANISH from that farm altogether, which is worse than the fault it fixed. Moved to v 25
   // it survived, and cost three sections of the roadside fence across three worlds, because u 16 is
   // 2.2 m wide and the fence line is at u 15. u 19 clears the farmhouse, the doorstep and the fence
   // line at once: 752 poles, 261 fence sections, 2288 marker posts and every bus stop, post box,
   // lay-by and boundary sign in three worlds, which is exactly what main has.
   //
   // THE LESSON IS THE NET, NOT THE NUMBER. `put` can only see what this function has already put
   // down; the stoops, the ramps and the decks are added by later passes, and the roadside kit by
   // city/verge.js afterwards. tools/planted.mjs sweeps the FINISHED chunk and sees all of them.
   put('trough',east?19:30,east?25:30);put('scarecrow',east?21:27,36)
   // The field behind the yard: three swathes of grass cut and drying, the gate the tractor goes
   // through, the footpath stile at the far corner, an ant hill in ground nobody has ploughed, and
   // the thistles the stock have left standing. All of it in the band between the barn or the diner,
   // which ends at v 24.5, and the farmhouse, which starts at v 29.5 - and at u 19 or further in,
   // for the telegraph line above.
   for(let k=0;k<3;k++)put('cutMeadow',25,25.6+k*2)
   put('fieldGate',20,26.5);put('stile',30.5,26.5)
   put('antHill',22,28.2);put('thistleClump',28,26.2)
  }else{
   for(const x of [11,15,19,29,33,37])for(let k=0;k<5;k++)keep('shrub',x,12+k*6)
   for(const x of [20,28])keep('banner',x,8)
  }
  return
 }
 for(let u=10;u<40;u+=5)for(let v=10;v<40;v+=5){
  const x=u+r()*3,y=v+r()*3
  if(j===4&&Math.abs(y-creek((i-ridgeI(seed))*48+x))<4.5)continue
  if(middle&&j===5&&(y>28||x<20&&y>11)||middle&&Math.abs(x-trailX(j,y))<6||!middle&&(Math.abs(y-24)<5||Math.abs(x-24)<5||j===5&&y>32))continue
  const tree=keep(r()<.09?'boulder':'pine',x,y)
  if(tree.type==='pine')tree.h=7+r()*10
 }
 if(middle){
  if(j===4)keep('directory',38,20,0).label='LOW FORD'
  if(j===5)keep('ramp',17,24)
  for(const v of [10,15,33,38])keep('coin',trailX(j,v),v)
 }else{
  keep('woodpile',13,20)
  if(j===5)keep('woodpile',34,28)
  if(j===5&&i===ridgeI(seed))put('directory',18,30,0).label='MICA No. 4'
 }
 // THE OPEN COUNTRY ABOVE THE FARM, and where in it a plant can actually stand.
 //
 // The tree grid below skips every cell whose x falls within five metres of 24 and every cell whose
 // y does, which is what leaves the clearing the grove track runs down. On the two outer columns
 // that is the ONLY strip of these chunks with no pine in it, so everything here is put down between
 // u 19.5 and u 28.5 and south of the track; anywhere else is a plant inside a trunk. On the middle
 // column the clear ground is the six-metre band either side of the fern trail, so the same set is
 // laid out off trailX() - which is also why the gate stands ON the trail at v 40 and the stile
 // beside it, because that is where a boundary crosses a footpath.
 //
 // Nothing goes in the creek. It runs at 26.6 to 35.4 m across these chunks with three and a half
 // metres of water either side of the line, so the two bands used here - v up to 23, and v 40 and
 // above - are dry at every x in every world.
 if(!middle){
  const row=j===4?0:1
  put('meadowGrass',20,11+row);put('meadowGrass',27.5,14.5-row);put('meadowGrass',23,18)
  put('thistleClump',25,11.5);put('thistleClump',21.5,16)
  put('gorseBush',28,11);put('gorseBush',19.8,19.5)
  put('heatherPatch',26,17.5)
  put('antHill',22,13.5)
  put('moleRun',24.5,20)
  put('rabbitWarren',27.5,21)
  put('fieldGate',22.5,9.5)
  put('stile',19.6,13)
  put('cutMeadow',24,16+row*.6)
 }else{
  for(const v of [11,17,23])put('meadowGrass',trailX(j,v)-4.6,v)
  for(const v of [14,20])put('thistleClump',trailX(j,v)+4.4,v)
  put('gorseBush',trailX(j,21)+4.9,21)
  put('heatherPatch',trailX(j,12)-4.9,12)
  put('antHill',trailX(j,19)+4.5,19)
  put('moleRun',trailX(j,16)-4.4,16)
  put('rabbitWarren',trailX(j,43)+4.6,43)
  put('fieldGate',trailX(j,40),40)
  put('stile',trailX(j,41)+4.2,41)
  put('cutMeadow',trailX(j,44)-4.8,44)
 }
}
export const creek=x=>31+3*Math.sin(x*.115)+1.4*Math.sin(x*.24)
const bed=b=>b.vines?'gravel':b.j===4?'mud':'dirt'
export function trailSurface(b,u,v,runoff=0){
 const x=b.col*48+u
 if(b.j===4&&x>8&&x<136&&Math.abs(v-creek(x))<3.5+runoff*3.2)return 'ford'
 if(b.trail==='fern'&&b.j===5&&u<17&&Math.abs(v-24)<3.5)return 'dirt'
 if(b.trail==='grove')return Math.abs(v-24)<3.5||b.col===0&&Math.abs(u-24)<3.5?bed(b):null
 return Math.abs(u-(b.vines?24:trailX(b.j,v)))<3.5?bed(b):null
}
// `wash` is city/ground.js landWash, handed in rather than imported: ground.js already imports
// wildGround from here, and importing it back makes a cycle. A cycle is survivable for a function
// declaration and a trap for everything else (AUDIT.md, "a const imported from a module you are in
// a cycle with cannot be read at the top level" - that one cost a whole run), so the dependency is
// simply not created.
export function wildGround(c,b,rect,wash){
 if(b.vines){
  rect(9,9,30,30,'#b79c58')
  // The vineyard floor was one tan rectangle thirty metres square. What is actually between the
  // rows is worked earth: dug over at the ends of the rows, trodden to dust along the middle of
  // them, and damp where the slope collects.
  wash?.(rect,'#b79c58',9.2,{damp:'#8a7442',pale:'#d8c894',bare:'#a07f4e',step:2.6})
  for(const x of [11,15,19,29,33,37])rect(x-1,9,2,30,'#687733')
 }
 const [edge,base,rut]={mud:['#664937','#926444','#674431'],dirt:['#975633','#d49661','#b4764c'],gravel:['#827562','#c4ae8c','#a39177']}[bed(b)]
 c.save()
 c.lineCap='butt'
 function track(point){
  for(const [width,color] of [[7,edge],[6.5,base],[2.9,rut],[1.45,base]]){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath()
   for(let v=-3;v<=51;v++)c.lineTo(...point(v))
   c.stroke()
  }
  for(let i=0;i<104;i++){
   const [x,y]=point(i*47%103*.46)
   rect(x+2.1*Math.sin(i*19),y+2*Math.cos(i*17),.12+i%5*.045,.16,i%3?rut:edge)
  }
 }
 if(b.trail==='fern'&&b.j===5)track(v=>[Math.min(v,17),24])
 if(b.trail==='grove'){
  track(v=>[v,24])
  if(!b.col)track(v=>[24,v])
 }else track(v=>[b.vines?24:trailX(b.j,v),v])
 if(b.j===4){
  // THE CREEK AND THE GROUND EITHER SIDE OF IT. The water was drawn straight onto the grass: four
  // bands of blue with a hard edge, as though somebody had poured a stream over a lawn. A creek in
  // a valley has a FLOODPLAIN - ground that has been under water before and shows it. So the bands
  // now start wide and dry and work in: rank wet grass, then silt, then the gravel the water has
  // sorted, and only then the creek. The widths wander along the course, because the one thing a
  // watercourse is never is a constant-width stripe.
  const start=b.col*48
  for(let i=0;i<192;i++){
   const x=start+i/4
   if(x<8||x>=136)continue
   const y=creek(x)
   // how wide the bottom is here: broad on the inside of a bend, pinched on the outside
   const spread=1+.42*Math.sin(x*.19)+.2*Math.sin(x*.47+1.3)
   for(const [r,col] of [[7.4*spread,'#6f9452'],[5.6*spread,'#7d8a56'],[4.1,'#827061'],
                         [3.5,'#93cabc'],[2.8,'#5099a3'],[1.6,'#407e91']])
    rect(i/4,y-r,.36,2*r,col)
   // gravel bars where the water drops what it is carrying, on alternate insides of the bends
   if(i%5===0){
    const side=Math.sin(x*.19)>0?1:-1
    rect(i/4,y+side*(2.9+.5*Math.sin(x*.8)),.5,.5+.4*Math.abs(Math.sin(x*1.3)),'#a99c86')
   }
   if(i%7===0)rect(i/4,y+Math.sin(x*7)*2.6,.7,.13,'#dbfcf4')
  }
 }
 c.restore()
}
// Nearby moving details share the street renderer's instanced boxes.
export function outdoors(s,g,b,ground){
 const X=b.x,Y=b.y,t=g.t,seed=g.seed
 const box=(...args)=>s.box(...args),z=(u,v)=>ground(seed,X+u,Y+v)
 if(b.trail&&b.j===4){
  for(let k=0;k<16;k++){
   const u=1+k*3+.62*Math.sin(t*2+k),x=b.col*48+u,v=creek(x)+(2.7+3*(g.world?.runoff||0))*Math.cos(k*4)
   if(x>8&&x<136)box(X+u,Y+v,z(u,v)+.065,.92,.13,.07,0xc9f6ee)
  }
 }
 if(b.trail&&b.col===0&&b.j===5){
  // An abandoned ore siding, sleepers and a pair of rusting skips.
  const part=(u,v,h,w,l,d,col)=>box(X+u,Y+v,z(u,v)+h,w,l,d,col)
  for(let i=0;i<17;i++){
   const u=5+i
   part(u,35,.08,.32,2,.17,0x694839)
   for(const d of [-.64,.64])part(u,35+d,.19,1.04,.14,.17,0x775349)
  }
  for(const u of [11,15]){
   for(const d of [-1,1])for(const e of [-1,1])part(u+d,35+e*.65,.46,.55,.22,.54,0x343038)
   part(u,35,.84,2.7,1.55,.65,0x87452f)
   part(u,35,1.38,3,1.86,.61,0xb86238)
   part(u,35,1.7,2.7,1.6,.12,0x51464a)
   for(let k=0;k<5;k++)part(u+Math.sin(k),35+.54*Math.cos(k),1.84,.58,.55,.27+k*.08,0x736967)
  }
 }
 if(b.falls){
  const top=z(24,33)+14,low=z(24,26)+.4
  for(let k=0;k<7;k++){
   const u=12+4*k,h=z(u,33)+14+2*Math.sin(2*k+seed)
   box(X+u,Y+33,h,4.15,6.3,.62,0xe6f4fe)
   for(let j=0;j<3;j++)box(X+u,Y+30,h-2-j*4,4.1,1.1+Math.sin(j+k)*.8,3.95,[0x667583,0x798891,0x485a67][(j+k)%3])
  }
  for(let k=0;k<9;k++){
   const u=20+k,hi=top+Math.sin(k*.4)*.6
   box(X+u,Y+29,(hi+low)/2,1.04,1.7,hi-low, [0x74d6e8,0xb8f4ff,0x54b9d8][k%3])
   for(let j=0;j<3;j++){
    const phase=(t*.83+j/3+k*.39)%1
    box(X+u,Y+28-phase,hi-(hi-low)*phase*phase,.55,.54,1+phase,0xecffff)
   }
   for(let j=0;j<6;j++){
    const v=27-j*1.25
    box(X+u,Y+v,z(u,v)+.1,1.12,1.5,.45,j<2?0x98e9f5:0x48a7c2)
   }
   const p=(t*1.6+k*.37)%1
   box(X+u,Y+27-p*3,z(u,27)+.6+Math.sin(p*3.14)*1.6,.8,.74,.62,0xfaffff)
  }
  for(let k=0;k<14;k++){
   const u=17+k,v=20+Math.sin(k)*1.2
   box(X+u,Y+v,z(u,v)+.25,1.2,1.3,.6+k%3*.28,k%2?0x62767d:0x8b9b9c)
  }
 }
 if(b.vines){
  for(const u of [11,15,19,29,33,37]){
   for(const v of [10,24,38])box(X+u,Y+v,z(u,v)+.85,.17,.17,1.7,0x754933)
   for(let k=0;k<9;k++){
    const v=12+k*3,h=z(u,v)
    box(X+u,Y+v,h+1,.94,3.18,.78,k%2?0x659139:0x80a440)
    box(X+u+(u<24?.51:-.51),Y+v,h+.84,.23,.32,.37,0x61385f)
   }
  }
 }
 if(b.trail==='grove'){
  // Deer bound along a clearing, away from a nearby car.
  for(let k=0;k<2;k++){
   const phase=t*.43+b.i+k*.37,u=24+11*Math.sin(phase),dir=Math.cos(phase)>0?1:-1
   const v=23+k*2.3+Math.tanh(Y+24-g.p.y)*Math.max(0,2-Math.hypot(g.p.x-X-u,g.p.y-Y-24)*.1)
   const h=z(u,v)+Math.abs(Math.sin(phase*9))*.13
   const part=(a,b,c,w,l,d,col)=>box(X+u+dir*a,Y+v+b,h+c,w,l,d,col)
   part(0,0,.91,1.34,.48,.61,0xb47644)
   part(-.68,0,1.04,.22,.28,.28,0xf7e5c5)
   part(.57,0,1.27,.35,.36,.68,0x955631)
   part(.77,0,1.61,.58,.36,.32,0xbf8452)
   for(const side of [-1,1]){
    part(.59,side*.15,1.85,.14,.11,.27,0x804624)
    for(const leg of [-1,1])part(leg*(.46+side*Math.sin(phase*9)*.19),side*.16,.36,.13,.13,.72,0x573c30)
   }
  }
 }
 if(b.mtn?.summit||b.vines){
  for(let k=0;k<5;k++){
   const a=t*.31+k*.32,u=24+Math.cos(a)*(22+k),v=24+Math.sin(a)*(22+k)
   for(const d of [-1,1])box(X+u+d*.46,Y+v,z(24,24)+18+k*.45+d*Math.sin(6*t+k)*.08,.91,.24,.14,0x344358,d*.38)
  }
 }
}
