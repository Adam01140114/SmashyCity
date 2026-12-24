// Shops and civic buildings - rank 5 in the renovation order (city/catalogue.js, category "buildings").
//
// The models this file is responsible for:
// shop mart northShop ridgeCafe saloon garage firehall policehq hospital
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
// ---------------------------------------------------------------------------------------------
// THE THREE MODELS IN THE LIST ABOVE THAT ARE *NOT* IN HERE, AND WHY. Read this before you go
// looking for them, because all three look like somebody forgot them and none of them was:
//
//   shop      - is NOT in the else-if ladder. It is drawn by `building()`, a METHOD on Model in
//               models.js reached through `big.includes(t) -> m.building(o)`, together with
//               display() in civic.js, the roller shutter in shops.js shopLife(), the neon in
//               third.js and the A-boards in curb.js. Built from a real placed item it draws 183
//               boxes in 40 COLOURS - four times Robert's ceiling of ten, and by a wide margin the
//               most detailed model in the game. Claiming the shop type in here would mean either
//               rebuilding all of that inside a ten-colour budget - that is, making it worse - or
//               failing tools/modelsplit.mjs section 5, which asserts the ceiling. Left where it
//               is, on purpose.
//               WHAT WOULD HAVE TO HAPPEN FIRST. `building()` was shared with house, barn, office
//               and depot when this was written; those four have since moved into their own
//               category files, so it now serves exactly TWO types, shop and diner (143 boxes / 38
//               colours). They are the same building on the same street and must not diverge, so
//               whoever takes shop takes diner in the same pass, and has to decide what the
//               ten-colour rule means for a model that is a shopfront, a window full of goods, an
//               awning, two signs and a flat above. Say the answer where you write it.
//               And do NOT write shop's type test out even in a comment: tools/modelsplit.mjs finds
//               a category file's types by grepping for that test, comment or not, and would then
//               build the shop and fail it on 40 colours - which is exactly what happened the first
//               time this note was written.
//   northShop - lives in city/scenic.js (the north-coast life pass), not in models.js.
//   ridgeCafe - lives in city/wilds.js (the landmark pass), not in models.js.
//
// WHERE THE DOOR IS, for whoever is building the interiors. city/inside.js `doorPoint` is
// `{x:o.x, y:o.y-o.l/2}` - the middle of the -y face, for every enterable building, with no
// exceptions. mart ('shop' inside), firehall ('office'), policehq ('police'), hospital ('hospital')
// and saloon ('saloon') are all enterable, so every one of them gets its real, player-sized door
// (2.1 m clear or more) at x=0 on the -y face in here, in a reveal with jambs, a lintel and a
// threshold step. The firehall's centre appliance bay MOVED to make room for it: it used to have
// three 5 m roller doors at x = -w/3, 0, +w/3, so the one place the game opens a door was a lorry
// shutter. The saloon is the awkward one: its false front is on the `o.dir` side, which is +y for
// half of them, so it now also gets a plain plank BACK door at -y - whichever way it faces, there
// is a real door where the game puts one.
// ---------------------------------------------------------------------------------------------
import {mix} from './region.js'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position"). These
// buildings sit at fixed offsets inside a 48 m chunk, so every one of their coordinates is an even
// number of metres - exactly the case a hand-rolled hash ending in a multiply gets wrong.
const hashOf=(o,k)=>mix(k,Math.round(o.x),Math.round(o.y))
const pick=(n,k,list)=>list[(n>>>k)%list.length]
// a signed wobble in [-amp,amp] off bit k of that hash - the thing that stops anything being uniform
const vary=(n,k,amp)=>((((n>>>k)&7)/7)-.5)*2*amp

// DOES THIS FACE OF THE BUILDING FACE THE CAMERA? The 2D city paints in call order, so a part on the
// far side would paint straight over the body that should hide it. In 3D (`!m.c`) there is no canvas
// and the depth buffer sorts everything, so everything draws. Same rule as models.js `facing`.
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0

