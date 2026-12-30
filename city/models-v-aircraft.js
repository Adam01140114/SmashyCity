// Aircraft - RANK 1 in the renovation order (city/catalogue.js, category "vehicles").
//
// What this file is responsible for:
// heli plane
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
// ------------------------------------------------------------------------------------------------
// THE FOUR THINGS THAT GOVERN THESE TWO MODELS, every one of which cost a reading of another file to
// find out. Read them before you move a box.
//
// 1. AN AIRCRAFT IS SEEN FROM BELOW. A police helicopter cruises at 14 m over your head (city/air.js)
//    and a plane is higher still. The underside is the surface the player actually looks at, and it
//    used to be a flat slab of paint 2.4 m by 3.8 m. So most of the new boxes here are BELOW z=.6: a
//    pale belly pan with a keel strake down it, chin windows, the searchlight turret, the skid
//    cross-tubes and their shoes, the weapon pylons, the cargo hook, the ventral aerial and the tail
//    skid. On the plane the same money went on the wing: its underside is pale, ribbed, and carries
//    flaps, ailerons, pods, pylons and the wheel spats hanging off the gear.
//
// 2. THREE ANCHOR POINTS BELONG TO city/third.js AND CANNOT MOVE. In the 3D view the body is built
//    ONCE per look (`carMesh`, keyed `model|paint|who|cop`) with `bare:true`, and the spinning parts
//    are third.js's own meshes hung onto it:
//      * the main rotor group sits at y=2.92 and is two crossed bars, 9.78 m across (`rotor()`)
//      * the propeller sits at (0, .97, l*.5+.08) and is 1.9 m across (`carMesh`)
//      * `spinRotor` turns it by `a.rotor ?? ((a.z>.2||a.v>.5)?t*32:0)` - the same expression used
//        here, so the 2D and the 3D blades agree.
//    So the mast top stays at ~2.9, the spinner stays at the nose at .97, and the two main blades
//    here are drawn at the SAME sizes and colours as third.js's rotor geometry. Change one without
//    the other and the helicopter grows a second rotor at a different height.
//
// 3. THE ROTOR AND THE PROPELLER TURN, and a vehicle mesh is rebuilt every frame, so motion is
//    allowed here (unlike a prop's chunk mesh - AUDIT.md). The main rotor turns with `m.pose`, which
//    is a YAW, and a yaw is all it can do. A TAIL rotor turns about a HORIZONTAL axis, which pose()
//    cannot express, so it is drawn the way the propeller always has been: one bar whose height is
//    |cos(spin)| and one whose length is |sin(spin)|, which reads as a disc of blades going round.
//
// 4. YOU CAN SHOOT THEM DOWN and the game sizes an aircraft as a target by its LENGTH (`a.p.l*.55`
//    in city/walker.js - a plane's `w` is 1.9 m, which is the fuselage and not the wingspan; there is
//    a long note about it in tools/shooting.mjs). So the DRAWN length of both aircraft is held to
//    what `autos` claims - 7 m for the helicopter, 7.4 m for the plane - and the wingspan stays
//    9.8 m, which is also the width the airport's hangar door was built around
//    (city/models-industrial.js). Nothing here touches `a.p`.
import {ink,white,glass} from './models.js'
import {mix} from './region.js'
import {wreckOf} from './wreck.js'

export function aircraftVehicle(m,a,t,detail){
 const cls=a.p&&a.p.cls
 if(cls==='heli'){heliBody(m,a,t,detail);return true}
 if(cls==='plane'){planeBody(m,a,t,detail);return true}
 return false
}

