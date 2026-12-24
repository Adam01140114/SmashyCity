// NATURE AND TERRAIN MODELS - rank 2 in the renovation order (city/catalogue.js).
//
// Trees, rock, planting, the things growing out of the ground. Robert put them second because they
// are more of the frame than anything else in every zone outside the city.
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, which meant the visual renovation could only ever be done by one agent at a time: six
// agents in one file is slower than one agent in one file, and it can lose work outright. The props
// are being moved out by category so the renovation can be worked in parallel, one agent per file.
//
// HOW TO ADD ONE. Move the branch here from models.js's `prop()` - CUT it from there, do not copy it,
// because two model functions claiming one name is not an error: the chain asks each in turn and the
// first to say yes wins, so the other silently never draws again. tools/typenames.mjs is the only
// thing that catches that, and tools/modelsplit.mjs checks nothing is left behind in models.js.
//
// Read RENOVATION.md before you change a model's shape. The short version: "more cubey" means MORE
// BOXES, each one a part you can name - never a smoother curve or a rounder edge.
export function natureModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 if(t==='deadtree'){
  // a trunk with the few limbs that are left on it - bare, so the silhouette IS the model
  B(0,0,0,.45,.45,h,'#6b6461');B(.6,0,h*.55,1.2,.18,.18,'#6b6461');B(1.1,0,h*.55,.18,.18,1.2,'#625b58')
  B(-.4,0,h*.75,.18,1,.18,'#625b58');B(-.4,-.4,h*.75,.16,.16,.9,'#6b6461')
  return true
 }
 return false
}
