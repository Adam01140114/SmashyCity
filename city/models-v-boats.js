// Boats and jet skis - RANK 1 in the renovation order (city/catalogue.js, category "vehicles").
//
// What this file is responsible for:
// boat copboat jetski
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
// ---------------------------------------------------------------------------------------------
// WHAT THE RENOVATION DID HERE, and the four things that constrained it.
//
// 1. THE PALETTE WAS THE PROBLEM, not the box count. The old boat drew 46 boxes in SIXTEEN colours
//    and the police boat 53 in EIGHTEEN - and it still read as one white lump from astern, because
//    nine of those sixteen were near-identical off-whites and pale greys (#f4f1ea #dfe6ec #e9eef2
//    #dedbdc #cbd2de #c0c6d2 #c6c3c5 ...), most of them hand-made with shade(). RENOVATION.md rule
//    3 says five to ten and says why: above ten it stops reading as one object. The whites are now
//    ONE white (`rail`), the hull one paint, and every colour left belongs to a part you can name.
//    Civilian boat 9 colours, police boat 10, jet ski 7 - counted by BUILDING them and recording
//    the `col` argument of every box drawn, not by reading the source.
//
// 2. HOW IT SITS IN THE WATER IS UNCHANGED, deliberately - another agent was rebuilding the water
//    (swimming, drowning, the underwater view) while this was written. z=0 is still the waterline:
//    the topsides still rise from 0 and the vee still hangs below it (-0.34, it was -0.32), and
//    third.js still lifts and tilts the whole model on the swell itself. Nothing here reads the sea.
//
// 3. PROPORTIONAL TO THE PLAYER (rule 5), who is 1.7 m. The cockpit sole is at 0.80 and the seat
//    squabs at 1.26 - a 0.46 m chair - so someone 1.7 m sitting at the helm has their eye at about
//    2.0 m and looks OVER the 1.69 m windscreen rather than through its frame. The radar arch was
//    the one thing that was plainly wrong: its beam was at 2.10, i.e. 1.3 m over the sole, so the
//    skipper would have walked into it. The beam is at 2.56 now, 1.76 m of head clearance. The
//    boat grew from 2.32 m tall to 2.78 at the radar dome, 3.19 at the tip of the aerial. Worth
//    knowing because boats go under the bridges, though only `a.z` decides that, never the model.
//    The jet ski is the same story: third.js stands its rider's feet at 0.55 above the hull
//    (`bike?.55`), so the footwell floor is 0.56 and the seat 0.36 m above that, which straddles.
//
// 4. THE 3D MESH IS CACHED PER LOOK, not per boat: third.js carMesh keys on
//    `model|paint|who|cop`. So a detail that varied with `a.id` would be baked from whichever boat
//    was built first and every other one would silently inherit it. Rule 4 (two of them are not
//    identical) is therefore answered off the PAINT - `look()` below hashes a.paint, which IS in
//    that key - and never off the id, the position or the clock.
//    BE HONEST ABOUT WHAT THAT BUYS TODAY: physics.js `car()` gives a parked vehicle `p.paint`, the
//    type's one default, so every moored Sea Ray in the world is the same cream and `look()` hands
//    them all the same answer. The hook is here and it is the only correct place to hang it from;
//    what would actually make two boats at one jetty differ is a paint picked when the boat is
//    SPAWNED (city/game.js parkTick), which is not this file.
const WHITE='#fffce9', GLASS='#2c5473', INK='#1b2840'

// A stable hash of the paint, which is part of third.js's geometry cache key, so two boats that
// differ here differ in 3D too. Masked with & and >>> throughout - never a bare >>, which on a
// value over 2^31 goes negative and hands back a colour that is then not drawn at all (AUDIT.md,
// "mix() hands back an UNSIGNED number, so never shift it with a bare >>").
function look(a){
 const s=String(a.paint||'')+'|'+a.model
 let n=2166136261
 for(let i=0;i<s.length;i++){n=(n^s.charCodeAt(i))>>>0;n=Math.imul(n,16777619)>>>0}
 n=(n^n>>>13)>>>0;n=Math.imul(n,2246822507)>>>0;return (n^n>>>16)>>>0
}

