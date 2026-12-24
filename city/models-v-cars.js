// Cars - RANK 1 in the renovation order (city/catalogue.js, category "vehicles").
//
// What this file is responsible for:
// the shared car body and the per-kind detail on it: sport, mini, pickup, truck, van, suv, muscle, sedan, taxi, bus, tanker and the rest - 40 of the 47 vehicles in the game
//
// VEHICLES ARE RANK ONE and Robert's reason is worth keeping in front of you: "You are inside one
// for most of the game and looking straight at its back. Nothing else on this list is on screen as
// long or as close." A car fills a third of the frame for the entire time anyone plays.
//
// WHY THIS FILE EXISTS. All 47 vehicles were drawn by one method, `auto()`, inside a 1,434-line
// models.js - so cars, the most important category in the game, could only ever be renovated by one
// agent at a time. The vehicle models are moving out the same way the props did.
//
// HOW IT IS CALLED. `auto()` asks each of these in turn and the FIRST to say yes wins - return true
// when you have drawn the vehicle, false when it is not yours. `m` is the Mesher: m.box(...) draws,
// m.pose(...) orients, and the car body reads m.v and m.u for which side is facing the camera. CUT
// what you take out of auto() in models.js; do not copy it, because a vehicle claimed in two places
// means one of them silently never draws again and renovating the dead one loses the work.
//
// Read RENOVATION.md before you change a shape: "more cubey" means MORE BOXES, each one a part you
// can NAME - a wing mirror, a door line, a wheel arch, an exhaust - never a smoother roof. Five to
// ten colours. Nothing perfectly flat, straight or uniform, varied by a hash rather than by
// Math.random(), because a car mesh is rebuilt per frame but its PAINT must not flicker.
//
// =================================================================================================
// WHAT THE RENOVATION DID, and the four things that will bite whoever changes this next.
//
// 1. THE PALETTE WAS THE PROBLEM, not the box count. Counted before this change by building each
//    car and tallying the colour handed to every box, a stock saloon drew SEVENTEEN: six
//    near-identical dark blue-greys (#1b2840 #33394a #45506a #406281 #577995 #2c5473), three
//    near-identical pale greys (#9096a3 #b6c6cb #8b9aa7) and five warm reds and oranges, and the
//    tanker drew twenty-four. That is RENOVATION.md rule 3 broken in the expensive direction - the
//    parts read as seams in one object rather than as different things. The seven below plus the
//    car's own paint are now the whole shared vocabulary, and each KIND spends at most two more on
//    its signature. Count them by building the model, never by eye.
//
// 2. A LIT LAMP IS A SECOND BOX, NOT A SECOND COLOUR. Brake lights, indicators and hazards used to
//    swap the lens colour (#fc344d -> #ff9883, #ffaa42 -> #ffb319), which quietly put two more
//    colours on every car the moment it braked - and no palette count taken on a parked car would
//    ever have seen them. Each lamp is now a coloured lens with a LAMP-white filament box inside
//    it that appears when it lights: cheaper in colours, and more cubey.
//
// 3. THE WHEEL RADIUS IS SET IN TWO PLACES. `carShape` below and `third.js carMesh` both work out
//    .61 for a truck, .48 for a van and .42 for everything else, because the player's car gets four
//    separate turning wheel meshes built there. Change one without the other and the player's
//    wheels leave their arches. It is also why the ride heights here are what they are: the floor
//    of the body cannot go below a fixed 0.84 m tyre, so the roofs came down about 10% towards the
//    1.45 m a real car's roof would be against a 1.7 m player, and no further.
//
// 4. THE 2D VIEW DRAWS ONE SIDE, THE 3D MESH DRAWS BOTH. `a.bare` is the 3D mesh (third.js builds
//    it once per look at pose(0) and then turns it, so every face can come round to the camera);
//    without it this is the 2D painter running EVERY FRAME for every car on screen, where only the
//    flank and the end facing the camera are worth drawing. `flanks` and `ends` below are that
//    distinction, and getting it wrong either costs frames or draws the far side over the near one.
//    One thing the split was hiding: the wing mirror and the crash scuffs were drawn at `side`,
//    which in the 3D mesh is always +1 - so the player's car had ONE wing mirror and was dented
//    down one flank only. Both are now drawn on both sides of the mesh.
import {mix} from './region.js'
import {lamps} from './motorists.js'

// ===== THE SHARED PALETTE =====
// Seven colours plus the car's own paint. Everything structural on every car is one of these.
const RUBBER='#242335'   // tyres, mud flaps, and the dark liner inside a wheel arch
const INK='#1b2840'      // the dark structure: bumpers, arches, pillars, grille, sills, shut lines
const CHROME='#b9beca'   // brightwork: hubs, door handles, mirrors, exhaust tips, window frames
//                          (the same grey as third.js's default wheel rim, so the player's four
//                           separate wheel meshes match the hubs the body draws on every other car)
const GLASS='#2c5473'    // every window
const LAMP='#fff5cf'     // warm ivory: headlights, lit filaments, number plates, stripes, police roof
const AMBER='#ffaa42'    // indicator and side-repeater lenses, reflectors
const BRAKE='#fc344d'    // tail light lenses
const WRECK='#514854'    // what the paint becomes at zero health

// Each KIND's own one or two colours. Nothing else gets to add any.
const CLAD='#6d7687'     // suv body cladding, van roof rack and ladder, mini bumper plastic
const CARBON='#2b2f3d'   // sport and sprint aero, a muscle car's matte bonnet, a buggy's tube cage
const MARKER='#ffd23f'   // roof marker lamps on a truck, the lamp pod on a buggy, a beacon
const HAZARD='#d8452c'   // the tanker's hazard band and its placard
const VINYL='#efe6d2'    // the Viscount's and the Sable's vinyl roof
const COPBLUE='#2387ff'  // one half of a police light bar; the other half is BRAKE

