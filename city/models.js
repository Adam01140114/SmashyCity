import * as heights from './hills.js'
import {hours} from './shops.js'
import {parkedModel,streetProp} from './curb.js'
import {discoveryProp} from './discovery.js'
import * as northCoast from './scenic.js'
import {landmark} from './wilds.js'
import {vergeModel} from './verge.js'
import {railModel} from './rail.js'
import {canalModel} from './canal.js'
import {treesModel} from './models-trees.js'
import {trees2Model} from './models-trees2.js'
import {rockModel} from './models-rock.js'
import {shoreModel} from './models-shore.js'
import {nCoastModel} from './models-n-coast.js'
import {nRockModel} from './models-n-rock.js'
import {landformModel} from './models-landform.js'
import {volcanicModel} from './models-volcanic.js'
import {plantingModel} from './models-planting.js'
import {groundcoverModel} from './models-groundcover.js'
import {farmModel} from './models-farm.js'
import {gardenModel} from './models-garden.js'
import {streetlightsModel} from './models-streetlights.js'
import {signsModel} from './models-signs.js'
import {streetfurnitureModel} from './models-streetfurniture.js'
import {barriersModel} from './models-barriers.js'
import {homesModel} from './models-homes.js'
import {shopsModel} from './models-shops.js'
import {towersModel} from './models-towers.js'
import {industrialModel} from './models-industrial.js'
import {spansModel} from './models-spans.js'
import {pickupsModel,cashModel,medkitModel} from './models-pickups.js'
import {cargoModel} from './models-cargo.js'
import {campModel} from './models-camp.js'
import {sweetsModel} from './models-sweets.js'
import {railyardModel} from './models-rail.js'
import {venuesModel} from './models-venues.js'
import {interiorpropsModel} from './models-interiorprops.js'
import {campfireModel} from './models-campfire.js'
import {alpineModel} from './models-alpine.js'
import {bambooModel} from './models-bamboo.js'
import {woodlandModel} from './models-n-woodland.js'
import {drylandsModel} from './models-n-dry.js'
import {wetlandModel} from './models-n-wetland.js'
import {grasslandModel} from './models-n-grass.js'
import {nGardenModel} from './models-n-garden.js'
import {nAlpineModel} from './models-n-alpine.js'
import {riverModel} from './models-n-river.js'
import {nDeadModel} from './models-n-dead.js'
import {carsVehicle,carShape} from './models-v-cars.js'
import {bikesVehicle} from './models-v-bikes.js'
import {boatsVehicle} from './models-v-boats.js'
import {aircraftVehicle,heliBody,planeBody} from './models-v-aircraft.js'
import {exoticVehicle} from './models-v-exotic.js'
// (lavabank.js's and tulips.js's own model functions are gone: lavacrust went to
//  city/models-volcanic.js and tulipbed to city/models-garden.js. Both files still PLACE their item.)
import {riversideModel} from './riverside.js'
import {iceFishingModel} from './icefishing.js'
import {chocolateModel} from './chocolate.js'
import {display,furnishing} from './civic.js'
import {mix} from './region.js'
import {RAMP_LIP, rampLips} from './physics.js'
import {wreckOf,wreckBox} from './wreck.js'
export const U=Math.cos(.575),V=Math.sin(.575),ink='#1b2840',white='#fffce9',red='#fb493d',glass='#2c5473'
const shades=new Map
function shade(col,k){
 if(!shades.has(col+k)){
  let n=parseInt(col.slice(1),16)
  shades.set(col+k,'#'+[16,8,0].map(i=>Math.floor((n>>i&255)*k+(i?3:10)).toString(16).padStart(2,'0')).join(''))
 }
 return shades.get(col+k)
}
export const big=['house','shop','diner','office','depot','barn']
// What Model.building() actually draws. Everything else that used to come through it now has its own
// city/models-*.js, asked earlier in the chain - so this is the whole of what is left, and it must
// shrink as the rest move out rather than quietly keeping dead branches alive.
const BUILT=['shop','diner']
// a police car's lights flash while it's driven - by the police, or by you after you steal it (a.cop: it was
// built a police car, whoever has it now); parked and empty, they're off
// (and a police helicopter's - city/air.js - while it flies)
export const siren=(a,hp=0)=>a.hp>hp&&(a.who==='police'||a.who==='air'||a.who==='sea'||!!a.cop&&a.who==='player'&&!a.parked)
const VEHICLE=[carsVehicle,bikesVehicle,boatsVehicle,aircraftVehicle,exoticVehicle]
export class Model{
 constructor(c,k=.666){this.c=c;this.k=k;this.lift=Math.sqrt(1-k*k);this.pose(0)}
 pose(a,pitch=0,lean=0){
  this.u=U*Math.cos(a)-V*Math.sin(a);this.v=V*Math.cos(a)+U*Math.sin(a)
  this.ax=this.v*this.k+lean;this.ay=-this.u*this.k-pitch
 }
 poly(color,...pts){
  let c=this.c;c.fillStyle=color;c.beginPath()
  for(let i=0;i<pts.length;i+=3){
   let x=pts[i],y=pts[i+1],z=pts[i+2]
   c.lineTo(x*this.u+y*this.v,x*this.ax+y*this.ay-z*this.lift)
  }
  c.closePath();c.fill()
 }
 // the same arrangement as box(): the dispatcher is here, the painters are drawLine, and a wreck
 // draws no lines at all. Every line in the vehicle chain is a highlight on something that still
 // works - a spoke catching the light, a crack pattern in glass that is still in its frame.
 line(col,w,x,y,z,a,b,d){if(!this.wr)this.drawLine(col,w,x,y,z,a,b,d)}
 drawLine(col,w,x,y,z,a,b,d){
  let c=this.c;c.strokeStyle=col;c.lineWidth=w;c.beginPath()
  c.moveTo(x*this.u+y*this.v,x*this.ax+y*this.ay-z*this.lift)
  c.lineTo(a*this.u+b*this.v,a*this.ax+b*this.ay-d*this.lift);c.stroke()
 }
 // THE ONE DOOR EVERY BOX IN THE GAME GOES THROUGH, and the only reason it is a dispatcher rather
 // than the painter itself is city/wreck.js. A destroyed vehicle is not a new set of shapes, it is
 // what happens TO the shapes a model already draws - folded, slumped, sprung out of line, charred,
 // with the trim knocked off - so the transformation has to sit between every model file's `m.box`
 // and whatever is drawing. `this.wr` is set by auto(), heli() and plane() below for the length of
 // one vehicle and cleared again, so nothing else in the game can ever be drawn as a wreck.
 //
 // THE SUBCLASSES OVERRIDE drawBox, NOT box: city/third.js Mesher (the 3D view's triangles) and
 // Tallest below (the recorder that measures a prop's drawn height). Override `box` in a new
 // subclass and you have silently opted that subclass out of every wreck in the game.
 box(x,y,z,w,l,h,col){
  if(this.wr){
   const b=wreckBox(this.wr,x,y,z,w,l,h,col)
   if(!b)return
   this.drawBox(b[0],b[1],b[2],b[3],b[4],b[5],b[6]);return
  }
  this.drawBox(x,y,z,w,l,h,col)
 }
 drawBox(x,y,z,w,l,h,col){
  const c=this.c,u=this.u,v=this.v,ax=this.ax,ay=this.ay
  const xx=u*x+v*y,yy=ax*x+ay*y-this.lift*z,wx=u*w*.5,wy=ax*w*.5,lx=v*l*.5,ly=ay*l*.5,hz=this.lift*h
  const a=xx-wx-lx,b=yy-wy-ly,d=xx+wx-lx,e=yy+wy-ly,f=xx+wx+lx,g=yy+wy+ly,i=xx-wx+lx,j=yy-wy+ly
  if(h>.002){
   const face=(m,n,r,s,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(m,n);c.lineTo(r,s);c.lineTo(r,s-hz);c.lineTo(m,n-hz);c.closePath();c.fill()}
   const xc=shade(col,.66),yc=shade(col,.84)
   if(v>0)face(d,e,f,g,xc);else face(a,b,i,j,xc)
   if(u>0)face(a,b,d,e,yc);else face(i,j,f,g,yc)
  }
  c.fillStyle=col;c.beginPath();c.moveTo(a,b-hz);c.lineTo(d,e-hz);c.lineTo(f,g-hz);c.lineTo(i,j-hz);c.closePath();c.fill()
 }
 // a stack of cash (what you pick up): three bundles of notes, each with its paper band, a little
 // askew, the sawn edge of the top one and a gold coin stood against it. The shape and the reasoning
 // behind its box budget are in city/models-pickups.js cashModel - it is the most numerous model in
 // the game and it is drawn once per pick-up per frame in the 2D view, so do not add to it there.
 cash(z=0){cashModel(this,z)}
 // a repair kit: a red case with a lid, white crosses on its top and all four sides, corner guards,
 // latches and a handle (city/models-pickups.js medkitModel)
 medkit(z=0){medkitModel(this,z)}
 text(txt,x,y,z,size,col,width,flat=false){
  const c=this.c,r=size/60;c.save()
  c.transform(this.u*r,this.ax*r,flat?-this.v*r:0,(flat?-this.ay:this.lift)*r,this.u*x+this.v*y,this.ax*x+this.ay*y-z*this.lift)
  c.fillStyle=col;c.font='700 60px Mont,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,0,width/r);c.restore()
 }
 // where a car's glass is - for the cracks, here and in city/third.js. The numbers themselves are
 // the car body's own, in city/models-v-cars.js carShape(), so there is one copy of them.
 static glass(a){return carShape(a)}
 // WRECKED OR NOT, for the length of one vehicle. try/finally because the vehicle chain returns
 // from the middle of the loop, and a wreck flag left set would char the next thing drawn.
 wrecked(a,draw){
  const W=wreckOf(a)
  if(!W)return draw()
  this.wr=W
  try{return draw()}finally{this.wr=null}
 }
 auto(a,t,detail=true){
  return this.wrecked(a,()=>this.autoDraw(a,t,detail))
 }
 autoDraw(a,t,detail=true){
  // THE VEHICLE CATEGORY FILES, asked before anything here. Vehicles are rank 1 in the renovation
  // order and all 47 of them used to be drawn inside this one method, which meant the most important
  // category in the game could only be worked by one agent at a time. They move out one at a time:
  // cut what you take, and tools/vehiclesplit.mjs insists nobody leaves a copy behind.
  for(const f of VEHICLE)if(f(this,a,t,detail))return
  // Every one of the 47 is claimed by one of those files now; nothing is drawn here.
 }
 // ---- the other vehicles (physics.js: heli, plane - the motorbike went to city/models-v-bikes.js,
 // the tank and the UFO to city/models-v-exotic.js, the boats and the jet ski to
 // city/models-v-boats.js)
 // THE AIRCRAFT LIVE IN city/models-v-aircraft.js, and these two are one-line delegations to them -
 // the same arrangement as cash()/medkit() above. The vehicle chain at the top of auto() draws both
 // of them in the game; the reason the methods have to stay is city/third.js, which builds the
 // pursuit chopper by calling Model.heli() directly with `p:{}` on it, so that call has no class for
 // the chain to match. ONE implementation, two ways in: do not write a shape in here.
 heli(a,t,detail=true){this.wrecked(a,()=>heliBody(this,a,t,detail))}
 plane(a,t,detail=true){this.wrecked(a,()=>planeBody(this,a,t,detail))}
 building(o){
  // (only a shop or a diner reaches this now - models.js BUILT. The house, office, depot and barn
  //  branches that used to be in here have gone with them to their own files; a dead branch testing
  //  a type that can never arrive is a name claimed in two places, which is the one fault in this
  //  chain that throws nothing and simply stops drawing.)
  const {w,l,h,type:t,style:s}=o,B=this.box.bind(this),shop=true,home=false
  if(o.wreck){
   B(0,0,0,w,l,h,'#908782')
   B(0,0,h,w+.25,l+.25,.2,'#c7c4bc')
   for(const side of [0,1,2,3]){
    const span=side%2?l:w,sign=side<2?1:-1
    const face=(u,z,width,height,col,depth=.17)=>side%2?B(sign*(w/2+.07),u,z,depth,width,height,col):B(u,-sign*(l/2+.07),z,width,depth,height,col)

    face(0,.3,span-.4,3.18,'#242f3f')
    for(let i=-2;i<=2;i++){
     const x=i*span*.18
     face(x,0,.19,1.2+Math.abs(i)*1.01,'#4e5961',.27)
     face(x,3.12,span*.16,.16+i*i*.1,i%2?'#a94337':'#d6c7b8',.39)
     face(x,.04,span*.165,.12+(i+2)%3*.1,'#968476',1.25)
     face(x+.25,.2,.48,.15,'#9bb9c6',1.64)
    }
   }
   return
  }
  const accent=o.shop?.color||['#e8473d','#13a8b0','#189d7c','#367ebf','#ee8d3b','#c74c69','#32759a','#f2af39','#548588','#8758ab','#f2704a'][s]
  // (the barn used to share this painter too, and its #d9674d walls never drew: the mesa claimed the
  //  name first. It has its own model now - city/models-industrial.js - and so does the depot.)
  const base=home?'#ffe2aa':shop?'#fff0d3':['#d1e0e0','#efd8b9','#b8ccd1'][s%3]
  const open=shop&&!this.c
  if(open)display(this,o,accent)
  else B(0,0,0,w,l,h,base)
  B(0,0,0,w+.17,l+.17,.39,accent)
  for(let side of [0,1]){
   const span=side?l:w,face=(pos,z,width,height,depth,col,out=0)=>side?B(w/2+out,pos,z,depth,width,height,col):B(pos,-l/2-out,z,width,depth,height,col)
   // ONE ROW OF WINDOWS PER STOREY, FOR EVERY BUILDING - not just the office.
   // This read `t==='office'?Math.floor(h/3.34):1`, so a house, a shop or a barn got exactly one band
   // of windows however tall it was, and the wall above it was blank. That is what made a 5.1 m house
   // on an 11 m footprint read as miniature: not that it was short, but that it showed ONE floor, so
   // the eye sized the whole building off a single storey and then had nothing to do with the rest.
   // Raising those heights without this would have made it worse - two more metres of blank wall.
   // The pitch is 3.34 m, which is where `z` below already put the second row; the reverse walls
   // further down have always used h/3.25 for the same thing, so the two faces of one building
   // disagreed about how many floors it had.
   // (The depot used to be the exception here - its bays were 4.1 m roller doors, and a second row of
   // roller doors three metres up a wall is a door into mid-air. It has its own model now, in
   // city/models-industrial.js, so this function no longer draws one.)
   const rows=Math.max(1,Math.floor(h/3.34))
   for(let j=0;j<rows;j++){
    const count=home?3:5,width=(span-1)/count
    for(let i=0;i<count;i++){
     let pos=(i-(count-1)/2)*width,z=j*3.34+.74
     let door=i===2&&!j
     // The glazed shopfront belongs to the GROUND floor only (`!j`). Without that test a two-storey
     // shop got a shopfront on both floors - a plate-glass window and a fascia hanging in the air over
     // the street - instead of a shop with a flat above it.
     if(open&&!side&&!j&&door&&o.shop){
      face(pos,2.65,width,.52,.18,ink)
      continue
     }
     if(open&&!side&&!j&&!door){
      face(pos-width*.5,.38,.09,2.79,.14,'#303e50')
      face(pos,2.92,width,.12,.16,'#ffeec3')
      continue
     }
     // A DOOR IS DOOR-WIDE, WHATEVER THE FRONTAGE. This leaf was a fifth of the building less 23 cm,
     // which is a proportion and not a door: it was 0.60 m on the 5.17 m shop the city had and 0.48
     // on the 4.57 m one the alley between two shops now leaves room for, and tools/doorway.mjs
     // reads anything under 0.55 as not a person-sized opening. A shop whose only front door is too
     // narrow to walk through is one city/inside.js still walks you in at - the painted door and the
     // walkable door become different doors, which is the fault that check exists for. So the leaf
     // never goes under the narrowest one this model has ever drawn.
     face(pos,door?.31:z,door?Math.max(width-.23,.6):width-.23,door?2.87:2.31,.15,'#31526e')
     face(pos,z+.88,width-.46,1.2,.097,'#517d95',.104)
     face(pos,z-.12,width-.08,.15,.37,white)
     // The shop dressing below is all at absolute heights (1.08, 1.52, 2.61, 2.73 ...), because until
     // now a shop only ever had one row. `!j` keeps it on the ground floor instead of redrawing the
     // same handle and the same shelf of goods inside the first-floor windows.
     if(shop&&door&&!j){
      face(pos,1.52,.09,1.52,.09,ink,.18)
      face(pos+.21,1.12,.065,.48,.1,'#f8d08a',.19)
      face(pos,2.61,width*.55,.22,.05,'#ffe1a0',.18)
     }else if(shop&&!j){
      face(pos,1.08,width-.32,.1,.08,'#ab835e',.14)
      for(let n=-1;n<=1;n++){
       const k=(s+i+n+4)%4
       face(pos+n*width*.18,1.18,width*.14,.18+.11*k,.05,['#efb84d','#f16d50','#79c1bb','#ffedba'][k],.16)
      }
      face(pos,2.73,width-.37,.12,.07,'#f5cf84',.17)
     }
    }
    if(j)face(0,j*3.34+.19,span+.1,.23,.24,white)
   }
   if(shop){
    const count=o.shop?[8,12,16][o.shop.trim]:14
    for(let n=0;n<count;n++)face((n-(count-1)/2)*span/count,3.36,span/count+.012,.56,1.32,n%2?white:accent,.58)
    // The awning and its sign band have to fit BETWEEN the storeys. The ground-floor windows end at
    // 3.05 and the first floor's sill is at 3.34+.74 = 4.08, so the band gets the 1.03 m between them:
    // the awning 3.36 to 3.92, the valance 3.87 to 4.08. It used to sit at 4.37, which was fine while
    // every shop was one storey and became a sign painted across the bottom of the upstairs windows
    // the moment one had two. On a one-storey shop or diner this only drops the band half a metre, so
    // it reads as one piece with the awning it hangs from.
    if(o.shop&&!side)this.text(hours(o),0,-l/2-.27,3.58,.34,ink,4.6)
    face(0,3.87,span,.274,.21,accent)
   }
  }
  if(!this.c){
   // Side streets see the reverse walls. Flat panes keep each facade in the chunk mesh.
   for(const axis of [0,1]){
    const span=axis?l:w
    const pane=(u,z,ww,hh,offset,color)=>{
     const pts=[]
     for(const [a,b] of [[u-ww/2,z],[u+ww/2,z],[u+ww/2,z+hh],[u-ww/2,z+hh]])
      pts.push(...(axis?[-w/2-offset,a,b]:[a,l/2+offset,b]))
     this.poly(color,...pts)
    }
    const bays=Math.max(2,Math.floor(span/3)),pitch=span/bays
    for(let row=0;row<Math.max(1,Math.floor(h/3.25));row++){
     const z=row*3.2+.65
     pane(0,z-.21,span,.16,.04,'#afaaa4')
     for(let k=0;k<bays;k++){
      const u=(k+.5)*pitch-span*.5
      const warm=(k+row*3+s)%7===0
      pane(u,z,pitch*.76,1.94,.035,'#334558')
      pane(u,z+.15,pitch*.68,1.62,.065,warm?'#ffd587':'#6087a0')
      pane(u,z+1.27,pitch*.68,.5,.09,warm?'#e3ac63':'#88abba')
      pane(u,z,.1,1.9,.12,'#35495a')
     }
    }
   }
   for(const j of [-1,1]){
    B(j*(w/2-.2),l/2,.35,.14,.23,h-.28,'#88969a')
    B(j*(w/2-.2),-l/2,.37,.21,.26,h-.3,white)
   }
   B(0,0,h-.23,w+.24,l+.22,.16,'#656574')
   if(shop){
    B(0,l/2+.17,.38,1.6,.24,2.53,'#354555')
    B(0,l/2+.37,2.98,2.22,.88,.16,accent)
    B(.54,l/2+.31,1.4,.08,.09,.36,'#ffc366')
   }
  }
  B(0,0,h,w+.25,l+.25,.19,white)
  if(home){
   for(let j=0;j<6;j++)B(0,0,h+.18+j*.38,w+.6,l+.9-j*l/6,.395,j%2?'#c3624c':'#d26953')
   B(w*.29,2,h+1.34,1.19,1.23,1.85,'#a46e59');return
  }
  B(0,0,h+.19,w-.33,l-.33,.06,'#c6c2b9')
  for(let i of [-1,1]){
   B(i*1.38,1.74,h+.25,2.24,2.17,.96,'#a0a8a6')
   for(let j=-2;j<=2;j++)B(i*1.38,1.74+j*.35,h+1.22,1.83,.221,.02,'#657486')
  }
  if(shop){
   const txt=o.shop?.name||['DINER','MOTEL','SURF','AUTO','TACOS','SODA','FUEL','MARKET','DELI','RECORDS','PIZZA'][s]
   for(let i of [-1,1])B(i*w*.23,-l*.31,h+.22,.19,.22,.99,ink)
   B(0,-l*.31,h+.91,w*.72,.37,2.32,white);B(0,-l*.31-.21,h+1,w*.70,.092,2.12,accent)
   this.text(txt,0,-l*.31-.27,h+2.02,txt.length>8?1.12:1.58,white,w*.64)
   if(o.shop&&!this.c){
    this.pose(Math.PI/2)
    B(0,w*.5+.15,h-.64,l*.8,.22,1.13,accent)
    this.text(txt,0,w*.5+.28,h-.1,.77,white,l*.74)
    this.pose(0)
   }
  }
 }
}
// (parts drawn far to near: by how far down the screen each part's middle is - for the sloped desert shapes, whose
// faces box() can't order for us; in 3D the depth buffer sorts them anyway)
const sorted=(m,parts)=>{const sy=p=>p[0]*m.ax+p[1]*m.ay-p[2]*m.lift;parts.sort((a,b)=>sy(a.c)-sy(b.c));for(const p of parts)p.draw()}
// a four-sided point (pyramids, an obelisk's tip, a water tower's roof): base hw x hl at z0, apex at z1, a color a side
// (does a face with this outward direction face the camera? in 2D a far face's details must go down before the body
// that hides them; in 3D - no canvas - everything draws and the depth buffer sorts it)
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0
// a band of trim round a box (icing, log lines, string courses): thin strips on its sides - in 2D only the sides
// that face the camera (a band as wide as the whole box would paint its top over the walls above it)
const ring=(m,w,l,z,h,col,p=.06)=>{for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]])if(facing(m,nx,ny))m.box(nx*(w/2+p/2),ny*(l/2+p/2),z,ny?w+2*p:p,nx?l+2*p:p,h,col)}
const point=(m,hw,hl,z0,z1,cols,each)=>sorted(m,[[-hw,-hl,hw,-hl],[hw,-hl,hw,hl],[hw,hl,-hw,hl],[-hw,hl,-hw,-hl]].map(([ax,ay,bx,by],k)=>({c:[(ax+bx)/3,(ay+by)/3,z0+(z1-z0)/3],draw(){m.poly(cols[k],ax,ay,z0,bx,by,z0,0,0,z1);each?.(ax,ay,bx,by,cols[k],k)}})))
// a windmill's four sails, turned to angle a. Both views turn them every frame: the 2D scene redraws
// them here, and the 3D city builds them as their own mesh round the hub (third.js, `turning`).
export function sails(m,o,a){
 const y=-o.l/2-.45,hz=o.h*.79
 m.box(0,y+.2,hz-.35,.7,.5,.7,'#5a3a28')
 for(let k=0;k<4;k++){
  const t=a+k*Math.PI/2,c=Math.cos(t),s=Math.sin(t),P=(r,f)=>[c*r-s*f,y,hz+s*r+c*f]
  m.poly('#5a3a28',...P(0,-.09),...P(6.7,-.09),...P(6.7,.09),...P(0,.09))
  m.poly('#f4efe4',...P(.8,.12),...P(6.4,.12),...P(6.4,1.1),...P(.8,1.1))
  for(let r=1.7;r<6.3;r+=1.15)m.poly('#c3b8a6',...P(r,.12),...P(r+.1,.12),...P(r+.1,1.1),...P(r,1.1))
 }
}
// The category files, in one list so adding another is one line. They are asked BEFORE the else-if
// ladder at the end of this function, so a model that has moved out wins and the old branch below is
// simply unreachable until somebody deletes it (tools/modelsplit.mjs insists nobody leaves one).
const CATEGORY=[treesModel,trees2Model,rockModel,volcanicModel,landformModel,shoreModel,plantingModel,gardenModel,farmModel,groundcoverModel,alpineModel,bambooModel,streetlightsModel,signsModel,streetfurnitureModel,barriersModel,homesModel,shopsModel,towersModel,industrialModel,spansModel,pickupsModel,cargoModel,campModel,sweetsModel,railyardModel,venuesModel,interiorpropsModel,campfireModel,woodlandModel,drylandsModel,nCoastModel,wetlandModel,grasslandModel,nRockModel,nAlpineModel,riverModel,nDeadModel,nGardenModel]
export function prop(m,o){
 if(heights.prop(m,o))return
 if(streetProp(m,o))return
 if(o.type==='curbCar')return parkedModel(m,o)
 // THE CATEGORY FILES. Props are being moved out of this function one category at a time, so the
 // visual renovation can be worked in parallel - six agents in one 1,434-line file is slower than
 // one agent in it, and it can lose work outright. Each of these claims the types it has taken and
 // says no to the rest, so this chain shrinks as they fill up. CUT a branch out of the tail below
 // when you move it; a branch claimed in two places means one of them silently never draws again,
 // and tools/modelsplit.mjs is what checks none was left behind. (city/catalogue.js has the
 // categories; RENOVATION.md has what "more cubey" means before you change a shape.)
 if(CATEGORY.some(f=>f(m,o)))return
 if(o.secret!=null&&discoveryProp(m,o)||northCoast.prop(m,o)||landmark(m,o)||vergeModel(m,o)||railModel(m,o)||canalModel(m,o)||riversideModel(m,o)||iceFishingModel(m,o)||chocolateModel(m,o))return
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m),L=m.line.bind(m)
 // (the `o.stack` / `o.outcrop` branch that used to be here is gone to city/models-rock.js. It was
 //  keyed on the flag rather than on the type, which hid the fact that only two types ever carry it:
 //  the buried boulder outcrops in city/divide.js and the stacked and outcropped buttes in
 //  city/divide.js and city/wilds.js. Both are drawn by rockModel now, flags and all.)
 if(furnishing(m,o))return
 // (the campfire used to be ORed into the line above, so prop() claimed the name and drew nothing at
 //  all - the fire existed only as the per-frame flames in city/earth.js fieldLife(), which stop at
 //  94 m. It has a hearth of its own in city/models-campfire.js now: pit, stones, logs, embers and a
 //  kettle on a tripod. The flames stay in earth.js, because a chunk mesh cannot animate - AUDIT.md.)
 // (a lamp's banner moved to city/models-streetlights.js with the lamp itself)
 // Undergrowth round a tree is NOT here any more; it is in groundcover.js, drawn into the chunk
 // mesh. It is NOT true that it could not work here because the renderer zeroes a tree's position -
 // that claim is in this repo's history and it is wrong. The looseGeo cache it named is only for
 // debris knocked flying; static items reach prop() with their real x and y. The reason it moved is
 // the one that survives checking: close enough to the trunk to stay inside a tree's trunk-sized
 // box, a bush is under the canopy and invisible from above; out at the drip line where it reads,
 // it fails tools/sizes.mjs for overhanging that box. Ground cover has room for both. Do not bring
 // it back in here.

 // ('shuttered' is in city/models-venues.js now: hashed brickwork, a plinth, a sill course, shutter
 //  boxes and tracks, a boarded-up window, a dead sign, a fire escape, roof vents - and the same fox)
 // ('workbay' is in city/models-venues.js now: columns, roof trusses, a bench with drawers, a tool
 //  rack, tyre stacks, oil drums, a two-post hoist, a jack, a creeper and roof vents)
 // ('bayWall' is in city/models-venues.js now: blockwork courses and staggered perpends, a plinth,
 //  pilasters, a kerb under the hazard coping, conduit, a wall light and a painted bay number - and
 //  it is written for both ways round, because two of the three are turned the other way)
 // ('roadsideInn' is in city/models-venues.js now: a kerb and a walkway you step up onto, a parapet
 //  with its coping, five room units with numbered doors, sills and air-conditioners, a walkway rail,
 //  a reception bay, an arrow sign with lamps, an ice machine and a roof tank)
 // (the beacon that used to be here is CUT, and nothing replaces it, because it never drew: the
 //  chain asks city/wilds.js landmark() before this ladder and landmark() answers to that name, so
 //  every beacon in the game - the breakwater lighthouse and the one in the wilds - has always been
 //  wilds.js's 24 m tower. Measured: a beacon item built through prop() comes out as 23 boxes in 6
 //  colours with wilds.js's iron bracket pairs, not the 14 boxes this branch drew. Renovate it there.
 //  See city/models-campfire.js's header, which was asked to take the name and would have stolen it.)
 // DISPATCH BY WHO DRAWS IT, NOT BY HOW BIG IT IS. `big` answers a different question - scene.js
 // and third.js read it for the ground shadow, the sprite cache key and the visibility radius, which
 // are about SIZE. Sharing one list for both meant that as house, office, depot and barn moved out
 // into their own category files, building() still looked like it claimed them, and tools/typenames
 // reported two functions claiming one name - correctly, because the branches inside building() that
 // tested those types were still there and could no longer ever run.
 if(BUILT.includes(t))return m.building(o)
 // ('pyramid' is in city/models-venues.js now, and it is MADE OF BOXES: an eleven-course step pyramid
 //  with mortar lines, a twenty-two tread grand stair with balustrades, a doorway with a lintel and
 //  jambs, flanking offering plinths, fallen blocks, and a gold pyramidion - the one poly left, and
 //  the only one that earns it. It drew no boxes at all here and used fourteen colours, four over the
 //  ceiling RENOVATION.md sets.)
 // ('school' is in city/models-venues.js now: a plinth, hashed brick, a string course, an eaves board,
 //  a four-step pitched roof with a ridge cap, a chimney with pots, downpipes, a clock tower with
 //  louvres and hands set to a hashed hour, a porch with steps, double doors with a transom, twelve
 //  window bays with sills, a stair window on each end and a yard door at the back)
 // ('parkade' is in city/models-venues.js now - deck edges, hazard stripes, a visible ramp, cars with
 //  cabins, a lift core and a stair tower. Note while you are here: city/garage.js splices the parkade
 //  item OUT and replaces it with a 'garage' plus real spans and ramps, so neither this branch nor its
 //  replacement draws in the world as it stands. A sweep of 9,211 chunks of seed 413 found no parkade
 //  item anywhere. Renovating it was still worth doing - the item is still CREATED as a parkade - but
 //  do not go looking for it in a screenshot.)
 if(t==='tank'){
  const c='#5d6b3c';for(const y of [-1,1])B(0,y*(l/2-.45),0,w,.9,1,'#2f3324')
  B(0,0,.55,w*.92,l*.72,.9,c);B(-.3,0,1.45,w*.45,l*.55,.75,shade(c,1.08));B(w*.32,0,1.75,w*.6,.32,.3,'#4a5530')
 }
 // (the sled is a toboggan with runners, a curled nose and a blanket in city/models-campfire.js now)
 // (the grandstand is in city/models-venues.js now: risers with nosings, benches with backs in three
 //  blocks, two gangways of steps with handrails, a roof with fascias and rafters, posts with braces,
 //  a back wall, and a crowd of people with heads instead of seventy-seven loose cubes)
 // (the tyre stack - tread lugs, a rim and sand in the top one - and the bench - slats on cast-iron
 //  ends, with a back, armrests and a plaque on the .9 m ones - are in city/models-campfire.js now)
 // (an inside's fabric is in city/models-interiorprops.js now: wall runs with skirtings, dado rails,
 //  wainscot panels, sockets and framed notices; ceilings with cornices, beams, a tile grid, light
 //  panels, a duct and sprinklers; the way out as two leaves with kick plates, vision lights and a
 //  lit EXIT box; a lamp's light as the pool it throws; and every stick of furniture, which also
 //  gets legs under anything that was floating and a nudge so two of them are never identical)
 else if(t==='col'){
  // (a pier's column, for collisions only: the pier draws it)
 }
 // (the bridge tower is in city/models-campfire.js now: battered concrete lifts with string courses,
 //  X cross-bracing you can see daylight through, cable saddles, a ladder and the same cable fan)
 else if(t==='ramp'){
  // A FOUR-SIDED jump: it slopes up from EVERY edge to a small flat lip on top, so you can take it
  // head on, from behind, or from either side. It was a tent - sloped front and back with two sheer
  // triangular walls at the sides - and because a ramp is not a solid block, driving at one of those
  // walls did not stop you, it snapped the car a metre and a half into the air with no climb at all.
  // Robert: "lets make the ramps have diagnol walls on all 4 sides not just the 2."
  //
  // What is drawn here IS what the car rides: rampTop() in city/physics.js is the one formula, these
  // faces are built from the same RAMP_LIP, and tools/ramps.mjs samples these triangles against it so
  // the shape and the physics can never part company. (The box is square - city/world.js - so the
  // gradient is the same whichever of the four ways you come at it.)
  // the two lips are not the same any more: gentle along the jump's own axis, steep across it, so the
  // same four-face loop below paints two long slanted sides and two short upright-looking ends.
  const [lipX,lipY]=rampLips(o)
  const hw=w/2,hl=l/2,fx=lipX*hw,fy=lipY*hl
  const n=mix(7,Math.round(o.x*4),Math.round(o.y*4))
  // a point on one face: `t` up the slope (0 at the base edge, 1 at the lip), `e` across it (-1..1).
  // The cross extent narrows as it rises, which is what runs a hip ridge up each of the four corners.
  const face=(axis,sg,t,e)=>{
   const along=(axis?hl:hw)-t*((axis?hl:hw)-(axis?fy:fx)),across=((axis?hw:hl)-t*((axis?hw:hl)-(axis?fx:fy)))*e
   return axis?[across,sg*along,h*t]:[sg*along,across,h*t]
  }
  // the apron: a patch of paint on the ground round the foot, so the climb has a visible start
  B(0,0,0,w+.52,l+.52,.03,'#8a5a3c')
  // the four faces, in treads, far ones first so the near ones paint over them in the flat view
  const steps=9,rows=2+(n>>3&1)
  for(const [axis,sg] of [[1,1],[0,-1],[0,1],[1,-1]]){
   for(let i=0;i<steps;i++){
    const t0=i/steps,t1=(i+1)/steps
    m.poly((i+n)%2?'#edac5e':'#de8c4c',...face(axis,sg,t0,-1),...face(axis,sg,t0,1),...face(axis,sg,t1,1),...face(axis,sg,t1,-1))
    // the nosing on each tread's leading edge: what makes the climb read as steps rather than a wedge
    if(i)L('#ffdf9a',.07,...face(axis,sg,t0,-1),...face(axis,sg,t0,1))
   }
   // the white chevrons, on every approach now instead of two of them
   for(let i=0;i<rows;i++)for(const e of [-1,1])
    L(white,.3,...face(axis,sg,.14+i*.3,e*.78),...face(axis,sg,.33+i*.3,0))
  }
  // the orange kerbs up the four hip ridges, base corner to lip corner
  for(const sx of [-1,1])for(const sy of [-1,1])L('#f45721',.13,sx*hw,sy*hl,.03,sx*fx,sy*fy,h+.03)
  // the lip on top: a flat plate to aim at, with a white rim round it
  m.poly(n>>5&1?'#ffdf8f':'#ffe6ad',-fx,-fy,h,fx,-fy,h,fx,fy,h,-fx,fy,h)
  for(const [a0,b0,a1,b1] of [[-fx,-fy,fx,-fy],[fx,-fy,fx,fy],[fx,fy,-fx,fy],[-fx,fy,-fx,-fy]])
   L(white,.1,a0,b0,h+.01,a1,b1,h+.01)
 }else{
  // (the boulder this used to colour grey is drawn by city/models-rock.js now)
  B(0,0,0,w,l,h,'#c48744')
  for(let i of [-1,1])B(i*w*.34,0,0,.11,l+.04,h+.04,'#ffd487')
 }
}