// ------------------------------------------------------------------ the Sea Ray and Harbor Patrol
// 3.2 x 8.6 m (the police boat 3.3 x 9). Seen from astern and above for as long as you drive it,
// and side-on from the beach the rest of the time - which is why the sheer line, the rubbing
// strake and the boot stripe all exist: they are what gives a white hull a shape from the side.
function cruiser(m,a,t){
 m.pose(a.a,a.pitch*.5+Math.sin(t*2.1+(a.id||0))*.025,a.lean*.6+Math.sin(t*1.7+(a.id||0))*.03)
 const B=m.box.bind(m),{w,l}=a.p,cop=a.model==='copboat',h=look(a)
 // NINE colours, TEN on the police boat. Each one is a part of the boat you can name.
 const col=a.hp<=0?'#514854':a.paint   // 1 the topsides and the outboard cowl: her paint
 const boot='#1f6fb0'                  // 2 antifouling, boot stripe, rubbing strake, the blue lens
 const teak='#c9a978'                  // 3 the decks: side decks, cockpit sole, swim platform
 const rail='#dfe6ec'                  // 4 gloss white: coachroof, guard rails, cleats, the arch
 const seat='#3b4654'                  // 5 the upholstery and the helm console
 const gold='#e8b93a'                  // 6 (police only) the stripe along her side
 const red='#e8473d'                   // 7 the port light, the life ring, the beacon
 const green='#36c45e'                 // 8 the starboard light
 //  9 GLASS - the windscreen and the portholes;  10 INK - the wheel, the outboard leg, the aerial
 const side=h&1?1:-1                   // which side her fenders hang over, and her life ring on

 // THE HULL, in four steps forward so the bow narrows to a stem instead of ending in a flat wall.
 // The tops are all level at 0.80: that straight line along the top is the sheer, and it is what
 // the eye reads as "boat" from the beach.
 B(0,-l*.12,0,w*.94,l*.68,.80,col)            // the topsides, midships
 B(0,l*.27,.07,w*.80,l*.22,.73,col)           // the topsides, forward
 B(0,l*.40,.16,w*.54,l*.14,.64,col)           // the bow shoulder
 B(0,l*.49,.28,w*.26,l*.08,.52,col)           // the stem
 B(0,-l*.467,.30,w*.70,.12,.44,boot)          // the transom panel, standing proud of her stern

 // WHAT IS ACTUALLY IN THE SEA. z=0 is the waterline and that has not moved: the vee hangs below
 // it, the boot stripe sits on it, and third.js lifts the lot on the swell.
 B(0,-l*.10,-.34,w*.62,l*.72,.38,boot)        // the vee below the waterline
 B(0,l*.30,-.22,w*.34,l*.26,.30,boot)         // the forefoot, carrying the vee to the stem
 B(0,-l*.10,-.40,w*.14,l*.74,.10,INK)         // the keel
 for(const j of [-1,1]){
  B(j*w*.47,-l*.10,.02,.06,l*.70,.09,rail)    // the boot stripe, white on the waterline
  B(j*w*.475,-l*.10,.52,.08,l*.70,.15,boot)   // the rubbing strake along her side
  B(j*w*.405,l*.30,.56,.08,l*.18,.13,boot)    // the strake carried round the bow shoulder
 }
 B(0,l*.49,.52,w*.30,l*.05,.22,rail)          // the stem band, wrapped round the stem

 // THE DECKS. Teak, because a white deck on a white hull is one shape; this is what separates the
 // cockpit you stand in from the topsides you stand behind.
 // EVERY DECK IS AT 0.80 AND 0.06 THICK, so its top is 0.86 and the sheer at 0.80 runs under all of
 // it unbroken. The first draft had the foredeck at 0.88 and the side decks at 0.86, which from the
 // beach is a 60 mm slot of daylight between the hull and the deck down the whole length of her.
 B(0,-l*.30,.80,w*.86,l*.30,.06,teak)         // the aft deck
 B(0,-l*.02,.80,w*.86,l*.26,.06,teak)         // the cockpit sole, out to the coaming either side
 B(0,l*.41,.80,w*.52,l*.12,.06,teak)          // the foredeck
 B(0,l*.49,.80,w*.28,l*.08,.06,teak)          // the stemhead deck
 for(const j of [-1,1]){
  B(j*w*.34,l*.22,.80,w*.26,l*.30,.06,teak)   // the side decks, down either side of the cabin
  B(j*w*.44,-l*.14,.80,.10,l*.60,.40,rail)    // the cockpit coaming, up off the sheer
 }

 // THE CABIN: a trunk forward with portholes, the coachroof over it, and the windscreen raked up
 // in front of the helm.
 B(0,l*.20,.86,w*.62,l*.26,.74,rail)          // the cabin trunk
 B(0,l*.20,1.60,w*.68,l*.28,.07,rail)         // the coachroof, overhanging it
 B(0,l*.068,.86,w*.60,.09,.76,GLASS)          // the windscreen
 B(0,l*.068,.86,.07,.10,.76,rail)             // its centre mullion
 B(0,l*.068,1.62,w*.64,.13,.07,boot)          // the eyebrow over it
 B(0,l*.33,1.14,w*.26,.07,.34,GLASS)          // the window in the cabin front
 B(0,l*.12,1.66,w*.30,l*.07,.06,GLASS)        // the sliding hatch over the companionway
 for(const j of [-1,1]){
  B(j*w*.26,l*.20,1.67,.08,l*.24,.06,rail)    // the grab rails along the coachroof
  for(const k of [0,1])B(j*w*.33,l*.14+k*.62,1.14,.04,.34,.26,GLASS)  // the portholes
 }

 // THE HELM: a console, the dash, the wheel and the throttle, and a pair of bucket seats on pods.
 B(0,-l*.03,.86,w*.50,.26,.52,seat)           // the helm console
 B(0,-l*.03,1.38,w*.52,.30,.05,INK)           // the dash top
 B(0,-l*.05,1.40,.46,.09,.42,INK)             // the wheel
 B(-w*.18,-l*.05,1.43,.26,.06,.11,GLASS)      // the chartplotter
 B(w*.20,-l*.07,1.43,.09,.08,.17,rail)        // the throttle lever
 for(const j of [-1,1]){
  B(j*w*.20,-l*.14,.86,.50,.52,.40,rail)      // the seat pedestals
  B(j*w*.20,-l*.14,1.26,.52,.54,.10,seat)     // the squabs
  B(j*w*.20,-l*.21,1.36,.52,.12,.46,seat)     // the backs
 }
 B(0,-l*.33,.86,w*.62,.36,.36,rail)           // the bench base across the transom
 B(0,-l*.33,1.22,w*.62,.38,.09,seat)          // the bench squab
 B(0,-l*.385,1.31,w*.62,.12,.40,seat)         // the bench back

 // THE RADAR ARCH. Its beam is at 2.56, which is 1.76 m over the cockpit sole: the skipper walks
 // under it. At 2.10 - where it used to be - they would have walked into it.
 for(const j of [-1,1])B(j*w*.40,-l*.12,1.20,.10,.10,1.36,rail)  // the arch legs
 B(0,-l*.12,2.56,w*.84,.34,.11,rail)          // the arch beam
 B(0,-l*.14,2.67,.46,.46,.11,rail)            // the radar dome
 B(w*.30,-l*.12,2.67,.05,.05,.52,INK)         // the aerial
 B(side*w*.40,-l*.12+.21,1.98,.30,.09,.30,red)  // the life ring, lashed to one arch leg
 B(0,-l*.44,1.34,.08,.08,.42,rail)            // the sternlight staff

 // HER FITTINGS: the pulpit round the bow, cleats to tie her up with, fenders over one side, the
 // anchor on its roller, and the navigation lights - red to port, green to starboard, always.
 for(const j of [-1,1]){
  B(j*w*.24,l*.36,1.02,.07,l*.22,.12,rail)    // the pulpit rails along the foredeck
  B(j*w*.24,l*.26,.86,.07,.08,.28,rail)       // their after stanchions
  B(j*w*.24,l*.45,.86,.07,.08,.28,rail)       // their forward stanchions
  B(j*w*.44,-l*.26,1.20,.16,.26,.09,rail)     // the aft cleats, on top of the coaming
  B(j*w*.40,l*.33,.86,.16,.26,.09,rail)       // the bow cleats, on the side decks
 }
 B(0,l*.49,1.02,w*.26,.07,.12,rail)           // the pulpit, round the stem
 B(0,l*.44,.86,.22,.34,.12,INK)               // the anchor on its roller
 B(0,l*.38,.86,w*.16,.20,.05,rail)            // the anchor locker hatch
 B(-w*.42,l*.12,.86,.14,.14,.22,red)          // the port light
 B(w*.42,l*.12,.86,.14,.14,.22,green)         // the starboard light
 // (blue fenders, not white ones: white fenders on a white hull are three boxes nobody can see -
 //  looked at from the beach, which is the view they exist for, they vanished completely)
 for(const k of [-1,1])B(side*w*.48,-l*.10+k*l*.15,.40,.13,.34,.34,boot)  // the fenders over one side

 // THE OUTBOARD on the transom, and the swim platform and ladder you climb back aboard by.
 // THE COWL IS DARK, not her paint. It was painted to match at first, and from the chase camera -
 // which is where this boat is seen from most - it then stacked with the white bench base in front
 // of it into one pale lump filling the middle of the stern. An engine reads as an engine.
 B(0,-l*.50,.84,w*.30,.32,.56,INK)            // the cowl
 B(0,-l*.50,1.40,w*.26,.26,.05,rail)          // the cowl's top cap
 B(0,-l*.50,.36,.52,.42,.50,INK)              // the midsection
 B(0,-l*.50,.26,.72,.50,.09,rail)             // the cavitation plate
 B(0,-l*.50,-.10,.30,.68,.30,INK)             // the gearcase
 B(0,-l*.50-.30,-.12,.40,.06,.34,rail)        // the propeller, aft of the skeg
 B(0,-l*.555,.76,w*.52,.44,.07,teak)          // the swim platform
 for(const j of [-1,1])B(j*.26,-l*.60,.34,.07,.07,.46,rail)              // the ladder's rails
 for(const k of [0,1])B(0,-l*.60,.42+k*.20,.46,.05,.05,rail)             // its treads

 // A POLICE BOAT: a navy band and a gold stripe down her side, and the light bar under the arch.
 if(cop){
  for(const j of [-1,1]){
   B(j*w*.478,-l*.08,.26,.06,l*.64,.22,INK)     // the band
   B(j*w*.477,-l*.08,.20,.05,l*.64,.06,gold)    // the stripe under it
  }
  B(0,-l*.12+.28,2.52,w*.56,.20,.10,INK)        // the light bar's housing
  B(-w*.16,-l*.12+.28,2.62,w*.26,.19,.14,red)   // its red lens
  B(w*.16,-l*.12+.28,2.62,w*.26,.19,.14,boot)   // its blue lens
 }
}