const tints=new Map
// Darken a colour without hand-shading a face (RENOVATION.md rule 3 forbids that - the Mesher
// already darkens a box's two visible sides). Used only to take the paint down when the car is
// hurt, so it REPLACES a colour in the count rather than adding one.
function tint(col,k){
 const key=col+'|'+k
 if(!tints.has(key)){
  const n=parseInt(col.slice(1),16)
  tints.set(key,'#'+[16,8,0].map(i=>Math.max(0,Math.min(255,Math.round((n>>i&255)*k))).toString(16).padStart(2,'0')).join(''))
 }
 return tints.get(key)
}

// ===== THE PROPORTIONS, ONE ROW PER KIND =====
// rise: the belt line above the floor - where the paint stops and the glass starts.
// cab:  how tall the glass is.   cabL: how much of the car's length the cabin covers.
// cabY: where the cabin sits fore and aft. This row is what makes a muscle car read as a long
//       bonnet with the cabin shoved back, and a mini as very nearly all cabin.
// Roof = base + rise + cab + .133, against a 1.7 m player (walker.js): sport 1.56, sprint 1.55,
// muscle 1.69, mini 1.75, sedan 1.77, viscount 1.77, suv 2.05, pickup 2.07, tanker 2.21,
// truck 2.34, van 2.63. Every one of those is lower than it was.
const SHAPE={
 sport:   {rise:.62,cab:.55,cabL:.50,cabY:-.05},
 sprint:  {rise:.62,cab:.54,cabL:.45,cabY:-.09},
 muscle:  {rise:.72,cab:.58,cabL:.46,cabY:-.11},
 sedan:   {rise:.72,cab:.66,cabL:.55,cabY:-.02},
 viscount:{rise:.74,cab:.62,cabL:.54,cabY:-.03},
 mini:    {rise:.66,cab:.70,cabL:.68,cabY:-.07},
 suv:     {rise:.90,cab:.76,cabL:.70,cabY:-.03},
 buggy:   {rise:.66,cab:.52,cabL:.42,cabY:.02},
 pickup:  {rise:.88,cab:.80,cabL:.40,cabY:.18},
 truck:   {rise:.92,cab:.84,cabL:.42,cabY:.17},
 van:     {rise:1.00,cab:1.18,cabL:.86,cabY:-.03},
 tanker:  {rise:.86,cab:.96,cabL:.30,cabY:.30}}

// Where a car's glass is, and the frame every other part hangs on. models.js `Model.glass` hands
// the first few of these to third.js, which puts the cracked-windscreen decal on them.
export function carShape(a){
 const kind=a.p.kind,l=a.p.l
 const s=SHAPE[kind]||SHAPE.sedan
 const r=kind==='truck'?.61:kind==='van'?.48:.42     // ALSO IN third.js carMesh - see note 3 above
 const base=r-.16,top=base+s.rise,cab=s.cab,length=l*s.cabL,cy=l*s.cabY
 return {w:a.p.w*.93,top,cab,front:cy+length/2,back:cy-length/2,cy,length,
  kind,car:a.p.w,l,r,base}
}

