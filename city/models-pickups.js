// Pick-ups - rank 7 in the renovation order (city/catalogue.js, category "props").
//
// The models this file is responsible for:
// coin repair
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
// THESE TWO ARE NOT DRAWN THROUGH prop() IN THE GAME, and that is the single most important thing to
// know before editing them. city/third.js builds ONE geometry for every stack of cash in the world
// (cashGeo) and ONE for every repair kit (kitGeo), at the origin, the first time it needs one, and
// then hangs a Mesh on every pick-up that shares it; the 2D view calls Model.cash()/Model.medkit()
// per visible pick-up EVERY FRAME on a canvas. Both skip prop() entirely (third.js 'continue's past
// coin and repair before the chunk mesh; scene.js has its own branch). So:
//
//   * the shapes live here as cashModel()/medkitModel(); city/models.js's Model.cash()/Model.medkit()
//     are one-line delegations to them, and pickupsModel() below answers prop() with the same two
//     functions so models.html and tools/modelsplit.mjs measure exactly what the game draws.
//   * a pick-up CANNOT vary by position or by style. One geometry serves all of them, and giving
//     each its own would mean 1,249 geometries instead of one. RENOVATION.md rule 4 is answered
//     here by the bob (third.js gives each one a phase off its x) rather than by the shape. Worth
//     knowing: in 3D they all SPIN in phase, because third.js turns every one of them by t*1.6 with
//     no per-item offset. That is a one-line fix in third.js, not a change to the shape, and it was
//     left alone because third.js belongs to whoever is working in it.
//   * BOX COUNT IS THE WHOLE DESIGN PROBLEM. The model catalogue counts 1,249 stacks of cash and 162
//     repair kits (2,028 and 232 over a wider sweep of seed 413), and in the 2D view every box is
//     three canvas fills per frame per pick-up. Cash is the single most numerous model in the game,
//     so it gets the smallest budget of anything in this renovation. Measured cost of the two boxes
//     added below: +1,221 triangles in an average 49-chunk streamed view, out of +8,394 for all the
//     models in these two files - the crate's nine extra boxes cost nearly three times as much.
export function pickupsModel(m,o){
 const {type:t}=o
 if(t==='coin'){cashModel(m,0);return true}
 if(t==='repair'){medkitModel(m,0);return true}
 return false
}

// A STACK OF CASH - what you pick up, 1,249 of them in the catalogue's count, and the model the
// player aims the car at on purpose.
//
// Before: three bundles, each with a paper band, and two loose notes laid on top - 8 boxes, 4
// colours. After: 10 boxes, 7 colours. THAT IS A DELIBERATELY SMALL INCREASE and the reasoning is
// worth writing down, because "I added detail to the most numerous model in the game" is a
// frame-rate decision dressed up as a visual one.
//
// What the two extra boxes buy is the thing a pick-up has to do: read INSTANTLY, at speed, from the
// driving seat, before you have decided to swerve. Green on grass is the weakest possible silhouette
// in this game, so the gold coin and its milled rim go on top - a bright warm note against a green
// stack and a green ground glow, visible from much further off than the notes alone. The sawn edge
// of the top bundle and the seal on the band are the close-up payoff when you are stopped on it.
//
// What it does NOT get is a wallet, a clip, a strap, a second stack or a pile of loose coins. The
// thing spins and bobs; at the distance you actually decide to go for one, anything smaller than the
// coin is sub-pixel.
export function cashModel(m,z=0){
 const B=m.box.bind(m)
 const note='#4cb85e',note2='#3b9a4c',band='#efe5bd',seal='#2f7d3d',edge='#fff6d2',gold='#ffcf47',rim='#d99f24'
 for(let k=0;k<3;k++){
  const x=[0,.07,-.05][k],y=[0,-.06,.05][k],zz=z+k*.25
  B(x,y,zz,1.46,.74,.24,k%2?note2:note)     // the bundle of notes
  B(x,y,zz,.3,.77,.245,band)                // its paper band, right round it
 }
 B(.04,.05,z+.745,.56,.5,.028,edge)         // the sawn edge of the top bundle
 B(-.16,.02,z+.773,.24,.26,.02,seal)        // the seal stamped across the top band
 B(.46,.1,z+.773,.46,.46,.11,gold)          // a gold coin stood on the stack - what you see first
 B(.46,.1,z+.883,.3,.3,.05,rim)             // its milled rim
}

// A REPAIR KIT - 162 of them, and the player drives at these on purpose too, usually while on fire.
//
// Before: a case, a band, a cross on top and a cross on each of the four sides, two handle posts and
// a bar - 15 boxes, 4 colours. After: 23 boxes, 6 colours. It can afford them: there are an eighth as
// many of these as there are stacks of cash, and the one geometry is built once. Measured: +564
// triangles in an average streamed view.
//
// The crosses stay on all four sides, because this is a pick-up and it has to read from whichever
// way you came at it. What is new is the parts a case has: a lid that sits proud of the body with a
// pale lip round it, a seam where the two halves meet, steel guards on the four top corners, and two
// latches on the front. The red reads at distance; the latches and the lip are what make it a box
// with a lid rather than a red cube with white paint on it.
export function medkitModel(m,z=0){
 const B=m.box.bind(m),W='#fffdf6',red='#ee4341',dark='#c9302e',lip='#ffd9c6',steel='#b9c3cc',grip='#3a2b2b'
 B(0,0,z,1.59,1.35,.62,red)                               // the body
 B(0,0,z+.6,1.62,1.38,.07,dark)                           // the seam where the lid closes on it
 B(0,0,z+.67,1.55,1.31,.24,red)                           // the lid
 B(0,0,z+.91,1.62,1.38,.05,lip)                           // its lip, proud all round
 B(0,0,z+.96,.86,.295,.04,W);B(0,0,z+.96,.295,.85,.04,W)  // the cross on the lid
 for(const s of [-1,1]){                                  // and one on each of the four sides
  B(0,s*.69,z+.2,.6,.03,.2,W);B(0,s*.69,z+.11,.2,.03,.58,W)
  B(s*.81,0,z+.2,.03,.5,.2,W);B(s*.81,0,z+.11,.03,.2,.58,W)
 }
 for(const sx of [-1,1])for(const sy of [-1,1])           // steel guards on the four top corners
  B(sx*.72,sy*.6,z+.67,.22,.18,.25,steel)
 for(const sx of [-1,1])B(sx*.38,-.7,z+.52,.17,.06,.18,steel)   // the two latches on the front
 for(const s of [-1,1])B(s*.32,0,z+.96,.1,.14,.2,grip)    // the handle: two posts
 B(0,0,z+1.13,.74,.14,.08,grip)                           //   and the bar across them
}
