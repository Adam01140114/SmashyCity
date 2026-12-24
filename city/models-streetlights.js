// Street lighting and signals - rank 4 in the renovation order (city/catalogue.js, category "street").
//
// The models this file is responsible for:
// lamp signal rlight linepole reflector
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
// THE ONE THING PECULIAR TO THIS FILE: these are the models the night lighting hangs off.
// city/third.js paints a lamp's glow at the lamp's own x + 1.8 m, at its height less 0.34 m, over the
// finished scene, and ray tests it against the ITEM's blocking box (o.w, o.l, o.h - not the model's
// geometry, so no box written here can shadow a light). So the lit lens STAYS WHERE IT WAS: centred
// on x = 1.8, z = h - .34. Move it and every street in the city lights from the wrong place. The
// signal's three lens centres are likewise left at 5.55 / 5.20 / 4.85 m.
//
// NOT HERE: `linepole`, which the header above lists, is drawn by city/verge.js along with
// markerpost and snowpole (it needs that file's snow cap and its neighbour-to-neighbour wire sag).
// It stays there; tools/verge.mjs is what checks it.
import {mix} from './region.js'
const white='#fffce9'
export function streetlightsModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 // Vary by a HASH OF THE POSITION, never Math.random(): the chunk mesh is built once and kept, so
 // appearance that depends on WHERE works and appearance that depends on WHEN does not (AUDIT.md).
 // Through mix(), because a position in metres hand-hashed with a multiply leaves the low bits
 // unmixed and every point lands in one bucket.
 const n=mix(0x5717,Math.round(o.x*4),Math.round(o.y*4))

 if(t==='lamp'){
  // A street lamp: 4.7 m to the lantern, two and three quarter times the 1.7 m player, and the thing
  // you pass closest to in the whole game. Parts you can name: a bolted base flange, the bolt ring,
  // a cast chamber with its cable door, a column in three narrowing segments with a splice collar at
  // each joint, a knuckle, the bracket arm, two stepped braces under it, a cowl in two tiers, the lit
  // lens on its amber gasket, and the photocell that switches it on.
  const shell=['#5b6b82','#4f7f88','#6b6480'][n%3]          // the paint: slate, teal or plum
  const dark='#2b3446',steel='#8c97a8',bone='#d8d2c4',lens='#fff089',amber='#ffcb67'
  const j1=1.86+(n>>3&3)*.15,j2=3.26+(n>>5&3)*.14           // the splices, never twice at one height
  B(0,0,0,.64,.64,.08,dark)                                 // the base flange, bolted to the kerb
  B(0,0,.08,.46,.46,.07,steel)                              // the bolt ring
  B(0,0,.15,.36,.36,.52,shell)                              // the cable chamber
  B(0,-.19,.26,.2,.04,.32,bone)                             // the cable door on the back of it
  B(0,0,.67,.28,.28,j1-.67,shell)                           // the column, lowest segment
  B(0,0,j1,.32,.32,.08,steel)                               // a splice collar
  B(0,0,j1+.08,.24,.24,j2-j1-.08,shell)                     // the middle segment, narrower
  B(0,0,j2,.28,.28,.07,steel)                               // the second splice
  B(0,0,j2+.07,.2,.2,h-.23-j2-.07,shell)                    // the top segment, narrower again
  B(.14,0,h-.56,.3,.26,.36,shell)                           // the knuckle the arm turns out of
  B(.88,0,h-.3,1.54,.2,.17,shell)                           // the bracket arm, out over the lane
  B(.44,0,h-.52,.46,.14,.14,dark)                           // the brace under it, stepped
  B(.84,0,h-.42,.46,.12,.12,dark)
  B(1.76,0,h-.26,1.12,.64,.3,dark)                          // the cowl
  B(1.76,0,h+.04,.84,.48,.08,steel)                         // its top tier
  B(1.8,0,h-.46,1,.56,.06,amber)                            // the gasket round the lens
  B(1.8,0,h-.42,.92,.5,.16,lens)                            // THE LIT LENS - centre z = h - .34
  if(n>>7&1)B(2.18,0,h+.12,.16,.16,.13,bone)                // the photocell, on about half of them
  if(!m.c&&o.owner?.length){
   // and a banner off the back of the column, in the street's colours (3D only, as it always was)
   const tint=['#d55c40','#097c86','#23659b'][(n>>>9)%3]
   const top=3.86+(n>>11&1)*.12
   B(-.56,0,top,1.4,.1,.09,dark)                            // the bracket bar
   B(-.14,0,top-.1,.34,.08,.12,steel)                       // the stub clamped to the column
   B(-.68,0,top-.06,.92,.08,.07,dark)                       // the batten the cloth hangs from
   B(-.68,0,top-1.78,.86,.06,1.74,tint)                     // the cloth
   for(const side of [-1,1]){
    B(-.68,side*.045,top-1.5,.86,.04,.1,white)              // two woven hems
    B(-.68,side*.045,top-1.24,.86,.04,.06,white)
    B(-.68,side*.045,top-.85,.44,.04,.44,amber)             // the emblem panel
   }
   B(-.68,0,top-1.84,.9,.08,.06,dark)                       // the weight batten at the foot
  }
  return true
 }

 if(t==='signal'){
  // A mast-arm traffic light (placed by roads.js). The head hangs off the arm facing the traffic
  // coming from `dir`. Parts: a foundation collar, the anchor plate, the shaft in two segments with
  // a splice collar, the cap the arm springs from, the arm with a tie and struts above it and a
  // gusset at the pole, an end cap, the clamp that holds the head on, a yellow BACKBOARD with a dark
  // inner panel, a HOOD and a brim over each of the three lamps, and a pedestrian head lower down.
  const d=o.dir||0,fx=[0,1,0,-1][d],fy=[1,0,-1,0][d],rx=fy,ry=-fx
  const P=(a,b)=>[a*rx+b*fx,a*ry+b*fy],AX=d%2===0
  // a box on the arm: `along` runs out along the arm, `across` towards the traffic it faces
  const AB=(a,b,z,along,across,hh,col)=>{const [x,y]=P(a,b);B(x,y,z,AX?along:across,AX?across:along,hh,col)}
  const pole='#4a5060',steel='#6b7686',shell='#22252e',concrete='#8d97a3',board='#f2c43c'
  const off=['#5e2220','#5e4a18','#1b4a28']                 // the two lamps that are dark
  const show=n%3,lit=['#ff5a4a','#ffc23c','#4fe07a'][show]  // and the one that is showing
  const sp=2.88+(n>>3&3)*.1                                 // the splice, at a different height each time
  B(0,0,0,.58,.58,.16,concrete)                             // the foundation collar
  B(0,0,.16,.42,.42,.11,steel)                              // the anchor plate
  B(0,0,.27,.28,.28,sp-.27,pole)                            // the shaft
  B(0,0,sp,.32,.32,.1,steel)                                // the splice collar
  B(0,0,sp+.1,.23,.23,5.2-sp,pole)                          // the upper shaft, narrower
  B(0,0,5.3,.27,.27,.11,steel)                              // the cap the arm springs from
  AB(-2.95,0,5.18,5.9,.2,.17,pole)                          // the mast arm
  AB(-2.5,0,5.62,4.9,.11,.1,pole)                           // the tie above it
  for(const a of [-1.3,-2.7,-4.1])AB(a,0,5.35,.09,.09,.27,steel)   // the struts between the two
  AB(-.62,0,5.02,.95,.24,.3,steel)                          // the gusset where it meets the pole
  AB(-5.95,0,5.12,.22,.26,.3,steel)                         // the end cap
  AB(-5.6,-.06,5.3,.36,.3,.2,steel)                         // the clamp holding the head on
  AB(-5.6,-.2,4.55,1,.07,1.42,board)                        // the backboard
  AB(-5.6,-.24,4.67,.8,.05,1.18,shell)                      // its dark inner panel
  let k=0
  for(const z of [5.55,5.2,4.85]){
   AB(-5.6,-.29,z-.17,.4,.12,.34,shell)                     // the hood round the lamp
   AB(-5.6,-.35,z+.15,.42,.22,.06,shell)                    // the brim over it
   AB(-5.6,-.355,z-.13,.28,.06,.26,k===show?lit:off[k])     // the lens - centre z unchanged
   k++
  }
  if(n>>7&1){
   AB(0,-.3,2.26,.34,.24,.52,shell)                         // a pedestrian head on the pole
   AB(0,-.42,2.36,.22,.04,.32,steel)
  }
  return true
 }

 if(t==='rlight'){
  // A runway edge light (airport.js) - 40 cm tall, but you taxi a plane down a line of twenty six of
  // them. A frangible base plate, the stem, the coupling it is meant to shear at, the housing, the
  // lens, a cap rib and the conduit shoe the cable comes up through.
  const base='#3a4150',stem='#5a6472',steel='#8c97a8',shell='#2b3446',conduit='#c0562e'
  const lens=(n>>2&3)?'#ffd78a':'#7fd9ff'                   // mostly amber edge lights, the odd blue taxiway one
  B(0,0,0,.36,.36,.05,base)
  B(0,0,.05,.17,.17,.15,stem)
  B(0,0,.2,.23,.23,.05,steel)
  B(0,0,.25,.27,.27,.1,shell)
  B(0,0,.32,.21,.21,.1,lens)
  B(0,0,.42,.15,.15,.04,steel)
  B(.15,.02,.01,.11,.15,.07,conduit)
  return true
 }

 if(t==='reflector'){
  // A delineator on a highway shoulder (roadtrip.js). Drawn from its TOP DOWN, because the item's h
  // is where its head sits above the deck it stands on rather than its own height - the old branch
  // did the same and the post would otherwise hang in the air. A bolt shoe, a dark lower section, the
  // white band, the lens housing, a lens on each face (they are read from both directions), a cap,
  // and a chevron sticker on about half of them.
  const foot='#3b4350',band='#e9e4d8',steel='#6b7686',shell='#2b3446',cap='#d8d2c4'
  const face=o.low?'#55fff2':'#ffca43'
  B(0,0,h-.66,.26,.26,.07,steel)
  B(0,0,h-.59,.17,.17,.3,foot)
  B(0,0,h-.29,.14,.14,.29,band)
  B(0,0,h-.2,.23,.23,.2,shell)
  for(const side of [-1,1])B(0,side*.1,h-.17,.2,.05,.14,face)
  B(0,0,h-.02,.19,.19,.05,cap)
  if(n&1)B(0,-.09,h-.45,.11,.02,.12,'#e8473d')
  return true
 }
 return false
}