export function carsVehicle(m,a,t,detail){
 const P=a.p
 if(P.cls!=='car'||P.kind==='tank')return false     // the tank is city/models-v-exotic.js
 const S=carShape(a),w=P.w,l=P.l,kind=P.kind
 const {r,base,top,cab,length,cy}=S
 const tall=kind==='van',bed=kind==='pickup'||kind==='truck',low=kind==='sport'||kind==='sprint'
 const cop=a.cop||a.who==='police'
 m.pose(a.a,a.pitch*.77+(a.z?a.vz*.014:0),a.lean*.72+(a.roll||0))
 const B=m.box.bind(m)
 const col=a.hp<=0?WRECK:a.hp<28?tint(a.paint,.72):a.paint
 const roofCol=cop&&a.model!=='disco'?LAMP:col
 // Which flank and which end the camera is on. See note 4 in the header.
 const near=m.v>=0?1:-1,facing=m.u>=0?-1:1
 const flanks=a.bare?[-1,1]:[near]
 const ends=a.bare?[-1,1]:[facing]
 const showTail=a.bare||facing<0,showNose=a.bare||facing>0
 // The car's own number, mixed. Nothing here may use Math.random(): in the 2D view a car is
 // redrawn every frame, so a random choice flickers. mix() is unsigned - mask with &, never `>>`.
 const h=mix(0x5ca2,Math.round(Number(a.id)||0),1)
 const roofZ=top+cab+.15
 const kit={col,flanks,ends,showTail,showNose,detail,h,roofZ,cop,low,bed,tall}

 // ---- WHEELS, and the arch each one sits in ------------------------------------------------------
 // The arch is bodywork, so it is drawn whether the wheel is there or not: it is what tells you a
 // wheel is MISSING rather than that the car never had one.
 const flare=bed||kind==='suv'||kind==='buggy'?.165:.115
 const archCol=bed||kind==='suv'?CLAD:INK
 const wheel=(j,n)=>{
  const corner=(n<0?'L':'R')+(j>0?'F':'B')
  const y=j*l*.322
  // The far flank's arch is behind the body in the 2D view, so there is no point drawing it there -
  // this is the one place where the per-frame path can simply skip work the camera cannot see.
  if(a.bare||n===near){
   if(a.bare||a.lostWheel===corner)B(n*w*.455,y,base-.04,.07,r*2.22,r*1.5,RUBBER)   // the dark inside the arch
   B(n*w*.5,y,base+r*.92,flare,r*2.3,.19,archCol)                      // the arch's eyebrow, proud of the flank
  }
  if(a.splitWheels)return                                              // the player's wheels are meshes of their own (third.js)
  if(a.lostWheel===corner)return
  const height=a.flat===corner?.63:1
  B(n*w*.465,y,0,.385,r*2,r*1.89*height,RUBBER)                        // the tyre
  B(n*w*.568,y,r*.35*height,.06,r*1.27,r*1.16*height,a.trim?.hub||CHROME)   // the hub
  B(n*w*.585,y,r*.58*height,.044,r*.78,r*.69*height,INK)               // the dish in the middle of it
  if(detail)B(n*w*.6,y,r*.86*height,.03,r*.3,r*.3,CHROME)              // the wheel nut
  if(detail)m.line(LAMP,.05,n*w*.606,y,r*.9,n*w*.606,y+Math.cos(a.age*a.forward)*r*.49,r*.9+Math.sin(a.age*a.forward)*r*.49)
 }
 for(const j of [-1,1])wheel(j,-near)

 // ---- THE BODY -----------------------------------------------------------------------------------
 B(0,0,base-.12,w*.94,l*.994,.34,INK)                                  // the chassis, and the shadow under it
 B(0,0,base+.153,w,l,top-base-.15,col)                                 // the painted body
 for(const j of flanks){
  B(j*w*.49,cy,base+.04,.12,l*.56,.17,INK)                             // the rocker panel under the doors
  if(kind==='suv'||bed)B(j*w*.495,0,base+.2,.1,l*.86,.17,CLAD)         // grey cladding along the flank
  if(cop){
   B(j*w*.501,0,base+.19,.04,l*.41,top-base-.19,LAMP)                  // the white door panel
   B(j*w*.516,0,base+.33,.04,.42,.32,AMBER)                            // the force badge on it
  }
 }
 for(const j of [-1,1])wheel(j,near)

 // ---- A PICKUP'S BED, with its rails, its tailgate and a toolbox ---------------------------------
 if(bed){
  const by=-l*.284,bl=l*.383
  B(0,by,top,w*.83,bl,.071,INK)                                        // the bed floor
  for(let i=-2;i<=2;i++)B(i*.34,by,top+.076,.18,bl*.96,.052,CLAD)      // its ribs
  for(const j of flanks)B(j*w*.44,by,top+.03,.1,bl,.21,col)            // the bed sides
  B(0,by-bl*.5,top+.03,w*.86,.11,.26,col)                              // the tailgate
  if(detail)B(0,by-bl*.5-.05,top+.17,.3,.05,.08,CHROME)                // its handle
  B(0,by+bl*.5+.02,top+.03,w*.8,.1,.34,col)                            // the bulkhead behind the cab
  if(detail)B(-w*.3,by+bl*.36,top+.1,.5,.4,.26,CLAD)                   // a toolbox dropped in the bed
 }

 // ---- THE CABIN ----------------------------------------------------------------------------------
 if(a.lostDoor){
  B(0,cy,top,w*.76,length*.89,cab*.72,RUBBER)                          // the seats, where the door was
  for(const j of [-1,1])for(const e of [-1,1])
   B(j*w*.43,cy+e*length*.46,top,.09,.1,cab,INK)                       // the bare pillars round the hole
 }else{
  B(0,cy,top,w*.93,length,cab,a.glass>.3?tint(GLASS,1.6):GLASS)        // the glasshouse
  B(0,cy+length*.5-.01,top+cab*.78,w*.9,.05,cab*.2,INK)                // the sun strip across the screen top
  if(!tall&&!bed&&detail)B(0,cy-length*.5+.02,top+cab*.74,w*.72,.05,.1,INK)  // the heater band on the rear screen
 }
 if(a.glass>0){
  // the cracks: lines out from where the shots went in, more of them the more it's been hit
  const f=cy+length*.5+.02,n=2+Math.round(a.glass*5),zc=top+cab*.5
  for(let k=0;k<n;k++){const ang=k*2.4+(parseInt(a.id)||0),rr=.25+(k%3)*.12
   m.line('#eef9ff',.045,Math.cos(ang)*.12,f,zc,Math.cos(ang)*w*rr*1.4,f,zc+Math.sin(ang)*cab*rr*1.5)}
 }

 // ---- THE TANKER. It shares the car model - the same wheels, lights and damage - and adds the
 // things that make it one: a barrel behind the cab, strapped down, with a hazard band, a catwalk,
 // a ladder and a tap at the back. Drawn here rather than as a model of its own so it inherits
 // every bit of behaviour the cars have, including looking wrecked when it is.
 if(P.tanker){
  const tz=base+.52,tl=l*.52,ty=cy-l*.42
  B(0,ty,tz,w*.86,tl,.86,CHROME)                                       // the stainless barrel
  B(0,ty,tz+.42,w*.88,tl*.99,.16,HAZARD)                               // the hazard band round its middle
  B(0,ty,tz+.86,w*.7,tl*.98,.3,CHROME)                                 // its rolled top
  B(0,ty,tz-.3,w*.7,tl*.98,.3,CHROME)                                  // and its belly
  for(const j of [-.3,.1,.5])B(0,ty+tl*j,tz+.9,w*.9,.1,.1,INK)         // the straps over it
  B(0,ty-tl*.52,tz+.1,w*.52,.12,.5,HAZARD)                             // the placard on the back of it
  B(0,ty+tl*.3,tz+1.16,.26,.26,.12,INK)                                // the filler hatch
  B(0,ty-tl*.5,base+.06,.2,.3,.2,CHROME)                               // the tap
  for(const j of flanks){
   B(j*w*.47,ty,tz+.82,.1,tl*.96,.07,INK)                              // the catwalk along the top
   B(j*w*.46,ty-tl*.42,tz-.26,.08,.1,1.1,CHROME)                       // the ladder's rail
   for(let i=0;i<4;i++)B(j*w*.46,ty-tl*.42,tz-.2+i*.26,.14,.06,.04,CHROME)  // its rungs
   B(j*w*.4,-l*.5+.1,base-.08,.3,.06,.3,RUBBER)                        // the mud flaps
  }
 }

 // ---- THE ROOF -------------------------------------------------------------------------------------
 if(tall)B(0,cy-l*.13,top,w*.95,length*.72,cab,roofCol)                // a van's blank panel side
 B(0,cy,top+cab,w*.95,length,.133,roofCol)                            // the roof
 for(const j of flanks){
  for(const e of [-1,1])B(j*w*.465,cy+e*length*.47,top,.075,.14,cab,roofCol)   // the A and C pillars
  if(!bed&&!low&&!tall)B(j*w*.47,cy,top,.08,.12,cab,INK)              // the B pillar between the doors
  if(!tall)B(j*w*.455,cy,top+cab+.02,.07,length*.92,.06,roofCol)      // the drip rail along the gutter
 }
 if(!cop&&!tall&&!bed&&detail)B(0,cy-length*.5+.08,top+cab+.14,w*.13,.1,.035,INK)  // the aerial's pad
 if(detail){
  if((h&3)===0&&!tall)B(w*.22,cy-length*.3,top+cab+.14,.05,.05,.3,INK)             // one car in four has a whip aerial
  else if((h>>>2&1)&&!tall)B(0,cy-length*.42,top+cab+.14,.1,.3,.11,roofCol)        // the rest, a shark fin
  if((h>>>3&3)===1)B(0,cy+length*.5-.02,top+cab-.02,w*.86,.06,.1,col)              // some wear a sun visor over the screen
  if((h>>>5&3)===0&&showTail&&a.lostBumper!==-1){
   B(0,-l*.5-.16,base-.02,.16,.22,.1,INK)                                          // and some a tow bar
   B(0,-l*.5-.26,base+.04,.13,.13,.13,CHROME)                                      // with the ball on the end of it
  }
 }

 // ---- WHAT MAKES EACH KIND THAT KIND ---------------------------------------------------------------
 kindDetail(m,B,a,S,kit)

 // ---- POLICE ----------------------------------------------------------------------------------------
 if(cop&&a.hp>20){
  const z=top+cab+.15
  B(0,cy+.27,z,w*.78,.39,.13,INK)                                     // the light bar's base
  for(const j of [-1,1]){
   B(j*w*.193,cy+.27,z+.105,w*.36,.356,.2,j>0?COPBLUE:BRAKE)          // the blue and the red
   B(j*w*.193,cy+.27,z+.27,w*.3,.3,.045,LAMP)                         // the clear lens over each
  }
  if(detail)m.text(String(10+(a.id*17)%89),0,cy-.42,z+.01,.54,INK,w*.61,true)
 }
 shopCar(m,B,a,S,kit)
 if(a.trim)trimKit(m,B,a,S,kit)

 // ---- THE NOSE AND THE TAIL ---------------------------------------------------------------------------
 // This is the half of the car the player actually stares at. In the 3D mesh both ends are drawn;
 // in the 2D view, only the one facing the camera.
 const lit=a.bare?0:lamps(a,t)
 for(const e of ends){
  const y=e*l*.5
  if(a.lostBumper!==e){
   B(0,y+e*.07,base+.02,w*.98,.17,.28,INK)                            // the bumper, standing proud
   B(0,y+e*.13,base-.05,w*.86,.08,.13,INK)                            // the valance under it
   // The frame goes on FIRST and the plate stands proud of it. The other way round, which is how
   // this read until it was looked at from directly behind in the game, puts a solid ink box in
   // front of the plate and the plate is never seen again - the "drawn and invisible" case in
   // AUDIT.md, and no count of boxes or colours can tell you about it.
   B(0,y+e*.15,base+.09,.54,.04,.21,INK)                              // the number plate's surround
   B(0,y+e*.19,base+.11,.46,.04,.15,LAMP)                             // and the plate itself
  }
  if(e>0){
   B(0,y-.03,base+.34,w*.44,.1,.22,INK)                               // the grille
   if(detail)for(let i=-1;i<=1;i++)B(i*w*.12,y+.03,base+.36,w*.09,.05,.18,CHROME)   // its slats
   for(const j of [-1,1]){
    B(j*w*.36,y+.02,base+.4,w*.22,.08,.18,INK)                        // the headlight's surround
    B(j*w*.36,y+.07,base+.42,w*.17,.05,.14,LAMP)                      // the lamp inside it
    B(j*w*.36,y+.07,base+.3,w*.2,.06,.07,AMBER)                       // the indicator strip under it
    if(lit===2||lit===j)B(j*w*.36,y+.1,base+.31,w*.15,.03,.05,LAMP)   // lit, when it is flashing
   }
  }else{
   for(const j of [-1,1]){
    B(j*w*.36,y+e*.07,base+.4,w*.22,.08,.2,BRAKE)                     // the tail light
    if(a.brake>.2)B(j*w*.36,y+e*.11,base+.44,w*.17,.03,.13,LAMP)      // its filament, lit on the brakes
    B(j*w*.36,y+e*.07,base+.32,w*.22,.07,.06,AMBER)                   // the indicator strip under it
    if(lit===2||lit===j)B(j*w*.36,y+e*.11,base+.33,w*.17,.03,.04,LAMP)
    B(j*w*.1,y+e*.07,base+.4,w*.1,.07,.13,LAMP)                       // the reversing light, inboard
    B(j*w*.46,y+e*.02,base+.06,.08,.05,.1,AMBER)                      // the reflector set in the bumper
   }
   B(0,y+e*.05,top-.12,w*.5,.07,.08,BRAKE)                            // the high-level brake light
   if(detail&&!a.lostBumper){
    B(-w*.27,y+e*.13,base-.13,.12,.24,.09,CHROME)                     // the exhaust
    B(-w*.27,y+e*.24,base-.12,.09,.04,.07,INK)                        // and its sooty tip
    if(low||kind==='muscle')B(w*.27,y+e*.13,base-.13,.12,.24,.09,CHROME)   // twin pipes on the quick ones
   }
  }
 }

 // ---- THE FLANKS: door lines, handles, mirrors, scuffs -------------------------------------------------
 for(const j of flanks){
  if(j===a.lostDoor){
   B(j*w*.505,cy,base+.15,.045,l*.32,top+cab-base-.18,RUBBER)         // the hole where the door was
   B(j*w*.52,cy,base+.34,.06,l*.21,.23,CLAD)                          // the bare frame inside it
   continue
  }
  B(j*w*.5,cy+.24,base+.3,.05,.07,top-base+cab*.5,INK)                // the door shut line
  if(detail){
   B(j*w*.52,cy+length*.3,top-.09,.24,.13,.1,CHROME)                  // the door handle
   B(j*w*.5,cy-.18,top-.22,.05,.3,.05,CHROME)                         // the rubbing strip along the door
   B(j*w*.5,l*.3,base+.46,.06,.1,.08,AMBER)                           // the side repeater on the wing
  }
  if(a.hp>49){
   B(j*w*.5,cy+length*.5+.02,top+.02,.1,.1,.08,INK)                   // the mirror's stalk
   B(j*w*.55,cy+length*.5+.05,top+.06,.24,.2,.17,col)                 // the wing mirror
   B(j*w*.61,cy+length*.5+.05,top+.09,.05,.15,.11,GLASS)              // its glass
  }
  if(a.hp<66)for(let i=0;i<3;i++)B(j*w*.507,-.5+i*.19,base+.4+.05*i,.093,.146,.21,'#6c5150')  // the crash scuffs
 }
 return true
}

