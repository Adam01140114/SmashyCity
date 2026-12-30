// Street furniture - rank 4 in the renovation order (city/catalogue.js, category "street").
//
// The models this file is responsible for:
// bin dumpster cone hydrant busstop postbox post vent scraps grave pump premiumPump helipad target mooring deck ramp solar glass
//
// WHERE THE REST OF THEM ARE, and why they are not here. Five of that list are drawn by the file
// that PLACES them rather than by the ladder in models.js, and the chain asks those files too:
// busstop and postbox in city/verge.js, scraps in city/curb.js, mooring in city/canal.js, and ramp,
// which was being given its four angled walls while this file was written. Moving one of those here
// would claim a name a live file already claims, which is the one failure the chain cannot report -
// the loser just stops drawing. They stay where they are; renovate them in their own file.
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
// UNSIGNED. mix() returns a 32-bit UNSIGNED value, so a bare `>>` on it can come out NEGATIVE and
// index an array from the wrong end - which does not throw, it hands back `undefined`, and box()
// quietly draws nothing for that part. A cone picked that way lost its orange and came out as four
// colours of grey. Mask with `&` (always non-negative) or shift with `>>>`.
//
// THE HASH. Every model below varies by mix() from city/region.js, fed with the item's position in
// quarter-metres. A hand-rolled hash that ends in a multiply is NOT safe on world coordinates: they
// are multiples of a metre grid, so the low bits cancel and `% 4` reads exactly those bits (AUDIT.md,
// "Hashing a position"). mix() ends with two xor-shifts, which carry the high bits back down.
//
// THE PALETTE, and how to keep it in range. Where a part's colour varies, the alternatives are
// picked from PARALLEL lists by ONE index, so a bin that is teal has a teal shadow and a bin that is
// brown has a brown one - and either way the model draws exactly the same NUMBER of colours. Picking
// two parts independently from one list would make the count depend on whether they collided, which
// is a check that passes or fails on the seed. tools/modelsplit.mjs section 5 counts what is actually
// drawn, at one position; the counts for every variant are in the report that landed this file.
//
// NO PITCH. Mesher (city/third.js) honours yaw and ignores pitch and lean, and prop() must not call
// pose() at all - whatever it set would still be set for architecture() and streetDetail() after it.
// So a cone that has been knocked flat is BUILT lying down, box by box, rather than tipped over.
import {mix} from './region.js'
export function streetfurnitureModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 const H=k=>mix(k,Math.round((o.x||0)*4),Math.round((o.y||0)*4))

 if(t==='hydrant'){
  B(0,0,0,.52,.52,.08,'#6b6461')                              // the flange it is bolted to
  B(0,0,.08,.34,.34,.62,'#c2362c')
  B(0,0,.7,.46,.46,.1,'#9c2f28');B(0,0,.8,.24,.24,.14,'#c2362c');B(0,0,.94,.3,.3,.06,'#e0a020')
  for(const side of [-1,1]){B(side*.25,0,.34,.14,.2,.2,'#9c2f28');B(side*.33,0,.34,.06,.14,.14,'#d8d2c4')}
  B(0,0,.3,.38,.38,.04,'#e0a020')                             // the painted band
  B(.2,.2,.14,.1,.1,.26,'#5a544f')                            // the chain pin
  return true
 }

 // A STREET BIN, 1.06 m to the lid - about chest height on the 1.7 m player, and there are 340 of
 // them, every one of which sits a metre from the car at bonnet height. Robert named the parts he
 // wanted: "a bin gets a lid with a lip, a foot, a band, a liner".
 if(t==='bin'){
  const n=H(0x51b1),k=n&3
  const body=['#2a7f8c','#2d7a4f','#3c6aa8','#c2512c'][k]    // four council liveries, and
  const dark=['#1b5b66','#1d5436','#2a4b78','#8d3418'][k]    // the matching shadow for each
  const lean=((n>>8&3)-1.5)*.014                             // none of them stands quite straight
  const dent=(n>>4&3)===0,ajar=(n>>6&7)===0                  // a few are stoved in; a few sit open
  B(0,0,0,.84,.84,.05,'#2b303a')                             // the moulded foot
  B(lean,lean*.5,.05,.7,.7,.14,dark)                         // the plinth it is bolted to
  B(lean,lean*.5,.19,.745,.745,.26,body)                     // the body, in two mouldings
  B(lean*1.5+(dent?.035:0),lean,.45,.775,dent?.715:.775,.27,body)   // the upper one stoved in on a few
  B(lean*1.5,lean,.4,.8,.8,.055,'#e2a52a')                   // the painted band round the waist
  for(const r of [0,1,2,3]){                                 // four moulded ribs up the sides
   const rx=r<2?(r?.385:-.385):0,ry=r<2?0:(r===2?-.385:.385)
   B(lean*1.5+rx,lean+ry,.19,rx?.045:.1,ry?.045:.1,.53+((n>>r&1)?.03:0),dark)
  }
  B(lean*1.5,lean,.72,.755,.755,.05,'#efe7cf')               // the liner bag, pinched under the rim
  B(lean*1.5,lean,.77,.86,.86,.07,'#565e6c')                 // the lid's lip, overhanging it
  B(lean*2+(ajar?.07:0),lean,.84,.79,.79,.08,'#2b303a')      // the lid
  B(lean*2+(ajar?.07:0),lean,.92,.46,.46,.05,'#2b303a')      // and its raised crown
  B(lean*2+(ajar?.07:0),lean,.97,.3,.08,.05,'#9aa2ad')       // the handle across it
  for(const sx of [-.22,.22])B(sx,.39,.8,.09,.06,.08,'#9aa2ad')   // the two hinge lugs at the back
  B(0,-.4,.52,.24,.02,.18,'#efe7cf')                         // the recycling badge on the front
  // (no separate patch where a car caught it: at x=.35 it was inside the body, which is .775
  //  across - and the body above already draws itself stoved in and shoved over when `dent` is set,
  //  which is the damage you actually read. One box on a quarter of 887 bins, never visible.)
  return true
 }

 // A DUMPSTER, 2.2 m long and 1.6 m to the rim - a skip you can see over but not into.
 if(t==='dumpster'){
  const n=H(0x51b2),k=n&3
  const body=['#2e7a46','#2a6f8c','#8a4d2a','#575f6d'][k]
  const dark=['#1f5831','#1c5166','#64371c','#3d434e'][k]
  const open=(n>>5&3)===0
  for(const sy of [-1,1])B(0,sy*.6,0,2.24,.22,.12,'#2a2d33')      // the two skids it drags on
  // (no castors: a 0.2 m castor at ground level, under a skid that is also at ground level, is
  //  inside it - two boxes on 299 dumpsters that could not be seen from any angle.)
  B(0,0,.12,2.06,1.42,.62,dark)                                   // the lower body, drawn in
  B(0,0,.74,2.2,1.54,.62,body)                                    // the upper body
  B(0,0,.7,2.26,1.58,.08,'#e2a52a')                               // the rubbing strip
  for(const sx of [-1,1])for(const sy of [-1,1])                  // the four corner posts
   B(sx*1.08,sy*.75,.12,.08,.1,1.24,dark)
  for(const sx of [-.6,.6])B(sx,-.78,.3,.5,.06,.2,'#2a2d33')      // the fork pockets
  B(0,0,1.36,2.26,1.6,.07,'#5b6370')                              // the rim
  for(const sy of [-1,1]){                                        // two lid halves, one of them ajar
   const lift=open&&sy<0?.1:0
   B(0,sy*.38-lift*2,1.43+lift,2.14,.72,.09,'#8f9aa6')
   B(0,sy*.38-lift*2,1.52+lift,1.9,.16,.04,dark)                  // the stiffening rib on each
  }
  B(0,.76,1.44,2,.07,.07,'#9aa2ad')                               // the hinge bar
  for(const sx of [-.7,.7])B(sx,-.74,1.44,.3,.08,.07,'#9aa2ad')   // the lifting handles
  B(0,-.79,.95,.52,.02,.3,'#efe7cf')                              // the painted number panel
  if(open)B(.4,-.2,1.52,.5,.46,.24,'#2a2d33')                     // a bag of rubbish over the edge
  B(-1.11,(n>>9&3)*.2-.3,.44,.03,.5,.44,'#b4552f')                // a rust streak down one side
  return true
 }

 // A TRAFFIC CONE, .87 m - knee to thigh on the player, and 243 of them. About one in nine has been
 // knocked flat, and that one is BUILT lying down: Mesher ignores pitch, and prop() must not pose.
 if(t==='cone'){
  const n=H(0x51c0),k=(n>>>3)%3
  const hot=['#ff6f1a','#fb8420','#ef5a14'][k]                    // the fluorescent plastic, and
  const deep=['#d4521a','#cf5f14','#c4400f'][k]                   // the shadowed foot of it
  const down=(n%9)===0
  const grime=['#8c7f6a','#7d7260','#978a74'][k]
  if(down){
   B(0,-.3,0,.62,.06,.58,'#22242c')                               // the base plate, stood on its edge
   B(0,-.24,.03,.56,.07,.52,'#3a3d47')                            // the rubber kerb behind it
   for(let i=0;i<5;i++){                                          // the cone itself, marching away
    const d=.4-i*.058
    B(0,-.17+i*.13,.28-d/2,d,.13,d,i%2?hot:deep)
   }
   for(const i of [1,3]){const d=.46-i*.058;B(0,-.165+i*.13,.28-d/2,d,.05,d,'#f2f0e4')}
   B(0,.49,.21,.15,.08,.15,hot)                                   // the tip, pointing down the road
   B(0,.55,.25,.1,.05,.1,'#f2f0e4')
   B(.1,-.1,0,.42,.5,.02,grime)                                   // the dirt it was dragged through
   B(-.26,.18,0,.2,.26,.015,'#c9c3ae')
   return true
  }
  B(0,0,0,.62,.62,.05,'#22242c')                                  // the square base plate
  B(0,0,.05,.56,.56,.07,'#3a3d47')                                // the moulded kerb above it
  for(let i=0;i<5;i++){                                           // five tapering tiers
   const d=.4-i*.058,off=((n>>i&1)-.5)*.012
   B(off*i,off*i*.5,.12+i*.13,d,d,.13,i<2?deep:hot)
  }
  for(const i of [1,3]){                                          // the two reflective sleeves
   const d=.46-i*.058
   B(0,0,.14+i*.13,d,d,.07,'#f2f0e4')
   B(0,0,.13+i*.13,d-.01,d-.01,.012,'#c9c3ae')                    // grubby on the underside
  }
  B(0,0,.77,.15,.15,.07,hot)                                      // the tip
  B(0,0,.84,.1,.1,.03,'#f2f0e4')                                  // and the grab cap on it
  B((n>>11&3)*.1-.16,-.2,.05,.22,.18,.03,grime)                   // mud up one side of the foot
  return true
 }

 // A POST. Two of them, from two different placers: a bollard on a quay (city/breakwater.js, o.bollard)
 // and a guard post beside a mountain road (city/mountain.js, city/pass.js). One palette, two shapes.
 if(t==='post'){
  const n=H(0x51d0)
  if(o.bollard){
   B(0,0,0,w+.22,l+.22,.04,'#8d8a7e')                             // the stone setting it is bedded in
   B(0,0,.04,w+.1,l+.1,.09,'#3f444e')                             // the base flange
   B(0,0,.13,w,l,h*.5,'#565d69')                                  // the shaft, in two castings
   B(0,0,.13+h*.5,w*.9,l*.9,h*.5-.13,'#3f444e')
   B(0,0,h*.62,w+.08,l+.08,.07,'#9aa3af')                         // the collar round it
   B(0,0,h,w+.12,l+.12,.08,'#565d69')                             // the cap plate
   B(0,0,h+.08,w*.62,l*.62,.07,'#9aa3af')                         // and the knob on top
   B(0,0,h+.02,w+.13,l+.13,.025,'#e8473d')                        // a painted band, to be seen at night
   B(0,-l/2-.03,h*.72,.11,.06,.13,'#9aa3af')                      // the lug a rope goes round
   for(const sx of [-1,1])B(sx*(w/2-.05),l/2+.02,.07,.05,.03,.05,'#2a2d33')  // the holding-down bolts
   B(w/2+.005,(n&3)*.06-.09,.18,.012,l*.5,h*.42,'#b4552f')        // salt rust down the seaward face
   return true
  }
  const tilt=((n>>6&3)-1.5)*.01                                   // no two of them stand the same
  B(0,0,0,w+.28,l+.28,.1,'#8d8a7e')                               // the concrete footing
  B(0,0,.1,w+.06,l+.06,.1,'#565d69')                              // the plinth on it
  B(tilt,tilt*.5,.2,w,l,h-.2,'#f2efe6')                           // the whitewashed shaft
  B(tilt,tilt*.5,h*.62-.05,w+.02,l+.02,.05,'#2a2d33')             // the dark line under the reflector
  B(tilt,tilt*.5,h*.62,w+.03,l+.03,.14,'#e8473d')                 // the reflector band
  B(tilt*2,tilt,h,w+.08,l+.08,.07,'#3f444e')                      // the cap
  B(tilt*2,tilt,h+.07,w*.5,l*.5,.05,'#9aa3af')                    // and its stud
  B(tilt,-l/2-.02,h*.82,.1,.02,.1,'#e8473d')                      // a cat's eye facing the traffic
  B(0,0,.2,w+.012,l+.012,.12,'#8d8a7e')                           // road dirt splashed up the bottom
  B((n>>9&1?1:-1)*(w/2+.005),-l/2+.03,h-.3,.06,.06,.28,'#9aa3af') // a corner chipped back to metal.
  //                      It has to stand PROUD of the shaft; flush, it is inside it (the shaft leans)
  return true
 }

 // A VOLCANIC VENT, 1.4 m across and only .35 m proud - you drive over it, so everything in it has to
 // read looking down into it rather than from the side. The rim slabs are measured UP FROM THE APRON
 // to the item's own h: written as a fraction of h alone they came out 31% short at the positions
 // where all four picked the low variant, so the vent sat below the box the car collides with.
 if(t==='vent'){
  const n=H(0x51e0)
  B(0,0,0,w*1.1,l*1.1,.05,'#3a3133')                              // the ash apron round the hole
  const rim=[[0,-l*.37,w,l*.26],[0,l*.37,w,l*.26],[-w*.37,0,w*.26,l*.5],[w*.37,0,w*.26,l*.5]]
  rim.forEach((r,i)=>{                                            // four broken slabs of the rim
   B(r[0]+((n>>i&1)-.5)*.05,r[1],.05,r[2],r[3],(h-.05)*(.95+(n>>(i+4)&1)*.3),i%2?'#3a3133':'#4a4042')
  })
  B(0,0,.05,w*.47,l*.47,.08,'#2a2325')                            // the throat
  B(0,0,.13,w*.36,l*.36,.05,'#ff6a1e')                            // the lava standing in it
  B(0,0,.18,w*.19,l*.19,.04,'#ffc24a')                            // and the white-hot middle
  // (no sulphur crust and no ash pebbles. Both were drawn on the apron at 0.07 m tall, inside the
  //  four rim slabs that stand 0.3 m up all round it, and the vent is only 1.4 m across so there is
  //  no apron left clear to put them on. Four boxes on 54 vents, visible from nowhere. What you look
  //  down into - the throat, the lava standing in it, the white-hot middle - is all still here.)
  return true
 }

 // A HEADSTONE, 1.1 m - waist height, and they stand in rows, so two side by side being identical is
 // the single most visible version of that mistake in the game.
 if(t==='grave'){
  const n=H(0x51f0)
  const tilt=((n&7)/7-.5)*.07                                     // how far this one has gone over
  B(0,l*.3,0,w*1.1,l*1.5,.07,'#2f3a2a')                           // the earth mound in front of it
  B(0,0,.07,w,l,.1,'#75737a')                                     // the footing
  B(0,0,.17,w*.88,l*.86,.08,'#a9a7ac')                            // the second step
  B(tilt,0,.25,w*.74,l*.66,h*.56,'#8f8d93')                       // the slab
  for(const sx of [-1,1])B(tilt+sx*w*.3,0,.25+h*.56-.1,w*.14,l*.66,.1,'#8f8d93')  // its squared shoulders
  B(tilt*1.6,0,.25+h*.56,w*.5,l*.72,.12,'#a9a7ac')                // the cap
  B(tilt*2,0,.37+h*.56,w*.22,l*.5,.1,'#8f8d93')                   // and the finial above it
  B(tilt,-l/2-.02,.45,.07,.02,.3,'#5c5a61')                       // the cross, carved in: upright
  B(tilt,-l/2-.02,.6,.26,.02,.07,'#5c5a61')                       // and arm
  for(let j=0;j<2;j++)B(tilt,-l/2-.03,.3+j*.07,w*.4,.02,.035,'#d9d6cc')   // two lines of inscription
  B((n>>4&1?-1:1)*w*.3,l*.2,.25,w*.3,.04,h*.2,'#4e6b3c')          // moss up the shaded side
  if(n>>7&1){
   B(w*.34,-l*.6,.07,.17,.17,.14,'#75737a')                       // a pot of flowers at the foot
   B(w*.34,-l*.6,.21,.11,.11,.1,'#c04a52')
   B(w*.34,-l*.6,.28,.07,.07,.06,'#4e6b3c')
  }
  return true
 }

 // A FUEL PUMP, 1.9 m - just over the player's head, and you walk up to it to refuel, so the screen,
 // the keypad and the nozzle all have to be there. Its front is -y, which is how the old branch had
 // it and what the forecourt is laid out around. (A pump that is shot goes up: city/game.js.)
 if(t==='pump'){
  const n=H(0x5200)
  B(0,0,0,w*1.5,l*1.28,.16,'#c9c2b2')                             // the concrete island
  B(0,0,.16,w*1.56,l*1.31,.05,'#e2a52a')                          // the painted kerb edge of it
  B(0,0,.21,w,l,.47,'#9e2a24')                                    // the lower cabinet
  B(0,0,.68,w*1.06,l*1.03,.08,'#f2efe6')                          // the white band round its waist
  B(0,0,.76,w,l,h-.97,'#d83b33')                                  // the upper cabinet
  B(0,0,h-.21,w*1.08,l*1.04,.21,'#f2efe6')                        // the head
  B(0,0,h,w*.9,l*.3,.14,'#d83b33')                                // the topper sign above it
  for(const sy of [-1,1]){
   B(0,sy*(l/2+.02),1.02,w*.72,.04,.42,'#1b2a3a')                 // the screen bezel, both sides
   B(0,sy*(l/2+.05),1.12,w*.56,.03,.2,'#6fd0e8')                  // the litres and the price on it
   B(0,sy*(l/2+.05),.86,w*.5,.03,.1,'#e2a52a')                    // the pence-per-litre strip
  }
  B(0,-l/2-.05,.72,w*.3,.03,.2,'#2a2d33')                         // the keypad on the front
  B(w*.52,l*.16,.86,.12,l*.3,.5,'#2a2d33')                        // the holster the nozzle hangs in
  B(w*.56,l*.16,1.36,.16,.2,.18,'#9aa3af')                        // the nozzle itself
  B(w*.56,l*.06,.3,.07,.07,.56,'#2a2d33')                         // and the hose looping down
  B(-w*.52,0,.86,.06,l*.88,.06,'#9aa3af')                         // the grab rail down the other side
  for(const sx of [-1,1])B(sx*w*.62,l*.62,.21,.1,.1,.06,'#9aa3af') // the holding-down bolts, ON the
  //                   painted island: at (w*.42, l*.42) they were under the cabinet, inside it
  B(0,-l/2-.04,.3+(n&3)*.06,w*.44,.02,.03,'#c9c2b2')              // a scuff where the hose drags
  return true
 }

 // THE PREMIUM PUMP, 2.25 m, on the forecourt where the better cars are sold: a dark cabinet with
 // chrome rails and a lit topper, two nozzles rather than one.
 if(t==='premiumPump'){
  const n=H(0x5210)
  B(0,0,0,w*1.42,l*1.5,.1,'#c9c2b2')                              // the pad
  B(0,0,.1,w,l,.22,'#2b3240')                                     // the plinth
  B(0,0,.32,w*.95,l*.96,.96,'#d73943')                            // the body
  B(0,0,1.28,w*1.03,l*1.04,.07,'#9aa3af')                         // a chrome band round the waist
  B(0,0,1.35,w,l,.56,'#f2efe6')                                   // the upper cabinet
  B(0,-l/2-.02,1.5,w*.75,.04,.36,'#1b2026')                       // the screen bezel
  B(0,-l/2-.05,1.6,w*.6,.03,.14,'#57ffe0')                        // the readout
  B(0,-l/2-.05,1.78,w*.37,.03,.07,'#57ffe0')                      // and the line of small print under it
  B(0,-l/2-.05,1.42,w*.28,.03,.1,'#2b3240')                       // the keypad
  B(0,0,1.91,w*1.15,l*1.18,.14,'#2b3240')                         // the hood over the top
  B(0,0,2.05,w*.83,l*.5,.15,'#ffbd3d')                            // the lit topper
  B(0,0,2.2,w*.88,l*.56,.05,'#f2efe6')                            // and its white rim
  for(const sx of [-1,1])B(sx*w*.52,0,.4,.06,l*.86,.9,'#9aa3af')  // the chrome rails down both sides
  for(const sx of [-1,1]){
   B(sx*w*.28,l/2+.03,1.0,.2,.1,.3,'#2a2d33')                     // a nozzle boot each side at the back
   B(sx*w*.28,l/2+.03,1.3,.14,.1,.12,'#9aa3af')
   B(sx*w*.28,l/2+.06,.4,.07,.07,.6,'#2a2d33')                    // the hoses, hanging off the boots
   //                            above - at (w*.36, l*.42) they were inside the cabinet
  }
  B(0,-l/2-.04,.9,w*.83,.03,.14,'#ffbd3d')                        // the brand band across the front
  B((n&1?1:-1)*w*.4,-l/2-.04,.5,.1,.02,.3,'#9aa3af')              // a chrome flash, one side or the other
  return true
 }

 // A HELIPAD, 8 m square and 5 cm proud: the player lands a helicopter on it and drives over it, so
 // every part of it is a flat painted plate. The H, the square ring round it, the touchdown corners
 // and the perimeter lights are what a pilot actually looks for.
 if(t==='helipad'){
  const n=H(0x5220),hw=w/2,hl=l/2
  B(0,0,0,w,l,.05,'#454b59')                                      // the asphalt
  B(0,0,.05,w-1.2,l-1.2,.015,'#555c6c')                           // the apron inside the lights
  for(const d of [-1,1]){                                         // the expansion seams across it
   B(0,d*l*.25,.065,w-1.2,.09,.01,'#2b3038')
   B(d*w*.25,0,.065,.09,l-1.2,.01,'#2b3038')
  }
  for(const d of [-1,1]){                                         // the square ring, four painted bars
   B(0,d*l*.32,.075,w*.65,.3,.012,'#f2efe6')
   B(d*w*.32,0,.075,.3,l*.65,.012,'#f2efe6')
  }
  for(const d of [-1,1])B(d*w*.125,0,.088,w*.055,l*.33,.012,'#f2efe6')   // the H: two uprights
  B(0,0,.088,w*.25,l*.055,.012,'#f2efe6')                         // and its crossbar
  for(const sx of [-1,1])for(const sy of [-1,1])                  // the touchdown corners
   B(sx*(hw-.8),sy*(hl-.8),.075,w*.14,l*.14,.012,'#e2a52a')
  for(const sx of [-1,1])for(const sy of [-1,1])                  // the perimeter lights, on stubs
   B(sx*(hw-.15),sy*(hl-.15),.05,.3,.3,.13,'#d84a3c')
  for(const d of [-1,1])B(d*(hw-.15),0,.05,.3,.3,.1,'#d84a3c')    // and one at each edge's middle
  B(((n&3)-1.5)*w*.18,((n>>2&3)-1.5)*l*.18,.07,w*.2,l*.14,.008,'#7e8694')  // rotor-worn patch
  B(0,-l*.36,.075,w*.11,l*.07,.012,'#f2efe6')                     // the pad's number, painted on
  return true
 }

 // A TARGET on a range, 2.2 m - taller than the player, and you shoot at it, so the face is where the
 // detail goes: a planked backing, rings standing proud of each other, and holes already in it.
 if(t==='target'){
  const n=H(0x5230)
  for(const sx of [-1,1])B(sx*w*.39,l*.15,0,.13,.13,1.52,'#6b5236')     // the two legs
  B(0,l*.15,.5,w*.82,.1,.1,'#8a6b46')                                   // the rail across them
  for(let i=0;i<3;i++)                                                  // a raking brace, in steps
   B(w*.39-i*.17,l*.15+.1,.5+i*.3,.12,.1,.3,'#8a6b46')
  B(0,l*.08,1.25,w*.98,.07,.9,'#8a6b46')                                // the backing board
  B(0,-l*.12,1.27,w*.9,.05,.84,'#f6f1e3')                               // the whitewashed face
  B(0,-l*.22,1.33,w*.69,.03,.7,'#d93030')                               // the outer ring
  B(0,-l*.27,1.41,w*.46,.03,.52,'#f6f1e3')                              // the next one in
  B(0,-l*.32,1.49,w*.28,.03,.34,'#d93030')                              // and the next
  B(0,-l*.37,1.58,w*.13,.03,.16,'#2c3340')                              // the bull
  for(let i=0;i<3;i++)                                                  // holes somebody put in it
   B((((n>>(i*4))&7)/7-.5)*w*.7,-l*.42,1.3+(((n>>(i*4+3))&7)/7)*.74,.07,.02,.07,'#2c3340')
  B(0,-l*.22,1.12,w*.19,.03,.13,'#e2a52a')                              // the lane number
  for(const sx of [-1,1])B(sx*w*.42,l*.04,1.6,.06,.04,.06,'#9aa3af')    // the bolts holding the board
  B(0,l*.08,2.15,w*1.0,.08,.05,'#6b5236')                               // the capping on top
  for(const sx of [-1,1])B(sx*w*.3,l*.42,0,w*.38,l*.85,.22,'#c9c2b2')   // sandbags holding the feet
  return true
 }

 // A BOARDWALK DECK, 14 m by 2.6 and only .3 thick. Planks running the length of it, each one a
 // slightly different tone and a slightly different thickness, because a deck of identical planks is
 // the flattest thing in the game.
 if(t==='deck'){
  const n=H(0x5240),plank=['#a97245','#b98455','#95633b']
  B(0,0,-.1,w-.3,l-.2,.12,'#6f4a2c')                              // the frame under it
  for(let i=0;i<5;i++)                                            // the joists across
   B(-w/2+(i+.5)*w/5,0,-.02,.22,l,.1,'#8b5f38')
  const rows=8,pw=(l-.2)/rows
  for(let i=0;i<rows;i++){
   const y=-l/2+.1+(i+.5)*pw
   B(0,y,.08,w-.2,pw-.03,.09+((n>>i&1)?.025:0),plank[(i+n)%3])    // a plank
   B(-w/2+.5+((n>>(i+3))&7)*(w-1)/7,y,.17,.07,.07,.025,'#9aa3af') // and a nail head in it
  }
  for(const sy of [-1,1])B(0,sy*(l/2-.05),.08,w,.1,.17,'#8b5f38') // the kerb rails down both edges
  B(w*.3,l/2-.3,.18,.26,.12,.1,'#9aa3af')                         // a cleat to tie a boat to
  // (no moss "in a gap": it was placed at the middle of a plank rather than between two, and the
  //  planks are 0.09 to 0.115 thick, so a 0.02 m strip at z .17 sat inside one. A box on 102 decks.)
  return true
 }

 // A SOLAR ARRAY, 6.4 m across and 1.5 m to the high edge. The panel was two sloping polygons; it is
 // now a STAIRCASE of cells on treads and risers - more cubey, which is the whole point, and the
 // cells can differ from each other where two flat quads could not.
 //
 // IT IS BUILT AS ONE CONNECTED PIECE, and that is not decoration. The first version of this had the
 // rows 21 cm apart with a 5 cm tread and nothing between them, the legs standing beside the panel
 // rather than under it, one footing between the two legs, and the junction box, the cable, the top
 // rail and the warning label each hanging in mid air. Every one of those drew, every one passed the
 // palette count, and from above at distance it looked right. A staircase needs RISERS; a leg needs
 // to be under what it holds up. tools/ sees none of this - the check that found it walks the boxes
 // with a union-find and says how many separate pieces the model is in.
 if(t==='solar'){
  const n=H(0x5250),rows=4,cols=5,pw=(l-.2)/rows
  const yAt=r=>-l/2+.1+(r+.5)*pw,zAt=r=>h*.4+r*(h*.56)/rows
  for(const sx of [-1,1]){
   for(const sy of [-1,1])B(sx*w*.36,sy*(l/2-.12),0,.5,.5,.1,'#c9c2b2')   // a footing under each leg
   B(sx*w*.36,-(l/2-.12),.1,.14,.14,zAt(0)-.1,'#8a9099')                  // the short front leg
   B(sx*w*.36,l/2-.12,.1,.14,.14,zAt(rows-1)-.1,'#8a9099')                // the tall back leg
   for(let i=0;i<4;i++)                                                   // the raking brace, in steps
    B(sx*w*.36,-(l/2-.12)+i*(l-.24)/3,.1+i*(zAt(rows-1)-.4)/3,.1,.74,.3,'#8a9099')
  }
  B(0,yAt(0)-pw/2+.03,zAt(0)-.16,w,.06,.16,'#5d646e')                     // the fascia under the front edge
  for(let r=0;r<rows;r++){
   const y=yAt(r),z=zAt(r)
   if(r)B(0,y-pw/2,zAt(r-1)+.05,w,.06,z-zAt(r-1)-.05,'#5d646e')           // the riser up to this row
   B(0,y,z,w,pw,.05,'#5d646e')                                            // the tread it sits on
   for(let c=0;c<cols;c++){                                               // and the cells themselves
    const hit=(r*cols+c+n)%9===0
    B(-w/2+.2+(c+.5)*(w-.4)/cols,y,z+.05,(w-.4)/cols-.07,pw-.07,.03,
     hit?'#6f8fb8':(r+c)%2?'#2b5280':'#1f3a5c')
   }
  }
  B(0,yAt(rows-1)+pw/2-.05,zAt(rows-1)+.05,w+.1,.1,.08,'#5d646e')         // the rail along the high edge
  B(w*.2,yAt(rows-1)+.13,zAt(rows-1)-.32,.4,.16,.3,'#2a2d33')             // the junction box, slung under it
  for(let i=0;i<3;i++)B(w*.2,yAt(rows-1)+.13,zAt(rows-1)-.46-i*.14,.1,.1,.14,'#2a2d33')  // the cable off it
  B(-w*.36,l/2-.12+.09,h*.45,.26,.04,.14,'#e2a52a')                       // the warning label on a leg
  return true
 }

 // A GLASS SCREEN, 2.55 m wide and 2.2 m tall - a shopfront pane or a wind break. It was one block of
 // cyan with a dark cap; it is now a framed wall of four panes, each a different tint, with a frosted
 // band at eye height so the player does not walk into it. (It shatters: city/aftermath.js.)
 if(t==='glass'){
  const n=H(0x5260),pane=['#9bd8e4','#b6e4ed','#7cc2d2']
  B(0,0,0,w,l,.08,'#2a2d33')                                      // the channel in the ground
  for(const sx of [-1,1])B(sx*(w/2-.06),0,.08,.12,l,h-.08,'#2f3b46')   // the two uprights
  B(0,0,.08,w-.24,l*.8,.1,'#4b5b69')                              // the bottom rail
  const ph=(h-.36)/2
  for(let c=0;c<2;c++)for(let r=0;r<2;r++)                        // the four panes
   B((c-.5)*w/2,0,.18+r*ph,w/2-.16,l*.5,ph-.06,pane[(c+r*2+n)%3])
  B(0,0,.12,.08,l*.72,h-.26,'#4b5b69')                            // the mullion up the middle
  B(0,0,.18+ph-.05,w-.24,l*.62,.07,'#4b5b69')                     // the transom across it
  B(0,0,h-.12,w,l+.04,.12,'#4b5b69')                              // the top rail
  B(0,-l/2-.01,h*.52,w-.3,.02,.14,'#f2efe6')                      // the frosted band at eye height
  B(0,-l/2-.05,h*.44,w-.1,.07,.07,'#9aa3af')                      // the handrail across the front
  for(const sx of [-1,1])B(sx*(w/2-.06),l/2+.02,.08,.14,.07,.22,'#9aa3af')  // the brackets at the feet
  B(((n>>7&3)-1.5)*w*.2,-l/2-.03,.4+((n>>9&7)/7)*(h-1),.03,.02,.34,'#f2efe6')  // a chip in one pane
  return true
 }
 return false
}