export function shopsModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 // ------------------------------------------------------------------------------------------
 // MART - the forecourt shop at a petrol station (10 x 9 x 4.6). It was SIX boxes: a body, a band
 // of red round the top and one pale pane for a front. One tall retail storey is the right height
 // for it (world.js says so on purpose), so all the work here is making 4.6 m read as a real
 // shopfront: a stall riser you could lean a bike against, glazing a person's height, a fascia over
 // it and a parapet hiding the plant on the roof. 2.1 m door at x=0, which is where you go in.
 // ------------------------------------------------------------------------------------------
 if(t==='mart'){
  const n=hashOf(o,31)
  const stone='#b9b0a0',wall='#f2efe6',ink='#20293a',pane='#9fd0e8',goods='#ffe2a4'
  const metal='#8a9099',grille='#5c636e',trim='#fffce9'
  const brand=pick(n,3,['#e03a3a','#2f6fd0','#17a07f'])     // chains differ; the pumps stay red
  const fy=-l/2,sill=.62+vary(n,6,.06),head=3.02,fasc=3.2
  const bk=pick(n,12,[-1,1]),shelves=1+(n>>>15&1)           // the bracket sign's end; how full the window is
  // a part standing proud of the front wall: x, bottom, width, height, colour, thickness, offset out
  const F=(x,z,bw,bh,col,d=.13,out=0)=>B(x,fy-out-d/2,z,bw,d,bh,col)
  B(0,0,0,w+.22,l+.22,.2,stone)                              // the kerb course it stands on
  B(0,0,0,w,l,h,wall)
  B(0,0,fasc,w+.1,l+.1,.06,stone)                            // the string course under the fascia
  if(facing(m,0,-1)){
   for(let i=-1;i<=1;i+=2){
    F(i*2.62,.2,2.6,sill-.2,stone,.16)                       // the stall riser under the glass
    F(i*2.62,sill-.06,2.74,.1,trim,.2)                       // its weathered capping
    F(i*2.62,sill,2.4,head-sill,pane,.1,.02)                  // a glazed bay
    F(i*2.62,sill+.14,2.1,.5,goods,.06,.1)                   // the shelf of goods behind it
    if(shelves>1)F(i*2.62,sill+1.5,2.1,.34,goods,.06,.1)      // and, in a busier shop, one above it
    F(i*1.32,sill-.1,.2,head-sill+.3,ink,.17)                 // the mullion on its inner edge
    F(i*3.92,sill-.1,.2,head-sill+.3,ink,.17)                 // and the one on its outer edge
   }
   // THE DOOR. 2.1 m clear in a 2.42 m reveal, set back behind its own jambs - city/inside.js
   // doorPoint puts the way in at exactly x=0 on this face, so this is the door the game opens.
   F(0,0,2.42,2.42,ink,.1,.04)                               // the reveal, in shadow
   for(const d of [-1,1])F(d*1.14,0,.26,2.5,wall,.2)         // the jambs, proud of the wall
   F(0,2.42,2.62,.26,wall,.22)                               // the lintel over it
   for(const d of [-1,1]){
    F(d*.52,.08,.94,2.1,pane,.1,.1)                          // a glazed leaf
    F(d*.52,.08,.94,.34,ink,.11,.11)                         // its kick plate
    F(d*.18,.88,.09,.3,metal,.12,.14)                        // the pull handle
   }
   F(0,.02,2.9,.14,stone,.52)                                // the threshold step
   F(0,fasc,w+.12,.85,brand,.14)                             // the fascia
   F(0,fasc+.14,w-1.4,.56,trim,.1,.14)                       // the sign panel in it
   m.text('MART',0,fy-.4,fasc+.42,.78,brand,w-1.9)
   F(0,fasc-.02,3.4,.16,brand,1.2)                           // the canopy over the door
   F(0,fasc-.16,3.4,.16,trim,1.18)                           // its valance
   for(const d of [-1,1])F(d*1.6,fasc-.5,.12,.54,metal,.12,.9)// the stays holding it up
   // the bracket sign that hangs out over the footway, so you see the shop from down the street
   F(bk*(w/2-1.1),3.5,.13,.5,metal,1.1)
   B(bk*(w/2-1.1),fy-1.5,2.7,.14,.9,.8,brand)
  }
  B(0,0,h-.46,w+.16,l+.16,.46,wall)                          // the parapet
  B(0,0,h,w+.24,l+.24,.13,stone)                             // and its coping
  // the plant on the roof, on whichever half of it the hash puts it
  const rx=pick(n,9,[-1,1])*2.1
  B(rx,.6,h-.04,2.2,1.7,.86,metal)                           // the air conditioning
  for(let k=0;k<4;k++)B(rx,-.28,h+.12+k*.18,1.9,.1,.08,grille)   // the louvres in its side
  B(rx,.6,h+.82,2.3,1.8,.1,grille)                           // and its lid
  B(rx+1.6,-1.5,h-.04,.7,.7,1.3,metal)                       // the extract duct
  B(rx+1.6,-1.5,h+1.26,.9,.9,.2,grille)                      // its cowl
  B(-rx*.6,2.2,h-.04,1.1,1.1,.3,stone)                       // the roof hatch
  // the service end: a delivery door and the vents over it, only on the side you can see
  for(const d of [-1,1])if(facing(m,d,0)){
   B(d*(w/2+.09),l*.26,0,.18,1.1,2.24,ink)
   B(d*(w/2+.13),l*.26,2.24,.22,1.34,.2,wall)
   for(let k=0;k<2;k++)B(d*(w/2+.09),l*.26-1.9-k*1.2,2.5,.18,.9,.6,grille)
  }
  for(const d of [-1,1])B(d*(w/2-.5),fy-.75,0,.26,.26,.9,metal)  // bollards at the corners
  return true
 }

 // ------------------------------------------------------------------------------------------
 // SALOON - the western town's false front (14 x 10 x 7.5). It had fifteen boxes: a body, a flat
 // wall over the roof, a porch on four posts, a door and four window panes. The false front is the
 // whole point of the shape, so it keeps it and gains the parts that make a false front read as
 // carpentry - a cornice with brackets under it, clapboard courses, rafter tails under the porch,
 // shingles on it, batwing doors, shutters, a stove pipe.
 //
 // `o.dir` decides which side of the street it faces, so the porch is on the +y face for half of
 // them. city/inside.js always opens the door at -y, so the back door below is not decoration: it
 // is the door the game uses on every saloon whose porch points the other way.
 // ------------------------------------------------------------------------------------------
 if(t==='saloon'){
  const n=hashOf(o,53),kind=s%4,f=o.dir?-1:1,fy=-f*l/2,body=h-2.2
  const wall=['#b8743f','#9c6a4a','#c48a52','#8f7d6b'][kind]
  const trim=['#7a4524','#5d3d29','#80542f','#5c4f43'][kind]
  const sign='#f1dcae',dark='#5a3418',pane='#86c9d6',shingle='#6d5443',iron='#3b3a3c'
  const lamp='#ffc266',plank='#a07c53'
  // what makes two saloons on one boardwalk different buildings: how many boards the wall shows, how
  // wide the sign is, which shutters are painted and which end the stove pipe comes out of
  const courses=5+(n>>>3&1),signW=w*(.6+vary(n,8,.06)),shut=(n>>>11&1)?dark:trim,sx=pick(n,14,[-1,1])
  // a part proud of the FRONT face, whichever face `o.dir` makes that
  const F=(x,z,bw,bh,col,d=.12,out=0)=>B(x,fy-f*(out+d/2),z,bw,d,bh,col)
  const shell=()=>{
   B(0,0,0,w+.2,l+.2,.24,trim)                               // the sill course
   B(0,0,0,w,l,body,wall)
   for(let k=1;k<=courses;k++)B(0,0,.3+k*(body-.5)/(courses+1),w+.05,l+.05,.08,trim)   // clapboard courses
   B(0,0,body,w*.99,l*.97,.26,trim)                          // the roof edge
   B(0,0,body+.26,w*.94,l*.92,.1,shingle)                    // the shingles on the roof
   B(0,fy+f*.2,0,w,.42,h,wall)                               // the false front, up over the roof
   B(0,fy+f*.26,h-.3,w+.24,.56,.3,trim)                      // its cornice
   B(0,fy+f*.26,h,w+.1,.44,.12,shingle)                      // and the capping on that
   for(const d of [-1,1])B(d*(w/2-.9),fy+f*.3,h-.86,.5,.62,.6,trim)   // cornice brackets
  }
  const front=()=>{
   F(0,h-2.05,signW,1.3,sign,.09)                             // the sign board
   m.text(['SALOON','SHERIFF','STORE','BANK'][kind],0,fy-f*.22,h-1.4,.95,'#5a2c14',signW-.4)
   F(0,h-2.2,signW+.6,.14,trim,.14)                           // the board's bottom rail
   F(0,4.52,1.3,1.1,pane,.09)                                // the window in the false front
   F(0,4.42,1.6,.14,trim,.16)                                // its sill
   for(const d of [-1,1])F(d*1.02,4.5,.46,1.14,shut,.13)      // shutters either side of it
   // The porch: a roof over the boardwalk, on four posts with brackets, rafter tails under it. It is
   // 2.5 m deep, not 2.9, because that is exactly how far the `deck` item placed with every saloon
   // reaches (world.js puts it at v +/- 6.2 of a 10 m building) - and because from the camera this
   // game is played at, every extra centimetre of porch roof is a centimetre of shopfront you cannot
   // see. A western boardwalk hides its own front from above; there is no reading of it that does not.
   B(0,fy-f*1.25,3.12,w,2.5,.2,trim)
   B(0,fy-f*1.25,3.32,w*.98,2.44,.1,shingle)
   for(let k=0;k<2;k++)B(0,fy-f*1.25,3.42+k*.14,w*.9,2.2-k*.5,.06,shingle)
   F(0,2.94,w+.1,.2,plank,.2,2.38)                           // the fascia board on its edge
   for(let i=-3;i<=3;i++)B(i*1.9,fy-f*2.38,2.84,.4,.3,.3,trim)   // rafter tails
   for(const x of [-w/2+.4,-w/6,w/6,w/2-.4]){
    B(x,fy-f*2.2,0,.26,.26,3.12,trim)                        // a post
    B(x,fy-f*2.2,2.6,.6,.6,.5,trim)                          // its head bracket
   }
   B(0,fy-f*2.3,0,w,.2,.18,plank)                            // the step up off the street
   // the way in: a dark doorway with batwing doors across it
   F(0,0,2.1,2.5,dark,.1,.02)
   for(const d of [-1,1])F(d*.53,.42,.94,1.32,wall,.1,.1)    // a batwing leaf
   for(const d of [-1,1])F(d*.53,1.62,.98,.12,trim,.12,.1)   // its top rail
   F(0,2.5,2.5,.26,trim,.18)                                 // the lintel
   for(const d of [-1,1])F(d*1.1,0,.3,2.5,trim,.16)          // the jambs
   B(1.46,fy-f*.32,2.42,.26,.26,.26,lamp)                    // the lamp by the door
   B(1.46,fy-f*.32,2.68,.4,.4,.16,iron)                      // and its hood
   for(const d of [-1,1]){                                   // the two front windows
    F(d*w*.3,1.1,1.74,1.5,pane,.09)
    F(d*w*.3,1.0,2,.14,trim,.14)                             // its sill
    F(d*w*.3,2.6,2,.16,trim,.14)                             // its lintel
    F(d*w*.3,1.1,.1,1.5,trim,.11,.02)                        // the muntin down it
    F(d*w*.3,1.78,1.74,.1,trim,.11,.02)                      // and the one across it
   }
  }
  if(facing(m,0,-f)){shell();front()}else{front();shell()}
  // THE BACK DOOR, on the -y face, which is where city/inside.js opens every building.
  if(f<0&&facing(m,0,-1)||f>0&&facing(m,0,1)){
   const by=f>0?l/2:-l/2,g=f>0?1:-1
   B(0,by+g*.07,0,1.26,.14,2.2,dark)
   B(0,by+g*.11,0,1.54,.22,.16,plank)                        // its step
   B(0,by+g*.11,2.2,1.6,.22,.22,trim)                        // and its lintel
   B(.42,by+g*.14,1.1,.14,.14,.14,iron)                      // the latch
  }
  B(sx*w*.3,l*.2,body+.3,.8,.8,1.5,iron)                     // the stove pipe
  B(sx*w*.3,l*.2,body+1.8,1.04,1.04,.2,iron)                 // and its cap
  return true
 }

 // ------------------------------------------------------------------------------------------
 // GARAGE - the multi-storey car park's sign. The decks, ramps and walls are their own items
 // (city/garage.js), so this model IS the sign and nothing else, which is why it was two boxes in
 // two colours - under Robert's floor of five, and the only model in this category that was. It is
 // now a sign you could believe somebody bolted down: a footing, a collar, a framed board, a
 // header, an arrow blade pointing at the ramp, and two hooded lamps over it.
 // ------------------------------------------------------------------------------------------
 if(t==='garage'){
  const n=hashOf(o,71)
  const pad='#b9b3a7',post='#4a5060',frame='#223049',board='#2f6fd0'
  const white='#fffce9',hood='#8a9099',bulb='#ffd27a',arrow='#f2b705'
  const x=w/2+1.2,y=-l/2-1.2,top=h+.4+vary(n,5,.3)
  B(x,y,0,1.5,1.5,.22,pad)                                   // the concrete footing
  B(x,y,.22,.34,.34,top-.22,post)                            // the post
  B(x,y,.3,.5,.5,.3,frame)                                   // the collar at its foot
  B(x,y,top,2.56,.36,2.56,frame)                             // the board's frame
  B(x,y-.2,top+.14,2.26,.1,2,board)                          // the board itself
  m.text('P',x,y-.28,top+1.14,1.9,white,2)
  B(x,y-.2,top+2.16,2.26,.1,.34,white)                       // the header strip
  m.text('PARK',x,y-.27,top+2.33,.3,frame,1.9)
  // the blade pointing at the ramp (escape.js puts the way in at o.x+12, o.y-15 - to the LEFT of
  // this post), as a cubey arrow: a shaft and a head stepped out of two blocks, never a triangle
  B(x+.42,y-.2,top-.19,1.3,.1,.26,arrow)                     // its shaft
  B(x-.42,y-.2,top-.3,.34,.1,.48,arrow)                      // the head, step one
  B(x-.74,y-.2,top-.19,.34,.1,.26,arrow)                     // and step two, the point
  for(const d of [-1,1]){
   B(x+d*.9,y-.52,top+2.6,.5,.66,.18,hood)                   // a hooded lamp over the board
   B(x+d*.9,y-.58,top+2.5,.3,.3,.12,bulb)
  }
  B(x,y+.9,0,.3,.3,1.1,post)                                 // a bollard behind it
  B(x,y+.9,1.1,.38,.38,.12,arrow)
  return true
 }

 // ------------------------------------------------------------------------------------------
 // FIREHALL - the fire station (24 x 13 x 8.5). It had twenty-three boxes in four colours: three
 // roller doors, a sign, and a block for the hose tower. The doors are the thing you look at, so
 // they are now proper appliance bays - a reveal, a slatted shutter, glazed top lights, a rubber
 // threshold - and the middle of the front, which the game opens as the door, is a PERSON door
 // rather than a lorry shutter.
 // ------------------------------------------------------------------------------------------
 if(t==='firehall'){
  const n=hashOf(o,97)
  const brick='#b23a2e',dark='#6b2a22',cream='#f2efe6',bay='#7d2a21'
  const pane='#9fd0e8',metal='#8a9099',warm='#ffd27a',ink='#2b2f3a',grille='#5c636e'
  const fy=-l/2,bayW=6.1,bayH=4.6,bayX=7.2
  // which end the drill tower stands at, and how tall its aerial is: two stations next to each
  // other must not be the same building (RENOVATION.md rule 4)
  const tw=pick(n,17,[-1,1]),mast=1.5+vary(n,21,.5)
  const F=(x,z,bw,bh,col,d=.13,out=0)=>B(x,fy-out-d/2,z,bw,d,bh,col)
  B(0,0,0,w+.24,l+.24,.24,dark)                              // the plinth
  B(0,0,0,w,l,h,brick)
  B(0,0,bayH+.5,w+.08,l+.08,.18,cream)                       // the string course over the bays
  if(facing(m,0,-1)){
   for(const d of [-1,1]){
    const x=d*bayX
    F(x,.16,bayW+.5,bayH+.5,bay,.2)                          // the reveal round the opening
    F(x,.26,bayW,bayH-.7,cream,.1,.16)                       // the shutter
    for(let k=1;k<7;k++)F(x,.26+k*.58,bayW-.1,.1,dark,.06,.24)// its slats
    for(let i=-1;i<=1;i++)F(x+i*1.9,bayH-.44,1.6,.6,pane,.1,.16)  // the top lights
    F(x,.02,bayW+.6,.16,ink,.3)                              // the rubber threshold
    F(x,bayH+.06,bayW+.9,.3,cream,.24)                       // the lintel beam over it
   }
   // THE PERSON DOOR, at x=0 - city/inside.js opens the firehall ('office' inside) exactly here.
   F(0,0,1.5,2.36,ink,.1,.04)                                // the reveal
   for(const d of [-1,1])F(d*.76,0,.3,2.5,cream,.2)          // its jambs
   F(0,2.36,1.9,.26,cream,.22)                               // its lintel
   F(0,.08,1.12,2.1,bay,.1,.1)                               // the leaf
   F(0,2.1,1.12,.3,pane,.1,.1)                               // its transom light
   F(.38,.9,.1,.26,metal,.12,.12)                            // the handle
   F(0,.02,1.9,.14,cream,.42)                                // the step
   B(0,fy-.5,2.72,.5,.5,.3,warm)                             // the lamp over it
   for(const d of [-1,1]){                                   // the windows flanking the door
    F(d*2.5,1.1,1.1,1.5,pane,.1)
    F(d*2.5,1,1.36,.14,cream,.16)
   }
   F(0,h-1.85,7.2,1.2,cream,.09)                             // the sign band
   m.text('FIRE',0,fy-.2,h-1.25,1,brick,5)
   F(-w/2+1.4,h-1.85,1.3,1.2,bay,.09)                        // the station number plaque
   m.text(String(1+(n>>>13)%9),-w/2+1.4,fy-.2,h-1.25,.8,cream,1.1)
   for(const x of [-w/2+.3,-3.6,3.6,w/2-.3])F(x,.2,.6,h-.6,dark,.2)   // the pilasters
  }
  B(0,0,h-.5,w+.18,l+.18,.5,brick)                           // the parapet
  B(0,0,h,w+.3,l+.3,.16,dark)                                // its coping
  // the hose and drill tower, which is where the ladders are hung up to dry
  const tx=tw*(w/2-2),ty=l/2-2
  B(tx,ty,h,3.1,3.1,5,brick)
  for(let k=0;k<3;k++)B(tx,ty-1.58,h+1.1+k*1.1,1.5,.14,.7,grille)   // its louvre vents
  B(tx,ty,h+5,3.5,3.5,.42,dark)                              // its cap
  B(tx,ty,h+5.42,1,1,.5,metal)                               // the mast base on top
  B(tx,ty,h+5.92,.18,.18,mast,metal)                         // the aerial
  B(-tx,ty,h+.12,2.4,2,.8,metal)                             // the plant on the roof
  for(let k=0;k<3;k++)B(-tx,ty-.95,h+.3+k*.2,2.1,.1,.08,grille)
  for(const d of [-1,1])B(d*2.4,-ty*.3,h+.12,.6,.6,1,grille) // vent stacks
  for(const d of [-1,1])if(facing(m,d,0))for(let k=0;k<2;k++)
   B(d*(w/2+.07),l*.1+k*3.2,5.4,.14,2,1.3,pane)              // the windows up the sides
  return true
 }

 // ------------------------------------------------------------------------------------------
 // POLICEHQ - the station (22 x 14 x 8, two storeys on a 3.34 m pitch). Nineteen boxes: a block, a
 // blue band, a door, four panes and the beacons. It keeps the band and the beacons and gains what
 // a civic building is actually made of - a plinth, pilasters, a sill and a lintel on every window,
 // a portico you walk up steps into, a crest, and a coping over the parapet.
 // ------------------------------------------------------------------------------------------
 if(t==='policehq'){
  const n=hashOf(o,113)
  const stone='#e8e4da',blue='#2f5fb3',slate='#3a4a66',pane='#9fd0e8'
  const white='#fffce9',grey='#d8d4ca',red='#d93030',lamp='#2f6fe0',ink='#2a3550'
  const fy=-l/2,rf=pick(n,17,[-1,1])                         // which end the roof plant stands on
  const F=(x,z,bw,bh,col,d=.13,out=0)=>B(x,fy-out-d/2,z,bw,d,bh,col)
  B(0,0,0,w+.3,l+.3,.3,grey)                                 // the plinth
  B(0,0,0,w,l,h,stone)
  for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]])if(facing(m,nx,ny))  // the string course
   B(nx*(w/2+.11),ny*(l/2+.11),h*.45,ny?w+.44:.22,nx?l+.44:.22,.46,blue)
  if(facing(m,0,-1)){
   for(let j=0;j<2;j++)for(let i=-3;i<=3;i++){
    if(!i)continue                                           // the middle bay is the entrance
    const z=j*3.34+1.02
    F(i*2.7,z,1.68,1.74,pane,.1,.02)                          // a window
    F(i*2.7,z+.6,1.68,.1,slate,.11,.03)                       // its transom bar
    F(i*2.7,z-.16,2,.16,white,.18)                            // its sill
    F(i*2.7,z+1.74,1.96,.18,white,.16)                        // its lintel
   }
   // THE ENTRANCE, at x=0 - city/inside.js opens the station ('police' inside) exactly here.
   for(let k=0;k<3;k++)B(0,fy-1.86+k*.46,k*.17,5.4-k*.5,1.2,.19,grey) // the steps up to it
   F(0,.51,3.2,2.9,ink,.1,.06)                               // the reveal
   for(const d of [-1,1])F(d*1.52,.51,.34,3,stone,.26)       // its jambs
   F(0,3.41,3.9,.34,stone,.3)                                // its lintel
   for(const d of [-1,1]){
    F(d*.68,.56,1.26,2.3,slate,.1,.12)                       // a door leaf
    F(d*.68,1.06,1.02,1.5,pane,.1,.14)                       // its glass
    F(d*.2,1.3,.1,.5,grey,.12,.16)                           // its handle
   }
   F(0,2.86,2.7,.5,pane,.1,.12)                              // the transom over the doors
   // The portico is SHALLOW on purpose. The first version projected 2.9 m and, from the three-quarter
   // camera this game is played at, you looked down on a white slab with the doors hidden under it.
   for(const d of [-1,1])B(d*2.3,fy-1.55,.5,.56,.56,3.5,stone)// the portico columns
   B(0,fy-1,3.96,6,2.2,.3,grey)                              // the canopy they carry
   B(0,fy-1,4.26,5.6,1.9,.1,white)
   B(0,fy-1.5,3.82,4.4,.14,.3,white)                         // the light under it
   F(0,h-1.9,8.2,1.3,blue,.1)                                // the sign band
   m.text('POLICE',0,fy-.25,h-1.25,.95,white,7.4)
   B(0,fy-.22,h-3.2,1.5,.14,1.2,blue)                        // the crest, over the door
   B(0,fy-.3,h-3.05,1.1,.1,.9,white)
   B(0,fy-.36,h-2.9,.5,.08,.5,blue)
   for(const x of [-w/2+.35,-6.9,6.9,w/2-.35])F(x,.3,.7,h-.8,grey,.22)   // the pilasters
  }
  // THE FLANKS. Barred cell windows on the ground - it is a police station - and an ordinary office
  // row above them. Without the upper row a 22 m building had a blank stone wall down each side,
  // which is what the model catalogue showed the moment it was looked at from anywhere but the front.
  for(const d of [-1,1])if(facing(m,d,0))for(let k=0;k<3;k++){
   B(d*(w/2+.08),-l*.22+k*2.6,1.3,.16,1.1,1.1,slate)
   for(let i=0;i<3;i++)B(d*(w/2+.14),-l*.22+k*2.6-.36+i*.36,1.3,.1,.08,1.1,grey)
   B(d*(w/2+.09),-l*.22+k*2.6,4.36,.14,2,1.74,pane)        // the office window over it
   B(d*(w/2+.13),-l*.22+k*2.6,4.2,.22,2.3,.16,white)       // and its sill
  }
  B(0,0,h-.44,w+.2,l+.2,.44,stone)                           // the parapet
  B(0,0,h,w+.32,l+.32,.18,slate)                             // its coping
  B(rf*w*.3,0,h+.18,2.6,2.6,1.2,grey)                           // the plant room
  B(rf*w*.3,0,h+1.38,2.8,2.8,.16,slate)
  B(rf*w*.3-.72,0,h+1.54,.7,.7,.6,slate)                        // the beacons on it
  B(rf*w*.3-.72,0,h+2.14,.5,.5,.4,red)
  B(rf*w*.3+.72,0,h+1.54,.7,.7,.6,slate)
  B(rf*w*.3+.72,0,h+2.14,.5,.5,.4,lamp)
  B(-rf*w*.32,l*.22,h+.18,.22,.22,3.4+vary(n,7,.6),grey)        // the radio mast
  for(let k=0;k<3;k++)B(-rf*w*.32,l*.22,h+1.2+k*.8,1.1-k*.3,.12,.1,grey)
  return true
 }

 // ------------------------------------------------------------------------------------------
 // HOSPITAL - (24 x 16 x 13, three storeys and a helipad). Twenty-four boxes: a block, three blue
 // bands, a cross, a canopy and the pad. The bands stay, because they are what makes it read as a
 // hospital from the far side of a block, and everything a three-storey building has underneath
 // them arrives: window bays on every floor with sills, a glazed entrance you walk into under the
 // canopy, a plant room and vent stacks tucked behind the parapet, lights round the pad.
 // ------------------------------------------------------------------------------------------
 if(t==='hospital'){
  const n=hashOf(o,131)
  const wall='#f4f6f8',band='#8ec5e8',grey='#c9d2da',pad='#4b5161'
  const paint='#ffffff',red='#e03a3a',pane='#9fd0e8',metal='#8a9099',warm='#ffe2a4'
  const fy=-l/2,rf=pick(n,17,[-1,1])                         // which end the roof plant stands on
  const F=(x,z,bw,bh,col,d=.13,out=0)=>B(x,fy-out-d/2,z,bw,d,bh,col)
  // THE STOREY GRID. The three blue bands used to sit at k*h/4-1, which was fine while the walls were
  // blank and wrong the moment they had windows: the first band ran straight across the middle of the
  // ground-floor glass. Windows sit in the floors and bands sit in the spandrels BETWEEN them, worked
  // out from h so this still holds if the building's height is changed under it.
  const floors=Math.max(2,Math.round((h-1.2)/3.8)),pitch=(h-1.3)/floors
  const row=j=>1.2+j*pitch, spandrel=j=>1.2+j*pitch+2.5
  B(0,0,0,w+.3,l+.3,.28,grey)                                // the plinth
  B(0,0,0,w,l,h,wall)
  for(let j=0;j<floors;j++)for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]])if(facing(m,nx,ny))
   B(nx*(w/2+.09),ny*(l/2+.09),spandrel(j),ny?w+.36:.18,nx?l+.36:.18,.7,band)   // the floor bands
  if(facing(m,0,-1)){
   for(let j=0;j<floors;j++)for(let i=-3;i<=3;i++){
    if(!j&&Math.abs(i)<2)continue                            // the entrance takes the middle bays
    if(j===floors-1&&!i)continue                             // and the red cross takes the top one
    const z=row(j)
    F(i*2.9,z,2.1,1.8,pane,.1,.02)                           // a window
    F(i*2.9,z-.16,2.4,.16,paint,.18)                         // its sill
    F(i*2.9,z+.6,2.1,.1,grey,.11,.03)                        // the bar across its opening light
   }
   // THE ENTRANCE, at x=0 - city/inside.js opens the hospital exactly here.
   F(0,0,4.3,3.1,metal,.1,.04)                               // the frame of the glazed front
   for(const d of [-1,1]){
    F(d*1.02,.1,1.84,2.3,pane,.1,.12)                        // a sliding leaf
    F(d*1.02,.1,1.84,.22,grey,.12,.13)                       // its bottom rail
   }
   F(0,2.5,4,.5,pane,.1,.12)                                 // the transom over them
   F(0,.02,5,.16,grey,.5)                                    // the threshold
   for(const d of [-1,1])F(d*2.26,0,.3,3.2,wall,.22)         // the mullions either side
   F(0,3.2,4.9,.3,wall,.24)                                  // the head over them
   // a SHALLOW canopy: a deep one is a white slab you look down on, with the doors hidden under it
   B(0,fy-.8,3.56,8.4,1.5,.3,grey)                           // the canopy over the doors
   B(0,fy-.8,3.86,8,1.2,.1,paint)
   for(const d of [-1,1])B(d*3.6,fy-1.2,0,.34,.34,3.56,grey) // the columns holding it up
   for(const d of [-1,1])B(d*3.6,fy-1.2,3.4,.52,.52,.22,metal)
   B(0,fy-1.4,3.36,5.6,.14,.36,warm)                         // the light under the canopy
   F(0,spandrel(0),6.4,.7,red,.11)                           // EMERGENCY, in the first band
   m.text('EMERGENCY',0,fy-.22,spandrel(0)+.35,.52,paint,5.8)
   B(0,fy-.22,row(floors-1)+.6,2.9,.12,.95,red)              // the red cross, on the top floor
   B(0,fy-.22,row(floors-1)-.15,.95,.12,2.9,red)
  }
  for(const d of [-1,1])if(facing(m,d,0))for(let j=0;j<floors;j++)for(let k=-1;k<=1;k++)
   B(d*(w/2+.07),k*4.2,row(j),.14,2.6,1.8,pane)              // the windows up the flanks
  B(0,0,h-.5,w+.2,l+.2,.5,wall)                              // the parapet
  B(0,0,h,w+.34,l+.34,.2,grey)                               // its coping
  B(0,0,h+.2,8.4,8.4,.12,pad)                                // the helipad
  for(const d of [-1.1,1.1])B(d,0,h+.32,.5,3.4,.04,paint)    // the H on it
  B(0,0,h+.32,2.2,.5,.04,paint)
  for(const dx of [-1,1])for(const dy of [-1,1])B(dx*3.8,dy*3.8,h+.32,.34,.34,.2,warm)  // pad lights
  B(rf*-w*.33,l*.3,h+.2,3,2.4,1.1,grey)                      // the plant room behind the parapet
  B(rf*-w*.33,l*.3,h+1.3,3.2,2.6,.14,metal)
  for(let k=0;k<3;k++)B(rf*-w*.33,l*.3-1.3,h+.4+k*.22,2.6,.1,.1,metal)
  // THE CAP GOES ON ITS OWN STACK. The stacks vary in height and the caps were pinned to h+1.5, so
  // whenever the hash made a stack short its cap hung in the air above it - two boxes attached to
  // nothing, on a 122-box building, invisible to every count of boxes and colours and found only by
  // walking the model to see whether it is one connected thing (tools/connected.mjs).
  const stack=d=>1.3+vary(n,4+d,.4)
  for(const d of [-1,1])B(rf*w*.3+d*1.1,l*.3,h+.2,.7,.7,stack(d),metal)           // the vent stacks
  for(const d of [-1,1])B(rf*w*.3+d*1.1,l*.3,h+.2+stack(d),.9,.9,.18,grey)       // each stack's cowl
  return true
 }

 return false
}