// ===== WHAT MAKES A KIND THAT KIND =====================================================================
// RENOVATION.md's hardest rule for this file: a kind has to read as a DIFFERENT VEHICLE, not as the
// same box at different proportions. SHAPE above gives each its silhouette; this gives each the
// parts you would name if you were describing it to somebody over the phone.
function kindDetail(m,B,a,S,o){
 const {l,kind,car:w,base,top,cab,length,cy}=S,glassW=S.w
 const {col,flanks,detail,showTail,showNose,roofZ}=o
 // Four of these carry their own roof furniture from the car shop (the Summit's light bar, the
 // Nomad's roof box, the Tidal's surfboard, the Metro's air-conditioning pod), so the kind's
 // rails and rack would be a second set of bars through the first.
 const ownRoof=['summit','estate','tidal','bus'].includes(a.model)
 if(kind==='sport'||kind==='sprint'){
  // LOW AERO. A splitter that juts out at ankle height, side skirts, a diffuser with strakes
  if(showNose)B(0,l*.5+.06,base-.08,w*.96,.22,.07,CARBON)             // the front splitter
  if(showTail){
   B(0,-l*.5-.06,base-.08,w*.88,.26,.16,CARBON)                       // the rear diffuser
   for(let i=-2;i<=2;i++)B(i*w*.17,-l*.5-.06,base-.02,.08,.24,.14,CARBON)   // its strakes
  }
  for(const j of flanks){
   B(j*w*.5,cy,base-.02,.14,l*.5,.11,CARBON)                          // the side skirt
   B(j*w*.47,-l*.3,top-.04,.12,l*.2,.2,col)                           // the haunch over the rear wheel
   if(detail)B(j*w*.26,l*.3,top+.01,.22,.5,.05,CARBON)                // a vent let into the bonnet
  }
  if(kind==='sprint'){
   // and a stripped-out racer on top of that: a roll hoop, a filler cap, a towing eye, a number
   B(0,cy-length*.5-.04,top+cab+.1,.1,.12,.34,CARBON)
   for(const j of [-1,1])B(j*w*.28,cy-length*.5-.04,top+cab+.1,.1,.12,.3,CARBON)
   B(0,cy-length*.5-.04,top+cab+.42,glassW*.66,.12,.08,CARBON)
   if(detail){
    B(w*.28,-l*.3,top+.03,.16,.16,.08,CHROME)                         // the quick-fill cap on the deck
    if(showNose)B(0,l*.5+.2,base+.14,.1,.14,.08,CHROME)               // the towing eye
    for(const j of flanks)B(j*w*.62,l*.28,top+.12,.22,.08,.14,CARBON) // mirrors out on stalks
    m.text(String(1+(a.id*7)%44),0,l*.3,top+.04,.55,INK,w*.5,true)    // its race number on the bonnet
   }
  }
 }else if(kind==='muscle'){
  // A LONG BONNET WITH A SCOOP ON IT, quad lamps, side pipes, a lip on the boot
  B(0,l*.3,top+.02,w*.42,l*.2,.13,CARBON)                             // the bonnet scoop
  B(0,l*.3,top+.14,w*.3,l*.1,.05,INK)                                 // its mouth
  B(0,l*.26,top+.005,w*.76,l*.3,.02,CARBON)                           // the matte panel either side of it
  B(0,-l*.42,top+.03,w*.9,.2,.09,col)                                 // the lip on the boot lid
  for(const j of flanks){
   B(j*w*.5,cy-.1,base-.04,.13,l*.42,.14,CHROME)                      // the side pipe along the sill
   B(j*w*.47,-l*.28,top-.05,.13,l*.22,.22,col)                        // the wide rear haunch
  }
  if(showTail)for(const j of [-1,1])for(const k of [0,1])
   B(j*(w*.19+k*w*.15),-l*.5-.05,base+.4,w*.12,.07,.16,BRAKE)         // four round-ish tail lamps
 }else if(kind==='sedan'||kind==='viscount'){
  // THREE BOXES: bonnet, cabin, boot - and a chrome line all round the glass
  B(0,l*.3,top+.005,w*.84,l*.32,.03,col)                              // the bonnet panel
  B(0,-l*.33,top+.005,w*.84,l*.28,.07,col)                            // the boot deck
  B(0,-l*.47,top+.01,w*.82,.06,.06,INK)                               // the boot's shut line
  for(const j of flanks){
   B(j*w*.47,cy,top+cab-.03,.09,length*.94,.06,CHROME)                // the chrome round the glass
   if(kind==='viscount'){
    B(j*w*.5,cy,base+.5,.06,l*.8,.07,CHROME)                          // the full-length chrome spear
    B(j*w*.49,-l*.32,base+.1,.08,l*.26,.42,col)                       // the skirt over the rear wheel
   }
  }
  if(kind==='viscount'){
   B(0,cy,top+cab+.14,glassW*.86,length*.94,.05,VINYL)                // the vinyl roof
   if(showNose){
    B(0,l*.46,base+.52,w*.46,.12,.42,CHROME)                          // the upright grille shell
    if(detail)B(0,l*.44,top+.03,.1,.14,.14,CHROME)                    // the ornament on the bonnet
   }
  }
 }else if(kind==='mini'){
  // TWO BOXES AND ALMOST ALL OF IT CABIN: a steep hatch, a lip over it, a wiper, plastic bumpers
  B(0,cy-length*.5-.05,top,w*.88,.12,cab*.86,col)                     // the tailgate
  B(0,cy-length*.5-.02,top+cab+.1,w*.86,.18,.08,col)                  // the spoiler lip over it
  if(detail&&showTail)B(w*.14,cy-length*.5-.1,top+cab*.3,.05,.06,.3,INK)   // the rear wiper
  for(const j of flanks){
   B(j*w*.5,cy,top-.02,.07,length*.98,.07,INK)                        // the black wrap along the glass
   B(j*w*.5,l*.4,base+.1,.1,l*.16,.26,CLAD)                           // the grey bumper corners
   B(j*w*.5,-l*.4,base+.1,.1,l*.16,.26,CLAD)
  }
 }else if(kind==='suv'){
  // ROOF RAILS YOU COULD STRAP A TENT TO, cladding all round, a skid plate at each end
  if(!ownRoof){
   for(const j of [-1,1])B(j*glassW*.42,cy,roofZ-.02,.1,length*.86,.14,INK)     // the roof rails
   for(const k of [-1,1])B(0,cy+k*length*.3,roofZ+.06,glassW*.86,.1,.07,CLAD)   // the crossbars
  }
  if(showNose)B(0,l*.5-.02,base-.1,w*.7,.14,.1,CLAD)                  // the front skid plate
  if(showTail)B(0,-l*.5+.02,base-.1,w*.7,.14,.1,CLAD)                 // and the rear one
  for(const j of flanks){
   B(j*w*.49,cy-length*.42,top+.02,.08,.3,cab*.9,GLASS)               // the rear quarter light
   B(j*w*.5,0,base+.06,.14,l*.5,.1,INK)                               // the side step
  }
 }else if(kind==='pickup'||kind==='truck'){
  for(const j of flanks){
   B(j*w*.5,0,base-.06,.14,l*.46,.12,INK)                             // the step bar under the door
   B(j*w*.44,-l*.284,top+.26,.1,l*.36,.1,CHROME)                      // the rail along the bed side
   B(j*w*.4,-l*.5+.08,base-.1,.26,.07,.3,RUBBER)                      // the mud flap
  }
  if(kind==='truck'){
   // and a monster truck on top of that: a bull bar, roof markers, a snorkel up the A pillar
   if(showNose){
    B(0,l*.5+.14,base+.1,w*.86,.12,.74,INK)
    for(const j of [-1,1])B(j*w*.3,l*.5+.14,base+.1,.1,.12,.84,INK)
   }
   for(let i=-2;i<=2;i++)B(i*.22,cy+length*.5-.04,top+cab+.14,.14,.12,.07,AMBER)
   B(w*.44,cy+length*.4,top,.16,.16,cab+.3,CLAD)
  }
 }else if(kind==='van'){
  // A PANEL VAN: a rack on the roof, a ladder up the back, two doors with a seam down the middle
  if(!ownRoof){
   for(const j of [-1,1])B(j*glassW*.44,cy,roofZ,.09,length*.9,.1,CLAD)       // the roof rack's rails
   for(let i=-1;i<=1;i++)B(0,cy+i*length*.3,roofZ+.05,glassW*.94,.1,.06,CLAD) // its crossbars
   B(0,cy+length*.3,roofZ+.11,.44,.44,.14,CLAD)                       // the roof vent
  }
  if(showTail&&!ownRoof){
   B(0,-l*.5-.06,base+.3,.1,.08,1.3,CLAD)                            // the ladder up the back
   for(let i=0;i<5;i++)B(0,-l*.5-.1,base+.4+i*.26,.4,.06,.05,CLAD)    // its rungs
   B(0,-l*.5+.02,base+.2,.07,.1,top+cab-base-.2,INK)                  // the seam between the rear doors
   for(const j of [-1,1])B(j*.18,-l*.5-.02,base+.6,.1,.05,.1,CHROME)  // their handles
  }
  for(const j of flanks){
   B(j*w*.5,cy+length*.1,base+.3,.06,.08,top+cab-base-.3,INK)         // the sliding door's shut line
   B(j*w*.495,cy-length*.2,base+.5,.07,l*.3,.06,INK)                  // the rubbing rail along the panel
  }
 }else if(kind==='buggy'){
  // NO BODYWORK TO SPEAK OF: a tube cage, the engine hanging out the back, a spare over it
  for(const j of [-1,1]){
   for(const k of [-1,1])B(j*w*.43,cy+k*length*.46,top,.1,.1,cab+.3,CARBON)   // the cage's uprights
   B(j*w*.43,cy,top+cab+.3,.1,length*.9,.1,CARBON)                    // its side rails
  }
  for(const k of [-1,1])B(0,cy+k*length*.46,top+cab+.3,w*.9,.1,.1,CARBON)     // its hoops
  B(0,-l*.36,top-.04,w*.6,.5,.34,INK)                                 // the engine behind the seats
  for(let i=-1;i<=1;i++)B(i*.2,-l*.36,top+.3,.12,.42,.12,CHROME)      // its rocker covers
  B(0,-l*.3,top+.44,.6,.12,.6,RUBBER)                                 // the spare wheel strapped above it
  B(0,l*.47,base+.24,w*.72,.12,.3,MARKER)                             // the lamp pod on the nose
  for(const j of [-1,1])B(j*w*.28,l*.5,base+.55,.2,.06,.14,LAMP)      // its two spots
  if(detail)B(w*.3,-l*.3,top+.8,.04,.04,.7,CARBON)                    // the whip aerial
 }else if(kind==='tanker'){
  // A CAB-OVER LORRY: the cab is a box at the very front with a visor over the windscreen
  B(0,cy+length*.5+.02,top+cab*.8,w*.92,.14,.2,col)                   // the sun visor
  if(showNose){
   B(0,l*.5+.06,base+.14,w*.94,.1,.9,INK)                             // the slab front under it
   if(detail)for(let i=-2;i<=2;i++)B(i*w*.16,l*.5+.1,base+.5,w*.1,.06,.4,CHROME)  // the grille's bars
  }
  for(const j of flanks)B(j*w*.56,cy+length*.4,top+.1,.1,.1,.4,INK)   // the long mirror arms
 }
}

