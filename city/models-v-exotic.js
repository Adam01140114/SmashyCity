// The tank and the UFO - RANK 1 in the renovation order (city/catalogue.js, category "vehicles").
//
// What this file is responsible for:
// tank ufo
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
import {mix} from './region.js'

// ---------------------------------------------------------------------------------------------
// THE TANK. 3.2 x 6.2 m (physics.js autos.tank), and as of this week you can DRIVE it: the one at
// the army base is a real vehicle you walk up to and get into (tools/tankdrive.mjs). That changed
// what this model is for. It used to be something that turned up at five stars and chased you, seen
// from in front and at a distance; now it is a thing you sit in and look at the back of, which is
// the one view RENOVATION.md says vehicles are ranked first for.
//
// ITS FOOTPRINT IS UNCHANGED - deliberately, because the agent making it drivable is working to the
// same 3.2 x 6.2 m, and a tank that grew would be their problem as much as mine. It is in fact a
// hair NARROWER: 3.16 m across the fenders, where the old track slabs reached 3.27. The gun still
// reaches y 4.68 and the hull still ends at 2.88. What DID grow is HEIGHT, which nothing in
// physics.js reads - there is no height in autos.tank at all: 2.14 m to the commander's hatch became
// 2.32 m over the pintle gun and 3.08 m to the tip of the aerial. Both are purely what a tank looks
// like, and both are reported.
//
// WHAT IT WAS: 23 boxes, 14 of them identical track links, in 7 colours - a slab hull, a slab
// turret, a gun, two hatches and two track boxes with the links painted on. No road wheels at all:
// a tank with nothing between the top and the bottom of its tracks.
//
// WHAT IT IS: 133 boxes in 9 colours. Parts you can name:
//   running gear  per side - the track skirt, the top run and the bottom run, nine outer links, six
//                 links over the top run, five road wheels with their hub caps, the drive sprocket,
//                 the idler, two return rollers, the fender, two stowage boxes, and a mud flap at
//                 each end
//   hull          the glacis in two steps, the hull, the driver's hatch and his periscope, two
//                 headlamps in their guards, two towing shackles, three spare track links bolted to
//                 the glacis, the engine deck, four louvres, the exhaust, and the stowage bustle
//                 with its rolled tarp and two jerry cans at the back
//   turret        the turret ring, the turret in two steps, two cheek plates, the mantlet, the gun,
//                 the muzzle brake, the commander's cupola and its three vision blocks, the loader's
//                 hatch, the pintle machine gun on its mount, two clusters of three smoke
//                 dischargers, and the aerial
//
// NINE COLOURS: three olives (hull, the darker turret, the near-black gun), two greys (track rubber
// and steel fittings), the road wheels' lighter grey, bone white for the lamps and markings, glass
// for the vision blocks, and canvas for the tarp and the cans - the one warm colour, and it is there
// to stop the whole thing reading as one olive mass. The old model's fourth olive went: '#2a3024'
// and '#2f3628' were the same colour at arm's length.
//
// ---------------------------------------------------------------------------------------------
// THE UFO. 7 x 7 m, and the brief on this one was "the one model in the game where you are allowed
// to enjoy yourself", so: a stepped saucer with a lit tractor-beam emitter under it, three landing
// legs on pads, eight hull panels ribbed onto the disc, four raised rim blocks each with a gold fin
// standing on it, eight intake slots, eight rim lamps in their sockets alternating magenta and
// yellow, a window band, a green canopy on four slim posts with an alien sat inside it, and a
// beacon on a mast. In the game you are usually UNDERNEATH it, which is why the underside got as
// much as the top did.
//
// WHAT IT WAS: 12 boxes in 5 colours - three plates, a dome, and eight lamps round the rim.
// WHAT IT IS: 69 boxes in 8 colours. Still 7.0 m across - 3.50 m to the widest box, where the old
// one reached 3.51 and went a centimetre over. It is TALLER: the old dome stopped at 1.98 m and the
// canopy now reaches 2.14 with a beacon to 2.58, and under it the emitter and the three legs hang
// .45 m below the hull - a thing that hovers, not a thing that lands. Nothing in physics.js reads
// either number; autos.ufo is 7 x 7 and has no height in it.
//
// NOTHING UNIFORM, in both models, and keyed the same way as the bike. city/third.js caches a
// vehicle's geometry on `model|paint|who|cop` and builds it ONCE, so a hash of a.id would be
// whichever one built the mesh first and anything keyed on t would be frozen at t = 0. The PAINT is
// in that cache key, so the paint is the hash: it picks which way round the saucer's rim lamps
// alternate, where its hull panels fall, which end the tank's stowage sits and how its spare track
// links are spaced. (mix() from region.js, read with & and >>> only: a bare >> on an unsigned hash
// goes negative and the box silently never draws - AUDIT.md, "Hashing a position".)
export function exoticVehicle(m,a,t,detail){
 if(a.p.kind==='tank')return tank(m,a,t)
 if(a.p.cls==='ufo')return ufo(m,a,t)
 return false
}