// THE HELICOPTER - 'Buzzard' (city/physics.js autos.heli: 2.4 x 7 x 2.2), the police's air unit
// (city/air.js) and yours off a skyscraper roof (city/inside.js).
//
// Before: 15 boxes, 9 colours - a shell, a glass block, a white roof, a boom, a fin, two skids with
// four legs, and a thin bar where a tail rotor should be. After: 90 boxes on a police machine, 84 on
// an unmarked one, 9 colours either way (79 and 8 at low detail).
//
// THE PALETTE DID NOT GROW while the boxes went up five and a half times, and that is the point of
// rule 3 in RENOVATION.md: what makes a helicopter read as parts is not more paint, it is the shell
// being INTERRUPTED - a pale belly, a dark keel strake, a grey engine deck, a cream band round the
// boom. Counted by building the model and tallying what came out, not by reading the source.
//
// `heliBody` is exported because city/third.js builds the pursuit chopper (the one that hangs over
// you during a chase) by calling Model.heli() directly with `p:{}` - no class on it at all - so that
// call cannot come down the vehicle chain. models.js's Model.heli() is a one-line delegation to this
// function, the way Model.cash() delegates to cashModel: ONE implementation, two ways in. Which is
// also why nothing in here may read `a.p`.
export function heliBody(m,a,t,detail=true){
 m.pose(a.a,a.pitch,a.lean)
 const B=m.box.bind(m)
 const police=!!(a.cop||a.who==='police'||a.who==='air')
 const col=a.hp<=0?'#514854':police?'#26354d':(a.paint||'#3a6fd8')
 const pane='#588ba2',flash='#fe6045',blade='#33304a',hub='#343049',steel='#9096a3',green='#36c45e'
 // Not two alike: which side the exhaust and the boarding step are on, how long the aerial is, and
 // whether it carries a roof pannier - all off a hash of its id, never Math.random(), because the
 // mesh is rebuilt every frame and the paint must not flicker. In the 3D view the body is cached per
 // LOOK rather than per aircraft, so there this comes out as one fixed variant - deliberately: one
 // geometry serves every police helicopter in the city.
 const n=mix(0x5a1d,(a.id|0)*7+3,11)
 const ex=(n&1)?1:-1, aer=.42+(n>>>1&3)*.13, pannier=(n>>>4&3)===0
 // a beacon that actually flashes, and goes to the paint when it is dark so the palette cannot grow
 const beacon=police&&a.hp>0&&Math.sin(t*7)>0?flash:ink

 // ---- THE UNDERCARRIAGE. Two skid tubes with an upturned toe, four struts that lean inboard (two
 // boxes each, because a cubey diagonal is a staircase), the lateral cross-tubes that tie them
 // together under the belly, and the wear shoes under the heels. All of it is what you see from the
 // street while it is overhead.
 for(const j of [-1,1]){
  B(j*.92,-.12,0,.13,3.46,.11,ink)                        // skid tube
  B(j*.92,1.72,.08,.13,.44,.1,ink)                        // the toe, turned up
  if(detail)B(j*.92,-1.52,.005,.17,.52,.075,steel)        // wear shoe
  for(const k of [-1,1]){
   B(j*.9,k*1.06,.07,.12,.14,.2,ink)                      // strut, lower half
   B(j*.78,k*1.06,.25,.12,.14,.2,ink)                     // strut, upper half - it leans inboard
   if(detail)B(j*.84,k*1.06,.43,.17,.18,.11,steel)        // the knee fairing into the belly
  }
 }
 B(0,1.06,.14,1.72,.15,.12,ink)                           // forward cross-tube
 B(0,-1.06,.14,1.72,.15,.12,ink)                          // aft cross-tube
 B(-ex*1.04,.3,.38,.3,.52,.08,steel)                      // the boarding step, one side only

 // ---- THE BELLY. A pale pan is what reads against the sky; a dark keel strake down the middle of it
 // is what stops the pan reading as a slab. Then the things that hang off a police machine: the
 // searchlight, the landing light, the cargo hook and the blade aerial.
 B(0,-.06,.34,2.12,3.52,.18,white)                        // belly pan
 B(0,-.06,.29,.24,3.24,.07,ink)                           // keel strake
 for(const j of [-1,1])B(j*.54,1.62,.38,.66,.52,.16,pane) // chin windows, one each side of the keel
 B(-.38,1.42,.2,.15,.15,.16,ink)                          // the searchlight yoke...
 B(-.38,1.42,.02,.5,.5,.3,steel)                          // ...its housing, slung off to port
 B(-.38,1.63,.08,.3,.14,.2,white)                         // ...and its lens, looking forward and down
 B(.46,1.9,.36,.26,.14,.16,white)                         // landing light, proud of the chin
 B(0,-.18,.23,.15,.15,.12,ink)                            // cargo hook
 B(.3,-1.26,.22,.06,aer+.1,.14,ink)                       // ventral blade aerial
 B(0,-.86,.25,.22,.22,.1,beacon)                          // the lower anti-collision beacon
 // and the panelling across the pan, so the belly is not two big plain rectangles when you are
 // standing under it - which is exactly what it looked like the first time I photographed it
 for(const y of [.62,-.58])B(0,y,.3,2.06,.13,.08,ink)     // lateral stringers
 B(.56,-1.5,.31,.56,.5,.08,steel)                         // the inspection hatch, off to starboard

 // ---- THE WEAPON PYLONS. city/air.js fires its missiles from a.p.w*.42 off the centre line and
 // 1.9 m forward, alternating sides - so the pods go exactly there, and the launch and the thing it
 // comes out of are in the same place. An unmarked machine carries the same pods as cargo panniers.
 for(const j of [-1,1]){
  B(j*1.04,1.0,.62,.24,.5,.2,steel)                       // pylon
  B(j*1.12,1.0,.38,.34,1.3,.3,steel)                      // pod
  B(j*1.12,1.72,.4,.26,.22,.24,police?flash:ink)          // nose cap (a strap, on an unmarked one)
 }

 // ---- THE CABIN: 1.72 m floor to roof, and a door 1.68 m tall by 1.5 m wide. The player is 1.7 m
 // (city/walker.js, and tools/scale.mjs reads that number back out of it) and has to get in, and a
 // crew has to be able to sit in it.
 //
 // EVERY PANE OF THE GLASSHOUSE STANDS PROUD OF THE SHELL, and that is not a style choice. The 3D
 // view is real geometry with a depth buffer, so a box wholly inside the hull is invisible there; the
 // 2D view is a canvas painter with no depth at all, so the same box is painted straight OVER the
 // hull. Either way it earns nothing. A sweep for boxes enclosed by a bigger one found six of them in
 // the first draft of this model, the whole upper windscreen among them.
 B(0,-.06,.5,2.3,3.6,1.72,col)                            // cabin shell: its front face is at y=1.74
 B(0,2.12,.5,1.34,.36,.6,col)                             // the nose, narrower than the cabin
 B(0,1.88,.62,1.96,.5,.82,pane)                           // windscreen, lower pane
 B(0,1.72,1.44,1.9,.46,.64,pane)                          // windscreen, upper pane, raked back
 B(0,1.9,.62,.11,.52,.82,col)                             // the post between the two panes
 B(0,1.36,2.2,1.12,.52,.14,pane)                          // overhead window, up through the roof line
 B(-1.17,-.12,.54,.06,1.5,1.66,col)                       // port door skin, proud of the shell
 B(-1.21,.06,1.2,.05,1.0,.62,pane)                        // its window
 if(detail)B(-1.22,-.66,1.06,.07,.24,.09,steel)           // and its handle
 for(const j of [-1,1]){
  B(j*1.19,-.12,2.2,.08,1.56,.07,ink)                     // door frame, head...
  B(j*1.19,-.12,.5,.08,1.56,.06,ink)                      // ...and sill
 }
 B(0,-.9,2.22,2.04,2.76,.14,white)                        // roof cap, clear of the overhead window
 if(pannier)B(.2,-1.1,2.36,.9,.8,.22,steel)               // a roof pannier on some of them

 // ---- THE OPEN STARBOARD DOOR, AND THE OBSERVER IN IT. A police helicopter in this game carries a
 // crew - air.js flies it and shoots at you - and the only way to SHOW a crew is to put one where it
 // can be seen: a figure seated behind the glass is invisible in 3D and painted over the hull in 2D,
 // which is why the first draft's two seated crew came out of this model again. So the starboard door
 // is slid aft on its rail and the observer leans out of the opening - which is both the real shape of
 // a police air unit and a set of boxes you can actually see. Flight suit in ink, helmet in cream,
 // visor in the glass blue: no new colours. An unmarked machine keeps both doors shut.
 B(1.17,police?-1.3:-.12,.54,.07,police?.86:1.5,1.66,col) // the door: slid aft on a police one
 if(police){
  B(1.2,.46,.5,.06,.12,1.72,steel)                        // the forward edge of the opening
  B(1.24,.2,.56,.46,.5,.8,steel)                          // the observer, leaning out of it
  B(1.24,.26,1.36,.38,.36,.34,white)                      // his helmet
  B(1.4,.26,1.42,.14,.3,.16,pane)                         // his visor, out past the helmet's cheek
  B(1.2,.62,.44,.4,.3,.14,ink)                            // his boots, out on the step
  // (his flight suit is the grey, not ink: against navy paint an ink figure is a silhouette you
  //  cannot see, which is what the first photograph of him showed)
  B(1.1,.06,2.02,.3,.32,.2,steel)                         // the winch over the door
 }else B(1.21,.06,1.2,.05,1.0,.62,pane)                   // (or, shut, its window)

 // ---- THE ENGINE DECK behind the mast: the housing, its intake, the gearbox the mast comes out of,
 // and the exhaust out of one side of it.
 B(0,-1.0,2.22,1.52,1.5,.3,hub)                           // engine housing
 B(0,-.34,2.3,.92,.42,.22,steel)                          // intake
 B(0,.12,2.3,.82,.92,.26,hub)                             // gearbox
 B(ex*.56,-1.64,2.12,.4,.52,.3,steel)                     // exhaust shroud
 B(ex*.56,-1.96,2.14,.3,.3,.22,ink)                       // exhaust pipe
 B(0,.06,2.4,.27,.27,.5,hub)                              // the mast

 // ---- THE TAIL BOOM, drawn below the rotor so the blades pass over it. Its underside gets the
 // drive cover and a cream band, because from the street the boom is a long thin shape and the band
 // is what tells you how long it is.
 B(0,-3.12,1.16,.42,2.84,.5,col)                          // boom
 B(0,-3.12,1.08,.3,2.62,.09,ink)                          // the drive cover along its underside
 B(0,-3.0,1.66,.22,2.4,.12,hub)                           // the drive shaft along its spine
 B(0,-4.0,1.15,.45,.3,.52,white)                          // the band round it
 B(0,-3.76,1.28,2.3,.56,.11,col)                          // horizontal stabiliser
 for(const j of [-1,1]){
  B(j*1.1,-3.76,1.28,.14,.52,.42,flash)                   // its endplate fins
  if(detail)B(j*.56,-3.76,1.22,.14,.52,.06,ink)           // and the ribs under it
 }
 B(0,-4.62,1.1,.26,.82,1.3,col)                           // fin
 B(0,-4.66,1.96,.3,.72,.44,flash)                         // the flash on the fin
 B(0,-4.48,.88,.13,.52,.3,ink)                            // tail skid

 // ---- THE TAIL ROTOR, on the starboard side of the fin, turning about a horizontal axis: note 3 at
 // the top of this file says why it is two scaled bars rather than something posed.
 const spin=a.rotor??((a.z>.2||a.v>.5)?t*32:0)
 const tc=Math.abs(Math.cos(spin*2.9)),ts=Math.abs(Math.sin(spin*2.9))
 B(.15,-4.6,1.3,.15,.52,.62,col)                          // the pylon fairing it hangs off
 B(.18,-4.6,1.46,.17,.32,.3,steel)                        // tail gearbox
 B(.3,-4.6,1.5,.2,.24,.22,hub)                            // tail rotor hub
 B(.36,-4.6,1.59-tc*.72,.07,.11,tc*1.44+.09,blade)        // the blades: the up-and-down pair...
 B(.36,-4.6,1.55,.07,ts*1.44+.09,.11,blade)               // ...and the fore-and-aft pair

 // ---- NAVIGATION LIGHTS: red to port, green to starboard, as on anything that flies.
 if(detail){B(-1.2,1.3,1.9,.15,.16,.13,flash);B(1.2,1.3,1.9,.15,.16,.13,green)}
 if(police)B(0,-1.52,2.52,.24,.24,.13,beacon)             // the upper beacon, on top of the engine deck

 // ---- THE MAIN ROTOR: two crossed bars - four arms - at exactly the sizes and colours third.js's
 // own rotor geometry uses, so the 3D machine and the 2D one are the same helicopter. The 3D view
 // builds the body WITHOUT them (a.bare) and turns its own.
 //
 // A BURNT-OUT HULK HAS NO BLADES. They are the one part of this model that city/wreck.js must not
 // be left to fold and char, because a 9.78 m rotor turning over a wreck in the street reads as a
 // helicopter that is still running whatever colour it is. wreckOf() rather than `a.hp<=0`, so that
 // a machine that has been shot down and is still spinning its way to the ground keeps them - which
 // is the whole of how a fall reads as a fall (city/air.js fall()). city/third.js makes the same
 // call for the rotor IT hangs on the body.
 if(!a.bare&&!wreckOf(a)){
  m.pose(a.a+spin,a.pitch,a.lean)
  B(0,0,2.89,9.78,.288,.054,blade)
  B(0,0,2.9,.274,9.78,.053,hub)
  m.pose(a.a,a.pitch,a.lean)
 }
}