// ===== THE CAR SHOP'S OWN CARS, AND THE CHAMPIONS ========================================================
// physics.js names them; each gets the touch that makes it worth buying. Their shapes are unchanged by
// the renovation - what changed is that their greys and whites now come out of the shared palette
// instead of each inventing its own, which is where six of the seventeen colours went. The handful of
// genuinely identifying hues are kept: the Aurora's and the Nova's neon, the Bolt's yellow, the Arrow's
// orange, the Badlands' sand and the Tidal's surfboard stripe.
function shopCar(m,B,a,S,o){
 const {l,car:w,cy,length,top,cab,base}=S
 const {col,flanks,detail,roofZ}=o
 const mod=a.model
 if(mod==='summit'||mod==='estate'||mod==='tidal'){
  for(const s of [-1,1])B(s*w*.31,cy,roofZ,.09,length*.8,.13,INK)
  if(mod==='tidal'){
   B(0,cy,roofZ+.14,.68,3.74,.14,LAMP)                                // the surfboard
   B(0,cy,roofZ+.29,.14,3.55,.025,'#ee5e36')                          // its stripe
   for(const s of flanks)B(s*w*.51,0,top-.29,.05,l*.93,.17,LAMP)      // the awning rail
  }else if(mod==='estate')B(0,cy,roofZ+.14,w*.56,2.35,.32,LAMP)       // the roof box
  else for(let j=-2;j<=2;j++)B(j*.34,cy+1.28,roofZ+.12,.27,.18,.24,MARKER)   // the Summit's light bar
 }
 if(mod==='finch'){
  B(0,cy,roofZ,.85,length,.055,LAMP)
  for(let i=-1;i<=1;i++)B(i*.37,l*.5,base+.34,.3,.16,.28,LAMP)
  for(const s of flanks)B(s*w*.51,0,base+.14,.07,l*.73,.17,INK)
  B(0,cy-length*.51,roofZ,w*.89,.32,.09,INK)
 }
 if(mod==='dune'){
  for(const s of [-1,1]){
   B(s*w*.35,-.84,top,.1,1.8,.12,INK);B(s*w*.35,-.23,top,.12,.16,cab+.24,INK)
   B(s*w*.51,0,base,.12,l*.52,.16,CLAD)
   B(s*.49,-1.37,top+.07,.88,.88,.27,INK);B(s*.49,-1.37,top+.34,.46,.46,.05,CHROME)
  }
  B(0,cy,roofZ,1.88,.19,.21,INK)
  for(let i=-3;i<=3;i++)B(i*.25,cy+.1,roofZ+.04,.2,.06,.13,MARKER)
 }
 if(mod==='pulse'){
  for(const s of [-1,1]){
   B(s*.56,-1.88,top,.11,.18,.49,INK);B(s*.36,1.52,top,.19,.89,.07,CARBON)
   B(s*w*.49,0,base+.1,.11,l*.89,.13,MARKER)
  }
  B(0,-1.88,top+.47,w*1.04,.29,.09,CARBON)
 }
 if(mod==='kite'){
  B(0,cy,roofZ,w*.83,length*.95,.065,LAMP)
  B(0,-l*.36,roofZ,w*.94,.3,.11,INK)
  for(const s of [-1,1])B(s*.66,1.4,top,.22,.48,.11,INK)
 }
 if(mod==='badlands'){
  B(0,cy,roofZ,w*.85,.41,.17,INK)
  for(let k=-3;k<=3;k++)B(k*.26,cy+.15,roofZ+.15,.19,.2,.18,MARKER)
  for(const s of [-1,1]){
   B(s*.95,-.8,top,.14,1.5,.51,INK)
   B(s*.5,-1.52,top,.85,.86,.26,INK);B(s*.5,-1.52,top+.26,.49,.49,.06,MARKER)
  }
 }
 if(mod==='sable'){
  B(0,cy,roofZ,w*.79,length*.98,.05,VINYL)
  for(const s of [-1,1]){
   B(s*w*.51,0,top-.13,.08,l*.94,.055,CHROME)
   B(s*w*.44,-l*.39,top,.13,.91,.19,col)
   B(s*.64,-l*.5,base-.1,.29,.2,.16,CHROME)
  }
  B(0,l*.34,top,.65,.71,.15,INK)
 }
 if(mod==='arrow'){
  for(const s of [-1,1]){
   B(s*.67,-l*.408,top,.08,.23,.54,INK)
   B(s*w*.52,-l*.41,top+.43,.07,.52,.28,'#ff6735')
   B(s*w*.49,0,base,.18,2.95,.23,INK)
  }
  B(0,-l*.41,top+.54,w*1.07,.42,.09,INK)
  B(0,cy,roofZ,.38,length,.06,LAMP);B(0,l*.37,top,.38,.95,.05,LAMP)
  B(0,l*.49,base-.09,w*1.06,.39,.1,INK)
 }
 if(mod==='rocket'){
  B(0,l*.34,top,.77,.93,.44,CHROME)                                   // the blower through the bonnet
  for(const s of [-1,1])B(s*.21,l*.44,top+.18,.3,.12,.18,INK)
 }
 if(mod==='nova'||mod==='bolt'){
  const hue=mod==='nova'?'#60fef2':'#ffdd36'
  for(const s of [-1,1]){
   B(s*w*.37,-l*.43,top,.12,.23,.5,INK)
   B(s*w*.51,0,base+.1,.06,l*.81,.13,hue)
  }
  B(0,-l*.43,top+.46,w*1.03,.34,.105,hue)
  B(0,cy,roofZ,.33,length,.06,hue)
 }
 if(mod==='wrecker'){
  B(0,cy,top+cab+.14,1.68,.34,.21,MARKER)                             // the beacon bar
  for(const d of [-1,1])B(.65*d,-1.48,top,.18,.23,1.12,CLAD)          // the crane's legs
  B(0,-1.48,top+1,1.51,.22,.16,CLAD)
  B(0,-1.94,top+.39,.25,1.47,.24,MARKER)                              // the boom
 }
 if(mod==='cometGT'&&!a.trim?.livery)for(const d of [-1,1])B(.32*d,l*.34,top,.21,l*.29,.04,CARBON)
 if(mod==='viper'&&a.hp>30){
  B(0,-l*.47,top+.24,w*1.06,.32,.07,INK)
  for(const j of [-1,1])B(j*w*.36,-l*.47,top-.06,.1,.12,.32,INK)
  for(const j of flanks)B(j*w*.5,l*.04,base+.36,.04,l*.24,.13,CARBON)
 }
 if(mod==='thunder'&&!a.trim?.livery){
  B(0,l*.27,top,w*.3,l*.2,.17,INK);B(0,l*.27,top+.13,w*.22,.06,.06,CHROME)
  for(const j of [-1,1]){
   B(j*.21,l*.3,top+.005,.17,l*.38,.02,LAMP)
   B(j*.21,cy,top+cab+.135,.17,length*.98,.02,LAMP)
   B(j*.21,-l*.36,top+.005,.17,l*.26,.02,LAMP)
  }
 }
 if(mod==='hopper'){
  B(0,l*.47,base+.24,w*.72,.12,.3,MARKER)
  for(const j of [-1,1])B(j*w*.28,l*.5,base+.55,.2,.06,.14,LAMP)
 }
 if(mod==='aurora'){
  for(const j of [-1,1]){
   B(j*w*.506,0,base+.22,.04,l*.84,.095,'#46ffe4')
   B(j*w*.32,-l*.41,top+.17,.09,.17,.46,CARBON)
   B(j*.31,cy,top+cab+.14,.15,length*.94,.03,'#46ffe4')
  }
  B(0,-l*.41,top+.42,w*1.06,.32,.11,CARBON)
  B(0,-l*.445,top+.43,w*1.06,.035,.065,'#46ffe4')
 }
 if(mod==='phantom'){
  for(const j of flanks)B(j*w*.505,0,base+.3,.035,l*.82,.06,LAMP)
  B(0,l*.5,base+.22,w*.62,.06,.2,LAMP)
  B(0,cy,top+cab+.14,w*.18,length*.9,.02,LAMP)
 }
 if(mod==='lynx'){
  for(const j of [-1,1]){
   B(j*w*.5,-.2,base+.25,.06,l*.72,.17,CARBON)
   B(j*.34,l*.5,top-.12,.52,.17,.34,MARKER)
   B(j*.68,cy,top+cab+.19,.09,length,.13,INK)
  }
 }
 if(mod==='marlin'){
  for(const j of [-1,1]){
   B(j*w*.51,0,base+.27,.065,l*.94,.08,CHROME)
   B(j*w*.43,-l*.42,top,.17,.7,.32,col)
  }
  B(0,l*.31,top,.74,.88,.16,INK)
 }
 if(mod==='taxi'){
  B(0,cy,top+cab+.13,1.05,.42,.35,LAMP)                               // the roof sign
  for(let n=-3;n<=3;n++)B(n*.13,cy-.22,top+cab+.19,.115,.03,.15,n%2?INK:LAMP)   // the chequer along it
 }
 if(mod==='bus'){
  for(const d of flanks){
   B(d*w*.508,0,base+.35,.06,l*.95,.22,LAMP)                          // the livery band
   for(let i=-2;i<=2;i++)B(d*w*.5,i*1.2,top+.14,.056,1.05,.91,GLASS)  // the passenger windows
  }
  B(0,0,top+cab+.12,1.65,3,.23,CHROME)                                // the air-conditioning pod
  B(0,l*.46,top+.77,1.9,.09,.4,INK)                                   // the destination blind
  B(0,l*.47,top+.86,1.25,.09,.17,AMBER)
 }
}

