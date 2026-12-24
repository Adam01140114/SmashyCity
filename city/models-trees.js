// Trees - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// oak pine palm snowpine willowrow deadtree cypressHill canopy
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
export function treesModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='deadtree'){
  // a weathered trunk with the few limbs left on it, bark peeling to pale wood, a bracket fungus
  B(0,0,0,.45,.45,h,'#6b6461')
  B(.08,.08,h*.2,.3,.3,h*.46,'#7c736d')                       // the pale strip where the bark has gone
  B(.6,0,h*.55,1.2,.18,.18,'#6b6461');B(1.1,0,h*.55,.18,.18,1.2,'#625b58')
  B(-.4,0,h*.75,.18,1,.18,'#625b58');B(-.4,-.4,h*.75,.16,.16,.9,'#6b6461')
  B(1.1,0,h*.55+1.2,.22,.22,.14,'#575049')                    // the splintered end of the broken limb
  B(.26,.2,h*.34,.34,.26,.07,'#b9a882');B(.26,.2,h*.34+.07,.26,.2,.05,'#8f8468')   // bracket fungus
  B(-.2,.22,.06,.5,.4,.12,'#5a6b4a')                          // moss at the foot
  return true
 }
 return false
}
