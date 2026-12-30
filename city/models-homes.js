// Houses and homes - rank 5 in the renovation order (city/catalogue.js, category "buildings").
//
// The models this file is responsible for:
// house gable tudor cabin farmhouse lodge hut terrace ginger haunted playset
//
// Of those, EIGHT are drawn here: house gable tudor cabin farmhouse hut ginger haunted. The other
// three are drawn by the file that places them and were deliberately left there - `lodge` in
// city/alder.js prop(), `terrace` in city/hills.js, `playset` in city/civic.js furnishing(). Moving
// them would mean editing another agent's file, and the dispatch chain reaches those three before
// prop() ever gets here anyway.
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
// THREE THINGS ABOUT THIS FILE THAT COST TIME TO WORK OUT, SO NOBODY HAS TO WORK THEM OUT AGAIN.
//
// 0. WHAT THESE COST. Boxes drawn per model, before this pass -> after, counted by building each
//    one the way tools/modelsplit.mjs section 5 does rather than by reading the source:
//      house 89 -> 87   gable 18 -> 77   tudor 20 -> 97   cabin 28 -> 92
//      farmhouse 12 -> 109   hut 6 -> 36   ginger 25 -> 81   haunted 23 -> 114
//    (house's 89 "before" is misleading: it was the generic office facade, and most of those boxes
//    were five-bay shop glazing on four walls.) Colours are 8 or 9 everywhere, inside the five-to-ten
//    rule, and checked by counting what is drawn, not what is written. Density, for whether that
//    matters: in a 61 x 91 chunk sweep of seed 413 there are 796 gables, 387 gingers, 341 houses,
//    171 tudors, 76 cabins, 74 farmhouses, 40 haunted and 18 huts across 5,551 chunks - about one
//    gable per seven chunks - so a loaded 49-chunk neighbourhood holds a handful of each, not
//    hundreds. Headless, on a machine running the whole swarm, the game held 52-61 fps on foot in
//    Garden Hills with these drawing.
//
// 1. `house` WAS NEVER IN THE LADDER. It is dispatched by `if(big.includes(t))return m.building(o)`
//    near the top of prop()'s tail, into the generic shop/office/depot/barn facade builder
//    Mesher.building(). That line is SHARED with shop, diner, office, depot and barn, which belong to
//    other agents, so it was not cut: homesModel() is asked before the tail, so this file's `house`
//    wins and building()'s `home` path now only ever runs for `barn`. Nothing is drawn twice.
//    tools/modelsplit.mjs agrees, because the ladder has no branch testing that name to collide
//    with. (Do not write the name in a `t===` form in a comment in this file either: that check
//    reads the source with a regular expression and cannot tell code from prose, and a second
//    mention reads to it as the same type claimed twice in one file.)
//
// 2. THE DOOR IS ALWAYS THE MIDDLE OF THE -y WALL. city/inside.js walks you in at
//    `doorPoint(o) = (o.x, o.y - o.l/2)` and city/interiors.js doorArt() draws the opening leaves
//    there, every frame. Before this pass the cabin's door was at -w*.22, the tudor's at -w*.2, the
//    haunted house's at -w*.15 and the house's two thirds of the way along the wall at +width - so
//    the painted door and the door you can actually use were different doors on four of the five
//    buildings you can enter. Every door in this file is at local x = 0 on the -y face. If you add a
//    model here, put it there too.
//
// 3. `o.dir` DOES NOT MOVE THE DOOR. Measured over a 61 x 91 chunk sweep of seed 413, tudor, cabin,
//    gable, ginger and farmhouse are placed with dir 0 OR 1, and four of them used to flip their
//    whole front to the +y wall when it was set - onto the opposite side of the building from the
//    door city/inside.js actually lets you through. So half of every one of those types had its
//    front door painted on its back. Here dir chooses which long wall gets the extras (the hoist
//    beam, the lean-to, which side the chimney is) and BOTH long walls get a real treatment, so
//    neither reads as a blank back; the door stays on -y whatever dir says.
// ---------------------------------------------------------------------------------------------
import {mix} from './region.js'

const white='#fffce9'

// WHERE A BUILDING STANDS, AS ONE NUMBER. World coordinates in metres have to go through mix()
// before they are used as a hash: they are multiples of a metre grid, so a hand-rolled hash that
// ends in a multiply leaves the low bits uncombined and `% 4` reads exactly those bits - which is
// how chimney smoke once landed on 37% of houses and 0 of 76 cabins (AUDIT.md, "Hashing a
// position"). Appearance that depends on WHERE a thing is bakes into the chunk mesh correctly;
// appearance that depends on WHEN cannot, because the mesh is built once and kept.
const at=o=>mix(7,Math.round(o.x*4),Math.round(o.y*4))

// Does a wall with this outward normal face the camera? The flat canvas view paints a model back to
// front, so a door painted on a wall facing away would show straight THROUGH the building. In 3D
// there is no canvas (`!m.c`), everything is drawn and the depth buffer sorts it.
// (The same one-liner as models.js `facing`. It is a formula, not shared state, and this file
// imports nothing from models.js on purpose: models.js imports this file, so that would be a cycle.)
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0

// A PLACER FOR ONE WALL. wall(m,nx,ny,hx,hy) hands back f(u,z,width,height,depth,colour,out): a box
// on the wall whose outward normal is (nx,ny), `u` along the wall, `out` metres proud of its face.
// The front, the back and both gable ends then take identical calls, so a window or a door is
// written once and goes on any of them.
const wall=(m,nx,ny,hx,hy)=>{
 const B=m.box.bind(m)
 return (u,z,ww,hh,dd,col,out=0)=>nx
  ?B(nx*(hx+out+dd/2),u,z,dd,ww,hh,col)
  :B(u,ny*(hy+out+dd/2),z,ww,dd,hh,col)
}