// ===== THE GARAGE'S BOLT-ONS (physics.js trim) =============================================================
function trimKit(m,B,a,S,o){
 const {l,car:w,cy,length,top,cab,base}=S
 const {col,tall}=o
 const {livery,wing,pipe,kit}=a.trim,z=top+cab+.19
 for(const j of [-1,1]){
  if(livery>=2){
   const accent=livery===3?INK:livery===4?(j<0?BRAKE:AMBER):LAMP
   if(livery===5){
    for(let i=0;i<8;i++)B(j*.14,cy+length*((i+.5)/8-.5),z,.28,length/8,.024,(i+(j>0?1:0))%2?LAMP:INK)
   }else{
    B(j*.23,cy,z,.27,length*.98,.021,accent)
    if(!tall)B(j*.23,l*.384,top+.047,.27,l*.22,.023,accent)
   }
   B(j*w*.506,0,base+.26,.045,l*.73,.109,accent)
  }
  if(kit){
   B(j*w*.504,0,base-.05,.16,l*.58,.22,kit===2?INK:col)
   B(0,j*l*.495,base-.05,w*1.045,.24,.095,INK)
  }
  if(wing&&a.hp>30){
   const high=(tall?z:top)+.42+wing*.19
   B(j*w*.32,-l*.43,(tall?z:top),.095,.16,.46+wing*.19,INK)
   B(j*w*.5,-l*.43,high-.06,.09,.48,.26,col)
   if(j===1)B(0,-l*.43,high,w*1.06,.4,.12,wing===2?INK:col)
  }
  if(!a.lostBumper)for(let k=0;k<pipe;k++){
   const x=j*(w*.31-k*.23)
   B(x,-l*.504,base-.08,.21,.49,.2,CHROME)
   B(x,-l*.504-.25,base-.045,.15,.02,.13,INK)
  }
 }
}
