// Going inside (PLAN-WORLD stage 2): walk up to a building, press E and you're in - a house's rooms, a shop's aisles,
// a diner, a saloon, offices, the police station's cells, a hospital's ward (its beds heal you), a haunted house, a
// castle's great hall, and down the corridors of a pyramid to its treasure chamber. Cash to find inside; the way out
// by the door you came in.
//
// An inside is built when someone first goes in, as ordinary items of the building's chunk, deep under it (300 m
// down, so nothing outside meets it): its floors are decks (roads.js spans - what you stand on), its walls and
// ceilings solid blocks with a bottom (z0), its furniture blocks too. Everything that already knows about decks and
// heights - walking, shooting, the cars, the camera - works inside without knowing it's inside. o.inner marks them
// (no shadows on the street above, not on the 2D view); o.g is the ground at the item's middle, as for decks.
import {ground} from './terrain.js'
// what's inside each kind of building
export const ENTER={pyramid:'tomb',minipyramid:'tomb',house:'home',cabin:'home',tudor:'home',farmhouse:'home',gable:'home',
 ginger:'home',barn:'barn',shop:'shop',mart:'shop',diner:'diner',saloon:'saloon',office:'office',school:'office',
 firehall:'office',barracks:'office',policehq:'police',hospital:'hospital',haunted:'haunted',keep:'hall',skyscraper:'tower',roofdoor:'tower'}