// A BAND ROUND A BOX - a plinth course, a string course between two storeys, a log line, a gutter.
// Only the sides facing the camera in the flat view: a band as wide as the whole box would paint its
// own top face over the wall above it. All four sides in 3D.
const band=(m,w0,l0,z,hh,col,p=.07)=>{
 const B=m.box.bind(m)
 for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]])if(facing(m,nx,ny))
  B(nx*(w0/2+p/2),ny*(l0/2+p/2),z,ny?w0+2*p:p,nx?l0+2*p:p,hh,col)
}

// A WINDOW: four parts you can name - the frame standing proud of the wall, the glass set back
// inside it, a glazing bar across the glass, and a sill under it with a nose on it. Each piece sits
// a little further out than the last, so the flat view paints them in the right order with no sort.
// `out` pushes the whole window further out than the wall the placer was built from. A jettied
// upper floor oversails its own ground floor, so a sash on it has to come out with the jetty:
// tudor ALREADY passed `jut` here and sash took six arguments, so the seventh was dropped on the
// floor and every tudor's first-floor windows were drawn 0.3 m inside the plaster. Three boxes a
// window, on 225 of them, that nobody has ever seen (tools/buried.mjs found them).
const sash=(F,u,z,ww,hh,c,out=0)=>{
 F(u,z,ww,hh,.12,c.frame,out)                      // the frame
 F(u,z+.16,ww-.32,hh-.32,.1,c.pane,out+.1)         // the glass
 F(u,z+hh*.5-.05,ww-.32,.1,.1,c.frame,out+.2)      // the glazing bar across it
 F(u,z-.17,ww+.34,.18,.34,c.sill,out-.06)          // the sill, with a nose on it
}

// A DOOR. See point 2 at the top of this file for WHERE: the middle of the -y wall, always. Six
// parts: the step up to it, the frame, the leaf, the rail across the leaf, the handle, and the
// fanlight over the top.
// `head` is how far the frame stands above the leaf and `fan` whether there is a fanlight over it:
// a tudor's jettied first floor and a ski hut's eaves are both too low for one, and a fanlight
// buried in a bressumer beam is worse than no fanlight.
const doorway=(F,z0,ww,hh,c,{head=.32,fan=true}={})=>{
 F(0,z0-.18,ww+.9,.2,.66,c.step,-.26)              // the step up to it, wider than the door
 F(0,z0,ww+.36,hh+head,.1,c.frame)                 // the frame round the opening
 F(0,z0,ww,hh,.1,c.leaf,.1)                        // the leaf
 F(0,z0+hh*.44,ww-.3,.11,.09,c.frame,.2)           // the rail across it
 F(ww*.33,z0+1.04,.15,.15,.12,c.iron,.2)           // the handle
 if(fan)F(0,z0+hh+head*.25,ww+.12,.3,.1,c.pane,.15)// the fanlight over it
}

// A ROOF OUT OF BOXES, which is the cubey answer to "more detailed": a staircase of courses you can
// count instead of one smooth slope, and the bottom course oversails the wall, which is what eaves
// ARE. `kind` 'hip' slopes on all four sides, 'x' keeps the ridge along x (gable ends on the +-x
// walls), 'y' keeps it along y. Returns the ridge height.
const roof=(m,kind,w0,l0,z0,rise,n,a,b2,over=.34)=>{
 const B=m.box.bind(m),st=rise/n
 for(let k=0;k<n;k++){
  const f=1-k/n
  B(0,0,z0+k*st,(kind==='x'?w0:w0*f+.36)+over*2,(kind==='y'?l0:l0*f+.36)+over*2,st+.014,k%2?b2:a)
 }
 return z0+rise
}

// HOW HIGH THE ROOF IS OVER A POINT ON IT, from the same numbers roof() was drawn with. The courses
// shrink across the slope, so anything standing part way down it - a stack, a stovepipe, a dormer -
// breaks through part way up, and only the caller that drew the roof knows where. Getting this wrong
// is not a small fault: measured with tools/buried.mjs, three of the cabin's four chimney courses,
// the whole of the ski hut's stovepipe and the farmhouse's entire dormer were sealed inside the roof
// above them, leaving a snow cap, a pipe cap and a dormer roof apparently floating on the tiles.
// (hw, hl are the half-size of the thing standing there: the roof has to clear its far corner, not
// just its middle.) `kind` is roof()'s: 'x', 'y' or 'hip'.
const roofTop=(kind,w0,l0,z0,rise,n,over,x,y,hw=0,hl=0)=>{
 const fx=kind==='x'?0:(2*(Math.abs(x)+hw)-.36-2*over)/w0
 const fy=kind==='y'?0:(2*(Math.abs(y)+hl)-.36-2*over)/l0
 const f=Math.max(0,Math.min(1,Math.max(fx,fy)))
 return z0+Math.min(n,Math.floor(n*(1-f))+1)*rise/n
}

