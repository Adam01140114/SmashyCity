// Motorbikes - RANK 1 in the renovation order (city/catalogue.js, category "vehicles").
//
// What this file is responsible for:
// moto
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

// THE BIKE IS THE SHARPEST TEST OF SCALE IN THE GAME, because the rider sits ON it in plain view.
// The Zipper is 0.86 x 2.25 m (physics.js autos.moto) and the player is 1.70 m (walker.js), so every
// number below is fixed against the rider rather than against the bike next to it:
//
//   wheels        0.66 m across - a 26 inch wheel, the axles 1.485 m apart (a real wheelbase is 1.4-1.5)
//   SADDLE TOP    0.96 m, UNCHANGED from the old model and it must stay there. city/third.js puts the
//                 3D rider's fighter at ground + 0.55 (`bike?.55:0`) and the 2D traffic rider's body
//                 box starts at z 0.94, so the saddle is the one dimension in this file that other
//                 files depend on. Move it and the rider floats or sinks.
//   FOOTPEGS      top at 0.52, just under the fighter's feet at 0.55, so the boots land ON them
//   bars          1.16 m, grips at +/-0.36 - a rider 1.7 m tall reaches them with bent arms
//   mirrors       1.53 m at the top, and in to +/-0.41 so they stay inside the 0.86 m box the bike
//                 collides with - a mirror wider than the bike clips what the bike misses
//
// WHAT IT WAS: 12 boxes for the bike (15 with a rider on it), and SIX of them were the whole
// motorcycle - one slab for the engine and frame, one for the tank, one more for the top of the
// tank, one for the seat, a post for the forks and a bar across the top - plus two wheels, two rims,
// a headlamp and a tail light. Seven colours; it only counted ten because the rider brought three.
//
// WHAT IT IS: 76 boxes in nine colours - 79 and ten with a traffic rider aboard, whose jacket is the
// tenth and is a PERSON, not the bike. Parts you can name, which is what RENOVATION.md asks for:
//   front    tyre, rim, hub, spoke cross, brake disc, two fork sliders, two stanchions, the yoke,
//            the steering head, a stepped mudguard, the headlamp and its bezel, two indicators
//   cockpit  handlebars, two grips, two mirror stalks, two mirror glasses, the instrument pod and
//            its face, and on half of them a fly screen
//   middle   frame spine, fuel tank in three steps, filler cap, engine block, cylinder head, three
//            cooling fins, crankcase, radiator and its three slats, exhaust header, link pipe,
//            silencer, exhaust tip, two footpegs, the stowed side stand
//   drive    front sprocket cover, chain run, rear sprocket, two swingarm legs, the rear shock
//   rear     saddle, pillion pad, two grab rails, tail cowl in two steps, two side panels, the tail
//            light, the number plate and its bracket, two indicators, the hugger, and on half of
//            them a top box
//
// NINE COLOURS, counted by building it: rubber, alloy, ink, the paint, lamp, tail, amber, glass and
// white. The old model's '#2b2a3a' seat grey went: with a saddle, grips, a chain and a tyre all in
// near-black there was no sense in two of them.
//
// NOTHING UNIFORM. Two Zippers side by side differ by a hash of their PAINT, not of their id and not
// Math.random(): city/third.js caches a vehicle's geometry on `model|paint|who|cop` and builds it
// ONCE (`carGeo`), so anything keyed on id would be whichever bike happened to build the mesh first,
// and anything keyed on t would be frozen at t=0. Paint is in that key, so paint is the honest hash.
// It picks: a fly screen or a bare lamp, a top box or not, the bar height, the silencer's length,
// which side the exhaust runs down, and a nudge in the mudguard. (mix() from region.js, and the
// result is read with & and >>> only - a bare >> on an unsigned hash goes negative: AUDIT.md.)
export function bikesVehicle(m,a,t,detail){
 if(a.p.cls!=='bike')return false
 m.pose(a.a,a.pitch*.5,a.lean*2.6)
 const B=m.box.bind(m),{l}=a.p
 const rubber='#242335',alloy='#9096a3',ink='#1b2840',lamp='#fff5ad',amber='#ffb319',glass='#2c5473',white='#fffce9'
 const col=a.hp<=0?'#514854':a.paint,tail=a.brake>.2?'#ff9883':'#fc344d'
 // the hash: the paint as a number, which is what the mesh cache is keyed on
 const n=mix(0x6b17,parseInt(String(a.paint||'#000000').slice(1),16)|0,97)
 const screen=!!(n&1),topbox=!!(n>>>1&1),bars=1.16+((n>>>2&3)-1.5)*.014
 const canL=.44+(n>>>4&3)*.05,pipe=(n>>>6&1)?1:-1,guard=(n>>>7&3)*.012
 const wb=l*.33,R=.33

 // ---- the two wheels: tyre, rim, hub, a cross of spokes, and a brake disc on the fork side
 for(const j of [-1,1]){
  const y=j*wb,fat=j>0?.21:.26                       // the rear tyre is the fatter of the two
  B(0,y,0,fat,R*2,R*2,rubber)                        // the tyre
  B(0,y,R*.6,fat+.03,R*1.04,R*.9,alloy)              // the rim
  if(detail){                                        // the spokes: a cross across the wheel. WIDER
   B(0,y,R*.24,fat+.05,.07,R*1.5,alloy)              // than the tyre on purpose - a box inside a box
   B(0,y,R*.93,fat+.05,R*1.5,.07,alloy)              // is never seen, there being no transparency
  }
  B(0,y,R*.78,fat+.07,.2,.19,ink)                    // the hub
  B(-.12*j,y,R*.5,.03,R*1.1,R*1.05,alloy)            // the brake disc
 }

 // ---- the front end. The forks lean: the axle is at y 0.74 and the yoke at 0.60, which is the rake
 for(const x of [-1,1]){
  B(x*.145,wb-.02,.34,.07,.1,.44,alloy)              // the fork slider, over the wheel
  B(x*.145,wb-.1,.78,.055,.08,.3,ink)                // the stanchion above it
  B(x*.3,wb-.04,.9,.07,.07,.08,amber)                // the front indicator
 }
 B(0,wb-.14,1.04,.36,.13,.08,ink)                    // the top yoke
 B(0,wb-.15,.78,.13,.13,.27,ink)                     // the steering head
 B(0,wb+.03,R*2+.01+guard,.27,.42,.09,col)           // the mudguard, in two steps over the tyre
 B(0,wb-.21,R*2-.04+guard,.25,.3,.08,col)
 B(0,wb+.11,.82,.27,.11,.26,alloy)                   // the headlamp shell
 B(0,wb+.17,.84,.21,.05,.21,lamp)                    // and its lens
 if(screen)B(0,wb+.02,1.0,.3,.08,.2,col)             // a fly screen on some of them

 // ---- the cockpit: the bars, the grips, two mirrors and the clocks
 B(0,wb-.16,bars,.84,.1,.08,ink)                     // the handlebars
 for(const x of [-1,1]){
  B(x*.36,wb-.16,bars,.15,.11,.09,rubber)            // the grips
  B(x*.33,wb-.18,bars+.08,.05,.05,.16,alloy)         // the mirror stalks
  if(detail)B(x*.34,wb-.2,bars+.24,.15,.05,.12,glass)// and the mirror glass
 }
 B(0,wb-.26,bars+.04,.19,.11,.1,ink)                 // the instrument pod
 if(detail)B(0,wb-.26,bars+.14,.15,.1,.02,glass)      // its face

 // ---- the middle: the frame, the tank, the engine, the radiator and the exhaust
 B(0,.04,.66,.13,l*.5,.12,ink)                       // the frame's top tube, under the tank
 B(0,.3,.8,.34,.52,.14,col)                          // the fuel tank, stepped three times
 B(0,.26,.9,.29,.46,.07,col)
 B(0,.22,.95,.22,.36,.04,col)
 B(0,.34,.99,.1,.1,.03,alloy)                        // the filler cap
 B(0,.16,.42,.3,.5,.34,ink)                          // the engine block
 B(0,.29,.62,.27,.27,.17,alloy)                      // the cylinder head
 for(let k=0;k<3;k++)B(0,.29,.66+k*.06,.31,.25,.025,rubber)   // its cooling fins
 B(0,0,.4,.35,.42,.26,alloy)                         // the crankcase
 B(0,.43,.5,.28,.07,.28,ink)                         // the radiator
 if(detail)for(let k=0;k<3;k++)B(0,.465,.54+k*.08,.23,.03,.045,rubber)  // and its slats
 B(pipe*.1,.42,.3,.07,.08,.28,alloy)                 // the exhaust header, down from the head
 B(pipe*.12,.06,.24,.07,.66,.08,alloy)               // the link pipe, back along the bottom
 B(pipe*.14,-.5,.34,.13,canL,.15,alloy)              // the silencer
 B(pipe*.14,-.5-canL*.54,.34,.14,.07,.16,rubber)     // and its tip
 for(const x of [-1,1])B(x*.22,-.08,.47,.17,.08,.05,alloy)    // the footpegs, under the rider's boots
 B(-.2,-.04,.3,.05,.26,.06,ink)                      // the side stand, stowed along the frame

 // ---- the drive: sprockets, the chain run, the swingarm and the shock
 if(detail){
  B(-.17,-.04,.34,.05,.19,.19,alloy)                 // the front sprocket cover
  B(-.165,-.38,.26,.05,.74,.05,rubber)               // the chain run
  B(-.15,-wb,.26,.04,.27,.27,alloy)                  // the rear sprocket
 }
 for(const x of [-1,1])B(x*.135,-.44,.28,.06,.6,.1,ink)       // the swingarm
 B(.09,-.28,.5,.07,.09,.3,alloy)                     // the rear shock

 // ---- the back: the saddle at 0.96, the tail, the plate and the lights
 B(0,-.35,.84,.36,.62,.12,rubber)                    // THE SADDLE - top at 0.96, do not move it
 B(0,-.62,.88,.31,.26,.11,rubber)                    // the pillion pad
 for(const x of [-1,1])B(x*.13,-.63,.99,.05,.3,.05,alloy)     // the grab rails
 B(0,-.74,.82,.29,.28,.14,col)                       // the tail cowl, in two steps
 B(0,-.86,.78,.22,.16,.12,col)
 for(const x of [-1,1])B(x*.17,-.5,.6,.05,.3,.22,col)         // the side panels
 B(0,-.94,.76,.17,.06,.1,tail)                       // the tail light
 B(0,-.9,.56,.09,.09,.12,ink)                        // the plate bracket
 B(0,-.94,.54,.21,.03,.15,white)                     // the number plate
 for(const x of [-1,1])B(x*.17,-.9,.86,.07,.07,.07,amber)     // the rear indicators
 B(0,-.8,.64,.27,.3,.08,ink)                         // the hugger over the rear tyre
 if(topbox)B(0,-.72,.99,.34,.34,.26,ink)             // a top box on some of them

 // traffic riders: a jacket and a helmet (the crew ride as themselves: city/scene.js draws their fighter)
 if(a.who==='traffic'){
  // (a.id||0): the model catalogue (models.html) draws this with who:'traffic' and NO id, so
  // a.id%4 was NaN, the jacket came out undefined, and Model.box skips a box whose colour is falsy -
  // the Zipper's card has been a white helmet floating over an empty saddle. AUDIT.md calls this one:
  // a box that is not drawn and a box you cannot see look identical in a screenshot.
  const jacket=['#3a6fd8','#d8342a','#2f9e44','#6a3ac8'][(a.id||0)%4]
  const e=a.ejected
  if(!e){
   B(0,-.15,.94,.5,.46,.72,jacket);B(0,-.05,1.66,.42,.44,.38,white);B(0,.2,1.7,.36,.08,.2,glass)
  }else{
   // over the bars: forward and up, then down. One arc, then lying on the road ahead of the bike.
   const age=Math.max(0,t-e.at)
   const fly=Math.min(1,age/.62)
   const ahead=-.15+(1.6+3.4*e.hard)*(1-(1-fly)**2)
   const up=Math.max(0,Math.sin(fly*Math.PI))*(.75+1.2*e.hard)
   const down=Math.min(1,Math.max(0,(age-.5)/.3))          // 0 still tumbling, 1 flat on the road
   const g=.94+up-.78*down                                  // the body sinks to the ground as it lands
   const slew=e.spin*fly*.5*(1-down*.4)
   // tumbling: upright while it flies, flat once it is down (the boxes swap their long axis)
   const bodyL=.46+.5*down, bodyH=.72-.5*down
   B(slew*.3,ahead,Math.max(.12,g),.5,bodyL,bodyH,jacket)
   B(slew*.42,ahead+.5*down+.1,Math.max(.14,g+(1-down)*.72+down*.04),.42,.44-.1*down,.38-.2*down,white)
   B(slew*.42,ahead+.6*down+.17,Math.max(.15,g+(1-down)*.76+down*.05),.36,.08,.2-.1*down,glass)
  }
 }
 return true
}