// ---------------------------------------------------------------------------------- the Wave Jet
// 1.15 x 2.8 m, and the one vehicle in the game you sit ON rather than in: third.js puts the
// rider's feet at 0.55 above the hull (`bike?.55`), so the footwell floor is 0.56 and everything
// else is built up from there. It had SEVEN boxes and four colours - a hull, a deck, a seat slab
// and a stick for handlebars - which from the chase camera read as a red brick with a man on it.
function waveJet(m,a,t){
 m.pose(a.a,a.pitch*.5+Math.sin(t*3.1+(a.id||0))*.03,a.lean*1.6+Math.sin(t*2.3+(a.id||0))*.03)
 const B=m.box.bind(m),{w,l}=a.p,h=look(a)
 const col=a.hp<=0?'#514854':a.paint   // 1 the hull sides, the bow, the seat pedestal: her paint
 const dk='#2b2a3a'                    // 2 the seat pad, the footwell mats, the grips
 const grey='#9096a3'                  // 3 the chines, the steering collar, the mirror stalks
 const flash=h&1?'#ffc53d':'#2fd4d0'   // 4 her graphics down each side - amber or turquoise
 //  5 WHITE - the deck, the gunwale, the hood, the boarding step;  6 GLASS - screen and pod;
 //  7 INK - the handlebars, the pole, the jet nozzle, the intake grate

 // THE HULL. z=0 is the waterline, unchanged: the vee and the intake are under it.
 B(0,-l*.06,0,w*.96,l*.80,.52,col)            // the hull sides
 B(0,l*.37,.08,w*.64,l*.24,.44,col)           // the bow, narrowing
 B(0,l*.47,.16,w*.30,l*.08,.36,col)           // the stem
 B(0,-l*.08,-.12,w*.56,l*.70,.16,dk)          // the vee below the waterline
 B(0,-l*.14,-.10,.34,l*.30,.09,INK)           // the intake grate
 for(const j of [-1,1]){
  B(j*w*.46,-l*.06,.02,.08,l*.62,.10,grey)    // the chines
  B(j*w*.47,-l*.06,.34,.07,l*.66,.12,WHITE)   // the gunwale strip
  B(j*w*.465,l*.06,.16,.07,l*.40,.15,flash)   // her graphics
 }

 // THE DECK AND THE FOOTWELLS. The mats are what the rider's feet stand on - 0.56, which is
 // third.js's own number for where it puts them.
 B(0,-l*.02,.52,w*.92,l*.70,.04,WHITE)        // the deck
 B(0,l*.33,.52,w*.62,l*.26,.10,WHITE)         // the bow hood over the engine
 for(const j of [-1,1])B(j*w*.32,-l*.20,.56,w*.32,l*.36,.03,dk)   // the footwell mats

 // THE SADDLE: a pedestal, the pad on top of it, and the bolster you brace against.
 B(0,-l*.04,.56,w*.54,l*.46,.24,col)          // the seat pedestal
 B(0,-l*.06,.80,w*.56,l*.48,.12,dk)           // the seat pad
 B(0,-l*.32,.80,w*.50,l*.14,.09,dk)           // the rear bolster
 B(0,-l*.40,.86,.34,.10,.07,INK)              // the grab handle behind it

 // THE HELM: the pole, the bars, the grips, the mirrors, the screen and the instrument pod.
 B(0,l*.22,.62,w*.46,l*.20,.28,WHITE)         // the handlepole cover
 B(0,l*.24,.90,.14,.14,.20,INK)               // the handlepole
 B(0,l*.26,1.08,w*.72,.08,.07,INK)            // the handlebars
 for(const j of [-1,1]){
  B(j*w*.32,l*.26,1.075,.20,.09,.08,dk)       // the grips
  B(j*w*.30,l*.30,1.15,.16,.06,.10,WHITE)     // the mirrors
  B(j*w*.30,l*.30,1.08,.05,.05,.08,grey)      // their stalks
 }
 B(0,l*.34,.90,w*.34,.08,.18,GLASS)           // the windscreen
 B(0,l*.20,.90,w*.26,.12,.08,GLASS)           // the instrument pod

 // ASTERN: the step you climb back aboard by, and the jet she steers with.
 B(0,-l*.50,.18,w*.36,.22,.06,WHITE)          // the boarding step
 B(0,-l*.50,.04,.30,.26,.24,INK)              // the jet nozzle
 B(0,-l*.55,.06,.36,.12,.20,grey)             // the steering collar
}

export function boatsVehicle(m,a,t,detail){
 // (`a.p&&` because third.js builds the pursuit chopper by calling a body straight out with p:{} on
 //  it - the aircraft file guards the same way. Nothing calls a boat like that today; it costs one
 //  comparison to make sure a future one does not throw here.)
 if(!a.p||a.p.cls!=='boat')return false
 if(a.p.kind==='jetski')waveJet(m,a,t)
 else cruiser(m,a,t)
 return true
}
