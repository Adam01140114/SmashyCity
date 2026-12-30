// Towers and monuments - rank 5 in the renovation order (city/catalogue.js, category "buildings").
//
// The models this file is responsible for:
// office skyscraper tower watchtower firetower watertower atctower turret keep obelisk column arch minipyramid ruin
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the visual renovation could only ever be done by one agent at a time - several
// agents in one file is slower than one agent in it, and it can lose work outright. The props are
// moving out one group at a time so the renovation can be worked in parallel, one agent per file.
//
// HOW TO MOVE ONE IN. CUT the branch out of wherever it is drawn now (usually the else-if ladder at
// the end of models.js) and write the better version here. Do NOT copy it: the model chain asks each
// function in turn and the FIRST to say yes wins, so a branch claimed in two places means one of
// them silently never draws again - no error, nothing wrong-looking in the diff - and renovating the
// dead one loses the work. tools/modelsplit.mjs is what catches that; tools/typenames.mjs catches
// two chain functions claiming one name.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// `firetower` is in this file's list but is NOT drawn here: it lives in city/verge.js, with the rest
// of what stands along a country road, and that file belongs to somebody else.
//
// ---------------------------------------------------------------------------------------------
// THE WINDOWS. Robert, at a screenshot of downtown: "i noticed the skyscrappers are still lifeless
// like the npcs dont even move and theres no windows or anything." A skyscraper was one glass-
// coloured box in three steps with a thin band round it per floor, and an office was a slab with
// five holes in two of its four walls. They are the skyline, so they are the first thing in every
// city shot.
//
// A WINDOW GRID THE CHEAP WAY. The obvious way to draw windows is one box per pane: 5 bays x 4
// walls x 28 floors is 560 boxes for ONE tower, and there are 42 of them. The way that costs a
// twentieth of that and reads better - because it is how a curtain wall is actually built - is to
// draw the parts BETWEEN the windows:
//
//   * the body of the tower in the glass colour,
//   * one HORIZONTAL spandrel band per floor, standing proud of the face (the slab edge), and
//   * CONTINUOUS VERTICAL MULLIONS running the whole height of a section, one box each.
//
// Six mullions and one band per floor per wall give a grid of 5 x n windows for 6 + n boxes instead
// of 5n. The windows are the holes left between them. Because the mullions are single tall boxes
// they still read from the other side of the city, where individual panes would be sub-pixel.
//
// WHERE THE GRID HAS TO BE. The lit windows at night are NOT drawn here - they are an additive
// emissive layer built by city/nightlife.js `facade()`, which third.js hands its own Mesher. That
// file hard-codes where the panes go, so this file's grid has to agree with it or the lights sit on
// the stonework at night:
//   skyscraper  floors at z = 1 + 3.2k while z < h*0.6, five bays at j*w*0.17 (j=-2..2), each pane
//               1.44 m tall and w*0.13 wide, on the full-width lowest section
//   office      three rows at z = 1.65 + 3.34j, five bays of (span-1)/5 centred on the wall
// Hence FLOOR (3.2), five bays, and the office's 3.34 m storey below: change one and the night
// lights come off the windows. Nothing here needs anything new from the lighting system.
import {mix} from './region.js'

// --- the small shared parts -------------------------------------------------------------------
// (local copies on purpose: models.js does not export shade/ring/point/facing, and adding exports to
// it would be an edit to a file twenty other agents are cutting branches out of right now)
const shades=new Map()
function shade(col,k){
 const key=col+k
 if(!shades.has(key)){
  const n=parseInt(col.slice(1),16)
  shades.set(key,'#'+[16,8,0].map(i=>Math.min(255,Math.floor((n>>i&255)*k+(i?3:10))).toString(16).padStart(2,'0')).join(''))
 }
 return shades.get(key)
}
// does a face with this outward direction face the camera? In 2D a box stuck on the far wall would
// paint over the body in front of it; in 3D there is no canvas and the depth buffer sorts everything.
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0
// a band of trim round a box - a string course, a parapet coping, a spandrel: thin strips on its
// four sides, only the ones facing the camera in 2D
const ring=(m,w,l,z,h,col,p=.06)=>{
 for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]])if(facing(m,nx,ny))
  m.box(nx*(w/2+p/2),ny*(l/2+p/2),z,ny?w+2*p:p,nx?l+2*p:p,h,col)
}
// parts drawn far to near, for the sloped shapes box() cannot order for us
const sorted=(m,parts)=>{const sy=p=>p[0]*m.ax+p[1]*m.ay-p[2]*m.lift;parts.sort((a,b)=>sy(a.c)-sy(b.c));for(const p of parts)p.draw()}
// a four-sided point - a pyramidion, a conical roof, a spire: base hw x hl at z0, apex at z1
const point=(m,hw,hl,z0,z1,cols,each)=>sorted(m,[[-hw,-hl,hw,-hl],[hw,-hl,hw,hl],[hw,hl,-hw,hl],[-hw,hl,-hw,-hl]]
 .map(([ax,ay,bx,by],k)=>({c:[(ax+bx)/3,(ay+by)/3,z0+(z1-z0)/3],draw(){m.poly(cols[k],ax,ay,z0,bx,by,z0,0,0,z1);each?.(ax,ay,bx,by,cols[k],k)}})))
