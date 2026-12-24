// BUILDINGS AND STRUCTURES - rank 5 in the renovation order (city/catalogue.js).
//
// The skyline, and what you crash into. Robert on this category: "some buildings for example are just
// like miniuture compared ot the player" - so scale against the player is part of the job here, not
// only detail. One storey is 3.2-3.6 m to the eaves and a door is 2.1 m.
//
// WHY THIS FILE EXISTS, and how to move a model into it: see the note at the top of
// city/models-nature.js. CUT the branch out of models.js, never copy it - tools/modelsplit.mjs is
// what catches a copy, because a copied branch throws nothing and simply never draws again.
//
// Read RENOVATION.md before you change a model's shape: "more cubey" means MORE BOXES, each one a
// part you can name, never a smoother curve.
export function buildingModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 if(t==='well'){
  // RENOVATED, as the first worked example of what this file is for. It had six boxes: a drum, the
  // water, two posts, a beam and a ridge. It has a stone course you can count, a timbered roof with
  // a visible ridge and eaves, a winding handle and a bucket on the rope - parts you can NAME, which
  // is the test in RENOVATION.md. Still boxes, and six colours - RENOVATION.md says three to six,
  // and the first draft of this had seven, which is worth admitting in the one worked example
  // everybody else is going to copy.
  const stone='#b9a58a',dark='#9c8a72',wood='#7a5232',beam='#8b5a36'
  for(let k=0;k<3;k++)B(0,0,k*.3,w-k*.06,l-k*.06,.3,k%2?dark:stone)
  B(0,0,.9,w*.78,l*.78,.05,'#2e5a70')
  for(const x of [-1,1])B(x*1.05,0,.9,.2,.2,1.55,wood)
  B(0,0,2.45,w*1.02,.7,.14,beam)
  for(const k of [-1,1])B(k*.42,0,2.3,w*.56,.62,.16,beam)   // the eaves, stepping out under the ridge
  B(0,0,1.9,1.9,.1,.1,'#5d4030')                            // the winding bar
  B(1.12,0,1.62,.34,.1,.1,'#5d4030');B(1.3,0,1.5,.1,.1,.34,'#5d4030')  // the handle, cranked
  B(0,0,1.42,.42,.42,.34,wood);B(0,0,1.76,.46,.46,.06,'#5d4030')      // the bucket on the rope
  return true
 }
 return false
}