function tank(m,a,t){
 m.pose(a.a,a.pitch*.5,a.lean*.3)
 const B=m.box.bind(m),{w,l}=a.p
 const col=a.hp<=0?'#514854':a.hp<40?'#464f3b':'#5a6642'      // the hull olive, darker when it is hurt
 const dk=a.hp<=0?'#3f3843':'#3f4930'                         // the turret, a shade down from the hull
 const gun='#2f3628',track='#26262c',steel='#3a3a44',hub='#4a4a56'
 const bone='#e9e3c2',glass='#8fb4c8',canvas='#9a8f63'
 const n=mix(0x7a0d,parseInt(String(a.paint||'#000000').slice(1),16)|0,311)
 const stow=(n&1)?1:-1,spare=.09+(n>>>1&3)*.012,lamps=1-(n>>>3&1)*.04

 // ---- the running gear, both sides. The track is a top run, a bottom run and a wrap round each
 // end - NOT a slab up the side, which is what the old model had and is why it could get away with
 // having no road wheels at all: nothing behind a full-height skirt is ever seen. The wheels show in
 // the gap between the two runs, under the hull side, which is what a tank looks like from the side.
 for(const j of [-1,1]){
  B(j*w*.4,0,0,.46,l,.17,track)                               // the bottom run of the track
  B(j*w*.4,0,.76,.46,l,.16,track)                             // the top run
  for(const k of [-1,1])B(j*w*.4,k*l*.455,.1,.46,.2,.72,track)// and the wrap round each end
  for(let k=-4;k<=4;k++)B(j*w*.465,k*l*.108,.02,.05,.5,.13,steel)       // the links, on the bottom run
  for(let k=-4;k<=4;k++)B(j*w*.465,k*l*.108+l*.05,.86,.05,.5,.08,steel) // and over the top run
  for(let k=0;k<5;k++){
   const y=(k-2)*l*.158
   B(j*w*.4,y,.13,.4,.62,.62,hub)                             // the road wheels
   B(j*w*.405,y,.3,.42,.26,.26,dk)                            // and their hub caps
  }
  B(j*w*.4,l*.42,.16,.38,.6,.6,hub);B(j*w*.405,l*.42,.34,.4,.26,.26,steel)   // the idler, at the front
  B(j*w*.4,-l*.42,.16,.38,.6,.6,hub);B(j*w*.405,-l*.42,.34,.4,.26,.26,steel) // the drive sprocket, at the back
  for(const k of [-1,1])B(j*w*.4,k*l*.21,.68,.32,.24,.14,hub) // the return rollers, carrying the top run
  B(j*w*.42,0,.92,.48,l*.98,.09,col)                          // the fender over the track
  for(const k of [-1,1])B(j*w*.42,k*l*.23,1.01,.44,.92,.28,k*stow>0?dk:canvas)  // the stowage boxes
  for(const k of [-1,1])B(j*w*.42,k*l*.5,.46,.46,.08,.44,track)                 // the mud flaps
 }

 // ---- the hull: a stepped glacis, the driver's hatch, the lamps and what is bolted to the front
 B(0,0,.56,w*.8,l*.9,.74,col)                                 // the hull
 B(0,l*.42,.56,w*.84,.4,.42,col)                              // the glacis, in two steps, each one
 B(0,l*.4,.98,w*.82,.36,.32,col)                              // proud of the hull or it is not seen
 B(0,l*.44,.28,w*.68,.3,.34,dk)                               // the lower nose plate, under the hull
 B(-w*.19,l*.26,1.3,.52,.52,.11,dk)                           // the driver's hatch
 B(-w*.19,l*.32,1.41,.3,.12,.08,glass)                        // and his periscope
 for(const x of [-1,1]){
  B(x*w*.27,l*.44,1.1,.3,.14,.26*lamps,bone)                  // the headlamps
  B(x*w*.27,l*.47,1.1,.34,.07,.3,steel)                       // in their guards
  B(x*w*.21,l*.47,.62,.22,.15,.18,steel)                      // the towing shackles
 }
 for(let k=0;k<3;k++)B(0,l*.46,.9+k*spare,.52,.07,.07,steel)  // spare track links, bolted to the glacis
 B(0,-l*.28,1.3,w*.72,l*.3,.08,dk)                            // the engine deck
 for(let k=0;k<4;k++)B(0,-l*.2-k*.14,1.38,w*.58,.09,.07,track)// its louvres
 B(w*.3,-l*.44,1.08,.22,.34,.22,steel)                        // the exhaust
 B(0,-l*.47,1.12,w*.52,.3,.3,canvas)                          // the rolled tarp on the bustle
 for(const x of [-1,1])B(x*w*.18,-l*.5,1.42,.3,.24,.34,canvas) // and two jerry cans behind it
 B(0,-l*.44,1.38,w*.4,.24,.12,steel)                          // the bustle rack they sit in

 // ---- the turret. The gun points FORWARD and nothing turns it: you aim a tank by pointing the
 // tank (city/chaos.js mainGun, city/game.js). So the mantlet is square to the hull by design.
 B(0,l*.04,1.26,w*.64,l*.5,.12,steel)                         // the turret ring, a lip all round
 B(0,l*.04,1.3,w*.56,l*.44,.44,dk)                            // the turret, stepped in as it rises
 B(0,l*.02,1.74,w*.46,l*.36,.18,dk)
 for(const x of [-1,1])B(x*w*.29,l*.06,1.34,.1,l*.34,.4,col)  // the cheek plates
 B(0,l*.3,1.52,.74,.36,.5,gun)                                // the gun mantlet
 B(0,l*.04+l*.42,1.56,.3,l*.55,.3,gun)                        // the gun
 B(0,l*.04+l*.69,1.53,.42,.3,.36,gun)                         // the muzzle brake
 B(-w*.14,-l*.06,1.92,.55,.55,.22,col)                        // the commander's cupola
 for(const [x,y] of [[-.26,.26],[.26,.26],[0,-.3]])
  B(-w*.14+x,-l*.06+y,1.98,.2,.2,.1,glass)                    // its vision blocks
 B(w*.12,l*.02,1.925,.5,.5,.03,bone)                          // the loader's hatch
 B(-w*.14,.1,2.14,.14,.14,.1,steel)                           // the pintle mount
 B(-w*.14,.42,2.2,.12,.8,.12,gun)                             // and the machine gun on it
 for(const x of [-1,1])for(let k=0;k<3;k++)
  B(x*w*.26,l*.14-k*.18,1.74,.16,.16,.26,steel)               // the smoke dischargers
 B(w*.26,-l*.12,1.9,.06,.06,1.18,track)                       // the aerial
 return true
}