// THE FOUR WALLS, numbered: 0 is -y (the front - every door in the game is at the middle of a
// building's -y face: inside.js doorPoint), 1 is +x, 2 is +y, 3 is -x. `u` runs along the wall, `z`
// is the bottom of the part, `d` is how far it stands proud and `out` pushes it further out still.
const NORMAL=[[0,-1],[1,0],[0,1],[-1,0]]
const shows=(m,side)=>facing(m,NORMAL[side][0],NORMAL[side][1])
const wall=(m,W,L,side,u,z,width,height,d,col,out=0)=>{
 const q=d/2+out
 if(side===0)m.box(u,-L/2-q,z,width,d,height,col)
 else if(side===1)m.box(W/2+q,u,z,d,width,height,col)
 else if(side===2)m.box(-u,L/2+q,z,width,d,height,col)
 else m.box(-W/2-q,-u,z,d,width,height,col)
}
// A CURTAIN WALL on one side: continuous mullions and a spandrel band per floor, so the windows are
// the holes between them. bays+1+floors boxes instead of bays*floors.
//
// `gap` is the bay pitch and `winZ`/`winH` say where this building's window sits inside a storey -
// all three are passed in rather than worked out here, because they have to match the lit panes
// nightlife.js draws at night. The first version of this put the spandrel 1.7 m under each floor's
// ceiling, which on an office landed it EXACTLY across the night pane at 1.65 + 3.34j: by day a
// window grid, by night a row of lights glowing out of the solid wall between two floors.
// `glassCol` paints the window band and `bandCol` the slab edge above it; a building passes
// whichever one its BODY is not. An office's body is its wall colour, so it needs the glass painted
// in and the wall between floors left alone; a skyscraper's body is already glass, so it needs the
// slab edge painted and the glass left alone. Both are one box a floor a wall either way. Getting
// this the wrong way round is what the first office looked like: a pale tower in light and dark
// stripes, with the mullions dividing nothing.
const curtain=(m,W,L,side,span,z0,z1,pitch,gap,winZ,winH,bays,mull,glassCol,bandCol,sill)=>{
 const floors=Math.max(1,Math.floor((z1-z0)/pitch))
 for(let k=0;k<=bays;k++)wall(m,W,L,side,(k-bays/2)*gap,z0,.19,z1-z0,.11,mull)
 for(let j=0;j<floors;j++){
  const z=z0+j*pitch
  if(glassCol)wall(m,W,L,side,0,z+winZ,span-.3,winH,.07,glassCol)        // the glazing itself
  if(bandCol)wall(m,W,L,side,0,z+winZ+winH,span-.5,pitch-winH,.1,bandCol)// the slab edge over it
  if(sill)wall(m,W,L,side,0,z+winZ-.16,span-.3,.16,.2,sill)              // and the sill under it
 }
}
// the eleven accents the city paints its trim with (models.js building() uses the same list, so a
// renovated office still matches the shop next door)
const ACCENT=['#e8473d','#13a8b0','#189d7c','#367ebf','#ee8d3b','#c74c69','#32759a','#f2af39','#548588','#8758ab','#f2704a']