const H=4.2
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
// the building beside a walker that has a way in (within 1.4 m of its walls, outside them), or null
export function doorNear(g,w){
 if(w.inside)return null
 let best=null,bd=1.4
 for(const o of g.world.near(w.x,w.y,4)){
  // (at its foot - or a skyscraper's roof door, up on its roof)
  if(o.gone||!o.block||!ENTER[o.type]||Math.abs(w.z-(o.z0||0))>1.2)continue
  const dx=Math.max(0,Math.abs(w.x-o.x)-o.w/2),dy=Math.max(0,Math.abs(w.y-o.y)-o.l/2),d=Math.hypot(dx,dy)
  if(d<bd){bd=d;best=o}
 }
 return best
}
// inside, by the way out?
export function exitNear(g,w){const r=w.inside;return r&&r.exit&&Math.hypot(w.x-r.exit.x,w.y-r.exit.y)<2.3?r:null}
// in a tower (a skyscraper): by the lifts, or the stairs up or down? ['lift'|'up'|'down', rec] or null
export function towerNear(g,w){
 const r=w.inside;if(!r?.tower)return null
 for(const k of ['lift','up','down'])if(r[k]&&Math.hypot(w.x-r[k].x,w.y-r[k].y)<1.8)return [k,r]
 return null
}
// a skyscraper's roof (and its items: the roof's floor, the stair hut with its door down, a helicopter on the helipad)
export function roofOf(seed,o){
 const G=ground(seed,o.x,o.y),top=o.h+.1,rw=o.w*.62,id=o.id
 o.g=G     // (its height from the ground at its middle, as the roof's: roads.js deckFloor, game.js collisions)
 return [
  {id:id+'/roof',owner:o.owner,type:'span',x:o.x,y:o.y,w:rw-.4,l:rw-.4,ax:'y',a0:G+top,a1:G+top,g:G,h:top,floor:'#5d6476',roof:o.id,block:false},
  {id:id+'/hut',owner:o.owner,type:'roofdoor',x:o.x+rw/2-2.2,y:o.y+rw/2-2.2,w:3,l:3,g:G,z0:o.h,h:o.h+2.6,block:true,mat:'stone',tower:o.id},
  {id:id+'/heli',owner:o.owner,type:'vehicle',model:'heli',x:o.x-1,y:o.y-1.2,z:top,dir:.6,w:3,l:8,h:3,block:false}
 ]
}
// ---------------------------------------------------------------- the layouts (metres, round the building's middle)
// rooms [x0,y0,x1,y1,floor,wall,name]; links: doorways between rooms [room a, room b, x, y]; the way in on room 0's
// south wall at x; furniture boxes; cash; beds that heal
const P={wood:'#a8764a',dark:'#6b4a33',white:'#f2efe6',red:'#d8473d',blue:'#3f6fb0',green:'#4f9a5a',gold:'#e8b93a',steel:'#9aa3ad',black:'#2a2a33'}
function layout(kind,o,level=0,top=0){
 const L={rooms:[],links:[],door:0,furn:[],cash:[],beds:[],glow:[]}
 const room=(x0,y0,x1,y1,floor,wall,name)=>{L.rooms.push([x0,y0,x1,y1,floor,wall,name]);return L.rooms.length-1}
 // a piece of furniture: boxes [x,y,z,w,l,h,col] round its own middle; solid ones you bump into
 const F=(x,y,w,l,h,parts,solid=true)=>L.furn.push({x,y,w,l,h,parts,solid})
 const box=(x,y,w,l,h,col,solid=true)=>F(x,y,w,l,h,[[0,0,0,w,l,h,col]],solid)
 const table=(x,y,w,l,col=P.wood)=>F(x,y,w,l,.8,[[0,0,.72,w,l,.08,col],...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>[a*(w/2-.1),b*(l/2-.1),0,.1,.1,.72,shade(col)])])
 const chair=(x,y,col=P.dark)=>F(x,y,.5,.5,1,[[0,0,.42,.5,.5,.08,col],[0,.21,.5,.5,.08,.5,col]],false)
 const shelf=(x,y,w,l,col)=>F(x,y,w,l,1.9,[[0,0,0,w,l,.12,P.dark],[0,0,.65,w,l,.06,P.dark],[0,0,1.3,w,l,.06,P.dark],[0,0,1.84,w,l,.06,P.dark],...Array.from({length:Math.round(w*1.6)},(_,k)=>[-w/2+.3+k*(w-.6)/Math.max(1,Math.round(w*1.6)-1),0,.12+(k%3)*.65,.28,l*.7,.4,['#e8473d','#f2af39','#3f6fb0','#4f9a5a','#c74c69'][k%5]])])
 const lamp=(x,y,col='#ffd78a')=>{F(x,y,.3,.3,2.6,[[0,0,0,.12,.12,2.2,P.steel],[0,0,2.2,.4,.4,.35,col]],false);L.glow.push([x,y,2.4,col])}
 const torch=(x,y)=>{F(x,y,.2,.2,2.2,[[0,0,1.5,.14,.14,.5,P.dark],[0,0,2,.26,.26,.3,'#ffb03a']],false);L.glow.push([x,y,2.15,'#ff9a3c'])}
 const plant=(x,y)=>F(x,y,.6,.6,1.4,[[0,0,0,.5,.5,.5,'#b5643c'],[0,0,.5,.7,.7,.8,'#4f9a5a']],false)
 // the same palettes the street crowd is drawn from (streets.js person), so indoors and out agree
 const SHIRT=['#e45061','#39bbc2','#efe4ca','#7363ba','#ffaf2b','#296381','#ef8a65']
 const SKIN=['#ac6747','#ffcf9e','#8b513a','#e6a476']
 // somebody sitting at a desk, facing `dir` (1 = away from you down the floor, -1 = towards you)
 const seated=(x,y,n,dir=1)=>{
  const sh=SHIRT[n%7],sk=SKIN[(n>>>3)%4],hair=n%3?'#433032':'#d99139'
  F(x,y,.52,.52,1.5,[
   [0,0,.44,.46,.42,.5,sh],                    // torso, sitting
   [0,0,.94,.4,.4,.34,sk],                     // head
   [0,0,1.13,.44,.44,.13,hair],
   [-.3,dir*.1,.6,.14,.4,.13,sh],              // arms forward onto the desk
   [.3,dir*.1,.6,.14,.4,.13,sh],
   [0,-dir*.26,.2,.4,.2,.26,'#39415a'],        // legs under it
  ],false)
 }
 // and somebody on their feet, mid-stride, for a lobby or a corridor
 const standing=(x,y,n)=>{
  const sh=SHIRT[n%7],sk=SKIN[(n>>>3)%4],hair=n%3?'#433032':'#d99139'
  F(x,y,.5,.5,1.75,[
   [0,0,.82,.44,.38,.56,sh],
   [0,0,1.38,.4,.4,.34,sk],
   [0,0,1.57,.44,.44,.13,hair],
   [-.28,0,.86,.13,.13,.5,sh],[.28,0,.86,.13,.13,.5,sh],
   [-.12,n%2?.1:-.1,0,.17,.22,.84,'#39415a'],[.12,n%2?-.1:.1,0,.17,.22,.84,'#39415a'],
  ],false)
 }
 if(kind==='home'||kind==='barn'){
  const a=room(-7,-6,7,1,kind==='barn'?'#b08a5a':'#c9a27a','#f4e6c8','Living room'),k=room(-7,1,0,6,'#e8e2d4','#e9f1f4','Kitchen'),b=room(0,1,7,6,'#9fb0c9','#f6e1e1','Bedroom')
  L.links.push([a,k,-3.5,1],[a,b,3.5,1])
  if(kind==='barn'){for(let n=0;n<5;n++)box(-5.5+n*1.4,-4.5,1.2,1,.9,'#efbc5c');box(4.5,-3,2.4,1.6,1.4,P.red)}
  else{
   F(-3,-4.4,3.4,1,1,[[0,0,0,3.4,1,.45,P.blue],[0,.38,.45,3.4,.24,.55,P.blue],[-1.6,0,.45,.2,1,.3,P.blue],[1.6,0,.45,.2,1,.3,P.blue]])
   box(-3,-1.2,1.6,.8,.42,P.wood);F(-3,.5,2.2,.35,1.6,[[0,0,0,2.2,.35,.5,P.dark],[0,0,.5,1.8,.1,1,P.black]]);F(-3,-2.9,4,3,.02,[[0,0,0,4,3,.02,'#c74c69']],false)
   plant(5.8,-4.8);lamp(5.8,-.6)
  }
  F(-6.4,3.5,1,4,.95,[[0,0,0,1,4,.9,P.white],[0,0,.9,1.04,4.04,.06,'#9aa3ad']]);box(-4.5,5.4,.9,.8,1.9,P.white);table(-2.6,3.4,1.4,1.4);chair(-2.6,2.4);chair(-2.6,4.4)
  seated(-2.6,2.4,hash(o.id+'staff'),1)
  F(4.5,4,2,2.6,.6,[[0,0,0,2,2.6,.45,P.white],[0,.9,.45,2,.6,.25,'#ffffff'],[0,-.4,.45,2.04,1.6,.12,'#c74c69'],[0,1.3,0,2,.12,1.1,P.dark]])
  box(1.2,5.4,1.4,.7,2,P.dark);L.cash.push([5.9,2.2],[-6.2,1.8])
 }else if(kind==='shop'||kind==='diner'||kind==='saloon'){
  const a=room(-8,-6,8,3,kind==='saloon'?'#8a5a36':kind==='diner'?'#e9e4dc':'#d9dde2',kind==='saloon'?'#a8764a':kind==='diner'?'#f2c6c2':'#f2efe6',kind==='saloon'?'Saloon':kind==='diner'?'Diner':'Shop')
  const back=room(-8,3,8,6,'#a9a29a','#d9d2c4','Back room');L.links.push([a,back,5,3])
  if(kind==='shop'){standing(5.6,-3.1,hash(o.id+'till'))
   for(const y of [-2.6,-.2])for(const x of [-4.5,.5])shelf(x,y,4,.8,P.wood);F(5.6,-4.2,2.4,1,1.05,[[0,0,0,2.4,1,1,o.shop?.color??P.red],[0,0,1,2.44,1.04,.06,P.white],[.6,0,1.06,.5,.4,.3,P.black]]);box(-7.4,1.6,1,1.6,1.9,'#bfe4ef')}
  if(o.type==='mart'){
   L.rooms[0][6]='Corner Mart'
   for(let k=0;k<3;k++)F(-7.1,-3.25+k*1.54,1,1.42,2.3,[[0,0,0,1,1.42,2.3,'#244054'],[.52,0,1,.08,1.28,1.15,'#67cee1'],[.57,0,2.06,.05,1.23,.12,'#e3ffff']])
   for(let i=0;i<4;i++)box(4.75+i*.32,-4.24,.19,.21,1.34,['#f14f44','#fcaf28','#43ad93','#8860c4'][i],false)
   lamp(6.9,-3.8,'#66ecff')
  }
  if(kind==='diner'){standing(-2,-.3,hash(o.id+'cook'));standing(2.4,-3.4,hash(o.id+'cust'))
   F(-2,-1.5,8,1,1.05,[[0,0,0,8,1,1,o.shop?.color??P.red],[0,0,1,8.1,1.1,.07,P.white]]);for(let n=0;n<6;n++)F(-5.5+n*1.4,-2.5,.5,.5,.7,[[0,0,0,.12,.12,.6,P.steel],[0,0,.6,.5,.5,.12,o.shop?.color??P.red]],false)
   for(const x of [-5,0,5])for(const y of [1.3]){table(x,y,1.4,.9,P.white);F(x,y-.95,1.4,.5,1,[[0,0,0,1.4,.5,.45,o.shop?.color??P.red],[0,-.2,.45,1.4,.14,.55,o.shop?.color??P.red]]);F(x,y+.95,1.4,.5,1,[[0,0,0,1.4,.5,.45,o.shop?.color??P.red],[0,.2,.45,1.4,.14,.55,o.shop?.color??P.red]])}}
  if(kind==='saloon'){standing(-3,2.6,hash(o.id+'bar'));standing(1.8,-1.2,hash(o.id+'drink'))
   F(-3,1.8,9,1,1.1,[[0,0,0,9,1,1.05,P.dark],[0,0,1.05,9.1,1.1,.08,P.wood]]);F(-3,2.7,9,.4,2.4,[[0,0,0,9,.4,2.4,'#5a3d28'],...Array.from({length:12},(_,k)=>[-4+k*.72,-.05,1.4,.12,.3,.35,['#7cc35a','#c9a24a','#8a3a2a'][k%3]])]);for(const x of [-4,1])table(x,-2.5,1.5,1.5);
   F(6.4,-3.5,2,1.2,1.3,[[0,0,0,2,1.2,1.2,P.black],[0,-.45,.75,1.9,.25,.08,P.white]]);for(const x of [6.8])box(x,1.5,.9,.9,1.1,'#8b5a36')}
  box(-6,4.6,1.4,1,1,P.steel);box(-3.5,4.8,1,1,1,'#b08a5a');L.cash.push([-6,4.6+.9],[6.5,4.5]);lamp(-7.3,-5.3)
 }else if(kind==='office'||kind==='police'){
  const police=kind==='police'
  const a=room(-8,-6,8,0,'#b9c0c9',police?'#dde6f0':'#e9eef2',police?'Front desk':'Lobby'),b=room(-8,0,2,7,'#a7aeb8','#e9eef2',police?'Squad room':'Offices'),c=room(2,0,8,7,police?'#8f949c':'#c9b18c',police?'#c5cbd3':'#f2e8d6',police?'Cells':'Vault')
  L.links.push([a,b,-4,0],[a,c,5,0],[b,c,2,4])
  F(0,-3.2,5,1,1.1,[[0,0,0,5,1,1.05,police?P.blue:P.wood],[0,0,1.05,5.1,1.1,.07,P.white]]);plant(-7.2,-5.2);plant(7.2,-5.2);lamp(-7.3,-1)
  standing(0,-2.1,hash(o.id+'front'))                       // behind the front desk
  for(const [x,y] of [[-6,2.5],[-2.5,2.5],[-6,5.3],[-2.5,5.3]]){table(x,y,1.8,1,'#8a94a3');F(x,y,.6,.4,1.25,[[0,0,.8,.55,.12,.45,P.black]],false);chair(x,y-.9)
   const who=hash(o.id+'d'+x+y); if(who%4)seated(x,y-.9,who>>>3,1)}
  if(police){for(const x of [3.5,6.5]){F(x,4,2.6,.15,3.3,Array.from({length:9},(_,k)=>[-1.2+k*.3,0,0,.07,.07,3.3,P.steel]),true);box(x,6.2,1.6,.6,.5,'#c9c2b2')}box(7.2,1,.8,.8,1.4,P.steel)}
  else{box(5,5.6,2.4,1.2,2,P.steel);F(5,4.95,.3,.15,.3,[[0,0,1,.3,.15,.3,P.gold]],false)}
  L.cash.push([police?7.3:5,police?1.9:3.8],[police?-7.2:4,police?6.3:3.8])
 }else if(kind==='hospital'){
  const a=room(-9,-6,9,0,'#e4ecef','#f4f8fa','Reception'),b=room(-9,0,9,7,'#d9e6ea','#eef5f7','Ward')
  L.links.push([a,b,0,0])
  standing(0,-1.9,hash(o.id+'nurse'));standing(-5.4,-1.4,hash(o.id+'wait'))
  seated(5,4.8,hash(o.id+'bed'),1)
  F(0,-3,6,1,1.1,[[0,0,0,6,1,1.05,'#4fb3c9'],[0,0,1.05,6.1,1.1,.07,P.white]]);for(const x of [-6,6])F(x,-4.6,3,.6,.9,[[0,0,0,3,.6,.45,'#4fb3c9'],[0,.22,.45,3,.16,.45,'#4fb3c9']])
  for(const x of [-7,-3.5,0,3.5,7]){F(x,4.8,1.2,2.4,.9,[[0,0,0,1.2,2.4,.55,P.white],[0,.8,.55,1.1,.6,.18,'#ffffff'],[0,-.3,.55,1.22,1.4,.1,'#7fc3e6'],[0,1.18,0,1.2,.08,1.1,P.steel]]);L.beds.push([x,4.8])}
  F(-8.3,-5.4,.6,.6,2,[[0,0,0,.6,.6,2,P.white],[0,-.31,1.4,.4,.02,.12,P.red],[0,-.31,1.4,.12,.02,.4,P.red]]);lamp(8.3,-5.3)
 }else if(kind==='haunted'){
  const a=room(-7,-6,7,1,'#3a3344','#4a3f5c','Hall'),b=room(-7,1,0,7,'#2e2a36','#3d3449','Library'),c=room(0,1,7,7,'#33293a','#4a2f3f','The room at the end')
  L.links.push([a,b,-3.5,1],[a,c,3.5,1])
  for(const x of [-5,5])F(x,-3,1,1,3.2,[[0,0,0,1,1,3.2,'#5a4f6a'],[0,0,3.2,1.2,1.2,.2,'#6a5f7a']]);torch(-6.6,-5.6);torch(6.6,-5.6)
  for(const y of [3,5.5])shelf(-3.5,y,5,.7,'#4a3a2a');F(3.5,4,1.1,2.4,.7,[[0,0,0,1.1,2.4,.6,'#2a1e18'],[0,0,.6,1.2,2.5,.1,'#4a3226']])
  F(5.8,6.2,.8,.5,2.2,[[0,0,0,.8,.5,2,'#e6e9f2'],[0,-.27,1.6,.4,.02,.18,'#1a1a1a']],false);L.glow.push([5.8,6,1.8,'#cfe6ff'])
  for(let n=0;n<6;n++)F(-6.6+(n%2)*13.2,-4+n*2,.1,.9,.9,[[0,0,2.4,.04,.9,.9,'#d9d9e6']],false)
  L.cash.push([3.5,4],[-6.2,6.2],[6.3,-1])
 }else if(kind==='tower'){
  // a skyscraper's floor: the lobby (level 0: reception, the way out) or offices; the lift lobby; the stairwell
  const lobby=level===0
  const a=room(-9,-9,9,3,lobby?'#d9d4c8':'#b9c3cf',lobby?'#ece6da':'#e9eef2',lobby?'Lobby':'Floor '+level),b=room(-9,3,3,9,'#c9ccd2','#dfe3e8','Lifts'),c=room(3,3,9,9,'#9aa0a8','#cfd3d8',level===top?'Stairs (up to the roof)':'Stairs')
  L.links.push([a,b,-3,3],[a,c,6,3],[b,c,3,6]);L.door=lobby?0:-1
  for(const x of [-7.2,-4.2,-1.2])F(x,8.75,2,.3,2.6,[[0,0,0,2,.3,2.6,'#8d949c'],[0,-.16,0,1.7,.02,2.4,'#b9c0c8'],[0,-.17,.05,.03,.02,2.3,'#6b7380'],[.95,-.17,1.3,.12,.02,.25,'#ffd23f']])
  F(-4.2,4.2,1.2,.5,1,[[0,0,0,1.2,.5,1,'#6b7380']],false)
  for(let k=0;k<6;k++)F(8.4,4.4+k*.75,1.2,.75,.25*(k+1),[[0,0,0,1.2,.75,.25*(k+1),'#b5b0a4']],false)
  F(6,8.85,2.6,.1,.5,[[0,0,2.2,1,.06,.4,'#2f9e44'],[-.2,-.04,2.3,.5,.02,.2,'#ffffff'],[1.2,0,2.2,1,.06,.4,level?'#d8473d':'#2f9e44']],false)
  if(lobby){seated(0,-2.6,hash(o.id+'rec'),-1)
   for(let k=0;k<3;k++){const w=hash(o.id+'lob'+k);standing(-6+(w%11),-6+(w>>>5)%7,w>>>9)}
   F(0,-3.5,6,1.2,1.15,[[0,0,0,6,1.2,1.1,'#2f3a4f'],[0,0,1.1,6.1,1.3,.08,'#e8e2d4']]);for(const x of [-7,7])F(x,-7,2.6,1,1,[[0,0,0,2.6,1,.45,'#3d6b8a'],[0,.4,.45,2.6,.2,.5,'#3d6b8a']]);plant(-8.2,2);plant(8.2,-8.2);F(0,2.7,8,.2,3,[[0,0,.6,8,.2,2.2,'#c9a86a']],false)}
  else{let d=0;for(const x of [-6,-2,2,6])for(const y of [-6.5,-2.5]){table(x,y,2.4,1.2,'#e8e2d4');F(x,y,.7,.4,1.3,[[0,0,.8,.65,.1,.45,P.black]],false);chair(x,y-1)
   // most desks are worked at; a floor with every seat filled looks staged, and an empty one is what
   // this was before
   const who=hash(o.id+'w'+level+d)
   if(who%5)seated(x,y-1,who>>>3,1)
   d++}plant(8.2,-8.2);L.cash.push([level%2?-8:8,1.6])}
  lamp(-8.3,-8.3)
  L.lift=[-4.2,7.2];L.up=level<top?[7.8,8]:level===top?[7.8,8]:null;L.down=level>0?[4.2,8]:null
 }else if(kind==='hall'){
  const a=room(-9,-7,9,6,'#8f8a80','#b9b2a4','Great hall');L.door=0
  for(const x of [-6,-2,2,6])for(const y of [-3,2])F(x,y,.9,.9,H,[[0,0,0,.9,.9,H,'#a39b8c']])
  F(0,-.5,2.4,8,.82,[[0,0,.75,2.4,8,.08,P.wood],...[-3.5,0,3.5].flatMap(y=>[[-.9,y,0,.15,.15,.75,P.dark],[.9,y,0,.15,.15,.75,P.dark]])])
  F(0,4.8,1.6,1.2,2.4,[[0,0,0,1.8,1.4,.3,P.red],[0,0,.3,1.2,1,.5,P.gold],[0,.4,.8,1.2,.25,1.6,P.gold],[0,0,.8,1.1,.9,.1,P.red]])
  for(const x of [-8.6,8.6])for(const y of [-4,0,4])F(x,y,.1,1,2,[[0,0,1.2,.06,1,1.8,x<0?P.red:P.blue]],false)
  torch(-8.6,-6.4);torch(8.6,-6.4);torch(-8.6,5.4);torch(8.6,5.4);L.cash.push([0,4],[-8,5],[8,-6])
 }else{
  // a pyramid: a narrow passage in, an antechamber with pillars, a long corridor, the treasure chamber
  const big=o.type==='pyramid',s=big?1:.7
  const a=room(-1.6,-14*s,1.6,-5*s,'#c8a86a','#b8945a','Passage'),b=room(-6*s,-5*s,6*s,3*s,'#c0a062','#c79f5f','Antechamber')
  const c=room(6*s,-1.2,15*s,1.8,'#b89858','#b08a50','Corridor'),d=room(15*s,-6*s,25*s,6*s,'#d6b46c','#c8a060','Treasure chamber')
  L.links.push([a,b,0,-5*s],[b,c,6*s,.3],[c,d,15*s,.3]);L.door=0
  for(const x of [-3.5*s,3.5*s])for(const y of [-2.5*s,1*s])F(x,y,1,1,H,[[0,0,0,1,1,H,'#d9b878'],[0,0,H-.4,1.3,1.3,.4,'#b8945a']])
  for(const y of [-12*s,-8*s])torch(-1.4,y);torch(-5.7*s,-4.6*s);torch(5.7*s,-4.6*s);torch(10*s,1.6)
  for(const x of [17*s,23*s])for(const y of [-5.5*s,5.5*s])torch(x,y)
  F(20*s,0,1.6,3.2,1.2,[[0,0,0,1.8,3.4,.3,'#8a6a30'],[0,0,.3,1.6,3.2,.8,P.gold],[0,-1.2,1.1,1.2,.8,.3,'#2f8fb0'],[0,0,1.1,1.5,2.2,.15,'#c9a24a']])
  for(const y of [-4.5*s,4.5*s])F(24*s,y,1,1,2.6,[[0,0,0,1,1,.4,'#8a6a30'],[0,0,.4,.6,.7,1.6,'#2a2a33'],[0,0,2,.8,.5,.6,P.gold]])
  for(let n=0;n<4;n++)box(17*s+n*1.6,-5*s,1.1,.8,.5+.2*n,P.gold,false)
  L.cash.push([18*s,3*s],[22*s,-3*s],[23*s,3*s],[17*s,-3*s],[-4*s,2*s],[11*s,.3])
 }
 // (roomier than the buildings look from outside - there's a camera in here too: everything spread out by S, the
 //  furniture itself the same size)
 const S=kind==='tomb'||kind==='tower'?1:kind==='hall'?1.15:1.35
 for(const r of L.rooms)for(let k=0;k<4;k++)r[k]*=S
 for(const k of L.links){k[2]*=S;k[3]*=S}
 for(const f of L.furn){f.x*=S;f.y*=S}
 for(const list of [L.cash,L.beds,L.glow])for(const p of list){p[0]*=S;p[1]*=S}
 L.doorX=L.door<0?0:(L.rooms[L.door][0]+L.rooms[L.door][2])/2
 return L
}
const shade=c=>{const n=parseInt(c.slice(1),16),k=.75;return '#'+[16,8,0].map(s=>Math.round(((n>>s)&255)*k).toString(16).padStart(2,'0')).join('')}
// ---------------------------------------------------------------- built into the world
// the inside of building o (made the first time anyone goes in): its items, put in its chunk; where you come in,
// where the way out is, where outside you come back out
 // (a skyscraper has floors: level 0 its lobby, up to `top`, each its own inside, 9 m apart down there)