// A POINT ON THE SQUARE, not on the circle: every tier of this saucer is an axis-aligned box, so a
// ring of detail laid out with cos/sin lands inside the tier above it on the diagonals and flush with
// its face on the axes. Scaling by the larger of |cos| and |sin| walks the SQUARE of half-size r, so
// all eight members of a ring clear the tier by the same amount and none of them z-fights.
const ring=(g,r)=>{const c=Math.cos(g),s=Math.sin(g),k=r/Math.max(Math.abs(c),Math.abs(s));return [c*k,s*k]}

function ufo(m,a,t){
 m.pose(a.a,0,0)
 const B=m.box.bind(m)
 const hull=a.hp<=0?'#514854':'#c9d2dc',under='#8e98a6',dark='#3b4350'
 const dome='#78ffb0',pink='#ff5ad8',gold='#ffb347',beam='#5bf0ff'
 const n=mix(0x51fa,parseInt(String(a.paint||'#000000').slice(1),16)|0,53)
 const flip=(n&1),panels=4+(n>>>1&3),legs=(n>>>4&1)?.52:.64

 // ---- the underside, stepped down to the beam emitter in the middle
 B(0,0,0,4.4,4.4,.35,under)                                   // the under plate
 B(0,0,-.2,2.9,2.9,.22,under)                                 // the step below it
 B(0,0,-.34,1.5,1.5,.16,dark)                                 // the emitter housing
 B(0,0,-.44,.9,.9,.12,beam)                                   // and the emitter itself, lit
 for(let k=0;k<3;k++){                                         // three landing legs, stepped, with pads
  const g=k/3*Math.PI*2+flip*.5
  B(Math.cos(g)*1.9,Math.sin(g)*1.9,-.34,.34,.34,.36,dark)
  B(Math.cos(g)*1.9,Math.sin(g)*1.9,-.34-legs*.22,.62,.62,.14,under)
 }

 // ---- the saucer itself: the wide disc, the step above it, panel lines and the rim
 B(0,0,.3,7,7,.42,hull)                                       // the main disc, 7 m across
 B(0,0,.66,5.3,5.3,.34,hull)                                  // the step above it
 B(0,0,.94,3.6,3.6,.12,hull)                                  // the dome's collar step
 for(let k=0;k<8;k++){                                         // hull panels, ribbed onto the disc top
  const [x,y]=ring(k/8*Math.PI*2+flip*.39,2.9+(panels-4)*.05)
  B(x,y,.72,.8,.8,.08,under)
 }
 for(const [sx,sy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  B(sx*3.2,sy*3.2,.72,sx?.5:2.2,sy?.5:2.2,.16,under)          // the rim, raised at four points
  B(sx*3.2,sy*3.2,.86,sx?.36:1.1,sy?.36:1.1,.34,gold)         // with a gold fin standing on each
 }
 for(let k=0;k<8;k++){                                         // eight intake slots round the step
  const [x,y]=ring(k/8*Math.PI*2+.39,2.62)
  B(x,y,.68,.5,.5,.3,dark)
 }

 // ---- the rim lamps: eight, in their sockets, alternating round the saucer
 for(let k=0;k<8;k++){
  const [x,y]=ring((k+.5)/8*Math.PI*2,3.2)                    // between the fins, not under them
  B(x,y,.72,.5,.5,.16,dark)                                   // the socket, ON the disc top
  B(x,y,.88,.42,.42,.22,(k+flip)%2?'#fff06a':pink)              // and the lamp in it
 }

 // ---- the canopy. A SOLID DOME WOULD HIDE WHAT IS IN IT: there is no transparency in the Mesher,
 // so a pilot inside a closed green box is a pilot nobody ever sees - the exact failure AUDIT.md
 // calls "drawn and invisible". So the canopy is a FRAME: four green corner posts, a green roof in
 // two steps, and you look between the posts at what is sat in there.
 B(0,0,.98,2.6,2.6,.2,dome)                                   // the canopy sill
 for(let k=0;k<4;k++){                                         // a window band round the sill
  const [x,y]=ring(k/4*Math.PI*2+.79,1.26)
  B(x,y,1.1,.74,.74,.22,dark)
 }
 for(const [x,y] of [[1,1],[1,-1],[-1,1],[-1,-1]])
  B(x*1.02,y*1.02,1.18,.36,.36,.62,dome)                      // four slim corner posts, THIN so the
 B(0,.1,1.18,.5,.42,.4,dark)                                  // gaps are what you see: the pilot
 B(0,.1,1.58,.66,.5,.24,dark)                                 // its head, wider than its shoulders
 B(0,-.3,1.18,.52,.24,.5,dark)                                // and the seat back behind it
 B(0,0,1.8,2.3,2.3,.18,dome)                                  // the roof, in two steps over them
 B(0,0,1.98,1.4,1.4,.16,dome)
 B(0,0,2.14,.4,.4,.26,gold)                                   // the beacon mast
 B(0,0,2.4,.3,.3,.18,beam)                                    // and the beacon on top
 return true
}