// THE PLANE - 'Skylark' (city/physics.js autos.plane: 1.9 x 7.4 x 1.5), parked on the airfield apron
// (city/airport.js) and on the dry lake bed (city/models-rail.js), and the thing you take off in. A
// taildragger bush plane: two mains forward in spats, a tailwheel, a 9.8 m wing and one engine.
//
// Before: 16 boxes, 6 colours - a fuselage, a nose, a canopy, one slab of wing with two red tips, a
// tailplane, a fin, three legs and three wheels. After: 88 boxes, 9 colours (72 and 9 at low detail),
// counted by building it and tallying what came out.
export function planeBody(m,a,t,detail=true){
 m.pose(a.a,a.pitch,a.lean*.4)
 const B=m.box.bind(m)
 const l=(a.p&&a.p.l)||7.4
 const col=a.hp<=0?'#514854':(a.paint||'#f2c94a')
 const red='#e8473d',pale='#dfe6ec',steel='#9096a3',tyre='#242335',green='#36c45e'
 // Not two alike: which side the exhaust stack comes out of, and whether it carries the belly cargo
 // pod a bush plane usually does. A hash of the id, never Math.random() - see the note on the
 // helicopter's.
 const n=mix(0x71af,(a.id|0)*5+1,19)
 const ex=(n&1)?1:-1, pod=(n>>>1&3)!==0

 // ---- THE GEAR. Two mains on legs that splay outward (two boxes each: a cubey diagonal is a
 // staircase), in spats, braced back to the belly, and a tailwheel on a spring. The spats and the
 // bracing are a good part of what there is to look at from underneath.
 for(const j of [-1,1]){
  B(j*.82,.6,.3,.14,.17,.32,ink)                          // leg, upper half
  B(j*1.02,.6,.06,.13,.16,.3,ink)                         // leg, lower half, further out
  B(j*.86,.6,.2,.36,.15,.1,steel)                         // axle, out where it can be seen
  B(j*1.1,.6,0,.19,.46,.46,tyre)                          // tyre
  if(detail)B(j*1.2,.6,.12,.06,.24,.24,pale)              // hubcap
  B(j*1.1,.62,.2,.32,.68,.5,white)                        // the spat over the wheel
  B(j*.5,.6,.46,.1,.13,.13,steel)                         // bracing strut, inboard...
  B(j*.74,.6,.38,.1,.13,.13,steel)                        // ...and outboard
 }
 B(0,-3.08,.2,.13,.32,.3,ink)                             // tailwheel leg
 B(0,-3.18,0,.14,.28,.26,tyre)                            // tailwheel
 B(0,-2.82,.34,.1,.62,.07,steel)                          // the tail spring

 // ---- THE FUSELAGE: a pale keel under it - the strip you see from the ground - the painted body
 // over that, a turtledeck behind the cabin, and a cheat line down each side.
 B(0,-.12,.42,.9,5.9,.22,pale)                            // belly keel
 if(pod)B(0,-.7,.2,.68,1.9,.24,pale)                      // the cargo pod a bush plane carries
 B(0,0,.6,1.08,6.3,.95,col)                               // fuselage
 B(0,-1.62,1.5,.86,3.1,.34,col)                           // turtledeck
 for(const j of [-1,1])B(j*.56,-.2,1.0,.05,5.5,.16,red)   // cheat line
 B(0,-1.2,.3,.07,.52,.14,ink)                             // belly aerial
 if(detail)B(0,-.92,1.84,.08,.08,.3,ink)                  // aerial mast

 // ---- THE ENGINE at the nose: a cowl, its cooling gills, the spinner on its backplate, and the
 // exhaust stack out of one side. The spinner stays where it is: third.js hangs the 3D propeller at
 // (0, .97, l*.5+.08) and nothing here may move it.
 B(0,3.34,.62,1.0,.62,.92,white)                          // cowl
 B(0,3.2,.68,1.06,.16,.72,steel)                          // cooling gills, proud of the cowl's sides
 B(0,3.6,.84,.42,.18,.42,steel)                           // spinner backplate
 B(0,3.68,.8,.3,.2,.34,red)                               // spinner
 B(ex*.42,3.18,.56,.18,.52,.17,ink)                       // exhaust stack
 if(detail)B(.3,3.62,.9,.22,.13,.18,white)                // the landing light in the cowl

 // ---- THE COCKPIT: a windscreen in its frame, a roof, side windows, a door on the starboard side
 // with a frame, a handle and a step under it, and the baggage hatch behind it. There is NO pilot in
 // here, and that is deliberate: the cabin is an opaque shell, so a figure inside it is invisible in
 // the 3D view and painted over the fuselage in the 2D one. See the note on the helicopter's observer.
 B(0,2.0,1.45,.92,.44,.5,glass)                           // windscreen
 B(0,2.24,1.42,.94,.1,.52,col)                            // its front frame
 B(0,2.0,1.45,.07,.46,.5,col)                             // and the post down the middle of it
 B(0,1.08,1.84,.84,1.84,.13,white)                        // cabin roof
 for(const j of [-1,1])B(j*.53,1.0,1.44,.06,1.5,.42,glass)// side windows
 B(.57,1.04,.62,.05,1.42,.86,col)                         // the door
 B(.58,1.04,1.48,.07,1.48,.06,ink)                        // its frame
 if(detail)B(.61,.44,.8,.06,.22,.08,steel)                // its handle, clear of the root fairing
 B(.52,.5,.46,.26,.42,.08,steel)                          // the step under it
 B(.56,-.66,.84,.05,.72,.5,col)                           // the baggage hatch behind it
 for(const j of [-1,1])B(j*.58,.2,.96,.16,1.8,.24,col)    // the wing root fairings

 // ---- THE WING, 9.8 m across, and the biggest surface in this game that is only ever seen from
 // underneath. Three panels a side rather than one slab, each a different chord so nothing is
 // uniform; a pale ribbed underside; flaps inboard and ailerons outboard; pods on pylons; the tips
 // and their lights.
 B(0,.2,1.0,2.4,1.72,.16,col)                             // centre section
 for(const j of [-1,1]){
  B(j*2.15,.2,1.0,1.92,1.6,.15,col)                       // inner panel
  B(j*3.98,.26,1.01,1.82,1.36,.13,col)                    // outer panel
  B(j*2.15,.3,.92,1.88,1.3,.08,pale)                      // the pale skin under the inner panel...
  B(j*3.98,.34,.93,1.78,1.1,.07,pale)                     // ...and under the outer one
  B(j*2.0,-.58,.97,1.8,.42,.12,white)                     // flap
  B(j*3.98,-.52,.98,1.72,.42,.1,white)                    // aileron
  B(j*2.6,.1,.74,.44,1.5,.26,steel)                       // the pod under the wing...
  B(j*2.6,.12,.94,.17,.32,.1,ink)                         // ...on its pylon
  B(j*4.78,.26,.98,.22,1.3,.2,red)                        // wingtip
  if(detail){
   for(const k of [0,1,2])B(j*(1.42+k*1.12),.3,.89,.1,1.2,.06,ink)  // the ribs under it
   B(j*2.9,.94,1.02,.3,.15,.12,white)                     // the landing light in the leading edge
  }
 }
 // the tip lights sit INSIDE 4.9 m a side: 9.8 m is the wingspan city/models-industrial.js built the
 // airport hangar's door around, and a plane that no longer fits its hangar is a bug with no error.
 B(-4.78,1.0,1.0,.14,.24,.14,red)                         // port navigation light, ahead of the tip
 B(4.78,1.0,1.0,.14,.24,.14,green)                        // starboard navigation light

 // ---- THE TAIL: a tailplane with its elevators and the struts under it, a fin with a red rudder, a
 // dorsal fillet into the turtledeck, and the strobe on top of it.
 B(0,-2.9,.95,3.6,.96,.12,col)                            // tailplane
 B(0,-3.44,.96,3.42,.36,.1,white)                         // elevators
 for(const j of [-1,1]){
  B(j*.56,-3.0,.7,.09,.11,.26,steel)                      // tailplane strut, inboard...
  B(j*.96,-3.0,.84,.09,.11,.12,steel)                     // ...and outboard
  if(detail)B(j*1.12,-2.94,.88,.12,.86,.06,ink)           // the ribs under the tailplane
 }
 B(0,-2.5,1.78,.13,1.32,.3,col)                           // dorsal fillet
 B(0,-3.2,1.5,.15,1.1,1.0,col)                            // fin
 B(0,-3.66,1.5,.13,.42,.95,red)                           // rudder
 if(detail)B(0,-3.68,2.42,.13,.17,.14,white)              // the strobe on the fin

 // ---- THE PROPELLER, turning: the same two scaled bars third.js's propeller geometry uses, in the
 // same place and the same colour, so the 2D and the 3D aircraft are one aircraft. The 3D view builds
 // the body WITHOUT it (a.bare) and turns its own.
 const spin=a.prop??t*(a.v>.5?40:0),c=Math.abs(Math.cos(spin)),s2=Math.abs(Math.sin(spin))
 if(!a.bare&&!wreckOf(a)){     // (gone with the crash - see the note on the helicopter's rotor)
  B(0,l*.5+.08,1.02-c*.95,.16,.05,c*1.9+.1,tyre)
  B(0,l*.5+.08,.97,s2*1.9+.1,.05,.14,tyre)
 }
}