// ====================================================================== HOW TALL IS IT, REALLY
//
// Robert: "going behind a building makes the walls of the building transparent but not the roof".
//
// He is describing an exact mismatch. The see-through cutaway (city/third.js hidden) fades every
// fragment standing inside an occluder's box, and it takes that box from the item's own `h` - the
// height the WORLD gives it, which is what collision, streaming and placement use. What is DRAWN
// is a different number: a house declares 6.8 m and draws 10.06, so 3.26 m of roof sits above the
// box and is never faded. The walls go, the roof stays, and the roof is the part over your head.
//
// Measured across a 16 x 16 sweep of seed 413 - 3,463 items - THIRTY-TWO OF SEVENTY TYPES are drawn
// more than the cutaway's 0.4 m of padding above their box. The worst are the ones you drive under:
//
//   beacon +7.35   skyscraper +5.80   office +5.26   gantry +4.76   crane +4.70
//   house +3.26    shop +3.23         diner +3.23    garage +2.97   barn +2.86
//
// So this asks the model itself. A recorder stands in for the renderer, the real prop() draws into
// it, and the tallest thing it drew is the answer. A TABLE OF HEIGHTS would have been half the code
// and would go stale the first time somebody raises a roof - this cannot, because it is measured
// from the drawing every time a new shape appears.
//
// IT IS CACHED, because prop() is forty-odd box calls and hidden() runs every frame. The key is the
// type and the size, rounded: a model's roof may scale with the box it is given (a tall office has
// a taller parapet), and rounding keeps the cache to a few hundred entries for a whole session
// rather than one per item.
class Tallest extends Model{
 constructor(){super(null,.666);this.top=-1e9;this.hw=0;this.hl=0}
 wide(x,y,w,l){if(Math.abs(x)+w/2>this.hw)this.hw=Math.abs(x)+w/2;if(Math.abs(y)+l/2>this.hl)this.hl=Math.abs(y)+l/2}
 drawBox(x,y,z,w,l,h,color){if(!color||w<=0||l<=0)return;if(z+Math.max(h,0)>this.top)this.top=z+Math.max(h,0);this.wide(x,y,w,l)}
 poly(color,...p){for(let i=0;i+2<p.length;i+=3){if(p[i+2]>this.top)this.top=p[i+2];this.wide(p[i],p[i+1],0,0)}}
 drawLine(c,w,x,y,z,a,b,d){if(z>this.top)this.top=z;if(d>this.top)this.top=d;this.wide(x,y,w,w);this.wide(a,b,w,w)}
 text(){}
}
// WHAT IS CACHED IS THE OVERHANG, not the height. Caching the absolute top keyed on a ROUNDED size
// left eight types still short - a house that draws to 10.06 m being given the 9.58 m box measured
// off a slightly smaller house. The roof is the same roof; what varies between two houses is the
// wall under it. So the cache holds `top - h` for the shape, and the answer is THIS item's own
// exact h plus that, which takes the rounding out of the term that dominates.
//
// The per-TYPE figure is a running MAXIMUM, and that is the safe direction. A box a little too
// tall fades some empty air above a roof - and IN_OCC tests the footprint too, so that air is over
// this item and nothing else. A box too SHORT is the bug being fixed.
const tallCache=new Map()     // shape -> {over, outW, outL} measured for it
const typeOver=new Map()      // type  -> the largest overhang any of its shapes has shown
const typeOut=new Map()       // type  -> the largest sideways reach past the claimed box, per axis

