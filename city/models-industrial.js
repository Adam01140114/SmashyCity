// Industrial and farm buildings - rank 5 in the renovation order (city/catalogue.js, category "buildings").
//
// The models this file is responsible for:
// depot barracks hangar terminal fueltank barn roadbarn silo windmill well crane scaffold girders gantry skilift tportal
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
// TWO OF THESE STILL LIVE SOMEWHERE ELSE, ON PURPOSE. 'roadbarn' and 'silo' are drawn by
// city/verge.js (the roadside set-pieces), not by the else-if ladder at the end of models.js, and
// another agent owns that file. They are named above because this file is where they belong once
// verge.js is free; until then, claiming them here would take them off verge.js silently, which is
// the exact trap this header warns about. Leave them where they are.
//
// AND ONE CLAIMS A NAME THAT WAS ALREADY TAKEN. 'barn' is recorded in tools/typenames.mjs as a KNOWN
// collision: the mesa (scenic.js -> mesa.js, `case 'barn':`) answers to it as well as the main body
// of prop(), and because the chain asked the mesa first, the MESA's model was drawing every barn in
// the game while prop()'s own barn branch never ran at all. The category files are asked before
// either of them, so the barn below is now the one that draws. That is a deliberate takeover, not an
// accident: mesa.js's `case 'barn':` is the dead copy now. Do not renovate it - renovate this.
import {mix} from './region.js'
// The windmill's sails. In 3D they are NOT drawn from here: third.js builds them as their own mesh
// round the hub so it can turn them (`turning`), and sets m.noSails on the mesher that draws the
// rest. This is for the 2D view and the model catalogue, and it is imported rather than copied so
// there is only ever one idea of what a sail looks like.
import {sails} from './models.js'

// A STABLE PER-POSITION HASH. Two sheds on one street must not be identical (RENOVATION.md rule 4),
// and the variation has to depend on WHERE a thing is and never on WHEN: the chunk mesh is built
// once and kept, so Math.random() would be frozen at whatever it happened to roll on the frame that
// chunk was built. World coordinates are multiples of a metre grid, so they go through mix() - a
// hand-rolled hash ending in a multiply leaves the low bits unmixed, and `% 4` reads exactly the
// bits a multiply can never carry down into (AUDIT.md, "Hashing a position").
const H=(o,k)=>mix(Math.imul(k,2654435761)|0,Math.round(o.x*8),Math.round(o.y*8))
const wob=(o,k,amp)=>((H(o,k)%2001)/1000-1)*amp
// Only the sides of a box that face the camera carry their detail. In 2D a window drawn on the far
// wall is painted straight over the near one; in 3D (no m.c) every face is drawn, as it must be.
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0
// a band round a box: a string course, a coping, a plinth cap, an eaves board
const band=(m,w,l,z,h,col,p=.06)=>{
 for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]])
  if(facing(m,nx,ny))m.box(nx*(w/2+p/2),ny*(l/2+p/2),z,ny?w+2*p:p,nx?l+2*p:p,h,col)
}