// A CHIMNEY: the stack, a dark band of flashing where it meets the roof, a corbelled course near the
// top that steps out past the stack, and a pot on it.
// `fz` is the height the stack leaves the roof at (roofTop above). The flashing used to go at
// z0+.1 - the stack's own base, which is buried in the roof by construction, so all four houses in
// this file drew a collar nobody could see.
const chimney=(m,x,y,z0,ww,hh,c,fz=z0+.1)=>{
 const B=m.box.bind(m)
 B(x,y,z0,ww,ww,hh,c.brick)
 B(x,y,Math.min(Math.max(fz,z0),z0+hh-.62),ww+.18,ww+.18,.22,c.flash)  // kept clear of the corbel
 B(x,y,z0+hh-.38,ww+.26,ww+.26,.3,c.brick)
 B(x,y,z0+hh-.08,ww*.44,ww*.44,.46,c.iron)
}
export function homesModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 const n=at(o)
 // the four walls, each as a placer: the front (-y), the back (+y) and the two ends
 const F=wall(m,0,-1,w/2,l/2),K=wall(m,0,1,w/2,l/2),LW=wall(m,-1,0,w/2,l/2),RW=wall(m,1,0,w/2,l/2)
 const fr=facing(m,0,-1),bk=facing(m,0,1),lf=facing(m,-1,0),rt=facing(m,1,0)

 if(t==='house'){
  // THE TWO-STOREY HOUSE, and the worst thing in the game for scale: eleven metres wide, ten deep
  // and 5.1 tall with ONE row of windows on it - a two-storey house the height of a garage, which is
  // what Robert meant by "miniature compared to the player". It was not even a house: it was drawn by
  // the generic shop/office facade builder Mesher.building(), with the shopfront branches switched
  // off by an `if`, which is why its windows were 2.5 m shop panes and it had no door at all.
  // `h` is the EAVES, not the ridge (city/world.js sizes says so in as many words), so the roof and
  // the chimney go ON TOP of it. The storeys are COUNTED off h rather than typed in, because some
  // placements still pass 5.1 and 5.7 by hand (city/breakwater.js) and this has to look right on all
  // of them: the window shrinks to fit a short storey rather than growing up through the roof.
  const wallc=['#f3ddb0','#e8d2b6','#f5e4c4','#e2cdab','#eed8b2','#e9d4bd','#f1dec0','#e5d5b4','#f4e0b8','#ded0b0','#f0dbc4'][s%11]
  const tile=['#b4503f','#8a5a4a','#a8574a','#6b6f7e','#9c4a3c','#7a6050','#b05c42','#8f5346','#a3604c','#767e8a','#ab5340'][s%11]
  const dark=['#8e3d31','#6b453a','#83423a','#51545f','#79382d','#5e483c','#874433','#6e3f36','#7e4a3a','#5a6069','#853f31'][s%11]
  const leaf=['#2f5a7a','#7a3a2f','#2f6b4a','#5a3a7a','#a85a2f','#2f4a6b','#6b2f3a','#3a6b6b','#8a4a2f','#4a4a7a','#2f6b5a'][s%11]
  const stone='#d9d1be',pane='#6f9db3',brick='#a85a44',iron='#39434f'
  const C={frame:white,pane,sill:stone,leaf,step:stone,iron,brick,flash:iron}
  const floors=Math.max(1,Math.round(h/3.3)),st=h/floors
  const wh=Math.max(.95,Math.min(1.78,st-1.3)),up=Math.min(1.02,(st-wh)*.5),sz=j=>.4+j*st+up
  // WHERE THE WINDOWS GO, which is not a free choice: the door takes the middle +-.84 m, and
  // city/civic.js architecture() hangs this house's porch on posts at a FIXED x of +-3 whatever the
  // building is. Windows on a plain w*.3 rhythm therefore had a porch post standing through one on
  // every house. These are the bands that are actually clear - one between the door and the post,
  // and on a wide house a second one outboard of it - so the posts land between windows the way a
  // porch post should.
  const bays=[[1.86,1.56]]
  if(w/2-3.12>1.6)bays.push([(3.12+w/2)/2,Math.min(1.96,w-6.6)])
  B(0,0,.4,w,l,h-.4,wallc)                                    // the walls
  B(0,0,0,w+.3,l+.3,.42,stone)                                // the plinth course they stand on
  for(let j=1;j<floors;j++)band(m,w,l,j*st+.2,.24,stone)      // a string course at each floor above
  band(m,w,l,h-.52,.32,white)                                 // the eaves board, out past the wall
  // (no gutter: the roof's bottom course oversails the wall by 0.42 m and a band 0.08 m proud of
  //  the wall sat inside it - four boxes a house, never visible. The eaves board is the fascia.)
  if(fr){
   // THE FRONT DOOR, in the middle of the -y wall - the one place city/inside.js lets you in. The
   // porch roof over it is deliberately NOT here: city/civic.js architecture() already hangs one at
   // z 3.37 on posts at x = +-3, and a second would fight it.
   doorway(F,.42,1.32,2.1,C,{fan:st>3.05})
   for(const k of [-1,1])for(const [x,ww] of bays)sash(F,k*x,sz(0),ww,wh,C)
   for(let j=1;j<floors;j++){sash(F,0,sz(j),bays[0][1],wh,C)
    for(const k of [-1,1])for(const [x,ww] of bays)sash(F,k*x,sz(j),ww,wh,C)}
   for(const k of [-1,1])B(k*(w/2+.1),-l/2-.1,.42,.2,.2,h-.62,iron)  // the downpipes off the gutter
   B(0,-l/2-.2,.44,.54,.3,.26,iron)                                  // the boot scraper by the step
  }
  if(bk)for(let j=0;j<floors;j++)for(const k of [-1,1])sash(K,k*bays[0][0],sz(j),bays[0][1],wh,C)
  for(const [ok,W] of [[lf,LW],[rt,RW]])if(ok)for(let j=0;j<floors;j++)sash(W,l*.2,sz(j),1.34,wh,C)
  // THE ROOF, one course at a time. It was a HIP (shrinking both ways) for one build, and six fat
  // courses shrinking in two directions read as a stepped pyramid rather than as a roof - a ziggurat
  // on every house in Old town. A ridge, seven courses, is both more cubey and more like a roof.
  const along=w>=l?'x':'y',rise=2.3+(n%5)*.17
  const ridge=roof(m,along,w,l,h-.28,rise,7,tile,dark,.24)
  B(0,0,ridge-.14,along==='x'?w*.5:.58,along==='x'?.58:l*.5,.22,dark)   // the ridge cap along it
  if((n>>5)%3===0){                                             // a dormer, on about a third of them
   const dz=h+.36
   B(0,-l*.2,dz,2.2,2.2,1.46,wallc);B(0,-l*.2,dz+1.46,2.5,2.5,.26,dark)
   if(fr)B(0,-l*.2-1.13,dz+.3,1.3,.12,.92,pane)
  }
  const hcx=(n%2?1:-1)*w*.26,hcy=((n>>2)%2?1:-1)*l*.18
  chimney(m,hcx,hcy,h+.1,1.2,2.1+(n%3)*.34,C,roofTop(along,w,l,h-.28,rise,7,.24,hcx,hcy,.6,.6))
  return true
 }

 if(t==='gable'){
  // THE NARROW CANAL HOUSE, and the commonest building in the game - 796 of them in a 61 x 91
  // chunk sweep of seed 413, so every box here is paid for 796 times. Its stepped gable was four plain boxes, its windows were
  // single flat panes with no frame and no sill, and the rest was two sloped polygons. Now every step
  // of the gable carries its own stone coping, every window is a framed sash, and there is a hoist
  // beam under the top step - which is what the real ones have, because the stairs are too narrow to
  // get furniture up. `h` is the ridge here; the eaves sit 3.4 m below it, so two storeys and a loft.
  const brick=['#9b4a3a','#7a3b30','#b5653f','#5e4a3f','#8a5a44','#a8503a','#96544a'][s%7]
  const roofc=['#4a3b36','#3d3330','#55443e','#403a3c','#4e4038','#453634','#48403e'][s%7]
  const roofb=['#382d29','#2d2624','#403430','#302b2d','#3a2f29','#332827','#363030'][s%7]
  const coping='#e9e3d3',pane='#86b3c6',leaf='#2e3a4a',iron='#3a3f4a'
  const C={frame:white,pane,sill:coping,leaf,step:coping,iron}
  const wh=h-3.4
  B(0,0,.3,w,l,wh-.3,brick)                                   // the brick wall
  B(0,0,0,w+.26,l+.26,.32,coping)                             // the stone plinth
  band(m,w,l,wh*.52,.2,coping)                                // the string course across the brick
  band(m,w,l,wh-.34,.26,coping)                               // the cornice under the eaves
  roof(m,'y',w,l,wh-.1,2.4,5,roofc,roofb,0)                   // the roof - no overhang at the
  //                                                            // gable ends, the parapet is there
  for(let k=0;k<4;k++){                                       // THE STEPPED GABLE, step by step
   const ww=w*(1-k*.2)
   B(0,-l/2+.22,wh-.34+k*.86,ww,.44,.9,brick)
   B(0,-l/2+.18,wh+.5+k*.86,ww+.18,.52,.15,coping)            // each step's own stone coping
  }
  if(fr){
   doorway(F,.34,1.26,2.12,C)
   for(const z of [1,wh-2.26])for(const k of [-1,1])sash(F,k*w*.26,z,1.24,1.5,C)
   sash(F,0,wh+.4,1.06,1.06,C)                                // the loft window in the gable
   B(0,-l/2-.56,wh+3.2,.24,1.3,.2,iron)                       // the hoist beam over it
   B(0,-l/2-1.12,wh+2.8,.15,.15,.44,iron)                     // and the pulley hanging off it
   for(const k of [-1,1])B(k*w*.3,-l/2-.12,wh*.52+.5,.34,.12,.34,iron)   // the wall anchors
  }
  if(bk)for(const z of [1,wh-2.26])sash(K,0,z,1.4,1.5,C)
  for(const [ok,W] of [[lf,LW],[rt,RW]])if(ok)for(const z of [1,wh-2.26])sash(W,l*.22,z,1.1,1.42,C)
  return true
 }

 if(t==='tudor'){
  // THE HALF-TIMBERED COTTAGE. It had five uprights painted on the front and nothing else - no
  // plinth, no sill, no chimney, and a roof made of two polygons. It is a JETTIED cottage now: the
  // upper floor oversails the lower one on a bressumer beam, which is the most recognisable thing
  // about this kind of building and is pure boxes. The studwork goes on all four walls, so the back
  // of one is no longer a blank cream slab (see point 3 at the top of this file).
  const roofc=['#b98a4a','#8a4a3a','#7a6a5a','#a07a3a'][s%4]
  const roofb=['#9b7139','#6f3a2d','#5f5245','#86632c'][s%4]
  const plaster='#f4eee2',beam='#4a3526',stone='#b9ab93',pane='#8fb9c4',leaf='#5a3a22',brick='#9d5a44'
  const C={frame:white,pane,sill:stone,leaf,step:stone,iron:beam,brick,flash:beam}
  const wh=h*.55,mid=wh*.75,jut=.3
  B(0,0,.34,w,l,mid-.34,plaster)                              // the ground floor
  B(0,0,0,w+.32,l+.32,.36,stone)                              // the stone plinth under it
  B(0,0,mid,w+jut*2,l+jut*2,wh-mid,plaster)                   // the upper floor, oversailing it
  band(m,w+jut*2,l+jut*2,mid-.3,.36,beam,.06)                 // the bressumer the jetty rests on
  // (no wall plate under the eaves: the roof's bottom course oversails the jetty by 0.4 m, so a
  //  band 0.08 m proud of the plaster sat inside it - four boxes on each of 225 tudors, invisible.
  //  The bressumer below is the beam you read, and the eaves course itself is the plate line.)
  // the studwork: uprights on both floors, and a mid-rail across the jettied one
  for(const [ok,W,span,low] of [[fr,F,w,0],[bk,K,w,0],[lf,LW,l,1],[rt,RW,l,1]]){
   if(!ok)continue
   const studs=low?3:4
   for(let k=0;k<studs;k++){
    const u=(k-(studs-1)/2)*(span-.9)/(studs-1)
    W(u,.36,.26,mid-.7,.07,beam)
    W(u,mid+.12,.26,wh-mid-.44,.07,beam,jut)
   }
   // The jetty brackets. This was a mid-rail across the upper floor, which on a 1 m upper storey
   // ran straight through the windows; a bracket under each end of the oversail is what actually
   // carries a jetty and is a part you can point at.
   for(const k of [-1,1])W(k*(span/2-.45),mid-.62,.34,.62,.22,beam,jut-.12)
  }
  if(fr){
   doorway(F,.3,1.28,2.1,C,{fan:false,head:.24})
   for(const k of [-1,1])sash(F,k*w*.3,1.18,1.12,1.3,C)
   for(const k of [-1,1])sash(F,k*w*.26,mid+.2,1.18,Math.max(.55,wh-mid-.58),C,jut)
  }
  if(bk)for(const k of [-1,1])sash(K,k*w*.28,1.18,1.12,1.3,C)
  for(const [ok,W] of [[lf,LW],[rt,RW]])if(ok)sash(W,l*.2,1.18,1.06,1.3,C)
  roof(m,'x',w+jut*2,l+jut*2,wh-.3,h-wh+.3,8,roofc,roofb,.22) // the steep roof, course by course
  B(0,0,h-.18,w*.5,.62,.26,roofb)                             // the ridge along it
  const tcx=(n%2?1:-1)*w*.3
  chimney(m,tcx,0,wh+.4,1.1,(h-wh)*.78+1.2,C,                  // the stack through the roof
   roofTop('x',w+jut*2,l+jut*2,wh-.3,h-wh+.3,8,.22,tcx,0,.55,.55))
  return true
 }

 if(t==='cabin'){
  // THE LOG CABIN. It had log lines and a snowy roof and that was all: no footing, no porch, and
  // square corners, which is the one thing a log cabin never has - the logs cross and stick out past
  // the corner, and THAT is what says "log" from across the valley. It has a stone footing, notched
  // corners you can count, a covered porch with a deck and steps, warm windows with shutters, and a
  // stone chimney with snow sitting on top of it.
  const logA=['#8b5a3c','#7a4f35','#9a6544','#6f4a36'][s%4]
  const logB=['#70462e','#613d28','#7d5035','#583a2a'][s%4]
  const chink='#e2d4b8',snow='#f4f8fc',shade='#c6d4e2',rock='#8f8a86',warm='#ffd77a',leaf='#4a2e1d'
  const C={frame:chink,pane:warm,sill:chink,leaf,step:rock,iron:leaf,brick:rock,flash:rock}
  const wh=h*.5,logs=Math.max(5,Math.round(wh/.62)),lh=(wh-.34)/logs
  B(0,0,0,w+.28,l+.28,.36,rock)                               // the stone footing it sits on
  for(let k=0;k<logs;k++){                                    // the log courses
   B(0,0,.34+k*lh,w,l,lh+.012,k%2?logB:logA)
   if(k%2)band(m,w,l,.34+k*lh+lh*.5,.1,chink,.03)             // the chinking between them
  }
  for(const kx of [-1,1])for(const ky of [-1,1]){             // THE NOTCHED CORNERS: log ends crossing
   if(!facing(m,kx,0)&&!facing(m,0,ky))continue
   for(let k=0;k<3;k++){
    const z=.5+k*(wh-.9)/2
    B(kx*w/2,ky*(l/2+.26),z,.5,1,lh*.9,k%2?logA:logB)
    B(kx*(w/2+.26),ky*l/2,z+lh,1,.5,lh*.9,k%2?logB:logA)
   }
  }
  if(fr){
   // the porch: a deck, two posts, a rail and the steps down off it, with the door in the middle
   B(0,-l/2-.86,.2,w*.72,1.74,.2,logB)
   B(0,-l/2-1.76,.06,w*.5,.34,.16,logB)
   for(const k of [-1,1]){
    B(k*w*.3,-l/2-1.5,.4,.26,.26,wh-.5,logA)
    B(k*w*.3,-l/2-1.5,wh-.5,.4,.4,.2,logB)
   }
   B(0,-l/2-1.62,1.12,w*.6,.16,.14,chink)                     // the porch rail between the posts
   doorway(F,.4,1.3,2.1,C,{fan:false,head:.26})   // no fanlight: a log cabin has a plank door
   for(const k of [-1,1]){
    sash(F,k*w*.32,1.26,1.1,1.2,C)
    for(const j of [-1,1])B(k*w*.32+j*.78,-l/2-.2,1.26,.44,.12,1.2,logB)   // the shutters beside it
   }
   B(0,-l/2-.3,2.82,.3,.3,.24,warm)                           // the lamp over the door
  }
  if(bk)for(const k of [-1,1])sash(K,k*w*.26,1.26,1.1,1.2,C)
  for(const [ok,W] of [[lf,LW],[rt,RW]])if(ok)sash(W,l*.18,1.26,1,1.2,C)
  roof(m,'x',w,l,wh-.1,h-wh,7,snow,shade,.34)                 // the snowed-up roof, course by course
  B(0,0,h-.16,w*.56,.74,.26,snow)                             // the ridge of snow along the top
  const cx=(n%2?1:-1)*w*.3
  // the stone stack, standing ON the roof rather than inside it: the lowest course straddles the
  // tiles where the stack comes through and the other three are clear of them
  const cz=roofTop('x',w,l,wh-.1,h-wh,7,.34,cx,l*.16,.65,.65)-.25
  for(let k=0;k<4;k++)B(cx,l*.16,cz+k*.5,1.3-k*.06,1.3-k*.06,.52,k%2?rock:logB)  // the stone stack
  B(cx,l*.16,cz+2,1.5,1.5,.28,snow)                           // and the snow sitting on top of it
  return true
 }

 if(t==='farmhouse'){
  // THE FARMHOUSE. Twelve metres by nine with two storeys and EIGHT boxes in it: a slab, a door, two
  // or three flat window rectangles and a four-sided roof. It gets the thing every farmhouse has and
  // this one did not - a veranda the whole width of the front, with posts, a rail and its own roof -
  // plus a dormer in the roof, a gutter, and a brick stack instead of a brown block.
  const wallc=['#9b4a3a','#c9b79a','#7a3b30','#e6dccb'][s%4]
  const roofc=['#3d5a3a','#4a3b36','#6b4a2a','#2f4a5a'][s%4]
  const roofb=['#2f4a2d','#3a2e2a','#55391f','#243a46'][s%4]
  const stone='#cfc3ad',pane='#7ba4b8',leaf='#5a3a22',brick='#9d5a44',iron='#3b4453'
  const C={frame:white,pane,sill:stone,leaf,step:stone,iron,brick,flash:iron}
  const wh=h*.61,floors=Math.max(1,Math.round(wh/3.2)),st=wh/floors
  const swh=Math.max(1,Math.min(1.8,st-1.3)),up=Math.min(1,(st-swh)*.5),sz=j=>.4+j*st+up
  B(0,0,.4,w,l,wh-.4,wallc)                                   // the walls
  B(0,0,0,w+.32,l+.32,.42,stone)                              // the plinth
  for(let j=1;j<floors;j++)band(m,w,l,j*st+.2,.22,white)      // a string course at each floor
  band(m,w,l,wh-.5,.3,white)                                  // the eaves board, which is the fascia
  // (no gutter: like the house's, it sat inside the roof's oversailing bottom course)
  if(fr){
   // THE VERANDA, the full width of the front: a deck, five posts, a rail between them, and a roof.
   B(0,-l/2-1.1,.18,w-.6,2.2,.22,stone)
   B(0,-l/2-2.26,.02,w*.4,.5,.18,stone)                       // the step down off it
   for(let k=0;k<4;k++){
    const x=(k-1.5)*(w-1.6)/3
    B(x,-l/2-2,.4,.26,.26,st-.5,white)
    // the rail between the posts - but not across the middle bay, which is the way in
    if(k<3&&k!==1)B(x+(w-1.6)/6,-l/2-2,1.22,(w-1.6)/3,.14,.12,white)
   }
   B(0,-l/2-1.2,st-.1,w-.3,2.6,.22,roofb)                     // the veranda roof
   B(0,-l/2-2.5,st-.12,w-.3,.22,.2,white)                     // its fascia board
   doorway(F,.42,1.34,2.1,C,{head:.26})      // the fanlight has to clear the veranda roof
   for(const k of [-1,1])for(const j of [1,2])sash(F,k*j*w*.17,sz(0),1.4,swh,C)
   for(let j=1;j<floors;j++)for(const x of [-w*.32,-w*.11,w*.11,w*.32])sash(F,x,sz(j),1.4,swh,C)
  }
  if(bk)for(let j=0;j<floors;j++)for(const k of [-1,1])sash(K,k*w*.26,sz(j),1.4,swh,C)
  for(const [ok,W] of [[lf,LW],[rt,RW]])if(ok)for(let j=0;j<floors;j++)sash(W,l*.2,sz(j),1.3,swh,C)
  roof(m,'x',w,l,wh-.26,h-wh+.26,7,roofc,roofb,.3)            // the roof, course by course
  B(0,0,h-.2,w*.42,.7,.26,roofb)                              // the ridge
  // A DORMER IN THE FRONT SLOPE, and it has to sit LOW on it. At y=-l*.18 the roof's courses still
  // reach out over the dormer's face four courses up, so the body and the window were sealed inside
  // the tiles and the dormer's own roof slab was left lying on them with nothing underneath.
  const dy=-l*.34,dz=wh+.3
  B(0,dy,dz,2.3,2.3,1.5,wallc);B(0,dy,dz+1.5,2.6,2.6,.26,roofb)
  if(fr)B(0,dy-1.18,dz+.34,1.3,.12,.94,pane)
  const fcx=(n%2?1:-1)*w*.3
  chimney(m,fcx,l*.1,wh+.6,1.2,(h-wh)*.78+.5,C,
   roofTop('x',w,l,wh-.26,h-wh+.26,7,.3,fcx,l*.1,.6,.6))
  return true
 }

 if(t==='ginger'){
  // THE GINGERBREAD HOUSE. It had icing bands and candy tiles already, and the parts it was missing
  // were the ones that make it read as BAKED: the biscuit base it stands on, a scalloped drip of
  // icing hanging off the eaves you can count, a chimney of candy, and round windows with icing
  // frames. The roof is courses of tile with a line of icing along each, which is more cubey than the
  // two polygons it used to be and reads the same from any angle.
  const wallc=['#b8763a','#a8652e','#c4874a','#9c5e30'][s%4]
  const dark=['#965c2a','#874f22','#a06c38','#7c4a24'][s%4]
  const tile=['#ff8fb8','#9ad8ff','#b7f09a','#ffd166'][s%4]
  const tileb=['#e4749d','#7fb8e0','#99cf7e','#e0b24c'][s%4]
  const drop=['#ff4d6d','#4dd9ff','#7cff6b','#ffd23f'][s%4]
  const icing='#fff7f0',candy='#ff4d6d',lemon='#fff3b0',choc='#5a2e14'
  const C={frame:icing,pane:lemon,sill:icing,leaf:choc,step:icing,iron:candy}
  const wh=h*.52
  B(0,0,.26,w,l,wh-.26,wallc)                                 // the biscuit walls
  B(0,0,0,w+.3,l+.3,.28,dark)                                 // the baked base they stand on
  band(m,w,l,.3,.22,icing)                                    // icing piped round the bottom
  band(m,w,l,wh-.3,.26,icing)                                 // and round the top
  for(let k=0;k<8;k++){                                       // THE DRIP OF ICING off the front eaves
   const x=(k-3.5)*w/8
   if(fr)B(x,-l/2-.1,wh-.5-((k+s)%3)*.16,w/8-.1,.2,.5+((k+s)%3)*.16,icing)
   if(bk)B(x,l/2+.1,wh-.5-((k+s+1)%3)*.16,w/8-.1,.2,.5+((k+s+1)%3)*.16,icing)
  }
  if(fr){
   doorway(F,.3,1.3,2.14,C)
   for(const k of [-1,1])B(k*.9,-l/2-.12,.3,.26,.14,2.5,candy)      // the candy canes beside the door
   for(const k of [-1,1]){                                          // round windows, in icing frames
    sash(F,k*w*.3,1.3,1.2,1.2,C)
    for(const j of [-1,1])B(k*w*.3+j*.66,-l/2-.2,1.3,.2,.14,1.2,candy)
   }
  }
  if(bk)for(const k of [-1,1])sash(K,k*w*.28,1.3,1.2,1.2,C)
  for(const [ok,W] of [[lf,LW],[rt,RW]])if(ok)sash(W,l*.2,1.3,1.1,1.2,C)
  const steps=6,rise=h-wh,rh=rise/steps
  for(let k=0;k<steps;k++){                                   // the roof, a course of tile at a time
   const f=1-k/steps
   B(0,0,wh-.12+k*rh,w+.7,l*f+.5+.7,rh+.014,k%2?tileb:tile)
   B(0,0,wh-.12+k*rh+rh*.72,w+.78,l*f+.56+.7,.1,icing)        // with icing piped along it
  }
  B(0,0,h-.26,w+.4,.74,.2,icing)                              // the icing ridge along the top
  B(0,0,h-.18,1.5,1.5,.9,drop)                                // the gumdrop sitting on it
  // the candy chimney. It used to stop at 5.7 m on a roof that is 5.5 m up where it stands, so it
  // was a chimney inside its own roof; four courses were added to clear it, and tools/buried.mjs
  // then found that the lowest two of the four were still sealed inside the tiles. It starts where
  // the roof lets it out, so every course you pay for is a course you can count.
  for(let k=2;k<4;k++)B(w*.28,l*.22,wh+.2+k*.62,1.05-k*.07,1.05-k*.07,.64,k%2?icing:candy)
  B(w*.28,l*.22,wh+2.68,.82,.82,.42,lemon)                    // and a lemon drop on top of it
  return true
 }

 if(t==='haunted'){
  // THE HAUNTED MANSION. Sixteen metres by twelve, and the whole thing was a slab, two roof polygons
  // and a corner turret: no veranda, no balustrade, nothing broken. A derelict house reads as
  // derelict by what is MISSING from a regular pattern, so the boarded windows, the gaps in the
  // balustrade and the slipped roof courses here are all chosen by the position hash - every mansion
  // is wrecked in a different place, and wrecked the same way every time the chunk is rebuilt.
  const wallc='#4a3f55',trim='#2a2433',roofc='#2f2838',roofb='#211b2a'
  const board='#6b5a3a',glow='#ffd36a',dead='#1a1520',stone='#6e6878'
  const C={frame:trim,pane:dead,sill:stone,leaf:dead,step:stone,iron:trim,brick:stone,flash:trim}
  const wh=h*.6,floors=2,st=wh/floors
  B(0,0,.42,w,l,wh-.42,wallc)                                 // the walls
  B(0,0,0,w+.36,l+.36,.44,stone)                              // the stone plinth
  band(m,w,l,st,.26,trim)                                     // the string course between the floors
  band(m,w,l,wh-.46,.3,trim)                                  // the eaves board
  if(fr){
   // the veranda, with half its balustrade gone
   B(0,-l/2-1.2,.2,w*.8,2.4,.24,stone)
   for(let k=0;k<4;k++){
    const x=(k-1.5)*w*.23
    B(x,-l/2-2.1,.44,.3,.3,st-.5,trim)                        // four posts, so none is over the door
    if(k<3&&(n>>k)%3)B(x+w*.115,-l/2-2.1,.9,w*.23,.16,.5,trim)// a stretch of rail, where one is left
   }
   B(0,-l/2-1.3,st-.1,w*.84,2.9,.24,roofb)                    // the veranda roof
   doorway(F,.44,1.5,2.4,C,{head:.26})       // the fanlight has to clear the veranda roof
   for(let j=0;j<floors;j++)for(const k of [-1,1])for(const i of [1,2]){
    const x=k*i*w*.17,lit=((n>>(j*3+i))&3)===0
    sash(F,x,.5+j*st+.9,1.3,1.7,{...C,pane:lit?glow:dead})
    if(((n>>(j*2+i+5))&3)===1){                               // and some of them boarded over
     B(x,-l/2-.3,.5+j*st+1.2,1.7,.12,.3,board)
     B(x,-l/2-.3,.5+j*st+1.9,1.7,.12,.3,board)
    }
   }
  }
  if(bk)for(let j=0;j<floors;j++)for(const k of [-1,1])sash(K,k*w*.22,.5+j*st+.9,1.3,1.7,{...C,pane:((n>>j)&1)?glow:dead})
  for(const [ok,W] of [[lf,LW],[rt,RW]])if(ok)for(let j=0;j<floors;j++)sash(W,l*.18,.5+j*st+.9,1.2,1.7,C)
  for(let k=0;k<7;k++){                                       // the roof - and one course has slipped
   const f=1-k/7,slip=((n>>(k+8))&7)===0?.34:0
   B(slip,0,wh-.3+k*(h-wh)/7,w*f+.9,l*f+.9,(h-wh)/7+.014,k%2?roofb:roofc)
  }
  B(0,0,h-.22,w*.3,l*.3,.3,roofb)                             // the ridge
  // THE CORNER TURRET: three stages stepping in, then a stepped spire with a weathervane on it
  const tx=w/2-1.7,ty=-l/2+1.7
  B(tx,ty,0,3.4,3.4,wh+1.1,wallc)
  // (no cornice band on the turret: at wh+.5 the main roof's courses still reach past the turret,
  //  so the two sides facing the house were sealed inside them. The spire's five stepped courses
  //  are what the eye counts here.)
  if(fr)sash(F,tx,wh-1.1,1.2,1.6,{...C,pane:glow})
  for(let k=0;k<5;k++)B(tx,ty,wh+1.1+k*.92,3.3-k*.58,3.3-k*.58,.94,k%2?roofb:roofc)
  B(tx,ty,wh+5.7,.22,.22,1.1,trim);B(tx+.5,ty,wh+6.3,1,.12,.44,board)   // the weathervane
  // (the roof here is drawn course by course above, not by roof(): same shape as a 'hip' whose
  //  oversail is .27, which is what roofTop is told)
  chimney(m,-w*.3,l*.18,wh+.6,1.3,(h-wh)*.8+.6,C,
   roofTop('hip',w,l,wh-.3,h-wh,7,.27,-w*.3,l*.18,.65,.65))
  return true
 }

 if(t==='hut'){
  // THE SKI HUT. Two boxes: a coloured block and a white pyramid, with a flat rectangle for a door.
  // It is small - 2.6 by 2.2 - and you walk right up to it, which is exactly the case RENOVATION.md
  // says a doorknob is worth paying for. Corner posts, a framed window, a step, a stovepipe with a
  // cap on it, a lamp, and a snow roof with a drift on the ridge.
  const wallc=['#c0392b','#2e86c1','#d4a017','#7d3c98'][s%4]
  const dark=['#9b2c22','#24699a','#aa8012','#63307a'][s%4]
  const snow='#f4f8fc',shade='#c6d4e2',leaf='#3a2a1c',warm='#ffd77a'
  const C={frame:snow,pane:warm,sill:snow,leaf,step:dark,iron:leaf}
  const wh=h*.68
  B(0,0,.22,w,l,wh-.22,wallc)                                 // the walls
  B(0,0,0,w+.22,l+.22,.24,dark)                               // the footing under them
  for(const kx of [-1,1])for(const ky of [-1,1])              // the corner posts
   if(facing(m,kx,0)||facing(m,0,ky))B(kx*w/2,ky*l/2,.22,.26,.26,wh-.3,dark)
  band(m,w,l,wh-.34,.22,dark,.05)                             // the plate under the eaves
  if(fr){
   doorway(F,.24,.96,2.02,C,{fan:false,head:.22})
   B(.82,-l/2-.26,1.74,.24,.24,.3,warm)                       // the lamp beside the door - there
   //                                                           is no room over it, the eaves are 2.65
  }
  if(bk)sash(K,0,1.2,.84,.9,C)
  for(const [ok,W] of [[lf,LW],[rt,RW]])if(ok)sash(W,0,1.2,.8,.9,C)
  roof(m,'x',w,l,wh-.1,h-wh,5,snow,shade,.2)                  // the snowed-up roof
  B(0,0,h-.14,w*.5,.42,.2,snow)                               // the drift along the ridge
  const pz=roofTop('x',w,l,wh-.1,h-wh,5,.2,w*.26,l*.16,.14,.14)-.2
  B(w*.26,l*.16,pz,.28,.28,1,leaf)                            // the stovepipe, out of the roof
  B(w*.26,l*.16,pz+1,.46,.46,.16,dark)                        // and its cap
  return true
 }

 return false
}