// AND THE SAME QUESTION SIDEWAYS. Robert: "there are still situation in the chase camera mode
// where the car can be hidden behind a tree."
//
// A TREE'S BOX IS ITS TRUNK. A 13 m pine claims 0.65 x 0.65 m - the pole - while the canopy that
// actually stands between you and the camera is several metres across and modelled, not boxed. So
// the cutaway never even FOUND a tree as an occluder, and the light blockers only found one
// because third.js widened them with a guess: max(w, min(6, h*0.38)). A guess is a constant that
// has to be right for a palm, a redwood and a willow at once, and it is capped at 6 m, which the
// biggest canopies are not.
//
// drawnBox measures it instead, out of the same drawing the player is looking at.

// `drawnTop(o)` is the item's drawn height above its own base, in metres, never less than o.h.
// A model that throws - one that wants a real canvas, say - gets its declared height back rather
// than a guess, and tools/roofcut.mjs is what insists no PLACED type does that.
// WHAT IS CACHED IS THE EXCESS, in every axis, for the same reason the height does it: the cache
// key rounds the item's size, so holding the ABSOLUTE reach gives a slightly bigger item the
// measurement taken off a slightly smaller one - which left twelve types still short, a signal by
// 5.64 m. What varies between two signals is the box they claim; the arm hanging off it is the
// same arm. So the answer is THIS item's own box plus the excess measured for the shape.
//
// Per AXIS, not one number for both. A signal reaches 12 m across its gantry and nothing along it;
// one figure applied to both would blank out glows the length of a junction, and over-blocking a
// light is as wrong as under-blocking one.
// WHICH RECORD THIS PARTICULAR ITEM GOT, so the key does not have to be built twice for it.
//
// The key below is eleven pieces of string joined together, and it was being built on EVERY call:
// `hidden()` in city/third.js asks drawnTop and drawnSpread of every item within 30 m of the car,
// twice each, every frame, and drive() asks again for the light blockers. Measured with
// tools/simcost.mjs at a phone viewport under a 6x CPU throttle, seed 413 at 648,408, `measured`
// was 1.7% of ALL CPU with 1.7% of it SELF - the whole of it in rounding three numbers, joining
// eleven strings and hashing the result, for an answer about a shape that cannot change.
//
// PERFORMANCE.md has written this lesson down twice already, in two other files: *"a key of
// `i+','+j` allocates a string and hashes it every time; a number does neither"* (alignment.js),
// and the same fault in `grid()` in terrain.js. This is the third. Here the cheap thing is not a
// number but the ITEM ITSELF: the same object is asked about thousands of times a second, so a
// WeakMap on identity answers without building anything at all, and the entry dies with the chunk.
//
// IT IS NOT A SECOND SOURCE OF TRUTH. On a miss the string key is built and `tallCache` answers
// exactly as before, feeding typeOver and typeOut as before; this only remembers WHICH record this
// item was given. The eleven fields are compared again on every hit rather than trusted, because
// an item is a plain object and something may yet reshape one - tools/roofcut.mjs mutates a probe's
// size and must still get the new answer. Comparing eleven fields is what the string was built to
// do; doing it without the string is the whole change.
const shapeOf=new WeakMap()
function measured(o){
 if(o!==null&&typeof o==='object'){
  const c=shapeOf.get(o)
  if(c!==undefined&&c.type===o.type&&c.h===o.h&&c.w===o.w&&c.l===o.l&&c.style===o.style
   &&c.floors===o.floors&&c.dir===o.dir&&c.side===o.side&&c.flip===o.flip&&c.kind===o.kind
   &&c.variant===o.variant)return c.m
  const m=measure(o)
  shapeOf.set(o,{m,type:o.type,h:o.h,w:o.w,l:o.l,style:o.style,floors:o.floors,
   dir:o.dir,side:o.side,flip:o.flip,kind:o.kind,variant:o.variant})
  return m
 }
 return measure(o)
}
function measure(o){
 const h=o.h||0
 const hw=(o.w||0)/2,hl=(o.l||0)/2
 // THE KEY ROUNDS TO A QUARTER OF A METRE, not to a whole one. A whole metre was enough while
 // this only answered about HEIGHT, where the roof is the same roof on two houses of slightly
 // different wall height. Sideways it is not: a signal's gantry arm LENGTHENS with the box it is
 // given, so the excess measured on a small one does not describe a big one, and seven types were
 // still short - a signal by 5.64 m. At a quarter metre each distinct shape measures itself.
 // AND WHICH WAY IT FACES. Two signals with identical w, l and h draw their gantry arm along
 // DIFFERENT axes - one reaches 6.10 m in x and 0.46 in y, the next the other way round - because
 // the model reads `dir`. Keyed on size alone the first one measured stands in for both, and the
 // second is 5.64 m wider than the footprint it is given. Everything the model branches on has to
 // be in the key: the orientation fields are listed rather than guessed, and anything that grows
 // a new one fails tools/roofcut.mjs rather than going quietly wrong.
 const q=v=>Math.round((v||0)*4)/4
 const key=o.type+'|'+q(h)+'|'+q(o.w)+'|'+q(o.l)+'|'+(o.style??'')+'|'+(o.floors??'')
  +'|'+(o.dir??'')+'|'+(o.side??'')+'|'+(o.flip??'')+'|'+(o.kind??'')+'|'+(o.variant??'')
 let m=tallCache.get(key)
 if(!m){
  m={over:0,outW:0,outL:0}
  const r=new Tallest()
  try{prop(r,o);if(r.top>-1e8){m.over=Math.max(0,r.top-h);m.outW=Math.max(0,r.hw-hw);m.outL=Math.max(0,r.hl-hl)}}catch(e){}
  tallCache.set(key,m)
  if(m.over>(typeOver.get(o.type)||0))typeOver.set(o.type,m.over)
  const t=typeOut.get(o.type)||[0,0]
  typeOut.set(o.type,[Math.max(t[0],m.outW),Math.max(t[1],m.outL)])
 }
 return m
}
export function drawnTop(o){
 if(!o.type)return o.h||0
 return (o.h||0)+Math.max(measured(o).over,typeOver.get(o.type)||0)
}
// How far the drawing reaches from the item's own centre, in metres - never less than the box it
// claims. A pine's trunk is 0.65 m and its canopy is several metres; this is the several metres.
// AND A MARGIN FOR WHAT THE CACHE CANNOT HOLD. Some models read the item's POSITION - a hash for
// a wind-blown lean, the neighbour a power line runs to - and position cannot go in a bounded
// cache without making it one entry per item. Measured across a 16 x 16 sweep of seed 413, that
// residual is at most 1.21 m (linepole), and it is a little over TWICE that, which is a measurement
// rather than a fudge: tools/roofcut.mjs measures the residual for itself and fails if it ever
// passes HALF of this - so the margin is a bound being enforced, not a number quietly absorbing
// whatever turns up.
//
// IT MOVED WHEN THE ROAD DID. It was 1.5 against a 0.64 m residual, and the carriageway going from
// 13.2 m to 19.8 m pushed the telegraph line 3.3 m further out: a pole stands a fixed distance
// behind the kerb, so the SPAN from one pole to the next grew, and the span is drawn from the
// pole's own centre. The residual went 0.64 to 1.21 and roofcut went red, correctly - it is the
// one thing watching whether this number still bounds anything. Re-measured, not relaxed.
export const SPREAD_MARGIN=2.6
export function drawnSpread(o){
 const hw=(o.w||0)/2,hl=(o.l||0)/2
 if(!o.type)return [hw,hl]
 const m=measured(o),t=typeOut.get(o.type)||[0,0]
 return [hw+Math.max(m.outW,t[0])+SPREAD_MARGIN,hl+Math.max(m.outL,t[1])+SPREAD_MARGIN]
}
// for the checks: how many shapes have been measured, and a way to start again
export const drawnTopStats=()=>({cached:tallCache.size,types:typeOver.size,spread:typeOut.size})
export const forgetDrawnTops=()=>{tallCache.clear();typeOver.clear();typeOut.clear()}