export function industrialModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m),L=m.line.bind(m)

 if(t==='well'){
  // the first worked example of what these files are for. It had six boxes: a drum, the water, two
  // posts, a beam and a ridge. It has stone courses you can count, a timbered roof with eaves, a
  // cranked handle and a bucket on the rope - parts you can NAME, which is the test in RENOVATION.md.
  const stone='#b9a58a',dark='#9c8a72',wood='#7a5232',beam='#8b5a36',iron='#5d4030'
  for(let k=0;k<3;k++)B(0,0,k*.3,w-k*.06,l-k*.06,.3,k%2?dark:stone)
  B(0,0,.9,w*.78,l*.78,.05,'#2e5a70')
  B(0,0,.86,w*.9,l*.9,.06,'#6f8a74')                          // the mossy lip above the water
  for(const x of [-1,1])B(x*1.05,0,.9,.2,.2,1.55,wood)
  B(0,0,2.45,w*1.02,.7,.14,beam)
  for(const k of [-1,1])B(k*.42,0,2.3,w*.56,.62,.16,'#a06a40')  // the eaves, stepping out under the ridge
  B(0,0,1.9,1.9,.1,.1,iron)                                     // the winding bar
  B(1.12,0,1.62,.34,.1,.1,iron);B(1.3,0,1.5,.1,.1,.34,iron)     // the handle, cranked
  B(0,0,1.42,.42,.42,.34,wood);B(0,0,1.76,.46,.46,.06,'#d8d2c4')// the bucket, with a bright rim
  return true
 }

 if(t==='depot'){
  // A FREIGHT SHED IN THE YARDS. It used to come out of building(), the shared facade machine, which
  // gave it a plain box with five 4.1 m roller doors stamped along each wall and a pair of rooftop
  // air-conditioners - a shop with its windows swapped for shutters. A shed is not a shop. It has a
  // brick course at the foot of the walls where the lorries scuff them, corrugated flanks whose ribs
  // you can count, ONE big goods door on a track with a loading dock and rubber bumpers in front of
  // it, an office end with ordinary windows and a step, and a parapet hiding the roof plant.
  // (city/civic.js `architecture()` runs after this and dresses the +y face - its shutter, its two
  // bollards and its lintel. That face is deliberately left plain here so the two do not fight.)
  const k=H(o,1),v=k%4
  // THE DEPOT'S PALETTE IS NINE: wall, rib, concrete, brick, shutter, slat, ink, the style accent and
  // one cream - inside Robert's five to ten, and it always was. It used to MEASURE eleven, because
  // `city/curb.js streetProp()` paints a small pixel-art mural on the side wall of roughly a third of
  // all tagged buildings and tools/modelsplit.mjs counted that mural's three colours against whatever
  // it was painted on. The check counts the two apart now, so the `// PALETTE depot 11` declaration
  // this comment used to carry has been taken out: there is nothing to declare.
  //
  // Worth keeping before folding anything else here. The first pass at getting under ten folded one of
  // the four wall tones into another, which cost a quarter of the variety between two sheds on one
  // street (RENOVATION.md rule 4) and saved NOTHING - a single depot only ever draws ONE wall tone, so
  // the length of that list has no effect on the count at all. Restored. The second fold, two creams a
  // shade apart on three boxes, was real and is kept.
  const wall=['#cfd9dc','#e4cfae','#b7c9cf','#d8d2c2'][v],rib=['#a9b6ba','#c4ae8c','#93a6ad','#b6b0a0'][v]
  const con='#c2bfb4',brick='#8d5a44',door='#8ea2b4',slat='#5b6b7a',dark='#2b323c'
  const hot=['#e8473d','#f2af39','#13a8b0','#189d7c'][s%4]
  const pl=.34,course=1.05+(k>>4)%4*.12,eaves=h-.62   // no two sheds carry the brick course level
  B(0,0,-.4,w+.3,l+.3,pl+.4,con)                      // the concrete plinth it stands on
  B(0,0,pl,w,l,course,brick)                          // the brick course the lorries scuff
  B(0,0,pl+course,w,l,eaves-pl-course,wall)           // the clad wall above it
  band(m,w,l,pl+course-.07,.15,rib,.07)               // the string course over the brick
  for(const sx of [-1,1])for(const sy of [-1,1])      // corner pilasters
   B(sx*(w/2-.17),sy*(l/2-.17),pl,.5,.5,eaves-pl+.1,rib)
  for(const sx of [-1,1])if(facing(m,sx,0)){          // corrugation: ribs you can count
   for(let i=0;i<7;i++)B(sx*(w/2+.05),(i-3)*l/7.6,pl+course,.11,.3,eaves-pl-course-.12,rib)
   for(let i=0;i<4;i++)B(sx*(w/2+.05),(i-1.5)*l/4.6,eaves-.5,.12,.62,.3,dark)   // vents under the eaves
  }
  const dw=Math.min(4.6,l*.56),dh=4.25                // a door a lorry gets through, not a van
  if(facing(m,-1,0)){
   B(-(w/2+.12),0,pl,.16,dw+.5,dh+.45,dark)                                      // the reveal
   for(let i=0;i<8;i++)B(-(w/2+.2),0,pl+.08+i*dh/8,.1,dw,dh/8-.07,i%2?door:slat) // the shutter slats
   for(const sy of [-1,1])B(-(w/2+.23),sy*(dw/2+.15),pl,.15,.22,dh+.3,slat)      // the guide rails
   B(-(w/2+.27),0,pl+dh+.32,.22,dw+.66,.3,rib)                                   // the roller hood
   B(-(w/2+.32),0,pl+dh+.66,.1,dw*.5,.28,hot)                                    // the bay number plate
   B(-(w/2+.36),0,-.06,.72,dw+1.3,pl+.1,con)                                     // the loading dock lip
   for(const sy of [-1,1])B(-(w/2+.4),sy*(dw/2+.34),.04,.3,.52,.5,dark)          // rubber bumpers
   B(-(w/2+.2),-dw/2-.95,pl+2.6,.14,.4,.3,con)                                   // a lamp over the door
   B(-(w/2+.26),-dw/2-.95,pl+2.5,.2,.3,.14,'#fff3d2')   // one lamp cream, not two a shade apart
   for(let i=0;i<3;i++)B(-(w/2+.62),dw/2+1.1,.1+i*.3,1,1.15,.3,i%2?brick:hot)    // pallets by the dock
  }
  if(facing(m,0,-1)){                                 // the office end - the face third.js lights
   B(0,-(l/2+.06),pl,1.34,.12,2.2,dark);B(0,-(l/2+.13),pl,1.12,.1,2.06,hot)      // the personnel door
   B(0,-(l/2+.24),-.02,1.8,.5,pl+.06,con)                                        // its step
   B(0,-(l/2+.12),pl+2.32,1.7,.22,.18,rib)                                       // the canopy over it
   B(.8,-(l/2+.14),pl+2,.18,.2,.26,con);B(.8,-(l/2+.2),pl+1.92,.24,.22,.12,'#fff3d2')
   for(let i=0;i<4;i++){const x=(i-1.5)*w/4.8
    B(x,-(l/2+.05),pl+course+.34,w/6.6,.1,1.3,dark)                              // window frames
    B(x,-(l/2+.12),pl+course+.42,w/7.6,.08,1.1,slat)                             // the glass
    B(x,-(l/2+.09),pl+course+.2,w/6.2,.16,.14,con)}                              // the sills
   // NO clerestory and no name board on this face: city/civic.js `streetDetail()` runs after prop()
   // and hangs an 8 m lit sign across the depot's -y wall at h-1.62, which is exactly where both of
   // them were. Two sign boards on one wall is clutter, and the one with the words on it wins.
   B(0,-(l/2+.05),eaves-2.5,w*.46,.1,.34,slat)                                   // a vent louvre instead
  }
  if(facing(m,1,0))for(let i=0;i<5;i++)B(w/2+.05,(i-2)*l/5.8,eaves-1.25,.1,l/7.6,.88,slat)
  // THE PARAPET IS A RING, not a slab. Written as one box w+.24 across it was a lid: a box draws its
  // TOP face, so the parapet's top covered the whole roof and the dark deck under it never showed -
  // the vents stood on a pale tray and the thing I had called a parapet was not one. Four upstands
  // round the edge leave the deck visible between them, which is what hides roof plant from a street.
  // band() places its strips flush against the box it is GIVEN, so a band must be given the wall's
  // own w and l. Ringing w+.24 round a w wall stands every strip 12 cm clear of it - exactly the
  // tolerance in tools/connected.mjs, so whether the roof stayed attached came down to a rounding
  // error. The parapet is .3 thick and sits ON the wall line; the deck is .12 proud to meet it.
  B(0,0,eaves,w+.12,l+.12,.14,dark)                   // the roof deck
  band(m,w,l,eaves,.46,rib,.3)                        // the parapet standing on the wall
  band(m,w+.3,l+.3,eaves+.46,.17,con,.12)             // its coping
  for(let i=0;i<3;i++){const x=(i-1)*w*.27            // roof vents, none quite in line
   B(x,l*.15+wob(o,2+i,.5),eaves+.14,1.2,1.2,.52,con);B(x,l*.15,eaves+.66,1,1,.22,slat)}
  B(-w*.3,-l*.26,eaves+.14,.95,.95,.16,hot)           // the roof hatch
  B(w*.33,-l*.2,eaves+.14,.5,.5,1.3,slat)             // a soil pipe
  band(m,w,l,eaves-.1,.1,dark,.26)                    // the gutter
  for(const sx of [-1,1])B(sx*(w/2+.16),l/2-.5,pl,.2,.2,eaves-pl,dark)           // downpipes
  return true
 }

 if(t==='barracks'){
  // A BARRACK BLOCK: 15 m long, 8 m deep, two floors of bunks. It was twelve boxes - a slab, a cap,
  // a door and a row of windows - which on that footprint read as a very long garden shed. It now has
  // a concrete footing, a string course between the floors, four bays of sash windows with sills on
  // each floor, a porch on two posts over a 2.1 m door, a stepped eaves and a ridge, two stove pipes
  // with cowls, vents under the eaves and a stencilled block number. The floors are counted off the
  // wall rather than typed in, so if the size table changes the windows follow instead of leaving a
  // blank storey.
  const k=H(o,3)
  const wall=['#6f7752','#78804f','#67724e','#747a56'][k%4],trim='#4f553b',foot='#9a9c90'
  const glass='#cfe0e6',frame='#38402c',roof='#565b47',pipe='#8a8d82',mark='#b24634'
  const eaves=h-.75,floors=Math.max(1,Math.round((eaves-.5)/3.1)),fh=(eaves-.5)/floors
  B(0,0,-.35,w+.34,l+.34,.7,foot)                     // the concrete footing
  B(0,0,.35,w,l,eaves-.35,wall)
  for(let j=1;j<floors;j++)band(m,w,l,.35+j*fh-.1,.2,trim,.07)        // the string course
  for(const sx of [-1,1])B(sx*(w/2-.2),0,.35,.44,l+.1,eaves-.3,trim)  // the gable ends, proud of the wall
  for(let j=0;j<3;j++)B(0,0,eaves+j*.26,w+.46-j*.14,l+.46-j*.14,.27,j%2?roof:trim)  // the stepped eaves
  B(0,0,eaves+.78,w+.1,.7,.26,roof)                   // the ridge
  if(facing(m,0,-1)){
   B(0,-(l/2+.05),.35,1.5,.12,2.35,frame)             // the door reveal
   B(0,-(l/2+.12),.35,1.2,.1,2.1,trim)                // a 2.1 m door, which is a door
   B(0,-(l/2+.3),-.02,2,.6,.42,foot)                  // the step up to it
   B(0,-(l/2+.5),.42,2.2,1.1,.18,roof)                // the porch roof
   for(const sx of [-1,1])B(sx*.95,-(l/2+.95),.42,.18,.18,2.2,pipe)  // its two posts
   for(let j=0;j<floors;j++)for(const x of [-w*.35,-w*.18,w*.18,w*.35]){
    const z=.9+j*fh
    B(x,-(l/2+.05),z,1.4,.1,1.4,frame)                // the frame
    B(x,-(l/2+.12),z+.1,1.16,.08,1.16,glass)          // the glass
    B(x,-(l/2+.12),z+.62,1.2,.1,.09,frame)            // the sash bar across it
    B(x,-(l/2+.1),z-.14,1.56,.18,.15,foot)            // the sill
   }
   B(-w*.44,-(l/2+.07),eaves-.95,.9,.1,.72,mark)      // the stencilled block number
   for(let i=0;i<5;i++)B((i-2)*w/5.4,-(l/2+.05),eaves-.42,w/9,.1,.26,frame)  // vents under the eaves
  }
  if(facing(m,1,0))for(let j=0;j<floors;j++)for(const y of [-l*.26,l*.26]){
   B(w/2+.05,y,.9+j*fh,.1,1.3,1.4,frame);B(w/2+.12,y,1+j*fh,.08,1.08,1.16,glass)
   B(w/2+.1,y,.76+j*fh,.16,1.46,.15,foot)
  }
  for(const sx of [-1,1])B(sx*w*.3,l*.1,eaves+.5,.56,.56,1.5+((k>>6)%3)*.2,pipe)  // stove pipes
  for(const sx of [-1,1])B(sx*w*.3,l*.1,eaves+2,.7,.7,.16,trim)                   // their cowls
  B(-w*.4,l/2+.12,0,1.3,.3,.9,mark)                   // the fire-bucket board round the back
  B(-w*.4,l/2+.22,.3,1.1,.22,.42,foot)
  return true
 }

 if(t==='fueltank'){
  // AVIATION FUEL, in bulk. New here, and new because the name it used to go under was the military
  // tank's: city/airport.js placed three items of type 'tank' meaning fuel tanks, and physics.js
  // PROP_VEHICLES turns every 'tank' into a drivable one, so the airport grew an armoured division
  // and never had a fuel farm. See the note in airport.js.
  //
  // Cubey, so the drum is a stack of courses with chamfer blocks at the corners rather than a
  // cylinder: read from a distance it is a round tank, read from the apron it is plate courses with
  // hoops between them. Parts you can name: the bund slab, the kerb of the bund, the skirt, five
  // plate courses, the hoops between them, a stepped cap, the vent stack, the ladder with its hoops,
  // the pipe gallery and the valve, the grounding strap and the contents board.
  const plate='#b7bdc2',course='#a3aab0',hoop='#767f88',cap='#8d959d'
  const bund='#b0aa9c',kerb='#9a9487',pipe='#4e5b66',mark='#f2b705'
  const k=H(o,7),r=w/2,lean=wob(o,11,.04)
  // the bund: the slab the tank stands on and the low wall that would hold a spill. The slab runs
  // out under the wall, so wall and tank are one piece (tools/connected.mjs).
  B(0,0,-.22,w+3.4,l+3.4,.3,bund)
  band(m,w+3.4,l+3.4,.08,.46,kerb,.12)
  // the skirt, then the courses. Each course is a hair narrower than the one under it, so the stack
  // tapers, and the hoop on each seam stands proud of it - that is what makes boxes read as a drum.
  //
  // THERE USED TO BE FOUR "CORNER CHAMFERS" ON EVERY COURSE, at +-cw*.34 and cw*.62 across, which
  // put their outer corners at 0.65*cw - 0.15*cw PROUD of the course they were chamfering. They did
  // not round the drum off, they grew four lumps on it: the tank was drawn 30% wider than the w the
  // game collides it at, and tools/buried.mjs found they had sealed in all five course boxes, all
  // sixteen hoops, the valve on the gallery and the contents board - 24 of the model's 75 boxes,
  // invisible from every angle. Corner blocks at the same z and height as the course they sit on
  // cannot chamfer anything: either they are inside it or it is inside them.
  const ph=(h-1.15)/5
  B(0,0,.08,w*.86,l*.86,.34,cap)
  for(let c=0;c<5;c++){
   const cw=w*(1-c*.012),z=.42+c*ph
   B(0,0,z,cw,cw,ph,c%2?course:plate)
   if(c<4)band(m,cw,cw,z+ph-.07,.14,hoop,.05)                   // the hoop on the seam
  }
  // the cap: two tiers in and a breather stack off centre, leaning a touch so no two are identical
  B(0,0,.42+5*ph,w*.9,l*.9,.24,cap)
  B(0,0,.66+5*ph,w*.6,l*.6,.2,hoop)
  B(lean+r*.3,0,.86+5*ph,.42,.42,.74,pipe);B(lean+r*.3,0,1.6+5*ph,.6,.6,.14,mark)
  // the ladder, up the side the apron is on, with its back hoops. EVERYTHING BOLTED TO THE DRUM has
  // to reach the drum: the four corner blocks that used to stand 0.15*cw proud of every course were
  // what the ladder, the pipe gallery and the contents board were touching, and with them gone the
  // tank came apart into four pieces (tools/connected.mjs). The courses taper, so a fitting is set
  // in far enough to meet the narrowest course it crosses, not just the widest.
  const ly=-l/2-.05
  for(const sx of [-.3,.3])B(sx,ly,.42,.12,.12,h-1.1,pipe)
  for(let q=0;q<Math.floor((h-1.3)/.42);q++)B(0,ly,.62+q*.42,.72,.1,.07,pipe)
  for(let q=1;q<4;q++)B(0,ly-.2,1.4+q*1.3,.86,.42,.1,pipe)   // the back hoops, REACHING the stiles:
  //                        at ly-.34 and .1 deep they stood 22 cm off the ladder in mid-air
  // the pipe gallery along the front, the valve on it, and the earthing strap down to the slab
  B(0,l/2+.08,.34,w*.8,.26,.26,pipe)
  B(r*.4,l/2+.08,.6,.34,.34,.5,mark);B(r*.4,l/2+.08,1.1,.5,.18,.12,pipe)
  B(-r*.5,l/2+.26,.02,.1,.5,.44,pipe)
  // the contents board, which is how you tell at a glance which tank is which
  B(-r*.42,l/2-.02,h*.52,1.1,.1,.52,mark)
  if(m.text)m.text(['JET A-1','AVGAS','JET A-1'][k%3],-r*.42,l/2+.04,h*.52,.3,'#2b2f36',1.6)
  return true
 }

 if(t==='hangar'){
  // AN AIRCRAFT HANGAR, and the door is the whole point. The aeroplane in this game is 9.8 m across
  // the wings and 2.4 m to the top of its fin, and the old door was w*.72 by h*.5 - thirteen metres
  // wide but FOUR tall, with the arched roof starting at h*.45 so it could not be made taller. The
  // walls go up to 6.0 now and the roof tiers start there, which buys a door 13.4 m wide by 5.2 m -
  // twice the height of the aircraft - WITH the track beam still under the wall head. Two sliding
  // leaves on that track with a gap you can see down the middle, ribs across each leaf, upright
  // stiffeners, a wicket door in the near leaf for the crew, and tall lights either side of the
  // opening (there is no room for a clerestory over a lintel that high, which is the trade).
  const apron='#b4b1a7',wall='#7d8691',bandc='#8f98a3',roof='#97a0ab',door='#5b636e'
  const rib='#444b55',glass='#9fd0e8',paint='#f6f1e3',hot='#f2b705'
  const wh=6,tiers=5,th=(h-wh)/tiers    // the wall head, then the roof: the door must fit under it
  B(0,0,-.3,w+.5,l+.5,.52,apron)                      // the concrete apron under it
  B(0,0,.22,w,l,wh-.22,wall)
  band(m,w,l,wh-.26,.26,bandc,.08)                    // the eaves band
  for(let kk=0;kk<tiers;kk++)                         // the roof, stepped instead of curved
   B(0,0,wh+kk*th,w*(1-kk*.085),l+.24,th,kk%2?roof:bandc)
  for(let kk=0;kk<tiers;kk++)for(const sy of [-1,1])  // its ribs, so the steps read as a roof
   B(0,sy*(l/2+.14),wh+kk*th,w*(1-kk*.085)+.12,.1,th*.3,rib)
  for(const sx of [-1,1])if(facing(m,sx,0)){
   for(let i=0;i<7;i++)B(sx*(w/2+.05),(i-3)*l/7.6,.3,.12,.34,wh-.66,bandc)  // flank corrugation
   B(sx*(w/2+.1),l*.3,.22,.2,.2,wh-.4,rib)                                   // a downpipe
  }
  const dw=Math.min(w*.76,13.4),dh=5.2                // 13.4 m by 5.2: an aircraft goes in
  if(facing(m,0,-1)){
   B(0,-(l/2+.05),.22,dw+.6,.12,dh+.5,rib)            // the door reveal
   for(const sx of [-1,1]){
    B(sx*dw*.26,-(l/2+.14),.24,dw*.49,.12,dh,door)    // the two leaves
    for(let i=0;i<7;i++)B(sx*dw*.26,-(l/2+.2),.3+i*dh/7,dw*.47,.06,.1,rib)   // ribs across each leaf
    for(let i=0;i<3;i++)B(sx*dw*(.08+i*.18),-(l/2+.2),.24,.1,.08,dh,rib)     // upright stiffeners
    B(sx*dw*.5,-(l/2+.16),.24,.14,.14,dh,bandc)       // the leaf edge
   }
   B(0,-(l/2+.22),.24,.16,.1,dh,rib)                  // the gap down the middle
   B(0,-(l/2+.16),dh+.26,dw+.8,.24,.3,bandc)          // the track beam over them
   for(const sx of [-1,1])B(sx*dw*.26,-(l/2+.2),dh+.08,.3,.16,.26,hot)       // the rollers on the track
   B(0,-(l/2+.3),-.08,dw+1,.6,.3,apron)               // the door track in the apron
   for(const sx of [-1,1])for(let i=0;i<2;i++)                               // tall lights beside the door
    B(sx*(dw/2+.55+i*.8),-(l/2+.05),1.5,.6,.1,3.3,glass)
   B(-dw*.42,-(l/2+.22),.24,.9,.1,2.1,rib)            // the wicket door in the near leaf
   B(-dw*.42,-(l/2+.27),.3,.72,.08,1.95,bandc)
   B(dw*.26,-(l/2+.24),dh*.5,2.6,.1,.9,paint)         // the hangar number, painted on a leaf
   B(0,-(l/2+.44),-.12,w*.8,.3,.12,hot)               // the hazard line across the apron mouth
  }
  if(facing(m,0,1)){
   B(0,l/2+.05,.22,2.4,.12,2.4,rib);B(0,l/2+.12,.22,2,.1,2.2,door)           // the back shutter
   for(let i=0;i<4;i++)B((i-1.5)*w/4.6,l/2+.05,wh-1.5,w/7,.1,1,glass)        // its clerestory
  }
  for(const sx of [-1,1])B(sx*w*.22,l*.12,h+.02,1.3,1.3,.44,bandc)           // roof extract fans
  for(const sx of [-1,1])B(sx*w*.22,l*.12,h+.46,1.05,1.05,.18,rib)
  B(0,0,h+.02,w*.5,.5,.2,paint)                       // the ridge capping
  return true
 }

 if(t==='terminal'){
  // AN AIRPORT TERMINAL, forty metres of it. It was a blue slab with a white lid and AIRPORT written
  // on the front: the glass wall was ONE box, so the longest building on the airfield had nothing on
  // it to read its size by. It is now a curtain wall of fourteen bays - a mullion between each, a
  // spandrel panel under each, a transom across each - with a kerbside canopy on six columns, an
  // entrance block with two sets of doors, a low baggage wing at one end and roof plant behind a
  // coping.
  const glass='#8fc3d6',deep='#5b93a8',white='#eef2f5',grey='#d9dde2'
  const mull='#b9c3c9',base='#c0bdb3',blue='#2f6fd0',plant='#8d949c'
  const wh=h*.75,bays=14,pitch=w/bays
  B(0,0,-.32,w+.6,l+.6,.56,base)                      // the plinth
  B(0,0,.24,w,l,wh-.24,glass)
  for(let i=0;i<bays;i++){
   const x=(i+.5)*pitch-w/2
   if(facing(m,0,-1)){
    B(x,-(l/2+.05),.24,pitch*.82,.1,1.15,deep)        // the spandrel under each bay
    B(x,-(l/2+.05),1.45,pitch*.82,.1,wh-1.9,glass)    // the glazing above it
    B(x,-(l/2+.09),1.39,pitch*.86,.14,.14,mull)       // the transom
    B(x-pitch/2,-(l/2+.07),.24,.16,.14,wh-.3,mull)    // the mullion beside it
   }
   if(facing(m,0,1)&&i%2===0)B(x,l/2+.05,.3,pitch*.8,.1,wh-.7,deep)   // the airside wall, panelled
  }
  if(facing(m,1,0))for(let i=0;i<4;i++)B(w/2+.05,(i-1.5)*l/4.4,.3,.1,l/6,wh-.8,deep)
  band(m,w,l,wh-.3,.3,white,.1)                       // the fascia at the head of the glass
  B(0,0,wh,w+1.1,l+1.1,.56,white)                     // the roof slab
  band(m,w+1.1,l+1.1,wh+.56,.18,grey,.1)              // its coping
  B(0,0,wh+.56,w*.62,l*.7,h*.2,grey)                  // the clerestory box on top
  B(0,0,wh+.56+h*.2,w*.64,l*.72,.2,white)
  // the roof plant, OUTBOARD of the clerestory: at l*.22 the middle two units stood inside it
  for(let i=0;i<4;i++){const x=(i-1.5)*w*.2
   B(x,l*.42,wh+.58,2.2,1.9,.9,plant);B(x,l*.42,wh+1.48,1.9,1.6,.26,grey)}
  B(-w*.36,-l*.2,wh+.58,1.2,1.2,1.7,plant)            // a lift overrun
  if(facing(m,0,-1)){
   B(0,-(l/2+1.9),wh-1.5,w*.66,3.8,.34,white)         // the kerbside canopy
   B(0,-(l/2+1.9),wh-1.16,w*.66,3.8,.12,blue)
   for(let i=0;i<6;i++)B((i-2.5)*w*.13,-(l/2+3.3),0,.36,.36,wh-1.5,grey)  // its six columns
   for(const sx of [-1,1]){                           // two sets of doors
    B(sx*w*.16,-(l/2+.1),.24,3.4,.14,2.7,deep)
    B(sx*w*.16,-(l/2+.17),.24,1.5,.1,2.5,mull)
    B(sx*w*.16,-(l/2+.17),.24,.12,.12,2.5,white)
    B(sx*w*.16,-(l/2+.14),2.98,3.6,.12,.3,white)
   }
   B(0,-(l/2+.12),wh-1.86,w*.5,.16,.56,blue)          // the sign band AIRPORT sits on
   m.text('AIRPORT',0,-(l/2+.22),wh-1.72,1.4,white,w*.44)
  }
  // THE BAGGAGE HALL IS INSIDE THE FOOTPRINT, and it was a free-standing wing beside it first. That
  // drew a 3.4 m building 2.6 m OUTSIDE the box the item claims, which is a solid-looking hall you
  // drive straight through - the box is what you collide with, not what is drawn (tools/sizes.mjs).
  // It is the west end of the terminal instead: the eaves step down over it and the goods shutter is
  // in that end's wall, which reads as a lower hall without inventing a building that is not there.
  B(-w*.5+3.4,0,wh-.95,6.8,l+.5,.52,white)            // the eaves stepping down over the baggage hall
  B(-w*.5+3.4,0,wh-.43,6.4,l+.2,.14,grey)
  if(facing(m,0,-1)){
   B(-w*.5+3.4,-(l/2+.1),.24,4.2,.14,3.1,grey)        // the goods shutter into it
   for(let i=0;i<7;i++)B(-w*.5+3.4,-(l/2+.17),.3+i*.42,3.9,.1,.32,i%2?mull:base)
   B(-w*.5+3.4,-(l/2+.14),3.4,4.4,.16,.24,deep)
  }
  return true
 }

 if(t==='barn'){
  // A BARN - and this is the one that takes the 'barn' name off the mesa (see the file header and
  // tools/typenames.mjs). Thirteen metres by eleven, and the test is whether a tractor gets in: the
  // sliding door is 3.9 m wide and as tall as the eaves allow (3.8 m on a 7 m barn), on a track rail
  // with two rollers, braced with a Z of boards and stopped at the end of its run. Above it is the
  // hay door in the gable with its hoist beam. The walls are vertical boards with battens you can
  // count, the roof is a gambrel in cubey tiers with corrugation ribs, and the cupola on the ridge
  // carries a weathervane.
  const k=H(o,7)
  const red=['#c4473a','#b03f33','#cd5340','#bb4436'][k%4],dark='#8e3328',stone='#9a9284'
  const linen='#f2efe6',roof='#4a4652',rib='#3b3844',gold='#e8c24a',glass='#cfe8f2'
  // The eaves at h*.6, not h*.56, because the DOOR has to fit under them. At .56 a 7 m barn has a
  // 3.92 m wall and a 4.3 m door went straight through the eaves board into the roof.
  const wh=h*.6,r1=wh+(h-wh)*.52                      // where the gambrel knuckles
  B(0,0,-.55,w+.4,l+.4,.85,stone)                     // the stone footing, down into the slope
  B(0,0,.3,w,l,wh-.3,red)
  const dw=Math.min(3.9,w*.33),dh=wh-.4               // a door a tractor gets through, under the eaves
  // The board battens - but NOT across a door opening. The sliding door's reveal on the -y wall and
  // the flank door's on +x are both 0.1 m proud of the boarding, so a batten behind one is sealed
  // inside it: three on the front and two on the flank, on every barn.
  for(const sy of [-1,1])if(facing(m,0,sy))for(let i=0;i<9;i++){  // board battens
   const bx=(i-4)*w/9.4
   if(sy<0&&Math.abs(bx)<dw/2+.3)continue
   B(bx,sy*(l/2+.04),.3,.13,.08,wh-.45,dark)
  }
  for(const sx of [-1,1])if(facing(m,sx,0))for(let i=0;i<7;i++){
   const by=(i-3)*l/7.4
   if(sx>0&&Math.abs(by-l*.1)<1.8)continue
   B(sx*(w/2+.04),by,.3,.08,.13,wh-.45,dark)
  }
  for(const sx of [-1,1])for(const sy of [-1,1])      // the white corner boards
   B(sx*(w/2-.08),sy*(l/2-.08),.3,.3,.3,wh-.2,linen)
  band(m,w,l,wh-.3,.3,linen,.08)                      // the eaves board
  for(let kk=0;kk<3;kk++)                             // the gambrel: a steep lower pitch...
   B(0,0,wh+kk*(r1-wh)/3,w+.5-kk*.1,l*(1-kk*.055),(r1-wh)/3,kk%2?roof:rib)
  for(let kk=0;kk<3;kk++)                             // ...and a shallow upper one
   B(0,0,r1+kk*(h-r1)/3,w*(.93-kk*.1),l*(.83-kk*.17),(h-r1)/3,kk%2?rib:roof)
  for(const sy of [-1,1])for(let i=0;i<6;i++)         // corrugation ribs down the roof
   B((i-2.5)*w/6.4,sy*l*.33,wh+.02,.12,l*.3,r1-wh-.1,rib)
  B(0,0,h,w*.6,.7,.24,linen)                          // the ridge capping
  if(facing(m,0,-1)){
   B(0,-(l/2+.05),.3,dw+.4,.1,dh+.3,dark)             // the reveal
   B(0,-(l/2+.12),.3,dw,.1,dh,linen)                  // the sliding leaf
   for(let i=0;i<3;i++)B(0,-(l/2+.18),.4+i*dh/3.2,dw-.3,.07,.16,red)   // its rails
   B(0,-(l/2+.18),.4,.2,.07,dh-.3,red);B(dw*.3,-(l/2+.18),.4,.18,.07,dh-.4,red)   // and the Z brace
   B(0,-(l/2+.16),dh+.1,dw+.9,.18,.22,rib)            // the track rail over it
   for(const sx of [-1,1])B(sx*dw*.34,-(l/2+.2),dh-.06,.26,.14,.2,gold)  // the rollers on it
   B(-dw/2-.3,-(l/2+.16),.3,.2,.16,.5,rib)            // the door stop at the end of the run
   // THE HAY DOOR IS WHAT THE HOIST HANGS ON, and the chain of touches has to be real. The frame
   // starts at wh+.1 so it meets the wall top, and the beam starts inside the frame's top instead of
   // at wh+2.3 - up there the gambrel has already stepped in by a metre and a half, so the beam and
   // its pulley were a separate island floating off the gable (tools/connected.mjs). The beam is
   // also kept SHORT: at 1.9 m it reached out over the green produce board that city/civic.js hangs
   // on this wall and read as a stick poking out of the roof.
   B(0,-(l/2+.06),wh+.1,1.5,.1,1.9,dark)              // the hay door in the gable
   B(0,-(l/2+.13),wh+.2,1.2,.08,1.65,linen)
   B(0,-(l/2+.55),wh+1.9,.26,1.1,.26,dark)            // the hoist beam out of its head
   B(0,-(l/2+1),wh+1.7,.3,.3,.3,gold)                 // its pulley
   for(const sx of [-1,1]){                           // a window each side of the big door
    B(sx*w*.33,-(l/2+.05),1.5,1.1,.1,1.2,linen)
    B(sx*w*.33,-(l/2+.11),1.6,.86,.08,1,glass)
    B(sx*w*.33,-(l/2+.14),2.06,.9,.07,.09,linen)
   }
  }
  if(facing(m,1,0)){
   // THE WORKING DOOR IS ON THE FLANK TOO, and that is not decoration. city/civic.js
   // `streetDetail()` dresses the -y face of every barn wider than 9 m with its own braced door, its
   // posts and the green produce board, and it runs AFTER prop() - so on most barns in the world the
   // sliding door above is behind a farm stall and you never see it. A barn you walk up to from the
   // side needs a door you can see, so there is a second sliding leaf here, on its own track.
   B(w/2+.05,l*.1,.3,.1,3.3,dh+.3,dark)                                       // the flank opening
   B(w/2+.12,l*.1,.3,.08,3,dh,linen)                                          // its leaf
   for(let i=0;i<3;i++)B(w/2+.18,l*.1,.4+i*dh/3.4,.07,2.7,.16,red)            // the rails across it
   B(w/2+.18,l*.1,.4,.07,.2,dh-.3,red)
   B(w/2+.16,l*.1,dh+.1,.18,4.1,.22,rib)                                      // its track rail
   for(const sy of [-1,1])B(w/2+.2,l*.1+sy*1.1,dh-.06,.14,.26,.2,gold)        // the rollers
   B(w/2+.3,-l*.3,0,.9,1.1,1.5,roof);B(w/2+.3,-l*.3,1.5,1.05,1.25,.14,rib)   // a water butt
  }
  B(0,l*.06,h+.22,1.5,1.5,1.1,linen)                  // the cupola
  for(const sy of [-1,1])B(0,l*.06+sy*.78,h+.42,1.2,.1,.7,rib)   // its louvres
  B(0,l*.06,h+1.32,1.9,1.9,.22,roof)
  B(0,l*.06,h+1.54,.14,.14,1.1,rib)                   // the weathervane
  B(0,l*.06,h+2.5,1.5,.1,.36,gold)
  B(0,l*.06,h+2.3,.12,1.3,.12,gold)
  return true
 }

 if(t==='windmill'){
  // A TOWER MILL. The tower was five stacked boxes and a cap drawn as four polygons. It now has a
  // stone plinth in courses, four tapering tiers with iron bands between them, a gallery with a
  // post-and-rail balustrade you can see through, a door with a head and a step, windows on two
  // floors, a cap in four cubey steps with a finial, and the sack hoist sticking out below it.
  const body=['#9b4a3a','#3f6b8f','#5d7a45','#7a5a8f'][s%4],dim=['#7e3b2e','#335777','#4b6338','#634875'][s%4]
  const linen='#f4efe4',wood='#5a3a28',stone='#9a9284',cap='#343842',pane='#f6e7b8'
  for(let kk=0;kk<3;kk++)B(0,0,kk*.34,w+.5-kk*.16,l+.5-kk*.16,.34,kk%2?stone:dim)  // the plinth, in courses
  // the first tier has to reach above the DOOR HEAD at 3.5, or the door and its head stand 0.3 m
  // proud of the narrower tier behind them and the whole doorway floats off the wall
  B(0,0,1.02,w,l,2.58,body)
  B(0,0,3.6,w*.9,l*.9,1.8,body)
  band(m,w*.9,l*.9,3.5,.18,wood,.08)                  // an iron band round the tower
  B(0,0,5.4,w*1.12,l*1.12,.26,linen)                  // the gallery deck
  for(const sx of [-1,1])for(const sy of [-1,1])      // its corner posts
   B(sx*w*.56,sy*l*.56,5.66,.16,.16,1,wood)
  for(const sy of [-1,1])if(facing(m,0,sy)){          // the balustrade, see-through
   for(let i=0;i<5;i++)B((i-2)*w*.26,sy*l*.56,5.66,.12,.12,.94,wood)
   B(0,sy*l*.56,6.5,w*1.14,.12,.14,linen)
  }
  for(const sx of [-1,1])if(facing(m,sx,0)){
   for(let i=0;i<5;i++)B(sx*w*.56,(i-2)*l*.26,5.66,.12,.12,.94,wood)
   B(sx*w*.56,0,6.5,.12,l*1.14,.14,linen)
  }
  B(0,0,5.66,w*.78,l*.78,2.94,body)
  band(m,w*.78,l*.78,8.4,.16,wood,.07)
  B(0,0,8.6,w*.66,l*.66,2.4,dim)
  for(let kk=0;kk<4;kk++)                             // the cap, four steps of it
   B(0,0,11+kk*.34,w*(.72-kk*.13),l*(.72-kk*.13),.34,kk%2?cap:'#232730')
  B(0,0,12.36,.22,.22,.6,wood)                        // the finial
  if(facing(m,0,-1)){
   B(0,-(w*.5+.03),1.02,1.5,.08,2.3,'#4a2e1d')        // the door
   B(0,-(w*.5+.06),3.3,1.7,.12,.2,linen)              // its head
   B(0,-(w*.5+.2),.9,1.9,.46,.22,stone)               // the step up to it
   B(0,-(l*.39+.03),6.8,.9,.08,1.1,pane)              // a window on the gallery floor
   B(0,-(l*.39+.06),7.9,1,.1,.14,linen)
   B(0,-(l*.33+.03),9.5,.8,.08,.9,pane)               // and one in the cap floor
   B(0,-(l*.33+.72),10.5,.26,1.6,.26,wood)            // the sack hoist beam, out over the door
   B(0,-(l*.33+1.45),10.2,.3,.3,.34,linen)            // its pulley
  }
  if(!m.c&&!m.noSails)sails(m,o,.4)
  return true
 }

 if(t==='crane'){
  // A TOWER CRANE. It had a lattice of four legs and a ring per section, which from any distance is a
  // solid yellow post - you could not see through it, which is the one thing a lattice is for. Each
  // section now carries diagonals. The jib is built of segments with a top chord and verticals, the
  // counter-jib carries three counterweight slabs and the machinery house, the cab has glazing and a
  // floor, and the hook block hangs off the rope on a pulley. There are 44 of these in the world and
  // they are seen from a long way off, which is what the box count is spent on.
  const y='#f2b705',yd='#c8930a',steel='#8a9099',glass='#9fd0e8',paint='#f2efe6'
  const con='#b9b7ae',dark='#3a3f47',hot='#fb493d'
  const n=11,sh=(h-1.1)/n,hw=w/2,hl=l/2
  // the pad is kept to 1.76x the claimed box: tools/sizes.mjs measures what a model draws BELOW
  // 1.6 m against the box it claims, because that is the part the car actually meets, and a pad
  // wider than this is concrete you drive straight through.
  B(0,0,-.3,w*1.76,l*1.76,.8,con)                     // the concrete pad
  for(const [x,yy] of [[-1,-1],[1,-1],[-1,1],[1,1]])B(x*hw*1.3,yy*hl*1.3,.5,.4,.4,.4,dark)  // holding-down bolts
  B(0,0,.5,w*1.4,l*1.4,.6,steel)                      // the base section
  for(let kk=0;kk<n;kk++){
   const z=1.1+kk*sh
   for(const [x,yy] of [[-1,-1],[1,-1],[-1,1],[1,1]])B(x*hw,yy*hl,z,.17,.17,sh,kk%3===2?yd:y)  // the legs
   B(0,0,z+sh-.16,w,l,.16,yd)                         // the ring at the head of the section
   for(const sx of [-1,1])B(sx*hw,0,z+sh*.42,.13,l*.92,.13,y)   // the diagonals, so there is daylight in it
   if(kk%2===0)for(const sy of [-1,1])B(0,sy*hl,z+sh*.62,w*.92,.13,.13,y)
  }
  B(0,0,h-.6,w*1.25,l*1.25,.3,steel)                  // the slewing ring
  B(0,0,h-.3,w*1.1,l*1.1,.3,dark)
  B(1.3,0,h-1.9,1.7,1.7,1.9,paint)                    // the cab
  if(facing(m,1,0))B(2.18,0,h-1.5,.1,1.4,1.1,glass)
  if(facing(m,0,-1))B(1.3,-.88,h-1.5,1.3,.1,1.1,glass)
  B(1.3,0,h-2.1,1.9,1.9,.2,steel)                     // its floor
  B(-4.6,0,h-.1,5.6,1.7,.55,steel)                    // the counter-jib
  for(let kk=0;kk<3;kk++)B(-6.6,0,h-.2+kk*.75,1.5,2.1,.72,kk%2?dark:con)  // three counterweight slabs
  B(-2.6,0,h+.45,2.2,1.5,1.2,yd)                      // the machinery house
  B(-2.6,0,h+1.65,2.4,1.7,.16,steel)
  const seg=6,jl=16,sl=jl/seg
  for(let kk=0;kk<seg;kk++){
   const x=1.2+kk*sl
   B(x+sl/2,0,h,sl,.95,.42,kk%2?y:yd)                 // the jib, segment by segment
   B(x+sl/2,0,h+.42,.16,.8,.95,y)                     // its verticals
   B(x+sl/2,0,h+1.37,sl*.96,.5,.16,yd)                // the top chord
  }
  B(jl+1.2,0,h-.1,.5,.5,.6,hot)                       // the jib tip
  for(const sx of [-1,1])B(.2+sx*.6,0,h+1.5,.5,.6,2.6,steel)   // the A-frame at the top
  B(.2,0,h+4.1,1.3,.8,.3,yd)
  L(dark,.05,-6.4,0,h+1.1,.5,0,h+4.1)                 // the tie bars, fore and aft
  L(dark,.05,.5,0,h+4.1,16,0,h+1.5)
  // the rope has to REACH the hook. It ran to h-8.6 while the hook block's top was h-8.8, so the
  // block and its pulley hung as their own island 20 cm below the rope end - the gap is smaller than
  // the hook, which is why it photographs perfectly (tools/connected.mjs).
  L(dark,.05,12,0,h,12,0,h-9.1)                       // the hoist rope
  B(12,0,h-9.3,.8,.8,.5,dark)                         // the hook block it ends in
  B(12,0,h-9.6,.34,.34,.34,steel)
  B(.2,0,h+4.4,.3,.3,.3,hot)                          // the obstruction light on top
  for(const sy of [-1,1])B(0,sy*hl*1.5,1.1,w*1.5,.12,.35,hot)  // hazard stripes round the base
  return true
 }

 if(t==='scaffold'){
  // SCAFFOLDING, and the point of it is that it is a frame with things ON it: it was six standards,
  // four plank lifts and six painted diagonals. It now has a base plate under every standard, ledgers
  // and a guard rail round each lift, toe boards along the planks, a ladder up one bay with rungs you
  // can count, debris netting over the top, a rubble chute down one corner, a tarp and a bucket.
  const k=H(o,13)
  const steel='#8a9099',plank='#b8b0a0',toe='#8a5a36',net='#4e8f5a'
  const tarp='#3a6ea8',plate='#5a6069',yellow='#c9a227',hot='#e03a3a'
  const lifts=4,lh=h/lifts,xs=[-w/2,0,w/2],ys=[-l/2,l/2]
  for(const x of xs)for(const yy of ys)B(x,yy,-.08,.6,.6,.22,plate)    // base plates
  for(let f=0;f<lifts;f++){
   const z=f*lh
   B(0,0,z,w,l,.36,f%2?plank:'#c2baa9')               // the plank deck
   for(const x of xs)for(const yy of ys)B(x,yy,z+.36,.32,.32,lh-.36,steel)   // the standards
   // (no ledger along the planks: the toe board below sits in exactly the same place, 0.2 across to
   //  the ledger's 0.18 and 0.3 tall to its 0.16, so the ledger was inside it on all four lifts.)
   for(const x of [-w/2,w/2])B(x,0,z+.36,.18,l,.16,steel)   // the ledgers across the lift
   for(const yy of ys)B(0,yy,z+1.02,w,.14,.14,steel)  // the guard rail at waist height
   for(const yy of ys)B(0,yy,z+.36,w,.2,.3,toe)       // the toe board along the planks
   if(f<lifts-1)for(const sx of [-1,1])B(sx*w*.25,-l/2-.26,z+lh*.4,w*.46,.1,.12,yellow)
  }
  B(0,0,h,w,l,.36,plank)                              // the top lift
  for(const yy of ys)B(0,yy,h+.36,w,.14,1.04,net)     // debris netting over it
  for(let kk=0;kk<6;kk++)L(yellow,.05,-w/2+kk*w/5,-l/2-.3,0,-w/2+kk*w/5,-l/2-.3,h*.75)
  const lx=w*.3+((k>>3)%2?-w*.6:0)                    // the ladder is not always in the same bay
  for(const sx of [-1,1])B(lx+sx*.3,l/2+.22,0,.12,.12,h,steel)
  for(let kk=0;kk<8;kk++)B(lx,l/2+.22,.5+kk*h/9,.72,.1,.1,steel)
  for(let kk=0;h-1.4-kk*2.6>.05;kk++)                 // the rubble chute, all the way to the ground
   B(-w/2-.4,l/2-.6,h-1.4-kk*2.6,.9,.9,2.4,kk%2?toe:'#9a6540')
  B(w*.2,0,h+.36,w*.5,l*.6,.26,tarp)                  // a tarp folded on the top deck
  B(-w*.3,l*.2,h+.36,.5,.5,.5,hot)                    // a bucket
  // the warning board is bolted to the END STANDARD, not hung at -l*.3 where the nearest upright is
  // four metres away and it floats (tools/connected.mjs).
  B(w/2+.26,-l/2+.3,1.1,.1,1.3,.9,hot)                // the site warning board
  B(w/2+.32,-l/2+.3,1.3,.08,1,.46,plank)
  return true
 }

 if(t==='girders'){
  // A STACK OF STEEL. Three brown boxes before, which is a stack of nothing. They are I-beams now -
  // each one a bottom flange, a web and a top flange, so the stack reads as sections seen end-on.
  // They sit on timber dunnage, two banding straps hold them down, the end of the top course is
  // painted with its lot number, and chocks stop the bottom course rolling.
  const k=H(o,17)
  const rust='#a0522d',steel='#7b8794',web='#5c6672',timber='#8a5a36'
  const strap='#d9d4c6',hot='#f2b705',dark='#3a3f47'
  for(const sx of [-1,1])B(sx*w*.3,0,0,.5,l+.3,.22,timber)   // the dunnage under the stack
  for(let row=0;row<2;row++)for(let i=0;i<2;i++){
   const yy=(i-.5)*l*.46,z=.22+row*.38,col=(row+i)%2?steel:rust
   B(0,yy,z,w,l*.4,.1,col)                            // the bottom flange
   B(0,yy,z+.1,w,.16,.18,web)                         // the web
   B(0,yy,z+.28,w,l*.4,.1,col)                        // the top flange
  }
  for(const sx of [-1,1])B(sx*w*.26,0,.2,.1,l*.95,.82,strap)  // the banding straps
  B(w/2-.05,-l*.23,.3,.12,.5,.4,hot)                  // the lot number, painted on the end
  B(-w/2+.05,l*.23,.3,.12,.5,.4,k%2?hot:strap)
  for(const sx of [-1,1])B(sx*(w/2-.3),0,0,.3,.34,.4,dark)    // the chocks
  B(0,l*.5+.2,0,w*.7,.3,.26,timber)                   // a spare sleeper beside it
  return true
 }

 if(t==='gantry'){
  // A SIGN GANTRY OVER THE EXPRESSWAY. Five boxes: two posts, a rail and two slabs of green. The
  // crossing is a truss now - a top chord, a bottom chord and eight diagonals, which is what holds
  // sixteen metres of sign up - and the posts stand on base plates with a flange collar. The sign has
  // a white border, an exit tab under it and two lamps on brackets washing it from below.
  const top=o.top+(o.sky?4.4:2.4)
  const post='#8d949c',dark='#6a7079',green='#1f7a4a',lit='#24864f'
  const linen='#fffce9',plate='#5a6069',lamp='#f2efe6',amber='#f2b705'
  for(const x of [-7.75,7.75]){
   B(x,0,o.top+.9,.34,.34,top+6.3-o.top,post)         // the posts
   B(x,0,o.top+.9,.9,.9,.2,plate)                     // their base plates
   B(x,0,o.top+1.1,.56,.56,.22,dark)                  // the flange collar
   B(x,0,top+5.1,.52,.52,.3,dark)                     // the cap where the truss lands
  }
  B(0,0,top+5.1,15.9,.3,.26,post)                     // the bottom chord
  B(0,0,top+7.3,15.9,.3,.26,post)                     // the top chord
  for(let i=0;i<8;i++)B((i-3.5)*1.94,0,top+5.36,.2,.26,1.94,i%2?post:dark)   // the diagonals
  B(0,0,top+5.25,14.4,.42,1.9,green)                  // the sign itself
  B(0,0,top+5.32,14.1,.44,1.76,lit)
  B(0,0,top+5.2,14.6,.36,.1,linen);B(0,0,top+7.05,14.6,.36,.1,linen)   // its white border
  for(const x of [-7.1,7.1])B(x,0,top+5.3,.1,.46,1.8,linen)   // .46: the sign itself is .42 deep
  B(-5.8,0,top+4.6,2.9,.4,.68,amber)                  // the exit tab under it
  B(-5.8,0,top+4.66,2.6,.44,.54,'#d79a16')
  for(const x of [-4.4,4.4]){
   B(x,-.46,top+4.9,.14,.6,.14,dark)                  // the lamp brackets
   B(x,-.72,top+4.86,.52,.3,.18,lamp)                 // and the lamps
  }
  B(0,.3,top+4.96,15.2,.2,.16,dark)                   // the catwalk along the back
  const [n,sth]=o.txt||['','']
  m.text('\u2191 '+n,0,-.27,top+6.2,1.05,linen,13.4);m.text('\u2193 '+sth,0,.27,top+6.2,1.05,linen,13.4)
  return true
 }

 if(t==='skilift'){
  // A CHAIRLIFT PYLON. It was a post, a cross-arm and two coloured blocks for chairs. The mast now
  // tapers in two sections with a bolt flange between them and a maintenance ladder up the back; each
  // end of the cross-arm carries a sheave assembly - a cheek, the wheel, a guard under it - and the
  // chairs hang off a grip on a hanger, with a seat, a backrest, a safety bar and a footrest.
  const con='#b2aea4',mast='#7d8792',md='#5f6a76',sheave='#3b4652'
  const redc='#d94040',blue='#3a7bd5',cable='#4a5058',amber='#f2b705'
  B(0,0,-.2,1.3,1.3,.74,con)                          // the footing
  B(0,0,.54,.56,.56,h*.46,mast)                       // the mast, lower section
  B(0,0,.54+h*.46,.72,.72,.2,md)                      // the bolt flange between them
  B(0,0,.74+h*.46,.42,.42,h*.46-1.1,mast)             // and upper
  if(facing(m,1,0)){
   for(const sy of [-1,1])B(.3,sy*.16,1.1,.1,.1,h-2.4,md)      // the ladder stiles
   for(let i=0;i<6;i++)B(.3,0,1.4+i*(h-3.4)/6,.1,.42,.09,md)   // its rungs
  }
  B(0,0,h-.5,.5,l*.92,.34,md)                         // the cross-arm
  B(0,0,h-.16,.6,l*.96,.12,sheave)
  for(const sy of [-1,1]){
   const yy=sy*(l/2-.3),c=sy>0?blue:redc
   B(0,yy,h-.84,.42,.46,.36,sheave)                   // the sheave cheek
   B(0,yy,h-1.14,.3,.34,.3,md)                        // the wheel
   B(0,yy,h-1.28,.5,.56,.14,sheave)                   // the guard under it
   B(0,yy,h-3.5,.09,.09,2.26,sheave)                  // the hanger
   B(0,yy,h-3.42,.4,.4,.2,md)                         // the grip on the cable
   B(0,yy,h-3.86,1.15,.95,.4,c)                       // the seat
   B(0,yy+sy*.42,h-3.5,1.15,.16,.82,c)                // the backrest
   B(0,yy-sy*.46,h-3.34,1.15,.12,.1,amber)            // the safety bar
   B(0,yy-sy*.5,h-4.2,1.05,.3,.1,md)                  // the footrest
  }
  B(0,0,h-1.2,.16,l*2.6,.16,cable)                    // the cable running on through
  B(0,0,.8,.7,.7,.3,amber)                            // the hazard collar at the foot
  B(0,0,2.2,.62,.1,.5,amber)
  return true
 }

 if(t==='tportal'){
  // A TUNNEL MOUTH. Seven boxes, two of which were full-height strips in #50ffdc - a bright mint
  // green nothing else in the game uses, which is what a magenta debug paint looks like when it gets
  // left in (AUDIT.md, "When you cannot see the thing you just added"). They are the jambs of the
  // opening, so they are concrete now, with a reflective band at driver's eye height where a real
  // tunnel mouth has its delineators. Round them: wing walls battered back in steps with a coping on
  // each, an arch of voussoirs over the opening with a keystone and a date plaque, a parapet coping,
  // two portal lights, a height-limit sign and moss down the wet side.
  // NOTHING is drawn across the opening. It is 13.2 m wide and clear to 6.2 m, and that clearance is
  // the thing you drive through.
  const f=o.face||-1
  const con='#b9b2a4',cd='#9a937f',cope='#d2cbbc',key='#c9c0ac'
  const moss='#2f9e44',glow='#ffcf7a',linen='#f2efe6',hot='#c9372c'
  for(const side of [-1,1]){
   B(side*7.4,0,0,1.6,l,h,con)                        // the wing walls
   B(side*8.5,0,0,.8,l+.3,h*.72,cd)                   // battered back in two steps
   B(side*9.2,0,0,.7,l+.5,h*.46,con)
   B(side*6.55,0,0,.3,l+.2,6.2,cd)                    // the jambs of the opening
   B(side*6.55,f*.2,1.1,.34,.18,.34,linen)            // their reflective bands
   B(side*6.55,f*.2,1.44,.34,.18,.22,hot)
   B(side*8.5,0,h*.72,1,l+.4,.24,cope)                // a coping on each step
   B(side*9.2,0,h*.46,.9,l+.6,.24,cope)
  }
  for(let i=0;i<9;i++)if(i!==4)B((i-4)*1.47,0,6.2,1.4,l+.1,.9,i%2?cd:con)  // the arch, block by
  //                                                   block - the middle one IS the keystone below
  B(0,0,6.2,1.5,l+.22,1.05,key)                       // the keystone
  B(0,f*.56,6.6,.9,.1,.5,cd)                          // the date plaque on it
  B(0,0,7.1,13.2,l,h-7.1,con)                         // the mass over the arch
  B(0,0,h-.3,14.4,l+.5,.34,cope)                      // the parapet coping
  B(0,f*.52,h-.78,13.6,.1,.4,cd)                      // a string course under it
  // THESE THREE HUNG IN THE OPENING. The lights sat at x=5.4 and the sign at the middle, both below
  // the arch at 6.2 and a clear metre from the jambs at 6.55 - three separate islands floating in
  // the doorway (tools/connected.mjs). The lights are on the jambs now, where a tunnel's lights are,
  // and the sign hangs off the arch soffit, where a height limit is hung.
  for(const side of [-1,1]){
   B(side*6.2,f*.4,5.3,.5,.3,.4,cd)                   // the portal lights, on the jambs
   B(side*6.2,f*.52,5.26,.34,.14,.3,glow)
  }
  B(0,f*.56,5.3,2.4,.1,1,linen)                       // the height-limit sign, hung off the arch
  B(0,f*.62,5.44,1.8,.08,.6,hot)
  B(-3.1,f*.52,6.9,.4,.1,2.2,moss)                    // moss down the wet side
  B(3.9,f*.52,7.4,.3,.1,1.6,moss)
  for(const side of [-1,1])B(side*6.2,f*(l/2+.3),-.1,.8,.6,.3,cd)  // the drainage channel kerbs
  return true
 }

 return false
}