export function towersModel(m,o){
 const {type:t,w,l,h,style:s=0}=o,B=m.box.bind(m)
 // Everything that varies in this file is keyed on WHERE the model stands, never on Math.random():
 // the chunk mesh is built once and kept, so a random number would be re-rolled on every rebuild
 // (RENOVATION.md). World metres go through mix() because a hand-rolled hash leaves the low bits
 // unmixed and % 4 reads exactly those (AUDIT.md, "Hashing a position").
 const H=k=>mix(k,Math.round(o.x),Math.round(o.y))

 // ============================================================================= OFFICE
 // 8.5 x 8.5 x 11-17.7 m, and the commonest building in the city. It was drawn by models.js
 // building(), which gave it a plinth, one band of windows per storey on TWO of its four walls and
 // flat painted panes on the other two - and seventeen colours, because every shade() of every wall
 // counted as one. Now: a stone ground storey with a real entrance under a canopy, a curtain wall
 // above it with mullions you can count, a cornice, a parapet, and a plant room, water tank and
 // aerial on the roof. The window rows stay on nightlife.js's 3.34 m pitch so the lit panes still
 // land in them at night.
 if(t==='office'){
  const base=['#d1e0e0','#efd8b9','#b8ccd1'][s%3],accent=o.shop?.color||ACCENT[s%11]
  const stone='#cfc8bc',glass='#31526e',pane='#517d95',white='#fffce9',mull='#9aa3ad',warm='#ffd587'
  const dk=shade(base,.84)                                   // the plant room on the roof, and the wreck
  const GF=3.34,rows=Math.max(1,Math.floor(h/GF))            // storeys, counted off the wall
  if(o.wreck){
   // burnt out: the shell, the slab edges where the floors gave way, the holes the glass blew out
   // of, the rubble it fell into and the lift shaft left standing
   const char=shade(base,.62)
   B(0,0,0,w,l,h,char);ring(m,w,l,h-.3,.3,dk,.1)
   for(let j=0;j<rows;j++)for(const side of [0,1,2,3])if(shows(m,side)){
    wall(m,w,l,side,0,j*GF+.74,(side%2?l:w)-.8,2.1,.14,glass)
    wall(m,w,l,side,0,j*GF+.5,(side%2?l:w)-.3,.22,.2,stone)
   }
   for(let k=0;k<5;k++)B((k-2)*w*.22,-l/2-.7-(k%2)*.4,0,1.5-(k%3)*.4,1.2,.5+(k%3)*.35,stone)
   B(0,0,h+.1,w*.7,l*.7,.3,mull);B(w*.2,0,h+.4,.34,.34,2.4,white)
   B(0,0,0,w*1.04,l*1.04,.2,pane)
   return true
  }
  // the body, and the accent plinth round its foot
  B(0,0,0,w,l,h,base)
  B(0,0,0,w+.19,l+.19,.42,accent)
  // THE GROUND STOREY, which is what somebody on the pavement is standing in front of: a stone
  // podium a hair wider than the shaft above, so the building is not one extruded box
  B(0,0,.42,w+.11,l+.11,GF-.42,stone)
  ring(m,w+.11,l+.11,GF-.34,.34,white,.14)                   // the string course over it
  for(const side of [0,1,2,3]){
   if(!shows(m,side))continue
   const span=side%2?l:w,gap=(span-1)/5                      // nightlife.js's own bay pitch
   // the shaft's curtain wall: five bays of mullion, a spandrel and a sill a storey
   curtain(m,w,l,side,span,GF,rows*GF,GF,gap,.74,2.31,5,mull,glass,0,white)
   // the ground floor's glazing, in bays, with the middle bay of the front wall the way in
   for(let k=0;k<5;k++){
    const u=(k-2)*gap
    if(side===0&&k===2){
     // THE ENTRANCE. 2.4 m of door for a 1.7 m player, two leaves with a mullion between them, an
     // accent threshold and three steps up off the pavement. inside.js enters every building at the
     // middle of its -y wall, so this is the one place it can be.
     for(const d of [-1,1])wall(m,w,l,side,u+d*.6,.52,1.02,2.4,.16,glass)
     wall(m,w,l,side,u,.52,.22,2.52,.2,mull)
     wall(m,w,l,side,u,.3,2.6,.22,.3,accent)
     for(let q=0;q<3;q++)B(u,-l/2-.62+q*.22,q*.14,2.9-q*.3,.5,.16,stone)
     continue
    }
    wall(m,w,l,side,u,.72,gap-.34,2.1,.15,glass)
    wall(m,w,l,side,u,1.5,gap-.62,1.0,.1,pane,.1)            // the reflection band across the glass
   }
   // a few panes left lit through the shaft, so the facade is not one even sheet by day either
   for(let j=1;j<rows;j++)for(let k=0;k<5;k++)
    if((H(5101+j*7+k*31+side*3)>>>4)%9===0)wall(m,w,l,side,(k-2)*gap,j*GF+.9,gap-.5,1.5,.09,warm,.1)
  }
  // THE CANOPY over the door, on two slim posts, with a lit soffit and the accent fascia
  B(0,-l/2-1.15,2.86,4.3,2.4,.26,white)
  B(0,-l/2-2.3,2.9,4.4,.14,.18,accent)
  B(0,-l/2-1.15,2.78,3.4,2.0,.08,warm)
  for(const d of [-1,1])B(d*1.9,-l/2-2.0,.42,.17,.17,2.5,mull)
  // THE TOP: a projecting cornice, then a parapet standing above the roof, its height hashed off
  // the position so two offices on one street are not the same building twice
  const cap=.6+(H(2203)%4)*.28
  ring(m,w,l,h-.52,.52,white,.2)
  B(0,0,h,w+.28,l+.28,.17,mull)
  ring(m,w+.28,l+.28,h+.17,cap,base,.03)
  ring(m,w+.34,l+.34,h+.17+cap,.14,accent,.02)
  // THE ROOF, which you look down on from anything taller: the lift overrun, a plant room, a water
  // tank on legs, a run of ducting and an aerial with its lamp
  B(w*.17,l*.14,h+.17,w*.4,l*.34,2.3+(H(37)%3)*.5,dk)
  B(w*.17,l*.14,h+2.5,w*.44,l*.38,.16,mull)
  B(-w*.24,l*.2,h+.17,1.5,1.5,.9,mull)
  for(let k=0;k<3;k++)B(-w*.24+(k-1)*.5,l*.2,h+1.07,.3,1.4,.2,dk)
  if(H(911)%3){
   for(const d of [-1,1])B(-w*.26+d*.5,-l*.2,h+.17,.16,.16,1.1,mull)
   B(-w*.26,-l*.2,h+1.27,1.7,1.7,1.1,white)
   ring(m,1.7,1.7,h+1.9,.12,mull,.04)
  }
  B(w*.3,-l*.26,h+.17,.14,.14,3.1+(H(53)%4)*.6,mull)
  B(w*.3,-l*.26,h+3.2+(H(53)%4)*.6,.36,.36,.26,accent)
  return true
 }

 // ============================================================================= SKYSCRAPER
 // 22 x 22 x 44-92 m, and 42 of them are the downtown skyline. It was a glass box in three steps
 // with a thin band per floor and NO DOOR AT ALL - inside.js has entered it at the middle of its -y
 // wall since interiors went in, and there was nothing drawn there to walk through. Now it is a
 // building: a stone podium with a glazed lobby and brass doors under the canopy, a shaft with a
 // curtain wall of mullions and spandrels, two setbacks each with their own grid, a lit crown, a
 // plant room, a cooling tower and an aerial - over the roof you can walk out onto (inside.js
 // roofOf puts the stair hut and the helicopter up there).
 if(t==='skyscraper'){
  const k=s%4
  const glass=['#4f8fc0','#3d8a7a','#2f3a4f','#c9a86a'][k]
  const frame=['#dfe6ee','#c8d6d0','#1c2230','#8a6a3a'][k]
  const light=['#82f4ff','#83ffd7','#ff6094','#ffe497'][k]
  const stone=['#b9c2cc','#aebbb4','#2a3344','#a08a66'][k]
  const dark=shade(glass,.76),deck='#5d6476',metal='#9aa3ad',white='#fffce9',gold='#ffd23f'
  const FLOOR=3.2                                            // nightlife.js's lit panes are on this pitch
  const POD=1+FLOOR*(2+H(601)%2)                              // 7.4 or 10.6 - a whole floor count,
  //                                                          so the grid above it stays on the night grid
  // THE THREE STACKED SECTIONS. The lowest keeps the full footprint up to h*0.62, because that is
  // where nightlife.js stops putting lit panes (floor < h*0.6, at l*0.5+0.06).
  let z=0
  for(const [f,hh] of [[1,.62],[.82,.24],[.62,.14]]){
   const tw=w*f,tl=l*f,th=h*hh
   B(0,0,z,tw,tl,th,glass)
   // the curtain wall. The podium takes the bottom of section one, so section one's grid starts
   // above it; the setbacks get fewer bays, because they are narrower.
   for(const side of [0,1,2,3])if(shows(m,side)){
    const span=side%2?tl:tw,bays=f>.9?5:f>.7?4:3
    curtain(m,tw,tl,side,span,z||POD,z+th,FLOOR,f>.9?span*.17:(span-1.2)/bays,0,1.44,bays,frame,0,dark,0)
   }
   // the corner piers, which are what stop a glass tower reading as a slab
   for(const sx of [-1,1])for(const sy of [-1,1])B(sx*(tw/2-.38),sy*(tl/2-.38),z,.9,.9,th,frame)
   // and a band where this section sits on the one below
   ring(m,tw,tl,z+th-.5,.72,frame,.22)
   z+=th
  }
  // THE PODIUM: a different storey at street level - stone, the lobby's double-height glazing, and
  // a colonnade of piers standing in front of it
  B(0,0,0,w+.4,l+.4,POD,stone)
  ring(m,w+.4,l+.4,POD-.7,.7,white,.26)
  for(const side of [0,1,2,3]){
   if(!shows(m,side))continue
   const span=side%2?l:w,gap=(span-1.6)/5
   wall(m,w+.4,l+.4,side,0,1.1,span-1.1,POD-2.6,.22,dark)    // the lobby glass behind the piers
   wall(m,w+.4,l+.4,side,0,POD-2.3,span-1.1,.4,.3,frame)     // the mezzanine band across it
   for(let q=0;q<=5;q++)wall(m,w+.4,l+.4,side,(q-2.5)*gap,0,1.0,POD-.7,.3,stone)
  }
  // THE WAY IN: two brass door leaves, a mullion, a lit transom and three steps
  for(const d of [-1,1])B(d*1.35,-l/2-.42,.3,2.2,.3,2.7,gold)
  B(0,-l/2-.44,.3,.34,.34,2.9,frame)
  B(0,-l/2-.5,3.0,5.6,.36,.5,frame)
  B(0,-l/2-.78,3.2,4.4,.16,.18,light)                       // clear of the frame, or it is inside it
  for(let q=0;q<3;q++)B(0,-l/2-1.0+q*.26,q*.15,6.6-q*.5,.58,.17,stone)
  // THE CANOPY. It was two boxes; now it has a fascia, a lit soffit and hangers back to the wall.
  B(0,-l/2-1.5,3.7,8.6,3.0,.34,frame)
  B(0,-l/2-2.95,3.76,8.6,.16,.2,light)
  B(0,-l/2-1.5,3.6,7.2,2.4,.1,white)
  for(const d of [-1,1])B(d*3.4,-l/2-1.0,3.4,.16,1.9,.9,metal)
  // THE LIT BAND UNDER THE CROWN, which is what makes a tower read at night. There were also two
  // "light strips up the shaft" drawn at x = +-w*.31 and l*.62 deep - INSIDE the glass, 51 m tall
  // apiece, on 70 towers, and never visible from anywhere (tools/buried.mjs). They were kept from
  // the flat painter's view, where a box painted over the body showed; in 3D they have been two of
  // the largest invisible boxes in the world. Standing them proud of the facade was tried and put a
  // saturated 51 m neon stripe up two faces of every tower in daylight, which is not what the model
  // looks like, so they are gone: the band below and nightlife.js's lit panes carry the night.
  ring(m,w*.82,l*.82,h*.85,.42,light,.16)
  // THE CROWN: a stepped parapet, a glazed crown storey and a lit cap, hashed off the position so
  // the tops of two towers in one skyline differ even when they are the same style
  const crown=2.2+(H(773)%4)*.9
  ring(m,w*.62,l*.62,h-1.4,1.4,frame,.3)
  B(0,0,h,w*.46,l*.46,crown,dark)
  ring(m,w*.46,l*.46,h+crown-.4,.5,light,.14)
  B(0,0,h+crown,w*.52,l*.52,.26,frame)
  // THE ROOF you walk out onto: the ledge round it, a plant room, a cooling tower with its ducting,
  // the aerial and its beacon - then the helipad's circle and cross
  const rw=w*.62,rl=l*.62,mast=5.4+(H(97)%4)*1.1
  for(const [x,y,ww,ll] of [[0,rl/2-.15,rw,.3],[0,-rl/2+.15,rw,.3],[rw/2-.15,0,.3,rl],[-rw/2+.15,0,.3,rl]])B(x,y,h,ww,ll,.55,frame)
  B(rw*.3,rl*.3,h,3.4,3.0,2.4,deck);B(rw*.3,rl*.3,h+2.4,3.7,3.3,.18,metal)
  B(-rw*.32,rl*.3,h,2.2,2.2,1.6,metal)
  // (no band round the cooling tower and no ducting on top of it: ring() here cannot be offset, so
  //  the band was drawn round the MODEL's centre line - inside the crown storey, 4 m from the tower
  //  it belonged to - and the three ducts stood inside the crown too. Seven boxes, none visible.)
  B(-rw*.3,-rl*.3,h,.22,.22,mast,metal);B(-rw*.3,-rl*.3,h+mast,.5,.5,.4,light)
  // AND NO HELIPAD. There is no room for one. The crown storey stands on this roof at w*.46 across
  // (+-5.1 m on a 22 m tower) and the pad's 8.2 m circle was drawn at the middle of it, so the ring
  // of 20 quads AND the three bars of its cross were inside the crown. It cannot be moved out - the
  // clear ring between the crown and the roof ledge is 1.7 m wide - so it goes, and the ledge, the
  // plant room, the cooling tower, the mast and its beacon are the roof you walk out onto.
  return true
 }

 // ============================================================================= TOWER
 // 5 x 5 x 12 m: the observation tower on four legs. It was seven boxes - four legs, a cab, a white
 // band and a red stripe. Now the legs are braced and laddered, the deck has planks and a handrail,
 // the cab has a window grid and a door you could walk through, and there is a dish and a beacon on
 // the roof.
 if(t==='tower'){
  const leg='#2f3a52',brace='#44506b',deck='#8a94a8',cab='#9dd1d7',frame='#fffce9',roof='#fb493d',metal='#c9ccd2',warm='#ffd587'
  const lz=6.4
  for(const x of [-1,1])for(const y of [-1,1]){
   B(x*1.41,y*1.41,0,.42,.42,lz,leg)
   B(x*1.41,y*1.41,0,.6,.6,.4,brace)                         // the pad each leg stands on
  }
  // the cross-bracing, which is what says "tower" rather than "box on sticks"
  for(const q of [1.5,3.4,5.1])for(const x of [-1,1]){
   B(x*1.41,0,q,.2,2.6,.18,brace);B(0,x*1.41,q,2.6,.2,.18,brace)
  }
  // a ladder up the back corner, so there is a way to the deck a person could use
  B(1.41,1.9,.2,.1,.1,6.2,metal);B(1.9,1.9,.2,.1,.1,6.2,metal)
  for(let q=0;q<10;q++)B(1.65,1.9,.5+q*.6,.6,.08,.07,metal)
  // the deck, its planks and the toe board round the edge
  B(0,0,lz,4.9,4.9,.26,deck)
  for(let q=0;q<5;q++)B((q-2)*.98,0,lz+.26,.9,4.8,.03,brace)
  ring(m,4.9,4.9,lz+.26,.28,brace,.06)
  // the cab: four bays of window a side, a door on the front, a brow over the glass
  B(0,0,lz+.3,4.5,4.5,3.4,cab)
  for(const side of [0,1,2,3]){
   if(!shows(m,side))continue
   for(let q=0;q<=4;q++)wall(m,4.5,4.5,side,(q-2)*1.02,lz+.3,.2,3.4,.1,frame)
   wall(m,4.5,4.5,side,0,lz+2.5,4.4,.3,.14,frame)
   wall(m,4.5,4.5,side,0,lz+.55,4.4,.42,.16,brace)
  }
  B(0,-2.3,lz+.3,1.0,.14,2.2,brace)                          // the door
  B(.38,-2.38,lz+1.3,.16,.1,.14,metal)                       // and its handle
  for(const d of [-1,1])wall(m,4.5,4.5,0,d*1.5,lz+1.0,.8,1.0,.1,warm,.08)
  // the roof: a slab, the red band, a coping, a dish on a bracket and the beacon mast
  B(0,0,lz+3.7,4.8,4.8,.3,frame)
  B(0,0,lz+4.0,5.3,5.3,.5,roof)
  ring(m,5.3,5.3,lz+4.5,.22,leg,.05)
  B(1.3,1.3,lz+4.5,.9,.9,1.3,metal);B(1.3,.5,lz+5.2,1.5,.5,1.5,frame)
  B(-1.2,-1.2,lz+4.5,.18,.18,2.2,metal);B(-1.2,-1.2,lz+6.7,.42,.42,.34,roof)
  return true
 }

 // ============================================================================= WATCHTOWER
 // 3.2 x 3.2 x 8 m, on the army ground and the castle wall. Four posts, a deck, a rail and a point.
 // Now with bracing, a ladder, planks you can count, a canvas screen, a lantern and a roof in two
 // tiers with a finial.
 if(t==='watchtower'){
  const leg='#6b5236',brace='#5a4530',deck='#7a5d3e',plank='#8a6a47',rail='#9c7a52',roof='#4f553b',dark='#3c402c',lamp='#ffd587',canvas='#d8cfae'
  const dz=h-2.4
  for(const x of [-1,1])for(const y of [-1,1]){
   B(x*1.2,y*1.2,0,.28,.28,dz,leg)
   B(x*1.2,y*1.2,0,.44,.44,.3,brace)
  }
  for(const q of [dz*.3,dz*.62])for(const x of [-1,1]){
   B(x*1.2,0,q,.16,2.3,.14,brace);B(0,x*1.2,q,2.3,.16,.14,brace)
  }
  B(1.2,1.55,.2,.09,.09,dz-.2,leg);B(1.2,-1.55,.2,.09,.09,dz-.2,leg)
  for(let q=0;q<7;q++)B(1.2,0,.4+q*(dz-.8)/6,.09,2.9,.07,rail)  // the ladder's rungs
  B(0,0,dz,w+.4,l+.4,.26,deck)
  for(let q=0;q<4;q++)B((q-1.5)*.92,0,dz+.26,.84,w+.34,.03,plank)
  // the rail: a top rail on posts with a kick board under it, not one solid parapet
  for(const [x,y,ww,ll] of [[0,-(l+.4)/2,w+.4,.12],[0,(l+.4)/2,w+.4,.12],[-(w+.4)/2,0,.12,l+.4],[(w+.4)/2,0,.12,l+.4]]){
   if(!facing(m,x?Math.sign(x):0,y?Math.sign(y):0))continue
   B(x,y,dz+.26,ww,ll,.34,rail);B(x,y,dz+1.08,ww,ll,.16,rail)
  }
  for(const x of [-1,1])for(const y of [-1,1])B(x*1.45,y*1.45,dz+.26,.16,.16,1.0,leg)
  // a canvas screen on the back of it, and the lantern that makes it read at night
  B(0,1.65,dz+.4,w+.1,.08,.9,canvas)
  B(-1.3,-1.3,dz+1.26,.3,.3,.42,lamp)
  // the roof: a boarded soffit, the shingled point above it, and the finial
  B(0,0,dz+1.26,w+.9,l+.9,.22,dark)
  point(m,(w+.9)/2,(l+.9)/2,dz+1.48,dz+2.5,[roof,dark,roof,dark])
  B(0,0,dz+2.4,.6,.6,.3,dark);B(0,0,dz+2.7,.22,.22,.4,leg)
  return true
 }

 // ============================================================================= WATERTOWER
 // 4.2 x 4.2 x 10 m. Four legs, a drum, three hoops and a cone. Now: braced legs, a ladder all the
 // way up, a railed catwalk round the tank, staves and riveted hoops, a downpipe, a spout and a
 // finial.
 if(t==='watertower'){
  const leg='#7a5232',brace='#6a4729',tank='#9b6a42',hoop='#4f3a2a',roof='#7d5a3c',dark='#5d422c',metal='#b9bec8',rail='#8a6a47',white='#f2efe6'
  for(const x of [-1,1])for(const y of [-1,1]){
   B(x*1.5,y*1.5,0,.34,.34,6.4,leg)
   B(x*1.5,y*1.5,0,.52,.52,.36,brace)
  }
  for(const q of [1.4,3.2,5.0])for(const x of [-1,1]){
   B(x*1.5,0,q,.18,2.9,.16,brace);B(0,x*1.5,q,2.9,.18,.16,brace)
  }
  B(1.5,1.9,.2,.1,.1,6.3,metal);B(1.9,1.9,.2,.1,.1,6.3,metal)
  for(let q=0;q<10;q++)B(1.7,1.9,.5+q*.6,.5,.08,.07,metal)
  // the catwalk round the tank with its rail - what makes it a thing people service
  B(0,0,6.4,w+1.5,l+1.5,.18,leg)
  for(const [x,y,ww,ll] of [[0,-(l+1.5)/2,w+1.5,.1],[0,(l+1.5)/2,w+1.5,.1],[-(w+1.5)/2,0,.1,l+1.5],[(w+1.5)/2,0,.1,l+1.5]]){
   if(!facing(m,x?Math.sign(x):0,y?Math.sign(y):0))continue
   B(x,y,6.58,ww,ll,.9,metal)
  }
  // the tank, its staves and its riveted hoops
  B(0,0,6.58,w,l,2.6,tank)
  for(const side of [0,1,2,3])if(shows(m,side))for(let q=0;q<5;q++)wall(m,w,l,side,(q-2)*.82,6.58,.1,2.6,.07,rail)
  for(const z2 of [6.9,7.9,8.8])ring(m,w,l,z2,.17,hoop,.05)
  B(0,-l/2-.07,7.3,.9,.14,.9,white)                          // the painted band ON the front of it
  // the downpipe from the tank to the ground, and the overflow spout
  B(-1.75,1.75,.2,.22,.22,6.4,metal)
  // THE OVERFLOW SPOUT has to reach out PAST the tank. Drawn at y=1.5 it was inside the catwalk deck,
  // and anywhere short of the tank wall it is inside the tank: it runs from the downpipe to clear of
  // the catwalk rail, which is also what makes it read as an overflow rather than a lump.
  const spy=l/2+1.15
  B(-1.75,(1.75+spy)/2,6.72,.22,spy-1.75,.22,metal)
  // the roof, its vent and the finial
  point(m,w/2+.2,l/2+.2,9.18,h,[roof,dark,roof,dark])
  B(0,0,h-.2,.6,.6,.4,dark);B(0,0,h+.2,.18,.18,.6,metal)
  return true
 }

 // ============================================================================= ATCTOWER
 // 5 x 5 x 17 m at the airport, six boxes of it. Now: a door and a stair window up the shaft, floor
 // bands, a railed gallery under the cab, glazing with mullions, equipment on the roof, a radar and
 // a beacon.
 if(t==='atctower'){
  const sh='#d9dde2',band='#eef2f5',glass='#5fa8cf',gdark='#3d7fa0',mast='#c9ccd2',red='#fb493d',dark='#4a5464',deck='#9aa3ad'
  const sw=w*.5,sl=l*.5,cz=h-4
  B(0,0,0,sw,sl,cz,sh)
  B(0,0,0,sw+.5,sl+.5,.5,deck)                               // the base it is cast into
  for(let q=1;q*3.4<cz;q++)ring(m,sw,sl,q*3.4,.24,band,.07)  // a floor band every storey
  for(let q=0;q*2.2<cz-2.8;q++)B(0,-sl/2-.05,2.3+q*2.2,.8,.1,1.5,gdark)  // the stair window, in panes
  B(0,-sl/2-.06,0,1.1,.1,2.2,dark)                           // the door at the foot
  B(0,-sl/2-.1,2.16,1.3,.12,.16,band)
  // the gallery: a walkway all the way round under the cab, railed
  B(0,0,cz,w+.8,l+.8,.4,deck)
  for(const [x,y,ww,ll] of [[0,-(l+.8)/2,w+.8,.1],[0,(l+.8)/2,w+.8,.1],[-(w+.8)/2,0,.1,l+.8],[(w+.8)/2,0,.1,l+.8]]){
   if(!facing(m,x?Math.sign(x):0,y?Math.sign(y):0))continue
   B(x,y,cz+.4,ww,ll,.9,mast)
  }
  // the cab: glass in bays with mullions between the panes, on the sill it sits on
  B(0,0,cz+.4,w,l,.34,band)
  B(0,0,cz+.74,w*.94,l*.94,2.5,glass)
  for(const side of [0,1,2,3])if(shows(m,side))
   for(let q=0;q<=4;q++)wall(m,w*.94,l*.94,side,(q-2)*(w*.94-.4)/4,cz+.74,.16,2.5,.09,band)
  ring(m,w*.94,l*.94,cz+1.9,.2,gdark,.06)
  // the roof: the cornice, the equipment platform, the radar on its post and the beacon
  B(0,0,cz+3.24,w*1.06,l*1.06,.5,band)
  B(0,0,cz+3.74,w*.72,l*.72,.3,deck)
  B(-1.0,-1.0,cz+4.04,.9,.9,.7,dark)
  B(1.1,1.1,cz+4.04,.2,.2,1.5,mast);B(1.1,1.1,cz+5.54,1.9,.5,.7,band)
  B(0,0,cz+4.04,.18,.18,3.2,mast);B(0,0,cz+7.24,.34,.34,.3,red)
  return true
 }

 // ============================================================================= TURRET
 // 5 x 5 x 12 m, on every corner of the castle. Sixteen boxes: a drum, four courses, one arrow slit
 // and a cone. Now: a battered foot, courses you can count, a corbel table and crenellations above
 // it, arrow slits on each face, a door with a lintel, a tiled roof in courses and a pennant.
 if(t==='turret'){
  const st='#a39b8c',dk='#8c8477',mortar='#b9b1a2',roof='#3a5fa8',rdk='#284478',door='#4a3526',slit='#2a2530',flag='#d93030',pole='#5a4632'
  B(0,0,0,w+.7,l+.7,1.1,dk)                                  // the battered foot, splayed out
  B(0,0,1.1,w,l,h-1.1,st)
  for(let q=1;q<7;q++)ring(m,w,l,1.1+q*(h-1.1)/7,.14,q%2?mortar:dk,.05)
  // the corbels, then the parapet they carry - the two together are what reads as a castle
  for(const side of [0,1,2,3])if(shows(m,side))for(let q=0;q<5;q++)
   wall(m,w,l,side,(q-2)*1.02,h-1.5,.5,.5,.34,dk)
  B(0,0,h-1,w+.8,l+.8,1.0,st)
  for(const side of [0,1,2,3])if(shows(m,side))for(let q=0;q<4;q++)
   wall(m,w+.8,l+.8,side,(q-1.5)*1.3,h,.72,.7,.12,st)        // the crenellations
  // arrow slits on every face, not just the front, and a door at the foot
  for(const side of [0,1,2,3])if(shows(m,side)){
   wall(m,w,l,side,0,h*.52,.42,1.4,.08,slit)
   wall(m,w,l,side,0,h*.3,.42,1.0,.08,slit)
  }
  B(0,-l/2-.05,0,1.2,.1,2.2,door)
  B(0,-l/2-.09,2.1,1.5,.12,.3,dk)                            // the lintel over it
  B(.42,-l/2-.12,1.1,.14,.1,.14,mortar)
  // the roof, its tile courses and the pennant on the pole
  point(m,(w+.8)/2,(l+.8)/2,h+.7,h+4.8,[roof,rdk,roof,rdk])
  for(const z2 of [h+1.6,h+2.6])ring(m,(w+.8)*(1-(z2-h-.7)/4.1),(l+.8)*(1-(z2-h-.7)/4.1),z2,.12,rdk,.03)
  B(0,0,h+4.6,.14,.14,1.4,pole);B(.5,0,h+5.4,.9,.07,.5,flag)
  return true
 }

 // ============================================================================= KEEP
 // 16 x 16 x 15 m, the castle's middle. It had courses, merlons and a gate. Now it also has a
 // plinth, corner buttresses stepped back as they rise, machicolations under the wall-walk, window
 // bays with sills on all four walls, a portcullis, banners either side of the gate, a stair turret
 // and a tiled roof over the hall.
 if(t==='keep'){
  const st='#a8a091',dk='#8f8779',lt='#bdb5a5',door='#4a3526',slit='#2a2530',roof='#6b4a33',metal='#8a8f98',banner='#b8343f',wood='#7a5232'
  B(0,0,0,w+1.1,l+1.1,1.4,dk)                                // the plinth the walls stand on
  B(0,0,1.4,w,l,h-1.4,st)
  for(let q=1;q<6;q++)ring(m,w,l,1.4+q*(h-1.4)/6,.16,q%2?lt:dk,.06)
  for(const sx of [-1,1])for(const sy of [-1,1]){
   B(sx*(w/2-.4),sy*(l/2-.4),1.4,1.9,1.9,h*.6,lt)
   B(sx*(w/2-.4),sy*(l/2-.4),1.4+h*.6,1.5,1.5,h*.4-1.4,st)
  }
  for(const side of [0,1,2,3])if(shows(m,side))for(let q=0;q<7;q++)
   wall(m,w,l,side,(q-3)*2.0,h-1.9,1.0,.8,.5,dk)             // the machicolations
  B(0,0,h-1.1,w+1.2,l+1.2,1.1,st)
  for(let q=0;q<6;q++){
   const a=-w/2+.7+q*(w-1.4)/5
   for(const y of [-l/2-.6,l/2+.6])if(facing(m,0,Math.sign(y)))B(a,y,h,1.1,.9,1.1,st)
   for(const x of [-w/2-.6,w/2+.6])if(facing(m,Math.sign(x),0))B(x,a,h,.9,1.1,1.1,st)
  }
  for(const side of [0,1,2,3])if(shows(m,side))for(const zq of [5.4,9.4])for(const u of [-w*.27,w*.27]){
   wall(m,w,l,side,u,zq,1.1,1.9,.1,slit)
   wall(m,w,l,side,u,zq-.26,1.5,.26,.3,lt)
   wall(m,w,l,side,u,zq+1.9,1.4,.24,.2,dk)
  }
  // THE GATE: a 4.4 m arch a cart would fit through, its portcullis, and a banner each side
  B(0,-l/2-.06,0,3.2,.12,4.4,door)
  for(let q=0;q<5;q++)B(0,-l/2-.14,1.55+q*.62,3.3,.06,.1,metal)  // above the plinth, or inside it
  for(let q=0;q<4;q++)B(-1.2+q*.8,-l/2-.14,.4,.1,.06,4.0,metal)
  B(0,-l/2-.1,4.4,3.8,.14,.5,lt)
  for(const d of [-1,1]){
   B(d*2.9,-l/2-.1,4.6,.16,.16,3.4,wood)
   B(d*2.9,-l/2-.18,5.4,1.0,.1,2.2,banner)
  }
  // the stair turret on one corner, and the tiled roof over the hall inside the walk
  B(w/2-1.6,-l/2+1.6,1.4,2.6,2.6,h+1.6,lt)
  point(m,1.5,1.5,h+3.0,h+5.6,[roof,wood,roof,wood])
  B(0,0,h,w-2.6,l-2.6,.3,wood)
  point(m,(w-2.6)/2,(l-2.6)/2,h+.3,h+3.2,[roof,wood,roof,wood])
  return true
 }

 // ============================================================================= OBELISK
 // 1.7 x 1.7 x 9.5 m, in the desert ruins. A block, a shaft, four bands and a gold tip. Now it
 // stands on a stepped plinth, the shaft has corner chamfer strips that break its hard edges
 // without rounding them, inscription bands run up all four faces, and there is a collar under the
 // pyramidion.
 if(t==='obelisk'){
  const pl='#c9a46a',pdk='#ab8a58',sh='#e4c487',band='#b48f57',c1='#ffd45a',c2='#e6b93e',c3='#d3a532',c4='#f0c64a'
  B(0,0,0,w+1.3,l+1.3,.34,pdk)
  B(0,0,.34,w+.8,l+.8,.3,pl)
  B(0,0,.64,w+.34,l+.34,.34,pdk)
  B(0,0,.98,w,l,h-2.3,sh)
  for(const sx of [-1,1])for(const sy of [-1,1])B(sx*w*.46,sy*l*.46,.98,.22,.22,h-2.3,band)
  for(const side of [0,1,2,3])if(shows(m,side))for(let q=0;q<4;q++)
   wall(m,w,l,side,0,1.5+q*1.6,w*.56,.62,.04,band)
  B(0,0,h-1.32,w+.2,l+.2,.2,pdk)                             // the collar under the tip
  point(m,w*.38,l*.38,h-1.12,h,[c1,c2,c3,c4])
  return true
 }

 // ============================================================================= COLUMN
 // 1.3 x 1.3 x 5.2 m: a classical column in the ruins. Three boxes and three bands before. Now it
 // has a stepped plinth, a torus at the foot, a fluted shaft, a necking, an echinus and an abacus -
 // the parts a column actually has - and moss where the stone meets the ground.
 if(t==='column'){
  const pl='#d6bd88',sh='#ecd8a6',flute='#dcc694',band='#cdb27e',cap='#e8d6a8',ab='#c9ae7a',moss='#7d9a5a'
  B(0,0,0,w*1.55,l*1.55,.26,band)
  B(0,0,.26,w*1.25,l*1.25,.26,pl)
  B(0,0,.52,w*1.08,l*1.08,.22,band)                          // the torus
  B(0,0,.74,w*.82,l*.82,h-1.6,sh)
  for(const side of [0,1,2,3])if(shows(m,side))for(let q=0;q<4;q++)
   wall(m,w*.82,l*.82,side,(q-1.5)*w*.19,.8,w*.12,h-1.74,.05,flute)
  B(0,0,h-.86,w*.9,l*.9,.16,band)                            // the necking
  B(0,0,h-.7,w*1.18,l*1.18,.3,cap)                           // the echinus
  B(0,0,h-.4,w*1.4,l*1.4,.4,ab)                              // the abacus
  for(let q=0;q<3;q++)B((q-1)*w*.85,(q%2?1:-1)*l*.85,0,.34,.34,.22+q*.08,moss)  // AT the foot, not in it
  return true
 }

 // ============================================================================= ARCH
 // The steel arch under a canyon bridge (canyon.js): 13 m across, 30 m along, springing from the
 // canyon walls up to the deck. Two ribs and six posts in two colours before. The ribs stay as
 // polygons - a parabola is the one thing in this file that genuinely is not a box - but everything
 // hung on them is boxes now: a bottom chord, splice plates, portal frames tying the two ribs into
 // one structure, hangers, and bearing shoes where they land on the rock.
 if(t==='arch'){
  const rib='#c0532e',rdk='#a3452a',post='#b04a28',brace='#d4663c',plate='#8d3a22',bolt='#e8e2d2'
  const top=o.top,hl=l/2,curve=y=>top-1.2-11*(2*y/l)**2
  for(const x of [-4.6,4.6]){
   for(let q=0;q<12;q++){
    const y0=-hl+q*l/12,y1=y0+l/12
    m.poly(rib,x-.3,y0,curve(y0),x+.3,y0,curve(y0),x+.3,y1,curve(y1),x-.3,y1,curve(y1))
    m.poly(rdk,x+.3,y0,curve(y0)-.6,x+.3,y1,curve(y1)-.6,x+.3,y1,curve(y1),x+.3,y0,curve(y0))
    m.poly(plate,x-.26,y0,curve(y0)-.95,x+.26,y0,curve(y0)-.95,x+.26,y1,curve(y1)-.95,x-.26,y1,curve(y1)-.95)
    if(q%3===0)m.poly(bolt,x-.34,y0,curve(y0)-.7,x+.34,y0,curve(y0)-.7,x+.34,y0+.3,curve(y0+.3)-.7,x-.34,y0+.3,curve(y0+.3)-.7)
   }
   for(let q=1;q<6;q++){
    const y=-hl+q*l/6,z=curve(y),len=top-1-z
    // at mid-span the rib comes so close to the deck that the post is 0.2 m long - shorter than its
    // own shoe, and sealed inside it. There the shoe is the whole of the bearing.
    if(len>.36){
     B(x,y,z,.3,.3,len,post)
     B(x,y,z+len*.5,.46,.46,.26,plate)                       // the splice plate halfway up each post
    }
    B(x,y,z,.54,.54,.3,plate)                                // and its shoe
   }
  }
  // the portal frames across the arch, with a hanger either side on every other frame
  for(let q=0;q<=6;q++){
   const y=-hl+q*l/6
   B(0,y,curve(y)+.2,9.8,.3,.3,rdk)
   B(0,y,curve(y)-.7,9.2,.24,.24,plate)
   if(q%2===0)for(const d of [-1,1])B(d*2.4,y,curve(y)+.5,.22,.22,.9,brace)
  }
  for(const x of [-4.6,4.6])for(const y of [-hl,hl])B(x,y,curve(y)-1.3,1.5,1.5,1.5,plate)
  return true
 }

 // ============================================================================= MINIPYRAMID
 // 17 x 17 x 11 m, in the desert ruins, and you can go in (inside.js ENTER: 'tomb'). It shared the
 // big pyramid's branch - four sloping faces of forty-two polygons in FOURTEEN colours, which is
 // both over the palette and the least cubey thing in the category. A smaller pyramid is a STEP
 // pyramid: seven courses of stacked box, each set in from the one below. More cubey, a quarter of
 // the triangles, and it now has a ceremonial stair up the front, a lintelled doorway a person fits
 // through, two braziers, a gold capstone and sand drifted against the bottom course.
 if(t==='minipyramid'){
  const s1='#ecc982',s2='#d9ae68',s3='#c8995a',mortar='#b9975c',door='#3a2716',lintel='#a8803f',gold='#ffd65e',gdk='#e9b93e',sand='#e8d6a8'
  const steps=7,cap=h*.88
  for(let q=0;q<steps;q++){
   const f=1-q*.115,z=q*cap/steps
   B(0,0,z,w*f,l*f,cap/steps,[s1,s2,s3][q%3])
   ring(m,w*f,l*f,z+cap/steps-.16,.18,mortar,.05)            // the course line on top of each step
  }
  for(let q=0;q<steps*2;q++){
   const z=q*cap/(steps*2)
   B(0,-l/2*(1-q*.0575)-.5,z,3.6,1.2,cap/(steps*2),q%2?s2:s1)// the stair, every tread its own box
  }
  for(const d of [-1,1])B(d*2.2,-l/2+.4,0,.5,.5,cap*.52,s3)  // the balustrade either side of it
  B(0,-l/2-.1,0,2.2,.2,2.4,door)                             // the doorway, 2.4 m of it
  B(0,-l/2-.18,2.4,3.0,.24,.5,lintel)
  for(const d of [-1,1])B(d*1.3,-l/2-.16,0,.4,.22,2.4,lintel)
  for(const d of [-1,1]){
   B(d*4.0,-l/2-1.0,0,1.1,1.1,.9,s3);B(d*4.0,-l/2-1.0,.9,1.4,1.4,.3,lintel)
  }
  B(0,0,cap,w*.2,l*.2,.3,gdk)
  point(m,w*.095,l*.095,cap+.3,h,[gold,gdk,gold,gdk])
  for(let q=0;q<4;q++)B((q-1.5)*w*.3,(q%2?1:-1)*(l/2+.4),0,w*.26,.9,.3+(q%3)*.12,sand)
  return true
 }

 // ============================================================================= RUIN
 // 3.2 x 1.6 x 1.2 m, and there are over a hundred scattered through the desert ruins. Three boxes
 // of broken wall. At 1.2 m you drive past it at bonnet height, so it is worth the parts: courses,
 // individual stones at the broken top, a doorway stub with its fallen lintel, blocks lying where
 // they fell, a toppled column drum, spoil and grass. WHICH stones are still there is hashed off
 // the position, so no two ruins in one ruin field are the same.
 if(t==='ruin'){
  const st='#d9be88',dk='#c9aa75',lt='#e4cb95',mortar='#b8a076',moss='#7d9a5a',grass='#8aa65a',dirt='#a89a7c'
  const n=H(1301)
  B(-w*.24,0,0,w*.5,l,h*.8,st)
  B(w*.3,.1,0,w*.42,l*.8,h*.52,dk)
  B(-.15,0,h*.8,w*.45,l*.7,h*.3,lt)
  for(let q=1;q<3;q++)ring(m,w*.5,l,q*h*.3,.08,mortar,.04)
  for(let q=0;q<5;q++)if((n>>>(q+2))&1)
   B(-w*.42+q*w*.21,(q%2?.2:-.2),h*(q<3?1.1:.52),w*.17,l*.42,.22+(q%3)*.1,q%2?dk:lt)
  B(w*.3,-l*.4,0,.9,.22,.8,dirt)                             // the doorway stub through the low piece
  B(w*.3+.1,-l*.52,.8,1.2,.3,.16,dk)                         // and the lintel that fell off it
  for(let q=0;q<3;q++)B(-w*.46-q*.3,(q%2?-1:1)*(l*.55+.2),0,.6-q*.08,.5,.34-q*.06,q%2?st:dk)
  B(w*.46,l*.5,0,.7,.7,.24,mortar);B(w*.46,l*.5,.24,.6,.6,.2,dk)
  B(0,0,0,w*1.02,l*1.1,.12,dirt)                             // the spoil round its foot
  for(let q=0;q<3;q++)if((n>>>(q+9))&1)B(-w*.3+q*w*.3,l*.42,.1,.3,.3,.3+(q%2)*.18,q%2?moss:grass)
  return true
 }

 return false
}