export const floorsOf=o=>Math.max(4,Math.min(10,Math.round(o.h/6)))
export function build(world,o,level=0){
 const have=world.insides||(world.insides=new Map),key=o.id+(level?'#'+level:'')
 if(have.has(key))return have.get(key)
 const b=world.chunks.get(o.owner);if(!b)return null
 const seed=world.seed,kind=o.shop?(['food','coffee'].includes(o.shop.kind)?'diner':'shop'):ENTER[o.type],top=kind==='tower'?floorsOf(o):0,L=layout(kind,o,level,top)
 if(o.shop)L.rooms[0][6]=o.shop.name
 const FA=ground(seed,o.x,o.y)-300-(hash(o.id)%6)*9-level*9,items=[];let n=0
 const G=(x,y)=>ground(seed,x,y)
 const put=it=>{it.id=o.id+'/in'+(level?level+'.':'')+(n++);it.owner=o.owner;it.inner=true;items.push(it);return it}
 // (a block from the floor up to h, as the walls and furniture are: z0/h above the ground at its middle)
 const solid=(x,y,w,l,z0,z1,type,extra)=>{const g=G(x,y);return put({type,x,y,w,l,g,z0:FA+z0-g,h:FA+z1-g,base:FA-g,block:true,mat:'stone',...extra})}
 const X=x=>o.x+x,Y=y=>o.y+y
 for(const [x0,y0,x1,y1,floor,wall] of L.rooms){
  const cx=X((x0+x1)/2),cy=Y((y0+y1)/2),g=G(cx,cy)
  put({type:'span',x:cx,y:cy,w:x1-x0,l:y1-y0,ax:'y',a0:FA,a1:FA,g,h:FA-g,block:false,floor})
  solid(cx,cy,x1-x0+.6,y1-y0+.6,H,H+.18,'iceil',{col:shade(wall)})
 }
 // the walls: each room's four sides, gaps for the doorways (1.7 m) and the way in
 L.rooms.forEach(([x0,y0,x1,y1,,wall],ri)=>{
  const gaps=L.links.filter(k=>k[0]===ri||k[1]===ri).map(k=>[k[2],k[3]])
  if(ri===L.door)gaps.push([L.doorX,y0])
  for(const [ax,a,b0,b1,along,out] of [['y',y0,x0,x1,'x',-.15],['y',y1,x0,x1,'x',.15],['x',x0,y0,y1,'y',-.15],['x',x1,y0,y1,'y',.15]]){
   const cuts=gaps.filter(([gx,gy])=>ax==='y'?Math.abs(gy-a)<.01:Math.abs(gx-a)<.01).map(([gx,gy])=>along==='x'?gx:gy).sort((p,q)=>p-q)
   let s=b0-.3
   for(const c of [...cuts,b1+.3+.85]){
    const e=Math.min(c-.85,b1+.3)
    if(e-s>.05){const m=(s+e)/2;if(ax==='y')solid(X(m),Y(a+out),e-s,.3,0,H,'iwall',{col:wall});else solid(X(a+out),Y(m),.3,e-s,0,H,'iwall',{col:wall})}
    // (over each doorway, the wall goes on above the door)
    if(c<b1+.3){if(ax==='y')solid(X(c),Y(a+out),1.75,.3,2.65,H,'iwall',{col:wall});else solid(X(a+out),Y(c),.3,1.75,2.65,H,'iwall',{col:wall})}
    s=c+.85
   }
  }
 })
 // the door you came in by (shut behind you: press E by it to go out) - a tower's upper floors have none
 const r0=L.rooms[Math.max(0,L.door)],ex=X(L.doorX),ey=Y(r0[1])
 if(L.door>=0)solid(ex,ey-.15,1.9,.2,0,2.6,'idoor')
 for(const f of L.furn){const g=G(X(f.x),Y(f.y));put({type:'ifurn',x:X(f.x),y:Y(f.y),w:f.w,l:f.l,g,base:FA-g,z0:FA-g,h:FA-g+f.h,parts:f.parts,block:f.solid,mat:f.solid?'stone':undefined})}
 for(const [x,y,z,col] of L.glow){const g=G(X(x),Y(y));put({type:'iglow',x:X(x),y:Y(y),w:.1,l:.1,g,base:FA-g,z,col,h:FA-g+z,block:false})}
 for(const [x,y] of L.cash){const g=G(X(x),Y(y));put({type:'coin',x:X(x),y:Y(y),w:1.2,l:1.2,h:.6,g,z:FA-g,block:false})}
 // (cash already picked up stays picked up: the world's changes, as for everything else)
 for(const it of items){Object.assign(it,world.changes.get(it.id));b.items.push(it);if(!it.gone)world.place(it)}
 const rec={o,kind,FA,items,rooms:L.rooms.map(([x0,y0,x1,y1,,,name])=>({x0:X(x0),y0:Y(y0),x1:X(x1),y1:Y(y1),name})),links:L.links.map(([a,c,x,y])=>({a,b:c,x:X(x),y:Y(y)})),
  entry:{x:ex,y:ey+1.4},exit:L.door>=0?{x:ex,y:ey+.6}:null,beds:L.beds.map(([x,y])=>({x:X(x),y:Y(y)})),title:L.rooms[0][6]}
 if(kind==='tower'){rec.tower={o,level,top};for(const k of ['lift','up','down'])rec[k]=L[k]?{x:X(L[k][0]),y:Y(L[k][1])}:null}
 have.set(key,rec);b.insides=(b.insides||0)+1
 return rec
}
// which room of an inside a point is in (-1: none)
export const roomAt=(rec,x,y)=>rec.rooms.findIndex(r=>x>=r.x0-.2&&x<=r.x1+.2&&y>=r.y0-.2&&y<=r.y1+.2)
// the next doorway on the way from room a to room b (a breadth-first search over the doorways), or null
export function via(rec,a,b){
 if(a===b||a<0||b<0)return null
 const prev=new Map([[a,null]]),q=[a]
 while(q.length){const r=q.shift();if(r===b)break;for(const k of rec.links){const n=k.a===r?k.b:k.b===r?k.a:-1;if(n>=0&&!prev.has(n)){prev.set(n,{r,k});q.push(n)}}}
 if(!prev.has(b))return null
 let r=b,step=null;while(prev.get(r)){step=prev.get(r);if(step.r===a)return step.k;r=step.r}
 return step?.k||null
}
