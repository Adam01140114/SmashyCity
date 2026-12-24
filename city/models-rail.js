// Railway and the rail yard - rank 4 in the renovation order (city/catalogue.js, category "street").
//
// The models this file is responsible for:
// loco flatcar mast tideSign suspension skyarch strip startline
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
// (railyardModel, not railModel: city/rail.js already exports a railModel and two things of one name
//  in one file is a whole session - the import collided and the game would not load at all. The very
//  trap this repository documents, walked into while building the thing that prevents it.)
//
// WHAT THESE EIGHT HAD IN COMMON BEFORE THEY WERE TOUCHED. They are the models nobody owned: none of
// them is in city/catalogue.js, so models.html has never drawn one and no agent's category ever
// picked them up. Four of the eight were BELOW the five-colour floor RENOVATION.md sets - mast 2,
// strip 2, flatcar 3, startline 3 - and two of them drew their main structure with m.line() rather
// than boxes.
//
// THE LINE/BOX RULE, stated once because half this file turned on it. city/third.js's Mesher draws
// line() as a single flat upright ribbon: one quad, no sides, no shading. box() gets a top and four
// shaded sides for free, which is why a flat-coloured box reads as three dimensional. So a lattice
// leg or a bridge cable drawn with line() is the LEAST cubey thing this engine can draw - it has no
// volume at all. Every one of the 76 lines in this group is now a run of short boxes: a mast you can
// count the panels of, a cable that steps. That is what "more detailed, more cubey" means when the
// thing you are drawing happens to be a diagonal.
import {mix} from './region.js'

// The 2D Model culls the faces the camera cannot see; the 3D Mesher has no canvas and draws both.
// Same helper as city/models.js and city/models-camp.js, local because models.js does not export it.
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0

export function railyardModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 // The position hash, through mix() from region.js. World coordinates here are multiples of a metre
 // grid, so two of them multiplied by large constants share factors and the low bits cancel - and
 // `% 4` reads exactly those bits (AUDIT.md, "Hashing a position"). Never Math.random(): the chunk
 // mesh is built once and kept, so a random number freezes at whatever it was the first time the
 // chunk came into view.
 const n=mix(23,Math.round((o.x||0)*4),Math.round((o.y||0)*4))

 if(t==='loco'){
  // A STEAM LOCOMOTIVE: 14 m long, 3.6 wide, 4.4 to the cab roof - eight times the player's height
  // end to end, with a cab he could walk into.
  //
  // It was ELEVEN boxes and five colours: six wheel blocks that did not touch each other, a frame
  // slab, two green body lumps, a chimney stub and a windscreen. Nothing in it you could name except
  // the chimney.
  //
  // It now has the parts you would point at, front to back: the pilot, the buffer beam with its two
  // buffers and coupling hook, the smokebox and its door dart, the two-tier chimney with a brass rim,
  // the boiler in three stepped courses with four brass bands you can count, the steam dome and the
  // safety valve, the handrails down each side, the cylinders and slide bars, three driving wheels a
  // side with steel tyres and crimson counterweights, the coupling rod tying all three together, the
  // running board round the outside, the cab with its side windows and spectacle plates, the roof
  // with its overhang and vent, and the coal bunker heaped up behind it.
  //
  // The paint rides on the STYLE, not the position. A locomotive is knockable, and third.js caches a
  // loose prop's shape at the origin under type|style%4|w>l, so anything keyed on o.x snaps to the
  // origin's hash the moment it leaves the rails. The position hash only moves millimetres here: how
  // far back the dome sits, which flank the rust streak is on.
  const green=['#55663c','#4a6344','#5e6a36','#4f5f3f'][s%4]
  const dark=['#3c4a2a','#334531','#434c24','#38442c'][s%4]
  const black='#272a30',steel='#aeb6bd',brass='#e8b23c',crimson='#d4452f',pane='#9fd0e8',lamp='#fff2cf'
  const hw=w/2,half=l/2,bz=1.2
  B(0,0,.62,w*.84,l-.5,.46,dark)                                  // the main frame
  for(const sx of [-1,1])B(sx*(hw-.07),0,.74,.13,l-1.1,.3,black)  // the two sole bars
  B(0,0,1.06,w,l-.2,.14,steel)                                    // the running board, proud all round
  for(const sx of [-1,1]){
   for(let k=0;k<3;k++){
    const y=-half+3.2+k*3.3
    B(sx*(hw-.44),y,0,.4,1.18,1.18,black)                         // the driving wheel
    B(sx*(hw-.38),y,.07,.42,1.04,1.04,steel)                      // its steel tyre, standing proud
    B(sx*(hw-.3),y,.4,.44,.52,.34,crimson)                        // the counterweight in it
   }
   B(sx*(hw-.14),0,.46,.16,9.6,.19,steel)                         // the coupling rod, tying all three
   B(sx*(hw-.2),-half+1.5,.9,.5,1.5,.8,black)                     // the cylinder
   B(sx*(hw-.26),-half+3.1,1.02,.14,2.2,.1,steel)                 // its slide bar, back to the wheel
   B(sx*(hw-.16),-half+4,bz+1.5,.07,5.4,.07,steel)                // the boiler handrail
  }
  B(0,-half+5.4,bz,w*.74,5.6,1.9,green)                           // the boiler, three stepped courses
  B(0,-half+2.9,bz+.1,w*.66,1.6,1.7,green)
  B(0,-half+1.5,bz+.2,w*.78,1.5,1.6,black)                        // the smokebox, at the front
  B(0,-half+.72,bz+.9,w*.5,.12,.9,steel)                          // its door
  B(0,-half+.66,bz+1.3,.5,.1,.12,brass)                           // and the dart across the door
  for(let k=0;k<4;k++)B(0,-half+3.9+k*1.5,bz-.05,w*.78,.22,2,brass)       // four boiler bands
  B(0,-half+1.6,bz+1.6,.78,.78,.9,black)                          // the chimney
  B(0,-half+1.6,bz+2.5,.96,.96,.3,black)                          // its cap
  B(0,-half+1.6,bz+2.8,.72,.72,.1,brass)                          // the brass rim on top
  const domeY=-half+4.6+((n&3)-1.5)*.18                           // the dome, never quite in one place
  B(0,domeY,bz+1.85,1,1.1,.62,brass)                              // the steam dome
  B(0,domeY+1.9,bz+1.85,.46,.5,.44,brass)                         // the safety valve behind it
  // The cab stops at half-0.9 and the bunker starts at half-1.1, so they butt rather than overlap.
  // They did overlap by 85 cm in the first version, and the two spectacle plates - the windows the
  // driver looks along the boiler through - were drawn at the BACK of the cab, which put them inside
  // the coal. Glass buried in a solid box draws nothing and reports nothing.
  B(0,half-2.4,1.2,w*.9,3,2.5,dark)                               // the cab
  B(0,half-2.4,3.7,w*.98,3.4,.22,green)                           // its roof, overhanging
  B(0,half-2.4,3.92,.6,1.2,.16,black)                             // the roof vent
  B(0,half-3.95,1.34,w*.86,.2,1.9,black)                          // the cab's front sheet
  for(const sx of [-1,1]){
   B(sx*(hw-.1),half-2.4,2.4,.08,1.1,.95,pane)                    // a side window each side
   if(facing(m,0,-1))B(sx*.82,half-4.1,2.5,.9,.08,.8,pane)        // a spectacle plate on the front sheet
  }
  B(0,half-.55,1.2,w*.84,1.1,1.5,dark)                            // the coal bunker, behind the cab
  B(0,half-.55,2.7,w*.7,.9,.26,black)                             // the coal heaped in it
  for(const sy of [-1,1]){                                        // buffer beams, both ends
   B(0,sy*(half-.12),.74,w,.26,.76,crimson)
   for(const sx of [-1,1])B(sx*1.1,sy*(half+.16),.94,.42,.34,.42,steel)   // two buffers
   B(0,sy*(half+.14),.92,.2,.3,.3,black)                          // the coupling hook between them
  }
  B(0,-half-.2,.1,w*.72,.5,.8,black)                              // the pilot at the front
  B(0,-half+.6,bz+2.1,.46,.4,.42,lamp)                            // the headlamp over the smokebox
  B(((n>>4&1)?1:-1)*(hw-.05),half-4.6,1.3,.06,1.4,1.3,'#8a5a3a')  // a rust streak down one flank
  return true
 }

 if(t==='flatcar'){
  // A RAILWAY FLATCAR, 12 m long. SEVEN boxes and THREE colours: four wheel blocks, a deck slab and
  // two brown lumps on it that were meant to be cargo. Three is under the floor, and "two brown
  // lumps" is the whole argument against the old one.
  //
  // It now has two bogies of four wheels each with steel tyres, axleboxes and a bogie frame; the sole
  // bars and headstocks of the underframe; eight deck planks you can count, laid with gaps; stake
  // pockets down both sides with the stakes in them; the load - three crates with lids, one of them
  // short, each with a lashing strap over it; buffer beams, buffers and hooks at both ends; a brake
  // wheel on its standard; and the car's number chalked on the sole bar.
  //
  // Which end the brake is on and which crate is the short one come off the position hash, so a line
  // of flatcars in a siding is not one car drawn five times. The timber tone rides on the style, for
  // the same reason the locomotive's paint does.
  const plank=['#9c7b4e','#8a6a42','#a98858','#7d6140'][s%4]
  const beam='#5b4a36',black='#272a30',steel='#aeb6bd',crimson='#d4452f',crate='#c48744',lid='#e0a862',chalk='#e8e4da'
  const hw=w/2,half=l/2
  B(0,0,.72,w*.8,l-1,.3,beam)                                     // the underframe
  for(const sx of [-1,1])B(sx*(hw-.08),0,.68,.14,l-.6,.38,black)  // the sole bars
  for(const sy of [-1,1])B(0,sy*(half-.3),.68,w*.9,.3,.4,beam)    // the headstocks
  for(const sy of [-1,1]){
   const by=sy*(half-2.2)
   B(0,by,.5,w*.78,2.6,.34,black)                                 // the bogie frame
   for(const sx of [-1,1])for(const k of [-1,1]){
    B(sx*(hw-.4),by+k*.95,0,.36,.9,.9,black)                      // a wheel
    B(sx*(hw-.34),by+k*.95,.06,.38,.78,.78,steel)                 // its tyre
    B(sx*(hw-.2),by+k*.95,.42,.32,.42,.3,beam)                    // the axlebox over it
   }
  }
  for(let k=0;k<8;k++)                                            // the deck: eight planks, with gaps
   B(-hw+.35+k*(w-.7)/7,0,1.02,(w-.7)/7-.07,l-.5,.12+(n>>k&1)*.02,plank)
  for(const sx of [-1,1])for(let k=0;k<5;k++){
   const y=-half+1.6+k*(l-3.2)/4
   B(sx*(hw-.06),y,1,.14,.42,.22,black)                           // a stake pocket
   B(sx*(hw-.08),y,1.2,.16,.26,.95+(n>>(k+3)&1)*.12,plank)        // and the stake in it
  }
  const e=(n>>7&1)?1:-1,shortOne=n%3
  for(let k=0;k<3;k++){
   const y=(k-1)*3.3,hh=k===shortOne?.78:1.15
   B(0,y,1.14,w*.74,2.7,hh,crate)                                 // a crate
   B(0,y,1.14+hh,w*.78,2.8,.14,lid)                               // its lid
   B(0,y,1.1,w*.82,.2,hh+.1,beam)                                 // the strap lashing it down
  }
  for(const sy of [-1,1]){
   B(0,sy*(half-.05),.72,w,.22,.72,crimson)                       // the buffer beam
   for(const sx of [-1,1])B(sx*1,sy*(half+.15),.9,.4,.32,.4,steel)        // two buffers
   B(0,sy*(half+.13),.88,.18,.28,.28,black)                       // the coupling hook
  }
  B(hw-.35,e*(half-.8),1.14,.14,.14,1.1,steel)                    // the brake standard
  B(hw-.35,e*(half-.8),2.24,.62,.14,.62,black)                    // and its wheel
  B(-hw+.02,-e*(half-2.6),.74,.04,1.1,.26,chalk)                  // the number chalked on the sole bar
  return true
 }

 if(t==='mast'){
  // THE RADIO MAST ON THE MOUNTAIN SUMMIT, 24 m of it, and the player WALKS UP TO IT - the summit
  // lookout puts viewers, a bench and a flag round its feet (city/mountain.js). It is one of the few
  // tall things in this game you stand at the bottom of and look up.
  //
  // It was TWO COLOURS, and its four legs were m.line() ribbons: flat quads with no sides, no
  // shading and no volume. Seven plates up the middle and two red lamps was the rest. In a picture
  // from the summit it reads as a bare pale stick.
  //
  // It is now a BOXED LATTICE. Six tiers, and at each tier: four legs stepping inward, a brace ring
  // round the top, and a zig-zag of three short boxes on each long face - a diagonal made of blocks.
  // Round its feet: a concrete pad on four footings, the equipment cabin with its roof, door and
  // handle, and a ladder of rungs up the inner leg. Up it: three dish panels on their brackets, a red
  // lamp halfway with its glow, the lamp and finial on top, and a rust streak down one tier.
  //
  // Which tier the rust is on, which leg it runs down and how thick each leg panel is all come off
  // the position hash, so two summits do not get one mast drawn twice.
  const galv='#c9ccd2',grey='#8f98a3',warn='#fb493d',pad='#b5b0a4',cabin='#5f7a52',dish='#e8e4da',glow='#ffd27a',rust='#9c6a4a'
  const tiers=6,legOf=k=>1.06-.78*k/tiers
  B(0,0,-.32,w*1.6,l*1.6,.36,pad)                                 // the concrete pad
  for(const sx of [-1,1])for(const sy of [-1,1])B(sx*1.12,sy*1.12,.04,.5,.5,.3,pad)   // four footings
  for(let k=0;k<tiers;k++){
   // The members are DELIBERATELY heavy - 30 cm down to 18 on a 2.1 m frame. The first version used
   // 20 down to 12, which is closer to a real mast and was wrong here: from the road below, members
   // that thin dissolve into a grey dither rather than reading as a lattice. Cubey wins over true.
   const z0=k*h/tiers,z1=(k+1)*h/tiers,r=(legOf(k)+legOf(k+1))/2,th=.3-.12*k/tiers
   for(const sx of [-1,1])for(const sy of [-1,1])
    B(sx*r,sy*r,z0,th+(n>>k&1)*.02,th,z1-z0,k%2?galv:grey)        // a leg panel
   B(0,0,z1-.16,legOf(k+1)*2+th,legOf(k+1)*2+th,.16,galv)         // the brace ring at the top of the tier
   for(const sy of [-1,1])for(let q=0;q<3;q++)                    // the zig-zag brace, three blocks a face
    B(-r+(q+.5)*2*r/3,sy*r,z0+(q%2?.2:.55)*(z1-z0),2*r/3,.16,.16,grey)
  }
  B(1.7,-.3,.04,1.6,1.4,1.6,cabin)                                // the equipment cabin
  B(1.7,-.3,1.64,1.78,1.56,.14,grey)                              // its roof
  B(1.7,-1.02,.1,.66,.08,1.15,galv)                               // its door
  B(1.7,-1.06,.78,.14,.06,.1,warn)                                // the handle on it
  for(const sy of [-1,1])B(-.94,sy*.24,0,.07,.07,h*.72,galv)      // the ladder's two stiles
  for(let k=0;k<14;k++)B(-.94,0,1+k*h*.048,.09,.42,.07,galv)      // and its rungs
  for(let k=0;k<3;k++){
   const z=h*.62+k*1.5
   B(.9,0,z,.22,1.5,1.2,dish)                                     // a dish panel
   B(.5,0,z+.5,.6,.18,.18,grey)                                   // on its bracket
  }
  B(0,0,h*.55,.46,.46,.42,warn)                                   // the lamp halfway up
  B(0,0,h*.55+.42,.3,.3,.1,glow)
  B(0,0,h,.52,.52,.5,warn)                                        // the lamp on top
  B(0,0,h+.5,.34,.34,.12,glow)
  B(0,0,h+.62,.14,.14,.9,galv)                                    // the finial above them
  B(legOf(n%tiers)*((n>>3&1)?1:-1),legOf(n%tiers),(n%tiers)*h/tiers,.1,.1,h/tiers*.7,rust)   // the rust streak
  return true
 }

 if(t==='tideSign'){
  // THE OVERHEAD SIGN GANTRY on the Sound crossing (city/roadtrip.js): two panels on a beam over
  // seventeen metres of twin-deck road, telling you which deck is Tidepool and which is the High
  // Span. The lettering is NOT here - city/third.js writes it on both faces at o.top+6.24, because
  // text in this engine becomes a textured plane rather than geometry.
  //
  // It was nine boxes and five colours: two post sticks, two flat panels, four white trims and a
  // beam. Perfectly straight, perfectly uniform, and nothing holding the panels onto the beam.
  //
  // It now has two posts, each a base plate on a flange with three stacked sections stepping inward
  // and a collar at the first joint; a TRUSS across them - a top chord, a bottom chord and nine
  // uprights between, which is what a sign beam is actually made of; two panels, each with a dark
  // frame, its face, a white trim top and bottom and two stiffener ribs behind; the maintenance
  // walkway along the beam with eight stanchions and a handrail; four floodlights under the panels;
  // and a hazard chevron on each post at bumper height, because the posts stand where a car reaches.
  //
  // The panel colours are fixed, not hashed. Teal is Tidepool and orange is the High Span: a sign
  // that changed colour from one chunk to the next would be a sign that lied.
  const post='#425366',flange='#2e3a49',teal='#068988',amber='#bd6626',trim='#fffce9'
  const beam='#374054',grate='#8a949e',glow='#fff2cf',hazard='#ffc02e'
  const top=o.top||0,deck=top+5.1
  for(const side of [-1,1]){
   const py=side*7.6
   B(0,py,top-.1,1.1,1.1,.3,flange)                               // the base plate
   B(0,py,top+.2,.56,.56,.22,flange)                              // the flange on it
   for(let k=0;k<3;k++)B(0,py,top+.42+k*1.6,.4-k*.04,.4-k*.04,1.6,post)   // three stacked sections
   B(0,py,top+1.98,.52,.52,.14,flange)                            // the collar at the first joint
   if(facing(m,0,-side))B(0,py-side*.23,top+.5,.46,.05,.8,hazard) // the hazard chevron, at bumper height
  }
  B(0,0,deck,.5,15.6,.3,beam)                                     // the bottom chord
  B(0,0,deck+1.75,.5,15.6,.3,beam)                                // the top chord
  for(let k=0;k<9;k++)B(0,-7+k*1.75,deck+.3,.34,.2,1.45,grate)    // nine uprights between them
  // TWO SIGN PLATES PER PANEL, ONE EACH FACE, and that is the whole lesson of this model. The first
  // version drew the coloured face as ONE box 56 cm thick inside a 50 cm frame: proud of the frame on
  // one side, flush with it on the other. Driving at it from the Tidepool end the sign was teal and
  // orange; from the High Span end it was a black rectangle with white letters on it. Nothing in the
  // code looked wrong and no check could see it - it took zooming into a screenshot of the real
  // bridge, which is exactly the "drawn and invisible" case in AUDIT.md.
  //
  // The 22.5 cm half-width is not a free choice either: city/third.js hangs the lettering at 27 cm
  // out from the middle, so anything thicker than that puts the plate THROUGH its own text.
  for(const side of [-1,1]){
   const cy=side*3.7,face=side<0?teal:amber
   B(0,cy,deck+.35,.4,7.3,1.75,beam)                              // the panel's frame box, behind both plates
   for(const d of [-1,1]){
    B(d*(.2125+(n>>1&1)*.004),cy,deck+.45,.025,7,1.55,face)       // the sign plate, hung a hair off square
    B(d*.24,cy,deck+2.02,.04,7,.14,trim)                          // a white trim along its top
    B(d*.24,cy,deck+.34,.04,7,.1,trim)                            // and along its bottom
    B(0,cy+d*3.5,deck+.3,.46,.3,1.9,beam)                         // the end stile at each end of the panel
    for(const q of [-1,1])B(d*.34,cy+q*1.8,deck+.14,.26,.28,.2,glow)      // a floodlight under each face
   }
  }
  // the walkway rides just under the item's declared height (o.h is top+7.6), so the sign does not
  // claim more room in the cull than it occupies
  B(.5,0,deck+2.05,.9,15.2,.1,grate)                              // the maintenance walkway
  for(let k=0;k<8;k++)B(.92,-6.6+k*1.9,deck+2.15,.08,.08,.4,grate)        // its stanchions
  B(.92,0,deck+2.45,.1,15.2,.09,grate)                            // and its handrail
  return true
 }

 if(t==='suspension'){
  // THE SUSPENSION BRIDGE over Copper Gorge (city/pass.js): two 57 m towers, 96 m of deck, and the
  // only one of its kind in the world. You drive across it and you see it from the whole pass.
  //
  // It already had 114 boxes, so the work here was not "add parts" - it was that the MAIN CABLE, the
  // one line that makes a suspension bridge a suspension bridge, was 48 m.line() ribbons: flat quads
  // with no sides and no shading. Every one of them is now a BOX stepped along the curve, with a
  // cable clamp every other step where the hanger meets it.
  //
  // The rest: each tower leg is four stacked courses with a warning band at mid height rather than
  // one 57 m slab; a cable saddle sits under the cap where the cable crosses the tower; a maintenance
  // platform and a ladder run up the inside face; the portal braces between the legs got lattice
  // panels; and a concrete anchor block sits where the cable comes down at each end.
  //
  // THE CABLE CURVE IS UNCHANGED ON PURPOSE. pass.js lays the deck, the guards and the span pieces
  // against the same numbers, and a cable that moved would be a cable running beside its own bridge -
  // the exact failure tools/rail.mjs exists to catch on the railway.
  const red='#c74b32',deep='#a6392c',cap='#ffae42',bulb='#fff5bb'
  const cable='#ff9953',hanger='#ffdd99',bracket='#b94329',concrete='#b5b0a4',grate='#8a949e'
  const curve=v=>Math.abs(v)<=28?40+16*(v/28)**2:56-(Math.abs(v)-28)*1.04
  for(const side of [-1,1]){
   const u=side*8
   for(const v of [-28,28]){
    for(let k=0;k<4;k++)B(u,v,k*14.25,1.5-k*.06,2-k*.04,14.25,k%2?red:deep)   // four stacked courses
    B(u,v,27,1.62,2.1,.5,cap)                                     // the warning band at mid height
    B(u,v,56.2,1.1,2.6,.9,grate)                                  // the cable saddle
    B(u,v,57,1.85,2.4,.45,cap)                                    // the cap
    B(u,v,57.45,.51,.58,.5,bulb)                                  // the beacon on it
    B(u-side*.82,v,34.6,.2,1.6,.14,grate)                         // the maintenance platform
    for(let k=0;k<9;k++)B(u-side*.86,v,36+k*2.2,.1,.5,.1,grate)   // the ladder up the inside face
    if(side===1)for(const z of [32,45,54]){
     B(0,v,z,16,1.5,1.2,deep)                                     // the portal brace
     for(let q=0;q<4;q++)B(-6+q*4,v,z+1.2,3.4,1.1,.5,red)         // its lattice panels
    }
   }
   for(let v=-48;v<48;v+=4){
    const z0=curve(v),z1=curve(v+4)
    B(u,v+2,Math.min(z0,z1),.34,4.1,Math.abs(z1-z0)+.3,cable)     // the main cable, one box a step
    if(((v+48)/4)%2===0)B(u,v,z0-.1,.5,.6,.5,bracket)             // a cable clamp every other step
    B(u,v,34.7,.18,.18,z0-34.7,hanger)                            // the hanger down to the deck
    B(u,v,34.46,.34,.3,.3,bracket)                                // its socket in the deck
    B(side*7.52,v,34.48,1.06,.28,.26,bracket)                     // the deck bracket
   }
   for(const v of [-48,48])B(u,v,curve(48)-1.4,2.4,3,3.2,concrete)         // the anchor block
  }
  return true
 }

 if(t==='skyarch'){
  // THE SKYWAY'S CABLE-STAYED ARCH (city/skyway.js): two 26 m pylons either side of the elevated
  // road, twelve stays fanning out to the deck ahead and behind. One every few chunks along the
  // Skyway, and you drive UNDER it, so the pylon feet pass the windscreen a metre away.
  //
  // It was nine boxes and TWENTY-FOUR m.line() stays - the structure that makes it read as a
  // cable-stayed bridge had no volume at all. Every stay is now THREE short boxes stepping out and
  // down to its anchor.
  //
  // The pylons got what they were missing: a plinth, three stacked sections stepping inward, two
  // bands, the anchor head at the top where the stays leave, six anchor sockets in it, an inspection
  // door at the foot and a ladder above it. The two crossbeams got lattice panels between the chords,
  // and the portal beam at deck level got a kerb face so you can see where the road passes through.
  //
  // o.stays comes from skyway.js and is the real geometry of the deck ahead and behind. It is not
  // hashed and must not be: a stay that missed its anchor would be a stay hanging in the air.
  const leg='#db502d',band='#a93c22',cap='#ffb445',bulb='#fff2be'
  const stay='#fff4cf',cross='#e65936',portal='#973b2f',plinth='#b5b0a4',grate='#8a949e'
  const top=o.top||0
  for(const sd of [-1,1]){
   const u=sd*8.7
   B(u,0,-2.4,2.3,2.7,.9,plinth)                                  // the plinth
   for(let k=0;k<3;k++)B(u,0,-1.5+k*(h+1.5)/3,1.6-k*.12,2-k*.1,(h+1.5)/3,leg)    // three stacked sections
   for(const f of [.34,.68])B(u,0,-1.5+f*(h+1.5),1.72,2.14,.44,band)             // two bands
   B(u,0,h-2.6,1.74,2.2,2.6,band)                                 // the anchor head the stays leave from
   for(let k=0;k<6;k++)B(u-sd*.9,0,h-2.4+k*.4,.14,.5,.22,grate)   // six anchor sockets in it
   B(u,0,h,1.8,2.2,.42,cap)                                       // the cap
   B(u,0,h+.42,.52,.52,.62,bulb)                                  // the beacon
   if(facing(m,-sd,0))B(u-sd*.83,0,-1.4,.06,.74,1.9,grate)        // the inspection door at the foot
   for(let k=0;k<7;k++)B(u-sd*.86,0,1.2+k*1.5,.1,.48,.1,grate)    // the ladder above it
   for(const [dx,dy,dz,k] of o.stays||[]){                        // the stays, three boxes each
    const ax=dx+sd*7.7,ay=dy,az=top+dz+.6,bz=h-1-k*.85
    for(let q=0;q<3;q++){
     const t0=q/3,t1=(q+1)/3
     const x0=u+(ax-u)*t0,y0=(ay)*t0,z0=bz+(az-bz)*t0
     const x1=u+(ax-u)*t1,y1=(ay)*t1,z1=bz+(az-bz)*t1
     B((x0+x1)/2,(y0+y1)/2,Math.min(z0,z1),Math.abs(x1-x0)+.17,Math.abs(y1-y0)+.17,Math.abs(z1-z0)+.17,stay)
    }
   }
  }
  for(const d of [3,14]){
   B(0,0,h-d,17.4,1.7,1.4,cross)                                  // a crossbeam
   for(let q=0;q<5;q++)B(-7+q*3.5,0,h-d+1.4,2.9,1.3,.55,band)     // its lattice panels
  }
  B(0,0,top-1.5,18,2,1.1,portal)                                  // the portal beam at deck level
  // the portal's top flange, 18 cm BELOW the road surface at o.top - it has to stay under the deck
  // skyway.js lays, or it would be a bump across the Skyway that you feel in the car
  B(0,0,top-.4,18.2,2.2,.22,grate)
  return true
 }

 if(t==='strip'){
  // THE DRY LAKE AIRSTRIP (city/world.js): 3 m wide, 40 m long, one piece per chunk, tiling into a
  // runway down the middle of the lake bed with a bush plane parked on it that you can take off in.
  //
  // It was TWO COLOURS - a sand slab and eight white dashes - which is below the floor, and
  // perfectly uniform: the same eight dashes in the same places in every chunk of a runway that can
  // run half a mile.
  //
  // THIS ONE STAYS FLAT, and that is a decision, not an oversight. `strip` is in the FLATS list in
  // city/third.js and the FLAT list in city/scene.js, and those two lists are what stop a flat item
  // having a lump of ground drawn up under its corners on a slope; a tall box here would also put
  // geometry under a landing plane's wheels. So the detail is the detail a runway actually has, and
  // all of it is surface: the graded bed, the worn track the wheels have polished down the middle,
  // six centreline dashes, the threshold "piano keys" at one end, the pair of aiming-point bars, the
  // rubber laid down in the touchdown zone, a tar repair patch, and the sand drifted over one edge.
  // The only parts with height are two edge marker boards, and they sit OUTSIDE the 3 m strip at
  // 34 cm - lower than a kerb.
  //
  // AND EACH MARKER IS BEDDED IN A SCRAPED GRAVEL PAD THAT REACHES BACK TO THE RUNWAY, which is not
  // decoration: without it the two boards were 56 cm clear of the bed and the strip was THREE
  // separate pieces - the runway and two floating signs (tools/connected.mjs). The pad is the thing
  // that is really there on a desert strip, it is 2 cm proud so it still reads as surface, and it is
  // derived from `mx` below rather than from a second copy of 2.2, so moving the markers moves it.
  //
  // Which end the threshold is at, where the tar patch is and which edge the sand drifted over all
  // come off the position hash, so consecutive chunks of one runway do not repeat.
  const bed='#cdb98f',worn='#b09468',paint='#fffce9',rubber='#574f4a',tar='#6b6560',drift='#e7d2a4',mark='#ff8a2a'
  const e=(n&1)?1:-1,half=l/2
  B(0,0,0,w,l,.02,bed)                                            // the graded bed
  B(((n>>1&3)-1.5)*.1,0,.022,w*.52,l*.98,.012,worn)               // the worn track down the middle
  for(let k=0;k<6;k++)B(0,-half+3.4+k*6.6,.035,.34,2.6,.012,paint)        // six centreline dashes
  for(let k=0;k<4;k++)B(-w*.3+k*w*.2,e*(half-1.4),.035,w*.11,2.2,.012,paint)    // the threshold piano keys
  for(const d of [-1,1])B(d*.72,-e*(half-6),.035,.3,3.4,.012,paint)      // the aiming-point bars
  B(0,-e*(half-9.5),.03,w*.68,4.4,.01,rubber)                     // the rubber in the touchdown zone
  B((((n>>3)&3)-1.5)*.5,-half+4+((n>>5)&7)*4,.028,w*.3,1.9,.014,tar)     // a tar repair patch
  B(((n>>8&1)?1:-1)*(w*.46),((n>>9&3)-1.5)*6,.026,w*.3,7.5,.018,drift)   // sand drifted over one edge
  // the edge markers, clear of the strip a plane uses, each on the gravel pad that reaches back to it
  const mx=w/2+.7, my=((n>>10&3)-1.5)*6, pin=w/2-.2, pad=mx+.14-pin
  for(const sx of [-1,1]){
   B(sx*(pin+pad/2),my,.016,pad,.9,.024,worn)                     // the scraped pad under the board
   B(sx*mx,my,.02,.28,.5,.34,mark)                                // the board itself
  }
  return true
 }

 if(t==='startline'){
  // THE START GANTRY over the kart track (the racetrack landmark in city/world.js, timed by
  // game.js). Ten metres across the near straight, five metres up, and you drive under it every lap.
  //
  // It was fourteen boxes and THREE colours: two bare sticks, twelve chequer squares and the word
  // START. Under the floor, and none of what a start gantry is for - no lights, no frame round the
  // banner, nothing standing the posts up.
  //
  // It now has: a concrete foot and a base flange under each post, two stacked post sections with a
  // collar at the joint and a knee brace into the beam; a TRUSS across the top - top and bottom
  // chords with five uprights between them; the chequered banner in a dark frame; the start-light bar
  // hung under it with five red lamps; a sponsor board below that; and a tyre stack bumpered against
  // each post, which is what actually stops a kart.
  //
  // Which square the banner starts on and how far each tyre in a stack has been shoved come off the
  // position hash, so two tracks do not get one gantry drawn twice.
  const post='#c9ccd2',shadow='#8a949e',black='#1b1b22',chalk='#ffffff'
  const concrete='#b5b0a4',lamp='#fb493d',board='#2f6fd0',tyre='#2a2530'
  for(const sy of [-4.6,4.6]){
   const d=Math.sign(sy)
   B(0,sy,-.1,1,1,.34,concrete)                                   // the concrete foot
   B(0,sy,.24,.56,.56,.2,shadow)                                  // the base flange
   for(let k=0;k<2;k++)B(0,sy,.44+k*1.78,.32-k*.03,.32-k*.03,1.78,post)   // two post sections
   B(0,sy,2.2,.4,.4,.14,shadow)                                   // the collar at the joint
   B(0,sy-d*.5,3.1,.2,1,.9,shadow)                                // the knee brace into the beam
   for(let k=0;k<3;k++)                                           // the tyre stack at its foot
    B(0,sy+d*(.9+(n>>k&1)*.06),k*.27,.9,.9,.24,tyre)
  }
  B(0,0,4.6,.34,9.6,.28,shadow)                                   // the top chord
  B(0,0,3.86,.34,9.6,.28,shadow)                                  // the bottom chord
  for(let k=0;k<5;k++)B(0,-3.84+k*1.92,4.14,.24,.2,.46,post)      // five uprights between them
  // The chequers go on BOTH faces, for the same reason the Sound sign's panels do: a banner drawn as
  // one box inside its own frame shows its squares to the cars coming one way and a plain black
  // rectangle to the cars coming the other, and you only ever find that out by looking.
  B(0,0,3.9,.22,9.2,.72,black)                                    // the banner's frame
  const q=n&1
  for(const d of [-1,1]){
   for(let k=0;k<12;k++)B(d*.125,-4.4+k*.8,3.96,.03,.78,.6,(k+q)%2?black:chalk)  // twelve chequer squares
   for(let k=0;k<5;k++)B(d*.16,-1.6+k*.8,3.58,.14,.44,.22,lamp)   // and five red start lamps a side
  }
  B(0,0,3.52,.4,4.4,.34,black)                                    // the start-light bar they sit in
  B(0,0,3.1,.26,6,.4,board)                                       // the sponsor board
  m.text('START',0,-.1,4.95,.5,'#fffce9',3)
  return true
 }

 return false
}
